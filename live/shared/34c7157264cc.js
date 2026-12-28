/* Arnak's own small data engine (replaces the old dashboard runtime).
   It reads each tab of the Money Tracker sheet through the platform
   (window.ArnakPlatform, see docs/platform.md), turns the answers into rows with the page's loaders, works out the
   page's calculations, and redraws whatever is on screen. */
(function () {
  const DS = {
    transactions: 'Transactions!A:H', income: 'Income!A:E', bank: 'Bank!A:H', upcoming: 'Upcoming!A:G',
    subscriptions: 'Subscriptions!A:G', insurance: 'Insurance!A:E', investments: 'Investments!A:G',
    live_prices: 'Live prices!A:I', lots: 'Lots!A:H', portfolio_history: 'Portfolio history!A:B',
    price_history: 'Price history!A:E', pension_history: 'Pension history!A:D', watchlist: 'Watchlist!A:AA', alert_cfg: `'Alert settings'!A1:B6`, health: 'Health!A:I', st_log: 'Statements!A:D', fund_prices: `'Fund prices'!A:G`,
    ledger: 'Ledger!A:Q', earlier: 'Earlier history!A:E', st_positions: 'Statement positions!A:K', market: 'Market data!A:ZZ', quotes: 'Market data!P1:S200', registry: 'Holdings!A:H',
  };
  /* the investment book: read only when the owner uses it (ARNAK_ME.book). Otherwise the tabs count as ones the owner doesn't have */
  const BOOK = { b_accounts: 'Accounts!A:M', b_activity: 'Activity!A:Z', b_positions: 'Positions!A:Z', b_securities: 'Securities!A:Z', b_rates: 'Rates!A:Z', b_prices: 'Prices!A:ZZ', b_debts: 'Debts!A:K', b_imports: 'Imports!A:Z' };
  if (window.ARNAK_ME && window.ARNAK_ME.book) Object.assign(DS, BOOK);
  const EXTRA = new Set(['registry', 'quotes', 'st_log', 'fund_prices']);
  const ANS = {}, ERR = {}, STAMP = {}, JOIN = {}, loaders = {}, calcs = {}, draws = {}, cache = {}, dataFns = [];
  const READ = {}, NONE = [], KEEP = {};                                                // what was worked out last time and from what: one tab arriving doesn't work out all the others again
  let P = {}, booted = false, queued = false;

  /* soft: inputs a calculation or a joined list can do without. One that couldn't be loaded reaches it as null, and takes nothing else down with it */
  const inputs = (o) => o.inputs.map((x) => { const r = compute(x); return (o.soft || []).includes(x) && r.status !== 'ok' && r.status !== 'loading' ? { status: 'ok', data: null } : r; });
  /* a calculation marked pure depends on its inputs alone (no date, no picked month): the same inputs give the answer it gave. pure: 'day' = on its inputs and on what day it is */
  function kept(id, ins) { if (calcs[id].pure === 'day') ins = [...ins, $today()]; const k = KEEP[id]; if (k && k.ins.every((x, i) => x === ins[i])) return k.data; const data = calcs[id].fn(...ins); KEEP[id] = { ins, data }; return data; }
  function compute(id) {
    if (id in cache) return cache[id];
    let out;
    try {
      if (calcs[id]) {
        const ins = inputs(calcs[id]);
        const bad = ins.find((x) => x.status !== 'ok');
        out = bad ? { status: bad.status === 'loading' ? 'loading' : bad.status, data: null, message: bad.message }
          : { status: 'ok', data: calcs[id].pure ? kept(id, ins.map((x) => x.data)) : calcs[id].fn(...ins.map((x) => x.data)) };
      } else if (BOOK[id] && !DS[id]) out = { status: 'ok', data: NONE, columns: [], absent: true };
      else if (loaders[id] || DS[id]) {
        if (ERR[id] === 'no_tab' && !(id in ANS)) out = { status: 'ok', data: NONE, columns: [], absent: true };                           // the owner doesn't have this tab: nothing is missing
        else if (ERR[id] && !(id in ANS) && ERR[id] !== 'no_platform' && EXTRA.has(id)) out = { status: 'ok', data: [], columns: [] };      // optional tabs: the page works without them
        else if (ERR[id] && !(id in ANS)) out = { status: 'error', data: [], message: ERR[id] };
        else if (!(id in ANS)) out = { status: 'loading', data: [] };
        else if (loaders[id]) { if (!READ[id] || READ[id].from !== ANS[id]) READ[id] = { from: ANS[id], r: loaders[id].fn({ answer: ANS[id] }) }; const r = READ[id].r; out = { status: 'ok', data: r.rows || r, columns: r.columns }; }
        else {
          const v = window.mnValues(ANS[id]), head = v[0] || [];
          out = { status: 'ok', data: v.slice(1).map((r) => Object.fromEntries(head.map((h, i) => [h, r[i] ?? null]))), columns: head };
        }
        out.refreshing = false; out.storedAt = STAMP[id] || null;
        /* rows of another tab that belong in this list too (core/cash.js) */
        if (JOIN[id] && out.status === 'ok') { const ins = inputs(JOIN[id]), bad = ins.find((x) => x.status !== 'ok'), k = [out.data, ...ins.map((x) => x.data)], was = KEEP['+' + id]; if (bad) out = { status: bad.status, data: [], message: bad.message }; else { if (!was || !k.every((x, i) => x === was.k[i])) KEEP['+' + id] = { k, data: JOIN[id].fn(...k) }; out = { ...out, data: KEEP['+' + id].data }; } }
      } else out = { status: 'missing', data: [] };
    } catch (e) {
      console.warn('[arnak] ' + id, e);
      out = { status: 'error', data: calcs[id] ? null : [], message: e.message };
    }
    cache[id] = out;
    return out;
  }

  function runDraw(name) {
    const f = draws[name];
    if (!f) return;
    document.querySelectorAll('[data-draw="' + name + '"]').forEach((el) => {
      if (el.closest('[hidden]') && name !== 'moves_empty' && !el.closest('#alerts')) return;
      try {
        if (typeof f === 'function') f(el);
        else { if (!el.__made) el.__made = f.mount(el); if (f.update) f.update(el, el.__made); }
      } catch (e) { console.warn('[arnak] draw ' + name, e); }
    });
  }
  function runAll() {
    queued = false;
    Object.keys(draws).forEach(runDraw);
    dataFns.forEach((fn) => { try { fn(); } catch (e) { console.warn('[arnak] onData', e); } });
    if (window.ArnakStatus) window.ArnakStatus.update();
  }
  function schedule() { if (!booted || queued) return; queued = true; requestAnimationFrame(runAll); }
  function invalidate() { for (const k in cache) delete cache[k]; schedule(); }

  window.dash = {
    loader: (id, o) => { loaders[id] = o; },
    calc: (id, o) => { calcs[id] = o; },
    data: (id) => compute(id),
    join: (id, o) => { JOIN[id] = o; },
    draw: (name, fn) => { if (fn === undefined) { runDraw(name); return; } draws[name] = fn; if (booted) runDraw(name); },
    onData: (fn) => { dataFns.push(fn); if (booted) fn(); },
    params: () => P,
    setParams: (o) => { P = Object.assign({}, P, o); invalidate(); },
    resetParams: () => { P = {}; invalidate(); },
    setLink: (name) => { try { if (/^[A-Za-z0-9-]+$/.test(name)) history.replaceState(null, '', '#' + name); } catch (e) {} },
    refresh: (id) => { if (window.ArnakData) window.ArnakData.refresh(id); },
    colors: ['#EE5F1E', '#4FA3FF', '#A64DFF', '#3DD68C', '#F5B14C', '#FF6B8A'],
  };

  /* ---------- live data from the sheet ---------- */
  const unsub = {};
  let sheets = null;
  const took = (id, rows, at) => { ANS[id] = { values: rows }; delete ERR[id]; if (rows.length) noted(id); STAMP[id] = at || Date.now(); invalidate(); };
  /* a tab this device has read before and now can't find was renamed or deleted: that is a failure, not 'the owner has none' */
  const SEEN = 'arnak.tabs', tab = (id) => DS[id].split('!')[0].replace(/'/g, ''), seen = () => { try { return JSON.parse(localStorage.getItem(SEEN) || '[]'); } catch (e) { return []; } };
  const noted = (id) => { try { const s = seen(); if (!s.includes(tab(id))) localStorage.setItem(SEEN, JSON.stringify([...s, tab(id)])); } catch (e) { /* private window */ } };
  const missed = (id, e) => { if (e.lost) delete ANS[id]; ERR[id] = e.code === 'no_tab' && seen().includes(tab(id)) ? 'failed' : e.code || 'failed'; invalidate(); };
  function watch(id) {
    if (unsub[id]) unsub[id]();
    unsub[id] = sheets.watch(DS[id], { data: (rows, at) => took(id, rows, at), error: (e) => missed(id, e) });
  }
  window.ArnakData = {
    sources: DS, answers: ANS, errors: ERR, stamps: STAMP,
    async start() {
      sheets = await window.ArnakPlatform.sheets().catch(() => null);
      if (!sheets) { Object.keys(DS).forEach((id) => { ERR[id] = 'no_platform'; }); invalidate(); return; }
      Object.keys(DS).forEach(watch);
    },
    /* one direct read, from a click: asks for access if needed, then live updates resume */
    async retry() {
      if (!sheets) return;
      const ids = Object.keys(DS).filter((id) => ERR[id] || !(id in ANS));
      for (const id of ids.length ? ids : Object.keys(DS)) {
        try { const r = await sheets.read(DS[id], { keep: true }); took(id, r.rows, r.at); } catch (e) { missed(id, e); if (e.lost) break; }
      }
      Object.keys(DS).forEach(watch);
    },
    /* one fresh read of any range (the watchlist's 2-year chart) */
    async read(range) { if (!sheets) throw new Error('no_platform'); return (await sheets.read(range)).rows; },
    /* one write to the sheet (watchlist add/remove), from a click */
    async write(range, values) { if (!sheets) throw new Error('no_platform'); return sheets.write(range, values); },
    /* rows added below the last one, for an import. Never changes a row that is there */
    async append(range, values) { if (!sheets) throw new Error('no_platform'); if (!sheets.append) throw new Error('unavailable'); return sheets.append(range, values); },
    /* what this home of the app can do besides reading and writing: 'append'. Known before the Sheet answers, because the toolbar and the menus are built at once */
    can: (what) => (window.ArnakPlatform.has || []).includes(what),
    refresh(id) { if (sheets) sheets.refresh(DS[id]); },
    /* rows as the page sees them, for the Ask Claude panel */
    rows: (id) => compute(id),
    boot() {
      booted = true;
      runAll();
      let t = 0;
      window.addEventListener('resize', () => { clearTimeout(t); t = setTimeout(schedule, 150); });
      document.addEventListener('click', (e) => { if (e.target.closest && e.target.closest('.mn-nav,[data-go]')) setTimeout(schedule, 0); }); document.addEventListener('mn:go', schedule);          // however a page is opened, also by a button on another one, it is drawn
      this.start();
    },
  };
})();

;
/* ---------- ArnakState: personal choices (settings, menu, layouts, dismissed alerts, last visit) ----------
   Kept by the platform (ArnakPlatform.choices), with a local copy as a fallback. One document, many keys, several open devices:
   - only the keys that changed are written, so a device never puts back old values of the others;
   - a key changed here stays marked until the database has it, also across a reload, and until then the remote value doesn't replace it;
   - changes made on another device arrive while the app is open;
   - what the owner typed on an added screen, and hidden alerts, are joined piece by piece: a part of a loan added on another device stays when this one saves its own. */
(function () {
  const LS = 'arnak.state', LS2 = 'arnak.state.unsaved', DAY = 864e5, plain = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
  const read = (k) => { try { const v = JSON.parse(localStorage.getItem(k) || '{}'); return plain(v) ? v : {}; } catch (e) { return {}; } }, keep = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
  const lost = (a, b) => plain(a) && plain(b) && Object.keys(a).some((k) => !(k in b) || lost(a[k], b[k]));      // does b miss a name that a has, at any depth?
  const own = (o) => Object.fromEntries(Object.entries(o).filter(([k]) => !k.startsWith('x.')));          // what the owner typed on an added screen (a loan, a goal) is money: only the account keeps it, never the device
  let cache = own(read(LS)), known = {}, ref = null, busy = false, again = false, first = true, settled = false, names = null;                         // names: does the database keep a key with dots ('layout.bank.v1') as one name? Checked at the first save
  /* the same thing changed on two devices. base: what both began with. A piece only one of them changed is taken from that one; the same piece changed by both is taken from this device; what one changed stays, also when the other removed it.
     A piece of a list is known by its id, never by its name or its place. One from before there were ids has the same id on every device: it is made of what is in it */
  const joins = (k) => k.startsWith('x.') || k === 'dismissed' || k === 'setup', sorted = (v) => (Array.isArray(v) ? v.map(sorted) : plain(v) ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, sorted(v[k])])) : v), text = (v) => JSON.stringify(sorted(v === undefined ? null : v)), same = (a, b) => text(a) === text(b), copy = (v) => (v === undefined ? v : JSON.parse(JSON.stringify(v)));
  const pieces = (list) => { const seen = {}; return (list || []).map((x) => { if (!plain(x) || x.id) return x; const t = text(x); let h = 7; for (let i = 0; i < t.length; i++) h = (h * 31 + t.charCodeAt(i)) >>> 0; const n = (seen[t] = (seen[t] || 0) + 1); return { ...x, id: 'o' + h.toString(36) + (n > 1 ? '-' + n : '') }; }); };
  const PAIRS = [[['from', 'to'], []], [['account', 'saved'], ['at']]];                                      // fields that only mean something together
  function join(base, mine, theirs, went) {
    if (same(mine, theirs) || same(theirs, base)) return mine; if (same(mine, base)) return theirs;
    if (Array.isArray(mine) && Array.isArray(theirs)) {
      const key = (x) => (plain(x) ? x.id : text(x)), map = (l) => new Map(pieces(Array.isArray(l) ? l : []).map((x) => [key(x), x])), b = map(base), m = map(mine), t = map(theirs), w = map(went), out = [];
      for (const k of new Set([...b.keys(), ...t.keys(), ...m.keys()])) {
        const was = b.get(k) ?? (m.has(k) && t.has(k) ? w.get(k) : undefined), i = m.get(k), o = t.get(k);          // went: what this device sent without an answer. If the others have it too, it did arrive
        if (i !== undefined && o !== undefined) out.push(join(was, i, o)); else if (was === undefined) out.push(i ?? o); else { const left = i ?? o; if (left !== undefined && !same(left, was)) out.push(left); }
      }
      return out;
    }
    if (plain(mine) && plain(theirs)) {
      const b = plain(base) ? base : {}, g = plain(went) ? went : {}, out = {}; for (const k of new Set([...Object.keys(theirs), ...Object.keys(mine)])) { const v = join(b[k], mine[k], theirs[k], g[k]); if (v !== undefined) out[k] = v; }
      for (const [p, also] of PAIRS) if (p.every((k) => k in mine && k in theirs)) { const from = p.some((k) => !same(mine[k], b[k])) ? mine : theirs; for (const k of [...p, ...also]) if (k in from) out[k] = from[k]; } return out;
    }
    return mine === undefined ? theirs : mine;
  }
  const began = {}, sent = {};                                            // key → what it was when this device began to change it, and what this device sent last
  const unsaved = read(LS2), subs = [];                                   // key → when it was changed here. Older than a day: another device may have moved on, so it no longer wins
  for (const k in unsaved) if (!(Date.now() - unsaved[k] < DAY) || !(k in cache)) delete unsaved[k];
  const tell = () => subs.forEach((f) => { try { f(); } catch (e) {} });
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  /* for the settings screens: saved | saving | failed (kept on this device, not in the account) | local (there is no account storage here) */
  const heard = [], status = () => (!Object.keys(unsaved).length ? 'saved' : busy || !settled ? 'saving' : ref ? 'failed' : 'local'), report = () => { const s = status(); heard.forEach((f) => { try { f(s); } catch (e) {} }); };

  /* one write at a time; whatever changes meanwhile goes out in the next one */
  async function flush() {
    if (busy || !ref || first) { again = busy; report(); return; } busy = true; report();
    let late = 0; for (let tries = 0; Object.keys(unsaved).length && (tries < 3 || again);) {
      if (tries >= 3) tries = 0; again = false;                                   // asked again meanwhile (a new change, or the connection is back): start over instead of giving up
      /* another device may have saved the same thing since this one last heard: that is read first */
      if (Object.keys(unsaved).some(joins)) { let s; try { s = await (ref.fresh || ref.get).call(ref); } catch (e) { tries++; await wait(400 + Math.random() * 800); continue; } if (s && !(s.metadata && (s.metadata.fromCache || s.metadata.hasPendingWrites))) { const was = JSON.stringify(cache); cache = theirs(s.exists ? s.data() || {} : {}); keep(LS, own(cache)); if (JSON.stringify(cache) !== was) tell(); } }
      const mark = { ...unsaved }, body = JSON.parse(JSON.stringify(Object.fromEntries(Object.keys(mark).map((k) => [k, cache[k] === undefined ? null : cache[k]]))));
      for (const k in body) if (joins(k)) sent[k] = body[k];
      /* what the database should still hold for them. A home that can compare refuses the save when another device was a moment earlier; after a few times it is saved anyway */
      const was = late < 5 ? Object.fromEntries(Object.keys(body).filter(joins).map((k) => [k, JSON.stringify(known[k] === undefined ? null : known[k])])) : {}, more = Object.keys(was).length ? [was] : [];
      try {
        /* a merge can add to a stored object but not take names out of it: such an object is emptied first */
        const less = Object.keys(body).filter((k) => lost(known[k], body[k]));
        if (names === false) { const s = await ref.get(); if (s.metadata && s.metadata.fromCache) break; await ref.set({ ...(s.exists ? s.data() : {}), ...body }); }
        else {
        if (less.length) await ref.update(Object.fromEntries(less.map((k) => [k, null])), ...more);
        await ref.update(body, ...(less.length ? [] : more));
        const dot = names === null && Object.keys(body).find((k) => k.includes('.') && body[k] !== null);
        if (dot) { const s = await ref.get(); if (!(s.metadata && s.metadata.fromCache)) { names = dot in (s.data() || {}); if (!names) continue; } }
        }
        known = { ...known, ...body }; tries = 0;
        for (const k in mark) if (unsaved[k] === mark[k]) delete unsaved[k]; else if (joins(k)) began[k] = body[k]; for (const k in body) delete sent[k]; keep(LS2, unsaved);
      } catch (e) {
        if (e && e.code === 'behind') { for (const k in body) delete sent[k]; late++; continue; }
        tries++;
        if (e && e.code === 'invalid_argument') { const s = await ref.get().catch(() => null); if (s && !s.exists && !(s.metadata && s.metadata.fromCache)) { await ref.set(JSON.parse(JSON.stringify(cache))).catch(() => {}); continue; } break; }      // the very first save
        if (e && ['revoked', 'not_granted', 'capability_disabled', 'quota_exceeded'].includes(e.code)) break;
        await wait(400 + Math.random() * 800);
      }
    }
    busy = false; report();
  }
  let stamp = 0;
  const set = (k, v) => { if (joins(k) && !(k in unsaved)) { began[k] = copy(first && cache[k] != null ? cache[k] : known[k]); delete sent[k]; } cache = { ...cache, [k]: v }; unsaved[k] = stamp = Math.max(Date.now(), stamp + 1); keep(LS, own(cache)); keep(LS2, unsaved); flush(); };

  /* what the database holds, with what this device still has to save */
  function theirs(remote) {
    const next = { ...cache }; known = copy(remote);
    for (const k in remote) if (!(k in unsaved)) next[k] = known[k]; else if (joins(k) && known[k] != null) { next[k] = join(k in sent && same(known[k], sent[k]) ? sent[k] : began[k], cache[k], known[k], sent[k]); began[k] = copy(known[k]); delete sent[k]; }
    return next;
  }
  /* what the database holds → the page. The first time, what was dismissed or greeted on either side adds up, so an X never comes back */
  function arrive(snap) {
    if (!snap || (snap.metadata && (snap.metadata.fromCache || snap.metadata.hasPendingWrites))) return false;
    const remote = snap.exists ? snap.data() || {} : {}, was = JSON.stringify(cache), next = theirs(remote);
    if (first) {
      const add = (k, v, had) => { if (JSON.stringify(v) !== JSON.stringify(had)) { next[k] = v; unsaved[k] = stamp = Math.max(Date.now(), stamp + 1); } };
      add('dismissed', [...new Set([].concat(remote.dismissed || [], cache.dismissed || []))], remote.dismissed || []); add('greetSeen', { ...(cache.greetSeen || {}), ...(remote.greetSeen || {}) }, remote.greetSeen || {});
      if ((cache.greetLast || '') > (remote.greetLast || '')) add('greetLast', cache.greetLast, remote.greetLast);
      for (const k in cache) if (!(k in remote) && cache[k] != null) add(k, cache[k]);
    }
    first = false; cache = next; keep(LS, own(cache)); keep(LS2, unsaved); if (JSON.stringify(cache) !== was) tell(); flush(); return true;
  }

  /* asked by the owner after a failed save */
  const retry = async () => { if (ref && first) { settled = false; report(); arrive(await Promise.race([ref.get(), wait(8000).then(() => null)]).catch(() => null)); settled = true; } await flush(); };

  const S = { status, onStatus: (f) => { heard.push(f); }, retry, get: (k, d) => (cache[k] != null ? cache[k] : d), set, onChange: (f) => { subs.push(f); }, saved: () => !Object.keys(unsaved).length, waiting: () => Object.keys(unsaved), pieces };
  S.ready = (async () => {
    ref = await window.ArnakPlatform.choices().catch(() => null); if (!ref) return;
    arrive(await Promise.race([ref.get(), wait(8000).then(() => null)]).catch(() => null));
    if (ref.onSnapshot) ref.onSnapshot(arrive, () => {});
  })().finally(() => { settled = true; report(); });
  window.ArnakState = S;
})();

;
/* The words of the first setup and of the first dashboard, in both languages. In a file of their own because the setup is shown before the app itself has arrived. */
window.ARNAK_SETUP_TEXT = {
  en: { self: 'English',
    welcome: 'Welcome to Arnak', welcomeS: 'Arnak is Hebrew for wallet. This one is yours alone.', f1: 'Your data stays in your own Google Sheet', f2: 'No Arnak account, no Arnak server', f3: 'Never asks for a bank password',
    start: 'Set up Arnak', tour: 'Look around with sample data', back: 'Back', next: 'Continue', skip: 'Skip setup', save: 'Save', close: 'Close', cancel: 'Cancel',
    resumeH: 'Welcome back', resume: 'Continue where you left off', over: 'Start over', kept: 'Your answers so far were saved.', stepOf: 'Step {a} of {b}',
    youH: 'Who does this wallet belong to?', name: 'What should Arnak call you?', nameP: 'Your name', country: 'Country', cur: 'Main currency', lang: 'Language', s1: 'Call me', s2: 'I live in', s3: 'and count my money in', s4: '.',
    lockCur: 'Can’t be changed: your Sheet already holds amounts.', reopen: 'After a new country or currency, Arnak opens again.', reopenLand: 'After a new country, Arnak opens again.',
    trackH: 'What goes in your wallet?', trackS: 'Your menu and dashboard follow what you pick.', later: 'You can change this at any time in Settings.', tracked: 'What you track',
    bank: 'Bank accounts', cards: 'Credit cards', invest: 'Investments', savings: 'Savings', pension: 'Pension', loans: 'Loans', subs: 'Subscriptions', ins: 'Insurance',
    miyH: 'What could you add later?', today: 'In Arnak today', todayS: 'Reorder the menu, move cards, hide amounts', hide: 'Hide amounts until I tap the eye', ai: 'More screens', aiS: 'Save one, and it waits for you on your dashboard. Some you add with one button, others your own AI builds.', noai: 'Without an AI, Arnak works with balances you type in.', saved: 'Saved', saveIdea: 'Save idea', notYet: 'Not in Arnak yet',
    dataH: 'How would you like to start?', imp: 'Let your AI add your data', impS: 'It reads your bank, card or broker documents', man: 'Type in a balance', manS: 'One account is enough to begin', demo: 'Explore with sample data', demoS: 'An invented household. Nothing is written to your Sheet.', empty: 'Start with an empty dashboard', emptyS: 'Add your data whenever you like',
    ownH: 'Your Arnak is ready', ownS: 'This Sheet already holds your data. Only a few basics are missing.', o1: 'Every tab and row stays as it is', o2: 'All your pages are shown', o3: 'Your automations keep working', openA: 'Open Arnak',
    opening: 'Opening your Arnak', failed: 'That wasn\'t saved. Check the connection and try again.',
    nwSo: 'Net worth so far', of: '{a} of {b} added', add: 'Add', worth0: 'Starts with your first balance', noBuy: 'Purchases show up here after your first card statement.', noInc: 'After your first bank statement', noExp: 'After your first card statement', noFlow: 'Money in and out, month by month, after your first statements.',
    steps: 'Next steps', hideSteps: 'Hide', nTrack: 'Choose what to track', nBank: 'Add a bank statement', nCards: 'Add a card statement', nInvest: 'Add a broker statement', nSavings: 'Add your savings balance', nPension: 'Add your pension balance', nLoans: 'Add a loan balance', nPhone: 'Open Arnak on your phone', nIdea: 'Screen: {x}', done: 'Done',
    demoBar: 'You are looking at sample data', own: 'Start with my own', demoStop: 'This is sample data. Nothing is written to your Sheet.',
    manH: 'Add a balance', kind: 'Kind', accName: 'Name', bal: 'Balance today', owed: 'Still owed today', bad: 'Enter an amount, such as 1,250', badName: 'Give it a name', nameUsed: 'That name is already used', gone: 'This account is no longer open. Close this window and try again.', wait: 'Saving…', update: 'Same name: the balance is updated.', readBad: 'The Sheet couldn\'t be read. Try again in a moment.', dName: { bank: 'Checking account', savings: 'Savings', invest: 'Brokerage', pension: 'Pension', loans: 'Loan' },
    sameH: 'Is it the same account?', sameS: 'You typed a balance for this earlier. The same money must not count twice.', same: '{x}: it is the same', other: 'No, it is another account',
    promptH: 'Give this to your AI', promptS: 'For an AI that can work with your Arnak files. It asks you before it builds.', copy: 'Copy the prompt', copied: 'Copied', selected: 'Selected: copy it now', phoneH: 'Arnak on your phone', phoneS: 'Scan the code, sign in to Google, then add the page to your Home Screen.', copyLink: 'Copy the link',
    setH: 'Profile', editMe: 'Edit profile', 
    sample: ['Greenleaf Market', 'Juniper Coffee', 'Redwood Fuel', 'Lantern Books', 'Maple Street Kitchen', 'Clover Pharmacy', 'Cedar Outfitters', 'Riverside Power', 'The Daily Ledger', 'Tideline Music', 'Cloudberry Storage', 'Harbor Design Studio', 'Workshop fees', 'Rent', 'Balance check', 'Northway World Index', 'Greenleaf Foods', 'Harbor Rail', 'Checking account', 'Pinecrest home insurance', 'Pinecrest car insurance', 'Rainy day savings', 'Northway brokerage', 'Lakeside pension', 'Car loan'],
  },
  he: { self: 'עברית',
    welcome: 'ברוכים הבאים לארנק', welcomeS: 'כל הכסף שלך במקום אחד, וברשותך בלבד.', f1: 'הנתונים נשמרים ב-Google Sheet שלך', f2: 'בלי חשבון בארנק ובלי שרת של ארנק', f3: 'ארנק לא מבקש סיסמה לבנק',
    start: 'מתחילים', tour: 'סיור עם נתוני הדגמה', back: 'חזרה', next: 'המשך', skip: 'דילוג', save: 'שמירה', close: 'סגירה', cancel: 'ביטול',
    resumeH: 'טוב לראות אותך שוב', resume: 'המשך מהמקום שבו עצרת', over: 'התחלה מחדש', kept: 'התשובות שלך נשמרו.', stepOf: 'שלב {a} מתוך {b}',
    youH: 'של מי הארנק הזה?', name: 'איך לקרוא לך?', nameP: 'השם שלך', country: 'מדינה', cur: 'מטבע ראשי', lang: 'שפה', s1: 'קוראים לי', s2: 'המדינה שלי היא', s3: 'והמטבע הראשי שלי הוא', s4: '.',
    lockCur: 'אי אפשר לשנות, כי בגיליון כבר רשומים סכומים.', reopen: 'אחרי שינוי מדינה או מטבע, Arnak נפתח מחדש.', reopenLand: 'אחרי שינוי מדינה, Arnak נפתח מחדש.',
    trackH: 'מה נכנס לארנק?', trackS: 'התפריט והמסך הראשי יותאמו לבחירה שלך.', later: 'אפשר לשנות בכל רגע בהגדרות.', tracked: 'מה נכנס לארנק',
    bank: 'חשבונות בנק', cards: 'כרטיסי אשראי', invest: 'השקעות', savings: 'חסכונות', pension: 'פנסיה', loans: 'הלוואות', subs: 'מנויים', ins: 'ביטוחים',
    miyH: 'מה אפשר יהיה להוסיף?', today: 'כבר קיים בארנק', todayS: 'סידור התפריט, הזזת כרטיסים והסתרת סכומים', hide: 'הסתרת סכומים עד ללחיצה על העין', ai: 'מסכים נוספים', aiS: 'אפשר לשמור מסך, והוא יחכה לך במסך הראשי. חלק מהמסכים מוסיפים בלחיצה, ואחרים נבנים בעזרת ה-AI שלך.', noai: 'גם בלי AI אפשר להשתמש בארנק, עם יתרות שמקלידים.', saved: 'נשמר', saveIdea: 'שמירת הרעיון', notYet: 'עדיין לא בארנק',
    dataH: 'איך מתחילים?', imp: 'לתת ל-AI להוסיף נתונים', impS: 'הוא קורא מסמכים מהבנק, מחברת האשראי או מהברוקר', man: 'הזנת יתרה', manS: 'מספיק חשבון אחד כדי להתחיל', demo: 'סיור עם נתוני הדגמה', demoS: 'משק בית בדיוני. שום דבר לא נכתב לגיליון שלך.', empty: 'התחלה ממסך ריק', emptyS: 'אפשר להוסיף נתונים מתי שנוח',
    ownH: 'הארנק שלך מוכן', ownS: 'הנתונים שלך כבר בגיליון. חסרים רק כמה פרטים בסיסיים.', o1: 'כל הלשוניות והשורות נשארות כמו שהן', o2: 'כל העמודים מוצגים', o3: 'האוטומציות ממשיכות לעבוד', openA: 'פתיחת הארנק',
    opening: 'הארנק שלך נפתח', failed: 'התשובות לא נשמרו. כדאי לבדוק את החיבור ולנסות שוב.',
    nwSo: 'שווי כולל עד כה', of: 'נוספו {a} מתוך {b}', add: 'הוספה', worth0: 'מתחיל מהיתרה הראשונה', noBuy: 'הקניות יופיעו כאן אחרי פירוט האשראי הראשון.', noInc: 'אחרי הוספת תנועות מהבנק', noExp: 'אחרי הוספת פירוט אשראי', noFlow: 'כמה נכנס וכמה יצא בכל חודש, אחרי הנתונים הראשונים.',
    steps: 'הצעדים הבאים', hideSteps: 'הסתרה', nTrack: 'בחירה מה לראות בארנק', nBank: 'הוספת תנועות מהבנק', nCards: 'הוספת פירוט אשראי', nInvest: 'הוספת דוח מהברוקר', nSavings: 'הוספת יתרת החיסכון', nPension: 'הוספת יתרת הפנסיה', nLoans: 'הוספת יתרת הלוואה', nPhone: 'פתיחת ארנק בטלפון', nIdea: 'מסך: {x}', done: 'בוצע',
    demoBar: 'אלה נתוני הדגמה', own: 'מעבר לנתונים שלי', demoStop: 'אלה נתוני הדגמה. שום דבר לא נכתב לגיליון שלך.',
    manH: 'הוספת יתרה', kind: 'סוג', accName: 'שם', bal: 'יתרה נכון להיום', owed: 'יתרת החוב נכון להיום', bad: 'יש להזין סכום, למשל 1,250', badName: 'יש להזין שם', nameUsed: 'השם הזה כבר בשימוש', gone: 'החשבון הזה כבר לא פתוח. סגרו את החלון ונסו שוב.', wait: 'שומר…', update: 'השם כבר קיים, ולכן היתרה תתעדכן.', readBad: 'לא הצלחנו לקרוא את הגיליון. אפשר לנסות שוב עוד רגע.', dName: { bank: 'חשבון עובר ושב', savings: 'חיסכון', invest: 'תיק השקעות', pension: 'פנסיה', loans: 'הלוואה' },
    sameH: 'זה אותו חשבון?', sameS: 'כבר הוזנה כאן יתרה באופן ידני. חשוב שאותו כסף לא ייספר פעמיים.', same: '{x}: אותו חשבון', other: 'לא, זה חשבון אחר',
    promptH: 'הנחיה מוכנה ל-AI שלך', promptS: 'מתאים ל-AI שיכול לעבוד עם קובצי הארנק שלך. לפני הבנייה הוא ישאל אותך מה חשוב לך.', copy: 'העתקת ההנחיה', copied: 'הועתק', selected: 'הטקסט מסומן, אפשר להעתיק', phoneH: 'ארנק בטלפון', phoneS: 'סורקים את הקוד, נכנסים לחשבון Google ומוסיפים את העמוד למסך הבית.', copyLink: 'העתקת הקישור',
    setH: 'פרופיל', editMe: 'עריכת הפרופיל', 
    sample: ['מרכול העלה', 'קפה ערער', 'תחנת דלק השדרה', 'ספרי הפנס', 'מטבח רחוב האלון', 'בית מרקחת תלתן', 'ציוד הארז', 'חשמל הנהר', 'עיתון הבוקר', 'מוזיקה בגאות', 'אחסון ענן פטל', 'סטודיו נמל', 'הרצאות וסדנאות', 'שכר דירה', 'בדיקת יתרה', 'נורת׳וויי מדד עולמי', 'מזון העלה', 'רכבות הנמל', 'חשבון עובר ושב', 'ביטוח אורן, דירה', 'ביטוח אורן, רכב', 'חיסכון ליום סגריר', 'חשבון מסחר נורת׳וויי', 'פנסיה שפת האגם', 'הלוואת רכב'],
  },
};
/* country → currency, for the first guess. The same list as in tools/arnak.mjs (a test compares them) */
window.ARNAK_COUNTRIES = { US: 'USD', CA: 'CAD', GB: 'GBP', IL: 'ILS', AU: 'AUD', NZ: 'NZD', CH: 'CHF', LI: 'CHF', SE: 'SEK', NO: 'NOK', DK: 'DKK', IS: 'ISK', PL: 'PLN', CZ: 'CZK', HU: 'HUF', RO: 'RON', TR: 'TRY', UA: 'UAH', JP: 'JPY', CN: 'CNY', HK: 'HKD', TW: 'TWD', KR: 'KRW', SG: 'SGD', IN: 'INR', TH: 'THB', MY: 'MYR', ID: 'IDR', PH: 'PHP', VN: 'VND', AE: 'AED', SA: 'SAR', QA: 'QAR', EG: 'EGP', ZA: 'ZAR', KE: 'KES', NG: 'NGN', BR: 'BRL', MX: 'MXN', AR: 'ARS', CL: 'CLP', CO: 'COP', PE: 'PEN', AT: 'EUR', BE: 'EUR', CY: 'EUR', DE: 'EUR', EE: 'EUR', ES: 'EUR', FI: 'EUR', FR: 'EUR', GR: 'EUR', HR: 'EUR', IE: 'EUR', IT: 'EUR', LT: 'EUR', LU: 'EUR', LV: 'EUR', MT: 'EUR', NL: 'EUR', PT: 'EUR', SI: 'EUR', SK: 'EUR' };

;
/* Five of the "Make It Yours" ideas, as the setup offers them. Written in docs/ideas/library.json, and only copied here: tests/onboarding.mjs says when the two differ. */
window.ARNAK_IDEAS = {
 "household": {
  "name": {
   "en": "Household",
   "he": "הוצאות משק הבית"
  },
  "shows": {
   "en": "Fixed and changing costs, groceries, energy through the year",
   "he": "הוצאות קבועות ומשתנות, קניות בסופר וחשבונות חשמל לאורך השנה"
  },
  "prompt": {
   "en": "Add a \"Household\" page to my Arnak from my existing purchases and bank lines. Show this month's fixed and changing costs, each beside my usual month, and groceries and energy over the last 12 months. Ask me what counts as fixed.\n\nWork only in my own copy. Ask me what you need, show me a picture before you build, and don't change any existing total. If something is missing, show it as missing, not as zero.",
   "he": "הוסף לארנק שלי עמוד \"הוצאות משק הבית\" על בסיס העסקאות ותנועות הבנק הקיימות. הצג את ההוצאות הקבועות והמשתנות של החודש בהשוואה לחודש טיפוסי אצלי, ואת ההוצאות על סופר וחשמל ב-12 החודשים האחרונים. שאל אותי אילו הוצאות נחשבות קבועות.\n\nעבוד רק על העותק האישי שלי. אם חסר לך מידע, שאל אותי. לפני ביצוע השינויים, הצג לי תצוגה מקדימה. אל תשנה סכומים קיימים. אם נתון חסר, ציין שהוא חסר ואל תציג אפס."
  }
 },
 "real-estate": {
  "name": {
   "en": "Real estate",
   "he": "נדל\"ן"
  },
  "shows": {
   "en": "Value with its date, rent, costs, what is yours after the mortgage",
   "he": "שווי הנכס, הכנסות משכירות, הוצאות וההון העצמי שלך בנכס"
  },
  "prompt": {
   "en": "Add a page for a property I own. Create a tab in my Sheet for its value with a date, rent and costs. Show what is mine after the mortgage, using the loan in my Debts tab. Don't count the property or the loan twice in my net worth.\n\nWork only in my own copy. Ask me what you need, show me a picture before you build, and don't change any existing total. If something is missing, show it as missing, not as zero.",
   "he": "הוסף עמוד לנכס שבבעלותי. צור לשונית חדשה ב-Google Sheets שלי לשווי הנכס ותאריך ההערכה, לשכירות ולהוצאות. הצג את ההון העצמי שלי בנכס: השווי פחות יתרת המשכנתה שכבר רשומה בארנק. ודא שהנכס והמשכנתה לא נספרים פעמיים בשווי הנקי.\n\nעבוד רק על העותק האישי שלי. אם חסר לך מידע, שאל אותי. לפני ביצוע השינויים, הצג לי תצוגה מקדימה. אל תשנה סכומים קיימים. אם נתון חסר, ציין שהוא חסר ואל תציג אפס."
  }
 },
 "trip": {
  "name": {
   "en": "One trip",
   "he": "תכנון תקציב לטיול"
  },
  "shows": {
   "en": "Budget and cost of a trip, by day and kind",
   "he": "תקציב הטיול מול ההוצאות בפועל לפי יום ולפי קטגוריה"
  },
  "prompt": {
   "en": "Add a page for a trip. Ask me for the dates, my budget and what I paid before I left. Show what I spent by day and by kind, and what is left. Let me mark a payment as not part of the trip.\n\nWork only in my own copy. Ask me what you need, show me a picture before you build, and don't change any existing total. If something is missing, show it as missing, not as zero.",
   "he": "הוסף עמוד לתקציב של טיול. שאל אותי מה תאריכי הטיול, מה התקציב ומה שולם מראש. הצג את ההוצאות לפי יום ולפי קטגוריה, ואת היתרה בתקציב. אפשר לי להחריג הוצאות שלא קשורות לטיול.\n\nעבוד רק על העותק האישי שלי. אם חסר לך מידע, שאל אותי. לפני ביצוע השינויים, הצג לי תצוגה מקדימה. אל תשנה סכומים קיימים. אם נתון חסר, ציין שהוא חסר ואל תציג אפס."
  }
 },
 "freelancing": {
  "name": {
   "en": "Freelancing",
   "he": "עצמאים ופרילנסרים"
  },
  "shows": {
   "en": "Invoices sent, paid and late, clients, money put aside for tax",
   "he": "חשבוניות פתוחות, חשבוניות ששולמו, תשלומים באיחור, לקוחות והפרשה למס"
  },
  "prompt": {
   "en": "Add a page for my freelance work. Create a tab for invoices: client, amount, currency, sent, due and paid. Show what is late, what is still expected, and income by client. Ask me what share I put aside for tax and show that amount. Don't give tax advice.\n\nWork only in my own copy. Ask me what you need, show me a picture before you build, and don't change any existing total. If something is missing, show it as missing, not as zero.",
   "he": "הוסף עמוד לעבודה שלי כפרילנס. צור לשונית חשבוניות: לקוח, סכום, מטבע, תאריך הפקה, מועד לתשלום ותאריך תשלום. הצג תשלומים באיחור, תשלומים צפויים והכנסות לפי לקוח. שאל אותי איזה אחוז להפריש למס והצג את הסכום. אל תיתן ייעוץ מס.\n\nעבוד רק על העותק האישי שלי. אם חסר לך מידע, שאל אותי. לפני ביצוע השינויים, הצג לי תצוגה מקדימה. אל תשנה סכומים קיימים. אם נתון חסר, ציין שהוא חסר ואל תציג אפס."
  }
 },
 "work": {
  "name": {
   "en": "Job and salary",
   "he": "עבודה ושכר"
  },
  "shows": {
   "en": "Gross to net, raises, bonus, days off",
   "he": "ברוטו מול נטו, העלאות שכר, בונוסים ויתרת ימי חופשה"
  },
  "prompt": {
   "en": "Add a \"Work\" page. Create a tab where each payslip is one row: gross, tax, other deductions, net, employer contributions and days off left. Show the year so far and my last raise. Match the net amount with the salary that reached my bank, and don't count it as income twice.\n\nWork only in my own copy. Ask me what you need, show me a picture before you build, and don't change any existing total. If something is missing, show it as missing, not as zero.",
   "he": "הוסף עמוד \"עבודה ושכר\". צור לשונית חדשה עם שורה לכל תלוש: ברוטו, מס הכנסה, ניכויים נוספים, נטו, הפרשות מעסיק ויתרת ימי חופשה. הצג את הנתונים המצטברים מתחילת השנה ואת העלאת השכר האחרונה. התאם את הנטו שבתלוש למשכורת שנכנסה לבנק, וודא שהיא לא נספרת פעמיים כהכנסה.\n\nעבוד רק על העותק האישי שלי. אם חסר לך מידע, שאל אותי. לפני ביצוע השינויים, הצג לי תצוגה מקדימה. אל תשנה סכומים קיימים. אם נתון חסר, ציין שהוא חסר ואל תציג אפס."
  }
 }
};
window.ARNAK_IDEAS_AI = "Read first: https://github.com/arnak-app/arnak/blob/main/docs/agent/ideas.md";

;
/* How the first setup looks: the purple wallet. Kept in a text because the setup lives in a corner of its own (a shadow root), where the app's styles don't reach and which survives the app arriving underneath */
window.ARNAK_SETUP_LOOK = String.raw`
*,*::before,*::after{box-sizing:border-box}button,select,input{font:inherit;color:inherit;margin:0}button{-webkit-appearance:none;appearance:none}svg{display:block}:focus-visible{outline:3px solid #d9b0f5;outline-offset:3px}h1:focus{outline:none}
#b{position:fixed;inset:0;overflow:hidden;overflow:clip;color:#fff;font-family:Heebo,system-ui,sans-serif;-webkit-text-size-adjust:100%;-webkit-tap-highlight-color:transparent;--out:cubic-bezier(.16,1,.3,1);--sheet:cubic-bezier(.32,.72,0,1);--ink:#17101d;--panel:#261a30;--line2:#46325a;--soft:#cbbdd6}
#flow{position:absolute;inset:0;background:radial-gradient(90% 62% at 50% 104%,#4b2466 0,#2a1838 48%,#17101d 100%);display:flex;flex-direction:column;--pv:20vh;--pk:96px;--one:30px}
.s0 #flow{--pv:33vh;--pk:92px}.s2 #flow{--pv:15vh;--pk:128px}.s3 #flow,.s4 #flow{--pv:8vh;--pk:52px}
#ask{position:relative;z-index:2;height:calc(100% - var(--pv) - var(--pk));display:flex;flex-direction:column;min-height:0}
header{display:grid;grid-template-columns:1fr auto 1fr;align-items:center;height:76px;padding:0 28px;flex:none}header>:last-child{justify-self:end}header>:first-child{justify-self:start}header>.mn-seg{grid-column:3}
.bk{width:44px;height:44px;border:0;border-radius:50%;background:none;display:grid;place-items:center;cursor:pointer;margin-inline-start:-10px}#b[dir=rtl] .bk svg{transform:scaleX(-1)}
.thr{display:flex;gap:7px}.thr i{width:24px;height:3px;border-radius:2px;background:#4b3b58;transition:background .4s}.thr i.on{background:#d9b0f5}
.skip{border:0;background:none;color:var(--soft);font-size:15px;min-height:44px;padding:0;cursor:pointer}
#ask .mn-seg{margin:0;background:#1d1425;border-radius:12px;padding:3px;border:1px solid #3c2c4a;width:max-content}#ask .mn-seg button{min-height:38px;border-radius:9px;color:var(--soft);font-size:14.5px}#ask .mn-seg .on{background:#f4eef8;color:var(--ink)}
.body{flex:1;min-height:0;overflow:auto;scrollbar-width:none;display:flex;flex-direction:column}.body::-webkit-scrollbar{display:none}
.mid0{margin:auto;width:min(100%,1040px);padding:6px 28px 26px;text-align:center;display:flex;flex-direction:column;align-items:center}
.in .mid0>*{animation:step .46s var(--out) backwards}.in .mid0>:nth-child(2){animation-delay:.05s}.in .mid0>:nth-child(n+3){animation-delay:.1s}@keyframes step{from{opacity:0;transform:translateX(calc(var(--d,1)*26px))}}
h1{font-size:clamp(34px,4vw,52px);line-height:1.08;letter-spacing:-.03em;font-weight:700;margin:0;text-wrap:balance}
.lead{font-size:18px;line-height:1.5;color:var(--soft);margin:12px 0 0;text-wrap:balance}.note{font-size:14px;color:#b6a7c2;margin:14px 0 0}
#ask .facts{list-style:none;display:flex;flex-wrap:wrap;justify-content:center;gap:10px 30px;margin:26px 0 0;padding:0;font-size:15.5px;color:#e6dcec}.facts li{text-align:start;display:flex;align-items:center;gap:9px}.facts svg{color:#d08af7;flex:none}
.acts{display:flex;flex-wrap:wrap;justify-content:center;gap:8px 12px;margin-top:28px}.go{min-width:220px;min-height:54px;padding:0 30px;border:0;border-radius:27px;background:#f7f1fa;color:var(--ink);font-size:17px;font-weight:650;cursor:pointer;transition:transform .15s}.go:active,.cd:active,.bl:active{transform:scale(.98)}.alt{min-height:54px;padding:0 20px;border:0;background:none;color:#e6dcec;font-size:16px;cursor:pointer}
/* the sentence */
.say{font-size:clamp(25px,2.7vw,36px);line-height:1.72;font-weight:450;color:var(--soft);margin:22px 0 26px;letter-spacing:-.015em}.say .ln{display:block}
.fill{position:relative;display:inline-block;color:#fff;font-weight:650;border-bottom:2px solid #a552dc;line-height:1.28;max-width:100%}.fill:focus-within{border-color:#fff}.fill select{position:absolute;inset:-6px 0;width:100%;height:calc(100% + 12px);opacity:0;cursor:pointer;font-size:17px;appearance:none}.fill:has(select)>span{padding-inline-end:26px;display:block;background:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='14' height='9' viewBox='0 0 14 9'%3E%3Cpath d='M1.500 1.500l5.500 5.500 5.500-5.500' fill='none' stroke='%23d08af7' stroke-width='2.200' stroke-linecap='round'/%3E%3C/svg%3E") no-repeat right 2px center}#b[dir=rtl] .fill:has(select)>span{background-position:left 2px center}
.nm>span{visibility:hidden;white-space:pre;display:inline-block;min-width:1ch;max-width:80vw;overflow:hidden;vertical-align:bottom}.nm input{position:absolute;inset:0;width:100%;height:100%;border:0;background:none;padding:0;font:inherit;letter-spacing:inherit;color:#fff;outline:none;text-align:center}.nm input::placeholder{color:#a48fb3;opacity:1}
/* cards to choose */
.cardz{display:grid;grid-template-columns:repeat(4,1fr);gap:12px;width:min(100%,820px);margin-top:26px}.cd{position:relative;display:flex;flex-direction:column;align-items:flex-start;justify-content:space-between;height:94px;padding:14px 16px;border-radius:15px;border:1.5px solid var(--line2);background:#201629;text-align:start;font-size:16.5px;font-weight:600;color:#eadff1;cursor:pointer;transition:background .22s,color .22s,border-color .22s,transform .15s}.cd>svg{color:var(--c)}.cd em{position:absolute;inset-inline-end:12px;top:12px;width:26px;height:26px;display:grid;place-items:center;border-radius:50%;color:#b6a7c2}
.cd[aria-pressed=true]{background:var(--c);border-color:var(--c);color:#150c1b}.cd[aria-pressed=true]>svg{color:#150c1b}.cd[aria-pressed=true] em{background:#150c1b;color:#fff}
/* what exists, and what does not yet */
#ask h2{font-size:16px;font-weight:650;margin:0}.ready p,.soon p{font-size:14.5px;line-height:1.45;color:var(--soft);margin:3px 0 0}.ready,.soon,.blank{width:min(100%,980px);text-align:start}.ready{display:flex;align-items:center;justify-content:space-between;gap:28px;margin-top:22px;background:var(--panel);border-radius:18px;padding:14px 20px}.soon{margin-top:22px}
.sw{display:flex;align-items:center;gap:16px;min-height:48px;border:0;background:none;text-align:start;font-size:15.5px;padding:0;cursor:pointer;flex:none}.sw i{width:48px;height:29px;border-radius:15px;background:#574566;position:relative;flex:none;transition:background .2s}.sw i::after{content:"";position:absolute;inset-inline-start:3px;top:3px;width:23px;height:23px;border-radius:50%;background:#fff;transition:inset-inline-start .2s var(--out)}.sw[aria-checked=true] i{background:#2fa56b}.sw[aria-checked=true] i::after{inset-inline-start:22px}
.blank{display:grid;grid-template-columns:repeat(5,1fr);gap:12px;margin-top:14px}.bl{display:flex;flex-direction:column;align-items:flex-start;min-height:178px;padding:15px 14px 8px;border-radius:15px;border:1.5px dashed #7b5a95;background:none;text-align:start;cursor:pointer;color:#e2c8f4;transition:background .2s,border-color .2s,transform .15s}.bl b{font-size:16px;font-weight:650;margin-top:11px;color:#fff}.bl small{font-size:13px;line-height:1.4;color:var(--soft);margin-top:3px}.bl em{margin-top:auto;display:flex;align-items:center;gap:6px;min-height:36px;font-style:normal;font-size:14px;font-weight:600}.bl[aria-pressed=true]{background:#3a2549;border-color:#d9b0f5}
.ways{display:grid;grid-template-columns:1fr 1fr;gap:12px;width:min(100%,800px);margin-top:28px}.way{display:flex;align-items:center;gap:18px;min-height:118px;padding:16px 22px;border:0;border-radius:20px;background:var(--panel);text-align:start;cursor:pointer;transition:background .2s}.way i{color:#d08af7;display:grid}.way b{display:block;font-size:18px;font-weight:650}.way small{display:block;font-size:14.5px;color:var(--soft);margin-top:3px;line-height:1.4}.way:first-child{background:#f7f1fa;color:var(--ink)}.way:first-child i{color:#8b2fcb}.way:first-child small{color:#5d4c69}
@media(hover:hover){.cd[aria-pressed=false]:hover,.bl:hover{border-color:#b98ad8}.way:not(:first-child):hover{background:#33233f}}
/* the wallet */
#wal{position:absolute;z-index:1;left:50%;top:calc(100% - var(--pv));width:min(660px,calc(100% - 28px));height:380px;transform:translateX(-50%);transition:top .6s var(--sheet)}
.lin{position:absolute;inset:-14px 0 auto;height:120px;border-radius:30px 30px 0 0;background:#4a2064}
.wc{position:absolute;left:26px;right:26px;top:0;height:170px;margin-top:calc(var(--up)*-1);border-radius:16px;background:var(--c);color:#150c1b;display:flex;align-items:flex-start;gap:8px;padding:7px 16px;font-size:13.5px;line-height:16px;font-weight:650;transition:margin-top .45s var(--sheet);box-shadow:0 -1px 0 #0000002e}
.poc{position:absolute;inset:0;z-index:20;border-radius:26px;background:linear-gradient(#9d4bd4,#7f38b0 220px);color:#6b2a97;overflow:hidden;box-shadow:0 -5px 14px #1b082988}.poc::before{content:"";position:absolute;inset:10px;border:2px dashed #c68aec;border-radius:18px;opacity:.75}
.emb{position:absolute;inset-inline-start:34px;top:32px;color:#6f2c9e;filter:drop-shadow(0 1px 0 #b468e6)}.emb svg{width:64px;height:auto;display:block}.s0 .emb{inset-inline:0;top:52px;display:grid;justify-content:center}.s0 .emb svg{width:148px}.s3 .emb,.s4 .emb{opacity:0}
#who{position:absolute;inset-inline-end:36px;top:36px;max-width:60%;overflow:hidden;white-space:nowrap;text-overflow:ellipsis;font-size:25px;line-height:1.5;font-weight:650;color:#5b2184;text-shadow:0 1px 0 #b468e6}.s0 #who{inset-inline:0;max-width:none;text-align:center;top:180px}.s3 #who,.s4 #who{opacity:0}
/* opening into the dashboard */
.leaving #ask{opacity:0;transition:opacity .2s;pointer-events:none}.leaving .poc,.leaving .lin{transform:translateY(420px);transition:transform .6s var(--sheet) .08s}.leaving .wc{margin-top:calc(var(--up)*-2.6 - 24vh);transition:margin-top .62s var(--sheet)}.leaving #flow{animation:gone .42s ease .48s forwards;pointer-events:none}@keyframes gone{to{opacity:0}}
@media(max-width:640px){
 #flow{--pv:17vh;--pk:78px;--one:26px}.s0 #flow{--pv:23vh;--pk:72px}.s2 #flow{--pv:11vh;--pk:104px}.s3 #flow,.s4 #flow{--pv:6vh;--pk:40px}
 header{height:62px;padding:0 20px;padding-top:env(safe-area-inset-top)}h1{font-size:31px}.mid0{padding:4px 20px 18px}.lead{font-size:16px;margin-top:8px}#ask .facts{flex-direction:column;gap:12px;align-items:flex-start;margin-top:22px}
 .acts{flex-direction:column;align-self:stretch;margin-top:20px;gap:2px}.alt{min-height:46px}.say{font-size:25px;line-height:1.66;margin:14px 0 18px}
 .cardz{grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;margin-top:16px}.cd{flex-direction:row;align-items:center;justify-content:flex-start;gap:9px;height:56px;padding:0 11px;font-size:15px;border-radius:14px}.cd span{flex:1;min-width:0;line-height:1.15}.cd em{position:static;width:22px;height:22px;flex:none}
 .ready{flex-direction:column;align-items:stretch;gap:2px;padding:12px 16px 6px;margin-top:14px}.sw{justify-content:space-between}.soon{margin-top:16px}.blank{display:flex;overflow-x:auto;scroll-snap-type:x mandatory;width:auto;align-self:stretch;margin:12px -20px 0;padding:0 20px;scroll-padding:0 20px;scrollbar-width:none}.blank::-webkit-scrollbar{display:none}.bl{flex:0 0 168px;scroll-snap-align:start;min-height:164px}
 .ways{grid-template-columns:1fr;gap:10px;margin-top:18px}.way{min-height:88px;padding:12px 18px;border-radius:18px}.way b{font-size:17px}
 .poc{border-radius:24px}.emb{inset-inline-start:28px;top:28px}.emb svg{width:52px}#who{top:28px;font-size:22px;inset-inline-end:30px}.s0 .emb{top:44px}.s0 .emb svg{width:120px}.s0 #who{top:150px}
}
@media(max-width:411px){.cd{padding:0 9px;gap:6px}.cd em{width:16px;height:16px}.cd em svg{width:13px;height:13px}}
@media(max-width:380px){.cd{font-size:14px}.cd>svg{width:18px;height:18px;flex:none}}
@media(max-width:640px) and (max-height:700px){#flow{--pk:52px}.s0 #flow{--pv:14vh;--pk:44px}.s2 #flow{--pv:7vh;--pk:60px}.s3 #flow{--pv:0vh;--pk:20px}.s4 #flow{--pv:3vh;--pk:32px}.cd{height:50px;padding:0 8px;gap:6px;font-size:14px}.ready p{display:none}.ready{margin-top:10px;padding:8px 16px 4px}.soon{margin-top:10px}.bl{min-height:0;padding-top:10px}.acts{margin-top:12px}.s0 .emb{top:26px}.s0 .emb svg{width:84px}}
@media(min-width:641px) and (max-height:700px){.s0 #flow{--pv:20vh;--pk:70px}.s2 #flow{--pv:9vh;--pk:80px}#flow{--pv:14vh}}

.mn-seg{display:flex;gap:2px}.mn-seg button{border:0;background:none;padding:0 14px;cursor:pointer}
.err{min-height:0;margin:14px 0 0;font-size:15px;color:#ffb4b4}.err:empty{display:none}.busy .acts,.busy .ways{opacity:.5;pointer-events:none}a.go{display:inline-flex;align-items:center;justify-content:center;text-decoration:none}
.opening .body>*{animation:none}.opening .lead{animation:pulse 1.4s ease-in-out infinite alternate}@keyframes pulse{to{opacity:.55}}
@media(prefers-reduced-motion:reduce){*,*::before,*::after{animation:none!important;transition:none!important}}
`;

;
/* ---------- the first setup: "the wallet" ----------
   One question at a time; what the owner tracks slides into a wallet, which opens into the app.
   Used by apps-script/app/loader.js before the app is there (a new Sheet), and by the tour. Later changes are made in Settings → Profile (ui/settings/profile.js). It saves nothing itself: the caller gives save() and finish().
   ArnakSetup.open({ mode: 'new' | 'owner', step, was, save(progress), finish(answers, start), tour(answers) }) → { leave(), again(url), close() } */
(function () {
  'use strict';
  const TEXT = window.ARNAK_SETUP_TEXT, MONEY = window.ARNAK_COUNTRIES, IDEAS = window.ARNAK_IDEAS, LAST = 4;
  const KIND = { bank: '#3DD68C', cards: '#EE5F1E', invest: '#AE3EF6', savings: '#4FB3BF', pension: '#4FA3FF', loans: '#F07F7F', subs: '#E2AA2E', ins: '#8B7BF5' }, ORDER = Object.keys(KIND);
  const I = {
    bank: '<path d="M4 10 12 5l8 5"/><path d="M6 10v7M10 10v7M14 10v7M18 10v7"/><path d="M4 20h16"/>', cards: '<rect x="3" y="5.5" width="18" height="13" rx="3"/><path d="M3 10h18M7 15h3"/>', invest: '<path d="M4.5 20v-2M9 20v-4.5M13.5 20v-6M18 20v-8"/><path d="M4.5 12 10 8l3 2 7-6"/><path d="M16.5 4h3.5v3.5"/>',
    savings: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5v9M14.8 9.6c-.5-1-1.500-1.500-2.800-1.500-1.600 0-2.700.8-2.700 2 0 2.800 5.600 1.200 5.600 4 0 1.200-1.200 2-2.900 2-1.400 0-2.500-.6-3-1.700"/>', pension: '<path d="M5 10.5 12 5l7 5.500V19a1.500 1.500 0 0 1-1.500 1.500h-11A1.500 1.500 0 0 1 5 19z"/><path d="M10 20.500V15h4v5.500"/>', loans: '<path d="M7 3.500h10v17l-2.500-1.700-2.500 1.700-2.500-1.700L7 20.500z"/><path d="M10 8h4M10 12h4"/>',
    subs: '<path d="M4 9h13l-3-3M20 15H7l3 3"/>', ins: '<path d="M12 3.500 5 6v5.500c0 4.200 3 7.600 7 9 4-1.400 7-4.800 7-9V6z"/>',
    imp: '<path d="M12 4v11M7.500 10.500 12 15l4.500-4.500M5 19.500h14"/>', man: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13 7l4 4"/>', demo: '<circle cx="12" cy="12" r="8.500"/><path d="m15.500 8.500-2 5-5 2 2-5z"/>', empty: '<rect x="4" y="4" width="16" height="16" rx="4" stroke-dasharray="3 3.200"/><path d="M12 9v6M9 12h6"/>', check: '<path d="m5 12.500 4.500 4.500L19 7.500"/>', plus: '<path d="M12 6v12M6 12h12"/>', phone: '<rect x="7" y="3" width="10" height="18" rx="2.500"/><path d="M11 18h2"/>',
    sheet: '<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M4 9.500h16M4 14.700h16M10 9.500V20"/>', key: '<rect x="5" y="10.500" width="14" height="9.500" rx="2.500"/><path d="M8.500 10.500V8a3.500 3.500 0 0 1 7 0v2.500"/>', cloud: '<path d="M4 4l16 16M7.500 18.500h9.500M9 6.800A5.500 5.500 0 0 1 17.300 11 3.800 3.800 0 0 1 20 16.500M6.300 9.500A4.600 4.600 0 0 0 7.500 18.500"/>', back: '<path d="M14.500 5.500 8 12l6.500 6.500"/>',
    household: '<path d="M4 11 12 4.500l8 6.500v8a1.500 1.500 0 0 1-1.500 1.500h-13A1.500 1.500 0 0 1 4 19z"/><path d="M9 14.500h6"/>', 'real-estate': '<path d="M5 20.500V5.500A1.500 1.500 0 0 1 6.500 4h7A1.500 1.500 0 0 1 15 5.500v15M15 10h3a1.500 1.500 0 0 1 1.500 1.500v9M3.500 20.500h17M8.500 8h3M8.500 12h3M8.500 16h3"/>', trip: '<path d="M20.500 3.500 3.500 10.500l6.500 3 3 7z"/><path d="m10 13.500 4.500-4.500"/>', freelancing: '<rect x="3.500" y="7.500" width="17" height="12" rx="3"/><path d="M9 7.500V6a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v1.500M3.500 12.500h17"/>', work: '<circle cx="12" cy="8" r="3.500"/><path d="M5 20c.6-4 3.300-6 7-6s6.400 2 7 6"/>',
  };
  const ico = (k, s = 20) => `<svg viewBox="0 0 24 24" width="${s}" height="${s}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${I[k]}</svg>`;
  /* the Arnak mark, as a shape */
  const MARK = 'M-364 -577H-230V-282.1A364 364 0 0 1 94 -351.7V-209.9A230 230 0 1 0 230 0V-282.1A364 364 0 1 1 -364 0Z';
  const glyph = `<svg viewBox="0 0 1648 1648" aria-hidden="true"><path transform="translate(886 904) rotate(-15)" d="${MARK}" fill="currentColor" stroke="currentColor" stroke-width="20" stroke-linejoin="round"/></svg>`;
  const mark = (s) => `<svg viewBox="0 0 1648 1648" width="${s}" height="${s}" role="img" aria-label="Arnak"><rect width="1648" height="1648" rx="372" fill="#AE3EF6"/><path transform="translate(886 904) rotate(-15)" d="${MARK}" fill="#fff" stroke="#fff" stroke-width="20" stroke-linejoin="round"/></svg>`;
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])), only = (a, ok) => (Array.isArray(a) ? ok.filter((x) => a.includes(x)) : []), calm = () => matchMedia('(prefers-reduced-motion:reduce)').matches;

  /* ---------- what the answers mean for the menu. Both the setup and Settings use it ---------- */
  const NEEDS = { bank: ['bank', 'cards', 'savings'], stocks: ['invest'], year: ['bank', 'cards'], subs: ['subs'], ins: ['ins'], pension: ['pension'] }, pages = (track) => (track.length ? Object.keys(NEEDS).filter((p) => NEEDS[p].some((k) => track.includes(k))) : Object.keys(NEEDS));
  /* the first menu: the pages of what is tracked. The map waits in the menu settings. The phone's bar needs two pages, so the bank page stays when nothing else has one */
  function menus(track) { let on = pages(track); if (!on.length) on = ['bank']; const off = Object.keys(NEEDS).filter((p) => !on.includes(p)); return { 'nav.desk': { order: [], hidden: [...off, 'globe'] }, 'nav.phone': { tabs: ['summary', ...['stocks', 'bank', 'year', 'pension', 'subs', 'ins'].filter((p) => on.includes(p))].slice(0, 4), hidden: off } }; }

  function guess() {
    const zone = Intl.DateTimeFormat().resolvedOptions().timeZone || '', here = /Jerusalem|Tel_Aviv/.test(zone) ? 'IL' : (/-([A-Z]{2})\b/.exec(navigator.language) || [])[1], country = MONEY[here] ? here : 'US';
    return { country, currency: MONEY[country], language: /^(he|iw)/.test(navigator.language) || (country === 'IL' && !/^en/.test(navigator.language)) ? 'he' : 'en', timeZone: zone };
  }

  function open(o) {
    const G = guess(), was = o.was || {}, lang0 = TEXT[was.language] ? was.language : G.language;
    const fresh = (l) => ({ step: 0, name: '', language: l, country: l === 'he' ? 'IL' : G.country, currency: MONEY[l === 'he' ? 'IL' : G.country], timeZone: G.timeZone, track: ['bank', 'cards'], ideas: [], hide: false });
    let S = fresh(lang0), resume = 0, dir = 1, shown = '', deck = null, busy = false, error = '', end = '', url = '', picked = false;
    if (was.country && /^[A-Z]{2}$/.test(was.country)) { S.country = was.country; S.currency = MONEY[was.country] || S.currency; picked = true; } if (/^[A-Z]{3}$/.test(was.currency)) S.currency = was.currency; if (typeof was.name === 'string') S.name = was.name; if (was.track) S.track = only(was.track, ORDER); if (was.ideas) S.ideas = only(was.ideas, Object.keys(IDEAS)); S.hide = !!was.hide;
    if (o.step) S.step = o.step; else if (o.mode === 'new' && was.step > 0) resume = Math.min(was.step, LAST);
    const owner = o.mode === 'owner', t = (k, v = {}) => Object.keys(v).reduce((s, x) => s.replace('{' + x + '}', v[x]), TEXT[S.language][k]);

    const host = document.createElement('div'); host.id = 'arnak-setup'; host.style.cssText = 'position:fixed;inset:0;z-index:2147483000'; const root = host.attachShadow({ mode: 'open' }), one = (s, r = root) => r.querySelector(s), before = document.activeElement;
    root.innerHTML = `<style>${window.ARNAK_SETUP_LOOK}</style><div id="b"><div id="flow"><div id="ask"></div><div id="wal" aria-hidden="true"><div class="lin"></div><div id="deck"></div><div class="poc"><div class="emb"><svg viewBox="-720 -640 1240 1040" width="100"><path transform="rotate(-15)" d="${MARK}" fill="currentColor"/></svg></div><div id="who"></div></div></div></div></div>`;
    document.documentElement.append(host); const hold = (on) => { if (document.body) document.body.inert = on; }; hold(true);

    /* ---------- the questions ---------- */
    const names = () => { const D = new Intl.DisplayNames([S.language], { type: 'region' }), C = new Intl.DisplayNames([S.language], { type: 'currency' }), sort = (a) => a.sort((x, y) => x[1].localeCompare(y[1], S.language)); return { land: sort([...new Set([...Object.keys(MONEY), S.country])].map((k) => [k, D.of(k)])), cur: sort([...new Set([...Object.values(MONEY), S.currency])].map((k) => [k, C.of(k)])) }; };
    const langs = () => `<div class="mn-seg" role="group" aria-label="${t('lang')}">${['en', 'he'].map((l) => [l, TEXT[l].self]).map(([l, n]) => `<button type="button" class="${S.language === l ? 'on' : ''}" aria-pressed="${S.language === l}" data-do="lang:${l}" lang="${l}">${n}</button>`).join('')}</div>`;
    const facts = (L) => `<ul class="facts">${L.map(([i, k]) => `<li>${ico(i, 18)}<span>${t(k)}</span></li>`).join('')}</ul>`, go = (d, k) => `<button type="button" class="go" data-do="${d}">${t(k)}</button>`, alt = (d, k) => `<button type="button" class="alt" data-do="${d}">${t(k)}</button>`;
    const fill = (id, lab, L, v) => `<span class="fill"><span aria-hidden="true">${esc((L.find((x) => x[0] === v) || ['', ''])[1])}</span><select id="${id}" aria-label="${lab}">${L.map(([k, n]) => `<option value="${k}"${k === v ? ' selected' : ''}>${esc(n)}</option>`).join('')}</select></span>`;
    const Q = {
      0: () => owner ? `<h1>${t('ownH')}</h1><p class="lead">${t('ownS')}</p>${facts([['check', 'o1'], ['check', 'o2'], ['check', 'o3']])}<div class="acts">${go('next', 'next')}</div>`
        : resume ? `<h1>${t('resumeH')}${S.name.trim() ? ', ' + esc(S.name.trim()) : ''}</h1><p class="lead">${t('kept')}</p><div class="acts">${go('next', 'resume')}${alt('over', 'over')}</div>`
        : `<h1>${t('welcome')}</h1><p class="lead">${t('welcomeS')}</p>${facts([['sheet', 'f1'], ['cloud', 'f2'], ['key', 'f3']])}<div class="acts">${go('next', 'start')}${o.tour ? alt('tour', 'tour') : ''}</div>`,
      1: () => { const N = names(); return `<h1>${t('youH')}</h1><p class="say">${t('s1')} <span class="fill nm"><span aria-hidden="true" id="q-size">${esc(S.name) || t('nameP')}</span><input id="q-name" autocomplete="given-name" enterkeyhint="next" maxlength="40" aria-label="${t('name')}" placeholder="${t('nameP')}" value="${esc(S.name)}"></span>, <span class="ln">${t('s2')} ${fill('q-land', t('country'), N.land, S.country)}</span> <span class="ln">${t('s3')} ${fill('q-cur', t('cur'), N.cur, S.currency)}${t('s4')}</span></p>${langs()}`; },
      2: () => `<h1>${t('trackH')}</h1><p class="lead">${t('trackS')}</p><div class="cardz">${ORDER.map((k) => { const on = S.track.includes(k); return `<button type="button" class="cd" data-do="track:${k}" aria-pressed="${on}" style="--c:${KIND[k]}">${ico(k, 22)}<span>${t(k)}</span><em>${ico(on ? 'check' : 'plus', 16)}</em></button>`; }).join('')}</div>`,
      3: () => `<h1>${t('miyH')}</h1><div class="ready"><div><h2>${t('today')}</h2><p>${t('todayS')}</p></div><button type="button" class="sw" role="switch" data-do="hide" aria-checked="${S.hide}"><span>${t('hide')}</span><i></i></button></div><div class="soon"><h2>${t('ai')}</h2><p>${t('aiS')}</p></div><div class="blank">${Object.keys(IDEAS).map((k) => { const on = S.ideas.includes(k); return `<button type="button" class="bl" data-do="idea:${k}" aria-pressed="${on}">${ico(k, 22)}<b>${esc(IDEAS[k].name[S.language])}</b><small>${esc(IDEAS[k].shows[S.language])}</small><em>${ico(on ? 'check' : 'plus', 15)}<span>${t(on ? 'saved' : 'saveIdea')}</span></em></button>`; }).join('')}</div>`,
      4: () => `<h1>${t('dataH')}</h1><div class="ways">${[['import', 'imp'], ['manual', 'man'], ['demo', 'demo'], ['empty', 'empty']].map(([d, k]) => `<button type="button" class="way" data-do="data:${d}"><i>${ico(k, 24)}</i><span><b>${t(k)}</b><small>${t(k + 'S')}</small></span></button>`).join('')}</div>`,
    };
    const head = () => S.step === 0 ? `<header>${mark(40)}${owner ? '' : langs()}</header>` : `<header><button type="button" class="bk" data-do="back" aria-label="${t('back')}">${ico('back')}</button><div class="thr"${owner ? '' : ` role="progressbar" aria-valuemin="1" aria-valuemax="${LAST}" aria-valuenow="${S.step}" aria-label="${t('stepOf', { a: S.step, b: LAST })}"`}>${owner ? '' : [1, 2, 3, 4].map((n) => `<i class="${n <= S.step ? 'on' : ''}"></i>`).join('')}</div>${owner ? '<span class="bk"></span>' : `<button type="button" class="skip" data-do="skip">${t('skip')}</button>`}</header>`;
    const foot = () => (owner && S.step ? go('save', 'openA') : S.step > 0 && S.step < LAST ? go('next', 'next') : ''), note = () => (owner ? '' : S.step === 2 ? 'later' : S.step === 3 ? 'noai' : '');

    /* the cards in the wallet stay the same elements, so they can slide */
    function wallet() {
      const d = one('#deck'), hero = S.step === 0 && !resume && !end, want = hero ? ['bank', 'cards', 'savings', 'pension'] : ORDER.filter((k) => S.track.includes(k)), first = !deck, room = parseFloat(getComputedStyle(one('#flow')).getPropertyValue('--pk')) / want.length, had = new Set(deck || []); deck = want;
      for (const e of [...d.children]) if (!want.includes(e.dataset.k)) { e.dataset.out = 1; e.style.setProperty('--up', '-40px'); setTimeout(() => e.dataset.out && e.remove(), 320); }
      want.forEach((k, i) => {
        let e = [...d.children].find((x) => x.dataset.k === k); const isNew = !e; if (isNew) { e = document.createElement('div'); e.className = 'wc'; e.dataset.k = k; d.append(e); }
        delete e.dataset.out; e.innerHTML = hero || room < 17 ? '' : `${ico(k, 15)}<span>${t(k)}</span>`; e.style.cssText = `--c:${KIND[k]};z-index:${i};--up:calc(min(var(--one),var(--pk)/${want.length})*${want.length - i})`;
        const b = one(`[data-do="track:${k}"]`);
        if (isNew && !first && !had.has(k) && b && !calm()) { const r = b.getBoundingClientRect(), q = e.getBoundingClientRect(); e.animate([{ transform: `translate(${r.left + r.width / 2 - q.left - q.width / 2}px,${r.top - q.top}px) scale(${r.width / q.width})`, opacity: .9 }, { transform: 'none', opacity: 1 }], { duration: 460, easing: 'cubic-bezier(.32,.72,0,1)' }); }
      });
    }
    const who = () => { one('#who').textContent = S.step === 0 && !resume && !end ? '' : S.name.trim(); };
    function draw() {
      const b = one('#b'), ask = one('#ask'), key = [S.step, S.language, resume, end].join(), active = root.activeElement, keep = active && active.dataset.do, same = key === shown;
      b.lang = S.language; b.dir = S.language === 'he' ? 'rtl' : 'ltr'; b.className = 's' + (end ? 0 : S.step) + (busy ? ' busy' : '') + (end === 'opening' ? ' opening' : '');
      const y = one('.body') ? one('.body').scrollTop : 0, x = one('.blank') ? one('.blank').scrollLeft : 0;
      if (end) ask.innerHTML = `<header>${mark(40)}</header><div class="body in" role="status"><div class="mid0"><h1 tabindex="-1">${t(end === 'opening' ? 'opening' : 'ownH')}</h1>${end === 'opening' ? '' : `<div class="acts"><a class="go" target="_top" href="${esc(url)}">${t('openA')}</a></div>`}</div></div>`;
      else ask.innerHTML = head() + `<div class="body${same ? '' : ' in'}"><div class="mid0">${Q[S.step]()}${foot() ? `<div class="acts">${foot()}</div>` : ''}<p class="err" role="alert">${error}</p>${note() ? `<p class="note">${t(note())}</p>` : ''}</div></div>`;
      ask.style.setProperty('--d', dir * (S.language === 'he' ? -1 : 1)); const first = !shown; shown = key;
      if (same) { one('.body').scrollTop = y; if (one('.blank')) one('.blank').scrollLeft = x; if (keep) { const f = one(`[data-do="${keep}"]`); if (f) f.focus({ preventScroll: true }); } }
      else if (!first) { const h = one('h1'); h.tabIndex = -1; h.focus({ preventScroll: true }); }
      wallet(); who();
    }
    const answers = () => ({ name: S.name.trim(), country: S.country, currency: S.currency, language: S.language, timeZone: S.timeZone, track: [...S.track], ideas: [...S.ideas], hide: S.hide }), progress = () => { if (o.mode === 'new' && o.save) { const { timeZone, ...a } = answers(); o.save({ v: 1, step: S.step, ...a }); } };
    /* the last button: the answers are saved first, and only then the wallet closes. Not saved: it says so and stays */
    async function finish(start) { if (busy) return; busy = true; error = ''; draw(); try { await o.finish(answers(), start); busy = false; if (!url) { end = 'opening'; draw(); } } catch (e) { console.warn('[arnak] setup', e); busy = false; error = t('failed'); draw(); } }
    const flip = (a, k) => { const i = a.indexOf(k); if (i < 0) a.push(k); else a.splice(i, 1); };
    const move = (n) => { dir = n; error = ''; if (n > 0 && S.step === 0 && resume) { S.step = resume; resume = 0; } else S.step = Math.max(0, S.step + n); draw(); progress(); };
    const ACT = {
      next: () => move(1), back: () => move(-1), save: () => finish(''), skip: () => finish('empty'), data: (k) => finish(k), over() { S = fresh(S.language); resume = 0; picked = false; draw(); progress(); }, async tour() { if (busy) return; busy = true; draw(); await o.tour(answers()); busy = false; if (!host.isConnected) return; end = 'opening'; draw(); },
      track(k) { flip(S.track, k); S.track = ORDER.filter((x) => S.track.includes(x)); draw(); }, idea(k) { flip(S.ideas, k); draw(); }, hide() { S.hide = !S.hide; draw(); },
      lang(l) { S.language = l; if (!picked && o.mode === 'new') { S.country = l === 'he' ? 'IL' : G.country; S.currency = MONEY[S.country]; } draw(); },
    };
    root.addEventListener('click', (e) => { const b = e.target.closest('[data-do]'); if (!b || busy) return; const [a, x] = b.dataset.do.split(/:(.*)/); ACT[a](x); });
    root.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.id === 'q-name') { e.preventDefault(); if (owner) finish(''); else move(1); } });
    root.addEventListener('input', (e) => { if (e.target.id !== 'q-name') return; S.name = e.target.value.slice(0, 40); one('#q-size').textContent = S.name || t('nameP'); who(); });
    root.addEventListener('change', (e) => { const i = e.target.id; if (i === 'q-land') { S.country = e.target.value; picked = true; S.currency = MONEY[S.country] || S.currency; } else if (i === 'q-cur') { S.currency = e.target.value; picked = true; } else return; draw(); const f = one('#' + i); if (f) f.focus({ preventScroll: true }); });
    const gone = () => { hold(false); host.remove(); window.dispatchEvent(new Event('resize')); };
    function shut() { gone(); if (before && before.isConnected) before.focus({ preventScroll: true }); }
    draw();
    return { host, root, close: shut, hold: () => hold(true),
      /* the app is ready underneath: the cards rise out of the wallet and it opens */
      leave: () => new Promise((ok) => { if (calm()) { gone(); ok(); return; } one('#b').classList.add('leaving'); setTimeout(() => { gone(); ok(); }, 920); }),
      /* a page that can't open itself again: one button does it. The saving is over here, so the button must be free to tap */
      again(u) { url = u; end = 'again'; busy = false; draw(); } };
  }
  window.ArnakSetup = { open, guess, menus, pages, KIND, ORDER, ico, mark, glyph };
})();

;
/* ---------- a look around with an invented household ----------
   Takes the place of the Sheet until the owner begins with their own: rows made here, up to today, in the owner's language and currency. Nothing is written anywhere, and what is hidden or read meanwhile isn't kept.
   On when the setup ended with "sample data" (the choice setup.start), or before any answer (window.__TOUR, apps-script/app/loader.js). */
(function () {
  'use strict';
  const ST = window.ArnakState, P = window.ArnakPlatform, real = P.sheets, from = P.from; let on = !!window.__TOUR || (ST.get('setup') || {}).start === 'demo'; const heard = [];
  /* what is only true of the sample stays out of the saved choices */
  const HOLD = ['dismissed', 'greetSeen', 'greetLast'], mine = {}, get = ST.get, set = ST.set; ST.get = (k, d) => (on && HOLD.includes(k) ? mine[k] ?? d : get(k, d)); ST.set = (k, v) => { if (on && HOLD.includes(k)) mine[k] = v; else set(k, v); };

  /* invented amounts are written in dollars; about how much more of the owner's currency makes them look natural */
  const rate = (cur) => ({ USD: 1, ILS: 3.6, GBP: 0.8, EUR: 0.9, JPY: 150, INR: 85, SEK: 10, NOK: 10, DKK: 7, PLN: 4, CZK: 23, HUF: 360, KRW: 1350, TWD: 32, THB: 34, TRY: 35, UAH: 41, RUB: 90, PHP: 57, VND: 25000, IDR: 16000, MXN: 18, ZAR: 18, BRL: 5, ARS: 1000, CLP: 950, COP: 4200, EGP: 49, KES: 129, NGN: 1550 }[cur] || 1);
  function make() {
    const T = window.ArnakText, S = window.ARNAK_SETUP_TEXT[T.lang].sample, cur = T.currency, FX = rate(cur);
    const a = (v) => (v * FX).toFixed(2).replace('.', T.read.decimal === ',' ? ',' : '.'), today = window.$today(), base = Date.parse(today + 'T00:00:00Z'), day = (back) => new Date(base - back * 864e5).toISOString().slice(0, 10), Y = +today.slice(0, 4), M = +today.slice(5, 7), D = +today.slice(8);
    const at = (ago, d) => { const x = new Date(Date.UTC(Y, M - 1 - ago, d)).toISOString().slice(0, 10); return x <= today ? x : ''; }, w = (n) => { const x = Math.sin(n * 127.1) * 43758.5453; return x - Math.floor(x); };          // w: always the same "chance"
    const SHOPS = [[S[0], 'Food & Drinks', 62, 4], [S[1], 'Food & Drinks', 6, 5], [S[2], 'Transport', 41, 2], [S[3], 'Shopping', 24, 1], [S[4], 'Going out', 48, 2], [S[5], 'Health', 19, 1], [S[6], 'Hobbies', 57, 1], [S[7], 'Bills', 94, 1]], SUBS = [[S[8], 8, 6], [S[9], 11, 12], [S[10], 3, 18]];
    const tx = [], inc = [], bank = []; for (let m = 11; m >= 0; m--) {
      let n = m * 40; for (const [who, cat, v, times] of SHOPS) for (let i = 0; i < times; i++) { n++; const d = at(m, 1 + Math.floor((i + w(n) * 0.9) * 28 / times)); if (d) tx.push([d, who, '', a(v * (0.75 + w(n + 0.5) * 0.6)), cat, 'Card', '4021', '']); }
      for (const [who, v, d] of SUBS) if (at(m, d)) tx.push([at(m, d), who, '', a(v), 'Subscriptions', 'Card', '4021', '']); if (at(m, 1)) { inc.push([at(m, 1), S[11], a(4850 + (m < 5 ? 250 : 0)), 'Salary', '']); if (m % 3 === 0) inc.push([at(m, 1), S[12], a(420), 'Other', '']); bank.push([at(m, 1), '08:30', S[13], a(1450), 'Out', '', 'Bank', '']); }
    }
    tx.sort((x, y) => (x[0] < y[0] ? -1 : 1)); bank.push([today, '07:00', S[14], '', '', a(11218), 'Bank', '']);
    const SEC = [['NWIX', S[15], 'ETF', 118], ['GLFD', S[16], 'Stock', 64], ['HBRL', S[17], 'Stock', 37]], price = (i, back) => SEC[i][3] * (1 - back / 366 * [0.14, 0.21, -0.04][i]) * (1 + (w(Math.round(back / 7) + i * 31) - 0.5) * 0.035), px = [['Date', ...SEC.map((q) => q[0])]]; for (let b = 371; b >= 0; b -= 7) px.push([day(b), ...SEC.map((s, i) => a(price(i, b)))]);
    const act = []; for (let m = 11; m >= 0; m--) { const back = 14 + m * 30, i = m % 3, q = [28, 30, 40][i], cost = +(q * price(i, back)).toFixed(2); act.push([day(back + 1), 'demo-broker', 'deposit', '', '', '', a(cost + 12), cur, '', ''], [day(back), 'demo-broker', 'buy', SEC[i][0], String(q), a(price(i, back)), a(-cost), cur, '', '']); }
    const name = window.ARNAK_ME.bankName || S[18], soon = (d) => { const x = new Date(Date.UTC(Y, M - 1 + (d < D ? 1 : 0), d)).toISOString().slice(0, 10); return x; };
    return {
      Transactions: [['Date', 'Merchant', 'What', 'Amount', 'Category', 'Source', 'Card', 'Flag'], ...tx], Income: [['Date', 'From', 'Amount', 'Type', 'Note'], ...inc], Bank: [['Date', 'Time', 'What', 'Amount', 'In/Out', 'Balance after', 'Source', 'Note'], ...bank],
      Subscriptions: [['Service', 'Price', 'Billing', 'Next renewal', 'Per month', 'Status', 'Note'], ...SUBS.map(([n, v, d]) => [n, a(v), 'Monthly', soon(d), a(v), 'Active', ''])], Insurance: [['Policy', 'Per month', 'Source', 'Updated', 'Note'], [S[19], a(31), '', day(20), ''], [S[20], a(78), '', day(20), '']],
      Accounts: [['Account ID', 'Name', 'Institution', 'Type', 'Group', 'Currency', 'Tax', 'Detail', 'Status', 'Cost method', 'Value', 'As of', 'Note'], ['demo-bank', name, '', 'Checking', 'bank', cur, '', 'bank', 'Open', '', '', '', ''], ['demo-save', S[21], '', 'Savings', 'bank', cur, '', 'value', 'Open', '', a(24137), today, ''], ['demo-broker', S[22], 'Northway', 'Brokerage', 'investments', cur, '', 'movements', 'Open', 'average', '', '', ''], ['demo-pension', S[23], '', 'Pension', 'retirement', cur, '', 'value', 'Open', '', a(86731), today, '']],
      Activity: [['Date', 'Account', 'Type', 'Symbol', 'Quantity', 'Price', 'Amount', 'Currency', 'Fee', 'Tax'], ...act], Securities: [['Symbol', 'Name', 'Type', 'Currency'], ...SEC.map((q) => [q[0], q[1], q[2], cur])], Prices: px, Debts: [['ID', 'Name', 'Type', 'Currency', 'Balance', 'As of', 'Cards', 'Payment words', 'Status', 'Note'], ['demo-loan', S[24], 'loan', cur, a(8400), today, '', '', 'Open', '']],
    };
  }
  let tabs = null; const rows = (range) => { tabs = tabs || make(); const m = /^'?([^'!]+)'?!([A-Z]+)/.exec(range); return JSON.parse(JSON.stringify((m && m[2] === 'A' && tabs[m[1]]) || [])); }, no = async () => { throw Object.assign(new Error('sample'), { code: 'sample' }); };
  const sample = { watch(range, w) { let go = true; Promise.resolve().then(() => { if (go && on) w.data(rows(range), Date.now()); }); return () => { go = false; }; }, read: async (range) => ({ rows: rows(range), at: Date.now() }), refresh() {}, write: no, append: no };
  if (on) { P.sheets = async (...x) => (on ? sample : real.apply(P, x)); if (from) P.from = () => (on ? 0 : from()); }
  window.ArnakSample = { on: () => on, rate, rows, onStop: (f) => heard.push(f),
    /* back to the owner's own Sheet, in place: every tab is read again */
    stop() { if (!on) return; on = false; const A = window.ArnakData; for (const id in A.answers) delete A.answers[id]; try { localStorage.removeItem('arnak.tabs'); } catch (e) { /* nothing kept */ } if (!window.__TOUR) window.ArnakFirst.set({ start: null }); window.dash.setParams({}); A.start(); heard.forEach((f) => f()); } };
})();

;
/* ---------- a new owner: what they said they track, and what of it is there already ----------
   Only for someone who went through the setup (the choice "setup", saved by app/setup/setup.js). For everybody else on() is false and nothing in the app changes.
   A thing that was never set up isn't missing data: no warning, no zero, no empty card. It is a next step. */
(function () {
  'use strict';
  const ST = window.ArnakState, W = window.ArnakSetup, NW = ['bank', 'invest', 'savings', 'pension', 'loans'];
  const get = () => ST.get('setup') || {}, on = () => !!(window.__TOUR || get().done), track = () => (window.__TOUR ? W.ORDER.slice() : W.ORDER.filter((k) => (get().track || []).includes(k))), set = (o) => ST.set('setup', { ...get(), ...o });
  const rows = (id) => { const d = window.dash.data(id); return d.status === 'ok' && Array.isArray(d.data) ? d.data : []; }, waiting = (...ids) => ids.some((id) => window.dash.data(id).status === 'loading');
  /* a savings account and a checking account are both 'bank' in the book: the account's own type tells them apart */
  const kind = (h) => (h.kind === 'pension' ? 'pension' : h.kind !== 'bank' ? 'invest' : /card|אשראי/i.test(h.type) ? 'cards' : /sav|deposit|חיס|פיקד/i.test(h.type) ? 'savings' : 'bank');
  /* the parts of the net worth: everything tracked, and whatever else the Sheet holds. value null = nothing added yet, or an account without a balance */
  function parts() {
    const m = new Map(track().filter((k) => NW.includes(k)).map((k) => [k, { k, value: null, got: false }])), put = (k, v) => { const p = m.get(k) || { k, value: null, got: false }; p.got = true; if (v != null) p.value = (p.value || 0) + v; m.set(k, p); };
    for (const h of rows('holdings')) put(kind(h), h.value); for (const d of rows('debts')) put(d.card ? 'cards' : 'loans', d.base == null ? null : -d.base); return W.ORDER.filter((k) => m.has(k)).map((k) => m.get(k));
  }
  /* a balance that was typed, and an account whose statements came later: they may be the same money, so the owner is asked (ui/first-steps.js), and until then the total says that it may be counted twice (core/book-data.js).
     Savings and a checking account are two accounts, when the type or the name says so. 'Bank account' says neither, and every imported file of a bank has that type. Balances that are the same to the cent are always asked about. One that was said to be a typed balance of another part already isn't asked about again. → [[the typed one, the other]] */
  const words = (a) => a.type + ' ' + a.name, what = (a) => (/sav|deposit|חיס|חסכ|פיקד/i.test(words(a)) ? 'savings' : /check|current|everyday|chequ|giro|עו["״]?ש|עובר ושב/i.test(words(a)) ? 'checking' : ''), alike = (a, b) => !what(a) || !what(b) || what(a) === what(b) || (a.value != null && a.currency === b.currency && b.now != null && Math.abs(a.value - b.now) < 0.005);
  function twice(book) {
    if (!on() || (window.ArnakSample && window.ArnakSample.on())) return []; const taken = new Set(), part = (a) => a.id.split('-')[1], T = window.ArnakText.read, l = window.ArnakRecords.accounts(rows('b_accounts'), { decimal: T.decimal, order: T.order }).rows.filter((a) => { const m = !a.open && /^same as (.+)$/i.exec(a.note); if (m) taken.add(m[1] + '|' + part(a)); return a.open; }), told = get().other || [], typed = l.filter((a) => a.id.startsWith('typed-')); if (!typed.length) return [];
    const k = book || (rows('book')[0] || {}).accounts || [], now = (b) => { const x = k.find((y) => y.id === b.id); return x && x.cash.length === 1 ? x.cash[0].amount : null; };
    return typed.flatMap((a) => l.filter((b) => !b.id.startsWith('typed-') && b.group === a.group && !(/card|אשראי|כרטיס/i.test(b.type) && !/debit|דביט/i.test(b.type)) && (a.group !== 'bank' || alike(a, { ...b, now: now(b) })) && !told.includes(a.id + '|' + b.id) && ![...taken].some((x) => x.startsWith(b.id + '|') && x !== b.id + '|' + part(a))).map((b) => [a, b]));
  }
  const count = (k) => rows('holdings').filter((h) => h.value != null && kind(h) === k).length;
  /* an account whose rows are in, and only the exchange rate is missing: its statement isn't asked for again */
  const waits = (k) => { const w = new Set((window.mnForeign ? window.mnForeign() : []).filter((x) => !x.ready).map((x) => x.currency)); if (rows('debts').some((d) => d.base == null && w.has(d.currency) && (d.card ? 'cards' : 'loans') === k)) return true; return w.size > 0 && (((window.dash.data('book').data || [])[0] || {}).accounts || []).some((a) => w.has(a.currency) && (a.holdings.length || a.cash.length || a.own != null) && kind({ kind: { bank: 'bank', retirement: 'pension' }[a.group] || 'invest', type: a.type }) === k); };
  const any = () => !track().length, has = (...k) => any() || k.some((x) => track().includes(x)), buys = () => rows('transactions').length > 0, income = () => rows('income').length > 0, moves = () => buys() || income() || rows('bank').length > 0;
  /* cards of the Summary that have nothing to say to this owner */
  function off() { const o = []; if (!has('bank', 'cards') && !moves()) o.push('s-inc', 's-exp', 's-flow', 's-rec'); else if (!has('cards') && !buys()) o.push('s-rec'); if (!track().includes('subs') && !rows('due').length) o.push('s-bills'); return o; }
  /* the Summary on the computer: the net worth gets a line for each part, and what isn't there leaves no hole. Places as in cards-pages.js */
  function layout(page, items) {
    if (page !== 'summary' || !on()) return items; const no = off(), a = items.filter((i) => !no.includes(i.id)), at = (id, o) => { const i = a.find((x) => x.id === id); if (i) Object.assign(i, o); }, n = Math.max(1, parts().length), h = Math.max(9, 8 + 2 * n), money = !no.includes('s-inc'), rec = !no.includes('s-rec'), r = moves() ? 24 : 15, b = h + r;
    at('s-worth', { h }); at('s-rec', { y: h, h: r }); at('s-flow', { h: rec ? b - 9 : 18 }); at('s-bills', money ? (rec ? { x: 0, y: b, w: 12 } : { x: 12, y: h, w: 12 }) : { x: 0, y: 0, w: 12, h }); return a;
  }
  /* other things to track, later: only the pages that this changes are shown or hidden. A page the owner arranged by hand stays */
  function retrack(next) {
    const N = window.ArnakModules, was = W.pages(track()), now = W.pages(next), more = now.filter((p) => !was.includes(p)), less = was.filter((p) => !now.includes(p)), s = N.state(), hide = (l) => [...new Set([...l.filter((p) => !more.includes(p)), ...less])];
    set({ track: next }); if (!more.length && !less.length) return; const tabs = s.phone.tabs.filter((p) => !less.includes(p)); for (const p of more) if (tabs.length < N.MAX && N.onPhone(p)) tabs.push(p); if (tabs.length < N.MIN) tabs.push('bank');
    N.save('desk', { ...s.desk, hidden: hide(s.desk.hidden) }); N.save('phone', { tabs, hidden: hide(s.phone.hidden).filter((p) => !tabs.includes(p)) });
  }
  /* the answers of the first setup are in the owner's settings by now. A copy that stayed among the choices, because the connection was lost, goes too */
  if (ST.ready && !window.__TOUR) ST.ready.then(() => { const g = get(), l = ['step', 'name', 'country', 'currency', 'language', 'hide'].filter((k) => g[k] != null); if (g.done && l.length) set(Object.fromEntries(l.map((k) => [k, null]))); });
  window.ArnakFirst = { on, get, set, track, parts, count, waits, has, any, buys, income, moves, off, layout, retrack, rows, waiting, twice };
})();

;
/* ---------- ArnakDeposits: money moved in/out of Excellence ----------
   From the sheet: 'Earlier history' (before July 2024) + 'Ledger' + bank transfers still on their way. The original record in the
   app's shared database (data/deposits) is kept as it was and is used only until the sheet has answered, or if it has no ledger.
   Nothing is kept on the device: amounts are financial data. The copy earlier versions left in this browser is removed. */
(function () {
  let list = [];
  try { localStorage.removeItem('arnak.deposits'); } catch (e) { /* private window */ }
  const clean = (a) => (Array.isArray(a) ? a : []).filter((r) => r && /^\d{4}-\d\d-\d\d$/.test(String(r.d)) && isFinite(r.a)).map((r) => ({ d: String(r.d), a: Number(r.a) }));
  /* new deposits change the charts and the cash flow (bank transfers into the account are not spending): recompute everything */
  const redraw = () => { if (window.dash) { try { window.dash.setParams({}); } catch (e) {} } };
  const fromSheet = () => {
    if (!window.dash || !window.ArnakInvest) return null;
    const L = window.dash.data('ledger'), E = window.dash.data('earlier'), B = window.dash.data('bank'), S = window.dash.data('st_positions');
    if (L.status !== 'ok' || !L.data.length || E.status !== 'ok') return null;
    const last = S.status === 'ok' && S.data.length ? S.data.reduce((m, r) => (r.date > m ? r.date : m), '') : '';
    const way = B.status === 'ok' && last ? window.ArnakInvest.inTransit(B.data, L.data, last) : [];
    return [...E.data.map((r) => ({ d: r.date, a: r.amount, q: r.status })), ...window.ArnakInvest.flows(L.data).concat(way).map((r) => ({ d: r.date, a: r.amount, q: r.status }))].sort((x, y) => (x.d < y.d ? -1 : 1));
  };
  window.ArnakDeposits = { list: () => fromSheet() || list };
  (async () => {
    const doc = await window.ArnakPlatform.record('deposits').catch(() => null); if (!doc) return;
    const snap = await Promise.race([doc.get(), new Promise((res) => setTimeout(() => res(null), 8000))]).catch(() => null);
    if (!snap || !snap.exists) return;
    const next = clean((snap.data() || {}).list);
    if (JSON.stringify(next) === JSON.stringify(list)) return;
    list = next;
    redraw();
  })();
})();

;
/* Arnak · investment calculations. Pure functions, no DOM, no network: the desktop, the phone, the assistant and the tests
   all use this one file. Dates are 'YYYY-MM-DD'. Money that moves between the owner's bank and the account is an external flow
   (+ in, − out); trades, dividends, fees, taxes, currency conversions and broker bonuses are not.
   Every result says how sure it is: verified (from a statement) < reconstructed (from other documents) < estimated. */
(function (root) {
  'use strict';
  const DAY = 864e5, t = (d) => Date.parse(d + 'T00:00:00Z'), days = (a, b) => Math.round((t(b) - t(a)) / DAY);
  const LEVEL = ['verified', 'reconstructed', 'estimated'];
  const worst = (...q) => LEVEL[Math.max(0, ...q.flat().filter(Boolean).map((x) => { const i = LEVEL.indexOf(x); return i < 0 ? 2 : i; }))];
  const DEAD = /^(superseded|replaced by statement)$/;
  const live = (ledger) => ledger.filter((e) => !DEAD.test(e.status));
  const quality = (s) => (s === 'verified' || s === 'reconstructed' ? s : 'estimated');

  /* ---- series: [[date, value], …] sorted by date ---- */
  function find(s, d) { let lo = 0, hi = s.length - 1, r = -1; while (lo <= hi) { const m = (lo + hi) >> 1; if (s[m][0] <= d) { r = m; lo = m + 1; } else hi = m - 1; } return r; }
  /* last value on or before the day; null when it is older than maxAge days (never a silent guess) */
  function on(s, d, maxAge = 7) { const i = find(s, d); return i < 0 || days(s[i][0], d) > maxAge ? null : s[i][1]; }
  /* first value on or after the day: money that arrives on a holiday is invested on the next trading day */
  function next(s, d, maxAge = 7) { const i = find(s, d), j = i >= 0 && s[i][0] === d ? i : i + 1; return j >= s.length || days(d, s[j][0]) > maxAge ? null : s[j][1]; }
  /* a fund known only at month ends: daily shape from a similar series, bent to pass exactly through every known price */
  function anchored(shape, anchors) {
    const out = [];
    for (let k = 0; k < anchors.length; k++) {
      const [a, pa] = anchors[k], sa = on(shape, a), nx = anchors[k + 1]; if (sa == null) return null;
      out.push([a, pa]); const ra = pa / sa, rb = nx ? nx[1] / on(shape, nx[0]) : ra, len = nx ? days(a, nx[0]) : 1;
      for (let i = find(shape, a) + 1; i < shape.length && (!nx || shape[i][0] < nx[0]); i++) out.push([shape[i][0], shape[i][1] * (nx ? ra + (rb - ra) * days(a, shape[i][0]) / len : ra)]);
    }
    return out;
  }
  /* Israeli funds that track US stocks: a price dated Friday to Sunday still reflects Thursday's US close (Tel Aviv closes on
     Friday before New York opens), so that is the US day it must be paired with. Monday to Thursday: the same day.
     Checked on 27 statements: the month-to-month error against SPY falls from 0.81% to 0.16%. */
  function fundDay(d) { const w = new Date(t(d)).getUTCDay(), back = w === 5 ? 1 : w === 6 ? 2 : w === 0 ? 3 : 0; return new Date(t(d) - back * DAY).toISOString().slice(0, 10); }
  /* daily estimate of such a fund from statement prices + a US series; on the statement's own date it gives the statement's price */
  function fundSeries(shape, statements) {
    const a = statements.map(([d, p]) => { const i = find(shape, fundDay(d)); return i < 0 ? null : [shape[i][0], p]; }).filter(Boolean), s = a.length ? anchored(shape, a) : null;
    if (!s) return null; const m = new Map(s); statements.forEach(([d, p]) => m.set(d, p)); return [...m].sort((x, y) => (x[0] < y[0] ? -1 : 1));
  }
  const times = (a, b) => a.map(([d, v]) => { const x = on(b, d); return x == null ? null : [d, v * x]; }).filter(Boolean);

  /* ---- external money ---- */
  const flows = (ledger, from, to) => live(ledger).filter((e) => (e.kind === 'deposit' || e.kind === 'withdrawal') && (!from || e.date > from) && (!to || e.date <= to))
    .map((e) => ({ date: e.date, amount: e.ils, status: quality(e.status) })).sort((a, b) => (a.date < b.date ? -1 : 1));
  /* the same, with tax treated as money taken out: gives the return before tax */
  const taxFlows = (ledger, from, to) => live(ledger).filter((e) => (e.kind === 'tax' || e.kind === 'tax_refund') && (!from || e.date > from) && (!to || e.date <= to)).map((e) => ({ date: e.date, amount: e.ils, status: quality(e.status) }));
  const net = (f) => f.reduce((s, x) => s + x.amount, 0);

  /* ---- returns ---- */
  /* one period, money weighted by the share of the period it was inside (Modified Dietz) */
  function dietz(v0, v1, f, from, to) {
    const len = days(from, to); if (!(len > 0)) return null;
    const cap = v0 + f.reduce((s, x) => s + x.amount * days(x.date, to) / len, 0);
    return cap > 0 ? (v1 - v0 - net(f)) / cap : null;
  }
  /* time-weighted return: periods between known valuations, chained. Exact only where no money moved inside a period. */
  function twr(values, f, from, to) {
    const v = values.filter((x) => x.date >= from && x.date <= to).sort((a, b) => (a.date < b.date ? -1 : 1));
    if (v.length < 2) return null;
    let g = 1, exact = true, biggest = 0; const q = []; const line = [{ date: v[0].date, r: 0 }];
    for (let i = 1; i < v.length; i++) {
      const a = v[i - 1], b = v[i], fi = f.filter((x) => x.date > a.date && x.date <= b.date), r = dietz(a.value, b.value, fi, a.date, b.date);
      if (r == null) return null;
      if (fi.some((x) => x.date !== b.date)) exact = false; biggest = Math.max(biggest, ...fi.map((x) => Math.abs(x.amount) / a.value));
      q.push(quality(a.status), quality(b.status), ...fi.map((x) => x.status)); g *= 1 + r; line.push({ date: b.date, r: g - 1 });
    }
    const n = days(v[0].date, v[v.length - 1].date);
    return { total: g - 1, annual: n >= 365 ? Math.pow(g, 365 / n) - 1 : null, from: v[0].date, to: v[v.length - 1].date, method: exact ? 'exact' : 'modified-dietz', exact: exact && worst(q) === 'verified', biggestFlow: biggest, quality: worst(q), line };
  }
  /* money-weighted return (XIRR): the yearly rate that turns the starting value and every deposit into the end value */
  function xirr(v0, v1, f, from, to) {
    const n = days(from, to); if (!(n > 0) || !(v0 + f.filter((x) => x.amount > 0).reduce((s, x) => s + x.amount, 0) > 0)) return null;
    const npv = (r) => v0 * Math.pow(1 + r, n / 365) + f.reduce((s, x) => s + x.amount * Math.pow(1 + r, days(x.date, to) / 365), 0) - v1;
    let lo = -0.9999, hi = 1; while (npv(hi) < 0 && hi < 1e6) hi *= 4;
    if (npv(lo) > 0 || npv(hi) < 0) return null;
    for (let i = 0; i < 200; i++) { const m = (lo + hi) / 2; if (npv(m) < 0) lo = m; else hi = m; }
    const r = (lo + hi) / 2; return { annual: n >= 365 ? r : null, period: Math.pow(1 + r, n / 365) - 1 };
  }
  /* everything for one window. basis 'net' = after fees and the tax already paid; 'beforeTax' = tax counted as money taken out */
  function performance(ledger, values, from, to, basis = 'net') {
    const v = values.filter((x) => x.date <= to).sort((a, b) => (a.date < b.date ? -1 : 1)), a = v.filter((x) => x.date <= from).pop() || v[0], b = v[v.length - 1];
    if (!a || !b || a.date >= b.date) return null;
    const ext = flows(ledger, a.date, b.date), f = basis === 'beforeTax' ? ext.concat(taxFlows(ledger, a.date, b.date)) : ext;
    return { basis, from: a.date, to: b.date, start: a.value, end: b.value, deposited: net(ext), gain: b.value - a.value - net(f), twr: twr(v, f, a.date, b.date), xirr: xirr(a.value, b.value, f, a.date, b.date), quality: worst(quality(a.status), quality(b.status), f.map((x) => x.status)) };
  }

  /* ---- benchmark: the same money on the same days ----
     def: { key, name, prices (₪, dividends already inside), hedged, dividends, fees, tax, quality } */
  function benchmark(def, v0, f, from, to) {
    for (const k of ['prices', 'hedged', 'dividends', 'fees', 'tax']) if (def[k] == null) throw new Error('benchmark ' + def.key + ': missing ' + k);
    const p0 = on(def.prices, from), p1 = on(def.prices, to); if (p0 == null || p1 == null) return null;
    let u = v0 / p0; for (const x of f) { const p = next(def.prices, x.date) ?? on(def.prices, x.date); if (p == null) return null; u += x.amount / p; }
    if (u < 0) return null;
    return { key: def.key, end: u * p1, gain: u * p1 - v0 - net(f), twr: p1 / p0 - 1, assumptions: { hedged: def.hedged, dividends: def.dividends, fees: def.fees, tax: def.tax }, quality: worst(def.quality || 'estimated', f.map((x) => x.status)) };
  }

  /* ---- which security a line belongs to ----
     Statements print dividends, taxes and some fees with a ticker only, and trades entered before their statement have no code either.
     Such a line gets a security's code only when there is exactly one it can be. Anything else is listed in issues and never guessed:
       ambiguous   several securities have this symbol and more than one was held then (or none)
       unknown     no security with this symbol was ever traded
       not held    the one security with this symbol wasn't held around that day
       currency    a trade in another currency than the only security with this symbol
     A trade of a symbol that has no code anywhere yet (bought since the last statement) is kept under its symbol. */
  const HELD_AFTER = 120;                                                             // a dividend can be paid months after the last day of holding
  function identify(ledger) {
    const codes = {}, moves = {}, cur = {}, out = [], issues = [], put = (k, e) => { (moves[k] ??= []).push([e.date, e.units]); if (e.kind === 'buy' || e.kind === 'sell') (cur[k] ??= new Set()).add(e.currency || 'USD'); };
    for (const e of live(ledger)) if (e.code && e.symbol && e.units) { (codes[e.symbol] ??= new Set()).add(e.code); put(e.code, e); }
    const need = (e) => !e.code && e.symbol && !DEAD.test(e.status), flag = (e, reason) => { issues.push({ type: 'line', reason, date: e.date, kind: e.kind, symbol: e.symbol, units: e.units || 0, ils: e.ils || 0, usd: e.usd || 0 }); return { ...e, unresolved: reason }; };
    const got = new Map();
    for (const e of ledger) if (need(e) && e.units) {                                  // trades first: they decide what was held
      const c = [...(codes[e.symbol] || [])], k = c.length === 1 ? c[0] : '';
      if (c.length > 1) got.set(e, flag(e, 'ambiguous'));
      else if (k && (e.kind === 'buy' || e.kind === 'sell') && cur[k] && e.currency && !cur[k].has(e.currency)) got.set(e, flag(e, 'currency'));
      else { got.set(e, k ? { ...e, code: k } : e); put(k || e.symbol, e); }
    }
    const heldAt = (k, d) => { let u = 0, end = null; for (const [x, n] of [...(moves[k] || [])].sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : b[1] - a[1]))) { if (x > d && days(d, x) > 7) break; u += n; end = u > 1e-6 ? null : x; if (u > 1e-6 && x > d) return true; } return u > 1e-6 || (end != null && days(end, d) <= HELD_AFTER); };
    for (const e of ledger) {
      if (!need(e) || e.units) { out.push(got.get(e) || e); continue; }
      const c = [...(codes[e.symbol] || [])], all = c.length ? c : moves[e.symbol] ? [e.symbol] : [], was = all.filter((k) => heldAt(k, e.date));
      out.push(!all.length ? flag(e, 'unknown') : was.length === 1 ? (was[0] === e.symbol && !c.length ? e : { ...e, code: was[0] }) : flag(e, all.length === 1 ? 'not held' : 'ambiguous'));
    }
    return { ledger: out, issues };
  }

  /* ---- positions, open and closed, by average cost ---- */
  /* fx: the dollar series, or one series per currency { USD: [[date, rate]…], EUR: … }. A currency without a rate gives null in ₪. */
  const rateOn = (fx, cur, d) => (cur === 'ILS' ? 1 : on((Array.isArray(fx) ? (cur === 'USD' ? fx : null) : fx && fx[cur]) || [], d));
  /* every figure in a position's own currency really is in that currency: an amount in another one (shares moved in at a ₪ price)
     is converted at that day's rate and the position is marked converted; without a rate the figure is unknown */
  function positions(ledger, fx) {
    const P = {}, ev = live(identify(ledger).ledger).filter((e) => e.date && !(e.unresolved && !e.units)).sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0)), add = (a, b) => (a == null || b == null ? null : a + b);
    const key = (e) => (e.unresolved ? '?' + e.symbol : e.code || e.symbol), own = {};
    for (const w of [(e) => e.kind !== 'rights', (e) => /^transfer/.test(e.kind) === false && e.kind !== 'rights']) for (const e of ev) if (e.units && w(e)) own[key(e)] = e.currency || 'USD';      // its currency = the one it was last traded in
    const at = (k, e) => (P[k] ??= { code: k, symbol: e.symbol, currency: null, units: 0, cost: 0, costIls: 0, realized: 0, realizedIls: 0, dividends: 0, dividendsIls: 0, fees: 0, feesIls: 0, bought: 0, boughtFor: 0, boughtIls: 0, sold: 0, soldFor: 0, movedOut: 0, converted: false, oversold: false, first: e.date, last: e.date, status: 'verified' });
    /* the ledger has two cash columns; an amount in any other currency is units × price */
    const paid = (e, cur) => { const c = cur === 'USD' ? e.usd : cur === 'ILS' ? e.ils : 0; return c || -e.units * (e.price || 0); };
    const into = (p, v, cur, d) => { const c = own[p.code] || cur; if (cur === c || !v) return v; const a = rateOn(fx, cur, d), b = rateOn(fx, c, d); p.converted = true; return a == null || b == null ? null : v * a / b; };
    /* a statement can list a same-day sale above its purchase: that purchase counts first, so nothing is sold that wasn't there yet */
    const held = {}; for (let i = 0; i < ev.length; i++) { const e = ev[i], k = key(e); if (e.units < 0 && (held[k] || 0) + e.units < -1e-6) { const j = ev.findIndex((x, n) => n > i && x.date === e.date && key(x) === k && x.units > 0); if (j > 0) { ev.splice(i, 0, ev.splice(j, 1)[0]); i--; continue; } } if (e.units) held[k] = (held[k] || 0) + e.units; }
    for (const e of ev) {
      const k = key(e); if (!k) continue; const cur = e.currency || 'USD', r = rateOn(fx, cur, e.date);
      if (e.kind === 'fee' || e.kind === 'dividend' || e.kind === 'dividend_tax') {
        const p = at(k, e), v = e.usd || e.ils, c = e.usd ? 'USD' : 'ILS', q = rateOn(fx, c, e.date), x = q == null ? null : v * q, y = into(p, v, c, e.date);
        if (e.kind === 'fee') { p.fees = add(p.fees, y); p.feesIls = add(p.feesIls, x); } else { p.dividends = add(p.dividends, y); p.dividendsIls = add(p.dividendsIls, x); } continue;
      }
      if (!e.units) continue; const p = at(k, e); p.last = e.date; p.status = worst(p.status, quality(e.status)); p.currency = own[k] || cur;
      if (e.units > 0) { const c0 = e.kind === 'buy' ? Math.abs(paid(e, cur)) : e.units * (e.price || 0), ils = r == null ? null : c0 * r, c = into(p, c0, cur, e.date); p.units += e.units; p.cost = add(p.cost, c); p.costIls = add(p.costIls, ils); p.bought += e.units; p.boughtFor = add(p.boughtFor, c); p.boughtIls = add(p.boughtIls, ils); }
      else {
        const got = paid(e, cur), part = p.units > 0 ? Math.min(1, -e.units / p.units) : 1; if (-e.units > p.units + 1e-6) p.oversold = true;
        if (e.kind === 'transfer_out') p.movedOut -= e.units;                             // moved to another account: it takes its cost along, nothing was earned
        else {
          const g = into(p, got, cur, e.date);
          p.realized = g == null || p.cost == null || p.realized == null ? null : p.realized + g - p.cost * part; p.realizedIls = r == null || p.costIls == null || p.realizedIls == null ? null : p.realizedIls + got * r - p.costIls * part; if (e.kind !== 'expired') { p.sold -= e.units; p.soldFor = add(p.soldFor, g); }      // expired rights leave for nothing, but weren't sold
        }
        if (p.cost != null) p.cost -= p.cost * part; if (p.costIls != null) p.costIls -= p.costIls * part; p.units += e.units;
        if (Math.abs(p.units) < 1e-6) { p.units = 0; p.cost = 0; p.costIls = 0; }
      }
    }
    return Object.values(P).filter((p) => p.currency).map((p) => ({ ...p, code: p.code.replace(/^\?/, ''), open: p.units > 0 }));
  }
  /* what the account was worth on each day, from the ledger and daily prices. prices: { SYMBOL: series in its own currency };
     a security without a daily price stays at its last trade price. Returns null for a day without a dollar rate,
     or without the rate of another currency held that day (rates: { EUR: series, … }). */
  /* shares that came for nothing (rights, a bonus) don't make the others worth nothing: the last price above zero stays. After a split each share is worth its part of it */
  const SPLIT = /split|פיצול/i;
  function valueLine(ledger, prices, fx, dates, rates) {
    const ev = live(identify(ledger).ledger).filter((e) => e.date).sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0)), units = {}, info = {}, seen = {}; let i = 0, ils = 0, usd = 0;
    for (const e of ev) if (e.code && e.units) (seen[e.symbol] ??= new Set()).add(e.code);      // one symbol, two securities: a price by symbol could be the other one's
    return dates.map((d) => {
      for (; i < ev.length && ev[i].date <= d; i++) { const e = ev[i], k = e.code || e.symbol; ils += e.ils || 0; usd += e.usd || 0; if (e.units) { units[k] = (units[k] || 0) + e.units; if (Math.abs(units[k]) < 1e-6) delete units[k]; const x = info[k] || {}, n = units[k], f = SPLIT.test(e.kind) && n > e.units ? (n - e.units) / n : 1; info[k] = { s: e.symbol, c: e.currency, p: e.price > 0 ? e.price : (x.p ?? 0) * f }; } }
      const r = on(fx, d); if (r == null) return [d, null]; let v = ils + usd * r;
      for (const k in units) { const x = info[k], own = prices[k] || (seen[x.s] && seen[x.s].size > 1 ? null : prices[x.s]), p = (own && on(own, d)) ?? x.p; const q = x.c === 'USD' ? r : rateOn(rates, x.c, d); if (q == null) return [d, null]; v += units[k] * p * q; }
      return [d, v];
    });
  }
  /* which bank rows make up a transfer of this size: one row of exactly that amount, else the smallest group that adds up to it.
     Fees and other payments on the same days never matter. Returns [] when nothing fits. */
  function matchTransfer(rows, amount) {
    const eq = (x) => Math.abs(x - amount) <= 1, one = rows.filter((r) => eq(r.amount)); if (one.length) return [one[one.length - 1]];
    const c = rows.filter((r) => r.amount > 0 && r.amount < amount).sort((a, b) => b.amount - a.amount).slice(0, 14);
    for (let n = 2; n <= 4; n++) { const pick = (from, left, sum) => { if (!left) return eq(sum) ? [] : null; for (let k = from; k < c.length; k++) { if (sum + c[k].amount > amount + 1) continue; const r = pick(k + 1, left - 1, sum + c[k].amount); if (r) return [c[k], ...r]; } return null; }, g = pick(0, n, 0); if (g) return g; }
    return [];
  }
  /* bank transfers to (+) or from (−) the account since the last statement that the ledger doesn't have yet: money on its way */
  function inTransit(bank, ledger, since) {
    const re = /אקסלנס|excellence/i, left = flows(ledger, since).map((f) => ({ date: f.date, amount: f.amount })), out = [];
    for (const b of bank) { const d = String(b.date).slice(0, 10); if (!(b.amount > 0) || d <= since || !re.test(b.what + ' ' + b.note)) continue; const a = /^out$/i.test(b.dir) ? b.amount : -b.amount, i = left.findIndex((f) => Math.abs(f.amount - a) <= 1 && Math.abs(days(f.date, d)) <= 10); if (i >= 0) left.splice(i, 1); else out.push({ date: d, amount: a, status: 'in transit' }); }
    return out;
  }
  const cash = (ledger, to) => live(ledger).filter((e) => !to || e.date <= to).reduce((c, e) => ({ ils: c.ils + (e.ils || 0), usd: c.usd + (e.usd || 0) }), { ils: 0, usd: 0 });
  /* a dollar holding's ₪ profit = price part (at the dollar rate paid) + dollar part (the rate change on today's value) */
  function splitCurrency(units, price, costUsd, costIls, fxNow) { const f0 = costIls / costUsd, v = units * price; return { total: v * fxNow - costIls, price: (v - costUsd) * f0, currency: v * (fxNow - f0) }; }

  /* ---- performance against an index fund (Stage C) ----
     Three questions, never mixed in one figure:
     · what happened: the portfolio as it is against the same deposits and withdrawals in the fund. The tax the owner paid is NOT taken from the fund:
       whoever just holds a fund pays tax only when selling, so the fund pays taxRate on the profit part of what is withdrawn from it, and nothing else
     · the investments alone, before tax: time-weighted return before tax against the change of the fund's price (no tax assumption at all)
     · if everything were sold today: the same rate on the profit not yet realized, on both sides (openTax). An estimate
     The portfolio's commissions and conversions are already in its value, so the fund is charged the costs it is given on each purchase and sale */
  const median = (a) => { if (!a.length) return null; const s = [...a].sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
  /* the owner's usual costs, read from the ledger: fx = margin of a dollar conversion over the official rate, trade = $ per foreign trade,
     buy / sell = share of an Israeli fund purchase / sale. null = too few examples to say */
  function costs(ledger, fx) {
    const L = live(ledger), few = (a, k) => (a.length >= k ? median(a) : null), day = {};
    const conv = L.filter((e) => e.kind === 'fx' && e.ils && e.usd).map((e) => { const r = on(fx, e.date); return r == null ? null : (Math.abs(e.ils / e.usd) / r - 1) * (e.usd > 0 ? 1 : -1); }).filter((x) => x != null);
    const foreign = new Set(L.filter((e) => (e.kind === 'buy' || e.kind === 'sell') && e.currency === 'USD').map((e) => e.date + ' ' + e.symbol));
    for (const e of L) if (e.kind === 'fee' && e.usd && foreign.has(e.date + ' ' + e.symbol)) day[e.date + ' ' + e.symbol] = (day[e.date + ' ' + e.symbol] || 0) - e.usd;
    const il = (k) => L.filter((e) => e.kind === k && e.currency === 'ILS' && e.ils).map((e) => (e.fee || 0) / Math.abs(e.ils)), c = few(conv, 3);
    return { fx: c == null ? null : Math.max(0, c), trade: few(Object.values(day), 3), buy: few(il('buy'), 1), sell: few(il('sell'), 1) };
  }
  /* the fund day by day. Money buys on the first trading day after it arrives and waits as cash until then.
     o: cost(amount, date) in ₪ for each purchase or sale, taxRate on the profit part of a withdrawal, by average cost;
     basis: what the starting money had cost (default: its value then), so profit from before the start isn't forgiven */
  function fundLine(prices, v0, f, dates, o = {}) {
    const p0 = on(prices, dates[0]); if (p0 == null) return null;
    const q = [...f].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0)).map((x) => { const i = find(prices, x.date), j = i >= 0 && prices[i][0] === x.date ? i : i + 1; return { ...x, at: j < prices.length ? prices[j] : null }; });
    let u = v0 / p0, basis = o.basis ?? v0, cost = 0, tax = 0, profit = 0; const line = [], done = new Set();
    for (const d of dates) {
      let wait = 0;
      for (const x of q) {
        if (x.date > d) break; if (done.has(x)) continue;
        if (!x.at || x.at[0] > d) { wait += x.amount; continue; }
        const p = x.at[1], c = o.cost ? o.cost(x.amount, x.at[0]) : 0; done.add(x); cost += c;
        if (x.amount > 0) { u += (x.amount - c) / p; basis += x.amount - c; }
        else { const avg = u > 0 ? basis / u : p, t = (o.taxRate || 0) * Math.max(0, p - avg), n = (c - x.amount) / (p - t); tax += n * t; u -= n; basis -= n * avg; if (u < -1e-9) return null; }
      }
      const p = on(prices, d); if (p == null) return null;
      profit = u * p - basis; line.push({ date: d, value: u * p + wait });
    }
    return { line, cost, tax, profit };
  }
  /* W: { from, to, start, end, flows, dates }. o: cost, taxRate (default 25%), basis. openTax = the tax if the fund were sold on the last day */
  function compare(W, prices, o = {}) {
    if (!prices || !prices.length) return null;
    const rate = o.taxRate ?? 0.25, f = W.flows, r = fundLine(prices, W.start, f, W.dates, { cost: o.cost, taxRate: rate, basis: o.basis }); if (!r) return null;
    const end = r.line[r.line.length - 1].value;
    return { line: r.line, end, diff: W.end - end, gain: end - W.start - net(f), cost: r.cost, fundTax: r.tax, openTax: rate * Math.max(0, r.profit), flows: f, mine: xirr(W.start, W.end, f, W.from, W.to), fund: xirr(W.start, end, f, W.from, W.to) };
  }
  const annual = (r, from, to) => { const k = days(from, to); return k >= 365 && r != null ? Math.pow(1 + r, 365 / k) - 1 : null; };
  /* a hypothetical amount is shown no finer than it is known: ₪100, or ₪10 below ₪1,000 */
  const tidy = (v) => { const s = Math.abs(v) >= 1000 ? 100 : 10; return Math.round(v / s) * s || 0; };

  /* the best known price of a security on a day: that week's close; else the latest statement or trade of the last 45 days; else null.
     own: { code: series } for a security priced in another way */
  function priceBook(ledger, market, statements, own = {}) {
    const L = live(identify(ledger).ledger).filter((e) => e.symbol && e.units), codes = {}, memo = {}; for (const e of L) (codes[e.symbol] ??= new Set()).add(e.code || e.symbol);
    const asc = (a) => a.sort((x, y) => (x[0] < y[0] ? -1 : x[0] > y[0] ? 1 : 0));
    return (code, symbol, d) => {
      const m = (memo[code] ??= { close: own[code] || (codes[symbol] && codes[symbol].size > 1 ? [] : asc(market.filter((r) => r[symbol] > 0).map((r) => [r.date, r[symbol]]))),
        seen: asc(L.filter((e) => (e.code || e.symbol) === code && e.price > 0).map((e) => [e.date, e.price]).concat(statements.filter((r) => (r.code || r.symbol) === code && r.units && r.price > 0).map((r) => [r.date, r.price]))) });
      return on(m.close, d) ?? on(m.seen, d, 45);
    };
  }
  /* what each holding added in ₪ between two days: value change − money put in + dividends after their tax. Capital gains tax and commissions
     are listed apart; rest = cash, interest and conversions. The parts always add up to gain. A holding without a price has gain null (partial).
     o: priceAt(code, symbol, date), rateAt(currency, date), ends: { code: ₪ value on screen today } */
  function contribution(ledger, from, to, gain, o) {
    const C = {}; let tax = 0, fees = 0; const ils = (e) => (e.ils || 0) + (e.usd ? e.usd * o.rateAt('USD', e.date) : 0);
    const at = (e) => { const k = e.unresolved ? '?' + e.symbol : e.code || e.symbol; return (C[k] ??= { code: k, symbol: e.symbol, u0: 0, u1: 0, flow: 0, dividends: 0, currency: 'USD' }); };
    for (const e of live(identify(ledger).ledger).filter((x) => x.date <= to)) {
      const inside = e.date > from;
      if (e.symbol && e.units) { const c = at(e); c.currency = e.currency || 'USD'; c.u1 += e.units; if (!inside) c.u0 += e.units; else c.flow += ils(e) || -e.units * (e.price || 0) * o.rateAt(c.currency, e.date); continue; }
      if (!inside) continue;
      if (e.kind === 'dividend' || e.kind === 'dividend_tax') at(e).dividends += ils(e);
      else if (e.kind === 'tax' || e.kind === 'tax_refund') tax += ils(e);
      else if (e.kind === 'fee') fees += ils(e);
    }
    const parts = [], val = (c, u, d) => { if (Math.abs(u) < 1e-6) return 0; const p = o.priceAt(c.code, c.symbol, d), r = c.currency === 'ILS' ? 1 : o.rateAt(c.currency, d); return p == null || r == null ? null : u * p * r; };
    for (const c of Object.values(C)) {
      const closed = Math.abs(c.u1) < 1e-6, a = val(c, c.u0, from), b = !closed && o.ends[c.code] != null ? o.ends[c.code] : val(c, c.u1, to), g = a == null || b == null ? null : b - a + c.flow + c.dividends;
      if (g == null || Math.abs(g) >= 0.5) parts.push({ code: c.code, symbol: c.symbol, gain: g, dividends: c.dividends, closed });
    }
    parts.sort((x, y) => (y.gain ?? -Infinity) - (x.gain ?? -Infinity));
    return { parts, tax, fees, rest: gain - parts.reduce((s, p) => s + (p.gain || 0), 0) - tax - fees, partial: parts.some((p) => p.gain == null) };
  }

  const api = { days, on, next, anchored, fundDay, fundSeries, times, valueLine, matchTransfer, inTransit, flows, taxFlows, net, dietz, twr, xirr, performance, benchmark, costs, fundLine, compare, annual, tidy, priceBook, contribution, identify, positions, cash, splitCurrency, worst, live };
  root.ArnakInvest = api; if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);

;
/* Arnak · currencies and exchange rates. Pure functions: no page, no storage, no network.
   Every amount stays in the currency it happened in. A base currency is only a way to show totals: changing it changes no record.
   A rate is one that was published on the day, or on the last day before it with one, at most 7 days back. Otherwise the answer is null and whoever adds up says the total is partial. Never a rate from later, never a guess. */
(function (root) {
  'use strict';
  const DAY = 864e5, t = (d) => Date.parse(d + 'T00:00:00Z'), days = (a, b) => Math.round((t(b) - t(a)) / DAY);
  /* prices quoted in a hundredth: pence, agorot, South African cents */
  const MINOR = { GBX: ['GBP', 100], GBp: ['GBP', 100], ILA: ['ILS', 100], ILX: ['ILS', 100], ZAC: ['ZAR', 100], ZAc: ['ZAR', 100] };
  const code = (c) => { const s = String(c == null ? '' : c).trim(); return MINOR[s] ? MINOR[s][0] : s.toUpperCase(); }, major = (v, c) => { const m = MINOR[String(c == null ? '' : c).trim()]; return v == null ? null : m ? v / m[1] : v; };
  const isCode = (c) => /^[A-Z]{3}$/.test(c);

  /* list = [{ date, from, to, rate }] (1 from = rate to) → a book of rates */
  function book(list) {
    const P = {}; for (const r of list) { const a = code(r.from), b = code(r.to); if (!isCode(a) || !isCode(b) || a === b || !(r.rate > 0) || !Number.isFinite(r.rate) || !r.date) continue; ((P[a] ??= {})[b] ??= []).push([r.date.slice(0, 10), r.rate]); }
    for (const a in P) for (const b in P[a]) P[a][b] = [...new Map(P[a][b].sort((x, y) => (x[0] < y[0] ? -1 : x[0] > y[0] ? 1 : 0)))];
    return P;
  }
  function last(s, d, max) { let lo = 0, hi = s.length - 1, r = -1; while (lo <= hi) { const m = (lo + hi) >> 1; if (s[m][0] <= d) { r = m; lo = m + 1; } else hi = m - 1; } return r < 0 || days(s[r][0], d) > max ? null : s[r]; }
  /* one step: as published, or the other way round; the fresher of the two */
  function step(P, a, b, d, max) { const x = P[a] && P[a][b] && last(P[a][b], d, max), y = P[b] && P[b][a] && last(P[b][a], d, max); return x && (!y || x[0] >= y[0]) ? { rate: x[1], date: x[0] } : y ? { rate: 1 / y[1], date: y[0] } : null; }
  /* 1 from = ? to on a day → { rate, date, via } or null. Without a published pair it goes through one currency both have a rate with, both of them inside the 7 days */
  function rate(P, from, to, d, max = 7) {
    const a = code(from), b = code(to); if (!isCode(a) || !isCode(b)) return null; if (a === b) return { rate: 1, date: d, via: '' };
    const one = step(P, a, b, d, max); if (one) return { ...one, via: '' };
    const all = new Set(); for (const x in P) { all.add(x); for (const y in P[x]) all.add(y); } let best = null;
    for (const c of [...all].sort()) { if (c === a || c === b) continue; const x = step(P, a, c, d, max), y = x && step(P, c, b, d, max); if (!y) continue; const date = x.date < y.date ? x.date : y.date; if (!best || date > best.date) best = { rate: x.rate * y.rate, date, via: c }; }
    return best;
  }
  const convert = (P, v, from, to, d) => { if (v == null) return null; if (v === 0) return isCode(code(from)) ? 0 : null; const r = rate(P, from, to, d); return r ? major(v, from) * r.rate : null; };
  /* items = [{ value, currency, date, name }] added up in one currency. What has no value or no rate is named, never counted as 0 */
  function total(P, items, to) { let sum = 0, n = 0; const missing = []; for (const x of items) { const v = convert(P, x.value, x.currency, to, x.date); if (v == null) missing.push(x.name); else { sum += v; n++; } } return { value: n || !items.length ? sum : null, partial: missing.length > 0, missing }; }

  /* what a written amount says about its currency: '€50' → ['EUR']. '$' belongs to several, so it contradicts only a currency that isn't a dollar */
  const DOLLARS = ['USD', 'CAD', 'AUD', 'NZD', 'SGD', 'HKD', 'MXN', 'TWD'], SIGNS = [['₪', ['ILS']], ['€', ['EUR']], ['£', ['GBP', 'EGP', 'LBP']], ['¥', ['JPY', 'CNY']], ['₹', ['INR']], ['₽', ['RUB']], ['₺', ['TRY']], ['₩', ['KRW']], ['฿', ['THB']], ['₱', ['PHP']], ['zł', ['PLN']], ['C$', ['CAD']], ['A$', ['AUD']], ['US$', ['USD']], ['HK$', ['HKD']], ['NZ$', ['NZD']], ['AU$', ['AUD']], ['CA$', ['CAD']], ['CDN$', ['CAD']], ['₫', ['VND']], ['₦', ['NGN']], ['₴', ['UAH']], ['₸', ['KZT']], ['৳', ['BDT']], ['NT$', ['TWD']], ['MX$', ['MXN']], ['SG$', ['SGD']], ['S$', ['SGD']], ['R$', ['BRL']], ['$', DOLLARS]];
  const KNOWN = /\b(USD|EUR|GBP|ILS|CAD|AUD|NZD|CHF|JPY|CNY|SEK|NOK|DKK|PLN|CZK|HUF|RON|BGN|TRY|INR|IDR|KRW|THB|PHP|MYR|SGD|HKD|BRL|MXN|ZAR|AED|SAR|QAR|KWD|JOD|EGP|TWD|VND|UAH|ISK|RUB|RSD|GEL|KZT|PKR|LKR|BDT|ARS|CLP|COP|PEN|UYU|MAD|TND|NGN|KES|GHS|JMD|LBP)\b/;
  /* names of currencies in words. A dollar belongs to several */
  const NAMES = [[/\beuros?\b|יורו|אירו/i, ['EUR']], [/\bpounds?\b|\bsterling\b|ליש["״]ט/i, ['GBP', 'EGP', 'LBP']], [/\bshekels?\b|\bnis\b|שקל|ש["״']{0,2}ח(?![א-ת])/i, ['ILS']], [/(^|[^\p{L}])kr(?![\p{L}])|\bkron(a|or|er|e)\b|\bkroner\b/iu, ['SEK', 'NOK', 'DKK', 'ISK']], [/k[cč](?!\p{L})|\bkorun/iu, ['CZK']], [/(^|[^\p{L}])ft(?!\p{L})|forint/iu, ['HUF']], [/(^|[^\p{L}])lei(?!\p{L})/iu, ['RON']], [/(^|[^\p{L}])rs(?!\p{L})|\brupees?\b/iu, ['INR', 'PKR', 'LKR']], [/(^|[^\p{L}])rm(?!\p{L})|ringgit/iu, ['MYR']], [/(^|[^\p{L}])rp(?!\p{L})|rupiah/iu, ['IDR']], [/(^|[^\p{L}])tl(?!\p{L})|\bliras?\b|לירות טורקיות/iu, ['TRY']], [/\byens?\b/i, ['JPY']], [/\b(yuan|rmb|renminbi)\b/i, ['CNY']], [/(^|[^\p{L}])s?fr(?!\p{L})|\bfrancs?\b|פרנק/iu, ['CHF']], [/z[lł](?!\p{L})|z[lł]ot/iu, ['PLN']], [/\bbahts?\b/i, ['THB']], [/\d\s*won\b/i, ['KRW']], [/\breais\b/i, ['BRL']], [/\bquid\b|פאונד|לירות? שטרלינג/i, ['GBP']], [/\bfranken\b/i, ['CHF']], [/(^|[^\p{L}])руб/iu, ['RUB']], [/(^|[^\p{L}])грн/iu, ['UAH']], [/זלוטי/, ['PLN']], [/\bdhs?\b/i, ['AED', 'MAD']], [/\bpesos?\b/i, ['MXN', 'PHP', 'ARS', 'CLP', 'COP', 'UYU']], [/\brubles?\b|\broubles?\b|רובל/i, ['RUB']], [/\bdirhams?\b/i, ['AED', 'MAD']], [/\briyals?\b/i, ['SAR', 'QAR']], [/\bdollars?\b|דולר/i, DOLLARS]];
  function written(text) { const s = String(text == null ? '' : text), m = KNOWN.exec(s.toUpperCase()); if (m) return [m[1]]; const name = /[a-zא-ת]/i.test(s) && NAMES.find(([re]) => re.test(s)); if (name) return name[1]; const hit = SIGNS.filter(([g]) => g.length > 1 && s.includes(g))[0] || SIGNS.find(([g]) => s.includes(g)); return hit ? hit[1] : []; }
  const contradicts = (text, currency) => { if (text == null || /^-?[\d.,]*$/.test(text)) return false; const one = /^-?([₪€£$])-?[\d.,]*\d$/.exec(text); if (one) return !SIGNS.find(([g]) => g === one[1])[1].includes(code(currency)); const w = written(text); return w.length > 0 && !w.includes(code(currency)); };
  const cents = (v) => (v == null ? null : Math.round((v + Math.sign(v) * 1e-9) * 100) / 100);

  const API = { code, major, isCode, book, rate, convert, total, written, contradicts, days, cents };
  if (typeof module !== 'undefined' && module.exports) module.exports = API; else root.ArnakMoney = API;
})(typeof window !== 'undefined' ? window : globalThis);

;
/* Arnak · the tabs of the investment book as clean rows: Accounts, Activity, Positions, Securities, Debts, Rates, Prices. Pure functions.
   Columns are found by their heading, in any order. A row that can't be understood is left out and listed in issues with its row number: never half-read, never read as 0.
   issues = [{ tab, row, why, what }]. why: words of code (missing, unknown, unreadable, currency, repeated, …), put into the owner's language by the screen. */
(function (root) {
  'use strict';
  const node = typeof module !== 'undefined' && module.exports, M = node ? require('./money.js') : root.ArnakMoney, R = node ? require('./read.js') : root.ArnakRead;
  const PLAIN = /^-?[\d.,]*$/;          // only digits: no word and no currency to look for
  const text = (v) => { const s = String(v == null ? '' : v); return /\s/.test(s) ? s.replace(/\s+/g, ' ').trim() : s; }, low = (v) => text(v).toLowerCase(), word = (v) => low(v).replace(/[\s-]+/g, '_');
  const HEAD = { account: ['account id'], id: ['account id', 'account', 'code'], quantity: ['qty', 'units', 'shares'], type: ['kind', 'action'], symbol: ['ticker'], as_of: ['updated', 'value date', 'balance date'], google: ['google symbol', 'price source'], payment_words: ['bank words'], price_now: ['price'], fingerprint: ['id'], former_symbols: ['former symbol', 'was'] };
  function table(values, fields) {
    const h = (values[0] || []).map(low), at = {}; for (const f of fields) { const names = [f.replace(/_/g, ' '), ...(HEAD[f] || [])]; at[f] = names.map((n) => h.indexOf(n)).find((i) => i >= 0) ?? -1; }
    return { at, rows: values.slice(1).map((r, i) => ({ row: i + 2, get: (f) => (at[f] < 0 ? '' : r[at[f]] ?? '') })).filter((x) => fields.some((f) => text(x.get(f)) !== '')) };
  }
  /* two names of one account: capitals and spaces don't matter */
  const key = (v) => text(v).replace(/\s+/g, ' ').toLowerCase();
  /* where a heading of docs/book.md stands in a tab, also when the owner wrote it in one of its other names */
  /* Ticker is another word for Symbol, unless the tab has both */
  function column(head, name) { const h = (head || []).map(low), n = low(name); if (n === 'ticker') return h.includes('symbol') ? h.indexOf(n) : -1; const f = Object.keys(HEAD).find((k) => k.replace(/_/g, ' ') === n || HEAD[k].includes(n)); return [n, ...(f ? [f.replace(/_/g, ' '), ...HEAD[f]] : [])].map((x) => h.indexOf(x)).find((i) => i >= 0) ?? -1; }
  const reader = (o) => ({ num: (v) => (typeof v === 'string' && !PLAIN.test(v) && (v.match(/\p{L}{3,}/gu) || []).some((w) => M.written(w).length === 0) ? null : R.number(v, o)), day: (v) => R.date(v, o && o.order) });
  const has = (v) => text(v) !== '';

  /* group: investments, retirement, bank. detail: movements (the Activity tab), positions (holdings at a date), value (typed), investments (the row with this name in the Investments tab), ledger (the Ledger tab), bank (the Bank tab) */
  const GROUPS = ['investments', 'retirement', 'bank'], DETAIL = ['movements', 'positions', 'value', 'investments', 'ledger', 'bank'];
  function accounts(values, o) {
    const T = table(values, ['id', 'name', 'institution', 'type', 'group', 'currency', 'tax', 'detail', 'status', 'cost_method', 'value', 'as_of', 'note']), F = reader(o), issues = [], out = [], used = new Set(), bad = (x, why, what) => { issues.push({ tab: 'Accounts', row: x.row, why, what }); };
    for (const x of T.rows) {
      const id = text(x.get('id')), currency = M.code(x.get('currency')); if (!id) { bad(x, 'missing', 'id'); continue; } if (used.has(low(id))) { bad(x, 'repeated', id); continue; } if (!M.isCode(currency)) { bad(x, has(x.get('currency')) ? 'unreadable' : 'missing', 'currency'); continue; }
      const group = low(x.get('group')), detail = low(x.get('detail')) || 'movements', method = low(x.get('cost_method')) || 'average'; if (!GROUPS.includes(group)) { bad(x, has(group) ? 'unknown' : 'missing', 'group'); continue; } if (!DETAIL.includes(detail)) { bad(x, 'unknown', detail); continue; } if (!['average', 'fifo'].includes(method)) { bad(x, 'unknown', method); continue; }
      let value = null, date = ''; if (detail === 'value') { value = F.num(x.get('value')); date = F.day(x.get('as_of')); if (value != null && M.contradicts(x.get('value'), currency)) { bad(x, 'currency', text(x.get('value'))); value = null; } else if (value == null) bad(x, has(x.get('value')) ? 'unreadable' : 'missing', 'value'); if (!date) bad(x, has(x.get('as_of')) ? 'unreadable' : 'missing', 'date'); }
      else if (detail === 'movements' && group === 'bank' && has(x.get('value')) && !M.contradicts(x.get('value'), currency)) { value = F.num(x.get('value')); date = F.day(x.get('as_of')); if (!date) value = null; }          // a balance the owner typed, for an account whose statements have none
      used.add(low(id)); out.push({ id, row: x.row, name: text(x.get('name')) || id, institution: text(x.get('institution')), type: text(x.get('type')), group, currency, tax: text(x.get('tax')), detail, open: !/^(closed|no|undone)$/.test(low(x.get('status'))), method, value, date, note: text(x.get('note')) });
    }
    return { rows: out, issues };
  }

  /* Undone in Status: the app closed the account because its only import was undone (import/run.js). It is open again as soon as rows that count arrive for it, such as the corrected statement.
     A balance that was typed and closed because it is the same account (Note: same as …, ui/first-steps.js) counts again while that account is Undone. One the owner closed says Closed and stays closed. → the tab as it counts, the same list when nothing changes */
  function awake(accs, ...tabs) {
    const s = column(accs[0], 'Status'), id = column(accs[0], 'Account ID'), off = (r) => key(r[s]) === 'undone'; if (s < 0 || id < 0 || !accs.some(off)) return accs; const note = column(accs[0], 'Note'), twin = (r) => (key(r[s]) === 'closed' && note >= 0 && key((/^\s*same as (.+)$/i.exec(String(r[note] ?? '')) || [])[1])) || '';
    const live = new Set(tabs.flatMap((t) => { const h = (t || [])[0], a = column(h, 'Account'), c = column(h, 'Status'); return a < 0 ? [] : t.slice(1).filter((r) => !/^cancell?ed$/.test(key(r[c]))).map((r) => key(r[a])); }));
    const gone = new Set(accs.filter((r) => off(r) && !live.has(key(r[id]))).map((r) => key(r[id])));
    const last = new Map(); accs.forEach((r) => { if (gone.has(twin(r))) last.set(twin(r), r); });          // typed twice: the later one
    return accs.map((r) => ((off(r) && live.has(key(r[id]))) || last.get(twin(r)) === r ? r.map((x, i) => (i === s ? 'Open' : x)) : r));
  }

  /* cancel = an earlier movement taken back, whole or in part: quantity and amount are the opposite of what it did. cash_in_lieu = money for a fraction of a share that a split or a merger left over
     amount = the change in the account's cash: + in, − out, after fee and tax. quantity = the change in units. The direction of a purchase or a sale is known from its type, whatever sign the file gave it */
  const TYPES = { buy: 1, sell: -1, dividend: 0, reinvest: 1, interest: 0, fee: 0, tax: 0, deposit: 0, contribution: 0, employer_match: 0, withdrawal: 0, transfer_in: 1, transfer_out: -1, fx: 0, split: 0, correction: 0, cash_in_lieu: 0, cancel: 0, spending: 0, income: 0, own_transfer: 0 }, CASH = ['spending', 'income', 'own_transfer'];
  /* CASH: movements of a bank account or a card. The sign counts: spending above 0 is a refund. own_transfer: between the owner's own accounts, also a card's bill; neither spending nor income.
     balance = what the account held after the movement, as the bank says it; below 0 is owed */
  function activity(values, accs, o) {
    const T = table(values, ['date', 'account', 'type', 'symbol', 'quantity', 'price', 'amount', 'currency', 'fee', 'tax', 'link', 'import', 'fingerprint', 'status', 'note', 'category', 'balance']), F = reader(o), issues = [], out = [], prints = new Map(), by = new Map(accs.map((a) => [low(a.id), a]));
    for (const x of T.rows) {
      const bad = (why, what) => { issues.push({ tab: 'Activity', row: x.row, account: text(x.get('account')), why, what: text(what) }); };
      if (/^(cancelled|canceled)$/.test(low(x.get('status')))) continue;                                      // an import that was undone: its rows stay in the Sheet and count for nothing
      const a = by.get(low(x.get('account'))), date = F.day(x.get('date')), type = word(x.get('type')); if (!a) { bad(has(x.get('account')) ? 'unknown' : 'missing', x.get('account') || 'account'); continue; } if (!date) { bad(has(x.get('date')) ? 'unreadable' : 'missing', x.get('date') || 'date'); continue; } if (!(type in TYPES)) { bad(type ? 'unknown' : 'missing', x.get('type') || 'type'); continue; }
      const raw = text(x.get('currency')), currency = raw ? M.code(raw) : a.currency; if (!M.isCode(currency)) { bad('unreadable', raw); continue; }
      const v = {}, broken = ['quantity', 'price', 'amount', 'fee', 'tax', 'balance'].find((f) => { v[f] = F.num(x.get(f)); return v[f] == null && has(x.get(f)); }); if (broken) { bad('unreadable', x.get(broken)); continue; }
      const odd = ['price', 'amount', 'fee', 'tax'].find((f) => M.contradicts(x.get(f), currency)); if (odd) { bad('currency', x.get(odd)); continue; }
      const print = text(x.get('fingerprint')); if (print) { const k = low(a.id) + '|' + print; if (prints.has(k)) { bad('repeated', 'row ' + prints.get(k)); continue; } prints.set(k, x.row); }
      const symbol = text(x.get('symbol')).toUpperCase(), side = TYPES[type]; let { quantity, amount } = v; const worked = amount == null && v.price != null && ['buy', 'sell', 'reinvest'].includes(type); const pounds = amount && quantity && v.price && Math.abs(amount / (quantity * v.price)) < 0.05; for (const f of ['price', 'amount', 'fee', 'tax']) if (!pounds || f === 'price') v[f] = M.major(v[f], raw); amount = v.amount;          // a price in pence beside an amount in pounds: the two together say so
      if (['buy', 'sell', 'reinvest', 'split', 'cancel'].includes(type) && (!symbol || !quantity)) { bad('missing', symbol ? 'quantity' : 'symbol'); continue; } if (/^transfer/.test(type) && !symbol && amount == null) { bad('missing', 'amount'); continue; } if (/^transfer/.test(type) && symbol && !quantity) { bad('missing', 'quantity'); continue; }
      if (['dividend', 'interest', 'fee', 'tax', 'deposit', 'contribution', 'employer_match', 'withdrawal', 'fx', 'cash_in_lieu', ...CASH].includes(type) && amount == null) { bad('missing', 'amount'); continue; }
      if (type === 'cash_in_lieu' && !symbol) { bad('missing', 'symbol'); continue; }
      if ((type === 'buy' || type === 'reinvest') && quantity < 0) { bad('direction', x.get('quantity')); continue; }          // a purchase of minus ten could be a sale or one taken back
      if (type === 'cash_in_lieu' && quantity != null) quantity = -Math.abs(quantity); if (side && quantity != null) quantity = side * Math.abs(quantity);
      if ((type === 'buy' || type === 'reinvest') && amount == null && v.price != null) amount = -(quantity * v.price + Math.abs(v.fee || 0) + Math.abs(v.tax || 0)); else if (type === 'sell' && amount == null && v.price != null) amount = -quantity * v.price - Math.abs(v.fee || 0) - Math.abs(v.tax || 0); else if (type === 'cancel' && amount == null && v.price != null) amount = -quantity * v.price + Math.abs(v.fee || 0) + Math.abs(v.tax || 0);
      if (['buy', 'sell', 'reinvest'].includes(type) && amount == null) { bad('missing', 'amount'); continue; }
      if (type === 'buy' || type === 'reinvest' || type === 'withdrawal' || (type === 'transfer_out' && !symbol)) amount = -Math.abs(amount); else if (type === 'sell' && amount < 0 && -amount <= Math.abs(v.fee || 0) + Math.abs(v.tax || 0) + 0.005) { /* a sale worth less than its fee costs money */ } else if (type === 'cancel') amount = amount == null ? null : -Math.sign(quantity) * Math.abs(amount); else if (['sell', 'deposit', 'contribution', 'employer_match'].includes(type) || (type === 'transfer_in' && !symbol)) amount = Math.abs(amount);
      out.push({ row: x.row, date, account: a.id, type, symbol, quantity: quantity || 0, price: v.price, amount, currency, fee: Math.abs(v.fee || 0), tax: Math.abs(v.tax || 0), link: text(x.get('link')), import: text(x.get('import')), print, ...(worked ? { worked } : {}), sure: !!print, note: text(x.get('note')), ...(CASH.includes(type) ? { category: text(x.get('category')), balance: M.major(v.balance, raw) } : {}) });
    }
    return { rows: out, issues };
  }

  /* a movement that was taken back never happened: it and its cancel count for nothing. Part of it: the rest stays, at the same price.
     The one meant has the same account, security and currency, the opposite direction and the same price, on or before the day of the cancel. One that isn't found, or could be several at different prices, is said and never guessed.
     What the two don't settle between them (a fee that wasn't paid back) stays as a fee. → { rows, issues } */
  function settle(rows) {
    const undo = rows.filter((r) => r.type === 'cancel'); if (!undo.length) return { rows, issues: [] }; const cut = new Map(), extra = [], issues = [], left = (r) => Math.abs(r.quantity) - (cut.get(r) ? cut.get(r).q : 0), by = new Map(); for (const r of rows) if (r.type !== 'cancel' && r.symbol && r.quantity) { const k = r.account + '|' + r.symbol; if (by.has(k)) by.get(k).push(r); else by.set(k, [r]); }
    for (const c of [...undo].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0))) {
      const q = Math.abs(c.quantity), split = (r) => r.type === 'split', share = (r) => q / Math.abs(r.quantity), rest = (r) => (c.amount == null || r.amount == null ? 0 : r.amount * share(r) + c.amount), say = (why, partial) => issues.push({ why, account: c.account, row: c.row, what: c.symbol, about: c.symbol, line: c.line, ...(partial ? { partial } : {}) });
      const fit = (by.get(c.account + '|' + c.symbol) || []).filter((r) => r.date <= c.date && left(r) >= q - 1e-6 && (split(r) ? !c.amount : r.currency === c.currency && Math.sign(r.quantity) === -Math.sign(c.quantity) && Math.abs(rest(r)) <= r.fee + r.tax + c.fee + c.tax + 0.02)), exact = fit.filter((r) => Math.abs(left(r) - q) < 1e-6), l0 = exact.length ? exact : fit, least = Math.min(...l0.map((r) => Math.abs(rest(r)))), l = l0.filter((r) => Math.abs(rest(r)) < least + 0.005), same = l.filter((r) => r.date === c.date), pick = (same.length ? same : l).at(-1);
      if (!pick) { say('cancel_alone', true); continue; } const kinds = new Set((same.length ? same : l).map((r) => [r.date, r.amount == null ? '' : (r.amount / r.quantity).toFixed(4), r.type].join('|'))); if (kinds.size > 1) say('cancel_unsure', c.amount == null);
      const k = cut.get(pick) || { q: 0, a: 0 }, res = rest(pick); k.q += q; k.a += (pick.amount || 0) * share(pick); cut.set(pick, k); if (Math.abs(res) >= 0.005) extra.push({ ...c, type: 'fee', quantity: 0, price: null, amount: res, fee: 0, tax: 0 });
    }
    const out = []; for (const r of rows) { if (r.type === 'cancel') continue; const k = cut.get(r); if (!k) { out.push(r); continue; } if (left(r) < 1e-6) continue; const s = left(r) / Math.abs(r.quantity); out.push({ ...r, quantity: r.quantity * s, amount: r.amount == null ? null : r.amount - k.a, fee: r.fee * s, tax: r.tax * s }); }
    return { rows: out.concat(extra), issues };
  }

  /* holdings at a date, for an account without its history. An empty symbol is cash. Only the newest date of each account counts */
  function positions(values, accs, o) {
    const T = table(values, ['account', 'date', 'symbol', 'quantity', 'price', 'currency', 'cost', 'value', 'import', 'status']), F = reader(o), issues = [], all = [], by = new Map(accs.map((a) => [low(a.id), a])), seen = new Map();
    for (const x of T.rows) {
      const a = by.get(low(x.get('account'))), date = F.day(x.get('date')), bad = (why, what) => { issues.push({ tab: 'Positions', row: x.row, account: text(x.get('account')), why, what: text(what), id: a ? a.id : '', date: date || '', about: text(x.get('symbol')).toUpperCase() }); }; if (/^cancell?ed$/.test(low(x.get('status')))) continue; if (!a) { bad('unknown', x.get('account') || 'account'); continue; } if (!date) { bad(has(x.get('date')) ? 'unreadable' : 'missing', x.get('date') || 'date'); continue; }
      const raw = text(x.get('currency')) || a.currency, currency = M.code(raw), v = {}, broken = ['quantity', 'price', 'cost', 'value'].find((f) => { v[f] = F.num(x.get(f)); return v[f] == null && has(x.get(f)); }), odd = ['price', 'cost', 'value'].find((f) => M.contradicts(x.get(f), currency)); if (!M.isCode(currency)) { bad('unreadable', raw); continue; } if (broken) { bad('unreadable', x.get(broken)); continue; } if (odd) { bad('currency', x.get(odd)); continue; }
      const symbol = text(x.get('symbol')).toUpperCase(); if (symbol ? v.quantity == null : v.value == null) { bad('missing', symbol ? 'quantity' : 'value'); continue; }
      const k = [low(a.id), date, symbol, currency].join('|'); const from = text(x.get('import')); if (seen.has(k) && !(o && o.parts) && (!from || seen.get(k) !== from)) { bad('repeated', symbol || 'cash'); continue; } seen.set(k, from);          // one file may list a holding in several lines: they are parts of it, and the book adds them up
      /* a row in pence: cash is pence, as written. Brokers write the price in pence and often the value and the cost in pounds: the price and the number of shares tell which. The cost is written like the value. Without them it isn't known, and is never taken for pounds */
      const minor = M.major(1, raw) !== 1; if (minor) {
        const worth = symbol && v.quantity && v.price ? Math.abs(v.quantity * M.major(v.price, raw)) : 0, tell = (n) => (n == null || !worth ? null : n / worth > 20 ? M.major(n, raw) : n / worth < 5 ? n : null); const value = symbol ? tell(v.value) : M.major(v.value, raw); v.cost = value != null && v.cost != null ? v.cost * (value / v.value) : tell(v.cost); v.value = value;
      }
      all.push({ row: x.row, account: a.id, date, symbol, quantity: v.quantity, price: M.major(v.price, raw), currency, cost: v.cost, value: v.value, import: text(x.get('import')) });
    }
    if (o && o.all) return { rows: all, issues };
    const newest = {}; for (const p of all) if (!(newest[p.account] > p.date)) newest[p.account] = p.date; return { rows: all.filter((p) => p.date === newest[p.account]), issues };
  }

  /* ---------- which security ----------
     Symbol is the security's own, lasting name in every tab. Usually its ticker. A ticker means different companies on different markets, so a second security with the same ticker gets a longer name: BP@LSE, or BP@GBP when the market isn't known.
     Optional columns say more: Ticker, Exchange, ISIN, Former symbols (FB for META), Also in (currencies the owner confirmed it is traded in as well). */
  const MARKETS = { LSE: 'XLON LSE LON LONDON', US: 'US USA NYSE XNYS NASDAQ XNAS NMS NGS NASDAQGS NASDAQGM NASDAQCM ARCA NYSEARCA ARCX PCX AMEX NYSEAMERICAN XASE BATS BZX', TASE: 'TASE XTAE TLV', XETRA: 'XETRA XETR ETR IBIS IBIS2 GER', PARIS: 'XPAR EPA SBF PARIS', MADRID: 'XMAD BME BM MADRID', AMSTERDAM: 'XAMS AMS AEB AMSTERDAM', MILAN: 'XMIL BIT BVME MILAN', SWISS: 'XSWX SIX SWX EBS VTX', TORONTO: 'XTSE TSX TOR', TOKYO: 'XTKS TYO TSEJ', HONGKONG: 'XHKG HKEX HKG SEHK', ASX: 'XASX ASX' }, MARKET = {}; for (const k in MARKETS) for (const w of MARKETS[k].split(' ')) MARKET[w] = k;
  const market = (v) => { const s = text(v).toUpperCase().replace(/[^A-Z0-9]/g, ''); return MARKET[s] || s; }, isin = (v) => { const s = text(v).toUpperCase(); return /^[A-Z]{2}[A-Z0-9]{9}\d$/.test(s) ? s : ''; }, list = (v) => text(v).toUpperCase().split(/[\s,;]+/).filter(Boolean);
  /* known: securities as below. q: { ticker, isin, exchange, currency, priced: the row says a price in that currency }
     → { key } it is this one · { same: one it may be } the owner must say · { fresh: true } nobody knows it · {} several fit and nothing tells them apart */
  function which(known, q) {
    if (q.isin) { const h = known.find((k) => k.isin === q.isin); if (h) return { key: h.symbol }; } const all = known.filter((k) => k.symbol === q.ticker || k.ticker === q.ticker || k.former.includes(q.ticker)), l = all.filter((k) => !(q.isin && k.isin)); if (!l.length) return { fresh: true };
    const money = (k) => k.currency === q.currency || k.also.includes(q.currency), apart = (k) => !!(q.exchange && k.exchange && q.exchange !== k.exchange), fit = l.filter((k) => money(k) && !apart(k)), own = l.filter((k) => k.symbol === q.ticker && q.ticker.includes('@'));
    if (own.length) return { key: own[0].symbol }; if (fit.length === 1) return { key: fit[0].symbol }; if (fit.length > 1) { const x = fit.filter((k) => q.exchange && k.exchange === q.exchange); return x.length === 1 ? { key: x[0].symbol } : {}; }
    return q.priced ? { same: l[0].symbol } : l.length === 1 ? { key: l[0].symbol } : {};
  }
  /* a name for a second security with a ticker that is taken */
  function nameFor(known, q) { const taken = (s) => known.some((k) => k.symbol === s || k.former.includes(s)), first = q.ticker.split('@')[0] + '@' + (q.exchange || q.currency); let s = known.some((k) => k.symbol === q.ticker || k.ticker === q.ticker || k.former.includes(q.ticker)) ? first : q.ticker, i = 2; while (taken(s)) s = first + '-' + i++; return s; }

  /* price now = a live cell of the Sheet; typed price = the owner's own, with its date */
  function securities(values, o) {
    const T = table(values, ['symbol', 'name', 'type', 'currency', 'google', 'price_now', 'price_date', 'typed_price', 'typed_date', 'ticker', 'exchange', 'isin', 'former_symbols', 'also_in']), F = reader(o), issues = [], out = [], used = new Set();
    for (const x of T.rows) {
      const symbol = text(x.get('symbol')).toUpperCase(), raw = text(x.get('currency')), currency = M.code(raw), bad = (why, what) => { issues.push({ tab: 'Securities', row: x.row, why, what: text(what) }); }; if (!symbol) { bad('missing', 'symbol'); continue; } if (used.has(symbol)) { bad('repeated', symbol); continue; } if (!M.isCode(currency)) { bad(raw ? 'unreadable' : 'missing', raw || symbol + ' currency'); continue; }
      used.add(symbol); const price = (f) => { const v = F.num(x.get(f)); if (v != null && M.contradicts(x.get(f), currency)) { bad('currency', x.get(f)); return null; } return v > 0 ? M.major(v, raw) : null; };
      out.push({ symbol, name: text(x.get('name')) || symbol, type: text(x.get('type')), currency, ...(M.major(1, raw) !== 1 ? { hundredths: true } : {}), google: text(x.get('google')), live: price('price_now'), liveDate: F.day(x.get('price_date')), typed: price('typed_price'), typedDate: F.day(x.get('typed_date')), ticker: (text(x.get('ticker')).toUpperCase() || symbol).split('@')[0], exchange: market(x.get('exchange')), isin: isin(x.get('isin')) || isin(symbol), former: list(x.get('former_symbols')), also: list(x.get('also_in')).map(M.code) });
    }
    return { rows: out, issues };
  }

  /* balance = what is owed, as a positive amount. A card may have a credit (a negative balance); a loan can't */
  function debts(values, o) {
    const T = table(values, ['id', 'name', 'type', 'currency', 'balance', 'as_of', 'cards', 'payment_words', 'status', 'note']), F = reader(o), issues = [], out = [], used = new Set();
    for (const x of T.rows) {
      const bad = (why, what) => { issues.push({ tab: 'Debts', row: x.row, why, what: text(what) }); }, id = text(x.get('id')) || text(x.get('name')), currency = M.code(x.get('currency')), type = word(x.get('type')); if (/^(paid|closed)$/.test(low(x.get('status')))) continue;
      if (!id) { bad('missing', 'id'); continue; } if (used.has(low(id))) { bad('repeated', id); continue; } used.add(low(id)); if (!M.isCode(currency)) { bad('missing', 'currency'); continue; }
      const card = /card/.test(type), date = F.day(x.get('as_of')); let balance = F.num(x.get('balance')); if (balance == null) bad(has(x.get('balance')) ? 'unreadable' : 'missing', x.get('balance') || 'balance'); else if (M.contradicts(x.get('balance'), currency)) { bad('currency', x.get('balance')); balance = null; } else if (balance < 0 && !card) { bad('negative', x.get('balance')); balance = null; }
      if (!date) { bad(has(x.get('as_of')) ? 'unreadable' : 'missing', x.get('as_of') || 'date'); balance = null; }
      out.push({ id, row: x.row, name: text(x.get('name')) || id, type: type || 'loan', card, currency, balance, date, cards: text(x.get('cards')).split(/[\s,;·]+/).map((c) => c.replace(/\D/g, '')).filter(Boolean).map((c) => c.padStart(4, '0').slice(-4)), words: text(x.get('payment_words')).split(/\s*[;|]\s*/).filter(Boolean) });
    }
    return { rows: out, issues };
  }

  /* a Rates tab: a Date column, then columns named by pair, 'USD/ILS' (1 dollar in shekels). Several Date columns may stand side by side: each pair belongs to the nearest one on its left */
  function rates(values, o) {
    const F = reader(o), head = (values[0] || []).map(text), cols = []; let d = -1; head.forEach((h, i) => { if (/^date$/i.test(h)) d = i; else { const m = /^([A-Z]{3})\s*\/\s*([A-Z]{3})$/i.exec(h); if (m && d >= 0) cols.push([i, d, m[1].toUpperCase(), m[2].toUpperCase()]); } });
    const rows = [], issues = []; values.slice(1).forEach((r, n) => { for (const [i, k, from, to] of cols) { if (!has(r[i])) continue; const date = F.day(r[k]), rate = F.num(r[i]); if (!date || !(rate > 0)) { if (!/^#/.test(text(r[i]))) issues.push({ tab: 'Rates', row: n + 2, why: 'unreadable', what: text(r[i]) }); continue; } rows.push({ date, from, to, rate }); } });
    const by = {}; for (const r of rows) (by[r.from + '/' + r.to] ??= []).push(r); const odd = new Set(); for (const k in by) steady(by[k].map((r) => [r.date, r.rate, r])).odd.forEach((x) => odd.add(x[2]));
    const good = {}; for (const k in by) good[k] = by[k].filter((r) => !odd.has(r)); const c = crossed(good); c.out.forEach((r) => odd.add(r));
    return { rows: rows.filter((r) => !odd.has(r)), issues, odd: odd.size, wrong: c.wrong, apart: c.apart };
  }
  /* daily rates that jump away for a day or two and come back. Google Finance has them (24 December 2026: shekels to dollars about 5% wrong on one day in seven, until September 2025). Such a day isn't used: the last good rate before it holds.
     Only between days with rates close by on both sides, and only more than 3% from both: a real fall that stays is kept, and so is a list with one rate a month. A wrong rate that lasts for weeks can't be seen here: crossed() finds it.
     Prices really do move, so for them (by: 2) only a day at less than half or more than twice the days on both sides goes (Google had Teva at a tenth of its price on 24 and 25 December 2025) */
  function steady(series, by = 1.03) {
    const s = [...series].sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0)), far = (a, b) => Math.abs(Date.parse(a) - Date.parse(b)) / 864e5 > 6, mid = (l) => { const v = l.map((x) => x[1]).sort((a, b) => a - b), n = v.length; return n % 2 ? v[(n - 1) / 2] : (v[n / 2 - 1] + v[n / 2]) / 2; }, off = (v, m) => (v > m * by ? 1 : v * by < m ? -1 : 0);
    const odd = s.filter((x, i) => { const a = s.slice(Math.max(0, i - 3), i).filter((y) => !far(y[0], x[0])), z = s.slice(i + 1, i + 4).filter((y) => !far(y[0], x[0])); if (a.length < 2 || z.length < 2) return false; return off(x[1], mid(a)) * off(x[1], mid(z)) > 0; }); return { rows: s.filter((x) => !odd.includes(x)), odd };
  }
  /* a wrong rate that lasts. Its shape alone proves nothing: the pound fell and came back in a week in September 2022, the shekel in March 2020. But euros to shekels can also be worked out through the dollar, and the two ways always agree: in ten years of Google's rates (2016 to 2026) never more than 1.3% apart, also in those weeks. From 17 August to 30 September 2025 they stood 5% apart, and Google's euro to shekel was the wrong one.
     So: where three pairs close a circle (or a pair is there both ways round) and don't agree within 3%, the pair that jumped when it began, while the others stood still, is left out for those days, and the others answer for it. If it isn't clear which one jumped, nothing is left out and the pairs are named (apart).
     by: { 'EUR/ILS': [{ date, from, to, rate }] } → { out: the rows left out, wrong: [{ pair, from, to, n }] for three days and more, apart: [names] } */
  function crossed(by) {
    const V = {}, out = [], wrong = [], apart = new Set(), names = Object.keys(by), money = [...new Set(names.flatMap((k) => k.split('/')))].sort(), size = (a, b) => Math.abs(Math.log(a / b)), gap = (a, b) => Math.abs(Date.parse(a) - Date.parse(b)) / 864e5; for (const k of names) V[k] = new Map(by[k].map((r) => [r.date, r]));
    const one = (k) => ({ keys: [k], at: (d) => { const r = V[k].get(d); return r && r.rate; } }), side = (a, b) => { const keys = [a + '/' + b, b + '/' + a].filter((k) => V[k]); return keys.length && { keys, at: (d) => { for (const k of keys) { const r = V[k].get(d); if (r) return k === a + '/' + b ? r.rate : 1 / r.rate; } } }; };
    function hold(sides) {
      const small = sides.map((s) => s.keys.flatMap((k) => [...V[k].keys()])).sort((a, b) => a.length - b.length)[0], l = [...new Set(small)].sort().filter((d) => sides.every((s) => s.at(d))), off = l.map((d) => Math.abs(sides.reduce((t, s) => t + Math.log(s.at(d)), 0)) > Math.log(1.03));
      /* which one moved between two neighbouring days: at least 2%, and twice as much as any other */
      const moved = (a, b) => { if (!a || !b || gap(a, b) > 10) return null; const m = sides.map((s) => size(s.at(a), s.at(b))), top = Math.max(...m), i = m.indexOf(top); return top >= 0.02 && m.every((x, j) => j === i || x * 2 <= top) ? i : -1; };
      for (let i = 0; i < l.length; i++) {
        if (!off[i]) continue; let j = i; while (off[j + 1]) j++; const start = moved(l[i - 1], l[i]), end = moved(l[j], l[j + 1]), who = start == null ? end : end == null || end === -1 ? start : start === -1 || start === end ? end : -1, n = j - i + 1, name = (s) => s.keys[0];
        if (who == null || who < 0) { if (n >= 3) sides.forEach((s) => apart.add(name(s))); } else { let c = 0; for (const k of sides[who].keys) for (const [d, r] of [...V[k]]) if (d >= l[i] && d <= l[j]) { V[k].delete(d); out.push(r); c++; } if (n >= 3) wrong.push({ pair: name(sides[who]), from: l[i], to: l[j], n: c }); }
        i = j;
      }
    }
    for (const k of names) { const [a, b] = k.split('/'); if (a < b && V[b + '/' + a]) hold([one(k), one(b + '/' + a)]); }
    money.forEach((a, i) => money.slice(i + 1).forEach((b, j) => money.slice(i + j + 2).forEach((c) => { const l = [side(a, b), side(b, c), side(c, a)]; if (l.every(Boolean)) hold(l); })));
    return { out, wrong, apart: [...apart] };
  }
  /* a price that jumps to ten, a hundred or a thousand times itself (or to a tenth, …) and, within four months, back by the same: another unit, never a market. Any other jump there and back is kept: GameStop did ×2.3 and back within a week in January 2021. A jump of ten that stays may be a split, and is kept too */
  function units(series) {
    const p = (a, b) => { const l = Math.log10(b / a), k = Math.round(l); return k && Math.abs(l - k) < 0.07 ? k : 0; }, days = (a, b) => (Date.parse(b) - Date.parse(a)) / 864e5, jump = series.map((x, i) => (i && days(series[i - 1][0], x[0]) <= 10 ? p(series[i - 1][1], x[1]) : 0)), odd = new Set();
    for (let i = 1; i < series.length; i++) { if (!jump[i]) continue; let j = i + 1; while (j < series.length && !jump[j]) j++; if (j < series.length && jump[j] === -jump[i] && days(series[i][0], series[j][0]) <= 122) { for (let k = i; k < j; k++) odd.add(series[k]); i = j; } }
    return { rows: series.filter((x) => !odd.has(x)), odd: [...odd] };
  }
  /* a Prices tab: a Date column, then one column for each symbol, in pounds, shekels or whatever the security's own currency is. Several Date columns may stand side by side, as in Rates.
     A column may say its unit itself: 'TEVA (ILA)' is in agorot, 'TEVA (ILS)' in shekels, 'VOD (GBX)' in pence.
     k: { securities, activity, positions, issues, odd }, odd takes the number of days left out by steady(), the others are rows read by the functions above. With it, a column that doesn't say its unit, of a currency that is also quoted in hundredths, is held against the prices the owner paid or typed: they are either about the same or a hundred times apart.
     When they can't tell, a security listed in agorot or pence gets no prices from that column, and issues names it. A hundredfold is never guessed */
  const HUNDREDTHS = /^(GBP|ILS|ZAR)$/, days = (a, b) => Math.abs(Date.parse(a) - Date.parse(b)) / 864e5;
  function prices(values, o, k) {
    const F = reader(o), at = [], cols = (values[0] || []).map((h, i) => { const s = text(h), m = /^(.*\S)\s*\(([A-Za-z]{3})\)$/.exec(s), mark = m && (m[2] !== M.code(m[2]) || M.isCode(m[2])) ? m[2] : ''; return { symbol: (mark ? m[1] : s).toUpperCase(), mark, rows: [] }; }); let d0 = 0; cols.forEach((c, i) => { if (i && c.symbol === 'DATE') d0 = i; at[i] = d0; });
    for (const r of values.slice(1)) { let d = '', n = -1; for (let i = 1; i < cols.length; i++) { if (!cols[i].symbol || at[i] === i || !has(r[i])) continue; if (n !== at[i]) d = F.day(r[n = at[i]]); const v = d && F.num(r[i]); if (v > 0) cols[i].rows.push([d, v]); } }
    const out = {}, sec = new Map(k ? k.securities.flatMap((s) => [s.symbol, ...(s.former || [])].map((n) => [n, s])) : []);
    for (const c of cols) { if (!c.rows.length) continue; const s = sec.get(c.symbol), by = c.mark ? (s && s.currency !== M.code(c.mark) ? null : M.major(1, c.mark)) : s && HUNDREDTHS.test(s.currency) ? hundredths(c, s, k) : 1; if (by == null) { k.issues.push({ why: 'price_unit', what: c.symbol }); continue; } const l = (out[c.symbol] ??= []); for (const [d, v] of c.rows) l.push([d, by === 1 ? v : +(v * by).toPrecision(12)]); }
    for (const s in out) { const l = steady(out[s], 2), u = units(l.rows); out[s] = u.rows; if (k && k.odd) k.odd[s] = l.odd.length + u.odd.length; if (k && u.odd.length) k.issues.push({ why: 'price_run', what: s }); } return out;
  }
  /* what the column is multiplied by: 1, 0.01, or null when nobody can say. Only the prices nearest in time are asked, and none more than 400 days away */
  function hundredths(c, s, k) {
    const mine = (r) => r.price > 0 && (r.symbol === s.symbol || (s.former || []).includes(r.symbol)) && r.currency === s.currency, told = [...k.activity.filter((r) => mine(r) && (/^(buy|sell|reinvest)$/.test(r.type) || (!s.hundredths && r.type === 'transfer_in'))), ...k.positions.filter(mine)].map((r) => [r.date, r.price]);          // shares moved in carry the price once paid, long before: enough for a doubt, not enough to divide by a hundred
    if (s.typed && s.typedDate) told.push([s.typedDate, s.typed]); if (s.live && s.liveDate) told.push([s.liveDate, s.live]);
    const l = c.rows, near = (d) => l.reduce((b, r) => (days(r[0], d) < days(b[0], d) ? r : b)), seen = told.map(([d, p]) => { const r = near(d); return { gap: days(r[0], d), x: r[1] / p }; }).filter((q) => q.gap <= 400), close = seen.filter((q) => q.gap <= 7), says = close.length ? close : seen, one = says.filter((q) => q.x > 0.25 && q.x < 4).length, hundred = says.filter((q) => q.x > 40 && q.x < 250).length;
    if (s.hundredths) return hundred && !one ? 0.01 : one && !hundred ? 1 : null; return hundred > one ? null : 1;
  }

  const API = { key, column, awake, settle, which, nameFor, market, isin, accounts, activity, positions, securities, debts, rates, steady, crossed, units, prices, TYPES: Object.keys(TYPES).filter((t) => !CASH.includes(t)), CASH };
  if (node) module.exports = API; else root.ArnakRecords = API;
})(typeof window !== 'undefined' ? window : globalThis);

;
/* Arnak · the investment book: holdings, cash, cost, gains and debts of any number of accounts, each in its own currency. Pure functions: no page, no storage, no network.
   Input: clean rows from core/records.js, rates from core/money.js. Nothing here is written anywhere.
   · Every purchase is a lot with its own cost and day. Cost method per account: 'average' (a sale takes the same share of every lot) or 'fifo' (the oldest first).
   · Cost in the base currency uses the rate of the day of each purchase; value uses the rate of the day asked about. So a gain has two parts: price, and exchange rate.
   · What isn't known is null and named in missing; a total without it is partial. Unknown is never 0. */
(function (root) {
  'use strict';
  const node = typeof module !== 'undefined' && module.exports, M = node ? require('./money.js') : root.ArnakMoney, R = node ? require('./records.js') : root.ArnakRecords, TINY = 1e-6, CARD = /\bcards?\b|creditcard|mastercard|kreditkarte|carte de cr|tarjeta|כרטיס|אשראי/i;
  const plus = (a, b) => (a == null || b == null ? null : a + b), minus = (a, b) => (a == null || b == null ? null : a - b), sum = (list, f) => list.reduce((s, x) => plus(s, f(x)), 0);
  /* one day, one account: money and shares that arrive come before those that leave, and a split before the day's trades */
  const RANK = { cash_in_lieu: 6, deposit: 0, contribution: 0, employer_match: 0, transfer_in: 1, split: 2, fx: 3, dividend: 3, interest: 3, spending: 3, income: 3, own_transfer: 3, correction: 4, buy: 5, reinvest: 5, sell: 6, fee: 7, tax: 7, transfer_out: 8, withdrawal: 8 };
  const IN = new Set(['deposit', 'contribution', 'employer_match', 'withdrawal']);

  /* a price this many days old still counts, and the total says it isn't complete. 35: one monthly statement to the next */
  const STALE = 35;
  /* how long before its charge day a card's statement can come, in days */
  const AHEAD = 45, isCard = (a) => CARD.test(a.type) && !/debit|דביט/i.test(a.type);
  /* the lines of one holding, or of one currency, as one */
  const joined = (list) => { const m = new Map(); for (const p of list) { const k = p.symbol + '|' + p.currency, e = m.get(k); if (e) { e.quantity = plus(e.quantity, p.quantity); e.cost = plus(e.cost, p.cost); e.value = plus(e.value, p.value); e.price ??= p.price; } else m.set(k, { ...p }); } return [...m.values()]; };

  /* two statements of one bank account can share a day. Which line came first is told by the balances the bank printed: each one follows from the one before it. Where they don't tell: the statement that ends first, then the one that begins first, then the order of the rows.
     The order of the lines inside one statement never changes. Without this the balance could be the older one's, depending on which statement was added first */
  function statements(rows) {
    const ends = new Map(), byAcc = new Map(), out = rows.slice(), key = (r) => r.account + '|' + r.import;
    rows.forEach((r, i) => { if (!('balance' in r)) return; const acct = r.account + '|' + r.currency; /* an account in two currencies has a running balance in each */ const e = ends.get(key(r)); if (!e) ends.set(key(r), [r.date, r.date]); else { if (r.date < e[0]) e[0] = r.date; if (r.date > e[1]) e[1] = r.date; } const a = byAcc.get(acct) || byAcc.set(acct, new Map()).get(acct); (a.get(r.date) || a.set(r.date, []).get(r.date)).push(i); });
    const several = (at) => at.length > 1 && new Set(at.map((i) => rows[i].import)).size > 1;
    /* running: the balance after the lines so far, null when it isn't known. → [balance, whether the line fits] */
    const next = (run, r) => { const v = run == null ? null : run + (r.amount || 0); return r.balance == null ? [v, true] : [r.balance, v == null || Math.abs(v - r.balance) < 0.005]; };
    for (const days of byAcc.values()) {
      if (![...days.values()].some(several)) continue; let run = null; const list = [...days.keys()].sort();
      list.forEach((d, n) => {
        const at = days.get(d); let order = at;
        if (several(at)) {
          const e = (i) => ends.get(key(rows[i])), groups = new Map(); for (const i of at) (groups.get(rows[i].import) || groups.set(rows[i].import, []).get(rows[i].import)).push(i);
          const g = [...groups.values()].sort((p, q) => { const x = e(p[0]), y = e(q[0]); return x[1] < y[1] ? -1 : x[1] > y[1] ? 1 : x[0] < y[0] ? -1 : x[0] > y[0] ? 1 : p[0] - q[0]; }), after = n + 1 < list.length && !several(days.get(list[n + 1])) ? days.get(list[n + 1])[0] : -1;
          let best = null, tries = 0; const pos = g.map(() => 0), path = [], go = (v, bad) => {
            if ((best && bad >= best.bad) || ++tries > 4000) return; if (path.length === at.length) { const b = bad + (after >= 0 && !next(v, rows[after])[1] ? 1 : 0); if (!best || b < best.bad) best = { bad: b, order: path.slice() }; return; }
            const from = path.length ? g.findIndex((l) => l.includes(path[path.length - 1])) : 0; for (let k = 0; k < g.length; k++) { const x = (from + k) % g.length; if (pos[x] >= g[x].length) continue; const i = g[x][pos[x]++], [w, fits] = next(v, rows[i]); path.push(i); go(w, bad + (fits ? 0 : 1)); path.pop(); pos[x]--; if (best && best.bad === 0) return; }
          };
          go(run, 0); order = best ? best.order : g.flat(); at.forEach((i, m) => { out[i] = rows[order[m]]; });
        }
        for (const i of order) run = next(run, rows[i])[0];
      });
    }
    return out;
  }

  /* what a price is a price of. A bond is usually priced for 100 of its face value, an option for one share of a hundred, so quantity × price isn't the money.
     Only what is written counts: the name or the type says that it is a bond or an option, and the money beside a price (the amount of a purchase or a sale without its fees, the value or the cost in a list) says how much one unit is. Nothing is concluded from a price alone.
     A bond or an option without such money, or a security whose money doesn't fit its price, is worth what a list prints for it, and otherwise has no value: it is named.
     → { per(symbol, price): the price of one unit, null when it can't be told, printed: rows of a list of holdings whose own value counts, unsure: symbols, issues } */
  const SHARE = /\b(stocks?|shares?|equit(y|ies)|etfs?|etns?|funds?|crypto\w*|reit|adr|common)\b|מניה|מניות|קרן|סל\b/i, DEBT = /\bbonds?\b|fixed income|\bnotes?\b|\bt-?bills?\b|treasur|\bgilts?\b|debenture|anleihe|obligation|municipal|\bmuni\b|certificate of deposit|\bcd\b|אג["״]?ח|מק["״]?מ|איגרת|אגרת/i, FUND = /\b(etf|etn|funds?|index|ishares|vanguard|spdr|invesco|wisdomtree|xtrackers|amundi|lyxor|vaneck|proshares|direxion|sicav|ucits)\b|קרן|(^|[^א-ת])סל(?![א-ת])/i;
  const COUPON = /\d(\.\d+)?\s?%.*(\b20\d\d\b|\d[/.]\d\d)|\b\d{1,2}([.,]\d+)?\s(\S+\s)?\d{1,2}[/.]\d{1,2}[/.]\d{2,4}\b|\bt-?bill\b|ממשל|שקלית|גליל/i, CALL = /\d.*\b(call|put)s?\b|\b(call|put)s?\b.*\d/i;
  /* sure: false when only a word of the name says it (Treasury Wine, CD Projekt) */
  const HARD = /\d(\.\d+)?\s?%.*(\b20\d\d\b|\d[/.]\d\d)/, CONTRACT = /^-?[A-Z]{1,6}\s*\d{6}[CP]\d{2,8}$|\b\d{1,2}\s?[A-Z]{3}\s?\d{2,4}\s+[\d.]+\s*[CP]\b|\b\d{1,2}\/\d{1,2}\/\d{2,4}\s+\$?[\d.]+\s*[CP]\b/i;
  const what = (x, s) => { const t = x.type || '', n = x.name || (/\s/.test(s) ? s : ''); if (CONTRACT.test(s) || CONTRACT.test(n) || /\boptions?\b|\bwarrants?\b|אופצי/i.test(t)) return 'option'; const fund = FUND.test(n) && !HARD.test(n); if (DEBT.test(t) && !SHARE.test(t)) return fund ? '' : 'bond'; if (t && SHARE.test(t)) return ''; if (fund) return ''; if (COUPON.test(n)) return 'bond'; return CALL.test(n) ? 'option' : DEBT.test(n) || /^\d{3}[0-9A-Z]{5}\d$/.test(s) ? 'maybe' : ''; };
  function units(positions, rows, sec) {
    const money = new Map(), by = new Map(), printed = new Map(), unsure = new Set(), issues = [], add = (s, x) => (money.get(s) || money.set(s, []).get(s)).push(x), held = [...positions, ...rows.filter((r) => r.type !== 'split')].filter((p) => p.symbol);
    for (const r of rows) if (['buy', 'sell', 'reinvest'].includes(r.type) && !r.worked && r.symbol && r.quantity && r.amount) { const fees = (r.fee || 0) + (r.tax || 0), sum = r.type === 'sell' ? r.amount + fees : -r.amount - fees; if (sum > 0) add(r.symbol, { date: r.date, price: r.price, n: Math.abs(r.quantity), sum, currency: r.currency }); }
    for (const p of positions) if (p.symbol && p.quantity && (p.value || p.cost)) add(p.symbol, { date: p.date, price: p.price, n: Math.abs(p.quantity), sum: Math.abs(p.value || p.cost), currency: p.currency, paid: !p.value });          // paid: what it cost says little of today's price, except for a bond
    /* how many units of money one unit of the price is, by the rows with both: the answer most of the money gives. A bond is priced for 1, 100, or a piece of 1,000 in hundreds, so what is near is that; an option is for a whole number of shares */
    const FEW = [0.01, 1, 10, 100];
    for (const s of new Set(held.map((p) => p.symbol))) {
      const x = sec.get(s) || {}, named = what(x, s), units = held.filter((p) => p.symbol === s && p.quantity), face = named === 'maybe' && units.length > 0 && units.every((p) => Math.abs(p.quantity) >= 1000 && !(p.price > 0 && (p.price < 20 || p.price > 160))), kind = named === 'maybe' ? (face ? 'bond' : '') : named, said = (money.get(s) || []).filter((m) => m.price > 0 && (kind === 'bond' || !m.paid)), all = said.reduce((t, m) => t + m.sum, 0), votes = new Map(); let k = null;
      for (const m of said) { const r = m.sum / (m.n * m.price), v = kind === 'option' ? [100, 50, 10, 5, 1, 0.01].find((q) => (r / q > 0.9 && r / q < 1.1) || (q >= 1 && Math.abs(m.sum - q * m.n * m.price) <= 2 * m.n + 10 && r / q > 0.5 && r / q < 2)) || r : FEW.find((q) => r / q > 0.6 && r / q < 1.6) || (r > 0.2 && r < 5 ? 1 : r); votes.set(v, (votes.get(v) || 0) + m.sum); }
      for (const [v, sum] of votes) if (sum > all / 2) k = v;
      /* the price is in agorot or pence and the money in shekels or pounds. Another price of it may be in either: the one near what one unit went for */
      if (kind !== 'bond' && k === 0.01 && said.every((m) => /^(ILS|GBP|ZAR)$/.test(m.currency))) { const m = said.filter((q) => { const r = q.sum / (q.n * q.price); return r < 0.02; }).sort((a, b) => (a.date < b.date ? 1 : -1))[0]; if (m) { by.set(s, { k, kind: 'cents', one: m.sum / m.n }); continue; } }
      if (!kind) {
        if (k == null && (money.get(s) || []).some((m) => m.paid && m.price > 0 && /^(ILS|GBP|ZAR)$/.test(m.currency) && Math.abs(Math.log(m.sum / (m.n * m.price * 0.01))) < 0.7)) { unsure.add(s); by.set(s, { k: null }); continue; }          // cost 8,000 and a price of 8,500 for 100 of them: a hundredfold rise, or agorot
        /* a share: its price is the price of one. Unless most of the money says something else by far; a price in agorot or pence in a row of shekels or pounds is no such thing, the money of the row counts there */
        const off = k != null && k !== 1 && said.some((m) => Math.abs(m.sum - m.n * m.price) > 50 && !(k === 0.01 && /^(ILS|GBP|ZAR)$/.test(m.currency))); if (!off) continue;
      } else {
        const prices = [x.live, x.typed, ...held.filter((p) => p.symbol === s).map((p) => p.price)].filter((v) => v > 0); if (!prices.length) continue; if (kind === 'bond' && k == null && prices.every((v) => v > 0.5 && v < 1.35)) k = 1;          // a bond at 0.985 is priced for one unit
        if (k != null && (kind === 'option' ? [1, 5, 10, 50, 100].includes(k) : FEW.includes(k))) { const one = said.filter((m) => Math.abs(Math.log(m.sum / (m.n * m.price * k))) < 0.5).sort((a, b) => (a.date < b.date ? 1 : -1))[0]; by.set(s, { k, kind, one: one ? one.sum / one.n : null }); continue; }
      }
      unsure.add(s); by.set(s, { k: null });
    }
    /* a bond doesn't move five times: a price that would say so is a price of something else */
    function per(s, price, own) { const e = by.get(s); if (!e || !(price > 0)) return price; if (e.k == null) return null; if (e.kind === 'cents') { if (own && (sec.get(s) || {}).hundredths) return price; const r = price / e.one; return r <= 5 ? price : r >= 25 ? price / 100 : null; }          // own: the price of the security itself, whose unit is written
      const v = price * e.k; if (e.kind !== 'bond' || !e.one || (v / e.one < 5 && v / e.one > 0.2)) return v; return price > 0.5 && price < 1.35 && price / e.one < 5 ? price : null; }
    const shown = new Set(); for (const p of positions) {
      if (!p.symbol || !p.quantity) continue; const own = p.value ? Math.abs(p.value / p.quantity) : null, one = per(p.symbol, p.price); if (own != null && (!(p.price > 0) || one == null || !(own / one < 5 && own / one > 0.2))) { printed.set(p, own); shown.add(p.symbol); continue; }
      if (one !== p.price) printed.set(p, one); if (own != null && Math.abs(own / one - 1) > 0.03 && Math.abs(own - one) * Math.abs(p.quantity) > 1) issues.push({ why: 'value_differs', account: p.account, row: p.row, what: p.symbol, about: p.symbol, partial: true });
    }
    for (const s of unsure) { if (shown.has(s) && !rows.some((r) => r.symbol === s)) continue; const mine = held.filter((q) => q.symbol === s); for (const id of new Set(mine.filter((q) => !('type' in q) || q.worked || Math.abs(mine.reduce((t, m) => ('type' in m && m.account === q.account ? t + m.quantity : t), 0)) > TINY).map((q) => q.account))) issues.push({ why: 'price_per_100', account: id, row: mine.find((q) => q.account === id).row, what: s, about: s, partial: true }); }
    return { per, printed, unsure, issues };
  }

  /* D: { accounts, activity, positions, securities, prices: { SYM: [[date, price]] }, rates (a book), base, day, today, bank: { value, date } }
     → { base, day, accounts: [...], total, issues } */
  function build(D) {
    const { accounts = [], securities = [], rates = {}, base, bank = null } = D, today = D.today || D.day, day = D.day || today, issues = [];
    const sec = new Map(securities.map((s) => [s.symbol, s])), conv = (v, c, d) => M.convert(rates, v, c, base, d), into = (v, a, b, d) => M.convert(rates, v, a, b, d);
    /* a security that changed its ticker is one security, under the name it has now. A former ticker that another security uses today belongs to that one */
    const was = new Map(); for (const s of securities) for (const f of s.former || []) if (!sec.has(f)) was.set(f, s.symbol); const named = (l) => (was.size ? l.map((r) => (was.has(r.symbol) ? { ...r, symbol: was.get(r.symbol) } : r)) : l), positions = named(D.positions || []), prices = was.size ? { ...D.prices } : D.prices || {}; for (const [f, s] of was) if (prices[f]) prices[s] = (prices[s] || []).concat(prices[f]).sort((a, b) => (a[0] < b[0] ? -1 : 1));
    /* a card's statement comes before the day it is charged, and its last line can have that day: what it says is owed is owed already. Only for today, never for a day in the past */
    const cards = new Set(accounts.filter((a) => isCard(a)).map((a) => a.id)), ahead = new Set(), dueKey = (r) => r.account + '|' + (r.import || r.row); if (day === today) for (const r of D.activity || []) if (r.balance != null && r.date > today && M.days(today, r.date) <= AHEAD && cards.has(r.account)) ahead.add(dueKey(r)); const due = (r) => ahead.size > 0 && r.date > today && M.days(today, r.date) <= AHEAD && ahead.has(dueKey(r));
    const listed = new Set(accounts.map((a) => a.id)), done = R.settle(named(D.activity || []).filter((r) => r.date <= today || due(r))); for (const i of done.issues) if (listed.has(i.account)) issues.push(i);
    const all = statements(done.rows.filter((r) => r.date <= day || due(r))), led = new Set(accounts.filter((a) => a.detail === 'ledger').map((a) => a.id)), unit = units(positions.filter((p) => listed.has(p.account)), all.filter((r) => listed.has(r.account) && !led.has(r.account)), sec), per = unit.per; issues.push(...unit.issues);
    /* an amount that was worked out from quantity × price has the same mistake in it as the price */
    const rows = all.map((r) => { const p = r.worked ? per(r.symbol, r.price) : 0, fees = (r.fee || 0) + (r.tax || 0); if (p == null) return { ...r, amount: null }; return p && p !== r.price ? { ...r, amount: r.type === 'sell' ? -r.quantity * p - fees : -(r.quantity * p + fees) } : r; }), own = {}; for (const r of rows) if (r.symbol && r.quantity && r.type !== 'split') own[r.symbol] ??= (sec.get(r.symbol) || {}).currency || r.currency;
    const curOf = (s, back) => (sec.get(s) || {}).currency || own[s] || back;

    /* money and shares moved between the owner's own accounts: two rows with one link. They are not deposits, and shares keep their lots */
    const links = {}, pair = new Map(); for (const r of rows) if (r.link && /^transfer/.test(r.type)) (links[r.link] ??= []).push(r);
    for (const k in links) { const l = links[k], o = l.filter((r) => r.type === 'transfer_out'), i = l.filter((r) => r.type === 'transfer_in'); if (o.length === 1 && i.length === 1 && o[0].account !== i[0].account && o[0].symbol === i[0].symbol && Math.abs(o[0].quantity + i[0].quantity) < TINY) { pair.set(o[0], i[0]); pair.set(i[0], o[0]); } else issues.push({ why: 'half_transfer', account: l[0].account, row: l[0].row, what: k, partial: true }); }
    /* an exchange is money out in one currency and money in in another, on one day or by one link */
    const fx = {}; for (const r of rows) if (r.type === 'fx') (fx[r.account + '|' + (r.link || r.date)] ??= []).push(r); for (const k in fx) { const l = fx[k]; if (!(l.some((r) => r.amount > 0) && l.some((r) => r.amount < 0) && new Set(l.map((r) => r.currency)).size > 1)) issues.push({ why: 'half_exchange', account: l[0].account, row: l[0].row, what: l[0].date, partial: true }); }
    /* the same thing twice: said, not decided. Two equal purchases on one day can be real */
    const twin = new Map(); for (const r of rows) { const k = [r.account, r.date, r.type, r.symbol, r.quantity, r.amount, r.currency].join('|'); if (r.sure !== true && twin.has(k)) issues.push({ why: 'maybe_repeated', account: r.account, row: r.row, what: 'row ' + twin.get(k) }); else twin.set(k, r.row); }
    /* a reinvested dividend that the broker writes in one line: the money for it was the dividend. With a dividend of its own nearby, that one is counted */
    { const paid = new Map(); for (const r of rows) if (r.type === 'dividend') { const k = r.account + '|' + r.symbol; if (paid.has(k)) paid.get(k).push(r); else paid.set(k, [r]); } for (const r of rows.slice()) if (r.type === 'reinvest' && r.amount && !(paid.get(r.account + '|' + r.symbol) || []).some((x) => Math.abs(M.days(x.date, r.date)) <= 10) && !(paid.get(r.account + '|') || []).some((x) => Math.abs(M.days(x.date, r.date)) <= 10 && x.amount >= -r.amount - 0.005)) rows.push({ ...r, type: 'dividend', quantity: 0, price: null, amount: -r.amount, fee: 0, tax: 0 }); }
    /* one symbol priced in two currencies can be two companies (BP in London and in New York are not one price). The owner says so in Securities; until then nothing is worked out from it */
    const odd = new Set(), book = new Set(accounts.filter((a) => a.detail === 'ledger').map((a) => a.id)); for (const r of rows.concat(positions.filter((p) => p.date <= day))) if (r.symbol && r.price != null && r.quantity && r.type !== 'split' && !book.has(r.account) && listed.has(r.account)) { const c = curOf(r.symbol, r.currency), k = r.account + '|' + r.symbol; if (r.currency !== c && !((sec.get(r.symbol) || {}).also || []).includes(r.currency) && !odd.has(k)) { odd.add(k); issues.push({ why: 'two_markets', account: r.account, row: r.row, what: r.symbol, about: r.symbol, partial: true }); } }
    /* the days on which the number of shares changed by a split: the account's own, else what another account says */
    const splits = {}; for (const r of rows) if (r.type === 'split') ((splits[r.symbol] ??= {})[r.account] ??= []).push(r.date);
    const splitDays = (s, a) => { const x = splits[s]; return !x ? [] : x[a] || Object.values(x)[0]; }, crossed = (s, a, p, q) => { const lo = p < q ? p : q, hi = p < q ? q : p; return splitDays(s, a).some((d) => d > lo && d <= hi); };
    /* shares held before a split that this account never got */
    const unsplit = (s, a) => { const x = splits[s]; if (!x || x[a]) return false; const d = Object.values(x)[0].at(-1); let n = 0; for (const r of rows) if (r.account === a && r.symbol === s && r.date < d) n += r.quantity; return n > TINY; };
    for (const o of rows) if (o.type === 'transfer_out' && !pair.has(o)) { const i = rows.find((r) => r.type === 'transfer_in' && !pair.has(r) && r.account !== o.account && r.symbol === o.symbol && (o.symbol ? Math.abs(r.quantity + o.quantity) < TINY : r.currency === o.currency && Math.abs(r.amount + o.amount) < 0.005) && Math.abs(M.days(o.date, r.date)) <= 7); if (i) issues.push({ why: 'maybe_linked', account: o.account, row: o.row, what: 'row ' + i.row }); }

    const S = {}; for (const a of accounts) S[a.id] = { a, cash: {}, pos: {}, flows: [], did: 0, income: { dividends: 0, interest: 0, fees: 0, taxes: 0 }, native: {} };
    const when = (r) => { const p = pair.get(r); return p && p.date > r.date ? p.date : r.date; }, ledger = new Set(accounts.filter((a) => a.detail === 'ledger').map((a) => a.id));
    const line = rows.map((r, i) => ({ r, d: when(r), i })).sort((x, y) => (x.d < y.d ? -1 : x.d > y.d ? 1 : 0) || (ledger.has(x.r.account) && ledger.has(y.r.account) ? x.i - y.i : (pair.has(x.r) && pair.get(x.r) === y.r ? (x.r.type === 'transfer_out' ? -1 : 1) : RANK[x.r.type] - RANK[y.r.type]) || x.i - y.i));
    /* a statement can list a same-day sale above its purchase: that purchase counts first */
    { const held = {}; for (let i = 0; i < line.length; i++) { const r = line[i].r, k = r.account + '|' + r.symbol; if (ledger.has(r.account) && r.quantity < 0 && (held[k] || 0) + r.quantity < -TINY) { const j = line.findIndex((x, n) => n > i && x.d === line[i].d && x.r.account === r.account && x.r.symbol === r.symbol && x.r.quantity > 0); if (j > 0) { line.splice(i, 0, line.splice(j, 1)[0]); i--; continue; } } if (r.symbol && r.quantity) held[k] = (held[k] || 0) + r.quantity; } }
    const moving = new Map(), until = new Map(); for (const { r } of line) if (r.import && 'balance' in r) { const k = r.account + '|' + r.import; if (!(until.get(k) >= r.date)) until.set(k, r.date); }          // the last day of each statement: lines of a later one aren't in the balance of an earlier one
    for (const { r } of line) {
      const s = S[r.account]; if (!s) continue; s.did++;
      if (r.amount) s.cash[r.currency] = (s.cash[r.currency] || 0) + r.amount;
      /* a bank account or a card: the balance the bank wrote beside a movement is the balance. One that doesn't follow from the one before it: movements are missing between them. A card's statement that lists its purchases and no payment: owing less than they add up to, by no more than was owed before, is the bill that was paid. Where every line has its balance, a payment has a line of its own; rows without an import number count as one statement within 20 days */
      if ('balance' in r) {
        s.bank = true; s.moved = r.date; const own = (s.stated ??= {})[r.currency]; if (own && r.type === 'own_transfer' && r.amount > 0) own.paid = true;
        if (r.balance != null) {
          const off = r.balance - (s.cash[r.currency] || 0) - (own && isCard(s.a) && r.import && r.import !== own.from ? ((own.early || {})[r.import] || 0) : 0) + (own && isCard(s.a) ? Object.entries(s.since || {}).reduce((t, [i, v]) => (i !== r.import && until.get(r.account + '|' + i) > r.date ? t + v : t), 0) : 0), bill = own && off > 0 && off <= own.owed + 0.005 && !own.paid && !(own.lines === 0 && r.import === own.from && (r.import || Math.abs(M.days(own.at, r.date)) <= 20)) && isCard(s.a);
          if (own && Math.abs(off) > 0.005 && !bill) issues.push({ why: 'balance_gap', account: r.account, row: r.row, what: r.date });
          s.cash[r.currency] = r.balance; s.known = r.date; s.stated[r.currency] = { paid: false, owed: Math.max(0, -r.balance), lines: 0, from: r.import, at: r.date, early: s.since }; s.since = {}; if (bill && Math.abs(off) > 0.005) s.implied = { from: own.at, to: r.date, owed: own.owed };
        } else { if (own) own.lines++; if (r.import && r.amount) (s.since ??= {})[r.import] = (s.since[r.import] || 0) + r.amount; }
      }
      if (IN.has(r.type) || (/^transfer/.test(r.type) && !r.symbol && !pair.has(r))) s.flows.push({ date: r.date, type: r.type, amount: r.amount, currency: r.currency, base: conv(r.amount, r.currency, r.date) });
      const c = r.symbol ? curOf(r.symbol, r.currency) : '', p = r.symbol ? (s.pos[r.symbol] ??= { symbol: r.symbol, currency: c, lots: [], realized: 0, realizedBase: 0, realizedPrice: 0, realizedFx: 0, dividends: 0, dividendsBase: 0, fees: 0, feesBase: 0, taxes: 0, taxesBase: 0, bought: 0, sold: 0, soldUnits: 0, soldFor: 0, soldCost: 0, soldCostBase: 0, first: r.date, last: r.date, oversold: false }) : null;
      if (r.type === 'cash_in_lieu') {
        /* money for a fraction. The fraction leaves only when the account still shows it; its cost goes with it */
        const n = p.lots.reduce((t, l) => t + l.quantity, 0), q = -r.quantity, part = q > 0 && n > 0 && Math.abs(n - Math.floor(n + TINY) - q) < 1e-3 ? q / n : 0, none = part ? 0 : (s.kept ??= new Set()).add(r), got = into(r.amount, r.currency, p.currency, r.date), gotBase = conv(r.amount, r.currency, r.date), cost = part ? sum(p.lots, (l) => l.cost) : 0, base0 = part ? sum(p.lots, (l) => l.base) : 0, gain = minus(got, cost == null ? null : cost * part), gainBase = minus(gotBase, base0 == null ? null : base0 * part), byPrice = conv(gain, p.currency, r.date);
        if (part) { for (const l of p.lots) { l.quantity -= l.quantity * part; l.cost = minus(l.cost, l.cost == null ? null : l.cost * part); l.base = minus(l.base, l.base == null ? null : l.base * part); } p.sold += q; p.soldUnits += q; p.soldFor = plus(p.soldFor, got); p.soldCost = plus(p.soldCost, cost == null ? null : cost * part); p.soldCostBase = plus(p.soldCostBase, base0 == null ? null : base0 * part); } p.last = r.date; p.realized = plus(p.realized, gain); p.realizedBase = plus(p.realizedBase, gainBase); p.realizedPrice = plus(p.realizedPrice, byPrice); p.realizedFx = plus(p.realizedFx, minus(gainBase, byPrice)); continue;
      }
      const kind = { dividend: 'dividends', interest: 'interest', fee: 'fees', tax: 'taxes' }[r.type];
      if (kind) { const b = conv(r.amount, r.currency, r.date); s.income[kind] = plus(s.income[kind], b); (s.native[r.currency] ??= { dividends: 0, interest: 0, fees: 0, taxes: 0 })[kind] += r.amount; if (p && kind !== 'interest') { p[kind] = plus(p[kind], into(r.amount, r.currency, p.currency, r.date)); p[kind + 'Base'] = plus(p[kind + 'Base'], b); } continue; }
      if (!p || !r.quantity) continue; p.last = r.date;
      const held = p.lots.reduce((n, l) => n + l.quantity, 0);
      if (r.type === 'split') { if (held < TINY || held + r.quantity < TINY) { issues.push({ why: 'split_of_nothing', account: r.account, row: r.row, what: r.symbol }); continue; } const k = (held + r.quantity) / held; for (const l of p.lots) l.quantity *= k; p.soldUnits *= k; continue; }
      if (r.quantity > 0) {
        const from = pair.get(r); if (from && moving.has(from)) { p.lots.push(...moving.get(from)); moving.delete(from); p.lots.sort((x, y) => (x.date < y.date ? -1 : x.date > y.date ? 1 : 0)); continue; }
        /* shares moved in from elsewhere cost what they cost there, when the row says so; the rate is the one of the day they arrived */
        const paid = r.type === 'transfer_in' ? (r.price == null || per(r.symbol, r.price) == null ? null : r.quantity * per(r.symbol, r.price)) : r.amount == null && (r.type === 'correction' || r.worked) ? null : -(r.amount || 0);
        p.bought += r.quantity; p.lots.push({ date: r.date, quantity: r.quantity, cost: into(paid, r.currency, p.currency, r.date), base: conv(paid, r.currency, r.date) }); continue;
      }
      /* something leaves */
      let left = -r.quantity; if (left > held + TINY) { p.oversold = true; issues.push({ why: 'oversold', account: r.account, row: r.row, what: r.symbol, about: r.symbol, partial: true }); left = held; }
      const out = [], take = (l, q) => { const k = l.quantity > 0 ? q / l.quantity : 0, piece = { date: l.date, quantity: q, cost: l.cost == null ? null : l.cost * k, base: l.base == null ? null : l.base * k }; l.quantity -= q; l.cost = minus(l.cost, piece.cost); l.base = minus(l.base, piece.base); out.push(piece); };
      if (s.a.method === 'fifo') { let n = left; for (const l of p.lots) { if (n < TINY) break; const q = Math.min(l.quantity, n); take(l, q); n -= q; } } else for (const l of p.lots) take(l, held > 0 ? l.quantity * left / held : 0);
      p.lots = p.lots.filter((l) => l.quantity > TINY / 10); if (p.lots.reduce((n, l) => n + l.quantity, 0) < TINY) p.lots = [];
      if (r.type === 'transfer_out') { if (pair.has(r)) moving.set(r, out); continue; }
      const got = r.amount == null && r.worked ? null : r.amount || 0, cost = sum(out, (l) => l.cost), costBase = sum(out, (l) => l.base), gain = minus(into(got, r.currency, p.currency, r.date), cost), gainBase = minus(conv(got, r.currency, r.date), costBase), byPrice = conv(gain, p.currency, r.date);
      /* what was sold, for how much and what it had cost. The units count in the shares of today, as the splits since then left them */
      p.sold += left; p.soldUnits += left; p.soldFor = plus(p.soldFor, into(got, r.currency, p.currency, r.date)); p.soldCost = plus(p.soldCost, cost); p.soldCostBase = plus(p.soldCostBase, costBase); p.realized = plus(p.realized, gain); p.realizedBase = plus(p.realizedBase, gainBase); p.realizedPrice = plus(p.realizedPrice, byPrice); p.realizedFx = plus(p.realizedFx, minus(gainBase, byPrice));
    }

    /* a price from before a split belongs to other shares than the ones held after it, and is never used for them. at: the day the number of shares is from
       the price of a security on the day: live (only for today), else the newest dated one from the Prices tab, a broker's file or the owner; it says from when it is */
    const told = new Map(); for (const q of positions) if (q.symbol && (q.price > 0 || unit.printed.has(q)) && unit.printed.get(q) !== null) (told.get(q.symbol) || told.set(q.symbol, []).get(q.symbol)).push(unit.printed.has(q) ? { ...q, price: unit.printed.get(q) } : q);
    const upTo = (l, d) => { let lo = 0, hi = l.length - 1, r = -1; while (lo <= hi) { const m = (lo + hi) >> 1; if (l[m][0] <= d) { r = m; lo = m + 1; } else hi = m - 1; } return l[r]; };
    const priceOf = (s, c, a, at, day = D.day || today) => {
      const x = sec.get(s) || {}, cand = []; if (day === today && x.live && per(s, x.live, true) != null && !crossed(s, a, x.liveDate || day, at)) return { price: per(s, x.live, true), currency: x.currency, from: 'live', at: x.liveDate || day };
      const h = upTo(prices[s] || [], day); if (h && per(s, h[1], true) != null) cand.push({ price: per(s, h[1], true), currency: curOf(s, c), from: 'history', at: h[0] }); for (const q of told.get(s) || []) if (q.date <= day) cand.push({ price: q.price, currency: q.currency, from: 'broker', at: q.date }); if (x.typed && x.typedDate && x.typedDate <= day && per(s, x.typed, true) != null) cand.push({ price: per(s, x.typed, true), currency: x.currency, from: 'typed', at: x.typedDate });
      const l = cand.filter((q) => !crossed(s, a, q.at, at)).sort((p, q) => (p.at < q.at ? 1 : p.at > q.at ? -1 : 0)); return l[0] || { price: null, currency: curOf(s, c), from: cand.length || (x.live && per(s, x.live, true) != null) ? 'split' : [x.live, x.typed].some((v) => v > 0 && per(s, v) == null) ? 'unit' : 'none', at: '' };
    };
    const holding = (a, at, symbol, currency, quantity, cost, costBase, more) => {
      let q = priceOf(symbol, currency, a, at); if (q.from === 'split') issues.push({ why: 'price_before_split', account: a, what: symbol, about: symbol, partial: true }); if (unsplit(symbol, a) && at === day) { issues.push({ why: 'split_missing', account: a, what: symbol, about: symbol, partial: true }); q = { ...q, price: null, from: 'none', at: '' }; } if (q.from === 'unit' && !issues.some((i) => i.why === 'price_per_100' && i.account === a && i.about === symbol)) issues.push({ why: 'price_per_100', account: a, what: symbol, about: symbol, partial: true }); if (odd.has(a + '|' + symbol)) q = { ...q, price: null, from: 'none', at: '' };
      const price = q.price == null ? null : q.currency === currency ? q.price : into(q.price, q.currency, currency, day), value = price == null ? null : quantity * price, valueBase = conv(value, currency, day), gain = minus(value, cost), gainBase = minus(valueBase, costBase), byPrice = conv(gain, currency, day), x = sec.get(symbol) || {};
      return { symbol, name: x.name || symbol, type: x.type || '', currency, quantity, price, priceFrom: q.from, priceAt: q.at, old: !!q.at && M.days(q.at, day) > 7, stale: !!q.at && M.days(q.at, day) > STALE, value, valueBase, cost, costBase, gain, gainBase, gainPrice: byPrice, gainFx: minus(gainBase, byPrice), ...more };
    };

    const out = accounts.map((a) => {
      const s = S[a.id], o = { id: a.id, name: a.name, institution: a.institution, type: a.type, group: a.group, currency: a.currency, tax: a.tax, detail: a.detail, method: a.method, open: a.open, holdings: [], closed: [], cash: [], missing: [], costMissing: [], stale: [], doubt: [], at: day };
      const cash = (currency, amount) => { if (Math.abs(amount) >= 0.005) o.cash.push({ currency, amount: M.cents(amount), base: conv(M.cents(amount), currency, day) }); };
      if (a.detail === 'value' || a.detail === 'bank') { const v = a.detail === 'bank' ? bank && bank.value : a.date && a.date <= day ? a.value : null; o.at = a.detail === 'bank' ? (bank && bank.date) || '' : a.date; o.own = v == null ? null : v; o.value = conv(o.own, a.currency, day); o.cost = o.gain = null; if (o.value == null) o.missing.push(a.name); return o; }
      if (a.detail === 'positions') {
        const mine = positions.filter((p) => p.account === a.id && p.date <= day); o.at = mine.length ? mine[0].date : ''; if (!mine.length) o.missing.push(a.name);
        for (const p of joined(mine)) { if (!p.symbol) { cash(p.currency, p.value); continue; } o.holdings.push(holding(a.id, p.date, p.symbol, p.currency, p.quantity, p.cost, p.currency === base ? p.cost : null, { lots: null })); }
      } else {
        if (!s.did) o.missing.push(a.name);
        for (const p of Object.values(s.pos)) {
          const n = p.lots.reduce((t, l) => t + l.quantity, 0), rest = { soldUnits: p.soldUnits, soldFor: p.soldFor, soldCost: p.soldCost, soldCostBase: p.soldCostBase, realized: p.realized, realizedBase: p.realizedBase, realizedPrice: p.realizedPrice, realizedFx: p.realizedFx, dividends: p.dividends, dividendsBase: p.dividendsBase, fees: p.fees, feesBase: p.feesBase, taxes: p.taxes, taxesBase: p.taxesBase, first: p.first, last: p.last, oversold: p.oversold };
          if (n < TINY) { if (p.bought || p.sold) o.closed.push({ symbol: p.symbol, name: (sec.get(p.symbol) || {}).name || p.symbol, currency: p.currency, ...rest }); if (p.oversold) o.missing.push(p.symbol); continue; }
          const h = holding(a.id, day, p.symbol, p.currency, n, sum(p.lots, (l) => l.cost), sum(p.lots, (l) => l.base), { ...rest, lots: p.lots.map((l) => ({ ...l })) }); if (p.oversold) { h.value = h.valueBase = null; } o.holdings.push(h);
        }
        /* no statement says what the account holds, or an older one does, and the owner typed it: that balance, and what moved after its day */
        if (s.bank && (!s.known || a.date > s.known) && a.value != null && a.date && a.date <= day) { s.cash[a.currency] = a.value; (s.stated ??= {})[a.currency] = a.date; for (const r of rows) if (r.account === a.id && r.currency === a.currency && r.date > a.date && r.amount) s.cash[r.currency] = (s.cash[r.currency] || 0) + r.amount; s.known = a.date; }
        const mine = positions.filter((p) => p.account === a.id && p.date <= day), listAt = mine.length ? mine[0].date : '';
        /* the broker's own list says how much cash there is: that, and what moved after its day */
        if (!s.bank) for (const p of joined(mine.filter((x) => !x.symbol))) {
          const later = rows.reduce((t, r) => (r.account === a.id && r.currency === p.currency && r.amount && r.date > listAt ? t + r.amount : t), 0), was = s.cash[p.currency] || 0, now = p.value + later;
          s.told = true; if (Math.abs(now - was) > 1) { s.cash[p.currency] = now; issues.push({ why: 'differs', account: a.id, what: p.currency, about: p.currency, said: p.value, worked: M.cents(was - later), partial: true }); }
        }
        /* purchases without the money that paid for them: cash below zero isn't a debt unless the records say so (interest paid for it, a margin account, money in another currency that covers it). It counts as none, and the total is partial */
        if (!s.bank && !s.told && !/margin/i.test(a.type + ' ' + a.name)) {
          const mineOf = rows.filter((r) => r.account === a.id && r.amount).sort((x, y) => (x.date < y.date ? -1 : x.date > y.date ? 1 : 0)), said = (c, row) => issues.push({ why: 'cash_below', account: a.id, row, what: a.name, about: c, partial: true }); let any = false;
          for (const c in s.cash) {
            const own = mineOf.filter((r) => r.currency === c), turned = own.reduce((t, r) => t + Math.max(0, -r.amount), 0);
            if (!(s.cash[c] < -1 && s.cash[c] < -0.001 * turned) || !own.some((r) => ['buy', 'reinvest'].includes(r.type)) || own.some((r) => r.type === 'interest' && r.amount < 0) || Object.entries(s.cash).reduce((t, [x, v]) => t + (conv(v, x, day) || 0), 0) >= 0) continue;
            s.cash[c] = 0; any = true; said(c, own[0].row);
          }
          /* below zero for weeks on the way, and above it since: a deposit is missing, or something else is. The total stays what the rows say, and is marked. All currencies together, each day at the rate of that day; a few days late, or a small fee, is nothing */
          if (!any && mineOf.some((r) => ['buy', 'reinvest'].includes(r.type)) && !mineOf.some((r) => r.type === 'interest' && r.amount < 0)) {
            const run = {}, floor = Math.max(1, 0.02 * mineOf.reduce((t, r) => t + Math.max(0, -(conv(r.amount, r.currency, r.date) || 0)), 0)); let since = '';
            for (let i = 0; i < mineOf.length;) { const d = mineOf[i].date; for (; i < mineOf.length && mineOf[i].date === d; i++) run[mineOf[i].currency] = (run[mineOf[i].currency] || 0) + mineOf[i].amount; const v = Object.entries(run).map(([c, x]) => conv(x, c, d)); if (v.some((x) => x == null) || v.reduce((t, x) => t + x, 0) > -floor) { if (since && M.days(since, d) > 14) { said(mineOf[0].currency, mineOf[0].row); break; } since = ''; } else since ||= d; }
          }
        }
        if (s.bank && !s.known) { o.missing.push(a.name); o.unknown = true; } else for (const c in s.cash) if (s.bank && !(s.stated || {})[c] && Math.abs(s.cash[c]) > 0.005) o.missing.push(a.name + ' · ' + c); else cash(c, s.cash[c]);          // movements without any balance don't say what the account holds
        if (s.bank) { o.moved = s.moved; o.printed = s.known || ''; if (s.implied) o.implied = s.implied; } o.deposited = sum(s.flows, (f) => f.base); o.flows = s.flows; o.income = s.income; o.native = s.native; const all = [...o.holdings, ...o.closed]; o.realized = sum(all, (h) => h.realizedBase);
        /* a broker's own list of holdings, when there is one, checks the movements up to its day. What it says counts, with what was bought and sold since: what those units cost is then unknown, and the total is partial. A holding it doesn't have stays as it was, and is said */
        { const list = joined(mine.filter((p) => p.symbol)), plain = (k) => k.replace(/[^A-Z0-9]/gi, ''), own = Object.keys(s.pos), free = (k) => !list.some((p) => p.symbol === k), digits = (n) => (String(n).split('.')[1] || '').length, near = (x, y) => Math.abs(x - y) <= Math.max(Math.abs(y) * 1e-4, digits(x) > 1 ? 0.5 * 10 ** -digits(x) : 0) + 1e-9;          // a list writes fewer decimals
          const then = (k) => rows.reduce((t, r) => (r.account === a.id && r.symbol === k && r.date <= listAt && !(r.type === 'cash_in_lieu' && s.kept && s.kept.has(r)) ? t + r.quantity : t), 0);
          for (const p of list.filter((x) => !own.includes(x.symbol))) { const same = own.filter((k) => free(k) && plain(k) === plain(p.symbol)), alike = same.length ? same : own.filter((k) => free(k) && near(then(k), p.quantity)); if (alike.length === 1) { p.shown = p.symbol; p.symbol = alike[0]; p.guess = !same.length; } }          // one security under two names is not two holdings
          for (const k of new Set([...list.map((p) => p.symbol), ...own])) {
            const x = list.find((p) => p.symbol === k), i = o.holdings.findIndex((h) => h.symbol === k), w = then(k), q = x ? x.quantity : 0; if (!list.length) break; if (!x && Math.abs(w) < TINY) continue;
            const price = (x && x.price) || (i >= 0 && o.holdings[i].price) || 0, small = near(q, w) || (Math.abs(q - w) <= 1e-3 && Math.abs(q - w) * price < 1), say = () => issues.push({ why: 'differs', account: a.id, what: x && x.shown ? x.shown + ' = ' + k : k, about: k, said: q, worked: w, partial: true }); if (small) { if (x && x.guess) say(); continue; }
            say(); if (!x) continue; let n = q, h0 = w; const since = rows.filter((r) => r.account === a.id && r.symbol === k && r.date > listAt && r.quantity); for (const r of since) { if (r.type === 'split') n = h0 > TINY ? n * (h0 + r.quantity) / h0 : n; else n += r.quantity; h0 += r.quantity; }
            if (n < TINY) { if (i >= 0) o.holdings.splice(i, 1); continue; } const cost = since.length ? null : x.cost, h = { ...(i < 0 ? {} : o.holdings[i]), ...holding(a.id, since.length ? day : listAt, k, x.currency, n, cost, x.currency === base ? cost : null, { lots: null }) }; if (i >= 0) o.holdings[i] = h; else o.holdings.push(h);
          }
        }
      }
      for (const h of o.holdings) { if (h.valueBase == null) o.missing.push(h.symbol); else if (h.stale) o.stale.push({ symbol: h.symbol, at: h.priceAt }); if (h.costBase == null) o.costMissing.push(h.symbol); } for (const c of o.cash) if (c.base == null) o.missing.push(c.currency);
      const know = o.holdings.filter((h) => h.valueBase != null), has = know.length + o.cash.filter((c) => c.base != null).length; o.value = has || !o.missing.length ? know.reduce((t, h) => t + h.valueBase, 0) + o.cash.reduce((t, c) => t + (c.base || 0), 0) : null;
      /* cost and gain only over holdings that have both, so that a missing cost never looks like a profit */
      const both = know.filter((h) => h.costBase != null); o.cost = both.length || !o.holdings.length ? both.reduce((t, h) => t + h.costBase, 0) : null; o.gain = both.length ? both.reduce((t, h) => t + h.gainBase, 0) : o.holdings.length ? null : 0; o.gainPrice = both.length ? both.reduce((t, h) => t + h.gainPrice, 0) : o.gain; o.gainFx = both.length ? both.reduce((t, h) => t + h.gainFx, 0) : o.gain;
      return o;
    });
    if (moving.size) for (const r of moving.keys()) issues.push({ why: 'half_transfer', account: r.account, row: r.row, what: r.symbol, about: r.symbol, partial: true });
    /* what makes an account's figure uncertain without a missing value: named, so that no total looks complete */
    for (const i of issues) if (i.partial) { const o = out.find((a) => a.id === i.account), n = i.about || ''; if (o && !o.missing.includes(n) && !o.doubt.includes(n)) o.doubt.push(n); }
    /* for core/returns.js, which goes through the same movements day by day */
    return { base, day, accounts: out, issues, ...(D.trace ? { trace: { settled: done.rows, line, pair, prices, priceOf, curOf, per } } : {}) };
  }

  /* what is owed today. A card with its card numbers is brought up to date from the purchases and the bill payments after its balance date: the payment lowers the bank and the debt together, so net worth doesn't move.
     Any other debt with a payment after its balance date is out of date: how much of the payment was interest isn't known, so it is counted as written and said */
  function owed(D) {
    const { debts = [], purchases = [], moves = [], sheet = '', rates = {}, base, day, cardBill = () => false, which = () => false } = D, cards = debts.filter((d) => d.card), out = [];
    for (const d of debts) {
      const o = { id: d.id, name: d.name, type: d.type, currency: d.currency, date: d.date, balance: d.balance, stale: false, added: 0, paid: 0 };
      if (d.balance != null && d.date <= day) {
        const says = (b) => d.words.some((w) => (b.what + ' ' + (b.note || '')).toLowerCase().includes(w.toLowerCase())), pays = moves.filter((b) => /^out$/i.test(b.dir) && b.amount > 0 && b.date.slice(0, 10) > d.date && b.date.slice(0, 10) <= day && (which(b, d) === true || (d.words.length ? says(b) && !(d.card && cards.some((x) => x !== d && x.balance != null && x.words.some((w) => (b.what + ' ' + (b.note || '')).toLowerCase().includes(w.toLowerCase())))) : d.card && cards.length === 1 && cardBill(b.what))));
        if (d.card && d.cards.length && d.currency === sheet) { o.added = purchases.filter((t) => t.date.slice(0, 10) > d.date && t.date.slice(0, 10) <= day && d.cards.includes(String(t.card).replace(/\D/g, '').slice(-4))).reduce((s, t) => s + t.amount, 0); o.paid = pays.reduce((s, b) => s + b.amount, 0); o.balance = M.cents(d.balance + o.added - o.paid); } else o.stale = pays.length > 0;
        if (d.card && moves.some((b) => b.date.slice(0, 10) > d.date && b.date.slice(0, 10) <= day && !pays.includes(b) && (which(b, d) === 'maybe' || (says(b) && which(b, d) !== true)))) o.stale = true;          // a card bill that may have been this card's
      } else o.balance = null;
      o.base = M.convert(rates, o.balance, d.currency, base, day); out.push(o);
    }
    return out;
  }

  /* everything together. parts = { bank, investments, retirement, debts }; missing names what isn't in the total */
  function worth(book, debts) {
    const parts = { bank: 0, investments: 0, retirement: 0, debts: 0 }, missing = []; let any = false;
    for (const a of book.accounts) { if (a.value != null) { parts[a.group] += a.value; any = true; } for (const m of a.missing) missing.push(m === a.name ? m : a.name + ' · ' + m); } for (const d of debts) { if (d.base == null) missing.push(d.name); else { parts.debts -= d.base; any = true; } }
    const loose = book.issues.some((i) => i.partial) || book.accounts.some((a) => (a.stale || []).length) || debts.some((d) => d.stale); return { total: any ? parts.bank + parts.investments + parts.retirement + parts.debts : null, parts, missing, partial: missing.length > 0 || loose };
  }

  /* the Ledger tab read as movements of one more account. Its rows are read, never changed. L = lines from invest.js (live, identified). A line with money in both its columns becomes two */
  function fromLedger(lines, account) {
    const out = [], put = (e, row, x) => out.push({ row, date: e.date, account, symbol: '', quantity: 0, price: null, fee: 0, tax: 0, link: '', note: '', sure: true, ...x });
    lines.forEach((e, i) => {
      const row = i + 2, key = e.unresolved ? (e.units ? '?' + e.symbol : '') : e.code || e.symbol || '', cur = e.currency || 'USD', col = { ILS: e.ils || 0, USD: e.usd || 0 }, rest = (skip) => { for (const c of ['ILS', 'USD']) if (c !== skip && col[c]) put(e, row, { type: 'correction', amount: col[c], currency: c }); }; if (!e.date) return;
      if (e.units) {
        const type = e.units > 0 ? (e.kind === 'buy' ? 'buy' : 'transfer_in') : e.kind === 'transfer_out' ? 'transfer_out' : 'sell', paid = col[cur] || -e.units * (e.price || 0);
        if (type === 'transfer_in' || type === 'transfer_out') { put(e, row, { type, symbol: key, quantity: e.units, price: e.price || 0, amount: 0, currency: cur }); rest(''); }
        else { put(e, row, { type, symbol: key, quantity: e.units, price: e.price, amount: paid, currency: cur }); if (!col[cur] && paid) put(e, row, { type: 'correction', amount: -paid, currency: cur }); rest(cur); } return;
      }
      if (['dividend', 'fee', 'dividend_tax'].includes(e.kind)) { const c = e.usd ? 'USD' : 'ILS'; if (col[c]) put(e, row, { type: { dividend: 'dividend', fee: 'fee', dividend_tax: 'tax' }[e.kind], symbol: key, amount: col[c], currency: c }); rest(c); return; }
      if (e.kind === 'fx' && col.ILS && col.USD) { put(e, row, { type: 'fx', amount: col.ILS, currency: 'ILS', link: 'ledger' + row }); put(e, row, { type: 'fx', amount: col.USD, currency: 'USD', link: 'ledger' + row }); return; }
      const type = e.kind === 'deposit' || e.kind === 'withdrawal' ? e.kind : /^tax/.test(e.kind) ? 'tax' : e.kind === 'interest' ? 'interest' : 'correction'; for (const c of ['ILS', 'USD']) if (col[c]) put(e, row, { type, amount: col[c], currency: c });
    });
    return out;
  }

  const API = { build, owed, worth, fromLedger };
  if (node) module.exports = API; else root.ArnakBook = API;
})(typeof window !== 'undefined' ? window : globalThis);

;
/* Arnak · funds to compare the investment book with, by country. Only a list: the prices are the owner's own Prices tab, one column with the fund's symbol.
   The same two indexes everywhere, world shares and large US companies, in a share class sold there. Not a recommendation. The owner's own list: ARNAK_ME.compareFunds.
   dividends: 'reinvested' = inside the price; 'paid' = paid out, so the price alone shows too little (docs/book.md says how to add them).
   google: what Google Finance calls it. SXR8 is asked as AMS:CSPX, the same share class in Amsterdam in euros: Google has no history for Frankfurt's funds.
   Checked on 24 December 2026 against justETF, iShares and Vanguard. A symbol can be another fund on another exchange: check it before use. */
(function (root) {
  'use strict';
  const fund = (symbol, name, currency, google, dividends = 'reinvested') => ({ symbol, name, currency, dividends, google });
  const FUNDS = [fund('VT', 'Vanguard Total World Stock ETF', 'USD', 'NYSEARCA:VT', 'paid'), fund('VTI', 'Vanguard Total Stock Market ETF', 'USD', 'NYSEARCA:VTI', 'paid'), fund('VWRP', 'Vanguard FTSE All-World UCITS ETF (Acc)', 'GBP', 'LON:VWRP'), fund('CSP1', 'iShares Core S&P 500 UCITS ETF (Acc)', 'GBP', 'LON:CSP1'),
    fund('VWCE', 'Vanguard FTSE All-World UCITS ETF (Acc)', 'EUR', 'AMS:VWCE'), fund('SXR8', 'iShares Core S&P 500 UCITS ETF (Acc)', 'EUR', 'AMS:CSPX'), fund('VWRA', 'Vanguard FTSE All-World UCITS ETF (Acc)', 'USD', 'LON:VWRA'), fund('CSPX', 'iShares Core S&P 500 UCITS ETF (Acc)', 'USD', 'LON:CSPX')];
  const PLACES = { US: ['VT', 'VTI'], GB: ['VWRP', 'CSP1'], IL: ['VWRA', 'CSPX'] }, EURO = ['VWCE', 'SXR8'];
  /* the same share class on an exchange Google has a history for, in the same currency (all three are IE00B5BMR087). The prices paid are still held against it */
  const SAME = { 'SXR8|EUR': 'AMS:CSPX', 'CSSPX|EUR': 'AMS:CSPX' };
  /* own: symbols of the list above, or whole funds { symbol, name, currency, dividends }. What is missing in one is said, never filled in */
  function forOwner(country, currency, own) {
    const by = (s) => FUNDS.find((f) => f.symbol === s);
    if (Array.isArray(own)) return own.map((f) => (typeof f === 'string' ? by(f.toUpperCase()) || { symbol: f.toUpperCase(), name: f, currency: '', dividends: '' } : { name: f.symbol, currency: '', dividends: '', ...f, symbol: String(f.symbol || '').toUpperCase() })).filter((f) => f.symbol);
    return (PLACES[country] || (currency === 'EUR' ? EURO : PLACES.IL)).map(by);
  }
  const API = { FUNDS, SAME, forOwner };
  if (typeof module !== 'undefined' && module.exports) module.exports = API; else root.ArnakFunds = API;
})(typeof window !== 'undefined' ? window : globalThis);

;
/* Arnak · returns of the investment book, per account and together, in any base currency. Pure functions: no page, no storage, no network.
   It goes through the movements of core/book.js day by day; core/book.js stays the one place that decides what counts and what a price is.
   Three figures, never mixed:
   · pct: what the investments did, whatever was paid in or out (time-weighted: the returns of the single days, multiplied)
   · owner: what the owner's own money earned, with its days (XIRR)
   · gain: money. value at the end − value at the start − money put in
   Rules
   · Put in: deposits, contributions, employer money, less withdrawals; also shares that came from elsewhere, at that day's market value. A move between two accounts counts in each of them and not in the two together.
   · Money that comes in is there from the start of its day, money that goes out until the end of it.
   · Price and exchange rate: the day's result in each currency at that day's rate is price; the change of the rate on what was held is exchange rate. (1 + pct) = (1 + pctPrice) × (1 + pctFx).
   · A day counts as valued only when every holding has a price and a rate of the last 7 days. Money that moved between two such days up to 35 days apart is weighted by its days (Modified Dietz, exact: false). Further apart: no pct, and why.
   · A period is covered from its first day to its last, or it has no return (why: 'short'). Its start may be valued with a price of the 7 days before it, never with a later one; its end may be up to 7 days old, and then says so (old). from and to are always the days the figures are really of; asked: the days that were wanted.
   · Fees and tax taken from the account are in the result. A return per year only from 365 days. Unknown is null with a reason, never 0. */
(function (root) {
  'use strict';
  const node = typeof module !== 'undefined' && module.exports, M = node ? require('./money.js') : root.ArnakMoney, B = node ? require('./book.js') : root.ArnakBook, I = node ? require('./invest.js') : root.ArnakInvest;
  const FRESH = 7, FAR = 35, TINY = 1e-6, PUT = new Set(['deposit', 'contribution', 'employer_match', 'withdrawal']), KINDS = { dividend: 'dividends', interest: 'interest', fee: 'fees', tax: 'taxes' }, days = M.days, before = (d) => new Date(Date.parse(d + 'T00:00:00Z') - 864e5).toISOString().slice(0, 10);

  /* A price history from Google has old prices rewritten after a split; one written down day by day hasn't. The price around the split tells which: it fell with the split, or it didn't.
     → what a price of that day must be multiplied by, or null when it can't be told */
  function rewritten(series, splits) {
    const L = splits.map(([d, k]) => { const i = series.findIndex(([x]) => x >= d), p = series[i - 1], q = series[i]; if (!p || !q || days(p[0], q[0]) > FRESH || !(k > 0)) return [d, p ? null : 1]; const move = Math.log(q[1] / p[1]), full = Math.log(k), as = Math.abs(move + full), un = Math.abs(move); return [d, Math.min(as, un) > Math.abs(full) / 3 ? null : as < un ? 1 : k]; });
    return (day) => L.reduce((f, [d, k]) => (d <= day || f == null ? f : k == null ? null : f * k), 1);
  }

  /* D: as for ArnakBook.build; marks: days that will be asked for, so that each has a value of its own. → the value of every account on every day with a figure, and the money put in */
  function prepare(D) {
    const book = B.build({ ...D, trace: true }), { line, pair, prices, priceOf, curOf, per } = book.trace, today = D.today || D.day, end = book.day, base = D.base, rates = D.rates || {}, memo = new Map();
    const rate = (c, d) => { if (c === base) return 1; const k = c + d; let r = memo.get(k); if (r === undefined) memo.set(k, r = (M.rate(rates, c, base, d) || { rate: null }).rate); return r; };
    const list = book.accounts.filter((a) => a.detail === 'movements' || a.detail === 'ledger'), S = new Map(list.map((a) => [a.id, { a, cash: {}, qty: new Map(), rows: [], days: [], first: '', bad: null }]));
    const splits = {}, marks = new Set([end]), held = {}, used = new Set(), cut = new Set();
    for (const { r, d } of line) {
      const s = S.get(r.account); if (!s) continue; s.first ||= d; s.rows.push({ r, d }); marks.add(d); if (!r.symbol) continue; used.add(r.symbol); const k = r.account + '|' + r.symbol, n = held[k] || 0;
      if (r.type === 'split') cut.add(r.symbol); if (r.type === 'split' && n > TINY) (splits[r.symbol] ??= new Map()).set(d, (n + r.quantity) / n); held[k] = n + (r.type === 'cash_in_lieu' ? 0 : r.quantity || 0);
    }
    /* what isn't certain in the book has no return */
    for (const a of list) { const s = S.get(a.id), i = book.issues.find((x) => x.account === a.id && x.partial && x.why !== 'cash_below'), below = book.issues.find((x) => x.account === a.id && x.why === 'cash_below'); if (!s.first) s.bad = { why: 'empty', what: a.name }; else if ((D.half || []).includes(a.id)) s.bad = { why: 'doubt', what: a.name, issue: 'import_part' }; else if (i) s.bad = { why: 'doubt', what: String(i.about || i.what || ''), issue: i.why }; else if (below) s.bad = { why: 'cash_below_zero', what: below.about }; }
    const first = [...S.values()].map((s) => s.first).filter(Boolean).sort()[0] || end;
    for (const s of used) for (const [d] of prices[s] || []) if (d >= first && d <= end) marks.add(d); for (const q of D.positions || []) if (used.has(q.symbol) && q.price > 0 && q.date >= first && q.date <= end) marks.add(q.date); if (!used.size) for (const a in rates) for (const b in rates[a]) for (const [d] of rates[a][b]) if (d >= first && d <= end) marks.add(d);
    for (const d of D.marks || []) if (d && d >= first && d <= end) marks.add(d);
    const grid = [...marks].sort(), fix = {}; for (const s of used) fix[s] = splits[s] && prices[s] ? rewritten(prices[s], [...splits[s]].sort((x, y) => (x[0] < y[0] ? -1 : 1))) : () => 1;
    const old = new Map(grid.map((d) => [d, new Date(Date.parse(d + 'T00:00:00Z') - FRESH * 864e5).toISOString().slice(0, 10)])), seen = {}, quote = (s, a, d) => { const at = (seen[cut.has(s) ? a + '|' + s : s] ??= new Map()); let o = at.get(d); if (o !== undefined) return o; const q = priceOf(s, '', a, d, d), f = q.from === 'history' ? fix[s](q.at) : 1, fresh = q.price == null || f == null || q.at < old.get(d) ? null : { price: q.price * f, currency: q.currency }; at.set(d, o = fresh); return o; };
    /* what shares that came from elsewhere were worth that day; when it has no price, on the first day within a week that has */
    const worthOn = (s, a, d) => { const q = quote(s, a, d); if (q) return q; for (const [x, p] of prices[s] || []) if (x > d && days(d, x) <= FRESH) { const f = fix[s](x); return f == null ? null : { price: per(s, p) * f, currency: curOf(s, '') }; } return null; };

    for (const s of S.values()) {
      let i = 0, low = ''; s.flows = []; s.sums = [];
      for (const d of grid) {
        if (d < s.first) continue;
        for (; i < s.rows.length && s.rows[i].d <= d; i++) {
          const { r, d: on } = s.rows[i], p = pair.get(r), put = (amount, currency) => { const k = rate(currency, on); s.flows.push({ date: on, currency, own: amount, amount: amount == null || k == null ? null : amount * k, with: p && S.has(p.account) ? p.account : '', what: r.symbol || r.currency }); };
          if (r.amount) s.cash[r.currency] = (s.cash[r.currency] || 0) + r.amount;
          if (KINDS[r.type]) { const k = rate(r.currency, on); s.sums.push([on, KINDS[r.type], k == null ? null : r.amount * k]); }
          /* a fee or tax in its own column, beside a purchase, a sale or a dividend. The amount already has it in it, so here it is only named */
          if (r.type !== 'fee' && r.type !== 'tax' && r.amount) for (const [v, kind] of [[r.fee, 'fees'], [r.tax, 'taxes']]) if (v) { const k = rate(r.currency, on); s.sums.push([on, kind, k == null ? null : -Math.abs(v) * k]); }
          if (PUT.has(r.type) || (/^transfer/.test(r.type) && !r.symbol)) put(r.amount, r.currency);
          if (!r.symbol || !r.quantity) continue; const n = s.qty.get(r.symbol) || 0;
          if (r.type === 'cash_in_lieu') { const q = -r.quantity; if (q > 0 && Math.abs(n - Math.floor(n + TINY) - q) < 1e-3) s.qty.set(r.symbol, n - q); continue; }
          s.qty.set(r.symbol, n + r.quantity);
          if (/^transfer/.test(r.type) || (r.type === 'correction' && !r.amount)) { const q = worthOn(r.symbol, r.account, on); put(q ? q.price * r.quantity : null, q ? q.currency : base); }
        }
        const by = {}, none = []; let gross = 0; for (const [k, n] of s.qty) { if (Math.abs(n) < TINY) continue; const q = quote(k, s.a.id, d); if (!q) { none.push(k); continue; } by[q.currency] = (by[q.currency] || 0) + n * q.price; gross += Math.abs(n * q.price * (rate(q.currency, d) || 0)); }
        let cash = 0, value = 0; for (const c in s.cash) if (Math.abs(s.cash[c]) >= 0.005) { by[c] = (by[c] || 0) + s.cash[c]; cash += s.cash[c] * (rate(c, d) || 0); }
        for (const c in by) { const k = rate(c, d); if (k == null) none.push(c); else value += by[c] * k; }
        /* purchases without the money that paid for them: the file starts too late, or has no deposits. A few days are the bank being slower than the trade */
        if (cash < -1 && cash < -0.01 * gross) { low ||= d; if (days(low, d) > FRESH) s.bad ||= { why: 'cash_below_zero', what: low }; } else low = '';
        s.days.push({ date: d, value: none.length ? null : value, by, none });
      }
    }
    /* a price list for a drawing: every price in shares as they are now. Days whose place before or after a split can't be told are left out */
    const onOneScale = (s) => (prices[s] || []).map(([d, p]) => { const f = fix[s] ? fix[s](d) : 1, q = per(s, p); return f == null || q == null ? null : [d, q * f / [...(splits[s] || [])].reduce((k, [at, n]) => (at > d ? k * n : k), 1)]; }).filter(Boolean);
    return { D, base, end, today, book, onOneScale, accounts: S, grid, rate, without: book.accounts.filter((a) => !S.has(a.id)).map((a) => ({ id: a.id, name: a.name, why: 'no_history' })) };
  }

  /* one account or several as one. o: { from, to } */
  function over(P, ids, o = {}) {
    const set = new Set(ids), list = ids.map((id) => P.accounts.get(id)).filter(Boolean), out = { from: '', to: '', start: null, end: null, put: null, gain: null, gainPrice: null, gainFx: null, pct: null, pctPrice: null, pctFx: null, perYear: null, exact: true, owner: null, why: '', what: '', began: '', asked: { from: o.from || '', to: o.to && o.to < P.end ? o.to : P.end }, line: [], flows: [] };
    const no = (why, what) => ({ ...out, why, what }), bad = list.find((s) => s.bad); if (!list.length) return no('empty', ''); if (bad) return no(bad.bad.why, bad.bad.what);
    const first = list.map((s) => s.first).sort()[0], end = o.to && o.to < P.end ? o.to : P.end, at = list.map((s) => new Map(s.days.map((x) => [x.date, x]))), good = [], gaps = []; let miss = null;
    for (const d of P.grid) {
      if (d < first || d > end) continue; const day = { date: d, value: 0, by: {} }; let ok = true;
      list.forEach((s, i) => { const x = at[i].get(d); if (!x) return; if (x.value == null) { ok = false; gaps.push(miss = { date: d, what: x.none[0] }); } else { day.value += x.value; for (const c in x.by) day.by[c] = (day.by[c] || 0) + x.by[c]; } }); if (ok) good.push(day);
    }
    if (!good.length) return no('no_price', miss ? miss.what : '');
    const zero = { date: before(first), value: 0, by: {} }, asked = o.from || ''; let a = zero, k = 0; if (asked && asked < first) out.began = first;
    if (asked && asked >= first) { let i = good.length - 1; while (i >= 0 && good[i].date > asked) i--; if (i < 0 || days(good[i].date, asked) > FRESH) i++; if (i >= good.length) return no('no_price', miss ? miss.what : ''); a = good[i]; k = i + 1; }
    const b = good[good.length - 1]; if (b.date < a.date || (b === a)) return no('too_short', '');
    /* the prices begin after the first day that was asked for, or stop before the last: a shorter period is another figure, not this one */
    const late = a !== zero && a.date > asked, stops = days(b.date, end) > FRESH; if (late || stops) { const g = late ? gaps.filter((x) => x.date < a.date).pop() || miss : gaps.find((x) => x.date > b.date); return { ...no('short', g ? g.what : ''), from: a === zero ? first : a.date, to: b.date, old: stops }; }
    const f = list.flatMap((s) => s.flows.filter((x) => x.date > a.date && x.date <= b.date && !(x.with && set.has(x.with)))).sort((x, y) => (x.date < y.date ? -1 : x.date > y.date ? 1 : 0)); const lost = f.find((x) => x.amount == null); if (lost) return no('no_price', lost.what);
    const from = a === zero ? first : a.date, sum = (l, g) => l.reduce((t, x) => t + g(x), 0), n = days(from, b.date);
    out.from = from; out.to = b.date; out.start = a.value; out.end = b.value; out.put = sum(f, (x) => x.amount); out.flows = f.map((x) => ({ date: x.date, amount: x.amount })); out.gain = b.value - a.value - out.put; out.owner = I.xirr(a.value, b.value, out.flows, from, b.date);
    for (const kind of Object.values(KINDS)) { const l = list.flatMap((s) => s.sums.filter((x) => x[1] === kind && x[0] > a.date && x[0] <= b.date)); out[kind] = l.some((x) => x[2] == null) ? null : sum(l, (x) => x[2]); }
    if (miss && miss.date > b.date) { out.what = miss.what; out.old = true; }          // the figures end on the last day that everything had a price

    let p = a, i = 0, g = 1, gp = 1, peak = a.value, fx = 0, stop = null; out.line.push({ date: from === a.date ? a.date : before(first), value: a.value, put: 0, r: 0 }); let put = 0;
    for (; k < good.length; k++) {
      const q = good[k], len = days(p.date, q.date), near = len <= 5, inside = []; while (i < f.length && f[i].date <= q.date) inside.push(f[i++]);
      const net = sum(inside, (x) => x.amount), won = q.value - p.value - net; let rateWon = sum(inside, (x) => { const k = P.rate(x.currency, q.date); return k == null ? 0 : x.own * k - x.amount; });
      for (const c in p.by) { const k = P.rate(c, q.date); if (k != null) rateWon += p.by[c] * (k - P.rate(c, p.date)); } fx += rateWon; put += net;
      if (inside.length && len > FAR) stop ||= { why: 'no_price', what: miss ? miss.what : '' };
      if (inside.length && !near) out.exact = false;
      const cap = p.value + (near ? Math.max(0, net) : sum(inside, (x) => x.amount * (days(x.date, q.date) + (x.amount > 0 ? 1 : 0)) / len)); peak = Math.max(peak, cap);
      /* an account that is as good as empty has no return worth the name: a late dividend of 5 on a cent isn't 50,000% */
      if (cap > 0 && cap >= peak * 0.005) { g *= 1 + won / cap; gp *= 1 + (won - rateWon) / cap; } else if (Math.abs(won) >= 0.005) out.exact = false;
      out.line.push({ date: q.date, value: q.value, put, r: g - 1 }); p = q;
    }
    out.gainFx = fx; out.gainPrice = out.gain - fx;
    if (stop || !(g > 0) || !(gp > 0)) { if (stop) { out.why = stop.why; out.what = stop.what; } else out.why = 'too_low'; out.exact = false; out.line = out.line.map(({ r, ...x }) => x); return out; }
    out.pct = g - 1; out.pctPrice = gp - 1; out.pctFx = g / gp - 1; out.perYear = n >= 365 ? Math.pow(g, 365 / n) - 1 : null; return out;
  }

  /* everything: { base, accounts: [{ id, name, group, … }], total, without }. total leaves out accounts it can't follow and names them; it is then partial. Bank accounts aren't investments */
  const all = (D, o = {}) => { const P = prepare({ ...D, marks: [...(D.marks || []), o.from, o.to] }); return { ...sum(P, o), P }; };
  function sum(P, o = {}) {
    const bank = new Set(P.book.accounts.filter((a) => a.group === 'bank').map((a) => a.id)), accounts = [...P.accounts.values()].filter((s) => !bank.has(s.a.id)).map((s) => ({ id: s.a.id, name: s.a.name, group: s.a.group, currency: s.a.currency, ...over(P, [s.a.id], o) })), away = [...P.without.filter((a) => !bank.has(a.id)), ...accounts.filter((a) => a.gain == null && a.why !== 'too_short').map((a) => ({ id: a.id, name: a.name, why: a.why, what: a.what }))];
    const ids = accounts.filter((a) => !away.some((x) => x.id === a.id)).map((a) => a.id); return { base: P.base, accounts, total: { ...over(P, ids, o), ids, partial: away.length > 0 }, without: away };
  }

  /* The same money on the same days in one fund: { symbol, name, currency, dividends }. prices: of the Prices tab. '<symbol> DIVIDEND' there: what one share paid, on the day it left the price; it buys more of the fund.
     taxRate: on the profit part of money taken out; without one no tax is counted. → pct of the fund itself, and end / diff in money. why: what is missing */
  function against(P, R, fund, taxRate = null) {
    const out = { ...fund, pct: null, perYear: null, end: null, diff: null, owner: null, dividendsIn: fund.dividends === 'reinvested', taxRate, why: '' }, no = (why) => ({ ...out, why }), raw = (P.D.prices || {})[fund.symbol] || []; if (R.gain == null) return no('no_result'); if (!raw.length) return no('no_prices'); if (!M.isCode(M.code(fund.currency))) return no('no_currency');
    const paid = fund.dividends === 'reinvested' ? [] : (P.D.prices || {})[fund.symbol + ' DIVIDEND'] || [], s = []; if (paid.length) out.dividendsIn = true; let units = 1, j = 0, was = null; while (j < paid.length && paid[j][0] < raw[0][0]) j++;
    for (const [d, p] of raw) {
      if (was && d >= R.from && d <= R.to && days(was[0], d) <= FRESH && (p / was[1] < 0.7 || p / was[1] > 1.45)) return no('jump');          // a broad fund doesn't do that in a day: a split, or another unit
      while (j < paid.length && paid[j][0] <= d) units *= 1 + paid[j++][1] / p; was = [d, p]; if (d < before(R.from) && days(d, R.from) > FRESH) continue; const k = P.rate(M.code(fund.currency), d); if (k != null) s.push([d, p * units * k]);
    }
    const p0 = I.on(s, R.from), p1 = I.on(s, R.to); if (p0 == null || p1 == null) return no('no_prices');
    out.pct = p1 / p0 - 1; const n = days(R.from, R.to); out.perYear = n >= 365 ? Math.pow(p1 / p0, 365 / n) - 1 : null;
    const dates = R.line.map((x) => x.date).filter((d) => d >= R.from), c = I.compare({ from: R.from, to: R.to, start: R.start, end: R.end, flows: R.flows, dates }, s, { taxRate: taxRate || 0 }); if (!c) return { ...out, why: 'no_line' };
    out.path = [[R.from, 0], ...s.filter(([d]) => d > R.from && d <= R.to).map(([d, v]) => [d, v / p0 - 1])];
    return { ...out, end: c.end, diff: c.diff, owner: c.fund, tax: taxRate == null ? null : c.fundTax, line: c.line };
  }

  /* the owner's own return from the first day to each of up to n days: the last one is owner.period. → [[day, return]] */
  function personal(R, n = 120) {
    const l = R.line.filter((x) => x.date > R.from), step = Math.max(1, Math.ceil(l.length / n)), out = [[R.from, 0]];
    l.forEach((x, i) => { if ((l.length - 1 - i) % step) return; const r = I.xirr(R.start, x.value, R.flows.filter((f) => f.date <= x.date), R.from, x.date); if (r) out.push([x.date, r.period]); }); return out;
  }

  const API = { prepare, over, all, sum, against, personal };
  if (node) module.exports = API; else root.ArnakReturns = API;
})(typeof window !== 'undefined' ? window : globalThis);

;
/* Arnak · the list of holdings, open and closed, built from the data. Pure functions, no DOM, no network.
   Nothing here names a security: a stock, ETF, Israeli fund or currency that shows up in the Ledger gets its own row.
   Where each number comes from, best first:
     value  the Investments tab's own row (the widget and the daily snapshot read the same row) → units × price × rate
     price  Live prices tab → Market data live cell → last stored close → last statement → last trade (each with its date)
     cost   the broker's cost on the last statement, rolled forward with later trades → Investments tab → Ledger
   A price or a rate that isn't known stays unknown (null). It is never 0 and never guessed. */
(function (root) {
  'use strict';
  const $t = (k, v) => (root.$t ? root.$t(k, v) : k);
  const IV = root.ArnakInvest || (typeof require !== 'undefined' ? require('./invest.js') : null);
  const SIGN = { ILS: '₪', USD: '$', EUR: '€', GBP: '£', GBX: 'p' };
  const RESERVED = new Set(['cash', 'bank', 'harel', 'menora', 'study']);           // keys the app uses for other things
  const PALETTE = ['#EE5F1E', '#F7A989', '#5B8DEF', '#3DBE9B', '#B983FF', '#F2C14E', '#E5678F', '#7CC4F8', '#9AD17B', '#C98B5B', '#8F8CF2', '#D9A6E8', '#4FB3BF', '#E0A37E', '#A3B65A', '#6E8BB5'], CASH = '#4A4B50';
  const TICK = '[A-Z0-9][A-Z0-9.\\-]{0,11}';

  /* 'Excellence · Example Inc (EXMP)' → EXMP, 'FUND (an ETF)' → FUND, 'ABC S&P 500' → ABC, 'Cash' → '' */
  function symbolOf(text) {
    const s = String(text || '').replace(/^Excellence\s*·\s*/i, '').trim(), p = new RegExp('\\((' + TICK + ')\\)').exec(s);
    if (p && /[A-Z]/.test(p[1])) return p[1];
    const f = new RegExp('^(' + TICK + ')(?=$|[\\s·(])').exec(s); return f && /[A-Z]/.test(f[1]) ? f[1] : '';
  }
  const keyOf = (symbol) => { const k = String(symbol).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''); return RESERVED.has(k) ? 'x-' + k : k; };
  const typeHe = (t) => { const s = String(t || ''); return /etf|israeli fund|mutual|fund/i.test(s) ? $t('holdings.etf') : /warrant|option/i.test(s) ? $t('holdings.option') : /bond|אג/i.test(s) ? $t('holdings.bond') : /stock|share/i.test(s) ? $t('holdings.stock') : s || $t('holdings.security'); };
  /* how a holding is priced, from the Holdings tab: a Google symbol, a fund that follows another symbol, or statements only */
  function source(text, symbol, currency) {
    const s = String(text || '').trim(), px = /\+\s*(?:[A-Z]+:)?([A-Z0-9.]+)\s+between/i.exec(s);
    if (px) return { proxy: px[1], google: '' };
    if (/statement/i.test(s)) return { proxy: '', google: '' };
    return { proxy: '', google: s || (currency && currency !== 'ILS' ? symbol : '') };
  }
  const cents = (v) => Math.round(v * 100) / 100;
  const asc = (a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0);

  /* dollar and other rates: { USD: [[date, rate]…], now: { ILS: 1, USD: 3.3, … } }. A currency without a rate is simply absent */
  function rates(market, quotes, live) {
    const out = { now: { ILS: 1 } }, cols = new Set(); for (const r of market) for (const k in r) if (/^[A-Z]{3}ILS$/.test(k)) cols.add(k);
    for (const k of cols) { const s = market.filter((r) => r[k] > 0).map((r) => [r.date, r[k]]).sort((a, b) => (a[0] < b[0] ? -1 : 1)); if (s.length) { out[k.slice(0, 3)] = s; out.now[k.slice(0, 3)] = s[s.length - 1][1]; } }
    for (const q of quotes) if (/^[A-Z]{3}ILS$/.test(q.symbol) && q.price > 0) out.now[q.symbol.slice(0, 3)] = q.price;
    for (const r of live) { const m = /^([A-Z]{3})\/ILS now$/i.exec(r.name); if (m && r.value > 0) out.now[m[1].toUpperCase()] = r.value; }
    if (out.GBP) out.GBX = out.GBP.map(([d, v]) => [d, v / 100]); if (out.now.GBP) out.now.GBX = out.now.GBP / 100;
    return out;
  }

  /* every trade, one shape, from the Ledger; without a Ledger, from the Lots tab */
  function trades(ledger, lots) {
    if (!ledger.length) return lots.map((l) => { const symbol = symbolOf(l.holding) || l.holding, a = String(l.action); return { date: String(l.date).slice(0, 10), id: symbol, key: keyOf(symbol), symbol, kind: /sell/i.test(a) ? 'sell' : /transfer/i.test(a) ? 'transfer_in' : 'buy', units: Math.abs(l.units || 0), price: l.price, currency: l.currency || 'ILS', total: l.currency === 'USD' ? l.total_usd : l.total_ils, sure: true }; }).sort(asc);
    const out = [];
    for (const e of IV.live(IV.identify(ledger).ledger)) {
      if (!e.symbol || !e.units) continue;
      const cur = e.currency || 'USD', kind = e.units < 0 ? (e.kind === 'transfer_out' || e.kind === 'expired' ? e.kind : 'sell') : e.kind, cash = Math.abs(cur === 'USD' ? e.usd : cur === 'ILS' ? e.ils : 0), u = Math.abs(e.units);
      const t = { date: e.date, id: e.code || e.symbol, key: keyOf(e.symbol), symbol: e.symbol, kind, units: u, price: kind === 'expired' ? null : e.price, currency: cur, total: cash || (e.price ? cents(u * e.price) : null), sure: e.status === 'verified' };
      /* shares moved in from another account in several lines on one day are one event */
      const same = kind === 'transfer_in' && out.find((x) => x.kind === kind && x.id === t.id && x.date === t.date && x.currency === t.currency);
      if (same) { same.total = cents((same.total || 0) + (t.total || 0)); same.units += u; same.price = same.total / same.units; } else out.push(t);
    }
    return out.sort(asc);
  }

  /* the broker's cost at the last statement, moved forward with the trades after it; null when no statement has the holding */
  function brokerCost(ledger, code, stmts, fx) {
    const s = stmts.filter((r) => r.code === code && r.units > 0 && r.cost != null).sort(asc).pop(); if (!s) return null;
    let u = s.units, c = s.cost;
    for (const e of IV.live(IV.identify(ledger).ledger).filter((x) => x.code === code && x.units && x.date > s.date).sort(asc)) {
      if (e.units > 0) { const usd = e.currency !== 'ILS', r = usd ? IV.on(fx[e.currency] || [], e.date) : 1; if (r == null) return null; c += (e.kind === 'buy' && (e.usd || e.ils) && (e.currency === 'USD' || e.currency === 'ILS') ? Math.abs(usd ? e.usd : e.ils) : e.units * (e.price || 0)) * r; u += e.units; }
      else { c -= c * Math.min(1, -e.units / u); u += e.units; }
    }
    return cents(c);
  }

  /* D: { ledger, registry, statements, quotes, market, live, investments, lots, today } → { open, closed, dust, rates } */
  function build(D) {
    const { ledger = [], registry = [], statements = [], quotes = [], market = [], live = [], investments = [], lots = [] } = D;
    const fx = rates(market, quotes, live), pos = ledger.length ? IV.positions(ledger, fx) : [], all = trades(ledger, lots), issues = ledger.length ? IV.identify(ledger).issues : [];
    /* which security a price written under a bare symbol belongs to. Two securities with one symbol: only the one whose own price source it is */
    const twins = (s) => new Set(pos.filter((p) => p.symbol === s).map((p) => p.code)).size > 1, firstOf = (s) => { const e = ledger.find((x) => x.symbol === s && x.code && x.units); return e ? e.code : ''; };
    const acct = investments.filter((r) => /^Excellence/i.test(r.account)), used = new Set(), keys = new Set(), open = [], dust = [];
    const reg = (s, code) => registry.find((r) => code && r.code === code) || registry.find((r) => r.symbol === s) || {};
    const lp = (s) => live.find((x) => x.currency && symbolOf(x.name) === s);
    const lastSt = statements.reduce((m, r) => (r.date > m ? r.date : m), '');
    const uniq = (k) => { let n = k, i = 2; while (keys.has(n)) n = k + '-' + i++; keys.add(n); return n; };
    /* 'Example change today', 'S&P 500 (SPY) change today', 'FUND change today' */
    const setDay = (...names) => { const r = live.find((x) => { const m = /^(.+) change today$/i.exec(x.name); return m && names.some((n) => n && (m[1] === n || symbolOf(m[1]) === n)); }); return r ? r.value : null; };
    const quoteDay = (s) => { const q = quotes.find((x) => x.symbol === s); if (!q || !(q.price > 0) || !q.at) return null; const p = market.filter((r) => r[s] > 0 && r.date < q.at.slice(0, 10)).sort(asc).pop(); return p && IV.days(p.date, q.at.slice(0, 10)) <= 5 ? q.price / p[s] - 1 : null; };
    const mine = (s, code, cur, g) => {
      if (twins(s) && !(g.includes(':') && registry.filter((r) => r.symbol === s && r.source === g).map((r) => r.code).join() === code)) return false;
      return cur === 'USD' || cur === 'ILS' || g.includes(':');                                   // a bare ticker is a US listing: never the price of a security in euros or pounds
    };
    const priceOf = (s, code) => {
      const p = pos.find((x) => (code ? x.code === code : x.symbol === s)), cur = (p && p.currency) || (reg(s, code).currency) || (lp(s) || {}).currency || 'USD', l = lp(s);
      if (l && l.price > 0 && (!p || (l.currency === cur && !twins(s)))) return { price: l.price, cur: l.currency, from: 'live' };
      const q0 = quotes.find((x) => x.symbol === s), ok = mine(s, code, cur, (q0 && q0.google) || reg(s, code).source || ''), q = ok && q0 && q0.price > 0 ? q0 : null;
      if (q) return { price: q.price, cur, from: 'live' };
      const cand = [], m = ok && market.filter((r) => r[s] > 0).sort(asc).pop(); if (m) cand.push({ price: m[s], cur, from: 'close', at: m.date });
      const st = statements.filter((r) => (code ? r.code === code : r.symbol === s) && r.price > 0).sort(asc).pop(); if (st) cand.push({ price: st.price, cur: st.currency || cur, from: 'statement', at: st.date });
      const t = all.filter((x) => (code ? x.id === code : x.symbol === s) && x.price > 0).pop(); if (t) cand.push({ price: t.price, cur: t.currency, from: 'trade', at: t.date });
      const cut = ledger.filter((e) => /split|פיצול/i.test(e.kind) && e.units && (code && e.code ? e.code === code : e.symbol === s)).reduce((d, e) => (e.date > d ? e.date : d), '');          // a price from before a split belongs to other shares, and is not used
      return cand.filter((c) => !(c.at < cut)).sort((a, b) => (a.at < b.at ? 1 : a.at > b.at ? -1 : 0))[0] || { price: null, cur, from: 'none' };
    };
    const make = (s, p, inv) => {
      const r = reg(s, p && p.code), px = { ...priceOf(s, p && p.code) }, cur = (p && p.currency) || px.cur, src = source(r.source, s, cur), l = lp(s);
      if (!r.source && l && l.source) { const m = /^(?:Follows\s+)?((?:[A-Z]+:)?[A-Z0-9.]+)\b/.exec(l.source); if (m && cur === 'ILS') src.proxy = m[1].split(':').pop(); else if (m && m[1].includes(':')) src.google = m[1]; }
      if (px.price != null && px.cur !== cur) { const a = fx.now[px.cur], b = fx.now[cur]; px.price = a && b ? px.price * a / b : null; if (px.price == null) px.from = 'none'; }
      const own = all.filter((t) => (p ? t.id === p.code : t.symbol === s)), units = p ? p.units : l ? l.units : null, rate = fx.now[cur];
      const nice = r.name && r.name !== s ? r.name : l ? l.name.replace(/\s*\([^)]*\)\s*$/, '') : '', fund = cur === 'ILS';
      const stop = /stop-loss \$([\d.]+)/i.exec((inv && inv.note) || ''), ex = src.google.includes(':') ? src.google.split(':')[0] : '';
      /* the sheet's value and cost count only while they are for the number of units the Ledger has: a quantity typed by hand goes stale with the next trade */
      const said = inv && /^\s*([\d,]*\.?\d+)\s+(?:units|shares)/i.exec(inv.holding || ''), text = said ? Number(said[1].replace(/,/g, '')) : null, sheet = l && l.units != null ? l.units : text, off = (u) => p && u != null && Math.abs(u - p.units) > 1e-4;
      if (inv && off(sheet)) issues.push({ type: 'units', symbol: s, sheet, ledger: p.units });
      const value = inv && inv.value != null && !off(sheet) ? inv.value : p && px.price != null && rate ? cents(units * px.price * rate) : null;
      const known = p ? brokerCost(ledger, p.code, statements, fx) : null, cost = known != null ? known : inv && inv.cost != null && !off(text) ? inv.cost : p && p.costIls != null ? cents(p.costIls) : null;
      const native = p ? p.cost : own.filter((t) => t.kind !== 'sell' && t.kind !== 'expired').reduce((a, t) => a + (t.total || 0), 0);
      const day = px.from === 'live' ? setDay(s, nice, src.proxy) ?? quoteDay(s) ?? (src.proxy ? quoteDay(src.proxy) : null) : null;
      const type = typeHe(r.type || (inv && inv.type)), name = fund ? (l ? l.name : (nice || s).replace(/\s*\(.*\)$/, '')) : /^x-/.test(keyOf(s)) && nice ? nice : s;
      return { symbol: s, code: p ? p.code : '', name, company: nice,
        sub: stop ? $t('holdings.stop', { x: stop[1], x2: (nice && nice !== s ? ' · ' + nice : '') }) : src.proxy ? $t('holdings.tracks', { x: src.proxy }) : [nice === name ? (name === s ? '' : s) : nice, fund ? '' : ex].filter(Boolean).join(' · ') || (fund ? $t('holdings.israeliFund') : type),
        type, price: px.price, cur: SIGN[cur] || cur, currency: cur, priceFrom: px.from, priceAt: px.at || null, proxy: src.proxy, google: src.google, day, units, value, cost,
        pl: cost != null && value != null ? value - cost : null, pl_pct: cost && value != null ? (value - cost) / cost : null, native: native || null, avg: units ? (fund ? (cost != null ? cost / units : null) : native ? native / units : null) : null,
        stop: stop ? Number(stop[1]) : null, realized: p ? p.realized : 0, realizedIls: p ? p.realizedIls : 0, dividends: p ? p.dividends : 0, fees: p ? p.fees : 0, converted: !!(p && p.converted), hist: !p || mine(s, p.code, cur, (quotes.find((x) => x.symbol === s) || {}).google || r.source || ''), first: (own[0] || {}).date || (p && p.first) || null, open: true, sure: !p || p.status === 'verified' };
    };
    const held = new Set(pos.filter((p) => p.open).map((p) => p.symbol)), known = new Set(pos.map((p) => p.symbol));
    /* a row's security: by the #code in its name; without one, two securities sharing the symbol means the first one bought */
    const rowPos = (r, s) => { const c = (/#(\S+)\s*$/.exec(r.account) || [])[1] || (twins(s) ? firstOf(s) : ''); return { c, p: pos.find((p) => p.open && p.symbol === s && !used.has(p.code) && (!c || p.code === c)) }; };
    /* 1. the rows of the Investments tab, in its order */
    for (const r of acct) {
      if (/cash/i.test(r.account) && !symbolOf(r.account)) { open.push({ key: uniq('cash'), name: 'CASH', sub: r.holding, type: $t('holdings.portfolioCash'), price: null, cur: '', day: null, value: r.value, cost: r.cost, pl: r.cost != null && r.value != null ? r.value - r.cost : null, pl_pct: r.cost ? (r.value - r.cost) / r.cost : null, cash: true, open: true }); continue; }
      const s = symbolOf(r.account);
      if (!s) { open.push({ key: uniq(r.account), name: r.account.replace(/^Excellence\s*·\s*/i, ''), sub: r.holding, type: typeHe(r.type), price: null, cur: '', day: null, value: r.value, cost: r.cost, pl: r.cost != null && r.value != null ? r.value - r.cost : null, pl_pct: r.cost ? (r.value - r.cost) / r.cost : null, open: true }); continue; }
      if (known.has(s) && !held.has(s)) continue;                                    // sold: it belongs with the closed ones
      const { c, p } = rowPos(r, s); if (c && !p) continue;
      const h = make(s, p, r); if (h.code) used.add(h.code);
      open.push({ key: uniq(keyOf(s)), ...h });
    }
    /* 2. what the Ledger holds and the Investments tab doesn't have yet */
    const extra = pos.filter((p) => p.open && !used.has(p.code)).map((p) => make(p.symbol, p, null)).sort((a, b) => (b.value ?? 1e12) - (a.value ?? 1e12));
    const cashAt = open.findIndex((h) => h.cash), add = [];
    for (const h of extra) { if (h.value != null && h.value < 1) dust.push(h); else add.push({ key: uniq(keyOf(h.symbol)), ...h }); }
    open.splice(cashAt < 0 ? open.length : cashAt, 0, ...add);
    if (cashAt < 0 && ledger.length) { const c = IV.cash(ledger), v = fx.now.USD || !c.usd ? cents(c.ils + c.usd * (fx.now.USD || 0)) : null; open.push({ key: uniq('cash'), name: 'CASH', sub: $t('holdings.basedOnTheTrades'), type: $t('holdings.portfolioCash'), price: null, cur: '', day: null, value: v, cost: v, pl: v == null ? null : 0, pl_pct: v ? 0 : null, cash: true, open: true }); }
    let i = 0; for (const h of open) { h.color = h.cash ? CASH : PALETTE[i++ % PALETTE.length]; h.excellence = true; h.yearly = null; }
    /* 3. sold completely */
    const closed = pos.filter((p) => !p.open && p.bought > 0).map((p) => {
      const r = reg(p.symbol, p.code), nice = r.name && r.name !== p.symbol ? r.name : '', src = source(r.source, p.symbol, p.currency), fund = p.currency === 'ILS';
      if (p.oversold) issues.push({ type: 'oversold', symbol: p.symbol, date: p.last });
      const net = p.oversold || p.realizedIls == null || p.feesIls == null || p.dividendsIls == null ? null : p.realizedIls + p.feesIls + p.dividendsIls;
      return { key: uniq(keyOf(p.symbol)), symbol: p.symbol, code: p.code, name: fund && nice ? nice.replace(/\s*\(.*\)$/, '') : p.symbol, company: nice, sub: nice || (fund ? $t('holdings.israeliFund') : ''), type: typeHe(r.type), cur: SIGN[p.currency] || p.currency, currency: p.currency, proxy: src.proxy, google: src.google,
        units: 0, traded: p.bought, buyAvg: p.boughtFor == null ? null : p.boughtFor / p.bought, sellAvg: p.sold && p.soldFor != null ? p.soldFor / p.sold : null, moved: !p.sold && p.movedOut > 0, converted: p.converted, native: p.boughtFor, costIls: p.boughtIls, realized: p.realized, realizedIls: p.realizedIls, dividends: p.dividends, dividendsIls: p.dividendsIls, fees: p.fees, feesIls: p.feesIls,
        net, net_pct: net != null && p.boughtIls ? net / p.boughtIls : null, first: p.first, last: p.last, open: false, sure: p.status === 'verified', excellence: true };
    }).sort((a, b) => (a.last < b.last ? 1 : a.last > b.last ? -1 : 0));
    return { open, closed, dust, issues, missing: open.filter((h) => h.value == null).map((h) => h.name), rates: fx.now, statement: lastSt || null };
  }

  /* the account in a currency other than the shekel: each row as the owner wrote it, nothing worked out or converted */
  function written(rows) {
    let i = 0; const seen = {}, open = rows.map((r) => { const s = symbolOf(r.account), cash = /cash/i.test(r.account) && !s, base = cash ? 'cash' : s ? keyOf(s) : r.account, n = (seen[base] = (seen[base] || 0) + 1), pl = r.cost != null && r.value != null ? r.value - r.cost : null;
      return { key: n > 1 ? base + '-' + n : base, symbol: s || '', name: cash ? 'CASH' : s || r.account.replace(/^Excellence\s*·\s*/i, ''), sub: r.holding, type: cash ? $t('holdings.portfolioCash') : typeHe(r.type), price: null, cur: '', day: null, value: r.value, cost: r.cost, pl, pl_pct: r.cost && pl != null ? pl / r.cost : null, cash, open: true, excellence: true, yearly: null, color: cash ? CASH : PALETTE[i++ % PALETTE.length] }; });
    return { open, closed: [], dust: [], issues: [], missing: open.filter((h) => h.value == null).map((h) => h.name), rates: {}, statement: null };
  }

  /* default places on the 24-column desktop grid: up to 4 cards a row over the 16 columns left of the watchlist */
  const MAX_CARDS = 8;
  function cards(list) {                                                               // the biggest holdings, cash always last
    const cash = list.filter((h) => h.cash), rest = list.filter((h) => !h.cash), n = MAX_CARDS - cash.length;
    const big = rest.length <= n ? rest : [...rest].sort((a, b) => (b.value ?? 1e12) - (a.value ?? 1e12)).slice(0, n);
    return rest.filter((h) => big.includes(h)).concat(cash);
  }
  function places(keys) {
    const n = keys.length, rows = Math.max(1, Math.ceil(n / 4)), out = [];
    for (let r = 0, k = 0; r < rows; r++) { const c = Math.min(4, Math.ceil((n - k) / (rows - r))), w = Math.floor(16 / (c || 1)); let x = 16; for (let j = 0; j < c; j++, k++) { const ww = j === c - 1 ? x : w; x -= ww; out.push({ key: keys[k], x, y: r * 6, w: ww, h: 6 }); } }
    return { cards: out, shift: (rows - 1) * 6 };
  }
  const api = { build, written, trades, symbolOf, keyOf, source, rates, cards, places, brokerCost, SIGN, PALETTE, MAX_CARDS };
  root.ArnakHoldings = api; if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);

;
/* Arnak · what kind of account a row is, which cards to show, which bank lines are card bills. Decided once, here, for the computer and the phone.
   Pure functions: no page, no storage, no network. `me` is the owner's settings (window.ARNAK_ME); every setting is optional. */
(function (root) {
  const { PENSION, BANK, INVEST, ACCOUNT, SURE, SHORT, MAX, MOVED, FEE, BILLING, CARD_PAID, CARD, PLAIN, HE_CARD, HE_PAID, COMPANY, PAYING, NOT_CARD, AUTO, CREDIT, PAY, PRODUCT, OTHER, ISSUER, SENT, BROKER, PAID, LINE, SHOP, BOUGHT, NOT, BRANCH, SAVE, SHARES, AGENT, MY, OWN, TO, EXTRA, HOUSES, TWO_WORDS, FIRM, CODE } = typeof module !== 'undefined' && module.exports ? require('../rules/israel.js') : root.ArnakRules;      // the words: rules/israel.js
  const $t = (k, v) => (root.$t ? root.$t(k, v) : k);
  const str = (v) => String(v == null ? '' : v);

  /* ---- accounts of the Investments tab ----
     main = the account the Ledger follows ("Excellence · …"), invest = another broker or shares held elsewhere, bank = another bank account or deposit,
     pension = pension, provident, study and other long-term savings (also anything not recognised). ARNAK_ME.accounts = { 'account as written': 'bank' } decides by hand */
  const word = (t) => (PENSION.test(t) ? 'pension' : BANK.test(t) ? 'bank' : INVEST.test(t) ? 'invest' : null);
  /* a row the Ledger already explains: 'Excellence · Name (SYMBOL)' or 'Excellence · Cash'. No setting moves it: the Ledger would bring the same holding back, and it would count twice */
  const holding = (r) => { const m = /^Excellence\s*·\s*(.*)$/i.exec(str(r.account).trim()); return !!m && !ACCOUNT.test(str(r.type)) && (/cash/i.test(m[1]) || /\((?=[^)]*[A-Z])[A-Z0-9][A-Z0-9.\-]{0,11}\)/.test(m[1]) || /^(?=\S*[A-Z])[A-Z0-9][A-Z0-9.\-]{0,11}(?=$|[\s·(])/.test(m[1])); };
  function kind(r, me) {
    const a = str(r.account).trim(), t = str(r.type), own = ((me && me.accounts) || {})[a], m = /^Excellence\s*(.*)$/i.exec(a);
    if (holding(r)) return 'main';
    if (['bank', 'pension', 'invest'].includes(own) || (own === 'main' && m)) return own;
    if (m) {
      if (PENSION.test(t)) return 'pension';
      /* 'Excellence 2', 'Excellence account 2 · …', or another name before the dot with the type of an account: a second account at the same broker. It has a value of its own and is no part of the Ledger's account */
      if (/^(?:account|acct|no|חשבון|תיק)?[\s.#·-]*\d+(?![\w&])/i.test(m[1]) || (m[1] && m[1][0] !== '·' && ACCOUNT.test(t))) return 'invest';
      return 'main';
    }
    return word(t) || word(a) || 'pension';
  }
  /* rows → the same rows in the same order with kind, key, name, sub, type. Three funds have a details window of their own (harel, menora, study): the first of each;
     a second one keeps its own name and never opens the first one's details */
  function describe(rows, me) {
    const used = new Set(), uniq = (k) => { let q = k, n = 2; while (used.has(q)) q = k + ' #' + n++; used.add(q); return q; };
    return rows.map((r) => {
      const k = kind(r, me), a = str(r.account), t = str(r.type) + ' ' + a, o = { ...r, kind: k, name: a, long: a, sub: r.holding, type: r.type, written: r.type };      // written: the type exactly as in the sheet
      let key = a;
      if (k === 'pension') {
        if (/Harel/i.test(a) && /pension/i.test(t) && !used.has('harel')) { key = 'harel'; Object.assign(o, { name: $t('funds.harel'), long: $t('funds.harelLong'), sub: $t('funds.fullPension'), type: $t('funds.pension') }); }
        else if (/Menora/i.test(a) && /gemel|provident/i.test(t) && !used.has('menora')) { key = 'menora'; Object.assign(o, { name: $t('funds.menora'), long: $t('funds.menoraLong'), sub: $t('funds.provident'), type: $t('funds.provident') }); }
        else if (/^Study fund/i.test(a) && /army/i.test(a) && !used.has('study')) { key = 'study'; Object.assign(o, { name: $t('funds.study'), long: $t('funds.studyLong'), sub: $t('funds.army'), type: $t('funds.study') }); }
      }
      o.key = uniq(key); return o;
    });
  }

  /* ---- cards ----
     a card is its last 4 digits, as text. A sheet cell or a setting may hold a number that lost its leading zeros */
  const card = (v) => { const s = str(v).trim(), d = s.replace(/\D/g, ''); return d.length >= 4 ? d.slice(-4) : /^\d+$/.test(s) ? d.padStart(4, '0') : ''; };
  /* which cards to show, in order: the owner's order, then the other cards in the settings, then cards seen in the purchases of the last year (newest first).
     seen = { '1234': 'last date used' }. A card in hiddenCards is never shown; a reference to a card nobody knows is skipped */
  function cards(me, seen, since) {
    const conf = {}, hidden = new Set(((me && me.hiddenCards) || []).map(card)), out = []; seen = seen || {};
    for (const [k, v] of Object.entries((me && me.cards) || {})) { const c = card(k); if (c) conf[c] = v || {}; }
    const add = (c) => { if (c && !hidden.has(c) && (conf[c] || c in seen) && !out.some((x) => x.id === c)) out.push({ id: c, src: (conf[c] && conf[c].src) || '', name: (conf[c] && conf[c].name) || '', last: seen[c] || '' }); };
    ((me && me.cardOrder) || []).map(card).forEach(add); Object.keys(conf).forEach(add);
    Object.keys(seen).filter((c) => !since || seen[c] >= since).sort((a, b) => (seen[a] < seen[b] ? 1 : -1)).forEach(add);
    return out;
  }

  /* ---- bank lines that pay a card bill ----
     their purchases are already counted one by one.
     SURE: a card company's full name. SHORT: a word that is also a person, a shop or a visa (מקס, כאל, ויזה, express…): it counts only when every other word of the line is billing language.
     So 'חיוב למקס' is a bill; 'העברה למקס כהן' and 'Pizza Express' are money that left. A fee is never a bill */
  function cardBill(what, me) {
    const s = str(what).replace(/["'״׳]/g, '').replace(/([א-ת])\.(?=[א-ת](?:[.\s]|$))/g, '$1').replace(/[\s\-–—_/]+/g, ' ').trim();
    if (me && me.cardBills && new RegExp(me.cardBills.source, me.cardBills.flags.replace(/[gy]/g, '')).test(str(what))) return true;
    if (FEE.test(s)) return false;
    if (SURE.test(s)) return true;
    /* only words that are on every bill, or the name of a card company */
    const words = (t) => t.split(/[^0-9a-zא-ת]+/i).filter(Boolean), auto = (t) => t.replace(/\bauto ?(pay|pmt)\b/gi, ' autopay ').replace(/\be ?(pay|payment|pmt)\b/gi, ' epay '), plain = (t) => words(auto(t).replace(COMPANY, ' ')).every((x) => PLAIN.test(x) || BILLING.test(x) || SHORT.test(x));
    if (!NOT_CARD.test(s)) {
      const a = auto(s), c = CARD.exec(a), h = HE_PAID.exec(s), before = c && words(c[1]).pop();
      if ((ISSUER.test(s) && !OTHER.test(a)) || (CREDIT.test(s) && !OTHER.test(a) && (AUTO.test(a) || /\bcrd x*\d{4}/i.test(s))) || (COMPANY.test(s) && !OTHER.test(a) && (AUTO.test(a) || (PAY.test(a) && plain(s.replace(PRODUCT, ' '))))) || CARD_PAID.test(s) || HE_CARD.test(s) || (h && plain(h[1])) || (c && plain(c[3]) && (/credit/i.test(c[2]) || PAYING.test(c[3]) || (/\b(pmt|payment|autopay|epay|bill)\b/i.test(c[1]) && !/^for$/i.test(before)))) || (COMPANY.test(s) && plain(s) && (PAYING.test(auto(s).replace(COMPANY, ' x ')) || !words(s.replace(COMPANY, ' ')).some((x) => !/^[\dx]+$/i.test(x))))) return true;
    }
    const w = s.split(/[^0-9a-zא-ת]+/i).filter(Boolean), short = w.filter((x) => SHORT.test(x)), rest = w.filter((x) => !SHORT.test(x)), moved = rest.some((x) => MOVED.test(x));
    return short.length > 0 && !(moved && short.some((x) => MAX.test(x))) && rest.every((x) => BILLING.test(x) || MOVED.test(x));
  }

  /* a bank line that moves money to the owner's investments: true, false, or 'maybe'. The word itself, or the name of the broker with a word that only a broker has, with a word for a transfer, or with nothing but words of a payment. A word of another business says that it isn't: 'Excellence Spa'. In Hebrew the name beside a word nobody knows is a question, in English another business */
  const invested = (text, note) => {
    if (note !== undefined) {
      const a = invested(text), said = str(note).toLowerCase().split(/[^0-9a-zא-ת]+/), no = said.findIndex((x) => NOT.test(x)), b = invested(note); if (a === true) return true; if ((a || b) && (said.some((x) => BOUGHT.test(x)) || no >= 0)) return false;
      return b === true || (a ? said.some((x) => BROKER.test(x) || SENT.test(x)) || a : b);
    }
    const w = str(text).toLowerCase().replace(/["'״׳]/g, '').replace(/direct debit/g, 'dd').replace(BRANCH, (_, x, name) => ' ' + (name || '')).split(/[^0-9a-zא-ת]+/).filter(Boolean), has = (re) => w.some((x) => re.test(x)); if (has(/^[ולבמהש]?השקע(ה|ות|ותיו|ותיי)?$/)) return true;
    const he = has(/^[ולבמהש]?אקסלנס$/), rest = w.filter((x) => !/^([ולבמהש]?אקסלנס|excellence|x*\d+)$/.test(x)); if ((!he && !has(/^excellence$/)) || has(SHOP)) return false;
    return has(BROKER) || has(SENT) || !rest.length || (has(PAID) && rest.every((x) => PAID.test(x) || LINE.test(x))) || (he && 'maybe');
  };

  /* a bank line that moves money to an account of the owner: true, false or 'maybe'. invested() first. Then a transfer to savings, to a broker or to an account in the Sheet (names), and nothing else in the line that says whose it is.
     With a word nobody knows it is a question ('Transfer to Levi brokers' may be a fee), and the Note answers it, as for invested(). One word of a name proves nothing: with an account called Max, 'Transfer to Max Cohen' is a payment to a person. The account that the money left ('from checking') says nothing either.
     A name that is there in full is enough, also when it is a goal: 'Transfer to House fund'. A company behind the word ('May Trading Ltd') is a question, unless the Sheet has the account by a name of two words */
  const moved = (text, note, names) => {
    const a = invested(text, note); if (a) return a; const say = (v) => str(v).toLowerCase().replace(/["'״׳]/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim(), n = say(note), said = n.split(' '); let t = say(text).replace(CODE, '$1').replace(TWO_WORDS, ' ').replace(/ +/g, ' ').trim();
    if (said.some((x) => BOUGHT.test(x) || NOT.test(x))) return false;
    const plain = (x) => SAVE.test(x) || SHARES.test(x) || SENT.test(x) || PAID.test(x) || LINE.test(x) || MY.test(x) || EXTRA.test(x) || /^(\d+|(?=(\D*\d){4})[a-z\d]+)$/.test(x), firm = t.split(' ').some((x) => FIRM.test(x)) && !t.split(' ').some((x) => SAVE.test(x)), all = (v) => v.split(' ').filter(Boolean).every(plain), sure = said.some((x) => SAVE.test(x) || SHARES.test(x)); let maybe = false;
    if (OWN.test(t)) return all(t.replace(OWN, ' ')) || sure || 'maybe';
    t = t.replace(/(^| )from .*?(?= to |$)/, ' ').trim(); const l = t.split(' ').filter(Boolean), kept = l.some((x) => SAVE.test(x) || SHARES.test(x)), sent = /^to /.test(t) || l.some((x) => SENT.test(x) || MY.test(x)) || l.some((x) => (' ' + x).search(TO) === 0 && (SAVE.test(x) || SHARES.test(x))); if (!sent) return false;
    for (const x of (names || []).map(say)) {
      if (x.length < 3 || /^\d+$/.test(x)) continue; const row = ' ' + t + ' ', bare = row.replace(TO, ' '), at = bare.includes(' ' + x + ' ') ? bare : row; if (!at.includes(' ' + x + ' ')) continue;
      if (all(at.replace(' ' + x + ' ', ' '))) { if (!firm || x.includes(' ')) return true; maybe = true; } if (x.includes(' ')) maybe = true;
    }
    if (AGENT.test(t) || l.some((x) => SHOP.test(x)) || (!maybe && !kept)) return false; if (!firm && l.every((x) => plain(x) || HOUSES.test(x))) return true;
    return AGENT.test(n) ? false : sure || 'maybe';
  };

  /* money that only passes through the owner (ARNAK_ME.passThrough); without the setting nothing does */
  const passes = (text, me) => !!(me && me.passThrough && me.passThrough.test(text));

  /* the smallest amount worth a second look: unusual = a big purchase, repeat = the same amount twice. The owner's (ARNAK_ME.limits), else a round amount for a currency we know,
     else taken from the owner's own purchases: an amount in another currency is never converted by guessing */
  const KNOWN = { ILS: [250, 50], USD: [75, 15], EUR: [75, 15], GBP: [60, 12], CHF: [75, 15], CAD: [100, 20], AUD: [100, 20], NZD: [100, 20] };
  function limits(amounts, me, currency) {
    const own = (me && me.limits) || {}, k = KNOWN[currency], a = k ? [] : amounts.filter((v) => v > 0).sort((x, y) => x - y), mid = a.length ? a[a.length >> 1] : 0, pick = (v, back) => (typeof v === 'number' && v >= 0 ? v : back);
    return { unusual: pick(own.unusual, k ? k[0] : mid * 3), repeat: pick(own.repeat, k ? k[1] : mid / 2) };
  }

  const API = { invested, moved, limits, kind, holding, describe, card, cards, cardBill, passes };
  if (typeof module !== 'undefined' && module.exports) module.exports = API; else root.ArnakAccounts = API;
})(typeof window !== 'undefined' ? window : globalThis);

;
/* Arnak · performance model (Stage C). Turns the app's tables into one answer per date range for every performance screen.
   No DOM, no network, no storage and nothing about the host: the same file can serve another shell. The maths is in invest.js. */
(function (root) {
  'use strict';
  const node = typeof module !== 'undefined' && module.exports, IV = node ? require('./invest.js') : root.ArnakInvest, HD = node ? require('./holdings.js') : root.ArnakHoldings;
  /* funds to compare with. fee = yearly management fee, already inside the price. All of them reinvest dividends. Names and colours belong to the screens.
     hedged has no market column of its own: it is the owner's own shekel fund that follows a US index, priced from the statements.
     local = priced in shekels on its own exchange (D.funds): no conversion, and the costs of an Israeli fund */
  const FUNDS = [{ key: 'hedged', hedged: true, fee: 0.0023 }, { key: 'TA125', hedged: false, local: true, fee: 0.0025 }, { key: 'CSPX', hedged: false, fee: 0.0007 }, { key: 'CNDX', hedged: false, fee: 0.0030 }, { key: 'IWDA', hedged: false, fee: 0.0020 }];
  const TAX = 0.25, asc = (a) => a.sort((x, y) => (x[0] < y[0] ? -1 : x[0] > y[0] ? 1 : 0));

  /* Assumptions, so that nothing here is tied to one person or broker. settings (all optional):
     { taxRate, costs: { fx, trade, buy, sell, <fund key>: { the same four } } }
     fx = conversion margin (0.006 = 0.6%), trade = $ per foreign trade, buy / sell = share of an Israeli fund purchase / sale.
     Order: set for that fund, set for all funds, what the ledger shows was usually paid, unknown (null: not counted, and the screen says so) */
  const share = (x, max) => (typeof x === 'number' && x >= 0 && x <= max ? x : null);
  function assumptions(settings, usual) {
    const S = settings || {}, C = S.costs || {}, MAX = { fx: 0.2, trade: 1000, buy: 0.2, sell: 0.2 }, costs = {};
    for (const f of FUNDS) {
      const keys = f.hedged || f.local ? ['buy', 'sell'] : ['fx', 'trade'], o = costs[f.key] = { fx: null, trade: null, buy: null, sell: null, from: null }; let set = false;
      for (const k of keys) { const v = share((C[f.key] || {})[k], MAX[k]) ?? share(C[k], MAX[k]); if (v != null) set = true; o[k] = v ?? usual[k]; }
      o.from = set ? 'settings' : keys.some((k) => o[k] != null) ? 'ledger' : null;
    }
    return { taxRate: share(S.taxRate, 0.6) ?? TAX, costs };
  }

  /* D: { ledger, market, quotes, statements, registry, live, portfolio, funds, today, settings } → everything that doesn't depend on the range */
  function prepare(D) {
    const { ledger, market, quotes = [], statements = [], registry = [], live = [], funds = [], today } = D;
    const col = (s) => asc(market.filter((r) => r[s] > 0).map((r) => [r.date, r[s]]));
    const now = (s, k) => { const q = quotes.find((x) => x.symbol === k); return q && q.price > 0 && s.length && today > s[s.length - 1][0] ? s.concat([[today, q.price]]) : s; };
    const fx = col('USDILS'), n = live.find((x) => /^USD\/ILS now$/i.test(x.name)); if (n && n.value > 0 && fx.length && today > fx[fx.length - 1][0]) fx.push([today, n.value]);
    /* the hedged fund: a shekel security that follows a US ticker; the one with most statements if there are several */
    const own = {}; let best = null;
    for (const r of registry) {
      const proxy = r.currency === 'ILS' && HD.source(r.source, r.symbol, 'ILS').proxy; if (!proxy) continue;
      const st = asc(statements.filter((x) => (r.code && x.code ? x.code === r.code : x.symbol === r.symbol) && x.units && x.price > 0).map((x) => [x.date, x.price])), s = st.length ? IV.fundSeries(now(col(proxy), proxy), st) : null;
      if (s) { own[r.code || r.symbol] = s; if (!best || st.length > best.n) best = { n: st.length, s }; }
    }
    const prices = { hedged: best && best.s }; for (const f of FUNDS) if (!f.hedged) { const s = f.local ? asc(funds.filter((r) => r.symbol === f.key && r.price > 0).map((r) => [r.date, r.price])) : now(col(f.key), f.key); prices[f.key] = !s.length ? null : f.local ? s : IV.times(s, fx); }
    const rates = HD.rates(market, quotes, live), rateAt = (c, d) => (c === 'ILS' ? 1 : IV.on(c === 'USD' ? fx : rates[c] || [], d));
    const names = {}, ends = {}, held = {}; for (const h of [...((D.portfolio || {}).closed || []), ...((D.portfolio || {}).open || [])]) if (h.code || h.symbol) { names[h.code || h.symbol] = h.name; if (h.open && h.value != null) ends[h.code || h.symbol] = h.value; if (h.open && h.pl != null) held[h.code || h.symbol] = h.pl; }
    const usual = IV.costs(ledger, fx); return { usual, D, fx, prices, rates: { ...rates, USD: fx }, rateAt, names, ends, held, ...assumptions(D.settings, usual), priceAt: IV.priceBook(ledger, market, statements, own) };
  }
  const costOf = (P, f) => { const c = P.costs[f.key]; return f.hedged || f.local ? (x) => Math.abs(x) * ((x > 0 ? c.buy : c.sell) || 0) : (x, d) => Math.abs(x) * (c.fx || 0) + (c.trade || 0) * (P.rateAt('USD', d) || 0); };
  /* what the money in the account on day d had cost: the broker's cost of each holding + cash. null when a holding's cost isn't known */
  function costAt(P, d) {
    const L = P.D.ledger.filter((e) => e.date <= d), st = (P.D.statements || []).filter((s) => s.date <= d), u = {}; for (const e of IV.live(IV.identify(L).ledger)) if (e.units) u[e.code || e.symbol] = (u[e.code || e.symbol] || 0) + e.units;
    const c = IV.cash(L, d); let sum = c.ils + c.usd * (P.rateAt('USD', d) || 0); for (const k in u) if (Math.abs(u[k]) > 1e-6) { const x = HD.brokerCost(L, k, st, P.rates); if (x == null) return null; sum += x; } return sum;
  }
  /* the portfolio's tax if everything were sold today: the rate on profits minus losses, plus tax already owed. null when a holding's cost isn't known */
  function saleTax(P) {
    const open = ((P.D.portfolio || {}).open || []).filter((h) => h.code || h.symbol); if (!P.D.portfolio || open.some((h) => h.pl == null)) return null;
    return Math.max(0, P.taxRate * open.reduce((s, h) => s + h.pl, 0)) + IV.live(P.D.ledger).reduce((s, e) => s + (e.kind === 'tax_due' ? e.price || 0 : 0), 0);
  }

  /* win: { from, to, start, end, gain, pct, approx, flows: [{date, amount}], vals: [{date, value, status}], line: [{date, value}] } */
  function range(P, win) {
    const { from, to } = win, ledger = P.D.ledger; if (!(from < to) || !(win.start >= 0)) return null;
    const line = win.line.filter((r) => r.date >= from && r.date <= to), dates = line.map((r) => r.date), taxes = IV.taxFlows(ledger, from, to), flows = win.flows;
    const W = { from, to, dates, line, flows, taxes, start: win.start, end: win.end, gain: win.gain, twr: win.pct, approx: !!win.approx, startEstimated: !!win.vals.length && win.vals[0].status !== 'verified', long: IV.days(from, to) > 370, taxRate: P.taxRate, held: P.held };
    W.in = flows.reduce((s, x) => s + Math.max(0, x.amount), 0); W.out = flows.reduce((s, x) => s - Math.min(0, x.amount), 0); W.tax = -IV.net(taxes) || 0;
    W.xirr = IV.xirr(W.start, W.end, flows, from, to);
    const t = taxes.length && win.vals.length > 1 ? IV.twr(win.vals, flows.concat(taxes), win.vals[0].date, win.vals[win.vals.length - 1].date) : null; W.twrBefore = taxes.length ? t && t.total : win.pct;
    const tax = to === P.D.today ? saleTax(P) : null, basis = costAt(P, from) ?? undefined; W.sold = tax == null ? null : { tax, end: W.end - tax }; W.funds = {};
    for (const f of FUNDS) {
      const s = P.prices[f.key], c = W.funds[f.key] = dates.length > 1 && s ? IV.compare(W, s, { cost: costOf(P, f), taxRate: P.taxRate, basis }) : null; if (!c) continue;
      const a = IV.on(s, from), b = IV.on(s, to); c.perf = a && b ? b / a - 1 : null; c.costs = P.costs[f.key]; c.sold = W.sold && { mine: W.sold.end, fund: c.end - c.openTax, diff: W.sold.end - (c.end - c.openTax) };
    }
    let parts; Object.defineProperty(W, 'parts', { get: () => (parts ??= IV.contribution(ledger, from, to, W.gain, { priceAt: P.priceAt, rateAt: P.rateAt, ends: to === P.D.today ? P.ends : {} })) });
    W.name = (p) => P.names[p.code] || p.symbol; return W;
  }
  /* both sides' money-weighted return from the start of the range up to day k. The last day is exactly the figure in the table */
  function at(W, key, k) {
    const c = W.funds[key]; if (!k) return { mine: 0, fund: 0 }; const pick = (x) => (x ? x.period : null);
    if (k === W.dates.length - 1) return { mine: pick(c.mine), fund: pick(c.fund) };
    const d = W.dates[k], f = c.flows.filter((x) => x.date <= d); return { mine: pick(IV.xirr(W.start, W.line[k].value, f, W.from, d)), fund: pick(IV.xirr(W.start, c.line[k].value, f, W.from, d)) };
  }
  /* growth of ₪1 without the effect of deposits: the portfolio (before capital gains tax, ending on W.twrBefore) and the funds' own prices */
  function growth(P, W, keys) {
    const g = [1], ext = W.flows.concat(W.taxes); if (W.twrBefore == null) return null;
    for (let i = 1; i < W.line.length; i++) { const f = ext.reduce((s, x) => (x.date > W.dates[i - 1] && x.date <= W.dates[i] ? s + x.amount : s), 0), v = W.line[i - 1].value; g.push(v > 0 && W.line[i].value - f > 0 ? g[i - 1] * (W.line[i].value - f) / v : g[i - 1]); }
    const n = g.length - 1, fix = Math.log((1 + W.twrBefore) / g[n]), out = { mine: g.map((x, i) => x * Math.exp(fix * i / n) - 1) };
    for (const k of keys) { const s = P.prices[k], p0 = s && IV.on(s, W.from), v = p0 && W.dates.map((d) => { const p = IV.on(s, d); return p == null ? null : p / p0 - 1; }); if (v && !v.includes(null)) out[k] = v; }
    return out;
  }
  const api = { FUNDS, TAX, prepare, range, at, growth };
  if (node) module.exports = api; else root.ArnakPerfModel = api;
})(typeof window !== 'undefined' ? window : globalThis);
