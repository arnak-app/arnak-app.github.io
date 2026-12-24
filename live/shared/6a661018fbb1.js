/* Your own cards, pages and behaviour. Loaded last. Build with the app's own pieces:
   M = window.MN (el, ils, P1, dayHe, logo, chip…) · data(id) = { status: 'ok'|'loading'|'error', data } for any calculation in core/calculations.js.

Arnak.card({
  id: 'my-coffee', page: 'summary', title: 'Coffee this month', w: 12, h: 8,
  draw(box, M, data) {
    const t = data('transactions'); if (t.status !== 'ok') return;
    const month = window.MNH.thisMonth(), sum = t.data.filter((x) => x.date.startsWith(month) && /coffee|cafe/i.test(x.merchant)).reduce((s, x) => s + x.amount, 0);
    box.append(M.el('div', 'mn-v n', M.ils(sum)));
  },
});

   A page: add it to `pages` in settings.js, then Arnak.page('my-goals', (box, M, data) => { … }); */

Arnak.card({ id: 'my-investments', page: 'summary', w: 13, h: 28, draw: (box) => window.ArnakPortfolio.chart(box) });
