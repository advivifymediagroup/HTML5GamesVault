(() => {
  const MW = 38, MH = 26;
  const F = FPS({
    map: FPS.arena(MW, MH, {blocks: 6, crates: 12}), cell: 3, wallH: 6.5, eye: 2.3, fixed: true, speed: 0, roof: false,
    theme: {wall: '#a39b8d', crate: '#7a5a3a', floor: '#6f6a60', sun: 0xffe3b0, amb: 0x9aa7c8, line: '#4a4538'},
    stage: {key: 'sniperalley', bg: 0xe8c9a0, sky: ['#6aa3dd', '#f0d3a8', '#f7e6c8'], fog: [40, 160], bestHud: 4, exposure: 1.05, fov: 70},
    regen: 3, regenDelay: 5,
    weapons: [
      {id: 'sniper', name: 'Longshot .50', dmg: 100, rate: .4, bolt: .95, mag: 5, reserve: 40, reload: 2.4, spread: .01, recoil: 3, shape: 'sniper', range: 320, zoom: 6, headMul: 3, falloff: 0},
      {id: 'pistol', name: 'P9 Pistol', dmg: 24, rate: .27, mag: 12, reserve: 60, reload: 1.1, spread: .012, recoil: .6, shape: 'pistol', range: 90}
    ]
  });
  if (!F) return;
  const GUARD = {name: 'Guard', hp: 150, speed: 2.6, dmg: 7, rate: .45, acc: .38, range: 80, hold: 40, sight: 16, alertSight: 90, patrol: true, hunt: false, color: 0x8a3a3a, helmet: 0x4a2020, pants: 0x3a2a2a};
  let level = 0, score = 0, left = 0, timeLeft = 0, mode = 'idle', breath = 3, last = 0, nextT = 0;
  const P = F.P;
  // cells the sniper can actually see (ray from the eye to the ground there), so guards patrol through the field of view
  const seen = (x, z) => { const dx = x - P.x, dz = z - P.z, dy = -P.eye, d = Math.hypot(dx, dz, dy); return F.rayWall(P.x, P.eye, P.z, dx / d, dy / d, dz / d, d) >= d - .3; };
  const visibleCell = () => { let c; for (let i = 0; i < 60; i++) { c = F.randomCell(P.x, P.z, 22, 110); if (seen(c[0], c[1])) return c; } return c; };
  GUARD.pickWp = e => (Math.random() < .85 ? visibleCell() : F.randomCell(e.x, e.z, 8, 30));
  const spawnPlayer = () => { let best = null; for (let z = 1; z < MH - 1; z++) { const x = 1; if (F.open(x, z) && (!best || Math.abs(z - MH / 2) < Math.abs(best[1] - MH / 2))) best = [x, z]; } return best ? [F.center(best[0]), F.center(best[1])] : [F.center(1), F.center(1)]; };
  function setupLevel() {
    F.clearEnemies(); level++; const n = Math.min(14, 4 + level * 2); left = n; timeLeft = 55 + n * 9;
    const def = Object.assign({}, GUARD, {hp: GUARD.hp * (1 + (level - 1) * .1), acc: Math.min(.7, GUARD.acc + level * .03), dmg: GUARD.dmg + level});
    for (let i = 0; i < n; i++) { const [x, z] = i % 4 === 3 ? F.randomCell(P.x, P.z, 28, 120) : visibleCell(); F.spawn(def, 1, x, z); }
    F.slots.forEach(s => { s.mag = s.def.mag; }); F.addAmmo(.4); F.hudAmmo(); F.hud(1, left); F.hud(2, level);
    F.flash(`LEVEL ${level}: ${n} TARGETS`, 1500); F.status(`Eliminate ${n} guards before time runs out. Right-click / X scopes, Shift holds your breath.`);
  }
  function start() {
    level = 0; score = 0; mode = 'play'; const [x, z] = spawnPlayer(); F.reset(x, z, -Math.PI / 2);
    F.give('sniper', false); F.give('pistol', false); F.switchTo(0); F.showScopeBtn(true); F.active = true; F.paused = false; F.godT = 2; breath = 3;
    F.hud(3, 0); setupLevel(); F.hudHp(); F.cursorLock();
  }
  function end(msg) {
    mode = 'over'; F.active = false; F.setScope(false); F.releaseLock(); const isNew = F.best(score);
    F.show(msg, `Level ${level} · score ${score}${isNew ? ' — new best!' : ''}`, 'Take another shot');
  }
  F.onKill = (e, byPlayer, head) => {
    left--; score += 100 + (head ? 150 : 0) + Math.ceil(Math.max(0, timeLeft)); F.hud(1, left); F.hud(3, score);
    F.flash(head ? 'HEADSHOT' : 'TARGET DOWN', 600); F.feed(head ? 'Headshot +250' : 'Kill +100', head ? '#fde68a' : '#fff');
    if (left <= 0) { score += 500; F.hud(3, score); F.flash('LEVEL CLEAR +500', 1300); mode = 'next'; nextT = 2.6; }
  };
  F.onPlayerDeath = () => end('Shot down');
  F.onTick = dt => {
    if (mode === 'next') { nextT -= dt; if (nextT <= 0) { mode = 'play'; setupLevel(); F.respawnPlayer(P.x, P.z, 2); } }
    if (mode !== 'play') { P.swX = P.swY = 0; return; }
    timeLeft -= dt; const sec = Math.ceil(timeLeft); if (sec !== last) { last = sec; F.status(`Time ${sec}s · ${left} targets left`); }
    // scope sway, Shift holds breath
    const hold = F.scoped && keysDown.shift && breath > 0; breath = hold ? Math.max(0, breath - dt) : Math.min(3, breath + dt * .6);
    const amp = F.scoped ? (hold ? .0004 : .0035) : 0; P.swX = Math.sin(F.t * 1.3) * amp + Math.sin(F.t * 2.9) * amp * .5; P.swY = Math.cos(F.t * 1.7) * amp;
    if (timeLeft <= 0) end('Out of time');
  };
  const keysDown = {}; document.addEventListener('keydown', e => { keysDown[e.key.toLowerCase()] = true; }); document.addEventListener('keyup', e => { keysDown[e.key.toLowerCase()] = false; });
  F.onStart(start); F.hud(4, F.bestScore()); F.hud(1, 0); F.hud(2, 0); F.hud(3, 0);
  const [sx, sz] = spawnPlayer(); P.x = sx; P.z = sz; P.yaw = -Math.PI / 2;
})();
