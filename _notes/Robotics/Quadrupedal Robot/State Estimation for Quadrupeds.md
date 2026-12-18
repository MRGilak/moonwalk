---
layout: note
tags:
  - "Robotics"
  - "Quadrupedal Robot"
  - "Estimation"
  - "Quadrupedal"
  - "Kalman filter"
title: "State Estimation for Quadrupeds"
date: 2026-12-17
excerpt: "Estimating a quadruped's orientation, velocity and position from only an IMU and joint encoders: an XKF for orientation and a Kalman filter fed by leg odometry."
---

This note is part of the [quadrupedal robot project](/notes/Robotics/Quadrupedal Robot/Quadrupedal Robot Project). The controllers ([MPC](/notes/Robotics/Quadrupedal Robot/Model Predictive Control for Quadrupeds) and [WBC](/notes/Robotics/Quadrupedal Robot/Whole-Body Control for Quadrupeds)) need the body's orientation, velocity and position. We only use **proprioceptive** sensors, i.e. an IMU (gyroscope + accelerometer) and the joint encoders. Following [1], orientation is estimated separately from translation, which turns the translational part into a plain linear Kalman filter.

## Orientation
The orientation is a unit quaternion $$\boldsymbol{\epsilon}$$, propagated by integrating the gyroscope, $$\boldsymbol{\omega} = \boldsymbol{\omega}_m - \mathbf{b}_g$$, with a slowly varying gyro bias $$\mathbf{b}_g$$ in the filter state. The accelerometer is the correction we need, meaning when the body isn't accelerating much, it mostly measures gravity, which fixes roll and pitch.

The filter is an **Exogenous Kalman Filter (XKF)**, which consists of a nonlinear observer, which first produces a nominal estimate, and the Kalman filter that linearizes around *that* nominal trajectory instead of around its own estimate (as an EKF would). This keeps the global stability of the observer and the near-optimal noise handling of the Kalman filter.

One thing to keep in mind is that **yaw is unobservable** with only an IMU. Rotating about gravity doesn't change the measured gravity vector, so yaw comes purely from integrating the gyro, and its error grows over time. This problem should be fixed by using LiDARs and cameras.

## Leg odometry
If foot $$i$$ is in stance and not slipping, it's at rest relative to the ground (zero velocity), so the body must be moving opposite to the foot's motion relative to the body:

$$
\mathbf{v}_{B,i} = -\dot{\mathbf{r}}_i - \boldsymbol{\omega}\times\mathbf{r}_i,
\qquad
\mathbf{r}_i = \mathrm{fk}_i(\mathbf{q}_i),\quad \dot{\mathbf{r}}_i = \mathbf{J}_i(\mathbf{q}_i)\dot{\mathbf{q}}_i
$$

The odometry measurement is the average of these over the set of feet considered to be in valid contact. Which feet go into that set is decided by the [contact detector](/notes/Robotics/Quadrupedal Robot/Contact Detection/Contact Detection). A swinging or slipping foot breaks the "foot at rest" assumption and corrupts the velocity estimate.

## Position and velocity
The state is the body position and velocity in the world frame, $$\mathbf{x} = [\mathbf{r}_B;\ \mathbf{v}_B]$$, with a constant-acceleration model driven by the gravity-compensated, rotated accelerometer reading:

$$
\mathbf{x}_{k+1} =
\begin{bmatrix}\mathbf{I} & \Delta t\,\mathbf{I}\\ \mathbf{0} & \mathbf{I}\end{bmatrix}\mathbf{x}_k
+ \begin{bmatrix}\tfrac12\Delta t^2\,\mathbf{I}\\ \Delta t\,\mathbf{I}\end{bmatrix}\mathbf{a}_{B,k} + \mathbf{w}_k,
\qquad
\mathbf{z}_k = \mathbf{v}_{B,\mathrm{leg}} = \begin{bmatrix}\mathbf{0} & \mathbf{I}\end{bmatrix}\mathbf{x}_k + \boldsymbol{\eta}_k
$$

A standard Kalman filter does the rest. It predicts with the IMU and corrects with the leg-odometry velocity. If no foot is in valid contact (e.g. mid-flight in a pronk), it just keeps the prediction.

Odometry bounds the velocity drift of integrating the accelerometer, but without an absolute measurement, such as with an exteroceptive sensor, the horizontal position still drifts slowly.

## References
1. Y. Nisticò et al., "MUSE: A real-time multi-sensor state estimator for quadruped robots," IEEE RA-L, 2025.
2. D. Simon, *Optimal State Estimation: Kalman, H∞, and Nonlinear Approaches*, Wiley.
