/* Réalisations : piste 3D épinglée. Les cartes tournent comme des pages,
   le titre se décode et le nombre d'invités défile à chaque changement. */
(function () {
  'use strict';
  var Q = window.QANDIL, clamp = Q.clamp;
  var SCRAMBLE = 340, SPIN = 1000;
  var GLYPHS = 'ABCDEFGHIKLMNOPRSTUVXYZaceimnorsuvxz&*+';

  var sec, frame, line, prev, nextB, slides = [];
  var iw = 1, fh = 1, pitch = 1, travel = 1;
  var top = 0, ih = 1, live = false, active = -1, lastP = -1;

  /* ── Titre : décodage de gauche à droite ── */
  function prepTitle(h) {
    var chars = [];
    h.setAttribute('aria-label', h.textContent.replace(/\s+/g, ' ').trim());
    [].forEach.call(h.querySelectorAll('.st'), function (st) {
      var txt = st.textContent;
      st.textContent = '';
      st.setAttribute('aria-hidden', 'true');
      Array.from(txt).forEach(function (c) {
        var s = document.createElement('span');
        s.className = 'gc';
        s.textContent = c;
        s._c = c;
        st.appendChild(s);
        chars.push(s);
      });
    });
    return chars;
  }
  function settle(s) {
    s.title.running = false;
    s.title.chars.forEach(function (c) {
      c.textContent = c._c; c.className = 'gc'; c.style.width = '';
    });
  }
  function scramble(s) {
    if (Q.reduced) return;
    settle(s);
    // Largeur de chaque lettre figée avant de changer les glyphes : rien ne bouge.
    var w = s.title.chars.map(function (c) { return c.getBoundingClientRect().width; });
    s.title.chars.forEach(function (c, i) { c.style.width = w[i].toFixed(2) + 'px'; });
    s.title.t0 = performance.now();
    s.title.step = -1;
    s.title.running = true;
  }
  function tickTitle(s, now) {
    if (!s.title.running) return;
    var k = (now - s.title.t0) / SCRAMBLE, n = s.title.chars.length;
    if (k >= 1) { settle(s); return; }
    var step = Math.floor((now - s.title.t0) / 40), swap = step !== s.title.step;
    s.title.step = step;
    s.title.chars.forEach(function (c, i) {
      if (k >= (i + 1) / n) {
        if (c.className !== 'gc fix') { c.textContent = c._c; c.className = 'gc fix'; }
      } else if (swap) {
        c.textContent = GLYPHS[(Math.random() * GLYPHS.length) | 0];
        c.className = 'gc un';
      }
    });
  }

  /* ── Invités : rouleaux de chiffres, arrêt de gauche à droite ── */
  function prepDigits(v) {
    var txt = v.textContent.trim(), reels = [];
    v.textContent = '';
    var sr = document.createElement('span');
    sr.className = 'sr'; sr.textContent = txt;
    v.appendChild(sr);
    Array.from(txt).forEach(function (d) {
      var cell = document.createElement('span'), reel = document.createElement('span');
      cell.className = 'dg'; cell.setAttribute('aria-hidden', 'true');
      reel.className = 'dr';
      for (var i = 0; i < 20 + (+d) + 1; i++) {
        var n = document.createElement('i');
        n.textContent = i % 10;
        reel.appendChild(n);
      }
      reel._n = 20 + (+d);
      reel.style.transform = 'translateY(' + (-reel._n) + 'em)';
      cell.appendChild(reel);
      v.appendChild(cell);
      reels.push(reel);
    });
    return reels;
  }
  function spin(s) {
    if (Q.reduced) return;
    var n = s.reels.length;
    s.reels.forEach(function (r, k) {
      if (r._a) r._a.cancel();
      r._a = r.animate(
        [{ transform: 'translateY(0)' }, { transform: 'translateY(' + (-r._n) + 'em)' }],
        { duration: SPIN * (0.55 + 0.45 * (n > 1 ? k / (n - 1) : 1)), easing: 'cubic-bezier(.2,.8,.2,1)' }
      );
    });
  }

  function setActive(i) {
    if (active >= 0) settle(slides[active]);
    active = i;
    slides.forEach(function (s, k) { s.el.classList.toggle('on', k === i); });
    prev.setAttribute('aria-disabled', i === 0);
    nextB.setAttribute('aria-disabled', i === slides.length - 1);
    scramble(slides[i]);
    spin(slides[i]);
  }

  function goTo(i) {
    i = clamp(i, 0, slides.length - 1);
    var y = sec.getBoundingClientRect().top + window.scrollY + i * pitch;
    Q.scrollTo(y, { duration: 1.1 });
  }

  function layout() {
    iw = document.documentElement.clientWidth;
    fh = frame.offsetHeight;                 // svh sur petit écran : hauteur stable
    pitch = (Q.small ? 1 : 0.8) * iw;
    travel = pitch * (slides.length - 1);
    sec.style.height = Math.round(fh + travel) + 'px';
    slides.forEach(function (s) {
      // Valeurs de mise en page (non arrondies) : jamais la carte déjà tournée.
      var cs = getComputedStyle(s.card);
      s.cardC = parseFloat(cs.left) + parseFloat(cs.width) / 2;
    });
    lastP = -1;
  }

  Q.modules.push({
    name: 'gallery',
    init: function () {
      sec = document.getElementById('gallery');
      frame = sec.querySelector('.g-frame');
      line = sec.querySelector('.g-line i');
      prev = sec.querySelector('.g-prev');
      nextB = sec.querySelector('.g-next');
      slides = [].map.call(sec.querySelectorAll('.slide'), function (el) {
        return {
          el: el, card: el.querySelector('.s-card'), text: el.querySelector('.s-text'),
          title: { chars: prepTitle(el.querySelector('.s-title')), running: false },
          reels: prepDigits(el.querySelector('.s-val'))
        };
      });
      layout();

      prev.addEventListener('click', function () { goTo(active - 1); });
      nextB.addEventListener('click', function () { goTo(active + 1); });
      window.addEventListener('keydown', function (e) {
        if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
        if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
        if (!(top <= 1 && top + fh + travel >= fh - 1)) return;      // section épinglée
        e.preventDefault();
        goTo(active + (e.key === 'ArrowRight' ? 1 : -1));
      });
      // Au clavier, un lien d'une autre diapositive amène cette diapositive.
      slides.forEach(function (s, i) {
        s.el.addEventListener('focusin', function () {
          frame.scrollLeft = 0;
          if (i !== active || Math.abs(top + i * pitch) > 2) {
            if (Q.keyboard) goTo(i);
          }
        });
      });
    },
    resize: layout,
    read: function () {
      ih = window.innerHeight;
      top = sec.getBoundingClientRect().top;
      live = top < ih && top + fh + travel > 0;
    },
    write: function (now) {
      if (!live) return;
      var p = clamp(-top / travel);
      if (top < ih * 0.5) {
        var i = Math.round(p * (slides.length - 1));
        if (i !== active) setActive(i);
      }
      if (active >= 0) tickTitle(slides[active], now);
      if (p === lastP) return;
      lastP = p;

      var x = -p * travel, rest = (Q.small ? 0.5 : 0.63) * iw;
      for (var k = 0; k < slides.length; k++) {
        var s = slides[k], sx = k * pitch + x;
        s.el.style.transform = 'translate3d(' + sx.toFixed(2) + 'px,0,0)';
        s.text.style.opacity = clamp(1 - Math.abs(sx / pitch) * 1.1, 0.12, 1).toFixed(3);
        if (Q.reduced) { s.card.style.transform = ''; continue; }
        var d = (sx + s.cardC - rest) / iw;
        var rot = clamp(d < 0 ? d * 120 : d * 70, -62, 32);
        s.card.style.transformOrigin = d < 0 ? '100% 50%' : '0% 50%';
        s.card.style.transform = Math.abs(d * iw) < 1 ? 'none'
          : 'perspective(' + (0.9 * iw).toFixed(0) + 'px) rotateY(' + rot.toFixed(3) + 'deg)';
      }
      line.style.transform = 'scaleX(' + p.toFixed(4) + ')';
    }
  });
})();
