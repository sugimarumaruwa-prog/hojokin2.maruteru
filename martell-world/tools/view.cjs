// 使い方: node view.cjs <node_modules> <出力先の頭> '<[[名前,[カメラ],[見る先],時間帯,画角,{}],...]>'
const path = require('path'), http = require('http'), fs = require('fs'); const { chromium } = require('playwright');
const [, , , out, js] = process.argv, root = path.join(__dirname, '..'), mt = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.webp': 'image/webp' };
(async () => {
  const sv = http.createServer((q, s) => { const f = path.join(root, decodeURIComponent(q.url.split('?')[0])); fs.readFile(f, (e, d) => { s.writeHead(e ? 404 : 200, { 'content-type': mt[path.extname(f)] || 'application/octet-stream' }); s.end(d); }); }).listen(0); const port = sv.address().port;
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await b.newPage({ viewport: { width: 1100, height: 700 } }); let n = 0; p.on('console', m => { if (['error', 'warning'].includes(m.type()) && n++ < 8) console.log(m.text().slice(0, 900)); }); p.on('pageerror', e => console.log('ERR', e.message, (e.stack || '').slice(0, 300)));
  await p.goto(`http://localhost:${port}/tools/viewer.html`); await p.waitForFunction('window.ready', null, { timeout: 30000 }); const run = eval('async p=>{' + '}');
  for (const [nm, ...a] of JSON.parse(js)) { const i = await p.evaluate(a => window.shot(...a), a); await p.screenshot({ path: `${out}${nm}.png` }); console.log(nm, i.join(' ')); }
  await b.close(); sv.close();
})().catch(e => { console.log('FAIL', e.message); process.exit(1); });
