// 問い合わせ先のメールアドレス（公開前に実際のアドレスへ変更）
const CONTACT_MAIL = "info@example.com";

const btn = document.querySelector(".menu-btn");
const nav = document.querySelector(".nav");
if (btn && nav) {
  btn.addEventListener("click", () => {
    const open = nav.classList.toggle("open");
    btn.setAttribute("aria-expanded", String(open));
  });
  nav.querySelectorAll("a").forEach(a => a.addEventListener("click", () => nav.classList.remove("open")));
}

document.querySelectorAll('a[href="#"]').forEach(a => a.addEventListener("click", e => e.preventDefault()));

const form = document.querySelector("#contact-form");
if (form) {
  form.addEventListener("submit", e => {
    e.preventDefault();
    const d = new FormData(form);
    const en = document.documentElement.lang === "en";
    const subject = (en ? "[Inquiry] " : "【お問い合わせ】") + d.get("topic");
    const body = [
      (en ? "Name: " : "お名前：") + d.get("name"),
      (en ? "Company: " : "会社名：") + (d.get("company") || ""),
      (en ? "Email: " : "メール：") + d.get("email"),
      "",
      d.get("message"),
    ].join("\n");
    location.href = `mailto:${CONTACT_MAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  });
}

const y = document.querySelector("#year");
if (y) y.textContent = new Date().getFullYear();
