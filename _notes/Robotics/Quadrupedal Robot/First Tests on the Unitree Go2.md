---
layout: note
tags:
  - "Robotics"
  - "Quadrupedal Robot"
  - "Control"
  - "Quadrupedal"
title: "First Tests on the Unitree Go2"
date: 2026-12-08
excerpt: "A progress update on our quadrupedal robot project: our locomotion algorithms running on a real Unitree Go2, on tile and on carpet."
---

After testing in [simulation](/notes/Robotics/Quadrupedal Robot/Quadruped Gaits in MuJoCo), we took our algorithms to a real robot. This is the next step in the [quadrupedal robot project](/notes/Robotics/Quadrupedal Robot/Quadrupedal Robot Project): running our own controller on a Unitree Go2 instead of the factory one. The clips below are short excerpts from the test sessions on December 7, 2026.

For these early tests, the robot hangs from a harness on a wheeled frame that rolls along with it. If the controller fails, the frame catches the robot before it hits the floor.

## Walking
A side view of the robot walking across the lab, with the camera following it.

{% include video.html src="/assets/Projects/quadruped-updates/go2-walk-tracking.mp4" autoplay=true aspect="16 / 9" caption="Unitree Go2 walking with our controller" %}

{% include video.html src="/assets/Projects/quadruped-updates/go2-walk-side.mp4" autoplay=true aspect="16 / 9" caption="Side view" %}

A closer look at the legs during steady walking:

{% include video.html src="/assets/Projects/quadruped-updates/go2-walk-closeup.mp4" autoplay=true aspect="16 / 9" caption="Close-up of steady walking" %}

## Different floors
Next, we tried a carpet. The softer surface changes how the feet touch the ground, which is a good test of how robust the controller is.

{% include video.html src="/assets/Projects/quadruped-updates/go2-walk-carpet.mp4" autoplay=true aspect="16 / 9" caption="Walking on carpet" %}

{% include video.html src="/assets/Projects/quadruped-updates/go2-walk-front.mp4" autoplay=true aspect="16 / 9" caption="Front view on carpet" %}

There is still a lot to do before the robot can walk without the safety frame, and I'll keep posting updates as we go :)

**Update:** our own quadruped is now walking outdoors without a frame. See [First Tests on Our Own Quadruped](/notes/Robotics/Quadrupedal Robot/First Tests on Our Own Quadruped).
