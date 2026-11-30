/* ===== 3D 新居：可拖动 360° 旋转的 12 栋，602 亮灯（CSS 3D，低端机回退插画） ===== */
(function tower3d() {
  const wrap = $('#towerWrap'), svg = $('#tower'), box = $('#t3');
  if (!wrap || !box) return;
  const ok3d = window.CSS && CSS.supports && CSS.supports('transform-style', 'preserve-3d');
  const low = (navigator.hardwareConcurrency || 4) <= 2 || (navigator.deviceMemory && navigator.deviceMemory <= 2);
  if (!ok3d || low) return; // 保留原插画
  svg.classList.add('off'); box.hidden = false; $('#t3tip').hidden = false;

  const FL = 11, FH = 30, W = 150, D = 110, H = FL * FH;
  const scene = $('#t3scene');
  const winRow = (cols, cls) => { let h = ''; for (let f = FL; f >= 1; f--) for (let c = 0; c < cols; c++) h += `<i class="w${cls(f, c)}" data-f="${f}" data-c="${c}"></i>`; return h; };
  const face = (name, w, h, tf, inner, cols) => `<div class="t3-face ${name}" style="width:${w}px;height:${h}px;margin:${-h}px 0 0 ${-w / 2}px;transform:${tf}"><div class="t3-win" style="grid-template-columns:repeat(${cols},1fr)">${inner}</div><b class="t3-shade"></b></div>`;
  let html = `<div class="t3-ground"></div><div class="t3-ring"></div>`;
  html += face('front', W, H, `translateZ(${D / 2}px)`, winRow(4, (f, c) => f === 6 && c === 1 ? ' home' : ''), 4);
  html += face('right', D, H, `rotateY(90deg) translateZ(${W / 2}px)`, winRow(3, () => ''), 3);
  html += face('back', W, H, `rotateY(180deg) translateZ(${D / 2}px)`, winRow(4, () => ''), 4);
  html += face('left', D, H, `rotateY(-90deg) translateZ(${W / 2}px)`, winRow(3, () => ''), 3);
  html += `<div class="t3-top" style="width:${W}px;height:${D}px;margin:${-D / 2}px 0 0 ${-W / 2}px;transform:translateY(${-H}px) rotateX(90deg)"></div>`;
  html += `<div class="t3-sign" style="transform:translate3d(-40px, ${-H - 46}px, ${D / 2}px)"><small>璟都府</small><b>12</b></div>`;
  // 602 标签：放在窗户的空间位置上，始终面向镜头
  const hx = -W / 2 + 10 + (W - 20) / 4 * 1.5, hy = -(6 - .5) * FH - 4;
  html += `<div class="t3-tag" id="t3tag"><span>602 · 汪府</span><i></i></div>`;
  scene.innerHTML = html;
  const faces = ['front', 'right', 'back', 'left'].map((n, i) => ({ el: $('.' + n + ' .t3-shade', scene), yaw: i * 90 }));
  const tag = $('#t3tag'), wins = $$('.t3-face .w', scene), home = $('.w.home', scene);
  const others = wins.filter(w => w !== home).sort(() => Math.random() - .5);

  let ry = -32, vel = 0, dragging = false, lastX = 0, lastT = 0, visible = false, raf = 0, idle = 0, lit = false;
  function draw() {
    scene.style.transform = `translateY(18px) rotateX(-13deg) rotateY(${ry.toFixed(2)}deg)`;
    for (const f of faces) {
      const a = (ry + f.yaw + 38) * Math.PI / 180;
      f.el.style.opacity = (.62 - .55 * Math.max(0, Math.cos(a))).toFixed(3);
    }
    const front = Math.cos(ry * Math.PI / 180);
    tag.style.transform = `translate3d(${hx}px, ${hy - 46}px, ${D / 2 + 24}px) rotateY(${(-ry).toFixed(2)}deg)`;
    tag.style.opacity = (.3 + .7 * Math.max(0, front)).toFixed(2);
  }
  function frame() {
    raf = 0;
    if (!dragging) {
      if (Math.abs(vel) > .02) { ry += vel; vel *= .94; }
      else if (performance.now() > idle) ry += .12;
    }
    draw();
    if (visible || dragging || Math.abs(vel) > .02) raf = requestAnimationFrame(frame);
  }
  const kick = () => { if (!raf) raf = requestAnimationFrame(frame); };
  function lightUp() {
    if (lit) return; lit = true;
    const n = Math.floor(others.length * .58);
    others.slice(0, n).forEach((w, i) => setTimeout(() => w.classList.add('on'), 200 + i * (1900 / n)));
    setTimeout(() => {
      home.classList.add('on'); tag.classList.add('on');
      Sound.chime();
      const r = home.getBoundingClientRect(); FX.burst(r.left + r.width / 2, r.top, { n: 26, pal: 'gold', power: 4.5, sparks: .7, up: .4 });
    }, 2400);
  }
  function check() {
    const r = box.getBoundingClientRect(), v = r.top < innerHeight && r.bottom > 0;
    if (v !== visible) { visible = v; if (v) kick(); }
    if (v && r.top < innerHeight * .7) lightUp();
  }
  ScrollHooks.push(check);
  // 拖动旋转：横向拖转楼，竖向仍然滚页面
  let sx = 0, sy = 0, decided = false;
  box.addEventListener('pointerdown', e => { sx = lastX = e.clientX; sy = e.clientY; lastT = performance.now(); decided = e.pointerType === 'mouse'; dragging = decided; vel = 0; if (dragging) { try { box.setPointerCapture(e.pointerId); } catch (_) { } kick(); } });
  box.addEventListener('pointermove', e => {
    if (!decided) {
      const dx = Math.abs(e.clientX - sx), dy = Math.abs(e.clientY - sy);
      if (dx > 6 && dx > dy) { decided = dragging = true; try { box.setPointerCapture(e.pointerId); } catch (_) { } kick(); }
      else if (dy > 8) { decided = true; return; }
      else return;
    }
    if (!dragging) return;
    const now = performance.now(), d = (e.clientX - lastX) * .55;
    ry += d; vel = d / Math.max(8, now - lastT) * 16; lastX = e.clientX; lastT = now;
    draw();
  });
  const up = () => { if (!dragging) return; dragging = false; idle = performance.now() + 2500; kick(); };
  box.addEventListener('pointerup', up); box.addEventListener('pointercancel', up);
  draw(); check();
})();
