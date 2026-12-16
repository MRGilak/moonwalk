// AI Summary button + header smooth-scroll for note pages.
(function () {
  'use strict';

  // Small, safe Markdown subset for the model's answer: paragraphs, "- " / "1."
  // lists, **bold**, *italic*, `code`. HTML is escaped first; $…$ math is left
  // as-is for MathJax.
  function esc(t) {
    return t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }
  function inline(t) {
    return esc(t)
      .replace(/`([^`]+)`/g, '<code>$1</code>')
      .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
      .replace(/(^|[^*\w])\*([^*\s][^*]*)\*(?!\w)/g, '$1<em>$2</em>');
  }
  function renderMarkdown(md) {
    var out = [], list = null;
    function close() { if (list) { out.push('</' + list + '>'); list = null; } }
    md.replace(/\r/g, '').split('\n').forEach(function (line) {
      var m;
      if ((m = line.match(/^\s*[-*•]\s+(.*)$/))) {
        if (list !== 'ul') { close(); out.push('<ul>'); list = 'ul'; }
        out.push('<li>' + inline(m[1]) + '</li>');
      } else if ((m = line.match(/^\s*\d+[.)]\s+(.*)$/))) {
        if (list !== 'ol') { close(); out.push('<ol>'); list = 'ol'; }
        out.push('<li>' + inline(m[1]) + '</li>');
      } else if ((m = line.match(/^\s*#{1,6}\s+(.*)$/))) {
        close(); out.push('<p><strong>' + inline(m[1]) + '</strong></p>');
      } else if (line.trim()) {
        close(); out.push('<p>' + inline(line.trim()) + '</p>');
      } else {
        close();
      }
    });
    close();
    return out.join('');
  }

  document.addEventListener('DOMContentLoaded', function () {
    // Smooth-scroll from header note to AI summary section
    var jumpLink = document.querySelector('.ai-summary-note a');
    if (jumpLink) {
      jumpLink.addEventListener('click', function (e) {
        var target = document.getElementById('ai-summary-section');
        if (target) {
          e.preventDefault();
          target.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      });
    }

    var btn = document.getElementById('ai-summary-btn');
    var resultDiv = document.getElementById('ai-summary-result');
    if (!btn || !resultDiv) return;

    btn.addEventListener('click', async function () {
      btn.disabled = true;
      var originalHTML = btn.innerHTML;
      btn.innerHTML = '<span class="btn-icon">⏳</span><span class="btn-text">Generating...</span>';
      resultDiv.textContent = '';
      resultDiv.classList.remove('loaded');

      try {
        var base = window.NETLIFY_FUNCTIONS_BASE || '';
        var fnUrl = (base ? base.replace(/\/$/, '') : '') + '/.netlify/functions/summarize';

        var response = await fetch(fnUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            title: (document.querySelector('article h1') || {}).textContent || document.title,
            text: document.querySelector('.content').innerText
          })
        });

        var data = await response.json().catch(function () { return {}; });

        if (response.ok && data.summary) {
          resultDiv.innerHTML = '';
          var firstImg = document.querySelector('.content img');
          if (firstImg) {
            try {
              var clone = firstImg.cloneNode(true);
              clone.loading = 'lazy';
              clone.decoding = 'async';
              clone.style.marginBottom = '0.5rem';
              resultDiv.appendChild(clone);
            } catch (e) { /* ignore */ }
          }
          var textEl = document.createElement('div');
          textEl.className = 'ai-summary-text';
          textEl.innerHTML = renderMarkdown(data.summary);
          resultDiv.appendChild(textEl);
          setTimeout(function () { resultDiv.classList.add('loaded'); }, 10);
          if (window.MathJax && window.MathJax.typesetPromise) {
            window.MathJax.typesetPromise([resultDiv]).catch(function (e) { console.error('MathJax typeset error', e); });
          }
        } else {
          resultDiv.textContent = 'Sorry, the summary could not be generated right now' +
            (data.error ? ' (' + data.error + ')' : ' (HTTP ' + response.status + ')') + '.';
          console.error('AI summary error', { status: response.status, data: data });
        }
      } catch (err) {
        console.error(err);
        resultDiv.textContent = 'Sorry, the summary service could not be reached. Please try again later.';
      } finally {
        btn.disabled = false;
        btn.innerHTML = originalHTML;
      }
    });
  });
})();
