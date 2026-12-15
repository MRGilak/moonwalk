// Fluent behaviors (site-wide)
// - App bar: acrylic once scrolled, mobile flyout menu, sliding selection pill
// - Scroll-spy on the home page (Projects / Notes light up as you scroll)
// - Reveal light: surfaces get --mx/--my so a soft light follows the pointer
// - Note pages: "On this page" table of contents with active-section tracking
// - Home glance card: numbers count up when they come into view
// Everything degrades to plain links/markup if this script does not run.

(function () {
  'use strict';

  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var canHover = window.matchMedia('(hover: hover)').matches;

  function ready(fn) {
    if (document.readyState !== 'loading') fn();
    else document.addEventListener('DOMContentLoaded', fn);
  }

  ready(function () {
    var bar = document.querySelector('[data-app-bar]');
    if (bar) initAppBar(bar);
    initReveal();
    initToc();
    initCountUp();
  });

  /* ---------------- App bar ---------------- */
  function initAppBar(bar) {
    var toggle = bar.querySelector('[data-nav-toggle]');
    var nav = bar.querySelector('#site-nav');
    var scrim = document.querySelector('[data-nav-scrim]');
    var pill = bar.querySelector('.app-bar__pill');
    var list = bar.querySelector('[data-nav-list]');
    var links = list ? Array.prototype.slice.call(list.querySelectorAll('a')) : [];

    // Scrolled state -> acrylic background
    var ticking = false;
    function onScroll() {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(function () {
        bar.classList.toggle('is-scrolled', window.scrollY > 8);
        ticking = false;
      });
    }
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();

    // Mobile flyout
    function setOpen(open) {
      bar.classList.toggle('is-open', open);
      if (toggle) {
        toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
        toggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
      }
      if (scrim) scrim.hidden = !open;
      if (open && links[0]) links[0].focus({ preventScroll: true });
    }
    if (toggle) {
      toggle.addEventListener('click', function () {
        setOpen(!bar.classList.contains('is-open'));
      });
    }
    if (scrim) scrim.addEventListener('click', function () { setOpen(false); });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && bar.classList.contains('is-open')) {
        setOpen(false);
        if (toggle) toggle.focus();
      }
    });
    links.forEach(function (a) {
      a.addEventListener('click', function () { setOpen(false); });
    });
    window.addEventListener('resize', function () {
      if (window.innerWidth >= 820 && bar.classList.contains('is-open')) setOpen(false);
      placePill(currentLink(), true);
    });

    // Selection pill (desktop)
    function currentLink() {
      for (var i = 0; i < links.length; i++) {
        if (links[i].getAttribute('aria-current') === 'page' || links[i].classList.contains('is-active')) return links[i];
      }
      return null;
    }
    function placePill(link, isCurrent) {
      if (!pill || !nav) return;
      if (!link) {
        pill.classList.remove('is-visible', 'is-current');
        return;
      }
      var navRect = nav.getBoundingClientRect();
      var r = link.getBoundingClientRect();
      pill.style.width = r.width + 'px';
      pill.style.transform = 'translateX(' + (r.left - navRect.left) + 'px)';
      pill.classList.add('is-visible');
      pill.classList.toggle('is-current', !!isCurrent);
    }
    if (canHover) {
      links.forEach(function (a) {
        a.addEventListener('mouseenter', function () { placePill(a, a === currentLink()); });
        a.addEventListener('focus', function () { placePill(a, a === currentLink()); });
      });
      if (list) list.addEventListener('mouseleave', function () { placePill(currentLink(), true); });
    }
    // Initial position without animating in from x=0
    if (pill) {
      pill.style.transition = 'none';
      placePill(currentLink(), true);
      requestAnimationFrame(function () { pill.style.transition = ''; });
    }

    // Scroll-spy on the home page for in-page sections
    var spyTargets = links
      .map(function (a) {
        var key = a.getAttribute('data-nav');
        var el = key && document.getElementById(key);
        return el && location.pathname === '/' ? { link: a, el: el } : null;
      })
      .filter(Boolean);
    if (spyTargets.length && 'IntersectionObserver' in window) {
      var visible = new Map();
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) { visible.set(en.target, en.isIntersecting); });
        var active = null;
        spyTargets.forEach(function (t) { if (visible.get(t.el)) active = active || t; });
        spyTargets.forEach(function (t) { t.link.classList.toggle('is-active', t === active); });
        placePill(currentLink(), true);
      }, { rootMargin: '-45% 0px -50% 0px' });
      spyTargets.forEach(function (t) { io.observe(t.el); });
    }
  }

  /* ---------------- Reveal light ---------------- */
  function initReveal() {
    if (!canHover || reduceMotion) return;
    // One delegated listener instead of one per card.
    document.addEventListener('pointermove', function (e) {
      var el = e.target.closest && e.target.closest('.reveal');
      if (!el) return;
      var r = el.getBoundingClientRect();
      el.style.setProperty('--mx', (e.clientX - r.left) + 'px');
      el.style.setProperty('--my', (e.clientY - r.top) + 'px');
    }, { passive: true });
  }

  /* ---------------- Table of contents ---------------- */
  function initToc() {
    var toc = document.querySelector('[data-toc]');
    var content = document.querySelector('article.note .content');
    if (!toc || !content) return;
    var heads = content.querySelectorAll('h2, h3');
    if (heads.length < 2) return;

    var list = toc.querySelector('[data-toc-list]');
    var items = [];
    Array.prototype.forEach.call(heads, function (h, i) {
      if (!h.id) h.id = 'section-' + (i + 1);
      var li = document.createElement('li');
      li.className = h.tagName === 'H3' ? 'toc-h3' : 'toc-h2';
      var a = document.createElement('a');
      a.href = '#' + h.id;
      a.textContent = h.textContent.trim();
      li.appendChild(a);
      list.appendChild(li);
      items.push({ h: h, a: a });
    });
    toc.hidden = false;

    // Active = last heading above the 30% line of the viewport
    var ticking = false;
    function update() {
      ticking = false;
      var line = window.innerHeight * 0.3;
      var active = items[0];
      items.forEach(function (it) {
        if (it.h.getBoundingClientRect().top < line) active = it;
      });
      items.forEach(function (it) { it.a.classList.toggle('is-active', it === active); });
    }
    window.addEventListener('scroll', function () {
      if (!ticking) { ticking = true; requestAnimationFrame(update); }
    }, { passive: true });
    update();
  }

  /* ---------------- Count-up numbers ---------------- */
  function initCountUp() {
    var nums = document.querySelectorAll('[data-count-to]');
    if (!nums.length || reduceMotion || !('IntersectionObserver' in window)) return;
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        io.unobserve(en.target);
        var el = en.target;
        var to = parseInt(el.getAttribute('data-count-to'), 10) || 0;
        var start = null;
        var dur = 900 + Math.min(to, 200) * 3;
        function step(t) {
          if (start === null) start = t;
          var p = Math.min((t - start) / dur, 1);
          var eased = 1 - Math.pow(1 - p, 3);
          el.textContent = Math.round(to * eased);
          if (p < 1) requestAnimationFrame(step);
        }
        el.textContent = '0';
        requestAnimationFrame(step);
      });
    }, { threshold: 0.6 });
    Array.prototype.forEach.call(nums, function (n) { io.observe(n); });
  }
})();
