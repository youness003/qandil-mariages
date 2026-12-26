/* Hero : volets d'ouverture, scène pilotée par le défilement, copies A et B. */
(function () {
  'use strict';
  var Q = window.QANDIL, clamp = Q.clamp, smooth = Q.smooth;

  var T_END = 8.6, IMG_ASPECT = 21 / 9;
  var sec, frame, sketch, lit, canvas, elPaper, elDusk, elNight, elA, elB, ltA;

  /* État du défilement */
  var secH = 1, frameH = 1, vw = 1, vh = 1, live = true, top = 0;
  var heroP = 0, tTarget = 0, tShow = 0, lastNow = 0;
  var renderer = null, dirty = true, drawnT = -1;
  var introDone = false, revealOver = false, afterReveal = null, litReady = false;
  var warmed = false, onWarm = null;

  /* ═════════ 5.1 Volets ═════════ */
  function easeIO(x) { return 0.5 - 0.5 * Math.cos(Math.PI * x); }

  function initReveal() {
    var cv = document.getElementById('reveal');
    if (Q.reduced) { cv.remove(); introDone = revealOver = true; return; }
    var n = Q.small ? 5 : 10, lag = Q.small ? 90 : 52, DUR = 280;
    var total = (n - 1) * lag + DUR;
    var w = cv.width = frame.clientWidth, h = cv.height = frame.clientHeight;
    var g = cv.getContext('2d');
    var color = getComputedStyle(document.documentElement).getPropertyValue('--cover').trim();

    function draw(t) {
      g.clearRect(0, 0, w, h);
      g.fillStyle = color;
      for (var c = 0; c < n; c++) {
        var y = Math.round(easeIO(clamp((t - c * lag) / DUR)) * h);
        var x0 = Math.round(c * w / n), x1 = Math.round((c + 1) * w / n);
        if (y < h) g.fillRect(x0, y, x1 - x0, h - y);
      }
    }
    draw(0);
    cv.classList.add('drawn');

    var started = false;
    function start() {
      if (started) return;
      started = true;
      var t0 = performance.now();
      setTimeout(function () { introDone = true; }, Math.max(0, total - 250));
      (function tick(now) {
        var t = Math.max(0, now - t0);
        draw(t);
        if (t < total) requestAnimationFrame(tick);
        else setTimeout(function () { cv.remove(); revealOver = true; }, 100);
      })(t0);
    }
    function onFirst() {
      setTimeout(function () { if (warmed) start(); else onWarm = start; }, 150);
    }
    if (sketch.complete && sketch.naturalWidth) onFirst();
    else sketch.addEventListener('load', onFirst, { once: true });
    setTimeout(start, 2500);
  }

  /* ═════════ Caméra, commune à tous les modes ═════════ */
  function camera(t, W, H, aspect) {
    var g = smooth(clamp((t - 6) / 2));
    var zoom = 1 + (Q.small ? 0.15 : 0.3) * g;
    var at = Q.small ? 0.5 : 0.66 + (0.36 - 0.66) * g;
    var h = Math.max(H, W / aspect) * zoom, w = h * aspect;
    var x = clamp(at * W - 0.5 * w, W - w, 0);     // jamais de bord visible
    var y = clamp((H - h) * 0.5, H - h, 0);
    return { x: x, y: y, w: w, h: h };
  }

  /* ═════════ 5.3 Mode images fixes : WebGL ═════════ */
  var VERT = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
  var FRAG = [
    'precision highp float;',
    'uniform sampler2D uS,uL;uniform vec2 uRes;uniform vec4 uCam;uniform float uB,uG;',
    'float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}',
    'float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);',
    ' return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),f.x),f.y);}',
    'float fbm(vec2 p){float s=0.,a=.4540;for(int i=0;i<6;i++){s+=a*vn(p);p=p*2.07+17.1;a*=.56;}return s;}',
    'void main(){',
    ' vec2 px=vec2(gl_FragCoord.x,uRes.y-gl_FragCoord.y);',
    ' vec2 uv=(px-uCam.xy)/uCam.zw;',                 // origine en haut à gauche
    ' vec3 lit=texture2D(uL,uv).rgb;',

    // Allumage : exposition retenue à 45 %, hautes lumières encore plus basses,
    // puis réveil par zones selon un bruit basse fréquence.
    ' float lum=dot(lit,vec3(.299,.587,.114));',
    ' float hl=smoothstep(.30,.78,lum)*smoothstep(-.02,.16,lit.r-lit.b);',
    ' float zone=smoothstep(.18,.82,vn(uv*vec2(14.,6.)+3.7));',
    ' float on=smoothstep(zone*.55,zone*.55+.45,uG);',
    ' float expo=mix(.45,1.,mix(uG,on,.5));',
    ' float hold=1.+2.4*max(0.,lum-.22)*(1.-on);',      // compression monotone : pas de solarisation
    ' float flare=1.+.30*4.*on*(1.-on)*hl;',
    ' vec3 night=lit*expo/hold*flare*mix(vec3(.88,1.,.96),vec3(1.),on);',
    ' if(uG>=1.)night=lit;',

    // Habillage : un front de lavis monte du sol.
    ' vec3 c=night;',
    ' if(uB<1.){',
    '  vec3 sk=texture2D(uS,uv).rgb;',
    '  float edge=(1.-uv.y)*.7+fbm(uv*6.)*.3;',
    '  float m=smoothstep(edge-.08,edge+.08,uB*1.16-.08);',
    '  vec3 wash=sk*mix(vec3(.60,.72,.65),vec3(.34,.44,.39),m);',  // encre qui boit le papier
    '  c=mix(mix(sk,wash,smoothstep(0.,.45,m)),night,smoothstep(.2,1.,m));',
    ' }',
    ' gl_FragColor=vec4(c,1.);',
    '}'
  ].join('\n');

  function glRenderer() {
    var gl = canvas.getContext('webgl', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance' });
    if (!gl) return null;
    var U, texS, texL, haveL = false, haveS = false, lost = false;

    function shader(type, src) {
      var s = gl.createShader(type);
      gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) || 'shader');
      return s;
    }
    function texture(unit) {
      var t = gl.createTexture();
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, 1, 1, 0, gl.RGB, gl.UNSIGNED_BYTE, new Uint8Array(unit ? [22, 38, 31] : [238, 240, 230]));
      return t;
    }
    function upload(unit, tex, im) {
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, im);
      dirty = true;
    }
    function setup() {
      var pr = gl.createProgram();
      gl.attachShader(pr, shader(gl.VERTEX_SHADER, VERT));
      gl.attachShader(pr, shader(gl.FRAGMENT_SHADER, FRAG));
      gl.linkProgram(pr);
      if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error('link');
      gl.useProgram(pr);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      var loc = gl.getAttribLocation(pr, 'p');
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
      U = {};
      ['uS', 'uL', 'uRes', 'uCam', 'uB', 'uG'].forEach(function (n) { U[n] = gl.getUniformLocation(pr, n); });
      gl.uniform1i(U.uS, 0); gl.uniform1i(U.uL, 1);
      texS = texture(0); texL = texture(1);
      if (haveS) upload(0, texS, sketch);
      if (haveL) upload(1, texL, lit);
    }
    try { setup(); } catch (e) { console.warn('[Qandil] WebGL indisponible, fondu CSS', e); return null; }

    whenReady(sketch, function (ok) { haveS = ok; if (ok && !lost) upload(0, texS, sketch); });
    // Envoyer cette grande texture au GPU peut bloquer une image ou deux :
    // on attend que les volets soient passés, l'image étant déjà décodée.
    whenReady(lit, function (ok) {
      if (!ok) { litReady = true; return; }
      var go = function () {
        afterReveal = function () { haveL = true; if (!lost) upload(1, texL, lit); litReady = true; };
      };
      if (lit.decode) lit.decode().then(go, go); else go();
    });
    canvas.addEventListener('webglcontextlost', function (e) { e.preventDefault(); lost = true; frame.classList.remove('gl'); });
    canvas.addEventListener('webglcontextrestored', function () { lost = false; setup(); frame.classList.add('gl'); dirty = true; });
    frame.classList.add('gl');

    return {
      resize: function () {
        var dpr = Math.min(window.devicePixelRatio || 1, 1.5);
        canvas.width = Math.round(vw * dpr); canvas.height = Math.round(vh * dpr);
        gl.viewport(0, 0, canvas.width, canvas.height);
        dirty = true;
      },
      draw: function (t) {
        if (lost) { cssDraw(t); return; }
        var W = canvas.width, H = canvas.height, c = camera(t, W, H, IMG_ASPECT);
        gl.uniform2f(U.uRes, W, H);
        gl.uniform4f(U.uCam, c.x, c.y, c.w, c.h);
        gl.uniform1f(U.uB, clamp(t / 4.6));
        gl.uniform1f(U.uG, smooth(clamp((t - 3.2) / 2.8)));
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      }
    };
  }

  /* Repli sans WebGL : fondu entre les deux <img>. */
  function cssDraw(t) {
    var c = camera(t, vw, vh, IMG_ASPECT);
    var tr = 'translate3d(' + c.x.toFixed(2) + 'px,' + c.y.toFixed(2) + 'px,0) scale(' + (c.w / vw).toFixed(5) + ',' + (c.h / vh).toFixed(5) + ')';
    [sketch, lit].forEach(function (im) {
      im.style.objectFit = 'fill'; im.style.transformOrigin = '0 0'; im.style.transform = tr;
    });
    lit.style.opacity = clamp(t / 4.6).toFixed(3);
    lit.style.filter = 'brightness(' + (0.45 + 0.55 * smooth(clamp((t - 3.2) / 2.8))).toFixed(3) + ')';
  }
  function cssRenderer() { whenReady(lit, function () { litReady = true; }); return { resize: function () { dirty = true; }, draw: cssDraw }; }

  function whenReady(im, cb) {
    if (im.complete) { cb(!!im.naturalWidth); return; }
    im.addEventListener('load', function () { cb(true); }, { once: true });
    im.addEventListener('error', function () { cb(false); }, { once: true });
  }

  /* ═════════ 5.4 Mode clip : hero.mp4 image par image ═════════ */
  function workerMain() {
    /* global importScripts, MP4Box, DataStream, VideoDecoder, EncodedVideoChunk, OffscreenCanvas */
    self.onmessage = function (e) {
      var o = e.data, MAX_OUT = 16;
      importScripts(o.lib);
      var file = MP4Box.createFile(), queue = [], fed = 0, done = 0, idx = 0, flushed = false;
      var cv = new OffscreenCanvas(o.w, o.h), g = cv.getContext('2d'), chain = Promise.resolve();
      var fail = function (m) { self.postMessage({ type: 'error', message: String(m && m.message || m) }); };

      var dec = new VideoDecoder({
        output: function (f) {
          chain = chain.then(function () {
            g.drawImage(f, 0, 0, o.w, o.h);
            f.close();
            return cv.convertToBlob({ type: 'image/jpeg', quality: 0.86 });
          }).then(function (b) {
            self.postMessage({ type: 'frame', i: idx++, blob: b });
            done++; pump();
          }).catch(fail);
        },
        error: fail
      });
      function pump() {
        while (queue.length && fed - done <= MAX_OUT) {
          var s = queue.shift();
          dec.decode(new EncodedVideoChunk({
            type: s.is_sync ? 'key' : 'delta',
            timestamp: 1e6 * s.cts / s.timescale, duration: 1e6 * s.duration / s.timescale, data: s.data
          }));
          fed++;
        }
        if (!queue.length && !flushed) {
          flushed = true;
          dec.flush().then(function () { return chain; }).then(function () { self.postMessage({ type: 'end', n: idx }); }).catch(fail);
        }
      }
      file.onError = fail;
      file.onReady = function (info) {
        var tr = info.videoTracks[0];
        if (!tr) { fail('aucune piste vidéo'); return; }
        var entry = file.getTrackById(tr.id).mdia.minf.stbl.stsd.entries[0];
        var box = entry.avcC || entry.hvcC || entry.vpcC || entry.av1C, desc;
        if (box) {
          var ds = new DataStream(undefined, 0, DataStream.BIG_ENDIAN);
          box.write(ds);
          desc = new Uint8Array(ds.buffer, 8);
        }
        dec.configure({ codec: tr.codec, codedWidth: tr.video.width, codedHeight: tr.video.height, description: desc });
        self.postMessage({ type: 'info', n: tr.nb_samples, aspect: tr.video.width / tr.video.height });
        file.onSamples = function (id, user, samples) {
          for (var k = 0; k < samples.length; k++) queue.push(samples[k]);
          if (queue.length >= tr.nb_samples) pump();
        };
        file.setExtractionOptions(tr.id, null, { nbSamples: 1e6 });
        file.start();
      };
      fetch(o.src).then(function (r) {
        if (!r.ok) throw new Error('HTTP ' + r.status);
        return r.arrayBuffer();
      }).then(function (buf) {
        buf.fileStart = 0;
        file.appendBuffer(buf);
        file.flush();
      }).catch(fail);
    };
  }

  function clipRenderer(onFail) {
    var CAP = Q.small ? 48 : 96, INFLIGHT = 6;
    var g = canvas.getContext('2d', { alpha: false });
    var blobs = [], total = 0, aspect = 16 / 9, cache = new Map(), pending = new Set(), shown = [-1, -1];
    var abs = function (p) { return new URL(p, document.baseURI).href; };
    var url = URL.createObjectURL(new Blob(['(' + workerMain + ')()'], { type: 'text/javascript' }));
    var w = new Worker(url), dead = false;

    w.onmessage = function (e) {
      var m = e.data;
      if (m.type === 'info') { total = m.n; aspect = m.aspect; }
      else if (m.type === 'frame') { blobs[m.i] = m.blob; dirty = true; }
      else if (m.type === 'end') { total = m.n; w.terminate(); URL.revokeObjectURL(url); dirty = true; }
      else if (m.type === 'error') { bail(m.message); }
    };
    w.onerror = function (e) { bail(e.message); };
    function bail(msg) {
      if (dead) return;
      dead = true; w.terminate();
      cache.forEach(function (b) { b.close(); });
      console.warn('[Qandil] mode clip abandonné, retour aux images fixes :', msg);
      onFail();
    }
    w.postMessage({ lib: abs('vendor/mp4box.all.min.js'), src: abs(Q.HERO_CLIP), w: Q.small ? 1280 : 1600, h: Q.small ? 720 : 900 });

    function get(i) {
      var b = cache.get(i);
      if (b) { cache.delete(i); cache.set(i, b); }     // le plus récent en fin de Map
      return b;
    }
    function evict() {
      var it = cache.keys(), k;
      while (cache.size > CAP && !(k = it.next()).done) {
        if (k.value === shown[0] || k.value === shown[1]) continue;   // jamais l'image à l'écran
        cache.get(k.value).close();
        cache.delete(k.value);
      }
    }
    function load(i) {
      if (i < 0 || i >= blobs.length || !blobs[i] || cache.has(i) || pending.has(i) || pending.size >= INFLIGHT) return;
      pending.add(i);
      createImageBitmap(blobs[i]).then(function (b) {
        pending.delete(i);
        if (dead) { b.close(); return; }
        cache.set(i, b); evict(); dirty = true;
      }, function () { pending.delete(i); });
    }
    // Le clip va du croquis (t = 0) à la scène éclairée (t = 6) ; la caméra prend la suite.
    function pos(t) { return clamp(t / 6) * Math.max(0, (total || 1) - 1); }

    litReady = true;                                   // ce mode n'attend pas hero-lit
    frame.classList.add('gl');
    return {
      resize: function () {
        var dpr = Math.min(window.devicePixelRatio || 1, 1.5);
        canvas.width = Math.round(vw * dpr); canvas.height = Math.round(vh * dpr);
        dirty = true;
      },
      draw: function (t) {
        var f = Math.min(pos(t), Math.max(0, blobs.length - 1)), i = Math.floor(f), k = f - i;
        load(i); load(i + 1);
        var goal = Math.floor(pos(tTarget)), dir = goal >= i ? 1 : -1;
        for (var n = 1; n <= INFLIGHT * 2; n++) load(i + dir * n);

        var a = get(i), b = k > 0.001 ? get(i + 1) : null;
        if (!a) {                                        // pas encore décodée : la plus proche disponible
          var best = Infinity, key = -1;
          cache.forEach(function (_, q) { if (Math.abs(q - f) < best) { best = Math.abs(q - f); key = q; } });
          if (key < 0) {
            if (sketch.complete && sketch.naturalWidth) paint(sketch, t, 1, IMG_ASPECT);
            return;
          }
          a = get(key); b = null; i = key;
        }
        shown = [i, b ? i + 1 : -1];
        paint(a, t, 1, aspect);
        if (b) paint(b, t, k, aspect);
        g.globalAlpha = 1;
      }
    };
    function paint(src, t, alpha, asp) {
      var c = camera(t, canvas.width, canvas.height, asp);
      g.globalAlpha = alpha;
      g.drawImage(src, c.x, c.y, c.w, c.h);
    }
  }

  function startRenderer() {
    if (Q.HERO_MODE === 'clip' && 'VideoDecoder' in window && 'OffscreenCanvas' in window) {
      renderer = clipRenderer(function () {
        // Un canvas garde son premier contexte : on en remet un neuf pour WebGL.
        var fresh = canvas.cloneNode(false);
        canvas.replaceWith(fresh); canvas = fresh;
        frame.classList.remove('gl');
        renderer = glRenderer() || cssRenderer();
        renderer.resize();
      });
    } else {
      renderer = glRenderer() || cssRenderer();
    }
  }

  /* ═════════ 5.5 Copies ═════════ */
  function splitHeadline(h) {
    h.setAttribute('aria-label', h.textContent.replace(/\s+/g, ' ').trim());
    [].forEach.call(h.querySelectorAll('.ln'), function (ln) {
      var words = ln.textContent.split(' ');
      ln.textContent = '';
      ln.setAttribute('aria-hidden', 'true');
      words.forEach(function (w, k) {
        if (k) ln.appendChild(document.createTextNode(' '));
        var wd = document.createElement('span');
        wd.className = 'wd';
        Array.from(w).forEach(function (c) {
          var s = document.createElement('span');
          s.className = c === '—' ? 'ch em' : 'ch'; s.textContent = c;
          wd.appendChild(s);
        });
        ln.appendChild(wd);
      });
    });
  }

  /* Le GPU compile un shader par rayon de flou, au premier usage (50 à 150 ms).
     On les joue tous une fois sous les volets fermés, pour que l'ouverture reste
     fluide. will-change est indispensable : les lettres animées passent par des
     calques du compositeur, qui ont leurs propres shaders. */
  function warmBlur() {
    var FRAMES = 12, MAX = 8;                          // 8 px : le flou de départ des lettres
    var w = elA.cloneNode(true), n = 0;
    w.removeAttribute('id');
    w.setAttribute('aria-hidden', 'true');
    w.classList.add('warm');
    elA.after(w);
    var ch = [].slice.call(w.querySelectorAll('.ch')), total = ch.length * FRAMES;
    // On compte des images réellement affichées : un minuteur peut expirer trop tôt.
    (function wait() {
      if (n < FRAMES) {
        ch.forEach(function (c, i) {
          c.style.cssText = 'transition:none;will-change:filter,opacity;opacity:.5;filter:blur(' + (MAX * (i * FRAMES + n + 1) / total).toFixed(3) + 'px)';
        });
        n++;
        requestAnimationFrame(wait);
        return;
      }
      w.remove(); warmed = true;
      if (onWarm) onWarm();
    })();
  }

  /* Une copie = un ou plusieurs calques identiques joués ensemble. */
  function makeCopy(roots) {
    var steps = [], timers = [], on = false;
    roots.forEach(function (root) {
      [].forEach.call(root.querySelectorAll('.ln'), function (ln, l) {
        [].forEach.call(ln.querySelectorAll('.ch'), function (c, i) { steps.push([c, l * 30 + i * 8]); });
      });
      var fus = root.querySelectorAll('.copy-p, .copy-act > *');
      [].forEach.call(fus, function (el, k) { el.classList.add('fu'); steps.push([el, 120 + k * 120]); });
    });
    var last = steps.reduce(function (m, s) { return Math.max(m, s[1]); }, 0);
    function clear() { timers.forEach(clearTimeout); timers.length = 0; }
    function run(add, reverse) {
      clear();
      // Regroupé par échéance : un minuteur par instant, pas un par lettre.
      var by = {};
      steps.forEach(function (s) {
        var at = reverse ? (last - s[1]) * 0.5 : s[1];
        (by[at] = by[at] || []).push(s[0]);
      });
      Object.keys(by).forEach(function (at) {
        timers.push(setTimeout(function () {
          by[at].forEach(function (el) { el.classList.toggle('in', add); });
        }, +at));
      });
    }
    return {
      get on() { return on; },
      play: function () { if (on) return; on = true; run(true, false); },
      reverse: function () { if (!on) return; on = false; run(false, true); },
      reset: function () { if (!on) return; on = false; clear(); steps.forEach(function (s) { s[0].classList.remove('in'); }); }
    };
  }

  var A, B, lastA = -1, lastFront = -1, lastPaper = -1, lastDusk = -1, nightBg = null;

  function writeCopy() {
    /* Copie A */
    if (introDone && heroP < 0.44) A.play();
    if (heroP > 0.56) A.reset();
    var a = 1 - clamp((heroP - 0.47) / 0.09);
    if (a !== lastA) {
      lastA = a;
      [elA, ltA].forEach(function (el) {
        el.style.opacity = a.toFixed(3);
        el.style.filter = a < 1 ? 'blur(' + ((1 - a) * 6).toFixed(2) + 'px)' : '';
        el.style.visibility = a > 0 ? '' : 'hidden';
      });
    }
    /* Encre sur papier, puis clair sur nuit : la bascule suit le front du lavis,
       de bas en haut, pour que le texte reste lisible à chaque instant. */
    var front = Q.small ? clamp((tShow - 1.75) / 0.55) : clamp((tShow - 1.55) / 0.8);
    if (front !== lastFront) {
      lastFront = front;
      var cut = (front * 116 - 8);                       // déborde un peu des deux côtés
      elA.style.clipPath = front > 0 ? 'inset(-20% -20% ' + cut.toFixed(2) + '% -20%)' : '';
      ltA.style.clipPath = 'inset(' + (100 - cut).toFixed(2) + '% -20% -20% -20%)';
      ltA.style.visibility = front > 0 && a > 0 ? '' : 'hidden';
    }
    if (front <= 0) ltA.style.visibility = 'hidden';

    /* Copie B */
    var wantB = heroP > 0.58;
    if (wantB) B.play(); else B.reverse();
    elB.classList.toggle('on', wantB);
    elNight.classList.toggle('on', wantB);
    elB.style.opacity = clamp((heroP - 0.5) / 0.06).toFixed(3);   // jamais en même temps que A

    /* Voiles */
    var paper = 1 - clamp((tShow - 1.2) / 2);
    if (paper !== lastPaper) { lastPaper = paper; elPaper.style.opacity = paper.toFixed(3); }
    var dusk = smooth(clamp((tShow - 1.8) / 1)) * a;
    if (dusk !== lastDusk) { lastDusk = dusk; elDusk.style.opacity = dusk.toFixed(3); }

    /* Barre d'adresse mobile repliée : le fond sous le cadre suit la scène. */
    var bg = tShow < 1.9 ? 'var(--paper)' : 'var(--night)';
    if (bg !== nightBg) { nightBg = bg; sec.style.backgroundColor = Q.small ? bg : ''; }
  }

  /* ═════════ Module ═════════ */
  function measure() {
    secH = sec.offsetHeight; frameH = frame.offsetHeight;
    var w = frame.clientWidth, h = frame.clientHeight;
    if (w !== vw || h !== vh) { vw = w; vh = h; if (renderer) renderer.resize(); }
    nightBg = null; lastFront = -1;
  }

  Q.modules.push({
    name: 'hero',
    init: function () {
      sec = document.getElementById('hero');
      frame = sec.querySelector('.hero-frame');
      sketch = document.getElementById('heroSketch');
      lit = document.getElementById('heroLit');
      canvas = document.getElementById('heroCanvas');
      elPaper = sec.querySelector('.hero-paper');
      elDusk = sec.querySelector('.hero-dusk');
      elNight = sec.querySelector('.hero-night');
      elA = document.getElementById('copyA');
      elB = document.getElementById('copyB');

      vw = frame.clientWidth; vh = frame.clientHeight;
      initReveal();

      [].forEach.call(sec.querySelectorAll('[data-split]'), splitHeadline);
      if (!Q.reduced) warmBlur();
      ltA = elA.cloneNode(true);
      ltA.removeAttribute('id');
      ltA.classList.add('lt');
      ltA.setAttribute('aria-hidden', 'true');
      var h1 = ltA.querySelector('h1'), dv = document.createElement('div');
      dv.className = 'copy-h'; dv.innerHTML = h1.innerHTML;    // un seul h1 dans la page
      h1.replaceWith(dv);
      elA.after(ltA);
      A = makeCopy([elA, ltA]);
      B = makeCopy([elB]);

      // Au clavier, atteindre un bouton de la copie B amène la scène finale.
      elB.addEventListener('focusin', function () {
        if (heroP <= 0.58) Q.scrollTo(sec.offsetTop + (secH - frameH) * 0.82 * 0.8, { duration: 1.1 });
      });

      startRenderer();
      measure();
      renderer.resize();
    },
    resize: measure,
    read: function () {
      var r = sec.getBoundingClientRect();
      top = r.top;
      live = r.bottom > 0 && r.top < window.innerHeight;
    },
    write: function (now) {
      if (afterReveal && revealOver) { afterReveal(); afterReveal = null; }
      var dt = clamp((now - lastNow) / 1000, 0, 0.05);
      lastNow = now;
      // Sur ordinateur, frameH = innerHeight ; sur mobile, le cadre fait 100svh.
      heroP = clamp(clamp(-top / (secH - frameH)) / 0.82);
      if (!live && heroP === (tShow >= T_END ? 1 : 0)) return;

      tTarget = heroP < 0.42 ? 6 * heroP / 0.42 : 6 + 2.6 * (heroP - 0.42) / 0.58;
      if (!litReady) tTarget = 0;
      if (!live) tShow = tTarget;                       // hors écran : inutile d'animer
      var gap = tTarget - tShow;
      if (Math.abs(gap) < 0.002) tShow = tTarget;
      else tShow += clamp(gap * (1 - Math.exp(-9 * dt)), -4 * dt, 4 * dt);

      writeCopy();
      if (tShow !== drawnT || dirty) {
        dirty = false; drawnT = tShow;
        renderer.draw(tShow);
      }
    }
  });

  Q.hero = { state: function () { return { heroP: heroP, tShow: tShow, tTarget: tTarget, intro: introDone, mode: Q.HERO_MODE }; } };
})();
