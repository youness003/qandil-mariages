/* Chef d'orchestre : une seule boucle rAF, Lenis, apparitions, navigation. */
(function () {
  'use strict';
  var Q = window.QANDIL, lenis = null, mods = Q.modules, failed = {};

  history.scrollRestoration = 'manual';

  /* ── Outils partagés ── */
  Q.scrollTo = function (target, opt) {
    opt = opt || {};
    if (lenis) {
      lenis.scrollTo(target, { duration: opt.duration || 1.4, easing: ease, immediate: !!opt.immediate, force: true });
    } else {
      var y = typeof target === 'number' ? target : target.getBoundingClientRect().top + window.scrollY;
      window.scrollTo(0, Math.round(y));
    }
  };
  function ease(t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }

  function guard(m, fn, arg) {
    if (!m[fn]) return;
    try { m[fn](arg); } catch (e) {
      var k = m.name + '.' + fn;
      if (!failed[k]) { failed[k] = 1; console.error('[Qandil] ' + k, e); }
    }
  }

  /* ── WhatsApp ── */
  document.querySelectorAll('[data-wa]').forEach(function (a) {
    var projet = a.getAttribute('data-wa');
    var msg = projet ? Q.MESSAGE_PROJECT.replace('{projet}', projet) : Q.MESSAGE;
    a.href = 'https://wa.me/' + Q.WHATSAPP + '?text=' + encodeURIComponent(msg);
    a.target = '_blank';
    a.rel = 'noopener';
  });

  /* ── Images manquantes : aplat, pas d'icône cassée ── */
  document.querySelectorAll('.s-card img, .p-layers img, .b-photo img').forEach(function (im) {
    function off() { im.style.visibility = 'hidden'; }
    if (im.complete && im.src && !im.naturalWidth && im.loading !== 'lazy') off();
    im.addEventListener('error', off);
  });

  /* ── Modalité clavier (pour amener à l'écran ce qui reçoit le focus) ── */
  Q.keyboard = false;
  window.addEventListener('keydown', function (e) { if (e.key === 'Tab') Q.keyboard = true; }, true);
  window.addEventListener('pointerdown', function () { Q.keyboard = false; }, true);

  /* ── Initialisation ── */
  mods.forEach(function (m) { guard(m, 'init'); });

  if (!Q.reduced && window.Lenis) {
    lenis = new window.Lenis({ lerp: 0.09 });
    Q.lenis = lenis;
  }

  // Position de départ : haut de page, sauf si l'URL vise une section.
  function hashTarget() {
    if (location.hash.length < 2) return null;
    // Une adresse mal formée (« #% ») ferait échouer decodeURIComponent et figerait la page.
    try { return document.getElementById(decodeURIComponent(location.hash.slice(1))); } catch (e) { return null; }
  }
  function start() {
    var t = hashTarget();
    if (lenis) lenis.resize();
    if (t) Q.scrollTo(t, { immediate: true });
    else if (!started) window.scrollTo(0, 0);
    started = true;
  }
  var started = false;
  start();
  window.addEventListener('load', function () { if (location.hash.length > 1) start(); });

  /* ── Ancres ── */
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href^="#"]');
    if (!a || e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
    var id = a.getAttribute('href').slice(1), t = document.getElementById(id);
    if (!t) return;
    e.preventDefault();
    Q.scrollTo(id === 'hero' ? 0 : t);
    history.replaceState(null, '', id === 'hero' ? location.pathname + location.search : '#' + id);
    t.setAttribute('tabindex', '-1');
    t.focus({ preventScroll: true });
  });

  /* ── Apparitions, une seule fois ── */
  var io = new IntersectionObserver(function (es) {
    es.forEach(function (en) {
      if (!en.isIntersecting) return;
      en.target.classList.add('in');
      io.unobserve(en.target);
    });
  }, { threshold: 0.25 });
  document.querySelectorAll('[data-rv]').forEach(function (el) {
    el.querySelectorAll('.ml').forEach(function (l, i) { l.style.setProperty('--l', i); });
    io.observe(el);
  });

  /* ── Redimensionnement ── */
  var lastW = window.innerWidth, lastH = window.innerHeight, rt = 0;
  function onResize() {
    var w = window.innerWidth, h = window.innerHeight;
    // Barre d'adresse mobile : la largeur ne bouge pas, on ne recalcule rien.
    if (Q.small && w === lastW && Math.abs(h - lastH) < 160) return;
    lastW = w; lastH = h;
    Q.measure();
    mods.forEach(function (m) { guard(m, 'resize'); });
    if (lenis) lenis.resize();
  }
  window.addEventListener('resize', function () { cancelAnimationFrame(rt); rt = requestAnimationFrame(onResize); });
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(function () { mods.forEach(function (m) { guard(m, 'resize'); }); });
  }

  /* ── Boucle unique : lectures d'abord, écritures ensuite ── */
  function frame(now) {
    if (lenis) lenis.raf(now);
    for (var i = 0; i < mods.length; i++) guard(mods[i], 'read', now);
    for (var j = 0; j < mods.length; j++) guard(mods[j], 'write', now);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();
