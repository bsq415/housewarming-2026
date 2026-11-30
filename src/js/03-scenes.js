/* ===== 纹样：祥云、桂花、瓦当 ===== */
function spiral(cx, cy, r0, r1, a0, turns, dir, n = 64) {
  let d = '';
  for (let i = 0; i <= n; i++) {
    const t = i / n, a = a0 + dir * t * turns * Math.PI * 2, r = r0 + (r1 - r0) * Math.pow(t, .9);
    d += (i ? ' L' : 'M') + (cx + r * Math.cos(a)).toFixed(1) + ' ' + (cy + r * Math.sin(a)).toFixed(1);
  }
  return d;
}
function cloudMarkup() {
  const paths = [
    spiral(62, 58, 36, 5, Math.PI, 1.3, 1),
    spiral(126, 44, 28, 4, 0, 1.2, -1),
    spiral(176, 64, 17, 3, Math.PI * .1, 1.05, 1, 48),
    'M26 58 C22 92 70 102 112 92 C142 86 160 94 188 80',
    'M62 22 C84 6 112 10 126 16',
    'M150 30 C166 32 178 42 182 48',
    'M112 92 C160 104 214 100 272 82',
    'M136 104 C180 114 230 110 292 94',
  ];
  return paths.map((d, i) => `<path pathLength="1" style="--d:${(i * .12).toFixed(2)}s" d="${d}"/>`).join('');
}
$$('[data-cloud]').forEach(s => { s.innerHTML = cloudMarkup(); s.classList.add('draw'); });

(function tileEnds() {
  const g = $('#tileEnds'); if (!g) return; let h = '';
  for (let x = 16; x <= 384; x += 14.2) {
    const k = (x - 200) / 192, y = 101.5 - 9 * k * k;
    h += `<circle cx="${x.toFixed(1)}" cy="${(y - 1).toFixed(1)}" r="3.6"/>`;
  }
  g.innerHTML = h;
})();

(function osmanthus() {
  const svg = $('#osmanthus'); if (!svg) return;
  let leaves = '', flowers = '', k = 0;
  const leaf = (x, y, a, L, Wd) => `<g class="lf" transform="translate(${x} ${y}) rotate(${a})"><path d="M0 0 C${L * .3} ${-Wd} ${L * .72} ${-Wd} ${L} 0 C${L * .72} ${Wd} ${L * .3} ${Wd} 0 0Z" fill="url(#lfG)"/><path d="M2 0 L${L - 4} 0" stroke="#3f5a26" stroke-width=".8" opacity=".6"/></g>`;
  const fl = (x, y, s) => {
    const d = (.9 + k++ * .045).toFixed(2); let p = '';
    for (let i = 0; i < 4; i++) p += `<ellipse cx="0" cy="${-s * .55}" rx="${s * .42}" ry="${s * .56}" transform="rotate(${i * 90 + 25})" fill="#f5b42f"/>`;
    return `<g transform="translate(${x} ${y})"><g class="fl" style="--d:${d}s">${p}<circle r="${s * .22}" fill="#d9771a"/></g></g>`;
  };
  [[118, 150, -40, 58, 13], [150, 118, -70, 52, 12], [92, 182, 20, 56, 13], [176, 92, -20, 50, 11], [62, 212, -20, 54, 12], [204, 64, -60, 46, 10], [140, 160, 30, 48, 11], [210, 78, 10, 40, 9]].forEach(a => leaves += leaf(...a));
  [[128, 140, 5], [136, 132, 4.4], [121, 131, 4.2], [160, 108, 5], [168, 101, 4.2], [154, 100, 4], [100, 170, 5], [92, 162, 4.2], [108, 162, 4], [186, 84, 4.6], [194, 78, 4], [180, 76, 3.8], [72, 200, 4.6], [80, 194, 4], [214, 58, 4.2], [143, 147, 4], [116, 152, 3.6], [196, 92, 3.6]].forEach(a => flowers += fl(...a));
  svg.innerHTML = `<defs><linearGradient id="lfG" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#4e6b2c"/><stop offset="1" stop-color="#8fae5a"/></linearGradient></defs>
    <path d="M-10 290 C40 250 70 210 100 175 S170 100 230 40" stroke="#5b3a1e" stroke-width="5" fill="none" stroke-linecap="round"/>
    <path d="M100 175 C120 168 140 172 160 160" stroke="#5b3a1e" stroke-width="2.6" fill="none" stroke-linecap="round"/>
    ${leaves}${flowers}`;
})();

/* ===== 揭示动画 ===== */
const revealIO = 'IntersectionObserver' in window ? new IntersectionObserver(es => {
  es.forEach(e => { if (e.isIntersecting) { revealIO.unobserve(e.target); onReveal(e.target); } });
}, { rootMargin: '0px 0px -8% 0px', threshold: .12 }) : null;
const pendingRv = new Set();
/* 兜底：有的内置浏览器 IntersectionObserver 不可靠，滚动时再按位置检查一遍 */
function revealScan() {
  if (!pendingRv.size) return;
  const vh = innerHeight;
  pendingRv.forEach(el => { const r = el.getBoundingClientRect(); if (r.top < vh * .92 && r.bottom > 0) { revealIO && revealIO.unobserve(el); onReveal(el); } });
}
function onReveal(el) {
  if (!pendingRv.delete(el) && el.classList.contains('in')) return;
  el.classList.add('in');
  const d = parseFloat(getComputedStyle(el).getPropertyValue('--d')) || 0;
  setTimeout(() => el.classList.add('inked'), (d + 1.6) * 1000);
  if (el.matches('.ch-head')) { Ink.bloom(el); Writer.start(el.querySelector('[data-write]'), .3); }
  else if (el.hasAttribute('data-write')) Writer.start(el, .2);
}
function armReveal() {
  $$('.rv').forEach(el => { if (el.closest('.hero')) return; pendingRv.add(el); revealIO ? revealIO.observe(el) : onReveal(el); });
}

/* ===== 门 ===== */
const Gate = (() => {
  const gate = $('#gate');
  let opened = false;
  function layout() {
    const vw = innerWidth, vh = innerHeight;
    const hh = Math.min(vh, vw / .6, 1000), hw = hh * .6;
    gate.style.setProperty('--hw', hw + 'px'); gate.style.setProperty('--hh', hh + 'px');
    gate.classList.toggle('tight', vh - hh < 120);
  }
  layout(); addEventListener('resize', layout);
  function open() {
    if (opened) return; opened = true;
    Motion.request();
    Sound.unlock();
    Sound.knock();
    gate.classList.add('knock');
    setTimeout(() => {
      gate.classList.add('open');
      if (Sound.on) Sound.startMusic(0);
      const r = $('#doors').getBoundingClientRect();
      const viaGL = GLDoor.play(r);
      FX.burst(r.left + r.width / 2, r.top + r.height * .55, viaGL ? { n: 18, pal: 'gold', power: 6, sparks: .3, flowers: 8 } : { n: 60, pal: 'gold', power: 8, sparks: .5, flowers: 10 });
    }, 640);
    setTimeout(() => {
      gate.classList.add('through');
      document.body.classList.remove('locked');
      $('.hero').classList.add('entered');
      Writer.start($('.title'), .25);
      $('#musicBtn').classList.add('show');
      $('#rail').classList.add('show');
      syncMusicBtn();
    }, 1900);
    setTimeout(() => gate.classList.add('gone'), 3100);
  }
  gate.addEventListener('click', open);
  gate.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(); } });
  let sy = null;
  gate.addEventListener('touchstart', e => { sy = e.touches[0].clientY; }, { passive: true });
  gate.addEventListener('touchmove', e => { if (sy != null && sy - e.touches[0].clientY > 50) { sy = null; open(); } }, { passive: true });
  return { open, get opened() { return opened; } };
})();

/* ===== 音乐按钮 ===== */
function syncMusicBtn() {
  const b = $('#musicBtn'); const on = Sound.on;
  b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on));
  b.setAttribute('aria-label', on ? '关闭背景音乐' : '打开背景音乐');
}
$('#musicBtn').addEventListener('click', () => {
  Sound.unlock(); Sound.setOn(!Sound.on); syncMusicBtn();
  toast(Sound.on ? '古筝声起' : '已静音');
});

/* ===== 家书：逐列书写，然后盖章 ===== */
(function letter() {
  const sec = $('#letter'); const paper = $('.paper', sec);
  if (!('IntersectionObserver' in window)) { sec.classList.add('writing', 'sealed'); return; }
  const io = new IntersectionObserver(es => {
    if (!es[0].isIntersecting) return;
    io.disconnect();
    sec.classList.add('writing');
    const n = $$('#letterCols p').length;
    setTimeout(() => { sec.classList.add('sealed'); setTimeout(() => { Sound.stamp(); const r = $('#seal').getBoundingClientRect(); FX.burst(r.left + r.width / 2, r.top + r.height / 2, { n: 14, pal: 'red', power: 4, up: .3 }); }, 380); }, REDUCED ? 0 : n * 320 + 1000);
  }, { threshold: .35 });
  io.observe(paper);
})();
