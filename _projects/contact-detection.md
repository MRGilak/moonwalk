---
layout: page
title: Contact Detection
desc: Contact and collision detection for quadrupedal locomotion gait planning.
image: /assets/Projects/project-thumbnails/contact-detection-poster.jpg
image_video: /assets/Projects/project-thumbnails/contact-detection.mp4
image_alt: Contact Detection
featured_order: 3
home_sections:
  - featured
---

Contact detection is the main topic of my master's thesis. Knowing which feet are on the ground, and whether they are slipping or have hit something, feeds straight into [state estimation](/notes/Robotics/Quadrupedal Robot/State Estimation for Quadrupeds) (leg odometry) and [whole-body control](/notes/Robotics/Quadrupedal Robot/Whole-Body Control for Quadrupeds). These notes cover the background and the two baseline methods we compare against:

- [Contact Detection](/notes/Robotics/Quadrupedal Robot/Contact Detection/Contact Detection): why force sensors weren't enough, and the general idea
- [Generalized Momentum Contact Estimation](/notes/Robotics/Quadrupedal Robot/Contact Detection/Generalized Momentum Contact Estimation): estimating the foot force from joint data, then thresholding it
- [Interacting Multiple Model Contact Estimation](/notes/Robotics/Quadrupedal Robot/Contact Detection/Interacting Multiple Model Contact Estimation): one Kalman filter per contact mode, with mode probabilities

Our own constrained multi-model estimator will be added once the thesis is published.
