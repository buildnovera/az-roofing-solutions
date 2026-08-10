import './voice.js';

/* ============================================================================
   A-Z ROOFING SOLUTIONS - site behaviour
   ----------------------------------------------------------------------------
   anime.js driven entrance, scroll reveals, card tilt, magnetic buttons, and
   the call-transcript demo. The voice agent itself lives in ./voice.js and is
   shared with the booking page.
   ========================================================================== */
(async function () {
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $$ = (s, r) => [].slice.call((r || document).querySelectorAll(s));

  const loadAnime = async () => {
    const withTimeout = (p, ms) =>
      Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), ms))]);
    try {
      return await withTimeout(import('https://cdn.jsdelivr.net/npm/animejs@4/+esm'), 2500);
    } catch (e) { /* fall through */ }
    try {
      await withTimeout(new Promise((res, rej) => {
        const s = document.createElement('script');
        s.src = 'https://cdn.jsdelivr.net/npm/animejs@4/dist/bundles/anime.umd.min.js';
        s.onload = res; s.onerror = rej;
        document.head.appendChild(s);
      }), 2500);
      return window.anime || null;
    } catch (e) { return null; }
  };

  const A = reduce ? null : await loadAnime();
  const useAnime = !!(A && A.animate);
  if (useAnime) document.documentElement.classList.add('anime');

  const animate = useAnime ? A.animate : null;
  const createTimeline = useAnime ? A.createTimeline : null;
  const stagger = useAnime ? A.stagger : null;
  // anime v4.1 renamed createSpring() to spring(); support whichever we got.
  const createSpring = useAnime ? (A.spring || A.createSpring) : null;
  const onScroll = useAnime ? A.onScroll : null;
  const utils = useAnime ? A.utils : null;

  const springSoft = () => createSpring({ stiffness: 90, damping: 14, mass: 1 });
  const springSnap = () => createSpring({ stiffness: 140, damping: 12, mass: 1 });

  /* ---------- nav ---------- */
  const nav = document.getElementById('nav');
  const onScrollNav = () => nav.classList.toggle('stuck', window.scrollY > 40);
  onScrollNav();
  window.addEventListener('scroll', onScrollNav, { passive: true });

  /* ---------- hero entrance ---------- */
  // The headline words are the only thing the timeline owns. Everything else
  // in the hero is a plain .reveal handled by the observer below.
  //
  // This split matters: the words start at opacity 0, and anime drives them
  // on requestAnimationFrame. A page opened in a background tab gets its rAF
  // throttled to a stop, so the timeline can freeze halfway and leave the
  // headline permanently invisible. showWords() is the hard floor — if the
  // words are not up shortly after load, CSS puts them up regardless.
  const words = $$('#headline .w');

  // `instant` skips the transition. The failsafe paths below use it on purpose:
  // a CSS transition still needs frames to advance, and the whole reason the
  // failsafe is firing is that frames are not arriving.
  const showWords = (instant) => words.forEach((w) => {
    w.style.transition = instant
      ? 'none'
      : 'transform .8s cubic-bezier(.16,1,.3,1), opacity .8s cubic-bezier(.16,1,.3,1)';
    w.style.transform = 'translateY(0)';
    w.style.opacity = '1';
  });

  // The hidden start state is applied here rather than in the stylesheet, so
  // the headline is only ever hidden by the code that is about to reveal it.
  if (!reduce) words.forEach((w) => { w.style.opacity = '0'; w.style.transform = 'translateY(110%)'; });

  let heroTl = null;
  if (useAnime) {
    heroTl = createTimeline({ defaults: { duration: 900, ease: 'out(3)' } })
      .add(words, { translateY: ['110%', '0%'], opacity: [0, 1], duration: 1000, ease: 'out(4)' },
           stagger(70, { start: 200 }))
      .add('.hero-band img', { scale: [1.04, 1], duration: 2400, ease: 'out(3)' }, 0);
  } else {
    words.forEach((w, i) => {
      w.style.transition = 'transform 1.1s cubic-bezier(.16,1,.3,1), opacity 1.1s cubic-bezier(.16,1,.3,1)';
      w.style.transitionDelay = (0.2 + i * 0.075) + 's';
    });
    requestAnimationFrame(showWords);
  }

  // Failsafe, and the reason the hero can no longer end up blank.
  //
  // Pausing the timeline first is the important part. A frozen timeline is not
  // dead — when frames start arriving again it carries on writing interpolated
  // opacity and transform straight over whatever we just set, which left the
  // first word of the headline stranded at a fifth opacity and pushed down out
  // of its line. Stop it, then set the final values.
  const rescueWords = () => {
    if (!words.some((w) => parseFloat(getComputedStyle(w).opacity) < 0.98)) return;
    if (heroTl) { try { heroTl.pause(); } catch (e) { /* older anime build */ } }
    showWords(true);
  };
  setTimeout(rescueWords, 2400);
  // A tab that was in the background during load gets caught the moment it
  // becomes visible, rather than waiting out its own frozen timeline.
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) setTimeout(rescueWords, 1400);
  });

  /* The nav wordmark used to spin its letters on a loop. A contractor's name
     tumbling forever reads as a glitch, not a flourish, and it could be caught
     mid-rotation on a slow frame — so it is plain type now. */


  /* ---------- scroll reveals ---------- */
  // Every .reveal on the page, hero included — one owner, no gaps. Driven by
  // a plain IntersectionObserver whether or not anime.js loaded.
  const revealables = $$('.reveal');

  const revealNow = (el) => {
    el.classList.add('in');
    // Belt and braces: if a stylesheet ever fails, don't leave content hidden.
    el.style.opacity = '';
    el.style.transform = '';
  };

  // Anything already on screen at load goes up immediately — no waiting on an
  // observer callback for content the visitor is looking at right now.
  revealables.forEach((el) => {
    if (el.getBoundingClientRect().top < window.innerHeight) revealNow(el);
  });

  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => {
        if (e.isIntersecting) { revealNow(e.target); io.unobserve(e.target); }
      });
    }, { rootMargin: '0px 0px -10% 0px', threshold: 0.04 });
    revealables.forEach((el) => { if (!el.classList.contains('in')) io.observe(el); });
  } else {
    revealables.forEach(revealNow);
  }

  // Final guarantee: anything still hidden after 3s becomes visible, with the
  // transition switched off so it does not depend on frames being delivered.
  setTimeout(() => revealables.forEach((el) => {
    if (parseFloat(getComputedStyle(el).opacity) < 0.05) {
      el.style.transition = 'none';
      revealNow(el);
      el.style.opacity = '1';
      el.style.transform = 'none';
    }
  }), 3000);

  // The five stars used to be staggered in by anime. They are five small SVGs
  // in a five-star rating — not worth a code path that can leave them at
  // opacity 0 if a frame never lands. They ride the panel's .reveal now.

  /* ---------- call demo: waveform + transcript ---------- */
  const wave = document.getElementById('wave');
  const script = document.getElementById('script');
  const lines = script ? $$('.line', script) : [];
  const bubbles = $$('#sms .bubble');
  const ctx = wave ? wave.getContext('2d') : null;
  let speaker = 0, playing = false;

  const sizeWave = () => {
    if (!wave) return;
    const r = wave.getBoundingClientRect();
    const d = Math.min(window.devicePixelRatio || 1, 2);
    wave.width = r.width * d; wave.height = r.height * d;
    ctx.setTransform(d, 0, 0, d, 0, 0);
  };
  if (wave) { sizeWave(); window.addEventListener('resize', sizeWave); }

  const drawWave = (t) => {
    if (!ctx) return;
    const w = wave.clientWidth, h = wave.clientHeight;
    ctx.clearRect(0, 0, w, h);
    const bars = Math.floor(w / 7);
    for (let i = 0; i < bars; i++) {
      const p = i / bars;
      // At rest the bars still carry a shape rather than sitting as a row of
      // identical dots, which is what a frozen frame used to look like.
      const env = playing ? Math.sin(p * Math.PI) : 0.3 + Math.sin(p * Math.PI) * 0.22;
      const a = Math.abs(Math.sin(t * 0.004 + i * 0.42) * Math.sin(t * 0.0017 + i * 0.13));
      const amp = (h * 0.42) * env * (0.25 + a * 0.9);
      // Pale blue while Rae is speaking, cool grey while the caller is.
      ctx.fillStyle = speaker === 0 ? 'rgba(127,178,255,.9)' : 'rgba(157,178,201,.62)';
      ctx.fillRect(i * 7 + 2, h / 2 - amp / 2, 3, Math.max(2, amp));
    }
    requestAnimationFrame(drawWave);
  };
  if (ctx) { drawWave(0); requestAnimationFrame(drawWave); }

  let callTl = null, fallbackTimers = [];

  if (useAnime && lines.length) {
    callTl = createTimeline({
      autoplay: false,
      defaults: { duration: 620, ease: 'out(3)' },
      onBegin: () => { playing = true; },
      onComplete: () => { playing = false; }
    });
    lines.forEach((l, i) => {
      callTl.add(l, {
        opacity: [0, 1], y: [10, 0],
        onBegin: () => { speaker = l.classList.contains('caller') ? 1 : 0; }
      }, i === 0 ? 400 : '+=800');
    });
    bubbles.forEach((b, i) => {
      callTl.add(b, { opacity: [0, 1], y: [12, 0], scale: [0.96, 1], ease: springSnap() },
        i === 0 ? '+=900' : '+=800');
    });
  }

  // The transcript is the whole point of this section, and anime drives it on
  // requestAnimationFrame — which a background tab throttles to a halt. Same
  // guarantee as the headline: if the lines are not up by the time the
  // animation should have finished, CSS puts them up.
  let transcriptFailsafe = 0;
  const forceTranscript = () => {
    // Same reasoning as rescueWords(): pause the timeline before overwriting
    // it, or it resumes later and paints its own values back on top.
    if (callTl) { try { callTl.pause(); } catch (e) { /* older anime build */ } }
    lines.forEach((l) => {
      if (parseFloat(getComputedStyle(l).opacity) < 0.9) {
        l.style.transition = 'none';   // see the note on showWords()
        l.style.opacity = '1';
        l.style.transform = 'none';
      }
    });
    playing = false;
  };

  const play = () => {
    clearTimeout(transcriptFailsafe);
    // Clear anything a previous rescue forced on, so a replay starts clean.
    lines.forEach((l) => { l.style.transition = ''; });
    transcriptFailsafe = setTimeout(forceTranscript, 400 + lines.length * 820 + 1500);
    if (useAnime && callTl) { callTl.restart(); return; }
    fallbackTimers.forEach(clearTimeout); fallbackTimers = [];
    lines.forEach((l) => l.classList.remove('in'));
    bubbles.forEach((b) => b.classList.remove('show'));
    playing = true;
    lines.forEach((l, i) => {
      fallbackTimers.push(setTimeout(() => {
        l.classList.add('in');
        speaker = l.classList.contains('caller') ? 1 : 0;
      }, 500 + i * 1400));
    });
    const end = 500 + lines.length * 1400;
    bubbles.forEach((b, i) => fallbackTimers.push(setTimeout(() => b.classList.add('show'), end + 700 + i * 1100)));
    fallbackTimers.push(setTimeout(() => { playing = false; }, end + 900));
  };

  const replayBtn = document.getElementById('replay');
  if (replayBtn) replayBtn.addEventListener('click', play);

  if (script) {
    // Two independent triggers. IntersectionObserver is the nice one, but its
    // callbacks ride the rendering pipeline, so a tab that loads in the
    // background can reach the section without it ever having fired — and the
    // transcript is the only content this section has. The scroll check is the
    // one that cannot be starved.
    let started = false;
    const startOnce = () => {
      if (started) return;
      started = true;
      play();
    };
    const inView = () => {
      const r = script.getBoundingClientRect();
      return r.top < window.innerHeight * 0.85 && r.bottom > 0;
    };
    const check = () => {
      if (started) return;
      if (inView()) { startOnce(); window.removeEventListener('scroll', check); }
    };

    const dio = new IntersectionObserver((es) => {
      es.forEach((e) => { if (e.isIntersecting) { startOnce(); dio.disconnect(); } });
    }, { threshold: 0.35 });
    dio.observe(script);

    window.addEventListener('scroll', check, { passive: true });
    document.addEventListener('visibilitychange', () => { if (!document.hidden) check(); });
    check();
  }

  if (reduce) return;

  /* ---------- magnetic buttons ---------- */
  $$('.magnetic').forEach((el) => {
    let raf = 0, tx = 0, ty = 0, x = 0, y = 0;
    const follow = () => {
      x += (tx - x) * 0.18; y += (ty - y) * 0.18;
      if (useAnime) utils.set(el, { x, y });
      else el.style.transform = 'translate3d(' + x + 'px,' + y + 'px,0)';
      if (Math.abs(tx - x) > 0.2 || Math.abs(ty - y) > 0.2) raf = requestAnimationFrame(follow);
      else raf = 0;
    };
    el.addEventListener('pointermove', (e) => {
      const r = el.getBoundingClientRect();
      tx = (e.clientX - (r.left + r.width / 2)) * 0.28;
      ty = (e.clientY - (r.top + r.height / 2)) * 0.34;
      if (!raf) raf = requestAnimationFrame(follow);
    });
    el.addEventListener('pointerleave', () => {
      if (raf) { cancelAnimationFrame(raf); raf = 0; }
      tx = 0; ty = 0;
      if (useAnime) { animate(el, { x: 0, y: 0, duration: 900, ease: springSnap() }); x = 0; y = 0; }
      else {
        el.style.transition = 'transform .6s cubic-bezier(.16,1,.3,1)';
        el.style.transform = 'translate3d(0,0,0)';
        setTimeout(() => { el.style.transition = ''; }, 600);
        x = 0; y = 0;
      }
    });
  });

  /* ---------- card lift ---------- */
  // Deliberately restrained. These are white cards carrying real photographs
  // of somebody's roof; a big 3D swing reads as a gimmick rather than a trade
  // brochure, so the card lifts a few pixels and tips barely enough to notice.
  $$('.tilt').forEach((card) => {
    const shine = card.querySelector('.shine');
    card.addEventListener('pointermove', (e) => {
      const r = card.getBoundingClientRect();
      const px = (e.clientX - r.left) / r.width;
      const py = (e.clientY - r.top) / r.height;
      const rx = (0.5 - py) * 3.2, ry = (px - 0.5) * 3.2;
      if (useAnime) utils.set(card, { rotateX: rx, rotateY: ry, translateZ: 8 });
      else card.style.transform = 'rotateX(' + rx + 'deg) rotateY(' + ry + 'deg) translateZ(8px)';
      if (shine) { shine.style.setProperty('--sx', px * 100 + '%'); shine.style.setProperty('--sy', py * 100 + '%'); }
    });
    card.addEventListener('pointerleave', () => {
      if (useAnime) animate(card, { rotateX: 0, rotateY: 0, translateZ: 0, duration: 1100, ease: springSoft() });
      else {
        card.style.transition = 'transform .8s cubic-bezier(.16,1,.3,1)';
        card.style.transform = 'rotateX(0) rotateY(0) translateZ(0)';
        setTimeout(() => { card.style.transition = ''; }, 800);
      }
    });
  });

  /* ---------- map embed ---------- */
  // The address sits underneath the iframe as a fallback for blocked embeds.
  // A loading iframe paints transparent, so the two overlap until this fires.
  const mapWrap = document.querySelector('.map');
  const mapFrame = mapWrap && mapWrap.querySelector('iframe');
  if (mapFrame) {
    const settled = () => mapWrap.classList.add('map-loaded');
    if (mapFrame.contentWindow && mapFrame.contentWindow.length) settled();
    mapFrame.addEventListener('load', settled);
  }

  /* ---------- hero band parallax ---------- */
  // The roof photograph under the headline drifts a little slower than the
  // page. The band is clipped, so the image can move inside it without
  // exposing an edge.
  const bandImg = document.querySelector('.hero-band img');
  if (bandImg) {
    let raf = 0;
    window.addEventListener('scroll', () => {
      if (raf) return;
      raf = requestAnimationFrame(() => {
        raf = 0;
        const y = window.scrollY;
        if (y > innerHeight * 1.4) return;
        bandImg.style.objectPosition = '50% ' + (50 + y * 0.02) + '%';
      });
    }, { passive: true });
  }
})();
