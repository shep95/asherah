/* asherah · shared motion + install. No inline scripts (strict CSP). */
(() => {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const finePointer = matchMedia('(hover: hover) and (pointer: fine)').matches;

  /* per-letter blur lift on titles */
  document.querySelectorAll('[data-split]').forEach((el) => {
    const text = el.textContent;
    el.setAttribute('aria-label', text);
    el.textContent = '';
    [...text].forEach((ch, i) => {
      const s = document.createElement('span');
      s.className = 'lt';
      s.setAttribute('aria-hidden', 'true');
      s.style.setProperty('--i', i);
      s.textContent = ch === ' ' ? ' ' : ch;
      el.appendChild(s);
    });
  });

  /* reveal on scroll */
  const io = new IntersectionObserver((entries) => {
    entries.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('is-visible'); io.unobserve(e.target); } });
  }, { threshold: 0.12 });
  document.querySelectorAll('.reveal').forEach((el) => io.observe(el));

  /* nav + parallax, rAF-throttled */
  const nav = document.querySelector('.nav');
  const root = document.documentElement;
  const fixedSolid = nav && nav.classList.contains('nav--solid');
  let ticking = false;
  const onScroll = () => {
    const y = window.scrollY;
    if (nav && !fixedSolid) nav.classList.toggle('nav--solid', y > 40);
    if (!reduce) root.style.setProperty('--py', Math.min(y * 0.06, 60).toFixed(1));
    ticking = false;
  };
  window.addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } }, { passive: true });
  onScroll();

  /* cursor lantern on glass panels */
  if (finePointer && !reduce) {
    document.addEventListener('pointermove', (e) => {
      const el = e.target.closest && e.target.closest('.lantern');
      if (!el) return;
      const r = el.getBoundingClientRect();
      el.style.setProperty('--mx', (e.clientX - r.left) + 'px');
      el.style.setProperty('--my', (e.clientY - r.top) + 'px');
    }, { passive: true });
  }

  /* toast */
  let toastEl;
  const toast = (msg, ms = 3200) => {
    if (!toastEl) { toastEl = document.createElement('div'); toastEl.className = 'toast'; toastEl.setAttribute('role', 'status'); document.body.appendChild(toastEl); }
    toastEl.textContent = msg;
    requestAnimationFrame(() => toastEl.classList.add('is-on'));
    clearTimeout(toastEl._t); toastEl._t = setTimeout(() => toastEl.classList.remove('is-on'), ms);
  };
  window.asherahToast = toast;

  /* install: native prompt where supported, platform how-to otherwise */
  const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  const ua = navigator.userAgent;
  const platform = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1) ? 'ios'
    : /Android/.test(ua) ? 'android'
    : /Macintosh/.test(ua) && /Safari/.test(ua) && !/Chrome|Chromium|Edg/.test(ua) ? 'macsafari'
    : 'desktop';
  const howto = document.querySelector('[data-howto]');
  if (howto) {
    const idx = { ios: 0, android: 1, desktop: 2, macsafari: 3 }[platform];
    if (howto.children[idx]) howto.children[idx].classList.add('is-you');
    if (standalone) howto.hidden = true;
  }
  let deferred = null;
  const installBtns = [...document.querySelectorAll('[data-install]')];
  const showBtns = (on) => installBtns.forEach((b) => { b.hidden = !on; });
  if (!standalone && (platform === 'ios' || platform === 'macsafari')) showBtns(true);
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); deferred = e; if (!standalone) showBtns(true); });
  window.addEventListener('appinstalled', () => { deferred = null; showBtns(false); toast('asherah is installed · open it from your home screen'); });
  installBtns.forEach((b) => b.addEventListener('click', async () => {
    if (deferred) {
      deferred.prompt();
      const { outcome } = await deferred.userChoice;
      deferred = null;
      if (outcome === 'accepted') showBtns(false);
    } else if (platform === 'ios') {
      toast('tap share ⬆ then “add to home screen”', 6000);
    } else if (platform === 'macsafari') {
      toast('in safari: file → add to dock', 6000);
    } else {
      toast('use your browser menu → install app', 6000);
    }
  }));

  /* offline support */
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
    window.addEventListener('load', () => {
      const firstInstall = !navigator.serviceWorker.controller;
      navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(() => {});
      navigator.serviceWorker.ready.then(() => {
        document.documentElement.classList.add('is-offline-ready');
        if (firstInstall) toast('saved for offline · works with no internet');
      });
    });
  }
  window.addEventListener('offline', () => toast('offline · everything still works'));
})();
