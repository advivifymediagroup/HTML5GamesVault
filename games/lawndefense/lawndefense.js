(() => {
  const A = Arcade2D({key: 'lawndefense', w: 800, h: 520, bg: '#2d5a1b', bestHud: 4});
  const {W, H, ctx, p, rnd} = A;
  const X0 = 110, Y0 = 96, CW = 72, CH = 84, COLS = 9, ROWS = 5, MOW = 62;
  const PL = {
    sun: {name: 'Sunflower', cost: 50, hp: 30, cd: 5, c: '#facc15', ico: '🌻'}, pea: {name: 'Peashooter', cost: 100, hp: 30, cd: 5, c: '#4ade80', ico: '🌱'}, snow: {name: 'Snow Pea', cost: 175, hp: 30, cd: 7, c: '#7dd3fc', ico: '❄️'},
    nut: {name: 'Wall-nut', cost: 50, hp: 90, cd: 14, c: '#a16207', ico: '🥜'}, bomb: {name: 'Cherry Bomb', cost: 150, hp: 20, cd: 20, c: '#ef4444', ico: '🍒'}
  }, ORDER = ['sun', 'pea', 'snow', 'nut', 'bomb'];
  const ZT = {basic: {hp: 12, sp: 11, c: '#7fb069', h: ''}, cone: {hp: 26, sp: 11, c: '#7fb069', h: 'cone'}, bucket: {hp: 52, sp: 10, c: '#7fb069', h: 'bucket'}, runner: {hp: 9, sp: 26, c: '#9ac27a', h: ''}};
  let grid, zs = [], peas = [], suns = [], mowers = [], sel = null, sunAmt, cds, mode = 'idle', T = 0, wave = 0, kills = 0, skyT = 0, spawnQ = [], spawnT = 0, waveT = 0, msg = '', msgT = 0, booms = [];
  const hud = () => { A.hud(1, Math.floor(sunAmt)); A.hud(2, wave + '/8'); A.hud(3, kills); };
  const cellPos = (c, r) => [X0 + c * CW + CW / 2, Y0 + r * CH + CH / 2];
  function start() { grid = Array.from({length: ROWS}, () => Array(COLS).fill(null)); zs = []; peas = []; suns = []; booms = []; mowers = [0, 1, 2, 3, 4].map(r => ({r, x: MOW, on: false})); sel = null; sunAmt = 100; cds = {}; ORDER.forEach(k => cds[k] = 0); wave = 0; kills = 0; skyT = 4; spawnQ = []; waveT = 14; mode = 'play'; hud(); A.status('Pick a plant card, then click a lawn square. Collect falling suns. Stop the zombies reaching your house!'); }
  function nextWave() { wave++; const n = 2 + wave * 2 + (wave === 8 ? 6 : 0); spawnQ = []; for (let i = 0; i < n; i++) { const k = Math.random(); spawnQ.push(wave < 2 ? 'basic' : k < .45 ? 'basic' : k < .65 ? 'runner' : k < .88 ? 'cone' : 'bucket'); if (wave >= 5 && k > .93) spawnQ[i] = 'bucket'; } spawnT = 0; waveT = 26; msg = wave === 8 ? 'FINAL WAVE!' : `Wave ${wave} is coming`; msgT = 2; hud(); A.beep(180, .3, 'sawtooth', .05); }
  function place(c, r) {
    if (!sel || grid[r][c]) return; const d = PL[sel]; if (sunAmt < d.cost || cds[sel] > 0) { A.beep(150, .1, 'square', .04); return; } sunAmt -= d.cost; cds[sel] = d.cd; const [x, y] = cellPos(c, r); grid[r][c] = {k: sel, hp: d.hp, t: sel === 'sun' ? 3 : 0.5, fuse: .85}; A.beep(500, .06, 'triangle', .05); hud(); A.burst(x, y + 20, '#6ee7b7', 6, 60, 2); sel = null;
  }
  A.loop(dt => {
    T += dt;
    // lawn
    ctx.fillStyle = '#2d5a1b'; ctx.fillRect(0, 0, W, H); for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) { ctx.fillStyle = (r + c) % 2 ? '#4c9a2a' : '#5cb338'; ctx.fillRect(X0 + c * CW, Y0 + r * CH, CW, CH); }
    ctx.fillStyle = '#8d6e63'; ctx.fillRect(0, Y0, 48, ROWS * CH); ctx.fillStyle = '#a1887f'; ctx.fillRect(0, Y0 - 6, 52, 6); ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.fillRect(0, 0, W, 86);
    if (mode === 'play') {
      const gdt = dt; skyT -= gdt; if (skyT <= 0) { skyT = rnd(7, 11); suns.push({x: rnd(160, 700), y: -20, ty: rnd(160, 440), v: 0, t: 9, f: 1}); }
      waveT -= gdt; if (waveT <= 0 && wave < 8 && !spawnQ.length) nextWave(); if (wave >= 8 && !spawnQ.length && !zs.length && mode === 'play') win();
      if (spawnQ.length) { spawnT -= gdt; if (spawnT <= 0) { const t = spawnQ.shift(), d = ZT[t], r = (Math.random() * ROWS) | 0; zs.push({t, r, x: W + 20, hp: d.hp, mh: d.hp, slow: 0, eat: null, w: Math.random() * 6}); spawnT = Math.max(.6, 3.2 - wave * .25) * rnd(.6, 1.3); } }
      cds && ORDER.forEach(k => cds[k] = Math.max(0, cds[k] - gdt));
      // plants
      for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) { const q = grid[r][c]; if (!q) continue; const [x, y] = cellPos(c, r); q.t -= gdt;
        if (q.k === 'sun' && q.t <= 0) { q.t = 8; suns.push({x: x + 10, y: y - 10, ty: y + 20, v: -90, t: 9, f: 0}); }
        if ((q.k === 'pea' || q.k === 'snow') && q.t <= 0 && zs.some(z => z.r === r && z.x > x && z.x < W)) { q.t = 1.35; peas.push({x: x + 26, y: y - 8, r, snow: q.k === 'snow'}); A.beep(500, .03, 'square', .02); }
        if (q.k === 'bomb') { q.fuse -= gdt; if (q.fuse <= 0) { zs.forEach(z => { if (Math.abs(z.r - r) <= 1 && Math.abs(z.x - x) < CW * 1.6) z.hp -= 90; }); booms.push({x, y, t: .5}); A.burst(x, y, '#f97316', 30, 220, 4); A.shake(8); A.beep(90, .3, 'sawtooth', .08); grid[r][c] = null; } }
      }
      // peas
      for (let i = peas.length - 1; i >= 0; i--) { const b = peas[i]; b.x += 360 * gdt; const z = zs.find(z => z.r === b.r && Math.abs(z.x - b.x) < 18); if (z) { z.hp -= 1; if (b.snow) z.slow = 3; A.burst(b.x, cellPos(0, b.r)[1] - 8, b.snow ? '#7dd3fc' : '#86efac', 4, 70, 2); peas.splice(i, 1); } else if (b.x > W + 10) peas.splice(i, 1); }
      // zombies
      for (let i = zs.length - 1; i >= 0; i--) { const z = zs[i], d = ZT[z.t]; z.slow -= gdt; z.w += gdt * 4; const col = Math.floor((z.x - X0 - 10) / CW), pl = col >= 0 && col < COLS ? grid[z.r][col] : null;
        if (z.hp <= 0) { zs.splice(i, 1); kills++; hud(); A.burst(z.x, cellPos(0, z.r)[1], '#9ae6b4', 10, 120, 3); continue; }
        if (pl && z.x < X0 + col * CW + CW - 8) { z.eat = pl; pl.hp -= 9 * gdt; if (pl.hp <= 0) grid[z.r][col] = null; } else { z.eat = null; z.x -= d.sp * (z.slow > 0 ? .45 : 1) * gdt; }
        const m = mowers[z.r]; if (z.x < MOW + 26 && m && !m.on && m.x < 80) m.on = true; else if (z.x < 40) { lose(); return; } }
      mowers.forEach((m, k) => { if (m && m.on) { m.x += 330 * gdt; zs.forEach(z => { if (z.r === m.r && Math.abs(z.x - m.x) < 34) z.hp = -1; }); if (m.x > W + 40) mowers[k] = null; } });
      for (let i = suns.length - 1; i >= 0; i--) { const s = suns[i]; if (s.f) { s.y = Math.min(s.ty, s.y + 60 * gdt); } else { s.v += 240 * gdt; s.y += s.v * gdt; if (s.y >= s.ty) { s.y = s.ty; s.v = 0; s.f = 1; } } s.t -= gdt; if (s.t <= 0) suns.splice(i, 1); }
      // input
      if (p.justDown) {
        let used = false; for (let i = suns.length - 1; i >= 0; i--) { const s = suns[i]; if (Math.hypot(p.x - s.x, p.y - s.y) < 28) { sunAmt += 25; suns.splice(i, 1); A.beep(900, .06, 'triangle', .05); hud(); used = true; break; } }
        if (!used) { if (p.y < 82) { const i = Math.floor((p.x - 108) / 76); if (i >= 0 && i < ORDER.length) { sel = sel === ORDER[i] ? null : ORDER[i]; A.beep(400, .03, 'square', .03); } } else { const c = Math.floor((p.x - X0) / CW), r = Math.floor((p.y - Y0) / CH); if (c >= 0 && c < COLS && r >= 0 && r < ROWS) place(c, r); } }
      }
      hud();
    }
    // draw plants / things
    for (let r = 0; r < ROWS; r++) { const m = mowers[r]; if (m) { ctx.fillStyle = '#ef4444'; ctx.fillRect(m.x - 18, cellPos(0, r)[1] + 6, 36, 20); ctx.fillStyle = '#111'; ctx.beginPath(); ctx.arc(m.x - 10, cellPos(0, r)[1] + 28, 6, 0, 6.283); ctx.arc(m.x + 10, cellPos(0, r)[1] + 28, 6, 0, 6.283); ctx.fill(); }
      for (let c = 0; c < COLS; c++) { const q = grid && grid[r][c]; if (!q) continue; const [x, y] = cellPos(c, r), d = PL[q.k], bob = Math.sin(T * 3 + c) * 2; ctx.fillStyle = 'rgba(0,0,0,.2)'; ctx.beginPath(); ctx.ellipse(x, y + 28, 22, 7, 0, 0, 6.283); ctx.fill(); ctx.font = '40px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.save(); ctx.translate(x, y + bob); if (q.k === 'bomb') ctx.scale(1 + (.85 - q.fuse) * .5, 1 + (.85 - q.fuse) * .5); ctx.fillText(d.ico, 0, 0); ctx.restore(); if (q.hp < d.hp) { ctx.fillStyle = '#000'; ctx.fillRect(x - 18, y + 32, 36, 4); ctx.fillStyle = '#22c55e'; ctx.fillRect(x - 18, y + 32, 36 * q.hp / d.hp, 4); } }
      zs && zs.filter(z => z.r === r).forEach(z => { const y = cellPos(0, r)[1], d = ZT[z.t], sw = Math.sin(z.w) * 3; ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.beginPath(); ctx.ellipse(z.x, y + 34, 18, 6, 0, 0, 6.283); ctx.fill(); ctx.fillStyle = z.slow > 0 ? '#8fd3ee' : '#334155'; ctx.fillRect(z.x - 10 + sw, y + 8, 8, 26); ctx.fillRect(z.x + 2 - sw, y + 8, 8, 26); ctx.fillStyle = z.slow > 0 ? '#a5d8ef' : d.c; ctx.fillRect(z.x - 13, y - 22, 26, 34); ctx.fillStyle = '#8a9a5b'; ctx.fillRect(z.x - 16 + (z.eat ? Math.sin(T * 14) * 3 : 0), y - 18, 9, 22); ctx.beginPath(); ctx.arc(z.x, y - 32, 13, 0, 6.283); ctx.fillStyle = z.slow > 0 ? '#a5d8ef' : d.c; ctx.fill(); ctx.fillStyle = '#fff'; ctx.fillRect(z.x - 8, y - 36, 5, 5); ctx.fillRect(z.x + 1, y - 36, 5, 5); ctx.fillStyle = '#111'; ctx.fillRect(z.x - 7, y - 35, 2, 2); ctx.fillRect(z.x + 3, y - 35, 2, 2); if (d.h === 'cone') { ctx.fillStyle = '#f97316'; ctx.beginPath(); ctx.moveTo(z.x - 12, y - 40); ctx.lineTo(z.x + 12, y - 40); ctx.lineTo(z.x, y - 66); ctx.fill(); } if (d.h === 'bucket') { ctx.fillStyle = '#9ca3af'; ctx.fillRect(z.x - 13, y - 56, 26, 22); } if (z.hp < z.mh) { ctx.fillStyle = '#000'; ctx.fillRect(z.x - 14, y - 72, 28, 3); ctx.fillStyle = '#ef4444'; ctx.fillRect(z.x - 14, y - 72, 28 * Math.max(0, z.hp) / z.mh, 3); } });
    }
    peas && peas.forEach(b => { ctx.fillStyle = b.snow ? '#7dd3fc' : '#4ade80'; ctx.beginPath(); ctx.arc(b.x, cellPos(0, b.r)[1] - 8, 7, 0, 6.283); ctx.fill(); });
    booms && booms.forEach(b => { b.t -= dt; ctx.fillStyle = `rgba(251,146,60,${Math.max(0, b.t * 1.6)})`; ctx.beginPath(); ctx.arc(b.x, b.y, CW * 1.4 * (1 - b.t), 0, 6.283); ctx.fill(); }); if (booms) booms = booms.filter(b => b.t > 0);
    suns && suns.forEach(s => { ctx.fillStyle = 'rgba(253,224,71,.35)'; ctx.beginPath(); ctx.arc(s.x, s.y, 28 + Math.sin(T * 6) * 2, 0, 6.283); ctx.fill(); ctx.fillStyle = '#facc15'; ctx.beginPath(); ctx.arc(s.x, s.y, 17, 0, 6.283); ctx.fill(); ctx.strokeStyle = '#f59e0b'; ctx.lineWidth = 3; for (let i = 0; i < 8; i++) { const a = i * .785 + T; ctx.beginPath(); ctx.moveTo(s.x + Math.cos(a) * 20, s.y + Math.sin(a) * 20); ctx.lineTo(s.x + Math.cos(a) * 27, s.y + Math.sin(a) * 27); ctx.stroke(); } });
    // card bar
    ctx.fillStyle = '#3e2723'; ctx.fillRect(0, 0, W, 4); A.text('☀ ' + Math.floor(sunAmt || 0), 52, 44, 22, '#fde68a');
    ORDER.forEach((k, i) => { const d = PL[k], x = 108 + i * 76, ready = cds && !cds[k] && sunAmt >= d.cost; ctx.fillStyle = sel === k ? '#fde68a' : ready ? '#fff7e6' : '#9ca3af'; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x, 8, 68, 70, 8) : ctx.rect(x, 8, 68, 70); ctx.fill(); ctx.font = '30px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#000'; ctx.fillText(d.ico, x + 34, 36); A.text(String(d.cost), x + 34, 66, 13, '#78350f'); if (cds && cds[k] > 0) { ctx.fillStyle = 'rgba(0,0,0,.5)'; ctx.fillRect(x, 8, 68, 70 * cds[k] / d.cd); } });
    if (sel && p.y > 82) { ctx.globalAlpha = .5; ctx.font = '40px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#000'; ctx.fillText(PL[sel].ico, p.x, p.y); ctx.globalAlpha = 1; }
    if (msgT > 0) { msgT -= dt; A.text(msg, W / 2, 250, 44, `rgba(255,255,255,${Math.min(1, msgT)})`); }
    if (mode === 'idle') A.text('Lawn Defense', W / 2, 300, 46, 'rgba(255,255,255,.55)');
  });
  function lose() { if (mode !== 'play') return; mode = 'over'; const sc = wave * 100 + kills * 5, isNew = A.best(sc); A.show('The zombies ate your lawn!', `You reached wave ${wave} with ${kills} zombies stopped${isNew ? ' — new best!' : '.'}`, 'Try again'); A.beep(100, .6, 'sawtooth', .08); }
  function win() { mode = 'over'; const sc = 800 + kills * 5 + Math.floor(sunAmt / 10), isNew = A.best(sc); A.show('Lawn defended!', `All 8 waves cleared — ${kills} zombies down. Score ${sc}${isNew ? ' (new best!)' : ''}`, 'Play again'); A.beep(880, .4, 'triangle'); }
  start(); mode = 'idle'; A.onStart(start); A.hud(4, A.bestScore()); A.hud(1, 100); A.hud(2, '0/8'); A.hud(3, 0);
})();
