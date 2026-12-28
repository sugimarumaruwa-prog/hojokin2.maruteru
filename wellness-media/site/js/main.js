{
  // ▼ 差し替えポイント：問い合わせ先メールアドレス
  const CONTACT_MAIL = "info@example.com";

  // スマホメニュー
  const btn = document.getElementById("menuBtn");
  const nav = document.getElementById("nav");
  if (btn && nav) {
    btn.addEventListener("click", () => {
      const open = nav.classList.toggle("open");
      btn.setAttribute("aria-expanded", String(open));
      btn.setAttribute("aria-label", open ? "メニューを閉じる" : "メニューを開く");
    });
    nav.addEventListener("click", (e) => {
      if (e.target.closest("a")) {
        nav.classList.remove("open");
        btn.setAttribute("aria-expanded", "false");
      }
    });
  }

  // 写真：画像ファイルがあれば表示、なければイラストのまま
  const hidePh = (img) => {
    const note = img.parentElement && img.parentElement.querySelector("[data-ph-note]");
    if (note) note.remove();
  };
  document.querySelectorAll("img[data-fallback]").forEach((img) => {
    const fail = () => img.remove();
    if (img.complete) {
      if (img.naturalWidth === 0) fail(); else hidePh(img);
    } else {
      img.addEventListener("error", fail, { once: true });
      img.addEventListener("load", () => hidePh(img), { once: true });
    }
  });

  // SNSリンク：URL未設定（#）のものはページ先頭へ飛ばないようにする
  document.querySelectorAll("a[data-sns]").forEach((a) => {
    if (a.getAttribute("href") === "#") {
      a.title = "アカウント開設後にURLを設定";
      a.addEventListener("click", (e) => e.preventDefault());
    }
  });

  // お問い合わせ：入力内容からメールを作成
  const form = document.getElementById("contactForm");
  const msg = document.getElementById("formMsg");
  const mailText = document.getElementById("mailText");
  if (mailText) mailText.textContent = CONTACT_MAIL;
  if (form) {
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      const v = (id) => document.getElementById(id).value.trim();
      const type = v("f-type"), name = v("f-name"), org = v("f-org"), mail = v("f-mail"), body = v("f-body");
      if (!type || !name || !mail || !body) {
        msg.textContent = "必須項目を入力してください。";
        return;
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(mail)) {
        msg.textContent = "メールアドレスの形式をご確認ください。";
        return;
      }
      const subject = `【${type}】${org ? org + " " : ""}${name}様`;
      const text = `ご用件：${type}\nお名前：${name}\n会社名：${org || "-"}\nメール：${mail}\n\n${body}`;
      location.href = `mailto:${CONTACT_MAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(text)}`;
      msg.textContent = `メールアプリが開かない場合は ${CONTACT_MAIL} まで直接お送りください。`;
    });
  }

  const yr = document.getElementById("yr");
  if (yr) yr.textContent = String(new Date().getFullYear());
}
