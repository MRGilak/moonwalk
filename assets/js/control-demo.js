/*
  Live quadruped control demo (home page).
  Markup: _includes/control_demo.html  ·  Styles: _sass/control-demo.scss
  Full explanation: _dev/quadruped-demo.md

  A planar (side-view) quadruped, simulated at 500 Hz:

  - Gait scheduler: one clock phase φ ∈ [0,1) per stride, a phase offset per
    leg and a duty factor (fraction of the stride a foot is on the ground).
    Walk, trot, pace, bound, transverse gallop and pronk differ only in those
    numbers. Switching gaits blends them over ~0.5 s.
  - Body height and pitch are prescribed from the schedule: with n feet down
    the legs carry n/(4·duty) of the weight, so the vertical acceleration is
    g·(n/(4·duty) − 1); integrated twice (kept periodic) it gives the bob and,
    in pronk/bound/gallop, the hops. Pitch likewise from front/hind imbalance.
  - Horizontal motion is simulated: each planted leg carries g/(4·duty) and
    pushes along its axis, so it adds g/(4·duty)·(x_hip − x_foot)/z_hip to
    the forward acceleration (an inverted pendulum about the foot).
  - Swing feet land at x_hip(touchdown) + neutral point + k_v·(v − v_target)
    + integral trim (Raibert-style), where the neutral point is the
    inverted-pendulum version of v·T_stance/2.
  - Stance servo: the controller may shift weight between planted legs to
    add k_s·(v_target − v), limited to what those legs' geometry allows.
  - Controller off: only the neutral point is kept (no feedback at all).

  In Node, only the simulator core is exported (used for headless tests).
*/
(function () {
  'use strict';

  var G = 9.81;
  var H0 = 0.28;        // nominal hip height, m
  var L1 = 0.2, L2 = 0.2, REACH = 0.39;
  var HIPX = 0.19;      // hip distance from body centre, m
  var DT = 0.002;
  var SWING_H = 0.07;   // swing foot apex, m
  var KV = 0.04;        // Raibert speed feedback gain, s
  var KS = 4;           // stance speed servo gain, 1/s
  var KI = 0.03;        // slow integral trim on the foothold, m/(m/s)/s
  var MAX_OFF = 0.21;   // max foothold offset from the hip, m
    var SIDE = [1, 1, -1, -1];            // LF, RF front; LH, RH hind
  var LEGS = ['LF', 'RF', 'LH', 'RH'];

  // off = phase at which each leg's stance starts, order LF, RF, LH, RH.
  var GAITS = {
    walk:   { name: 'Walk',   T: 0.80, duty: 0.75, off: [0.25, 0.75, 0.00, 0.50] },
    trot:   { name: 'Trot',   T: 0.45, duty: 0.55, off: [0.00, 0.50, 0.50, 0.00] },
    pace:   { name: 'Pace',   T: 0.45, duty: 0.55, off: [0.00, 0.50, 0.00, 0.50] },
    bound:  { name: 'Bound',  T: 0.38, duty: 0.40, off: [0.00, 0.00, 0.50, 0.50] },
    gallop: { name: 'Gallop', T: 0.38, duty: 0.38, off: [0.45, 0.55, 0.00, 0.10] },
    pronk:  { name: 'Pronk',  T: 0.42, duty: 0.35, off: [0.00, 0.00, 0.00, 0.00] }
  };
  // Fastest target speed per gait: the neutral foothold must stay well inside reach.
  Object.keys(GAITS).forEach(function (k) {
    var g = GAITS[k];
    g.vmax = Math.min(1.6, Math.floor(2 * 0.13 / (g.duty * g.T) * 20) / 20);
  });

  function frac(a) { return a - Math.floor(a); }
  function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }

  // Body height and pitch over one stride, from the gait schedule alone.
  // With n legs down the legs carry n/(4·duty) of the weight, so the body's
  // vertical acceleration is g·(n/(4·duty) − 1); integrating twice gives the
  // periodic bob (and, for pronk/bound/gallop, the flight hops). Pitch comes
  // the same way from the front/hind imbalance. Kept periodic, so it never drifts.
  var NP = 240;
  function profile(c) {
    var a = new Float64Array(NP), b = new Float64Array(NP), nSum = 0, nCnt = 0;
    for (var k = 0; k < NP; k++) {
      var ph = k / NP, n = 0, sd = 0;
      for (var i = 0; i < 4; i++) if (frac(ph - c.off[i]) < c.duty) { n++; sd += SIDE[i]; }
      a[k] = G * (n / (4 * c.duty) - 1);
      b[k] = 0.5 * G * sd / (4 * c.duty);
      nSum += n * n; nCnt += n;   // legs down, as seen by a leg that is down
    }
    function twice(acc) {
      var dt = c.T / NP, v = new Float64Array(NP), x = new Float64Array(NP), m = 0, k;
      for (k = 1; k < NP; k++) v[k] = v[k - 1] + acc[k - 1] * dt;
      for (k = 0; k < NP; k++) m += v[k] / NP;
      for (k = 0; k < NP; k++) v[k] -= m;
      for (k = 1; k < NP; k++) x[k] = x[k - 1] + v[k - 1] * dt;
      var drift = x[NP - 1] + v[NP - 1] * dt - x[0];
      m = 0;
      for (k = 0; k < NP; k++) { x[k] -= drift * k / NP; m += x[k] / NP; }
      for (k = 0; k < NP; k++) x[k] -= m;
      return x;
    }
    // Pendulum rate the body feels while a foot is planted: ω² = n·F_leg / h0.
    var omega = Math.sqrt((nCnt ? nSum / nCnt : 1) * G / (4 * c.duty) / H0);
    // Feet that land together act as one support; the support point jumps every
    // tau = T_stance / (supports down at once), e.g. a quarter stride in a walk.
    var groups = [];
    c.off.forEach(function (o) {
      if (!groups.some(function (q) { return Math.abs(frac(o - q + 0.5) - 0.5) < 0.03; })) groups.push(o);
    });
    var tau = c.duty * c.T / Math.max(1, groups.length * c.duty);
    return { z: twice(a), th: twice(b), omega: omega, tau: tau };
  }
  function sample(arr, ph) {
    var f = frac(ph) * NP, k = Math.floor(f), t = f - k;
    return arr[k % NP] * (1 - t) + arr[(k + 1) % NP] * t;
  }

  function Sim() { this.reset(); }
  Sim.prototype.reset = function (gait, vd) {
    this.gait = gait || this.gait || 'trot';
    var g = GAITS[this.gait];
    this.vd = vd != null ? vd : (this.vd != null ? Math.min(this.vd, g.vmax) : 0.5);
    this.ctrl = this.ctrl !== false;
    this.cur = { T: g.T, duty: g.duty, off: g.off.slice() };
    this.prof = profile(this.cur);
    this.blendSteps = 0;
    this.x = 0; this.v = this.vd; this.phi = 0; this.t = 0;
    this.pth = 0; this.pw = 0;              // pitch disturbance from pushes
    this.integ = 0;                         // integral of the speed error (foothold trim)
    this.z = H0 + sample(this.prof.z, 0);
    this.th = sample(this.prof.th, 0);
    this.feet = [];
    for (var i = 0; i < 4; i++) {
      var hx = this.hipX(i);
      this.feet.push({ x: hx, z: 0, x0: hx, tx: hx, stance: true, contact: true });
    }
  };
  Sim.prototype.hipX = function (i) { return this.x + SIDE[i] * HIPX * Math.cos(this.th); };
  Sim.prototype.hipZ = function (i) { return this.z + SIDE[i] * HIPX * Math.sin(this.th); };
  Sim.prototype.setGait = function (name) {
    if (!GAITS[name]) return;
    this.gait = name;
    this.vd = Math.min(this.vd, GAITS[name].vmax);
  };
  Sim.prototype.push = function (dir) {
    var dv = dir * this.pushSize();
    this.v += dv; this.pw -= dv * 0.8;
  };
  // A slow walk takes short steps, so it gets a gentler shove.
  Sim.prototype.pushSize = function () { return Math.min(0.5, 0.12 + 0.4 * GAITS[this.gait].vmax); };

  Sim.prototype.step = function () {
    var tg = GAITS[this.gait], c = this.cur, k = Math.min(1, DT * 4), moving = false;
    if (Math.abs(tg.T - c.T) > 1e-4 || Math.abs(tg.duty - c.duty) > 1e-4) moving = true;
    c.T += (tg.T - c.T) * k;
    c.duty += (tg.duty - c.duty) * k;
    for (var j = 0; j < 4; j++) {
      var dOff = frac(tg.off[j] - c.off[j] + 0.5) - 0.5;
      if (Math.abs(dOff) > 1e-4) moving = true;
      c.off[j] = frac(c.off[j] + dOff * k);
    }
    if (moving && ++this.blendSteps % 15 === 0) this.prof = profile(c);
    else if (!moving && this.blendSteps) { this.blendSteps = 0; this.prof = profile(c); }
    this.phi = frac(this.phi + DT / c.T);
    if (this.ctrl) this.integ = clamp(this.integ + KI * (this.v - this.vd) * DT, -0.04, 0.04);

    this.pw += (-80 * this.pth - 10 * this.pw) * DT;
    this.pth += this.pw * DT;
    this.z = H0 + sample(this.prof.z, this.phi);
    this.th = sample(this.prof.th, this.phi) + this.pth;

    var d = c.duty, Tst = d * c.T, Fx = 0, Fleg = G / (4 * d), nDown = 0, lo = Infinity, hi = -Infinity;
    for (var i = 0; i < 4; i++) {
      var f = this.feet[i];
      var p = frac(this.phi - c.off[i]);
      var stance = p < d;
      var hx = this.hipX(i), hz = this.hipZ(i);
      if (stance && !f.stance) { f.stance = true; f.z = 0; }          // touchdown where the foot is
      else if (!stance && f.stance) { f.stance = false; f.x0 = f.x; } // liftoff

      if (!stance) {
        var s = (p - d) / (1 - d);
        var trem = (1 - p) * c.T;
        // neutral point of an inverted pendulum (symmetric stance) + Raibert feedback
        var w = this.prof.omega, tau = this.prof.tau;
        var off = this.v * (Tst - tau) / 2 + this.v / w * Math.tanh(w * tau / 2)
          + (this.ctrl ? KV * (this.v - this.vd) + this.integ : 0);
        f.tx = hx + this.v * trem + clamp(off, -MAX_OFF, MAX_OFF);
        var e = s * s * (3 - 2 * s);
        f.x = f.x0 + (f.tx - f.x0) * e;
        f.z = SWING_H * Math.sin(Math.PI * s);
        f.contact = false;
      } else {
        var dx = hx - f.x;
        nDown++;
        f.contact = dx * dx + hz * hz < REACH * REACH;
        // leg pushes along its axis: horizontal = vertical · (x_hip − x_foot) / z_hip
        var ratio = clamp(dx, -0.3, 0.3) / hz;
        Fx += Fleg * ratio;
        if (ratio < lo) lo = ratio;
        if (ratio > hi) hi = ratio;
      }
    }
    // Stance-leg speed servo: the controller shifts weight between the planted
    // legs (as force-based quadruped controllers do). It can only reach what
    // putting all the load on the most forward- or backward-leaning leg gives.
    if (this.ctrl && nDown) {
      var load = Fleg * nDown;
      Fx = clamp(Fx + KS * (this.vd - this.v), load * lo, load * hi);
    }
    this.v = clamp(this.v + Fx * DT, -0.8, tg.vmax + 0.4);
    this.x += this.v * DT;
    this.t += DT;
  };

  var core = { Sim: Sim, GAITS: GAITS, LEGS: LEGS, DT: DT, H0: H0, REACH: REACH, MAX_OFF: MAX_OFF };
  if (typeof module !== 'undefined' && module.exports) { module.exports = core; return; }

  /* ---------------- Browser UI ---------------- */
  var root = document.querySelector('[data-control-demo]');
  if (!root) return;

  var canvas = root.querySelector('[data-cd-canvas]');
  var feetCv = root.querySelector('[data-cd-feet]');
  var speedCv = root.querySelector('[data-cd-speed]');
  var ctx = canvas.getContext('2d');
  var fctx = feetCv.getContext('2d');
  var sctx = speedCv.getContext('2d');
  var out = {
    v: root.querySelector('[data-cd-v]'),
    vd: root.querySelector('[data-cd-vd-read]'),
    freq: root.querySelector('[data-cd-freq]'),
    duty: root.querySelector('[data-cd-duty]'),
    live: root.querySelector('[data-cd-live]'),
    slider: root.querySelector('[data-cd-vd]'),
    sliderOut: root.querySelector('[data-cd-vd-out]')
  };
  var btnPower = root.querySelector('[data-cd-power]');
  var btnStart = root.querySelector('[data-cd-start]');
  var gaitBtns = root.querySelectorAll('[data-cd-gait]');
  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  var LEG_COLORS = ['#7c9bff', '#34c3b0', '#f5a05a', '#cf86e0'];  // LF, RF, LH, RH
  var sim = new Sim();
  var FEET_HIST = 3, SPEED_HIST = 6;
  var hist = [];          // {t, v, vd, c: [bool x4]}
  var colors = {};
  var camX = 0;
  var running = false, visible = false, started = !reduceMotion;
  var last = 0, raf = 0, lastHist = 0, lastReadout = 0;

  function readColors() {
    var cs = getComputedStyle(root);
    var get = function (n, dflt) { return (cs.getPropertyValue(n) || '').trim() || dflt; };
    colors = {
      accent: get('--accent', '#6f86ff'),
      text: get('--text-strong', '#e8ecf3'),
      muted: get('--text-secondary', '#9ca3af'),
      stroke: get('--stroke-strong', 'rgba(255,255,255,0.14)'),
      surface: get('--surface-solid', '#20242c'),
      light: document.documentElement.getAttribute('data-theme') === 'light'
    };
  }
  readColors();
  new MutationObserver(function () { readColors(); drawAll(); })
    .observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

  function fit(c, g) {
    var r = c.getBoundingClientRect();
    var dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    var w = Math.max(1, Math.round(r.width * dpr)), h = Math.max(1, Math.round(r.height * dpr));
    if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { w: r.width, h: r.height };
  }
  var view = { w: 0, h: 0, scale: 300, ground: 0 }, fv = { w: 0, h: 0 }, sv = { w: 0, h: 0 };
  function layout() {
    var d = fit(canvas, ctx);
    fv = fit(feetCv, fctx);
    sv = fit(speedCv, sctx);
    view.w = d.w; view.h = d.h;
    view.scale = Math.min(d.w / 1.3, d.h / 0.55);
    view.ground = Math.min(d.h - 30, d.h / 2 + 0.24 * view.scale);  // robot roughly centred
    drawAll();
  }
  new ResizeObserver(layout).observe(canvas);

  function S(x, z) { return [view.w / 2 + (x - camX) * view.scale, view.ground - z * view.scale]; }

  function roundRect(g, x, y, w, h, r) {
    g.beginPath();
    g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
  }

  // Two-link leg, knee pointing backwards.
  function legPoints(i) {
    var hx = sim.hipX(i), hz = sim.hipZ(i), f = sim.feet[i];
    var dx = f.x - hx, dz = f.z - hz, dist = Math.sqrt(dx * dx + dz * dz);
    var a = Math.atan2(dz, dx);
    var dd = clamp(dist, 0.08, REACH);
    var alpha = Math.acos(clamp((L1 * L1 + dd * dd - L2 * L2) / (2 * L1 * dd), -1, 1));
    var kx = hx + L1 * Math.cos(a - alpha), kz = hz + L1 * Math.sin(a - alpha);
    var fx = hx + dd * Math.cos(a), fz = hz + dd * Math.sin(a);
    return { hip: S(hx, hz), knee: S(kx, kz), foot: S(fx, fz), grounded: f.contact };
  }

  function drawLeg(g, i, alpha) {
    var p = legPoints(i), sc = view.scale;
    g.globalAlpha = alpha;
    g.lineCap = 'round'; g.lineJoin = 'round';
    g.strokeStyle = LEG_COLORS[i];
    g.lineWidth = Math.max(4, 0.034 * sc);
    g.beginPath(); g.moveTo(p.hip[0], p.hip[1]); g.lineTo(p.knee[0], p.knee[1]); g.stroke();
    g.lineWidth = Math.max(3, 0.024 * sc);
    g.beginPath(); g.moveTo(p.knee[0], p.knee[1]); g.lineTo(p.foot[0], p.foot[1]); g.stroke();
    g.fillStyle = colors.surface;
    g.beginPath(); g.arc(p.knee[0], p.knee[1], Math.max(3, 0.02 * sc), 0, 7); g.fill();
    g.strokeStyle = LEG_COLORS[i]; g.lineWidth = 2; g.stroke();
    g.fillStyle = p.grounded ? LEG_COLORS[i] : colors.surface;
    g.beginPath(); g.arc(p.foot[0], p.foot[1], Math.max(3.5, 0.018 * sc), 0, 7); g.fill();
    g.strokeStyle = LEG_COLORS[i]; g.stroke();
    g.globalAlpha = 1;
  }

  function arrow(g, x0, y, len, color, dashed) {
    if (Math.abs(len) < 2) return;
    var dir = len > 0 ? 1 : -1;
    g.strokeStyle = color; g.fillStyle = color; g.lineWidth = 2.5;
    g.setLineDash(dashed ? [5, 4] : []);
    g.beginPath(); g.moveTo(x0, y); g.lineTo(x0 + len - dir * 7, y); g.stroke();
    g.setLineDash([]);
    g.beginPath(); g.moveTo(x0 + len, y); g.lineTo(x0 + len - dir * 9, y - 5); g.lineTo(x0 + len - dir * 9, y + 5); g.closePath(); g.fill();
  }

  function draw() {
    var g = ctx, sc = view.scale, w = view.w;
    g.clearRect(0, 0, w, view.h);

    // ground with ticks that scroll as the robot moves
    g.strokeStyle = colors.stroke; g.lineWidth = 2;
    g.beginPath(); g.moveTo(0, view.ground); g.lineTo(w, view.ground); g.stroke();
    var left = camX - w / 2 / sc, right = camX + w / 2 / sc;
    g.lineWidth = 1.5;
    for (var k = Math.floor(left / 0.1); k <= Math.ceil(right / 0.1); k++) {
      var gx = S(k * 0.1, 0)[0], big = k % 5 === 0;
      g.beginPath(); g.moveTo(gx, view.ground); g.lineTo(gx - (big ? 9 : 5), view.ground + (big ? 12 : 7)); g.stroke();
    }

    // shadow
    var sh = S(sim.x, 0);
    g.fillStyle = colors.light ? 'rgba(0,0,0,0.10)' : 'rgba(0,0,0,0.35)';
    g.beginPath(); g.ellipse(sh[0], sh[1] + 2, 0.3 * sc, 0.022 * sc, 0, 0, 7); g.fill();

    // where the controller will put each swinging foot
    for (var i = 0; i < 4; i++) {
      var f = sim.feet[i];
      if (f.stance) continue;
      var t = S(f.tx, 0);
      g.fillStyle = LEG_COLORS[i]; g.globalAlpha = 0.85;
      g.beginPath(); g.moveTo(t[0], t[1] - 1); g.lineTo(t[0] - 5, t[1] - 9); g.lineTo(t[0] + 5, t[1] - 9); g.closePath(); g.fill();
      g.globalAlpha = 1;
    }

    // far-side legs (left), body, near-side legs (right)
    drawLeg(g, 0, 0.5); drawLeg(g, 2, 0.5);

    var c = S(sim.x, sim.z);
    g.save();
    g.translate(c[0], c[1]);
    g.rotate(-sim.th);
    var bl = (HIPX + 0.06) * sc, bh = 0.05 * sc;
    var grad = g.createLinearGradient(0, -bh, 0, bh);
    grad.addColorStop(0, colors.light ? '#f4f6fb' : '#3a4150');
    grad.addColorStop(1, colors.light ? '#cfd6e4' : '#242a35');
    g.fillStyle = grad;
    g.strokeStyle = colors.light ? 'rgba(0,0,0,0.25)' : 'rgba(255,255,255,0.18)';
    g.lineWidth = 1.5;
    roundRect(g, -bl, -bh, 2 * bl, 2 * bh, 0.03 * sc); g.fill(); g.stroke();
    // head with a sensor window
    g.fillStyle = colors.light ? '#2b3140' : '#151920';
    roundRect(g, bl - 0.02 * sc, -0.035 * sc, 0.07 * sc, 0.06 * sc, 0.018 * sc); g.fill();
    g.fillStyle = colors.accent;
    roundRect(g, bl + 0.022 * sc, -0.018 * sc, 0.02 * sc, 0.024 * sc, 0.006 * sc); g.fill();
    // stripe
    g.fillStyle = colors.accent; g.globalAlpha = 0.75;
    g.fillRect(-bl * 0.7, -bh * 0.15, bl * 1.4, Math.max(2, bh * 0.22));
    g.globalAlpha = 1;
    g.restore();

    drawLeg(g, 1, 1); drawLeg(g, 3, 1);

    // velocity (solid) and target velocity (dashed)
    var top = S(sim.x, sim.z + 0.16);
    arrow(g, top[0], top[1] - 10, sim.vd * 0.3 * sc, colors.muted, true);
    arrow(g, top[0], top[1], sim.v * 0.3 * sc, colors.accent, false);
  }

  function drawFeet() {
    var g = fctx, w = fv.w, h = fv.h;
    g.clearRect(0, 0, w, h);
    var padL = 28, rowH = (h - 8) / 4;
    g.font = '11px "Segoe UI Variable Text", "Segoe UI", system-ui, sans-serif';
    g.textBaseline = 'middle';
    var t1 = sim.t, t0 = t1 - FEET_HIST, px = (w - padL - 6) / FEET_HIST;
    for (var i = 0; i < 4; i++) {
      var y = 4 + i * rowH;
      g.fillStyle = colors.muted;
      g.fillText(LEGS[i], 6, y + rowH / 2);
      g.fillStyle = LEG_COLORS[i];
      var start = null;
      for (var j = 0; j <= hist.length; j++) {
        var e = hist[j], on = e && e.t >= t0 && e.c[i];
        if (on && start === null) start = e.t;
        if (!on && start !== null) {
          var end = e ? e.t : t1;
          g.fillRect(padL + (start - t0) * px, y + 3, Math.max(1, (end - start) * px), rowH - 6);
          start = null;
        }
      }
    }
  }

  function drawSpeed() {
    var g = sctx, w = sv.w, h = sv.h;
    g.clearRect(0, 0, w, h);
    var lo = -0.6, hi = 2.2;
    var Y = function (v) { return h - 4 - (clamp(v, lo, hi) - lo) / (hi - lo) * (h - 8); };
    var t1 = sim.t, X = function (t) { return w - (t1 - t) / SPEED_HIST * w; };
    g.strokeStyle = colors.stroke; g.lineWidth = 1;
    g.beginPath(); g.moveTo(0, Y(0)); g.lineTo(w, Y(0)); g.stroke();
    function line(key, color, dashed) {
      g.strokeStyle = color; g.lineWidth = 2; g.setLineDash(dashed ? [5, 4] : []);
      g.beginPath();
      var startedLine = false;
      for (var j = 0; j < hist.length; j++) {
        var e = hist[j];
        if (e.t < t1 - SPEED_HIST) continue;
        if (!startedLine) { g.moveTo(X(e.t), Y(e[key])); startedLine = true; } else g.lineTo(X(e.t), Y(e[key]));
      }
      g.stroke(); g.setLineDash([]);
    }
    line('vd', colors.muted, true);
    line('v', colors.accent, false);
  }

  function drawAll() { if (view.w) { draw(); drawFeet(); drawSpeed(); } }

  function readouts(now) {
    if (now - lastReadout < 120) return;
    lastReadout = now;
    out.v.textContent = sim.v.toFixed(2) + ' m/s';
    out.vd.textContent = sim.vd.toFixed(2) + ' m/s';
    out.freq.textContent = (1 / sim.cur.T).toFixed(1) + ' Hz';
    out.duty.textContent = Math.round(sim.cur.duty * 100) + '%';
  }

  function frame(now) {
    raf = 0;
    if (!running) return;
    var elapsed = Math.min((now - last) / 1000, 0.05);
    last = now;
    var n = Math.round(elapsed / DT);
    for (var i = 0; i < n; i++) sim.step();
    camX += (sim.x - camX) * Math.min(1, elapsed * 5);
    if (sim.t - lastHist > 0.02) {
      lastHist = sim.t;
      hist.push({ t: sim.t, v: sim.v, vd: sim.vd, c: sim.feet.map(function (f) { return f.contact; }) });
      while (hist.length && hist[0].t < sim.t - SPEED_HIST) hist.shift();
    }
    drawAll(); readouts(now);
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

  function announce(msg) { out.live.textContent = msg; }

  function syncSlider() {
    var g = GAITS[sim.gait];
    out.slider.max = g.vmax;
    out.slider.value = sim.vd;
    out.sliderOut.textContent = sim.vd.toFixed(2) + ' m/s (max ' + g.vmax.toFixed(2) + ')';
  }
  function selectGait(name) {
    sim.setGait(name);
    gaitBtns.forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-cd-gait') === name)); });
    syncSlider();
    announce(GAITS[name].name + ' selected.');
    begin();
  }
  gaitBtns.forEach(function (b) {
    b.addEventListener('click', function () { selectGait(b.getAttribute('data-cd-gait')); });
  });
  out.slider.addEventListener('input', function () {
    sim.vd = parseFloat(out.slider.value) || 0;
    syncSlider();
    begin();
  });

  function push(dir) {
    sim.push(dir);
    announce('Pushed ' + (dir > 0 ? 'forward' : 'backward') + '.');
    begin();
  }
  root.querySelectorAll('[data-cd-action]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var a = btn.getAttribute('data-cd-action');
      if (a === 'back') push(-1);
      else if (a === 'fwd') push(1);
      else if (a === 'reset') { sim.reset(sim.gait, sim.vd); hist = []; camX = 0; drawAll(); begin(); }
    });
  });
  btnPower.addEventListener('click', function () {
    sim.ctrl = !sim.ctrl;
    btnPower.setAttribute('aria-pressed', String(sim.ctrl));
    btnPower.querySelector('[data-cd-power-label]').textContent = sim.ctrl ? 'on' : 'off';
    announce(sim.ctrl ? 'Foot-placement feedback on.' : 'Foot-placement feedback off: pushes now change the speed for good.');
    begin();
  });
  canvas.addEventListener('keydown', function (e) {
    if (e.key === 'ArrowLeft') { push(-1); e.preventDefault(); }
    else if (e.key === 'ArrowRight') { push(1); e.preventDefault(); }
  });
  canvas.addEventListener('click', function (e) {
    var r = canvas.getBoundingClientRect();
    push(e.clientX - r.left < S(sim.x, 0)[0] ? 1 : -1);  // push away from where you tap
  });

  syncSlider();
  layout();
})();
