/* ===== 书法逐笔写出：沿字形骨架的“笔路”依次描出遮罩，像毛笔一笔笔写 ===== */
const Writer = (() => {
  if (!GLYPHS) return { start() { } };
  const UPM = GLYPHS.upm, ASC = GLYPHS.asc, H = GLYPHS.asc - GLYPHS.desc;
  const jobs = new Map(); let uid = 0, raf = 0;
  function prepare(el) {
    const text = el.textContent.replace(/\s+/g, ''), chars = [...text];
    if (!chars.length || chars.some(c => !GLYPHS.g[c] || !GLYPHS.g[c].k)) return;
    const gold = el.hasAttribute('data-gold');
    const layer = d => gold ? `<path d="${d}" fill="url(#wGold)"/><path d="${d}" fill="url(#wFoilP)"/>` : `<path d="${d}" fill="currentColor"/>`;
    const list = [], ids = [];
    let html = '';
    chars.forEach((c, ci) => {
      const g = GLYPHS.g[c], id = 'wm' + (uid++);
      let ms = '';
      g.k.forEach((s, si) => {
        ms += `<path d="${s.p}" fill="none" stroke="#fff" stroke-width="${s.w}" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="${s.l} ${s.l + s.w * 2}" stroke-dashoffset="${s.l + s.w}"/>`;
        list.push({ ci, si, s });
      });
      html += `<svg class="wch" viewBox="0 ${-ASC} ${g.a} ${H}" style="width:${(g.a / UPM).toFixed(3)}em;height:${(H / UPM).toFixed(3)}em" aria-hidden="true">` +
        `<defs><mask id="${id}" maskUnits="userSpaceOnUse" x="-200" y="${-ASC - 200}" width="${g.a + 400}" height="${H + 400}">${ms}</mask></defs>` +
        `<g class="w-ink" mask="url(#${id})">${layer(g.d)}</g><g class="w-fin">${layer(g.d)}</g></svg>`;
      ids.push(id);
    });
    el.setAttribute('aria-label', text);
    el.innerHTML = html;
    const svgs = $$('.wch', el);
    list.forEach(x => { x.el = svgs[x.ci].querySelectorAll('mask path')[x.si]; });
    // 每个字内部按笔路长度分配时间，整体压进 perChar 秒；字与字略有交叠
    const perChar = parseFloat(el.dataset.speed || '.7');
    chars.forEach((_, ci) => {
      const arr = list.filter(x => x.ci === ci);
      const nat = arr.map(x => .06 + x.s.l / UPM * .55);
      const sum = nat.reduce((a, b) => a + b, 0) + arr.length * .015;
      const k = Math.min(1.25, perChar / sum);
      let t = ci * perChar * .88;
      arr.forEach((x, i) => { x.t0 = t; x.du = nat[i] * k; t += (nat[i] + .015) * k; });
    });
    jobs.set(el, { list, svgs, start: null, done: false });
    el.classList.add('w-ready');
  }
  function finish(j, el) {
    j.done = true;
    el.classList.add('w-done');
    setTimeout(() => j.svgs.forEach(s => { s.querySelector('.w-ink').remove(); const d = s.querySelector('defs'); d && d.remove(); }), 700);
  }
  function frame(now) {
    raf = 0; let active = false;
    jobs.forEach((j, el) => {
      if (j.start == null || j.done) return;
      const t = (now - j.start) / 1000; let all = true;
      for (const x of j.list) {
        if (x.fin) continue;
        const p = clamp((t - x.t0) / x.du, 0, 1);
        if (p > 0) { const e = p < .5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2; x.el.setAttribute('stroke-dashoffset', ((x.s.l + x.s.w) * (1 - e)).toFixed(1)); }
        if (p >= 1) x.fin = true; else all = false;
      }
      if (all) finish(j, el); else active = true;
    });
    if (active) raf = requestAnimationFrame(frame);
  }
  $$('[data-write]').forEach(prepare);
  return {
    start(el, delay = 0) {
      const j = el && jobs.get(el); if (!j || j.start != null) return;
      if (REDUCED) { j.start = 0; finish(j, el); return; }
      j.start = performance.now() + delay * 1000;
      if (!raf) raf = requestAnimationFrame(frame);
    },
  };
})();

/* ===== 水墨晕染：标题出现时，一滴墨落在宣纸上，慢慢化开成一片淡墨 ===== */
const Ink = (() => {
  function shape(ctx, cx, cy, rx, ry, k, seed) {
    const h = [[3, .07], [5, .05], [8, .035], [13, .022], [21, .012]].map(([f, a], i) => [f, a, seed * (i + 1) * 1.7]);
    ctx.beginPath();
    for (let i = 0; i <= 120; i++) {
      const th = i / 120 * Math.PI * 2;
      let r = 1; for (const [f, a, ph] of h) r += a * Math.sin(f * th + ph);
      const x = cx + Math.cos(th) * rx * r * k, y = cy + Math.sin(th) * ry * r * k;
      i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
    }
    ctx.closePath();
  }
  function bloom(head) {
    if (REDUCED || head._ink) return; head._ink = true;
    const cv = document.createElement('canvas'); cv.className = 'ink-bloom'; cv.setAttribute('aria-hidden', 'true');
    head.prepend(cv);
    const W = cv.clientWidth, H = cv.clientHeight; if (!W || !H) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    const ctx = cv.getContext('2d'); ctx.scale(dpr, dpr);
    const sec = head.closest('section');
    const rgb = sec && sec.classList.contains('place') ? '214,168,79' : sec && sec.classList.contains('cheer') ? '40,0,6' : '52,30,20';
    const m = sec && sec.classList.contains('cheer') ? 1.7 : sec && sec.classList.contains('place') ? 1.2 : 1;
    const cx = W / 2, cy = H * .58, rx = Math.min(W * .4, 190), ry = Math.min(H * .34, 74);
    const layers = [
      { s: 0, rx: rx, ry: ry, a: .055, seed: rand(0, 9), rim: .09 },
      { s: .1, rx: rx * .72, ry: ry * .8, a: .05, seed: rand(0, 9), rim: 0 },
      { s: .18, rx: rx * .42, ry: ry * .55, a: .06, seed: rand(0, 9), rim: 0 },
    ];
    const drops = Array.from({ length: 4 }, () => { const a = rand(0, 6.28), d = rand(1.05, 1.3); return { x: cx + Math.cos(a) * rx * d, y: cy + Math.sin(a) * ry * d, r: rand(1.2, 3), s: rand(.35, .7) }; });
    const t0 = performance.now(), DUR = 2200;
    (function f(now) {
      const t = clamp((now - t0) / DUR, 0, 1);
      ctx.clearRect(0, 0, W, H);
      // 落墨：开始时中心一滴浓墨，随后淡开
      const drop = 1 - clamp(t / .35, 0, 1);
      if (drop > 0) { ctx.fillStyle = `rgba(${rgb},${(.55 * drop * m).toFixed(3)})`; ctx.beginPath(); ctx.arc(cx, cy, 4 + 22 * (1 - drop), 0, 6.29); ctx.fill(); }
      for (const L of layers) {
        const p = clamp((t - L.s) / (1 - L.s), 0, 1); if (!p) continue;
        const e = 1 - Math.pow(1 - p, 3), k = .12 + .88 * e;
        const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.max(L.rx, L.ry) * k);
        g.addColorStop(0, `rgba(${rgb},${(L.a * 1.4 * m).toFixed(3)})`); g.addColorStop(.7, `rgba(${rgb},${(L.a * m).toFixed(3)})`); g.addColorStop(1, `rgba(${rgb},${(L.a * .7 * m).toFixed(3)})`);
        shape(ctx, cx, cy, L.rx, L.ry, k, L.seed); ctx.fillStyle = g; ctx.fill();
        if (L.rim) { ctx.strokeStyle = `rgba(${rgb},${(L.rim * e * m).toFixed(3)})`; ctx.lineWidth = 1.2; ctx.stroke(); }
      }
      for (const d of drops) { const p = clamp((t - d.s) / .3, 0, 1); if (!p) continue; ctx.fillStyle = `rgba(${rgb},${(.22 * p * m).toFixed(3)})`; ctx.beginPath(); ctx.arc(d.x, d.y, d.r * p, 0, 6.29); ctx.fill(); }
      if (t < 1) requestAnimationFrame(f);
    })(t0);
  }
  return { bloom };
})();
