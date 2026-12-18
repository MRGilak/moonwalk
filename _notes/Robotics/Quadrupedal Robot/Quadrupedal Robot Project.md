---
layout: note
tags:
  - "Robotics"
  - "Quadrupedal Robot"
  - "Control"
  - "Quadrupedal"
title: "Quadrupedal Robot Project"
date: 2026-03-01
excerpt: "The Quadrupedal Robot Project involves designing and controlling a robot with four legs. Researchers are addressing challenges such as leg control and contact detection."
---

As a part of my master's thesis in Sharif University of Technology, I am working with a team on building a quadrupedal robot. To this end, we first started the [single leg project](/notes/Robotics/Single Leg Project/Single Leg Project/) to just build, model and control a single robotic leg. You can take a look at the final results in [here](/notes/Robotics/Single Leg Project/Single Leg Robot Controller Real-world Implementation/).

After the successful experience with the [single leg project](/notes/Robotics/Single Leg Project/Single Leg Project/), we moved on to building a complete quadruped robot. You can take a look at [simulations](/notes/Robotics/Quadrupedal Robot/Quadruped Gaits in MuJoCo/) and hardware results, first on a [Unitree Go2](/notes/Robotics/Quadrupedal Robot/First Tests on the Unitree Go2/) and then on [our own robot](/notes/Robotics/Quadrupedal Robot/First Tests on Our Own Quadruped/) results.

## Notes
Brief explanations of the building blocks of our pipeline:
- Control: [Model Predictive Control](/notes/Robotics/Quadrupedal Robot/Model Predictive Control for Quadrupeds), [Whole-Body Control](/notes/Robotics/Quadrupedal Robot/Whole-Body Control for Quadrupeds), [Gait Scheduling](/notes/Robotics/Quadrupedal Robot/Gait Scheduling)
- Estimation: [State Estimation](/notes/Robotics/Quadrupedal Robot/State Estimation for Quadrupeds), [Generalized Momentum Contact Estimation](/notes/Robotics/Quadrupedal Robot/Contact Detection/Generalized Momentum Contact Estimation), [Interacting Multiple Model Contact Estimation](/notes/Robotics/Quadrupedal Robot/Contact Detection/Interacting Multiple Model Contact Estimation)
- Modeling: [System Identification](/notes/Robotics/Quadrupedal Robot/System Identification for Quadrupeds)
