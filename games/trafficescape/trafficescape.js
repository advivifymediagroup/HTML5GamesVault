(() => {
  const N = 6, CS = 78, BX = 32, BY = 90, EXR = 2, A = Arcade2D({key: 'trafficescape', w: 560, h: 640, bg: '#1d2433', bestHud: 4});
  const {W, H, ctx, p, rnd} = A;
  const pad = TouchPad(A.wrap, {});
  const COLS = ['#f59e0b', '#22c55e', '#3b82f6', '#a855f7', '#ec4899', '#14b8a6', '#eab308', '#94a3b8', '#fb923c', '#84cc16'];
  let cars = [], hist = [], level = 1, moves = 0, opt = 0, mode = 'idle', T = 0, drag = null, done = 0, winT = 0, hint = null, msg = '', msgT = 0, exitAnim = 0, hintBtn = {x: 380, y: 590, w: 76, h: 36}, undoBtn = {x: 466, y: 590, w: 76, h: 36};
  const key = cs => cs.map(c => c.r * N + c.c).join(',');
  const occ = cs => { const g = Array.from({length: N}, () => Array(N).fill(-1)); cs.forEach((c, i) => { for (let k = 0; k < c.len; k++) g[c.h ? c.r : c.r + k][c.h ? c.c + k : c.c] = i; }); return g; };
  function solve(cs, cap) { // BFS; returns list of [carIndex, newPos] or null
    const start = cs.map(c => c.h ? c.c : c.r), seen = new Map([[start.join(','), null]]); let q = [start], head = 0;
    const solved = s => s[0] === N - cs[0].len;
    while (head < q.length) {
      const s = q[head++]; if (solved(s)) { const path = []; let k = s.join(','); while (seen.get(k)) { const [pk, i, to] = seen.get(k); path.push([i, to]); k = pk; } return path.reverse(); } if (seen.size > cap) return null;
      const g = Array.from({length: N}, () => Array(N).fill(-1)); cs.forEach((c, i) => { for (let k = 0; k < c.len; k++) g[c.h ? c.r : s[i] + k][c.h ? s[i] + k : c.c] = i; });
      cs.forEach((c, i) => { const pos = s[i]; for (const d of [-1, 1]) for (let st = 1; st < N; st++) { const np = pos + d * st, a = d > 0 ? np + c.len - 1 : np; if (np < 0 || np + c.len > N) break; const rr = c.h ? c.r : a, cc = c.h ? a : c.c; if (g[rr][cc] !== -1) break; const ns = s.slice(); ns[i] = np; const kk = ns.join(','); if (!seen.has(kk)) { seen.set(kk, [s.join(','), i, np]); q.push(ns); } } });
    }
    return null;
  }
  function gen(lv) {
    const target = Math.min(36, 5 + Math.round(lv * 1.3)), nCars = Math.min(11, 5 + Math.floor(lv / 2)); let best = null, bestLen = -1;
    for (let tries = 0; tries < 160; tries++) {
      const cs = [{r: EXR, c: Math.floor(rnd(0, 2.99)), len: 2, h: true, red: true}], g = occ(cs); let guard = 0;
      while (cs.length < nCars && guard++ < 60) { const h = Math.random() < .5, len = Math.random() < .28 ? 3 : 2, r = (Math.random() * (h ? N : N - len + 1)) | 0, c = (Math.random() * (h ? N - len + 1 : N)) | 0; if (h && r === EXR) continue; let ok = true; for (let k = 0; k < len; k++) if (g[h ? r : r + k][h ? c + k : c] !== -1) ok = false; if (!ok) continue; cs.push({r, c, len, h}); for (let k = 0; k < len; k++) g[h ? r : r + k][h ? c + k : c] = cs.length - 1; }
      const sol = solve(cs, 25000); if (sol && sol.length > bestLen) { best = cs; bestLen = sol.length; if (bestLen >= target) break; }
    }
    cs2cars(best); opt = bestLen;
  }
  function cs2cars(cs) { cars = cs.map((c, i) => Object.assign({}, c, {col: c.red ? '#ef4444' : COLS[i % COLS.length], x: c.c, y: c.r})); }
  function startLevel(lv) { level = lv; moves = 0; hist = []; hint = null; mode = 'play'; winT = 0; exitAnim = 0; drag = null; gen(lv); A.hud(1, level); A.hud(2, 0); A.hud(3, opt); A.best(level - 1); }
  function start() { done = 0; startLevel(1); A.status('Drag cars along their lanes to clear a path for the red car to the exit. Fewer moves = more stars!'); }
  function snapshot() { return cars.map(c => ({r: c.r, c: c.c})); }
  function undo() { if (!hist.length || mode !== 'play') return; const h = hist.pop(); cars.forEach((c, i) => { c.r = h[i].r; c.c = h[i].c; c.x = c.c; c.y = c.r; }); moves--; A.hud(2, moves); hint = null; }
  function rangeFor(i) { const g = occ(cars), c = cars[i]; let lo = c.h ? c.c : c.r, hi = lo; const p0 = lo; for (let s = p0 - 1; s >= 0; s--) { const rr = c.h ? c.r : s, cc = c.h ? s : c.c; if (g[rr][cc] !== -1) break; lo = s; } for (let s = p0 + c.len; s < N; s++) { const rr = c.h ? c.r : s, cc = c.h ? s : c.c; if (g[rr][cc] !== -1) break; hi = s - c.len + 1; } return [lo, hi]; }
  function showHint() { const sol = solve(cars, 60000); if (sol && sol.length) { hint = sol[0]; msg = 'Hint: move the highlighted car'; msgT = 1.6; } }
  const inBtn = (b, x, y) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h;
  function drawCar(c, px, py, active) {
    const w = c.h ? c.len * CS : CS, h = c.h ? CS : c.len * CS, x = BX + px * CS + 5, y = BY + py * CS + 5, ww = w - 10, hh = h - 10;
    ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x + 2, y + 4, ww, hh, 14) : ctx.rect(x + 2, y + 4, ww, hh); ctx.fill();
    ctx.fillStyle = c.col; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x, y, ww, hh, 14) : ctx.rect(x, y, ww, hh); ctx.fill(); if (active) { ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; ctx.stroke(); }
    ctx.fillStyle = 'rgba(15,23,42,.65)'; if (c.h) { ctx.fillRect(x + ww * .3, y + 9, ww * .38, hh - 18); ctx.fillStyle = '#fde68a'; ctx.fillRect(x + ww - 7, y + 10, 5, 12); ctx.fillRect(x + ww - 7, y + hh - 22, 5, 12); } else { ctx.fillRect(x + 9, y + hh * .3, ww - 18, hh * .38); ctx.fillStyle = '#fde68a'; ctx.fillRect(x + 10, y + hh - 7, 12, 5); ctx.fillRect(x + ww - 22, y + hh - 7, 12, 5); }
    if (hint && cars[hint[0]] === c) { ctx.strokeStyle = `rgba(253,224,71,${.5 + Math.sin(T * 8) * .5})`; ctx.lineWidth = 4; ctx.stroke(); }
  }
  A.loop(dt => {
    T += dt; ctx.fillStyle = '#1d2433'; ctx.fillRect(0, 0, W, H); ctx.fillStyle = '#334155'; ctx.fillRect(BX - 10, BY - 10, N * CS + 20, N * CS + 20); ctx.fillStyle = '#475569'; ctx.fillRect(BX, BY, N * CS, N * CS);
    for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) { ctx.fillStyle = (r + c) % 2 ? '#4b5a70' : '#46556b'; ctx.fillRect(BX + c * CS, BY + r * CS, CS, CS); }
    ctx.fillStyle = '#1d2433'; ctx.fillRect(BX + N * CS + 4, BY + EXR * CS + 4, 54, CS - 8); ctx.fillStyle = '#22c55e'; ctx.font = '800 13px sans-serif'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillText('EXIT ▶', BX + N * CS + 9, BY + EXR * CS + CS / 2);
    if (mode === 'play') {
      if (p.justDown) { if (inBtn(hintBtn, p.x, p.y)) showHint(); else if (inBtn(undoBtn, p.x, p.y)) undo(); else { const c = Math.floor((p.x - BX) / CS), r = Math.floor((p.y - BY) / CS); if (c >= 0 && c < N && r >= 0 && r < N) { const i = occ(cars)[r][c]; if (i >= 0) { const [lo, hi] = rangeFor(i); drag = {i, lo, hi, off: (cars[i].h ? p.x : p.y), start: cars[i].h ? cars[i].c : cars[i].r}; hint = null; } } } }
      if (pad.keyHit('h')) showHint(); if (pad.keyHit('z')) undo();
      if (drag && p.down) { const c = cars[drag.i], d = ((c.h ? p.x : p.y) - drag.off) / CS, np = Math.max(drag.lo, Math.min(drag.hi, drag.start + d)); if (c.h) c.x = np; else c.y = np; }
      if (drag && !p.down) { const c = cars[drag.i], np = Math.round(c.h ? c.x : c.y); if (np !== drag.start) { hist.push(snapshot().map((s, k) => k === drag.i ? (c.h ? {r: c.r, c: drag.start} : {r: drag.start, c: c.c}) : s)); if (c.h) c.c = np; else c.r = np; moves++; A.hud(2, moves); A.beep(300 + moves * 5, .04, 'square', .03); } c.x = c.c; c.y = c.r; drag = null; if (cars[0].c === N - 2) { mode = 'win'; winT = 0; } }
    }
    cars.forEach((c, i) => { if (!(mode === 'win' && i === 0)) drawCar(c, c.x, c.y, drag && drag.i === i); });
    if (mode === 'win') { winT += dt; const rc = cars[0]; if (winT === dt) { done++; A.beep(700, .2, 'triangle', .06); } rc.x = Math.min(N + 3, rc.c + winT * winT * 14); drawCar(rc, rc.x, rc.y, false); if (winT > .35 && winT < .4) A.burst(BX + N * CS, BY + EXR * CS + CS / 2, '#fde047', 20, 200, 3);
      const stars = moves <= opt ? 3 : moves <= opt + 3 ? 2 : 1; A.text('Level ' + level + ' clear!   ' + '★'.repeat(stars) + '☆'.repeat(3 - stars), W / 2, 50, 26, '#fde047'); if (winT > 1.5) startLevel(level + 1); }
    else A.text('Level ' + level, W / 2, 44, 28, '#e2e8f0');
    // buttons
    [[hintBtn, '💡 Hint'], [undoBtn, '↶ Undo']].forEach(([b, t]) => { ctx.fillStyle = 'rgba(255,255,255,.12)'; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(b.x, b.y, b.w, b.h, 10) : ctx.rect(b.x, b.y, b.w, b.h); ctx.fill(); A.text(t, b.x + b.w / 2, b.y + b.h / 2, 14, '#e2e8f0'); });
    A.text(`Moves ${moves}  ·  Best possible ${opt}`, 160, 608, 15, '#94a3b8');
    if (msgT > 0) { msgT -= dt; A.text(msg, W / 2, 570, 14, `rgba(253,224,71,${Math.min(1, msgT)})`); }
    if (mode === 'idle') A.text('Traffic Escape', W / 2, 360, 38, 'rgba(255,255,255,.2)');
    pad.endFrame();
  });
  cars = []; gen(1); A.onStart(start); A.hud(4, A.bestScore()); A.hud(1, 1); A.hud(2, 0); A.hud(3, opt);
})();
