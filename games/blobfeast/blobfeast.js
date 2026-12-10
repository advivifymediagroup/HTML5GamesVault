(() => {
  const A = Arcade2D({key: 'blobfeast', w: 800, h: 480, bg: '#0e1224', bestHud: 4});
  const {W, H, ctx, p, rnd, clamp} = A;
  const pad = TouchPad(A.wrap, {stick: true, buttons: [{id: 'dash', label: 'DASH', size: 66, right: 14, bottom: 22}]});
  const WS = 3200, TAU = Math.PI * 2, NAMES = ['Gloop', 'Bubbles', 'Munch', 'Blobby', 'Squish', 'Jelly', 'Plop', 'Chomp', 'Globby', 'Nibbles', 'Wobble', 'Mochi', 'Pudding', 'Orb'];
  let cells, pellets, me, T = 0, kills = 0, mode = 'idle', cam = {x: WS / 2, y: WS / 2, z: 1}, respawn = [];
  const rOf = c => Math.sqrt(c.m) * 3.2;
  const spd = c => 250 / Math.pow(rOf(c), .45) * (c.dash > 0 ? 2.2 : 1);

  function make(bot, name) { const c = {x: rnd(200, WS - 200), y: rnd(200, WS - 200), m: bot ? rnd(12, 90) : 12, hue: rnd(0, 360), bot, name: name || 'You', vx: 0, vy: 0, dash: 0, dead: false, goalT: 0, tx: 0, ty: 0, dashCd: 0}; c.tx = c.x; c.ty = c.y; return c; }
  function addPellets(n) { for (let i = 0; i < n; i++) pellets.push({x: rnd(30, WS - 30), y: rnd(30, WS - 30), h: rnd(0, 360)}); }
  function start() { cells = []; pellets = []; kills = 0; respawn = []; addPellets(700); me = make(false); me.x = me.tx = WS / 2; me.y = me.ty = WS / 2; cells.push(me); for (let i = 0; i < 16; i++) cells.push(make(true, NAMES[i % NAMES.length])); mode = 'play'; A.hud(1, 12); A.hud(2, 1); A.hud(3, 0); A.status('Move the mouse to steer. Eat dots and smaller blobs, avoid bigger ones. Space dashes (costs mass).'); }
  function die(c, by) {
    if (c.dead) return; c.dead = true; A.burst(W / 2 + (c.x - cam.x) * cam.z, H / 2 + (c.y - cam.y) * cam.z, `hsl(${c.hue},90%,60%)`, 16, 150, 3);
    if (c === me) { mode = 'over'; const isNew = A.best(Math.floor(me.m)); A.show('You were eaten!', `Peak mass ${Math.floor(me.m)} · ${kills} blob${kills === 1 ? '' : 's'} eaten${by ? ' · by ' + by.name : ''}${isNew ? ' — new best!' : ''}`, 'Respawn'); A.beep(100, .4, 'sawtooth', .07); A.shake(8); }
    else { respawn.push({t: 3}); if (by === me) { kills++; A.hud(3, kills); A.beep(800, .1, 'triangle'); A.flash('YUM!', 500); } }
  }
  function aiThink(c) {
    let best = null, bs = -1e9; const r = rOf(c);
    cells.forEach(o => { if (o === c || o.dead) return; const d = Math.hypot(o.x - c.x, o.y - c.y), ro = rOf(o); if (d > 500) return; if (ro > r * 1.1) { const s = 400 - d + 200; if (s > bs && d < 350) { bs = s; best = {x: c.x - (o.x - c.x), y: c.y - (o.y - c.y)}; } } else if (r > ro * 1.15 && d < 350) { const s = 300 - d + ro * 2; if (s > bs) { bs = s; best = {x: o.x, y: o.y}; } } });
    if (!best || bs < 100) { let bd = 420 * 420; pellets.forEach(f => { const d = (f.x - c.x) ** 2 + (f.y - c.y) ** 2; if (d < bd) { bd = d; best = f; } }); }
    if (!best) best = {x: rnd(0, WS), y: rnd(0, WS)}; c.tx = best.x; c.ty = best.y;
  }

  start(); mode = 'idle';
  A.loop(dt => {
    T += dt; const z = clamp(1.15 - rOf(me) / 220, .5, 1.1); cam.z += (z - cam.z) * Math.min(1, dt * 3); cam.x += (me.x - cam.x) * Math.min(1, dt * 8); cam.y += (me.y - cam.y) * Math.min(1, dt * 8);
    ctx.fillStyle = '#0e1224'; ctx.fillRect(0, 0, W, H); ctx.save(); ctx.translate(W / 2, H / 2); ctx.scale(cam.z, cam.z); ctx.translate(-cam.x, -cam.y);
    ctx.strokeStyle = 'rgba(120,140,255,.1)'; ctx.lineWidth = 1; const x0 = Math.floor((cam.x - W / 2 / cam.z) / 80) * 80, y0 = Math.floor((cam.y - H / 2 / cam.z) / 80) * 80; ctx.beginPath(); for (let x = x0; x < cam.x + W / 2 / cam.z + 80; x += 80) { ctx.moveTo(x, y0); ctx.lineTo(x, cam.y + H / 2 / cam.z + 80); } for (let y = y0; y < cam.y + H / 2 / cam.z + 80; y += 80) { ctx.moveTo(x0, y); ctx.lineTo(cam.x + W / 2 / cam.z + 80, y); } ctx.stroke();
    ctx.strokeStyle = '#ef4444'; ctx.lineWidth = 10; ctx.strokeRect(0, 0, WS, WS);
    if (mode === 'play') {
      cells.forEach(c => {
        if (c.dead) return; c.dash = Math.max(0, c.dash - dt); c.dashCd = Math.max(0, c.dashCd - dt);
        if (c.bot) { c.goalT -= dt; if (c.goalT <= 0) { c.goalT = rnd(.25, .6); aiThink(c); if (c.m > 60 && Math.random() < .03) { c.dash = .35; c.m *= .98; } } }
        else { const ax = pad.axis(); if (pad.touch && (ax.x || ax.y)) { c.tx = c.x + ax.x * 300; c.ty = c.y + ax.y * 300; } else { c.tx = cam.x + (p.x - W / 2) / cam.z; c.ty = cam.y + (p.y - H / 2) / cam.z; } if ((pad.keyHit(' ') || pad.hit('dash')) && c.dashCd <= 0 && c.m > 20) { c.dash = .3; c.dashCd = 1.2; c.m *= .94; A.beep(400, .1, 'triangle', .04); } }
        const dx = c.tx - c.x, dy = c.ty - c.y, d = Math.hypot(dx, dy) || 1, s = spd(c) * Math.min(1, d / 40); c.x = clamp(c.x + dx / d * s * dt, 0, WS); c.y = clamp(c.y + dy / d * s * dt, 0, WS);
        const r = rOf(c); for (let i = pellets.length - 1; i >= 0; i--) { const f = pellets[i]; if ((f.x - c.x) ** 2 + (f.y - c.y) ** 2 < r * r) { c.m += 1.1; pellets.splice(i, 1); if (c === me) A.beep(600 + Math.random() * 300, .02, 'triangle', .012); } }
        if (c.m > 30) c.m -= c.m * .0006 * dt * 60 * .1;
      });
      for (const a of cells) for (const b of cells) { if (a === b || a.dead || b.dead) continue; const ra = rOf(a), rb = rOf(b), d = Math.hypot(a.x - b.x, a.y - b.y); if (ra > rb * 1.12 && d < ra - rb * .35) { a.m += b.m * .9; die(b, a); } }
      cells = cells.filter(c => !c.dead || c === me); if (pellets.length < 520) addPellets(30); for (let i = respawn.length - 1; i >= 0; i--) { respawn[i].t -= dt; if (respawn[i].t <= 0) { respawn.splice(i, 1); cells.push(make(true, NAMES[(Math.random() * NAMES.length) | 0])); } }
      A.hud(1, Math.floor(me.m)); A.hud(2, 1 + cells.filter(c => !c.dead && c.m > me.m).length);
    }
    pellets.forEach(f => { if (Math.abs(f.x - cam.x) > W / 2 / cam.z + 10 || Math.abs(f.y - cam.y) > H / 2 / cam.z + 10) return; ctx.fillStyle = `hsl(${f.h},90%,62%)`; ctx.beginPath(); ctx.arc(f.x, f.y, 5, 0, TAU); ctx.fill(); });
    cells.slice().sort((a, b) => a.m - b.m).forEach(c => {
      if (c.dead) return; const r = rOf(c), wob = 1 + Math.sin(T * 6 + c.x) * .015; ctx.fillStyle = `hsl(${c.hue},75%,52%)`; ctx.strokeStyle = `hsl(${c.hue},85%,35%)`; ctx.lineWidth = Math.max(3, r * .08); ctx.beginPath(); ctx.arc(c.x, c.y, r * wob, 0, TAU); ctx.fill(); ctx.stroke();
      const ex = clamp((c.tx - c.x) * .02, -1, 1) * r * .12, ey = clamp((c.ty - c.y) * .02, -1, 1) * r * .12; ctx.fillStyle = '#fff'; [-1, 1].forEach(s => { ctx.beginPath(); ctx.arc(c.x + s * r * .3, c.y - r * .1, r * .2, 0, TAU); ctx.fill(); }); ctx.fillStyle = '#111'; [-1, 1].forEach(s => { ctx.beginPath(); ctx.arc(c.x + s * r * .3 + ex, c.y - r * .1 + ey, r * .09, 0, TAU); ctx.fill(); });
      if (r > 14) { ctx.font = `700 ${Math.max(11, r * .32)}px "Space Grotesk",sans-serif`; ctx.textAlign = 'center'; ctx.fillStyle = 'rgba(255,255,255,.85)'; ctx.fillText(c.name, c.x, c.y + r * .55); }
    });
    ctx.restore();
    const top = cells.filter(c => !c.dead).sort((a, b) => b.m - a.m).slice(0, 5); ctx.fillStyle = 'rgba(0,0,0,.4)'; ctx.fillRect(W - 150, 8, 142, 14 + top.length * 15); top.forEach((c, i) => A.text(`${i + 1}. ${c.name} ${Math.floor(c.m)}`, W - 142, 22 + i * 15, 11, c === me ? '#fde047' : '#e5e7eb', 'left'));
    if (mode === 'idle') A.text('Eat or be eaten', W / 2, H / 2, 34, 'rgba(255,255,255,.5)');
    pad.endFrame();
  });
  A.onStart(start); A.hud(4, A.bestScore()); A.hud(1, 12); A.hud(2, 1); A.hud(3, 0);
})();
