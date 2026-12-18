---
layout: note
tags:
  - "Robotics"
  - "Quadrupedal Robot"
  - "Contact Detection"
  - "Estimation"
  - "Kalman filter"
title: "Generalized Momentum Contact Estimation"
date: 2026-12-17
excerpt: "Estimating foot contact forces from joint measurements alone with a generalized-momentum Kalman filter, and then thresholding the force to detect contact."
---

This is the classic sensorless approach to [contact detection](/notes/Robotics/Quadrupedal Robot/Contact Detection/Contact Detection): estimate the force at the foot from joint positions, velocities and torques, then decide contact with a threshold. No foot sensor needed, so none of the drift and wear problems of force sensors. We used the Kalman-filter version of [1] as one of the two baselines in our work (we call it **GM**).

## The momentum of a leg
For leg $$i$$ with joint angles $$\mathbf{q}_i$$, torques $$\boldsymbol{\tau}_i$$, mass matrix $$\mathbf{M}_i$$, Coriolis matrix $$\mathbf{C}_i$$ and gravity torques $$\boldsymbol{\tau}_{g,i}$$, the **generalized momentum** is $$\mathbf{p}_i = \mathbf{M}_i\dot{\mathbf{q}}_i$$. Assuming the leg is much lighter than the body (so the coupling with the trunk is negligible), and using $$\dot{\mathbf{M}}_i = \mathbf{C}_i + \mathbf{C}_i^{\mathsf T}$$:

$$
\dot{\mathbf{p}}_i = \underbrace{\mathbf{C}_i^{\mathsf T}\dot{\mathbf{q}}_i - \boldsymbol{\tau}_{g,i} + \boldsymbol{\tau}_i}_{\mathbf{u}_i\ \text{(known)}} + \mathbf{J}_i^{\mathsf T}\mathbf{f}_i
$$

Everything is known except the foot force $$\mathbf{f}_i$$. The nice thing about working with momentum instead of the usual equations of motion is that **no joint acceleration is needed**, and differentiating noisy encoder velocities is exactly what you want to avoid.

## The Kalman filter
The classic momentum observer (De Luca et al.) uses a residual that converges to $$\mathbf{J}_i^{\mathsf T}\mathbf{f}_i$$ like a first-order filter. The Kalman form puts the force in the state and lets the filter do the work. The state is $$\mathbf{x}_i = [\mathbf{p}_i;\ \mathbf{f}_i]$$, and the force is modeled as a random walk:

$$
\dot{\mathbf{x}}_i =
\begin{bmatrix}\mathbf{0} & \mathbf{J}_i^{\mathsf T}\\ \mathbf{0} & \mathbf{0}\end{bmatrix}\mathbf{x}_i
+ \begin{bmatrix}\mathbf{I}\\ \mathbf{0}\end{bmatrix}\mathbf{u}_i + \mathbf{w}_i,
\qquad
\mathbf{z}_i = \mathbf{M}_i\dot{\mathbf{q}}_i = \begin{bmatrix}\mathbf{I} & \mathbf{0}\end{bmatrix}\mathbf{x}_i + \boldsymbol{\eta}_i
$$

discretized at the estimator rate with a zero-order hold. The process noise on the force, $$\mathbf{Q}_f$$, sets how quickly the estimated force can change.

## From force to contact
Contact is then decided from the estimated normal force: either a hard threshold or a smooth mapping from force to a contact probability (we tuned the latter).

## Where it struggles
- Model errors (wrong leg inertia, joint friction, torque scaling) and velocity noise show up as **nonzero force in swing**, which causes false contacts.
- Smoothing the force more to fix that **delays touchdown and liftoff** detection.
- A single threshold can't fit every situation. On the real Go2, a threshold that works while trotting misses lightly loaded feet when the robot stands with its body tilted, and lowering it makes trotting worse.
- It only answers "contact or not". A foot that **slips** or **hits an obstacle** mid-swing still looks like "contact".

The [IMM approach](/notes/Robotics/Quadrupedal Robot/Contact Detection/Interacting Multiple Model Contact Estimation) tackles the last point by giving each kind of contact its own model.

## References
1. W. Deng et al., "Foot-end contact state estimation for quadruped robots based on proprioceptive sensing," Measurement Science and Technology, 2025.
