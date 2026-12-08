// 1. Scroll Progress Bar
const progressBar = document.getElementById('scrollProgressBar');
function updateProgress() {
  if (!progressBar) return;
  const docHeight = document.documentElement.scrollHeight - window.innerHeight;
  const pct = docHeight > 0 ? (window.scrollY / docHeight) * 100 : 0;
  progressBar.style.width = pct.toFixed(2) + '%';
}
window.addEventListener('scroll', updateProgress, { passive: true });
updateProgress();

// 2. Scroll Reveal
const revealEls = document.querySelectorAll('.reveal');
const revealObserver = new IntersectionObserver((entries) => {
  entries.forEach((entry) => {
    if (entry.isIntersecting) {
      entry.target.classList.add('is-visible');
      revealObserver.unobserve(entry.target);
    }
  });
}, { threshold: 0.08, rootMargin: '0px 0px -24px 0px' });
revealEls.forEach((el) => revealObserver.observe(el));

// 3. Active Nav Highlight
const navLinks = document.querySelectorAll('.header-nav a[data-nav]');
const chapters = document.querySelectorAll('[data-chapter]');
const chapterObserver = new IntersectionObserver((entries) => {
  entries.forEach((entry) => {
    if (entry.isIntersecting) {
      const id = entry.target.getAttribute('data-chapter');
      navLinks.forEach((link) => {
        link.classList.toggle('is-active', link.getAttribute('data-nav') === id);
      });
    }
  });
}, { threshold: 0.2 });
chapters.forEach((ch) => chapterObserver.observe(ch));

// 4. Theme Toggle
const themeToggle = document.getElementById('themeToggle');
const themeIcon = document.getElementById('themeIcon');
const savedTheme = localStorage.getItem('firman-portfolio-theme');
if (savedTheme === 'light' || savedTheme === 'dark') {
  document.documentElement.setAttribute('data-theme', savedTheme);
  if (themeIcon) themeIcon.textContent = savedTheme === 'dark' ? '☀' : '☾';
}
themeToggle?.addEventListener('click', () => {
  const current = document.documentElement.getAttribute('data-theme') || 'dark';
  const next = current === 'dark' ? 'light' : 'dark';
  document.documentElement.setAttribute('data-theme', next);
  localStorage.setItem('firman-portfolio-theme', next);
  if (themeIcon) themeIcon.textContent = next === 'dark' ? '☀' : '☾';
});

// 5. Fullscreen Menu
const openBtn = document.getElementById('openMenuBtn');
const closeBtn = document.getElementById('closeMenuBtn');
const overlay = document.getElementById('menuOverlay');
if (openBtn && closeBtn && overlay) {
  const toggleMenu = (open) => {
    overlay.classList.toggle('is-open', open);
    overlay.setAttribute('aria-hidden', String(!open));
    openBtn.setAttribute('aria-expanded', String(open));
    document.body.style.overflow = open ? 'hidden' : '';
  };
  openBtn.addEventListener('click', () => toggleMenu(true));
  closeBtn.addEventListener('click', () => toggleMenu(false));
  overlay.querySelectorAll('.menu-link').forEach((l) => l.addEventListener('click', () => toggleMenu(false)));
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && overlay.classList.contains('is-open')) toggleMenu(false);
  });
}

// 6. Category Filters
const filterBtns = document.querySelectorAll('.filter-btn');
const projectCards = document.querySelectorAll('.project-card');
filterBtns.forEach((btn) => {
  btn.addEventListener('click', () => {
    const filter = btn.getAttribute('data-filter');
    filterBtns.forEach((b) => b.classList.remove('is-active'));
    btn.classList.add('is-active');
    projectCards.forEach((card) => {
      const cat = card.getAttribute('data-category') || '';
      const show = filter === 'all' || cat.includes(filter);
      card.classList.toggle('is-hidden', !show);
      if (show) {
        card.classList.remove('is-visible');
        requestAnimationFrame(() => requestAnimationFrame(() => card.classList.add('is-visible')));
      }
    });
  });
});

// 7. Copy Buttons
document.querySelectorAll('[data-copy]').forEach((btn) => {
  btn.addEventListener('click', async () => {
    const text = btn.getAttribute('data-copy');
    const orig = btn.textContent;
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      btn.textContent = 'Copied!';
      setTimeout(() => (btn.textContent = orig), 1600);
    } catch {
      btn.textContent = text;
    }
  });
});

// 8. Full-Page Case Study Reader + Native Pinch-to-Zoom & Pan
const lightbox = document.getElementById('lightbox');
const lightboxFeed = document.getElementById('lightboxFeed');
const stage = document.getElementById('lightboxStage');
const captionEl = document.getElementById('lightboxCaption');
const counterEl = document.getElementById('lightboxCounter');
const zoomLevelEl = document.getElementById('zoomLevel');
let activeZoomSetter = null;

function setWrapTransform(wrap, img, scale, tx, ty) {
  const maxX = ((scale - 1) * wrap.clientWidth) / 2;
  const maxY = ((scale - 1) * wrap.clientHeight) / 2;
  const clampedX = Math.max(-maxX, Math.min(maxX, tx));
  const clampedY = Math.max(-maxY, Math.min(maxY, ty));
  img.style.transform = `translate3d(${clampedX}px, ${clampedY}px, 0) scale(${scale})`;
  wrap.classList.toggle('is-zoomed', scale > 1.02);
  if (zoomLevelEl) zoomLevelEl.textContent = `${Math.round(scale * 100)}%`;
  return { x: clampedX, y: clampedY };
}

function attachZoomGestures(wrap, img) {
  let scale = 1;
  let tx = 0;
  let ty = 0;
  let initialDist = 0;
  let initialScale = 1;
  let isPanning = false;
  let startX = 0;
  let startY = 0;
  let startTx = 0;
  let startTy = 0;
  let lastTap = 0;
  let isMouseDown = false;
  let moved = false;

  const update = (newScale, newX = tx, newY = ty) => {
    scale = Math.max(1, Math.min(3, newScale));
    if (scale <= 1.02) {
      scale = 1;
      tx = 0;
      ty = 0;
    } else {
      const clamped = setWrapTransform(wrap, img, scale, newX, newY);
      tx = clamped.x;
      ty = clamped.y;
      return;
    }
    setWrapTransform(wrap, img, scale, tx, ty);
  };

  wrap._setZoom = (targetScale) => {
    activeZoomSetter = wrap._setZoom;
    update(targetScale, 0, 0);
  };

  // Touch: Pinch-to-zoom, 1-finger pan, Double-tap
  wrap.addEventListener('touchstart', (e) => {
    activeZoomSetter = wrap._setZoom;
    if (e.touches.length === 2) {
      e.preventDefault();
      wrap.classList.add('is-gesturing');
      initialDist = Math.hypot(
        e.touches[0].clientX - e.touches[1].clientX,
        e.touches[0].clientY - e.touches[1].clientY
      );
      initialScale = scale;
      isPanning = false;
    } else if (e.touches.length === 1) {
      const now = Date.now();
      if (now - lastTap < 280) {
        e.preventDefault();
        update(scale > 1.1 ? 1 : 2, 0, 0);
        lastTap = 0;
        return;
      }
      lastTap = now;
      if (scale > 1.02) {
        wrap.classList.add('is-gesturing');
        isPanning = true;
        startX = e.touches[0].clientX;
        startY = e.touches[0].clientY;
        startTx = tx;
        startTy = ty;
      }
    }
  }, { passive: false });

  wrap.addEventListener('touchmove', (e) => {
    if (e.touches.length === 2) {
      e.preventDefault();
      const dist = Math.hypot(
        e.touches[0].clientX - e.touches[1].clientX,
        e.touches[0].clientY - e.touches[1].clientY
      );
      if (initialDist > 0) update(initialScale * (dist / initialDist), tx, ty);
    } else if (e.touches.length === 1 && isPanning && scale > 1.02) {
      e.preventDefault();
      update(
        scale,
        startTx + (e.touches[0].clientX - startX),
        startTy + (e.touches[0].clientY - startY)
      );
    }
  }, { passive: false });

  wrap.addEventListener('touchend', () => {
    wrap.classList.remove('is-gesturing');
    isPanning = false;
    if (scale <= 1.02) update(1, 0, 0);
  });

  // Desktop: Click to zoom + Drag to pan when zoomed
  wrap.addEventListener('mousedown', (e) => {
    activeZoomSetter = wrap._setZoom;
    if (scale <= 1.02) return;
    isMouseDown = true;
    moved = false;
    wrap.classList.add('is-gesturing');
    startX = e.clientX;
    startY = e.clientY;
    startTx = tx;
    startTy = ty;
  });

  window.addEventListener('mousemove', (e) => {
    if (!isMouseDown) return;
    const dx = e.clientX - startX;
    const dy = e.clientY - startY;
    if (Math.abs(dx) > 4 || Math.abs(dy) > 4) moved = true;
    update(scale, startTx + dx, startTy + dy);
  });

  window.addEventListener('mouseup', () => {
    if (!isMouseDown) return;
    isMouseDown = false;
    wrap.classList.remove('is-gesturing');
  });

  wrap.addEventListener('click', () => {
    if (moved) { moved = false; return; }
    activeZoomSetter = wrap._setZoom;
    if (scale < 1.3) update(1.75, 0, 0);
    else if (scale < 2.1) update(2.4, 0, 0);
    else update(1, 0, 0);
  });

  // Desktop: Ctrl+Wheel (or Trackpad Pinch) anytime, or Wheel while zoomed
  wrap.addEventListener('wheel', (e) => {
    if (!e.ctrlKey && scale <= 1.02) return;
    e.preventDefault();
    activeZoomSetter = wrap._setZoom;
    const delta = e.deltaY < 0 ? 0.2 : -0.2;
    update(scale + delta, tx, ty);
  }, { passive: false });
}

function openProjectLightbox(slidesStr, title) {
  const slides = slidesStr.split(',').map((s) => s.trim()).filter(Boolean);
  if (!slides.length) return;
  stage.innerHTML = '';
  if (zoomLevelEl) zoomLevelEl.textContent = '100%';
  captionEl.textContent = title;
  counterEl.textContent = `${String(slides.length).padStart(2, '0')} Slides · Pinch / Tap to Zoom`;

  slides.forEach((s, idx) => {
    const src = `./assets/images/slides/${s}.webp`;
    const card = document.createElement('div');
    card.className = 'lightbox-slide-card';

    const head = document.createElement('div');
    head.className = 'lightbox-slide-head';
    head.innerHTML = `<span>SLIDE ${String(idx + 1).padStart(2, '0')} / ${String(slides.length).padStart(2, '0')}</span><a href="${src}" target="_blank" rel="noopener" class="lightbox-open-tab">Open Tab &nearr;</a>`;

    const wrap = document.createElement('div');
    wrap.className = 'lightbox-img-wrap';
    const img = document.createElement('img');
    img.src = src;
    img.alt = `${title} — Slide ${idx + 1}`;
    img.loading = idx === 0 ? 'eager' : 'lazy';
    img.draggable = false;
    wrap.appendChild(img);

    attachZoomGestures(wrap, img);
    if (idx === 0) activeZoomSetter = wrap._setZoom;

    card.appendChild(head);
    card.appendChild(wrap);
    stage.appendChild(card);
    setTimeout(() => card.classList.add('is-visible'), 60 + idx * 70);
  });

  if (lightboxFeed) lightboxFeed.scrollTop = 0;
  lightbox.classList.add('is-open');
  lightbox.setAttribute('aria-hidden', 'false');
  document.body.style.overflow = 'hidden';
}

function closeLightbox() {
  lightbox.classList.remove('is-open');
  lightbox.setAttribute('aria-hidden', 'true');
  stage.innerHTML = '';
  activeZoomSetter = null;
  document.body.style.overflow = '';
}

let marqueeDragged = false;

// 9. Interactive Swipe & Drag Hero Filmstrip
const marqueeWrap = document.querySelector('.marquee-wrap');
if (marqueeWrap) {
  let isDown = false;
  let startX = 0;
  let scrollLeftStart = 0;
  let paused = false;

  const autoStep = () => {
    if (!paused && !isDown) {
      marqueeWrap.scrollLeft += 0.7;
      const half = marqueeWrap.scrollWidth / 2;
      if (half > 0 && marqueeWrap.scrollLeft >= half) {
        marqueeWrap.scrollLeft -= half;
      }
    }
    requestAnimationFrame(autoStep);
  };
  requestAnimationFrame(autoStep);

  marqueeWrap.addEventListener('mouseenter', () => (paused = true));
  marqueeWrap.addEventListener('mouseleave', () => { paused = false; isDown = false; });
  marqueeWrap.addEventListener('touchstart', () => (paused = true), { passive: true });
  marqueeWrap.addEventListener('touchend', () => { setTimeout(() => (paused = false), 1200); });

  marqueeWrap.addEventListener('mousedown', (e) => {
    isDown = true;
    marqueeDragged = false;
    startX = e.pageX - marqueeWrap.offsetLeft;
    scrollLeftStart = marqueeWrap.scrollLeft;
  });

  window.addEventListener('mousemove', (e) => {
    if (!isDown) return;
    const x = e.pageX - marqueeWrap.offsetLeft;
    const walk = x - startX;
    if (Math.abs(walk) > 6) marqueeDragged = true;
    marqueeWrap.scrollLeft = scrollLeftStart - walk;
  });

  window.addEventListener('mouseup', () => {
    isDown = false;
    setTimeout(() => (marqueeDragged = false), 50);
  });
}

document.querySelectorAll('[data-slides]').forEach((card) => {
  card.addEventListener('click', () => {
    if (marqueeDragged && card.classList.contains('marquee-item')) return;
    const slides = card.getAttribute('data-slides');
    const title = card.getAttribute('data-title') || '';
    if (slides) openProjectLightbox(slides, title);
  });
});

function getCurrentScale() {
  const txt = zoomLevelEl ? zoomLevelEl.textContent.replace('%', '') : '100';
  return (parseFloat(txt) || 100) / 100;
}

document.getElementById('zoomInBtn')?.addEventListener('click', () => activeZoomSetter?.(getCurrentScale() + 0.4));
document.getElementById('zoomOutBtn')?.addEventListener('click', () => activeZoomSetter?.(getCurrentScale() - 0.4));
document.getElementById('zoomResetBtn')?.addEventListener('click', () => {
  stage.querySelectorAll('.lightbox-img-wrap').forEach((w) => w._setZoom?.(1));
});
document.getElementById('lightboxClose')?.addEventListener('click', closeLightbox);

document.addEventListener('keydown', (e) => {
  if (!lightbox?.classList.contains('is-open')) return;
  if (e.key === 'Escape') closeLightbox();
  if (e.key === '+' || e.key === '=') activeZoomSetter?.(getCurrentScale() + 0.4);
  if (e.key === '-') activeZoomSetter?.(getCurrentScale() - 0.4);
  if (e.key === '0') stage.querySelectorAll('.lightbox-img-wrap').forEach((w) => w._setZoom?.(1));
});
