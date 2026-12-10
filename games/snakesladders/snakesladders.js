(() => {
  const CS = 54, B = CS * 10, A = Arcade2D({key: 'snakesladders', w: B, h: B + 86, bg: '#1a1033', bestHud: 4});
  const {W, H, ctx, p, rnd} = A;
  const pad = TouchPad(A.wrap, {});
  const LAD = {4: 14, 9: 31, 20: 38, 28: 84, 40: 59, 51: 67, 63: 81, 71: 91}, SNK = {17: 7, 54: 34, 62: 19, 64: 60, 87: 24, 93: 73, 95: 75, 99: 78};
  const PL = [{n: 'You', c: '#38bdf8'}, {n: 'Rex', c: '#f87171'}, {n: 'Mia', c: '#4ade80'}, {n: 'Leo', c: '#fbbf24'}];
  let pos, turn, mode = 'idle', T = 0, die = 1, rollT = 0, moveQ = [], stepT = 0, slide = null, rolls = 0, extra = false, winner = -1, msg = '', botT = 0;
  const cellXY = n => { const i = n - 1, r = Math.floor(i / 10), c = r % 2 ? 9 - (i % 10) : i % 10; return [c * CS + CS / 2, (9 - r) * CS + CS / 2]; };

  function start() { pos = [0, 0, 0, 0]; turn = 0; mode = 'wait'; rolls = 0; winner = -1; msg = 'Your turn — click the dice or press Space'; moveQ = []; slide = null; A.hud(1, 0); A.hud(2, 'You'); A.hud(3, 0); A.status('Click the dice (or press Space) to roll. First to 100 wins — ladders up, snakes down!'); }
  function roll() { if (mode !== 'wait') return; mode = 'rolling'; rollT = .7; A.beep(300, .05, 'square', .03); }
  function afterRoll(n) {
    die = n; rolls += turn === 0 ? 1 : 0; A.hud(3, rolls); const from = pos[turn]; let to = from + n; if (to > 100) { msg = `${PL[turn].n} rolled ${n} — needs an exact roll`; to = from; } else msg = `${PL[turn].n} rolled ${n}`;
    moveQ = []; for (let k = from + 1; k <= to; k++) moveQ.push(k); extra = n === 6; stepT = 0; mode = 'moving'; A.hud(1, pos[0]);
  }
  function landed() {
    const p0 = pos[turn]; if (LAD[p0]) { slide = {to: LAD[p0], t: 0, from: p0, up: true}; msg = `${PL[turn].n} climbs a ladder!`; A.beep(700, .15, 'triangle'); mode = 'sliding'; }
    else if (SNK[p0]) { slide = {to: SNK[p0], t: 0, from: p0, up: false}; msg = `${PL[turn].n} slips down a snake!`; A.beep(150, .3, 'sawtooth', .06); mode = 'sliding'; }
    else finishTurn();
  }
  function finishTurn() {
    if (pos[turn] === 100) { winner = turn; mode = 'over'; const wins = A.bestScore() + (turn === 0 ? 1 : 0); if (turn === 0) A.best(wins); A.show(turn === 0 ? 'You won!' : PL[turn].n + ' wins', turn === 0 ? `You reached 100 in ${rolls} rolls!` : `${PL[turn].n} got to 100 first. Better luck next time!`, 'Play again'); A.beep(turn === 0 ? 880 : 200, .3, 'triangle'); return; }
    if (!extra) turn = (turn + 1) % 4; else msg += ' — rolls again!'; A.hud(2, PL[turn].n); mode = 'wait'; botT = .7; A.hud(1, pos[0]);
  }
  function drawDie(cx, cy, s, v, spin) {
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(spin); ctx.fillStyle = '#fff'; ctx.shadowColor = 'rgba(0,0,0,.4)'; ctx.shadowBlur = 8; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(-s / 2, -s / 2, s, s, 8) : ctx.rect(-s / 2, -s / 2, s, s); ctx.fill(); ctx.shadowBlur = 0; ctx.fillStyle = '#111';
    const P = {1: [[0, 0]], 2: [[-1, -1], [1, 1]], 3: [[-1, -1], [0, 0], [1, 1]], 4: [[-1, -1], [1, -1], [-1, 1], [1, 1]], 5: [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]], 6: [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1]]}; P[v].forEach(([x, y]) => { ctx.beginPath(); ctx.arc(x * s * .26, y * s * .26, s * .07, 0, 6.283); ctx.fill(); }); ctx.restore();
  }
  pos = [0, 0, 0, 0]; turn = 0;
  A.loop(dt => {
    T += dt; ctx.fillStyle = '#1a1033'; ctx.fillRect(0, 0, W, H);
    for (let r = 0; r < 10; r++) for (let c = 0; c < 10; c++) { const n = (r % 2 ? 9 - c : c) + (9 - r) * 10 + 1; ctx.fillStyle = (r + c) % 2 ? '#fde68a' : '#fcd5a1'; if (LAD[n]) ctx.fillStyle = '#bbf7d0'; if (SNK[n]) ctx.fillStyle = '#fecaca'; ctx.fillRect(c * CS, r * CS, CS, CS); ctx.fillStyle = 'rgba(60,30,10,.65)'; ctx.font = '700 11px "Space Grotesk",sans-serif'; ctx.textAlign = 'left'; ctx.textBaseline = 'top'; ctx.fillText(String(n), c * CS + 4, r * CS + 3); }
    ctx.strokeStyle = '#7c4a1e'; ctx.lineWidth = 4; ctx.strokeRect(0, 0, B, B);
    Object.entries(LAD).forEach(([a, b]) => { const [x1, y1] = cellXY(+a), [x2, y2] = cellXY(b), L = Math.hypot(x2 - x1, y2 - y1), nx = (y2 - y1) / L * 7, ny = -(x2 - x1) / L * 7; ctx.strokeStyle = '#a16207'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(x1 + nx, y1 + ny); ctx.lineTo(x2 + nx, y2 + ny); ctx.moveTo(x1 - nx, y1 - ny); ctx.lineTo(x2 - nx, y2 - ny); ctx.stroke(); ctx.lineWidth = 3; ctx.beginPath(); for (let k = 1; k < L / 18; k++) { const t = k * 18 / L; ctx.moveTo(x1 + (x2 - x1) * t + nx, y1 + (y2 - y1) * t + ny); ctx.lineTo(x1 + (x2 - x1) * t - nx, y1 + (y2 - y1) * t - ny); } ctx.stroke(); });
    Object.entries(SNK).forEach(([a, b], i) => { const [x1, y1] = cellXY(+a), [x2, y2] = cellXY(b), L = Math.hypot(x2 - x1, y2 - y1), nx = (y2 - y1) / L, ny = -(x2 - x1) / L; ctx.strokeStyle = `hsl(${130 + i * 25},60%,38%)`; ctx.lineWidth = 9; ctx.lineCap = 'round'; ctx.beginPath(); for (let k = 0; k <= 24; k++) { const t = k / 24, w = Math.sin(t * Math.PI * 3) * 14 * (1 - t * .3); const x = x1 + (x2 - x1) * t + nx * w, y = y1 + (y2 - y1) * t + ny * w; k ? ctx.lineTo(x, y) : ctx.moveTo(x, y); } ctx.stroke(); ctx.fillStyle = `hsl(${130 + i * 25},60%,32%)`; ctx.beginPath(); ctx.arc(x1, y1, 11, 0, 6.283); ctx.fill(); ctx.fillStyle = '#fff'; ctx.fillRect(x1 - 6, y1 - 5, 4, 4); ctx.fillRect(x1 + 2, y1 - 5, 4, 4); ctx.fillStyle = '#111'; ctx.fillRect(x1 - 5, y1 - 4, 2, 2); ctx.fillRect(x1 + 3, y1 - 4, 2, 2); ctx.strokeStyle = '#dc2626'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x1, y1 + 10); ctx.lineTo(x1, y1 + 15); ctx.stroke(); });
    if (mode === 'wait') { botT -= dt; if (turn !== 0 && botT <= 0) roll(); else if (turn === 0 && (p.justDown || pad.keyHit(' ') || pad.keyHit('r'))) roll(); }
    if (mode === 'rolling') { rollT -= dt; die = ((T * 40) % 6 | 0) + 1; if (rollT <= 0) afterRoll(1 + ((Math.random() * 6) | 0)); }
    if (mode === 'moving') { stepT -= dt; if (stepT <= 0) { if (moveQ.length) { pos[turn] = moveQ.shift(); stepT = .17; A.beep(520 + pos[turn] % 12 * 20, .04, 'triangle', .02); } else landed(); } }
    if (mode === 'sliding') { slide.t += dt * 1.6; if (slide.t >= 1) { pos[turn] = slide.to; slide = null; finishTurn(); } }
    PL.forEach((pl, i) => {
      const n = pos[i]; let X, Y;
      if (i === turn && mode === 'sliding' && slide) { const [x1, y1] = cellXY(slide.from), [x2, y2] = cellXY(slide.to); X = x1 + (x2 - x1) * slide.t; Y = y1 + (y2 - y1) * slide.t; } else if (n) [X, Y] = cellXY(n); else { X = 18 + i * 20; Y = B + 12; }
      const off = [[-9, -9], [9, -9], [-9, 9], [9, 9]][i], sx = n ? X + off[0] * .8 : X, sy = (n ? Y + off[1] * .8 : Y) - (i === turn && mode === 'moving' ? Math.abs(Math.sin(T * 20)) * 5 : 0);
      ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.beginPath(); ctx.ellipse(sx, sy + 9, 9, 4, 0, 0, 6.283); ctx.fill(); ctx.fillStyle = pl.c; ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(sx, sy, 10, 0, 6.283); ctx.fill(); ctx.stroke(); ctx.fillStyle = '#111'; ctx.font = '800 11px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(pl.n[0], sx, sy + 1);
    });
    // bottom panel
    ctx.fillStyle = '#241848'; ctx.fillRect(0, B, W, 86); drawDie(W / 2, B + 43, 56, die, mode === 'rolling' ? T * 12 : 0);
    if (mode === 'wait' && turn === 0) { ctx.strokeStyle = `rgba(250,204,21,${.5 + Math.sin(T * 6) * .4})`; ctx.lineWidth = 3; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(W / 2 - 34, B + 9, 68, 68, 12) : ctx.rect(W / 2 - 34, B + 9, 68, 68); ctx.stroke(); A.text('ROLL', W / 2, B + 78, 11, '#fde68a'); }
    A.text(msg, 130, B + 30, 13, '#e9d5ff'); PL.forEach((pl, i) => A.text(`${pl.n}: ${pos[i] || 'start'}`, W - 80, B + 14 + i * 18, 12, i === turn ? pl.c : '#a78bfa', 'center'));
    if (mode === 'idle') A.text('Snakes & Ladders', W / 2, B / 2, 34, 'rgba(0,0,0,.45)');
    pad.endFrame();
  });
  A.onStart(start); A.hud(4, A.bestScore()); A.hud(1, 0); A.hud(2, 'You'); A.hud(3, 0);
})();
