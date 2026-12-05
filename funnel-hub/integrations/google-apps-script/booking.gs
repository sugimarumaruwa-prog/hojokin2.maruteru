/**
 * Funnel Hub 予約エンジン（Google Apps Script・無料）
 *
 * できること
 *  - Googleカレンダーの「予定あり」の時間を返す（予約画面で埋まっている枠を隠す）
 *  - 予約を受けたら：二重予約チェック → カレンダーに予定作成 → お客様へ確認メール → あなたへ通知メール
 *                    → スプレッドシートに1行追加（流入元UTMつき＝どの広告から来たかがわかる）
 *  - 前日リマインドメール（sendReminders を1時間おきのトリガーに設定）
 *
 * セットアップ（10分）: README の「予約の自動化をつなぐ」を参照
 *  1. https://script.google.com で新しいプロジェクトを作成し、このファイルの中身を貼り付け
 *  2. プロジェクトの設定 → スクリプト プロパティ に以下を登録
 *       TOKEN        … 長いランダム文字列（Vercel の BOOKING_GAS_TOKEN と同じ値）【必須】
 *       CALENDAR_ID  … 予定を入れるカレンダーID（省略時はメインのカレンダー）
 *       SHEET_ID     … 予約一覧を記録するスプレッドシートのID（省略可）
 *       OWNER_EMAIL  … 通知を受け取るメールアドレス（省略時はスクリプトの所有者）
 *       MEETING_URL  … オンライン相談で使う固定のZoom/Meet URL（省略可）
 *       INVITE_GUEST … "true" ならお客様をカレンダーのゲストに追加して招待を送る（省略時 false）
 *  3. 関数 setup を1回実行して権限を許可（シートの見出しが作られます）
 *  4. デプロイ → 新しいデプロイ → 種類「ウェブアプリ」
 *       次のユーザーとして実行: 自分 ／ アクセスできるユーザー: 全員
 *     → 表示されたURLを Vercel の BOOKING_GAS_URL に設定
 *  5. トリガー → sendReminders を「時間主導型・1時間おき」で追加
 */

var TAG = "funnel-hub";
var HEADERS = [
  "受付日時", "予約日時", "相談", "ブランド", "お名前", "メール", "電話", "相談方法",
  "回答", "utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term", "gclid/fbclid",
  "LP", "参照元", "ステータス", "成約金額", "メモ",
];

function prop_(key, fallback) {
  var v = PropertiesService.getScriptProperties().getProperty(key);
  return v === null || v === "" ? fallback : v;
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function calendar_() {
  var id = prop_("CALENDAR_ID", "");
  var cal = id ? CalendarApp.getCalendarById(id) : CalendarApp.getDefaultCalendar();
  if (!cal) throw new Error("calendar_not_found");
  return cal;
}

function checkToken_(token) {
  var expected = prop_("TOKEN", "");
  if (!expected || expected.length < 16) throw new Error("token_not_configured");
  if (token !== expected) throw new Error("unauthorized");
}

/** スプレッドシートの数式インジェクション対策・先頭0の電話番号を守る */
function cell_(v) {
  var s = v === undefined || v === null ? "" : String(v);
  if (/^[=+\-@0]/.test(s)) return "'" + s;
  return s;
}

// ───────────────────────── 空き確認（GET）
function doGet(e) {
  try {
    var p = (e && e.parameter) || {};
    checkToken_(p.token);
    if (p.action !== "busy") return json_({ ok: false, error: "unknown_action" });
    var from = new Date(p.from);
    var to = new Date(p.to);
    if (isNaN(from.getTime()) || isNaN(to.getTime())) return json_({ ok: false, error: "bad_range" });
    var events = calendar_().getEvents(from, to);
    var busy = events.map(function (ev) {
      return { start: ev.getStartTime().toISOString(), end: ev.getEndTime().toISOString() };
    });
    return json_({ ok: true, busy: busy });
  } catch (err) {
    return json_({ ok: false, error: String(err.message || err) });
  }
}

// ───────────────────────── 予約作成（POST）
function doPost(e) {
  var lock = LockService.getScriptLock();
  try {
    var body = JSON.parse(e.postData.contents);
    checkToken_(body.token);
    if (body.action !== "book") return json_({ ok: false, error: "unknown_action" });
    var b = body.booking;
    var start = new Date(b.slotStart);
    var end = new Date(b.slotEnd);
    if (isNaN(start.getTime()) || isNaN(end.getTime()) || end <= start) return json_({ ok: false, error: "bad_slot" });

    lock.waitLock(20000);
    var cal = calendar_();
    // 二重予約チェック（ロック中に再確認）
    if (cal.getEvents(start, end).length > 0) return json_({ ok: false, error: "slot_taken" });

    var answersText = (b.answers || []).map(function (a) { return "・" + a.label + "：" + a.value; }).join("\n");
    var utm = b.utm || {};
    var utmText = Object.keys(utm).map(function (k) { return k + "=" + utm[k]; }).join(" ");
    var meetingUrl = prop_("MEETING_URL", "");
    var description = [
      "【" + b.brandName + "】" + b.meetingLabel,
      "相談方法：" + b.method,
      b.method.indexOf("オンライン") >= 0 && meetingUrl ? "URL：" + meetingUrl : "",
      "",
      answersText,
      "",
      "流入元：" + (utmText || "（なし）"),
      "LP：" + (b.landing || ""),
      "[" + TAG + "]",
    ].join("\n");

    var options = { description: description };
    var invite = prop_("INVITE_GUEST", "false") === "true";
    if (invite) { options.guests = b.email; options.sendInvites = true; }
    var title = b.meetingLabel + "｜" + b.name + " 様（" + b.method + "）";
    var ev = cal.createEvent(title, start, end, options);
    ev.setTag("fh_email", b.email);
    ev.setTag("fh_name", b.name);
    ev.setTag("fh_brand", b.brandName);
    ev.setTag("fh_label", b.meetingLabel);
    ev.setTag("fh_method", b.method);
    ev.setTag("fh_note", (b.meetingNote || "").slice(0, 500));
    ev.setTag("fh_contact", b.brandTel + " / " + b.brandEmail);

    lock.releaseLock();

    appendRow_(b, utm);
    sendCustomerMail_(b, meetingUrl);
    sendOwnerMail_(b, answersText, utmText);

    return json_({ ok: true, eventId: ev.getId() });
  } catch (err) {
    return json_({ ok: false, error: String(err.message || err) });
  } finally {
    try { lock.releaseLock(); } catch (ignore) {}
  }
}

function appendRow_(b, utm) {
  var sheetId = prop_("SHEET_ID", "");
  if (!sheetId) return;
  var sheet = SpreadsheetApp.openById(sheetId).getSheets()[0];
  if (sheet.getLastRow() === 0) sheet.appendRow(HEADERS);
  sheet.appendRow([
    new Date(b.createdAt), b.slotLabel, b.meetingLabel, b.brandName, cell_(b.name), cell_(b.email), cell_(b.tel), b.method,
    cell_((b.answers || []).map(function (a) { return a.label + ":" + a.value; }).join(" / ")),
    cell_(utm.utm_source), cell_(utm.utm_medium), cell_(utm.utm_campaign), cell_(utm.utm_content), cell_(utm.utm_term),
    cell_(utm.gclid || utm.fbclid || utm.yclid || ""), cell_(b.landing), cell_(b.referrer), "予約", "", "",
  ]);
}

function sendCustomerMail_(b, meetingUrl) {
  var lines = [
    b.name + " 様",
    "",
    "この度は " + b.brandName + " の「" + b.meetingLabel + "」をご予約いただき、ありがとうございます。",
    "以下の内容で承りました。",
    "",
    "■ 日時：" + b.slotLabel,
    "■ 方法：" + b.method,
  ];
  if (b.method.indexOf("オンライン") >= 0) {
    lines.push(meetingUrl ? "■ URL：" + meetingUrl : "■ URL：前日までにメールでお送りします");
  }
  if (b.method.indexOf("電話") >= 0) lines.push("■ お電話：ご登録の番号（" + b.tel + "）へ、時間になりましたらこちらからお掛けします");
  lines = lines.concat([
    "",
    b.meetingNote || "",
    "",
    "日程の変更・キャンセルは、このメールにご返信いただくか、下記までご連絡ください。",
    "",
    "――――――――――――",
    b.brandName,
    "TEL：" + b.brandTel,
    "Mail：" + b.brandEmail,
  ]);
  MailApp.sendEmail({
    to: b.email,
    subject: "【" + b.brandName + "】ご予約を承りました（" + b.slotLabel + "）",
    body: lines.join("\n"),
    name: b.brandName,
    replyTo: b.brandEmail,
  });
}

function sendOwnerMail_(b, answersText, utmText) {
  var owner = prop_("OWNER_EMAIL", Session.getEffectiveUser().getEmail());
  MailApp.sendEmail({
    to: owner,
    subject: "📅 新規予約：" + b.slotLabel + "｜" + b.name + " 様（" + b.meetingLabel + "）",
    body: [
      b.slotLabel + "｜" + b.meetingLabel + "｜" + b.method,
      b.name + " 様　" + b.tel + "　" + b.email,
      "",
      answersText,
      "",
      "流入元：" + (utmText || "（なし）"),
      "LP：" + (b.landing || ""),
      "参照元：" + (b.referrer || ""),
    ].join("\n"),
  });
}

// ───────────────────────── 前日リマインド（1時間おきのトリガーで実行）
function sendReminders() {
  var cal = calendar_();
  var now = new Date();
  var from = new Date(now.getTime() + 20 * 60 * 60 * 1000);
  var to = new Date(now.getTime() + 26 * 60 * 60 * 1000);
  var meetingUrl = prop_("MEETING_URL", "");
  cal.getEvents(from, to).forEach(function (ev) {
    var email = ev.getTag("fh_email");
    if (!email || ev.getTag("fh_reminded") === "1") return;
    var method = ev.getTag("fh_method") || "";
    var when = Utilities.formatDate(ev.getStartTime(), "Asia/Tokyo", "M月d日(E) HH:mm").replace(/\((Mon|Tue|Wed|Thu|Fri|Sat|Sun)\)/, function (m, d) {
      return "(" + { Mon: "月", Tue: "火", Wed: "水", Thu: "木", Fri: "金", Sat: "土", Sun: "日" }[d] + ")";
    });
    var body = [
      ev.getTag("fh_name") + " 様",
      "",
      "明日 " + when + " から「" + ev.getTag("fh_label") + "」のお時間をいただいております。",
      "■ 方法：" + method,
      method.indexOf("オンライン") >= 0 && meetingUrl ? "■ URL：" + meetingUrl : "",
      "",
      ev.getTag("fh_note") || "",
      "",
      "ご都合が悪くなった場合は、お手数ですがこのメールへの返信でお知らせください。",
      "",
      ev.getTag("fh_brand"),
      ev.getTag("fh_contact"),
    ].join("\n");
    MailApp.sendEmail({ to: email, subject: "【リマインド】明日 " + when + "〜 " + ev.getTag("fh_label"), body: body, name: ev.getTag("fh_brand") });
    ev.setTag("fh_reminded", "1");
  });
}

// ───────────────────────── 初期設定・テスト
function setup() {
  var sheetId = prop_("SHEET_ID", "");
  if (sheetId) {
    var sheet = SpreadsheetApp.openById(sheetId).getSheets()[0];
    if (sheet.getLastRow() === 0) sheet.appendRow(HEADERS);
  }
  Logger.log("calendar: " + calendar_().getName());
  Logger.log("token configured: " + (prop_("TOKEN", "").length >= 16));
  Logger.log("owner: " + prop_("OWNER_EMAIL", Session.getEffectiveUser().getEmail()));
}
