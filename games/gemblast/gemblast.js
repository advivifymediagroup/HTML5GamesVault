(() => {
  const N = 8, TS = 54, PAD = 12, W0 = N * TS + PAD * 2;
  const A = Arcade2D({key: 'gemblast', w: W0, h: W0, bg: '#1b1233', bestHud: 4});
  const {W, H, ctx, p, rnd} = A;
  const COL = ['#ef4444', '#f59e0b', '#22c55e', '#38bdf8', '#a855f7', '#ec4899'], TAU = Math.PI * 2;
  let g, score, moves, goal, level, mode = 'idle', sel = null, drag = null, T = 0, anim = 0, combo = 0, pops = [], hint = 0, idleT = 0;
  const px = c => PAD + c * TS + TS / 2, py = r => PAD + r * TS + TS / 2;

  const rand = () => (Math.random() * COL.length) | 0;
  function fill() { g = []; for (let r = 0; r < N; r++) { g[r] = []; for (let c = 0; c < N; c++) { let t; do { t = rand(); } while ((c >= 2 && g[r][c - 1].t === t && g[r][c - 2].t === t) || (r >= 2 && g[r - 1][c].t === t && g[r - 2][c].t === t)); g[r][c] = {t, x: px(c), y: py(r), bomb: false, s: 1}; } } }
  function start() { score = 0; level = 1; moves = 20; goal = 800; fill(); while (!hasMove()) fill(); mode = 'idle2'; sel = null; combo = 0; hudAll(); A.status('Swap neighbouring gems to match 3 or more. Match 4+ to create a bomb!'); }
  const hudAll = () => { A.hud(1, score); A.hud(2, moves); A.hud(3, goal); };
  function matches() {
    const out = new Set();
    for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) { const t = g[r][c] && g[r][c].t; if (t == null) continue; let k = 1; while (c + k < N && g[r][c + k] && g[r][c + k].t === t) k++; if (k >= 3) for (let i = 0; i < k; i++) out.add(r * N + c + i); }
    for (let c = 0; c < N; c++) for (let r = 0; r < N; r++) { const t = g[r][c] && g[r][c].t; if (t == null) continue; let k = 1; while (r + k < N && g[r + k][c] && g[r + k][c].t === t) k++; if (k >= 3) for (let i = 0; i < k; i++) out.add((r + i) * N + c); }
    return out;
  }
  function runs() { // list of match groups for bomb creation
    const res = [];
    for (let r = 0; r < N; r++) { let c = 0; while (c < N) { const t = g[r][c].t; let k = 1; while (c + k < N && g[r][c + k].t === t) k++; if (k >= 4) res.push([r, c + 1]); c += k; } }
    for (let c = 0; c < N; c++) { let r = 0; while (r < N) { const t = g[r][c].t; let k = 1; while (r + k < N && g[r + k][c].t === t) k++; if (k >= 4) res.push([r + 1, c]); r += k; } }
    return res;
  }
  function swap(a, b) { const t = g[a[0]][a[1]]; g[a[0]][a[1]] = g[b[0]][b[1]]; g[b[0]][b[1]] = t; }
  function trySwap(a, b) {
    if (mode !== 'idle2') return; if (Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) !== 1) return;
    swap(a, b); const m = matches(); if (!m.size) { swap(a, b); A.beep(150, .1, 'square', .04); anim = .2; mode = 'bounce'; sel = null; const ga = g[a[0]][a[1]], gb = g[b[0]][b[1]]; [ga.x, gb.x] = [px(b[1]), px(a[1])]; [ga.y, gb.y] = [py(b[0]), py(a[0])]; return; }
    moves--; combo = 0; sel = null; mode = 'settle'; A.hud(2, moves); resolve();
  }
  function resolve() {
    const m = matches(), bombs = runs(); let n = 0; const extra = new Set();
    m.forEach(k => { const r = (k / N) | 0, c = k % N; if (g[r][c] && g[r][c].bomb) { for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) { const rr = r + dr, cc = c + dc; if (rr >= 0 && cc >= 0 && rr < N && cc < N) extra.add(rr * N + cc); } } });
    extra.forEach(k => m.add(k));
    if (!m.size) { mode = 'idle2'; checkGoal(); return; }
    combo++; const pts = m.size * 10 * combo + (m.size > 3 ? (m.size - 3) * 15 : 0); score += pts; hudAll(); A.beep(500 + combo * 90, .1, 'triangle', .05); if (combo > 1) A.flash('COMBO x' + combo, 600);
    const keep = new Set(); bombs.forEach(([r, c]) => keep.add(r * N + c));
    let made = 0; keep.forEach(k => { if (m.has(k) && made < 2) { const r = (k / N) | 0, c = k % N; g[r][c].bomb = true; m.delete(k); made++; } });
    m.forEach(k => { const r = (k / N) | 0, c = k % N, gem = g[r][c]; if (gem) { A.burst(px(c), py(r), COL[gem.t], 8, 120, 2.5); pops.push({x: px(c), y: py(r), t: .3, c: COL[gem.t]}); g[r][c] = null; } });
    mode = 'clear'; anim = .22;
  }
  function gravity() {
    for (let c = 0; c < N; c++) { let w = N - 1; for (let r = N - 1; r >= 0; r--) if (g[r][c]) { g[w][c] = g[r][c]; if (w !== r) g[r][c] = null; w--; } for (let r = w; r >= 0; r--) { g[r][c] = {t: rand(), x: px(c), y: py(-1 - (w - r)), bomb: false, s: 1}; } }
    mode = 'fall';
  }
  function hasMove() { for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) for (const [dr, dc] of [[0, 1], [1, 0]]) { const r2 = r + dr, c2 = c + dc; if (r2 >= N || c2 >= N) continue; swap([r, c], [r2, c2]); const ok = matches().size > 0; swap([r, c], [r2, c2]); if (ok) return [[r, c], [r2, c2]]; } return null; }
  function checkGoal() {
    if (score >= goal) { level++; moves += 12; goal += 700 + level * 150; A.flash('LEVEL ' + level, 1000); A.beep(880, .2, 'triangle'); hudAll(); }
    if (moves <= 0 && score < goal) { mode = 'over'; const isNew = A.best(score); A.show('Out of moves', `Score ${score} · reached level ${level}${isNew ? ' — new best!' : ''}`, 'Play again'); return; }
    if (!hasMove()) { fill(); A.flash('SHUFFLE', 700); }
  }
  const cell = () => { const c = Math.floor((p.x - PAD) / TS), r = Math.floor((p.y - PAD) / TS); return c >= 0 && r >= 0 && c < N && r < N ? [r, c] : null; };

  fill();
  A.loop(dt => {
    T += dt; ctx.fillStyle = '#1b1233'; ctx.fillRect(0, 0, W, H); ctx.fillStyle = '#251a45'; ctx.fillRect(PAD - 4, PAD - 4, N * TS + 8, N * TS + 8);
    for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) { ctx.fillStyle = (r + c) % 2 ? '#2a1f4d' : '#30245a'; ctx.fillRect(PAD + c * TS, PAD + r * TS, TS, TS); }
    if (mode === 'idle2') {
      if (p.justDown) { const cl = cell(); if (cl) { if (sel && Math.abs(sel[0] - cl[0]) + Math.abs(sel[1] - cl[1]) === 1) { trySwap(sel, cl); drag = null; } else { sel = cl; drag = {cl, x: p.x, y: p.y}; } } }
      if (drag && p.down) { const dx = p.x - drag.x, dy = p.y - drag.y; if (Math.hypot(dx, dy) > TS * .4) { const d = Math.abs(dx) > Math.abs(dy) ? [0, Math.sign(dx)] : [Math.sign(dy), 0], to = [drag.cl[0] + d[0], drag.cl[1] + d[1]]; if (to[0] >= 0 && to[1] >= 0 && to[0] < N && to[1] < N) trySwap(drag.cl, to); drag = null; } }
      if (!p.down) drag = null; idleT += dt; if (idleT > 6) { hint = 1; }
    } else idleT = 0;
    if (mode === 'bounce') { anim -= dt; if (anim <= 0) mode = 'idle2'; }
    if (mode === 'clear') { anim -= dt; if (anim <= 0) gravity(); }
    let moving = false; for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) { const e = g[r][c]; if (!e) continue; const tx = px(c), ty = py(r), spd = mode === 'fall' ? 900 : 700; const dx = tx - e.x, dy = ty - e.y; if (Math.abs(dx) > .5 || Math.abs(dy) > .5) { moving = true; const d = Math.hypot(dx, dy), s = Math.min(d, spd * dt * (1 + d / 120)); e.x += dx / d * s; e.y += dy / d * s; } else { e.x = tx; e.y = ty; } }
    if ((mode === 'fall' || mode === 'settle') && !moving) { mode = 'settle'; resolve(); }
    for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
      const e = g[r][c]; if (!e) continue; const x = e.x, y = e.y, rad = TS * .38 * (sel && sel[0] === r && sel[1] === c ? 1.12 + Math.sin(T * 10) * .04 : 1);
      ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.beginPath(); ctx.arc(x + 2, y + 4, rad, 0, TAU); ctx.fill();
      const gr = ctx.createRadialGradient(x - rad * .3, y - rad * .35, 2, x, y, rad); gr.addColorStop(0, '#fff'); gr.addColorStop(.25, COL[e.t]); gr.addColorStop(1, COL[e.t]); ctx.fillStyle = gr; ctx.strokeStyle = 'rgba(0,0,0,.35)'; ctx.lineWidth = 2;
      ctx.beginPath(); if (e.t % 3 === 0) ctx.arc(x, y, rad, 0, TAU); else if (e.t % 3 === 1) { for (let i = 0; i < 4; i++) { const a = i * TAU / 4 + Math.PI / 4; ctx.lineTo(x + Math.cos(a) * rad * 1.15, y + Math.sin(a) * rad * 1.15); } ctx.closePath(); } else { for (let i = 0; i < 6; i++) { const a = i * TAU / 6; ctx.lineTo(x + Math.cos(a) * rad * 1.05, y + Math.sin(a) * rad * 1.05); } ctx.closePath(); } ctx.fill(); ctx.stroke();
      if (e.bomb) { ctx.fillStyle = '#fff'; ctx.shadowColor = '#fff'; ctx.shadowBlur = 10 + Math.sin(T * 8) * 6; ctx.beginPath(); for (let i = 0; i < 10; i++) { const rr = i % 2 ? 4 : 9, a = -Math.PI / 2 + i * Math.PI / 5; ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); } ctx.closePath(); ctx.fill(); ctx.shadowBlur = 0; }
    }
    if (hint && mode === 'idle2') { const m = hasMove(); if (m) { ctx.strokeStyle = `rgba(255,255,255,${.4 + Math.sin(T * 6) * .3})`; ctx.lineWidth = 3; m.forEach(([r, c]) => ctx.strokeRect(PAD + c * TS + 3, PAD + r * TS + 3, TS - 6, TS - 6)); } } if (idleT === 0) hint = 0;
    pops.forEach(q => { q.t -= dt; ctx.strokeStyle = q.c; ctx.globalAlpha = Math.max(0, q.t * 3); ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(q.x, q.y, (1 - q.t / .3) * 30 + 8, 0, TAU); ctx.stroke(); ctx.globalAlpha = 1; }); pops = pops.filter(q => q.t > 0);
    const bw = N * TS; ctx.fillStyle = 'rgba(0,0,0,.4)'; ctx.fillRect(PAD, H - 10, bw, 4); ctx.fillStyle = '#22c55e'; ctx.fillRect(PAD, H - 10, bw * Math.min(1, score / (goal || 1)), 4);
    if (mode === 'idle') A.text('Match three or more', W / 2, H / 2, 26, 'rgba(255,255,255,.6)');
  });
  A.onStart(start); A.hud(4, A.bestScore()); A.hud(1, 0); A.hud(2, 20); A.hud(3, 800);
})();
