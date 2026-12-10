(() => {
  const A = Arcade2D({key: 'archerymaster', w: 800, h: 480, bg: '#7ec8e3', bestHud: 4});
  const {W, H, ctx, p, rnd} = A;
  const BX = 110, BY = 330, GY = 420, RING = 7, MAXV = 1000, G = 520;
  let arrow, stuck = [], tgt, mode = 'idle', T = 0, score = 0, left = 10, wind = 0, charge = 0, ang = 0, msg = '', msgT = 0, wait = 0, shake = 0, clouds = [];
  for (let i = 0; i < 6; i++) clouds.push({x: rnd(0, W), y: rnd(30, 150), s: rnd(.6, 1.3)});
  const hud = () => { A.hud(1, score); A.hud(2, left); A.hud(3, (wind > 0 ? '→ ' : wind < 0 ? '← ' : '') + Math.abs(wind)); };
  function nextTarget() { const n = 10 - left; tgt = {x: rnd(420, 720), y: rnd(250, 340), r: RING * 10, amp: n >= 3 ? Math.min(60, 12 * (n - 2)) : 0, ph: rnd(0, 6.28), by: 0}; tgt.by = tgt.y; wind = n >= 1 ? Math.round(rnd(-6, 6)) : 0; arrow = null; stuck = []; charge = 0; hud(); }
  function start() { score = 0; left = 10; stuck = []; mode = 'aim'; nextTarget(); A.status('Move the pointer to aim, hold to draw the bow, release to shoot. Watch the wind!'); }
  function fire(angle, power) { arrow = {x: BX, y: BY, vx: Math.cos(angle) * (260 + MAXV * power * .85), vy: Math.sin(angle) * (260 + MAXV * power * .85), a: angle}; mode = 'fly'; left--; hud(); A.beep(300, .12, 'triangle', .05); }
  function hit(y) {
    const d = Math.abs(y - tgt.y), ring = d <= tgt.r ? Math.max(1, 10 - Math.floor(d / RING)) : 0; score += ring; msg = ring === 10 ? 'BULLSEYE! +10' : ring ? '+' + ring : 'Miss'; msgT = 1.2; if (ring) { stuck.push({dy: y - tgt.y, a: arrow.a}); A.beep(ring >= 9 ? 880 : 520, .1, 'triangle', .06); A.burst(tgt.x, y, ring >= 9 ? '#fde047' : '#fff', 10, 120, 2.5); if (ring === 10) shake = 6; } else A.beep(160, .15, 'sine', .05);
    arrow = null; wait = 1; mode = 'wait'; hud();
  }
  A.loop(dt => {
    T += dt; shake *= Math.pow(.01, dt);
    const sky = ctx.createLinearGradient(0, 0, 0, GY); sky.addColorStop(0, '#5aa9e6'); sky.addColorStop(1, '#cdeeff'); ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
    clouds.forEach(c => { c.x += (4 + wind) * dt * c.s; if (c.x > W + 80) c.x = -80; if (c.x < -80) c.x = W + 80; ctx.fillStyle = 'rgba(255,255,255,.85)'; ctx.beginPath(); ctx.ellipse(c.x, c.y, 50 * c.s, 16 * c.s, 0, 0, 6.28); ctx.ellipse(c.x + 28 * c.s, c.y - 8 * c.s, 30 * c.s, 14 * c.s, 0, 0, 6.28); ctx.fill(); });
    ctx.fillStyle = '#6ab04c'; ctx.fillRect(0, GY, W, H - GY); ctx.fillStyle = '#4e8a37'; ctx.fillRect(0, GY, W, 6); for (let i = 0; i < 30; i++) { ctx.fillStyle = '#58a040'; ctx.fillRect((i * 41) % W, GY + 14 + (i * 13) % 40, 18, 3); }
    ctx.save(); ctx.translate((Math.random() - .5) * shake, (Math.random() - .5) * shake);
    if (tgt) { if (tgt.amp) tgt.y = tgt.by + Math.sin(T * 1.6 + tgt.ph) * tgt.amp; const x = tgt.x; ctx.fillStyle = '#8a6a3a'; ctx.fillRect(x - 4, tgt.y, 8, GY - tgt.y); ctx.fillRect(x - 28, GY - 8, 56, 8);
      const cols = ['#f8fafc', '#f8fafc', '#111827', '#111827', '#3b82f6', '#3b82f6', '#ef4444', '#ef4444', '#facc15', '#facc15']; for (let i = 0; i < 10; i++) { ctx.fillStyle = cols[i]; ctx.beginPath(); ctx.ellipse(x, tgt.y, tgt.r - i * RING, (tgt.r - i * RING) * 1, 0, 0, 6.28); ctx.fill(); } ctx.strokeStyle = 'rgba(0,0,0,.25)'; ctx.lineWidth = 1; for (let i = 0; i < 10; i++) { ctx.beginPath(); ctx.arc(x, tgt.y, tgt.r - i * RING, 0, 6.28); ctx.stroke(); } }
    stuck.forEach(s => drawArrow(tgt.x - 4, tgt.y + s.dy, s.a, 40));
    // archer / bow
    ctx.fillStyle = '#3b2f2f'; ctx.fillRect(BX - 40, GY - 90, 16, 90); ctx.fillStyle = '#f1c27d'; ctx.beginPath(); ctx.arc(BX - 32, GY - 104, 14, 0, 6.28); ctx.fill(); ctx.fillStyle = '#2563eb'; ctx.fillRect(BX - 44, GY - 100, 24, 10);
    if (mode === 'aim' || mode === 'fly' || mode === 'wait') {
      if (mode === 'aim') { ang = Math.max(-.95, Math.min(.35, Math.atan2(p.y - BY, Math.max(60, p.x - BX)))); if (p.down) charge = Math.min(1, charge + dt / 1.1); else if (p.justUp || (charge > 0 && !p.down)) { if (charge > .12) { fire(ang, charge); } charge = 0; } }
      const pull = mode === 'aim' ? charge * 22 : 0; ctx.save(); ctx.translate(BX, BY); ctx.rotate(ang); ctx.strokeStyle = '#7c4a21'; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(0, 0, 38, -1.15, 1.15); ctx.stroke(); ctx.strokeStyle = '#f5f5f4'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(38 * Math.cos(-1.15), 38 * Math.sin(-1.15)); ctx.lineTo(-pull + 4, 0); ctx.lineTo(38 * Math.cos(1.15), 38 * Math.sin(1.15)); ctx.stroke(); if (mode === 'aim') drawArrow(-pull + 8, 0, 0, 48, true); ctx.restore();
      if (mode === 'aim') { const v = 260 + MAXV * Math.max(.3, charge) * .85; ctx.fillStyle = 'rgba(255,255,255,.75)'; for (let i = 1; i <= 7; i++) { const t = i * .055; ctx.beginPath(); ctx.arc(BX + Math.cos(ang) * v * t + .5 * wind * 12 * t * t, BY + Math.sin(ang) * v * t + .5 * G * t * t, 2.6, 0, 6.28); ctx.fill(); } }
    }
    if (mode === 'fly' && arrow) {
      const py = arrow.y; arrow.vy += G * dt; arrow.vx += wind * 12 * dt; arrow.x += arrow.vx * dt; arrow.y += arrow.vy * dt; arrow.a = Math.atan2(arrow.vy, arrow.vx); drawArrow(arrow.x, arrow.y, arrow.a, 48);
      if (arrow.x >= tgt.x - 3) { const f = (tgt.x - 3 - (arrow.x - arrow.vx * dt)) / (arrow.vx * dt || 1), yy = py + (arrow.y - py) * Math.max(0, Math.min(1, f)); hit(yy); }
      else if (arrow.y > GY || arrow.x > W + 20) { msg = 'Miss'; msgT = 1.1; A.beep(160, .15, 'sine', .05); arrow = null; wait = .8; mode = 'wait'; }
    }
    ctx.restore();
    if (mode === 'wait') { wait -= dt; if (wait <= 0) { if (left <= 0) { mode = 'over'; const isNew = A.best(score); A.show(score >= 80 ? 'Robin Hood!' : 'Round complete', `You scored ${score} out of 100${isNew ? ' — new best!' : '.'}`, 'Shoot again'); } else { mode = 'aim'; nextTarget(); } } }
    if (msgT > 0) { msgT -= dt; A.text(msg, W / 2, 110 - (1.2 - msgT) * 20, 40, `rgba(255,255,255,${Math.min(1, msgT * 2)})`); }
    if (mode === 'aim') { ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.fillRect(20, H - 24, 160, 10); ctx.fillStyle = charge > .85 ? '#ef4444' : '#fde047'; ctx.fillRect(20, H - 24, 160 * charge, 10); A.text('POWER', 100, H - 36, 11, 'rgba(0,0,0,.6)'); }
    if (mode === 'idle') A.text('Archery Master', W / 2, H / 2 - 20, 42, 'rgba(0,0,0,.45)');
  });
  function drawArrow(x, y, a, len, local) { ctx.save(); if (!local) { ctx.translate(x, y); ctx.rotate(a); } else ctx.translate(x, y); ctx.strokeStyle = '#5b3a1a'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-len + 8, 0); ctx.lineTo(8, 0); ctx.stroke(); ctx.fillStyle = '#e5e7eb'; ctx.beginPath(); ctx.moveTo(14, 0); ctx.lineTo(6, -4); ctx.lineTo(6, 4); ctx.fill(); ctx.fillStyle = '#ef4444'; ctx.beginPath(); ctx.moveTo(-len + 8, 0); ctx.lineTo(-len, -5); ctx.lineTo(-len + 10, -1); ctx.moveTo(-len + 8, 0); ctx.lineTo(-len, 5); ctx.lineTo(-len + 10, 1); ctx.fill(); ctx.restore(); }
  stuck = []; nextTarget(); A.onStart(start); A.hud(4, A.bestScore()); A.hud(1, 0); A.hud(2, 10); A.hud(3, 0);
})();
