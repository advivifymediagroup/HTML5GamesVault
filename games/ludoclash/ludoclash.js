(() => {
  const CS = 36, BX = 30, BY = 56, A = Arcade2D({key: 'ludoclash', w: 600, h: 690, bg: '#1b2140', bestHud: 4});
  const {W, H, ctx, p} = A;
  const pad = TouchPad(A.wrap, {});
  const NAMES = ['You', 'Green', 'Yellow', 'Blue'], COL = ['#ef4444', '#22c55e', '#eab308', '#3b82f6'], LIGHT = ['#fecaca', '#bbf7d0', '#fef08a', '#bfdbfe'];
  const RING = []; (() => { const a = (c, r) => RING.push([c, r]); for (let c = 1; c <= 5; c++) a(c, 6); for (let r = 5; r >= 0; r--) a(6, r); a(7, 0); a(8, 0); for (let r = 1; r <= 5; r++) a(8, r); for (let c = 9; c <= 14; c++) a(c, 6); a(14, 7); a(14, 8); for (let c = 13; c >= 9; c--) a(c, 8); for (let r = 9; r <= 14; r++) a(8, r); a(7, 14); a(6, 14); for (let r = 13; r >= 9; r--) a(6, r); for (let c = 5; c >= 0; c--) a(c, 8); a(0, 7); a(0, 6); })();
  const ROUTE = [null].concat(RING.slice(0, 51), [[1, 7], [2, 7], [3, 7], [4, 7], [5, 7]]); // p = 1..56, 57 = home
  const rot = (k, [c, r]) => k === 0 ? [c, r] : k === 1 ? [14 - r, c] : k === 2 ? [14 - c, 14 - r] : [r, 14 - c];
  const BASE = [[2, 2], [4, 2], [2, 4], [4, 4]], SAFE = new Set(); for (let k = 0; k < 4; k++) [1, 9].forEach(p => SAFE.add(rot(k, ROUTE[p]).join(',')));
  let tk, turn, mode = 'idle', T = 0, die = 1, rollT = 0, legal = [], botT = 0, moving = null, extra = false, sixes = 0, msg = '', rolls = 0, winner = -1, captures = 0;
  const cellXY = ([c, r]) => [BX + (c + .5) * CS, BY + (r + .5) * CS];
  const rotU = (k, [u, v]) => { for (let n = 0; n < k; n++) [u, v] = [15 - v, u]; return [u, v]; };
  function posOf(k, i, pp) { const q = pp === undefined ? tk[k][i].p : pp; if (q === 0) { const [u, v] = rotU(k, BASE[i]); return [BX + u * CS, BY + v * CS]; } if (q === 57) { const [u, v] = rotU(k, [6.75, 7.5 + (i - 1.5) * .28]); return [BX + u * CS, BY + v * CS]; } return cellXY(rot(k, ROUTE[q])); }
  const hud = () => { A.hud(1, tk[0].filter(t => t.p === 57).length + '/4'); A.hud(2, NAMES[turn]); A.hud(3, rolls); };
  function start() { tk = [0, 1, 2, 3].map(() => [0, 1, 2, 3].map(() => ({p: 0}))); turn = 0; mode = 'wait'; die = 1; rolls = 0; sixes = 0; winner = -1; captures = 0; moving = null; msg = 'Your turn — click the dice or press Space'; botT = 0; hud(); A.status('Roll a 6 to bring a token out. Land on opponents to send them home. Get all 4 tokens to the centre!'); }
  function roll() { if (mode !== 'wait') return; mode = 'rolling'; rollT = .6; A.beep(300, .05, 'square', .03); }
  function afterRoll(n) {
    die = n; if (turn === 0) rolls++; legal = []; tk[turn].forEach((t, i) => { if (t.p === 0 ? n === 6 : t.p + n <= 57) legal.push(i); });
    if (n === 6) sixes++; else sixes = 0;
    if (sixes >= 3) { msg = `${NAMES[turn]} rolled three 6s — turn lost`; sixes = 0; return nextTurn(false); }
    if (!legal.length) { msg = `${NAMES[turn]} rolled ${n} — no moves`; return setTimeoutGame(() => nextTurn(n === 6), .8); }
    msg = `${NAMES[turn]} rolled ${n}`; hud();
    if (turn === 0) { if (legal.length === 1) doMove(legal[0]); else mode = 'pick'; } else { botT = .5; mode = 'botpick'; }
  }
  let later = null; function setTimeoutGame(fn, s) { later = {fn, t: s}; mode = 'later'; }
  function doMove(i) { const t = tk[turn][i], from = t.p, to = from === 0 ? 1 : from + die; moving = {k: turn, i, path: [], t: 0}; for (let q = from === 0 ? 1 : from + 1; q <= to; q++) moving.path.push(q); mode = 'moving'; legal = []; }
  function landed(k, i) {
    const t = tk[k][i]; let bonus = die === 6; if (t.p === 57) { bonus = true; A.beep(900, .2, 'triangle', .06); A.burst(...posOf(k, i), COL[k], 14, 140, 3); msg = `${NAMES[k]} gets a token home!`; }
    if (t.p >= 1 && t.p <= 51) { const key = rot(k, ROUTE[t.p]).join(','); if (!SAFE.has(key)) for (let o = 0; o < 4; o++) if (o !== k) tk[o].forEach((u, j) => { if (u.p >= 1 && u.p <= 51 && rot(o, ROUTE[u.p]).join(',') === key) { u.p = 0; bonus = true; msg = `${NAMES[k]} captured ${NAMES[o]}!`; A.beep(160, .25, 'sawtooth', .07); A.burst(...posOf(o, j, 1), COL[o], 14, 150, 3); if (k === 0) captures++; } }); }
    if (tk[k].every(u => u.p === 57)) { winner = k; mode = 'over'; const sc = (k === 0 ? 100 : 0) + tk[0].filter(u => u.p === 57).length * 25 + captures * 10 + (k === 0 ? Math.max(0, 40 - Math.floor(rolls / 2)) : 0), isNew = A.best(sc); A.show(k === 0 ? 'You win!' : NAMES[k] + ' wins', `${k === 0 ? 'All four tokens home! ' : ''}Score ${sc}${isNew ? ' — new best!' : ''}`, 'Play again'); A.beep(k === 0 ? 880 : 200, .3, 'triangle'); return; }
    nextTurn(bonus);
  }
  function nextTurn(again) { if (!again) { turn = (turn + 1) % 4; sixes = 0; } mode = 'wait'; botT = .7; if (turn === 0) msg = again ? 'Roll again!' : 'Your turn — click the dice or press Space'; else msg = `${NAMES[turn]}'s turn`; hud(); }
  function botChoose() {
    let best = -1, bs = -1e9; legal.forEach(i => { const t = tk[turn][i], to = t.p === 0 ? 1 : t.p + die; let s = to * .1 + t.p * .05; if (to === 57) s += 100; if (t.p === 0) s += 55; if (to > 51) s += 25;
      if (to <= 51) { const key = rot(turn, ROUTE[to]).join(','); if (SAFE.has(key)) s += 12; else { for (let o = 0; o < 4; o++) if (o !== turn) tk[o].forEach(u => { if (u.p >= 1 && u.p <= 51 && rot(o, ROUTE[u.p]).join(',') === key) s += 80 + u.p; }); } }
      if (t.p >= 1 && t.p <= 51 && SAFE.has(rot(turn, ROUTE[t.p]).join(','))) s -= 8; if (s > bs) { bs = s; best = i; } }); return best;
  }
  function drawToken(x, y, k, hl, i) { ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.beginPath(); ctx.ellipse(x + 1, y + 7, 11, 4, 0, 0, 6.283); ctx.fill(); ctx.fillStyle = COL[k]; ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y - 2, 11, 0, 6.283); ctx.fill(); ctx.stroke(); ctx.fillStyle = 'rgba(255,255,255,.45)'; ctx.beginPath(); ctx.arc(x - 3, y - 6, 3.5, 0, 6.283); ctx.fill(); if (hl) { ctx.strokeStyle = `rgba(253,224,71,${.55 + Math.sin(T * 9) * .45})`; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(x, y - 2, 15, 0, 6.283); ctx.stroke(); } }
  function drawDie(cx, cy, s, v, spin) { ctx.save(); ctx.translate(cx, cy); ctx.rotate(spin); ctx.fillStyle = '#fff'; ctx.shadowColor = 'rgba(0,0,0,.45)'; ctx.shadowBlur = 8; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(-s / 2, -s / 2, s, s, 8) : ctx.rect(-s / 2, -s / 2, s, s); ctx.fill(); ctx.shadowBlur = 0; ctx.fillStyle = '#111'; const P = {1: [[0, 0]], 2: [[-1, -1], [1, 1]], 3: [[-1, -1], [0, 0], [1, 1]], 4: [[-1, -1], [1, -1], [-1, 1], [1, 1]], 5: [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]], 6: [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1]]}; P[v].forEach(([x, y]) => { ctx.beginPath(); ctx.arc(x * s * .26, y * s * .26, s * .07, 0, 6.283); ctx.fill(); }); ctx.restore(); }
  function drawBoard() {
    ctx.fillStyle = '#f8fafc'; ctx.fillRect(BX, BY, 15 * CS, 15 * CS);
    for (let k = 0; k < 4; k++) { const [x0, y0] = [[0, 0], [9, 0], [9, 9], [0, 9]][k]; ctx.fillStyle = COL[k]; ctx.fillRect(BX + x0 * CS, BY + y0 * CS, 6 * CS, 6 * CS); ctx.fillStyle = '#fff'; ctx.fillRect(BX + (x0 + 1) * CS, BY + (y0 + 1) * CS, 4 * CS, 4 * CS); for (let i = 0; i < 4; i++) { const px = BX + (x0 + BASE[i][0]) * CS, py = BY + (y0 + BASE[i][1]) * CS; ctx.fillStyle = LIGHT[k]; ctx.beginPath(); ctx.arc(px, py, 14, 0, 6.283); ctx.fill(); } }
    ctx.strokeStyle = '#cbd5e1'; ctx.lineWidth = 1; for (let c = 0; c < 15; c++) for (let r = 0; r < 15; r++) { const inArm = (c >= 6 && c <= 8) || (r >= 6 && r <= 8); if (inArm && !(c >= 6 && c <= 8 && r >= 6 && r <= 8)) ctx.strokeRect(BX + c * CS, BY + r * CS, CS, CS); }
    for (let k = 0; k < 4; k++) { ctx.fillStyle = COL[k]; for (let q = 1; q <= 5; q++) { const [x, y] = rot(k, ROUTE[51 + q]); ctx.fillRect(BX + x * CS + 1, BY + y * CS + 1, CS - 2, CS - 2); } const [sx, sy] = rot(k, ROUTE[1]); ctx.fillStyle = LIGHT[k]; ctx.fillRect(BX + sx * CS + 1, BY + sy * CS + 1, CS - 2, CS - 2); }
    SAFE.forEach(s => { const [c, r] = s.split(',').map(Number); ctx.fillStyle = 'rgba(0,0,0,.45)'; ctx.font = '18px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('★', BX + (c + .5) * CS, BY + (r + .5) * CS); });
    const cx = BX + 7.5 * CS, cy = BY + 7.5 * CS;
    [[COL[0], [6, 6], [6, 9]], [COL[1], [6, 6], [9, 6]], [COL[2], [9, 6], [9, 9]], [COL[3], [6, 9], [9, 9]]].forEach(([c, a, b]) => { ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(BX + a[0] * CS, BY + a[1] * CS); ctx.lineTo(BX + b[0] * CS, BY + b[1] * CS); ctx.closePath(); ctx.fill(); });
  }
  A.loop(dt => {
    T += dt; ctx.fillStyle = '#1b2140'; ctx.fillRect(0, 0, W, H); if (!tk) return; drawBoard();
    if (mode === 'later') { later.t -= dt; if (later.t <= 0) { const f = later.fn; later = null; f(); } }
    if (mode === 'wait') { botT -= dt; if (turn !== 0 && botT <= 0) roll(); else if (turn === 0 && (p.justDown && p.y > BY + 15 * CS + 5 || pad.keyHit(' ') || pad.keyHit('r') || (p.justDown && Math.hypot(p.x - W / 2, p.y - (BY + 15 * CS + 55)) < 50))) roll(); }
    if (mode === 'rolling') { rollT -= dt; die = ((T * 40) % 6 | 0) + 1; if (rollT <= 0) afterRoll(1 + ((Math.random() * 6) | 0)); }
    if (mode === 'botpick') { botT -= dt; if (botT <= 0) doMove(botChoose()); }
    if (mode === 'pick' && p.justDown) { for (const i of legal) { const [x, y] = posOf(0, i); if (Math.hypot(p.x - x, p.y - 2 - y) < 20) { doMove(i); break; } } if (mode === 'pick' && legal.length) { /* allow clicking a target cell too */ } }
    if (mode === 'moving') { moving.t -= dt; if (moving.t <= 0) { if (moving.path.length) { tk[moving.k][moving.i].p = moving.path.shift(); moving.t = .13; A.beep(500 + tk[moving.k][moving.i].p * 6, .04, 'triangle', .02); } else { const m = moving; moving = null; landed(m.k, m.i); } } }
    // tokens (draw those in same cell offset)
    const drawn = {}; for (let k = 0; k < 4; k++) tk[k].forEach((t, i) => { const [x, y] = posOf(k, i), kk = x + ',' + y; const n = drawn[kk] = (drawn[kk] || 0) + 1; drawToken(x + (n - 1) * 5, y - (n - 1) * 4, k, k === 0 && mode === 'pick' && legal.includes(i), i); });
    // panel
    const py = BY + 15 * CS + 4; ctx.fillStyle = 'rgba(255,255,255,.06)'; ctx.fillRect(0, py, W, H - py); drawDie(W / 2, py + 52, 54, die, mode === 'rolling' ? T * 14 : 0); ctx.strokeStyle = COL[turn]; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(W / 2 - 64, py + 52, 12, 0, 6.283); ctx.stroke(); ctx.fillStyle = COL[turn]; ctx.fill();
    if (mode === 'wait' && turn === 0) { ctx.strokeStyle = `rgba(250,204,21,${.5 + Math.sin(T * 6) * .4})`; ctx.lineWidth = 3; ctx.strokeRect(W / 2 - 34, py + 18, 68, 68); }
    A.text(msg, W / 2, py + 100, 15, '#e0e7ff'); if (mode === 'pick') A.text('Tap a glowing token to move it', W / 2, py + 122, 13, '#fde68a');
    A.text(NAMES.map((n, k) => `${n} ${tk[k].filter(t => t.p === 57).length}/4`).join('   '), W / 2, 28, 14, '#c7d2fe');
    if (mode === 'idle') A.text('Ludo Clash', W / 2, BY + 7.5 * CS, 38, 'rgba(0,0,0,.45)');
    pad.endFrame();
  });
  tk = [0, 1, 2, 3].map(() => [0, 1, 2, 3].map(() => ({p: 0}))); turn = 0; A.onStart(start); A.hud(4, A.bestScore()); A.hud(1, '0/4'); A.hud(2, 'You'); A.hud(3, 0);
})();
