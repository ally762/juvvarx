/* =========================================================
   JUVVA Rx — Interactions & motion
   GSAP + ScrollTrigger + Lenis
   ========================================================= */
(function () {
  'use strict';

  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => Array.from(c.querySelectorAll(s));
  const body = document.body;
  const root = document.documentElement;
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;

  const yearEl = $('#year');
  if (yearEl) yearEl.textContent = new Date().getFullYear();

  /* ---------- Fallback if GSAP failed to load ---------- */
  if (!window.gsap || !window.ScrollTrigger) {
    const l = $('#loader'); if (l) l.remove();
    body.classList.remove('is-loading');
    return;
  }

  root.classList.add('js');
  gsap.registerPlugin(ScrollTrigger);

  /* =========================================================
     SMOOTH SCROLL (Lenis)
     ========================================================= */
  let lenis = null;
  if (window.Lenis && !reduceMotion) {
    lenis = new Lenis({ lerp: 0.085, smoothWheel: true, wheelMultiplier: 1 });
    lenis.on('scroll', (e) => {
      ScrollTrigger.update();
      window.dispatchEvent(new CustomEvent('juvva:scroll', { detail: e.velocity }));
    });
    gsap.ticker.add((t) => lenis.raf(t * 1000));
    gsap.ticker.lagSmoothing(0);
    lenis.stop();
  }

  function scrollToTarget(target) {
    const el = typeof target === 'string' ? $(target) : target;
    if (!el) return;
    if (lenis) lenis.scrollTo(el, { offset: target === '#top' ? 0 : -90, duration: 1.6, easing: (t) => 1 - Math.pow(1 - t, 4) });
    else el.scrollIntoView({ behavior: 'smooth' });
  }

  $$('a[href^="#"]').forEach((a) => {
    a.addEventListener('click', (e) => {
      const id = a.getAttribute('href');
      if (id.length < 2) return;
      const target = $(id);
      if (!target) return;
      e.preventDefault();
      if (body.classList.contains('menu-open')) toggleMenu(false);
      scrollToTarget(id === '#top' ? '#top' : target);
    });
  });

  /* =========================================================
     TEXT SPLITTING
     ========================================================= */
  // Wraps each word in a mask so headings rise in word by word (keeps <em> styling)
  function splitWords(el) {
    const frag = document.createDocumentFragment();
    const inners = [];
    const walk = (node, emWrap) => {
      node.childNodes.forEach((n) => {
        if (n.nodeType === 3) {
          n.textContent.split(/(\s+)/).forEach((part) => {
            if (!part) return;
            if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(' ')); return; }
            const mask = document.createElement('span');
            mask.className = 'split-word';
            const inner = document.createElement('span');
            if (emWrap) { const em = document.createElement('em'); em.textContent = part; inner.appendChild(em); }
            else inner.textContent = part;
            mask.appendChild(inner);
            frag.appendChild(mask);
            inners.push(inner);
          });
        } else if (n.nodeType === 1 && n.tagName === 'EM') {
          walk(n, true);
        } else if (n.nodeType === 1 && n.tagName === 'BR') {
          frag.appendChild(document.createElement('br'));
        }
      });
    };
    walk(el, false);
    el.innerHTML = '';
    el.appendChild(frag);
    return inners;
  }

  // Wraps every word in a span for scroll-scrubbed reading highlight
  function splitReading(el) {
    const words = [];
    const walk = (node) => {
      Array.from(node.childNodes).forEach((n) => {
        if (n.nodeType === 3) {
          const frag = document.createDocumentFragment();
          n.textContent.split(/(\s+)/).forEach((part) => {
            if (!part) return;
            if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(part)); return; }
            const s = document.createElement('span');
            s.className = 'w';
            s.textContent = part;
            frag.appendChild(s);
            words.push(s);
          });
          n.replaceWith(frag);
        } else if (n.nodeType === 1) walk(n);
      });
    };
    walk(el);
    return words;
  }

  const splitHeadings = $$('[data-split-lines]').map((el) => ({ el, inners: splitWords(el) }));
  splitHeadings.forEach(({ inners }) => gsap.set(inners, { yPercent: 115, rotate: 4 }));

  /* =========================================================
     PRELOADER
     ========================================================= */
  const loader = $('#loader');
  const countEl = $('#loaderCount');
  const barEl = $('#loaderBar');
  const heroVideo = $('#heroVideo');
  const state = { shown: 0, target: 0 };
  const startTime = performance.now();
  const MIN_TIME = reduceMotion ? 300 : 2600;

  // Track real loading: images + hero video + fonts
  const assets = $$('img').filter((i) => i.loading !== 'lazy');
  let loaded = 0;
  const total = assets.length + 2;
  const bump = () => { loaded++; state.target = Math.min(100, Math.round((loaded / total) * 100)); };
  assets.forEach((img) => {
    if (img.complete) bump();
    else { img.addEventListener('load', bump, { once: true }); img.addEventListener('error', bump, { once: true }); }
  });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(bump); else bump();
  if (heroVideo) {
    if (heroVideo.readyState >= 3) bump();
    else {
      let done = false;
      const vb = () => { if (!done) { done = true; bump(); } };
      heroVideo.addEventListener('canplay', vb, { once: true });
      setTimeout(vb, 4500); // never block the site on a slow video
    }
  } else bump();
  setTimeout(() => { state.target = 100; }, 7000); // hard safety

  const loaderTl = gsap.timeline();
  loaderTl
    .to('.loader__lotus', { strokeDashoffset: 0, duration: reduceMotion ? 0.1 : 1.8, ease: 'power2.inOut' })
    .to('.loader__lotus', { color: '#af9c6b', duration: 0.8, ease: 'power1.out' }, '-=0.4')
    .to('.loader__word span, .loader__rx', { y: 0, duration: 1, stagger: 0.06, ease: 'expo.out' }, 0.5)
    .to('.loader__tagline', { opacity: 1, duration: 0.8 }, 1.1);

  function finishLoader() {
    const tl = gsap.timeline({
      onComplete: () => {
        loader.remove();
        body.classList.remove('is-loading');
        if (lenis) lenis.start();
        ScrollTrigger.refresh();
      }
    });
    tl.to('.loader__inner, .loader__count, .loader__bar', { y: -40, opacity: 0, duration: 0.7, ease: 'power3.in' })
      .to('.loader__panel--top', { yPercent: -100, duration: 1.2, ease: 'expo.inOut' }, '-=0.15')
      .to('.loader__panel--bottom', { yPercent: 100, duration: 1.2, ease: 'expo.inOut' }, '<')
      .add(heroIntro, '-=0.75');
  }

  (function tickLoader() {
    state.shown += (state.target - state.shown) * 0.08 + 0.15;
    if (state.shown > state.target) state.shown = state.target;
    const elapsed = performance.now() - startTime;
    // pace the counter so it never outruns the minimum show time
    const cap = Math.min(100, (elapsed / MIN_TIME) * 100);
    const val = Math.floor(Math.min(state.shown, cap));
    countEl.textContent = String(val).padStart(3, '0');
    barEl.style.transform = `scaleX(${val / 100})`;
    if (val >= 100) { finishLoader(); return; }
    requestAnimationFrame(tickLoader);
  })();

  /* =========================================================
     HERO
     ========================================================= */
  if (window.JUVVA3D) window.JUVVA3D.initHero($('#heroCanvas'));

  function heroIntro() {
    const tl = gsap.timeline();
    tl.fromTo('.hero__video', { scale: 1.35 }, { scale: 1.12, duration: 2.6, ease: 'expo.out' }, 0)
      .to('.hero__title .word', { yPercent: 0, y: 0, rotate: 0, duration: 1.4, stagger: 0.08, ease: 'expo.out' }, 0.1)
      .to('.hero .reveal-up', { opacity: 1, y: 0, duration: 1.2, stagger: 0.1, ease: 'expo.out' }, 0.45)
      .from('.hero__stats .stat', { opacity: 0, y: 30, duration: 1, stagger: 0.08, ease: 'expo.out' }, 0.8)
      .from('.header__bar', { y: -100, opacity: 0, duration: 1.2, ease: 'expo.out' }, 0.2)
      .add(() => $$('.hero .count').forEach(runCounter), 0.9);
    return tl;
  }

  function runCounter(el) {
    const to = parseFloat(el.dataset.to || '0');
    const from = parseFloat(el.dataset.from || '0');
    const prefix = el.dataset.prefix || '';
    const obj = { v: from };
    gsap.to(obj, {
      v: to, duration: 2.2, ease: 'power3.out',
      onUpdate: () => { el.textContent = prefix + Math.round(obj.v); }
    });
  }

  // Parallax out on scroll
  gsap.to('.hero__video', { yPercent: 14, ease: 'none', scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true } });
  gsap.to('.hero__grid', { yPercent: -18, opacity: 0.2, ease: 'none', scrollTrigger: { trigger: '.hero', start: '30% top', end: 'bottom top', scrub: true } });

  // "Now viewing" card synced to the brand film
  const segments = [
    { end: 5.2, title: 'Weight Loss', tag: 'Your path to a healthier you' },
    { end: 7.6, title: 'Better Intimacy', tag: 'Reconnect with confidence' },
    { end: 10.6, title: 'Hair Loss', tag: 'Hello, gorgeous hair!' },
    { end: 16.0, title: 'Anti-Aging', tag: 'Defy time, embrace life' },
    { end: 99, title: 'Better Intimacy', tag: 'Reconnect with confidence' }
  ];
  const idxMap = { 'Weight Loss': '01', 'Better Intimacy': '02', 'Anti-Aging': '03', 'Hair Loss': '04' };
  const nowCard = $('#nowCard'), nowTitle = $('#nowTitle'), nowTag = $('#nowTag'), nowIdx = $('#nowIdx'), vProg = $('#videoProgress');
  let currentSeg = 0;
  if (heroVideo && nowCard) {
    const syncVideo = () => {
      const t = heroVideo.currentTime;
      const d = heroVideo.duration || 19.38;
      vProg.style.transform = `scaleX(${t / d})`;
      const i = segments.findIndex((s) => t < s.end);
      if (i !== -1 && i !== currentSeg) {
        currentSeg = i;
        nowCard.classList.add('is-swapping');
        setTimeout(() => {
          nowTitle.textContent = segments[i].title;
          nowTag.textContent = segments[i].tag;
          nowIdx.textContent = idxMap[segments[i].title];
          nowCard.classList.remove('is-swapping');
        }, 380);
      }
      requestAnimationFrame(syncVideo);
    };
    requestAnimationFrame(syncVideo);
  }

  /* =========================================================
     HEADER
     ========================================================= */
  const header = $('#header');
  const progress = $('#scrollProgress');
  const toTopRing = $('#toTopRing');
  let lastY = 0;
  function onScroll() {
    const y = window.scrollY;
    const max = document.documentElement.scrollHeight - window.innerHeight;
    const p = max > 0 ? y / max : 0;
    header.classList.toggle('is-scrolled', y > 40);
    if (!body.classList.contains('menu-open')) header.classList.toggle('is-hidden', y > lastY && y > 400);
    lastY = y;
    progress.style.transform = `scaleX(${p})`;
    if (toTopRing) toTopRing.style.strokeDashoffset = 125.7 * (1 - p);
  }
  if (lenis) lenis.on('scroll', onScroll); else window.addEventListener('scroll', onScroll, { passive: true });

  // Sliding nav pill (hover + active section)
  const nav = $('.nav');
  const pill = $('.nav__pill');
  const navLinks = $$('.nav__link');
  let activeLink = null;
  function movePill(link) {
    navLinks.forEach((l) => l.classList.toggle('is-hot', l === link));
    if (!link) { pill.style.opacity = 0; return; }
    pill.style.opacity = 1;
    pill.style.width = link.offsetWidth + 'px';
    pill.style.transform = `translateX(${link.offsetLeft}px)`;
  }
  navLinks.forEach((l) => l.addEventListener('mouseenter', () => movePill(l)));
  if (nav) nav.addEventListener('mouseleave', () => movePill(activeLink));
  navLinks.forEach((l) => {
    const sec = $(l.getAttribute('href'));
    if (!sec) return;
    ScrollTrigger.create({
      trigger: sec, start: 'top 50%', end: 'bottom 50%',
      onToggle: (self) => {
        if (self.isActive) activeLink = l;
        else if (activeLink === l) activeLink = null;
        if (!nav.matches(':hover')) movePill(activeLink);
      }
    });
  });

  /* ---------- Fullscreen menu ---------- */
  const burger = $('#burger');
  const menu = $('#menu');
  function toggleMenu(force) {
    const open = typeof force === 'boolean' ? force : !body.classList.contains('menu-open');
    body.classList.toggle('menu-open', open);
    burger.setAttribute('aria-expanded', open);
    menu.setAttribute('aria-hidden', !open);
    header.classList.remove('is-hidden');
    if (lenis) open ? lenis.stop() : lenis.start();
  }
  burger.addEventListener('click', () => toggleMenu());
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && body.classList.contains('menu-open')) toggleMenu(false); });
  const menuPreview = $('#menuPreview');
  $$('.menu__list a').forEach((a) => {
    a.addEventListener('mouseenter', () => {
      if (menuPreview.getAttribute('src') === a.dataset.img) return;
      gsap.fromTo(menuPreview, { opacity: 0, scale: 1.12 }, { opacity: 1, scale: 1, duration: 0.9, ease: 'expo.out', onStart: () => { menuPreview.src = a.dataset.img; } });
    });
  });

  /* =========================================================
     CURSOR + MAGNETIC
     ========================================================= */
  if (finePointer) {
    const cursor = $('.cursor');
    const dot = $('.cursor__dot');
    const ring = $('.cursor__ring');
    const label = $('.cursor__label');
    const pos = { x: innerWidth / 2, y: innerHeight / 2 };
    const ringPos = { x: pos.x, y: pos.y };
    window.addEventListener('pointermove', (e) => { pos.x = e.clientX; pos.y = e.clientY; }, { passive: true });
    gsap.ticker.add(() => {
      ringPos.x += (pos.x - ringPos.x) * 0.16;
      ringPos.y += (pos.y - ringPos.y) * 0.16;
      dot.style.transform = `translate(${pos.x}px, ${pos.y}px) translate(-50%, -50%)`;
      ring.style.transform = `translate(${ringPos.x}px, ${ringPos.y}px) translate(-50%, -50%)`;
    });
    document.addEventListener('mouseover', (e) => {
      const labelled = e.target.closest('[data-cursor]');
      const t = e.target.closest('a, button, summary, .t-panel');
      cursor.classList.toggle('is-label', !!labelled && !(labelled.classList.contains('t-panel') && labelled.classList.contains('is-active') && e.target.closest('a')));
      if (labelled) label.textContent = labelled.dataset.cursor;
      cursor.classList.toggle('is-hover', !!t && !labelled);
    });
    document.addEventListener('mouseleave', () => gsap.to(cursor, { opacity: 0, duration: 0.3 }));
    document.addEventListener('mouseenter', () => gsap.to(cursor, { opacity: 1, duration: 0.3 }));

    $$('.magnetic').forEach((el) => {
      const xTo = gsap.quickTo(el, 'x', { duration: 0.8, ease: 'elastic.out(1, 0.4)' });
      const yTo = gsap.quickTo(el, 'y', { duration: 0.8, ease: 'elastic.out(1, 0.4)' });
      el.addEventListener('pointermove', (e) => {
        const r = el.getBoundingClientRect();
        xTo((e.clientX - r.left - r.width / 2) * 0.25);
        yTo((e.clientY - r.top - r.height / 2) * 0.35);
      });
      el.addEventListener('pointerleave', () => { xTo(0); yTo(0); });
    });

    // 3D tilt on product cards
    $$('.tilt').forEach((card) => {
      const rx = gsap.quickTo(card, 'rotationX', { duration: 0.6, ease: 'power3.out' });
      const ry = gsap.quickTo(card, 'rotationY', { duration: 0.6, ease: 'power3.out' });
      card.addEventListener('pointermove', (e) => {
        const r = card.getBoundingClientRect();
        const px = (e.clientX - r.left) / r.width - 0.5;
        const py = (e.clientY - r.top) / r.height - 0.5;
        ry(px * 12); rx(-py * 12);
      });
      card.addEventListener('pointerleave', () => { rx(0); ry(0); });
    });
  }

  /* =========================================================
     SCROLL REVEALS
     ========================================================= */
  splitHeadings.forEach(({ el, inners }) => {
    gsap.to(inners, {
      yPercent: 0, rotate: 0, duration: 1.3, stagger: 0.055, ease: 'expo.out',
      scrollTrigger: { trigger: el, start: 'top 86%' }
    });
  });

  $$('.reveal-up').filter((el) => !el.closest('.hero')).forEach((el) => {
    gsap.to(el, { opacity: 1, y: 0, duration: 1.2, ease: 'expo.out', scrollTrigger: { trigger: el, start: 'top 90%' } });
  });

  ScrollTrigger.batch('.reveal-card', {
    start: 'top 90%',
    onEnter: (els) => gsap.to(els, { opacity: 1, y: 0, duration: 1.3, stagger: 0.12, ease: 'expo.out', overwrite: true })
  });

  // Intro statement: words light up as you read
  const statement = $('[data-split-words]');
  if (statement) {
    const words = splitReading(statement);
    gsap.set(words, { opacity: 0.14 });
    gsap.to(words, {
      opacity: 1, stagger: 0.1, ease: 'none',
      scrollTrigger: { trigger: statement, start: 'top 82%', end: 'bottom 48%', scrub: 0.6 }
    });
  }
  gsap.from('.intro__seal', { rotate: -120, scale: 0.6, opacity: 0, duration: 1.6, ease: 'expo.out', scrollTrigger: { trigger: '.intro', start: 'top 75%' } });

  // Review rows: clone cards so the loop is seamless at any width
  $$('.r-track').forEach((track) => {
    const originals = Array.from(track.children);
    const addSet = () => originals.forEach((c) => { const n = c.cloneNode(true); n.setAttribute('aria-hidden', 'true'); track.appendChild(n); });
    let sets = 1;
    // fill at least one screen width per half, then keep an even number of sets so -50% loops perfectly
    while (track.scrollWidth < Math.max(window.innerWidth, 1920) * 2.2 && sets < 12) { addSet(); sets++; }
    if (sets % 2) { addSet(); sets++; }
  });

  // Marquee speeds up with scroll velocity
  const marqueeTrack = $('.marquee__track');
  if (marqueeTrack && lenis) {
    lenis.on('scroll', (e) => {
      const rate = 1 + Math.min(Math.abs(e.velocity) * 0.12, 4);
      marqueeTrack.getAnimations().forEach((a) => (a.playbackRate = rate));
    });
  }

  /* =========================================================
     TREATMENT PANELS
     ========================================================= */
  const panels = $$('.t-panel');
  function activatePanel(p) {
    panels.forEach((x) => x.classList.toggle('is-active', x === p));
  }
  panels.forEach((p) => {
    if (finePointer) p.addEventListener('mouseenter', () => activatePanel(p));
    p.addEventListener('click', (e) => { if (!p.classList.contains('is-active')) { e.preventDefault(); activatePanel(p); } });
  });
  gsap.from('.t-panel', { y: 120, opacity: 0, duration: 1.4, stagger: 0.1, ease: 'expo.out', scrollTrigger: { trigger: '.t-panels', start: 'top 85%' } });

  /* =========================================================
     PROCESS — sticky visual swaps with steps
     ========================================================= */
  const steps = $$('.step');
  const pImgs = $$('.process__img');
  const chip = $('#processChip');
  const chipText = ['Free online assessment', 'Reviewed by a licensed clinician', 'Shipped discreetly to your door'];
  function setStep(i) {
    steps.forEach((s, k) => s.classList.toggle('is-active', k === i));
    pImgs.forEach((im, k) => im.classList.toggle('is-active', k === i));
    if (chip && chip.textContent !== chipText[i]) {
      gsap.fromTo(chip.parentElement, { y: 10, opacity: 0 }, { y: 0, opacity: 1, duration: 0.6, ease: 'expo.out' });
      chip.textContent = chipText[i];
    }
  }
  setStep(0);
  steps.forEach((s, i) => {
    ScrollTrigger.create({
      trigger: s, start: 'top 60%', end: 'bottom 60%',
      onEnter: () => setStep(i), onEnterBack: () => setStep(i)
    });
  });
  gsap.to('#processLine', { scaleY: 1, ease: 'none', scrollTrigger: { trigger: '.process__steps', start: 'top 60%', end: 'bottom 70%', scrub: true } });

  /* =========================================================
     SCIENCE — helix
     ========================================================= */
  if (window.JUVVA3D) window.JUVVA3D.initHelix($('#helixCanvas'));

  /* =========================================================
     FAQ — smooth accordion
     ========================================================= */
  const qas = $$('.qa');
  function closeQa(d) {
    const a = $('.qa__a', d);
    gsap.to(a, { height: 0, duration: 0.6, ease: 'expo.inOut', onComplete: () => { d.open = false; gsap.set(a, { clearProps: 'height' }); } });
  }
  qas.forEach((d) => {
    const summary = $('summary', d);
    const a = $('.qa__a', d);
    summary.addEventListener('click', (e) => {
      e.preventDefault();
      if (d.open) { closeQa(d); return; }
      qas.forEach((o) => { if (o !== d && o.open) closeQa(o); });
      d.open = true;
      gsap.fromTo(a, { height: 0 }, { height: a.scrollHeight, duration: 0.7, ease: 'expo.out', onComplete: () => gsap.set(a, { clearProps: 'height' }) });
      gsap.fromTo($('p', a), { y: 16, opacity: 0 }, { y: 0, opacity: 1, duration: 0.8, ease: 'expo.out', delay: 0.1 });
    });
  });
  ScrollTrigger.batch('.qa', {
    start: 'top 92%',
    onEnter: (els) => gsap.from(els, { y: 40, opacity: 0, duration: 1, stagger: 0.07, ease: 'expo.out' })
  });

  /* =========================================================
     CTA + FOOTER
     ========================================================= */
  gsap.fromTo('.cta__bg', { yPercent: -12 }, { yPercent: 0, ease: 'none', scrollTrigger: { trigger: '.cta__box', start: 'top bottom', end: 'bottom top', scrub: true } });
  gsap.from('.cta__box', { clipPath: 'inset(8% 6% 8% 6% round 36px)', duration: 1.6, ease: 'expo.out', scrollTrigger: { trigger: '.cta__box', start: 'top 85%' } });
  gsap.from('.footer__word span, .footer__word em', { yPercent: 60, opacity: 0, duration: 1.6, stagger: 0.12, ease: 'expo.out', scrollTrigger: { trigger: '.footer__word', start: 'top 95%' } });

  // Products section: halo float
  gsap.utils.toArray('.p-card__stage img').forEach((img, i) => {
    gsap.to(img, { y: -8, duration: 2.6 + i * 0.3, ease: 'sine.inOut', yoyo: true, repeat: -1 });
  });

  window.addEventListener('load', () => ScrollTrigger.refresh());
})();
