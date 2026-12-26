/* Étapes : l'étape la plus proche du centre pilote la photo,
   qui change par un volet net de droite à gauche. */
(function () {
  'use strict';
  var Q = window.QANDIL;
  var WIPE = 360, CLEAN = 420;
  var sec, stages, layers, cap, active = 0, next = 0, live = false;

  function wipeTo(i) {
    var st = stages[i];
    var im = new Image();
    im.decoding = 'sync';
    im.alt = st.dataset.alt;
    im.width = 1600; im.height = 1200;
    im.onerror = function () { im.style.visibility = 'hidden'; };
    im.src = st.dataset.img;

    // Fond de carte sous l'image, pour qu'un volet reste opaque même sans fichier.
    var layer = document.createElement('div');
    layer.className = 'p-layer';
    layer.appendChild(im);
    layers.appendChild(layer);

    var parts = st.dataset.cap.split('|');
    cap.children[0].textContent = parts[0];
    cap.children[1].textContent = parts[1];

    function clean() {
      // Tout ce qui se trouve sous cette couche est entièrement recouvert.
      while (layer.previousSibling) layers.removeChild(layer.previousSibling);
    }
    if (Q.reduced) { clean(); return; }
    layer.animate(
      [{ clipPath: 'inset(0 0 0 100%)' }, { clipPath: 'inset(0 0 0 0)' }],
      { duration: WIPE, easing: 'cubic-bezier(.65,0,.35,1)', fill: 'backwards' }
    );
    setTimeout(function () { if (layer.parentNode) clean(); }, CLEAN);
  }

  Q.modules.push({
    name: 'process',
    init: function () {
      sec = document.getElementById('process');
      stages = [].slice.call(sec.querySelectorAll('.stage'));
      layers = sec.querySelector('.p-layers');
      cap = sec.querySelector('.p-cap');
      // Préchargement des quatre photos à l'approche de la section.
      var io = new IntersectionObserver(function (es) {
        if (!es[0].isIntersecting) return;
        io.disconnect();
        stages.forEach(function (s) { s._pre = new Image(); s._pre.src = s.dataset.img; });
      }, { rootMargin: '150% 0px' });
      io.observe(sec);
    },
    read: function () {
      var r = sec.getBoundingClientRect(), ih = window.innerHeight;
      live = r.top < ih && r.bottom > 0;
      if (!live) return;
      var ref = ih * (Q.small ? 0.7 : 0.5), best = Infinity;
      for (var i = 0; i < stages.length; i++) {
        var b = stages[i].getBoundingClientRect();
        var d = Math.abs(b.top + b.height / 2 - ref);
        if (d < best) { best = d; next = i; }
      }
    },
    write: function () {
      if (!live || next === active) return;
      active = next;
      wipeTo(active);
    }
  });
})();
