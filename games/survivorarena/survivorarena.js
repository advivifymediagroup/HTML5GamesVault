(() => {
  const A = Arcade2D({key: 'survivorarena', w: 800, h: 480, bg: '#12161f', bestHud: 4});
  const {W, H, ctx, p, rnd, clamp} = A;
  const pad = TouchPad(A.wrap, {stick: true});
  const GOAL = 300;
  let pl, en, shots, gems, nums, mode = 'idle', t, kills, picks, offer, cdWand, cdHit = new Map(), T = 0, spawnT, bossAt;
  const U = [
    {id: 'dmg', name: 'Heavy hits', desc: '+25% damage to everything', col: '#f87171'},
    {id: 'rate', name: 'Rapid fire', desc: 'Wand fires 18% faster', col: '#fbbf24'},
    {id: 'multi', name: 'Twin bolts', desc: '+1 wand projectile', col: '#fde047'},
    {id: 'blades', name: 'Orbiting blades', desc: 'Spinning blades guard you (+1 each pick)', col: '#93c5fd'},
    {id: 'aura', name: 'Fire aura', desc: 'Burns everything close (grows each pick)', col: '#fb923c'},
    {id: 'speed', name: 'Swift boots', desc: '+12% move speed', col: '#4ade80'},
    {id: 'hp', name: 'Vitality', desc: '+30 max HP and a full heal', col: '#f472b6'},
    {id: 'magnet', name: 'Magnet', desc: 'Pick up gems from farther away', col: '#a78bfa'},
    {id: 'regen', name: 'Regeneration', desc: '+1 HP per second', col: '#34d399'}
  ];
  const TYPES = {
    bat: {hp: 14, sp: 95, r: 9, dmg: 6, col: '#a78bfa', xp: 1}, zombie: {hp: 34, sp: 58, r: 12, dmg: 9, col: '#65a30d', xp: 2},
    brute: {hp: 130, sp: 44, r: 20, dmg: 16, col: '#b45309', xp: 6}, ghost: {hp: 40, sp: 120, r: 11, dmg: 11, col: '#7dd3fc', xp: 3},
    boss: {hp: 900, sp: 52, r: 36, dmg: 24, col: '#e11d48', xp: 40}
  };
  pl = {x: 0, y: 0, hp: 100, max: 100, lvl: 1, xp: 0, need: 5, blades: 0, aura: 0, inv: 0, face: 1}; en = []; shots = []; gems = []; nums = [];
  const dist2 = (a, b) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2;

  function start() {
    pl = {x: 0, y: 0, hp: 100, max: 100, sp: 150, lvl: 1, xp: 0, need: 5, face: 1, inv: 0, dmg: 1, rate: 0, multi: 1, blades: 0, aura: 0, magnet: 60, regen: 0, ang: 0};
    en = []; shots = []; gems = []; nums = []; t = 0; kills = 0; picks = {}; offer = null; cdWand = 0; cdHit = new Map(); spawnT = 0; bossAt = 90; mode = 'play';
    A.hud(1, '0:00'); A.hud(2, 1); A.hud(3, 0); A.status('WASD / arrows or the stick to move. Your wand fires automatically. Survive 5:00!');
  }
  function spawn(type, ang) {
    const d = TYPES[type], a = ang == null ? rnd(0, 6.283) : ang, rr = 520, hpMul = 1 + t / 120;
    en.push({x: pl.x + Math.cos(a) * rr, y: pl.y + Math.sin(a) * rr, hp: d.hp * hpMul, max: d.hp * hpMul, sp: d.sp * rnd(.9, 1.1), r: d.r, dmg: d.dmg, col: d.col, xp: d.xp, cd: 0, flash: 0, type});
  }
  function hurtEnemy(e, dmg) {
    e.hp -= dmg; e.flash = .1; nums.push({x: e.x, y: e.y - e.r, v: Math.round(dmg), t: .6});
    if (e.hp <= 0 && !e.dead) { e.dead = true; kills++; A.hud(3, kills); gems.push({x: e.x, y: e.y, v: e.xp}); A.burst(e.x - pl.x + W / 2, e.y - pl.y + H / 2, e.col, 6, 90, 2); if (Math.random() < .015) gems.push({x: e.x + 8, y: e.y, v: 0, heal: 1}); }
  }
  function levelUp() {
    pl.lvl++; pl.xp -= pl.need; pl.need = Math.round(5 + pl.lvl * 4.5); A.hud(2, pl.lvl); A.beep(660, .1, 'triangle'); A.beep(990, .16, 'triangle');
    const pool = U.filter(u => !(u.id === 'multi' && (picks.multi || 0) >= 4)); offer = pool.sort(() => Math.random() - .5).slice(0, 3); mode = 'pick';
  }
  function apply(u) {
    picks[u.id] = (picks[u.id] || 0) + 1;
    if (u.id === 'dmg') pl.dmg *= 1.25; else if (u.id === 'rate') pl.rate += 1; else if (u.id === 'multi') pl.multi++; else if (u.id === 'blades') pl.blades++; else if (u.id === 'aura') pl.aura++;
    else if (u.id === 'speed') pl.sp *= 1.12; else if (u.id === 'hp') { pl.max += 30; pl.hp = pl.max; } else if (u.id === 'magnet') pl.magnet *= 1.6; else if (u.id === 'regen') pl.regen++;
    offer = null; mode = 'play';
  }
  function end(win) {
    mode = 'over'; const s = Math.floor(t) * 2 + kills, isNew = A.best(s);
    A.show(win ? 'You survived!' : 'You fell', `${win ? 'Five minutes survived! ' : `Lasted ${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}. `}Level ${pl.lvl}, ${kills} kills — score ${s}${isNew ? ' (new best!)' : ''}`, 'Fight again');
  }

  A.loop(dt => {
    T += dt; const sx = x => x - pl.x + W / 2, sy = y => y - pl.y + H / 2;
    // floor grid
    ctx.fillStyle = '#161b26'; ctx.fillRect(0, 0, W, H); ctx.strokeStyle = 'rgba(255,255,255,.05)'; ctx.lineWidth = 1;
    const gx = -((pl.x % 64) + 64) % 64 + (W / 2 % 64), gy = -((pl.y % 64) + 64) % 64 + (H / 2 % 64);
    ctx.beginPath(); for (let x = gx - 64; x < W + 64; x += 64) { ctx.moveTo(x, 0); ctx.lineTo(x, H); } for (let y = gy - 64; y < H + 64; y += 64) { ctx.moveTo(0, y); ctx.lineTo(W, y); } ctx.stroke();

    if (mode === 'play') {
      t += dt; pl.inv = Math.max(0, pl.inv - dt);
      const ax = pad.axis(); let mx = ax.x, my = ax.y; if (!mx && !my && p.down && p.type === 'mouse') { const dx = p.x - W / 2, dy = p.y - H / 2, l = Math.hypot(dx, dy); if (l > 14) { mx = dx / l; my = dy / l; } }
      pl.x += mx * pl.sp * dt; pl.y += my * pl.sp * dt; if (mx) pl.face = Math.sign(mx); pl.ang += dt * (2.6 + pl.blades * .2);
      if (pl.regen) pl.hp = Math.min(pl.max, pl.hp + pl.regen * dt);
      // spawning
      spawnT -= dt; if (spawnT <= 0) { spawnT = Math.max(.1, 1 - t / 170); const n = 1 + Math.floor(t / 70), r = Math.random(); for (let i = 0; i < n; i++) spawn(t > 140 && r < .15 ? 'ghost' : t > 80 && r < .25 ? 'brute' : t > 35 && r < .6 ? 'zombie' : 'bat'); }
      if (t >= bossAt) { spawn('boss'); bossAt += 75; A.flash('A BOSS APPEARS', 1100); A.beep(80, .5, 'sawtooth', .07); }
      // wand
      cdWand -= dt; if (cdWand <= 0 && en.length) { let nearest = null, nd = 1e9; en.forEach(e => { const d = dist2(e, pl); if (d < nd) { nd = d; nearest = e; } }); if (nearest && nd < 480 * 480) { const base = Math.atan2(nearest.y - pl.y, nearest.x - pl.x); for (let i = 0; i < pl.multi; i++) { const a = base + (i - (pl.multi - 1) / 2) * .18; shots.push({x: pl.x, y: pl.y, vx: Math.cos(a) * 420, vy: Math.sin(a) * 420, dmg: 13 * pl.dmg, life: 1.2, hit: new Set()}); } cdWand = .62 * Math.pow(.82, pl.rate); A.beep(520, .03, 'square', .015); } }
      shots.forEach(s => { s.x += s.vx * dt; s.y += s.vy * dt; s.life -= dt; for (const e of en) { if (!s.hit.has(e) && dist2(e, s) < (e.r + 5) ** 2) { s.hit.add(e); hurtEnemy(e, s.dmg); if (s.hit.size >= 2) s.life = 0; break; } } });
      // blades + aura
      const bladeR = 64; for (let i = 0; i < pl.blades; i++) { const a = pl.ang + i * 6.283 / pl.blades, bx = pl.x + Math.cos(a) * bladeR, by = pl.y + Math.sin(a) * bladeR; en.forEach(e => { if (dist2(e, {x: bx, y: by}) < (e.r + 9) ** 2 && (cdHit.get(e) || 0) < T) { cdHit.set(e, T + .35); hurtEnemy(e, 11 * pl.dmg); } }); }
      if (pl.aura) { const ar = 46 + pl.aura * 16; pl.auraT = (pl.auraT || 0) - dt; if (pl.auraT <= 0) { pl.auraT = .4; en.forEach(e => { if (dist2(e, pl) < (ar + e.r) ** 2) hurtEnemy(e, 5 * pl.aura * pl.dmg); }); } }
      // enemies
      en.forEach(e => {
        const dx = pl.x - e.x, dy = pl.y - e.y, d = Math.hypot(dx, dy) || 1; e.x += dx / d * e.sp * dt; e.y += dy / d * e.sp * dt; e.flash = Math.max(0, e.flash - dt); e.cd -= dt;
        if (d < e.r + 11 && e.cd <= 0 && pl.inv <= 0) { pl.hp -= e.dmg; pl.inv = .35; e.cd = .5; A.shake(5); A.beep(110, .08, 'sawtooth', .04); if (pl.hp <= 0) end(false); }
      });
      for (let i = 0; i < en.length; i++) for (let j = i + 1; j < Math.min(en.length, i + 14); j++) { const a = en[i], b = en[j], dx = a.x - b.x, dy = a.y - b.y, d = Math.hypot(dx, dy), m = a.r + b.r; if (d < m && d > .01) { const f = (m - d) * .25; a.x += dx / d * f; a.y += dy / d * f; b.x -= dx / d * f; b.y -= dy / d * f; } }
      en = en.filter(e => !e.dead && dist2(e, pl) < 900 * 900); shots = shots.filter(s => s.life > 0);
      // gems
      gems.forEach(g => { const d = Math.sqrt(dist2(g, pl)); if (d < pl.magnet || g.pull) { g.pull = true; g.x += (pl.x - g.x) / d * 320 * dt; g.y += (pl.y - g.y) / d * 320 * dt; } if (d < 14) { g.got = true; if (g.heal) pl.hp = Math.min(pl.max, pl.hp + 25); else { pl.xp += g.v; A.beep(900 + Math.random() * 200, .03, 'triangle', .02); } } });
      gems = gems.filter(g => !g.got); if (pl.xp >= pl.need) levelUp();
      nums.forEach(n => { n.t -= dt; n.y -= 24 * dt; }); nums = nums.filter(n => n.t > 0);
      const m = Math.floor(t / 60), s = Math.floor(t % 60); A.hud(1, m + ':' + String(s).padStart(2, '0')); if (t >= GOAL) end(true);
    } else if (mode === 'pick' && p.justDown) {
      offer.forEach((u, i) => { const x0 = W / 2 - 360 + i * 245; if (p.x > x0 && p.x < x0 + 230 && p.y > H / 2 - 100 && p.y < H / 2 + 110) apply(u); });
    }
    if (mode === 'pick') { const k = ['1', '2', '3'].findIndex(c => pad.keyHit(c)); if (k >= 0 && offer[k]) apply(offer[k]); }

    // draw
    gems.forEach(g => { ctx.fillStyle = g.heal ? '#f472b6' : '#38bdf8'; ctx.shadowColor = ctx.fillStyle; ctx.shadowBlur = 8; ctx.beginPath(); ctx.moveTo(sx(g.x), sy(g.y) - 6); ctx.lineTo(sx(g.x) + 5, sy(g.y)); ctx.lineTo(sx(g.x), sy(g.y) + 6); ctx.lineTo(sx(g.x) - 5, sy(g.y)); ctx.fill(); ctx.shadowBlur = 0; });
    en.forEach(e => {
      const x = sx(e.x), y = sy(e.y); if (x < -50 || x > W + 50 || y < -50 || y > H + 50) return;
      ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.beginPath(); ctx.ellipse(x, y + e.r * .8, e.r, e.r * .35, 0, 0, 6.283); ctx.fill();
      ctx.fillStyle = e.flash > 0 ? '#fff' : e.col; ctx.beginPath(); if (e.type === 'bat') { ctx.moveTo(x - e.r * 1.4, y - 3); ctx.quadraticCurveTo(x, y - e.r * 1.2 - Math.sin(T * 20) * 4, x + e.r * 1.4, y - 3); ctx.quadraticCurveTo(x, y + e.r, x - e.r * 1.4, y - 3); } else ctx.arc(x, y, e.r, 0, 6.283); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.fillRect(x - e.r * .4 - 2, y - e.r * .25, 4, 4); ctx.fillRect(x + e.r * .4 - 2, y - e.r * .25, 4, 4); ctx.fillStyle = '#111'; ctx.fillRect(x - e.r * .4, y - e.r * .2, 2, 2); ctx.fillRect(x + e.r * .4, y - e.r * .2, 2, 2);
      if (e.type === 'boss' || e.type === 'brute') { ctx.fillStyle = '#000a'; ctx.fillRect(x - e.r, y - e.r - 9, e.r * 2, 4); ctx.fillStyle = '#ef4444'; ctx.fillRect(x - e.r, y - e.r - 9, e.r * 2 * Math.max(0, e.hp / e.max), 4); }
    });
    shots.forEach(s => { ctx.fillStyle = '#fde047'; ctx.shadowColor = '#fbbf24'; ctx.shadowBlur = 10; ctx.beginPath(); ctx.arc(sx(s.x), sy(s.y), 5, 0, 6.283); ctx.fill(); ctx.shadowBlur = 0; });
    if (pl) {
      if (pl.aura && mode !== 'idle') { const ar = 46 + pl.aura * 16; const g = ctx.createRadialGradient(W / 2, H / 2, 6, W / 2, H / 2, ar); g.addColorStop(0, 'rgba(251,146,60,.05)'); g.addColorStop(1, 'rgba(251,146,60,.28)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(W / 2, H / 2, ar, 0, 6.283); ctx.fill(); }
      for (let i = 0; i < pl.blades; i++) { const a = pl.ang + i * 6.283 / pl.blades; ctx.save(); ctx.translate(W / 2 + Math.cos(a) * 64, H / 2 + Math.sin(a) * 64); ctx.rotate(a * 3); ctx.fillStyle = '#bfdbfe'; ctx.shadowColor = '#60a5fa'; ctx.shadowBlur = 8; ctx.fillRect(-4, -10, 8, 20); ctx.restore(); }
      const blink = pl.inv > 0 && Math.floor(T * 20) % 2; if (!blink) { ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.beginPath(); ctx.ellipse(W / 2, H / 2 + 12, 13, 5, 0, 0, 6.283); ctx.fill(); ctx.fillStyle = '#60a5fa'; ctx.shadowColor = '#3b82f6'; ctx.shadowBlur = 12; ctx.beginPath(); ctx.arc(W / 2, H / 2, 12, 0, 6.283); ctx.fill(); ctx.shadowBlur = 0; ctx.fillStyle = '#fde68a'; ctx.beginPath(); ctx.arc(W / 2, H / 2 - 3, 8, Math.PI, 0); ctx.fill(); ctx.fillStyle = '#fff'; ctx.fillRect(W / 2 + pl.face * 3 - 2, H / 2 - 1, 4, 4); }
      nums.forEach(n => { ctx.globalAlpha = Math.min(1, n.t * 2); A.text(String(n.v), sx(n.x), sy(n.y), 12, '#fff'); }); ctx.globalAlpha = 1;
      // HUD bars
      ctx.fillStyle = 'rgba(0,0,0,.5)'; ctx.fillRect(10, 10, 160, 12); ctx.fillStyle = '#ef4444'; ctx.fillRect(10, 10, 160 * clamp(pl.hp / pl.max, 0, 1), 12); ctx.fillStyle = 'rgba(0,0,0,.5)'; ctx.fillRect(10, 26, 160, 8); ctx.fillStyle = '#38bdf8'; ctx.fillRect(10, 26, 160 * clamp(pl.xp / pl.need, 0, 1), 8);
      A.text(`LV ${pl.lvl}`, 180, 22, 13, '#fff', 'left');
    }
    if (mode === 'pick') {
      ctx.fillStyle = 'rgba(5,8,16,.78)'; ctx.fillRect(0, 0, W, H); A.text('LEVEL UP — choose an upgrade (or press 1 / 2 / 3)', W / 2, H / 2 - 135, 22, '#fff');
      offer.forEach((u, i) => { const x0 = W / 2 - 360 + i * 245, y0 = H / 2 - 100; ctx.fillStyle = '#1e2638'; ctx.strokeStyle = u.col; ctx.lineWidth = 3; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x0, y0, 230, 210, 14) : ctx.rect(x0, y0, 230, 210); ctx.fill(); ctx.stroke(); A.text(String(i + 1), x0 + 22, y0 + 24, 18, u.col); A.text(u.name, x0 + 115, y0 + 80, 20, '#fff'); A.text(u.desc, x0 + 115, y0 + 130, 13, '#b6bfd6'); A.text('×' + (picks[u.id] || 0) + ' owned', x0 + 115, y0 + 185, 12, '#7d88a6'); });
    }
    if (mode === 'idle') A.text('Survive the horde', W / 2, H / 2, 34, 'rgba(255,255,255,.5)');
    pad.endFrame();
  });
  A.onStart(start); A.hud(4, A.bestScore()); A.hud(1, '0:00'); A.hud(2, 1); A.hud(3, 0);
})();
