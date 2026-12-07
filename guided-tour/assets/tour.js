/* Guided tour: first-visit spotlight walkthrough. No dependencies.

   const tour = createTour({
     storageKey: 'app.toured',                // "seen" flag, set when the tour starts
     steps: [
       { el: () => document.querySelector('#search'), title: 'Search', text: 'Find <b>anything</b> here.' },
       { el: () => document.querySelector('main'), title: 'The board', text: '…', pad: -12,
         before: () => setView('board', { quiet: true }) },  // switch views without saving the preference
     ],
     finalLabel: 'Get started',               // the last button says what happens next
     onEvent: (name, params) => analytics.track(name, params),   // tour_start / tour_step / tour_skip / tour_complete
     onStart: () => closePanels(),            // close sheets and menus before showing
     onEnd: (completed) => { restoreView(); if (completed) startTheThing(); },
     isBusy: () => panelOpen,                 // maybeStart waits while this is true
   });
   tour.maybeStart();          // at the moment the app is ready (shows once)
   tour.start('settings');     // from a "Take the tour" entry
*/
function createTour(opts) {
  const o = Object.assign({ storageKey: 'tour.seen', finalLabel: 'Done', delay: 1500, onEvent() {}, onStart() {}, onEnd() {}, isBusy: () => false }, opts);
  const store = {
    get() { try { return localStorage.getItem(o.storageKey) === '1'; } catch (e) { return false; } },
    set() { try { localStorage.setItem(o.storageKey, '1'); } catch (e) {} },
  };
  const h = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };

  const root = h('div', 'tour'); root.hidden = true;
  const spot = h('div', 'tour-spot');
  const card = h('div', 'tour-card');
  card.setAttribute('role', 'dialog'); card.setAttribute('aria-modal', 'true'); card.tabIndex = -1;
  const title = h('h2'), text = h('p'), foot = h('div', 'tour-foot'), dots = h('span', 'tour-dots');
  title.id = 'tour-title'; text.id = 'tour-text';
  card.setAttribute('aria-labelledby', title.id); card.setAttribute('aria-describedby', text.id);
  dots.setAttribute('aria-hidden', 'true');
  const skip = h('button', 'tour-btn skip', 'Skip'), back = h('button', 'tour-btn', 'Back'), next = h('button', 'tour-btn go', 'Next');
  for (const b of [skip, back, next]) b.type = 'button';
  foot.append(dots, skip, back, next); card.append(title, text, foot); root.append(spot, card);
  document.body.append(root);

  let i = -1, source = 'auto';
  const open = () => i >= 0;

  function place() {
    if (!open()) return;
    const st = o.steps[i], e = st.el && st.el(); if (!e) return;
    const r = e.getBoundingClientRect(), pd = st.pad == null ? 8 : st.pad, W = innerWidth, H = innerHeight, G = 16;
    const sx = Math.max(4, r.left - pd), sy = Math.max(4, r.top - pd);
    const sw = Math.min(W - 4, r.right + pd) - sx, sh = Math.min(H - 4, r.bottom + pd) - sy;
    Object.assign(spot.style, { left: sx + 'px', top: sy + 'px', width: sw + 'px', height: sh + 'px' });
    const cw = card.offsetWidth, ch = card.offsetHeight;
    let top;
    if (H - (sy + sh) >= ch + G * 2) top = sy + sh + G;      // below
    else if (sy >= ch + G * 2) top = sy - ch - G;            // above
    else top = sy + sh - ch - G;                             // a big target: inside it, at the bottom
    card.style.left = Math.max(G, Math.min(W - cw - G, r.left + r.width / 2 - cw / 2)) + 'px';
    card.style.top = Math.max(G, Math.min(H - ch - G, top)) + 'px';
  }

  function show(k) {
    i = k; const st = o.steps[k], last = k === o.steps.length - 1;
    if (st.before) st.before();
    title.textContent = st.title;
    text.innerHTML = typeof st.text === 'function' ? st.text() : st.text;   // trusted, author-written copy only
    next.textContent = last ? (typeof o.finalLabel === 'function' ? o.finalLabel() : o.finalLabel) : 'Next';
    back.hidden = k === 0; skip.hidden = last;
    dots.textContent = ''; o.steps.forEach((_, n) => dots.append(h('i', n === k ? 'on' : null)));
    card.setAttribute('aria-label', `Step ${k + 1} of ${o.steps.length}: ${st.title}`);
    requestAnimationFrame(place); place();
    o.onEvent('tour_step', { step: k + 1, step_name: st.title });
    next.focus({ preventScroll: true });
  }

  function start(from) {
    if (open() || !o.steps.length) return;
    source = from || 'auto'; store.set(); o.onStart();
    o.onEvent('tour_start', { source });
    root.hidden = false; show(0);
  }

  function end(completed) {
    if (!open()) return;
    o.onEvent(completed ? 'tour_complete' : 'tour_skip', { step: i + 1, source });
    i = -1; root.hidden = true; o.onEnd(completed);
  }

  function maybeStart() {
    if (store.get()) return;
    const go = () => { if (store.get()) return; if (o.isBusy()) return setTimeout(go, 800); start('auto'); };
    setTimeout(go, o.delay);
  }

  next.onclick = () => (i >= o.steps.length - 1 ? end(true) : show(i + 1));
  back.onclick = () => { if (i > 0) show(i - 1); };
  skip.onclick = () => end(false);
  // the veil swallows taps, so nothing behind it changes by accident
  root.addEventListener('pointerdown', e => { if (!card.contains(e.target)) e.preventDefault(); });
  document.addEventListener('keydown', e => {
    if (!open()) return;
    if (e.key === 'Escape') { e.preventDefault(); end(false); }
    else if (e.key === 'ArrowRight') { e.preventDefault(); next.click(); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); back.click(); }
    else if (e.key === 'Tab') {
      const f = [...card.querySelectorAll('button:not([hidden])')], a = f.indexOf(document.activeElement);
      e.preventDefault(); f[(a + (e.shiftKey ? -1 : 1) + f.length) % f.length].focus();
    }
    else if (e.key !== 'Enter' && e.key !== ' ') e.preventDefault();
    e.stopImmediatePropagation();   // keep the app's own shortcuts quiet while the tour is open
  }, true);
  addEventListener('resize', () => requestAnimationFrame(place));

  return { start, end, maybeStart, isOpen: open, root };
}
if (typeof module !== 'undefined') module.exports = { createTour };
