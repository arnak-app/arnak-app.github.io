/* Arnak website. No libraries. Without this file the page still reads in full; only the film button and the switches need it. */
(() => {
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)], calm = matchMedia('(prefers-reduced-motion: reduce)').matches, small = matchMedia('(max-width:699px)');
  const lang = document.documentElement.lang, rtl = document.documentElement.dir === 'rtl', A = `${lang === 'en' ? '' : '../'}assets/${lang}/`;

  /* small message, and copying */
  const toast = $('#toast'); let tt; const say = (m) => { toast.textContent = m; toast.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => toast.classList.remove('on'), 3600); };
  for (const b of $$('[data-say]')) b.onclick = () => say(b.dataset.say);
  for (const b of $$('[data-copy]')) b.onclick = async () => {
    let ok = true; try { await navigator.clipboard.writeText(b.dataset.copy); } catch { const a = document.createElement('textarea'); a.value = b.dataset.copy; a.style.cssText = 'position:fixed;opacity:0'; document.body.append(a); a.select(); ok = document.execCommand('copy'); a.remove(); b.focus(); }
    say(ok ? toast.dataset.copied : toast.dataset.failed);
    const w = ok && b.querySelector('[data-done]'); if (w && !b.classList.contains('done')) { const was = w.textContent; w.textContent = w.dataset.done; b.classList.add('done'); setTimeout(() => { w.textContent = was; b.classList.remove('done'); }, 2200); }
  };

  if (!$('video')) return; /* the guide pages need no more than copying */

  /* film: nothing is downloaded until someone presses play. The smaller, newer format first; every browser plays the second */
  const film = $('video'), screen = $('.screen');
  const play = () => {
    if (!$('source', film)) { const wide = innerWidth > 900 && innerWidth * Math.min(devicePixelRatio, 2) > 1400, f = `${film.dataset.src}-${wide ? 1080 : 720}`; for (const [u, t] of [[f + '-av1.mp4', `video/mp4; codecs="av01.0.0${wide ? 8 : 5}M.10, mp4a.40.2"`], [f + '.mp4', 'video/mp4']]) { const s = document.createElement('source'); s.src = u; s.type = t; film.append(s); } film.load(); }
    screen.classList.add('playing'); film.controls = true; film.play().catch(() => {}); film.focus({ preventScroll: true });
  };
  $('.play').onclick = play; film.onended = () => { film.controls = false; screen.classList.remove('playing'); if (document.fullscreenElement) document.exitFullscreen(); film.currentTime = 0; };
  $('[data-play]').onclick = (e) => { e.preventDefault(); $('#film').scrollIntoView({ block: 'center', behavior: calm ? 'auto' : 'smooth' }); play(); };
  let near = false; new IntersectionObserver(([e]) => { if (e.isIntersecting) near = true; else if (near && !film.paused && !document.fullscreenElement && !document.pictureInPictureElement) { near = false; film.pause(); } }).observe(film);

  /* the real app, live. where: the box it fills. o: which copy, what it shows, and the size it is drawn at */
  const mouse = matchMedia('(hover:hover) and (pointer:fine) and (min-width:700px)').matches, frames = new Map(), name = $('#app').getAttribute('aria-label');
  const mount = (where, { app, w = 0, h = 0, ...cfg }) => new Promise((done) => {
    const f = document.createElement('iframe'), size = new ResizeObserver(() => { const k = w ? where.clientWidth / w : 1; f.style.cssText = w ? `width:${w}px;height:${h || Math.ceil(where.clientHeight / k)}px;transform:scale(${k})` : 'width:100%;height:100%'; });
    f.name = JSON.stringify({ cfg: { ...cfg, scale: w ? where.clientWidth / w : 1 } }); f.title = name; f.src = `${lang === 'en' ? '' : '../'}live/${lang}/${app}.html`; const x = { where, f, send: (m) => f.contentWindow && f.contentWindow.postMessage({ arnak: 1, ...m }, '*'), on: () => {}, ready: () => { if (x.ok) return; x.ok = true; where.classList.add('on'); done(x); } };
    frames.set(where, x); size.observe(where); where.append(f); if (cfg.top) where.append($('#status').content.cloneNode(true)); setTimeout(() => done(x), 12000);
  });
  addEventListener('message', (e) => { const m = e.data; if (!m || !m.arnak) return; const x = [...frames.values()].find((y) => y.f.contentWindow === e.source); if (!x) return;
    if (m.ready) x.ready(); if (m.wheel) scrollBy({ top: m.wheel, behavior: 'instant' }); if (m.esc && x.where.closest('dialog')) $('#app').close(); if (m.press) x.where.closest('.livebox,.ba')?.classList.add('used'); x.on(m); });
  /* one at a time, shortly before it comes into view. With a finger, a copy inside the page would catch the scrolling: there a tap opens it */
  let line = Promise.resolve(); const box2 = $$('[data-live]'); document.documentElement.classList.toggle('mouse', mouse);
  if (mouse) { const soon = new IntersectionObserver((es) => es.forEach((e) => { if (!e.isIntersecting) return; soon.unobserve(e.target); line = line.then(() => mount(e.target, JSON.parse(e.target.dataset.live))).then((x) => { if (!x.ok) return; $('.shot', e.target)?.setAttribute('hidden', ''); e.target.closest('.livebox,.ba')?.classList.add('ready'); e.target.dispatchEvent(new CustomEvent('live', { detail: x })); }); }), { rootMargin: '700px 0px' });
    box2.forEach((b) => { soon.observe(b); b.addEventListener('pointerleave', () => frames.get(b)?.send({ idle: 1 })); }); }
  const dlg = $('#app'), stage = $('.stage', dlg); let opened;
  const show = (o) => { opened = o; frames.delete(stage.firstElementChild); stage.replaceChildren(); const d = document.createElement('div'), pocket = o.phone && innerWidth > 700; stage.append(d); d.className = pocket ? 'ph hand' : 'full'; let t = d; if (pocket) { const s = document.createElement('span'); t = document.createElement('div'); t.className = 'glass'; s.append(t); d.append(s); }
    mount(t, { big: 1, ...o, phone: undefined, ...(pocket ? { w: 390, h: 844, top: 47 } : innerWidth > 700 && innerWidth < 1060 ? { w: 1060 } : {}) }); };
  for (const b of $$('[data-open]')) b.addEventListener('click', () => { dlg.showModal(); document.documentElement.style.overflow = 'hidden'; show(JSON.parse(b.dataset.open)); });
  $('#again').onclick = () => show(opened); $('.x', dlg).onclick = () => dlg.close(); stage.onclick = (e) => { if (e.target === stage) dlg.close(); };
  dlg.onclose = () => { document.documentElement.style.overflow = ''; for (const [w] of frames) if (dlg.contains(w)) frames.delete(w); stage.replaceChildren(); };

  /* before and after. A phrase in the request shows its own change */
  const ba = $('.ba'), range = $('input', ba), modes = $$('[data-at]'), bigBa = $('.ba-foot .more'), spots = JSON.parse(ba.dataset.spots), phrases = $$('.spot'), hl = $('.hl', ba), box = $('.ba-in', ba), NAMES = JSON.parse(range.dataset.names); let lit = null;
  const place = () => { // on a phone the picture is cropped: move it so that the change is in view
    ba.style.removeProperty('--px'); const s = lit && spots[lit]; hl.classList.toggle('on', !!s); if (!s) return;
    const w = box.clientWidth, h = box.clientHeight, W = Math.max(w, (h * 1300) / 813), H = Math.max(h, (w * 813) / 1300), x = (s[0] * W) / 100, bw = (s[2] * W) / 100, off = Math.min(W - w, Math.max(0, x + bw / 2 - w / 2)); if (W - w > 1) ba.style.setProperty('--px', (off / (W - w)) * 100 + '%');
    const l = Math.max(4, x - off), r = Math.min(w - 4, x - off + bw); Object.assign(hl.style, { left: l + 'px', width: r - l + 'px', top: (s[1] * H) / 100 + 'px', height: (s[3] * H) / 100 + 'px' });
  };
  const light = (k) => { lit = k; phrases.forEach((p) => p.setAttribute('aria-pressed', String(p.dataset.spot === k))); place(); };
  const at = (v, glide) => { ba.classList.toggle('go', !!glide); ba.style.setProperty('--at', v + '%'); range.value = v; modes.forEach((m) => m.setAttribute('aria-pressed', String(m.dataset.at === String(v)))); range.setAttribute('aria-valuetext', v > 95 ? NAMES[0] : v < 5 ? NAMES[1] : NAMES[2].replace('{n}', Math.round(v))); bigBa.dataset.open = JSON.stringify({ app: v > 50 ? 'installed' : 'personal' }); };
  range.oninput = () => { light(null); at(+range.value); }; modes.forEach((m) => (m.onclick = () => { light(null); at(+m.dataset.at, true); })); at(50); light(null);
  phrases.forEach((p) => (p.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); p.click(); } })); phrases.forEach((p) => (p.onclick = () => { const k = p.dataset.spot, on = lit !== k; halves.forEach((h) => frames.get(h)?.send({ go: 'summary' })); light(on ? k : null); at(on ? 0 : 50, true); if (on) { const r = ba.getBoundingClientRect(); if (r.bottom > innerHeight) scrollBy({ top: Math.min(r.bottom - innerHeight + 20, Math.max(0, $('blockquote').getBoundingClientRect().top - 12)), behavior: calm ? 'auto' : 'smooth' }); } })); addEventListener('resize', place);
  /* both halves show the same page, and the line is dragged by its handle, because everything else can be pressed */
  const halves = $$('.half'), grip = $('.grip'); halves.forEach((h) => h.addEventListener('live', (e) => { e.detail.on = (m) => { if (m.press) light(null); if (m.at) frames.get(halves.find((o) => o !== h))?.send({ go: m.at }); }; }));
  grip.onpointerdown = (e) => { if (!mouse) return; e.preventDefault(); light(null); grip.setPointerCapture(e.pointerId); grip.onpointermove = (m) => { const r = ba.getBoundingClientRect(), v = ((m.clientX - r.left) / r.width) * 100; at(Math.round(Math.min(100, Math.max(0, rtl ? 100 - v : v)) * 10) / 10); }; }; grip.onpointerup = grip.onpointercancel = () => { grip.onpointermove = null; };

  /* one number */
  const total = $('#total'), bar = $('#bar'), digits = $('b', total), nf = new Intl.NumberFormat('en-US'), sum = +total.dataset.v, parts = $$('button', bar); let shown = 0, raf;
  const put = (v) => { shown = v; digits.textContent = nf.format(Math.round(v)); };
  const count = (to, ms) => { cancelAnimationFrame(raf); total.setAttribute('aria-label', total.dataset.mark + nf.format(to)); if (calm) return put(to); const from = shown, t0 = performance.now(); const step = (t) => { const k = Math.min(1, Math.max(0, (t - t0) / ms)); put(k === 1 ? to : from + (to - from) * (1 - (1 - k) ** 4)); if (k < 1) raf = requestAnimationFrame(step); }; raf = requestAnimationFrame(step); };
  parts.forEach((b) => (b.onclick = () => { const on = b.getAttribute('aria-pressed') !== 'true'; parts.forEach((x) => x.setAttribute('aria-pressed', String(on && x === b))); count(on ? +b.dataset.v : sum, 700); }));

  /* tabs: arrows move between them, in the reading direction */
  const tabs = (list, pick) => list.forEach((t, i) => { t.tabIndex = i ? -1 : 0; const go = (x) => { list.forEach((y) => { y.setAttribute('aria-selected', String(x === y)); y.tabIndex = x === y ? 0 : -1; }); const l = x.parentElement; if (l.scrollWidth > l.clientWidth) { const a = l.getBoundingClientRect(), b = x.getBoundingClientRect(); l.scrollBy({ left: b.left + b.width / 2 - a.left - a.width / 2, behavior: calm ? 'auto' : 'smooth' }); } pick(x); };
    t.onclick = () => go(t); t.onkeydown = (e) => { const d = { ArrowRight: rtl ? -1 : 1, ArrowLeft: rtl ? 1 : -1 }[e.key], n = e.key === 'Home' ? list[0] : e.key === 'End' ? list[list.length - 1] : d && list[(i + d + list.length) % list.length]; if (!n) return; e.preventDefault(); n.focus(); go(n); }; });
  /* Explore is a part of Arnak: there the label says only that the figures are invented. The three examples have their own */
  const tag = $('.xbar .tag'), made = tag.textContent;
  tabs($$('.ideas [role=tab]'), (x) => { tag.textContent = x.dataset.label || made; $$('.idea').forEach((p) => p.toggleAttribute('data-off', p.getAttribute('aria-labelledby') !== x.id)); });
  const view = $('#view'), vb = $('.livebox', view), vi = $('img', view), alt = $('[data-alt]').dataset.alt, vt = $$('[data-view]'); let turn = 0;
  const named = (t) => { view.setAttribute('aria-labelledby', t.id); };
  tabs(vt, async (t) => {
    const me = ++turn, n = A + t.dataset.view, app = frames.get(vb); named(t); if (app && app.ok) return app.send({ show: t.dataset.view.split('-')[1] });
    const next = new Image(); next.sizes = vi.sizes; next.srcset = `${n}-1100.webp 1100w, ${n}-1796.webp 1796w`; view.classList.add('sw'); await Promise.all([next.decode().catch(() => {}), new Promise((r) => setTimeout(r, calm ? 0 : 200))]); if (me !== turn) return;
    vi.srcset = next.srcset; vi.alt = alt.replace('{x}', t.textContent); await vi.decode().catch(() => {}); view.classList.remove('sw');
  });
  /* pressing Return, Value or Compare inside the app moves the website's own tabs too */
  vb.addEventListener('live', (e) => { const now = () => vt.find((t) => t.getAttribute('aria-selected') === 'true'); if (now() !== vt[0]) e.detail.send({ show: now().dataset.view.split('-')[1] }); e.detail.on = (m) => { if (!m.tab) return; const t = vt.find((x) => x.dataset.view.endsWith(m.tab)); vt.forEach((x) => { x.setAttribute('aria-selected', String(x === t)); x.tabIndex = x === t ? 0 : -1; }); named(t); }; });

  /* sections arrive once */
  const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); if (e.target === bar) count(sum, 1500); } }), { threshold: 0.12, rootMargin: '0px 0px -6% 0px' });
  if (!calm) put(0); [...$$('.rv'), bar].forEach((e) => io.observe(e));
})();

