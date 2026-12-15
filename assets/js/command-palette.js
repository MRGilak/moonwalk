// Command palette: site-wide search opened with Ctrl+K / Cmd+K or any
// [data-palette-open] element. Searches pages, projects, notes and
// publications from /search-index.json (fetched once, on first open).
//
// Ranking (per query word, all words must match):
//   title starts with word > a title word starts with it > title contains it
//   > a tag matches > folder / excerpt contains it.
// Results are grouped and capped per group; the last 5 opened results are
// remembered in localStorage ('palette-recent') for the empty state.

(function () {
  'use strict';

  var GROUPS = [
    { key: 'pages', label: 'Pages' },
    { key: 'projects', label: 'Projects' },
    { key: 'notes', label: 'Notes' },
    { key: 'publications', label: 'Publications' }
  ];
  var PER_GROUP = 8;
  var RECENT_KEY = 'palette-recent';
  var RECENT_MAX = 5;

  var dialog, input, list, status;
  var index = null, loading = null;
  var items = [];        // flat list of currently rendered result rows
  var active = -1;
  var opener = null;

  var isMac = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);

  /* ---------------- helpers ---------------- */
  function norm(s) {
    return String(s == null ? '' : s)
      .toLowerCase()
      .normalize('NFKD')
      .replace(/[̀-ͯ]/g, '');
  }

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }

  // Append `text` to `parent`, wrapping matches of the query words in <mark>.
  // Built with text nodes only, so titles can never inject markup.
  function appendHighlighted(parent, text, words) {
    text = String(text || '');
    if (!words.length) { parent.appendChild(document.createTextNode(text)); return; }
    // Map normalized positions back to the original string. NFKD can change
    // length, so normalize char by char.
    var normChars = [];
    var map = [];
    for (var i = 0; i < text.length; i++) {
      var nc = norm(text[i]);
      for (var j = 0; j < nc.length; j++) { normChars.push(nc[j]); map.push(i); }
    }
    var hay = normChars.join('');
    var marks = new Array(text.length).fill(false);
    words.forEach(function (w) {
      var from = 0, at;
      while (w && (at = hay.indexOf(w, from)) !== -1) {
        for (var k = at; k < at + w.length; k++) marks[map[k]] = true;
        from = at + w.length;
      }
    });
    var buf = '', inMark = false;
    function flush() {
      if (!buf) return;
      if (inMark) parent.appendChild(el('mark', null, buf));
      else parent.appendChild(document.createTextNode(buf));
      buf = '';
    }
    for (var c = 0; c < text.length; c++) {
      if (marks[c] !== inMark) { flush(); inMark = marks[c]; }
      buf += text[c];
    }
    flush();
  }

  // Notes start with a line of hashtags ("#Robotics #Control ..."); drop it
  // and keep the excerpt short.
  function cleanExcerpt(t) {
    t = String(t || '').replace(/^(\s*#[^\s#]+)+\s*/, '').trim();
    if (t.length > 140) t = t.slice(0, 140).replace(/\s+\S*$/, '') + '…';
    return t;
  }

  // Initials of the significant title words: "Model Predictive Control" -> "mpc".
  var STOP = { a: 1, an: 1, and: 1, the: 1, of: 1, for: 1, in: 1, on: 1, to: 1, with: 1, by: 1 };
  function acronym(title) {
    return norm(title).split(/[^a-z0-9]+/).filter(function (w) { return w && !STOP[w]; })
      .map(function (w) { return w[0]; }).join('');
  }

  function indexUrl() {
    var t = document.querySelector('[data-palette-open][data-index]');
    return (t && t.getAttribute('data-index')) || '/search-index.json';
  }

  function loadIndex() {
    if (index) return Promise.resolve(index);
    if (loading) return loading;
    loading = fetch(indexUrl(), { credentials: 'same-origin' })
      .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
      .then(function (data) {
        index = {};
        GROUPS.forEach(function (g) {
          index[g.key] = (data[g.key] || []).map(function (it) {
            var tags = Array.isArray(it.tags) ? it.tags : [];
            it.excerpt = cleanExcerpt(it.excerpt);
            return {
              group: g.key,
              title: it.title || '',
              url: it.url,
              excerpt: it.excerpt || '',
              folder: it.folder || '',
              tags: tags,
              date: it.date || '',
              year: it.year || '',
              _t: norm(it.title),
              _tw: norm(it.title).split(/[^a-z0-9؀-ۿ]+/).filter(Boolean),
              _acr: acronym(it.title),
              _tags: tags.map(norm),
              _rest: norm((it.folder || '') + ' ' + (it.excerpt || ''))
            };
          });
        });
        return index;
      })
      .catch(function (err) {
        loading = null;
        throw err;
      });
    return loading;
  }

  function scoreWord(item, w) {
    if (item._t.indexOf(w) === 0) return 100;
    for (var i = 0; i < item._tw.length; i++) if (item._tw[i].indexOf(w) === 0) return 70;
    if (w.length >= 2 && item._acr.indexOf(w) === 0) return 65;   // "mpc" -> Model Predictive Control
    if (item._t.indexOf(w) !== -1) return 50;
    for (var j = 0; j < item._tags.length; j++) {
      if (item._tags[j] === w) return 40;
      if (item._tags[j].indexOf(w) !== -1) return 30;
    }
    if (item._rest.indexOf(w) !== -1) return 10;
    return 0;
  }

  function search(q) {
    var words = norm(q).split(/\s+/).filter(Boolean);
    var out = {};
    GROUPS.forEach(function (g) {
      var scored = [];
      index[g.key].forEach(function (item) {
        var total = 0;
        for (var i = 0; i < words.length; i++) {
          var s = scoreWord(item, words[i]);
          if (!s) return;                     // AND: every word must match
          total += s;
        }
        if (item._t === words.join(' ')) total += 50; // exact title
        scored.push({ item: item, score: total });
      });
      scored.sort(function (a, b) {
        return b.score - a.score || a.item.title.length - b.item.title.length;
      });
      out[g.key] = scored.slice(0, PER_GROUP).map(function (s) { return s.item; });
    });
    return { words: words, groups: out };
  }

  /* ---------------- recent ---------------- */
  function getRecent() {
    try { return JSON.parse(localStorage.getItem(RECENT_KEY) || '[]').slice(0, RECENT_MAX); }
    catch (e) { return []; }
  }
  function pushRecent(item) {
    var rec = getRecent().filter(function (r) { return r.url !== item.url; });
    rec.unshift({ title: item.title, url: item.url, group: item.group });
    try { localStorage.setItem(RECENT_KEY, JSON.stringify(rec.slice(0, RECENT_MAX))); } catch (e) {}
  }

  /* ---------------- rendering ---------------- */
  var GROUP_ICON = { pages: '◇', projects: '▣', notes: '≡', publications: '❝', recent: '↺' };

  function meta(item) {
    if (item.group === 'notes') return [item.folder, item.date].filter(Boolean).join(' · ');
    if (item.group === 'publications') return [item.year, item.excerpt].filter(Boolean).join(' · ');
    return item.excerpt;
  }

  function renderGroup(label, key, arr, words) {
    if (!arr.length) return;
    var section = el('div', 'palette__group');
    section.setAttribute('role', 'group');
    var head = el('div', 'palette__group-label', label);
    head.id = 'palette-g-' + key;
    section.setAttribute('aria-labelledby', head.id);
    section.appendChild(head);
    arr.forEach(function (item) {
      var row = el('a', 'palette__item');
      row.href = item.url;
      row.setAttribute('role', 'option');
      row.id = 'palette-opt-' + items.length;
      row.tabIndex = -1;
      var icon = el('span', 'palette__icon', GROUP_ICON[key] || GROUP_ICON[item.group] || '•');
      icon.setAttribute('aria-hidden', 'true');
      var body = el('span', 'palette__body');
      var title = el('span', 'palette__title');
      appendHighlighted(title, item.title, words);
      body.appendChild(title);
      var m = meta(item);
      if (m) {
        var sub = el('span', 'palette__meta');
        appendHighlighted(sub, m, words);
        body.appendChild(sub);
      }
      row.appendChild(icon);
      row.appendChild(body);
      var idx = items.length;
      row.addEventListener('mousemove', function () { if (active !== idx) setActive(idx, false); });
      row.addEventListener('click', function (e) {
        e.preventDefault();
        go(idx, e.ctrlKey || e.metaKey || e.shiftKey || e.button === 1);
      });
      row.addEventListener('auxclick', function (e) { if (e.button === 1) { e.preventDefault(); go(idx, true); } });
      section.appendChild(row);
      items.push({ item: item, row: row });
    });
    list.appendChild(section);
  }

  function render() {
    var q = input.value.trim();
    list.textContent = '';
    items = [];
    active = -1;

    if (!index) return;

    if (!q) {
      var recent = getRecent();
      if (recent.length) renderGroup('Recent', 'recent', recent, []);
      renderGroup('Pages', 'pages', index.pages, []);
      var latest = index.notes.slice().sort(function (a, b) { return a.date < b.date ? 1 : -1; }).slice(0, 4);
      renderGroup('Latest notes', 'notes', latest, []);
      status.textContent = '';
    } else {
      var res = search(q);
      var count = 0;
      GROUPS.forEach(function (g) {
        renderGroup(g.label, g.key, res.groups[g.key], res.words);
        count += res.groups[g.key].length;
      });
      if (!count) {
        var empty = el('div', 'palette__empty');
        empty.appendChild(el('strong', null, 'No results for “' + q + '”'));
        empty.appendChild(el('span', null, 'Try fewer or different words.'));
        list.appendChild(empty);
      }
      status.textContent = count ? count + ' result' + (count === 1 ? '' : 's') : 'No results';
    }
    if (items.length) setActive(0, false);
    else input.removeAttribute('aria-activedescendant');
  }

  function setActive(i, scroll) {
    if (!items.length) return;
    i = (i + items.length) % items.length;
    if (active >= 0 && items[active]) items[active].row.removeAttribute('aria-selected');
    active = i;
    var row = items[i].row;
    row.setAttribute('aria-selected', 'true');
    input.setAttribute('aria-activedescendant', row.id);
    if (scroll !== false) row.scrollIntoView({ block: 'nearest' });
  }

  function go(i, newTab) {
    var entry = items[i];
    if (!entry) return;
    pushRecent(entry.item);
    if (newTab) {
      window.open(entry.item.url, '_blank', 'noopener');
      return;
    }
    close();
    window.location.href = entry.item.url;
  }

  /* ---------------- dialog ---------------- */
  function build() {
    dialog = el('dialog', 'palette');
    dialog.setAttribute('aria-label', 'Search the site');

    var box = el('div', 'palette__box');
    var bar = el('div', 'palette__bar');
    var icon = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    icon.setAttribute('viewBox', '0 0 16 16');
    icon.setAttribute('width', '18');
    icon.setAttribute('height', '18');
    icon.setAttribute('aria-hidden', 'true');
    icon.setAttribute('class', 'palette__search-icon');
    icon.innerHTML = '<circle cx="7" cy="7" r="5" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="m11 11 3.5 3.5" stroke="currentColor" stroke-width="1.6" fill="none"/>';

    input = el('input', 'palette__input');
    input.type = 'search';
    input.placeholder = 'Search notes, projects, pages…';
    input.setAttribute('role', 'combobox');
    input.setAttribute('aria-expanded', 'true');
    input.setAttribute('aria-controls', 'palette-list');
    input.setAttribute('aria-autocomplete', 'list');
    input.autocomplete = 'off';
    input.spellcheck = false;
    input.setAttribute('autocapitalize', 'off');

    var esc = el('button', 'palette__close', 'Esc');
    esc.type = 'button';
    esc.setAttribute('aria-label', 'Close search');
    esc.addEventListener('click', close);

    bar.appendChild(icon);
    bar.appendChild(input);
    bar.appendChild(esc);

    list = el('div', 'palette__list');
    list.id = 'palette-list';
    list.setAttribute('role', 'listbox');
    list.setAttribute('aria-label', 'Results');

    var foot = el('div', 'palette__foot');
    [['↑↓', 'navigate'], ['Enter', 'open'], [isMac ? '⌘ Enter' : 'Ctrl Enter', 'new tab']].forEach(function (pair) {
      var span = el('span');
      span.appendChild(el('kbd', null, pair[0]));
      span.appendChild(document.createTextNode(' ' + pair[1]));
      foot.appendChild(span);
    });
    status = el('span', 'palette__status');
    status.setAttribute('aria-live', 'polite');
    foot.appendChild(status);

    box.appendChild(bar);
    box.appendChild(list);
    box.appendChild(foot);
    dialog.appendChild(box);
    document.body.appendChild(dialog);

    input.addEventListener('input', render);
    input.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowDown') { e.preventDefault(); setActive(active + 1); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); setActive(active - 1); }
      else if (e.key === 'Home' && e.ctrlKey) { e.preventDefault(); setActive(0); }
      else if (e.key === 'End' && e.ctrlKey) { e.preventDefault(); setActive(items.length - 1); }
      else if (e.key === 'Enter') { e.preventDefault(); go(active, e.ctrlKey || e.metaKey); }
    });

    // Focus trap: only the input and the Esc button are tabbable; results are
    // reached with the arrow keys (aria-activedescendant).
    dialog.addEventListener('keydown', function (e) {
      if (e.key !== 'Tab') return;
      e.preventDefault();
      (document.activeElement === input ? esc : input).focus();
    });

    // Click on the dimmed backdrop closes.
    dialog.addEventListener('click', function (e) { if (e.target === dialog) close(); });
    dialog.addEventListener('close', function () {
      document.documentElement.classList.remove('palette-open');
      if (opener && document.contains(opener)) opener.focus({ preventScroll: true });
      opener = null;
    });
  }

  function open(from) {
    if (!dialog) build();
    if (dialog.open) { input.focus(); input.select(); return; }
    opener = from || document.activeElement;
    document.documentElement.classList.add('palette-open');
    if (typeof dialog.showModal === 'function') dialog.showModal();
    else dialog.setAttribute('open', '');
    input.value = '';
    input.focus();
    if (index) { render(); return; }
    list.textContent = '';
    list.appendChild(el('div', 'palette__empty', 'Loading…'));
    loadIndex().then(render, function () {
      list.textContent = '';
      var err = el('div', 'palette__empty');
      err.appendChild(el('strong', null, 'Search is unavailable right now.'));
      err.appendChild(el('span', null, 'Please check your connection and try again.'));
      list.appendChild(err);
    });
  }

  function close() {
    if (!dialog || !dialog.open) return;
    if (typeof dialog.close === 'function') dialog.close();
    else { dialog.removeAttribute('open'); dialog.dispatchEvent(new Event('close')); }
  }

  /* ---------------- triggers ---------------- */
  document.addEventListener('keydown', function (e) {
    if ((e.ctrlKey || e.metaKey) && !e.altKey && (e.key === 'k' || e.key === 'K')) {
      e.preventDefault();
      if (dialog && dialog.open) close();
      else open();
    }
  });

  document.addEventListener('click', function (e) {
    var t = e.target.closest && e.target.closest('[data-palette-open]');
    if (!t) return;
    e.preventDefault();
    open(t);
  });

  // Show the right shortcut on the trigger and warm the index on intent.
  function initTriggers() {
    document.querySelectorAll('[data-palette-open]').forEach(function (t) {
      var k = t.querySelector('[data-palette-key]');
      if (k) k.textContent = isMac ? '⌘ K' : 'Ctrl K';
      t.addEventListener('pointerenter', function () { loadIndex().catch(function () {}); }, { once: true });
      t.addEventListener('focus', function () { loadIndex().catch(function () {}); }, { once: true });
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initTriggers);
  else initTriggers();

  window.CommandPalette = { open: open, close: close };
})();
