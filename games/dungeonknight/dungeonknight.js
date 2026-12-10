(() => {
  const A = Arcade2D({key: 'dungeonknight', w: 800, h: 480, bg: '#10131a', bestHud: 4});
  const {W, H, ctx, p, rnd, clamp} = A;
  const WW = 1100, WH = 720;
  const pad = TouchPad(A.wrap, {stick: true, buttons: [{id: 'atk', label: 'ATK', size: 70, right: 14, bottom: 22}, {id: 'dash', label: 'DASH', right: 96, bottom: 14}, {id: 'slam', label: 'SLAM', right: 14, bottom: 104}]});
  const RAR = [{n: 'Common', c: '#9ca3af', m: 1}, {n: 'Rare', c: '#60a5fa', m: 1.6}, {n: 'Epic', c: '#c084fc', m: 2.4}];
  const SLOTS = {
    Sword: {stat: 'atk', base: 4, names: ['Rusty Sword', 'Steel Blade', 'Runed Claymore']}, Armor: {stat: 'def', base: 3, names: ['Leather Vest', 'Chainmail', 'Dragon Plate']},
    Boots: {stat: 'spd', base: 12, names: ['Worn Boots', 'Swift Greaves', 'Wind Treads']}, Ring: {stat: 'crit', base: 5, names: ['Copper Ring', 'Ruby Ring', 'Void Signet']}
  };
  let pl, en, arrows, fx, drops, mode = 'idle', floor, wave, kills, T = 0, cam = {x: 0, y: 0}, offer = null, gear, portal, boss, sw = null, nextWaveT = 0, banner = 0;
  const stats = () => { const g = gear, b = {atk: 10 + pl.lvl * 2, def: 0, spd: 150, crit: 5, hp: 100 + pl.lvl * 12}; Object.values(g).forEach(i => { if (i) b[i.stat] += i.val; }); return b; };
  gear = {}; pl = {x: WW / 2, y: WH / 2, hp: 100, lvl: 1, xp: 0, need: 20, face: 0, atkT: 0, atkCd: 0, dashT: 0, dashCd: 0, slamCd: 0, inv: 0, vx: 0, vy: 0, dx: 1, dy: 0}; en = []; arrows = []; fx = []; drops = [];
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

  function start() {
    gear = {Sword: null, Armor: null, Boots: null, Ring: null}; pl = {x: WW / 2, y: WH / 2, hp: 100, lvl: 1, xp: 0, need: 20, face: 0, atkT: 0, atkCd: 0, dashT: 0, dashCd: 0, slamCd: 0, inv: 0, vx: 0, vy: 0, dx: 1, dy: 0};
    pl.hp = stats().hp; floor = 0; kills = 0; en = []; arrows = []; fx = []; drops = []; portal = null; boss = null; mode = 'play'; A.hud(2, 1); A.hud(3, 0); newFloor();
    A.status('Aim with the mouse, click to attack. Shift dashes, Q slams. Clear 3 waves per floor.');
  }
  function newFloor() {
    floor++; wave = 0; en = []; arrows = []; drops = []; portal = null; pl.x = WW / 2; pl.y = WH - 120; A.hud(1, floor); A.flash(`FLOOR ${floor}`, 1200); nextWave();
  }
  function nextWave() {
    wave++; const n = 3 + floor * 2 + wave, boss3 = wave === 3 && floor % 3 === 0; en = en.filter(e => !e.dead);
    for (let i = 0; i < n; i++) { const r = Math.random(), t = floor > 1 && r < .22 ? 'orc' : r < .5 ? 'archer' : 'slime'; spawn(t); }
    if (boss3) { boss = spawn('boss'); A.flash('BOSS: GOLEM KING', 1400); A.beep(70, .6, 'sawtooth', .08); }
  }
  function spawn(type) {
    const hm = 1 + (floor - 1) * .3, D = {slime: {hp: 34, sp: 62, r: 13, dmg: 8, col: '#4ade80', xp: 4}, archer: {hp: 26, sp: 70, r: 12, dmg: 9, col: '#fbbf24', xp: 6}, orc: {hp: 110, sp: 84, r: 17, dmg: 17, col: '#a3a38a', xp: 12}, boss: {hp: 700, sp: 70, r: 34, dmg: 26, col: '#7c3aed', xp: 80}}[type];
    let x, y; do { x = rnd(60, WW - 60); y = rnd(60, WH - 60); } while (Math.hypot(x - pl.x, y - pl.y) < 260);
    const e = {type, x, y, hp: D.hp * hm, max: D.hp * hm, sp: D.sp, r: D.r, dmg: D.dmg * (1 + (floor - 1) * .15), col: D.col, xp: D.xp, cd: rnd(.6, 1.5), flash: 0, kx: 0, ky: 0, stun: 0, state: 0, st: 0, spawnT: .5}; en.push(e); return e;
  }
  function hit(e, dmg, kb, fromX, fromY) {
    if (e.dead || e.spawnT > 0) return; const s = stats(), crit = Math.random() * 100 < s.crit, d = Math.round(dmg * (crit ? 2 : 1)); e.hp -= d; e.flash = .1; const a = Math.atan2(e.y - fromY, e.x - fromX), k = e.type === 'boss' ? kb * .2 : kb; e.kx += Math.cos(a) * k; e.ky += Math.sin(a) * k;
    fx.push({k: 'num', x: e.x, y: e.y - e.r, v: d, crit, t: .7}); A.burst(e.x - cam.x, e.y - cam.y, e.col, crit ? 9 : 4, 100, 2.5); if (crit) A.beep(1000, .05, 'triangle', .04);
    if (e.hp <= 0) { e.dead = true; kills++; A.hud(3, kills); gainXp(e.xp); if (Math.random() < .09) drops.push({x: e.x, y: e.y, k: 'heart'}); if (e === boss) { boss = null; en.forEach(o => { if (!o.dead && o !== e) { o.hp = 0; o.dead = true; } }); } }
  }
  function gainXp(v) { pl.xp += v; while (pl.xp >= pl.need) { pl.xp -= pl.need; pl.lvl++; pl.need = Math.round(pl.need * 1.35); pl.hp = stats().hp; A.hud(2, pl.lvl); A.flash(`LEVEL ${pl.lvl}!`, 900); A.beep(660, .1, 'triangle'); A.beep(990, .15, 'triangle'); } }
  function hurt(dmg, fx0, fy0) {
    if (pl.inv > 0) return; const def = stats().def, d = Math.max(1, Math.round(dmg * (1 - def / (def + 25)))); pl.hp -= d; pl.inv = .5; A.shake(7); A.beep(120, .1, 'sawtooth', .05); fx.push({k: 'num', x: pl.x, y: pl.y - 16, v: d, hurt: true, t: .7});
    const a = Math.atan2(pl.y - fy0, pl.x - fx0); pl.vx += Math.cos(a) * 140; pl.vy += Math.sin(a) * 140; if (pl.hp <= 0) { mode = 'over'; const isNew = A.best(floor); A.show('You have fallen', `Reached floor ${floor} · level ${pl.lvl} · ${kills} kills${isNew ? ' — new best floor!' : ''}`, 'Descend again'); }
  }
  function makeLoot() {
    const slots = Object.keys(SLOTS), out = []; for (let i = 0; i < 3; i++) { const slot = slots[(Math.random() * 4) | 0], r = Math.random() < .12 + floor * .03 ? 2 : Math.random() < .4 + floor * .04 ? 1 : 0, sd = SLOTS[slot]; out.push({slot, stat: sd.stat, rar: r, name: sd.names[r], val: Math.round(sd.base * RAR[r].m * (1 + floor * .35) * rnd(.9, 1.15))}); } return out;
  }
  function attack() {
    if (pl.atkCd > 0) return; const s = stats(); pl.atkCd = Math.max(.2, .4 - s.spd * .0003); pl.atkT = .16; A.beep(300, .05, 'square', .03);
    if (pad.touch && !p.down) { let n = null, nd = 1e9; en.forEach(e => { const d = dist(e, pl); if (!e.dead && d < nd) { nd = d; n = e; } }); if (n) pl.face = Math.atan2(n.y - pl.y, n.x - pl.x); }
    en.forEach(e => { if (e.dead) return; const d = dist(e, pl), a = Math.atan2(e.y - pl.y, e.x - pl.x); if (d < 74 + e.r && Math.abs(Math.atan2(Math.sin(a - pl.face), Math.cos(a - pl.face))) < 1.0) hit(e, s.atk * rnd(.9, 1.15), 160, pl.x, pl.y); });
  }

  A.loop(dt => {
    T += dt; ctx.fillStyle = '#1a1d27'; ctx.fillRect(0, 0, W, H);
    if (mode === 'play') {
      const s = stats(); ['atkT', 'atkCd', 'dashCd', 'slamCd', 'inv', 'dashT'].forEach(k => { pl[k] = Math.max(0, pl[k] - dt); });
      const ax = pad.axis(), sp = s.spd * (pl.dashT > 0 ? 3.2 : 1); let mx = ax.x, my = ax.y; if (pl.dashT > 0) { mx = pl.dx; my = pl.dy; }
      pl.x += (mx * sp + pl.vx) * dt; pl.y += (my * sp + pl.vy) * dt; pl.vx *= Math.pow(.02, dt); pl.vy *= Math.pow(.02, dt); pl.x = clamp(pl.x, 30, WW - 30); pl.y = clamp(pl.y, 30, WH - 30);
      if (ax.x || ax.y) { pl.dx = ax.x; pl.dy = ax.y; }
      if (!pad.touch || p.down) { pl.face = Math.atan2(p.y + cam.y - pl.y, p.x + cam.x - pl.x); } else if (ax.x || ax.y) pl.face = Math.atan2(ax.y, ax.x);
      if ((p.down && p.type === 'mouse' && p.justDown) || pad.key(' ') || pad.hit('atk') || pad.key('j') || (p.down && p.type === 'mouse' && pl.atkCd <= 0)) attack();
      if ((pad.keyHit('shift') || pad.hit('dash')) && pl.dashCd <= 0) { pl.dashT = .16; pl.dashCd = 1.1; pl.inv = .3; A.beep(500, .08, 'triangle', .03); }
      if ((pad.keyHit('q') || pad.hit('slam')) && pl.slamCd <= 0) { pl.slamCd = 6; A.shake(9); A.beep(70, .3, 'sawtooth', .08); fx.push({k: 'ring', x: pl.x, y: pl.y, r: 10, t: .4}); en.forEach(e => { if (!e.dead && dist(e, pl) < 120 + e.r) { hit(e, s.atk * 2.2, 260, pl.x, pl.y); e.stun = .8; } }); }
      // enemies
      en.forEach(e => {
        if (e.dead) return; e.flash = Math.max(0, e.flash - dt); e.spawnT = Math.max(0, e.spawnT - dt); e.stun = Math.max(0, e.stun - dt); e.cd -= dt; e.x += e.kx * dt; e.y += e.ky * dt; e.kx *= Math.pow(.01, dt); e.ky *= Math.pow(.01, dt); e.x = clamp(e.x, 20, WW - 20); e.y = clamp(e.y, 20, WH - 20);
        if (e.spawnT > 0 || e.stun > 0) return; const dx = pl.x - e.x, dy = pl.y - e.y, d = Math.hypot(dx, dy) || 1, ux = dx / d, uy = dy / d;
        if (e.type === 'archer') { const want = d > 280 ? 1 : d < 180 ? -1 : 0; e.x += ux * e.sp * want * dt; e.y += uy * e.sp * want * dt; if (e.cd <= 0 && d < 420) { e.cd = 1.7; arrows.push({x: e.x, y: e.y, vx: ux * 260, vy: uy * 260, dmg: e.dmg, life: 2}); } }
        else if (e.type === 'boss') {
          e.st -= dt; if (e.st <= 0) { e.state = (e.state + 1) % 3; e.st = e.state === 1 ? .7 : 2.2; if (e.state === 2) { for (let i = 0; i < 14; i++) arrows.push({x: e.x, y: e.y, vx: Math.cos(i / 14 * 6.283) * 190, vy: Math.sin(i / 14 * 6.283) * 190, dmg: e.dmg * .45, life: 3}); A.shake(6); } if (e.state === 1) { e.cx = ux * 420; e.cy = uy * 420; } }
          if (e.state === 1) { e.x += e.cx * dt; e.y += e.cy * dt; } else if (e.state === 0) { e.x += ux * e.sp * dt; e.y += uy * e.sp * dt; }
          if (d < e.r + 14 && e.cd <= 0) { e.cd = .8; hurt(e.dmg, e.x, e.y); }
        } else { const v = e.type === 'orc' && e.cd < .5 && e.cd > 0 ? e.sp * 2.6 : e.sp; e.x += ux * v * dt; e.y += uy * v * dt; if (d < e.r + 14 && e.cd <= 0) { e.cd = e.type === 'orc' ? 1.3 : .9; hurt(e.dmg, e.x, e.y); } }
      });
      for (let i = 0; i < en.length; i++) for (let j = i + 1; j < en.length; j++) { const a = en[i], b = en[j]; if (a.dead || b.dead) continue; const dx = a.x - b.x, dy = a.y - b.y, d = Math.hypot(dx, dy), m = a.r + b.r; if (d < m && d > .01) { const f = (m - d) * .3; a.x += dx / d * f; a.y += dy / d * f; b.x -= dx / d * f; b.y -= dy / d * f; } }
      arrows.forEach(a => { a.x += a.vx * dt; a.y += a.vy * dt; a.life -= dt; if (Math.hypot(a.x - pl.x, a.y - pl.y) < 14) { hurt(a.dmg, a.x, a.y); a.life = 0; } if (a.x < 0 || a.y < 0 || a.x > WW || a.y > WH) a.life = 0; }); arrows = arrows.filter(a => a.life > 0);
      drops.forEach(d => { if (Math.hypot(d.x - pl.x, d.y - pl.y) < 24) { d.got = true; pl.hp = Math.min(stats().hp, pl.hp + 30); A.beep(700, .08, 'triangle'); } }); drops = drops.filter(d => !d.got);
      en = en.filter(e => !e.dead || (e.deadT = (e.deadT || 0) + dt) < .3);
      // wave logic
      if (!portal && !en.some(e => !e.dead)) { if (wave < 3) { nextWaveT += dt; if (nextWaveT > 1.2) { nextWaveT = 0; A.flash(`WAVE ${wave + 1}`, 800); nextWave(); } } else { portal = {x: WW / 2, y: 140, loot: makeLoot()}; A.flash('FLOOR CLEARED', 1100); A.status('Step on the glowing chest to claim loot, then take the portal down.'); } }
      if (portal && !portal.opened && Math.hypot(pl.x - portal.x, pl.y - portal.y) < 36) { portal.opened = true; offer = portal.loot; mode = 'loot'; }
      if (portal && portal.taken && Math.hypot(pl.x - portal.x - 140, pl.y - portal.y) < 36) { newFloor(); }
    } else if (mode === 'loot') {
      if (p.justDown) offer.forEach((it, i) => { const x0 = W / 2 - 360 + i * 245; if (p.x > x0 && p.x < x0 + 230 && p.y > H / 2 - 110 && p.y < H / 2 + 110) take(it); });
      const k = ['1', '2', '3'].findIndex(c => pad.keyHit(c)); if (k >= 0) take(offer[k]);
    }
    function take(it) { gear[it.slot] = it; offer = null; mode = 'play'; portal.taken = true; pl.hp = Math.min(stats().hp, pl.hp + 40); A.flash(it.name.toUpperCase(), 800); A.beep(880, .12, 'triangle'); A.status('Equipped ' + it.name + '. Walk into the portal to descend.'); }

    // camera + world draw
    cam.x = clamp(pl.x - W / 2, 0, WW - W); cam.y = clamp(pl.y - H / 2, 0, WH - H); const sx = x => x - cam.x, sy = y => y - cam.y;
    ctx.save(); ctx.fillStyle = '#232735'; ctx.fillRect(sx(0), sy(0), WW, WH); for (let x = 0; x < WW; x += 60) for (let y = 0; y < WH; y += 60) if (((x + y) / 60) % 2 === 0) { ctx.fillStyle = '#272b3b'; ctx.fillRect(sx(x), sy(y), 60, 60); }
    ctx.strokeStyle = '#5b4a3a'; ctx.lineWidth = 14; ctx.strokeRect(sx(0), sy(0), WW, WH); ctx.fillStyle = '#ffb347'; [[0, 0], [WW, 0], [0, WH], [WW, WH], [WW / 2, 0], [WW / 2, WH]].forEach(([x, y]) => { ctx.shadowColor = '#ff8c1a'; ctx.shadowBlur = 24; ctx.beginPath(); ctx.arc(sx(x), sy(y), 7 + Math.sin(T * 9 + x) * 1.5, 0, 6.283); ctx.fill(); }); ctx.shadowBlur = 0;
    if (portal) { const pc = portal; ctx.fillStyle = pc.taken ? '#475569' : '#fbbf24'; ctx.shadowColor = '#fbbf24'; ctx.shadowBlur = pc.taken ? 0 : 20; ctx.fillRect(sx(pc.x) - 18, sy(pc.y) - 14, 36, 28); ctx.fillStyle = '#7c2d12'; ctx.fillRect(sx(pc.x) - 18, sy(pc.y) - 2, 36, 5); ctx.shadowBlur = 0; ctx.strokeStyle = '#a78bfa'; ctx.lineWidth = 4; ctx.shadowColor = '#a78bfa'; ctx.shadowBlur = pc.taken ? 22 : 4; ctx.beginPath(); ctx.ellipse(sx(pc.x + 140), sy(pc.y), 26, 38 + Math.sin(T * 5) * 3, 0, 0, 6.283); ctx.stroke(); ctx.shadowBlur = 0; A.text(pc.taken ? 'PORTAL' : 'CHEST', sx(pc.x + (pc.taken ? 140 : 0)), sy(pc.y) - 48, 12, '#fff'); }
    drops.forEach(d => { ctx.fillStyle = '#fb7185'; ctx.beginPath(); ctx.arc(sx(d.x) - 4, sy(d.y) - 2, 5, 0, 6.283); ctx.arc(sx(d.x) + 4, sy(d.y) - 2, 5, 0, 6.283); ctx.fill(); ctx.beginPath(); ctx.moveTo(sx(d.x) - 9, sy(d.y)); ctx.lineTo(sx(d.x), sy(d.y) + 10); ctx.lineTo(sx(d.x) + 9, sy(d.y)); ctx.fill(); });
    en.forEach(e => {
      const x = sx(e.x), y = sy(e.y); ctx.globalAlpha = e.dead ? .3 : e.spawnT > 0 ? .35 : 1; ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.beginPath(); ctx.ellipse(x, y + e.r * .8, e.r, e.r * .35, 0, 0, 6.283); ctx.fill();
      ctx.fillStyle = e.flash > 0 ? '#fff' : e.stun > 0 ? '#94a3b8' : e.col; ctx.beginPath(); if (e.type === 'slime') ctx.ellipse(x, y, e.r, e.r * (.8 + Math.sin(T * 8 + e.x) * .08), 0, 0, 6.283); else if (e.type === 'archer') { ctx.moveTo(x, y - e.r); ctx.lineTo(x + e.r, y + e.r); ctx.lineTo(x - e.r, y + e.r); ctx.closePath(); } else ctx.rect(x - e.r, y - e.r, e.r * 2, e.r * 2); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.fillRect(x - e.r * .45 - 2, y - e.r * .2, 4, 4); ctx.fillRect(x + e.r * .45 - 2, y - e.r * .2, 4, 4); if (e.type === 'boss') { ctx.fillStyle = '#facc15'; ctx.fillRect(x - e.r * .6, y - e.r - 8, e.r * 1.2, 8); ctx.fillStyle = '#0008'; ctx.fillRect(x - 60, y - e.r - 20, 120, 6); ctx.fillStyle = '#ef4444'; ctx.fillRect(x - 60, y - e.r - 20, 120 * Math.max(0, e.hp / e.max), 6); } ctx.globalAlpha = 1;
    });
    arrows.forEach(a => { ctx.strokeStyle = '#fde68a'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(sx(a.x), sy(a.y)); ctx.lineTo(sx(a.x - a.vx * .04), sy(a.y - a.vy * .04)); ctx.stroke(); });
    if (pl) {
      const x = sx(pl.x), y = sy(pl.y), blink = pl.inv > 0 && Math.floor(T * 24) % 2;
      if (pl.atkT > 0) { ctx.fillStyle = 'rgba(255,255,255,.45)'; ctx.beginPath(); ctx.moveTo(x, y); ctx.arc(x, y, 74, pl.face - 1, pl.face + 1); ctx.closePath(); ctx.fill(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(x, y, 74, pl.face - 1, pl.face + 1); ctx.stroke(); }
      if (!blink) { ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.beginPath(); ctx.ellipse(x, y + 11, 13, 5, 0, 0, 6.283); ctx.fill(); ctx.fillStyle = pl.dashT > 0 ? '#bfdbfe' : '#3b82f6'; ctx.shadowColor = '#60a5fa'; ctx.shadowBlur = 12; ctx.beginPath(); ctx.arc(x, y, 12, 0, 6.283); ctx.fill(); ctx.shadowBlur = 0; ctx.fillStyle = '#e5e7eb'; ctx.beginPath(); ctx.arc(x, y - 3, 8, Math.PI, 0); ctx.fill(); ctx.save(); ctx.translate(x, y); ctx.rotate(pl.face + (pl.atkT > 0 ? (pl.atkT / .16 - .5) * 1.8 : .4)); ctx.fillStyle = '#e2e8f0'; ctx.fillRect(10, -2, 26, 4); ctx.fillStyle = '#a16207'; ctx.fillRect(7, -4, 4, 8); ctx.restore(); }
    }
    fx.forEach(f => { f.t -= dt; if (f.k === 'num') { f.y -= 28 * dt; ctx.globalAlpha = Math.min(1, f.t * 2); A.text(String(f.v), sx(f.x), sy(f.y), f.crit ? 20 : 13, f.hurt ? '#f87171' : f.crit ? '#fde047' : '#fff'); ctx.globalAlpha = 1; } else if (f.k === 'ring') { f.r += 380 * dt; ctx.strokeStyle = `rgba(250,204,21,${Math.max(0, f.t * 2.5)})`; ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(sx(f.x), sy(f.y), f.r, 0, 6.283); ctx.stroke(); } }); fx = fx.filter(f => f.t > 0);
    ctx.restore();
    if (pl && mode !== 'idle') {
      const s = stats(); ctx.fillStyle = 'rgba(0,0,0,.55)'; ctx.fillRect(10, 10, 180, 14); ctx.fillStyle = '#ef4444'; ctx.fillRect(10, 10, 180 * clamp(pl.hp / s.hp, 0, 1), 14); A.text(`${Math.ceil(Math.max(0, pl.hp))}/${s.hp}`, 100, 17, 11, '#fff'); ctx.fillStyle = 'rgba(0,0,0,.55)'; ctx.fillRect(10, 28, 180, 7); ctx.fillStyle = '#38bdf8'; ctx.fillRect(10, 28, 180 * clamp(pl.xp / pl.need, 0, 1), 7);
      A.text(`ATK ${s.atk}  DEF ${s.def}  SPD ${Math.round(s.spd)}  CRIT ${s.crit}%`, 10, 48, 11, '#cbd5e1', 'left'); A.text(`Dash ${pl.dashCd > 0 ? pl.dashCd.toFixed(1) : 'ready'} · Slam ${pl.slamCd > 0 ? pl.slamCd.toFixed(1) : 'ready'}`, 10, 64, 11, '#94a3b8', 'left');
    }
    if (mode === 'loot') {
      ctx.fillStyle = 'rgba(5,8,16,.82)'; ctx.fillRect(0, 0, W, H); A.text('TREASURE — choose one (or press 1 / 2 / 3)', W / 2, H / 2 - 140, 22, '#fde68a');
      offer.forEach((it, i) => { const x0 = W / 2 - 360 + i * 245, y0 = H / 2 - 110, cur = gear[it.slot], R = RAR[it.rar]; ctx.fillStyle = '#1e2638'; ctx.strokeStyle = R.c; ctx.lineWidth = 3; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x0, y0, 230, 220, 14) : ctx.rect(x0, y0, 230, 220); ctx.fill(); ctx.stroke(); A.text(String(i + 1), x0 + 20, y0 + 22, 18, R.c); A.text(R.n, x0 + 115, y0 + 26, 13, R.c); A.text(it.name, x0 + 115, y0 + 70, 20, '#fff'); A.text(`${it.slot}: +${it.val} ${it.stat.toUpperCase()}`, x0 + 115, y0 + 118, 16, '#a7f3d0'); A.text(cur ? `Now: ${cur.name} +${cur.val} ${cur.stat.toUpperCase()}` : 'Empty slot', x0 + 115, y0 + 165, 12, '#94a3b8'); const d = it.val - (cur ? cur.val : 0); A.text(d >= 0 ? `▲ +${d}` : `▼ ${d}`, x0 + 115, y0 + 195, 14, d >= 0 ? '#4ade80' : '#f87171'); });
    }
    if (mode === 'idle') A.text('Descend. Fight. Loot.', W / 2, H / 2, 34, 'rgba(255,255,255,.5)');
    pad.endFrame();
  });
  A.onStart(start); A.hud(4, A.bestScore()); A.hud(1, 0); A.hud(2, 1); A.hud(3, 0);
})();
