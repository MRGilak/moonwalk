---
layout: page
title: CV
permalink: /cv/
---

<!-- Drop your PDF in assets/CV/Mohammadreza-Gilak-CV.pdf and it will be
     served at this page (the download link and preview below pick it up). -->

{%- assign cv_pdf = '/assets/CV/Mohammadreza-Gilak-CV.pdf' | relative_url -%}
<div class="cv-actions">
  <a class="btn btn--accent" href="{{ cv_pdf }}" download>Download PDF</a>
  <a class="btn" href="{{ cv_pdf }}" target="_blank" rel="noopener">Open in new tab</a>
</div>

<!-- Rendered with PDF.js (assets/js/cv-viewer.js) so it shows on every
     browser, including phones, instead of triggering a download. -->
<div class="cv-viewer" data-cv-viewer data-pdf="{{ cv_pdf }}">
  <p class="cv-viewer__status" data-cv-status>Loading CV…</p>
  <div class="cv-viewer__pages" data-cv-pages></div>
  <noscript><p class="cv-viewer__status">The preview needs JavaScript. Use the buttons above to open or download the PDF.</p></noscript>
</div>
<script type="module" src="{{ '/assets/js/cv-viewer.js' | relative_url }}"></script>

---

## Summary

M.Sc. student in Control Engineering at Sharif University of Technology, with
research and development experience in nonlinear control, optimal control, model
predictive control, state estimation, and legged robotic systems. I have developed
open-source control software with 3500+ installations through PyPI and MATLAB File
Exchange.

## Education

**M.Sc. in Electrical Engineering – Control Engineering** — Sharif University of Technology  
*2024–Present* · GPA 19.24/20

**B.Sc. in Electrical Engineering – Control Engineering** — Sharif University of Technology  
*2019–2024*

## Experience

**Robotics Engineer** — Sharif University of Technology  
*Sept 2025–Present*  
MPC, whole-body control, state estimation and contact detection for a quadruped robot platform, in MuJoCo, Isaac Sim and on hardware.

**Teaching Assistant & Lab Instructor** — Sharif University of Technology  
*Sept 2024–Present*  
Optimal Control and Industrial Control (assignments and projects); sole instructor for Linear Control Lab and Simulation in Control Lab.

**Graduate Research Assistant & Lab Coordinator** — Sensor Fusion and Advanced Control Lab, Sharif University of Technology  
*Jan 2025–Present*

## Selected publications

See the [Publications](/publications/) page.