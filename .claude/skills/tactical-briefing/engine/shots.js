/* =====================================================================
 * tactical-briefing engine — shots.js
 * Shot templates. Each: { min: seconds, draw(ctx, S, env), cues?(S), prepare?(story) }
 *   env = { tl (local time s), dur, p (0..1), S }
 * Shared fields on any shot:
 *   section:'01'  label:'SITUATION'  title:'状況'   -> header block
 *   stats:[{k:'DATASETS', v:'09', accent}]         -> header right
 *   cam:{...}  view:'map'|'drone'|'ir'  bgAlpha     -> world background
 *   markers/routes/arcs/rings/regions/highlight     -> world overlays
 *   say:'caption' | ['line1', 'line2'] | [{text, who, at, dur}]
 *   speaker:'BRIEFER'   in:'glitch'|'flash'|'cut'|'static'|'fade'
 * See references/shots.md for every field.
 * ===================================================================== */
(function () {
  'use strict';
  const BR = window.BR;
  const { clamp, lerp, prog, ease, col, txt, measure, para, wrap, panel, tag, line, brackets, h2, dataThumb } = BR;
  const SH = BR.SHOTS;

  // ---------------- shared helpers ----------------
  function L() { return BR; }
  // content area below header and above captions
  function content(S) {
    const { W, H, u, M, P } = BR;
    const top = S.header === false ? M * 0.9 + 60 * u : M * 0.9 + (P ? (S.stats && S.stats.length ? 290 : 200) : 178) * u;
    const bottom = H - M * 0.55 - (P ? 220 : 150) * u;
    return [M, top, W - 2 * M, bottom - top];
  }
  BR.content = content;

  function worldBG(ctx, S, env, o = {}) {
    if (!BR.world || (!S.cam && !o.cam)) return null;
    const cam = BR.camAt(S.cam || o.cam, env.tl, env.dur, BR.world);
    const alpha = S.bgAlpha != null ? S.bgAlpha : o.alpha != null ? o.alpha : 1;
    const P = BR.world.draw(ctx, {
      cam, tl: env.tl, alpha, mode: S.view === 'ir' ? 'ir' : 'map', grid: S.grid,
      markers: o.overlays === false ? null : S.markers, routes: o.overlays === false ? null : S.routes,
      arcs: o.overlays === false ? null : S.arcs, rings: o.overlays === false ? null : S.rings,
      regions: o.overlays === false ? null : S.regions, highlight: S.highlight,
    });
    if (o.dim) { ctx.fillStyle = col(BR.T.bg, o.dim); ctx.fillRect(0, 0, BR.W, BR.H); }
    return { P, cam };
  }

  // header: [idx] LABEL / big title (+ optional stats on the right)
  function header(ctx, S, env) {
    if (S.header === false) return;
    const { W, u, M, T, P } = BR;
    const tl = env.tl;
    const y0 = M * 0.9 + 44 * u;
    let x = M;
    if (S.section) {
      x += tag(ctx, S.section, x, y0, { size: 14 * u, alpha: prog(tl, 0.1, 0.2) }) + 12 * u;
    }
    if (S.label) txt(ctx, S.label.toUpperCase(), x, y0 + 18 * u, { size: 14 * u, fam: 'mono', w: 700, color: T.accent, ls: 3.5 * u, decode: prog(tl, 0.15, 0.6), seed: 3 });
    if (S.title) {
      const size = (S.titleSize || (P ? 46 : 50)) * u;
      let tx = M;
      const ty = y0 + 26 * u + size * 1.05;
      if (S.titleEn) tx += txt(ctx, S.titleEn, tx, ty, { size: size * 0.92, fam: 'disp', w: 700, color: T.ink, decode: prog(tl, 0.2, 0.8), seed: 5 }) + 18 * u;
      tx += txt(ctx, S.title, tx, ty, { size, w: 900, color: T.ink, decode: prog(tl, 0.25, 0.9), seed: 7, maxW: W - 2 * M - (S.stats && !P ? 520 * u : 0) });
      if (S.big) {
        tx += 10 * u;
        tx += txt(ctx, S.big, tx, ty + size * 0.08, { size: size * 1.45, fam: 'disp', w: 800, color: T.accent, alpha: prog(tl, 0.7, 0.3), glow: 18 * u });
        if (S.bigSuffix) txt(ctx, S.bigSuffix, tx + 6 * u, ty, { size, w: 900, color: T.ink, alpha: prog(tl, 0.8, 0.3) });
      }
    }
    if (S.stats && S.stats.length) {
      // stat boxes, right aligned (landscape) / under title (portrait)
      let rx = W - M;
      const sy = P ? y0 + 120 * u : y0 - 6 * u;
      const items = S.stats.slice().reverse();
      items.forEach((s, i) => {
        const a = prog(tl, 0.4 + (items.length - i) * 0.12, 0.4);
        const vo = { size: 34 * u, fam: /[^\x00-\x7F]/.test(String(s.v)) ? 'jp' : 'mono', w: 700 };
        const ko = { size: 11.5 * u, fam: 'mono', w: 600, ls: 2 * u };
        const w = Math.max(measure(ctx, s.v, vo), measure(ctx, s.k, ko)) + 36 * u;
        const bx = rx - w;
        line(ctx, bx, sy, bx, sy + 68 * u, T.ink, 0.18 * a, 1);
        txt(ctx, String(s.k).toUpperCase(), bx + 18 * u, sy + 14 * u, { ...ko, color: T.dim, alpha: a });
        txt(ctx, s.v, bx + 18 * u, sy + 58 * u, { ...vo, color: s.accent ? T.accent : T.ink, alpha: a, decode: a, seed: 30 + i });
        rx = bx;
      });
    }
  }
  BR.header = header;

  function lonlatOf(x, y) {
    const w = BR.world;
    return [w.lon0 + x / w.kx, w.lat0 + y / w.ky];
  }
  function fmtLL([lon, lat]) {
    return `${Math.abs(lat).toFixed(4)}${lat >= 0 ? 'N' : 'S'}  ${Math.abs(lon).toFixed(4)}${lon >= 0 ? 'E' : 'W'}`;
  }
  function fmtDist(m) { return m >= 1000 ? `${(m / 1000).toFixed(m >= 1e5 ? 0 : 1)} km` : `${Math.round(m)} m`; }
  function niceLen(v) { const e = Math.pow(10, Math.floor(Math.log10(v))); const m = v / e; return (m < 2 ? 1 : m < 5 ? 2 : 5) * e; }

  // compass + scale + coordinates readouts for map shots
  function mapReadouts(ctx, S, env, cam, Pj) {
    const { W, H, u, M, T, P } = BR;
    const a = prog(env.tl, 0.3, 0.5);
    const yb = H - M * 0.55 - (P ? 250 : 120) * u;
    // coordinates (bottom-left)
    const ll = lonlatOf(cam.x, cam.y);
    const alt = cam.dist * Math.sin((cam.pitch * Math.PI) / 180);
    const rows = [`TGT  ${fmtLL(ll)}`, `ALT  ${fmtDist(alt).padStart(9)}   HDG ${String(Math.round(((cam.hdg % 360) + 360) % 360)).padStart(3, '0')}°   TILT ${String(Math.round(90 - cam.pitch)).padStart(2, '0')}°`];
    rows.forEach((r, i) => txt(ctx, r, M, yb + i * 18 * u, { size: 12.5 * u, fam: 'mono', color: T.dim, alpha: a, ls: 1 * u }));
    // compass (top-right below chrome)
    const cx = W - M - 26 * u, cy = M * 0.9 + (S.stats && !P ? 150 : 86) * u;
    ctx.save(); ctx.globalAlpha *= a;
    ctx.strokeStyle = col(T.ink, 0.35); ctx.lineWidth = 1.2 * u;
    ctx.beginPath(); ctx.arc(cx, cy, 22 * u, 0, Math.PI * 2); ctx.stroke();
    ctx.translate(cx, cy); ctx.rotate((-cam.hdg * Math.PI) / 180);
    ctx.fillStyle = col(T.accent, 1);
    ctx.beginPath(); ctx.moveTo(0, -18 * u); ctx.lineTo(6 * u, 4 * u); ctx.lineTo(-6 * u, 4 * u); ctx.closePath(); ctx.fill();
    txt(ctx, 'N', 0, -26 * u, { size: 11 * u, fam: 'mono', w: 700, color: T.ink, align: 'center' });
    ctx.restore();
    // scale bar (bottom-right) — only meaningful near top-down
    if (cam.pitch > 65) {
      const len = niceLen((150 * u) / Pj.ppm);
      const px = len * Pj.ppm;
      const sx = W - M - px, sy = yb + 8 * u;
      ctx.globalAlpha = a;
      line(ctx, sx, sy, sx + px, sy, T.ink, 0.7, 1.5 * u);
      line(ctx, sx, sy - 6 * u, sx, sy + 2 * u, T.ink, 0.7, 1.5 * u);
      line(ctx, sx + px, sy - 6 * u, sx + px, sy + 2 * u, T.ink, 0.7, 1.5 * u);
      txt(ctx, fmtDist(len), sx + px, sy - 12 * u, { size: 12 * u, fam: 'mono', color: T.dim, align: 'right' });
      ctx.globalAlpha = 1;
    }
  }

  // UAV / drone feed overlay
  function droneHud(ctx, S, env, cam) {
    const { W, H, u, M, T } = BR;
    const ir = S.view === 'ir';
    const C = ir ? '#e8eef0' : T.ink;
    const tl = env.tl;
    const cx = W / 2, cy = H / 2;
    // reticle
    ctx.strokeStyle = col(C, 0.85); ctx.lineWidth = 1.5 * u;
    const g = 16 * u, r = 70 * u;
    ctx.beginPath();
    ctx.moveTo(cx - r * 1.6, cy); ctx.lineTo(cx - g, cy); ctx.moveTo(cx + g, cy); ctx.lineTo(cx + r * 1.6, cy);
    ctx.moveTo(cx, cy - r * 1.2); ctx.lineTo(cx, cy - g); ctx.moveTo(cx, cy + g); ctx.lineTo(cx, cy + r * 1.2);
    ctx.stroke();
    ctx.beginPath();
    for (let k = 0; k < 4; k++) ctx.arc(cx, cy, r, k * Math.PI / 2 + 0.25, (k + 1) * Math.PI / 2 - 0.25);
    ctx.stroke();
    brackets(ctx, cx - 240 * u, cy - 150 * u, 480 * u, 300 * u, 26 * u, C, 0.6, 1.5 * u);
    ctx.fillStyle = col(T.accent, 1); ctx.fillRect(cx - 2 * u, cy - 2 * u, 4 * u, 4 * u);
    // heading tape (top)
    const ty = M * 0.9 + 74 * u, tw = 560 * u;
    const hdg = ((cam.hdg % 360) + 360) % 360;
    ctx.save(); ctx.beginPath(); ctx.rect(cx - tw / 2, ty - 30 * u, tw, 50 * u); ctx.clip();
    for (let d = Math.floor(hdg - 50); d <= hdg + 50; d++) {
      if (d % 5) continue;
      const x = cx + ((d - hdg) / 50) * (tw / 2);
      const major = d % 15 === 0;
      line(ctx, x, ty, x, ty - (major ? 12 : 6) * u, C, 0.7, 1.2 * u);
      if (major) {
        const dd = ((d % 360) + 360) % 360;
        const lab = { 0: 'N', 90: 'E', 180: 'S', 270: 'W' }[dd] || String(dd).padStart(3, '0');
        txt(ctx, lab, x, ty - 16 * u, { size: 12 * u, fam: 'mono', w: 600, color: C, align: 'center', alpha: 0.85 });
      }
    }
    ctx.restore();
    ctx.fillStyle = col(T.accent, 1);
    ctx.beginPath(); ctx.moveTo(cx, ty + 4 * u); ctx.lineTo(cx - 6 * u, ty + 13 * u); ctx.lineTo(cx + 6 * u, ty + 13 * u); ctx.closePath(); ctx.fill();
    txt(ctx, String(Math.round(hdg)).padStart(3, '0'), cx, ty + 32 * u, { size: 14 * u, fam: 'mono', w: 700, color: T.accent, align: 'center' });
    // altitude ladder (left)
    const alt = cam.dist * Math.sin((cam.pitch * Math.PI) / 180);
    const lx = M + 70 * u;
    for (let k = -6; k <= 6; k++) {
      const yy = cy + k * 26 * u + ((alt / 10) % 1) * 26 * u;
      line(ctx, lx, yy, lx + (k % 2 ? 8 : 16) * u, yy, C, 0.5, 1.2 * u);
    }
    ctx.strokeStyle = col(T.accent, 1); ctx.lineWidth = 1.5 * u;
    ctx.strokeRect(lx + 22 * u, cy - 14 * u, 110 * u, 28 * u);
    txt(ctx, `${Math.round(alt).toLocaleString('en-US')} M`, lx + 30 * u, cy + 6 * u, { size: 15 * u, fam: 'mono', w: 700, color: T.accent });
    txt(ctx, 'ALT', lx + 22 * u, cy - 22 * u, { size: 11 * u, fam: 'mono', color: C, alpha: 0.7, ls: 2 * u });
    // readouts (right)
    const rx = W - M, ry = cy - 70 * u;
    const zoom = (S.zoom || 1) * (3000 / cam.dist) * 2;
    const rows = [
      ['MODE', ir ? 'IR  WHT-HOT' : 'EO  DAY'], ['TILT', `${Math.round(90 - cam.pitch)}°`], ['FOV', `${cam.fov.toFixed(1)}°`],
      ['ZOOM', `${Math.max(1, zoom).toFixed(1)}x`], ['LINK', 'SECURE'],
    ];
    rows.forEach(([k, v], i) => {
      txt(ctx, k, rx - 150 * u, ry + i * 26 * u, { size: 12 * u, fam: 'mono', color: C, alpha: 0.6, ls: 2 * u });
      txt(ctx, v, rx, ry + i * 26 * u, { size: 14 * u, fam: 'mono', w: 700, color: C, align: 'right' });
    });
    // REC
    if (Math.floor(tl * 1.6) % 2 === 0) { ctx.fillStyle = col(T.alert, 1); ctx.beginPath(); ctx.arc(rx - 70 * u, ry - 50 * u, 6 * u, 0, 7); ctx.fill(); }
    txt(ctx, 'REC', rx - 58 * u, ry - 45 * u, { size: 14 * u, fam: 'mono', w: 700, color: C });
    // IR noise wash
    if (ir) {
      ctx.save(); ctx.globalCompositeOperation = 'overlay'; ctx.globalAlpha = 0.5;
      const g2 = BR.fx.grain[(BR.frame + 2) % BR.fx.grain.length];
      ctx.drawImage(g2, 0, 0, W, H); ctx.restore();
    }
  }

  // bullet panel: {title, items:[...], at:'left'|'right', t, w}
  function bulletPanel(ctx, S, env, pnl, rect) {
    const { u, T, P, W, H, M } = BR;
    const tl = env.tl;
    const t0 = pnl.t == null ? 0.8 : pnl.t;
    const items = pnl.items || [];
    const w = (pnl.w || (P ? 0 : 560)) * u || W - 2 * M;
    const x = P ? M : pnl.at === 'right' ? W - M - w : M;
    const y = P ? H - M * 0.55 - 560 * u : rect[1] + 30 * u;
    const pad = 22 * u;
    // measure height
    const itemO = { size: (pnl.size || 22) * u, w: 500, color: T.ink, lh: (pnl.size || 22) * u * 1.5 };
    let hgt = pad * 2 + (pnl.title ? 44 * u : 0);
    const wrapped = items.map((it) => wrap(ctx, typeof it === 'string' ? it : it.text, w - pad * 2 - 46 * u, itemO));
    wrapped.forEach((ls) => (hgt += ls.length * itemO.lh + 14 * u));
    panel(ctx, x, y, w, hgt, { p: prog(tl, t0 - 0.4, 0.5) });
    let yy = y + pad;
    if (pnl.title) {
      txt(ctx, pnl.title.toUpperCase(), x + pad, yy + 16 * u, { size: 14 * u, fam: 'mono', w: 700, color: T.accent, ls: 3 * u, decode: prog(tl, t0 - 0.2, 0.6), seed: 91 });
      line(ctx, x + pad, yy + 30 * u, x + w - pad, yy + 30 * u, T.ink, 0.12 * prog(tl, t0 - 0.2, 0.4), 1);
      yy += 44 * u;
    }
    const step = pnl.stagger || Math.min(1.6, Math.max(0.5, (env.dur - t0 - 1.2) / Math.max(1, items.length)));
    items.forEach((it, i) => {
      const ti = (typeof it === 'object' && it.t != null) ? it.t : t0 + i * step;
      const a = prog(tl, ti, 0.3);
      const ty = yy + itemO.size * 1.05;
      if (a > 0) {
        tag(ctx, String(i + 1).padStart(2, '0'), x + pad, ty - itemO.size * 0.95, { size: 12 * u, alpha: a, color: (typeof it === 'object' && it.color) || T.accent });
        para(ctx, typeof it === 'string' ? it : it.text, x + pad + 46 * u, ty, w - pad * 2 - 46 * u, { ...itemO, type: prog(tl, ti, 0.9) });
      }
      yy += wrapped[i].length * itemO.lh + 14 * u;
    });
  }
  function bulletCues(pnl, dur) {
    if (!pnl) return [];
    const t0 = pnl.t == null ? 0.8 : pnl.t;
    const items = pnl.items || [];
    const step = pnl.stagger || Math.min(1.6, Math.max(0.5, (dur - t0 - 1.2) / Math.max(1, items.length)));
    return items.map((it, i) => ({ t: (typeof it === 'object' && it.t != null) ? it.t : t0 + i * step, k: 'blip' }));
  }

  // ======================= TITLE =======================
  SH.title = {
    min: 5,
    draw(ctx, S, env) {
      const { W, H, u, M, T, P } = BR;
      const tl = env.tl;
      worldBG(ctx, S, env, { alpha: S.bgAlpha == null ? 0.65 : S.bgAlpha });
      // left fade for legibility
      const g = ctx.createLinearGradient(0, 0, W * 0.75, 0);
      g.addColorStop(0, 'rgba(0,0,0,0.75)'); g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      // rotating seal (right)
      if (!P) {
        const cx = W * 0.76, cy = H * 0.47, R = 230 * u;
        const a = prog(tl, 0.3, 1.2, 'out');
        ctx.save(); ctx.translate(cx, cy); ctx.globalAlpha = a;
        for (let k = 0; k < 3; k++) {
          ctx.rotate(tl * (k % 2 ? -0.12 : 0.08));
          ctx.strokeStyle = col(k === 1 ? T.accent : T.ink, k === 1 ? 0.7 : 0.25);
          ctx.lineWidth = (k === 1 ? 2 : 1) * u;
          ctx.setLineDash(k === 0 ? [2 * u, 8 * u] : k === 1 ? [60 * u, 20 * u] : []);
          ctx.beginPath(); ctx.arc(0, 0, R * (0.55 + k * 0.22), 0, Math.PI * 2); ctx.stroke();
        }
        ctx.setLineDash([]);
        for (let d = 0; d < 360; d += 10) {
          const r1 = R * 1.06, r2 = R * (d % 30 ? 1.1 : 1.16);
          const ang = (d * Math.PI) / 180;
          line(ctx, Math.cos(ang) * r1, Math.sin(ang) * r1, Math.cos(ang) * r2, Math.sin(ang) * r2, T.ink, 0.3, 1);
        }
        ctx.restore();
        line(ctx, cx - R * 1.3, cy, cx + R * 1.3, cy, T.ink, 0.12 * a, 1);
        line(ctx, cx, cy - R * 1.3, cx, cy + R * 1.3, T.ink, 0.12 * a, 1);
      }
      const x = P ? M : M * 1.8;
      let y = P ? H * 0.36 : H * 0.36;
      if (S.kicker) txt(ctx, S.kicker.toUpperCase(), x, y, { size: 18 * u, fam: 'mono', w: 700, color: T.accent, ls: 6 * u, decode: prog(tl, 0.2, 0.8), seed: 1 });
      y += (P ? 110 : 130) * u;
      const ts = (S.titleSize || (P ? 92 : 128)) * u;
      txt(ctx, S.title || '', x, y, { size: ts, fam: 'disp', w: 800, color: T.ink, decode: prog(tl, 0.5, 1.4), seed: 2, glow: 24 * u, glowColor: T.accent, maxW: (P ? W - 2 * M : W * 0.62) });
      y += 34 * u;
      const rw = prog(tl, 1.2, 0.9, 'out') * (P ? W - 2 * M : W * 0.5);
      ctx.fillStyle = col(T.accent, 1); ctx.fillRect(x, y, rw, 3 * u);
      ctx.fillStyle = col(T.accent, 0.35); ctx.fillRect(x + rw + 8 * u, y, 40 * u * prog(tl, 1.8, 0.3), 3 * u);
      y += 70 * u;
      if (S.sub) para(ctx, S.sub, x, y, P ? W - 2 * M : W * 0.58, { size: (P ? 40 : 44) * u, w: 900, color: T.ink, type: prog(tl, 1.4, 1.2), lh: 60 * u });
      y += (P ? 150 : 90) * u;
      (S.meta || []).forEach(([k, v], i) => {
        const a = prog(tl, 2 + i * 0.25, 0.4);
        const col2 = P ? 0 : (i % 2) * 360 * u;
        const row = P ? i : Math.floor(i / 2);
        txt(ctx, String(k).toUpperCase(), x + col2, y + row * 52 * u, { size: 12 * u, fam: 'mono', w: 600, color: T.dim, ls: 2.5 * u, alpha: a });
        txt(ctx, v, x + col2, y + row * 52 * u + 24 * u, { size: 19 * u, fam: /[^\x00-\x7F]/.test(v) ? 'jp' : 'mono', w: 700, color: T.ink, alpha: a, decode: a, seed: 60 + i });
      });
    },
    cues(S) { return [{ t: 0.5, k: 'blip' }, { t: 1.2, k: 'blip' }, ...(S.meta || []).map((_, i) => ({ t: 2 + i * 0.25, k: 'tick' }))]; },
  };

  // ======================= MAP =======================
  SH.map = {
    min: 5,
    draw(ctx, S, env) {
      const r = worldBG(ctx, S, env, { alpha: 1 });
      if (r && (S.view === 'drone' || S.view === 'ir')) droneHud(ctx, S, env, r.cam);
      header(ctx, S, env);
      if (r && S.readouts !== false && !(S.view === 'drone' || S.view === 'ir')) mapReadouts(ctx, S, env, r.cam, r.P);
      if (S.panel) bulletPanel(ctx, S, env, S.panel, content(S));
    },
    cues(S) { return [...BR.worldCues(S), ...bulletCues(S.panel, S.dur)]; },
  };

  // ======================= GRID (data index cards) =======================
  const THUMBS = ['map', 'bars', 'heat', 'wave', 'scatter', 'rings', 'text'];
  SH.grid = {
    min: 6,
    draw(ctx, S, env) {
      const { u, T, P, scale } = BR;
      const tl = env.tl;
      if (S.cam) worldBG(ctx, S, env, { alpha: 0.35, overlays: false });
      header(ctx, S, env);
      const [x0, y0, w0, h0] = content(S);
      const cards = S.cards || [];
      const n = cards.length;
      const cols = P ? (S.colsPortrait || (n <= 3 ? 1 : 2)) : S.cols || (n <= 3 ? n : n === 4 ? 2 : n <= 6 ? 3 : n <= 8 ? 4 : 3);
      const rows = Math.ceil(n / cols);
      const gap = 14 * u;
      const cw = (w0 - gap * (cols - 1)) / cols, ch = (h0 - gap * (rows - 1)) / rows;
      const t0 = S.t == null ? 0.7 : S.t;
      const st = S.stagger || Math.min(0.35, (env.dur - t0 - 2) / Math.max(1, n));
      cards.forEach((c, i) => {
        const cx = x0 + (i % cols) * (cw + gap), cy = y0 + Math.floor(i / cols) * (ch + gap);
        const ti = t0 + i * st;
        const a = prog(tl, ti, 0.45);
        if (a <= 0) return;
        ctx.save();
        ctx.globalAlpha = clamp(a * 2);
        // thumbnail
        const kind = c.img ? 'img' : c.thumb || (c.cam && BR.world ? 'map' : THUMBS[(i % (THUMBS.length - 1)) + 1]);
        if (kind === 'map' && BR.world && c.cam) {
          if (!c._thumb || c._thumbW !== Math.round(cw * scale)) {
            const oc = document.createElement('canvas');
            oc.width = Math.round(cw * scale); oc.height = Math.round(ch * scale);
            const occ = oc.getContext('2d');
            occ.setTransform(scale, 0, 0, scale, 0, 0);
            BR.world.draw(occ, { cam: BR.camAt(c.cam, 0, 1, BR.world), rect: [0, 0, cw, ch], tl: 99, markers: c.markers, regions: c.regions, rings: c.rings, routes: c.routes, highlight: c.highlight });
            c._thumb = oc; c._thumbW = oc.width;
          }
          ctx.drawImage(c._thumb, cx, cy, cw, ch);
        } else if (kind === 'img' && BR.images[c.img]) {
          drawImageCover(ctx, BR.images[c.img], cx, cy, cw, ch, photoMode(c, S), { fx: c.fx, fy: c.fy });
        } else {
          dataThumb(ctx, kind, cx, cy, cw, ch, i + 1, tl, null);
        }
        // legibility gradient (lighter, top-only for full-colour photos so they stay appetising)
        if (kind === 'img' && photoMode(c, S) === 'color') {
          const g = ctx.createLinearGradient(0, cy, 0, cy + ch);
          g.addColorStop(0, 'rgba(0,0,0,0.82)'); g.addColorStop(0.5, 'rgba(0,0,0,0.12)');
          g.addColorStop(0.75, 'rgba(0,0,0,0)'); g.addColorStop(1, c.raw || c.tags ? 'rgba(0,0,0,0.6)' : 'rgba(0,0,0,0)');
          ctx.fillStyle = g; ctx.fillRect(cx, cy, cw, ch);
        } else {
          const g = ctx.createLinearGradient(cx, 0, cx + cw * 0.85, 0);
          g.addColorStop(0, 'rgba(0,0,0,0.88)'); g.addColorStop(1, 'rgba(0,0,0,0.15)');
          ctx.fillStyle = g; ctx.fillRect(cx, cy, cw, ch);
        }
        // scan wipe on appear
        if (a < 1) { ctx.fillStyle = col(T.accent, 0.25 * (1 - a)); ctx.fillRect(cx, cy + ch * a, cw, 3 * u); }
        panel(ctx, cx, cy, cw, ch, { p: 1, hl: c.hl, fill: 0, br: 10 });
        const pad = 14 * u;
        const ttl = c.titleSize || Math.min(28, 13 + cw / u / 22);
        let yy = cy + pad;
        const iw = tag(ctx, c.idx || String(i + 1).padStart(2, '0'), cx + pad, yy, { size: 13 * u });
        txt(ctx, (c.kicker || 'DATA').toUpperCase(), cx + pad + iw + 8 * u, yy + 16 * u, { size: 11 * u, fam: 'mono', w: 600, color: T.dim, ls: 2 * u });
        if (c.meta) txt(ctx, c.meta, cx + cw - pad, yy + 14 * u, { size: 10.5 * u, fam: 'mono', color: T.dim, align: 'right', ls: 1 * u, alpha: 0.8 });
        yy += 32 * u + ttl * u;
        txt(ctx, c.title, cx + pad, yy, { size: ttl * u, w: 900, color: T.ink, decode: prog(tl, ti + 0.1, 0.6), seed: 100 + i, maxW: cw - pad * 2 });
        yy += 8 * u;
        (c.sub ? [].concat(c.sub) : []).forEach((s) => {
          yy += 19 * u;
          txt(ctx, s, cx + pad, yy, { size: 13.5 * u, w: 500, color: T.dim, maxW: cw - pad * 2, type: prog(tl, ti + 0.25, 0.5) });
        });
        if (c.value != null) {
          yy += 12 * u + 56 * u;
          const vx = cx + pad;
          const vw = txt(ctx, c.value, vx, yy, { size: 60 * u, fam: 'disp', w: 800, color: T.accent, decode: prog(tl, ti + 0.2, 0.6), seed: 140 + i });
          if (c.unit) txt(ctx, c.unit, vx + vw + 8 * u, yy, { size: 22 * u, w: 700, color: T.ink });
        }
        // tags
        if (c.tags) {
          let tx = cx + pad;
          const tyy = cy + ch - pad - (c.raw ? 44 : 22) * u;
          c.tags.forEach((tg) => {
            const o = typeof tg === 'string' ? { t: tg } : tg;
            if (o.o || o.outline) tx += tag(ctx, o.t, tx, tyy - 4 * u, { size: 11 * u, outline: true, color: o.color || T.accent, fam: /[^\x00-\x7F]/.test(o.t) ? 'jp' : 'mono' }) + 8 * u;
            else tx += txt(ctx, o.t, tx, tyy + 12 * u, { size: 12 * u, w: 700, color: T.ink }) + 12 * u;
          });
        }
        if (c.raw) {
          const ry = cy + ch - pad;
          txt(ctx, 'RAW', cx + pad, ry, { size: 11 * u, fam: 'mono', w: 700, color: T.dim, ls: 1.5 * u });
          ctx.save(); ctx.beginPath(); ctx.rect(cx + pad + 40 * u, ry - 14 * u, cw - pad * 2 - 40 * u, 20 * u); ctx.clip();
          txt(ctx, c.raw, cx + pad + 40 * u, ry, { size: 11 * u, fam: 'mono', color: T.accent2, alpha: 0.85, type: prog(tl, ti + 0.4, 1.2) });
          ctx.restore();
        }
        ctx.restore();
      });
    },
    cues(S) {
      const n = (S.cards || []).length, t0 = S.t == null ? 0.7 : S.t;
      const st = S.stagger || Math.min(0.35, (S.dur - t0 - 2) / Math.max(1, n));
      return (S.cards || []).map((_, i) => ({ t: t0 + i * st, k: 'blip' }));
    },
  };

  // mode: 'duo' (or true) = b/w + accent tint (default look), 'color' = full colour, 'mono' = plain b/w.
  // o.zoom (1 = cover), o.fx / o.fy = focus point 0..1 kept near the frame centre.
  // returns where the image landed, so image-relative coords can be mapped to the screen.
  function drawImageCover(ctx, im, x, y, w, h, mode, o = {}) {
    const zoom = o.zoom || 1;
    const fx = o.fx == null ? 0.5 : o.fx, fy = o.fy == null ? 0.5 : o.fy;
    const r = Math.max(w / im.width, h / im.height) * zoom;
    const iw = im.width * r, ih = im.height * r;
    let ix = x + w / 2 - fx * iw, iy = y + h / 2 - fy * ih;
    ix = Math.min(x, Math.max(x + w - iw, ix)); iy = Math.min(y, Math.max(y + h - ih, iy));
    const duo = mode === true || mode === 'duo';
    ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
    if (duo) ctx.filter = 'grayscale(1) contrast(1.15) brightness(0.8)';
    else if (mode === 'mono') ctx.filter = 'grayscale(1) contrast(1.08) brightness(0.78)';
    else if (o.filter) ctx.filter = o.filter;
    ctx.drawImage(im, ix, iy, iw, ih);
    ctx.filter = 'none';
    if (duo) { ctx.globalCompositeOperation = 'color'; ctx.fillStyle = col(BR.T.accent, 0.25); ctx.fillRect(x, y, w, h); }
    ctx.restore();
    return { ix, iy, iw, ih };
  }
  // per item `look`, else shot `look`, else meta.photo ('color' | 'mono' | 'duo')
  function photoMode(c, S) {
    const v = (c && c.look) || (S && S.look) || (BR.story.meta || {}).photo || 'duo';
    return v === true ? 'color' : v;
  }
  BR.photoMode = photoMode;

  // blurred, darkened photo behind any shot: { bgImg: 'photo.jpg', bgImgAlpha: .45, bgBlur: 18 }
  const _bgCache = {};
  function photoBG(ctx, S, env) {
    const im = BR.images[S.bgImg];
    if (!im) return;
    const { W, H, scale, T } = BR;
    const blur = S.bgBlur == null ? 18 : S.bgBlur;
    const key = `${S.bgImg}|${W}x${H}|${scale}|${blur}|${S.bgFocus || ''}`;
    let c = _bgCache[key];
    if (!c) {
      const k = 0.5 * scale;
      c = document.createElement('canvas');
      c.width = Math.round(W * k); c.height = Math.round(H * k);
      const cc = c.getContext('2d');
      cc.filter = blur ? `blur(${blur * k}px) saturate(1.15)` : 'none';
      const f = S.bgFocus || [0.5, 0.5];
      const r = Math.max(c.width / im.width, c.height / im.height) * 1.12;
      const iw = im.width * r, ih = im.height * r;
      const ix = Math.min(0, Math.max(c.width - iw, c.width / 2 - f[0] * iw));
      const iy = Math.min(0, Math.max(c.height - ih, c.height / 2 - f[1] * ih));
      cc.drawImage(im, ix, iy, iw, ih);
      _bgCache[key] = c;
    }
    const z = 1.04 + 0.05 * env.p;
    ctx.save();
    ctx.globalAlpha = S.bgImgAlpha == null ? 0.45 : S.bgImgAlpha;
    ctx.drawImage(c, W / 2 - (W * z) / 2, H / 2 - (H * z) / 2, W * z, H * z);
    ctx.restore();
    const g = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.2, W / 2, H / 2, Math.max(W, H) * 0.75);
    g.addColorStop(0, col(T.bg, 0.15)); g.addColorStop(1, col(T.bg, 0.85));
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  }
  BR.photoBG = photoBG;
  BR.drawImageCover = drawImageCover;

  // ======================= PHOTO (subject on screen, with HUD) =======================
  // photos: [{ img, look, tag, tagColor, id, zoom:[1,1.08], fx, fy, t,
  //            target:{x,y,w,h,label,sub,t,color}, callouts:[{x,y,text,k,sub,side,ly,t,color}],
  //            stamp, stampColor, stampAt }]   (x/y/w/h are 0..1 of the image)
  // layout: 'center' | 'row' | 'right' | 'left'   panel: same as map (left side text)
  function drawCallout(ctx, c, P2, tl, t0, fx, fy, fw, fh, j) {
    const { u, T } = BR;
    const a = prog(tl, t0, 0.35);
    if (a <= 0) return;
    const color = c.color || T.accent;
    const [px, py] = P2(c.x, c.y);
    const s = c.side === 'l' || c.side === -1 ? -1 : c.side === 'r' || c.side === 1 ? 1 : (c.x < 0.5 ? -1 : 1);
    const ly = c.ly != null ? fy + c.ly * fh : py;
    const size = (c.size || 28) * u;
    const kick = c.k || `POINT ${String(j + 1).padStart(2, '0')}`;
    const tw = Math.max(measure(ctx, c.text, { size, w: 900 }), c.sub ? measure(ctx, c.sub, { size: 17 * u, w: 600 }) : 0, measure(ctx, kick, { size: 13 * u, fam: 'mono', w: 700, ls: 2.5 * u }));
    // label outside the frame when it fits on screen, otherwise inside (vertical video)
    const room = s < 0 ? fx - BR.M : BR.W - BR.M - (fx + fw);
    const inside = room < tw + 90 * u;
    const ex = inside ? (s < 0 ? fx + 24 * u : fx + fw - 24 * u) : (s < 0 ? fx - 46 * u : fx + fw + 46 * u);
    const dir = inside ? -s : s; // which way the text runs from the elbow
    const pts = [[px, py], [ex + (inside ? s * 0 : s * -26 * u), ly], [ex, ly]];
    // pulse + dot
    const pulse = (tl - t0) % 1.4 / 1.4;
    ctx.strokeStyle = col(color, 0.8 * (1 - pulse) * a); ctx.lineWidth = 2 * u;
    ctx.beginPath(); ctx.arc(px, py, (8 + 26 * pulse) * u, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = col(color, a); ctx.beginPath(); ctx.arc(px, py, 6 * u, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = col(T.bg, 0.8 * a); ctx.lineWidth = 2 * u; ctx.stroke();
    // leader line drawn progressively
    const lp = prog(tl, t0, 0.45, 'out');
    let total = 0; const seg = [];
    for (let k = 1; k < pts.length; k++) { const d = Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1]); seg.push(d); total += d; }
    let left = total * lp;
    ctx.strokeStyle = col(color, 0.95); ctx.lineWidth = 2 * u;
    ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
    for (let k = 1; k < pts.length && left > 0; k++) {
      const f = Math.min(1, left / seg[k - 1]);
      ctx.lineTo(lerp(pts[k - 1][0], pts[k][0], f), lerp(pts[k - 1][1], pts[k][1], f));
      left -= seg[k - 1];
    }
    ctx.stroke();
    if (lp < 1) return;
    // label
    const ta = prog(tl, t0 + 0.4, 0.3);
    const align = dir < 0 ? 'right' : 'left';
    const tx = dir < 0 ? ex - 14 * u : ex + 14 * u;
    const bh = size * 1.25 + 30 * u + (c.sub ? 26 * u : 0);
    const bx = dir < 0 ? tx - tw - 14 * u : tx - 14 * u;
    ctx.fillStyle = col(T.bg, (inside ? 0.8 : 0.72) * ta); ctx.fillRect(bx, ly - 30 * u, tw + 28 * u, bh);
    ctx.fillStyle = col(color, ta); ctx.fillRect(dir < 0 ? bx + tw + 26 * u : bx, ly - 30 * u, 2 * u, bh);
    txt(ctx, kick, tx, ly - 10 * u, { size: 13 * u, fam: 'mono', w: 700, color, ls: 2.5 * u, align, alpha: ta, decode: prog(tl, t0 + 0.4, 0.5), seed: 70 + j });
    txt(ctx, c.text, tx, ly + size * 0.95, { size, w: 900, color: T.ink, align, alpha: ta, type: prog(tl, t0 + 0.5, 0.6) });
    if (c.sub) txt(ctx, c.sub, tx, ly + size * 0.95 + 28 * u, { size: 17 * u, w: 600, color: T.dim, align, alpha: prog(tl, t0 + 0.8, 0.4) });
  }

  function drawTarget(ctx, tg, P2, tl) {
    const { u, T } = BR;
    const t0 = tg.t == null ? 1.0 : tg.t;
    const a = prog(tl, t0, 0.55, 'out');
    if (a <= 0) return;
    const color = tg.color || T.accent;
    const [x1, y1] = P2(tg.x, tg.y), [x2, y2] = P2(tg.x + tg.w, tg.y + tg.h);
    const cx = (x1 + x2) / 2, cy = (y1 + y2) / 2, k = lerp(1.9, 1, a);
    const bw = (x2 - x1) * k, bh = (y2 - y1) * k;
    const locked = tl >= t0 + 0.6;
    const blink = locked || Math.floor(tl * 10) % 2 === 0;
    ctx.save(); ctx.globalAlpha = clamp(a * 1.4) * (blink ? 1 : 0.4);
    brackets(ctx, cx - bw / 2, cy - bh / 2, bw, bh, 20 * u, color, 1, 3 * u);
    const tk = 16 * u;
    line(ctx, cx, cy - bh / 2 - tk, cx, cy - bh / 2 + tk * 0.5, color, 0.9, 2 * u);
    line(ctx, cx, cy + bh / 2 - tk * 0.5, cx, cy + bh / 2 + tk, color, 0.9, 2 * u);
    line(ctx, cx - bw / 2 - tk, cy, cx - bw / 2 + tk * 0.5, cy, color, 0.9, 2 * u);
    line(ctx, cx + bw / 2 - tk * 0.5, cy, cx + bw / 2 + tk, cy, color, 0.9, 2 * u);
    ctx.restore();
    if (!locked) return;
    const la = prog(tl, t0 + 0.6, 0.3);
    const lx = cx - bw / 2, boxTop = cy - bh / 2;
    const tagY = boxTop - 37 * u;
    const w1 = tag(ctx, tg.k || 'TARGET LOCKED', lx, tagY, { size: 13 * u, alpha: la, color });
    if (tg.label) {
      const size = (tg.size || 30) * u;
      const right = tg.labelSide === 'r';
      const subH = tg.sub ? 28 * u : 0;
      const tx = right ? cx + bw / 2 + 18 * u : lx;
      const ty = right ? boxTop + size : tagY - 14 * u - subH;
      const tw = Math.max(measure(ctx, tg.label, { size, w: 900 }), tg.sub ? measure(ctx, tg.sub, { size: 17 * u, w: 600 }) : 0);
      ctx.fillStyle = col(T.bg, 0.7 * la);
      ctx.fillRect(tx - 10 * u, ty - size * 1.0, tw + 20 * u, size * 1.25 + subH);
      txt(ctx, tg.label, tx, ty, { size, w: 900, color: T.ink, alpha: la, type: prog(tl, t0 + 0.7, 0.6) });
      if (tg.sub) txt(ctx, tg.sub, tx, ty + 27 * u, { size: 17 * u, w: 600, color: T.dim, alpha: prog(tl, t0 + 1.0, 0.4) });
    }
    return w1;
  }

  function drawPhotoFrame(ctx, ph, im, x, y, w, h, tl, ti, env, S, i) {
    const { u, T } = BR;
    const a = prog(tl, ti, 0.5, 'out');
    if (a <= 0) return;
    const rev = prog(tl, ti, 0.7, 'inOut');
    const z = ph.zoom || [1, 1.07];
    const zoom = lerp(z[0], z[1], ease('sine', clamp((tl - ti) / Math.max(1, env.dur - ti))));
    ctx.fillStyle = col('#000000', 0.45 * a); ctx.fillRect(x + 12 * u, y + 12 * u, w, h);
    ctx.save();
    ctx.beginPath(); ctx.rect(x, y, w, h * rev); ctx.clip();
    let map = null;
    if (im) map = drawImageCover(ctx, im, x, y, w, h, photoMode(ph, S), { zoom, fx: ph.fx, fy: ph.fy });
    else silhouette(ctx, x, y, w, h, i);
    // subtle scanlines over the photo
    ctx.fillStyle = 'rgba(0,0,0,0.10)';
    for (let yy = y; yy < y + h; yy += 4 * u) ctx.fillRect(x, yy, w, 1.2 * u);
    ctx.restore();
    if (rev < 1) line(ctx, x - 8 * u, y + h * rev, x + w + 8 * u, y + h * rev, T.accent, 0.95, 2.5 * u);
    ctx.strokeStyle = col(T.ink, 0.28 * a); ctx.lineWidth = 1 * u; ctx.strokeRect(x + 0.5, y + 0.5, w, h);
    const hc = ph.tagColor || T.accent;
    brackets(ctx, x - 9 * u, y - 9 * u, w + 18 * u, h + 18 * u, 24 * u, hc, 0.95 * a, 2.5 * u);
    const sy = y + ((tl * 0.22 + i * 0.37) % 1) * h;
    line(ctx, x, sy, x + w, sy, T.accent, 0.22 * a, 1 * u);
    if (ph.tag) tag(ctx, ph.tag, x + 14 * u, y + 14 * u, { size: 16 * u, alpha: prog(tl, ti + 0.4, 0.3), color: hc });
    const ro = `${ph.id || 'IMG-' + String(i + 1).padStart(2, '0')}${im ? `  ${im.width}×${im.height}` : ''}`;
    const rw = measure(ctx, ro, { size: 11.5 * u, fam: 'mono', ls: 1.5 * u }) + 16 * u;
    ctx.fillStyle = col(T.bg, 0.6 * a); ctx.fillRect(x + 10 * u, y + h - 32 * u, rw, 22 * u);
    txt(ctx, ro, x + 18 * u, y + h - 16 * u, { size: 11.5 * u, fam: 'mono', color: T.dim, ls: 1.5 * u, alpha: a });
    const P2 = (nx, ny) => (map ? [map.ix + nx * map.iw, map.iy + ny * map.ih] : [x + nx * w, y + ny * h]);
    if (ph.target) drawTarget(ctx, ph.target, P2, tl);
    (ph.callouts || []).forEach((c, j) => drawCallout(ctx, c, P2, tl, c.t != null ? c.t : ti + 1.0 + j * 0.8, x, y, w, h, j));
    if (ph.stamp) {
      const sa = prog(tl, ph.stampAt != null ? ph.stampAt : ti + 1.4, 0.25);
      if (sa > 0) {
        const sc = ph.stampColor || T.accent, size = (ph.stampSize || 34) * u;
        ctx.save();
        ctx.translate(x + w / 2, y + h * 0.84); ctx.rotate(-0.1); ctx.scale(1 + (1 - sa) * 0.7, 1 + (1 - sa) * 0.7);
        ctx.globalAlpha = sa;
        const sw = measure(ctx, ph.stamp, { size, fam: 'mono', w: 800, ls: 4 * u }) + 36 * u;
        ctx.fillStyle = col(T.bg, 0.55); ctx.fillRect(-sw / 2, -size * 0.95, sw, size * 1.6);
        ctx.strokeStyle = col(sc, 0.95); ctx.lineWidth = 3.5 * u; ctx.strokeRect(-sw / 2, -size * 0.95, sw, size * 1.6);
        txt(ctx, ph.stamp, 0, size * 0.32, { size, fam: 'mono', w: 800, color: sc, ls: 4 * u, align: 'center' });
        ctx.restore();
      }
    }
  }

  SH.photo = {
    min: 5,
    draw(ctx, S, env) {
      const { u, P, H, M } = BR;
      const tl = env.tl;
      if (S.cam) worldBG(ctx, S, env, { alpha: 0.35, overlays: false });
      header(ctx, S, env);
      let [x0, y0, w0, h0] = content(S);
      const photos = S.photos || (S.img ? [S] : []);
      const n = photos.length;
      if (P && S.panel) h0 = H - M * 0.55 - 560 * u - 30 * u - y0;
      let rx = x0, rw = w0;
      const layout = S.layout || (n === 1 && S.panel ? 'right' : 'center');
      if (!P && layout === 'right') { rx = x0 + w0 * 0.42; rw = w0 * 0.58; }
      if (!P && layout === 'left') rw = w0 * 0.58;
      const gap = (S.gap == null ? 40 : S.gap) * u;
      const slotW = (rw - gap * (n - 1)) / Math.max(1, n);
      const t0 = S.t == null ? 0.4 : S.t, st = S.stagger == null ? 0.9 : S.stagger;
      // frames: fit each photo's aspect into its slot; in 'center' keep the row centred
      const frames = photos.map((ph) => {
        const im = BR.images[ph.img];
        const asp = ph.aspect || (im ? im.width / im.height : 0.75);
        let fw = slotW, fh = fw / asp;
        if (fh > h0) { fh = h0; fw = fh * asp; }
        return { ph, im, fw, fh };
      });
      const rowW = frames.reduce((s2, f) => s2 + f.fw, 0) + gap * (n - 1);
      let fx = rx + (rw - rowW) / 2;
      frames.forEach((f, i) => {
        const ti = f.ph.t != null ? f.ph.t : t0 + i * st;
        drawPhotoFrame(ctx, f.ph, f.im, fx, y0 + (h0 - f.fh) / 2, f.fw, f.fh, tl, ti, env, S, i);
        fx += f.fw + gap;
      });
      if (S.panel) bulletPanel(ctx, S, env, S.panel, [x0, y0, w0, h0]);
    },
    cues(S) {
      const t0 = S.t == null ? 0.4 : S.t, st = S.stagger == null ? 0.9 : S.stagger;
      const out = [];
      (S.photos || (S.img ? [S] : [])).forEach((ph, i) => {
        const ti = ph.t != null ? ph.t : t0 + i * st;
        out.push({ t: ti, k: 'blip' });
        if (ph.target) out.push({ t: (ph.target.t == null ? 1 : ph.target.t) + 0.6, k: 'ok' });
        (ph.callouts || []).forEach((c, j) => out.push({ t: c.t != null ? c.t : ti + 1.0 + j * 0.8, k: 'tick' }));
        if (ph.stamp) out.push({ t: ph.stampAt != null ? ph.stampAt : ti + 1.4, k: 'stamp' });
      });
      return out;
    },
  };

  // ======================= STATS (big numbers) =======================
  SH.stats = {
    min: 5,
    draw(ctx, S, env) {
      const { u, T, P } = BR;
      const tl = env.tl;
      if (S.cam) worldBG(ctx, S, env, { alpha: 0.4, overlays: false });
      header(ctx, S, env);
      const [x0, y0, w0, h0] = content(S);
      const items = S.items || [];
      const n = items.length, gap = 18 * u;
      const t0 = S.t == null ? 0.6 : S.t;
      const st = S.stagger || 0.45;
      const bw = P ? w0 : (w0 - gap * (n - 1)) / n;
      const bh = P ? Math.min(300 * u, (h0 - gap * (n - 1)) / n) : Math.min(h0, 420 * u);
      const by0 = P ? y0 : y0 + (h0 - bh) / 2;
      items.forEach((it, i) => {
        const bx = P ? x0 : x0 + i * (bw + gap), by = P ? by0 + i * (bh + gap) : by0;
        const ti = t0 + i * st;
        const a = prog(tl, ti, 0.5);
        if (a <= 0) return;
        panel(ctx, bx, by, bw, bh, { p: a, hl: it.hl });
        const pad = 26 * u;
        tag(ctx, String(i + 1).padStart(2, '0'), bx + pad, by + pad, { size: 13 * u, alpha: a });
        txt(ctx, it.k, bx + pad + 44 * u, by + pad + 18 * u, { size: 20 * u, w: 700, color: T.dim, alpha: a, maxW: bw - pad * 2 - 44 * u });
        // value: counts up if numeric
        const num = typeof it.v === 'number';
        const cp = prog(tl, ti + 0.15, it.countDur || 1.2, 'expoOut');
        let vs;
        if (num) {
          const dec = it.decimals || 0;
          const v = it.v * cp;
          vs = (it.prefix || '') + v.toLocaleString('en-US', { minimumFractionDigits: dec, maximumFractionDigits: dec });
        } else vs = (it.prefix || '') + it.v;
        const vsize = (it.size || (P ? 110 : n > 3 ? 104 : 132)) * u;
        const vy = by + bh * (P ? 0.72 : 0.62);
        const vw = txt(ctx, vs, bx + pad, vy, { size: vsize, fam: /[^\x00-\x7F]/.test(vs) ? 'jp' : 'disp', w: 800, color: it.hl === false ? T.ink : T.accent, decode: num ? null : cp, seed: 200 + i, glow: 20 * u, maxW: bw - pad * 2 - 60 * u });
        if (it.unit) txt(ctx, it.unit, bx + pad + vw + 10 * u, vy, { size: vsize * 0.3, w: 900, color: T.ink, alpha: prog(tl, ti + 0.6, 0.3) });
        // bar
        const barY = vy + 34 * u;
        ctx.fillStyle = col(T.ink, 0.1); ctx.fillRect(bx + pad, barY, bw - pad * 2, 4 * u);
        ctx.fillStyle = col(T.accent, 0.9); ctx.fillRect(bx + pad, barY, (bw - pad * 2) * (it.bar == null ? 1 : it.bar) * cp, 4 * u);
        if (it.note) para(ctx, it.note, bx + pad, barY + 40 * u, bw - pad * 2, { size: 17 * u, w: 500, color: T.dim, type: prog(tl, ti + 0.8, 0.8), lh: 26 * u });
      });
    },
    cues(S) {
      const t0 = S.t == null ? 0.6 : S.t, st = S.stagger || 0.45;
      const out = [];
      (S.items || []).forEach((_, i) => { out.push({ t: t0 + i * st, k: 'blip' }); for (let k = 0; k < 6; k++) out.push({ t: t0 + i * st + 0.2 + k * 0.12, k: 'tick' }); });
      return out;
    },
  };

  // ======================= FLOW (process steps) =======================
  SH.flow = {
    min: 6,
    draw(ctx, S, env) {
      const { u, T, P } = BR;
      const tl = env.tl;
      if (S.cam) worldBG(ctx, S, env, { alpha: 0.35, overlays: false });
      header(ctx, S, env);
      const [x0, y0, w0, h0] = content(S);
      const steps = S.steps || [];
      const n = steps.length;
      const t0 = S.t == null ? 0.8 : S.t;
      const st = S.stagger || (env.dur - t0 - 1.2) / Math.max(1, n);
      const active = (i) => tl >= t0 + i * st;
      const nodeR = 34 * u;
      const colW = w0 / Math.max(1, n);
      const pos = (i) => P
        ? [x0 + nodeR + 10 * u, y0 + 40 * u + (i * (h0 - 80 * u)) / Math.max(1, n - 1)]
        : [x0 + nodeR + 4 * u + i * colW, y0 + h0 * 0.3];
      // connectors
      for (let i = 0; i < n - 1; i++) {
        const [ax, ay] = pos(i), [bx, by] = pos(i + 1);
        const pa = prog(tl, t0 + i * st + 0.2, st * 0.8, 'inOut');
        const sx = P ? ax : ax + nodeR + 6 * u, sy = P ? ay + nodeR + 6 * u : ay;
        const ex = P ? bx : bx - nodeR - 6 * u, ey = P ? by - nodeR - 6 * u : by;
        line(ctx, sx, sy, ex, ey, T.ink, 0.15, 1.5 * u, [4 * u, 6 * u]);
        if (pa > 0) {
          line(ctx, sx, sy, lerp(sx, ex, pa), lerp(sy, ey, pa), T.accent, 0.9, 2.5 * u);
          // travelling packets
          for (let k = 0; k < 3; k++) {
            const q = ((tl * 0.6 + k / 3) % 1) * pa;
            ctx.fillStyle = col(T.accent2, 0.9);
            ctx.fillRect(lerp(sx, ex, q) - 3 * u, lerp(sy, ey, q) - 3 * u, 6 * u, 6 * u);
          }
          if (!P) { // arrow head
            const hx = lerp(sx, ex, pa);
            ctx.fillStyle = col(T.accent, 1);
            ctx.beginPath(); ctx.moveTo(hx + 8 * u, sy); ctx.lineTo(hx - 4 * u, sy - 7 * u); ctx.lineTo(hx - 4 * u, sy + 7 * u); ctx.closePath(); ctx.fill();
          }
        }
      }
      steps.forEach((s, i) => {
        const [cx, cy] = pos(i);
        const ti = t0 + i * st;
        const a = prog(tl, ti - 0.3, 0.4);
        const on = active(i);
        const cur = on && !active(i + 1);
        ctx.save(); ctx.globalAlpha = 0.35 + 0.65 * a;
        // node: hexagon
        ctx.beginPath();
        for (let k = 0; k < 6; k++) { const an = (Math.PI / 3) * k + Math.PI / 6; ctx[k ? 'lineTo' : 'moveTo'](cx + Math.cos(an) * nodeR, cy + Math.sin(an) * nodeR); }
        ctx.closePath();
        ctx.fillStyle = on ? col(T.accent, cur ? 1 : 0.85) : col(T.bg2, 0.9); ctx.fill();
        ctx.strokeStyle = on ? col(T.accent, 1) : col(T.ink, 0.35); ctx.lineWidth = 2 * u; ctx.stroke();
        if (cur) { const k = (tl * 1.2) % 1; ctx.strokeStyle = col(T.accent, 1 - k); ctx.beginPath(); ctx.arc(cx, cy, nodeR * (1.1 + k * 0.8), 0, 7); ctx.stroke(); }
        txt(ctx, s.n || String(i + 1).padStart(2, '0'), cx, cy + 9 * u, { size: 24 * u, fam: 'disp', w: 800, color: on ? T.bg : T.dim, align: 'center' });
        ctx.restore();
        // labels
        const lx = P ? cx + nodeR + 26 * u : cx - nodeR, ly = P ? cy - 18 * u : cy + nodeR + 44 * u;
        const tw = P ? x0 + w0 - lx : colW - 30 * u;
        txt(ctx, (s.k || `STEP ${String(i + 1).padStart(2, '0')}`).toUpperCase(), lx, ly, { size: 12.5 * u, fam: 'mono', w: 700, color: on ? T.accent : T.mute, ls: 2.5 * u, alpha: 0.4 + 0.6 * a });
        txt(ctx, s.t, lx, ly + 36 * u, { size: (s.size || (P ? 30 : 28)) * u, w: 900, color: on ? T.ink : T.dim, alpha: 0.4 + 0.6 * a, maxW: tw, decode: on ? prog(tl, ti, 0.6) : 1, seed: 300 + i });
        if (s.d) para(ctx, s.d, lx, ly + 70 * u, tw, { size: 16.5 * u, w: 500, color: T.dim, lh: 26 * u, alpha: on ? 1 : 0.5, type: on ? prog(tl, ti + 0.2, 0.8) : 1 });
      });
    },
    cues(S) {
      const n = (S.steps || []).length, t0 = S.t == null ? 0.8 : S.t;
      const st = S.stagger || (S.dur - t0 - 1.2) / Math.max(1, n);
      return (S.steps || []).map((_, i) => ({ t: t0 + i * st, k: 'blip' }));
    },
  };

  // ======================= OBJECTIVES (checklist) =======================
  SH.objectives = {
    min: 6,
    draw(ctx, S, env) {
      const { W, u, T, P, M } = BR;
      const tl = env.tl;
      if (S.cam) {
        worldBG(ctx, S, env, { alpha: 0.9 });
        const g = ctx.createLinearGradient(0, 0, W * 0.8, 0);
        g.addColorStop(0, 'rgba(0,0,0,0.85)'); g.addColorStop(1, 'rgba(0,0,0,0.05)');
        ctx.fillStyle = g; ctx.fillRect(0, 0, W, BR.H);
      }
      header(ctx, S, env);
      const [x0, y0, w0] = content(S);
      const items = S.items || [];
      const t0 = S.t == null ? 0.7 : S.t;
      const st = S.stagger || Math.min(0.9, (env.dur - t0 - 1.5) / Math.max(1, items.length));
      const w = P ? w0 : Math.min(w0 * 0.62, 1100 * u);
      let yy = y0 + 20 * u;
      items.forEach((it, i) => {
        const o = typeof it === 'string' ? { t: it } : it;
        const ti = t0 + i * st;
        const a = prog(tl, ti, 0.35);
        const doneAt = o.done === true ? 0 : typeof o.done === 'number' ? o.done : null;
        const done = doneAt != null && tl >= doneAt && a >= 1;
        const size = (o.size || (P ? 30 : 30)) * u;
        const lh = size * 1.35, pad = 18 * u;
        const lines = wrap(ctx, o.t, w - 90 * u - 180 * u, { size, w: 700 });
        const boxH = lines.length * lh - (lh - size) + (o.sub ? 30 * u : 0) + pad * 2;
        const rowH = boxH + 12 * u;
        if (a > 0) {
          ctx.save(); ctx.globalAlpha = a;
          panel(ctx, x0, yy, w, boxH, { p: a, fill: 0.55, hl: !done && i === items.findIndex((q, k) => tl >= t0 + k * st && !(typeof q === 'object' && q.done != null && tl >= (q.done === true ? 0 : q.done))) });
          // checkbox
          const bs = 26 * u, bx = x0 + 22 * u, by = yy + pad + (size - bs) / 2 + 2 * u;
          ctx.strokeStyle = col(done ? T.ok : T.ink, 0.9); ctx.lineWidth = 2 * u; ctx.strokeRect(bx, by, bs, bs);
          if (done) {
            const k = prog(tl, doneAt, 0.3);
            ctx.strokeStyle = col(T.ok, 1); ctx.lineWidth = 3.5 * u;
            ctx.beginPath(); ctx.moveTo(bx + 5 * u, by + 13 * u); ctx.lineTo(bx + 11 * u, by + 20 * u * Math.min(1, k * 2));
            if (k > 0.5) ctx.lineTo(bx + 11 * u + 11 * u * (k - 0.5) * 2, by + 20 * u - 15 * u * (k - 0.5) * 2);
            ctx.stroke();
          }
          para(ctx, o.t, x0 + 70 * u, yy + pad + size * 0.86, w - 90 * u - 180 * u, { size, w: 700, color: done ? T.dim : T.ink, type: prog(tl, ti, 0.7), lh });
          if (o.sub) txt(ctx, o.sub, x0 + 70 * u, yy + pad + lines.length * lh + 14 * u, { size: 16 * u, color: T.dim, maxW: w - 270 * u });
          const st2 = done ? 'COMPLETE' : o.status || (o.tag ? o.tag : 'PENDING');
          tag(ctx, st2, x0 + w - 22 * u - measure(ctx, st2, { size: 12 * u, fam: 'mono', w: 800, ls: 1 * u }) - 14 * u, yy + pad + (size - 21 * u) / 2 + 2 * u,
            { size: 12 * u, outline: !done, color: done ? T.ok : o.tag === 'PRIMARY' ? T.accent : T.dim });
          ctx.restore();
        }
        yy += rowH;
      });
    },
    cues(S) {
      const items = S.items || [], t0 = S.t == null ? 0.7 : S.t;
      const st = S.stagger || Math.min(0.9, (S.dur - t0 - 1.5) / Math.max(1, items.length));
      const out = items.map((_, i) => ({ t: t0 + i * st, k: 'blip' }));
      items.forEach((o) => { if (typeof o === 'object' && typeof o.done === 'number') out.push({ t: o.done, k: 'ok' }); });
      return out;
    },
  };

  // ======================= DOSSIER (people / assets) =======================
  SH.dossier = {
    min: 6,
    draw(ctx, S, env) {
      const { u, T, P } = BR;
      const tl = env.tl;
      if (S.cam) worldBG(ctx, S, env, { alpha: 0.3, overlays: false });
      header(ctx, S, env);
      const [x0, y0, w0, h0] = content(S);
      const cards = S.cards || [];
      const n = cards.length, gap = 20 * u;
      const cw = P ? w0 : (w0 - gap * (n - 1)) / n;
      const chh = P ? (h0 - gap * (n - 1)) / n : Math.min(h0, 560 * u);
      const t0 = S.t == null ? 0.6 : S.t, st = S.stagger || 0.6;
      cards.forEach((c, i) => {
        const cx = P ? x0 : x0 + i * (cw + gap), cy = P ? y0 + i * (chh + gap) : y0 + (h0 - chh) / 2;
        const ti = t0 + i * st;
        const a = prog(tl, ti, 0.5);
        if (a <= 0) return;
        panel(ctx, cx, cy, cw, chh, { p: a, hl: c.hl });
        const pad = 22 * u;
        const phW = Math.min(cw * 0.42, chh * 0.62), phH = phW * 1.28;
        const px = cx + pad, py = cy + pad;
        ctx.save(); ctx.globalAlpha = clamp(a * 1.5);
        if (c.img && BR.images[c.img]) drawImageCover(ctx, BR.images[c.img], px, py, phW, phH, photoMode(c, S), { fx: c.fx, fy: c.fy });
        else silhouette(ctx, px, py, phW, phH, i);
        brackets(ctx, px, py, phW, phH, 14 * u, T.accent, 0.9, 2 * u);
        // scan line on photo
        const sy = py + ((tl * 0.4 + i * 0.3) % 1) * phH;
        line(ctx, px, sy, px + phW, sy, T.accent, 0.5, 1.5 * u);
        txt(ctx, c.id || `ID-${String(4100 + i * 37)}`, px, py + phH + 22 * u, { size: 12 * u, fam: 'mono', color: T.dim, ls: 1.5 * u });
        // fields
        const fx = px + phW + 24 * u, fw = cx + cw - pad - fx;
        let fy = py + 30 * u;
        txt(ctx, c.name, fx, fy, { size: (c.nameSize || 34) * u, w: 900, color: T.ink, decode: prog(tl, ti + 0.2, 0.7), seed: 400 + i, maxW: fw });
        fy += 34 * u;
        if (c.role) { para(ctx, c.role, fx, fy, fw, { size: 17 * u, w: 700, color: T.accent, lh: 25 * u, type: prog(tl, ti + 0.35, 0.6) }); fy += 25 * u * wrap(ctx, c.role, fw, { size: 17 * u, w: 700 }).length; }
        fy += 18 * u;
        (c.fields || []).forEach(([k, v], j) => {
          const fa = prog(tl, ti + 0.5 + j * 0.15, 0.3);
          line(ctx, fx, fy - 18 * u, fx + fw, fy - 18 * u, T.ink, 0.1 * fa, 1);
          txt(ctx, String(k).toUpperCase(), fx, fy, { size: 11.5 * u, fam: /[^\x00-\x7F]/.test(k) ? 'jp' : 'mono', w: 600, color: T.dim, ls: 1.5 * u, alpha: fa });
          const lines = wrap(ctx, v, fw - 110 * u, { size: 16 * u, w: 600 });
          para(ctx, v, fx + 110 * u, fy, fw - 110 * u, { size: 16 * u, w: 600, color: T.ink, alpha: fa, lh: 23 * u });
          fy += Math.max(1, lines.length) * 23 * u + 16 * u;
        });
        ctx.restore();
        if (c.status) {
          const sa = prog(tl, ti + 1.1, 0.25);
          if (sa > 0) {
            ctx.save();
            const sx = cx + cw - pad - 10 * u, syy = cy + chh - pad - 20 * u;
            ctx.translate(sx, syy); ctx.rotate(-0.12); ctx.scale(1 + (1 - sa) * 0.6, 1 + (1 - sa) * 0.6);
            ctx.globalAlpha = sa;
            const w = measure(ctx, c.status, { size: 22 * u, fam: 'mono', w: 800, ls: 3 * u }) + 24 * u;
            ctx.strokeStyle = col(c.statusColor || T.accent, 0.95); ctx.lineWidth = 3 * u;
            ctx.strokeRect(-w, -34 * u, w, 44 * u);
            txt(ctx, c.status, -w + 12 * u, -3 * u, { size: 22 * u, fam: 'mono', w: 800, color: c.statusColor || T.accent, ls: 3 * u });
            ctx.restore();
          }
        }
      });
    },
    cues(S) { const t0 = S.t == null ? 0.6 : S.t, st = S.stagger || 0.6; return (S.cards || []).flatMap((c, i) => [{ t: t0 + i * st, k: 'blip' }, ...(c.status ? [{ t: t0 + i * st + 1.1, k: 'stamp' }] : [])]); },
  };

  function silhouette(ctx, x, y, w, h, seed) {
    const T = BR.T, u = BR.u;
    ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
    ctx.fillStyle = col(T.bg2, 1); ctx.fillRect(x, y, w, h);
    for (let yy = y; yy < y + h; yy += 3 * u) { ctx.fillStyle = col(T.map, 0.04 + 0.03 * h2(yy | 0, seed, 1)); ctx.fillRect(x, yy, w, 1); }
    ctx.fillStyle = col(T.map, 0.32);
    ctx.beginPath(); ctx.ellipse(x + w / 2, y + h * 0.38, w * 0.2, h * 0.17, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.moveTo(x + w * 0.08, y + h); ctx.quadraticCurveTo(x + w * 0.12, y + h * 0.62, x + w / 2, y + h * 0.6);
    ctx.quadraticCurveTo(x + w * 0.88, y + h * 0.62, x + w * 0.92, y + h); ctx.fill();
    txt(ctx, 'NO IMAGE', x + w / 2, y + h - 14 * u, { size: 11 * u, fam: 'mono', color: T.dim, align: 'center', ls: 2 * u });
    ctx.restore();
  }

  // ======================= INTEL (transcript / terminal) =======================
  SH.intel = {
    min: 6,
    draw(ctx, S, env) {
      const { u, T, P, W } = BR;
      const tl = env.tl;
      if (S.cam) worldBG(ctx, S, env, { alpha: 0.4, overlays: false });
      header(ctx, S, env);
      const [x0, y0, w0, h0] = content(S);
      const w = P ? w0 : Math.min(w0 * 0.7, 1250 * u);
      const x = P ? x0 : x0;
      panel(ctx, x, y0, w, h0, { p: prog(tl, 0.2, 0.5), fill: 0.8 });
      // header bar
      ctx.fillStyle = col(T.ink, 0.06); ctx.fillRect(x, y0, w, 40 * u);
      txt(ctx, (S.source || 'INTERCEPT  //  CHANNEL 04').toUpperCase(), x + 18 * u, y0 + 26 * u, { size: 12.5 * u, fam: 'mono', w: 700, color: T.accent, ls: 2.5 * u });
      txt(ctx, `● LIVE  ${BR.fmtTC(tl, BR.fps)}`, x + w - 18 * u, y0 + 26 * u, { size: 12.5 * u, fam: 'mono', color: T.alert, align: 'right' });
      // waveform (right side)
      if (!P) {
        const wx = x + w + 30 * u, ww = x0 + w0 - wx, wy = y0 + h0 / 2;
        for (let k = 0; k < 40; k++) {
          const amp = (0.15 + 0.85 * BR.fbm(k * 0.3, tl * 6, 5)) * (h0 * 0.22);
          ctx.fillStyle = col(k % 9 === 0 ? T.accent : T.map, 0.6);
          ctx.fillRect(wx + (k * ww) / 40, wy - amp / 2, (ww / 40) * 0.55, amp);
        }
        txt(ctx, 'VOICE PRINT', wx, wy + h0 * 0.2, { size: 12 * u, fam: 'mono', color: T.dim, ls: 2 * u });
      }
      const lines = S.lines || [];
      const typeCps = S.cps || 18;
      let t = S.t == null ? 0.8 : S.t;
      let yy = y0 + 84 * u;
      const tw = w - 220 * u;
      lines.forEach((ln, i) => {
        const o = typeof ln === 'string' ? { text: ln } : ln;
        const n = Array.from(o.text).length;
        const start = o.at != null ? o.at : t;
        const p = clamp((tl - start) * typeCps / n);
        const size = (S.size || 24) * u;
        const lsz = wrap(ctx, o.text, tw, { size, w: 500 });
        if (tl >= start) {
          txt(ctx, `[${BR.fmtTC(start, BR.fps).slice(0, 5)}]`, x + 18 * u, yy, { size: 12 * u, fam: 'mono', color: T.mute });
          txt(ctx, (o.who || '—').toUpperCase(), x + 100 * u, yy, { size: 13 * u, fam: /[^\x00-\x7F]/.test(o.who || '') ? 'jp' : 'mono', w: 700, color: o.color || T.accent, ls: 1.5 * u, maxW: 100 * u });
          para(ctx, o.text, x + 210 * u, yy, tw, { size, w: 500, color: T.ink, type: p, cursor: true, lh: size * 1.45 });
        }
        yy += lsz.length * size * 1.45 + 18 * u;
        t = start + n / typeCps + (o.gap == null ? 0.6 : o.gap);
      });
    },
    cues(S) {
      const out = []; let t = S.t == null ? 0.8 : S.t; const cps = S.cps || 18;
      (S.lines || []).forEach((ln) => { const o = typeof ln === 'string' ? { text: ln } : ln; const st = o.at != null ? o.at : t; const n = Array.from(o.text).length; out.push({ t: st, k: 'blip' }); for (let i = 0; i < n; i += 2) out.push({ t: st + i / cps, k: 'type' }); t = st + n / cps + (o.gap == null ? 0.6 : o.gap); });
      return out;
    },
  };

  // ======================= TIMELINE (phases) =======================
  SH.timeline = {
    min: 6,
    draw(ctx, S, env) {
      const { u, T, P } = BR;
      const tl = env.tl;
      if (S.cam) worldBG(ctx, S, env, { alpha: 0.35, overlays: false });
      header(ctx, S, env);
      const [x0, y0, w0, h0] = content(S);
      const ph = S.phases || [];
      const n = ph.length;
      const t0 = S.t == null ? 0.6 : S.t;
      const st = S.stagger || (env.dur - t0 - 1.2) / Math.max(1, n);
      const play = prog(tl, t0, st * n, 'linear');
      if (!P) {
        const ay = y0 + h0 * 0.36, ax0 = x0 + 10 * u, ax1 = x0 + w0 - 10 * u;
        const segW = (ax1 - ax0) / n;
        line(ctx, ax0, ay, ax1, ay, T.ink, 0.2, 2 * u);
        for (let k = 0; k <= n * 4; k++) { const x = ax0 + (k * (ax1 - ax0)) / (n * 4); line(ctx, x, ay - (k % 4 ? 5 : 12) * u, x, ay + (k % 4 ? 5 : 12) * u, T.ink, k % 4 ? 0.2 : 0.5, 1.2 * u); }
        ctx.fillStyle = col(T.accent, 0.9); ctx.fillRect(ax0, ay - 3 * u, (ax1 - ax0) * play, 6 * u);
        const hx = ax0 + (ax1 - ax0) * play;
        line(ctx, hx, ay - 40 * u, hx, ay + 40 * u, T.accent, 1, 2 * u);
        ph.forEach((p, i) => {
          const ti = t0 + i * st, a = prog(tl, ti - 0.2, 0.4);
          const on = tl >= ti;
          const x = ax0 + i * segW + 14 * u;
          txt(ctx, (p.k || `PHASE ${i + 1}`).toUpperCase(), x, ay - 48 * u, { size: 14 * u, fam: 'mono', w: 700, color: on ? T.accent : T.mute, ls: 3 * u, alpha: 0.4 + 0.6 * a });
          if (p.when) txt(ctx, p.when, x, ay - 24 * u, { size: 14 * u, fam: /[^\x00-\x7F]/.test(p.when) ? 'jp' : 'mono', w: 600, color: T.dim, alpha: 0.4 + 0.6 * a });
          txt(ctx, p.t, x, ay + 70 * u, { size: 28 * u, w: 900, color: on ? T.ink : T.dim, maxW: segW - 28 * u, alpha: 0.4 + 0.6 * a, decode: on ? prog(tl, ti, 0.6) : 1, seed: 500 + i });
          if (p.d) para(ctx, p.d, x, ay + 108 * u, segW - 28 * u, { size: 16.5 * u, w: 500, color: T.dim, lh: 26 * u, alpha: on ? 1 : 0.45, type: on ? prog(tl, ti + 0.2, 0.9) : 1 });
        });
      } else {
        const ax = x0 + 20 * u, ay0 = y0 + 20 * u, ay1 = y0 + h0 - 20 * u;
        line(ctx, ax, ay0, ax, ay1, T.ink, 0.2, 2 * u);
        ctx.fillStyle = col(T.accent, 0.9); ctx.fillRect(ax - 3 * u, ay0, 6 * u, (ay1 - ay0) * play);
        ph.forEach((p, i) => {
          const ti = t0 + i * st, on = tl >= ti;
          const y = ay0 + (i * (ay1 - ay0)) / n + 10 * u;
          txt(ctx, (p.k || `PHASE ${i + 1}`).toUpperCase() + (p.when ? `  ${p.when}` : ''), ax + 30 * u, y + 14 * u, { size: 14 * u, fam: 'mono', w: 700, color: on ? T.accent : T.mute, ls: 2 * u });
          txt(ctx, p.t, ax + 30 * u, y + 56 * u, { size: 32 * u, w: 900, color: on ? T.ink : T.dim, maxW: x0 + w0 - ax - 40 * u });
          if (p.d) para(ctx, p.d, ax + 30 * u, y + 92 * u, x0 + w0 - ax - 40 * u, { size: 18 * u, color: T.dim, lh: 28 * u, type: on ? prog(tl, ti + 0.2, 0.9) : 1 });
        });
      }
    },
    cues(S) { const n = (S.phases || []).length, t0 = S.t == null ? 0.6 : S.t, st = S.stagger || (S.dur - t0 - 1.2) / Math.max(1, n); return (S.phases || []).map((_, i) => ({ t: t0 + i * st, k: 'blip' })); },
  };

  // ======================= STATEMENT (one big line) =======================
  SH.statement = {
    min: 4,
    draw(ctx, S, env) {
      const { W, H, u, T, M, P } = BR;
      const tl = env.tl;
      if (S.cam) worldBG(ctx, S, env, { alpha: S.bgAlpha == null ? 0.45 : S.bgAlpha });
      header(ctx, { ...S, title: null }, env);
      const size = (S.size || (P ? 72 : 84)) * u;
      const maxW = W - 2 * M - (P ? 0 : 240 * u);
      const lines = wrap(ctx, S.text || '', maxW, { size, w: 900 });
      const lh = size * 1.3;
      let y = H * 0.47 - ((lines.length - 1) * lh) / 2;
      if (S.kicker) txt(ctx, S.kicker.toUpperCase(), W / 2, y - size * 1.2, { size: 16 * u, fam: 'mono', w: 700, color: T.accent, align: 'center', ls: 6 * u, decode: prog(tl, 0.2, 0.6), seed: 9 });
      lines.forEach((l, i) => {
        txt(ctx, l, W / 2, y + i * lh, { size, w: 900, color: S.hl === i ? T.accent : T.ink, align: 'center', decode: prog(tl, 0.35 + i * 0.35, 0.9), seed: 600 + i, glow: S.hl === i ? 20 * u : 0 });
      });
      if (S.sub) para(ctx, S.sub, W / 2, y + lines.length * lh + 20 * u, maxW, { size: 24 * u, w: 500, color: T.dim, align: 'center', type: prog(tl, 0.9 + lines.length * 0.35, 1) });
      const bw = prog(tl, 0.2, 0.8, 'out') * 160 * u;
      ctx.fillStyle = col(T.accent, 1);
      ctx.fillRect(W / 2 - bw / 2, y - size * 0.95 - 20 * u, bw, 3 * u);
    },
    cues(S) { return [{ t: 0.35, k: 'blip' }]; },
  };

  // ======================= END (call to action) =======================
  SH.end = {
    min: 5,
    draw(ctx, S, env) {
      const { W, H, u, T, M, P } = BR;
      const tl = env.tl;
      if (S.cam) worldBG(ctx, S, env, { alpha: S.bgAlpha == null ? 0.4 : S.bgAlpha });
      ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillRect(0, 0, W, H);
      const cx = W / 2;
      let y = H * (P ? 0.36 : 0.34);
      txt(ctx, (S.kicker || 'END OF BRIEFING').toUpperCase(), cx, y, { size: 16 * u, fam: 'mono', w: 700, color: T.accent, align: 'center', ls: 8 * u, decode: prog(tl, 0.2, 0.7), seed: 1 });
      y += (P ? 120 : 130) * u;
      txt(ctx, S.title || 'MISSION START', cx, y, { size: (S.titleSize || (P ? 96 : 120)) * u, fam: 'disp', w: 800, color: T.ink, align: 'center', decode: prog(tl, 0.4, 1.1), seed: 2, glow: 26 * u, glowColor: T.accent, maxW: W - 2 * M });
      y += 70 * u;
      if (S.sub) { para(ctx, S.sub, cx, y, W - 2 * M, { size: (P ? 36 : 40) * u, w: 900, color: T.ink, align: 'center', type: prog(tl, 1.1, 1), lh: 56 * u }); y += 56 * u * wrap(ctx, S.sub, W - 2 * M, { size: (P ? 36 : 40) * u, w: 900 }).length; }
      if (S.cta) {
        y += 40 * u;
        const a = prog(tl, 1.8, 0.4);
        const o = { size: 30 * u, w: 900 };
        const w = measure(ctx, S.cta, o) + 80 * u, h = 76 * u;
        const pulse = 0.5 + 0.5 * Math.sin(tl * 4);
        ctx.save(); ctx.globalAlpha = a;
        ctx.fillStyle = col(T.accent, 0.12 + 0.1 * pulse); ctx.fillRect(cx - w / 2, y, w, h);
        brackets(ctx, cx - w / 2, y, w, h, 16 * u, T.accent, 1, 3 * u);
        ctx.strokeStyle = col(T.accent, 0.5); ctx.lineWidth = 1 * u; ctx.strokeRect(cx - w / 2, y, w, h);
        txt(ctx, S.cta, cx, y + h * 0.64, { ...o, color: T.ink, align: 'center' });
        ctx.restore();
        y += h;
      }
      if (S.contact) txt(ctx, S.contact, cx, y + 60 * u, { size: 17 * u, fam: /[^\x00-\x7F]/.test(S.contact) ? 'jp' : 'mono', w: 600, color: T.dim, align: 'center', ls: 2 * u, alpha: prog(tl, 2.3, 0.4) });
    },
    cues(S) { return [{ t: 0.4, k: 'blip' }, { t: 1.8, k: 'ok' }]; },
  };
})();
