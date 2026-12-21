/* =====================================================================
 * tactical-briefing engine — world.js
 * A tiny 3D "map world": ground plane in metres (x = east, y = north,
 * z = up) around an origin lon/lat. Holds geo outlines (assets/geo/*),
 * a procedural city (streets + extruded buildings), terrain contours,
 * and draws markers / routes / arcs / rings / region highlights with a
 * perspective camera, from straight top-down to low drone angles.
 *
 * camera spec  { at: [lon,lat] | 'placeName' | {x,y},   target point
 *                dist: metres from target,               zoom
 *                hdg: degrees (0 = north up),            orbit
 *                pitch: degrees (90 = straight down),    tilt
 *                fov: degrees (default 38) }
 * ===================================================================== */
(function () {
  'use strict';
  const BR = window.BR;
  const { D2R, clamp, lerp, h2, fbm, rng, col, prog, ease, txt, measure } = BR;

  // log-scale visibility: 0 when d >= from, 1 when d <= to
  const visRange = (d, from, to) => clamp((Math.log(from) - Math.log(d)) / (Math.log(from) - Math.log(to)));

  class World {
    constructor(spec, story) {
      this.spec = spec || {};
      this.places = story.places || {};
      let o = this.spec.origin;
      if (!o) {
        const first = Object.values(this.places)[0];
        o = Array.isArray(first) ? first : [135.5, 34.69];
      }
      this.lon0 = o[0]; this.lat0 = o[1];
      this.kx = 111320 * Math.cos(this.lat0 * D2R);
      this.ky = 110574;
      this.lines = [];     // {pts, style, bb, name}
      this.polys = [];     // {pts, style, bb, name, ja}
      this.buildings = [];
      this.regions = {};   // name -> [poly]
      this.labels = [];    // static place labels {x,y,text,style}
      (this.spec.geo || []).forEach((g) => this.addGeo(g));
      [].concat(this.spec.city || []).forEach((c) => this.addCity(c));
      [].concat(this.spec.terrain || []).forEach((c) => this.addTerrain(c));
      (this.spec.features || []).forEach((f) => this.addFeature(f));
    }

    // [lon,lat] | 'place' | {x,y} -> [x,y] metres
    xy(p) {
      if (p == null) return [0, 0];
      if (typeof p === 'string') {
        const q = this.places[p];
        if (q == null) throw new Error('unknown place "' + p + '" (add it to story.places)');
        return this.xy(q);
      }
      if (Array.isArray(p)) return [(p[0] - this.lon0) * this.kx, (p[1] - this.lat0) * this.ky];
      if (p.at) { const b = this.xy(p.at); return [b[0] + (p.x || 0), b[1] + (p.y || 0)]; }
      return [p.x || 0, p.y || 0];
    }

    _flat(lonlatFlat) {
      const out = new Float64Array(lonlatFlat.length);
      for (let i = 0; i < lonlatFlat.length; i += 2) {
        out[i] = (lonlatFlat[i] - this.lon0) * this.kx;
        out[i + 1] = (lonlatFlat[i + 1] - this.lat0) * this.ky;
      }
      return out;
    }
    _bb(pts) {
      let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity;
      for (let i = 0; i < pts.length; i += 2) {
        if (pts[i] < a) a = pts[i]; if (pts[i] > c) c = pts[i];
        if (pts[i + 1] < b) b = pts[i + 1]; if (pts[i + 1] > d) d = pts[i + 1];
      }
      return [a, b, c, d];
    }

    addGeo(name) {
      const G = window.BRIEFING_GEO && window.BRIEFING_GEO[name];
      if (!G) { console.warn('geo pack missing', name); return; }
      (G.land || []).forEach((r) => {
        const pts = this._flat(r);
        this.polys.push({ pts, style: 'land', bb: this._bb(pts) });
      });
      (G.prefs || []).forEach((p) => {
        const polys = p.rings.map((r) => {
          const pts = this._flat(r);
          const poly = { pts, style: 'pref', bb: this._bb(pts), name: p.name, ja: p.ja };
          this.polys.push(poly);
          return poly;
        });
        const c = this.xy(p.c);
        const reg = { polys, c, name: p.name, ja: p.ja };
        // lookup keys: 'Ōsaka', 'Osaka', 'osaka', '大阪府', '大阪'
        const ascii = p.name.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
        [p.name, ascii, ascii.toLowerCase()].forEach((k) => (this.regions[k] = reg));
        if (p.ja) { this.regions[p.ja] = reg; this.regions[p.ja.replace(/[都道府県]$/, '')] = reg; }
      });
      // generic packs written by scripts/geojson_to_pack.py
      (G.lines || []).forEach((l) => { const pts = this._flat(l.p); this.lines.push({ pts, style: l.s || 'road', bb: this._bb(pts) }); });
      (G.polys || []).forEach((q) => {
        const pts = this._flat(q.p);
        const item = { pts, style: q.s || 'zone', bb: this._bb(pts), name: q.name };
        this.polys.push(item);
        if (q.name) this.regions[q.name] = { polys: [item], c: [(item.bb[0] + item.bb[2]) / 2, (item.bb[1] + item.bb[3]) / 2], name: q.name };
      });
      (G.buildings || []).forEach((b) => {
        const f = this._flat(b.p);
        const cs = [];
        for (let i = 0; i < f.length; i += 2) cs.push([f[i], f[i + 1]]);
        if (cs.length > 3 && cs[0][0] === cs[cs.length - 1][0] && cs[0][1] === cs[cs.length - 1][1]) cs.pop();
        if (cs.length < 3) return;
        this._pushBuilding(cs, b.h || 10, b.name);
      });
      (G.points || []).forEach((pt) => { const [x, y] = this.xy(pt.c); this.labels.push({ x, y, text: pt.name, kind: pt.k }); if (pt.name && !this.places[pt.name]) this.places[pt.name] = pt.c; });
      if (this.buildings.length) this.cityMaxH = Math.max(...this.buildings.map((b) => b.h), 1);
    }

    // footprint corners (any polygon) -> building, stored counter-clockwise
    _pushBuilding(cs, h, name) {
      let A = 0, cx = 0, cy = 0;
      for (let i = 0; i < cs.length; i++) { const a = cs[i], b = cs[(i + 1) % cs.length]; A += a[0] * b[1] - b[0] * a[1]; cx += a[0]; cy += a[1]; }
      if (A < 0) cs.reverse();
      this.buildings.push({ cs, h, x: cx / cs.length, y: cy / cs.length, id: this.buildings.length, name });
    }

    // custom features: {type:'line'|'poly', coords:[[lon,lat],...], style, name}
    addFeature(f) {
      const flat = [];
      f.coords.forEach((c) => { const q = this.xy(c); flat.push(q[0], q[1]); });
      const pts = Float64Array.from(flat);
      const item = { pts, style: f.style || (f.type === 'poly' ? 'zone' : 'road'), bb: this._bb(pts), name: f.name };
      (f.type === 'poly' ? this.polys : this.lines).push(item);
      if (f.type === 'poly' && f.name) this.regions[f.name] = { polys: [item], c: [(item.bb[0] + item.bb[2]) / 2, (item.bb[1] + item.bb[3]) / 2], name: f.name };
    }

    /**
     * Procedural city (NOT real map data — label it as illustrative).
     * {at, size (m), block (m), rot (deg), seed, river (bool), coast (deg|null), density}
     */
    addCity(c) {
      const [cx, cy] = this.xy(c.at || [this.lon0, this.lat0]);
      const size = c.size || 2600, block = c.block || 120, seed = c.seed || 7;
      const rot = (c.rot || 12) * D2R, cr = Math.cos(rot), sr = Math.sin(rot);
      const r = rng(seed);
      const R = size / 2;
      const toW = (i, j) => [cx + i * cr - j * sr, cy + i * sr + j * cr];
      const riverY = (i) => (c.river === false ? 1e9 : Math.sin(i / (size * 0.35) + seed) * size * 0.12 - size * 0.08);
      const coastA = c.coast == null ? null : c.coast * D2R;
      const isSea = (i, j) => {
        if (coastA == null) return false;
        const d = i * Math.cos(coastA) + j * Math.sin(coastA);
        return d > size * 0.18 + (fbm(i / 500, j / 500, seed) - 0.5) * 260;
      };
      const n = Math.ceil(R / block);
      // streets (major every 4)
      for (let k = -n; k <= n; k++) {
        const major = k % 4 === 0;
        const jit = (h2(k, 1, seed) - 0.5) * block * 0.25;
        for (const dir of [0, 1]) {
          const flat = [];
          for (let s = -n; s <= n; s += 0.5) {
            const a = k * block + jit, b = s * block;
            const [i, j] = dir ? [a, b] : [b, a];
            if (Math.hypot(i, j) > R * (0.92 + 0.12 * fbm(i / 400, j / 400, seed)) || isSea(i, j)) {
              if (flat.length >= 4) this._pushLine(flat, major ? 'road-major' : 'road');
              flat.length = 0; continue;
            }
            const w = toW(i, j); flat.push(w[0], w[1]);
          }
          if (flat.length >= 4) this._pushLine(flat, major ? 'road-major' : 'road');
        }
      }
      // diagonal avenue + rail loop
      const diag = [], rail = [];
      for (let s = -R; s <= R; s += 40) { const w = toW(s, s * 0.55 + 60); if (Math.hypot(s, s * 0.55) < R * 0.95 && !isSea(s, s * 0.55)) diag.push(w[0], w[1]); }
      this._pushLine(diag, 'road-major');
      for (let a = 0; a <= Math.PI * 2 + 0.01; a += Math.PI / 48) {
        const rr = R * 0.42 * (1 + 0.08 * Math.sin(a * 3 + seed));
        const w = toW(Math.cos(a) * rr, Math.sin(a) * rr * 0.8); rail.push(w[0], w[1]);
      }
      this._pushLine(rail, 'rail');
      // river
      if (c.river !== false) {
        const rv = [];
        for (let i = -R * 1.1; i <= R * 1.1; i += 30) { const w = toW(i, riverY(i)); rv.push(w[0], w[1]); }
        this._pushLine(rv, 'river');
      }
      // coastline
      if (coastA != null) {
        const cl = [];
        for (let s = -R * 1.2; s <= R * 1.2; s += 25) {
          const nx = Math.cos(coastA), ny = Math.sin(coastA);
          let d = size * 0.18;
          for (let it = 0; it < 3; it++) { const i = nx * d - ny * s, j = ny * d + nx * s; d = size * 0.18 + (fbm(i / 500, j / 500, seed) - 0.5) * 260; }
          const i = nx * d - ny * s, j = ny * d + nx * s;
          const w = toW(i, j); cl.push(w[0], w[1]);
        }
        this._pushLine(cl, 'coast');
        // piers
        for (let k = -3; k <= 3; k++) {
          const nx = Math.cos(coastA), ny = Math.sin(coastA), s = k * 260 + 40;
          const d0 = size * 0.18 - 20, d1 = d0 + 260 + 80 * h2(k, 2, seed);
          const a = toW(nx * d0 - ny * s, ny * d0 + nx * s), b = toW(nx * d1 - ny * s, ny * d1 + nx * s);
          this._pushLine([a[0], a[1], b[0], b[1]], 'pier');
        }
      }
      // buildings: lots inside each block, taller towards the centre
      const density = c.density == null ? 1 : c.density;
      for (let bi = -n; bi < n; bi++) for (let bj = -n; bj < n; bj++) {
        const i0 = bi * block, j0 = bj * block;
        const ci = i0 + block / 2, cj = j0 + block / 2;
        const dist = Math.hypot(ci, cj);
        if (dist > R * 0.9 || isSea(ci, cj)) continue;
        if (Math.abs(cj - riverY(ci)) < block * 0.7) continue;
        if (h2(bi, bj, seed + 3) < 0.07) continue; // parks
        const core = Math.exp(-Math.pow(dist / (R * 0.38), 2));
        const lots = 1 + Math.floor(h2(bi, bj, seed) * 3);
        for (let k = 0; k < lots; k++) {
          if (r() > density) continue;
          const m = 14;
          const w = (block - 2 * m) / (lots === 1 ? 1 : 2) - 6;
          const d = (block - 2 * m) / (lots > 2 ? 2 : 1) - 6;
          const oi = i0 + m + (k % 2) * (w + 6) + w / 2 - (lots === 1 ? 0 : 0);
          const oj = j0 + m + Math.floor(k / 2) * (d + 6) + d / 2;
          const hgt = (10 + 30 * r()) * (1 + 7 * core * core * (0.4 + r())) * (c.height || 1);
          const bw = (w * (0.7 + 0.25 * r())) / 2, bd = (d * (0.7 + 0.25 * r())) / 2;
          this._pushBuilding([[-bw, -bd], [bw, -bd], [bw, bd], [-bw, bd]].map(([di, dj]) => toW(oi + di, oj + dj)), hgt);
        }
      }
      this.cityMaxH = Math.max(...this.buildings.map((b) => b.h), 1);
    }
    _pushLine(flat, style) {
      if (flat.length < 4) return;
      const pts = Float64Array.from(flat);
      this.lines.push({ pts, style, bb: this._bb(pts) });
    }

    // marching-squares contours of an fbm height field (topographic look)
    addTerrain(c) {
      const [cx, cy] = this.xy(c.at || [this.lon0, this.lat0]);
      const size = c.size || 6000, N = c.res || 70, seed = c.seed || 3;
      const levels = c.levels || [0.3, 0.38, 0.46, 0.54, 0.62, 0.7];
      const cell = size / N, sc = c.scale || 2.2;
      const v = (i, j) => fbm((i / N) * sc + seed, (j / N) * sc, seed, 4);
      const grid = [];
      for (let j = 0; j <= N; j++) { grid[j] = []; for (let i = 0; i <= N; i++) grid[j][i] = v(i, j); }
      levels.forEach((L, li) => {
        const segs = [];
        for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
          const a = grid[j][i], b = grid[j][i + 1], c2 = grid[j + 1][i + 1], d = grid[j + 1][i];
          const idx = (a > L ? 8 : 0) | (b > L ? 4 : 0) | (c2 > L ? 2 : 0) | (d > L ? 1 : 0);
          if (idx === 0 || idx === 15) continue;
          const X = (ii) => cx - size / 2 + ii * cell, Y = (jj) => cy - size / 2 + jj * cell;
          const top = [X(i + (L - a) / (b - a)), Y(j)], right = [X(i + 1), Y(j + (L - b) / (c2 - b))];
          const bot = [X(i + (L - d) / (c2 - d)), Y(j + 1)], left = [X(i), Y(j + (L - a) / (d - a))];
          const add = (p, q) => segs.push(p[0], p[1], q[0], q[1]);
          switch (idx) {
            case 1: case 14: add(left, bot); break;
            case 2: case 13: add(bot, right); break;
            case 3: case 12: add(left, right); break;
            case 4: case 11: add(top, right); break;
            case 5: add(left, top); add(bot, right); break;
            case 6: case 9: add(top, bot); break;
            case 7: case 8: add(left, top); break;
            case 10: add(left, bot); add(top, right); break;
          }
        }
        const pts = Float64Array.from(segs);
        this.lines.push({ pts, style: li % 3 === 2 ? 'contour-major' : 'contour', bb: this._bb(pts), segs: true });
      });
    }
  }
  BR.World = World;

  // ------------------------------------------------------------------
  // camera
  // ------------------------------------------------------------------
  const DEF_CAM = { dist: 3000, hdg: 0, pitch: 90, fov: 38 };
  function normCam(spec, world) {
    const c = Object.assign({}, DEF_CAM, spec || {});
    const [x, y] = world ? world.xy(c.at || [world.lon0, world.lat0]) : [0, 0];
    return { x, y, dist: c.dist, hdg: c.hdg, pitch: clamp(c.pitch, 2, 90), fov: c.fov };
  }
  /**
   * camAt(spec, tl, dur): spec may be
   *  - a single camera object (static; optional `orbit` deg/sec, `push` dist multiplier over shot)
   *  - {from:{...}, to:{...}, ease:'inOut'}
   *  - [{t:0,...},{t:3,...},...] keyframes (missing fields inherit the previous key)
   */
  function camAt(spec, tl, dur, world) {
    if (!spec) return normCam({}, world);
    let keys;
    if (Array.isArray(spec)) keys = spec;
    else if (spec.from) keys = [{ t: 0, ...spec.from }, { t: spec.dur || dur, ...spec.from, ...(spec.to || {}) }];
    else keys = [{ t: 0, ...spec }];
    // inherit fields
    const full = [];
    keys.forEach((k, i) => full.push(Object.assign({}, i ? full[i - 1] : {}, k, { t: k.t == null ? (i ? dur : 0) : k.t })));
    const e = (Array.isArray(spec) ? null : spec.ease) || 'inOut';
    let a = full[0], b = full[0];
    for (let i = 0; i < full.length; i++) { if (full[i].t <= tl) a = full[i]; if (full[i].t >= tl) { b = full[i]; break; } b = full[i]; }
    const span = b.t - a.t;
    const p = span > 0 ? ease(e, (tl - a.t) / span) : 0;
    const A = normCam(a, world), B = normCam(b, world);
    // zoom geometrically; move target so that it settles as we arrive
    const c = {
      x: lerp(A.x, B.x, p), y: lerp(A.y, B.y, p),
      dist: Math.exp(lerp(Math.log(A.dist), Math.log(B.dist), p)),
      hdg: lerp(A.hdg, B.hdg, p), pitch: lerp(A.pitch, B.pitch, p), fov: lerp(A.fov, B.fov, p),
    };
    const pick = (k) => (Array.isArray(spec) ? spec[0][k] : spec[k] != null ? spec[k] : spec.from && spec.from[k]);
    if (pick('orbit')) c.hdg += pick('orbit') * tl;
    if (pick('push')) c.dist *= Math.pow(pick('push'), tl / dur);
    return c;
  }
  BR.camAt = camAt;

  // build a projector for camera c into viewport rect (x0,y0,w,h)
  function projector(c, x0, y0, w, h) {
    const p = c.pitch * D2R, hd = c.hdg * D2R;
    const cp = Math.cos(p), sp = Math.sin(p), ch = Math.cos(hd), sh = Math.sin(hd);
    const ox = c.x - c.dist * cp * sh, oy = c.y - c.dist * cp * ch, oz = c.dist * sp;
    const f0 = cp * sh, f1 = cp * ch, f2 = -sp;
    const r0 = ch, r1 = -sh; // r2 = 0
    // u = r x f
    const u0 = r1 * f2, u1 = -r0 * f2, u2 = r0 * f1 - r1 * f0;
    const focal = h / 2 / Math.tan((c.fov * D2R) / 2);
    const cx = x0 + w / 2, cy = y0 + h / 2;
    const near = c.dist * 0.03;
    const P = {
      c, x0, y0, w, h, cx, cy, focal, near,
      // camera-space coords
      tc(x, y, z) {
        const vx = x - ox, vy = y - oy, vz = (z || 0) - oz;
        return [vx * r0 + vy * r1, vx * u0 + vy * u1 + vz * u2, vx * f0 + vy * f1 + vz * f2];
      },
      sc(q) { return [cx + (q[0] / q[2]) * focal, cy - (q[1] / q[2]) * focal, q[2]]; },
      // world -> screen [sx, sy, depth] or null if behind
      proj(x, y, z) { const q = P.tc(x, y, z); return q[2] < near ? null : P.sc(q); },
      // pixels per metre at the target distance (for sizing rings etc.)
      ppm: focal / c.dist,
      horizon: cp > 0.03 ? cy - (focal * (u0 * sh + u1 * ch)) / cp : -1e9,
    };
    return P;
  }
  BR.projector = projector;

  // add a (possibly closed) polyline to the current path, clipping at the near plane
  function pathPoly(ctx, P, pts, closed, zf) {
    const n = pts.length / 2;
    const near = P.near;
    let prev = null, down = false;
    const m = closed ? n + 1 : n;
    for (let ii = 0; ii < m; ii++) {
      const i = ii % n;
      const q = P.tc(pts[2 * i], pts[2 * i + 1], zf ? zf(i) : 0);
      if (prev) {
        const ina = prev[2] >= near, inb = q[2] >= near;
        if (ina && inb) {
          if (!down) { const s = P.sc(prev); ctx.moveTo(s[0], s[1]); down = true; }
          const s = P.sc(q); ctx.lineTo(s[0], s[1]);
        } else if (ina || inb) {
          const a = ina ? prev : q, b = ina ? q : prev;
          const t = (near - a[2]) / (b[2] - a[2]);
          const cq = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, near];
          const sa = P.sc(a), sc2 = P.sc(cq);
          if (ina) { if (!down) ctx.moveTo(sa[0], sa[1]); ctx.lineTo(sc2[0], sc2[1]); down = false; }
          else { ctx.moveTo(sc2[0], sc2[1]); ctx.lineTo(sa[0], sa[1]); down = true; }
        } else down = false;
      }
      prev = q;
    }
  }
  BR.pathPoly = pathPoly;

  function pathSegs(ctx, P, pts) {
    for (let i = 0; i < pts.length; i += 4) {
      const a = P.proj(pts[i], pts[i + 1], 0), b = P.proj(pts[i + 2], pts[i + 3], 0);
      if (!a || !b) continue;
      ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]);
    }
  }

  // quick cull: bounding box vs. a radius around the camera target
  function near2(bb, c, R) {
    const dx = Math.max(bb[0] - c.x, 0, c.x - bb[2]);
    const dy = Math.max(bb[1] - c.y, 0, c.y - bb[3]);
    return dx * dx + dy * dy < R * R;
  }

  function niceStep(v) {
    const e = Math.pow(10, Math.floor(Math.log10(v)));
    const m = v / e;
    return (m < 1.5 ? 1 : m < 3.5 ? 2 : m < 7.5 ? 5 : 10) * e;
  }

  // ------------------------------------------------------------------
  // draw the world
  // opts: { cam, rect:[x,y,w,h], mode:'map'|'ir'|'night', alpha, tl,
  //         markers, routes, arcs, rings, regions, labels:false, grid:true,
  //         highlight:[buildingIds], dim }
  // ------------------------------------------------------------------
  World.prototype.draw = function (ctx, o) {
    const T = BR.T, u = BR.u;
    const rect = o.rect || [0, 0, BR.W, BR.H];
    const P = projector(o.cam, rect[0], rect[1], rect[2], rect[3]);
    const c = o.cam;
    const tl = o.tl || 0;
    const ir = o.mode === 'ir';
    const MAP = ir ? '#d9e0e3' : T.map;
    const ACC = ir ? '#ffffff' : T.accent;
    ctx.save();
    ctx.beginPath(); ctx.rect(rect[0], rect[1], rect[2], rect[3]); ctx.clip();
    ctx.globalAlpha = o.alpha == null ? 1 : o.alpha;
    // background
    const bg = ctx.createRadialGradient(P.cx, P.cy, 0, P.cx, P.cy, Math.max(rect[2], rect[3]) * 0.7);
    bg.addColorStop(0, ir ? '#1a1d1f' : col(T.bg2, 1)); bg.addColorStop(1, ir ? '#07090a' : col(T.bg, 1));
    ctx.fillStyle = bg; ctx.fillRect(rect[0], rect[1], rect[2], rect[3]);
    const R = c.dist * (c.pitch < 70 ? 9 : 3.2);
    const lw = Math.max(0.6, u);

    // horizon glow when tilted
    if (P.horizon > rect[1] - 50 && P.horizon < rect[1] + rect[3]) {
      const hg = ctx.createLinearGradient(0, P.horizon - 120 * u, 0, P.horizon + 30 * u);
      hg.addColorStop(0, col(MAP, 0)); hg.addColorStop(1, col(MAP, 0.10));
      ctx.fillStyle = hg; ctx.fillRect(rect[0], P.horizon - 120 * u, rect[2], 150 * u);
    }

    // ground grid
    if (o.grid !== false) {
      const visH = 2 * c.dist * Math.tan((c.fov * D2R) / 2);
      const step = niceStep(visH / 9);
      const N = c.pitch < 70 ? 40 : 14;
      const gx0 = Math.round(c.x / step), gy0 = Math.round(c.y / step);
      for (const major of [false, true]) {
        ctx.beginPath();
        for (let k = -N; k <= N; k++) {
          const isMajor = (gx0 + k) % 5 === 0;
          if (isMajor !== major) continue;
          const x = (gx0 + k) * step;
          pathPoly(ctx, P, [x, (gy0 - N) * step, x, (gy0 + N) * step], false);
        }
        for (let k = -N; k <= N; k++) {
          const isMajor = (gy0 + k) % 5 === 0;
          if (isMajor !== major) continue;
          const y = (gy0 + k) * step;
          pathPoly(ctx, P, [(gx0 - N) * step, y, (gx0 + N) * step, y], false);
        }
        ctx.strokeStyle = col(MAP, major ? 0.13 : 0.055);
        ctx.lineWidth = lw;
        ctx.stroke();
      }
    }

    // land fills + coast
    const landPolys = this.polys.filter((p) => p.style === 'land' && near2(p.bb, c, R));
    if (landPolys.length) {
      ctx.beginPath();
      landPolys.forEach((p) => pathPoly(ctx, P, p.pts, true));
      ctx.fillStyle = col(MAP, ir ? 0.10 : 0.07); ctx.fill();
      ctx.strokeStyle = col(MAP, 0.55); ctx.lineWidth = 1.2 * lw; ctx.stroke();
    }
    // prefecture borders (fade in when zoomed in)
    const prefV = visRange(c.dist, 6e6, 1.5e6) * (1 - visRange(c.dist, 6e4, 2e4));
    if (prefV > 0) {
      ctx.beginPath();
      this.polys.forEach((p) => { if (p.style === 'pref' && near2(p.bb, c, R)) pathPoly(ctx, P, p.pts, true); });
      ctx.strokeStyle = col(MAP, 0.28 * prefV); ctx.lineWidth = 0.8 * lw; ctx.stroke();
    }
    // water / park fills (real-data packs)
    for (const [sty, colr, fa, sa] of [['water', T.cool, 0.10, 0.35], ['park', MAP, 0.05, 0.18]]) {
      const arr = this.polys.filter((p) => p.style === sty && near2(p.bb, c, R));
      if (!arr.length) continue;
      ctx.beginPath(); arr.forEach((p) => pathPoly(ctx, P, p.pts, true));
      ctx.fillStyle = col(colr, fa); ctx.fill();
      ctx.strokeStyle = col(colr, sa); ctx.lineWidth = lw; ctx.stroke();
    }
    // custom zones
    this.polys.forEach((p) => {
      if (p.style !== 'zone' || !near2(p.bb, c, R)) return;
      ctx.beginPath(); pathPoly(ctx, P, p.pts, true);
      ctx.fillStyle = col(MAP, 0.06); ctx.fill();
      ctx.strokeStyle = col(MAP, 0.4); ctx.lineWidth = lw; ctx.setLineDash([6 * u, 5 * u]); ctx.stroke(); ctx.setLineDash([]);
    });

    // region highlights
    (o.regions || []).forEach((rg, i) => {
      const reg = this.regions[rg.name || rg];
      if (!reg) return;
      const a = prog(tl, rg.t || 0, 0.8, 'out');
      if (a <= 0) return;
      const color = rg.color || ACC;
      const pulse = 0.75 + 0.25 * Math.sin((tl - (rg.t || 0)) * 3);
      ctx.beginPath(); reg.polys.forEach((p) => pathPoly(ctx, P, p.pts, true));
      ctx.fillStyle = col(color, 0.2 * a * pulse); ctx.fill();
      ctx.strokeStyle = col(color, 0.95 * a); ctx.lineWidth = 1.8 * lw; ctx.stroke();
      if (rg.label !== false) {
        const s = P.proj(reg.c[0], reg.c[1], 0);
        if (s) txt(ctx, rg.label || reg.ja || reg.name, s[0], s[1], { size: 15 * u, w: 700, color, align: 'center', decode: prog(tl, (rg.t || 0) + 0.2, 0.6), seed: i });
      }
    });

    // city/terrain lines
    const roadV = visRange(c.dist, 5e4, 1.2e4);
    const contV = visRange(c.dist, 9e4, 2.5e4);
    const STY = {
      road: [MAP, 0.22 * roadV, 0.8], 'road-major': [MAP, 0.42 * roadV, 1.3], rail: [ACC, 0.5 * roadV, 1.2, [10, 6]],
      river: [T.cool, 0.45 * roadV, 2.4], coast: [MAP, 0.75, 1.6], pier: [MAP, 0.5 * roadV, 2],
      contour: [MAP, 0.10 * contV, 0.8], 'contour-major': [MAP, 0.2 * contV, 1],
    };
    const groups = {};
    this.lines.forEach((L) => {
      const st = STY[L.style] || [MAP, 0.3, 1];
      if (st[1] <= 0.003 || !near2(L.bb, c, R)) return;
      (groups[L.style] = groups[L.style] || []).push(L);
    });
    Object.entries(groups).forEach(([style, arr]) => {
      const st = STY[style] || [MAP, 0.3, 1];
      ctx.beginPath();
      arr.forEach((L) => (L.segs ? pathSegs(ctx, P, L.pts) : pathPoly(ctx, P, L.pts, false)));
      ctx.strokeStyle = col(st[0], st[1]); ctx.lineWidth = st[2] * lw;
      if (st[3]) ctx.setLineDash(st[3].map((v) => v * u));
      ctx.stroke(); ctx.setLineDash([]);
    });

    // buildings
    const bV = visRange(c.dist, 1.6e4, 5e3);
    if (bV > 0.01 && this.buildings.length) this.drawBuildings(ctx, P, bV, o, MAP, ACC);

    // static place labels from geo packs
    const labV = visRange(c.dist, 2.5e4, 8e3);
    if (o.labels !== false && labV > 0.05 && this.labels.length) {
      this.labels.forEach((L) => {
        const s = P.proj(L.x, L.y, 0);
        if (!s || s[0] < rect[0] || s[0] > rect[0] + rect[2] || s[1] < rect[1] || s[1] > rect[1] + rect[3]) return;
        ctx.fillStyle = col(MAP, 0.7 * labV); ctx.fillRect(s[0] - 2 * u, s[1] - 2 * u, 4 * u, 4 * u);
        if (L.text) txt(ctx, L.text, s[0] + 7 * u, s[1] + 4 * u, { size: 12 * u, w: 500, color: MAP, alpha: 0.75 * labV });
      });
    }

    // overlays
    (o.rings || []).forEach((r, i) => this.drawRing(ctx, P, r, tl, i, ACC));
    (o.routes || []).forEach((r, i) => this.drawRoute(ctx, P, r, tl, i, ACC));
    (o.arcs || []).forEach((r, i) => this.drawArc(ctx, P, r, tl, i, ACC));
    (o.markers || []).forEach((m, i) => this.drawMarker(ctx, P, m, tl, i, ACC, rect));
    ctx.restore();
    return P;
  };

  World.prototype.drawBuildings = function (ctx, P, vis, o, MAP, ACC) {
    const T = BR.T, u = BR.u;
    // highlight: building ids, or places/coords -> nearest building
    const hl = new Set((o.highlight || []).map((h) => {
      if (typeof h === 'number') return h;
      const [hx, hy] = this.xy(h);
      let best = -1, bd = Infinity;
      for (const b of this.buildings) { const d = (b.x - hx) ** 2 + (b.y - hy) ** 2; if (d < bd) { bd = d; best = b.id; } }
      return best;
    }));
    const c = P.c;
    const list = [];
    const R = c.dist * (c.pitch < 70 ? 4 : 1.6);
    for (const b of this.buildings) {
      if (Math.abs(b.x - c.x) > R || Math.abs(b.y - c.y) > R) continue;
      const q = P.tc(b.x, b.y, b.h * 0.5);
      if (q[2] < P.near * 2) continue;
      const s = P.sc(q);
      if (s[0] < P.x0 - 200 || s[0] > P.x0 + P.w + 200 || s[1] < P.y0 - 300 || s[1] > P.y0 + P.h + 200) continue;
      list.push([q[2], b]);
    }
    list.sort((a, b) => b[0] - a[0]);
    const fogD = c.dist * 2.2;
    for (const [depth, b] of list) {
      const cs = b.cs, nc = cs.length;
      const bot = [], top = [];
      let ok = true;
      for (const [x, y] of cs) {
        const q0 = P.tc(x, y, 0), q1 = P.tc(x, y, b.h);
        if (q0[2] < P.near || q1[2] < P.near) { ok = false; break; }
        bot.push(P.sc(q0)); top.push(P.sc(q1));
      }
      if (!ok) continue;
      const isHl = hl.has(b.id);
      const fog = clamp(1.25 - depth / fogD, 0.15, 1);
      const hn = b.h / this.cityMaxH;
      const stroke = isHl ? col(ACC, 0.95 * vis) : col(MAP, (0.22 + 0.5 * hn) * fog * vis);
      const fill = isHl ? col(ACC, 0.22 * vis) : col(T.bg, 0.9 * vis);
      const face = (pts) => {
        let A = 0;
        for (let i = 0; i < pts.length; i++) { const a = pts[i], d = pts[(i + 1) % pts.length]; A += a[0] * d[1] - d[0] * a[1]; }
        if (A >= 0) return;
        ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
        for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
        ctx.closePath(); ctx.fill(); ctx.stroke();
      };
      ctx.fillStyle = fill; ctx.strokeStyle = stroke; ctx.lineWidth = (isHl ? 1.6 : 0.8) * Math.max(0.6, u);
      for (let i = 0; i < nc; i++) { const j = (i + 1) % nc; face([bot[i], bot[j], top[j], top[i]]); }
      face(top);
    }
  };

  World.prototype.drawRing = function (ctx, P, r, tl, i, ACC) {
    const u = BR.u;
    const a = prog(tl, r.t || 0, r.grow || 1.2, 'expoOut');
    if (a <= 0) return;
    const [x, y] = this.xy(r.at);
    const rad = (r.r || 1000) * a;
    const color = r.color || ACC;
    const pts = [];
    for (let k = 0; k < 96; k++) { const t = (k / 96) * Math.PI * 2; pts.push(x + Math.cos(t) * rad, y + Math.sin(t) * rad); }
    ctx.beginPath(); pathPoly(ctx, P, pts, true);
    ctx.fillStyle = col(color, (r.fill == null ? 0.06 : r.fill) * a); ctx.fill();
    ctx.strokeStyle = col(color, 0.85 * a); ctx.lineWidth = 1.4 * u;
    ctx.setLineDash(r.dash === false ? [] : [10 * u, 6 * u]); ctx.lineDashOffset = -tl * 20 * u; ctx.stroke(); ctx.setLineDash([]);
    if (r.sweep) {
      const ang = (tl - (r.t || 0)) * 1.6;
      const sw = [x, y];
      for (let k = 0; k <= 16; k++) { const t = ang - (k / 16) * 0.7; sw.push(x + Math.cos(t) * rad, y + Math.sin(t) * rad); }
      ctx.beginPath(); pathPoly(ctx, P, sw, true);
      ctx.fillStyle = col(color, 0.16 * a); ctx.fill();
    }
    if (r.label) {
      const s = P.proj(x, y + rad, 0);
      if (s) txt(ctx, r.label, s[0], s[1] - 8 * u, { size: 13 * u, fam: 'mono', w: 700, color, align: 'center', ls: 1.5 * u, decode: prog(tl, (r.t || 0) + 0.3, 0.6), seed: 40 + i });
    }
  };

  function densify(world, path, step) {
    const pts = path.map((p) => world.xy(p));
    const out = [pts[0]];
    for (let i = 1; i < pts.length; i++) {
      const [ax, ay] = pts[i - 1], [bx, by] = pts[i];
      const d = Math.hypot(bx - ax, by - ay);
      const n = Math.max(1, Math.ceil(d / step));
      for (let k = 1; k <= n; k++) out.push([ax + ((bx - ax) * k) / n, ay + ((by - ay) * k) / n]);
    }
    return out;
  }

  // routes: {path:[p,p,...], t, dur, color, label, ghost(bool), width}
  World.prototype.drawRoute = function (ctx, P, r, tl, i, ACC) {
    const u = BR.u;
    const a = prog(tl, r.t || 0, r.dur || 2, 'inOut');
    if (a <= 0 && !r.ghost) return;
    if (!r._pts) {
      const raw = r.path.map((p) => this.xy(p));
      let L = 0; for (let k = 1; k < raw.length; k++) L += Math.hypot(raw[k][0] - raw[k - 1][0], raw[k][1] - raw[k - 1][1]);
      r._pts = densify(this, r.path, Math.max(L / 120, 1));
      r._len = [0];
      for (let k = 1; k < r._pts.length; k++) r._len.push(r._len[k - 1] + Math.hypot(r._pts[k][0] - r._pts[k - 1][0], r._pts[k][1] - r._pts[k - 1][1]));
    }
    const pts = r._pts, len = r._len, total = len[len.length - 1];
    const color = r.color || ACC;
    if (r.ghost) {
      ctx.beginPath(); pathPoly(ctx, P, pts.flat(), false);
      ctx.strokeStyle = col(color, 0.22); ctx.lineWidth = 1 * u; ctx.setLineDash([3 * u, 5 * u]); ctx.stroke(); ctx.setLineDash([]);
    }
    if (a <= 0) return;
    const upto = a * total;
    const flat = [];
    let head = pts[0];
    for (let k = 0; k < pts.length; k++) {
      if (len[k] <= upto) { flat.push(pts[k][0], pts[k][1]); head = pts[k]; }
      else {
        const f = (upto - len[k - 1]) / (len[k] - len[k - 1]);
        head = [lerp(pts[k - 1][0], pts[k][0], f), lerp(pts[k - 1][1], pts[k][1], f)];
        flat.push(head[0], head[1]);
        break;
      }
    }
    if (flat.length >= 4) {
      ctx.beginPath(); pathPoly(ctx, P, flat, false);
      ctx.strokeStyle = col(color, 0.25); ctx.lineWidth = (r.width || 3) * 2.6 * u; ctx.stroke();
      ctx.strokeStyle = col(color, 0.95); ctx.lineWidth = (r.width || 3) * u;
      ctx.setLineDash(r.dash === false ? [] : [14 * u, 8 * u]); ctx.lineDashOffset = -tl * 40 * u; ctx.stroke(); ctx.setLineDash([]);
    }
    const s = P.proj(head[0], head[1], 0);
    if (s) {
      ctx.fillStyle = col(color, 1);
      ctx.beginPath(); ctx.arc(s[0], s[1], 5 * u, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = col(color, 0.5); ctx.lineWidth = 1.5 * u;
      ctx.beginPath(); ctx.arc(s[0], s[1], (9 + 5 * Math.sin(tl * 6)) * u, 0, Math.PI * 2); ctx.stroke();
      if (r.label && a > 0.05) txt(ctx, r.label, s[0] + 14 * u, s[1] - 12 * u, { size: 13 * u, fam: 'mono', w: 700, color, ls: 1.5 * u });
    }
  };

  // arcs: raised parabolic links {from, to, t, dur, h (0..1 of length), color, label}
  World.prototype.drawArc = function (ctx, P, r, tl, i, ACC) {
    const u = BR.u;
    const a = prog(tl, r.t || 0, r.dur || 1.4, 'inOut');
    if (a <= 0) return;
    const [ax, ay] = this.xy(r.from), [bx, by] = this.xy(r.to);
    const L = Math.hypot(bx - ax, by - ay), H = L * (r.h == null ? 0.25 : r.h);
    const N = 64, n = Math.max(2, Math.ceil(N * a));
    const pts = [], zs = [];
    for (let k = 0; k <= n; k++) { const s = Math.min(a, k / N); pts.push(lerp(ax, bx, s), lerp(ay, by, s)); zs.push(H * 4 * s * (1 - s)); }
    const color = r.color || ACC;
    ctx.beginPath(); pathPoly(ctx, P, pts, false, (k) => zs[k]);
    ctx.strokeStyle = col(color, 0.25); ctx.lineWidth = 6 * u; ctx.stroke();
    ctx.strokeStyle = col(color, 0.95); ctx.lineWidth = 2 * u; ctx.stroke();
    const hs = P.proj(pts[pts.length - 2], pts[pts.length - 1], zs[zs.length - 1]);
    if (hs) { ctx.fillStyle = col(color, 1); ctx.beginPath(); ctx.arc(hs[0], hs[1], 4 * u, 0, Math.PI * 2); ctx.fill(); }
    if (a >= 1) {
      const s = P.proj(bx, by, 0);
      const k = ((tl - (r.t || 0) - (r.dur || 1.4)) % 1.4) / 1.4;
      if (s) { ctx.strokeStyle = col(color, 1 - k); ctx.lineWidth = 1.5 * u; ctx.beginPath(); ctx.arc(s[0], s[1], (6 + 26 * k) * u, 0, Math.PI * 2); ctx.stroke(); }
    }
    if (r.label && a > 0.5) {
      const s = P.proj((ax + bx) / 2, (ay + by) / 2, H);
      if (s) txt(ctx, r.label, s[0], s[1] - 10 * u, { size: 13 * u, fam: 'mono', w: 700, color, align: 'center', ls: 1.5 * u, decode: (a - 0.5) * 2, seed: 70 + i });
    }
  };

  /**
   * markers: {at, kind:'hq'|'target'|'unit'|'alert'|'point'|'ship', label, sub, t,
   *           color, dx, dy (label offset px@1080), z (metres, floats the pin), side}
   */
  World.prototype.drawMarker = function (ctx, P, m, tl, i, ACC, rect) {
    const T = BR.T, u = BR.u;
    const a = prog(tl, m.t || 0, 0.45, 'out');
    if (a <= 0) return;
    const [x, y] = this.xy(m.at);
    const g = P.proj(x, y, 0);
    if (!g) return;
    const top = m.z ? P.proj(x, y, m.z) : g;
    if (!top) return;
    const kind = m.kind || 'point';
    const color = m.color || (kind === 'alert' ? T.alert : kind === 'unit' ? T.cool : ACC);
    const [sx, sy] = top;
    if (m.z) { BR.line(ctx, g[0], g[1], sx, sy, color, 0.6 * a, 1.2 * u); ctx.fillStyle = col(color, 0.7 * a); ctx.beginPath(); ctx.arc(g[0], g[1], 3 * u, 0, 7); ctx.fill(); }
    const lt = tl - (m.t || 0);
    // pulse
    const k = (lt % 1.8) / 1.8;
    ctx.strokeStyle = col(color, (1 - k) * 0.8 * a); ctx.lineWidth = 1.5 * u;
    ctx.beginPath(); ctx.arc(sx, sy, (8 + 34 * k) * u, 0, Math.PI * 2); ctx.stroke();
    const s = (kind === 'hq' || kind === 'target' ? 11 : 8) * u * (0.6 + 0.4 * ease('backOut', a));
    ctx.lineWidth = 2 * u; ctx.strokeStyle = col(color, a); ctx.fillStyle = col(color, a);
    ctx.beginPath();
    if (kind === 'hq') {
      ctx.rect(sx - s, sy - s, 2 * s, 2 * s); ctx.stroke();
      ctx.fillRect(sx - s * 0.4, sy - s * 0.4, s * 0.8, s * 0.8);
    } else if (kind === 'target') {
      ctx.moveTo(sx, sy - s * 1.3); ctx.lineTo(sx + s * 1.3, sy); ctx.lineTo(sx, sy + s * 1.3); ctx.lineTo(sx - s * 1.3, sy); ctx.closePath(); ctx.stroke();
      ctx.beginPath(); ctx.arc(sx, sy, 3 * u, 0, 7); ctx.fill();
      ctx.save(); ctx.translate(sx, sy); ctx.rotate(lt * 0.8);
      ctx.setLineDash([6 * u, 6 * u]); ctx.beginPath(); ctx.arc(0, 0, s * 2.4, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
    } else if (kind === 'unit') {
      ctx.moveTo(sx, sy - s * 1.2); ctx.lineTo(sx + s, sy + s * 0.8); ctx.lineTo(sx - s, sy + s * 0.8); ctx.closePath(); ctx.fill();
    } else if (kind === 'alert') {
      ctx.moveTo(sx, sy - s * 1.4); ctx.lineTo(sx + s * 1.3, sy + s); ctx.lineTo(sx - s * 1.3, sy + s); ctx.closePath(); ctx.stroke();
      txt(ctx, '!', sx, sy + s * 0.75, { size: s * 1.5, w: 900, color, align: 'center', alpha: a });
    } else if (kind === 'ship') {
      ctx.moveTo(sx - s * 1.4, sy); ctx.lineTo(sx - s * 0.6, sy - s * 0.7); ctx.lineTo(sx + s * 1.4, sy - s * 0.7);
      ctx.lineTo(sx + s * 0.9, sy + s * 0.5); ctx.lineTo(sx - s * 0.9, sy + s * 0.5); ctx.closePath(); ctx.fill();
    } else {
      ctx.arc(sx, sy, s * 0.6, 0, Math.PI * 2); ctx.fill();
    }
    if (!m.label) return;
    // leader + label
    const side = m.side || (sx > rect[0] + rect[2] * 0.72 ? -1 : 1);
    const dx = (m.dx == null ? 64 : m.dx) * u * side, dy = (m.dy == null ? -54 : m.dy) * u;
    const lx = sx + dx, ly = sy + dy;
    const la = prog(lt, 0.15, 0.4);
    const titleO = { size: (m.size || 21) * u, w: 700, color: T.ink };
    const subO = { size: 12.5 * u, fam: 'mono', w: 500, color, ls: 1.5 * u };
    const tw = Math.max(measure(ctx, m.label, titleO), m.sub ? measure(ctx, m.sub, subO) : 0) + 16 * u;
    const ex = side > 0 ? lx + tw : lx - tw;
    ctx.strokeStyle = col(color, 0.85 * la); ctx.lineWidth = 1.2 * u;
    ctx.beginPath(); ctx.moveTo(sx + side * s * 0.9, sy - s * 0.4); ctx.lineTo(lx, ly);
    ctx.lineTo(lerp(lx, ex, la), ly); ctx.stroke();
    const align = side > 0 ? 'left' : 'right';
    const tx = side > 0 ? lx + 6 * u : lx - 6 * u;
    // dark plate behind the title for legibility
    ctx.fillStyle = col(T.bg, 0.55 * la);
    ctx.fillRect(Math.min(tx, ex) - 4 * u, ly - titleO.size * 1.25, Math.abs(ex - tx) + 8 * u, titleO.size * 1.18);
    txt(ctx, m.label, tx, ly - 8 * u, { ...titleO, align, decode: prog(lt, 0.2, 0.7), seed: i + 11 });
    if (m.sub) txt(ctx, m.sub, tx, ly + 18 * u, { ...subO, align, decode: prog(lt, 0.35, 0.7), seed: i + 23 });
  };

  // cue times for markers etc. (used by shots for SFX)
  BR.worldCues = function (S) {
    const out = [];
    (S.markers || []).forEach((m) => out.push({ t: m.t || 0, k: 'blip' }));
    (S.rings || []).forEach((m) => out.push({ t: m.t || 0, k: 'blip' }));
    (S.routes || []).forEach((m) => out.push({ t: m.t || 0, k: 'blip' }));
    (S.arcs || []).forEach((m) => out.push({ t: m.t || 0, k: 'blip' }));
    (S.regions || []).forEach((m) => out.push({ t: (m && m.t) || 0, k: 'blip' }));
    return out;
  };
})();
