/* =====================================================================
 * tactical-briefing engine — core.js
 * Deterministic, time-driven canvas renderer for SF / tactical
 * "briefing" style videos. Everything on screen is a pure function of
 * time t (seconds), so the same story renders identically in the live
 * player and in the frame-by-frame MP4 export (scripts/render.cjs).
 *
 * Files:  core.js  (math, text, theme, chrome, effects, timeline, boot)
 *         world.js (3D map: geo outlines, procedural city, markers...)
 *         shots.js (shot templates: title, map, grid, stats, flow, ...)
 * ===================================================================== */
(function () {
  'use strict';
  const BR = (window.BR = window.BR || {});
  const D2R = Math.PI / 180;

  // ------------------------------------------------------------------
  // math, easing, deterministic noise
  // ------------------------------------------------------------------
  const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
  const lerp = (a, b, t) => a + (b - a) * t;
  const EASE = {
    linear: (t) => t,
    in: (t) => t * t * t,
    out: (t) => 1 - Math.pow(1 - t, 3),
    inOut: (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
    sine: (t) => -(Math.cos(Math.PI * t) - 1) / 2,
    expoOut: (t) => (t >= 1 ? 1 : 1 - Math.pow(2, -10 * t)),
    expoInOut: (t) =>
      t <= 0 ? 0 : t >= 1 ? 1 : t < 0.5 ? Math.pow(2, 20 * t - 10) / 2 : (2 - Math.pow(2, -20 * t + 10)) / 2,
    backOut: (t) => {
      const c1 = 1.70158, c3 = c1 + 1;
      return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
    },
  };
  const ease = (name, p) => (EASE[name] || EASE.linear)(clamp(p));
  // progress of t inside [start, start+dur], optionally eased
  function prog(t, start, dur, e) {
    if (dur <= 0) return t >= start ? 1 : 0;
    const p = clamp((t - start) / dur);
    return e ? ease(e, p) : p;
  }
  // integer hash -> [0,1)
  function h2(x, y, s) {
    let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul((s | 0) + 1, 1442695041)) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  }
  function vnoise(x, y, s = 0) {
    const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
    const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
    return lerp(lerp(h2(xi, yi, s), h2(xi + 1, yi, s), u), lerp(h2(xi, yi + 1, s), h2(xi + 1, yi + 1, s), u), v);
  }
  function fbm(x, y, s = 0, oct = 4) {
    let f = 0, amp = 0.5, fr = 1, norm = 0;
    for (let i = 0; i < oct; i++) {
      f += amp * vnoise(x * fr, y * fr, s + i * 17);
      norm += amp; fr *= 2; amp *= 0.5;
    }
    return f / norm;
  }
  function rng(seed) {
    let a = (seed | 0) || 1;
    return () => {
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  Object.assign(BR, { D2R, clamp, lerp, EASE, ease, prog, h2, vnoise, fbm, rng });

  // ------------------------------------------------------------------
  // theme
  // ------------------------------------------------------------------
  const THEMES = {
    // default: amber accent on near-black (the classic "briefing" look)
    amber: { accent: '#ff8a1f', accent2: '#ffc46b', cool: '#62d2f2', alert: '#ff4545', ok: '#3ee089',
      ink: '#eef3f5', dim: '#9eabb2', mute: '#5f6c73', line: 'rgba(200,220,230,0.16)',
      bg: '#04070a', bg2: '#09111a', map: '#86b9c9' },
    cyan: { accent: '#38d6ff', accent2: '#a6f0ff', cool: '#38d6ff', alert: '#ff4d5e', ok: '#3ee089',
      ink: '#eaf6fb', dim: '#93aab5', mute: '#55707c', line: 'rgba(160,220,240,0.16)',
      bg: '#03070b', bg2: '#071420', map: '#79c6de' },
    red: { accent: '#ff3d3d', accent2: '#ff9a8a', cool: '#9fb7c2', alert: '#ff3d3d', ok: '#ffd04d',
      ink: '#f4eeee', dim: '#b0a2a2', mute: '#6e5e5e', line: 'rgba(240,200,200,0.15)',
      bg: '#080404', bg2: '#140909', map: '#c9a3a3' },
    green: { accent: '#7dff6a', accent2: '#c8ffb8', cool: '#7dff6a', alert: '#ff5a3d', ok: '#7dff6a',
      ink: '#e6ffe2', dim: '#8fb38a', mute: '#4e6b4a', line: 'rgba(170,255,160,0.15)',
      bg: '#020602', bg2: '#061206', map: '#8fd785' },
    // warm dark + honey gold: food, cafe, lifestyle (photos usually in full colour)
    honey: { accent: '#ffb21e', accent2: '#ffd98a', cool: '#8fd3c7', alert: '#ff5a4a', ok: '#5fe08a',
      ink: '#fbf5ec', dim: '#bcae9c', mute: '#7a6c5d', line: 'rgba(255,220,170,0.15)',
      bg: '#0a0705', bg2: '#170f08', map: '#d9b98a' },
  };
  BR.THEMES = THEMES;
  const _rgb = {};
  function rgb(hex) {
    if (_rgb[hex]) return _rgb[hex];
    let h = hex.replace('#', '');
    if (h.length === 3) h = h.split('').map((c) => c + c).join('');
    const n = parseInt(h, 16);
    return (_rgb[hex] = [(n >> 16) & 255, (n >> 8) & 255, n & 255]);
  }
  // col('#ff8a1f', .5) -> 'rgba(255,138,31,0.5)'  (also passes rgba() strings through)
  function col(c, a = 1) {
    if (!c) return `rgba(255,255,255,${a})`;
    if (c[0] !== '#') return c;
    const [r, g, b] = rgb(c);
    return `rgba(${r},${g},${b},${a})`;
  }
  BR.col = col;

  // ------------------------------------------------------------------
  // fonts & text
  // ------------------------------------------------------------------
  BR.FONTS = {
    jp: '"Noto Sans JP","Hiragino Sans","Hiragino Kaku Gothic ProN","Yu Gothic",sans-serif',
    mono: '"JetBrains Mono","Noto Sans JP",ui-monospace,monospace',
    disp: '"Oxanium","Noto Sans JP",sans-serif',
  };
  const F = (size, w = 400, fam = 'jp') => `${w} ${Math.max(1, size).toFixed(2)}px ${BR.FONTS[fam] || fam}`;
  BR.F = F;
  const HAS_LS = typeof CanvasRenderingContext2D !== 'undefined' && 'letterSpacing' in CanvasRenderingContext2D.prototype;

  const GLYPHS = 'ABCDEFGHJKLMNPQRSTUVWXYZ0123456789#%&*+=<>/\\|';
  // "decode" reveal: characters scramble then lock in, left to right
  function decodeStr(s, p, seed = 0) {
    s = String(s);
    if (p >= 1) return s;
    if (p <= 0) return '';
    const n = Array.from(s), L = n.length;
    let out = '';
    for (let i = 0; i < L; i++) {
      const th = (i / L) * 0.65;
      if (p >= th + 0.35) out += n[i];
      else if (p >= th) out += n[i] === ' ' ? ' ' : GLYPHS[Math.floor(h2(i, BR.frame | 0, seed) * GLYPHS.length)];
      else break;
    }
    return out;
  }
  // typewriter: first p*len characters
  function typeStr(s, p) {
    const n = Array.from(String(s));
    return n.slice(0, Math.floor(clamp(p) * n.length + 1e-6)).join('');
  }
  BR.decodeStr = decodeStr;
  BR.typeStr = typeStr;

  function setFont(ctx, o) {
    ctx.font = F(o.size || 20, o.w || 400, o.fam || 'jp');
    if (HAS_LS) ctx.letterSpacing = (o.ls || 0) + 'px';
  }
  BR.setFont = setFont;
  function measure(ctx, s, o) {
    setFont(ctx, o);
    const w = ctx.measureText(String(s)).width;
    if (HAS_LS) ctx.letterSpacing = '0px';
    return w;
  }
  BR.measure = measure;

  /**
   * txt(ctx, string, x, y, opts) -> drawn width
   * opts: size, w (weight), fam ('jp'|'mono'|'disp'), color, alpha, align, base,
   *       ls (letter spacing px), type (0..1 typewriter), decode (0..1), seed,
   *       cursor (bool, with type), glow (blur px), maxW (shrinks font to fit)
   */
  function txt(ctx, s, x, y, o = {}) {
    if (s == null) return 0;
    s = String(s);
    let size = o.size || 20;
    setFont(ctx, { ...o, size });
    if (o.maxW) {
      const full = ctx.measureText(s).width;
      if (full > o.maxW) { size = (size * o.maxW) / full; setFont(ctx, { ...o, size }); }
    }
    let str = s;
    if (o.decode != null) str = decodeStr(s, o.decode, o.seed || 0);
    if (o.type != null) str = typeStr(s, o.type);
    ctx.textAlign = o.align || 'left';
    ctx.textBaseline = o.base || 'alphabetic';
    ctx.fillStyle = col(o.color || BR.T.ink, o.alpha == null ? 1 : o.alpha);
    if (o.glow) { ctx.shadowColor = col(o.glowColor || o.color || BR.T.ink, 0.8); ctx.shadowBlur = o.glow; }
    ctx.fillText(str, x, y);
    ctx.shadowBlur = 0;
    const w = ctx.measureText(str).width;
    if (o.cursor && o.type != null && o.type < 1 && Math.floor((BR.time || 0) * 4) % 2 === 0) {
      const off = o.align === 'center' ? w / 2 : o.align === 'right' ? 0 : w;
      ctx.fillRect(x + off + 2, y - size * 0.82, size * 0.5, size * 0.95);
    }
    if (HAS_LS) ctx.letterSpacing = '0px';
    return w;
  }
  BR.txt = txt;

  // Japanese-aware line wrapping (keeps ASCII words together, basic kinsoku)
  const NO_START = '、。，．・：；？！ー－～」』）】〕〉》｝ぁぃぅぇぉっゃゅょゎァィゥェォッャュョヮヵヶ%),.!?:;]}…';
  const NO_END = '「『（【〔〈《｛([{';
  function tokenize(s) {
    const out = [];
    let buf = '';
    for (const ch of s) {
      if (/[A-Za-z0-9@#&+\-.\/:%¥$,_'’"]/.test(ch)) buf += ch;
      else { if (buf) { out.push(buf); buf = ''; } out.push(ch); }
    }
    if (buf) out.push(buf);
    return out;
  }
  // phrase tokens for Japanese: break after punctuation, before 「, and where
  // hiragana is followed by kanji/katakana/latin (roughly 文節). Keeps words like
  // 「採択」 on one line instead of splitting 採/択.
  const KANA = /[\u3041-\u309f]/;
  const OPEN = '「『（【〔〈《｛([{';
  const STRONG = '、。，．！？」』）】〕〉》｝!?…';
  function phrases(s) {
    const toks = tokenize(s);
    const out = [];
    let buf = '';
    for (let i = 0; i < toks.length; i++) {
      const tk = toks[i], nx = toks[i + 1];
      buf += tk;
      if (nx == null) break;
      const a = tk[tk.length - 1], b = nx[0];
      let brk = false;
      if (NO_START.includes(b)) brk = false;
      else if (a === ' ' || STRONG.includes(a)) brk = true;
      else if (OPEN.includes(b) && !NO_END.includes(a)) brk = true;
      else if (KANA.test(a) && !KANA.test(b) && b !== 'ー') brk = true;
      if (brk) { out.push(buf); buf = ''; }
    }
    if (buf) out.push(buf);
    return out;
  }
  function wrap(ctx, text, maxW, o, byPhrase) {
    if (o) setFont(ctx, o);
    const lines = [];
    for (const para of String(text == null ? '' : text).split('\n')) {
      let toks = tokenize(para);
      if (byPhrase) {
        toks = [];
        for (const ph of phrases(para)) {
          if (ctx.measureText(ph).width > maxW) toks.push(...tokenize(ph));
          else toks.push(ph);
        }
      }
      let line = '';
      for (const tk of toks) {
        const test = line + tk;
        if (line && ctx.measureText(test).width > maxW && !NO_START.includes(tk[0])) {
          if (NO_END.includes(line[line.length - 1])) {
            const last = line[line.length - 1];
            lines.push(line.slice(0, -1));
            line = last + tk;
          } else {
            lines.push(line.replace(/\s+$/, ''));
            line = tk === ' ' ? '' : tk;
          }
        } else line = test;
      }
      lines.push(line);
    }
    if (HAS_LS) ctx.letterSpacing = '0px';
    return lines;
  }
  BR.wrap = wrap;
  BR.phrases = phrases;

  // like wrap(), but evens out line lengths (avoids a lonely last word)
  // prefers phrase breaks (see phrases()) when that costs no extra line.
  function wrapBalanced(ctx, text, maxW, o) {
    const base = wrap(ctx, text, maxW, o);
    if (base.length < 2) return base;
    const byPhrase = wrap(ctx, text, maxW, o, true).length <= base.length;
    let lo = maxW * 0.4, hi = maxW;
    for (let k = 0; k < 12; k++) {
      const mid = (lo + hi) / 2;
      if (wrap(ctx, text, mid, o, byPhrase).length > base.length) lo = mid; else hi = mid;
    }
    return wrap(ctx, text, Math.min(maxW, hi + 1), o, byPhrase);
  }
  BR.wrapBalanced = wrapBalanced;

  // draw a wrapped paragraph; reveal p (0..1) types across all lines
  function para(ctx, text, x, y, maxW, o = {}) {
    const lines = o.lines || (o.balance ? wrapBalanced(ctx, text, maxW, o) : wrap(ctx, text, maxW, o));
    const lh = o.lh || (o.size || 20) * 1.5;
    const total = lines.reduce((a, l) => a + Array.from(l).length, 0) || 1;
    let shown = o.type == null ? Infinity : Math.floor(clamp(o.type) * total);
    lines.forEach((l, i) => {
      const n = Array.from(l).length;
      const k = Math.min(n, shown);
      if (k > 0 || o.type == null) {
        const { type, ...rest } = o;
        const isLast = shown < n || (shown >= n && i === lines.length - 1);
        txt(ctx, o.type == null ? l : Array.from(l).slice(0, k).join(''), x, y + i * lh,
          { ...rest, cursor: false });
        if (o.cursor && o.type != null && o.type < 1 && shown <= n && shown >= 0 && isLast) {
          const w = measure(ctx, Array.from(l).slice(0, k).join(''), o);
          if (Math.floor((BR.time || 0) * 4) % 2 === 0) {
            ctx.fillStyle = col(o.color || BR.T.ink, 0.9);
            const off = o.align === 'center' ? w / 2 : 0;
            ctx.fillRect(x + off + 3, y + i * lh - (o.size || 20) * 0.82, (o.size || 20) * 0.45, (o.size || 20) * 0.95);
          }
        }
      }
      shown -= n;
    });
    return lines.length * lh;
  }
  BR.para = para;

  // ------------------------------------------------------------------
  // drawing primitives
  // ------------------------------------------------------------------
  function line(ctx, x1, y1, x2, y2, color, a = 1, w = 1, dash) {
    ctx.strokeStyle = col(color, a);
    ctx.lineWidth = w;
    if (dash) ctx.setLineDash(dash);
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
    if (dash) ctx.setLineDash([]);
  }
  BR.line = line;

  // corner brackets around a rect
  function brackets(ctx, x, y, w, h, len, color, a = 1, lw = 2) {
    ctx.strokeStyle = col(color, a);
    ctx.lineWidth = lw;
    ctx.beginPath();
    ctx.moveTo(x, y + len); ctx.lineTo(x, y); ctx.lineTo(x + len, y);
    ctx.moveTo(x + w - len, y); ctx.lineTo(x + w, y); ctx.lineTo(x + w, y + len);
    ctx.moveTo(x + w, y + h - len); ctx.lineTo(x + w, y + h); ctx.lineTo(x + w - len, y + h);
    ctx.moveTo(x + len, y + h); ctx.lineTo(x, y + h); ctx.lineTo(x, y + h - len);
    ctx.stroke();
  }
  BR.brackets = brackets;

  /**
   * panel(ctx, x, y, w, h, opts) — thin frame with accent corner brackets.
   * opts.p (0..1) reveal; opts.hl highlighted (accent border); opts.fill bg alpha
   */
  function panel(ctx, x, y, w, h, o = {}) {
    const T = BR.T, u = BR.u;
    const p = o.p == null ? 1 : clamp(o.p);
    if (p <= 0) return;
    const e = ease('out', p);
    ctx.save();
    ctx.globalAlpha *= clamp(p * 3);
    if (o.fill !== 0) {
      ctx.fillStyle = col(T.bg2, o.fill == null ? 0.72 : o.fill);
      ctx.fillRect(x, y, w, h * e);
    }
    // border draws in from top-left
    ctx.strokeStyle = o.hl ? col(T.accent, 0.85) : T.line;
    ctx.lineWidth = o.hl ? 1.5 * u : 1 * u;
    ctx.beginPath();
    ctx.moveTo(x, y); ctx.lineTo(x + w * e, y);
    ctx.moveTo(x, y); ctx.lineTo(x, y + h * e);
    if (e > 0.98) { ctx.moveTo(x + w, y); ctx.lineTo(x + w, y + h); ctx.lineTo(x, y + h); }
    ctx.stroke();
    brackets(ctx, x - 1, y - 1, w + 2, h * e + 2, (o.br || 12) * u, o.hl ? T.accent : T.dim, o.hl ? 1 : 0.55, (o.hl ? 2.5 : 1.5) * u);
    ctx.restore();
  }
  BR.panel = panel;

  // small tag/badge. opts: outline(bool), color, size
  function tag(ctx, label, x, y, o = {}) {
    const T = BR.T, u = BR.u;
    const size = o.size || 13 * u;
    const fam = o.fam || 'mono';
    const c = o.color || T.accent;
    const padX = (o.padX || 7) * u, h = size * 1.75;
    const w = measure(ctx, label, { size, w: o.w || 700, fam, ls: o.ls == null ? 1 * u : o.ls }) + padX * 2;
    const a = o.alpha == null ? 1 : o.alpha;
    if (o.outline) {
      ctx.strokeStyle = col(c, 0.9 * a); ctx.lineWidth = 1.2 * u;
      ctx.strokeRect(x + 0.5, y + 0.5, w, h);
      txt(ctx, label, x + padX, y + h * 0.7, { size, w: o.w || 700, fam, color: c, alpha: a, ls: o.ls == null ? 1 * u : o.ls });
    } else {
      ctx.fillStyle = col(c, a); ctx.fillRect(x, y, w, h);
      txt(ctx, label, x + padX, y + h * 0.7, { size, w: o.w || 800, fam, color: o.ink || T.bg, alpha: a, ls: o.ls == null ? 1 * u : o.ls });
    }
    return w;
  }
  BR.tag = tag;

  // index box like [01] filled accent with dark number
  function idxBox(ctx, label, x, y, o = {}) {
    return tag(ctx, label, x, y, { size: (o.size || 15) * BR.u, ...o });
  }
  BR.idxBox = idxBox;

  // procedural "data texture" thumbnails (bars | heat | wave | scatter | rings | text)
  function dataThumb(ctx, kind, x, y, w, h, seed, tl, color) {
    const T = BR.T, u = BR.u;
    const c = color || T.map;
    ctx.save();
    ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
    ctx.fillStyle = col(T.bg, 0.6); ctx.fillRect(x, y, w, h);
    const r = rng(seed * 7919 + 13);
    if (kind === 'bars') {
      const n = 28, bw = w / n;
      for (let i = 0; i < n; i++) {
        const v = 0.15 + 0.8 * fbm(i * 0.22, seed, seed) * (0.6 + 0.4 * Math.sin(tl * 1.5 + i * 0.4));
        ctx.fillStyle = col(i === (seed * 5) % n ? T.accent : c, 0.55);
        ctx.fillRect(x + i * bw + 1, y + h - v * h * 0.85, bw - 2, v * h * 0.85);
      }
    } else if (kind === 'heat') {
      const cs = 10 * u;
      for (let gy = 0; gy < h; gy += cs) for (let gx = 0; gx < w; gx += cs) {
        const v = fbm(gx / (w * 0.35) + seed, gy / (h * 0.35), seed);
        const hot = v > 0.62;
        ctx.fillStyle = col(hot ? T.accent : c, hot ? (v - 0.5) * 1.6 : v * 0.35);
        ctx.fillRect(x + gx, y + gy, cs - 1, cs - 1);
      }
    } else if (kind === 'wave') {
      for (let k = 0; k < 6; k++) {
        ctx.strokeStyle = col(k === 2 ? T.accent : c, k === 2 ? 0.9 : 0.35);
        ctx.lineWidth = 1.2 * u;
        ctx.beginPath();
        for (let i = 0; i <= 60; i++) {
          const px = x + (i / 60) * w;
          const py = y + h * (0.2 + k * 0.12) + Math.sin(i * 0.25 + tl * 2 + k + seed) * h * 0.06 * (1 + fbm(i * 0.1, k, seed));
          i ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
        }
        ctx.stroke();
      }
    } else if (kind === 'scatter') {
      for (let i = 0; i < 90; i++) {
        const px = x + r() * w, py = y + r() * h;
        const hot = r() > 0.92;
        ctx.fillStyle = col(hot ? T.accent : c, hot ? 0.95 : 0.45);
        ctx.fillRect(px, py, (hot ? 4 : 2) * u, (hot ? 4 : 2) * u);
      }
      ctx.strokeStyle = col(c, 0.2); ctx.lineWidth = 1;
      for (let i = 0; i < 5; i++) line(ctx, x, y + (h * i) / 5, x + w, y + (h * i) / 5, c, 0.12);
    } else if (kind === 'rings') {
      const cx = x + w * 0.5, cy = y + h * 0.55;
      for (let k = 1; k <= 5; k++) {
        ctx.strokeStyle = col(k === 3 ? T.accent : c, k === 3 ? 0.8 : 0.3);
        ctx.lineWidth = 1.2 * u;
        ctx.beginPath(); ctx.arc(cx, cy, (k * Math.min(w, h)) / 11, 0, Math.PI * 2); ctx.stroke();
      }
      const a = tl * 1.4 + seed;
      ctx.fillStyle = col(T.accent, 0.18);
      ctx.beginPath(); ctx.moveTo(cx, cy); ctx.arc(cx, cy, Math.min(w, h) * 0.46, a, a + 0.6); ctx.fill();
    } else if (kind === 'text') {
      const lines = Math.floor(h / (12 * u));
      for (let i = 0; i < lines; i++) {
        let s = '';
        for (let j = 0; j < 40; j++) s += GLYPHS[Math.floor(h2(i, j, seed) * GLYPHS.length)];
        txt(ctx, s, x + 6 * u, y + 12 * u * (i + 1), { size: 10 * u, fam: 'mono', color: i % 5 === 2 ? T.accent : c, alpha: 0.35 });
      }
    }
    // scanline sheen
    const sy = y + ((tl * 0.25 + seed * 0.37) % 1) * h;
    const g = ctx.createLinearGradient(0, sy - 30 * u, 0, sy);
    g.addColorStop(0, col(c, 0)); g.addColorStop(1, col(c, 0.12));
    ctx.fillStyle = g; ctx.fillRect(x, sy - 30 * u, w, 30 * u);
    ctx.restore();
  }
  BR.dataThumb = dataThumb;

  // ------------------------------------------------------------------
  // images (dossier photos etc.)
  // ------------------------------------------------------------------
  BR.images = {};
  function loadImage(src) {
    return new Promise((res) => {
      const im = new Image();
      im.onload = () => { BR.images[src] = im; res(im); };
      im.onerror = () => { console.warn('image failed', src); res(null); };
      im.src = src;
    });
  }

  // ------------------------------------------------------------------
  // timeline: normalise story -> shots with start/dur, captions, cues
  // ------------------------------------------------------------------
  const SIZES = { '16:9': [1920, 1080], '9:16': [1080, 1920], '1:1': [1080, 1080], '4:5': [1080, 1350] };
  function sayChars(say) {
    if (!say) return 0;
    const arr = Array.isArray(say) ? say : [say];
    return arr.reduce((a, s) => a + Array.from(typeof s === 'string' ? s : s.text || '').length, 0);
  }
  function buildTimeline(story) {
    const meta = story.meta || {};
    const readCps = meta.readCps || 7.5; // comfortable Japanese reading speed (chars/sec)
    let t = 0;
    story.shots.forEach((S, i) => {
      const tpl = BR.SHOTS[S.type];
      if (!tpl) throw new Error(`unknown shot type "${S.type}" (shot ${i + 1})`);
      const minDur = tpl.min || 4;
      const needed = sayChars(S.say) / readCps + 1.6;
      S.dur = S.dur == null || S.dur === 'auto' ? Math.max(minDur, Math.ceil(needed * 2) / 2) : S.dur;
      S.start = t;
      S.index = i;
      t += S.dur;
    });
    return t;
  }

  // caption segments for a shot -> [{text, t0, t1}] (local time)
  function captionSegs(S) {
    if (!S.say) return [];
    const arr = (Array.isArray(S.say) ? S.say : [S.say]).map((s) => (typeof s === 'string' ? { text: s } : s));
    const lead = S.sayAt == null ? 0.35 : S.sayAt;
    const avail = Math.max(0.5, S.dur - lead - 0.15);
    const tot = arr.reduce((a, s) => a + Array.from(s.text).length, 0) || 1;
    let t = lead;
    return arr.map((s) => {
      const d = s.dur || (avail * Array.from(s.text).length) / tot;
      const seg = { text: s.text, who: s.who, t0: s.at == null ? t : s.at, t1: (s.at == null ? t : s.at) + d };
      t = seg.t1;
      return seg;
    });
  }
  BR.captionSegs = captionSegs;

  // audio cue list for the renderer's synth: [{t, k}]  k: shot|glitch|blip|type|tick|boom
  BR.cues = function () {
    const out = [];
    const typeCps = (BR.story.meta && BR.story.meta.typeCps) || 22;
    BR.story.shots.forEach((S) => {
      out.push({ t: S.start, k: S.index === 0 ? 'boom' : 'shot' });
      if ((S.in || 'glitch') === 'glitch' && S.index > 0) out.push({ t: S.start, k: 'glitch' });
      captionSegs(S).forEach((c) => {
        const n = Array.from(c.text).length;
        const d = Math.min(n / typeCps, c.t1 - c.t0);
        for (let i = 0; i < n; i += 2) out.push({ t: S.start + c.t0 + (i / n) * d, k: 'type' });
      });
      const tpl = BR.SHOTS[S.type];
      if (tpl.cues) tpl.cues(S).forEach((c) => out.push({ t: S.start + c.t, k: c.k || 'blip' }));
    });
    return out.filter((c) => c.t >= 0 && c.t < BR.duration).sort((a, b) => a.t - b.t);
  };

  // ------------------------------------------------------------------
  // screen effects (precomputed, deterministic)
  // ------------------------------------------------------------------
  function makeFx(W, H) {
    const fx = {};
    const v = document.createElement('canvas');
    v.width = 480; v.height = Math.round((480 * H) / W);
    const vc = v.getContext('2d');
    const g = vc.createRadialGradient(v.width / 2, v.height / 2, Math.min(v.width, v.height) * 0.25,
      v.width / 2, v.height / 2, Math.max(v.width, v.height) * 0.72);
    g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,0.78)');
    vc.fillStyle = g; vc.fillRect(0, 0, v.width, v.height);
    fx.vignette = v;
    // scanlines pattern
    const s = document.createElement('canvas');
    s.width = 4; s.height = 3;
    const sc = s.getContext('2d');
    sc.fillStyle = 'rgba(0,0,0,0.20)'; sc.fillRect(0, 0, 4, 1);
    fx.scan = s;
    // grain tiles
    fx.grain = [];
    for (let k = 0; k < 6; k++) {
      const c = document.createElement('canvas');
      c.width = c.height = 192;
      const cc = c.getContext('2d');
      const im = cc.createImageData(192, 192);
      const r = rng(1000 + k);
      for (let i = 0; i < im.data.length; i += 4) {
        const n = r() * 255;
        im.data[i] = im.data[i + 1] = im.data[i + 2] = n;
        im.data[i + 3] = 22;
      }
      cc.putImageData(im, 0, 0);
      fx.grain.push(c);
    }
    return fx;
  }

  function drawFx(ctx) {
    const { W, H, fx } = BR;
    ctx.save();
    ctx.globalCompositeOperation = 'source-over';
    ctx.drawImage(fx.vignette, 0, 0, W, H);
    if (!fx.scanPat) fx.scanPat = ctx.createPattern(fx.scan, 'repeat');
    ctx.fillStyle = fx.scanPat;
    ctx.fillRect(0, 0, W, H);
    const g = fx.grain[(BR.frame | 0) % fx.grain.length];
    if (!g.pat) g.pat = ctx.createPattern(g, 'repeat');
    ctx.globalCompositeOperation = 'overlay';
    ctx.fillStyle = g.pat;
    ctx.translate((h2(BR.frame, 1, 3) * 192) | 0, (h2(BR.frame, 2, 3) * 192) | 0);
    ctx.fillRect(-192, -192, W + 192, H + 192);
    ctx.restore();
  }

  // glitch / flash transition applied on top of a finished frame
  function drawTransition(ctx, kind, p) {
    const { W, H, u, canvas, scale } = BR;
    if (p >= 1 || kind === 'cut') return;
    const q = 1 - p;
    if (kind === 'glitch' || kind === 'static') {
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      const n = kind === 'static' ? 18 : 10;
      for (let k = 0; k < n; k++) {
        if (h2(k, BR.frame, 9) > q * 1.1) continue;
        const y = Math.floor(h2(k, BR.frame, 5) * canvas.height);
        const hh = Math.max(2, Math.floor((0.008 + 0.05 * h2(k, BR.frame, 6)) * canvas.height));
        const dx = Math.floor((h2(k, BR.frame, 7) - 0.5) * 160 * u * scale * q);
        ctx.drawImage(canvas, 0, y, canvas.width, hh, dx, y, canvas.width, hh);
        if (h2(k, BR.frame, 8) > 0.6) {
          ctx.fillStyle = col(h2(k, 1, 1) > 0.5 ? BR.T.accent : BR.T.cool, 0.25 * q);
          ctx.fillRect(0, y, canvas.width, Math.max(1, hh / 4));
        }
      }
      ctx.restore();
      ctx.fillStyle = `rgba(255,255,255,${0.22 * q * q})`;
      ctx.fillRect(0, 0, W, H);
      if (kind === 'static') {
        ctx.globalAlpha = q * 0.8;
        const g = BR.fx.grain[(BR.frame + 3) % BR.fx.grain.length];
        for (let i = 0; i < 4; i++) ctx.drawImage(g, 0, 0, W, H);
        ctx.globalAlpha = 1;
      }
    } else if (kind === 'flash') {
      ctx.fillStyle = `rgba(255,255,255,${0.85 * q * q})`;
      ctx.fillRect(0, 0, W, H);
    } else if (kind === 'fade') {
      ctx.fillStyle = `rgba(0,0,0,${q})`;
      ctx.fillRect(0, 0, W, H);
    }
  }

  // ------------------------------------------------------------------
  // chrome: persistent HUD frame (header, timecode, caption, progress)
  // ------------------------------------------------------------------
  function fmtTC(t, fps) {
    const m = Math.floor(t / 60), s = Math.floor(t % 60), f = Math.floor((t % 1) * fps);
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}:${String(f).padStart(2, '0')}`;
  }
  BR.fmtTC = fmtTC;

  function drawChrome(ctx, S, tl) {
    const { W, H, u, T, story, M } = BR;
    const meta = story.meta || {};
    const chrome = S.chrome === false ? false : true;
    // bottom darkening for caption legibility
    const g = ctx.createLinearGradient(0, H * 0.72, 0, H);
    g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,0.72)');
    ctx.fillStyle = g; ctx.fillRect(0, H * 0.72, W, H * 0.28);
    const tg = ctx.createLinearGradient(0, 0, 0, H * 0.12);
    tg.addColorStop(0, 'rgba(0,0,0,0.55)'); tg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = tg; ctx.fillRect(0, 0, W, H * 0.12);

    if (chrome) {
      const y = M * 0.9;
      // top-left: ● ORG // OP
      ctx.fillStyle = col(T.accent, 0.5 + 0.5 * (Math.floor(BR.time * 2) % 2));
      ctx.beginPath(); ctx.arc(M + 5 * u, y - 5 * u, 4.5 * u, 0, Math.PI * 2); ctx.fill();
      txt(ctx, `${meta.org || 'BRIEFING'}  //  ${meta.op || ''}`.toUpperCase(), M + 18 * u, y,
        { size: 14 * u, fam: 'mono', w: 500, color: T.accent, ls: 2.5 * u });
      // top-right: classification + timecode
      const tc = 'T+' + fmtTC(BR.time, BR.fps);
      txt(ctx, tc, W - M, y, { size: 14 * u, fam: 'mono', w: 500, color: T.ink, align: 'right', ls: 1.5 * u });
      const tw = measure(ctx, tc, { size: 14 * u, fam: 'mono', w: 500, ls: 1.5 * u });
      txt(ctx, (meta.classification || 'BRIEFING').toUpperCase(), W - M - tw - 24 * u, y,
        { size: 14 * u, fam: 'mono', w: 700, color: T.dim, align: 'right', ls: 2.5 * u });
      // thin rule
      line(ctx, M, y + 14 * u, W - M, y + 14 * u, T.ink, 0.08, 1);
      // shot counter (left, under rule)
      const n = story.shots.length;
      txt(ctx, `SEQ ${String(S.index + 1).padStart(2, '0')}/${String(n).padStart(2, '0')}`, W - M, y + 36 * u,
        { size: 12 * u, fam: 'mono', color: T.mute, align: 'right', ls: 2 * u });
    }

    drawCaption(ctx, S, tl);

    if (chrome) {
      // credits / sources line
      const cy = H - M * 0.55 - 14 * u;
      if (meta.credits) txt(ctx, meta.credits, M, cy, { size: 11.5 * u, color: T.mute, maxW: W - 2 * M - 260 * u });
      txt(ctx, `${meta.code || 'BRF'} ${String(S.index + 1).padStart(2, '0')}/${String(story.shots.length).padStart(2, '0')}  ${BR.W0}×${BR.H0}`,
        W - M, cy, { size: 11.5 * u, fam: 'mono', color: T.mute, align: 'right', ls: 1 * u });
      // segmented progress bar
      const py = H - M * 0.55, x0 = M, x1 = W - M;
      const seg = 6 * u, gap = 4 * u;
      const total = BR.duration;
      for (let x = x0; x < x1; x += seg + gap) {
        const tt = ((x - x0) / (x1 - x0)) * total;
        const done = tt <= BR.time;
        ctx.fillStyle = done ? col(T.ink, 0.75) : col(T.ink, 0.16);
        ctx.fillRect(x, py, seg, 2 * u);
      }
      story.shots.forEach((s2) => {
        const x = x0 + (s2.start / total) * (x1 - x0);
        ctx.fillStyle = col(s2.index === S.index ? T.accent : T.ink, s2.index === S.index ? 1 : 0.4);
        ctx.fillRect(x, py - 4 * u, 2 * u, 10 * u);
      });
    }
  }

  function drawCaption(ctx, S, tl) {
    const { W, H, u, T, story, M, P } = BR;
    const segs = captionSegs(S);
    if (!segs.length) return;
    let cur = null;
    for (const s of segs) if (tl >= s.t0) cur = s;
    if (!cur) return;
    const typeCps = (story.meta && story.meta.typeCps) || 22;
    const n = Array.from(cur.text).length;
    const p = clamp(((tl - cur.t0) * typeCps) / n);
    const fade = 1 - prog(tl, S.dur - 0.25, 0.25);
    const size = (P ? 38 : 34) * u;
    const who = (cur.who || S.speaker || (story.meta && story.meta.speaker) || '').toUpperCase();
    const whoOpts = { size: 15 * u, fam: 'mono', w: 700, color: T.accent, ls: 3 * u };
    const whoW = who ? measure(ctx, who, whoOpts) + 22 * u : 0;
    const maxW = P ? W - 2 * M - whoW : Math.min(W * 0.62, 1180 * u);
    const o = { size, w: 700, color: T.ink, alpha: fade, lh: size * 1.45 };
    const lines = wrapBalanced(ctx, cur.text, maxW, o);
    const lw = Math.max(...lines.map((l) => measure(ctx, l, o)));
    const blockW = whoW + lw;
    const x = P ? M : (W - blockW) / 2;
    const yb = H - M * 0.55 - 52 * u; // baseline of last line
    const y0 = yb - (lines.length - 1) * o.lh;
    if (who) txt(ctx, who, x, y0 - size * 0.12, { ...whoOpts, alpha: fade });
    para(ctx, cur.text, x + whoW, y0, maxW, { ...o, lines, type: p, cursor: true });
  }

  // ------------------------------------------------------------------
  // frame rendering
  // ------------------------------------------------------------------
  function shotAt(t) {
    const shots = BR.story.shots;
    for (let i = shots.length - 1; i >= 0; i--) if (t >= shots[i].start) return shots[i];
    return shots[0];
  }

  BR.renderAt = function (t) {
    const { ctx, W, H, scale } = BR;
    t = clamp(t, 0, Math.max(0, BR.duration - 1e-4));
    BR.time = t;
    BR.frame = Math.floor(t * BR.fps + 1e-6);
    const S = shotAt(t);
    const tl = t - S.start;
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = BR.T.bg;
    ctx.fillRect(0, 0, W, H);
    BR.shot = S;
    const env = { tl, dur: S.dur, p: clamp(tl / S.dur), S };
    if (S.bgImg && BR.photoBG) BR.photoBG(ctx, S, env);
    BR.SHOTS[S.type].draw(ctx, S, env);
    ctx.globalAlpha = 1;
    drawFx(ctx);
    drawChrome(ctx, S, tl);
    // transition in
    const tin = S.index === 0 ? (S.in || 'fade') : (S.in || 'glitch');
    const td = tin === 'fade' ? 0.8 : 0.4;
    if (tl < td) drawTransition(ctx, tin, tl / td);
    // fade out at the very end
    const tout = BR.duration - t;
    if (tout < 0.8) { ctx.fillStyle = `rgba(0,0,0,${1 - tout / 0.8})`; ctx.fillRect(0, 0, W, H); }
  };

  // contact sheet for quick review: returns dataURL of a grid of frames
  BR.contactSheet = function (times, cols = 4, w = 480) {
    const h = Math.round((w * BR.H) / BR.W);
    const rows = Math.ceil(times.length / cols);
    const c = document.createElement('canvas');
    c.width = cols * w; c.height = rows * (h + 22);
    const cc = c.getContext('2d');
    cc.fillStyle = '#111'; cc.fillRect(0, 0, c.width, c.height);
    times.forEach((t, i) => {
      BR.renderAt(t);
      const x = (i % cols) * w, y = Math.floor(i / cols) * (h + 22);
      cc.drawImage(BR.canvas, x, y + 22, w - 2, h);
      cc.fillStyle = '#ddd'; cc.font = '14px monospace';
      cc.fillText(`t=${t.toFixed(2)}s  #${shotAt(t).index + 1} ${shotAt(t).type}`, x + 6, y + 16);
    });
    return c.toDataURL('image/png');
  };

  // ------------------------------------------------------------------
  // boot
  // ------------------------------------------------------------------
  function loadScript(src) {
    return new Promise((res, rej) => {
      const s = document.createElement('script');
      s.src = src; s.onload = res;
      s.onerror = () => rej(new Error('failed to load ' + src));
      document.head.appendChild(s);
    });
  }

  function collectText(story) {
    // every string in the story, so web-font subsets are fetched before frame 0
    const out = new Set();
    const walk = (v) => {
      if (typeof v === 'string') out.add(v);
      else if (Array.isArray(v)) v.forEach(walk);
      else if (v && typeof v === 'object') Object.values(v).forEach(walk);
    };
    walk(story);
    return Array.from(out).join(' ') + ' ' + GLYPHS + ' 0123456789:+-.,/%×°';
  }

  BR.boot = async function (opts = {}) {
    const q = new URLSearchParams(location.search);
    const storySrc = opts.story || q.get('story');
    if (!window.STORY && storySrc) await loadScript(storySrc);
    const story = window.STORY;
    if (!story) throw new Error('No story. Open player.html?story=path/to/story.js');
    BR.story = story;
    const meta = (story.meta = story.meta || {});
    if (q.get('size')) meta.size = q.get('size');
    const [W, H] = Array.isArray(meta.size) ? meta.size : SIZES[meta.size || '16:9'] || SIZES['16:9'];
    BR.W0 = W; BR.H0 = H;
    BR.W = W; BR.H = H;
    BR.P = H > W; // portrait layout
    BR.u = Math.min(W, H) / 1080;
    BR.M = (BR.P ? 56 : 64) * BR.u; // safe margin
    BR.fps = meta.fps || 30;
    BR.T = Object.assign({}, THEMES[meta.theme || 'amber'], meta.colors || {});
    const render = q.get('render') === '1' || opts.render;
    const scaleQ = parseFloat(q.get('scale') || '');
    BR.scale = scaleQ > 0 ? scaleQ : render ? 1 : Math.min(1, (Math.max(innerWidth, innerHeight) * (devicePixelRatio || 1)) / Math.max(W, H));
    const canvas = (BR.canvas = opts.canvas || document.getElementById('c'));
    canvas.width = Math.round(W * BR.scale);
    canvas.height = Math.round(H * BR.scale);
    BR.ctx = canvas.getContext('2d');

    // geo packs + images
    const base = (document.currentScript && document.currentScript.src) || '';
    const engineDir = opts.engineDir || (q.get('engine') || location.href.replace(/[^/]*$/, ''));
    const storyBase = storySrc ? new URL(storySrc, location.href).href : location.href;
    // geo packs: 'japan' -> engine assets/geo/japan.js ; './town.js' -> relative to the story
    if (story.world && story.world.geo) {
      story.world.geo = story.world.geo.map((g) => {
        const local = /\.js$/.test(g);
        const key = local ? g.replace(/^.*\//, '').replace(/\.js$/, '') : g;
        return { key, src: local ? new URL(g, storyBase).href : new URL(`../assets/geo/${g}.js`, engineDir).href };
      });
      for (const g of story.world.geo) if (!(window.BRIEFING_GEO && window.BRIEFING_GEO[g.key])) await loadScript(g.src);
      story.world.geo = story.world.geo.map((g) => g.key);
    }
    const imgs = [];
    JSON.stringify(story, (k, v) => { if ((k === 'img' || k === 'bgImg') && typeof v === 'string') imgs.push(v); return v; });
    await Promise.all(imgs.map((src) => loadImage(new URL(src, storyBase).href).then((im) => { if (im) BR.images[src] = im; })));

    // fonts: request every face with every string used in the story
    if (document.fonts && document.fonts.load) {
      const text = collectText(story);
      const faces = [['jp', [400, 500, 700, 900]], ['mono', [400, 500, 700]], ['disp', [500, 700, 800]]];
      const loads = [];
      for (const [fam, ws] of faces) for (const w of ws) loads.push(document.fonts.load(F(40, w, fam), text).catch(() => null));
      await Promise.race([Promise.all(loads), new Promise((r) => setTimeout(r, 15000))]);
      await document.fonts.ready;
    }

    BR.duration = buildTimeline(story);
    BR.world = BR.World ? new BR.World(story.world || {}, story) : null;
    BR.fx = makeFx(W, H);
    Object.values(BR.SHOTS).forEach((tpl) => tpl.prepare && tpl.prepare(story));
    BR.ready = true;
    if (!render) startPlayer();
    else BR.renderAt(0);
    return BR;
  };

  // ------------------------------------------------------------------
  // live player (preview in a browser): space pause, ←/→ seek, 1-9 shot
  // ------------------------------------------------------------------
  function startPlayer() {
    let playing = true, t0 = performance.now(), base = 0;
    const q = new URLSearchParams(location.search);
    if (q.get('t')) base = parseFloat(q.get('t')) || 0;
    const now = () => (playing ? base + (performance.now() - t0) / 1000 : base);
    const seek = (t) => { base = clamp(t, 0, BR.duration - 0.01); t0 = performance.now(); };
    const hud = document.getElementById('hud');
    function loop() {
      let t = now();
      if (t >= BR.duration) { if (q.get('loop') !== '0') { seek(0); t = 0; } else { t = BR.duration - 0.01; playing = false; base = t; } }
      BR.renderAt(t);
      if (hud) hud.textContent = `${fmtTC(t, BR.fps)} / ${fmtTC(BR.duration, BR.fps)}  ${playing ? '' : '❚❚'}`;
      requestAnimationFrame(loop);
    }
    addEventListener('keydown', (e) => {
      if (e.code === 'Space') { if (playing) { base = now(); playing = false; } else { playing = true; t0 = performance.now(); } e.preventDefault(); }
      if (e.code === 'ArrowRight') seek(now() + 2);
      if (e.code === 'ArrowLeft') seek(now() - 2);
      if (/^Digit[1-9]$/.test(e.code)) { const s = BR.story.shots[+e.code.slice(5) - 1]; if (s) seek(s.start); }
      if (e.code === 'KeyF') document.documentElement.requestFullscreen && document.documentElement.requestFullscreen();
    });
    BR.canvas.addEventListener('click', (e) => {
      const r = BR.canvas.getBoundingClientRect();
      if (e.clientY > r.bottom - r.height * 0.08) seek(((e.clientX - r.left) / r.width) * BR.duration);
      else if (playing) { base = now(); playing = false; } else { playing = true; t0 = performance.now(); }
    });
    requestAnimationFrame(loop);
  }

  BR.SHOTS = BR.SHOTS || {};
})();
