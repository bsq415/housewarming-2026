/* ===== 基础工具 ===== */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const easeOut = t => 1 - Math.pow(1 - t, 3);
const rand = (a, b) => a + Math.random() * (b - a);
const pick = arr => arr[(Math.random() * arr.length) | 0];
const REDUCED = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
const IS_WX = /MicroMessenger/i.test(navigator.userAgent);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/* ===== 请柬信息（改这里即可） ===== */
const INFO = {
  host: '汪俞伯',
  address: '璟都府12栋602',
  url: 'https://bsq415.github.io/housewarming-2026/',
  // 2026-12-06 12:00 北京时间 = 04:00 UTC
  start: Date.UTC(2026, 11, 6, 4, 0, 0),
  ey: 2026, em: 12, ed: 6,
};
const BLESS = ['安居乐业', '福满华堂', '紫气东来', '金玉满堂', '吉星高照', '宅吉人和', '万事顺遂', '岁岁平安', '笑口常开', '阖家欢乐', '蓬荜生辉', '鸿运当头', '福地洞天']; /*brush*/
const CHIP_BLESS = ['乔迁大吉', '安居乐业', '福满华堂', '金玉满堂', '宅吉人和', '万事顺遂'];
const DANMU = ['乔迁大吉！', '恭喜恭喜，新家真好', '安居乐业', '福满华堂', '金玉满堂', '紫气东来', '宅吉人和', '万事顺遂', '岁岁平安', '新居落成，喜气盈门', '吉星高照', '红红火火', '新家温暖，常来常往', '阖家欢乐', '蓬荜生辉', '鸿运当头', '门迎百福 户纳千祥'];

const ScrollHooks = [];
const Store = {
  get(k, d) { try { const v = localStorage.getItem('wyb:' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem('wyb:' + k, JSON.stringify(v)); } catch (e) { } },
};

function toast(msg, ms = 2200) {
  const t = $('#toast'); if (!t) return;
  t.textContent = msg; t.classList.add('show');
  clearTimeout(toast._t); toast._t = setTimeout(() => t.classList.remove('show'), ms);
}

async function copyText(text) {
  try {
    if (navigator.clipboard && window.isSecureContext) { await navigator.clipboard.writeText(text); return true; }
  } catch (e) { }
  try {
    const ta = document.createElement('textarea');
    ta.value = text; ta.setAttribute('readonly', ''); ta.style.cssText = 'position:fixed;top:0;left:0;opacity:0;font-size:16px';
    document.body.appendChild(ta); ta.select(); ta.setSelectionRange(0, text.length);
    const ok = document.execCommand('copy'); ta.remove(); return ok;
  } catch (e) { return false; }
}

/* 北京时间的“今天” */
function chinaToday() {
  const d = new Date(Date.now() + 8 * 3600e3);
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
}

/* 农历：2026-11-09 为十月初一，2026-12-09 为冬月初一（已用 Intl 核对） */
const LDAY = ['初一', '初二', '初三', '初四', '初五', '初六', '初七', '初八', '初九', '初十', '十一', '十二', '十三', '十四', '十五', '十六', '十七', '十八', '十九', '二十', '廿一', '廿二', '廿三', '廿四', '廿五', '廿六', '廿七', '廿八', '廿九', '三十'];
function lunarOf(utcMidnight) {
  const diff = Math.round((utcMidnight - Date.UTC(2026, 10, 9)) / 864e5);
  if (diff >= 0 && diff < 30) return '十月' + LDAY[diff];
  if (diff >= 30 && diff < 59) return '冬月' + LDAY[diff - 30];
  try {
    const s = new Intl.DateTimeFormat('zh-CN-u-ca-chinese', { month: 'long', day: 'numeric', timeZone: 'UTC' }).format(new Date(utcMidnight + 4 * 3600e3));
    const m = s.match(/([^\d\s]+月)(\d+)/);
    if (m) return m[1] + LDAY[+m[2] - 1];
  } catch (e) { }
  return '';
}

/* ===== 声音：网页实时合成的古筝（Karplus-Strong 拨弦）+ 音效 ===== */
const Sound = (() => {
  let ctx = null, master, musicBus, sfxBus, verb, tone;
  let on = Store.get('sound', true);
  let playing = false, timer = null, loopStart = 0, evIdx = 0;
  const cache = new Map();
  const SPB = 60 / 66; // 每拍秒数
  const D4 = 293.66;
  const hz = semi => D4 * Math.pow(2, semi / 12);
  const DEG = { '1': 0, '2': 2, '3': 4, '5': 7, '6': 9 };

  function init() {
    if (ctx) return true;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    try { ctx = new AC(); } catch (e) { return false; }
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14; comp.ratio.value = 3; comp.attack.value = .004; comp.release.value = .25;
    master = ctx.createGain(); master.gain.value = on ? 1 : 0;
    master.connect(comp); comp.connect(ctx.destination);
    verb = ctx.createConvolver(); verb.buffer = impulse(2.8, 2.4);
    const wet = ctx.createGain(); wet.gain.value = .34; verb.connect(wet); wet.connect(master);
    tone = ctx.createBiquadFilter(); tone.type = 'lowpass'; tone.frequency.value = 5200; tone.Q.value = .3;
    tone.connect(master); tone.connect(verb);
    musicBus = ctx.createGain(); musicBus.gain.value = 0; musicBus.connect(tone);
    sfxBus = ctx.createGain(); sfxBus.gain.value = .9; sfxBus.connect(master);
    const sfxVerb = ctx.createGain(); sfxVerb.gain.value = .25; sfxBus.connect(sfxVerb); sfxVerb.connect(verb);
    document.addEventListener('visibilitychange', () => {
      if (!ctx) return;
      if (document.hidden) ctx.suspend && ctx.suspend();
      else if (on) ctx.resume && ctx.resume();
    });
    return true;
  }
  function impulse(sec, decay) {
    const len = Math.floor(ctx.sampleRate * sec), b = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay); }
    return b;
  }
  function ks(freq) {
    const key = Math.round(freq * 10);
    if (cache.has(key)) return cache.get(key);
    const sr = ctx.sampleRate;
    const N = Math.max(2, Math.round(sr / freq - .5));
    const actual = sr / (N + .5);
    const t60 = 1.0 + 300 / freq;
    const dur = Math.min(4.2, t60 * 1.1);
    const len = Math.floor(sr * dur);
    const buf = ctx.createBuffer(1, len, sr), out = buf.getChannelData(0);
    const ring = new Float32Array(N);
    let lp = 0, mean = 0;
    for (let i = 0; i < N; i++) { lp = lp * .35 + (Math.random() * 2 - 1) * .65; ring[i] = lp; mean += lp; }
    mean /= N; for (let i = 0; i < N; i++) ring[i] -= mean;
    const g = Math.pow(.001, 1 / (freq * t60));
    let idx = 0;
    for (let i = 0; i < len; i++) {
      const a = ring[idx], b = ring[(idx + 1) % N];
      out[i] = a; ring[idx] = g * .5 * (a + b); idx = (idx + 1) % N;
    }
    const fade = Math.floor(len * .12);
    for (let i = 0; i < fade; i++) out[len - 1 - i] *= i / fade;
    const r = { buf, rate: freq / actual };
    cache.set(key, r); return r;
  }
  function pluck(semi, t, vel, opt = {}) {
    const { buf, rate } = ks(hz(semi));
    const src = ctx.createBufferSource(); src.buffer = buf;
    if (opt.slide) {
      src.playbackRate.setValueAtTime(rate * Math.pow(2, -2 / 12), t);
      src.playbackRate.exponentialRampToValueAtTime(rate, t + .14);
    } else src.playbackRate.setValueAtTime(rate, t);
    const g = ctx.createGain(); g.gain.value = vel;
    let node = g;
    if (ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = opt.pan || 0; g.connect(p); node = p; }
    src.connect(g); node.connect(opt.dest || musicBus);
    if (opt.vib) {
      const lfo = ctx.createOscillator(), lg = ctx.createGain();
      lfo.frequency.value = 5.2; lg.gain.setValueAtTime(0, t); lg.gain.linearRampToValueAtTime(rate * .009, t + .5);
      lfo.connect(lg); lg.connect(src.playbackRate); lfo.start(t + .1); lfo.stop(t + buf.duration);
    }
    src.start(t); src.stop(t + buf.duration);
  }

  /* 乐谱：D 宫五声。记法 音级:拍数，' 高八度，, 低八度，0 休止 */
  const MELODY = [
    "3:1 5:.5 6:.5 1':1 6:1", "5:1.5 6:.5 5:1 3:1", "2:1 3:.5 5:.5 3:1 2:1", "1:3 0:1",
    "3:1 5:.5 6:.5 1':1 2':1", "3':1.5 2':.5 1':1 6:1", "5:1 6:.5 1':.5 6:1 5:.5 3:.5", "5:3 0:1",
    "6:1 1':1 2':1.5 3':.5", "2':1 1':.5 6:.5 5:2", "3:1 5:1 6:.5 5:.5 3:.5 2:.5", "3:3 0:1",
    "5:1 3:.5 5:.5 6:1 1':1", "2':1 3':.5 2':.5 1':1 6:1", "5:1 6:.5 5:.5 3:1 2:1", "1:3 0:1",
  ];
  const ROOTS = [1, 5, 5, 1, 1, 6, 5, 5, 6, 5, 6, 1, 1, 6, 5, 1];
  const ROOT_SEMI = { 1: -12, 5: -17, 6: -15, 2: -10 };
  let EVENTS = null, LOOP_BEATS = 64;
  function build() {
    const ev = [];
    MELODY.forEach((bar, bi) => {
      let beat = bi * 4;
      bar.split(' ').forEach(tok => {
        const [n, d] = tok.split(':'); const dur = parseFloat(d);
        if (n !== '0') {
          let semi = DEG[n[0]]; if (n.includes("'")) semi += 12; if (n.includes(',')) semi -= 12;
          ev.push({ b: beat, semi, vel: .42 + Math.random() * .06, vib: dur >= 1.5, slide: dur >= 1 && Math.random() < .18, pan: .12 });
        }
        beat += dur;
      });
      const r = ROOT_SEMI[ROOTS[bi]];
      [0, 7, 12, 7, 0, 7, 12, 7].forEach((s, k) => ev.push({ b: bi * 4 + k * .5, semi: r + s, vel: k % 4 === 0 ? .26 : .17, pan: -.18 }));
    });
    ev.sort((a, b) => a.b - b.b);
    EVENTS = ev;
  }
  function gliss(t, up = true) {
    const notes = [-12, -10, -8, -5, -3, 0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];
    (up ? notes : notes.slice().reverse()).forEach((s, i) => pluck(s, t + i * .034, .12 + i * .012, { pan: -.4 + i * .05 }));
  }
  function tick() {
    if (!playing) return;
    const ahead = ctx.currentTime + .45;
    let guard = 0;
    while (guard++ < 64) {
      const e = EVENTS[evIdx];
      const t = loopStart + e.b * SPB;
      if (t > ahead) break;
      if (t >= ctx.currentTime - .05) pluck(e.semi, t, e.vel, e);
      evIdx++;
      if (evIdx >= EVENTS.length) { evIdx = 0; loopStart += LOOP_BEATS * SPB; gliss(loopStart - .62, true); }
    }
  }
  function startMusic(delay = 0) {
    if (!init() || playing) return;
    if (!EVENTS) build();
    playing = true; evIdx = 0;
    const t0 = ctx.currentTime + delay;
    loopStart = t0 + .7;
    musicBus.gain.cancelScheduledValues(t0);
    musicBus.gain.setValueAtTime(0, t0);
    musicBus.gain.linearRampToValueAtTime(.62, t0 + 1.6);
    gliss(t0, true);
    clearInterval(timer); timer = setInterval(tick, 110); tick();
  }
  function setOn(v) {
    on = v; Store.set('sound', v);
    if (!ctx) return;
    const t = ctx.currentTime;
    master.gain.cancelScheduledValues(t); master.gain.setValueAtTime(master.gain.value, t);
    master.gain.linearRampToValueAtTime(v ? 1 : 0, t + .35);
    if (v) { ctx.resume && ctx.resume(); if (!playing) startMusic(.05); }
  }
  function noise(dur) {
    const len = Math.floor(ctx.sampleRate * dur), b = ctx.createBuffer(1, len, ctx.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    return b;
  }
  function burst(t, { dur = .1, type = 'bandpass', f = 1000, f2 = null, q = 1, vel = .5, decay = dur }) {
    const s = ctx.createBufferSource(); s.buffer = noise(dur + .02);
    const fl = ctx.createBiquadFilter(); fl.type = type; fl.frequency.setValueAtTime(f, t); if (f2) fl.frequency.exponentialRampToValueAtTime(f2, t + dur); fl.Q.value = q;
    const g = ctx.createGain(); g.gain.setValueAtTime(vel, t); g.gain.exponentialRampToValueAtTime(.001, t + decay);
    s.connect(fl); fl.connect(g); g.connect(sfxBus); s.start(t); s.stop(t + dur + .02);
  }
  function thump(t, f0 = 150, f1 = 52, vel = .9, dur = .28) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'sine'; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + .14);
    g.gain.setValueAtTime(vel, t); g.gain.exponentialRampToValueAtTime(.001, t + dur);
    o.connect(g); g.connect(sfxBus); o.start(t); o.stop(t + dur + .02);
  }
  function ping(t, f, vel = .12, dur = .5) {
    [1, 2.76, 5.4].forEach((m, i) => {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.frequency.value = f * m; g.gain.setValueAtTime(vel / (i + 1), t); g.gain.exponentialRampToValueAtTime(.001, t + dur / (i + 1));
      o.connect(g); g.connect(sfxBus); o.start(t); o.stop(t + dur);
    });
  }
  const ready = () => on && init() && ctx.state !== 'closed';
  return {
    unlock() { if (init() && ctx.resume) ctx.resume(); },
    get on() { return on; },
    get playing() { return playing; },
    setOn, startMusic,
    knock() {
      if (!ready()) return; const t = ctx.currentTime + .02;
      [0, .24].forEach(d => { thump(t + d, 170, 60, .95, .3); burst(t + d, { dur: .05, type: 'lowpass', f: 1400, vel: .5 }); ping(t + d, 610, .08, .35); });
    },
    tear() { if (!ready()) return; const t = ctx.currentTime; burst(t, { dur: .26, f: 1800, f2: 5200, q: 1.4, vel: .45, decay: .26 }); },
    stamp() { if (!ready()) return; const t = ctx.currentTime; thump(t, 120, 45, .85, .22); burst(t, { dur: .06, type: 'lowpass', f: 900, vel: .4 }); },
    pop() {
      if (!ready()) return; const t = ctx.currentTime;
      burst(t, { dur: .07, type: 'highpass', f: 500 + Math.random() * 700, vel: .5 + Math.random() * .3, decay: .06 });
      thump(t, 220, 70, .35, .1);
    },
    boom() { if (!ready()) return; const t = ctx.currentTime; thump(t, 120, 38, 1, .5); burst(t, { dur: .4, type: 'lowpass', f: 2200, f2: 300, vel: .7, decay: .4 }); },
    chime() { if (!ready()) return; const t = ctx.currentTime; [12, 16, 19, 24].forEach((s, i) => pluck(s, t + i * .09, .3, { dest: sfxBus, pan: -.2 + i * .15 })); },
    tick() { if (!ready()) return; ping(ctx.currentTime, 1500, .035, .08); },
    gliss() { if (!ready()) return; gliss(ctx.currentTime, true); },
  };
})();
