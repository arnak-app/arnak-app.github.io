/* ---------- the module registry: every page of the app, in one list ----------
   A new page = one entry here + its <section> + its phone screen. The sidebar, the phone bar, the More sheet and the
   menu settings all read this list. Personal choices are kept apart per device: nav.desk, nav.phone, nav.on (optional modules). */
(function () {
  'use strict';
  const BLUE = '79,163,255', MAX = 4, MIN = 2, HOME = 'summary';
  const perMonth = (id) => (one, ils) => { const s = one(id); return s ? $t('menu.aMonth', { amount: ils(s.per_month) }) + (s.missing && s.per_month != null ? ' · ' + $t('common.partial') : '') : ''; };
  /* group: main | fixed · phone: tab | more | off · optional: not shown anywhere until the user turns it on · needs: the data it reads */
  const LIST = [
    { id: 'summary', icon: '<rect x="4" y="4" width="7" height="7" rx="2"></rect><rect x="13" y="4" width="7" height="7" rx="2"></rect><rect x="4" y="13" width="7" height="7" rx="2"></rect><rect x="13" y="13" width="7" height="7" rx="2"></rect>', name: $t('common.summary'), group: 'main', phone: 'tab', glow: '238,95,30', needs: ['transactions', 'income', 'bank', 'investments'] },
    { id: 'bank', icon: '<path d="M4 10 12 5l8 5"></path><path d="M6 10v7M10 10v7M14 10v7M18 10v7"></path><path d="M4 20h16"></path>', name: $t('common.bank3'), group: 'main', phone: 'tab', needs: ['bank', 'transactions', 'income', 'upcoming'] },
    { id: 'stocks', icon: '<path d="M4.5 20v-2M9 20v-4.5M13.5 20v-6M18 20v-8"></path><path d="M4.5 12 10 8l3 2 7-6"></path><path d="M16.5 4h3.5v3.5"></path>', name: $t('common.investments'), group: 'main', phone: 'tab', needs: ['investments', 'ledger', 'market', 'watchlist'] },
    { id: 'year', icon: '<rect x="3.5" y="5" width="17" height="15.5" rx="4.5"></rect><path d="M8 3v3.5M16 3v3.5M3.5 10h17"></path>', name: $t('menu.thisYear'), group: 'main', phone: 'tab', glow: '174,62,246', needs: ['transactions', 'income', 'bank'] },
    { id: 'globe', icon: '<circle cx="12" cy="12" r="8.5"></circle><path d="M3.5 12h17M12 3.5c2.4 2.4 3.6 5.2 3.6 8.5s-1.2 6.1-3.6 8.5c-2.4-2.4-3.6-5.2-3.6-8.5s1.2-6.1 3.6-8.5z"></path>', name: $t('common.map'), group: 'main', phone: 'off', needs: ['transactions'] },
    { id: 'subs', icon: '<path d="M4 9h13l-3-3M20 15H7l3 3"></path>', name: $t('common.subscriptions'), group: 'fixed', phone: 'more', needs: ['subscriptions'], value: perMonth('subs_summary') },
    { id: 'ins', icon: '<path d="M12 3.5 5 6v5.5c0 4.2 3 7.6 7 9 4-1.4 7-4.8 7-9V6z"></path>', name: $t('common.insurance'), group: 'fixed', phone: 'more', needs: ['insurance'], value: perMonth('ins_summary') },
    { id: 'pension', icon: '<path d="M5 10.5 12 5l7 5.5V19a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 5 19z"></path><path d="M10 20.5V15h4v5.5"></path>', name: $t('common.pension'), group: 'fixed', phone: 'more', needs: ['investments', 'pension_history'], value: (one, ils) => { const s = one('pension_sum'); return s ? ils(s.total) + (s.missing && s.total != null ? ' · ' + $t('common.partial') : '') : ''; } },
    /* screens that are off until the owner adds them in Explore (app/explore/) */
    { id: 'x-household', icon: '<path d="M4 11l8-7 8 7v9H4z"></path><path d="M10 20v-6h4v6"></path>', name: $t('explore.household'), group: 'main', phone: 'more', glow: '124,108,240', needs: ['transactions', 'income', 'bank'], optional: true, own: true },
    { id: 'x-goal', icon: '<circle cx="12" cy="12" r="8.5"></circle><circle cx="12" cy="12" r="4.5"></circle><path d="M12 12h.01"></path>', name: $t('explore.goal'), group: 'main', phone: 'more', glow: '61,214,140', needs: [], optional: true, own: true },
    { id: 'x-trip', icon: '<path d="M10.5 13.5L3 11l1.500-1.500 7.500 1L16.500 6a2 2 0 0 1 3 3L15 13.500l1 7.500-1.500 1.500-2.500-7.500"></path>', name: $t('explore.trip'), group: 'main', phone: 'more', glow: '62,143,230', needs: ['transactions'], optional: true, own: true },
    { id: 'x-loan', icon: '<path d="M4 11l8-7 8 7v9H4z"></path><path d="M9.5 16h5M12 13.5v5"></path>', name: $t('explore.loan'), group: 'main', phone: 'more', glow: '79,163,255', needs: [], optional: true, own: true },
  ];
  /* pages this owner doesn't have at all (ARNAK_ME.removedPages): no menu, setting or link offers them, on any device and after a reset */
  const gone = (window.ARNAK_ME || {}).removedPages; if (Array.isArray(gone)) for (let i = LIST.length - 1; i >= 0; i--) if (LIST[i].id !== HOME && gone.includes(LIST[i].id)) LIST.splice(i, 1);
  /* the map can only show places it knows (ARNAK_ME.places). Without any it would be an empty globe, so no menu offers it until the first one is added */
  if (!Object.keys(((window.ARNAK_ME || {}).places || {}).P || {}).length) { const i = LIST.findIndex((m) => m.id === 'globe'); if (i >= 0) LIST.splice(i, 1); }
  /* pages of the owner's own (ARNAK_ME.pages), filled by personal/extra.js */
  for (const p of (Array.isArray((window.ARNAK_ME || {}).pages) ? window.ARNAK_ME.pages : [])) if (p && /^my-[a-z0-9-]+$/.test(p.id) && !LIST.some((m) => m.id === p.id)) LIST.push({ icon: '<circle cx="12" cy="12" r="8.5"></circle>', group: 'main', phone: 'more', needs: [], ...p, name: String(p.name || p.id), own: true });
  const by = new Map(LIST.map((m) => [m.id, m])), arr = (x) => (Array.isArray(x) ? x : []), uniq = (a) => [...new Set(a)];

  /* pure: the registry + what was saved → what to show. A page added later joins the end of its group; one that was removed is skipped */
  function resolve(list, saved) {
    const on = arr(saved.on), live = list.filter((m) => !m.optional || on.includes(m.id)), ids = live.map((m) => m.id), D = saved.desk || {}, P = saved.phone || {};
    const fixed = live.filter((m) => m.group === 'fixed').map((m) => m.id), order = uniq(arr(D.order)).filter((x) => x === '|' || ids.includes(x));
    if (!order.includes('|')) order.push('|');
    for (const id of ids) if (!order.includes(id)) { if (fixed.includes(id)) order.push(id); else order.splice(order.indexOf('|'), 0, id); }
    const phoneIds = live.filter((m) => m.phone !== 'off').map((m) => m.id), first = ['summary', 'stocks', 'bank', 'year'], def = first.filter((x) => phoneIds.includes(x));
    let tabs = uniq(arr(P.tabs)).filter((x) => phoneIds.includes(x)).slice(0, MAX); if (tabs.length < MIN) tabs = def;
    const off = phoneIds.filter((x) => arr(P.hidden).includes(x) && !tabs.includes(x));
    return { desk: { order, hidden: arr(D.hidden).filter((x) => x !== HOME && ids.includes(x)) }, phone: { tabs, more: phoneIds.filter((x) => !tabs.includes(x) && !off.includes(x)), hidden: off }, on: list.filter((m) => m.optional && on.includes(m.id)).map((m) => m.id), off: list.filter((m) => m.optional && !on.includes(m.id)).map((m) => m.id) };
  }
  const ST = window.ArnakState, state = () => resolve(LIST, { desk: ST.get('nav.desk'), phone: ST.get('nav.phone'), on: ST.get('nav.on') });

  const side = document.querySelector('.mn-side'), mk = (c, t) => { const e = document.createElement(c); e.className = t; return e; }, btn = {}, head = {}, css = document.createElement('style');
  if (side) {
    for (const [g, t] of [['main', $t('menu.mainMenu')], ['fixed', $t('menu.recurring')]]) { head[g] = mk('div', 'mn-sh'); head[g].textContent = t; }
    for (const m of LIST) { const b = btn[m.id] = mk('button', 'mn-nav' + (m.id === HOME ? ' on' : '')); b.type = 'button'; b.dataset.go = m.id; b.id = 'nav-' + m.id; b.innerHTML = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + m.icon + '</svg>'; b.append(m.name); }
    document.head.append(css);
    /* Explore isn't one of the pages: it can't be moved or hidden. explore.js puts it last */
    { const b = mk('button', 'mn-nav xp-nav'); b.type = 'button'; b.dataset.go = 'explore'; b.id = 'nav-explore'; b.innerHTML = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="8.500"></circle><path d="M15.500 8.500l-2 5-5 2 2-5z"></path></svg>'; b.append($t('explore.menu')); side.append(b); }
  }
  function apply() {
    if (!side) return; const s = state(), hid = (x) => s.desk.hidden.includes(x), cut = s.desk.order.indexOf('|'), a = s.desk.order.slice(0, cut), z = s.desk.order.slice(cut + 1);
    let at = side.querySelector('.mn-brand'); for (const e of [head.main, ...a.map((x) => btn[x]), head.fixed, ...z.map((x) => btn[x]), ...s.off.map((x) => btn[x])]) { if (at.nextSibling !== e) at.after(e); at = e; }
    head.main.hidden = !a.some((x) => !hid(x)); head.fixed.hidden = !z.some((x) => !hid(x)); for (const x of LIST) btn[x.id].hidden = s.off.includes(x.id);
    const pick = (l) => l.map((x) => '.mn-side #nav-' + x).join(','), no = LIST.map((m) => m.id).filter((x) => !s.phone.tabs.includes(x));
    css.textContent = '.mn-side .mn-nav[hidden],.mn-side .mn-sh[hidden]{display:none!important}' + (s.desk.hidden.length ? '@media(min-width:641px){' + pick(s.desk.hidden) + '{display:none}}' : '') + '@media(max-width:640px){' + pick(no) + '{display:none!important}' + s.phone.tabs.map((x, i) => '#nav-' + x + '{order:' + (i + 1) + '}').join('') + '}';
    window.dispatchEvent(new Event('resize'));
  }
  const save = (key, v) => { ST.set('nav.' + key, v); apply(); document.dispatchEvent(new CustomEvent('mn:nav')); };
  const EYE = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2.500 12S6 5.500 12 5.500 21.500 12 21.500 12 18 18.500 12 18.500 2.500 12 2.500 12z"></path><circle cx="12" cy="12" r="3"></circle><path class="sl" d="M4 20L20 4"></path></svg>';
  window.ArnakModules = { EYE, LIST, GLOW: BLUE, MAX, MIN, HOME, resolve, state, apply, save, get: (id) => by.get(id) || {}, active: (id) => id === 'explore' || (by.has(id) && !state().off.includes(id)), phone: () => state().phone, onPhone: (id) => !by.has(id) || by.get(id).phone !== 'off' };
  apply(); if (ST.ready) ST.ready.then(apply); if (ST.onChange) ST.onChange(apply);
})();

;
/* ---------- settings: every personal choice in one list ----------
   A setting = one line in DEFS: where it is kept, its default, and what counts as valid. Anything missing or broken falls back to the default,
   so an older saved state keeps working. Names of settings that existed before ('ui', 'privacy') are unchanged.
   Assumptions here reach the fund simulation only. Nothing in this file can write to the sheet. */
(function () {
  'use strict';
  const ST = window.ArnakState, phone = matchMedia('(max-width:640px)'), dev = () => (phone.matches ? 'phone' : 'desk'), num = (max) => (v) => typeof v === 'number' && v >= 0 && v <= max;
  const one = (...a) => (v) => a.includes(v), yes = (v) => typeof v === 'boolean', page = (v) => typeof v === 'string' && window.ArnakModules.active(v), NO = Symbol();
  const DEFS = {
    'start.desk': { def: 'summary', ok: page }, 'start.phone': { def: 'summary', ok: (v) => page(v) && window.ArnakModules.onPhone(v) },
    'privacy.desk': { key: 'privacy', def: false, ok: yes }, 'privacy.phone': { def: false, ok: yes },
    calm: { def: false, ok: yes },
    /* an older alternative look. No switch any more; a saved choice still works, and resetting the general settings clears it */
    look: { key: 'ui', def: '', ok: one('', 'sc') },
    'inv.fund': { def: 'hedged', ok: (v) => window.ArnakPerfModel.FUNDS.some((f) => f.key === v) }, 'inv.range': { def: '1y', ok: one('5d', '1m', '6m', 'ytd', '1y', 'all') }, 'inv.unit': { def: 'ils', ok: one('ils', 'pct') },
    /* the investment book: shown in ('' = the currency of the Sheet), which of the two returns, funds compared at once (null = the first of the list), and funds the owner added */
    'inv.base': { def: '', ok: (v) => typeof v === 'string' && /^([A-Z]{3})?$/.test(v) }, 'inv.measure': { def: 'inv', ok: one('inv', 'own') }, 'inv.funds': { def: null, ok: (v) => Array.isArray(v) && v.length <= 3 && v.every((x) => typeof x === 'string') },
    /* securities whose price history the owner confirmed although it doesn't fit what was paid */
    'inv.sure': { def: null, ok: (v) => Array.isArray(v) && v.length <= 200 && v.every((x) => typeof x === 'string') },
    'inv.ownFunds': { def: null, ok: (v) => Array.isArray(v) && v.length <= 20 && v.every((f) => f && /^[A-Z0-9][A-Z0-9.:_\-]{0,39}$/.test(f.symbol) && /^[A-Z]{3}$/.test(f.currency) && /^(reinvested|paid)$/.test(f.dividends)) },
    /* null = automatic: the private file first, then what the ledger shows was usually paid */
    'sim.taxRate': { def: null, ok: num(0.6) }, 'sim.fx': { def: null, ok: num(0.2) }, 'sim.trade': { def: null, ok: num(1000) }, 'sim.buy': { def: null, ok: num(0.2) }, 'sim.sell': { def: null, ok: num(0.2) },
  };
  const full = (id) => (DEFS[id] ? id : id + '.' + dev()), key = (id) => DEFS[id].key || id;
  const get = (id) => { id = full(id); const d = DEFS[id], v = ST.get(key(id), NO); return v !== NO && v !== null && d.ok(v) ? v : d.def; };
  const set = (id, v) => { id = full(id); const d = DEFS[id]; if (v !== null && !d.ok(v)) return false; ST.set(key(id), v === d.def ? (d.key ? v : null) : v); paint(); document.dispatchEvent(new CustomEvent('mn:settings', { detail: id })); return true; };
  /* what the simulation uses: the private file, with the owner's choices on top (a choice covers every fund) */
  function compare() {
    const base = JSON.parse(JSON.stringify((window.ARNAK_ME || {}).compare || {})), C = base.costs = base.costs || {}, t = get('sim.taxRate'); if (t !== null) base.taxRate = t;
    for (const k of ['fx', 'trade', 'buy', 'sell']) { const v = get('sim.' + k); if (v === null) continue; for (const f in C) if (C[f] && typeof C[f] === 'object') delete C[f][k]; C[k] = v; }
    return base;
  }
  const H = document.documentElement, paint = () => { H.classList.toggle('mn-privacy', get('privacy')); H.classList.toggle('mn-calm', get('calm')); };
  /* "less motion" answers every place that already asks the device */
  const real = window.matchMedia.bind(window); window.matchMedia = (q) => { const m = real(q); if (!/prefers-reduced-motion/.test(q)) return m; const no = /no-preference/.test(q); return { media: q, get matches() { return get('calm') ? !no : m.matches; }, addEventListener: (...a) => m.addEventListener(...a), removeEventListener: (...a) => m.removeEventListener(...a) }; };
  /* the language was changed on another device */
  if (ST.onChange) ST.onChange(() => window.ArnakText.follow());
  paint(); if (ST.onChange) ST.onChange(paint); phone.addEventListener('change', paint);
  window.ArnakSettings = { DEFS, def: (id) => DEFS[full(id)].def, get, set, compare, dev, deviceCalm: () => real('(prefers-reduced-motion: reduce)').matches };
})();
