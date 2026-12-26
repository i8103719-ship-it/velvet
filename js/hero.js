(() => {
  const TOTAL = 120;
  const hero = document.querySelector('.hero');
  const stage = document.querySelector('.stage');
  const canvas = stage.querySelector('canvas');
  const ctx = canvas.getContext('2d', { alpha: false });
  const brand = stage.querySelector('.brand');
  const shade = stage.querySelector('.shade');
  const loader = stage.querySelector('.loader');
  const bar = loader.firstElementChild;

  // Лёгкий набор для телефонов, HD для больших экранов
  const small = Math.max(screen.width, screen.height) < 1100;
  const dir = `frames/`;
  const frames = new Array(TOTAL);
  let progress = 0, last = -1, loaded = 0;

  const clamp = v => Math.min(1, Math.max(0, v));
  const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };

  function load(i) {
    return new Promise(done => {
      const img = new Image();
      let tries = 0;
      const finish = ok => {
        if (ok) frames[i] = img;
        bar.style.transform = `scaleX(${++loaded / TOTAL})`;
        render(true);
        done();
      };
      img.onload = () => img.decode ? img.decode().then(() => finish(true), () => finish(true)) : finish(true);
      img.onerror = () => tries++ < 2 ? (img.src = `${dir}${String(i + 1).padStart(3, '0')}.webp?r=${tries}`) : finish(false);
      img.src = `${dir}${String(i + 1).padStart(3, '0')}.webp`;
    });
  }

  function nearest(i) {
    for (let d = 0; d < TOTAL; d++) {
      if (frames[i - d]) return frames[i - d];
      if (frames[i + d]) return frames[i + d];
    }
  }

  function draw(img, alpha) {
    const W = canvas.width, H = canvas.height, iw = img.naturalWidth, ih = img.naturalHeight;
    const contain = Math.min(W / iw, H / ih), cover = Math.max(W / iw, H / ih);
    // cover, но на вертикальных экранах кресло не должно обрезаться по бокам
    const s = Math.max(contain, Math.min(cover, W / (iw * 0.46)));
    const w = iw * s, h = ih * s, x = (W - w) / 2, y = (H - h) / 2;
    ctx.globalAlpha = alpha;
    ctx.drawImage(img, x, y, w, h);
    if (h < H - 1) { // мягкие края сверху и снизу
      const f = h * 0.28;
      for (const [from, to] of [[y, y + f], [y + h, y + h - f]]) {
        const g = ctx.createLinearGradient(0, from, 0, to);
        g.addColorStop(0, '#050505'); g.addColorStop(1, 'rgba(5,5,5,0)');
        ctx.fillStyle = g;
        ctx.fillRect(0, Math.min(from, to) - 1, W, f + 2);
      }
    }
  }

  function render(force) {
    const pos = clamp(progress / 0.92) * (TOTAL - 1); // в конце — пауза на последнем кадре
    const key = Math.round(pos * 20);
    if (!force && key === last) return;
    last = key;
    const i = Math.floor(pos), a = nearest(i), b = frames[i + 1];
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#050505';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    const reveal = smooth(0, 0.16, progress);
    if (a && reveal > 0) {
      draw(a, 1);
      if (b && pos - i > 0.01) draw(b, pos - i); // смешивание соседних кадров
      if (reveal < 1) {
        ctx.globalAlpha = 1 - reveal;
        ctx.fillStyle = '#050505';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
      }
    }
    const t = smooth(0.64, 0.9, progress);
    brand.style.opacity = t;
    shade.style.opacity = t;
    brand.style.setProperty('--ls', `${0.18 - 0.11 * t}em`);
  }

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, small ? 1.5 : 2);
    const w = Math.round(stage.clientWidth * dpr), h = Math.round(stage.clientHeight * dpr);
    if (w === canvas.width && h === canvas.height) return;
    canvas.width = w; canvas.height = h;
    render(true);
  }
  new ResizeObserver(resize).observe(stage);
  resize();

  if (window.gsap && window.ScrollTrigger) {
    gsap.registerPlugin(ScrollTrigger);
    ScrollTrigger.config({ ignoreMobileResize: true });
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const state = { p: 0 };
    gsap.to(state, {
      p: 1, ease: 'none',
      onUpdate: () => { progress = state.p; render(); },
      scrollTrigger: { trigger: hero, start: 'top top', end: 'bottom bottom', scrub: reduce ? true : 0.6 }
    });
  } else { // запасной вариант, если CDN недоступен
    const update = () => {
      progress = clamp(-hero.getBoundingClientRect().top / (hero.offsetHeight - stage.offsetHeight));
      render();
    };
    addEventListener('scroll', () => requestAnimationFrame(update), { passive: true });
    update();
  }

  // 6 параллельных загрузок, по порядку
  let next = 0;
  const worker = async () => { while (next < TOTAL) await load(next++); };
  Promise.all(Array.from({ length: 6 }, worker)).then(() => loader.style.opacity = 0);
})();
