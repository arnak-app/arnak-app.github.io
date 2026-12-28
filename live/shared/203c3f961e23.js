/* Data for ideas: an own tab of the Sheet, sums. `node tools/ideas.mjs add ID` puts it in app/personal/extra.js once, above the ideas that use it. It never writes to the Sheet. */
window.My = (function () {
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
Object.assign(window.My, (function () {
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
  const unread = (box, ...tabs) => { const l = tabs.map((t) => [t, ((window.mnUnread || {})[t] || []).length]).filter((x) => x[1]); rows(box, l.map(([t, n]) => ({ name: window.My.words({ en: {}, he: { Transactions: 'עסקאות', Income: 'הכנסות', Bank: 'תנועות בנק' } })[t] || t, icon: 'warn', value: window.$t('data.rowsNotRead', { n }), tone: 'warn' }))); return l.length; };
  /* n payments left out for lack of an exchange rate (My.lost): the chip of each total they belong to, and with a card also a line that says so */
  const partial = (n, box) => { if (!n) return null; if (box) rows(box, [{ name: window.$t(window.mnBillsOpen().length || window.mnLost('spending', (x) => x.why === 'unread').length ? 'common.partialCount' : 'common.partialNoRate', { n }), icon: 'warn' }]); return { text: window.$t('common.partial'), tone: 'warn' }; };
  return { page, open, figure, progress, rows, legend, bars, stack, area, table, form, empty, unread, partial, icon, chip, COLORS, ICONS };
})());

/* Spending in your own groups: this month beside a usual month, what is in each group, and lines through the year. Uses shared.js and look.js.
   In pages of settings.js: { id: 'my-months', name: '…', icon: '<path d="M4 11l8-7 8 7v9H4z"></path><path d="M10 20v-6h4v6"></path>', glow: '124,108,240' }
   Fits: household, vehicle, health, pets, giving, studies. The groups and "everything else" add up to the spending on the Summary. */
(function () {
  const PAGE = 'my-months';
  /* a payment belongs to the first group that fits. categories: as stored in the Sheet, in English. shops: words in a shop's name. bank: words in a payment from a bank account (rent, a loan, electricity). list: 'name' or 'category' */
  const GROUPS = [
    { name: { en: 'Fixed costs', he: 'הוצאות קבועות' }, categories: ['Subscriptions', 'Bills'], bank: /aspen court|student loan|rocky peak power/i, list: 'name', color: '#4FA3FF' },
  ];
  const REST = { name: { en: 'Changing costs', he: 'הוצאות משתנות' }, list: 'category', color: '#EE5F1E' };          // every other payment. null: not shown, for a page about one subject only
  /* lines through the year, each with its own words: a payment may be in one of these and in a group too */
  const YEAR = [{ name: { en: 'Groceries', he: 'קניות בסופר' }, shops: /greenleaf market|corner pantry|prairie foods co-op/i, color: '#EE5F1E' }, { name: { en: 'Energy', he: 'חשמל וגז' }, bank: /rocky peak power/i, color: '#E0A92E' }];
  const ICONS = [[/rent|mortgage/i, 'home'], [/power|electric|energy|gas co/i, 'energy'], [/water/i, 'water'], [/internet|fiber|mobile|phone/i, 'net'], [/loan/i, 'loan']];          // bank lines have no category: their picture by a word
  const W = My.words({
    en: { month: (m) => 'Spending in ' + m, usual: 'Usual month', so: 'so far', none: 'No payments yet', say: 'by month, last 12 months' },
    he: { month: (m) => 'הוצאות ב' + m, usual: 'חודש טיפוסי', so: 'עד כה', none: 'אין עדיין תשלומים', say: 'לפי חודש, 12 החודשים האחרונים' },
  });
  /* card: a purchase, with a category. bank: it left a bank account. A payment of an imported bank account is both */
  const fits = (g, x) => (x.card && ((g.categories || []).includes(x.category) || !!(g.shops && g.shops.test(x.name)))) || !!(x.bank && g.bank && g.bank.test(x.name));
  function work(transactions, income, bank, now) {
    const F = window.mnFlows(transactions, income, bank), H = window.MNH;          // what counts as spending is decided there, once
    const files = new Set(bank.filter((b) => b.book).map((b) => b.row));
    const all = [...F.cards.map((t) => ({ card: true, bank: !!t.book && files.has(t.row), date: t.date, name: t.merchant, category: t.category || 'Other', amount: t.amount })), ...F.direct.map((b) => ({ card: false, bank: true, date: String(b.date), name: b.what, category: 'Bank', amount: b.amount }))];
    const lost = My.lost().map((x) => ({ card: true, bank: !x.card, date: x.date, name: x.what, category: x.category })), gone = (is, m) => lost.filter((x) => x.month === m && is(x)).length;          // without an exchange rate: in no total, so the total is marked
    for (const x of [...all, ...lost]) { x.month = x.date.slice(0, 7); const i = GROUPS.findIndex((g) => fits(g, x)); x.group = i < 0 ? REST : GROUPS[i]; }
    /* a month counts when its records are complete: after the first month of cards and of bank lines, and with purchases and bank lines in it. Another month is unknown, not 0 */
    const first = (rows) => rows.map((r) => String(r.date).slice(0, 7)).sort()[0] || '', start = [first(transactions), first(bank)].sort().pop(), moved = new Set(bank.map((r) => String(r.date).slice(0, 7))), known = (m) => m > start && all.some((x) => x.card && x.month === m) && (!bank.length || moved.has(m));
    const back = (n) => Array.from({ length: n }, (_, i) => H.shift(now, i + 1 - n)), total = (is, m) => My.sum(all.filter((x) => x.month === m && is(x)));
    const usual = (is, f) => { const v = back(7).slice(0, 6).filter((m) => known(m) && !gone(is, m)).map(f).filter((x) => x != null).sort((a, b) => a - b), k = v.length >> 1; return v.length < 3 ? null : v.length % 2 ? v[k] : My.cents((v[k - 1] + v[k]) / 2); };
    const inside = (g) => { const o = {}; for (const x of all) if (x.group === g && x.month === now) { const k = x[g.list || 'name'] || 'Other', r = (o[k] = o[k] || { name: k, category: x.category, date: x.date, bank: x.bank, count: 0, amount: 0 }); r.count++; r.amount = My.cents(r.amount + x.amount); if (x.date > r.date) r.date = x.date; } return Object.values(o).sort((a, b) => b.amount - a.amount); };
    return {
      groups: [...GROUPS, ...(REST ? [REST] : [])].map((g) => { const is = (x) => x.group === g; return { ...g, now: total(is, now), lost: gone(is, now), usual: usual(is, (m) => total(is, m)), rows: inside(g) }; }),
      years: YEAR.map((g) => { const is = (x) => fits(g, x), of = (m) => (all.some((x) => x.month === m && is(x)) ? total(is, m) : null); return { ...g, usual: usual(is, of), months: back(12).map((m) => ({ month: m, lost: gone(is, m), amount: known(m) || m === now ? of(m) : null })) }; }),          // no such payment: '—', because a bill that wasn't recorded looks the same
    };
  }
  Arnak.page(PAGE, (box, M, data) => {
    const d = ['transactions', 'income', 'bank'].map(data); if (!My.ready(...d)) return; const now = window.MNH.thisMonth(), r = work(...d.map((x) => x.data), now), name = $d({ month: 'long', timeZone: 'UTC' }).format(new Date(now + '-01T00:00:00Z'));
    const P = My.page(box), sum = (k) => (r.groups.some((g) => g[k] == null) ? null : My.cents(r.groups.reduce((s, g) => s + g[k], 0))), beside = (v) => W.usual + ' ' + M.ils(v), share = (g) => (g.usual ? g.now / g.usual : null), cat = (c) => window.ArnakText.cats[c] || c;
    const main = { label: W.month(name), value: M.ils(sum('now')), chip: My.partial(sum('lost')), note: beside(r.groups.length > 1 && r.groups.some((g) => g.usual == null) ? null : sum('usual')), mix: r.groups.map((g) => ({ value: g.now, color: g.color })) };
    P.figures([main, ...(r.groups.length > 1 ? r.groups.map((g) => ({ label: My.say(g.name), value: M.ils(g.now), chip: My.partial(g.lost), note: beside(g.usual), share: share(g), color: g.color })) : [])]);
    for (const g of r.groups) {
      const c = P.card(My.say(g.name)); if (g === r.groups[0]) { My.unread(c, 'Transactions', 'Income', 'Bank'); My.partial(sum('lost'), c); } if (!g.rows.length) My.empty(c, W.none); const top = g.rows.length ? g.rows[0].amount : 0;
      My.rows(c, g.rows.map((x) => (g.list === 'category' ? { name: cat(x.name), icon: x.name === 'Bank' ? 'loan' : x.name, bar: x.amount / top, value: M.ils(x.amount), note: g.now > 0 ? Math.round((x.amount / g.now) * 100) + '%' : '' } : { name: x.name, sub: [x.category === 'Bank' ? '' : cat(x.category), M.dayShort(x.date)], icon: (x.bank && (ICONS.find(([w]) => w.test(x.name)) || [])[1]) || (x.category === 'Bank' ? 'coin' : x.category), iconText: x.name, value: M.ils(x.amount, true) })), 5);
    }
    for (const y of r.years) { const c = P.card(My.say(y.name)); My.figure(c, { value: M.ils(y.months[11].amount), chip: My.partial(y.months[11].lost), note: [name + ' ' + W.so, beside(y.usual)] }); My.bars(c, y.months.map((m) => ({ label: M.monShort(m.month), title: M.monShort(m.month) + ' ' + m.month.slice(0, 4) + (m.lost ? ' · ' + My.partial(m.lost).text : ''), value: m.amount })), { usual: y.usual, color: y.color, say: My.say(y.name) + ' ' + W.say }); }
  });
})();

/* A loan or a mortgage: balance, end, interest against principal, the bank's own schedule beside it, and what an extra payment would change. Uses shared.js and look.js and two tabs of your own.
   In pages of settings.js: { id: 'my-loan', name: '…', icon: '<path d="M4 11l8-7 8 7v9H4z"></path><path d="M9.5 16h5M12 13.5v5"></path>', glow: '79,163,255' }
   Changes no total: the balance in net worth stays the one of the Debts tab. Only equal monthly payments are calculated; a part with anything missing or another method is named and left out. */
(function () {
  const LOAN = { id: 'my-loan', tab: 'My mortgage', bank: 'My bank schedule', debt: '' };          // debt: the ID of this loan in the Debts tab, to compare its balance. '' = don't compare
  const W = My.words({
    en: { type: (t) => t, balance: 'Still to pay', end: 'Last payment', month: 'a month', interest: 'Interest', principal: 'Principal', left: 'Interest to the end', today: 'at today’s rates', years: 'Principal and interest by year', parts: 'Parts of the loan', extra: 'If you pay extra', amount: 'Amount', part: 'Part', from: 'Month', how: 'How often', once: 'Once', monthly: 'Monthly', ends: 'Ends', was: 'was', earlier: (n) => n + (n === 1 ? ' month sooner' : ' months sooner'), less: 'Less interest', now: 'As it is', withx: 'With the extra payment', check: 'Beside the bank’s schedule', same: 'Matches', diff: 'Differs', nobank: 'No schedule from the bank', missing: 'missing', unread: 'can’t be read', method: 'method not calculated', bankSays: 'bank', debts: 'Balance in the Debts tab', partial: 'Partial', none: (t) => 'No tab named ' + t, columns: 'Columns missing', year: 'Year', byYear: 'Year by year' },
    he: { type: (t) => ({ fixed: 'קבועה', variable: 'משתנה', linked: 'צמודה', 'index-linked': 'צמודה', prime: 'פריים' }[t.toLowerCase()] || t), balance: 'יתרה לסילוק', end: 'מועד התשלום האחרון', month: 'לחודש', interest: 'ריבית', principal: 'קרן', left: 'ריבית שנותרה לתשלום', today: 'לפי הריבית הנוכחית', years: 'קרן וריבית לפי שנה', parts: 'מסלולים', extra: 'פירעון מוקדם חלקי', amount: 'סכום', part: 'מסלול', from: 'חודש', how: 'תדירות', once: 'חד־פעמי', monthly: 'כל חודש', ends: 'סיום', was: 'במקום', earlier: (n) => (n === 1 ? 'חודש אחד מוקדם יותר' : n + ' חודשים מוקדם יותר'), less: 'חיסכון בריבית', now: 'ללא שינוי', withx: 'עם הפירעון המוקדם', check: 'השוואה ללוח הסילוקין של הבנק', same: 'תואם', diff: 'לא תואם', nobank: 'אין לוח סילוקין מהבנק', missing: 'חסר', unread: 'לא ניתן לקרוא', method: 'שיטת החזר שאינה מחושבת כאן', bankSays: 'בבנק', debts: 'היתרה הרשומה בארנק', partial: 'חלקי', none: () => 'עדיין לא נוספו נתונים', field: { Balance: 'יתרה', 'As of': 'נכון ליום', Rate: 'ריבית', Ends: 'מועד סיום', Method: 'שיטת החזר' }, columns: 'חסרות עמודות', year: 'שנה', byYear: 'לפי שנה' },
  });
  const tab = My.tab(LOAN.tab, { Part: 'text', Balance: 'amount', 'As of': 'date', Rate: 'number', Type: 'text', 'Linked to': 'text', Ends: 'date', Method: 'text' }), bank = My.tab(LOAN.bank, { Year: 'number', Part: 'text', Interest: 'amount', Principal: 'amount' });
  const cents = My.cents, idx = (m) => +m.slice(0, 4) * 12 + +m.slice(5, 7) - 1, ym = (i) => Math.floor(i / 12) + '-' + String((i % 12) + 1).padStart(2, '0'), total = (l, f) => cents(l.reduce((a, x) => a + f(x), 0)), fixed = (p) => /^fixed$/i.test(p.Type || '');
  /* equal monthly payments, every month rounded to cents, the last one takes the rest. extra: { amount, at, monthly }: paid with that month's payment, the payment stays */
  function schedule(p, extra) {
    const start = idx(p['As of']) + 1, n = idx(p.Ends) - start + 1, r = p.Rate / 1200, pay = cents(r ? (p.Balance * r) / (1 - Math.pow(1 + r, -n)) : p.Balance / n), years = {}, left = {}; let b = p.Balance, interest = 0, k = 0;
    for (; k < n && b > 0; k++) {
      const t = cents(b * r); let q = k === n - 1 ? b : Math.min(b, cents(pay - t)); if (extra && (extra.monthly ? start + k >= extra.at : start + k === extra.at)) q = Math.min(b, cents(q + extra.amount));
      const y = Math.floor((start + k) / 12), a = (years[y] = years[y] || [0, 0]); a[0] = cents(a[0] + t); a[1] = cents(a[1] + q); interest = cents(interest + t); b = cents(b - q); left[y] = b;
    }
    return { pay, months: k, start, end: ym(start + k - 1), interest, years, left };
  }
  /* what stops a part from having a schedule */
  function gaps(p) {
    const g = ['Balance', 'As of', 'Rate', 'Ends', 'Method'].filter((c) => p[c] == null).map((c) => ((W.field || {})[c] || c) + ' ' + (p.bad.includes(c) ? W.unread : W.missing)); if (p.Method != null && !/^equal (monthly )?payments?$/i.test(p.Method)) g.push(W.method);
    if (!g.length && (p.Balance <= 0 || p.Rate < 0 || idx(p.Ends) <= idx(p['As of']))) g.push(W.unread); return g;
  }
  /* the bank's years beside ours, for the calendar years our schedule covers from January. A dollar of rounding is the same */
  function compare(p, s, rows) {
    const l = rows.filter((x) => My.same(x.Part || '', p.Part || '') && x.Year * 12 >= s.start); if (!l.length || l.some((x) => x.Interest == null || x.Principal == null)) return null;
    const v = l.map((x) => ({ i: x.Interest, p: x.Principal, our: s.years[x.Year] || [0, 0] })); return { same: v.every((x) => Math.abs(x.i - x.our[0]) < 1 && Math.abs(x.p - x.our[1]) < 1), bank: total(v, (x) => x.i), our: total(v, (x) => x.our[0]) };
  }
  Arnak.page(LOAN.id, (box, M, data) => {
    const t = tab(), bk = bank(); if (t.status === 'loading' || bk.status === 'loading') return; const P = My.page(box);
    if (t.status !== 'ok') { My.empty(P.card(W.parts, 6), t.missing.length ? W.columns + ': ' + t.missing.join(', ') : t.status === 'none' ? W.none(LOAN.tab) : W.unread); return; }
    const month = (m) => $d({ month: 'short', year: 'numeric', timeZone: 'UTC' }).format(new Date(m + '-01T00:00:00Z')), parts = t.rows.map((p, n) => { const g = gaps(p), s = g.length ? null : schedule(p); return { p, g, s, name: p.Part || W.part + ' ' + (n + 1), c: s && compare(p, s, bk.rows) }; });
    const on = parts.filter((x) => x.s), partial = on.length < parts.length && { text: W.partial, tone: 'warn' }, known = parts.filter((x) => x.p.Balance != null), balance = known.length ? total(known, (x) => x.p.Balance) : null, last = on.length ? on.map((x) => x.s.end).sort().pop() : null, dates = [...new Set(known.map((x) => x.p['As of']))];
    const years = [...new Set(on.flatMap((x) => Object.keys(x.s.years)))].sort().map((year) => { const of = (k) => total(on, (x) => (x.s.years[year] || [0, 0])[k]); return { year, i: of(0), p: of(1) }; });
    P.figures([{ label: W.balance, value: M.ils(balance), note: dates.length === 1 && dates[0] ? M.dayHe(dates[0]) : '', chip: known.length < parts.length && partial, mix: known.length > 1 ? known.map((x) => ({ value: x.p.Balance })) : null },
      { label: W.end, value: last ? month(last) : '—', note: on.length ? M.ils(total(on, (x) => x.s.pay), true) + ' ' + W.month : '', chip: partial }, { label: W.left, value: M.ils(on.length ? total(on, (x) => x.s.interest) : null), note: on.every((x) => fixed(x.p)) ? '' : W.today, chip: partial }]);

    if (on.length) {
            My.stack(P.card(W.years, 4), [{ name: W.principal, color: '#4FA3FF' }, { name: W.interest, color: '#EE5F1E' }], years.map((y) => ({ label: y.year, values: [y.p, y.i] })), { every: innerWidth > 640 ? 3 : 5 });
    }
    const side = P.column(on.length ? 2 : 6); My.rows(side.card(W.parts), parts.map(({ p, g, s, name }, i) => ({ name, color: known.length > 1 ? My.COLORS[known.findIndex((x) => x.p === p)] || '#5A5D63' : '', icon: known.length > 1 ? '' : 'loan', sub: s ? [p.Rate.toFixed(2) + '% ' + W.type(p.Type || ''), W.ends + ' ' + month(p.Ends.slice(0, 7))] : g, value: M.ils(p.Balance), note: s ? M.ils(s.pay, true) + ' ' + W.month : W.partial, noteTone: s ? '' : 'warn' })));

    const debt = LOAN.debt && data('debts'), has = debt && debt.status === 'ok' ? debt.data.find((x) => x.id === LOAN.debt) : null, off = debt && debt.status === 'ok' && (!has || has.balance == null || Math.abs(has.balance - balance) >= 0.01);
    My.rows(side.card(W.check), [...on.map(({ c, name }) => ({ name, icon: c && c.same ? 'check' : 'warn', sub: c ? [W.interest + ' ' + M.ils(c.our), W.bankSays + ' ' + M.ils(c.bank)] : W.nobank, value: !c ? '—' : c.same ? W.same : W.diff, tone: !c ? 'soft' : c.same ? 'good' : 'warn', note: c && !c.same ? M.ils(Math.abs(cents(c.our - c.bank))) : '' })), ...(off ? [{ name: W.debts, icon: 'warn', value: M.ils(has && has.balance), tone: 'warn' }] : [])]);
    if (on.length) {
      const c = P.card(W.extra, 4); My.form(c, LOAN.id, [{ id: 'amount', label: W.amount, type: 'amount', value: '10,000' }, ...(on.length > 1 ? [{ id: 'part', label: W.part, type: 'choice', value: on[0].name, options: on.map((x) => ({ value: x.name, name: x.name })) }] : []), { id: 'from', label: W.from, type: 'month', value: ym(on[0].s.start) }, { id: 'how', label: W.how, type: 'choice', value: 'once', options: [{ value: 'once', name: W.once }, { value: 'monthly', name: W.monthly }] }], (v, out) => {
        const x = on.find((q) => q.name === v.part) || on[0], at = /^\d{4}-\d{2}$/.test(v.from) ? idx(v.from) : -1, s = v.amount > 0 && at >= x.s.start && at < x.s.start + x.s.months ? schedule(x.p, { amount: v.amount, at, monthly: v.how === 'monthly' }) : null, m = s ? x.s.months - s.months : 0;
        My.figure(out, { value: s ? M.ils(cents(x.s.interest - s.interest)) : '—', note: W.less, tone: s ? 'good' : '', chip: m ? { text: W.earlier(m), tone: 'good' } : null });
        My.legend(out, [{ name: W.withx, color: '#3DD68C' }, { name: W.now, color: '#C9CBCF' }]); const first = Math.floor((x.s.start - 1) / 12), ys = [first, ...Object.keys(x.s.left).map(Number).filter((y) => y > first)];
        My.area(out, ys.map((y) => ({ label: String(y), value: s ? (y === first ? x.p.Balance : s.left[y] ?? 0) : null, other: y === first ? x.p.Balance : x.s.left[y] })));
        My.rows(out, [{ name: W.end, value: s ? month(s.end) : '—', note: W.was + ' ' + month(x.s.end), small: true }, { name: W.left, value: M.ils(s && s.interest), note: [W.was + ' ' + M.ils(x.s.interest), fixed(x.p) ? '' : W.today], small: true }]);
      });
      My.table(P.card(W.byYear, 2), [{ name: W.year }, { name: W.principal, num: true }, { name: W.interest, num: true }], years.map((y) => ({ cells: [My.open(y.year), M.ils(y.p), M.ils(y.i)], row: { name: My.open(y.year), value: M.ils(y.p), note: W.interest + ' ' + M.ils(y.i), small: true } })), innerWidth > 640 ? 11 : 5);
    }
  });
})();

/* Job and salary: from gross to net through the year, raises, bonuses, days off, and each payslip beside the bank. Uses shared.js and look.js and a tab of your own.
   In pages of settings.js: { id: 'my-work', name: '…', icon: '<path d="M4 8h16v11.5H4z"></path><path d="M9 8V5h6v3M4 13h16"></path>', glow: '61,214,140' }
   Changes no total: Arnak counts pay from the Income tab alone. */
(function () {
  const PAGE = 'my-work', TAB = 'My payslips', DAYS = 3;          // DAYS: how far a deposit may be from the pay date
  const C = { date: 'Pay date', who: 'Employer', gross: 'Gross', tax: 'Tax', ded: 'Other deductions', net: 'Net', emp: 'Employer contributions', off: 'Days off left' };
  const W = My.words({
    en: { who: 'Employer', net: 'Net this year', gross: 'Gross', tax: 'Tax', ded: 'Other deductions', emp: 'Employer contributions', off: 'Days off left', takes: 'Net', of: (n, all) => n + ' of ' + all + ' payslips', slip: 'Payslip', slips: 'Payslips', year: 'Gross to net by month', raise: 'Raise', bonus: 'Bonus', deposit: 'Deposit', pay: 'Pay and days off', noSlip: 'no payslip', perSlip: 'a payslip', check: 'To check', fine: 'Everything matches',
      sums: 'Gross less tax and deductions isn’t the net', written: 'written', gap: 'Missing', unread: 'Can’t be read', twice: 'Written twice', twiceIncome: 'Twice in Income', noIncome: 'Not in Income', ok: 'In the bank', differs: 'Bank differs', absent: 'Not in the bank', date: 'Date', bank: 'Bank', row: 'row', none: 'No tab named ' + TAB, columns: 'Columns missing' },
    he: { who: 'מעסיק', net: 'נטו מתחילת השנה', gross: 'ברוטו', tax: 'מס הכנסה', ded: 'ניכויים נוספים', emp: 'הפרשות מעסיק', off: 'יתרת ימי חופשה', takes: 'נטו', of: (n, all) => n + ' מתוך ' + all + ' תלושים', slip: 'תלוש', slips: 'תלושים', year: 'מברוטו לנטו לפי חודש', raise: 'העלאת שכר', bonus: 'בונוס', deposit: 'הפקדה', pay: 'שכר וימי חופשה', noSlip: 'ללא תלוש', perSlip: 'לתלוש', check: 'לבדיקה', fine: 'הכול תואם',
      sums: 'הנטו אינו תואם לחישוב', written: 'בתלוש', gap: 'חסר', unread: 'לא ניתן לקרוא', twice: 'התלוש רשום פעמיים', twiceIncome: 'המשכורת רשומה פעמיים בהכנסות', noIncome: 'המשכורת לא רשומה בהכנסות', ok: 'נכנס לבנק', differs: 'הסכום בבנק שונה', absent: 'לא נמצא בבנק', date: 'תאריך', bank: 'בנק', row: 'שורה', none: 'עדיין לא נוספו תלושים', columns: 'חסרות עמודות' },
  });
  const NAME = { date: W.date, who: W.who, gross: W.gross, tax: W.tax, ded: W.ded, net: W.takes, emp: W.emp, off: W.off }, tab = My.tab(TAB, { [C.date]: 'date', [C.who]: 'text', [C.gross]: 'amount', [C.tax]: 'amount', [C.ded]: 'amount', [C.net]: 'amount', [C.emp]: 'amount', [C.off]: 'number' });
  const cent = (v) => Math.round(v * 100), near = (a, b) => Math.abs(Date.parse(a.slice(0, 10)) - Date.parse(b.slice(0, 10))) <= DAYS * 864e5, SUMS = ['gross', 'tax', 'ded', 'net', 'emp'];
  function work(rows, bank, income, today) {
    const seen = new Set(), used = new Set(), year = today.slice(0, 4);
    const all = rows.map((r) => { const s = { row: r.row, bad: r.bad }; for (const k in C) s[k] = r[C[k]]; s.calc = [s.gross, s.tax, s.ded].includes(null) ? null : My.cents(s.gross - s.tax - s.ded); s.wrong = s.calc != null && s.net != null && cent(s.calc) !== cent(s.net); const key = [s.date, s.who, s.gross, s.net].join('|'); s.twice = !!s.date && seen.has(key); seen.add(key); return s; });
    const paid = bank.filter((b) => b.dir === 'In' && b.amount != null), mine = (s, b) => !used.has(b.row) && My.same(b.what, s.who || '') && near(b.date, s.date), good = all.filter((s) => s.date && !s.twice), take = (s, b, state) => { used.add(b.row); s.bank = b; s.state = state; };
    for (const s of good) { const b = s.net != null && paid.find((x) => mine(s, x) && cent(x.amount) === cent(s.net)); if (b) take(s, b, 'ok'); }
    for (const s of good.filter((x) => !x.bank)) { const l = paid.filter((x) => mine(s, x)), b = l.find((x) => s.calc != null && cent(x.amount) === cent(s.calc)) || l[0]; if (b) take(s, b, 'differs'); else s.state = 'absent'; if (s.net == null) s.state = 'gap'; }
    for (const s of good) { const a = s.bank ? s.bank.amount : s.net; s.counted = a == null ? null : income.filter((i) => My.same(i.from, s.who || '') && near(i.date, s.date) && cent(i.amount) === cent(a)).length; }          // the same pay in Income: once is right
    /* a payslip that doesn't add up: if the bank agrees with gross less tax and deductions, only its net is in doubt. Otherwise any of the four can be wrong */
    const doubt = (s, k) => s.wrong && k !== 'emp' && (k === 'net' || !s.bank || cent(s.bank.amount) !== cent(s.calc)), now = all.filter((s) => !s.twice && (!s.date || (s.date.slice(0, 4) === year && s.date <= today))), ytd = {}, sure = (l, k) => l.filter((s) => s[k] != null && !doubt(s, k));
    for (const k of SUMS) { const l = sure(now.filter((s) => s.date), k); ytd[k] = { sum: l.length ? My.cents(l.reduce((t, s) => t + s[k], 0)) : null, n: l.length, all: now.length }; }
    /* by month: net, tax and deductions make the gross. Where the written net is in doubt, the calculated one is drawn if the bank agrees */
    const months = Array.from({ length: Number(today.slice(5, 7)) }, (_, i) => year + '-' + String(i + 1).padStart(2, '0')).map((m) => { const l = now.filter((s) => (s.date || '').startsWith(m)), v = l.map((s) => (s.wrong ? (doubt(s, 'gross') ? null : [s.calc, s.tax, s.ded]) : [s.net, s.tax, s.ded].includes(null) ? null : [s.net, s.tax, s.ded])); return { month: m, values: v.length && !v.includes(null) ? [0, 1, 2].map((k) => My.cents(v.reduce((t, x) => t + x[k], 0))) : [null, null, null] }; });
    /* money from an employer that no payslip explains */
    const who = [...new Set(good.map((s) => (s.who || '').trim().toLowerCase()).filter(Boolean))], extra = paid.filter((b) => !used.has(b.row) && b.date.slice(0, 4) === year && b.date <= today && who.includes(b.what.trim().toLowerCase())).map((b) => ({ date: b.date, amount: b.amount, bonus: income.some((i) => i.type === 'Bonus' && near(i.date, b.date) && cent(i.amount) === cent(b.amount)) || /bonus|בונוס/i.test(b.note) }));
    /* the last raise that held: no later payslip went back to the pay before it */
    const byDate = good.slice().sort((a, b) => a.date.localeCompare(b.date)); let raise = null;
    for (const w of who) { const l = byDate.filter((s) => (s.who || '').trim().toLowerCase() === w && s.gross > 0 && !doubt(s, 'gross')); for (let i = 1; i < l.length; i++) if (l[i].gross > l[i - 1].gross && l.slice(i).every((s) => s.gross > l[i - 1].gross) && (!raise || l[i].date > raise.date)) raise = { date: l[i].date, before: l[i - 1].gross, after: l[i].gross }; }
    return { list: byDate.slice().reverse(), all, ytd, months, extra, raise, off: byDate.filter((s) => s.off != null).pop() || null };
  }
  Arnak.page(PAGE, (box, M, data) => {
    const t = tab(), d = [data('bank'), data('income')]; if (t.status === 'loading' || d.some((x) => x.status === 'loading')) return; const P = My.page(box);
    if (t.status !== 'ok') { My.empty(P.card(W.slips, 6), t.missing.length ? W.columns + ': ' + t.missing.join(', ') : t.status === 'none' ? W.none : W.unread); return; } if (!My.ready(...d)) { My.empty(P.card(W.slips, 6), '—'); return; }
    const today = $today(), r = work(t.rows, d[0].data, d[1].data, today), money = (v) => M.ils(v, true), day = (x) => (x.slice(0, 4) === today.slice(0, 4) ? M.dayShort(x) : M.dayHe(x)), Y = r.ytd, part = (k) => (Y[k].n < Y[k].all ? { text: W.of(Y[k].n, Y[k].all), tone: 'warn' } : null), of = (k) => (Y.gross.sum && Y[k].sum != null && Y[k].n === Y.gross.n ? Math.round((Y[k].sum / Y.gross.sum) * 100) + '%' : '');
    P.figures([{ label: W.net, value: M.ils(Y.net.sum), chip: part('net'), note: part('net') ? '' : W.of(Y.net.n, Y.net.all) }, { label: W.gross, value: M.ils(Y.gross.sum), chip: part('gross'), note: part('gross') ? '' : W.of(Y.gross.n, Y.gross.all) }, { label: W.tax, value: M.ils(Y.tax.sum), chip: part('tax'), note: of('tax') }, { label: W.ded, value: M.ils(Y.ded.sum), chip: part('ded'), note: of('ded') }]);

    My.stack(P.card(W.year, 4), [{ name: W.takes, color: '#3DD68C' }, { name: W.tax, color: '#EE5F1E' }, { name: W.ded, color: '#AE3EF6' }], r.months.map((m) => ({ label: M.monShort(m.month), values: m.values })), { every: 1, now: r.months.length - 1 });
    const up = r.raise; My.rows(P.card(W.pay, 2), [...(up ? [{ name: W.raise, icon: 'up', sub: day(up.date), value: M.P1((up.after - up.before) / up.before), tone: 'good', note: M.ils(up.after) + ' ' + W.perSlip }] : []), ...r.extra.map((x) => ({ name: x.bonus ? W.bonus : W.deposit, icon: x.bonus ? 'gift' : 'coin', sub: [day(x.date), W.noSlip], value: M.ils(x.amount) })), { name: W.off, icon: 'calendar', sub: r.off ? day(r.off.date) : '', value: r.off ? String(r.off.off) : '—' }, { name: W.emp, icon: 'work', sub: part('emp') ? part('emp').text : '', value: M.ils(Y.emp.sum) }]);

    const todo = []; for (const s of r.all) {
      const name = W.slip + ' ' + (s.date ? day(s.date) : W.row + ' ' + s.row), add = (sub, value, note) => todo.push({ name, icon: 'warn', sub, value, note }), empty = Object.keys(C).filter((k) => s[k] == null && !s.bad.includes(C[k])).map((k) => NAME[k]), bad = s.bad.map((h) => NAME[Object.keys(C).find((k) => C[k] === h)]);
      if (s.twice) { add(W.twice, money(s.net)); continue; } if (s.wrong) add(W.sums, money(s.calc), W.written + ' ' + money(s.net)); if (empty.length) add([W.gap, ...empty], '—'); if (bad.length) add([W.unread, ...bad], '—');
      if (s.date && s.counted > 1) add(W.twiceIncome, money(s.bank ? s.bank.amount : s.net)); if (s.date && s.bank && s.counted === 0) add(W.noIncome, money(s.bank.amount));
    }
    const tone = { ok: 'good', absent: 'warn', differs: 'warn', gap: 'warn' }, word = (s) => W[s.state] || W.gap, table = P.card(W.slips, 4);
    My.table(table, [{ name: W.date }, ...['gross', 'tax', 'ded', 'net'].map((k) => ({ name: NAME[k], num: true })), { name: W.bank, num: true }], r.list.map((s) => ({ cells: [day(s.date), ...['gross', 'tax', 'ded'].map((k) => money(s[k])), { text: money(s.net), tone: s.wrong ? 'warn' : '' }, { text: word(s), tone: tone[s.state] }], row: { name: day(s.date), sub: W.gross + ' ' + M.ils(s.gross), value: money(s.net), tone: s.wrong ? 'warn' : '', note: word(s), noteTone: tone[s.state] } })), 6);
    const c = P.card(W.check, 2), n = My.unread(c, 'Bank', 'Income'); My.rows(c, todo.length || n ? todo : [{ name: W.fine, icon: 'check', value: '' }]);
  });
})();
