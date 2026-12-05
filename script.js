/* «Папа Кейк» — логика страницы. Без библиотек. */
(() => {
  const root = document.documentElement;
  const reduceMQ = matchMedia('(prefers-reduced-motion: reduce)');
  const MOTION_KEY = 'pk-motion';

  /* ---------- Пауза анимаций (WCAG 2.2.2) ---------- */
  const pauseBtns = document.querySelectorAll('[data-motion-toggle]');
  const setPaused = (paused) => {
    root.classList.toggle('motion-paused', paused);
    pauseBtns.forEach((b) => {
      b.textContent = paused ? 'Включить анимацию' : 'Остановить анимацию';
    });
    try { localStorage.setItem(MOTION_KEY, paused ? 'paused' : 'on'); } catch (e) { /* приватный режим */ }
  };
  let stored = null;
  try { stored = localStorage.getItem(MOTION_KEY); } catch (e) { /* ignore */ }
  setPaused(stored === 'paused');
  pauseBtns.forEach((b) => b.addEventListener('click', () => setPaused(!root.classList.contains('motion-paused'))));
  const motionOK = () => !reduceMQ.matches && !root.classList.contains('motion-paused');

  /* ---------- Открыто / закрыто (время Москвы) ---------- */
  // Зимний режим с 24.11.2026 (пост VK): пн–пт 8:00–19:00, сб–вс 9:00–19:00.
  const HOURS = { 0: [9, 19], 1: [8, 19], 2: [8, 19], 3: [8, 19], 4: [8, 19], 5: [8, 19], 6: [9, 19] };
  const mskNow = () => {
    const parts = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Europe/Moscow', weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
    }).formatToParts(new Date());
    const get = (t) => parts.find((p) => p.type === t).value;
    const wd = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(get('weekday'));
    return { wd, h: Number(get('hour')), m: Number(get('minute')) };
  };
  const pad = (n) => String(n).padStart(2, '0');
  const statusText = () => {
    const { wd, h, m } = mskNow();
    const [open, close] = HOURS[wd];
    const mins = h * 60 + m;
    if (mins >= open * 60 && mins < close * 60) {
      return { open: true, text: `Сейчас ${pad(h)}:${pad(m)} — открыто до ${close}:00` };
    }
    if (mins < open * 60) return { open: false, text: `Сейчас закрыто — откроемся в ${open}:00` };
    const next = (wd + 1) % 7;
    return { open: false, text: `Сейчас закрыто — откроемся завтра в ${HOURS[next][0]}:00` };
  };
  const statusEls = document.querySelectorAll('[data-status]');
  const renderStatus = () => {
    const s = statusText();
    statusEls.forEach((el) => {
      el.querySelector('[data-status-text]').textContent = s.text;
      el.classList.toggle('is-open', s.open);
      el.classList.toggle('is-closed', !s.open);
    });
  };
  if (statusEls.length) { renderStatus(); setInterval(renderStatus, 30000); }

  /* ---------- Цвет фона по разделам ---------- */
  const bgSections = document.querySelectorAll('[data-bg]');
  if (bgSections.length && 'IntersectionObserver' in window) {
    const bgIO = new IntersectionObserver((entries) => {
      entries.forEach((e) => {
        if (e.isIntersecting) {
          root.style.setProperty('--page-bg', e.target.dataset.bg);
          root.dataset.theme = e.target.dataset.theme || 'light';
        }
      });
    }, { rootMargin: '-48% 0px -48% 0px' });
    bgSections.forEach((s) => bgIO.observe(s));
  }

  /* ---------- Шапка: плашка после первого экрана ---------- */
  const header = document.querySelector('.site-header');
  const hero = document.querySelector('.hero');
  if (header && hero && 'IntersectionObserver' in window) {
    new IntersectionObserver(([e]) => header.classList.toggle('is-solid', !e.isIntersecting), {
      rootMargin: '-80px 0px 0px 0px',
    }).observe(hero.querySelector('.hero-sentinel') || hero);
  }

  /* ---------- Появление при прокрутке: запасной вариант ---------- */
  // Где есть scroll-driven animations, всё делает CSS. Иначе — IntersectionObserver.
  const sdaSupported = CSS.supports('(animation-timeline: view()) and (animation-range: entry)');
  if (!sdaSupported && !reduceMQ.matches && 'IntersectionObserver' in window) {
    root.classList.add('js-reveal');
    const revIO = new IntersectionObserver((entries) => {
      entries.forEach((e) => {
        if (e.isIntersecting) { e.target.classList.add('is-in'); revIO.unobserve(e.target); }
      });
    }, { threshold: 0.15 });
    document.querySelectorAll('[data-reveal]').forEach((el) => revIO.observe(el));
  }

  /* ---------- Вкладки меню ---------- */
  const tablist = document.querySelector('[role="tablist"]');
  if (tablist) {
    const tabs = [...tablist.querySelectorAll('[role="tab"]')];
    const activate = (tab, focus = true) => {
      tabs.forEach((t) => {
        const on = t === tab;
        t.setAttribute('aria-selected', String(on));
        t.tabIndex = on ? 0 : -1;
        const panel = document.getElementById(t.getAttribute('aria-controls'));
        panel.hidden = !on;
        if (on) {
          panel.classList.remove('play');
          void panel.offsetWidth; // перезапуск анимации карточек
          panel.classList.add('play');
        }
      });
      if (focus) tab.focus();
    };
    tabs.forEach((t) => t.addEventListener('click', () => activate(t, false)));
    tablist.addEventListener('keydown', (e) => {
      const i = tabs.indexOf(document.activeElement);
      if (i < 0) return;
      let n = null;
      if (e.key === 'ArrowRight') n = (i + 1) % tabs.length;
      if (e.key === 'ArrowLeft') n = (i - 1 + tabs.length) % tabs.length;
      if (e.key === 'Home') n = 0;
      if (e.key === 'End') n = tabs.length - 1;
      if (n !== null) { e.preventDefault(); activate(tabs[n]); }
    });
    // карточки первой вкладки анимируются, когда меню доезжает до экрана
    const firstPanel = document.getElementById(tabs[0].getAttribute('aria-controls'));
    if ('IntersectionObserver' in window) {
      const mIO = new IntersectionObserver(([e]) => {
        if (e.isIntersecting) { firstPanel.classList.add('play'); mIO.disconnect(); }
      }, { threshold: 0.1 });
      mIO.observe(tablist);
    } else {
      firstPanel.classList.add('play');
    }
  }

  /* ---------- Лента «Витрина»: по кругу, сама медленно едет ---------- */
  const strip = document.querySelector('.strip');
  if (strip) {
    const track = strip.querySelector('.strip-track');
    const prev = strip.querySelector('[data-dir="prev"]');
    const next = strip.querySelector('[data-dir="next"]');
    const playBtn = strip.querySelector('[data-strip-play]');
    const status = strip.querySelector('[role="status"]');
    const slides = [...track.children];
    const N = slides.length;
    // Копия ленты в хвосте: доехав до неё, незаметно прыгаем назад на ширину ленты.
    slides.forEach((s) => {
      const c = s.cloneNode(true);
      ['role', 'aria-roledescription', 'aria-label'].forEach((a) => c.removeAttribute(a));
      c.setAttribute('aria-hidden', 'true');
      c.inert = true;
      track.append(c);
    });
    const all = [...track.children];
    const loopW = () => all[N].offsetLeft - all[0].offsetLeft;
    const wrap = (backward = false) => {
      const w = loopW();
      if (track.scrollLeft >= w - 1) track.scrollLeft -= w;
      else if (backward && track.scrollLeft < 2) track.scrollLeft += w;
    };
    const nearest = () => {
      const tr = track.getBoundingClientRect();
      const pad = parseFloat(getComputedStyle(track).paddingLeft);
      let best = 0; let bestD = Infinity;
      all.forEach((s, i) => {
        const d = Math.abs(s.getBoundingClientRect().left - tr.left - pad);
        if (d < bestD) { bestD = d; best = i; }
      });
      return best;
    };

    // --- автопрокрутка ---
    const SPEED = 30; // пикселей в секунду
    let userPaused = false;
    let inView = false;
    let holdUntil = 0;
    let autoOn = false;
    let pos = 0;
    let lastT = 0;
    let raf = 0;
    const hold = (ms = 4000) => {
      holdUntil = performance.now() + ms;
      if (autoOn) { autoOn = false; track.classList.remove('is-auto'); }
    };
    const canRun = () => motionOK() && !userPaused && inView && !document.hidden
      && performance.now() >= holdUntil && !strip.querySelector(':focus-visible');
    const frame = (t) => {
      raf = requestAnimationFrame(frame);
      if (!canRun()) { lastT = 0; return; }
      if (!autoOn) { autoOn = true; track.classList.add('is-auto'); pos = track.scrollLeft; }
      if (lastT) {
        // ленту сдвинул кто-то другой (поиск по странице, клавиатура) — продолжаем оттуда
        if (Math.abs(track.scrollLeft - pos) > 4) pos = track.scrollLeft;
        pos += (SPEED * Math.min(t - lastT, 50)) / 1000;
        const w = loopW();
        if (pos >= w) pos -= w;
        track.scrollLeft = pos;
      }
      lastT = t;
    };
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(([e]) => {
        inView = e.isIntersecting;
        cancelAnimationFrame(raf);
        if (inView) raf = requestAnimationFrame(frame);
      }).observe(track);
    }
    // Наведение мышкой ленту НЕ останавливает (так решил заказчик демо).
    // Ждём только, когда ленту листают сами: пальцем или горизонтальной прокруткой.
    track.addEventListener('pointerdown', (e) => { if (e.pointerType !== 'mouse') hold(5000); });
    track.addEventListener('touchstart', () => hold(5000), { passive: true });
    track.addEventListener('wheel', (e) => { if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) hold(4000); }, { passive: true });
    track.addEventListener('keydown', () => hold(6000));

    // кнопка паузы (WCAG 2.2.2) — видна, только когда движение разрешено
    const syncPlay = () => {
      if (!playBtn) return;
      playBtn.hidden = !motionOK();
      playBtn.dataset.state = userPaused ? 'paused' : 'playing';
      playBtn.setAttribute('aria-label', userPaused ? 'Запустить прокрутку фото' : 'Остановить прокрутку фото');
    };
    if (playBtn) playBtn.addEventListener('click', () => { userPaused = !userPaused; syncPlay(); });
    new MutationObserver(syncPlay).observe(root, { attributes: true, attributeFilter: ['class'] });
    reduceMQ.addEventListener('change', syncPlay);
    syncPlay();

    // --- стрелки ---
    let announceIdx = -1;
    const go = (dir) => {
      hold(6000);
      wrap(dir < 0);
      const i = Math.max(0, nearest() + dir);
      const tr = track.getBoundingClientRect();
      const pad = parseFloat(getComputedStyle(track).paddingLeft);
      announceIdx = i % N;
      track.scrollBy({ left: all[i].getBoundingClientRect().left - tr.left - pad, behavior: motionOK() ? 'smooth' : 'auto' });
    };
    prev.addEventListener('click', () => go(-1));
    next.addEventListener('click', () => go(1));
    const settle = () => {
      if (autoOn) return;
      wrap();
      if (announceIdx >= 0) status.textContent = `Фото ${announceIdx + 1} из ${N}`;
      announceIdx = -1;
    };
    if ('onscrollend' in window) {
      track.addEventListener('scrollend', settle);
    } else {
      let t; track.addEventListener('scroll', () => { clearTimeout(t); t = setTimeout(settle, 120); }, { passive: true });
    }
  }

  /* ---------- Параллакс наклеек за курсором (только мышь) ---------- */
  const scene = document.querySelector('.hero-scene');
  if (scene && matchMedia('(pointer: fine)').matches) {
    let raf = 0; let tx = 0; let ty = 0;
    scene.closest('.hero').addEventListener('pointermove', (e) => {
      if (!motionOK()) return;
      const r = scene.getBoundingClientRect();
      tx = ((e.clientX - (r.left + r.width / 2)) / r.width);
      ty = ((e.clientY - (r.top + r.height / 2)) / r.height);
      if (!raf) {
        raf = requestAnimationFrame(() => {
          scene.style.setProperty('--px', tx.toFixed(3));
          scene.style.setProperty('--py', ty.toFixed(3));
          raf = 0;
        });
      }
    });
    scene.closest('.hero').addEventListener('pointerleave', () => {
      scene.style.setProperty('--px', 0);
      scene.style.setProperty('--py', 0);
    });
  }

  /* ---------- Человечек машет по нажатию ---------- */
  const mascot = document.querySelector('.mascot');
  if (mascot) {
    const wave = () => {
      if (!motionOK()) return;
      mascot.classList.remove('wave-now');
      void mascot.getBoundingClientRect();
      mascot.classList.add('wave-now');
    };
    mascot.addEventListener('click', wave);
    mascot.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); wave(); } });
    mascot.addEventListener('animationend', (e) => { if (e.animationName === 'wave-big') mascot.classList.remove('wave-now'); });
  }
})();
