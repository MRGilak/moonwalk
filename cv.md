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

I am a control engineering student at Sharif University of Technology, working
on nonlinear and optimal control, model predictive control, and legged
robotics. I also help run control courses and labs, and work on a quadruped
robotics platform.

## Education

**Control Engineering (B.Sc.)** — Sharif University of Technology  
*Expected graduation 2027*

## Experience

**Teaching and lab work** — Sharif University of Technology  
*2024–Present*  
Linear Control, Industrial Control, Optimal Control, and Simulation in Control Lab.

**Robotics work** — Fasta Robotics  
*2025–Present*  
Control, estimation, and contact detection on a quadruped robot platform.

## Selected publications

See the [Publications](/publications/) page.