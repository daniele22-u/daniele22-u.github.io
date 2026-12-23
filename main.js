/* =========================================================
   Daniele Uras — portfolio · interazioni
   ========================================================= */
(() => {
  const root = document.documentElement;
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const DPR = Math.min(window.devicePixelRatio || 1, 2);

  // colori letti dai token CSS, aggiornati quando cambia il tema
  const colors = {};
  function readColors() {
    const cs = getComputedStyle(root);
    for (const k of ['fg', 'fg-dim', 'line', 'line-soft', 'rec', 'accent', 'cold', 'trace', 'bg', 'bg-2']) {
      colors[k] = cs.getPropertyValue('--' + k).trim();
    }
  }
  readColors();
  const themeListeners = [];

  /* ---------- tema ---------- */
  document.querySelector('.theme-toggle')?.addEventListener('click', () => {
    const isLight = getComputedStyle(root).colorScheme === 'light';
    const next = isLight ? 'dark' : 'light';
    root.dataset.theme = next;
    try { localStorage.setItem('theme', next); } catch (e) {}
    readColors();
    themeListeners.forEach(fn => fn());
  });

  /* ---------- utilità canvas ---------- */
  function fitCanvas(cv) {
    const r = cv.getBoundingClientRect();
    cv.width = Math.max(1, Math.round(r.width * DPR));
    cv.height = Math.max(1, Math.round(r.height * DPR));
    const ctx = cv.getContext('2d');
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    return { ctx, w: r.width, h: r.height };
  }

  // anima solo quando il canvas è visibile
  function animateWhenVisible(el, frame) {
    let visible = false, raf = 0;
    const loop = (t) => { frame(t / 1000); if (visible) raf = requestAnimationFrame(loop); };
    if (reduceMotion) { frame(3.0); return () => frame(3.0); }
    new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      cancelAnimationFrame(raf);
      if (visible) raf = requestAnimationFrame(loop);
    }).observe(el);
    return () => { if (!visible) frame(performance.now() / 1000); };
  }

  // pseudo-random deterministico
  function rng(seed) {
    return () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
  }

  // segnale tipo EEG: somma di sinusoidi (delta→beta) + burst alpha modulati
  function makeChannel(seed) {
    const r = rng(seed * 9973 + 7);
    const comps = [];
    const bands = [[0.8, 1.0], [2.5, 0.6], [5.5, 0.45], [9 + r() * 2, 0.0], [14, 0.25], [19, 0.18], [27, 0.12], [38, 0.08]];
    for (const [f, a] of bands) comps.push({ f: f * (0.9 + r() * 0.2), a: a * (0.6 + r() * 0.8), p: r() * Math.PI * 2 });
    const alphaF = bands[3][0], alphaP = r() * 6.28, envF = 0.15 + r() * 0.2, envP = r() * 6.28;
    return (t) => {
      let v = 0;
      for (const c of comps) v += c.a * Math.sin(6.2832 * c.f * t + c.p);
      const env = Math.max(0, Math.sin(6.2832 * envF * t + envP));
      v += 1.1 * env * env * Math.sin(6.2832 * alphaF * t + alphaP);
      return v;
    };
  }

  /* ---------- HERO: media dei trial ----------
     Ogni canale = risposta evocata + rumore/√n. Scorrendo, n sale da 1 a 128: il rumore
     si abbassa, i canali convergono e resta la risposta pulita (N1, P2, P3).
     Il progresso (0–1) arriva da assets/js/home.js con window.heroProgress(p). */
  const eeg = document.getElementById('eeg');
  if (eeg) {
    const LABELS = ['Fp1', 'F3', 'C3', 'Pz', 'C4', 'F4', 'O2'];
    const sigs = LABELS.map((_, i) => makeChannel(i + 1));
    const trials = document.getElementById('trials');
    const bell = (x, mu, s) => Math.exp(-((x - mu) * (x - mu)) / (2 * s * s));
    const evoked = (s) => -0.75 * bell(s, 0.1, 0.018) + 0.6 * bell(s, 0.19, 0.026) - 0.28 * bell(s, 0.255, 0.02) + 1.25 * bell(s, 0.36, 0.055);
    const PEAKS = [['N1', 0.1], ['P2', 0.19], ['P3', 0.36]];
    const smooth = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
    let S = fitCanvas(eeg), p = reduceMotion ? 1 : 0;
    const mouse = { x: -1e4, y: -1e4, tx: -1e4, ty: -1e4 };
    eeg.parentElement.addEventListener('pointermove', (e) => {
      const r = eeg.getBoundingClientRect();
      mouse.tx = e.clientX - r.left; mouse.ty = e.clientY - r.top;
    });
    eeg.parentElement.addEventListener('pointerleave', () => { mouse.tx = -1e4; mouse.ty = -1e4; });

    const draw = (t) => {
      const { ctx, w, h } = S;
      ctx.clearRect(0, 0, w, h);
      mouse.x += (mouse.tx - mouse.x) * 0.12;
      mouse.y += (mouse.ty - mouse.y) * 0.12;
      const small = w < 600;
      const n = small ? 5 : LABELS.length;
      const count = Math.round(Math.pow(2, 7 * smooth(0, 0.7, p)));
      const noise = 1 / Math.sqrt(count);
      const merge = smooth(0.35, 0.9, p);
      const top = small ? 36 : 44, gap = (h - top * 2) / (n - 1), mid = h * 0.56;
      const left = small ? 44 : 72, step = small ? 3 : 2;
      const pxPerSec = (w - left) / (small ? 2.5 : 5);     // rumore: secondi che scorrono
      const X = (s) => left + (s + 0.2) * (w - left);      // epoca: da -0,2 a 0,8 s
      const amp = gap * 0.19;
      const evokedAmp = amp * 0.9 + (h * 0.26 - amp * 0.9) * merge;

      // stimolo a t = 0 e scala dei tempi, visibili quando la media prende forma
      ctx.font = '12px "JetBrains Mono", monospace';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 1;
      if (merge > 0) {
        ctx.globalAlpha = merge;
        ctx.strokeStyle = colors.line;
        ctx.beginPath(); ctx.moveTo(X(0), top); ctx.lineTo(X(0), h - 24); ctx.stroke();
        ctx.fillStyle = colors['fg-dim'];
        ctx.textAlign = 'center';
        for (const ms of small ? [0, 300, 600] : [0, 200, 400, 600]) ctx.fillText(ms + ' ms', X(ms / 1000), h - 10);
      }
      ctx.textAlign = 'left';
      for (let c = 0; c < n; c++) {
        const y0 = (top + c * gap) * (1 - merge) + mid * merge;
        const lead = c === (n - 1) >> 1;
        ctx.globalAlpha = 1 - merge;
        ctx.fillStyle = colors['fg-dim'];
        ctx.fillText(LABELS[c], small ? 12 : 24, y0);
        ctx.beginPath();
        for (let x = left; x <= w; x += step) {
          const dx = x - mouse.x, dy = y0 - mouse.y;
          // il cursore agisce come uno stimolo: aumenta l'ampiezza localmente
          const g = 1 + 2.4 * Math.exp(-(dx * dx) / 9000 - (dy * dy) / 2600);
          const y = y0 + sigs[c](t - (w - x) / pxPerSec) * amp * g * noise - evoked((x - left) / (w - left) - 0.2) * evokedAmp;
          if (x === left) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }
        ctx.globalAlpha = lead ? 1 : 1 - merge * 0.75;
        ctx.strokeStyle = colors.trace;
        ctx.lineWidth = 1;
        ctx.stroke();
        if (lead && merge > 0) { ctx.globalAlpha = merge; ctx.strokeStyle = colors.accent; ctx.lineWidth = 1 + merge * 1.5; ctx.stroke(); }
      }
      const tag = smooth(0.82, 1, p);
      if (tag > 0) {
        ctx.globalAlpha = tag;
        ctx.fillStyle = colors.fg;
        ctx.textAlign = 'center';
        for (const [name, s] of PEAKS) { const v = evoked(s); ctx.fillText(name, X(s), mid - v * evokedAmp + (v > 0 ? -20 : 20)); }
        ctx.textAlign = 'left';
      }
      ctx.globalAlpha = 1;
      if (trials) trials.textContent = count;
    };
    const redraw = animateWhenVisible(eeg, draw);
    window.heroProgress = (v) => { p = v; };
    window.addEventListener('resize', () => { S = fitCanvas(eeg); redraw(); });
    themeListeners.push(redraw);
  }

  /* ---------- PATH: timeline con traccia e marker ---------- */
  const tl = document.querySelector('.tl');
  if (tl) {
    const T0 = 2021.5, T1 = 2027.0;
    const ym = (s) => { const [y, m] = s.split('-').map(Number); return y + (m - 1) / 12; };
    const X = (t) => (t - T0) / (T1 - T0);
    const items = [...document.querySelectorAll('.tl-data li')];
    const plot = tl.querySelector('.tl-plot');
    const markersBox = tl.querySelector('.tl-markers');
    const detail = document.querySelector('.tl-detail');
    let selected = items.findIndex(li => li.dataset.marker === '06');
    if (selected < 0) selected = 0;

    // asse: un tick per anno
    const axis = tl.querySelector('.tl-axis');
    for (let y = 2022; y <= 2026; y++) {
      const s = document.createElement('span');
      s.textContent = y;
      s.style.left = (X(y) * 100) + '%';
      axis.appendChild(s);
    }

    // corsie: una barra per esperienza, impilate se si sovrappongono
    const tracks = {};
    tl.querySelectorAll('.lane').forEach(l => {
      const tr = document.createElement('div');
      tr.className = 'lane-track';
      l.appendChild(tr);
      tracks[l.dataset.lane] = { el: tr, rows: [] };
    });
    const bands = [], marks = [];
    items.forEach((li, i) => {
      const t0 = ym(li.dataset.start), t1 = ym(li.dataset.end) + 1 / 12;
      const lane = tracks[li.dataset.lane];
      if (lane) {
        let row = lane.rows.findIndex(end => end <= t0);
        if (row < 0) { row = lane.rows.length; lane.rows.push(t1); } else lane.rows[row] = t1;
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'tl-bar';
        b.style.setProperty('--x', X(t0));
        b.style.setProperty('--w', X(t1) - X(t0));
        b.style.setProperty('--row', row);
        b.dataset.i = i;
        b.setAttribute('aria-label', li.querySelector('h3').textContent);
        lane.el.appendChild(b);
        bands[i] = b;
      }
      if (li.dataset.marker) {
        const m = document.createElement('button');
        m.type = 'button';
        m.className = 'mk';
        m.style.setProperty('--x', X(t0));
        m.dataset.i = i;
        m.dataset.t = t0;
        m.setAttribute('aria-label', li.dataset.marker + ' — ' + li.querySelector('h3').textContent);
        m.innerHTML = `<span class="mk-n">${li.dataset.marker}</span>`;
        markersBox.appendChild(m);
        marks[i] = m;
      }
    });
    Object.values(tracks).forEach(l => l.el.style.setProperty('--rows', Math.max(1, l.rows.length)));

    // marker vicini: il secondo scende di una riga
    const now = document.createElement('div');
    now.className = 'tl-now';
    const d = new Date();
    now.style.setProperty('--x', Math.min(1, X(d.getFullYear() + (d.getMonth() + d.getDate() / 31) / 12)));
    now.innerHTML = '<span data-now></span>';
    tl.appendChild(now);

    const layoutMarkers = () => {
      const w = plot.clientWidth;
      let lastX = -1e9, lastRow2 = false;
      marks.filter(Boolean).forEach(m => {
        const x = parseFloat(m.style.getPropertyValue('--x')) * w;
        const row2 = (x - lastX < 36) && !lastRow2;
        m.classList.toggle('row2', row2);
        lastX = x; lastRow2 = row2;
      });
    };

    const renderDetail = () => {
      const li = items[selected];
      const n = li.dataset.marker || '··';
      detail.innerHTML = `<div class="d-n">${n}</div><div>${li.innerHTML}</div>`;
      bands.forEach((b, i) => b && b.classList.toggle('on', i === selected));
      marks.forEach((m, i) => m && m.classList.toggle('on', i === selected));
    };
    const select = (i) => { if (i === selected) return; selected = i; renderDetail(); if (laidOut) drawTrace(); };
    tl.addEventListener('click', (e) => {
      const el = e.target.closest('.tl-bar, .mk');
      if (el) select(+el.dataset.i);
    });
    if (window.matchMedia('(hover: hover)').matches) {
      tl.addEventListener('mouseover', (e) => {
        const el = e.target.closest('.tl-bar, .mk');
        if (el) select(+el.dataset.i);
      });
    }
    window.addEventListener('langchange', () => {
      renderDetail();
      items.forEach((li, i) => {
        const t = li.querySelector('h3').textContent;
        if (bands[i]) bands[i].setAttribute('aria-label', t);
        if (marks[i]) marks[i].setAttribute('aria-label', li.dataset.marker + ' — ' + t);
      });
    });

    // traccia: EEG di fondo + risposta evocata su ogni marker
    const cv = tl.querySelector('.tl-trace');
    const sig = makeChannel(77);
    const g = (x, mu, s) => Math.exp(-((x - mu) * (x - mu)) / (2 * s * s));
    let S = null, progress = reduceMotion ? 1 : 0;
    const markerXs = () => marks.map((m, i) => m ? { i, x: parseFloat(m.style.getPropertyValue('--x')) * S.w } : null).filter(Boolean);
    const yAt = (x, mx, base, amp) => {
      let v = sig(x / 18) * 0.28;
      for (const { x: px } of mx) {
        const d = x - px;
        if (d > -10 && d < 70) v += -0.7 * g(d, 8, 3) + 1.9 * g(d, 22, 6) - 0.6 * g(d, 42, 9);
      }
      return base - v * amp;
    };
    function drawTrace() {
      if (!S) S = fitCanvas(cv);
      const { ctx, w, h } = S;
      ctx.clearRect(0, 0, w, h);
      const mx = markerXs();
      const base = h * 0.66, amp = h * 0.2, end = w * progress;
      ctx.lineWidth = 1.2;
      ctx.strokeStyle = colors.trace;
      ctx.beginPath();
      for (let x = 0; x <= end; x += 1.5) { const y = yAt(x, mx, base, amp); x ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
      ctx.stroke();
      // risposta evocata del marker selezionato in evidenza
      const sel = mx.find(m => m.i === selected);
      if (sel && sel.x < end) {
        ctx.strokeStyle = colors.accent;
        ctx.lineWidth = 2;
        ctx.beginPath();
        for (let x = Math.max(0, sel.x - 6); x <= Math.min(end, sel.x + 64); x += 1) { const y = yAt(x, mx, base, amp); x === Math.max(0, sel.x - 6) ? ctx.moveTo(x, y) : ctx.lineTo(x, y); }
        ctx.stroke();
      }
      // penna
      if (progress < 1) {
        ctx.fillStyle = colors.rec;
        ctx.beginPath(); ctx.arc(end, yAt(end, mx, base, amp), 3, 0, 6.2832); ctx.fill();
      }
      marks.forEach(m => { if (m) m.classList.toggle('shown', parseFloat(m.style.getPropertyValue('--x')) * w <= end + 2); });
    }

    renderDetail();
    // misure e primo disegno solo quando la timeline si avvicina allo schermo
    let laidOut = false;
    const layoutOnce = () => {
      if (laidOut) return;
      laidOut = true;
      layoutMarkers();
      drawTrace();
      // su schermi stretti la timeline scorre: parto dagli eventi più recenti
      const sc = document.querySelector('.tl-scroll');
      if (sc) sc.scrollLeft = sc.scrollWidth;
    };
    new IntersectionObserver(([e], obs) => { if (e.isIntersecting) { obs.disconnect(); layoutOnce(); } }, { rootMargin: '400px' }).observe(tl);
    if (!reduceMotion) {
      new IntersectionObserver(([e], obs) => {
        if (!e.isIntersecting) return;
        obs.disconnect();
        layoutOnce();
        const t1 = performance.now();
        const step = (t) => {
          progress = Math.min(1, (t - t1) / 2600);
          drawTrace();
          if (progress < 1) requestAnimationFrame(step);
        };
        requestAnimationFrame(step);
      }, { threshold: 0.35 }).observe(tl);
    }
    window.addEventListener('resize', () => { if (!laidOut) return; S = null; layoutMarkers(); drawTrace(); });
    themeListeners.push(() => { if (laidOut) drawTrace(); });
  }

  /* ---------- WORK: forme d'onda dei canali ---------- */
  const sleepSig = makeChannel(11);
  const WAVES = {
    // grafo di elettrodi che si ricollega nel tempo, sopra qualche traccia
    // testa vista dall'alto: elettrodi del sistema 10-20 come nodi di un grafo che si ricollega
    gnn(ctx, w, h, t) {
      const R = Math.min(w, h) * 0.38, cx = w / 2, cy = h / 2 + R * 0.06;
      const P = [[-.31,-.95],[.31,-.95],[-.81,-.59],[-.42,-.52],[0,-.5],[.42,-.52],[.81,-.59],
                 [-.62,-.27],[-.2,-.25],[.2,-.25],[.62,-.27],[-1,0],[-.5,0],[0,0],[.5,0],[1,0],
                 [-.62,.27],[-.2,.25],[.2,.25],[.62,.27],[-.81,.59],[-.42,.52],[0,.5],[.42,.52],[.81,.59],
                 [-.31,.95],[0,1],[.31,.95]];
      const nodes = P.map(([x, y], k) => ({ x: cx + x * R * .86, y: cy + y * R * .86, p: k * 1.9 % 6.28 }));
      // testa: cerchio, naso, orecchie
      ctx.strokeStyle = colors.line; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(cx, cy, R, 0, 6.2832); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(cx - R * .12, cy - R * .99); ctx.lineTo(cx, cy - R * 1.13); ctx.lineTo(cx + R * .12, cy - R * .99); ctx.stroke();
      for (const sgn of [-1, 1]) { ctx.beginPath(); ctx.ellipse(cx + sgn * R * 1.03, cy, R * .06, R * .17, 0, 0, 6.2832); ctx.stroke(); }
      // connessioni che cambiano nel tempo
      for (let i = 0; i < nodes.length; i++) {
        for (let k = i + 1; k < nodes.length; k++) {
          const a = nodes[i], b = nodes[k];
          if (Math.hypot(a.x - b.x, a.y - b.y) > R * .62) continue;
          const s = Math.sin(t * 0.9 + a.p * 1.7 + b.p);
          if (s < 0.35) continue;
          ctx.globalAlpha = (s - 0.35) * 0.9;
          ctx.strokeStyle = s > 0.92 ? colors.accent : colors.trace;
          ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
        }
      }
      ctx.globalAlpha = 1;
      for (const nd of nodes) {
        ctx.fillStyle = colors.fg;
        ctx.beginPath(); ctx.arc(nd.x, nd.y, 1.8 + 1.2 * Math.max(0, Math.sin(t * 2 + nd.p)), 0, 6.2832); ctx.fill();
      }
    },
    // monitor di terapia intensiva: ECG + pletismografia + frequenza cardiaca
    icu(ctx, w, h, t) {
      const g = (x, mu, s) => Math.exp(-((x - mu) * (x - mu)) / (2 * s * s));
      const ecg = (tau) => {
        const p = ((tau % 0.82) + 0.82) % 0.82 / 0.82;
        return 0.12 * g(p, 0.12, 0.025) - 0.12 * g(p, 0.21, 0.008) + 1.0 * g(p, 0.235, 0.010)
             - 0.22 * g(p, 0.26, 0.010) + 0.25 * g(p, 0.45, 0.045);
      };
      const pleth = (tau) => {
        const p = ((tau - 0.18) % 0.82 + 0.82) % 0.82 / 0.82;
        return g(p, 0.25, 0.09) + 0.35 * g(p, 0.55, 0.07);
      };
      const lx = 64, span = 3;
      const traces = [[ecg, h * 0.38, h * 0.28, colors.accent], [pleth, h * 0.82, h * 0.2, colors.trace]];
      ctx.lineWidth = 1.2;
      for (const [f, y0, a, col] of traces) {
        ctx.strokeStyle = col;
        ctx.beginPath();
        for (let x = 0; x <= w - lx; x += 1.5) {
          const tau = t - (w - lx - x) / (w - lx) * span;
          const y = y0 - f(tau) * a;
          x ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
        }
        ctx.stroke();
      }
      ctx.lineWidth = 1;
      ctx.fillStyle = colors['fg-dim'];
      ctx.font = '11px "JetBrains Mono", monospace';
      ctx.fillText('HR', w - lx + 12, 18);
      ctx.fillText('SpO₂', w - lx + 12, h * 0.62);
      ctx.fillStyle = colors.fg;
      ctx.font = '18px "JetBrains Mono", monospace';
      ctx.fillText(String(72 + Math.round(2 * Math.sin(t * 0.3))), w - lx + 12, 40);
      ctx.fillText('98', w - lx + 12, h * 0.62 + 22);
    },
    // mare: correnti stratificate e rifiuti che galleggiano alla deriva
    sea(ctx, w, h, t) {
      ctx.lineWidth = 1;
      for (let k = 0; k < 5; k++) {
        const y0 = h * (0.3 + k * 0.14), a = 5 - k * 0.6, f = 0.012 + k * 0.004;
        ctx.strokeStyle = colors.trace;
        ctx.globalAlpha = 0.9 - k * 0.15;
        ctx.beginPath();
        for (let x = 0; x <= w; x += 3) {
          const y = y0 + a * Math.sin(x * f + t * (0.8 - k * 0.1) + k) + 2 * Math.sin(x * f * 2.7 - t * 1.3 + k * 2);
          x ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
        }
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      const r = rng(9);
      for (let k = 0; k < 26; k++) {
        const sp = 8 + r() * 18, x = ((r() * w + t * sp) % (w + 20)) - 10;
        const lane = 0.3 + Math.floor(r() * 5) * 0.14;
        const y = h * lane + 6 * Math.sin(x * 0.02 + t + k) - 3;
        const s = 1.5 + r() * 2.5;
        ctx.fillStyle = r() > 0.82 ? colors.accent : colors.fg;
        ctx.fillRect(x, y, s, s);
      }
    },
    // segnale assente: blocchi “oscurati”
    nda(ctx, w, h, t) {
      ctx.strokeStyle = colors.trace;
      ctx.beginPath();
      for (let x = 0; x <= w; x += 2) {
        const y = h / 2 + (Math.random() - 0.5) * 3;
        x ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
      }
      ctx.stroke();
      ctx.fillStyle = colors.fg;
      const r = rng(Math.floor(t * 1.5) + 3);
      for (let k = 0; k < 5; k++) ctx.fillRect(r() * w, h * 0.2 + r() * h * 0.6, 20 + r() * 70, 8);
      ctx.fillStyle = colors['fg-dim'];
      ctx.font = '11px "JetBrains Mono", monospace';
      ctx.fillText('NDA', 12, 18);
    },
    // onde lente + spindle
    sleep(ctx, w, h, t) {
      const sig = sleepSig;
      ctx.strokeStyle = colors.trace;
      ctx.beginPath();
      for (let x = 0; x <= w; x += 2) {
        const tau = t - (w - x) / 60;
        const spindle = Math.exp(-Math.pow(((tau % 6) - 3) / 0.5, 2)) * Math.sin(tau * 6.2832 * 13);
        const y = h / 2 + (Math.sin(tau * 6.2832 * 0.9) * 0.9 + sig(tau) * 0.25 + spindle * 0.6) * h * 0.22;
        x ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
      }
      ctx.stroke();
    },
    // ipnogramma a gradini che scorre
    eeg(ctx, w, h, t) {
      const stages = ['W', 'R', 'N1', 'N2', 'N3'];
      const pad = 20, lane = (h - pad * 2) / (stages.length - 1);
      ctx.font = '11px "JetBrains Mono", monospace';
      ctx.fillStyle = colors['fg-dim'];
      stages.forEach((s, k) => ctx.fillText(s, 8, pad + k * lane + 3));
      ctx.strokeStyle = colors.trace;
      ctx.beginPath();
      const seq = [0, 2, 3, 4, 4, 3, 1, 3, 4, 3, 2, 1, 3, 4, 3, 1, 0, 2, 3, 3, 1, 2];
      const seg = 26;
      const shift = (t * 14) % (seg * seq.length);
      for (let x = 30; x <= w; x += 2) {
        const idx = Math.floor((x + shift) / seg) % seq.length;
        const y = pad + seq[idx] * lane;
        x === 30 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
      }
      ctx.stroke();
    },
    // contorno cerebrale con linea di scansione
    mri(ctx, w, h, t) {
      const cx = w / 2, cy = h / 2, R = h * 0.38;
      ctx.strokeStyle = colors.trace;
      for (let ring = 0; ring < 3; ring++) {
        ctx.beginPath();
        for (let a = 0; a <= 6.30; a += 0.05) {
          const rr = R * (1 - ring * 0.22) * (1 + 0.06 * Math.sin(a * 5 + ring) + 0.03 * Math.sin(a * 11));
          const x = cx + Math.cos(a) * rr * 1.25, y = cy + Math.sin(a) * rr;
          a ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
        }
        ctx.closePath(); ctx.stroke();
      }
      ctx.fillStyle = colors.accent;
      ctx.globalAlpha = 0.6;
      ctx.beginPath(); ctx.ellipse(cx + R * 0.4, cy - R * 0.15, 8, 6, 0.4, 0, 6.2832); ctx.fill();
      ctx.globalAlpha = 1;
      const sy = cy - R + ((t * 30) % (2 * R));
      ctx.fillStyle = colors.rec;
      ctx.fillRect(cx - R * 1.4, sy, R * 2.8, 1);
    },
    // stabilogramma (traiettoria del centro di pressione)
    cop(ctx, w, h, t) {
      const cx = w / 2, cy = h / 2;
      ctx.strokeStyle = colors.line;
      ctx.beginPath(); ctx.moveTo(cx - 40, cy); ctx.lineTo(cx + 40, cy); ctx.moveTo(cx, cy - 40); ctx.lineTo(cx, cy + 40); ctx.stroke();
      ctx.strokeStyle = colors.trace;
      ctx.beginPath();
      const N = 260;
      for (let k = 0; k < N; k++) {
        const tau = t - (N - k) * 0.03;
        const x = cx + (Math.sin(tau * 1.3) * 0.6 + Math.sin(tau * 3.1 + 1) * 0.3 + Math.sin(tau * 7.7) * 0.1) * h * 0.35;
        const y = cy + (Math.sin(tau * 0.9 + 2) * 0.6 + Math.sin(tau * 2.3) * 0.3 + Math.sin(tau * 6.1 + 4) * 0.1) * h * 0.3;
        k ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
      }
      ctx.stroke();
    }
  };

  // pagine progetto: animazione di intestazione con la stessa forma d'onda della card
  document.querySelectorAll('canvas.wave-hero[data-wave]').forEach(cv => {
    const fn = WAVES[cv.dataset.wave];
    if (!fn) return;
    let S = null;
    const draw = (t) => { if (!S) S = fitCanvas(cv); S.ctx.clearRect(0, 0, S.w, S.h); fn(S.ctx, S.w, S.h, t); };
    const redraw = animateWhenVisible(cv, draw);
    window.addEventListener('resize', () => { S = null; redraw(); });
    themeListeners.push(redraw);
  });

  /* righe dei progetti: la traccia è ferma e riparte solo quando la riga è attiva
     (puntatore o tastiera; su touch, quando è al centro dello schermo). La tesi resta sempre viva. */
  const canHover = window.matchMedia('(hover: hover)').matches;
  document.querySelectorAll('.ch').forEach(ch => {
    const cv = ch.querySelector('.ch-wave');
    const fn = WAVES[ch.dataset.wave];
    if (!cv || !fn) return;
    const lead = ch.classList.contains('ch-lead');
    let S = null, clock = 3, speed = 0, active = false, last = 0, raf = 0;
    const draw = () => {
      if (!S) S = fitCanvas(cv);
      S.ctx.clearRect(0, 0, S.w, S.h);
      const keep = colors.trace;
      if (active && !lead) colors.trace = colors.accent;
      fn(S.ctx, S.w, S.h, clock);
      colors.trace = keep;
    };
    const loop = (now) => {
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      speed += ((active ? 1 : 0) - speed) * Math.min(1, dt * 5);
      clock += dt * speed;
      draw();
      raf = active || speed > 0.02 ? requestAnimationFrame(loop) : 0;
    };
    const set = (on) => {
      active = on;
      if (reduceMotion) { if (S) draw(); return; }
      if (!raf) { last = performance.now(); raf = requestAnimationFrame(loop); }
    };
    new IntersectionObserver(([e], obs) => { if (e.isIntersecting) { draw(); obs.disconnect(); } }, { rootMargin: '200px' }).observe(ch);
    if (lead || !canHover) {
      new IntersectionObserver(([e]) => set(e.isIntersecting), { rootMargin: lead ? '0px' : '-45% 0px -45% 0px' }).observe(ch);
    } else {
      ch.addEventListener('pointerenter', () => set(true));
      ch.addEventListener('pointerleave', () => set(ch.contains(document.activeElement) && document.activeElement.matches(':focus-visible')));
      ch.addEventListener('focusin', () => set(true));
      ch.addEventListener('focusout', () => set(ch.matches(':hover')));
    }
    window.addEventListener('resize', () => { if (!S) return; S = null; draw(); });
    themeListeners.push(() => { if (S) draw(); });
  });
})();
