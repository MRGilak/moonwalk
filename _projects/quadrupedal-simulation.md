---
layout: page
title: Quadruped Simulation
desc: Isaac Sim and Mujoco simulation for quadrupedal locomotion.
image: /assets/Projects/project-thumbnails/quadrupedal-locomotion-isaac-poster.jpg
image_video: /assets/Projects/project-thumbnails/quadrupedal-locomotion-isaac.mp4
image_alt: Isaac Sim and Mujoco simulation for quadrupedal locomotion
media_wide: true
featured_order: 2
home_sections:
  - featured
---

We test every part of the [locomotion pipeline](/projects/quadrupedal-locomotion) in simulation before it goes near the robot: the [MPC](/notes/Robotics/Quadrupedal Robot/Model Predictive Control for Quadrupeds), [WBC](/notes/Robotics/Quadrupedal Robot/Whole-Body Control for Quadrupeds) and [state estimator](/notes/Robotics/Quadrupedal Robot/State Estimation for Quadrupeds) run in lockstep with MuJoCo at 1 kHz. We use Isaac Sim as well. Simulation is also where we can generate ground-truth contact labels to evaluate our [contact estimators](/projects/contact-detection).

**Update (December 2026):** see [Quadruped Gaits in MuJoCo](/notes/Robotics/Quadrupedal Robot/Quadruped Gaits in MuJoCo) for trot, pace, bound, pronk and crawl gaits in simulation.

{% include video.html src="/assets/Projects/project-thumbnails/quadrupedal-locomotion-isaac.mp4" autoplay=true aspect="1080 / 607" %}

{% include video.html src="/assets/Projects/project-thumbnails/quadrupedal-locomotion-mujoco.mp4" autoplay=true aspect="1138 / 640" %}
