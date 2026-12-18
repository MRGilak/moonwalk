---
layout: note
tags:
  - "Robotics"
  - "Quadrupedal Robot"
  - "Contact Detection"
  - "Estimation"
  - "Kalman filter"
title: "Interacting Multiple Model Contact Detection"
date: 2026-12-17
excerpt: "The Interacting Multiple Model (IMM) filter runs one Kalman filter per contact mode (swing, stance, collision) and lets the measurements decide how likely each mode is."
---

A foot doesn't just switch between "contact" and "no contact"; it switches between physically different behaviors: which are swinging freely, standing still, or hitting something. The **Interacting Multiple Model (IMM)** filter [1] is built for exactly this kind of switching system. Instead of one filter and a threshold (like the [generalized momentum approach](/notes/Robotics/Quadrupedal Robot/Contact Detection/Generalized Momentum Contact Estimation)), it runs one Kalman filter per mode and keeps track of how probable each mode is. It has been applied to contact detection in [2, 3]. The estimator of [3] is the second baseline in our work (we call it **IMM**).

## The IMM in one cycle
Assume there are $$n_m$$ modes. Mode switching is a Markov chain with transition probabilities $$\pi_{j'j} = \Pr(\text{mode } j \text{ now} \mid \text{mode } j' \text{ before})$$. Each mode $$j$$ has its own estimate $$\hat{\mathbf{x}}^j$$, covariance $$\mathbf{P}^j$$ and probability $$\rho^j$$. One cycle is:

1. **Predict the mode probabilities:** $$\bar\rho_k^j = \sum_{j'}\pi_{j'j}\rho_{k-1}^{j'}$$.
2. **Mix:** each filter starts from a weighted mix of all the previous estimates, with weights $$\rho^{j'\mid j} = \pi_{j'j}\rho_{k-1}^{j'}/\bar\rho_k^j$$. The mixed covariance also includes the spread between the means.
3. **Filter:** run the Kalman prediction and correction of each mode with its own model.
4. **Score each mode** by how well it explained the measurement, i.e. the likelihood of its innovation $$\boldsymbol{\nu}^j$$:

$$
\lambda_k^j = \mathcal{N}\big(\boldsymbol{\nu}_k^j;\ \mathbf{0},\ \mathbf{P}_{\nu,k}^j\big),
\qquad
\rho_k^j = \frac{\lambda_k^j\,\bar\rho_k^j}{\sum_{j'}\lambda_k^{j'}\,\bar\rho_k^{j'}}
$$

5. **Combine:** $$\hat{\mathbf{x}}_k = \sum_j \rho_k^j\,\hat{\mathbf{x}}_k^j$$, and the covariance likewise (plus the spread term).

The mode probabilities $$\rho^j$$ *are* the contact mode, i.e. the probability that this foot is in swing, stance or collision. In practice, we might compute them in the log domain to avoid numerical underflow.

## IMM for contact
In [3], each leg gets an IMM whose state is the leg momentum and the foot force (the same model as in the [GM note](/notes/Robotics/Quadrupedal Robot/Contact Detection/Generalized Momentum Contact Estimation)), with modes for **swing**, **stance**, and **collision**. The modes differ in their dynamics and measurements:
- in **swing**, the force is removed from the dynamics with a selection matrix, and a zero-force pseudo-measurement pulls the force estimate to zero;
- in **stance** and **collision**, the force is part of the dynamics, and friction-cone parameters help separate a normal ground contact from an impact.

A second measurement on top of the momentum is a **pseudo-force**: the foot force that, according to the leg dynamics, would make the foot acceleration zero. With $$\boldsymbol{\Lambda}_i = (\mathbf{J}_i\mathbf{M}_i^{-1}\mathbf{J}_i^{\mathsf T})^{-1}$$ the operational-space inertia of the leg:

$$
\mathbf{f}_{\mathrm{pf},i} = -\boldsymbol{\Lambda}_i\Big[\mathbf{J}_i\mathbf{M}_i^{-1}\big(\boldsymbol{\tau}_i - \boldsymbol{\tau}_{g,i} - \mathbf{C}_i\dot{\mathbf{q}}_i\big) + \dot{\mathbf{J}}_i\dot{\mathbf{q}}_i\Big]
$$

Compared with thresholding, the IMM gets contact *and* collision probabilities from one estimator, and the mode probabilities are a principled confidence measure.

## Where it struggles
- The physical constraints of each mode (e.g. a stance foot doesn't move, a stance force lies in the friction cone) are used only partially.
- When a stance foot is **lightly loaded**, the swing mode's zero-force pseudo-measurement pulls the combined force estimate down, and the decision can flip to swing in mid-stance.
- There's no **slip** mode. Slip is usually detected separately, inside the state estimator or by a dedicated module.

Those gaps are what our own estimator targets. More on that once the thesis is out :)

## References
1. H. A. P. Blom and Y. Bar-Shalom, "The interacting multiple model algorithm for systems with Markovian switching coefficients," IEEE Transactions on Automatic Control, 1988.
2. M. Menner and K. Berntorp, "Simultaneous state estimation and contact detection for legged robots by multiple-model Kalman filtering," ECC 2024.
3. Z. Zhou, S. Di Cairano, Y. Wang and K. Berntorp, "Simultaneous collision detection and force estimation for dynamic quadrupedal locomotion," ICRA 2025.
