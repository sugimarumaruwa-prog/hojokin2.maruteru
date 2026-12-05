// Funnel Hub の画面を Figma 取り込み用の HTML に書き出す。
//
// 使い方（funnel-hub/ で）:
//   npm run build
//   BOOKING_ALLOW_DEMO=true npx next start -p 3123 &
//   node scripts/figma-export.cjs            # → .figma-export/ に3つのHTML
//
// 出力した HTML は、Figma MCP の html_to_figma（cssSelector: ".screen"）に POST すると、
// 1画面＝1フレームの編集できるレイヤーになる。手順は docs/design/figma.md。
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const BASE = process.env.FIGMA_EXPORT_BASE || 'http://localhost:3123';
const OUT = process.argv[2] || path.join(__dirname, '..', '.figma-export');

const LP_SCREENS = [
  ['umimaru-meigi', 'LP 海丸｜船の名義変更'],
  ['umimaru-menkyo', 'LP 海丸｜船舶免許の更新'],
  ['umimaru-touki', 'LP 海丸｜船舶登記・登録'],
  ['umimaru-komon', 'LP 海丸｜顧問プラン'],
  ['maruteru', 'LP マールテル｜集客の仕組み化'],
  ['school', 'LP スクール｜AI×本×実装'],
];
const DESKTOP_SCREENS = [
  ['/', 'ハブ（管理用トップ）'],
  ['/tools/simulator', 'ツール｜広告予算シミュレーター'],
  ['/tools/pdca', 'ツール｜週次PDCAボード'],
  ['/lp/umimaru-meigi', 'LP 海丸｜名義変更（PC）'],
  ['/lp/maruteru', 'LP マールテル（PC）'],
];
const STEP_LABELS = ['ご相談内容', '状況', '連絡先（入力済み）', '日時選択'];

async function snapshot(page) {
  return page.evaluate(() => {
    const css = [];
    const walk = (rules) => {
      for (const r of rules) {
        if (r instanceof CSSMediaRule) { if (matchMedia(r.conditionText).matches) walk(r.cssRules); }
        else if (r instanceof CSSSupportsRule) walk(r.cssRules);
        else css.push(r.cssText);
      }
    };
    for (const s of document.styleSheets) { try { walk(s.cssRules); } catch (e) { /* cross-origin */ } }
    document.querySelectorAll('input').forEach((el) => {
      if (el.type === 'checkbox' || el.type === 'radio') el.toggleAttribute('checked', el.checked);
      else el.setAttribute('value', el.value);
    });
    document.querySelectorAll('textarea').forEach((el) => { el.textContent = el.value; });
    document.querySelectorAll('select').forEach((el) => {
      [...el.options].forEach((o) => o.toggleAttribute('selected', o.selected));
    });
    const body = document.body.cloneNode(true);
    body.querySelectorAll('script,noscript,next-route-announcer,.lp-sticky,.bk-hp,iframe,link').forEach((n) => n.remove());
    return { css: css.join('\n'), html: body.innerHTML };
  });
}

async function answerStep(page) {
  for (const g of await page.$$('.bk-options')) {
    if (!(await g.$('.bk-option.is-selected'))) {
      const opt = await g.$('.bk-option');
      if (opt) { await opt.click(); await page.waitForTimeout(450); }
    }
  }
  const sample = {
    name: '海野 太郎', email: 'taro@example.com', tel: '090-0000-0000', company: '株式会社サンプル',
    message: '中古ボートを購入したので名義変更をお願いしたいです。',
  };
  for (const input of await page.$$('.bk-card .bk-input')) {
    const key = ((await input.getAttribute('id')) || '').replace(/^f-/, '');
    if ((await input.inputValue()) === '') await input.fill(sample[key] || 'サンプル');
  }
}

const stepNo = async (page) => {
  const t = (await page.textContent('.bk-progress-label').catch(() => '')) || '';
  const m = t.match(/(\d)\s*\/\s*4/);
  return m ? Number(m[1]) : 0;
};

// 予約フローを最初から最後まで進め、各ステップを記録する
async function bookingFlow(ctx, url, label) {
  const page = await ctx.newPage();
  await page.goto(BASE + url, { waitUntil: 'networkidle' });
  const shots = [];
  const push = async (name) => shots.push({ name: `${label}｜${name}`, ...(await snapshot(page)) });
  await push(`1/4 ${STEP_LABELS[0]}`);
  for (let guard = 0; guard < 6; guard++) {
    const before = await stepNo(page);
    await answerStep(page);
    if ((await stepNo(page)) === before) {
      await page.click('.bk-card .bk-nav .cta');
      await page.waitForTimeout(400);
    }
    const n = await stepNo(page);
    if (await page.$('.bk-times')) {
      await page.waitForSelector('.bk-time');
      const times = await page.$$('.bk-time');
      await times[Math.min(2, times.length - 1)].click();
      await page.waitForTimeout(200);
      await push(`4/4 ${STEP_LABELS[3]}`);
      await page.click('.bk-card .bk-nav .cta');
      await page.waitForSelector('.bk-done', { timeout: 10000 });
      await push('完了');
      break;
    }
    if (await page.$('.bk-card .bk-input')) await answerStep(page);
    await push(`${n}/4 ${STEP_LABELS[n - 1] || ''}`);
  }
  await page.close();
  return shots;
}

async function single(ctx, url, name) {
  const page = await ctx.newPage();
  await page.goto(BASE + url, { waitUntil: 'networkidle' });
  await page.waitForTimeout(300);
  const s = { name, ...(await snapshot(page)) };
  await page.close();
  return s;
}

const esc = (s) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

function board(shots, width, extraCss = '') {
  const screens = shots
    .map((s, i) => `<section class="screen" id="screen-${i + 1}" data-name="${esc(s.name)}" aria-label="${esc(s.name)}">${s.html}</section>`)
    .join('\n');
  return `<!DOCTYPE html>
<html lang="ja"><head><meta charset="utf-8"><title>Funnel Hub</title>
<style>
${shots[0].css}
html, body { background: #E9ECF0 !important; }
*, *::before, *::after { animation: none !important; transition: none !important; }
body, body * { font-family: "Noto Sans JP", sans-serif !important; }
.board { display: flex; gap: 120px; align-items: flex-start; padding: 120px; width: max-content; }
.screen { width: ${width}px; background: #fff; position: relative; overflow: hidden; flex: none; }
.lp-header, .bk-progress { position: relative !important; }
.bk, .tool-page { min-height: auto !important; }
${extraCss}
</style></head>
<body><div class="board">
${screens}
</div></body></html>`;
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch();

  const mobile = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  await mobile.addInitScript(() => { try { localStorage.clear(); } catch (e) { /* ignore */ } });

  const lps = [];
  for (const [slug, name] of LP_SCREENS) lps.push(await single(mobile, `/lp/${slug}`, name));
  fs.writeFileSync(path.join(OUT, 'a-lp-mobile.html'), board(lps, 390));

  const booking = [
    ...(await bookingFlow(mobile, '/booking/umimaru?lp=umimaru-meigi&utm_source=instagram&utm_medium=paid_social', '予約 海丸')),
    { ...(await single(mobile, '/booking/hojokin?topic=kankocho&diagnosis=S&utm_source=kankocho_shindan', '')), name: '予約 補助金｜診断結果から2/4へ引継ぎ' },
    { ...(await single(mobile, '/booking/maruteru', '')), name: '予約 マールテル｜1/4（ブランド色）' },
  ];
  fs.writeFileSync(path.join(OUT, 'b-booking-mobile.html'),
    board(booking, 390, '.screen { min-height: 844px; background: #F6F7F9; } .screen .bk { min-height: 844px !important; }'));

  const desk = await browser.newContext({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: 1 });
  const tools = [];
  for (const [url, name] of DESKTOP_SCREENS) tools.push(await single(desk, url, name));
  fs.writeFileSync(path.join(OUT, 'c-tools-desktop.html'), board(tools, 1280));

  await browser.close();
  const list = { lp: lps.map((s) => s.name), booking: booking.map((s) => s.name), tools: tools.map((s) => s.name) };
  console.log(JSON.stringify(list, null, 2));
  console.log(`→ ${OUT}`);
})();
