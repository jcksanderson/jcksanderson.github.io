// Click-to-zoom for galleries that opt in with {{< gallery zoom=true >}}.
// Shows the grid image immediately, then swaps in the high-res version (data-zoom-src)
// once it has loaded. Click anywhere or press Esc to close.
// The page behind is kept from scrolling without hiding its scrollbar (hiding it
// would make the page widen and visibly shift).
(() => {
  if (window.__galleryZoom) return;   // the tag is emitted once per zoom gallery
  window.__galleryZoom = true;
  const imgs = document.querySelectorAll('.gallery-zoom img');
  if (!imgs.length) return;

  let overlay = null, lastFocus = null;
  const SCROLL_KEYS = new Set([' ', 'PageUp', 'PageDown', 'Home', 'End', 'ArrowUp', 'ArrowDown']);
  // Block plain scrolling, but let pinch-to-zoom through: trackpad pinches arrive as
  // wheel events with ctrlKey set, and touch pinches use two or more fingers.
  const blockWheel = e => { if (!e.ctrlKey) e.preventDefault(); };
  const blockTouch = e => { if (e.touches.length < 2) e.preventDefault(); };

  function close() {
    if (!overlay) return;
    const o = overlay; overlay = null;
    o.classList.remove('is-open');
    setTimeout(() => o.remove(), 200);
    if (lastFocus) lastFocus.focus({ preventScroll: true });
  }

  function open(thumb) {
    lastFocus = thumb;
    overlay = document.createElement('div');
    overlay.className = 'zoom-overlay';
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.setAttribute('aria-label', thumb.alt || 'Enlarged image');
    overlay.tabIndex = -1;

    const big = document.createElement('img');
    big.src = thumb.currentSrc || thumb.src;
    big.alt = thumb.alt || '';
    overlay.appendChild(big);

    const full = thumb.dataset.zoomSrc;
    if (full && full !== big.src) {
      const pre = new Image();
      pre.onload = () => { if (overlay) big.src = full; };
      pre.src = full;
    }

    overlay.addEventListener('click', close);
    overlay.addEventListener('wheel', blockWheel, { passive: false });
    overlay.addEventListener('touchmove', blockTouch, { passive: false });
    document.body.appendChild(overlay);
    requestAnimationFrame(() => overlay && overlay.classList.add('is-open'));
    overlay.focus({ preventScroll: true });
  }

  imgs.forEach(img => {
    img.tabIndex = 0;
    img.setAttribute('role', 'button');
    img.setAttribute('aria-label', (img.alt ? img.alt + ' — ' : '') + 'enlarge image');
    img.addEventListener('click', () => open(img));
    img.addEventListener('keydown', e => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(img); }
    });
  });

  document.addEventListener('keydown', e => {
    if (!overlay) return;
    if (e.key === 'Escape') close();
    else if (SCROLL_KEYS.has(e.key)) e.preventDefault();
  });
})();
