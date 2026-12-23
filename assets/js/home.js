/* =========================================================
   Movimento della home
   Motion (motion.dev): scroll, ingresso nello schermo, hover
   anime.js (animejs.com): lettere, tracciati SVG, sequenze
   Se questo file non parte, la pagina resta completa e leggibile.
   ========================================================= */
import { animate, inView, scroll, hover } from './vendor/motion.min.js';
import { animate as anime, stagger, splitText, createDrawable, createTimeline } from './vendor/anime.min.js';

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const EASE = [0.22, 1, 0.36, 1];

/* ---------- spettro delle competenze (disegnato anche senza animazioni) ---------- */
const psd = $('.psd');
const NS = 'http://www.w3.org/2000/svg';
let psdLine, psdAreas = [];
function buildSpectrum() {
  const { width: w, height: h } = psd.getBoundingClientRect();
  psd.setAttribute('viewBox', `0 0 ${w} ${h}`);
  // andamento 1/f, picco alfa nella terza banda e un accenno di beta
  const power = (u) => 0.9 * Math.exp(-u * 2.6) + 0.46 * Math.exp(-(((u - 0.5) / 0.045) ** 2)) + 0.1 * Math.exp(-(((u - 0.7) / 0.05) ** 2)) + 0.05;
  const wobble = (u) => 0.012 * Math.sin(u * 90) + 0.008 * Math.sin(u * 173 + 1);
  const pt = (u) => `${(u * w).toFixed(1)},${(h - (power(u) + wobble(u)) * h * 0.96).toFixed(1)}`;
  const run = (a, b) => Array.from({ length: Math.round((b - a) * 400) + 1 }, (_, i) => pt(a + i / 400));
  psd.innerHTML = '';
  const add = (cls, d) => { const el = document.createElementNS(NS, 'path'); el.setAttribute('class', cls); el.setAttribute('d', d); return psd.appendChild(el); };
  psdAreas = [0, 1, 2, 3, 4].map(k => add('psd-area', `M${k * w / 5},${h}L${run(k / 5, (k + 1) / 5).join('L')}L${(k + 1) * w / 5},${h}Z`));
  psdLine = add('psd-line', `M${run(0, 1).join('L')}`);
}
buildSpectrum();
let psdW = innerWidth;
addEventListener('resize', () => { if (innerWidth !== psdW) { psdW = innerWidth; buildSpectrum(); } });
$$('.band').forEach((b, k) => hover(b, () => {
  psdAreas[k].classList.add('on');
  return () => psdAreas[k].classList.remove('on');
}));

if (!calm) {
  /* ---------- hero: lo scroll media i trial ---------- */
  scroll((p) => window.heroProgress?.(p), { target: $('.hero'), offset: ['start start', 'end end'] });

  /* ---------- nome: entra quando lo splash si apre; tornando da un progetto è già lì ---------- */
  const splash = document.getElementById('splash');
  if (splash) {
    const { chars } = splitText('.name', { chars: true });
    const rest = $$('.hero-lead, .hero-meta');
    const enter = createTimeline({ autoplay: false, defaults: { ease: 'out(4)' } })
      .add(chars, { y: ['105%', '0%'], duration: 900, delay: stagger(35) }, 0)
      .add(rest, { opacity: [0, 1], y: [12, 0], duration: 500, delay: stagger(60) }, 450);
    enter.seek(0);
    chars.forEach(c => { c.style.transform = 'translateY(105%)'; });
    rest.forEach(r => { r.style.opacity = 0; });
    const go = () => { if (!splash.classList.contains('open') && splash.isConnected) return; mo.disconnect(); enter.play(); };
    const mo = new MutationObserver(go);
    mo.observe(splash, { attributes: true, attributeFilter: ['class'] });
    mo.observe(document.body, { childList: true });
    go();
  }

  /* ---------- ritratto: otto strisce fuori fase che si sincronizzano ---------- */
  const frame = $('.portrait-frame'), img = $('img', frame);
  const N = 8;
  const strips = Array.from({ length: N }, (_, i) => {
    const s = document.createElement('div');
    s.className = 'strip';
    s.setAttribute('aria-hidden', 'true');
    s.style.cssText = `top:${i * 100 / N}%;height:${100 / N + 0.2}%;background-image:url(${img.getAttribute('src')});background-position:0 ${i * 100 / (N - 1)}%;transform:translateX(${i % 2 ? 101 : -101}%)`;
    return frame.appendChild(s);
  });
  img.style.opacity = 0;
  inView(frame, () => {
    const show = () => anime(strips, {
      x: (_, i) => [i % 2 ? '101%' : '-101%', '0%'],
      duration: 1100, delay: stagger(55), ease: 'out(4)',
      onComplete: () => { img.style.opacity = ''; strips.forEach(s => s.remove()); },
    });
    img.decode().then(show, show);
  }, { amount: 0.35 });

  /* ---------- progetti: ogni traccia si registra da sinistra a destra ---------- */
  $$('.ch:not(.ch-lead) .ch-wave').forEach(cv => {
    cv.style.clipPath = 'inset(0 100% 0 0)';
    // si osserva la riga: un canvas ritagliato a zero non risulta mai visibile
    inView(cv.parentElement, () => { animate(cv, { clipPath: ['inset(0 100% 0 0)', 'inset(0 0% 0 0)'] }, { duration: 1.1, ease: EASE }); }, { amount: 0.3 });
  });

  /* ---------- spettro: la curva si traccia una volta ---------- */
  psdLine.style.opacity = 0;
  inView(psd, () => {
    psdLine.style.opacity = '';
    anime(createDrawable(psdLine), { draw: ['0 0', '0 1'], duration: 1600, ease: 'inOut(3)' });
  }, { amount: 0.4 });

  /* ---------- percorso ---------- */
  const lanes = $('.tl-lanes');
  const bars = $$('.tl-bar');
  bars.forEach(b => { b.style.transformOrigin = '0 50%'; b.style.transform = 'scaleX(0)'; });
  inView(lanes, () => { anime(bars, { scaleX: [0, 1], duration: 700, delay: stagger(50), ease: 'out(4)' }); }, { amount: 0.2 });

  // cambio voce: il testo nuovo sale di pochi pixel
  const detail = $('.tl-detail');
  new MutationObserver(() => {
    animate([...detail.children], { opacity: [0, 1], y: [6, 0] }, { duration: 0.3, ease: EASE });
  }).observe(detail, { childList: true });

  /* ---------- email: la risposta evocata attraversa le lettere ---------- */
  const mail = $('.big-mail');
  const { chars: letters } = splitText(mail, { chars: true });
  let wave;
  const ripple = () => {
    if (wave && !wave.completed) return;
    wave = anime(letters, {
      y: [{ to: '6%', duration: 110 }, { to: '-20%', duration: 190 }, { to: '0%', duration: 380 }],
      delay: stagger(22), ease: 'inOut(2)',
    });
  };
  inView(mail, ripple, { amount: 0.8 });
  hover(mail, ripple);
}
