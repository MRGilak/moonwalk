---
layout: note
tags:
  - "Control"
  - "Adaptive Control"
  - "MFAC"
  - "IEEE"
  - "IEEE2011"
  - "IEEE Control Systems Technology"
  - "MIMO"
title: "Data-Driven Model-Free Adaptive Control for a  Class of MIMO Nonlinear Discrete-Time Systems"
date: 2025-07-20
excerpt: "Data-driven model-free adaptive control is applied to MIMO nonlinear discrete-time systems. A general system is considered with input and output of the same length."
---

> **Summary**
>
> This paper introduces (and contributes to) [MFAC](/notes/Control/Adaptive Control/MFAC/MFAC/).
> A general MIMO nonlinear system is considered as:
> $$
> y(k+1)=f(y(k),...,y(k-n_y),u(k),...,u(k-n_u))
> $$
> Note that the length of the input and the output have to be the same ($$p$$). A constant $$L$$ under the name _control input length constant of linearization_ has been introduced. Under several simple assumptions, an equivalent PFDL description is introduced:
> $$
> \Delta y(k+1) = \bar{\Phi}^T(k) \bar{\Delta U(k)}
> $$
> Parameter $$\Phi$$ is then estimated online and used for calculating the control input that minimizes a one-step-ahead cost function.
{: .callout .callout-summary}

 
This paper introduces and contributes to [MFAC](/notes/Control/Adaptive Control/MFAC/MFAC/), especially PFDL and CFDL.