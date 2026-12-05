/**
 * 週次PDCAの診断ロジック（純粋関数）。
 * 導線を上から順に見て「最初に基準を下回った場所」をボトルネックと判定する。
 * 1週間で直すのは1か所だけ（複数同時に変えると、何が効いたかわからなくなる）。
 */

export interface ChannelActual {
  name: string;
  kind: "search" | "social" | "flyer" | "pr" | "event";
  impressions: number;
  clicks: number;
  cost: number;
  leads: number; // 予約（またはリード）数
  consults: number; // 相談実施数
  contracts: number;
  revenue: number;
  /** Meta広告のフリークエンシー（1人あたり表示回数） */
  frequency?: number;
}

export interface Targets {
  ctrSearch: number; // 検索広告の目標CTR %
  ctrSocial: number; // SNS広告の目標CTR %
  cvr: number; // %
  cpa: number; // 円
  showRate: number; // %
  closeRate: number; // %
}

export type Bottleneck = "data" | "volume" | "ctr" | "cvr" | "cost" | "show" | "close" | "fatigue" | "none";

export interface Diagnosis {
  metrics: {
    ctr: number | null;
    cpc: number | null;
    cpm: number | null;
    cvr: number | null;
    cpa: number | null;
    showRate: number | null;
    closeRate: number | null;
    roas: number | null;
  };
  bottleneck: Bottleneck;
  headline: string;
  actions: string[];
}

const ratio = (a: number, b: number) => (b > 0 ? (a / b) * 100 : null);
const div = (a: number, b: number) => (b > 0 ? a / b : null);

export function diagnose(a: ChannelActual, t: Targets): Diagnosis {
  const metrics = {
    ctr: ratio(a.clicks, a.impressions),
    cpc: div(a.cost, a.clicks),
    cpm: a.impressions > 0 ? (a.cost / a.impressions) * 1000 : null,
    cvr: ratio(a.leads, a.clicks),
    cpa: div(a.cost, a.leads),
    showRate: ratio(a.consults, a.leads),
    closeRate: ratio(a.contracts, a.consults),
    roas: div(a.revenue, a.cost),
  };
  const isAd = a.kind === "search" || a.kind === "social";
  const tCtr = a.kind === "search" ? t.ctrSearch : t.ctrSocial;

  // 1) データ不足：クリック100未満 かつ 費用が目標CPAの3倍未満なら、まだ判断しない
  if (isAd && a.clicks < 100 && a.cost < t.cpa * 3 && a.leads < 3) {
    return {
      metrics,
      bottleneck: "data",
      headline: "まだ判断できるだけのデータがありません",
      actions: [
        "設定は変えずに配信を継続（変えると学習がリセットされる）",
        `判断の目安：クリック100回 または 費用 ${Math.round(t.cpa * 3).toLocaleString()}円（目標CPAの3倍）に達するまで待つ`,
        "その間に、次に試すクリエイティブ／広告文を1つ準備しておく",
      ],
    };
  }

  // 2) 費用をかけても予約ゼロ
  if (isAd && a.leads === 0 && a.cost >= t.cpa * 3) {
    return {
      metrics,
      bottleneck: metrics.ctr !== null && metrics.ctr < tCtr * 0.8 ? "ctr" : "cvr",
      headline: "目標CPAの3倍を使って予約0件：この組み合わせは停止",
      actions: [
        "この広告（クリエイティブ／キーワード）は停止する",
        metrics.ctr !== null && metrics.ctr < tCtr * 0.8
          ? "クリック率も低い → 訴求（誰の・どんな悩みか）から作り直す"
          : "クリックはされている → LPのファーストビューとオファーを見直す",
        "新しい案は1つだけ変えて再テスト（訴求 or 画像 or LP）",
      ],
    };
  }

  // 3) 配信量不足
  if (isAd && a.impressions < 1000) {
    return {
      metrics,
      bottleneck: "volume",
      headline: "表示回数が少なすぎます（配信量不足）",
      actions: [
        a.kind === "search" ? "キーワードの検索量が少ない → 部分一致の追加・関連語の拡張・入札の引き上げ" : "ターゲットが狭すぎる → 地域・年齢・興味関心を広げる（Advantage+ オーディエンス）",
        "1日予算が小さすぎないか確認（目標CPAの1/2〜1倍が目安）",
        "広告の審査落ち・支払いエラーがないか確認",
      ],
    };
  }

  // 4) Meta広告の飽き
  if (a.kind === "social" && (a.frequency ?? 0) >= 3 && metrics.ctr !== null && metrics.ctr < tCtr) {
    return {
      metrics,
      bottleneck: "fatigue",
      headline: "同じ人に何度も表示され、飽きられています（フリークエンシー3以上）",
      actions: ["新しいクリエイティブを追加（同じ訴求で画像・冒頭3秒だけ変える）", "ターゲットを広げる", "成果の悪い広告を停止"],
    };
  }

  // 5) クリック率
  if (isAd && metrics.ctr !== null && metrics.ctr < tCtr * 0.8) {
    return {
      metrics,
      bottleneck: "ctr",
      headline: `クリック率 ${metrics.ctr.toFixed(2)}%（目標 ${tCtr}%）：広告が「自分ごと」になっていない`,
      actions:
        a.kind === "search"
          ? ["広告見出しに検索キーワードをそのまま入れる（例：「船 名義変更」→見出しに「船の名義変更」）", "地域名（大阪・関西）と具体的なベネフィットを見出しに", "検索語句レポートで無関係な語句を除外キーワードに追加"]
          : ["冒頭の一言を「ターゲットの呼びかけ」に（例：「船の免許、期限切れていませんか？」）", "画像・動画の最初の3秒を変える（顔・手元・書類など具体物）", "8コマ漫画は1コマ目に悩みのセリフを大きく"],
    };
  }

  // 6) LP・フォームのCVR
  if (metrics.cvr !== null && (isAd ? metrics.cvr < t.cvr * 0.8 : false)) {
    return {
      metrics,
      bottleneck: "cvr",
      headline: `予約率 ${metrics.cvr.toFixed(2)}%（目標 ${t.cvr}%）：LPかフォームで離脱している`,
      actions: [
        "GA4で「lp_view → cta_click → form_start → generate_lead → booking_complete」のどこで落ちているか確認",
        "cta_click が少ない → ファーストビューの見出しとボタン文言を変える（広告の言葉とLPの見出しを揃える）",
        "form_start 以降で落ちる → 質問数を減らす／日程の枠を増やす",
      ],
    };
  }

  // 7) 単価高騰（CTR・CVRは基準内なのにCPAが高い）
  if (isAd && metrics.cpa !== null && metrics.cpa > t.cpa * 1.2) {
    return {
      metrics,
      bottleneck: "cost",
      headline: `CPA ${Math.round(metrics.cpa).toLocaleString()}円（目標 ${t.cpa.toLocaleString()}円）：クリック単価・表示単価が高い`,
      actions:
        a.kind === "search"
          ? ["品質スコアの低いキーワードを確認（広告文・LPとの関連性を上げる）", "高いのに成果のないキーワードの入札を下げる／停止", "配信時間帯・地域を成果の出ている所に寄せる"]
          : ["配置（ストーリーズ／リール／フィード）別の成果を見て、悪い配置の比重を下げる", "ターゲットを広げてCPMを下げる", "最適化イベントが「Lead」になっているか確認"],
    };
  }

  // 8) 予約→実施
  if (a.leads >= 3 && metrics.showRate !== null && metrics.showRate < t.showRate * 0.9) {
    return {
      metrics,
      bottleneck: "show",
      headline: `相談の実施率 ${metrics.showRate.toFixed(0)}%（目標 ${t.showRate}%）：予約後にすっぽかされている`,
      actions: ["前日と1時間前にリマインド（メール＋LINE）", "予約直後に「当日準備するもの」を送って期待感を高める", "予約から相談日までの日数を短くする（2〜5日後の枠を多めに）"],
    };
  }

  // 9) 相談→成約
  if (a.consults >= 3 && metrics.closeRate !== null && metrics.closeRate < t.closeRate * 0.9) {
    return {
      metrics,
      bottleneck: "close",
      headline: `成約率 ${metrics.closeRate.toFixed(0)}%（目標 ${t.closeRate}%）：相談の進め方かオファーに課題`,
      actions: ["相談の録画・メモを見返し「お客様の理想と現状のギャップ」を聞けているか確認", "料金の伝え方を「総額＋含まれるもの」に統一", "その場で決めない人へのフォロー（3日後に要点まとめを送る）"],
    };
  }

  return {
    metrics,
    bottleneck: "none",
    headline: "基準をクリア：勝ちパターンです",
    actions: ["予算を20%ずつ増やす（一気に増やすと学習がリセットされる）", "勝っている訴求で、画像・動画のバリエーションを追加", "この週の設定と数字を「勝ちパターン集」に記録"],
  };
}

export function buildAiPrompt(params: {
  business: string;
  week: string;
  rows: { actual: ChannelActual; diagnosis: Diagnosis }[];
  targets: Targets;
  memo: string;
}): string {
  const lines = params.rows.map(({ actual: a, diagnosis: d }) => {
    const m = d.metrics;
    const f = (v: number | null, digits = 1, unit = "") => (v === null ? "-" : `${v.toFixed(digits)}${unit}`);
    return `- ${a.name}: 表示${a.impressions} / クリック${a.clicks} / 費用${a.cost}円 / 予約${a.leads} / 相談${a.consults} / 成約${a.contracts} / 売上${a.revenue}円 | CTR ${f(m.ctr, 2, "%")} CVR ${f(m.cvr, 2, "%")} CPA ${f(m.cpa, 0, "円")} 実施率 ${f(m.showRate, 0, "%")} 成約率 ${f(m.closeRate, 0, "%")} | 自動判定: ${d.headline}`;
  });
  return `あなたは、ダイレクトレスポンスマーケティング・LP改善・Meta広告とリスティング広告の運用・ランチェスター戦略に詳しいマーケティング責任者です。
以下は「${params.business}」の${params.week}の集客実績です。

## 目標（KPI）
CTR 検索${params.targets.ctrSearch}%・SNS${params.targets.ctrSocial}% / LP→予約率 ${params.targets.cvr}% / CPA ${params.targets.cpa}円 / 相談実施率 ${params.targets.showRate}% / 成約率 ${params.targets.closeRate}%

## 今週の実績
${lines.join("\n")}

## 担当者メモ（今週やったこと・気づき）
${params.memo || "（なし）"}

## お願い
1. 導線（表示→クリック→予約→相談→成約）のどこが一番のボトルネックか、数字の根拠つきで1つに絞ってください。データ不足なら「判断保留」と言ってください。
2. 来週試す改善案を3つ、優先順に。各案に「仮説（なぜ効くと考えるか）」「具体的な変更内容（広告文やLPの見出しなら実際の文案まで）」「判断基準（何がどうなれば成功か）」を書いてください。
3. 来週の予算配分の提案（増やす／減らす／止めるチャネル）。
4. 誇大表現・根拠のない「No.1」「必ず」などは使わず、士業・事業者として信頼を損なわない表現にしてください。`;
}
