#!/usr/bin/env node
/* =====================================================================
 * tactical-briefing — render.cjs
 * Renders a story.js to MP4 (H.264 + synthesized SFX), stills, a
 * contact sheet, or a single self-contained HTML player.
 *
 *   node render.cjs <story.js> [options]
 *
 *   --out <file>        output (.mp4 | .png | .html)       default: <story dir>/out/<name>.mp4
 *   --sheet [n]         contact sheet PNG of n evenly spaced frames (default 12)
 *   --times a,b,c       explicit times (s) for --sheet / --still
 *   --still <t>         single PNG frame at time t
 *   --bundle            write one self-contained HTML player (for sharing / artifacts)
 *   --size 9:16         override aspect (16:9 | 9:16 | 1:1 | 4:5) for vertical reels etc.
 *   --scale <k>         render scale (0.5 = fast draft at half resolution)
 *   --fps <n>           override story fps
 *   --from <s> --to <s> render only a time range
 *   --workers <n>       parallel browser workers (default: cpus-1, max 4)
 *   --audio <file>      narration / music to mix in (SFX are ducked under it)
 *   --no-sfx            no synthesized sound effects
 *   --crf <n>           x264 quality (default 18; lower = better/larger)
 *
 * Needs: Playwright (chromium) + ffmpeg on PATH. Fonts load from Google
 * Fonts, so the machine needs internet the first time.
 * ===================================================================== */
'use strict';
const fs = require('fs');
const path = require('path');
const http = require('http');
const os = require('os');
const { spawn, spawnSync } = require('child_process');

let chromium;
try { ({ chromium } = require('playwright')); } catch (e) {
  try { ({ chromium } = require(require.resolve('playwright', { paths: [process.cwd(), '/usr/lib/node_modules', '/usr/local/lib/node_modules'] }))); } catch (e2) {
    console.error('Playwright not found. Install with: npm i -D playwright && npx playwright install chromium');
    process.exit(1);
  }
}

// ---------------- args ----------------
const argv = process.argv.slice(2);
if (!argv.length || argv.includes('-h') || argv.includes('--help')) {
  console.log(fs.readFileSync(__filename, 'utf8').split('\n').slice(2, 27).join('\n').replace(/^ \* ?/gm, ''));
  process.exit(0);
}
const opt = { _: [] };
for (let i = 0; i < argv.length; i++) {
  const a = argv[i];
  if (a.startsWith('--')) {
    const k = a.slice(2);
    const nxt = argv[i + 1];
    if (nxt != null && !nxt.startsWith('--') && !['no-sfx', 'bundle'].includes(k)) { opt[k] = nxt; i++; }
    else opt[k] = true;
  } else opt._.push(a);
}
const storyPath = path.resolve(opt._[0]);
if (!fs.existsSync(storyPath)) { console.error('story not found:', storyPath); process.exit(1); }
const ENGINE = path.resolve(__dirname, '..', 'engine');
const name = path.basename(path.dirname(storyPath)) === 'briefings' ? path.basename(storyPath, '.js') : path.basename(path.dirname(storyPath));
const outDir = path.join(path.dirname(storyPath), 'out');
const mode = opt.bundle ? 'bundle' : opt.sheet ? 'sheet' : opt.still != null ? 'still' : 'video';
const sfx = opt.size ? '-' + String(opt.size).replace(':', 'x') : '';
const defaultOut = { video: `${name}${sfx}.mp4`, sheet: `${name}${sfx}-sheet.png`, still: `${name}${sfx}-${opt.still}s.png`, bundle: `${name}.html` }[mode];
const outFile = path.resolve(opt.out || path.join(outDir, defaultOut));
fs.mkdirSync(path.dirname(outFile), { recursive: true });

// ---------------- bundle (no browser needed) ----------------
if (mode === 'bundle') {
  let html = fs.readFileSync(path.join(ENGINE, 'player.html'), 'utf8');
  const inline = (f) => fs.readFileSync(f, 'utf8').replace(/<\/script>/gi, '<\\/script>');
  const storySrc = inline(storyPath);
  // geo packs the story needs
  const sandbox = { window: {} };
  try { new Function('window', storySrc)(sandbox.window); } catch (e) { console.error('story.js failed to evaluate:', e.message); process.exit(1); }
  const story = sandbox.window.STORY || {};
  const geo = ((story.world && story.world.geo) || []).map((g) => {
    const f = /\.js$/.test(g) ? path.resolve(path.dirname(storyPath), g) : path.resolve(ENGINE, '..', 'assets', 'geo', g + '.js');
    return `<script>${inline(f)}</script>`;
  }).join('\n');
  // images -> data URLs
  let storyInline = storySrc;
  JSON.stringify(story, (k, v) => {
    if ((k === 'img' || k === 'bgImg') && typeof v === 'string' && !v.startsWith('data:')) {
      const f = path.resolve(path.dirname(storyPath), v);
      if (fs.existsSync(f)) {
        const ext = path.extname(f).slice(1).toLowerCase().replace('jpg', 'jpeg');
        storyInline = storyInline.split(JSON.stringify(v)).join(JSON.stringify(`data:image/${ext};base64,` + fs.readFileSync(f).toString('base64')))
          .split(`'${v}'`).join(JSON.stringify(`data:image/${ext};base64,` + fs.readFileSync(f).toString('base64')));
      }
    }
    return v;
  });
  html = html
    .replace('<script src="core.js"></script>', `<script>${inline(path.join(ENGINE, 'core.js'))}</script>`)
    .replace('<script src="world.js"></script>', `<script>${inline(path.join(ENGINE, 'world.js'))}</script>`)
    .replace('<script src="shots.js"></script>', `<script>${inline(path.join(ENGINE, 'shots.js'))}</script>\n${geo}\n<script>${storyInline.replace(/<\/script>/gi, '<\\/script>')}</script>`)
    .replace(/<title>.*?<\/title>/, `<title>${(story.meta && (story.meta.title || story.meta.op)) || 'Briefing'}</title>`);
  fs.writeFileSync(outFile, html);
  console.log('bundle written:', outFile, `(${(fs.statSync(outFile).size / 1024).toFixed(0)} KB)`);
  process.exit(0);
}

// ---------------- static server (same-origin, so canvas export works) ----------------
function commonRoot(a, b) {
  const A = a.split(path.sep), B = b.split(path.sep);
  let i = 0;
  while (i < A.length && i < B.length && A[i] === B[i]) i++;
  return A.slice(0, i).join(path.sep) || path.sep;
}
const ROOT = commonRoot(ENGINE, path.dirname(storyPath));
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.css': 'text/css' };
function startServer() {
  return new Promise((res) => {
    const srv = http.createServer((req, resp) => {
      const p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
      const f = path.join(ROOT, p);
      if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { resp.writeHead(404); resp.end(); return; }
      resp.writeHead(200, { 'Content-Type': MIME[path.extname(f).toLowerCase()] || 'application/octet-stream' });
      fs.createReadStream(f).pipe(resp);
    });
    srv.listen(0, '127.0.0.1', () => res(srv));
  });
}
const rel = (f) => '/' + path.relative(ROOT, f).split(path.sep).map(encodeURIComponent).join('/');

async function openPage(browser, port, scale) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errors.push(m.text()); });
  const size = opt.size ? `&size=${encodeURIComponent(opt.size)}` : '';
  const url = `http://127.0.0.1:${port}${rel(path.join(ENGINE, 'player.html'))}?render=1&scale=${scale}${size}&story=${encodeURIComponent(rel(storyPath))}`;
  await page.goto(url);
  try {
    await page.waitForFunction(() => (window.BR && window.BR.ready) || window.BR_ERROR, null, { timeout: 90000 });
  } catch (e) {
    throw new Error('player did not become ready.\n' + errors.join('\n'));
  }
  const err = await page.evaluate(() => window.BR_ERROR || null);
  if (err) throw new Error(err);
  if (errors.length) console.warn('[page]', errors.slice(0, 5).join('\n'));
  return { page, ctx };
}

async function grab(page, t, type = 'png') {
  const data = await page.evaluate(([t, type]) => { BR.renderAt(t); return BR.canvas.toDataURL(type === 'png' ? 'image/png' : 'image/jpeg', 0.95); }, [t, type]);
  return Buffer.from(data.slice(data.indexOf(',') + 1), 'base64');
}

function run(cmd, args, opts = {}) {
  const r = spawnSync(cmd, args, { stdio: ['ignore', 'inherit', 'inherit'], ...opts });
  if (r.status !== 0) throw new Error(`${cmd} failed (${r.status})`);
}

// ---------------- SFX synth (deterministic) ----------------
function synth(cues, dur, sr = 48000) {
  const n = Math.ceil((dur + 0.2) * sr);
  const L = new Float32Array(n), R = new Float32Array(n);
  let seed = 12345;
  const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff * 2 - 1; };
  // drone bed
  let lp1 = 0, lp2 = 0;
  for (let i = 0; i < n; i++) {
    const t = i / sr;
    const env = Math.min(1, t / 2.5) * Math.min(1, (dur - t) / 2.5);
    const lfo = 0.6 + 0.4 * Math.sin(2 * Math.PI * 0.07 * t);
    lp1 += (rnd() - lp1) * 0.004; lp2 += (rnd() - lp2) * 0.004;
    const bL = 0.05 * Math.sin(2 * Math.PI * 55 * t) + 0.03 * Math.sin(2 * Math.PI * 82.41 * t + Math.sin(t * 0.5)) + 0.018 * Math.sin(2 * Math.PI * 110.2 * t) * lfo + lp1 * 0.6;
    const bR = 0.05 * Math.sin(2 * Math.PI * 55.15 * t) + 0.03 * Math.sin(2 * Math.PI * 82.2 * t + Math.cos(t * 0.5)) + 0.018 * Math.sin(2 * Math.PI * 109.9 * t) * lfo + lp2 * 0.6;
    L[i] += bL * env * 0.9; R[i] += bR * env * 0.9;
  }
  const add = (t0, len, fn, pan = 0) => {
    const s0 = Math.floor(t0 * sr), m = Math.floor(len * sr);
    const gl = Math.min(1, 1 - pan), gr = Math.min(1, 1 + pan);
    for (let k = 0; k < m && s0 + k < n; k++) { if (s0 + k < 0) continue; const v = fn(k / sr, k / m); L[s0 + k] += v * gl; R[s0 + k] += v * gr; }
  };
  let last = {};
  for (const c of cues) {
    // avoid machine-gun stacking of identical cues
    if (last[c.k] != null && c.t - last[c.k] < (c.k === 'type' ? 0.04 : 0.06)) continue;
    last[c.k] = c.t;
    const pan = ((c.t * 7.13) % 1) * 0.6 - 0.3;
    switch (c.k) {
      case 'boom':
      case 'shot': {
        const big = c.k === 'boom' ? 1.4 : 1;
        let ph = 0;
        add(c.t, 1.4, (t) => { const f = 30 + 110 * Math.exp(-t * 5); ph += (2 * Math.PI * f) / sr; return Math.sin(ph) * 0.42 * big * Math.exp(-t * 2.6); });
        let hp = 0, prev = 0;
        add(c.t - 0.18, 0.35, (t, p) => { const x = rnd(); hp = 0.85 * (hp + x - prev); prev = x; return hp * 0.08 * Math.sin(Math.PI * p) ** 2; });
        break;
      }
      case 'glitch':
        add(c.t, 0.22, (t) => { const s = Math.floor(t * 900) % 7 === 0 ? rnd() : 0; return (Math.round(rnd() * 3) / 3) * 0.06 * Math.exp(-t * 8) + s * 0.08; }, pan);
        break;
      case 'blip': {
        const f = 1400 + ((c.t * 1000) % 3) * 300;
        add(c.t, 0.09, (t) => Math.sin(2 * Math.PI * f * t) * 0.07 * Math.exp(-t * 45) + Math.sin(2 * Math.PI * f * 2 * t) * 0.02 * Math.exp(-t * 60), pan);
        break;
      }
      case 'ok':
        add(c.t, 0.12, (t) => Math.sin(2 * Math.PI * 880 * t) * 0.06 * Math.exp(-t * 30), pan);
        add(c.t + 0.09, 0.2, (t) => Math.sin(2 * Math.PI * 1320 * t) * 0.06 * Math.exp(-t * 20), pan);
        break;
      case 'stamp':
        add(c.t, 0.25, (t) => (rnd() * 0.25 + Math.sin(2 * Math.PI * 90 * t) * 0.5) * Math.exp(-t * 28), 0);
        break;
      case 'tick':
        add(c.t, 0.02, (t) => Math.sin(2 * Math.PI * 3200 * t) * 0.03 * Math.exp(-t * 300), pan);
        break;
      case 'type':
        add(c.t, 0.015, (t) => rnd() * 0.035 * Math.exp(-t * 400), pan * 0.5);
        break;
    }
  }
  // soft limiter + wav
  const buf = Buffer.alloc(44 + n * 4);
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + n * 4, 4); buf.write('WAVE', 8); buf.write('fmt ', 12);
  buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(2, 22); buf.writeUInt32LE(sr, 24);
  buf.writeUInt32LE(sr * 4, 28); buf.writeUInt16LE(4, 32); buf.writeUInt16LE(16, 34); buf.write('data', 36); buf.writeUInt32LE(n * 4, 40);
  for (let i = 0; i < n; i++) {
    buf.writeInt16LE(Math.round(Math.tanh(L[i] * 1.2) * 0.9 * 32767), 44 + i * 4);
    buf.writeInt16LE(Math.round(Math.tanh(R[i] * 1.2) * 0.9 * 32767), 46 + i * 4);
  }
  return buf;
}

// ---------------- main ----------------
(async () => {
  const T0 = Date.now();
  const srv = await startServer();
  const port = srv.address().port;
  const browser = await chromium.launch();
  const scale = parseFloat(opt.scale || '1');
  try {
    const { page } = await openPage(browser, port, scale);
    const info = await page.evaluate(() => ({ dur: BR.duration, fps: BR.fps, W: BR.W, H: BR.H, shots: BR.story.shots.map((s) => [s.type, +s.start.toFixed(2), +s.dur.toFixed(2)]) }));
    console.log(`story: ${path.relative(process.cwd(), storyPath)}  ${info.W}x${info.H}  ${info.dur.toFixed(1)}s  ${info.shots.length} shots`);
    info.shots.forEach(([t, s, d], i) => console.log(`  ${String(i + 1).padStart(2)}. ${t.padEnd(11)} @${String(s).padStart(6)}s  ${d}s`));

    if (mode === 'still' || mode === 'sheet') {
      let times = opt.times ? String(opt.times).split(',').map(Number) : null;
      if (mode === 'still') {
        const png = await grab(page, times ? times[0] : parseFloat(opt.still));
        fs.writeFileSync(outFile, png);
      } else {
        const n = parseInt(opt.sheet === true ? '12' : opt.sheet, 10) || 12;
        if (!times) {
          // middle of each shot, plus extra evenly spaced frames
          times = info.shots.map(([, s, d]) => +(s + d * 0.7).toFixed(2));
          for (let i = 0; times.length < n; i++) times.push(+(((i + 0.5) / n) * info.dur).toFixed(2));
          times = [...new Set(times)].sort((a, b) => a - b).slice(0, Math.max(n, info.shots.length));
        }
        const data = await page.evaluate(([ts]) => BR.contactSheet(ts, 4, 480), [times]);
        fs.writeFileSync(outFile, Buffer.from(data.split(',')[1], 'base64'));
      }
      console.log('written:', outFile);
      return;
    }

    // ---- video ----
    const fps = parseInt(opt.fps || info.fps, 10);
    const t0 = parseFloat(opt.from || '0'), t1 = Math.min(info.dur, parseFloat(opt.to || String(info.dur)));
    const N = Math.max(1, Math.round((t1 - t0) * fps));
    const workers = Math.max(1, Math.min(parseInt(opt.workers || String(Math.min(4, Math.max(1, os.cpus().length - 1))), 10), N));
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'brf-'));
    const crf = String(opt.crf || 18);
    console.log(`rendering ${N} frames @${fps}fps with ${workers} worker(s)…`);
    const chunk = Math.ceil(N / workers);
    let done = 0;
    const tick = setInterval(() => process.stdout.write(`\r  ${done}/${N} frames  ${((Date.now() - T0) / 1000).toFixed(0)}s`), 1000);
    const segs = await Promise.all(Array.from({ length: workers }, async (_, w) => {
      const a = w * chunk, b = Math.min(N, a + chunk);
      if (a >= b) return null;
      const p = w === 0 ? page : (await openPage(browser, port, scale)).page;
      const seg = path.join(tmp, `seg${w}.mp4`);
      const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(fps), '-c:v', 'png', '-i', '-',
        '-c:v', 'libx264', '-preset', 'medium', '-crf', crf, '-pix_fmt', 'yuv420p', '-r', String(fps), seg], { stdio: ['pipe', 'inherit', 'inherit'] });
      const closed = new Promise((res, rej) => ff.on('close', (c) => (c === 0 ? res() : rej(new Error('ffmpeg segment failed ' + c)))));
      for (let f = a; f < b; f++) {
        const png = await grab(p, t0 + f / fps);
        if (!ff.stdin.write(png)) await new Promise((r) => ff.stdin.once('drain', r));
        done++;
      }
      ff.stdin.end();
      await closed;
      return seg;
    }));
    clearInterval(tick);
    process.stdout.write(`\r  ${N}/${N} frames  ${((Date.now() - T0) / 1000).toFixed(0)}s\n`);
    const list = path.join(tmp, 'list.txt');
    fs.writeFileSync(list, segs.filter(Boolean).map((s) => `file '${s}'`).join('\n'));
    const silent = path.join(tmp, 'video.mp4');
    run('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', list, '-c', 'copy', silent]);

    // ---- audio ----
    const inputs = ['-i', silent];
    const filters = [];
    let amap = null;
    if (!opt['no-sfx']) {
      const cues = (await page.evaluate(() => BR.cues())).map((c) => ({ ...c, t: c.t - t0 })).filter((c) => c.t >= 0 && c.t < t1 - t0);
      const wav = path.join(tmp, 'sfx.wav');
      fs.writeFileSync(wav, synth(cues, t1 - t0));
      inputs.push('-i', wav);
      amap = '1:a';
    }
    if (opt.audio === true) console.warn('  --audio needs a file (narration / music); using sound effects only');
    if (opt.audio && opt.audio !== true) {
      const af = path.resolve(String(opt.audio));
      if (!fs.existsSync(af)) throw new Error(`audio file not found: ${af}`);
      inputs.push('-i', af);
      const ni = inputs.filter((x) => x === '-i').length - 1;
      if (amap) { filters.push(`[1:a]volume=0.55[s];[${ni}:a]volume=1.0[v];[s][v]amix=inputs=2:duration=first:normalize=0[a]`); amap = '[a]'; }
      else amap = `${ni}:a`;
    }
    const args = ['-y', '-loglevel', 'error', ...inputs];
    if (filters.length) args.push('-filter_complex', filters.join(';'));
    args.push('-map', '0:v');
    if (amap) args.push('-map', amap, '-c:a', 'aac', '-b:a', '192k');
    args.push('-c:v', 'copy', '-t', String(t1 - t0), '-movflags', '+faststart', outFile);
    run('ffmpeg', args);
    fs.rmSync(tmp, { recursive: true, force: true });
    console.log(`written: ${outFile}  (${(fs.statSync(outFile).size / 1048576).toFixed(1)} MB, ${((Date.now() - T0) / 1000).toFixed(0)}s)`);
  } finally {
    await browser.close();
    srv.close();
  }
})().catch((e) => { console.error(e.message || e); process.exit(1); });
