(() => {
  const A = Arcade2D({key: 'hoopshot', w: 420, h: 640, bg: '#1b1038', bestHud: 4});
  const {W, H, ctx, p, rnd} = A;
  const BX = W / 2, BY = 548, HY = 200, G = 1000;
  let ball, hoop, mode = 'idle', T = 0, score = 0, streak = 0, timeLeft = 60, aim = null, touched = false, msg = '', msgT = 0, nets = 0, floorT = 0, trail = [];
  const br = y => 13 + 17 * Math.max(0, Math.min(1, (y - HY) / (BY - HY)));
  function newBall() { ball = {x: BX, y: BY, vx: 0, vy: 0, fly: false, above: false, scored: false}; touched = false; trail = []; floorT = 0; }
  function start() { score = 0; streak = 0; timeLeft = 60; hoop = {x: BX, w: 44, v: 0, dir: 1}; newBall(); mode = 'play'; hud(); A.status('Pull the ball back and release to shoot. Swishes score 3 — chain makes for streak bonuses!'); }
  const hud = () => { A.hud(1, score); A.hud(2, Math.ceil(timeLeft)); A.hud(3, streak); };
  function say(t) { msg = t; msgT = 1.1; }
  function rim(cx, cy) { const dx = ball.x - cx, dy = ball.y - cy, r = br(ball.y) * .62 + 4, d = Math.hypot(dx, dy); if (d < r && d > 0) { const nx = dx / d, ny = dy / d, vn = ball.vx * nx + ball.vy * ny; if (vn < 0) { ball.vx -= 1.75 * vn * nx; ball.vy -= 1.75 * vn * ny; ball.vx *= .85; ball.vy *= .85; touched = true; A.beep(220, .05, 'square', .04); } ball.x = cx + nx * r; ball.y = cy + ny * r; } }
  A.loop(dt => {
    T += dt; ctx.fillStyle = '#1b1038'; ctx.fillRect(0, 0, W, H);
    // arena
    const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#2a1560'); g.addColorStop(1, '#0e0824'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#7a4a22'; ctx.fillRect(0, 590, W, 50); ctx.fillStyle = 'rgba(255,255,255,.12)'; ctx.fillRect(0, 590, W, 3);
    for (let i = 0; i < 30; i++) { ctx.fillStyle = `rgba(255,255,255,${.15 + (i % 3) * .08})`; ctx.fillRect((i * 83) % W, 20 + (i * 47) % 90, 2, 2); }
    if (mode === 'play') {
      timeLeft -= dt; if (timeLeft <= 0) { timeLeft = 0; mode = 'over'; const isNew = A.best(score); A.show('Time!', `You scored ${score} points${isNew ? ' — new best!' : '.'}`, 'Play again'); }
      // hoop movement scales with score
      const lvl = Math.floor(score / 9); hoop.v = lvl ? Math.min(120, 30 + lvl * 20) : 0; if (hoop.v) { hoop.x += hoop.v * hoop.dir * dt; if (hoop.x > W - 90) hoop.dir = -1; if (hoop.x < 90) hoop.dir = 1; }
      // aim
      if (!ball.fly) {
        if (p.justDown && Math.hypot(p.x - ball.x, p.y - ball.y) < 90) aim = {x: p.x, y: p.y};
        if (aim && p.down) { aim.x = p.x; aim.y = Math.max(p.y, ball.y); }
        if (aim && p.justUp) { let vx = (ball.x - aim.x) * 5.2, vy = (ball.y - aim.y) * 5.2; const sp = Math.hypot(vx, vy); if (sp > 220) { ball.vx = vx; ball.vy = vy; ball.fly = true; A.beep(400, .06, 'triangle', .04); } aim = null; }
      }
      if (ball.fly) {
        const py = ball.y; ball.vy += G * dt; ball.x += ball.vx * dt; ball.y += ball.vy * dt; trail.push({x: ball.x, y: ball.y}); if (trail.length > 14) trail.shift();
        if (ball.y < HY + 30 && ball.y > HY - 70) { rim(hoop.x - hoop.w, HY); rim(hoop.x + hoop.w, HY); }
        if (ball.vy > 0 && py < HY && ball.y >= HY && Math.abs(ball.x - hoop.x) < hoop.w - 6 && !ball.scored) {
          ball.scored = true; streak++; const sw = !touched, pts = (sw ? 3 : 2) + (streak >= 3 ? 1 : 0); score += pts; nets = .6; say(sw ? `SWISH! +${pts}` : `+${pts}`); A.beep(sw ? 900 : 650, .12, 'triangle', .06); A.burst(hoop.x, HY, '#fbbf24', 14, 160, 3); hud();
        }
        if (ball.x < 14 || ball.x > W - 14) { ball.vx *= -.6; ball.x = Math.max(14, Math.min(W - 14, ball.x)); }
        if (ball.y > 590 - br(590)) { ball.y = 590 - br(590); if (Math.abs(ball.vy) > 120) { ball.vy *= -.5; ball.vx *= .7; A.beep(140, .05, 'sine', .04); } else { ball.vy = 0; ball.vx *= .96; } floorT += dt; }
        if (ball.y > H + 40 || floorT > .35 || (ball.scored && ball.y > HY + 170)) { if (!ball.scored) { streak = 0; hud(); } newBall(); }
      }
    }
    // hoop
    const hx = hoop ? hoop.x : BX, hw = hoop ? hoop.w : 44; ctx.fillStyle = 'rgba(255,255,255,.9)'; ctx.fillRect(hx - hw - 18, HY - 118, hw * 2 + 36, 100); ctx.strokeStyle = '#ef4444'; ctx.lineWidth = 4; ctx.strokeRect(hx - hw - 18, HY - 118, hw * 2 + 36, 100); ctx.strokeRect(hx - 30, HY - 68, 60, 48);
    nets = Math.max(0, nets - dt); ctx.strokeStyle = 'rgba(255,255,255,.75)'; ctx.lineWidth = 1.5; const sw = Math.sin(T * 30) * nets * 6; for (let i = 0; i <= 8; i++) { const fx = hx - hw + i * hw / 4; ctx.beginPath(); ctx.moveTo(fx, HY); ctx.lineTo(hx - hw * .6 + i * hw * .6 / 4 + sw, HY + 56); ctx.stroke(); } for (let k = 1; k < 4; k++) { ctx.beginPath(); ctx.moveTo(hx - hw + k * 6, HY + k * 14); ctx.lineTo(hx + hw - k * 6 + sw, HY + k * 14); ctx.stroke(); }
    ctx.strokeStyle = '#f97316'; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(hx - hw, HY); ctx.lineTo(hx + hw, HY); ctx.stroke(); ctx.fillStyle = '#f97316'; ctx.beginPath(); ctx.arc(hx - hw, HY, 5, 0, 6.283); ctx.arc(hx + hw, HY, 5, 0, 6.283); ctx.fill();
    // ball
    if (ball) { trail.forEach((t, i) => { ctx.fillStyle = `rgba(251,146,60,${i / trail.length * .35})`; ctx.beginPath(); ctx.arc(t.x, t.y, br(t.y) * i / trail.length, 0, 6.283); ctx.fill(); }); const r = br(ball.y); ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.beginPath(); ctx.ellipse(ball.x, 600, r, r * .3, 0, 0, 6.283); ctx.fill(); ctx.fillStyle = '#fb923c'; ctx.beginPath(); ctx.arc(ball.x, ball.y, r, 0, 6.283); ctx.fill(); ctx.strokeStyle = '#7c2d12'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(ball.x, ball.y, r, 0, 6.283); ctx.moveTo(ball.x - r, ball.y); ctx.lineTo(ball.x + r, ball.y); ctx.moveTo(ball.x, ball.y - r); ctx.lineTo(ball.x, ball.y + r); ctx.stroke(); }
    if (aim && ball && !ball.fly) { const vx = (ball.x - aim.x) * 5.2, vy = (ball.y - aim.y) * 5.2; ctx.fillStyle = 'rgba(255,255,255,.7)'; for (let i = 1; i <= 14; i++) { const t = i * .045, x = ball.x + vx * t, y = ball.y + vy * t + .5 * G * t * t; ctx.beginPath(); ctx.arc(x, y, 3 - i * .1, 0, 6.283); ctx.fill(); } }
    if (msgT > 0) { msgT -= dt; A.text(msg, W / 2, 330 - (1.1 - msgT) * 30, 34, `rgba(253,224,71,${Math.min(1, msgT * 2)})`); }
    if (mode === 'idle') A.text('Hoop Shot', W / 2, H * .45, 34, 'rgba(255,255,255,.6)');
    if (mode === 'play' && ball && !ball.fly && !aim && score === 0) A.text('↓ pull back & release', W / 2, BY + 38, 15, 'rgba(255,255,255,.6)');
    hud();
  });
  hoop = {x: BX, w: 44, v: 0, dir: 1}; newBall(); A.onStart(start); A.hud(4, A.bestScore()); A.hud(1, 0); A.hud(2, 60); A.hud(3, 0);
})();
