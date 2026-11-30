/* ===== 肆 · 回执 ===== */
(function rsvp() {
  const form = $('#rsvpForm'), done = $('#rsvpDone'), chipsBox = $('#chips');
  const nameI = $('#gName'), blessI = $('#gBless'), err = $('#formErr');
  const cVal = $('#cVal'), cMinus = $('#cMinus'), cPlus = $('#cPlus'), countRow = $('#countRow');
  let count = 1, chip = CHIP_BLESS[0];
  chipsBox.innerHTML = CHIP_BLESS.map(b => `<button type="button" class="chip" aria-pressed="${b === chip}">${b}</button>`).join('');
  chipsBox.addEventListener('click', e => {
    const b = e.target.closest('.chip'); if (!b) return;
    chip = b.textContent; $$('.chip', chipsBox).forEach(c => c.setAttribute('aria-pressed', String(c === b)));
    blessI.value = '';
  });
  const setCount = n => { count = clamp(n, 1, 10); cVal.textContent = count; cMinus.disabled = count <= 1; cPlus.disabled = count >= 10; };
  cMinus.addEventListener('click', () => setCount(count - 1));
  cPlus.addEventListener('click', () => setCount(count + 1));
  setCount(1);
  const attend = () => form.querySelector('input[name=attend]:checked').value === 'yes';
  form.addEventListener('change', () => { countRow.style.opacity = attend() ? 1 : .4; cMinus.disabled = !attend() || count <= 1; cPlus.disabled = !attend() || count >= 10; });

  function sealText(n) {
    if (/^[\x00-\x7f\s]+$/.test(n)) return { t: n.slice(0, 10), latin: true };
    const c = [...n.replace(/\s/g, '')];
    if (c.length >= 4) return { t: c.slice(0, 4).join('') };
    if (c.length === 3) return { t: c.join('') + '印' };
    return { t: c.join('') + '之印' };
  }
  function compose(d) {
    const bless = d.bless || '乔迁大吉';
    return d.yes
      ? `我是${d.name}，12月6日中午12点准时赴宴，${d.count > 1 ? `同行共${d.count}人` : '一人前往'}。\n恭贺乔迁，${bless}！`
      : `我是${d.name}，12月6日有事不能到场，心意已到。\n恭贺乔迁，${bless}！`;
  }
  function show(d, fresh) {
    form.hidden = true; done.hidden = false;
    $('#rText').textContent = compose(d);
    const s = sealText(d.name), g = $('#gSeal');
    g.textContent = s.t; g.classList.toggle('latin', !!s.latin);
    g.style.animation = 'none'; void g.offsetWidth; g.style.animation = '';
    if (fresh) {
      Sound.stamp();
      const r = done.getBoundingClientRect();
      FX.burst(r.left + r.width / 2, r.top + 80, { n: 60, pal: 'mix', power: 8, sparks: .3, flowers: 8 });
      Danmu.push(d.bless || '乔迁大吉', true);
    }
  }
  let saved = Store.get('rsvp', null);
  if (saved && saved.name) show(saved, false);
  form.addEventListener('submit', e => {
    e.preventDefault();
    const name = nameI.value.trim();
    if (!name) { err.textContent = '请先写上您的姓名，主人好知道是谁'; nameI.focus(); return; }
    err.textContent = '';
    const d = { name, yes: attend(), count: attend() ? count : 0, bless: blessI.value.trim() || chip };
    Store.set('rsvp', d); saved = d;
    show(d, true);
    done.scrollIntoView({ behavior: REDUCED ? 'auto' : 'smooth', block: 'center' });
  });
  $('#copyRsvp').addEventListener('click', async () => {
    const text = `【汪府乔迁宴 · 回执】\n${$('#rText').textContent}`;
    const ok = await copyText(text);
    const box = $('#copyBox');
    if (ok) { box.hidden = true; toast('已复制，去微信粘贴发给汪俞伯吧'); }
    else { box.hidden = false; box.value = text; box.focus(); box.select(); toast('请长按下方文字手动复制'); }
  });
  $('#editRsvp').addEventListener('click', () => {
    done.hidden = true; form.hidden = false;
    if (saved) {
      nameI.value = saved.name; setCount(saved.count || 1);
      form.querySelector(`input[value=${saved.yes ? 'yes' : 'no'}]`).checked = true;
      if (CHIP_BLESS.includes(saved.bless)) { chip = saved.bless; blessI.value = ''; $$('.chip', chipsBox).forEach(c => c.setAttribute('aria-pressed', String(c.textContent === chip))); }
      else blessI.value = saved.bless || '';
      form.dispatchEvent(new Event('change'));
    }
    nameI.focus();
  });
})();

/* ===== 贺 · 祝福弹幕 ===== */
const Danmu = (() => {
  const box = $('#danmaku'); let lanes = 4, laneBusy = [], timer = null, visible = false, queue = [];
  function size() { lanes = innerWidth < 700 ? 4 : 5; laneBusy = new Array(lanes).fill(0); }
  size(); addEventListener('resize', size);
  function spawn(text, mine) {
    const now = performance.now();
    let lane = 0, best = Infinity;
    for (let i = 0; i < lanes; i++) if (laneBusy[i] < best) { best = laneBusy[i]; lane = i; }
    const el = document.createElement('span');
    el.className = 'bul' + (mine ? ' mine' : '');
    el.textContent = text;
    const dur = rand(9, 13) * (innerWidth < 700 ? .85 : 1.15);
    el.style.setProperty('--dur', dur + 's');
    el.style.top = (lane * (box.clientHeight / lanes) + 6) + 'px';
    box.appendChild(el);
    laneBusy[lane] = now + dur * 1000 * .32;
    el.addEventListener('animationend', () => el.remove());
  }
  function loop() {
    if (!visible || document.hidden) return;
    if (queue.length) { const q = queue.shift(); spawn(q.t, q.mine); }
    else spawn(pick(DANMU), false);
  }
  box.addEventListener('click', e => {
    const b = e.target.closest('.bul'); if (!b) return;
    const r = b.getBoundingClientRect();
    FX.burst(r.left + r.width / 2, r.top + r.height / 2, { n: 18, pal: 'gold', power: 4, sparks: .6, up: .3 });
    Sound.pop();
    const m = getComputedStyle(b).transform; b.style.transform = m === 'none' ? '' : m; b.classList.add('pop');
    setTimeout(() => b.remove(), 320);
  });
  function setVisible(v) {
    if (v === visible) return;
    visible = v; clearInterval(timer);
    if (visible) { for (let i = 0; i < 3; i++) setTimeout(loop, i * 380); timer = setInterval(loop, 1100); }
  }
  if ('IntersectionObserver' in window) new IntersectionObserver(es => setVisible(es[0].isIntersecting), { threshold: .05 }).observe(box);
  return {
    push(t, mine) { queue.unshift({ t, mine }); if (visible) loop(); },
    check() { const r = box.getBoundingClientRect(); setVisible(r.top < innerHeight && r.bottom > 0); },
  };
})();
$('#blessForm').addEventListener('submit', e => {
  e.preventDefault();
  const i = $('#blessInput'), t = i.value.trim();
  if (!t) { toast('先写一句祝福吧'); i.focus(); return; }
  Danmu.push(t, true); i.value = ''; Sound.chime();
  const r = $('#danmaku').getBoundingClientRect();
  FX.burst(r.right - 40, r.top + r.height / 2, { n: 24, pal: 'gold', power: 5, sparks: .5 });
});

/* ===== 电子鞭炮 ===== */
(function cracker() {
  const box = $('#cracker'), btn = $('#fireBtn'), spark = $('#spark');
  const PAIRS = 15, TOP = 52, GAP = 17;
  let h = '';
  for (let i = 0; i < PAIRS; i++) {
    const y = TOP + i * GAP;
    h += `<i class="fc" style="top:${y}px;--r:${58 + rand(-6, 6)}deg"></i><i class="fc" style="top:${y + 6}px;--r:${-58 + rand(-6, 6)}deg"></i>`;
  }
  box.insertAdjacentHTML('beforeend', h);
  const fcs = $$('.fc', box);
  const fullH = TOP + PAIRS * GAP + 26;
  box.style.setProperty('--rope', fullH + 'px');
  let busy = false;
  function fire(shake) {
    if (busy) return; busy = true; btn.disabled = true; btn.textContent = '噼里啪啦……';
    Sound.unlock();
    if (navigator.vibrate) { try { navigator.vibrate(Array.from({ length: 22 }, (_, i) => i % 2 ? 60 : 28)); } catch (e) { } }
    if (shake) { toast('摇一摇，鞭炮响了！'); FX.rain(50, 'red'); }
    box.classList.add('burning');
    const order = fcs.slice().reverse();
    const step = REDUCED ? 30 : 95;
    order.forEach((f, i) => setTimeout(() => {
      const r = f.getBoundingClientRect();
      const y = parseFloat(f.style.top);
      spark.style.top = (y + 8) + 'px';
      box.style.setProperty('--rope', (y + 4) + 'px');
      f.classList.add('gone');
      Sound.pop();
      FX.burst(r.left + r.width / 2, r.top + r.height / 2, { n: 9, pal: 'red', power: 5.5, sparks: .45, up: .2 });
      if (i === order.length - 1) setTimeout(finish, 260);
    }, i * step + rand(-20, 20)));
  }
  btn.addEventListener('click', () => fire(false));
  Motion.onShake(() => { if (Gate.opened) fire(true); });
  if (Motion.hasMotion && $('#shakeHint')) $('#shakeHint').hidden = false;
  function finish() {
    box.classList.remove('burning');
    Sound.boom();
    const r = box.getBoundingClientRect();
    FX.burst(r.left + r.width / 2, r.top + 40, { n: 90, pal: 'mix', power: 11, sparks: .4, flowers: 12 });
    FX.rain(70, 'red');
    toast('响了！新居红红火火');
    btn.textContent = '再点一挂';
    setTimeout(() => {
      box.style.setProperty('--rope', fullH + 'px');
      fcs.forEach((f, i) => { f.classList.add('back'); f.style.setProperty('--d', (i * .025) + 's'); f.classList.remove('gone'); });
      setTimeout(() => { fcs.forEach(f => f.classList.remove('back')); busy = false; btn.disabled = false; }, 1400);
    }, 2200);
  }
})();

/* ===== 滚动联动 ===== */
(function scrollFx() {
  const bar = $('#progBar'), links = $$('#rail a');
  const secs = links.map(a => document.getElementById(a.dataset.sec));
  const eave = $('.hero-eave'), cloud = $('.hero-cloud');
  let ticking = false;
  function update() {
    ticking = false;
    const max = document.documentElement.scrollHeight - innerHeight;
    const y = scrollY;
    bar.style.transform = `scaleX(${max > 0 ? clamp(y / max, 0, 1) : 0})`;
    if (y < innerHeight * 1.2 && !REDUCED) { eave.style.transform = `translateY(${y * .25}px)`; cloud.style.transform = `translateY(${y * .4}px)`; }
    let cur = -1;
    secs.forEach((s, i) => { if (s && s.getBoundingClientRect().top < innerHeight * .45) cur = i; });
    links.forEach((a, i) => a.classList.toggle('on', i === cur));
    Dial.onScroll(); Tower.onScroll();
    if (Gate.opened) { revealScan(); Danmu.check(); }
    ScrollHooks.forEach(f => f());
  }
  addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(update); } }, { passive: true });
  addEventListener('resize', update);
  update();
})();

$('#toTop').addEventListener('click', () => scrollTo({ top: 0, behavior: REDUCED ? 'auto' : 'smooth' }));

/* 点击空白处撒一把桂花 */
document.addEventListener('click', e => {
  if (!Gate.opened) return;
  if (e.target.closest('button, a, input, textarea, label, .page, .dial-wrap, .bul, .card')) return;
  FX.burst(e.clientX, e.clientY, { n: 6, pal: 'gold', power: 3, sparks: .8, up: .2, flowers: 5 });
});

/* ===== 启动：等字体，再开门 ===== */
(function boot() {
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  scrollTo(0, 0);
  armReveal();
  FX.wake();
  const num = $('#loaderNum'), arc = $('#loaderArc'), loader = $('#loader');
  let p = 0, fontsOk = false, t0 = performance.now();
  const fonts = document.fonts && document.fonts.load
    ? Promise.all(['40px "WYB Brush"', '16px "WYB Serif"', '20px "WYB Latin"'].map(f => document.fonts.load(f, '新居之喜汪府福壹2026').catch(() => null)))
    : Promise.resolve();
  Promise.race([fonts, new Promise(r => setTimeout(r, 3500))]).then(() => { fontsOk = true; });
  (function step() {
    const el = performance.now() - t0;
    const goal = fontsOk ? 100 : Math.min(92, el / 25);
    p = Math.min(goal, p + (fontsOk ? 4 : 1.6));
    num.textContent = Math.round(p); arc.style.strokeDashoffset = 100 - p;
    if (p >= 100 && el > 900) { loader.classList.add('done'); setTimeout(() => loader.remove(), 800); return; }
    requestAnimationFrame(step);
  })();
})();
