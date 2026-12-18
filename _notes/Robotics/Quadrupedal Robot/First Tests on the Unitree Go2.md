---
layout: note
tags:
  - "Robotics"
  - "Quadrupedal Robot"
  - "Control"
  - "Quadrupedal"
title: "First Tests on the Unitree Go2"
date: 2026-12-08
excerpt: "Our controller running four gaits on a real Unitree Go2: trot, bound, pronk and dance."
---

After testing our controller in [simulation](/notes/Robotics/Quadrupedal Robot/Quadruped Gaits in MuJoCo), we ran it on a Unitree Go2 as part of the [quadrupedal robot project](/notes/Robotics/Quadrupedal Robot/Quadrupedal Robot Project). We tested four [gaits](/notes/Robotics/Quadrupedal Robot/Gait Scheduling). The frame around the robot is only there to catch it if something goes wrong.

## Trot
The diagonal legs move together.

{% include video.html src="/assets/Projects/quadruped-updates/go2-trot.mp4" autoplay=true aspect="16 / 9" caption="Trotting on the Go2" %}

## Bound
The front legs move as one pair and the rear legs as the other.

{% include video.html src="/assets/Projects/quadruped-updates/go2-bound.mp4" autoplay=true aspect="16 / 9" caption="Bounding on the Go2" %}

## Pronk
All four legs leave and touch the ground at the same time.

{% include video.html src="/assets/Projects/quadruped-updates/go2-pronk.mp4" autoplay=true aspect="16 / 9" caption="Pronking on the Go2" %}

## Dance
The robot moves its body around while all four feet are on the ground using [MPC](/notes/Robotics/Quadrupedal Robot/Model Predictive Control for Quadrupeds) and [WBC](/notes/Robotics/Quadrupedal Robot/Whole-Body Control for Quadrupeds).

{% include video.html src="/assets/Projects/quadruped-updates/go2-dance.mp4" autoplay=true aspect="16 / 9" caption="Dancing on the Go2" %}

We have also tested the controller on the robot we built. You can see those tests in [First Tests on Our Own Quadruped](/notes/Robotics/Quadrupedal Robot/First Tests on Our Own Quadruped).
