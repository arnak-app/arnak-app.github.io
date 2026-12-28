/* ---------- navigation (listener only: sets hidden and class) ---------- */
(function () {
  for (const m of [...window.ArnakModules.LIST, { id: 'explore', name: $t('explore.menu'), own: true }]) if (m.own) { const p = document.createElement('section'), b = document.createElement('div'); p.className = 'mn-page'; p.id = m.id; p.hidden = true; p.setAttribute('aria-label', m.name); b.className = 'my-page'; p.append(b); document.querySelector('.mn-main').append(p); }
  function go(id) {
    if (!window.ArnakModules.active(id)) id = 'summary';
    document.querySelectorAll('.mn-page').forEach((s) => { s.hidden = s.id !== id; });
    document.querySelectorAll('#sum-pick').forEach((p) => { p.hidden = id !== 'summary'; });
    document.querySelectorAll('.mn-nav').forEach((b) => { b.classList.toggle('on', b.dataset.go === id); b.setAttribute('aria-current', b.dataset.go === id ? 'page' : 'false'); });
    try { dash.setLink(id); } catch (e) {}
    if (window.innerWidth <= 640) { const m = document.querySelector('.mn'); if (m) m.scrollIntoView({ block: 'start' }); }
    document.dispatchEvent(new CustomEvent('mn:go', { detail: id }));
  }
  document.querySelectorAll('.mn-nav').forEach((b) => b.addEventListener('click', () => go(b.dataset.go)));
  document.querySelectorAll('#s-all').forEach((b) => b.addEventListener('click', () => go('bank')));
  /* phone tab bar: liquid glass lens (spring slide, lifts while pressed, drag across tabs to switch) */
  (() => {
    const bar = document.querySelector('.mn-side'); if (!bar) return;
    const phone = matchMedia('(max-width:640px)'), calm = matchMedia('(prefers-reduced-motion: reduce)');
    const lens = document.createElement('div'); lens.className = 'mn-lens'; lens.setAttribute('aria-hidden', 'true'); bar.prepend(lens);
    const tabs = () => [...bar.querySelectorAll('.mn-nav')].filter((t) => t.offsetWidth > 0);
    const P = { x: 0, vx: 0, tx: 0, lift: 0, vl: 0, tl: 0, w: 0, drag: false, ready: false };
    let raf = 0, last = 0;
    const centers = () => { const b = bar.getBoundingClientRect(); return tabs().map((t) => { const r = t.getBoundingClientRect(); return r.left - b.left + r.width / 2; }); };
    const slotW = () => { const t = tabs()[0]; return t ? t.getBoundingClientRect().width : 0; };
    const paint = () => {
      const k = Math.max(0, Math.min(1, P.lift)), sp = calm.matches ? 0 : Math.min(1, Math.abs(P.vx) / 1150);
      const sx = (1 + 0.18 * k) * (1 + sp * 0.28 * k), sy = (1 + 0.16 * k) * (1 - sp * 0.12 * k);
      lens.style.width = P.w + 'px';
      lens.style.transform = 'translate3d(' + (P.x - P.w / 2).toFixed(2) + 'px,0,0) scale(' + sx.toFixed(3) + ',' + sy.toFixed(3) + ')';
      lens.style.setProperty('--lift', k.toFixed(3));
    };
    const loop = (now) => {
      const dt = Math.min(0.032, Math.max(0.001, (now - (last || now)) / 1000)); last = now;
      const ks = P.drag ? 540 : 280, kd = P.drag ? 31 : 20.5;
      P.vx += ((P.tx - P.x) * ks - P.vx * kd) * dt; P.x += P.vx * dt;
      const ls = P.tl > P.lift ? 420 : 280, ld = P.tl > P.lift ? 23 : 22;
      P.vl += ((P.tl - P.lift) * ls - P.vl * ld) * dt; P.lift = Math.max(0, P.lift + P.vl * dt);
      paint();
      if (!P.drag && Math.abs(P.tx - P.x) < 0.06 && Math.abs(P.vx) < 0.35 && Math.abs(P.tl - P.lift) < 0.002 && Math.abs(P.vl) < 0.015) { P.x = P.tx; P.vx = 0; P.lift = P.tl; P.vl = 0; paint(); raf = 0; return; }
      raf = requestAnimationFrame(loop);
    };
    const kick = () => { if (calm.matches) { P.x = P.tx; P.lift = P.drag ? 0 : P.tl; P.vx = 0; paint(); return; } if (!raf) { last = 0; raf = requestAnimationFrame(loop); } };
    const toActive = (instant) => {
      if (!phone.matches) return;
      const i = tabs().findIndex((t) => t.classList.contains('on')); const c = centers()[i]; if (c == null) return;
      P.w = slotW(); P.tx = c;
      if (instant || !P.ready) { P.x = c; P.vx = 0; P.ready = true; paint(); } else kick();
    };
    const nearest = (x) => { const cs = centers(); let best = 0; cs.forEach((c, i) => { if (Math.abs(c - x) < Math.abs(cs[best] - x)) best = i; }); return best; };
    let g = null, lifted = 0;
    bar.addEventListener('pointerdown', (e) => {
      if (!phone.matches) return;
      const b = bar.getBoundingClientRect(), cs = centers(), i = nearest(e.clientX - b.left);
      g = { x0: e.clientX, start: cs[i], moved: false, id: e.pointerId };
      P.drag = true; P.tl = calm.matches ? 0 : 1; P.tx = cs[i]; clearTimeout(lifted); kick();
    });
    bar.addEventListener('pointermove', (e) => {
      if (!g || e.pointerId !== g.id) return;
      const dx = e.clientX - g.x0; if (!g.moved && Math.abs(dx) <= 3) return;
      if (!g.moved) { g.moved = true; try { bar.setPointerCapture(e.pointerId); } catch (err) {} }
      const cs = centers(), lo = Math.min(...cs), hi = Math.max(...cs); let x = g.start + dx;
      if (x < lo) x = lo - 14 * (1 - Math.exp(-(lo - x) / 42)); else if (x > hi) x = hi + 14 * (1 - Math.exp(-(x - hi) / 42));
      P.tx = x; kick();
    });
    const up = (e) => {
      if (!g) return; const moved = g.moved; g = null; P.drag = false;
      if (moved) { const i = nearest(P.tx + P.vx * 0.03); const t = tabs()[i]; P.tl = 0; if (t) t.click(); toActive(); }
      else { lifted = setTimeout(() => { P.tl = 0; kick(); }, 210); }
      kick();
    };
    bar.addEventListener('pointerup', up); bar.addEventListener('pointercancel', up);
    document.addEventListener('mn:go', () => toActive());
    window.addEventListener('resize', () => toActive(true));
    if (phone.addEventListener) phone.addEventListener('change', () => { P.ready = false; toActive(true); });
    requestAnimationFrame(() => toActive(true));
  })();

  // desktop: size the app to the window so the page itself never scrolls (listener only sets class and style)
  const mnEl = document.querySelector('.mn');
  const fit = () => {
    if (!mnEl) return;
    const on = window.innerWidth > 860;
    mnEl.classList.toggle('fit', on);
    mnEl.style.height = on ? Math.max(560, window.innerHeight - (mnEl.getBoundingClientRect().top + window.scrollY)) + 'px' : '';
  };
  window.addEventListener('resize', fit); fit();
  const h = (location.hash || '').replace('#', '');
  if (window.ArnakModules.active(h)) go(h);
  window.MN_VIEW = { cash: 'saving', buyMonth: null, card: null, trips: true, cat: null, bankCat: null, range: window.ArnakSettings.get('inv.range'), split: 'value', af: matchMedia('(max-width:860px)').matches ? 'all' : 'port' };
  matchMedia('(max-width:860px)').addEventListener('change', (q) => { window.MN_VIEW.af = q.matches ? (document.querySelector('[data-af].on') || {}).getAttribute?.('data-af') || 'all' : 'port'; dash.draw('assets_rows'); });
  const seg = (attr, key, draws) => document.querySelectorAll('[' + attr + ']').forEach((b) => b.addEventListener('click', () => {
    window.MN_VIEW[key] = b.getAttribute(attr);
    document.querySelectorAll('[' + attr + ']').forEach((x) => { x.classList.toggle('on', x === b); x.setAttribute('aria-selected', String(x === b)); });
    draws.forEach((n) => dash.draw(n));
  }));
  seg('data-split', 'split', ['split']); seg('data-af', 'af', ['assets_rows']);
  const fl = document.getElementById('full-list');
  if (fl) fl.addEventListener('click', () => { const a = document.getElementById('assets'); if (a) a.scrollIntoView({ behavior: 'smooth', block: 'start' }); });
  const pl = document.querySelector('#portfolio .mn-pl');
  if (pl && window.ResizeObserver) { let lw = 0, lh = 0; new ResizeObserver((es) => { const r = es[0].contentRect; if (Math.abs(r.width - lw) > 2 || Math.abs(r.height - lh) > 2) { lw = r.width; lh = r.height; dash.draw('pf_chart'); } }).observe(pl); }
  const ph = document.querySelector('#pen-hist .ph-chart');
  if (ph && window.ResizeObserver) { let pw = 0, phh = 0; new ResizeObserver((es) => { const r = es[0].contentRect; if (Math.abs(r.width - pw) > 2 || Math.abs(r.height - phh) > 2) { pw = r.width; phh = r.height; dash.draw('ph_chart'); } }).observe(ph); }
  /* motion helpers: reveal/conceal with transform+opacity (or height for lists), interruptible */
  window.mnMove = (() => {
    const EASE = 'cubic-bezier(0.23, 1, 0.32, 1)';
    const calm = () => window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    const stop = (el) => { if (el._mv) { el._mv.onfinish = null; el._mv.cancel(); el._mv = null; } };
    const run = (el, frames, ms, done) => {
      stop(el); if (!el.animate) { done && done(); return; }
      const a = el.animate(frames, { duration: ms, easing: EASE }); el._mv = a;
      a.onfinish = () => { el._mv = null; done && done(); };
    };
    const drop = (el, show, done) => run(el, calm() ? [{ opacity: show ? 0 : 1 }, { opacity: show ? 1 : 0 }]
      : show ? [{ opacity: 0, transform: 'translateY(-6px)' }, { opacity: 1, transform: 'none' }] : [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateY(-6px)' }], show ? 200 : 150, done);
    const fold = (el, show, done) => {
      const cs = getComputedStyle(el), px = (v) => parseFloat(v) || 0;
      const pt = px(cs.paddingTop), pb = px(cs.paddingBottom), mb = px(cs.marginBottom), mh = px(cs.maxHeight) || Infinity;
      const box = el.getBoundingClientRect().height, inner = cs.boxSizing === 'border-box' ? box : box - pt - pb - px(cs.borderTopWidth) - px(cs.borderBottomWidth);
      const h = Math.min(inner, mh), ov = el.style.overflow; el.style.overflow = 'hidden';
      const end = () => { el.style.overflow = ov; done && done(); };
      if (calm()) return run(el, [{ opacity: show ? 0 : 1 }, { opacity: show ? 1 : 0 }], 150, end);
      const shut = { height: '0px', paddingTop: '0px', paddingBottom: '0px', marginBottom: '0px', opacity: 0 };
      const open = { height: h + 'px', paddingTop: pt + 'px', paddingBottom: pb + 'px', marginBottom: mb + 'px', opacity: 1 };
      run(el, show ? [shut, open] : [open, shut], show ? 220 : 160, end);
    };
    return { drop, fold, stop };
  })();
  const yt = document.getElementById('y-trips');
  if (yt) yt.addEventListener('click', () => { window.MN_VIEW.trips = !window.MN_VIEW.trips; window.MN_VIEW.cat = null; yt.setAttribute('aria-pressed', String(window.MN_VIEW.trips)); dash.draw('y_pie'); dash.draw('y_top'); dash.draw('y_trip_label'); dash.draw('y_cat_title'); dash.draw('y_cat_sum'); dash.draw('y_cat_rows'); });
  document.querySelectorAll('[data-cash]').forEach((b) => b.addEventListener('click', () => {
    window.MN_VIEW.cash = b.dataset.cash;
    document.querySelectorAll('[data-cash]').forEach((x) => x.classList.toggle('on', x === b));
    dash.draw('cash_chart'); dash.draw('cash_total'); dash.draw('cash_caption'); dash.draw('cash_hint');
  }));
  const sh = document.getElementById('hsheet'); let lastFocus = null;
  const lock = (on) => { document.documentElement.classList.toggle('mn-locked', on); document.body.classList.toggle('mn-locked', on); };
  /* the windows on top of the page (details, performance). CSS moves them, so opening again halfway turns the same movement around. quick = from the keyboard: gone at once */
  window.mnSheet = {
    show(w) { clearTimeout(w._shut); w.classList.remove('closing'); w.hidden = false; },
    hide(w, quick) {
      const end = () => { clearTimeout(w._shut); w.hidden = true; w.classList.remove('closing'); };
      if (quick || matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.classList.contains('mn-calm')) { end(); return; }
      w.classList.add('closing'); w._shut = setTimeout(end, innerWidth < 700 ? 250 : 210);
    },
  };
  window.mnOpen = (key) => {
    lastFocus = document.activeElement; window.MN_VIEW.sheet = key; window.MN_VIEW.hsRange = window.MN_VIEW.hsRange || {};
    window.mnSheet.show(sh); lock(true); dash.draw('hsheet');
    const sc = document.getElementById('hs-scroll'); if (sc) sc.scrollTop = 0;
    const x = sh.querySelector('.mn-sheet-x'); if (x) x.focus();
  };
  const close = (quick) => {
    if (sh.hidden || (sh.classList.contains('closing') && !quick)) return; if (sh.classList.contains('closing')) { window.mnSheet.hide(sh, true); return; }
    lock(false); window.MN_VIEW.sheet = null; if (lastFocus && lastFocus.focus) lastFocus.focus();
    window.mnSheet.hide(sh, quick);
  };
  sh.querySelectorAll('[data-close]').forEach((c) => c.addEventListener('click', () => close(false)));
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(true); });
  const rb = document.getElementById('refresh-prices');
  if (rb) rb.addEventListener('click', () => { dash.refresh('live_prices'); dash.refresh('investments'); });
})();

;
/* ---------- loaders: Google Sheets ranges into rows ---------- */
function mnValues(answer) {
  let a = typeof answer === 'string' ? JSON.parse(answer) : answer;
  if (Array.isArray(a) && a[0] && a[0].text) a = JSON.parse(a[0].text);
  if (a && a.error) throw new Error(a.error.message || String(a.error));
  return (a && a.values) || [];
}
window.mnValues = mnValues;
/* settings an installation may leave out */
window.ARNAK_ME = Object.assign({ passThrough: /(?!)/, cards: {}, places: { P: {}, KW: [], ONLINE: [] }, placeDefaults: {} }, window.ARNAK_ME);
window.mnNum = (s) => window.ArnakRead.number(s, window.ArnakText.read);
/* an amount of money in the currency of the Sheet. '€50' in a dollar Sheet is not 50 dollars: it is left out and said so. Checked only when the owner set a region */
window.mnMoney = (s) => (window.ArnakText.read.dates && window.ArnakMoney.contradicts(s, window.ArnakText.currency) ? null : window.mnNum(s));
/* a date of the Sheet as 2026-12-31. A time after it stays. Another way of writing is read only when the owner set a region */
window.mnDay = (s) => { const v = String(s == null ? '' : s); return /^\d{4}-\d{2}-\d{2}/.test(v) ? v : window.ArnakText.read.dates ? window.ArnakRead.date(v, window.ArnakText.read.order) : ''; };
/* the same, without a time after it */
window.mnDate = (s) => window.mnDay(s).replace(/^(\d{4}-\d{2}-\d{2})[T ].*$/, '$1');
/* the time of a day in minutes: 9:05, 14:30, 9:05 PM, or a Sheet's own part of a day. Text would put 9:05 after 14:30. null: no time */
window.mnMinutes = (v) => {
  if (typeof v === 'number') return v >= 0 && v < 1 ? v * 1440 : null; const m = /(\d{1,2})[:.](\d{2})(?:[:.](\d{2}))?\s*(am|pm)?/i.exec(String(v == null ? '' : v).replace(/([ap])\.m\./i, '$1m')); if (!m || (/^0?\.\d+$/.test(String(v).trim()))) { const n = Number(v); return v && n >= 0 && n < 1 ? n * 1440 : null; }
  let h = +m[1]; if (m[4]) h = (h % 12) + (/pm/i.test(m[4]) ? 12 : 0); return h < 24 && +m[2] < 60 ? h * 60 + +m[2] + (+m[3] || 0) / 60 : null;
};
/* rows of the Bank tab, the oldest first: by day, then by time. A row without a time belongs beside the one written before it, and many write the newest on top, some with new rows at the bottom: the days above and below in the tab (all) show the way each day runs, else the whole tab does. A date may hold a time of its own */
window.mnInOrder = (rows, all = rows) => {
  const day = (r) => String(r.date).slice(0, 10), time = (r) => window.mnMinutes(r.time) ?? window.mnMinutes(String(r.date).slice(10)), typed = all.filter((r) => !r.book).sort((a, b) => (a.row || 0) - (b.row || 0)), way = new Map(), vote = (d, n) => way.set(d, (way.get(d) || 0) + n);
  let up = 0; for (let i = 1; i < typed.length; i++) { const a = typed[i - 1], b = typed[i], x = time(a), y = time(b), s = day(a) !== day(b) ? (day(a) < day(b) ? 1 : -1) : x != null && y != null ? Math.sign(y - x) : 0; up += s; if (s) { vote(day(a), s); if (day(a) !== day(b)) vote(day(b), s); } }
  const place = (r) => (!r.book && (way.get(day(r)) || up) < 0 ? -1 : 1) * (r.row || 0), at = new Map(), last = new Map(); for (const r of [...rows].sort((a, b) => place(a) - place(b))) { const t = time(r) ?? last.get(day(r)) ?? -1; at.set(r, t); last.set(day(r), t); }
  return [...rows].sort((a, b) => (day(a) < day(b) ? -1 : day(a) > day(b) ? 1 : at.get(a) - at.get(b) || place(a) - place(b)));
};
/* rows with something written that can't be read: they are left out, and said so (mnUnread) */
window.mnUnread = {};
/* the ones of them that belong in a total, by day: that total is partial (mnLost) */
window.mnUnreadIn = {};
/* all: every row of the tab in its order. A row whose own day can't be read leaves the month of the rows around it partial, and any month between them: which one it belongs to isn't known. After the newest row it may be any month since. A sum without a name (Total) is no payment */
function mnGone(tab, rows, kind, all) {
  const day = (r) => (r && /^\d{4}-\d{2}-\d{2}/.test(r.date) ? String(r.date).slice(0, 10) : ''), near = (i, by) => { for (let k = i + by; k >= 0 && k < all.length; k += by) if (day(all[k])) return day(all[k]); return ''; }, today = window.$today(), top = all.map(day).filter((d) => d <= today).sort().pop() || '';
  window.mnUnreadIn[tab] = rows.flatMap((r) => { const own = day(r); if (own) return [[r, own]]; if (r.amount == null || !String(r.merchant || r.from || r.what || r.category || r.type || '').trim()) return []; const i = all.indexOf(r), l = [near(i, -1), near(i, 1)].filter(Boolean).map((d) => (d > today ? today : d)).sort(), now = today.slice(0, 7), z = l.length === 1 && l[0] >= top ? now : l.length ? l[l.length - 1].slice(0, 7) : now, a = l.length ? l[0].slice(0, 7) : now, m = [a]; while (m[m.length - 1] < z && m.length < 60) m.push(window.MNH.shift(m[m.length - 1], 1)); return m.map((d) => [r, d + '-01', true]); })
    .map(([r, date, about]) => ({ kind, tab, id: tab + r.row, why: 'unread', ...(about ? { about } : {}), date, amount: 1, category: r.category || '', card: r.card || '', was: '', currency: '', what: r.merchant || r.from || r.what || '', note: r.note || '' }));
}
/* a cell with something written in it that isn't a number. A dash, and what a formula leaves when it has no answer, are empty */
function mnBroken(r, cols) { return cols.some((c) => { const s = String(r[c] == null ? '' : r[c]).trim(); return s && !/^[-\u2212\u2013\u2014]+$/.test(s) && !/^#/.test(s) && window.mnNum(s) == null; }); }
function mnRows(tab, all, good) { const kept = [], lost = []; for (const r of all) if (good(r)) kept.push(r); else if (!r.other) lost.push(r.row); window.mnUnread[tab] = lost; return kept; }

dash.loader('transactions', {
  description: 'The Transactions tab as rows: header skipped, each row numbered by its sheet row, ₪ text made numbers. Rows whose Card says "Not mine" are left out.',
  fn: ({ answer }) => {
    const v = window.mnValues(answer), num = window.mnMoney;
    const rows = v.slice(1).map((r, i) => ({ row: i + 2, date: window.mnDay(r[0]), other: !String(r[0] || '').trim() || String(r[6] == null ? '' : r[6]).trim().toLowerCase() === 'not mine', merchant: r[1] || '', what: r[2] || '', amount: num(r[3]), category: r[4] || '', card: String(r[6] == null ? '' : r[6]), flag: r[7] || '' }));
    window.mnNotMine = rows.filter((r) => r.card.trim().toLowerCase() === 'not mine' && r.amount != null).map((r) => ({ date: r.date, amount: r.amount, category: r.category, card: '' }));          // on the bill of the card, core/bills.js
    const kept = mnRows('Transactions', rows, (r) => r.card.trim().toLowerCase() !== 'not mine' && /^\d{4}-\d{2}-\d{2}/.test(r.date) && r.amount != null).map(({ other, ...r }) => r);
    mnGone('Transactions', rows.filter((r) => window.mnUnread.Transactions.includes(r.row) && r.category !== 'Investing'), 'spending', rows);
    return { columns: ['row', 'date', 'merchant', 'what', 'amount', 'category', 'card', 'flag'], rows: kept };
  },
});
dash.loader('income', {
  description: 'The Income tab as rows: header skipped, ₪ text made numbers. Money that only passes through (ARNAK_ME.passThrough, e.g. tuition paid on behalf of someone else) is left out.',
  fn: ({ answer }) => {
    const v = window.mnValues(answer), num = window.mnMoney;
    const rows = v.slice(1).map((r, i) => ({ row: i + 2, date: window.mnDay(r[0]), other: !String(r[0] || '').trim(), from: r[1] || '', amount: num(r[2]), type: r[3] || '', note: r[4] || '' })), ok = mnRows('Income', rows, (r) => /^\d{4}-\d{2}-\d{2}/.test(r.date) && r.amount != null).map(({ other, ...r }) => r);
    const kept = ok.filter((r) => !window.ArnakAccounts.passes(r.note + ' ' + r.from, window.ARNAK_ME));
    mnGone('Income', rows.filter((r) => window.mnUnread.Income.includes(r.row) && !window.ArnakAccounts.passes(r.note + ' ' + r.from, window.ARNAK_ME)), 'income', rows);
    return { columns: ['row', 'date', 'from', 'amount', 'type', 'note'], rows: kept };
  },
});
/* how often a subscription is paid, from the words in its Billing cell: the number of months one payment covers. null when the words don't say it: then what it costs a month is unknown, never the price as if it were monthly. Biweekly, bimonthly and biannual are not read: each has two meanings */
(function () {
  const NUM = { half: 0.5, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, twelve: 12, חצי: 0.5, אחד: 1, אחת: 1, שני: 2, שתי: 2, שלושה: 3, שלוש: 3, ארבעה: 4, ארבע: 4, חמישה: 5, שישה: 6, שש: 6 }, N = '(\\d+(?:\\.\\d+)?|' + Object.keys(NUM).join('|') + ')';
  const fill = (re) => new RegExp(re.source.replace('(N)', N)), TIMES = fill(/^(?:(twice|פעמיים)|(N) ?(?:x|times|פעמים)) ?(?:a |per |every |each |ב)?(\S+)$/), EACH = fill(/^(?:(?:once )?(?:every|each|per|an?) |כל |מי?די |(?:פעם|אחת) [בל] ?|[בל](?=[א-ת]))?(?:(other|2nd|second) |(N) ?(?:a )?)?(\S+?)(?: אחת| אחד)?$/);
  const UNITS = [[/^(days?|יום|ימים)$/, 'd'], [/^(weeks?|wks?|weekly|שבוע|שבועות)$/, 12 / 52], [/^(fortnight|שבועיים)$/, 24 / 52], [/^(months?|mos?|monthly|חודש|חודשים)$/, 1], [/^חודשיים$/, 2], [/^(quarters?|רבעון|רבעונים)$/, 3], [/^(years?|yrs?|annum|שנה|שנים)$/, 12], [/^שנתיים$/, 24]], unit = (w) => (UNITS.find(([re]) => re.test(w)) || [])[1];
  const WORDS = [[/^(daily|יומי(ת)?)$/, 12 / 365.25], [/^(weekly|שבועי(ת)?)$/, 12 / 52], [/^fortnightly$/, 24 / 52], [/^(semi ?monthly)$/, 0.5], [/^(monthly|month to month|pm|p m|חודשי(ת)?|חודש בחודשו)$/, 1], [/^(דו חודשי(ת)?)$/, 2], [/^(quarterly|quaterly|quartely|רבעוני(ת)?|תלת חודשי(ת)?)$/, 3], [/^(semi ?annual(ly)?|semi ?yearly|half ?yearly|חצי ?שנתי(ת)?)$/, 6], [/^(yearly|yearley|annual(ly)?|annualy|anual(ly)?|pa|p a|שנתי(ת)?)$/, 12], [/^(biennial(ly)?|דו שנתי(ת)?)$/, 24]];
  const PERIOD = /payment|instal|תשלומ|day|week|fortnight|month|quarter|year|annu|\byr|\bmo\b|יום|ימים|יומי|שבוע|חודש|רבעו|שנה|שנתי|שנים/, plain = (v) => String(v == null ? '' : v).normalize('NFKC').replace(/[\u200b-\u200f\u202a-\u202e\u2060-\u2069]/g, '').toLowerCase().trim();
  const months = (n, u) => (!(n > 0) || !u ? null : u !== 'd' ? n * u : n === 30 || n === 31 ? 1 : n === 90 ? 3 : n === 365 ? 12 : (n * 12) / 365.25);
  const TAIL = /(?: on the \d{1,2}\w*|[ -]auto[ -]?renew\w*)$/, HEAD = /^auto[ -]?(?=renews? )/;
  function read(text) {
    const s = text.replace(/[״"'׳!]/g, '').replace(/\.(?!\d)|(?<!\d)\./g, '').replace(/[\s\-–—־_/]+/g, ' ').trim().replace(/^(auto )?(billed|paid|charged|renews|renewed|חיוב|תשלום|מנוי) /, '').replace(/( in advance| מראש)$/, '').replace(/ (plan|billing|subscription|membership|fee|payments?)$/, '');
    for (const [re, m] of WORDS) if (re.test(s)) return m;
    const times = TIMES.exec(s); if (times) { const k = times[1] ? 2 : NUM[times[2]] || Number(times[2]), m = months(1, unit(times[3])); return m && k > 0 ? m / k : null; }
    const each = EACH.exec(s); if (!each) return null;
    return months(each[1] ? 2 : each[2] ? NUM[each[2]] || Number(each[2]) : 1, unit(each[3]));
  }
  window.mnEvery = (v) => {
    let s = plain(v); const off = (re) => { const m = re.exec(s); if (m && m.index > 0) { if (PERIOD.test(m[0])) return false; s = s.slice(0, m.index).trim(); } return true; };
    return off(/\s*\([^)]*\)?\s*$/) && off(/\s*[,;].*$|\s+[-–—]\s+.*$/) ? read(s.replace(TAIL, '').replace(HEAD, '')) : null;
  };
  const FREE = /^(free|no charge|חינם|בחינם|ללא עלות|ללא תשלום)$/;
  /* the price: what is written, 0 when it says that it is free, null when it isn't known */
  window.mnPrice = (price, billing) => window.mnMoney(price) ?? (FREE.test(plain(price)) || (!plain(price) && FREE.test(plain(billing))) ? 0 : null);
  /* what an active subscription costs a month: worked out from its price and how often it is paid. A price that was never written: what the owner wrote under Per month */
  window.mnPerMonth = (price, every, written) => (price === 0 ? 0 : price == null ? (written > 0 ? written : null) : every == null ? null : price / every);
  /* Active and Ended in the words people use. Anything else stays as written */
  window.mnStatus = (v) => { const s = plain(v).replace(/[.!]+$/, ''); return /^(active|פעיל|פעילה)(?![a-zא-ת?])(?!\s*\?)/.test(s) && !/cancel|ended|expired|stopp|paused|free|includ|family|paid by|shared|משפח|כלול|חינם|בוטל|מבוטל|הסתיי|לא פעיל|מושה/.test(s) ? 'Active' : /^(ended|closed|expired|inactive|not active|stopped|cancell?ed|הסתיים|הסתיימה|סגור|סגורה|בוטל|בוטלה|מבוטל|מבוטלת|לא פעיל|לא פעילה)(?![a-zא-ת?])/.test(s) ? 'Ended' : String(v == null ? '' : v).trim(); };
  /* 'Active, paid by family' says two things at once. Who pays: 'on' (the owner), 'free' (family, included, free), 'ended', or 'unclear' when the Status cell is empty or says something else: it is shown apart, and the total is partial */
  window.mnPays = (status) => (status === 'Active' ? 'on' : status === 'Ended' ? 'ended' : /^(active|פעיל)/i.test(status) ? 'unclear' : /family|included|free|משפח|כלול|חינם/i.test(status) ? 'free' : 'unclear');
})();
dash.loader('subscriptions', {
  description: 'The Subscriptions tab as rows: header skipped, ₪ text made numbers. per_month of an active one is worked out from the price and Billing (mnEvery), not read from the tab: null when Billing doesn\'t say how often it is paid.',
  fn: ({ answer }) => {
    const v = window.mnValues(answer), num = window.mnMoney;
    const rows = v.slice(1).filter((r) => r[0]).map((r) => { const size = (n) => (n == null ? n : Math.abs(n)), price = size(window.mnPrice(r[1], r[2])),          // written with a minus it is still what is paid
      every = window.mnEvery(r[2]), status = window.mnStatus(r[5]); return { service: r[0], price, billing: r[2] || '', next_renewal: window.mnDate(r[3]) || r[3] || '', per_month: status === 'Active' ? window.mnPerMonth(price, every, price == null && window.ArnakMoney.contradicts(r[1], window.ArnakText.currency) ? null : size(num(r[4]))) : size(num(r[4])), status }; });
    return { columns: ['service', 'price', 'billing', 'next_renewal', 'per_month', 'status'], rows };
  },
});
/* a direction in the owner's words: In, Out, '' when nothing is written, ? when it says nothing known */
window.mnWay = (v) => { const d = String(v == null ? '' : v).replace(/[\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, '').trim(); return !d ? '' : /^(in|incoming|credit|cr|deposit|income|(money|paid) in|received|זכות|זיכוי|נכנס|כניסה|הכנסה|הפקדה)$/i.test(d) ? 'In' : /^(out|outgoing|debit|dr|withdraw(al)?|expense|(money|paid) out|spent|חובה|חיוב|יוצא|יציאה|הוצאה|משיכה)$/i.test(d) ? 'Out' : '?'; };
dash.loader('bank', {
  description: 'The Bank tab as rows: each account movement or balance check with the balance after it.',
  fn: ({ answer }) => {
    const v = window.mnValues(answer), num = window.mnMoney;
    const written = (raw, c) => { const s = String(raw[c] == null ? '' : raw[c]).trim(); return !!s && !/^[-\u2212\u2013\u2014]+$/.test(s); };
    const set = window.ArnakText.read.dates, all = v.slice(1).map((r, i) => ({ row: i + 2, date: window.mnDay(r[0]) || r[0] || '', time: r[1] || (/^\d{4}-/.test(r[0]) ? '' : (/\d{1,2}:\d{2}.*$/.exec(r[0]) || [''])[0]), what: r[2] || '', amount: num(r[3]), dir: r[4] || '', balance: num(r[5]), source: r[6] || '', note: r[7] || '' })).filter((r) => r.date), lost = [], rows = [];
    /* an amount with a minus is money that left. In a tab that marks what left with a minus, and never writes it without one, the others came in: there must be more of the first, because one minus among others may be a refund. A direction in other words is read, one that says nothing known is reported */
    const way = (r) => window.mnWay(r.dir), check = (r) => /^bank check$/i.test(r.source), plus = (r) => /^\s*[+\uff0b]/.test(String(v[r.row - 1][3]));
    const real = all.filter((r) => !check(r)), minus = real.filter((r) => r.amount < 0 && /^(Out)?$/.test(way(r))).length, bare = real.filter((r) => r.amount > 0 && !way(r) && !plus(r)).length, signed = minus > 0 && minus > bare && !real.some((r) => r.amount > 0 && way(r)), gone = [];
    for (const r of all) {
      const raw = v[r.row - 1], cell = (c) => String(raw[c] == null ? '' : raw[c]).trim(); if (!set) { rows.push(r); continue; }
      if (!/^\d{4}-\d{2}-\d{2}/.test(r.date)) { lost.push(r.row); if (!check(r) && way(r) !== 'In' && !plus(r) && !(signed && r.amount > 0)) gone.push(r); continue; }          // a day nobody can be sure of
      if (!check(r)) { const w = way(r); r.dir = w === '?' ? '' : w; if (r.amount < 0 && (w === '' || w === 'Out')) { r.amount = -r.amount; r.dir = 'Out'; } else if (r.amount > 0 && !w && (signed || plus(r))) r.dir = 'In'; else if (r.amount && (r.amount < 0 || !r.dir)) { lost.push(r.row); gone.push(r); r.amount = null; } else if (r.amount == null && r.dir !== 'In' && (written(raw, 3) || (r.dir === 'Out' && r.what))) { gone.push(r); if (!lost.includes(r.row)) lost.push(r.row); } }
      if ([3, 5].some((c) => written(raw, c) && num(raw[c]) == null) && !lost.includes(r.row)) lost.push(r.row); rows.push(r);
    }
    window.mnUnread.Bank = lost; mnGone('Bank', gone.filter((r) => lost.includes(r.row) && !window.ArnakAccounts.cardBill(r.what, window.ARNAK_ME) && window.ArnakAccounts.moved(r.what, r.note) !== true && !window.ArnakAccounts.passes(r.what + ' ' + r.note, window.ARNAK_ME)), 'spending', all);
    return { columns: ['row', 'date', 'time', 'what', 'amount', 'dir', 'balance', 'source', 'note'], rows };
  },
});
dash.loader('investments', {
  description: 'The Investments tab as rows: header skipped, ₪ text made numbers, purchase cost from column G.',
  fn: ({ answer }) => ({ columns: ['account', 'type', 'holding', 'value', 'updated', 'note', 'cost'], rows: window.mnInvestments(window.mnValues(answer)) }),
});
window.mnInvestments = (v) => { const num = window.mnMoney; return v.slice(1).filter((r) => r[0]).map((r) => ({ account: r[0], type: r[1] || '', holding: r[2] || '', value: num(r[3]), updated: window.mnDay(r[4]) || r[4] || '', note: r[5] || '', cost: num(r[6]) })); };
dash.loader('live_prices', {
  description: 'The Live prices tab: each holding with units, live price and currency, then the settings rows (dollar rate, change today, 52-week range) as name and value.',
  fn: ({ answer }) => {
    const v = window.mnValues(answer), num = window.mnNum;
    const rows = [];
    for (const r of v.slice(1)) {
      if (!r[0]) continue;
      if (r[5] === 'USD' || r[5] === 'ILS') rows.push({ name: r[0], units: num(r[2]), price: num(r[4]), currency: r[5], value: num(r[7]), source: r[1] || '' });
      else if (r.length >= 2 && r[1] !== '' && r[0] !== 'Total' && r[0] !== 'Cash') rows.push({ name: r[0], units: null, price: null, currency: '', value: num(r[1]), text: String(r[1]) });
    }
    return { columns: ['name', 'units', 'price', 'currency', 'value', 'text'], rows };
  },
});
dash.loader('portfolio_history', {
  description: 'The Portfolio history tab as rows: one month-end snapshot of the Excellence account per row.',
  fn: ({ answer }) => {
    const v = window.mnValues(answer), num = window.mnNum;
    const rows = v.slice(1).filter((r) => r[0] && num(r[1]) != null).map((r) => ({ date: window.mnDay(r[0]) || r[0], value: num(r[1]) }));
    return { columns: ['date', 'value'], rows };
  },
});
dash.loader('pension_history', {
  description: 'The Pension history tab as rows: the pension\'s value and the money deposited so far, from each report.',
  fn: ({ answer }) => {
    const v = window.mnValues(answer), num = window.mnNum;
    const rows = v.slice(1).filter((r) => r[0] && num(r[1]) != null).map((r) => ({ date: (window.mnDay(r[0]) || String(r[0])).slice(0, 10), value: num(r[1]), deposited: num(r[2]), source: r[3] || '' }));
    return { columns: ['date', 'value', 'deposited', 'source'], rows };
  },
});
dash.loader('lots', {
  description: 'The Lots tab as rows: every buy, sell and transfer in the Excellence account.',
  fn: ({ answer }) => {
    const v = window.mnValues(answer), num = window.mnNum;
    const rows = v.slice(1).filter((r) => r[0] && r[1]).map((r, i) => ({ row: i + 2, date: r[0], holding: r[1], action: r[2] || '', units: num(r[3]), price: num(r[4]), currency: r[5] || '', total_ils: num(r[6]), total_usd: num(r[7]) }));
    return { columns: ['row', 'date', 'holding', 'action', 'units', 'price', 'currency', 'total_ils', 'total_usd'], rows };
  },
});

dash.loader('ledger', {
  description: 'The Ledger tab: every movement in the Excellence account (trades, deposits, fees, dividends, tax, conversions) with how sure each one is.',
  fn: ({ answer }) => {
    const v = window.mnValues(answer), num = window.mnNum;
    const all = v.slice(1).map((r, i) => ({ row: i + 2, r, other: !r[0] || !r[2] })), rows = mnRows('Ledger', all, (x) => !x.other && !!window.mnDay(x.r[0]) && !mnBroken(x.r, [5, 6, 8, 9, 10])).map(({ r }) => ({ date: window.mnDay(r[0]), kind: r[2], symbol: r[3] || '', units: num(r[5]) || 0, price: num(r[6]), currency: r[7] || '', ils: num(r[8]) || 0, usd: num(r[9]) || 0, fee: num(r[10]) || 0, status: r[12] || '', code: r[15] || '' }));          // an empty cell is no units and no money; one that can't be read is not 0
    return { columns: ['date', 'kind', 'symbol', 'units', 'price', 'currency', 'ils', 'usd', 'fee', 'status', 'code'], rows };
  },
});
dash.loader('earlier', {
  description: 'The Earlier history tab: money that went into the investments before July 2024, from the old bank account (reconstructed or estimated).',
  fn: ({ answer }) => {
    const v = window.mnValues(answer), num = window.mnNum;
    const rows = v.slice(1).filter((r) => r[0] && num(r[1]) != null).map((r) => ({ date: String(r[0]).slice(0, 10), amount: num(r[1]), status: r[2] || 'estimated' }));
    return { columns: ['date', 'amount', 'status'], rows };
  },
});
dash.loader('st_positions', {
  description: 'The Statement positions tab: what each month-end statement showed, one row per holding.',
  fn: ({ answer }) => {
    const v = window.mnValues(answer), num = window.mnNum;
    const all = v.slice(1).map((r, i) => ({ row: i + 2, r, other: !/^\d{4}-/.test(r[0] || '') })), rows = mnRows('Statement positions', all, (x) => !x.other && !mnBroken(x.r, [4, 5, 7, 8])).map(({ r }) => ({ date: String(r[0]).slice(0, 10), code: r[1] || '', symbol: r[2] || '', units: num(r[4]) || 0, price: num(r[5]), currency: r[6] || '', value: num(r[7]), cost: num(r[8]) }));
    return { columns: ['date', 'code', 'symbol', 'units', 'price', 'currency', 'value', 'cost'], rows };
  },
});
dash.loader('market', {
  description: 'The Market data tab: one row per day with the dollar rate and closing prices.',
  fn: ({ answer }) => {
    const v = window.mnValues(answer), num = window.mnNum, head = (v[0] || []).map((h) => (/^(Symbol|Google symbol|Price now|Last trade)$/.test(h) ? '' : String(h || '')));      // P:S are live cells, not history
    const rows = v.slice(1).filter((r) => /^\d{4}-/.test(r[0] || '')).map((r) => { const o = { date: String(r[0]).slice(0, 10) }; for (let i = 1; i < head.length; i++) if (head[i]) o[head[i]] = num(r[i]); return o; });
    return { columns: ['date', ...head.slice(1).filter(Boolean)], rows };
  },
});
/* daily prices of Tel Aviv funds, in agorot, one row per trading day (apps-script/fund-prices.gs). Only prices that passed the check are used */
dash.loader('fund_prices', {
  description: 'The Fund prices tab: closing prices of Tel Aviv index funds, in shekels.',
  fn: ({ answer }) => ({ columns: ['date', 'symbol', 'price'], rows: window.mnValues(answer).slice(1).filter((r) => /^\d{4}-/.test(r[0] || '') && r[1] && window.mnNum(r[2]) > 0 && String(r[4]).trim() === 'ok').map((r) => ({ date: String(r[0]).slice(0, 10), symbol: String(r[1]), price: window.mnNum(r[2]) / 100 })) }),
});
dash.loader('quotes', {
  description: 'The live cells beside Market data: each symbol with its price now and the time of its last trade.',
  fn: ({ answer }) => {
    const v = window.mnValues(answer), num = window.mnNum;
    const rows = v.slice(1).filter((r) => r[0]).map((r) => ({ symbol: String(r[0]), google: r[1] || '', price: num(r[2]), at: /^\d{4}-/.test(r[3] || '') ? String(r[3]) : null }));
    return { columns: ['symbol', 'google', 'price', 'at'], rows };
  },
});
dash.loader('registry', {
  description: 'The Holdings tab: every security ever held, with its name, type, currency and where its price comes from.',
  fn: ({ answer }) => {
    const v = window.mnValues(answer);
    const rows = v.slice(1).filter((r) => r[1]).map((r) => ({ code: String(r[0] || ''), symbol: String(r[1]), name: String(r[2] || '').replace(/\s+/g, ' ').trim(), type: r[3] || '', currency: r[4] || '', source: r[5] || '' }));
    return { columns: ['code', 'symbol', 'name', 'type', 'currency', 'source'], rows };
  },
});
/* a price series says whose it is in its heading ('Close MSFT'). Older Sheets have plain headings: the first series is then the first holding in foreign currency, the second the S&P 500 */
dash.loader('price_history', {
  description: 'The Price history tab: daily closes from Google Finance, in pairs of columns (A–B, D–E), as one row per ticker per day.',
  fn: ({ answer }) => {
    const v = window.mnValues(answer), num = window.mnNum, rows = [], head = v[0] || [], name = (i, plain) => (/([A-Z][A-Z0-9.]{0,11})\s*\)?$/.exec(String(head[i] || '')) || [])[1] || plain, A = name(1, ''), B = name(4, 'SPY');
    for (const r of v.slice(1)) for (const [c, ticker] of [[0, A], [3, B]]) { const d = window.mnDay(r[c]); if (d && num(r[c + 1]) != null) rows.push({ ticker, date: d.slice(0, 10), close: num(r[c + 1]) }); }
    return { columns: ['ticker', 'date', 'close'], rows };
  },
});
window.mnTicker = (r, live) => r.ticker || (() => { const h = live.find((x) => x.currency === 'USD'); return h ? window.ArnakHoldings.symbolOf(h.name) : ''; })();

dash.loader('insurance', {
  description: 'The Insurance tab as rows: header and Total row skipped, ₪ text made numbers.',
  fn: ({ answer }) => {
    const v = window.mnValues(answer), num = window.mnMoney;
    const rows = v.slice(1).filter((r) => r[0] && r[0] !== 'Total').map((r) => ({ policy: r[0], per_month: num(r[1]), source: r[2] || '', updated: r[3] || '', note: r[4] || '' }));
    return { columns: ['policy', 'per_month', 'source', 'updated', 'note'], rows };
  },
});
/* an amount that is written as not sure: about 40, up to 40, 40?, כ-40, עד 40. Any other word beside it, such as per month, is no doubt */
const DOUBT = /[~≈±?]|\b(about|around|approx\w*|circa|ca|roughly|nearly|almost|est|estimated?|up to|at (least|most)|or so|max(imum)?|min(imum)?|under|over|below|above|from|more|less|between|maybe|probably|likely|tb[cd])\b|\d\s*-?ish\b|\bc\.\s*\p{Sc}?\s*\d|(^|\s)[כמ]\s*[-־–—]?\s*\p{Sc}?\s*\d|(^|[^\p{L}])(עד|בערך|בסביבות|סביב|לפחות|לכל היותר|מקסימום|מינימום|כמעט|אולי|משוער(ת|ך)?|מעל|מתחת|יותר|פחות)(?!\p{L})/iu;
window.mnUnsureAmount = (s) => typeof s === 'string' && DOUBT.test(s.replace(/[\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, ''));
dash.loader('upcoming', {
  description: 'The Upcoming tab as rows: expected payments and income, ₪ text made numbers.',
  fn: ({ answer }) => {
    const v = window.mnValues(answer), num = (s) => (window.mnUnsureAmount(s) ? null : window.mnMoney(s));          // about 40 isn't 40
    const rows = v.slice(1).filter((r) => r[1]).map((r, i) => ({ row: i + 2, date: window.mnDate(r[0]) || r[0] || '', what: r[1], amount: num(r[2]), ...(String(r[2] ?? '').trim() && num(r[2]) == null ? { lost: true } : {}), dir: ({ '': 'Out', '?': r[3] })[window.mnWay(r[3])] || window.mnWay(r[3]), source: r[4] || '', status: /^\s*(open|פתוח|פתוחה)?\s*$/i.test(r[5] || '') ? 'Open' : r[5], note: r[6] || '' }));
    return { columns: ['row', 'date', 'what', 'amount', 'dir', 'source', 'status', 'note'], rows };
  },
});

;
/* Arnak · the tabs of the investment book, for the page. Only with ARNAK_ME.book: without it none of them is read and every figure is what it was.
   Reading: core/records.js. Rates: core/money.js. The maths: core/book.js, core/returns.js. */
(function () {
  'use strict';
  const M = window.ArnakMoney, R = window.ArnakRecords, B = window.ArnakBook, read = () => ({ decimal: window.ArnakText.read.decimal, order: window.ArnakText.read.order });
  const raw = (id, description) => dash.loader(id, { description, fn: ({ answer }) => ({ columns: [], rows: window.mnValues(answer) }) });
  raw('b_accounts', 'The Accounts tab: one row for each account, with its own currency.'); raw('b_activity', 'The Activity tab: every purchase, sale, dividend, fee and transfer.'); raw('b_positions', 'The Positions tab: holdings at a date, for accounts without a history.');
  raw('b_securities', 'The Securities tab: name, currency and price of each security.'); raw('b_rates', 'The Rates tab: exchange rates by day.'); raw('b_prices', 'The Prices tab: closing prices by day.'); raw('b_imports', 'The Imports tab: one row for each file that was imported.'); raw('b_debts', 'The Debts tab: loans, mortgages and card balances.');
  dash.join('b_accounts', { inputs: ['b_activity', 'b_positions'], soft: ['b_activity', 'b_positions'], fn: R.awake });
  const rates = (rows) => M.book(R.rates(rows, read()).rows);

  /* tabs → their rows, read. as: how the cells are written, when that isn't how the Sheet is */
  /* Activity as rows, kept as long as the two tabs are the same answers: the book and the bank's list of moves both need it */
  let last = null; const movements = (values, accs, l) => { const o = read(), how = o.decimal + o.order; if (!last || last.values !== values || last.accs !== accs || last.how !== how) last = { values, accs, how, r: R.activity(values, l, o) }; return last.r; };
  window.mnMovements = movements;
  const NAMES = ['Accounts', 'Activity', 'Positions', 'Securities', 'Rates', 'Prices'], same = (a, b) => R.key(a) === R.key(b), parse = (t, as, accs) => { const o = as || read(), a = R.accounts(t.Accounts || [], o), l = accs || a.rows; const x = as || accs ? R.activity(t.Activity || [], l, o) : movements(t.Activity || [], t.Accounts, l), p = R.positions(t.Positions || [], l, o), s = R.securities(t.Securities || [], o), units = [], r = R.rates(t.Rates || [], o); for (const w of r.wrong) units.push({ why: 'rate_run', what: w.pair }); for (const w of r.apart) units.push({ why: 'rate_apart', what: w }); return { a, x, p, s, r, prices: R.prices(t.Prices || [], o, { securities: s.rows, activity: x.rows, positions: p.rows, issues: units }), units }; };
  /* half: accounts whose file came in only partly */
  const input = (q, base = window.ArnakText.currency) => ({ accounts: q.a.rows.filter((k) => k.open && !['ledger', 'bank', 'investments'].includes(k.detail)), activity: q.x.rows, positions: q.p.rows, securities: q.s.rows, prices: q.prices, rates: M.book(q.r.rows), base, day: $today(), today: $today() });
  /* a row left out of an account's newest list: its total is without that holding, and says so, here and on the Investments page */
  const left = (q, out) => { for (const i of q.p.issues) { const o = i.id && out.accounts.find((k) => k.id === i.id && k.detail === 'positions'); if (!o || (i.date && q.p.rows.some((p) => p.account === i.id && p.date > i.date))) continue; const n = i.about || o.name; if (!o.missing.includes(n) && !o.doubt.includes(n)) o.doubt.push(n); } return out; };
  function book(q, half) {
    const a = q.a.rows, D = input(q), own = D.accounts;          // the Ledger's account, the bank account and the rows of Investments are worked out from their own tabs, as always
    const out = B.build(D);
    if (q.units.length) out.issues.push(...q.units);
    left(q, out);
    return { ...out, bank: a.some((k) => k.open && k.detail === 'bank'), list: !a.length || a.some((k) => k.open), names: a.flatMap((k) => [k.id, k.name]), follow: a.filter((k) => k.open && k.detail === 'investments').map((k) => k.name), ...(a.some((k) => k.open && k.detail === 'investments' && k.group === 'retirement') ? { retire: a.filter((k) => k.open && k.detail === 'investments' && k.group === 'retirement').map((k) => k.name) } : {}), half: own.filter((k) => half.has(k.id)).map((k) => k.id), left: ['a', 'x', 'p', 's', 'r'].flatMap((k) => q[k].issues) };
  }
  const halves = (t) => new Set(window.ArnakImportPlan.history(t, read()).filter((h) => h.state === 'part').flatMap((h) => h.account.split(', ')));

  dash.calc('book', {
    inputs: ['b_accounts', 'b_activity', 'b_positions', 'b_securities', 'b_rates', 'b_prices', 'b_imports'], pure: 'day',
    title: 'The investment book',
    description: 'Every account of the Accounts tab with its holdings, cash, cost and gains, worked out from the Activity and Positions tabs in the currency of the Sheet, and the rows that could not be counted. Empty when there is no Accounts tab.',
    fn: (Accounts, Activity, Positions, Securities, Rates, Prices, Imports) => {
      if (![Accounts, Activity, Positions].some((t) => t.length > 1)) return [];          // no tabs yet, or only their headings before the first import
      return [book(parse({ Accounts, Activity, Positions, Securities, Rates, Prices }), halves({ Imports, Activity, Positions }))];
    },
  });
  /* returns per account and together, in any base currency and for any period, beside the funds of the owner's country (ARNAK_ME.compareFunds: the owner's own list). o: { base, from, to }
     An account whose figures come from another tab isn't in the total: it is named in without */
  const returns = (t, o = {}) => {
    const q = parse(t), D = { ...input(q, o.base), half: [...halves(t)] }, T = window.ArnakReturns, { P, ...r } = T.all(D, o), else_ = q.a.rows.filter((k) => k.open && k.group !== 'bank' && ['ledger', 'investments'].includes(k.detail)).map((k) => ({ id: k.id, name: k.name, why: 'elsewhere' }));
    const lost = q.x.issues.length + q.a.issues.length, me = window.ARNAK_ME, rate = (me.compare || {}).taxRate, tax = typeof rate === 'number' ? rate : window.ArnakText.country === 'IL' ? window.ArnakPerfModel.TAX : null;
    return { ...r, without: [...r.without, ...else_], total: { ...r.total, partial: r.total.partial || !!else_.length || lost > 0 }, funds: window.ArnakFunds.forOwner(window.ArnakText.country, window.ArnakText.currency, me.compareFunds).map((f) => T.against(P, r.total, f, tax)) };
  };
  const TABS = ['b_accounts', 'b_activity', 'b_positions', 'b_securities', 'b_rates', 'b_prices', 'b_imports'], tabs = ([Accounts, Activity, Positions, Securities, Rates, Prices, Imports]) => ({ Accounts, Activity, Positions, Securities, Rates, Prices, Imports });
  dash.calc('returns', {
    inputs: TABS, pure: 'day',
    title: 'Returns of the investment book',
    description: 'For each account with movements and for all of them together, since the first movement: what the investments returned (pct, also per year, and split into price and exchange rate), what the owner\'s own money earned (owner), the gain in money, and the same money in the comparison funds of the country. why says what is missing.',
    fn: (...t) => (t[1].length > 1 ? [returns(tabs(t))] : []),
  });
  window.mnReturns = (o) => { const d = TABS.map((id) => dash.data(id)); return d.every((x) => x.status === 'ok') && d[1].data.length > 1 ? returns(tabs(d.map((x) => x.data)), o) : null; };
  /* everything the investment screens draw, in one base currency: the book of today, the returns of each time range and the funds. Worked out once, until the data, the day or the currency changes */
  let seen = null; const back = (day, n) => { const [y, m, d] = day.split('-').map(Number), k = y * 12 + m - 1 - n, last = new Date(Date.UTC(Math.floor(k / 12), k % 12 + 1, 0)).getUTCDate(); return new Date(Date.UTC(Math.floor(k / 12), k % 12, Math.min(d, last))).toISOString().slice(0, 10); };
  /* five days of trading back: the sixth price day from the end. Where prices are rare (one a month), a week, and the return itself says if it isn't covered */
  const five = (prices, day) => { const ago = (n) => new Date(Date.parse(day + 'T00:00:00Z') - n * 864e5).toISOString().slice(0, 10), l = [...new Set(Object.values(prices).flatMap((p) => p.slice(-20).map((x) => x[0])))].filter((d) => d <= day).sort(), d = l[l.length - 6]; return d && d >= ago(14) ? d : ago(7); };
  window.mnBookView = (base = window.ArnakText.currency) => {
    if (!window.ARNAK_ME.book) return null; const d = TABS.map((id) => dash.data(id)); if (d.some((x) => x.status !== 'ok') || (d[1].data.length < 2 && d[2].data.length < 2)) return null; const l = d.map((x) => x.data), day = $today(), S = seen && seen.day === day && l.every((x, i) => x === seen.l[i]) ? seen : (seen = { l, day, by: {} }); if (S.by[base]) return S.by[base];
    const T = window.ArnakReturns, t = tabs(l), q = parse(t), STARTS = { '5d': five(q.prices, day), '1m': back(day, 1), '6m': back(day, 6), ytd: +day.slice(0, 4) - 1 + '-12-31', '1y': back(day, 12), all: '' }, P = T.prepare({ ...input(q, base), half: [...halves(t)], marks: Object.values(STARTS) }), memo = {}, me = window.ARNAK_ME, rate = (me.compare || {}).taxRate, tax = typeof rate === 'number' ? rate : window.ArnakText.country === 'IL' ? window.ArnakPerfModel.TAX : null, keep = (k, f) => (k in memo ? memo[k] : (memo[k] = f()));
    const range = (k) => keep(k, () => T.sum(P, { from: STARTS[k] })), one = (k, id) => (id ? range(k).accounts.find((a) => a.id === id) || null : range(k).total);
    return (S.by[base] = { base, day, STARTS, book: left(q, P.book), moves: P.book.trace.settled, prices: P.book.trace.prices, onOneScale: P.onOneScale, securities: q.s.rows, listed: q.a.rows, rate: (c) => P.rate(c, day), rateOn: (c, d) => P.rate(c, d), range, one, personal: (k, id) => keep('own' + k + id, () => T.personal(one(k, id))), fund: (k, id, f) => keep(['f', k, id, f.symbol, f.currency, f.dividends].join('|'), () => T.against(P, one(k, id), f, tax)) });
  };
  /* every currency of the accounts, their rows and the debts that isn't the Sheet's own, and the days a rate is needed for: each day with a movement, and today where something is still held or owed. Also without investments: a foreign card or bank account needs a rate too.
     .known(a, b, day): the rate between the two for that day, or null */
  let abroad = null;
  window.mnForeign = () => {
    if (!window.ARNAK_ME.book) return []; const all = [...TABS.map((id) => dash.data(id)), dash.data('b_debts')], home = window.ArnakText.currency, day = $today(), mark = [...all.map((x) => x.data), ...all.map((x) => x.status), home, day]; if (abroad && abroad.mark.every((x, i) => x === mark[i])) return abroad.out; const debt = all.pop(); if (all.some((x) => x.status !== 'ok')) return [];
    const q = parse(tabs(all.map((x) => x.data))), rates = M.book(q.r.rows), by = new Map(), need = (c, on) => { const k = M.code(c); if (M.isCode(k) && k !== home) { if (!by.has(k)) by.set(k, new Set()); by.get(k).add(on && on < day ? on : day); } }, there = new Map(q.a.rows.filter((a) => !['ledger', 'bank', 'investments'].includes(a.detail)).map((a) => [a.id, a.open]));
    for (const a of q.a.rows) if (a.open && a.detail === 'value') need(a.currency); for (const p of q.p.rows) if (there.get(p.account)) need(p.currency); for (const r of q.x.rows) if (there.has(r.account) && r.type !== 'cancel') { need(r.currency, r.date); if (there.get(r.account)) need(r.currency); } if (debt.status === 'ok') for (const x of R.debts(debt.data, read()).rows) if (x.open !== false) need(x.currency);
    const known = (a, b, d) => M.rate(rates, a, b, d), out = [...by].map(([currency, set]) => { const days = [...set].sort(); return { currency, days, ready: days.every((d) => known(currency, home, d)) }; }); out.known = known; abroad = { mark, out }; return out;
  };
  dash.calc('debts', {
    inputs: ['b_debts', 'b_rates', 'transactions', 'bank', 'book'],
    title: 'What is owed',
    description: 'Loans, mortgages and card balances of the Debts tab, in the currency of the Sheet. A card with its card numbers is brought up to date from the purchases and bill payments since its balance date. stale: there was a payment that can\'t be taken off with certainty. A card that is also an account of the Accounts tab, by its last 4 digits, is owed once: the account counts, because its statements do. twice: the two have the same name and no number says that they are one card.',
    fn: (rows, rts, transactions, bank, book) => { const d = R.debts(rows, read()), own = ((book[0] || {}).accounts || []).filter((a) => window.ArnakImportCash.isCard(a) && a.value != null), last4 = (a) => (/(\d{4})\D*$/.exec(a.name) || [])[1] || '', plain = (s) => String(s).replace(/\d{4}\D*$/, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim().toLowerCase(), has = (n) => own.some((a) => last4(a) === n), mine = d.rows.filter((x) => !(x.card && x.cards.length && x.cards.every(has))), twice = new Set(mine.filter((x) => x.card && (x.cards.some(has) || own.some((a) => plain(a.name) === plain(x.name) && !(last4(a) && x.cards.length)))).map((x) => x.id)); return B.owed({ debts: mine, purchases: transactions, moves: bank, sheet: window.ArnakText.currency, rates: rates(rts), base: window.ArnakText.currency, day: $today(), cardBill: (w) => window.ArnakAccounts.cardBill(w, window.ARNAK_ME), which: window.mnBillFor }).map((x) => (twice.has(x.id) ? { ...x, twice: true } : x)); },
  });

  /* which figure counts for an account of the Investments tab: its own row there, or the account of the book that took its place.
     The one with movements takes over only when it can be valued completely. Until then the balance the owner had stays, with its date, and the total is marked partial: an account is never half, never gone and never twice.
     → { rows: the rows of Investments that count, hide: accounts of the book that don't count yet, gone: names nobody has a value for } */
  window.mnBookMeets = (rows, k) => {
    const out = [], hide = new Set(), told = new Set(), has = (l, n) => l.some((x) => same(x, n)), empty = (r) => ({ ...r, value: null, cost: null });
    for (const r of rows) {
      if (!has(k.follow, r.account)) { if (!has(k.names, r.account)) out.push(k.list ? empty(r) : r); continue; }      // the Accounts tab is the list: a row it doesn't have is said to be missing, never added a second time
      const a = k.accounts.find((x) => same(x.name, r.account)); if (!a) { out.push(r); continue; } if (a.value != null && !a.missing.length && !k.half.includes(a.id)) continue;
      hide.add(a.id); out.push({ ...r, instead: a.id, gone: told.has(a.id) || r.value == null ? [] : [$t('data.oldDebt', { x: a.name, date: window.MN.dayHe(r.updated) })] }); told.add(a.id);
    }
    return { rows: out, hide, gone: k.follow.filter((n) => !rows.some((r) => same(r.account, n)) && !k.accounts.some((x) => same(x.name, n))) };
  };

  /* what an import will do to the net worth, before it is confirmed: the same calculation as the Summary's, over the Sheet with the new rows in it.
     → { before, after: { total, complete, missing }, accounts: [{ name, before, after }] }, or null while something couldn't be read */
  window.mnBookImpact = (plan, tabs) => {
    const got = (id) => { const d = dash.data(id); return d.status === 'ok' ? d.data : null; }, [now, was, pf, bank, debts, Rates, Prices] = ['worth', 'holdings', 'portfolio', 'bank_now', 'debts', 'b_rates', 'b_prices'].map(got); if (![now, was, pf, bank, debts].every(Boolean)) return null;
    const plain = { decimal: '.', order: 'YMD' }, add = {}; for (const t of NAMES) if (plan.write[t]) add[t] = [window.ArnakImportPlan.heads(t, plan.kind), ...plan.write[t].map((r) => r.map((c) => String(c == null ? '' : c).replace(/^'/, '')))];
    const all = [tabs, add].map((t, i) => R.accounts(t.Accounts || [], i ? plain : read()).rows).flat(), a = parse({ ...tabs, Rates: Rates || [], Prices: Prices || [] }, null, all), b = parse(add, plain, all), q = Object.fromEntries(['a', 'x', 'p', 's', 'r'].map((k) => [k, { rows: a[k].rows.concat(b[k].rows), issues: [] }]));
    if (plan.kind === 'positions') { const last = {}; for (const p of q.p.rows) if (!(last[p.account] >= p.date)) last[p.account] = p.date; q.p.rows = q.p.rows.filter((p) => p.date === last[p.account]); }
    const half = halves(tabs); for (const x of plan.accounts) half.delete(x.id); const next = window.mnHoldings(window.mnInvestments(tabs.Investments || []), pf, bank, [book({ ...q, prices: a.prices, units: a.units }, half)]), t = window.mnTally(next, debts);
    const written = new Map(window.ArnakAccounts.describe(window.mnInvestments(tabs.Investments || []), window.ARNAK_ME).map((r) => [r.name, r.account])), called = (x) => written.get(x.name) || x.name;          // some funds are shown under a nicer name
    const names = [], list = (l, n) => { const m = l.filter((x) => x.kind !== 'main' && x.key !== 'bank' && same(called(x), n)); return m.length && m.some((x) => x.value != null) ? m.reduce((s, x) => s + (x.value || 0), 0) : null; }; for (const x of [...next, ...was]) if (x.kind !== 'main' && x.key !== 'bank' && !names.some((n) => same(n, called(x)))) names.push(called(x));
    return { before: { total: now[0].total, complete: now[0].complete }, after: { total: t.total, complete: !t.missing.length, missing: t.missing }, accounts: names.map((n) => ({ name: n, before: list(was, n), after: list(next, n) })) };
  };

  /* the accounts as rows of the holdings list */
  /* a card's debt is the one of its last statement. A bill paid from the bank since then is taken off (mnCardPaid), so that the same money doesn't leave twice */
  window.mnBookRows = (book) => { const same = new Set(book.length ? window.ArnakFirst.twice(book[0].accounts).map(([a]) => a.id) : []), owed = book.length ? R.debts(((x) => (x.status === 'ok' ? x.data : []))(dash.data('b_debts')), read()).rows : [], newer = (a, sum) => { const n = (/(\d{4})\D*$/.exec(a.name) || [])[1], at = a.moved || a.at; return !!n && a.value != null && window.ArnakImportCash.isCard(a) && owed.some((d) => d.card && d.balance != null && d.cards.length === 1 && d.cards[0] === n && d.date > at && Math.abs(d.balance + a.value) > 0.005 && Math.abs(d.balance + a.value + sum) > 0.005); }; return book.length ? book[0].accounts.map((a) => [a, window.mnCardPaid(a, book[0].accounts)]).map(([a, paid]) => ({ key: a.id, name: a.name, sub: a.institution, type: a.type, kind: { bank: 'bank', retirement: 'pension' }[a.group] || 'invest', price: null, cur: '', day: null, value: paid.sum ? M.cents(a.value + paid.sum) : a.value, cost: a.costMissing.length ? null : a.cost, pl: a.costMissing.length || a.value == null ? null : a.gain, pl_pct: !a.costMissing.length && a.cost ? a.gain / a.cost : null, yearly: null, excellence: false, gone: [...a.missing.filter((m) => m !== a.name).map((m) => a.name + ' · ' + m), ...a.doubt.map((m) => a.name + (m ? ' · ' + m : '')), ...a.stale.map((m) => $t('data.oldPrice', { x: a.name + ' · ' + m.symbol, date: window.MN.dayHe(m.at) })), ...(paid.unsure || newer(a, paid.sum) ? [$t('data.oldDebt', { x: a.name, date: window.MN.dayHe(a.moved > $today() ? $today() : a.moved) })] : []), ...(same.has(a.id) ? [$t('data.maybeTwice', { x: a.name })] : [])] })) : []; };
  /* bank rows that are not spending: money moved into the owner's accounts, and payments of a card whose purchases are counted one by one */
  window.mnBookMoves = (bank) => {
    const out = new Set(); if (!window.ARNAK_ME.book) return out; const D = (id) => { const d = dash.data(id); return d.status === 'ok' ? d.data : []; }, day = (b) => String(b.date).slice(0, 10), gone = bank.filter((b) => /^out$/i.test(b.dir) && b.amount > 0);
    for (const c of R.debts(D('b_debts'), read()).rows) if (c.card && c.cards.length) for (const b of gone) if (c.words.some((w) => (b.what + ' ' + b.note).toLowerCase().includes(w.toLowerCase()))) out.add(b);
    /* by what the owner wrote in the link, never by an amount that happens to be equal: the bank line must also name the account or its institution */
    const tab = D('b_accounts'), list = R.accounts(tab, read()).rows, by = new Map(list.map((a) => [a.id, a])), sheet = window.ArnakText.currency;
    for (const f of movements(D('b_activity'), tab, list).rows) {
      if (f.type !== 'deposit' || f.currency !== sheet) continue; const a = by.get(f.account), names = [a.institution, a.name.split('·')[0], a.id].map((n) => n.trim().toLowerCase()).filter((n) => n.length > 2);
      const c = gone.filter((b) => !out.has(b) && Math.abs(b.amount - f.amount) < 0.005 && Math.abs(M.days(day(b), f.date)) <= 7 && names.some((n) => (b.what + ' ' + b.note).toLowerCase().includes(n))); if (c.length) out.add(c[0]);
    }
    return out;
  };
  const WORDS = { half_transfer: 'data.book_half_transfer', half_exchange: 'data.book_half_exchange', oversold: 'data.book_oversold', split_of_nothing: 'data.book_split_of_nothing', cancel_alone: 'data.book_cancel_alone', cancel_unsure: 'data.book_cancel_unsure', two_markets: 'data.book_two_markets', price_before_split: 'data.book_price_before_split', split_missing: 'data.book_split_missing', maybe_repeated: 'data.book_maybe_repeated', balance_gap: 'data.book_balance_gap', maybe_linked: 'data.book_maybe_linked', differs: 'data.book_differs', price_unit: 'data.book_price_unit', price_run: 'data.book_price_run', rate_run: 'data.book_rate_run', rate_apart: 'data.book_rate_apart', value_differs: 'data.book_value_differs', cash_below: 'data.book_cash_below', price_per_100: 'data.book_price_per_100' };
  /* what the owner should look at: rows left out, and things that don't fit */
  window.mnBookIssues = () => {
    if (!window.ARNAK_ME.book) return []; const d = dash.data('book'), k = d.status === 'ok' && d.data[0], q = dash.data('b_debts'), left = [...(k ? k.left : []), ...(q.status === 'ok' ? R.debts(q.data, read()).issues : [])], out = [], tabs = {};
    for (const i of left) (tabs[i.tab] ??= []).push(i.row); for (const t in tabs) out.push({ tab: t, rows: tabs[t] }); if (k) for (const why in WORDS) { const l = k.issues.filter((i) => i.why === why); if (l.length) out.push({ why, text: WORDS[why], rows: l.map((i) => i.row || i.what), n: l.length }); }
    out.push(...window.mnCashIssues());
    /* an import that stopped halfway, and rows of a file that never came in. Reading the same file again without a gap settles it */
    const rows = (id) => { const x = dash.data(id); return x.status === 'ok' ? x.data : []; }, list = rows('b_imports').length ? window.ArnakImportPlan.history({ Imports: rows('b_imports'), Activity: rows('b_activity'), Positions: rows('b_positions') }, read()) : [];
    /* the same document: by its signature, or, when one of the two has none or they were made in two ways, by name, kind and account, with periods that overlap. One shared day is not enough: a line of the 5th can end one statement and begin the next. Another document never settles it, also not next month's file with the same name */
    const drive = (x) => /^drive:/.test(x.signature), apart = (a, b) => !!(a.to && b.from && (a.to < b.from || (a.to === b.from && a.from !== a.to && b.from !== b.to))), same = (x, h) => (x.signature && h.signature && drive(x) === drive(h) ? x.signature === h.signature && (!drive(h) || x.account === h.account) : !!h.file && h.file !== '—' && x.file === h.file && x.kind === h.kind && x.account === h.account && !apart(x, h) && !apart(h, x));
    list.forEach((h, i) => { if (h.state === 'part') out.push({ why: 'import_part', text: 'data.import_part', rows: [h.file], n: h.rows - h.live - h.cancelled, tab2: 'Imports' }); else if (h.state === 'done' && h.left && !list.slice(0, i).some((x) => same(x, h) && x.state === 'done' && !x.left)) out.push({ why: 'import_left', text: 'data.import_left', rows: [h.file], n: h.left, tab2: 'Imports' }); });
    return out;
  };
})();

;
/* Arnak · the words of files from banks and brokers: headings of columns, and kinds of movements. English, Hebrew, German, French and Spanish together.
   Not texts of the screen: they are matched against what a file says, so they never change with the language of the app. A word that isn't here is asked about, never guessed.
   One broker's own words don't belong here but in its format: docs/agent/import.md */
(function (root) {
  'use strict';
  /* headings people meet, the best first. en · he · de · fr · es */
  const DATE = 'trade date|run date|transaction date|activity date|deal date|execution date|date|date/time|datetime|booking date|תאריך עסקה|תאריך ביצוע|תאריך|handelsdatum|datum|date operation|fecha operacion|fecha|settlement date|process date|time';
  const COMMON = { symbol: 'symbol|ticker|ticker symbol|stock symbol|security symbol|instrument symbol|סימול|מספר נייר|symbole|simbolo|isin|instrument code|security id', isin: 'isin|isin code|isin number', exchange: 'exchange|listing exchange|primary exchange|stock exchange|trading venue|market|בורסה|handelsplatz|borse|bourse|place de cotation|mercado|bolsa', name: 'description|security description|security name|name|security|instrument|product|company|details|שם נייר|שם הנייר|תיאור|bezeichnung|name des wertpapiers|libelle|descripcion|producto', quantity: 'quantity|qty|units|shares|no. of shares|number of shares|volume|כמות|stuck|anzahl|quantite|cantidad|titulos', currency: 'currency|ccy|currency code|trade currency|currency primary|מטבע|wahrung|devise|divisa|moneda', account: 'account number|account|account id|account name|מספר חשבון|חשבון|konto|compte|cuenta' };
  const KINDS = {
    activity: { date: DATE, type: 'action|transaction type|activity type|type|transaction|activity|trans code|side|buy/sell|operation|סוג פעולה|פעולה|סוג תנועה|typ|vorgang|type operation|tipo|operacion', ...COMMON, price: 'price|unit price|share price|price per share|trade price|execution price|t. price|שער|מחיר|kurs|preis|cours|prix|precio', amount: 'net amount|net value|net proceeds|net cash|amount|total amount|cash amount|proceeds|total|value|סכום נטו|סכום|תמורה|betrag|montant net|montant|importe neto|importe', in: 'money in|paid in|credit|credits|זכות|gutschrift|credito', out: 'money out|paid out|debit|debits|חובה|belastung|debito', fee: 'commission|commissions|fee|fees|charges|commission/fee|comm/fee|fees & comm|brokerage|transaction fee|regulatory fee|sec fee|עמלה|עמלות|gebuhr|gebuhren|provision|frais|commissions et frais|comision|comisiones', tax: 'tax|taxes|withholding tax|tax withheld|stamp duty|מס|steuer|steuern|taxe|impuesto|retencion', ref: 'transaction id|trade id|reference|reference number|ref|ref.|confirmation number|execution id|order id|id|אסמכתא|referenz|referencia' },
    positions: { date: 'as of date|as of|valuation date|position date|date|תאריך', ...COMMON, price: 'last price|market price|current price|closing price|price|שער|מחיר|kurs|cours|precio', value: 'market value|current value|position value|total value|value|שווי שוק|שווי|marktwert|kurswert|valeur|valor de mercado', cost: 'cost basis|cost basis total|total cost|book cost|total cost basis|cost|עלות|einstandswert|cout total|coste total', average: 'average cost|average price|avg price|avg cost|average cost basis|cost per share|unit cost|cost basis per share|מחיר ממוצע|einstandskurs|prix de revient|precio medio' },
    /* bank accounts and credit cards */
    cash: { date: 'transaction date|date of transaction|purchase date|started date|booking date|posting date|posted date|post date|date posted|completed date|value date|date|datetime|date/time|תאריך עסקה|תאריך רכישה|תאריך|buchungstag|buchungsdatum|buchung|datum|valutadatum|wertstellung|date operation|date d\'operation|date de l\'operation|date comptable|date de valeur|fecha operacion|fecha de operacion|fecha valor|fecha|data', type: 'transaction type|type|activity type|trans type|details type|buchungstext|umsatzart|mutatiesoort|type operation|tipo de movimiento|tipo|סוג עסקה|סוג תנועה|סוג פעולה', flow: 'debit/credit|credit/debit|debit or credit|credit or debit|credit debit indicator|dr/cr|cr/dr|d/c|in/out|direction|af bij|soll/haben|s/h|sens', name: 'description|transaction description|original description|merchant|merchant name|payee|payee name|name / description|name|counterparty|counterparty name|counter party|partner name|narrative|particulars|transaction details|details|שם בית עסק|שם בית העסק|בית עסק|תיאור|תיאור הפעולה|פרטים|הפעולה|beguenstigter/zahlungspflichtiger|begunstigter/zahlungspflichtiger|auftraggeber/empfanger|auftraggeber / empfanger|auftraggeber/beguenstigter|auftraggeber/begunstigter|empfanger|zahlungsempfanger|naam / omschrijving|omschrijving|libelle|libelle operation|concepto|descripcion|beschreibung|bezeichnung', memo: 'memo|notes|note|extended details|payment reference|remittance information|additional information|verwendungszweck|mededelingen|observaciones|informations complementaires|הערות|פירוט נוסף', amount: 'amount|transaction amount|billing amount|charge amount|value|סכום חיוב|סכום החיוב|סכום|סכום פעולה|betrag|umsatz|bedrag|montant|importe|importo', in: 'money in|paid in|credit|credits|credit amount|deposits|deposit|amount credited|זכות|gutschrift|haben|credito|abono|ingresos', out: 'money out|paid out|debit|debits|debit amount|withdrawals|withdrawal|amount debited|חובה|belastung|soll|debito|cargo|gastos', balance: 'running balance|running bal.|running bal|balance|account balance|closing balance|balance after|balance after transaction|יתרה|היתרה|saldo|saldo nach buchung|saldo na mutatie|kontostand|solde', category: 'category|merchant category|spending category|קטגוריה|ענף|kategorie|categorie|categoria', currency: COMMON.currency + '|waehrung|valuta|munt|billing currency', account: 'account number|account no.|account no|account|account id|account name|card no.|card no|card number|card|last 4 digits|card last 4 digits|מספר חשבון|חשבון|מספר כרטיס|ארבע ספרות אחרונות|konto|kontonummer|iban|iban auftragskonto|auftragskonto|rekening|compte|cuenta|tarjeta', ref: 'transaction id|transaction reference|reference number|reference|ref|ref.|id|fitid|אסמכתא|אסמכתה|referenz|referencia' },
  };
  /* what a line of a bank or a card says it is. Read together: core meaning in import/cash.js. What isn't certain is asked */
  const CASH_WORDS = {
    /* the way the money went, in a column of its own (Debit, Credit, Dr, S, Af) or in the kind of movement */
    out: /\bdebits?\b|^d(r|b)?\.?$|^out$|outgoing|withdraw|\bpurchase\b|^sale$|\bpos\b|\batm\b|\bfees?\b|^soll$|^s$|^af$|lastschrift|kartenzahlung|gebuhr|^debito$|^cargo$|\bcheque paid\b|חובה|^חיוב/, in: /\bcredit\b(?! ?(card|crd))|^cr?\.?$|^in$|incoming|\bdeposit\b|\brefund|\breturn\b|^haben$|^h$|^bij$|gutschrift|gehalt|^credito$|^abono$|זכות|זיכוי/,
    refund: /refund|\breturn(ed)?\b|reversal|chargeback|erstattung|ruckerstattung|remboursement|reembolso|devolucion|זיכוי|החזר/, tax: /\btax|\birs\b|hmrc|finanzamt|steuer|impuesto|impot|מס הכנסה/, fee: /\bfees?\b|gebuhr|entgelt|\bfrais\b|comision|עמל[הת]|interest charge|finance charge/,
    salary: /salary|payroll|\bwages?\b|\bgehalt|\blohn\b|\bsalaire\b|\bnomina\b|\bsalaris\b|stipendio|משכורת/,
    /* the bill of a credit card, on the bank's side: a card's own name and a payment. Visa or Mastercard alone may be a shop paid with a debit card */
    bill: /(credit ?(card|crd)|crcardpmt|cardmember|card services|barclaycard|american express|\bamex\b|kreditkarten?|carte de credit|tarjeta de credito).*(payment|pymt|\bpmt\b|auto ?pay|e-?pay|\bbill\b|serv|direct debit|abrechnung|zahlung|ausgleich|prelevement|recibo|pago)|(payment|pymt|\bpmt\b|auto ?pay|\bbill\b|direct debit|zahlung|pago|paiement).*(credit ?(card|crd)|barclaycard|american express|\bamex\b|kreditkarte|carte de credit|tarjeta de credito)|kreditkartenabrechnung/, billMaybe: /(\bvisa\b|master ?card|diners|discover)\b.*(payment|pymt|\bpmt\b|auto ?pay|\bbill\b)|(payment|auto ?pay|\bbill\b).*(\bvisa\b|master ?card|diners|discover)/, shop: /debit card\b|visa debit|debit visa|\bpurchase\b|\bpos\b|contactless/,
    /* the same bill on the card's side */
    paid: /payment|\bpymt\b|\bpmt\b|auto ?pay|thank you|zahlung|einzahlung|uberweisung|lastschrift|\bpago\b|paiement|תשלום|direct debit/,
    own: /internal transfer|own account|between (my |own |your )?accounts|(transfer|xfer|tfr).*\b(to|from)\b.*\b(savings?|sav|checking|chk|current account|money market|pot|vault)\b|umbuchung|\btraspaso\b|virement interne|העברה עצמית|בין חשבונות/, transfer: /transfer|\bxfer\b|\btfr\b|\btrf\b|\btrsf\b|uberweisung|\bvirement\b|bonifico|overboeking|העברה/,
  };
  /* a card's or a bank's own category → Arnak's. The first that fits; none fits: left empty */
  const CASH_CATS = [['Food & Drinks', /grocer|supermarket|food|restaurant|dining|\bdrink|eating|coffee|\bcafe|lebensmittel|alimentacion|courses|מזון|מסעדות/], ['Transport', /transport|\bgas\b|fuel|automotive|\btaxi|parking|commut|\bauto\b|תחבורה|דלק/], ['Travel', /travel|airfare|airline|hotel|lodging|holiday|reise|viaje|voyage|תיירות/], ['Health', /health|medical|pharmac|wellness|gesundheit|salud|sante|בריאות/], ['Bills', /bills?\b|utilit|phone|internet|insurance|\bfees?\b|\brent\b|\bhome\b|חשמל|תקשורת|ביטוח/], ['Going out', /entertainment|nightlife|\bbars?\b|leisure|בילוי|פנאי/], ['Studies', /education|school|tuition|bildung|חינוך/], ['Subscriptions', /subscription|streaming/], ['Shopping', /shopping|merchandise|clothing|department|retail|einkauf|compras|אופנה/], ['Hobbies', /hobb|sport/]];
  /* an earlier movement taken back. A reverse split is not one */
  const CANCEL = /\bcancel\w*|\breversal\w*|\breversed\b|\breverse(?![- ]?(stock |share )?split)\b|\bstorno\w*|\bstornier\w*|\bannul\w*|\banulaci\w*|\bruckbuchung|ביטול/;
  const WORDS = [['', /^cancell?ed$|^void(ed)?$|\bcorrect(ed|ion)?\b|berichtig|\bshort\b|\boptions?\b|\bcall\b|\bput\b|assign|exercis|expir|to (open|close|cover)\b/], ['cancel', CANCEL], ['cash_in_lieu', /in lieu|cash for fraction|fractional (share|entitlement)|barabfindung|spitzenausgleich|rompus/], ['reinvest', /re-?invest|wiederanlage|reinversion|השקעה חוזרת/], ['split', /split|פיצול/], ['dividend', /(tax[- ]?(exempt|free)|(non-?)?taxable).*(dividend|distribution)|(dividend|distribution).*(tax[- ]?(exempt|free)|(net of|after|before|less) tax|taxable)/], ['interest', /(tax[- ]?(exempt|free)|(non-?)?taxable).*interest|interest.*(tax[- ]?(exempt|free)|(net of|after|before) tax|taxable)/], ['tax', /withh|(dividend|distribution|\bdiv\b|\bnra\b|non-?resident|interest).*\btax(es)?\b|\btax(es)? (on|adj|adjustment|refund|reclaim)\b|מס.*דיבידנד|\btax(es)? (paid|withheld)|foreign tax|^tax|quellensteuer|^steuer|^מס\b|ניכוי מס|retencion/], ['fx', /exchange|forex|\bfx\b|currency conver|המרת מטבע|המרה|devisen/], ['employer_match', /employer|company match|match(ing)? contribution/], ['contribution', /contribution|הפרשה|הפקדת עובד/], ['dividend', /dividend|distribution|\bdiv\b|דיבידנד|ausschuttung/], ['interest', /interest|ריבית|zinsen|interets|intereses/], ['fee', /\bfees?\b|charge|commission|עמלה|gebuhr|frais|comision/],
    ['sell', /\bsold\b|\bsell\b|\bsale\b|verkauf|\bvente\b|\bventa\b|מכירה/], ['buy', /\bbought\b|\bbuy\b|purchase|\bkauf\b|\bachat\b|\bcompra\b|קניה|קנייה|רכישה/], ['transfer_in', /(stock|shares?|securities)( transfer(red)?)? in\b|transfer(red)? in\b/], ['transfer_out', /(stock|shares?|securities)( transfer(red)?)? out\b|transfer(red)? out\b/], ['deposit', /deposit|cash in\b|paid in|(funds|wire|ach|cash).*(received|\bin\b)|הפקדה|einzahlung|depot de fonds|ingreso/], ['withdrawal', /withdraw|cash out|paid out|(funds|wire|ach|cash).*(sent|disburs|\bout\b)|משיכה|auszahlung|retrait|retirada/]];
  /* TOTAL: a line may be a total. SUM: it can be nothing else. 'Total Stock Market ETF' is a security, 'Total' and 'Account total' are not */
  const API = { KINDS, WORDS, CASH_WORDS, CASH_CATS, CANCEL, SUM: /^((account |portfolio )?(sub-?\s?|grand )?totals?( (account|portfolio|market|assets?|value|holdings?|positions?|securities|cash|usd|eur|gbp|ils))*|סה"?כ.*|סך הכל.*|summe.*|gesamt(summe|wert|betrag)?)\s*:?$/i, TOTAL: /^(sub-?\s?total|grand total|totals?\b|סה"?כ|סך הכל|summe|gesamt)/i, CASH: /^cash\b|^מזומן|^bargeld|^liquidit|^efectivo/i };
  if (typeof module !== 'undefined' && module.exports) module.exports = API; else root.ArnakImportWords = API;
})(typeof window !== 'undefined' ? window : globalThis);

;
/* Arnak · import, step 1: a file's bytes → its lines and cells. Pure functions: no page, no storage, no network.
   Nothing is repaired in silence. A line that can't be split for certain is kept and marked broken, and the lines after it are still read. */
(function (root) {
  'use strict';
  const starts = (b, ...x) => x.every((v, i) => b[i] === v);
  /* hebrew: what an old file without Unicode is taken for */
  function decode(bytes, o) {
    const b = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes); if (starts(b, 0x50, 0x4b, 3, 4) || starts(b, 0xd0, 0xcf, 0x11, 0xe0)) return { error: 'excel' }; if (starts(b, 0x25, 0x50, 0x44, 0x46)) return { error: 'pdf' };
    const as = (n, fatal) => new TextDecoder(n, { fatal: !!fatal }).decode(b); let text;
    if (starts(b, 0xff, 0xfe)) text = as('utf-16le'); else if (starts(b, 0xfe, 0xff)) text = as('utf-16be'); else { if (b.subarray(0, 4000).includes(0)) return { error: 'binary' }; try { text = as('utf-8', true); } catch (e) { text = as(o && o.hebrew ? 'windows-1255' : 'windows-1252'); } }
    return check(text);
  }
  /* pasted text takes the same way */
  function check(text) { const t = String(text || '').replace(/^\ufeff/, ''); return !t.trim() ? { error: 'empty' } : /^\s*(<!doctype|<html|<\?xml|<table)/i.test(t) ? { error: 'page' } : { text: t }; }

  /* one pass with one separator → [{ line, cells, broken }] */
  function split(text, sep) {
    const out = []; let i = 0, line = 1; const N = text.length;
    while (i < N) {
      const from = i, first = line, cells = []; let broken = '', done = false;
      while (!done) {
        let j = i; while (text[j] === ' ') j++; let cell;
        if (text[j] === '"') {
          let k = j + 1, v = '', nl = 0, closed = false; while (k < N && nl <= 20) { const c = text[k]; if (c === '"') { if (text[k + 1] === '"') { v += '"'; k += 2; continue; } closed = true; k++; break; } if (c === '\n') nl++; v += c; k++; }
          while (text[k] === ' ') k++; if (!closed || (k < N && text[k] !== sep && text[k] !== '\n' && text[k] !== '\r')) { broken = 'quote'; break; } cell = v; i = k; line += nl;
        } else { let k = i; while (k < N && text[k] !== sep && text[k] !== '\n' && text[k] !== '\r') k++; cell = text.slice(i, k); i = k; }
        cells.push(cell.replace(/[\u200e\u200f\ufeff]/g, '').replace(/\s+/g, ' ').trim());
        if (text[i] === sep) { i++; continue; } if (text[i] === '\r') i++; if (text[i] === '\n') i++; line++; done = true;
      }
      /* a quote that never closes: only its own line is lost to reading, not the rest of the file */
      if (broken) { const e = text.indexOf('\n', from), stop = e < 0 ? N : e; out.push({ line: first, cells: [text.slice(from, stop).trim()], broken }); i = stop + 1; line = first + 1; continue; }
      if (cells.some((c) => c !== '')) out.push({ line: first, cells });
    }
    return out;
  }
  const usual = (lines) => { const n = {}; for (const l of lines) if (!l.broken) n[l.cells.length] = (n[l.cells.length] || 0) + 1; const w = Object.keys(n).sort((a, b) => n[b] * (b - 1) - n[a] * (a - 1))[0]; return w ? { width: +w, n: n[w] } : { width: 0, n: 0 }; };
  /* the separator that cuts most lines into the same number of cells */
  function parse(text) {
    const t = String(text).replace(/^\ufeff/, '').replace(/\r(?!\n)/g, '\n'), sample = t.slice(0, 60000); let best = ',', top = 0;
    for (const s of [',', ';', '\t', '|']) { const u = usual(split(sample, s)), score = u.n * (u.width - 1); if (score > top) { top = score; best = s; } }
    const lines = split(t, best); return { separator: best, lines, width: usual(lines).width, signature: hash(t.trim()) };
  }
  /* a short, steady code for a text. Not a secret and not a proof: it only tells equal from different */
  function hash(s) { let a = 0xdeadbeef, b = 0x41c6ce57; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); } a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909); b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909); return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36); }
  const API = { decode, check, parse, hash };
  if (typeof module !== 'undefined' && module.exports) module.exports = API; else root.ArnakImportFile = API;
})(typeof window !== 'undefined' ? window : globalThis);

;
/* Arnak · import, before step 1: an Excel file (.xlsx) → its sheets as text, so that everything after it is the same as for a CSV file. No page, no storage, no network, no library.
   A cell is taken as it is stored: a number stays a number, a date becomes 2026-12-24. Row 7 of the sheet is line 7 of the text. What can't be read for certain isn't guessed: a formula without a result, and an error, stay visible as such.
   An old file (.xls), a locked one or a damaged one can't be read here: { error: 'excel' } */
(function (root) {
  'use strict';
  const MOST = 60e6, ROWS = 100000, COLS = 200, NO = () => { throw new Error('excel'); };          // a file that unpacks to more than this isn't a statement
  const is = (b) => b[0] === 0x50 && b[1] === 0x4b && b[2] === 3 && b[3] === 4;
  /* the files inside, from the list at the end of the zip */
  function list(b) {
    const v = new DataView(b.buffer, b.byteOffset, b.byteLength); let e = b.length - 22; while (e >= 0 && e > b.length - 65558 && v.getUint32(e, true) !== 0x06054b50) e--; if (e < 0 || v.getUint32(e, true) !== 0x06054b50) NO();
    const out = new Map(), n = v.getUint16(e + 10, true); let p = v.getUint32(e + 16, true); if (n === 0xffff || p === 0xffffffff) NO();
    for (let i = 0; i < n; i++) { if (v.getUint32(p, true) !== 0x02014b50) NO(); const l = v.getUint16(p + 28, true), name = new TextDecoder().decode(b.subarray(p + 46, p + 46 + l)); out.set(name.replace(/\\/g, '/').replace(/^\//, '').toLowerCase(), { flags: v.getUint16(p + 8, true), how: v.getUint16(p + 10, true), size: v.getUint32(p + 20, true), at: v.getUint32(p + 42, true) }); p += 46 + l + v.getUint16(p + 30, true) + v.getUint16(p + 32, true); }
    return out;
  }
  async function unpack(b, f, left) {
    const v = new DataView(b.buffer, b.byteOffset, b.byteLength); if (f.flags & 1 || v.getUint32(f.at, true) !== 0x04034b50) NO(); const from = f.at + 30 + v.getUint16(f.at + 26, true) + v.getUint16(f.at + 28, true), raw = b.subarray(from, from + f.size); if (raw.length !== f.size) NO();
    let got; if (f.how === 0) got = raw; else if (f.how === 8) { const r = new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader(), parts = []; let n = 0; for (;;) { const { done, value } = await r.read(); if (done) break; n += value.length; if (n > left.n) { r.cancel().catch(() => 0); NO(); } parts.push(value); } got = new Uint8Array(n); let k = 0; for (const x of parts) { got.set(x, k); k += x.length; } } else NO();
    left.n -= got.length; if (left.n < 0) NO(); const s = new TextDecoder(got[0] === 0xff && got[1] === 0xfe ? 'utf-16le' : 'utf-8').decode(got); return s.replace(/<!--[\s\S]*?-->/g, '').replace(/<(\/?)[\w.-]+:(?=[\w.-]+[\s/>])/g, '<$1');          // <x:row> is <row>
  }
  const plain = (s) => s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>|&(#x[\da-f]+|#\d+|\w+);/gi, (m, c, e) => (c != null ? c : e[0] === '#' ? String.fromCodePoint(/^#x/i.test(e) ? parseInt(e.slice(2), 16) : +e.slice(1)) : { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" }[e] || m)).replace(/_x([\dA-F]{4})_/g, (m, h) => String.fromCharCode(parseInt(h, 16)));
  const attr = (tag, k) => { const m = new RegExp('\\s(?:[\\w.-]+:)?' + k + '\\s*=\\s*(?:"([^"]*)"|\'([^\']*)\')').exec(tag); return m ? plain(m[1] ?? m[2]) : ''; }, tags = (x, n) => x.match(new RegExp('<' + n + '(?=[\\s/>])[^>]*>', 'g')) || [];
  /* the words of a text cell; how to pronounce them (rPh) isn't part of them */
  const words = (x) => [...x.replace(/<rPh[\s>][\s\S]*?<\/rPh>/g, '').matchAll(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g)].map((m) => plain(m[1])).join('');
  /* 'date', 'time' or '' for a number format */
  function kind(id, code) { if (code == null) return (id >= 14 && id <= 17) || id === 22 || (id >= 27 && id <= 36) || (id >= 50 && id <= 58) ? 'date' : (id >= 18 && id <= 21) || (id >= 45 && id <= 47) ? 'time' : ''; const c = code.split(';')[0].replace(/"[^"]*"|\\.|_.|\*./g, '').replace(/\[(?!h+\]|m+\]|s+\])[^\]]*\]/gi, ''); return /general/i.test(c) || /[#?]|0(?!0*$)/.test(c.replace(/s\.0+/gi, 's')) ? '' : /[yd]/i.test(c) || /m{3}/i.test(c) ? 'date' : /[hs]/i.test(c) ? 'time' : ''; }
  const two = (n) => String(n).padStart(2, '0');
  /* a day is counted from 1900 (with a 29 February 1900 that never was) or, in some files from a Mac, from 1904 */
  function day(n, k, mac) { const s = Math.round((n - Math.floor(n)) * 86400), time = two(Math.floor(s / 3600) % 24) + ':' + two(Math.floor(s / 60) % 60); if (k === 'time' && n < 1) return time; let d = Math.floor(n) + (s === 86400 ? 1 : 0); if (n < 0 || d > 200000 || (!mac && d === 60)) return ''; if (mac) d += 1462; else if (d < 60) d++; const t = new Date(Date.UTC(1899, 11, 30) + d * 864e5); return t.getUTCFullYear() + '-' + two(t.getUTCMonth() + 1) + '-' + two(t.getUTCDate()) + (s && s !== 86400 ? ' ' + time : ''); }
  /* the shortest writing of the stored number: 0.1 + 0.2 is stored as 0.30000000000000004. Three decimals get a 0 behind them, because 1.234 could also be read as 1,234 */
  function number(v) { const n = Number(v); if (v.trim() === '' || !Number.isFinite(n)) return null; let s = String(+n.toPrecision(15)); if (/e/.test(s)) s = Math.abs(n) < 1 ? n.toFixed(12).replace(/\.?0+$/, '') : String(BigInt(Math.round(n))); return /\.\d{3}$/.test(s) ? s + '0' : s; }
  const column = (r) => { let n = 0; for (const c of r) { const k = c.charCodeAt(0) - 64; if (k < 1 || k > 26) break; n = n * 26 + k; } return n - 1; }, quoted = (s) => '"' + s.replace(/\s+/g, ' ').trim().replace(/"/g, '""') + '"';
  function sheet(x, shared, styles, mac) {
    const rows = []; let r = 0, width = 0, filled = 0;
    for (const m of x.matchAll(/<row(?=[\s/>])((?:"[^"]*"|'[^']*'|[^>"'])*?)(?:\/>|>([\s\S]*?)<\/row>)/g)) {
      r = +attr(' ' + m[1], 'r') || r + 1; if (r > ROWS) NO(); const cells = []; let c = -1;
      for (const q of (m[2] || '').matchAll(/<c(?=[\s/>])((?:"[^"]*"|'[^']*'|[^>"'])*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
        const a = ' ' + q[1], at = attr(a, 'r'), t = attr(a, 't') || 'n', body = q[2] || '', v = /<v(?:\s[^>]*)?>([\s\S]*?)<\/v>/.exec(body); c = at ? column(at.toUpperCase()) : c + 1; if (c < 0 || c >= COLS) { if (c < 0 || body) NO(); continue; } let s = '';
        if (t === 'inlineStr') s = words(body); else if (!v) s = /<f[\s/>]/.test(body) ? '#?' : ''; else if (t === 's') { s = shared[+v[1]]; if (s == null) NO(); } else if (t === 'n' && !v[1].trim()) s = /<f[\s/>]/.test(body) ? '#?' : ''; else if (t === 'n') { const k = styles[+attr(a, 's') || 0], n = Number(v[1]); s = k && Number.isFinite(n) ? day(n, k, mac) || '#?' : number(v[1]) ?? plain(v[1]); } else if (t === 'd') s = plain(v[1]).replace(/T00:00(:00(\.0+)?)?Z?$/, ''); else s = plain(v[1]);
        s = String(s).replace(/\s+/g, ' ').trim(); if (s) { cells[c] = s; width = Math.max(width, c + 1); }
      }
      if (cells.length) { rows[r - 1] = cells; filled++; }
    }
    return { rows: filled, width, text: Array.from(rows, (l) => (l ? Array.from({ length: width }, (_, i) => quoted(l[i] || '')).join('\t') : '')).join('\n') + '\n' };
  }
  /* → { sheets: [{ name, rows, text }] }, only sheets the owner can see and that hold a table, or { error } */
  async function read(bytes) {
    try {
      const b = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes); if (!is(b)) NO(); const files = list(b), left = { n: MOST }, get = async (n) => { const f = files.get(n.toLowerCase()); return f ? unpack(b, f, left) : ''; };
      const top = await get('_rels/.rels'), main = tags(top, 'Relationship').find((t) => /\/officeDocument$/.test(attr(t, 'Type'))), book = (main ? attr(main, 'Target') : 'xl/workbook.xml').replace(/^\//, ''), dir = book.slice(0, book.lastIndexOf('/') + 1), w = await get(book); if (!/<workbook[\s>]/.test(w)) NO();
      const path = (t) => { if (t[0] === '/') return t.slice(1); const l = []; for (const p of (dir + t).split('/')) if (p === '..') l.pop(); else if (p !== '.') l.push(p); return l.join('/'); }, links = tags(await get(dir + '_rels/' + book.slice(dir.length) + '.rels'), 'Relationship').map((t) => ({ id: attr(t, 'Id'), type: attr(t, 'Type').split('/').pop(), to: path(attr(t, 'Target')) })), of = (type) => { const l = links.find((k) => k.type === type); return l ? get(l.to) : ''; };
      const shared = [...(await of('sharedStrings')).matchAll(/<si(?:\s[^>]*)?(?:\/>|>([\s\S]*?)<\/si>)/g)].map((m) => words(m[1] || '')), st = await of('styles'), own = new Map(tags(st, 'numFmt').map((t) => [+attr(t, 'numFmtId'), attr(t, 'formatCode')])), xfs = /<cellXfs[\s>][\s\S]*?<\/cellXfs>/.exec(st), styles = xfs ? tags(xfs[0], 'xf').map((t) => { const i = +attr(t, 'numFmtId') || 0; return kind(i, own.get(i)); }) : [];
      const mac = tags(w, 'workbookPr').some((t) => /^(1|true)$/.test(attr(t, 'date1904'))), out = []; let any = false;
      for (const t of tags(w, 'sheet')) { const l = links.find((k) => k.id === attr(t, 'id')); if (!l || l.type !== 'worksheet' || /hidden/i.test(attr(t, 'state'))) continue; const x = await get(l.to); if (!/<worksheet[\s>]/.test(x)) NO(); const s = sheet(x, shared, styles, mac); if (s.rows) any = true; if (s.rows > 1 && s.width > 1) out.push({ name: attr(t, 'name'), rows: s.rows, text: s.text }); }
      return out.length ? { sheets: out } : { error: any ? 'table' : 'empty' };
    } catch (e) { return { error: 'excel' }; }
  }
  const API = { is, read, kind, day, number };
  if (typeof module !== 'undefined' && module.exports) module.exports = API; else root.ArnakImportExcel = API;
})(typeof window !== 'undefined' ? window : globalThis);

;
/* Arnak · import, step 2: which column is what. Pure functions.
   The result is a "map", plain data: { kind, format, header, columns: { field: [names of columns] }, order, decimal, types: { word: type }, amountIs, account, accounts, date }.
   A remembered format is such a map with a name. A broker added by an agent (add, below) is one too, with a match function and, for odd files, a rows function. docs/agent/import.md */
(function (root) {
  'use strict';
  const node = typeof module !== 'undefined' && module.exports, R = node ? require('../core/read.js') : root.ArnakRead, F = node ? require('./file.js') : root.ArnakImportFile, { KINDS, WORDS, CANCEL } = node ? require('../rules/import-words.js') : root.ArnakImportWords;
  for (const k in KINDS) for (const f in KINDS[k]) KINDS[k][f] = KINDS[k][f].split('|');
  const FIELDS = Object.fromEntries(Object.keys(KINDS).map((k) => [k, Object.keys(KINDS[k])])), MANY = ['fee', 'tax'];
  const plain = (h) => String(h).normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s*[([][^)\]]*[)\]]\s*/g, ' ').replace(/[*#:"]/g, '').replace(/\s+/g, ' ').trim();
  /* names of the columns, each one once */
  const names = (cells) => { const seen = {}; return cells.map((c, i) => { const n = c || '(' + (i + 1) + ')'; seen[n] = (seen[n] || 0) + 1; return seen[n] > 1 ? n + ' (' + seen[n] + ')' : n; }); };
  function guess(header, kind) {
    const p = header.map(plain), used = new Set(), out = {}; for (const f of FIELDS[kind]) { const hits = []; for (const w of KINDS[kind][f]) p.forEach((h, i) => { if (h === w && !used.has(i) && !hits.includes(i)) hits.push(i); }); const take = MANY.includes(f) ? hits : hits.slice(0, 1); take.forEach((i) => used.add(i)); if (take.length) out[f] = take.map((i) => header[i]); }
    return out;
  }
  const money = (c) => c.amount || c.in || c.out || c.price;
  /* want: 'cash' or 'activity', when the owner said what the file is for. A bank or card file has a description and money, and nothing about securities */
  function kindOf(header, want) {
    const a = guess(header, 'activity'), p = guess(header, 'positions'), c = guess(header, 'cash'); if (c.date && (c.amount || c.in || c.out) && (c.name || c.memo) && !a.symbol && !a.isin && !a.quantity && !a.price && !p.symbol && !(want === 'activity' && a.type)) return ['cash', c]; if (a.date && a.type && money(a)) return ['activity', a];
    if (p.symbol && p.quantity && (p.value || p.cost || p.average || (p.price && !p.date)) && !a.type) return ['positions', p]; if (a.date && a.symbol && a.quantity && money(a)) return ['activity', a]; return ['', {}];
  }

  /* ---------- the words of the file → the types of the Activity tab. What isn't certain is '' and the owner is asked ---------- */
  const wordOf = (v) => String(v).normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
  const typeOf = (w, types) => { const k = wordOf(w); if (types && types[k]) return types[k]; for (const [t, re] of WORDS) if (re.test(k)) return t; return ''; };

  /* what a cancelled movement was: 'Cancel Buy' → buy. '' when the words don't say */
  const baseOf = (w, types) => { const t = typeOf(wordOf(w).replace(new RegExp(CANCEL.source, 'g'), ' '), types); return t === 'cancel' || t === 'none' ? '' : t; };

  /* ---------- formats a person or an agent added ---------- */
  const ADDED = []; function add(f) { if (!f || !f.id || !f.columns || typeof f.match !== 'function') throw new Error('a format needs id, match and columns: docs/agent/import.md'); const i = ADDED.findIndex((x) => x.id === f.id); if (i >= 0) ADDED[i] = f; else ADDED.push(f); }
  const byId = (id) => ADDED.find((f) => f.id === id), linesOf = (file, map) => { const f = map.format && byId(map.format); return f && f.rows ? f.rows(file.lines) : file.lines; };

  /* evidence in the file itself comes first; what was remembered fills only what the file can't show */
  function detect(file, o) {
    const saved = (o && o.saved) || [], own = ADDED.find((f) => { try { return f.match(file.lines); } catch (e) { return false; } }), m = { kind: '', format: own ? own.id : '', name: own ? own.name : '', head: -1, header: [], columns: {}, order: '', decimal: '', types: {}, amountIs: '', account: '', accounts: {}, fresh: {}, date: '' };
    const lines = linesOf(file, m), good = lines.map((l, i) => [l, i]).filter(([l]) => !l.broken && !l.other), use = (i, columns, kind) => { m.head = i; m.header = names(lines[i].cells); m.columns = columns; m.kind = kind; };
    if (own) { const want = Object.values(own.columns).flat(), hit = good.find(([l]) => { const n = names(l.cells); return want.every((c) => n.includes(c)); }); if (hit) use(hit[1], own.columns, own.kind || 'activity'); Object.assign(m, { types: { ...(own.types || {}) }, amountIs: own.amountIs || '' }); }
    /* two accounts at one broker have the same columns: then the format is known and the account is asked, unless the owner started from one of them (prefer) */
    const known = (head) => { const l = saved.filter((s) => s.header && s.header.join('\n') === head.join('\n')), hit = l.find((s) => s === (o && o.prefer)) || l[0]; return hit && (hit === (o && o.prefer) || new Set(l.map((s) => s.account)).size < 2 ? hit : { ...hit, account: '' }); };
    const seen = !own && good.slice(0, 80).map(([l, i]) => [i, known(names(l.cells))]).find((x) => x[1]); if (own && m.head >= 0) { const s = known(m.header); if (s) Object.assign(m, { account: s.account || '', accounts: { ...s.accounts } }); }
    if (seen) { const s = seen[1]; use(seen[0], s.columns, s.kind); Object.assign(m, { name: s.name, types: { ...s.types }, amountIs: s.amountIs || '', account: s.account || '', accounts: { ...s.accounts } }); }
    else if (!m.kind) { let top = 0; for (const [l, i] of good.slice(0, 80)) { const [k, c] = kindOf(names(l.cells), o && o.want), n = Object.keys(c).length; if (k && n > top) { top = n; use(i, c, k); } } }
    if (!m.kind) { const first = good.find(([l]) => l.cells.length === file.width); if (first && file.width > 1) { const text = !first[0].cells.some((c) => /\d/.test(c)); if (text) { m.head = first[1]; m.header = names(first[0].cells); } else m.header = first[0].cells.map((c, i) => String(i + 1)); } return m; }
    look(lines, m); const back = seen ? seen[1] : own; if (back) { m.order ||= m.mixed ? '' : back.order || ''; m.decimal ||= back.decimal || ''; } delete m.mixed; return m;
  }
  const at = (m, f) => (m.columns[f] || []).map((n) => m.header.indexOf(n)).filter((i) => i >= 0), cellsOf = (lines, m, fs) => { const l = fs.flatMap((f) => at(m, f)); return lines.slice(m.head + 1).filter((x) => !x.broken && !x.other).flatMap((x) => l.map((i) => x.cells[i] || '')).filter(Boolean); };
  const NUM = ['quantity', 'price', 'amount', 'in', 'out', 'fee', 'tax', 'value', 'cost', 'average', 'balance'], day = (v) => String(v).replace(/,?\s+\d{1,2}:\d\d.*$/, '');
  /* the order of the date and the decimal mark, when the column itself settles them */
  function look(lines, m) { const d = cellsOf(lines, m, ['date']).map(day); m.order = R.order(d); m.mixed = !m.order && d.some((v) => /^\d{1,2}[/.\-]\d{1,2}[/.\-]\d/.test(v)) && ['DMY', 'MDY'].every((x) => d.some((v) => R.date(v) && R.date(v, x) !== R.date(v))); if (m.order === 'YMD') m.order = ''; m.decimal = R.decimal(cellsOf(lines, m, NUM)); return m; }
  /* is this a statement at all? 'yes': its columns are known and hold days and amounts. 'maybe': nothing is known, but one column holds days and another amounts, so the owner may name them. '' = something else: a list of people, a timetable */
  function statement(file, m) {
    const rows = linesOf(file, m).filter((l, i) => i > m.head && !l.broken && !l.other && l.cells.filter(Boolean).length > 1), isDay = (v) => ['', 'DMY', 'MDY'].some((o) => R.date(day(v), o || undefined)), isSum = (v) => /\d/.test(v) && !isDay(v) && !/[:@]|\d-\d/.test(v) && (String(v).match(/\p{L}/gu) || []).length < 4 && ['.', ','].some((d) => R.number(v, { decimal: d }) != null);
    if (m.kind) { const has = (fs, ok) => { const l = cellsOf(linesOf(file, m), m, fs); return !l.length || l.some(ok); }; return !rows.length || ((m.kind === 'positions' || has(['date'], isDay)) && has(m.kind === 'positions' ? ['quantity'] : ['amount', 'in', 'out', 'price', 'quantity'], isSum)) ? 'yes' : ''; }
    const most = (i, ok) => { const l = rows.map((r) => r.cells[i]).filter(Boolean); return l.length > 0 && l.length >= rows.length / 3 && l.filter(ok).length >= l.length * 0.6; }, cols = [...Array(file.width).keys()]; return rows.length && cols.some((i) => most(i, isDay)) && cols.some((i) => most(i, isSum)) ? 'maybe' : '';
  }
  const HASH = (s) => '#' + F.hash(String(s)), coded = (t) => Object.fromEntries(Object.entries(t || {}).map(([k, v]) => [k[0] === '#' ? k : HASH(k), v]));          // a bank's descriptions can hold names of people
  /* what is worth keeping for the next file. Account numbers of the file are kept only as a code */
  const remember = (m, name) => ({ name, kind: m.kind, header: m.header, columns: m.columns, order: m.order, decimal: m.decimal, types: m.kind === 'cash' ? coded(m.types) : { ...m.types }, amountIs: m.amountIs, account: m.account === '+' ? '' : m.account, accounts: Object.fromEntries(Object.entries(m.accounts || {}).filter(([, v]) => v !== '+').map(([k, v]) => [k[0] === '#' ? k : HASH(k), v])) });
  const API = { FIELDS, MANY, NUM, add, list: () => ADDED.slice(), detect, statement, guess, look, linesOf, at, cellsOf, day, typeOf, baseOf, wordOf, remember, code: HASH };
  if (node) module.exports = API; else root.ArnakImportFormats = API;
})(typeof window !== 'undefined' ? window : globalThis);

;
/* Arnak · import: the lines of a bank account or a credit card → movements. Called by plan.js, which does everything around it (lines, questions, what the Sheet has, writing). Pure functions.
   Three kinds: spending (above 0: a refund), income, own_transfer (between the owner's own accounts, also a card's bill: neither spending nor income).
   Whether money came in or went out is taken from the file's own columns, its words and its running balance. When they don't settle it, and for transfers that don't say whose the other account is, the owner is asked. */
(function (root) {
  'use strict';
  const node = typeof module !== 'undefined' && module.exports, R = node ? require('../core/read.js') : root.ArnakRead, M = node ? require('../core/money.js') : root.ArnakMoney, D = node ? require('./formats.js') : root.ArnakImportFormats, { CASH_WORDS: W, CASH_CATS } = node ? require('../rules/import-words.js') : root.ArnakImportWords;
  const isCard = (a) => /\bcard\b|kreditkarte|carte de cr|tarjeta|כרטיס/i.test(a.type || ''), low = (v) => D.wordOf(v).replace(/_/g, ' '), near = (a, b) => Math.abs(a - b) < 0.006;
  /* one payee under its different reference numbers */
  const payee = (s) => low(s).split(' ').filter((w) => !/\d/.test(w)).join(' ').replace(/[^\p{L}\p{N}&' ]+/gu, ' ').replace(/\s+/g, ' ').trim() || low(s);
  const category = (v) => { const s = low(v); const hit = s && CASH_CATS.find(([c, re]) => c.toLowerCase() === s || re.test(s)); return hit ? hit[0] : ''; };

  /* a bank account or a credit card? From the name of the file, the headings and the lines. '' when nothing says it, or when they disagree. A bank writes a running balance and salaries, a card thanks for the payment */
  function which(map, lines, name) {
    const heads = map.header.map(low).join(' | '), text = lines.map((l) => low(l.cells.join(' '))), col = (map.columns.balance || []).map((h) => map.header.indexOf(h)), CARD = /(^|[^\p{L}])(credit ?card|card ?(member|holder|no|number)|kreditkarte|carte de cr\S*|tarjeta|visa|mastercard|amex|american express|isracard|כרטיס(י)? אשראי|ישראכרט|מספר כרטיס|כרטיס)($|[^\p{L}])/iu;
    const card = CARD.test(low(name)) || CARD.test(heads) || text.some((t) => /payment.{0,14}thank you|thank you.{0,14}payment|zahlung erhalten/.test(t)), bank = lines.filter((l) => col.some((i) => l.cells[i])).length > 1 || /(^|\W)iban(\W|$)/.test(heads) || /(^|[^\p{L}])(checking|current account|girokonto|עו"?ש|עובר ושב)($|[^\p{L}])/iu.test(low(name)) || text.some((t) => W.salary.test(t)); return card === bank ? '' : card ? 'card' : 'bank';
  }

  /* which way the words of a line say the money went: 1 in, -1 out, 0 they don't say. column: only the columns that are there to say it */
  function hint(x, card, column) {
    const c = [x.get('flow'), x.get('type')].filter(Boolean).map(low), t = low([x.get('type'), x.get('name'), x.get('memo')].join(' '));
    for (const w of c) { const i = W.in.test(w) || (card && /^payment$/.test(w)), o = W.out.test(w); if (i !== o) return i ? 1 : -1; } if (column) return 0;
    if (card) return W.fee.test(t) ? -1 : /thank you|payment received|zahlung erhalten/.test(t) || W.refund.test(t) ? 1 : 0;
    return W.salary.test(t) ? 1 : W.shop.test(t) && !W.refund.test(t) ? -1 : 0;
  }

  /* balances of one account, in the order of the file: how many follow from the line beside them. order 1: oldest first. k: the balance moves with the amount (1) or against it (-1) */
  function chain(list, amount) {
    let best = { ok: 0, order: 0, k: 1, broken: [] }; const all = [], n = list.length - 1; for (const k of [1, -1]) for (const order of [1, -1]) { const broken = []; for (let i = 1; i <= n; i++) { const [p, q] = order > 0 ? [list[i - 1], list[i]] : [list[i], list[i - 1]]; if (!near(p.bal + k * amount(q), q.bal)) broken.push(q.x.l.line); } const c = { ok: n - broken.length, order, k, broken }; all.push(c); if (c.ok > best.ok) best = c; }
    const rest = (f) => Math.max(0, ...all.filter((c) => !f(c)).map((c) => c.ok));          // equal amounts can fit both ways: then the balance is no witness
    return { ...best, n, sure: best.ok > 0 && best.ok >= n / 2, knowsSign: best.ok > rest((c) => c.k === best.k), knowsOrder: best.ok > rest((c) => c.k !== best.k || c.order === best.order) };
  }

  /* o: { parsed: [{ x, v, why, what }], map, units, put, skip, target(x), account(id), accs, activity: the Sheet's movements, seen: { payee: category }, bill(text) }
     → { rows: [{ x, r }] oldest first, ask, warn, words, closing: { account: { value, row } }, open: accounts without a balance } */
  function read(o) {
    const { map, put, units } = o, ask = [], warn = [], words = {}, L = [], day = (x) => D.day(x.get('date'));
    for (const { x, v, why, what } of o.parsed) {
      const to = o.target(x); if (to === 'none') { o.skip(x, 'account'); continue; } if (why) { put(x, why, what); continue; } const A = o.account(to), date = R.date(day(x), map.order); if (!date) { put(x, day(x) ? 'unreadable' : 'missing', day(x) || 'date'); continue; }
      const cells = ['amount', 'in', 'out', 'balance'].flatMap((f) => x.all(f)), raw = x.get('currency') || (cells.map((c) => M.written(c)).find((w) => w.length === 1) || [])[0] || units.amount || units.in || units.out || A.currency, currency = M.code(raw);
      if (!M.isCode(currency)) { put(x, 'unreadable', raw); continue; } if (currency !== M.code(A.currency)) { put(x, 'currency', currency); continue; } const odd = cells.find((c) => M.contradicts(c, currency)); if (odd) { put(x, 'currency', odd); continue; }
      const big = (n, f) => M.major(n, units[f] && M.code(units[f]) === currency ? units[f] : raw), two = v.in != null || v.out != null; if (!two && v.amount == null) { put(x, 'missing', 'amount'); continue; } if (v.in && v.out) { put(x, 'direction'); continue; }
      L.push({ x, date, currency, A, card: isCard(A), two, amt: two ? big(Math.abs(v.in || 0) - Math.abs(v.out || 0), 'in') : big(v.amount, 'amount'), bal: v.balance == null ? null : big(v.balance, 'balance') });
    }
    const groups = new Map(); for (const l of L) { if (!groups.has(l.A.id)) groups.set(l.A.id, []); groups.get(l.A.id).push(l); }

    /* ---------- one column of amounts: does a minus mean out? ---------- */
    const one = L.filter((l) => !l.two && l.amt); if (one.length) {
      const minus = one.some((l) => l.amt < 0), plus = one.some((l) => l.amt > 0), col = one.map((l) => hint(l.x, l.card, true));
      if (!(minus && plus) && col.includes(1) && col.includes(-1)) { one.forEach((l, i) => { if (!col[i]) l.lost = true; else l.amt = col[i] * Math.abs(l.amt); }); map.amountIs = ''; }          // amounts without signs: each line says it in a word
      else {
        let yes = 0, no = 0; for (const l of one) { const h = hint(l.x, l.card); if (h) { if (h > 0 === l.amt > 0) yes++; else no++; } }
        for (const g of groups.values()) if (g[0] && !g[0].card) { const b = g.filter((l) => !l.two && l.bal != null), c = b.length > 1 && chain(b, (l) => l.amt); if (c && c.sure && c.knowsSign) { if (c.k > 0) { yes += 1; no = 0; } else { no += 1; yes = 0; } break; } }          // a bank's own balance is the best witness
        if (yes && !no) map.amountIs = 'minus_out'; else if (no && !yes) map.amountIs = 'plus_out'; else if (!yes && !no && minus && !one.some((l) => l.card)) map.amountIs = 'minus_out';          // a bank writes money that left with a minus
        if (!['minus_out', 'plus_out'].includes(map.amountIs)) { const s = one.find((l) => !hint(l.x, l.card)) || one[0]; ask.push({ id: 'sign', sample: s.x.get('amount'), name: s.x.get('name') || s.x.get('memo') }); return { rows: [], ask, warn, words, closing: {}, open: [] }; } if (map.amountIs === 'plus_out') for (const l of one) l.amt = -l.amt;
      }
    }
    const rows0 = L.filter((l) => { if (l.lost) put(l.x, 'direction'); return !l.lost; });

    /* ---------- the running balance, and which line is the newest ---------- */
    const closing = {}, open = []; for (const [id, all] of groups) {
      const g = all.filter((l) => !l.lost), b = g.filter((l) => l.bal != null); if (!g.length) continue; let order = g[0].date > g.at(-1).date ? -1 : 1, has = false, only = false;          // only: the balances don't follow from each other, so just the newest one is used
      if (b.length) {
        const c = chain(b, (l) => l.amt), single = b.length === 1 && !g[0].card; if (c.sure && (c.k > 0 || g[0].card)) { has = true; if (c.knowsOrder) order = c.order; if (c.k < 0) for (const l of b) l.bal = -l.bal; if (c.broken.length) warn.push({ id: 'balance', n: c.broken.length, lines: c.broken }); } else if (single) has = true; else if (!g[0].card) { has = only = true; warn.push({ id: 'balance', n: c.broken.length, lines: c.broken }); } else { warn.push({ id: 'balance', n: b.length, lines: b.map((l) => l.x.l.line) }); for (const l of b) l.bal = null; }
      }
      const time = order > 0 ? g.slice() : g.slice().reverse(); time.forEach((l, i) => { l.seq = i; }); const flat = time.every((l, i) => !i || time[i - 1].date <= l.date), last = time.slice().sort((p, q) => (p.date < q.date ? -1 : p.date > q.date ? 1 : p.seq - q.seq)).at(-1);
      const end = has ? time.filter((l) => l.bal != null).at(-1) : null, typed = String((map.closing || {})[id] || '').trim();
      /* listed by another day than the balances follow: only the last balance is certain */
      if (end && (!flat || only)) { const v = end.bal; for (const l of g) l.bal = null; last.bal = v; }
      if (end) closing[id] = { value: end.bal ?? last.bal, line: (flat && !only ? end : last).x.l.line };
      else if (typed) { const n = R.number(typed, o.how); if (n == null || M.contradicts(typed, g[0].currency)) ask.push({ id: 'closing', account: id }); else { last.bal = g[0].card ? -n : n; closing[id] = { value: last.bal, line: last.x.l.line }; } }
      if (!end) open.push({ id, name: g[0].A.name, card: g[0].card, date: last.date, known: o.activity.some((r) => r.account === id && r.balance != null) });
    }

    /* ---------- spending, income or the owner's own money ---------- */
    const says = (t, a, own) => [a.institution, String(a.name).split('·')[0]].map((n) => low(n)).filter((n) => n.length > 2 && n !== low(own.institution) && !low(own.name).includes(n)).some((n) => new RegExp('(^|[^\\p{L}])' + n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '($|[^\\p{L}])', 'u').test(t));
    const bought = new Set(rows0.filter((l) => l.amt < 0).map((l) => payee(l.x.get('name') || l.x.get('memo')))), waiting = o.activity.filter((r) => r.type === 'own_transfer').map((r) => ({ account: r.account, date: r.date, amount: r.amount, currency: r.currency })), paired = (l) => { const c = waiting.filter((r) => r.account !== l.A.id && r.currency === l.currency && near(r.amount, -l.amt) && Math.abs(M.days(r.date, l.date)) <= 5); return c.length === 1; };
    const bills = [], rows = []; for (const l of rows0) {
      const { x, card } = l, name = x.get('name') || x.get('memo'), t = low([x.get('type'), x.get('name'), x.get('memo')].join(' ')), p = payee(name || x.get('type')), inn = l.amt >= 0, key = (inn ? '+ ' : '− ') + p, said = (map.types || {})[key] || (map.types || {})[D.code(key)] || ''; let type = '', cat = '';
      if (card) type = !inn ? (/balance transfer/.test(t) ? '' : 'spending') : !l.amt ? 'spending' : W.refund.test(t) && !/payment/.test(t) ? 'spending' : W.paid.test(t) ? 'own_transfer' : bought.has(p) || p in o.seen ? 'spending' : '';
      else {
        const move = W.transfer.test(t), others = o.accs.filter((a) => a.open && a.id !== l.A.id), bill = !inn && !W.shop.test(t) && ((o.bill && o.bill(name)) || W.bill.test(t));
        if (bill) { type = 'own_transfer'; bills.push(x.l.line); } else if (!inn && !W.shop.test(t) && W.billMaybe.test(t)) type = ''; else if (W.own.test(t) || others.some((a) => (a.group !== 'bank' || move) && says(t, a, l.A)) || (move && paired(l))) type = 'own_transfer'; else if (W.salary.test(t) && inn) type = 'income'; else if (move) type = ''; else if (!inn) type = 'spending'; else type = W.refund.test(t) && !W.tax.test(t) ? 'spending' : 'income';
      }
      if (said || !type) { (words[key] ??= { n: 0, type: said, label: name || x.get('type') }).n++; type = said; } if (type === 'none') { o.skip(x, 'type'); continue; }
      if (type === 'spending') cat = category(x.get('category')) || o.seen[p] || (W.fee.test(t) ? 'Bills' : ''); else if (type === 'income') cat = W.salary.test(t) ? 'Salary' : W.refund.test(t) ? 'Refund' : 'Other';
      rows.push({ x, seq: l.seq, r: { date: l.date, account: l.A.id, type, amount: +l.amt.toFixed(8), currency: l.currency, name, category: cat, balance: l.bal } });
    }
    const left = Object.keys(words).filter((k) => !words[k].type); if (left.length) ask.push({ id: 'types', words: left });
    if (bills.length && !o.accs.concat(rows.map((q) => o.account(q.r.account))).some((a) => a.open && isCard(a)) && !o.purchases) warn.push({ id: 'bill', n: bills.length, lines: bills });
    return { rows: rows.sort((a, b) => (a.r.date < b.r.date ? -1 : a.r.date > b.r.date ? 1 : a.seq - b.seq)), ask, warn, words, closing, open };
  }

  /* the owner's own records of the same movements in the older tabs. Each of them answers for one line only → Map(line → { row, tab }) */
  function elsewhere(items, tabs, o) {
    const num = (v) => R.number(v, o.read), date = (v) => R.date(v, o.read && o.read.order), rows = (t, f) => ((tabs || {})[t] || []).slice(1).map((r, i) => ({ row: i + 2, tab: t, ...f(r) })).filter((r) => r.date && r.amount != null), out = new Map();
    const buys = rows('Transactions', (r) => ({ date: date(r[0]), amount: /^not mine$/i.test(String(r[6] || '').trim()) ? null : num(r[3]), card: String(r[6] == null ? '' : r[6]).replace(/\D/g, '').slice(-4) })), bank = rows('Bank', (r) => ({ date: date(r[0]), amount: num(r[3]), out: /^out$/i.test(String(r[4] || '').trim()) })), got = rows('Income', (r) => ({ date: date(r[0]), amount: num(r[2]) })), by = (l) => { const m = new Map(); for (const r of l) { const k = Math.abs(r.amount).toFixed(2); if (m.has(k)) m.get(k).push(r); else m.set(k, [r]); } return m; }, B1 = by(buys), B2 = by(bank), B3 = by(got), used = new Set();
    const take = (m, r, ok) => { const l = (m.get(Math.abs(r.amount).toFixed(2)) || []).filter((e) => !used.has(e) && Math.abs(M.days(e.date, r.date)) <= 3 && ok(e)).sort((a, b) => Math.abs(M.days(a.date, r.date)) - Math.abs(M.days(b.date, r.date))); if (l[0]) used.add(l[0]); return l[0]; };
    for (const r of items) { const a = o.account(r.account); if (!r.amount || r.currency !== o.base) continue; const digits = (/(\d{4})\D*$/.exec(a.name) || [])[1] || '', e = (!isCard(a) && take(B2, r, (q) => q.out === r.amount < 0)) || (r.type === 'spending' && take(B1, r, (q) => near(q.amount, -r.amount) && !(digits && q.card && q.card !== digits))) || (r.type === 'income' && take(B3, r, (q) => q.amount > 0)); if (e) out.set(r.line, { row: e.row, tab: e.tab }); }
    return out;
  }
  const API = { read, which, elsewhere, isCard, payee, category };
  if (node) module.exports = API; else root.ArnakImportCash = API;
})(typeof window !== 'undefined' ? window : globalThis);

;
/* Arnak · import, step 3: a file and its map → what would be written, and everything that would not. Pure functions: nothing is written here.
   Every line of the file ends in exactly one list: add, same (already in the Sheet), maybe (the owner decides), differs (the Sheet has it with other values), skipped (the owner left it out), bad (can't be read, with the reason), other (headings, totals, notes).
   Rows pass through core/records.js, the reader the book uses later: what it can't read is never written. */
(function (root) {
  'use strict';
  const node = typeof module !== 'undefined' && module.exports, R = node ? require('../core/read.js') : root.ArnakRead, M = node ? require('../core/money.js') : root.ArnakMoney, B = node ? require('../core/records.js') : root.ArnakRecords, F = node ? require('./file.js') : root.ArnakImportFile, D = node ? require('./formats.js') : root.ArnakImportFormats, C = node ? require('./cash.js') : root.ArnakImportCash;
  const TABS = {
    Accounts: ['Account ID', 'Name', 'Institution', 'Type', 'Group', 'Currency', 'Tax', 'Detail', 'Status', 'Cost method', 'Value', 'As of', 'Note'], Activity: ['Date', 'Account', 'Type', 'Symbol', 'Quantity', 'Price', 'Amount', 'Currency', 'Fee', 'Tax', 'Link', 'Import', 'Fingerprint', 'Status', 'Note'],
    Positions: ['Account', 'Date', 'Symbol', 'Quantity', 'Price', 'Currency', 'Cost', 'Value', 'Import', 'Status'], Securities: ['Symbol', 'Name', 'Type', 'Currency', 'Google symbol', 'Price now', 'Price date', 'Typed price', 'Typed date', 'Ticker', 'Exchange', 'ISIN', 'Former symbols', 'Also in'], Imports: ['Import', 'Date', 'File', 'Kind', 'Account', 'Rows', 'From', 'To', 'Left out', 'Lines', 'Signature'],
  };
  /* bank and card files use two more columns of Activity. A Sheet without them gets them with its first such file */
  const CASHCOLS = ['Category', 'Balance'], heads = (t, kind) => (t === 'Activity' && kind === 'cash' ? [...TABS.Activity, ...CASHCOLS] : TABS[t]);
  const TYPES = B.TYPES, blank = (v) => /^[-\u2212\u2013\u2014.\s]*$/.test(String(v == null ? '' : v)), txt = (v) => (v === '' || v == null ? '' : "'" + v), num = (v) => (v == null ? '' : v), round = (v, d) => (v == null ? '' : String(+(+v).toFixed(d)));
  const slug = (s) => String(s).toLowerCase().normalize('NFKC').replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '') || 'account';
  const { TOTAL, SUM, CASH: CASHWORD } = node ? require('../rules/import-words.js') : root.ArnakImportWords, lone = (s) => /^\D*[1-9]\d{0,2}[.,]\d{3}\D*$/.test(s);
  const content = (r) => (B.CASH.includes(r.type) ? [r.date, 'cash', B.key(r.note), '', round(r.amount, 2), r.currency] : [r.date, r.type, r.symbol, round(r.quantity, 4), round(r.amount, 2), r.currency]).join('|');          // a bank line is known by its words, not by what the owner decided it is

  /* o: { file, map, tabs: { Accounts, Activity, … as rows of cells }, read: how the Sheet itself is read, today, id, decide: { line: 'add'|'skip', account_twice: 'yes' },
          existing: the accounts of the Investments tab [{ name, group }], bill(text): is a bank line a card's bill, base: the currency of the Sheet, ledger: true when a Ledger follows an account of its own }
     map.account: an ID of the Accounts tab, 'tab:' + a name of the Investments tab, '+' (new) or 'ledger'. map.links: { ID: the name in Investments that is the same account, or 'none' } */
  /* the accounts of the Investments tab whose movements aren't in the book yet */
  const waiting = (accs, existing) => (existing || []).filter((e) => !accs.some((a) => a.open && a.detail !== 'investments' && B.key(a.name) === B.key(e.name)));
  function make(o) {
    const map = o.map, tabs = o.tabs || {}, today = o.today, decide = o.decide || {}, lines = D.linesOf(o.file, map), kind = map.kind, ask = [], warn = [], out = { kind, map, lines: lines.length - (map.head >= 0 ? 1 : 0), add: [], same: [], maybe: [], differs: [], skipped: [], bad: [], other: [], ask, warn, write: {}, accounts: [], labels: [], unused: [] };
    const accs = B.accounts(tabs.Accounts || [], o.read).rows, at = (f) => D.at(map, f), done = () => { const n = at('fee').concat(at('tax')); out.bad.sort((a, b) => a.line - b.line); out.unused = map.header.filter((h, i) => !Object.values(map.columns).flat().includes(h) && !n.includes(i)); return out; };
    const need = kind === 'positions' ? ['symbol', 'quantity'] : ['date']; if (!kind || need.some((f) => !at(f).length) || (kind === 'cash' && (!['amount', 'in', 'out'].some((f) => at(f).length) || !['name', 'memo', 'type'].some((f) => at(f).length))) || (kind === 'activity' && !['amount', 'in', 'out', 'price'].some((f) => at(f).length)) || (kind === 'activity' && !at('type').length && !(at('symbol').length && at('quantity').length))) { ask.push({ id: 'columns' }); return done(); }

    /* ---------- which lines are rows ---------- */
    const width = map.header.length, body = [], put = (l, why, what) => out.bad.push({ line: l.line, cells: l.cells, why, what: what || '' }), head = map.header.join('\n');
    /* a line that begins with 'Total' is a total, unless it is a whole row of its own: a security can be called Total Stock Market. What could still be either is pointed at */
    const near = [], cellOf = (l, f) => { for (const i of at(f)) if (l.cells[i]) return l.cells[i]; return ''; }, total = (l, full) => { if (SUM.test(full[0])) return true; if (!TOTAL.test(full[0])) return false; const s = cellOf(l, 'symbol'), row = kind === 'positions' ? !!s && !blank(cellOf(l, 'quantity')) : !!R.date(D.day(cellOf(l, 'date')), map.order || 'DMY') || !!R.date(D.day(cellOf(l, 'date')), 'MDY'); if (row && TOTAL.test(s)) near.push(l.line); return !row; };
    lines.forEach((l, i) => { if (i === map.head) return; const full = l.cells.filter((c) => c !== ''); if (l.broken) put(l, l.broken); else if (l.other || i < map.head || full.length < 2 || total(l, full) || l.cells.join('\n') === (map.head >= 0 ? lines[map.head].cells.join('\n') : head)) out.other.push({ line: l.line, cells: l.cells }); else body.push(l); });
    const short = body.filter((l) => l.cells.length < width).length, cut = short <= Math.max(1, body.length * 0.05), rows = [];
    for (const l of body) { if (l.cells.slice(width).some((c) => c !== '') || (cut && l.cells.length < width)) { put(l, 'columns'); continue; } rows.push({ l, get: (f) => { for (const i of at(f)) if (l.cells[i]) return l.cells[i]; return ''; }, all: (f) => at(f).map((i) => l.cells[i] || '').filter((c) => !blank(c)) }); }

    /* ---------- questions only the owner can answer, before anything is read ---------- */
    const dates = rows.map((x) => D.day(x.get('date'))).filter(Boolean), words = {}, label = (x) => x.get('account'); if (!map.order && dates.some((v) => !R.date(v) && R.date(v, 'DMY') && R.date(v, 'MDY'))) { const v = dates.find((d) => !R.date(d) && R.date(d, 'DMY') && R.date(d, 'MDY')); ask.push({ id: 'order', sample: v, options: { DMY: R.date(v, 'DMY'), MDY: R.date(v, 'MDY') } }); }
    if (!map.decimal) { const c = rows.flatMap((x) => D.NUM.flatMap((f) => x.all(f))).find(lone); if (c) ask.push({ id: 'decimal', sample: c }); }
    const typed = at('type').length > 0; if (kind === 'activity' && typed) for (const x of rows) { const w = D.wordOf(x.get('type')); if (w) (words[w] ??= { n: 0, type: D.typeOf(w, map.types) }).n++; } out.words = words; { const w = Object.keys(words).filter((k) => !words[k].type); if (w.length) ask.push({ id: 'types', words: w }); }
    const labels = [...new Set(rows.map(label).filter(Boolean))], several = labels.length > 1, chosen = (k) => (map.accounts || {})[k] || (map.accounts || {})[D.code(k)] || ''; out.labels = several ? labels : [];
    const known = (id) => accs.find((a) => a.id === id), fresh = {}, open = waiting(accs, o.existing), said = (k) => (several ? chosen(k) : map.account) || '', from = (k) => (said(k).startsWith('tab:') ? open.find((e) => e.name === said(k).slice(4)) : null), taken = new Set(accs.map((a) => a.id.toLowerCase())), free = (id) => { let q = id, i = 2; while (taken.has(q)) q = id + '-' + i++; taken.add(q); return q; };
    const clash = (n) => (o.existing || []).some((e) => B.key(e.name) === B.key(n)) || accs.some((a) => a.open && B.key(a.name) === B.key(n)), made = (k) => { if (fresh[k]) return fresh[k].id; const f = (map.fresh || {})[k] || {}, cur = M.code(f.currency), ex = from(k), name = ex ? ex.name : f.name; if (!name || !M.isCode(cur) || (!ex && clash(name)) || (kind === 'cash' && !['card', 'bank'].includes(f.type))) return ''; const id = free(slug(name)); fresh[k] = { id, name, institution: f.institution || '', group: ex ? ex.group : kind === 'cash' ? 'bank' : f.group || 'investments', type: kind === 'cash' ? (f.type === 'card' ? 'Credit card' : f.type === 'bank' ? 'Bank account' : '') : '', currency: cur, method: f.method === 'fifo' ? 'fifo' : 'average', detail: kind === 'positions' ? 'positions' : 'movements', open: true, fresh: true }; return id; };
    const target = (k) => { const c = several ? chosen(k) : map.account; return c === '+' || from(k) ? made(several ? k : '') : c === 'none' ? 'none' : known(c) ? c : ''; };
    if (several) { const w = labels.filter((k) => !target(k) && chosen(k) !== '+'); if (w.length) ask.push({ id: 'accounts', names: w }); if (labels.some((k) => chosen(k) === '+' && !target(k))) ask.push({ id: labels.some((k) => chosen(k) === '+' && clash(((map.fresh || {})[k] || {}).name)) ? 'name' : 'fresh' }); const none = rows.filter((x) => !label(x)); if (none.length) { for (const x of none) put(x.l, 'missing', 'account'); rows.splice(0, rows.length, ...rows.filter((x) => label(x))); } }
    else if (map.account === '+' || from('')) { if (!target('')) ask.push({ id: map.account === '+' && clash(((map.fresh || {})[''] || {}).name) ? 'name' : 'fresh' }); } else if (map.account === 'ledger') ask.push({ id: 'ledger' }); else if (!target('')) ask.push({ id: 'account' });
    out.target = target; const account = (id) => known(id) || Object.values(fresh).find((a) => a.id === id); out.accounts = [...new Set((several ? labels : ['']).map(target))].filter((x) => x && x !== 'none').map(account); { const w = out.accounts.filter((a) => (kind === 'positions' ? !['positions', 'movements'].includes(a.detail) : a.detail !== 'movements')); if (w.length) ask.push({ id: 'detail', names: w.map((a) => a.name) }); }
    /* a bank's file belongs to a bank account, a broker's to an account with investments. A card of the Debts tab is counted there already */
    { const w = out.accounts.filter((a) => (a.group === 'bank') !== (kind === 'cash') && (kind === 'cash' || C.isCard(a))); if (w.length) ask.push({ id: 'group', names: w.map((a) => a.name) }); }
    if (kind === 'cash') { const debts = B.debts(tabs.Debts || [], o.read).rows.filter((d) => d.card), w = out.accounts.filter((a) => C.isCard(a) && debts.some((d) => B.key(d.name) === B.key(a.name) || d.cards.some((c) => a.name.includes(c)))); if (w.length) ask.push({ id: 'debt', names: w.map((a) => a.name) }); else if (debts.length && out.accounts.some(C.isCard)) warn.push({ id: 'debt', n: debts.length, lines: [], names: debts.map((d) => d.name) }); }
    /* every account of the Investments tab gets its line in Accounts, or it would drop out of the total. One that the list may know under another name is asked about */
    const mapped = new Set((several ? labels : ['']).map((k) => from(k) && B.key(from(k).name)).filter(Boolean)), listed = new Set(accs.map((a) => B.key(a.name))), rest = (o.existing || []).filter((e) => !listed.has(B.key(e.name))), links = map.links || {};
    { const odd = accs.filter((a) => a.open && !['ledger', 'bank', 'investments'].includes(a.detail) && !(o.existing || []).some((e) => B.key(e.name) === B.key(a.name))), names = rest.filter((e) => !mapped.has(B.key(e.name))).map((e) => e.name); out.odd = names.length ? odd.map((a) => ({ id: a.id, name: a.name, names })) : []; if (out.odd.some((a) => links[a.id] !== 'none' && !names.includes(links[a.id]))) ask.push({ id: 'link' }); }
    if (kind === 'positions' && !at('date').length && !map.date) { const found = [...new Set(out.other.flatMap((l) => (l.cells.join(' ').match(/\d{4}-\d\d-\d\d|\d{1,2}[/.]\d{1,2}[/.]\d{4}|[A-Z][a-z]{2,8}\.? \d{1,2},? \d{4}|\d{1,2} [A-Z][a-z]{2,8} \d{4}/g) || []).map((d) => R.date(d, map.order))).filter(Boolean))]; if (found.length === 1) map.date = found[0]; else ask.push({ id: 'date' }); }

    /* ---------- cells → numbers, each in its own currency ---------- */
    const value = (v) => { if (blank(v)) return null; return (String(v).match(/\p{L}{3,}/gu) || []).some((w) => !M.written(w).length) ? NaN : R.number(v, { decimal: map.decimal }) ?? NaN; }, unit = (f) => { const h = (map.columns[f] || [])[0] || '', u = (/[([]\s*([^)\]]+?)\s*[)\]]/.exec(h) || [])[1] || ''; return /^(p|pence|gbx)$/i.test(u) ? 'GBX' : /^(ila|אג'?|agorot)$/i.test(u) ? 'ILA' : (M.written(u).length === 1 && M.written(u)[0]) || ''; };
    const FS = kind === 'positions' ? ['quantity', 'price', 'value', 'cost', 'average'] : kind === 'cash' ? ['amount', 'in', 'out', 'balance'] : ['quantity', 'price', 'amount', 'in', 'out', 'fee', 'tax'], units = Object.fromEntries(FS.map((f) => [f, unit(f)])), CASH = kind === 'positions' ? ['value', 'cost'] : ['amount', 'in', 'out', 'fee', 'tax'];
    const read = (x) => { const v = {}; for (const f of FS) { const c = x.all(f), n = c.map(value); if (n.some(Number.isNaN)) return { why: 'unreadable', what: c[n.findIndex(Number.isNaN)] }; v[f] = !n.length ? null : D.MANY.includes(f) ? n.reduce((s, q) => s + Math.abs(q), 0) : n[0]; } return { v }; };
    if (ask.some((q) => !['detail', 'link', 'group', 'debt'].includes(q.id))) { out.waiting = rows.length; return done(); }
    const parsed = rows.map((x) => ({ x, ...read(x) })), signed = parsed.some((p) => p.v && (p.v.amount < 0 || p.v.in != null || p.v.out != null)), signedQ = parsed.some((p) => p.v && p.v.quantity < 0);

    /* is a fee already inside the amount? Trades with a price show it */
    const slack = (x, q) => 0.015 + Math.abs(q) * 0.5 * 10 ** -((x.get('price').split(map.decimal || '.')[1] || '').replace(/\D/g, '').length); if (kind === 'activity' && !map.amountIs) {
      let net = 0, gross = 0, any = 0; for (const { x, v } of parsed) { if (!v || v.amount == null) continue; const f = (v.fee || 0) + (v.tax || 0); if (!f) continue; any++; if (!v.price || !v.quantity || units.price === 'GBX' || units.price === 'ILA') continue; const t = Math.abs(v.quantity * v.price), a = Math.abs(v.amount), e = slack(x, v.quantity); if (f <= 2 * e) continue; if (Math.abs(a - t) <= e) gross++; else if (Math.abs(Math.abs(a - t) - f) <= e || (v.amount < 0 && Math.abs(v.amount + f - t) <= e)) net++; }
      if (gross && !net) map.amountIs = 'gross'; else if (net && !gross) map.amountIs = 'net'; else if (any) { ask.push({ id: 'amountIs' }); out.waiting = rows.length; return done(); }
    }

    /* how this file writes a normal purchase and a normal sale */
    const signs = { buy: false, sell: false, sold: 0 }; if (kind === 'activity' && typed) for (const { x, v } of parsed) { if (!v) continue; const t = (words[D.wordOf(x.get('type'))] || {}).type, m = v.in != null || v.out != null ? Math.abs(v.in || 0) - Math.abs(v.out || 0) : v.amount; if ((t === 'buy' || t === 'reinvest') && m < 0) signs.buy = true; else if (t === 'sell' && m > 0) { signs.sell = true; if (v.quantity) signs.sold = Math.sign(v.quantity); } }
    const ready = [], cells = [], put2 = (x, why, what) => put(x.l, why, what);
    if (kind === 'cash') {
      const act = B.activity(tabs.Activity || [], accs, o.read).rows, seen = {}; for (const row of (tabs.Transactions || []).slice(1)) { const c = C.category(row[4]); if (c && row[1]) seen[C.payee(row[1])] = c; } for (const row of act) if (row.type === 'spending' && row.category) seen[C.payee(row.note)] = row.category;
      const c = C.read({ parsed, map, units, how: o.read, accs, activity: act.filter((e) => B.CASH.includes(e.type)), seen, bill: o.bill, purchases: (tabs.Transactions || []).length > 1, target: (x) => target(several ? label(x) : ''), account, put: put2, skip: (x, why) => out.skipped.push({ line: x.l.line, cells: x.l.cells, why }) });
      ask.push(...c.ask); warn.push(...c.warn); out.words = c.words; out.open = c.open; out.closing = c.closing; if (c.ask.length) { out.waiting = rows.length; return done(); }
      for (const { x, r } of c.rows) { cells.push([r.date, r.account, r.type, '', '', '', r.amount, r.currency, '', '', '', '', '', '', r.name, r.category, num(r.balance)]); ready.push({ x, name: r.name, date: r.date, currency: r.currency, price: null }); }
    } else for (const { x, v, why, what } of parsed) {
      const to = target(several ? label(x) : ''); if (to === 'none') { out.skipped.push({ line: x.l.line, cells: x.l.cells, why: 'account' }); continue; } const word = D.wordOf(x.get('type')); let type = typed ? (word ? words[word].type : '') : 'trade'; if (type === 'none') { out.skipped.push({ line: x.l.line, cells: x.l.cells, why: 'type' }); continue; }
      if (why) { put2(x, why, what); continue; } if (kind === 'activity' && !type) { put2(x, 'missing', 'type'); continue; } const rd = D.day(x.get('date')), date = kind === 'positions' && !rd ? map.date : R.date(rd, map.order); if (!date) { put2(x, rd ? 'unreadable' : 'missing', rd || 'date'); continue; }
      const A = account(to), raw = x.get('currency'), said = CASH.flatMap((f) => x.all(f)).map((c) => M.written(c)).find((w) => w.length) || [], cashUnit = CASH.map((f) => units[f]).find(Boolean) || '', priceSaid = M.written(x.get('price')); let unitOf = raw || (said.length === 1 ? said[0] : '') || cashUnit || (!CASH.some((f) => x.all(f).length) && (priceSaid.length === 1 ? priceSaid[0] : units.price)) || A.currency; const currency = M.code(unitOf);
      if (!M.isCode(currency)) { put2(x, 'unreadable', raw); continue; } const odd = CASH.flatMap((f) => x.all(f)).find((c) => M.contradicts(c, currency)); if (odd) { put2(x, 'currency', odd); continue; }
      const big = (f) => M.major(v[f], M.code(units[f]) === currency && units[f] ? units[f] : raw && M.code(raw) === currency ? raw : currency); let note = x.get('name'), price = big('price'); const elsewhere = (units.price && M.code(units.price) !== currency) || M.contradicts(x.get('price'), currency), symbol = x.get('symbol').replace(/^'/, ''), name = x.get('name');
      if (kind === 'positions') { const cash = CASHWORD.test(symbol || name); if (elsewhere) { put2(x, 'currency', x.get('price')); continue; } let cost = big('cost'); if (cost == null && v.average != null && v.quantity != null) cost = big('average') * v.quantity; const val = big('value') ?? (cash ? v.quantity : null); cells.push([to, date, cash ? '' : symbol, cash ? '' : num(v.quantity), cash ? '' : num(price), currency, cash ? '' : num(cost), num(val)]); ready.push({ x, name, date, currency, price }); continue; }
      let amount = v.in != null || v.out != null ? Math.abs(v.in || 0) - Math.abs(v.out || 0) : v.amount; amount = v.in != null || v.out != null ? M.major(amount, units.in || raw || currency) : M.major(amount, units.amount && M.code(units.amount) === currency ? units.amount : raw || currency);
      if (type === 'trade') { type = signedQ ? (v.quantity < 0 ? 'sell' : 'buy') : signed && amount != null ? (amount < 0 ? 'buy' : 'sell') : ''; if (!type) { put2(x, 'direction'); continue; } } if (type === 'fx' && !signed) { put2(x, 'direction'); continue; } if ((type === 'fee' || type === 'tax') && !signed && amount != null) amount = -Math.abs(amount);
      const fee = big('fee'), tax = big('tax'), costs = (fee || 0) + (tax || 0); let q = v.quantity;
      /* a movement taken back, by its words or by its signs. Shares go the other way; money that came or went comes back */
      let was = type === 'cancel' ? D.baseOf(word, map.types) : ''; if (type === 'buy' || type === 'reinvest') { if (q < 0) { if (amount < 0) { put2(x, 'direction'); continue; } was = type; type = 'cancel'; } else if (amount > 0 && signs.buy && (type === 'buy' || q)) { put2(x, 'direction'); continue; } } else if (type === 'sell' && signs.sell && amount < 0 && -amount > costs + 0.005) { if (!q || !signs.sold || Math.sign(q) === signs.sold) { put2(x, 'direction'); continue; } was = type; type = 'cancel'; }
      if (type === 'cancel') {
        if (!was) was = q < 0 || (q > 0 && signed && amount > 0) ? 'buy' : q > 0 && signed && amount < 0 ? 'sell' : ''; if (!was || (['buy', 'sell', 'reinvest', 'split', 'transfer_in', 'transfer_out'].includes(was) && !q)) { put2(x, was ? 'missing' : 'direction', was ? 'quantity' : ''); continue; }
        if (['buy', 'reinvest', 'split', 'transfer_in'].includes(was)) q = was === 'split' ? -q : -Math.abs(q); else if (['sell', 'transfer_out'].includes(was)) q = Math.abs(q); else { if (amount == null) { put2(x, 'missing', 'amount'); continue; } if (was === 'fx' || was === 'correction') { if (!signed) { put2(x, 'direction'); continue; } type = was; } else { const out0 = ['fee', 'tax', 'withdrawal'].includes(was); type = { deposit: 'withdrawal', contribution: 'withdrawal', employer_match: 'withdrawal', withdrawal: 'deposit' }[was] || was; amount = out0 ? Math.abs(amount) : -Math.abs(amount); q = null; } }
        if (type === 'cancel' && /^(split|transfer)/.test(was)) amount = null; else if (type === 'cancel' && amount != null) amount = -Math.sign(q) * Math.abs(amount) + (map.amountIs === 'gross' ? costs : 0);
      } else {
        /* a dividend that is reinvested is written by some brokers in two lines: the money, and then the shares. The line without shares is the money */
        if (type === 'reinvest' && !q && v.price == null && amount > 0 && signed) type = 'dividend';
        if (['buy', 'sell', 'reinvest'].includes(type) && amount != null) amount = type === 'sell' ? (amount < 0 && signed && -amount <= costs + 0.005 ? amount : Math.abs(amount)) : -Math.abs(amount); if (map.amountIs === 'gross' && amount != null && !['fee', 'tax'].includes(type)) amount -= costs;
      }
      if (elsewhere) { if (type === 'transfer_in' || amount == null) { put2(x, 'currency', x.get('price')); continue; } note = (note ? note + ' · ' : '') + x.get('price') + (units.price ? ' ' + units.price : ''); price = null; }
      if (amount != null) amount = +amount.toFixed(8); if (price != null) price = +price.toFixed(10); cells.push([date, to, type, symbol, num(q), num(price), num(amount), currency, num(fee), num(tax), '', '', '', '', note]); ready.push({ x, name, date, currency, price });
    }
    const all = accs.concat(Object.values(fresh)), H = kind === 'positions' ? TABS.Positions : heads('Activity', kind), got = kind === 'positions' ? B.positions([H, ...cells], all, { all: true, parts: true }) : B.activity([H, ...cells], all, {}); for (const i of got.issues) put2(ready[i.row - 2].x, i.why, i.what); const items = got.rows.map((r) => ({ ...r, line: ready[r.row - 2].x.l.line, cells: ready[r.row - 2].x.l.cells, ref: ready[r.row - 2].x.get('ref').replace(/~/g, ' '), name: ready[r.row - 2].name }));

    /* ---------- which security each symbol is ----------
       A ticker alone isn't enough: the same letters are different companies on different markets. The Sheet's own names, an ISIN, an exchange and the currency of the price say which. When they don't, the owner is asked once for each */
    const secs = B.securities(tabs.Securities || [], o.read).rows.map((s) => ({ ...s, also: [...s.also] })), was = new Map(); for (const s of secs) for (const f of s.former) if (!secs.some((k) => k.symbol === f)) was.set(f, s.symbol); const canon = (s) => was.get(s) || s, asks = new Map(), extra = new Map();
    const see = (r) => { if (!r.symbol) return; const s = canon(r.symbol); let k = secs.find((q) => q.symbol === s); if (!k && r.price != null) secs.push((k = { symbol: s, name: s, ticker: s.split('@')[0], currency: r.currency, exchange: '', isin: B.isin(s), former: [], also: [] })); if (k && r.quantity && r.currency !== k.currency && !k.also.includes(r.currency)) k.also.push(r.currency); };

    /* ---------- what the Sheet has already ---------- */
    const old0 = kind === 'positions' ? B.positions(tabs.Positions || [], accs, { ...o.read, all: true }) : B.activity(tabs.Activity || [], accs, o.read), old = { ...old0, rows: old0.rows.map((r) => (was.has(r.symbol) ? { ...r, symbol: canon(r.symbol) } : r)) }, ids = new Set(out.accounts.map((a) => a.id)); { const w = old.issues.filter((i) => i.why !== 'repeated' && (!i.account || [...ids].some((k) => k.toLowerCase() === i.account.toLowerCase()))); if (w.length) warn.push({ id: 'sheet', n: w.length, lines: w.map((i) => i.row) }); }
    for (const r of B.activity(tabs.Activity || [], accs, o.read).rows.concat(B.positions(tabs.Positions || [], accs, { ...o.read, all: true }).rows)) see(r);
    { const src = new Map(ready.map((q) => [q.x.l.line, q.x])), left = []; for (const pass of [true, false]) for (const r of items) {
      if (!r.symbol || (r.price != null) !== pass || r.why2) continue; const x = src.get(r.line), q = { ticker: r.symbol, isin: B.isin(x.get('isin')) || B.isin(r.symbol), exchange: B.market(x.get('exchange')), currency: r.currency, priced: r.price != null }, id = [q.ticker, q.currency, q.exchange, q.isin].join('|'); let w = B.which(secs, q);
      if (w.same) { const said = decide['security:' + id]; if (!said) { const k = secs.find((s) => s.symbol === w.same); if (!asks.has(id)) asks.set(id, { id, ticker: q.ticker, name: r.name || q.ticker, currency: q.currency, exchange: q.exchange, as: k.symbol, asName: k.name, asCurrency: k.currency, n: 0 }); asks.get(id).n++; continue; } if (said === 'same') { r.symbol = w.same; r.note = (r.note ? r.note + ' · ' : '') + r.price + ' ' + r.currency; r.price = null; continue; } w = { fresh: true }; }
      if (w.key) { r.symbol = w.key; continue; } if (!w.fresh) { r.why2 = true; left.push(r); continue; }
      const s = extra.get(id) || B.nameFor(secs, q); if (q.priced && !secs.some((k) => k.symbol === s)) { secs.push({ symbol: s, name: r.name || s, ticker: q.ticker, currency: q.currency, exchange: q.exchange, isin: q.isin === s ? '' : q.isin, former: [], also: [] }); extra.set(id, s); } r.symbol = s;
    } for (const r of left) { put({ line: r.line, cells: r.cells }, 'several', r.symbol); items.splice(items.indexOf(r), 1); } if (asks.size) ask.push({ id: 'security', list: [...asks.values()] }); }
    if (near.length) warn.push({ id: 'total', n: near.length, lines: near }); const push = (list, r, e) => out[list].push(e ? { ...r, twin: e.row, tab: e.tab } : r), choose = (r, e) => (decide[r.line] === 'add' ? out.add.push(r) : decide[r.line] === 'skip' ? out.skipped.push({ ...r, why: 'owner', twin: e.row, tab: e.tab }) : push('maybe', r, e));
    if (kind === 'positions') { const k = (r) => [r.account, r.date, r.symbol, r.currency].join('|'), v = (r) => [round(r.quantity, 4), round(r.price, 4), round(r.cost, 2), round(r.value, 2)].join('|'), have = new Map(), file = new Map(), into = (M2, r) => { const l = M2.get(k(r)); if (l) l.push(r); else M2.set(k(r), [r]); }; old.rows.forEach((r) => into(have, r)); items.forEach((r) => into(file, r));
      /* several lines of one holding are its parts (lots, or margin and cash) and all count. Two lines that are exactly alike, or one that is the sum of the others, could be the same shares twice: asked */
      for (const [key, l] of file) { const e = (have.get(key) || []).slice(), there = e.length > 0, seen = new Set(), all2 = l.reduce((s, r) => s + (r.quantity ?? r.value ?? 0), 0); const twin = new Map(); for (const r of l) { const i = e.findIndex((q) => v(q) === v(r)); if (i >= 0) twin.set(r, e.splice(i, 1)[0]); } const rest = there && !e.length && o.id && have.get(key).every((q) => q.import === o.id);          // rest: this very import stopped between the parts
        for (const r of l) { const n = r.quantity ?? r.value ?? 0; if (twin.has(r)) push('same', r, twin.get(r)); else if (there && !rest) push('differs', r, have.get(key)[0]); else if (seen.has(v(r)) || (l.length > 2 && n && Math.abs(all2 - 2 * n) < 1e-6)) choose(r, { row: 0 }); else out.add.push(r); seen.add(v(r)); } let part = there ? have.get(key).length - e.length : 0; for (const r of l) if (out.add.includes(r)) r.part = ++part; } out.add.sort((a, b) => a.line - b.line); }
    else {
      const E = old.rows.filter((r) => ids.has(r.account)).map((r) => { const m = /^(?:(.*)~)?([0-9a-z]+)-(\d+)$/.exec(r.print) || []; return { row: r.row, r, ref: m[1] || '', codes: [...new Set([r.account + F.hash(content(r)), m[2] ? r.account + m[2] : ''])].filter(Boolean), used: false }; }), code = new Map(), refs = new Map(), loose = new Map(), into = (M2, k, e) => { const l = M2.get(k); if (l) l.push(e); else M2.set(k, [e]); };
      const weight = (r) => [r.account, r.symbol, r.currency, r.amount == null ? 'q' + round(Math.abs(r.quantity), 4) : round(Math.abs(r.amount), 2)].join('|'); for (const e of E) { e.codes.forEach((c) => into(code, c, e)); if (e.ref) into(refs, e.r.account + '|' + e.ref, e); into(loose, weight(e.r), e); }
      const X = items.map((r) => ({ r, h: F.hash(content(r)), to: null })), times = {}; for (const x of X) if (x.r.ref) times[x.r.account + '|' + x.r.ref] = (times[x.r.account + '|' + x.r.ref] || 0) + 1; const claim = (x, list, ok, to) => { const e = (list || []).find((q) => !q.used && ok(q)); if (!e) return; e.used = true; x.to = to; x.e = e; };
      for (const x of X) if (x.r.ref) claim(x, code.get(x.r.account + x.h), (e) => e.ref === x.r.ref, 'same'); for (const x of X) if (!x.to) claim(x, code.get(x.r.account + x.h), (e) => !x.r.ref || !e.ref, 'same');
      for (const x of X) if (!x.to && x.r.ref && times[x.r.account + '|' + x.r.ref] === 1) claim(x, refs.get(x.r.account + '|' + x.r.ref), () => true, 'differs');
      /* a bank writes the same small amount many times. Another line is suspicious only when this file covers its day and doesn't have it */
      const days = items.map((r) => r.date).sort(), covered = (e) => kind !== 'cash' || (e.r.date >= days[0] && e.r.date <= days.at(-1));
      for (const x of X) if (!x.to) claim(x, loose.get(weight(x.r)), (e) => covered(e) && !(e.ref && x.r.ref) && ((e.r.type === x.r.type && Math.abs(e.r.quantity - x.r.quantity) < 1e-4 && Math.abs(M.days(e.r.date, x.r.date)) <= 5) || (e.r.date === x.r.date && (x.r.amount || x.r.quantity))), 'maybe');
      if (kind === 'cash') { const m = C.elsewhere(X.filter((x) => !x.to).map((x) => x.r), tabs, { read: o.read, base: o.base, account }); for (const x of X) if (!x.to && m.has(x.r.line)) { x.to = 'maybe'; x.e = m.get(x.r.line); } }
      const taken = new Set(old.rows.map((r) => r.account + r.print)); for (const x of X) { let n = 1, p; do { p = (x.r.ref ? x.r.ref + '~' : '') + x.h + '-' + n++; } while (taken.has(x.r.account + p)); if (x.to !== 'same' && x.to !== 'differs') taken.add(x.r.account + p); x.r.print = p; if (!x.to) out.add.push(x.r); else if (x.to === 'maybe') choose(x.r, x.e); else push(x.to, x.r, x.e); }
      if (kind === 'cash') {
        /* oldest first, so that the newest balance is the last row. When the line with it isn't added, the last one that is carries it */
        const at2 = new Map(items.map((r, i) => [r.line, i])); out.add.sort((a, b) => at2.get(a.line) - at2.get(b.line)); const in2 = new Set(out.same.concat(out.differs, out.add).map((r) => r.line));
        for (const id in out.closing) { const c = out.closing[id]; if (in2.has(c.line)) continue; const l = out.add.filter((r) => r.account === id).at(-1); if (l) l.balance = c.value; }
      } else out.add.sort((a, b) => a.line - b.line);
      /* the same file, but into another account */
      if (out.add.length > 1 && !decide.account_twice) { const by = new Map(); for (const r of old.rows) if (!ids.has(r.account)) { const k = F.hash(content(r)); let s = by.get(k); if (!s) by.set(k, (s = new Set())); s.add(r.account); } const n = {}; for (const r of out.add) for (const a of by.get(F.hash(content(r))) || []) n[a] = (n[a] || 0) + 1; const a = Object.keys(n).sort((p, q) => n[q] - n[p])[0]; if (a && n[a] >= out.add.length * 0.8) ask.push({ id: 'account_twice', account: a, name: known(a).name, n: n[a] }); }
      /* things that are readable and still look wrong */
      const sums = out.add.filter((r) => ['buy', 'sell', 'reinvest'].includes(r.type) && r.price && r.amount != null).filter((r) => { const t = Math.abs(r.quantity * r.price), f = r.fee + r.tax, a = Math.abs(r.amount); return Math.min(Math.abs(a - t), Math.abs(Math.abs(a - t) - f)) > 0.02 + t * 0.005; }); if (sums.length) warn.push({ id: 'sum', n: sums.length, lines: sums.map((r) => r.line) });
    }
    if (kind === 'activity' && out.add.some((r) => r.type === 'cancel')) { const l = B.settle(old.rows.filter((r) => ids.has(r.account)).concat(out.add)).issues.filter((i) => i.line); if (l.length) warn.push({ id: 'cancel', n: l.length, lines: l.map((i) => i.line) }); }
    { const l = out.add.filter((r) => r.date > today); if (l.length) warn.push({ id: 'future', n: l.length, lines: l.map((r) => r.line) }); } if (out.maybe.length) ask.push({ id: 'maybe', n: out.maybe.length });

    /* ---------- the rows, in the order of TABS. Text is marked as text: nothing in a file can run as a formula or lose its zeros ---------- */
    const id = o.id || '', used = new Set(out.add.map((r) => r.account)), have = new Set(B.securities(tabs.Securities || [], o.read).rows.map((s) => s.symbol)), W = out.write; W.Accounts = Object.values(fresh).filter((a) => used.has(a.id)).map((a) => [txt(a.id), txt(a.name), txt(a.institution), a.type || '', a.group, a.currency, '', a.detail, 'Open', kind === 'cash' ? '' : a.method, '', '', txt(id)]);
    if (out.add.length) for (const e of rest) { const twin = out.odd.find((a) => links[a.id] === e.name); W.Accounts.push([txt(free(slug(e.name) + '-tab')), txt(e.name), '', '', e.group, o.base || '', '', 'investments', twin ? 'Closed' : 'Open', '', '', '', twin ? txt('same as ' + twin.id) : '']); }
    W[kind === 'positions' ? 'Positions' : 'Activity'] = out.add.map((r) => (kind === 'positions' ? [txt(r.account), r.date, txt(r.symbol), num(r.quantity), num(r.price), r.currency, num(r.cost), num(r.value), txt(id), ''] : [r.date, txt(r.account), r.type, txt(r.symbol), num(r.quantity || null), num(r.price), num(r.amount), r.currency, num(r.fee || null), num(r.tax || null), '', txt(id), txt(r.print), '', txt(r.note), ...(kind === 'cash' ? [r.category || '', num(r.balance)] : [])]));
    const fresher = new Map(); for (const r of out.add) if (r.symbol && r.price != null && !have.has(r.symbol) && !fresher.has(r.symbol)) { const k = secs.find((s) => s.symbol === r.symbol) || {}; fresher.set(r.symbol, [txt(r.symbol), txt(r.name || r.symbol), '', r.currency, '', '', '', '', '', k.ticker && k.ticker !== r.symbol ? txt(k.ticker) : '', txt(k.exchange || ''), txt(k.isin || ''), '', '']); } W.Securities = [...fresher.values()];
    const left = [...out.bad, ...out.differs, ...out.skipped].map((r) => r.line).sort((a, b) => a - b), ds = out.add.concat(out.same).map((r) => r.date).sort(); out.left = left; out.from = ds[0] || ''; out.to = ds.at(-1) || ''; return done();
  }
  /* the Imports tab with what became of each one: done, part (stopped halfway) or undone. Counted from the rows, so it can't be out of date */
  function history(tabs, read) {
    const T = tabs.Imports || [], c = (n) => B.column(T[0] || [], n), low = (v) => String(v || '').trim().toLowerCase(), live = {}, off = {}; for (const t of ['Activity', 'Positions']) { const r = tabs[t] || [], i = B.column(r[0] || [], 'Import'), s = B.column(r[0] || [], 'Status'); if (i >= 0) for (const x of r.slice(1)) { const id = String(x[i] || '').trim(); if (id) { const to = /^cancell?ed$/.test(low(x[s])) ? off : live; to[id] = (to[id] || 0) + 1; } } }
    const g = (r, n) => String(r[c(n)] ?? '').trim(), n = (v) => R.number(v, read) ?? 0; return T.slice(1).map((r, i) => { const id = g(r, 'Import'), rows = n(g(r, 'Rows')), a = live[id] || 0, z = off[id] || 0; return { row: i + 2, id, date: R.date(g(r, 'Date'), read && read.order), file: g(r, 'File'), kind: low(g(r, 'Kind')), account: g(r, 'Account'), rows, from: R.date(g(r, 'From'), read && read.order), to: R.date(g(r, 'To'), read && read.order), left: n(g(r, 'Left out')), lines: g(r, 'Lines'), signature: g(r, 'Signature'), live: a, cancelled: z, state: z && !a ? 'undone' : a + z < rows ? 'part' : 'done' }; }).filter((h) => h.id).reverse();
  }
  const API = { waiting, TABS, CASHCOLS, heads, TYPES, make, slug, history };
  if (node) module.exports = API; else root.ArnakImportPlan = API;
})(typeof window !== 'undefined' ? window : globalThis);

;
/* Arnak · what the accounts of a file will hold once it is imported, to compare with what the broker says. Reads only: the Sheet's rows and the new ones go through the same reader and engine as the investment book.
   → [{ id, name, currency, cash: [{ currency, amount }], holdings: [{ symbol, quantity }] }] */
(function (root) {
  'use strict';
  const node = typeof module !== 'undefined' && module.exports, M = node ? require('../core/money.js') : root.ArnakMoney, R = node ? require('../core/records.js') : root.ArnakRecords, B = node ? require('../core/book.js') : root.ArnakBook, P = node ? require('./plan.js') : root.ArnakImportPlan;
  function after({ plan, tabs, read, today }) {
    const accs = plan.accounts.map((a) => ({ type: '', tax: '', value: null, date: '', ...a })), tab = plan.kind === 'positions' ? 'Positions' : 'Activity', plain = { decimal: '.', order: 'YMD' };
    const fresh = [P.heads(tab, plan.kind), ...(plan.write[tab] || []).map((r) => r.map((c) => String(c == null ? '' : c).replace(/^'/, '')))], all = (name, how) => [...how((tabs || {})[name] || [], accs, { ...read, all: true }).rows, ...(name === tab ? how(fresh, accs, { ...plain, all: true }).rows : [])];
    const activity = all('Activity', R.activity), held = all('Positions', R.positions).filter((p) => p.date <= today), last = {}; for (const p of held) if (!(last[p.account] >= p.date)) last[p.account] = p.date;
    const positions = held.filter((p) => p.date === last[p.account]);
    return accs.map((a) => { const x = B.build({ accounts: [a], activity: activity.filter((r) => r.account === a.id), positions: positions.filter((p) => p.account === a.id), rates: M.book([]), base: a.currency, day: today, today }).accounts[0]; return { id: a.id, name: a.name, currency: a.currency, known: !x.unknown, cash: x.cash.map((c) => ({ currency: c.currency, amount: c.amount })), holdings: x.holdings.map((h) => ({ symbol: h.symbol, quantity: h.quantity })) }; });
  }
  if (node) module.exports = { after }; else root.ArnakImportAfter = after;
})(typeof window !== 'undefined' ? window : globalThis);

;
/* Arnak · bank accounts and cards that were imported (Activity: spending, income, own_transfer) join the older tabs, so that every page, on the computer and the phone, counts them in the same way.
   Only with ARNAK_ME.book, and only when there are such rows: otherwise the lists stay exactly what they were.
   A joined row has book: true and a row number of its own (AWAY + its row in Activity). It is never written to by that number.
   An amount in another currency is converted with the rate of its day. Without one it is left out and said, never guessed. */
(function () {
  'use strict';
  if (!window.ARNAK_ME.book) return;
  const M = window.ArnakMoney, R = window.ArnakRecords, C = window.ArnakImportCash, AWAY = 1e6, NEEDS = ['b_accounts', 'b_activity', 'b_rates'], near = (a, b) => Math.abs(a - b) < 0.006;
  const read = () => ({ decimal: window.ArnakText.read.decimal, order: window.ArnakText.read.order }), NONE = { spending: [], income: [], moves: [], issues: [], lost: [] };
  let last = null;
  function all(accounts, activity, rates) {
    if (last && last.a === accounts && last.b === activity && last.c === rates) return last.r; let r = NONE;
    const accs = R.accounts(accounts, read()).rows, rows = window.mnMovements(activity, accounts, accs).rows.filter((x) => R.CASH.includes(x.type)); if (rows.length) r = work(rows, accs, M.book(R.rates(rates, read()).rows)); last = { a: accounts, b: activity, c: rates, r }; return r;
  }
  function work(rows, accs, rates) {
    const by = new Map(accs.map((a) => [a.id, a])), sheet = window.ArnakText.currency, out = { spending: [], income: [], moves: [], issues: [], lost: [] }, norate = [], half = [], own = rows.filter((x) => x.type === 'own_transfer');
    for (const x of rows) {
      const a = by.get(x.account), v = M.cents(M.convert(rates, x.amount, x.currency, sheet, x.date)), row = AWAY + x.row, card = C.isCard(a), digits = card ? (/(\d{4})\D*$/.exec(a.name) || [])[1] || '' : '', through = window.ArnakAccounts.passes(x.note, window.ARNAK_ME);
      if (v == null) { if (x.date <= window.$today()) norate.push(x.row);          // a day to come has no rate yet: nothing to fetch, nothing to report
        if (x.type !== 'own_transfer' && !through && x.category !== 'Investing') out.lost.push({ kind: x.type, date: x.date, amount: 1, category: x.category || 'Other', card: digits, was: x.amount, currency: x.currency, what: x.note }); continue; }
      const base = { row, date: x.date, book: true };
      if (x.type === 'spending' && !through) out.spending.push({ ...base, merchant: x.note, what: '', amount: v ? -v : 0, category: x.category || 'Other', card: digits, flag: '', ...(card ? {} : { direct: true }) });          // direct: straight from a bank account, not with a card
      if (x.type === 'income' && !through) out.income.push({ ...base, from: x.note, amount: v, type: x.category || 'Other', note: a.name });
      if (!card) out.moves.push({ ...base, time: '', what: x.note, amount: Math.abs(v), dir: v < 0 ? 'Out' : 'In', balance: null, source: a.name, note: '' });
    }
    /* one side is the owner's own transfer and the only line that could be its other side counts as spending or income: said, not changed */
    const loose = new Map(); for (const x of rows) if (x.type !== 'own_transfer') { const k = x.currency + Math.abs(x.amount).toFixed(2); if (loose.has(k)) loose.get(k).push(x); else loose.set(k, [x]); }
    const fits = (x, y) => y.account !== x.account && y.currency === x.currency && near(y.amount, -x.amount) && Math.abs(M.days(x.date, y.date)) <= 5; const met = new Set(); for (const x of own) { const y = own.find((z) => !met.has(z) && fits(x, z)); if (y && !met.has(x)) { met.add(x); met.add(y); } }
    for (const x of own) if (!met.has(x)) { const l = (loose.get(x.currency + Math.abs(x.amount).toFixed(2)) || []).filter((y) => fits(x, y)); if (l.length === 1) half.push(l[0].row); }
    if (norate.length) out.issues.push({ why: 'cash_no_rate', text: 'data.cash_no_rate', rows: norate, n: norate.length }); if (half.length) out.issues.push({ why: 'cash_half', text: 'data.cash_half', rows: [...new Set(half)], n: new Set(half).size }); return out;
  }
  /* a payment that arrived in an investment account of the book, or that pays a card of the Debts tab, isn't spending: the rule of the Bank tab */
  const paid = (x) => window.mnBookMoves(x.moves.filter((m) => /^out$/i.test(m.dir)));
  /* a new list also when rows had to stay out, so that every total is worked out again and says so */
  const joined = (list, more, lost) => (more.length || lost.length ? list.concat(more) : list);
  dash.join('transactions', { inputs: [...NEEDS, 'b_debts'], fn: (list, a, b, c) => { const x = all(a, b, c); if (!x.spending.length && !x.lost.length) return list; const off = new Set([...paid(x)].map((m) => m.row)); return joined(list, x.spending.filter((t) => !off.has(t.row)), x.lost); } });
  dash.join('income', { inputs: NEEDS, fn: (list, a, b, c) => joined(list, all(a, b, c).income, all(a, b, c).lost) });
  dash.join('bank', { inputs: NEEDS, fn: (list, a, b, c) => joined(list, all(a, b, c).moves, []) });
  const now = () => { const d = NEEDS.map((id) => dash.data(id)); return d.every((x) => x.status === 'ok') ? all(...d.map((x) => x.data)) : NONE; };
  window.mnCashIssues = () => now().issues;
  window.mnCashLost = () => now().lost;
})();

;
/* Arnak · card bills that were paid while the purchases behind them were never added. The bill itself is not spending, because the purchases are counted one by one (accounts.js, calculations.js).
   Without them that money would disappear without a word. So the bill stays uncounted, never guessed and never counted twice, and its months are marked partial until the card's statement is added.
   First what the statements say themselves: purchases of one card in a row, refunds taken off, that add up to the bill to the cent are its purchases. Nothing else may use them.
   Any other bill uses up the oldest purchases of its card that no earlier bill has paid, in order of date, so that no purchase answers for two bills. It is covered when they make up most of it (ENOUGH).
   Which card: its number, its name or its bank in the line, the words of the Debts tab, or the same payment on the card's own statement. A line that names no card uses the purchases of the cards no other bill names. A line with the name of a card nobody added is that card's, never another's. */
(function () {
  'use strict';
  const A = window.ArnakAccounts, M = window.ArnakMoney, R = window.ArnakRecords, C = window.ArnakImportCash, W = window.ArnakImportWords.CASH_WORDS, ANY = '', ENOUGH = 0.85, LAG = 25, RECENT = 75, NEAR = 62;
  const TABS = ['transactions', 'bank', 'b_accounts', 'b_activity', 'b_debts', 'b_rates', 'b_imports'], day = (r) => String(r.date).slice(0, 10), low = (v) => window.ArnakImportFormats.wordOf(v).replace(/_/g, ' '), isDay = (d) => /^\d{4}-\d{2}-\d{2}$/.test(d);
  const book = () => !!window.ARNAK_ME.book, read = () => ({ decimal: window.ArnakText.read.decimal, order: window.ArnakText.read.order }), NONE = [], EMPTY = { open: NONE, all: NONE, cards: NONE, debts: NONE }, back = (d, n) => new Date(Date.parse(d + 'T00:00:00Z') - n * 864e5).toISOString().slice(0, 10);
  const name = (a) => low(String(a.name).split('·')[0].replace(/\d{4,}/g, ' ')), digits = (a) => (/(\d{4})\D*$/.exec(a.name) || [])[1] || '';
  const has = (t, w) => w.length > 2 && (' ' + t.replace(/[^\p{L}\p{N}]+/gu, ' ') + ' ').includes(' ' + w.replace(/[^\p{L}\p{N}]+/gu, ' ').trim() + ' ');
  /* a card's number in a bank's line: only where it is written as one, so that a reference number is never taken for a card */
  const numbered = (t) => (/(?:[*x•]{1,}|ending(?: in)?|ends(?: in)?|מסתיים ב-?|המסתיים ב-?|ספרות)\s*(\d{4})(?!\d)/i.exec(t) || [])[1] || '';
  /* card companies in a line. NETS are on cards of every company, so they never say that a card is another one */
  const BRANDS = { isracard: /isracard|ישראכרט/, cal: /\bcal\b|(^|[^א-ת])כאל(?![א-ת])/, max: /\bmax\b|leumi ?card|(^|[^א-ת])מקס(?![א-ת])|לאומי ?קארד/, chase: /\bchase\b/, citi: /\bciti/, capital: /capital ?one/, discover: /\bdiscover\b/, barclay: /barclay/, synchrony: /synchrony/, apple: /apple ?card|gs ?bank/, wells: /wells ?fargo/, bofa: /bank of america|\bbofa\b/, usbank: /\bus ?bank\b/, amex: /\bamex\b|american express|אמריקן אקספרס|אמקס/, diners: /diners|דיינרס/, visa: /\bvisa\b|ויזה/, master: /master ?card|מאסטר ?ק[אר]/ }, NETS = ['amex', 'diners', 'visa', 'master'];
  const brands = (t) => Object.keys(BRANDS).filter((k) => BRANDS[k].test(t)), meets = (a, b) => a.some((x) => b.includes(x)), firm = (l) => l.filter((x) => !NETS.includes(x)), issuer = (l) => l.filter((x) => x !== 'visa' && x !== 'master'), other = (a, b) => firm(a).length > 0 && firm(b).length > 0 && !meets(a, b);
  /* what is left of a line without the words that every company's bill has: the name of a card */
  const { PLAIN, BILLING } = window.ArnakRules;
  const named = (t) => t.split(/[^\p{L}\p{N}]+/u).some((w) => w.length > 1 && !/\d/.test(w) && !PLAIN.test(w) && !BILLING.test(w) && !/^[ולבמהש]?(ויזה|מאסטרקארד|מסטרקארד)$/.test(w));
  const marks = (t) => t.split(/[^\p{L}\p{N}]+/u).filter((w) => w.length > 3 && !/\d/.test(w) && !PLAIN.test(w) && !BILLING.test(w) && !/^[ולבמהש]?(ויזה|מאסטרקארד|מסטרקארד)$/.test(w) && !/^(cash|cashback|money|rewards?|union|federal|first|travel|active|blue|every(day)?|plus|points?|member|national|american|express|preferred|reserve|unlimited|signature|world|elite|silver|black|green|double|direct|limited|store|shop|savings?|אשראי|כסף|מועדון)$/.test(w));
  const BACK = /revers|return|reject|refund|void|nsf|החזר|ביטול|זיכוי|חזר|בוטל/;
  let last = null;

  /* read once with every row as its own purchase. When a card has equal rows of one day, once more with them as one purchase paid in parts, and that counts only when more bills then fit to the cent */
  function work(...l) { const a = settle(false, ...l); if (!a.alike) return a; const b = settle(true, ...l); return b.fit > a.fit ? b : a; }
  function settle(inParts, transactions, bank, accounts, activity, debts, rates, imports) {
    const me = window.ARNAK_ME, sheet = window.ArnakText.currency, P = M.book(R.rates(rates, read()).rows), value = (v, c, d) => (c === sheet ? v : M.convert(P, v, c, sheet, d));
    /* cards: key (the last 4 digits, else the account's ID) → buys: [{ date, amount, currency, v: in the Sheet's currency or null, f: the part no bill has paid yet }], back: refunds, paid: payments on its own statement */
    const cards = new Map(), at = (k) => cards.get(k) || cards.set(k, { key: k, ids: [], words: [], brands: [], buys: [], back: [], paid: [], rows: [], told: new Set(), from: 0, gave: 0, sum: 0, carry: 0 }).get(k), bills = [];
    const put = (c, date, amount, currency, from) => { if (!isDay(date) || !amount) return; const v = value(Math.abs(amount), currency, date); const x = { date, amount: Math.abs(amount), currency, v, f: 1 }; (amount > 0 ? c.buys : c.back).push(x); c.rows.push({ x, date, a: amount > 0 ? x.amount : -x.amount, currency, from }); };
    /* also what isn't spending: an investment paid by card, a purchase that isn't the owner's. The bill has them */
    for (const t of [...transactions, ...(window.mnNotMine || [])]) if (!t.book) put(at(A.card(t.card) || ANY), day(t), t.amount, sheet);
    const owed = R.debts(debts, read()).rows.filter((d) => d.card && d.cards.length), byDebt = (t) => owed.find((d) => d.words.some((w) => t.toLowerCase().includes(w.toLowerCase())));
    const accs = R.accounts(accounts, read()).rows, by = new Map(accs.map((a) => [a.id, a])), key = (a) => digits(a) || a.id, isCard = new Map(accs.map((a) => [a.id, C.isCard(a)])), called = [];
    for (const a of accs) if (isCard.get(a.id)) { const c = at(key(a)), n = name(a); c.ids.push(a.id); c.words.push(...[n, low(a.institution)].filter((w) => w.length > 2 && !/^(credit |debit )?cards?$|^כרטיס( אשראי)?$/.test(w))); c.brands.push(...brands(n + ' ' + low(a.institution))); if (n.length > 2) called.push(n); }
    for (const [k, v] of Object.entries(me.cards || {})) { const c = cards.get(A.card(k)); if (c && v) c.brands.push(...brands(low([v.src, v.name].join(' ')))); }
    /* money that came back: a bill the bank returned within days was never paid */
    const came = new Map(), into = (where, date, amount, what) => { const k = where + amount.toFixed(2); (came.get(k) || came.set(k, []).get(k)).push({ date, what, used: false }); };
    const add = (b) => { if (isDay(b.date)) bills.push({ ...b, t: low(b.what), v: value(b.amount, b.currency, b.date) }); };
    /* money that arrived in another of the owner's accounts, not a card: it paid no bill */
    const moved = activity.length > 1 ? window.mnMovements(activity, accounts, accs).rows : [], landed = new Map(); for (const x of moved) if (x.type === 'own_transfer' && x.amount > 0 && !isCard.get(x.account)) { const k = x.currency + x.amount.toFixed(2); (landed.get(k) || landed.set(k, []).get(k)).push(x); }
    const inside = (x) => (landed.get(x.currency + (-x.amount).toFixed(2)) || []).some((y) => y.account !== x.account && Math.abs(M.days(x.date, y.date)) <= 5);
    const judged = new Map(), pays = (note, category) => { const k = note + '|' + category; if (!judged.has(k)) { const t = low(note); judged.set(k, /^card bill$/i.test(String(category || '').trim()) || A.cardBill(note, me) || (!W.shop.test(t) && (W.bill.test(t) || W.billMaybe.test(t))) || called.some((w) => has(t, w))); } return judged.get(k); };
    for (const x of moved) {
      const a = by.get(x.account); if (!a || !R.CASH.includes(x.type) || !x.amount) continue; const card = isCard.get(a.id);
      /* what the card owed before its first line here: a bill that pays it needs no purchases */
      if (card) { const c = at(key(a)); c.sum += x.amount; if (x.balance != null && !c.opened) { c.opened = true; c.carry = Math.max(0, c.sum - x.balance); } }
      if (card) { if (x.balance != null) at(key(a)).told.add(x.import); if (x.type === 'spending') put(at(key(a)), day(x), -x.amount, x.currency, x.import); else if (x.type === 'own_transfer' && x.amount > 0) at(key(a)).paid.push({ date: day(x), amount: x.amount, currency: x.currency }); continue; }
      if (x.amount > 0) { into(a.id, day(x), x.amount, x.note); continue; } if (x.type === 'income' || A.passes(x.note, me)) continue;
      const debt = byDebt(x.note); if (debt || (x.type === 'own_transfer' && pays(x.note, x.category) && (/^card bill$/i.test(String(x.category || '').trim()) || !inside(x)))) add({ id: 'a' + x.row, tab: 'Activity', row: x.row, where: a.id, date: day(x), amount: -x.amount, currency: x.currency, what: x.note, debt });
    }
    for (const b of bank) {
      if (b.book || !(b.amount > 0) || /^bank check$/i.test(b.source)) continue; if (/^in$/i.test(b.dir)) { into('', day(b), b.amount, b.what); continue; } if (!/^out$/i.test(b.dir) || A.passes(b.what + ' ' + b.note, me)) continue;
      const debt = byDebt(b.what + ' ' + b.note); if (debt || A.cardBill(b.what, me)) add({ id: 'b' + b.row, tab: 'Bank', row: b.row, where: '', date: day(b), amount: b.amount, currency: sheet, what: b.what, debt });
    }
    const left = bills.filter((b) => { const m = (came.get(b.where + b.amount.toFixed(2)) || []).find((r) => !r.used && r.date >= b.date && M.days(b.date, r.date) <= 10 && (BACK.test(low(r.what)) || C.payee(r.what) === C.payee(b.what) || A.cardBill(r.what, me))); if (m) m.used = true; return !m; }).sort((x, y) => (x.date < y.date ? -1 : x.date > y.date ? 1 : 0));
/* up to which day the records of each bank account go: its last line, or the day of a balance that was typed. '' = the Bank tab */
    const ends = new Map(), seen = (id, d) => { if (isDay(d) && !(ends.get(id) >= d)) ends.set(id, d); }; for (const a of accs) if (a.open && a.group === 'bank' && !isCard.get(a.id) && a.detail === 'value') seen(a.id, a.date); for (const x of moved) { const a = by.get(x.account); if (a && a.open && a.group === 'bank' && !isCard.get(x.account)) seen(x.account, day(x)); } for (const b of bank) if (!b.book) seen('', day(b));
    const typed = accs.filter((a) => a.open && a.group === 'bank' && !isCard.get(a.id) && a.detail === 'value' && isDay(a.date)).map((a) => a.date).sort()[0]; if (typed && ends.has('')) ends.set('', typed);          // the money is the typed balance then, not what the Bank tab says
    if (!left.length) return ends.size ? { ...EMPTY, cards: [...cards.values()].filter((c) => c.key !== ANY), ends } : EMPTY;

    const near = (a, b) => Math.abs(a - b) < 0.006, known = [...cards.values()].filter((c) => c.key !== ANY), loose = cards.get(ANY), order = (l) => l.sort((x, y) => (x.date < y.date ? -1 : x.date > y.date ? 1 : 0));
    for (const c of cards.values()) { order(c.buys); order(c.back); order(c.rows); c.months = new Set(c.buys.map((x) => x.date.slice(0, 7))); }
    /* a purchase paid in parts: the card's company lists it in every statement again, with the day it was bought. Every bill has one of them */
    let alike = false; for (const c of cards.values()) {
      const g = new Map(); for (const x of c.rows) if (x.a >= 30) { const k = x.date + x.currency + x.a.toFixed(2); (g.get(k) || g.set(k, []).get(k)).push(x); }
      const out = new Set(); c.parts = []; for (const l of g.values()) if (l.length >= (sheet === 'ILS' ? 2 : 3)) { alike = true; if (!inParts) continue; c.parts.push({ date: l[0].date, amount: l[0].a, v: l[0].x.v, currency: l[0].currency, left: l.length }); l.forEach((x) => out.add(x)); }
      if (out.size) { const w = new Set([...out].map((x) => x.x)); c.rows = c.rows.filter((x) => !out.has(x)); c.buys = c.buys.filter((x) => !w.has(x)); }
    }
    const parts = (l, b) => l.flatMap((c) => c.parts || []).filter((p) => p.left > 0 && p.date <= b.date && p.currency === b.currency), partSum = (l, b) => parts(l, b).reduce((s, p) => s + p.amount, 0);
    const start = [...transactions, ...bank].map(day).filter(isDay).reduce((a, d) => (!a || d < a ? d : a), '') || left[0].date;

    /* the card each line names, if it does */
    for (const b of left) {
      const n = numbered(b.what); b.brands = brands(b.t); b.said = true;
      /* the same company in other words: 'Halifax Clarity' and HALIFAX CREDIT CARD share the one word that isn't on every bill */
      const paid = known.filter((c) => c.paid.some((p) => p.currency === b.currency && near(p.amount, b.amount) && Math.abs(M.days(p.date, b.date)) <= 5));
      if (b.debt) b.cards = b.debt.cards.map((k) => at(A.card(k))); else if (n) b.cards = cards.has(n) ? [cards.get(n)] : known.filter((c) => !/^\d{4}$/.test(c.key)); else b.cards = known.filter((c) => has(b.t, c.key.toLowerCase()) || c.words.some((w) => has(b.t, w)) || meets(issuer(c.brands), issuer(b.brands)));
      if (!b.cards.length && !n && !b.debt) { const mark = marks(b.t); const l = known.filter((c) => !other(c.brands, b.brands) && c.words.some((w) => marks(w).some((x) => mark.includes(x)))); if (l.length === 1) b.cards = l; }
      if (paid.length && !(n && cards.has(n))) b.cards = paid; if (!b.cards.length && !n) b.said = false;
      b.cards = b.cards.map((c) => (c.months ? c : Object.assign(c, { months: new Set() })));
    }
    /* purchases in a row that add up to the bill to the cent, refunds taken off: right after the ones of the bill before, or else about a month of them */
    const lines = new Map(), rowsOf = (l) => { const k = l.map((c) => c.key).join('|'); if (!lines.has(k)) lines.set(k, order(l.flatMap((c) => c.rows))); return lines.get(k); };
    /* one statement whose purchases are the bill to the cent: they are its purchases, whatever else was bought between them. An instalment is written on the day the card is charged, after the purchases of the next statement have begun */
    const bySheet = new Map(), filesOf = (c) => { if (!bySheet.has(c)) { const by = new Map(); for (const x of rowsOf([c])) if (x.from) (by.get(x.from) || by.set(x.from, []).get(x.from)).push(x); bySheet.set(c, [...by.values()]); } return bySheet.get(c); }, cents = (r) => Math.round(r.reduce((s, x) => s + x.a, 0) * 100);
    const ready = (c, b) => filesOf(c).filter((r) => !r.some((x) => x.done || x.currency !== b.currency) && r[r.length - 1].date <= b.date && r[r.length - 1].date >= back(b.date, 62)), statement = (l, b) => {
      const goal = Math.round(b.amount * 100); if (l.length === 1) return ready(l[0], b).find((r) => cents(r) === goal) || null;
      /* one line for several cards: one whole statement of each, or of some of them, and only one way to choose them */
      const lists = l.map((c) => ready(c, b).map((r) => [r, cents(r)])), hits = []; if (lists.reduce((n, x) => n * (x.length + 1), 1) > 5000) return null;
      const pick = (k, sum, got) => { if (k === lists.length) { if (sum === goal && got.length > 1) hits.push(got); return; } pick(k + 1, sum, got); for (const [r, v] of lists[k]) pick(k + 1, sum + v, [...got, r]); }; pick(0, 0, []); return hits.length === 1 ? order(hits[0].flat()) : null;
    };
    const exact = (l, b) => { const s = statement(l, b); if (s) return s; const p = partSum(l, b); return (p && p < b.amount ? run(l, b, b.amount - p) : null) || run(l, b, b.amount); };
    const run = (l, b, sum) => {
      const rows = rowsOf(l), old = back(b.date, 125), goal = Math.round(sum * 100); let e = rows.length - 1; while (e >= 0 && rows[e].date > b.date) e--; let best = null, few = 0; for (let k = e; k >= 0 && rows[k].date >= back(b.date, 62); k--) few++;
      for (let j = e; j >= 0 && rows[j].date >= back(b.date, 62); j--) {
        if (rows[j].done) continue; let s = 0;
        for (let i = j; i >= 0 && rows[i].date >= old && !rows[i].done && rows[i].currency === b.currency; i--) {
          s += Math.round(rows[i].a * 100); if (s !== goal) continue; const next = i === 0 || rows[i - 1].done, span = M.days(rows[i].date, rows[j].date); if (!next && few > 15 && (span < 18 || span > 40)) continue;
          const after = rows[j + 1]; if (after && !after.done && after.date <= back(b.date, 31)) continue; const v = (next ? 2 : 0) + (j > i ? 1 : 0); if (!best || v > best.v) best = { v, i, j };
        }
      }
      return best && rows.slice(best.i, best.j + 1);
    };
    const sole = known.length === 1 && left.every((o) => C.payee(o.what) === C.payee(left[0].what)), links = new Map(), take = (b, l, r) => { for (const x of r) x.done = true; b.ok = b.exact = true; const before = r.filter((x) => x.date < b.date); b.last = r[r.length - 1].date; b.lines = r.length; b.run = [r[0].date, (before.length && r[0].from && r.every((x) => x.from === r[0].from) ? before[before.length - 1] : r[r.length - 1]).date, b.date]; b.cards = l; for (const p of parts(l, b)) p.left--; if (l.length > 1) for (const c of l) { const own = r.filter((x) => c.rows.includes(x)); if (own.length && own[0].from && own.every((x) => x.from === own[0].from)) { const e = own.filter((x) => x.date < b.date).pop() || own[own.length - 1], run = [own[0].date, e.date, b.date]; (c.runs ??= []).push(run); (b.runOf ??= new Map()).set(c, run); } }
      if (l.length === 1) { (l[0].runs ??= []).push(b.run); if (!b.said && r.length > 1 && named(b.t)) links.set(C.payee(b.what), l[0]); } b.said = true; };
    for (const b of left) {
      b.names = b.said; const mine = b.said ? b.cards.map((c) => [c]) : known.filter((c) => !other(c.brands, b.brands)).map((c) => [c]), sets = [...mine, ...(b.said && b.cards.length > 1 ? [b.cards] : []), ...(loose ? [...mine.map((l) => [...l, loose]), [loose]] : [])];
      /* one purchase of the same sum on a card of another name is chance */
      for (const l of sets) { const r = exact(l, b); if (r && (r.length > 1 || b.said || sole || !named(b.t))) { take(b, l.filter((c) => c !== loose || l.length === 1), r); break; } }
      /* the same money was due on another card: covered, and nobody says which of them it paid */
      if (b.exact && !b.names) { const twin = mine.map((l) => l[0]).filter((c) => !b.cards.includes(c) && (near(c.carry, b.amount) || (near(-c.sum, b.amount)) || exact([c], b))); if (twin.length) { b.cards = [...b.cards, ...twin]; b.said = false; b.pool = true; } }
    }
    /* a bill whose neighbours fit to the cent, and itself doesn't (interest, a purchase that was written a few days late): the statement closes as many days before the bill as theirs did. What was bought between the two closings has to be about the bill */
    const byCard = (c) => left.filter((b) => b.said && b.cards.length === 1 && b.cards[0] === c);
    for (const c of known) {
      if (!(c.runs && c.runs.length)) continue; const l = byCard(c), lag = c.runs.map((r) => M.days(r[1], r[2])).sort((x, y) => x - y)[c.runs.length >> 1];
      l.forEach((b, i) => {
        if (b.exact || b.debt || !c.rows.length) return; const before = i ? M.days(l[i - 1].date, b.date) : 31, a = back(b.date, lag + (before >= 20 && before <= 45 ? before : 31)), z = back(b.date, lag); if (a < c.rows[0].date) return;
        const mine = c.rows.filter((x) => !x.done && x.date > a && x.date <= z && x.currency === b.currency), sum = mine.reduce((s, x) => s + x.a, 0) + partSum([c], b); if (!mine.length || sum < b.amount * ENOUGH || sum > b.amount / ENOUGH || gone(c, b.date)) return;
        for (const x of mine) x.done = true; for (const p of parts([c], b)) p.left--; b.ok = b.exact = true;
      });
    }
    for (const c of cards.values()) { const gone = new Set(c.rows.filter((x) => x.done).map((x) => x.x)); if (gone.size) { c.buys = c.buys.filter((x) => !gone.has(x)); c.back = c.back.filter((x) => !gone.has(x)); } }
    /* a line that turned out to be one card's bill is that card's every month */
    for (const b of left) { const c = !b.said && links.get(C.payee(b.what)); if (c) { b.cards = [c]; b.said = true; } }
    const around = (b, i, n, f) => { for (let k = i; k >= 0 && M.days(left[k].date, b.date) <= n; k--) f(left[k]); for (let k = i + 1; k < left.length && M.days(b.date, left[k].date) <= n; k++) f(left[k]); };
    left.forEach((b, i) => {
      if (b.said || b.exact) return; const taken = new Set(); around(b, i, NEAR, (o) => { if (o.said && C.payee(o.what) !== C.payee(b.what)) o.cards.forEach((c) => taken.add(c)); });
      /* the name of a card that nobody added: only a card without a name of its own may be it */
      const own = named(b.t), fits = known.filter((c) => c.buys.length && !other(c.brands, b.brands) && !(own && c.words.length)); b.cards = fits.filter((c) => !taken.has(c)); if (!b.cards.length && !b.brands.length) b.cards = fits; b.pool = true;
    });
    /* more card companies in the same weeks than cards with purchases: those that fit no card worst are the ones without */
    const lately = (c, b) => { const from = back(b.date, 45); let s = 0; for (let k = c.buys.length - 1; k >= 0 && c.buys[k].date >= from; k--) if (c.buys[k].date <= b.date) s += c.buys[k].v || 0; return s; }, far = (b) => (b.far ??= b.v == null ? 1 : Math.min(...b.cards.map((c) => Math.abs(lately(c, b) - b.v) / b.v)));
    left.forEach((b, i) => {
      if (!b.pool || !b.brands.length || !b.cards.length || (loose && loose.buys.length)) return; const best = new Map(); around(b, i, 20, (o) => { if (o.pool && o.brands.length && o.cards.length) { const k = o.brands[0]; if (!best.has(k) || far(o) < best.get(k)) best.set(k, far(o)); } });
      if (best.size > b.cards.length && [...best].sort((x, y) => x[1] - y[1]).findIndex((x) => x[0] === b.brands[0]) >= b.cards.length) b.cards = [];
    });

    /* what a card owed before its first line was bought before the records begin, and is nobody's total: the card's statements begin when the other records do, or the bill came in their first days. Else those purchases are missing */
    const begun = imports.length > 1 ? window.ArnakImportPlan.history({ Imports: imports, Activity: activity }, read()).filter((h) => h.live && h.from) : [];
    const early = (c, D) => { const first = [...c.rows.map((x) => x.date), ...c.paid.map((x) => x.date), ...begun.filter((h) => c.ids.includes(h.account)).map((h) => h.from)].filter(isDay).sort()[0] || ''; return M.days(start, back(D, 10)) <= 6 || (!!first && M.days(start, first) <= Math.max(8, quiet(c, D))); };
    /* in order of date: is what the cards bought, and no bill has paid yet, enough for this bill */
    for (const b of left) {
      if (b.exact) { for (const c of b.cards) c.billed = b.date; continue; }
      const use = b.cards.length && loose && !b.debt ? [...b.cards, loose] : !b.said && loose ? [loose] : b.cards, D = b.date, old = back(D, RECENT), late = back(D, LAG);
      for (const c of use) {
        while (c.gave < c.back.length && c.back[c.gave].date <= late) { const r = c.back[c.gave++]; let m = r.amount; for (let k = c.buys.length - 1; k >= c.from && m > 0.005; k--) { const x = c.buys[k]; if (x.date > r.date || x.currency !== r.currency || !x.f) continue; const g = Math.min(m, x.amount * x.f); x.f = Math.max(0, x.f - g / x.amount); m -= g; } }
        if (!c.billed || M.days(c.billed, D) > NEAR) { const cut = c.billed && c.billed < old && M.days(c.billed, D) <= 100 ? back(c.billed, 5) : old; while (c.from < c.buys.length && c.buys[c.from].date < cut) c.from++; }          // a bill every three months pays for all three
        while (c.from < c.buys.length && (c.buys[c.from].f < 0.001 || M.days(c.buys[c.from].date, D) > 800)) c.from++;
      }
      let l = []; for (const c of use) for (let k = c.from; k < c.buys.length && c.buys[k].date <= D; k++) if (c.buys[k].f > 0.001) l.push(c.buys[k]); order(l);
      const own = l.every((x) => x.currency === b.currency), amt = own ? b.amount : b.v, val = own ? (x) => x.amount * x.f : (x) => x.v * x.f, bought = use.flatMap((c) => c.buys), first = use.flatMap((c) => c.rows).reduce((a, x) => (!a || x.date < a ? x.date : a), '');
      const since = use.reduce((a, c) => (c.billed && c.billed > a ? c.billed : a), '') || back(D, 45), month = back(D, 28), young = since < month ? since : month, fresh = bought.some((x) => x.date <= D && x.date >= young);
      /* nothing was bought since the last bill: older leftovers don't speak for this one, except one big purchase that is being paid in parts */
      if (!fresh && amt != null) l = l.filter((x) => x.date >= old || (val(x) >= amt * ENOUGH && x.f < 1 && val(x) / x.f >= amt * 2));
      if (amt == null || (!own && l.some((x) => x.v == null))) { b.ok = l.some((x) => x.date >= old); if (b.ok) for (const x of l) if (x.date <= late) x.f = 0; }
      else {
        const paidIn = own ? parts(use, b) : []; for (const p of paidIn) p.left--; const sum = l.reduce((s, x) => s + val(x), 0) + paidIn.reduce((s, p) => s + p.amount, 0); b.ok = sum >= amt * ENOUGH;
        /* a statement left out between two others: weeks without a purchase on a card in regular use, and no point where what was bought adds up to the bill */
        if (b.ok && (hole(use, D) || (use.length === 1 && gone(use[0], D)))) { let s = 0; b.ok = l.some((x) => { s += val(x); return near(s, amt); }); }
        /* the first bill after the records begin paid for a time before them */
        /* or it paid what the card owed before its first line */
        const debtOf = use.filter((c) => c.carry > 0.005 && early(c, D)); let short = b.ok ? 0 : amt - sum; if (short > 0 && own && debtOf.length && debtOf.reduce((s, c) => s + c.carry, 0) >= short - amt * (1 - ENOUGH)) { b.ok = true; for (const c of debtOf) { const g = Math.min(c.carry, short); c.carry -= g; short -= g; } }
        const begin = !b.ok && first && M.days(start, first) <= Math.max(8, ...use.map((c) => quiet(c, D))) && M.days(first, D) <= 50 && !(use.length === 1 && gone(use[0], D)); let need = b.ok ? amt : Infinity;
        for (const x of l) { if (need <= 0.005 || (!b.ok && x.date > late)) break; const g = Math.min(need, val(x)), f = val(x) / x.f; x.f = Math.max(0, x.f - g / f); need -= g; }
        if (begin) b.ok = true;
      }
      for (const c of b.cards) c.billed = D;
    }
    /* the longest a card was ever without a purchase before a day, less one time that stands out */
    function quiet(c, D) { const g = []; for (let i = 1; i < c.rows.length; i++) if (c.rows[i].date <= D || i < 12) g.push(M.days(c.rows[i - 1].date, c.rows[i].date)); g.sort((x, y) => y - x); return Math.max(g[1] || 0, 3); }
    /* times without a purchase, much longer than this card ever has, since the last bill that is certain (or since the records begin): the days before and after. The time from its last purchase to 10 days before the bill is one too (last: true) */
    function gaps(c, D) { const end = (c.runs || []).map((r) => r[1]).filter((d) => d < D).sort().pop() || '', max = Math.max(10, quiet(c, D) * 1.5), o = [], l = c.rows.filter((x) => x.date <= D); for (let i = 1; i <= l.length; i++) { const z = l[i] ? l[i].date : back(D, 10); if (l[i - 1].date >= end && z >= back(D, 80) && M.days(l[i - 1].date, z) > max) o.push({ from: l[i - 1].date, to: z, last: !l[i] }); } return o; }
    function gone(c, D) { return gaps(c, D).some((g) => !g.last); }
    function hole(use, D) {
      const from = back(D, 130), l = order(use.flatMap((c) => { const o = []; for (let k = c.buys.length - 1; k >= 0; k--) { const x = c.buys[k]; if (x.date > D) continue; if (x.date < from) break; o.push(x); } return o; }));
      for (let i = 1; i < l.length; i++) if (M.days(l[i - 1].date, l[i].date) >= 27 && M.days(l[i].date, D) <= 45) { const b4 = l.filter((x) => x.date <= l[i - 1].date && M.days(x.date, l[i - 1].date) <= 30).length, aft = l.filter((x) => x.date >= l[i].date).length; if (b4 >= 4 && aft >= 3) return true; }
      return false;
    }

    /* its months: a bill pays for purchases made between about 55 and 10 days before it. Less the months whose purchases are all in other bills. Months before the first record are nobody's total */
    const out = [], begin = start.slice(0, 7), MN = window.MNH, whole = (c, m) => { const l = order([...(c.runs || [])].map((r) => ({ date: r[0], end: r[1] }))); let a = '', z = ''; for (const r of l) { if (!a || M.days(z, r.date) > 12) a = r.date; if (!z || r.end > z) z = r.end; if (a <= m + '-05' && z >= m + '-25') return true; } return false; };
    const span = (a, z) => { const o = []; for (let m = a; m <= z; m = MN.shift(m, 1)) o.push(m); return o; }, over = (m, a, z) => { const s = m + '-01', e = back(MN.shift(m, 1) + '-01', 1); return M.days(a > s ? a : s, z < e ? z : e) + 1; }, shut = left.filter((b) => !b.ok), many = new Map();
    for (const b of shut) {
      const wide = span(back(b.date, 55).slice(0, 7), back(b.date, 10).slice(0, 7)).filter((x) => x >= begin), all = wide.filter((x) => over(x, back(b.date, 55), back(b.date, 10)) > 6 || wide.length === 1), still = b.cards.length === 1 ? quiet(b.cards[0], b.date) + 2 : 0, holes = b.cards.length === 1 ? gaps(b.cards[0], b.date) : [], inGap = all.filter((x) => holes.some((g) => over(x, g.from, g.to) > still)), rest = inGap.length ? inGap : b.said || b.cards.length === 1 ? all.filter((x) => !b.cards.length || !b.cards.every((c) => whole(c, x))) : all, months = rest.length ? rest : all.length ? all : [b.date.slice(0, 7)];
      const k = b.cards.some((c) => c.rows.some((x) => x.date > back(b.date, 30))) ? '' : b.cards.map((c) => c.key).join('|') || C.payee(b.what); if (k) (many.get(k) || many.set(k, []).get(k)).push(b);
      out.push({ id: b.id, tab: b.tab, row: b.row, date: b.date, amount: b.amount, currency: b.currency, what: b.what, card: b.said && b.cards.length === 1 && /^\d{4}$/.test(b.cards[0].key) ? b.cards[0].key : '', months });
    }
    /* a card nobody added, with a name of its own or a bill every month, or one whose purchases stop before its last bill: this month has purchases of it too */
    const now = MN.thisMonth(); for (const l of many.values()) { const b = l[l.length - 1], o = out.find((x) => x.id === b.id); if ((b.said || named(b.t) || (l.length > 1 && M.days(l[l.length - 2].date, b.date) <= NEAR)) && M.days(b.date, $today()) <= 45) for (const m of span(b.date.slice(0, 7), now)) if (!o.months.includes(m)) o.months.push(m); }
    return { alike, fit: left.filter((b) => b.exact).length, open: out, all: left, ends, cards: known, debts: owed.map((d) => d.cards.map((x) => A.card(x))) };
  }

  /* bills without their purchases: [{ id, tab, row, date, amount, currency, what, card, months }] */
  const all = () => {
    const l = TABS.map((id) => { if (/^b_/.test(id) && !book()) return NONE; const d = dash.data(id); return d.status === 'ok' ? d.data : /^b_/.test(id) ? NONE : null; }); if (!l[0] || !l[1]) return EMPTY;
    const how = [window.ARNAK_ME.book ? 1 : 0, read().decimal, read().order, window.ArnakText.currency].join(); if (last && last.how === how && last.l.every((x, i) => x === l[i])) return last.r;
    last = { l, how, r: work(...l) }; return last.r;
  };
  window.mnBillsOpen = () => all().open;
  /* are the purchases of this card's account before and after a time without any all in bills that add up to the cent? Then nothing is missing between them: a statement left out has a bill of its own */
  window.mnCardWhole = (id, from, to) => { const c = all().cards.find((x) => x.ids.includes(id)), r = (c && c.runs) || []; return r.some((x) => x[0] <= from && x[1] >= back(from, 5)) && r.some((x) => x[1] >= to); };
  /* a day that is only the one the card was charged on, with an instalment or a fee: the bank paid it then or within 3 days, and nothing was bought in the days before; the same a month earlier. The statement's purchases end before it. → their last day, or '' */
  window.mnCardClosed = (id, day) => { const k = all(), c = k.cards.find((x) => x.ids.includes(id)), b = c && k.all.find((x) => x.exact && x.last === day && x.run && x.run[1] < day && x.cards.includes(c)); if (b) return ((b.runOf && b.runOf.get(c)) || b.run)[1]; const before = c && c.rows.filter((x) => x.date < day).map((x) => x.date).pop(); const last = (d) => c.rows.some((x) => x.date === d) && !c.rows.some((x) => x.date < d && M.days(x.date, d) < 5) && k.all.some((x) => x.date >= d && M.days(d, x.date) <= 3 && x.cards.includes(c)), month = back(day.slice(0, 8) + '01', 1).slice(0, 7) + day.slice(7);
    return before && last(day) && last(month) ? before : ''; };
  /* did a line of the bank pay this card of the Debts tab: true, false, or 'maybe' when the line doesn't say which card */
  window.mnBillFor = (move, d) => {
    if (!d.card) return false; const k = all(), b = k.all.find((x) => x.id === (move.book ? 'a' + (move.row - 1e6) : 'b' + move.row)); if (!b) return false; if (b.debt) return b.debt.id === d.id; const n = numbered(b.what); if (n && d.cards.length && k.debts.some((l) => l.includes(n))) return d.cards.some((x) => A.card(x) === n);          // the line has the number of a card in the Debts tab
    const mine = brands(low(d.name)); if (!b.said || !d.cards.length) return other(mine, b.brands) || (b.said && b.cards.length && !meets(firm(mine), firm(b.brands)) && !b.cards.some((c) => c.words.some((w) => has(low(d.name), w)))) ? false : 'maybe';
    const hit = b.cards.filter((c) => d.cards.some((x) => A.card(x) === c.key)); return !hit.length ? false : hit.length === b.cards.length ? true : 'maybe';
  };
  /* a card with a balance of its own (an account of the book): what the bank paid since its last movement. → { sum: to take off the debt, unsure: a bill that may have been this card's, or more than it owed } */
  window.mnCardPaid = (a, accounts = []) => {
    const none = { sum: 0, unsure: false }; if (!(a.moved || (a.detail === 'value' && a.at)) || a.unknown || a.value == null || !C.isCard(a)) return none; const k = all(), c = k.cards.find((x) => x.ids.includes(a.id)); if (!c) return none;
    const debt = Math.max(0, -a.value), some = k.cards.filter((x) => x.ids.length); let sum = 0, unsure = false;
    /* the balance the card's company printed last already knows of every payment before its day. After it: a payment that the card's own lines don't show is taken off */
    const at = a.printed || a.moved || a.at, moved = a.moved || a.at, sum2 = (l, f) => Math.round(l.reduce((s, x) => s + f(x), 0) * 100) / 100;
    /* bills of the day of that balance that are together what it says, to the cent: paid after it */
    const only = (b) => { const l = b.said ? b.cards : some.filter((x) => !other(x.brands, b.brands)); return l.length === 1 && l[0] === c; }, today = debt > 0 && !c.paid.length ? k.all.filter((b) => b.date === at && b.v != null && only(b)) : [], split = today.length > 1 && Math.abs(sum2(today, (b) => b.v) - debt) < 0.01;
    /* one line of the bank for several cards of a company: what their statements say is owed, together, to the cent */
    const shared = (b, l) => { if (l.length < 2 || b.v == null) return false; const o = l.map((x) => accounts.filter((y) => x.ids.includes(y.id))); return o.every((y) => y.length === 1 && y[0].value != null && (y[0].printed || '9') <= b.date) && !l.some((x) => x.paid.length) && Math.abs(sum2(o, (y) => Math.max(0, -y[0].value)) - b.v) < 0.01; };
    for (const b of k.all) {
      if (b.date <= back(at, 4) || c.paid.some((p) => p.currency === b.currency && Math.abs(p.amount - b.amount) < 0.006 && Math.abs(M.days(b.date, p.date)) <= 7)) continue;
      const fits = b.said ? b.cards : some.filter((x) => !other(x.brands, b.brands)); if (!fits.includes(c)) continue; if (b.date >= at && shared(b, fits.filter((x) => accounts.some((y) => x.ids.includes(y.id) && y.value < 0)))) { sum += debt; continue; } if (split && today.includes(b)) { sum += b.v; continue; }
      if (b.date === at && a.implied && !(b.exact && b.last === at) && b.v != null && Math.abs(b.v - a.implied.owed) < 0.01 && !(Math.abs(b.v - debt) < 0.01)) continue;          // it paid the statement before: this balance is without it already
      const whole = b.v != null && Math.abs(b.v - debt) < 0.01;
      /* paid on the very day of that balance, and the balance is what it paid to the cent, its last purchase with it: the balance is from before the payment */
      if (b.date <= at && whole && b.exact && b.lines > 1 && b.last === at && fits.length === 1 && !c.paid.length) { sum += b.v; continue; }
      if (b.date <= at) { if (c.paid.length || whole || (b.date === at && b.v != null && b.v <= debt + 0.01) || (b.date === at && fits.length > 1)) unsure = true; continue; }          // in the days of the last balance: it may hold the payment or not
      if (fits.length === 1 && b.v != null && (b.said || whole) && (b.date > moved || !c.paid.length)) sum += b.v; else unsure = true;
    }
    /* a newer statement without a balance that has purchases from before the last one: whether that balance has them isn't known */
    const files = new Map(); for (const x of c.rows) if (x.from && !c.told.has(x.from) && x.date <= $today()) { const f = files.get(x.from) || files.set(x.from, {}).get(x.from); if (x.date < at) f.old = true; if (x.date > at) f.late = true; } for (const f of files.values()) if (f.old && f.late) unsure = true;
    /* the card's statements say that a bill was paid, and the bank's own records end before that: its balance still has the money */
    const mine = k.all.filter((b) => b.cards.includes(c)), from = mine.length ? mine[mine.length - 1].where : null, reach = k.ends ? (from != null && k.ends.has(from) ? k.ends.get(from) : [...k.ends.values()].sort()[0]) || '' : '', of = mine.filter((b) => b.date <= reach), I = a.implied;          // the account that paid this card before, or else the one that is furthest behind
    /* the bill of that statement: its amount, alone or together with what the statements of the other cards in that line said */
    const its = (b) => b.date >= back(I.from, 5) && (b.v == null || Math.abs(b.v - I.owed) < 0.01 || (b.cards.length > 1 && Math.abs(sum2(accounts.filter((y) => y.implied && b.cards.some((x) => x.ids.includes(y.id)) && Math.abs(M.days(y.implied.from, I.from)) <= 7), (y) => y.implied.owed) - b.v) < 0.01));
    if (reach && ((I && I.to > reach && !of.some(its)) || c.paid.some((p) => p.date > reach && !of.some((b) => Math.abs(M.days(b.date, p.date)) <= 7 && Math.abs(b.amount - p.amount) < 0.006)))) unsure = true;
    return { sum: Math.min(sum, debt), unsure: unsure || sum > debt + 0.01 };
  };
  /* the same, a line for each month it leaves partial, in the shape of mnCashLost. id: one bill in two months is one bill. The day is the 1st, so that a comparison of the first days of a month knows of it too */
  window.mnBillsLost = () => window.mnBillsOpen().flatMap((b) => b.months.map((m) => ({ kind: 'spending', why: 'bill', id: b.id, date: m + '-01', amount: 1, category: '', card: b.card, was: -b.amount, currency: b.currency, what: b.what })));
  window.mnBillIssues = () => { const l = window.mnBillsOpen(); return ['Activity', 'Bank'].flatMap((tab) => { const mine = l.filter((b) => b.tab === tab); return mine.length ? [{ why: 'card_bill', text: 'data.card_bill', rows: mine.map((b) => b.row), n: mine.length, tab2: tab }] : []; }); };
})();

;
/* Arnak · import, step 4: the Sheet's side. The only file of the import that reads or writes.
   · Rows are only added, never changed or deleted. Undo writes 'cancelled' in Status, and the book stops counting them.
   · First one line in Imports (what is about to be written), then the rows, a few hundred at a time. So a stop in the middle can always be seen and finished: what is written is counted in the Sheet itself.
   · Before writing, the Sheet is read again: another device may have added something. Afterwards it is read once more, and every row must be there with its own values. */
(function () {
  'use strict';
  const F = window.ArnakImportFile, D = window.ArnakImportFormats, P = window.ArnakImportPlan, C = window.ArnakImportCash, B = window.ArnakRecords, A = window.ArnakData, ST = window.ArnakState, SIZE = 500;
  const S = { step: 'home', name: '', file: null, map: null, decide: {}, plan: null, tabs: null, id: '', done: 0, total: 0, error: null, moved: false, keep: true, saved: null, last: '', sheets: [], purpose: '', prefer: null }, subs = [], tell = () => subs.forEach((f) => f());
  const read = () => ({ decimal: window.ArnakText.read.decimal, order: window.ArnakText.read.order }), low = (v) => String(v == null ? '' : v).replace(/\s+/g, ' ').trim().toLowerCase(), wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const problem = (id, x) => Object.assign(new Error(id), { problem: { id, ...x } }), letter = (i) => (i > 25 ? String.fromCharCode(64 + Math.floor(i / 26)) : '') + String.fromCharCode(65 + (i % 26));
  const formats = () => ST.get('importFormats', []);

  /* a tab the Sheet doesn't have is null */
  const tab = async (t) => { try { return await A.read(t + '!A:Z'); } catch (e) { if (e.code === 'no_tab') return null; throw e; } };
  const CASHTABS = ['Debts', 'Transactions', 'Bank', 'Income'];          // for a bank or card file: what the owner has recorded of it already
  const tabs = async () => { const names = [...Object.keys(P.TABS), 'Investments', ...(S.map && S.map.kind === 'cash' ? CASHTABS : [])], l = await Promise.all(names.map(tab)); const t = Object.fromEntries(names.map((n, i) => [n, l[i]])); if (t.Accounts) t.Accounts = B.awake(t.Accounts, t.Activity, t.Positions); return t; };
  /* the accounts the owner already has in the Investments tab. ledger: one more, that the Ledger follows */
  const existing = (t) => { const l = window.ArnakAccounts.describe(window.mnInvestments(t.Investments || []), window.ARNAK_ME), out = []; for (const r of l) if (r.kind !== 'main' && !out.some((e) => B.key(e.name) === B.key(r.account))) out.push({ name: String(r.account).trim(), group: { bank: 'bank', pension: 'retirement' }[r.kind] || 'investments' }); return { existing: out, ledger: l.some((r) => r.kind === 'main') }; };
  const orders = (map) => { map.name = map.name || ''; return map; };

  /* ---------- the file ---------- */
  async function open(got, name) {
    Object.assign(S, { error: null, held: null, moved: false, decide: {}, plan: null, file: null, map: null, name: name || '', id: 'imp-' + window.$today().replace(/-/g, '') + '-' + Math.random().toString(36).slice(2, 7) });
    if (got.error) { S.error = { id: got.error }; S.step = 'home'; tell(); return; } S.step = 'reading'; tell();
    S.file = F.parse(got.text); if (S.file.width < 2) { S.error = { id: 'table' }; S.step = 'home'; S.file = null; tell(); return; } S.map = orders(D.detect(S.file, { saved: formats(), prefer: S.prefer, want: { bank: 'cash', investments: 'activity', retirement: 'activity' }[S.purpose] }));
    /* a file that is something else stops here, before the Sheet is even read. Only one that could be a statement offers to name its columns */
    if (S.purpose !== 'custom') { const is = D.statement(S.file, S.map); if (is !== 'yes') { Object.assign(S, { error: { id: 'unknown' }, step: 'home', file: null, map: null, held: is ? [got, name] : null }); tell(); return; } }
    try { S.tabs = await tabs(); } catch (e) { S.error = { id: 'read' }; S.step = 'home'; S.file = S.map = null; tell(); return; }
    const cash = S.map.kind === 'cash'; const own = B.accounts(S.tabs.Accounts || [], read()).rows.filter((a) => a.open && a.detail === (S.map.kind === 'positions' ? 'positions' : 'movements') && (a.group === 'bank') === cash); if (!own.some((a) => a.id === S.map.account)) { const g = own.filter((a) => a.group === S.purpose), e = existing(S.tabs), wait = P.waiting(B.accounts(S.tabs.Accounts || [], read()).rows, e.existing), more = cash ? own.length || wait.some((x) => x.group === 'bank') : e.ledger || wait.length; S.map.account = more ? '' : own.length === 1 ? own[0].id : g.length === 1 ? g[0].id : own.length ? '' : '+'; S.fresh = !more && !own.length; } else S.fresh = false;
    S.map.fresh[''] = { name: '', currency: '', group: cash ? 'bank' : S.purpose === 'retirement' ? 'retirement' : 'investments', method: 'average' }; S.step = 'review'; again();
  }
  const byHand = () => { if (S.held) { S.purpose = 'custom'; return open(...S.held); } };
  /* an Excel file with several tables: the owner says which one. S.sheets: [{ name, rows, text }] */
  const sheet = (i) => { const s = S.sheets[i]; if (S.step === 'sheets' && s) return open({ text: s.text }, S.name + ' · ' + s.name); };
  const bytes = async (file) => { let b; try { b = new Uint8Array(await file.arrayBuffer()); } catch (e) { S.error = { id: 'open' }; tell(); return; } const X = window.ArnakImportExcel;
    if (X.is(b)) { Object.assign(S, { error: null, step: 'reading' }); tell(); const got = await X.read(b); if (got.sheets && got.sheets.length > 1) { Object.assign(S, { step: 'sheets', sheets: got.sheets, name: file.name, file: null, map: null, plan: null }); tell(); return; } await open(got.error ? got : got.sheets[0], file.name); return; }
    await open(F.decode(b, { hebrew: window.ArnakText.country === 'IL' }), file.name); };
  const paste = (text) => open(F.check(text), '');
  /* a card's bill in the owner's own words, or in Hebrew ones: the rule of the Bank tab */
  const bill = (w) => { const own = window.ARNAK_ME.cardBills; return (own ? new RegExp(own.source, own.flags.replace(/[gy]/g, '')).test(w) : false) || (/[א-ת]/.test(w) && window.ArnakAccounts.cardBill(w, window.ARNAK_ME)); };
  const make = (t) => P.make({ file: S.file, map: S.map, tabs: t, read: read(), today: window.$today(), id: S.id, decide: S.decide, base: window.ArnakText.currency, bill, ...existing(t) });
  /* what the file itself shows about a new account is filled in, so that nobody has to type it: bank or card, a name, the currency. What the owner wrote stays. What the file doesn't settle stays empty and is asked; the review shows all of it before anything is added */
  function fill() {
    const m = S.map, t = S.tabs; if (!m || !t || !m.kind) return; const M = window.ArnakMoney, cash = m.kind === 'cash', lines = D.linesOf(S.file, m).slice(m.head + 1).filter((l) => !l.broken && !l.other), at = (f) => D.at(m, f), labels = [...new Set(lines.map((l) => at('account').map((i) => l.cells[i]).find(Boolean)).filter(Boolean))], several = labels.length > 1;
    const accs = B.accounts(t.Accounts || [], read()).rows.filter((a) => a.open), names = new Set([...accs.map((a) => a.name), ...existing(t).existing.map((e) => e.name)].map(B.key));
    if (several && S.fresh) for (const k of labels) if (!m.accounts[k] && !m.accounts[D.code(k)]) m.accounts[k] = '+';          // S.fresh: the Sheet has no account of this kind to choose from
    for (const k of several ? labels : ['']) {
      const to = several ? m.accounts[k] || m.accounts[D.code(k)] || '' : m.account; if (to !== '+' && !to.startsWith('tab:')) continue; const f = (m.fresh[k] ??= { name: '', currency: '', group: cash ? 'bank' : S.purpose === 'retirement' ? 'retirement' : 'investments', method: 'average' }); if (f.filled === m.kind) continue; const mine = several ? lines.filter((l) => at('account').some((i) => l.cells[i] === k)) : lines; f.filled = m.kind;
      if (cash && !f.type) f.type = C.which(m, mine, S.name.replace(/ · [^·]*$/, '') + ' ' + k);
      const said = [...new Set([...D.cellsOf([...Array(m.head + 1).fill({ cells: [], other: true }), ...mine], m, ['currency', 'amount', 'in', 'out', 'balance', 'value', 'cost']), ...['amount', 'in', 'out', 'balance', 'value'].flatMap((x) => m.columns[x] || [])].flatMap((c) => M.written(c)).map((c) => M.code(c)))]; if (said.length === 1 && M.isCode(said[0])) f.currency = said[0]; else { f.currency ||= window.ArnakText.currency; f.assumed = !said.length; }
      if (!f.name || f.name === k) f.name = '';
    }
    /* the name last: it waits for bank or card. Two accounts never get the same one */
    for (const k of several ? labels : ['']) { const f = m.fresh[k]; if (!f || f.name || (several ? m.accounts[k] : m.account) !== '+' || (cash && !f.type)) continue; const no = (/(\d{4})\D*$/.exec(k) || [])[1] || '', word = $t(cash ? (f.type === 'card' ? 'import.creditCard' : 'import.bankAccount') : f.group === 'retirement' ? 'import.retireAccount' : 'import.investAccount'), base = /\p{L}{3}/u.test(k) ? k : !cash && m.name ? m.name : word + (no ? ' ' + no : ''); let n = base, i = 2; while (names.has(B.key(n))) n = base + ' ' + i++; names.add(B.key(n)); f.name = n; }
  }
  const again = () => { fill(); S.plan = make(S.tabs); tell(); };
  /* the columns changed: what the file shows is worked out again */
  const remap = () => { S.map.order = S.map.decimal = S.map.amountIs = ''; D.look(D.linesOf(S.file, S.map), S.map); delete S.map.mixed; if (S.map.kind === 'cash' && !S.tabs.Transactions && !('Transactions' in S.tabs)) { S.step = 'reading'; tell(); tabs().then((t) => { S.tabs = t; S.step = 'review'; again(); }, () => { S.error = { id: 'read' }; S.step = 'home'; tell(); }); } else again(); };

  /* ---------- adding rows ---------- */
  const where = (head, name) => B.column(head, name), kindTab = (k) => (k === 'positions' ? 'Positions' : 'Activity');
  /* a tab ready for new rows: the headings are there, and no empty row that would make Google put them in the middle */
  async function ready(t, rows, must) {
    if (!rows || !rows.length || !rows[0].some((c) => low(c))) throw problem('tab', { tab: t }); if (!low(rows[0][0])) throw problem('heading', { tab: t }); let end = rows.length; while (end > 1 && !rows[end - 1].some((c) => low(c))) end--; const gap = rows.slice(1, end).findIndex((r) => !r.some((c) => low(c))); if (gap >= 0) throw problem('gap', { tab: t, row: gap + 2 }); if (end < rows.length) throw problem('gap', { tab: t, row: end + 1 });
    const gone = must.filter((n) => where(rows[0], n) < 0); if (gone.length) { const at = rows.reduce((m, r) => Math.max(m, r.length), 0); if (at + gone.length > 26) throw problem('heading', { tab: t }); await A.write(`${t}!${letter(at)}1:${letter(at + gone.length - 1)}1`, [gone]); rows[0] = [...rows[0], ...Array(at - rows[0].length).fill(''), ...gone]; }
    return rows[0];
  }
  const fit = (head, t, r) => { const out = Array(head.length).fill(''); P.heads(t, S.map.kind).forEach((n, i) => { const k = where(head, n); if (k >= 0) out[k] = r[i] ?? ''; }); return out; };
  /* list of [key, row]. here(): the keys the Sheet has now. An answer that was lost doesn't mean the rows were: they are looked for before anything is sent again */
  async function add(t, head, list, here, step) {
    for (let i = 0; i < list.length; i += SIZE) {
      let part = list.slice(i, i + SIZE); for (let tries = 0; part.length; tries++) { try { await A.append(t + '!A:' + letter(head.length - 1), part.map(([, r]) => fit(head, t, r))); break; } catch (e) { if (tries >= 2 || e.lost || e.message === 'unavailable') throw e; await wait(window.ArnakImport.pause * (tries + 1)); const k = await here(); part = part.filter(([q]) => !k.has(q)); } }
      if (step) step(Math.min(i + SIZE, list.length));
    }
  }
  /* A Date column in number or text format shows 46379 instead of the day. The rows did arrive, so they must not be sent again: the owner formats the column, and Continue goes on */
  const daysShown = (t, rows, id) => { const [row0, ...l] = rows || [[]], d = where(row0, 'Date'), m = where(row0, 'Import'), n = l.map((r, i) => (m >= 0 && low(r[m]) === low(id) && /^\d{5}(\.\d+)?$/.test(low(r[d])) ? i + 2 : 0)).filter(Boolean); if (n.length) throw problem('dates', { tab: t, n: n.length, rows: n }); };
  const column = (rows, head, n) => { const i = where(head, n); return new Set(rows.slice(1).map((r) => low(r[i]))); };
  const keyOf = (k, r) => low(k === 'positions' ? [r.account, r.date, r.symbol, r.currency, r.part || 1].join('|') : r.account + '|' + r.print);
  const written = (k, rows, id) => { const accs = B.accounts(S.tabs.Accounts || [], read()).rows, o = { ...read(), all: true }, got = k === 'positions' ? B.positions(rows, accs, o) : B.activity(rows, accs, o); const n = {}, mine = got.rows.filter((r) => r.import === id); if (k === 'positions') for (const r of mine) { const q = [r.account, r.date, r.symbol, r.currency].join('|'); r.part = n[q] = (n[q] || 0) + 1; } return new Map(mine.map((r) => [keyOf(k, r), r])); };
  const cents = (a, b) => (a == null || a === 0 ? 0 : a) === (b == null || b === 0 ? 0 : b) || Math.abs((a || 0) - (b || 0)) < 0.006, equal = (k, a, b) => a.date === b.date && a.symbol === b.symbol && a.currency === b.currency && Math.abs((a.quantity || 0) - (b.quantity || 0)) < 1e-4 && (k === 'positions' ? cents(a.value, b.value) && cents(a.cost, b.cost) : a.type === b.type && cents(a.amount, b.amount) && cents(a.fee, b.fee) && (a.balance ?? null) === null === ((b.balance ?? null) === null) && cents(a.balance, b.balance));

  async function commit() {
    if (S.step === 'writing' || !S.plan || S.plan.ask.length || !S.plan.add.length) return; const was = S.plan; Object.assign(S, { step: 'writing', error: null, done: 0, total: was.add.length }); tell();
    try {
      const t = await tabs(), old = history(t).find((h) => h.state === 'part' && h.signature === S.file.signature && h.account === was.accounts.map((a) => a.id).join(', ')); if (old) S.id = old.id;          // the same file stopped halfway: finish that import instead of beginning another
      S.tabs = t; const p = make(t), k = p.kind, T = kindTab(k); daysShown(T, t[T], S.id); const sig = (q) => [q.add.map((r) => r.line), q.ask.map((a) => a.id), (q.write.Accounts || []).map((r) => r[1])].map((l) => l.join()).join('|'); S.plan = p; if (sig(p) !== sig(was)) { S.step = 'review'; S.moved = true; tell(); return; }
      const heads = {}; for (const n of ['Imports', 'Accounts', T]) heads[n] = await ready(n, t[n], P.heads(n, k).filter((c) => !/^(Tax|Link|Institution|Value|As of)$/.test(c) || (n === 'Activity' && c === 'Tax'))); const seen = async (n, c) => column((await tab(n)) || [[]], heads[n], c), have = old ? old.live + old.cancelled : 0, lines = [['bad', p.bad], ['differs', p.differs], ['skipped', p.skipped]].filter(([, l]) => l.length).map(([w, l]) => w + ' ' + l.map((r) => r.line).join(' ')).join(' · ');
      if (old) { if (old.rows !== have + p.add.length) await A.write('Imports!' + letter(where(heads.Imports, 'Rows')) + old.row, [[have + p.add.length]]); }
      else await add('Imports', heads.Imports, [[low(S.id), ["'" + S.id, window.$today(), "'" + (S.name || '—'), k, "'" + p.accounts.map((a) => a.id).join(', '), p.add.length, p.from, p.to, p.bad.length + p.differs.length, "'" + lines.slice(0, 4000), "'" + S.file.signature]]], () => seen('Imports', 'Import'));
      const clean = (r) => low(String(r[0]).replace(/^'/, '')); if (p.write.Accounts.length) await add('Accounts', heads.Accounts, p.write.Accounts.map((r) => [clean(r), r]), () => seen('Accounts', 'Account ID'));
      for (const a of p.accounts) if (a.fresh) { if (p.labels.length) { for (const k of p.labels) if (p.target(k) === a.id) S.map.accounts[k] = a.id; } else S.map.account = a.id; }      // from here on it is an account like any other, also when the rest stops
      if (p.write.Securities.length && t.Securities && t.Securities.length) { const h = await ready('Securities', t.Securities, ['Symbol', 'Name', 'Currency', ...['Ticker', 'Exchange', 'ISIN'].filter((c) => (c !== 'Ticker' || t.Securities[0].some((x) => low(x) === 'symbol')) && p.write.Securities.some((r) => r[P.TABS.Securities.indexOf(c)]))]); await add('Securities', h, p.write.Securities.map((r) => [clean(r), r]), async () => column((await tab('Securities')) || [[]], h, 'Symbol')); }
      S.tabs.Accounts = await tab('Accounts'); const now = async () => new Set(written(k, await tab(T), S.id).keys()); await add(T, heads[T], p.add.map((r, i) => [keyOf(k, r), p.write[T][i]]), now, (n) => { S.done = n; tell(); });
      const rows = await tab(T); daysShown(T, rows, S.id); const got = written(k, rows, S.id), lost = p.add.filter((r) => !got.has(keyOf(k, r))), wrong = p.add.filter((r) => got.has(keyOf(k, r)) && !equal(k, r, got.get(keyOf(k, r)))); if (lost.length) throw problem('lost', { n: lost.length }); if (wrong.length) throw problem('changed', { tab: T, n: wrong.length, rows: wrong.map((r) => got.get(keyOf(k, r)).row) });
      if (S.keep) remember(p); S.last = S.id; S.step = 'done';
    } catch (e) { console.warn('[arnak] import', e); S.step = 'stopped'; S.error = e.problem || { id: e.code === 'permission' || e.code === 'expired' || e.code === 'not_connected' ? 'permission' : 'write' }; if (!e.problem) try { S.tabs = await tabs(); const h = history(S.tabs).find((x) => x.id === S.id); S.done = h ? h.live : 0; S.total = h ? h.rows : S.total; } catch (x) { S.done = null; } }
    refresh(); tell();
  }
  const refresh = () => ['b_accounts', 'b_activity', 'b_positions', 'b_securities', 'b_imports', 'investments'].forEach((x) => A.refresh(x));
  /* after a stop: what is written stays and is recognized, the rest follows under the same number */
  const resume = async () => { if (S.step !== 'stopped') return; S.step = 'reading'; S.error = null; tell(); try { S.tabs = await tabs(); } catch (e) { S.step = 'stopped'; S.error = { id: 'read' }; tell(); return; } S.plan = make(S.tabs); S.step = 'review'; if (!S.plan.add.length) { S.step = history(S.tabs).some((h) => h.id === S.id && h.state === 'done') ? 'done' : 'review'; S.last = S.id; refresh(); tell(); return; } await commit(); };
  function remember(p) { const m = S.map, name = m.name || (p.accounts[0] && (p.accounts[0].institution || p.accounts[0].name)) || S.name, f = D.remember(m, name); if (m.account === '+' && p.accounts.length === 1) f.account = p.accounts[0].id; f.added = m.format || ''; f.used = window.$today(); ST.set('importFormats', [f, ...formats().filter((x) => x.header.join('\n') !== f.header.join('\n') || (x.account || '') !== (f.account || ''))].slice(0, 30)); S.saved = name; }
  /* what this import does to the net worth. Worked out once for each plan */
  let seen = null; const impact = () => { const p = S.plan; if (!p || p.ask.length || !p.add.length) return null; if (!seen || seen[0] !== p || !seen[1]) { let v = null; try { v = window.mnBookImpact(p, S.tabs); } catch (e) { console.warn('[arnak] impact', e); } seen = [p, v]; } return seen[1]; };
  const forget = (i) => ST.set('importFormats', formats().filter((x, k) => k !== i));

  /* ---------- earlier imports, worked out from the rows themselves ---------- */
  const history = (t) => P.history(t, read());
  async function undo(id) {
    const t = await tabs(), h = history(t).find((x) => x.id === id); if (!h) throw problem('gone', {}); const T = kindTab(h.kind), rows = t[T] || [[]], imp = where(rows[0], 'Import'), st = where(rows[0], 'Status'); if (imp < 0 || st < 0) throw problem('heading', { tab: T });
    const hit = rows.map((r, i) => (i && String(r[imp] || '').trim() === id && !/^cancell?ed$/.test(low(r[st])) ? i + 1 : 0)).filter(Boolean); for (let i = 0; i < hit.length;) { let j = i; while (j + 1 < hit.length && hit[j + 1] === hit[j] + 1) j++; await A.write(T + '!' + letter(st) + hit[i] + ':' + letter(st) + hit[j], hit.slice(i, j + 1).map(() => ['cancelled'])); i = j + 1; }
    /* an account that this import opened, or that had its rows and was opened by one undone earlier, and that holds nothing else, is closed: Undone, so that it opens by itself when the corrected statement comes (core/records.js). One of an import that never arrived is left alone */
    const a = t.Accounts || [[]], note = where(a[0], 'Note'), aid = where(a[0], 'Account ID'), as = where(a[0], 'Status'), own = where(a[0], 'Value'), now = await tab(T), past = history({ ...t, [T]: now }); if (past.find((x) => x.id === id).live) throw problem('undo', {});
    if (note >= 0 && as >= 0) { const other = { ...t, [T]: now }, live = new Set(['Activity', 'Positions'].flatMap((n) => { const r = other[n] || [[]], ac = where(r[0], 'Account'), s = where(r[0], 'Status'); return r.slice(1).filter((x) => !/^cancell?ed$/.test(low(x[s]))).map((x) => low(x[ac])); })); const gone = new Set(past.filter((x) => x.state === 'undone').map((x) => x.id)), col = where(rows[0], 'Account'), had = new Set(rows.slice(1).filter((r) => String(r[imp] || '').trim() === id).map((r) => low(r[col]))), mine = (r) => { const n = String(r[note] || '').trim(); return n === id || (gone.has(n) && had.has(low(r[aid]))); }; const lent = new Set(a.slice(1).filter((r) => low(r[as]) === 'closed').map((r) => (/^same as (.+)$/i.exec(String(r[note] ?? '').trim()) || [])[1]).filter(Boolean).map(low));          // its balance was typed for another row, which counts again
      for (let i = 1; i < a.length; i++) if (mine(a[i]) && !/^(closed|undone)$/.test(low(a[i][as])) && (!String(own < 0 ? '' : a[i][own] ?? '').trim() || lent.has(low(a[i][aid]))) && !live.has(low(a[i][aid]))) await A.write('Accounts!' + letter(as) + (i + 1), [['Undone']]); }
    if (S.last === id) S.last = ''; refresh();
  }
  const reset = () => { if (S.step === 'writing') return; Object.assign(S, { step: 'home', file: null, sheets: [], map: null, plan: null, error: null, saved: null, moved: false, prefer: null, detail: false }); tell(); };
  addEventListener('beforeunload', (e) => { if (S.step === 'writing') e.preventDefault(); });
  window.ArnakImport = { S, impact, existing: () => existing(S.tabs || {}), pause: 1500, add: D.add, open: bytes, sheet, byHand, paste, again, remap, commit, resume, undo, reset, forget, formats, history, onChange: (f) => subs.push(f), can: () => !!window.ARNAK_ME.book && A.can('append') };
})();

;
/* Arnak · does a price history belong to this security? The prices the owner paid are held against the closing prices around those days. Pure functions.
   A purchase happens during the day, so it may stand a little outside the closing prices: between the lowest and the highest close of the day before, that day and the day after, 5% wider on both sides.
   Nothing is corrected here. A history that doesn't fit is refused, with the likely reason; the owner decides what is true. */
(function (root) {
  'use strict';
  const days = (a, b) => (Date.parse(b) - Date.parse(a)) / 864e5, ROOM = 0.05, NEAR = 7, mid = (l) => { const s = [...l].sort((a, b) => a - b), n = s.length; return n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2; };
  /* the closes around a day: the last one before it, its own, the next one. None further than 7 days away */
  function around(series, day) { let i = series.findIndex(([d]) => d >= day); if (i < 0) i = series.length; const own = series[i] && series[i][0] === day; return [series[i - 1], own ? series[i] : null, series[i + (own ? 1 : 0)]].filter((p) => p && Math.abs(days(p[0], day)) <= NEAR).map((p) => p[1]); }
  function against(series, trades, factor) {
    const seen = [], off = [];
    for (const t of trades) { const c = around(series, t.date); if (!c.length) continue; const p = t.price / factor(t.date), lo = Math.min(...c), hi = Math.max(...c), fits = p >= lo * (1 - ROOM) && p <= hi * (1 + ROOM); seen.push(t); if (!fits) off.push({ ...(t.row ? { row: t.row } : {}), date: t.date, price: t.price, close: p > hi ? hi : lo, ratio: p / (p > hi ? hi : lo) }); }
    return { seen: seen.length, off };
  }
  const unit = (r) => Math.abs(r / 100 - 1) < 0.1 || Math.abs(r * 100 - 1) < 0.1;
  /* the number of new shares for each old one, when a ratio looks like a split: 2, 3, 10, 1.5, or one for several */
  const likeSplit = (r) => { const up = r >= 1 ? r : 1 / r, n = [1.5, 2, 3, 4, 5, 6, 7, 8, 10, 15, 20, 25, 30, 50].find((k) => Math.abs(up / k - 1) <= 0.07); return n ? (r >= 1 ? n : 1 / n) : null; };
  /* series: [[day, price]] in the security's own currency, sorted. trades: [{ date, price }]. splits: [[day, factor]] the owner's own movements show.
     → { fit, why, seen, off, k, series: 'rewritten' | 'as_traded' }
       fit: 'good' = most purchases agree (off names the others) · 'unknown' = no purchase to hold it against · 'bad' = it isn't used
       why: 'unit' = a hundred times too much or too little · 'split' = before some day the prices differ by a whole number (k), and no split is in the movements · 'other' = another security, or wrong prices */
  function check(series, trades, splits = []) {
    const T = trades.filter((t) => t.price > 0 && t.date), ways = [['rewritten', (d) => splits.reduce((f, [s, k]) => (d < s ? f * k : f), 1)], ...(splits.length ? [['as_traded', () => 1]] : [])].map(([name, f]) => weigh(series, T, { series: name, ...against(series, T, f) })), rank = (w) => (w.fit === 'good' ? 0 : w.fit === 'unknown' ? 1 : w.why === 'other' ? 3 : 2); return ways.reduce((a, b) => (rank(b) < rank(a) || (rank(b) === rank(a) && b.off.length < a.off.length) ? b : a));
  }
  function weigh(series, T, w) {
    if (!w.seen) return { ...w, fit: 'unknown', why: '', k: null }; const { off, seen } = w, r = off.length ? mid(off.map((o) => o.ratio)) : 1, same = off.filter((o) => Math.abs(o.ratio / r - 1) <= 0.07).length === off.length;
    if (off.length && same && unit(r)) return { ...w, fit: off.length === seen ? 'bad' : 'good', why: off.length === seen ? 'unit' : '', k: null };
    /* a split nobody wrote down: every purchase before some day is off by the same whole number, and none after it */
    const last = off.reduce((d, o) => (o.date > d ? o.date : d), ''), early = off.length && same && likeSplit(r), clean = early && !T.some((t) => t.date <= last && around(series, t.date).length && !off.some((o) => o.date === t.date && o.price === t.price)); if (clean) return { ...w, fit: 'bad', why: 'split', k: early };
    return { ...w, fit: off.length * 2 < seen ? 'good' : 'bad', why: off.length * 2 < seen ? '' : 'other', k: null };
  }
  /* does a history cover the days it is needed for? from: its first day, when it begins too late; to: its last day, when it ends too early; hole: the longest time without a price, when that is more than 7 days */
  function cover(series, from, to) {
    if (!series || !series.length) return { state: 'none', from: '', to: '', hole: null }; const a = series[0][0], b = series[series.length - 1][0]; let hole = null; for (let i = 1; i < series.length; i++) if (series[i][0] > from && series[i - 1][0] < to) { const n = days(series[i - 1][0], series[i][0]); if (n > NEAR && (!hole || n > hole.n)) hole = { from: series[i - 1][0], to: series[i][0], n }; }
    const late = days(from, a) > NEAR ? a : '', short = days(b, to) > NEAR ? b : ''; return { state: late || short || hole ? 'part' : 'all', from: late, to: short, hole };
  }
  const API = { check, cover, around };
  if (typeof module !== 'undefined' && module.exports) module.exports = API; else root.ArnakPriceCheck = API;
})(typeof window !== 'undefined' ? window : globalThis);

;
/* Arnak · where the price of a security comes from: Google Finance, or a price the owner types. Writes only to the security's own row in Securities, and only what the owner chose.
   A missing price stays missing. A price is shown with its name, currency and day before it is used, and one in another currency is refused. */
(function () {
  'use strict';
  const M = window.ArnakMoney, B = window.ArnakRecords, A = window.ArnakData, TAB = 'Securities', HEAD = ['Symbol', 'Name', 'Type', 'Currency', 'Google symbol', 'Price now', 'Price date', 'Typed price', 'Typed date'];
  const read = () => ({ decimal: window.ArnakText.read.decimal, order: window.ArnakText.read.order }), text = (v) => String(v == null ? '' : v).trim(), wait = (ms) => new Promise((r) => setTimeout(r, ms)), problem = (id, x) => Object.assign(new Error(id), { problem: { id, ...x } });
  const letter = (i) => String.fromCharCode(65 + i), data = (id) => { const d = dash.data(id); return d.status === 'ok' ? d.data : []; }, PROBE = /^\?\|/, FUNDS = { MUTF: 'USD', MUTF_CA: 'CAD', MUTF_IN: 'INR' };

  const row = (rows, symbol) => { const at = {}; for (const h of HEAD) at[h] = B.column(rows[0] || [], h); const i = rows.findIndex((r, n) => n && text(r[at.Symbol]).toUpperCase() === symbol); return { at, n: i + 1, get: (h) => (i < 0 || at[h] < 0 ? '' : text(rows[i][at[h]])) }; };
  const col = (rows, symbol, h) => { const s = B.column(rows[0] || [], 'Symbol'), i = B.column(rows[0] || [], h), r = rows.slice(1).find((x) => text(x[s]).toUpperCase() === symbol); return r && i >= 0 ? text(r[i]) : ''; };
  /* every security held now, those without a price first. own: a price the owner's Sheet works out in its own way; it is left alone */
  function list() {
    const k = data('book')[0], rows = data('b_securities'), out = new Map(); if (!k) return [];
    for (const a of k.accounts) for (const h of a.holdings) { const o = out.get(h.symbol) || { symbol: h.symbol, name: h.name, currency: h.currency, quantity: 0, price: h.price, from: h.priceFrom, at: h.priceAt, old: h.old }; o.quantity += h.quantity; out.set(h.symbol, o); }
    const last = {}, accs = B.accounts(data('b_accounts'), read()).rows, see = (r) => { if (r.symbol && r.price > 0 && !(last[r.symbol] && last[r.symbol].date > r.date)) last[r.symbol] = { price: r.price, currency: r.currency, date: r.date }; }; B.activity(data('b_activity'), accs, read()).rows.filter((r) => /^(buy|sell|reinvest)$/.test(r.type)).forEach(see); B.positions(data('b_positions'), accs, read()).rows.forEach(see);
    return [...out.values()].map((o) => { const r = row(rows, o.symbol), now = r.get('Price now'), raw = r.get('Currency') || o.currency; return { ...o, raw, ticker: (col(rows, o.symbol, 'Ticker') || o.symbol.split('@')[0]).toUpperCase(), exchange: B.market(col(rows, o.symbol, 'Exchange')), google: r.get('Google symbol'), own: !r.get('Google symbol') && !!now && !PROBE.test(now), last: last[o.symbol] && last[o.symbol].currency === o.currency ? last[o.symbol] : null }; }).sort((a, b) => (a.price == null ? 0 : 1) - (b.price == null ? 0 : 1) || (a.symbol < b.symbol ? -1 : 1));
  }
  const missing = () => list().filter((o) => o.price == null);
  /* a first guess, never used without the owner: London and Tel Aviv have their own market name, a US fund has five letters and ends in X */
  const PLACE = { LSE: 'LON:', TASE: 'TLV:', XETRA: 'ETR:', PARIS: 'EPA:', AMSTERDAM: 'AMS:', MADRID: 'BME:', MILAN: 'BIT:', SWISS: 'SWX:', TORONTO: 'TSE:', TOKYO: 'TYO:', HONGKONG: 'HKG:', ASX: 'ASX:' };
  const guess = (o) => (o.google || (/^[A-Z0-9.\-]+$/.test(o.ticker) ? (PLACE[o.exchange] || { GBP: 'LON:', ILS: 'TLV:' }[o.currency] || (o.currency === 'USD' && /^[A-Z]{4}X$/.test(o.ticker) ? 'MUTF:' : '')) + o.ticker : ''));

  /* the row of the security, freshly read; made when the tab doesn't have it yet */
  async function find(o) {
    const get = async () => { try { return await A.read(TAB + '!A:Z'); } catch (e) { throw e.code === 'no_tab' ? problem('tab', { tab: TAB }) : problem('read'); } }; let rows = await get(), r = row(rows, o.symbol); if (!(rows[0] || []).length) throw problem('tab', { tab: TAB }); if (HEAD.some((h) => r.at[h] < 0 && !/^(Name|Type)$/.test(h))) throw problem('heading', { tab: TAB });
    if (!r.n) { const line = Array(rows[0].length).fill(''); for (const [h, v] of [['Symbol', "'" + o.symbol], ['Name', "'" + o.name], ['Currency', o.currency]]) if (r.at[h] >= 0) line[r.at[h]] = v; await A.append(TAB + '!A:' + letter(rows[0].length - 1), [line]); rows = await get(); r = row(rows, o.symbol); if (!r.n) throw problem('write'); } return r;
  }
  const cell = (r, h) => TAB + '!' + letter(r.at[h]) + r.n, put = async (r, h, v) => { try { await A.write(cell(r, h), [[v]]); } catch (e) { throw problem(e.code === 'permission' ? 'permission' : 'write'); } }, look = async (o, h) => row(await A.read(TAB + '!A:Z'), o.symbol).get(h);
  const ymd = (x) => `YEAR(${x})&"-"&MONTH(${x})&"-"&DAY(${x})`, day = (s) => `IFERROR(${ymd(`GOOGLEFINANCE(${s};"tradetime")`)};IFERROR(${ymd(`GOOGLEFINANCE(${s};"date")`)};""))`;

  /* asks Google through the security's own empty cell. → { google, price, currency, date, name }, in the currency the security is counted in */
  let open = null;
  async function probe(o, typed) {
    await cancel(); const google = text(typed).toUpperCase(); if (!/^[A-Z0-9][A-Z0-9.:_\-]{0,39}$/.test(google)) throw problem('symbol', { x: text(typed) || '—' });
    const r = await find(o), now = r.get('Price now'); if (r.get('Google symbol') || (now && !PROBE.test(now))) throw problem('own'); open = { o, r }; const s = '"' + google + '"', f = (n) => `GOOGLEFINANCE(${s};"${n}")`;
    try {
      await put(r, 'Price now', `="?|"&ROUND(1000000*${f('price')};0)&"|"&IFERROR(${f('currency')};"")&"|"&${day(s)}&"|"&IFERROR(${f('name')};"")`); let v = ''; for (let i = 0; i < 8 && !PROBE.test(v); i++) { await wait(window.ArnakPrices.pause * (i ? 1 : 0.5)); v = await look(o, 'Price now'); if (i > 2 && /^#/.test(v)) break; }
      const [, big, cur, date, name] = v.split('|'), price = Number(big) / 1e6; if (!PROBE.test(v) || !(price > 0)) throw problem('unknown', { x: google }); const said = cur || FUNDS[google.split(':')[0]] || ''; if (!said || M.code(said) !== M.code(o.raw)) throw problem('currency', { x: said || '?', y: o.currency });
      /* London is quoted in pence and Tel Aviv in agorot. k: what Google's number is divided by to be in the unit of the security's row */
      const k = M.major(1, o.raw) / M.major(1, said), got = { google, price: M.major(price, said), currency: o.currency, date: window.ArnakRead.date(date) || '', name: name || google, k }; open.got = got; return got;
    } catch (e) { await cancel().catch(() => {}); throw e.problem ? e : problem('read'); }
  }
  /* the question is taken out of the Sheet again */
  async function cancel() { if (!open) return; const { o, r } = open; open = null; if (PROBE.test(await look(o, 'Price now')) || /^#/.test(await look(o, 'Price now'))) await put(r, 'Price now', ''); }
  async function use() {
    if (!open || !open.got) return; const { o, r, got } = open, at = letter(r.at['Google symbol']) + r.n; open = null; await put(r, 'Google symbol', "'" + got.google); await put(r, 'Price now', `=GOOGLEFINANCE(${at};"price")` + (got.k === 1 ? '' : got.k > 1 ? '/' + got.k : '*' + 1 / got.k)); await put(r, 'Price date', '=' + day(at)); A.refresh('b_securities');
  }
  /* back to no source: the three cells that `use` filled are emptied */
  async function remove(o) { const r = await find(o); if (!r.get('Google symbol')) return; for (const h of ['Price now', 'Price date', 'Google symbol']) await put(r, h, ''); A.refresh('b_securities'); }
  async function type(symbol, price, date) {
    const o = list().find((x) => x.symbol === symbol); if (!o) throw problem('write'); if (!(price > 0) || !Number.isFinite(price)) throw problem('price'); if (!window.ArnakRead.date(date) || date > window.$today()) throw problem('day'); const r = await find(o); await put(r, 'Typed price', +(price / M.major(1, o.raw)).toPrecision(12)); await put(r, 'Typed date', date); A.refresh('b_securities');
  }
  window.ArnakPrices = { pause: 1500, list, missing, guess, probe, cancel, use, remove, type };
})();

;
/* Arnak · the price history, set up with one press. Google Finance fills it, through one cell for each security in the owner's own Prices tab (exchange rates: Rates).
   1. ask: a cell for each one that is missing, in free columns on the right, under a heading that starts with ? so nothing counts yet
   2. hold it against the truth: the currency, and the prices the owner paid (core/price-check.js)
   3. show it. Only what the owner keeps gets its real heading; every other cell is emptied again
   A column the owner has is never changed. What Google doesn't have stays missing and is named. */
(function () {
  'use strict';
  const M = window.ArnakMoney, B = window.ArnakRecords, A = window.ArnakData, C = window.ArnakPriceCheck, T = window.ArnakText, text = (v) => String(v == null ? '' : v).trim(), wait = (ms) => new Promise((r) => setTimeout(r, ms)), problem = (id, x) => Object.assign(new Error(id), { problem: { id, ...x } });
  const letter = (i) => (i > 25 ? String.fromCharCode(64 + Math.floor(i / 26)) : '') + String.fromCharCode(65 + (i % 26)), before = (d, n) => new Date(Date.parse(d) - n * 864e5).toISOString().slice(0, 10), GOOD = /^[A-Z0-9][A-Z0-9.:_\-]{0,39}$/, NAME = /^[A-Z0-9][A-Z0-9 .:_@\-\/]{0,39}$/, FUNDS = { MUTF: 'USD', MUTF_CA: 'CAD', MUTF_IN: 'INR' };
  const read = () => ({ decimal: T.read.decimal, order: T.read.order }), S = { phase: 'idle', items: [], done: 0, error: null };

  /* everything that needs a history, with what is there. from, to: the days it is needed for: from the first movement until it was sold, or today */
  function needs() {
    const V = window.mnBookView && window.mnBookView(T.currency); if (!V) return rates([]); const today = V.day, out = [], by = new Map(), left = {}, splits = {}, ids = new Set(V.listed.filter((a) => a.detail === 'movements').map((a) => a.id)), held = new Map(window.ArnakPrices.list().map((o) => [o.symbol, o])), sec = new Map(V.securities.map((s) => [s.symbol, s]));
    for (const r of [...V.moves].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0))) {
      if (!r.symbol || !r.quantity || !ids.has(r.account)) continue; const o = by.get(r.symbol) || { symbol: r.symbol, from: r.date, to: '', trades: [], cur: r.currency }, k = r.account + '|' + r.symbol, n = left[k] || 0; if (r.type === 'split' && n > 1e-6 && !(splits[r.symbol] ??= new Map()).has(r.date)) splits[r.symbol].set(r.date, (n + r.quantity) / n);
      left[k] = n + r.quantity; o.to = r.date; if (/^(buy|sell|reinvest)$/.test(r.type) && r.price > 0) o.trades.push({ row: r.row, date: r.date, price: r.price, currency: r.currency }); by.set(r.symbol, o);
    }
    let first = today; for (const o of by.values()) {
      const h = held.get(o.symbol), s = sec.get(o.symbol) || {}, currency = (h && h.currency) || s.currency || o.cur; if (o.from < first) first = o.from; const to = h ? today : o.to;
      out.push({ kind: 'security', symbol: o.symbol, name: s.name || o.symbol, currency, from: o.from, to, trades: o.trades.filter((t) => t.currency === currency), splits: [...(splits[o.symbol] || [])], google: guesses({ google: s.google, ticker: s.ticker || o.symbol.split('@')[0], exchange: s.exchange, currency, same: window.ArnakFunds.SAME[(s.ticker || o.symbol.split('@')[0]).toUpperCase() + '|' + currency] }) });
    }
    if (!by.size) return rates([]); const P = window.ArnakPortfolio, w = window.ArnakSettings.get('inv.funds'), funds = P ? P.fundList() : [];
    for (const f of w ? funds.filter((x) => w.includes(x.symbol)) : funds.slice(0, 1)) if (!by.has(f.symbol)) out.push({ kind: 'fund', symbol: f.symbol, name: f.name, currency: f.currency || '', from: before(first, 7), to: today, trades: [], splits: [], google: f.google ? [f.google] : guesses({ ticker: f.symbol, currency: f.currency }) });
    const need = [...new Set([...out.map((o) => o.currency), ...V.listed.filter((a) => ids.has(a.id)).map((a) => a.currency)])].filter((c) => c && c !== T.currency).map((c) => ({ currency: c, days: [first, today] }));
    return [...out.map((o) => { const cover = C.cover(V.prices[o.symbol] || [], o.from, o.to); return { ...o, state: cover.state, cover }; }), ...rates(need, (a, b, d) => { const x = V.rateOn(a, d), y = V.rateOn(b, d); return x != null && y != null; })];
  }
  /* the exchange rates: of what was bought (list), and of every other account, card and debt in another currency (mnForeign). A person without a single security needs them too */
  function rates(list, seen) {
    const others = window.mnForeign ? window.mnForeign() : [], known = others.known || seen, home = T.currency, today = window.$today(), by = new Map(), ask = new Map(), out = []; for (const x of [...list, ...others]) by.set(x.currency, new Set([...(by.get(x.currency) || []), ...x.days]));
    /* every missing currency is asked against the dollar, and the home currency too: two currencies meet through it (core/money.js). Google's other pairs are worse: euros to shekels stood 5% too low from 17 August to 30 September 2025. What is there already for those days isn't asked again */
    for (const [c, days] of by) { const miss = [...days].filter((d) => !known(c, home, d)); if (!miss.length) out.push({ symbol: c + '/' + home, google: [], state: 'all' }); /* a dollar rate that itself goes by way of a third currency can't be used for a further step, so that one is asked too */ for (const x of [c, home]) if (x !== 'USD') for (const d of miss) { const r = known(x, 'USD', d); if (!r || r.via) ask.set(x, (ask.get(x) || new Set()).add(d)); } }
    /* the usual way round first. All from the earliest day, because the dollar serves several currencies */
    const first = [...by.values()].reduce((m, s) => [...s].reduce((a, d) => (d < a ? d : a), m), today); for (const [x, days] of ask) { const l = [x + 'USD', 'USD' + x]; if (!/^(EUR|GBP|AUD|NZD)$/.test(x)) l.reverse(); out.push({ symbol: l[0].slice(0, 3) + '/' + l[0].slice(3), google: l.map((p) => 'CURRENCY:' + p), state: 'none', days: [...days] }); }
    return out.map((o) => ({ kind: 'rate', name: o.symbol, currency: '', from: first, to: today, trades: [], splits: [], ...o }));
  }
  /* what to ask Google, best first. Every answer is held against the currency and the prices paid, so a wrong one is refused */
  const PLACE = { LSE: ['LON:'], TASE: ['TLV:'], XETRA: ['ETR:', 'AMS:', ''], PARIS: ['EPA:'], AMSTERDAM: ['AMS:'], MADRID: ['BME:'], MILAN: ['BIT:', 'AMS:', ''], SWISS: ['SWX:'], TORONTO: ['TSE:'], HONGKONG: ['HKG:'], ASX: ['ASX:'], TOKYO: ['TYO:'], US: ['', 'NYSEARCA:', 'NASDAQ:', 'NYSE:'] }, MONEY = { GBP: ['LON:'], ILS: ['TLV:'], USD: ['', 'LON:'], EUR: ['', 'ETR:', 'AMS:', 'EPA:'], CAD: ['TSE:'], CHF: ['SWX:'], AUD: ['ASX:'], HKD: ['HKG:'] };
  function guesses(o) { const t = text(o.ticker).toUpperCase(), l = GOOD.test(t) ? (PLACE[o.exchange] || MONEY[o.currency] || ['']).map((p) => p + t) : []; if (o.currency === 'USD' && /^[A-Z]{4}X$/.test(t)) l.unshift('MUTF:' + t); if (o.same) l.push(o.same); return [...new Set([text(o.google).toUpperCase(), ...l].filter((x) => GOOD.test(x)))]; }

  const TAB = { security: 'Prices', fund: 'Prices', rate: 'Rates' }, WIDE = { Prices: 702, Rates: 26 }, date = (d) => 'DATE(' + d.split('-').map(Number).join(';') + ')';
  /* pounds, shekels and rand are also quoted in hundredths: there the heading says which one it is, so nobody has to work it out later */
  const heading = (o) => o.symbol + (o.kind !== 'rate' && /^(GBP|ILS|ZAR)$/.test(o.currency) ? ` (${o.currency})` : '');
  /* a rate is headed by the way round it was asked: USD/ILS or ILS/USD */
  const pair = (g) => g.slice(9, 12) + '/' + g.slice(12), title = (o, g) => (o.kind === 'rate' ? pair(g) : heading(o));
  /* one cell. k: what Google's number is divided by (London and Tel Aviv are quoted in hundredths). ask: the heading also says the currency and the name Google knows */
  const cell = (o, g, k, ask) => { const q = '"' + g + '"', f = (n) => `SUBSTITUTE(IFERROR(GOOGLEFINANCE(${q};"${n}");"");"'";"")`, c = k === 1 ? 'Col2' : 'Col2/' + k; return `=QUERY(GOOGLEFINANCE(${q};"price";${date(before(o.from, 10))};TODAY();"DAILY");"select Col1, ${c} label Col1 'Date', ${c} '${ask ? '?' + o.symbol : title(o, g)}${ask ? `|"&${f('currency')}&"|"&${f('name')}&"` : ''}' format Col1 'yyyy-mm-dd'";1)`; };
  const get = async (range, tab) => { try { return await A.read(range); } catch (e) { throw e.code === 'no_tab' ? problem('tab', { tab }) : problem('read'); } };
  /* writes only into the given columns of row 1. The cells before them are skipped (null), which also lets Google add columns to a narrow tab */
  async function put(tab, cells) { if (!cells.length) return; const last = Math.max(...cells.map(([c]) => c)) + 1, line = Array(last + 1).fill(null); for (const [c, v] of cells) { line[c] = v; line[c + 1] = ''; /* both cells of each, so that everything goes out in one piece: a window closed right after Cancel leaves no question behind */ } try { await A.write(`${tab}!A1:${letter(last)}1`, [line]); } catch (e) { throw problem(e.code === 'permission' ? 'permission' : 'write'); } }
  let run = 0;
  async function start() {
    if (S.phase === 'busy') return; if (S.phase === 'review') await cancel(); const me = ++run, items = needs().filter((o) => o.state === 'none' && NAME.test(o.symbol)); Object.assign(S, { phase: 'busy', items, done: 0, error: null });
    try { await ask(items, me); if (me === run) S.phase = 'review'; } catch (e) { const at = S.items; if (me === run) { await clear(at).catch(() => {}); Object.assign(S, { phase: 'idle', items: [], error: e.problem ? e : problem('read') }); } if (!e.problem) console.warn('[arnak] history', e); }
  }
  /* another symbol for one of them, typed by the owner */
  async function again(symbol, typed) { const o = S.items.find((x) => x.symbol === symbol), g = text(typed).toUpperCase(); if (!o || S.phase !== 'review') return; if (!GOOD.test(g)) throw problem('symbol', { x: text(typed) || '—' }); const me = ++run; S.phase = 'busy'; o.google = [g]; o.got = null; try { await ask([o], me); } finally { if (me === run) S.phase = 'review'; } }
  async function ask(items, me) {
    for (const tab of ['Prices', 'Rates']) {
      const l = items.filter((o) => TAB[o.kind] === tab); if (!l.length) continue; const rows = await get(`${tab}!A:${letter(WIDE[tab] - 1)}`, tab), used = rows.reduce((n, r) => { let i = r.length; while (i && !text(r[i - 1])) i--; return Math.max(n, i); }, 0); if (me !== run) return;
      let free = Math.max(used, ...S.items.filter((o) => o.col != null && TAB[o.kind] === tab).map((o) => o.col + 2)); for (const o of l) { o.try = 0; if (o.col == null) { o.col = free; free += 2; } } const no = l.filter((o) => o.col + 2 > WIDE[tab]); for (const o of no) { o.got = { why: 'room' }; o.col = null; }
      let left = l.filter((o) => o.col != null && o.google.length); for (const o of l) if (!o.google.length) { o.got = { why: 'unknown' }; o.col = null; }
      while (left.length) {
        await put(tab, left.map((o) => [o.col, cell(o, o.google[o.try], 1, true)])); if (me !== run) { await clear(left); return; } const a = Math.min(...left.map((o) => o.col)), z = Math.max(...left.map((o) => o.col)) + 1, open = new Set(left), next = [];
        for (let i = 0; i < 10 && open.size; i++) { await wait(window.ArnakHistory.pause * (i ? 1 : 0.6)); const v = await get(`${tab}!${letter(a)}:${letter(z)}`, tab); if (me !== run) { await clear(left); return; }
          for (const o of open) { const c = o.col - a, h = text((v[0] || [])[c]), q = text((v[0] || [])[c + 1]); if (q.startsWith('?' + o.symbol) && v.length > 1) { open.delete(o); weigh(o, q, v.map((r) => [r[c], r[c + 1]])); } else if (i > 2 && /^#/.test(h) && !/loading/i.test(h)) { open.delete(o); o.got = { why: 'unknown', google: o.google[o.try] }; } } }
        for (const o of open) o.got = { why: 'unknown', google: o.google[o.try] }; for (const o of left) { if (!o.got.ok || o.got.shaky) { if (!o.best || rank(o.got) > rank(o.best)) o.best = o.got; if (o.google[++o.try]) { next.push(o); continue; } o.got = o.best; } S.done++; } left = next;
      }
    }
  }
  const rank = (g) => (g.ok ? 9 - (g.odd || 0) / 1e5 : ({ unknown: 0, days: 1, currency: 1, other: 2, unit: 3, split: 4 }[g.why] || 0));
  function weigh(o, head, block) {
    const google = o.google[o.try], [, cur = '', name = ''] = head.split('|'), said = cur || FUNDS[google.split(':')[0]] || '', rate = o.kind === 'rate'; if (!rate && (!said || (o.currency && M.code(said) !== o.currency))) { o.got = { why: 'currency', google, name, said: said || '?' }; return; }
    const k = rate ? 1 : Math.round(1 / M.major(1, said)), heads = [['Date', 'X'], ...block.slice(1)], jumps = {}, raw = (B.prices(heads, read(), { securities: [], activity: [], positions: [], issues: [], odd: jumps }).X || []).map(([d, p]) => [d, p / k]), rateOdd = rate ? B.steady(raw) : null, series = rateOdd ? rateOdd.rows : raw, odd = (jumps.X || 0) + (rateOdd ? rateOdd.odd.length : 0); if (!series.length) { o.got = { why: 'unknown', google }; return; }
    /* rates that don't help with a single day that is missing: another column would change nothing */
    if (rate && !o.days.some((d) => series.some(([x]) => x <= d && x >= before(d, 7)))) { o.got = { why: 'days', google }; return; }
    const c = C.check(series, o.trades, o.splits), got = { google, name: rate ? pair(google) : name, k, odd, shaky: rate && odd > 2, currency: M.code(said), check: c, cover: C.cover(series, o.from, o.to), last: series[series.length - 1] }; o.got = c.fit === 'bad' ? { ...got, why: c.why } : { ...got, ok: true };
  }
  async function clear(items) { for (const tab of ['Prices', 'Rates']) await put(tab, items.filter((o) => o.col != null && TAB[o.kind] === tab).map((o) => [o.col, ''])); for (const o of items) o.col = null; }
  /* the questions are taken out of the Sheet again, also when the owner closes the window in the middle */
  async function cancel() { run++; const l = S.items; Object.assign(S, { phase: 'idle', items: [], error: null }); await clear(l); }
  /* keep: the symbols the owner wants. The others are emptied */
  async function save(keep) {
    const l = S.items, yes = l.filter((o) => o.got && o.got.ok && keep.includes(o.symbol)); S.phase = 'busy'; S.error = null;
    try { for (const tab of ['Prices', 'Rates']) await put(tab, l.filter((o) => o.col != null && TAB[o.kind] === tab).map((o) => [o.col, yes.includes(o) ? cell(o, o.got.google, o.got.k, false) : ''])); } catch (e) { S.phase = 'review'; S.error = e; throw e; }
    run++; Object.assign(S, { phase: 'idle', items: [] }); await wait(window.ArnakHistory.pause); A.refresh('b_prices'); A.refresh('b_rates'); return yes.length;
  }
  /* ---- the owner decides ---- */
  /* the prices don't fit what was paid, and the owner says they are right. by: a hundred times too much or too little is put right first, and then it has to fit */
  function accept(o) { if (o.got && /^(other|split)$/.test(o.got.why)) o.got = { ...o.got, ok: true, sure: true }; }
  const times = (g) => (g && g.why === 'unit' ? (g.check.off[0].ratio < 1 ? 100 : 0.01) : 1);
  /* prices the owner has: a table with a date and a closing price in each line, from a file or pasted. Nothing is guessed: a line that can't be read is counted, two prices for one day count as neither, and an adjusted close isn't a price anybody paid.
     → { rows: [[day, price]], lost: lines left out } */
  function table(raw) {
    const F = window.ArnakImportFile, R = window.ArnakRead, t = F.check(raw); if (t.error) throw problem(t.error); const l = F.parse(t.text).lines.filter((x) => !x.broken).map((x) => x.cells.map(text)), broken = F.parse(t.text).lines.length - l.length, isDate = (v) => /\d.*[-/. ].*\d/.test(v) && !!(R.date(v, 'DMY') || R.date(v, 'MDY')), at = l.findIndex((r) => r.some(isDate)); if (at < 0) throw problem('table');
    const rows = l.slice(at), head = at ? l[at - 1].map((x) => x.toLowerCase()) : [], d = rows[0].findIndex(isDate), named = (re) => head.findIndex((h, i) => i !== d && re.test(h)); let p = named(/^(close|closing price|close\/last|last price|nav|price|שער|שער סגירה|שער נעילה|מחיר|מחיר סגירה)\b|^(שער|מחיר)/); if (p < 0) { const n = rows[0].map((v, i) => i).filter((i) => i !== d && rows.some((r) => R.number(r[i]) != null)); if (n.length !== 1 || /adj|מתואם/.test(head[n[0]] || '')) throw problem('table'); p = n[0]; } if (/adj|מתואם/.test(head[p] || '')) throw problem('table');
    const how = { order: R.order(rows.map((r) => r[d])) || read().order, decimal: R.decimal(rows.map((r) => r[p] || '')) || read().decimal }, by = new Map(), twice = new Set(); let lost = broken; for (const r of rows) { const day = R.date(r[d], how.order), v = R.number(r[p], how); if (!day || day > window.$today() || !(v > 0)) { lost++; continue; } if (by.has(day) && by.get(day) !== v) twice.add(day); by.set(day, v); } for (const x of twice) { by.delete(x); lost += 2; } if (!by.size) throw problem('table'); return { rows: [...by].sort((a, b) => (a[0] < b[0] ? -1 : 1)), lost };
  }
  /* held against the prices paid, like Google's. What is already in the Sheet for a day stays as it is */
  function bring(symbol, raw, k) {
    const o = needs().find((x) => x.symbol === symbol && x.kind !== 'rate'); if (!o) throw problem('table'); const V = window.mnBookView(T.currency), was = V.prices[symbol] || [], has = new Set(was.map(([d]) => d)), t = table(raw), rows = t.rows.map(([d, p]) => [d, +(p / (k || 1)).toPrecision(12)]), add = rows.filter(([d]) => !has.has(d)); if (!add.length) throw problem('same');
    const c = C.check(rows, o.trades, o.splits), all = [...was, ...add].sort((a, b) => (a[0] < b[0] ? -1 : 1)), got = { name: o.name, currency: o.currency, k: k || 1, check: c, cover: C.cover(all, o.from, o.to), last: rows[rows.length - 1], lost: t.lost, add }; return { ...o, got: c.fit === 'bad' ? { ...got, why: c.why } : !c.seen && !k && !was.length && heading(o) !== o.symbol ? { ...got, why: 'ask' } : { ...got, ok: true } };          // nothing to tell pounds from pence: the owner says which
  }
  /* into two free columns of their own, below their real heading. The security is then taken off the list of what Google was asked */
  async function keepOwn(o) {
    const g = o.got; if (!g || !g.ok || !g.add.length) return; const asked = S.items.find((x) => x.symbol === o.symbol); if (asked) { await clear([asked]); S.items = S.items.filter((x) => x !== asked); if (!S.items.length) S.phase = 'idle'; }
    const rows = await get(`Prices!A:${letter(WIDE.Prices - 1)}`, 'Prices'), used = rows.reduce((n, r) => { let i = r.length; while (i && !text(r[i - 1])) i--; return Math.max(n, i); }, 0), c = Math.max(used, ...S.items.filter((x) => x.col != null && TAB[x.kind] === 'Prices').map((x) => x.col + 2)); if (c + 2 > WIDE.Prices) throw problem('room');
    const range = (n) => `Prices!A1:${letter(c + 1)}${n}`, line = (a, b) => [...Array(c).fill(null), a, b];
    try { await A.write(range(1), [line('Date', "'" + heading(o))]); await A.write(range(g.add.length + 1), [line(null, null), ...g.add.map(([d, p]) => line(d, p))]); } catch (e) { await A.write(range(1), [line('', '')]).catch(() => {}); throw problem(e.code === 'permission' ? 'permission' : 'write'); }
    await wait(window.ArnakHistory.pause); A.refresh('b_prices');
  }
  window.ArnakHistory = { S, pause: 1500, needs, start, again, cancel, save, accept, times, bring, keepOwn };
})();

;
/* ---------- calculations ---------- */
window.MNH = {
  thisMonth() { return new Intl.DateTimeFormat('en-CA', { timeZone: window.ArnakText.timeZone, year: 'numeric', month: '2-digit' }).format(new Date()).slice(0, 7); },
  shift(m, k) { const [y, mo] = m.split('-').map(Number); const d = new Date(Date.UTC(y, mo - 1 + k, 1)); return d.toISOString().slice(0, 7); },
  // the month picked on the summary page (filter "month"), else this month
  selMonth() { const p = (dash.params() || {}).month; return /^\d{4}-\d{2}$/.test(p || '') && p <= this.thisMonth() ? p : this.thisMonth(); },
  // the period picked on the year page (filter "year"): a year like "2025", else the last 12 months
  yearPick() { const p = String((dash.params() || {}).year || ''); return /^\d{4}$/.test(p) ? p : ''; },
  yearMonths() {
    const y = this.yearPick(), cur = this.thisMonth(), out = [];
    if (!y) { for (let k = -11; k <= 0; k++) out.push(this.shift(cur, k)); return out; }
    for (let m = 1; m <= 12; m++) { const k = y + '-' + String(m).padStart(2, '0'); if (k <= cur) out.push(k); }
    return out;
  },
  yearWords() { const y = this.yearPick(); return y ? $t('common.in', { x: y }) : $t('data.inTheLast12Months'); },
  monthName(m) { return $d({ month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(m + '-01T00:00:00Z')); },
};

/* the bank rows that funded an investment account */
window.mnFunded = (bank) => {
  /* bank transfers that funded an Excellence deposit (from the deposits record): moving money to investments is not spending */
  const day = (b) => String(b.date).slice(0, 10), skip = new Set();
  for (const dp of ((window.ArnakDeposits && window.ArnakDeposits.list()) || []).filter((r) => r.a > 0)) {
    const lo = new Date(Date.parse(dp.d + 'T00:00:00Z') - 7 * 864e5).toISOString().slice(0, 10);
    const c = bank.filter((b) => /^out$/i.test(b.dir) && b.amount > 0 && !skip.has(b) && day(b) >= lo && day(b) <= dp.d);
    window.ArnakInvest.matchTransfer(c, dp.a).forEach((b) => skip.add(b));
  }
  window.mnBookMoves(bank).forEach((b) => skip.add(b));
  return skip;
};
/* does a line of the Bank tab move money to an account of the owner: true, false or 'maybe' (accounts.js). The names of the accounts in the Investments and Accounts tabs help */
window.mnMoved = (() => {
  let last = null;
  return (b) => {
    const D = ['investments', 'b_accounts'].map((id) => { const d = dash.data(id); return d.status === 'ok' ? d.data : null; });
    if (!last || last.D.some((x, i) => x !== D[i])) {
      const l = D[1] && D[1].length > 1 ? window.ArnakRecords.accounts(D[1], { decimal: window.ArnakText.read.decimal, order: window.ArnakText.read.order }).rows.filter((a) => !window.ArnakImportCash.isCard(a)) : [];
      const bare = (n) => [String(n).split('·')[0], String(n)].map((x) => x.replace(/\d{3,}/g, ' ')), plain = (n) => !/^(cash|bank|savings?|checking|current|account|bank account|עו"ש|עוש|מזומן|בנק|חשבון|חיסכון)$/i.test(n.trim());
      last = { D, names: [...(D[0] || []).filter((r) => window.ArnakAccounts.kind(r, window.ARNAK_ME) !== 'main').map((r) => r.account), ...l.flatMap((a) => [a.name, a.group === 'investments' ? a.institution : ''])].flatMap(bare).filter(plain) };
    }
    return window.ArnakAccounts.moved(b.what, b.note, last.names);
  };
})();
/* payments from the bank with the broker's name that may as well be a purchase from another business: not counted, and asked about */
window.mnUnsure = (() => {
  let last = null;
  return () => {
    const d = dash.data('bank'), dep = JSON.stringify([(window.ArnakDeposits && window.ArnakDeposits.list()) || [], ...['investments', 'b_accounts'].map((id) => (dash.data(id).data || []).map((r) => [r.account, r[1]]))]); if (d.status !== 'ok') return []; if (last && last.rows === d.data && last.dep === dep) return last.r;
    const l = d.data.filter((b) => !b.book && /^out$/i.test(b.dir) && b.amount > 0 && window.mnMoved(b) === 'maybe'), skip = l.length ? window.mnFunded(d.data) : null; last = { rows: d.data, dep, r: l.filter((b) => !skip.has(b)) }; return last.r;
  };
})();
/* what counts as spending, decided once. cards = purchases (investing kept apart). direct = money that left the bank account by itself (tuition, standing orders, fees): not the card bills (accounts.js), whose purchases are already counted, not moves to the investment account, and not money that only passes through (ARNAK_ME.passThrough). Lines of an imported bank account (book) are among the purchases already.
   income(m) = what is known of the income of a month, see mnIncome */
window.mnFlows = (transactions, income, bank) => {
  const skip = window.mnFunded(bank);
  const moves = bank.filter((b) => !/^bank check$/i.test(b.source));
  const direct = moves.filter((b) => !b.book && !skip.has(b) && /^out$/i.test(b.dir) && b.amount > 0 && !window.ArnakAccounts.cardBill(b.what, window.ARNAK_ME) && !window.mnMoved(b) && !window.ArnakAccounts.passes(b.what + ' ' + b.note, window.ARNAK_ME));
  return { cards: transactions.filter((t) => t.category !== 'Investing'), direct, income: window.mnIncome(income, bank), spent: window.mnSpent(transactions, bank) };
};
/* how far the accounts reach, each by itself: one that is up to date says nothing about another. The typed Bank and Income tabs are one account, each card of the Transactions tab another. Only open ones in regular use that bring a real part of the income, or make a real part of the spending
   → (kind, m): '' when all of them reach the end of month m (or as far as the others do), else the last day of the one that is furthest behind */
window.mnReach = (() => {
  let last = null; const TABS = ['b_accounts', 'b_activity', 'transactions', 'income', 'bank', 'b_imports'];
  const work = (accounts, activity, transactions, income, bank, imports) => {
    const R = window.ArnakRecords, M = window.ArnakMoney, l = R.accounts(accounts, { decimal: window.ArnakText.read.decimal, order: window.ArnakText.read.order }).rows, open = new Set(l.filter((a) => a.open).map((a) => a.id)), by = new Map(), all = { income: 0, spending: 0 }, ago = (d, n) => new Date(Date.parse(d + 'T00:00:00Z') - n * 864e5).toISOString().slice(0, 10), day = (r) => String(r.date).slice(0, 10);
    /* a card typed in the Transactions tab and the same card's own account are one */
    const cardOf = new Map(l.filter((a) => window.ArnakImportCash.isCard(a)).map((a) => [(/(\d{4})\D*$/.exec(a.name) || [])[1] || '', a.id]));
    const put = (id, date, kind, amount) => { if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return; const a = by.get(id) || by.set(id, { days: [], income: [], spending: [] }).get(id); a.days.push(date); if (kind && amount) { a[kind].push([date, Math.abs(amount)]); all[kind] += Math.abs(amount); } };
    for (const r of window.mnMovements(activity, accounts, l).rows) if (R.CASH.includes(r.type) && open.has(r.account)) put(r.account, r.date, r.type === 'own_transfer' ? '' : r.type, r.amount);
    for (const r of income) if (!r.book) put('\ttyped', day(r), 'income', r.amount); for (const r of bank) if (!r.book && !/^bank check$/i.test(r.source)) put('\ttyped', day(r), /^out$/i.test(r.dir) && !window.ArnakAccounts.cardBill(r.what, window.ARNAK_ME) && !window.mnMoved(r) ? 'spending' : '', r.amount);
    for (const r of transactions) if (!r.book) put((window.ArnakAccounts.card(r.card) && cardOf.get(window.ArnakAccounts.card(r.card))) || '\tcard ' + window.ArnakAccounts.card(r.card), day(r), 'spending', r.amount);
    const out = { income: [], spending: [] }, covered = [], ends = [];
    /* the typed tabs up to the day when statements took their place: nobody types any more */
    const range = (a) => { const s = a.days.slice().sort(); return [s[0], s[s.length - 1]]; }, cards = new Set(l.filter((a) => window.ArnakImportCash.isCard(a)).map((a) => a.id));
    for (const [id, a] of [...by]) if (id[0] === '\t') { const [, end] = range(a), typed = id !== '\ttyped'; for (const [k, b] of by) if (k[0] !== '\t' && cards.has(k) === typed && (!typed || id === '\tcard ')) { const [s, e] = range(b); if (e > end && Math.abs(M.days(end, s)) <= 45) { by.delete(id); break; } } }
    /* up to which day the statements of an account go: its last line, or the last day that the statement itself says */
    const said = new Map(); if (imports.length > 1) for (const h of window.ArnakImportPlan.history({ Imports: imports, Activity: activity }, { decimal: window.ArnakText.read.decimal, order: window.ArnakText.read.order })) if (h.live && h.to && h.to <= $today() && !(said.get(h.account) >= h.to)) said.set(h.account, h.to);
    /* an instalment has the day the card is charged, weeks after the last purchase in that statement: the statement reaches the purchase, not the charge */
    const parts = new Map(); for (const r of window.mnMovements(activity, accounts, l).rows) if (cards.has(r.account) && R.CASH.includes(r.type)) { const k = r.account + '|' + r.date; parts.set(k, parts.get(k) !== false && window.ArnakRules.INSTALMENT.test(r.note)); }
    const begun = new Map(); if (imports.length > 1) for (const h of window.ArnakImportPlan.history({ Imports: imports, Activity: activity }, { decimal: window.ArnakText.read.decimal, order: window.ArnakText.read.order })) if (h.live && h.from && !(begun.get(h.account) <= h.from)) begun.set(h.account, h.from);
    for (const [id, a] of by) if (id[0] !== '\t') {
      const own = [...new Set(a.days)].filter((d) => d <= $today()).sort(); let s = own[own.length - 1] || '', t = said.get(id) || ''; const last = s, first = own[0] || '', from = begun.get(id) < first ? begun.get(id) : first;
      if (cards.has(id) && !(t > last)) { while (own.length > 1 && parts.get(id + '|' + s)) { own.pop(); s = own[own.length - 1]; } const shut = s === last ? window.mnCardClosed(id, s) : ''; if (shut) s = shut; if (s !== last && t === last) t = s; if (s !== last) a.days = a.days.filter((d) => d <= s); }
      const end = t > s ? t : s; for (const k of ['income', 'spending']) if (end && a[k].length && a[k].reduce((n, x) => n + x[1], 0) >= all[k] * 0.05) covered.push({ kind: k, end, from: begun.has(id) || first.slice(8) > '10' ? from : first.slice(0, 7) + '-01', card: cards.has(id), often: new Set(a[k].filter((x) => x[0] >= ago(end, 75)).map((x) => x[0])).size >= 2 });
    }
    for (const [id, a] of by) {
      const days = [...new Set(a.days)].sort(), end = days[days.length - 1]; ends.push(end); let gap = 0; for (let i = 1; i < days.length; i++) if (days[i] >= ago(end, 100)) gap = Math.max(gap, M.days(days[i - 1], days[i]));
      for (const k in out) if (a[k].reduce((s, x) => s + x[1], 0) >= all[k] * 0.05 && ((a.days.filter((d) => d >= ago(end, 45)).length >= 3 && a[k].some((x) => x[0] >= ago(end, 62))) || (k === 'income' && new Set(a[k].filter((x) => x[0] >= ago(end, 75)).map((x) => x[0])).size >= 2))) out[k].push({ end, gap });
      /* a statement left out between two others: quiet for much longer than it ever is */
      const quiet = days.slice(1).map((d, i) => [days[i], d, M.days(days[i], d)]).sort((x, y) => y[2] - x[2]); if (days.length >= 12 && quiet[0][2] > Math.max(21, quiet[1][2] * 2) && !(cards.has(id) && window.mnCardWhole(id, quiet[0][0], quiet[0][1]))) for (const k in out) if (a[k].reduce((s, x) => s + x[1], 0) >= all[k] * 0.05) out[k].push({ hole: quiet[0], end: '' });
    }
    return { ...out, covered, most: ends.sort().at(-1) || '' };
  };
  const read = () => {
    if (!window.ARNAK_ME.book) return null; const d = TABS.map((id) => dash.data(id)); if (d[0].status !== 'ok' || d[1].status !== 'ok' || d[1].data.length < 2) return null; const l = d.map((x) => (x.status === 'ok' ? x.data : [])), day = $today();
    if (!last || last.day !== day || last.l.some((x, i) => x !== l[i] && (x.length || l[i].length))) last = { l, day, r: work(...l) }; return last.r;
  };
  /* for a comparison of a month with the one before it: day = the last day of the month that every account with income, or with spending, reaches (null: all of it), and which of the two totals can't be compared: an account ends before the month even begins, or its records begin inside the month before */
  window.mnCovered = (m) => {
    const r = read(), out = { day: { income: null, spending: null }, income: false, spending: false }; if (!r) return out; const back = window.MNH.shift(m, -4), close = $today() < window.MNH.shift(m, 1) + '-01' ? $today() : new Date(Date.parse(window.MNH.shift(m, 1) + '-01T00:00:00Z') - 864e5).toISOString().slice(0, 10);
    const was = window.MNH.shift(m, -1); for (const x of r.covered) { if ((x.often || x.card) && x.from.slice(0, 7) === was && x.from > was + '-05') out[x.kind] = true; const e = x.end.slice(0, 7); if (e < back || x.end >= close) continue; if (e === m) { if (x.often || x.card) out.day[x.kind] = Math.min(out.day[x.kind] || 31, Number(x.end.slice(8))); } else if (x.often || (x.card && x.kind === 'spending')) out[x.kind] = true; }
    return out;
  };
  return (kind, m) => {
    if (!read()) return '';
    const back = window.MNH.shift(m, -4), close = window.MNH.shift(m, 1) + '-01', until = last.r.most < close ? last.r.most : close;
    /* one that ended long ago is one nobody uses any more. One that ends inside the month: more days are missing than it is ever quiet for */
    return last.r[kind].map((x) => (x.hole ? (x.hole[0] < close && x.hole[1] > m + '-01' && (x.hole[0] < m || window.ArnakMoney.days(x.hole[0], x.hole[1] < close ? x.hole[1] : close) > 10) && (x.hole[1] >= close || window.ArnakMoney.days(x.hole[0] > m ? x.hole[0] : m + '-01', x.hole[1]) > 10) ? { end: x.hole[0] } : { end: '' }) : x)).filter((x) => { if (!x.end || !('gap' in x)) return !!x.end; const e = x.end.slice(0, 7); return e >= back && (e < m || (e === m && window.ArnakMoney.days(x.end, until) > Math.max(10, x.gap * 1.3))); }).map((x) => x.end).sort()[0] || '';
  };
})();
/* what is known of the spending of a month. known: false = nothing at all was recorded in it or later, or nothing in it and plenty in most other months, or no spending in it and an account that is part of the spending ends before it, so its spending isn't 0, it is unknown. until: an account that is part of the spending was added only up to that day */
window.mnSpent = (transactions, bank) => {
  const n = new Map(), some = new Set(); let end = '';
  for (const r of [...transactions, ...bank.filter((b) => !/^bank check$/i.test(b.source))]) { const m = String(r.date).slice(0, 7); n.set(m, (n.get(m) || 0) + 1); if (m > end) end = m; if (r.merchant != null ? r.category !== 'Investing' : /^out$/i.test(r.dir) && !window.ArnakAccounts.cardBill(r.what, window.ARNAK_ME)) some.add(m); }
  const l = [...n.keys()].sort(), begin = l[0] || '', usual = [...n.values()].sort((a, b) => a - b)[n.size >> 1] || 0;
  return (m) => { const until = window.mnReach('spending', m); return end < m || (!n.get(m) && m > begin && usual >= 3) || (until && until < m && !some.has(m)) ? { known: false } : { known: true, ...(until ? { until } : {}) }; };
};
/* Is a month without income ₪0, or was nobody recording? A month is known when recording began by its 3rd day and something from the bank or the Income tab is dated in it or later. Before that, and after the last record, income is unknown, never ₪0.
   Imported accounts say in the file what is income, so a file without any is a real 0; but only for months the files reach. In the older tabs a bank without income rows only means that nobody wrote income down.
   Each imported account by itself: savings that reach December say nothing about a salary account that ends in November.
   from, until: recorded for a part of the month. Then what there is counts, and is marked partial */
window.mnIncome = (income, bank) => {
  const day = (r) => String(r.date).slice(0, 10), moves = bank.filter((b) => b.amount != null && !/^bank check$/i.test(b.source)), files = !income.some((r) => !r.book) && !moves.some((b) => !b.book);
  const begin = [...income, ...moves].map(day).sort()[0] || '', all = [...income, ...bank].map(day).sort(), end = all[all.length - 1] || '', heard = new Set(all.map((d) => d.slice(0, 7))), on = income.length > 0 || (files && moves.length > 0), now = window.MNH.thisMonth();
  return (m) => {
    if (!on || begin.slice(0, 7) > m || (files ? !heard.has(m) : end.slice(0, 7) < m)) return { known: false };
    const from = begin > m + '-03' ? begin : '', behind = window.mnReach('income', m), until = behind || (files && m < now && end < m + '-25' ? end : ''); if (behind && !income.some((r) => String(r.date).slice(0, 7) === m)) return { known: false }; return from || until ? { known: false, from, until } : { known: true };
  };
};
/* what is shown as left of a month. A month with spending and no recorded income is shown as a loss of all of it, and says so (the owner's decision, 24 December 2026); a month without any record stays empty, and so does one whose income or spending is all left out (mnLost).
   r: { income, expense, saving }, state: what mnIncome says of that month → { v, why: '' | 'part' (income recorded for a part of it) | 'none' (no income recorded) } */
window.mnLeft = (r, state) => (r.saving != null ? { v: r.saving, why: '' } : (r.missing_in && !r.income) || (r.missing_out && !r.expense) || (r.unspent && !r.expense) ? { v: null, why: '' } : state && (state.from || state.until) ? { v: Math.round((r.income - r.expense) * 100) / 100, why: 'part' } : r.expense > 0 ? { v: Math.round(((r.income || 0) - r.expense) * 100) / 100, why: 'none' } : { v: null, why: '' });
/* what a total shows when rows had to stay out: with none of its rows counted it is unknown, never 0. rows: those counted; lost: the list of mnLost */
window.mnTotal = (rows, lost) => (!rows.length && lost && lost.length ? null : rows.reduce((s, r) => s + r.amount, 0));
/* rows of one month added up, up to a day of it (31 = all of it) */
window.mnSumMonth = (rows, m, day = 31) => Math.round(rows.reduce((s, r) => (String(r.date).slice(0, 7) === m && Number(String(r.date).slice(8, 10)) <= day ? s + r.amount : s), 0) * 100) / 100;
/* what no total holds: purchases and income whose day has no exchange rate, and card bills whose purchases were never added (why: 'bill', core/bills.js), and rows that can't be read (why: 'unread'). kind: spending or income; amount is 1, so a sum is a count */
window.mnLost = (kind, test) => [...(window.mnCashLost ? window.mnCashLost() : []), ...(window.mnBillsLost ? window.mnBillsLost() : []), ...Object.values(window.mnUnreadIn).flat().filter((x) => x.tab !== 'Bank' || window.mnMoved(x) !== true), ...window.mnUnsure().map((b) => ({ kind: 'spending', tab: 'Bank', why: 'unread', sure: false, date: String(b.date).slice(0, 10), amount: 1, category: '', card: '', was: b.amount, currency: '', what: b.what }))].filter((x) => x.kind === kind && (!test || test(x)));
dash.calc('cash', {
  inputs: ['transactions', 'income', 'bank'],
  title: 'Money in and out per month',
  description: 'The 12 months up to the month picked on the summary page (this month unless another is picked): income from the Income tab, spending from the Transactions tab (investing kept apart) plus money that left the bank directly, without bank transfers that funded an Excellence deposit, and savings = income − spending. unspent = nothing was recorded in that month or later, so its spending is unknown, not 0; spent_until = an account that is a part of the spending was added only up to that day, so the spending is partial. known = income was being recorded in that month; when it was not, saving is null here, and the screens show the spending as a loss marked "no income recorded" (mnLeft). missing_out and missing_in (only when there are any) = purchases and income left out for lack of an exchange rate, and card bills whose purchases were never added (missing_bills, a part of missing_out), and rows that cannot be read (unread_in and unread_out, parts of them): with any, the totals of that month are partial.',
  fn: (transactions, income, bank) => {
    const cur = window.MNH.selMonth(), out = [], F = window.mnFlows(transactions, income, bank), sum = window.mnSumMonth, r2 = (v) => Math.round(v * 100) / 100, lostOut = window.mnLost('spending'), lostIn = window.mnLost('income'), bills = lostOut.filter((x) => x.why === 'bill'), unread = (l) => l.filter((x) => x.why === 'unread');
    for (let k = -11; k <= 0; k++) {
      const m = window.MNH.shift(cur, k), inc = sum(income, m), expense = r2(sum(F.cards, m) + sum(F.direct, m)), { known } = F.income(m), spent = F.spent(m);
      const label = $d({ month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(m + '-01T00:00:00Z'));
      out.push({ month: m, label, income: inc, expense, saving: known && spent.known && !(sum(lostIn, m) && !inc) && !(sum(lostOut, m) && !expense) ? r2(inc - expense) : null, known, ...(spent.known ? {} : { unspent: true }), ...(spent.until ? { spent_until: spent.until } : {}), ...(lostOut.length || lostIn.length ? { missing_out: sum(lostOut, m), missing_in: sum(lostIn, m), ...(bills.length ? { missing_bills: sum(bills, m) } : {}), ...(sum(unread(lostIn), m) ? { unread_in: sum(unread(lostIn), m) } : {}), ...(sum(unread(lostOut), m) ? { unread_out: sum(unread(lostOut), m) } : {}) } : {}) });
    }
    return out;
  },
});
dash.calc('cash_sum', {
  inputs: ['cash'],
  title: '12-month totals',
  description: 'Income and spending added up over the last 12 months, and savings over the months whose income is known (months = how many).',
  fn: (cash) => { const k = cash.filter((r) => r.known && r.saving != null); return [{ income: cash.reduce((s, r) => s + r.income, 0), expense: cash.reduce((s, r) => s + r.expense, 0), saving: k.length ? k.reduce((s, r) => s + r.saving, 0) : null, months: k.length }]; },
});
dash.calc('spend_now', {
  inputs: ['cash'],
  title: 'Spending the picked month vs last month',
  description: 'This month’s spending, last month’s, and the change between them.',
  fn: (cash) => {
    const a = cash[cash.length - 1], b = cash[cash.length - 2];
    return [{ month: a.month, spent: a.unspent ? null : a.expense, prev: b ? b.expense : null, change: b && b.expense && !a.unspent && !a.spent_until && !a.missing_out && !b.missing_out ? (a.expense - b.expense) / b.expense : null }];
  },
});
dash.calc('spend_cats', {
  inputs: ['transactions'],
  title: 'The picked month by category',
  description: 'This month’s spending split into the two biggest categories and everything else.',
  fn: (transactions) => {
    const cur = window.MNH.selMonth(), by = {};
    for (const t of transactions) if (t.date.slice(0, 7) === cur && t.category !== 'Investing') by[t.category || 'Other'] = (by[t.category || 'Other'] || 0) + t.amount;
    const he = window.ArnakText.cats;
    const all = Object.entries(by).sort((x, y) => y[1] - x[1]);
    const total = all.reduce((s, x) => s + x[1], 0);
    /* refunds can make a category larger than the whole, or less than nothing: then no share means anything */
    const part = (v) => (total > 0 && v >= 0 && !all.some((x) => x[1] > total + 0.005) ? v / total : null);
    const top = all.slice(0, 2).map(([c, v]) => ({ category: he[c] || c, amount: Math.round(v * 100) / 100, share: part(v) }));
    const rest = all.slice(2).reduce((s, x) => s + x[1], 0);
    if (rest > 0) top.push({ category: $t('common.everythingElse'), amount: Math.round(rest * 100) / 100, share: part(rest) });
    return top;
  },
});
dash.calc('earn_now', {
  inputs: ['income'],
  title: 'Income the picked month',
  description: 'All income logged this month, and how many payments.',
  fn: (income) => { const cur = window.MNH.selMonth(); const r = income.filter((t) => t.date.slice(0, 7) === cur); return [{ total: r.reduce((s, t) => s + t.amount, 0), count: r.length }]; },
});
dash.calc('income_now', {
  inputs: ['income'],
  title: 'The picked month’s payments',
  description: 'Each income row from this month.',
  fn: (income) => { const cur = window.MNH.selMonth(); return income.filter((t) => t.date.slice(0, 7) === cur).sort((a, b) => a.date.localeCompare(b.date)); },
});
dash.calc('earn_days', {
  inputs: ['income'],
  title: 'Income through the picked month',
  description: 'Income this month added up day by day.',
  fn: (income) => {
    const cur = window.MNH.selMonth(); let cum = 0; const out = [{ day: 1, cum: 0, amount: 0, from: '' }];
    for (const t of income.filter((t) => t.date.slice(0, 7) === cur).sort((a, b) => a.date.localeCompare(b.date))) { cum += t.amount; out.push({ day: Number(t.date.slice(8, 10)), cum, amount: t.amount, from: t.from }); }
    return out;
  },
});
dash.calc('bills', {
  inputs: ['subscriptions'],
  title: 'Upcoming subscription charges',
  description: 'Active subscriptions you pay for, soonest renewal first.',
  fn: (subscriptions) => subscriptions.filter((s) => s.status === 'Active').sort((a, b) => (a.next_renewal || '9').localeCompare(b.next_renewal || '9')),
});
dash.calc('due', {
  inputs: ['bills', 'upcoming'], soft: ['bills', 'upcoming'],
  title: 'Upcoming payments',
  description: 'What has to be paid, soonest first: the open payments of the Upcoming tab (money that only passes through is left out) and the active subscriptions. sub = the subscription. A subscription that is also written in Upcoming, for about the same day, is there once. When one of the two tabs could not be loaded, the other one alone.',
  fn: (bills, upcoming) => {
    const name = (s) => String(s).trim().toLowerCase(), day = (d) => (/^\d{4}-\d{2}-\d{2}$/.test(d) ? d : ''), subs = (bills || []).map((s) => ({ what: s.service, date: day(s.next_renewal), amount: s.price, sub: s })), near = (a, b) => !a || !b || Math.abs(Date.parse(a) - Date.parse(b)) <= 3 * 864e5;
    const open = (upcoming || []).filter((u) => u.status === 'Open' && u.dir !== 'In' && !window.ArnakAccounts.passes(u.what + ' ' + u.note, window.ARNAK_ME)).sort((a, b) => !day(a.date) - !day(b.date)).map((u) => {
      /* the same payment in both: what was written for this one time counts, and the subscription fills in what isn't there */
      const p = { what: u.what, date: day(u.date), amount: u.amount == null ? null : Math.abs(u.amount), sub: null }, i = subs.findIndex((s) => name(s.what) === name(p.what) && near(s.date, p.date)); if (i < 0) return p;
      const [s] = subs.splice(i, 1); return { ...p, what: s.what, date: p.date || s.date, amount: p.amount == null && !u.lost ? s.amount : p.amount };
    }), out = open.concat(subs); if (!out.length && !(bills && upcoming)) throw new Error('not loaded');
    return out.sort((a, b) => (a.date || '9').localeCompare(b.date || '9'));
  },
});
dash.calc('recent', {
  inputs: ['transactions'],
  title: 'Latest purchases',
  description: 'The seven most recent purchases up to the end of the picked month (investing left out).',
  fn: (transactions) => { const cur = window.MNH.selMonth(); return transactions.filter((t) => t.category !== 'Investing' && t.date.slice(0, 7) <= cur).sort((a, b) => b.date.localeCompare(a.date) || b.row - a.row).slice(0, 7); },
});
dash.calc('bank_now', {
  inputs: ['bank'],
  title: 'Latest account balance',
  description: 'The most recent row of the Bank tab that has a balance.',
  fn: (bank) => { const r = window.mnInOrder(bank.filter((b) => b.balance != null), bank); const l = r[r.length - 1]; return l ? [{ balance: l.balance, at: l.date + (l.time ? ' ' + l.time : ''), note: l.note }] : []; },
});
dash.calc('bank_head', {
  inputs: ['bank_now'],
  title: 'Bank balance',
  description: 'The balance at the top of the Bank page: the account of the Bank tab, or without one all bank accounts of the Accounts tab together. A card is not one. only: the key of the one account it is. partial: an account without a balance is not in it. wait: the other accounts are still on their way.',
  fn: ([b]) => {
    if (b) return [{ ...b, name: window.MN.bankName(), accounts: 1, partial: false, own: true, only: '' }]; const H = dash.data('holdings'); if (H.status === 'loading') return [{ balance: null, at: '', note: '', name: '', accounts: 0, partial: false, own: false, only: '', wait: true }];
    const l = (H.status === 'ok' ? H.data : []).filter((h) => h.kind === 'bank' && !window.ArnakImportCash.isCard(h)), known = l.filter((h) => h.value != null); if (!known.length) return [];
    return [{ balance: Math.round(known.reduce((s, h) => s + h.value, 0) * 100) / 100, at: '', note: '', name: l.length > 1 ? $t('common.bankAccounts', { n: l.length }) : l[0].name, accounts: l.length, partial: known.length < l.length || known.some((h) => (h.gone || []).length > 0), own: false, only: l.length === 1 ? l[0].key : '' }];
  },
});
dash.calc('bank_moves', {
  inputs: ['bank'],
  title: 'Account movements',
  description: 'Rows of the Bank tab with an amount, newest first.',
  fn: (bank) => window.mnInOrder(bank.filter((b) => b.amount != null), bank).reverse(),
});
/* every security in the Excellence account, open and closed (holdings.js): one place for the desktop, the phone and the assistant */
dash.calc('portfolio', {
  inputs: ['investments', 'live_prices', 'ledger', 'registry', 'st_positions', 'quotes', 'market', 'lots'],
  title: 'The Excellence account, security by security',
  description: 'Every holding, open and sold, built from the Ledger: units, price and where it came from, value, cost, average price, profit, dividends and fees.',
  /* the maths of the ledger, rates and funds is in shekels: with another currency only what is written in the Investments tab counts */
  fn: (investments, live, ledger, registry, statements, quotes, market, lots) => { const main = investments.filter((r) => window.ArnakAccounts.kind(r, window.ARNAK_ME) === 'main'); return [!window.ArnakText.home ? window.ArnakHoldings.written(main) : window.ArnakHoldings.build({ investments: main, live, ledger, registry, statements, quotes, market, lots })]; },
});
dash.calc('holdings', {
  inputs: ['investments', 'portfolio', 'bank_now', 'book'],
  title: 'Everything you own',
  description: 'Each holding with its last price, today’s change, value, cost, profit or loss and share of the total. Includes the bank balance.',
  fn: (investments, portfolio, bank_now, book) => window.mnHoldings(investments, portfolio, bank_now, book),
});
window.mnHoldings = (investments, portfolio, bank_now, book) => {
    const ret = (note) => { const m = /([\d.]+)%\s*yearly return/i.exec(note || ''); return m ? Number(m[1]) / 100 : null; };
    const row = (h) => ({ key: h.key, name: h.name, sub: h.sub, type: h.type, price: h.price, cur: h.cur, day: h.day, value: h.value, cost: h.cost, pl: h.pl, pl_pct: h.pl_pct, yearly: null, excellence: true, kind: 'main', cash: !!h.cash, color: h.color, symbol: h.symbol || '', at: h.priceFrom && h.priceFrom !== 'live' ? h.priceAt : null });
    const out = portfolio[0].open.map(row);
    const rest = window.ArnakAccounts.describe(investments, window.ARNAK_ME).filter((r) => r.kind !== 'main'), meet = book.length ? window.mnBookMeets(rest, book[0]) : null;
    for (const r of meet ? meet.rows : rest) out.push({ key: r.key, name: r.name, sub: r.sub, type: r.type, kind: r.kind, price: null, cur: '', day: null, value: r.value, cost: r.cost, pl: r.cost != null && r.value != null ? r.value - r.cost : null, pl_pct: r.cost ? (r.value - r.cost) / r.cost : null, yearly: ret(r.note), excellence: false, ...(r.gone ? { gone: r.gone } : {}), ...(r.instead ? { instead: r.instead } : {}) });
    if (meet) out.push(...window.mnBookRows(book).filter((a) => !meet.hide.has(a.key)), ...meet.gone.map((n) => ({ key: n, name: n, sub: '', type: '', kind: (book[0].retire || []).includes(n) ? 'pension' : 'invest', price: null, cur: '', day: null, value: null, cost: null, pl: null, pl_pct: null, yearly: null, excellence: false })));
    const b = bank_now && bank_now[0];
    if (b) out.push({ key: 'bank', name: $t('common.bank2'), sub: window.MN.bankName(), type: $t('data.checkingAccount'), kind: 'bank', price: null, cur: '', day: null, value: b.balance, cost: null, pl: null, pl_pct: null, yearly: null, excellence: false });
    else if (meet && book[0].bank) out.push({ key: 'bank', name: $t('common.bank2'), sub: '', type: $t('data.checkingAccount'), kind: 'bank', price: null, cur: '', day: null, value: null, cost: null, pl: null, pl_pct: null, yearly: null, excellence: false });          // the list of accounts has the Bank tab's account, and that tab has no balance
    const total = out.reduce((s, x) => s + (x.value || 0), 0);
    for (const x of out) x.weight = total ? (x.value || 0) / total : 0;
    return out;
};
/* everything owned less what is owed, and the names of what has no value */
window.mnTally = (holdings, debts) => {
    const has = holdings.filter((x) => x.value != null);
    const missing = holdings.filter((x) => x.value == null).map((x) => x.name);
    if (!holdings.some((x) => x.kind === 'bank') && !window.ArnakFirst.on()) missing.push($t('common.bank2'));          // from the Bank tab, or a bank account of the Accounts tab
    for (const t of ['Ledger', 'Statement positions']) { const n = ((window.mnUnread || {})[t] || []).length; if (n) missing.push(t + ' · ' + $t('data.rowsNotRead', { n })); }
    for (const x of holdings) if (x.value != null) missing.push(...(x.gone || [])); for (const d of debts) if (d.base == null) missing.push(d.name); else { if (d.stale) missing.push($t('data.oldDebt', { x: d.name, date: d.date })); if (d.twice) missing.push($t('data.maybeTwice', { x: d.name })); }
    const owned = has.length ? has.reduce((s, x) => s + x.value, 0) : null, owed = debts.reduce((s, d) => s + (d.base || 0), 0);
    return { owned, owed, total: owned == null ? null : owned - owed, missing };
};
dash.calc('worth', {
  inputs: ['holdings', 'portfolio_history', 'debts'],
  title: 'Total worth',
  description: 'Everything owned added up (owned), less what is owed (debts, from the Debts tab), the Excellence account alone, and its change since the last monthly statement.',
  fn: (holdings, portfolio_history, debts) => {
    const { owned, owed, total, missing } = window.mnTally(holdings, debts);
    const exc = holdings.filter((x) => x.excellence).reduce((s, x) => s + (x.value || 0), 0), inv = holdings.filter((x) => x.excellence && x.value == null).map((x) => x.name);
    const last = portfolio_history[portfolio_history.length - 1];
    return [{ total, ...(debts.length ? { owned, debts: owed } : {}), complete: missing.length === 0, missing, missing_inv: inv, excellence: exc, last_report: last ? last.value : null, last_date: last ? last.date : null, change: (() => {
      if (!last || !last.value || inv.length || !window.ArnakText.home) return null; const today = $today(), d0 = String(last.date).slice(0, 10);
      /* money moved in or out since then isn't a gain or a loss */
      const f = ((window.ArnakDeposits && window.ArnakDeposits.list()) || []).filter((r) => r.d > d0 && r.d <= today).map((r) => ({ date: r.d, amount: r.a }));
      return f.length && today > d0 ? window.ArnakInvest.dietz(last.value, exc, f, d0, today) : (exc - last.value) / last.value;
    })() }];
  },
});
dash.calc('pf_line', {
  inputs: ['portfolio_history', 'worth', 'price_history', 'lots', 'live_prices', 'ledger', 'st_positions', 'market', 'registry'],
  title: 'Excellence account over time',
  description: 'Month-end values from the statements, filled in day by day from the daily closes (units held × price, trades as cash), each month bent to land exactly on the statement value; ends at today’s value from live prices.',
  fn: (portfolio_history, worth, price_history, lots, live_prices, ledger, st_positions, market, registry) => {
    if (!window.ArnakText.home) return [];
    const today = $today();
    const anchors = portfolio_history.map((r) => ({ date: String(r.date).slice(0, 10), value: r.value })).sort((x, y) => (x.date < y.date ? -1 : 1));
    const w = worth && worth[0];
    if (w && w.excellence && !(w.missing_inv || []).length) anchors.push({ date: today, value: w.excellence, now: true });
    const out = anchors.map((r) => ({ date: r.date, value: r.value, now: !!r.now }));
    // daily prices, forward-filled by date
    const full = ledger.length && st_positions.length && market.length >= 20, IV = window.ArnakInvest;
    const px = {}, days = new Set();
    for (const r of price_history) { const t = window.mnTicker(r, live_prices); if (t) { (px[t] ??= {})[r.date] = r.close; days.add(r.date); } }
    const dlist = full ? market.map((r) => r.date).filter((d) => d <= today).sort() : [...days].sort();
    if (dlist.length < 20 || anchors.length < 2) return out;
    /* without a Ledger: what the Lots tab says was held × its daily price. A holding without prices, or without a dollar rate, is left to the month-end values: no price and no rate is made up */
    const usd = live_prices.find((x) => /USD\/ILS/i.test(x.name)), fx = usd && usd.value > 0 ? usd.value : null, line = {};
    const ff = (t) => { let last = null; const m = {}; for (const d of dlist) { if (px[t][d] != null) last = px[t][d]; m[d] = last; } return m; };
    for (const l of full ? [] : lots) {
      const s = window.ArnakHoldings.symbolOf(l.holding) || window.ArnakHoldings.symbolOf((live_prices.find((x) => x.currency && x.name.split(' ')[0] === String(l.holding).split(' ')[0]) || {}).name); if (!s || s in line) continue;
      const h = live_prices.find((x) => x.currency && window.ArnakHoldings.symbolOf(x.name) === s), follows = h && h.currency === 'ILS' && px[h.source] ? ff(h.source) : null, end = follows && follows[dlist[dlist.length - 1]];
      line[s] = px[s] && fx ? [ff(s), fx] : follows && h.price && end ? [follows, h.price / end] : null;
    }
    // units held and cash moved by trades, by date
    const tr = (full ? [] : lots).map((l) => ({ date: String(l.date).slice(0, 10), p: window.ArnakHoldings.symbolOf(l.holding), a: String(l.action || ''), u: Number(l.units) || 0, ils: Number(l.total_ils) || 0 })).filter((t) => line[t.p]).sort((x, y) => (x.date < y.date ? -1 : 1));
    const worthOn = (d, q) => { let v = 0; for (const t of tr) { if (t.date > d) break; v += (/sell/i.test(t.a) ? -1 : 1) * t.u * (line[t.p][0][q] || 0) * line[t.p][1]; if (/buy/i.test(t.a)) v -= t.ils; else if (/sell/i.test(t.a)) v += t.ils; } return v; };
    const near = (d) => { let best = null; for (const x of dlist) { if (x <= d) best = x; else break; } return best; };
    /* for the "with deposits" view: deposits and withdrawals land on their own day as a step */
    const DEP = ((window.ArnakDeposits && window.ArnakDeposits.list()) || []).map((r) => ({ d: String(r.d).slice(0, 10), a: Number(r.a) || 0 }));
    let model = (d) => { const q = near(d); return q && tr.length ? worthOn(q, q) : null; }, first = '';
    if (full) {
      /* with a ledger: everything held on the day (sold holdings too) × that day's price × that day's dollar rate, plus cash; money moved in or out is taken off again, as above */
      const col = (s) => market.filter((r) => r[s] != null).map((r) => [r.date, r[s]]).sort((x, y) => (x[0] < y[0] ? -1 : 1)), P = {}, shape = col('SPY');
      const newest = st_positions.reduce((m, r) => (r.date > m ? r.date : m), ''), proxied = (s) => { const r = registry.find((x) => x.symbol === s); return !r || !st_positions.some((x) => x.symbol === s && x.date === newest && x.units) || !!window.ArnakHoldings.source(r.source, s, 'ILS').proxy; };
      for (const s of new Set(ledger.map((e) => e.symbol))) if (s && market.some((r) => r[s] != null)) P[s] = col(s);
      for (const s of new Set(st_positions.filter((r) => r.currency === 'ILS' && r.units && r.symbol !== 'USD').map((r) => r.symbol))) { const f = IV.fundSeries(shape, st_positions.filter((r) => r.symbol === s && r.units).map((r) => [r.date, r.price]).sort((x, y) => (x[0] < y[0] ? -1 : 1))); if (f) { const end = st_positions.reduce((m, r) => (r.symbol === s && r.units && r.date > m ? r.date : m), ''); P[s] = proxied(s) ? f : f.filter((x) => x[0] <= end).concat(f.length ? dlist.filter((d) => d > end).map((d) => [d, f.filter((x) => x[0] <= end).pop()[1]]) : []); } }      // a fund that follows nothing known stays at its last statement price
      const V = new Map(IV.valueLine(ledger, P, col('USDILS'), dlist, window.ArnakHoldings.rates(market, [], []))), F = IV.flows(ledger); first = ledger.reduce((m, e) => (e.date < m ? e.date : m), '9999');
      model = (d) => { const q = near(d); if (!q || d < first) return null; const v = V.get(q); return v == null ? null : v - F.reduce((s, r) => (r.date <= q ? s + r.amount : s), 0); };
    }
    const depIn = (a, b) => DEP.reduce((s, r) => (r.d > a && r.d <= b ? s + r.a : s), 0);
    const dayBefore = (d) => new Date(Date.parse(d + 'T00:00:00Z') - 864e5).toISOString().slice(0, 10);
    const daily = [];
    for (let i = 0; i < anchors.length - 1; i++) {
      const A = anchors[i], B = anchors[i + 1];
      let mA = model(A.date), mB = model(B.date); const hasM = mA != null && mB != null; if (!hasM) { mA = 0; mB = 0; }
      const span = (Date.parse(B.date) - Date.parse(A.date)) || 1, gapJ = B.value - (A.value + mB - mA + depIn(A.date, B.date)), gapS = B.value - (A.value + mB - mA);
      const days = new Set(hasM ? dlist.filter((d) => d > A.date && d < B.date) : []);
      for (const r of DEP) if (r.d > A.date && r.d <= B.date) { const p = dayBefore(r.d); if (p > A.date) days.add(p); if (r.d < B.date) days.add(r.d); }
      if (!hasM && days.size === 0) continue;
      for (const d of days) {
        const m = hasM ? model(d) : 0; if (m == null) continue;
        const f = (Date.parse(d) - Date.parse(A.date)) / span;
        /* value: the usual smooth line (deposits spread over the month); vj: deposits as a jump on their day */
        daily.push({ date: d, value: A.value + (m - mA) + gapS * f, vj: A.value + (m - mA) + depIn(A.date, d) + gapJ * f, now: false, daily: hasM });
      }
    }
    return out.concat(daily).sort((x, y) => (x.date < y.date ? -1 : x.date > y.date ? 1 : 0));
  },
});
dash.calc('unusual', {
  inputs: ['transactions'], pure: true,
  title: 'Unusual purchases',
  description: 'Purchases worth a second look: much bigger than usual for their category (3x the median and at least a smallest amount that fits the currency, ARNAK_ME.limits; trips and subscriptions are not flagged for size), the same merchant and amount twice within 3 days, or a subscription whose price moved more than 10%. A purchase whose Flag column says OK is never listed.',
  fn: (transactions) => {
    const tx = transactions.filter((t) => t.category !== 'Investing').sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
    const LIMIT = window.ArnakAccounts.limits(tx.map((t) => t.amount), window.ARNAK_ME, window.ArnakText.currency);
    const out = [], seen = new Set();
    const add = (t, kind, reason) => { if (seen.has(t.row) || /^(ok|תקין)\b/i.test(String(t.flag || '').trim())) return; seen.add(t.row); out.push({ row: t.row, date: t.date, merchant: t.merchant, amount: t.amount, kind, reason }); };
    const at = tx.map((t) => Date.parse(t.date));      // each date read once: this loop looks back three days from every purchase
    const nis = (v) => window.ArnakText.sign + Math.round(v).toLocaleString('en-US');
    for (let i = 0; i < tx.length; i++) { const t = tx[i]; if (!(t.amount >= LIMIT.repeat)) continue; for (let j = i - 1; j >= 0 && Math.abs(at[j] - at[i]) <= 3 * 864e5; j--) { const u = tx[j]; if (u.merchant === t.merchant && Math.abs(u.amount - t.amount) < 0.01) { add(t, 'double', $t('data.possiblyChargedTwiceSameAmount', { x: window.ArnakText.short(u.date) })); break; } } }
    const key = (m) => String(m).toLowerCase().replace(/[^a-z\u0590-\u05ff]+/g, ' ').trim().split(' ')[0] || String(m);
    const subs = {};
    for (const t of tx) { if (t.category !== 'Subscriptions' || !(t.amount > 0)) continue; const list = (subs[key(t.merchant)] ??= []); let prev = null; for (let j = list.length - 1; j >= 0; j--) { const r = t.amount / list[j].amount; if (r >= 0.5 && r <= 2) { prev = list[j]; break; } } if (prev && Math.abs(t.amount / prev.amount - 1) > 0.1) add(t, 'price', $t('data.priceChanged', { amount: nis(prev.amount), amount2: nis(t.amount) })); list.push(t); }
    const byCat = {}; for (const t of tx) if (t.amount > 0) (byCat[t.category] ??= []).push(t.amount);
    const med = (a) => { const s = [...a].sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; }, mid = {};      // each category's median once, not once per purchase
    for (const t of tx) { const list = byCat[t.category]; if (!list || list.length < 5 || !(t.amount > 0) || t.category === 'Travel' || t.category === 'Subscriptions') continue; const m = (mid[t.category] ??= med(list)); if (t.amount >= Math.max(LIMIT.unusual, 3 * m)) add(t, 'big', $t('data.aUsualPurchaseInThis', { x: Math.round(t.amount / m), amount: nis(m) })); }
    return out.sort((a, b) => b.date.localeCompare(a.date));
  },
});
dash.calc('alerts', {
  inputs: ['unusual', 'upcoming', 'bills', 'transactions', 'income'],
  title: 'Alerts',
  description: 'The owner\'s own dated alerts (ARNAK_ME.alerts), unusual purchases from the last 60 days, open expected payments that are overdue or due within 30 days (money that only passes through, ARNAK_ME.passThrough, is left out), and subscription renewals in the next 7 days.',
  fn: (unusual, upcoming, bills) => {
    for (const id of ['bank', 'income', 'transactions']) dash.data(id);          // read first: what they can't read is said below (mnUnread). Not an input, so that a tab that fails doesn't take the other alerts with it
    const today = $today();
    const dd = (d) => Math.round((Date.parse(d) - Date.parse(today)) / 864e5);
    const out = [];
    for (const u of upcoming) if (u.status === 'Open' && u.dir !== 'In' && !window.ArnakAccounts.passes((u.what || '') + ' ' + (u.note || ''), window.ARNAK_ME)) { const ok = /^\d{4}-\d{2}-\d{2}$/.test(u.date); if (!ok || dd(u.date) <= 30) out.push({ key: 'u' + u.row, kind: ok && dd(u.date) < 0 ? 'due' : 'info', title: u.what, sub: ok ? (dd(u.date) < 0 ? $t('data.overdue', { x: u.date }) : $t('data.due', { x: u.date })) : $t('data.noDate'), amount: u.amount, date: u.date || '9999' }); }
    for (const b of bills) if (/^\d{4}-\d{2}-\d{2}$/.test(b.next_renewal) && dd(b.next_renewal) >= 0 && dd(b.next_renewal) <= 7) out.push({ key: 's' + b.service, kind: 'info', title: $t('data.subscriptionRenews', { x: b.service }), sub: $t('data.on', { x: b.next_renewal }), amount: b.price, date: b.next_renewal });
    for (const x of unusual) if (dd(x.date) >= -60) out.push({ key: 'x' + x.row, kind: 'warn', title: x.merchant, sub: x.reason + ' · ' + x.date, amount: x.amount, date: x.date });
    /* fixed personal alerts (ARNAK_ME.alerts): each shows once its 'from' date has passed */
    for (const a of (window.ARNAK_ME.alerts || [])) if (today >= a.from) out.push(Object.assign({ amount: null }, a.alert));
    /* rows left out because their date or amount can't be read: said, never silent */
    for (const [tab, list] of Object.entries(window.mnUnread)) if (list.length) out.push({ key: 'r' + tab + list.length, kind: 'warn', title: $t('data.rowsNotRead', { n: list.length }), sub: tab + ' · ' + list.slice(0, 5).join(', ') + (list.length > 5 ? '…' : ''), amount: null, date: today });
    for (const b of window.mnUnsure()) out.push({ key: 'm' + b.row, kind: 'warn', title: $t('data.unsureTransfer'), sub: b.what + ' · ' + String(b.date).slice(0, 10), amount: b.amount, date: String(b.date).slice(0, 10) });
    for (const i of [...window.mnBookIssues(), ...window.mnBillIssues()]) out.push({ key: 'b' + (i.tab || i.why) + (i.tab2 ? i.rows[0] + i.n : i.rows.length), kind: 'warn', title: i.tab ? $t('data.rowsLeftOut', { n: i.rows.length }) : $t(i.text, { n: i.n }), sub: (i.tab || i.tab2 || 'Activity') + ' · ' + i.rows.slice(0, 5).join(', ') + (i.rows.length > 5 ? '…' : ''), amount: null, date: today, ...(i.why === 'cash_no_rate' ? { go: 'rates' } : {}) });
    const rank = { due: 0, warn: 1, info: 2 };
    return out.sort((a, b) => rank[a.kind] - rank[b.kind] || a.date.localeCompare(b.date));
  },
});
dash.calc('buy_months', {
  inputs: ['spent_rows'], pure: true,
  title: 'Months with spending',
  description: 'Every month that has purchases or money that left the bank directly, newest first, with how many and how much.',
  fn: (rows) => { const m = {}; for (const t of rows) { const k = t.date.slice(0, 7); const x = (m[k] ??= { month: k, count: 0, total: 0 }); x.count++; x.total += t.amount; } return Object.values(m).sort((a, b) => b.month.localeCompare(a.month)); },
});
dash.calc('year_months', {
  inputs: ['transactions'],
  title: 'Months in the picked period',
  description: 'The months the year page covers: the last 12, or January to December of the year picked (up to this month).',
  fn: () => window.MNH.yearMonths().map((month) => ({ month })),
});
/* everything that was spent, one row each: the purchases, and what left the bank directly (rent, a standing order), as in "Money in and out per month". A bank line has no category of its own */
dash.calc('spent_rows', {
  inputs: ['transactions', 'income', 'bank'],
  title: 'Everything spent, row by row',
  description: 'Purchases without Investing, and money that left the bank directly (direct: true; category Other). Together they are the spending of calc cash.',
  fn: (transactions, income, bank) => { const F = window.mnFlows(transactions, income, bank); return F.direct.length ? F.cards.concat(F.direct.map((b) => ({ row: -b.row, date: String(b.date).slice(0, 10), merchant: b.what || '', what: b.note || '', amount: b.amount, category: 'Other', card: '', flag: '', direct: true }))) : F.cards; },
});
dash.calc('year_cats', {
  inputs: ['year_months', 'spent_rows'],
  title: 'Spending per category in the picked period',
  description: 'The picked period (last 12 months or a calendar year), added up by category, without Investing. With what left the bank directly.',
  fn: (year_months, transactions) => {
    const months = new Set(year_months.map((r) => r.month)); const m = {};
    for (const t of transactions) if (months.has(t.date.slice(0, 7)) && t.category !== 'Investing') m[t.category || 'Other'] = (m[t.category || 'Other'] || 0) + t.amount;
    return Object.entries(m).map(([category, total]) => ({ category, total: Math.round(total * 100) / 100 })).sort((a, b) => b.total - a.total);
  },
});
dash.calc('year_summary', {
  inputs: ['year_months', 'spent_rows'],
  title: 'The picked period in numbers',
  description: 'Total spent (without Investing), Travel and Hobbies totals, and the average everyday month (without Travel and Subscriptions, leaving out the running month and months with no everyday spending).',
  fn: (year_months, transactions) => {
    const months = year_months.map((r) => r.month), set = new Set(months), cur = window.MNH.thisMonth();
    const tx = transactions.filter((t) => set.has(t.date.slice(0, 7)) && t.category !== 'Investing');
    const sum = (f) => tx.filter(f).reduce((s, t) => s + t.amount, 0);
    const total = sum(() => true), travel = sum((t) => t.category === 'Travel'), hob = sum((t) => t.category === 'Hobbies');
    const ev = months.filter((m) => m !== cur).map((m) => tx.filter((t) => t.date.slice(0, 7) === m && t.category !== 'Travel' && t.category !== 'Subscriptions').reduce((s, t) => s + t.amount, 0)).filter((v) => v > 0);
    return [{ total, travel, hobbies: hob, travel_share: total > 0 && travel >= 0 && travel <= total ? travel / total : null, avg_everyday: ev.length ? ev.reduce((a, b) => a + b, 0) / ev.length : null }];
  },
});
/* one shop under its different spellings → [key, name] */
window.mnMerchant = (m) => { const name = m.replace(/^(sq\*|wl \*|cko\*|bkg\*)/i, '').replace(/[\s*#-]*\d[\d\s]*$/, '').replace(/\s*\(.*\)$/, '').trim() || m; return [name.toLowerCase().replace(/steamgames\.com|steam purchase/, 'steam'), name]; };
dash.calc('top_merchants', {
  inputs: ['year_months', 'spent_rows'],
  title: 'Top merchants in the picked period',
  description: 'Purchases in the picked period grouped by merchant (payment prefixes and branch names removed), biggest first, with the category of each.',
  fn: (year_months, transactions) => {
    const set = new Set(year_months.map((r) => r.month)), m = {};
    for (const t of transactions) {
      if (!set.has(t.date.slice(0, 7)) || t.category === 'Investing') continue;
      const [k, name] = window.mnMerchant(t.merchant);
      const x = (m[k] ??= { merchant: k === 'steam' ? 'Steam' : name, total: 0, count: 0, category: t.category }); x.total += t.amount; x.count += 1;
    }
    return Object.values(m).sort((a, b) => b.total - a.total).slice(0, 30).map((r) => ({ ...r, total: Math.round(r.total * 100) / 100 }));
  },
});
dash.calc('subs_summary', {
  inputs: ['subscriptions'],
  title: 'Fixed subscriptions',
  description: 'Monthly cost of active subscriptions, each by how often it is paid (yearly ones divided by 12), times 12 for the year. missing (only when there are any) = how many are left out because the price, how often it is paid, or whether it is still paid (Status) isn\'t clear, and which = their names: then the total is partial, and null when none is known.',
  fn: (subscriptions) => { const act = subscriptions.filter((s) => s.status === 'Active'), known = act.filter((s) => s.per_month != null), which = subscriptions.filter((s) => (s.status === 'Active' ? s.per_month == null : window.mnPays(s.status) === 'unclear')).map((s) => s.service), missing = which.length, pm = missing && !known.length ? null : known.reduce((a, s) => a + s.per_month, 0); return [{ per_month: pm, per_year: pm == null ? null : pm * 12, active: act.length, ...(missing ? { missing, which } : {}) }]; },
});
dash.calc('ins_summary', {
  inputs: ['insurance'],
  title: 'Insurance totals',
  description: 'Monthly premiums on the Insurance tab added up, and times 12. missing (only when there are any) = policies without a price, and which = their names: then the total is partial, and null when none has one.',
  fn: (insurance) => { const known = insurance.filter((r) => r.per_month != null), which = insurance.filter((r) => r.per_month == null).map((r) => r.policy), missing = which.length, pm = missing && !known.length ? null : known.reduce((a, r) => a + r.per_month, 0); return [{ per_month: pm, per_year: pm == null ? null : pm * 12, policies: insurance.length, ...(missing ? { missing, which } : {}) }]; },
});
dash.calc('pension_rows', {
  inputs: ['investments', 'book'],
  title: 'Pension and savings funds',
  description: 'Pension, provident, study and other long-term savings, the same ones the net worth counts: those on the Investments tab (accounts.js decides), with the fee and yearly return written in the note, and the accounts of the Accounts tab under retirement. gone = what is uncertain in a value.',
  fn: (investments, book) => {
    const rest = window.ArnakAccounts.describe(investments, window.ARNAK_ME).filter((r) => r.kind !== 'main'), meet = book.length ? window.mnBookMeets(rest, book[0]) : null;
    const out = (meet ? meet.rows : rest).filter((r) => r.kind === 'pension').map((r) => {
      const fee = /Fee\s*([\d.]+)%/i.exec(r.note || ''), ret = /([\d.]+)%\s*yearly return/i.exec(r.note || '');
      return { account: r.account, key: r.key, name: r.long, type: r.written, value: r.value, updated: r.updated, fee: fee ? Number(fee[1]) / 100 : null, yearly: ret ? Number(ret[1]) / 100 : null, lower: /could be lowered|high for your salary/i.test(r.note || ''), inactive: /inactive|לא פעיל/i.test(r.written), ...(r.gone && r.gone.length ? { gone: r.gone } : {}) };
    });
    if (meet) for (const r of window.mnBookRows(book)) if (r.kind === 'pension' && !meet.hide.has(r.key)) {
      /* its date: of the typed value, or of the oldest price in it; movements alone are as new as the last one. The key never opens the page of a fund of the Investments tab that is called the same */
      const a = book[0].accounts.find((x) => x.id === r.key), at = a.holdings.map((h) => h.priceAt).filter(Boolean).sort()[0] || (a.detail === 'movements' ? a.flows.map((x) => x.date).sort().pop() : a.at) || '';
      out.push({ account: a.name, key: ['harel', 'menora', 'study'].includes(a.id) ? 'book-' + a.id : a.id, name: a.name, type: a.type, value: a.value, updated: at, fee: null, yearly: null, lower: false, inactive: false, own: true, ...(r.gone.length ? { gone: r.gone } : {}) });
    }
    if (meet) for (const n of meet.gone) if ((book[0].retire || []).includes(n)) out.push({ account: n, key: n, name: n, type: '', value: null, updated: '', fee: null, yearly: null, lower: false, inactive: false, own: true });
    return out;
  },
});
dash.calc('pension_sum', {
  inputs: ['pension_rows'],
  title: 'Pension and savings total',
  description: 'The pension and savings funds added up, and the latest update date among them. missing (only when there are any) = the names of those without a value, or with an uncertain one: then the total is partial, and null when none has a value.',
  fn: (pension_rows) => { const known = pension_rows.filter((r) => r.value != null), missing = pension_rows.flatMap((r) => (r.value == null ? [r.name] : r.gone || [])); return [{ total: pension_rows.length && !known.length ? null : known.reduce((s, r) => s + r.value, 0), updated: known.map((r) => r.updated).filter(Boolean).sort().pop() || '', ...(missing.length ? { missing } : {}) }]; },
});
dash.calc('trades_all', {
  inputs: ['ledger', 'lots', 'portfolio'],
  title: 'Every trade',
  description: 'Every buy, sale and transfer in the Excellence account, oldest first, from the Ledger (from the Lots tab when there is no Ledger).',
  fn: (ledger, lots, portfolio) => { if (!window.ArnakText.home) return []; const nm = {}; for (const h of portfolio[0].closed.concat(portfolio[0].dust, portfolio[0].open)) if (h.symbol) nm[h.code || h.symbol] = nm[h.symbol] = h; return window.ArnakHoldings.trades(ledger, lots).map((t) => { const h = nm[t.id] || nm[t.symbol]; return { ...t, key: h && h.key || null, name: h ? h.name : t.symbol }; }); },
});
dash.calc('trades', {
  inputs: ['trades_all'],
  title: 'Latest trades',
  description: 'The four most recent buys, sells and transfers in the Excellence account.',
  fn: (trades_all) => trades_all.slice().reverse().slice(0, 4),
});

;
/* Arnak · the figures of the app as short tables an AI can read a part of. Every figure comes from the app's own calculations (dash, mnFlows, mnReturns); here they are only laid out.
   Returns { tabs: { name: rows }, counted: {...} }. An unknown figure is the word "unknown", never 0 and never empty. */
function arnakAnswers_(answers, absent) {
  var A = window.ArnakData, k, D = function (id) { var d = dash.data(id); if (d.status !== 'ok') throw new Error(id + ': ' + d.status + ' ' + (d.message || '')); return d.data; };
  for (k in A.sources) { if (answers[k]) A.answers[k] = { values: answers[k] }; else A.errors[k] = 'no_tab'; }
  window.MN = Object.assign(window.MN || {}, { bankName: function () { return window.ARNAK_ME.bankName || 'Bank'; }, dayHe: function (d) { return d; } });
  dash.setParams({});
  var U = 'unknown', r2 = function (v) { return v == null || !isFinite(v) ? U : Math.round(v * 100) / 100; }, pc = function (v) { return v == null || !isFinite(v) ? U : Math.round(v * 1e4) / 100 + '%'; };
  var today = $today(), cur = window.ArnakText.currency, tx = D('transactions'), inc = D('income'), bank = D('bank'), F = window.mnFlows(tx, inc, bank), worth = D('worth')[0], holds = D('holdings'), bk = D('book')[0] || null;
  var age = function (d) { return d ? Math.round((Date.parse(today) - Date.parse(String(d).slice(0, 10))) / 864e5) : null; }, newest = function (l) { return l.reduce(function (m, r) { var d = String(r.date).slice(0, 10); return d > m && d <= today ? d : m; }, ''); };

  /* rows that can't be read (an amount in another currency, a broken date): never counted as 0, and said wherever they would have counted */
  var lost = []; [['Transactions', 'transactions', 'out'], ['Bank', 'bank', 'out'], ['Income', 'income', 'in']].forEach(function (x) { ((window.mnUnread || {})[x[0]] || []).forEach(function (n) { var r = (answers[x[1]] || [])[n - 1] || [], d = String(window.mnDay(r[0]) || '').slice(0, 10); lost.push({ tab: x[0], row: n, way: x[2], date: d, text: r.filter(function (c) { return c !== '' && c != null; }).slice(0, 4).join(' ') }); }); });
  var short = function (way, p) { var n = lost.filter(function (l) { return (!way || l.way === way) && !l.date; }).length + window.mnLost('spending').concat(window.mnLost('income')).filter(function (x) { return x.why === 'unread' && !x.about && (!way || (way === 'in') === (x.kind === 'income')) && x.date.slice(0, p.length) === p; }).length; return n ? 'PARTIAL, without ' + n + (n === 1 ? ' row' : ' rows') + ' that can\'t be read or are unclear; ' : ''; };

  /* payments whose day has no exchange rate, and paid card bills whose purchases were never added: in no total */
  var out = window.mnLost('spending').concat(window.mnLost('income')).filter(function (x) { return x.why !== 'unread'; }), open = window.mnBillsOpen(), many = function (n, one, more) { return n + (n === 1 ? one : more); };
  var gone = function (way, p) { var l = out.filter(function (x) { return (!way || (way === 'in') === (x.kind === 'income')) && x.date.slice(0, p.length) === p; }), n = l.filter(function (x) { return x.why !== 'bill'; }).length, b = l.filter(function (x) { return x.why === 'bill'; }).map(function (x) { return x.id; }).filter(function (x, i, a) { return a.indexOf(x) === i; }).length; return (n ? 'PARTIAL, without ' + many(n, ' payment', ' payments') + ' without an exchange rate; ' : '') + (b ? 'PARTIAL, ' + many(b, ' card bill was', ' card bills were') + ' paid but the purchases of that card were never added; ' : ''); };
  var said = short; short = function (way, p) { return said(way, p) + gone(way, p); };

  /* every line that counts as spending, in order of date */
  var lines = F.cards.map(function (t) { return [t.date.slice(0, 10), t.merchant, t.what, t.amount, t.category || 'Other', t.card ? 'card ' + t.card : '', t.flag]; })
    .concat(F.direct.map(function (b) { return [String(b.date).slice(0, 10), b.what, b.note, b.amount, 'Straight from the bank', 'bank', '']; })).sort(function (a, b) { return a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0; });
  var P = [['Date', 'Paid to', 'What', 'Amount', 'Category', 'Paid by', 'Note']].concat(lines), at = {};
  lines.forEach(function (l, i) { var m = l[0].slice(0, 7); (at[m] = at[m] || [i + 2, 0])[1] = i + 2; });

  /* months: the app's own monthly figures, a year at a time */
  var months = Object.keys(at).concat(inc.map(function (r) { return r.date.slice(0, 7); })).filter(function (m, i, l) { return l.indexOf(m) === i && m <= today.slice(0, 7); }).sort(), cash = {}, last = months[months.length - 1];
  for (var m = last; m && months.length && m >= months[0]; m = window.MNH.shift(m, -12)) { dash.setParams({ month: m }); D('cash').forEach(function (r) { cash[r.month] = r; }); }
  dash.setParams({});
  var cats = lines.reduce(function (s, l) { s[l[4]] = (s[l[4]] || 0) + l[3]; return s; }, {}), names = Object.keys(cats).sort(function (a, b) { return cats[b] - cats[a]; });
  var M = [['Month', 'Income', 'Spending', 'Saved', 'Whole month?', 'Its lines'].concat(names)].concat(months.slice().reverse().map(function (m) {
    var c = cash[m], by = {}; lines.forEach(function (l) { if (l[0].slice(0, 7) === m) by[l[4]] = (by[l[4]] || 0) + l[3]; });
    var left = window.mnLeft(c, F.income(m)); return [m, c.income || left.why !== 'none' ? r2(c.missing_in && !c.income ? null : c.income) : U, r2((c.missing_out || c.unspent) && !c.expense ? null : c.expense), r2(left.v), short('', m) + (c.unspent ? 'NOTHING RECORDED YET; ' : c.spent_until ? 'PARTIAL, an account was added only up to ' + c.spent_until + '; ' : '') + (left.why === 'none' ? 'NO INCOME RECORDED: saved is only the spending, as a loss; ' : left.why === 'part' ? 'PARTIAL, income recorded for a part of the month; ' : '') + (m === today.slice(0, 7) ? 'no, up to ' + today : 'yes'), at[m] ? 'AskLines!A' + at[m][0] + ':G' + at[m][1] : 'none'].concat(names.map(function (n) { return r2(by[n] || 0); }));
  }));

  /* who was paid, over all months */
  var who = {}; lines.forEach(function (l) { var k = l[1] + '|' + l[4], o = who[k] = who[k] || { name: l[1], n: 0, sum: 0, first: l[0], cat: l[4], list: [] }; o.n++; o.sum += l[3]; o.last = l[0]; o.list.push([l[0], l[3]]); });
  var W = Object.keys(who).map(function (k) { return who[k]; }).sort(function (a, b) { return b.sum - a.sum; }), year = today.slice(0, 4);
  var S = [['Paid to', 'Category', 'Times', 'Total', 'This year', 'First', 'Last']].concat(W.map(function (o) { return [o.name, o.cat, o.n, r2(o.sum), r2(o.list.reduce(function (s, x) { return s + (x[0].slice(0, 4) === year ? x[1] : 0); }, 0)), o.first, o.last]; }));

  /* trips: only what the owner put under Travel or marked as a trip. Meals and fares of those days may be missing here: they are in the month's lines */
  var T = [['Date', 'Paid to', 'What', 'Amount', 'Category', 'Paid by', 'Note']].concat(lines.filter(function (l) { return l[4] === 'Travel' || /\btrip\b|טיול|נסיעה/i.test(l[6]); }));

  /* what repeats: the owner's list of subscriptions, and payments made once a month in at least three of the last four months */
  var same = function (a, b) { return String(a).trim().toLowerCase() === String(b).trim().toLowerCase(); }, subs = D('subscriptions'), R = [['What', 'Kind', 'A month', 'A year', 'Status', 'Next or last date', 'Price before', 'Price now', 'Price changed']], four = [0, -1, -2, -3].map(function (k) { return window.MNH.shift(today.slice(0, 7), k); }), reg = [];
  subs.forEach(function (s) {
    var mine = W.filter(function (w) { return same(w.name, s.service); }), o = mine.filter(function (w) { return w.list[w.n - 1][1] === s.price; })[0] || mine.sort(function (a, b) { return b.n - a.n; })[0], ch = ['', '', 'no purchases found'];
    if (o) { var i = o.list.length - 1; while (i > 0 && o.list[i - 1][1] === o.list[i][1]) i--; ch = i > 0 ? [o.list[i - 1][1], o.list[i][1], (o.list[i][1] > o.list[i - 1][1] ? 'up on ' : 'down on ') + o.list[i][0]] : ['', o.list[0][1], 'no']; }
    reg.push([s.service, 'subscription', r2(s.per_month), s.per_month == null ? U : r2(s.per_month * 12), s.status || U, s.next_renewal || (o ? o.last : '')].concat(ch));
  });
  W.forEach(function (o) {
    if (subs.some(function (s) { return same(o.name, s.service); })) return;                       // a day pass at a gym that is a subscription isn't a second payment
    var by = {}; o.list.forEach(function (x) { var m = x[0].slice(0, 7); if (four.indexOf(m) >= 0) (by[m] = by[m] || []).push(x[1]); });
    var ms = Object.keys(by), v = ms.map(function (m) { return by[m][0]; }); if (ms.length < 3 || ms.some(function (m) { return by[m].length > 1; }) || Math.max.apply(null, v) > 2.5 * Math.min.apply(null, v)) return;
    var from = window.MNH.shift(today.slice(0, 7), -12), y = o.list.filter(function (x) { return x[0].slice(0, 7) > from; }), sum = y.reduce(function (s, x) { return s + x[1]; }, 0), i = o.list.length - 1; while (i > 0 && o.list[i - 1][1] === o.list[i][1]) i--; var steady = v.every(function (x) { return x === v[0]; });
    reg.push([o.name, o.cat === 'Straight from the bank' ? 'bank payment' : 'monthly purchase', r2(steady ? o.list[o.list.length - 1][1] : sum / y.length), r2(sum), 'paid ' + y.length + ' times in 12 months', o.last].concat(steady ? (i > 0 ? [o.list[i - 1][1], o.list[i][1], (o.list[i][1] > o.list[i - 1][1] ? 'up on ' : 'down on ') + o.list[i][0]] : ['', o.list[i][1], 'no']) : ['', o.list[o.list.length - 1][1], 'varies']));
  });
  reg.sort(function (a, b) { return (a[4] === 'Ended') - (b[4] === 'Ended') || (b[3] === U ? 0 : b[3]) - (a[3] === U ? 0 : a[3]); }); R = R.concat(reg); D('insurance').forEach(function (r) { R.push([r.policy, 'insurance policy (may be inside a payment above)', r2(r.per_month), r.per_month == null ? U : r2(r.per_month * 12), 'updated ' + (r.updated || U), '', '', '', '']); });

  /* investments: what is held, and returns split into price and exchange rate */
  var I = [['HELD NOW, in ' + cur], ['Account', 'Holding', 'Kind', 'Currency', 'Value', 'Share of investments', 'Price of', 'Gain', 'Of it exchange rate']], own = bk ? bk.accounts.filter(function (a) { return a.group !== 'bank'; }) : [], all = own.reduce(function (s, a) { return s + (a.value || 0); }, 0), by = { kind: {}, currency: {} }, add = function (g, k, v) { by[g][k] = (by[g][k] || 0) + v; }, dates = [];
  own.forEach(function (a) {
    if (!a.holdings.length && !a.cash.length) { I.push([a.name, 'whole account', a.type || U, a.currency, r2(a.value), a.value == null ? U : pc(a.value / all), a.at || U, U, U]); if (a.value != null) { add('kind', 'Not broken down (' + a.name + ')', a.value); add('currency', a.currency, a.value); } }
    a.holdings.forEach(function (h) { I.push([a.name, h.symbol + ' · ' + h.name, h.type || U, h.currency, r2(h.valueBase), h.valueBase == null ? U : pc(h.valueBase / all), h.priceAt || U, r2(h.gainBase), r2(h.gainFx)]); if (h.valueBase != null) { add('kind', h.type || U, h.valueBase); add('currency', h.currency, h.valueBase); } if (h.priceAt) dates.push(h.priceAt); });
    a.cash.forEach(function (c) { I.push([a.name, 'cash', 'Cash', c.currency, r2(c.base), c.base == null ? U : pc(c.base / all), '', '', '']); if (c.base != null) { add('kind', 'Cash', c.base); add('currency', c.currency, c.base); } });
  });
  var noValue = own.filter(function (a) { return a.missing.length || a.doubt.length; }).map(function (a) { return a.name; });
  I.push(['TOTAL', noValue.length ? 'without: ' + noValue.join(', ') : 'complete', '', cur, r2(own.some(function (a) { return a.value != null; }) ? all : null), '', '', '', '']);
  [['kind', 'BY KIND'], ['currency', 'BY CURRENCY']].forEach(function (g) { I.push([g[1]]); Object.keys(by[g[0]]).sort(function (a, b) { return by[g[0]][b] - by[g[0]][a]; }).forEach(function (k) { I.push([k, '', '', '', r2(by[g[0]][k]), pc(by[g[0]][k] / all)]); }); });
  var held = I.length; I.push(['RETURNS, in ' + cur + '. Return = what the investments did, without the effect of money put in'], ['Account', 'From', 'To', 'Return', 'Of it prices', 'Of it exchange rates', 'Gain', 'Of it prices', 'Of it exchange rates', 'Put in', 'Remark']);
  var day = function (n) { return new Date(Date.parse(today) - n * 864e5).toISOString().slice(0, 10); };
  [['This year', (Number(year) - 1) + '-12-31'], ['Last 12 months', day(365)], ['Last 3 months', day(91)], ['Since the first record', '']].forEach(function (p) {
    var x = window.mnReturns && window.mnReturns({ from: p[1] }); if (!x) return; I.push([p[0].toUpperCase()]);
    [['All that can be followed', x.total]].concat(x.accounts.map(function (a) { return [a.name, a]; })).forEach(function (l) {
      var o = l[1], late = p[1] && o.from && o.from > p[1] && age(p[1]) - age(o.from) > 7, note = [o.why ? 'no figure: ' + o.why + ' ' + (o.what || '') : '', late ? 'SHORTER than the period: starts ' + o.from : '', o.partial ? 'partial, without ' + x.without.map(function (w) { return w.name; }).join(', ') : '', o.exact === false && !o.why ? 'approximate' : ''].filter(Boolean).join('; ');
      I.push([l[0], o.from || U, o.to || U, pc(o.pct), pc(o.pctPrice), pc(o.pctFx), r2(o.gain), r2(o.gainPrice), r2(o.gainFx), r2(o.put), note]);
    });
    (x.funds || []).filter(function (f) { return f.pct != null; }).forEach(function (f) { I.push(['For comparison: ' + f.name, x.total.from, x.total.to, pc(f.pct), '', '', '', '', '', '', 'the same money in it: ' + r2(f.end)]); });
  });

  /* what is missing or old */
  var G = [], gap = function (what, state, since, effect) { G.push([what, state, since || U, effect]); }, src = [['Purchases', newest(tx), 7], ['Bank', newest(bank), 7], ['Income', newest(inc), 35], ['Security prices', dates.sort()[dates.length - 1] || '', 7]];
  /* the last day with an exchange rate, when something is in another currency */
  var abroad = bk && own.concat(bk.accounts).some(function (a) { return a.currency !== cur || a.holdings.some(function (h) { return h.currency !== cur; }); }), rates = (answers.b_rates || []).slice(1).reduce(function (m, r) { var d = String(window.mnDay(r[0]) || '').slice(0, 10); return d > m && d <= today && r.slice(1).some(function (c) { return window.mnNum(c) > 0; }) ? d : m; }, ''); if (abroad) src.push(['Exchange rates', rates, 7]);
  var written = {}, A0 = (answers.b_accounts || [])[0] || [], col = function (h) { return A0.map(function (x) { return String(x).trim().toLowerCase(); }).indexOf(h); }; (answers.b_accounts || []).slice(1).forEach(function (r) { written[r[col('name')]] = [r[col('value')], r[col('currency')]]; });
  worth.missing.forEach(function (n) { var w = written[n]; gap(n, 'MISSING', '', (w && w[0] ? 'written as ' + w[0] + ' (' + w[1] + ') but can\'t be turned into ' + cur + ', check its exchange rate and date' : 'no value') + ': net worth is partial'); });
  src.forEach(function (s) { if (!s[1]) gap(s[0], 'MISSING', '', 'nothing recorded'); else if (age(s[1]) > s[2]) gap(s[0], 'OLD', s[1], age(s[1]) + ' days without anything new'); });
  if (bk) { bk.accounts.forEach(function (a) { if (!a.holdings.length && a.value != null && a.detail === 'value' && age(a.at) > 35) gap(a.name, 'OLD', a.at, 'its value is ' + age(a.at) + ' days old, and is counted'); a.holdings.forEach(function (h) { if (h.old) gap(h.symbol, 'OLD', h.priceAt, 'price ' + age(h.priceAt) + ' days old'); if (h.costBase == null) gap(h.symbol, 'MISSING', '', 'no cost: gain unknown'); }); }); var odd = bk.issues.concat(bk.left.filter(function (l) { return !(l.tab === 'Accounts' && l.why === 'missing'); })); if (odd.length) gap('Investment records', 'UNCLEAR', '', odd.length + ' rows could not be used with certainty'); }
  var inBook = bk ? bk.accounts.map(function (a) { return a.name.toLowerCase(); }) : []; D('investments').forEach(function (r) { var n = r.account; if (inBook.indexOf(n.toLowerCase()) < 0 && r.value != null && age(r.updated) > 35) gap(n, 'OLD', r.updated, 'its value is counted'); });
  D('insurance').forEach(function (r) { if (r.per_month == null) gap(r.policy, 'MISSING', '', 'no price'); else if (age(r.updated) > 182) gap(r.policy, 'OLD', r.updated, 'price not checked for ' + age(r.updated) + ' days'); });
  subs.forEach(function (s) { if (s.price == null) gap(s.service, 'MISSING', '', 'no price'); else if (s.per_month == null && s.status === 'Active') gap(s.service, 'UNCLEAR', '', 'how often it is paid isn\'t clear' + (s.billing ? ' (' + s.billing + ')' : '') + ': its cost a month is unknown'); else if (window.mnPays(s.status) === 'unclear') gap(s.service, 'UNCLEAR', '', 'its status isn\'t clear' + (s.status ? ' (' + s.status + ')' : '') + ': not counted as a payment'); });
  lost.slice(0, 10).forEach(function (l) { gap(l.tab + ', row ' + l.row, 'UNCLEAR', l.date, 'can\'t be read and isn\'t counted: ' + l.text); }); if (lost.length > 10) gap('Other rows', 'UNCLEAR', '', (lost.length - 10) + ' more rows can\'t be read');
  Object.keys(window.mnUnread || {}).forEach(function (t) { var n = window.mnUnread[t].length; if (n && !/^(Transactions|Bank|Income)$/.test(t)) gap(t + ' tab', 'UNCLEAR', '', n + ' rows can\'t be read and aren\'t counted'); });
  open.slice(0, 10).forEach(function (b) { gap(b.what + ', ' + b.date, 'MISSING', b.date, 'a card bill of ' + b.amount + ' ' + b.currency + ' was paid, but the purchases behind it were never added: spending is too low'); }); if (open.length > 10) gap('Card bills', 'MISSING', '', (open.length - 10) + ' more paid card bills without their purchases');
  var rateless = out.filter(function (x) { return x.why !== 'bill'; }); if (rateless.length) gap('Payments in another currency', 'MISSING', '', many(rateless.length, ' payment', ' payments') + ' without an exchange rate: not counted');
  if (!D('debts').length) gap('Loans and other debts', 'NOT RECORDED', '', 'if there are any, net worth is too high');

  var now = cash[today.slice(0, 7)], yr = months.filter(function (m) { return m.slice(0, 4) === year; }).map(function (m) { return cash[m]; }), left = yr.map(function (r) { return window.mnLeft(r, F.income(r.month)); }), unsure = left.filter(function (l) { return l.why; }).length, sum = function (f) { return r2(yr.reduce(function (s, r) { return s + r[f]; }, 0)); };
  /* months of this year, from the first one with a record, in which nothing was recorded: a total of the year without them isn't whole */
  var till = function (r) { return r && r.spent_until ? 'PARTIAL, an account was added only up to ' + r.spent_until + '; ' : ''; }, half = now ? F.income(now.month) : {}, behind = yr.filter(function (r) { return r.spent_until; })[0], spent = window.mnSpent(D('transactions'), D('bank')), whole = [], lack = function (test) { var n = whole.filter(test).length; return n ? 'PARTIAL, nothing was recorded in ' + n + (n === 1 ? ' month; ' : ' months; ') : ''; };
  for (var w = yr.length ? months.filter(function (m) { return m.slice(0, 4) === year; })[0] : '9'; w <= today.slice(0, 7); w = window.MNH.shift(w, 1)) whole.push(w);
  var noOut = lack(function (m) { return !spent(m).known; }), noIn = inc.length ? lack(function (m) { return !F.income(m).known; }).replace('nothing was recorded', 'income isn\'t fully recorded') : '';
  var H = [['Net worth', r2(worth.total), cur, worth.complete ? 'complete' : 'PARTIAL, without: ' + worth.missing.join(', ')]].concat(holds.map(function (h) { return ['  ' + h.name, r2(h.value), cur, h.kind]; }), D('debts').map(function (d) { return ['  owed: ' + d.name, r2(d.base == null ? null : -d.base), cur, 'debt']; }),
    [['Income this month', now && window.mnLeft(now, F.income(now.month)).why !== 'none' ? r2(now.income) : U, cur, short('in', today.slice(0, 7)) + (half.from || half.until ? 'PARTIAL, income recorded only ' + (half.from ? 'from ' + half.from : 'up to ' + half.until) + '; ' : '') + 'up to ' + today], ['Spending this month', now ? r2((now.missing_out || now.unspent) && !now.expense ? null : now.expense) : U, cur, short('out', today.slice(0, 7)) + till(now) + 'up to ' + today], ['Income this year', sum('income'), cur, short('in', year) + noIn + year], ['Spending this year', sum('expense'), cur, short('out', year) + till(behind) + noOut + year], ['Saved this year', r2(left.reduce(function (s, l) { return s + (l.v || 0); }, 0)), cur, short('', year) + noOut + (unsure ? 'PARTIAL, income isn\'t fully recorded in ' + unsure + (unsure === 1 ? ' month' : ' months') + ', whose spending counts as a loss; ' : '') + 'income less spending, ' + year]]);
  return { today: today, sources: src, tabs: { AskMonths: M, AskLines: P, AskPaidTo: S, AskTrips: T, AskRegular: R, AskInvestments: I }, head: H, gaps: G, held: held };
}

/* the tab an AI reads first: status, what is recorded up to when, main figures, what is missing, and where the rest is. The status stays NOT CURRENT until everything is written */
function arnakFront_(a, stamp, tz, looks) {
  var T = a.tabs, col = function (n) { var s = ''; while (n) { s = String.fromCharCode(65 + (n - 1) % 26) + s; n = Math.floor((n - 1) / 26); } return s; };
  var index = [['AskMonths', 'income, spending, saved and every category, a month a row (newest first); column F = where that month\'s lines are'], ['AskLines', 'every purchase and bank payment that counts as spending, by date. Read ONLY the rows of a month'], ['AskPaidTo', 'everyone who was paid: times, total, this year'], ['AskTrips', 'what is marked as travel or trip'], ['AskRegular', 'subscriptions with price changes, monthly payments, insurance'], ['AskInvestments', 'holdings and allocation, rows 1 to ' + a.held + '; returns with exchange rates, rows ' + (a.held + 1) + ' to ' + T.AskInvestments.length]]
    .map(function (x) { var r = T[x[0]]; return [x[0], x[0] + '!A1:' + col(Math.max.apply(null, r.map(function (y) { return y.length; }))) + r.length, r.length + ' rows', x[1]]; }), gap = ['', '', '', ''];
  return [['ARNAK ANSWERS', 'Read this tab first, and only read. If B2 does not start with CURRENT, say so before any figure. unknown is not zero, and PARTIAL is only the known part', '', ''], ['Status', 'NOT CURRENT: new answers are being prepared', '', ''], ['Prepared', stamp, tz, 'figures are for ' + a.today], ['Last looked for changes', stamp, tz, looks], gap, ['RECORDED UP TO', 'Newest date', '', '']]
    .concat(a.sources.map(function (s) { return [s[0], s[1] || 'unknown', '', '']; }), [gap, ['MAIN FIGURES', 'Amount', 'Currency', 'Remark']], a.head, [gap, ['MISSING OR OLD', 'State', 'Since', 'What it means']], a.gaps.length ? a.gaps : [['nothing', '', '', '']], [gap, ['WHERE THE REST IS', 'Range', 'Size', 'What it has']], index);
}

;
/* ---------- drawing helpers ---------- */
window.MN = (function () {
  const SIGN = window.ArnakText.sign;
  const P1 = (x) => '\u2066' + (x > 0 ? '+' : x < 0 ? '−' : '') + Math.abs(x * 100).toFixed(1) + '%\u2069';
  const N0 = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 }), N2 = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const ils = (v, d) => (v == null ? '—' : (v < 0 ? '−' : '') + SIGN + (d ? N2 : N0).format(Math.abs(v)));
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  /* a missing or unreadable date is '—', it never stops the page */
  const isDay = (s) => /^\d{4}-\d{2}-\d{2}/.test(String(s || '')) && !isNaN(Date.parse(String(s).slice(0, 10)));
  const dayFmt = (o) => { const f = $d({ ...o, timeZone: 'UTC' }); return (s) => (isDay(s) ? f.format(new Date(s.slice(0, 10) + 'T00:00:00Z')) : '—'); };
  const dayHe = dayFmt({ day: 'numeric', month: 'short', year: 'numeric' }), dayShort = dayFmt({ day: 'numeric', month: 'short' });
  const monShort = (m) => $d({ month: 'short', timeZone: 'UTC' }).format(new Date(m + '-01T00:00:00Z'));
  const NS = 'http://www.w3.org/2000/svg';
  function svgLogo(paths, bg, opts) {
    const s = document.createElementNS(NS, 'svg'); s.setAttribute('viewBox', opts && opts.box || '0 0 24 24'); s.setAttribute('aria-hidden', 'true');
    for (const p of paths) { const e = document.createElementNS(NS, p.c || 'path'); for (const k in p) if (k !== 'c') e.setAttribute(k, p[k]); s.append(e); }
    return s;
  }
  const CATC = { 'Food & Drinks': '#EE5F1E', Hobbies: '#E8892F', Travel: '#3E8FE6', Shopping: '#9B5DE5', Subscriptions: '#2FB877', Health: '#E5577F', Transport: '#E0A92E', Bills: '#4FA9B5', 'Going out': '#D9625E', Studies: '#5FA56F', Investing: '#7426C4', Other: '#5A5D63' };
  const CATI = {
    'Food & Drinks': ['M7 3v18', 'M4.5 3v4.5a2.5 2.5 0 0 0 5 0V3', 'M17 21V3c-2.2 1.6-3 4.6-3 7.5 0 1.4.9 2.5 3 2.5'],
    Shopping: ['M5.5 8h13l-1.2 12.5H6.7z', 'M9 10V6.5a3 3 0 0 1 6 0V10'],
    Subscriptions: ['M17 3l3 3-3 3', 'M4 11V9.5A3.5 3.5 0 0 1 7.5 6H20', 'M7 21l-3-3 3-3', 'M20 13v1.5a3.5 3.5 0 0 1-3.5 3.5H4'],
    Transport: ['M4.5 16.5v-4l2-5.5h11l2 5.5v4z', 'M4.5 12.5h15', 'M7 16.5v2.5', 'M17 16.5v2.5', 'M7.5 14.5h.01', 'M16.5 14.5h.01'],
    Bills: ['M6 2.5h12v19l-3-2-3 2-3-2-3 2z', 'M9 7.5h6', 'M9 11h6', 'M9 14.5h3.5'],
    'Going out': ['M5 4h14l-7 8.5z', 'M12 12.5V20', 'M8.5 20h7', 'M8 7.5h8'],
    Health: ['M12 21s-8-4.6-8-10.4A4.4 4.4 0 0 1 12 8a4.4 4.4 0 0 1 8 2.6C20 16.4 12 21 12 21z', 'M8 13h2.5l1.5-2.5 1.5 4 1.2-1.5H16'],
    Studies: ['M2.5 9L12 4.5 21.5 9 12 13.5z', 'M6.5 11v5c3 2.2 8 2.2 11 0v-5', 'M21.5 9v5'],
    Travel: ['M10.5 13.5L3 11l1.5-1.5 7.5 1L16.5 6a2 2 0 0 1 3 3L15 13.5l1 7.5-1.5 1.5-2.5-7.5', 'M6 17l2.5-1 1 1-1 2.5'],
    Hobbies: ['M6.5 8.5h11a4.5 4.5 0 0 1 4.5 4.5v.5a3 3 0 0 1-5.4 1.8L15 13.5H9l-1.6 1.8A3 3 0 0 1 2 13.5V13a4.5 4.5 0 0 1 4.5-4.5z', 'M7.5 10.5v3', 'M6 12h3', 'M15.5 11.5h.01', 'M17.5 12.5h.01'],
    Investing: ['M3 17l6-6 4 4 7.5-7.5', 'M15 7.5h5.5V13'],
    Other: ['M3.5 12.5l9-9H20v7.5l-9 9z', 'M16 8h.01'],
  };
  function catIcon(cat) {
    const ns = 'http://www.w3.org/2000/svg', svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24'); svg.setAttribute('aria-hidden', 'true'); svg.setAttribute('class', 'mn-cati');
    CATI[cat].forEach((d) => { const p = document.createElementNS(ns, 'path'); p.setAttribute('d', d); svg.append(p); });
    return svg;
  }
  /* an own picture (personal/pictures.js) on a tile. One that can't be opened gives its place back to the letters */
  function picture(p, other) {
    const b = el('span', 'mn-lg'), i = el('img'); b.style.background = p.bg || '#fff'; i.alt = ''; i.onerror = () => b.replaceWith(other()); i.src = p.src; b.append(i); return b;
  }
  function logo(kind, text, cat) {
    const b = el('span', 'mn-lg');
    const img = (src, bg) => { b.style.background = bg || '#fff'; const i = el('img'); i.src = src; i.alt = ''; b.append(i); };
    const path = (d, bg, fill) => { b.style.background = bg; const s = svgLogo([{ d, fill: fill || '#fff' }]); b.append(s); };
    switch (kind) {
      default:
        if (cat && CATI[cat]) { b.style.background = CATC[cat] || '#5A5D63'; b.classList.add('cat'); b.append(catIcon(cat)); break; }
        b.textContent = (text || '?').replace(/[^\p{L}\p{N}]/gu, '').slice(0, 1).toUpperCase() || '•';
    }
    return b;
  }
  /* any security: its own artwork if the app has one, else the watchlist's logo, else a letter tile whose color stays the same for that symbol */
  function hlogo(h) {
    const own = window.mnPicture('holdings', h.symbol || h.key || h.name); if (own && !h.plain) return picture(own, () => hlogo({ ...h, plain: true }));
    if (!h.symbol) return logo(h.key, h.name);
    const b = el('span', 'mn-lg'), src = window.mnWatch && window.mnWatch.logoSrc && window.mnWatch.logoSrc(h.symbol);
    if (src) { b.style.background = '#fff'; const i = el('img'); i.src = src; i.alt = ''; b.append(i); return b; }
    let n = 0; for (const c of h.symbol) n = (n * 31 + c.charCodeAt(0)) >>> 0;
    b.style.background = 'hsl(' + n % 360 + ' 45% 36%)'; b.style.color = '#fff'; b.style.fontWeight = '700'; b.style.fontSize = '11px'; b.style.letterSpacing = '-0.5px'; b.textContent = h.symbol.replace(/[^A-Z0-9]/g, '').slice(0, 2);
    return b;
  }
  const curTxt = (v, cur, d = 2) => { if (v == null) return '—'; const t = Math.abs(v).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d }), g = { ILS: '₪', USD: '$', EUR: '€', GBP: '£' }[cur]; return (v < 0 ? '−' : '') + (g ? g + t : t + (cur === 'GBX' ? 'p' : cur ? ' ' + cur : '')); };
  function brand(name, cat, plain) {
    const s = String(name || ''), own = !plain && window.mnPicture('shops', s); if (own) return picture(own, () => brand(name, cat, true));
    const map = [[/chatgpt|openai/i, 'openai'], [/booking\.?c|bkg\*/i, 'booking'], [/trip\.com/i, 'tripcom'], [/\buber\b/i, 'uber'], [/mcdonald/i, 'mcd'], [/starbucks/i, 'starbucks'], [/^grab\b|grab\*/i, 'grab'], [/uniqlo/i, 'uniqlo'], [/\bzara\b/i, 'zara'], [/carrefour/i, 'carrefour'], [/upwork/i, 'upwork'], [/electronic arts|^ea \*/i, 'ea'], [/klook/i, 'klook'], [/claude|anthropic/i, 'claude'], [/elevenlabs/i, 'eleven'], [/patreon/i, 'patreon'], [/mobbin/i, 'mobbin'], [/steam/i, 'steam'], [/aliexpress/i, 'ali'], [/wolt|וולט/i, 'wolt'], [/nvidia|nvda/i, 'nvda'], [/harel|הראל/i, 'harel'], [/menora|מנורה/i, 'menora'], [/\bbit\b|בbit|ב bit/i, 'bit'], [/higgsfield/i, 'higgs'], [/microsoft/i, 'ms365'], [/playstation/i, 'playstation'], [/g2a/i, 'g2a'], [/icloud/i, 'icloud'], [/apple\s*tv/i, 'appletv'], [/apple\s*arcade/i, 'applearcade'], [/google/i, 'google'], [/netflix/i, 'netflix'], [/spotify/i, 'spotify'], [/1password/i, 'onepw'], [/figma/i, 'figma'], [/lightroom/i, 'lightroom'], [/trip\.com/i, 'tripcom'], [/mcdonald/i, 'mcd'], [/\buber\b/i, 'uber'], [/\bgrab\b/i, 'grab'], [/klook/i, 'klook'], [/starbucks/i, 'starbucks'], [/uniqlo/i, 'uniqlo'], [/\bzara\b/i, 'zara'], [/electronic arts|\bea \*/i, 'ea'], [/airbnb/i, 'airbnb'], [/coca-?cola|cocacola/i, 'coke']];
    const hit = map.find(([re]) => re.test(s)), kin = !plain && hit && window.mnPicture('shops', hit[1]); if (kin) return picture(kin, () => brand(name, cat, true));
    if (!hit && cat && !CATI[cat]) { const b = logo(null, s || cat); b.style.background = catColor(cat); return b; }
    return logo(hit ? hit[1] : null, s, cat);
  }
  function chip(x, goodWhenDown) {
    if (x == null || !isFinite(x)) return null;
    const good = goodWhenDown ? x < 0 : x > 0;
    const c = el('span', 'mn-chip ' + (Math.abs(x) < 0.0005 ? 'flat' : good ? 'good' : 'bad'));
    c.textContent = P1(x) + (x < 0 ? ' ↓' : x > 0 ? ' ↑' : '');
    return c;
  }
  window.mnClickable = (node, key, name) => {
    if (!key) return; const p = dash.data('portfolio').data, own = p && p[0] && [...p[0].open, ...p[0].closed].some((h) => h.key === key);
    if (!own && !['harel', 'menora', 'study', 'cash', 'bank'].includes(key)) return;
    node.classList.add('mn-click'); node.tabIndex = 0; node.setAttribute('role', 'button'); node.setAttribute('aria-label', $t('common.detailsFor', { name }));
    node.addEventListener('click', () => window.mnOpen && window.mnOpen(key));
    node.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); window.mnOpen && window.mnOpen(key); } });
  };
  function failed(box, what) { box.replaceChildren(el('div', 'mn-err', $t('common.couldntLoad', { x: what }))); }
  /* a category of the owner's own gets a color that stays with its name */
  const OWN = ['#C2417C', '#3F8F8B', '#8A6FD1', '#B5793A', '#5B86B8', '#7F9A3C', '#A95BB0', '#C46A4A'], ownColor = (k) => { let n = 0; for (const c of k) n = (n * 31 + c.charCodeAt(0)) >>> 0; return OWN[n % OWN.length]; };
  const catColor = (k) => CATC[k] || (k ? ownColor(String(k)) : '#5A5D63');
  /* names on the screen of the bank and the broker the Bank tab and the Ledger follow */
  const { bank: bankName, broker: brokerName } = window.ArnakText;
  /* very long lists open in parts, so the page stays quick: add(row) is called for the first rows, the rest follow a button */
  function parts(list, add, place, size = 500) {
    let n = 0; const step = () => { list.slice(n, n + size).forEach(add); n += size; if (n >= list.length) return; const b = el('button', 'mn-moreb', $t('common.moreOf', { n: Math.min(size, list.length - n).toLocaleString('en-US'), n2: (list.length - n).toLocaleString('en-US') })); b.type = 'button'; const at = place(b); b.onclick = () => { (at || b).remove(); step(); }; }; step();
  }
  /* a total that leaves something out: payments whose day has no exchange rate, or what was bought with a card whose bill was paid. n: how many, of them bills; or the list of mnLost, where a bill that leaves two months partial is one bill */
  const lostWords = (n, bills = 0, unread = 0) => { if (Array.isArray(n)) { bills = new Set(n.filter((x) => x.why === 'bill').map((x) => x.id)).size; const u = n.filter((x) => x.why === 'unread'); unread = new Set(u.map((x) => x.id || x)).size; n = n.filter((x) => x.why !== 'bill' && x.why !== 'unread').length + bills + unread; } const rate = n - bills - unread; return [rate > 0 ? $t('common.partialNoRate', { n: rate }) : '', bills ? $t('common.partialBills', { n: bills }) : '', unread ? $t('common.partialCount', { n: unread }) : ''].filter(Boolean).join(' · '); };
  /* a part of a total in percent. With refunds a part can be below zero, or more than the whole: then the percent means nothing, and nothing is said */
  const part = (v, total, most = v) => (total > 0 && v >= 0 && most <= total + 0.005 ? Math.round(v / total * 100) + '%' : '');
  /* the usual kinds of accounts and securities are written in English in the Sheet, and shown in the owner's language. Any other word stays as it is */
  const TYPES = [[/^pension$/i, 'type.pension'], [/^brokerage( account)?$/i, 'type.brokerage'], [/^savings( account)?$/i, 'type.savings'], [/^(checking|bank)( account)?$/i, 'type.bank'], [/^bonds?$/i, 'type.bond'], [/^crypto(currency)?$/i, 'type.crypto'], [/^study fund$/i, 'funds.study'], [/^provident fund$/i, 'funds.provident'], [/^investment account$/i, 'import.investAccount'], [/^retirement account$/i, 'import.retireAccount']], typeName = (s) => { const w = String(s || '').trim(), t = window.ArnakText.lang === 'he' && TYPES.find(([re]) => re.test(w)); return t ? $t(t[1]) : w; };
  const lost = (e, n, why, bills, unread) => { const t = [n ? lostWords(n, bills, unread) : '', why || ''].filter(Boolean).join(' · '); e.classList.toggle('mn-part', !!t); if (t) e.title = t; else e.removeAttribute('title'); };
  /* how often a subscription is paid, in words. What the cell says when its words aren't known, a dash when it is empty */
  const EVERY = [[12 / 52, 'Weekly'], [24 / 52, 'TwoWeeks'], [1, 'Monthly'], [2, 'TwoMonths'], [3, 'Quarterly'], [6, 'HalfYear'], [12, 'Yearly'], [24, 'TwoYears']];
  const many = (n) => { const w = (n * 52) / 12, whole = (v) => Math.abs(v - Math.round(v)) < 1e-6 && Math.round(v); return n >= 12 && whole(n / 12) ? $t('every.Years', { n: whole(n / 12) }) : whole(n) ? $t('every.Months', { n: whole(n) }) : whole(w) ? $t('every.Weeks', { n: whole(w) }) : ''; };
  const every = (s) => { const n = window.mnEvery(s.billing); if (n == null) return String(s.billing || '').trim() || '—'; const k = EVERY.find(([m]) => Math.abs(m - n) < 1e-9); return k ? $t(k[1] === 'Monthly' ? 'common.monthly' : k[1] === 'Yearly' ? 'common.yearly' : 'every.' + k[1]) : many(n) || String(s.billing).trim(); };
  /* a total of fixed payments that leaves some of them out, because the price or how often it is paid isn't known */
  const unknown = (r) => (r && r.missing ? $t('common.partialUnknown', { n: r.missing }) + (r.which ? ': ' + r.which.slice(0, 3).join(', ') + (r.which.length > 3 ? '…' : '') : '') : '');
  /* income recorded for a part of a month: the words for it, or nothing. incomeOf: the same for any month */
  const span = (r) => (r && r.from ? $t('common.incomeFrom', { date: dayShort(r.from) }) : r && r.until ? $t('common.incomeUntil', { date: dayShort(r.until) }) : '');
  /* the same for spending: an account that was added only up to a day before the month */
  const spentSpan = (r) => (r && r.spent_until ? $t('common.spendingUntil', { date: dayShort(r.spent_until) }) : '');
  /* what is known of a month's spending: { unspent, spent_until, words }. words: why its total isn't complete, or nothing */
  let spent = {};
  const spentOf = (m) => { const a = dash.data('transactions'), b = dash.data('bank'), bank = b.status === 'ok' ? b.data : null; if (a.status === 'ok' && (spent.a !== a.data || spent.b !== bank)) spent = { a: a.data, b: bank, of: window.mnSpent(a.data, bank || []) }; const s = a.status === 'ok' ? spent.of(m) : { known: false }; return { unspent: !s.known, spent_until: s.until || '', words: s.known ? spentSpan({ spent_until: s.until }) : '' }; };
  /* the same for the months of a period: the first of them whose spending isn't there or ends too early. Without any record there is nothing to say */
  const spentIn = (months) => { const a = dash.data('spent_rows'); if (a.status !== 'ok' || !a.data.length) return ''; for (const m of months) { const s = spentOf(m); if (s.unspent) return window.MNH.monthName(m) + ': ' + $t('common.noStatementYet'); if (s.words) return s.words; } return ''; };
  const incomeOf = (m) => { const a = dash.data('income'), b = dash.data('bank'); return a.status === 'ok' ? window.mnIncome(a.data, b.status === 'ok' ? b.data : [])(m) : { known: false }; };
  /* what a month left: { v, why }, see mnLeft. r: a row of cash. netOf: the same for a row of month_cmp, whose net already has a partly recorded month in it */
  const leftOf = (r) => window.mnLeft(r, incomeOf(r.month)), netOf = (r) => window.mnLeft({ income: r.income, expense: r.expense, saving: r.net, missing_in: r.missing_in, missing_out: r.missing_out, unspent: r.unspent });
  /* one line under the 12 months: what the yellow dot means, and which months hold only a part of the income. A phone has no pointer to ask with */
  const flowNote = (rows, box = el('div')) => { box.className = 'mn-since'; box.replaceChildren(); if (rows.some((r) => leftOf(r).why === 'none')) box.append(el('i', 'mn-dot'), $t('common.noIncomeLoss') + ' '); for (const r of rows) { const s = incomeOf(r.month), k = leftOf(r).v == null ? '' : s.from || s.until || ''; if (k) box.append($t(s.from ? 'common.partMonthFrom' : 'common.partMonthUntil', { month: window.MNH.monthName(r.month), date: dayHe(k) }) + ' '); } return box; };
  /* the small line of an upcoming payment: its day, and that it has passed when one of the Upcoming tab is still open */
  const dueDay = (p) => (p.date ? (!p.sub && p.date < $today() ? $t('data.overdue', { x: dayShort(p.date) }) : dayHe(p.date)) : $t(p.sub ? 'common.renews2' : 'data.noDate'));
  /* the bank accounts under the headline of the Bank page: all but the one it is about. The Bank tab's own account is there when it has no balance and the headline is about the others */
  const besides = (h) => { const t = (dash.data('bank_head').data || [])[0]; return h.key === 'bank' ? !!t && !t.own && !t.wait && h.value == null : !(t && t.only === h.key); };
  return { besides, dueDay, part, typeName, span, spentSpan, spentOf, spentIn, incomeOf, leftOf, netOf, flowNote, lost, lostWords, every, unknown, ils, P1, el, dayHe, dayShort, monShort, logo, hlogo, curTxt, brand, chip, failed, catColor, catIcon, isDay, bankName, brokerName, parts };
})();

;
/* ---------- Arnak.card / Arnak.page: the owner's own cards and pages ----------
   Called from personal/extra.js only. An own card can be moved and resized like the others and shows on the phone too.
   Its id starts with 'my-', so an upgrade never meets a stock card with the same name. A mistake in one of them never stops the app. */
(function () {
  'use strict';
  const CARDS = {}, PAGES = {}, safe = (what, f) => { try { return f(); } catch (e) { console.warn('[arnak personal] ' + what, e); return null; } };
  const paint = (c, box) => safe(c.id, () => { const at = box.querySelector('.my-body'); at.replaceChildren(); c.draw(at, window.MN, (id) => window.dash.data(id)); });
  function make(c) {
    const el = window.MN.el, box = el('section', 'mn-card my-card'); if (c.title) { const t = el('div', 'mn-ct', c.title); t.style.color = 'var(--fg)'; box.append(t); }
    box.append(el('div', 'my-body')); return box;
  }
  window.Arnak = {
    /* { id: 'my-…', page, title, draw(box, M, data), w, h }  w: of 24 columns, h: rows of 20px */
    card(c) {
      if (!/^my-[a-z0-9-]+$/.test(c.id || '') || typeof c.draw !== 'function') { console.warn('[arnak personal] a card needs an id that starts with my- and a draw function', c); return; }
      const page = document.getElementById(c.page || 'summary'), home = page && page.querySelector('.mn-g4,.inv-main,.mn-g'); if (!home || document.getElementById(c.id)) return;
      const box = make(c); box.id = c.id; box.classList.add('c6'); home.append(box);
      (CARDS[page.id] = CARDS[page.id] || []).push({ ...c, page: page.id, item: { id: c.id, sel: '#' + c.id, x: 0, y: 200, w: c.w || 12, h: c.h || 10, minW: 4, minH: 5 } });
      window.dash.onData(() => { if (box.offsetWidth) paint(c, box); }); document.addEventListener('mn:go', () => paint(c, box));
    },
    /* what fills a page listed in settings.js (pages: [{ id: 'my-…', name, icon }]): draw(box, M, data) */
    page(id, draw) { const p = document.getElementById(id); if (!p || !/^(my-|x-|explore$)/.test(id)) return; const box = p.querySelector('.my-page'); PAGES[id] = draw; const go = () => { if (!p.hidden) safe(id, () => { box.replaceChildren(); draw(box, window.MN, (x) => window.dash.data(x)); }); }; window.dash.onData(go); document.addEventListener('mn:go', go); },
    items: (page) => (CARDS[page] || []).map((c) => ({ ...c.item })),
    /* the phone: a page of the owner's own, or own cards under a stock page */
    phone(id) {
      const f = document.createDocumentFragment(); if (PAGES[id]) { const b = window.MN.el('div', 'my-page'); safe(id, () => PAGES[id](b, window.MN, (x) => window.dash.data(x))); f.append(b); return f; }
      for (const c of CARDS[id] || []) { const b = make(c); paint(c, b); f.append(b); } return f;
    },
    own: (id) => id in PAGES,
  };
})();

/* ---------- hidden amounts on the owner's own pages ----------
   The eye hides amounts everywhere. On stock screens each amount is marked by hand; code an owner's AI wrote can't be trusted to do that. So everything of the owner's own
   (a page, a card, or any element whose id or class starts with 'my-', wherever and whenever it is added) is watched, and each text with a digit in it gets data-amount: cards.css blurs it.
   An observer is told before the screen is painted, so nothing shows for a moment. Too much hidden is fine, too little isn't. Class my-open: this is never an amount, such as a date on an axis. */
(function () {
  'use strict';
  const OWN = '.my-page,.my-card,[id^="my-"],[class^="my-"],[class*=" my-"]', H = document.documentElement, on = () => H.classList.contains('mn-privacy'), digit = /\p{Nd}/u;
  /* a heading may name a year or a small number: "last 12 months", "2027" */
  const plain = (t) => !/[%\p{Sc}]/u.test(t) && !(t.match(/[\p{Nd}.,]*\p{Nd}/gu) || []).some((n) => !/^(\d{1,2}|(19|20)\d\d)$/.test(n));
  const amount = (e) => { const t = [...e.childNodes].map((n) => (n.nodeType === 3 ? n.data : '')).join(' '); return digit.test(t) && !e.closest('.my-open') && !(e.closest('.mn-ct,h1,h2,h3,h4,h5,h6') && plain(t)); };
  const mark = (e) => { if (amount(e) !== e.hasAttribute('data-amount')) e.toggleAttribute('data-amount'); };
  /* the browser's own tooltips can't be blurred: their text is put away while amounts are hidden */
  const kept = new Map(), isTip = (e) => e.localName === 'title' && !!e.ownerSVGElement;
  function tip(e) {
    if (!on()) return;
    if (isTip(e)) { if (digit.test(e.textContent)) { kept.set(e, e.textContent); e.textContent = ''; } } else if (digit.test(e.getAttribute('title') || '')) { kept.set(e, e.getAttribute('title')); e.removeAttribute('title'); }
  }
  function back() { for (const [e, t] of kept) { if (isTip(e)) { if (!e.textContent) e.textContent = t; } else if (!e.hasAttribute('title')) e.setAttribute('title', t); } kept.clear(); }
  const look = (e) => { mark(e); tip(e); }, all = (e) => { look(e); e.querySelectorAll('*').forEach(look); };
  function added(e) { if (e.closest(OWN)) all(e); else if (e.firstElementChild) e.querySelectorAll(OWN).forEach(all); }
  new MutationObserver((list) => {
    for (const m of list) {
      const e = m.target.nodeType === 3 ? m.target.parentElement : m.target; if (!e || !e.isConnected) continue;
      if (e.closest(OWN)) look(e); for (const n of m.addedNodes) if (n.nodeType === 1 && n.isConnected) added(n);
    }
  }).observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['title'] });
  new MutationObserver(() => { if (on()) document.querySelectorAll(OWN).forEach(all); else back(); }).observe(H, { attributes: true, attributeFilter: ['class'] });
  added(document.body);
})();

;
/* ---------- drawings: summary ---------- */
(function () {
  const M = window.MN;
  const bad = (st) => st === 'error';
  const unskel = (e) => e.classList.remove('dash-skeleton');

  ['month_label', 'month_label2', 'month_label3'].forEach((n) => dash.draw(n, (e) => {
    const c = dash.data('cash');
    e.textContent = c.status === 'ok' && c.data.length ? c.data[c.data.length - 1].label : '—';
  }));

  dash.draw('earn_total', (e) => {
    const d = dash.data('earn_now');
    if (d.status === 'loading') return;
    unskel(e); e.textContent = d.status === 'ok' && d.data[0] ? M.ils(d.data[0].total, true) : '—';
  });
  dash.draw('earn_chip', (e) => {
    const d = dash.data('earn_now'); e.replaceChildren();
    if (d.status === 'ok' && d.data[0]) { const c = M.el('span', 'mn-chip good', $t('summary.text', { n: d.data[0].count })); if (d.data[0].count === 1) c.textContent = $t('summary.1Payment'); if (d.data[0].count === 0) c.className = 'mn-chip flat', c.textContent = $t('summary.noneYet'); e.append(c); }
  });
  dash.draw('earn_chart', (box) => {
    const d = dash.data('earn_days');
    if (d.status === 'loading') return;
    box.replaceChildren();
    if (bad(d.status)) { M.failed(box, $t('common.yourIncome')); return; }
    if (d.status !== 'ok') return;
    const pts = d.data;
    const w = box.clientWidth || 500, h = box.clientHeight || 120;
    const today = Number(new Intl.DateTimeFormat('en-CA', { timeZone: window.ArnakText.timeZone, day: '2-digit' }).format(new Date()));
    const series = pts.concat([{ day: Math.max(today, pts[pts.length - 1].day), cum: pts[pts.length - 1].cum }]);
    const max = d3.max(series, (p) => p.cum) || 1;
    const x = d3.scaleLinear([1, 31], [0, w]), y = d3.scaleLinear([0, max * 1.12], [h, 4]);
    const svg = d3.select(box).append('svg').attr('width', w).attr('height', h).attr('viewBox', `0 0 ${w} ${h}`).attr('role', 'img').attr('aria-label', $t('summary.incomeBuildingUpThroughThe'));
    const g = svg.append('defs').append('linearGradient').attr('id', 'mnEarnFill').attr('x1', 0).attr('x2', 0).attr('y1', 0).attr('y2', 1);
    g.append('stop').attr('offset', 0).attr('stop-color', '#c77dff').attr('stop-opacity', 0.22);
    g.append('stop').attr('offset', 1).attr('stop-color', '#c77dff').attr('stop-opacity', 0);
    const area = d3.area().x((p) => x(p.day)).y0(h).y1((p) => y(p.cum)).curve(d3.curveStepAfter);
    const line = d3.line().x((p) => x(p.day)).y((p) => y(p.cum)).curve(d3.curveStepAfter);
    svg.append('path').attr('d', area(series)).attr('fill', 'url(#mnEarnFill)');
    svg.append('path').attr('d', line(series)).attr('fill', 'none').attr('stroke', '#c77dff').attr('stroke-width', 2.5);
    const pays = pts.filter((p) => p.amount > 0);
    const tip = M.el('div', 'mn-tip'); tip.hidden = true; box.append(tip);
    const show = (p) => {
      tip.replaceChildren(document.createTextNode($t('summary.day', { x: p.day, x2: (/reserve/i.test(p.from) ? $t('common.reserveDuty') : (p.from || $t('summary.payment'))) })), Object.assign(M.el('b'), { textContent: '+' + M.ils(p.amount) }));
      tip.hidden = false;
      const left = Math.min(Math.max(x(p.day), 70), w - 70);
      tip.style.left = left + 'px'; tip.style.top = Math.max(y(p.cum) - 52, -6) + 'px'; tip.style.transform = 'translateX(-50%)';
    };
    svg.selectAll('circle.p').data(pays).join('circle').attr('class', 'p').attr('cx', (p) => x(p.day)).attr('cy', (p) => y(p.cum)).attr('r', 5).attr('fill', '#c77dff').attr('stroke', '#1A1B1E').attr('stroke-width', 3);
    svg.append('rect').attr('width', w).attr('height', h).attr('fill', 'transparent').on('pointermove', (ev) => {
      const [mx] = d3.pointer(ev); if (!pays.length) return;
      show(pays.reduce((a, b) => (Math.abs(x(b.day) - mx) < Math.abs(x(a.day) - mx) ? b : a)));
    }).on('pointerleave', () => { if (pays.length) show(pays[pays.length - 1]); });
    if (pays.length) show(pays[pays.length - 1]);
    else { const m = M.el('div', 'mn-empty', $t('summary.noIncomeRecordedThisMonth')); m.style.position = 'absolute'; m.style.inset = '0'; m.style.direction = 'rtl'; box.append(m); }
  });

  dash.draw('spend_total', (e) => {
    const d = dash.data('spend_now'); if (d.status === 'loading') return;
    unskel(e); e.textContent = d.status === 'ok' && d.data[0] ? M.ils(d.data[0].spent, true) : '—';
  });
  dash.draw('spend_chip', (e) => {
    const d = dash.data('spend_now'); e.replaceChildren();
    if (d.status === 'ok' && d.data[0]) { const c = M.chip(d.data[0].change, true); if (c) { c.title = $t('summary.vsLastMonth'); e.append(c); } }
  });
  // same colors as the categories on the year page's pie
  const N0 = window.ArnakText.cats, HE_COL = { [N0['Food & Drinks']]: '#EE5F1E', [N0.Hobbies]: '#F6A04D', [N0.Travel]: '#4FA3FF', [N0.Shopping]: '#B983FF', [N0.Subscriptions]: '#c77dff', [N0.Health]: '#FF6B9A', [N0.Transport]: '#FFD166', [N0.Bills]: '#8BD3DD', [N0['Going out']]: '#F28482', [N0.Studies]: '#9AD1A8', [N0.Other]: '#7A7C82', [$t('common.everythingElse')]: '#3A3B40' };
  const catCol = (c) => HE_COL[c] || '#7A7C82';
  dash.draw('spend_legend', (box) => {
    const d = dash.data('spend_cats'); if (d.status === 'loading') return;
    box.replaceChildren();
    if (bad(d.status)) { M.failed(box, $t('common.yourCategories')); return; }
    if (d.status !== 'ok' || !d.data.length) { box.append(M.el('div', 'mn-empty', $t('summary.noSpendingThisMonth'))); return; }
    d.data.forEach((r, i) => {
      const it = M.el('div'); const b = M.el('b'); const sw = M.el('span', 'mn-sw'); sw.style.background = catCol(r.category);
      b.append(sw, document.createTextNode(r.category));
      const v = M.el('span', 'n', M.ils(r.amount));
      it.append(b, v); box.append(it);
    });
  });
  dash.draw('spend_bar', (box) => {
    const d = dash.data('spend_cats'); box.replaceChildren();
    if (d.status !== 'ok') return;
    d.data.forEach((r, i) => { const s = M.el('i'); s.style.flex = String(Math.max(0, r.amount)); s.style.background = catCol(r.category); s.title = r.category + (r.share == null ? '' : ' ' + Math.round(r.share * 100) + '%'); box.append(s); });
  });

  const CASH_NAME = { income: $t('common.income'), expense: $t('common.spending'), saving: $t('common.savings') };
  dash.draw('cash_total', (e) => {
    const d = dash.data('cash_sum'); if (d.status === 'loading') return;
    unskel(e); const k = (window.MN_VIEW || {}).cash || 'expense'; e.dataset.field = k;
    e.textContent = d.status === 'ok' && d.data[0] && d.data[0][k] != null ? M.ils(d.data[0][k]) : '—';
  });
  dash.draw('cash_hint', (e) => {
    const k = (window.MN_VIEW || {}).cash || 'expense';
    e.textContent = k === 'saving' ? $t('summary.greenAboveTheLineMoney') : $t('summary.eachBarIsAMonth');
  });
  dash.draw('cash_caption', (e) => {
    const k = (window.MN_VIEW || {}).cash || 'expense';
    const end = window.MNH.monthName(window.MNH.selMonth());
    e.textContent = $t('summary.12MonthsTo', { name: CASH_NAME[k], x: end });
  });
  // savings can go below zero: draw from a zero line, green up for saved, red down for overspent
  function divergingBars(box, rows, k) {
    const W = box.clientWidth || 600, H = Math.max(150, box.clientHeight || 190), padB = 24, padR = 40, padT = 8;
    const L = new Map(rows.map((r) => [r.month, M.leftOf(r)])), none = (r) => L.get(r.month).why === 'none', part = (r) => (none(r) ? $t('common.noIncomeRecorded') : M.span(M.incomeOf(r.month))), val = (r) => L.get(r.month).v, has = rows.filter((r) => val(r) != null), lo = Math.min(0, d3.min(has, val)), hi = Math.max(0, d3.max(has, val));
    const y = d3.scaleLinear().domain([lo, hi]).nice(4).range([H - padB, padT]);
    const x = d3.scaleBand().domain(rows.map((r) => r.month)).range([0, W - padR]).padding(0.28);
    const sign = (v) => (v > 0 ? '+' : v < 0 ? '−' : '') + (Math.abs(v) >= 1000 ? (Math.abs(v) / 1000).toFixed(Math.abs(v) % 1000 === 0 ? 0 : 1) + 'K' : Math.abs(v));
    box.setAttribute('role', 'img'); box.setAttribute('aria-label', $t('summary.savingsByMonthAboveThe'));
    const svg = d3.select(box).append('svg').attr('width', W).attr('height', H).style('display', 'block').style('overflow', 'visible');
    for (const t of y.ticks(4)) {
      svg.append('line').attr('x1', 0).attr('x2', W - padR).attr('y1', y(t)).attr('y2', y(t)).attr('stroke', t === 0 ? '#5A5C62' : '#26272B').attr('stroke-width', t === 0 ? 1.5 : 1).attr('stroke-dasharray', t === 0 ? null : '3 4');
      svg.append('text').attr('x', W - padR + 8).attr('y', y(t) + 4).attr('fill', '#8C8F94').attr('font-size', 11).attr('text-anchor', 'start').attr('direction', 'ltr').attr('class','mn-amt').text(t === 0 ? '0' : sign(t));
    }
    const tip = M.el('div', 'mn-tip'); tip.hidden = true; box.append(tip);
    const last = rows.length - 1;
    const show = (r, i) => {
      const v = val(r), cx = x(r.month) + x.bandwidth() / 2, at = (top) => { tip.hidden = false; tip.style.left = Math.min(Math.max(cx, 70), W - 110) + 'px'; tip.style.transform = 'translateX(-50%)'; tip.style.top = Math.max(top - 58, -10) + 'px'; };
      if (v == null) { tip.replaceChildren(document.createTextNode(r.label), Object.assign(M.el('b'), { textContent: r.missing_in || r.missing_out ? $t('common.partial') : $t('common.noIncomeData') })); at(y(0)); return; }
      tip.replaceChildren(document.createTextNode(r.label + (v >= 0 ? $t('summary.leftOver') : $t('summary.moreWentOutThanCame'))), Object.assign(M.el('b'), { textContent: (v > 0 ? '+' : v < 0 ? '−' : '') + M.ils(Math.abs(v)) })); if (r.missing_in || r.missing_out || part(r)) tip.append(M.el('div', null, part(r) || $t('common.partial')));
      tip.querySelector('b').style.color = v >= 0 ? 'var(--ok)' : 'var(--bad)';
      at(v >= 0 ? y(v) : y(0));
    };
    rows.forEach((r, i) => {
      const v = val(r), y0 = y(0), y1 = y(v), on = i === last;
      const g = svg.append('g').style('cursor', 'default');
      g.append('rect').attr('x', x(r.month) - 4).attr('width', x.bandwidth() + 8).attr('y', 0).attr('height', H).attr('fill', 'transparent');
      if (v != null) g.append('rect').attr('x', x(r.month)).attr('width', x.bandwidth()).attr('y', Math.min(y0, y1)).attr('height', Math.max(1.5, Math.abs(y1 - y0))).attr('rx', 4)
        .attr('fill', v >= 0 ? (on ? '#c77dff' : '#6d35a3') : (on ? '#FF6B6B' : '#7A2E2E'));
      if (none(r)) g.append('circle').attr('class', 'no-inc').attr('cx', x(r.month) + x.bandwidth() / 2).attr('cy', y0 - 8).attr('r', 3).attr('fill', '#F5B83D');
      if (on || x.bandwidth() >= 22 || (rows.length - 1 - i) % 2 === 0) g.append('text')  // narrow screen: every other month
        .attr('x', x(r.month) + x.bandwidth() / 2).attr('y', H - 6).attr('text-anchor', 'middle').attr('font-size', 11).attr('fill', on ? '#F2F2F3' : '#8C8F94').attr('font-weight', on ? 600 : 400).text(M.monShort(r.month));
      g.on('pointerenter', () => show(r, i));
    });
    svg.on('pointerleave', () => { tip.hidden = true; });
  }

  dash.draw('cash_since', (box) => { const d = dash.data('cash'); M.flowNote(d.status === 'ok' && (window.MN_VIEW || {}).cash === 'saving' ? d.data : [], box); });
  dash.draw('cash_chart', (box) => {
    const d = dash.data('cash'); if (d.status === 'loading') return;
    box.replaceChildren();
    if (bad(d.status)) { M.failed(box, $t('summary.yourCashFlow')); return; }
    if (d.status !== 'ok') return;
    const k = (window.MN_VIEW || {}).cash || 'expense';
    const vals = d.data.map((r) => r[k]);
    if (k === 'saving') { if (d.data.some((r) => M.leftOf(r).v != null && (r.income || r.expense))) divergingBars(box, d.data, k); else { const n = window.mnLost('spending').concat(window.mnLost('income')); box.append(M.el('div', 'mn-empty', n.length && d.data.some((r) => r.income || r.expense) ? M.lostWords(n) : $t('summary.noIncomeData'))); } return; }
    const maxAbs = Math.max(1, ...vals.map((v) => Math.abs(v)));
    const ysc = d3.scaleLinear().domain([0, maxAbs]).nice(3);
    const ticks = ysc.ticks(3);
    const top = Math.max(ysc.domain()[1], maxAbs);
    const short = (v) => (v >= 1000 ? (v / 1000).toFixed(v % 1000 === 0 ? 0 : 1) + 'K' : String(v));
    box.setAttribute('role', 'img'); box.setAttribute('aria-label', $t('summary.byMonthLast12Months', { name: CASH_NAME[k] }));
    for (const t of ticks) { const gl = M.el('div', 'mn-gl'); gl.style.bottom = `calc(26px + ${(t / top) * 100}% * (1 - 26/190))`; gl.style.bottom = 26 + (t / top) * (box.clientHeight - 26 || 164) + 'px'; gl.append(M.el('span', 'n', short(t))); box.append(gl); }
    const cols = M.el('div', 'mn-cols'); box.append(cols);
    const tip = M.el('div', 'mn-tip'); tip.hidden = true; box.append(tip);
    const n = d.data.length;
    const showTip = (r, col, i) => {
      tip.replaceChildren(document.createTextNode(r.label), Object.assign(M.el('b'), { textContent: M.ils(r[k]) }));
      tip.hidden = false;
      const bw = (box.clientWidth - 40) / n; const cx = bw * i + bw / 2;
      tip.style.left = Math.min(Math.max(cx, 60), box.clientWidth - 100) + 'px'; tip.style.transform = 'translateX(-50%)';
      const bh = (Math.abs(r[k]) / top) * (box.clientHeight - 26);
      tip.style.top = Math.max(box.clientHeight - 26 - bh - 58, -10) + 'px';
    };
    d.data.forEach((r, i) => {
      const col = M.el('div', 'mn-col' + (i === n - 1 ? ' on' : ''));
      const b = M.el('div', 'mn-b'); b.style.height = (Math.abs(r[k]) / top) * 100 + '%';
      if (r[k] < 0) b.style.background = 'linear-gradient(#7A2E2E,#3A1717)';
      col.append(b, M.el('span', 'mn-ml', M.monShort(r.month)));
      col.addEventListener('pointerenter', () => { cols.querySelectorAll('.mn-col').forEach((c) => c.classList.toggle('hov', c === col)); showTip(r, col, i); });
      cols.append(col);
    });
    cols.addEventListener('pointerleave', () => { cols.querySelectorAll('.mn-col').forEach((c) => c.classList.remove('hov')); showTip(d.data[n - 1], null, n - 1); });
    showTip(d.data[n - 1], null, n - 1);
  });

  dash.draw('bills', (box) => {
    const d = dash.data('due'); if (d.status === 'loading') return;
    box.replaceChildren();
    if (bad(d.status)) { M.failed(box, $t('common.upcomingPayments')); return; }
    if (d.status !== 'ok' || !d.data.length) { box.append(M.el('div', 'mn-empty', $t('summary.noUpcomingCharges'))); return; }
    for (const s of d.data) {
      const row = M.el('div', 'mn-bill');
      const t = M.el('div', 'mn-bt', s.sub ? s.what.replace(/\s*\(.*?\)\s*/g, ' ').trim() : s.what);
      t.append(M.el('small', null, M.dueDay(s)));
      const a = M.el('div', 'mn-ba n', M.ils(s.amount, true)); if (s.sub) a.append(M.el('small', null, M.every(s.sub)));
      row.append(M.brand(s.what, s.sub ? 'Subscriptions' : 'Bills'), t, a); box.append(row);
    }
  });

  const HE_CAT = window.ArnakText.cats;
  dash.draw('recent_rows', (tb) => {
    const d = dash.data('recent'); if (d.status === 'loading') return;
    tb.replaceChildren();
    if (bad(d.status)) { const tr = M.el('tr'); const td = M.el('td', 'mn-err', $t('common.couldntLoadYourPurchases')); td.colSpan = 5; tr.append(td); tb.append(tr); return; }
    if (d.status !== 'ok') return;
    for (const r of d.data) {
      const tr = M.el('tr'); tr.dataset.key = String(r.row);
      const a = M.el('span', 'mn-act'); const nm = M.el('span', null, r.merchant.replace(/\s*\(.*?\)\s*/g, ' ').trim()); nm.append(M.el('small', null, HE_CAT[r.category] || r.category));
      a.append(M.brand(r.merchant, r.category), nm);
      const td1 = M.el('td'); td1.append(a);
      const ok = M.el('span', 'mn-ok'); ok.append(M.el('i', null, '✓'), document.createTextNode($t('summary.paid')));
      const td4 = M.el('td'); td4.append(ok);
      tr.append(td1, M.el('td', null, M.dayHe(r.date)), M.el('td', 'mn-sub', r.what || ''), M.el('td', 'n', M.ils(-r.amount, true)), td4);
      tb.append(tr);
    }
  });
})();

;
/* ---------- drawings: bank ---------- */
(function () {
  const M = window.MN;
  dash.draw('bank_name', (e) => { const d = dash.data('bank_head'); e.textContent = d.status !== 'ok' ? '' : d.data[0] ? d.data[0].name : (window.ARNAK_ME || {}).bankName || ''; e.style.display = e.textContent ? '' : 'none'; });
  /* other bank accounts and deposits, each a row of the Investments tab */
  dash.draw('bal_more', (box) => {
    const d = dash.data('holdings'), l = d.status === 'ok' ? d.data.filter((h) => h.kind === 'bank' && M.besides(h)) : [];          // the one account there is, is the headline
    const line = (name, v) => { const r = M.el('div'), s = M.el('span', null, name); s.title = name; s.dir = 'auto'; r.append(s, M.el('b', 'n', M.ils(v))); return r; };
    const rest = l.length > 4 && !box.dataset.all ? l.splice(3) : [], sum = rest.length && rest.every((h) => h.value != null) ? rest.reduce((a, h) => a + h.value, 0) : null;
    box.replaceChildren(...l.map((h) => line(h.name, h.value)));
    if (rest.length) { const r = M.el('button'); r.type = 'button'; r.append(...line($t('bank.andMore', { n: rest.length }), sum).children); r.setAttribute('aria-expanded', 'false'); r.onclick = () => { box.dataset.all = '1'; dash.draw('bal_more'); }; box.append(r); }
    if (window.mnPageGrid) window.mnPageGrid.room('bank', 'balance', box.childElementCount ? Math.ceil((box.childElementCount * 27 + 10) / 20) : 0);

  });
  dash.draw('bal_value', (e) => {
    const d = dash.data('bank_head'); if (d.status === 'loading' || ((d.data || [])[0] || {}).wait) return;
    e.classList.remove('dash-skeleton'); e.classList.toggle('mn-part', d.status === 'ok' && !!d.data[0] && d.data[0].partial); e.textContent = d.status === 'ok' && d.data[0] ? M.ils(d.data[0].balance) : '—';
  });
  dash.draw('bal_at', (e) => {
    const d = dash.data('bank_now'); e.parentElement.style.display = d.status === 'ok' && !d.data[0] ? 'none' : '';
    e.textContent = d.status === 'ok' && d.data[0] ? M.dayHe(d.data[0].at) + (d.data[0].at.length > 10 ? ', ' + d.data[0].at.slice(11) : '') : '—';
  });
  dash.draw('bal_note', (e) => {
    const d = dash.data('bank_now');
    e.textContent = d.status === 'ok' && d.data[0] && d.data[0].note ? d.data[0].note : '';
  });
  dash.draw('bank_in_total', (e) => {
    const d = dash.data('earn_now'); if (d.status === 'loading') return;
    e.classList.remove('dash-skeleton'); e.textContent = d.status === 'ok' && d.data[0] ? M.ils(d.data[0].total, true) : '—';
  });
  dash.draw('bank_in_list', (box) => {
    const d = dash.data('income_now'); if (d.status === 'loading') return;
    box.replaceChildren();
    if (d.status === 'error') { M.failed(box, $t('common.yourIncome')); return; }
    if (d.status !== 'ok' || !d.data.length) { box.append(M.el('div', 'mn-empty', $t('bank.noMoneyInThisMonth'))); return; }
    for (const r of d.data) {
      const row = M.el('div', 'mn-bill');
      const lg = M.el('span', 'mn-lg'); lg.style.background = '#12301F'; lg.style.color = '#3DD68C'; lg.textContent = '+';
      const heFrom = /reserve/i.test(r.from) ? $t('common.reserveDutyPay') : r.from; const heType = { 'Reserve duty': $t('common.reserveDuty'), Salary: $t('bank.salary'), Scholarship: $t('bank.scholarship'), Refund: $t('common.refund'), Other: $t('bank.other') }[r.type] || r.type;
      const t = M.el('div', 'mn-bt', heFrom); t.append(M.el('small', null, M.dayHe(r.date) + (heType ? ' · ' + heType : '')));
      row.append(lg, t, M.el('div', 'mn-ba n up', '+' + M.ils(r.amount, true)));
      box.append(row);
    }
  });
  dash.draw('moves_rows', (tb) => {
    const d = dash.data('bank_moves'); if (d.status === 'loading') return;
    tb.replaceChildren();
    if (d.status !== 'ok') return;
    for (const r of d.data.slice(0, 5)) { // the 5 newest, so the card stays short
      const tr = M.el('tr'); tr.dataset.key = String(r.row);
      const inn = /^in/i.test(r.dir) || r.amount > 0 && !/^out/i.test(r.dir);
      tr.append(M.el('td', null, r.what), M.el('td', null, M.dayHe(r.date) + (r.time ? ', ' + r.time : '')), M.el('td', 'n ' + (inn ? 'up' : 'dn'), (inn ? '+' : '−') + M.ils(Math.abs(r.amount), true)), M.el('td', 'n', r.balance == null ? '—' : M.ils(r.balance)));
      tb.append(tr);
    }
  });
  dash.draw('moves_empty', (p) => {
    const d = dash.data('bank_moves');
    const empty = d.status === 'ok' && !d.data.length;
    p.textContent = empty ? $t('bank.noActivityYetOnceText', { bank: M.bankName() }) : '';
    p.hidden = !empty;
  });
})();

;
/* ---------- drawings: stocks ---------- */
(function () {
  const M = window.MN;
  const CUR = { '$': 'USD', '₪': 'ILS', '€': 'EUR', '£': 'GBP', p: 'GBX' };
  const priceTxt = (h) => (h.price == null ? '—' : M.curTxt(h.price, CUR[h.cur] || h.cur));
  const atTxt = (d, y) => $t('investments.from', { x: window.ArnakText.short(d, y || d.slice(0, 4) !== String(new Date().getFullYear())) });      // an older price says from when
  dash.draw('tickers', (box) => {
    const d = dash.data('holdings'); if (d.status === 'loading') return;
    box.replaceChildren();
    if (d.status === 'error') { M.failed(box, $t('investments.thePrices')); return; }
    if (d.status !== 'ok') return;
    const pick = window.ArnakHoldings.cards(d.data.filter((h) => h.excellence)).concat(d.data.filter((h) => h.key === 'harel'));
    for (const h of pick) {
      const c = M.el('section', 'mn-card'); c.id = 'tick-' + h.key;
      const th = M.el('div', 'mn-th'); const nm = M.el('div'); nm.append(M.el('div', 'mn-t1', h.name), M.el('div', 'mn-t2', h.sub));
      th.append(M.hlogo(h), nm);
      const big = h.price != null ? priceTxt(h) : M.ils(h.value);
      const vs = M.el('div', 'mn-vs');
      let lab = $t('investments.today'), val = h.day;
      if (h.day == null && h.yearly != null) { lab = $t('investments.aYear'); val = h.yearly; }
      if (h.day == null && h.yearly == null && h.pl_pct != null) { lab = $t('investments.vsCost'); val = h.pl_pct; }
      if (h.at && h.day == null) { lab = atTxt(h.at); val = null; }
      const v = M.el('span', 'n ' + (val == null ? '' : val >= 0 ? 'up' : 'dn'), val == null ? (h.at ? '' : '—') : (val >= 0 ? '▲ ' : '▼ ') + M.P1(val));
      v.title = lab; const lb = M.el('small', null, lab);
      const px = M.el('div', 'mn-pxr'); px.append(M.el('span', 'mn-px n', big), v, lb);
      c.append(th, px); window.mnClickable(c, h.key, h.name);
      box.append(c);
    }
  });
  dash.draw('split', (box) => {
    const d = dash.data('holdings'); if (d.status === 'loading') return;
    box.replaceChildren();
    if (d.status !== 'ok') return;
    const port = d.data.filter((h) => h.excellence);
    const sum = port.reduce((s, h) => s + (h.value || 0), 0), tot = sum || 1;
    const bar = M.el('div', 'mn-split'), wide = box.clientWidth, fits = (v) => v / tot > 0.05 && (!wide || (v / tot) * wide > 50);
    port.forEach((h) => { const s = M.el('i'); s.style.flex = String(h.value || 0); s.style.background = h.color || '#5A5C61'; s.title = h.name + ' ' + Math.round(((h.value || 0) / tot) * 100) + '%'; bar.append(s); });
    const ch = M.el('div', 'mn-spch'); const lab = M.el('div', 'mn-splab');
    port.forEach((h) => {
      const c = M.el('span', 'n'); c.style.flex = String(h.value || 0); c.style.minWidth = '0';
      if (h.pl_pct != null && fits(h.value)) { c.textContent = (h.pl_pct >= 0 ? '▲ ' : '▼ ') + M.P1(h.pl_pct); c.style.color = h.pl_pct >= 0 ? 'var(--ok)' : '#FF6B6B'; }
      ch.append(c);
      if (fits(h.value)) lab.append(M.el('span', null, h.name + ' ' + Math.round((h.value / tot) * 1000) / 10 + '%'));
    });
    box.prepend(ch); box.append(bar, lab);
    const pctMode = window.MN_VIEW && window.MN_VIEW.split === 'pct';
    const lst = M.el('div', 'mn-spl'); box.append(lst);
    for (const h of port) {
      const li = M.el('div', 'mn-li2'); window.mnClickable(li, h.key, h.name);
      const share = Math.round((h.value / tot) * 1000) / 10 + '%';
      const nm = M.el('div', 'nm'); const tx = M.el('div', null, h.name); tx.append(M.el('small', null, pctMode ? (h.cost != null ? $t('investments.cost', { amount: M.ils(h.cost) }) : '') : $t('investments.ofPortfolio', { x: share })));
      nm.append(M.hlogo(h), tx);
      const vl = M.el('div', 'vl');
      if (pctMode) vl.append(M.el('b', 'n', share), M.el('small', 'n ' + (h.pl_pct == null ? '' : h.pl_pct >= 0 ? 'up' : 'dn'), h.pl_pct != null ? (h.pl_pct >= 0 ? '▲ ' : '▼ ') + M.P1(h.pl_pct) : ''));
      else vl.append(M.el('b', 'n', M.ils(h.value, true)), M.el('small', 'n', h.cost != null ? $t('investments.cost', { amount: M.ils(h.cost) }) : ''));
      li.append(nm, vl); lst.append(li);
    }
    const both = port.filter((h) => h.cost != null && h.value != null), cost = both.reduce((s2, h) => s2 + h.cost, 0), gain = both.reduce((s2, h) => s2 + h.value, 0) - cost;
    const ft = M.el('div', 'mn-spt'); const gl = both.length ? M.el('span', 'n ' + (gain >= 0 ? 'up' : 'dn'), (gain >= 0 ? '+' : '−') + M.ils(Math.abs(gain)) + ' · ' + M.P1(cost ? gain / cost : 0)) : M.el('span', 'n', '—');
    const lft = M.el('div'); lft.append(M.el('div', null, $t('investments.totalProfit')), gl); lft.style.textAlign = 'left';
    const rt = M.el('div'); rt.append(M.el('div', null, $t('investments.portfolioTotal')), M.el('b', 'n' + (port.some((h) => h.value == null) ? ' mn-part' : ''), port.length ? M.ils(sum) : '—'));
    ft.append(rt, lft); box.append(ft);
  });
  dash.draw('pf_now', (e) => {
    const d = dash.data('worth'); if (d.status === 'loading') return;
    e.classList.remove('dash-skeleton'); e.textContent = d.status === 'ok' && d.data[0] && (dash.data('holdings').data || []).some((h) => h.excellence) ? M.ils(d.data[0].excellence, true) : '—';
    e.classList.toggle('mn-part', d.status === 'ok' && !!d.data[0] && d.data[0].missing_inv.length > 0);
  });
  /* a range of the Excellence line: the points to draw and the point to measure from (like TradingView) */
  /* the "with deposits" view swaps in the line where each deposit is a jump */
  window.mnPfData = (data) => (window.MN_VIEW && window.MN_VIEW.pfJumps ? data.map((r) => (r.vj == null ? r : Object.assign({}, r, { value: r.vj }))) : data);
  /* "all" starts at the first verified statement; choosing it again goes back to 2022, where the values are estimates */
  window.mnFirstVerified = () => { const d = dash.data('st_positions'); return d.status === 'ok' && d.data.length ? d.data.reduce((m, r) => (r.date < m ? r.date : m), '9999') : null; };
  window.mnAllLabel = (short) => { const f = window.mnFirstVerified(); if (!f) return short ? $t('common.all') : $t('common.all'); if (window.MN_VIEW && window.MN_VIEW.allOld) return short ? $t('investments.since2022') : $t('investments.since2022Estimated'); return short ? $t('common.all') : $t('investments.since', { x: window.ArnakText.short(f, true) }); };
  window.mnPfWin = (data, rg) => {
    const T = (d) => new Date(String(d).slice(0, 10) + 'T00:00:00Z'), iso = (x) => x.toISOString().slice(0, 10);
    const real = data.map((r) => ({ t: T(r.date), v: r.vj != null ? r.vj : r.value, daily: r.daily, now: r.now }));      // each deposit on its own day: the only line gains may be measured on
    data = window.mnPfData(data);
    const pts = data.map((r) => ({ t: T(r.date), v: r.value, now: r.now, daily: r.daily }));
    const n = pts.length, end = pts[n - 1].t, ver = rg === 'all' && !(window.MN_VIEW && window.MN_VIEW.allOld) ? window.mnFirstVerified() : null; let from;
    if (rg === '1d' || rg === '5d') { const dl = pts.filter((p) => p.daily || p.now); const k = rg === '1d' ? 1 : 5; from = dl.length > k ? dl[dl.length - 1 - k].t : pts[0].t; }
    else if (rg === 'ytd') from = new Date(Date.UTC(end.getUTCFullYear(), 0, 1));
    else if (rg === 'all') from = ver ? T(ver) : pts[0].t;
    else { from = new Date(end); from.setUTCMonth(from.getUTCMonth() - ({ '1m': 1, '3m': 3, '6m': 6, '1y': 12 }[rg] || 12)); }
    let bi = 0; for (let i = 0; i < n; i++) { if (pts[i].t <= from) bi = i; else break; }
    const win = pts.slice(bi), base = real[bi], last = real[n - 1];
    /* money he moved in or out after the starting point is not profit */
    const dep = ((window.ArnakDeposits && window.ArnakDeposits.list()) || []).map((r) => ({ t: T(r.d), a: r.a })).filter((r) => r.t > base.t && r.t <= last.t);
    const net = dep.reduce((s, r) => s + r.a, 0), gain = last.v - base.v - net;
    /* return: month by month between known values (Modified Dietz), chained; approximate whenever money moved in between */
    const s0 = real.slice(bi).findIndex((p) => p.v > 0), b0 = s0 < 0 ? null : real[bi + s0];
    const vals = b0 ? [b0, ...real.slice(bi + s0 + 1, n - 1).filter((p) => !p.daily), last].map((p) => ({ date: iso(p.t), value: p.v, status: p.daily || p.now ? 'estimated' : 'verified' })) : [];
    const r = vals.length > 1 && vals[0].date < vals[vals.length - 1].date ? window.ArnakInvest.twr(vals.filter((x, i) => !i || x.date > vals[i - 1].date), dep.map((x) => ({ date: iso(x.t), amount: x.a, status: 'verified' })), vals[0].date, vals[vals.length - 1].date) : null;
    return { pts: win.length >= 2 ? win : pts.slice(-2), base, last, dep, net, gain, vals, pct: r ? r.total : null, approx: !r || !r.exact };
  };
  /* today's total isn't known in full: the gain is measured up to the last day that is */
  window.mnUpto = (w) => (w.last.now ? '' : $t('investments.to', { x: window.ArnakText.short(w.last.t.toISOString()) }));
  /* how exact a return is: shown on hover (desktop) or in the return's details (phone), not beside the figure */
  window.mnRetNote = (w) => (w && w.pct != null && w.approx ? $t('investments.estimatedReturnThePortfoliosValue') : '');
  window.MN_RANGES = [['5d', $t('common.past5Days')], ['1m', $t('common.pastMonth')], ['6m', $t('common.past6Months')], ['ytd', $t('common.yearToDate')], ['1y', $t('common.pastYear')], ['all', $t('common.all')]];
  dash.draw('pf_chip', (e) => {
    const d = dash.data('pf_line'), miss = ((dash.data('worth').data || [])[0] || {}).missing_inv || []; e.replaceChildren();
    if (miss.length) e.append(M.el('span', 'mn-miss', $t('investments.missing', { x: miss.join(', ') })));
    if (d.status !== 'ok' || d.data.length < 2) return;
    const rg = (window.MN_VIEW && window.MN_VIEW.range) || '1y';
    const w = window.mnPfWin(d.data, rg); if (w.pct == null) return;
    const diff = w.gain, c = M.chip(w.pct);
    const lab = (rg === 'all' ? window.mnAllLabel() : (window.MN_RANGES.find((r) => r[0] === rg) || [, ''])[1]) + window.mnUpto(w);
    const money = (diff >= 0 ? '+' : '−') + window.ArnakText.sign + Math.round(Math.abs(diff)).toLocaleString('en-US'), part = '(' + c.textContent.replace(/\s*[↑↓]$/, '') + ')';
    /* the money and the return can point different ways when deposits came in: then each gets its own colour */
    if (Math.round(diff) && Math.abs(w.pct) >= 0.0005 && diff > 0 !== w.pct > 0) { c.className = 'mn-chip flat'; c.append(M.el('span', diff > 0 ? 'up' : 'dn', '\u2066' + money + '\u2069'), ' ', M.el('span', w.pct > 0 ? 'up' : 'dn', '\u2066' + part + '\u2069'), M.el('span', null, ' · ' + lab)); c.firstChild.remove(); }
    else c.textContent = '\u2066' + money + ' ' + part + '\u2069 · ' + lab;
    c.title = window.mnRetNote(w); e.append(c);
  });
  dash.draw('pf_ranges', (e) => {
    const d = dash.data('pf_line'); e.replaceChildren();
    if (d.status !== 'ok' || d.data.length < 2) return;
    const cur = (window.MN_VIEW && window.MN_VIEW.range) || '1y';
    for (const [k, lab] of window.MN_RANGES) {
      const w = window.mnPfWin(d.data, k), ch = w.pct;
      const b = M.el('button', 'pf-rg' + (k === cur ? ' on' : '')); b.type = 'button'; b.setAttribute('role', 'tab'); b.setAttribute('aria-selected', String(k === cur)); b.title = window.mnRetNote(w);
      const pc = M.el('b', ch == null ? 'flat' : Math.abs(ch) < 0.0005 ? 'flat' : ch > 0 ? 'good' : 'bad');
      if (ch == null) pc.textContent = '—';
      else { const sg = (ch > 0 ? '+' : ch < 0 ? '−' : ''); pc.append(M.el('span', 'l', '\u2066' + sg + Math.abs(ch * 100).toFixed(2) + '%\u2069'), M.el('span', 's', '\u2066' + sg + Math.abs(ch * 100).toFixed(1) + '%\u2069')); }
      const SH = { '1d': $t('common.1d'), '5d': $t('common.5d'), '1m': $t('investments.1m'), '3m': $t('common.3m'), '6m': $t('common.6m'), ytd: $t('investments.ytd'), '1y': $t('common.1y'), all: $t('common.all') };
      b.append(M.el('span', 'l', k === 'all' ? window.mnAllLabel(true) : lab), M.el('span', 's', k === 'all' ? window.mnAllLabel(true) : SH[k]), pc);
      b.addEventListener('click', () => { window.MN_VIEW.allOld = k === 'all' && window.MN_VIEW.range === 'all' ? !window.MN_VIEW.allOld : false; window.MN_VIEW.range = k; dash.draw('pf_chart'); dash.draw('pf_chip'); dash.draw('pf_ranges'); });
      e.append(b);
    }
    if (window.ArnakPerf) window.ArnakPerf.ranges(e);
  });
  document.querySelectorAll('.pf-mode button').forEach((b) => b.addEventListener('click', () => {
    window.MN_VIEW.pfJumps = b.dataset.m === 'jumps';
    window.MN_VIEW.pfMode = b.dataset.m && b.dataset.m !== 'jumps' ? b.dataset.m : null;
    dash.draw('pf_chip');
    document.querySelectorAll('.pf-mode button').forEach((x) => { x.classList.toggle('on', x === b); x.setAttribute('aria-selected', String(x === b)); });
    dash.draw('pf_chart'); if (window.ArnakPerf) dash.draw('pf_ranges');
  }));
  dash.draw('worth_total', (e) => {
    const d = dash.data('worth'); if (d.status === 'loading') return;
    e.classList.remove('dash-skeleton'); e.textContent = d.status === 'ok' && d.data[0] ? M.ils(d.data[0].owned ?? d.data[0].total) : '—';
  });
  dash.draw('checked', (e) => {
    const d = dash.data('live_prices'); if (d.status === 'loading') return;
    const r = d.status === 'ok' ? d.data.find((x) => x.name === 'Prices checked') : null;
    const t = r && r.text ? String(r.text) : '';
    const today = $today();
    e.textContent = $t('investments.portfolioSavingsAndBank', { date: (t ? $t('investments.checked', { date: (t.slice(0, 10) === today ? $t('investments.today2') : M.dayHe(t.slice(0, 10)) + ' '), x: t.slice(11, 16) }) : $t('investments.pricesNotCheckedYet')) });
  });
  /* the value over time, with a dot for each deposit. pts: { t, v, daily, now }; moves: { t, a }; o: money (how an amount is written), name, put (the line of what was paid in) */
  window.mnValueChart = (box, pts, moves, short, o = {}) => {
    const w = box.clientWidth || 500, h = box.clientHeight || 300, padB = 22, padL = 46, all = o.put ? [...pts, ...o.put] : pts;
    const x = d3.scaleUtc(d3.extent(pts, (p) => p.t), [padL, w - 6]);
    const y = d3.scaleLinear([d3.min(all, (p) => p.v) * 0.92, d3.max(all, (p) => p.v) * 1.04], [h - padB, 8]).nice();
    const svg = d3.select(box).append('svg').attr('width', w).attr('height', h).attr('viewBox', `0 0 ${w} ${h}`).attr('role', 'img').attr('aria-label', o.name || $t('investments.excellencePortfolioValueOverTime', { broker: M.brokerName() }));
    const yt = y.ticks(4), small = yt.length > 1 && yt[1] - yt[0] < 1000;
    svg.append('g').selectAll('line').data(yt).join('line').attr('x1', padL).attr('x2', w).attr('y1', y).attr('y2', y).attr('stroke', '#26272B');
    svg.append('g').selectAll('text').data(yt).join('text').attr('x', padL - 6).attr('y', (v) => y(v) + 4).attr('text-anchor', 'end').attr('font-size', 11).attr('fill', '#8C8F94').attr('class','mn-amt').text((v) => (small ? Math.round(v).toLocaleString('en-US') : Math.round(v / 1000) + 'K'));
    /* long views: one tick and divider per year; shorter views: the usual ticks, each with a divider */
    const spanDays = (x.domain()[1] - x.domain()[0]) / 864e5, yearly = spanDays > 730;
    const xt = yearly ? x.ticks(d3.utcYear.every(1)).filter((t) => x(t) > padL + 1) : x.ticks(Math.max(2, Math.min(Math.floor(w / 110), pts.length < 5 ? pts.length : 99)));
    svg.append('g').selectAll('line').data(xt).join('line').attr('x1', x).attr('x2', x).attr('y1', 8).attr('y2', h - padB).attr('stroke', '#2E3036').attr('stroke-width', 1);
    svg.append('g').selectAll('text').data(xt).join('text').attr('x', x).attr('y', h - 4).attr('text-anchor', 'middle').attr('font-size', 11).attr('fill', '#8C8F94').text((t) => (yearly ? String(t.getUTCFullYear()) : (short ? $d({ day: 'numeric', month: 'short', timeZone: 'UTC' }) : $d({ month: 'short', year: '2-digit', timeZone: 'UTC' })).format(t)));
    svg.append('path').attr('d', d3.line().x((p) => x(p.t)).y((p) => y(p.v))(pts)).attr('fill', 'none').attr('stroke', '#c77dff').attr('stroke-width', 2).attr('stroke-linejoin', 'round');
    if (o.put) svg.append('path').attr('d', d3.line().x((p) => x(p.t)).y((p) => y(p.v)).curve(d3.curveStepAfter)(o.put)).attr('fill', 'none').attr('stroke', '#8F929A').attr('stroke-width', 1.5).attr('stroke-dasharray', '5 4');
    const peak = pts.reduce((a, b) => (b.v > a.v ? b : a));
    /* deposit points: on the line at the deposit date */
    const vAt = (t) => { let i = pts.findIndex((p) => p.t >= t); if (i <= 0) return pts[Math.max(i, 0)].v; if (i < 0) return pts[pts.length - 1].v; const a = pts[i - 1], b = pts[i]; return a.v + (b.v - a.v) * ((t - a.t) / (b.t - a.t || 1)); };
    const t0 = pts[0].t;
    const deps = moves.map((r) => ({ ...r })).filter((r) => r.t >= t0 && r.t <= pts[pts.length - 1].t).map((r) => Object.assign(r, { v: vAt(r.t) }));
    const kfmt = (a) => (a >= 0 ? '+' : '−') + (Math.abs(a) >= 1000 ? (Math.round(Math.abs(a) / 100) / 10).toString().replace(/\.0$/, '') + 'K' : Math.round(Math.abs(a)));
    const dg = svg.append('g');
    for (const r of deps) {
      const cx = x(r.t), cy = y(r.v), inn = r.a >= 0;
      dg.append('circle').attr('cx', cx).attr('cy', cy).attr('r', 4.5).attr('fill', inn ? '#30A46C' : '#1A1B1E').attr('stroke', inn ? '#1A1B1E' : '#8C8F94').attr('stroke-width', inn ? 1.5 : 2);
    }
    const mark = svg.append('g');
    const tip = M.el('div', 'mn-tip'); tip.hidden = true; box.append(tip);
    const show = (p, label) => {
      mark.selectAll('*').remove();
      mark.append('line').attr('x1', x(p.t)).attr('x2', x(p.t)).attr('y1', 6).attr('y2', h - padB).attr('stroke', '#E5484D').attr('stroke-width', 1.5);
      mark.append('rect').attr('x', x(p.t) - 5).attr('y', y(p.v) - 5).attr('width', 10).attr('height', 10).attr('transform', `rotate(45 ${x(p.t)} ${y(p.v)})`).attr('fill', '#E5484D').attr('stroke', '#1A1B1E').attr('stroke-width', 2);
      const dl = p.now ? $t('common.today') : p.daily ? $d({ day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(p.t) : $d({ month: 'long', year: 'numeric', timeZone: 'UTC' }).format(p.t);
      tip.replaceChildren(document.createTextNode(dl + (label ? ' · ' + label : '')), Object.assign(M.el('b'), { textContent: o.money ? o.money(p.v) : M.ils(p.v) }));
      tip.hidden = false;
      tip.style.left = Math.min(Math.max(x(p.t), 80), w - 80) + 'px'; tip.style.transform = 'translateX(-50%)'; tip.style.top = Math.max(y(p.v) - 58, -8) + 'px';
    };
    const hov = (ev) => {
      const [mx] = d3.pointer(ev); const t = x.invert(mx);
      const dn = deps.reduce((a, b) => (!a || Math.abs(x(b.t) - mx) < Math.abs(x(a.t) - mx) ? b : a), null);
      if (dn && Math.abs(x(dn.t) - mx) < (ev.pointerType === 'mouse' ? 10 : 16)) { show({ t: dn.t, v: dn.v, daily: true }, (dn.a >= 0 ? $t('investments.deposit') : $t('investments.withdrawal')) + (o.money ? o.money(Math.abs(dn.a)) : window.ArnakText.sign + Math.round(Math.abs(dn.a)).toLocaleString('en-US'))); return; }
      const p = pts.reduce((a, b) => (Math.abs(b.t - t) < Math.abs(a.t - t) ? b : a)); show(p, p === peak ? $t('investments.high') : '');
    };
    svg.append('rect').attr('x', padL).attr('width', w - padL).attr('height', h).attr('fill', 'transparent').on('pointermove', hov).on('pointerdown', hov).on('pointerleave', (ev) => { if (ev.pointerType === 'mouse') show(peak, $t('investments.high')); });
    show(peak, $t('investments.high'));
  };
  /* each year as its own line. allS: { Y, pts: { x: day of the year, v: return, t } } */
  window.mnSeasons = (box, allS) => {
      const COLY = ['#5B8CFF', '#3DD68C', '#F5B454', '#E5577F', '#B57BFF', '#4FC3D9'], doy = (t) => (t - Date.UTC(t.getUTCFullYear(), 0, 1)) / 864e5;
      if (!allS.length) return;
      const yMax = allS[allS.length - 1].Y, yMin = allS[0].Y;
      allS.forEach((s2) => { s2.c = COLY[(yMax - s2.Y) % COLY.length]; });
      const V = window.MN_VIEW;
      if (!(V.seaFrom >= yMin && V.seaFrom <= yMax)) V.seaFrom = yMin;
      if (!(V.seaTo >= yMin && V.seaTo <= yMax) || V.seaTo < V.seaFrom) V.seaTo = yMax;
      /* top bar: year-range slider and the Average switch */
      const bar = M.el('div', 'sea-bar');
      const avgB = M.el('button', 'sea-avg' + (V.seaAvg ? ' on' : '')); avgB.type = 'button'; avgB.setAttribute('aria-pressed', String(!!V.seaAvg));
      avgB.innerHTML = '<svg width="18" height="10" viewBox="0 0 18 10" aria-hidden="true"><path d="M1 8 L5 4 L9 6 L13 2 L17 4" fill="none" stroke="currentColor" stroke-width="1.6" stroke-dasharray="2 2" stroke-linecap="round"/></svg>';
      avgB.append(M.el('span', '', $t('common.average')));
      const rgW = M.el('div', 'sea-rg'); const many = yMax > yMin;
      if (many) {
        /* pointer-driven: the thumb follows the finger freely, the years update as it crosses each midpoint, and on release it eases onto the nearest year */
        const span = yMax - yMin, fr = (Y) => (Y - yMin) / span;
        const lo = M.el('span', 'n e'), hi = M.el('span', 'n e');
        const tr = M.el('div', 'tr'); const fill = M.el('i', 'fill'); tr.append(fill);
        for (let Y = yMin; Y <= yMax; Y++) { const tk = M.el('b', 'tk'); tk.style.left = (fr(Y) * 100) + '%'; tr.append(tk); }
        const mkT = (lab) => { const wr = M.el('span', 'tw'); const k = M.el('span', 'th'); k.tabIndex = 0; k.setAttribute('role', 'slider'); k.setAttribute('aria-label', lab); k.setAttribute('aria-valuemin', yMin); k.setAttribute('aria-valuemax', yMax); wr.append(k); tr.append(wr); return { wr, k, f: 0 }; };
        const A = mkT($t('investments.fromYear')), B = mkT($t('investments.toYear'));
        A.f = fr(V.seaFrom); B.f = fr(V.seaTo);
        const place = () => {
          A.wr.style.transform = `translateX(${A.f * 100}%)`; B.wr.style.transform = `translateX(${B.f * 100}%)`;
          fill.style.transform = `translateX(${A.f * 100}%) scaleX(${Math.max(B.f - A.f, 0.0001)})`;
          lo.textContent = String(V.seaFrom); hi.textContent = String(V.seaTo);
          A.k.setAttribute('aria-valuenow', V.seaFrom); B.k.setAttribute('aria-valuenow', V.seaTo);
        };
        const setY = (T, Y) => { const key = T === A ? 'seaFrom' : 'seaTo'; if (V[key] !== Y) { V[key] = Y; place(); paint(); } };
        let drag = null;
        const move = (ev) => {
          if (!drag) return; const r = tr.getBoundingClientRect();
          let f = Math.min(1, Math.max(0, (ev.clientX - r.left) / r.width));
          if (drag === A) f = Math.min(f, B.f); else f = Math.max(f, A.f);
          drag.f = f; setY(drag, yMin + Math.round(f * span)); place();
        };
        const end = () => { if (!drag) return; const T = drag; drag = null; tr.classList.remove('drag'); T.k.classList.remove('on'); T.f = fr(T === A ? V.seaFrom : V.seaTo); place(); };
        tr.addEventListener('pointerdown', (ev) => {
          if (ev.button > 0) return;
          const r = tr.getBoundingClientRect(), f = (ev.clientX - r.left) / r.width;
          drag = ev.target === A.k ? A : ev.target === B.k ? B : (Math.abs(f - A.f) < Math.abs(f - B.f) || (A.f === B.f && f < A.f) ? A : B);
          tr.classList.add('drag'); drag.k.classList.add('on'); tr.setPointerCapture(ev.pointerId); drag.k.focus({ preventScroll: true }); move(ev); ev.preventDefault();
        });
        tr.addEventListener('pointermove', move); tr.addEventListener('pointerup', end); tr.addEventListener('pointercancel', end); tr.addEventListener('lostpointercapture', end);
        for (const T of [A, B]) T.k.addEventListener('keydown', (ev) => {
          const d = ev.key === 'ArrowRight' || ev.key === 'ArrowUp' ? 1 : ev.key === 'ArrowLeft' || ev.key === 'ArrowDown' ? -1 : 0; if (!d) return; ev.preventDefault();
          const cur = T === A ? V.seaFrom : V.seaTo; let Y = Math.min(yMax, Math.max(yMin, cur + d));
          if (T === A) Y = Math.min(Y, V.seaTo); else Y = Math.max(Y, V.seaFrom);
          setY(T, Y); T.f = fr(Y); place();
        });
        place();
        rgW.append(lo, tr, hi);
      }
      bar.append(avgB);
      const cv = M.el('div', 'sea-cv' + (many ? ' has-rg' : ''));
      const bot = M.el('div', 'sea-bot'); bot.append(rgW);
      box.append(bar, cv); if (many) box.append(bot);
      avgB.addEventListener('click', () => { V.seaAvg = !V.seaAvg; avgB.classList.toggle('on', V.seaAvg); avgB.setAttribute('aria-pressed', String(V.seaAvg)); paint(); });
      const fmtP = (v) => '⁦' + (v < 0 ? '−' : '') + Math.abs(v * 100).toFixed(2) + '%⁩';
      function paint() {
        cv.replaceChildren();
        const series = allS.filter((s2) => s2.Y >= V.seaFrom && s2.Y <= V.seaTo);
        /* the average: at each day, the mean of the shown years that have data on that day (needs two or more) */
        let avg = null;
        if (V.seaAvg && series.length > 1) {
          const at = (s2, x) => { const p = s2.pts; if (x < p[0].x || x > p[p.length - 1].x) return null; let i = p.findIndex((q) => q.x >= x); if (i <= 0) return p[0].v; const A = p[i - 1], B = p[i]; return A.v + (B.v - A.v) * ((x - A.x) / (B.x - A.x || 1)); };
          avg = { Y: $t('common.average'), c: '#E8E9EB', avg: true, pts: [] };
          for (let x = 0; x <= 365; x += 2) { const vs = series.map((s2) => at(s2, x)).filter((v) => v != null); if (vs.length > 1) avg.pts.push({ x, v: vs.reduce((a, v) => a + v, 0) / vs.length }); }
          if (avg.pts.length < 2) avg = null;
        }
        const w = cv.clientWidth || box.clientWidth || 500, h = cv.clientHeight || 260, padB = 44, padL = 46;
        const xS = d3.scaleLinear([0, 365], [padL, w - 6]);
        const ext = d3.extent([...series, ...(avg ? [avg] : [])].flatMap((s2) => s2.pts.map((p) => p.v)));
        const yS = d3.scaleLinear([Math.min(ext[0] || 0, 0) * 1.1, Math.max(ext[1] || 0, 0) * 1.1], [h - padB - 8, 10]).nice();
        const svg = d3.select(cv).append('svg').attr('width', w).attr('height', h).attr('viewBox', `0 0 ${w} ${h}`).attr('role', 'img').attr('aria-label', $t('investments.portfolioReturnInEachYear'));
        const yt = yS.ticks(4);
        svg.append('g').selectAll('line').data(yt).join('line').attr('x1', padL).attr('x2', w).attr('y1', yS).attr('y2', yS).attr('stroke', (v) => (v === 0 ? '#4A4C52' : '#26272B'));
        svg.append('g').selectAll('text').data(yt).join('text').attr('x', padL - 6).attr('y', (v) => yS(v) + 4).attr('text-anchor', 'end').attr('font-size', 11).attr('fill', '#8C8F94').text((v) => Math.round(v * 100) + '%');
        const mon = [0, 2, 4, 6, 8, 10].map((m) => ({ m, x: doy(new Date(Date.UTC(2001, m, 1))) }));
        svg.append('g').selectAll('text').data(mon).join('text').attr('x', (o) => xS(o.x)).attr('y', h - padB + 16).attr('text-anchor', 'middle').attr('font-size', 11).attr('fill', '#8C8F94').text((o) => $d({ month: 'short', timeZone: 'UTC' }).format(new Date(Date.UTC(2001, o.m, 1))));
        const L = d3.line().x((p) => xS(p.x)).y((p) => yS(p.v));
        const top = series.length ? series[series.length - 1] : null;
        series.forEach((s2) => { const cur = s2 === top && s2.Y === yMax; svg.append('path').attr('d', L(s2.pts)).attr('fill', 'none').attr('stroke', s2.c).attr('stroke-width', cur ? 2.4 : 1.4).attr('stroke-opacity', cur ? 1 : 0.85).attr('stroke-linejoin', 'round');
          const e2 = s2.pts[s2.pts.length - 1]; if (cur) svg.append('circle').attr('cx', xS(e2.x)).attr('cy', yS(e2.v)).attr('r', 4.5).attr('fill', s2.c).attr('stroke', '#17181B').attr('stroke-width', 2); });
        if (avg) svg.append('path').attr('d', L(avg.pts)).attr('fill', 'none').attr('stroke', avg.c).attr('stroke-width', 2).attr('stroke-dasharray', '1.5 4').attr('stroke-linecap', 'round');
        /* TradingView-style readout: a floating box by the hover line (years with dots and %), the date on the axis, a legend underneath */
        const tipB = M.el('div', 'sea-tip'); tipB.hidden = true; const dateB = M.el('div', 'sea-date'); dateB.hidden = true;
        const lg = M.el('div', 'sea-lg');
        const rows = [...series].reverse(); if (avg) rows.push(avg);
        for (const s2 of rows) { const it = M.el('span', 'it' + (s2.avg ? ' av' : '')); const dot = M.el('i'); dot.style.background = s2.c; it.append(dot, M.el('span', s2.avg ? '' : 'n', String(s2.Y))); lg.append(it); }
        cv.append(tipB, dateB, lg);
        const mark = svg.append('g');
        const read = (xd) => {
          mark.selectAll('*').remove();
          if (xd == null) { tipB.hidden = true; dateB.hidden = true; return; }
          const X = xS(xd);
          mark.append('line').attr('x1', X).attr('x2', X).attr('y1', 8).attr('y2', h - padB).attr('stroke', '#5E6168').attr('stroke-dasharray', '3 3');
          tipB.replaceChildren();
          for (const s2 of rows) {
            const p = s2.pts.reduce((a2, b2) => (Math.abs(b2.x - xd) < Math.abs(a2.x - xd) ? b2 : a2)); const ok = Math.abs(p.x - xd) <= 6;
            const row = M.el('div', 'r' + (s2.avg ? ' av' : '')); const dot = M.el('i'); dot.style.background = s2.c;
            row.append(dot, M.el('span', 'y' + (s2.avg ? '' : ' n'), String(s2.Y)), M.el('b', 'n', ok ? fmtP(p.v) : '—')); tipB.append(row);
            if (ok) mark.append('circle').attr('cx', xS(p.x)).attr('cy', yS(p.v)).attr('r', s2.avg ? 3.5 : 4.5).attr('fill', s2.c).attr('stroke', '#17181B').attr('stroke-width', 2);
          }
          tipB.hidden = false; dateB.hidden = false;
          dateB.textContent = $d({ day: 'numeric', month: 'short', timeZone: 'UTC' }).format(new Date(Date.UTC(2001, 0, 1) + xd * 864e5));
          const tw = tipB.offsetWidth || 130; let Lx = X + 12; if (Lx + tw > w - 4) Lx = X - 12 - tw;
          tipB.style.left = Lx + 'px'; tipB.style.top = '6px';
          dateB.style.left = Math.min(Math.max(X, 30), w - 30) + 'px'; dateB.style.top = (h - padB + 2) + 'px';
        };
        svg.append('rect').attr('x', padL).attr('width', w - padL).attr('height', h).attr('fill', 'transparent')
          .on('pointermove', (ev) => read(Math.max(0, Math.min(365, xS.invert(d3.pointer(ev)[0]))))).on('pointerdown', (ev) => read(Math.max(0, Math.min(365, xS.invert(d3.pointer(ev)[0]))))).on('pointerleave', (ev) => { if (ev.pointerType === 'mouse') read(null); });
        read(null);
      }
      paint();
  };
  dash.draw('pf_chart', (box) => {
    const d = dash.data('pf_line'); if (d.status === 'loading') return;
    box.replaceChildren();
    if (d.status === 'error') { M.failed(box, $t('investments.yourPortfolioHistory')); return; }
    if (d.status === 'ok' && !window.ArnakText.home) { box.append(M.el('div', 'pf-none', $t(d.data.length || ((dash.data('holdings').data || []).some((h) => h.kind === 'invest' && h.value != null)) ? 'investments.notInThisCurrency' : 'investments.addFirst'))); return; }
    if (d.status !== 'ok' || d.data.length < 2) return;
    const mode = window.MN_VIEW && window.MN_VIEW.pfMode, rg0 = mode || (window.MN_VIEW && window.MN_VIEW.range) || '1y', rg = rg0;
    if (rg0 === 'cmp' && window.ArnakPerf) { window.ArnakPerf.chart(box); return; }
    if (rg0 === 'seas') {
      /* each calendar year as its own line: return since Jan 1 (or since the first day there is data), deposits and withdrawals taken out */
      /* uses the line where each deposit is a jump on its own day, so taking the deposit out leaves a clean return */
      const all = d.data.map((r) => ({ t: new Date(r.date + 'T00:00:00Z'), v: r.vj != null ? r.vj : r.value })).sort((a, b) => a.t - b.t);
      const dep = ((window.ArnakDeposits && window.ArnakDeposits.list()) || []).map((r) => ({ t: new Date(r.d + 'T00:00:00Z'), a: +r.a || 0 }));
      const doy = (t) => (t - Date.UTC(t.getUTCFullYear(), 0, 1)) / 864e5;
      const allS = [...new Set(all.map((p) => p.t.getUTCFullYear()))].sort().map((Y) => {
        /* start from last year's closing value when there is one; skip days before any money was in */
        const prev = all.filter((p) => p.t.getUTCFullYear() < Y).pop();
        const ps = all.filter((p) => p.t.getUTCFullYear() === Y && p.v > 0); if (!ps.length) return null;
        const b0 = prev && prev.v > 0 ? prev : ps[0]; const out = [];
        if (b0 === prev) out.push({ x: 0, v: 0, t: new Date(Date.UTC(Y, 0, 1)) });
        for (const p of ps) { if (p === b0) { out.push({ x: doy(p.t), v: 0, t: p.t }); continue; } const ds = dep.filter((x) => x.t > b0.t && x.t <= p.t), nd = ds.reduce((a, x) => a + x.a, 0);
          /* money added mid-year counts only for the part of the year it was invested (Modified Dietz) */
          const span = (p.t - b0.t) || 1, cap = b0.v + ds.reduce((a, x) => a + x.a * ((p.t - x.t) / span), 0);
          out.push({ x: doy(p.t), v: cap > 0 ? (p.v - b0.v - nd) / cap : 0, t: p.t }); }
        if (out.length < 2) return null;
        return { Y, pts: out };
      }).filter(Boolean);
      window.mnSeasons(box, allS);
      return;
    }
    const win = window.mnPfWin(d.data, rg === '1d' ? '5d' : rg); let pts = win.pts;
    const short = ['1d', '5d', '1m', '3m'].includes(rg);
    window.mnValueChart(box, pts, ((window.ArnakDeposits && window.ArnakDeposits.list()) || []).map((r) => ({ t: new Date(r.d + 'T00:00:00Z'), a: r.a })), short);
  });
  dash.draw('trades', (box) => {
    const d = dash.data('trades'); if (d.status === 'loading') return;
    box.replaceChildren();
    if (d.status === 'error') { M.failed(box, $t('investments.yourActivity')); return; }
    if (d.status !== 'ok' || !d.data.length) { box.append(M.el('div', 'mn-empty', $t('investments.noActivity'))); return; }
    for (const r of d.data) {
      const row = M.el('div', 'mn-tr');
      window.mnClickable(row, r.key, r.name);
      const nm = M.el('div', 'w', r.name);
      const u = r.units != null ? $t('investments.units', { x: r.units.toLocaleString('en-US', { maximumFractionDigits: 4 }) }) : '';
      const pr = r.price != null ? M.curTxt(r.price, r.currency) : '';
      nm.append(M.el('small', null, M.dayShort(r.date) + (u ? ' · ' + u : '') + (pr ? ' · ' + pr : '')));
      const amt = r.total == null ? '—' : r.currency === 'ILS' ? M.ils(r.total) : M.curTxt(Math.round(r.total), r.currency, 0);
      const buy = r.kind !== 'sell' && r.kind !== 'transfer_out' && r.kind !== 'expired';
      const pill = M.el('span', 'mn-pill ' + (buy ? 'buy' : 'sell'), r.kind === 'buy' ? $t('common.buy') : r.kind === 'sell' ? $t('common.sell') : r.kind === 'rights' ? $t('common.bonus') : r.kind === 'expired' ? $t('common.expired') : /transfer/.test(r.kind) ? $t('common.transfer') : $t('common.change'));
      const rr = M.el('div', 'r'); rr.append(M.el('span', 'n', amt), pill);
      row.append(M.hlogo(r), nm, rr);
      box.append(row);
    }
  });
  /* what the Ledger leaves open, in words: shown under the table and on the phone, and told to the assistant */
  const KIND = { dividend: $t('investments.dividend'), dividend_tax: $t('investments.dividendTax'), fee: $t('investments.fee'), buy: $t('common.buy'), sell: $t('common.sell'), rights: $t('common.bonus'), expired: $t('common.expired'), transfer_in: $t('common.transfer'), transfer_out: $t('common.transfer') };
  window.mnIssues = () => {
    const p = (dash.data('portfolio').data || [])[0], a = (p && p.issues) || [], out = [], L = a.filter((x) => x.type === 'line');
    if (L.length) out.push((L.length === 1 ? $t('investments.oneRowWasntMatchedTo') : $t('investments.rowsWerentMatchedToA', { n: L.length })) + L.slice(0, 4).map((x) => (KIND[x.kind] || x.kind) + ' ' + x.symbol + ' ' + atTxt(x.date, true).slice(2)).join(', ') + (L.length > 4 ? $t('investments.andMore') : ''));
    for (const x of a) { if (x.type === 'units') out.push($t('investments.theSheetSaysUnitsThe', { symbol: x.symbol, x: x.sheet, x2: x.ledger })); if (x.type === 'oversold') out.push($t('investments.moreUnitsSoldThanBought', { symbol: x.symbol })); }
    return out;
  };
  dash.draw('inv_issues', (e) => { e.replaceChildren(...window.mnIssues().map((t) => M.el('div', null, t))); e.hidden = !e.childNodes.length; });
  dash.draw('assets_rows', (tb) => {
    const d = dash.data('holdings'); if (d.status === 'loading') return;
    tb.replaceChildren();
    if (d.status === 'error') { const tr = M.el('tr'); const td = M.el('td', 'mn-err', $t('investments.couldntLoadYourAssets')); td.colSpan = 8; tr.append(td); tb.append(tr); return; }
    if (d.status !== 'ok') return;
    const af = (window.MN_VIEW && window.MN_VIEW.af) || 'all';
    for (const h of d.data.filter((x) => af === 'all' || (af === 'port') === ['main', 'invest'].includes(x.kind))) {
      const tr = M.el('tr'); tr.dataset.key = h.key; window.mnClickable(tr, h.key, h.name);
      const a = M.el('span', 'mn-act'); const nm = M.el('span', null, h.name); nm.append(M.el('small', null, h.sub));
      a.append(M.hlogo(h), nm);
      const td1 = M.el('td'); td1.append(a);
      const day = h.day == null ? (h.at ? atTxt(h.at) : '—') : (h.day >= 0 ? '▲ ' : '▼ ') + M.P1(h.day);
      let pl = '—', plc = 'n';
      if (h.pl != null) { pl = (h.pl >= 0 ? '+' : '−') + M.ils(Math.abs(h.pl)) + ' · ' + M.P1(h.pl_pct); plc = 'n ' + (h.pl >= 0 ? 'up' : 'dn'); }
      else if (h.yearly != null) { pl = $t('investments.aYear2', { pct: M.P1(h.yearly) }); plc = 'n up'; }
      const wt = h.weight < 0.001 ? $t('common.under01Pct') : (h.weight * 100).toFixed(1) + '%';
      tr.append(td1, M.el('td', null, h.type), M.el('td', 'n', h.price == null ? '—' : priceTxt(h)), M.el('td', 'n ' + (h.day == null ? '' : h.day >= 0 ? 'up' : 'dn'), day), M.el('td', 'n', M.ils(h.value)), M.el('td', 'n', h.cost == null ? '—' : M.ils(h.cost)), M.el('td', plc, pl), M.el('td', h.weight < 0.001 ? '' : 'n', wt));
      tb.append(tr);
    }
    /* sold holdings: folded under one row */
    const cl = ((dash.data('portfolio').data || [])[0] || {}).closed || []; if (!cl.length || af === 'save') return;
    const V = window.MN_VIEW, sum = cl.every((h) => h.net != null) ? cl.reduce((s, h) => s + h.net, 0) : null;
    const tr = M.el('tr', 'mn-clh'), td = M.el('td'), b = M.el('button', 'mn-clb'); td.colSpan = 8; b.type = 'button'; b.setAttribute('aria-expanded', String(!!V.closed));
    b.append(M.el('span', null, $t('investments.closedPositions', { n: cl.length }))); if (sum != null) b.append(M.el('span', 'n ' + (sum >= 0 ? 'up' : 'dn'), (sum >= 0 ? '+' : '−') + M.ils(Math.abs(sum))));
    b.addEventListener('click', () => { V.closed = !V.closed; dash.draw('assets_rows'); const n = document.querySelector('.mn-clb'); if (n) n.focus({ preventScroll: true }); });
    td.append(b); tr.append(td); tb.append(tr); if (!V.closed) return;
    for (const h of cl) {
      const r = M.el('tr', 'mn-cl'); r.dataset.key = h.key; window.mnClickable(r, h.key, h.name);
      const a = M.el('span', 'mn-act'), nm = M.el('span', null, h.name); nm.append(M.el('small', null, h.sub)); a.append(M.hlogo(h), nm); const t1 = M.el('td'); t1.append(a);
      r.append(t1, M.el('td', null, h.type), M.el('td', 'n', M.curTxt(h.sellAvg, h.currency)), M.el('td', null, '—'), M.el('td', null, (h.moved ? $t('common.moved') : $t('common.sold')) + atTxt(h.last, true).slice(2)), M.el('td', 'n', h.costIls == null ? '—' : M.ils(h.costIls)),
        M.el('td', 'n ' + (h.net == null ? '' : h.net >= 0 ? 'up' : 'dn'), h.net == null ? '—' : (h.net >= 0 ? '+' : '−') + M.ils(Math.abs(h.net)) + ' · ' + M.P1(h.net_pct)), M.el('td', null, '—'));
      tb.append(r);
    }
  });
})();

/* portfolio bar (desktop "התיק שלי"): hovering a part shows its name, share, value and profit */
(function () {
  const M = window.MN;
  let tip = null;
  const hide = () => { if (tip) tip.hidden = true; };
  document.addEventListener('pointermove', (e) => {
    const seg = e.target.closest && e.target.closest('#assets .pf-bar .mn-split i');
    if (!seg) { hide(); return; }
    const bar = seg.parentNode, box = seg.closest('.pf-bar'); const i = [...bar.children].indexOf(seg);
    const d = dash.data('holdings'); if (d.status !== 'ok') return;
    const port = d.data.filter((h) => h.excellence); const h = port[i]; if (!h) return;
    const tot = port.reduce((s, x) => s + (x.value || 0), 0) || 1;
    const card = box.closest('#assets');
    if (!tip || !card.contains(tip)) { tip = M.el('div', 'pf-tip'); card.append(tip); }
    const pl = h.pl == null ? null : M.el('span', 'n ' + (h.pl >= 0 ? 'up' : 'dn'), (h.pl >= 0 ? '+' : '−') + M.ils(Math.abs(h.pl)) + ' · ' + M.P1(h.pl_pct));
    tip.replaceChildren(M.el('b', null, h.name), M.el('span', 'n', $t('investments.pctOfPortfolio', { num: (h.value / tot * 100).toFixed(1) })), M.el('span', 'n', M.ils(h.value)));
    if (pl) tip.append(pl);
    tip.hidden = false;
    const cr = card.getBoundingClientRect(), sr = bar.getBoundingClientRect(), tw = tip.offsetWidth;
    let x = e.clientX - cr.left - tw / 2; x = Math.max(12, Math.min(cr.width - tw - 12, x));
    tip.style.left = x + 'px'; tip.style.top = (sr.bottom - cr.top + 8) + 'px';
  });
})();

;
/* ---------- investments tab (desktop): cards you can move and resize, saved per user ----------
   Uses GridStack (MIT), loaded only on wide screens. The phone keeps the normal layout. */
(function () {
  const MQ = matchMedia('(min-width:861px)');
  const S = () => window.ArnakState || { get: (k, d) => d, set: () => {} };
  const KEY = 'inv.layout.v7';
  /* positions on a 24-column grid as in Hebrew, counted from the left (English mirrors them, ArnakText.side); each row unit is 20px */
  const BASE = [
    { id: 'watchlist', sel: '#watchlist', x: 16, y: 0, w: 8, h: 29, minW: 5, minH: 8 },
    { id: 'portfolio', sel: '#portfolio', x: 6, y: 7, w: 10, h: 22, minW: 8, minH: 14 },
    { id: 'worth', sel: '#worth', x: 0, y: 7, w: 6, h: 9, minW: 4, minH: 8 },
    { id: 'trades', sel: '#trades', x: 0, y: 16, w: 6, h: 13, minW: 4, minH: 8 },
    { id: 'assets', sel: '#assets', x: 0, y: 29, w: 24, h: 17, minW: 8, minH: 12 },
  ];
  /* one small card per holding; with more than four, the rest of the page moves down a row at a time */
  /* the investment book (ui/pages/portfolio.js) draws its own cards into the same places, so one saved arrangement serves both */
  const book = () => { const P = window.ArnakPortfolio; return P && document.getElementById('stocks').classList.contains('pb-on') ? P : null; };
  const tickKeys = () => book() ? book().keys() : [...document.querySelectorAll('#stocks [id^="tick-"]')].map((c) => c.id.slice(5)).filter((k) => k !== 'harel');
  let KEYS = [], ITEMS = [];
  const setItems = (keys) => { const p = window.ArnakHoldings.places(keys), pf = (book() ? book().rows() : (dash.data('portfolio').data || [])[0]) || { open: [], closed: [] }, more = Math.min(40, Math.max(0, pf.open.length - 4) * 3 + (pf.closed.length ? 2 : 0)); KEYS = keys; ITEMS = [BASE[0], ...p.cards.map((c) => ({ id: 'tk-' + c.key, slot: c.key, x: c.x, y: c.y, w: c.w, h: c.h, minW: 3, minH: 5 })), ...BASE.slice(1)].map((i) => (i.slot || !p.shift ? i : i.id === 'watchlist' ? { ...i, h: i.h + p.shift } : { ...i, y: i.y + p.shift })).map((i) => (i.id === 'assets' && more ? { ...i, h: i.h + more } : i)); ITEMS.push(...window.Arnak.items('stocks')); ITEMS = window.ArnakText.side(ITEMS); };
  let grid = null, wrap = null, loading = null, tickObs = null;
  const homes = new Map();   // card -> where it lived, to put it back on a narrow screen
  const redraw = () => { clearTimeout(redraw.t); redraw.t = setTimeout(() => window.dispatchEvent(new Event('resize')), 60); };

  function lib() {
    if (window.GridStack) return Promise.resolve();
    if (loading) return loading;
    loading = new Promise((res, rej) => {
      const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = '../shared/26bf42f54e59.css'; document.head.append(l);
      const s = document.createElement('script'); s.src = '../shared/52c37cdf838a.js'; s.onload = res; s.onerror = rej; document.head.append(s);
    });
    return loading;
  }
  const saved = () => { const v = S().get(KEY, null); return Array.isArray(v) && v.every((n) => n && (/^tk-/.test(n.id) || BASE.some((i) => i.id === n.id) || /^my-/.test(n.id))) ? window.ArnakText.side(v.filter((n) => ITEMS.some((i) => i.id === n.id))) : null; };      // a card saved for a holding that was sold is skipped

  function build() {
    if (grid || !MQ.matches) return;
    const page = document.getElementById('stocks'); const g = page && page.querySelector('.mn-g.inv2');
    if (!g) return; const B = window.ArnakPortfolio; if (B) B.leave();
    setItems(B && B.on() ? B.keys() : tickKeys()); const lay = saved();
    wrap = document.createElement('div'); wrap.className = 'inv-gs-wrap';
    const gs = document.createElement('div'); gs.className = 'grid-stack inv-gs';
    wrap.append(gs);
    g.before(wrap); g.classList.add('inv-moved');
    for (const it of [...ITEMS].sort((a, b) => (lay ? lay.some((n) => n.id === b.id) - lay.some((n) => n.id === a.id) : 0))) {          // the arranged ones first
      let card;
      if (it.slot) { card = document.createElement('div'); card.className = 'tk-slot'; card.dataset.k = it.slot; }
      else { card = page.querySelector(it.sel); if (!card) continue; homes.set(card, { parent: card.parentNode, next: card.nextSibling }); }
      const at = lay && lay.find((n) => n.id === it.id), pos = at || it;
      const item = document.createElement('div'); item.className = 'grid-stack-item';
      item.setAttribute('gs-id', it.id);
      [['x', pos.x], ['y', pos.y], ['w', pos.w], ['h', pos.h], ['min-w', it.minW], ['min-h', it.minH]].forEach(([k, v]) => item.setAttribute('gs-' + k, v)); if (lay && !at) { item.removeAttribute('gs-x'); item.removeAttribute('gs-y'); item.setAttribute('gs-auto-position', 'true'); }
      const inner = document.createElement('div'); inner.className = 'grid-stack-item-content';
      inner.append(card); item.append(inner); gs.append(item);
    }
    grid = window.GridStack.init({ column: 24, cellHeight: 20, margin: 8, rtl: false, staticGrid: true, float: false, animate: true,
      draggable: { cancel: 'button,a,input,select,textarea,.wl-list,.mn-tbox,svg' }, resizable: { handles: 'se,sw,e,w,s' } }, gs);
    const tickBox = page.querySelector('.mn-tick');
    /* a name that doesn't fit on its line takes the kind's line too, so it can be read in full. The tile stays the same size */
    fit = new ResizeObserver((l) => { for (const { target: c } of l) { const h = c.querySelector('.mn-th'), t = c.querySelector('.mn-t1'); if (!t || !t.offsetWidth) continue; h.classList.remove('long'); h.classList.toggle('long', t.scrollWidth > t.clientWidth); } });
    const place = () => { if (!tickBox || book()) return; const ks = tickKeys(); if (tickBox.children.length && !gs.contains(document.getElementById('tick-' + ks[0])) && ks.join() !== KEYS.join()) reshape(gs, ks); [...tickBox.children].forEach((c) => { const k = (c.id || '').replace('tick-', ''); const slot = gs.querySelector('.tk-slot[data-k="' + k + '"]'); if (slot) { slot.replaceChildren(c); fit.observe(c); } }); };
    if (tickBox) { tickObs = new MutationObserver(place); tickObs.observe(tickBox, { childList: true }); place(); }
    const store = () => { const old = (saved() || []).find((n) => n.id === 'watchlist'); S().set(KEY, window.ArnakText.side(grid.save(false).map((n) => ({ id: n.id, x: n.x || 0, y: n.y, w: n.w || 1, h: n.h, ...(n.id === 'watchlist' ? { cap: cap || most(old) || Math.max(n.h, ROOM) } : {}) })))); redraw(); };
    grid.on('change', () => { if (!shaping) store(); });
    grid.on('resizestop', (e, el) => { if (el && el.getAttribute('gs-id') === 'watchlist') { const h = +el.getAttribute('gs-h'); cap = plan.F && h >= plan.F ? Math.max(h, ROOM) : h; store(); } redraw(); });
    cap = 0; plan = {}; seen = new MutationObserver(soon); ['#watchlist', '#worth', '#trades'].forEach((s) => { const c = gs.querySelector(s); if (c) seen.observe(c, { childList: true, subtree: true }); });
    wide = new ResizeObserver(soon); wide.observe(wrap); redraw(); if (B) B.paint(); soon();
  }
  let fit = null, seen = null, wide = null;
  /* ----- the watchlist is as tall as its list, and other cards take the room it leaves -----
     Nobody arranged the page: 'this month' moves under a short list, with a very short one the activity too, and the chart's height evens out the rest. A long list keeps the whole height and scrolls.
     The owner arranged it: every card stays in its place, only the watchlist never gets taller than its list (cap: the height the owner gave it). */
  const ROOM = 20, ROW = 20, GAP = 16; let cap = 0, plan = {};
  const most = (n) => (n ? n.cap || Math.max(n.h, ROOM) : 0), rows = (px) => Math.ceil((px + GAP - 2) / ROW);
  const cardOf = (id) => { const c = wrap.querySelector('[gs-id="' + id + '"]>.grid-stack-item-content'); return c && [...c.children].find((x) => x.offsetWidth); };
  const tall = (id) => {                                                                // what a card needs for everything in it, in grid rows
    const c = cardOf(id); if (!c) return 0; const top = c.getBoundingClientRect().top, pad = parseFloat(getComputedStyle(c).paddingBottom) || 0, list = c.querySelector('.wl-list');
    if (list) { const k = list.children, form = c.querySelector('.wl-add'); return Math.max(8, rows(list.getBoundingClientRect().top - top - (form ? form.offsetHeight + 12 : 0) + (k.length ? k[k.length - 1].getBoundingClientRect().bottom - k[0].getBoundingClientRect().top : 0) + 12 + pad)); }
    const box = c.querySelector(':scope>.wl-root') || c, last = [...box.children].filter((x) => x.offsetHeight && getComputedStyle(x).position !== 'absolute').pop(); return last ? Math.max(8, rows(last.getBoundingClientRect().bottom - top + c.scrollTop + pad)) : 8;
  };
  const chart = () => { const c = cardOf('portfolio'), ch = c && c.querySelector(':scope>.pb-ch'); return ch ? tall('portfolio') - Math.floor(Math.max(0, ch.offsetHeight - 180) / ROW) : 22; };          // the chart's card with the chart at its lowest. The page without the book keeps the height it had
  /* the four big cards as they came, before anyone moved them (saved by an earlier version together with a small card that was moved) */
  const untouched = (lay) => { const at = (id) => lay.find((n) => n.id === id), w = at('watchlist'), p = at('portfolio'), m = at('worth'), t = at('trades'); return !!(w && p && m && t) && !w.cap && w.y === 0 && w.h >= 28 && p.y === m.y && t.y === m.y + m.h && [w, p, m, t].every((n) => { const b = ITEMS.find((i) => i.id === n.id); return n.x === b.x && n.w === b.w && (n === w || Math.abs(n.h - b.h) <= 1); }); };
  function best(F, W, N, P, top, now) {
    let r = null; const over = (h, need) => (h > need ? (h - need) ** 2 : 0.35 * (need - h) ** 2);         // empty rows, or rows that have to be scrolled to
    for (let H = 18; H <= 26; H++) for (const way of ['side', 'month', 'both']) {
      const left = top + H - F; let c = 0.3 * (H - 22) ** 2 + (H < P ? 4 * (P - H) ** 2 : 0);
      if (way === 'side') { if (H > Math.max(22, P)) continue; c += (left > 0 ? left ** 2 : 0) + over(H - 9, N); } else if (way === 'month') { if (left < 8) continue; c += over(left, W) + over(H, N); } else { if (left - W < 8) continue; c += over(left - W, N) + 2; }
      if (now && now.way === way && now.H === H) c -= 3;                                                  // no jumping back and forth over a small difference
      if (!r || c < r.c) r = { c, way, H };
    }
    return r;
  }
  function refit() {
    if (!grid || !wrap || editing() || !wrap.offsetWidth || dash.data('watchlist').status === 'loading') return;
    const gs = wrap.querySelector('.inv-gs'), F = tall('watchlist'); if (!F) return;
    const lay = saved(), at = (it) => (lay && lay.find((n) => n.id === it.id)) || it, free = !lay || untouched(lay); let set = ITEMS.filter((it) => !lay || lay.some((n) => n.id === it.id)).map((it) => ({ ...at(it), id: it.id })); const one = (id) => set.find((n) => n.id === id), w = one('watchlist'); if (!w) return;
    let sig;
    if (free) {
      const p = one('portfolio'), m = one('worth'), t = one('trades'), under = !!plan.b && plan.b.way !== 'side', W = Math.min(tall('worth'), under ? 11 : 9), P = Math.min(24, chart()), N = tall('trades'), top = lay ? p.y : Math.max(0, ...set.filter((n) => /^tk-/.test(n.id)).map((n) => n.y + n.h)), b = best(F, W, N, P, top, plan.b), { way, H } = b, side = m.x, was = Math.max(p.y + p.h, t.y + t.h), T = top + H; plan.b = b;
      set = set.map((n) => (n.y >= was && !/^tk-/.test(n.id) && ![w, p, m, t].includes(n) ? { ...n, y: n.y + T - was } : n));
      p.y = top; p.h = H; w.y = 0; w.h = way === 'side' ? T : F;
      if (way === 'side') { m.y = top; m.h = 9; t.y = top + 9; t.h = H - 9; }
      else if (way === 'month') { Object.assign(m, { x: w.x, w: w.w, y: F, h: T - F }); Object.assign(t, { x: side, y: top, h: H }); }
      else { p.x = Math.min(p.x, side); p.w += m.w; Object.assign(m, { x: w.x, w: w.w, y: F, h: W }); Object.assign(t, { x: w.x, w: w.w, y: F + W, h: T - F - W }); }
      sig = [way, H, F, W, top, KEYS].join();
    } else { w.h = Math.min(most(w), F); sig = 'own,' + w.h + ',' + KEYS; }
    plan.F = F; const el = gs.querySelector('[gs-id="watchlist"]'); if (sig === plan.sig) return; plan.sig = sig;
    shaping = true; if (!plan.shown) grid.setAnimation(false); grid.batchUpdate(); grid.float(true); delete el.gridstackNode.maxH; puts(gs, set); grid.float(false); grid.batchUpdate(false); setTimeout(() => { shaping = false; if (grid && !plan.shown) { plan.shown = true; grid.setAnimation(true); } }, 0); redraw();
  }
  /* The columns of the page are not all equally wide: the watchlist's are as wide as its rows need, the cards beside the chart get no wider than they need either, and the chart has the rest.
     Only how it is drawn: the arrangement itself (and what is saved) stays in the 24 equal columns, so it fits every screen. While arranging, the columns are equal. */
  const SIDE = 380;
  function lanes() {
    if (!grid || !wrap || !wrap.offsetWidth) return; const gs = wrap.querySelector('.inv-gs'), W = gs.clientWidth, its = grid.engine.nodes.map((n) => ({ el: n.el, id: n.id, x: n.x || 0, y: n.y || 0, w: n.w || 1, h: n.h || 1 })).filter((n) => n.el), one = (id) => its.find((n) => n.id === id), w = one('watchlist'), p = one('portfolio'), end = (n) => n.x + n.w, apart = (a, b) => a.x >= end(b) || b.x >= end(a);
    let at = null; const need = w ? parseFloat(w.el.querySelector('.wl-root')?.style.getPropertyValue('--wl-need')) || 0 : 0;
    if (!editing() && w && p && apart(w, p)) {
      const slim = need && need < W * w.w / 24, k = slim ? need / w.w : W / 24, o = slim ? (W - need) / (24 - w.w) : W / 24, f = (c) => o * Math.min(c, w.x) + k * Math.min(w.w, Math.max(0, c - w.x)) + o * Math.max(0, c - end(w));
      at = new Map(its.map((n) => [n, [f(n.x), f(end(n))]]));
      const inside = (n) => n.y < p.y + p.h && n.y + n.h > p.y, side = its.filter((n) => (n.id === 'worth' || n.id === 'trades') && inside(n) && apart(n, w)), s = side[0];
      if (s && side.every((n) => n.x === s.x && n.w === s.w && n.y >= p.y && n.y + n.h <= p.y + p.h) && (s.x === end(p) || end(s) === p.x) && its.every((n) => n === p || side.includes(n) || !inside(n) || apart(n, p) && apart(n, s))) {
        const cut = at.get(s)[1] - at.get(s)[0] - SIDE; if (cut > 0) { const right = s.x === end(p); at.get(p)[right ? 1 : 0] += right ? cut : -cut; side.forEach((n) => { at.get(n)[right ? 0 : 1] += right ? cut : -cut; }); }
      }
    }
    let moved = false; for (const n of its) { const st = n.el.style, a = at && at.get(n), v = a ? [a[0], a[1] - a[0]].map((q) => (100 * q / W).toFixed(3) + '%') : ['', '']; if (n.el.dataset.lane === v.join()) continue; if (!a && !n.el.dataset.lane) continue; moved = true; n.el.dataset.lane = a ? v.join() : ''; if (a) { st.setProperty('left', v[0], 'important'); st.setProperty('width', v[1], 'important'); } else { st.removeProperty('left'); st.removeProperty('width'); } }
    if (moved) { redraw(); clearTimeout(lanes.t); lanes.t = setTimeout(settle, 360); }                          // the heights once more, when the cards have their new width
  }
  const settle = () => { refit(); lanes(); };
  const soon = () => { clearTimeout(soon.t); soon.t = setTimeout(settle, 60); };
  window.mnInvGrid = {
    wrap: () => (grid ? wrap : null), editing: () => editing(),
    /* parts: { portfolio, worth, trades, assets } → the card; tiles: [[key, card]] */
    show(parts, tiles) {
      const gs = wrap.querySelector('.inv-gs'), keys = tiles.map((t) => t[0]); if (keys.join() !== KEYS.join()) reshape(gs, keys);
      for (const id in parts) { const c = gs.querySelector('[gs-id="' + id + '"]>.grid-stack-item-content'); if (!c) continue; c.querySelectorAll(':scope>.pb-card').forEach((x) => x.remove()); if (parts[id]) { parts[id].classList.add('pb-card'); c.append(parts[id]); } }
      for (const [k, card] of tiles) { const s = gs.querySelector('.tk-slot[data-k="' + k + '"]'); if (s) { s.replaceChildren(card); fit.observe(card); } }
      soon();
    },
    /* back to the cards of the page without the book */
    clear() { if (!grid) return; const gs = wrap.querySelector('.inv-gs'); gs.querySelectorAll('.pb-card').forEach((x) => x.remove()); gs.querySelectorAll('.tk-slot').forEach((x) => x.replaceChildren()); if (tickKeys().join() !== KEYS.join()) reshape(gs, tickKeys()); dash.draw('tickers'); },
  };
  /* a holding was bought or sold while the page is open (or the data arrived after the grid): add and remove its card */
  let shaping = false;
  /* every card to its place: first the lowest, then once more from the top, so that none is pushed aside by one that hasn't moved yet */
  const puts = (gs, set) => { for (const p of [...set].sort((a, b) => b.y - a.y).concat([...set].sort((a, b) => a.y - b.y))) { const n = [...gs.children].find((c) => c.getAttribute('gs-id') === p.id); if (n) grid.update(n, { x: p.x, y: p.y, w: p.w, h: p.h }); } };
  function reshape(gs, keys) {
    shaping = true; setItems(keys); const lay = saved(); grid.batchUpdate(); grid.float(true);
    gs.querySelectorAll('.tk-slot').forEach((s) => { if (!keys.includes(s.dataset.k)) grid.removeWidget(s.closest('.grid-stack-item')); });
    /* the arranged cards first, each in its place; a card the arrangement doesn't have takes what is left, never the place of another */
    const own = ITEMS.filter((it) => !lay || lay.some((n) => n.id === it.id)), at = (it) => (lay && lay.find((n) => n.id === it.id)) || it, here = (it) => [...gs.children].find((c) => c.getAttribute('gs-id') === it.id);
    const make = (it, auto) => {
      if (!it.slot || here(it)) return; const item = document.createElement('div'), inner = document.createElement('div'), card = document.createElement('div'), p = at(it); item.className = 'grid-stack-item'; inner.className = 'grid-stack-item-content'; card.className = 'tk-slot'; card.dataset.k = it.slot;
      item.setAttribute('gs-id', it.id); [['w', p.w], ['h', p.h], ['min-w', it.minW], ['min-h', it.minH]].forEach(([k, v]) => item.setAttribute('gs-' + k, v));
      if (auto) item.setAttribute('gs-auto-position', 'true'); else { item.setAttribute('gs-x', p.x); item.setAttribute('gs-y', p.y); }
      inner.append(card); item.append(inner); gs.append(item); grid.makeWidget(item);
    };
    plan.sig = ''; soon(); for (const it of own) make(it); puts(gs, own.map(at)); for (const it of ITEMS) if (!own.includes(it)) make(it, true);
    grid.float(false); grid.batchUpdate(false); setTimeout(() => { shaping = false; }, 0); redraw();
  }
  function unbuild() {
    if (!grid) return;
    endEdit(); const B = window.ArnakPortfolio; if (B) B.leave(); seen.disconnect(); wide.disconnect(); clearTimeout(soon.t); clearTimeout(lanes.t);
    grid.destroy(false); grid = null;
    if (tickObs) { tickObs.disconnect(); tickObs = null; }
    for (const [card, h] of homes) h.parent.insertBefore(card, h.next && h.next.parentNode === h.parent ? h.next : null);
    homes.clear();
    const g = document.querySelector('#stocks .mn-g.inv2'); if (g) g.classList.remove('inv-moved');
    wrap.remove(); wrap = null; dash.draw('tickers'); redraw(); if (B) B.paint();
  }
  /* settings gear beside the bell: layout editing lives here, so nothing takes room above the cards */
  let gear = null, bar = null;
  const editing = () => !!(wrap && wrap.classList.contains('editing'));
  function startEdit() {
    if (!grid || !wrap) return;
    refit(); const wl = wrap.querySelector('[gs-id="watchlist"]'); if (wl && plan.F) wl.gridstackNode.maxH = Math.max(plan.F, +wl.getAttribute('gs-h'));          // no taller than its list
    wrap.classList.add('editing'); lanes(); grid.setStatic(false); bar.hidden = false; gear.classList.add('on');
  }
  function endEdit() {
    if (!wrap || !editing()) return;
    wrap.classList.remove('editing'); if (grid) grid.setStatic(true); if (bar) bar.hidden = true; if (gear) gear.classList.remove('on'); plan.sig = ''; soon();
  }
  function resetLayout() {
    if (!grid) return; S().set(KEY, null); cap = 0;
    shaping = true; grid.batchUpdate(); grid.float(true); puts(wrap.querySelector('.inv-gs'), ITEMS); grid.float(false); grid.batchUpdate(false); setTimeout(() => { shaping = false; }, 0); redraw(); const e = editing(); plan = { F: plan.F, shown: true }; wrap.classList.remove('editing'); refit(); wrap.classList.toggle('editing', e);
  }
  function setupGear() {
    const bell = document.getElementById('bell'); if (!bell || gear) return;
    const holder = document.createElement('div'); holder.className = 'mn-gear-wrap d-only';
    gear = document.createElement('button'); gear.type = 'button'; gear.className = 'mn-bell mn-gear'; gear.id = 'gear'; gear.setAttribute('aria-label', $t('common.settings')); gear.setAttribute('aria-haspopup', 'dialog');
    gear.innerHTML = '<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg><span class="mn-hdot off" data-draw="health_dot"></span>';
    bar = document.createElement('div'); bar.className = 'mn-edit-bar'; bar.hidden = true;
    const done = document.createElement('button'); done.type = 'button'; done.className = 'mn-btn pri'; done.textContent = $t('common.done');
    const rst = document.createElement('button'); rst.type = 'button'; rst.className = 'mn-btn'; rst.textContent = $t('common.reset');
    bar.append(rst, done);
    holder.append(gear);
    bell.after(holder); holder.after(bar);
    const PG = () => window.mnPageGrid;
    const curPage = () => { const p = document.querySelector('.mn-main > .mn-page:not([hidden])'); return p ? p.id : ''; };
    const endAll = () => { endEdit(); if (PG()) PG().end(); };
    gear.onclick = (e) => { e.stopPropagation(); if (editing() || (PG() && PG().editing())) { endAll(); return; } window.ArnakSettingsUI.open(); };
    const toStocks = () => { const st = document.getElementById('stocks'); if (st && st.hidden) { const n = document.getElementById('nav-stocks'); if (n) n.click(); } };
    const edit = () => { const pid = curPage(); if (pid !== 'stocks' && PG() && PG().has(pid)) { endEdit(); PG().edit(pid); return; } toStocks(); if (PG()) PG().end(); lib().then(() => { build(); setTimeout(startEdit, 80); }); };
    window.mnGear = { edit, resetStocks: () => lib().then(() => { build(); resetLayout(); }).catch(() => {}) };
    /* the look is applied from the saved choice, also when it arrives late from the cloud */
    const look = () => { if (window.mnSetLook) window.mnSetLook(window.ArnakSettings.get('look') === 'sc'); }; look(); window.ArnakState.onChange(look);
    done.onclick = endAll; rst.onclick = () => { if (PG() && PG().editing()) PG().reset(); else resetLayout(); };
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') endAll(); });
    document.addEventListener('click', (e) => { if (e.target.closest && e.target.closest('.mn-nav a, .mn-nav button, [id^="nav-"]') ) endAll(); }, true);
  }
  const go = () => { if (MQ.matches) lib().then(build).catch(() => {}); else unbuild(); };
  MQ.addEventListener('change', go);
  if (window.ArnakState && window.ArnakState.ready) window.ArnakState.ready.then(() => { if (grid && saved()) { /* apply the copy from the cloud if it arrived late */ const lay = saved(); grid.batchUpdate(); lay.forEach((n) => { const el = document.querySelector('.inv-gs [gs-id="' + n.id + '"]'); if (el) grid.update(el, { x: n.x, y: n.y, w: n.w, h: n.h }); }); grid.batchUpdate(false); plan.sig = ''; soon(); } });
  const init = () => { setupGear(); go(); };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();

;
/* ---------- other pages (desktop): cards you can move and resize, like the investments tab ----------
   Same GridStack setup; one saved layout per page (ArnakState 'layout.<page>.v1'). The phone keeps the normal layout. */
(function () {
  const MQ = matchMedia('(min-width:861px)');
  const S = () => window.ArnakState || { get: (k, d) => d, set: () => {} };
  /* positions on a 24-column grid as in Hebrew, counted from the left (English mirrors them, ArnakText.side); each row unit is 20px */
  const PAGES = {
    summary: { box: '.mn-g4', items: [
      { id: 's-worth', x: 12, y: 0, w: 12, h: 9, minW: 6, minH: 7 },
      { id: 's-inc', x: 6, y: 0, w: 6, h: 9, minW: 4, minH: 7 },
      { id: 's-exp', x: 0, y: 0, w: 6, h: 9, minW: 4, minH: 7 },
      { id: 's-flow', x: 0, y: 9, w: 12, h: 25, minW: 7, minH: 16 },
      { id: 's-rec', x: 12, y: 9, w: 12, h: 35, minW: 6, minH: 12 },
      { id: 's-bills', x: 0, y: 34, w: 12, h: 10, minW: 6, minH: 6 },
      { id: 'cards', x: 0, y: 44, w: 11, h: 17, minW: 8, minH: 10 } ] },
    bank: { box: '.mn-g', items: [
      { id: 'balance', x: 16, y: 0, w: 8, h: 14, minW: 5, minH: 8 },
      { id: 'bank-cats', x: 16, y: 14, w: 8, h: 30, minW: 5, minH: 12 },
      { id: 'purchases', x: 0, y: 0, w: 16, h: 44, minW: 8, minH: 12 } ] },
    year: { box: '.mn-g', items: [
      { id: 'ycats', x: 12, y: 0, w: 12, h: 27, minW: 7, minH: 14 },
      { id: 'ytop', x: 0, y: 0, w: 12, h: 27, minW: 6, minH: 12 },
      { id: 'ycattx', x: 0, y: 27, w: 24, h: 19, minW: 8, minH: 10 } ] },
    subs: { box: '.mn-g', items: [
      { id: 'subs-k1', x: 16, y: 0, w: 8, h: 6, minW: 4, minH: 5 },
      { id: 'subs-k2', x: 8, y: 0, w: 8, h: 6, minW: 4, minH: 5 },
      { id: 'subs-k3', x: 0, y: 0, w: 8, h: 6, minW: 4, minH: 5 },
      { id: 'subs-list', x: 0, y: 6, w: 24, h: 38, minW: 8, minH: 12 } ] },
    ins: { box: '.mn-g', items: [
      { id: 'ins-k1', x: 16, y: 0, w: 8, h: 6, minW: 4, minH: 5 },
      { id: 'ins-k2', x: 8, y: 0, w: 8, h: 6, minW: 4, minH: 5 },
      { id: 'ins-k3', x: 0, y: 0, w: 8, h: 6, minW: 4, minH: 5 },
      { id: 'ins-list', x: 0, y: 6, w: 24, h: 12, minW: 8, minH: 8 } ] },
    pension: { ver: 2, box: '.mn-g', items: [   // version 2: layouts saved before were stored without the fund cards
      { id: 'pen-k1', x: 12, y: 0, w: 12, h: 6, minW: 5, minH: 5 },
      { id: 'pen-k2', x: 0, y: 0, w: 12, h: 6, minW: 5, minH: 5 },
      { id: 'pen-hist', x: 0, y: 30, w: 24, h: 16, minW: 8, minH: 10 } ],
      /* one item per fund card; the cards are redrawn with the data, so each is moved into its own slot after every draw */
      dyn: { box: 'pen-cards', prefix: 'pf-', pos: (i, n) => { const per = Math.min(Math.max(n, 1), 4), w = 24 / per; return window.ArnakText.side([{ x: 24 - w * (i % per + 1), y: 6 + Math.floor(i / per) * 12, w, h: 12, minW: 5, minH: 8 }])[0]; } } },   // up to four in a row, equal widths
  };
  const KEY = (pid) => 'layout.' + pid + '.v' + ((PAGES[pid] || {}).ver || 1);
  const st = {};   // pid -> { grid, wrap, homes }
  let cur = null;  // page being edited
  const redraw = () => { clearTimeout(redraw.t); redraw.t = setTimeout(() => window.dispatchEvent(new Event('resize')), 60); };
  /* fund cards: when one name doesn't fit on a line, all the cards get the room of two (cards.css) */
  const names = () => { for (const g of document.querySelectorAll('.pg-gs')) { const t = [...g.querySelectorAll('.pf-slot .mn-t1')]; if (!t.length || !t[0].offsetWidth) continue; g.classList.remove('two'); g.classList.toggle('two', t.some((e) => e.scrollWidth > e.clientWidth)); } };
  window.addEventListener('resize', names);
  function lib() {
    if (window.GridStack) return Promise.resolve();
    return new Promise((res, rej) => {
      if (!document.querySelector('link[href="../shared/26bf42f54e59.css"]')) { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = '../shared/26bf42f54e59.css'; document.head.append(l); }
      const old = document.querySelector('script[src="../shared/52c37cdf838a.js"]');
      if (old) { old.addEventListener('load', res); old.addEventListener('error', rej); return; }
      const s = document.createElement('script'); s.src = '../shared/52c37cdf838a.js'; s.onload = res; s.onerror = rej; document.head.append(s);
    });
  }
  const more = {};
  const items = (pid) => { const a = window.ArnakFirst.layout(pid, PAGES[pid].items.map((i) => ({ ...i }))).concat(window.Arnak.items(pid)); for (const it of a) { const n = more[pid + it.id]; if (!n) continue; const low = a.find((b) => b.x === it.x && b.w === it.w && b.y === it.y + it.h); it.h += n; if (low) { low.y += n; low.h = Math.max(low.minH, low.h - n); } } return window.ArnakText.side(a); };
  const known = (pid, id) => PAGES[pid].items.some((i) => i.id === id) || !!(PAGES[pid].dyn && String(id).startsWith(PAGES[pid].dyn.prefix));
  const saved = (pid) => { const v = S().get(KEY(pid), null); return Array.isArray(v) && v.every((n) => n && (known(pid, n.id) || /^my-/.test(n.id))) ? window.ArnakText.side(v) : null; };
  /* fund cards (pension): put each drawn card into its own grid item, adding or removing items as funds come and go */
  function placeDyn(pid) {
    const o = st[pid], dy = PAGES[pid].dyn; if (!o || !dy) return;
    const box = document.getElementById(dy.box); if (!box) return;
    const cards = [...box.children]; if (!cards.length) return;
    const lay = saved(pid) || []; const seen = new Set();
    o.grid.batchUpdate();
    cards.forEach((c, i) => {
      const id = dy.prefix + (c.dataset.k || i); seen.add(id);
      let slot = o.wrap.querySelector('[gs-id="' + id + '"] .pf-slot');
      if (!slot) {
        const d = dy.pos(i, cards.length), sv = (o.lay0 || []).find((n) => n.id === id) || lay.find((n) => n.id === id) || d;
        const w = o.grid.addWidget({ id, x: sv.x, y: sv.y, w: sv.w, h: sv.h, minW: d.minW, minH: d.minH, content: '' });
        slot = document.createElement('div'); slot.className = 'pf-slot';
        w.querySelector('.grid-stack-item-content').append(slot);
      }
      slot.replaceChildren(c);
      if (!saved(pid)) { const d = dy.pos(i, cards.length); o.grid.update(slot.closest('.grid-stack-item'), { x: d.x, y: d.y, w: d.w, h: d.h }); }      // a fund came or went: spread the row again
    });
    o.wrap.querySelectorAll('.grid-stack-item[gs-id^="' + dy.prefix + '"]').forEach((el) => { if (!seen.has(el.getAttribute('gs-id'))) o.grid.removeWidget(el); });
    o.grid.batchUpdate(false); names(); redraw();
  }
  function build(pid) {
    if (st[pid] || !MQ.matches || !window.GridStack) return;
    const cfg = PAGES[pid]; const page = document.getElementById(pid); const box = page && page.querySelector(':scope > ' + cfg.box);
    if (!box) return;
    const lay = saved(pid); const homes = new Map(), stock = items(pid);
    const wrap = document.createElement('div'); wrap.className = 'pg-gs-wrap';
    const gs = document.createElement('div'); gs.className = 'grid-stack pg-gs';
    wrap.append(gs); box.before(wrap); box.classList.add('inv-moved');
    for (const it of stock) {
      const card = document.getElementById(it.id); if (!card) continue;
      homes.set(card, { parent: card.parentNode, next: card.nextSibling });
      const pos = (lay && lay.find((n) => n.id === it.id)) || it;
      const item = document.createElement('div'); item.className = 'grid-stack-item'; item.setAttribute('gs-id', it.id);
      [['x', pos.x], ['y', pos.y], ['w', pos.w], ['h', pos.h], ['min-w', it.minW], ['min-h', it.minH]].forEach(([k, v]) => item.setAttribute('gs-' + k, v));
      const inner = document.createElement('div'); inner.className = 'grid-stack-item-content';
      inner.append(card); item.append(inner); gs.append(item);
    }
    const grid = window.GridStack.init({ column: 24, cellHeight: 20, margin: 8, rtl: false, staticGrid: true, float: false, animate: true,
      draggable: { cancel: 'button,a,input,select,textarea,.mn-tbox,.sv-list,.bk-cats,svg' }, resizable: { handles: 'se,sw,e,w,s' } }, gs);
    /* only what the owner moves is saved: the grid also reports its own changes, such as making room for a card */
    grid.on('change', () => { if (cur !== pid) { redraw(); return; } S().set(KEY(pid), window.ArnakText.side(grid.save(false).map((n) => ({ id: n.id, x: n.x || 0, y: n.y, w: n.w || 1, h: n.h })))); redraw(); });
    grid.on('resizestop', redraw);
    st[pid] = { grid, wrap, homes, box, lay0: lay };   /* lay0: the saved layout as the page opened; fund cards arrive later, after the grid may have saved without them */
    if (cfg.dyn) { const db = document.getElementById(cfg.dyn.box); if (db) { st[pid].obs = new MutationObserver(() => placeDyn(pid)); st[pid].obs.observe(db, { childList: true }); placeDyn(pid); } }
    redraw();
  }
  function unbuild(pid) {
    const o = st[pid]; if (!o) return;
    if (cur === pid) end();
    if (o.obs) o.obs.disconnect();
    const dy = PAGES[pid].dyn, db = dy && document.getElementById(dy.box);
    if (db) o.wrap.querySelectorAll('.pf-slot > *').forEach((c) => db.append(c));
    o.grid.destroy(false);
    for (const [card, h] of o.homes) h.parent.insertBefore(card, h.next && h.next.parentNode === h.parent ? h.next : null);
    o.box.classList.remove('inv-moved'); o.wrap.remove(); delete st[pid]; redraw();
  }
  const ui = () => ({ bar: document.querySelector('.mn-edit-bar'), gear: document.getElementById('gear') });
  function edit(pid) {
    if (!PAGES[pid]) return;
    lib().then(() => { build(pid); const o = st[pid]; if (!o) return; end(); cur = pid;
      o.wrap.classList.add('editing'); o.grid.setStatic(false); const u = ui(); if (u.bar) u.bar.hidden = false; if (u.gear) u.gear.classList.add('on'); });
  }
  function end() {
    if (!cur) return; const o = st[cur]; cur = null;
    if (o) { o.wrap.classList.remove('editing'); o.grid.setStatic(true); }
    const u = ui(); if (u.bar) u.bar.hidden = true; if (u.gear) u.gear.classList.remove('on');
  }
  function reset(pid) {
    pid = pid || cur; if (!PAGES[pid]) return;
    lib().then(() => { build(pid); const o = st[pid]; if (!o) return; o.lay0 = null; S().set(KEY(pid), null);
      o.grid.batchUpdate();
      for (const it of items(pid)) { const el = o.wrap.querySelector('[gs-id="' + it.id + '"]'); if (el) o.grid.update(el, { x: it.x, y: it.y, w: it.w, h: it.h }); }
      const dy = PAGES[pid].dyn;
      if (dy) o.wrap.querySelectorAll('.grid-stack-item[gs-id^="' + dy.prefix + '"]').forEach((el, i, all) => { const d = dy.pos(i, all.length); o.grid.update(el, { x: d.x, y: d.y, w: d.w, h: d.h }); });
      o.grid.batchUpdate(false); redraw(); });
  }
  /* a card that needs more lines than usual gets them from the card below it; a layout the owner arranged is left as it is */
  function room(pid, id, rows) {
    if ((more[pid + id] || 0) === rows) return; more[pid + id] = rows;
    const o = st[pid]; if (!o || saved(pid)) return;
    o.grid.batchUpdate(); for (const it of items(pid)) { const el = o.wrap.querySelector('[gs-id="' + it.id + '"]'); if (el) o.grid.update(el, { x: it.x, y: it.y, w: it.w, h: it.h }); } o.grid.batchUpdate(false); redraw();
  }
  /* other cards on a page (core/first.js): laid out again */
  const again = (pid) => { if (st[pid] && cur !== pid) { unbuild(pid); build(pid); } };
  window.mnPageGrid = { again, room, has: (pid) => !!PAGES[pid], edit, end, reset, editing: () => !!cur, current: () => cur };
  const all = () => { if (MQ.matches) lib().then(() => Object.keys(PAGES).forEach(build)).catch(() => {}); else Object.keys(PAGES).forEach(unbuild); };
  MQ.addEventListener('change', all);
  if (window.ArnakState && window.ArnakState.ready) window.ArnakState.ready.then(() => {
    /* apply the copy from the cloud if it arrived late */
    for (const pid of Object.keys(st)) { const lay = saved(pid); if (!lay) continue; const o = st[pid]; o.lay0 = lay; o.grid.batchUpdate();
      lay.forEach((n) => { const el = o.wrap.querySelector('[gs-id="' + n.id + '"]'); if (el) o.grid.update(el, { x: n.x, y: n.y, w: n.w, h: n.h }); }); o.grid.batchUpdate(false); }
  });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', all); else all();
})();

;
/* shadcn look (desktop only): extra pieces it shows; Arnak's own look hides them */
(function () {
  const NAMES = Object.fromEntries(window.ArnakModules.LIST.map((m) => [m.id, m.name]));
  const hd = document.querySelector('.mn-main > .mn-hd');
  const crumb = document.createElement('div'); crumb.className = 'sc-crumb';
  const cr0 = document.createElement('span'); cr0.textContent = $t('menu.arnak');
  const crs = document.createElement('span'); crs.className = 'sl'; crs.textContent = '/';
  const cr1 = document.createElement('b');
  crumb.append(cr0, crs, cr1); if (hd) hd.prepend(crumb);
  document.querySelectorAll('.mn-page').forEach((pg) => {
    const t = document.createElement('div'); t.className = 'sc-title';
    const h = document.createElement('h2'); h.textContent = pg.id === 'summary' ? $t('menu.welcomeBack', { name: window.ARNAK_ME.firstName }) : (NAMES[pg.id] || '');
    t.append(h); pg.prepend(t);
  });
  const side = document.querySelector('.mn-side'), who = document.querySelector('.mn-hd .mn-who');
  if (side && who) {
    const u = document.createElement('div'); u.className = 'sc-user';
    const av = who.querySelector('.mn-av'); if (av) u.append(av.cloneNode(true));
    const tx = document.createElement('div'); const b = document.createElement('b'); b.textContent = window.ARNAK_ME.name;
    const sm = document.createElement('small'); sm.textContent = window.ARNAK_ME.email; sm.className = 'n';
    tx.append(b, sm); u.append(tx); side.append(u);
  }
  const brand = document.querySelector('.mn-brand');
  if (brand) { const sub = document.createElement('small'); sub.className = 'sc-sub'; sub.textContent = $t('menu.yourPersonalWallet'); const w = document.createElement('span'); w.className = 'sc-bt'; while (brand.childNodes.length > 1) w.append(brand.childNodes[1]); w.append(sub); brand.append(w); }
  const setCrumb = () => { const pg = [...document.querySelectorAll('.mn-page')].find((p) => !p.hidden); cr1.textContent = pg ? NAMES[pg.id] || '' : ''; };
  document.addEventListener('mn:go', setCrumb); setCrumb();
  let font = false;
  window.mnSetLook = (on) => {
    document.documentElement.classList.toggle('ui-sc', !!on);
    
  };
})();

;
/* ---------- watchlist (investments tab, desktop): lists of symbols kept in the sheet's Watchlist tab ----------
   Prices come from GOOGLEFINANCE formulas in the sheet. Adding writes one row, removing clears one row. */
(function () {
  const M = window.MN;
  const el = M.el;
  /* the names the Sheet is written with, and how the screen shows them */
  const W0 = window.ArnakRules.WATCH, shown = (n) => ({ [W0.list]: $t('watch.main'), [W0.stocks]: $t('watch.stocks'), [W0.funds]: $t('watch.funds'), [W0.indices]: $t('watch.indices') }[n] || n);
  const S = () => window.ArnakState || { get: (k, d) => d, set: () => {} };
  const NS = 'http://www.w3.org/2000/svg';
  const ui = { menu: false, adding: false, newList: false, confirm: null, busy: false, err: '' };
  let drag = null;                         // the row being dragged to a new place
  const pending = [];                      // rows written but not read back yet
  const removed = new Set();
  const moved = {};                        // row -> {list, section} written but not read back yet               // rows cleared but not read back yet
  const LOGO = {};
  const logo = (label, cls) => { const sp = el('span', 'wl-lg' + (cls ? ' ' + cls : '')); const own = window.mnPicture('holdings', label), src = LOGO[label] || (own && own.src); if (src) { sp.classList.add('img'); const im = el('img'); im.src = src; im.alt = ''; sp.append(im); } else { sp.textContent = label[0] || '?'; sp.style.background = hue(label); } return sp; };
  /* alert settings live in the sheet's "Alert settings" tab, shared with the Telegram script */
  const cfg = () => {
    const d = dash.data('alert_cfg'); const m = {};
    if (d.status === 'ok') d.data.forEach((r) => { if (r && r.Setting) m[String(r.Setting)] = r.Value; });
    const n = (v, f) => { const x = window.mnNum(v); return x > 0 ? x : f; };
    const lists = String(m.Lists == null ? 'all' : m.Lists).trim();
    return { near: n(m['Near SMA %'], 3), atr: n(m['Stop ATR multiple'], 1.5), paused: /^true$/i.test(String(m.Paused)), lists: !lists || /^all$/i.test(lists) ? 'all' : lists.split('|').map((x) => x.trim()).filter(Boolean) };
  };
  /* your rule: below the SMA and within the set %, or crossed above it since yesterday's close */
  const near = (r) => r.dist != null && r.sma && ((r.dist < 0 && r.dist >= -cfg().near) || (r.price >= r.sma && r.prev != null && r.prev < r.sma));
  const COLS = ['#3B4252', '#2D6CDF', '#1E8E5A', '#8C6D1F', '#3B7A2E', '#4A4C52', '#C0392B', '#2F6FED', '#7A4FD6', '#E1702B', '#0E7C86', '#9C3D7A'];
  const hue = (s) => { let h = 0; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) >>> 0; return COLS[h % COLS.length]; };
  const num = (v) => { if (v == null || v === '') return null; return window.mnNum(v); };
  const dec = (r) => (r.label === 'USDILS' ? 4 : 2);
  const fx = (n, d) => (n == null ? '—' : n.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d }));
  const sg = (n, d) => (n == null ? '—' : (n >= 0 ? '+' : '−') + fx(Math.abs(n), d));
  const big = (n) => { if (n == null || !n) return '—'; const a = Math.abs(n); return a >= 1e12 ? (n / 1e12).toFixed(2) + 'T' : a >= 1e9 ? (n / 1e9).toFixed(2) + 'B' : a >= 1e6 ? (n / 1e6).toFixed(1) + 'M' : a >= 1e3 ? (n / 1e3).toFixed(1) + 'K' : String(n); };
  const svgIcon = (d, size, sw) => { const s = document.createElementNS(NS, 'svg'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('width', size || 16); s.setAttribute('height', size || 16); s.setAttribute('fill', 'none'); s.setAttribute('stroke', 'currentColor'); s.setAttribute('stroke-width', sw || 2.2); s.setAttribute('stroke-linecap', 'round'); s.setAttribute('stroke-linejoin', 'round'); s.setAttribute('aria-hidden', 'true'); const p = document.createElementNS(NS, 'path'); p.setAttribute('d', d); s.append(p); return s; };
  const I = { down: 'm6 9 6 6 6-6', plus: 'M12 5v14M5 12h14', check: 'm5 12 5 5 9-10', x: 'M6 6l12 12M18 6 6 18', ext: 'M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5', trash: 'M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3' };

  function rows() {
    const d = dash.data('watchlist');
    if (d.status !== 'ok') return { status: d.status, list: [] };
    const out = [];
    d.data.forEach((r, i) => {
      const row = i + 2;
      if (!r || !r['Google symbol'] || removed.has(row)) return;
      const mv = moved[row];
      out.push({
        row, list: mv ? mv.list : String(r.List || W0.list), section: mv ? mv.section : String(r.Section || W0.stocks), sym: String(r['Google symbol']),
        label: String(r.Label || String(r['Google symbol']).split(':').pop()), name: String(r.Name || ''),
        price: num(r.Price), ch: num(r.Change), pct: num(r['Change %']), lo: num(r['52w low']), hi: num(r['52w high']),
        vol: num(r.Volume), cap: num(r['Market cap']), cur: String(r.Currency || ''),
        sma: num(r['SMA 150']), dist: num(r['vs SMA 150 %']), atr: num(r['ATR 14']), prev: num(r['Prev close']), avgvol: num(r['Avg volume']), pe: num(r['P/E']), tt: String(r['Last trade'] || ''),
        open: num(r.Open), dhi: num(r['Day high']), dlo: num(r['Day low']), eps: num(r.EPS), beta: num(r.Beta),
        ...hist(r['Last 3 months (date:close)'] || r['Last 3 months (daily closes)']),
      });
    });
    for (const p of pending) if (!out.some((r) => r.row === p.row)) out.push(p);
    return { status: 'ok', list: out, count: d.data.length };
  }
  const listNames = (all) => {
    const names = [];
    all.forEach((r) => { if (!names.includes(r.list)) names.push(r.list); });
    (S().get('wl.extra', []) || []).forEach((n) => { if (!names.includes(n)) names.push(n); });
    if (!names.length) names.push(W0.list);
    return names;
  };
  const curList = (names) => { const c = S().get('wl.list', null); return names.includes(c) ? c : names[0]; };

  async function write(range, values) {
    if (!window.ArnakData || !window.ArnakData.write) throw new Error('no_connector');
    await window.ArnakData.write(range, values);
  }
  const formulas = (n) => {
    const g = (a) => '=IFERROR(GOOGLEFINANCE($C' + n + ',"' + a + '"),"")';
    return ['=IFERROR(GOOGLEFINANCE($C' + n + ',"name"),$D' + n + ')', g('price'), g('change'), g('changepct'), g('low52'), g('high52'), g('volume'), g('marketcap'), g('currency'),
      '=IFERROR(LET(g,QUERY(GOOGLEFINANCE($C' + n + ',"price",TODAY()-92,TODAY()),"select Col1,Col2 offset 1",0),TEXTJOIN(",",TRUE,BYROW(g,LAMBDA(r,TEXT(INDEX(r,1,1),"yyyy-mm-dd")&":"&INDEX(r,1,2))))),"")',
      '=IFERROR(AVERAGE(QUERY(GOOGLEFINANCE($C' + n + ',"price",TODAY()-240,TODAY()),"select Col2 order by Col1 desc limit 150",1)),"")',
      '=IF(OR($F' + n + '="",$O' + n + '=""),"",($F' + n + '/$O' + n + '-1)*100)',
      '=IFERROR(LET(t,QUERY(GOOGLEFINANCE($C' + n + ',"all",TODAY()-40,TODAY()),"select Col3,Col4,Col5 offset 1",0),u,CHOOSEROWS(t,SEQUENCE(15,1,-15)),h,CHOOSEROWS(CHOOSECOLS(u,1),SEQUENCE(14,1,2)),l,CHOOSEROWS(CHOOSECOLS(u,2),SEQUENCE(14,1,2)),c,CHOOSEROWS(CHOOSECOLS(u,3),SEQUENCE(14)),a,h-l,b,ABS(h-c),d,ABS(l-c),AVERAGE(IF(a>b,IF(a>d,a,d),IF(b>d,b,d)))),"")',
      '=IFERROR(AVERAGE(QUERY(GOOGLEFINANCE($C' + n + ',"price",TODAY()-270,TODAY()),"select Col2 order by Col1 desc limit 150 offset 21",1)),"")',
      '=IFERROR(GOOGLEFINANCE($C' + n + ',"closeyest"),"")',
      '=IFERROR(TEXT(GOOGLEFINANCE($C' + n + ',"tradetime"),"dd/mm HH:mm"),"")', '=IFERROR(GOOGLEFINANCE($C' + n + ',"volumeavg"),"")', '=IFERROR(GOOGLEFINANCE($C' + n + ',"pe"),"")',
      '=IFERROR(GOOGLEFINANCE($C' + n + ',"priceopen"),"")', '=IFERROR(GOOGLEFINANCE($C' + n + ',"high"),"")', '=IFERROR(GOOGLEFINANCE($C' + n + ',"low"),"")', '=IFERROR(GOOGLEFINANCE($C' + n + ',"eps"),"")', '=IFERROR(GOOGLEFINANCE($C' + n + ',"beta"),"")'];
  };
  async function addSymbol(list, raw) {
    const sym = String(raw || '').trim().toUpperCase().replace(/\s+/g, '');
    if (!/^[A-Z0-9.:\-]{1,24}$/.test(sym)) { ui.err = $t('watchlist.thatSymbolIsntValid'); redraw(); return; }
    const d = dash.data('watchlist'); const data = d.status === 'ok' ? d.data : [];
    if (rows().list.some((r) => r.list === list && (r.sym === sym || r.label === sym.split(':').pop()))) { ui.err = $t('watchlist.alreadyInThisList'); redraw(); return; }
    let idx = data.findIndex((r, i) => (!r || !r['Google symbol']) && !pending.some((p) => p.row === i + 2));
    let n = idx >= 0 ? idx + 2 : data.length + 2;
    while (pending.some((p) => p.row === n)) n++;
    const label = sym.split(':').pop();
    const p = { row: n, list, section: W0.stocks, sym, label, name: '', price: null, ch: null, pct: null, lo: null, hi: null, vol: null, cap: null, cur: '', sma: null, dist: null, hist: [], pending: true };
    pending.push(p); removed.delete(n); ui.adding = false; ui.err = ''; S().set('wl.sel', list + '|' + label); redraw();
    try {
      await write('Watchlist!A' + n + ':AA' + n, [[list, W0.stocks, sym, label].concat(formulas(n))]);
      const ex = (S().get('wl.extra', []) || []).filter((x) => x !== list); S().set('wl.extra', ex);
    } catch (e) { pending.splice(pending.indexOf(p), 1); ui.err = $t('watchlist.couldntSaveToTheSheet'); redraw(); return; }
    window.ArnakData.refresh('watchlist');
    setTimeout(() => window.ArnakData.refresh('watchlist'), 6000);
  }
  async function removeRow(r) {
    removed.add(r.row); ui.confirm = null; redraw();
    try { await write('Watchlist!A' + r.row + ':AA' + r.row, [Array(27).fill('')]); }
    catch (e) { removed.delete(r.row); ui.err = $t('watchlist.couldntRemoveIt'); redraw(); return; }
    window.ArnakData.refresh('watchlist');
  }
  async function moveRow(r, list, section) {
    if (!list || !section || (r.list === list && r.section === section)) return;
    const back = moved[r.row]; moved[r.row] = { list, section }; redraw();
    try { await write('Watchlist!A' + r.row + ':B' + r.row, [[list, section]]); }
    catch (e) { if (back) moved[r.row] = back; else delete moved[r.row]; ui.err = $t('watchlist.couldntMoveIt'); redraw(); return; }
    window.ArnakData.refresh('watchlist');
  }
  function redraw() { dash.draw('watchlist'); }
  dash.onData(() => {
    const d = dash.data('watchlist'); if (d.status !== 'ok') return;
    const syms = new Set(d.data.map((r, i) => (r && r['Google symbol'] ? i + 2 : 0)));
    for (let i = pending.length - 1; i >= 0; i--) if (syms.has(pending[i].row)) { const r = d.data[pending[i].row - 2]; if (r && r.Price !== '' && r.Price != null) pending.splice(i, 1); }
    for (const n of [...removed]) if (!syms.has(n)) removed.delete(n);
    for (const k of Object.keys(moved)) { const r = d.data[k - 2]; if (r && String(r.List) === moved[k].list && String(r.Section) === moved[k].section) delete moved[k]; }
  });

  function hist(raw) {
    const vals = [], dates = [];
    /* with dates, a comma inside a price isn't the end of it */
    String(raw || '').split(/\d{4}-\d{2}-\d{2}:/.test(raw) ? /,(?=\s*\d{4}-\d{2}-\d{2}:)/ : ',').forEach((p) => { const i = p.indexOf(':'), s = i >= 0 ? p.slice(i + 1).trim() : p; const v = i >= 0 && /^\d+[.,]\d+$/.test(s) ? Number(s.replace(',', '.')) : window.mnNum(s) ?? NaN; if (isFinite(v) && v > 0) { vals.push(v); dates.push(i >= 0 ? p.slice(0, i) : ''); } });
    return { hist: vals, dates };
  }
  const dfmt = (d) => { if (!d) return ''; const [y, m, dd] = d.split('-').map(Number); return dd + '.' + m + '.' + String(y).slice(2); };
  /* the 3-month chart with a hover readout: date, price, change from the start */
  function chart(r, col) {
    const wrap = el('div', 'wl-cw');
    const svg = spark(r.hist, 420, 92, col, r.sma);
    const tip = el('div', 'wl-tip'); tip.hidden = true;
    wrap.append(svg, tip);
    const vals = r.hist; if (vals.length < 2) return wrap;
    const lo = Math.min(...vals, r.sma || Infinity), hi = Math.max(...vals, r.sma || -Infinity), sp = hi - lo || 1;
    const ns = 'http://www.w3.org/2000/svg';
    const vl = document.createElementNS(ns, 'line'); vl.setAttribute('y1', 0); vl.setAttribute('y2', 92); vl.setAttribute('stroke', '#8C8F94'); vl.setAttribute('stroke-width', '1'); vl.setAttribute('vector-effect', 'non-scaling-stroke'); vl.style.display = 'none';
    svg.append(vl);
    const dot = el('span', 'wl-dot'); dot.style.background = col; dot.hidden = true; wrap.append(dot);
    const show = (e) => {
      const rc = svg.getBoundingClientRect(); const fx0 = Math.min(1, Math.max(0, (e.clientX - rc.left) / rc.width));
      const i = Math.round(fx0 * (vals.length - 1)), v = vals[i];
      const xs = i / (vals.length - 1) * 420; vl.setAttribute('x1', xs); vl.setAttribute('x2', xs); vl.style.display = '';
      const py = (92 - 4 - (v - lo) / sp * (92 - 8)) / 92 * rc.height;
      dot.style.left = (i / (vals.length - 1) * rc.width) + 'px'; dot.style.top = py + 'px'; dot.hidden = false;
      const ch = (v / vals[0] - 1) * 100;
      tip.replaceChildren(el('b', 'n', fx(v, dec(r))), el('span', 'n ' + (ch >= 0 ? 'up' : 'dn'), (ch >= 0 ? '+' : '−') + Math.abs(ch).toFixed(2) + '%'), el('small', null, dfmt(r.dates[i])));
      tip.hidden = false; const tw = tip.offsetWidth; let tx = i / (vals.length - 1) * rc.width - tw / 2; tx = Math.max(0, Math.min(rc.width - tw, tx)); tip.style.left = tx + 'px';
    };
    const hide = () => { vl.style.display = 'none'; dot.hidden = true; tip.hidden = true; };
    wrap.addEventListener('pointermove', show); wrap.addEventListener('pointerdown', show); wrap.addEventListener('pointerleave', hide);
    return wrap;
  }
  function spark(vals, w, h, col, sma) {
    const s = document.createElementNS(NS, 'svg'); s.setAttribute('viewBox', '0 0 ' + w + ' ' + h); s.setAttribute('preserveAspectRatio', 'none'); s.setAttribute('class', 'wl-dc'); s.setAttribute('aria-hidden', 'true');
    if (vals.length < 2) return s;
    const lo = Math.min(...vals, sma || Infinity), hi = Math.max(...vals, sma || -Infinity), sp = hi - lo || 1;
    const pts = vals.map((v, i) => (i / (vals.length - 1) * w).toFixed(1) + ',' + (h - 4 - (v - lo) / sp * (h - 8)).toFixed(1)).join(' ');
    const id = 'wlg' + Math.random().toString(36).slice(2, 7);
    s.innerHTML = '<defs><linearGradient id="' + id + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + col + '" stop-opacity=".25"/><stop offset="1" stop-color="' + col + '" stop-opacity="0"/></linearGradient></defs>' +
      '<polygon points="0,' + h + ' ' + pts + ' ' + w + ',' + h + '" fill="url(#' + id + ')"/><polyline points="' + pts + '" fill="none" stroke="' + col + '" stroke-width="1.8" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>';
    if (sma) { const y = (h - 4 - (sma - lo) / sp * (h - 8)).toFixed(1); s.insertAdjacentHTML('beforeend', '<line x1="0" x2="' + w + '" y1="' + y + '" y2="' + y + '" stroke="#F5B14C" stroke-width="1.2" stroke-dasharray="4 4" vector-effect="non-scaling-stroke"/>'); }
    return s;
  }
  const pen = document.createElement('canvas').getContext('2d');
  const gfUrl = (r) => { const [ex, t] = r.sym.includes(':') ? r.sym.split(':') : ['', r.sym]; if (ex === 'CURRENCY') return 'https://www.google.com/finance/quote/' + t.slice(0, 3) + '-' + t.slice(3); return 'https://www.google.com/finance/quote/' + encodeURIComponent(t) + (ex ? ':' + encodeURIComponent(ex) : ''); };

  dash.draw('watchlist', (box) => {
    const R = rows();
    const keepFocus = document.activeElement && box.contains(document.activeElement) ? document.activeElement.className : '';
    box.replaceChildren();
    const names = listNames(R.list);
    const cur = curList(names);
    // header: list picker + add
    const top = el('div', 'mn-hd wl-top');
    const pick = el('button', 'wl-pick' + (ui.menu ? ' on' : '')); pick.type = 'button'; pick.setAttribute('aria-expanded', String(ui.menu));
    pick.append(document.createTextNode($t('watchlist.watchlist', { x: shown(cur) })), svgIcon(I.down, 15));
    pick.onclick = () => { ui.menu = !ui.menu; ui.newList = false; redraw(); };
    const add = el('button', 'wl-ib'); add.type = 'button'; add.setAttribute('aria-label', $t('watchlist.addSymbol')); add.append(svgIcon(ui.adding ? I.x : I.plus));
    add.onclick = () => { ui.adding = !ui.adding; ui.err = ''; ui.menu = false; redraw(); };
    top.append(pick, add);
    if (ui.menu) {
      const m = el('div', 'wl-menu');
      names.forEach((n) => {
        const b = el('button', n === cur ? 'on' : ''); b.type = 'button';
        b.append(el('span', null, shown(n)), el('small', 'n', String(R.list.filter((r) => r.list === n).length)));
        if (n === cur) b.append(svgIcon(I.check, 15, 2.4));
        b.onclick = () => { S().set('wl.list', n); ui.menu = false; ui.adding = false; ui.err = ''; redraw(); };
        m.append(b);
      });
      if (ui.newList) {
        const f = el('form', 'wl-new'); const inp = el('input', 'wl-in wl-in-list'); inp.placeholder = $t('common.listName'); inp.maxLength = 20;
        f.append(inp); f.onsubmit = (e) => { e.preventDefault(); const v = inp.value.trim(); if (!v) return; const ex = S().get('wl.extra', []) || []; if (!names.includes(v)) S().set('wl.extra', ex.concat(v)); S().set('wl.list', v); ui.menu = false; ui.newList = false; ui.adding = true; redraw(); };
        m.append(f); setTimeout(() => inp.focus(), 0);
      } else {
        const nb = el('button', 'new'); nb.type = 'button'; nb.append(svgIcon(I.plus, 15), el('span', null, $t('watchlist.newList')));
        nb.onclick = () => { ui.newList = true; redraw(); };
        m.append(nb);
      }
      top.append(m);
    }
    box.append(top);
    if (ui.adding) {
      const f = el('form', 'wl-add'); const inp = el('input', 'wl-in wl-in-sym'); inp.placeholder = $t('watchlist.symbolEGTslaOr'); inp.dir = 'ltr'; inp.autocomplete = 'off'; inp.spellcheck = false;
      const go = el('button', 'mn-btn pri', $t('watchlist.add')); go.type = 'submit';
      f.append(inp, go); f.onsubmit = (e) => { e.preventDefault(); addSymbol(cur, inp.value); };
      box.append(f); if (!ui.newList) setTimeout(() => inp.focus(), 0);
    }
    if (ui.err) box.append(el('p', 'wl-err', ui.err));
    if (R.status !== 'ok') { box.append(el('p', 'wl-empty', R.status === 'loading' ? $t('common.loadingPrices') : $t('watchlist.couldntLoadTheWatchlist'))); return; }

    const head = el('div', 'wl-head'); [$t('watchlist.symbol'), $t('watchlist.last'), $t('common.change'), $t('watchlist.changePct'), ''].forEach((t) => head.append(el('span', null, t)));
    box.append(head);
    const listBox = el('div', 'wl-list'), heads = [...head.children].map((x) => x.textContent);
    const mine0 = R.list.filter((r) => r.list === cur);
    const ord = ((S().get('wl.order', {}) || {})[cur]) || [];
    const rank = (r, i) => { const k = ord.indexOf(r.label); return k < 0 ? 1e6 + i : k; };
    const mine = mine0.map((r, i) => [r, rank(r, i)]).sort((a, b) => a[1] - b[1]).map((x) => x[0]);
    const selKey = S().get('wl.sel', '');
    let sel = mine.find((r) => cur + '|' + r.label === selKey) || mine.find((r) => r.section !== W0.indices) || mine[0];
    const closed = new Set(S().get('wl.closed', []) || []);
    /* every column as wide as its longest text, so the price stands beside the symbol; --wl-need: the width of the whole card */
    { const face = getComputedStyle(box).fontFamily || 'sans-serif', wide = (list, font) => { pen.font = font + ' ' + face; return list.reduce((m, t) => Math.max(m, pen.measureText(t).width), 0); }, col = (k, texts) => Math.ceil(Math.max(wide(texts, '600 14px'), wide([heads[k]], '400 12px'))) + 2;
      const c = [Math.min(150, 34 + col(0, mine.map((r) => r.label))), col(1, mine.map((r) => fx(r.price, dec(r)))), col(2, mine.map((r) => sg(r.ch, dec(r)))), col(3, mine.map((r) => (r.pct == null ? '—' : '+' + Math.abs(r.pct).toFixed(2) + '%')))];
      ['s', 'p', 'c', 'd'].forEach((k, i) => box.style.setProperty('--wl-' + k, c[i] + 'px')); box.style.setProperty('--wl-need', Math.min(460, Math.max(330, c[0] + c[1] + c[3] + 46 + 3 * 14 + 8 + 38 + 16)) + 'px'); }
    const secs = []; mine.forEach((r) => { if (!secs.includes(r.section)) secs.push(r.section); });
    if (!mine.length) listBox.append(el('p', 'wl-empty', $t('watchlist.thisListIsEmptyAdd')));
    for (const sec of secs) {
      const key = cur + '|' + sec, isClosed = closed.has(key);
      const sb = el('button', 'wl-sec' + (isClosed ? ' closed' : '')); sb.type = 'button'; sb.setAttribute('aria-expanded', String(!isClosed));
      sb.append(svgIcon(I.down, 14), document.createTextNode(shown(sec)));
      sb.onclick = () => { const c = new Set(S().get('wl.closed', []) || []); c.has(key) ? c.delete(key) : c.add(key); S().set('wl.closed', [...c]); redraw(); };
      listBox.append(sb);
      if (isClosed) continue;
      for (const r of mine.filter((x) => x.section === sec)) {
        const cls = r.ch == null ? '' : r.ch >= 0 ? 'up' : 'dn';
        const b = el('div', 'wl-r' + (sel && r.row === sel.row ? ' sel' : '') + (r.pending ? ' pend' : '')); b.tabIndex = 0;
        b.draggable = true; b.dataset.label = r.label; b.dataset.sec = sec;
        b.addEventListener('dragstart', (e) => { drag = { label: r.label, sec, row: r }; b.classList.add('dragging'); try { e.dataTransfer.setData('text/plain', r.label); e.dataTransfer.effectAllowed = 'move'; } catch (x) {} });
        b.addEventListener('dragend', () => { drag = null; listBox.querySelectorAll('.wl-r').forEach((n) => n.classList.remove('dragging', 'drop-before', 'drop-after')); });
        b.addEventListener('dragover', (e) => { if (!drag || drag.label === r.label) return; e.preventDefault(); const rc = b.getBoundingClientRect(); const after = e.clientY > rc.top + rc.height / 2; b.classList.toggle('drop-after', after); b.classList.toggle('drop-before', !after); });
        b.addEventListener('dragleave', () => b.classList.remove('drop-before', 'drop-after'));
        b.addEventListener('drop', (e) => {
          if (!drag) return; e.preventDefault();
          if (drag.sec !== sec) moveRow(drag.row, cur, sec);
          const after = b.classList.contains('drop-after');
          const labels = mine.map((x) => x.label).filter((l) => l !== drag.label);
          labels.splice(labels.indexOf(r.label) + (after ? 1 : 0), 0, drag.label);
          const all = Object.assign({}, S().get('wl.order', {}) || {}); all[cur] = labels; S().set('wl.order', all);
          drag = null; redraw();
        }); b.setAttribute('role', 'button'); b.setAttribute('aria-label', r.label);
        const sy = el('span', 'wl-sym'); const lg0 = logo(r.label); if (near(r)) { const fl = el('span', 'wl-flag'); fl.title = (r.dist >= 0 ? $t('watchlist.crossedIts150DayAverage') : $t('watchlist.nearingIts150DayAverage')) + (r.dist >= 0 ? '+' : '−') + Math.abs(r.dist).toFixed(1) + '%)'; fl.setAttribute('aria-label', fl.title); sy.append(fl); }
        sy.append(lg0, el('b', 'n', r.label));
        const del = el('button', 'wl-del' + (ui.confirm === r.row ? ' on' : '')); del.type = 'button'; del.append(svgIcon(I.trash, 14, 2));
        del.setAttribute('aria-label', (ui.confirm === r.row ? $t('watchlist.clickAgainToRemove') : $t('watchlist.remove')) + r.label); del.title = ui.confirm === r.row ? $t('watchlist.clickAgainToRemove2') : $t('common.remove');
        del.onclick = (e) => { e.stopPropagation(); if (ui.confirm === r.row) removeRow(r); else { ui.confirm = r.row; redraw(); } };
        const gl = el('a', 'wl-gf'); gl.href = gfUrl(r); gl.target = '_blank'; gl.rel = 'noopener noreferrer'; gl.title = 'Google Finance'; gl.setAttribute('aria-label', $t('watchlist.openInGoogleFinance', { name: r.label })); gl.append(svgIcon(I.ext, 14, 2)); gl.onclick = (e) => e.stopPropagation();
        const acts = el('span', 'wl-acts'); acts.append(del, gl);
        b.append(sy, el('span', 'n wl-px', r.pending ? '…' : fx(r.price, dec(r))), el('span', 'n wl-c ' + cls, sg(r.ch, dec(r))), el('span', 'n wl-c ' + cls, r.pct == null ? '—' : (r.pct >= 0 ? '+' : '−') + Math.abs(r.pct).toFixed(2) + '%'), acts);
        const choose = () => { ui.confirm = null; S().set('wl.sel', cur + '|' + r.label); redraw(); if (window.mnOpen) window.mnOpen('wl:' + r.label); };
        b.onclick = choose; b.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); choose(); } };
        listBox.append(b);
      }
    }
    box.append(listBox);
    if (keepFocus.includes('wl-in')) { const f = box.querySelector('.' + keepFocus.split(' ').pop()); if (f) f.focus(); }
  });
  /* for the details window (opened from a row): row data, logo, move controls, 2-year history */
  const longCache = {}, longBusy = {};
  const longFail = {};
  async function fetchLong(r) {
    if (Date.now() - (longFail[r.sym] || 0) < 3e5) return;
    if (longBusy[r.sym] || !window.ArnakData || !window.ArnakData.read) return; longBusy[r.sym] = true;
    try {
      await write("'Watchlist chart'!A1", [[r.sym]]);
      for (let i = 0; i < 6; i++) {
        await new Promise((res) => setTimeout(res, i ? 1500 : 900));
        const v = await window.ArnakData.read("'Watchlist chart'!A1:B1200");
        if (v && v[0] && String(v[0][1]) === r.sym && v.length > 4) {
          longCache[r.sym] = v.slice(2).map((x) => ({ date: String(x[0]), v: Number(x[1]) })).filter((p) => /^\d{4}-\d\d-\d\d$/.test(p.date) && p.v > 0);
          break;
        }
      }
    } catch (e) {} finally { longBusy[r.sym] = false; if (!longCache[r.sym]) longFail[r.sym] = Date.now(); }      // no answer: don't ask again on every redraw
    if (window.MN_VIEW && (window.MN_VIEW.sheet === 'wl:' + r.label || (window.MN_VIEW.sheet && window.MN_VIEW.sheetSym === r.sym))) dash.draw('hsheet');
  }
  window.mnWatch = {
    find: (label) => { const R = rows(); const cur = curList(listNames(R.list)); return R.list.find((x) => x.label === label && x.list === cur) || R.list.find((x) => x.label === label) || null; },
    shown, logo, logoSrc: (label) => LOGO[label] || null, fx, dec, big, gfUrl, near, cfg,
    /* the same editing the desktop list does, for the phone screen (m3.js) */
    api: {
      rows, listNames, curList, addSymbol, removeRow, moveRow,
      err: () => ui.err, clearErr: () => { ui.err = ''; },
      order: (list) => ((S().get('wl.order', {}) || {})[list]) || [],
      setOrder: (list, labels) => { const all = Object.assign({}, S().get('wl.order', {}) || {}); all[list] = labels; S().set('wl.order', all); redraw(); },
      newList: (name) => { const v = String(name || '').trim().slice(0, 20); if (!v) return null; const R = rows(); const names = listNames(R.list); const ex = S().get('wl.extra', []) || []; if (!names.includes(v)) S().set('wl.extra', ex.concat(v)); S().set('wl.list', v); redraw(); return v; },
      setList: (name) => { S().set('wl.list', name); redraw(); },
    },
    long: (r) => { if (longCache[r.sym]) return longCache[r.sym]; fetchLong(r); return null; },
    loading: (r) => !!longBusy[r.sym],
    moveUI: (sel) => {
      const R = rows(); const names = listNames(R.list);
      const mvBox = el('div', 'wl-move');
      const ls = el('select', 'wl-sel'); ls.setAttribute('aria-label', $t('watchlist.list'));
      names.forEach((n) => { const o = el('option', null, shown(n)); o.value = n; if (n === sel.list) o.selected = true; ls.append(o); });
      const ss = el('select', 'wl-sel'); ss.setAttribute('aria-label', $t('watchlist.section'));
      const secsOf = (lst) => { const out = []; R.list.filter((x) => x.list === lst).forEach((x) => { if (!out.includes(x.section)) out.push(x.section); }); [W0.stocks, W0.funds, W0.indices].forEach((d) => { if (!out.includes(d)) out.push(d); }); return out; };
      const fillSecs = (lst, pick) => { ss.replaceChildren(); secsOf(lst).forEach((x) => { const o = el('option', null, shown(x)); o.value = x; if (x === pick) o.selected = true; ss.append(o); }); };
      fillSecs(sel.list, sel.section);
      ls.onchange = () => { fillSecs(ls.value, sel.section); moveRow(sel, ls.value, ss.value); };
      ss.onchange = () => moveRow(sel, ls.value, ss.value);
      mvBox.append(el('span', null, $t('watchlist.moveTo')), ls, ss);
      return mvBox;
    },
  };
  document.addEventListener('click', (e) => { if (!ui.menu && ui.confirm == null) return; if (!e.target.isConnected || (e.target.closest && e.target.closest('#watchlist'))) return; ui.menu = false; ui.confirm = null; redraw(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && (ui.menu || ui.adding || ui.confirm != null)) { ui.menu = false; ui.adding = false; ui.confirm = null; ui.err = ''; redraw(); } });
})();

;
/* ---------- the list of purchases (bank page) ---------- */
(function () {
  const M = window.MN;
  const HE_CAT = window.ArnakText.cats;

  /* bank: all purchases by month */
  dash.draw('buy_month', (sel) => {
    const d = dash.data('buy_months');
    sel.replaceChildren(...(d.status === 'ok' ? d.data : []).map((m) => new Option($d({ month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(m.month + '-01T00:00:00Z')), m.month)));
    if (d.status === 'ok' && d.data.length) { if (!window.MN_VIEW.buyMonth) window.MN_VIEW.buyMonth = window.mnLatest(d.data); sel.value = window.MN_VIEW.buyMonth; }
    sel.onchange = () => { window.MN_VIEW.buyMonth = sel.value; window.MN_VIEW.bankCat = null; ['bank_cards', 'buy_rows', 'buy_count', 'buy_filter', 'bank_cats', 'bank_month_pick', 'bk_cat_month', 'bk_cat_total', 'bk_in_month', 'bk_in_total', 'bk_in_list'].forEach((n) => dash.draw(n)); };
  });
  /* the page opens on the newest month that has begun: an instalment of next month is in the list already */
  window.mnLatest = (l) => (l.find((r) => r.month <= window.MNH.thisMonth()) || l[0]).month;
  /* the card a purchase was made with: its last 4 digits; the bank page can show one card at a time */
  window.mnCardOf = (t) => window.ArnakAccounts.card(t && t.card);
  window.mnCardOk = (t) => { const c = window.MN_VIEW && window.MN_VIEW.card; if (t && t.tab === 'Bank') return !c; /* what left the bank directly is on no card: only the list of everything has it */ return !c || window.mnCardOf(t) === c; };
  const month = (d) => window.MN_VIEW.buyMonth || (d.data.length ? window.mnLatest([...new Set(d.data.map((t) => t.date.slice(0, 7)))].sort().reverse().map((month) => ({ month }))) : '');
  const buyRows = () => { const d = dash.data('spent_rows'); if (d.status !== 'ok') return null; const m = month(d); const c = window.MN_VIEW.bankCat; return d.data.filter((t) => (!c || (t.category || 'Other') === c) && window.mnCardOk(t) && t.date.slice(0, 7) === m && t.category !== 'Investing').sort((a, b) => b.date.localeCompare(a.date) || b.row - a.row); };
  const buyLost = () => { const V = window.MN_VIEW, m = month(dash.data('spent_rows')) || window.MNH.thisMonth(); return window.mnLost('spending', (t) => (!V.bankCat || t.why === 'bill' || (t.category || 'Other') === V.bankCat) && window.mnCardOk(t) && t.date.slice(0, 7) === m); };
  dash.draw('buy_count', (e) => { const r = buyRows(), gone = r ? buyLost() : []; e.textContent = r && dash.data('spent_rows').data.length && (r.length || !gone.length) ? $t('purchases.total', { n: r.length, amount: M.ils(r.reduce((s, t) => s + t.amount, 0), true) }) : '—'; M.lost(e, gone, r ? M.spentOf(month(dash.data('spent_rows'))).words : ''); });
  dash.draw('buy_rows', (tb) => {
    const d = dash.data('spent_rows'); if (d.status === 'loading') return;
    tb.replaceChildren();
    if (d.status === 'error') { const tr = M.el('tr'); const td = M.el('td', 'mn-err', $t('common.couldntLoadYourPurchases')); td.colSpan = 4; tr.append(td); tb.append(tr); return; }
    const more = (n) => (b) => { const tr = M.el('tr'), td = M.el('td'); td.colSpan = n; td.append(b); tr.append(td); tb.append(tr); return tr; };
    M.parts(buyRows() || [], (r) => {
      const tr = M.el('tr'); tr.dataset.key = String(r.row);
      const a = M.el('span', 'mn-act'); const nm = M.el('span', null, r.merchant); const sm = M.el('small', null, HE_CAT[r.category] || r.category); sm.append(M.el('span', 'mn-dt-m', ' · ' + M.dayShort(r.date))); nm.append(sm);
      a.append(M.brand(r.merchant, r.category), nm); const td = M.el('td'); td.append(a);
      tr.append(td, M.el('td', null, M.dayShort(r.date)), M.el('td', 'mn-sub', r.what), M.el('td', 'n', M.ils(-r.amount, true)));
      tb.append(tr);
    }, more(4));
  });
})();

;
/* ---------- year ---------- */
(function () {
  const M = window.MN;
  const HE_CAT = window.ArnakText.cats;
  const CAT_COL = { 'Food & Drinks': '#EE5F1E', Hobbies: '#F6A04D', Travel: '#4FA3FF', Shopping: '#B983FF', Subscriptions: '#3DD68C', Health: '#FF6B9A', Transport: '#FFD166', Bills: '#8BD3DD', 'Going out': '#F28482', Studies: '#9AD1A8', Other: '#7A7C82' };
  const col = (c) => CAT_COL[c] || M.catColor(c);
  const skel = (e) => e.classList.remove('dash-skeleton');
  const num1 = (e, id, f, fmt) => { const d = dash.data(id); if (d.status === 'loading') return; skel(e); e.textContent = d.status === 'ok' && d.data[0] ? fmt(d.data[0][f]) : '—'; };

  const lostYear = (test) => { const m = dash.data('year_months'), set = new Set(m.status === 'ok' ? m.data.map((r) => r.month) : []); return window.mnLost('spending', (t) => set.has(t.date.slice(0, 7)) && test(t)); };
  /* a total of the year. With nothing of it counted and something left out it is unknown, not 0 */
  const sum = (e, f, test = () => true) => { const n = lostYear(test); num1(e, 'year_summary', f, (v) => (!v && n.length ? '—' : M.ils(v))); M.lost(e, n, lateYear()); };
  /* a month of the period whose spending is known only up to a day */
  const lateYear = () => { const m = dash.data('year_months'); return m.status === 'ok' ? M.spentIn(m.data.map((r) => r.month)) : ''; };
  dash.draw('y_total', (e) => sum(e, 'total'));
  dash.draw('y_avg', (e) => sum(e, 'avg_everyday'));
  dash.draw('y_travel', (e) => sum(e, 'travel', (t) => t.why === 'bill' || t.category === 'Travel'));
  dash.draw('y_hob', (e) => sum(e, 'hobbies', (t) => t.why === 'bill' || t.category === 'Hobbies'));
  dash.draw('y_travel_sh', (e) => { const d = dash.data('year_summary'); e.textContent = d.status === 'ok' && d.data[0] ? (d.data[0].travel_share == null ? '' : $t('year.pctOfAllSpending', { x: Math.round(d.data[0].travel_share * 100) })) : '—'; });
  dash.draw('y_pie', (box) => {
    const d = dash.data('year_cats'); if (d.status === 'loading') return;
    box.replaceChildren();
    if (d.status === 'error') { M.failed(box, $t('common.yourCategories')); return; }
    if (d.status !== 'ok') return;
    const V = window.MN_VIEW;
    const cr = d.data.filter((r) => V.trips || r.category !== 'Travel');
    if (!cr.length) { const n = lostYear((t) => V.trips || t.category !== 'Travel'); box.append(M.el('div', 'mn-empty', n.length ? M.lostWords(n) : $t('year.noSpendingInThisPeriod'))); return; }
    const total = cr.reduce((a, r) => a + r.total, 0), most = Math.max(...cr.map((r) => r.total));
    const S = 220, Rr = S / 2;
    const svg = d3.select(box).append('svg').attr('width', S).attr('height', S).attr('viewBox', `0 0 ${S} ${S}`).attr('role', 'img').attr('aria-label', $t('year.spendingByCategoryOverThe'));
    const g = svg.append('g').attr('transform', `translate(${Rr},${Rr})`);
    const arcs = d3.pie().value((r) => Math.max(0, r.total)).sort(null).padAngle(0.02)(cr);
    const arc = d3.arc().innerRadius(Rr * 0.6).outerRadius(Rr - 6).cornerRadius(5);
    const arcOn = d3.arc().innerRadius(Rr * 0.6).outerRadius(Rr).cornerRadius(5);
    const pick = (c) => { V.cat = V.cat === c ? null : c; dash.draw('y_pie'); dash.draw('y_cat_title'); dash.draw('y_cat_sum'); dash.draw('y_cat_rows'); if (V.cat) requestAnimationFrame(() => { const box = document.getElementById('ycattx'); if (box) box.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }); };
    g.selectAll('path').data(arcs).join('path').attr('d', (a) => (a.data.category === V.cat ? arcOn(a) : arc(a))).attr('fill', (a) => col(a.data.category)).attr('opacity', (a) => (!V.cat || a.data.category === V.cat ? 1 : 0.3)).style('cursor', 'pointer').on('click', (e, a) => pick(a.data.category));
    const sel = V.cat ? cr.find((r) => r.category === V.cat) : null;
    const center = M.el('div'); center.style.cssText = 'position:absolute;inset:0;display:grid;place-items:center;text-align:center;pointer-events:none';
    const inner = M.el('div'); inner.append(M.el('div', 'n', M.ils(sel ? sel.total : total))); inner.firstChild.style.cssText = 'font-size:22px;font-weight:600';
    inner.append(M.el('div', 'mn-sub', sel ? (HE_CAT[sel.category] || sel.category) + ((p) => (p ? ' · ' + p : ''))(M.part(sel.total, total, most)) : $t('year.total', { x: (V.trips ? '' : $t('year.withoutTrips')) })));
    { const n = lostYear((t) => (sel ? t.why === 'bill' || t.category === sel.category : V.trips || t.category !== 'Travel')); const late = lateYear(); if (n.length || late) { const p = M.el('div'); M.lost(p, n, late); inner.append(p); } }
    center.append(inner);
    const wrap = M.el('div'); wrap.style.cssText = 'position:relative;width:' + S + 'px;height:' + S + 'px;flex:none';
    wrap.append(svg.node(), center); box.append(wrap);
    const leg = M.el('div', 'mn-legend');
    for (const r of cr) {
      const b = M.el('button', 'mn-leg'); b.type = 'button'; b.setAttribute('aria-pressed', String(r.category === V.cat));
      const sw = M.el('span', 'mn-sw'); sw.style.background = col(r.category);
      const p = M.part(r.total, total, most);
      b.append(sw, M.el('span', null, HE_CAT[r.category] || r.category), M.el('span', 'n', M.ils(r.total)), M.el('span', 'pc', p === '0%' && r.total > 0 ? $t('year.under1Pct') : p));
      b.addEventListener('click', () => pick(r.category));
      leg.append(b);
    }
    box.append(leg);
  });
  dash.draw('y_trip_label', () => {});
  const catRows = () => {
    const c = window.MN_VIEW.cat; if (!c) return null;
    const t = dash.data('spent_rows'), ca = dash.data('year_months'); if (t.status !== 'ok' || ca.status !== 'ok') return null;
    const months = new Set(ca.data.map((r) => r.month));
    return t.data.filter((x) => months.has(x.date.slice(0, 7)) && (x.category || 'Other') === c).sort((a, b) => b.date.localeCompare(a.date) || b.row - a.row);
  };
  dash.draw('y_cat_title', (e) => { const c = window.MN_VIEW.cat; const box = document.getElementById('ycattx'); if (box) box.classList.toggle('empty', !c); e.textContent = c ? $t('year.purchasesIn', { category: (HE_CAT[c] || c) }) : $t('year.purchasesByCategory'); });
  dash.draw('y_cat_sum', (e) => { const r = catRows(); e.textContent = r ? $t('year.totalClickTheCategoryAgain', { n: r.length, period: window.MNH.yearWords(), amount: M.ils(r.reduce((s, t) => s + t.amount, 0), true) }) : $t('year.clickACategoryInThe'); M.lost(e, r ? lostYear((t) => t.why === 'bill' || t.category === window.MN_VIEW.cat) : 0); });
  dash.draw('y_cat_rows', (tb) => {
    tb.replaceChildren();
    M.parts(catRows() || [], (r) => {
      const tr = M.el('tr'); tr.dataset.key = String(r.row);
      const a = M.el('span', 'mn-act'); const nm = M.el('span', null, r.merchant); const sm = M.el('small', 'mn-dt-m', M.dayHe(r.date)); nm.append(sm);
      a.append(M.brand(r.merchant, r.category), nm); const td = M.el('td'); td.append(a);
      tr.append(td, M.el('td', null, M.dayHe(r.date)), M.el('td', 'mn-sub', r.what || ''), M.el('td', 'n', M.ils(-r.amount, true)));
      tb.append(tr);
    }, (b) => { const tr = M.el('tr'), td = M.el('td'); td.colSpan = 4; td.append(b); tr.append(td); tb.append(tr); return tr; });
  });
  dash.draw('y_top', (tb) => {
    const d = dash.data('top_merchants'); if (d.status === 'loading') return;
    tb.replaceChildren();
    if (d.status !== 'ok') return;
    const rows = d.data.filter((r) => window.MN_VIEW.trips || r.category !== 'Travel').slice(0, 8);
    for (const r of rows) {
      const tr = M.el('tr'); tr.dataset.key = r.merchant;
      const a = M.el('span', 'mn-act'); const nm = M.el('span', null, r.merchant); const sm = M.el('small', null, HE_CAT[r.category] || r.category); nm.append(sm);
      a.append(M.brand(r.merchant, r.category), nm); const td = M.el('td'); td.append(a);
      tr.append(td, M.el('td', 'n', String(r.count)), M.el('td', 'n', M.ils(r.total)));
      tb.append(tr);
    }
  });
})();

;
/* ---------- subscriptions ---------- */
(function () {
  const M = window.MN;
  const skel = (e) => e.classList.remove('dash-skeleton');
  const num1 = (e, id, f, fmt) => { const d = dash.data(id); if (d.status === 'loading') return; skel(e); e.textContent = d.status === 'ok' && d.data[0] ? fmt(d.data[0][f]) : '—'; };

  const part = (e) => { const d = dash.data('subs_summary'); M.lost(e, 0, d.status === 'ok' && d.data[0] ? M.unknown(d.data[0]) : ''); };
  dash.draw('s_pm', (e) => { num1(e, 'subs_summary', 'per_month', (v) => M.ils(v, true)); part(e); });
  dash.draw('s_py', (e) => { num1(e, 'subs_summary', 'per_year', (v) => M.ils(v)); part(e); });
  dash.draw('s_n', (e) => num1(e, 'subs_summary', 'active', (v) => String(v)));
  dash.draw('s_groups', (box) => {
    const d = dash.data('subscriptions'); if (d.status === 'loading') return;
    box.replaceChildren();
    if (d.status === 'error') { M.failed(box, $t('common.yourSubscriptions')); return; }
    if (d.status !== 'ok') return;
    const groups = [[$t('common.youPay'), 'on'], [$t('common.statusUnclear'), 'unclear'], [$t('common.familyIncludedOrFree'), 'free'], [$t('common.ended2'), 'ended']];
    const st = { 'Family plan': $t('common.familyPlan'), Included: $t('common.includedInIcloud'), Free: $t('common.free'), Ended: $t('common.ended') };
    for (const [title, who] of groups) {
      const rows = d.data.filter((s) => window.mnPays(s.status) === who), pays = who === 'on' || who === 'unclear'; if (!rows.length) continue;
      box.append(M.el('div', 'mn-h3', title + ' · ' + rows.length));
      for (const s of rows) {
        const row = M.el('div', 'mn-bill');
        const t = M.el('div', 'mn-bt', s.service.replace(/\s*\(.*?\)\s*/g, ' ').trim());
        t.append(M.el('small', null, s.status === 'Active' ? (/^\d{4}-\d{2}-\d{2}$/.test(s.next_renewal) ? $t('common.renews', { date: M.dayHe(s.next_renewal) }) : $t('common.renews2')) : st[s.status] || s.status || '—'));
        const a = M.el('div', 'mn-ba n', pays && s.price != null ? M.ils(s.price, true) : '—');
        a.append(M.el('small', null, pays ? M.every(s) : $t('common.notPaidByYou')));
        row.append(M.brand(s.service, 'Subscriptions'), t, a); box.append(row);
      }
    }
  });
})();

;
/* ---------- insurance ---------- */
(function () {
  const M = window.MN;
  const skel = (e) => e.classList.remove('dash-skeleton');
  const num1 = (e, id, f, fmt) => { const d = dash.data(id); if (d.status === 'loading') return; skel(e); e.textContent = d.status === 'ok' && d.data[0] ? fmt(d.data[0][f]) : '—'; };

  const part = (e) => { const d = dash.data('ins_summary'); M.lost(e, 0, d.status === 'ok' && d.data[0] ? M.unknown(d.data[0]) : ''); };
  dash.draw('i_pm', (e) => { num1(e, 'ins_summary', 'per_month', (v) => M.ils(v)); part(e); });
  dash.draw('i_py', (e) => { num1(e, 'ins_summary', 'per_year', (v) => M.ils(v)); part(e); });
  dash.draw('i_n', (e) => num1(e, 'ins_summary', 'policies', (v) => String(v)));
  dash.draw('i_rows', (tb) => {
    const d = dash.data('insurance'); if (d.status === 'loading') return;
    tb.replaceChildren();
    if (d.status !== 'ok') return;
    for (const r of d.data) {
      const tr = M.el('tr'); tr.dataset.key = r.policy;
      const he = (/\(([^)]+)\)/.exec(r.policy) || [])[1] || r.policy;
      const note = /not shown in Cover/i.test(r.note) ? $t('insurance.companyDetailsArentInCover') : r.note;
      tr.append(M.el('td', null, he), M.el('td', 'n', M.ils(r.per_month)), M.el('td', null, r.updated ? M.dayHe(r.updated) : '—'), M.el('td', 'mn-sub', note));
      tb.append(tr);
    }
  });
})();

;
/* ---------- pension ---------- */
(function () {
  const SRC = String((window.ARNAK_ME || {}).pensionSource || '').toLowerCase();
  const M = window.MN;
  const skel = (e) => e.classList.remove('dash-skeleton');
  const num1 = (e, id, f, fmt) => { const d = dash.data(id); if (d.status === 'loading') return; skel(e); e.textContent = d.status === 'ok' && d.data[0] ? fmt(d.data[0][f]) : '—'; };

  dash.draw('p_total', (e) => { num1(e, 'pension_sum', 'total', (v) => { const r = dash.data('pension_rows'); return r.status === 'ok' && !r.data.length ? '—' : M.ils(v); }); const d = dash.data('pension_sum'), gone = d.status === 'ok' && d.data[0] && d.data[0].missing; M.lost(e, 0, gone ? $t('phone.partialMissing', { x: gone.join(', ') }) : ''); });          // no account is no data, not ₪0
  dash.draw('p_upd', (e) => num1(e, 'pension_sum', 'updated', (v) => (v ? M.dayHe(v) : '—')));
  dash.draw('ph_gain', (el) => {
    const d = dash.data('pension_history'); if (d.status !== 'ok' || !d.data.length) { el.textContent = '—'; return; }
    const l = d.data[d.data.length - 1], g = l.value - (l.deposited || 0);
    el.textContent = $t('pension.aboveWhatWasPaidIn', { amount: (g >= 0 ? '+' : '−') + M.ils(Math.abs(g)) });
  });
  dash.draw('ph_chart', (box) => {
    const d = dash.data('pension_history'); if (d.status === 'loading') return;
    box.replaceChildren();
    if (d.status === 'error') { M.failed(box, $t('pension.yourPensionHistory')); return; }
    if (d.status !== 'ok' || d.data.length < 2) return;
    const pts = d.data.map((r) => ({ t: new Date(r.date + 'T00:00:00Z'), v: r.value, dep: r.deposited, src: r.source }));
    const w = box.clientWidth || 600, h = Math.max(160, box.clientHeight || 220), padB = 22, padL = 44, padR = 10;
    const x = d3.scaleUtc(d3.extent(pts, (p) => p.t), [padL, w - padR]);
    const y = d3.scaleLinear([0, d3.max(pts, (p) => Math.max(p.v, p.dep || 0)) * 1.08], [h - padB, 8]).nice();
    const svg = d3.select(box).append('svg').attr('width', w).attr('height', h).attr('role', 'img').attr('aria-label', $t('pension.harelPensionValueOverTime'));
    const yt = y.ticks(4);
    svg.append('g').selectAll('line').data(yt).join('line').attr('x1', padL).attr('x2', w - padR).attr('y1', y).attr('y2', y).attr('stroke', '#26272B');
    svg.append('g').selectAll('text').data(yt).join('text').attr('x', padL - 6).attr('y', (v) => y(v) + 4).attr('text-anchor', 'end').attr('font-size', 11).attr('fill', '#8C8F94').attr('class','mn-amt').text((v) => (v ? Math.round(v / 1000) + 'K' : '0'));
    const fmtT = $d({ month: 'short', year: 'numeric', timeZone: 'UTC' });
    const xt = x.ticks(Math.max(2, Math.min(6, Math.floor(w / 120))));
    svg.append('g').selectAll('text').data(xt).join('text').attr('x', x).attr('y', h - 4).attr('text-anchor', 'middle').attr('font-size', 11).attr('fill', '#8C8F94').text((t) => fmtT.format(t));
    const gid = 'phg' + Math.random().toString(36).slice(2, 7);
    const gr = svg.append('defs').append('linearGradient').attr('id', gid).attr('x1', 0).attr('x2', 0).attr('y1', 0).attr('y2', 1);
    gr.append('stop').attr('offset', 0).attr('stop-color', '#3DD68C').attr('stop-opacity', 0.28); gr.append('stop').attr('offset', 1).attr('stop-color', '#3DD68C').attr('stop-opacity', 0);
    svg.append('path').attr('d', d3.area().x((p) => x(p.t)).y0(h - padB).y1((p) => y(p.v))(pts)).attr('fill', `url(#${gid})`);
    svg.append('path').attr('d', d3.line().x((p) => x(p.t)).y((p) => y(p.dep))(pts.filter((p) => p.dep != null))).attr('fill', 'none').attr('stroke', '#8C8F94').attr('stroke-width', 1.5).attr('stroke-dasharray', '4 4');
    svg.append('path').attr('d', d3.line().x((p) => x(p.t)).y((p) => y(p.v))(pts)).attr('fill', 'none').attr('stroke', '#3DD68C').attr('stroke-width', 2.2).attr('stroke-linejoin', 'round');
    svg.append('g').selectAll('circle').data(pts).join('circle').attr('cx', (p) => x(p.t)).attr('cy', (p) => y(p.v)).attr('r', 3).attr('fill', '#3DD68C').attr('stroke', '#141518').attr('stroke-width', 1.5);
    const mark = svg.append('g'), tip = M.el('div', 'mn-tip'); tip.hidden = true; box.append(tip);
    const show = (p) => {
      mark.selectAll('*').remove();
      mark.append('line').attr('x1', x(p.t)).attr('x2', x(p.t)).attr('y1', 6).attr('y2', h - padB).attr('stroke', '#3DD68C').attr('stroke-opacity', 0.5);
      mark.append('circle').attr('cx', x(p.t)).attr('cy', y(p.v)).attr('r', 5.5).attr('fill', '#3DD68C').attr('stroke', '#141518').attr('stroke-width', 2);
      const g = p.v - (p.dep || 0), when = SRC && String(p.src).toLowerCase().includes(SRC) ? $t('pension.todayCover') : $d({ month: 'long', year: 'numeric', timeZone: 'UTC' }).format(p.t);
      const b = Object.assign(M.el('b'), { textContent: M.ils(p.v) });
      const sub = M.el('div', 'ph-sub', $t('pension.paidIn', { amount: M.ils(p.dep || 0), x: (g >= 0 ? $t('pension.profit') : $t('pension.loss')), amount2: M.ils(Math.abs(g)) }));
      tip.replaceChildren(document.createTextNode(when), b, sub);
      tip.hidden = false; tip.style.left = Math.min(Math.max(x(p.t), 90), w - 90) + 'px'; tip.style.transform = 'translateX(-50%)'; tip.style.top = Math.max(y(p.v) - 78, -10) + 'px';
    };
    svg.append('rect').attr('x', padL).attr('width', w - padL).attr('height', h).attr('fill', 'transparent').on('pointermove', (ev) => {
      const [mx] = d3.pointer(ev), t = x.invert(mx); show(pts.reduce((a, b) => (Math.abs(b.t - t) < Math.abs(a.t - t) ? b : a)));
    }).on('pointerleave', () => { tip.hidden = true; mark.selectAll('*').remove(); });
  });
  /* which funds are in the total, and whose history the chart shows */
  dash.draw('p_names', (e) => { const n = [...new Set((dash.data('pension_rows').data || []).map((r) => r.name))]; e.textContent = n.length && n.length < 4 ? new Intl.ListFormat(window.ArnakText.lang, { type: 'conjunction' }).format(n) : n.length ? $t('pension.nFunds', { n: n.length }) : ''; });
  dash.draw('ph_title', (e) => { e.textContent = (dash.data('pension_rows').data || []).some((r) => r.key === 'harel') ? $t('common.harelPensionOverTime') : $t('phone.pensionOverTime'); });
  dash.draw('p_cards', (box) => {
    const d = dash.data('pension_rows'); if (d.status === 'loading') return;
    box.replaceChildren();
    if (d.status === 'error') { M.failed(box, $t('pension.yourPension')); return; }
    if (d.status !== 'ok') return;
    for (const r of d.data) {
      const c = M.el('section', 'mn-card');
      c.dataset.k = ['harel', 'menora', 'study'].includes(r.key) ? r.key : String(r.account || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 30) || 'fund'; for (let n = 2, k = c.dataset.k; [...box.children].some((x) => x.dataset.k === c.dataset.k); n++) c.dataset.k = k + '-' + n;
      const name = r.name;
      const th = M.el('div', 'mn-th'); const nm = M.el('div'); nm.append(M.el('div', 'mn-t1', name), M.el('div', 'mn-t2', r.own ? M.typeName(r.type) : r.inactive ? $t('pension.inactiveNoContributions') : $t('pension.active')));
      nm.title = name; th.append(M.brand(r.account), nm);
      c.append(th, M.el('div', 'mn-px n', M.ils(r.value)));
      const row = (k, v) => { const x = M.el('div', 'row'); x.append(M.el('span', null, k), M.el('b', 'n', v)); return x; };
      c.append(row($t('common.feeOnBalance'), r.fee == null ? '—' : (r.fee * 100).toFixed(2).replace(/0$/, '') + '%'), row($t('common.yearlyReturn'), r.yearly == null ? '—' : (r.yearly * 100).toFixed(2) + '%'), row($t('common.updated'), r.updated ? M.dayHe(r.updated) : '—'));
      if (r.lower) c.append(M.el('div', 'mn-call', $t('pension.accordingToCoverTheFee')));
      box.append(c);
    }
  });
})();

;
/* ---------- holding details sheet ---------- */
(function () {
  const M = window.MN, el = M.el;
  const USD0 = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
  const USD2 = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const sg = (v, f) => (v > 0 ? '+' : v < 0 ? '−' : '') + f(Math.abs(v));
  const toD = (s) => { const m = String(s || '').match(/^(\d{4})-(\d{2})-(\d{2})/); return m ? new Date(Date.UTC(+m[1], +m[2] - 1, +m[3])) : null; };
  function heldFor(d0) {
    const t = new Date(); let y = t.getFullYear() - d0.getUTCFullYear(), m = t.getMonth() - d0.getUTCMonth(), d = t.getDate() - d0.getUTCDate();
    if (d < 0) { m -= 1; d += 30; } if (m < 0) { y -= 1; m += 12; }
    const Y = y === 0 ? '' : y === 1 ? $t('holding.1Year') : y === 2 ? $t('holding.2Years') : $t('holding.years', { x: y });
    const Mo = m === 0 ? '' : m === 1 ? $t('holding.1Month') : m === 2 ? $t('holding.2Months') : $t('holding.months', { x: m });
    const Dd = d === 0 ? '' : d === 1 ? $t('common.1d') : d === 2 ? $t('holding.2Days') : $t('holding.days', { x: d });
    const p = (y > 0 ? [Y, Mo] : [Mo, Dd]).filter(Boolean);
    return p.length ? p.join($t('common.and')) : $t('common.today');
  }
  const UP = '#3DD68C', DN = '#FF6B6B';
  function head(box, key, name, sub) {
    const h = el('div', 'hs-head'); const t = el('div'); const h3 = el('h3', null, name); h3.id = 'hs-title';
    t.append(h3, el('p', null, sub)); h.append(M.logo(key, name), t); box.append(h);
  }
  function stockChart(box, pts, key, fmtP) {
    const V = window.MN_VIEW; V.hsRange = V.hsRange || {};
    const RANGES = [['1w', $t('holding.1w')], ['1m', $t('common.1m')], ['3m', $t('common.3m')], ['1y', $t('common.1y')], ['all', $t('holding.all')]];
    const cur = V.hsRange[key] || '3m';
    const end = pts[pts.length - 1].t;
    const f0 = new Date(end);
    if (cur === '1w') f0.setUTCDate(f0.getUTCDate() - 7); else if (cur === '1m') f0.setUTCMonth(f0.getUTCMonth() - 1); else if (cur === '3m') f0.setUTCMonth(f0.getUTCMonth() - 3); else if (cur === '1y') f0.setUTCFullYear(f0.getUTCFullYear() - 1); else f0.setTime(0);
    let si = 0; for (let k = 0; k < pts.length; k++) if (pts[k].t <= f0) si = k;
    const P = pts.slice(si);
    const RL = { '1w': $t('holding.overThePastWeek'), '1m': $t('holding.overThePastMonth'), '3m': $t('holding.overThePast3Months'), '1y': $t('holding.overThePastYear'), all: $t('holding.overThePastTwoYears') };
    const base = P[0].v, last = P[P.length - 1], c = last.v >= base ? UP : DN;
    const hd = el('div'), hv = el('div', 'rh-v n'), hc = el('div', 'rh-c n'), hdd = el('div', 'rh-d');
    hd.append(hv, hc, hdd); box.append(hd);
    const setHead = (d) => {
      const ch = d.v - base, pc = base ? ch / base : 0;
      hv.textContent = fmtP(d.v);
      hc.textContent = (ch >= 0 ? '▲ ' : '▼ ') + fmtP(Math.abs(ch)) + ' (' + Math.abs(pc * 100).toFixed(1) + '%)';
      hc.style.color = ch >= 0 ? UP : DN;
      hdd.textContent = d === last ? (d.live ? $t('holding.priceNow') : '') + RL[cur] : M.dayHe(d.date);
    };
    setHead(last);
    const w = Math.max(260, box.clientWidth || 500), h = window.innerWidth >= 960 ? 250 : 170, padY = 10;
    const lo = d3.min(P, (d) => d.v), hi = d3.max(P, (d) => d.v), span = hi - lo || hi * 0.05;
    const yS = d3.scaleLinear().domain([lo - span * 0.08, hi + span * 0.08]).range([h - padY, padY]);
    const xS = d3.scaleLinear().domain([0, P.length - 1]).range([4, w - 4]);
    const wrap = el('div', 'rh-plot'); box.append(wrap);
    const svg = d3.select(wrap).append('svg').attr('viewBox', `0 0 ${w} ${h}`).attr('height', h).attr('role', 'img').attr('aria-label', $t('holding.priceTo', { x: RL[cur], amount: fmtP(base), amount2: fmtP(last.v) })).style('touch-action', 'pan-y');
    svg.append('line').attr('x1', 0).attr('x2', w).attr('y1', yS(base)).attr('y2', yS(base)).attr('stroke', '#8C8F94').attr('stroke-opacity', .5).attr('stroke-dasharray', '1 4').attr('stroke-linecap', 'round');
    const area = d3.area().x((d, i) => xS(i)).y0(h).y1((d) => yS(d.v));
    const gid = 'hsg-' + key; const defs = svg.append('defs'); const g = defs.append('linearGradient').attr('id', gid).attr('x1', 0).attr('x2', 0).attr('y1', 0).attr('y2', 1);
    g.append('stop').attr('offset', '0%').attr('stop-color', c).attr('stop-opacity', .22); g.append('stop').attr('offset', '100%').attr('stop-color', c).attr('stop-opacity', 0);
    svg.append('path').datum(P).attr('fill', `url(#${gid})`).attr('d', area);
    svg.append('path').datum(P).attr('fill', 'none').attr('stroke', c).attr('stroke-width', 2).attr('stroke-linejoin', 'round').attr('stroke-linecap', 'round').attr('d', d3.line().x((d, i) => xS(i)).y((d) => yS(d.v)));
    const cursor = svg.append('line').attr('y1', 0).attr('y2', h).attr('stroke', '#8C8F94').attr('stroke-opacity', .6).attr('opacity', 0);
    const dot = svg.append('circle').attr('r', 4.5).attr('fill', c).attr('stroke', '#1A1B1E').attr('stroke-width', 2).attr('cx', xS(P.length - 1)).attr('cy', yS(last.v));
    const move = (e) => { const r = svg.node().getBoundingClientRect(); const mx = ((e.clientX - r.left) / r.width) * w; const i = Math.max(0, Math.min(P.length - 1, Math.round(xS.invert(mx)))); const d = P[i]; cursor.attr('x1', xS(i)).attr('x2', xS(i)).attr('opacity', 1); dot.attr('cx', xS(i)).attr('cy', yS(d.v)); setHead(d); };
    const leave = () => { cursor.attr('opacity', 0); dot.attr('cx', xS(P.length - 1)).attr('cy', yS(last.v)); setHead(last); };
    svg.on('pointermove', move).on('pointerdown', move).on('pointerleave', leave).on('pointercancel', leave);
    const bar = el('div', 'rh-ranges'); bar.setAttribute('role', 'group'); bar.setAttribute('aria-label', $t('holding.timeRange'));
    for (const [k, t] of RANGES) { const b = el('button', null, t); b.type = 'button'; b.setAttribute('aria-pressed', String(k === cur)); b.style.setProperty('--rh', c); b.addEventListener('click', () => { V.hsRange[key] = k; dash.draw('hsheet'); }); bar.append(b); }
    box.append(bar);
  }
  /* year-over-year: each calendar year's price return since its first trading day, one line per year (same look as the portfolio's "שנים" view) */
  function seasonal(sec, pts) {
    const doy = (t) => (t - Date.UTC(t.getUTCFullYear(), 0, 1)) / 864e5;
    const COLY = ['#5B8CFF', '#3DD68C', '#F5B454', '#E5577F', '#B57BFF', '#4FC3D9'];
    const ys = [...new Set(pts.map((p) => p.t.getUTCFullYear()))].sort();
    const yMax = ys[ys.length - 1];
    const series = ys.map((Y) => { const ps = pts.filter((p) => p.t.getUTCFullYear() === Y); if (ps.length < 3) return null; const b0 = ps[0].v; return { Y, c: COLY[(yMax - Y) % COLY.length], pts: ps.map((p) => ({ x: doy(p.t), v: p.v / b0 - 1 })) }; }).filter(Boolean);
    if (!series.length) return false;
    const V = window.MN_VIEW;
    const hdr = el('div', 'hs-sea-h'); hdr.append(el('h4', null, $t('holding.compareYears')));
    const avgB = el('button', 'sea-avg' + (V.seaAvg ? ' on' : '')); avgB.type = 'button'; avgB.setAttribute('aria-pressed', String(!!V.seaAvg));
    avgB.innerHTML = '<svg width="18" height="10" viewBox="0 0 18 10" aria-hidden="true"><path d="M1 8 L5 4 L9 6 L13 2 L17 4" fill="none" stroke="currentColor" stroke-width="1.6" stroke-dasharray="2 2" stroke-linecap="round"/></svg>';
    avgB.append(el('span', null, $t('common.average')));
    if (series.length > 1) hdr.append(avgB);
    const cv = el('div', 'hs-sea'); sec.append(hdr, cv);
    const fmtP = (v) => '⁦' + (v < 0 ? '−' : '') + Math.abs(v * 100).toFixed(2) + '%⁩';
    const paint = () => {
      cv.replaceChildren();
      let avg = null;
      if (V.seaAvg && series.length > 1) {
        const at = (s2, x) => { const p = s2.pts; if (x < p[0].x || x > p[p.length - 1].x) return null; let i = p.findIndex((q) => q.x >= x); if (i <= 0) return p[0].v; const A = p[i - 1], B = p[i]; return A.v + (B.v - A.v) * ((x - A.x) / (B.x - A.x || 1)); };
        avg = { Y: $t('common.average'), c: '#E8E9EB', avg: true, pts: [] };
        for (let x = 0; x <= 365; x += 2) { const vs = series.map((s2) => at(s2, x)).filter((v) => v != null); if (vs.length > 1) avg.pts.push({ x, v: vs.reduce((a, v) => a + v, 0) / vs.length }); }
        if (avg.pts.length < 2) avg = null;
      }
      const w = Math.max(260, cv.clientWidth || 460), h = cv.clientHeight || 250, padB = 44, padL = 44;
      const xS = d3.scaleLinear([0, 365], [padL, w - 6]);
      const ext = d3.extent([...series, ...(avg ? [avg] : [])].flatMap((s2) => s2.pts.map((p) => p.v)));
      const yS = d3.scaleLinear([Math.min(ext[0], 0) * 1.1, Math.max(ext[1], 0) * 1.1], [h - padB - 8, 10]).nice();
      const svg = d3.select(cv).append('svg').attr('width', w).attr('height', h).attr('viewBox', `0 0 ${w} ${h}`).attr('role', 'img').attr('aria-label', $t('holding.theStocksReturnInEach'));
      const yt = yS.ticks(4);
      svg.append('g').selectAll('line').data(yt).join('line').attr('x1', padL).attr('x2', w).attr('y1', yS).attr('y2', yS).attr('stroke', (v) => (v === 0 ? '#4A4C52' : '#26272B'));
      svg.append('g').selectAll('text').data(yt).join('text').attr('x', padL - 6).attr('y', (v) => yS(v) + 4).attr('text-anchor', 'end').attr('font-size', 11).attr('fill', '#8C8F94').text((v) => Math.round(v * 100) + '%');
      const mon = [0, 3, 6, 9].map((m) => ({ m, x: doy(new Date(Date.UTC(2001, m, 1))) }));
      svg.append('g').selectAll('text').data(mon).join('text').attr('x', (o) => xS(o.x)).attr('y', h - padB + 16).attr('text-anchor', 'middle').attr('font-size', 11).attr('fill', '#8C8F94').text((o) => $d({ month: 'short', timeZone: 'UTC' }).format(new Date(Date.UTC(2001, o.m, 1))));
      const L = d3.line().x((p) => xS(p.x)).y((p) => yS(p.v));
      series.forEach((s2) => { const cur = s2.Y === yMax; svg.append('path').attr('d', L(s2.pts)).attr('fill', 'none').attr('stroke', s2.c).attr('stroke-width', cur ? 2.2 : 1.3).attr('stroke-opacity', cur ? 1 : 0.85).attr('stroke-linejoin', 'round');
        if (cur) { const e2 = s2.pts[s2.pts.length - 1]; svg.append('circle').attr('cx', xS(e2.x)).attr('cy', yS(e2.v)).attr('r', 4).attr('fill', s2.c).attr('stroke', '#17181B').attr('stroke-width', 2); } });
      if (avg) svg.append('path').attr('d', L(avg.pts)).attr('fill', 'none').attr('stroke', avg.c).attr('stroke-width', 2).attr('stroke-dasharray', '1.5 4').attr('stroke-linecap', 'round');
      const rows = [...series].reverse(); if (avg) rows.push(avg);
      const tipB = el('div', 'sea-tip'); tipB.hidden = true; const dateB = el('div', 'sea-date'); dateB.hidden = true; const lg = el('div', 'sea-lg');
      for (const s2 of rows) { const it = el('span', 'it' + (s2.avg ? ' av' : '')); const dot = el('i'); dot.style.background = s2.c; it.append(dot, el('span', s2.avg ? null : 'n', String(s2.Y))); lg.append(it); }
      cv.append(tipB, dateB, lg);
      const mark = svg.append('g');
      const read = (xd) => {
        mark.selectAll('*').remove();
        if (xd == null) { tipB.hidden = true; dateB.hidden = true; return; }
        const X = xS(xd); mark.append('line').attr('x1', X).attr('x2', X).attr('y1', 8).attr('y2', h - padB).attr('stroke', '#5E6168').attr('stroke-dasharray', '3 3');
        tipB.replaceChildren();
        for (const s2 of rows) { const p = s2.pts.reduce((a2, b2) => (Math.abs(b2.x - xd) < Math.abs(a2.x - xd) ? b2 : a2)); const ok = Math.abs(p.x - xd) <= 6;
          const row = el('div', 'r' + (s2.avg ? ' av' : '')); const dot = el('i'); dot.style.background = s2.c; row.append(dot, el('span', 'y' + (s2.avg ? '' : ' n'), String(s2.Y)), el('b', 'n', ok ? fmtP(p.v) : '—')); tipB.append(row);
          if (ok) mark.append('circle').attr('cx', xS(p.x)).attr('cy', yS(p.v)).attr('r', s2.avg ? 3.5 : 4).attr('fill', s2.c).attr('stroke', '#17181B').attr('stroke-width', 2); }
        tipB.hidden = false; dateB.hidden = false;
        dateB.textContent = $d({ day: 'numeric', month: 'short', timeZone: 'UTC' }).format(new Date(Date.UTC(2001, 0, 1) + xd * 864e5));
        const tw = tipB.offsetWidth || 130; let Lx = X + 12; if (Lx + tw > w - 4) Lx = X - 12 - tw;
        tipB.style.left = Lx + 'px'; tipB.style.top = '6px'; dateB.style.left = Math.min(Math.max(X, 30), w - 30) + 'px'; dateB.style.top = (h - padB + 2) + 'px';
      };
      svg.append('rect').attr('x', padL).attr('width', w - padL).attr('height', h).attr('fill', 'transparent').style('touch-action', 'pan-y')
        .on('pointermove', (ev) => read(Math.max(0, Math.min(365, xS.invert(d3.pointer(ev)[0]))))).on('pointerdown', (ev) => read(Math.max(0, Math.min(365, xS.invert(d3.pointer(ev)[0]))))).on('pointerleave', (ev) => { if (ev.pointerType === 'mouse') read(null); });
    };
    avgB.addEventListener('click', () => { V.seaAvg = !V.seaAvg; avgB.classList.toggle('on', V.seaAvg); avgB.setAttribute('aria-pressed', String(V.seaAvg)); paint(); });
    requestAnimationFrame(paint);
    return true;
  }
  function stats() { const st = el('div', 'rh-stats'); st.add = (k, v, cls, sub) => { const d = el('div', 'rh-stat'); d.append(el('span', 'k', k), el('span', 'v n' + (cls ? ' ' + cls : ''), v)); if (sub) d.append(el('span', 'h', sub)); st.append(d); }; return st; }
  const gc = (x) => (x == null ? '' : x >= 0 ? 'up' : 'dn');

  /* a watchlist symbol (opened from the watchlist): same window as the holdings, with the market data from the Watchlist tab */
  function wlSheet(box, label) {
    const W = window.mnWatch; const r = W && W.find(label);
    if (!r) { box.append(el('div', 'mn-empty', $t('holding.noDetailsFound'))); return; }
    const wrap = el('div', 'hs hs-wl'); box.append(wrap);
    const h = el('div', 'hs-head'); const t = el('div'); const h3 = el('h3', null, r.label); h3.id = 'hs-title';
    t.append(h3, el('p', null, [r.name, r.sym.includes(':') ? r.sym.split(':')[0] : ''].filter(Boolean).join(' · ')));
    const gl = el('a', 'hs-gf', 'Google Finance'); gl.href = W.gfUrl(r); gl.target = '_blank'; gl.rel = 'noopener noreferrer';
    h.append(W.logo(r.label, 'big'), t, gl); wrap.append(h);
    const d = W.dec(r), pre = r.cur === 'USD' ? '$' : '';
    const fmtP = (v) => pre + v.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
    const C1 = el('div', 'hs-cols'), A1 = el('div'), B1 = el('div'); C1.append(A1, B1); wrap.append(C1);
    const C2 = el('div', 'hs-cols even'), A2 = el('div'), B2 = el('div'); C2.append(A2, B2);
    const long = W.long(r);
    const src = long && long.length > 10 ? long : r.hist.map((v, i) => ({ date: r.dates[i] || '', v })).filter((p) => p.date);
    const pts = src.map((p) => ({ date: p.date, t: new Date(p.date + 'T00:00:00Z'), v: p.v }));
    if (pts.length && r.price != null) {
      const tKey = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(new Date());
      const L = pts[pts.length - 1];
      if (L.date < tKey && r.price !== L.v) pts.push({ date: tKey, t: new Date(tKey + 'T00:00:00Z'), v: r.price, live: true }); else if (L.date === tKey) { L.v = r.price; L.live = true; }
    }
    const chartBox = el('div'); A1.append(chartBox);
    if (pts.length > 1) stockChart(chartBox, pts, 'wl-' + r.label, fmtP); else chartBox.append(el('div', 'mn-empty', $t('holding.noPriceHistory')));
    if (!long) A1.append(el('p', 'hs-note', $t('holding.loadingTwoYearsOfHistory')));
    const sec = el('div', 'hs-sec'); sec.append(el('h4', null, $t('holding.keyFigures'))); const st = stats();
    if (r.ch != null) st.add($t('common.today'), sg(r.ch, fmtP), gc(r.ch), (r.pct >= 0 ? '+' : '−') + Math.abs(r.pct || 0).toFixed(2) + '%');
    if (r.open) st.add($t('holding.open'), fmtP(r.open));
    if (r.dlo != null && r.dhi) st.add($t('holding.dayRange'), fmtP(r.dlo) + ' – ' + fmtP(r.dhi));
    if (r.lo != null && r.hi) st.add($t('holding.52WeekRange'), fmtP(r.lo) + ' – ' + fmtP(r.hi));
    if (r.cap) st.add($t('holding.marketCap'), pre + W.big(r.cap));
    if (r.pe) st.add($t('holding.pERatio'), r.pe.toFixed(2));
    if (r.eps) st.add($t('holding.earningsPerShareEps'), fmtP(r.eps));
    if (r.beta) st.add($t('holding.beta'), r.beta.toFixed(2), '', $t('holding.volatilityVsTheMarket'));
    if (r.sma) st.add($t('holding.150DayAverage'), fmtP(r.sma), r.dist >= 0 ? 'up' : 'dn', (r.dist >= 0 ? '+' : '−') + Math.abs(r.dist).toFixed(1) + '% ' + (r.dist >= 0 ? $t('holding.aboveIt') : $t('holding.belowIt')));
    if (r.atr) st.add($t('holding.averageDailyMoveAtr'), fmtP(r.atr), '', r.price ? $t('holding.pctADay', { num: (r.atr / r.price * 100).toFixed(1) }) : '');
    if (r.sma && r.atr) { const k = W.cfg().atr, stop = r.sma - k * r.atr; st.add($t('holding.byYourRule'), $t('holding.entry', { amount: fmtP(r.sma) }), '', $t('holding.stopPctAtr', { amount: fmtP(stop), num: ((stop / r.sma - 1) * 100).toFixed(1), x: k })); }
    if (r.tt) st.add($t('common.lastUpdated'), '⁦' + r.tt + '⁩');
    sec.append(st); B1.append(sec, W.moveUI(r));
    if (long && pts.length > 40) { const s2 = el('div', 'hs-sec'); if (seasonal(s2, pts)) { A2.append(s2); wrap.append(C2); } }
  }
  /* daily closes of a symbol: the Price history tab where it has them (longer), else Market data */
  function closes(symbol, ph) {
    const a = ph.filter((r) => r.ticker === symbol); if (a.length > 1) return a.map((r) => ({ date: r.date, close: r.close }));
    const d = dash.data('market'); return (d.status === 'ok' ? d.data : []).filter((r) => r[symbol] > 0).map((r) => ({ date: r.date, close: r[symbol] }));
  }
  /* one page for any security, open or sold */
  function holdingSheet(box, wrap, H, X) {
    const W = window.mnWatch, c = H.currency, ils = c === 'ILS', d = ils ? 3 : 2, unit = ils ? $t('holding.units') : $t('holding.shares'), fmtP = (v) => M.curTxt(v, c, d), big = (v) => M.curTxt(v, c, 0);
    const CN = { USD: $t('holding.inUsd'), EUR: $t('holding.inEur'), GBP: $t('holding.inGbp') }[c] || $t('common.in', { x: c }), num = (v) => v.toLocaleString('en-US', { maximumFractionDigits: 4 });
    const tr = (dash.data('trades_all').data || []).filter((t) => t.key ? t.key === H.key : t.symbol === H.symbol);
    const pos = el('div', 'hs-sec'); pos.append(el('h4', null, H.open ? $t('holding.yourPosition') : $t('holding.positionClosed'))); const st = stats(); pos.append(st);
    if (H.open) {
      st.add($t('common.value'), M.ils(H.value), '', X.total && H.value != null ? $t('holding.pctOfAllInvestments', { x: Math.round((H.value / X.total) * 100) }) : '');
      st.add(unit, H.units != null ? num(H.units) : '—');
      if (H.priceAt && H.price != null) st.add($t('common.lastPrice'), fmtP(H.price), '', $t('holding.from', { date: M.dayHe(H.priceAt) }));
      st.add($t('holding.averageCost'), H.avg ? fmtP(H.avg) : '—', '', H.avg && H.price ? $t('holding.priceIsPct', { num: Math.abs((H.price / H.avg - 1) * 100).toFixed(1), x: (H.price >= H.avg ? $t('holding.aboveIt2') : $t('holding.belowIt2')) }) : '');
      if (H.day != null && H.value != null) { const dv = H.value - H.value / (1 + H.day); st.add($t('common.today'), sg(dv, (x) => M.ils(x)), gc(dv), M.P1(H.day)); }
      if (!ils && H.native && H.units != null && H.price != null) { const g = H.units * H.price - H.native; st.add($t('holding.profit', { x: CN }), sg(g, big), gc(g), M.P1(g / H.native)); }
      if (H.pl != null) st.add(window.ArnakText.home ? $t('holding.profitInShekels') : $t('common.profit'), sg(H.pl, (x) => M.ils(x)), gc(H.pl), M.P1(H.pl_pct));
      if (ils && H.pl != null && X.fx.USD) st.add($t('holding.inUsd2'), sg(H.pl / X.fx.USD, (x) => USD0.format(x)), gc(H.pl), $t('holding.atTodaysRate'));
      if (!ils && X.fx[c] && H.native && H.cost) { const f = H.cost / H.native; st.add(c === 'USD' ? $t('holding.dollarRate') : $t('holding.rate', { x: c }), f.toFixed(2) + ' → ' + X.fx[c].toFixed(2), '', $t('holding.effectOnProfit', { pct: M.P1(X.fx[c] / f - 1) })); }
      if (H.stop) st.add($t('holding.stopLoss'), fmtP(H.stop), H.price != null && H.price <= H.stop ? 'dn' : '', H.price ? (H.price > H.stop ? $t('holding.pctBelowThePrice', { num: ((1 - H.stop / H.price) * 100).toFixed(1) }) : $t('holding.thePriceIsBelowThe')) + (H.units && H.native ? (H.units * H.stop >= H.native ? $t('holding.profitIfTriggered') : $t('holding.lossIfTriggered')) + big(Math.abs(H.native - H.units * H.stop)) : '') : '');
      if (H.realizedIls && tr.some((t) => t.kind === 'sell')) st.add($t('holding.alreadyRealized'), sg(H.realizedIls, (x) => M.ils(x)), gc(H.realizedIls), $t('holding.fromSalesBeforeTax'));
      if (H.first) { const d0 = toD(H.first), t0 = tr[0]; st.add($t('holding.heldFor'), d0 ? heldFor(d0) : '—', '', (t0 && /transfer/.test(t0.kind) ? $t('holding.inTheAccountSince') : $t('holding.since')) + M.dayHe(H.first)); }
    } else {
      st.add($t('holding.finalProfit'), H.net == null ? '—' : sg(H.net, (x) => M.ils(x)), gc(H.net), H.net_pct == null ? '' : $t('holding.beforeTax', { pct: M.P1(H.net_pct) }));
      if (!ils) st.add($t('holding.profit', { x: CN }), sg(H.realized, big), gc(H.realized), H.native ? M.P1(H.realized / H.native) : '');
      st.add($t('holding.averageBuy'), fmtP(H.buyAvg)); st.add($t('holding.averageSell'), fmtP(H.sellAvg), '', H.buyAvg && H.sellAvg ? M.P1(H.sellAvg / H.buyAvg - 1) : '');
      st.add($t('holding.bought', { x: unit }), num(H.traded)); st.add($t('holding.closed'), M.dayHe(H.last), '', $t('holding.opened', { date: M.dayHe(H.first) }));
    }
    if (H.dividends) st.add($t('common.dividends'), M.curTxt(H.dividends, ils ? 'ILS' : 'USD'), 'up', $t('holding.afterTax'));
    if (H.fees) st.add($t('common.fees'), M.curTxt(Math.abs(H.fees), ils ? 'ILS' : 'USD'));
    let hist = null;
    if (tr.length) {
      hist = el('div', 'hs-sec'); hist.append(el('h4', null, $t('holding.buysAndSells')));
      for (const r of tr.slice().reverse()) {
        const row = el('div', 'hs-lot'), dt = toD(r.date), dd = el('div', 'd'); dd.append(el('b', null, dt ? String(dt.getUTCDate()) : '?'), el('small', null, dt ? $d({ month: 'short', year: '2-digit', timeZone: 'UTC' }).format(dt) : ''));
        const buy = r.kind === 'buy', sell = r.kind === 'sell', t = el('div', 't'); t.append(num(r.units) + ' ' + unit.toLowerCase());
        t.append(el('span', 'hs-tag ' + (buy ? 'buy' : sell ? 'sell' : 'in'), buy ? $t('common.buy') : sell ? $t('common.sell') : r.kind === 'rights' ? $t('common.bonus') : r.kind === 'expired' ? $t('common.expired') : /transfer/.test(r.kind) ? $t('common.transfer') : $t('common.change')));
        t.append(el('small', null, $t('holding.at', { amount: (r.price != null ? M.curTxt(r.price, r.currency, d) : '—'), x: (dt ? $t('holding.ago', { x: heldFor(dt) }) : ''), x2: (/transfer/.test(r.kind) ? $t('holding.movedFromAnotherAccount') : '') })));
        const a = el('div', 'a n'); a.append(r.total == null ? '—' : M.curTxt(r.total, r.currency, 0));
        if (!sell && r.price && H.open && H.price != null) { const ch = H.price / r.price - 1; a.append(el('small', gc(ch), $t('holding.since2', { pct: M.P1(ch) }))); } else if (sell) a.append(el('small', null, $t('holding.youReceived')));
        row.append(dd, t, a); hist.append(row);
      }
    }
    /* on the watchlist and without a price history of its own: the watchlist page (52 weeks, 150-day average, ATR…) plus the position */
    const own = X.ph.filter((r) => r.ticker === (H.proxy || H.symbol)).length > 1, wr = !own && !H.proxy && H.hist !== false && W && W.find(H.symbol);
    window.MN_VIEW.sheetSym = null;
    if (wr) {
      wrap.remove(); window.MN_VIEW.sheetSym = wr.sym; wlSheet(box, H.symbol);
      const page = box.querySelector('.hs-wl') || box, mine = el('div', 'hs-cols even'), mA = el('div'), mB = el('div'); mine.append(mA, mB); mA.append(pos); if (hist) mB.append(hist);
      const he = page.querySelector('.hs-head'); if (he) he.after(mine); else page.prepend(mine); return;
    }
    const hd = el('div', 'hs-head'), ht = el('div'), h3 = el('h3', null, H.name); h3.id = 'hs-title';
    ht.append(h3, el('p', null, [H.company && H.company !== H.name ? H.company : '', H.type, H.proxy ? $t('holding.chartBasedOn', { x: H.proxy }) : (H.google || '').includes(':') ? H.google.split(':')[0] : ''].filter(Boolean).join(' · '))); hd.append(M.hlogo(H), ht); wrap.append(hd);
    const C1 = el('div', 'hs-cols'), A1 = el('div'), B1 = el('div'), C2 = el('div', 'hs-cols even'), A2 = el('div'), B2 = el('div'); C1.append(A1, B1); C2.append(A2, B2); wrap.append(C1, C2);
    const chartBox = el('div'); A1.append(chartBox); B1.append(pos); if (hist) A2.append(hist);
    let raw = H.hist === false ? [] : closes(H.proxy || H.symbol, X.ph), wait = X.loading, k = 1;
    if (H.proxy) { if (H.price != null && raw.length) k = H.price / raw[raw.length - 1].close; else raw = []; }
    if (raw.length < 30 && !H.proxy && H.hist !== false && H.google && W && W.long) {                       // a symbol the sheet doesn't follow yet: ask Google Finance for two years
      const pseudo = { sym: H.google, label: H.symbol }; window.MN_VIEW.sheetSym = H.google; const l = W.long(pseudo); if (l && l.length > raw.length) raw = l.map((p) => ({ date: p.date, close: p.v })); else if (!l && W.loading(pseudo)) wait = true;
    }
    if (raw.length < 2) { const s = dash.data('st_positions'), q = (s.status === 'ok' ? s.data : []).filter((r) => (H.code && r.code ? r.code === H.code : r.symbol === H.symbol) && r.price > 0).map((r) => ({ date: r.date, close: r.price })); if (q.length > 1) { raw = q; k = 1; } }
    if (raw.length > 1 && (H.price != null || !H.open)) {
      const pts = raw.map((r) => ({ date: r.date, t: new Date(r.date + 'T00:00:00Z'), v: r.close * k }));
      if (H.open && !H.priceAt) { const now = $today(), L = pts[pts.length - 1]; if (L.date !== now) pts.push({ date: now, t: new Date(now + 'T00:00:00Z'), v: H.price, live: true }); else { L.v = H.price; L.live = true; } }
      stockChart(chartBox, pts, H.key, fmtP); const sec = el('div', 'hs-sec'); if (seasonal(sec, pts)) B2.append(sec);
    } else chartBox.append(el('div', 'mn-empty', wait ? $t('holding.loadingTheChart') : $t('holding.noPriceHistory')));
  }
  dash.draw('hsheet', (box) => {
    const key = window.MN_VIEW && window.MN_VIEW.sheet;
    box.replaceChildren();
    if (!key) return;
    if (String(key).startsWith('wl:')) { wlSheet(box, key.slice(3)); return; }
    const hd = dash.data('holdings'), ph = dash.data('price_history'), inv = dash.data('investments');
    if (hd.status !== 'ok') { box.append(el('div', 'mn-empty', hd.status === 'loading' ? $t('holding.loadingTheDetails') : $t('holding.couldntLoadTheDetails'))); return; }
    const PF = (dash.data('portfolio').data || [])[0] || { open: [], closed: [] };
    const H = [...PF.open, ...PF.closed].find((x) => x.key === key && x.symbol) || hd.data.find((x) => x.key === key); if (!H) { box.append(el('div', 'mn-empty', $t('holding.noDetailsFound'))); return; }
    const wrap = el('div', 'hs'); box.append(wrap);
    const total = hd.data.reduce((s2, x) => s2 + (x.value || 0), 0);

    if (H.symbol) { holdingSheet(box, wrap, H, { total, fx: PF.rates || {}, ph: ph.status === 'ok' ? ph.data.map((r) => (r.ticker ? r : { ...r, ticker: window.mnTicker(r, dash.data('live_prices').data || []) })) : [], loading: ph.status === 'loading' }); return; }
    // pension / savings / cash / bank
    const acct = inv.status === 'ok' ? window.ArnakAccounts.describe(inv.data, window.ARNAK_ME).find((r) => (key === 'cash' ? r.kind === 'main' && /cash/i.test(r.account) : r.kind !== 'main' && r.key === key)) : null;
    head(wrap, key, H.name, H.type + (H.sub ? ' · ' + H.sub : ''));
    const PC = el('div', 'hs-cols even'), PA = el('div'), PB = el('div'); PC.append(PA, PB); wrap.append(PC);
    const top = el('div'); top.append(el('div', 'rh-d', $t('common.value')), el('div', 'hs-big n', M.ils(H.value, key === 'cash'))); PA.append(top);
    const st = stats();
    st.add($t('holding.ofAllInvestments'), total ? (H.value / total * 100 < 0.1 ? $t('common.under01Pct') : (H.value / total * 100).toFixed(1) + '%') : '—');
    if (H.yearly != null) st.add($t('common.yearlyReturn'), M.P1(H.yearly), gc(H.yearly));
    const fee = acct && /Fee ([\d.]+)%/.exec(acct.note || ''); if (fee) st.add($t('common.fee'), fee[1] + '%', '', $t('holding.ofTheBalancePerYear'));
    if (H.cost != null) st.add($t('common.cost'), M.ils(H.cost, true)); if (H.pl != null) st.add($t('common.profit'), sg(H.pl, (x) => M.ils(x, true)), gc(H.pl), M.P1(H.pl_pct));
    if (acct && acct.updated) st.add($t('common.updated'), M.dayHe(acct.updated), '', key === 'cash' ? $t('holding.todaysPrices') : $t('common.fromCover'));
    if (key === 'bank') st.add($t('common.bank'), M.bankName().replace(/^בנק\s+/, ''));
    PA.append(st);
    if (key === 'harel' && fee && Number(fee[1]) >= 0.5) { const c = el('div', 'hs-call'); const fn = (window.ARNAK_ME || {}).harelFeeNote; if (fn) c.append(el('b', null, $t('holding.fees')), document.createTextNode(fn)); else c.append(el('b', null, $t('holding.worthCheckingTheFee')), document.createTextNode($t('holding.youPayPctOfThe', { x: fee[1] }))); PB.append(c); }
    if (key === 'bank') PB.append(el('p', 'hs-note', $t('holding.theBalanceComesFromThe')));
  });
})();

;
/* ---------- period pickers: summary month, year page period ---------- */
(function () {
  const M = window.MNH;
  dash.draw('sum_month', (sel) => {
    const d = dash.data('buy_months'), cur = M.thisMonth();
    const months = new Set([cur, ...(d.status === 'ok' ? d.data.map((r) => r.month) : [])]);
    sel.replaceChildren(...[...months].filter((m) => m <= cur).sort().reverse().map((m) => new Option(M.monthName(m), m === cur ? '' : m)));
    sel.value = M.selMonth() === cur ? '' : M.selMonth();
    sel.onchange = () => dash.setParams({ month: sel.value || null });
  });
  dash.draw('year_pick', (sel) => {
    const d = dash.data('buy_months'), cur = M.thisMonth().slice(0, 4);
    const years = new Set([cur, ...(d.status === 'ok' ? d.data.map((r) => r.month.slice(0, 4)) : [])]);
    sel.replaceChildren(new Option($t('common.last12Months'), ''), ...[...years].filter((y) => y <= cur).sort().reverse().map((y) => new Option(y, y)));
    sel.value = M.yearPick();
    sel.onchange = () => { if (window.MN_VIEW) window.MN_VIEW.cat = null; dash.setParams({ year: sel.value || null }); };
  });
  dash.draw('y_total_k', (e) => { const y = M.yearPick(); e.textContent = y ? $t('common.spendingIn', { x: y }) : $t('common.spendingOver12Months'); });
})();

;
/* ---------- notifications: the bell's window on a computer, the sheet under "עוד" on the phone ----------
   What an alert is gets decided only in dash.calc('alerts') (index.html). Three separate things here:
   - read: seen. It only takes the alert out of the counter; the alert stays in the list and a late payment keeps a dot on the bell;
   - hidden: the owner pressed ×. Kept under 'dismissed', as always. A payment hidden before its date comes back once when it is late: hiding it then also keeps
     its late day (key~late~date). A payment that was already late when this started (LATE_FROM) stays hidden as the owner left it;
   - resolved: nobody presses anything. The source changed (paid, date passed, Flag OK), so the alert is no longer worked out.
   "Read" belongs to what the alert said: a payment that becomes late, or whose amount changes, is new again. */
(function () {
  'use strict';
  const M = window.MN, el = M.el, ST = window.ArnakState, $ = (id) => document.getElementById(id), SEEN = 'alertsRead', subs = [];
  const hash = (s) => { let h = 5381; for (let i = 0; i < s.length; i++) h = ((h * 33) ^ s.charCodeAt(i)) >>> 0; return h.toString(36); };
  const sig = (a) => a.key + '~' + hash([a.kind, a.title, a.date, a.amount].join('|'));
  const data = () => { const d = dash.data('alerts'); return d.status === 'ok' ? d.data : []; };
  const set = (k) => new Set(ST.get(k, []) || []);
  const LATE_FROM = '2026-12-22';
  /* what the owner hides is this payment, purchase or renewal, not the row it stands in today and not every later renewal: its name, date and amount.
     Several that are equal are told apart by their place among them ("2 of 3"). With one fewer, nobody can say which one went: they show again, rather than hide one that wasn't hidden */
  const own = (a) => hash((/^m/.test(a.key) ? a.sub : a.title) + '|' + a.amount) + '@' + a.date;          // what is saved of a payment or a purchase holds no name and no amount
  const base = (a) => (/^u\d+$/.test(a.key) ? 'u:' + own(a) : /^[xm]\d+$/.test(a.key) ? a.key[0] + ':' + own(a) : /^s/.test(a.key) ? a.key + '@' + a.date : a.key);
  const named = (l) => { const by = {}; for (const a of l) (by[base(a)] ??= []).push(a); return new Map(l.map((a) => { const k = base(a), i = by[k].indexOf(a) + 1, out = []; for (let n = by[k].length; n >= Math.max(i, 2); n--) out.push(k + '#' + i + '/' + n); if (i === 1) out.push(k); return [a, out]; })); };
  const lateOf = (k, a) => k + '~late~' + a.date, gone = (g, a, k) => k.some((x) => g.has(x) && (a.kind !== 'due' || !/^u\d+$/.test(a.key) || a.date < LATE_FROM || g.has(lateOf(x, a))));
  /* hidden under a row number, as until 2026.12.8: given its name once, and DONE says so. The old keys stay, for an owner who goes back, but count no more: another payment may stand in that row by then */
  const DONE = '~named', old = (g) => [...g].some((k) => /^u\d+$|^x\d+$/.test(k) || (/^s/.test(k) && !/@\d{4}-\d\d-\d\d$/.test(k)));
  /* only with the payments read: a tab that couldn't be found says nothing about them, an empty one does */
  const paid = () => { const d = dash.data('upcoming'); return d.status === 'ok' && !d.absent; }, able = (g) => dash.data('alerts').status === 'ok' && (paid() || ![...g].some((k) => /^u\d+$/.test(k)));
  const hiddenNow = () => { const g = set('dismissed'); if (!g.has(DONE)) for (const [a, k] of named(data())) { if (g.has(a.key)) g.add(k[0]); if (g.has(a.key + '~late~' + a.date)) g.add(lateOf(k[0], a)); } return g; };
  const keep = (g) => { if (old(g) && able(g)) g.add(DONE); ST.set('dismissed', [...g]); };
  /* a hidden payment without a date is forgotten once it is gone, so that the next one of that name shows */
  const settleOld = () => { if (ST.ready) ST.ready.then(() => { const g = hiddenNow(), n = g.size, on = new Set([...named(data()).values()].flat()); if (!able(g)) return; if (paid()) for (const k of [...g]) if (k.startsWith('u:') && !/^u:\w+@\d{4}-\d\d-\d\d/.test(k) && !on.has(k.split('~late~')[0])) g.delete(k); if (g.size < n || (old(g) && !g.has(DONE))) keep(g); }); };
  const list = () => { const g = hiddenNow(), l = data(), k = named(l); return l.filter((a) => !gone(g, a, k.get(a))); };
  const unread = () => { const s = set(SEEN); return list().filter((a) => !s.has(sig(a))); };
  const hidden = () => data().length - list().length, late = () => list().filter((a) => a.kind === 'due').length;
  const read = (some) => { const s = set(SEEN), n = s.size; some.forEach((a) => s.add(sig(a))); if (s.size === n) return; ST.set(SEEN, [...s].slice(-200)); changed(); };
  const hide = (a) => { const g = hiddenNow(), l = data(), m = named(l), k = (m.get(a) || m.get(l.find((x) => x.key === a.key && base(x) === base(a))) || [base(a)])[0]; g.add(k); if (a.kind === 'due') g.add(lateOf(k, a)); keep(g); changed(); };
  const restore = () => { const g = hiddenNow(); for (const [a, k] of named(data())) for (const x of [...k, a.key]) { g.delete(x); g.delete(lateOf(x, a)); } keep(g); changed(); };
  const changed = () => { dash.draw('alerts'); dash.draw('alert_count'); subs.forEach((f) => f()); };
  const hap = () => { if (window.mnHaptic) window.mnHaptic(); };
  const day = (s) => String(s || '').replace(/\d{4}-\d{2}-\d{2}/g, (d) => M.dayShort(d).replace(/ /g, '\u00a0'));

  /* one list, drawn the same way in both places. Rows are kept and updated, so focus and motion survive a redraw */
  const views = new Set();
  function view() {
    const root = el('div', 'al'), head = el('div', 'al-h'), all = el('button', 'al-all', $t('alerts.markAllAsRead')), rows = el('div', 'al-l'), foot = el('button', 'al-f');
    all.type = foot.type = 'button'; rows.setAttribute('role', 'list');
    all.onclick = () => { hap(); const f = document.activeElement === all; read(list()); if (f) focusBox(root); };
    foot.onclick = () => { hap(); const f = document.activeElement === foot; restore(); if (f) focusBox(root); };
    head.append(el('h2', null, $t('common.alerts')), all); root.append(head, rows, foot);
    root.v = { all, rows, foot, map: new Map(), fresh: true }; views.add(root); paint(root); return root;
  }
  const focusBox = (root) => { const b = root.closest('[tabindex="-1"]'); if (b) b.focus({ preventScroll: true }); };
  function make(a, root) {
    const r = el('div', 'mn-al'), hit = el('button', 'hit'), x = el('button', 'rm', '×'), tx = el('span', 'tx', a.title), say = el('span', 'al-sr');
    r.setAttribute('role', 'listitem'); hit.type = x.type = 'button'; tx.append(el('small', null, day(a.sub))); x.setAttribute('aria-label', $t('alerts.hideAlert', { name: a.title }));
    hit.append(el('i', 'dot'), say, el('span', 'ic ' + a.kind, a.kind === 'due' ? '!' : a.kind === 'warn' ? '?' : 'i'), tx, el('span', 'am n', a.amount == null ? '' : M.ils(a.amount)));
    /* one that can be settled in the app opens the place where that is done */
    const to = a.go === 'rates' && window.ArnakSettingsUI && window.ArnakSettingsUI.rates;
    hit.onclick = () => { if (to) { hap(); read([a]); to(); return; } if (!r.classList.contains('new')) return; hap(); read([a]); };
    x.onclick = () => { hap(); const next = r.nextElementSibling || r.previousElementSibling, f = document.activeElement === x; hide(a); if (f) { const n = next && next.isConnected && next.querySelector('.rm'); if (n) n.focus({ preventScroll: true }); else focusBox(root); } };
    r.append(hit, x); return r;
  }
  function paint(root) {
    const v = root.v, d = dash.data('alerts'), now = list(), seen = set(SEEN), keys = new Set(now.map(sig)), move = window.mnMove, live = !v.fresh && !!root.offsetParent;
    const note = d.status === 'loading' ? $t('common.loading') : d.status === 'error' ? null : !now.length ? (hidden() ? $t('alerts.allAlertsAreHidden') : $t('alerts.allGoodNoUnusualPurchases')) : '';
    for (const [k, r] of v.map) if (!keys.has(k)) { v.map.delete(k); r.inert = true; if (live && move) move.fold(r, false, () => r.remove()); else r.remove(); }
    let at = null;
    for (const a of now) {
      const k = sig(a), is = !seen.has(k); let r = v.map.get(k); const born = !r; if (born) v.map.set(k, r = make(a, root));
      const should = at ? at.nextElementSibling : v.rows.firstElementChild; if (r !== should && (born || !follows(at, r))) { if (at) at.after(r); else v.rows.prepend(r); }
      if (born && live && move) move.fold(r, true);
      r.classList.toggle('new', is); const h = r.firstChild; h.setAttribute('aria-disabled', String(!is && !a.go)); h.querySelector('.al-sr').textContent = is ? $t('alerts.unread') : ''; at = r;
    }
    if (v.note) v.note.remove(); v.note = null;
    if (note === null) { v.note = el('div', 'al-e'); M.failed(v.note, $t('alerts.yourAlerts')); } else if (note) { v.note = el('div', 'al-e'); if (d.status !== 'loading') v.note.append(bellIcon()); v.note.append(el('p', null, note)); }
    if (v.note) v.rows.after(v.note);
    v.all.classList.toggle('off', !unread().length); v.all.disabled = !unread().length;
    const n = hidden(); v.foot.hidden = !n; v.foot.textContent = $t('alerts.showHiddenAlerts', { n }); if (d.status === 'ok') v.fresh = false;
  }
  /* rows on their way out may still stand between two rows that are already in order */
  const follows = (a, b) => { let n = a ? a.nextElementSibling : b.parentElement && b.parentElement.firstElementChild; while (n && n.inert) n = n.nextElementSibling; return n === b; };
  const bellIcon = () => { const s = document.querySelector('#bell svg'), b = el('span', 'al-bell'); if (s) b.append(s.cloneNode(true)); return b; };

  /* the window beside the bell. A class turns it on and off and CSS moves it, so it can turn around halfway */
  const bell = $('bell'), box = $('alerts'); let on = false, timer = 0, from = null;
  box.append(view()); const mine = box.lastChild;
  const gap = 12;
  function place() {
    if (box.hidden) return; const f = from && from.getClientRects().length ? from.getBoundingClientRect() : { left: innerWidth / 2, right: innerWidth / 2, bottom: gap, width: 0 };
    const w = box.offsetWidth, vw = document.documentElement.clientWidth, top = f.bottom + 10, left = Math.max(gap, Math.min(f.right - w, vw - gap - w)), p = box.offsetParent, b = p && getComputedStyle(p).position !== 'static' ? p.getBoundingClientRect() : { left: -scrollX, top: -scrollY };
    box.style.left = left - b.left + 'px'; box.style.top = top - b.top + 'px'; box.style.maxHeight = Math.max(200, Math.min(460, innerHeight - Math.max(top, 0) - gap)) + 'px';
    box.style.transformOrigin = Math.max(16, Math.min(w - 16, f.left + f.width / 2 - left)) + 'px 0px';
  }
  function open(anchor, quick, focus) {
    clearTimeout(timer); from = anchor || bell; if (on) return; on = true; from.setAttribute('aria-expanded', 'true');
    box.classList.toggle('quick', !!quick);
    if (box.hidden) { box.hidden = false; box.classList.add('pre'); paint(mine); mine.querySelector('.al-l').scrollTop = 0; place(); box.getBoundingClientRect(); box.classList.remove('pre'); } else place();
    box.classList.add('on'); if (focus) box.focus({ preventScroll: true });
  }
  function close(quick, back) {
    if (!on) return; on = false; from.setAttribute('aria-expanded', 'false'); box.classList.toggle('quick', !!quick); box.classList.remove('on');
    if (back && box.contains(document.activeElement)) from.focus({ preventScroll: true });
    clearTimeout(timer); const end = () => { if (!on) box.hidden = true; }; if (quick || matchMedia('(prefers-reduced-motion: reduce)').matches) end(); else timer = setTimeout(end, 150);
  }
  /* from the keyboard (or the assistant) it opens at once, without motion */
  const toggle = (e, a) => { const quick = !e || e.detail === 0; if (on) close(quick, true); else open(a, quick, !!e && e.isTrusted); };
  bell.addEventListener('click', (e) => toggle(e, bell));
  document.addEventListener('click', (e) => { if (!on) return; const p = e.composedPath(); if (!p.includes(box) && !p.includes(from)) close(false); }, true);
  document.addEventListener('keydown', (e) => { if (on && e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(true, true); } }, true);
  box.addEventListener('focusout', (e) => { const t = e.relatedTarget; if (on && t && !box.contains(t) && !from.contains(t)) close(true); });
  addEventListener('resize', place); matchMedia('(max-width:640px)').addEventListener('change', () => close(true));

  dash.draw('alerts', () => { settleOld(); for (const r of views) if (r === mine || r.isConnected) paint(r); else views.delete(r); });
  dash.draw('alert_count', (e) => { const n = unread().length, l = late(); e.textContent = n ? String(n) : ''; bell.classList.toggle('late', !n && !!l); bell.setAttribute('aria-label', $t('alerts.alerts', { n: (n ? $t('alerts.unread2', { n }) : ''), x: (l ? $t('alerts.overdue', { x: l }) : '') })); });
  ST.onChange(changed);
  window.ArnakAlerts = { list, unread, hidden, late, read, hide, restore, view, toggle, onChange: (f) => subs.push(f) };
})();

;
/* Arnak · summary tiles, bank "where the money went", wealth "invested this month" */
dash.calc('month_cmp', {
  inputs: ['cash', 'transactions', 'income', 'bank'],
  title: 'Picked month vs the month before',
  description: 'Income (null when it was not recorded; 0 = recorded, and there was none), spending (without investing; null when the Sheet has no purchase and no bank line at all) and what was left (income − spending, null when income was not recorded; with from or until it was recorded only from or until that day, and both are partial) for the month picked on the summary page, next to the month before it. While the picked month is still running, the month before is counted only up to the same day (through_day). covered: the statements of an account with spending end before that; then the change compares the two months only up to the last day that every such account reaches. covered_in, and through_in when it is another day: the same for income. behind_in, behind_out: an account has no statement of this month at all, or its records begin inside the month before. A change is null when either month is partial or an account is behind (missing_out, missing_in: rows without an exchange rate, and card bills without their purchases, missing_bills, and rows that cannot be read, unread_in and unread_out).',
  fn: (cash, transactions, income, bank) => {
    const a = cash[cash.length - 1], b = cash[cash.length - 2] || null, now = $today(), d = Number(now.slice(8));
    const end = new Date(Date.UTC(Number(a.month.slice(0, 4)), Number(a.month.slice(5)), 0)).getUTCDate(), cover = window.mnCovered(a.month), run = a.month === now.slice(0, 7) && d < end ? d : null, cut = (d) => (d && d < (run || end) ? d : null), short = cut(cover.day.spending), shortIn = cut(cover.day.income), day = short || run, dayIn = shortIn || run;
    const F = window.mnFlows(transactions, income, bank), upto = (rows, d = day) => window.mnSumMonth(rows, b.month, d), ch = (x, y) => (y > 0 ? (x - y) / y : null), mine = (rows, d) => window.mnSumMonth(rows, a.month, d), own = { income: shortIn ? mine(income, dayIn) : a.income, expense: short ? Math.round((mine(F.cards, day) + mine(F.direct, day)) * 100) / 100 : a.expense };
    const pi = !b ? null : dayIn ? upto(income, dayIn) : b.income, pe = !b ? null : day ? Math.round((upto(F.cards) + upto(F.direct)) * 100) / 100 : b.expense;
    const lost = (kind) => (!b ? 0 : (kind === 'income' ? dayIn : day) ? upto(window.mnLost(kind), kind === 'income' ? dayIn : day) : b[kind === 'income' ? 'missing_in' : 'missing_out'] || 0), inNow = a.missing_in || 0, outNow = a.missing_out || 0, { from, until } = F.income(a.month), part = !!(from || until), some = transactions.length + bank.length + outNow > 0 && !a.unspent, late = a.spent_until || (b && b.spent_until), noIn = inNow + lost('income'), noOut = outNow + lost('spending');
    const none = (rows) => !rows.some((r) => String(r.date).slice(0, 7) === a.month), noExp = outNow > 0 && none(F.cards) && none(F.direct), noInc = inNow > 0 && none(income);          // everything of the month had to stay out: unknown, never 0
    return [{ month: a.month, prev_month: b ? b.month : null, through_day: day, ...(short ? { covered: true } : {}), ...(dayIn !== day ? { through_in: dayIn } : {}), ...(shortIn ? { covered_in: true } : {}), income: !noInc && (a.known || part || a.income) ? a.income : null, prev_income: pi, income_change: a.known && b && b.known && !noIn && !cover.income ? ch(own.income, pi) : null,
      expense: some && !noExp ? a.expense : null, prev_expense: pe, expense_change: noOut || late || a.unspent || cover.spending ? null : ch(own.expense, pe), net: !some || noExp || noInc ? null : part ? Math.round((a.income - a.expense) * 100) / 100 : a.saving, ...(part ? { from, until } : {}), ...(b && cover.income ? { behind_in: true } : {}), ...(b && cover.spending ? { behind_out: true } : {}), ...(a.unspent ? { unspent: true } : {}), ...(a.spent_until ? { spent_until: a.spent_until } : {}), ...(noIn || noOut ? { missing_in: inNow, missing_out: outNow, unlike_in: !!noIn, unlike_out: !!noOut, ...(a.missing_bills ? { missing_bills: a.missing_bills } : {}), ...(a.unread_in ? { unread_in: a.unread_in } : {}), ...(a.unread_out ? { unread_out: a.unread_out } : {}) } : {}) }];
  },
});
dash.calc('worth_mix', {
  inputs: ['holdings', 'debts', 'portfolio'],
  title: 'What the total worth is made of',
  description: 'Holdings grouped into investments (the Excellence account and accounts at other brokers), pension and savings funds, and bank accounts, and what is owed as a negative amount. Investments are null when nothing is known about them: no account, or none with a value. The other two are null when there are accounts and none has a value. 0 only when everything was sold or an account is really empty.',
  fn: (holdings, debts, portfolio) => {
    const g = { [$t('summary.investments')]: 0, [$t('summary.pensionSavings')]: 0, [$t('common.bank2')]: 0 };
    for (const h of holdings) {
      const v = h.value || 0;
      g[{ pension: $t('summary.pensionSavings'), bank: $t('common.bank2') }[h.kind] || $t('summary.investments')] += v;
    }
    const owed = debts.reduce((s, d) => s + (d.base || 0), 0); if (owed) g[$t('summary.debts')] = -owed;
    const inv = $t('summary.investments'), known = holdings.some((h) => h.kind !== 'pension' && h.kind !== 'bank' && h.value != null) || ((portfolio[0] || {}).closed || []).length > 0;
    const kinds = { [$t('summary.pensionSavings')]: 'pension', [$t('common.bank2')]: 'bank' }, unknown = (part) => { const l = holdings.filter((h) => h.kind === kinds[part]); return l.length > 0 && l.every((h) => h.value == null); };          // accounts without a single value: unknown, never 0
    return Object.entries(g).map(([part, value]) => ({ part, value: (part === inv && !known) || unknown(part) ? null : Math.round(value) }));
  },
});
dash.calc('invested_now', {
  inputs: ['transactions'],
  title: 'Invested this month',
  description: 'Card purchases in the Investing category (for example Bitcoin through MoonPay) during the current month.',
  fn: (transactions) => {
    const cur = window.MNH.thisMonth();
    const rows = transactions.filter((t) => t.category === 'Investing' && t.date.slice(0, 7) === cur).sort((a, b) => b.date.localeCompare(a.date));
    return [{ month: cur, total: Math.round(rows.reduce((s, t) => s + t.amount, 0) * 100) / 100, count: rows.length, items: rows.slice(0, 3).map((t) => ({ date: t.date, what: t.what || t.merchant, amount: t.amount })) }];
  },
});

(function () {
  const M = window.MN, H = window.MNH;
  const HE_CAT = window.ArnakText.cats;
  const CAT_COL = { 'Food & Drinks': '#EE5F1E', Hobbies: '#F6A04D', Travel: '#4FA3FF', Shopping: '#B983FF', Subscriptions: '#3DD68C', Health: '#FF6B9A', Transport: '#FFD166', Bills: '#8BD3DD', 'Going out': '#F28482', Studies: '#9AD1A8', Other: '#7A7C82' };
  const one = (id) => { const d = dash.data(id); return d.status === 'ok' && d.data[0] ? d.data[0] : null; };
  const val = (e, id, f, fmt) => { const d = dash.data(id); if (d.status === 'loading') return; e.classList.remove('dash-skeleton'); const r = one(id); e.textContent = r && r[f] != null ? fmt(r[f]) : '—'; };
  const monShortName = (m) => (m ? $d({ month: 'long', timeZone: 'UTC' }).format(new Date(m + '-01T00:00:00Z')) : '');

  /* ---- summary tiles ---- */
  dash.draw('s_worth', (e) => { val(e, 'worth', 'total', (v) => M.ils(v)); const r = one('worth'), p = !!(r && r.missing && r.missing.length);
    e.classList.toggle('mn-part', p); if (p) e.title = $t('summary.partialMissing', { x: r.missing.join(', ') }); else e.removeAttribute('title'); });
  dash.draw('s_mix', (box) => {
    const d = dash.data('worth_mix'); box.replaceChildren(); if (d.status !== 'ok') return;
    const cols = ['#AE3EF6', '#4FA3FF', '#3DD68C', '#FF6B6B'], rows = d.data.filter((r) => r.value);
    const bar = M.el('div', 'sv-mix'); bar.setAttribute('aria-hidden', 'true');
    const lg = M.el('div', 'sv-mixl' + (rows.length > 3 ? ' sv-four' : ''));
    d.data.forEach((r, i) => {
      if (!r.value) return;                                                      // an overdraft has no width in the bar, but it is written
      if (r.value > 0) { const seg = M.el('i'); seg.style.flex = String(r.value); seg.style.background = cols[i]; bar.append(seg); }
      const it = M.el('span'); const sw = M.el('span', 'sv-sw'); sw.style.background = cols[i];
      const b = M.el('b', 'n', M.ils(r.value)); b.dataset.source = 'worth_mix'; b.dataset.field = 'value'; b.dataset.where = 'part=' + encodeURIComponent(r.part);
      it.append(sw, document.createTextNode(r.part + ' '), b); lg.append(it);
    });
    if (rows.length) box.append(bar, lg);
  });
  /* a large amount in a narrow card gets smaller, never cut */
  const FIT = new Map(), sizes = window.ResizeObserver ? new ResizeObserver((l) => l.forEach((x) => { const e = FIT.get(x.target); if (e) fit(e); })) : null;
  const fit = (e) => { const b = e.closest('.sv-v'); if (!b) return; if (sizes && !FIT.has(b.parentElement)) { FIT.set(b.parentElement, e); sizes.observe(b.parentElement); } b.style.fontSize = ''; b.classList.remove('wrap', 'under');
    /* its mark goes under it first. An amount that is still too wide at 12 px goes on to a second line */
    for (let i = 0; i < 5; i++) { const w = e.getBoundingClientRect().width, room = b.clientWidth, now = parseFloat(getComputedStyle(b).fontSize); if (!room || w <= room) return; if (e.classList.contains('mn-part') && !b.classList.contains('under')) { b.classList.add('under'); continue; } if (now <= 12) { b.classList.add('wrap'); return; } b.style.fontSize = Math.max(12, Math.floor(now * room / w * 10) / 10 - 0.3) + 'px'; } };
  dash.draw('s_inc', (e) => { val(e, 'month_cmp', 'income', (v) => M.ils(v, true)); const r = one('month_cmp'); M.lost(e, r ? r.missing_in : 0, M.span(r), 0, r ? r.unread_in : 0); fit(e); });
  dash.draw('s_exp', (e) => { val(e, 'month_cmp', 'expense', (v) => M.ils(v, true)); const r = one('month_cmp') || {}; M.lost(e, r.missing_out, r.expense == null ? '' : M.spentSpan(r), r.missing_bills, r.unread_out); fit(e); });
  /* a running month is compared with the same days: '1–21 ב' before the month's name */
  /* never beyond the last day of that month: on 30 March February has its whole month */
  window.mnSpan = (r) => { const p = r.prev_month, end = p ? new Date(Date.UTC(+p.slice(0, 4), +p.slice(5), 0)).getUTCDate() : 31, d = r.through_day; return d && d < end ? $t('summary.text2', { x: (d > 1 ? '1–' : ''), x2: d }) : ''; };
  /* a row of month_cmp as its income is compared */
  window.mnIncomeCmp = (r) => (r ? { ...r, through_day: 'through_in' in r ? r.through_in : r.through_day, covered: !!r.covered_in } : r);
  /* the longest of these that fits: "1–13 Dec vs. 1–13 Nov", "1–13 Dec vs. Nov", "vs. 1–13 Nov", "1–13 Nov" */
  const vsText = (e, r) => {
    const w = r && r.prev_month ? window.mnSpan(r) : '', prev = w && M.monShort(r.prev_month);
    const texts = !r || !r.prev_month ? ['—'] : [...(w && r.covered ? [w + prev, prev].map((b) => $t('summary.vsSame', { a: w + M.monShort(r.month), b })) : [$t('summary.vs', { x: w, month: monShortName(r.prev_month) })]), ...(w ? [$t('summary.vs2') + w + prev, w + prev] : [])];
    for (const t of texts) { e.textContent = t; if (e.scrollWidth <= e.clientWidth) break; }
  };
  dash.draw('s_vs1', (e) => vsText(e, window.mnIncomeCmp(one('month_cmp'))));
  dash.draw('s_vs2', (e) => vsText(e, one('month_cmp')));
  dash.draw('s_inc_chip', (e) => {
    e.replaceChildren(); const r = one('month_cmp'); if (!r) return;
    if (r.income_change == null) { e.append(M.el('span', 'mn-chip flat', $t(r.income == null && r.missing_in ? 'summary.cantCompare' : r.income == null ? (M.netOf(r).why === 'none' ? 'common.noIncomeRecorded' : 'common.noIncomeData') : r.income === 0 ? 'phone.noIncome' : r.unlike_in || r.behind_in || r.from || r.until ? 'summary.cantCompare' : 'summary.noEarlierData'))); return; }
    const c = M.chip(r.income_change); if (c) e.append(c);
  });
  dash.draw('s_exp_chip', (e) => {
    e.replaceChildren(); const r = one('month_cmp'); if (!r) return;
    if (r.expense_change == null) { e.append(M.el('span', 'mn-chip flat', $t(r.unspent && dash.data('transactions').data.length ? 'common.noStatementYet' : r.expense == null && !r.missing_out ? 'common.noSpendingData' : r.unlike_out || r.behind_out || r.spent_until ? 'summary.cantCompare' : 'summary.noEarlierData'))); return; }
    const c = M.chip(r.expense_change, true); if (c) e.append(c);
  });
  dash.draw('s_net', (e) => {
    const r = one('month_cmp'), v = r ? M.netOf(r).v : null; M.lost(e, r ? r.missing_in + r.missing_out : 0, [M.span(r), v == null ? '' : M.spentSpan(r)].filter(Boolean).join(' · '), r && r.missing_bills, r && (r.unread_in || 0) + (r.unread_out || 0)); e.classList.remove('sv-pos', 'sv-neg'); if (v == null) { e.textContent = '—'; return; }
    e.textContent = (v > 0 ? '+' : v < 0 ? '−' : '') + M.ils(Math.abs(v));
    e.classList.toggle('sv-pos', v > 0); e.classList.toggle('sv-neg', v < 0);
  });
  dash.draw('s_flow_cap', (e) => {
    const r = one('month_cmp'); if (!r) { e.textContent = '—'; return; }
    const none = M.netOf(r).why === 'none'; e.classList.toggle('no-inc', none); if (none || M.span(r)) { e.textContent = none ? $t('common.noIncomeRecorded') : M.span(r); return; }
    if (r.net == null && ((r.expense == null && r.missing_out) || (r.income == null && r.missing_in))) { e.textContent = M.lostWords(r.missing_in + r.missing_out, r.missing_bills, (r.unread_in || 0) + (r.unread_out || 0)); return; }
    e.textContent = $t('summary.12MonthsTo2', { month: (r.net == null ? $t(r.expense == null && r.income != null ? 'summary.noSpendingDataFor' : 'summary.noIncomeDataFor') : r.net >= 0 ? $t('summary.leftOverIn') : $t('summary.shortIn')) + monShortName(r.month), month2: H.monthName(r.month) });
  });
  dash.draw('s_recent', (box) => {
    const d = dash.data('recent'); if (d.status === 'loading') return;
    box.replaceChildren();
    if (d.status === 'error') { M.failed(box, $t('summary.yourPurchases')); return; }
    if (d.status !== 'ok' || !d.data.length) { box.append(M.el('div', 'mn-empty', $t('summary.noPurchases'))); return; }
    for (const r of d.data) {
      const row = M.el('div', 'mn-bill'); row.dataset.source = 'recent'; row.dataset.where = 'row=' + r.row;
      const t = M.el('div', 'mn-bt', r.merchant.replace(/\s*\(.*?\)\s*/g, ' ').trim());
      t.append(M.el('small', null, (HE_CAT[r.category] || r.category) + ' · ' + M.dayShort(r.date)));
      const a = M.el('div', 'mn-ba n', M.ils(-r.amount, true)); a.dataset.field = 'amount';
      if (r.what) { const w = M.el('small', null, String(r.what).slice(0, 26)); w.style.direction = 'rtl'; a.append(w); }
      row.append(M.brand(r.merchant, r.category), t, a); box.append(row);
    }
  });

  /* ---- bank: income and categories for the month picked above the purchases ---- */
  const bankMonth = () => {
    if (window.MN_VIEW && window.MN_VIEW.buyMonth) return window.MN_VIEW.buyMonth;
    const d = dash.data('buy_months'); return d.status === 'ok' && d.data.length ? window.mnLatest(d.data) : H.thisMonth();
  };
  const incRows = () => { const d = dash.data('income'); return d.status === 'ok' ? d.data.filter((t) => t.date.slice(0, 7) === bankMonth()).sort((a, b) => a.date.localeCompare(b.date)) : null; };
  dash.draw('bank_month_pick', (sel) => {
    const d = dash.data('buy_months'); if (d.status !== 'ok' || !d.data.length) return;
    sel.replaceChildren(...d.data.map((r) => new Option(H.monthName(r.month), r.month)));
    sel.value = bankMonth();
    sel.onchange = () => { window.MN_VIEW.buyMonth = sel.value; window.MN_VIEW.bankCat = null; ['bank_cards', 'buy_month', 'buy_rows', 'buy_count', 'buy_filter', 'bank_cats', 'bk_cat_total', 'bk_in_month', 'bk_in_total', 'bk_in_list'].forEach((n) => dash.draw(n)); };
  });
  dash.draw('bk_in_month', (e) => { e.textContent = $t('common.incomeIn', { month: H.monthName(bankMonth()) }); });
  dash.draw('bk_cat_month', (e) => { e.textContent = H.monthName(bankMonth()); });
  dash.draw('bk_cat_total', (e) => {
    const d = dash.data('spent_rows'); if (d.status !== 'ok') { e.textContent = '—'; return; }
    const m = bankMonth(), gone = window.mnLost('spending', (t) => t.date.slice(0, 7) === m && window.mnCardOk(t)); const S = M.spentOf(m); e.textContent = !d.data.length || S.unspent ? '—' : M.ils(window.mnTotal(d.data.filter((t) => t.date.slice(0, 7) === m && t.category !== 'Investing' && window.mnCardOk(t)), gone)); M.lost(e, gone, S.words);
  });
  dash.draw('bk_in_total', (e) => { const r = incRows(), c = M.incomeOf(bankMonth()), gone = window.mnLost('income', (t) => t.date.slice(0, 7) === bankMonth()); e.textContent = r && (r.length || c.known || c.from || c.until) ? M.ils(window.mnTotal(r, gone), true) : '—'; M.lost(e, r ? gone : 0, r ? M.span(c) : ''); });
  { const tog = document.querySelector('.bk-in-tog'), lst = document.getElementById('bk-in-list');
    if (tog && lst) tog.onclick = () => { const o = tog.getAttribute('aria-expanded') !== 'true'; tog.setAttribute('aria-expanded', String(o)); if (o) { window.mnMove.stop(lst); lst.hidden = false; dash.draw('bk_in_list'); window.mnMove.fold(lst, true); } else window.mnMove.fold(lst, false, () => { lst.hidden = true; }); }; }
  dash.draw('bk_in_list', (box) => {
    const r = incRows(); box.replaceChildren(); if (!r) return;
    if (!r.length) { box.append(M.el('div', 'mn-empty', $t(M.incomeOf(bankMonth()).known ? 'summary.noIncomeRecordedThisMonth2' : 'summary.noIncomeData'))); return; }
    for (const t of r) {
      const row = M.el('div', 'mn-bill'); row.dataset.source = 'income'; row.dataset.where = 'row=' + t.row;
      const lg = M.el('span', 'mn-lg'); lg.style.background = '#12301F'; lg.style.color = '#3DD68C'; lg.textContent = '+';
      const he = /reserve/i.test(t.from) ? $t('common.reserveDutyPay') : t.from;
      const tt = M.el('div', 'mn-bt', he); tt.append(M.el('small', null, M.dayShort(t.date)));
      const a = M.el('div', 'mn-ba n up', '+' + M.ils(t.amount, true)); a.dataset.field = 'amount'; a.style.color = 'var(--ok)';
      row.append(lg, tt, a); box.append(row);
    }
  });
  const redrawBank = () => ['bank_cards', 'bank_cats', 'bk_cat_total', 'buy_rows', 'buy_count', 'buy_filter'].forEach((n) => dash.draw(n));
  /* his cards as a 3D carousel: "all cards" first, then each card as it really looks; the card in the middle is the one the bank page shows */
  const CARD_IMG = {}; for (const c of window.ArnakAccounts.cards(window.ARNAK_ME)) if (c.src || c.name) CARD_IMG[c.id] = c;
  const otherBank = () => ['bank_cats', 'bk_cat_total', 'buy_rows', 'buy_count', 'buy_filter'].forEach((n) => dash.draw(n));
  const cardFace = (c) => {
    const info = CARD_IMG[c], face = M.el('div', 'cc-face' + (info && info.src ? '' : ' plain'));
    if (info && info.src) { const img = document.createElement('img'); img.src = info.src; img.alt = ''; img.decoding = 'async'; img.draggable = false; img.onerror = () => { img.remove(); face.classList.add('plain'); }; face.append(img); }
    const num = M.el('span', 'cc-num', '•••• ' + c); num.dir = 'ltr'; face.append(num);
    return face;
  };
  dash.draw('bank_cards', (box) => {
    const d = dash.data('transactions'); if (d.status === 'loading') return;
    if (box._ccStop) box._ccStop();
    box.replaceChildren();
    if (d.status !== 'ok') { if (d.status === 'error') M.failed(box, $t('summary.yourCards')); return; }
    const m = bankMonth(), V = window.MN_VIEW, cards = {}, all = { n: 0, sum: 0 };
    for (const t of d.data) {
      if (t.date.slice(0, 7) === m && t.category !== 'Investing' && !t.direct) { all.n++; all.sum += t.amount; }          // all cards: rent that left the bank is on none of them
      const c = window.mnCardOf(t); if (c.length !== 4) continue;
      const k = cards[c] || (cards[c] = { n: 0, sum: 0, last: '' });
      if (t.date > k.last) k.last = t.date;
      if (t.date.slice(0, 7) === m && t.category !== 'Investing') { k.n++; k.sum += t.amount; }
    }
    for (const t of window.mnLost('spending')) { const c = window.mnCardOf(t); if (c.length === 4 && t.why !== 'bill') { const k = cards[c] || (cards[c] = { n: 0, sum: 0, last: '' }); if (t.date > k.last) k.last = t.date; } }          // a card whose purchases all wait for a rate is still a card
    /* one or two cards: as they were used. More: the owner's order */
    const known = window.ArnakAccounts.cards(window.ARNAK_ME, Object.fromEntries(Object.entries(cards).map(([c, k]) => [c, k.last]))).map((c) => c.id); for (const c of known) cards[c] = cards[c] || { n: 0, sum: 0, last: '' };
    const list = known.length > 2 ? known : known.sort((a, b) => (CARD_IMG[b] ? 1 : 0) - (CARD_IMG[a] ? 1 : 0) || cards[b].last.localeCompare(cards[a].last));
    if (!list.length) { box.append(M.el('div', 'mn-empty', $t('summary.noCardsInTheData'))); return; }
    if (V.card && !list.includes(V.card)) V.card = null;
    const items = [{ key: null, name: $t('summary.allCards'), k: all }].concat(list.map((c) => ({ key: c, name: (CARD_IMG[c] && CARD_IMG[c].name) || $t('summary.card', { x: c }), k: cards[c] })));
    let active = Math.max(0, items.findIndex((it) => it.key === V.card)), pos = active, raf = 0;
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const stage = M.el('div', 'cc-stage'); stage.tabIndex = 0;
    stage.setAttribute('role', 'region'); stage.setAttribute('aria-roledescription', 'carousel'); stage.setAttribute('aria-label', $t('common.myCards'));
    const els = items.map((it, i) => {
      const slot = M.el('div', 'cc-slot');
      const b = M.el('button', 'cc-card'); b.type = 'button'; b.setAttribute('aria-label', it.key ? $t('summary.endingIn', { name: it.name, x: it.key }) : it.name);
      if (it.key) b.append(cardFace(it.key));
      else { const f = M.el('div', 'cc-face cc-all'); list.slice(0, 3).forEach((c, j) => { const mini = cardFace(c); mini.classList.add('cc-mini'); mini.style.setProperty('--j', j); f.append(mini); }); f.append(M.el('span', 'cc-alln', $t('summary.allCards'))); b.append(f); }
      b.addEventListener('click', () => { const n = items.length; let d = ((i - active) % n + n) % n; if (d > n / 2) d -= n; go(active + d); });
      slot.append(b); stage.append(slot); return { slot, b };
    });
    const nm = M.el('div', 'cc-name'), amt = M.el('div', 'cc-amt n'), sub = M.el('small', 'cc-sub');
    const prev = M.el('button', 'cc-arr'), next = M.el('button', 'cc-arr'), count = M.el('p', 'cc-count n'); count.setAttribute('aria-live', 'polite');
    prev.type = next.type = 'button'; prev.setAttribute('aria-label', $t('summary.previousCard')); next.setAttribute('aria-label', $t('summary.nextCard'));
    const chev = (d) => { const v = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); v.setAttribute('viewBox', '0 0 24 24'); v.setAttribute('width', '16'); v.setAttribute('height', '16'); v.setAttribute('aria-hidden', 'true'); v.setAttribute('fill', 'none'); v.setAttribute('stroke', 'currentColor'); v.setAttribute('stroke-width', '2'); v.setAttribute('stroke-linecap', 'round'); v.setAttribute('stroke-linejoin', 'round'); const pth = document.createElementNS('http://www.w3.org/2000/svg', 'path'); pth.setAttribute('d', d); v.append(pth); return v; };
    const RTL = window.ArnakText.rtl, fwd = RTL ? 1 : -1, R = chev('m9 6 6 6-6 6'), L = chev('m15 6-6 6 6 6'); prev.append(RTL ? R : L); next.append(RTL ? L : R);
    const info = M.el('div', 'cc-info'); const txt = M.el('div'); txt.append(nm, sub);
    const nav = M.el('div', 'cc-nav'); nav.append(prev, count, next);
    info.append(txt, amt, nav);
    const paint = () => {
      const w = Math.min(250, stage.clientWidth * 0.58 || 250);
      els.forEach((e, i) => {
        const n = els.length; let dd = i - pos; if (n > 2) dd = ((dd % n) + n * 1.5) % n - n / 2; const a = Math.min(Math.abs(dd), 3);
        e.slot.style.transform = `translate3d(${-dd * fwd * w * 0.62}px,0,${-a * 120}px) rotateY(${fwd * Math.max(-1, Math.min(1, dd)) * Math.min(a, 1.4) * 34}deg) scale(${1 - a * 0.05})`;
        e.slot.style.opacity = a > 2.2 ? String(Math.max(0, 3 - a) / 0.8) : '1';
        e.slot.style.filter = `brightness(${1 - Math.min(a, 1.5) * 0.3})`;
        e.slot.style.zIndex = String(100 - Math.round(a * 10));
      });
    };
    const loop = () => { pos += (active - pos) * (reduce ? 1 : 0.14); if (Math.abs(active - pos) < 0.002) pos = active; paint(); raf = pos === active ? 0 : requestAnimationFrame(loop); };
    const N = items.length, wrapI = (x) => ((x % N) + N) % N;
    const go = (t) => {
      if (N <= 2) t = Math.max(0, Math.min(N - 1, t));
      const changed = wrapI(t) !== wrapI(active); active = t; const i = wrapI(t);
      const it = items[i]; els.forEach((e, j) => { e.b.setAttribute('aria-current', String(j === i)); e.b.tabIndex = j === i ? 0 : -1; });
      nm.textContent = it.name; const gone = window.mnLost('spending', (t) => t.date.slice(0, 7) === m && t.tab !== 'Bank' && (!it.key || window.mnCardOf(t) === it.key)); const S = M.spentOf(m); amt.textContent = d.data.length && !S.unspent && (it.k.n || !gone.length) ? M.ils(it.k.sum) : '—'; M.lost(amt, gone, it.key ? '' : S.words); sub.textContent = it.k.n + (it.k.n === 1 ? $t('summary.purchaseIn') : $t('summary.purchasesIn')) + H.monthName(m);
      count.textContent = (i + 1) + ' / ' + items.length; prev.disabled = N <= 2 && i === 0; next.disabled = N <= 2 && i === N - 1;
      if (!raf) raf = requestAnimationFrame(loop);
      if (changed) { V.card = it.key; otherBank(); }
    };
    prev.addEventListener('click', () => go(active - 1)); next.addEventListener('click', () => go(active + 1));
    stage.addEventListener('keydown', (e) => { if (e.key === 'ArrowLeft') { e.preventDefault(); go(active + fwd); } if (e.key === 'ArrowRight') { e.preventDefault(); go(active - fwd); } });
    let sx = null;
    stage.addEventListener('pointerdown', (e) => { if (e.pointerType !== 'mouse') sx = e.clientX; });
    stage.addEventListener('pointercancel', () => { sx = null; });
    stage.addEventListener('pointerup', (e) => { if (sx == null) return; const dx = e.clientX - sx; sx = null; if (Math.abs(dx) > 40) go(active + (dx > 0 ? fwd : -fwd)); });
    const ro = new ResizeObserver(() => paint()); ro.observe(stage);
    box._ccStop = () => { ro.disconnect(); if (raf) cancelAnimationFrame(raf); };
    box.append(stage, info);
    go(active); paint();
  });
  dash.draw('bank_cats', (box) => {
    const d = dash.data('spent_rows'); if (d.status === 'loading') return;
    box.replaceChildren();
    if (d.status !== 'ok') { if (d.status === 'error') M.failed(box, $t('common.yourCategories')); return; }
    const m = bankMonth(), by = {};
    for (const t of d.data) if (t.date.slice(0, 7) === m && t.category !== 'Investing' && window.mnCardOk(t)) by[t.category || 'Other'] = (by[t.category || 'Other'] || 0) + t.amount;
    const all = Object.entries(by).sort((a, b) => b[1] - a[1]);
    if (!all.length) { const gone = window.mnLost('spending', (t) => t.date.slice(0, 7) === m && window.mnCardOk(t)); box.append(M.el('div', 'mn-empty', gone.length ? M.lostWords(gone) : $t(M.spentOf(m).unspent && d.data.length ? 'common.noStatementYet' : 'summary.noPurchasesThisMonth'))); return; }
    const total = all.reduce((s, x) => s + x[1], 0), top = all[0][1];
    for (const [c, v] of all) {
      const b = M.el('button', 'bk-cat' + (window.MN_VIEW.bankCat === c ? ' on' : '')); b.type = 'button';
      b.setAttribute('aria-pressed', String(window.MN_VIEW.bankCat === c));
      const r = M.el('div', 'r'); const sw = M.el('span', 'sv-sw'); sw.style.background = CAT_COL[c] || M.catColor(c);
      r.append(sw, M.el('span', null, HE_CAT[c] || c), M.el('span', 'n', M.ils(v)), M.el('small', 'n', M.part(v, total, top)));
      const trk = M.el('div', 'bk-trk'); const fill = M.el('b'); fill.style.width = Math.max(3, (v / top) * 100) + '%'; fill.style.background = CAT_COL[c] || M.catColor(c); trk.append(fill);
      b.append(r, trk);
      b.addEventListener('click', () => { window.MN_VIEW.bankCat = window.MN_VIEW.bankCat === c ? null : c; redrawBank(); });
      box.append(b);
    }
  });
  dash.draw('buy_filter', (e) => {
    e.replaceChildren();
    const cd = window.MN_VIEW && window.MN_VIEW.card;
    if (cd) { const f = M.el('button', 'bk-f'); f.type = 'button'; const t = M.el('span', null, '•••• ' + cd); t.dir = 'ltr'; f.append(t, document.createTextNode(' ✕')); f.setAttribute('aria-label', $t('summary.showAllCards')); f.addEventListener('click', () => { window.MN_VIEW.card = null; redrawBank(); }); e.append(f); }
    const c = window.MN_VIEW && window.MN_VIEW.bankCat; if (!c) return;
    const b = M.el('button', 'bk-f'); b.type = 'button'; b.append(document.createTextNode((HE_CAT[c] || c) + ' ✕')); b.setAttribute('aria-label', $t('summary.removeFilter', { category: (HE_CAT[c] || c) }));
    b.addEventListener('click', () => { window.MN_VIEW.bankCat = null; redrawBank(); });
    e.append(b);
  });

  /* ---- wealth: invested this month ---- */
  dash.draw('inv_month', (e) => { e.textContent = $t('summary.investedIn', { month: H.monthName(H.thisMonth()) }); });
  dash.draw('inv_total', (e) => { const r = one('invested_now'); if (r && !r.count && !window.ArnakText.home) { e.classList.remove('dash-skeleton'); e.textContent = '—'; return; } /* the broker's own movements can't be read in this currency yet: not known, so not 0 */ val(e, 'invested_now', 'total', (v) => M.ils(v, true)); });
  dash.draw('inv_sub', (e) => {
    const r = one('invested_now'); if (!r || (!r.count && !window.ArnakText.home)) { e.textContent = '—'; return; }
    e.textContent = r.count ? r.count + (r.count === 1 ? $t('summary.investmentThisMonth') : $t('summary.investmentsThisMonth')) + ' · ' + r.items.map((x) => M.dayShort(x.date) + ' ' + M.ils(x.amount)).join(' · ') : $t('summary.nothingInvestedThisMonthYet');
  });
})();

