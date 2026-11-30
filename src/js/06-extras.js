/* ===== 刮刮乐：门牌被金箔盖住，刮开时撒金粉 ===== */
(function scratch() {
  const box = $('#scratch'); if (!box) return;
  const cv = $('.sc-foil', box), ctx = cv.getContext('2d');
  const HINT = '刮开看门牌'; /*brush*/
  let W = 0, H = 0, dpr = 1, done = false, drawing = false, last = null, moves = 0;
  function paint() {
    const r = box.getBoundingClientRect(); if (!r.width) return;
    W = r.width; H = r.height; dpr = Math.min(2, window.devicePixelRatio || 1);
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.globalCompositeOperation = 'source-over';
    const g = ctx.createLinearGradient(0, 0, W, H);
    [['#8a5a17', 0], ['#e2b35a', .2], ['#fff0c0', .35], ['#d9a94f', .5], ['#a7741f', .68], ['#f0cf7f', .84], ['#b9852b', 1]].forEach(([c, o]) => g.addColorStop(o, c));
    ctx.fillStyle = g; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(0, 0, W, H, 10) : ctx.rect(0, 0, W, H); ctx.fill();
    for (let i = 0; i < W * H / 9; i++) { ctx.fillStyle = Math.random() < .5 ? 'rgba(255,248,220,.5)' : 'rgba(110,70,15,.28)'; ctx.fillRect(Math.random() * W, Math.random() * H, 1, 1); }
    ctx.strokeStyle = 'rgba(110,70,15,.45)'; ctx.lineWidth = 1; ctx.strokeRect(5.5, 5.5, W - 11, H - 11);
    const label = HINT.split('').join(' ');
    const fs = Math.min(H * .42, (W - 36) / (label.length * .62));
    ctx.fillStyle = 'rgba(90,52,8,.85)'; ctx.font = `${Math.round(fs)}px "WYB Brush", KaiTi, serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(label, W / 2, H / 2 + 1, W - 30);
  }
  function at(e) { const r = cv.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }
  function scrape(e) {
    const p = at(e);
    ctx.globalCompositeOperation = 'destination-out';
    ctx.lineWidth = Math.max(26, H * .55); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.beginPath(); ctx.moveTo((last || p).x, (last || p).y); ctx.lineTo(p.x + .1, p.y); ctx.stroke();
    last = p; moves++;
    if (moves % 3 === 0) FX.burst(e.clientX, e.clientY, { n: 3, pal: 'gold', power: 2.4, sparks: .9, up: .15 });
    if (moves % 10 === 0) check();
  }
  function check() {
    if (done || !cv.width) return;
    const d = ctx.getImageData(0, 0, cv.width, cv.height).data; let clear = 0, tot = 0;
    for (let i = 3; i < d.length; i += 4 * 23) { tot++; if (d[i] < 50) clear++; }
    if (clear / tot > .48) reveal();
  }
  function reveal() {
    if (done) return; done = true; box.classList.add('done');
    const r = box.getBoundingClientRect();
    FX.burst(r.left + r.width / 2, r.top + r.height / 2, { n: 46, pal: 'gold', power: 7, sparks: .6, flowers: 6 });
    Sound.chime();
  }
  cv.addEventListener('pointerdown', e => { if (done) return; drawing = true; last = null; try { cv.setPointerCapture(e.pointerId); } catch (_) { } Sound.unlock(); scrape(e); });
  cv.addEventListener('pointermove', e => { if (drawing) scrape(e); });
  const end = () => { if (!drawing) return; drawing = false; last = null; check(); };
  cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end);
  cv.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); reveal(); } });
  (document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve()).then(paint);
  let rw = innerWidth; addEventListener('resize', () => { if (!done && innerWidth !== rw) { rw = innerWidth; paint(); } });
})();

/* ===== 孔明灯许愿：灯升上夜空，留在楼宇四周，越放越多（只存本机） ===== */
(function lanterns() {
  const sky = $('#sky'), place = $('#place'), form = $('#wishForm'), input = $('#wishInput'), tower = $('#towerWrap');
  if (!sky || !form) return;
  const KEY = 'lanterns';
  let saved = Store.get(KEY, []);
  if (!Array.isArray(saved)) saved = [];
  function make(text, mine, x, y) {
    const el = document.createElement('div');
    el.className = 'sl' + (mine ? ' mine' : '');
    el.style.left = x.toFixed(2) + '%'; el.style.top = y.toFixed(2) + '%';
    el.style.setProperty('--s', (mine ? rand(.9, 1.1) : rand(.45, .75)).toFixed(2));
    el.style.setProperty('--fd', rand(5, 9).toFixed(1) + 's'); el.style.setProperty('--fdel', rand(-8, 0).toFixed(1) + 's');
    el.innerHTML = `<div class="sl-in"><i class="sl-body"></i>${text ? `<span class="sl-tip">${esc(text)}</span>` : ''}</div>`;
    sky.appendChild(el); return el;
  }
  // 夜空里本来就有几盏远灯
  for (let i = 0; i < 7; i++) make('', false, rand(4, 96), rand(2, 30));
  saved.forEach(s => make(s.t, true, s.x, s.y));
  function zone() {
    const pr = place.getBoundingClientRect(), tr = tower.getBoundingClientRect();
    const minY = 4, maxY = (tr.bottom - pr.top - 70) / pr.height * 100;
    return [minY, Math.max(minY + 5, maxY)];
  }
  form.addEventListener('submit', e => {
    e.preventDefault();
    const t = input.value.trim();
    if (!t) { toast('先写一句心愿吧'); input.focus(); return; }
    const [y0, y1] = zone();
    const x = rand(6, 94), y = rand(y0, y1);
    const el = make(t, true, x, y);
    el.classList.add('rising');
    const btn = form.querySelector('button').getBoundingClientRect(), r = el.getBoundingClientRect();
    const dx = btn.left + btn.width / 2 - (r.left + r.width / 2), dy = btn.top - (r.top + r.height / 2);
    if (el.animate && !REDUCED) {
      el.animate([{ transform: `translate(${dx}px, ${dy}px) scale(1.5)`, opacity: 0 }, { opacity: 1, offset: .08 }, { transform: 'translate(0, 0) scale(1)', opacity: 1 }],
        { duration: 6500, easing: 'cubic-bezier(.25,.6,.3,1)' }).onfinish = () => el.classList.remove('rising');
    } else el.classList.remove('rising');
    Sound.chime();
    FX.burst(btn.left + btn.width / 2, btn.top, { n: 16, pal: 'gold', power: 4, sparks: .8, up: .6 });
    saved.push({ t, x: +x.toFixed(2), y: +y.toFixed(2) });
    if (saved.length > 40) saved = saved.slice(-40);
    Store.set(KEY, saved);
    input.value = '';
    toast(`第 ${saved.length} 盏孔明灯升空了`);
  });
})();
