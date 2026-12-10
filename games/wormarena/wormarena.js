(() => {
  const A = Arcade2D({key: 'wormarena', w: 800, h: 480, bg: '#0b1020', bestHud: 4});
  const {W, H, ctx, p, rnd, clamp} = A;
  const pad = TouchPad(A.wrap, {stick: true, buttons: [{id: 'boost', label: 'BOOST', size: 70, right: 14, bottom: 22}]});
  const R = 1250, SP = 7, TAU = Math.PI * 2, NAMES = ['Slinky', 'Noodle', 'Zippy', 'Viper', 'Mamba', 'Wiggle', 'Cobra', 'Fang', 'Python', 'Ziggy', 'Coil', 'Sly', 'Rattle', 'Twist'];
  const HUES = [350, 30, 55, 120, 170, 200, 260, 300];
  let worms, food, me, T = 0, kills = 0, mode = 'idle', cam = {x: 0, y: 0}, respawn = [];
  const nSeg = w => clamp(Math.floor(8 + w.m * .8), 8, 300), rad = w => 6 + Math.min(11, w.m * .025);

  function makeWorm(bot, name) {
    const a = rnd(0, TAU), d = rnd(0, R * .75), x = Math.cos(a) * d, y = Math.sin(a) * d, ang = rnd(0, TAU), hue = HUES[(Math.random() * HUES.length) | 0];
    const w = {segs: [], ang, want: ang, m: bot ? rnd(8, 30) : 10, hue, bot, name: name || 'You', boost: false, dead: false, turn: 0, goalT: 0, goal: null, flee: 0};
    for (let i = 0; i < nSeg(w); i++) w.segs.push({x: x - Math.cos(ang) * i * SP, y: y - Math.sin(ang) * i * SP}); return w;
  }
  function addFood(n) { for (let i = 0; i < n; i++) { const a = rnd(0, TAU), d = Math.sqrt(Math.random()) * (R - 20); food.push({x: Math.cos(a) * d, y: Math.sin(a) * d, v: 1, h: rnd(0, 360)}); } }
  function start() {
    worms = []; food = []; kills = 0; respawn = []; addFood(450); me = makeWorm(false); worms.push(me); for (let i = 0; i < 13; i++) worms.push(makeWorm(true, NAMES[i]));
    mode = 'play'; A.hud(1, 10); A.hud(2, 1); A.hud(3, 0); A.status('Move the mouse to steer, hold the button / Shift to boost. Eat glowing dots; cut other worms off!');
  }
  function kill(w, killer) {
    if (w.dead) return; w.dead = true; const n = w.segs.length; for (let i = 0; i < n; i += 2) { const s = w.segs[i]; food.push({x: s.x + rnd(-6, 6), y: s.y + rnd(-6, 6), v: 2 + w.m * .02, h: w.hue}); }
    A.burst(w.segs[0].x - cam.x + W / 2, w.segs[0].y - cam.y + H / 2, `hsl(${w.hue},90%,60%)`, 20, 160, 3);
    if (w === me) { mode = 'over'; const rank = 1 + worms.filter(o => !o.dead && o.m > me.m).length, isNew = A.best(Math.floor(me.m)); A.show('Wormed out!', `Final length ${Math.floor(me.m)} · ${kills} kill${kills === 1 ? '' : 's'}${killer ? ' · eaten by ' + killer.name : ''}${isNew ? ' — new best!' : ''}`, 'Slither again'); A.beep(100, .4, 'sawtooth', .07); A.shake(10); }
    else { respawn.push({t: 3}); if (killer === me) { kills++; A.hud(3, kills); A.beep(820, .1, 'triangle'); A.flash('+ ' + w.name, 600); } }
  }
  function steer(w, dt) {
    const h = w.segs[0];
    if (w.bot) {
      w.goalT -= dt; w.flee -= dt;
      if (w.goalT <= 0) { w.goalT = rnd(.3, .8); let best = null, bd = 380 * 380; food.forEach(f => { const d = (f.x - h.x) ** 2 + (f.y - h.y) ** 2; if (d < bd) { bd = d; best = f; } }); w.goal = best; if (!best) w.want = w.ang + rnd(-1, 1); }
      if (w.goal) w.want = Math.atan2(w.goal.y - h.y, w.goal.x - h.x);
      // avoid bodies and walls ahead
      for (const look of [40, 70]) { const fx = h.x + Math.cos(w.ang) * look, fy = h.y + Math.sin(w.ang) * look; let danger = Math.hypot(fx, fy) > R - 40; if (!danger) for (const o of worms) { if (o === w || o.dead) continue; for (let i = 0; i < o.segs.length; i += 2) { const s = o.segs[i]; if ((s.x - fx) ** 2 + (s.y - fy) ** 2 < (rad(o) + rad(w) + 8) ** 2) { danger = true; break; } } if (danger) break; } if (danger) { w.want = w.ang + (w.turn >= 0 ? 1.4 : -1.4); w.turn = w.turn >= 0 ? 1 : -1; w.goalT = .35; break; } }
      w.boost = w.m > 25 && !!w.goal && w.flee <= 0 && Math.random() < .004 ? true : w.boost && Math.random() > .02;
    } else {
      const ax = pad.axis(); if (pad.touch && (ax.x || ax.y)) w.want = Math.atan2(ax.y, ax.x); else if (p.type === 'mouse' || p.down) w.want = Math.atan2(p.y - H / 2, p.x - W / 2);
      w.boost = (p.down && p.type === 'mouse') || pad.key('shift') || pad.key(' ') || pad.down.boost;
    }
    let da = Math.atan2(Math.sin(w.want - w.ang), Math.cos(w.want - w.ang)); w.ang += clamp(da, -4.2 * dt, 4.2 * dt);
  }

  start(); mode = 'idle';
  A.loop(dt => {
    T += dt; const hc = me && me.segs[0]; if (hc) { cam.x += (hc.x - cam.x) * Math.min(1, dt * 8); cam.y += (hc.y - cam.y) * Math.min(1, dt * 8); }
    const sx = x => x - cam.x + W / 2, sy = y => y - cam.y + H / 2;
    ctx.fillStyle = '#0b1020'; ctx.fillRect(0, 0, W, H); ctx.strokeStyle = 'rgba(80,110,200,.09)'; ctx.lineWidth = 1; const gx0 = -((cam.x % 70) + 70) % 70 + (W / 2 % 70); ctx.beginPath(); for (let x = gx0 - 70; x < W + 70; x += 70) { ctx.moveTo(x, 0); ctx.lineTo(x, H); } for (let y = -((cam.y % 70) + 70) % 70 + (H / 2 % 70) - 70; y < H + 70; y += 70) { ctx.moveTo(0, y); ctx.lineTo(W, y); } ctx.stroke();
    ctx.strokeStyle = '#ef4444'; ctx.lineWidth = 8; ctx.shadowColor = '#ef4444'; ctx.shadowBlur = 22; ctx.beginPath(); ctx.arc(sx(0), sy(0), R, 0, TAU); ctx.stroke(); ctx.shadowBlur = 0;
    if (mode === 'play') {
      worms.forEach(w => {
        if (w.dead) return; steer(w, dt); const h = w.segs[0], boosting = w.boost && w.m > 12, v = boosting ? 250 : 140; if (boosting) { w.m -= 5 * dt; if (Math.random() < .5) food.push({x: w.segs[w.segs.length - 1].x, y: w.segs[w.segs.length - 1].y, v: .6, h: w.hue}); }
        h.x += Math.cos(w.ang) * v * dt; h.y += Math.sin(w.ang) * v * dt;
        const n = nSeg(w); while (w.segs.length < n) w.segs.push({...w.segs[w.segs.length - 1]}); while (w.segs.length > n) w.segs.pop();
        for (let i = 1; i < w.segs.length; i++) { const a = w.segs[i - 1], b = w.segs[i], dx = a.x - b.x, dy = a.y - b.y, d = Math.hypot(dx, dy); if (d > SP) { b.x += dx / d * (d - SP); b.y += dy / d * (d - SP); } }
        // eat
        const er = rad(w) + 9; for (let i = food.length - 1; i >= 0; i--) { const f = food[i]; if ((f.x - h.x) ** 2 + (f.y - h.y) ** 2 < er * er) { w.m += f.v * .6; food.splice(i, 1); if (w === me) { A.beep(700 + Math.random() * 300, .02, 'triangle', .015); A.hud(1, Math.floor(w.m)); } } }
        if (Math.hypot(h.x, h.y) > R) kill(w, null);
      });
      worms.forEach(w => { if (w.dead) return; const h = w.segs[0]; for (const o of worms) { if (o === w || o.dead) continue; for (let i = 2; i < o.segs.length; i++) { const s = o.segs[i]; if ((s.x - h.x) ** 2 + (s.y - h.y) ** 2 < (rad(o) + rad(w) - 3) ** 2) { kill(w, o); return; } } } });
      worms = worms.filter(w => !w.dead || w === me); if (food.length < 380) addFood(20);
      for (let i = respawn.length - 1; i >= 0; i--) { respawn[i].t -= dt; if (respawn[i].t <= 0) { respawn.splice(i, 1); const nw = makeWorm(true, NAMES[(Math.random() * NAMES.length) | 0]); nw.m = 10; worms.push(nw); } }
      A.hud(2, 1 + worms.filter(o => !o.dead && o.m > me.m).length);
    }
    food.forEach(f => { const x = sx(f.x), y = sy(f.y); if (x < -10 || x > W + 10 || y < -10 || y > H + 10) return; ctx.fillStyle = `hsl(${f.h},90%,62%)`; ctx.shadowColor = ctx.fillStyle; ctx.shadowBlur = 8; ctx.beginPath(); ctx.arc(x, y, 3 + f.v * 1.1 + Math.sin(T * 4 + f.x) * .6, 0, TAU); ctx.fill(); }); ctx.shadowBlur = 0;
    worms.forEach(w => {
      if (w.dead) return; const r = rad(w);
      for (let i = w.segs.length - 1; i >= 0; i -= 1) { const s = w.segs[i], x = sx(s.x), y = sy(s.y); if (x < -20 || x > W + 20 || y < -20 || y > H + 20) continue; ctx.fillStyle = `hsl(${w.hue},${80 - (i % 6) * 3}%,${52 + (i % 6) * 2}%)`; if (i === 0 || i % 2 === 0) { ctx.beginPath(); ctx.arc(x, y, r - (i / w.segs.length) * 2, 0, TAU); ctx.fill(); } }
      const h = w.segs[0], x = sx(h.x), y = sy(h.y); ctx.fillStyle = '#fff'; [-1, 1].forEach(s => { ctx.beginPath(); ctx.arc(x + Math.cos(w.ang + s * .6) * r * .55, y + Math.sin(w.ang + s * .6) * r * .55, r * .33, 0, TAU); ctx.fill(); }); ctx.fillStyle = '#111'; [-1, 1].forEach(s => { ctx.beginPath(); ctx.arc(x + Math.cos(w.ang + s * .6) * r * .62 + Math.cos(w.ang) * 1.5, y + Math.sin(w.ang + s * .6) * r * .62 + Math.sin(w.ang) * 1.5, r * .16, 0, TAU); ctx.fill(); });
      if (w !== me && w.bot) A.text(w.name, x, y - r - 8, 11, 'rgba(255,255,255,.7)'); if (w.boost && w.m > 12) { ctx.strokeStyle = `hsla(${w.hue},100%,70%,.5)`; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(x, y, r + 5, 0, TAU); ctx.stroke(); }
    });
    // leaderboard + minimap
    const top = worms.filter(w => !w.dead).sort((a, b) => b.m - a.m).slice(0, 5); ctx.fillStyle = 'rgba(0,0,0,.4)'; ctx.fillRect(W - 150, 8, 142, 14 + top.length * 15); top.forEach((w, i) => A.text(`${i + 1}. ${w.name} ${Math.floor(w.m)}`, W - 142, 22 + i * 15, 11, w === me ? '#fde047' : '#e5e7eb', 'left'));
    if (mode === 'idle') A.text('Eat. Grow. Survive.', W / 2, H / 2, 34, 'rgba(255,255,255,.5)');
    pad.endFrame();
  });
  A.onStart(start); A.hud(4, A.bestScore()); A.hud(1, 10); A.hud(2, 1); A.hud(3, 0);
})();
