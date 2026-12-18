---
layout: note
tags:
  - "Robotics"
  - "Quadrupedal Robot"
  - "Control"
  - "Quadrupedal"
title: "Gait Scheduling"
date: 2026-12-17
excerpt: "A periodic phase-based gait scheduler decides which feet should be in stance and which in swing, so the MPC only has to optimize forces."
---

This note is part of the [quadrupedal robot project](/notes/Robotics/Quadrupedal Robot/Quadrupedal Robot Project). Each leg alternates between **stance** (foot on the ground, carrying force) and **swing** (foot in the air, moving to the next foothold). The gait scheduler decides the timing of these phases in advance.

Each leg $$i$$ has a normalized phase $$s_i(t)\in[0,1)$$ that increases by $$1/t_g$$ per second and wraps around at one, where $$t_g$$ is the gait period. With the **duty factor** $$\gamma\in(0,1)$$, the fraction of the period spent in stance, the leg is scheduled in stance when $$s_i<\gamma$$ and in swing otherwise.

The **phase offsets** between the legs define the gait. In a trot, the diagonal pairs (front-left/rear-right and front-right/rear-left) share a phase and the two pairs are offset by half a period. Pace, bound, pronk and crawl are just different offsets (and duty factors); you can see all five running in [Quadruped Gaits in MuJoCo](/notes/Robotics/Quadrupedal Robot/Quadruped Gaits in MuJoCo).

In swing, the foot follows a trajectory from liftoff to the next foothold, chosen from the body state and the commanded velocity. In stance, the foot must stay at rest.

Why fix the schedule ahead of time? Choosing which feet are in contact is a combinatorial problem. Fixing it lets the [MPC](/notes/Robotics/Quadrupedal Robot/Model Predictive Control for Quadrupeds) optimize only over forces.

The catch: the schedule only *predicts* contact. Real feet touch down early or late, lose contact, or slip. That's the gap [contact detection](/notes/Robotics/Quadrupedal Robot/Contact Detection/Contact Detection) fills by inferring the *actual* contact from measurements.
