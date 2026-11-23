(() => {
  const root = document.documentElement;
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const hasSDA = CSS.supports('(animation-timeline: view()) and (animation-range: entry)');

  /* ---------- split the hero scrawl into characters for the fade-in ---------- */
  let i = 0;
  document.querySelectorAll('[data-chars]').forEach((line) => {
    const text = line.textContent;
    line.textContent = '';
    line.style.setProperty('--first', i); // index of this line's first letter, times the highlighter swipe
    for (const c of text) {
      const s = document.createElement('span');
      s.className = 'ch';
      s.style.setProperty('--i', i++);
      s.textContent = c;
      line.append(s);
    }
  });
  // nav + footer of the hero fade in once the last letter lands
  root.style.setProperty('--after', `${(1.5 + i * 0.07 + 0.6).toFixed(2)}s`);

  /* ---------- split the statement into words (lit up on scroll) ---------- */
  document.querySelectorAll('[data-words]').forEach((el) => {
    let wi = 0;
    const walk = (node) => {
      [...node.childNodes].forEach((child) => {
        if (child.nodeType === Node.TEXT_NODE) {
          const frag = document.createDocumentFragment();
          child.textContent.split(/(\s+)/).forEach((part) => {
            if (!part) return;
            if (/^\s+$/.test(part)) { frag.append(' '); return; }
            const s = document.createElement('span');
            s.className = 'w';
            s.style.setProperty('--wi', wi++);
            s.textContent = part;
            frag.append(s);
          });
          child.replaceWith(frag);
        } else if (child.nodeType === Node.ELEMENT_NODE) {
          // keep <em> as a single word-unit so its handwriting stays intact
          child.classList.add('w');
          child.style.setProperty('--wi', wi++);
        }
      });
    };
    walk(el);
  });

  /* ---------- LP 02 cover: pastel seat map ---------- */
  const SEATS = [
    'pb.|.gy',
    '.yp|b..',
    'g..|.pb',
    '.bg|h.y',
    'y.p|.g.',
    '..b|yp.',
  ];
  const COLORS = { p: 'pink', b: 'blue', g: 'green', y: 'yellow', h: 'held' };
  document.querySelectorAll('[data-seats]').forEach((grid) => {
    SEATS.join('').split('').forEach((c) => {
      const s = document.createElement('span');
      s.className = 'seat' + (c === '|' ? ' aisle' : COLORS[c] ? ` ${COLORS[c]}` : '');
      grid.append(s);
    });
  });

  /* ---------- intro: wait for the 4K backdrop + lettering, then fade in ---------- */
  const img = document.querySelector('.backdrop-img');
  let started = false;
  const start = () => {
    if (started) return;
    started = true;
    requestAnimationFrame(() => root.classList.add('is-ready'));
  };
  const imgReady = new Promise((resolve) => {
    if (!img) return resolve();
    if (img.complete) return resolve();
    img.addEventListener('load', resolve, { once: true });
    img.addEventListener('error', resolve, { once: true });
  }).then(() => img && img.decode ? img.decode().catch(() => {}) : null);
  const fontReady = document.fonts ? document.fonts.load('1em Timtastic').catch(() => {}) : Promise.resolve();
  Promise.all([imgReady, fontReady]).then(start);
  setTimeout(start, 4000); // never leave anyone staring at black

  /* ---------- fallback for browsers without scroll-driven animations ---------- */
  if (!hasSDA && !reduceMotion) {
    root.classList.add('no-sda');

    let ticking = false;
    const onScroll = () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => {
        const p = Math.min(1, Math.max(0, scrollY / innerHeight));
        root.style.setProperty('--p', p.toFixed(4));
        ticking = false;
      });
    };
    addEventListener('scroll', onScroll, { passive: true });
    onScroll();

    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => {
        if (e.isIntersecting) {
          e.target.classList.add('is-in');
          io.unobserve(e.target);
        }
      });
    }, { rootMargin: '0px 0px -12% 0px', threshold: 0.12 });
    document.querySelectorAll('.reveal, .album, .statement').forEach((el) => io.observe(el));
  }

  /* ---------- footer: year + Melbourne time ---------- */
  const year = document.getElementById('year');
  if (year) year.textContent = new Date().getFullYear();
  const clock = document.getElementById('clock');
  if (clock) {
    const fmt = new Intl.DateTimeFormat('en-AU', { timeZone: 'Australia/Melbourne', hour: '2-digit', minute: '2-digit', hour12: false });
    const tick = () => { clock.textContent = fmt.format(new Date()); };
    tick();
    setInterval(tick, 30_000);
  }
})();
