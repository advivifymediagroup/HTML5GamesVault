(() => {
  const S = Stage3D({key: 'highwayracer', bg: 0x2a1740, sky: ['#1b1040', '#7a2f6b', '#ff9a5a'], fog: [70, 210], bestHud: 4, fov: 68, exposure: 1.0});
  if (!S) return;
  const {scene, camera} = S, W = 4, LW = 3, HALF = W * LW / 2;
  const pad = TouchPad(S.wrap, {buttons: [{id: 'r', label: '▶', right: 14, bottom: 14, size: 66}, {id: 'l', label: '◀', right: 92, bottom: 14, size: 66}, {id: 'n', label: 'NITRO', right: 14, bottom: 92, size: 66}]});
  const GC = {}, MC = {};
  const geo = (w, h, d) => GC[[w, h, d]] || (GC[[w, h, d]] = new THREE.BoxGeometry(w, h, d));
  const mat = (c, em) => MC[c + '|' + em] || (MC[c + '|' + em] = new THREE.MeshStandardMaterial({color: c, roughness: .45, metalness: .35, emissive: em || 0, emissiveIntensity: em ? 1.2 : 0}));
  const box = (w, h, d, c, x, y, z, em) => { const m = new THREE.Mesh(geo(w, h, d), mat(c, em)); m.position.set(x || 0, y || 0, z || 0); return m; };
  scene.add(new THREE.HemisphereLight(0xffc9a0, 0x2a1740, .9)); const sun = new THREE.DirectionalLight(0xffb27a, 1.1); sun.position.set(-20, 18, -30); scene.add(sun);

  // road
  const cv = document.createElement('canvas'); cv.width = 256; cv.height = 256; const g = cv.getContext('2d');
  g.fillStyle = '#2a2c36'; g.fillRect(0, 0, 256, 256); for (let i = 0; i < 700; i++) { g.fillStyle = `rgba(255,255,255,${Math.random() * .05})`; g.fillRect(Math.random() * 256, Math.random() * 256, 2, 2); }
  g.fillStyle = '#f4f4f4'; g.fillRect(6, 0, 6, 256); g.fillRect(244, 0, 6, 256); g.fillStyle = '#ffd23d'; for (let i = 1; i < W; i++) g.fillRect(i * 64 - 2, 30, 4, 90);
  const tex = new THREE.CanvasTexture(cv); tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(1, 22); tex.encoding = THREE.sRGBEncoding; tex.anisotropy = 8;
  const road = new THREE.Mesh(new THREE.PlaneGeometry(W * LW + .4, 440), new THREE.MeshStandardMaterial({map: tex, roughness: .8})); road.rotation.x = -Math.PI / 2; road.position.set(0, 0, -200); scene.add(road);
  const gr = new THREE.Mesh(new THREE.PlaneGeometry(400, 440), new THREE.MeshLambertMaterial({color: 0x2c1f45})); gr.rotation.x = -Math.PI / 2; gr.position.set(0, -.05, -200); scene.add(gr);
  // roadside scenery (recycled)
  const side = [], SPACING = 22;
  function mkSide(i, sgn) {
    const o = new THREE.Group(), k = Math.random();
    if (k < .5) { o.add(box(.25, 7, .25, 0x555a6e, 0, 3.5, 0), box(2.4, .2, .2, 0x555a6e, -sgn * 1.1, 6.9, 0), box(.7, .25, .4, 0xfff1b0, -sgn * 2.2, 6.8, 0, 0xffd27a)); }
    else { const h = 6 + Math.random() * 26, w = 5 + Math.random() * 5; o.add(box(w, h, w, 0x2b2f4a, 0, h / 2, 0)); for (let y = 2; y < h - 1; y += 2.4) for (let x = -w / 2 + 1; x < w / 2 - .5; x += 1.6) if (Math.random() < .6) o.add(box(.7, .9, .05, 0xffe08a, x, y, w / 2 + .03, 0xffc860)); }
    o.position.set(sgn * (HALF + (k < .5 ? 3 : 9 + Math.random() * 6)), 0, -i * SPACING); scene.add(o); side.push(o);
  }
  for (let i = 0; i < 20; i++) { mkSide(i, 1); mkSide(i, -1); }
  // stars/sun
  const sunDisc = new THREE.Mesh(new THREE.CircleGeometry(32, 40), new THREE.MeshBasicMaterial({color: 0xffd08a, fog: false})); sunDisc.position.set(0, 26, -330); scene.add(sunDisc);

  // cars
  const COL = [0x3b82f6, 0x22c55e, 0xfacc15, 0xf97316, 0xe5e7eb, 0xa855f7, 0x14b8a6, 0xec4899];
  function carModel(col, big, player) {
    const c = new THREE.Group(), L = big ? 6.4 : 4.3;
    if (big) { c.add(box(2.2, 2.6, L, 0xcfd3dc, 0, 1.7, 0), box(2.2, 1.3, 1.6, col, 0, 1.0, -L / 2 + .8)); c.add(box(2.1, .5, 1.5, 0x15151c, 0, .35, -L / 2 + .8)); }
    else { c.add(box(1.9, .75, L, col, 0, .62, 0), box(1.6, .62, L * .5, col, 0, 1.25, .25), box(1.45, .4, L * .45, 0x0b1220, 0, 1.28, .25)); }
    c.add(box(.35, .35, .5, 0x111111, -.95, .3, L * .3), box(.35, .35, .5, 0x111111, .95, .3, L * .3), box(.35, .35, .5, 0x111111, -.95, .3, -L * .3), box(.35, .35, .5, 0x111111, .95, .3, -L * .3));
    c.add(box(.5, .22, .06, 0xff2020, -.6, .72, L / 2 + .02, 0xff1010), box(.5, .22, .06, 0xff2020, .6, .72, L / 2 + .02, 0xff1010));
    if (player) { c.add(box(1.9, .08, .3, 0x111, 0, 1.55, L / 2 - .3), box(.1, .4, .1, 0x111, -.7, 1.4, L / 2 - .3), box(.1, .4, .1, 0x111, .7, 1.4, L / 2 - .3)); }
    return {m: c, L};
  }
  const me = carModel(0xe11d48, false, true); me.m.position.set(0, 0, 0); scene.add(me.m);
  const nitroFx = new THREE.PointLight(0x66ccff, 0, 12); nitroFx.position.set(0, .8, 3); me.m.add(nitroFx);
  const flame = box(.5, .4, 1.6, 0x66ccff, 0, .7, 3.5, 0x2288ff); flame.visible = false; me.m.add(flame);

  let traf = [], mode = 'idle', T = 0, v = 0, px = 0, pvx = 0, dist = 0, bonus = 0, nitro = 1, combo = 0, comboT = 0, spawnZ = -90, laneSp = [], deadT = 0, level = 0;
  const laneX = i => -HALF + LW * (i + .5);
  function spawnBand() {
    const n = 1 + (Math.random() < .35 + level * .08 ? 1 : 0) + (Math.random() < level * .05 ? 1 : 0), lanes = [0, 1, 2, 3].sort(() => Math.random() - .5).slice(0, Math.min(3, n));
    lanes.forEach(l => { const big = Math.random() < .22, cm = carModel(COL[(Math.random() * COL.length) | 0], big); cm.m.position.set(laneX(l), 0, spawnZ); scene.add(cm.m); traf.push({m: cm.m, x: laneX(l), z: spawnZ, vt: laneSp[l], L: cm.L, hw: big ? 1.15 : .98, passed: false}); });
    spawnZ -= Math.max(14, 30 - level * 1.6) + Math.random() * 14;
  }
  function reset() { traf.forEach(t => scene.remove(t.m)); traf = []; v = 34; px = 0; pvx = 0; dist = 0; bonus = 0; nitro = 1; combo = 0; level = 0; laneSp = [22, 27, 31, 36].sort(() => Math.random() - .5); spawnZ = -100; deadT = 0; me.m.position.set(0, 0, 0); me.m.rotation.set(0, 0, 0); me.m.visible = true; for (let i = 0; i < 10; i++) spawnBand(); hud(); }
  const score = () => Math.floor(dist / 10 + bonus);
  function hud() { S.hud(1, score()); S.hud(2, Math.round(v * 3.6)); S.hud(3, Math.round(nitro * 100) + '%'); }
  function start() { reset(); mode = 'play'; S.status('Steer with ←/→ or A/D (or the on-screen arrows). Hold Space/Shift for nitro. Near misses build a combo!'); }

  S.loop(dt => {
    T += dt; const ax = pad.axis().x + (pad.down.r ? 1 : 0) - (pad.down.l ? 1 : 0), boost = (pad.key(' ') || pad.key('Shift') || pad.down.n) && nitro > .02 && mode === 'play';
    if (mode === 'play') {
      level = dist / 900; const target = 34 + Math.min(34, dist / 60) + (boost ? 26 : 0); v += (target - v) * Math.min(1, dt * (boost ? 3 : .8));
      nitro = boost ? Math.max(0, nitro - dt * .35) : Math.min(1, nitro + dt * .06);
      pvx += (ax * 12 - pvx) * Math.min(1, dt * 9); px = Math.max(-HALF + 1.2, Math.min(HALF - 1.2, px + pvx * dt)); dist += v * dt; comboT -= dt; if (comboT <= 0) combo = 0;
      me.m.position.x = px; me.m.rotation.y = -pvx * .03; me.m.rotation.z = -pvx * .012;
      traf.forEach(t => {
        t.z += (v - t.vt) * dt; t.m.position.z = t.z;
        const dx = Math.abs(t.x - px), dz = Math.abs(t.z), rz = t.L / 2 + 2.15, rx = t.hw + .95;
        if (dx < rx - .12 && dz < rz - .15) crash(t);
        else if (!t.passed && t.z > 1.8 && dx < rx + 1.1) { t.passed = true; combo++; comboT = 2.2; const b = 5 * combo; bonus += b; S.flash(`NEAR MISS +${b}${combo > 1 ? ' ×' + combo : ''}`, 700); S.beep(900 + combo * 60, .08, 'triangle', .04); }
        else if (!t.passed && t.z > 2) t.passed = true;
      });
      for (let i = traf.length - 1; i >= 0; i--) if (traf[i].z > 18) { scene.remove(traf[i].m); traf.splice(i, 1); }
      while (spawnZ > -260 + 0) { spawnBand(); } spawnZ += v * dt; // spawn line moves with the world
      hud();
    } else if (mode === 'dead') {
      deadT += dt; me.m.rotation.y += dt * 9; me.m.position.y = Math.max(0, .6 - deadT * .3) + Math.sin(deadT * 14) * .1; v *= Math.pow(.05, dt); traf.forEach(t => { t.z += (v - t.vt) * dt; t.m.position.z = t.z; });
      if (deadT > .9) { mode = 'over'; const sc = score(), isNew = S.best(sc); S.show('Crashed!', `You drove ${Math.floor(dist)} m and scored ${sc}${isNew ? ' — new best!' : '.'}`, 'Race again'); }
    } else if (mode === 'idle') { v = 30; dist += v * dt; traf.forEach(t => { t.z += (v - t.vt) * dt; t.m.position.z = t.z; if (t.z > 18) { t.z = -250; t.m.position.z = t.z; } }); }
    tex.offset.y += v * dt / 20; side.forEach(o => { o.position.z += v * dt; if (o.position.z > 30) o.position.z -= 20 * SPACING; });
    flame.visible = boost; nitroFx.intensity = boost ? 2.5 : 0; if (boost) flame.scale.z = .8 + Math.random() * .6;
    const sp = (v - 30) / 40; camera.fov = 68 + sp * 14 + (boost ? 8 : 0); camera.updateProjectionMatrix();
    camera.position.set(px * .55, 3.6 - sp * .3, 8.6); camera.lookAt(px * .35, 1.1, -12);
    pad.endFrame();
  });
  function crash(t) { if (mode !== 'play') return; mode = 'dead'; deadT = 0; S.shake(.9); S.beep(90, .5, 'sawtooth', .09); S.burst({x: px, y: 1, z: 0}, 0xffa040, 40, 9); S.burst({x: px, y: 1, z: 0}, 0xffffff, 20, 6); }
  S.hud(1, 0); S.hud(2, 0); S.hud(3, '100%'); S.hud(4, S.bestScore()); reset(); mode = 'idle';
  S.onStart(start);
})();
