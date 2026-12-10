(() => {
  const SQ = 70, BX = 40, BY = 60, A = Arcade2D({key: 'chessmate', w: 640, h: 690, bg: '#1e1b2e', bestHud: 4});
  const {W, H, ctx, p} = A;
  const VAL = {P: 100, N: 320, B: 335, R: 500, Q: 900, K: 0}, GL = {K: '♚', Q: '♛', R: '♜', B: '♝', N: '♞', P: '♟'};
  const LEVELS = ['Easy', 'Medium', 'Hard'], DEPTH = [1, 3, 4];
  let st, sel = null, legalSel = [], mode = 'idle', T = 0, level = 1, last = null, thinkT = 0, moves = 0, msg = '', captured = {w: [], b: []}, hist = [];
  const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR';
  function fromFen(f) { const b = Array(64).fill(null); f.split('/').forEach((row, r) => { let c = 0; for (const ch of row) { if (/\d/.test(ch)) c += +ch; else { b[r * 8 + c++] = (ch === ch.toUpperCase() ? 'w' : 'b') + ch.toUpperCase(); } } }); return {b, side: 'w', ep: -1, cr: {wK: 1, wQ: 1, bK: 1, bQ: 1}}; }
  const inB = (r, c) => r >= 0 && r < 8 && c >= 0 && c < 8;
  const KN = [[1, 2], [2, 1], [-1, 2], [-2, 1], [1, -2], [2, -1], [-1, -2], [-2, -1]], KG = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
  function attacked(b, sq, by) {
    const r = sq >> 3, c = sq & 7, dir = by === 'w' ? 1 : -1; // white pawns attack upward (r-1) so they sit at r+1 relative to target
    for (const dc of [-1, 1]) { const rr = r + dir, cc = c + dc; if (inB(rr, cc) && b[rr * 8 + cc] === by + 'P') return true; }
    for (const [dr, dc] of KN) { const rr = r + dr, cc = c + dc; if (inB(rr, cc) && b[rr * 8 + cc] === by + 'N') return true; }
    for (const [dr, dc] of KG) { const rr = r + dr, cc = c + dc; if (inB(rr, cc) && b[rr * 8 + cc] === by + 'K') return true; }
    for (const [dr, dc] of KG) { let rr = r + dr, cc = c + dc; while (inB(rr, cc)) { const q = b[rr * 8 + cc]; if (q) { if (q[0] === by && (q[1] === 'Q' || (dr && dc ? q[1] === 'B' : q[1] === 'R'))) return true; break; } rr += dr; cc += dc; } }
    return false;
  }
  function pseudo(s) {
    const {b, side, ep, cr} = s, out = [], dir = side === 'w' ? -1 : 1, opp = side === 'w' ? 'b' : 'w', add = (f, t, x) => out.push(Object.assign({f, t}, x));
    for (let sq = 0; sq < 64; sq++) { const pc = b[sq]; if (!pc || pc[0] !== side) continue; const t = pc[1], r = sq >> 3, c = sq & 7;
      if (t === 'P') { const r1 = r + dir, pr = r1 === 0 || r1 === 7;
        if (inB(r1, c) && !b[r1 * 8 + c]) { add(sq, r1 * 8 + c, pr ? {promo: 'Q'} : null); const st0 = side === 'w' ? 6 : 1; if (r === st0 && !b[(r + 2 * dir) * 8 + c]) add(sq, (r + 2 * dir) * 8 + c, {dbl: (r + dir) * 8 + c}); }
        for (const dc of [-1, 1]) { const cc = c + dc; if (cc < 0 || cc > 7) continue; const to = r1 * 8 + cc; if (b[to] && b[to][0] === opp) add(sq, to, pr ? {promo: 'Q'} : null); else if (to === ep) add(sq, to, {ep: 1}); } }
      else if (t === 'N' || t === 'K') { for (const [dr, dc] of (t === 'N' ? KN : KG)) { const rr = r + dr, cc = c + dc; if (!inB(rr, cc)) continue; const q = b[rr * 8 + cc]; if (!q || q[0] === opp) add(sq, rr * 8 + cc); }
        if (t === 'K') { const home = side === 'w' ? 60 : 4; if (sq === home && !attacked(b, sq, opp)) { if (cr[side + 'K'] && !b[home + 1] && !b[home + 2] && b[home + 3] === side + 'R' && !attacked(b, home + 1, opp) && !attacked(b, home + 2, opp)) add(sq, home + 2, {castle: 'K'}); if (cr[side + 'Q'] && !b[home - 1] && !b[home - 2] && !b[home - 3] && b[home - 4] === side + 'R' && !attacked(b, home - 1, opp) && !attacked(b, home - 2, opp)) add(sq, home - 2, {castle: 'Q'}); } } }
      else { const dirs = t === 'R' ? KG.slice(0, 4) : t === 'B' ? KG.slice(4) : KG; for (const [dr, dc] of dirs) { let rr = r + dr, cc = c + dc; while (inB(rr, cc)) { const q = b[rr * 8 + cc]; if (!q) add(sq, rr * 8 + cc); else { if (q[0] === opp) add(sq, rr * 8 + cc); break; } rr += dr; cc += dc; } } }
    }
    return out;
  }
  function play(s, m) {
    const b = s.b.slice(), pc = b[m.f], side = s.side, cr = Object.assign({}, s.cr); b[m.t] = m.promo ? side + m.promo : pc; b[m.f] = null;
    if (m.ep) b[(m.f >> 3) * 8 + (m.t & 7)] = null;
    if (m.castle) { const home = side === 'w' ? 56 : 0; if (m.castle === 'K') { b[home + 5] = b[home + 7]; b[home + 7] = null; } else { b[home + 3] = b[home]; b[home] = null; } }
    if (pc[1] === 'K') { cr[side + 'K'] = cr[side + 'Q'] = 0; } if (m.f === 63 || m.t === 63) cr.wK = 0; if (m.f === 56 || m.t === 56) cr.wQ = 0; if (m.f === 7 || m.t === 7) cr.bK = 0; if (m.f === 0 || m.t === 0) cr.bQ = 0;
    return {b, side: side === 'w' ? 'b' : 'w', ep: m.dbl !== undefined ? m.dbl : -1, cr};
  }
  const kingSq = (b, side) => b.indexOf(side + 'K');
  const inCheck = s => attacked(s.b, kingSq(s.b, s.side), s.side === 'w' ? 'b' : 'w');
  const legal = s => pseudo(s).filter(m => { const n = play(s, m); return !attacked(n.b, kingSq(n.b, s.side), n.side); });
  function evalS(s) { let v = 0; for (let sq = 0; sq < 64; sq++) { const pc = s.b[sq]; if (!pc) continue; const r = sq >> 3, c = sq & 7, w = pc[0] === 'w', t = pc[1]; let x = VAL[t]; const cen = (3.5 - Math.abs(c - 3.5)) + (3.5 - Math.abs(r - 3.5)); if (t === 'N' || t === 'B') x += cen * 5; if (t === 'P') x += (w ? 7 - r : r) * 4 + (c > 1 && c < 6 ? cen : 0); if (t === 'Q') x += cen; if (t === 'K') x += (w ? r - 6 : 1 - r) * 0 - cen * 2 * (pc[0] === 'w' ? 0 : 0); v += w ? x : -x; } return s.side === 'w' ? v : -v; }
  function search(s, d, a, b) {
    const ms = legal(s); if (!ms.length) return inCheck(s) ? -90000 - d : 0; if (d === 0) return evalS(s);
    ms.sort((x, y) => (s.b[y.t] ? VAL[s.b[y.t][1]] * 10 - VAL[s.b[y.f][1]] : 0) - (s.b[x.t] ? VAL[s.b[x.t][1]] * 10 - VAL[s.b[x.f][1]] : 0));
    for (const m of ms) { const sc = -search(play(s, m), d - 1, -b, -a); if (sc >= b) return b; if (sc > a) a = sc; } return a;
  }
  function aiMove() {
    const ms = legal(st); if (!ms.length) return null; const d = DEPTH[level]; let best = [], bs = -1e9;
    ms.forEach(m => { const sc = -search(play(st, m), d - 1, -1e9, 1e9) + (level === 0 ? Math.random() * 160 : Math.random() * 6); if (sc > bs + 1e-6) { bs = sc; best = [m]; } else if (Math.abs(sc - bs) < 1e-6) best.push(m); });
    return best[(Math.random() * best.length) | 0];
  }
  function doMove(m) {
    const cap = st.b[m.t] || (m.ep ? st.b[(m.f >> 3) * 8 + (m.t & 7)] : null); if (cap) captured[cap[0]].push(cap[1]); hist.push(st); last = {f: m.f, t: m.t}; const mover = st.side; st = play(st, m); sel = null; legalSel = [];
    A.beep(cap ? 220 : 400, .06, cap ? 'square' : 'triangle', .05); if (cap) A.burst(BX + (m.t & 7) * SQ + SQ / 2, BY + (m.t >> 3) * SQ + SQ / 2, '#fcd34d', 8, 100, 2.5); if (mover === 'w') moves++;
    const ms = legal(st), chk = inCheck(st); hudUpdate();
    if (!ms.length) { mode = 'over'; if (chk) { const win = mover === 'w', sc = win ? 100 * (level + 1) + Math.max(0, 60 - moves) : 0, isNew = win ? A.best(sc) : false; msg = win ? 'Checkmate!' : 'Checkmate'; A.show(win ? 'Checkmate — you win!' : 'Checkmate — you lose', win ? `Beaten the ${LEVELS[level]} computer in ${moves} moves. Score ${sc}${isNew ? ' — new best!' : ''}` : 'The computer got you this time.', 'Play again'); A.beep(win ? 880 : 150, .4, 'triangle'); } else { A.show('Stalemate', 'No legal moves — the game is a draw.', 'Play again'); } return; }
    if (chk) { msg = 'Check!'; A.beep(700, .1, 'square', .05); } else msg = '';
    if (insufficient()) { mode = 'over'; A.show('Draw', 'Insufficient material to checkmate.', 'Play again'); return; }
    if (st.side === 'b') { mode = 'think'; thinkT = .45; } else mode = 'play';
  }
  function insufficient() { const pcs = st.b.filter(Boolean).filter(x => x[1] !== 'K'); return pcs.length === 0 || (pcs.length === 1 && 'BN'.includes(pcs[0][1])); }
  const matDiff = () => st.b.reduce((a, pc) => a + (pc ? (pc[0] === 'w' ? 1 : -1) * VAL[pc[1]] : 0), 0);
  const hudUpdate = () => { A.hud(1, moves); A.hud(2, (matDiff() > 0 ? '+' : '') + matDiff() / 100); A.hud(3, LEVELS[level]); };
  function start() { st = fromFen(START); sel = null; legalSel = []; last = null; moves = 0; captured = {w: [], b: []}; hist = []; msg = ''; mode = 'play'; hudUpdate(); A.status('You play white. Click a piece, then a highlighted square. Pawns auto-promote to queens.'); }
  const btns = LEVELS.map((n, i) => ({x: 170 + i * 110, y: 640, w: 100, h: 34, i}));
  A.loop(dt => {
    T += dt; ctx.fillStyle = '#1e1b2e'; ctx.fillRect(0, 0, W, H); if (!st) return;
    if (mode === 'play' && p.justDown) {
      const b = btns.find(b => p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h);
      if (b) { level = b.i; hudUpdate(); A.beep(500, .04, 'square', .03); }
      else { const c = Math.floor((p.x - BX) / SQ), r = Math.floor((p.y - BY) / SQ); if (inB(r, c)) { const sq = r * 8 + c, mv = legalSel.find(m => m.t === sq); if (mv) doMove(mv); else if (st.b[sq] && st.b[sq][0] === 'w') { sel = sq; legalSel = legal(st).filter(m => m.f === sq); } else { sel = null; legalSel = []; } } }
    }
    if (mode === 'think') { thinkT -= dt; if (thinkT <= 0) { const m = aiMove(); if (m) doMove(m); } }
    ctx.fillStyle = '#3b2f2f'; ctx.fillRect(BX - 14, BY - 14, 8 * SQ + 28, 8 * SQ + 28);
    for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) { ctx.fillStyle = (r + c) % 2 ? '#b58863' : '#f0d9b5'; ctx.fillRect(BX + c * SQ, BY + r * SQ, SQ, SQ); if (last && (last.f === r * 8 + c || last.t === r * 8 + c)) { ctx.fillStyle = 'rgba(250,204,21,.38)'; ctx.fillRect(BX + c * SQ, BY + r * SQ, SQ, SQ); } }
    ctx.font = '700 11px sans-serif'; ctx.textBaseline = 'top'; for (let i = 0; i < 8; i++) { ctx.fillStyle = i % 2 ? '#f0d9b5' : '#b58863'; ctx.textAlign = 'left'; ctx.fillText(8 - i, BX + 3, BY + i * SQ + 3); ctx.textAlign = 'right'; ctx.fillStyle = (7 + i) % 2 ? '#f0d9b5' : '#b58863'; ctx.fillText('abcdefgh'[i], BX + i * SQ + SQ - 3, BY + 8 * SQ - 14); }
    if (mode !== 'idle' && inCheck(st)) { const k = kingSq(st.b, st.side), kr = k >> 3, kc = k & 7, g = ctx.createRadialGradient(BX + kc * SQ + SQ / 2, BY + kr * SQ + SQ / 2, 4, BX + kc * SQ + SQ / 2, BY + kr * SQ + SQ / 2, SQ / 1.4); g.addColorStop(0, 'rgba(239,68,68,.9)'); g.addColorStop(1, 'rgba(239,68,68,0)'); ctx.fillStyle = g; ctx.fillRect(BX + kc * SQ, BY + kr * SQ, SQ, SQ); }
    if (sel !== null) { ctx.fillStyle = 'rgba(56,189,248,.45)'; ctx.fillRect(BX + (sel & 7) * SQ, BY + (sel >> 3) * SQ, SQ, SQ); }
    legalSel.forEach(m => { const x = BX + (m.t & 7) * SQ + SQ / 2, y = BY + (m.t >> 3) * SQ + SQ / 2; ctx.fillStyle = st.b[m.t] ? 'rgba(239,68,68,.5)' : 'rgba(30,41,59,.4)'; ctx.beginPath(); ctx.arc(x, y, st.b[m.t] ? SQ / 2 - 4 : 11, 0, 6.283); if (st.b[m.t]) { ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(239,68,68,.55)'; ctx.stroke(); } else ctx.fill(); });
    ctx.font = '54px "Segoe UI Symbol","Noto Sans Symbols 2","Apple Symbols",serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (let sq = 0; sq < 64; sq++) { const pc = st.b[sq]; if (!pc) continue; const x = BX + (sq & 7) * SQ + SQ / 2, y = BY + (sq >> 3) * SQ + SQ / 2 + 3, w = pc[0] === 'w'; ctx.lineWidth = 3; ctx.strokeStyle = w ? '#1f2937' : '#f8fafc'; ctx.strokeText(GL[pc[1]] + '︎', x, y); ctx.fillStyle = w ? '#ffffff' : '#111827'; ctx.fillText(GL[pc[1]] + '︎', x, y); }
    A.text(mode === 'think' ? 'Computer is thinking…' : mode === 'play' ? (msg || 'Your move') : msg, W / 2, 30, 18, msg ? '#fca5a5' : '#e2e8f0');
    LEVELS.forEach((n, i) => { const b = btns[i]; ctx.fillStyle = level === i ? '#6366f1' : 'rgba(255,255,255,.1)'; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(b.x, b.y, b.w, b.h, 9) : ctx.rect(b.x, b.y, b.w, b.h); ctx.fill(); A.text(n, b.x + b.w / 2, b.y + b.h / 2, 14, '#fff'); });
    A.text('Level', 120, 657, 13, '#94a3b8');
    if (mode === 'idle') A.text('ChessMate', W / 2, BY + 4 * SQ, 44, 'rgba(0,0,0,.4)');
  });
  st = fromFen(START); A.onStart(start); A.hud(4, A.bestScore()); A.hud(1, 0); A.hud(2, '0'); A.hud(3, 'Medium');
})();
