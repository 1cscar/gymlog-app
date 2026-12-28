// Motion layer. app.js rebuilds the page on every change, so FX measures the old page, then animates the new one from there.
// Every animation starts at what is on screen now, so a new tap can interrupt a running one.
window.FX = (() => {
  const OUT = 'cubic-bezier(.22,1,.36,1)', reduce = matchMedia('(prefers-reduced-motion:reduce)');
  const SPRING = (() => { const z = .78, w = 11, d = w * Math.sqrt(1 - z * z), p = []; for (let i = 0; i <= 28; i++) { const t = i / 28; p.push((1 - Math.exp(-z * w * t) * (Math.cos(d * t) + z * w / d * Math.sin(d * t))).toFixed(3)); } p[28] = 1; const s = `linear(${p.join()})`; return CSS.supports('transition-timing-function', s) ? s : OUT; })();
  document.documentElement.style.setProperty('--spring', SPRING);
  const phone = document.getElementById('phone'), app = document.getElementById('app'), sheet = document.getElementById('sheet');
  const fx = { off: false, del: null }, calm = () => fx.off || reduce.matches;
  const go = (el, kf, duration = 380, easing = OUT, o = {}) => el.animate(kf, { duration, easing, ...o });
  const at = el => { const m = new DOMMatrix(getComputedStyle(el).transform); return [m.m41, m.m42]; };
  const $$ = (s, r = app) => [...r.querySelectorAll(s)];

  /* keys: the same thing before and after a rebuild */
  const rowKey = el => { const [, , ...x] = el.dataset.sw.split(':'), [s, ...r] = x.join(':').split('|'); return [el.closest('.ex').id, +s, r.join('|')]; };
  const key = el => el.dataset.sw ? rowKey(el).join('|') : el.classList.contains('ex') ? el.id : el.dataset.k || el.dataset.a;
  const MOVE = '.ex[id],.xr[data-k],.rowc[data-a],.hc[data-a],.tr[data-sw]', GROW = '.ex[id],.xr[data-k]', GROUP = '.tabs,.seg,.pk,.chips';
  const groups = () => $$(GROUP).concat($$(GROUP, sheet)).map(el => { const b = [...el.querySelectorAll('button')], i = b.findIndex(x => x.matches('[aria-current],[aria-pressed=true]')); return { el, b, i, k: el.className.split(' ')[0] + (b[0]?.dataset.a || '').replace(/:[^:]*$/, '') }; });
  const nums = () => $$('.scr .n').concat($$('.n', sheet)).filter(e => !e.id.match(/^(elapsed|cd|mt)$/) && !e.closest('.rt,.pt,.tb,.zn') && !/:/.test(e.textContent) && /\d/.test(e.textContent));
  const icons = () => { const m = new Map(); for (const b of $$('[data-a]')) { const s = b.querySelectorAll('svg.i'); s.forEach((x, i) => m.set(b.dataset.a + '#' + i, [x, x.dataset.now || x.innerHTML, b.classList.contains('on')])); } return m; };

  let ghost = null, run = null, press = null, src = null;
  const kill = () => { ghost?.remove(); ghost = null; };

  fx.before = kind => {
    if (calm()) { kill(); run = null; return null; }
    const scr = app.querySelector('.scr'); if (!scr) return null;
    const s = { kind, rect: new Map(), h: new Map(), grp: new Map(), num: nums().map(e => e.textContent), ico: icons(), x: at(scr), gx: ghost?.scr ? at(ghost.scr) : null, press: press && getComputedStyle(press.el).scale };
    if (run && !kind) s.left = run.playState === 'running' ? run.effect.getTiming().duration - run.currentTime : 0;
    for (const el of $$(MOVE)) {
      let k = key(el); const r = el.getBoundingClientRect(); if (r.bottom < -600 || r.top > innerHeight + 600) continue;
      if (fx.del && el.dataset.sw) { const [id, n, rest] = rowKey(el); if (id === fx.del.id) { if (fx.del.back) k = [id, n >= fx.del.s ? n + 1 : n, rest].join('|'); else if (n === fx.del.s) continue; else k = [id, n > fx.del.s ? n - 1 : n, rest].join('|'); } }
      s.rect.set(k, r); if (el.matches(GROW)) s.h.set(k, r.height);
    }
    fx.del = null;
    for (const g of groups()) { const i = g.el.querySelector('.ind'), c = g.el.getBoundingClientRect(), r = i?.getBoundingClientRect(); s.grp.set(g.k, { i: g.i, r: r?.width ? [r.left - c.left + g.el.scrollLeft, r.width] : null }); }
    if (kind) {
      kill(); const top = scr.scrollTop, hs = $$('.hs,.car').map(e => [e, e.scrollLeft]); ghost = document.createElement('div'); ghost.className = 'ghost0'; ghost.setAttribute('aria-hidden', 'true'); ghost.inert = true;
      ghost.append(...app.childNodes); const over = /down|pop|shrink/.test(kind); if (over) app.after(ghost); else app.before(ghost);
      if (!/up|down/.test(kind)) ghost.querySelectorAll('.hd,.dock,.fab').forEach(e => e.remove()); else if (kind === 'up') ghost.querySelectorAll('.hd').forEach(e => e.remove()); ghost.classList.toggle('over', kind === 'down');
      ghost.querySelectorAll('[id]').forEach(e => { if (!/^(gym|cal|work)$/.test(e.id)) e.removeAttribute('id'); }); ghost.scr = ghost.querySelector('.scr'); ghost.scr.scrollTop = top; hs.forEach(([e, x]) => e.scrollLeft = x);
    }
    return s;
  };

  fx.after = (s, o = {}) => {
    marks(); if (!s) return;
    const scr = app.querySelector('.scr'), k = s.kind, W = phone.clientWidth, H = phone.clientHeight, g = ghost; run = null;
    if (k) {
      const end = a => { a.finished.then(() => { if (ghost === g) kill(); scr.classList.remove('solid'); }, () => { }); run = a; }, hd = $$('.hd,.fab');
      scr.classList.add('solid'); g.scr.classList.add('solid');
      if (k === 'push' || k === 'pop') {
        const p = k === 'push', from = s.gx ? s.gx[0] : p ? W : -W * .28;
        go(g.scr, [{ transform: `translateX(${s.x[0]}px)`, filter: 'brightness(1)' }, { transform: `translateX(${p ? -W * .28 : W}px)`, filter: p ? 'brightness(.6)' : 'brightness(1)' }], 420, OUT, { fill: 'forwards' }); end(go(scr, [{ transform: `translateX(${p ? W : from}px)` }, { transform: 'none' }], 420)); hd.forEach(e => go(e, [{ opacity: 0 }, { opacity: 1 }], 240));
      } else if (k === 'up' || k === 'down') {
        if (k === 'up') { const y = `translateY(${H}px)`; end(go(scr, [{ transform: y }, { transform: 'none' }], 460)); hd.concat($$('.rs')).forEach(e => go(e, [{ transform: y }, { transform: 'none' }], 460)); }
        else { const kf = [{ transform: `translateY(${s.x[1]}px)` }, { transform: `translateY(${H}px)` }]; g.querySelectorAll('.hd,.fab,.rs').forEach(e => go(e, kf, 380, OUT, { fill: 'forwards' })); end(go(g.scr, kf, 380, OUT, { fill: 'forwards' })); }
      } else if (k === 'grow' || k === 'shrink') {
        const r = o.r || [H / 3, 20, H / 3, 20], c = `inset(${r.map(v => Math.max(0, v) + 'px').join(' ')} round 26px)`, a = [{ clipPath: c, opacity: .3 }, { opacity: 1, offset: .3 }, { clipPath: 'inset(0px 0px 0px 0px round 0px)', opacity: 1 }];
        if (k === 'grow') { end(go(scr, a, 440)); hd.forEach(e => go(e, [{ opacity: 0 }, { opacity: 1 }], 300, 'ease', { delay: 120, fill: 'backwards' })); } else end(go(g.scr, [{ clipPath: 'inset(0px 0px 0px 0px round 0px)', opacity: 1 }, { opacity: 1, offset: .6 }, { clipPath: c, opacity: 0 }], 380, OUT, { fill: 'forwards' }));
      } else {
        const d = k === 'right' ? 1 : k === 'left' ? -1 : 0, cur = s.x[0]; go(g.scr, [{ transform: `translateX(${cur}px)`, opacity: 1 }, { transform: `translateX(${-d * W * .3}px)`, opacity: 0 }], 300, OUT, { fill: 'forwards' }); end(go(scr, [{ transform: `translateX(${d * W * .45}px)`, opacity: 0 }, { transform: 'none', opacity: 1 }], 380)); go(app.querySelector('.hd'), [{ opacity: 0 }, { opacity: 1 }], 240);
      }
    } else if (s.left > 20) { run = go(scr, [{ transform: `translate(${s.x[0]}px,${s.x[1]}px)` }, { transform: 'none' }], s.left); if (ghost) run.finished.then(kill, () => { }); }

    // tab indicators slide; panes follow their direction
    for (const x of groups()) { const was = s.grp.get(x.k), i = x.el.querySelector('.ind'); if (!was || !i) continue; const l = i.offsetLeft, w = i.offsetWidth; if (was.r && (Math.abs(was.r[0] - l) > 1 || Math.abs(was.r[1] - w) > 1)) go(i, [{ left: was.r[0] + 'px', width: was.r[1] + 'px' }, { left: l + 'px', width: w + 'px' }], 460, SPRING);
      if (was.i !== x.i && !k) { const p = app.querySelector(`[data-pane="${(x.b[0].dataset.a || '').split(':')[0]}"]`); if (p) go(p, [{ transform: `translateX(${x.i > was.i ? 44 : -44}px)`, opacity: 0 }, { transform: 'none', opacity: 1 }], 380); } }

    if (!k) {   // cards grow, then whatever still sits elsewhere glides over
      for (const el of $$(GROW)) { const h = s.h.get(key(el)), n = el.offsetHeight; if (h != null && Math.abs(h - n) > 2) { go(el, [{ height: h + 'px', overflow: 'hidden' }, { height: n + 'px', overflow: 'hidden' }], 400); if (n > h) el.querySelectorAll('.rt,.tb,.foot').forEach(e => { if (!s.rect.has(key(el) + '|in')) go(e, [{ opacity: h < 120 ? 0 : 1 }, { opacity: 1 }], 300); }); } }
      const L = $$(MOVE).map(el => { const r = el.getBoundingClientRect(), was = s.rect.get(key(el)); return { el, was, r, d: was ? [was.left - r.left, was.top - r.top] : null }; }), D = new Map(L.map(x => [x.el, x.d]));
      for (const x of L) {
        if (x.r.bottom < 0 || x.r.top > H + 80) continue; const p = x.el.parentElement.closest('.ex'), pd = p && D.get(p);
        if (x.d) { const dx = x.d[0] - (pd?.[0] || 0), dy = x.d[1] - (pd?.[1] || 0); if (Math.abs(dx) + Math.abs(dy) > 1.5) go(x.el, [{ transform: `translate(${dx}px,${dy}px)` }, { transform: 'none' }], 460, SPRING); }
        else if (!p || s.rect.has(p.id)) go(x.el, [{ opacity: 0, transform: 'scale(.94)' }, { opacity: 1, transform: 'none' }], 320);
      }
      const N = nums(); N.forEach((e, i) => { const t = s.num[i]; if (t != null && t !== e.textContent && t.replace(/[\d.,]+/g, '') === e.textContent.replace(/[\d.,]+/g, '')) count(e, t); });
      for (const [q, [svg, html, on]] of icons()) { const old = s.ico.get(q); if (!old) continue; if (old[1] !== html) morph(svg, old[1], html); else if (on && !old[2]) { go(svg, [{ transform: 'scale(.4)' }, { transform: 'none' }], 460, SPRING); const p = svg.querySelector('path'); go(p, [{ strokeDasharray: '30', strokeDashoffset: '30' }, { strokeDasharray: '30', strokeDashoffset: '0' }], 260); } }
    } else {
      nums().filter(e => e.closest('.big,.tiles,.stat,.ga')).filter(e => { const r = e.getBoundingClientRect(); return r.right > 0 && r.left < innerWidth; }).forEach(e => count(e, ''));
      const v = app.querySelector('.sr .v'); if (v) go(v, [{ strokeDasharray: '0 100' }, {}], 800);
    }
    if (s.press && press && +s.press < .999) { const b = $$('[data-a]').concat($$('[data-a]', sheet)).find(e => e.dataset.a === press.a); if (b) go(b, [{ scale: s.press }, { scale: '1' }], 420, SPRING); }
  };

  /* the sliding highlight behind the chosen tab */
  function marks() { for (const { el, b, i } of groups()) { el.querySelector('.ind')?.remove(); el.classList.toggle('hasi', i >= 0); if (i < 0) continue; const c = b[i], n = document.createElement('i'), W = el.scrollWidth, H = el.clientHeight || 1; n.className = 'ind'; n.setAttribute('aria-hidden', 'true'); n.style.cssText = el.matches('.chips') ? `left:${c.offsetLeft}px;width:${c.offsetWidth}px;top:${c.offsetTop}px;height:${c.offsetHeight}px` : `left:${c.offsetLeft / W * 100}%;width:${c.offsetWidth / W * 100}%;top:${c.offsetTop / H * 100}%;height:${c.offsetHeight / H * 100}%`; el.prepend(n); } }
  fx.marks = marks;

  function count(el, from) {
    const old = (from.match(/\d[\d,]*(\.\d+)?/g) || []).map(x => +x.replace(/,/g, '')), T = [], w = document.createTreeWalker(el, 4); let n, i = 0; while ((n = w.nextNode())) { const t = n.nodeValue; T.push([n, t, t.split(/(\d[\d,]*(?:\.\d+)?)/).map((p, q) => q % 2 ? [+p.replace(/,/g, ''), old[i++] || 0, (p.split('.')[1] || '').length, p.includes(',') || +p.replace(/,/g, '') >= 1000 && p.includes(',')] : p)]); }
    const t0 = performance.now(), f = now => { if (!el.isConnected) return; const t = Math.min(1, (now - t0) / 520), e = 1 - (1 - t) ** 4; for (const [node, end, P] of T) node.nodeValue = t === 1 ? end : P.map(p => typeof p === 'string' ? p : (v => p[3] ? Math.round(v).toLocaleString() : v.toFixed(p[2]))(p[1] + (p[0] - p[1]) * e)).join(''); if (t < 1) requestAnimationFrame(f); }; f(t0);
  }

  /* icon morph: sample both drawings as lines and blend the points */
  const NS = 'http://www.w3.org/2000/svg', K = 28, cache = new Map();
  function shape(html) {
    if (cache.has(html)) return cache.get(html); const svg = document.createElementNS(NS, 'svg'); svg.style.cssText = 'position:absolute;width:0;height:0'; svg.innerHTML = html; document.body.append(svg); const out = [];
    for (const el of svg.querySelectorAll('path,circle,rect')) { const fill = el.classList.contains('f'), parts = el.tagName === 'path' ? el.getAttribute('d').split(/(?=M)/) : [null]; for (const d of parts) { let e = el; if (d != null) { e = document.createElementNS(NS, 'path'); e.setAttribute('d', d); svg.append(e); } const L = e.getTotalLength(), pts = []; for (let i = 0; i < K; i++) { const p = e.getPointAtLength(L * i / (K - 1)); pts.push([p.x, p.y]); } out.push({ fill, pts }); } }
    svg.remove(); cache.set(html, out); return out;
  }
  function morph(svg, a, b) {
    const A = shape(a), B = shape(b), n = Math.max(A.length, B.length), dot = q => Array(K).fill([q.reduce((x, p) => x + p[0], 0) / K, q.reduce((x, p) => x + p[1], 0) / K]);
    const P = Array.from({ length: n }, (_, i) => { const x = A[i], y = B[i], q = y ? y.pts : dot(x.pts); let p = x ? x.pts : dot(y.pts); if (x && y) { const r = [...p].reverse(), c = z => z.reduce((s, v, j) => s + (v[0] - q[j][0]) ** 2 + (v[1] - q[j][1]) ** 2, 0); if (c(r) < c(p)) p = r; } return { p, q, fill: (y || x).fill }; });
    svg.dataset.now = b; svg.innerHTML = P.map(x => `<path class="${x.fill ? 'f' : ''}"/>`).join(''); const E = [...svg.children], t0 = performance.now();
    const f = now => { if (!svg.isConnected) return; const t = Math.min(1, (now - t0) / 320), e = 1 - (1 - t) ** 3; if (t === 1) { svg.innerHTML = b; delete svg.dataset.now; return; } P.forEach((x, i) => E[i].setAttribute('d', 'M' + x.p.map((v, j) => `${(v[0] + (x.q[j][0] - v[0]) * e).toFixed(2)} ${(v[1] + (x.q[j][1] - v[1]) * e).toFixed(2)}`).join('L'))); requestAnimationFrame(f); }; f(t0);
  }

  /* sheets and menus */
  let sg = null;
  fx.sheet0 = (was, now) => {
    const el = sheet.querySelector('.sh'); fx.sh = { y: el ? at(el)[1] : 0, open: !!el, same: was === now, back: sg ? +getComputedStyle(sg).opacity : null, gy: sg?.el ? at(sg.el)[1] : null }; sg?.remove(); sg = null; if (calm() || !el || now) return;
    const top = el.scrollTop; sg = document.createElement('div'); sg.className = 'ghost1' + (el.matches('.popm') ? ' pm' : ''); sg.inert = true; sg.setAttribute('aria-hidden', 'true'); sg.append(el); sg.el = el; el.querySelectorAll('[id]').forEach(e => e.removeAttribute('id')); phone.append(sg); el.scrollTop = top;
    const g = sg, a = el.matches('.popm') ? go(el, [{ transform: 'none', opacity: 1 }, { transform: 'scale(.3)', opacity: 0 }], 220) : go(el, [{ transform: `translateY(${fx.sh.y}px)` }, { transform: `translateY(${el.offsetHeight}px)` }], 320, OUT, { fill: 'forwards' }); go(g, [{ opacity: 1 }, { opacity: 0 }], 300, 'ease', { fill: 'forwards' }); a.finished.then(() => { g.remove(); if (sg === g) sg = null; }, () => { });
  };
  fx.sheet1 = () => { const el = sheet.querySelector('.sh'), s = fx.sh; if (!el || !s || s.same || calm()) return; if (el.matches('.popm')) go(el, [{ transform: 'scale(.3)', opacity: 0 }, { transform: 'none', opacity: 1 }], 420, SPRING); else go(el, [{ transform: `translateY(${s.gy ?? (s.open ? 40 : el.offsetHeight)}px)`, opacity: s.open ? .4 : 1 }, { transform: 'none', opacity: 1 }], 420); if (!s.open) go(sheet, [{ backgroundColor: 'transparent' }, {}], 260); };

  /* the tab bar folds into one round button while scrolling down, and opens again */
  fx.fold = change => { const q = () => $$('.tabs button').map(b => b.getBoundingClientRect()), a = q(), was = app.classList.contains('small'); change(); const now = app.classList.contains('small'); if (was === now || calm() || !a.length) return; const b = q(), el = $$('.tabs button'), t = app.querySelector('.tabs');
    if (now) el.forEach((e, i) => { if (b[i].width) go(e, [{ transform: `translateX(${a[i].left - b[i].left}px)` }, { transform: 'none' }], 460, SPRING); }); else { const i = el.findIndex(e => e.matches('[aria-current]')), o = a[i]; if (!o?.width) return; const r = t.getBoundingClientRect(); go(t, [{ clipPath: `inset(4px ${Math.max(0, r.right - o.right)}px 4px ${Math.max(0, o.left - r.left)}px round 32px)` }, { clipPath: 'inset(0px 0px 0px 0px round 32px)' }], 420); el.forEach((e, j) => go(e, j === i ? [{ transform: `translateX(${o.left - b[j].left}px)` }, { transform: 'none' }] : [{ opacity: 0 }, { opacity: 1 }], 420)); } };

  /* light and pull: follow the mouse, or the finger while it touches */
  let lit = null, mag = null;
  const light = (t, x, y) => { const el = t?.closest?.('.card,.rowc,.ex,.xr,.pill,.tabs,.hc') || null; if (lit && lit !== el) lit.classList.remove('lit'); lit = el; if (!el) return; const r = el.getBoundingClientRect(); el.style.setProperty('--mx', x - r.left + 'px'); el.style.setProperty('--my', y - r.top + 'px'); el.classList.add('spot', 'lit'); };
  const pull = (t, x, y) => { const el = t?.closest?.('.pill,.rb,.tabs button,.stp button,.tick') || null; if (mag && mag !== el) mag.style.translate = ''; mag = el; if (!el || el.disabled) return; const r = el.getBoundingClientRect(), k = (v, s) => Math.max(-6, Math.min(6, v / s * 12)); el.style.translate = `${k(x - r.left - r.width / 2, r.width)}px ${k(y - r.top - r.height / 2, r.height)}px`; };
  const free = () => { light(null); pull(null); };
  phone.addEventListener('pointermove', e => { if (e.pointerType !== 'touch' && !calm()) { light(e.target, e.clientX, e.clientY); pull(e.target, e.clientX, e.clientY); } }); phone.addEventListener('pointerleave', free);
  phone.addEventListener('pointerdown', e => { const b = e.target.closest?.('[data-a]'); press = b ? { el: b, a: b.dataset.a } : null; if (e.pointerType === 'touch' && !calm()) { light(e.target, e.clientX, e.clientY); pull(e.target, e.clientX, e.clientY); } });
  phone.addEventListener('touchmove', e => { if (calm()) return; const t = e.touches[0]; if (lit) light(lit, t.clientX, t.clientY); if (mag) pull(mag, t.clientX, t.clientY); }, { passive: true }); for (const n of ['touchend', 'touchcancel']) phone.addEventListener(n, free, { passive: true });

  fx.go = go; fx.at = at; fx.calm = calm; fx.SPRING = SPRING; return fx;
})();
