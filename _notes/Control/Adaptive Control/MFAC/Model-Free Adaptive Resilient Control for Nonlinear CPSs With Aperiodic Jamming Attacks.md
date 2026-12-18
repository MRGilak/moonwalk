---
layout: note
tags:
  - "Control"
  - "Adaptive Control"
  - "MFAC"
  - "CPS"
  - "DoS"
  - "IEEE"
  - "IEEE2023"
  - "IEEE Cybernetics"
title: "Model-Free Adaptive Resilient Control for Nonlinear CPSs With Aperiodic Jamming Attacks"
date: 2025-07-13
excerpt: "Model-free adaptive control is used to predict and control nonlinear systems. It adapts to aperiodic jamming attacks by modifying system estimation and control laws."
---

> **Summary**
>
> This paper uses model free adaptive control ([MFAC](/notes/Control/Adaptive Control/MFAC/MFAC/)) to deal with any nonlinear system and make a prediction $$\hat{y}(t+1)$$ . This prediction is then used and based on a cost function minimization, a control law is derived.
> In case of DoS attacks, both the system estimation and control law part change. The estimation is kept unchanged in absence of useful information and the control law is kept the same as well.
>
> > **Note that the control input is not kept unchanged. Only the adaptation is stopped and the control law doesn't change.**
> {: .callout .callout-note}
>
{: .callout .callout-summary}


This paper is based on [MFAC](/notes/Control/Adaptive Control/MFAC/MFAC/).

![Pasted image 20250713115014.png](/assets/Control/Adaptive Control/MFAC/Pasted image 20250713115014.png)