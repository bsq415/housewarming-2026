/* ===== 体感：陀螺仪 / 鼠标视差 + 摇一摇 ===== */
const Motion = (() => {
  const st = { x: 0, y: 0, tx: 0, ty: 0, src: 'none' };
  let base = null, attached = false, raf = 0, lastA = null, energy = 0, lastShake = 0;
  const shakeCbs = [];
  let layers = [], golds = [];
  const goldGrad = document.getElementById('wGold');
  const HAS_MOTION = typeof window.DeviceMotionEvent !== 'undefined' && ('ontouchstart' in window || navigator.maxTouchPoints > 0);

  function collect() {
    layers = $$('[data-depth]').map(el => ({ el, d: +el.dataset.depth }));
    golds = $$('.gold');
  }
  function onOrient(e) {
    if (e.gamma == null || e.beta == null) return;
    if (!base) base = { b: e.beta, g: e.gamma };
    base.b += (e.beta - base.b) * .006; base.g += (e.gamma - base.g) * .006; // 慢慢适应握持角度
    st.tx = clamp((e.gamma - base.g) / 22, -1, 1);
    st.ty = clamp((e.beta - base.b) / 22, -1, 1);
    if (st.src !== 'gyro') { st.src = 'gyro'; document.documentElement.classList.add('motion'); }
    kick();
  }
  function onPointer(e) {
    if (e.pointerType !== 'mouse' || st.src === 'gyro') return;
    st.tx = e.clientX / innerWidth * 2 - 1; st.ty = e.clientY / innerHeight * 2 - 1;
    if (st.src !== 'mouse') { st.src = 'mouse'; document.documentElement.classList.add('motion'); }
    kick();
  }
  function onMotion(e) {
    const a = e.accelerationIncludingGravity; if (!a || a.x == null) return;
    if (lastA) {
      const d = Math.abs(a.x - lastA.x) + Math.abs(a.y - lastA.y) + Math.abs(a.z - lastA.z);
      energy = energy * .86 + d;
      const now = performance.now();
      if (energy > 75 && now - lastShake > 2600) { lastShake = now; energy = 0; shakeCbs.forEach(f => f()); }
    }
    lastA = { x: a.x, y: a.y, z: a.z };
  }
  function frame() {
    raf = 0;
    st.x = lerp(st.x, st.tx, .09); st.y = lerp(st.y, st.ty, .09);
    for (const l of layers) l.el.style.translate = `${(st.x * l.d).toFixed(2)}px ${(st.y * l.d * .7).toFixed(2)}px`;
    const sx = (50 + st.x * 46).toFixed(1) + '%';
    for (const g of golds) g.style.setProperty('--sx', sx);
    FX.tilt = st.x;
    if (goldGrad) goldGrad.setAttribute('gradientTransform', `translate(${(st.x * 420).toFixed(0)} 0)`);
    if (Math.abs(st.x - st.tx) > .002 || Math.abs(st.y - st.ty) > .002) kick();
  }
  function kick() { if (!raf) raf = requestAnimationFrame(frame); }
  function attach() {
    if (attached) return; attached = true;
    addEventListener('deviceorientation', onOrient, { passive: true });
    addEventListener('devicemotion', onMotion, { passive: true });
  }
  collect();
  addEventListener('pointermove', onPointer, { passive: true });
  // 安卓等无需授权的设备直接监听
  if (!(window.DeviceOrientationEvent && DeviceOrientationEvent.requestPermission)) attach();
  return {
    hasMotion: HAS_MOTION,
    /* 必须在点击里同步调用：iOS 13+ 需要用户授权“动作与方向” */
    request() {
      const ps = [];
      try { if (window.DeviceOrientationEvent && DeviceOrientationEvent.requestPermission) ps.push(DeviceOrientationEvent.requestPermission()); } catch (e) { }
      try { if (window.DeviceMotionEvent && DeviceMotionEvent.requestPermission) ps.push(DeviceMotionEvent.requestPermission()); } catch (e) { }
      if (!ps.length) { attach(); return; }
      Promise.all(ps.map(p => p.catch(() => 'denied'))).then(r => { if (r.includes('granted')) attach(); });
    },
    onShake(f) { shakeCbs.push(f); },
    refresh: collect,
    get state() { return st; },
  };
})();
