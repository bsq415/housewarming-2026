/* ===== 壹 · 手撕日历 ===== */
(function calendar() {
  const stack = $('#calStack'), cal = $('#calendar'), tip = $('#calTip'), skip = $('#calSkip');
  const WEEK = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六'];
  const ev = Date.UTC(INFO.ey, INFO.em - 1, INFO.ed);
  const today = chinaToday();
  const first = today >= ev ? ev : Math.max(today, ev - 13 * 864e5);
  const days = [];
  for (let t = first; t <= ev; t += 864e5) days.push(t);
  const html = days.slice().reverse().map((t, i) => {
    const d = new Date(t), isEv = t === ev, dow = d.getUTCDay();
    const idx = Math.round((t - first) / 864e5);
    const bless = isEv ? '乔迁之喜' : BLESS[idx % BLESS.length];
    return `<div class="page${isEv ? ' event' : ''}${dow === 0 ? ' sun' : ''}" data-t="${t}">
      <div class="pg-top"><span>${d.getUTCFullYear()}年${d.getUTCMonth() + 1}月</span><span>丙午年</span></div>
      <div class="pg-num">${d.getUTCDate()}</div>
      <div class="pg-week">${WEEK[dow]}</div>
      ${isEv ? `<div class="pg-lunar">农历${lunarOf(t)}</div>` : ''}
      <div class="pg-bless brush">${bless}</div>
      ${isEv ? '<div class="pg-stamp brush">汪府家宴</div>' : ''}
    </div>`;
  }).join('');
  stack.innerHTML = html;
  let pages = $$('.page', stack);
  const left = () => pages.length - 1;
  function setTop() {
    pages.forEach((p, i) => p.classList.toggle('top', i === pages.length - 1));
    if (left() > 0) tip.textContent = `点一下日历撕掉一页 · 离乔迁还有 ${left()} 页`;
  }
  function reached(quiet) {
    cal.classList.add('reached');
    skip.hidden = true;
    tip.textContent = today > ev ? '乔迁宴已圆满，感谢每一位到场的亲友' : (today === ev ? '就是今天！恭候光临' : '就是这一天 · 恭候光临');
    if (!quiet) {
      setTimeout(() => { Sound.stamp(); Sound.chime(); const r = cal.getBoundingClientRect(); FX.burst(r.left + r.width / 2, r.top + r.height * .45, { n: 70, pal: 'mix', power: 9, sparks: .35, flowers: 8 }); }, 300);
    }
  }
  function tear(p, dir = 1, quiet = false) {
    if (!p || p.classList.contains('event') || p._gone) return;
    p._gone = true; pages = pages.filter(x => x !== p);
    cal.classList.add('torn');
    if (!quiet) Sound.tear();
    const tx = dir * rand(60, 140), rz = dir * rand(14, 32);
    const anim = p.animate ? p.animate([
      { transform: p.style.transform || 'none', opacity: 1 },
      { transform: `translate(${dir * 18}px, 26px) rotate(${dir * 8}deg)`, opacity: 1, offset: .22 },
      { transform: `translate(${tx}px, ${innerHeight * .9}px) rotate(${rz * 2}deg)`, opacity: 0 },
    ], { duration: quiet ? 420 : 1100, easing: 'cubic-bezier(.45,0,.75,.4)', fill: 'forwards' }) : null;
    const done = () => p.remove();
    anim ? (anim.onfinish = done) : setTimeout(done, 50);
    setTop();
    if (left() === 0) reached(quiet);
  }
  setTop();
  if (left() === 0) reached(true);
  // 点击 / 拖拽
  let drag = null;
  stack.addEventListener('pointerdown', e => {
    const p = pages[pages.length - 1]; if (!p || p.classList.contains('event') || !p.contains(e.target)) return;
    drag = { p, x: e.clientX, y: e.clientY, dx: 0, dy: 0, id: e.pointerId, mouse: e.pointerType === 'mouse' };
    if (drag.mouse) p.setPointerCapture(e.pointerId);
  });
  stack.addEventListener('pointermove', e => {
    if (!drag || e.pointerId !== drag.id || !drag.mouse) return;
    drag.dx = e.clientX - drag.x; drag.dy = e.clientY - drag.y;
    const dy = Math.max(0, drag.dy);
    drag.p.style.transform = `translate(${drag.dx * .25}px, ${dy * .35}px) rotate(${drag.dx * .05}deg)`;
  });
  const end = e => {
    if (!drag || e.pointerId !== drag.id) return;
    const d = drag; drag = null;
    const moved = Math.hypot(e.clientX - d.x, e.clientY - d.y);
    if (moved < 10 || (d.mouse && (d.dy > 40 || Math.abs(d.dx) > 60))) tear(d.p, (d.dx || rand(-1, 1)) >= 0 ? 1 : -1);
    else d.p.style.transform = '';
  };
  stack.addEventListener('pointerup', end);
  stack.addEventListener('pointercancel', e => { if (drag && e.pointerId === drag.id) { drag.p.style.transform = ''; drag = null; } });
  skip.addEventListener('click', () => {
    const list = pages.filter(p => !p.classList.contains('event')).reverse();
    list.forEach((p, i) => setTimeout(() => tear(p, i % 2 ? -1 : 1, i < list.length - 1), i * 90));
  });
})();

/* ===== 倒计时 ===== */
(function countdown() {
  const el = { d: $('#cdD'), h: $('#cdH'), m: $('#cdM'), s: $('#cdS') }, cap = $('#cdCap');
  const pad = n => String(n).padStart(2, '0');
  function tick() {
    let ms = INFO.start - Date.now();
    if (ms <= 0) {
      const after = -ms;
      el.d.textContent = el.h.textContent = el.m.textContent = el.s.textContent = '00';
      cap.textContent = after < 4 * 3600e3 ? '乔迁宴进行中，快来入席' : '乔迁宴已圆满，喜气长留';
      return;
    }
    const s = Math.floor(ms / 1000);
    el.d.textContent = pad(Math.floor(s / 86400)); el.h.textContent = pad(Math.floor(s / 3600) % 24);
    el.m.textContent = pad(Math.floor(s / 60) % 60); el.s.textContent = pad(s % 60);
  }
  tick(); setInterval(tick, 1000);
})();

/* ===== 贰 · 十二时辰盘 ===== */
const Dial = (() => {
  const svg = $('#dial'), wrap = $('#dialWrap');
  const BR = '子丑寅卯辰巳午未申酉戌亥'; /*brush*/
  const HRS = ['23–1', '1–3', '3–5', '5–7', '7–9', '9–11', '11–13', '13–15', '15–17', '17–19', '19–21', '21–23'];
  let h = '<g class="dial-rot" id="dialRot">';
  h += '<circle r="196" fill="#fff8e6" stroke="#94641d" stroke-width="1.5"/>';
  h += '<circle r="188" fill="none" stroke="#d6a84f" stroke-width="1"/>';
  // 午 扇区高亮
  const arc = (r1, r2, a1, a2) => { const p = (r, a) => `${(r * Math.sin(a)).toFixed(2)} ${(-r * Math.cos(a)).toFixed(2)}`; return `M${p(r2, a1)} A${r2} ${r2} 0 0 1 ${p(r2, a2)} L${p(r1, a2)} A${r1} ${r1} 0 0 0 ${p(r1, a1)}Z`; };
  h += `<path d="${arc(70, 186, Math.PI - Math.PI / 12, Math.PI + Math.PI / 12)}" fill="#f6dfa6" opacity=".9"/>`;
  for (let k = 0; k < 96; k++) {
    const a = (15 + k * 3.75) * Math.PI / 180, major = k % 8 === 0, r1 = major ? 150 : 172, r2 = 186;
    h += `<line x1="${(r1 * Math.sin(a)).toFixed(1)}" y1="${(-r1 * Math.cos(a)).toFixed(1)}" x2="${(r2 * Math.sin(a)).toFixed(1)}" y2="${(-r2 * Math.cos(a)).toFixed(1)}" stroke="${major ? '#94641d' : '#c9a56a'}" stroke-width="${major ? 1.4 : .8}"/>`;
  }
  h += '<circle r="150" fill="none" stroke="#c9a56a" stroke-width=".8"/><circle r="104" fill="none" stroke="#c9a56a" stroke-width=".8"/><circle r="70" fill="none" stroke="#94641d" stroke-width="1"/>';
  for (let i = 0; i < 12; i++) {
    const a = i * 30;
    h += `<g transform="rotate(${a})"><text class="br${i === 6 ? ' wu' : ''}" y="-116" text-anchor="middle" dominant-baseline="central">${BR[i]}</text><text class="hr" y="-86" text-anchor="middle" dominant-baseline="central">${HRS[i]}</text></g>`;
  }
  h += '</g>';
  svg.innerHTML = h;
  const rotG = $('#dialRot');
  let rot = 0, vel = 0, mode = 'scroll', dragging = false, lastA = 0, lastT = 0, raf = 0;
  const TARGET = () => 180 + Math.round((rot - 180) / 360) * 360;
  const draw = () => rotG.setAttribute('transform', `rotate(${rot.toFixed(2)})`);
  function fromScroll() {
    if (mode !== 'scroll') return;
    const r = wrap.getBoundingClientRect();
    const p = clamp((innerHeight - r.top) / (innerHeight * .85), 0, 1);
    rot = 180 * easeOut(p) - 120 * (1 - p);
    if (p >= 1) mode = 'spring';
    draw();
  }
  function spring() {
    raf = 0; if (dragging || mode !== 'spring') return;
    const t = TARGET(); vel += (t - rot) * .06; vel *= .82; rot += vel;
    if (Math.abs(t - rot) < .05 && Math.abs(vel) < .05) { rot = t; draw(); return; }
    draw(); raf = requestAnimationFrame(spring);
  }
  const angle = e => { const r = wrap.getBoundingClientRect(); return Math.atan2(e.clientY - (r.top + r.height / 2), e.clientX - (r.left + r.width / 2)) * 180 / Math.PI; };
  let startPt = null;
  wrap.addEventListener('pointerdown', e => {
    startPt = { x: e.clientX, y: e.clientY, id: e.pointerId, touch: e.pointerType !== 'mouse' };
    if (!startPt.touch) begin(e);
  });
  function begin(e) {
    dragging = true; mode = 'spring'; lastA = angle(e); lastT = performance.now(); vel = 0;
    try { wrap.setPointerCapture(e.pointerId); } catch (_) { }
  }
  wrap.addEventListener('pointermove', e => {
    if (startPt && startPt.touch && !dragging && e.pointerId === startPt.id) {
      const dx = Math.abs(e.clientX - startPt.x), dy = Math.abs(e.clientY - startPt.y);
      if (dx > 8 && dx > dy) begin(e); else if (dy > 10) startPt = null;
    }
    if (!dragging) return;
    const a = angle(e); let d = a - lastA; if (d > 180) d -= 360; if (d < -180) d += 360;
    rot += d; const now = performance.now(); vel = d / Math.max(8, now - lastT) * 16; lastA = a; lastT = now;
    if (Math.abs(d) > 6) Sound.tick();
    draw();
  });
  const up = () => { startPt = null; if (!dragging) return; dragging = false; if (!raf) raf = requestAnimationFrame(spring); };
  wrap.addEventListener('pointerup', up); wrap.addEventListener('pointercancel', up);
  return { onScroll() { if (mode === 'scroll') fromScroll(); else if (!dragging && !raf && Math.abs(TARGET() - rot) > .05) raf = requestAnimationFrame(spring); } };
})();

/* ===== 叁 · 万家灯火 ===== */
const Tower = (() => {
  const svg = $('#tower'), wrap = $('#towerWrap');
  const FLOORS = 11, FH = 30, X0 = 96, TW = 150, BASE = 430, TOP = BASE - FLOORS * FH;
  const COLS = [106, 138, 174, 206];
  let h = `<defs>
    <linearGradient id="twF" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3a2f5c"/><stop offset="1" stop-color="#241d3e"/></linearGradient>
    <linearGradient id="twS" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#231c3c"/><stop offset="1" stop-color="#16122a"/></linearGradient>
    <radialGradient id="homeHalo"><stop offset="0" stop-color="#ffd27a" stop-opacity=".55"/><stop offset="1" stop-color="#ffd27a" stop-opacity="0"/></radialGradient>
  </defs>`;
  // 远景楼
  const far = [[8, 250, 60, 180], [62, 300, 34, 130], [268, 230, 62, 200], [300, 300, 40, 130]];
  far.forEach(([x, y, w, hh]) => {
    h += `<rect x="${x}" y="${y}" width="${w}" height="${hh}" fill="#1b1631" stroke="rgba(214,168,79,.18)"/>`;
    for (let yy = y + 10; yy < y + hh - 10; yy += 16) for (let xx = x + 6; xx < x + w - 8; xx += 12) if (Math.random() < .4) h += `<rect class="win far" x="${xx}" y="${yy}" width="6" height="7" fill="${Math.random() < .5 ? '#c8a35c' : '#2c2546'}" opacity=".7"/>`;
  });
  // 主楼：侧面 + 正面
  h += `<path d="M${X0 + TW} ${TOP} L${X0 + TW + 26} ${TOP - 14} L${X0 + TW + 26} ${BASE - 12} L${X0 + TW} ${BASE} Z" fill="url(#twS)" stroke="rgba(214,168,79,.35)"/>`;
  h += `<rect x="${X0}" y="${TOP}" width="${TW}" height="${BASE - TOP}" fill="url(#twF)" stroke="rgba(214,168,79,.55)"/>`;
  h += `<path d="M${X0 - 4} ${TOP} H${X0 + TW + 4} L${X0 + TW + 30} ${TOP - 14} H${X0 + 22} Z" fill="#2c2448" stroke="rgba(214,168,79,.55)"/>`;
  h += `<rect x="${X0 + 40}" y="${TOP - 52}" width="70" height="38" rx="3" fill="#7c0b12" stroke="#d6a84f"/><text x="${X0 + 75}" y="${TOP - 26}" text-anchor="middle" font-family="WYB Latin, Georgia, serif" font-weight="600" font-size="24" fill="#fbe6ae">12</text><text x="${X0 + 75}" y="${TOP - 58}" text-anchor="middle" font-size="11" fill="rgba(251,230,174,.7)" letter-spacing="3">璟都府</text>`;
  const wins = []; let home = null;
  for (let f = 1; f <= FLOORS; f++) {
    const y = BASE - f * FH;
    h += `<line x1="${X0}" y1="${y}" x2="${X0 + TW}" y2="${y}" stroke="rgba(214,168,79,.16)"/>`;
    COLS.forEach((x, c) => {
      const id = `w${f}-${c}`, isHome = f === 6 && c === 1;
      h += `<rect id="${id}" class="win${isHome ? ' home' : ''}" x="${x}" y="${y + 8}" width="24" height="16" rx="1"/>`;
      if (isHome) home = id; else wins.push(id);
    });
    for (let s = 0; s < 2; s++) h += `<rect class="win side" x="${X0 + TW + 6 + s * 10}" y="${y + 6 - (s + 1) * 2}" width="5" height="14" />`;
  }
  // 门厅 + 树
  h += `<rect x="${X0 + 55}" y="${BASE - 22}" width="40" height="22" fill="#ffcf72" opacity=".85"/><line x1="0" y1="${BASE}" x2="340" y2="${BASE}" stroke="rgba(214,168,79,.4)"/>`;
  [[60, 418, 16], [84, 424, 11], [282, 420, 15], [262, 426, 10]].forEach(([x, y, r]) => h += `<circle cx="${x}" cy="${y}" r="${r}" fill="#142a24"/><line x1="${x}" y1="${y + r - 2}" x2="${x}" y2="${BASE}" stroke="#2a1d14" stroke-width="2"/>`);
  // 602 标记
  const hx = COLS[1] + 12, hy = BASE - 6 * FH + 16;
  h += `<circle class="tag" id="homeHalo" cx="${hx}" cy="${hy}" r="46" fill="url(#homeHalo)"/>`;
  h += `<g class="tag" id="homeTag"><path d="M${hx} ${hy - 10} L${hx} ${hy - 40}" stroke="#d6a84f" stroke-width="1"/>
    <g class="lantern-s"><line x1="${hx - 34}" y1="${hy - 78}" x2="${hx - 34}" y2="${hy - 70}" stroke="#d6a84f"/></g>
    <rect x="${hx - 52}" y="${hy - 74}" width="104" height="34" rx="17" fill="#b3141c" stroke="#fbe6ae" stroke-width="1"/>
    <text x="${hx}" y="${hy - 52}" text-anchor="middle" font-size="15" fill="#fbe6ae" letter-spacing="1">602 · 汪府</text></g>`;
  svg.innerHTML = h;
  // 亮灯顺序
  const order = wins.slice().sort(() => Math.random() - .5);
  const els = order.map(id => document.getElementById(id));
  const homeEl = document.getElementById(home), tagEls = [$('#homeTag'), $('#homeHalo')];
  const sideEls = $$('.win.side', svg);
  let shown = -1, homeOn = false;
  function onScroll() {
    if (svg.classList.contains('off')) return;
    const r = wrap.getBoundingClientRect();
    const p = clamp((innerHeight * .95 - r.top) / (r.height * .9), 0, 1);
    const n = Math.floor(p * els.length * .62);
    if (n !== shown) { els.forEach((e, i) => e.classList.toggle('on', i < n)); sideEls.forEach((e, i) => e.classList.toggle('on', i < n / 5)); shown = n; }
    const hOn = p > .72;
    if (hOn !== homeOn) {
      homeOn = hOn; homeEl.classList.toggle('on', hOn); tagEls.forEach(t => t.classList.toggle('on', hOn));
      if (hOn) { Sound.chime(); const b = homeEl.getBoundingClientRect(); FX.burst(b.left + b.width / 2, b.top, { n: 22, pal: 'gold', power: 4.5, sparks: .7, up: .4 }); }
    }
  }
  return { onScroll };
})();

(function stars() {
  const box = $('#stars'); let h = '';
  for (let i = 0; i < 46; i++) h += `<i style="left:${rand(0, 100).toFixed(1)}%;top:${rand(4, 62).toFixed(1)}%;opacity:${rand(.3, .9).toFixed(2)};animation-delay:${rand(0, 3).toFixed(1)}s;transform:scale(${rand(.6, 1.4).toFixed(2)})"></i>`;
  box.innerHTML = h;
})();

$('#copyAddr').addEventListener('click', async () => {
  const ok = await copyText(INFO.address);
  toast(ok ? '地址已复制：' + INFO.address : '复制失败，请长按地址手动复制');
});
