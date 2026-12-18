---
layout: note
tags:
  - "Robotics"
  - "Quadrupedal Robot"
  - "Control"
  - "Quadrupedal"
  - "MPC"
title: "Model Predictive Control for Quadrupeds"
date: 2026-12-17
excerpt: "How the MPC in our quadruped pipeline plans ground reaction forces over a short horizon using a single rigid body model and friction constraints."
---

This note is part of the [quadrupedal robot project](/notes/Robotics/Quadrupedal Robot/Quadrupedal Robot Project). In our locomotion pipeline, the MPC decides **how hard each foot should push on the ground**. It does not compute joint torques; that is the job of the [whole-body controller](/notes/Robotics/Quadrupedal Robot/Whole-Body Control for Quadrupeds). This split follows the MIT Cheetah 3 line of work [1, 2].

## The model: a single rigid body
Optimizing over the full multibody model is too expensive to do at a high rate, so the MPC uses a **Single Rigid Body (SRB)** model: the leg masses are neglected, and the robot is a single rigid body pushed around by the four contact forces $$\mathbf{f}_i$$:

$$
m\,\dot{\mathbf{v}}_B = m\,\mathbf{g} + \sum_{i=1}^{4}\mathbf{f}_i,
\qquad
\mathbf{M}_B\,\dot{\boldsymbol{\omega}} + \boldsymbol{\omega}\times(\mathbf{M}_B\,\boldsymbol{\omega}) = \sum_{i=1}^{4}\mathbf{r}_i\times\mathbf{f}_i
$$

where $$m$$ is the total mass, $$\mathbf{M}_B$$ the rotational inertia of the body, and $$\mathbf{r}_i$$ the position of foot $$i$$ relative to the center of mass. This keeps the dominant body dynamics while massively reducing the number of variables and the nonlinearity.

## The optimization
The MPC state $$\mathbf{x}$$ is the body position, velocity, orientation and angular velocity; the input $$\mathbf{u}$$ stacks the four foot forces. Over a horizon of $$n_h$$ steps it solves

$$
\min_{\mathbf{u}_0,\ldots,\mathbf{u}_{n_h-1}}
\sum_{k=0}^{n_h-1}\Big[\|\mathbf{x}_k-\mathbf{x}^{\mathrm{ref}}_k\|^2_{\mathbf{W}_x} + \|\mathbf{u}_k\|^2_{\mathbf{W}_u}\Big]
+ \|\mathbf{x}_{n_h}-\mathbf{x}^{\mathrm{ref}}_{n_h}\|^2_{\mathbf{W}_{\mathrm{term}}}
$$

subject to the discretized SRB dynamics and the contact constraints:
- a foot in **swing** carries no force: $$\mathbf{f}_i = \mathbf{0}$$
- a foot in **stance** must stay inside the (linearized) friction pyramid, and push but never pull:

$$
-\mu f_{z,i}\le f_{x,i}\le \mu f_{z,i},\qquad
-\mu f_{z,i}\le f_{y,i}\le \mu f_{z,i},\qquad
0\le f_{z,i}\le f_{z,\max}
$$

Which feet are in swing and which in stance is fixed ahead of time by the [gait scheduler](/notes/Robotics/Quadrupedal Robot/Gait Scheduling). Fixing the contact timing removes the combinatorial part of the problem (choosing contacts) and leaves a QP over forces only, which is what makes it fast enough to run online.

## Receding horizon
Only the first force of the optimal sequence is applied; at the next solve, the horizon shifts forward and the prediction is re-anchored to the [estimated state](/notes/Robotics/Quadrupedal Robot/State Estimation for Quadrupeds). In our simulations, we used $$n_h = 10$$ steps of $$30\,\mathrm{ms}$$, i.e. a $$0.3\,\mathrm{s}$$ look-ahead. After a push, successive solves plan the recovery, and the body follows with a small delay.

If you're new to MPC itself, my [Model Predictive Control](/projects/model-predictive-control) repo has DMC and EPFC implementations for simpler systems.

## References
1. J. Di Carlo et al., "Dynamic locomotion in the MIT Cheetah 3 through convex model-predictive control," IROS 2018.
2. D. Kim et al., "Highly dynamic quadruped locomotion via whole-body impulse control and model predictive control," arXiv:1909.06586, 2019.
