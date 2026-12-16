<!-- cspell:words vmax smoothstep integ HIPX Kajita IROS -->
# The home-page quadruped demo: how it works

This file explains the "Try it: a quadruped you can push around" section on the
home page: what is simulated, what is controlled, what turning the controller
off does, and where the model is simplified. It lives in `_dev/`, which Jekyll
never publishes.

| File | What it holds |
|---|---|
| `assets/js/control-demo.js` | Simulator and controller (lines ~1–205), then drawing and UI |
| `_includes/control_demo.html` | Markup and the "How it works" text visitors see |
| `_sass/control-demo.scss` | Styles |
| `_dev/quadruped-demo-test.js` | Headless stress test (`node _dev/quadruped-demo-test.js`) |

The browser and the test run exactly the same simulator code: in Node, the file
exports only the simulator core.

---

## 1. The big picture

The robot is a **planar (side-view) quadruped**: a body plus four two-link legs
(thigh 0.20 m, calf 0.20 m, knees pointing backwards), with the front and hind
hips 0.19 m ahead of and behind the body centre. The nominal hip height is
h₀ = 0.28 m. These are roughly Go2-sized numbers, but the robot is generic.

Every 2 ms (500 Hz), three things happen:

1. A **gait scheduler** decides, from a clock, which feet should be on the
   ground and which should be swinging.
2. **Physics** moves the body forward or backward according to the planted
   feet. Planted legs act like inverted pendulums.
3. The **controller** does three things:
   - picks where each swinging foot will land (foot placement);
   - shifts weight between the planted feet (stance servo);
   - slowly trims away any steady speed error (integral term).

The thing being controlled is the **forward speed v**, toward the slider value
v_target.

The screen is redrawn at the display's frame rate, catching up with as many
2 ms steps as needed. The simulation pauses when the section is off-screen or
the tab is hidden. With "reduce motion" enabled in the operating system, it
waits for a Start button.

---

## 2. The gait scheduler (which feet are down)

One clock phase φ runs from 0 to 1 once per stride, of period T:
φ ← φ + Δt/T (mod 1).

Each leg *i* has two parameters:
- a **phase offset** oᵢ: where in the stride its stance starts;
- the **duty factor** d: the fraction of the stride a foot spends on the
  ground.

Leg *i* is in **stance** when (φ − oᵢ) mod 1 < d, and in **swing** otherwise.
The gaits differ only in these numbers. Leg order is LF, RF, LH, RH (left or
right, front or hind):

| Gait | T (s) | Duty d | Offsets LF, RF, LH, RH | What it looks like |
|---|---|---|---|---|
| Walk | 0.80 | 0.75 | 0.25, 0.75, 0, 0.5 | one foot at a time (LH→LF→RH→RF), always 3 down |
| Trot | 0.45 | 0.55 | 0, 0.5, 0.5, 0 | diagonal pairs together |
| Pace | 0.45 | 0.55 | 0, 0.5, 0, 0.5 | same-side pairs together |
| Bound | 0.38 | 0.40 | 0, 0, 0.5, 0.5 | front pair, then hind pair, with flight phases |
| Gallop | 0.38 | 0.38 | 0.45, 0.55, 0, 0.1 | transverse gallop: LH, RH, LF, RF in quick succession |
| Pronk | 0.42 | 0.35 | 0, 0, 0, 0 | all four together, then a hop |

Readouts and plots on screen:
- **Stride rate** = 1/T and **Duty factor** = d.
- The **footfall diagram** draws a bar whenever a foot is actually on the
  ground. It is the classic Hildebrand gait diagram.

**Switching gaits** doesn't jump. T, d and the offsets glide toward the new
gait's values with a time constant of about 0.25 s; offsets take the short way
around the circle. A foot whose state flips during the blend simply lands, or
lifts off, where it is.

**Speed range per gait.** Each gait's top speed is limited so that its neutral
foothold (section 4) stays well inside leg reach:
vmax = 2·0.13 m / (d·T), rounded down to 0.05 and capped at 1.6 m/s.

| Gait | Stance time d·T | Top speed | Push size |
|---|---|---|---|
| Walk | 0.60 s | 0.40 m/s | 0.28 m/s |
| Trot / Pace | 0.25 s | 1.05 m/s | 0.50 m/s |
| Bound | 0.15 s | 1.60 m/s | 0.50 m/s |
| Gallop | 0.14 s | 1.60 m/s | 0.50 m/s |
| Pronk | 0.15 s | 1.60 m/s | 0.50 m/s |

A **push** changes the speed instantly by the push size:
0.12 + 0.4·vmax, at most 0.5 m/s. The walk gets a smaller shove because its
short steps can't absorb a big one. A push also gives the body a small pitch
kick, for the look.

---

## 3. The physics

### 3.1 Forward motion: legs as inverted pendulums (simulated)

Assume massless legs that can only push along their own axis, from the foot
through the hip (no hip torque). Then the force from a planted leg has
horizontal/vertical ratio = (x_hip − x_foot) / z_hip.

How much weight each planted leg carries: over a stride, each foot is down a
fraction d of the time. To carry the robot's weight on average, a planted leg
carries F_leg = g / (4d) (per unit mass). For example:
- In a trot, with d = 0.55, a leg carries 0.45 g.
- In a pronk, with d = 0.35, a leg carries 0.71 g, and all four push at
  once: 2.9 g in total.

Summing over the planted legs gives the forward acceleration:

    v̇ = Σ_planted  F_leg · (x_hip,i − x_foot,i) / z_hip,i

This is the **inverted pendulum**:
- While a foot is **ahead** of its hip, it slows the body down.
- When the hip has passed over it, the foot is **behind** and speeds the
  body up.

If a foot lands "just right", the slowing and the speeding-up cancel over the
stance. Land further ahead and the robot loses speed; land closer and it gains
speed. **That is the lever the foot-placement controller pulls.**

The pendulum has a characteristic rate ω, where ω² = (total planted
force)/h₀. The demo computes ω per gait from the schedule, using how many legs
are down while a given leg is down (`profile()`). It comes out to ω ≈ 5.9 /s
(walk), 6.1 (trot and pace), 6.6 (bound), 6.4 (gallop) and 10 (pronk).

An inverted pendulum is **unstable**: a small error grows like e^{ωt}. This is
why feedback is needed at all (section 5).

### 3.2 Height and pitch (prescribed, not simulated)

With n feet down, the legs carry n·F_leg = g·n/(4d), so the body's vertical
acceleration is

    z̈ = g · ( n(φ) / (4d) − 1 )

The demo integrates that twice over one stride and keeps the result periodic,
with zero mean around h₀. That gives:
- Bob: almost none in walk, which always has 3 feet down; about 0.5 cm in trot;
  2 cm in gallop.
- Real flight phases: about **14 cm hops in pronk**.

Pitch is computed the same way, from the front/hind imbalance of planted feet:
about 3° of rocking in bound and gallop. Trot and pace have no pitch, because
in side view every pair has one front and one hind foot.

Height and pitch are a **function of the gait clock only**, plus a small
damped wobble after a push. They are not free dynamics, and there is no
contact detection driving the timing. The first version did simulate them
freely. The body then drifted out of sync with the fixed gait timing (the
pronk landed on its belly), and legs touching down compressed pushed much
harder than legs leaving, which made the robot lose speed. Making them
schedule-driven keeps the look right and leaves the *forward* dynamics, which
is the part the controller acts on, as real physics.

### 3.3 Swing feet

When a foot lifts off, its liftoff position is remembered. During swing, with
swing progress s going from 0 to 1, the foot moves:

- horizontally from the liftoff point to the target foothold x_target, along
  a smoothstep curve s²(3 − 2s);
- vertically along 7 cm · sin(πs).

The target keeps updating during swing (because v changes) and is fixed at
touchdown. Legs are drawn with two-link inverse kinematics (law of cosines,
knee behind). If a planted foot ends up out of reach, the leg is drawn fully
stretched toward it and the foot no longer counts as "on the ground" in the
footfall diagram.

---

## 4. The controller (controller ON)

### 4.1 Foot placement: where each swinging foot lands

This is **Raibert's heuristic**, the classic rule from Marc Raibert's hopping
and running robots, and still the foothold rule inside many MPC-based
quadruped controllers (MIT Cheetah, Unitree-style controllers):

    x_target = x_hip(at touchdown) + neutral(v) + k_v·(v − v_target) + trim

with x_hip(at touchdown) ≈ x_hip(now) + v·(time left in swing).

**The neutral point, neutral(v).** This is where the foot must land so that the
stance neither speeds the robot up nor slows it down.
- Raibert's textbook version is v·T_stance/2: land half a stance-length ahead
  so the hip passes over the foot at mid-stance.
- That is exact for a body moving at constant speed. For an inverted pendulum
  it lands the foot slightly too far ahead, and the robot settles **below**
  its target speed. An earlier version of the demo showed this: trot sat about
  25% slow.
- The exact symmetric-stance answer for a pendulum is (v/ω)·tanh(ωτ/2), where
  τ is how long the support point stays put.
- In a trot, bound or pronk the support point stays put for the whole stance,
  so τ = T_stance.
- In a **walk**, the support point is the average of 3 planted feet. It jumps
  forward every quarter stride when a foot is swapped, so τ = T/4 = 0.2 s,
  much shorter than the 0.6 s stance. Using the full stance there made the walk
  run away. The code computes τ = T_stance / (number of support groups down at
  once), counting feet that land together as one group (`profile()`).
- Combined, the neutral point used is:

      neutral(v) = v·(T_stance − τ)/2  +  (v/ω)·tanh(ωτ/2)

- Per unit of speed this is 0.29 s (walk; Raibert would say 0.30), 0.109 s
  (trot; Raibert 0.124), 0.070 s (bound; Raibert 0.076) and 0.063 s (pronk;
  Raibert 0.073).

**The feedback term, k_v·(v − v_target)**, with k_v = 0.04 s:
- **Too fast**: the foot lands further ahead, so the stance brakes the robot.
- **Too slow**: the foot lands closer, or even behind, so the stance
  accelerates it.

This is a proportional controller on speed whose actuator is "where the foot
goes". Near the target its time constant is roughly 1/(ω²·k_v) ≈ 0.7 s.

**The integral trim** (`integ`) adds 0.03·∫(v − v_target)dt, clamped to ±4 cm.
It removes the small steady error left by the neutral point being an
approximation (bound and pronk at top speed otherwise sat about 8% slow).

The total foothold offset from the hip is clamped to ±21 cm (leg reach). The
small triangles on the ground are these targets, one per swinging foot, in the
leg's color.

### 4.2 Stance servo: shifting weight between planted feet

Force-controlled quadrupeds (convex MPC, QP balance controllers) don't only
choose footholds; they also choose how much each planted foot pushes. The demo
models the simplest version:
- The controller wants an extra k_s·(v_target − v) of acceleration, with
  k_s = 4 /s.
- It can get it only by moving load between the planted legs.
- So the total is clamped between "all the load on the most backward-leaning
  leg" and "all the load on the most forward-leaning leg". If the planted feet
  all lean the same way (one trot pair, or the front pair in a bound), it has
  almost no authority, and foot placement must do the work.

This matters most in the **walk**. Its long stance gives the pendulum time to
diverge between foot swaps, and footholds alone (corrected only every 0.2 s,
at a third of the weight each) were not enough.

### 4.3 What it achieves

From `node _dev/quadruped-demo-test.js`, the mean speed error over 1 s:

- every gait, at 0, 50% and 100% of its top speed: within ±0.01 m/s in steady
  state (walk ±0.05);
- **4 s after a push** forward or backward: within ±0.03 m/s (walk up to
  0.08).

Within a single stride the speed ripples, because the pendulum speeds up and
slows down every step:
- about ±0.05 m/s in trot, bound and gallop;
- up to about ±0.17 m/s in walk and pronk.

You can see that ripple in the speed plot.

---

## 5. What "Controller: off" does

Turning the controller off removes **all feedback**:

| Part | ON | OFF |
|---|---|---|
| Neutral point (feed-forward foothold) | used | **still used** |
| Speed feedback k_v·(v − v_target) | used | removed |
| Integral trim | used, keeps integrating | frozen and ignored |
| Stance weight-shifting servo | used | removed (equal load sharing) |

So with the controller off, the robot still steps where a perfect constant-speed
stride would need: it doesn't trip or fall, and gaits keep working. But
**nothing knows what speed you asked for anymore.** The slider stops mattering.

**After a push,** the speed simply stays at the new value, because the neutral
point is designed to neither add nor remove speed. This is the main lesson:
a push is a disturbance only feedback can reject.

**It also creeps.** The neutral point is only exact for a perfectly symmetric
stance at constant speed, and the inverted pendulum is unstable. Any small
mismatch therefore grows step after step instead of being corrected, and the
speed wanders away. From the test, 4 s after a push with the controller off:
- walk, trot, pace and pronk keep speeding up, by +0.3 to +1.3 m/s depending on
  the starting speed;
- bound and gallop wander less, about ±0.2 to +0.4 m/s.

In the walk, the speed hits a **safety rail**: the simulator clamps v to the
range −0.8 m/s to (top speed + 0.4 m/s), so a runaway stays watchable. That
clamp is not physics. A real robot would trip, or its legs would run out of
reach.

**Turning it back on** brings every gait back to the target within a few
seconds (test section 2). The integral trim resumes from the value it had when
you switched off.

In short: **Off = open loop.** The gait pattern (when feet move) and the
nominal footholds (where a steady stride would put them) are pre-planned, but
there is no measurement of speed in the loop. That is why a push changes the
speed for good, and why the speed slowly drifts.

---

## 6. How faithful is it? (simplifications to be aware of)

What is realistic:
- the gait patterns, duty factors and footfall diagrams;
- Raibert foot placement with an inverted-pendulum neutral point;
- inverted-pendulum forward dynamics;
- the idea that stance forces and footholds work together;
- flight phases emerging from low duty factors.

What is simplified or made up:

1. **Planar only.** There is no sideways motion, roll or yaw. As a result,
   **trot and pace behave identically** here: in side view, a diagonal pair and
   a same-side pair both have one front and one hind foot. Only the footfall
   diagram and leg colors tell them apart. On a real robot, pace is much
   harder to balance (roll).
2. **Height and pitch are prescribed** from the gait clock (section 3.2), not
   simulated. There is no height or pitch controller, and no contact detection:
   feet touch down when the schedule says, not when they hit the ground.
3. **Equal load sharing** (g/(4d) per planted leg) is a modelling assumption.
   With the controller on, the stance servo redistributes load *without*
   checking pitch-moment balance, which a real controller must respect.
4. **Massless legs, point feet, no friction limit, no slipping, flat ground.**
5. **A push is an instant speed change**, not a force applied over time.
6. **Top speeds per gait** are set by leg reach in this model; they are not
   realistic gait-transition speeds.
7. **No state estimation.** The controller reads the true speed. A real robot
   estimates it from IMU and leg kinematics, which is your own research area;
   it could be a nice follow-up (show the estimate next to the truth).
8. **Gait timing is fixed.** Real controllers often shorten or lengthen steps,
   or switch gait with speed.

The visitor-facing "How it works" text on the page is accurate within these
simplifications. It says the body's bounce and pitch "follow from how much
weight the planted legs carry", which is true but prescribed rather than
simulated. If you want to be stricter, add a line such as "Planar model:
sideways balance is not simulated."

---

## 7. Knobs you can change

All in `assets/js/control-demo.js`, near the top:

| Constant | Value | Effect |
|---|---|---|
| `KV` | 0.04 s | Raibert feedback gain. Higher = faster recovery, but more oscillation; much higher overshoots |
| `KS` | 4 /s | Stance servo gain. Raise it for a snappier walk |
| `KI` | 0.03 | Integral trim rate (clamped to ±4 cm) |
| `MAX_OFF` | 0.21 m | Max foothold distance from the hip (reach) |
| `SWING_H` | 0.07 m | Swing foot height |
| `H0`, `L1`, `L2`, `HIPX` | 0.28, 0.2, 0.2, 0.19 m | Robot geometry |
| `GAITS` | table above | Period, duty, offsets. Add a gait here, plus a chip in the HTML |
| `pushSize()` | 0.12 + 0.4·vmax, max 0.5 | Push strength |

After changing anything, run `node _dev/quadruped-demo-test.js` and check that
the "on" columns stay small and section 3 finishes without NaN.

---

## 8. Further reading

- M. H. Raibert, *Legged Robots That Balance*, MIT Press, 1986. Foot placement
  for speed control (chapter 2).
- S. Kajita et al., "The 3D Linear Inverted Pendulum Mode", IROS 2001. The
  pendulum model and its symmetric-stance solution.
- J. Di Carlo et al., "Dynamic Locomotion in the MIT Cheetah 3 Through Convex
  Model-Predictive Control", IROS 2018. Raibert-style footholds combined with
  MPC ground-reaction forces, the modern version of sections 4.1–4.2.
- M. Hildebrand, "Symmetrical gaits of horses", *Science*, 1965. The footfall
  diagram.
