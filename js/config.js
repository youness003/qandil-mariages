/* Réglages de la marque : le seul fichier à modifier pour adapter le site. */
window.QANDIL = {
  BRAND: 'Qandil',

  // Numéro WhatsApp au format international, sans « + » ni espaces.
  WHATSAPP: '212660464270',
  MESSAGE: 'Bonjour Qandil, j’aimerais demander un devis pour mon mariage.',
  MESSAGE_PROJECT: 'Bonjour Qandil, j’aimerais un mariage comme « {projet} ». Pouvons-nous en parler ?',

  // 'stills' : fondu WebGL entre hero-sketch et hero-lit (par défaut).
  // 'clip'   : défilement image par image de assets/hero.mp4 (H.264).
  HERO_MODE: 'stills',
  HERO_CLIP: 'assets/hero.mp4'
};

/* ── Socle partagé par les modules : ne pas modifier ── */
(function (Q) {
  'use strict';
  Q.modules = [];
  Q.clamp = function (v, a, b) {
    if (a === undefined) { a = 0; b = 1; }
    return v < a ? a : v > b ? b : v;
  };
  Q.smooth = function (x) { return x * x * (3 - 2 * x); };
  var mSmall = window.matchMedia('(max-width:820px), (orientation:portrait)');
  Q.reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  Q.measure = function () { Q.small = mSmall.matches; };
  Q.measure();
})(window.QANDIL);
