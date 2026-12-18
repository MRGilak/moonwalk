---
layout: note
tags:
  - "Control"
  - "Adaptive Control"
  - "MFAC"
  - "IEEE"
  - "IEEE2011"
  - "IEEE Control Systems Technology"
title: "A Novel Data-Driven Control Approach for a Class of Discrete-Time Nonlinear Systems"
date: 2025-07-20
excerpt: "This paper introduces a novel control approach for discrete-time nonlinear systems. It proposes an equivalent PFDL description and estimates parameter Φ online."
---

> **Summary**
>
> This paper introduces (and contributes to) [MFAC](/notes/Control/Adaptive Control/MFAC/MFAC/).
> A general SISO nonlinear system is considered as:
> $$
> y(k+1)=f(y(k),...,y(k-n_y),u(k),...,u(k-n_u))
> $$
> A constant $$L$$ under the name _control input length constant of linearization_ has been introduced. Under two very simple assumptions (one of them being that the system has to be Lipschitz), an equivalent PFDL description is introduced:
> $$
> \Delta y(k+1) = \Phi^T(k) \Delta U(k)
> $$
> Parameter $$\Phi$$ is then estimated online and used for calculating the control input that minimizes a one-step-ahead cost function.
{: .callout .callout-summary}

 
This paper introduces and contributes to [MFAC](/notes/Control/Adaptive Control/MFAC/MFAC/), especially PFDL and CFDL.