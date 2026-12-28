/* ---------- the investment book on the Investments page, computer and phone ----------
   Only for owners who use the book (ARNAK_ME.book) and have no Ledger account in shekels: everybody else keeps the page as it was.
   No figure is worked out here: book, returns and funds come from mnBookView (core/book-data.js). A period without a return says so and names what is missing; it is never filled with a shorter one. */
(function () {
  'use strict';
  const M = window.MN, el = M.el, T = window.ArnakText, C = window.ArnakSettings, MQ = matchMedia('(max-width:640px)'), OWN = '#c77dff', COL = ['#EE5F1E', '#5B8DEF', '#B8892B', '#9B72E6', '#2A9FB8'], GREY = '#5A5C63';
  const add = (p, ...k) => { p.append(...k.filter((x) => x != null && x !== false)); return p; }, iso = (s) => '\u2066' + s + '\u2069', fsi = (s) => '\u2068' + s + '\u2069', num = (v, d) => Math.abs(v).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d }), zero = (v, d) => !/[1-9]/.test(num(v, d));
  const btn = (c, x, f) => { const b = el('button', c, x); b.type = 'button'; if (f) b.onclick = f; return b; }, warn = (x) => add(el('span', 'pb-warn'), Object.assign(el('i', '', '!'), { ariaHidden: 'true' }), x), cl = (v) => (v == null || Math.abs(v) < 5e-5 ? '' : v > 0 ? 'up' : 'dn');
  const both = (a, b) => (a == null || b == null ? null : a + b);
  const S = { range: null, acc: '', tab: 'chart', mix: 'asset', closed: false }, KEYS = ['5d', '1m', '6m', 'ytd', '1y', 'all'], FAR = 7;
  let V = null, base = T.currency;

  /* ---- words and amounts ---- */
  const sign = (c) => { try { return new Intl.NumberFormat('en', { style: 'currency', currency: c, currencyDisplay: 'narrowSymbol' }).formatToParts(1).find((p) => p.type === 'currency').value; } catch (e) { return c; } }, SG = {}, sg = (c) => (SG[c] ??= /^[A-Z]{2,}$/.test(sign(c)) ? sign(c) + '\u00a0' : sign(c));
  const m = (v, c, d = 0) => (v == null ? '—' : iso((v < 0 && !zero(v, d) ? '−' : '') + sg(c || base) + num(v, d))), sm = (v, c) => (v == null ? '—' : iso((zero(v, 0) ? '' : v > 0 ? '+' : '−') + sg(c || base) + num(v, 0))), pc = (v, d = 1) => (v == null ? '—' : iso((zero(v * 100, d) ? '' : v > 0 ? '+' : '−') + num(v * 100, d) + '%')), share = (v) => iso(num(v * 100, 1) + '%');
  const utc = (d) => new Date(d + 'T00:00:00Z'), day = (d) => (d ? $d({ day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(utc(d)) : '—'), mon = (d) => $d({ month: 'short', year: '2-digit', timeZone: 'UTC' }).format(utc(d)), gap = (a, b) => (utc(b) - utc(a)) / 864e5;
  const curName = (c) => { try { return new Intl.DisplayNames([T.lang === 'he' ? 'he' : 'en'], { type: 'currency' }).of(c); } catch (e) { return c; } }, kind = (k) => (/^(etf|fund)/i.test(k) ? $t('returns.fund') : /^stock/i.test(k) ? $t('returns.stock') : M.typeName(k) || $t('returns.other')), two = (n) => { const i = String(n).indexOf(' · '); return i < 0 ? [fsi(n), ''] : [fsi(n.slice(0, i)), fsi(n.slice(i + 3))]; };
  const WORD = { buy: 'common.buy', sell: 'common.sell', dividend: 'returns.dividend', withdrawal: 'returns.withdrawal', deposit: 'returns.deposit', contribution: 'returns.deposit', employer_match: 'returns.employer', reinvest: 'returns.reinvested', tax: 'returns.tax', fee: 'returns.fee', split: 'returns.split', interest: 'returns.interest', transfer_in: 'returns.movedIn', transfer_out: 'returns.movedOut' };

  /* ---- what is shown ---- */
  const get = (id) => { const d = window.dash.data(id); return d.status === 'ok' ? d.data : null; };
  function view() {
    if (!window.ARNAK_ME.book || !window.mnBookView) return null; const pf = (get('portfolio') || [])[0]; if (pf && pf.open && pf.open.length) return null;
    const want = C.get('inv.base') || T.currency; let v = window.mnBookView(want); if (!v || v.listed.some((a) => a.open && a.detail === 'ledger') || !v.book.accounts.some((a) => a.group !== 'bank' && /^(movements|positions)$/.test(a.detail))) return null;
    if (want !== T.currency && v.rate(T.currency) == null) v = window.mnBookView(T.currency); base = v.base; return v;
  }
  const refresh = () => { V = view(); if (!V) return null; S.range ??= KEYS.includes(C.get('inv.range')) ? C.get('inv.range') : '1y'; if (S.acc && !list().some((a) => a.id === S.acc)) S.acc = ''; return V; };
  /* accounts of the book, then those that are only a balance in the Investments tab */
  function list() {
    const h = get('holdings'); if (V.keepFrom !== h) { V.keepFrom = h; V.keepList = V.keepNames = null; }
    /* an account that can't be valued completely yet, with a balance in the Investments tab: that balance counts, here as on the Summary */
    const instead = new Set((h || []).map((x) => x.instead).filter(Boolean));
    return V.keepList ??= [...V.book.accounts.filter((a) => a.group !== 'bank' && !instead.has(a.id)).map((a) => ({ id: a.id, name: a.name, currency: a.currency, value: a.value, miss: a.missing, doubt: a.doubt, a })),
      ...(get('holdings') || []).filter((h) => h.kind === 'invest' && !V.book.accounts.some((a) => a.id === h.key)).map((h) => { const k = V.rate(T.currency); return { id: 'tab:' + h.key, name: h.name, currency: T.currency, value: h.value == null || k == null ? null : h.value * k, miss: h.value == null ? [h.name] : [], instead: !!h.instead, doubt: h.gone || [], a: null }; })];
  }
  const shown = () => list().filter((a) => !S.acc || a.id === S.acc), books = () => shown().filter((a) => a.a).map((a) => a.a), total = () => { const l = shown().filter((a) => a.value != null); return l.length ? l.reduce((s, a) => s + a.value, 0) : null; };
  const NONE = { pct: null, gain: null, owner: null, why: 'no_history', what: '', line: [], flows: [] }, whole = () => list().reduce((s, a) => s + (a.value || 0), 0);
  /* the return of all together needs accounts that hold at least half of the money: the return of one small account is not the return of everything */
  const valued = (ids) => ids.reduce((s, x) => s + ((list().find((a) => a.id === x) || {}).value || 0), 0);
  const result = (k = S.range, id = S.acc) => { const r = V.one(k, id); if (!r) return NONE; if (!id && r.ids && r.ids.length && valued(r.ids) < (window.ArnakSample && window.ArnakSample.on() ? 0 : whole() / 2)) { const l = V.range(k).without, w = l.filter((x) => x.what || x.why !== 'no_history')[0] || { why: 'no_history', what: (l.map((x) => ({ x, v: valued([x.id]) })).sort((a, b) => b.v - a.v)[0] || { x: {} }).x.id || '' }; return { ...NONE, why: w.why, what: w.what }; } if (!id && r.why === 'empty') { const w = V.range(k).without.find((x) => x.why !== 'no_history'); return w ? { ...r, why: w.why, what: w.what } : { ...r, why: 'no_history' }; } return r; };
  const own = () => C.get('inv.measure') === 'own', pct = (r) => (own() ? r.owner && r.owner.period : r.pct), ok = (r) => pct(r) != null;
  /* the time of the figures in words: when it isn't the time of the button (an account that began later, prices that end some days ago), the real days */
  const ago = (r = result(), k = S.range) => { const late = r.to && r.old ? ' ' + $t('returns.upTo', { date: day(r.to) }) : ''; return (k === 'all' ? $t('returns.since', { date: day(r.from || V.STARTS['1y']) }) : r.began && gap(V.STARTS[k], r.began) > (k === '5d' ? 0 : FAR) ? $t('returns.since', { date: day(r.began) }) : $t('returns.ago.' + k)) + late; };
  const names = () => V.keepNames ??= new Map([...V.book.accounts, ...list()].map((a) => [a.id, a.name])), counted = () => V.range(S.range).total.ids.length, part = (k = S.range) => !S.acc && ok(result(k)) && V.range(k).total.ids.length < list().length;
  /* how much of the portfolio's value today the return speaks for. Rounded down, so it never says all when something is left out. An account without a full value can't be weighed: then it is a part of what is known, and says so */
  const covers = (k = S.range) => { const w = whole(), n = Math.min(99, Math.floor(valued(V.range(k).total.ids) / w * 100 + 1e-9)), open = list().some((a) => a.value == null || a.miss.length); return $t(open ? 'returns.coversKnown' : 'returns.covers', { p: iso(n + '%') }); };
  const cover = () => { const e = warn(covers()); e.classList.add('pb-cov'); return add(e, el('small', '', $t('returns.accountsOf', { a: counted(), b: list().length }))); };
  /* one security in several accounts is one line. Its color is its own, whatever is filtered */
  function assets(all) {
    const o = new Map(), src = all ? list().filter((a) => a.a).map((a) => a.a) : books(); for (const a of src) for (const h of a.holdings) { const x = o.get(h.symbol) || { symbol: h.symbol, name: h.name, type: h.type, currency: h.currency, price: h.price, at: h.priceAt, old: h.old, n: 0, q: 0, known: 0, value: 0, cost: 0, gain: 0, fx: 0, px: 0, div: 0, real: 0, tax: 0, miss: false, free: false, first: '', own: 0 }; x.n++; x.q += h.quantity; if (h.valueBase == null) { x.miss = true; if (h.value != null) x.norate = true; } else x.value += h.valueBase; if (h.costBase == null) x.free = true; else { x.known += h.quantity; x.cost += h.costBase; x.own += h.cost || 0; if (h.gainBase != null) { x.gain += h.gainBase; x.fx += h.gainFx; x.px += h.gainPrice; } } x.div = both(x.div, a.detail === 'positions' ? null : h.dividendsBase === undefined ? 0 : h.dividendsBase); x.real = both(x.real, a.detail === 'positions' ? null : h.realizedBase === undefined ? 0 : h.realizedBase); x.tax += h.taxesBase || 0; if (h.first && (!x.first || h.first < x.first)) x.first = h.first; o.set(h.symbol, x); }
    /* the same security sold completely in one account and still held in another: what that sale brought belongs to it too */
    for (const a of src) for (const h of a.closed) { const x = o.get(h.symbol); if (x) { x.div = both(x.div, h.dividendsBase === undefined ? 0 : h.dividendsBase); x.real = both(x.real, h.realizedBase); x.tax += h.taxesBase || 0; if (h.first && (!x.first || h.first < x.first)) x.first = h.first; } }
    /* what it cost is known in one account and not in another: the known part shows, marked */
    for (const x of o.values()) if (x.free && x.known > 0) { x.free = false; x.part = true; }
    const l = [...o.values()].sort((a, b) => b.miss - a.miss || b.value - a.value), paint = all ? null : assets(true).l.filter((x) => !x.miss).map((x) => x.symbol), top = l.filter((x) => !x.miss); if (!all) for (const x of l) x.color = COL[paint.indexOf(x.symbol)] || GREY;
    const cash = src.reduce((s, a) => s + a.cash.reduce((q, c) => q + (c.base || 0), 0), 0), only = (all ? list() : shown()).filter((a) => !a.a || a.a.detail === 'value'); return { l, top, cash, only, sum: only.reduce((s, a) => s + (a.value || 0), top.reduce((s, x) => s + x.value, cash)) };
  }
  /* sold completely in the accounts shown. Final profit: the sales, the dividends, and the tax and fees that were paid. One part that isn't known leaves it unknown */
  function sold(all) {
    const src = all ? list().filter((a) => a.a).map((a) => a.a) : books(), held = new Set(src.flatMap((a) => a.holdings.map((h) => h.symbol))), o = new Map();
    for (const a of src) for (const h of a.closed) if (!held.has(h.symbol)) { const x = o.get(h.symbol) || { symbol: h.symbol, name: h.name, currency: h.currency, type: (V.securities.find((s) => s.symbol === h.symbol) || {}).type || '', units: 0, got: 0, own: 0, cost: 0, real: 0, div: 0, tax: 0, fee: 0, first: h.first, last: h.last, odd: false }; for (const [k, v] of [['units', h.soldUnits], ['got', h.soldFor], ['own', h.soldCost], ['cost', h.soldCostBase], ['real', h.realizedBase], ['div', h.dividendsBase], ['tax', h.taxesBase], ['fee', h.feesBase]]) x[k] = both(x[k], v); if (h.oversold) x.odd = true; if (h.first < x.first) x.first = h.first; if (h.last > x.last) x.last = h.last; o.set(h.symbol, x); }
    return [...o.values()].map((x) => { const net = x.odd ? null : [x.div, x.tax, x.fee].reduce(both, x.real); return { ...x, net, pct: net != null && x.cost > 0 ? net / x.cost : null }; }).sort((a, b) => (a.last < b.last ? 1 : a.last > b.last ? -1 : 0));
  }
  const left = (x) => (x.units ? $t('common.sold') : $t('common.moved')), final = (x) => (x.net == null ? '—' : sm(x.net) + (x.pct == null ? '' : ' · ' + pc(x.pct)));
  const logo = (x) => M.hlogo({ symbol: x.symbol, key: x.symbol, name: x.name }), round = (t, c = GREY) => { const l = el('span', 'mn-lg', t); l.style.background = c; return l; };
  const acts = (sym) => V.moves.filter((x) => WORD[x.type] && (sym ? x.symbol === sym : true) && (!S.acc || x.account === S.acc)).filter((x, i, l) => !(x.type === 'dividend' && l.some((y) => y.type === 'reinvest' && y.symbol === x.symbol && y.account === x.account && y.date === x.date))).sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
  /* the funds to choose from: the owner's own first, then those of the country. Up to three at once; each keeps its color */
  const fundList = () => { const me = window.ARNAK_ME, l = [...(C.get('inv.ownFunds') || []), ...window.ArnakFunds.forOwner(T.country, T.currency, me.compareFunds)], seen = new Set(); return l.filter((f) => !seen.has(f.symbol) && seen.add(f.symbol)).map((f, i) => ({ ...f, name: f.name || f.symbol, color: COL[1 + i % 4] })); };
  const chosen = () => { const l = fundList(), w = C.get('inv.funds'), c = w ? l.filter((f) => w.includes(f.symbol)) : l.slice(0, 1); return c.map((f) => ({ ...f, ...V.fund(S.range, S.acc, f), color: f.color, name: f.name })); };
  const fpct = (f) => (own() ? f.owner && f.owner.period : f.pct);

  /* ---- drawing ---- */
  let ids = 0;
  function chart(box, series, o = {}) {
    const w = box.clientWidth, h = box.clientHeight; if (!w || !h || !series.length || series[0].pts.length < 2) return; box.querySelectorAll('svg,.pb-tip').forEach((x) => x.remove());
    const L = o.bare ? 0 : 50, B = o.bare ? 6 : 24, svg = d3.select(box).append('svg').attr('width', w).attr('height', h).attr('aria-hidden', 'true'), all = series.flatMap((s) => s.pts), X = d3.scaleUtc(d3.extent(all, (p) => utc(p[0])), [L + 2, w - (o.end || 10)]), e = d3.extent(all, (p) => p[1]), pad = (e[1] - e[0]) * 0.09 || Math.abs(e[1]) * 0.05 || 0.01, Y = d3.scaleLinear([(o.zero ? Math.min(0, e[0]) : e[0]) - pad, (o.zero ? Math.max(0, e[1]) : e[1]) + pad], [h - B, 10]);
    if (!o.bare) { const g = svg.append('g'), K = Y.ticks(h > 280 ? 6 : 4); g.selectAll('line').data(K).join('line').attr('x1', L).attr('x2', w).attr('y1', Y).attr('y2', Y).attr('stroke', (v) => (v === 0 && o.zero ? '#4A4C52' : '#26272B')); g.selectAll('text').data(K).join('text').attr('class', o.money ? 'mn-amt' : null).attr('x', L - 8).attr('y', (v) => Y(v) + 4).attr('text-anchor', 'end').attr('font-size', 11.5).attr('fill', '#8C8F94').text(o.fmt);
      const span = gap(all[0][0], all[all.length - 1][0]), ticks = X.ticks(Math.max(2, Math.min(7, Math.floor(w / 110)))); svg.append('g').selectAll('text').data(ticks.filter((d) => X(d) > L + 14 && X(d) < w - 20)).join('text').attr('x', X).attr('y', h - 4).attr('text-anchor', 'middle').attr('font-size', 11.5).attr('fill', '#8C8F94').text((d) => { const x = d.toISOString().slice(0, 10); return span < 120 ? T.short(x) : mon(x); }); }
    const at = (p) => X(utc(p[0])), line = (s) => d3.line().x(at).y((p) => Y(p[1])).curve(s.step ? d3.curveStepAfter : d3.curveLinear)(s.pts);
    for (const s of series) if (s.fill) { const id = 'pbg' + ++ids, G = svg.append('defs').append('linearGradient').attr('id', id).attr('x2', 0).attr('y2', 1); G.append('stop').attr('stop-color', s.color).attr('stop-opacity', 0.26); G.append('stop').attr('offset', 1).attr('stop-color', s.color).attr('stop-opacity', 0); svg.append('path').attr('fill', `url(#${id})`).attr('d', d3.area().x(at).y0(h - B).y1((p) => Y(p[1]))(s.pts)); }
    for (const s of [...series].reverse()) { svg.append('path').attr('d', line(s)).attr('fill', 'none').attr('stroke', s.color).attr('stroke-width', s.w || 2).attr('stroke-dasharray', s.dash || null).attr('stroke-linejoin', 'round'); const p = s.pts[s.pts.length - 1]; if (!s.step) svg.append('circle').attr('cx', at(p)).attr('cy', Y(p[1])).attr('r', 4).attr('fill', s.color).attr('stroke', '#17181B').attr('stroke-width', 2); }
    const dense = (o.marks || []).length > 12; for (const [d, c] of o.marks || []) { const p = series[0].pts.findLast((q) => q[0] <= d); if (p) svg.append('circle').attr('cx', X(utc(d))).attr('cy', Y(p[1])).attr('r', dense ? 3 : 5).attr('fill', c).attr('stroke', '#17181B').attr('stroke-width', dense ? 1 : 2); }
    if (!o.tip) return; const lay = el('div', 'pb-tip'); lay.hidden = true; box.append(lay); const mk = svg.append('line').attr('stroke', '#5E6168').attr('stroke-dasharray', '3 3').attr('y1', 6).attr('y2', h - B).attr('opacity', 0);
    const show = (x) => { const d = X.invert(x).toISOString().slice(0, 10), p = series[0].pts.findLast((q) => q[0] <= d) || series[0].pts[0], px = at(p); mk.attr('x1', px).attr('x2', px).attr('opacity', 1); lay.hidden = false; lay.replaceChildren(el('small', '', day(p[0])), ...o.tip(p[0])); const r = px + 12 + lay.offsetWidth > w - 4 ? px - 12 - lay.offsetWidth : px + 12; lay.style.left = Math.max(4, r) + 'px'; }, off = () => { lay.hidden = true; mk.attr('opacity', 0); };
    box.onpointerdown = box.onpointermove = (ev) => show(ev.clientX - box.getBoundingClientRect().left); box.onpointerleave = box.onpointercancel = off; box.onpointerup = (ev) => { if (ev.pointerType === 'touch') off(); };
  }
  const on = (l, d) => (l.findLast((x) => x[0] <= d) || l[0])[1], tipRow = (c, n, v, k) => { const r = el('div', 'r'), i = el('i'); i.style.background = c; return add(r, i, el('span', '', n), el('b', 'n ' + (k || ''), v)); };
  const mine = (r) => (own() ? V.personal(S.range, S.acc) : r.line.filter((x) => x.r != null).map((x) => [x.date, x.r]));
  const at = (d) => new Date(d + 'T00:00:00Z'), whenOf = (x) => ({ t: at(x.date), v: x.value, daily: true, now: x.date === V.day });
  /* every year from its first day, out of the same return as everywhere else on the page */
  function years() { const l = result('all').line.filter((x) => x.r != null), of = {}; for (const x of l) (of[x.date.slice(0, 4)] ??= []).push(x);
    return Object.keys(of).sort().map((Y) => { const b = l.findLast((x) => x.date < Y + '-01-01') || of[Y][0], p = of[Y].map((x) => ({ x: (at(x.date) - Date.UTC(+Y, 0, 1)) / 864e5, v: (1 + x.r) / (1 + b.r) - 1, t: at(x.date) })); if (b.date < Y) p.unshift({ x: 0, v: 0, t: at(Y + '-01-01') }); return { Y: +Y, pts: p }; }).filter((y) => y.pts.length > 1); }
  const has = (r, tab = S.tab) => (tab === 'cmp' ? ok(r) : tab === 'years' ? years().length > 0 : r.gain != null && r.line.filter((x) => x.value != null).length > 1);
  function draw(box, tab = S.tab, bare) {
    const r = result(); if (!has(r, tab)) return;
    if (tab === 'years') { box.replaceChildren(); window.mnSeasons(box, years()); return; }
    if (tab !== 'cmp') { const l = r.line.filter((x) => x.value != null); if (bare) { chart(box, [{ pts: l.map((x) => [x.date, x.value]), color: r.gain >= 0 ? '#3DD68C' : '#FF6B6B', w: 2.4, fill: true }], { bare, end: 12, tip: (d) => [tipRow(OWN, $t('common.value'), m(on(l.map((x) => [x.date, x.value]), d)))] }); return; }
      box.replaceChildren(); window.mnValueChart(box, l.map(whenOf), r.flows.filter((f) => f.amount).map((f) => ({ t: at(f.date), a: f.amount })), /^(5d|1m)$/.test(S.range), { money: (v) => m(v), name: title(), put: tab === 'dep' ? l.map((x) => ({ t: at(x.date), v: r.start + x.put })) : null }); return; }
    const g = mine(r), F = chosen().filter((f) => fpct(f) != null).map((f) => ({ f, pts: own() ? window.ArnakReturns.personal({ from: r.from, start: r.start, flows: r.flows, line: f.line }) : f.path })), c = bare ? (pct(r) >= 0 ? '#3DD68C' : '#FF6B6B') : OWN;
    chart(box, [{ pts: g, color: c, w: 2.4 }, ...F.map((x) => ({ pts: x.pts, color: x.f.color, w: 1.9, dash: x.f.dividendsIn ? null : '5 4' }))], { bare, end: bare ? 12 : 10, zero: !bare, fmt: (v) => pc(v, Math.abs(Y(g)) < 0.04 ? 1 : 0), tip: (d) => [tipRow(c, F.length ? $t('returns.you') : own() ? $t('returns.mine') : $t('returns.return'), pc(on(g, d)), cl(on(g, d))), ...F.map((x) => tipRow(x.f.color, x.f.name, pc(on(x.pts, d))))] });
  }
  const Y = (g) => Math.max(...g.map((p) => Math.abs(p[1])));

  /* ---- pieces both screens use ---- */
  const seg = (items, cur, f, name, c = '') => { const s = el('div', 'mn-seg pb-seg ' + c); s.setAttribute('role', 'group'); s.setAttribute('aria-label', name); for (const [k, x] of items) { const b = btn(k === cur ? 'on' : '', x, () => { if (k !== cur) f(k); }); b.dataset.k = k; b.setAttribute('aria-pressed', String(k === cur)); s.append(b); } return s; };
  const measure = (again) => seg([['inv', $t('returns.investments')], ['own', $t('returns.personal')]], own() ? 'own' : 'inv', (k) => { C.set('inv.measure', k); paint(); if (again) again(); }, $t('returns.which'), 'pb-measure'), setup = () => { if (MQ.matches) window.M3KIT.close(); window.ArnakSettingsUI.prices(); window.ArnakSettingsUI.open('hist'); };
  function reason(r) { const w = r.why, x = names().get(r.what) || r.what; return w === 'short' || w === 'no_price' ? $t('returns.noPrices', { x: iso(x || '—') }) : w === 'cash_below_zero' ? $t('returns.noDeposits') : w === 'no_history' ? (r.what ? $t('returns.noMovesOf', { x }) : $t('returns.noMoves')) : w === 'too_short' || w === 'empty' ? $t('returns.tooNew') : $t('returns.check', { x: x || '' }); }
  const fill = (r) => (/^(short|no_price)$/.test(r.why) && window.ArnakHistory && window.ArnakImport.can() ? btn('mn-btn pri', $t('history.get'), setup) : null), nothing = (r) => add(el('div', 'pb-none'), el('b', '', $t('returns.none')), el('span', '', reason(r)), fill(r));
  const kv = (l) => l.filter(Boolean).map(([k, v, c, sub]) => add(el('div', 'pb-kv' + (c === 'b' ? ' tot' : '')), add(el('span', '', k), sub ? el('small', '', sub) : null), el('b', 'n ' + (c === 'b' ? '' : c || ''), v)));
  const bridge = (r) => [[$t('returns.valueOn', { date: day(r.from) }), m(r.start)], [$t('performance.depositsAndWithdrawals'), sm(r.put)], [$t('returns.byPrices'), sm(r.gainPrice), cl(r.gainPrice)], r.gainFx != null && !zero(r.gainFx, 0) ? [$t('returns.byRates'), sm(r.gainFx), cl(r.gainFx)] : null, [r.to < V.day ? $t('returns.valueOn', { date: day(r.to) }) : $t('performance.valueToday'), m(r.end), 'b']];
  const pickFund = (s) => { const c = chosen().map((f) => f.symbol), n = c.includes(s) ? c.filter((x) => x !== s) : [...c, s].slice(-3); if (n.length) { C.set('inv.funds', n); paint(); } };
  /* the owner beside each chosen fund. Without its dividends a fund looks worse than it was: no difference in money then */
  function against(r, again) {
    const F = chosen(), c = el('div', 'pb-cmp'), ch = el('div', 'pb-chips'), pick = (s) => { pickFund(s); if (again) again(); }; for (const f of fundList()) { const x = F.some((q) => q.symbol === f.symbol), b = btn('pb-chip' + (x ? ' on' : ''), null, () => pick(f.symbol)), i = el('i'); i.style.background = x ? f.color : 'transparent'; i.style.borderColor = f.color; b.setAttribute('aria-pressed', String(x)); b.dataset.k = f.symbol; ch.append(add(b, i, f.name)); }
    ch.append(btn('pb-chip pb-plus', $t('returns.moreFunds'), () => { if (MQ.matches) window.M3KIT.close(); window.ArnakSettingsUI.open('funds'); })); c.append(ch); const t = el('div', 'pb-vs'); t.append(add(el('div', 'h'), el('span', '', ''), el('span', '', own() ? $t('returns.personal') : $t('returns.return')), el('span', '', $t('returns.sameMoney')), el('span', '', $t('returns.difference'))));
    const row = (color, n, sub, p, end, d) => { const i = el('i'); i.style.background = color; const e = el('div', 'r'); return add(e, add(el('span', 'who'), i, add(el('span'), n, sub ? (sub.nodeType ? sub : el('small', '', sub)) : null)), el('b', 'n ' + cl(p), pc(p)), el('span', 'n', end), el('b', 'n ' + cl(d), d == null ? '' : sm(d))); };
    t.append(row(OWN, $t('returns.yours'), part() ? warn(covers()) : '', pct(r), m(r.end), null));
    for (const f of F) { const no = fpct(f) == null; t.append(row(f.color, f.name, no ? warn(f.why === 'jump' ? $t('returns.fundJump') : $t('returns.fundPrices')) : f.dividendsIn ? (f.dividends === 'paid' ? $t('returns.withDividends') : $t('returns.dividendsInside')) : warn($t('returns.noDividends')), no ? null : fpct(f), no || !f.dividendsIn ? '—' : m(f.end), no || !f.dividendsIn ? null : f.diff)); }
    return add(c, t);
  }
  /* the figures behind the first screen */
  function details(host, wide) {
    host.replaceChildren(); host.append(wide ? add(el('div', 'pb-dhd'), add(el('div'), el('h3', 'pb-h3', title()), el('p', 'pb-sub', ago())), measure(() => details(host, wide))) : add(el('div'), el('div', 'pb-sub', ago()), add(el('div', 'pb-mrow'), measure(() => details(host, wide)))));
    const r = result(), A = books(), sum = (f) => (A.some((a) => f(a) == null) ? null : A.reduce((s, a) => s + f(a), 0)), un = sum((a) => a.gain), re = sum((a) => (a.detail === 'positions' ? null : a.realized ?? 0)), sec = (h, ...k) => (wide ? add(el('section'), el('h4', 'pb-h', h), ...k) : add(el('section', 'm3-sec'), add(el('div', 'm3-sh'), el('h2', '', h)), add(el('div', 'm3-grp pb-pad'), ...k)));
    const met = (k, v, sub, c, text) => { const b = el('div', 'px-met'), h = btn('px-met-b'); h.setAttribute('aria-expanded', 'false'); add(h, el('span', 'px-met-n', k), add(el('span', 'px-met-v'), el('b', 'n ' + (c || ''), v), sub ? el('small', '', sub) : null), el('i', 'px-car')); h.onclick = () => h.setAttribute('aria-expanded', String(b.classList.toggle('open'))); return add(b, h, add(el('div', 'px-exp'), el('p', '', text))); };
    const y = (x) => (x == null ? '' : $t('returns.perYear', { x: pc(x) })), f = r.flows || [], way = (s) => (r.gain == null ? null : f.filter((x) => x.amount * s > 0).reduce((q, x) => q + x.amount, 0)), a = sec($t('returns.return'), met($t('returns.investments'), pc(r.pct), y(r.perYear), cl(r.pct), $t('returns.investmentsIs')), met($t('returns.personal'), pc(r.owner && r.owner.period), y(r.owner && r.owner.annual), cl(r.owner && r.owner.period), $t('returns.personalIs')), ...kv([[$t('returns.gain'), sm(r.gain), cl(r.gain)]]));
    const why = r.pct == null ? add(el('div', 'pb-why'), warn(reason(r)), wide ? null : fill(r)) : null, e = sec($t('returns.rateEffect'), ...kv([[$t('returns.fromPrices'), pc(r.pctPrice), cl(r.pctPrice)], [$t('returns.fromRates'), pc(r.pctFx), cl(r.pctFx)]])), b = r.gain == null ? null : sec($t('returns.thenToNow'), ...kv(bridge(r))), c = A.length ? sec($t('returns.sinceBought'), ...kv([[$t('returns.unrealized'), sm(un), cl(un)], [$t('returns.realized'), sm(re), cl(re)]])) : null, d = sec($t('returns.inAndOut'), ...kv([[$t('performance.deposits'), sm(way(1))], [$t('returns.withdrawals'), sm(way(-1))], [$t('common.dividends'), sm(r.dividends)], r.interest ? [$t('returns.interest'), sm(r.interest)] : null, [$t('returns.taxes'), sm(r.taxes)], [$t('returns.fees'), sm(r.fees)]]));
    const estimate = r.pct != null && r.exact === false ? add(el('div', 'pb-why'), warn($t('returns.estimate'))) : null; const left = part() ? add(el('div', 'pb-why'), cover()) : null; if (wide) host.append(add(el('div', 'hs-cols even'), add(el('div'), left, why, estimate, a, e), add(el('div'), b, c, d))); else add(host, left, why, estimate, ok(r) ? versus() : null, a, b, c, d, e);
    if (A.length) { const mix = el('div'), fill = () => { const [x, leg] = mixBar('mn-split'); mix.replaceChildren(seg([['asset', $t('returns.byAsset')], ['type', $t('returns.byType')], ['cur', $t('returns.byCurrency')]], S.mix, (k) => { S.mix = k; fill(); }, $t('returns.holdings')), x, leg); }; mix.className = 'pb-mix'; fill(); host.append(sec($t('returns.holdings'), mix)); }
  }
  /* the phone: a line for each chosen fund in the details, and the comparison itself behind it */
  function versus() {
    const K = window.M3KIT, sheet = () => { K.close(); setTimeout(() => K.openSheet($t('returns.comparison'), (b) => { const fill = () => { const c = el('div', 'px-mcv pb-ch'); b.querySelectorAll('.pb-cbox').forEach((x) => x.remove()); b.append(add(el('div', 'pb-cbox'), add(el('div', 'pb-mrow'), measure(fill)), against(result(), fill), c)); requestAnimationFrame(() => draw(c, 'cmp')); }; fill(); }), 380); };
    return add(el('div', 'm3-grp pb-mt'), ...chosen().map((x) => { const p = fpct(x), e = btn('m3-row m3-tap pb-opt', null, sheet), i = el('i', 'pb-fd'); i.style.background = x.color; return add(e, i, add(el('span', 'tx'), el('span', 'nm', $t('returns.vs', { x: x.name })), el('span', 'sb', p == null ? $t('returns.fundPrices') : x.dividendsIn ? $t('returns.sameDeposits') : $t('returns.noDividends'))), add(el('span', 'vl'), el('b', 'n', p == null || !x.dividendsIn ? '—' : sm(x.diff)), el('small', 'n', p == null ? '' : pc(p)))); }));
  }
  /* the page of a security that was sold completely */
  function past(host, x, wide) {
    const c = x.currency, P = V.onOneScale(x.symbol).filter((p) => p[0] >= x.first && p[0] <= x.last), box = el('div', 'pb-sc'), ac = acts(x.symbol), sec = secOf(wide);
    const head = wide ? add(el('div'), add(el('div', 'hs-head'), logo(x), add(el('div'), el('h3', '', x.symbol), el('p', '', [x.name !== x.symbol ? x.name : '', x.type ? kind(x.type) : ''].filter(Boolean).join(' · ')))), el('div', 'rh-v n pb-mt ' + cl(x.net), sm(x.net)), add(el('div', 'pb-dl'), x.pct == null ? null : el('span', 'n ' + cl(x.pct), pc(x.pct)), el('span', 'mut', $t('holding.finalProfit')))) : add(el('div', 'm3-hero m3-shhero'), logo(x), el('div', 'm3-lbl', x.name), el('div', 'm3-big n', sm(x.net)), add(el('div', 'pb-dl'), x.pct == null ? null : el('span', 'n ' + cl(x.pct), pc(x.pct)), el('span', 'mut', $t('holding.finalProfit'))));
    const g = sec($t('holding.positionClosed'), ...kv([[$t('returns.realized'), x.odd ? '—' : sm(x.real), x.odd ? '' : cl(x.real)], [$t('returns.received'), sm(x.div)], x.tax == null || x.tax ? [$t('returns.taxes'), sm(x.tax)] : null, x.fee == null || x.fee ? [$t('returns.fees'), sm(x.fee)] : null, [$t('holding.finalProfit'), sm(x.net), 'b']]));
    const q = sec($t('returns.holding'), ...kv([[$t('holding.averageBuy'), x.units && x.own != null ? m(x.own / x.units, c, 2) : '—'], [$t('holding.averageSell'), x.units && x.got != null ? m(x.got / x.units, c, 2) : '—'], [$t('common.cost'), m(x.cost)], [$t('holding.closed'), fsi(day(x.last)), '', $t('holding.opened', { date: day(x.first) })]])), l = moves(sec, ac), pr = P.length > 1 ? sec($t('returns.price'), box) : null;
    if (wide) host.append(add(el('div', 'hs-cols'), add(el('div'), head, pr, l), add(el('div', 'pb-top'), g, q))); else add(host, head, pr, g, q, l);
    if (pr) requestAnimationFrame(() => chart(box, [{ pts: P, color: '#5B8DEF', w: 2 }], { fmt: (z) => sg(c) + z, marks: dots(ac, x.first), tip: (d) => [tipRow('#5B8DEF', $t('returns.price'), m(on(P, d), c, 2))] }));
  }
  const secOf = (wide) => (h, ...k) => (wide ? add(el('section'), el('h4', 'pb-h', h), ...k) : add(el('section', 'm3-sec'), add(el('div', 'm3-sh'), el('h2', '', h)), add(el('div', 'm3-grp pb-pad'), ...k)));
  const moves = (sec, ac) => sec($t('returns.activity'), ...ac.slice(0, 6).map((y) => kv([[$t(WORD[y.type]), y.amount ? m(Math.abs(y.amount), y.currency, 2) : '—', '', day(y.date) + (y.quantity ? ' · ' + $t('returns.nUnits', { n: iso(num(y.quantity, y.quantity % 1 ? 2 : 0)) }) : '')]])[0]));
  const dots = (ac, from) => ac.filter((y) => /^(buy|sell)$/.test(y.type) && y.date >= from).map((y) => [y.date, y.type === 'buy' ? '#3DD68C' : '#FF6B6B']);
  function security(host, sym, wide) {
    const A = assets(), x = A.l.find((q) => q.symbol === sym); if (!x) { const z = sold().find((q) => q.symbol === sym); if (z) past(host, z, wide); return; } const c = x.currency, away = c !== base, P = V.onOneScale(sym), from = [V.STARTS['1y'], x.first || ''].sort().pop(), s = P.filter((p) => p[0] >= from), box = el('div', 'pb-sc'), known = !x.miss && !x.free, rate = known && x.cost ? ' (' + pc(x.gain / x.cost) + ')' : '';
    const sec = secOf(wide), v = x.miss ? null : x.value, gain = known ? sm(x.gain) + rate + (x.part ? ' · ' + $t('common.partial') : '') : '—';
    const head = wide ? add(el('div'), add(el('div', 'hs-head'), logo(x), add(el('div'), el('h3', '', sym), el('p', '', x.name + ' · ' + kind(x.type)))), el('div', 'rh-v n pb-mt', m(v)), add(el('div', 'pb-dl'), el('span', 'n ' + cl(known ? x.gain : null), gain), el('span', 'mut', $t('returns.sinceYouBought')))) : add(el('div', 'm3-hero m3-shhero'), logo(x), el('div', 'm3-lbl', x.name), el('div', 'm3-big n', m(v)), add(el('div', 'pb-dl'), el('span', 'n ' + cl(known ? x.gain : null), gain), el('span', 'mut', $t('returns.sinceYouBought'))));
    const pr = sec($t('returns.price') + ' · ' + m(x.price, c, 2), s.length > 1 ? box : add(el('div', 'pb-why'), warn($t('returns.noHistory')))), g = sec($t('returns.yourGain'), ...kv([[$t('returns.fromPrice'), known ? sm(x.px) + (x.part ? ' · ' + $t('common.partial') : '') : '—', known ? cl(x.px) : ''], away ? [$t('returns.fromRate'), known ? sm(x.fx) : '—', known ? cl(x.fx) : ''] : null, [$t('returns.received'), sm(x.div)], x.tax ? [$t('returns.taxes'), sm(x.tax)] : null, x.real == null || x.real ? [$t('returns.realized'), sm(x.real), cl(x.real)] : null]));
    const q = sec($t('returns.holding'), ...kv([[$t('returns.units'), iso(num(x.q, x.q % 1 ? 4 : 0).replace(/(\.\d*?)0+$/, '$1'))], [$t('returns.average'), x.free ? '—' : m(x.own / x.known, c, 2)], [$t('common.cost'), x.free ? '—' : m(x.cost) + (x.part ? ' · ' + $t('common.partial') : ''), x.part ? 'dn' : ''], [$t('returns.shareOf'), x.miss || !A.sum ? '—' : share(x.value / A.sum)], [$t('returns.priceDate'), x.at ? fsi(day(x.at)) : '—', x.old ? 'dn' : '']])), ac = acts(sym), l = moves(sec, ac);
    if (wide) host.append(add(el('div', 'hs-cols'), add(el('div'), head, pr, l), add(el('div', 'pb-top'), g, q))); else host.append(head, pr, g, q, l);
    requestAnimationFrame(() => chart(box, [{ pts: s, color: '#5B8DEF', w: 2 }], { fmt: (z) => sg(c) + z, marks: dots(ac, from), tip: (d) => [tipRow('#5B8DEF', $t('returns.price'), m(on(s, d), c, 2))] }));
  }
  function mixBar(c) {
    const A = assets(), b = el('div', c), o = {}, put = (k, v) => { if (v > 0) o[k] = (o[k] || 0) + v; }; let P; b.setAttribute('role', 'img');
    if (S.mix === 'asset') { const big = A.top.filter((x) => x.color !== GREY), rest = A.top.filter((x) => x.color === GREY).reduce((s, x) => s + x.value, A.only.reduce((s, a) => s + (a.value || 0), 0)); P = [...big.map((x) => [x.symbol, x.value, x.color, x]), rest > 0 ? [$t('returns.other'), rest, '#7A7D85'] : null, A.cash > 0 ? [$t('returns.cash'), A.cash, GREY] : null].filter(Boolean); }
    else { for (const a of A.only) put(S.mix === 'cur' ? curName(a.currency) : typeOf(a), a.value || 0); for (const x of A.top) put(S.mix === 'cur' ? curName(x.currency) : kind(x.type), x.value); if (S.mix === 'cur') { for (const a of books()) for (const z of a.cash) put(curName(z.currency), z.base || 0); } else put($t('returns.cash'), A.cash); P = Object.entries(o).sort((x, y) => y[1] - x[1]).map(([n, v], i) => [n, v, COL[i] || GREY]); }
    for (const [n, v, k] of P) { const i = el('i'); i.style.cssText = `flex:${v} 1 0;background:${k}`; b.append(i); } b.setAttribute('aria-label', P.map(([n, v]) => n + ' ' + Math.round(v / (A.sum || 1) * 100) + '%').join(', ')); const leg = add(el('div', 'pb-leg'), ...P.map(([n, v, k]) => { const i = el('i'); i.style.background = k; return add(el('span'), i, n + ' ', el('b', '', share(v / (A.sum || 1)))); })); return [b, leg, P];
  }
  const typeOf = (a) => M.typeName(a.a ? a.a.type : ((get('holdings') || []).find((h) => 'tab:' + h.key === a.id) || {}).type) || $t('returns.other');
  /* a part of the bar under the mouse: its name, share, value and profit */
  function barTip(card, bar, P, sum) {
    const tip = el('div', 'pf-tip'); tip.hidden = true; card.append(tip); bar.onpointerleave = () => { tip.hidden = true; };
    bar.onpointermove = (e) => { const p = P[[...bar.children].indexOf(e.target)]; if (!p) { tip.hidden = true; return; } const [n, v, , x] = p, good = x && !x.miss && !x.free; tip.replaceChildren(el('b', '', n), el('span', 'n', $t('investments.pctOfPortfolio', { num: num(v / sum * 100, 1) })), el('span', 'n', m(v))); if (good) tip.append(el('span', 'n ' + cl(x.gain), sm(x.gain) + (x.cost ? ' · ' + pc(x.gain / x.cost) : '') + (x.part ? ' · ' + $t('common.partial') : ''))); tip.hidden = false;
      const a = card.getBoundingClientRect(), b = bar.getBoundingClientRect(); tip.style.left = Math.max(12, Math.min(a.width - tip.offsetWidth - 12, e.clientX - a.left - tip.offsetWidth / 2)) + 'px'; tip.style.top = (b.bottom - a.top + 8) + 'px'; };
  }

  /* ---- computer ---- */
  let win = null; const shutWin = () => { if (win) { win.remove(); win = null; document.removeEventListener('keydown', esc); } }, esc = (e) => { if (e.key === 'Escape') shutWin(); };
  function openWin(name, build) { shutWin(); const back = document.activeElement, s = el('div', 'mn-sheet pb-win'), p = el('div', 'mn-sheet-panel'), b = el('div', 'mn-sheet-scroll'), x = btn('mn-sheet-x', '✕', () => { shutWin(); if (back && back.isConnected) back.focus(); }), g = el('div', 'mn-sheet-bg'); s.setAttribute('role', 'dialog'); s.setAttribute('aria-modal', 'true'); s.setAttribute('aria-label', name); x.setAttribute('aria-label', $t('common.close')); g.onclick = shutWin; add(p, x, b); add(s, g, p); document.querySelector('.mn').append(s); win = s; build(b); document.addEventListener('keydown', esc); x.focus({ preventScroll: true }); }
  function menu(anchor, parts) {
    const open = anchor.querySelector('.pb-menu'); document.querySelectorAll('.pb-menu').forEach((x) => x.remove()); if (open) return; const o = el('div', 'pb-menu wl-menu'), end = () => { o.remove(); document.removeEventListener('pointerdown', out, true); document.removeEventListener('keydown', key); }, out = (e) => { if (!anchor.contains(e.target)) end(); }, key = (e) => { if (e.key === 'Escape') { end(); anchor.querySelector('button').focus(); } };
    for (const [items, cur, f, head] of parts) { if (head) o.append(el('div', 'pb-mh', head)); for (const [k, a, b] of items) { const e = add(btn(k === cur ? 'on' : '', null, () => { end(); f(k); }), el('span', '', a), el('small', 'n', b || '')); e.dataset.v = k; o.append(e); } } anchor.append(o); document.addEventListener('pointerdown', out, true); document.addEventListener('keydown', key); (o.querySelector('.on') || o.firstChild).focus({ preventScroll: true });
  }
  const title = () => (S.acc ? names().get(S.acc) : $t('returns.all')), curItems = () => [...new Set([T.currency, ...V.listed.map((a) => a.currency), 'USD', 'EUR', 'GBP'])].filter((c) => c === base || V.rate(c) != null).map((c) => [c, curName(c), c]), accItems = () => { const l = list().filter((a) => a.value != null); const some = (v, open) => m(v) + (open && v != null ? ' · ' + $t('common.partial') : ''); return [['', $t('returns.all'), some(l.length ? l.reduce((s, a) => s + a.value, 0) : null, list().some((a) => a.value == null || a.miss.length))], ...list().map((a) => [a.id, a.name, some(a.value, a.miss.length)])]; };
  const setAcc = (k) => { S.acc = k; paint(); }, setBase = (k) => { C.set('inv.base', k === T.currency ? '' : k); paint(); }, openDetails = () => (MQ.matches ? window.M3KIT.openSheet(title(), (b) => { const h = el('div'); b.append(h); details(h, false); }) : openWin($t('common.details'), (b) => { const h = el('div', 'hs'); b.append(h); details(h, true); })), openSec = (s) => (MQ.matches ? window.M3KIT.openSheet('', (b) => security(b, s, false)) : openWin(s, (b) => { const h = el('div', 'hs'); b.append(h); security(h, s, true); }));
  /* why there is no value: the price is missing, or it is there and only the exchange rate isn't */
  /* what is left out has its price, and only the exchange rate is missing */
  const unrated = () => { const l = shown().filter((o) => o.value == null || o.miss.length).map((o) => o.a || o), gap = (a) => (a.holdings || []).filter((h) => h.valueBase == null); return l.length > 0 && l.every((a) => gap(a).every((h) => h.value != null) && (gap(a).length || a.own != null || (a.cash || []).some((c) => c.base == null))); };
  const lack = (x) => $t(x.norate ? 'history.noRate' : 'returns.noPrice'), short = (o) => { const a = o.a || o; return lack({ norate: a.own != null || (a.holdings || []).some((h) => h.value != null && h.valueBase == null) || (a.cash || []).some((c) => c.base == null) }); };
  const state = (a) => { const r = result(S.range, a.id); return a.value == null ? warn(short(a)) : a.miss.length || a.doubt.length ? warn($t('common.partial')) : ok(r) ? el('span', 'n ' + cl(pct(r)), pc(pct(r))) : warn($t('returns.noReturn')); };
  /* a split between the two closes: the price before it is either rewritten already or not, and the one that hardly moves tells which. When neither fits, the day's change isn't known */
  const sinceSplit = (sym, a, b) => { const l = V.moves.filter((x) => x.symbol === sym && x.quantity), cut = l.find((x) => x.type === 'split' && x.date > a[0] && x.date <= b[0]), r = b[1] / a[1]; if (!cut) return r - 1; const n = l.filter((x) => x.account === cut.account && x.date < cut.date).reduce((t, x) => t + x.quantity, 0), k = n > 1e-6 ? (n + cut.quantity) / n : 0; if (!(k > 0)) return null; const [near, far] = [r, r * k].sort((p, q) => Math.abs(Math.log(p)) - Math.abs(Math.log(q))); return Math.abs(Math.log(near)) > Math.abs(Math.log(k)) / 3 ? null : near - 1; };
  /* what the total is without: no price, or something in the data that doesn't add up */
  const gaps = () => { const say = (k, l) => { const u = [...new Set(l)]; return u.length ? warn($t(k, { x: iso(u.slice(0, 2).join(', ')) + (u.length > 2 ? ' +' + (u.length - 2) : '') })) : null; }, l = shown(); return [say(unrated() ? 'returns.withoutRate' : 'returns.without', l.flatMap((a) => (a.value == null ? [a.name] : a.miss))), say('returns.check', l.flatMap((a) => (a.value == null ? [] : a.doubt)))].filter(Boolean); };
  /* the last close against the one before it; only when that close is of today. An older price says from when */
  const dayOf = (x) => { const p = V.prices[x.symbol] || [], a = p[p.length - 2], b = p[p.length - 1]; return !x.miss && x.at === V.day && b && b[0] === V.day && a && a[1] > 0 && gap(a[0], b[0]) <= 5 ? sinceSplit(x.symbol, a, b) : null; }, from = (d) => $t('investments.from', { x: T.short(d, d.slice(0, 4) !== V.day.slice(0, 4)) }), arrow = (v) => (zero(v * 100, 1) ? '' : v > 0 ? '▲ ' : '▼ ') + iso(num(v * 100, 1) + '%');
  const open_ = (sym) => { const G = window.mnInvGrid; if (!G || !G.editing()) openSec(sym); }, press = (e, sym) => { e.classList.add('mn-click'); e.tabIndex = 0; e.dataset.k = sym; e.setAttribute('role', 'button'); e.setAttribute('aria-label', $t('common.detailsFor', { name: sym })); e.onclick = () => open_(sym); e.onkeydown = (ev) => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); open_(sym); } }; return e; };
  /* the same cards as on the page without the book, under the same names: the biggest holdings, cash last. Always of all accounts, so that choosing an account moves no card */
  const tileList = (A = assets(true)) => { const seen = {}, l = A.l.map((x) => { const k = window.ArnakHoldings.keyOf(x.symbol), n = (seen[k] = (seen[k] || 0) + 1); return { key: n > 1 ? k + '-' + n : k, value: x.miss ? null : x.value, x }; }); if (!zero(A.cash, 2)) l.push({ key: 'cash', value: A.cash, cash: true }); return window.ArnakHoldings.cards(l); };
  function tiles(A) {
    const out = []; for (const t of tileList(A)) { if (t.cash) { out.push([t.key, add(el('section', 'mn-card'), add(el('div', 'mn-th'), round(sg(base).trim().slice(0, 2)), add(el('div'), el('div', 'mn-t1', $t('returns.cash')), el('div', 'mn-t2', $t('holdings.portfolioCash')))), add(el('div', 'mn-pxr'), el('span', 'mn-px n', m(A.cash))))]); continue; } const x = t.x, d = dayOf(x), c = el('section', 'mn-card'), vs = d != null ? [el('span', 'n ' + cl(d), arrow(d)), el('small', '', $t('investments.today'))] : [el('small', '', x.at ? from(x.at) : '')];
      out.push([t.key, press(add(c, add(el('div', 'mn-th'), logo(x), add(el('div'), el('div', 'mn-t1', x.symbol), Object.assign(el('div', 'mn-t2', x.name !== x.symbol ? x.name : kind(x.type)), { dir: 'auto' }))), x.miss ? add(el('div', 'mn-pxr'), warn(lack(x))) : add(el('div', 'mn-pxr'), el('span', 'mn-px n', m(x.price, x.currency, 2)), ...vs)), x.symbol)]); } return out;
  }
  /* what came in from outside this month, in the accounts shown. A day without an exchange rate leaves the total open, never lower */
  function monthly() {
    const now = V.day.slice(0, 7), a = V.moves.filter((x) => /^(deposit|contribution|employer_match)$/.test(x.type) && x.amount > 0 && x.date.slice(0, 7) === now && (!S.acc || x.account === S.acc)).map((x) => { const k = V.rateOn(x.currency, x.date); return { date: x.date, v: k == null ? null : x.amount * k }; }), open = a.some((x) => x.v == null), known = books().some((b) => /^(movements|ledger)$/.test(b.detail));
    const all = btn('mn-btn pri', $t('investments.fullDetails'), () => { const t = host.querySelector('.pb-as'); if (t) t.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth', block: 'start' }); }), again = btn('mn-btn', $t('investments.refresh'), () => document.getElementById('refresh-prices').click());
    return add(el('section', 'mn-card pb-month'), add(el('div', 'mn-wrow'), add(el('div', 'pb-l'), el('div', 'mn-ct pb-fg', $t('summary.investedIn', { month: $d({ month: 'long', year: 'numeric', timeZone: 'UTC' }).format(utc(V.day)) })), add(el('div', 'mn-v'), el('span', 'n', !known || open ? '—' : m(a.reduce((s, x) => s + x.v, 0), '', 2))), el('p', 'mn-chk', !known ? '—' : a.length ? a.length + (a.length === 1 ? $t('summary.investmentThisMonth') : $t('summary.investmentsThisMonth')) + ' · ' + a.slice(0, 3).map((x) => M.dayShort(x.date) + ' ' + m(x.v)).join(' · ') + (a.length > 3 ? ' …' : '') : $t('summary.nothingInvestedThisMonthYet'))), add(el('div', 'mn-wbtn'), all, again)));
  }
  const PILL = { sell: 'sell', withdrawal: 'sell', fee: 'sell', tax: 'sell', transfer_out: 'sell' };
  function recent() {
    const s = add(el('section', 'mn-card pb-trades'), el('div', 'mn-ct pb-fg', $t('investments.recentPortfolioActivity')), add(el('div', 'mn-trh'), el('span', '', $t('investments.asset')), el('span', '', $t('investments.amountAction')))), l = acts().slice(0, 5), A = [...assets().l, ...sold()]; if (!l.length) s.append(el('div', 'mn-empty', $t('investments.noActivity')));
    for (const x of l) { const h = A.find((q) => q.symbol === x.symbol), e = add(el('div', 'mn-tr'), x.symbol ? logo({ symbol: x.symbol, name: x.symbol }) : round(sg(x.currency).trim().slice(0, 2)), add(el('div', 'w', x.symbol || (names().get(x.account) || $t('returns.cash'))), el('small', '', [M.dayShort(x.date), x.quantity ? $t('investments.units', { x: num(x.quantity, x.quantity % 1 ? 2 : 0) }) : '', x.price && x.type !== 'reinvest' ? m(x.price, x.currency, 2) : ''].filter(Boolean).join(' · '))), add(el('div', 'r'), el('span', 'n', x.amount ? m(Math.abs(x.amount), x.currency) : '—'), el('span', 'mn-pill ' + (PILL[x.type] || 'buy'), $t(WORD[x.type])))); s.append(h ? press(e, x.symbol) : e); }
    return s;
  }
  function table(A) {
    const tb = el('table', 'mn-t pb-t'), H = ['investments.asset', 'common.type', 'common.lastPrice', 'investments.dayChange', 'common.value', 'common.cost', 'investments.profitLoss', 'investments.weight'], wt = (v) => n(v == null || !A.sum ? '—' : v > 0 && v / A.sum < 0.001 ? $t('common.under01Pct') : share(v / A.sum)), b = el('tbody'), n = (v, c, sub) => add(el('td'), v.nodeType ? v : el('span', 'n ' + (c || ''), v), sub || null); tb.append(add(el('thead'), add(el('tr'), ...H.map((h) => el('th', '', $t(h))))));
    for (const x of A.l) { const known = !x.miss && !x.free, d = dayOf(x), sub = [x.name !== x.symbol ? x.name : '', x.n > 1 ? $t('returns.nAccounts', { n: x.n }) : ''].filter(Boolean).join(' · ');
      b.append(press(add(el('tr'), add(el('td'), add(el('span', 'mn-act'), logo(x), add(el('span', '', x.symbol), el('small', '', sub)))), el('td', '', kind(x.type)), x.miss ? n(warn(lack(x))) : n(m(x.price, x.currency, 2)), x.old && !x.miss ? n(warn(from(x.at))) : n(d != null ? arrow(d) : x.at && !x.miss ? from(x.at) : '—', cl(d)), n(x.miss ? '—' : m(x.value)), n(x.free ? '—' : x.part ? warn(m(x.cost)) : m(x.cost)), known ? n(x.part ? warn(sm(x.gain) + (x.cost ? ' · ' + pc(x.gain / x.cost) : '')) : sm(x.gain) + (x.cost ? ' · ' + pc(x.gain / x.cost) : ''), cl(x.gain)) : n('—'), wt(x.miss ? null : x.value)), x.symbol)); }
    if (!zero(A.cash, 2)) b.append(add(el('tr'), add(el('td'), add(el('span', 'mn-act'), round(sg(base).trim().slice(0, 2)), el('span', '', $t('returns.cash')))), el('td', '', $t('returns.cash')), n('—'), n('—'), n(m(A.cash)), n('—'), n('—'), wt(A.cash)));
    for (const a of A.only) { const [who, what] = two(a.name); b.append(add(el('tr'), add(el('td'), add(el('span', 'mn-act'), M.brand(a.name), add(el('span', '', who), el('small', '', what)))), el('td', '', typeOf(a)), n('—'), n('—'), a.value == null ? n(warn(short(a))) : n(m(a.value)), n('—'), n('—'), wt(a.value))); }
    /* sold completely: folded under one row, with what they brought in the end */
    const Z = sold(); if (Z.length) {
      const known = Z.filter((x) => x.net != null), sum = known.reduce((s, x) => s + x.net, 0), f = btn('mn-clb', null, () => { S.closed = !S.closed; paint(); const t = host.querySelector('.pb-as .mn-tbox'), r = t && t.querySelector('.mn-clh'), h = t && t.querySelector('thead'); if (S.closed && r) t.scrollTop += r.getBoundingClientRect().top - h.getBoundingClientRect().bottom; /* a card of a fixed height: what was opened comes into sight */ }), td = el('td'); td.colSpan = H.length; f.dataset.k = 'closed'; f.setAttribute('aria-expanded', String(S.closed)); add(f, el('span', '', $t('investments.closedPositions', { n: Z.length })), el('span', 'n ' + (known.length ? cl(sum) : ''), known.length ? sm(sum) : '—'), known.length < Z.length ? el('span', '', '(' + $t('common.partial') + ')') : null); b.append(add(el('tr', 'mn-clh'), add(td, f)));
      if (S.closed) for (const x of Z) b.append(press(add(el('tr', 'mn-cl'), add(el('td'), add(el('span', 'mn-act'), logo(x), add(el('span', '', x.symbol), el('small', '', x.name !== x.symbol ? x.name : '')))), el('td', '', x.type ? kind(x.type) : '—'), n(x.units && x.got != null ? m(x.got / x.units, x.currency, 2) : '—'), n('—'), el('td', '', left(x) + T.short(x.last, true)), n(m(x.cost)), n(final(x), cl(x.net)), n('—')), x.symbol));
    }
    return add(tb, b);
  }
  /* My portfolio: the bar with each part's profit above it, the totals beside the title, and the table */
  function holdings() {
    const A = assets(), good = A.l.filter((x) => !x.miss && !x.free), cost = good.reduce((s, x) => s + x.cost, 0), gain = good.reduce((s, x) => s + x.gain, 0), most = good.length < A.l.length || good.some((x) => x.part) || shown().some((a) => a.instead), was = S.mix, [bar, , parts] = (S.mix = 'asset', mixBar('mn-split')), over = el('div', 'mn-spch'), P = parts.map(([, v, , x]) => [v, !x || x.free || x.part || !x.cost ? null : x.gain / x.cost]), card = el('section', 'mn-card pb-as'); S.mix = was; barTip(card, bar, parts, A.sum || 1);
    for (const [v, g] of P) { const c = el('span', 'n ' + cl(g), g != null && v / A.sum > 0.06 ? arrow(g) : ''); c.style.cssText = `flex:${v} 1 0;min-width:0`; over.append(c); }
    return add(card, add(el('div', 'pb-ahd'), el('div', 'mn-ct pb-fg', $t('common.myPortfolio')), add(el('div', 'pb-tot'), add(el('span'), $t('investments.portfolioTotal') + ' ', el('b', 'n', m(total()))), good.length ? add(el('span'), $t('investments.totalProfit') + (most ? ' (' + $t('common.partial') + ')' : '') + ' ', el('b', 'n ' + cl(gain), sm(gain) + (cost ? ' · ' + pc(gain / cost) : ''))) : null)), over, bar, add(el('div', 'mn-tbox'), table(A)));
  }
  function computer(host, alone) {
    const wl = alone ? null : document.getElementById('watchlist'), r = result(), good = ok(r), l = list(), own_ = alone ? [] : [...document.querySelectorAll('#stocks .my-card')], can = has(r), T_ = tiles(assets(true)), grid = host.classList.contains('inv-gs-wrap'), main = el('div', 'pb-main'); if (!grid) { host.replaceChildren(); if (wl) host.append(wl); host.append(main); if (T_.length) main.append(add(el('div', 'mn-tick'), ...T_.map((t) => t[1]))); }
    const P = el('section', 'mn-card pb-pf'), t = el('div', 'pb-ttl'), box = el('div', 'mn-pl pb-ch'), name = title() + (base !== T.currency ? ' · ' + base : ''); P.id = 'pb-chart'; t.append(btn('pb-name', name, () => menu(t, [...(l.length > 1 ? [[accItems(), S.acc, setAcc]] : []), [curItems(), base, setBase, $t('returns.showIn')]])));
    const chip = good ? el('span', 'mn-chip n ' + (zero(pct(r) * 100, 1) ? 'flat' : pct(r) > 0 ? 'good' : 'bad'), (r.gain == null ? '' : sm(r.gain) + ' ') + iso('(' + pc(pct(r)) + ')') + ' · ' + ago(r)) : null, notes = add(el('div', 'pb-notes'), ...gaps(), part() ? cover() : null, good && r.exact === false ? warn($t('returns.estimated')) : null, ...(!good && can && !/^(too_short|empty)$/.test(r.why) ? [warn(reason(r)), fill(r)] : []));
    P.append(add(el('div', 'pb-hd'), add(el('div', 'mn-hd pf-hd'), add(el('div', 'mn-v'), el('span', 'n', m(total(), '', 2)), chip), t), notes.children.length ? notes : null));
    P.append(add(el('div', 'pb-bar'), seg([['chart', $t('common.chart')], ['dep', $t('investments.withDeposits')], ['years', $t('investments.years')], ['cmp', $t('investments.compare')]], S.tab, (k) => { S.tab = k; paint(); }, $t('investments.view'), 'pf-mode'), btn('px-more', $t('common.details'), openDetails)));
    const vs = S.tab === 'cmp' && good ? against(r) : null; if (vs) P.append(vs.firstChild); P.append(box); if (!can) box.append(nothing(S.tab === 'years' ? result('all') : r));
    if (S.tab !== 'years') P.append(add(el('div', 'pf-ranges pb-rg'), ...KEYS.map((k) => { const x = result(k), p = pct(x), b = btn('pf-rg' + (k === S.range ? ' on' : ''), null, () => { S.range = k; paint(); }); b.dataset.k = k; b.setAttribute('aria-pressed', String(k === S.range)); if (part(k)) b.setAttribute('aria-label', $t('common.' + k) + ', ' + pc(p) + ', ' + covers(k)); return add(b, el('span', '', $t('common.' + k)), el('b', 'n ' + (p == null || zero(p * 100, 1) ? 'flat' : p > 0 ? 'good' : 'bad') + (part(k) ? ' pb-dot' : ''), pc(p))); }))); if (vs) P.append(vs);
    P.classList.add('wide'); const month = monthly(), last = recent(), all = books().length || assets().only.length ? holdings() : null;
    if (grid) window.mnInvGrid.show({ portfolio: P, worth: month, trades: last, assets: all }, T_); else { main.append(add(el('div', 'mn-row2 pb-row'), P, add(el('div', 'mn-sidecol'), month, last))); if (all) host.append(all); own_.forEach((c) => host.append(c)); }
    size = ''; sizes.disconnect(); sizes.observe(box); draw(box);
  }

  /* ---- phone. kit: the building blocks of ui/phone.js ---- */
  function phone(kit) {
    if (!refresh()) return null; const { row, grp, section, hap } = kit, f = document.createDocumentFragment(), r = result(), good = ok(r), l = list(), A = assets(), without = gaps(), K = window.M3KIT;
    const choose = (parts) => (b) => parts.forEach(([items, cur, set, head]) => { const g = add(el('div', 'm3-grp'), ...items.map(([k, a, v]) => { const e = btn('m3-row m3-tap pb-opt', null, () => { hap(); K.close(); set(k); }); e.dataset.v = k; e.setAttribute('aria-pressed', String(k === cur)); return add(e, add(el('span', 'tx'), el('span', 'nm', a)), el('span', 'vl n', v), el('span', 'pb-rad' + (k === cur ? ' on' : ''))); })); b.append(head ? section(head, null, g) : g); });
    const top = add(el('div', 'pb-ptop'), btn('pb-pick', title() + (base !== T.currency ? ' · ' + base : ''), () => K.openSheet($t('returns.accounts'), choose([...(l.length > 1 ? [[accItems(), S.acc, setAcc]] : []), [curItems(), base, setBase, $t('returns.showIn')]]))), window.ArnakSettingsUI ? window.ArnakSettingsUI.eye('m3-eye') : null), dl = el('div', 'm3-delta pb-delta');
    if (good) { add(dl, el('span', pct(r) >= 0 ? 'p' : 'm', (pct(r) >= 0 ? '▲ ' : '▼ ') + (r.gain == null ? '' : sm(r.gain) + ' ') + iso('(' + pc(pct(r)) + ')')), el('span', 't', ago(r))); } else dl.append(warn($t('returns.none'))); dl.setAttribute('role', 'button'); dl.tabIndex = 0; dl.setAttribute('aria-label', $t('common.details')); dl.onclick = () => { hap(); openDetails(); }; dl.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openDetails(); } };
    f.append(add(el('div', 'm3-hero'), top, el('div', 'm3-big n', m(total())), dl, without.length || part() ? add(el('div', 'pb-notes'), ...without, part() ? cover() : null) : null));
    if (has(r, 'chart')) { const c = el('div', 'm3-chart pb-ch'); f.append(c); requestAnimationFrame(() => draw(c, 'chart', true)); } else f.append(nothing(r));
    f.append(add(el('div', 'm3-pills'), ...KEYS.map((k) => { const b = btn(k === S.range ? 'on' : '', $t('common.' + k), () => { hap(); S.range = k; paint(); }); b.dataset.k = k; b.setAttribute('aria-pressed', String(k === S.range)); return b; })));
    const line = (o, w) => { const e = row(o); if (w) { const s = e.querySelector('.vl small'); if (s) s.replaceWith(w); else e.querySelector('.vl').append(w); } return e; };
    if (A.l.length || !zero(A.cash, 2)) { const make = () => { const rows = A.l.map((x) => line({ logo: logo(x), name: x.symbol, sub: dayOf(x) != null ? $t('phone.today', { pct: pc(dayOf(x)) }) : x.at && !x.miss ? $t('phone.priceFrom', { date: M.dayHe(x.at) }) : x.name, value: x.miss ? '—' : m(x.value), vsub: x.miss ? ' ' : x.free ? '—' : sm(x.gain) + (x.cost ? ' · ' + pc(x.gain / x.cost) : '') + (x.part ? ' · ' + $t('common.partial') : ''), vsubcls: x.miss || x.free ? '' : { up: 'p', dn: 'm' }[cl(x.gain)] || '', tap: () => openSec(x.symbol) }, x.miss ? warn(lack(x)) : null)); if (!zero(A.cash, 2)) rows.push(row({ logo: round(sg(base).trim().slice(0, 2)), name: $t('returns.cash'), sub: A.sum ? share(A.cash / A.sum) : '', value: m(A.cash) })); return rows; }, rows = make();          // the sheet gets rows of its own: a row moved there would be gone from the page
      const many = rows.length > 10, s = section($t('phone.myHoldings'), many ? () => K.openSheet($t('phone.myHoldings'), (b) => b.append(grp(...make()))) : null, grp(...(many ? rows.slice(0, 8) : rows))); s.querySelector('.m3-grp').before(mixBar('m3-alloc')[0]); f.append(s); }
    if (A.only.length) f.append(section($t(A.l.length ? 'phone.otherAccounts' : 'phone.accounts'), null, grp(...A.only.map((a) => { const [who, what] = two(a.name); return line({ logo: M.brand(a.name), name: who, sub: what || typeOf(a), value: m(a.value), vsub: a.value == null ? ' ' : '' }, a.value == null ? warn(short(a)) : null); }))));
    const Z = sold(); if (!S.acc && kit.watch) kit.watch(f); const ac = acts(); if (ac.length) f.append(section($t('phone.recentActivity'), null, grp(...ac.slice(0, 3).map((x) => row({ logo: x.symbol ? logo({ symbol: x.symbol, name: x.symbol }) : round(sg(x.currency).trim().slice(0, 2)), name: x.symbol || names().get(x.account) || $t('returns.cash'), sub: day(x.date) + (x.quantity ? ' · ' + $t('investments.units', { x: num(x.quantity, x.quantity % 1 ? 2 : 0) }) : ''), value: x.amount ? m(Math.abs(x.amount), x.currency) : '—', vsub: $t(WORD[x.type]), vsubcls: PILL[x.type] ? 'm' : 'p', tap: x.symbol && [...A.l, ...Z].some((q) => q.symbol === x.symbol) ? () => openSec(x.symbol) : null })))));
    if (Z.length) { const one = (x) => row({ logo: logo(x), name: x.symbol, sub: left(x) + day(x.last), value: sm(x.net), vsub: x.pct == null ? '' : pc(x.pct), vsubcls: { up: 'p', dn: 'm' }[cl(x.net)] || '', tap: () => openSec(x.symbol) }); f.append(section($t('phone.closedPositions'), Z.length > 3 ? () => K.openSheet($t('phone.closedPositions'), (b) => b.append(grp(...Z.map(one)))) : null, grp(...Z.slice(0, 3).map(one)))); }
    phone.up = !good || pct(r) >= 0; return f;
  }

  /* ---- where it goes ---- */
  let host = null, sig = null, held = null, size = '';
  /* the chart follows its card: the window, or the owner's hand on the corner */
  const sizes = new ResizeObserver((l) => { const b = l[l.length - 1].target, now = b.clientWidth + 'x' + b.clientHeight; if (!b.isConnected || !b.clientWidth || now === size) return; const first = !size; size = now; if (!first || !b.querySelector('svg')) { if (has(result())) draw(b); } });
  const home = () => { const wl = document.getElementById('watchlist'); if (host && !host.classList.contains('inv-gs-wrap') && host.contains(wl)) { const w = document.querySelector('.inv-gs [gs-id="watchlist"] .grid-stack-item-content') || document.querySelector('#stocks .mn-g.inv2'); if (w) w.prepend(wl); } if (host && !host.classList.contains('inv-gs-wrap')) { document.querySelector('#stocks .inv-main').append(...host.querySelectorAll('.my-card')); host.remove(); } const was = host; host = null; document.getElementById('stocks').classList.remove('pb-on'); if (was && was.classList.contains('inv-gs-wrap')) { was.classList.remove('pb'); if (window.mnInvGrid) window.mnInvGrid.clear(); } };
  let slot = null; const mini = (b) => { slot = b; if (!refresh()) return; const t = el('div'); computer(t, true); const c = t.querySelector('.pb-pf'); c.id = 'my-chart'; b.replaceChildren(c); draw(c.querySelector('.pb-ch')); };
  function paint() {
    if (slot && slot.offsetWidth) mini(slot);
    const page = document.getElementById('stocks'); if (!page) return; if (MQ.matches) { if (host) home(); page.classList.toggle('pb-on', !!refresh()); if (window.M3KIT) window.M3KIT.render(); return; } if (!refresh()) { if (host || page.classList.contains('pb-on')) home(); return; } page.classList.add('pb-on'); if (page.hidden) return;
    const G = window.mnInvGrid && window.mnInvGrid.wrap(); if (host && G && host !== G) { home(); page.classList.add('pb-on'); } if (!host) { if (G) { host = G; G.classList.add('pb'); } else { host = el('div', 'pb'); page.prepend(host); } } const box = host.querySelector('.pb-as .mn-tbox'), down = box ? box.scrollTop : 0, a = document.activeElement, k = host.contains(a) && a.dataset.k, y = page.scrollTop; computer(host); page.scrollTop = y; if (down) { const t = host.querySelector('.pb-as .mn-tbox'); if (t) t.scrollTop = down; } if (k) { const b = host.querySelector('[data-k="' + CSS.escape(k) + '"]'); if (b) b.focus({ preventScroll: true }); } sig = V; held = get('holdings');
  }
  /* only when the figures changed: a redraw under the owner's hand would close an open list */
  const maybe = () => { const v = view(); if (MQ.matches) return; if (v !== sig || get('holdings') !== held || !v || !host || !host.isConnected || !host.contains(document.getElementById('watchlist'))) paint(); };
  window.dash.onData(maybe); document.addEventListener('mn:go', () => { sig = null; requestAnimationFrame(maybe); }); MQ.addEventListener('change', () => { sig = null; paint(); }); document.addEventListener('mn:settings', (e) => { if (/^inv\./.test(e.detail) && host && !document.getElementById('stocks').hidden) { if (e.detail === 'inv.range') S.range = null; sig = null; requestAnimationFrame(maybe); } });
  window.ArnakPortfolio = { chart: mini, on: () => !!refresh(), phone, paint, fundList, state: S, leave: () => { if (host) home(); }, keys: () => (refresh() ? tileList().map((t) => t.key) : []), rows: () => { if (!refresh()) return null; const A = assets(true); return { open: [...A.l, ...A.only, ...(zero(A.cash, 2) ? [] : [1])], closed: sold(true) }; } };
})();

;
/* ---------- Arnak phone app (≤640px): dedicated phone screens built from the app's own data ----------
   Each page gets a .m3 block (hero · chart · sections of grouped rows). Desktop sections stay hidden on the phone.
   Rebuilt on every data change (dash.onData) and page change (mn:go).
   Everything is tappable: rows open the app's details window (holdings, watchlist) or a bottom sheet (purchases,
   categories, cards, merchants, subscriptions, funds). The investments chart can be scrubbed with a finger.
   Photo + bell live in the "More" sheet; there is no header on the phone. */
(function () {
  const phone = matchMedia('(max-width:640px)');
  const M = window.MN, el = M.el;
  const NAV = window.ArnakModules, extra = () => NAV.phone().more;
  const HE = window.ArnakText.cats;
  const D = (id) => { try { const r = dash.data(id); return r && r.status === 'ok' ? r.data : null; } catch (e) { return null; } };
  const one = (id) => { const d = D(id); return Array.isArray(d) ? d[0] : d; };
  const cur = () => { const p = document.querySelector('.mn-main > .mn-page:not([hidden])'); return p ? p.id : 'summary'; };
  const ils = (v, d) => M.ils(v, d);
  const pct = (x) => '\u2066' + (x > 0 ? '+' : x < 0 ? '−' : '') + Math.abs(x * 100).toFixed(1) + '%\u2069';
  const monthLong = (m) => $d({ month: 'long', timeZone: 'UTC' }).format(new Date(m + '-01T00:00:00Z'));
  const monthYear = (m) => $d({ month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(m + '-01T00:00:00Z'));
  const go = (id) => { const b = document.getElementById('nav-' + id); if (b) b.click(); };
  const amt = (t) => (t.amount < 0 ? '+' + ils(-t.amount, 1) : ils(t.amount, 1));
  const S = () => window.ArnakState || { get: (k, d) => d, set: () => {} };

  /* haptics: Android vibrates; on iPhone a hidden switch gives a tick where Safari still allows it (iOS 17.4–26.4) */
  const hap = (() => {
    let lab = null;
    return () => {
      try {
        if (navigator.vibrate) { navigator.vibrate(8); return; }
        if (!lab) { lab = document.createElement('label'); lab.setAttribute('aria-hidden', 'true'); lab.style.cssText = 'position:fixed;left:-9999px;top:0;opacity:0;pointer-events:none'; const i = document.createElement('input'); i.type = 'checkbox'; i.setAttribute('switch', ''); i.tabIndex = -1; lab.append(i); document.body.append(lab); }
        lab.click();
      } catch (e) {}
    };
  })();
  window.mnHaptic = hap;

  /* building blocks */
  function hero(label, value, delta) {
    const h = el('div', 'm3-hero'); const big = el('div', 'm3-big n', value); h.append(el('div', 'm3-lbl', label), big);
    const d = el('div', 'm3-delta'); if (delta) d.append(...delta); h.append(d);
    h.big = big; h.delta = d; if (window.ArnakSettingsUI) h.firstChild.append(window.ArnakSettingsUI.eye('m3-eye')); return h;
  }
  const span = (cls, t) => el('span', cls, t);
  function section(title, more, body) {
    const s = el('section', 'm3-sec'); const sh = el('div', 'm3-sh'); sh.append(el('h2', '', title));
    if (more) { const b = el('button', '', $t('phone.seeAll')); b.type = 'button'; b.onclick = () => { hap(); more(); }; sh.append(b); }
    s.append(sh, body); return s;
  }
  function row(o) {
    const r = el('div', 'm3-row' + (o.tap ? ' m3-tap' : '') + (o.sm ? ' sm' : ''));
    if (o.logo) r.append(o.logo); else if (o.dot) { const d = el('span', 'dot'); d.style.background = o.dot; r.append(d); }
    const tx = el('div', 'tx'); tx.append(el('div', 'nm', o.name)); if (o.sub) tx.append(el('div', 'sb', o.sub));
    if (o.bar != null) { const t = el('div', 'trk'); const i = el('i'); i.style.width = Math.max(2, o.bar * 100) + '%'; i.style.background = o.barColor || 'var(--acc)'; t.append(i); tx.append(t); }
    r.append(tx);
    if (o.spark) r.append(o.spark);
    const vl = el('div', 'vl n'); const b = el('b', o.vcls || '', o.value); vl.append(b); if (o.vsub) vl.append(el('small', o.vsubcls || '', o.vsub));
    r.append(vl);
    if (o.tap) { r.tabIndex = 0; r.setAttribute('role', 'button'); r.onclick = () => { hap(); o.tap(); }; r.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); o.tap(); } }; const ch = el('span', 'chev'); ch.setAttribute('aria-hidden', 'true'); r.append(ch); }
    return r;
  }
  const grp = (...rows) => { const g = el('div', 'm3-grp'); g.append(...rows); return g; };
  const empty = (t) => grp(el('div', 'm3-empty', t));
  const purchaseRow = (t, withDate, open) => row({ logo: M.brand(t.merchant, t.category), name: t.merchant, sub: (HE[t.category] || t.category) + (withDate ? ' · ' + M.dayShort(t.date) : ''), value: amt(t), vcls: t.amount < 0 ? 'p' : '', tap: () => (open || purchaseSheet)(t) });
  function dayGroups(list, byMonth) {
    const g = el('div', 'm3-grp'); let key = null;
    M.parts(list, (t) => { const k = byMonth ? String(t.date).slice(0, 7) : t.date; if (k !== key) { key = k; g.append(el('div', 'm3-day', byMonth ? monthYear(k) : M.dayShort(t.date))); } g.append(purchaseRow(t, byMonth)); }, (b) => { g.append(b); });
    return g;
  }
  const txs = () => (D('transactions') || []).filter((t) => t && t.date);

  /* what a total leaves out, for lack of an exchange rate or of a card's purchases: a word beside it, and the reason in the sheet behind it */
  const lostIn = (kind, m, test) => window.mnLost(kind, (t) => t.date.slice(0, 7) === m && (!test || test(t))), partial = (n) => ((Array.isArray(n) ? n.length : n) ? { vsub: $t('common.partial'), vsubcls: 'm3-part' } : {});
  /* the income of a month: unknown is a dash, a real 0 is said in words, and a part of a month says which part */
  const incomeRow = (name, mc, sub) => row({ name, value: mc.income == null ? '—' : mc.income ? '+' + ils(mc.income) : ils(0), vcls: mc.income ? 'p' : '', vsub: M.span(mc) || (mc.income == null ? $t(M.netOf(mc).why === 'none' ? 'common.noIncomeRecorded' : 'common.noIncomeData') : mc.income ? sub : $t('phone.noIncome')), vsubcls: M.span(mc) ? 'm3-part' : '', ...partial(mc.missing_in), sm: true, tap: () => incomeSheet(mc.month) });

  /* ---------- bottom sheet ---------- */
  const sheet = el('div', 'm3-sheet m3-sh2'); sheet.setAttribute('role', 'dialog'); sheet.setAttribute('aria-modal', 'true');
  sheet.innerHTML = '<div class="bg"></div><div class="pn"><div class="gr"></div><button class="x" type="button" aria-label="' + $t('common.close') + '"></button><div class="bd"></div></div>';
  const pnl = sheet.querySelector('.pn'), body = sheet.querySelector('.bd');
  let sheetOnClose = null;
  function openSheet(title, build, onClose, cls) {
    sheet.classList.toggle('st-on', cls === 'st-on'); body.replaceChildren(); if (title) { const h = el('div', 'm3-sht', title); body.append(h); sheet.setAttribute('aria-label', title); }
    sheetOnClose = onClose || null; sheet.classList.remove('quick'); sheet.classList.add('open'); document.documentElement.classList.add('m3-lock');
    build(body); pnl.scrollTop = 0;
  }
  function closeSheet(quick) { if (!sheet.classList.contains('open')) return; sheet.classList.toggle('quick', quick === true); sheet.classList.remove('open'); document.documentElement.classList.remove('m3-lock'); const f = sheetOnClose; sheetOnClose = null; if (f) f(); }
  sheet.querySelector('.bg').addEventListener('click', closeSheet);
  sheet.querySelector('.x').addEventListener('click', () => { hap(); closeSheet(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeSheet(true); });
  { let y0 = null; pnl.addEventListener('touchstart', (e) => { y0 = (e.target.closest('.st-body') || pnl).scrollTop <= 0 ? e.touches[0].clientY : null; }, { passive: true });
    pnl.addEventListener('touchend', (e) => { if (y0 != null && e.changedTouches[0].clientY - y0 > 80) closeSheet(); y0 = null; }); }

  function sheetHero(b, label, value, sub, logo, lost) {
    const h = el('div', 'm3-hero m3-shhero'); if (logo) { logo.classList.add('m3-shlogo'); h.append(logo); }
    h.append(el('div', 'm3-lbl', label), el('div', 'm3-big n', value)); if (sub) { const d = el('div', 'm3-delta'); d.append(span('t', sub)); h.append(d); } if (lost && lost.length) h.append(el('div', 'm3-part', M.lostWords(lost)));
    b.append(h);
  }
  const kv = (pairs) => grp(...pairs.filter((p) => p[1] != null && p[1] !== '').map(([k, v]) => { const r = el('div', 'm3-row sm m3-kv'); r.append(el('div', 'tx', k)); r.append(el('div', 'vl', v)); return r; }));

  /* what perf.js builds its phone sheets from */
  window.M3KIT = { more: () => moreSheet(), close: () => closeSheet(), purchase: purchaseBody, settle, row, grp, section, openSheet, sheetHero, hap, render: () => renderCur() };
  const purchaseSheet = (t) => openSheet('', (b) => purchaseBody(b, t, purchaseSheet));
  function purchaseBody(b, t, open) {
      sheetHero(b, t.merchant, amt(t), (HE[t.category] || t.category) + ' · ' + M.dayHe(t.date), M.brand(t.merchant, t.category));
      const what = String(t.what || '').split(' | ')[0];
      b.append(kv([[$t('phone.what'), what], [$t('common.date'), M.dayHe(t.date)], [$t('common.category'), HE[t.category] || t.category], [$t('common.card'), t.card ? '•••• ' + t.card : ''], [$t('common.type'), t.amount < 0 ? $t('common.refund') : $t('phone.purchase')]]));
      const more = txs().filter((x) => x.merchant === t.merchant && x !== t).sort((a, c) => String(c.date).localeCompare(String(a.date)));
      if (more.length) { const s = section($t('phone.moreAt', { name: t.merchant }), null, grp(...more.slice(0, 8).map((x) => purchaseRow(x, true, open)))); b.append(s); }
  }
  function listSheet(title, label, list, opts) {
    openSheet('', (b) => {
      const direct = (opts && opts.direct) || [], lost = (opts && opts.lost) || [], tot = window.mnTotal(list.concat(direct), lost);
      sheetHero(b, label, ils(tot), $t('phone.text', { n: list.length, x: (opts && opts.sub ? ' · ' + opts.sub : '') }), opts && opts.logo, lost);
      if (opts && opts.img) { const im = el('img', 'm3-shimg'); im.src = opts.img; im.alt = ''; im.onerror = () => im.remove(); b.insertBefore(im, b.firstChild); }
      const sorted = list.slice().sort((a, c) => String(c.date).localeCompare(String(a.date)));
      b.append(section(title, null, sorted.length ? dayGroups(sorted, opts && opts.byMonth) : empty(lost.length ? M.lostWords(lost) : $t('phone.noPurchases'))));
      if (direct.length) b.append(section($t('phone.straightFromTheBank'), null, grp(...direct.map((t) => row({ logo: M.brand('', 'Bills'), name: t.what || $t('common.bank'), sub: M.dayShort(String(t.date).slice(0, 10)), value: ils(t.amount) })))));
    });
  }

  /* ---------- line chart with finger scrubbing ---------- */
  function lineChart(pts, up, onScrub) {
    const W = 400, H = 190, pad = 14;
    const vs = pts.map((p) => p.v), lo = Math.min(...vs), hi = Math.max(...vs), rg = hi - lo || 1;
    const X = (i) => 8 + (i / Math.max(1, pts.length - 1)) * (W - 16), Y = (v) => pad + (1 - (v - lo) / rg) * (H - pad * 2);
    const d = pts.map((p, i) => (i ? 'L' : 'M') + X(i).toFixed(1) + ' ' + Y(p.v).toFixed(1)).join('');
    const c = up ? '#3DD68C' : '#FF6B6B', id = 'g' + Math.random().toString(36).slice(2, 7);
    const box = el('div', 'm3-chart');
    box.innerHTML = '<svg viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="' + id + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + c + '" stop-opacity=".22"/><stop offset="1" stop-color="' + c + '" stop-opacity="0"/></linearGradient></defs>'
      + '<path d="' + d + 'L' + W + ' ' + H + 'L0 ' + H + 'Z" fill="url(#' + id + ')"/><path d="' + d + '" fill="none" stroke="' + c + '" stroke-width="2.2" vector-effect="non-scaling-stroke" stroke-linejoin="round"/></svg>';
    const dot = el('span', 'm3-dot'); dot.style.setProperty('--c', c); const line = el('span', 'm3-vl');
    box.append(line, dot);
    const place = (i) => { const x = X(i) / W * 100, y = Y(pts[i].v); dot.style.left = 'calc(' + x + '% - 5px)'; dot.style.top = (y - 5) + 'px'; line.style.left = x + '%'; return x; };
    place(pts.length - 1);
    let on = false, lastI = -1;
    const at = (e) => { const r = box.getBoundingClientRect(); const f = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)); return Math.round(f * (pts.length - 1)); };
    const move = (e) => {
      const i = at(e); if (i === lastI) return; lastI = i;
      const x = place(i); box.classList.add('scrub');
      if (onScrub) onScrub(i);
    };
    box.addEventListener('pointerdown', (e) => { on = true; lastI = -1; hap(); move(e); });
    box.addEventListener('pointermove', (e) => { if (on || e.pointerType === 'mouse') move(e); });
    const end = () => { if (!on && !box.classList.contains('scrub')) return; on = false; lastI = -1; box.classList.remove('scrub'); place(pts.length - 1); if (onScrub) onScrub(null); };
    box.addEventListener('pointerup', end); box.addEventListener('pointercancel', end); box.addEventListener('pointerleave', end);
    return box;
  }
  function spark(hist, up) {
    if (!hist || hist.length < 2) return null;
    const lo = Math.min(...hist), hi = Math.max(...hist), rg = hi - lo || 1, W = 56, H = 24;
    const d = hist.map((v, i) => (i ? 'L' : 'M') + (i / (hist.length - 1) * W).toFixed(1) + ' ' + (2 + (1 - (v - lo) / rg) * (H - 4)).toFixed(1)).join('');
    const s = el('span', 'm3-spark'); s.innerHTML = '<svg viewBox="0 0 ' + W + ' ' + H + '" aria-hidden="true"><path d="' + d + '" fill="none" stroke="' + (up ? '#3DD68C' : '#FF6B6B') + '" stroke-width="1.5" stroke-linejoin="round"/></svg>';
    return s;
  }

  /* ---------- pages ---------- */
  const R = {};
  R.summary = () => {
    const w = one('worth'), mix = D('worth_mix') || [], mc = one('month_cmp'), cash = D('cash') || [], rec = D('recent') || [], due = D('due') || [], dueRow = (p) => (p.sub ? subRow(p.sub) : row({ logo: M.brand(p.what, 'Bills'), name: p.what, sub: M.dueDay(p), value: ils(p.amount, 1) }));
    const f = document.createDocumentFragment(), F1 = window.ArnakFirst.on() && window.ArnakFirstUI; if (!w) return f;          // F1: a new owner's first dashboard (ui/first-steps.js)
    { const h = hero(F1 ? F1.title() : $t('common.netWorth'), w.total == null ? '—' : ils(w.total)); if (w.missing && w.missing.length) h.delta.append(el('span', 'm3-part', $t('phone.partialMissing', { x: w.missing.join(', ') }))); if (F1) h.delta.append(el('span', 't', F1.count())); f.append(h); }
    const COL = ['#AE3EF6', '#4FA3FF', '#3DD68C', '#FF6B6B']; const tot = mix.reduce((s, x) => s + Math.max(0, x.value), 0) || 1, kinds = new Set((D('holdings') || []).map((h) => h.kind)), gone = (x) => x.value == null || (!x.value && ((w.missing || []).includes(x.part) || (x === mix[1] && !kinds.has('pension'))));          // no pension account at all: a dash, not 0
    if (F1) f.append(F1.parts(go), F1.steps()); else {
    const bar = el('div', 'm3-mix'); mix.forEach((x, i) => { const s = el('i'); s.style.flex = Math.max(0, x.value) + ' 1 0'; s.style.background = COL[i]; bar.append(s); }); f.append(bar);
    f.append(grp(...mix.map((x, i) => row({ dot: COL[i], name: x.part, value: gone(x) ? '—' : ils(x.value), vsub: gone(x) || x.value < 0 ? '' : Math.round(x.value / tot * 100) + '%', sm: true, tap: i > 2 ? null : () => go(i === 0 ? 'stocks' : i === 1 ? 'pension' : 'bank') }))));
    }
    const off = F1 ? window.ArnakFirst.off() : [];
    if (mc && !off.includes('s-inc')) {
      const BAR = 72, bars = el('div', 'm3-bars'), lab = el('div', 'm3-barl'); const left = new Map(cash.map((c) => [c.month, M.leftOf(c)])), val = (c) => left.get(c.month).v, none = (c) => left.get(c.month).why === 'none', net = M.netOf(mc), hi = Math.max(...cash.map((c) => val(c) || 0), 0), lo = Math.min(...cash.map((c) => val(c) || 0), 0), all = hi - lo || 1, diff = (v, r = mc) => (v == null ? '' : r.covered && window.mnSpan(r) ? $t('phone.vsSame', { pct: pct(v), a: window.mnSpan(r) + M.monShort(r.month), b: M.monShort(r.prev_month) }) : $t('phone.vs', { pct: pct(v), x: window.mnSpan(r), month: monthLong(mc.prev_month) }));
      cash.forEach((c) => { const i = el('i'), v = val(c); i.style.height = v == null ? '3px' : Math.max(4, Math.abs(v) / all * 100) + '%'; i.style.background = v == null ? '#3A3B40' : v >= 0 ? '#3DD68C' : '#FF6B6B'; if (lo < 0) { i.style.marginBottom = Math.max(0, v < 0 ? -lo / all * BAR - Math.max(4, -v / all * BAR) : -lo / all * BAR) + 'px'; if (v < 0) i.style.borderRadius = '2px 2px 4px 4px'; } if (none(c)) { i.className = 'no-inc'; if (c.month !== mc.month) i.style.background = 'rgba(255,107,107,.45)'; } else if (c.month !== mc.month) i.style.opacity = '.45'; bars.append(i); lab.append(span(none(c) ? 'no-inc' : '', M.monShort(c.month).slice(0, 1))); });
      const g = grp(incomeRow($t('common.income'), mc, diff(mc.income_change, window.mnIncomeCmp(mc))),
        row({ name: $t('common.spending'), value: ils(mc.expense), vsub: mc.expense == null ? $t(mc.unspent && txs().length ? 'common.noStatementYet' : 'common.noSpendingData') : diff(mc.expense_change), ...partial(mc.missing_out || (mc.expense != null && mc.spent_until ? 1 : 0)), sm: true, tap: () => spentSheet(mc.month) }),
        row({ name: $t('phone.leftOver'), value: net.v == null ? '—' : (net.v > 0 ? '+' : '') + ils(net.v), vcls: !net.v ? '' : net.v > 0 ? 'p' : 'm', vsub: net.v == null ? $t(mc.unspent && txs().length ? 'common.noStatementYet' : mc.expense == null && mc.income != null ? 'common.noSpendingData' : 'common.noIncomeData') : net.why === 'none' ? $t('common.noIncomeRecorded') : M.span(mc) ? $t('common.partial') : '', vsubcls: net.why === 'none' || M.span(mc) ? 'm3-part' : '', ...partial(net.why === 'none' || net.v == null ? 0 : (mc.missing_in || 0) + (mc.missing_out || 0) || (mc.spent_until ? 1 : 0)), sm: true }));
      if (!F1 || window.ArnakFirst.moves()) { const ch = el('div', 'm3-flow'); ch.append(el('div', 'cap', $t('phone.last12MonthsWhatWas')), bars, lab); ch.append(M.flowNote(cash)); if (lo < 0) { bars.classList.add('low'); bars.style.setProperty('--zero', (-lo / all * BAR) + 'px'); } g.append(ch); }          // a month that ended below zero hangs under the line, as on the computer
      f.append(section(monthLong(mc.month), () => go('bank'), g));
    }
    if (!off.includes('s-rec')) f.append(section($t('common.recentPurchases'), () => go('bank'), F1 && !window.ArnakFirst.buys() ? grp(F1.none(window.ARNAK_SETUP_TEXT[window.ArnakText.lang].noBuy)) : rec.length ? grp(...rec.slice(0, 4).map((t) => purchaseRow(t, true))) : empty($t('phone.noPurchasesThisMonth'))));
    if (due.length) f.append(section($t('common.upcomingPayments'), due.every((p) => p.sub) ? () => go('subs') : due.length > 3 ? () => openSheet($t('common.upcomingPayments'), (b) => b.append(grp(...due.map(dueRow)))) : null, grp(...due.slice(0, 3).map(dueRow))));
    return f;
  };
  /* everything the month's spending is made of: the purchases, and what the bank paid by itself */
  function spentSheet(m) {
    const F = window.mnFlows(D('transactions') || [], D('income') || [], D('bank') || []), of = (l) => l.filter((r) => String(r.date).slice(0, 7) === m).sort((a, c) => String(c.date).localeCompare(String(a.date))), direct = of(F.direct);
    listSheet($t('phone.purchases'), $t('phone.spendingIn', { month: monthLong(m) }), of(F.cards), { direct, lost: lostIn('spending', m) });
  }
  function incomeSheet(m) {
    const inc = (D('income') || []).filter((r) => String(r.date).slice(0, 7) === m), gone = lostIn('income', m);
    openSheet('', (b) => {
      sheetHero(b, $t('common.incomeIn', { month: monthLong(m) }), inc.length || !gone.length ? '+' + ils(inc.reduce((s, r) => s + r.amount, 0)) : '—', $t('phone.text2', { n: inc.length }), null, gone);
      b.append(section($t('phone.whereFrom'), null, inc.length ? grp(...inc.map((r) => row({ logo: M.brand(r.from, 'Other'), name: String(r.note || r.from).split('·')[0].trim() || r.from, sub: M.dayHe(r.date), value: '+' + ils(r.amount), vcls: 'p' }))) : empty(gone.length ? M.lostWords(gone) : $t(M.incomeOf(m).known ? 'phone.noIncome' : 'common.noIncomeData'))));
    });
  }

  let RANGE = (window.MN_VIEW && window.MN_VIEW.range) || '1y';
  const RANGES = [['5d', $t('common.5d')], ['1m', $t('common.1m')], ['6m', $t('common.6m')], ['ytd', $t('common.ytd')], ['1y', $t('common.1y')], ['all', $t('common.all')]];
  const RLAB = { '5d': $t('common.past5Days'), '1m': $t('common.pastMonth'), '6m': $t('common.past6Months'), ytd: $t('common.yearToDate'), '1y': $t('common.pastYear'), all: $t('phone.sinceTheStart') };
  const rlab = () => (RANGE === 'all' && window.mnFirstVerified() ? window.mnAllLabel() : RLAB[RANGE]);
  /* the money and the return each follow their own sign; when both agree they stay one figure */
  const deltaSpans = (dv, pc, label) => (pc == null ? [span(dv >= 0 ? 'p' : 'm', (dv >= 0 ? '▲ +' : '▼ −') + window.ArnakText.sign + Math.round(Math.abs(dv)).toLocaleString('en-US')), span('t', label)] : Math.round(dv) && Math.abs(pc) >= 0.0005 && dv > 0 !== pc > 0 ? [span(dv > 0 ? 'p' : 'm', (dv > 0 ? '▲ +' : '▼ −') + window.ArnakText.sign + Math.round(Math.abs(dv)).toLocaleString('en-US')), span(pc > 0 ? 'p' : 'm', (pc > 0 ? '▲ ' : '▼ ') + pct(pc)), span('t', label)] : [span(dv >= 0 ? 'p' : 'm', (dv >= 0 ? '▲ +' : '▼ −') + window.ArnakText.sign + Math.round(Math.abs(dv)).toLocaleString('en-US') + ' (' + pct(pc) + ')'), span('t', label)]);
  R.stocks = () => {
    const w = one('worth'), line = D('pf_line') || [], hs = (D('holdings') || []).filter((h) => h.excellence), tr = D('trades') || [], cl = ((D('portfolio') || [])[0] || {}).closed || [];
    const f = document.createDocumentFragment(), book = window.ArnakPortfolio && window.ArnakPortfolio.phone({ row, grp, section, hap, watch: (to) => { watch(); to.append(f); } }); if (book) { stocksUp = window.ArnakPortfolio.phone.up; return book; } if (!w || !D('pf_line')) return f;
    const other = (D('holdings') || []).filter((h) => h.kind === 'invest'), more = () => { if (other.length) f.append(section($t(hs.length ? 'phone.otherAccounts' : 'phone.accounts'), null, grp(...other.map((h) => row({ logo: M.brand(h.name), name: h.name.split(' · ')[0], sub: h.name.split(' · ').slice(1).join(' · ') || h.sub || h.type, value: ils(h.value), vsub: h.pl == null ? '' : (h.pl >= 0 ? '+' : '−') + ils(Math.abs(h.pl)) + ' · ' + pct(h.pl_pct), vsubcls: h.pl == null ? '' : h.pl >= 0 ? 'p' : 'm' }))))); };
    /* nothing at the main broker, but other investment accounts: their known total under a plain title. One without a value is named, never counted as 0 */
    if (!hs.length && other.length) { const ok = other.filter((h) => h.value != null), no = other.filter((h) => h.value == null); f.append(hero($t('common.investments'), ok.length ? ils(ok.reduce((n, h) => n + h.value, 0)) : '—', no.length ? [el('span', 'm3-part', $t('phone.partialMissing', { x: no.map((h) => h.name).join(', ') }))] : [])); more(); watch(); return f; }
    if (line.length < 2) { f.append(hero($t('phone.portfolio', { broker: M.brokerName() }), hs.length ? ils(w.excellence) : '—', (w.missing_inv || []).length ? [el('span', 'm3-part', $t('phone.partialMissing', { x: w.missing_inv.join(', ') }))] : [])); if (hs.length) f.append(section($t('phone.myHoldings'), null, held())); more(); watch(); if (!f.querySelector('.m3-sec')) f.append(empty($t('phone.noInvestments'))); return f; }
    /* same numbers as the computer: the app's own range math (deposits don't count as profit) */
    const win = window.mnPfWin(line, RANGE), pts = win.pts; stocksUp = win.gain >= 0;
    const now = () => [...((w.missing_inv || []).length ? [el('span', 'm3-part', $t('phone.partialMissing', { x: w.missing_inv.join(', ') }))] : []), ...deltaSpans(win.gain, win.pct, rlab() + window.mnUpto(win))];
    const h = hero($t('phone.portfolio', { broker: M.brokerName() }), ils(w.excellence), now());
    /* tapping the return opens its details, with how exact it is */
    if (win.pct != null) { h.delta.setAttribute('role', 'button'); h.delta.tabIndex = 0;
      const open = () => { hap(); openSheet('', (b) => { sheetHero(b, $t('phone.portfolio', { broker: M.brokerName() }), pct(win.pct), rlab() + window.mnUpto(win)); b.append(kv([[$t('common.profit'), (win.gain >= 0 ? '+' : '−') + ils(Math.abs(win.gain)).replace('−', '')], [$t('phone.method'), $t('phone.timeWeightedReturn')], [$t('common.accuracy'), win.approx ? $t('phone.estimated') : $t('phone.exact')]])); if (win.approx) b.append(el('div', 'm3-iss', window.mnRetNote(win))); }); };
      h.delta.onclick = open; h.delta.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(); } }; }
    f.append(h);
    f.append(lineChart(pts, win.gain >= 0, (i) => {
      if (i == null) { h.big.textContent = ils(w.excellence); h.delta.replaceChildren(...now()); return; }
      const p = pts[i], g = p.v - win.base.v; h.big.textContent = ils(p.v);
      h.delta.replaceChildren(...deltaSpans(g, win.base.v ? g / win.base.v : 0, $d({ day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(p.t)));
    }));
    const pills = el('div', 'm3-pills'); RANGES.forEach(([key, lab]) => { const b = el('button', key === RANGE ? 'on' : '', key === 'all' ? window.mnAllLabel(true) : lab); b.type = 'button'; b.onclick = () => { hap(); (window.MN_VIEW = window.MN_VIEW || {}).allOld = key === 'all' && RANGE === 'all' ? !window.MN_VIEW.allOld : false; RANGE = key; window.MN_VIEW = window.MN_VIEW || {}; window.MN_VIEW.range = key; render('stocks'); }; pills.append(b); }); f.append(pills);
    if (window.ArnakPerf) window.ArnakPerf.phone(f, h, RANGE);
    const tot = hs.reduce((s, x) => s + (x.value || 0), 0), alloc = el('div', 'm3-alloc'); alloc.setAttribute('role', 'img'); alloc.setAttribute('aria-label', $t('phone.portfolioMix', { name: hs.map((x) => x.name + ' ' + Math.round((x.value || 0) / (tot || 1) * 100) + '%').join(', ') }));
    const wide = hs.filter((x) => x.value > 0).sort((a, b) => b.value - a.value), rest = wide.splice(12); if (rest.length) wide.push({ value: rest.reduce((s, x) => s + x.value, 0), color: '#5A5C61' });
    (rest.length ? wide : hs.filter((x) => x.value > 0)).forEach((x) => { const i = el('i'); i.style.flex = String(x.value); i.style.background = x.color; alloc.append(i); });
    function held() { const big = hs.length > 12, one = (x) => row({
      logo: M.hlogo(x), name: x.name,
      sub: x.at && x.day == null ? $t('phone.priceFrom', { date: M.dayHe(x.at) }) : x.day != null ? $t('phone.today', { pct: pct(x.day) }) : ($t('phone.pctOfPortfolio', { x: Math.round(x.weight * 100) })),
      value: ils(x.value), vsub: x.pl != null ? (x.pl >= 0 ? '+' : '−') + ils(Math.abs(x.pl)).replace('−', '') + ' · ' + pct(x.pl_pct) : '', vsubcls: x.pl == null ? '' : x.pl >= 0 ? 'p' : 'm',
      tap: () => { closeSheet(); if (window.mnOpen) window.mnOpen(x.key); } }), l = big ? hs.slice().sort((a, b) => (b.value || 0) - (a.value || 0)) : hs; held.all = big ? () => openSheet($t('phone.myHoldings'), (b) => b.append(grp(...l.map(one)))) : null; return grp(...(big ? l.slice(0, 8) : l).map(one)); }
    const own = held(), mine = section($t('phone.myHoldings'), held.all, own); if (tot && hs.length > 1) own.before(alloc); f.append(mine); for (const t of window.mnIssues ? window.mnIssues() : []) mine.append(el('div', 'm3-iss', t));
    more(); watch();
    function watch() { const wl = wlData(); if (!WA()) return;
      f.append(section($t('phone.watchlist', { n: (wl.names.length > 1 ? ' · ' + W().shown(wl.cur) : '') }), () => watchSheet(), wl.items.length ? grp(...wl.items.slice(0, 5).map(wlRow)) : empty($t('phone.thisListIsEmpty'))));
    }
    if (tr.length) f.append(section($t('phone.recentActivity'), null, grp(...tr.slice(0, 3).map((t) => row({ logo: M.hlogo(t), name: t.name, sub: $t('phone.units', { date: M.dayHe(t.date), x: Number(t.units).toLocaleString('en-US', { maximumFractionDigits: 4 }) }), value: t.total == null ? '—' : t.currency === 'ILS' ? ils(t.total) : M.curTxt(Math.round(t.total), t.currency, 0), vsub: t.kind === 'buy' ? $t('common.buy') : t.kind === 'sell' ? $t('common.sell') : t.kind === 'rights' ? $t('common.bonus') : t.kind === 'expired' ? $t('common.expired') : /transfer/.test(t.kind) ? $t('common.transfer') : $t('common.change'), vsubcls: t.kind === 'sell' || t.kind === 'expired' ? 'm' : 'p', tap: t.key ? () => window.mnOpen && window.mnOpen(t.key) : null })))));
    if (cl.length) {
      const one = (x) => row({ logo: M.hlogo(x), name: x.name, sub: (x.moved ? $t('common.moved') : $t('common.sold')) + M.dayHe(x.last), value: x.net == null ? '—' : (x.net >= 0 ? '+' : '−') + ils(Math.abs(x.net)), vsub: x.net_pct == null ? '' : pct(x.net_pct), vsubcls: x.net == null ? '' : x.net >= 0 ? 'p' : 'm', tap: () => { closeSheet(); if (window.mnOpen) window.mnOpen(x.key); } });
      f.append(section($t('phone.closedPositions'), cl.length > 3 ? () => openSheet($t('phone.closedPositions'), (b) => b.append(grp(...cl.map(one)))) : null, grp(...cl.slice(0, 3).map(one))));
    }
    return f;
  };

  /* watchlist: the desktop list's own rows, logos and editing (window.mnWatch.api) */
  const W = () => window.mnWatch, WA = () => window.mnWatch && window.mnWatch.api;
  function wlData() {
    const A = WA(); if (!A) return { names: [], cur: '', items: [] };
    const R = A.rows(); const names = A.listNames(R.list || []); const cur = A.curList(names);
    const ord = A.order(cur); const mine = (R.list || []).filter((r) => r.list === cur);
    const rank = (r, i) => { const k = ord.indexOf(r.label); return k < 0 ? 1e6 + i : k; };
    const items = mine.map((r, i) => [r, rank(r, i)]).sort((x, y) => x[1] - y[1]).map((x) => x[0]);
    return { names, cur, items, status: R.status };
  }
  const pxTxt = (r) => { const w = W(); if (r.price == null) return r.pending ? '…' : '—'; try { return w.fx(r.price, w.dec(r)); } catch (e) { return String(r.price); } };
  function wlLogo(r) { const w = W(); const lg = w ? w.logo(r.label) : el('span', 'wl-lg', r.label[0]); lg.classList.add('m3-wlg'); return lg; }
  function wlRow(r) {
    const up = (r.pct || 0) >= 0;
    const ch = r.pct == null ? '—' : (up ? '+' : '−') + Math.abs(r.pct).toFixed(2) + '%';
    const x = row({ logo: wlLogo(r), name: r.label, sub: r.name || (r.pending ? $t('phone.adding') : ''), value: pxTxt(r), vsub: ch, vsubcls: r.pct == null ? '' : up ? 'p' : 'm', tap: () => { closeSheet(); if (window.mnOpen) window.mnOpen('wl:' + r.label); } });
    x.classList.add('m3-wl'); return x;
  }
  let watchRedraw = null, wlDrag = false;
  function watchSheet(startEdit) {
    let edit = !!startEdit, confirm = null, moving = null, newList = false;
    const draw = (b) => {
      const A = WA(); const D0 = wlData(); b.replaceChildren();
      const top = el('div', 'm3-wlhead'); top.append(el('div', 'm3-sht', $t('common.watchlist')));
      const eb = el('button', 'm3-txtbtn', edit ? $t('common.done') : $t('common.edit')); eb.type = 'button'; eb.onclick = () => { hap(); edit = !edit; confirm = null; moving = null; if (A) A.clearErr(); draw(b); };
      top.append(eb); b.append(top);
      /* list pills (+ new list while editing) */
      const p = el('div', 'm3-pills m3-lists');
      D0.names.forEach((n) => { const btn = el('button', n === D0.cur ? 'on' : '', W().shown(n)); btn.type = 'button'; btn.onclick = () => { hap(); A.setList(n); confirm = null; moving = null; draw(b); }; p.append(btn); });
      if (edit && !newList) { const nb = el('button', 'm3-addl', $t('phone.newList')); nb.type = 'button'; nb.onclick = () => { hap(); newList = true; draw(b); }; p.append(nb); }
      b.append(p);
      if (edit && newList) {
        const f = el('form', 'm3-form'); const inp = el('input', 'm3-in'); inp.placeholder = $t('common.listName'); inp.maxLength = 20; const ok = el('button', 'm3-pri', $t('phone.create')); ok.type = 'submit';
        f.append(inp, ok); f.onsubmit = (e) => { e.preventDefault(); if (A.newList(inp.value)) { hap(); newList = false; draw(b); } }; b.append(f); setTimeout(() => inp.focus(), 50);
      }
      if (edit) {
        const f = el('form', 'm3-form'); const inp = el('input', 'm3-in'); inp.placeholder = $t('phone.addASymbolEG'); inp.dir = 'ltr'; inp.autocomplete = 'off'; inp.autocapitalize = 'characters'; inp.spellcheck = false;
        const ok = el('button', 'm3-pri', $t('phone.add')); ok.type = 'submit';
        f.append(inp, ok); f.onsubmit = async (e) => { e.preventDefault(); const v = inp.value; if (!v.trim()) return; hap(); ok.disabled = true; await A.addSymbol(D0.cur, v); ok.disabled = false; draw(b); };
        b.append(f);
        const er = A.err(); if (er) b.append(el('p', 'm3-err', er));
      }
      if (D0.status && D0.status !== 'ok') { b.append(empty(D0.status === 'loading' ? $t('common.loadingPrices') : $t('phone.couldntLoadTheWatchlist'))); return; }
      if (!D0.items.length) { b.append(empty(edit ? $t('phone.thisListIsEmptyAdd') : $t('phone.thisListIsEmptyTap'))); return; }
      const secs = []; D0.items.forEach((r) => { if (!secs.includes(r.section)) secs.push(r.section); });
      secs.forEach((s) => {
        const g = el('div', 'm3-grp');
        D0.items.filter((r) => r.section === s).forEach((r) => {
          if (!edit) { g.append(wlRow(r)); return; }
          const rw = el('div', 'm3-row m3-erow'); rw.dataset.label = r.label;
          const del = el('button', 'm3-del'); del.type = 'button'; del.setAttribute('aria-label', $t('phone.remove', { name: r.label }));
          del.onclick = () => { hap(); confirm = confirm === r.label ? null : r.label; moving = null; draw(b); };
          const tx = el('div', 'tx'); tx.append(el('div', 'nm', r.label), el('div', 'sb', r.name || ''));
          tx.onclick = () => { hap(); moving = moving === r.label ? null : r.label; confirm = null; draw(b); };
          rw.append(del, wlLogo(r), tx);
          if (confirm === r.label) { const rm = el('button', 'm3-rm', $t('common.remove')); rm.type = 'button'; rm.onclick = async () => { hap(); confirm = null; await A.removeRow(r); draw(b); }; rw.append(rm); }
          else { const hd = el('span', 'm3-handle'); hd.setAttribute('aria-label', $t('phone.dragToReorder')); hd.setAttribute('role', 'button'); rw.append(hd); dragify(hd, rw, g, b, D0); }
          g.append(rw);
          if (moving === r.label && W().moveUI) { const mv = W().moveUI(r); mv.classList.add('m3-move'); g.append(mv); }
        });
        b.append(section(W().shown(s), null, g));
      });
      if (edit) b.append(el('p', 'm3-note', $t('phone.dragToReorderTapA')));
    };
    /* drag a row by its handle to a new place in its section; the order is saved like on the computer (wl.order) */
    function dragify(hd, rw, g, b, D0) {
      hd.addEventListener('pointerdown', (e) => {
        e.preventDefault(); hap(); wlDrag = true;
        const rows = () => [...g.querySelectorAll('.m3-erow')]; const y0 = e.clientY; rw.classList.add('drag');
        const mv = (ev) => {
          const dy = ev.clientY - y0; rw.style.transform = 'translateY(' + dy + 'px)';
          const mid = rw.getBoundingClientRect().top + rw.offsetHeight / 2;
          for (const o of rows()) { if (o === rw) continue; const r = o.getBoundingClientRect();
            if (mid < r.top + r.height / 2 && o.compareDocumentPosition(rw) & Node.DOCUMENT_POSITION_FOLLOWING) { g.insertBefore(rw, o); rw.style.transform = ''; return; }
            if (mid > r.top + r.height / 2 && o.compareDocumentPosition(rw) & Node.DOCUMENT_POSITION_PRECEDING) { g.insertBefore(rw, o.nextSibling); rw.style.transform = ''; return; } }
        };
        const up = () => {
          window.removeEventListener('pointermove', mv); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up);
          rw.classList.remove('drag'); rw.style.transform = ''; wlDrag = false; hap();
          const inSec = rows().map((o) => o.dataset.label); const all = D0.items.map((r) => r.label);
          const secOf = {}; D0.items.forEach((r) => { secOf[r.label] = r.section; }); const s = secOf[inSec[0]];
          let k = 0; const next = all.map((l) => (secOf[l] === s ? inSec[k++] : l));
          WA().setOrder(D0.cur, next); draw(b);
        };
        window.addEventListener('pointermove', mv); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up);
      });
    }
    openSheet('', (b) => { watchRedraw = () => { if (!wlDrag) draw(b); }; draw(b); }, () => { watchRedraw = null; render('stocks'); });
  }

  /* the owner's cards. One or two stand side by side; more become a row to swipe: the finger scrolls it (the browser's own momentum),
     it settles on a card, the next one always shows at the edge, and the dots say where you are. Which cards, and in what order: accounts.js */
  let cardAt = null;                                                        // the card in front, kept when new data redraws the page
  function cardsRow(f, mt, m, unknown) {
    const A = window.ArnakAccounts, sum = {}, seen = {}; mt.forEach((t) => { const c = A.card(t.card); if (c) sum[c] = (sum[c] || 0) + t.amount; });
    txs().forEach((t) => { const c = A.card(t.card); if (c && !(seen[c] > t.date)) seen[c] = t.date; }); window.mnLost('spending', (t) => t.why !== 'bill').forEach((t) => { const c = A.card(t.card); if (c && !(seen[c] > t.date)) seen[c] = t.date; });
    const list = A.cards(window.ARNAK_ME, seen, window.MNH.shift(m, -12) + '-01'); if (!list.length) return;
    const many = list.length > 2, cw = el('div', 'm3-cards' + (many ? ' many' : '')), sec = section($t('common.myCards'), null, cw);
    const face = (c) => { const plain = () => { const p = el('span', 'm3-plain'); p.setAttribute('aria-hidden', 'true'); return p; }; if (!c.src) return plain(); const im = el('img'); im.src = c.src; im.alt = ''; im.draggable = false; im.onerror = () => im.replaceWith(plain()); return im; };
    const tiles = list.map((c) => {
      const b = el('button', 'm3-card m3-tap'); b.type = 'button';
      const lost = lostIn('spending', m, (t) => A.card(t.card) === c.id); b.append(face(c), el('div', 'nm', (many && c.name ? c.name + ' ' : '') + '•••• ' + c.id), el('b', 'n', txs().length && !unknown && (c.id in sum || !lost.length) ? ils(sum[c.id] || 0) : '—')); if (lost.length) b.append(el('small', 'm3-part', $t('common.partial')));
      b.onclick = () => { hap(); listSheet($t('phone.purchases'), $t('phone.card', { x: c.id, month: monthLong(m) }), mt.filter((t) => A.card(t.card) === c.id), { img: c.src, lost }); };
      cw.append(b); return b;
    });
    f.append(sec); if (!many) return;
    cw.setAttribute('role', 'group'); cw.setAttribute('aria-label', $t('phone.myCards', { n: list.length }));
    const dots = el('div', 'm3-dots'); dots.setAttribute('aria-hidden', 'true'); list.forEach(() => dots.append(el('i'))); sec.append(dots);
    let on = -1; const mark = (i) => { if (i === on) return; if (on >= 0) dots.children[on].classList.remove('on'); on = i; dots.children[i].classList.add('on'); };
    const step = () => (tiles[1].getBoundingClientRect().left - tiles[0].getBoundingClientRect().left) || 1;      // negative: the row runs from right to left
    /* half an amount can be read as another amount: a card that isn't fully in view is dimmed */
    const cut = () => { const r = tiles.map((t) => t.getBoundingClientRect()), w = cw.getBoundingClientRect(); tiles.forEach((t, i) => t.classList.toggle('cut', r[i].left < w.left - 24 || r[i].right > w.right + 24)); };
    let raf = 0; cw.addEventListener('scroll', () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; if (!cw.isConnected || !cw.clientWidth) return; const end = Math.abs(cw.scrollLeft) >= cw.scrollWidth - cw.clientWidth - 2, i = end ? list.length - 1 : Math.max(0, Math.min(list.length - 1, Math.round(cw.scrollLeft / step()))); mark(i); cardAt = list[i].id; cut(); }); }, { passive: true });
    const start = Math.max(0, list.findIndex((c) => c.id === cardAt)); mark(start); cw.__ready = () => { if (start) cw.scrollLeft = start * step(); cut(); };
  }

  R.bank = () => {
    const bn = one('bank_now'), top = one('bank_head'), mc = one('month_cmp');
    const f = document.createDocumentFragment(); if (!bn && !(D('bank') && D('transactions'))) return f;
    f.append(hero($t('common.accountBalance'), top ? ils(top.balance) : '—', [span('t', bn ? $t('phone.updated', { bank: M.bankName(), date: M.dayShort(bn.at) }) : top ? top.name : (window.ARNAK_ME || {}).bankName || ''), ...(top && top.partial ? [el('span', 'm3-part', $t('common.partial'))] : [])]));
    const other = (D('holdings') || []).filter((h) => h.kind === 'bank' && M.besides(h)); if (other.length) f.append(section($t(bn || (top && top.only) ? 'phone.otherAccounts' : 'phone.accounts'), null, grp(...other.map((h) => row({ name: h.name, sub: h.sub || '', value: ils(h.value), sm: true })))));
    const m = mc ? mc.month : new Date().toISOString().slice(0, 7);
    const mt = (D('spent_rows') || []).filter((t) => String(t.date).slice(0, 7) === m);          // purchases, and what left the bank directly
    const S = M.spentOf(m), onCards = mt.filter((t) => !t.direct), noneYet = S.unspent && txs().length > 0, cardsLost = lostIn('spending', m, (t) => t.tab !== 'Bank');          // rent that left the bank is on no card
    if (mc) f.append(section(monthLong(m), null, grp(incomeRow($t('phone.moneyIn'), mc, ''), row({ name: $t('phone.spentOnCards'), value: txs().length && !noneYet ? ils(window.mnTotal(onCards, cardsLost)) : '—', vsub: noneYet ? $t('common.noStatementYet') : txs().length ? '' : $t('common.noSpendingData'), ...partial(noneYet ? 0 : cardsLost.length || (S.spent_until ? 1 : 0)), sm: true, tap: () => listSheet($t('phone.purchases'), $t('phone.spentOnCardsIn', { month: monthLong(m) }), onCards, { lost: cardsLost }) }))));
    if (window.ArnakImportUI) f.append(window.ArnakImportUI.phone('bank'));          // here and not at the end: a month of purchases follows
    const by = {}; mt.forEach((t) => { by[t.category || 'Other'] = (by[t.category || 'Other'] || 0) + t.amount; });
    const cats = Object.entries(by).filter((x) => x[1] > 0).sort((a, b) => b[1] - a[1]); const ct = Object.values(by).reduce((s, x) => s + x, 0);
    if (cats.length) f.append(section($t('common.whereTheMoneyWent'), null, grp(...cats.map(([c, v]) => row({ logo: M.brand('', c), name: HE[c] || c, bar: v / cats[0][1], barColor: M.catColor(c), value: ils(v), vsub: M.part(v, ct, cats[0][1]), tap: () => listSheet($t('phone.purchases'), (HE[c] || c) + ' · ' + monthLong(m), mt.filter((t) => (t.category || 'Other') === c), { logo: M.brand('', c) }) })))));
    cardsRow(f, mt, m, noneYet);
    const list = mt.slice().sort((a, b) => String(b.date).localeCompare(String(a.date)));
    f.append(section($t('phone.purchasesIn', { month: monthLong(m) }), null, list.length ? dayGroups(list) : empty(lostIn('spending', m).length ? M.lostWords(lostIn('spending', m)) : $t(noneYet ? 'common.noStatementYet' : 'phone.noPurchasesThisMonth'))));
    return f;
  };

  R.year = () => {
    const ys = one('year_summary'), yc = D('year_cats') || [], tm = D('top_merchants') || [], ym = D('year_months') || [];
    const f = document.createDocumentFragment(); if (!ys) return f;
    const months = new Set(ym.map((r) => r.month)); const inYear = (D('spent_rows') || []).filter((t) => months.has(String(t.date).slice(0, 7))), some = txs().length || inYear.length, late = M.spentIn(ym.map((r) => r.month));
    const n = window.mnLost('spending', (t) => months.has(t.date.slice(0, 7)));
    f.append(hero($t('phone.spendingLast12Months'), some && (inYear.length || !n.length) ? ils(ys.total) : '—', [span('t', some ? (ys.avg_everyday == null ? '' : $t('phone.withoutTripsAndSubscriptionsA', { amount: ils(ys.avg_everyday) })) : n.length ? '' : $t('common.noSpendingData'))])); { const why = [n.length ? M.lostWords(n) : '', late].filter(Boolean).join(' · '); if (why) f.append(el('div', 'm3-part', why)); }
    const bar = el('div', 'm3-mix'); yc.forEach((c) => { const s = el('i'); s.style.flex = c.total + ' 1 0'; s.style.background = M.catColor(c.category); bar.append(s); }); f.append(bar);
    f.append(section($t('phone.byCategory'), null, grp(...yc.map((c) => row({ logo: M.brand('', c.category), name: HE[c.category] || c.category, bar: c.total / (yc[0].total || 1), barColor: M.catColor(c.category), value: ils(c.total), vsub: M.part(c.total, ys.total, yc[0].total),
      tap: () => listSheet($t('phone.purchases'), HE[c.category] || c.category, inYear.filter((t) => (t.category || 'Other') === c.category), { logo: M.brand('', c.category), byMonth: true, sub: $t('phone.12Months') }) })))));
    f.append(section($t('common.whereYouSpentTheMost'), null, grp(...tm.slice(0, 6).map((t) => row({ logo: M.brand(t.merchant, t.category), name: t.merchant, sub: $t('phone.text3', { category: (HE[t.category] || t.category), n: t.count }), value: ils(t.total),
      tap: () => listSheet($t('phone.purchases'), t.merchant, inYear.filter((x) => window.mnMerchant(x.merchant)[0] === window.mnMerchant(t.merchant)[0]), { logo: M.brand(t.merchant, t.category), byMonth: true }) })))));
    return f;
  };

  function subRow(b) {
    return row({ logo: M.brand(b.service, 'Subscriptions'), name: b.service.replace(/\s*\(.*\)/, ''), sub: M.isDay(b.next_renewal) ? $t('common.renews', { date: M.dayHe(b.next_renewal) }) : $t('common.renews2'), value: ils(b.price, 1), vsub: M.every(b), tap: () => subSheet(b) });
  }
  function subSheet(b) {
    const raw = (D('subscriptions') || []).find((r) => r.Service === b.service) || {};
    openSheet('', (bd) => {
      sheetHero(bd, b.service.replace(/\s*\(.*\)/, ''), ils(b.price, 1), b.price == null ? '' : window.mnEvery(b.billing) === 12 ? $t('common.perYear') : window.mnEvery(b.billing) === 1 ? $t('phone.perMonth') : M.every(b), M.brand(b.service, 'Subscriptions'));
      bd.append(kv([[$t('phone.nextRenewal'), M.dayHe(b.next_renewal)], [$t('phone.billing'), M.every(b)], [$t('phone.aMonth'), ils(b.per_month, 1)], [$t('phone.status'), b.status === 'Active' ? $t('phone.active') : b.status]]));
      if (raw.Note) { const n = el('p', 'm3-note', String(raw.Note)); bd.append(n); }
    });
  }
  R.subs = () => {
    const s = one('subs_summary'), bills = D('bills') || []; const f = document.createDocumentFragment(); if (!s) return f;
    f.append(hero($t('common.subscriptionsPerMonth'), ils(s.per_month, 1), [span('t', $t('phone.aYearActive', { amount: ils(s.per_year), x: s.active }))])); if (s.missing) f.append(el('div', 'm3-part', M.unknown(s)));
    f.append(section($t('common.youPay'), null, bills.length ? grp(...bills.map(subRow)) : empty($t('phone.noSubscriptions'))));
    const all = D('subscriptions') || [], ST = { 'Family plan': $t('common.familyPlan'), Included: $t('common.includedInIcloud'), Free: $t('common.free'), Ended: $t('common.ended') };
    const doubt = all.filter((s) => window.mnPays(s.status) === 'unclear'), what = (b) => row({ logo: M.brand(b.service, 'Subscriptions'), name: b.service.replace(/\s*\(.*\)/, ''), sub: b.status || '—', value: ils(b.price, 1), vsub: M.every(b), tap: () => subSheet(b) }); if (doubt.length) f.append(section($t('common.statusUnclear'), null, grp(...doubt.map(what))));
    const free = (b) => row({ logo: M.brand(b.service, 'Subscriptions'), name: b.service.replace(/\s*\(.*\)/, ''), sub: ST[b.status] || b.status, value: '—', vsub: $t('common.notPaidByYou'), tap: () => subSheet(b) });
    const fam = all.filter((s) => window.mnPays(s.status) === 'free'), ended = all.filter((s) => window.mnPays(s.status) === 'ended');
    if (fam.length) f.append(section($t('common.familyIncludedOrFree'), null, grp(...fam.map(free))));
    if (ended.length) f.append(section($t('common.ended2'), null, grp(...ended.map(free))));
    return f;
  };
  R.ins = () => {
    const s = one('ins_summary'), rows = (D('insurance') || []).filter((r) => r.policy && r.policy !== 'Total'); const f = document.createDocumentFragment(); if (!s) return f;
    f.append(hero($t('common.insurancePerMonth'), ils(s.per_month), [span('t', $t('phone.aYear', { amount: ils(s.per_year), x: s.policies }))])); if (s.missing) f.append(el('div', 'm3-part', M.unknown(s)));
    const nm = (r) => (String(r.policy).match(/\(([^)]+)\)/) || [])[1] || r.policy;
    if (!rows.length) f.append(empty($t('phone.noInsurance'))); else f.append(section($t('phone.policies'), null, grp(...rows.map((r) => row({ logo: M.brand('', 'Health'), name: nm(r), sub: M.isDay(r.updated) ? $t('phone.updated2', { date: M.dayHe(r.updated) }) : '', value: ils(r.per_month), vsub: $t('common.perMonth'),
      tap: () => openSheet('', (b) => { sheetHero(b, nm(r), ils(r.per_month), $t('common.perMonth'), M.brand('', 'Health')); b.append(kv([[$t('phone.source'), r.source], [$t('common.updated'), M.dayHe(String(r.updated))]])); if (r.note) b.append(el('p', 'm3-note', String(r.note))); }) })))));
    return f;
  };
  R.pension = () => {
    const s = one('pension_sum'), rows = D('pension_rows') || []; const f = document.createDocumentFragment(); if (!s) return f;
    f.append(hero($t('common.pensionAndLongTermSavings'), rows.length ? ils(s.total) : '—', M.isDay(s.updated) ? [span('t', $t('phone.updated2', { date: M.dayHe(s.updated) }))] : [])); if (s.missing) f.append(el('div', 'm3-part', $t('phone.partialMissing', { x: s.missing.join(', ') })));
    const NM = (r) => (r.key === 'study' ? $t('phone.studyFund') : r.name);
    const ph = (D('pension_history') || []).filter((p) => p.value != null);
    if (ph.length >= 2) {
      const lastP = ph[ph.length - 1], gain = (p) => p.value - (p.deposited || 0);
      const cap = el('div', 'm3-delta'), fmtM = $d({ month: 'long', year: 'numeric', timeZone: 'UTC' });
      const say = (p) => { const g = gain(p); cap.replaceChildren(span(g >= 0 ? 'p' : 'm', (g >= 0 ? '+' : '−') + ils(Math.abs(g))), span('t', (p === lastP ? $t('phone.aboveWhatWasPaidIn') : ' · ' + fmtM.format(new Date(p.date + 'T00:00:00Z')) + ' · ' + ils(p.value)))); };
      say(lastP);
      const wrap = el('div'); wrap.append(cap, lineChart(ph.map((p) => ({ v: p.value })), gain(lastP) >= 0, (i) => say(i == null ? lastP : ph[i])));
      f.append(section(rows.some((r) => r.key === 'harel') ? $t('common.harelPensionOverTime') : $t('phone.pensionOverTime'), null, wrap));
    }
    if (!rows.length) f.append(empty($t('phone.noPensionOrSavings'))); else f.append(section($t('phone.accounts'), null, grp(...rows.map((r) => row({ logo: M.brand(r.account), name: NM(r), sub: r.yearly != null ? $t('phone.returnPct', { num: (r.yearly * 100).toFixed(1), num2: (r.fee == null ? '' : $t('phone.feePct', { num: (r.fee * 100).toFixed(2) })) }) : (r.inactive ? $t('phone.inactive') : $t('phone.active')), value: ils(r.value), vsub: r.inactive ? $t('phone.inactive') : '',
      tap: () => { if (r.key === 'harel' && window.mnOpen) { window.mnOpen(r.key); return; }
        openSheet('', (b) => { sheetHero(b, NM(r), ils(r.value), r.own ? M.typeName(r.type) : r.inactive ? $t('phone.inactiveNoContributions') : $t('phone.active'), M.brand(r.account)); b.append(kv([[$t('common.yearlyReturn'), r.yearly != null ? (r.yearly * 100).toFixed(2) + '%' : '—'], [$t('common.feeOnBalance'), r.fee != null ? (r.fee * 100).toFixed(2) + '%' : '—'], [$t('common.updated'), M.dayHe(r.updated)]])); }); } })))));
    return f;
  };

  /* ---------- Ask Arnak on the phone: small round button in the page corner (option B) ---------- */
  function addAskBtn(b) {
    const api = window.akApi; if (!api || !api.ready()) return;
    const src = document.querySelector('.ak-fab .ak-ico'); const btn = el('button', 'm3-askbtn'); btn.type = 'button'; btn.setAttribute('aria-label', $t('common.askArnak'));
    if (src) btn.append(src.cloneNode(true)); btn.onclick = () => { hap(); api.open(); }; b.prepend(btn);
  }
  { const fab = document.querySelector('.ak-fab'); if (fab) new MutationObserver(() => renderCur()).observe(fab, { attributes: true, attributeFilter: ['hidden'] }); }
  /* opening line built from his own numbers (research: Cleo, Gemini) */
  window.m3AskHello = () => {
    if (!phone.matches) return null;
    const mc = one('month_cmp'), due = (D('due') || []).find((p) => p.date >= $today());
    const h = el('div', 'ak-hello'); h.append(el('div', 'hi', $t('phone.hi', { name: window.ARNAK_ME.firstName })));
    if (!mc || mc.expense == null) return h;
    const mt = txs().filter((t) => String(t.date).slice(0, 7) === mc.month && t.category !== 'Investing');
    const by = {}; mt.forEach((t) => { by[t.category || 'Other'] = (by[t.category || 'Other'] || 0) + t.amount; });
    const top = Object.entries(by).sort((a, b) => b[1] - a[1])[0];
    const ins = el('div', 'ins'); const B = (t) => el('b', '', t);
    ins.append(document.createTextNode($t('phone.inYouSpent', { month: monthLong(mc.month) })), B(ils(mc.expense))); if (mc.missing_out) ins.append(document.createTextNode(' (' + $t('common.partial') + ')'));
    if (mc.expense_change != null && !mc.covered && isFinite(mc.expense_change)) { const down = mc.expense_change < 0; ins.append(document.createTextNode(', '), el('span', down ? 'g' : 'r', Math.round(Math.abs(mc.expense_change) * 100) + '% ' + (down ? $t('phone.less') : $t('phone.more'))), document.createTextNode(mc.through_day ? $t('phone.thanByTheSameDay', { month: monthLong(mc.prev_month) }) : $t('phone.thanIn', { month: monthLong(mc.prev_month) }))); }
    ins.append(document.createTextNode('.'));
    if (top) ins.append(document.createTextNode($t('phone.mostOfItWentOn')), B(HE[top[0]] || top[0]), document.createTextNode(' (' + ils(top[1]) + ').'));
    if (due) ins.append(document.createTextNode($t('phone.nextPayment')), B(due.what.replace(/\s*\(.*\)/, '')), document.createTextNode($t('phone.on', { date: M.dayShort(due.date) })));
    h.append(ins); return h;
  };
  /* short questions that fit the page he is on (research: Otter, Origin) */
  const topHeld = (qs) => { const h = (D('holdings') || []).filter((x) => x.excellence && !x.cash && x.value > 0).sort((a, b) => b.value - a.value).map((x) => x.symbol || x.name); return qs.map((q, i) => (q && h.length ? q.replace('%s', h[Math.min(i, h.length - 1)]) : null)).filter(Boolean); };
  window.m3AskSugs = () => {
    if (!phone.matches) return null;
    const P = {
      summary: [$t('phone.whyDidMySpendingDrop'), $t('phone.whatShouldIExpectNext'), $t('phone.sumUpMyWeek'), $t('phone.howCanISave500')],
      stocks: [$t('phone.howAmIDoingAgainst'), ...topHeld([$t('phone.howIsPctSDoing')]), $t('phone.howMuchHaveIMade'), ...topHeld([null, $t('phone.whatsNewWithPctS')])],
      bank: [$t('phone.whereDidTheMoneyGo'), $t('phone.whatPaymentsAreComingUp'), $t('phone.whereDidMyIncomeCome'), $t('phone.doAnyChargesLookOdd')],
      year: [$t('phone.howDoICutMy'), $t('phone.whichMonthCostTheMost'), $t('phone.whatDoISpendIn'), $t('phone.whatAmIWastingMoney')],
      subs: [$t('phone.whichSubscriptionsCouldICancel'), $t('phone.whenIsTheNextCharge'), $t('phone.whatDoMySubscriptionsCost')],
      ins: [$t('phone.amIPayingTooMuch'), $t('phone.whatDoesMyInsuranceCover')],
      pension: [$t('phone.areMyFundFeesHigh'), $t('phone.howMuchPensionWillI'), $t('phone.whatShouldIDoWith')],
    };
    return P[cur()] || P.summary;
  };
  /* swipe the sheet's top down to close it */
  { let y0 = null; const tp = document.querySelector('.ak-top'), x = document.querySelector('.ak-x');
    if (tp && x) { tp.addEventListener('touchstart', (e) => { y0 = e.touches[0].clientY; }, { passive: true }); tp.addEventListener('touchend', (e) => { if (phone.matches && y0 != null && e.changedTouches[0].clientY - y0 > 60) x.click(); y0 = null; }); } }

  /* mount + render */
  const boxes = {};
  let stocksUp = true;
  function render(id) {
    if (!phone.matches || (!R[id] && !window.Arnak.own(id))) return;
    const page = document.getElementById(id); if (!page) return;
    let b = boxes[id]; if (!b) { b = boxes[id] = el('div', 'm3'); page.prepend(b); }
    try { const frag = R[id] ? R[id]() : document.createDocumentFragment(); frag.append(window.ArnakImportUI && id !== 'bank' ? window.ArnakImportUI.phone(id) : '', window.Arnak.phone(id)); b.replaceChildren(frag); { const c = b.querySelector('.m3-cards.many'); if (c && c.__ready) c.__ready(); } addAskBtn(b); b.style.setProperty('--glow', id === 'stocks' ? (stocksUp ? '61,214,140' : '255,107,107') : (NAV.get(id).glow || NAV.GLOW)); } catch (e) { console.warn('[arnak phone] ' + id, e); }
  }
  const renderCur = () => render(cur());

  /* More tab: profile, alerts, and the other pages */
  const side = document.querySelector('.mn-side');
  const more = el('button', 'mn-nav m3-more'); more.type = 'button'; more.setAttribute('aria-haspopup', 'dialog');
  more.innerHTML = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><circle cx="5.5" cy="12" r="1"></circle><circle cx="12" cy="12" r="1"></circle><circle cx="18.5" cy="12" r="1"></circle></svg>' + $t('common.more') + '<i class="m3-badge" hidden></i>';
  if (side) side.append(more);
  document.querySelector('.mn').append(sheet);
  const AL = window.ArnakAlerts, alertCount = () => AL.unread().length;
  const paintBadge = () => { const n = alertCount(), l = !n && AL.late() > 0, bd = more.querySelector('.m3-badge'); bd.hidden = !n && !l; bd.classList.toggle('late', l); bd.textContent = n > 9 ? '9+' : String(n || ''); };
  AL.onChange(paintBadge);
  /* alerts in their own bottom sheet: the same list as the computer's (alerts.js) */
  const alertsSheet = () => openSheet($t('common.alerts'), (b) => b.replaceChildren(AL.view()), settle);
  /* closed without going anywhere: the bar marks the current page again */
  function settle() { if (phone.matches) document.dispatchEvent(new CustomEvent('mn:go', { detail: cur() })); }
  function moreSheet() {
    openSheet('', (b) => {
      const me = el('div', 'm3-me'); const av = document.querySelector('.mn-who .mn-av'); if (av) me.append(av.cloneNode(true));
      const t = el('div', 'tx'); t.append(el('div', 'nm', window.ARNAK_ME.name), el('div', 'sb', window.ARNAK_ME.email)); me.append(t); if (window.ArnakSettingsUI.kit.pages.setup) { t.append(el('div', 'ed', window.ARNAK_SETUP_TEXT[window.ArnakText.lang].editMe)); me.append(el('i', 'st-go')); me.setAttribute('role', 'button'); me.tabIndex = 0; me.onclick = () => { hap(); window.ArnakSettingsUI.phone('setup', true); }; me.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); me.click(); } }; } b.append(me);
      const n = alertCount(); const bellIc = el('span', 'ic'); const bs = document.querySelector('#bell svg'); if (bs) bellIc.append(bs.cloneNode(true));
      const ar = row({ logo: bellIc, name: $t('common.alerts'), value: n ? String(n) : '', vcls: n ? 'm3-cnt' : '', tap: () => alertsSheet() });
      const rows = extra().map((id) => {
        const ic = el('span', 'ic'); const sv = document.querySelector('#nav-' + id + ' svg'); if (sv) ic.append(sv.cloneNode(true));
        const val = NAV.get(id).value, v = val ? val(one, ils) : '';
        return row({ logo: ic, name: NAV.get(id).name, value: v, vcls: 'mut', tap: () => { closeSheet(); go(id); } });
      });
      const hn = window.mnHealth ? window.mnHealth.count() : 0, hl = window.mnHealth ? window.mnHealth.level() : 0;
      const hic = el('span', 'ic'); const gs = document.querySelector('#gear svg'); if (gs) hic.append(gs.cloneNode(true));
      const hr = row({ logo: hic, name: $t('common.settings'), value: hn ? $t('phone.toReview', { x: hn }) : '', vcls: hn ? 'm3-hst l' + hl : 'mut', tap: () => window.ArnakSettingsUI.phone() });
      const ed = el('button', 'm3-edit', $t('phone.editTabBar')); ed.type = 'button'; ed.onclick = () => { hap(); window.ArnakSettingsUI.phone('nav', true); }; const im = window.ArnakImportUI.can() ? row({ logo: Object.assign(el('span', 'ic'), { innerHTML: window.ArnakImportUI.icon }), name: window.ArnakImportUI.title(), value: '', tap: () => window.ArnakImportUI.enter() }) : null, xi = el('span', 'ic'), xs = document.querySelector('#nav-explore svg'); if (xs) xi.append(xs.cloneNode(true)); const xr = row({ logo: xi, name: $t('explore.menu'), value: '', tap: () => { closeSheet(); go('explore'); } }); b.append(grp(...[ar, im, xr, hr].filter(Boolean)), ...(rows.length ? [grp(...rows)] : []), ed);
    }, settle);
  }
  more.addEventListener('click', moreSheet);
  if (side) side.addEventListener('click', (e) => { if (phone.matches && e.target.closest('.mn-nav')) hap(); }, true);

  window.addEventListener('mn:go', (e) => {
    const id = e.detail;
    const inMore = id === 'explore' || extra().includes(id); more.classList.toggle('on', inMore); more.setAttribute('aria-current', inMore ? 'page' : 'false');
    if (!NAV.onPhone(id) && phone.matches) { setTimeout(() => go('summary'), 0); return; }
    closeSheet();
    setTimeout(() => render(id), 0);
  }, true);
  if (!NAV.onPhone(cur()) && phone.matches) go('summary');
  dash.onData(() => { paintBadge(); if (phone.matches) { renderCur(); if (watchRedraw) watchRedraw(); } });
  phone.addEventListener('change', renderCur);
  document.addEventListener('mn:settings', (e) => { if (e.detail === 'inv.range') RANGE = window.ArnakSettings.get('inv.range'); if (/^(inv|sim)/.test(e.detail)) renderCur(); });
  paintBadge();
})();

;
/* Arnak · performance screens (Stage C). The numbers come ready from perf-model.js; this file only draws them.
   Desktop and phone share the pieces at the top and nothing else: each has its own layout and its own amount of detail.
   Computer: "השוואה" in the investments chart + the "פירוט" window. Phone: the gain line opens the profit sheet, the "מול …" row opens the comparison. */
(function () {
  'use strict';
  const M = window.MN, el = M.el, IV = window.ArnakInvest, PM = window.ArnakPerfModel, MINE = '#EE5F1E';
  const LOOK = {
    hedged: { name: $t('performance.sP500Hedged'), full: $t('performance.sP500IndexFund'), color: '#C9CBCF' },
    CSPX: { name: 'S&P 500', full: $t('performance.sP500InDollars'), color: '#5B8DEF' },
    CNDX: { name: $t('performance.nasdaq100'), full: $t('performance.nasdaq100InDollarsUnhedged'), color: '#4FC3D9' },
    IWDA: { name: 'MSCI World', full: $t('performance.stocksFromTheWholeDeveloped'), color: '#F2C14E' },
    TA125: { name: $t('performance.ta125'), full: $t('performance.ta125IndexFundIn'), color: '#B08CF2' },
  }, SHORT = { hedged: $t('performance.sPHedged'), TA125: $t('performance.ta125'), CSPX: 'S&P 500', CNDX: $t('performance.nasdaq'), IWDA: $t('performance.world') }, FUNDS = PM.FUNDS.map((f) => ({ ...f, ...LOOK[f.key] }));
  /* a Tel Aviv fund is offered only when the sheet has prices for it */
  const shown = () => FUNDS.filter((f) => !f.local || (prep && prep.prices[f.key]));
  const phone = matchMedia('(max-width:640px)'), still = matchMedia('(prefers-reduced-motion:reduce)');
  const S = { fund: window.ArnakSettings.get('inv.fund'), unit: window.ArnakSettings.get('inv.unit'), multi: new Set(FUNDS.map((f) => f.key)), yearly: false, open: {} };
  const data = (id) => { const d = dash.data(id); return d.status === 'ok' ? d.data : null; };
  const iso = (t) => t.toISOString().slice(0, 10), T = (d) => new Date(d + 'T00:00:00Z');
  const ils = (v) => window.ArnakText.sign + Math.round(Math.abs(v)).toLocaleString('en-US'), wrap = (s) => '\u2066' + s + '\u2069';
  const sg = (v) => (Math.round(v) > 0 ? '+' : Math.round(v) < 0 ? '−' : ''), sIls = (v) => wrap(sg(v) + ils(v));
  const pct = (v, d = 1) => (v == null ? '—' : wrap((v >= 0.0005 ? '+' : v <= -0.0005 ? '−' : '') + Math.abs(v * 100).toFixed(d) + '%'));
  const cls = (v) => (v > 0 ? 'px-up' : v < 0 ? 'px-dn' : '');
  const dayHe = (d) => $d({ day: 'numeric', month: 'short', year: '2-digit', timeZone: 'UTC' }).format(T(d));
  const fundOf = (k) => FUNDS.find((f) => f.key === k), tidy = IV.tidy;
  const btn = (c, t, f) => { const b = el('button', c, t); b.type = 'button'; b.onclick = f; return b; };
  const mine = () => window.MN_VIEW || (window.MN_VIEW = {}), range = () => mine().range || '1y';
  const rgName = (k) => (k === 'all' ? window.mnAllLabel() : (window.MN_RANGES.find((r) => r[0] === k) || [])[1]);

  /* ---------- the model for one range; worked out again only when the data changed ---------- */
  const IDS = ['pf_line', 'ledger', 'market', 'st_positions', 'live_prices']; let prep = null, seen = [], memo = {};
  function model(rg) {
    const d = IDS.map(data), extra = ['quotes', 'registry', 'portfolio', 'fund_prices'].map(data); if (d.some((x) => !x) || d[0].length < 2 || !d[1].length || !d[2].length || !d[3].length) return null;
    const all = d.concat(extra); if (all.some((x, i) => x !== seen[i])) { seen = all; memo = {}; prep = PM.prepare({ ledger: d[1], market: d[2], statements: d[3], live: d[4], quotes: extra[0] || [], registry: extra[1] || [], portfolio: (extra[2] || [])[0], funds: extra[3] || [], settings: window.ArnakSettings.compare(), today: $today() }); if (!shown().some((f) => f.key === S.fund)) S.fund = 'hedged'; }
    const key = rg + (mine().allOld ? '-old' : ''); if (key in memo) return memo[key];
    const w = window.mnPfWin(d[0], rg), by = new Map(d[0].map((r) => [String(r.date).slice(0, 10), { date: String(r.date).slice(0, 10), value: r.vj != null ? r.vj : r.value }]));      // each deposit on its own day; one value per day
    return (memo[key] = PM.range(prep, { from: iso(w.base.t), to: iso(w.last.t), start: w.base.v, end: w.last.v, gain: w.gain, pct: w.pct, approx: w.approx, vals: w.vals, flows: w.dep.map((x) => ({ date: iso(x.t), amount: x.a, status: 'verified' })), line: [...by.values()].sort((a, b) => (a.date < b.date ? -1 : 1)) }));
  }
  const ret = (W, x) => (x == null ? null : S.yearly && W.long ? IV.annual(x, W.from, W.to) : x);
  const of = (W, k) => W.funds[k];

  /* ---------- small movements: the selection slides, a changed figure settles in. Off when the device asks for less motion ---------- */
  const was = {};
  function seg(key, label, items, cur, pick) {
    const s = el('div', 'mn-seg px-seg'); s.setAttribute('role', 'group'); s.setAttribute('aria-label', label); let on = null;
    for (const [v, t, name] of items) { const b = btn(v === cur ? 'on' : '', t, () => { if (v !== cur) pick(v); }); b.setAttribute('aria-pressed', String(v === cur)); if (name) b.setAttribute('aria-label', name); if (v === cur) on = b; s.append(b); }
    const old = was[key]; requestAnimationFrame(() => { if (!s.isConnected || !on.offsetWidth) return; was[key] = { cur, x: on.offsetLeft, w: on.offsetWidth }; if (old && old.cur !== cur && !still.matches && on.animate) try { on.animate([{ transform: 'translateX(' + (old.x - on.offsetLeft) + 'px)', width: old.w + 'px' }, { transform: 'none', width: on.offsetWidth + 'px' }], { duration: 200, easing: 'cubic-bezier(.23,1,.32,1)', pseudoElement: '::before' }); } catch (e) {} });
    return s;
  }
  function settle(node, key) { const t = node.textContent, old = was[key]; was[key] = t; if (old != null && old !== t && !still.matches && node.animate) node.animate([{ opacity: 0.35, transform: 'translateY(4px)' }, { opacity: 1, transform: 'none' }], { duration: 180, easing: 'cubic-bezier(.23,1,.32,1)' }); return node; }

  /* ---------- words ---------- */
  const EXPLAIN = {
    gain: () => $t('performance.todaysValueLessWhatWas'),
    mine: () => $t('performance.thePaceYourMoneyGrew'),
    perf: () => $t('performance.howMuchTheInvestmentsThemselves'),
    sold: (W, c) => $t('performance.whatYouWouldHaveLeft', { x: W.taxRate * 100, amount: ils(tidy(W.sold.tax)), amount2: ils(tidy(c.openTax)) }),
    twr: (W) => $t('performance.howMuchTheInvestmentsThemselves2', { x: (W.approx ? $t('performance.theReturnIsEstimatedThe') : '') }),
  };
  function rules(W, key) {
    const f = fundOf(key), c = of(W, key), C = c.costs, q = (x) => +(x * 100).toFixed(2) + '%', known = f.hedged || f.local ? C.sell != null : C.fx != null || C.trade != null;
    const usual = f.hedged || f.local ? $t('performance.sell', { x: q(C.sell || 0), x2: (C.buy ? $t('performance.buy', { x: q(C.buy) }) : $t('performance.buyingIsFree')) }) : [C.fx != null ? $t('performance.conversionPct', { num: (C.fx * 100).toFixed(1) }) : '', C.trade != null ? $t('performance.perTrade', { num: +C.trade.toFixed(1) }) : ''].filter(Boolean).join($t('common.and'));
    return [
      [$t('performance.depositsAndWithdrawals'), $t('performance.theSameAmountsOnBoth')],
      [$t('common.tax'), $t('performance.portfolioYourTaxIsntCharged', { amount: (W.tax > 0.5 ? $t('performance.actuallyPaid', { amount: ils(W.tax) }) : $t('performance.noTaxPaid')), x: W.taxRate * 100, amount2: (tidy(c.fundTax) ? ', ' + ils(tidy(c.fundTax)) : '') })],
      [$t('performance.futureTax'), $t('performance.profitNotYetRealizedTax', { x: (c.sold ? $t('performance.itsEffectIsShownUnder') : '') })],
      [$t('performance.feesAndConversion'), $t('performance.portfolioAlreadyInItsValue', { amount: (known ? $t('performance.fundBasedOn', { x: (C.from === 'settings' ? $t('performance.yourSettings') : $t('performance.whatYouUsuallyPay')), x2: usual, amount: (tidy(c.cost) ? $t('performance.overThePeriod', { amount: ils(tidy(c.cost)) }) : '') }) : $t('performance.fundNotCountedThereArent')) })],
      [$t('common.fee'), $t('performance.aYearAlreadyInThe', { x: q(f.fee) })],
      [$t('common.dividends'), $t('performance.theFundReinvestsThemThe')],
      [$t('performance.currency'), f.local ? $t('performance.israeliStocksInShekelsNo') : f.hedged ? $t('performance.hedgedMovesInTheDollar') : $t('performance.exposedToTheDollarAt')],
      [$t('performance.prices'), f.local ? $t('performance.dailyCloseOnTheTel') : f.hedged ? $t('performance.exactInEachMonthlyStatement') : $t('performance.dailyCloseInLondonOver')],
      [$t('common.accuracy'), $t('performance.fundAmountsAreRoundedBecause')],
    ];
  }

  /* ---------- shared pieces ---------- */
  function metric(W, key, name, value, c, sub, arg) {
    const box = el('div', 'px-met'), b = btn('px-met-b', null, () => { S.open[key] = !S.open[key]; sync(); if (phone.matches && K()) K().hap(); }), sync = () => { b.setAttribute('aria-expanded', String(!!S.open[key])); box.classList.toggle('open', !!S.open[key]); };
    const v = el('span', 'px-met-v'); v.append(el('b', 'n ' + (c || ''), value)); if (sub) v.append(el('small', '', sub)); b.append(el('span', 'px-met-n', name), v, el('i', 'px-car')); const x = el('div', 'px-exp'); x.append(el('p', '', EXPLAIN[key](W, arg))); box.append(b, x); sync(); return box;
  }
  function metrics(W, keys) {
    const g = el('div', 'px-mets'), x = W.xirr && W.xirr.period, A = { gain: () => metric(W, 'gain', $t('common.profit'), sIls(W.gain), cls(W.gain)), mine: () => metric(W, 'mine', $t('performance.yourReturn'), pct(ret(W, x)), cls(x)), twr: () => metric(W, 'twr', $t('performance.investmentPerformance'), pct(ret(W, W.twr)), cls(W.twr)) };
    for (const k of keys) g.append(A[k]()); return g;
  }
  const yearSeg = (W, redraw) => (W.long ? seg('year', $t('performance.return'), [[false, $t('performance.total')], [true, $t('performance.perYear')]], S.yearly, (v) => { S.yearly = v; redraw(); }) : null);
  /* the other two questions about the same fund: the investments alone before tax, and what would be left after selling everything */
  function views(W) {
    const c = of(W, S.fund), g = el('div', 'px-mets px-views'); if (!c) return g;
    if (c.perf != null && W.twrBefore != null) g.append(metric(W, 'perf', $t('performance.performanceBeforeTax'), pct(ret(W, W.twrBefore)), cls(W.twrBefore), $t('performance.vs', { pct: pct(ret(W, c.perf)) })));
    if (c.sold) g.append(metric(W, 'sold', $t('performance.ifEverythingIsSoldToday'), sIls(tidy(c.sold.diff)), cls(tidy(c.sold.diff)), null, c));
    return g;
  }
  function bridge(W) {
    const put = Math.max(0, W.start + W.in - W.out), top = Math.max(put, W.end) || 1, g = el('div', 'px-br');
    const bar = (name, v, parts) => { const r = el('div', 'px-br-r'), t = el('div', 'px-br-t'); t.append(el('span', '', name), el('b', 'n', ils(v))); const tr = el('div', 'px-br-b'); for (const [x, c] of parts) { const i = el('i', c); i.style.width = Math.max(0, x) / top * 100 + '%'; tr.append(i); } r.append(t, tr); return r; };
    g.append(bar($t('performance.moneyInvested'), put, [[W.start, 'a'], [W.in - W.out, 'b']]), bar($t('performance.valueToday'), W.end, W.gain >= 0 ? [[Math.min(put, W.end), 'a b2'], [W.gain, 'up']] : [[W.end, 'a b2'], [-W.gain, 'dn']]));
    const l = el('div', 'px-br-l'), it = (t, v) => { const s = el('span'); s.append(t + ' ', el('b', 'n', v)); l.append(s); };
    it($t('performance.atTheStart'), ils(W.start)); if (W.in) it($t('performance.deposits'), sIls(W.in)); if (W.out) it($t('performance.withdrawals'), sIls(-W.out)); it(W.gain >= 0 ? $t('common.profit') : $t('performance.loss'), sIls(W.gain)); g.append(l); return g;
  }
  const whence = (W) => $t('performance.whereTheCameFrom', { x: (W.gain < 0 ? $t('performance.loss2') : $t('performance.profit')) });
  function parts(W, max) {
    const g = el('div', 'px-parts'), C = W.parts, rows = C.parts.map((p) => ({ n: W.name(p), v: p.gain, s: [p.closed ? $t('performance.sold') : '', p.dividends >= 0.5 ? $t('performance.inclDividends', { amount: ils(p.dividends) }) : '', p.gain == null ? $t('performance.noPriceForThisPeriod') : ''].filter(Boolean).join(' · ') }));
    if (Math.abs(C.tax) >= 0.5) rows.push({ n: $t('performance.taxPaid'), v: C.tax }); if (Math.abs(C.fees) >= 0.5) rows.push({ n: $t('common.fees'), v: C.fees }); if (Math.abs(C.rest) >= 0.5) rows.push({ n: C.partial ? $t('performance.cashConversionsAndGaps') : W.startEstimated ? $t('performance.cashConversionsAndEstimateDifferences') : $t('performance.cashAndConversions'), v: C.rest });
    if (!rows.length) g.append(el('p', 'px-none', $t('performance.noChangeInThisPeriod'))); g.total = rows.length; const m = Math.max(...rows.map((r) => Math.abs(r.v || 0)), 1);
    const top = max ? [...rows].sort((x, y) => Math.abs(y.v || 0) - Math.abs(x.v || 0)).slice(0, max) : rows; /* the biggest effects, whichever way they went */
    for (const r of rows.filter((x) => top.includes(x))) { const d = el('div', 'px-part'), h = el('div', 'px-part-h'), t = el('div', 'px-part-n'); t.append(el('span', '', r.n)); if (r.s) t.append(el('small', '', r.s)); h.append(t, el('b', 'n ' + cls(r.v), r.v == null ? '—' : sIls(r.v))); d.append(h); if (r.v != null) { const b = el('div', 'px-part-b'), i = el('i', r.v >= 0 ? 'up' : 'dn'); i.style.width = Math.max(0.6, Math.abs(r.v) / m * 50) + '%'; b.append(i); d.append(b); } g.append(d); }
    return g;
  }
  /* why a holding's profit here isn't the one in the holdings table; the example is the holding with the biggest gap */
  function partsWhy(W) {
    const d = el('details', 'px-rules'); d.open = !!S.open.why; d.ontoggle = () => { S.open.why = d.open; }; d.append(el('summary', '', $t('performance.whyThisDiffersFromThe')));
    const x = W.parts.parts.filter((p) => p.gain != null && W.held[p.code] != null).sort((a, b) => Math.abs(b.gain - W.held[b.code]) - Math.abs(a.gain - W.held[a.code]))[0], g = el('dl');
    for (const [a, b] of [[$t('performance.here'), $t('performance.whatEachSecurityAddedTo')], [$t('performance.inTheHoldingsTable'), $t('performance.profitSinceYouBoughtOnly')],
      ...(x && Math.abs(x.gain - W.held[x.code]) >= 1 ? [[$t('performance.example'), $t('performance.hereInTheTable', { name: W.name(x), amount: sIls(x.gain), amount2: sIls(W.held[x.code]) })]] : [])]) g.append(el('dt', '', a), el('dd', '', b)); d.append(g); return d;
  }
  function rulesBox(W, key) {
    const d = el('details', 'px-rules'); d.open = !!S.open.rules; d.ontoggle = () => { S.open.rules = d.open; }; d.append(el('summary', '', $t('performance.howThisIsCalculated')));
    const g = el('dl'); for (const [a, b] of rules(W, key)) g.append(el('dt', '', a), el('dd', '', b)); d.append(g); return d;
  }
  /* the portfolio and every fund, highest first; choosing a fund changes the explanation under it */
  function table(W, pick) {
    const t = el('div', 'px-tab'), head = el('div', 'px-tr px-th'); head.append(el('span'), el('span', '', $t('performance.valueToday')), el('span', '', $t('performance.vsPortfolio')), el('span', '', S.yearly && W.long ? $t('performance.returnPerYear') : $t('performance.return'))); t.append(head);
    const F = W.funds, rows = shown().filter((f) => F[f.key]).map((f) => ({ key: f.key, name: f.name, full: f.full, color: f.color, end: F[f.key].end, diff: -F[f.key].diff, x: F[f.key].fund })), any = rows[0] && F[rows[0].key].mine;
    rows.push({ me: true, name: $t('common.myPortfolio'), color: MINE, end: W.end, x: any || W.xirr }); rows.sort((a, b) => b.end - a.end);
    for (const r of rows) {
      const e = r.me ? el('div', 'px-tr me') : btn('px-tr' + (r.key === S.fund ? ' on' : ''), null, () => { S.fund = r.key; pick(); }); if (!r.me) { e.title = r.full; e.setAttribute('aria-pressed', String(r.key === S.fund)); }
      const n = el('span', 'px-nm'), i = el('i'); i.style.background = r.color; n.append(i, el('span', '', r.name)); e.append(n, el('b', 'n', ils(r.me ? r.end : tidy(r.end))), el('span', 'n', r.me ? '' : sIls(tidy(r.diff))), el('span', 'n ' + cls(r.x && r.x.period), pct(ret(W, r.x && r.x.period)))); t.append(e);
    }
    return t;
  }

  /* ---------- the comparison chart (both layouts use it, with different settings) ---------- */
  let clipNo = 0;
  function draw(box, W, o) {
    const w = box.clientWidth || 360, h = box.clientHeight || 220, padL = o.axes ? 46 : 8, padB = o.axes ? 22 : 8, padR = 6, off = o.unit === 'pct', f = fundOf(o.fund); let series;
    if (off) { const g = PM.growth(prep, W, shown().filter((x) => o.multi.has(x.key)).map((x) => x.key)); if (!g) return; series = [{ me: true, name: $t('common.myPortfolio'), color: MINE, pts: g.mine }]; for (const x of shown()) if (g[x.key]) series.push({ name: x.name, color: x.color, pts: g[x.key] }); }
    else series = [{ me: true, name: $t('common.myPortfolio'), color: MINE, pts: W.line.map((p) => p.value) }, { name: f.name, color: f.color, pts: of(W, o.fund).line.map((p) => p.value) }];
    const X = d3.scaleUtc([T(W.from), T(W.to)], [padL, w - padR]), e = d3.extent(series.flatMap((s) => s.pts)), pad = (e[1] - e[0]) * 0.08 || Math.abs(e[1]) * 0.02 || 1, n = W.dates.length, at = W.dates.map((d) => X(T(d)));
    const Y = d3.scaleLinear([off ? Math.min(0, e[0] - pad) : e[0] - pad, off ? Math.max(0, e[1] + pad) : e[1] + pad], [h - padB, 8]);
    const svg = d3.select(box).append('svg').attr('width', w).attr('height', h).attr('role', 'img').attr('aria-label', $t('performance.myPortfolioAgainst', { name: series.slice(1).map((s) => s.name).join(', ') }));
    if (o.axes) {
      const yt = Y.ticks(4); svg.append('g').selectAll('line').data(yt).join('line').attr('x1', padL).attr('x2', w).attr('y1', Y).attr('y2', Y).attr('stroke', (v) => (off && v === 0 ? '#4A4C52' : '#26272B'));
      svg.append('g').selectAll('text').data(yt).join('text').attr('x', padL - 6).attr('y', (v) => Y(v) + 4).attr('text-anchor', 'end').attr('font-size', 11).attr('fill', '#8C8F94').attr('class', off ? '' : 'mn-amt').text((v) => (off ? Math.round(v * 1000) / 10 + '%' : Math.round(v / 100) / 10 + 'K'));
      const span = IV.days(W.from, W.to); svg.append('g').selectAll('text').data(X.ticks(Math.max(2, Math.floor(w / 120)))).join('text').attr('x', X).attr('y', h - 4).attr('text-anchor', 'middle').attr('font-size', 11).attr('fill', '#8C8F94').text((t) => $d(span < 100 ? { day: 'numeric', month: 'short', timeZone: 'UTC' } : { month: 'short', year: '2-digit', timeZone: 'UTC' }).format(t));
    }
    const L = d3.line().x((v, i) => at[i]).y((v) => Y(v));
    if (!off) { const a = series[0].pts, b = series[1].pts, id = 'pxc' + ++clipNo, clip = (k, y) => svg.append('clipPath').attr('id', id + k).append('path').attr('d', d3.area().x((v, i) => at[i]).y0(y).y1((v) => Y(v))(b));
      clip('u', 0); clip('d', h); for (const [k, c] of [['u', '#3DD68C'], ['d', '#FF6B6B']]) svg.append('path').attr('clip-path', 'url(#' + id + k + ')').attr('d', d3.area().x((v, i) => at[i]).y0((v, i) => Y(b[i])).y1((v) => Y(v))(a)).attr('fill', c).attr('fill-opacity', 0.16); }
    for (const s of [...series].reverse()) svg.append('path').attr('d', L(s.pts)).attr('fill', 'none').attr('stroke', s.color).attr('stroke-width', s.me ? 2.4 : 1.6).attr('stroke-linejoin', 'round');
    const mark = svg.append('g'), tip = el('div', 'px-tip'); tip.hidden = true; box.append(tip);
    const show = (i) => {
      mark.selectAll('*').remove(); const k = i == null ? n - 1 : i; if (i != null) mark.append('line').attr('x1', at[k]).attr('x2', at[k]).attr('y1', 6).attr('y2', h - padB).attr('stroke', '#5E6168').attr('stroke-dasharray', '3 3');
      for (const s of series) mark.append('circle').attr('cx', at[k]).attr('cy', Y(s.pts[k])).attr('r', s.me ? 4.5 : 3.8).attr('fill', s.color).attr('stroke', '#17181B').attr('stroke-width', 2);
      if (o.onScrub) { o.onScrub(i == null ? null : { k, d: W.dates[k], diff: series[0].pts[k] - series[1].pts[k] }); return; }
      if (i == null) { tip.hidden = true; return; } const fresh = tip.hidden; tip.hidden = false; tip.replaceChildren(el('div', 'd', dayHe(W.dates[k])));
      const both = off ? null : PM.at(W, o.fund, k); tip.classList.toggle('two', !off);
      for (const s of off ? [...series].sort((a, b) => b.pts[k] - a.pts[k]) : series) { const r = el('div', 'r'), c = el('i'); c.style.background = s.color; r.append(c, el('span', '', s.name), el('b', 'n', off ? pct(s.pts[k]) : ils(s.me ? s.pts[k] : tidy(s.pts[k])))); if (both) r.append(el('b', 'n pc', pct(s.me ? both.mine : both.fund))); tip.append(r); }
      if (!off) { const v = tidy(series[0].pts[k] - series[1].pts[k]), r = el('div', 'r tot'); r.append(el('i'), el('span', '', $t('performance.difference')), el('b', 'n ' + cls(v), sIls(v))); tip.append(r); }
      const tw = tip.offsetWidth; let x = at[k] + 12; if (x + tw > w - 2) x = at[k] - 12 - tw; tip.style.transition = fresh ? 'none' : ''; tip.style.transform = 'translateX(' + Math.max(2, x) + 'px)';
    };
    const near = (ev) => { const x = d3.pointer(ev, svg.node())[0]; let b = 0; for (let i = 1; i < n; i++) if (Math.abs(at[i] - x) < Math.abs(at[b] - x)) b = i; return b; };
    /* a finger is followed from touch to lift. Its pressure says nothing: many phones always report 0. The marks are redrawn on every step, so they never hold the finger themselves */
    let held = false; svg.selectAll('*').style('pointer-events', 'none'); mark.style('pointer-events', 'none');
    svg.style('touch-action', 'pan-y').on('pointerdown', (ev) => { held = true; show(near(ev)); }).on('pointermove', (ev) => { if (held || ev.pointerType === 'mouse') show(near(ev)); }).on('pointerleave pointerup pointercancel', (ev) => { held = false; if (ev.type === 'pointerleave' || ev.pointerType !== 'mouse') show(null); });
    show(null);
  }

  /* ================= DESKTOP ================= */
  const card = document.getElementById('portfolio'), modeRow = card.querySelector('.pf-mode'), q1 = (s) => card.querySelector(s);
  const repaint = () => { dash.draw('pf_chart'); dash.draw('pf_ranges'); };
  function chips(W) {
    const g = el('div', 'px-chips'), many = S.unit === 'pct'; g.setAttribute('role', 'group'); g.setAttribute('aria-label', $t('performance.fundToCompareWith'));
    for (const f of shown()) { const on = many ? S.multi.has(f.key) : S.fund === f.key, b = btn('px-chip' + (on ? ' on' : ''), null, () => { if (!many) S.fund = f.key; else if (S.multi.has(f.key)) S.multi.delete(f.key); else S.multi.add(f.key); repaint(); }), i = el('i'); b.setAttribute('aria-pressed', String(on)); b.title = f.full; i.style.background = f.color; b.setAttribute('aria-label', f.name); b.append(i, SHORT[f.key]); if (!of(W, f.key)) { b.disabled = true; b.title = $t('performance.noPriceForThisPeriod2'); } g.append(b); }
    return g;
  }
  /* the "השוואה" view of the investments chart */
  let watch = null;
  function chart(box) {
    if (watch) { watch.disconnect(); watch = null; }
    const W = model(range()), used = [...modeRow.children].reduce((n, b) => n + b.offsetWidth, 0), narrow = box.clientWidth - used <= 160, inn = el('div', 'px-in ' + (narrow ? 'narrow' : 'up')); box.append(inn); if (!W) { inn.append(el('p', 'px-none', $t('performance.notEnoughDataToCompare'))); return; }
    const c = of(W, S.fund), top = el('div', 'px-top'), say = el('div', 'px-say'), cv = el('div', 'px-cv'), off = S.unit === 'pct';
    if (off) say.append(settle(el('b', 'n ' + cls(W.twrBefore), pct(W.twrBefore)), 'say'), el('span', '', W.taxes.length ? $t('performance.investmentPerformanceBeforeTax') : $t('performance.investmentPerformance')));
    else if (c) say.append(settle(el('b', 'n ' + cls(tidy(c.diff)), sIls(tidy(c.diff))), 'say'), el('span', '', $t('performance.vs2', { name: fundOf(S.fund).name })));
    const tools = el('div', 'px-tools'); tools.append(seg('unit', $t('performance.unit'), [['ils', window.ArnakText.sign.trim(), $t('performance.showAmounts')], ['pct', '%', $t('performance.showPercentages')]], S.unit, (v) => { S.unit = v; repaint(); })); /* one line above the chart: the funds, then the figure (wide card) or only the ₪/% switch (narrow card) */
    const val = say.querySelector('b'), row = chips(W); say.replaceChildren(...(val && !narrow ? [val] : [])); top.append(row, say, tools); inn.append(top, cv);
    requestAnimationFrame(() => { const o = row.querySelector('.on'); if (!o || row.scrollWidth <= row.clientWidth) return; const q = o.getBoundingClientRect(), r = row.getBoundingClientRect(); if (q.left < r.left) row.scrollLeft -= r.left - q.left; else if (q.right > r.right) row.scrollLeft += q.right - r.right; });
    if (!off && !c) { cv.append(el('p', 'px-none', $t('performance.noPricesForThisPeriod'))); return; }
    let size = ''; const go = () => { const k = cv.clientWidth + 'x' + cv.clientHeight; if (k === size || !cv.clientHeight) return; size = k; cv.replaceChildren(); draw(cv, W, { axes: true, unit: S.unit, fund: S.fund, multi: S.multi }); }; go(); watch = new ResizeObserver(go); watch.observe(cv);
  }
  /* while comparing in ₪, the range buttons show the difference of each range */
  function ranges(e) {
    markChip(); placeMore(); if (mine().pfMode !== 'cmp' || S.unit !== 'ils') return;
    [...e.children].forEach((b, i) => { const v = b.querySelector('b'); if (!v) return; const W = model(window.MN_RANGES[i][0]), c = W && of(W, S.fund), d = c ? tidy(c.diff) : 0; b.title = ''; v.className = !d ? 'flat' : d > 0 ? 'good' : 'bad'; v.textContent = !c ? '—' : Math.abs(d) >= 1000 ? wrap(sg(d) + window.ArnakText.sign + (Math.abs(d) / 1000).toFixed(e.clientWidth < 260 || (e.clientWidth < 380 && Math.abs(d) >= 1e4) ? 0 : 1) + 'K') : sIls(d); });
  }
  const ready = () => !!model(range());
  function markChip() {
    const chip = q1('[data-draw="pf_chip"] .mn-chip'); if (!chip || chip.classList.contains('px-tap') || !ready()) return;
    chip.classList.add('px-tap'); chip.tabIndex = 0; chip.setAttribute('role', 'button'); chip.setAttribute('aria-label', $t('performance.profitBreakdown', { x: chip.textContent })); chip.onclick = openWindow; chip.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openWindow(); } };
  }
  new MutationObserver(markChip).observe(q1('[data-draw="pf_chip"]'), { childList: true });
  /* "פירוט" is always there: beside the gain when that row has room, in the row of views when it doesn't */
  const cmp = modeRow.querySelector('[data-m="cmp"]'), more = btn('px-more px-det', $t('common.details'), () => openWindow()); more.hidden = true; card.append(more);
  function placeMore() {
    const on = !phone.matches && ready(); if (cmp) cmp.hidden = !on; more.hidden = !on; if (!on) return;
    card.classList.remove('px-tight'); if (modeRow.offsetWidth > card.clientWidth - 2 * parseFloat(getComputedStyle(card).paddingLeft)) card.classList.add('px-tight');
    /* a narrow comparison card gives up its title for the chart, unless the button would then cover the gain: the title comes back and the button stands beside it */
    card.classList.remove('px-title'); const box = (s) => q1(s).getBoundingClientRect(), GAIN = '[data-draw="pf_chip"] .mn-chip', c = card.getBoundingClientRect(), left = parseFloat(getComputedStyle(card).paddingLeft), md = modeRow.getBoundingClientRect(); if (!md.height || !q1(GAIN)) return;
    const RTL = window.ArnakText.rtl, covers = () => (RTL ? box(GAIN).left < c.left + left + more.offsetWidth + 2 : box(GAIN).right > c.right - left - more.offsetWidth - 2); if (covers() && !q1('.pf-hd .mn-ct').offsetHeight) card.classList.add('px-title');
    const chip = box(GAIN), t = box('.pf-hd .mn-ct'), mid = chip.top + chip.height / 2, beside = card.classList.contains('px-title'), free = beside || mid - 16 >= t.bottom - 2, m2 = modeRow.getBoundingClientRect();
    card.classList.toggle('px-detlow', !free); more.style.top = (beside ? t.top + t.height / 2 : free ? mid : m2.top + m2.height / 2) - c.top - 16 + 'px'; more.style[RTL ? 'left' : 'right'] = left + 'px';
  }
  new ResizeObserver(placeMore).observe(card);

  let win = null, wrg = null, back = null;
  const block = (title, tools, ...kids) => { const s = el('section', 'px-block'), h = el('div', 'px-bh'); h.append(el('h4', '', title), ...tools.filter(Boolean)); s.append(h, ...kids); return s; };
  function drawWindow() {
    const sc = win.querySelector('.mn-sheet-scroll'), y = sc.scrollTop, had = document.activeElement && win.contains(document.activeElement) ? [...win.querySelectorAll('button,summary')].indexOf(document.activeElement) : -1, W = model(wrg); if (!W) return;
    const h = el('div', 'px-wh'), t = el('h3', '', $t('performance.performance')), p = el('div', 'px-pills'); t.id = 'px-title'; p.setAttribute('role', 'group'); p.setAttribute('aria-label', $t('common.range')); for (const [k] of window.MN_RANGES) { const b = btn(k === wrg ? 'on' : '', rgName(k), () => { wrg = k; drawWindow(); }); b.setAttribute('aria-pressed', String(k === wrg)); p.append(b); } h.append(t, p);
    const a = el('div'), b = el('div'), cols = el('div', 'px-cols');
    a.append(block($t('performance.yourProfit'), [yearSeg(W, drawWindow)], metrics(W, ['gain', 'mine', 'twr'])), block(whence(W), [], partsWhy(W), parts(W)));
    b.append(block($t('performance.theSameMoneyInAn'), [], table(W, drawWindow), ...(of(W, S.fund) ? [views(W), rulesBox(W, S.fund)] : [])), block($t('performance.moneyInValueNow'), [], bridge(W)));
    cols.append(a, b); sc.replaceChildren(h, cols); sc.scrollTop = y; const f = had >= 0 && win.querySelectorAll('button,summary')[had]; if (f) f.focus({ preventScroll: true });
  }
  function openWindow() {
    if (!ready()) return; wrg = range(); back = document.activeElement;
    if (!win) {
      win = el('div', 'mn-sheet px-win'); win.setAttribute('role', 'dialog'); win.setAttribute('aria-modal', 'true'); win.setAttribute('aria-labelledby', 'px-title'); const bg = el('div', 'mn-sheet-bg'), p = el('div', 'mn-sheet-panel'), x = btn('mn-sheet-x', '✕', () => closeWindow()); x.setAttribute('aria-label', $t('common.close2')); bg.onclick = () => closeWindow(); p.append(x, el('div', 'mn-sheet-scroll')); win.append(bg, p); document.querySelector('.mn').append(win);
      /* on the page and not on the window: after a click on an empty spot nothing in the window has the focus, and Escape must still close it. The assistant keeps its own Escape */
      document.addEventListener('keydown', (e) => { if (e.key !== 'Escape' || win.hidden || e.defaultPrevented || (document.activeElement && document.activeElement.closest('.ak-panel'))) return; e.stopPropagation(); closeWindow(true); }, true);
      win.addEventListener('keydown', (e) => { if (e.key !== 'Tab') return; const f = [...win.querySelectorAll('button:not([disabled]),summary')].filter((n) => n.offsetParent), i = f.indexOf(document.activeElement); if (e.shiftKey && i <= 0) { e.preventDefault(); f[f.length - 1].focus(); } else if (!e.shiftKey && i === f.length - 1) { e.preventDefault(); f[0].focus(); } });
    }
    window.mnSheet.show(win); drawWindow(); win.querySelector('.mn-sheet-scroll').scrollTop = 0; win.querySelector('.mn-sheet-x').focus();
  }
  function closeWindow(quick) {
    if (!win || win.hidden || (win.classList.contains('closing') && !quick)) return; window.mnSheet.hide(win, quick); if (back && back.isConnected) back.focus();
  }

  /* ================= PHONE ================= */
  const K = () => window.M3KIT, RL = { '5d': $t('common.5d'), '1m': $t('common.1m'), '6m': $t('common.6m'), ytd: $t('common.ytd'), '1y': $t('common.1y') };
  function pills(cur, pick) { const p = el('div', 'm3-pills'); for (const [k] of window.MN_RANGES) { const b = btn(k === cur ? 'on' : '', k === 'all' ? window.mnAllLabel(true) : RL[k], () => { K().hap(); pick(k); }); b.setAttribute('aria-pressed', String(k === cur)); p.append(b); } return p; }
  const sec = (title, tools, body) => { const s = K().section(title, null, body), h = s.querySelector('.m3-sh'); for (const t of tools) if (t) h.append(t); return s; };
  function profitSheet(b, rg) {
    const W = model(rg), again = (k) => { const t = b.closest('.pn'), y = t ? t.scrollTop : 0; b.replaceChildren(); profitSheet(b, k || rg); if (t) t.scrollTop = y; }; if (!W) return;
    K().sheetHero(b, (W.gain >= 0 ? $t('common.profit') : $t('performance.loss')) + ' · ' + rgName(rg), sIls(W.gain)); const big = b.querySelector('.m3-big'); if (cls(W.gain)) big.classList.add(cls(W.gain)); settle(big, 'profit');
    const p = parts(W, S.open.parts ? 0 : 3), rest = p.total > p.children.length;
    b.append(pills(rg, again), sec($t('performance.return'), [yearSeg(W, again.bind(null, rg))], K().grp(metrics(W, ['mine', 'twr']))), K().section(whence(W), rest ? () => { S.open.parts = true; again(rg); } : null, K().grp(p)), K().grp(partsWhy(W)), K().section($t('performance.moneyInValueNow'), null, K().grp(bridge(W))));
  }
  function compareSheet(b, rg) {
    const W = model(rg), again = (k) => { const t = b.closest('.pn'), y = t ? t.scrollTop : 0, l = (b.querySelector('.px-fp') || {}).scrollLeft || 0; b.replaceChildren(); compareSheet(b, k || rg); if (t) t.scrollTop = y; const n = b.querySelector('.px-fp'); if (n) n.scrollLeft = l; }, same = again.bind(null, rg); if (!W) return;
    const f = fundOf(S.fund), c = of(W, S.fund), h = el('div', 'm3-hero m3-shhero'), big = el('div', 'm3-big n'), sub = el('div', 'm3-delta'), cv = el('div', 'px-mcv');
    h.append(el('div', 'm3-lbl', $t('performance.portfolioVs', { name: f.name })), big, sub);
    const side = (col, z) => { const e = el('span', 'px-at'), i = el('i'); i.style.background = col; e.append(i, el('b', 'n', pct(z))); return e; };
    const set = (q) => { const v = c ? tidy(q ? q.diff : c.diff) : 0; big.className = 'm3-big n ' + cls(v); big.textContent = c ? sIls(v) : '—'; if (!q) { sub.replaceChildren(el('span', 't', rgName(rg))); return; } const x = PM.at(W, S.fund, q.k); sub.replaceChildren(el('span', 't', dayHe(q.d)), side(MINE, x.mine), side(f.color, x.fund)); };
    set(null); settle(big, 'cmp'); b.append(h, cv, pills(rg, again));
    const fp = el('div', 'm3-pills m3-lists px-fp'); for (const x of shown()) { const t = btn(x.key === S.fund ? 'on' : '', SHORT[x.key], () => { K().hap(); S.fund = x.key; same(); K().render(); }); t.setAttribute('aria-label', x.name); t.setAttribute('aria-pressed', String(x.key === S.fund)); t.disabled = !of(W, x.key); fp.append(t); } b.append(fp);
    if (!c) { cv.append(el('p', 'px-none', $t('performance.noPricesForThisPeriod'))); return; }
    const dot = (col) => { const s = el('span', 'dot'); s.style.background = col; return s; }, row = (n, col, v, x) => K().row({ logo: dot(col), name: n, value: ils(v), vsub: pct(ret(W, x && x.period)), vsubcls: x && x.period < 0 ? 'm' : 'p' });
    const v = sec($t('performance.valueToday'), [yearSeg(W, same)], K().grp(row($t('common.myPortfolio'), MINE, W.end, c.mine), row(f.name, f.color, tidy(c.end), c.fund)));
    b.append(v, K().grp(views(W)), K().grp(rulesBox(W, S.fund))); const paint = () => { if (cv.isConnected) draw(cv, W, { axes: false, unit: 'ils', fund: S.fund, multi: S.multi, onScrub: set }); }; if (cv.clientWidth) paint(); else requestAnimationFrame(paint);
  }
  /* called by m3.js while it builds the investments screen; false = no performance data, and that screen keeps its own simple sheet */
  function onPhone(f, h, rg) {
    const W = model(rg); if (!W) return false; const c = of(W, S.fund), fu = fundOf(S.fund), open = () => { K().hap(); S.open.parts = false; K().openSheet('', (b) => profitSheet(b, rg)); };
    h.delta.onclick = open; h.delta.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(); } }; h.delta.setAttribute('role', 'button'); h.delta.tabIndex = 0; h.delta.setAttribute('aria-label', $t('performance.profitBreakdown', { x: h.delta.textContent }));
    const any = c || shown().some((x) => of(W, x.key)); if (any) { const v = c ? tidy(c.diff) : 0, g = K().grp(K().row({ name: $t('performance.vs2', { name: fu.name }), value: c ? sIls(v) : '—', vcls: v > 0 ? 'p' : v < 0 ? 'm' : '', tap: () => K().openSheet('', (b) => compareSheet(b, rg)) })); g.classList.add('px-mrow'); f.append(g); }
    return true;
  }

  dash.onData(() => { placeMore(); markChip(); if (win && !win.hidden && !win.classList.contains('closing')) drawWindow(); });
  /* settings: base() = the model for the current range with the costs it uses; settings(id) = a choice changed */
  window.ArnakPerf = { base: () => { model(range()); return prep; }, funds: () => { model(range()); return shown().map((f) => [f.key, f.name]); }, settings: (id) => { if (id === 'inv.fund') S.fund = window.ArnakSettings.get(id); if (id === 'inv.unit') S.unit = window.ArnakSettings.get(id); if (/^sim/.test(id)) seen = []; if (!phone.matches) repaint(); }, chart, ranges, phone: onPhone, model, S };
})();

;
/* ---------- the menu editors: ArnakNav.desk(box) and ArnakNav.phone(box) fill any container ---------- */
(function () {
  'use strict';
  const N = window.ArnakModules, el = window.MN.el, name = (id) => N.get(id).name, hap = () => { if (window.M3KIT) window.M3KIT.hap(); };
  const icon = (id) => { const i = el('span', 'ic'); i.append(document.querySelector('#nav-' + id + ' svg').cloneNode(true)); return i; };
  const live = el('div', 'nv-live'); live.setAttribute('aria-live', 'polite'); document.querySelector('.mn').append(live); const say = (t) => { live.textContent = t; };
  const leave = (id) => { const p = document.getElementById(id); if (p && !p.hidden) document.getElementById('nav-' + N.HOME).click(); };
  const btn = (c, label, fn, k) => { const b = el('button', c); b.type = 'button'; b.setAttribute('aria-label', label); if (k) b.dataset.k = k; b.onclick = fn; return b; };
  const handle = (id) => btn('nv-h', $t('menu.moveUseTheUpAnd', { name: name(id) }), null, 'h-' + id);
  const toggle = (id, on, fn) => { const b = btn('nv-sw' + (on ? ' on' : ''), $t('menu.show', { name: name(id) }), fn, 'sw-' + id); b.setAttribute('role', 'switch'); b.setAttribute('aria-checked', String(on)); return b; };
  const resetRow = (label, fn) => { const b = el('button', 'nv-reset', label); b.type = 'button'; b.dataset.k = 'reset'; b.onclick = fn; return b; };
  /* after a reset, in the same place: what happened, and the way back */
  const undoRow = (text, fn) => { const w = el('div', 'nv-done'), b = el('button', 'nv-undo', $t('menu.cancel')); w.setAttribute('role', 'status'); b.type = 'button'; b.dataset.k = 'reset'; b.onclick = fn; w.append(el('span', '', text), b); return w; };
  /* the menu as it began: for someone who chose what to track, the pages of that. The others stay hidden */
  const saved = (k) => window.ArnakState.get('nav.' + k, null), first = (k) => { const F = window.ArnakFirst; if (window.__TOUR || !F || !F.on() || !F.track().length) return null; return window.ArnakSetup.menus(F.track())['nav.' + k]; }, changed = (k) => { const v = saved(k), f = first(k), flat = (x) => JSON.stringify(N.resolve(N.LIST, { [k]: x, on: window.ArnakState.get('nav.on') })[k]); return !!v && (!f || flat(v) !== flat(f)); };
  /* repaint without losing the focused control or the place in the list */
  const keep = (box, paint) => { const a = document.activeElement, k = a && box.contains(a) && a.dataset.k, s = box.closest('.st-body'), y = s && s.scrollTop; paint(); if (s) s.scrollTop = y; const n = k && box.querySelector('[data-k="' + k + '"]'); if (n) n.focus({ preventScroll: true }); };
  const mid = (x) => { const q = x.getBoundingClientRect(); return q.top + q.height / 2; };

  /* one dragged row: follows the pointer, and the list scrolls along near its edges. move(y) → how much the row's own place shifted */
  function track(hd, rw, { start, move, drop }) {
    hd.addEventListener('touchstart', (e) => e.stopPropagation(), { passive: true });      // a drag down is not the sheet's swipe to close
    hd.addEventListener('pointerdown', (e) => { if (e.button) return; e.preventDefault(); let y0 = e.clientY, last = null, raf = 0; const box = rw.closest('.st-body'); rw.classList.add('drag'); if (start) start();
      const put = () => { rw.style.transform = 'translateY(' + (last.clientY - y0) + 'px)'; };
      const glide = () => { raf = 0; if (!last || !box) return; const r = box.getBoundingClientRect(), d = last.clientY < r.top + 36 ? -7 : last.clientY > r.bottom - 36 ? 7 : 0, was = box.scrollTop; if (!d) return; box.scrollTop += d; if (box.scrollTop !== was) { y0 -= box.scrollTop - was; mv(last); } };
      const mv = (ev) => { last = ev; if (!raf) raf = requestAnimationFrame(glide); put(); for (let d; (d = move(mid(rw)));) { y0 += d; put(); } };
      const up = (ev) => { last = null; cancelAnimationFrame(raf); removeEventListener('pointermove', mv); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); const at = mid(rw); rw.classList.remove('drag'); rw.style.transform = ''; drop(at, ev.type === 'pointercancel'); };
      addEventListener('pointermove', mv); addEventListener('pointerup', up); addEventListener('pointercancel', up); });
  }
  /* rows that change places inside one list. out(y) = the row was carried out of the list */
  function sortable(list, done, out) {
    const rows = () => [...list.children].filter((x) => x.dataset.id), end = () => done(rows().map((x) => x.dataset.id));
    list.querySelectorAll('.nv-h').forEach((hd) => { const rw = hd.closest('[data-id]'); let was = 0;
      hd.addEventListener('keydown', (e) => { const r = rows(), i = r.indexOf(rw), j = e.key === 'ArrowUp' ? i - 1 : e.key === 'ArrowDown' ? i + 1 : -1; if (j < 0 || j >= r.length) return; e.preventDefault(); if (j < i) list.insertBefore(rw, r[j]); else r[j].after(rw); hd.focus(); say($t('menu.position', { name: name(rw.dataset.id), x: (j + 1) })); end(); });
      track(hd, rw, { start: () => { was = rows().indexOf(rw); }, move: (y) => { if (out) out(rw.dataset.id, y, false); const p = rw.previousElementSibling, n = rw.nextElementSibling, a = rw.offsetTop; if (p && p.dataset.id && y < mid(p)) list.insertBefore(rw, p); else if (n && n.dataset.id && y > mid(n)) n.after(rw); else return 0; return rw.offsetTop - a; },
        drop: (y, off) => { if (!off && out && out(rw.dataset.id, y, true)) return; if (rows().indexOf(rw) !== was) end(); } }); });
  }

  /* computer: one list, a switch per page */
  function desk(box) {
    let was = null;
    const paint = () => { const s = N.state(), l = el('div', 'nv-list');
      for (const id of s.desk.order) { const r = el('div', 'nv-row'); r.dataset.id = id; l.append(r); if (id === '|') { r.classList.add('sep'); r.append($t('menu.recurring')); continue; }
        const off = s.desk.hidden.includes(id); r.classList.toggle('off', off); r.append(handle(id), icon(id), el('span', 'nm', name(id)));
        if (id !== N.HOME) r.append(toggle(id, !off, () => { was = null; const q = N.state().desk; if (!off) leave(id); N.save('desk', { order: q.order, hidden: off ? q.hidden.filter((x) => x !== id) : q.hidden.concat(id) }); keep(box, paint); })); }
      const end = el('div'), tail = () => end.replaceChildren(was ? undoRow($t('menu.theMenuWasReset'), () => { const w = was; was = null; N.save('desk', w); keep(box, paint); }) : changed('desk') ? resetRow($t('menu.resetMenu'), () => { was = saved('desk'); N.save('desk', first('desk')); keep(box, paint); }) : '');
      tail(); box.replaceChildren(l, end); sortable(l, (o) => { was = null; N.save('desk', { order: o, hidden: N.state().desk.hidden }); tail(); }); };
    paint();
  }

  /* phone: favorites = the bar at the bottom; everything else waits in "עוד" */
  function phone(box) {
    let pick = null, fresh = null, was = null;
    const save = (tabs, hidden) => { hap(); was = null; const q = N.state().phone; N.save('phone', { tabs: tabs || q.tabs, hidden: (hidden || q.hidden).filter((x) => !(tabs || q.tabs).includes(x)) }); };
    const swap = (old, id) => { fresh = id; pick = null; save(N.state().phone.tabs.map((x) => (x === old ? id : x))); say($t('menu.replaced', { name: name(id), name2: name(old) })); paint(); };
    const add = (id, at) => { const T = N.state().phone.tabs; if (T.length >= N.MAX) { pick = id; hap(); paint(); const p = box.closest('.st-body'); if (p) p.scrollTo({ top: 0 }); const b = box.querySelector('.nv-prow.pick'); if (b) b.focus({ preventScroll: true }); return; } const t = T.slice(); t.splice(at ?? t.length, 0, id); fresh = id; save(t); say($t('menu.addedToFavorites', { name: name(id) })); paint(); };
    const drop = (id) => { const T = N.state().phone.tabs; if (T.length <= N.MIN) return; save(T.filter((x) => x !== id)); say($t('menu.removedFromFavorites', { name: name(id) })); paint(); };
    const head = (t, sub) => { const h = el('div', 'nv-ph'); h.append(el('h3', '', t)); if (sub) h.append(sub); return h; };
    function paint() {
      const s = N.state().phone, T = s.tabs, rest = s.more.concat(s.hidden), fav = el('div', 'm3-grp nv-fav'), more = el('div', 'm3-grp nv-rest');
      const row = (id, tag) => { const r = el(tag || 'div', 'nv-prow' + (id === fresh ? ' fresh' : '')); r.dataset.id = id; return r; };
      box.style.minHeight = '';
      if (pick) {
        const tall = box.offsetHeight; box.style.minHeight = tall + 'px';
        const x = el('button', 'nv-cancel', $t('menu.cancel')); x.type = 'button'; x.onclick = () => { pick = null; hap(); paint(); };
        for (const id of T) { const r = row(id, 'button'); r.type = 'button'; r.classList.add('pick'); r.setAttribute('aria-label', $t('menu.replaceWith', { name: name(id), name2: name(pick) })); r.append(icon(id), el('span', 'nm', name(id)), el('span', 'nv-swap', $t('menu.swap'))); r.onclick = () => swap(id, pick); fav.append(r); }
        const w = el('div', 'nv-ask'); w.append(icon(pick), el('span', 'nm', $t('menu.replaceWhichOneWith', { name: name(pick) })), x); box.replaceChildren(head($t('menu.favorites')), w, fav); return;
      }
      for (const id of T) { const r = row(id), m = btn('nv-pm', $t('menu.removeFromFavorites', { name: name(id) }), () => drop(id)); m.disabled = T.length <= N.MIN; r.append(m, icon(id), el('span', 'nm', name(id)), handle(id)); fav.append(r); }
      if (T.length < N.MAX) fav.append(el('div', 'nv-free', $t('menu.emptySlot')));
      for (const id of rest) { const off = s.hidden.includes(id), r = row(id), e = btn('nv-eye' + (off ? ' off' : ''), $t('menu.showUnderMore', { name: name(id) }), () => { hap(); save(null, off ? s.hidden.filter((x) => x !== id) : s.hidden.concat(id)); keep(box, paint); }, 'eye-' + id); e.setAttribute('role', 'switch'); e.setAttribute('aria-checked', String(!off)); e.innerHTML = N.EYE; r.classList.toggle('off', off); r.append(btn('nv-pm add', $t('menu.addToFavorites', { name: name(id) }), () => add(id)), icon(id), el('span', 'nm', name(id)), e, handle(id)); more.append(r); }
      box.replaceChildren(head($t('menu.favorites'), el('span', 'nv-n', $t('menu.of', { n: T.length, n2: N.MAX }))), fav, ...(rest.length ? [head($t('menu.morePages')), more] : []), was ? undoRow($t('menu.theTabBarAndPages'), () => { const w = was; was = null; N.save('phone', w); hap(); keep(box, paint); }) : changed('phone') ? resetRow($t('menu.resetTabBarAndPages'), () => { was = saved('phone'); N.save('phone', first('phone')); hap(); fresh = null; keep(box, paint); }) : ''); fresh = null;
      const over = (y) => y > more.getBoundingClientRect().top && rest.length > 0;
      sortable(fav, (o) => { hap(); save(o); }, (id, y, end) => { const o = over(y) && T.length > N.MIN; more.classList.toggle('into', o && !end); if (end && o) drop(id); return end && o; });
      /* a page carried up: onto a favorite = takes its place when the bar is full, otherwise joins there */
      more.querySelectorAll('.nv-h').forEach((hd) => { const rw = hd.closest('[data-id]'), id = rw.dataset.id, F = () => [...fav.children].filter((x) => x.dataset.id), hit = (y) => { const r = fav.getBoundingClientRect(); return y < r.top - 30 || y > r.bottom ? null : F().reduce((a, x) => (!a || Math.abs(mid(x) - y) < Math.abs(mid(a) - y) ? x : a), null); };
        hd.onkeydown = (e) => { if (e.key === 'ArrowUp') { e.preventDefault(); add(id); } };
        track(hd, rw, { move: (y) => { const h = hit(y), full = T.length >= N.MAX; F().forEach((x) => x.classList.toggle('into', full && x === h)); fav.classList.toggle('into', !full && !!h); return 0; },
          drop: (y, off) => { const h = off ? null : hit(y); if (h && T.length >= N.MAX) swap(h.dataset.id, id); else if (h) add(id, F().indexOf(h) + (y > mid(h) ? 1 : 0)); else { F().forEach((x) => x.classList.remove('into')); fav.classList.remove('into'); } } }); });
    }
    paint();
  }
  window.ArnakNav = { desk, phone, resetRow, undoRow };
})();

;
/* the app's version and what changed, newest first. One entry per release */
window.ARNAK_VERSION = { v: '2026.12.9', log: [
  { d: '2026-12-28', v: '2026.12.9', t: [$t('news.figuresChange'), $t('news.ratesInOnePlace'), $t('news.openBillsOnSummary'), $t('news.choicesKept')] },
  { d: '2026-12-24', v: '2026.12.8', t: [$t('news.aiAddsYourData'), $t('news.exploreScreens'), $t('news.moneyAssistant')] },
  { d: '2026-12-24', v: '2026.12.7', t: [$t('news.alertsSayNotConnected'), $t('news.onlyWhatYouHave'), $t('news.watchlistWithoutAGap')] },
  { d: '2026-12-24', v: '2026.12.6', t: [$t('news.importBankCardBroker'), $t('news.investmentsAllAccounts'), $t('news.monthWithoutIncome'), $t('news.runsInYourSheet'), $t('news.makeItYours')] },
  { d: '2026-12-22', v: '2026.12.5', t: [$t('news.everyCardBankFundAnd'), $t('news.swipeBetweenCardsOnThe'), $t('news.fastLoadingEvenWithA'), $t('news.moreAccurateDetectionOfCard')] },
  { d: '2026-12-22', v: '2026.12.4', t: [$t('news.alertsInAWindowBy'), $t('news.dragOnTheComparisonChart'), $t('news.aMonthInProgressIs'), $t('news.accuracyFixesInCashFlow')] },
  { d: '2026-12-22', v: '2026.12.3', t: [$t('news.settingsMenuAndTabBar'), $t('news.comparisonWithTheTa125'), $t('news.hideAmountsOnThePhone')] },
  { d: '2026-12-22', v: '2026.12.2', t: [$t('news.portfolioComparisonWithIndexFunds'), $t('news.profitBreakdownBySecurity')] },
  { d: '2026-12-22', v: '2026.12.1', t: [$t('news.holdingsThatUpdateFromYour')] },
] };

;
/* ---------- the settings screens ----------
   One list of pages (PAGES) and one place the owner is at (`at`). The computer shows it in a window whose sidebar stays; the phone in one sheet with "back" and "close" always in the same corners.
   A page inside another names its parent in `up`. Coming back restores the scroll and the focus. Everything saves by itself; the line at the bottom says how the saving went. */
(function () {
  'use strict';
  const C = window.ArnakSettings, N = window.ArnakModules, NU = window.ArnakNav, M = window.MN, el = M.el, PM = window.ArnakPerfModel, ST = window.ArnakState, G = () => window.mnGear || {}, isPhone = () => C.dev() === 'phone', ltr = (t) => '\u2066' + t + '\u2069';
  const svg = (d) => '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + '</svg>';
  const IC = { imp: svg('<path d="M12 4v11M7.500 10.500L12 15l4.500-4.500M5 19.500h14"/>'), general: svg('<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>'), nav: svg('<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M' + (window.ArnakText.rtl ? 15 : 9) + ' 4v16"/>'), inv: svg('<path d="M4 16l5-5 4 3 7-8M15 6h5v5"/>'), alerts: svg('<path d="M6 9.500a6 6 0 0 1 12 0c0 5 2 6.500 2 6.500H4s2-1.500 2-6.500M10 19.500a2.200 2.200 0 0 0 4 0"/>'), data: svg('<ellipse cx="12" cy="6" rx="7" ry="3"/><path d="M5 6v12c0 1.700 3.100 3 7 3s7-1.300 7-3V6M5 12c0 1.700 3.100 3 7 3s7-1.300 7-3"/>') };

  /* ---------- rows ---------- */
  let n = 0;
  const line = (label, sub, ...tail) => { const r = el('div', 'st-row'), t = el('div', 'st-t'); t.append(el('span', '', label)); if (sub) t.append(typeof sub === 'string' ? el('small', '', sub) : sub); r.append(t, ...tail); return r; };
  const group = (title, rows, note) => { const g = el('section', 'st-g'); if (title) g.append(el('h4', '', title)); const b = el('div', 'st-b'); b.append(...rows.filter(Boolean)); g.append(b); if (note) g.append(el('p', 'st-note', note)); return g; };
  const choice = (id, label, opts) => { const s = el('select', 'st-sel'); s.setAttribute('aria-label', label); s.dataset.k = id; if (!opts.length) { opts = [['', $t('settings.noData')]]; s.disabled = true; } for (const [v, t] of opts) { const o = el('option', '', t); o.value = v; s.append(o); } if (!s.disabled) s.value = C.get(id); s.onchange = () => C.set(id, s.value); return line(label, null, s); };
  /* two or three short options side by side */
  const seg = (id, label, opts, get, set) => { const g = el('div', 'st-seg'); g.setAttribute('role', 'radiogroup'); g.setAttribute('aria-label', label); const paint = () => [...g.children].forEach((b) => { const on = b.dataset.v === get(); b.classList.toggle('on', on); b.setAttribute('aria-checked', String(on)); b.tabIndex = on ? 0 : -1; });
    for (const [v, t] of opts) { const b = el('button', '', t); b.type = 'button'; b.dataset.v = v; b.dataset.k = id + v; b.setAttribute('role', 'radio'); b.onclick = () => { set(v); paint(); }; g.append(b); } g.onkeydown = (e) => { const x = window.ArnakText.rtl ? 1 : -1, d = { ArrowLeft: x, ArrowDown: 1, ArrowRight: -x, ArrowUp: -1 }[e.key]; if (!d) return; e.preventDefault(); const l = [...g.children], b = l[(l.indexOf(document.activeElement) + d + l.length) % l.length]; b.click(); b.focus(); }; paint(); return line(label, null, g); }, pick = (id, label, opts) => seg(id, label, opts, () => C.get(id), (v) => C.set(id, v));
  /* the language: choosing another one restarts the app, once the choice is kept */
  const language = () => { const T = window.ArnakText, r = seg('lang', $t('settings.language'), T.languages, () => T.lang, T.choose); r.querySelectorAll('button').forEach((b) => { b.lang = b.dataset.v; }); return r; };
  /* the whole row answers a tap, not only the switch */
  const flip = (label, sub, on, fn, off) => { const b = el('button', 'nv-sw' + (on ? ' on' : '')); b.type = 'button'; b.setAttribute('role', 'switch'); b.setAttribute('aria-checked', String(on)); b.setAttribute('aria-label', label); b.dataset.k = 'sw' + label; b.disabled = !!off; b.onclick = () => { const v = b.getAttribute('aria-checked') !== 'true'; b.classList.toggle('on', v); b.setAttribute('aria-checked', String(v)); if (window.M3KIT && isPhone()) window.M3KIT.hap(); fn(v); }; const r = line(label, sub, b); r.classList.add('st-tap'); r.onclick = (e) => { if (e.target !== b && !b.disabled) b.click(); }; return r; };
  const link = (id, value, lv) => { const b = el('button', 'st-row st-link'); b.type = 'button'; b.dataset.k = 'go-' + id; b.append(el('span', 'st-t', PAGES[id].name()), el('span', 'st-v' + (lv ? ' l' + lv : ''), value || ''), el('i', 'st-go')); b.onclick = () => { if (isPhone()) window.M3KIT.hap(); go(id); }; return b; };
  const fact = (label, value, sub, lv) => line(label, sub, el('span', 'st-v' + (lv ? ' l' + lv : ''), value));
  /* a number that saves when the field is left. under(box, bad) writes the small line below the label */
  function number({ label, unit, k = 1, max, get, set, under, key }) {
    const show = (v) => (v == null ? '' : String(+(v * k).toFixed(2))), f = el('label', 'st-num'), i = el('input'), sub = el('div', 'st-s'); i.type = 'text'; i.inputMode = 'decimal'; i.enterKeyHint = 'done'; i.autocomplete = 'off'; i.dir = 'ltr'; i.id = 'st-n' + ++n; i.dataset.k = key; i.setAttribute('aria-label', label + ' (' + unit + ')'); sub.id = i.id + 's'; i.setAttribute('aria-describedby', sub.id);
    f.append(i, el('span', '', unit)); const r = line(label, sub, f), paint = (bad) => { if (!bad) i.value = show(get()); i.classList.toggle('bad', !!bad); i.setAttribute('aria-invalid', String(!!bad)); sub.classList.toggle('bad', !!bad); sub.replaceChildren(); if (bad) sub.append($t('settings.enterANumberUpTo', { x: ltr(unit === '$' ? '$' + max : max + unit) })); else if (under) under(sub, paint, i); };
    i.onfocus = () => i.select(); i.onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); i.blur(); } };
    i.onchange = () => { const t = i.value.trim(), n = window.mnNum(t), v = t === '' ? null : n == null ? NaN : n / k; paint(!set(v)); }; paint(); return r;
  }
  /* an assumption of the simulation: worked out on its own until the owner types one, and then marked as theirs */
  const amount = (id, label, unit, auto) => { const k = unit === '%' ? 100 : 1, txt = auto.v == null ? '' : ltr(unit === '$' ? '$' + +auto.v.toFixed(2) : +(auto.v * 100).toFixed(2) + '%'), max = { 'sim.taxRate': 60, 'sim.trade': 1000 }[id] || 20;
    return number({ label, unit, k, max, key: id, get: () => C.get(id) ?? auto.v, set: (v) => C.set(id, v), under: (s, paint, i) => { const own = C.get(id) !== null; i.classList.toggle('auto', !own); s.append(el('em', own ? 'own' : '', own ? $t('settings.manual') : $t('settings.automatic'))); if (!own) { s.append(auto.t); return; } const x = el('button', 'st-x', auto.v == null ? $t('settings.backToAutomatic') : $t('settings.backToAutomatic2', { x: txt })); x.type = 'button'; x.setAttribute('aria-label', $t('settings.backToTheAutomaticValue', { name: label })); x.onclick = (e) => { e.preventDefault(); C.set(id, null); paint(); if (!isPhone()) i.focus(); }; s.append(x); } }); };

  /* ---------- putting a page back to its defaults: at once, with a way to undo ---------- */
  let undo = null, slot = null;
  const resetter = (label, done, changed, run) => { const w = el('div'), paint = () => { w.replaceChildren(undo ? NU.undoRow(done, () => { const u = undo; undo = null; u(); show('stay'); }) : changed() ? NU.resetRow(label, () => { undo = run(); show('stay'); const b = root().querySelector('.nv-undo'); if (b) b.focus({ preventScroll: true }); }) : ''); }; slot = paint; paint(); return w; };
  const back = (label, done, ids) => resetter(label, done, () => ids.some((x) => C.get(x) !== C.def(x)), () => { const was = ids.map((x) => [x, C.get(x)]); ids.forEach((x) => C.set(x, C.def(x))); return () => was.forEach(([x, v]) => C.set(x, v)); });

  /* ---------- Telegram alerts: kept in the sheet, where the script that sends them reads. One cell is written per choice, only after the sheet was read ---------- */
  const A = { own: {}, wait: new Set(), busy: false, bad: false }, CELL = { near: 2, atr: 3, paused: 4, lists: 5 }, FIRST = { near: 3, atr: 1.5, lists: 'all' }, J = JSON.stringify;
  const lists = () => { const w = dash.data('watchlist'), o = []; if (w.status === 'ok') w.data.forEach((r) => { if (r && r.List && r['Google symbol'] && !o.includes(String(r.List))) o.push(String(r.List)); }); return o; };
  const alertCfg = () => { const c = window.mnWatch.cfg(); for (const k in A.own) if (!A.wait.has(k) && J(c[k]) === J(A.own[k])) delete A.own[k]; return { ...c, ...A.own }; };
  /* can anything send them? The script says so itself, in the Health tab. An Arnak from before the first setup may have a script that doesn't report, so nothing changes there. null = not known yet */
  const sends = () => { if (!window.ArnakFirst.on()) return true; const h = health(); return h === null || (!h.length && dash.data('health_status').status === 'loading') ? null : h.some((x) => x.key === 'alerts' && x.success); };
  const cell = (k, v) => (k === 'paused' ? (v ? 'TRUE' : 'FALSE') : k === 'lists' ? (v === 'all' ? 'all' : v.join('|') || 'none') : v);
  function setAlert(k, v) { A.own[k] = v; A.wait.add(k); sendAlerts(); if (slot) slot(); }
  async function sendAlerts() {
    if (A.busy) return; A.busy = true; A.bad = false; tell();
    while (A.wait.size) { const k = [...A.wait][0], v = A.own[k]; try { await window.ArnakData.write("'Alert settings'!B" + CELL[k], [[cell(k, v)]]); if (A.own[k] === v) A.wait.delete(k); } catch (e) { A.bad = true; break; } }
    A.busy = false; if (!A.bad) { window.ArnakData.refresh('alert_cfg'); } tell();
  }

  /* ---------- pages ---------- */
  const CARDS = ['summary', 'bank', 'stocks', 'year', 'subs', 'ins', 'pension'], layKey = (p) => (p === 'stocks' ? 'inv.layout.v7' : 'layout.' + p + (p === 'pension' ? '.v2' : '.v1'));
  const curPage = () => { const p = document.querySelector('.mn-main > .mn-page:not([hidden])'); return p ? p.id : N.HOME; };
  const starts = () => { const s = N.state(); return isPhone() ? s.phone.tabs.concat(s.phone.more) : s.desk.order.filter((x) => x !== '|' && !s.desk.hidden.includes(x)); };
  const health = () => window.mnHealth.list(), sick = () => window.mnHealth.count(), dot = (lv) => { const d = el('span', 'st-dot l' + lv); d.setAttribute('aria-hidden', 'true'); return d; };
  const empty = (t, retry) => { const p = el('div', 'st-empty', t); if (retry) { const b = el('button', 'mn-btn', $t('settings.tryAgain')); b.type = 'button'; b.onclick = () => window.ArnakData.retry(); p.append(b); } return p; };
  const issue = (x) => String(x.flag).replace(/^check:?\s*/i, ''); let tx = null;
  const PAGES = {
    general: { name: () => $t('settings.general'), fill(b) {
      const list = starts(), start = C.get('start');
      b.append(group(isPhone() ? $t('settings.phoneOnly') : $t('settings.computerOnly'), [choice('start.' + C.dev(), $t('settings.startPage'), (list.includes(start) ? list : [start, ...list]).map((x) => [x, N.get(x).name])), flip($t('settings.hideAmounts'), null, C.get('privacy'), (v) => C.set('privacy', v))], $t('settings.blursTheAmountsOnScreen')),
        group($t('settings.onAllDevices'), [language(), flip($t('settings.reduceMotion'), C.deviceCalm() ? $t('settings.turnedOnInThisDevices') : null, C.get('calm') || C.deviceCalm(), (v) => C.set('calm', v), C.deviceCalm())]),
        /* hidden amounts are left as they are: a reset must not show them */
        back($t('settings.resetGeneralSettings'), $t('settings.generalSettingsWereReset'), ['start.' + C.dev(), 'calm', 'look'])); } },
    nav: { name: () => (isPhone() ? $t('settings.tabBarAndPages') : $t('settings.menuAndLayout')), fill(b, again) {
      const x = el('div'); if (isPhone()) { b.append(x); NU.phone(x); return; }
      const g = el('section', 'st-g'); g.append(el('h4', '', $t('settings.menuOnTheComputer')), x); b.append(g); NU.desk(x);
      const p = curPage(), act = (t, fn, label) => { const z = el('button', 'mn-btn st-act', t); z.type = 'button'; z.setAttribute('aria-label', label); z.onclick = fn; return z; }, moved = CARDS.filter((c) => ST.get(layKey(c), null));
      const rows = [CARDS.includes(p) ? line($t('settings.arrangeCardsOn', { n: N.get(p).name }), null, act($t('common.edit'), () => { close(); G().edit(); }, $t('settings.editTheLayoutOf', { n: N.get(p).name }))) : null, ...moved.map((c) => line(N.get(c).name, $t('settings.cardsRearranged'), act($t('common.reset'), () => { if (c === 'stocks') G().resetStocks(); else window.mnPageGrid.reset(c); ST.set(layKey(c), null); again(); }, $t('settings.resetTheLayoutOf', { n: N.get(c).name }))))];
      if (rows.some(Boolean)) b.append(group($t('settings.cardsOnEachPage'), rows)); } },
    inv: { name: () => $t('common.investments'), fill(b) {
      const own = SIM.filter((x) => C.get(x) !== null).length;
      const P = window.ArnakPortfolio, H = window.ArnakHistory; if (P && P.on()) { const l = P.fundList(), w = C.get('inv.funds'), miss = H && PAGES.hist ? H.needs().filter((o) => o.state === 'none').length : 0; b.append(group(null, [choice('inv.range', $t('settings.defaultTimeRange'), window.MN_RANGES.map(([k, t]) => [k, t.charAt(0).toUpperCase() + t.slice(1)])), PAGES.funds ? link('funds', (w ? l.filter((f) => w.includes(f.symbol)) : l.slice(0, 1)).map((f) => f.symbol).join(', ')) : null, PAGES.hist ? window.ArnakSettingsUI.kit.history(miss ? $t('price.nMissing', { n: miss }) : '', miss ? 1 : 0) : null, window.ArnakSettingsUI.kit.prices ? window.ArnakSettingsUI.kit.prices('inv') : null].filter(Boolean)), back($t('settings.resetComparisonPreferences'), $t('settings.comparisonPreferencesWereReset'), ['inv.range', 'inv.base', 'inv.measure', 'inv.funds'])); return; }
      b.append(group($t('settings.portfolioComparison'), [choice('inv.fund', $t('settings.preferredIndex'), window.ArnakPerf.funds()), choice('inv.range', $t('settings.defaultTimeRange'), window.MN_RANGES.map(([k, t]) => [k, t.charAt(0).toUpperCase() + t.slice(1)])), isPhone() ? null : pick('inv.unit', $t('settings.showTheComparisonIn'), [['ils', $t('settings.amounts')], ['pct', $t('common.percent')]])]),
        group(null, [link('sim', own ? (own === 1 ? $t('settings.1ManualValue') : $t('settings.manualValues', { x: own })) : $t('settings.automatic')), window.ArnakSettingsUI.kit.prices ? window.ArnakSettingsUI.kit.prices('inv') : null]),
        back($t('settings.resetComparisonPreferences'), $t('settings.comparisonPreferencesWereReset'), ['inv.fund', 'inv.range', 'inv.unit'])); } },
    sim: { up: 'inv', name: () => $t('settings.advancedSimulationSettings'), fill(b) {
      const P = window.ArnakPerf.base(), u = (P && P.usual) || {}, base = (window.ARNAK_ME || {}).compare || {}, bc = base.costs || {}, au = (k) => (bc[k] != null ? { v: bc[k], t: $t('settings.setAtInstallation') } : u[k] != null ? { v: u[k], t: $t('settings.basedOnYourTrades') } : { v: null, t: $t('settings.notEnoughDataLeftOut') });
      const w = el('p', 'st-info', $t('settings.theseValuesAreUsedOnly'));
      b.append(w, group($t('common.tax'), [amount('sim.taxRate', $t('settings.capitalGainsTax'), '%', base.taxRate != null ? { v: base.taxRate, t: $t('settings.setAtInstallation') } : { v: PM.TAX, t: $t('settings.theStandardRate') })]),
        group($t('settings.foreignIndices'), [amount('sim.fx', $t('settings.currencyConversionCost'), '%', au('fx')), amount('sim.trade', $t('settings.feePerTrade'), '$', au('trade'))]),
        group($t('settings.israeliFunds'), [amount('sim.buy', $t('settings.buyingFee'), '%', au('buy')), amount('sim.sell', $t('settings.sellingFee'), '%', au('sell'))]),
        back($t('settings.backToAutomaticValues'), $t('settings.allValuesAreAutomaticAgain'), SIM)); } },
    alerts: { name: () => $t('settings.telegramAlerts'), live: () => dash.data('alert_cfg').status + lists() + sends(), fill(b, again) {
      const s = sends(); if (!s) { b.append(s === null ? empty(health() ? $t('common.loading') : $t('settings.couldntReadTheDataStatus'), !health()) : group(null, [fact($t('settings.telegramAlerts'), $t('settings.notConnected'))], $t('settings.alertsNeedAScript'))); return; }
      const st = dash.data('alert_cfg').status; if (st !== 'ok') { b.append(empty(st === 'loading' ? $t('common.loading') : $t('settings.couldntReadTheAlertSettings'), st !== 'loading')); return; }
      const c = alertCfg(), names = lists(), on = !c.paused, has = (x) => c.lists === 'all' || c.lists.includes(x), hint = (t) => (s) => s.append(t);
      b.append(group(null, [flip($t('settings.sendAlerts'), null, on, (v) => { setAlert('paused', !v); again(); })], $t('settings.youGetAMessageWhen')));
      if (!on) return;
      if (names.length) b.append(group($t('settings.watchlists'), names.map((x) => flip(window.mnWatch.shown(x), null, has(x), (v) => { const now = alertCfg().lists, l = names.filter((y) => (y === x ? v : now === 'all' || now.includes(y))); setAlert('lists', l.length === names.length ? 'all' : l); }))));
      const num = (k, max) => (v) => { if (!(v > 0 && v <= max)) return false; if (v !== alertCfg()[k]) setAlert(k, v); return true; };
      b.append(group($t('settings.whenToAlert'), [number({ label: $t('settings.distanceFromTheAverage'), unit: '%', max: 20, key: 'near', get: () => alertCfg().near, set: num('near', 20), under: hint($t('settings.howFarBelowTheAverage')) }), number({ label: $t('settings.stopPriceDistance'), unit: '×', max: 5, key: 'atr', get: () => alertCfg().atr, set: num('atr', 5), under: hint($t('settings.howManyTypicalDailyMoves')) })]),
        resetter($t('settings.resetAlertSettings'), $t('settings.alertSettingsWereReset'), () => { const q = alertCfg(); return Object.keys(FIRST).some((k) => J(q[k]) !== J(FIRST[k])); }, () => { const was = alertCfg(), ch = Object.keys(FIRST).filter((k) => J(was[k]) !== J(FIRST[k])); ch.forEach((k) => setAlert(k, FIRST[k])); return () => ch.forEach((k) => setAlert(k, was[k])); })); } },
    data: { name: () => $t('settings.dataAndMaintenance'), read: true, note: () => sick(), live: () => J(health()) + sick() + (window.mnForeign ? J(window.mnForeign()) : ''), fill(b) {
      const h = health() || [], of = (k) => h.find((x) => x.key === k), last = (k) => (of(k) ? of(k).lastOk : $t('settings.noReport')), lv = (k) => (of(k) && of(k).level) || 0, c = sick(), w = dash.data('st_log'), wait = w.status === 'ok' ? w.data.filter((r) => r.Status === 'ready for approval').length : 0;
      /* a new owner sees only what reports in their Sheet; a line that was never set up isn't a missing report */
      const has = (k) => !window.ArnakFirst.on() || of(k), upd = [has('quick_log') && fact($t('settings.purchases'), last('quick_log'), null, lv('quick_log')), has('bank_check') && fact($t('settings.bankAndCards'), last('bank_check'), null, lv('bank_check')), (wait || has('statements')) && fact($t('settings.investmentStatements'), wait === 1 ? $t('settings.1WaitingForApproval') : wait ? $t('settings.waitingForApproval', { x: wait }) : last('statements'), wait ? $t('settings.approveThemInTheSheets') : null, wait ? 1 : lv('statements')), has('backup') && fact($t('settings.backup'), last('backup'), null, lv('backup'))].filter(Boolean);
      const fx = window.ArnakSettingsUI.kit.rates ? window.ArnakSettingsUI.kit.rates() : null;
      b.append(group(null, [link('health', c ? $t('settings.toReview', { x: c }) : $t('settings.allGood'), c ? window.mnHealth.level() : 0), fx].filter(Boolean)), ...(upd.length ? [group($t('common.lastUpdated'), upd)] : []),
        group($t('settings.aboutArnak'), [link('news', $t('settings.version', { x: ltr(window.ARNAK_VERSION.v) })), window.ArnakSettingsUI.kit.update ? window.ArnakSettingsUI.kit.update() : null])); } },
    health: { up: 'data', read: true, name: () => $t('settings.dataStatus'), live: () => J(health()) + dash.data('health_status').status + sick(), fill(b) {
      const list = health(), iss = window.mnHealth.issues(); const none = list && !list.length && dash.data('health_status').status === 'ok'; if (!list || (!list.length && !none)) { b.append(empty(list ? $t('common.loading') : $t('settings.couldntReadTheDataStatus'), !list)); return; }
      if (iss.length) b.append(group($t('settings.needsAttention'), [link('issues', String(iss.length), 1)]));
      if (none) { b.append(empty($t('settings.nothingRunsByItself'))); return; }
      b.append(group($t('settings.automaticUpdates'), list.slice().sort((a, z) => z.level - a.level).map((s) => { const t = el('div', 'st-s', s.level ? $t('settings.lastSuccess', { x: s.lastOk }) : $t('settings.updated', { x: s.lastOk })); if (s.level && s.lastTry !== s.lastOk) t.append($t('settings.lastAttempt', { x: s.lastTry })); if (s.error && s.level > 0) t.append(el('div', 'er', String(s.error).slice(0, 140))); const r = line(s.label, t, el('span', 'st-v l' + s.level, s.stateText)); r.prepend(dot(s.level)); r.classList.add('st-hl'); return r; }))); } },
    issues: { up: 'health', read: true, name: () => $t('settings.transactionsToReview'), live: () => String(sick()), fill(b) {
      const iss = window.mnHealth.issues(), K = window.M3KIT; if (!iss.length) { b.append(empty($t('settings.noTransactionsToReview'))); return; }
      b.append(group(null, iss.map((x, i) => { const v = el('span', 'st-v n', M.ils(x.amount)), sub = M.dayHe(x.date) + ' · ' + issue(x); if (!isPhone()) return line(x.merchant || '—', sub, v); const r = el('button', 'st-row st-link'), t = el('span', 'st-t', x.merchant || '—'); r.type = 'button'; r.dataset.k = 'tx' + i; t.append(el('small', '', sub)); r.append(t, v, el('i', 'st-go')); r.onclick = () => { K.hap(); tx = x; go('tx', 'tx' + i); }; return r; }))); } },
    tx: { up: 'issues', phone: true, read: true, name: () => $t('settings.transactionDetails'), fill(b) { window.M3KIT.purchase(b, tx, (x) => { tx = x; show('fwd'); }); } },
    news: { up: 'data', read: true, name: () => $t('settings.whatsNew'), fill(b) { for (const r of window.ARNAK_VERSION.log) { const g = el('section', 'st-g st-ver'), h = el('h4'), l = el('ul'); h.append(el('b', '', r.v), el('small', '', M.dayHe(r.d))); for (const t of r.t) l.append(el('li', '', t)); g.append(h, l); b.append(g); } } },
    /* the first screen on the phone; on the computer the sidebar does this */
    home: { up: 'more', phone: true, name: () => $t('common.settings'), live: () => String(sick()), fill(b) { b.append(group(null, TOP.map((id) => { const c = PAGES[id].note ? PAGES[id].note() : 0, r = link(id, c ? $t('settings.toReview', { x: c }) : '', c ? window.mnHealth.level() : 0), i = el('span', 'st-ic'); i.innerHTML = IC[id]; r.prepend(i); return r; }))); } },
  };
  const SIM = ['sim.taxRate', 'sim.fx', 'sim.trade', 'sim.buy', 'sim.sell'], TOP = ['general', 'nav', 'inv', ...(window.ArnakImport.can() ? ['imp'] : []), 'alerts', 'data'], top = (id) => { while (PAGES[id].up && PAGES[id].up !== 'more') id = PAGES[id].up; return id; };

  /* ---------- where the owner is, and moving around ---------- */
  let at = 'general', where = null, direct = null, win = null, sig = ''; const memo = {};       // where: null (closed) | desk | phone
  const root = () => (where === 'phone' ? document.querySelector('.m3-sheet') : win), scroller = () => root().querySelector('.st-body');
  const parent = () => (where === 'phone' ? (direct === at ? 'more' : PAGES[at].up || 'home') : PAGES[at].up);
  const settle = () => { const a = document.activeElement; if (a && a.closest('.st-num')) a.blur(); };      // a number still being typed is saved first
  const shut = () => { if (PAGES[at] && PAGES[at].leave) PAGES[at].leave(); };
  const leave = () => { settle(); undo = null; memo[at] = { y: scroller().scrollTop, k: '' }; shut(); };
  function go(id, k = 'go-' + id) { leave(); memo[at].k = k; at = id; show('fwd'); }
  function goBack() { const p = parent(); leave(); if (isPhone()) window.M3KIT.hap(); if (p === 'more') { where = null; window.M3KIT.more(); return; } at = p; show('back'); }
  /* read: a page with nothing to choose, so the line about saving stays empty
     dir: fwd | back | tab (another section) | stay (same page, fresh content) */
  function show(dir) {
    const S = root(), P = PAGES[at], box = scroller(), y = box.scrollTop, a = document.activeElement, k = dir === 'stay' && box.contains(a) ? a.dataset.k : '', up = parent(), h = S.querySelector('.st-h'), bk = S.querySelector('.st-back'), v = el('div', 'st-view' + (dir === 'fwd' || dir === 'back' ? ' ' + dir : ''));
    slot = null; sig = P.live ? P.live() : ''; h.textContent = P.name(); bk.hidden = !up; if (up) bk.setAttribute('aria-label', $t('settings.backTo', { name: (up === 'more' ? $t('settings.more') : PAGES[up].name()) })); S.setAttribute('aria-label', at === 'home' ? $t('common.settings') : $t('settings.settings', { name: P.name() }));
    S.classList.toggle('imp', top(at) === 'imp'); P.fill(v, () => show('stay')); box.replaceChildren(v); box.scrollTop = dir === 'stay' ? y : dir === 'back' ? (memo[at] || {}).y || 0 : 0;
    if (where === 'desk') side(); tell();
    const f = (q) => q && box.querySelector('[data-k="' + CSS.escape(q) + '"]'), t = dir === 'stay' ? f(k) : dir === 'back' ? f((memo[at] || {}).k) || h : dir === 'tab' ? null : h; if (t) t.focus({ preventScroll: true });
  }
  /* new data, or a choice made on another device, while the page is open. Never under the owner's fingers */
  const fresh = (force) => { if (!where || root().querySelector('.drag') || (document.activeElement && document.activeElement.closest('.st-num'))) return; const P = PAGES[at]; if (force || (P.live && P.live() !== sig)) show('stay'); };

  /* ---------- how the saving went ---------- */
  /* only a choice made here is told. What was on its way before the settings opened, and what the greeting and the alerts keep by themselves, is saved without a word */
  let timer = 0, last = 'idle', before = []; const OWN = ['greetLast', 'greetSeen', 'dismissed'], opened = () => { last = 'idle'; before = ST.waiting ? ST.waiting() : []; }, quiet = () => { if (!ST.waiting) return false; const l = ST.waiting(); before = before.filter((k) => l.includes(k)); return l.every((k) => before.includes(k) || OWN.includes(k)); };
  function tell() {
    if (!where) return; const st = ST.status(), s = A.bad ? 'sheet' : A.busy ? 'saving' : st === 'saving' && quiet() ? 'saved' : st, box = root().querySelector('.st-stat'); clearTimeout(timer);
    const put = (c, t, retry) => { last = c; if (box.dataset.s === c) return; box.dataset.s = c; box.replaceChildren(el('span', '', t)); if (retry) { const b = el('button', '', $t('settings.tryAgain')); b.type = 'button'; b.onclick = retry; box.append(b); } }, idle = () => put(PAGES[at].read ? 'none' : 'idle', PAGES[at].read ? '' : $t('settings.changesSaveAutomatically'));
    if (s === 'sheet') put('sheet', $t('settings.alertSettingsWerentSaved'), sendAlerts); else if (s === 'failed') put('failed', $t('settings.savedOnThisDeviceOnly'), () => ST.retry());
    else if (s === 'local') put('local', $t('settings.savedOnThisDevice')); else if (s === 'saving') { if (last === 'idle' || last === 'none' || last === 'saved') last = 'wait'; timer = setTimeout(() => put('saving', $t('settings.saving')), 350); }
    else if (last === 'idle' || last === 'none') idle(); else { put('saved', $t('settings.saved')); timer = setTimeout(idle, 2200); }
  }
  if (ST.onStatus) ST.onStatus(tell);

  /* ---------- computer: the window ---------- */
  const head = (box) => { const b = el('button', 'st-back'), h = el('h3', 'st-h'); b.type = 'button'; b.hidden = true; b.onclick = goBack; h.tabIndex = -1; box.append(b, h); return box; }, foot = () => { const s = el('div', 'st-stat'); s.setAttribute('role', 'status'); return s; };
  function side() { const nav = win.querySelector('.st-side nav'), on = top(at); if (!nav.children.length) nav.append(...TOP.map((id) => { const b = el('button', 'st-tab'); b.type = 'button'; b.dataset.s = id; const i = el('span'); i.innerHTML = IC[id]; b.append(i, el('span', 'nm', PAGES[id].name()), el('em')); b.onclick = () => { leave(); at = id; show('tab'); }; return b; }));
    for (const b of nav.children) { const id = b.dataset.s, c = PAGES[id].note ? PAGES[id].note() : 0, e = b.querySelector('em'); b.classList.toggle('on', id === on); if (id === on) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); e.hidden = !c; e.textContent = c || ''; } }
  function close(quiet) { if (where !== 'desk') return; settle(); shut(); undo = null; where = null; win.hidden = true; if (!quiet) (from && from.isConnected && from.offsetWidth ? from : document.getElementById('gear')).focus(); from = null; }
  let from = null;          // the button that opened the window: closing gives the focus back to it
  function desk() {
    { const a = document.activeElement; if (a && a.tagName === 'BUTTON' && !(win && win.contains(a))) from = a; }
    if (!win) {
      win = el('div', 'mn-sheet st-win'); win.setAttribute('role', 'dialog'); win.setAttribute('aria-modal', 'true'); const bg = el('div', 'mn-sheet-bg'), p = el('div', 'mn-sheet-panel'), x = el('button', 'mn-sheet-x', '✕'), w = el('div', 'st-wrap'), sd = el('div', 'st-side'), nv = el('nav'), m = el('div', 'st-main'); x.type = 'button'; x.setAttribute('aria-label', $t('common.close2')); nv.setAttribute('aria-label', $t('settings.settingsSections')); x.onclick = bg.onclick = () => close();
      sd.append(el('h3', '', $t('common.settings')), nv, foot()); m.append(head(el('div', 'st-bar')), el('div', 'st-body')); w.append(sd, m); p.append(x, w); win.append(bg, p); document.querySelector('.mn').append(win);
      document.addEventListener('keydown', (e) => { if (where !== 'desk') return; if (e.key === 'Escape') { e.preventDefault(); close(); } if (e.key !== 'Tab') return; const f = [...win.querySelectorAll('button:not(:disabled),select:not(:disabled),input,textarea')].filter((q) => q.offsetWidth && q.tabIndex >= 0), i = f.indexOf(document.activeElement); if ((i < 0 && !win.contains(document.activeElement)) || (e.shiftKey ? i === 0 : i === f.length - 1)) { e.preventDefault(); f[i >= 0 && e.shiftKey ? f.length - 1 : 0].focus(); } });
    }
    if (PAGES[at].phone) at = at === 'tx' ? 'issues' : 'general'; where = 'desk'; opened(); win.hidden = false; show('tab'); win.querySelector('.st-tab.on').focus();
  }

  /* ---------- phone: the sheet ---------- */
  function sheet() {
    const K = window.M3KIT; K.openSheet('', (b) => { where = 'phone'; opened(); b.append(head(el('div', 'st-bar')), el('div', 'st-body'), foot()); show('fwd'); }, () => { shut(); where = null; undo = null; K.settle(); }, 'st-on');
  }
  /* the keyboard covers the bottom of the screen without telling the page layout: the sheet gets shorter, and the field stays in sight */
  { const V = window.visualViewport, H = document.documentElement; if (V) { const fit = () => { const k = where === 'phone' ? Math.max(0, Math.round(innerHeight - V.height - V.offsetTop)) : 0; H.style.setProperty('--kb', (k > 80 ? k : 0) + 'px'); const a = document.activeElement; if (k > 80 && a && a.closest('.st-body')) a.scrollIntoView({ block: 'center' }); }; V.addEventListener('resize', fit); V.addEventListener('scroll', fit); } }

  function open(id) { if (id) at = id; else if (!isPhone()) at = top(at); if (isPhone()) phone(id); else desk(); }
  /* straight = opened from a button outside the settings, so "back" goes there */
  function phone(id, straight) { at = id || 'home'; direct = straight ? id : null; sheet(); }
  /* the window was resized or turned across the phone width while the settings are open: same page, other frame */
  matchMedia('(max-width:640px)').addEventListener('change', (e) => { if (!where) return; const id = at; if (e.matches) { close(true); at = id; direct = null; sheet(); } else { window.M3KIT.close(); at = id; desk(); } });

  /* ---------- the quick eye: hides amounts without opening settings ---------- */
  const eyes = new Set(); function eye(c) { const b = el('button', c); b.type = 'button'; b.innerHTML = N.EYE; b.setAttribute('aria-label', $t('settings.hideAmounts')); b.onclick = (e) => { e.stopPropagation(); if (window.M3KIT) window.M3KIT.hap(); C.set('privacy', !C.get('privacy')); }; eyes.add(b); mark(); return b; }
  function mark() { for (const b of eyes) { const on = C.get('privacy'); b.classList.toggle('off', on); b.setAttribute('aria-pressed', String(on)); if (!b.isConnected && b.dataset.seen) eyes.delete(b); if (b.isConnected) b.dataset.seen = 1; } }
  { const bell = document.getElementById('bell'); if (bell) bell.before(eye('mn-bell mn-eye d-only')); }
  document.addEventListener('mn:settings', (e) => { mark(); if (slot && where) slot(); if (e.detail === 'inv.range') { window.MN_VIEW.range = C.get('inv.range'); ['pf_chart', 'pf_chip', 'pf_ranges'].forEach((x) => dash.draw(x)); } if (/^(inv|sim)\./.test(e.detail) && window.ArnakPerf) window.ArnakPerf.settings(e.detail); });
  if (ST.onChange) ST.onChange(() => { mark(); fresh(true); }); dash.onData(() => fresh());
  /* the page Arnak opens on; a link to a page wins. Choices that arrive from the cloud a moment later count too, unless the app is already in use */
  let used = !!location.hash.slice(1); for (const t of ['pointerdown', 'keydown']) addEventListener(t, () => { used = true; }, { capture: true, once: true });
  const first = () => { if (used) return; const s = C.get('start'); if (s !== N.HOME && curPage() === N.HOME) document.getElementById('nav-' + s).click(); }; setTimeout(first, 0);
  const V = ['inv.range', 'inv.fund', 'inv.unit'], seen = V.map((k) => C.get(k)); ST.ready.then(() => { mark(); if (used) return; first(); V.forEach((k, i) => { if (C.get(k) !== seen[i]) document.dispatchEvent(new CustomEvent('mn:settings', { detail: k })); }); });
  window.ArnakSettingsUI = { open, phone, eye,
    /* for pages kept in a file of their own (import.js) */
    kit: { /* another section of the settings, with its own place in the side list and on the phone: first, or before Data */
      section(id, icon, first) { if (TOP.includes(id)) return; IC[id] = svg(icon); if (first) { TOP.unshift(id); if (!where && at === 'general') at = id; } else TOP.splice(TOP.indexOf('data'), 0, id); }, el, line, group, link, fact, seg, flip, empty, icon: IC, svg, pages: PAGES, go, back: goBack, at: () => (where ? at : ''), stay: () => { if (where) show('stay'); } } };
})();

;
/* ---------- the import screens: a section of the settings window ----------
   Opened from the settings, the toolbar or a page (enter): always this one section, with three tabs.
   What the file holds and what is written is decided in app/import/. Here it is shown and asked. Every line of the file is in one of the lists, and nothing is added while a question is open. */
(function () {
  'use strict';
  /* The owner's AI adds the documents: the page says how, and keeps what was added with its undo. Reading a file in the app itself is switched off; fileImport: true in the personal settings brings its screens back */
  const FILES = !!window.ARNAK_ME.fileImport, TITLE = () => $t(FILES ? 'import.title' : 'add.title');
  const I = window.ArnakImport, D = window.ArnakImportFormats, B = window.ArnakRecords, K = window.ArnakSettingsUI.kit, S = I.S, { el, line, group, link, fact, seg, flip, pages, go } = K, T = window.ArnakText, ltr = (t) => '\u2066' + t + '\u2069', own = (t) => '\u2068' + t + '\u2069';          // own: a name in any language keeps its own direction
  const N = new Intl.NumberFormat(T.lang === 'he' ? 'he' : 'en-US', { maximumFractionDigits: 8 }), money = (v, c) => { if (v == null) return '—'; let f; try { f = new Intl.NumberFormat('en-US', { style: 'currency', currency: c, currencyDisplay: 'narrowSymbol' }).format(Math.abs(v)); } catch (e) { f = c + ' ' + N.format(Math.abs(v)); } return ltr((v < 0 ? '−' : '') + f); };
  const day = (d) => (d ? T.short(d, true) : '—'), kinds = () => (S.map && S.map.kind === 'positions' ? 'holdings' : 'moves'), type = (t) => $t('import.type.' + t), many = (n) => $t('import.' + kinds(), { n }), P = () => S.plan;
  const button = (text, f, cls, k) => { const b = el('button', 'mn-btn' + (cls ? ' ' + cls : ''), text); b.type = 'button'; b.dataset.k = k || 'b-' + text; b.onclick = f; return b; }, bar = (...l) => { const d = el('div', 'imp-btns'); d.append(...l.filter(Boolean)); return d; }, info = (t, bad) => { const p = el('p', 'st-info' + (bad ? ' imp-bad' : ''), t); if (bad) p.setAttribute('role', 'alert'); return p; };
  const select = (k, label, opts, now, set, sub) => { const s = el('select', 'st-sel'); s.setAttribute('aria-label', label); s.dataset.k = k; for (const [v, t] of opts) { const o = el('option', '', t); o.value = v; s.append(o); } s.value = now; if (s.selectedIndex < 0) s.selectedIndex = 0; s.onchange = () => set(s.value); return line(label, sub, s); };
  const field = (k, label, now, set, kind) => { const i = el('input', 'imp-in'); i.type = kind || 'text'; i.value = now || ''; i.dataset.k = k; i.autocomplete = 'off'; i.setAttribute('aria-label', label); i.onchange = () => set(i.value.trim()); return line(label, null, i); };
  K.form = { N, ltr, own, money, day, button, bar, info, field };          // for the page of prices
  const to = (id, view) => () => { S.view = view; go(id); };
  /* a row that opens a list: one page serves all of them */
  const listed = (view, label, n, lv) => { const b = el('button', 'st-row st-link'); b.type = 'button'; b.dataset.k = 'go-imp_list' + view; b.append(el('span', 'st-t', label), el('span', 'st-v' + (lv ? ' l' + lv : ''), N.format(n)), el('i', 'st-go')); b.onclick = () => { S.view = view; S.more = 100; go('imp_list', 'go-imp_list' + view); }; return b; };
  const why = (r) => $t('import.why.' + ({ quote: 'columns', repeated: 'repeated', unknown: 'unreadable' }[r.why] || r.why)) + (r.what && !['columns', 'quote', 'direction'].includes(r.why) && !(r.why === 'missing') ? ' · ' + ltr(r.what) : '');
  const ERR = ['excel', 'pdf', 'page', 'binary', 'empty', 'table', 'open', 'read', 'tab', 'heading', 'gap', 'lost', 'changed', 'dates', 'permission', 'write', 'undo', 'gone', 'many', 'unknown'], error = (e) => $t('import.err.' + (ERR.includes(e.id) ? e.id : 'write'), { tab: e.tab || '', row: e.row || '', n: e.n || '', rows: (e.rows || []).slice(0, 8).join(', ') });

  /* ---------- the first page: three tabs ---------- */
  const IC = { file: K.svg('<path d="M12 15.500V5M7.500 9.500L12 5l4.500 4.500M5 15v3.500h14V15"/>'), bank: K.svg('<rect x="3.500" y="6" width="17" height="12.500" rx="2.500"/><path d="M3.500 10.500h17M7 15h4"/>'), investments: K.icon.inv, retirement: K.svg('<path d="M4 11l8-6 8 6M6 10v9h12v-9"/><path d="M12 12v4"/>'), custom: K.svg('<rect x="4" y="5" width="16" height="14" rx="2"/><path d="M4 10h16M10 10v9"/>') }, icon = (n) => { const i = el('span', 'imp-ic'); i.innerHTML = IC[n]; return i; };
  /* ---------- the page without files: three steps for the owner's own AI ---------- */
  const GUIDE = 'https://github.com/arnak-app/arnak/blob/main/docs/agent/', ASK = { sort: 'add-and-sort', folder: 'add-folder' };
  /* to the clipboard. Some browsers refuse inside Google's frame: then the older way, and at last the text itself, selected */
  async function copy(text, after, done) {
    try { await navigator.clipboard.writeText(text); done(true); return; } catch (e) { /* below */ } const t = el('textarea', 'imp-ta'); t.readOnly = true; t.dir = 'auto'; t.setAttribute('aria-label', $t('add.copyThis')); t.value = text; const old = after.parentNode.querySelector('textarea'); if (old) old.remove(); after.after(t); t.focus(); t.select();
    let ok = false; try { ok = document.execCommand('copy'); } catch (x) { /* it stays selected */ } if (ok) t.remove(); done(ok);
  }
  const guided = (text, k) => text + ' ' + $t('add.guide') + ' ' + GUIDE + ASK[k] + '.md';
  function message(k) {
    const q = el('div', 'imp-say'), said = el('span', '', $t('add.say.' + k)), b = button($t('add.copy'), () => copy(guided($t('add.say.' + k), k), q, (ok) => { if (ok) { b.textContent = $t('add.copied'); b.focus(); } else { const n = el('small', '', $t('add.selected')); n.setAttribute('role', 'status'); q.replaceWith(n); } }), 'pri', 'add-copy'); b.setAttribute('aria-live', 'polite'); said.dir = 'auto'; q.append(said, b); return q;
  }
  /* empty folders in Google Drive, one for each kind the owner chose in the first setup and an AI can add. The owner's AI makes them: the app has no access to Drive, and says so. The names stay the same in every message: the AI compares them to see what is missing */
  const FOLDERS = [['bank', 'bank'], ['cards', 'cards'], ['invest', 'invest'], ['pension', 'pension', 'savings']];
  const folders = () => { const F = window.ArnakFirst, mine = F && F.on() ? F.track() : [], l = FOLDERS.filter(([, ...k]) => k.some((x) => mine.includes(x))); return (l.length ? l : FOLDERS).map(([n]) => $t('add.folder.' + n)); };
  function maker() {
    const box = el('div', 'imp-make'), tree = el('div', 'imp-tree'), list = el('ul'), names = folders(), said = el('p', 'imp-told'), b = button($t('add.make'), () => copy(guided($t('add.say.make', { list: names.join(', ') }), 'folder'), said, (ok) => { said.textContent = $t(ok ? 'add.madeCopied' : 'add.madeSelected'); said.classList.add('on'); if (ok) b.focus(); }), 'pri', 'add-make'), icon1 = () => { const i = el('i'); i.innerHTML = K.svg('<path d="M3.500 7.500a2 2 0 0 1 2-2h4l2 2.500h7a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2z"/>'); return i; };
    said.setAttribute('role', 'status'); const root = el('b'); root.append(icon1(), $t('add.folder.root')); list.append(...names.map((n) => { const i = el('li'); i.append(icon1(), n); return i; })); tree.append(root, list); box.append(tree, b, said); return box;
  }
  const connect = () => { const a = el('a', '', $t('add.connect')); a.href = GUIDE + 'connect-sheet.md'; a.target = '_blank'; a.rel = 'noopener noreferrer'; return a; };
  function steps(b, l) {
    const o = el('ol', 'imp-steps');
    o.append(...l.map(([t, ...more]) => { const i = el('li'); i.append(el('b', '', $t(t))); i.append(...more.map((m) => (typeof m === 'string' ? el('small', '', $t(m)) : m))); return i; })); b.append(o);
  }
  const seen = () => el('p', 'imp-note', $t('add.sees'));
  /* a small drawn chat: what the owner sends, and what comes back. Drawn, so that it fits every AI and both languages */
  const DRAW = { copy: '<rect x="8.500" y="8.500" width="11" height="11" rx="2.500"/><path d="M15.500 8.500v-2a2 2 0 0 0-2-2h-7a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h2"/>', clip: '<path d="M19 11.500l-7.200 7.200a4.200 4.200 0 0 1-6-6l7.700-7.700a2.800 2.800 0 0 1 4 4l-7.600 7.600a1.400 1.400 0 0 1-2-2l6.700-6.700"/>', send: '<path d="M12 19V5.500M6 11.500l6-6 6 6"/>', check: '<path d="M5.500 12.500l4.200 4.200 8.800-9.200"/>', doc: '<path d="M7 3.500h6.500L18 8v12.500H7z"/><path d="M13.500 3.500V8H18M9.800 12.500h5.400M9.800 16h5.400"/>', photo: '<rect x="4" y="5" width="16" height="14" rx="2.500"/><circle cx="9" cy="10" r="1.500"/><path d="M4.500 17l5-4 3.500 2.500 3-2.500 3.500 3"/>', table: '<rect x="4" y="5" width="16" height="14" rx="2"/><path d="M4 10h16M4 14.500h16M10 5v14"/>' };
  const drawn = (k) => { const i = el('i'); i.innerHTML = K.svg(DRAW[k]); return i; };
  function chat() {
    const c = el('div', 'imp-chat'), me = el('div', 'me'), files = el('div', 'f'), ai = el('div', 'ai'), tick = el('span', 'ok'); c.setAttribute('role', 'img'); c.setAttribute('aria-label', $t('add.chat.label'));
    files.append(...[['doc', 'PDF'], ['photo', $t('add.chat.photo')], ['table', 'Excel']].map(([k, t]) => { const f = el('span', k); f.append(drawn(k), t); return f; })); me.append(files, el('p', '', $t('add.chat.me'))); tick.append(drawn('check')); ai.append(tick, el('p', '', $t('add.chat.ai'))); c.append(me, ai); return c;
  }
  function mine(b) {
    const text = $t('add.say.sort', { list: folders().join(', ') }), box = el('div', 'imp-make'), told = el('p', 'imp-told'), what = el('details', 'imp-what'), go1 = button($t('add.copyIt'), () => copy(guided(text, 'sort'), told, (ok) => { told.textContent = $t(ok ? 'add.sortCopied' : 'add.selected'); told.classList.add('on'); if (ok) go1.focus(); }), 'pri', 'add-copy'); told.setAttribute('role', 'status'); what.append(el('summary', '', $t('add.what')), el('p', '', text)); box.append(go1, told, what);
    const o = el('ol', 'imp-steps ic'), step = (k, t, ...more) => { const i = el('li'), x = drawn(k); x.setAttribute('aria-hidden', 'true'); i.append(x, el('b', '', $t(t)), ...more.map((m) => (typeof m === 'string' ? el('small', '', $t(m)) : m))); return i; }; o.append(step('copy', 'add.s1', box), step('clip', 'add.s2', 'add.s2s', 'add.history'), step('send', 'add.s3', 'add.s3s'));
    const n = el('p', 'imp-note', $t('add.can') + ' '); n.append(connect());
    b.append(chat(), o, group(null, [opens('go-imp_folder', $t('add.many'), $t('add.manySub'), '', 0, () => go('imp_folder', 'go-imp_folder')), past().length ? opens('go-imp_past', $t('add.past'), $t('add.pastSub'), '', 0, () => { S.more = 0; go('imp_past', 'go-imp_past'); }) : null]), n, seen());
  }
  if (!FILES) {
    pages.imp_folder = { up: 'imp', read: true, name: () => $t('add.folder'), fill(b) { const p = el('div', 'imp-panel'); steps(p, [['add.makeH', maker()], ['add.put', 'add.putS'], ['add.sendH', message('folder')]]); const n = el('p', 'imp-note', $t('add.drive') + ' '); n.append(connect()); p.append(n, seen()); b.append(p); } };
    pages.imp_past = { up: 'imp', read: true, name: () => $t('add.past'), live: () => LIVE(), fill: (b) => earlier(b) };
  }
  /* what a file can be for. A kind of file belongs here only when it can really be imported */
  const PURPOSES = ['bank', 'investments', 'retirement', 'custom'], TABS = ['import', 'history', 'formats'];
  const tabRows = (id) => { const d = dash.data(id); return d.status === 'ok' ? d.data : []; }, past = () => (tabRows('b_imports').length ? I.history({ Imports: tabRows('b_imports'), Activity: tabRows('b_activity'), Positions: tabRows('b_positions') }) : []);
  const named = (ids) => { const l = B.accounts(tabRows('b_accounts'), { ...T.read }).rows; return ids.split(', ').map((id) => (l.find((a) => a.id === id) || {}).name || id).map(own).join(', '); };
  function tabs() {
    const g = el('div', 'imp-tabs'); g.setAttribute('role', 'tablist'); g.setAttribute('aria-label', $t('import.title')); const now = S.tab || 'import', to = (t) => { S.tab = t; S.more = 0; K.stay(); };
    g.append(...TABS.map((t) => { const b = el('button', t === now ? 'on' : '', $t('import.tab.' + t)); b.type = 'button'; b.dataset.k = 'imp-tab-' + t; b.id = 'imp-tab-' + t; b.setAttribute('role', 'tab'); b.setAttribute('aria-selected', String(t === now)); b.setAttribute('aria-controls', 'imp-panel'); b.tabIndex = t === now ? 0 : -1; b.onclick = () => to(t); return b; }));
    g.onkeydown = (e) => { const d = { ArrowRight: T.rtl ? -1 : 1, ArrowLeft: T.rtl ? 1 : -1 }[e.key], i = TABS.indexOf(now), n = e.key === 'Home' ? 0 : e.key === 'End' ? TABS.length - 1 : d ? (i + d + TABS.length) % TABS.length : -1; if (n < 0) return; e.preventDefault(); g.children[n].focus(); to(TABS[n]); }; return g;
  }
  /* the device's own file chooser, and files dropped on the area */
  const take = (list) => { const l = [...(list || [])]; if (l.length > 1) { S.error = { id: 'many' }; K.stay(); } else if (l[0]) I.open(l[0]); };
  let input = null; const browse = () => { if (!input) { input = el('input'); input.type = 'file'; input.accept = '.csv,.xlsx,.xls,.tsv,.txt,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel,text/csv,text/plain,text/tab-separated-values'; input.hidden = true; input.dataset.k = 'imp-file'; input.onchange = () => { const f = [...input.files]; input.value = ''; take(f); }; document.body.append(input); } return input; };
  function zone() {
    const z = el('button', 'imp-zone'), t = el('b', '', $t('import.drop')); z.type = 'button'; z.dataset.k = 'imp-choose'; t.classList.add('d'); z.append(icon('file'), t, el('span', 'c', $t('import.chooseFile')), el('small', '', $t('import.fileTypes'))); z.onclick = () => browse().click(); browse(); let depth = 0; const over = (v) => z.classList.toggle('over', v), files = (e) => e.dataTransfer && [...e.dataTransfer.types].includes('Files');
    z.ondragenter = (e) => { if (files(e)) { e.preventDefault(); depth++; over(true); } }; z.ondragleave = () => { if (--depth <= 0) { depth = 0; over(false); } }; z.ondragover = (e) => { if (files(e)) { e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; } }; z.ondrop = (e) => { e.preventDefault(); depth = 0; over(false); take(e.dataTransfer.files); }; return z;
  }
  /* a file dropped beside the area must not make the browser leave Arnak */
  for (const t of ['dragover', 'drop']) addEventListener(t, (e) => { if (/^imp/.test(K.at()) && !e.defaultPrevented) { e.preventDefault(); if (e.dataTransfer) e.dataTransfer.dropEffect = 'none'; } });
  const start = (purpose, prefer) => { S.purpose = purpose; S.prefer = prefer || null; S.error = null; K.stay(); browse().click(); };
  function cards() { const g = el('div', 'imp-cards'); g.append(...PURPOSES.map((p) => { const b = el('button', S.purpose === p ? 'on' : ''); b.type = 'button'; b.dataset.k = 'imp-for-' + p; b.append(icon(p), el('b', '', $t('import.for.' + p)), el('small', '', $t('import.is.' + p))); b.setAttribute('aria-pressed', String(S.purpose === p)); b.onclick = () => start(p); return b; })); const s = el('section', 'st-g'); s.append(el('h4', '', $t('import.whatFor')), g); return s; }
  /* one row that opens something: title, a line under it, a value */
  const opens = (k, title, sub, value, lv, f) => { const r = el('button', 'st-row st-link'), t = el('div', 'st-t'); r.type = 'button'; r.dataset.k = k; t.append(el('span', '', title), el('small', '', sub)); r.append(t); if (value) r.append(el('span', 'st-v' + (lv ? ' l' + lv : ''), value)); r.append(el('i', 'st-go')); r.onclick = f; return r; };
  const used = (x) => [x.account ? named(x.account) : '', x.used ? ltr(day(x.used)) : ''].filter(Boolean).join(' · ') || ltr(x.header.slice(0, 4).join(' · '));
  function first(b) {
    if (S.error) { b.append(info(error(S.error), true)); if (S.error.id === 'unknown' && S.held) b.append(bar(button($t('import.byHand'), () => I.byHand(), '', 'by-hand'))); } b.append(zone(), bar(button($t('import.paste'), to('imp_paste'), 'imp-quiet', 'go-imp_paste')));
    const f = I.formats().slice(0, 3); if (f.length) b.append(group($t('import.recent'), f.map((x, i) => opens('recent' + i, ltr(x.name), used(x), '', 0, () => start('', x))))); b.append(cards()); const q = K.prices('imp'); if (q) b.append(group(null, [q]));
  }
  const state = (h) => (h.state === 'undone' ? $t('import.undone') : h.state === 'part' ? $t('import.partOf', { a: N.format(h.live + h.cancelled), b: N.format(h.rows) }) : $t('import.countRows', { n: h.live }));
  const more = (l, n) => (l.length > n ? bar(button($t('import.showMore', { n: N.format(l.length - n) }), () => { S.more = n + 200; K.stay(); }, '', 'more')) : ''), nothing = (t) => el('div', 'st-empty', t);
  function earlier(b) { const d = dash.data('b_imports'), l = past(), n = S.more || 50; if (!l.length) { b.append(nothing($t(d.status === 'ok' ? 'import.noHistory' : d.status === 'error' ? 'import.err.read' : 'common.loading'))); return; } b.append(group(null, l.slice(0, n).map((h) => opens('go-imp_old' + h.id, h.file === '—' ? $t('import.pasted') : ltr(h.file), named(h.account) + ' · ' + ltr(day(h.date)), state(h), h.state === 'part' || h.left ? 1 : 0, () => { S.old = h.id; S.sure = false; S.oldError = null; go('imp_old', 'go-imp_old' + h.id); }))), more(l, n)); }
  function formats(b) { const f = I.formats(); if (!f.length) { b.append(nothing($t('import.noFormats'))); return; } b.append(group(null, f.map((x, i) => { const q = button($t('import.forget'), () => { I.forget(i); K.stay(); }, '', 'forget' + i); q.setAttribute('aria-label', $t('import.forgetName', { name: x.name })); return line(ltr(x.name), used(x), q); }))); }

  /* ---------- what the file holds ---------- */
  const cash = () => S.map.kind === 'cash';
  const hinted = (l, t) => { l.querySelector('input').placeholder = t; return l; };
  const accounts = () => B.accounts((S.tabs && S.tabs.Accounts) || [], { ...T.read }).rows.filter((a) => a.open && (S.map.kind === 'positions' ? ['positions', 'movements'] : ['movements']).includes(a.detail) && (a.group === 'bank') === cash());
  function picker(k, label, now, set) {
    const e = I.existing(), ledger = e.ledger, have = window.ArnakImportPlan.waiting(B.accounts((S.tabs && S.tabs.Accounts) || [], { ...T.read }).rows, e.existing), was = now.startsWith('tab:'), m = S.map, opts = [...(now && now !== 'none' ? [] : [['', $t('import.pick')]]), ...accounts().map((a) => [a.id, a.name + ' · ' + a.currency]), ...have.filter((e) => (e.group === 'bank') === cash()).map((e) => ['tab:' + e.name, e.name]), ...(ledger && !cash() ? [['ledger', $t('import.ledgerAccount')]] : []), ['+', $t('import.newAccount')], ...(k ? [['none', $t('import.leaveOut')]] : [])], out = [select('acc' + k, label, opts, now, (v) => { set(v); if (v === '+' || v.startsWith('tab:')) m.fresh[k] ??= { name: '', currency: '', group: cash() ? 'bank' : S.purpose === 'retirement' ? 'retirement' : 'investments', method: 'average' }; I.again(); })]; out[0].classList.add('imp-wide'); if (now !== '+' && !was) return out; if (!k && now === '+' && opts.length === 1) out.length = 0;          // the first account: there is nothing to choose from
    if (cash()) { const f = (m.fresh[k] ??= { name: k, currency: T.currency, group: 'bank' }), put = (n) => (v) => { f[n] = n === 'currency' ? v.toUpperCase() : v; I.again(); }; const y = seg('fy' + k, $t('import.accountType'), [['bank', $t('import.bankAccount')], ['card', $t('import.creditCard')]], () => f.type || '', put('type')); y.classList.add('imp-wide'); out.push(y, was ? null : hinted(field('fn' + k, $t('import.accountName'), f.name, put('name')), $t(f.type === 'card' ? 'import.nameCard' : 'import.nameBank')), field('fi' + k, $t('import.bankOptional'), f.institution, put('institution')), field('fc' + k, $t('import.currency'), f.currency, put('currency'))); return out; }
    const f = (m.fresh[k] ??= { name: k, currency: T.currency, group: 'investments', method: 'average' }), put = (n) => (v) => { f[n] = n === 'currency' ? v.toUpperCase() : v; I.again(); }; out.push(was ? null : hinted(field('fn' + k, $t('import.accountName'), f.name, put('name')), $t('import.nameBroker')), field('fi' + k, $t('import.brokerOptional'), f.institution, put('institution')), field('fc' + k, $t('import.currency'), f.currency, put('currency')), was ? null : select('fg' + k, $t('import.group'), [['investments', $t('import.investments')], ['retirement', $t('import.retirement')]], f.group, put('group')), select('fm' + k, $t('import.costMethod'), [['average', $t('import.average')], ['fifo', $t('import.fifo')]], f.method, put('method'))); return out;
  }
  const orderSeg = (q) => seg('order', q ? ltr(q.sample) : $t('import.dateOrder'), q ? [['DMY', window.MN.dayHe(q.options.DMY)], ['MDY', window.MN.dayHe(q.options.MDY)]] : [['DMY', $t('import.dayFirst')], ['MDY', $t('import.monthFirst')]], () => S.map.order, (v) => { S.map.order = v; I.again(); });
  const markSeg = (q) => { const s = (q && q.sample) || '', c = /[.,]/.exec(s) || ['.'], a = s.replace(/[^\d.,]/g, ''), big = a.replace(/[.,]/g, ''), small = a.replace(',', '.'); return seg('decimal', q ? ltr(s) : $t('import.decimal'), q ? [[c[0] === ',' ? '.' : ',', ltr(N.format(big))], [c[0], ltr(small)]] : [['.', '1.50'], [',', '1,50']], () => S.map.decimal, (v) => { S.map.decimal = v; I.again(); }); };
  const feeSeg = () => seg('amountIs', $t('import.amountIs'), [['net', $t('import.afterFees')], ['gross', $t('import.beforeFees')]], () => S.map.amountIs, (v) => { S.map.amountIs = v; I.again(); });
  /* what is wrong with the chosen account, beside it */
  const notes = (p) => p.ask.filter((q) => q.id === 'name' || q.id === 'ledger').map((q) => { const l = line($t(q.id === 'name' ? 'import.nameTaken' : 'import.byLedger'), null); l.classList.add('imp-bad'); l.setAttribute('role', 'alert'); return l; });
  function questions(p) {
    const out = []; for (const q of p.ask) {
      if (q.id === 'columns') out.push(link('imp_cols', $t('import.toChoose'), 1)); else if (q.id === 'types') out.push(link('imp_types', $t('import.toChooseN', { n: q.words.length }), 1)); else if (q.id === 'order') out.push(orderSeg(q)); else if (q.id === 'decimal') out.push(markSeg(q)); else if (q.id === 'amountIs') out.push(feeSeg());
      else if (q.id === 'sign') out.push(((l) => { l.classList.add('imp-wide'); return l; })(seg('sign', own(q.name || '') + ' ' + ltr(q.sample), (/^\s*[-\u2212(]/.test(q.sample) ? [['minus_out', 'out'], ['plus_out', 'in']] : [['plus_out', 'out'], ['minus_out', 'in']]).map(([v, w]) => [v, $t(w === 'out' ? 'import.wentOut' : 'import.cameIn')]), () => S.map.amountIs, (v) => { S.map.amountIs = v; I.again(); }))); else if (q.id === 'closing') out.push(info($t('import.closingUnread'), true)); else if (q.id === 'group') out.push(line($t(cash() ? 'import.needsBank' : 'import.needsInvest', { name: q.names.join(', ') }), null)); else if (q.id === 'debt') out.push(line($t('import.byDebts', { name: q.names.join(', ') }), null));
      else if (q.id === 'date') out.push(field('date', $t('import.holdingsOn'), S.map.date, (v) => { S.map.date = v; I.again(); }, 'date')); else if (q.id === 'detail') out.push(line($t('import.otherDetail', { name: q.names.join(', ') }), null)); else if (q.id === 'maybe') out.push(listed('maybe', $t('import.maybe'), q.n, 1));
      else if (q.id === 'security') for (const s of q.list) { const l = seg('sec' + s.id, $t('import.sameSecurity', { a: ltr(s.ticker + ' · ' + s.currency + (s.exchange ? ' · ' + s.exchange : '')), b: ltr(s.as + ' · ' + s.asCurrency) }), [['same', $t('import.sameOne')], ['other', $t('import.otherOne')]], () => S.decide['security:' + s.id] || '', (v) => { S.decide['security:' + s.id] = v; I.again(); }); l.classList.add('imp-wide'); out.push(l); }
      else if (q.id === 'account_twice') out.push(line($t('import.alreadyIn', { name: q.name }), $t('import.sameRows', { n: q.n }), button($t('import.addAnyway'), () => { S.decide.account_twice = 'yes'; I.again(); }, '', 'twice')));
    } return out;
  }
  /* why nothing can be added yet: the first thing that is missing, in words. '' when the button works */
  function missing(p) {
    if (!p.ask.length) return p.add.length ? '' : $t('import.nothingNew'); const m = S.map, keys = p.labels.length ? p.labels : [''], chosen = (k) => (k ? m.accounts[k] || m.accounts[D.code(k)] : m.account) || '';
    if (keys.some((k) => !chosen(k))) return $t('import.do.account'); if (p.ask.some((q) => q.id === 'name')) return $t('import.nameTaken');
    for (const k of keys) { const c = chosen(k), f = m.fresh[k] || {}; if (c !== '+' && !c.startsWith('tab:')) continue; if (cash() && !f.type) return $t('import.do.type'); if (c === '+' && !f.name) return $t('import.do.name'); if (!/^[A-Z]{3}$/.test(window.ArnakMoney.code(f.currency))) return $t('import.do.currency'); }
    return $t('import.do.answer');
  }
  /* ---------- the review as it opens: what Arnak worked out, in plain words, and one button. What the file can't tell is asked first, one question at a time. All the rest is behind Change details ---------- */
  function choice(title, sub, opts, set) {
    const s = el('section', 'imp-q'), h = el('h4', '', title); h.tabIndex = -1; s.append(h); if (sub) s.append(el('p', '', sub));
    s.append(...opts.map(([v, t, small]) => { const b = el('button', 'imp-opt'); b.type = 'button'; b.dataset.k = 'q-' + v; b.append(el('span', '', t)); if (small) b.append(el('small', '', small)); b.onclick = () => { set(v); const n = document.querySelector('#imp-panel .imp-q h4,#imp-panel .imp-ready h4'); if (n) n.focus({ preventScroll: true }); }; return b; })); return s;
  }
  const answer = (put) => (v) => { put(v); I.again(); }, more1 = (open) => button($t(open ? 'import.less' : 'import.details'), () => { S.detail = !open; K.stay(); }, open ? 'imp-quiet' : '', 'details');
  function asking(p) {
    const m = S.map, q = p.ask[0], keys = p.labels.length ? p.labels : [''], chosen = (k) => (k ? m.accounts[k] || m.accounts[D.code(k)] : m.account) || '', put = (k, v) => { if (k) m.accounts[k] = v; else m.account = v; }, has = (id) => p.ask.some((x) => x.id === id), pickOne = (k) => {
      const sel = picker(k, '', '', () => {})[0].querySelector('select'); return choice(k ? $t('import.q.label', { x: own(k) }) : $t('import.whichAccount'), null, [...sel.options].filter((o) => o.value).map((o) => [o.value, o.value === '+' ? $t('import.q.new') : o.textContent]), answer((v) => put(k, v))); };
    const open = keys.find((k) => !chosen(k)); if ((has('account') || has('accounts')) && open !== undefined) return pickOne(open);
    if (has('fresh') && cash()) { const k = keys.find((x) => (chosen(x) === '+' || chosen(x).startsWith('tab:')) && !(m.fresh[x] || {}).type); if (k !== undefined) return choice(k ? $t('import.q.type', { x: own(k) }) : $t('import.q.isIt'), null, [['bank', $t('import.bankAccount')], ['card', $t('import.creditCard')]], answer((v) => { m.fresh[k].type = v; m.fresh[k].filled = ''; })); }
    if (q.id === 'order') return choice($t('import.q.order', { x: ltr(q.sample) }), null, ['DMY', 'MDY'].map((v) => [v, window.MN.dayHe(q.options[v])]), answer((v) => { m.order = v; }));
    if (q.id === 'decimal') { const c = /[.,]/.exec(q.sample) || ['.'], a = q.sample.replace(/[^\d.,]/g, ''); return choice($t('import.q.decimal', { x: ltr(q.sample) }), null, [[c[0] === ',' ? '.' : ',', ltr(N.format(a.replace(/[.,]/g, '')))], [c[0], ltr(a.replace(',', '.'))]], answer((v) => { m.decimal = v; })); }
    if (q.id === 'sign') { const minus = /^\s*[-\u2212(]/.test(q.sample); return choice($t('import.q.sign', { x: own(q.name || '') }), ltr(q.sample), [[minus ? 'minus_out' : 'plus_out', $t('import.wentOut')], [minus ? 'plus_out' : 'minus_out', $t('import.cameIn')]], answer((v) => { m.amountIs = v; })); }
    if (q.id === 'amountIs') return choice($t('import.q.fees'), null, [['net', $t('import.q.feesIn')], ['gross', $t('import.q.feesOut')]], answer((v) => { m.amountIs = v; }));
    if (q.id === 'types' && cash()) { const k = q.words[0], w = p.words[k], inn = k[0] === '+'; return choice($t(inn ? 'import.q.cameFrom' : 'import.q.wentTo', { x: own(w.label || '') }), $t('import.q.left', { n: q.words.length }), [[inn ? 'income' : 'spending', type(inn ? 'income' : 'spending')], ['own_transfer', type('own_transfer')], ...(q.words.length > 1 ? [['all', $t('import.allCount')]] : [])], answer((v) => { for (const x of v === 'all' ? q.words : [k]) m.types[x] = v === 'all' ? (x[0] === '+' ? 'income' : 'spending') : v; })); }
    if (q.id === 'maybe') return choice($t('import.q.maybe', { n: q.n }), null, [['look', $t('import.q.look')], ['add', $t('import.addAll')], ['skip', $t('import.leaveAll')]], (v) => { if (v === 'look') { S.view = 'maybe'; S.more = 100; go('imp_list', 'q-look'); return; } for (const x of p.maybe) S.decide[x.line] = v; I.again(); });
    if (q.id === 'account_twice') return choice($t('import.alreadyIn', { name: q.name }), $t('import.sameRows', { n: q.n }), [['twice', $t('import.addAnyway')]], answer(() => { S.decide.account_twice = 'yes'; }));
    return null;
  }
  /* the plain list of what is about to happen */
  function ready(p) {
    const s = el('section', 'imp-ready'), n = p.add.length, sum = (f) => p.add.filter(f).reduce((t, x) => t + x.amount, 0), cur = [...new Set(p.add.map((x) => x.currency))], h = el('h4', '', n ? $t(cash() ? 'import.sum.cash' : S.map.kind === 'positions' ? 'import.sum.holdings' : 'import.sum.moves', { n }) : $t('import.nothingNew')); h.tabIndex = -1; s.append(h, el('p', '', [S.name ? ltr(S.name) : $t('import.pasted'), p.from ? day(p.from) + ' – ' + day(p.to) : ''].filter(Boolean).join(' · ')));
    const l = [], kindOf = (a) => (cash() ? $t(window.ArnakImportCash.isCard(a) ? 'import.creditCard' : 'import.bankAccount') : ''), fresh = Object.values(S.map.fresh); for (const a of p.accounts) l.push(fact(p.accounts.length > 1 ? own(a.name) : $t('import.sum.into'), p.accounts.length > 1 ? $t('import.countRows', { n: p.add.filter((x) => x.account === a.id).length }) : own(a.name), [a.fresh ? $t('import.newAccount') : '', kindOf(a) === a.name ? '' : kindOf(a)].filter(Boolean).join(' · ') || null));
    if (cash() && n && cur.length === 1) { const i = sum((x) => x.amount > 0), o = sum((x) => x.amount < 0); if (i) l.push(fact($t('import.cameIn'), money(i, cur[0]))); if (o) l.push(fact($t('import.wentOut'), money(-o, cur[0]))); }
    for (const a of p.accounts) { const c = (p.closing || {})[a.id], x = c && p.add.concat(p.same).find((q) => q.line === c.line), card = window.ArnakImportCash.isCard(a); if (x) l.push(fact($t(card ? 'import.owedOn' : 'import.balanceOn', { date: day(x.date) }) + (p.accounts.length > 1 ? ' · ' + a.name : ''), money(card ? -c.value : c.value, a.currency))); }
    if (p.accounts.some((a) => a.fresh) && fresh.some((f) => f.assumed && f.filled)) l.push(fact($t('import.currency'), ltr(p.accounts.find((a) => a.fresh).currency), $t('import.sum.assumed')));
    if (p.same.length) l.push(fact($t('import.sum.same'), N.format(p.same.length), $t('import.sum.sameNote'))); for (const v of ['bad', 'differs']) if (p[v].length) l.push(listed(v, $t(v === 'bad' ? 'import.sum.bad' : 'import.differs'), p[v].length, 1)); if (p.skipped.length) l.push(listed('skipped', $t('import.skipped'), p.skipped.length));
    for (const w of p.warn) l.push(fact($t('import.warn.' + w.id), N.format(w.n), w.names ? w.names.join(', ') : $t(w.id === 'sheet' ? 'import.rows' : 'import.lines', { x: ltr(w.lines.slice(0, 12).join(', ') + (w.lines.length > 12 ? '…' : '')) }), 1)); s.append(group(null, l)); return s;
  }
  const balances = (p) => { const m = S.map, l = (p.open || []).filter((a) => !a.known); return l.length && !p.ask.some((x) => ['types', 'sign'].includes(x.id)) ? group($t('import.sum.balance'), l.map((a) => field('bal' + a.id, $t(a.card ? 'import.owedOn' : 'import.balanceOn', { date: day(a.date) }) + (l.length > 1 ? ' · ' + a.name : ''), (m.closing || {})[a.id], (v) => { (m.closing ??= {})[a.id] = v; I.again(); }))) : null; };
  function review(b) {
    const p = P(); if (S.detail || p.ask.some((x) => x.id === 'columns')) { full(b); return; } if (S.moved) b.append(info($t('import.moved')));
    const other = button($t('import.otherFile'), I.reset, '', 'other'); if (!p.ask.length) { b.append(ready(p)); const x = p.add.length && balances(p); if (x) b.append(x); const add = button(cash() ? $t('import.sum.add', { n: p.add.length }) : many(p.add.length), () => I.commit(), 'pri', 'imp-add'), foot = bar(p.add.length ? add : null, more1(false), other); foot.classList.add('imp-foot'); b.append(foot); return; }
    const q = asking(p); if (!q) { full(b); return; } b.append(q, bar(more1(false), other));
  }
  /* everything about the file, for whoever wants to look or change something */
  function full(b) {
    const p = P(), m = S.map, several = p.labels.length > 0, setting = p.ask.some((x) => ['account', 'accounts', 'fresh', 'name'].includes(x.id)), one = several ? null : picker('', $t('import.account'), m.account, (v) => { m.account = v; }), found = p.waiting ?? ['add', 'same', 'maybe', 'differs', 'skipped', 'bad'].reduce((n, k) => n + p[k].length, 0); if (S.moved) b.append(info($t('import.moved'))); const q = questions(p);
    if (p.ask.some((x) => x.id === 'columns')) { b.append(group(S.name ? ltr(S.name) : $t('import.pasted'), q), bar(button($t('import.otherFile'), I.reset, '', 'other'))); return; }
    b.append(info((S.name ? ltr(S.name) : $t('import.pasted')) + ' · ' + $t('import.rowsFound', { n: found }))); if (S.detail) b.append(bar(more1(true)));
    b.append(group($t(several ? 'import.whichAccounts' : 'import.whichAccount'), several ? notes(p).concat(p.labels.flatMap((k) => picker(k, ltr(k), m.accounts[k] || m.accounts[D.code(k)] || '', (v) => { m.accounts[k] = v; }))) : ((l) => [l[0], ...notes(p), ...l.slice(1)])(one))); if (q.length) b.append(group($t('import.needsAnswer'), q));
    /* the file has no balances: without one the account has no value, and the net worth says it is partial */
    { const x = balances(p); if (x) b.append(x); }
    if (p.odd && p.odd.length) b.append(group($t('import.sameAccount'), p.odd.map((a) => { const s = select('link-' + a.id, own(a.name), [...(m.links && m.links[a.id] ? [] : [['', $t('import.pick')]]), ...a.names.map((n) => [n, n]), ['none', $t('import.noneOfThese')]], (m.links || {})[a.id] || '', (v) => { (m.links ??= {})[a.id] = v; I.again(); }); s.classList.add('imp-wide'); return s; })));
    if (!p.ask.length && p.add.length) { const i = I.impact(); b.append(group($t('common.netWorth'), [link('imp_after', i ? money(whole(i.before.total), T.currency) + ' ← '.replace('←', T.rtl ? '←' : '→') + money(whole(i.after.total), T.currency) : '', i && !i.after.complete ? 1 : 0)])); }
    if (p.waiting == null) b.append(group($t('import.inTheFile'), [listed('add', $t('import.new'), p.add.length), p.same.length ? listed('same', $t('import.same'), p.same.length) : null, p.differs.length ? listed('differs', $t('import.differs'), p.differs.length, 1) : null, p.bad.length ? listed('bad', $t('import.bad'), p.bad.length, 1) : null, p.skipped.length ? listed('skipped', $t('import.skipped'), p.skipped.length) : null, p.other.length ? listed('other', $t('import.other'), p.other.length) : null, p.from ? fact($t('import.period'), day(p.from) + ' – ' + day(p.to)) : null, p.write.Securities && p.write.Securities.length ? fact($t('import.newSecurities'), N.format(p.write.Securities.length)) : null]));
    if (p.warn.length) b.append(group($t('import.toCheck'), p.warn.map((w) => fact($t('import.warn.' + w.id), N.format(w.n), w.names ? w.names.join(', ') : $t(w.id === 'sheet' ? 'import.rows' : 'import.lines', { x: ltr(w.lines.slice(0, 12).join(', ') + (w.lines.length > 12 ? '…' : '')) }), 1))));
    if (!setting) b.append(group($t('import.format'), [link('imp_cols', m.name ? ltr(m.name) : $t('import.found')), Object.keys(p.words || {}).length ? link('imp_types', N.format(Object.keys(p.words).length)) : null, flip($t('import.remember'), null, S.keep, (v) => { S.keep = v; })]));
    const add = button(p.ask.length ? $t('import.addIt') : many(p.add.length), () => I.commit(), 'pri', 'imp-add'), foot = bar(add, button($t('import.otherFile'), I.reset, '', 'other')); add.disabled = p.ask.length > 0 || !p.add.length; foot.classList.add('imp-foot'); const why = missing(p); if (why) { const w = el('p', 'imp-why', why); w.setAttribute('role', 'status'); foot.prepend(w); } b.append(foot);
  }
  function progress(b) { const w = el('div', 'imp-wait'), t = S.step === 'writing' && S.total ? $t('import.writing', { a: N.format(S.done), b: N.format(S.total) }) : $t('import.reading'); w.setAttribute('role', 'status'); w.append(el('span', '', t)); if (S.step === 'writing' && S.total) { const g = el('progress'); g.max = S.total; g.value = S.done; g.setAttribute('aria-label', t); w.append(g); } b.append(w); }
  function finished(b) {
    const p = P(), h = past().find((x) => x.id === S.last), n = h ? h.live : p.add.length; b.append(group(null, [fact($t('import.added'), N.format(n), p.accounts.map((a) => a.name).join(', ')), p.same.length ? fact($t('import.same'), N.format(p.same.length)) : null, p.left.length ? listed(p.bad.length ? 'bad' : p.differs.length ? 'differs' : 'skipped', $t('import.notAdded'), p.left.length, 1) : null, null])); if (S.saved) b.append(info($t('import.nextTime')));
    { const q = K.prices('imp'); if (q) b.append(group(null, [q])); }
    b.append(bar(button($t('import.another'), I.reset, 'pri', 'another'), button($t('import.undo'), () => { S.old = S.last; S.sure = false; S.oldError = null; go('imp_old', 'undo'); }, '', 'undo')));
  }
  /* an Excel file with several sheets that hold a table */
  function sheets(b) { b.append(group($t('import.whichSheet'), S.sheets.map((s, i) => opens('sheet' + i, ltr(s.name), $t('import.countRows', { n: s.rows }), '', 0, () => I.sheet(i)))), bar(button($t('import.otherFile'), I.reset, '', 'other'))); }
  function stopped(b) { b.append(info(error(S.error), true), group(null, [fact($t('import.written'), S.done == null ? '—' : N.format(S.done) + ' / ' + N.format(S.total))]), bar(button($t('import.goOn'), () => I.resume(), 'pri', 'goon'), button($t('import.otherFile'), I.reset, '', 'other'))); }
  const LIVE = () => [S.step, S.done, past().map((h) => h.live + '/' + h.cancelled), tabRows('b_activity').length, window.ArnakPrices.missing().length].join();
  /* a file that is open stays where it was when another tab, or another section of the settings, is looked at */
  pages.imp = { read: true, name: TITLE, live: LIVE, fill(b) { if (!FILES) { const p = el('div', 'imp-panel'); p.id = 'imp-panel'; mine(p); b.append(p); return; } const p = el('div', 'imp-panel'), t = S.tab || 'import'; p.id = 'imp-panel'; p.setAttribute('role', 'tabpanel'); p.setAttribute('aria-labelledby', 'imp-tab-' + t); b.append(tabs(), p); (t === 'history' ? earlier : t === 'formats' ? formats : { review, sheets, stopped, done: finished, reading: progress, writing: progress }[S.step] || first)(p); } };

  /* ---------- pasted text ---------- */
  pages.imp_paste = { up: 'imp', read: true, name: () => $t('import.paste'), fill(b) { const t = el('textarea', 'imp-ta'), ok = button($t('import.continue'), async () => { const v = S.text; S.text = ''; I.paste(v); S.tab = 'import'; K.back(); }, 'pri', 'paste-ok'); t.dir = 'auto'; t.dataset.k = 'imp-text'; t.value = S.text || ''; t.spellcheck = false; t.setAttribute('aria-label', $t('import.csvText')); t.placeholder = 'Date,Type,Symbol,Quantity,Price,Amount'; ok.disabled = !t.value.trim(); t.oninput = () => { S.text = t.value; ok.disabled = !t.value.trim(); }; b.append(t, bar(ok)); } };

  /* ---------- what the accounts will hold, to compare with the broker ---------- */
  const whole = (v) => (v == null ? v : Math.round(v * 100) / 100); let kept = null; const after = (p) => (kept && kept[0] === p ? kept[1] : (kept = [p, window.ArnakImportAfter({ plan: p, tabs: S.tabs, read: { decimal: window.ArnakText.read.decimal, order: window.ArnakText.read.order }, today: window.$today() })])[1]);
  /* a balance or a price that is old still counts: it isn't missing */
  const old = (n) => ['data.oldDebt', 'data.oldPrice'].some((k) => { const [a, b, c] = $t(k, { x: '\u0001', date: '\u0001' }).split('\u0001'); return n.startsWith(a) && n.includes(b) && n.endsWith(c); });
  pages.imp_after = { up: 'imp', read: true, name: () => $t('import.after'), fill(b) {
    const p = P(), i = I.impact(), c = T.currency, row = (name, x, z, lv) => fact(name, money(z, c), Math.abs((x || 0) - (z || 0)) < 0.005 && (x == null) === (z == null) ? null : el('small', 'n', $t('import.now', { x: money(x, c) })), lv); if (!p || p.ask.length) return;
    if (i) b.append(group($t('common.netWorth'), [row($t('import.total'), i.before.total, i.after.total, i.after.complete ? 0 : 1), ...i.after.missing.map((n) => fact(own(n), $t(old(n) ? 'import.old' : 'import.missing'), null, 1))]), group($t('import.accounts'), i.accounts.map((a) => row(own(a.name), a.before, a.after))));
    for (const a of after(p)) b.append(group(a.name, [...(a.known ? [] : [fact($t('import.balance'), '—', null, 1)]), ...(a.cash.length ? a.cash : !a.known ? [] : [{ currency: a.currency, amount: 0 }]).map((c) => fact($t('import.cash'), money(c.amount, c.currency))), ...a.holdings.map((h) => fact(ltr(h.symbol), ltr(N.format(h.quantity))))]));
  } };

  /* ---------- the lists ---------- */
  const item = (r, view) => {
    if (['bad', 'other'].includes(view) || !r.date) return line(view === 'bad' ? why(r) : $t('import.line', { n: r.line }), el('small', 'imp-raw n', ltr(r.cells.filter(Boolean).join(' · ')) + (view === 'bad' ? '\n' + $t('import.line', { n: r.line }) : '')));
    const held = S.map.kind === 'positions', head = held ? (r.symbol ? ltr(r.symbol) : $t('import.cash')) : type(r.type) + (r.symbol ? ' · ' + ltr(r.symbol) : r.balance !== undefined && r.note ? ' · ' + own(r.note) : ''), sub = [day(r.date), r.category && r.type === 'spending' ? T.cats[r.category] || r.category : '', r.quantity ? ltr(N.format(Math.abs(r.quantity)) + (r.price != null ? ' × ' + money(r.price, r.currency) : '')) : '', P().accounts.length > 1 ? (P().accounts.find((a) => a.id === r.account) || {}).name : '', r.twin ? (r.tab ? $t('import.tabRow', { tab: r.tab, n: r.twin }) : $t('import.sheetRow', { n: r.twin })) : ''].filter(Boolean).join(' · ');
    const x = line(head, el('small', 'n', sub), el('span', 'st-v n', money(held ? r.value ?? (r.quantity != null && r.price != null ? r.quantity * r.price : null) : r.amount, r.currency))); if (view !== 'maybe') return x;
    x.classList.add('imp-maybe'); const g = seg('m' + r.line, head, [['add', $t('import.addIt')], ['skip', $t('import.leaveOut')]], () => S.decide[r.line] || '', (v) => { S.decide[r.line] = v; S.asked = true; }); x.append(g.querySelector('.st-seg')); return x;
  };
  pages.imp_list = { up: 'imp', read: true, name: () => $t('import.' + ({ add: 'new' }[S.view] || S.view || 'new')), fill(b) {
    const p = P(); if (!p) return; if (S.view === 'maybe') { S.asking ||= p.maybe.slice(); } const l = S.view === 'maybe' ? S.asking : p[S.view] || [];
    if (S.view === 'maybe' && l.length > 1) b.append(bar(...[['add', 'import.addAll'], ['skip', 'import.leaveAll']].map(([v, k]) => button($t(k), () => { for (const r of l) S.decide[r.line] = v; K.stay(); }, '', 'all-' + v))));
    b.append(group(null, l.slice(0, S.more || 100).map((r) => item(r, S.view)))); if (l.length > (S.more || 100)) b.append(bar(button($t('import.showMore', { n: N.format(l.length - (S.more || 100)) }), () => { S.more = (S.more || 100) + 200; K.stay(); }, '', 'more')));
  }, leave() { S.asking = null; if (S.asked) { S.asked = false; I.again(); } } };

  /* ---------- columns and words ---------- */
  pages.imp_cols = { up: 'imp', read: true, name: () => $t('import.columns'), fill(b) {
    const m = S.map, p = P(); if (!m) return; const lines = D.linesOf(S.file, m).slice(m.head + 1).filter((l) => !l.broken && !l.other && l.cells.length > 1), sample = (h) => { const i = m.header.indexOf(h), r = lines.find((l) => l.cells[i]); return r ? r.cells[i] : ''; }, fields = () => D.FIELDS[m.kind], label = (f) => $t('import.f.' + (f === 'name' && m.kind === 'cash' ? 'payee' : f)), name = (h) => (m.head < 0 ? $t('import.columnN', { n: h }) + ' · ' : '') + (m.head < 0 ? sample(h) : h);
    b.append(group(null, [((l) => { l.classList.add('imp-wide'); return l; })(seg('kind', $t('import.kind'), [['activity', $t('import.kindMoves')], ['positions', $t('import.kindHoldings')], ['cash', $t('import.kindCash')]], () => m.kind, (v) => { m.kind = v; m.columns = D.guess(m.header, v); I.remap(); }))])); if (!m.kind) return;
    b.append(group(null, fields().flatMap((f) => { const now = m.columns[f] || [], n = D.MANY.includes(f) ? now.length + 1 : 1; return Array.from({ length: n }, (x, i) => (i && i === n - 1 && !now.length ? null : select('c-' + f + i, label(f) + (i ? ' ' + (i + 1) : ''), [['', '—'], ...m.header.map((h) => [h, name(h)])], now[i] || '', (v) => { const l = now.slice(); if (v) l[i] = v; else l.splice(i, 1); for (const k in m.columns) if (k !== f) m.columns[k] = m.columns[k].filter((h) => h !== v); m.columns[f] = [...new Set(l)]; for (const k in m.columns) if (!m.columns[k].length) delete m.columns[k]; I.remap(); }, now[i] && m.head >= 0 ? el('small', 'n', ltr(sample(now[i]))) : null))).filter(Boolean); })));
    b.append(group(null, [orderSeg(), markSeg(), m.kind === 'activity' && (m.columns.fee || m.columns.tax) ? feeSeg() : null])); if (p.unused.length) b.append(group($t('import.unused'), p.unused.map((h) => line(name(h), m.head >= 0 ? el('small', 'n', ltr(sample(h))) : null))));
  } };
  pages.imp_types = { up: 'imp', read: true, name: () => $t('import.types'), fill(b) { const w = (P() || {}).words || {}, opts = [...(cash() ? window.ArnakRecords.CASH : window.ArnakImportPlan.TYPES).map((t) => [t, type(t)]), ['none', $t('import.notAMovement')]], open = Object.keys(w).filter((k) => !w[k].type);
    /* many payees at once: what went out is spending, what came in is income */
    if (cash() && open.length > 1) b.append(bar(button($t('import.allCount'), () => { for (const k of open) S.map.types[k] = k[0] === '+' ? 'income' : 'spending'; I.again(); K.stay(); }, '', 'all-count'))); b.append(group(null, Object.keys(w).sort((a, z) => !!w[a].type - !!w[z].type || w[z].n - w[a].n).map((k, i) => select('t' + i, w[k].label ? $t(k[0] === '+' ? 'import.cameIn' : 'import.wentOut') + ' · ' + own(w[k].label) : ltr(k), [...(w[k].type ? [] : [['', $t('import.pick')]]), ...opts], w[k].type, (v) => { S.map.types[k] = v; I.again(); }, $t('import.times', { n: N.format(w[k].n) }))))); } };

  /* ---------- one earlier import, and undo ---------- */
  pages.imp_old = { up: FILES ? 'imp' : 'imp_past', read: true, name: () => $t(FILES ? 'import.anImport' : 'add.past'), live: LIVE, fill(b) {
    const h = past().find((x) => x.id === S.old); if (!h) return; if (S.oldError) b.append(info(error(S.oldError), true)); b.append(group(null, [fact($t('import.file'), h.file === '—' ? $t('import.pasted') : ltr(h.file)), fact($t('import.account'), named(h.account)), fact($t('import.addedOn'), day(h.date)), h.from ? fact($t('import.period'), day(h.from) + ' – ' + day(h.to)) : null, fact($t('import.written'), state(h), null, h.state === 'part' ? 1 : 0), h.left ? fact($t('import.notAdded'), N.format(h.left), ltr(h.lines), 1) : null]));
    if (h.live) { const u = button(S.undoing ? $t('import.undoing') : S.sure ? $t('import.undoSure', { n: N.format(h.live) }) : $t('import.undo'), async () => { if (!S.sure) { S.sure = true; K.stay(); return; } S.undoing = true; S.oldError = null; K.stay(); try { await I.undo(h.id); } catch (e) { S.oldError = e.problem || { id: 'write' }; } S.undoing = S.sure = false; if (S.step === 'done') I.reset(); K.stay(); }, S.sure ? 'imp-danger' : '', 'do-undo'); u.disabled = !!S.undoing; b.append(bar(u)); }
  } };
  /* Custom CSV: the columns come first, then the preview */
  let asked = null; I.onChange(() => { if (!/^imp/.test(K.at())) return; if (S.step === 'review' && S.purpose === 'custom' && S.map !== asked) { asked = S.map; S.tab = 'import'; if (K.at() === 'imp') { go('imp_cols', 'go-imp_cols'); return; } } K.stay(); });

  /* ---------- the ways in: the toolbar, and the pages a file belongs to ---------- */
  const way = (cls, purpose, label) => { const b = el('button', cls), t = TITLE(); b.type = 'button'; b.innerHTML = K.icon.imp; if (label) b.append(el('span', '', label)); else { b.setAttribute('aria-label', t); b.title = t; } b.onclick = () => enter(purpose); return b; };
  function enter(purpose) { if (S.step === 'home') { S.purpose = purpose || ''; S.prefer = null; S.error = null; } S.tab = 'import'; if (matchMedia('(max-width:640px)').matches) window.ArnakSettingsUI.phone('imp', true); else window.ArnakSettingsUI.open('imp'); }
  if (I.can()) { const bell = document.getElementById('bell'); bell.before(way('mn-bell imp-way d-only', '')); for (const [q, p] of [['#portfolio .pf-hd', 'investments'], ['#pen-k1', 'retirement']]) { const h = document.querySelector(q); if (h) h.append(way('imp-here d-only', p, $t(FILES ? 'import.short' : 'add.short'))); } }
  window.ArnakImportUI = { enter, title: TITLE, can: I.can, phone: (page) => { const p = { stocks: 'investments', pension: 'retirement', bank: 'bank' }[page]; return p && I.can() ? way('imp-here', p, TITLE()) : ''; }, icon: K.icon.imp };
})();

;
/* ---------- prices: which securities have none, and where each one comes from. Reached from Import and from the settings of the investments. What is written: app/import/prices.js ---------- */
(function () {
  'use strict';
  if (!window.ArnakImport.can()) return;
  const X = window.ArnakPrices, K = window.ArnakSettingsUI.kit, { el, line, group, fact, pages, go } = K, { N, ltr, own, money, day, button, bar, info, field } = K.form, T = window.ArnakText;
  const S = { symbol: '', from: 'imp', google: null, price: null, date: null, found: null, busy: false, error: null }, ERR = ['tab', 'heading', 'read', 'permission'], said = (e) => { const q = e.problem || { id: 'write' }; return $t((ERR.includes(q.id) ? 'import.err.' : 'price.err.') + q.id, { tab: q.tab || '', x: q.x || '', y: q.y || '' }); };
  const source = (o) => (o.price == null ? '' : $t('price.from.' + (o.from === 'live' ? (o.google ? 'google' : 'sheet') : o.from))), LIVE = () => JSON.stringify([X.list(), S.busy]);
  const opens = (o) => { const b = el('button', 'st-row st-link'), t = el('div', 'st-t'); b.type = 'button'; b.dataset.k = 'price-' + o.symbol; t.append(el('span', '', ltr(o.symbol)), el('small', '', [o.name !== o.symbol ? own(o.name) : '', source(o), o.price != null && o.from !== 'live' ? ltr(day(o.at)) : ''].filter(Boolean).join(' · '))); b.append(t, el('span', 'st-v' + (o.price == null || (o.old && o.from !== 'live') ? ' l1' : ''), o.price == null ? $t('import.missing') : money(o.price, o.currency)), el('i', 'st-go')); b.onclick = () => { Object.assign(S, { symbol: o.symbol, google: null, price: null, date: null, found: null, error: null }); go('price', 'price-' + o.symbol); }; return b; };
  pages.prices = { get up() { return S.from; }, read: true, name: () => $t('price.title'), live: LIVE, fill(b) { const l = X.list(), no = l.filter((o) => o.price == null), rest = l.filter((o) => o.price != null); if (!l.length) { b.append(el('div', 'st-empty', $t('price.none'))); return; } if (no.length) b.append(group($t('price.missing'), no.map(opens))); if (rest.length) b.append(group(no.length ? $t('price.set') : null, rest.map(opens))); } };
  const busy = async (f, back) => { S.busy = true; S.error = null; K.stay(); try { await f(); } catch (e) { if (!e.problem) console.warn('[arnak] price', e); S.error = said(e); } S.busy = false; if (K.at() !== 'price') return; if (back && !S.error) K.back(); else K.stay(); };
  pages.price = { up: 'prices', read: true, name: () => S.symbol, live: LIVE, fill(b) {
    const o = X.list().find((x) => x.symbol === S.symbol), f = S.found; if (!o) return; const off = (x) => { x.disabled = S.busy; return x; }; if (S.error) b.append(info(S.error, true));
    b.append(group(o.name !== o.symbol ? own(o.name) : null, [fact($t('import.f.quantity'), ltr(N.format(o.quantity))), o.price != null ? fact($t('import.f.price'), money(o.price, o.currency), source(o) + (o.at ? ' · ' + ltr(day(o.at)) : '')) : null, o.last ? fact($t('price.last'), money(o.last.price, o.currency), ltr(day(o.last.date))) : null]));
    if (o.google) { b.append(group('Google Finance', [line(ltr(o.google), null, off(button($t('price.remove'), () => busy(() => X.remove(o)), '', 'pr-remove')))])); }
    else if (!o.own) {
      if (S.google == null) S.google = X.guess(o); const far = f && o.last && Math.abs(f.price / o.last.price - 1) > 0.3, i = field('pr-google', $t('price.symbol'), S.google, (v) => { S.google = v; }); i.querySelector('input').oninput = (e) => { S.google = e.target.value; }; i.querySelector('input').dir = 'ltr';
      b.append(group('Google Finance', [i, f ? fact(own(f.name), money(f.price, f.currency), ltr(day(f.date))) : null, far ? fact($t('price.far'), ltr(N.format(Math.round((f.price / o.last.price - 1) * 100)) + '%'), null, 1) : null]), bar(f ? off(button($t('price.use'), () => busy(async () => { await X.use(); S.found = null; }, true), 'pri', 'pr-use')) : null, off(button(S.busy ? $t('price.looking') : $t('price.look'), () => { S.found = null; busy(async () => { S.found = await X.probe(o, S.google); }); }, f ? '' : 'pri', 'pr-look'))));
    }
    if (S.price == null) { S.price = o.last ? String(o.last.price) : ''; S.date = o.last ? o.last.date : window.$today(); } const keep = (k) => (v) => { S[k] = v; }, p = field('pr-price', $t('import.f.price') + ' (' + o.currency + ')', S.price, keep('price')), d = field('pr-date', $t('import.f.date'), S.date, keep('date'), 'date'); for (const [x, k] of [[p, 'price'], [d, 'date']]) x.querySelector('input').oninput = (e) => { S[k] = e.target.value; }; p.querySelector('input').inputMode = 'decimal'; d.querySelector('input').max = window.$today();
    if (!o.own) b.append(group($t('price.own'), [p, d]), bar(off(button($t('price.save'), () => busy(() => X.type(o.symbol, window.ArnakRead.number(S.price, { decimal: T.read.decimal }), S.date), true), '', 'pr-save'))));
  }, leave() { S.found = null; X.cancel().catch((e) => console.warn('[arnak] price', e)); } };
  K.prices = (from) => { const n = X.missing().length; if (!X.list().length) return null; const b = K.link('prices', n ? $t('price.nMissing', { n }) : '', n ? 1 : 0); b.addEventListener('click', () => { S.from = from; }, true); return b; };
})();

;
/* ---------- a newer version from a file: only where Arnak runs in the owner's own Google Sheet (ArnakPlatform.versions, docs/platform.md) ---------- */
(function () {
  'use strict';
  const V = window.ArnakPlatform.versions; if (!V) return;
  const K = window.ArnakSettingsUI.kit, { el, group, fact, pages } = K, { ltr, button, bar, info } = K.form; let busy = false, error = '';
  const run = async (f) => { busy = true; error = ''; K.stay(); try { await f(); window.ArnakPlatform.restart(); } catch (e) { console.warn('[arnak] update', e); error = $t('settings.updateFailed', { x: e.message }); } busy = false; if (K.at() === 'update') K.stay(); };
  pages.update = { up: 'data', read: true, name: () => $t('settings.update'), live: () => busy + error, fill(b) {
    if (error) b.append(info(error, true)); b.append(group(null, [fact($t('settings.updateHave'), ltr(V.now))], busy ? $t('settings.updateBusy') : $t('settings.updateNote')));
    const f = el('input'); f.type = 'file'; f.hidden = true; f.onchange = () => { const x = f.files[0]; if (x) run(() => V.install(x)); }; const off = (x) => { x.disabled = busy; return x; };
    b.append(f, bar(V.previous ? off(button($t('settings.updateBack'), () => run(() => V.back()), '', 'up-back')) : null, off(button($t('settings.updateChoose'), () => f.click(), 'pri', 'up-file'))));
  } };
  K.update = () => K.link('update');
})();

;
/* ---------- answers for the owner's own AI: only where Arnak runs in the owner's own Google Sheet (ArnakPlatform.ask, docs/platform.md). Off until switched on here ----------
   The answers are worked out in a second, hidden copy of the app's calculations, so that the months it goes through never move the page the owner is looking at.
   They are renewed when Arnak opens and when the records change while it is open. */
(function () {
  'use strict';
  const A = window.ArnakPlatform.ask; if (!A || (window.ArnakSample && window.ArnakSample.on())) return;
  const D = window.ArnakData, K = window.ArnakSettingsUI.kit, { el, group, fact, flip, pages } = K, { ltr, button, bar, info } = K.form, S = { on: A.on, busy: false, error: '', look: null, tried: '' };
  const CALC = /^(text|core|rules|import)\/(?!(run|prices|file|after|modules|health|settings|state|extend|first)\.js$)/, plain = (r) => r.split('!')[0].replace(/^'|'$/g, '').replace(/''/g, "'"), again = () => { if (K.at() === 'answers') K.stay(); };
  const sha = async (v) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(JSON.stringify([v, window.$today(), window.ArnakPlatform.versions.now]))))].map((b) => b.toString(16).padStart(2, '0')).join('');
  /* what the page has now. null while something is still on its way or could not be read */
  const have = () => { const o = {}; for (const k in D.sources) { if (D.errors[k] === 'no_tab') continue; if (D.errors[k] || !D.answers[k]) return null; o[k] = D.answers[k].values; } return o; };
  const fresh = async () => { const s = await window.ArnakPlatform.sheets(), o = {}; await Promise.all(Object.keys(D.sources).map(async (k) => { try { o[k] = (await s.read(D.sources[k])).rows; } catch (e) { if (e.code !== 'no_tab') throw e; } })); return Object.fromEntries(Object.keys(D.sources).filter((k) => o[k]).map((k) => [k, o[k]])); };
  function calculate(rows) {
    const f = document.createElement('iframe'); f.hidden = true; f.setAttribute('aria-hidden', 'true'); document.body.append(f);
    try {
      const w = f.contentWindow, d = f.contentDocument, run = (text) => { const s = d.createElement('script'); s.textContent = text; d.head.append(s); }, none = async () => null;
      w.ArnakPlatform = { name: 'answers', has: [], sheets: none, choices: none, record: none, assistant: none, web: none, dictation: none, desktop: none, restart() {} };
      w.ArnakFirst = { on: () => window.ArnakFirst.on(), twice: (a) => window.ArnakFirst.twice(a) };                                      // a new owner's Arnak doesn't call what was never set up missing. Neither may the answers
      run(document.getElementById('my-settings').textContent); for (const s of document.querySelectorAll('script[data-f]')) if (CALC.test(s.dataset.f)) run(s.textContent);
      const a = w.arnakAnswers_(w.JSON.parse(JSON.stringify(rows)), []), z = window.ArnakText.timeZone, at = new Intl.DateTimeFormat('sv-SE', { timeZone: z, dateStyle: 'short', timeStyle: 'short' }).format(new Date());
      return JSON.parse(JSON.stringify({ ...a.tabs, Ask: w.arnakFront_(a, at, z, 'looks when Arnak opens and when records change while it is open') }));
    } finally { f.remove(); }
  }
  async function renew(force) {
    if (S.busy || !S.on) return; const now = have(); if (!now && !force) return; S.busy = true;
    try {
      const id = now && await sha(now); if (!force && id === S.tried) return; S.tried = id; S.look = await A.call('look'); S.on = S.look.on; if (!S.on || (!force && S.look.id === id && /^CURRENT/.test(S.look.status))) return;
      S.error = ''; again(); const prints = await A.call('start', { tabs: [...new Set(Object.values(D.sources).map(plain))] }), rows = await fresh();
      S.look = await A.call('write', { tabs: calculate(rows), prints, id: await sha(rows) });
    } catch (e) { console.warn('[arnak] answers', e); S.error = $t('settings.answersFailed', { x: e.message }); } finally { S.busy = false; again(); }
  }
  let t = 0; window.dash.onData(() => { if (!S.on) return; clearTimeout(t); t = setTimeout(renew, 4000); });
  const turn = async (v) => { S.busy = true; S.error = ''; again(); try { S.look = await A.call(v ? 'on' : 'off'); S.on = S.look.on; } catch (e) { S.error = $t('settings.answersFailed', { x: e.message }); } S.busy = false; again(); if (S.on && !S.error) renew(true); };
  /* the instructions for the owner's AI (apps-script/app/ask-skill.md), with this Sheet's address in them */
  const copy = async (e) => {
    const b = e.currentTarget, say = (k) => { b.textContent = $t('settings.' + k); }; if (!S.look || !S.look.sheet) { try { S.look = await A.call('look'); } catch (x) { S.error = $t('settings.answersFailed', { x: x.message }); again(); return; } }
    const text = document.getElementById('ask-skill').textContent.trim().replace('PASTE_THE_ADDRESS_OF_YOUR_SHEET', () => S.look.sheet);
    try { await navigator.clipboard.writeText(text); say('answersCopied'); } catch (x) { let t = b.parentNode.querySelector('textarea'); if (!t) { t = el('textarea', 'mn-inp'); t.readOnly = true; t.rows = 6; t.dir = 'ltr'; t.style.width = '100%'; t.setAttribute('aria-label', $t('settings.answersCopy')); b.after(t); } t.value = text; t.focus(); t.select(); say('answersSelected'); }
  };
  const para = (k) => el('p', 'st-note', $t('settings.' + k)), part = (title, ...more) => { const g = el('section', 'st-g'); g.append(el('h4', '', $t('settings.' + title)), ...more); return g; };
  pages.answers = { read: true, name: () => $t('settings.answers'), live: () => JSON.stringify(S), fill(b) {
    if (S.error) b.append(info(S.error, true)); const asks = el('ul', 'st-asks'); asks.append(...[$t('settings.answersAsk1'), $t('settings.answersAsk2'), $t('settings.answersAsk3'), $t('settings.answersAsk4')].map((x) => el('li', '', x)));
    b.append(el('h4', 'st-title', $t('settings.answersTitle')), el('p', 'st-lead', $t('settings.answersIntro')), asks, group(null, [flip($t('settings.answersPrepare'), null, S.on, turn, S.busy)], $t('settings.answersNote')));
    const steps = el('ol', 'st-steps'), how = part('answersAsk', steps); steps.append(...[$t('settings.answersStep1'), $t('settings.answersStep2'), $t('settings.answersStep3')].map((x) => el('li', '', x))); b.append(how);
    if (S.on) {
      const l = S.look, ok = l && !S.error && /^CURRENT/.test(l.status), r = button($t('settings.answersRenew'), () => renew(true), '', 'ans-renew'), c = bar(button($t('settings.answersCopy'), copy, 'pri', 'ans-copy')); r.disabled = S.busy; c.style.marginTop = '12px';
      how.append(c);
      b.append(group(null, [fact($t('settings.answersState'), S.busy ? $t('settings.answersBusy') : !l || !l.status ? $t('settings.answersNotYet') : ok ? $t('settings.answersCurrent') : $t('settings.answersOld'), null, S.busy || ok ? 0 : 1), l && l.prepared ? fact($t('settings.answersPrepared'), ltr(l.prepared)) : null]), bar(r));
    }
    b.append(group(null, [K.link('answersmore')], $t('settings.answersReach')), para('answersAdvice'));
  } };
  pages.answersmore = { up: 'answers', read: true, name: () => $t('settings.answersMore'), fill(b) { b.append(part('answersAccess', ...['answersNoMore', 'answersReach', 'answersBlock', 'answersOne'].map(para)), part('answersRemove', para('answersGone'))); } };
  K.section('answers', '<path d="M20 11.500a7.500 7.500 0 0 1-11 6.600L4 19.500l1.400-4.600A7.500 7.500 0 1 1 20 11.500z"/><path d="M9 11.500h6"/>');
})();

;
/* ---------- settings of the investment book: the price history with one press (app/import/history.js), and the funds to compare with ---------- */
(function () {
  'use strict';
  if (!window.ArnakSettingsUI.kit.form) return;
  const H = window.ArnakHistory, C = window.ArnakSettings, K = window.ArnakSettingsUI.kit, { el, line, group, fact, flip, pages, go } = K, { N, ltr, own, money, day, button, bar, info, field } = K.form, S = H.S, off = new Set(), U = { symbol: '', google: '', error: null, saved: 0, f: null, sure: false, text: '', own: null, from: 'inv' }, rate = (o) => o.kind === 'rate';
  const ERR = ['tab', 'read', 'permission'], said = (e) => { const q = (e && e.problem) || { id: 'write' }; return ERR.includes(q.id) ? $t('import.err.' + q.id, { tab: q.tab || '', x: '', y: '' }) : q.id === 'symbol' ? $t('price.err.symbol', { x: ltr(q.x) }) : /^(table|same|room)$/.test(q.id) ? $t(q.id === 'room' ? 'history.why.room' : 'history.err.' + q.id) : /^(excel|pdf|page|binary|empty|open)$/.test(q.id) ? $t('import.err.' + q.id) : $t('history.notSaved'); };
  const NEWS = () => S.phase + S.done + S.items.length + (S.phase === 'idle' ? H.needs().map((o) => o.state).join() : ''), stay = () => { if (/^hist/.test(K.at())) K.stay(); }, long = (o) => (o.name && o.name !== o.symbol ? own(o.name) : ''), keeps = () => S.items.filter((o) => o.got && o.got.ok && !off.has(o.symbol));
  /* what was found, in one line: which security, how it stands against the prices paid, and what it doesn't cover */
  const held = (o) => { const c = o.got.check; return o.kind !== 'security' ? '' : o.got.sure ? $t('history.confirmed') : !c.seen ? $t('history.noPurchase') : c.off.length ? $t('history.fitsSome', { a: N.format(c.seen - c.off.length), b: N.format(c.seen) }) : $t('history.fitsAll', { n: N.format(c.seen) }); };
  const lacks = (c) => (c.from ? $t('history.starts', { date: ltr(day(c.from)) }) : c.to ? $t('history.ends', { date: ltr(day(c.to)) }) : c.hole ? $t('history.hole', { a: ltr(day(c.hole.from)), b: ltr(day(c.hole.to)) }) : '');
  const why = (o) => { const g = o.got || {}; return g.why === 'currency' ? $t('history.why.currency', { x: ltr(g.said), y: ltr(o.currency) }) : g.why === 'split' ? $t('history.why.split', { k: ltr(N.format(g.check.k >= 1 ? g.check.k : 1 / g.check.k)) }) : $t('history.why.' + (['unit', 'other', 'room', 'days'].includes(g.why) ? g.why : 'unknown')); };
  const small = (...l) => { const s = el('div', 'st-s'); for (const x of l.filter(Boolean)) s.append(el('div', '', x)); return s; };
  const found = (o) => flip(ltr(o.kind === 'rate' ? o.got.name : o.symbol), small([o.kind === 'rate' ? '' : own(o.got.name || o.name), o.kind === 'rate' ? ltr(N.format(o.got.last[1])) : money(o.got.last[1], o.got.currency)].filter(Boolean).join(' · '), held(o), o.got.odd ? $t('history.odd', { n: N.format(o.got.odd) }) : '', lacks(o.got.cover)), !off.has(o.symbol), (v) => { if (v) off.delete(o.symbol); else off.add(o.symbol); K.stay(); });
  const failed = (o) => { const r = el('button', 'st-row st-link'), t = el('span', 'st-t', ltr(o.symbol)); r.type = 'button'; r.dataset.k = 'hist-' + o.symbol; t.append(el('small', '', why(o))); r.append(t, el('span', 'st-v l1', ''), el('i', 'st-go')); r.onclick = () => { U.symbol = o.symbol; U.google = (o.got && o.got.google) || o.google[0] || ''; U.error = null; U.sure = false; go('hist1', 'hist-' + o.symbol); }; return r; };
  /* a purchase that doesn't fit: what was paid, the closing price, how far apart, and where it is written */
  const apart = (o, x) => fact(ltr(day(x.date)), ltr((x.ratio > 1 ? '+' : '−') + N.format(Math.round(Math.abs(x.ratio - 1) * 100)) + '%'), small($t('history.paid', { x: money(x.price, o.currency), y: money(x.close, o.currency) }), x.row ? $t('history.inRow', { n: N.format(x.row) }) : ''), 1);
  const misfits = (o) => { const c = (o.got || {}).check; return c && c.off.length ? group($t('history.rule'), c.off.slice(0, 4).map((x) => apart(o, x))) : null; };
  const keep = (o) => { if (o.got.sure) { const l = C.get('inv.sure') || []; if (!l.includes(o.symbol)) C.set('inv.sure', [...l, o.symbol]); } };
  /* accepted against the check: asked twice, because the return will rest on it */
  const anyway = (o, done) => (!/^(other|split)$/.test((o.got || {}).why) ? [] : U.sure ? [info($t('history.sure')), bar(button($t('history.yes'), () => { H.accept(o); U.sure = false; done(); }, 'pri', 'hist-yes'), button($t('menu.cancel'), () => { U.sure = false; K.stay(); }, '', 'hist-no'))] : [bar(button($t('history.anyway'), () => { U.sure = true; K.stay(); }, '', 'hist-anyway'))]);
  const toOwn = (symbol, k) => { U.symbol = symbol; U.text = ''; U.own = null; U.error = null; U.sure = false; go('hist2', k); };
  const quit = () => { off.clear(); H.cancel().catch((e) => console.warn('[arnak] history', e)); };
  pages.hist = { get up() { return U.from; }, read: true, name: () => $t(U.from === 'data' ? 'history.rates' : 'history.title'), live: NEWS, fill(b) {
    if (S.error) b.append(info(said(S.error), true));
    if (S.phase === 'busy') { const w = info($t('history.asking', { a: N.format(S.done), b: N.format(S.items.length) })); w.setAttribute('role', 'status'); b.append(w, bar(button($t('menu.cancel'), () => { quit(); K.stay(); }, '', 'hist-cancel'))); return; }
    if (S.phase === 'review') { const ok = S.items.filter((o) => o.got && o.got.ok), no = S.items.filter((o) => !(o.got && o.got.ok)), n = keeps().length; if (ok.length) b.append(group($t('history.found'), ok.map(found))); if (no.length) b.append(group($t('history.notFound'), no.map(failed)));
      b.append(bar(n ? button($t('history.save', { n: N.format(n) }), async () => { const sure = keeps().filter((o) => o.got.sure); try { U.saved = await H.save(keeps().map((o) => o.symbol)); off.clear(); sure.forEach(keep); } catch (e) { console.warn('[arnak] history', e); } stay(); }, 'pri', 'hist-save') : null, button($t('menu.cancel'), () => { quit(); K.stay(); }, '', 'hist-cancel'))); return; }
    const l = H.needs(), no = l.filter((o) => o.state === 'none'), part = l.filter((o) => o.state === 'part'), all = l.filter((o) => o.state === 'all'), sure = C.get('inv.sure') || [], row = (v, lv) => (o) => { if (o.kind === 'rate' || o.state === 'all') return fact(ltr(o.symbol), v(o), [long(o), o.state === 'all' && sure.includes(o.symbol) ? $t('history.confirmed') : ''].filter(Boolean).join(' · ') || null, lv); const r = el('button', 'st-row st-link'), t = el('span', 'st-t', ltr(o.symbol)); r.type = 'button'; r.dataset.k = 'hist2-' + o.symbol; if (long(o)) t.append(el('small', '', long(o))); r.append(t, el('span', 'st-v l1', v(o)), el('i', 'st-go')); r.onclick = () => toOwn(o.symbol, r.dataset.k); return r; }; if (U.saved) { b.append(info($t('history.saved', { n: N.format(U.saved) }))); }
    if (!l.length) { b.append(el('div', 'st-empty', $t('price.none'))); return; }
    const noP = no.filter((o) => !rate(o)), noR = no.filter(rate), what = row(() => $t('import.missing'), 1); if (noP.length) b.append(group($t('history.missing'), noP.map(what))); if (noR.length) b.append(group($t('history.noRate'), noR.map(what)));
    if (no.length) b.append(bar(button($t(noP.length ? 'history.get' : 'history.getRates'), async () => { U.saved = 0; off.clear(); const p = H.start(), t = setInterval(stay, 600); stay(); await p; clearInterval(t); stay(); }, 'pri', 'hist-get')));
    if (part.length) b.append(group($t('common.partial'), part.map(row((o) => (o.cover && lacks(o.cover)) || $t('common.partial'), 1)))); if (all.length) b.append(group($t('history.ready'), all.map(row(() => '✓'))));
  }, leave() { U.saved = 0; if (!/^hist[12]$/.test(K.next || '') && S.phase !== 'idle') setTimeout(() => { if (!/^hist/.test(K.at())) quit(); }, 0); } };
  /* the same page from the data settings and from an alert: for somebody without investments, whose bank account or card is in another currency */
  K.rates = () => { const l = H.needs().filter(rate); if (!l.length) return null; const no = l.filter((o) => o.state === 'none').length, b = K.link('hist', no ? $t('price.nMissing', { n: no }) : '✓', no ? 1 : 0); b.querySelector('.st-t').textContent = $t('history.rates'); b.addEventListener('click', () => { U.from = 'data'; }, true); return b; };
  K.history = (...x) => { const b = K.link('hist', ...x); b.querySelector('.st-t').textContent = $t('history.title'); b.addEventListener('click', () => { U.from = 'inv'; }, true); return b; };
  window.ArnakSettingsUI.prices = () => { U.from = 'inv'; };
  window.ArnakSettingsUI.rates = () => { U.from = 'data'; if (matchMedia('(max-width:640px)').matches) window.ArnakSettingsUI.phone('hist', true); else window.ArnakSettingsUI.open('hist'); };
  /* one that wasn't found: another symbol, tried again */
  pages.hist1 = { up: 'hist', read: true, name: () => U.symbol, live: () => S.phase, fill(b) {
    const o = S.items.find((x) => x.symbol === U.symbol); if (!o) { b.append(info($t('history.missing'))); return; } if (U.error) b.append(info(said(U.error), true)); const busy = S.phase === 'busy', g = o.got || {};
    b.append(group(long(o) || null, [g.ok ? found(o) : fact($t('history.result'), '', why(o))])); { const m = misfits(o); if (m) b.append(m, info($t('history.fixRow'))); }
    const f = field('hist-google', $t('price.symbol'), U.google, (v) => { U.google = v; }), i = f.querySelector('input'); i.dir = 'ltr'; i.oninput = () => { U.google = i.value; }; const go1 = button(busy ? $t('price.looking') : $t('price.look'), async () => { U.error = null; try { const p = H.again(o.symbol, U.google); K.stay(); await p; } catch (e) { U.error = e; } stay(); }, 'pri', 'hist-look'); go1.disabled = busy; if (o.kind !== 'rate') b.append(group('Google Finance', [f]), bar(go1, g.ok ? null : button($t('history.own'), () => toOwn(o.symbol, 'hist-own'), '', 'hist-own')), ...(busy ? [] : anyway(o, () => K.back())));
  }, leave() { setTimeout(() => { if (!/^hist/.test(K.at()) && S.phase !== 'idle') quit(); }, 0); } };

  /* prices the owner has: pasted, or from a file. For what Google doesn't know. The same check as Google's, and nothing is written before the owner has seen it */
  let input = null; const file = (f) => { if (!input) { input = el('input'); input.type = 'file'; input.accept = '.csv,.tsv,.txt,text/csv,text/plain'; input.hidden = true; input.dataset.k = 'hist-file'; document.body.append(input); } input.onchange = async () => { const x = input.files[0]; input.value = ''; if (!x) return; let r; try { r = window.ArnakImportFile.decode(new Uint8Array(await x.arrayBuffer()), { hebrew: window.ArnakText.country === 'IL' }); } catch (e) { r = { error: 'open' }; } if (r.error) { U.error = { problem: { id: r.error } }; stay(); return; } U.text = r.text; f(); }; return input; };
  const look = (k) => { U.error = null; U.sure = false; U.own = null; try { U.own = H.bring(U.symbol, U.text, k); } catch (e) { if (!e.problem) console.warn('[arnak] history', e); U.error = e.problem ? e : { problem: { id: 'table' } }; } stay(); };
  pages.hist2 = { get up() { return S.phase === 'review' && S.items.some((x) => x.symbol === U.symbol) ? 'hist1' : 'hist'; }, read: true, name: () => U.symbol, live: () => S.phase, fill(b) {
    const o = H.needs().find((x) => x.symbol === U.symbol), n = U.own, g = n && n.got; if (!o) { b.append(info($t('history.missing'))); return; } if (U.error) b.append(info(said(U.error), true));
    if (!g) { const t = el('textarea', 'imp-ta'), ok = button($t('history.check'), () => look(), 'pri', 'hist-check'); t.dir = 'ltr'; t.dataset.k = 'hist-text'; t.value = U.text; t.spellcheck = false; t.setAttribute('aria-label', $t('history.own')); t.placeholder = 'Date,Close\n2026-01-02,101.25'; ok.disabled = !U.text.trim(); t.oninput = () => { U.text = t.value; ok.disabled = !t.value.trim(); }; b.append(info($t('history.ownHint', { x: ltr(o.currency) })), t, bar(ok, button($t('import.chooseFile'), () => file(() => look()).click(), '', 'hist-choose'))); return; }
    const first = g.add[0], end = g.add[g.add.length - 1], by = H.times(g); b.append(group(long(o) || null, [fact($t('history.nPrices', { n: N.format(g.add.length) }), money(end[1], g.currency), small(ltr(day(first[0])) + ' – ' + ltr(day(end[0])), g.ok ? held(n) : '', lacks(g.cover), g.lost ? $t('history.lost', { n: N.format(g.lost) }) : '')), g.ok || g.why === 'ask' ? null : fact($t('history.result'), '', why(n), 1)].filter(Boolean))); { const m = misfits(n); if (m) b.append(m, g.ok ? '' : info($t('history.fixRow'))); }
    if (g.why === 'ask') b.append(info($t('history.unit', { x: ltr(g.currency) })), bar(button($t('history.inWhole', { x: ltr(g.currency) }), () => look(1), '', 'hist-whole'), button($t('history.inParts'), () => look(100), '', 'hist-parts'))); if (g.why === 'unit') b.append(bar(button($t(by > 1 ? 'history.by100' : 'history.times100'), () => look(g.k * by), 'pri', 'hist-by')));
    const again = button($t('import.paste'), () => { U.own = null; U.error = null; K.stay(); }, '', 'hist-again'); if (g.ok) { const s = button($t('history.saveOwn', { n: N.format(g.add.length) }), async () => { s.disabled = true; U.error = null; try { await H.keepOwn(n); keep(n); U.own = null; U.text = ''; U.saved = 1; if (K.at() === 'hist2') go('hist'); } catch (e) { console.warn('[arnak] history', e); U.error = e; stay(); } }, 'pri', 'hist-keep'); b.append(bar(s, again)); } else b.append(bar(again), ...anyway(n, () => K.stay()));
  }, leave() { setTimeout(() => { if (!/^hist/.test(K.at())) { U.own = null; U.text = ''; if (S.phase !== 'idle') quit(); } }, 0); } };

  /* ---- funds to compare with: up to three at once, and the owner's own ---- */
  const FUND = () => ({ symbol: '', name: '', currency: window.ArnakText.currency, paid: false });
  pages.funds = { up: 'inv', name: () => $t('history.funds'), live: () => JSON.stringify([C.get('inv.funds'), C.get('inv.ownFunds')]), fill(b) {
    const P = window.ArnakPortfolio, l = P.fundList(), on = C.get('inv.funds') || l.slice(0, 1).map((f) => f.symbol), mine = C.get('inv.ownFunds') || [], full = on.length >= 3;
    b.append(group($t('history.upTo3'), l.map((f) => flip(own(f.name), [ltr(f.symbol), ltr(f.currency), f.dividends === 'paid' ? $t('history.paysOut') : ''].filter((x) => x && x !== ltr('')).join(' · '), on.includes(f.symbol), (v) => { const n = v ? [...on, f.symbol] : on.filter((x) => x !== f.symbol); if (n.length && n.length <= 3) C.set('inv.funds', n); K.stay(); }, on.includes(f.symbol) ? on.length === 1 : full))));
    if (mine.length) b.append(group($t('history.yourFunds'), mine.map((f, i) => line(own(f.name || f.symbol), ltr(f.symbol), button($t('price.remove'), () => { const s = C.get('inv.funds'); C.set('inv.ownFunds', mine.filter((x) => x !== f)); if (s) { const n = s.filter((x) => x !== f.symbol); C.set('inv.funds', n.length ? n : null); } K.stay(); }, '', 'fund-x' + i)))));
    b.append(group(null, [K.link('fund'), K.link('hist')])); } };
  pages.fund = { up: 'funds', read: true, name: () => $t('history.addFund'), fill(b) {
    const f = (U.f ??= FUND()), text = (k, label) => { const r = field('fund-' + k, label, f[k], (v) => { f[k] = v; }), i = r.querySelector('input'); i.oninput = () => { f[k] = i.value; }; if (k !== 'name') i.dir = 'ltr'; return r; }; if (U.error) b.append(info(U.error, true));
    b.append(group(null, [text('symbol', $t('history.symbol')), text('name', $t('history.name')), text('currency', $t('history.currency')), flip($t('history.paysOut'), null, f.paid, (v) => { f.paid = v; })]), bar(button($t('history.addFund'), () => {
      const raw = f.symbol.trim().toUpperCase(), symbol = raw.split(':').pop(), currency = f.currency.trim().toUpperCase(), mine = C.get('inv.ownFunds') || []; U.error = !/^[A-Z0-9][A-Z0-9.:_\-]{0,39}$/.test(raw) || !symbol ? $t('price.err.symbol', { x: ltr(f.symbol.trim() || '—') }) : !/^[A-Z]{3}$/.test(currency) ? $t('history.badCurrency') : window.ArnakPortfolio.fundList().some((x) => x.symbol === symbol) ? $t('history.already', { x: ltr(symbol) }) : ''; if (U.error) { K.stay(); return; }
      const on = C.get('inv.funds') || window.ArnakPortfolio.fundList().slice(0, 1).map((x) => x.symbol); C.set('inv.ownFunds', [...mine, { symbol, name: f.name.trim() || symbol, currency, dividends: f.paid ? 'paid' : 'reinvested', ...(raw !== symbol ? { google: raw } : {}) }]); if (on.length < 3) C.set('inv.funds', [...on, symbol]); U.f = null; K.back(); }, 'pri', 'fund-add'))); }, leave() { U.error = null; } };
})();

;
/* ---------- Settings → Profile, and the ways there ----------
   For every owner: the name, the country and the currency. Whoever went through the first setup (ArnakFirst.on()) has one more page, in Menu and layout: what they track, and the next steps.
   Everything is changed right on the page. The setup's own screens never open from here.
   An installation without a region (ARNAK_ME.region) only shows the name: its country and currency are not chosen in the app.
   Not in the tour before the setup. */
(function () {
  'use strict';
  const F = window.ArnakFirst, W = window.ArnakSetup, D = window.ArnakSample, MONEY = window.ARNAK_COUNTRIES, el = window.MN.el, T = window.ArnakText, X = window.ARNAK_SETUP_TEXT[T.lang], t = (k) => X[k], ST = window.ArnakState, R = window.ArnakRecords, UI = window.ArnakSettingsUI, K = UI.kit, ME = window.ARNAK_ME, REGION = !!ME.region;
  const called = () => { const me = window.ARNAK_ME; document.querySelectorAll('[data-me]').forEach((e) => { e.textContent = me[e.dataset.me] || ''; }); const h = document.querySelector('.mn-hd h1'); if (h && h.firstChild) h.firstChild.data = $t('menu.welcomeBack2').replace(me.firstName ? /$^/ : /[,\s]+$/, '') + ' '; document.documentElement.classList.toggle('fs-noname', !me.name); document.querySelectorAll('.mn-av.no-ph').forEach((e) => { e.dataset.l = (me.firstName || '').slice(0, 1); }); };
  window.ArnakProfile = { called }; if (window.__TOUR) return;

  /* once the Sheet holds amounts, the currency stays: they would mean something else in another one */
  const book = (id, f) => { const d = window.dash.data(id); return d.status === 'ok' && d.data.length > 0 && f(d.data, { decimal: T.read.decimal, order: T.read.order }).rows.length > 0; };
  const amounts = () => D.on() || ['goal', 'trip', 'loan'].some((id) => { const x = ST.get('x.' + id, null); return x && Object.keys(x).length && !(Array.isArray(x.parts) && !x.parts.length); }) || F.waiting('transactions', 'income', 'bank', 'investments') || ['transactions', 'income', 'bank', 'investments', 'subscriptions', 'insurance'].some((id) => F.rows(id).length) || book('b_accounts', R.accounts) || book('b_debts', R.debts);
  const kept = async () => { for (let i = 0; i < 60 && !ST.saved(); i++) { await new Promise((r) => setTimeout(r, 150)); if (ST.status() === 'failed') throw new Error('not saved'); } if (!ST.saved()) throw new Error('not saved'); };
  const redraw = () => window.dash.setParams({}), stay = () => { if (K.at() === 'setup' || K.at() === 'track') K.stay(); };
  /* a field that saves when it is left, inside a settings page (.st-num: nothing is drawn again while someone types) */
  function nameRow() {
    const f = el('label', 'st-num st-name'), i = el('input'); i.type = 'text'; i.dir = 'auto'; i.maxLength = 40; i.autocomplete = 'given-name'; i.enterKeyHint = 'done'; i.dataset.k = 'setup-name'; i.setAttribute('aria-label', t('nameP')); i.value = ME.name || ''; i.onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); i.blur(); } };
    i.onchange = () => { const v = i.value.trim(); i.value = v; if (v === (ME.name || '')) return; ST.set('me', { ...(ST.get('me') || {}), name: v }); ME.name = v; ME.firstName = ME.nameEn = v.split(/\s+/)[0]; called(); redraw(); };
    f.append(i); return K.line(t('nameP'), null, f);
  }
  /* the country and the currency are read once, when Arnak opens. So the choice is saved first, and then it opens again */
  let busy = false, failed = '';
  async function move(k, v) {
    if (busy || v === T[k]) return; busy = true; failed = ''; const was = ST.get('me') || null, order = T.read.order; stay();
    try { ST.set('me', { ...(was || {}), country: T.country, currency: T.currency, [k]: v, order: amounts() ? (order === 'MDY' ? 'MDY' : 'DMY') : null }); await kept(); window.ArnakPlatform.restart(); }
    catch (e) { console.warn('[arnak] profile', e); ST.set('me', was); failed = t('failed'); busy = false; stay(); }
  }
  const pick = (k, label, type, codes) => { const N = new Intl.DisplayNames([T.lang], { type }), s = el('select', 'st-sel'); s.dataset.k = 'setup-' + k; s.disabled = busy; s.setAttribute('aria-label', label); s.append(...[...new Set([...codes, T[k]])].map((c) => [c, N.of(c)]).sort((x, y) => x[1].localeCompare(y[1], T.lang)).map(([c, n]) => { const o = el('option', '', n); o.value = c; return o; })); s.value = T[k]; s.onchange = () => move(k, s.value); return K.line(label, null, s); };
  /* what the owner tracks. Nothing chosen means everything, so the last one can't be turned off */
  const tracks = () => {
    const now = F.track().length ? F.track() : W.ORDER; return K.group(null, W.ORDER.map((k) => K.flip(t(k), null, now.includes(k), (v) => { F.retrack(W.ORDER.filter((x) => (x === k ? v : now.includes(x)))); redraw(); stay(); }, now.length === 1 && now[0] === k)), t('trackS'));
  };
  /* one row in Menu and layout, not a second list: its own list only shows and hides pages on this device */
  if (F.on()) {
    K.pages.track = { up: 'nav', name: () => t('tracked'), live: () => JSON.stringify(F.get()), fill(b) { b.append(tracks(), K.group(null, [K.flip(t('steps'), null, !F.get().stepsOff, (v) => { F.set({ stepsOff: !v }); redraw(); })])); } };
    const nav = K.pages.nav, fill = nav.fill; nav.fill = (b, again) => { b.append(K.group(null, [K.link('track')])); fill(b, again); };
  }
  K.pages.setup = { name: () => t('setH'), live: () => JSON.stringify([ME.name, amounts()]), fill(b) {
    const locked = REGION && amounts(), currency = () => { if (!locked) return pick('currency', t('cur'), 'currency', Object.values(MONEY)); const r = K.fact(t('cur'), new Intl.DisplayNames([T.lang], { type: 'currency' }).of(T.currency), t('lockCur')); r.dataset.k = 'setup-currency'; return r; };
    if (failed) { const e = el('p', 'st-info', failed); e.setAttribute('role', 'alert'); b.append(e); }
    b.append(K.group(null, [nameRow(), REGION && pick('country', t('country'), 'region', Object.keys(MONEY)), REGION && currency()], REGION ? t(locked ? 'reopenLand' : 'reopen') : null)); } };
  K.section('setup', '<circle cx="12" cy="8" r="4"/><path d="M4.500 20.500c0-4 3.400-6.500 7.500-6.500s7.500 2.500 7.500 6.500"/>', true);

  /* the way there: the name at the top (on the phone: the name in More, phone.js) */
  const who = document.querySelector('.mn-hd .mn-who');
  if (who) { who.classList.add('fs-who'); who.tabIndex = 0; who.setAttribute('role', 'button'); who.setAttribute('aria-haspopup', 'dialog'); who.setAttribute('aria-label', t('setH')); who.onclick = () => UI.open('setup'); who.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); UI.open('setup'); } }; }
})();

;
/* The parts of docs/ideas (shared.js and look.js) for the screens of Arnak itself. Made by tools/ideas.mjs --write: change them there. */
/* Data for ideas: an own tab of the Sheet, sums. `node tools/ideas.mjs add ID` puts it in app/personal/extra.js once, above the ideas that use it. It never writes to the Sheet. */
window.ArnakKit = (function () {
  const M = window.MN, el = M.el, dash = window.dash, FRESH = 10 * 60e3;
  /* An own tab of the Sheet. My.tab('My invoices', { Client: 'text', Amount: 'amount', Due: 'date' }) → a function that gives
     { status: 'loading' | 'ok' | 'none' | 'error', rows, missing }.  none = there is no such tab, or it is empty. missing = columns the tab doesn't have.
     Columns are found by their heading. Kinds: text, date, amount (in the currency of the Sheet), number (anything else, or money with a currency column).
     A row: { row, Client, Amount, Due, text: { as written }, bad: [headings of cells with something written that can't be read] }. An empty or unreadable cell is null, never 0. */
  function tab(name, cols) {
    const s = { status: 'loading', rows: [], missing: [] }; let at = 0, busy = false;
    const read = { text: (v) => v, date: (v) => window.mnDay(v).slice(0, 10) || null, amount: (v) => window.mnMoney(v), number: (v) => window.mnNum(v) };
    function take(values) {
      const head = (values[0] || []).map((h) => String(h).trim().toLowerCase()), at = Object.fromEntries(Object.keys(cols).map((c) => [c, head.indexOf(c.toLowerCase())]));
      s.missing = values.length ? Object.keys(cols).filter((c) => at[c] < 0) : []; s.status = !values.length ? 'none' : s.missing.length ? 'error' : 'ok';
      s.rows = s.status !== 'ok' ? [] : values.slice(1).map((r, i) => {
        const o = { row: i + 2, text: {}, bad: [] }; let any = false;
        for (const c in cols) { const v = String(r[at[c]] ?? '').trim(), empty = !v || /^[-\u2212\u2013\u2014]+$/.test(v), x = empty ? null : read[cols[c]](v); o[c] = x ?? null; o.text[c] = v; if (!empty) { any = true; if (x == null) o.bad.push(c); } }
        return any ? o : null;
      }).filter(Boolean);
    }
    async function load() {
      busy = true;
      try { take(await window.ArnakData.read("'" + name.replace(/'/g, "''") + "'!A:Z")); at = Date.now(); }
      catch (e) {
        if (e.message === 'no_platform' && window.ArnakData.errors.transactions !== 'no_platform') return;          // the Sheet isn't connected yet: tried again when the first tab arrives
        at = Date.now(); if (e.code === 'no_tab') { s.status = 'none'; s.rows = []; } else if (e.lost || s.status !== 'ok') { s.status = 'error'; s.rows = []; }
      } finally { busy = false; }
      dash.setParams({});          // draw again
    }
    dash.onData(() => { if (!busy && Date.now() - at > FRESH) load(); });
    return () => s;
  }
  const cents = (v) => Math.round(v * 100) / 100, sum = (rows) => cents(rows.reduce((s, r) => s + r.amount, 0)), same = (a, b) => String(a).trim().toLowerCase() === String(b).trim().toLowerCase();
  /* payments of imported accounts that no total holds, because their day has no exchange rate: { date, what, category, card }. A total without them is partial, see My.partial */
  const lost = (test) => (window.mnLost ? window.mnLost('spending', test) : []);
  const ready = (...d) => d.every((x) => x.status === 'ok');
  /* words of a page: My.words({ en: {…}, he: {…} }) gives those of the app's language, else English */
  const words = (w) => w[(document.documentElement.lang || 'en').slice(0, 2)] || w.en;
  const say = (x) => (x && typeof x === 'object' ? words(x) : x);
  return { tab, cents, sum, same, lost, ready, words, say };
})();

/* The look of ideas: Arnak's own parts, ready to use. `node tools/ideas.mjs add ID` puts it in app/personal/extra.js once, under shared.js. How to use it, with pictures: docs/agent/ideas-design.md
   Everything is drawn with the classes of the stock screens, so an own page follows Arnak's look, its themes and its upgrades. Computer and phone are two layouts of the same content. */
Object.assign(window.ArnakKit, (function () {
  const M = window.MN, el = M.el, phone = () => matchMedia('(max-width:640px)').matches, SVG = 'http://www.w3.org/2000/svg', digit = /\p{Nd}/u, letter = /\p{L}/u;
  const COLORS = ['#EE5F1E', '#4FA3FF', '#3DD68C', '#AE3EF6', '#E0A92E', '#4FA9B5'], TONE = { good: 'up', bad: 'dn', warn: 'my-warn', soft: 'my-soft' };
  /* pictures for what has no category of its own. Names of categories work too: 'Bills', 'Food & Drinks', 'Transport'… */
  const ICONS = {
    home: [['M4 11l8-7 8 7v9H4z', 'M10 20v-6h4v6'], '#7C6CF0'], energy: [['M13 3L5.5 13.5H12L11 21l7.5-10.5H12z'], '#E0A92E'], water: [['M12 3.5c3.5 4 6 7 6 10.5a6 6 0 0 1-12 0c0-3.5 2.5-6.5 6-10.5z'], '#3E8FE6'], net: [['M4 9.5a12 12 0 0 1 16 0', 'M7 13a7.5 7.5 0 0 1 10 0', 'M12 17.5h.01'], '#4FA9B5'],
    work: [['M4 8h16v11.5H4z', 'M9 8V5h6v3', 'M4 13h16'], '#3E8FE6'], loan: [['M4 10l8-5 8 5', 'M6 10v7M10 10v7M14 10v7M18 10v7', 'M4 20h16'], '#6B7280'], up: [['M4 17l6-6 4 4 6.5-7.5', 'M15 7h5.5v5.5'], '#2FB877'], gift: [['M4 10h16v10H4z', 'M12 10v10', 'M12 10C8 10 7 4.5 10 4.5c2 0 2 5.5 2 5.5s0-5.5 2-5.5c3 0 2 5.5-2 5.5'], '#E5577F'],
    calendar: [['M4 6h16v14H4z', 'M4 10.5h16M8.5 3.5V7M15.5 3.5V7'], '#4FA9B5'], coin: [['M12 3.5a8.5 8.5 0 1 0 0 17a8.5 8.5 0 0 0 0-17z', 'M12 8v8'], '#2FB877'], check: [['M5 12.5l4.5 4.5L19 7.5'], '#2FB877'], warn: [['M12 4L2.5 20h19z', 'M12 10v4.5M12 17.2h.01'], '#D98324'], person: [['M12 4a4 4 0 1 0 0 8a4 4 0 0 0 0-8z', 'M4.5 20.5c1-4.5 14-4.5 15 0'], '#9B5DE5'], pet: [['M12 12c-3 0-5 3-5 5.5s2.5 2.5 5 2.5 5 0 5-2.5S15 12 12 12z', 'M6 9.5h.01M10 6h.01M14 6h.01M18 9.5h.01'], '#E8892F'], doc: [['M6 3h8l4 4v14H6z', 'M9.5 12h5M9.5 16h5'], '#6B7280'],
  };
  const style = document.createElement('style'); document.head.append(style);
  style.textContent = `.my-open{direction:inherit}.my-soft{color:var(--mut)}.my-warn{color:#F6A04D!important}.mn-chip.my-warn{background:#3A2712}.my-ell{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.my-tiles{display:grid;gap:16px;grid-column:span 6}.my-tiles .h{min-height:16px;display:flex;align-items:center;gap:8px;flex-wrap:wrap}.my-fig{display:flex;align-items:baseline;gap:10px;flex-wrap:wrap;margin:2px 0 6px}.my-fig b{font-size:24px;font-weight:500}.my-fig span{font-size:12.5px;color:var(--mut)}
.my-trk{height:4px;border-radius:2px;background:#26272C;overflow:hidden;margin-top:9px}.my-trk i{display:block;height:100%;border-radius:2px}.my-trk{position:relative}.my-big{height:8px;border-radius:4px;margin:10px 0 12px}.my-trk s{position:absolute;top:0;bottom:0;width:3px;margin-inline-start:-1px;background:var(--fg);box-shadow:0 0 0 2px var(--card)}.my-tiles .my-trk{margin-top:12px}
.my-row b{font-weight:600}.my-row .up,.my-row b.up{color:var(--ok)!important}.my-row .dn{color:var(--bad)!important}.my-row :is(.nm,.sb){unicode-bidi:normal}.my-row .sb{white-space:normal}.my-row.br :is(.vl,.mn-ba){min-width:66px}.my-col{display:flex;flex-direction:column;gap:16px;min-width:0}.my-col>.mn-card:last-child{flex:1}.my-mix{display:flex;gap:3px;height:10px;margin:14px 0 6px}.my-mix i{border-radius:4px;min-width:4px}
.my-leg{display:flex;flex-wrap:wrap;gap:4px 16px;font-size:12.5px;color:var(--mut);margin:4px 0}.my-leg i{display:inline-block;width:8px;height:8px;border-radius:50%;margin-inline-end:7px}
.my-plot{position:relative;height:210px;margin-top:14px;direction:ltr}.my-plot .mn-cols{gap:clamp(3px,1vw,10px)}.my-plot .mn-col{min-width:0}.my-plot .mn-ml{overflow:visible}.my-none{height:3px;border-radius:2px;background:#3A3B40}.my-usual{position:absolute;left:0;right:40px;border-top:1.5px dashed #8C8F94;pointer-events:none}
.my-st{display:flex;flex-direction:column;justify-content:flex-end;gap:2px;height:100%}.my-st i{display:block;border-radius:2px;min-height:1px;opacity:.86}.my-st i:first-child{border-radius:5px 5px 2px 2px}.my-dim .my-st i{opacity:.5}.mn-col.hov .my-st i,.mn-col.on .my-st i{opacity:1!important}.my-plot .mn-col.hov .mn-b{outline:0;opacity:.8!important}
.my-area{position:relative;height:190px;margin:12px 0 26px;direction:ltr}.my-area svg{display:block;position:absolute;inset:0 44px 0 0;width:calc(100% - 44px);height:100%;overflow:visible}.my-area .x{position:absolute;bottom:-24px;font-size:11.5px;color:var(--mut2);white-space:nowrap}
.my-form{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:12px;margin:10px 0 6px}.my-form label{display:flex;flex-direction:column;gap:6px;font-size:12.5px;color:var(--mut);min-width:0}.my-form :is(input,select){box-sizing:border-box;width:100%;height:42px;border:1px solid #33353B;border-radius:10px;background-color:#141518;color:var(--fg);font:inherit;font-size:15px;padding:0 12px;color-scheme:dark;max-width:none;text-align:var(--start)}.my-form+div>.my-fig{margin-top:14px}.my-form :focus-visible{outline:2px solid var(--acc);outline-offset:1px}.my-form .st-seg{flex-wrap:wrap}.my-form .st-seg button{flex:1 1 auto;min-height:34px;padding:0 8px}
.my-act{min-height:44px;flex:none}.my-link{display:block;margin-inline-start:auto;min-height:44px;margin-bottom:-10px;padding:0;border:0;background:none;color:var(--acc2);font:inherit;font-size:14px;font-weight:600;cursor:pointer}.my-more{display:block;width:100%;border:0;border-top:1px solid var(--line);background:none;color:var(--acc2);font:inherit;font-size:13.5px;font-weight:600;min-height:46px;cursor:pointer}.my-tb{min-width:0!important}.my-tb td{white-space:nowrap}.my-tb :is(th,td).num{text-align:end}.my-tb td small{display:block;color:var(--mut2);font-size:11.5px}.my-pad{padding:14px 0}
.mn-privacy .my-amt{filter:blur(8px)}
@media (max-width:860px){.my-tiles{grid-template-columns:repeat(2,minmax(0,1fr))!important}.my-tiles>:first-child:nth-last-child(odd){grid-column:span 2}}
@media (min-width:641px) and (max-width:1180px){.my-page .mn-g>:is(.c2,.c4){grid-column:span 6}.my-col{flex-direction:row}.my-col>.mn-card{flex:1}}@media (min-width:861px) and (max-width:1180px){.my-plot:not(.st) .mn-col:nth-child(odd):nth-last-child(n+2) .mn-ml{visibility:hidden}}
@media (max-width:640px){.my-fig b{font-size:26px;font-weight:700;letter-spacing:-.02em}.my-fig span,.my-leg{font-size:13px}.my-more{font-size:15px}.my-form :is(input,select){height:46px;font-size:16px;background-color:#26272C;border-color:transparent}.my-form .st-seg button{min-height:40px}.my-plot .m3-bars{height:120px;margin:0}.my-plot{height:auto;margin-top:12px}.my-plot .m3-bars .mn-col{height:100%}.my-plot.st{height:200px}}`;
  /* text: a word, an amount, or a list of them (joined by ·). An amount stays left to right and is hidden by the eye */
  function put(node, x) {
    const list = (Array.isArray(x) ? x : [x]).filter((t) => t != null && t !== '' && t !== false);
    list.forEach((t, i) => { if (i) node.append(' · '); if (t instanceof Node) { node.append(t); return; } const s = String(t), b = el('bdi', (letter.test(s) ? '' : 'n ') + (digit.test(s) ? 'my-amt' : ''), s); node.append(b); }); return node;
  }
  const open = (t) => el('span', 'my-open', t), tone = (n, t) => { if (TONE[t]) n.classList.add(TONE[t]); return n; }, color = (c, i = 0) => (c ? (c[0] === '#' || c.startsWith('var') ? c : M.catColor(c)) : COLORS[i % COLORS.length]);
  const share = (v) => Math.max(0, Math.min(1, v || 0)) * 100 + '%', chip = (c) => put(el('span', 'mn-chip ' + ({ good: 'good', bad: 'bad', warn: 'my-warn' }[c.tone] || 'flat')), c.text);
  function track(v, c) { const t = el('div', 'my-trk'), i = el('i'); i.style.width = share(v); i.style.background = color(c); t.append(i); if (v > 1) { const s = el('s'); s.style.insetInlineStart = share(1 / v); t.append(s); } return t; }          // over the limit: full, with a mark where the limit is
  function icon(name, text) {
    const own = ICONS[name]; if (!own) return M.brand(text || '', name); const b = el('span', 'mn-lg cat'), s = document.createElementNS(SVG, 'svg'); b.style.background = own[1]; s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('class', 'mn-cati'); s.setAttribute('aria-hidden', 'true');
    for (const d of own[0]) { const p = document.createElementNS(SVG, 'path'); p.setAttribute('d', d); s.append(p); } b.append(s); return b;
  }

  /* ---------- the page ---------- */
  function page(box) {
    const ph = phone(), grid = ph ? box : box.appendChild(el('div', 'mn-g'));
    /* the figures at the top: [{ label, value, note, chip: { text, tone }, tone, share, color, mix: [{ value, color }] }]. The first is the most important: on the phone it is the large number */
    function figures(list) {
      if (ph) {
        const [a, ...rest] = list, h = el('div', 'm3-hero'), l = el('div', 'm3-lbl', a.label), d = el('div', 'm3-delta'), t = el('span', 't'); if (window.ArnakSettingsUI) l.append(window.ArnakSettingsUI.eye('m3-eye'));
        h.append(l, tone(put(el('div', 'm3-big'), a.value), a.tone)); if (a.chip) d.append(chip(a.chip)); put(t, a.note); d.append(t); h.append(d); if (a.mix) h.append(mix(a.mix, 'm3-mix')); box.append(h);
        if (rest.length) { const g = el('div', 'm3-grp'); g.style.marginTop = '18px'; rows(g, rest.map((f) => ({ name: f.label, value: f.value, note: f.note, chip: f.chip, bar: f.share, color: f.color, tone: f.tone, small: true }))); box.append(g); } return;
      }
      const g = el('div', 'my-tiles'); g.style.gridTemplateColumns = `repeat(${list.length},minmax(0,1fr))`; grid.append(g);
      for (const f of list) { const c = el('section', 'mn-card mn-kpi'), h = el('div', 'h'); if (f.chip) h.append(chip(f.chip)); h.append(put(el('span'), f.note)); c.append(el('div', 'k', f.label), tone(put(el('div', 'v'), f.value), f.tone), h); if (f.share != null) c.append(track(f.share, f.color)); if (f.mix) c.append(mix(f.mix, 'my-mix')); g.append(c); }
    }
    /* a card to put parts in. span: 2, 3, 4 or 6 of the 6 columns of the computer. The phone puts cards one under the other */
    function card(title, span = 3) {
      if (ph) { const s = el('section', 'm3-sec'), h = el('div', 'm3-sh'), g = el('div', 'm3-grp'); h.append(el('h2', '', title)); s.append(h, g); box.append(s); return g; }
      const c = el('section', 'mn-card c' + span), t = el('div', 'mn-ct', title); t.style.color = 'var(--fg)'; c.append(t); grid.append(c); return c;
    }
    /* cards one above the other in one place of the computer's grid: const c = P.column(2); c.card('…') */
    function column(span = 2) { if (ph) return { card }; const w = el('div', 'my-col c' + span); grid.append(w); return { card(title) { const c = card(title); c.className = 'mn-card'; w.append(c); return c; } }; }
    return { figures, card, column };
  }
  const mix = (list, cls) => { const b = el('div', cls); list.forEach((x, i) => { const s = el('i'); s.style.flex = Math.max(0, x.value || 0) + ' 1 0'; s.style.background = color(x.color, i); b.append(s); }); return b; };

  /* ---------- parts of a card ---------- */
  /* the figure at the top of a card, above its chart */
  const figure = (box, f) => { const d = el('div', 'my-fig'); if (box.classList.contains('m3-grp')) d.style.paddingTop = '14px'; d.append(tone(put(el('b'), f.value), f.tone)); if (f.chip) d.append(chip(f.chip)); d.append(put(el('span'), f.note)); box.append(d); return d; };
  /* a list: [{ name, sub, value, note, icon, color, bar, tone, noteTone, chip, off, tap, action: { text, run } }]. icon: a category, or a name of ICONS. bar: 0 to 1. show: how many before "See all" */
  function rows(box, list, show = Infinity) {
    const ph = phone(), one = (o) => {
      const r = el('div', ph ? 'm3-row' + (o.small ? ' sm' : '') : 'mn-bill'), tx = el('div', ph ? 'tx' : 'mn-bt'), vl = el('div', ph ? 'vl' : 'mn-ba'), put2 = (cls, x) => put(el(ph ? 'div' : 'small', cls), x), nm = ph ? put2('nm', o.name) : put(el('div', 'my-name'), o.name);
      if (o.icon) r.append(icon(o.icon, o.iconText)); else if (o.color && o.bar == null) { const d = el('i'); d.style.cssText = 'flex:none;width:9px;height:9px;border-radius:3px;background:' + color(o.color); r.append(d); }
      tx.append(nm); if (o.sub) tx.append(put2('sb', o.sub)); if (o.bar != null) tx.append(track(o.bar, o.color || o.icon));
      vl.append(tone(put(el('b'), o.value), o.tone)); if (o.chip) { const s = el('small'); s.append(chip(o.chip)); vl.append(s); } if (o.note) vl.append(tone(put(el('small'), o.note), o.noteTone)); r.append(tx, vl);
      if (o.action) { const b = el('button', 'mn-btn my-act', o.action.text); b.type = 'button'; b.onclick = o.action.run; if (ph) { b.className = 'my-link'; vl.append(b); } else r.append(b); }
      if (o.tap) { r.style.cursor = 'pointer'; r.tabIndex = 0; r.setAttribute('role', 'button'); r.onclick = o.tap; r.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); o.tap(); } }; if (ph) r.append(el('span', 'chev')); }
      if (o.off) r.style.opacity = .5; r.classList.add('my-row'); if (o.bar != null) r.classList.add('br'); return r;
    };
    const more = list.length > show + 1; for (const o of more ? list.slice(0, show) : list) box.append(one(o));
    if (more) seeAll(box, (b) => { for (const o of list.slice(show)) b.before(one(o)); });
  }
  const shown = new Set();          // a list that was opened stays open when the page is drawn again
  function seeAll(box, fill) { const key = (box.closest('.my-page,.my-card') || {}).id + '|' + ((box.querySelector('.mn-ct') || (box.previousElementSibling || {})).textContent || ''), b = el('button', 'my-more', window.$t('phone.seeAll')); b.type = 'button'; box.append(b); b.onclick = () => { shown.add(key); fill(b); b.remove(); }; if (shown.has(key)) b.onclick(); }
  /* a thick bar: how much of a goal or a budget */
  const progress = (box, v, c) => { const t = track(v, c || '#EE5F1E'); t.classList.add('my-big'); box.append(t); };
  const legend = (box, list) => { const l = el('div', 'my-leg'); list.forEach((x, i) => { const s = el('span'), d = el('i'); d.style.background = color(x.color, i); s.append(d, x.name); l.append(s); }); if (phone()) l.style.paddingTop = '12px'; box.append(l); };

  /* ---------- charts ---------- */
  const short = (v) => (Math.abs(v) >= 1000 ? (v / 1000).toFixed(v % 1000 === 0 ? 0 : 1) + 'K' : String(v)), scale = (max, n = 3) => { const m = max > 0 ? max : 1, raw = m / n, p = 10 ** Math.floor(Math.log10(raw)), step = p * [1, 2, 2.5, 5, 10].find((k) => k * p >= raw * .999), count = Math.ceil(m / step - 1e-9); return { top: step * count, ticks: Array.from({ length: count + 1 }, (_, i) => +(i * step).toPrecision(12)) }; };
  function lines(box, s, off, h) { for (const t of s.ticks) { const g = el('div', 'mn-gl'); g.style.bottom = off + (t / s.top) * h + 'px'; g.append(put(el('span', 'n'), short(t))); box.append(g); } }
  /* the small box over a bar, by mouse or finger */
  function tips(plot, cols, items, fill) {
    const tip = el('div', 'mn-tip my-tip'); tip.hidden = true; plot.append(tip);
    const show = (i) => { cols.forEach((c, n) => c.classList.toggle('hov', n === i)); tip.replaceChildren(open(items[i].title || items[i].label), ...fill(items[i])); tip.hidden = false; const w = plot.clientWidth, a = cols[i].getBoundingClientRect(), p = plot.getBoundingClientRect(), half = tip.offsetWidth / 2; tip.style.left = Math.max(half, Math.min(w - half, a.left - p.left + a.width / 2)) + 'px'; tip.style.transform = 'translateX(-50%)'; const first = cols[i].querySelector('.mn-b,.my-st i,.my-none') || cols[i]; tip.style.top = Math.max(-tip.offsetHeight + 8, first.getBoundingClientRect().top - p.top - tip.offsetHeight - 6) + 'px'; };
    cols.forEach((c, i) => { c.addEventListener('pointerenter', () => show(i)); c.addEventListener('click', () => show(i)); }); plot.addEventListener('pointerleave', () => { tip.hidden = true; cols.forEach((c) => c.classList.remove('hov')); });
  }
  const bold = (v) => put(el('b'), v), H = 210 - 26;
  /* one bar a month: items [{ label: 'Jan', title: 'January 2026', value }], value null = no records. o: { now: index of the bar that stands out (the last), usual: a dashed line, color, format, say: what the chart shows, for a screen reader } */
  function bars(box, items, o = {}) {
    const ph = phone(), plot = el('div', 'my-plot'), now = o.now ?? items.length - 1, s = scale(Math.max(o.usual || 0, ...items.map((i) => i.value || 0))), fmt = o.format || ((v) => M.ils(v)); plot.setAttribute('role', 'img'); plot.setAttribute('aria-label', o.say || ''); const cols = [];
    const row = el('div', ph ? 'm3-bars' : 'mn-cols'), names = el('div', 'm3-barl'), tall = ph ? 120 : H; if (!ph) lines(plot, s, 26, H);
    items.forEach((x, i) => { const c = el('div', 'mn-col' + (i === now ? ' on' : '')), b = el('div', x.value == null ? 'my-none' : 'mn-b'); if (x.value != null) b.style.cssText = `background:${color(o.color)};opacity:${i === now ? 1 : .42};height:` + (Math.max(0, x.value) / s.top) * 100 + '%'; c.append(b); if (ph) names.append(open(i % (o.every || 1) ? '' : /\p{L}/u.test(x.label) ? x.label.slice(0, 1) : x.label)); else if (i % (o.every || 1) === 0) c.append(el('span', 'mn-ml my-open', x.label)); row.append(c); cols.push(c); });
    plot.append(row); if (ph) { const w = el('div'); w.append(plot, names); w.className = 'my-pad'; plot.style.marginTop = 0; box.append(w); } else box.append(plot);
    if (o.usual != null) { const u = el('div', 'my-usual'); u.style.bottom = (ph ? 0 : 26) + (o.usual / s.top) * tall + 'px'; if (ph) u.style.right = 0; plot.append(u); } tips(plot, cols, items, (x) => [bold(x.value == null ? '—' : fmt(x.value))]);
  }
  /* parts of a whole, period by period: series [{ name, color }], items [{ label, title, values: [one of each series] }]. every: a label under every nth */
  function stack(box, series, items, o = {}) {
    const plot = el('div', 'my-plot st' + (o.now == null ? '' : ' my-dim')), sum = (x) => x.values.reduce((a, v) => a + (v || 0), 0), s = scale(Math.max(0, ...items.map(sum))), fmt = o.format || ((v) => M.ils(v)), h = phone() ? 200 - 26 : H, every = o.every || Math.ceil(items.length / (phone() ? 6 : 12)); legend(box, series); plot.setAttribute('role', 'img'); plot.setAttribute('aria-label', o.say || series.map((x) => x.name).join(', '));
    lines(plot, s, 26, h); const row = el('div', 'mn-cols'), cols = items.map((x, i) => { const c = el('div', 'mn-col' + (i === o.now ? ' on' : '')), k = el('div', 'my-st'); x.values.map((v, n) => [v, n]).reverse().forEach(([v, n]) => { if (!(v > 0)) return; const p = el('i'); p.style.height = (v / s.top) * 100 + '%'; p.style.background = color(series[n].color, n); k.append(p); }); if (!k.firstChild) k.append(el('div', 'my-none')); c.append(k); if (i % every === 0) c.append(el('span', 'mn-ml my-open', phone() && every === 1 && items.length > 7 ? x.label.slice(0, 1) : x.label)); row.append(c); return c; });
    plot.append(row); box.append(plot); tips(plot, cols, items, (x) => series.map((q, n) => { const d = el('div'), i = el('i'); i.style.cssText = 'display:inline-block;width:7px;height:7px;border-radius:50%;margin-inline-end:6px;background:' + color(q.color, n); d.append(i, q.name + ' ', put(el('bdi'), x.values[n] == null ? '—' : fmt(x.values[n]))); return d; }));
    if (phone()) { const w = el('div', 'my-pad'); w.style.paddingTop = '4px'; plot.before(w); w.append(plot); }
  }
  /* a line through time, and a dashed one to compare with: { points: [{ label, value, other }], color }. A gap (null) ends the line there */
  function area(box, points, o = {}) {
    const w = el('div', 'my-area'), s = scale(Math.max(0, ...points.map((p) => Math.max(p.value || 0, p.other || 0))), 5), svg = document.createElementNS(SVG, 'svg'), c = color(o.color || '#3DD68C'), id = 'my-g' + Math.random().toString(36).slice(2, 8), n = points.length - 1 || 1, X = (i) => (i / n) * 100, Y = (v) => 100 - (v / s.top) * 100;
    svg.setAttribute('viewBox', '0 0 100 100'); svg.setAttribute('preserveAspectRatio', 'none'); svg.setAttribute('role', 'img'); svg.setAttribute('aria-label', o.say || ''); const add = (tag, a, to = svg) => { const e = document.createElementNS(SVG, tag); for (const k in a) e.setAttribute(k, a[k]); to.append(e); return e; };
    const runs = (k) => points.reduce((l, p, i) => { if (p[k] == null) l.push([]); else l[l.length - 1].push([X(i), Y(p[k])]); return l; }, [[]]).filter((r) => r.length > 1), path = (r) => 'M' + r.map((p) => p.map((v) => v.toFixed(2)).join(' ')).join('L');
    const g = add('linearGradient', { id, x1: 0, y1: 0, x2: 0, y2: 1 }, add('defs', {})); add('stop', { offset: 0, 'stop-color': c, 'stop-opacity': .34 }, g); add('stop', { offset: 1, 'stop-color': c, 'stop-opacity': 0 }, g);
    lines(w, s, 0, 190); for (const r of runs('value')) { add('path', { d: path(r) + `L${r[r.length - 1][0]} 100L${r[0][0]} 100Z`, fill: `url(#${id})` }); add('path', { d: path(r), fill: 'none', stroke: c, 'stroke-width': 2, 'vector-effect': 'non-scaling-stroke' }); } for (const r of runs('other')) add('path', { d: path(r), fill: 'none', stroke: '#C9CBCF', 'stroke-width': 1.5, 'stroke-dasharray': '4 4', 'vector-effect': 'non-scaling-stroke' });
    w.append(svg); const every = o.every || Math.ceil(points.length / (phone() ? 4 : 6)); points.forEach((p, i) => { if (i % every || i > n * .94) return; const t = el('span', 'x my-open', p.label); t.style.left = `calc((100% - 44px) * ${i / n})`; w.append(t); }); box.append(w);
  }

  /* ---------- a table on the computer, a list on the phone ---------- */
  /* cols: [{ name, num: true for figures }]. items: [{ cells: ['Jan 5', '$10', { text, sub, tone }], row: { name, sub, value… } }], row as in rows(). show: how many before "See all" */
  function table(box, cols, items, show = 8) {
    if (phone()) return rows(box, items.map((x) => x.row), show); const wrap = el('div', 'mn-tbox'), t = el('table', 'mn-t my-tb'), hr = el('tr'), body = el('tbody'), hd = el('thead');
    for (const c of cols) hr.append(el('th', c.num ? 'num' : '', c.name)); hd.append(hr); t.append(hd, body); wrap.append(t); box.append(wrap);
    const one = (x) => { const r = el('tr'); x.cells.forEach((v, i) => { const o = v && typeof v === 'object' && !Array.isArray(v) && !(v instanceof Node) ? v : { text: v }, d = tone(put(el('td', cols[i].num ? 'num' : ''), o.text), o.tone); if (o.sub) d.append(put(el('small'), o.sub)); r.append(d); }); return r; }, more = items.length > show + 1;
    body.append(...(more ? items.slice(0, show) : items).map(one)); if (more) seeAll(box, () => body.append(...items.slice(show).map(one)));
  }

  /* ---------- a small form that never writes to the Sheet ---------- */
  /* fields: [{ id, label, type: 'amount' | 'number' | 'month' | 'date' | 'choice', value, options: [{ value, name }] }]. result(values, box) is called at once and after each change.
     What was typed, and the cursor, stay when the page draws itself again. amount and number arrive as a number or null */
  const typed = {}; let at = null;
  /* a number the way the Sheet writes it: 4,125 where the comma is the decimal. most: a number above it, with one comma or point, was typed the other way round (a rate of 4.125) */
  const own = (n) => (window.ArnakText.read.decimal === ',' ? String(n).replace('.', ',') : String(n)), small = (s, most) => { const n = window.mnNum(s); return most && n > most && /^\D*\d{1,2}[.,]\d+\D*$/.test(s) ? Number(s.replace(/[^\d.,]/g, '').replace(',', '.')) : n; };
  function form(box, key, fields, result) {
    const f = el('div', 'my-form'), out = el('div'), v = (typed[key] = typed[key] || Object.fromEntries(fields.map((x) => [x.id, typeof x.value === 'number' ? own(x.value) : x.value]))), ctl = {}; out.setAttribute('aria-live', 'polite');
    const go = () => { out.replaceChildren(); result(Object.fromEntries(fields.map((x) => [x.id, x.type === 'amount' ? window.mnMoney(String(v[x.id])) : x.type === 'number' ? small(String(v[x.id]), x.most) : v[x.id]])), out); };
    for (const x of fields) {
      if (x.type === 'choice' && !x.options.some((q) => q.value === v[x.id])) v[x.id] = x.options[0] && x.options[0].value; let c; const seg = x.type === 'choice' && x.options.length < 4, l = el(seg ? 'div' : 'label', seg ? 'my-seg' : '');
      if (seg) { l.style.cssText = 'display:flex;flex-direction:column;gap:6px;font-size:12.5px;color:var(--mut)'; c = el('div', 'st-seg'); c.setAttribute('role', 'group'); c.setAttribute('aria-label', x.label); for (const q of x.options) { const b = el('button', q.value === v[x.id] ? 'on' : '', q.name); b.type = 'button'; b.setAttribute('aria-pressed', q.value === v[x.id]); b.onclick = () => { v[x.id] = q.value; [...c.children].forEach((e) => { e.classList.toggle('on', e === b); e.setAttribute('aria-pressed', e === b); }); go(); }; c.append(b); } }
      else if (x.type === 'choice') { c = el('select', 'st-sel'); for (const q of x.options) { const p = el('option', '', q.name); p.value = q.value; c.append(p); } c.value = v[x.id]; c.onchange = () => { v[x.id] = c.value; go(); }; }
      else { c = el('input', x.type === 'amount' ? 'n my-amt' : ''); c.type = x.type === 'month' || x.type === 'date' ? x.type : 'text'; if (x.type === 'amount' || x.type === 'number') c.inputMode = 'decimal'; c.value = v[x.id] ?? ''; c.oninput = () => { v[x.id] = c.value.trim(); go(); }; c.onfocus = () => { at = key + x.id; }; c.onblur = () => setTimeout(() => { if (c.isConnected && document.activeElement !== c) at = null; }); }
      ctl[x.id] = c; l.append(el('span', '', x.label), c); f.append(l);
    }
    if (phone()) f.style.paddingTop = '6px'; box.append(f, out); go();
    setTimeout(() => { for (const x of fields) if (at === key + x.id && ctl[x.id].offsetWidth && document.activeElement === document.body) { ctl[x.id].focus(); if (ctl[x.id].type === 'text') ctl[x.id].setSelectionRange(99, 99); } });
  }
  const empty = (box, text) => { box.append(el('div', phone() ? 'm3-empty' : 'mn-empty', text)); };
  /* rows of a stock tab that Arnak could not read: the totals of the card are partial */
  const unread = (box, ...tabs) => { const l = tabs.map((t) => [t, ((window.mnUnread || {})[t] || []).length]).filter((x) => x[1]); rows(box, l.map(([t, n]) => ({ name: window.ArnakKit.words({ en: {}, he: { Transactions: 'עסקאות', Income: 'הכנסות', Bank: 'תנועות בנק' } })[t] || t, icon: 'warn', value: window.$t('data.rowsNotRead', { n }), tone: 'warn' }))); return l.length; };
  /* n payments left out for lack of an exchange rate (My.lost): the chip of each total they belong to, and with a card also a line that says so */
  const partial = (n, box) => { if (!n) return null; if (box) rows(box, [{ name: window.$t(window.mnBillsOpen().length || window.mnLost('spending', (x) => x.why === 'unread').length ? 'common.partialCount' : 'common.partialNoRate', { n }), icon: 'warn' }]); return { text: window.$t('common.partial'), tone: 'warn' }; };
  return { page, open, figure, progress, rows, legend, bars, stack, area, table, form, empty, unread, partial, icon, chip, COLORS, ICONS };
})());

;
/* Ideas for the owner's own AI. Made by tools/ideas.mjs --write from docs/ideas/library.json: change them there. */
window.ARNAK_EXPLORE = {
 "frame": {
  "en": "Work only in my own copy. Ask me what you need, show me a picture before you build, and don't change any existing total. If something is missing, show it as missing, not as zero.",
  "he": "עבוד רק על העותק האישי שלי. אם חסר לך מידע, שאל אותי. לפני ביצוע השינויים, הצג לי תצוגה מקדימה. אל תשנה סכומים קיימים. אם נתון חסר, ציין שהוא חסר ואל תציג אפס."
 },
 "for_ai": "Read first: https://github.com/arnak-app/arnak/blob/main/docs/agent/ideas.md",
 "ideas": {
  "pets": {
   "icon": "pet",
   "name": {
    "en": "Pets",
    "he": "חיות מחמד"
   },
   "shows": {
    "en": "Food, vet, insurance, cost of a year",
    "he": "מזון, וטרינר, ביטוח והעלות השנתית"
   },
   "prompt": {
    "en": "Add a page for my pet's costs, from my existing purchases. Ask me which shops and clinics belong to it. Show food, vet and insurance this month beside a usual month, and the last 12 months.",
    "he": "הוסף עמוד להוצאות על חיית המחמד שלי על בסיס העסקאות הקיימות. שאל אותי אילו חנויות ומרפאות לכלול. הצג את ההוצאות החודש על מזון, וטרינר וביטוח בהשוואה לחודש טיפוסי, ואת 12 החודשים האחרונים."
   }
  },
  "giving": {
   "icon": "gift",
   "name": {
    "en": "Giving",
    "he": "תרומות"
   },
   "shows": {
    "en": "What you gave, by cause and by year",
    "he": "סך התרומות לפי עמותה ולפי שנה"
   },
   "prompt": {
    "en": "Add a page for my donations, from my existing purchases and bank lines. Ask me which names are causes I give to. Show the total for each year, each cause, and the last 12 months. Don't give tax advice.",
    "he": "הוסף עמוד לתרומות שלי על בסיס העסקאות ותנועות הבנק הקיימות. שאל אותי אילו מהתשלומים הם תרומות. הצג את סך התרומות לכל שנה, לכל עמותה ול-12 החודשים האחרונים. אל תיתן ייעוץ מס."
   }
  },
  "real-estate": {
   "icon": "home",
   "name": {
    "en": "Real estate",
    "he": "נדל\"ן"
   },
   "shows": {
    "en": "Value with its date, rent, costs, what is yours after the mortgage",
    "he": "שווי הנכס, הכנסות משכירות, הוצאות וההון העצמי שלך בנכס"
   },
   "prompt": {
    "en": "Add a page for a property I own. Create a tab in my Sheet for its value with a date, rent and costs. Show what is mine after the mortgage, using the loan in my Debts tab. Don't count the property or the loan twice in my net worth.",
    "he": "הוסף עמוד לנכס שבבעלותי. צור לשונית חדשה ב-Google Sheets שלי לשווי הנכס ותאריך ההערכה, לשכירות ולהוצאות. הצג את ההון העצמי שלי בנכס: השווי פחות יתרת המשכנתה שכבר רשומה בארנק. ודא שהנכס והמשכנתה לא נספרים פעמיים בשווי הנקי."
   }
  },
  "work": {
   "icon": "work",
   "name": {
    "en": "Job and salary",
    "he": "עבודה ושכר"
   },
   "shows": {
    "en": "Gross to net, raises, bonus, days off",
    "he": "ברוטו מול נטו, העלאות שכר, בונוסים ויתרת ימי חופשה"
   },
   "prompt": {
    "en": "Add a \"Work\" page. Create a tab where each payslip is one row: gross, tax, other deductions, net, employer contributions and days off left. Show the year so far and my last raise. Match the net amount with the salary that reached my bank, and don't count it as income twice.",
    "he": "הוסף עמוד \"עבודה ושכר\". צור לשונית חדשה עם שורה לכל תלוש: ברוטו, מס הכנסה, ניכויים נוספים, נטו, הפרשות מעסיק ויתרת ימי חופשה. הצג את הנתונים המצטברים מתחילת השנה ואת העלאת השכר האחרונה. התאם את הנטו שבתלוש למשכורת שנכנסה לבנק, וודא שהיא לא נספרת פעמיים כהכנסה."
   }
  },
  "benefits": {
   "icon": "up",
   "name": {
    "en": "Employee benefits",
    "he": "תגמול הוני והטבות עובדים"
   },
   "shows": {
    "en": "Shares and vesting, employer match, health budget",
    "he": "מניות ומועדי הבשלה, הפקדות מעסיק ותקציב בריאות"
   },
   "prompt": {
    "en": "Add a page for my employee shares. Create a tab for each vesting: grant, date, number of shares, symbol and whether they are mine yet. Show what vests next and what has vested. Keep shares that haven't vested out of my net worth, and don't give tax advice.",
    "he": "הוסף עמוד למניות שקיבלתי מהמעסיק. צור לשונית חדשה עם שורה לכל מועד הבשלה: הענקה, תאריך, מספר מניות, סימול והאם המניות כבר הבשילו. הצג מה כבר הבשיל ומה צפוי להבשיל בקרוב. אל תכלול בשווי הנקי מניות שטרם הבשילו, ואל תיתן ייעוץ מס."
   }
  },
  "freelancing": {
   "icon": "doc",
   "name": {
    "en": "Freelancing",
    "he": "עצמאים ופרילנסרים"
   },
   "shows": {
    "en": "Invoices sent, paid and late, clients, money put aside for tax",
    "he": "חשבוניות פתוחות, חשבוניות ששולמו, תשלומים באיחור, לקוחות והפרשה למס"
   },
   "prompt": {
    "en": "Add a page for my freelance work. Create a tab for invoices: client, amount, currency, sent, due and paid. Show what is late, what is still expected, and income by client. Ask me what share I put aside for tax and show that amount. Don't give tax advice.",
    "he": "הוסף עמוד לעבודה שלי כפרילנס. צור לשונית חשבוניות: לקוח, סכום, מטבע, תאריך הפקה, מועד לתשלום ותאריך תשלום. הצג תשלומים באיחור, תשלומים צפויים והכנסות לפי לקוח. שאל אותי איזה אחוז להפריש למס והצג את הסכום. אל תיתן ייעוץ מס."
   }
  },
  "family": {
   "icon": "person",
   "name": {
    "en": "Family",
    "he": "הוצאות משותפות"
   },
   "shows": {
    "en": "Who paid, what is shared, who owes whom",
    "he": "מי שילם, מה משותף ומי חייב למי"
   },
   "prompt": {
    "en": "Add a \"Family\" page that splits shared costs between two people. Ask me for the split and which categories are shared. Create a tab for what the other person paid. Show what each paid and who owes whom this month. Keep my own totals as they are.",
    "he": "הוסף עמוד \"הוצאות משותפות\" לחלוקת הוצאות בין שני אנשים. שאל אותי מה יחס החלוקה ואילו קטגוריות משותפות. צור לשונית חדשה לתשלומים של הצד השני. הצג כמה שילם כל צד ומי חייב למי החודש. אל תשנה את הסכומים הקיימים שלי."
   }
  },
  "vehicle": {
   "icon": "Transport",
   "name": {
    "en": "Vehicle",
    "he": "רכב"
   },
   "shows": {
    "en": "Cost per month and per distance, fuel, service",
    "he": "עלות חודשית, עלות לקילומטר, דלק וטיפולים"
   },
   "prompt": {
    "en": "Add a page for my car. Create a tab for the distance on the meter, fuel and services. Show the cost per month and per kilometer or mile, and the next service. Use payments that are already in my purchases instead of asking me to type them again.",
    "he": "הוסף עמוד להוצאות הרכב שלי. צור לשונית חדשה לקריאות הקילומטראז׳, לתדלוקים ולטיפולים. הצג את העלות החודשית, את העלות לקילומטר ואת מועד הטיפול הבא. השתמש בתשלומים שכבר מופיעים בעסקאות כדי שלא אצטרך להזין אותם שוב."
   }
  },
  "education": {
   "icon": "Studies",
   "name": {
    "en": "Education",
    "he": "לימודים"
   },
   "shows": {
    "en": "Tuition by term, scholarships, what is left until you finish",
    "he": "שכר לימוד לפי סמסטר, מלגות והיתרה לתשלום עד סוף התואר"
   },
   "prompt": {
    "en": "Add an \"Education\" page. Ask me for my terms and tuition and keep them in a new tab. Show what is paid, what is left until I finish, scholarships, and my student loan from the Debts tab.",
    "he": "הוסף עמוד \"לימודים\". שאל אותי על הסמסטרים ועל שכר הלימוד, ושמור את הנתונים בלשונית חדשה. הצג כמה כבר שולם, כמה נותר לשלם עד סוף התואר, אילו מלגות התקבלו ומה יתרת הלוואת הסטודנט שכבר רשומה בארנק."
   }
  },
  "health-costs": {
   "icon": "Health",
   "name": {
    "en": "Health costs",
    "he": "הוצאות רפואיות והחזרים"
   },
   "shows": {
    "en": "Paid, returned by insurance, still waiting",
    "he": "תשלומים, החזרים שהתקבלו ותביעות שממתינות לתשלום"
   },
   "prompt": {
    "en": "Add a page for money I am waiting to get back from my health insurance. Create a tab for claims: what for, amount, when I sent it and when it was paid back. Show what is still waiting and what came back this year. Keep names of illnesses out of it.",
    "he": "הוסף עמוד למעקב אחרי החזרים מביטוח הבריאות. צור לשונית לתביעות: עבור מה, סכום, תאריך הגשה ותאריך ההחזר. הצג אילו תביעות עדיין ממתינות וכמה כסף הוחזר השנה. אל תציין אבחנות או פרטים רפואיים."
   }
  },
  "big-purchases": {
   "icon": "Shopping",
   "name": {
    "en": "Big purchases",
    "he": "רכישות גדולות ואחריות"
   },
   "shows": {
    "en": "Price, end of warranty, cost per month of use",
    "he": "מחיר, תום תקופת האחריות ועלות ממוצעת לחודש שימוש"
   },
   "prompt": {
    "en": "Add a page for my big purchases. Create a tab for items: what, date, price, end of warranty and where the receipt is. Suggest items from my larger purchases and let me choose. Show which warranties end soon and what each item has cost per month so far.",
    "he": "הוסף עמוד לרכישות הגדולות שלי. צור לשונית למוצרים: שם המוצר, תאריך הרכישה, מחיר, תום האחריות והיכן שמורה הקבלה. הצע מוצרים מתוך העסקאות הגדולות שלי ותן לי לבחור. הצג לאילו מוצרים האחריות עומדת לפוג ומה העלות החודשית הממוצעת של כל מוצר עד היום."
   }
  },
  "side-business": {
   "icon": "coin",
   "name": {
    "en": "Side business",
    "he": "עסק צדדי"
   },
   "shows": {
    "en": "Income and costs kept apart from the household",
    "he": "הכנסות, הוצאות ורווח בנפרד ממשק הבית"
   },
   "prompt": {
    "en": "Add a page for my side business. Create a tab that lists which shops, clients and bank lines belong to it. Show its income, costs and what is left, by month and this year. Ask me about payments that could be either. Keep my household totals as they are, and don't give tax advice.",
    "he": "הוסף עמוד לעסק הצדדי שלי. צור לשונית שמגדירה אילו ספקים, לקוחות ותנועות בנק שייכים לעסק. הצג הכנסות, הוצאות ורווח, לפי חודש ומתחילת השנה. כשלא ברור אם תשלום הוא עסקי או פרטי, שאל אותי. אל תשנה את הסכומים של משק הבית, ואל תיתן ייעוץ מס."
   }
  },
  "caring-for-a-parent": {
   "icon": "person",
   "name": {
    "en": "Caring for a parent",
    "he": "מעקב אחר הוצאות להורים"
   },
   "shows": {
    "en": "What you paid, what must be returned",
    "he": "מה שילמת ואילו החזרים עדיין פתוחים"
   },
   "prompt": {
    "en": "Add a page for costs I pay for a parent. Create a tab: what for, amount, who should return it and when it was returned. Show what is still open for each person and what came back this year. Use no names of illnesses.",
    "he": "הוסף עמוד למעקב אחר הוצאות ששילמתי עבור ההורים. צור לשונית חדשה: עבור מה, סכום, ממי צפוי ההחזר ומתי התקבל. הצג את ההחזרים הפתוחים לפי אדם ואת סך ההחזרים שהתקבלו השנה. אל תציין אבחנות או פרטים רפואיים."
   }
  },
  "retirement-date": {
   "icon": "calendar",
   "name": {
    "en": "Retirement date",
    "he": "תכנון פרישה"
   },
   "shows": {
    "en": "Savings against yearly spending, with your own assumptions",
    "he": "החיסכון מול ההוצאה השנתית בשלושה תרחישים ולפי ההנחות שלך"
   },
   "prompt": {
    "en": "Add a page that compares my savings with my yearly spending. Ask me for every assumption: return, inflation, spending later, and what I add each month. Keep them in a new tab and show them on the page beside the result. Show a careful, a middle and a good case. Don't call it a forecast or give advice.",
    "he": "הוסף עמוד שמשווה בין החיסכון שלי לבין ההוצאה השנתית שלי. שאל אותי על כל הנחה: תשואה, אינפלציה, הוצאות אחרי הפרישה והפקדה חודשית. שמור את ההנחות בלשונית חדשה והצג אותן לצד התוצאה. הצג תרחיש שמרני, בסיסי ואופטימי. הבהר שזו אינה תחזית, ואל תיתן ייעוץ."
   }
  }
 }
};

;
/* ---------- screens an owner adds with one button ----------
   Off until someone turns them on in Explore (explore.js): then the page is in the menu like any other (core/modules.js, optional). Turned off again, what was typed stays.
   They only show: no total of Arnak changes, nothing is written to a tab. What is typed is a choice of the owner (ArnakState, 'x.…'), which never stays on the device (core/state.js).
   Each screen: model(…) works the figures out, view(P, M, model) draws them. The picture in Explore is the same view over sample(…), so a picture never shows what the screen can't. A screen never falls back on the sample.
   The parts (kit.js) are those of docs/ideas: figures, cards, lists, charts. */
(function () {
  'use strict';
  const Y = window.ArnakKit, M = window.MN, el = M.el, H = window.MNH, S = window.ArnakState, dash = window.dash, T = window.ArnakText, t = (k, v) => $t('explore.' + k, v), cents = Y.cents, sum = Y.sum, wide = () => innerWidth > 640;
  const get = (id) => S.get('x.' + id, null), put = (id, v) => { S.set('x.' + id, v); again(); }, again = () => dash.setParams({}), cat = (c) => T.cats[c] || c;
  const idx = (m) => +m.slice(0, 4) * 12 + +m.slice(5, 7) - 1, ym = (i) => Math.floor(i / 12) + '-' + String((i % 12) + 1).padStart(2, '0'), month = (m) => $d({ month: 'short', year: 'numeric', timeZone: 'UTC' }).format(new Date(m + '-01T00:00:00Z')), long = (m) => $d({ month: 'long', timeZone: 'UTC' }).format(new Date(m + '-01T00:00:00Z')), isMonth = (m) => /^\d{4}-(0[1-9]|1[0-2])$/.test(m || ''), isDay = (d) => /^\d{4}-\d{2}-\d{2}$/.test(d || '');
  const button = (text, run, k, main) => { const b = el('button', 'mn-btn' + (main ? ' pri' : ''), text); b.type = 'button'; b.dataset.k = k; b.onclick = run; return b; }, bar = (box, ...b) => { const d = el('div', 'xp-btns'); d.append(...b.filter(Boolean)); box.append(d); return d; };

  /* ---------- typing: a form that keeps what is typed while the page draws itself again. check(values) gives the words of what is wrong, or nothing ---------- */
  const open = {}; let turn = 0;
  const edit = (id, v = {}) => { open[id] = { v, key: 'x' + ++turn, bad: '' }; again(); requestAnimationFrame(() => { const b = [...document.querySelectorAll('[data-k=x-save],[data-k=x-done]')].find((x) => x.offsetWidth), c = b && b.closest('.mn-card,.m3-sec'); if (c) { c.style.scrollMarginTop = '100px'; c.scrollIntoView({ block: 'start' }); } }); }, close = (id) => { delete open[id]; again(); };
  function typing(box, id, fields, { check, save, cancel }) {
    const o = open[id]; let now = {}; Y.form(box, o.key, fields(o.v), (v) => { now = v; }); const no = el('p', 'xp-bad', o.bad); no.setAttribute('role', 'alert'); box.append(no);
    bar(box, button(t('save'), () => { const w = check(now); if (w) { o.bad = no.textContent = w; return; } delete open[id]; save(now); }, 'x-save', true), cancel && button(t('cancel'), () => close(id), 'x-cancel'));
  }

  /* ================= the household: fixed and changing costs ================= */
  const FIXED = ['Subscriptions', 'Bills'], WORDS = /\b(rent|mortgage|loan|insurance|electricity|council tax|internet|autopay)\b|שכר דירה|שכירות|משכנת|הלווא|ביטוח|חברת החשמל|ארנונה|ועד ה?בית/i, plain = (s) => String(s).replace(/\d+/g, '').replace(/\s+/g, ' ').trim().toLowerCase();
  /* which switch of the owner a payment belongs to: a line from the bank by its name, everything else by its category */
  const slot = (x) => (x.bank && (x.category === 'Bank' || x.category === 'Other' || WORDS.test(x.name)) ? 'b:' + plain(x.name) : 'c:' + x.category), usually = (k, x) => (k[0] === 'c' ? FIXED.includes(k.slice(2)) : WORDS.test(x.name));
  function house(transactions, income, bank, now, own) {
    const F = window.mnFlows(transactions, income, bank), files = new Set(bank.filter((b) => b.book).map((b) => b.row)), yes = own.yes || [], no = own.no || [];          // what counts as spending is decided in mnFlows, once
    const all = [...F.cards.map((x) => ({ card: true, bank: !!x.book && files.has(x.row), date: x.date, name: x.merchant, category: x.category || 'Other', amount: x.amount })), ...F.direct.map((b) => ({ card: false, bank: true, date: String(b.date), name: b.what, category: 'Bank', amount: b.amount }))], lost = Y.lost().map((x) => ({ bank: !x.card, date: x.date, name: x.what, category: x.category }));
    for (const x of [...all, ...lost]) { x.month = x.date.slice(0, 7); x.slot = slot(x); x.fixed = yes.includes(x.slot) || (!no.includes(x.slot) && usually(x.slot, x)); }
    /* a month counts when its records are complete: after the first month of cards and of bank lines, and with purchases and bank lines in it. Another month is unknown, not 0 */
    const first = (rows) => rows.map((r) => String(r.date).slice(0, 7)).sort()[0] || '', start = [first(transactions), first(bank)].sort().pop(), moved = new Set(bank.map((r) => String(r.date).slice(0, 7))), known = (m) => m > start && all.some((x) => x.card && x.month === m) && (!bank.length || moved.has(m));
    const back = (n) => Array.from({ length: n }, (_, i) => H.shift(now, i + 1 - n)), of = (fixed, m) => sum(all.filter((x) => x.month === m && x.fixed === fixed)), gone = (fixed, m) => lost.filter((x) => x.month === m && x.fixed === fixed).length;
    const usual = (fixed) => { const v = back(7).slice(0, 6).filter((m) => known(m) && !gone(fixed, m)).map((m) => of(fixed, m)).sort((a, b) => a - b), k = v.length >> 1; return v.length < 3 ? null : v.length % 2 ? v[k] : cents((v[k - 1] + v[k]) / 2); };
    const list = (fixed) => { const o = {}; for (const x of all) if (x.fixed === fixed && x.month === now) { const k = fixed || x.category === 'Bank' ? x.name : x.category, r = (o[k] = o[k] || { name: k, one: fixed || x.category === 'Bank', category: x.category, date: x.date, amount: 0 }); r.amount = cents(r.amount + x.amount); if (x.date > r.date) r.date = x.date; } return Object.values(o).sort((a, b) => b.amount - a.amount); };
    const slots = new Map(); for (const x of all) if (x.month >= back(6)[0]) { const s = slots.get(x.slot) || { slot: x.slot, name: x.slot[0] === 'c' ? cat(x.category) : x.name, bank: x.slot[0] === 'b', category: x.category, fixed: x.fixed, amount: 0 }; s.amount += x.amount; slots.set(x.slot, s); }
    return { now, groups: [true, false].map((f) => ({ fixed: f, now: of(f, now), usual: usual(f), lost: gone(f, now), rows: list(f) })), months: back(12).map((m) => { const k = (known(m) || m === now) && all.some((x) => x.month === m); return { month: m, values: k ? [of(true, m), of(false, m)] : [null, null], lost: gone(true, m) + gone(false, m) }; }), slots: [...slots.values()].sort((a, b) => b.fixed - a.fixed || b.amount - a.amount) };
  }
  const BLUE = '#4FA3FF', HOT = '#EE5F1E', NAMES = [/rent|mortgage|שכירות|שכר דירה|משכנת/i, 'home', /power|electric|חשמל/i, 'energy', /internet|mobile|phone|אינטרנט|סלולר/i, 'net', /loan|הלווא/i, 'loan'], pic = (x) => { for (let i = 0; i < NAMES.length; i += 2) if (NAMES[i].test(x.name)) return NAMES[i + 1]; return x.category === 'Bank' ? 'coin' : x.category; };
  function houseView(P, M, m, o = {}) {
    const [fix, rest] = m.groups, both = (k) => (fix[k] == null || rest[k] == null ? null : cents(fix[k] + rest[k])), beside = (v) => t('usual') + ' ' + M.ils(v), name = (g) => t(g.fixed ? 'fixed' : 'changing'), color = (g) => (g.fixed ? BLUE : HOT);
    P.figures([{ label: t('spentIn', { month: long(m.now) }), value: M.ils(both('now')), chip: Y.partial(both('lost')), note: beside(both('usual')), mix: both('now') > 0 ? m.groups.map((g) => ({ value: g.now, color: color(g) })) : null }, ...m.groups.map((g) => ({ label: name(g), value: M.ils(g.now), chip: Y.partial(g.lost), note: beside(g.usual), share: g.usual ? g.now / g.usual : null, color: color(g) }))]);
    if (o.top) o.top();
    { const c = P.card(t('byMonth'), 6), seen = m.months.findIndex((x) => x.values[0] != null), l = m.months.slice(Math.max(0, Math.min(seen < 0 ? 0 : seen, 6))); Y.stack(c, m.groups.map((g) => ({ name: name(g), color: color(g) })), l.map((x) => ({ label: M.monShort(x.month), title: M.monShort(x.month) + ' ' + x.month.slice(0, 4) + (x.lost ? ' · ' + $t('common.partial') : ''), values: x.values })), { now: l.length - 1, every: 1, say: t('byMonth') }); }
    for (const g of m.groups) {
      const c = P.card(name(g)); if (g.fixed && !o.sample) { Y.unread(c, 'Transactions', 'Income', 'Bank'); Y.partial(both('lost'), c); } if (!g.rows.length) Y.empty(c, t('nothingYet')); const top = g.rows.length ? g.rows[0].amount : 0;
      Y.rows(c, g.rows.map((x) => (x.one ? { name: x.name, sub: [x.category === 'Bank' ? '' : cat(x.category), M.dayShort(x.date)], icon: pic(x), iconText: x.name, value: M.ils(x.amount, true) } : { name: cat(x.name), icon: x.name, bar: top > 0 ? x.amount / top : 0, value: M.ils(x.amount), note: g.now > 0 ? Math.round((x.amount / g.now) * 100) + '%' : '' })), 5); if (g.fixed && o.foot) o.foot(c);
    }
  }
  const household = {
    draw(box, data) {
      const d = ['transactions', 'income', 'bank'].map(data); if (!Y.ready(...d)) return; const own = get('household') || {}, m = house(...d.map((x) => x.data), H.thisMonth(), own), P = Y.page(box);
      if (!d[0].data.length && !d[2].data.length) { Y.empty(P.card(t('household'), 6), t('needsSpending')); return; }
      const swap = (s) => { const off = (l) => (l || []).filter((x) => x !== s.slot), on = !s.fixed, usual = s.slot[0] === 'c' ? FIXED.includes(s.slot.slice(2)) : WORDS.test(s.name); put('household', { yes: on && !usual ? [...off(own.yes), s.slot] : off(own.yes), no: !on && usual ? [...off(own.no), s.slot] : off(own.no) }); };
      houseView(P, M, m, { top: open.household && (() => { const c = P.card(t('whatIsFixed'), 6); Y.rows(c, m.slots.map((s) => ({ name: s.name, sub: s.bank ? t('fromBank') : t('category'), icon: s.bank ? pic(s) : s.category, value: t(s.fixed ? 'isFixed' : 'isChanging'), tone: s.fixed ? '' : 'soft', action: { text: t(s.fixed ? 'toChanging' : 'toFixed'), run: () => swap(s) } })), 12); bar(c, button(t('done'), () => close('household'), 'x-done', true)); }), foot: open.household || !m.slots.length ? null : (c) => bar(c, button(t('changeFixed'), () => edit('household'), 'x-edit')) });
    },
    sample(a) {
      const now = H.thisMonth(), L = t('sampleHouse').split('|'), v = [[2950, 1180], [2950, 1310], [2965, 1090], [2965, 1240], [2965, 1420], [2980, 1150], [2980, 1060], [2980, 1530], [2990, 1210], [3010, 1170], [3010, 1260], [3010, 980]].map((x) => x.map(a)), day = (n) => now + '-' + String(n).padStart(2, '0'), one = (name, category, n, amount) => ({ one: true, name, category, date: day(n), amount: a(amount) });
      return { now, months: v.map((values, i) => ({ month: H.shift(now, i - 11), values, lost: 0 })), groups: [{ fixed: true, now: v[11][0], usual: a(2985), lost: 0, rows: [one(L[0], 'Bank', 1, 2160), one(L[1], 'Bank', 2, 412), one(L[2], 'Bills', 3, 236), one(L[3], 'Bills', 4, 118), one(L[4], 'Subscriptions', 5, 84)] }, { fixed: false, now: v[11][1], usual: a(1190), lost: 0, rows: [['Food & Drinks', 452], ['Shopping', 248], ['Transport', 156], ['Going out', 124]].map(([name, x]) => ({ name, category: name, amount: a(x) })) }] };
    },
    view: houseView,
  };

  /* ================= a goal ================= */
  /* saved: what the chosen account holds. null when it isn't there, has no value, or two accounts share its name: then nothing is guessed */
  function goal(g, holdings, today) {
    const f = holdings.filter((h) => Y.same(h.name, g.account)), typed = !g.account, saved = typed ? g.saved : f.length === 1 && f[0].value != null ? f[0].value : null, left = saved == null ? null : cents(Math.max(0, g.target - saved)), months = idx(g.by) - idx(today);
    return { ...g, saved, left, today, months, month: left == null ? null : !left ? 0 : months > 0 ? Math.ceil(left / months) : null, from: typed ? t('typedOn', { date: M.dayHe(g.at) }) : g.account };
  }
  function goalView(P, M, r, o = {}) {
    const share = r.saved == null ? null : r.saved / r.target, by = $d({ month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(r.by + '-01T00:00:00Z'));
    P.figures([{ label: r.name, value: M.ils(r.saved), note: [t('of', { x: M.ils(r.target) })], chip: share == null ? { text: t('noBalance'), tone: 'warn' } : { text: Math.floor(Math.max(0, Math.min(1, share)) * 100) + '%', tone: share >= 1 ? 'good' : '' }, share, color: '#3DD68C' }, { label: t('goalLeft'), value: M.ils(r.left), note: r.months > 0 ? t('months', { n: r.months }) : r.left ? t('datePassed') : '' }, { label: t('goalMonth'), value: M.ils(r.month), note: t('by', { date: by }) }]);
    if (o.top) o.top();
    if (r.month > 0) { const n = r.months, step = Math.max(1, Math.ceil(n / 24)), at = [...new Set([...Array.from({ length: Math.floor(n / step) + 1 }, (_, i) => i * step), n])]; const c = P.card(t('goalPath'), 4); Y.legend(c, [{ name: t('goalWith', { x: M.ils(r.month) }), color: '#3DD68C' }, { name: t('goalTarget'), color: '#C9CBCF' }]); Y.area(c, at.map((i) => ({ label: month(ym(idx(r.today) + i)), value: Math.min(r.target, r.saved + r.left * (i / n)), other: r.target })), { say: t('goalPath') }); }
    const c = P.card(t('goalWhere'), r.month > 0 ? 2 : 6); Y.rows(c, [{ name: r.from, icon: 'coin', value: M.ils(r.saved) }, { name: t('goalTarget'), icon: 'calendar', sub: by, value: M.ils(r.target) }]); if (o.foot) o.foot(c);
  }
  const screenGoal = {
    draw(box, data) {
      const h = data('holdings'); if (!Y.ready(h)) return; const g = get('goal'), P = Y.page(box), today = $today(), names = h.data.filter((x) => x.value != null && h.data.filter((y) => Y.same(y.name, x.name)).length === 1).map((x) => x.name); if (!g && !open.goal) open.goal = { v: {}, key: 'x' + ++turn, bad: '' };
      const form = () => typing(P.card(t('goalSet'), 6), 'goal', (v) => [{ id: 'name', label: t('goalName'), type: 'text', value: v.name || '' }, { id: 'target', label: t('goalTarget') + ' (' + T.sign.trim() + ')', type: 'amount', value: v.target ?? '' }, { id: 'by', label: t('goalBy'), type: 'month', value: v.by || '' }, { id: 'account', label: t('goalAccount'), type: 'choice', value: v.account ?? names[0] ?? '', options: [...names.map((x) => ({ value: x, name: x })), { value: '', name: t('goalType') }] }, { id: 'saved', label: t('goalSaved'), type: 'amount', value: v.account === '' ? v.saved ?? '' : '' }], {
        check: (v) => (!String(v.name).trim() ? t('badName') : !(v.target > 0) ? t('badAmount') : !isMonth(v.by) || v.by <= today.slice(0, 7) ? t('badMonth') : !v.account && !(v.saved >= 0 && v.saved != null) ? t('badSaved') : ''), save: (v) => put('goal', { name: String(v.name).trim().slice(0, 60), target: v.target, by: v.by, account: v.account || '', saved: v.account ? null : v.saved, at: today }), cancel: !!g });
      if (!g) { form(); return; } goalView(P, M, goal(g, h.data, today), { top: open.goal && form, foot: open.goal ? null : (c) => bar(c, button(t('change'), () => edit('goal', g), 'x-edit')) });
    },
    sample(a) { const today = $today(), m = 14; return goal({ name: t('sampleGoal'), target: a(24000), by: ym(idx(today) + m), account: t('sampleAccount') }, [{ name: t('sampleAccount'), value: a(15400) }], today); },
    view: goalView,
  };

  /* ================= one trip ================= */
  const HOME = ['Subscriptions', 'Bills', 'Investing'], day = (d) => d.slice(0, 10), before = (d, n) => new Date(Date.parse(d + 'T00:00:00Z') - n * 864e5).toISOString().slice(0, 10);
  /* the payments of the days of the trip, and from the half year before it those for travel, which the owner adds one by one. A choice is kept by day, shop and amount, because row numbers move */
  function trip(c, transactions) {
    const seen = {}, mark = (x) => { const k = [x.date, x.merchant, x.amount].join('|'); seen[k] = (seen[k] || 0) + 1; return { ...x, key: k + '|' + seen[k] }; }, on = (d) => day(d) >= c.from && day(d) <= c.to, out = c.out || [], paid = c.paid || [], days = Math.round((Date.parse(c.to) - Date.parse(c.from)) / 864e5) + 1;
    const all = transactions.map(mark), rows = all.filter((x) => on(x.date) && !HOME.includes(x.category)).map((x) => ({ ...x, on: !out.includes(x.key) })), early = all.filter((x) => day(x.date) < c.from && day(x.date) >= before(c.from, 183) && x.category === 'Travel').map((x) => ({ ...x, early: true, on: paid.includes(x.key) })), mine = [...rows, ...early].filter((x) => x.on);
    const by = (l, f) => { const o = {}; for (const r of l) (o[f(r)] = o[f(r)] || []).push(r); return Object.entries(o).map(([name, r]) => ({ name, amount: sum(r) })); }, there = mine.filter((x) => !x.early), spent = sum(mine), each = Object.fromEntries(by(there, (r) => day(r.date)).map((x) => [x.name, x.amount])), today = $today(), gone = Math.max(0, Math.min(days, Math.round((Date.parse(today) - Date.parse(c.from)) / 864e5) + 1));
    return { ...c, spent, left: cents(c.budget - spent), before: sum(mine.filter((x) => x.early)), kinds: by(mine, (r) => r.category || 'Other').sort((a, b) => b.amount - a.amount), length: days, gone, each: gone ? cents(sum(there) / gone) : null, days: Array.from({ length: days }, (_, i) => { const d = before(c.from, -i); return { day: d, amount: d > today ? null : each[d] || 0 }; }), rows, early, lost: Y.lost((x) => x.tab !== 'Bank' && on(x.date) && !HOME.includes(x.category)).length };
  }
  function tripView(P, M, r, o = {}) {
    const part = Y.partial(r.lost), over = r.left < 0, dates = M.dayShort(r.from) + ' – ' + M.dayShort(r.to);
    P.figures([{ label: r.name, value: M.ils(r.spent), chip: part, note: t('of', { x: M.ils(r.budget) }), share: r.spent / r.budget, color: over ? '#FF6B6B' : '#3E8FE6' }, { label: t(over ? 'tripOver' : 'tripLeft'), value: M.ils(Math.abs(r.left)), chip: part, tone: over ? 'bad' : '', note: dates }, { label: t('tripDay'), value: M.ils(r.each), chip: part, note: r.before ? t('tripBefore', { x: M.ils(r.before) }) : '' }]);
    if (o.top) o.top();
    { const c = P.card(t('tripDays'), 4), n = r.days.length; Y.bars(c, r.days.map((x) => ({ label: String(+x.day.slice(8)), title: M.dayShort(x.day), value: x.amount })), { now: -1, color: '#3E8FE6', say: t('tripDays'), every: n > 12 ? Math.ceil(n / 8) : 1 }); }
    { const c = P.card(t('tripKinds'), 2); if (!o.sample) Y.unread(c, 'Transactions'); Y.partial(r.lost, c); if (!r.kinds.length) Y.empty(c, t('nothingPaid')); Y.rows(c, r.kinds.map((x) => ({ name: cat(x.name), icon: x.name, bar: r.kinds[0].amount > 0 ? x.amount / r.kinds[0].amount : 0, value: M.ils(x.amount), note: r.spent > 0 ? Math.round((x.amount / r.spent) * 100) + '%' : '' })), 6); }
    const list = (title, l, yes, no) => { if (!l.length) return; Y.rows(P.card(title, 6), l.map((x) => ({ name: x.merchant, sub: [cat(x.category), M.dayShort(x.date)], icon: x.category, iconText: x.merchant, value: M.ils(x.amount, true), off: !x.on, action: o.flip && { text: x.on ? no : yes, run: () => o.flip(x) } })), 10); };
    list(t('tripPayments'), r.rows, t('bringBack'), t('leaveOut')); list(t('tripEarly'), r.early, t('addIt'), t('leaveOut')); if (o.foot) o.foot(P.card(t('tripSet'), 6));
  }
  const screenTrip = {
    draw(box, data) {
      const d = data('transactions'); if (!Y.ready(d)) return; const c = get('trip'), P = Y.page(box); if (!c && !open.trip) open.trip = { v: {}, key: 'x' + ++turn, bad: '' };
      const form = () => typing(P.card(t('tripSet'), 6), 'trip', (v) => [{ id: 'name', label: t('tripName'), type: 'text', value: v.name || '' }, { id: 'from', label: t('tripFrom'), type: 'date', value: v.from || '' }, { id: 'to', label: t('tripTo'), type: 'date', value: v.to || '' }, { id: 'budget', label: t('tripBudget') + ' (' + T.sign.trim() + ')', type: 'amount', value: v.budget ?? '' }], {
        check: (v) => (!String(v.name).trim() ? t('badName') : !isDay(v.from) || !isDay(v.to) || v.to < v.from || Date.parse(v.to) - Date.parse(v.from) > 183 * 864e5 ? t('badDates') : !(v.budget > 0) ? t('badAmount') : ''), save: (v) => put('trip', { out: [], paid: [], ...(c || {}), name: String(v.name).trim().slice(0, 60), from: v.from, to: v.to, budget: v.budget }), cancel: !!c });
      if (!c) { form(); return; } const flip = (x) => { const k = x.early ? 'paid' : 'out', l = c[k] || []; put('trip', { ...c, [k]: l.includes(x.key) ? l.filter((y) => y !== x.key) : [...l, x.key] }); };
      tripView(P, M, trip(c, d.data), { flip, top: open.trip && form, foot: open.trip ? null : (b) => bar(b, button(t('change'), () => edit('trip', c), 'x-edit')) });
    },
    sample(a) {
      const L = t('sampleTrip').split('|'), to = before($today(), 6), from = before(to, 8), row = (n, merchant, category, x) => ({ date: before(from, -n), merchant, category, amount: a(x) }), rows = [row(-40, L[1], 'Travel', 612), row(-33, L[2], 'Travel', 540), row(0, L[3], 'Food & Drinks', 64), row(0, L[4], 'Transport', 18), row(1, L[5], 'Hobbies', 46), row(1, L[6], 'Food & Drinks', 38), row(2, L[3], 'Food & Drinks', 71), row(3, L[7], 'Shopping', 112), row(4, L[6], 'Food & Drinks', 42), row(5, L[5], 'Hobbies', 58), row(5, L[4], 'Transport', 24), row(6, L[3], 'Food & Drinks', 83), row(7, L[7], 'Shopping', 54), row(8, L[4], 'Transport', 31)];
      const r = trip({ name: L[0], from, to, budget: a(2400), paid: rows.slice(0, 2).map((x) => [x.date, x.merchant, x.amount, 1].join('|')) }, rows); return { ...r, lost: 0 };
    },
    view: tripView,
  };

  /* ================= a mortgage ================= */
  /* equal monthly payments, every month rounded to cents, the last one takes the rest. extra: { amount, at, monthly }: paid with that month's payment, the payment stays */
  function schedule(p, extra) {
    const start = idx(p.at) + 1, n = idx(p.ends) - start + 1, r = p.rate / 1200, pay = cents(r ? (p.balance * r) / (1 - Math.pow(1 + r, -n)) : p.balance / n), years = {}, left = {}; let b = p.balance, interest = 0, k = 0;
    for (; k < n && b > 0; k++) {
      const i = cents(b * r); let q = k === n - 1 ? b : Math.min(b, cents(pay - i)); if (extra && (extra.monthly ? start + k >= extra.at : start + k === extra.at)) q = Math.min(b, cents(q + extra.amount));
      const y = Math.floor((start + k) / 12), a = (years[y] = years[y] || [0, 0]); a[0] = cents(a[0] + i); a[1] = cents(a[1] + q); interest = cents(interest + i); b = cents(b - q); left[y] = b;
    }
    return { pay, months: k, start, end: ym(start + k - 1), interest, years, left };
  }
  const TYPES = ['fixed', 'variable', 'linked'], total = (l, f) => cents(l.reduce((a, x) => a + f(x), 0));
  function loan(list) { /* a part whose last payment was before this month is paid off: it is owed no more */
    const all = list.map((p, n) => ({ p, n, name: p.name || t('part') + ' ' + (n + 1), s: schedule(p) })), over = (x) => x.p.ends < $today().slice(0, 7), parts = all.filter((x) => !over(x)); return { parts, ended: all.filter(over), years: [...new Set(parts.flatMap((x) => Object.keys(x.s.years)))].sort().map((year) => { const of = (k) => total(parts, (x) => (x.s.years[year] || [0, 0])[k]); return { year, i: of(0), p: of(1) }; }) }; }
  const given = (parts) => (parts.some((x) => x.p.type === 'linked') ? t('noIndex') : parts.some((x) => x.p.type !== 'fixed') ? t('todayRates') : '');
  function loanView(P, M, r, o = {}) {
    const on = r.parts, dates = [...new Set(on.map((x) => x.p.at))], many = on.length > 1;
    const past = (r.ended || []).map(({ p, name, n }) => ({ name, icon: 'loan', sub: [t('ended', { date: month(p.ends) })], value: M.ils(0), action: o.edit && { text: t('change'), run: () => o.edit(n) } }));
    if (!on.length) { P.figures([{ label: t('loanBalance'), value: M.ils(0) }]); if (o.top) o.top(); const c = P.card(t('loanParts'), 2); Y.rows(c, past); if (o.foot) o.foot(c); return; }
    P.figures([{ label: t('loanBalance'), value: M.ils(total(on, (x) => x.p.balance)), note: dates.length === 1 ? t('asOf', { date: M.dayHe(dates[0]) }) : '', mix: many ? on.map((x) => ({ value: x.p.balance })) : null }, { label: t('loanEnd'), value: month(on.map((x) => x.s.end).sort().pop()), note: t('aMonth', { x: M.ils(total(on, (x) => x.s.pay), true) }) }, { label: t('loanInterest'), value: M.ils(total(on, (x) => x.s.interest)), note: given(on) }]);
    if (o.top) o.top();
    Y.stack(P.card(t('loanYears'), 4), [{ name: t('principal'), color: BLUE }, { name: t('interest'), color: HOT }], r.years.map((y) => ({ label: y.year, values: [y.p, y.i] })), { every: Math.max(1, Math.ceil(r.years.length / (wide() ? 8 : 5))) });
    { const c = P.card(t('loanParts'), 2); Y.rows(c, on.map(({ p, s, name, n }) => ({ name, color: many ? Y.COLORS[n % Y.COLORS.length] : '', icon: many ? '' : 'loan', sub: [p.rate.toFixed(2) + '% ' + t('type.' + p.type), t('ends', { date: month(s.end) })], value: M.ils(p.balance), note: t('aMonth', { x: M.ils(s.pay, true) }), action: o.edit && { text: t('change'), run: () => o.edit(n) } })).concat(past)); if (o.foot) o.foot(c); }
    const c = P.card(t('loanExtra'), 4); Y.form(c, o.sample ? 'x-picture' : 'x-extra' + on.length, [{ id: 'amount', label: t('amount') + ' (' + T.sign.trim() + ')', type: 'amount', value: o.sample ? (T.read.decimal === ',' ? N0(r.extra).replace(/,/g, '.') : N0(r.extra)) : '' }, ...(many ? [{ id: 'part', label: t('part'), type: 'choice', value: String(on[0].n), options: on.map((x) => ({ value: String(x.n), name: x.name })) }] : []), { id: 'from', label: t('month'), type: 'month', value: ym(Math.max(on[0].s.start, idx($today()) + 1)) }, { id: 'how', label: t('howOften'), type: 'choice', value: 'once', options: [{ value: 'once', name: t('once') }, { value: 'monthly', name: t('monthly') }] }], (v, out) => {
      const x = on.find((q) => String(q.n) === v.part) || on[0], at = isMonth(v.from) ? idx(v.from) : -1, s = v.amount > 0 && at >= x.s.start && at < x.s.start + x.s.months ? schedule(x.p, { amount: v.amount, at, monthly: v.how === 'monthly' }) : null, m = s ? x.s.months - s.months : 0; if (!s) return;
      Y.figure(out, { value: M.ils(cents(x.s.interest - s.interest)), note: t('lessInterest'), tone: 'good', chip: m ? { text: t('sooner', { n: m }), tone: 'good' } : null }); Y.legend(out, [{ name: t('withExtra'), color: '#3DD68C' }, { name: t('asItIs'), color: '#C9CBCF' }]);
      const first = Math.floor((x.s.start - 1) / 12), ys = [first, ...Object.keys(x.s.left).map(Number).filter((y) => y > first)]; Y.area(out, ys.map((y) => ({ label: String(y), value: y === first ? x.p.balance : s.left[y] ?? 0, other: y === first ? x.p.balance : x.s.left[y] })), { say: t('loanExtra') });
      Y.rows(out, [{ name: t('loanEnd'), value: month(s.end), note: t('insteadOf', { x: month(x.s.end) }), small: true }, { name: t('loanInterest'), value: M.ils(s.interest), note: [t('insteadOf', { x: M.ils(x.s.interest) }), given([x])], small: true }]);
    });
    Y.table(P.card(t('byYear'), 2), [{ name: t('year') }, { name: t('principal'), num: true }, { name: t('interest'), num: true }], r.years.map((y) => ({ cells: [Y.open(y.year), M.ils(y.p), M.ils(y.i)], row: { name: Y.open(y.year), value: M.ils(y.p), note: t('interest') + ' ' + M.ils(y.i), small: true } })), wide() ? 9 : 5);
  }
  const N0 = (v) => new Intl.NumberFormat(T.read.decimal === ',' ? 'de-DE' : 'en-US', { maximumFractionDigits: 0 }).format(v);
  const screenLoan = {
    draw(box) {
      const now = () => S.pieces((get('loan') || {}).parts), list = now(), P = Y.page(box), today = $today(); if (!list.length && !open.loan) open.loan = { v: {}, key: 'x' + ++turn, bad: '' }; const at = (open.loan || {}).v, n = at && at.id;
      const form = () => { const c = P.card(t(list.length && n == null ? 'loanAdd' : 'loanSet'), 6); typing(c, 'loan', (v) => [{ id: 'name', label: t('partName'), type: 'text', value: v.name ?? '' }, { id: 'balance', label: t('loanBalance') + ' (' + T.sign.trim() + ')', type: 'amount', value: v.balance ?? '' }, { id: 'at', label: t('balanceDate'), type: 'date', value: v.at || today }, { id: 'rate', label: t('rate'), type: 'number', most: 30, value: v.rate ?? '' }, { id: 'type', label: t('rateType'), type: 'choice', value: v.type || 'fixed', options: TYPES.map((x) => ({ value: x, name: t('type.' + x) })) }, { id: 'ends', label: t('loanEnd'), type: 'month', value: v.ends || '' }], {
        check: (v) => (!(v.balance > 0) ? t('badAmount') : !isDay(v.at) || v.at > today ? t('badDay') : v.rate == null || v.rate < 0 || v.rate > 30 ? t('badRate') : !isMonth(v.ends) || idx(v.ends) <= idx(v.at) || idx(v.ends) - idx(v.at) > 600 ? t('badMonth') : ''),
        save: (v) => { const p = { id: n || 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7), name: String(v.name || '').trim().slice(0, 40), balance: v.balance, at: v.at, rate: v.rate, type: v.type, ends: v.ends }; const l = now(); put('loan', { parts: l.some((x) => x.id === n) ? l.map((x) => (x.id === n ? p : x)) : [...l, p] }); }, cancel: list.length > 0 });
        c.append(el('p', 'xp-note', t('loanMethod'))); if (n != null) bar(c, button(t('removePart'), () => { delete open.loan; put('loan', { parts: now().filter((x) => x.id !== n) }); }, 'x-drop')); };
      if (!list.length) { form(); return; } loanView(P, M, loan(list), { top: open.loan && form, edit: open.loan ? null : (i) => edit('loan', { ...list[i] }), foot: open.loan ? null : (c) => bar(c, button(t('loanAdd'), () => edit('loan'), 'x-add')) });
    },
    sample(a) { const at = before($today(), 12), y = +at.slice(0, 4), L = t('sampleLoan').split('|'); return { ...loan([{ name: L[0], balance: a(212000), at, rate: 4.8, type: 'fixed', ends: y + 20 + '-12' }, { name: L[1], balance: a(48000), at, rate: 5.6, type: 'variable', ends: y + 10 + '-12' }]), extra: a(10000) }; },
    view: loanView,
  };

  /* what is typed isn't kept on the device, so a failed save is said at once, on the screen itself */
  const unsaved = () => ['failed', 'local'].includes(S.status()) && S.waiting().some((k) => k.startsWith('x.')); let told = false; S.onStatus(() => { const u = unsaved(); if (u !== told) { told = u; again(); } });
  const ALL = { 'x-household': household, 'x-goal': screenGoal, 'x-trip': screenTrip, 'x-loan': screenLoan };
  for (const id in ALL) window.Arnak.page(id, (box, _, data) => { if (unsaved()) { const n = el('p', 'xp-bad', t('notSaved')); n.setAttribute('role', 'alert'); box.append(n); bar(box, button(t('tryAgain'), () => S.retry(), 'x-retry')); } ALL[id].draw(box, data); });
  window.ArnakScreens = { ALL, button, bar, model: { house, goal, trip, loan, schedule } };
})();

;
/* ---------- Explore: screens to add with one button, and ideas for the owner's own AI ----------
   The four screens are in screens.js: a picture here is the real screen over invented figures, marked as an example. The ideas are in ideas.js, made from docs/ideas/library.json: they aren't part of Arnak, so there is no picture of them. */
(function () {
  'use strict';
  const Y = window.ArnakKit, M = window.MN, el = M.el, T = window.ArnakText, S = window.ArnakState, N = window.ArnakModules, X = window.ArnakScreens, IDEAS = window.ARNAK_EXPLORE, t = (k, v) => $t('explore.' + k, v), phone = () => matchMedia('(max-width:640px)').matches, { button, bar } = X;
  const nav = document.getElementById('nav-explore'), side = document.querySelector('.mn-side'); if (nav && side) side.append(nav);          // the last one of the computer's menu
  const go = (id) => document.getElementById('nav-' + id).click(), on = (id) => N.state().on.includes(id), here = (id) => !!X.ALL[id] && !!N.get(id).id, screens = () => Object.keys(X.ALL).filter(here);
  let at = null, from = null, copied = '';
  const again = () => window.dash.setParams({}), top = () => { const m = document.querySelector('.mn'); if (m) m.scrollIntoView({ block: 'start' }); };
  const show = (id) => { from = id ? null : at; at = id; copied = ''; again(); top(); requestAnimationFrame(() => { const e = [...document.querySelectorAll(id ? '.xp h2[tabindex]' : `.xp [data-k="xp-${from}"]`)].find((x) => x.offsetWidth); if (e) e.focus({ preventScroll: true }); }); };

  function turn(id, want) {
    const s = N.state(), rest = s.on.filter((x) => x !== id); N.save('on', want ? [...rest, id] : rest); if (!want) { again(); return; }
    /* hidden by hand once, and added again: it shows */
    const d = N.state().desk, p = N.state().phone; if (d.hidden.includes(id)) N.save('desk', { ...d, hidden: d.hidden.filter((x) => x !== id) }); if (p.hidden.includes(id)) N.save('phone', { tabs: p.tabs, hidden: p.hidden.filter((x) => x !== id) }); at = null; go(id);
  }

  /* ---------- the picture ---------- */
  const N1 = window.ArnakSample.rate, round = (v) => { const x = v * N1(T.currency); return N1(T.currency) > 20 ? Math.round(x / 100) * 100 : Math.round(x); };
  function picture(id, big) {
    const w = phone() ? 390 : 1040, box = el('div', 'xp-pic' + (big ? ' big' : '')), scene = el('div', 'xp-scene my-open'), tag = el('span', 'xp-tag', t('example')); scene.style.width = w + 'px'; scene.inert = true; scene.setAttribute('aria-hidden', 'true'); box.append(scene, tag); box.style.setProperty('--glow', N.get(id).glow);
    const x = X.ALL[id]; x.view(Y.page(scene), M, x.sample(round), { sample: true });
    const fit = () => { if (!box.isConnected) return; if (!box.clientWidth) return; const k = big || phone() ? box.clientWidth / w : Math.max(.42, box.clientWidth / w);          // a small picture shows the start of the screen, large enough to read
    scene.style.transformOrigin = getComputedStyle(box).direction === 'rtl' ? '100% 0' : '0 0'; scene.style.transform = `scale(${k})`; if (big) box.style.height = scene.offsetHeight * k + 'px'; }; new ResizeObserver(fit).observe(box); requestAnimationFrame(fit); return box;
  }
  /* the icon of a screen is the one it has in the menu */
  const icon = (id) => { const n = document.querySelector('#nav-' + id + ' svg'); if (!n) return Y.icon(IDEAS.ideas[id].icon); const b = el('span', 'mn-lg cat'), s = n.cloneNode(true); s.setAttribute('class', 'mn-cati'); b.style.background = 'rgb(' + N.get(id).glow + ')'; b.append(s); return b; };
  const back = () => { const b = el('button', 'xp-back', t('back')); b.type = 'button'; b.dataset.k = 'xp-back'; b.onclick = () => show(null); return b; }, head = (id, text) => { const d = el('div', 'xp-hd'), h = el('h2', '', text); h.tabIndex = -1; d.append(icon(id), h); return d; };

  /* ---------- one screen ---------- */
  function screen(id) {
    const f = el('div', 'xp-one'), b = el('div', 'xp-do'), k = id.slice(2); b.append(...(on(id) ? [button(t('openIt'), () => { at = null; go(id); }, 'xp-open', true), button(t('remove'), () => turn(id, false), 'xp-off')] : [button(t('add'), () => turn(id, true), 'xp-add', true)]));
    f.append(back(), head(id, N.get(id).name), el('p', 'xp-say', t('about.' + k)), el('p', 'xp-need', t('need.' + k)), b, picture(id, true)); return f;
  }
  /* ---------- one idea ---------- */
  const message = (id) => { const i = IDEAS.ideas[id]; return { read: i.prompt[T.lang] + '\n\n' + IDEAS.frame[T.lang], ai: '\n\n' + IDEAS.for_ai + '\nArnak idea: ' + id }; };
  async function copy(text, box) {
    let ok = false; try { await navigator.clipboard.writeText(text); ok = true; } catch (e) { const a = el('textarea', 'xp-ta'); a.value = text; a.readOnly = true; a.setAttribute('aria-label', t('message')); box.after(a); a.select(); try { ok = document.execCommand('copy'); } catch (x) { /* it stays selected */ } if (ok) a.remove(); }
    copied = ok ? 'copied' : 'selected'; const s = document.querySelectorAll('.xp-told'); s.forEach((e) => { e.textContent = t(copied); });
  }
  function idea(id) {
    const i = IDEAS.ideas[id], m = message(id), f = el('div', 'xp-one'), box = el('div', 'xp-ask', m.read), told = el('p', 'xp-told', copied ? t(copied) : ''), l = el('ol', 'xp-steps'); box.dir = 'auto'; told.setAttribute('role', 'status'); for (const k of window.ArnakPlatform.versions ? ['ai1', 'ai2', 'ai3'] : ['ai1', 'ai2']) l.append(el('li', '', t(k)));
    f.append(back(), head(id, i.name[T.lang]), el('p', 'xp-say', i.shows[T.lang]), el('p', 'xp-need warn', t('needsAi')), l, el('h3', '', t('message')), box, bar(document.createDocumentFragment(), button(t('copy'), () => { copy(m.read + m.ai, box); if (window.ArnakFirst.on()) window.ArnakFirst.set({ asked: [...new Set([...(window.ArnakFirst.get().asked || []), id])] }); }, 'xp-copy', true)), told); return f;
  }
  /* ---------- the library ---------- */
  function library() {
    const f = el('div', 'xp-all'), g = el('div', 'xp-cards'), l = el('div', 'xp-ideas'); f.append(el('h2', 'xp-top', t('title')));
    for (const id of screens()) { const b = el('button', 'xp-card'), x = el('span', 'xp-tx'); b.type = 'button'; b.dataset.k = 'xp-' + id; b.onclick = () => show(id); x.append(el('b', '', N.get(id).name), el('small', '', t('about.' + id.slice(2)))); if (on(id)) x.append(el('i', 'xp-on', t('added'))); const l = el('span', 'xp-nm'); l.append(icon(id), x); b.append(picture(id), l); g.append(b); }
    f.append(g, el('h2', 'xp-more', t('aiTitle', { n: Object.keys(IDEAS.ideas).length })), el('p', 'xp-say', t('aiIntro')));
    for (const id in IDEAS.ideas) { const i = IDEAS.ideas[id], b = el('button', 'xp-idea'), x = el('span', 'xp-tx'); b.type = 'button'; b.dataset.k = 'xp-' + id; b.onclick = () => show(id); x.append(el('b', '', i.name[T.lang]), el('small', '', i.shows[T.lang])); b.append(icon(id), x); l.append(b); }
    f.append(l); return f;
  }
  window.Arnak.page('explore', (box) => {
    const old = document.activeElement, k = old && old.closest && old.closest('.xp') && old.dataset.k, f = el('div', 'xp'); f.append(at && here(at) ? screen(at) : at && IDEAS.ideas[at] ? idea(at) : library()); box.append(f);
    if (k) requestAnimationFrame(() => { const e = [...f.querySelectorAll('[data-k]')].find((x) => x.dataset.k === k); if (e && e.offsetWidth && document.activeElement === document.body) e.focus({ preventScroll: true }); });
  });
  /* the button in the menu always opens the library itself */
  if (nav) nav.addEventListener('click', (e) => { if (e.isTrusted && at) { at = null; again(); } }, true);
  window.ArnakExplore = { open: (id) => { at = here(id) || IDEAS.ideas[id] ? id : null; go('explore'); }, on, screen: (idea) => { const id = 'x-' + ({ mortgage: 'loan' }[idea] || idea); return here(id) ? id : null; }, name: (id) => (here(id) ? N.get(id).name : IDEAS.ideas[id] ? IDEAS.ideas[id].name[T.lang] : '') };
})();

;
/* A QR code for the address of the page, made here: an address is never sent anywhere. Bytes, error level M, up to 330 characters (ISO/IEC 18004). ArnakQR(text) → rows of true/false, or null when it is too long */
window.ArnakQR = function (text) {
  const PER = [0, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26, 30, 22, 22, 24], BLOCKS = [0, 1, 1, 1, 2, 2, 4, 4, 4, 5, 5, 5, 8, 9, 9], data = [...new TextEncoder().encode(text)];
  const raw = (v) => { let n = (16 * v + 128) * v + 64; if (v > 1) { const a = Math.floor(v / 7) + 2; n -= (25 * a - 10) * a - 55; if (v > 6) n -= 36; } return n >> 3; }, room = (v) => raw(v) - PER[v] * BLOCKS[v];
  let v = 1; while (v < PER.length && 4 + (v < 10 ? 8 : 16) + data.length * 8 > room(v) * 8) v++; if (v >= PER.length) return null;
  const size = v * 4 + 17, bits = [], put = (x, n) => { for (let i = n - 1; i >= 0; i--) bits.push((x >> i) & 1); }; put(4, 4); put(data.length, v < 10 ? 8 : 16); data.forEach((b) => put(b, 8)); put(0, Math.min(4, room(v) * 8 - bits.length)); while (bits.length % 8) bits.push(0);
  const words = []; for (let i = 0; i < bits.length; i += 8) words.push(bits.slice(i, i + 8).reduce((a, b) => a * 2 + b, 0)); for (let p = 236; words.length < room(v); p ^= 253) words.push(p);
  /* error correction: remainders over GF(256) */
  const mul = (x, y) => { let z = 0; for (let i = 7; i >= 0; i--) { z = (z << 1) ^ ((z >>> 7) * 285); z ^= ((y >>> i) & 1) * x; } return z; }, gen = Array(PER[v]).fill(0); gen[PER[v] - 1] = 1; for (let i = 0, r = 1; i < PER[v]; i++, r = mul(r, 2)) for (let j = 0; j < PER[v]; j++) gen[j] = mul(gen[j], r) ^ (gen[j + 1] || 0);
  const rest = (d) => { const r = Array(PER[v]).fill(0); for (const b of d) { const f = b ^ r.shift(); r.push(0); gen.forEach((c, i) => { r[i] ^= mul(c, f); }); } return r; }, n = BLOCKS[v], short = Math.floor(raw(v) / n), few = n - (raw(v) % n), parts = []; for (let i = 0, k = 0; i < n; i++) { const l = short - PER[v] + (i < few ? 0 : 1), d = words.slice(k, k + l); k += l; parts.push([d, rest(d)]); }
  const out = []; for (let i = 0; i <= short - PER[v]; i++) for (const [d] of parts) if (i < d.length) out.push(d[i]); for (let i = 0; i < PER[v]; i++) for (const [, e] of parts) out.push(e[i]);
  const m = Array.from({ length: size }, () => Array(size).fill(false)), fixed = Array.from({ length: size }, () => Array(size).fill(false)), set = (x, y, on) => { if (x >= 0 && y >= 0 && x < size && y < size) { m[y][x] = !!on; fixed[y][x] = true; } };
  for (let i = 0; i < size; i++) { set(6, i, i % 2 === 0); set(i, 6, i % 2 === 0); }
  for (const [cx, cy] of [[3, 3], [size - 4, 3], [3, size - 4]]) for (let y = -4; y <= 4; y++) for (let x = -4; x <= 4; x++) { const d = Math.max(Math.abs(x), Math.abs(y)); set(cx + x, cy + y, d !== 2 && d !== 4); }
  if (v > 1) { const a = Math.floor(v / 7) + 2, step = Math.ceil((size - 13) / (a * 2 - 2)) * 2, at = [6]; for (let p = size - 7; at.length < a; p -= step) at.splice(1, 0, p); at.forEach((cx, i) => at.forEach((cy, j) => { if ((!i && !j) || (!i && j === a - 1) || (i === a - 1 && !j)) return; for (let y = -2; y <= 2; y++) for (let x = -2; x <= 2; x++) set(cx + x, cy + y, Math.max(Math.abs(x), Math.abs(y)) !== 1); })); }
  { let r = 0; for (let i = 0; i < 10; i++) r = (r << 1) ^ ((r >>> 9) * 0x537); const f = r ^ 0x5412, b = (i) => (f >>> i) & 1; for (let i = 0; i <= 5; i++) set(8, i, b(i)); set(8, 7, b(6)); set(8, 8, b(7)); set(7, 8, b(8)); for (let i = 9; i < 15; i++) set(14 - i, 8, b(i)); for (let i = 0; i < 8; i++) set(size - 1 - i, 8, b(i)); for (let i = 8; i < 15; i++) set(8, size - 15 + i, b(i)); set(8, size - 8, true); }      // level M, mask 0
  if (v > 6) { let r = v; for (let i = 0; i < 12; i++) r = (r << 1) ^ ((r >>> 11) * 0x1f25); const q = (v << 12) | r; for (let i = 0; i < 18; i++) { const a = size - 11 + (i % 3), b = Math.floor(i / 3); set(a, b, (q >>> i) & 1); set(b, a, (q >>> i) & 1); } }
  let k = 0; for (let right = size - 1; right >= 1; right -= 2) { if (right === 6) right = 5; for (let w = 0; w < size; w++) for (let j = 0; j < 2; j++) { const x = right - j, y = ((right + 1) & 2) === 0 ? size - 1 - w : w; if (fixed[y][x]) continue; m[y][x] = (k < out.length * 8 && ((out[k >> 3] >>> (7 - (k & 7))) & 1) === 1) !== ((x + y) % 2 === 0); k++; } }
  return m;
};

;
/* ---------- the first dashboard of a new owner ----------
   Next steps, the parts of the net worth with what is still to be added, empty cards that say what fills them, and typing in a balance. Settings → Profile is for every owner: ui/settings/profile.js.
   Everything asks ArnakFirst.on() (core/first.js): for an owner who didn't go through the setup nothing here is shown. */
(function () {
  'use strict';
  const F = window.ArnakFirst, W = window.ArnakSetup, D = window.ArnakSample, IDEAS = window.ARNAK_IDEAS, M = window.MN, el = M.el, T = window.ArnakText, X = window.ARNAK_SETUP_TEXT[T.lang], t = (k, v = {}) => Object.keys(v).reduce((s, x) => s.replace('{' + x + '}', v[x]), X[k]); if (!F.on()) return;
  const A = window.ArnakData, R = window.ArnakRecords, phone = () => matchMedia('(max-width:640px)').matches, imports = () => window.ArnakImportUI.can(), url = (window.__BOOT || {}).url || '', btn = (cls, text, f) => { const b = el('button', cls, text); b.type = 'button'; b.onclick = f; return b; }, icon = (k, s) => { const x = document.createElement('template'); x.innerHTML = W.ico(k, s); return x.content; };

  /* ---------- small windows ---------- */
  let shut = null;
  function win(label, fill) {
    if (shut) shut(); const from = document.activeElement, w = el('div', 'mn-sheet fs-win'), bg = el('div', 'mn-sheet-bg'), p = el('div', 'mn-sheet-panel'), x = btn('mn-sheet-x', '✕', () => shut()), b = el('div', 'fs-in'), h = el('h3', '', label); w.setAttribute('role', 'dialog'); w.setAttribute('aria-modal', 'true'); w.setAttribute('aria-label', label); x.setAttribute('aria-label', t('close')); h.tabIndex = -1;
    b.append(h); p.append(x, b); w.append(bg, p); bg.onclick = () => shut(); const host = document.querySelector('.mn'), others = [...host.children].filter((e) => !e.inert); others.forEach((e) => { e.inert = true; }); const key = (e) => { if (e.key === 'Escape') { e.preventDefault(); shut(); } }; document.addEventListener('keydown', key);
    shut = () => { shut = null; document.removeEventListener('keydown', key); others.forEach((e) => { e.inert = false; }); w.remove(); if (from && from.isConnected) from.focus({ preventScroll: true }); }; host.append(w); fill(b); h.focus({ preventScroll: true }); return b;
  }
  const copy = (text, b, box) => { const all = () => { const r = document.createRange(); r.selectNodeContents(box); getSelection().removeAllRanges(); getSelection().addRange(r); b.textContent = t('selected'); }; try { navigator.clipboard.writeText(text).then(() => { b.textContent = t('copied'); }, all); } catch (e) { all(); } };
  const onPhone = () => win(t('phoneH'), (b) => { const q = window.ArnakQR(url), c = btn('mn-btn', t('copyLink'), () => copy(url, c, a)), a = el('p', '', url); a.dir = 'ltr'; a.style.wordBreak = 'break-all'; if (q) { const n = q.length, d = q.flatMap((r, y) => r.map((on, x) => (on ? `M${x} ${y}h1v1h-1z` : ''))).join(''), box = el('div', 'fs-qr'); box.innerHTML = `<svg viewBox="0 0 ${n} ${n}" role="img" aria-label="QR" shape-rendering="crispEdges"><path d="${d}" fill="#000"/></svg>`; b.append(box); } b.append(el('p', '', t('phoneS')), a, c); done('asked', 'phone'); });
  const done = (k, v) => F.set({ [k]: [...new Set([...(F.get()[k] || []), v])] });
  const sampleOnly = () => win(t('demoBar'), (b) => b.append(el('p', '', t('demoStop')), btn('mn-btn pri', t('own'), () => { shut(); mineNow(); })));

  /* ---------- a balance typed in: one row in Accounts (or Debts). The same name again brings its balance up to date ----------
     Only where the money isn't already kept in the older tabs Investments and Bank: there the Accounts tab would decide what counts. Lines of a statement (Activity) are in that tab's list too, and are no reason */
  const canType = () => A.can('append') && !F.rows('investments').length && !F.rows('bank').some((r) => !r.book), KEEP = { bank: ['bank', 'Checking'], savings: ['bank', 'Savings'], invest: ['investments', 'Brokerage'], pension: ['retirement', 'Pension'] }, letter = (i) => String.fromCharCode(65 + i), TYPED = 'typed-';
  const clean = (s) => String(s == null ? '' : s).replace(/^'/, '').trim(), same = (a, b) => clean(a).toLowerCase() === clean(b).toLowerCase();
  const list = (id, f) => { const d = window.dash.data(id); return d.status === 'ok' && d.data.length ? f(d.data, { decimal: T.read.decimal, order: T.read.order }).rows : []; }, accounts = () => list('b_accounts', R.accounts), loans = () => list('b_debts', R.debts);
  /* the balances of a part that were typed in, by their id: they can always be typed again, with another name too, until a statement takes their place */
  const typed = (k) => (canType() ? (k === 'loans' ? loans() : accounts().filter((a) => a.open)).filter((a) => a.id.startsWith(TYPED + k + '-')) : []), named = (k, name) => typed(k).find((a) => same(a.name, name)), wholly = (k) => { const l = D.on() ? [] : typed(k); return l.length > 0 && l.length === (k === 'loans' ? loans().length : F.count(k)); };
  async function keep(k, name, v, known) {
    const debt = k === 'loans', tab = debt ? 'Debts' : 'Accounts', rows = await A.read(tab + '!A:Z'), head = rows[0] || [], at = (n) => R.column(head, n), today = window.$today(), money = debt ? 'Balance' : 'Value', id = debt ? 'ID' : 'Account ID'; if ([id, 'Name', 'Currency', money, 'As of'].some((n) => at(n) < 0)) throw new Error('headings of ' + tab);
    const back = (r) => /^same as /i.test(clean(r[at('Note')])) && !debt && accounts().some((a) => a.open && same(a.id, r[at(id)]));          // closed, and counted again since the statement that took its place was undone
    const row = rows.findIndex((r, i) => i && (known ? same(r[at(id)], known) : clean(r[at(id)]).startsWith(TYPED + k + '-') && same(r[at('Name')], name)) && (!/closed|no|paid/i.test(r[at('Status')] || '') || back(r)));
    if (known && row < 1) throw Object.assign(new Error('the account is gone'), { gone: true }); if (row > 0) { if (!same(rows[row][at('Name')], name)) await A.write(`${tab}!${letter(at('Name'))}${row + 1}`, [["'" + name]]); await A.write(`${tab}!${letter(at(money))}${row + 1}`, [[v]]); await A.write(`${tab}!${letter(at('As of'))}${row + 1}`, [[today]]); if (back(rows[row])) { await A.write(`${tab}!${letter(at('Status'))}${row + 1}`, [['Open']]); await A.write(`${tab}!${letter(at('Note'))}${row + 1}`, [['']]); } }
    else {
      const used = new Set(rows.slice(1).map((r) => clean(r[at(id)]).toLowerCase())); let n = 1; while (used.has(TYPED + k + '-' + n)) n++; /* two devices may add one at the same moment */ const mark = TYPED + k + '-' + n + '-' + Math.random().toString(36).slice(2, 6); const out = Array(head.length).fill(''), put = (c, x) => { if (at(c) >= 0) out[at(c)] = x; };
      put(id, mark); put('Name', "'" + name); put('Currency', T.currency); put('Status', 'Open'); put(money, v); put('As of', today); if (debt) put('Type', 'loan'); else { put('Type', KEEP[k][1]); put('Group', KEEP[k][0]); put('Detail', 'value'); }
      await A.append(`${tab}!A:${letter(head.length - 1)}`, [out]);
    }
    A.refresh(debt ? 'b_debts' : 'b_accounts');
  }
  function type(k, change) {
    if (D.on()) { sampleOnly(); return; } const kinds = ['bank', 'savings', 'invest', 'pension', 'loans'], mine = kinds.filter((x) => F.track().includes(x)), opts = mine.length ? [...new Set([...mine, ...(k ? [k] : [])])] : kinds; k = opts.includes(k) ? k : opts[0];
    win(t('manH'), (b) => {
      const f = el('form', 'fs-in'), s = el('select'), n = el('input'), v = el('input'), lab = (text, e) => { const l = el('label', '', text); l.append(e); return l; }, bal = lab('', v), note = el('p'), err = el('p', 'fs-err'), go = el('button', 'mn-btn pri', t('save')); f.style.padding = 0; f.style.overflow = 'visible'; f.noValidate = true; err.setAttribute('role', 'alert'); go.type = 'submit'; for (const x of opts) s.add(new Option(t(x), x, false, x === k)); n.maxLength = 60; n.dir = 'auto'; n.autocomplete = v.autocomplete = 'off'; v.inputMode = 'decimal'; v.dir = 'ltr'; let own = false, known = null;
      /* changing one that is there: which one, if there are several, or one more */
      const first = k, l = change ? typed(k) : [], which = el('select'), some = lab(t(k), which); if (l.length) { l.forEach((a) => which.add(new Option(a.name, a.id))); which.add(new Option(t('add'), '')); } const choose = () => { known = s.value === first ? l.find((a) => a.id === which.value) || null : null; own = !!known; some.hidden = !l.length || s.value !== first; if (known) n.value = known.name; paint(); };
      const paint = () => { if (!own) n.value = X.dName[s.value]; bal.firstChild.data = t(s.value === 'loans' ? 'owed' : 'bal') + ' (' + ((is) => (is && is.currency !== T.currency ? is.currency : T.sign.trim()))(known || named(s.value, n.value)) + ')'; note.textContent = !known && named(s.value, n.value) ? t('update') : ''; note.hidden = !note.textContent; }; bal.prepend(document.createTextNode('')); s.onchange = which.onchange = choose; n.oninput = () => { own = true; paint(); }; choose();
      f.append(lab(t('kind'), s), some, lab(t('accName'), n), bal, note, err, go); b.append(f); setTimeout(() => v.focus(), 0);
      f.onsubmit = async (e) => { e.preventDefault(); if (go.disabled) return; err.textContent = ''; const name = n.value.trim(); let x = /\p{L}{2,}/u.test(v.value) ? null : window.mnMoney(v.value); const other = known && named(s.value, name); if (!name || (other && other.id !== known.id)) { err.textContent = t(name ? 'nameUsed' : 'badName'); n.focus(); return; } if (x == null || !isFinite(x)) { err.textContent = t('bad'); v.focus(); return; } if (s.value === 'loans') x = Math.abs(x); go.disabled = true; go.textContent = t('wait'); try { await keep(s.value, name, x, known && known.id); if (shut && f.isConnected) shut(); } catch (z) { console.warn('[arnak] balance', z); err.textContent = t(z.gone ? 'gone' : 'readBad'); go.disabled = false; go.textContent = t('save'); } };
    });
  }
  /* later a file brings the same account with its movements. The same money must not be counted twice, so the owner is asked once, and the typed one is closed */
  const twice = () => F.twice()[0] || null;
  function question() {
    const q = twice(); if (!q) return null; const [a, b] = q, c = el('section', 'mn-card fs-steps fs-twice'), g = el('div', 'mn-btns'); g.style.marginTop = '12px'; const err = el('p', 'fs-err'); err.setAttribute('role', 'alert');
    g.append(btn('mn-btn pri', t('same', { x: a.name + ' = ' + b.name }), async (e) => { const go = e.currentTarget; go.disabled = true; try { const rows = await A.read('Accounts!A:Z'), at = (n) => R.column(rows[0], n), i = rows.findIndex((r) => same(r[at('Account ID')], a.id)); if (i < 1) throw new Error('row'); const j = rows.findIndex((r) => same(r[at('Account ID')], b.id)), put = (r, h) => String((rows[r] || [])[at(h)] ?? ''); if (j > 0 && ['Value', 'As of'].every((h) => at(h) >= 0) && put(i, 'Value') && a.currency === b.currency && !(put(j, 'Value') && b.date && !(a.date >= b.date))) for (const h of ['As of', 'Value']) await A.write('Accounts!' + letter(at(h)) + (j + 1), [[put(i, h)]]);          // the balance that was typed goes along, unless the other one is newer; of the same day, what was typed is the correction. The day first: a second try after a failure still sees what is missing
      if (at('Note') >= 0) for (let r = 1; r < rows.length; r++) if (r !== i && same(rows[r][at('Note')], 'same as ' + b.id)) await A.write('Accounts!' + letter(at('Note')) + (r + 1), [['']]);          // an older balance of it: only the last one may come back
      if (at('Note') >= 0) await A.write('Accounts!' + letter(at('Note')) + (i + 1), [['same as ' + b.id]]); await A.write('Accounts!' + letter(at('Status')) + (i + 1), [['Closed']]); A.refresh('b_accounts'); } catch (z) { err.textContent = t('readBad'); go.disabled = false; } }), btn('mn-btn', t('other'), () => { done('other', a.id + '|' + b.id); redraw(); }));
    const h = el('div', 'mn-ct', t('sameH')); h.style.color = 'var(--fg)'; c.append(h, el('p', 'mn-sub', t('sameS')), g, err); return c;
  }

  /* ---------- next steps ---------- */
  const PURPOSE = { bank: 'bank', cards: 'bank', invest: 'investments', savings: 'bank', pension: 'retirement' };
  const add = (k) => { if (D.on()) sampleOnly(); else if (['bank', 'cards', 'invest'].includes(k) && imports()) window.ArnakImportUI.enter(PURPOSE[k]); else if (canType() && k !== 'cards') type(k); else if (PURPOSE[k] && imports()) window.ArnakImportUI.enter(PURPOSE[k]); else window.ArnakSettingsUI.open('data'); };
  const NAME = { bank: 'nBank', cards: 'nCards', invest: 'nInvest', savings: 'nSavings', pension: 'nPension', loans: 'nLoans' };
  function steps() {
    if (window.__TOUR || D.on() || F.waiting('holdings', 'transactions', 'income', 'bank', 'debts')) return []; const s = F.get(), p = new Map(F.parts().map((x) => [x.k, x])), out = [], filed = (k) => F.count(k) > (imports() ? accounts().filter((a) => a.open && a.id.startsWith(TYPED + k + '-')).length : 0), ok = { invest: () => filed('invest') || F.waits('invest'), bank: () => filed('bank') || F.waits('bank') || F.income() || F.rows('bank').length > 0, cards: () => F.buys() || F.waits('cards') }, has = (k) => (ok[k] ? ok[k]() : (p.get(k) || {}).value != null || F.waits(k));
    if (s.stepsOff) return []; if (!F.track().length) out.push({ k: 'empty', c: '#8d8596', label: t('nTrack'), go: () => window.ArnakSettingsUI.open('track') });
    for (const k of F.track()) if (NAME[k] && (k !== 'cards' || imports())) { const mine = typed(k).length > 0, ok = has(k); out.push({ k, c: W.KIND[k], label: t(NAME[k]), ok, again: ok && mine, go: () => (ok && mine ? type(k, true) : add(k)) }); }
    if (url && !phone()) out.push({ k: 'phone', c: '#8d8596', label: t('nPhone'), ok: (s.asked || []).includes('phone'), go: onPhone });
    for (const i of (s.ideas || []).filter((x) => IDEAS[x])) { const E = window.ArnakExplore, x = E.screen(i); out.push({ k: i, c: '#7b5a95', ai: !x, label: t('nIdea', { x: IDEAS[i].name[T.lang] }), ok: x ? E.on(x) : (s.asked || []).includes(i), go: () => E.open(x || i) }); } return out.every((x) => x.ok) ? [] : out;
  }
  function card() {
    const l = steps(); if (!l.length) return null; const c = el('section', 'mn-card fs-steps'), h = el('div', 'mn-ct', t('steps')), g = el('div', 'fs-tix'); c.setAttribute('aria-label', t('steps')); h.append(btn('fs-btn', t('hideSteps'), () => { F.set({ stepsOff: true }); redraw(); }));
    for (const x of l) { const b = btn('fs-tk' + (x.ai ? ' ai' : ''), '', x.go), e = el('em'); b.dataset.step = x.k; b.style.setProperty('--c', x.c); b.disabled = !!x.ok && !x.again; e.append(icon(x.ok ? 'check' : 'plus', 15)); b.append(icon(x.k, 20), e, el('span', '', x.label)); if (x.ok) b.setAttribute('aria-label', x.label + ', ' + t('done')); g.append(b); } c.append(h, g); return c;
  }

  /* ---------- the net worth and its parts ---------- */
  const sums = () => { const p = F.parts(), n = p.filter((x) => x.value != null).length; return { p, n, part: n > 0 && n < p.length }; }, title = () => (sums().part ? t('nwSo') : $t('common.netWorth')), count = () => { const s = sums(); return s.part ? t('of', { a: s.n, b: s.p.length }) : !s.n && s.p.length ? t('worth0') : ''; };
  const PAGE = { bank: 'bank', savings: 'bank', cards: 'bank', invest: 'stocks', pension: 'pension' };
  function parts(go) {
    const { p, n } = sums(), f = document.createDocumentFragment(), bar = el('div', 'fs-mix' + (n ? '' : ' ghost')), box = el('div', 'fs-parts'); bar.setAttribute('aria-hidden', 'true'); if (!p.length) return f;
    for (const x of p) { if (!n || x.value > 0) { const i = el('i'); i.style.flex = String(n ? x.value : 1); i.style.background = W.KIND[x.k]; bar.append(i); } const r = el('div', 'fs-part'), d = el('i'); d.style.background = W.KIND[x.k]; r.dataset.k = x.k; r.append(d, el('span', '', t(x.k))); if (x.value != null) { const b = el('b', 'n mn-amt', M.ils(x.value)); r.append(b); if (go && /^(bank|invest)$/.test(x.k) ? wholly(x.k) : !D.on() && typed(x.k).length) { r.classList.add('fs-tapped'); r.tabIndex = 0; r.setAttribute('role', 'button'); r.setAttribute('aria-haspopup', 'dialog'); r.onclick = () => type(x.k, true); r.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); type(x.k, true); } }; } else if (go && PAGE[x.k]) { r.classList.add('fs-tapped'); r.onclick = () => go(PAGE[x.k]); } } else if (x.got) r.append(el('b', 'n', '—')); else { const b = btn('fs-add', t('add'), () => add(x.k)); b.setAttribute('aria-label', t('add') + ': ' + t(x.k)); r.append(b); } box.append(r); }
    f.append(bar, box); return f;
  }
  window.dash.draw('s_mix', (box) => { box.replaceChildren(); if (!F.waiting('holdings', 'debts')) box.append(parts()); });
  const none = (text, k) => { const d = el('div', 'fs-none'); d.append(el('p', '', text)); if (k && imports() && !D.on()) d.append(btn('mn-btn', t(NAME[k]), () => add(k))); return d; }, $id = (x) => document.getElementById(x);
  /* after everything was drawn: what the cards of the Summary say when nothing has come yet */
  const form = () => F.off().join() + F.parts().length + F.moves(); let shape = form();
  function dress() {
    if (F.waiting('holdings', 'transactions', 'income', 'bank', 'debts')) return; const s = $id('summary'), w = $id('s-worth'); if (!s || !w) return;
    const now = form(); if (now !== shape && !window.mnPageGrid.editing()) { shape = now; window.mnPageGrid.again('summary'); }
    { const h = w.querySelector('.mn-ct'); h.textContent = title(); const c = count(); if (c) h.append(el('span', 'fs-n', c)); } { const v = w.querySelector('.sv-v .n'); if (!sums().n) v.textContent = '—'; }
    const chip = (id, text) => { const v = $id(id).querySelector('.sv-vs'); if (v) { v.children[0].textContent = text; v.children[1].textContent = ''; } }; if (!F.income()) chip('s-inc', t('noInc')); if (!F.buys() && !F.rows('bank').length) chip('s-exp', t('noExp'));
    if (!F.moves()) { $id('s-flow').querySelector('.mn-bars').replaceChildren(none(t('noFlow'))); $id('s-flow').querySelector('.sv-top').style.display = 'none'; } else $id('s-flow').querySelector('.sv-top').style.display = '';
    { const l = $id('s-rec').querySelector('.sv-list'); if (!F.buys()) l.replaceChildren(none(t('noBuy'), 'cards')); $id('s-all').style.display = F.buys() ? '' : 'none'; }
    const old = s.querySelectorAll(':scope>.fs-steps'), fresh = phone() ? [] : [question(), card()].filter(Boolean), text = (l) => l.map((e) => e.textContent + [...e.querySelectorAll('button')].map((b) => +b.disabled + (b.getAttribute('aria-label') || '')).join('')).join('|'); if (text([...old]) !== text(fresh)) { old.forEach((e) => e.remove()); s.prepend(...fresh); }
  }
  window.dash.onData(dress); const redraw = () => { window.dash.setParams({}); };
  window.ArnakFirstUI = { title, count, parts, none, steps: () => { const f = document.createDocumentFragment(); f.append(...[question(), card()].filter(Boolean)); return f; }, type, add };

  /* ---------- sample data: a line that never goes away while it is shown ---------- */
  const line = el('div', 'fs-bar'); line.setAttribute('role', 'status'); line.append(el('span', '', t('demoBar')), btn('', t('own'), () => mineNow())); if (D.on()) document.querySelector('.mn-main').prepend(line);
  D.onStop(() => { line.remove(); });
  /* from the tour the setup goes on; after the setup the owner's own Sheet takes the place of the sample */
  function mineNow() {
    if (!window.__TOUR) { D.stop(); return; } let w = null; const a = window.__TOUR;
    w = W.open({ mode: 'new', was: { ...a, step: 0 }, step: 1, tour: async () => w.close(), save: (p) => { window.__CALL('apiPrefs', { setup: p }, false).catch(() => {}); }, finish: async (x, start) => { await window.__SETUP(x, start); w.again(url); } });
  }
  { const enter = window.ArnakImportUI.enter; window.ArnakImportUI.enter = (p) => (D.on() ? sampleOnly() : enter(p)); const K = window.ArnakSettingsUI.kit.pages.imp; if (K) { const fill = K.fill; K.fill = (b, again) => { if (D.on()) b.append(el('p', 'st-info', t('demoStop'))); else fill(b, again); }; } }

  /* ---------- a name isn't needed ---------- */
  window.ArnakProfile.called();

  /* ---------- what was chosen as the way to start, once the setup has closed ---------- */
  const start = F.get().start; if (!window.__TOUR && (start === 'import' || start === 'manual' || start === 'empty')) { F.set({ start: null }); if (start !== 'empty') { const go = setInterval(() => { if (document.getElementById('arnak-setup') || F.waiting('holdings', 'b_accounts')) return; clearInterval(go); const l = F.track(), first = ['bank', 'cards', 'invest'].find((k) => l.includes(k)); if (start === 'import' && imports()) window.ArnakImportUI.enter(PURPOSE[first] || ''); else type(); }, 150); } }
})();
