(() => {
  const MW = 34, MH = 24, TARGET = 30, TIME = 300;
  const F = FPS({
    map: FPS.arena(MW, MH, {blocks: 12, crates: 18}), cell: 3, wallH: 4.2, roof: false,
    theme: {wall: '#8c93a0', crate: '#b9824a', floor: '#5a5d66'},
    stage: {key: 'strikeops', bg: 0x9cc0e8, sky: ['#5f9be0', '#a9cdf2', '#e9dcc4'], fog: [30, 95], bestHud: 4, exposure: 1.0},
    weapons: [
      {id: 'pistol', name: 'P9 Pistol', dmg: 26, rate: .27, mag: 12, reserve: 72, reload: 1.1, spread: .012, recoil: .6, shape: 'pistol', range: 100},
      {id: 'smg', name: 'Viper SMG', dmg: 15, rate: .07, mag: 34, reserve: 170, reload: 1.5, spread: .03, recoil: .5, auto: true, shape: 'smg', range: 70, falloff: .5},
      {id: 'rifle', name: 'AR-47', dmg: 24, rate: .1, mag: 30, reserve: 120, reload: 1.8, spread: .016, recoil: 1, auto: true, shape: 'rifle', range: 120},
      {id: 'shotgun', name: 'Breaker-12', dmg: 12, pellets: 9, rate: .8, mag: 6, reserve: 36, reload: 2.3, spread: .075, recoil: 2.2, shape: 'shotgun', range: 28, falloff: .9},
      {id: 'sniper', name: 'Longshot', dmg: 95, rate: 1.2, mag: 5, reserve: 25, reload: 2.4, spread: .004, recoil: 3, shape: 'sniper', range: 200, zoom: 3.5, headMul: 2, falloff: 0}
    ]
  });
  if (!F) return;
  const NAMES = ['Viper', 'Ghost', 'Rook', 'Nova', 'Echo', 'Blitz', 'Hawk', 'Raven', 'Cobra', 'Shade', 'Titan', 'Fox'];
  const BOT = {name: 'Operative', hp: 100, speed: 3.6, dmg: 8, rate: .21, acc: .5, range: 34, hold: 14, color: 0x3b82f6, helmet: 0x1e3a8a, sight: 45};
  const FOE = Object.assign({}, BOT, {color: 0xdc2626, helmet: 0x7f1d1d, pants: 0x3a2020});
  let score = [0, 0], kills = 0, deaths = 0, streak = 0, timeLeft = TIME, mode = 'idle', queue = [], last = 0, lastKillT = -9;
  const spawnPoint = team => { const cells = []; for (let z = 1; z < MH - 1; z++) for (let x = 1; x < MW - 1; x++) if (F.open(x, z) && (team === 0 ? x <= 5 : x >= MW - 6)) cells.push([F.center(x), F.center(z)]); return cells[(Math.random() * cells.length) | 0] || [F.center(2), F.center(2)]; };
  const faceCenter = (x, z) => Math.atan2(-(MW * 1.5 - x), -(MH * 1.5 - z));
  const spawnBot = team => { const [x, z] = spawnPoint(team), e = F.spawn(team === 0 ? BOT : FOE, team, x, z); e.name = NAMES[(Math.random() * NAMES.length) | 0]; e.yaw = team === 0 ? 0 : Math.PI; return e; };
  const hud = () => { F.hud(1, score[0]); F.hud(2, score[1]); F.hud(3, kills + ' / ' + deaths); };
  const fmt = s => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');

  function start() {
    score = [0, 0]; kills = deaths = streak = 0; timeLeft = TIME; queue = []; mode = 'play';
    const [px, pz] = spawnPoint(0); F.reset(px, pz, faceCenter(px, pz));
    ['pistol', 'smg', 'rifle', 'shotgun', 'sniper'].forEach(id => F.give(id, false)); F.switchTo(2); F.showScopeBtn(true);
    for (let i = 0; i < 4; i++) spawnBot(0); for (let i = 0; i < 5; i++) spawnBot(1);
    F.active = true; F.paused = false; F.godT = 2; hud(); F.hudHp(); F.hudAmmo(); F.cursorLock(); F.status('WASD move · Mouse aim · Click fire · R reload · 1-5 weapons · Right-click scope');
  }
  function finish() {
    mode = 'over'; F.active = false; F.releaseLock();
    const win = score[0] > score[1], tie = score[0] === score[1], isNew = F.best(kills);
    F.show(tie ? 'Draw' : win ? 'Victory!' : 'Defeat', `Blue ${score[0]} – ${score[1]} Red · your K/D ${kills}/${deaths}${isNew ? ' — new best kills!' : ''}`, 'Rematch');
  }
  F.onKill = (e, byPlayer, head, killer) => {
    const team = byPlayer ? 0 : killer ? killer.team : 1 - e.team; if (team !== e.team) score[team]++;
    if (byPlayer) {
      kills++; const now = F.t; streak = now - lastKillT < 5 ? streak + 1 : 1; lastKillT = now;
      F.feed(`You ▸ ${e.name}${head ? ' ⌖' : ''}`, '#fde68a'); if (head) F.flash('HEADSHOT', 500); else if (streak > 1) F.flash(['', '', 'DOUBLE KILL', 'TRIPLE KILL', 'ON FIRE!'][Math.min(4, streak)], 700);
      if (Math.random() < .35) F.dropPickup(Math.random() < .5 ? 'ammo' : 'hp', e.x, e.z);
    } else F.feed(`${killer ? killer.name : '?'} ▸ ${e.name}`, e.team === 0 ? '#93c5fd' : '#fca5a5');
    queue.push({t: 4, team: e.team}); hud(); if (score[0] >= TARGET || score[1] >= TARGET) finish();
  };
  F.onPlayerDeath = killer => { deaths++; streak = 0; hud(); F.flash('YOU DIED', 1200); F.feed(`${killer ? killer.name : '?'} ▸ You`, '#fca5a5'); queue.push({t: 3, team: -1}); };
  F.onTick = dt => {
    if (mode !== 'play') return; timeLeft -= dt; const sec = Math.ceil(timeLeft);
    if (sec !== last) { last = sec; F.status(`Time ${fmt(Math.max(0, timeLeft))} · first to ${TARGET} wins`); }
    for (let i = queue.length - 1; i >= 0; i--) { const q = queue[i]; q.t -= dt; if (q.t <= 0) { queue.splice(i, 1); if (q.team < 0) { const [x, z] = spawnPoint(0); F.respawnPlayer(x, z, 2.5); } else spawnBot(q.team); } }
    if (timeLeft <= 0) finish();
  };
  F.onInteract = () => {};
  F.onStart(start); F.hud(4, F.bestScore()); F.hud(1, 0); F.hud(2, 0); F.hud(3, '0 / 0');
  const [sx, sz] = spawnPoint(0); F.P.x = sx; F.P.z = sz; F.P.yaw = faceCenter(sx, sz);
})();
