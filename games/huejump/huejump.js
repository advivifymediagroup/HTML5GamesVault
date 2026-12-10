(() => {
  const A = Arcade2D({key: 'huejump', w: 420, h: 640, bg: '#0d0d1f', bestHud: 3});
  const {W, H, ctx, p, rnd} = A;
  const pad = TouchPad(A.wrap, {});
  const COL = ['#ff3d71', '#ffd23d', '#3dd5ff', '#a05bff'], TAU = Math.PI * 2, BR = 10, BASE = H * .68;
  let ball, obs, camY, score, mode = 'idle', T = 0, topY, deadT = 0;
  const mod = (a, m) => ((a % m) + m) % m, scr = y => y - camY + BASE;

  function addObstacle() {
    const y = topY, k = Math.random(), lvl = Math.min(1.6, 1 + score * .03), dir = Math.random() < .5 ? 1 : -1;
    let o;
    if (k < .4) o = {t: 'ring', y, r: 82, th: 16, rot: rnd(0, TAU), w: 1.5 * lvl * dir};
    else if (k < .62) o = {t: 'dring', y, r: 92, th: 14, rot: rnd(0, TAU), w: 1.4 * lvl * dir};
    else if (k < .82) o = {t: 'bar', y, th: 18, off: 0, w: 130 * lvl * dir};
    else o = {t: 'ring', y, r: 62, th: 16, rot: rnd(0, TAU), w: 2.1 * lvl * dir};
    o.star = {y, got: false}; o.sw = {y: y - 165, got: false}; obs.push(o); topY -= 330;
  }
  function reset() { ball = {x: W / 2, y: BASE, vy: 0, c: (Math.random() * 4) | 0}; obs = []; camY = BASE; score = 0; topY = BASE - 280; for (let i = 0; i < 4; i++) addObstacle(); }
  function start() { reset(); mode = 'ready'; A.hud(1, 0); A.status('Tap / click / Space to jump. Only pass through the colour you are!'); }
  function die() {
    if (mode !== 'play') return; mode = 'dead'; A.shake(12); A.beep(110, .4, 'sawtooth', .08); const y = scr(ball.y); for (let i = 0; i < 4; i++) A.burst(ball.x, y, COL[i], 14, 220, 3);
    deadT = 0;
  }
  const hitRing = (o, r, rot) => { const dx = ball.x - W / 2, dy = ball.y - o.y, d = Math.hypot(dx, dy); if (Math.abs(d - r) < o.th / 2 + BR - 3) { const seg = Math.floor(mod(Math.atan2(dy, dx) - rot, TAU) / (TAU / 4)); if (seg !== ball.c) return true; } return false; };

  reset();
  A.loop(dt => {
    T += dt; ctx.fillStyle = '#0d0d1f'; ctx.fillRect(0, 0, W, H);
    for (let i = 0; i < 40; i++) { ctx.fillStyle = `rgba(255,255,255,${.1 + (i % 4) * .05})`; ctx.fillRect((i * 97) % W, mod(i * 53 - camY * .2 * (1 + i % 3 * .3), H), 2, 2); }
    const jump = p.justDown || pad.keyHit(' ') || pad.keyHit('ArrowUp') || pad.keyHit('w');
    if (mode === 'ready' && jump) { mode = 'play'; ball.vy = -330; A.beep(500, .05, 'triangle'); }
    else if (mode === 'play') {
      if (jump) { ball.vy = -330; A.beep(520, .05, 'triangle', .03); } ball.vy += 880 * dt; ball.y += ball.vy * dt; camY = Math.min(camY, ball.y);
      if (scr(ball.y) > H + 30) die();
      obs.forEach(o => {
        if (o.t === 'bar') o.off += o.w * dt; else o.rot += o.w * dt;
        if (o.t === 'ring' && hitRing(o, o.r, o.rot)) die();
        if (o.t === 'dring' && (hitRing(o, o.r, o.rot) || hitRing(o, o.r - 30, -o.rot))) die();
        if (o.t === 'bar' && Math.abs(ball.y - o.y) < o.th / 2 + BR - 3 && Math.floor(mod(ball.x - o.off, W) / (W / 4)) !== ball.c) die();
        if (!o.star.got && Math.hypot(ball.x - W / 2, ball.y - o.star.y) < 18) { o.star.got = true; score++; A.hud(1, score); A.beep(980 + score * 12, .08, 'triangle'); A.burst(W / 2, scr(o.star.y), '#ffe066', 8, 120, 2); }
        if (!o.sw.got && Math.hypot(ball.x - W / 2, ball.y - o.sw.y) < 20) { o.sw.got = true; let n; do { n = (Math.random() * 4) | 0; } while (n === ball.c); ball.c = n; A.beep(300, .12, 'sine', .04); }
      });
      while (topY > camY - H) addObstacle(); obs = obs.filter(o => scr(o.y) < H + 200);
    }
    obs.forEach(o => {
      const y = scr(o.y); ctx.lineWidth = o.th; ctx.lineCap = 'butt';
      if (o.t === 'bar') { const off = mod(o.off, W); for (let k = -1; k < 2; k++) for (let i = 0; i < 4; i++) { ctx.fillStyle = COL[i]; ctx.fillRect(off + k * W + i * W / 4, y - o.th / 2, W / 4 - 2, o.th); } }
      else { const rings = o.t === 'ring' ? [[o.r, o.rot]] : [[o.r, o.rot], [o.r - 30, -o.rot]]; rings.forEach(([r, rot]) => { for (let i = 0; i < 4; i++) { ctx.strokeStyle = COL[i]; ctx.beginPath(); ctx.arc(W / 2, y, r, rot + i * TAU / 4, rot + (i + 1) * TAU / 4 - .02); ctx.stroke(); } }); }
      if (!o.star.got) { ctx.fillStyle = '#ffe066'; ctx.shadowColor = '#ffe066'; ctx.shadowBlur = 12; ctx.beginPath(); for (let i = 0; i < 10; i++) { const rr = i % 2 ? 5 : 12, a = -Math.PI / 2 + i * Math.PI / 5; ctx.lineTo(W / 2 + Math.cos(a) * rr, y + Math.sin(a) * rr); } ctx.closePath(); ctx.fill(); ctx.shadowBlur = 0; }
      if (!o.sw.got) { const sy = scr(o.sw.y); for (let i = 0; i < 4; i++) { ctx.fillStyle = COL[i]; ctx.beginPath(); ctx.moveTo(W / 2, sy); ctx.arc(W / 2, sy, 11, i * TAU / 4 + T * 2, (i + 1) * TAU / 4 + T * 2); ctx.fill(); } }
    });
    if (mode === 'dead') { deadT += dt; if (deadT > .7) { mode = 'over'; const isNew = A.best(score); A.show('Splat!', `You scored ${score}${isNew ? ' — new best!' : '.'}`, 'Try again'); } }
    if (mode !== 'dead' && mode !== 'over') { ctx.fillStyle = COL[ball.c]; ctx.shadowColor = COL[ball.c]; ctx.shadowBlur = 16; ctx.beginPath(); ctx.arc(ball.x, scr(ball.y), BR, 0, TAU); ctx.fill(); ctx.shadowBlur = 0; }
    if (mode !== 'idle') A.text(String(score), W / 2, 50, 46, 'rgba(255,255,255,.9)');
    if (mode === 'ready') A.text('TAP TO JUMP', W / 2, BASE + 60, 22, 'rgba(255,255,255,.7)');
    if (mode === 'idle') A.text('Match the colour', W / 2, H * .25, 28, 'rgba(255,255,255,.5)');
    pad.endFrame();
  });
  A.onStart(start); A.hud(3, A.bestScore()); A.hud(1, 0);
})();
