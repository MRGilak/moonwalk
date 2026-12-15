// CV viewer: draws the PDF into <canvas> elements with PDF.js.
//
// Why not <object>/<iframe>? Those hand the file to the browser's own PDF
// plugin, and browsers without one (most phones, Chrome/Edge set to
// "Download PDFs", some Firefox setups) simply download the file instead of
// showing it. Fetching the bytes and drawing them ourselves works everywhere.
//
// Loaded as a module from cv.md only. If anything fails, the "Open" and
// "Download" buttons above the viewer still work.

// PDF.js 4.10.38, self-hosted in assets/vendor/pdfjs (resolved next to this script, so baseurl-safe).
const PDFJS = new URL('../vendor/pdfjs/', import.meta.url).href;

const host = document.querySelector('[data-cv-viewer]');
if (host) boot(host);

async function boot(host) {
  // Absolute URL: the PDF.js worker runs from the CDN origin, where a relative path would point elsewhere.
  const url = new URL(host.getAttribute('data-pdf'), location.href).href;
  const status = host.querySelector('[data-cv-status]');
  const pagesEl = host.querySelector('[data-cv-pages]');

  let pdf;
  try {
    const pdfjs = await import(PDFJS + 'pdf.min.js');
    pdfjs.GlobalWorkerOptions.workerSrc = PDFJS + 'pdf.worker.min.js';
    pdf = await pdfjs.getDocument({ url, isEvalSupported: false }).promise;
  } catch (err) {
    console.error('CV viewer:', err, err && err.message, err && err.status, url);
    status.textContent = 'The preview could not be loaded. Use “Open” or “Download” above.';
    host.classList.add('is-error');
    return;
  }

  // One slot per page, sized up-front so the page does not jump while drawing.
  const pages = [];
  for (let n = 1; n <= pdf.numPages; n++) {
    const page = await pdf.getPage(n);
    const base = page.getViewport({ scale: 1 });
    const slot = document.createElement('div');
    slot.className = 'cv-page';
    slot.style.aspectRatio = base.width + ' / ' + base.height;
    const canvas = document.createElement('canvas');
    canvas.setAttribute('role', 'img');
    canvas.setAttribute('aria-label', 'CV page ' + n + ' of ' + pdf.numPages);
    const links = document.createElement('div');
    links.className = 'cv-page__links';
    slot.append(canvas, links);
    pagesEl.appendChild(slot);
    pages.push({ page, base, slot, canvas, links, task: null, width: 0 });
  }
  status.hidden = true;
  host.classList.add('is-ready');

  const render = async (p) => {
    const cssWidth = p.slot.clientWidth;
    if (!cssWidth || Math.abs(cssWidth - p.width) < 2) return;
    p.width = cssWidth;
    if (p.task) p.task.cancel();

    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    const scale = cssWidth / p.base.width;
    const viewport = p.page.getViewport({ scale: scale * dpr });
    const off = document.createElement('canvas');   // draw off-screen, then swap: no flicker
    off.width = Math.floor(viewport.width);
    off.height = Math.floor(viewport.height);
    p.task = p.page.render({ canvasContext: off.getContext('2d'), viewport });
    try {
      await p.task.promise;
    } catch (e) {
      if (e && e.name === 'RenderingCancelledException') return;
      throw e;
    }
    p.canvas.width = off.width;
    p.canvas.height = off.height;
    p.canvas.getContext('2d').drawImage(off, 0, 0);
    await placeLinks(p, p.page.getViewport({ scale }));
  };

  // Keep the CV's hyperlinks (email, GitHub, papers...) clickable.
  const placeLinks = async (p, viewport) => {
    const annots = await p.page.getAnnotations({ intent: 'display' });
    p.links.textContent = '';
    for (const a of annots) {
      if (a.subtype !== 'Link' || !a.url) continue;
      const [x1, y1, x2, y2] = viewport.convertToViewportRectangle(a.rect);
      const link = document.createElement('a');
      link.href = a.url;
      link.target = '_blank';
      link.rel = 'noopener';
      link.title = a.url.replace(/^mailto:/, '');
      link.setAttribute('aria-label', link.title);
      Object.assign(link.style, {
        left: Math.min(x1, x2) + 'px',
        top: Math.min(y1, y2) + 'px',
        width: Math.abs(x2 - x1) + 'px',
        height: Math.abs(y2 - y1) + 'px'
      });
      p.links.appendChild(link);
    }
  };

  const renderAll = () => pages.forEach((p) => render(p).catch((e) => console.error('CV viewer:', e)));
  renderAll();

  let timer = null;
  new ResizeObserver(() => {
    clearTimeout(timer);
    timer = setTimeout(renderAll, 150);
  }).observe(pagesEl);
}
