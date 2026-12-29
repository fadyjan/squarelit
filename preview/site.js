// squareLit website. The page is complete without this file: it only adds motion and taps.
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const phone = matchMedia('(max-width: 859px)');
const $ = (q, el = document) => el.querySelector(q);
const $$ = (q, el = document) => [...el.querySelectorAll(q)];

/** Runs `before` now and `play` once, when `watch` comes into view. Skips anything already seen. */
function onceSeen(watch, amount, before, play) {
  if (calm.matches || !('IntersectionObserver' in window)) return;
  if (watch.getBoundingClientRect().top < innerHeight) return;
  before();
  const io = new IntersectionObserver(
    (entries) => {
      const e = entries.at(-1);
      // Something taller than the screen may never show `amount` of itself.
      const enough = e.intersectionRatio >= amount || e.intersectionRect.height >= innerHeight * 0.5;
      const passed = e.boundingClientRect.bottom < 0;
      if (!enough && !passed) return;
      io.disconnect();
      play(passed);
    },
    { threshold: [0, 0.1, 0.2, amount, 0.75, 1].sort() },
  );
  io.observe(watch);
}

/* Header: away when scrolling down, back when scrolling up */
{
  const header = $('[data-header]');
  let last = scrollY;
  const update = () => {
    const y = scrollY;
    if (Math.abs(y - last) < 6 && y > 8) return;
    header.classList.toggle('solid', y > 8);
    header.classList.toggle('away', y > last && y > 120 && !header.matches(':focus-within'));
    last = y;
  };
  addEventListener('scroll', update, { passive: true });
  header.addEventListener('focusin', () => header.classList.remove('away'));
  update();
}

/* Sections that only need a class */
for (const el of $$('[data-play]')) {
  onceSeen(
    el.dataset.watch ? $(el.dataset.watch, el) : el,
    Number(el.dataset.play),
    () => el.classList.add('wait'),
    () => el.classList.replace('wait', 'play'),
  );
}

/* Calendar */
{
  const list = $('[data-days]');
  const days = $$('button.day', list);
  const count = $('[data-count]');
  const say = $('[data-say]');
  const done = days.filter((d) => d.classList.contains('on'));
  let timers = [];

  const show = () => { count.textContent = days.filter((d) => d.classList.contains('on')).length; };
  const set = (day, on, pop) => {
    day.classList.toggle('on', on);
    day.classList.toggle('pop', on && pop);
    day.setAttribute('aria-pressed', on);
    show();
  };
  const finish = () => {
    if (!timers.length) return;
    timers.forEach(clearTimeout);
    timers = [];
    done.forEach((d) => set(d, true, false));
  };

  let waiting = false;
  onceSeen(
    list,
    0.35,
    () => { waiting = true; done.forEach((d) => set(d, false)); },
    (passed) => {
      waiting = false;
      if (passed) return done.forEach((d) => set(d, true, false));
      timers = done.map((d, i) =>
        setTimeout(() => {
          set(d, true, true);
          if (i === done.length - 1) timers = [];
        }, 300 + i * 110 + (i === done.length - 1 ? 350 : 0)),
      );
    },
  );

  list.addEventListener('click', (e) => {
    const day = e.target.closest('button.day');
    if (!day) return;
    // A tap during the opening light-up ends it first, so the tap always counts.
    if (waiting) { waiting = false; done.forEach((d) => set(d, true, false)); }
    finish();
    set(day, !day.classList.contains('on'), true);
    say.textContent = `${count.textContent} of 12 days`;
  });
}

/* Colour strips */
{
  const box = $('[data-strips]');
  const strips = $$('.strip', box);
  let hover;
  const open = (strip) => {
    for (const s of strips) {
      s.classList.toggle('open', s === strip);
      s.setAttribute('aria-expanded', s === strip);
    }
    if (phone.matches) box.scrollTo({ left: strip.offsetLeft - box.offsetLeft, behavior: calm.matches ? 'auto' : 'smooth' });
  };
  for (const strip of strips) {
    strip.addEventListener('click', () => open(strip));
    strip.addEventListener('focus', () => { if (strip.matches(':focus-visible')) open(strip); });
    strip.addEventListener('pointerenter', (e) => {
      if (e.pointerType !== 'mouse' || phone.matches) return;
      clearTimeout(hover);
      hover = setTimeout(() => open(strip), 60);
    });
    strip.addEventListener('pointerleave', () => clearTimeout(hover));
    strip.addEventListener('keydown', (e) => {
      const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
      if (!step) return;
      e.preventDefault();
      strips[(strips.indexOf(strip) + step + strips.length) % strips.length].focus();
    });
  }
}

/* Paint: three strokes, a finger on the tip, then the drips */
{
  const box = $('[data-paint]');
  const get = (name) => $$(`[data-${name}]`, box);
  const line = (path) => ({ path, length: path.getTotalLength() });
  const strokes = get('stroke').map(line);
  const shines = get('shine').map(line);
  const drips = get('drip').map(line);
  const [drop] = get('drop');
  const [finger] = get('finger');
  const part = (t, start, length) => Math.min(1, Math.max(0, (t - start) / length));
  const out = (p) => 1 - (1 - p) ** 4;
  const draw = ({ path, length }, p) => {
    path.style.visibility = p > 0 ? 'visible' : 'hidden';
    path.style.strokeDasharray = length;
    path.style.strokeDashoffset = length * (1 - p);
  };
  const frame = (t) => {
    strokes.forEach((s, i) => draw(s, part(t, 300 + i * 420, 420)));
    shines.forEach((s, i) => draw(s, part(t, 400 + i * 420, 420)));
    drips.forEach((s, i) => draw(s, out(part(t, 1560 + i * 120, 700))));
    drop.style.visibility = t >= 2110 ? 'visible' : 'hidden';
    drop.setAttribute('cy', 532 + 40 * part(t, 2110, 400) ** 2);
    const i = Math.min(2, Math.max(0, Math.floor((t - 300) / 420)));
    const tip = strokes[i].path.getPointAtLength(strokes[i].length * part(t, 300 + i * 420, 420));
    finger.setAttribute('cx', tip.x);
    finger.setAttribute('cy', tip.y);
  };
  const last = 2510;
  onceSeen(
    box,
    0.5,
    () => frame(0),
    (passed) => {
      if (passed) return frame(last);
      const start = performance.now();
      requestAnimationFrame(function tick(now) {
        const t = Math.max(0, now - start);
        frame(Math.min(t, last));
        if (t < last) requestAnimationFrame(tick);
      });
    },
  );
}

/* Email form */
{
  const form = $('[data-signup]');
  const fields = $('.fields', form);
  const input = $('input', form);
  const button = $('button', form);
  const note = $('.form-note', form);
  const sent = $('.sent', form);
  const label = button.textContent;
  let busy = false;

  const tell = (text, bad = false) => {
    note.textContent = text;
    if (bad) input.setAttribute('aria-invalid', 'true');
    else input.removeAttribute('aria-invalid');
  };
  const setBusy = (on) => {
    busy = on;
    button.style.minWidth = on ? `${button.offsetWidth}px` : '';
    button.setAttribute('aria-disabled', on);
    input.readOnly = on;
    if (on) button.textContent = 'Sending...';
  };

  input.addEventListener('input', () => tell(''));
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (busy) return;
    const email = input.value.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
      tell(email ? 'That email looks unfinished. Check it and try again.' : 'Type your email first.', true);
      input.focus();
      return;
    }
    const url = form.dataset.endpoint;
    if (!url) {
      tell("Sign-ups aren't open yet, so nothing was sent. Come back soon.");
      return;
    }
    tell('');
    setBusy(true);
    try {
      const body = new FormData();
      body.set('email', email);
      const answer = await fetch(url, { method: 'POST', body, headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(12000) });
      if (!answer.ok) throw new Error(String(answer.status));
      setBusy(false);
      fields.hidden = true;
      sent.hidden = false;
      sent.focus();
    } catch {
      setBusy(false);
      button.textContent = 'Try again';
      tell("That didn't go through. Your email is still here.", true);
      return;
    }
    button.textContent = label;
  });
}
