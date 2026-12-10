(() => {
  const MAZE = [
    '###################', '#........#........#', '#.##.###.#.###.##.#', '#o##.###.#.###.##o#', '#.................#', '#.##.#.#####.#.##.#', '#....#...#...#....#',
    '####.###.#.###.####', '####.#.......#.####', '####.#.##-##.#.####', '     . #GGG# .     ', '####.#.#####.#.####', '####.#.......#.####', '#........#........#',
    '#.##.###.#.###.##.#', '#o.#.....P.....#.o#', '##.#.#.#####.#.#.##', '#....#...#...#....#', '#.######.#.######.#', '#.................#', '###################'
  ];
  const COLS = 19, ROWS = MAZE.length, TS = 20;
  const A = Arcade2D({key: 'dotmuncher', w: COLS * TS, h: ROWS * TS, bg: '#05050f', bestHud: 4});
  const {W, H, ctx, p, rnd} = A;
  const pad = TouchPad(A.wrap, {stick: true});
  const DIRS = [[0, -1], [-1, 0], [0, 1], [1, 0]], TAU = Math.PI * 2;
  const GH = [{n: 'Blinky', c: '#ef4444', corner: [17, 0], delay: 0}, {n: 'Pinky', c: '#f9a8d4', corner: [1, 0], delay: 3}, {n: 'Inky', c: '#22d3ee', corner: [17, 20], delay: 7}, {n: 'Clyde', c: '#fb923c', corner: [1, 20], delay: 11}];
  let grid, pellets, pm, ghosts, score = 0, lives = 3, level = 1, mode = 'idle', T = 0, modeT = 0, scatter = true, fright = 0, eatCombo = 0, deadT = 0, readyT = 0, want = [-1, 0];
  const wall = (x, y) => { if (y === 10 && (x < 0 || x >= COLS)) return false; const c = MAZE[y] && MAZE[y][x]; return c === undefined || c === '#'; };
  const passable = (x, y, door) => !wall(x, y) && (door || !(MAZE[y] && MAZE[y][x] === '-'));
  const wrapX = x => (x + COLS) % COLS;

  function reset(full) {
    if (full) { pellets = new Set(); for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) { const c = MAZE[y][x]; if (c === '.' || c === 'o') pellets.add(y * COLS + x); } }
    pm = {tx: 9, ty: 15, dx: -1, dy: 0, f: 0, mouth: 0}; want = [-1, 0];
    ghosts = GH.map((g, i) => ({...g, tx: i === 0 ? 9 : 8 + (i - 1), ty: i === 0 ? 8 : 10, dx: i === 0 ? -1 : 0, dy: 0, f: 0, state: i === 0 ? 'scatter' : 'house', out: false, rel: g.delay}));
    fright = 0; modeT = 0; scatter = true; readyT = 1.6;
  }
  function start() { score = 0; lives = 3; level = 1; reset(true); mode = 'play'; A.hud(1, 0); A.hud(2, 3); A.hud(3, 1); A.status('Arrow keys / WASD / swipe-stick to steer. Eat every dot, avoid the ghosts, grab power pellets!'); }
  const spd = g => g.state === 'eaten' ? 11 : g.state === 'fright' ? 3.4 : 5.2 + level * .18;

  function chooseGhost(g) {
    const px = pm.tx, py = pm.ty; let tx, ty;
    if (g.state === 'eaten') { tx = 9; ty = 10; if (g.tx === 9 && g.ty === 10) { g.state = 'leaving'; } }
    if (g.state === 'leaving') { if (g.ty <= 8) { g.state = scatter ? 'scatter' : 'chase'; } else { const dir = g.tx < 9 ? [1, 0] : g.tx > 9 ? [-1, 0] : [0, -1]; g.dx = dir[0]; g.dy = dir[1]; return; } }
    if (g.state === 'house') { g.dx = 0; g.dy = 0; return; }
    const opts = DIRS.filter(([dx, dy]) => !(dx === -g.dx && dy === -g.dy && (g.dx || g.dy)) && passable(g.tx + dx, g.ty + dy, g.state === 'eaten'));
    const all = opts.length ? opts : DIRS.filter(([dx, dy]) => passable(g.tx + dx, g.ty + dy, g.state === 'eaten')); if (!all.length) return;
    if (g.state === 'fright') { const d = all[(Math.random() * all.length) | 0]; g.dx = d[0]; g.dy = d[1]; return; }
    if (g.state === 'scatter') { tx = g.corner[0]; ty = g.corner[1]; }
    else if (g.state === 'chase') {
      if (g.n === 'Blinky') { tx = px; ty = py; } else if (g.n === 'Pinky') { tx = px + pm.dx * 4; ty = py + pm.dy * 4; }
      else if (g.n === 'Inky') { const b = ghosts[0]; tx = 2 * (px + pm.dx * 2) - b.tx; ty = 2 * (py + pm.dy * 2) - b.ty; } else { const d = Math.hypot(px - g.tx, py - g.ty); if (d > 8) { tx = px; ty = py; } else { tx = g.corner[0]; ty = g.corner[1]; } }
    }
    let best = all[0], bd = 1e9; all.forEach(d => { const dist = (g.tx + d[0] - tx) ** 2 + (g.ty + d[1] - ty) ** 2; if (dist < bd) { bd = dist; best = d; } }); g.dx = best[0]; g.dy = best[1];
  }
  function stepEnt(e, dt, speed, chooser) {
    let rem = speed * dt;
    while (rem > 0) {
      if (!e.dx && !e.dy) { chooser(e); if (!e.dx && !e.dy) return; }
      const need = 1 - e.f; if (rem < need) { e.f += rem; return; }
      rem -= need; e.tx = wrapX(e.tx + e.dx); e.ty += e.dy; e.f = 0; chooser(e);
      if (!passable(wrapX(e.tx + e.dx), e.ty + e.dy, e.state === 'eaten' || e.state === 'leaving') && !(e.ty + e.dy === 10 && (e.tx + e.dx < 0 || e.tx + e.dx >= COLS))) { e.dx = 0; e.dy = 0; }
    }
  }
  function choosePac(e) {
    if (passable(wrapX(e.tx + want[0]), e.ty + want[1], false) || (e.ty + want[1] === 10 && (e.tx + want[0] < 0 || e.tx + want[0] >= COLS))) { e.dx = want[0]; e.dy = want[1]; }
    else if (!(passable(wrapX(e.tx + e.dx), e.ty + e.dy, false) || (e.ty + e.dy === 10 && (e.tx + e.dx < 0 || e.tx + e.dx >= COLS)))) { e.dx = 0; e.dy = 0; }
    const k = e.ty * COLS + e.tx; if (pellets.has(k)) { const c = MAZE[e.ty][e.tx]; pellets.delete(k); score += c === 'o' ? 50 : 10; A.hud(1, score); A.beep(c === 'o' ? 300 : 480 + (score % 20), .04, 'square', .02); if (c === 'o') { fright = Math.max(3, 8 - level * .6); eatCombo = 0; ghosts.forEach(g => { if (g.state === 'scatter' || g.state === 'chase') { g.state = 'fright'; g.dx = -g.dx; g.dy = -g.dy; } }); } if (!pellets.size) nextLevel(); }
  }
  function nextLevel() { level++; A.hud(3, level); A.flash('LEVEL ' + level, 1000); const sc = score; reset(true); score = sc; }
  function loseLife() { lives--; A.hud(2, lives); mode = 'dead'; deadT = 0; A.beep(180, .5, 'sawtooth', .07); A.shake(6); }
  const gpos = e => [(e.tx + e.dx * e.f + .5) * TS, (e.ty + e.dy * e.f + .5) * TS];

  reset(true); mode = 'idle';
  A.loop(dt => {
    T += dt; ctx.fillStyle = '#05050f'; ctx.fillRect(0, 0, W, H);
    const ax = pad.axis(); if (Math.abs(ax.x) > .4 || Math.abs(ax.y) > .4) want = Math.abs(ax.x) > Math.abs(ax.y) ? [Math.sign(ax.x), 0] : [0, Math.sign(ax.y)];
    if (pad.keyHit('ArrowUp') || pad.keyHit('w')) want = [0, -1]; else if (pad.keyHit('ArrowDown') || pad.keyHit('s')) want = [0, 1]; else if (pad.keyHit('ArrowLeft') || pad.keyHit('a')) want = [-1, 0]; else if (pad.keyHit('ArrowRight') || pad.keyHit('d')) want = [1, 0];
    if (mode === 'play') {
      if (readyT > 0) readyT -= dt; else {
        modeT += dt; if (fright > 0) { fright -= dt; if (fright <= 0) ghosts.forEach(g => { if (g.state === 'fright') g.state = scatter ? 'scatter' : 'chase'; }); } else { const cyc = modeT % 27; const sc = cyc < 7 || (cyc > 20 && cyc < 25) ? true : cyc >= 7 && cyc < 20 ? false : false; if (sc !== scatter) { scatter = sc; ghosts.forEach(g => { if (g.state === 'scatter' || g.state === 'chase') { g.state = scatter ? 'scatter' : 'chase'; g.dx = -g.dx; g.dy = -g.dy; } }); } }
        // pac-man reversing on the spot
        if (pm.f > 0 && (want[0] === -pm.dx && want[1] === -pm.dy) && (pm.dx || pm.dy)) { pm.tx = wrapX(pm.tx + pm.dx); pm.ty += pm.dy; pm.dx = want[0]; pm.dy = want[1]; pm.f = 1 - pm.f; }
        stepEnt(pm, dt, 6.2, choosePac); if (pm.dx || pm.dy) pm.mouth += dt * 14;
        ghosts.forEach(g => { if (g.state === 'house') { g.rel -= dt; if (g.rel <= 0) g.state = 'leaving'; return; } stepEnt(g, dt, spd(g), chooseGhost); });
        const [px, py] = gpos(pm); ghosts.forEach(g => { const [x, y] = gpos(g); if (Math.hypot(x - px, y - py) < TS * .6) { if (g.state === 'fright') { g.state = 'eaten'; eatCombo++; score += 200 * Math.pow(2, eatCombo - 1); A.hud(1, score); A.beep(900, .12, 'triangle', .05); A.flash('+' + 200 * Math.pow(2, eatCombo - 1), 500); } else if (g.state === 'scatter' || g.state === 'chase' || g.state === 'leaving') loseLife(); } });
      }
    } else if (mode === 'dead') { deadT += dt; if (deadT > 1.3) { if (lives <= 0) { mode = 'over'; const isNew = A.best(score); A.show('Game over', `Score ${score} · level ${level}${isNew ? ' — new best!' : ''}`, 'Play again'); } else { reset(false); mode = 'play'; } } }

    // draw maze
    for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
      const c = MAZE[y][x]; if (c === '#') { ctx.fillStyle = '#1b3fae'; ctx.shadowColor = '#3b82f6'; ctx.shadowBlur = 6; ctx.fillRect(x * TS + 2, y * TS + 2, TS - 4, TS - 4); ctx.shadowBlur = 0; ctx.fillStyle = '#05050f'; ctx.fillRect(x * TS + 5, y * TS + 5, TS - 10, TS - 10); }
      else if (c === '-') { ctx.fillStyle = '#f9a8d4'; ctx.fillRect(x * TS, y * TS + TS / 2 - 2, TS, 4); }
    }
    pellets.forEach(k => { const x = k % COLS, y = (k / COLS) | 0, c = MAZE[y][x]; ctx.fillStyle = '#fde68a'; ctx.beginPath(); ctx.arc(x * TS + TS / 2, y * TS + TS / 2, c === 'o' ? 5 + Math.sin(T * 8) * 1.2 : 2, 0, TAU); ctx.fill(); });
    ghosts.forEach(g => {
      const [x, y] = gpos(g); const eaten = g.state === 'eaten', fr = g.state === 'fright', flash = fr && fright < 2 && Math.floor(T * 6) % 2;
      if (!eaten) { ctx.fillStyle = fr ? (flash ? '#fff' : '#1d4ed8') : g.c; ctx.beginPath(); ctx.arc(x, y - 1, 8, Math.PI, 0); ctx.lineTo(x + 8, y + 8); for (let i = 0; i < 4; i++) ctx.lineTo(x + 8 - (i + .5) * 4, y + 8 - (i % 2 ? 0 : 3)); ctx.lineTo(x - 8, y + 8); ctx.fill(); }
      ctx.fillStyle = '#fff'; [-3, 3].forEach(o => { ctx.beginPath(); ctx.arc(x + o, y - 2, 2.6, 0, TAU); ctx.fill(); }); ctx.fillStyle = fr && !eaten ? '#fca5a5' : '#1e3a8a'; [-3, 3].forEach(o => { ctx.beginPath(); ctx.arc(x + o + g.dx * 1.2, y - 2 + g.dy * 1.2, 1.3, 0, TAU); ctx.fill(); });
    });
    if (mode !== 'over') { const [x, y] = gpos(pm), a = mode === 'dead' ? Math.min(Math.PI, deadT * 3) : Math.abs(Math.sin(pm.mouth)) * .45, ang = Math.atan2(pm.dy, pm.dx || (pm.dy ? 0 : -1)); ctx.fillStyle = '#facc15'; ctx.shadowColor = '#facc15'; ctx.shadowBlur = 10; ctx.beginPath(); ctx.moveTo(x, y); ctx.arc(x, y, 8.5, ang + a, ang + TAU - a); ctx.closePath(); ctx.fill(); ctx.shadowBlur = 0; }
    if (readyT > 0 && mode === 'play') A.text('READY!', W / 2, 11.5 * TS + 6, 18, '#fde047');
    if (mode === 'idle') A.text('Eat all the dots', W / 2, 11.5 * TS + 6, 18, '#fde047');
    pad.endFrame();
  });
  A.onStart(start); A.hud(4, A.bestScore()); A.hud(1, 0); A.hud(2, 3); A.hud(3, 1);
})();
