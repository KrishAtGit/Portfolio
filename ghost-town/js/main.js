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

  /* ---------- liner notes: lyric sheet annotations ---------- */
  const annoBtns = [...document.querySelectorAll('[data-anno]')];
  if (annoBtns.length) {
    const openAnno = (btn, { scroll = false } = {}) => {
      annoBtns.forEach((b) => {
        const on = b === btn;
        const panel = document.getElementById(b.getAttribute('aria-controls'));
        b.setAttribute('aria-expanded', on);
        panel.hidden = !on;
        panel.classList.toggle('is-entering', on);
        if (on && scroll) {
          const r = panel.getBoundingClientRect();
          if (r.bottom > innerHeight || r.top < 0) panel.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'nearest' });
        }
      });
    };
    annoBtns.forEach((b) => b.addEventListener('click', () => openAnno(b, { scroll: true })));
    openAnno(annoBtns[0]); // start with "lock" open so the section never reads empty
  }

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

  /* ---------- sleeve tilt: covers lean toward the cursor (mouse/trackpad, full motion only) ---------- */
  if (!reduceMotion && matchMedia('(hover: hover) and (pointer: fine)').matches) {
    const clamp = (v) => Math.max(-0.5, Math.min(0.5, v));
    document.querySelectorAll('.album-art').forEach((art) => {
      const cover = art.querySelector('.cover');
      let tx = 0, ty = 0, x = 0, y = 0, raf = 0, last = 0;
      // ease toward the target every frame instead of restarting a CSS transition on each pointermove
      const tick = (now) => {
        const k = 1 - Math.pow(0.88, Math.min(64, now - (last || now - 16)) / 16.7);
        last = now;
        x += (tx - x) * k;
        y += (ty - y) * k;
        const settled = Math.abs(tx - x) + Math.abs(ty - y) < 0.001;
        if (settled && !tx && !ty) { cover.style.transform = ''; raf = 0; last = 0; return; }
        cover.style.transform = `perspective(1100px) rotateX(${(-y * 14).toFixed(2)}deg) rotateY(${(x * 16).toFixed(2)}deg)`;
        raf = settled ? 0 : requestAnimationFrame(tick);
        if (!raf) last = 0;
      };
      const go = () => { if (!raf) raf = requestAnimationFrame(tick); };
      art.addEventListener('pointermove', (e) => {
        const r = art.getBoundingClientRect();
        tx = clamp((e.clientX - r.left) / r.width - 0.5);
        ty = clamp((e.clientY - r.top) / r.height - 0.5);
        go();
      });
      art.addEventListener('pointerleave', () => { tx = 0; ty = 0; go(); });
    });
  }

  /* ---------- the label: a playable tracklist for the role ---------- */
  document.querySelectorAll('[data-deck]').forEach((deck) => {
    const tabs = [...deck.querySelectorAll('[role="tab"]')];
    const panels = tabs.map((t) => document.getElementById(t.getAttribute('aria-controls')));
    const playBtn = deck.querySelector('[data-deck-play]');
    const playLabel = playBtn && playBtn.querySelector('.deck-play-label');
    const imprintNo = document.querySelector('[data-imprint-no]');
    const TRACK_MS = 7000;
    deck.style.setProperty('--track-ms', `${TRACK_MS}ms`);
    let current = 0;
    let timer = null;
    let startedAt = 0;
    let remaining = TRACK_MS;

    const countUp = (el) => {
      const to = parseFloat(el.dataset.count);
      const fmt = (v) => Math.round(v).toLocaleString('en-AU'); // 1200 → "1,200"
      if (reduceMotion || !to) { el.textContent = fmt(to); return; }
      const t0 = performance.now();
      const dur = 900;
      const step = (now) => {
        const k = Math.min(1, (now - t0) / dur);
        el.textContent = fmt(to * (1 - Math.pow(1 - k, 3)));
        if (k < 1) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    };

    const select = (n, { focus = false } = {}) => {
      current = (n + tabs.length) % tabs.length;
      tabs.forEach((t, j) => {
        const on = j === current;
        t.setAttribute('aria-selected', on);
        t.tabIndex = on ? 0 : -1;
        panels[j].hidden = !on;
        panels[j].classList.toggle('is-entering', on);
      });
      const panel = panels[current];
      panel.querySelectorAll('[data-count]').forEach(countUp);
      if (imprintNo) imprintNo.textContent = `side a · ${String(current + 1).padStart(2, '0')}`;
      if (focus) tabs[current].focus();
      // restart the progress bar animation on the newly selected track
      const bar = tabs[current].querySelector('.trk-bar');
      if (bar) { bar.style.animation = 'none'; void bar.offsetWidth; bar.style.animation = ''; }
    };

    const schedule = (ms) => {
      clearTimeout(timer);
      startedAt = performance.now();
      remaining = ms;
      timer = setTimeout(() => { select(current + 1); schedule(TRACK_MS); }, ms);
    };
    const setPlaying = (on) => {
      deck.classList.toggle('is-playing', on);
      deck.classList.remove('is-paused');
      if (playBtn) playBtn.setAttribute('aria-pressed', on);
      if (playLabel) playLabel.textContent = on ? 'pause' : 'play all';
      if (on) schedule(TRACK_MS); else clearTimeout(timer);
    };
    // hold the track while someone is reading or pointing at the stage
    const hold = () => {
      if (!deck.classList.contains('is-playing') || deck.classList.contains('is-paused')) return;
      clearTimeout(timer);
      remaining = Math.max(0, remaining - (performance.now() - startedAt));
      deck.classList.add('is-paused');
    };
    const resume = () => {
      if (!deck.classList.contains('is-paused')) return;
      deck.classList.remove('is-paused');
      schedule(remaining);
    };

    tabs.forEach((t, j) => {
      t.addEventListener('click', () => {
        const wasPlaying = deck.classList.contains('is-playing');
        select(j);
        if (wasPlaying) setPlaying(true);
      });
      t.addEventListener('keydown', (e) => {
        const keys = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 };
        if (e.key in keys) { e.preventDefault(); select(current + keys[e.key], { focus: true }); }
        else if (e.key === 'Home') { e.preventDefault(); select(0, { focus: true }); }
        else if (e.key === 'End') { e.preventDefault(); select(tabs.length - 1, { focus: true }); }
      });
    });
    if (playBtn) playBtn.addEventListener('click', () => setPlaying(!deck.classList.contains('is-playing')));
    const stage = deck.querySelector('.deck-stage');
    if (stage) {
      stage.addEventListener('pointerenter', hold);
      stage.addEventListener('pointerleave', resume);
    }

    select(0);
    // start playing the first time the deck scrolls into view (not for reduced motion)
    if (!reduceMotion && 'IntersectionObserver' in window) {
      const seen = new IntersectionObserver(([e]) => {
        if (!e.isIntersecting) return;
        seen.disconnect();
        select(0);
        setPlaying(true);
      }, { threshold: 0.45 });
      seen.observe(deck);
      // stop when it leaves the screen, so it's not cycling unseen
      new IntersectionObserver(([e]) => {
        if (!e.isIntersecting && deck.classList.contains('is-playing')) setPlaying(false);
      }).observe(deck);
    }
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
  }).then(() => img?.decode().catch(() => {}));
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
