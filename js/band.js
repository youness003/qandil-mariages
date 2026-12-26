/* Bandeau final : photo presque fixe pendant que la section défile dessus. */
(function () {
  'use strict';
  var Q = window.QANDIL, clamp = Q.clamp;
  var sec, photo, wash, top = 0, ih = 1, live = false;

  Q.modules.push({
    name: 'band',
    init: function () {
      sec = document.getElementById('band');
      photo = sec.querySelector('.b-photo');
      wash = sec.querySelector('.b-wash');
    },
    read: function () {
      var r = sec.getBoundingClientRect();
      ih = window.innerHeight;
      top = r.top;
      live = r.top < ih && r.bottom > 0;
    },
    write: function () {
      if (!live) return;
      // La couche fait 110vh : à 0,9 elle couvre toujours la partie visible.
      photo.style.transform = 'translate3d(0,' + (-top * 0.9).toFixed(2) + 'px,0)';
      wash.style.opacity = (0.55 * (1 - clamp((ih - top) / (0.75 * ih)))).toFixed(3);
    }
  });
})();
