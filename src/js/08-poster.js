/* ===== 二维码生成（字节模式，纠错 M，版本 1–10） ===== */
const QR = (() => {
  const ECC = [0, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26], BLK = [0, 1, 1, 1, 2, 2, 4, 4, 4, 5, 5];
  const rawModules = v => { let r = (16 * v + 128) * v + 64; if (v >= 2) { const n = Math.floor(v / 7) + 2; r -= (25 * n - 10) * n - 55; if (v >= 7) r -= 36; } return r; };
  const align = v => { if (v === 1) return []; const n = Math.floor(v / 7) + 2, step = Math.ceil((v * 4 + 4) / (n * 2 - 2)) * 2, r = [6]; for (let p = v * 4 + 10; r.length < n; p -= step) r.splice(1, 0, p); return r; };
  const mul = (x, y) => { let z = 0; for (let i = 7; i >= 0; i--) { z = (z << 1) ^ ((z >>> 7) * 0x11d); z ^= ((y >>> i) & 1) * x; } return z; };
  const divisor = d => { const r = new Array(d).fill(0); r[d - 1] = 1; let root = 1; for (let i = 0; i < d; i++) { for (let j = 0; j < d; j++) { r[j] = mul(r[j], root); if (j + 1 < d) r[j] ^= r[j + 1]; } root = mul(root, 2); } return r; };
  const remainder = (data, div) => { const r = div.map(() => 0); for (const b of data) { const f = b ^ r.shift(); r.push(0); div.forEach((c, i) => r[i] ^= mul(c, f)); } return r; };
  const bit = (x, i) => ((x >>> i) & 1) !== 0;
  function encode(text) {
    const bytes = Array.from(new TextEncoder().encode(text));
    let v = 1;
    for (; v <= 10; v++) { const cap = Math.floor(rawModules(v) / 8) - ECC[v] * BLK[v]; if (4 + (v < 10 ? 8 : 16) + bytes.length * 8 <= cap * 8) break; }
    if (v > 10) throw new Error('too long');
    const cap = Math.floor(rawModules(v) / 8) - ECC[v] * BLK[v];
    const bits = []; const push = (val, n) => { for (let i = n - 1; i >= 0; i--) bits.push((val >>> i) & 1); };
    push(4, 4); push(bytes.length, v < 10 ? 8 : 16); bytes.forEach(b => push(b, 8));
    push(0, Math.min(4, cap * 8 - bits.length)); push(0, (8 - bits.length % 8) % 8);
    for (let p = 0xec; bits.length < cap * 8; p ^= 0xec ^ 0x11) push(p, 8);
    const data = []; for (let i = 0; i < bits.length; i += 8) data.push(parseInt(bits.slice(i, i + 8).join(''), 2));
    // 纠错 + 交织
    const nb = BLK[v], el = ECC[v], raw = Math.floor(rawModules(v) / 8), nShort = nb - raw % nb, shortLen = Math.floor(raw / nb), div = divisor(el), blocks = [];
    for (let i = 0, k = 0; i < nb; i++) { const d = data.slice(k, k + shortLen - el + (i < nShort ? 0 : 1)); k += d.length; const e = remainder(d, div); if (i < nShort) d.push(0); blocks.push(d.concat(e)); }
    const cw = []; for (let i = 0; i < blocks[0].length; i++) blocks.forEach((b, j) => { if (i !== shortLen - el || j >= nShort) cw.push(b[i]); });
    // 画功能图形
    const n = v * 4 + 17, M = [...Array(n)].map(() => new Array(n).fill(false)), F = [...Array(n)].map(() => new Array(n).fill(false));
    const set = (x, y, d) => { M[y][x] = d; F[y][x] = true; };
    for (let i = 0; i < n; i++) { set(6, i, i % 2 === 0); set(i, 6, i % 2 === 0); }
    const finder = (cx, cy) => { for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) { const d = Math.max(Math.abs(dx), Math.abs(dy)), x = cx + dx, y = cy + dy; if (x >= 0 && x < n && y >= 0 && y < n) set(x, y, d !== 2 && d !== 4); } };
    finder(3, 3); finder(n - 4, 3); finder(3, n - 4);
    const ap = align(v);
    ap.forEach((a, i) => ap.forEach((b, j) => { if ((i === 0 && j === 0) || (i === 0 && j === ap.length - 1) || (i === ap.length - 1 && j === 0)) return; for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) set(a + dx, b + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1); }));
    const format = mask => {
      const d = (0 << 3) | mask; let r = d; for (let i = 0; i < 10; i++) r = (r << 1) ^ ((r >>> 9) * 0x537);
      const b = ((d << 10) | r) ^ 0x5412;
      for (let i = 0; i <= 5; i++) set(8, i, bit(b, i));
      set(8, 7, bit(b, 6)); set(8, 8, bit(b, 7)); set(7, 8, bit(b, 8));
      for (let i = 9; i < 15; i++) set(14 - i, 8, bit(b, i));
      for (let i = 0; i < 8; i++) set(n - 1 - i, 8, bit(b, i));
      for (let i = 8; i < 15; i++) set(8, n - 15 + i, bit(b, i));
      set(8, n - 8, true);
    };
    format(0);
    if (v >= 7) { let r = v; for (let i = 0; i < 12; i++) r = (r << 1) ^ ((r >>> 11) * 0x1f25); const b = (v << 12) | r; for (let i = 0; i < 18; i++) { const a = n - 11 + i % 3, c = Math.floor(i / 3); set(a, c, bit(b, i)); set(c, a, bit(b, i)); } }
    // 放数据
    let i = 0;
    for (let right = n - 1; right >= 1; right -= 2) {
      if (right === 6) right = 5;
      for (let vert = 0; vert < n; vert++) for (let j = 0; j < 2; j++) {
        const x = right - j, up = ((right + 1) & 2) === 0, y = up ? n - 1 - vert : vert;
        if (!F[y][x] && i < cw.length * 8) { M[y][x] = bit(cw[i >>> 3], 7 - (i & 7)); i++; }
      }
    }
    const MASKS = [(x, y) => (x + y) % 2 === 0, (x, y) => y % 2 === 0, x => x % 3 === 0, (x, y) => (x + y) % 3 === 0, (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0, (x, y) => x * y % 2 + x * y % 3 === 0, (x, y) => (x * y % 2 + x * y % 3) % 2 === 0, (x, y) => ((x + y) % 2 + x * y % 3) % 2 === 0];
    const apply = m => { for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (!F[y][x] && MASKS[m](x, y)) M[y][x] = !M[y][x]; };
    const penalty = () => {
      let p = 0, dark = 0;
      for (let y = 0; y < n; y++) { let run = 1; for (let x = 0; x < n; x++) { if (M[y][x]) dark++; if (x && M[y][x] === M[y][x - 1]) { run++; if (run === 5) p += 3; else if (run > 5) p++; } else run = 1; } }
      for (let x = 0; x < n; x++) { let run = 1; for (let y = 1; y < n; y++) { if (M[y][x] === M[y - 1][x]) { run++; if (run === 5) p += 3; else if (run > 5) p++; } else run = 1; } }
      for (let y = 0; y < n - 1; y++) for (let x = 0; x < n - 1; x++) { const c = M[y][x]; if (c === M[y][x + 1] && c === M[y + 1][x] && c === M[y + 1][x + 1]) p += 3; }
      return p + Math.floor(Math.abs(dark * 20 - n * n * 10) / (n * n)) * 10;
    };
    let best = 0, bestP = Infinity;
    for (let m = 0; m < 8; m++) { apply(m); format(m); const p = penalty(); if (p < bestP) { bestP = p; best = m; } apply(m); }
    apply(best); format(best);
    return M;
  }
  return { encode };
})();

/* ===== 一键生成分享海报 ===== */
(function poster() {
  const btn = $('#posterBtn'), modal = $('#posterModal'); if (!btn || !modal) return;
  const img = $('#posterImg'), dl = $('#posterDl'), tip = $('#posterTip');
  const URL_ = INFO.url;
  const T = {
    top: '汪府 · 乔迁志喜',
    title: '新居之喜', /*brush*/
    sub: '诚邀亲朋好友莅临新居，共贺乔迁之喜',
    rows: [['公历', '2026年12月6日 星期日'], ['农历', '丙午年 十月廿八'], ['时间', '中午 12:00'], ['地点', '璟都府 12栋602']], /*brush*/
    host: '汪俞伯', invite: '敬邀',
    scan: '长按识别二维码 · 打开电子请柬',
  };
  async function draw() {
    const W = 900, H = 1600, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    const c = cv.getContext('2d');
    if (document.fonts && document.fonts.load) {
      const all = Object.values(T).flat(2).join('');
      await Promise.all(['72px "WYB Brush"', '40px "WYB Serif"', '40px "WYB Latin"', '40px "WYB Sign"'].map(f => document.fonts.load(f, all).catch(() => null)));
    }
    // 底色：朱红渐变 + 纸纹
    const bg = c.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, '#c0161e'); bg.addColorStop(.55, '#a3121a'); bg.addColorStop(1, '#6a0810');
    c.fillStyle = bg; c.fillRect(0, 0, W, H);
    for (let i = 0; i < 9000; i++) { c.fillStyle = Math.random() < .5 ? 'rgba(255,220,180,.05)' : 'rgba(40,0,0,.07)'; c.fillRect(Math.random() * W, Math.random() * H, 2, 2); }
    // 金框 + 角花
    const gold = c.createLinearGradient(0, 0, W, H); [['#8a5a17', 0], ['#e9c46a', .25], ['#fff0c0', .4], ['#d9a94f', .55], ['#a7741f', .75], ['#f0cf7f', 1]].forEach(([k, o]) => gold.addColorStop(o, k));
    c.strokeStyle = gold; c.lineWidth = 4; c.strokeRect(36, 36, W - 72, H - 72); c.lineWidth = 1.5; c.strokeRect(50, 50, W - 100, H - 100);
    [[50, 50, 1, 1], [W - 50, 50, -1, 1], [50, H - 50, 1, -1], [W - 50, H - 50, -1, -1]].forEach(([x, y, sx, sy]) => { c.beginPath(); c.moveTo(x + sx * 70, y); c.lineTo(x, y); c.lineTo(x, y + sy * 70); c.moveTo(x + sx * 18, y + sy * 18); c.lineTo(x + sx * 44, y + sy * 18); c.moveTo(x + sx * 18, y + sy * 18); c.lineTo(x + sx * 18, y + sy * 44); c.lineWidth = 3; c.stroke(); });
    // 祥云线
    c.save(); c.globalAlpha = .45; c.strokeStyle = '#f6d98e'; c.lineWidth = 3;
    [[290, 150, 1], [610, 150, -1]].forEach(([x, y, d]) => { c.save(); c.translate(x, y); c.scale(d, 1); c.beginPath(); for (let i = 0; i <= 60; i++) { const t = i / 60, a = Math.PI + t * 2.6 * Math.PI, r = 36 * (1 - t * .85); c[i ? 'lineTo' : 'moveTo'](r * Math.cos(a), r * Math.sin(a)); } c.stroke(); c.beginPath(); c.moveTo(-34, 24); c.bezierCurveTo(10, 48, 70, 34, 130, 40); c.stroke(); c.restore(); });
    c.restore();
    // 灯笼
    [[150, 130], [W - 150, 130]].forEach(([x, y]) => {
      c.strokeStyle = '#d6a84f'; c.lineWidth = 2; c.beginPath(); c.moveTo(x, 50); c.lineTo(x, y - 40); c.stroke();
      const g = c.createRadialGradient(x, y - 10, 5, x, y, 60); g.addColorStop(0, '#ff8a5c'); g.addColorStop(.6, '#e3262d'); g.addColorStop(1, '#a10c15');
      c.fillStyle = g; c.beginPath(); c.ellipse(x, y, 52, 44, 0, 0, Math.PI * 2); c.fill();
      c.fillStyle = '#e9b44c'; c.fillRect(x - 22, y - 50, 44, 10); c.fillRect(x - 22, y + 40, 44, 10);
      c.fillStyle = '#c3141c'; c.fillRect(x - 5, y + 50, 10, 40);
      c.fillStyle = '#fbe6ae'; c.font = '40px "WYB Brush", KaiTi, serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('福', x, y + 2);
    });
    c.textAlign = 'center'; c.textBaseline = 'alphabetic';
    c.fillStyle = 'rgba(251,230,174,.85)'; c.font = '30px "WYB Serif", serif'; c.fillText(T.top.split('').join(' '), W / 2, 300);
    // 标题
    c.save(); c.font = '190px "WYB Brush", KaiTi, serif';
    const tg = c.createLinearGradient(140, 330, 760, 560); [['#a7741f', 0], ['#f3d58a', .3], ['#fff6d6', .45], ['#d9a94f', .6], ['#8a5a17', 1]].forEach(([k, o]) => tg.addColorStop(o, k));
    c.shadowColor = 'rgba(60,0,0,.55)'; c.shadowOffsetY = 8; c.shadowBlur = 18; c.fillStyle = tg; c.fillText(T.title, W / 2, 530); c.restore();
    c.fillStyle = '#fbe6ae'; c.font = '34px "WYB Serif", serif'; c.fillText(T.sub, W / 2, 625);
    // 信息卡
    const cx = 110, cy = 690, cw = W - 220, ch = 420;
    c.fillStyle = '#fbf3e3'; c.beginPath(); c.roundRect ? c.roundRect(cx, cy, cw, ch, 18) : c.rect(cx, cy, cw, ch); c.fill();
    c.strokeStyle = 'rgba(179,20,28,.35)'; c.lineWidth = 2; c.strokeRect(cx + 14, cy + 14, cw - 28, ch - 28);
    T.rows.forEach(([k, val], i) => {
      const y = cy + 92 + i * 88;
      c.textAlign = 'left'; c.fillStyle = '#b3141c'; c.font = '34px "WYB Brush", KaiTi, serif'; c.fillText(k, cx + 60, y);
      c.fillStyle = '#2a1912'; c.font = '38px "WYB Serif", serif'; c.fillText(val, cx + 170, y);
      if (i < T.rows.length - 1) { c.fillStyle = 'rgba(148,100,29,.25)'; c.fillRect(cx + 60, y + 30, cw - 120, 1.5); }
    });
    // 落款
    c.textAlign = 'center'; c.fillStyle = '#fbe6ae'; c.font = '64px "WYB Sign", "WYB Brush", KaiTi, serif'; c.fillText(T.host, W / 2 - 40, 1210);
    c.font = '32px "WYB Serif", serif'; c.fillText(T.invite, W / 2 + 85, 1206);
    // 二维码
    const M = QR.encode(URL_), n = M.length, q = 210, cell = q / (n + 8), qx = W / 2 - q / 2, qy = 1250;
    c.fillStyle = '#fffdf6'; c.beginPath(); c.roundRect ? c.roundRect(qx - 8, qy - 8, q + 16, q + 16, 14) : c.rect(qx - 8, qy - 8, q + 16, q + 16); c.fill();
    c.fillStyle = '#2a1209';
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (M[y][x]) c.fillRect(qx + (x + 4) * cell, qy + (y + 4) * cell, cell + .4, cell + .4);
    c.fillStyle = 'rgba(251,230,174,.85)'; c.font = '26px "WYB Serif", serif'; c.fillText(T.scan, W / 2, 1512);
    return cv.toDataURL('image/jpeg', .9);
  }
  let busy = false;
  btn.addEventListener('click', async () => {
    if (busy) return; busy = true; btn.textContent = '正在生成……';
    try {
      const url = await draw();
      img.src = url; dl.href = url;
      dl.hidden = IS_WX;
      tip.textContent = IS_WX ? '长按图片，选择“保存图片”或“发送给朋友”' : '长按或右键保存图片，也可以点下方按钮下载';
      modal.hidden = false; document.body.style.overflow = 'hidden';
      Sound.chime();
    } catch (e) { toast('海报生成失败，请截图分享'); }
    btn.textContent = '生成分享海报'; busy = false;
  });
  const close = () => { modal.hidden = true; document.body.style.overflow = ''; };
  $('#posterClose').addEventListener('click', close);
  modal.addEventListener('click', e => { if (e.target === modal) close(); });
  addEventListener('keydown', e => { if (e.key === 'Escape' && !modal.hidden) close(); });
})();
