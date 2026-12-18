---
layout: note
tags:
  - "Robotics"
  - "Quadrupedal Robot"
  - "Control"
  - "Quadrupedal"
title: "First Tests on Our Own Quadruped"
date: 2026-12-17
excerpt: "A progress update on our quadrupedal robot project: the quadruped we built ourselves, walking outdoors without a safety frame on paving, a slope, a curb and rough ground."
---

After [simulation](/notes/Robotics/Quadrupedal Robot/Quadruped Gaits in MuJoCo) and the [first tests on a Unitree Go2](/notes/Robotics/Quadrupedal Robot/First Tests on the Unitree Go2), this is the step we have been working towards in the [quadrupedal robot project](/notes/Robotics/Quadrupedal Robot/Quadrupedal Robot Project): our controller running on **the quadruped we built ourselves**, from the legs to the electronics. It grew out of the [single leg project](/notes/Robotics/Single Leg Project/Single Leg Project/), where we first built and controlled one leg on its own.

Unlike the Go2 tests, these clips were filmed outdoors on the university campus, and the robot walks **without the safety frame**. Each test below makes things a little harder for the controller.

## Walking on paving
The robot starts lying on the ground next to a curb, stands up, and walks across the paving stones. The uneven gaps between the stones already mean the feet never land on perfectly flat ground.

{% include video.html src="/assets/Projects/quadruped-updates/robot-walk-outdoor.mp4" autoplay=true aspect="16 / 9" caption="Standing up and walking on paving stones" %}

## Walking on a slope
Next, an inclined courtyard, covered in fallen leaves. On a slope, gravity pulls the body downhill, and the legs have to keep the body level while the ground under each foot sits at a different height.

{% include video.html src="/assets/Projects/quadruped-updates/robot-ramp.mp4" autoplay=true aspect="16 / 9" caption="Walking up and down a slope" %}

## Stepping down a curb
Here the robot walks off a raised edge. For a moment the front feet find no ground where the controller expects it, which is exactly where [knowing which feet are actually in contact](/notes/Robotics/Quadrupedal Robot/Contact Detection/Contact Detection) matters.

{% include video.html src="/assets/Projects/quadruped-updates/robot-step-down.mp4" autoplay=true aspect="16 / 9" caption="Stepping down a curb" %}

## Rough terrain
The hardest test so far: over the curb and into a flower bed of soft soil, grass, roots and dry leaves, and back out onto the pavement. Soft ground gives way under the feet, so contacts are late, early or slippery, and the [state estimate](/notes/Robotics/Quadrupedal Robot/State Estimation for Quadrupeds) has to cope with feet that don't stay still.

{% include video.html src="/assets/Projects/quadruped-updates/robot-rough-terrain.mp4" autoplay=true aspect="16 / 9" caption="Walking through a flower bed and back" %}

## Moving the body in place
Finally, something more playful, back indoors: the feet stay on the ground while the robot moves its body around. Holding the feet still while the body moves is a small taste of what [whole-body control](/notes/Robotics/Quadrupedal Robot/Whole-Body Control for Quadrupeds) does all the time.

{% include video.html src="/assets/Projects/quadruped-updates/robot-body-motion.mp4" autoplay=true aspect="16 / 9" caption="Moving the body with the feet planted" %}

## What's next
Going from a commercial robot in a safety frame to our own robot walking freely outside is a big step for the team. Next, we want to push to faster [gaits](/notes/Robotics/Quadrupedal Robot/Gait Scheduling) beyond walking, like the ones we already run in [simulation](/notes/Robotics/Quadrupedal Robot/Quadruped Gaits in MuJoCo), and make the robot more robust on rough ground. More updates soon :)
