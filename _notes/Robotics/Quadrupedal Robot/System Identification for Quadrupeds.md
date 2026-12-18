---
layout: note
tags:
  - "Robotics"
  - "Quadrupedal Robot"
  - "Identification"
  - "Quadrupedal"
title: "System Identification for Quadrupeds"
date: 2026-12-17
excerpt: "Identifying the inertial parameters of a legged robot: the linear regressor form of the dynamics, base parameters, physical consistency, and online payload identification."
---

This note is part of the [quadrupedal robot project](/notes/Robotics/Quadrupedal Robot/Quadrupedal Robot Project). Almost everything in our pipeline is model-based: the [MPC](/notes/Robotics/Quadrupedal Robot/Model Predictive Control for Quadrupeds) uses the body mass and inertia, the [WBC](/notes/Robotics/Quadrupedal Robot/Whole-Body Control for Quadrupeds) the full dynamics, and the [contact estimators](/notes/Robotics/Quadrupedal Robot/Contact Detection/Generalized Momentum Contact Estimation) the leg dynamics. CAD values are only approximate, because cables, motors, and the battery all add up and change the mass and inertia of the base and the legs. In our contact detection results, most of the force error in swing came from the leg's inertial model, so better parameters actually pay off.

## The dynamics are linear in the parameters
Each rigid link has 10 inertial parameters: mass $$m$$, first moment $$m\mathbf{c}$$ (mass times center-of-mass position), and the 6 independent entries of its inertia tensor. The key fact behind most identification methods is that the equations of motion, although nonlinear in $$\mathbf{q}$$ and $$\dot{\mathbf{q}}$$, are **linear in these parameters**:

$$
\mathbf{M}(\mathbf{q})\ddot{\mathbf{q}} + \mathbf{C}(\mathbf{q},\dot{\mathbf{q}})\dot{\mathbf{q}} + \boldsymbol{\tau}_g(\mathbf{q})
= \mathbf{Y}(\mathbf{q},\dot{\mathbf{q}},\ddot{\mathbf{q}})\,\boldsymbol{\pi}
$$

where $$\mathbf{Y}$$ is the regressor matrix and $$\boldsymbol{\pi}$$ stacks the parameters of all links. If we collect data along an exciting trajectory and stack the equations, we will have a linear least-squares problem:

$$
\hat{\boldsymbol{\pi}} = \arg\min_{\boldsymbol{\pi}} \big\|\mathbf{Y}_{\mathrm{stack}}\,\boldsymbol{\pi} - \boldsymbol{\tau}_{\mathrm{stack}}\big\|^2
$$

For a legged robot, the floating base and the contact forces enter the equations too, so either the robot is held up (legs in the air as seen in [project page](/projects/quadruped-identification)), or the contact forces are measured or included in the problem [3].

## Physical consistency
Plain least squares can return parameters no real body could have, such as negative masses, or inertia tensors that violate the triangle inequality. A model like that can make a controller or an estimator misbehave. The fix is to constrain the problem with inequalities such as positive mass, a positive definite inertia tensor, and the triangle inequalities on its principal moments can all be written as **linear matrix inequalities (LMIs)** in the parameters [4].

## Online: payload identification
A related problem is adapting online when the robot picks up a load, which mainly changes the body mass and center of mass. Approaches range from estimating the payload directly [5, 6] to adaptive or Kalman-filter-based updates of the model inside the MPC [7].

I'll add our own identification experiments here as they progress (you can see a teaser on the [project page](/projects/quadruped-identification)).

## References
1. X. Chang, H. An and H. Ma, "Modeling and base parameters identification of legged robots," Robotica, 2022.
2. Q. Leboutet et al., "Inertial parameter identification in robotics: A survey," Applied Sciences, 2021.
3. S. Khorshidi et al., "Physically-consistent parameter identification of robots in contact," ICRA 2025.
4. C. D. Sousa and R. Cortesão, "Inertia tensor properties in robot dynamics identification: A linear matrix inequality approach," IEEE/ASME Transactions on Mechatronics, 2019.
5. G. Tournois et al., "Online payload identification for quadruped robots," IROS 2017.
6. C. Ding et al., "Locomotion control of quadruped robots with online center of mass adaptation and payload identification," IEEE Access, 2020.
7. L. Amanzadeh et al., "Predictive control with indirect adaptive laws for payload transportation by quadrupedal robots," IEEE RA-L, 2024.
