/* ===== 画布特效：飘落的桂花 + 金箔彩纸 ===== */
const FX = (() => {
  const cv = $('#fx'); const cx = cv.getContext('2d');
  let W = 0, H = 0, DPR = 1, running = false, last = 0;
  const petals = [], bits = [];
  let wind = 0, windT = 0;
  const ptr = { x: -999, y: -999, vx: 0, vy: 0, t: 0 };
  const sprites = [];

  function flower(size, hue) {
    const c = document.createElement('canvas'); const s = Math.ceil(size * 2.4);
    c.width = c.height = s; const g = c.getContext('2d'); g.translate(s / 2, s / 2);
    for (let i = 0; i < 4; i++) {
      g.save(); g.rotate(i * Math.PI / 2 + .3);
      const gr = g.createRadialGradient(0, -size * .5, 0, 0, -size * .5, size * .7);
      gr.addColorStop(0, `hsl(${hue + 8},96%,74%)`); gr.addColorStop(1, `hsl(${hue},92%,52%)`);
      g.fillStyle = gr; g.beginPath(); g.ellipse(0, -size * .52, size * .42, size * .56, 0, 0, Math.PI * 2); g.fill(); g.restore();
    }
    g.fillStyle = `hsl(${hue - 12},90%,40%)`; g.beginPath(); g.arc(0, 0, size * .2, 0, Math.PI * 2); g.fill();
    return c;
  }
  function buildSprites() { sprites.length = 0; [5, 7, 9].forEach(sz => [38, 33, 44].forEach(h => sprites.push({ c: flower(sz, h), s: sz }))); }

  function resize() {
    DPR = Math.min(2, window.devicePixelRatio || 1);
    W = innerWidth; H = innerHeight;
    cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR);
    cx.setTransform(DPR, 0, 0, DPR, 0, 0);
  }
  function target() { return REDUCED ? 0 : (W < 700 ? 16 : 28); }
  function newPetal(top) {
    const sp = pick(sprites); const z = rand(.55, 1.1);
    return { x: rand(-20, W + 20), y: top ? rand(-60, -10) : rand(0, H), z, sp, vy: rand(18, 34) * z, sway: rand(0, 6.28), sw: rand(.6, 1.4), rot: rand(0, 6.28), vr: rand(-1.2, 1.2), flip: rand(0, 6.28), vf: rand(1.5, 3.5), vx: 0 };
  }
  function seed() { petals.length = 0; for (let i = 0; i < target(); i++) petals.push(newPetal(false)); }

  /* 爆开：金箔 / 红纸 / 花瓣 */
  const PAL = { gold: ['#f6d27a', '#e9b44c', '#fff1c4', '#c98d2e'], red: ['#e3262d', '#c3141c', '#ff5a4a', '#f6d27a'], mix: ['#f6d27a', '#e3262d', '#fff1c4', '#c3141c', '#e9b44c'] };
  function burst(x, y, opt = {}) {
    const n = REDUCED ? Math.min(12, opt.n || 40) : (opt.n || 40);
    const pal = PAL[opt.pal || 'mix'], power = opt.power || 9, up = opt.up == null ? 1 : opt.up;
    for (let i = 0; i < n; i++) {
      const a = opt.spread ? rand(-Math.PI / 2 - opt.spread, -Math.PI / 2 + opt.spread) : rand(0, Math.PI * 2);
      const sp = rand(.35, 1) * power * 60;
      bits.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - up * 120, w: rand(4, 9), h: rand(6, 13), c: pick(pal), rot: rand(0, 6.28), vr: rand(-10, 10), flip: rand(0, 6.28), vf: rand(6, 14), life: rand(2.2, 3.6), t: 0, spark: Math.random() < (opt.sparks || .2) });
    }
    if (opt.flowers) for (let i = 0; i < opt.flowers; i++) { const p = newPetal(false); p.x = x + rand(-10, 10); p.y = y + rand(-10, 10); p.vx = rand(-140, 140); p.vy = rand(-160, -40); p.burst = true; petals.push(p); }
    wake();
  }
  function rain(n = 80, pal = 'mix') {
    for (let i = 0; i < n; i++) bits.push({ x: rand(0, W), y: rand(-H * .6, -10), vx: rand(-30, 30), vy: rand(40, 160), w: rand(5, 10), h: rand(7, 14), c: pick(PAL[pal]), rot: rand(0, 6.28), vr: rand(-8, 8), flip: rand(0, 6.28), vf: rand(5, 12), life: 6, t: 0, spark: false, slow: true });
    wake();
  }

  function frame(now) {
    if (!running) return;
    const dt = Math.min(.05, (now - last) / 1000 || .016); last = now;
    cx.clearRect(0, 0, W, H);
    windT += dt; wind = lerp(wind, Math.sin(windT * .25) * 14 + (FX.tilt || 0) * 40, .02);
    // petals
    const want = target();
    for (let i = petals.length - 1; i >= 0; i--) {
      const p = petals[i];
      p.sway += dt * p.sw;
      if (p.burst) { p.vy += 260 * dt; p.vx *= (1 - 1.6 * dt); if (p.vy > p.z * 30) p.burst = false; }
      else { p.vy = lerp(p.vy, rand(18, 34) * p.z, .01); p.vx = lerp(p.vx, 0, .02); }
      // pointer wind
      const dx = p.x - ptr.x, dy = p.y - ptr.y, d2 = dx * dx + dy * dy;
      if (d2 < 110 * 110 && now - ptr.t < 120) { const f = 1 - Math.sqrt(d2) / 110; p.vx += ptr.vx * f * .08; p.vy += ptr.vy * f * .05; p.vr += f * .4; }
      p.x += (p.vx + wind * p.z + Math.sin(p.sway) * 16 * p.z) * dt;
      p.y += p.vy * dt;
      p.rot += p.vr * dt; p.flip += p.vf * dt;
      if (p.y > H + 30 || p.x < -60 || p.x > W + 60) {
        if (petals.length > want) { petals.splice(i, 1); continue; }
        Object.assign(p, newPetal(true));
      }
      const s = p.sp.s * p.z * 1.2, sy = Math.cos(p.flip);
      cx.save(); cx.globalAlpha = .55 + p.z * .4; cx.translate(p.x, p.y); cx.rotate(p.rot); cx.scale(1, Math.abs(sy) < .15 ? .15 : sy);
      cx.drawImage(p.sp.c, -s * 1.2, -s * 1.2, s * 2.4, s * 2.4); cx.restore();
    }
    while (petals.length < want) petals.push(newPetal(true));
    // bits
    for (let i = bits.length - 1; i >= 0; i--) {
      const b = bits[i]; b.t += dt;
      if (b.t > b.life || b.y > H + 40) { bits.splice(i, 1); continue; }
      if (b.slow) { b.vy = lerp(b.vy, 90, .02); b.vx += Math.sin(b.t * 3 + b.rot) * 4; }
      else { b.vy += 520 * dt; b.vx *= (1 - 1.9 * dt); b.vy *= (1 - .9 * dt); }
      b.x += (b.vx + wind * .4) * dt; b.y += b.vy * dt; b.rot += b.vr * dt; b.flip += b.vf * dt;
      const a = Math.min(1, (b.life - b.t) * 1.5);
      cx.save(); cx.globalAlpha = a; cx.translate(b.x, b.y);
      if (b.spark) { cx.fillStyle = b.c; cx.shadowColor = '#ffd77a'; cx.shadowBlur = 8; cx.beginPath(); cx.arc(0, 0, b.w * .32, 0, 6.28); cx.fill(); }
      else { cx.rotate(b.rot); cx.scale(1, Math.cos(b.flip)); cx.fillStyle = b.c; cx.fillRect(-b.w / 2, -b.h / 2, b.w, b.h); }
      cx.restore();
    }
    requestAnimationFrame(frame);
  }
  function wake() { if (!running && !document.hidden) { running = true; last = performance.now(); requestAnimationFrame(frame); } }
  function sleep() { running = false; }

  buildSprites(); resize(); seed();
  addEventListener('resize', () => { resize(); });
  document.addEventListener('visibilitychange', () => document.hidden ? sleep() : wake());
  addEventListener('pointermove', e => {
    const now = performance.now(), dtp = Math.max(8, now - ptr.t);
    ptr.vx = (e.clientX - ptr.x) / dtp * 16; ptr.vy = (e.clientY - ptr.y) / dtp * 16;
    if (Math.abs(ptr.vx) > 400) ptr.vx = 0; if (Math.abs(ptr.vy) > 400) ptr.vy = 0;
    ptr.x = e.clientX; ptr.y = e.clientY; ptr.t = now;
  }, { passive: true });
  return { burst, rain, wake, tilt: 0 };
})();
