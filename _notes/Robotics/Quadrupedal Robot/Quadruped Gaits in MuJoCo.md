---
layout: note
tags:
  - "Robotics"
  - "Quadrupedal Robot"
  - "Simulation"
  - "Control"
  - "Quadrupedal"
title: "Quadruped Gaits in MuJoCo"
date: 2026-12-08
excerpt: "A progress update on our quadrupedal robot project: the same controller running five different gaits (trot, pace, bound, pronk and crawl) in MuJoCo."
---

Before running anything on hardware, we test every change in simulation. Here is a quick update from the [quadrupedal robot project](/notes/Robotics/Quadrupedal Robot/Quadrupedal Robot Project), which shows the controller running five different gaits in MuJoCo.

A gait is just the timing pattern that decides which feet are on the ground at each moment. Changing that pattern changes how the robot moves, even when the rest of the controller stays the same. You can read more about gaits in [this note+](/notes/Robotics/Quadrupedal Robot/Gait Scheduling).

## Trot
The diagonal legs move together (front-left with rear-right, front-right with rear-left). It is the most common gait for quadrupeds because it is stable over a wide range of speeds.

{% include video.html src="/assets/Projects/quadruped-updates/mujoco-trot.mp4" autoplay=true aspect="16 / 9" caption="Trotting in MuJoCo" %}

## Pace
The two legs on the same side move together. Because the support switches from one side to the other, the body sways left and right a little.

{% include video.html src="/assets/Projects/quadruped-updates/mujoco-pace.mp4" autoplay=true aspect="16 / 9" caption="Pacing in MuJoCo" %}

## Bound
The front legs move as one pair and the rear legs as the other, so the body pitches back and forth on every stride.

{% include video.html src="/assets/Projects/quadruped-updates/mujoco-bound.mp4" autoplay=true aspect="16 / 9" caption="Bounding in MuJoCo" %}

## Pronk
All four legs leave and touch the ground at the same time, so the robot hops forward.

{% include video.html src="/assets/Projects/quadruped-updates/mujoco-pronk.mp4" autoplay=true aspect="16 / 9" caption="Pronking in MuJoCo" %}

## Crawl
Only one leg is in the air at a time. It is slow, but at least three feet are always on the ground, which makes it one the most statically stable gaits.

{% include video.html src="/assets/Projects/quadruped-updates/mujoco-crawl.mp4" autoplay=true aspect="16 / 9" caption="Crawling in MuJoCo" %}

## Gallop
Gallop gait

{% include video.html src="/assets/Projects/quadruped-updates/mujoco-gallop.mp4" autoplay=true aspect="16 / 9" caption="Crawling in MuJoCo" %}

## Three-legged Gait
We decided to play around with this one. If any duty factor and phase can be set for a foot, why not make one of the robot's feet stay in the air the whole time? That's how we got the three legged gait.

{% include video.html src="/assets/Projects/quadruped-updates/mujoco-three_leg.mp4" autoplay=true aspect="16 / 9" caption="Crawling in MuJoCo" %}

Next step would be to move these from simulation to the real robot. You can see our first hardware tests [on a Unitree Go2](/notes/Robotics/Quadrupedal Robot/First Tests on the Unitree Go2) and [on our own robot](/notes/Robotics/Quadrupedal Robot/First Tests on Our Own Quadruped) to see them in play.
