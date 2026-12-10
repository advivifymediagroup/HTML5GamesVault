(() => {
  const A = Arcade2D({key: 'poolmaster', w: 800, h: 470, bg: '#0b3d2a', bestHud: 4});
  const {W, H, ctx, p} = A;
  const L = 52, R = 748, TP = 56, BT = 414, BR = 11, PR = 21, MAXSHOTS = 22;
  const POCKETS = [[L, TP], [W / 2, TP - 6], [R, TP], [L, BT], [W / 2, BT + 6], [R, BT]];
  const COL = ['#fff', '#facc15', '#2563eb', '#ef4444', '#7c3aed', '#f97316', '#16a34a', '#7f1d1d', '#111827', '#facc15'];
  let balls = [], cue, mode = 'idle', T = 0, shots = 0, score = 0, next = 1, msg = '', msgT = 0, aim = null, combo = 0, potted = 0, lastHit = 0, sunk = [];
  const hud = () => { A.hud(1, score); A.hud(2, MAXSHOTS - shots); A.hud(3, next > 9 ? '—' : next); };
  function rack() {
    balls = []; cue = {id: 0, x: 220, y: (TP + BT) / 2, vx: 0, vy: 0}; balls.push(cue);
    const order = [1, 2, 3, 4, 9, 5, 6, 7, 8], pos = [[0, 0], [1, -1], [1, 1], [2, -2], [2, 0], [2, 2], [3, -1], [3, 1], [4, 0]];
    // diamond: rows 1,2,3,2,1
    const rows = [[0], [-1, 1], [-2, 0, 2], [-1, 1], [0]], ids = [1, 2, 3, 4, 9, 5, 6, 7, 8]; let k = 0;
    rows.forEach((r, ri) => r.forEach(o => balls.push({id: ids[k++], x: 520 + ri * (BR * 1.76), y: (TP + BT) / 2 + o * (BR * 1.02), vx: 0, vy: 0})));
  }
  function start() { rack(); shots = 0; score = 0; next = 1; combo = 0; potted = 0; sunk = []; mode = 'aim'; aim = null; hud(); A.status('Drag back from anywhere to aim and set power, release to shoot. Pot the balls in order 1→9 for bonus points!'); }
  const moving = () => balls.some(b => Math.hypot(b.vx, b.vy) > 4);
  function say(t) { msg = t; msgT = 1.3; }
  function shoot(dx, dy, pw) { const l = Math.hypot(dx, dy) || 1; cue.vx = dx / l * pw * 1250; cue.vy = dy / l * pw * 1250; shots++; mode = 'roll'; combo = 0; lastHit = 0; hud(); A.beep(200, .06, 'square', .06); }
  function physics(dt) {
    balls.forEach(b => { b.x += b.vx * dt; b.y += b.vy * dt; const sp = Math.hypot(b.vx, b.vy); if (sp > 0) { const ns = Math.max(0, sp - (70 + sp * .22) * dt); b.vx *= ns / sp; b.vy *= ns / sp; if (ns < 4) { b.vx = b.vy = 0; } } });
    for (let i = 0; i < balls.length; i++) for (let j = i + 1; j < balls.length; j++) {
      const a = balls[i], b = balls[j], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy); if (d < BR * 2 && d > 0) {
        const nx = dx / d, ny = dy / d, ov = BR * 2 - d; a.x -= nx * ov / 2; a.y -= ny * ov / 2; b.x += nx * ov / 2; b.y += ny * ov / 2; const rv = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
        if (rv > 0) { a.vx -= rv * nx * .97; a.vy -= rv * ny * .97; b.vx += rv * nx * .97; b.vy += rv * ny * .97; if (rv > 40) A.beep(300 + rv * .3, .03, 'triangle', Math.min(.06, rv / 3000)); if (a === cue && !lastHit) lastHit = b.id; }
      }
    }
    balls.forEach(b => {
      if (b.x < L + BR) { b.x = L + BR; b.vx = Math.abs(b.vx) * .8; } if (b.x > R - BR) { b.x = R - BR; b.vx = -Math.abs(b.vx) * .8; } if (b.y < TP + BR) { b.y = TP + BR; b.vy = Math.abs(b.vy) * .8; } if (b.y > BT - BR) { b.y = BT - BR; b.vy = -Math.abs(b.vy) * .8; }
    });
    for (let i = balls.length - 1; i >= 0; i--) { const b = balls[i]; for (const [px, py] of POCKETS) if (Math.hypot(b.x - px, b.y - py) < PR) { balls.splice(i, 1); pot(b, px, py); break; } }
  }
  function pot(b, px, py) {
    A.burst(px, py, '#fff', 8, 90, 2.2); A.beep(120, .12, 'sine', .07);
    if (b.id === 0) { say('Scratch! −2 shots'); shots += 2; combo = 0;cue = {id: 0, x: 220, y: (TP + BT) / 2, vx: 0, vy: 0}; cue.respawn = true; balls.push(cue); for (let k = 0; k < 40 && balls.some(o => o !== cue && Math.hypot(o.x - cue.x, o.y - cue.y) < BR * 2.2); k++) cue.x -= 14; hud(); return; }
    potted++; combo++; const inOrder = b.id === next || (b.id === 9 && balls.every(o => o.id === 0)); let pts = 100 + (combo > 1 ? 50 * (combo - 1) : 0); if (b.id === next) { pts += 50; next = nextOnTable(); } else if (b.id === 9) { /* early nine: spot it */ }
    score += pts; sunk.push(b.id); say(`Ball ${b.id} potted +${pts}`); hud();
  }
  function nextOnTable() { for (let n = 1; n <= 9; n++) if (balls.some(o => o.id === n)) return n; return 10; }
  function ball(b) {
    ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.beginPath(); ctx.ellipse(b.x + 2, b.y + 3, BR, BR * .85, 0, 0, 6.283); ctx.fill();
    ctx.fillStyle = COL[b.id]; ctx.beginPath(); ctx.arc(b.x, b.y, BR, 0, 6.283); ctx.fill();
    if (b.id === 9) { ctx.fillStyle = '#fff'; ctx.fillRect(b.x - BR, b.y - 4, BR * 2, 8); ctx.save(); ctx.beginPath(); ctx.arc(b.x, b.y, BR, 0, 6.283); ctx.clip(); ctx.fillStyle = '#fff'; ctx.fillRect(b.x - BR, b.y - BR, BR * 2, 5); ctx.fillRect(b.x - BR, b.y + BR - 5, BR * 2, 5); ctx.restore(); }
    if (b.id) { ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(b.x, b.y, 5.2, 0, 6.283); ctx.fill(); ctx.fillStyle = '#111'; ctx.font = '700 7px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(b.id, b.x, b.y + .5); }
    ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.beginPath(); ctx.arc(b.x - 3.5, b.y - 3.5, 2.6, 0, 6.283); ctx.fill();
  }
  function rayHit(ox, oy, dx, dy) { // first thing the cue ball touches along the aim line
    let best = 1200, kind = 'wall', tb = null;
    balls.forEach(b => { if (b === cue) return; const fx = b.x - ox, fy = b.y - oy, t = fx * dx + fy * dy; if (t <= 0) return; const d2 = fx * fx + fy * fy - t * t; if (d2 < (BR * 2) ** 2) { const tt = t - Math.sqrt((BR * 2) ** 2 - d2); if (tt < best) { best = tt; kind = 'ball'; tb = b; } } });
    const tw = [dx > 0 ? (R - BR - ox) / dx : dx < 0 ? (L + BR - ox) / dx : 1e9, dy > 0 ? (BT - BR - oy) / dy : dy < 0 ? (TP + BR - oy) / dy : 1e9].reduce((a, b) => Math.min(a, b)); if (tw < best) { best = tw; kind = 'wall'; tb = null; }
    return {t: best, kind, tb};
  }
  A.loop(dt => {
    T += dt; ctx.fillStyle = '#4a2c14'; ctx.fillRect(0, 0, W, H); const bg = ctx.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, '#6b3f1d'); bg.addColorStop(1, '#3b2110'); ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#7a4a22'; ctx.fillRect(L - 26, TP - 26, R - L + 52, BT - TP + 52); const fg = ctx.createRadialGradient(W / 2, H / 2, 40, W / 2, H / 2, 420); fg.addColorStop(0, '#1f8f58'); fg.addColorStop(1, '#126b3f'); ctx.fillStyle = fg; ctx.fillRect(L, TP, R - L, BT - TP);
    ctx.fillStyle = 'rgba(255,255,255,.35)'; for (let i = 1; i < 8; i++) { ctx.beginPath(); ctx.arc(L + i * (R - L) / 8, TP - 14, 2.5, 0, 6.283); ctx.arc(L + i * (R - L) / 8, BT + 14, 2.5, 0, 6.283); ctx.fill(); }
    POCKETS.forEach(([x, y]) => { ctx.fillStyle = '#05080a'; ctx.beginPath(); ctx.arc(x, y, PR + 2, 0, 6.283); ctx.fill(); });
    if (mode === 'roll') { for (let s = 0; s < 4; s++) physics(dt / 4); if (!moving()) { balls.forEach(b => b.vx = b.vy = 0); const lowest = nextOnTable(); if (!balls.some(b => b.id > 0)) { finish(true); } else if (shots >= MAXSHOTS) finish(false); else { if (lastHit && lastHit !== lowest && !sunk.includes(lowest) && false) say('Foul'); mode = 'aim'; } } }
    if (mode === 'aim') {
      if (p.justDown) aim = {x: p.x, y: p.y};
      if (aim && p.down) { aim.x = p.x; aim.y = p.y; }
      if (aim) { const dx = cue.x - aim.x, dy = cue.y - aim.y, d = Math.hypot(dx, dy), pw = Math.min(1, d / 160), nx = dx / (d || 1), ny = dy / (d || 1);
        if (d > 8) { const h = rayHit(cue.x, cue.y, nx, ny); ctx.strokeStyle = 'rgba(255,255,255,.7)'; ctx.lineWidth = 1.5; ctx.setLineDash([6, 6]); ctx.beginPath(); ctx.moveTo(cue.x, cue.y); ctx.lineTo(cue.x + nx * h.t, cue.y + ny * h.t); ctx.stroke(); ctx.setLineDash([]); ctx.beginPath(); ctx.arc(cue.x + nx * h.t, cue.y + ny * h.t, BR, 0, 6.283); ctx.stroke();
          if (h.tb) { const gx = cue.x + nx * h.t, gy = cue.y + ny * h.t, tx = h.tb.x - gx, ty = h.tb.y - gy, tl = Math.hypot(tx, ty) || 1; ctx.strokeStyle = 'rgba(250,204,21,.85)'; ctx.beginPath(); ctx.moveTo(h.tb.x, h.tb.y); ctx.lineTo(h.tb.x + tx / tl * 48, h.tb.y + ty / tl * 48); ctx.stroke(); } }
        ctx.save(); ctx.translate(cue.x, cue.y); ctx.rotate(Math.atan2(dy, dx)); const back = 18 + pw * 70; ctx.fillStyle = '#d6a15f'; ctx.fillRect(-back - 200, -3, 200, 6); ctx.fillStyle = '#1e293b'; ctx.fillRect(-back - 8, -3, 8, 6); ctx.restore();
        ctx.fillStyle = 'rgba(0,0,0,.4)'; ctx.fillRect(20, H - 22, 170, 10); ctx.fillStyle = pw > .8 ? '#ef4444' : '#fde047'; ctx.fillRect(20, H - 22, 170 * pw, 10);
        if (p.justUp) { if (d > 14) shoot(nx, ny, Math.max(.06, pw)); aim = null; } }
      else if (!aim) A.text('Drag back & release to shoot', W / 2, 30, 15, 'rgba(255,255,255,.7)');
    }
    sunk.slice(-9).forEach((id, i) => ball({id, x: 70 + i * 26, y: H - 16}));
    balls.forEach(ball);
    if (msgT > 0) { msgT -= dt; A.text(msg, W / 2, 28, 22, `rgba(253,224,71,${Math.min(1, msgT * 2)})`); }
    if (mode === 'idle') A.text('Pool Master', W / 2, H / 2 + 60, 40, 'rgba(255,255,255,.55)');
  });
  function finish(clear) { mode = 'over'; if (clear) score += (MAXSHOTS - shots) * 40; hud(); const isNew = A.best(score); A.show(clear ? 'Table cleared!' : 'Out of shots', `Score ${score}${clear ? ` — cleared in ${shots} shots` : ` — ${potted} balls potted`}${isNew ? ' (new best!)' : ''}`, 'Rack again'); A.beep(clear ? 880 : 200, .3, 'triangle'); }
  rack(); A.onStart(start); A.hud(4, A.bestScore()); A.hud(1, 0); A.hud(2, MAXSHOTS); A.hud(3, 1);
})();
