(() => {
  const A = Arcade2D({key: 'voideater', w: 800, h: 480, bg: '#26402b', bestHud: 4});
  const {W, H, ctx, p, rnd, clamp} = A;
  const pad = TouchPad(A.wrap, {stick: true});
  const WX = 2400, WY = 1600, TIME = 90, TAU = Math.PI * 2, HOLE_COL = ['#7c3aed', '#ef4444', '#0ea5e9', '#f59e0b'], NAMES = ['You', 'Rex', 'Luna', 'Max'];
  const KINDS = [{r: 8, n: 90, c: '#d1d5db', k: 'bin'}, {r: 13, n: 60, c: '#60a5fa', k: 'car'}, {r: 21, n: 42, c: '#16a34a', k: 'tree'}, {r: 36, n: 22, c: '#f59e0b', k: 'house'}, {r: 58, n: 9, c: '#8b5cf6', k: 'block'}, {r: 92, n: 3, c: '#334155', k: 'tower'}];
  let objs, holes, me, timeLeft, mode = 'idle', T = 0, cam = {x: WX / 2, y: WY / 2}, swallowed = 0;
  const areaR = h => Math.sqrt(h.area);

  function makeHole(i) { const h = {x: rnd(300, WX - 300), y: rnd(300, WY - 300), area: 24 * 24, col: HOLE_COL[i], name: NAMES[i], bot: i > 0, tx: 0, ty: 0, goalT: 0, dead: false}; h.tx = h.x; h.ty = h.y; return h; }
  function start() {
    objs = []; KINDS.forEach(k => { for (let i = 0; i < k.n; i++) objs.push({x: rnd(60, WX - 60), y: rnd(60, WY - 60), r: k.r * rnd(.85, 1.15), c: k.c, k: k.k, rot: rnd(0, 6.28), fall: 0, h: null, hue: rnd(0, 360)}); });
    holes = [0, 1, 2, 3].map(makeHole); me = holes[0]; me.x = WX / 2; me.y = WY / 2; me.tx = me.x; me.ty = me.y; timeLeft = TIME; swallowed = 0; mode = 'play'; A.hud(1, TIME); A.hud(2, 48); A.hud(3, 1);
    A.status('Move the mouse / stick. Swallow things smaller than your hole to grow. Biggest hole after 90 s wins!');
  }
  function end() {
    mode = 'over'; const rank = 1 + holes.filter(h => h !== me && areaR(h) > areaR(me)).length, size = Math.round(areaR(me) * 2), isNew = A.best(size);
    A.show(rank === 1 ? 'You won!' : `Rank #${rank}`, `Final size ${size} · ${swallowed} things swallowed${isNew ? ' — new best!' : ''}`, 'Play again'); A.beep(rank === 1 ? 880 : 200, .3, 'triangle', .06);
  }
  const eatable = (h, o) => o.r <= areaR(h) * .9 && !o.fall;
  function think(h) {
    const r = areaR(h); let best = null, bs = -1e9;
    objs.forEach(o => { if (o.fall || !eatable(h, o)) return; const d = Math.hypot(o.x - h.x, o.y - h.y); if (d > 700) return; const s = o.r * 3 - d; if (s > bs) { bs = s; best = o; } });
    holes.forEach(o => { if (o === h || o.dead) return; const d = Math.hypot(o.x - h.x, o.y - h.y), ro = areaR(o); if (ro > r * 1.15 && d < 320) { best = {x: h.x - (o.x - h.x), y: h.y - (o.y - h.y)}; bs = 1e9; } else if (r > ro * 1.2 && d < 400 && bs < 1e9) best = o; });
    if (!best) best = {x: rnd(0, WX), y: rnd(0, WY)}; h.tx = best.x; h.ty = best.y;
  }

  start(); mode = 'idle';
  A.loop(dt => {
    T += dt; const z = clamp(1.05 - areaR(me) / 340, .55, 1.05); cam.x += (me.x - cam.x) * Math.min(1, dt * 6); cam.y += (me.y - cam.y) * Math.min(1, dt * 6);
    ctx.fillStyle = '#2f5233'; ctx.fillRect(0, 0, W, H); ctx.save(); ctx.translate(W / 2, H / 2); ctx.scale(z, z); ctx.translate(-cam.x, -cam.y);
    ctx.fillStyle = '#3a3f4b'; for (let x = 0; x <= WX; x += 400) ctx.fillRect(x - 24, 0, 48, WY); for (let y = 0; y <= WY; y += 400) ctx.fillRect(0, y - 24, WX, 48);
    ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.setLineDash([16, 18]); ctx.lineWidth = 3; ctx.beginPath(); for (let x = 0; x <= WX; x += 400) { ctx.moveTo(x, 0); ctx.lineTo(x, WY); } for (let y = 0; y <= WY; y += 400) { ctx.moveTo(0, y); ctx.lineTo(WX, y); } ctx.stroke(); ctx.setLineDash([]);
    if (mode === 'play') {
      timeLeft -= dt; A.hud(1, Math.max(0, Math.ceil(timeLeft)));
      holes.forEach(h => {
        if (h.dead) { h.respawn -= dt; if (h.respawn <= 0) { Object.assign(h, makeHole(holes.indexOf(h)), {dead: false}); } return; }
        if (h.bot) { h.goalT -= dt; if (h.goalT <= 0) { h.goalT = rnd(.3, .7); think(h); } } else { const ax = pad.axis(); if (pad.touch && (ax.x || ax.y)) { h.tx = h.x + ax.x * 400; h.ty = h.y + ax.y * 400; } else if (ax.x || ax.y) { h.tx = h.x + ax.x * 400; h.ty = h.y + ax.y * 400; } else { h.tx = cam.x + (p.x - W / 2) / z; h.ty = cam.y + (p.y - H / 2) / z; } }
        const dx = h.tx - h.x, dy = h.ty - h.y, d = Math.hypot(dx, dy) || 1, s = (250 + areaR(h) * .6) * Math.min(1, d / 50); h.x = clamp(h.x + dx / d * s * dt, 20, WX - 20); h.y = clamp(h.y + dy / d * s * dt, 20, WY - 20);
        const r = areaR(h); objs.forEach(o => { if (o.fall) return; if (eatable(h, o) && Math.hypot(o.x - h.x, o.y - h.y) < r * .72) { o.fall = .01; o.h = h; } });
      });
      for (const a of holes) for (const b of holes) if (a !== b && !a.dead && !b.dead && areaR(a) > areaR(b) * 1.2 && Math.hypot(a.x - b.x, a.y - b.y) < areaR(a) * .6) { a.area += b.area * .6; b.dead = true; b.respawn = 3; if (a === me) A.flash('SWALLOWED ' + b.name.toUpperCase(), 800); if (b === me) { end(); } }
      objs.forEach(o => { if (!o.fall) return; o.fall += dt * 3; const h = o.h; o.x += (h.x - o.x) * Math.min(1, dt * 8); o.y += (h.y - o.y) * Math.min(1, dt * 8); if (o.fall >= 1) { o.done = true; h.area += o.r * o.r * .3; if (h === me) { swallowed++; A.beep(300 + Math.min(500, o.r * 8), .06, 'sine', .04); A.hud(2, Math.round(areaR(me) * 2)); } } });
      objs = objs.filter(o => !o.done); A.hud(3, 1 + holes.filter(h => h !== me && !h.dead && areaR(h) > areaR(me)).length); if (timeLeft <= 0) end();
    }
    const shadow = (o, w, h2) => { ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.fillRect(o.x - w / 2 + 5, o.y - h2 / 2 + 6, w, h2); };
    holes.forEach(h => { if (h.dead) return; const r = areaR(h), g = ctx.createRadialGradient(h.x, h.y, r * .55, h.x, h.y, r * 1.12); g.addColorStop(0, '#000'); g.addColorStop(.82, '#000'); g.addColorStop(1, h.col); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(h.x, h.y, r * 1.1, 0, TAU); ctx.fill(); ctx.strokeStyle = h.col; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(h.x, h.y, r, 0, TAU); ctx.stroke(); });
    objs.forEach(o => {
      const x = o.x, y = o.y, s = o.fall ? Math.max(.05, 1 - o.fall) : 1, r = o.r * s; if (Math.abs(x - cam.x) > W / 2 / z + 100 || Math.abs(y - cam.y) > H / 2 / z + 100) return;
      ctx.save(); ctx.translate(x, y); ctx.rotate(o.fall ? o.fall * 3 : 0); ctx.translate(-x, -y); const o2 = {x, y};
      if (o.k === 'tree') { ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.beginPath(); ctx.arc(x + 4, y + 6, r, 0, TAU); ctx.fill(); ctx.fillStyle = '#15803d'; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); ctx.fillStyle = '#22c55e'; ctx.beginPath(); ctx.arc(x - r * .25, y - r * .25, r * .55, 0, TAU); ctx.fill(); }
      else if (o.k === 'bin') { ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.beginPath(); ctx.arc(x + 2, y + 3, r, 0, TAU); ctx.fill(); ctx.fillStyle = o.c; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); ctx.fillStyle = '#6b7280'; ctx.beginPath(); ctx.arc(x, y, r * .6, 0, TAU); ctx.fill(); }
      else if (o.k === 'car') { shadow(o2, r * 2.2, r * 1.2); ctx.fillStyle = `hsl(${o.hue},70%,55%)`; ctx.fillRect(x - r * 1.1, y - r * .6, r * 2.2, r * 1.2); ctx.fillStyle = '#bfdbfe'; ctx.fillRect(x - r * .4, y - r * .45, r * .8, r * .9); }
      else if (o.k === 'house') { shadow(o2, r * 2, r * 2); ctx.fillStyle = '#fef3c7'; ctx.fillRect(x - r, y - r, r * 2, r * 2); ctx.fillStyle = '#b45309'; ctx.beginPath(); ctx.moveTo(x - r * 1.1, y + r * .1); ctx.lineTo(x, y - r * 1.05); ctx.lineTo(x + r * 1.1, y + r * .1); ctx.fill(); ctx.fillStyle = '#92400e'; ctx.fillRect(x - r * 1.1, y + r * .1, r * 2.2, r * .9); }
      else { shadow(o2, r * 2, r * 2); ctx.fillStyle = o.c; ctx.fillRect(x - r, y - r, r * 2, r * 2); ctx.fillStyle = 'rgba(255,255,255,.15)'; ctx.fillRect(x - r * .8, y - r * .8, r * 1.6, r * 1.6); ctx.fillStyle = 'rgba(250,250,150,.6)'; for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) ctx.fillRect(x + i * r * .32 - 3, y + j * r * .32 - 3, 6, 6); }
      ctx.restore();
    });
    holes.forEach(h => { if (h.dead) return; A.text(h.name, h.x, h.y - areaR(h) - 12, 13, '#fff'); });
    ctx.restore();
    const lb = holes.filter(h => !h.dead).sort((a, b) => b.area - a.area); ctx.fillStyle = 'rgba(0,0,0,.4)'; ctx.fillRect(W - 140, 8, 132, 14 + lb.length * 15); lb.forEach((h, i) => A.text(`${i + 1}. ${h.name} ${Math.round(areaR(h) * 2)}`, W - 132, 22 + i * 15, 11, h === me ? '#fde047' : '#fff', 'left'));
    if (mode === 'idle') A.text('Swallow the city', W / 2, H / 2, 34, 'rgba(255,255,255,.6)');
    pad.endFrame();
  });
  A.onStart(start); A.hud(4, A.bestScore()); A.hud(1, TIME); A.hud(2, 48); A.hud(3, 1);
})();
