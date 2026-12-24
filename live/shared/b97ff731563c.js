/* Runs inside each live copy of Arnak on the website, before the app. The page around it says what to show, in the frame's name.
   Everything is invented. Choices last while the page is open; nothing is saved in the browser and nothing is sent anywhere. */
(() => {
  let N = {}; try { N = JSON.parse(window.name) || {}; } catch (e) { /* opened by itself */ }
  const C = N.cfg || {}, SEED = window.LIVE_SEED || {}, mem = N.mem || { 'arnak.state': JSON.stringify({ greetLast: '2099-01-01', ...SEED }) }, root = document.documentElement, keep = () => { window.name = JSON.stringify({ cfg: C, mem }); };
  const store = { getItem: (k) => (k in mem ? mem[k] : null), setItem: (k, v) => { mem[k] = String(v); keep(); }, removeItem: (k) => { delete mem[k]; keep(); }, clear: () => { for (const k in mem) delete mem[k]; keep(); }, key: (i) => Object.keys(mem)[i] ?? null, get length() { return Object.keys(mem).length; } };
  for (const k of ['localStorage', 'sessionStorage']) try { Object.defineProperty(window, k, { value: store, configurable: true }); } catch (e) { /* the app copes without it */ }
  window.LIVE = C; if (C.only) root.classList.add('only', 'only-' + C.only); if (C.top) root.style.setProperty('--sat', C.top + 'px');
  if (window === parent) return;
  try { navigator.vibrate = () => false; } catch {}
  /* scrolling and focus inside the app never move the website around it */
  /* the app writes its page in the address (#id). While a frame still loads, the browser then goes to that id and drags the website along */
  history.replaceState = history.pushState = () => {};
  const focus = HTMLElement.prototype.focus; HTMLElement.prototype.focus = function (o) { /* before anyone has pressed or tabbed in here, focus would pull the whole website down to this frame */ if (!document.hasFocus()) return; return focus.call(this, { ...o, preventScroll: true }); };
  Element.prototype.scrollIntoView = function (o) { const b = o && o.behavior === 'smooth' ? 'smooth' : 'instant', mid = o && o.block; for (let p = this.parentElement; p; p = p.parentElement) { if (p.scrollHeight <= p.clientHeight + 1 || (!/auto|scroll/.test(getComputedStyle(p).overflowY) && p !== document.scrollingElement)) continue; const r = this.getBoundingClientRect(), top = p === document.scrollingElement ? 0 : p.getBoundingClientRect().top, h = p.clientHeight, d = r.top - top; if (mid === 'nearest' && d >= 0 && r.bottom - top <= h) return; p.scrollBy({ top: mid === 'center' ? d - (h - r.height) / 2 : mid === 'nearest' && d > 0 ? d - h + r.height : d, behavior: b }); return; } };
  const tell = (m) => parent.postMessage({ arnak: 1, ...m }, '*'); let used = false;
  /* the wheel moves the website, until someone has pressed something in here */
  addEventListener('pointerdown', () => { used = true; tell({ press: 1 }); }, true);
  addEventListener('wheel', (e) => { if (used || C.big) return; e.preventDefault(); e.stopPropagation(); const k = e.deltaMode === 1 ? 32 : 1; tell({ wheel: e.deltaY * k * (C.scale || 1) }); }, { capture: true, passive: false });
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && ![...document.querySelectorAll('[role=dialog],dialog')].some((d) => d.offsetWidth)) tell({ esc: 1 }); }, true);
  const at = () => [...document.querySelectorAll('.mn-page')].find((s) => !s.hidden)?.id, go = (id) => { if (id && id !== at()) document.getElementById('nav-' + id)?.click(); };
  const segs = () => [...document.querySelectorAll('#pb-chart .pb-bar .pb-seg:first-child button')];
  const show = (what) => { root.classList.toggle('list', what === 'holdings'); const i = ['chart', 'deposits', 'years', 'compare'].indexOf(what), up = (s) => document.querySelector(s)?.scrollIntoView({ block: 'start', behavior: 'instant' }); document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    if (i >= 0) { segs()[i]?.click(); requestAnimationFrame(() => up('#pb-chart')); } else if (what === 'holdings') up('.pb-as'); else if (what === 'details') { up('#pb-chart'); document.querySelector('#pb-chart .px-more')?.click(); } };
  addEventListener('message', (e) => { if (e.source !== parent || !e.data || !e.data.arnak) return; const m = e.data; if (m.go) go(m.go); if (m.show) show(m.show); if (m.idle) used = false; });
  document.addEventListener('mn:go', () => setTimeout(() => tell({ at: at() }), 0));
  addEventListener('click', (e) => { const i = segs().indexOf(e.target.closest && e.target.closest('button')); if (i >= 0 && e.isTrusted) tell({ tab: ['chart', 'deposits', 'years', 'compare'][i] }); }, true);
  let n = 0; const wait = setInterval(() => {
    let ok = false; try { ok = window.dash && window.ArnakAlerts && dash.data('worth').status !== 'loading'; } catch (e) { /* not yet */ } if (!ok && ++n < 200) return; clearInterval(wait); if (!ok) return;
    try { ArnakAlerts.read(ArnakAlerts.list().filter((a) => !/Price changed|charged twice|המחיר|פעמיים/.test(a.sub))); } catch (e) { /* only the count on the bell */ }
    go(C.page); const last = () => { if (C.show) show(C.show); if (C.row) { const r = [...document.querySelectorAll('#purchases tbody tr')].find((x) => /58\.20|116\.40/.test(x.textContent)), b = r && r.closest('.mn-tbox'); if (b) b.scrollTop = r.offsetTop - 53 * 3; } if (C.ask) [...document.querySelectorAll('.m3-askbtn')].find((x) => x.getBoundingClientRect().width)?.click(); setTimeout(() => { if (!used && !C.ask) document.activeElement?.blur(); tell({ ready: 1 }); }, C.ask ? 700 : 250); }; setTimeout(last, 450);
  }, 50);
})();
