(() => {
  const A = Arcade2D({key: 'carrompool', w: 600, h: 720, bg: '#2a1608', bestHud: 4});
  const {W, H, ctx, p} = A;
  const L = 30, R = 570, TP = 60, BT = 600, CX = 300, CY = 330, CR = 12, SR = 16, PR = 26, BASE_Y = 540, TOP_Y = 120, TRACK = 665;
  const POCK = [[L + 6, TP + 6], [R - 6, TP + 6], [L + 6, BT - 6], [R - 6, BT - 6]];
  const pad = TouchPad(A.wrap, {});
  let coins = [], striker, mode = 'idle', turn = 0, T = 0, sx = CX, aim = null, you = 0, bot = 0, score = 0, msg = '', msgT = 0, queen = 0, queenPending = -1, shotPots = [], foul = false, botT = 0, sliding = false;
  const hud = () => { A.hud(1, you); A.hud(2, bot); A.hud(3, queen === 0 ? 'on board' : queen === 1 ? 'yours' : 'bot'); };
  function setup() {
    coins = []; const add = (x, y, c) => coins.push({x, y, vx: 0, vy: 0, c, r: CR}); add(CX, CY, 'q');
    for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; add(CX + Math.cos(a) * 26, CY + Math.sin(a) * 26, i % 2 ? 'w' : 'b'); }
    for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6 + Math.PI / 12; add(CX + Math.cos(a) * 50, CY + Math.sin(a) * 50, i % 4 < 2 ? 'w' : 'b'); }
  }
  const own = c => (turn === 0 ? c === 'w' : c === 'b');
  function newStriker() { striker = {x: turn === 0 ? sx : CX, y: turn === 0 ? BASE_Y : TOP_Y, vx: 0, vy: 0, r: SR, s: true}; }
  function start() { setup(); you = bot = 0; queen = 0; queenPending = -1; turn = 0; sx = CX; newStriker(); mode = 'aim'; aim = null; hud(); A.status('Slide the striker along the bottom track, then drag back from the striker to flick. Pocket all 9 white coins!'); }
  const say = t => { msg = t; msgT = 1.4; };
  const moving = () => striker.vx || striker.vy || coins.some(c => c.vx || c.vy);
  function shoot(dx, dy, pw) { const l = Math.hypot(dx, dy) || 1; striker.vx = dx / l * pw * 1500; striker.vy = dy / l * pw * 1500; mode = 'roll'; shotPots = []; foul = false; A.beep(180, .08, 'square', .06); }
  function stepPhys(dt) {
    const all = [striker, ...coins];
    all.forEach(b => { b.x += b.vx * dt; b.y += b.vy * dt; const sp = Math.hypot(b.vx, b.vy); if (sp) { const ns = Math.max(0, sp - (85 + sp * .3) * dt); b.vx *= ns / sp; b.vy *= ns / sp; if (ns < 5) b.vx = b.vy = 0; } });
    for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) { const a = all[i], b = all[j], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy), md = a.r + b.r; if (d < md && d > 0) { const nx = dx / d, ny = dy / d, ov = md - d, ma = a.s ? 2.2 : 1, mb = b.s ? 2.2 : 1; a.x -= nx * ov * mb / (ma + mb); a.y -= ny * ov * mb / (ma + mb); b.x += nx * ov * ma / (ma + mb); b.y += ny * ov * ma / (ma + mb); const rv = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny; if (rv > 0) { const j2 = 1.88 * rv / (1 / ma + 1 / mb); a.vx -= j2 / ma * nx; a.vy -= j2 / ma * ny; b.vx += j2 / mb * nx; b.vy += j2 / mb * ny; if (rv > 50) A.beep(520 + rv * .2, .03, 'triangle', Math.min(.06, rv / 4000)); } } }
    all.forEach(b => { if (b.x < L + b.r) { b.x = L + b.r; b.vx = Math.abs(b.vx) * .75; } if (b.x > R - b.r) { b.x = R - b.r; b.vx = -Math.abs(b.vx) * .75; } if (b.y < TP + b.r) { b.y = TP + b.r; b.vy = Math.abs(b.vy) * .75; } if (b.y > BT - b.r) { b.y = BT - b.r; b.vy = -Math.abs(b.vy) * .75; } });
    for (let i = coins.length - 1; i >= 0; i--) { const c = coins[i]; if (POCK.some(([px, py]) => Math.hypot(c.x - px, c.y - py) < PR)) { coins.splice(i, 1); shotPots.push(c.c); A.burst(c.x, c.y, c.c === 'q' ? '#ef4444' : c.c === 'w' ? '#fff' : '#555', 8, 90, 2); A.beep(140, .1, 'sine', .07); } }
    if (POCK.some(([px, py]) => Math.hypot(striker.x - px, striker.y - py) < PR)) { foul = true; striker.x = -999; striker.vx = striker.vy = 0; }
  }
  function endTurn() {
    let again = false; const mine = shotPots.filter(c => own(c)).length, opp = shotPots.filter(c => c !== 'q' && !own(c)).length, q = shotPots.includes('q');
    const credit = (who, n) => { if (who === 0) you += n; else bot += n; };
    credit(turn, mine); credit(1 - turn, opp);
    if (q) { if (mine > 0) { queen = turn === 0 ? 1 : 2; say(turn === 0 ? 'Queen covered! +3' : 'Bot covers the queen'); } else { queenPending = turn; } }
    else if (queenPending === turn) { if (mine > 0) { queen = turn === 0 ? 1 : 2; say('Queen covered!'); } else { coins.push({x: CX, y: CY, vx: 0, vy: 0, c: 'q', r: CR}); say('Queen not covered — back to centre'); } queenPending = -1; }
    if (queenPending === turn && q) say('Queen potted — cover it!');
    if (foul) { say('Foul! Striker pocketed'); const back = turn === 0 ? you : bot; if (back > 0) { credit(turn, -1); coins.push({x: CX, y: CY, vx: 0, vy: 0, c: turn === 0 ? 'w' : 'b', r: CR}); } again = false; }
    else if (mine > 0 || (q && queenPending === turn)) again = true;
    if (mine) say(`${mine} coin${mine > 1 ? 's' : ''} pocketed`); hud();
    const wLeft = coins.filter(c => c.c === 'w').length, bLeft = coins.filter(c => c.c === 'b').length;
    if (wLeft === 0 || bLeft === 0) { finish(wLeft === 0); return; }
    if (!again) turn = 1 - turn; newStriker(); mode = 'aim'; aim = null; botT = 1; if (turn === 0) sx = Math.max(110, Math.min(490, striker.x));
  }
  function finish(youWin) { mode = 'over'; score = you * 10 + (queen === 1 ? 30 : 0) + (youWin ? 100 + (9 - bot) * 20 : 0); const isNew = A.best(score); A.show(youWin ? 'You win!' : 'Bot wins', `You pocketed ${you}, bot pocketed ${bot}. Score ${score}${isNew ? ' — new best!' : ''}`, 'Play again'); A.beep(youWin ? 880 : 200, .3, 'triangle'); }
  function botShoot() {
    const mine = coins.filter(c => c.c === 'b'), tg = mine.length ? mine : coins; let best = null;
    tg.forEach(c => POCK.forEach(([px, py]) => { const dx = px - c.x, dy = py - c.y, l = Math.hypot(dx, dy), gx = c.x - dx / l * (CR + SR), gy = c.y - dy / l * (CR + SR); for (let x = 130; x <= 470; x += 30) { const ax = gx - x, ay = gy - TOP_Y, al = Math.hypot(ax, ay); if (al < 20 || ay < 10) continue; const cut = (ax * dx + ay * dy) / (al * l); if (cut < .45) continue; const cost = al * .5 + l * .3 - cut * 140 + Math.random() * 30; if (!best || cost < best.cost) best = {cost, x, ax, ay, al, l}; } }));
    if (!best) { striker.x = 100 + Math.random() * 400; shoot(Math.random() - .5, 1, .6); return; }
    striker.x = best.x; const a = Math.atan2(best.ay, best.ax) + (Math.random() - .5) * .07; shoot(Math.cos(a), Math.sin(a), Math.min(1, .38 + (best.al + best.l) / 900));
  }
  function disc(x, y, r, fill, ring) { ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.beginPath(); ctx.arc(x + 2, y + 3, r, 0, 6.283); ctx.fill(); ctx.fillStyle = fill; ctx.beginPath(); ctx.arc(x, y, r, 0, 6.283); ctx.fill(); ctx.strokeStyle = ring; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y, r - 3, 0, 6.283); ctx.stroke(); }
  A.loop(dt => {
    T += dt; const bg = ctx.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, '#3b2210'); bg.addColorStop(1, '#241206'); ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#6b3d17'; ctx.fillRect(L - 22, TP - 22, R - L + 44, BT - TP + 44); ctx.fillStyle = '#f0d9a8'; ctx.fillRect(L, TP, R - L, BT - TP);
    ctx.strokeStyle = '#8b2c1a'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(CX, CY, 70, 0, 6.283); ctx.moveTo(CX + 20, CY); ctx.arc(CX, CY, 20, 0, 6.283); ctx.stroke(); ctx.strokeRect(L + 6, TP + 6, R - L - 12, BT - TP - 12);
    ctx.strokeStyle = '#6b3d17'; ctx.beginPath(); ctx.moveTo(L + 90, BASE_Y + 18); ctx.lineTo(R - 90, BASE_Y + 18); ctx.moveTo(L + 90, BASE_Y - 18); ctx.lineTo(R - 90, BASE_Y - 18); ctx.moveTo(L + 90, TOP_Y + 18); ctx.lineTo(R - 90, TOP_Y + 18); ctx.moveTo(L + 90, TOP_Y - 18); ctx.lineTo(R - 90, TOP_Y - 18); ctx.stroke(); [L + 90, R - 90].forEach(x => [BASE_Y, TOP_Y].forEach(y => { ctx.fillStyle = '#c0392b'; ctx.beginPath(); ctx.arc(x, y, 9, 0, 6.283); ctx.fill(); }));
    POCK.forEach(([x, y]) => { ctx.fillStyle = '#0b0b0b'; ctx.beginPath(); ctx.arc(x, y, PR, 0, 6.283); ctx.fill(); });
    if (mode === 'roll') { for (let s = 0; s < 4; s++) stepPhys(dt / 4); if (!moving()) endTurn(); }
    if (mode === 'aim') {
      if (turn === 0) {
        const k = (pad.key('ArrowRight') || pad.key('d') ? 1 : 0) - (pad.key('ArrowLeft') || pad.key('a') ? 1 : 0); sx = Math.max(110, Math.min(490, sx + k * 260 * dt)); striker.x = sx;
        if (p.justDown) { if (Math.hypot(p.x - striker.x, p.y - striker.y) < 46) aim = {x: p.x, y: p.y}; else if (p.y > BASE_Y + 35) sliding = true; }
        if (p.down && sliding) { sx = Math.max(110, Math.min(490, p.x)); striker.x = sx; } if (!p.down) sliding = false;
        if (aim && p.down) { aim.x = p.x; aim.y = p.y; }
        if (aim) { const dx = striker.x - aim.x, dy = striker.y - aim.y, d = Math.hypot(dx, dy), pw = Math.min(1, d / 150); if (d > 8) { ctx.strokeStyle = 'rgba(40,20,5,.8)'; ctx.setLineDash([7, 6]); ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(striker.x, striker.y); ctx.lineTo(striker.x + dx / d * 260, striker.y + dy / d * 260); ctx.stroke(); ctx.setLineDash([]); }
          ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.fillRect(40, TRACK - 28, 150, 8); ctx.fillStyle = pw > .8 ? '#ef4444' : '#fde047'; ctx.fillRect(40, TRACK - 28, 150 * pw, 8); if (p.justUp) { if (d > 14) shoot(dx, dy, Math.max(.08, pw)); aim = null; } }
      } else { botT -= dt; if (botT <= 0 && !aim) { aim = 1; botShoot(); aim = null; } }
    }
    // slider track
    ctx.fillStyle = 'rgba(255,255,255,.12)'; ctx.fillRect(110, TRACK - 4, 380, 8); if (mode === 'aim' && turn === 0 && striker) { ctx.fillStyle = '#fde68a'; ctx.beginPath(); ctx.arc(sx, TRACK, 15, 0, 6.283); ctx.fill(); A.text('◀ slide striker ▶', CX, TRACK + 34, 12, 'rgba(255,255,255,.6)'); }
    coins.forEach(c => disc(c.x, c.y, c.r, c.c === 'q' ? '#dc2626' : c.c === 'w' ? '#fff7e0' : '#2b2b2b', c.c === 'q' ? '#fecaca' : c.c === 'w' ? '#c9b98a' : '#555'));
    if (striker && striker.x > -900) disc(striker.x, striker.y, SR, '#38bdf8', '#e0f2fe');
    A.text(turn === 0 || mode === 'idle' ? 'Your turn' : 'Bot is aiming…', CX, 28, 18, 'rgba(255,255,255,.85)');
    if (msgT > 0) { msgT -= dt; A.text(msg, CX, CY + 130, 24, `rgba(220,38,38,${Math.min(1, msgT * 2)})`); }
    pad.endFrame();
    if (mode === 'idle') A.text('Carrom Pool', CX, CY + 160, 36, 'rgba(60,30,10,.6)');
  });
  setup(); turn = 0; newStriker(); A.onStart(start); A.hud(4, A.bestScore()); A.hud(1, 0); A.hud(2, 0); A.hud(3, 'on board');
})();
