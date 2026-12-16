// Headless stress test for the home-page quadruped demo.
// Run from the repo root:  node _dev/quadruped-demo-test.js
// Uses the exact simulator code the browser runs (assets/js/control-demo.js).
const path = require('path');
const { Sim, GAITS, DT } = require(path.join(__dirname, '..', 'assets', 'js', 'control-demo.js'));

function run(s, sec) {
  let zmin = 9, zmax = 0, th = 0;
  for (let i = 0; i < sec / DT; i++) {
    s.step();
    if (!isFinite(s.v + s.z + s.th)) throw new Error('NaN in ' + s.gait);
    zmin = Math.min(zmin, s.z); zmax = Math.max(zmax, s.z); th = Math.max(th, Math.abs(s.th));
  }
  return { zmin, zmax, th };
}
function meanErr(s, sec) {
  let e = 0, n = 0;
  for (let i = 0; i < sec / DT; i++) { s.step(); e += s.v - s.vd; n++; }
  return e / n;
}

console.log('1) Each gait at 0, 50% and 100% of its top speed; mean speed error (m/s) over 1 s,');
console.log('   measured after 10 s, then 4 s after a forward push, then 4 s after a backward push.');
console.log('   Last column: same robot with the controller OFF, 4 s after a forward push.\n');
for (const name of Object.keys(GAITS)) {
  for (const frac of [0, 0.5, 1]) {
    const vd = +(GAITS[name].vmax * frac).toFixed(2);
    const s = new Sim(); s.reset(name, vd);
    run(s, 10); const e0 = meanErr(s, 1);
    s.push(1); run(s, 4); const e1 = meanErr(s, 1);
    s.push(-1); run(s, 4); const e2 = meanErr(s, 1);
    s.ctrl = false; s.push(1); run(s, 4); const eOff = meanErr(s, 1);
    console.log(`   ${name.padEnd(6)} target ${vd.toFixed(2)}  on: ${e0.toFixed(3)} / ${e1.toFixed(3)} / ${e2.toFixed(3)}   off: ${eOff >= 0 ? '+' : ''}${eOff.toFixed(2)}`);
  }
}

console.log('\n2) Controller off + push for 6 s, then back on for 5 s (largest |error| in the next 1 s):');
for (const name of Object.keys(GAITS)) {
  const s = new Sim(); s.reset(name, GAITS[name].vmax / 2);
  s.ctrl = false; s.push(1); run(s, 6); const drift = s.v;
  s.ctrl = true; run(s, 5);
  let worst = 0; for (let i = 0; i < 1 / DT; i++) { s.step(); worst = Math.max(worst, Math.abs(s.v - s.vd)); }
  console.log(`   ${name.padEnd(6)} drifted to ${drift.toFixed(2)} m/s -> recovered, worst ${worst.toFixed(3)}`);
}

console.log('\n3) 400 random gait / speed / push events:');
const names = Object.keys(GAITS); const s = new Sim(); s.reset('trot', 0.5);
for (let k = 0; k < 400; k++) {
  const r = Math.random();
  if (r < 0.3) s.setGait(names[Math.floor(Math.random() * names.length)]);
  else if (r < 0.6) s.vd = Math.random() * GAITS[s.gait].vmax;
  else s.push(Math.random() < 0.5 ? -1 : 1);
  run(s, 1 + Math.random() * 2);
}
console.log('   no NaN, finished at', s.v.toFixed(2), 'm/s in', s.gait);
