(() => {
  const A = Arcade2D({key: 'tankblitz', w: 800, h: 520, bg: '#2f3a28', bestHud: 4});
  const {W, H, ctx, p, rnd} = A;
  const pad = TouchPad(A.wrap, {stick: true, buttons: [{id: 'fire', label: 'FIRE', size: 74}]});
  let me, en = [], bl = [], walls = [], pk = [], mode = 'idle', T = 0, wave = 0, kills = 0, breakT = 0, rapid = 0, shield = 0, cd = 0, msg = '', msgT = 0, spawnQ = [], spawnT = 0;
  const R = 16;
  const hud = () => { A.hud(1, wave); A.hud(2, Math.max(0, me.hp)); A.hud(3, kills); };
  function layout() {
    walls = [{x: 0, y: 0, w: W, h: 12, solid: 1}, {x: 0, y: H - 12, w: W, h: 12, solid: 1}, {x: 0, y: 0, w: 12, h: H, solid: 1}, {x: W - 12, y: 0, w: 12, h: H, solid: 1}];
    for (let i = 0; i < 7; i++) { const w = rnd(1, 3) * 40, h = rnd(1, 3) * 40, x = Math.round(rnd(120, W - 120 - w) / 20) * 20, y = Math.round(rnd(60, H - 60 - h) / 20) * 20; if (Math.hypot(x + w / 2 - W / 2, y + h / 2 - H / 2) < 90) continue; if (walls.some(o => o.solid !== 1 && x < o.x + o.w + 50 && x + w + 50 > o.x && y < o.y + o.h + 50 && y + h + 50 > o.y)) continue; walls.push({x, y, w, h, hp: i % 2 ? 3 : 0, solid: i % 2 ? 0 : 1}); }
  }
  function start() { layout(); me = {x: W / 2, y: H / 2, a: 0, ta: 0, hp: 5, hull: 0}; en = []; bl = []; pk = []; wave = 0; kills = 0; rapid = shield = 0; mode = 'play'; breakT = 1; hud(); A.status('WASD / arrows to drive, mouse to aim, click or Space to fire. Shells ricochet once off walls!'); }
  function nextWave() { wave++; const n = Math.min(12, 2 + wave), boss = wave % 5 === 0; spawnQ = []; for (let i = 0; i < n; i++) spawnQ.push(['grunt', 'grunt', 'rusher', 'sniper'][(Math.random() * (wave > 1 ? 4 : 2)) | 0]); if (boss) spawnQ.push('boss'); spawnT = 0; msg = boss ? `WAVE ${wave} — BOSS!` : `WAVE ${wave}`; msgT = 1.6; hud(); A.beep(300, .15, 'square', .05); }
  function spawn(t) { let x, y, k = 0; do { x = rnd(40, W - 40); y = Math.random() < .5 ? 40 : H - 40; k++; } while ((Math.hypot(x - me.x, y - me.y) < 200 || hitWall(x, y, R)) && k < 30); const d = {grunt: {hp: 1, sp: 70, rate: 1.7, bs: 280, c: '#c0392b'}, rusher: {hp: 2, sp: 125, rate: 2.6, bs: 300, c: '#e67e22'}, sniper: {hp: 2, sp: 55, rate: 2.4, bs: 520, c: '#8e44ad'}, boss: {hp: 14, sp: 50, rate: 1.1, bs: 340, c: '#111827'}}[t]; en.push(Object.assign({t, x, y, a: 0, ta: 0, cd: rnd(.5, 1.5), mh: d.hp, r: t === 'boss' ? 26 : R}, d)); }
  function hitWall(x, y, r) { return walls.some(w => x + r > w.x && x - r < w.x + w.w && y + r > w.y && y - r < w.y + w.h); }
  function move(o, dx, dy) { const r = o.r || R; o.x += dx; if (hitWall(o.x, o.y, r)) o.x -= dx; o.y += dy; if (hitWall(o.x, o.y, r)) o.y -= dy; }
  function fire(o, ang, spd, own, spread) { const n = spread || 1; for (let i = 0; i < n; i++) { const a = ang + (n > 1 ? (i - (n - 1) / 2) * .22 : 0); bl.push({x: o.x + Math.cos(a) * (o.r || R) * 1.3, y: o.y + Math.sin(a) * (o.r || R) * 1.3, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd, own, b: 0, life: 3}); } A.beep(own ? 220 : 160, .06, 'square', .04); }
  function dmgPlayer(n) { if (shield > 0) return; me.hp -= n; A.shake(6); A.beep(110, .2, 'sawtooth', .07); hud(); if (me.hp <= 0 && mode === 'play') { mode = 'over'; A.burst(me.x, me.y, '#f97316', 30, 220, 4); const isNew = A.best(wave * 100 + kills * 10); A.show('Tank destroyed', `Reached wave ${wave} with ${kills} kills${isNew ? ' — new best!' : '.'}`, 'Redeploy'); } }
  function drawTank(o, body, tur, isMe) {
    ctx.save(); ctx.translate(o.x, o.y); const r = o.r || R; ctx.save(); ctx.rotate(o.hull || 0); ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.fillRect(-r + 3, -r * .75 + 4, r * 2, r * 1.5); ctx.fillStyle = '#111'; ctx.fillRect(-r, -r * .9, r * 2, r * .35); ctx.fillRect(-r, r * .55, r * 2, r * .35); ctx.fillStyle = body; ctx.fillRect(-r * .85, -r * .62, r * 1.7, r * 1.24); ctx.restore(); ctx.rotate(o.a); ctx.fillStyle = tur; ctx.fillRect(0, -r * .17, r * 1.4, r * .34); ctx.beginPath(); ctx.arc(0, 0, r * .52, 0, 6.283); ctx.fill(); ctx.restore();
    if (o.hp !== undefined && o.mh && o.hp < o.mh) { ctx.fillStyle = '#000'; ctx.fillRect(o.x - 16, o.y - r - 10, 32, 4); ctx.fillStyle = '#22c55e'; ctx.fillRect(o.x - 16, o.y - r - 10, 32 * o.hp / o.mh, 4); }
  }
  A.loop(dt => {
    T += dt; ctx.fillStyle = '#3a4a2e'; ctx.fillRect(0, 0, W, H); for (let x = 0; x < W; x += 40) for (let y = 0; y < H; y += 40) { ctx.fillStyle = (x + y) % 80 ? '#3f5132' : '#3a4a2e'; ctx.fillRect(x, y, 40, 40); }
    if (mode === 'play' && me) {
      // player movement + aim
      const ax = pad.axis(); let mx = ax.x, my = ax.y; const l = Math.hypot(mx, my); if (l > .1) { move(me, mx * 170 * dt, my * 170 * dt); const ta = Math.atan2(my, mx); let d = ((ta - me.hull + 3 * Math.PI) % (2 * Math.PI)) - Math.PI; me.hull += d * Math.min(1, dt * 10); }
      let aimA = me.a; if (pad.touch && en.length) { let best = 1e9, tg = null; en.forEach(e => { const d = Math.hypot(e.x - me.x, e.y - me.y); if (d < best) { best = d; tg = e; } }); if (tg) aimA = Math.atan2(tg.y - me.y, tg.x - me.x); } else aimA = Math.atan2(p.y - me.y, p.x - me.x); me.a = aimA;
      cd -= dt; rapid -= dt; shield -= dt; const trig = pad.down.fire || pad.key(' ') || (p.down && p.type !== 'touch'); if (trig && cd <= 0) { fire(me, me.a, 440, 1, rapid > 0 ? 2 : 1); cd = rapid > 0 ? .22 : .42; }
      // waves
      if (spawnQ.length) { spawnT -= dt; if (spawnT <= 0) { spawn(spawnQ.shift()); spawnT = 1.1; } } else if (!en.length) { breakT -= dt; if (breakT <= 0) { nextWave(); breakT = 2.2; } }
      // enemies
      en.forEach(e => {
        const dx = me.x - e.x, dy = me.y - e.y, d = Math.hypot(dx, dy), ang = Math.atan2(dy, dx); e.a = ang; e.cd -= dt;
        let want = e.t === 'sniper' ? (d < 260 ? -1 : d > 380 ? 1 : 0) : e.t === 'boss' ? (d > 220 ? 1 : 0) : (d > 90 ? 1 : 0); const sx = Math.cos(ang), sy = Math.sin(ang), side = Math.sin(T * 1.3 + e.mh) * .6;
        if (want) { move(e, (sx * want - sy * side) * e.sp * dt, (sy * want + sx * side) * e.sp * dt); e.hull = Math.atan2(sy * want, sx * want); }
        if (e.cd <= 0 && d < 520) { e.cd = e.rate * rnd(.8, 1.2); if (e.t === 'boss') fire(e, ang, e.bs, 0, 3); else fire(e, ang + (Math.random() - .5) * (e.t === 'sniper' ? .04 : .3), e.bs, 0); }
        if (e.t === 'rusher' && d < R * 2 + 4) { dmgPlayer(1); e.hp = 0; A.burst(e.x, e.y, '#f97316', 12, 150, 3); }
        if (Math.hypot(me.x - e.x, me.y - e.y) < R + e.r) { const ang2 = Math.atan2(e.y - me.y, e.x - me.x); move(e, Math.cos(ang2) * 40 * dt, Math.sin(ang2) * 40 * dt); }
      });
      // bullets
      for (let i = bl.length - 1; i >= 0; i--) {
        const b = bl[i]; b.life -= dt; b.x += b.vx * dt; if (hitW(b)) { b.x -= b.vx * dt; if (b.b++ < 1) b.vx *= -1; else b.life = 0; } b.y += b.vy * dt; if (hitW(b)) { b.y -= b.vy * dt; if (b.b++ < 1) b.vy *= -1; else b.life = 0; }
        if (b.own) en.forEach(e => { if (b.life > 0 && Math.hypot(e.x - b.x, e.y - b.y) < e.r + 3) { e.hp--; b.life = 0; A.burst(b.x, b.y, '#fde68a', 5, 100, 2); A.beep(300, .05, 'square', .04); } });
        else if (Math.hypot(me.x - b.x, me.y - b.y) < R + 2) { b.life = 0; dmgPlayer(1); }
        if (b.life <= 0) bl.splice(i, 1);
      }
      for (let i = en.length - 1; i >= 0; i--) if (en[i].hp <= 0) { const e = en[i]; en.splice(i, 1); kills++; A.burst(e.x, e.y, '#f97316', 22, 200, 3.5); A.shake(e.t === 'boss' ? 12 : 3); A.beep(90, .2, 'sawtooth', .07); if (Math.random() < (e.t === 'boss' ? 1 : .22)) pk.push({x: e.x, y: e.y, k: ['heart', 'rapid', 'shield'][(Math.random() * 3) | 0], t: 10}); hud(); }
      for (let i = pk.length - 1; i >= 0; i--) { const q = pk[i]; q.t -= dt; if (Math.hypot(q.x - me.x, q.y - me.y) < 24) { if (q.k === 'heart') me.hp = Math.min(5, me.hp + 2); else if (q.k === 'rapid') rapid = 9; else shield = 7; A.beep(880, .1, 'triangle', .05); hud(); pk.splice(i, 1); } else if (q.t <= 0) pk.splice(i, 1); }
    }
    // draw
    walls.forEach(w => { ctx.fillStyle = w.solid ? '#566573' : '#a0723a'; ctx.fillRect(w.x, w.y, w.w, w.h); ctx.fillStyle = 'rgba(255,255,255,.12)'; ctx.fillRect(w.x, w.y, w.w, 4); if (!w.solid) { ctx.strokeStyle = '#6e4b1e'; ctx.lineWidth = 2; ctx.strokeRect(w.x + 3, w.y + 3, w.w - 6, w.h - 6); } });
    pk.forEach(q => { ctx.fillStyle = q.k === 'heart' ? '#ef4444' : q.k === 'rapid' ? '#facc15' : '#38bdf8'; ctx.beginPath(); ctx.arc(q.x, q.y, 11 + Math.sin(T * 6) * 2, 0, 6.283); ctx.fill(); A.text(q.k === 'heart' ? '+' : q.k === 'rapid' ? '»' : '◈', q.x, q.y, 14, '#fff'); });
    en.forEach(e => drawTank(e, e.c, '#222', false)); if (me && mode !== 'idle') { drawTank(me, '#2e86de', '#1b4f8a', true); if (shield > 0) { ctx.strokeStyle = `rgba(56,189,248,${.5 + Math.sin(T * 10) * .3})`; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(me.x, me.y, R + 7, 0, 6.283); ctx.stroke(); } }
    bl.forEach(b => { ctx.fillStyle = b.own ? '#fde047' : '#fb7185'; ctx.beginPath(); ctx.arc(b.x, b.y, 3.5, 0, 6.283); ctx.fill(); });
    if (mode === 'play' && p.type !== 'touch' && !pad.touch) { ctx.strokeStyle = 'rgba(255,255,255,.7)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(p.x, p.y, 9, 0, 6.283); ctx.moveTo(p.x - 14, p.y); ctx.lineTo(p.x + 14, p.y); ctx.moveTo(p.x, p.y - 14); ctx.lineTo(p.x, p.y + 14); ctx.stroke(); }
    if (msgT > 0) { msgT -= dt; A.text(msg, W / 2, 90, 40, `rgba(255,255,255,${Math.min(1, msgT * 1.5)})`); }
    if (mode === 'play' && (rapid > 0 || shield > 0)) A.text((rapid > 0 ? 'RAPID FIRE ' : '') + (shield > 0 ? 'SHIELD' : ''), W / 2, H - 26, 14, '#fde68a');
    if (mode === 'idle') A.text('Tank Blitz', W / 2, H / 2, 46, 'rgba(255,255,255,.55)');
    pad.endFrame();
  });
  function hitW(b) { return walls.some(w => { if (b.x > w.x && b.x < w.x + w.w && b.y > w.y && b.y < w.y + w.h) { if (!w.solid && b.own !== undefined && --w.hp <= 0) { walls.splice(walls.indexOf(w), 1); A.burst(b.x, b.y, '#a0723a', 10, 120, 3); } return true; } return false; }); }
  layout(); me = {x: W / 2, y: H / 2, a: 0, hull: 0, hp: 5}; en = []; bl = []; pk = []; A.onStart(start); A.hud(4, A.bestScore()); A.hud(1, 0); A.hud(2, 5); A.hud(3, 0);
})();
