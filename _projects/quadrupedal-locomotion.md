---
layout: page
title: Quadruped Locomotion
desc: Model Predictive Control for quadrupedal locomotion.
image: /assets/Projects/project-thumbnails/quadrupedal-locomotion-poster.jpg
image_video: /assets/Projects/project-thumbnails/quadrupedal-locomotion.mp4
image_alt: Model Predictive Control for quadrupedal locomotion
media_wide: true
featured_order: 1
home_sections:
  - featured
---

Our locomotion controller follows the now-standard MPC + WBC structure. A gait scheduler fixes when each foot is on the ground, an MPC plans the ground reaction forces over a short horizon, and a whole-body controller turns them into joint torques. A state estimator closes the loop. Each part has a short note:

- [Model Predictive Control for Quadrupeds](/notes/Robotics/Quadrupedal Robot/Model Predictive Control for Quadrupeds): planning contact forces with a single rigid body model
- [Whole-Body Control for Quadrupeds](/notes/Robotics/Quadrupedal Robot/Whole-Body Control for Quadrupeds): prioritized tasks, a force-correcting QP, and joint torques
- [Gait Scheduling](/notes/Robotics/Quadrupedal Robot/Gait Scheduling): deciding which feet are in stance and which in swing
- [State Estimation for Quadrupeds](/notes/Robotics/Quadrupedal Robot/State Estimation for Quadrupeds): orientation from the IMU, velocity from leg odometry
- [Contact Detection](/projects/contact-detection): knowing which feet are *actually* on the ground

**Update (December 2026):** see [First Tests on the Unitree Go2](/notes/Robotics/Quadrupedal Robot/First Tests on the Unitree Go2) for our algorithms running on the real robot, and [First Tests on Our Own Quadruped](/notes/Robotics/Quadrupedal Robot/First Tests on Our Own Quadruped) for the robot we built ourselves walking outdoors.

{% include video.html src="/assets/Projects/project-thumbnails/quadrupedal-locomotion.mp4" autoplay=true aspect="1 / 1" %}
