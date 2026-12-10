(() => {
  const A = Arcade2D({key: 'slogcricket', w: 800, h: 480, bg: '#14532d', bestHud: 4});
  const {W, H, ctx, p, rnd} = A;
  const pad = TouchPad(A.wrap, {});
  const BALLS = 12, WK = 3, CX = 400, BY0 = 120, BY1 = 392;
  let runs, balls, wk, mode = 'idle', T = 0, dl = null, res = null, msg = '', msgT = 0, swingT = -1, hitBall = null, nextT = 0, fielders = [], broken = 0, flash = 0, last = [];
  for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283 + .3; fielders.push([CX + Math.cos(a) * 300 * (i % 2 ? .8 : 1), 330 - Math.abs(Math.sin(a)) * 180 + (Math.cos(a) > 0 ? 0 : 0)]); }
  const hud = () => { A.hud(1, runs); A.hud(2, BALLS - balls); A.hud(3, wk + '/' + WK); };
  function start() { runs = 0; balls = 0; wk = 0; last = []; mode = 'wait'; nextT = .9; dl = null; res = null; hitBall = null; hud(); A.status('Tap / click / press Space just as the ball reaches the bat. Perfect timing = sixes!'); }
  function bowl() {
    const kind = ['full', 'good', 'good', 'short'][(Math.random() * 4) | 0], speedMul = rnd(.78, 1.25) * (1 - Math.min(.25, balls * .01));
    dl = {t: 0, T0: 1.15 * speedMul, line: rnd(-46, 46), swing: rnd(-28, 28), kind, tapped: false, e: 0};
    A.beep(250, .08, 'sine', .04); mode = 'bowl';
  }
  const ballPos = (u) => { const k = Math.min(1.3, u), x = CX + dl.line * k + Math.sin(k * 3.14) * dl.swing; let y = BY0 + (BY1 - BY0) * k; const bounce = dl.kind === 'full' ? .78 : dl.kind === 'good' ? .62 : .5; const bp = bounce; let h = 0; if (k < bp) h = Math.sin(k / bp * 1.57) * 0; else h = Math.sin((k - bp) / (1 - bp) * 3.14) * (dl.kind === 'short' ? 22 : 12) * (k < 1 ? 1 : 0); const hy = y - 16 - (k < bp ? (1 - k / bp) * 0 : 0) - h; return [x, hy, 4 + 9 * k]; };
  function judge() {
    const e = dl.e, ae = Math.abs(e); let r; const sign = e < 0 ? -1 : 1;
    if (ae < .05) r = dl.kind === 'full' ? 4 : 6; else if (ae < .1) r = Math.random() < .55 ? 4 : (Math.random() < .5 ? 2 : 3); else if (ae < .17) r = Math.random() < .3 ? 'out' : 1; else r = 0;
    const dir = Math.max(-1, Math.min(1, e * 7 + dl.line / 90)); res = {r, dir, t: 0}; hitBall = {t: 0, dir, r};
    if (r === 'out') { msg = 'CAUGHT!'; wk++; } else if (r === 0) { msg = 'MISSED!'; } else msg = r === 6 ? 'SIX! ' + (ae < .05 ? 'PERFECT' : '') : r === 4 ? 'FOUR!' : `${r} run${r > 1 ? 's' : ''}`;
    msgT = 1.4; if (r !== 'out' && r) runs += r; flash = r === 6 ? 1 : 0; last.push(r === 'out' ? 'W' : r); if (last.length > 12) last.shift(); A.beep(r === 6 ? 900 : r === 4 ? 700 : r ? 500 : 140, r ? .15 : .2, r ? 'triangle' : 'sawtooth', .07); if (r === 6) { A.shake(7); A.burst(CX + dir * 300, 120, '#fde047', 20, 220, 3); } hud(); endBall(1.9);
  }
  function endBall(d) { balls++; nextT = d; mode = 'after'; hud(); }
  function bowled() { res = {r: 'out', bowled: 1, t: 0}; wk++; msg = 'BOWLED!'; msgT = 1.4; broken = 1; last.push('W'); A.shake(8); A.beep(110, .4, 'sawtooth', .08); hud(); endBall(1.9); }
  function wide() { res = {r: 0, t: 0}; msg = 'Dot ball'; msgT = 1; last.push(0); endBall(1.5); }
  function finish() { mode = 'over'; const isNew = A.best(runs); A.show(wk >= WK ? 'All out!' : 'Innings over', `You scored ${runs} runs${wk ? ` (${wk} wicket${wk > 1 ? 's' : ''} lost)` : ' without losing a wicket'}${isNew ? ' — new best!' : '.'}`, 'Bat again'); A.beep(runs >= 40 ? 880 : 300, .3, 'triangle'); }
  function drawBatsman(sw) { const x = CX - 46, y = 410; ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.beginPath(); ctx.ellipse(x + 18, y + 52, 34, 9, 0, 0, 6.283); ctx.fill(); ctx.fillStyle = '#f8fafc'; ctx.fillRect(x - 6, y - 4, 26, 52); ctx.fillStyle = '#e5e7eb'; ctx.fillRect(x - 10, y + 26, 8, 26); ctx.fillRect(x + 10, y + 26, 8, 26); ctx.fillStyle = '#1d4ed8'; ctx.fillRect(x - 8, y - 30, 30, 28); ctx.fillStyle = '#f1c27d'; ctx.beginPath(); ctx.arc(x + 7, y - 40, 12, 0, 6.283); ctx.fill(); ctx.fillStyle = '#1e3a8a'; ctx.beginPath(); ctx.arc(x + 7, y - 44, 13, Math.PI, 0); ctx.fill(); ctx.save(); ctx.translate(x + 20, y - 8); ctx.rotate(sw < 0 ? .5 : -.4 - sw * 2.8); ctx.fillStyle = '#d6a15f'; ctx.fillRect(-4, 0, 9, 52); ctx.fillStyle = '#6b4423'; ctx.fillRect(-3, -12, 7, 14); ctx.restore(); }
  function drawStumps(x, y, s, b) { ctx.fillStyle = '#f5e6c8'; for (let i = -1; i <= 1; i++) { ctx.save(); ctx.translate(x + i * 7 * s, y); if (b) ctx.rotate(i * .5 + 1.2 * (i || 1)); ctx.fillRect(-1.5 * s, -26 * s, 3 * s, 26 * s); ctx.restore(); } if (!b) { ctx.fillRect(x - 11 * s, y - 28 * s, 10 * s, 2 * s); ctx.fillRect(x + 1 * s, y - 28 * s, 10 * s, 2 * s); } }
  A.loop(dt => {
    T += dt; const sky = ctx.createLinearGradient(0, 0, 0, 160); sky.addColorStop(0, '#60a5fa'); sky.addColorStop(1, '#bfdbfe'); ctx.fillStyle = sky; ctx.fillRect(0, 0, W, 160);
    ctx.fillStyle = '#334155'; for (let i = 0; i < 60; i++) { ctx.fillStyle = ['#ef4444', '#facc15', '#3b82f6', '#f8fafc', '#22c55e'][i % 5]; ctx.fillRect(i * 14 + (i % 3) * 2, 78 + (i * 7 % 14), 9, 8); } ctx.fillStyle = 'rgba(30,41,59,.55)'; ctx.fillRect(0, 70, W, 38);
    const gr = ctx.createLinearGradient(0, 108, 0, H); gr.addColorStop(0, '#2f8f46'); gr.addColorStop(1, '#14532d'); ctx.fillStyle = gr; ctx.fillRect(0, 108, W, H - 108); for (let i = 0; i < 14; i++) { ctx.fillStyle = i % 2 ? 'rgba(255,255,255,.04)' : 'rgba(0,0,0,.04)'; ctx.fillRect(0, 108 + i * 28, W, 28); }
    ctx.strokeStyle = 'rgba(255,255,255,.7)'; ctx.lineWidth = 3; ctx.setLineDash([10, 8]); ctx.beginPath(); ctx.ellipse(CX, 330, 380, 190, 0, Math.PI, 6.283); ctx.stroke(); ctx.setLineDash([]); A.text('BOUNDARY', CX, 142, 12, 'rgba(255,255,255,.55)');
    fielders.forEach(([x, y]) => { ctx.fillStyle = '#fde047'; ctx.fillRect(x - 4, y - 14, 8, 14); ctx.fillStyle = '#f1c27d'; ctx.beginPath(); ctx.arc(x, y - 18, 4, 0, 6.283); ctx.fill(); });
    // pitch
    ctx.fillStyle = '#c9a66b'; ctx.beginPath(); ctx.moveTo(CX - 24, BY0 + 10); ctx.lineTo(CX + 24, BY0 + 10); ctx.lineTo(CX + 78, H - 20); ctx.lineTo(CX - 78, H - 20); ctx.closePath(); ctx.fill(); ctx.strokeStyle = 'rgba(255,255,255,.7)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(CX - 62, BY1 + 8); ctx.lineTo(CX + 62, BY1 + 8); ctx.stroke();
    drawStumps(CX, BY0 + 14, .6, false); drawStumps(CX + 8, BY1 + 18, 1.1, broken && res && res.bowled);
    if (mode === 'wait') { nextT -= dt; if (nextT <= 0) { if (balls >= BALLS || wk >= WK) finish(); else bowl(); } }
    if (mode === 'after') { nextT -= dt; if (nextT <= 0) { broken = 0; res = null; hitBall = null; if (balls >= BALLS || wk >= WK) finish(); else { mode = 'wait'; nextT = .5; } } }
    const tap = p.justDown || pad.keyHit(' ') || pad.keyHit('Enter') || pad.keyHit('ArrowUp');
    if (mode === 'bowl') {
      dl.t += dt; const u = dl.t / dl.T0;
      if (tap && !dl.tapped && u > .35) { dl.tapped = true; dl.e = dl.t - dl.T0; swingT = 0; if (u < 1.35) { judge(); } }
      if (!dl.tapped && u > 1.18) { if (Math.abs(dl.line + dl.swing * Math.sin(3.14)) < 26 || true) { const lineEnd = dl.line; if (Math.abs(lineEnd) < 24 && dl.kind !== 'short') bowled(); else if (Math.abs(lineEnd) < 24) wide(); else wide(); } }
      if (mode === 'bowl') { const [bx, by, br] = ballPos(u); ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.beginPath(); ctx.ellipse(bx, Math.min(by + 14 + 0, H), br, br * .4, 0, 0, 6.283); ctx.fill(); ctx.fillStyle = '#dc2626'; ctx.beginPath(); ctx.arc(bx, by, br, 0, 6.283); ctx.fill(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(bx, by, br * .7, .3, 2.2); ctx.stroke();
        const ring = Math.max(0, (1 - u) * 70) + 16; ctx.strokeStyle = `rgba(253,224,71,${.35 + (1 - Math.min(1, Math.abs(1 - u) * 4)) * .65})`; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(CX + 30, 376, ring, 0, 6.283); ctx.stroke(); }
    }
    if (swingT >= 0) swingT += dt * 4; if (swingT > 1.6) swingT = -1;
    if (hitBall && res) { hitBall.t += dt; const t = hitBall.t, r = res.r; if (r !== 0 && r !== 'out' || r === 'out') { const dist = r === 6 ? 520 : r === 4 ? 430 : r === 'out' ? 200 : 60 + (r || 1) * 55, hx = CX + hitBall.dir * (r === 6 || r === 4 ? 330 : 160), dur = r === 6 ? 1.3 : r === 4 ? 1.0 : .9, k = Math.min(1, t / dur), x = CX + 20 + (hx - CX - 20) * k, gy = 380 - (380 - (r === 6 ? 130 : r === 4 ? 200 : 290)) * k, arc = (r === 6 || r === 'out') ? Math.sin(k * 3.14) * 170 : (r === 4 ? Math.abs(Math.sin(k * 9)) * 10 * (1 - k) : Math.abs(Math.sin(k * 6)) * 8); ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.beginPath(); ctx.ellipse(x, gy, 7 - k * 3, 3, 0, 0, 6.283); ctx.fill(); ctx.fillStyle = '#dc2626'; ctx.beginPath(); ctx.arc(x, gy - arc, 8 - k * 4, 0, 6.283); ctx.fill(); } }
    drawBatsman(swingT >= 0 ? Math.min(1, swingT) : -1);
    if (flash > 0) { ctx.fillStyle = `rgba(253,224,71,${flash * .25})`; ctx.fillRect(0, 0, W, H); flash -= dt * 1.5; }
    if (msgT > 0) { msgT -= dt; A.text(msg, W / 2, 200, 54, `rgba(255,255,255,${Math.min(1, msgT * 1.5)})`); }
    last.slice(-12).forEach((v, i) => { ctx.fillStyle = v === 'W' ? '#ef4444' : v === 6 ? '#fbbf24' : v === 4 ? '#60a5fa' : 'rgba(255,255,255,.25)'; ctx.beginPath(); ctx.arc(30 + i * 24, 40, 10, 0, 6.283); ctx.fill(); A.text(String(v === 0 ? '•' : v), 30 + i * 24, 40, 11, '#fff'); });
    if (mode === 'wait' || mode === 'idle') A.text(mode === 'idle' ? 'Slog Cricket' : 'Get ready…', W / 2, 250, mode === 'idle' ? 42 : 22, 'rgba(255,255,255,.7)');
    pad.endFrame();
  });
  runs = 0; balls = 0; wk = 0; A.onStart(start); A.hud(4, A.bestScore()); hud();
})();
