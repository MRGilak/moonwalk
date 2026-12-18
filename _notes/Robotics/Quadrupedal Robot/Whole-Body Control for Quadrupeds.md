---
layout: note
tags:
  - "Robotics"
  - "Quadrupedal Robot"
  - "Control"
  - "Quadrupedal"
  - "WBC"
title: "Whole-Body Control for Quadrupeds"
date: 2026-12-17
excerpt: "How the whole-body controller turns the MPC's planned contact forces into joint torques using prioritized tasks, a small QP, and the full robot dynamics."
---

This note is part of the [quadrupedal robot project](/notes/Robotics/Quadrupedal Robot/Quadrupedal Robot Project). The [MPC](/notes/Robotics/Quadrupedal Robot/Model Predictive Control for Quadrupeds) plans the body motion and contact forces with a simplified model that ignores the legs, joint limits and the full dynamics. The **Whole-Body Controller (WBC)** takes that plan and realizes it *right now*, with the full model. Roughly: the MPC is responsible for looking ahead, the WBC for being dynamically consistent.

## The full model
The robot is a floating-base system with generalized velocity $$\mathbf{v}$$ (6 body + 12 joint velocities):

$$
\mathbf{M}(\mathbf{q})\dot{\mathbf{v}} + \boldsymbol{C}(\mathbf{q},\mathbf{v}) = \mathbf{S}^{\mathsf T}\boldsymbol{\tau} + \mathbf{J}_c^{\mathsf T}\mathbf{f}_c
$$

where $$\boldsymbol{C}$$ collects Coriolis and gravity terms, $$\mathbf{S}$$ selects the actuated joints, and $$\mathbf{J}_c$$, $$\mathbf{f}_c$$ are the stacked Jacobians and forces of the stance feet.

## Step 1: prioritized tasks
Following [1], the WBC executes tasks in this order of priority:
1. stance feet stay in contact (don't move)
2. body orientation
3. body position
4. swing-foot trajectories

Each task $$j$$ gets a desired acceleration from a feedforward term plus PD feedback, $$\ddot{\mathbf{y}}^{\mathrm{des}}_j = \ddot{\mathbf{y}}^{\mathrm{ff}}_j + \mathbf{G}_{p,j}(\mathbf{y}^{\mathrm{des}}_j-\mathbf{y}_j) + \mathbf{G}_{d,j}(\dot{\mathbf{y}}^{\mathrm{des}}_j-\dot{\mathbf{y}}_j)$$, and is solved **in the null space of all higher-priority tasks**:

$$
\dot{\mathbf{v}}_j = \dot{\mathbf{v}}_{j-1} + (\mathbf{J}_j\mathbf{N}_{j-1})^{\dagger}_{\mathbf{M}}\big(\ddot{\mathbf{y}}^{\mathrm{des}}_j - \dot{\mathbf{J}}_j\mathbf{v} - \mathbf{J}_j\dot{\mathbf{v}}_{j-1}\big)
$$

$$\mathbf{N}_{j-1}$$ is the null-space projector of the tasks above, and $$(\cdot)^{\dagger}_{\mathbf{M}}$$ is the dynamically consistent pseudoinverse. So a swing foot can never disturb the stance feet, the body position can never fight the body orientation, etc. The result is a commanded acceleration $$\dot{\mathbf{v}}_{\mathrm{cmd}}$$.

## Step 2: a small QP to fix the forces
The MPC forces came from the SRB model in [here](/notes/Robotics/Quadrupedal Robot/Model Predictive Control for Quadrupeds), so they're not exactly consistent with the full dynamics. A tiny QP finds the smallest correction $$\Delta\mathbf{f}_c$$ to the forces and $$\Delta\mathbf{a}_B$$ to the *base* acceleration that makes everything consistent:

$$
\min_{\Delta\mathbf{f}_c,\,\Delta\mathbf{a}_B}\ \tfrac12\|\Delta\mathbf{f}_c\|^2_{\mathbf{W}_f} + \tfrac12\|\Delta\mathbf{a}_B\|^2_{\mathbf{W}_a}
\quad\text{s.t.}\quad
\mathbf{S}_B\big[\mathbf{M}\dot{\mathbf{v}} + \boldsymbol{\tau}_{\mathrm{nl}} - \mathbf{J}_c^{\mathsf T}\mathbf{f}_c\big] = \mathbf{0},\quad
\text{friction pyramids}
$$

The equality is just the first six rows (the unactuated, floating-base part) of the dynamics, where the joint torques don't appear.

## Step 3: torques
With the final accelerations and forces, the joint torques come straight from the bottom rows of the dynamics:

$$
\boldsymbol{\tau} = \mathbf{S}\big[\mathbf{M}\dot{\mathbf{v}} + \boldsymbol{\tau}_{\mathrm{nl}} - \mathbf{J}_c^{\mathsf T}\mathbf{f}_c\big]
$$

These are sent to the motors as feedforward torques, together with a joint-level PD term (the same [impedance-style](/notes/Robotics/Single Leg Project/Impedance Control in Robotics) structure we used on the single leg).

Note that the WBC needs to know which feet are actually on the ground. A foot wrongly treated as stance is told to hold still while it's actually moving. That's one of the reasons [contact detection](/notes/Robotics/Quadrupedal Robot/Contact Detection/Contact Detection) matters so much.

## References
1. D. Kim et al., "Highly dynamic quadruped locomotion via whole-body impulse control and model predictive control," arXiv:1909.06586, 2019.
