// 从 TrueType 字体里取出字形轮廓，供页面逐笔写出。
// skeleton 模式：把字形栅格化、细化成中心线骨架，再追踪成一条条“笔路”，页面按顺序用遮罩描出来。
function skeleton(polys, adv, asc, desc, upm) {
  const N = 132, s = N / upm, top = asc;
  const W = Math.ceil(adv * s) + 2, H = Math.ceil((asc - desc) * s) + 2;
  const img = new Uint8Array(W * H);
  // 非零环绕规则扫描线填充
  const edges = [];
  for (const p of polys) for (let i = 0; i < p.length; i++) {
    const a = p[i], b = p[(i + 1) % p.length];
    const ax = a.x * s + 1, ay = (a.y + top) * s + 1, bx = b.x * s + 1, by = (b.y + top) * s + 1;
    if (ay !== by) edges.push({ ax, ay, bx, by, d: by > ay ? 1 : -1 });
  }
  for (let r = 0; r < H; r++) {
    const yc = r + .5, xs = [];
    for (const e of edges) { const lo = Math.min(e.ay, e.by), hi = Math.max(e.ay, e.by); if (yc >= lo && yc < hi) xs.push([e.ax + (yc - e.ay) * (e.bx - e.ax) / (e.by - e.ay), e.d]); }
    xs.sort((p, q) => p[0] - q[0]);
    let w = 0;
    for (let i = 0; i < xs.length - 1; i++) { w += xs[i][1]; if (w !== 0) for (let c = Math.max(0, Math.ceil(xs[i][0] - .5)); c < Math.min(W, Math.ceil(xs[i + 1][0] - .5)); c++) img[r * W + c] = 1; }
  }
  // 倒角距离变换（估笔画粗细）
  const INF = 1e6, dist = new Float32Array(W * H);
  for (let i = 0; i < W * H; i++) dist[i] = img[i] ? INF : 0;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = y * W + x; if (!dist[i]) continue; let m = dist[i]; if (x) m = Math.min(m, dist[i - 1] + 3); if (y) { m = Math.min(m, dist[i - W] + 3); if (x) m = Math.min(m, dist[i - W - 1] + 4); if (x < W - 1) m = Math.min(m, dist[i - W + 1] + 4); } dist[i] = m; }
  for (let y = H - 1; y >= 0; y--) for (let x = W - 1; x >= 0; x--) { const i = y * W + x; if (!dist[i]) continue; let m = dist[i]; if (x < W - 1) m = Math.min(m, dist[i + 1] + 3); if (y < H - 1) { m = Math.min(m, dist[i + W] + 3); if (x < W - 1) m = Math.min(m, dist[i + W + 1] + 4); if (x) m = Math.min(m, dist[i + W - 1] + 4); } dist[i] = m; }
  // Zhang-Suen 细化
  const P = (x, y) => (x < 0 || y < 0 || x >= W || y >= H) ? 0 : img[y * W + x];
  for (let changed = true; changed;) {
    changed = false;
    for (let step = 0; step < 2; step++) {
      const del = [];
      for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
        if (!img[y * W + x]) continue;
        const n = [P(x, y - 1), P(x + 1, y - 1), P(x + 1, y), P(x + 1, y + 1), P(x, y + 1), P(x - 1, y + 1), P(x - 1, y), P(x - 1, y - 1)];
        const B = n.reduce((a, b) => a + b, 0); if (B < 2 || B > 6) continue;
        let A = 0; for (let k = 0; k < 8; k++) if (!n[k] && n[(k + 1) % 8]) A++;
        if (A !== 1) continue;
        if (step === 0 ? (n[0] * n[2] * n[4] || n[2] * n[4] * n[6]) : (n[0] * n[2] * n[6] || n[0] * n[4] * n[6])) continue;
        del.push(y * W + x);
      }
      for (const d of del) img[d] = 0; if (del.length) changed = true;
    }
  }
  // 骨架 → 折线（深度优先，路口处优先沿原方向继续）
  const on = i => img[i] === 1, seen = new Uint8Array(W * H);
  const nb = i => { const x = i % W, y = (i / W) | 0, r = []; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { if (!dx && !dy) continue; const X = x + dx, Y = y + dy; if (X >= 0 && Y >= 0 && X < W && Y < H && on(Y * W + X)) r.push(Y * W + X); } return r; };
  const key = i => ((i / W) | 0) + (i % W) * .45;
  const polys2 = [];
  const all = []; for (let i = 0; i < W * H; i++) if (on(i)) all.push(i);
  while (true) {
    const rest = all.filter(i => !seen[i]); if (!rest.length) break;
    const ends = rest.filter(i => nb(i).length === 1);
    const start = (ends.length ? ends : rest).reduce((m, i) => key(i) < key(m) ? i : m);
    const pending = [[start, null]];
    while (pending.length) {
      const [from, first] = pending.shift();
      if (first != null && seen[first]) continue;
      const line = [from]; let cur = from; seen[from] = 1;
      if (first != null) { line.push(first); seen[first] = 1; cur = first; }
      for (; ;) {
        const cand = nb(cur).filter(i => !seen[i]); if (!cand.length) break;
        let next = cand[0];
        if (line.length > 1) {
          const p = line[Math.max(0, line.length - 4)], dx0 = cur % W - p % W, dy0 = ((cur / W) | 0) - ((p / W) | 0);
          let best = -9; for (const c of cand) { const dx = c % W - cur % W, dy = ((c / W) | 0) - ((cur / W) | 0); const dot = (dx * dx0 + dy * dy0) / (Math.hypot(dx, dy) * (Math.hypot(dx0, dy0) || 1)); if (dot > best) { best = dot; next = c; } }
        }
        for (const c of cand) if (c !== next) pending.push([cur, c]);
        line.push(next); seen[next] = 1; cur = next;
      }
      if (line.length > 1) polys2.push(line);
    }
  }
  // 去掉细碎毛刺、简化、定方向、排顺序
  const rdp = (pts, eps) => {
    if (pts.length < 3) return pts;
    let md = 0, mi = 0; const [a, b] = [pts[0], pts[pts.length - 1]], L = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    for (let i = 1; i < pts.length - 1; i++) { const d = Math.abs((b.x - a.x) * (a.y - pts[i].y) - (a.x - pts[i].x) * (b.y - a.y)) / L; if (d > md) { md = d; mi = i; } }
    return md > eps ? [...rdp(pts.slice(0, mi + 1), eps).slice(0, -1), ...rdp(pts.slice(mi), eps)] : [a, b];
  };
  const out = [];
  for (const line of polys2) {
    if (line.length < 6) continue;
    let pts = line.map(i => ({ x: i % W, y: (i / W) | 0 }));
    const a = pts[0], b = pts[pts.length - 1], dx = b.x - a.x, dy = b.y - a.y;
    if (Math.abs(dx) > Math.abs(dy) * 1.2 ? dx < 0 : dy < 0) pts.reverse();
    const maxD = Math.max(...line.map(i => dist[i])) / 3;
    pts = rdp(pts, .9).map(q => ({ x: (q.x - 1 + .5) / s, y: (q.y - 1 + .5) / s - top }));
    let len = 0; for (let i = 1; i < pts.length; i++) len += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
    out.push({ p: 'M' + pts.map(q => `${Math.round(q.x)} ${Math.round(q.y)}`).join('L'), l: Math.round(len), w: Math.round((maxD * 2.5 + 3) / s), k: pts[0].y + pts[0].x * .45 });
  }
  out.sort((p, q) => p.k - q.k);
  return out.map(({ p, l, w }) => ({ p, l, w }));
}

export function extractGlyphs(buf, chars, mode) {
  const dv = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  const u16 = o => dv.getUint16(o), i16 = o => dv.getInt16(o), u32 = o => dv.getUint32(o), i8 = o => dv.getInt8(o), u8 = o => dv.getUint8(o);
  const T = {};
  for (let i = 0, n = u16(4); i < n; i++) { const o = 12 + i * 16; T[String.fromCharCode(u8(o), u8(o + 1), u8(o + 2), u8(o + 3))] = u32(o + 8); }
  const upm = u16(T.head + 18), locFmt = i16(T.head + 50), numGlyphs = u16(T.maxp + 4);
  const asc = i16(T.hhea + 4), desc = i16(T.hhea + 6), nHM = u16(T.hhea + 34);
  const adv = g => u16(T.hmtx + 4 * Math.min(g, nHM - 1));
  const loca = g => locFmt ? u32(T.loca + g * 4) : u16(T.loca + g * 2) * 2;
  // cmap
  let lookup = null;
  const cm = T.cmap, nSub = u16(cm + 2); const subs = [];
  for (let i = 0; i < nSub; i++) subs.push({ p: u16(cm + 4 + i * 8), e: u16(cm + 6 + i * 8), o: cm + u32(cm + 8 + i * 8) });
  const s12 = subs.find(s => u16(s.o) === 12), s4 = subs.find(s => u16(s.o) === 4);
  if (s12) {
    const n = u32(s12.o + 12);
    lookup = c => { for (let i = 0; i < n; i++) { const g = s12.o + 16 + i * 12, a = u32(g), b = u32(g + 4); if (c >= a && c <= b) return u32(g + 8) + c - a; } return 0; };
  } else if (s4) {
    const o = s4.o, segX2 = u16(o + 6), ends = o + 14, starts = ends + segX2 + 2, deltas = starts + segX2, ranges = deltas + segX2;
    lookup = c => {
      for (let i = 0; i < segX2 / 2; i++) {
        const end = u16(ends + i * 2); if (c > end) continue;
        const start = u16(starts + i * 2); if (c < start) return 0;
        const delta = i16(deltas + i * 2), ro = u16(ranges + i * 2);
        if (!ro) return (c + delta) & 0xffff;
        const g = u16(ranges + i * 2 + ro + 2 * (c - start)); return g ? (g + delta) & 0xffff : 0;
      }
      return 0;
    };
  }
  function contours(g, depth = 0) {
    if (g >= numGlyphs || depth > 4) return [];
    const a = loca(g), b = loca(g + 1); if (a === b) return [];
    const o = T.glyf + a, nc = i16(o);
    if (nc >= 0) {
      const ends = []; for (let i = 0; i < nc; i++) ends.push(u16(o + 10 + i * 2));
      const nPts = ends.length ? ends[nc - 1] + 1 : 0;
      let p = o + 10 + nc * 2; p += 2 + u16(p);
      const flags = [];
      while (flags.length < nPts) { const f = u8(p++); flags.push(f); if (f & 8) { let r = u8(p++); while (r--) flags.push(f); } }
      const xs = [], ys = []; let v = 0;
      for (const f of flags) { if (f & 2) { const d = u8(p++); v += (f & 16) ? d : -d; } else if (!(f & 16)) { v += i16(p); p += 2; } xs.push(v); }
      v = 0;
      for (const f of flags) { if (f & 4) { const d = u8(p++); v += (f & 32) ? d : -d; } else if (!(f & 32)) { v += i16(p); p += 2; } ys.push(v); }
      const out = []; let s = 0;
      for (const e of ends) { const c = []; for (let k = s; k <= e; k++) c.push({ x: xs[k], y: ys[k], on: !!(flags[k] & 1) }); out.push(c); s = e + 1; }
      return out;
    }
    // 复合字形
    let p = o + 10, out = [], more = true;
    while (more) {
      const fl = u16(p), gi = u16(p + 2); p += 4;
      let dx, dy; if (fl & 1) { dx = i16(p); dy = i16(p + 2); p += 4; } else { dx = i8(p); dy = i8(p + 1); p += 2; }
      let sx = 1, sy = 1;
      if (fl & 8) { sx = sy = i16(p) / 16384; p += 2; } else if (fl & 0x40) { sx = i16(p) / 16384; sy = i16(p + 2) / 16384; p += 4; } else if (fl & 0x80) { sx = i16(p) / 16384; sy = i16(p + 6) / 16384; p += 8; }
      for (const c of contours(gi, depth + 1)) out.push(c.map(q => ({ x: q.x * sx + ((fl & 2) ? dx : 0), y: q.y * sy + ((fl & 2) ? dy : 0), on: q.on })));
      more = !!(fl & 0x20);
    }
    return out;
  }
  const R = n => Math.round(n);
  function toPath(c) {
    const pts = c.map(q => ({ x: q.x, y: -q.y, on: q.on }));
    const n = pts.length; if (n < 2) return '';
    let si = pts.findIndex(q => q.on), start;
    if (si < 0) { start = { x: (pts[0].x + pts[n - 1].x) / 2, y: (pts[0].y + pts[n - 1].y) / 2 }; si = 0; } else { start = pts[si]; si = si + 1; }
    let d = `M${R(start.x)} ${R(start.y)}`, ctrl = null;
    for (let k = 0; k < n; k++) {
      const q = pts[(si + k) % n];
      if (q.on) { d += ctrl ? `Q${R(ctrl.x)} ${R(ctrl.y)} ${R(q.x)} ${R(q.y)}` : `L${R(q.x)} ${R(q.y)}`; ctrl = null; }
      else { if (ctrl) { const m = { x: (ctrl.x + q.x) / 2, y: (ctrl.y + q.y) / 2 }; d += `Q${R(ctrl.x)} ${R(ctrl.y)} ${R(m.x)} ${R(m.y)}`; } ctrl = q; }
    }
    if (ctrl) d += `Q${R(ctrl.x)} ${R(ctrl.y)} ${R(start.x)} ${R(start.y)}`;
    return d + 'Z';
  }
  function flatten(c) {
    const pts = c.map(q => ({ x: q.x, y: -q.y, on: q.on })), n = pts.length, out = [];
    let si = pts.findIndex(q => q.on), start;
    if (si < 0) { start = { x: (pts[0].x + pts[n - 1].x) / 2, y: (pts[0].y + pts[n - 1].y) / 2 }; si = 0; } else { start = pts[si]; si++; }
    out.push(start); let ctrl = null, last = start;
    const quad = (p0, c1, p1) => { for (let i = 1; i <= 6; i++) { const t = i / 6, u = 1 - t; out.push({ x: u * u * p0.x + 2 * u * t * c1.x + t * t * p1.x, y: u * u * p0.y + 2 * u * t * c1.y + t * t * p1.y }); } };
    for (let k = 0; k < n; k++) {
      const q = pts[(si + k) % n];
      if (q.on) { if (ctrl) quad(last, ctrl, q); else out.push(q); last = q; ctrl = null; }
      else { if (ctrl) { const m = { x: (ctrl.x + q.x) / 2, y: (ctrl.y + q.y) / 2 }; quad(last, ctrl, m); last = m; } ctrl = q; }
    }
    if (ctrl) quad(last, ctrl, start);
    return out;
  }
  const area = c => { let s = 0; for (let i = 0; i < c.length; i++) { const a = c[i], b = c[(i + 1) % c.length]; s += a.x * b.y - b.x * a.y; } return s / 2; };
  const bbox = c => { let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const q of c) { x0 = Math.min(x0, q.x); x1 = Math.max(x1, q.x); y0 = Math.min(y0, -q.y); y1 = Math.max(y1, -q.y); } return [x0, y0, x1, y1]; };

  const g = {};
  if (mode === 'skeleton') {
    for (const ch of new Set(chars)) {
      const gid = lookup ? lookup(ch.codePointAt(0)) : 0; if (!gid) continue;
      const cs = contours(gid).filter(c => c.length > 2); if (!cs.length) continue;
      const a = adv(gid);
      g[ch] = { a, d: cs.map(toPath).join(''), k: skeleton(cs.map(flatten), a, asc, desc, upm) };
    }
    return { upm, asc, desc: -Math.abs(desc), g };
  }
  for (const ch of new Set(chars)) {
    const gid = lookup ? lookup(ch.codePointAt(0)) : 0; if (!gid) continue;
    const cs = contours(gid).filter(c => c.length > 2).map(c => ({ c, a: area(c), b: bbox(c) }));
    if (!cs.length) continue;
    const big = cs.reduce((m, x) => Math.abs(x.a) > Math.abs(m.a) ? x : m, cs[0]);
    const outerSign = Math.sign(big.a);
    const outers = cs.filter(x => Math.sign(x.a) === outerSign).map(x => ({ ...x, holes: [] }));
    for (const h of cs.filter(x => Math.sign(x.a) !== outerSign)) {
      const cx = (h.b[0] + h.b[2]) / 2, cy = (h.b[1] + h.b[3]) / 2;
      let best = null;
      for (const o of outers) if (cx > o.b[0] && cx < o.b[2] && cy > o.b[1] && cy < o.b[3] && (!best || Math.abs(o.a) < Math.abs(best.a))) best = o;
      (best || big && outers[0]).holes.push(h);
    }
    // 近似笔顺：先上后下、先左后右
    outers.sort((p, q) => (p.b[1] + p.b[0] * .45) - (q.b[1] + q.b[0] * .45));
    const strokes = outers.map(o => {
      const [x0, y0, x1, y1] = o.b, w = x1 - x0, h = y1 - y0;
      let top = o.c[0]; for (const q of o.c) if (-q.y < -top.y) top = q;
      const dir = w > h * 1.6 ? 'h' : h > w * 1.6 ? 'v' : (top.x > x0 + w * .55 ? 'l' : 'r');
      return { d: toPath(o.c) + o.holes.map(x => toPath(x.c)).join(''), b: [R(x0), R(y0), R(w), R(h)], k: dir };
    });
    g[ch] = { a: adv(gid), s: strokes };
  }
  return { upm, asc, desc: -Math.abs(desc), g };
}
