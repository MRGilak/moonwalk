/* ==========================================================================
   Live control demo: an LQR keeping a pendulum upright on a cart.
   --------------------------------------------------------------------------
   Plant (point-mass pole, θ measured from upright, positive = tilting right):
     M = 1.0 kg (cart), m = 0.2 kg (pole), l = 0.5 m, g = 9.81 m/s²,
     b = 0.1 N·s/m (cart friction), c = 0.002 N·m·s (pivot friction)

     (M+m) ẍ + m l cosθ θ̈ − m l sinθ θ̇² = u + F_ext − b ẋ
     m l cosθ ẍ + m l² θ̈ − m g l sinθ   = F_ext l cosθ − c θ̇
   (F_ext = a visitor pushing the pole tip). Integrated with fixed-step RK4 at
   1 kHz; the control force is held constant over each 1 ms step and
   saturated at ±U_MAX.

   LQR, designed offline (scipy.linalg.solve_continuous_are) on the model
   linearised at the upright equilibrium, state s = [x, ẋ, θ, θ̇]:
     A = [[0, 1,     0,      0],
          [0, -0.1,  -1.962, 0],
          [0, 0,     0,      1],
          [0, 0.2,   23.544, 0]]
     B = [0, 1, 0, -2]ᵀ
     Q = diag(10, 1, 60, 2),  R = 0.2
     K = [-7.0711, -8.5009, -57.2531, -12.2609]      (u = −K s)
     closed-loop poles: −7.71, −5.57, −1.42 ± 1.10j
   (The pivot friction c is left out of the design model; it only helps.)

   Swing-up (when the pole is far from upright): energy pumping in the style
   of Åström & Furuta. With E = ½ m l² θ̇² + m g l (cosθ − 1) (zero upright),
   dE/dt = −m l θ̇ cosθ ẍ (ignoring friction), so commanding the cart
   acceleration a = k_E · Ē · sign(θ̇ cosθ), Ē = E/(m g l) < 0, makes E
   rise monotonically to 0. A PD term on the cart position plus a soft wall
   near the ends keeps it on the track, and the desired acceleration is turned into a force with the exact
   (feedback-linearising) cart equation. LQR takes over inside a capture
   region; it hands back to swing-up past a wider angle (hysteresis).
   ========================================================================== */
(function () {
  'use strict';

  /* ---------------- Model + controller (no DOM; also used by tests) ---------------- */
  var P = { M: 1.0, m: 0.2, l: 0.5, g: 9.81, b: 0.1, c: 0.002 };
  var K = [-7.0711, -8.5009, -57.2531, -12.2609];
  var U_MAX = 25;          // N, actuator limit
  var TRACK = 1.2;         // m, travel of the cart centre; stiff bumpers beyond
  var DT = 0.001;          // s, physics + control step
  var CAPTURE_IN = 0.4;    // rad, swing-up -> LQR
  var CAPTURE_OUT = 0.9;   // rad, LQR -> swing-up
  var SW = { kE: 22, aMax: 7, kx: 7, kv: 4, wall: 0.85, kWall: 30 };

  function wrap(a) { return Math.atan2(Math.sin(a), Math.cos(a)); }
  function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }

  // Bumpers at the ends of the track: stiff spring-damper (part of the plant).
  function bumper(x, v) {
    var over = Math.abs(x) - TRACK;
    if (over <= 0) return 0;
    return -Math.sign(x) * (8000 * over) - 120 * v;
  }

  // State derivative. s = [x, v, th, w]; u = motor force; f = push at pole tip.
  function deriv(s, u, f) {
    var x = s[0], v = s[1], th = s[2], w = s[3];
    var M = P.M, m = P.m, l = P.l, g = P.g;
    var sn = Math.sin(th), cs = Math.cos(th);
    var Qx = u + f - P.b * v + bumper(x, v) + m * l * sn * w * w;
    var Qt = f * l * cs - P.c * w + m * g * l * sn;
    // [[M+m, m l cs], [m l cs, m l²]] [ẍ, θ̈]ᵀ = [Qx, Qt]ᵀ
    var a11 = M + m, a12 = m * l * cs, a22 = m * l * l;
    var det = a11 * a22 - a12 * a12;
    return [v, (Qx * a22 - a12 * Qt) / det, w, (a11 * Qt - a12 * Qx) / det];
  }

  function rk4(s, u, f, h) {
    var k1 = deriv(s, u, f);
    var s2 = [s[0] + h / 2 * k1[0], s[1] + h / 2 * k1[1], s[2] + h / 2 * k1[2], s[3] + h / 2 * k1[3]];
    var k2 = deriv(s2, u, f);
    var s3 = [s[0] + h / 2 * k2[0], s[1] + h / 2 * k2[1], s[2] + h / 2 * k2[2], s[3] + h / 2 * k2[3]];
    var k3 = deriv(s3, u, f);
    var s4 = [s[0] + h * k3[0], s[1] + h * k3[1], s[2] + h * k3[2], s[3] + h * k3[3]];
    var k4 = deriv(s4, u, f);
    return [
      s[0] + h / 6 * (k1[0] + 2 * k2[0] + 2 * k3[0] + k4[0]),
      s[1] + h / 6 * (k1[1] + 2 * k2[1] + 2 * k3[1] + k4[1]),
      s[2] + h / 6 * (k1[2] + 2 * k2[2] + 2 * k3[2] + k4[2]),
      s[3] + h / 6 * (k1[3] + 2 * k2[3] + 2 * k3[3] + k4[3])
    ];
  }

  function energy(th, w) { // normalised: 0 upright, -2 hanging still
    return 0.5 * P.l * w * w / P.g + Math.cos(th) - 1;
  }

  function lqr(s) {
    var th = wrap(s[2]);
    return -(K[0] * s[0] + K[1] * s[1] + K[2] * th + K[3] * s[3]);
  }

  function swingUp(s) {
    var x = s[0], v = s[1], th = s[2], w = s[3];
    var sn = Math.sin(th), cs = Math.cos(th);
    var dir = w * cs;
    var sgn = Math.abs(dir) < 1e-3 ? 1 : Math.sign(dir);   // kick it if resting at the bottom
    var a = clamp(SW.kE * energy(th, w), -SW.aMax, SW.aMax) * sgn;
    a = a - SW.kx * x - SW.kv * v;
    // Soft wall: brake hard as the cart nears the ends of the track.
    var over = Math.abs(x) - SW.wall;
    if (over > 0) a -= Math.sign(x) * SW.kWall * over + (x * v > 0 ? 2 * v : 0);
    a = clamp(a, -SW.aMax, SW.aMax);
    // Force that produces cart acceleration a (from the exact equations, f = 0).
    var M = P.M, m = P.m, l = P.l, g = P.g;
    return (M + m * sn * sn) * a + P.b * v - m * l * w * w * sn + m * g * sn * cs - P.c * w * cs / l;
  }

  function Sim() { this.reset(); }
  Sim.prototype.reset = function () {
    this.s = [0, 0, 0.12, 0];
    this.mode = 'lqr';     // 'lqr' | 'swing' | 'off'
    this.enabled = true;
    this.u = 0;
    this.push = 0;         // N, visitor force at the tip
    this.t = 0;
  };
  Sim.prototype.step = function () {
    var s = this.s;
    var th = Math.abs(wrap(s[2]));
    if (!this.enabled) this.mode = 'off';
    else if (this.mode === 'off') this.mode = th < CAPTURE_IN ? 'lqr' : 'swing';
    else if (this.mode === 'lqr' && th > CAPTURE_OUT) this.mode = 'swing';
    else if (this.mode === 'swing' && th < CAPTURE_IN && Math.abs(s[3]) < 4) this.mode = 'lqr';

    var u = this.mode === 'lqr' ? lqr(s) : this.mode === 'swing' ? swingUp(s) : 0;
    this.u = clamp(u, -U_MAX, U_MAX);
    this.s = rk4(s, this.u, this.push, DT);
    this.t += DT;
  };
  // Instant push on the pole: change of angular velocity (rad/s).
  Sim.prototype.kick = function (dw) { this.s[3] += dw; };

  var core = { P: P, K: K, SW: SW, U_MAX: U_MAX, TRACK: TRACK, DT: DT, Sim: Sim, wrap: wrap, energy: energy };
  if (typeof module !== 'undefined' && module.exports) { module.exports = core; return; }
  if (typeof document === 'undefined') return;

  /* ---------------- Browser UI ---------------- */
  var root = document.querySelector('[data-control-demo]');
  if (!root) return;

  var canvas = root.querySelector('[data-cd-canvas]');
  var plot = root.querySelector('[data-cd-plot]');
  var ctx = canvas.getContext('2d');
  var pctx = plot.getContext('2d');
  var out = {
    th: root.querySelector('[data-cd-theta]'),
    x: root.querySelector('[data-cd-x]'),
    u: root.querySelector('[data-cd-u]'),
    mode: root.querySelector('[data-cd-mode]'),
    live: root.querySelector('[data-cd-live]')
  };
  var btnPower = root.querySelector('[data-cd-power]');
  var btnStart = root.querySelector('[data-cd-start]');
  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  var CART_HALF = 0.16;         // m, half the drawn cart width
  var drag = { active: false, px: 0, sx: 0, t0: 0 };
  var sim = new Sim();
  var HIST = 6;                 // seconds of history in the plot
  var hist = [];                // {t, th, u}
  var colors = {};
  var running = false, visible = false, started = !reduceMotion;
  var last = 0, raf = 0, lastHist = 0, lastReadout = 0, lastLive = 0, lastMode = '';

  function readColors() {
    var cs = getComputedStyle(root);
    var get = function (n, d) { return (cs.getPropertyValue(n) || '').trim() || d; };
    colors = {
      accent: get('--accent', '#6f86ff'),
      text: get('--text-strong', '#e8ecf3'),
      muted: get('--text-secondary', '#9ca3af'),
      stroke: get('--stroke-strong', 'rgba(255,255,255,0.14)'),
      surface: get('--surface-solid', '#20242c'),
      warn: '#f5a05a'
    };
  }
  readColors();
  new MutationObserver(readColors).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

  // HiDPI canvas sizing
  function fit(c, g) {
    var r = c.getBoundingClientRect();
    var dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    var w = Math.max(1, Math.round(r.width * dpr)), h = Math.max(1, Math.round(r.height * dpr));
    if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { w: r.width, h: r.height };
  }
  var view = { w: 0, h: 0, scale: 100, cx: 0, ground: 0 };
  function layout() {
    var d = fit(canvas, ctx);
    fit(plot, pctx);
    view.w = d.w; view.h = d.h;
    view.scale = Math.min(d.w / (2 * (TRACK + CART_HALF) + 0.25), d.h / 1.35);
    view.cx = d.w / 2;
    view.ground = d.h * 0.55;
    draw(); drawPlot();
  }
  new ResizeObserver(layout).observe(canvas);

  function toScreen(x, y) { return [view.cx + x * view.scale, view.ground - y * view.scale]; }
  function tip() {
    var s = sim.s;
    return toScreen(s[0] + P.l * Math.sin(s[2]), 0.12 + P.l * Math.cos(s[2]));
  }

  function roundRect(g, x, y, w, h, r) {
    g.beginPath();
    g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
  }

  function draw() {
    var g = ctx, s = sim.s, sc = view.scale;
    g.clearRect(0, 0, view.w, view.h);

    // track + bumpers
    var edge = TRACK + CART_HALF + 0.01;   // where the cart body meets the bumper
    var a = toScreen(-edge, 0), b = toScreen(edge, 0);
    g.strokeStyle = colors.stroke; g.lineWidth = 2; g.lineCap = 'round';
    g.beginPath(); g.moveTo(a[0], a[1] + 0.06 * sc); g.lineTo(b[0], b[1] + 0.06 * sc); g.stroke();
    g.fillStyle = colors.muted;
    [a, b].forEach(function (p) { roundRect(g, p[0] - 3, p[1] - 0.06 * sc, 6, 0.14 * sc, 3); g.fill(); });
    // centre tick
    var c0 = toScreen(0, 0);
    g.strokeStyle = colors.stroke; g.beginPath(); g.moveTo(c0[0], c0[1] + 0.1 * sc); g.lineTo(c0[0], c0[1] + 0.16 * sc); g.stroke();

    // cart
    var cart = toScreen(s[0], 0);
    var cw = 2 * CART_HALF * sc, ch = 0.12 * sc;
    g.fillStyle = colors.surface; g.strokeStyle = colors.text; g.lineWidth = 1.5;
    roundRect(g, cart[0] - cw / 2, cart[1] - ch + 0.02 * sc, cw, ch, Math.min(8, ch / 3));
    g.fill(); g.stroke();
    g.fillStyle = colors.text;
    [-1, 1].forEach(function (k) {
      g.beginPath(); g.arc(cart[0] + k * cw * 0.3, cart[1] + 0.035 * sc, 0.03 * sc, 0, Math.PI * 2); g.fill();
    });

    // control force arrow
    if (Math.abs(sim.u) > 0.2) {
      var len = sim.u / U_MAX * 0.45 * sc;
      var y = cart[1] - ch * 0.45;
      var x0 = cart[0] + Math.sign(sim.u) * cw / 2;
      g.strokeStyle = colors.accent; g.fillStyle = colors.accent; g.lineWidth = 3;
      g.beginPath(); g.moveTo(x0, y); g.lineTo(x0 + len, y); g.stroke();
      g.beginPath(); g.moveTo(x0 + len + Math.sign(len) * 7, y); g.lineTo(x0 + len, y - 5); g.lineTo(x0 + len, y + 5); g.closePath(); g.fill();
    }

    // pole
    var pivot = toScreen(s[0], 0.12), t = tip();
    g.strokeStyle = sim.mode === 'off' ? colors.muted : colors.text;
    g.lineWidth = Math.max(4, 0.03 * sc);
    g.beginPath(); g.moveTo(pivot[0], pivot[1]); g.lineTo(t[0], t[1]); g.stroke();
    g.fillStyle = sim.mode === 'swing' ? colors.warn : colors.accent;
    g.beginPath(); g.arc(t[0], t[1], Math.max(9, 0.055 * sc), 0, Math.PI * 2); g.fill();
    g.fillStyle = colors.text;
    g.beginPath(); g.arc(pivot[0], pivot[1], 4, 0, Math.PI * 2); g.fill();

    // visitor push
    if (drag.active) {
      g.strokeStyle = colors.warn; g.lineWidth = 2; g.setLineDash([5, 4]);
      g.beginPath(); g.moveTo(t[0], t[1]); g.lineTo(drag.px, t[1]); g.stroke();
      g.setLineDash([]);
    }
  }

  function drawPlot() {
    var g = pctx, r = plot.getBoundingClientRect(), w = r.width, h = r.height;
    g.clearRect(0, 0, w, h);
    var mid = h / 2;
    g.strokeStyle = colors.stroke; g.lineWidth = 1;
    g.beginPath(); g.moveTo(0, mid); g.lineTo(w, mid); g.stroke();
    if (hist.length < 2) return;
    var t1 = hist[hist.length - 1].t, t0 = t1 - HIST;
    function line(key, scale, color) {
      g.strokeStyle = color; g.lineWidth = 1.75; g.beginPath();
      for (var i = 0; i < hist.length; i++) {
        var p = hist[i];
        var px = (p.t - t0) / HIST * w;
        var py = mid - clamp(p[key] / scale, -1, 1) * (h / 2 - 4);
        if (i === 0) g.moveTo(px, py); else g.lineTo(px, py);
      }
      g.stroke();
    }
    line('u', U_MAX, colors.muted);
    line('th', Math.PI, colors.accent);
  }

  var MODE_LABEL = { lqr: 'LQR', swing: 'Swing-up', off: 'Off' };
  function readouts(now) {
    if (now - lastReadout < 100) return;
    lastReadout = now;
    var s = sim.s;
    out.th.textContent = (wrap(s[2]) * 180 / Math.PI).toFixed(1) + '°';
    out.x.textContent = s[0].toFixed(2) + ' m';
    out.u.textContent = sim.u.toFixed(1) + ' N';
    out.mode.textContent = MODE_LABEL[sim.mode];
    out.mode.setAttribute('data-mode', sim.mode);
    // Screen-reader summary: only when the mode changes, at most every 3 s.
    if (sim.mode !== lastMode && now - lastLive > 3000) {
      lastMode = sim.mode; lastLive = now;
      out.live.textContent = sim.mode === 'lqr' ? 'Pendulum balanced by the LQR controller.'
        : sim.mode === 'swing' ? 'Pendulum fell; swinging it back up.'
        : 'Controller off; the pendulum falls.';
    }
  }

  function frame(now) {
    raf = 0;
    if (!running) return;
    var elapsed = Math.min((now - last) / 1000, 0.05);   // cap catch-up after stalls
    last = now;
    var n = Math.round(elapsed / DT);
    for (var i = 0; i < n; i++) {
      // spring from the pole tip to the finger: 20 N/m, at most ±8 N
      if (drag.active) sim.push = clamp((drag.px - tip()[0]) / view.scale * 20, -8, 8);
      sim.step();
    }
    if (sim.t - lastHist > 0.02) {
      lastHist = sim.t;
      hist.push({ t: sim.t, th: wrap(sim.s[2]), u: sim.u });
      while (hist.length && hist[0].t < sim.t - HIST) hist.shift();
    }
    draw(); drawPlot(); readouts(now);
    raf = requestAnimationFrame(frame);
  }

  function update() {
    var should = started && visible && !document.hidden;
    if (should && !running) { running = true; last = performance.now(); raf = requestAnimationFrame(frame); }
    if (!should && running) { running = false; if (raf) cancelAnimationFrame(raf); raf = 0; }
  }
  new IntersectionObserver(function (es) { visible = es[0].isIntersecting; update(); }, { threshold: 0.05 }).observe(root);
  document.addEventListener('visibilitychange', update);

  function begin() {
    if (started) return;
    started = true;
    if (btnStart) btnStart.hidden = true;
    update();
  }
  if (btnStart) {
    btnStart.hidden = started;
    btnStart.addEventListener('click', begin);
  }

  // Buttons
  root.querySelectorAll('[data-cd-action]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      begin();
      var a = btn.getAttribute('data-cd-action');
      if (a === 'left') sim.kick(-2.2);
      else if (a === 'right') sim.kick(2.2);
      else if (a === 'knock') sim.kick(sim.s[3] >= 0 ? 9 : -9);
      else if (a === 'reset') { var en = sim.enabled; sim.reset(); sim.enabled = en; hist.length = 0; }
    });
  });
  btnPower.addEventListener('click', function () {
    begin();
    sim.enabled = !sim.enabled;
    btnPower.setAttribute('aria-pressed', sim.enabled ? 'true' : 'false');
    btnPower.querySelector('[data-cd-power-label]').textContent = sim.enabled ? 'on' : 'off';
  });

  // Keyboard on the canvas
  canvas.addEventListener('keydown', function (e) {
    if (e.key === 'ArrowLeft') { begin(); sim.kick(-2.2); e.preventDefault(); }
    else if (e.key === 'ArrowRight') { begin(); sim.kick(2.2); e.preventDefault(); }
  });

  // Pointer: drag to push the tip; a quick tap pushes it away from the finger.
  function localX(e) { return e.clientX - canvas.getBoundingClientRect().left; }
  canvas.addEventListener('pointerdown', function (e) {
    begin();
    drag.active = true; drag.px = drag.sx = localX(e); drag.t0 = performance.now();
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove', function (e) { if (drag.active) drag.px = localX(e); });
  function endDrag(e) {
    if (!drag.active) return;
    drag.active = false; sim.push = 0;
    var moved = Math.abs(localX(e) - drag.sx);
    if (moved < 6 && performance.now() - drag.t0 < 350) {
      sim.kick(localX(e) < tip()[0] ? 2.2 : -2.2);   // tap: push away from the finger
    }
  }
  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', endDrag);

  layout();
  readouts(performance.now() + 1000);
})();
