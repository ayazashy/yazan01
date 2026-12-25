const WORLDS = ['editorial', 'brutal', 'monochrome', 'terminal'];

const WORLD_META = {
  editorial: { themeColor: '#f4efe6', beamColor: '#b83b22' },
  brutal: { themeColor: '#08080a', beamColor: '#d4ff33' },
  monochrome: { themeColor: '#ebeff3', beamColor: '#2563eb' },
  terminal: { themeColor: '#030a07', beamColor: '#34d399' },
};

const COPY = {
  en: {
    langToggle: 'عربي',
    location: 'RIYADH · KSA',
    name: 'Yazan Ashy',
    role: 'Software Engineering <span class="serif-amp">&amp;</span> AI Systems',
    indexLabel: 'INDEX · <span dir="ltr">01-06</span>',
    kickerRight: 'KEY FIGURES',
    m1: 'Olympiad Training Hours',
    m2: 'Community Members',
    m3: 'Educational Reach',
    m4: 'National Standings',
    m5: 'National Medals',
    m6: 'Shipped Systems',
    copy: 'Copy',
    copied: 'Copied',
    footerCity: 'Riyadh, Saudi Arabia',
  },
  ar: {
    langToggle: 'EN',
    location: 'الرياض · السعودية',
    name: 'يزن آشي',
    role: 'هندسة البرمجيات <span class="serif-amp">·</span> أنظمة الذكاء الاصطناعي',
    indexLabel: 'المؤشرات · <span dir="ltr">01-06</span>',
    kickerRight: 'أبرز الأرقام',
    m1: 'ساعة تدريب أولمبي',
    m2: 'عضو ومستفيد',
    m3: 'مشاهدة ووصول تعليمي',
    m4: 'المركز الأول وطنياً',
    m5: 'ميداليات ذهبية وفضية',
    m6: 'نظاماً ومنصة منشورة',
    copy: 'نسخ',
    copied: 'تم النسخ',
    footerCity: 'الرياض، المملكة العربية السعودية',
  },
};

const html = document.documentElement;
const sceneBase = document.getElementById('scene-base');
const sceneNext = document.getElementById('scene-next');
const beamSvg = document.getElementById('wipe-beam-svg');
const beamGlow = document.getElementById('wipe-line-glow');
const beamCore = document.getElementById('wipe-line-core');
const metaTheme = document.getElementById('meta-theme-color');

// Clone the base shell cleanly into the overlay layer for seamless dual-world diagonal reveals
if (sceneBase && sceneNext) {
  sceneNext.innerHTML = sceneBase.innerHTML;
}

const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

let currentLang = getInitialLang();
let currentWorld = getInitialWorld();
let autoEnabled = !reducedMotion;
let isWiping = false;
let wipeRaf = 0;
let autoTimer = 0;

function getInitialLang() {
  const param = new URLSearchParams(window.location.search).get('lang');
  if (param === 'ar' || param === 'en') return param;
  return localStorage.getItem('yazan01_lang') === 'ar' ? 'ar' : 'en';
}

function getInitialWorld() {
  const param = new URLSearchParams(window.location.search).get('world');
  if (param && WORLDS.includes(param)) return param;
  const saved = localStorage.getItem('yazan01_world');
  return saved && WORLDS.includes(saved) ? saved : 'editorial';
}

function syncLangAcrossLayers(lang) {
  currentLang = lang;
  localStorage.setItem('yazan01_lang', lang);
  html.lang = lang;
  html.dir = lang === 'ar' ? 'rtl' : 'ltr';
  const dict = COPY[lang];

  document.querySelectorAll('[data-i18n]').forEach((el) => {
    const key = el.getAttribute('data-i18n');
    if (!key || !(key in dict)) return;
    if (key === 'role' || key === 'indexLabel') {
      el.innerHTML = dict[key];
    } else {
      el.textContent = dict[key];
    }
  });
}

function syncControlsState(activeWorld) {
  document.querySelectorAll('[data-set-world]').forEach((btn) => {
    btn.classList.toggle('active', btn.getAttribute('data-set-world') === activeWorld);
  });
  document.querySelectorAll('[data-toggle-auto]').forEach((btn) => {
    btn.classList.toggle('is-on', autoEnabled);
    btn.setAttribute('aria-pressed', String(autoEnabled));
  });
}

function setWorldInstant(world) {
  currentWorld = world;
  localStorage.setItem('yazan01_world', world);
  if (sceneBase) sceneBase.setAttribute('data-world', world);
  if (metaTheme) metaTheme.setAttribute('content', WORLD_META[world].themeColor);
  html.style.backgroundColor = WORLD_META[world].themeColor;
  document.body.style.backgroundColor = WORLD_META[world].themeColor;
  syncControlsState(world);
}

function easeInOutCubic(t) {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function applyDiagonalFrame(progress, dir) {
  // Maintain a 18% horizontal slant between viewport top and bottom edges
  let xTop;
  let xBot;
  let clip;

  if (dir === 'rtl') {
    // RTL sweeps diagonally from Right edge across to Left edge
    xTop = 102 + (-22 - 102) * progress;
    xBot = 120 + (-4 - 120) * progress;
    clip = `polygon(${xTop.toFixed(2)}% 0%, 100% 0%, 100% 100%, ${xBot.toFixed(2)}% 100%)`;
  } else {
    // LTR sweeps diagonally from Left edge across to Right edge
    xTop = -2 + (122 - -2) * progress;
    xBot = -20 + (104 - -20) * progress;
    clip = `polygon(0% 0%, ${xTop.toFixed(2)}% 0%, ${xBot.toFixed(2)}% 100%, 0% 100%)`;
  }

  if (sceneNext) {
    sceneNext.style.clipPath = clip;
    sceneNext.style.webkitClipPath = clip;
  }

  const x1 = xTop.toFixed(2);
  const x2 = xBot.toFixed(2);
  if (beamGlow) {
    beamGlow.setAttribute('x1', x1);
    beamGlow.setAttribute('x2', x2);
  }
  if (beamCore) {
    beamCore.setAttribute('x1', x1);
    beamCore.setAttribute('x2', x2);
  }
}

function transitionToWorld(nextWorld, onDone) {
  if (!nextWorld || nextWorld === currentWorld) {
    if (onDone) onDone();
    return;
  }

  if (reducedMotion || !sceneBase || !sceneNext || !beamSvg) {
    setWorldInstant(nextWorld);
    if (onDone) onDone();
    return;
  }

  if (isWiping) {
    cancelAnimationFrame(wipeRaf);
    sceneNext.classList.add('is-hidden');
    beamSvg.classList.add('is-hidden');
  }

  isWiping = true;
  const dir = html.dir === 'rtl' ? 'rtl' : 'ltr';
  const beamColor = WORLD_META[nextWorld].beamColor;
  html.style.setProperty('--beam-color', beamColor);

  // Prepare the incoming layer with matching scroll, numerals, and active indicators
  sceneNext.setAttribute('data-world', nextWorld);
  syncControlsState(nextWorld);
  sceneNext.scrollTop = window.scrollY;
  applyDiagonalFrame(0, dir);
  sceneNext.classList.remove('is-hidden');
  beamSvg.classList.remove('is-hidden');

  const duration = 1050;
  const start = performance.now();

  function step(now) {
    const raw = Math.min((now - start) / duration, 1);
    const eased = easeInOutCubic(raw);
    applyDiagonalFrame(eased, dir);

    if (raw < 1) {
      wipeRaf = requestAnimationFrame(step);
    } else {
      isWiping = false;
      setWorldInstant(nextWorld);
      sceneNext.style.clipPath = '';
      sceneNext.style.webkitClipPath = '';
      sceneNext.classList.add('is-hidden');
      beamSvg.classList.add('is-hidden');
      if (onDone) onDone();
    }
  }

  wipeRaf = requestAnimationFrame(step);
}

function pickRandomNextWorld() {
  const pool = WORLDS.filter((w) => w !== currentWorld);
  return pool[Math.floor(Math.random() * pool.length)];
}

function scheduleNextAutoWipe() {
  window.clearTimeout(autoTimer);
  if (!autoEnabled || reducedMotion) return;
  // Random interval between 5.0s and 9.5s
  const delay = 5000 + Math.floor(Math.random() * 4500);
  autoTimer = window.setTimeout(() => {
    if (!document.hidden && autoEnabled) {
      transitionToWorld(pickRandomNextWorld(), scheduleNextAutoWipe);
    } else {
      scheduleNextAutoWipe();
    }
  }, delay);
}

function animateInitialNumbers() {
  if (reducedMotion) return;
  const cards = Array.from(document.querySelectorAll('#scene-base .metric-card'));
  const nextCards = Array.from(document.querySelectorAll('#scene-next .metric-card'));
  const duration = 850;
  const start = performance.now();
  const formatNum = (n) => Math.round(n).toLocaleString('en-US');

  function frame(now) {
    const t = Math.min((now - start) / duration, 1);
    const eased = t === 1 ? 1 : 1 - Math.pow(2, -10 * t);

    cards.forEach((card, idx) => {
      const target = Number(card.getAttribute('data-count-to') || '0');
      const prefix = card.getAttribute('data-prefix') || '';
      const suffix = card.getAttribute('data-suffix') || '';
      const val = target <= 4 ? Math.max(1, Math.round(eased * target)) : target * eased;
      const text = `${prefix}${formatNum(val)}${suffix}`;

      const elBase = card.querySelector('[data-value-el]');
      if (elBase) elBase.textContent = text;
      const elNext = nextCards[idx]?.querySelector('[data-value-el]');
      if (elNext) elNext.textContent = text;
    });

    if (t < 1) requestAnimationFrame(frame);
  }

  requestAnimationFrame(frame);
}

// Unified event delegation so clicks work cleanly on the visible layer
document.addEventListener('click', async (e) => {
  const target = e.target;
  if (!(target instanceof Element)) return;

  const langBtn = target.closest('[data-lang-toggle]');
  if (langBtn) {
    syncLangAcrossLayers(currentLang === 'en' ? 'ar' : 'en');
    return;
  }

  const worldBtn = target.closest('[data-set-world]');
  if (worldBtn) {
    const chosen = worldBtn.getAttribute('data-set-world');
    if (chosen && WORLDS.includes(chosen)) {
      window.clearTimeout(autoTimer);
      transitionToWorld(chosen, scheduleNextAutoWipe);
    }
    return;
  }

  const autoBtn = target.closest('[data-toggle-auto]');
  if (autoBtn) {
    autoEnabled = !autoEnabled;
    syncControlsState(currentWorld);
    scheduleNextAutoWipe();
    return;
  }

  const copyBtn = target.closest('[data-copy-email]');
  if (copyBtn) {
    const email = 'ayazashy@gmail.com';
    try {
      await navigator.clipboard.writeText(email);
    } catch {
      window.location.href = `mailto:${email}`;
    }
    document.querySelectorAll('.copy-state').forEach((badge) => {
      badge.textContent = COPY[currentLang].copied;
    });
    window.setTimeout(() => {
      document.querySelectorAll('.copy-state').forEach((badge) => {
        badge.textContent = COPY[currentLang].copy;
      });
    }, 1800);
  }
});

// Expose a deterministic hook for automated testing and browser debugging
window.__yazan01 = {
  worlds: WORLDS,
  triggerWipe: (world) => transitionToWorld(world || pickRandomNextWorld(), scheduleNextAutoWipe),
  renderWipeFrame: (world, progress) => {
    if (!sceneNext || !beamSvg) return;
    const w = world && WORLDS.includes(world) ? world : pickRandomNextWorld();
    const dir = html.dir === 'rtl' ? 'rtl' : 'ltr';
    html.style.setProperty('--beam-color', WORLD_META[w].beamColor);
    sceneNext.setAttribute('data-world', w);
    syncControlsState(w);
    sceneNext.classList.remove('is-hidden');
    beamSvg.classList.remove('is-hidden');
    applyDiagonalFrame(progress, dir);
  },
};

syncLangAcrossLayers(currentLang);
setWorldInstant(currentWorld);
animateInitialNumbers();
scheduleNextAutoWipe();
