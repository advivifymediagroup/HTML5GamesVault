(() => {
  const MW = 30, MH = 22;
  const F = FPS({
    map: FPS.arena(MW, MH, {blocks: 7, crates: 12}), cell: 3, wallH: 4.5, roof: true,
    theme: {wall: '#4d5561', crate: '#6b5236', floor: '#262a31', sun: 0x7f95d8, amb: 0x2b3560, line: '#111418'},
    stage: {key: 'outpostz', bg: 0x05070d, fog: [6, 38], bestHud: 4, exposure: 1.35, fov: 74},
    regen: 5, regenDelay: 7,
    weapons: [
      {id: 'pistol', name: 'P9 Pistol', dmg: 30, rate: .26, mag: 12, reserve: 96, reload: 1.1, spread: .012, recoil: .6, shape: 'pistol', range: 60},
      {id: 'smg', name: 'Viper SMG', dmg: 22, rate: .07, mag: 40, reserve: 200, reload: 1.5, spread: .03, recoil: .5, auto: true, shape: 'smg', range: 50, falloff: .4},
      {id: 'rifle', name: 'AR-47', dmg: 38, rate: .1, mag: 30, reserve: 150, reload: 1.8, spread: .016, recoil: 1, auto: true, shape: 'rifle', range: 80},
      {id: 'shotgun', name: 'Breaker-12', dmg: 24, pellets: 9, rate: .75, mag: 6, reserve: 48, reload: 2.3, spread: .075, recoil: 2.2, shape: 'shotgun', range: 22, falloff: .8}
    ]
  });
  if (!F) return;
  const THREE_ = window.THREE;
  const TYPES = {
    walker: {name: 'Walker', hp: 70, speed: 2.1, dmg: 12, rate: .9, melee: true, zombie: true, bar: true, color: 0x4a5d3a, skin: 0x7fa06a, pants: 0x2b3322},
    runner: {name: 'Runner', hp: 45, speed: 4.3, dmg: 9, rate: .7, melee: true, zombie: true, bar: true, color: 0x6b3a3a, skin: 0xa07a6a, pants: 0x3a2222, scale: .95},
    brute: {name: 'Brute', hp: 380, speed: 1.7, dmg: 28, rate: 1.1, melee: true, zombie: true, bar: true, color: 0x39455a, skin: 0x6f8f66, pants: 0x1f2630, scale: 1.35},
    boss: {name: 'Abomination', hp: 1800, speed: 2.2, dmg: 40, rate: 1.0, melee: true, zombie: true, bar: true, color: 0x5a2a46, skin: 0x8f6a9a, pants: 0x2a1424, scale: 1.8}
  };
  const STATIONS = [{id: 'smg', cost: 600, color: 0x22d3ee}, {id: 'rifle', cost: 900, color: 0xfbbf24}, {id: 'shotgun', cost: 1000, color: 0xf472b6}];
  let wave = 0, points = 0, kills = 0, mode = 'idle', breakT = 0, toSpawn = 0, spawnT = 0, stations = [];

  const label = text => { const c = document.createElement('canvas'); c.width = 256; c.height = 64; const x = c.getContext('2d'); x.font = '800 30px "Space Grotesk",sans-serif'; x.textAlign = 'center'; x.fillStyle = '#fff'; x.shadowColor = '#000'; x.shadowBlur = 6; x.fillText(text, 128, 42); const t = new THREE_.CanvasTexture(c); t.encoding = THREE_.sRGBEncoding; const s = new THREE_.Sprite(new THREE_.SpriteMaterial({map: t, transparent: true, depthWrite: false})); s.scale.set(2.8, .7, 1); return s; };
  function buildStations() {
    stations.forEach(s => F.scene.remove(s.g)); stations = [];
    const spots = []; for (let z = 2; z < MH - 2; z++) for (let x = 2; x < MW - 2; x++) if (F.open(x, z) && F.open(x - 1, z) && F.open(x + 1, z) && F.open(x, z - 1) && F.open(x, z + 1)) spots.push([x, z]);
    const used = [], pick = () => { for (let i = 0; i < 200; i++) { const s = spots[(Math.random() * spots.length) | 0]; if (used.every(u => Math.hypot(u[0] - s[0], u[1] - s[1]) > 7)) { used.push(s); return s; } } return spots[0]; };
    STATIONS.forEach(st => {
      const def = F.guns.find(w => w.id === st.id), [cx, cz] = pick(), g = new THREE_.Group();
      const post = new THREE_.Mesh(new THREE_.BoxGeometry(.9, 1.1, .5), new THREE_.MeshStandardMaterial({color: 0x20242c, roughness: .5, metalness: .6}));
      const glow = new THREE_.Mesh(new THREE_.BoxGeometry(.7, .12, .55), new THREE_.MeshStandardMaterial({color: st.color, emissive: st.color, emissiveIntensity: .9}));
      const l = new THREE_.PointLight(st.color, 1.2, 9); l.position.y = 1.6; const tag = label(`${def.name} $${st.cost}`); tag.position.y = 1.9; post.position.y = .55; glow.position.y = 1.15;
      g.add(post, glow, l, tag); g.position.set(F.center(cx), 0, F.center(cz)); F.scene.add(g); stations.push({...st, def, x: g.position.x, z: g.position.z, g});
    }); F.polish();
  }
  const nearStation = () => stations.find(s => Math.hypot(F.P.x - s.x, F.P.z - s.z) < 2.4);
  F.onInteract = () => {
    if (mode !== 'play') return; const s = nearStation(); if (!s) return;
    const owned = F.slots.findIndex(g => g.def.id === s.id), cost = owned >= 0 ? Math.ceil(s.cost / 3) : s.cost;
    if (points < cost) { F.flash('NOT ENOUGH POINTS', 600); F.beep(120, .15, 'square', .05); return; }
    points -= cost; F.hud(2, points); F.give(s.id); F.beep(660, .1, 'triangle'); F.beep(990, .15, 'triangle'); F.flash(owned >= 0 ? 'AMMO REFILLED' : s.def.name.toUpperCase(), 700);
  };

  const hpMul = () => 1 + (wave - 1) * .12;
  function spawnZombie() {
    let t = 'walker'; const r = Math.random();
    if (wave % 5 === 0 && toSpawn === 1) t = 'boss'; else if (wave >= 5 && r < .12) t = 'brute'; else if (wave >= 2 && r < .1 + wave * .04) t = 'runner';
    const base = TYPES[t], def = Object.assign({}, base, {hp: base.hp * hpMul(), speed: base.speed * (1 + Math.min(.4, (wave - 1) * .03))});
    const [x, z] = F.randomCell(F.P.x, F.P.z, 20, 90); F.spawn(def, 1, x, z); toSpawn--;
  }
  function nextWave() {
    wave++; toSpawn = 6 + (wave - 1) * 4 + (wave % 5 === 0 ? 1 : 0); spawnT = 0; mode = 'play'; F.hud(1, wave); F.best(wave);
    F.flash(wave % 5 === 0 ? `WAVE ${wave} — BOSS` : `WAVE ${wave}`, 1500); F.beep(120, .5, 'sawtooth', .07); F.status(`Wave ${wave}: ${toSpawn} infected incoming. Stay mobile and use the wall buys (E).`);
  }
  function start() {
    wave = 0; points = 500; kills = 0; mode = 'break'; breakT = 4; const [x, z] = [F.center(MW >> 1), F.center(MH >> 1)];
    F.reset(x, z, 0); F.give('pistol'); F.showScopeBtn(false); buildStations(); F.active = true; F.paused = false; F.godT = 3;
    F.hud(1, 0); F.hud(2, points); F.hud(3, 0); F.hudHp(); F.hudAmmo(); F.cursorLock(); F.status('Get ready…');
  }
  F.onKill = (e, byPlayer, head) => {
    points += head ? 100 : 60; kills++; F.hud(2, points); F.hud(3, kills); if (head) F.beep(1200, .06, 'triangle', .05);
    if (Math.random() < .12) F.dropPickup(Math.random() < .5 ? 'hp' : 'ammo', e.x, e.z);
  };
  F.onPlayerDeath = () => { mode = 'over'; F.active = false; F.releaseLock(); const isNew = F.best(wave); F.show('You were overrun', `You reached wave ${wave} (${Math.max(0, wave - 1)} cleared) with ${kills} kills${isNew ? ' — new best!' : '.'}`, 'Fight again'); };
  F.onTick = dt => {
    if (mode === 'break') { breakT -= dt; if (breakT <= 0) nextWave(); }
    else if (mode === 'play') {
      spawnT -= dt; if (toSpawn > 0 && spawnT <= 0 && F.alive(1).length < Math.min(24, 8 + wave * 2)) { spawnZombie(); spawnT = Math.max(.35, 1.4 - wave * .07); }
      if (toSpawn <= 0 && F.alive(1).length === 0) { mode = 'break'; breakT = 9; points += 100 * wave; F.hud(2, points); F.flash('WAVE CLEARED +' + 100 * wave, 1200); F.status(`Wave ${wave} cleared. Next wave in 9 s — spend points at the glowing wall buys.`); F.addAmmo(.35); F.hudAmmo(); }
    }
    const s = nearStation(); if (s) { const owned = F.slots.some(g => g.def.id === s.id); F.prompt(`E — ${owned ? 'Refill ' : 'Buy '}${s.def.name} (${owned ? Math.ceil(s.cost / 3) : s.cost})`); } else F.prompt('');
    stations.forEach(st => { st.g.rotation.y += dt * .8; });
  };
  // flashlight
  const spot = new THREE_.SpotLight(0xfff1d0, 1.6, 34, .55, .5, 1); spot.position.set(0, 0, 0); spot.target.position.set(0, 0, -1); F.camera.add(spot); F.camera.add(spot.target);
  F.onStart(start); F.hud(4, F.bestScore()); F.hud(1, 0); F.hud(2, 0); F.hud(3, 0); F.P.x = F.center(MW >> 1); F.P.z = F.center(MH >> 1);
})();
