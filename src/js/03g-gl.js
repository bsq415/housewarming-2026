/* ===== WebGL 开门转场：门缝金光爆散 + 镜头穿过门洞 ===== */
const GLDoor = (() => {
  const VS = `
attribute vec4 aA; attribute vec4 aB;
uniform float uT, uDolly, uF, uAspect, uH; uniform vec3 uO;
varying float vA; varying float vS;
void main(){
  float t = max(uT - aB.y, 0.0);
  vec3 p;
  if (aB.z < 0.5) {
    float e = 1.0 - exp(-t * 2.4);
    p = uO + aA.xyz * aA.w * e;
    p.y -= 0.22 * t * t;
    vA = smoothstep(0.0, 0.06, t) * (1.0 - smoothstep(1.5, 2.7, uT));
  } else {
    p = aA.xyz + vec3(0.0, 0.0, uT * 0.6);
    vA = smoothstep(0.35, 1.1, uT) * (1.0 - smoothstep(2.5, 3.1, uT)) * 0.8;
  }
  p.z += uDolly;
  float z = -p.z;
  if (z < 0.08) { gl_Position = vec4(3.0, 3.0, 0.0, 1.0); gl_PointSize = 0.0; vA = 0.0; return; }
  gl_Position = vec4(p.x * uF / uAspect, p.y * uF, 0.0, z);
  gl_PointSize = min(aB.x * uH * 0.011 / z, 72.0);
  vA *= 0.62 + 0.38 * sin(uT * 17.0 + aB.w * 53.0);
  vS = aB.w;
}`;
  const FS = `
precision mediump float;
varying float vA; varying float vS;
void main(){
  vec2 c = gl_PointCoord - 0.5; float d = length(c);
  float a = smoothstep(0.5, 0.0, d); a = a * a * vA;
  vec3 col = mix(vec3(1.0, 0.72, 0.30), vec3(1.0, 0.95, 0.80), smoothstep(0.55, 0.95, vS));
  gl_FragColor = vec4(col * a, a);
}`;
  const VS2 = `attribute vec2 aP; void main(){ gl_Position = vec4(aP, 0.0, 1.0); }`;
  const FS2 = `
precision mediump float;
uniform vec2 uC; uniform float uI, uT, uH;
void main(){
  vec2 p = (gl_FragCoord.xy - uC) / uH;
  float d = length(p * vec2(1.0, 0.75));
  float ang = atan(p.y, p.x);
  float rays = 0.72 + 0.28 * sin(ang * 16.0 + uT * 0.9) * sin(ang * 7.0 - uT * 0.6);
  float g = uI * (1.1 * exp(-d * d * 10.0) + 0.45 * exp(-d * 2.6) * rays);
  vec3 col = mix(vec3(1.0, 0.62, 0.25), vec3(1.0, 0.93, 0.78), clamp(exp(-d * 4.0), 0.0, 1.0)) * g;
  gl_FragColor = vec4(col, clamp(g, 0.0, 1.0));
}`;
  function compile(gl, type, src) { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; }
  function program(gl, vs, fs) { const p = gl.createProgram(); gl.attachShader(p, compile(gl, gl.VERTEX_SHADER, vs)); gl.attachShader(p, compile(gl, gl.FRAGMENT_SHADER, fs)); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p)); return p; }

  function play(rect) {
    if (REDUCED) return false;
    const cv = document.createElement('canvas');
    cv.className = 'gl-door'; cv.setAttribute('aria-hidden', 'true');
    let gl = null;
    try { gl = cv.getContext('webgl', { premultipliedAlpha: true, alpha: true, antialias: false, powerPreference: 'high-performance' }); } catch (e) { }
    if (!gl) return false;
    const DPR = Math.min(1.5, window.devicePixelRatio || 1), W = innerWidth, H = innerHeight;
    cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR);
    let P1, P2;
    try { P1 = program(gl, VS, FS); P2 = program(gl, VS2, FS2); } catch (e) { return false; }
    document.body.appendChild(cv);

    const small = W < 700;
    const NB = small ? 520 : 900, ND = small ? 480 : 850, N = NB + ND;
    const A = new Float32Array(N * 4), B = new Float32Array(N * 4);
    for (let i = 0; i < N; i++) {
      if (i < NB) {
        // 门缝里喷出的金粉：以竖缝为主的扁平爆散，略向镜头飞
        const th = rand(0, Math.PI * 2), ph = Math.acos(rand(-1, 1));
        let dx = Math.sin(ph) * Math.cos(th), dy = Math.sin(ph) * Math.sin(th) * 1.25, dz = Math.cos(ph) * .6 + .55;
        A.set([dx, dy, dz, rand(.6, 3.4) * (Math.random() < .2 ? 1.6 : 1)], i * 4);
        B.set([rand(1.2, 3.6), rand(0, .35), 0, Math.random()], i * 4);
      } else {
        // 门洞后的光尘隧道：镜头推进时迎面流过
        const r = rand(.5, 3.6), a = rand(0, Math.PI * 2);
        A.set([Math.cos(a) * r, Math.sin(a) * r * .8, rand(-28, -6), 0], i * 4);
        B.set([rand(.9, 2.6), 0, 1, Math.random()], i * 4);
      }
    }
    const bufA = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, bufA); gl.bufferData(gl.ARRAY_BUFFER, A, gl.STATIC_DRAW);
    const bufB = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, bufB); gl.bufferData(gl.ARRAY_BUFFER, B, gl.STATIC_DRAW);
    const tri = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, tri); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const L1 = { aA: gl.getAttribLocation(P1, 'aA'), aB: gl.getAttribLocation(P1, 'aB') };
    const U1 = n => gl.getUniformLocation(P1, n), U2 = n => gl.getUniformLocation(P2, n);
    const u1 = { uT: U1('uT'), uDolly: U1('uDolly'), uF: U1('uF'), uAspect: U1('uAspect'), uH: U1('uH'), uO: U1('uO') };
    const u2 = { uC: U2('uC'), uI: U2('uI'), uT: U2('uT'), uH: U2('uH') }, aP = gl.getAttribLocation(P2, 'aP');

    const F = 1 / Math.tan(30 * Math.PI / 180), aspect = W / H, Z0 = 6;
    const cx = rect.left + rect.width / 2, cy = rect.top + rect.height * .52;
    const nx = cx / W * 2 - 1, ny = 1 - cy / H * 2;
    const origin = [nx * Z0 * aspect / F, ny * Z0 / F, -Z0];
    gl.viewport(0, 0, cv.width, cv.height);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
    const sm = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
    const t0 = performance.now(); let alive = true;
    function frame(now) {
      if (!alive) return;
      const t = (now - t0) / 1000;
      if (t > 3.3) { stop(); return; }
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      // 光晕
      const I = sm(0, 1.1, t) * .75 + sm(1.0, 1.6, t) * .9 - sm(1.7, 3.0, t) * 1.65;
      gl.useProgram(P2);
      gl.bindBuffer(gl.ARRAY_BUFFER, tri); gl.enableVertexAttribArray(aP); gl.vertexAttribPointer(aP, 2, gl.FLOAT, false, 0, 0);
      gl.uniform2f(u2.uC, cx * DPR, (H - cy) * DPR); gl.uniform1f(u2.uI, Math.max(0, I)); gl.uniform1f(u2.uT, t); gl.uniform1f(u2.uH, H * DPR);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.disableVertexAttribArray(aP);
      // 粒子
      gl.useProgram(P1);
      gl.bindBuffer(gl.ARRAY_BUFFER, bufA); gl.enableVertexAttribArray(L1.aA); gl.vertexAttribPointer(L1.aA, 4, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, bufB); gl.enableVertexAttribArray(L1.aB); gl.vertexAttribPointer(L1.aB, 4, gl.FLOAT, false, 0, 0);
      const dolly = Math.pow(sm(1.05, 2.5, t), 1.6) * 9.5;
      gl.uniform1f(u1.uT, t); gl.uniform1f(u1.uDolly, dolly); gl.uniform1f(u1.uF, F); gl.uniform1f(u1.uAspect, aspect); gl.uniform1f(u1.uH, H * DPR);
      gl.uniform3f(u1.uO, origin[0], origin[1], origin[2]);
      gl.drawArrays(gl.POINTS, 0, N);
      cv.style.opacity = String(1 - sm(2.6, 3.3, t));
      requestAnimationFrame(frame);
    }
    function stop() {
      alive = false;
      try { const ext = gl.getExtension('WEBGL_lose_context'); ext && ext.loseContext(); } catch (e) { }
      cv.remove();
    }
    requestAnimationFrame(frame);
    return true;
  }
  return { play };
})();
