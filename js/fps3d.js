/* First-person shooter engine for the 3D shooters: grid maps with real 3D bullet rays, team bots with flow-field
   pathfinding, weapons/recoil/reload, pointer-lock + touch controls, scope, damage indicators.
   Games call FPS(opts) and then drive spawning / rules through F.onKill, F.onTick, F.onPlayerDeath. */
window.FPS = function (o) {
  const S = Stage3D(Object.assign({fov: 72, fog: [18, 60], exposure: 1.1, env: false}, o.stage || {}));
  if (!S) return null;
  const {scene, camera, el, wrap} = S, F = S;
  const CELL = o.cell || 3, WH = o.wallH || 4, CH = 1.2, map = o.map, MH = map.length, MW = map[0].length, TAU = Math.PI * 2;
  const th = Object.assign({wall: '#8d939e', crate: '#b9824a', floor: '#4c5058', line: '#2a2d33', sun: 0xfff2d8, amb: 0x8a93b8}, o.theme || {});
  const rnd = (a, b) => a + Math.random() * (b - a), clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  F.map = map; F.CELL = CELL; F.active = false; F.enemies = []; F.pickups = [];
  camera.rotation.order = 'YXZ'; scene.add(camera);

  // ---------- world ----------
  const solidH = (cx, cz) => cx < 0 || cz < 0 || cx >= MW || cz >= MH ? WH : map[cz][cx] === '#' ? WH : map[cz][cx] === 'C' ? CH : 0;
  const open = (cx, cz) => solidH(cx, cz) === 0;
  const cellOf = v => Math.floor(v / CELL), center = c => (c + .5) * CELL;
  F.open = open; F.cellOf = cellOf; F.center = center;
  function tex(draw, size, repeat) {
    const c = document.createElement('canvas'); c.width = c.height = size; draw(c.getContext('2d'), size);
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; t.encoding = THREE.sRGBEncoding; if (repeat) t.repeat.set(repeat[0], repeat[1]); return t;
  }
  const panel = (base, line) => (x, s) => {
    x.fillStyle = base; x.fillRect(0, 0, s, s);
    for (let i = 0; i < 900; i++) { x.fillStyle = `rgba(0,0,0,${Math.random() * .08})`; x.fillRect(Math.random() * s, Math.random() * s, 2, 2); x.fillStyle = `rgba(255,255,255,${Math.random() * .05})`; x.fillRect(Math.random() * s, Math.random() * s, 2, 2); }
    x.strokeStyle = line; x.lineWidth = 4; x.strokeRect(2, 2, s - 4, s - 4); x.beginPath(); x.moveTo(0, s / 2); x.lineTo(s, s / 2); x.stroke();
  };
  const walls = [], crates = [];
  for (let z = 0; z < MH; z++) for (let x = 0; x < MW; x++) { if (map[z][x] === '#') walls.push([x, z]); else if (map[z][x] === 'C') crates.push([x, z]); }
  const mkInst = (geo, mat, list, y) => { const m = new THREE.InstancedMesh(geo, mat, Math.max(1, list.length)), d = new THREE.Matrix4(); list.forEach(([x, z], i) => { d.setPosition(center(x), y, center(z)); m.setMatrixAt(i, d); }); m.count = list.length; m.frustumCulled = false; scene.add(m); return m; };
  const wallMat = new THREE.MeshStandardMaterial({map: tex(panel(th.wall, th.line), 128), roughness: .9, metalness: 0});
  wallMat.map.repeat.set(1, WH / CELL);
  mkInst(new THREE.BoxGeometry(CELL, WH, CELL), wallMat, walls, WH / 2);
  mkInst(new THREE.BoxGeometry(CELL * .84, CH, CELL * .84), new THREE.MeshStandardMaterial({map: tex(panel(th.crate, '#5a3a1c'), 128), roughness: .8}), crates, CH / 2);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(MW * CELL, MH * CELL).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({map: tex(panel(th.floor, '#00000033'), 128, [MW / 1.5, MH / 1.5]), roughness: .95}));
  floor.position.set(MW * CELL / 2, 0, MH * CELL / 2); scene.add(floor);
  if (o.roof) { const r = new THREE.Mesh(new THREE.PlaneGeometry(MW * CELL, MH * CELL).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({color: 0x20222a})); r.position.set(MW * CELL / 2, WH, MH * CELL / 2); scene.add(r); }
  scene.add(new THREE.HemisphereLight(th.amb, 0x30323a, .85));
  const sun = new THREE.DirectionalLight(th.sun, .9); sun.position.set(MW * CELL * .3, 40, MH * CELL * .2); scene.add(sun);
  const flashL = new THREE.PointLight(0xffc477, 0, 14); camera.add(flashL); flashL.position.set(0, 0, -1);

  // ---------- rays ----------
  function rayWall(ox, oy, oz, dx, dy, dz, maxT) {
    let best = maxT; if (dy < 0) best = Math.min(best, -oy / dy);
    if (Math.hypot(dx, dz) < 1e-6) return best;
    let cx = cellOf(ox), cz = cellOf(oz); const sx = dx > 0 ? 1 : -1, sz = dz > 0 ? 1 : -1;
    const tdx = dx === 0 ? 1e9 : CELL / Math.abs(dx), tdz = dz === 0 ? 1e9 : CELL / Math.abs(dz);
    let tmx = dx === 0 ? 1e9 : ((sx > 0 ? (cx + 1) * CELL : cx * CELL) - ox) / dx, tmz = dz === 0 ? 1e9 : ((sz > 0 ? (cz + 1) * CELL : cz * CELL) - oz) / dz;
    for (let i = 0; i < 400; i++) {
      let t; if (tmx < tmz) { t = tmx; tmx += tdx; cx += sx; } else { t = tmz; tmz += tdz; cz += sz; }
      if (t >= best) return best;
      const h = solidH(cx, cz); if (h && oy + dy * t < h) return t;
    }
    return best;
  }
  F.rayWall = rayWall;
  const eyeOf = e => e.isPlayer ? F.P.eye : 1.45 * e.sc;
  const los = (a, b) => { const ax = a.x, az = a.z, ay = eyeOf(a), dx = b.x - ax, dz = b.z - az, dy = eyeOf(b) - ay, d = Math.hypot(dx, dz, dy) || 1; return rayWall(ax, ay, az, dx / d, dy / d, dz / d, d) >= d - .05; };
  F.los = los;
  function rayEnt(e, ox, oy, oz, dx, dy, dz, pad) {
    const R = (.34 * e.sc) + pad, ex = ox - e.x, ez = oz - e.z, a = dx * dx + dz * dz; let best = null;
    if (a > 1e-9) {
      const b = 2 * (ex * dx + ez * dz), c = ex * ex + ez * ez - R * R, disc = b * b - 4 * a * c;
      if (disc >= 0) { const t = (-b - Math.sqrt(disc)) / (2 * a), y = oy + dy * t; if (t > 0 && y >= 0 && y <= 1.42 * e.sc) best = {t, head: false}; }
    }
    const hr = .26 * e.sc + pad, hx = e.x - ox, hy = 1.62 * e.sc - oy, hz = e.z - oz, tca = hx * dx + hy * dy + hz * dz;
    if (tca > 0) { const d2 = hx * hx + hy * hy + hz * hz - tca * tca; if (d2 <= hr * hr) { const t = tca - Math.sqrt(hr * hr - d2); if (t > 0 && (!best || t < best.t)) best = {t, head: true}; } }
    return best;
  }
  const blockedAt = (x, z, r) => {
    for (let cz = cellOf(z - r); cz <= cellOf(z + r); cz++) for (let cx = cellOf(x - r); cx <= cellOf(x + r); cx++) {
      if (open(cx, cz)) continue; const qx = clamp(x, cx * CELL, (cx + 1) * CELL), qz = clamp(z, cz * CELL, (cz + 1) * CELL); if ((x - qx) ** 2 + (z - qz) ** 2 < r * r) return true;
    } return false;
  };
  const slide = (o2, dx, dz, r) => { if (!blockedAt(o2.x + dx, o2.z, r)) o2.x += dx; if (!blockedAt(o2.x, o2.z + dz, r)) o2.z += dz; };
  F.slide = slide;

  // flow field toward the player so bots can path around walls
  let flow = new Uint16Array(MW * MH), flowAt = -1, flowT = 0;
  function buildFlow(tx, tz) {
    flow.fill(65535); const q = [tz * MW + tx]; flow[q[0]] = 0;
    for (let i = 0; i < q.length; i++) { const c = q[i], cx = c % MW, cz = (c / MW) | 0; [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([dx, dz]) => { const nx = cx + dx, nz = cz + dz; if (open(nx, nz) && flow[nz * MW + nx] === 65535) { flow[nz * MW + nx] = flow[c] + 1; q.push(nz * MW + nx); } }); }
  }
  function flowDir(e) {
    const cx = cellOf(e.x), cz = cellOf(e.z); let best = flow[cz * MW + cx] === undefined ? 65535 : flow[cz * MW + cx], bx = 0, bz = 0;
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
      if (!dx && !dz) continue; const nx = cx + dx, nz = cz + dz; if (!open(nx, nz) || (dx && dz && (!open(cx + dx, cz) || !open(cx, cz + dz)))) continue;
      const v = flow[nz * MW + nx] + (dx && dz ? .4 : 0); if (v < best) { best = v; bx = dx; bz = dz; }
    }
    if (!bx && !bz) return null; const tx = center(cx + bx) - e.x, tz = center(cz + bz) - e.z, l = Math.hypot(tx, tz) || 1; return [tx / l, tz / l];
  }
  F.randomCell = (fromX, fromZ, minD, maxD) => {
    for (let i = 0; i < 300; i++) { const cx = (Math.random() * MW) | 0, cz = (Math.random() * MH) | 0; if (!open(cx, cz)) continue; const x = center(cx), z = center(cz), d = Math.hypot(x - fromX, z - fromZ); if (d >= (minD || 0) && d <= (maxD || 1e9)) return [x, z]; }
    return [center(1), center(1)];
  };

  // ---------- player ----------
  const P = F.P = {vx: 0, vz: 0, x: center(1), z: center(1), yaw: 0, pitch: 0, hp: 100, max: 100, eye: o.eye || 1.6, speed: o.speed || 5.2, r: .36, alive: true, isPlayer: true, team: 0, sc: 1, bob: 0, lastHit: -9, kick: 0, fixed: !!o.fixed};
  let T = 0; const keys = {}, joy = {x: 0, y: 0}; let mouseDown = false, locked = false, drag = false, coarse = matchMedia('(pointer:coarse)').matches;

  // ---------- weapons ----------
  F.guns = o.weapons; F.slots = []; F.cur = 0; let fireCd = 0, reloadT = 0, lastShot = 0, bolt = 0;
  const gunOf = () => F.slots[F.cur];
  const vm = new THREE.Group(); camera.add(vm);
  const bx = (w, h, d, c, x, y, z, e) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshStandardMaterial({color: c, roughness: .4, metalness: .6, emissive: e || 0})); m.position.set(x, y, z); return m; };
  const shapes = {
    pistol: () => [bx(.07, .1, .3, 0x2b2d33, 0, 0, 0), bx(.06, .14, .08, 0x1c1d22, 0, -.1, .08)],
    smg: () => [bx(.08, .12, .45, 0x2b2d33, 0, 0, 0), bx(.06, .2, .08, 0x1c1d22, 0, -.14, .06), bx(.05, .05, .2, 0x15161a, 0, .02, -.3)],
    rifle: () => [bx(.08, .12, .7, 0x30333b, 0, 0, 0), bx(.06, .22, .09, 0x1c1d22, 0, -.15, .1), bx(.05, .05, .35, 0x15161a, 0, .02, -.5), bx(.08, .09, .22, 0x44474f, 0, .02, .4)],
    shotgun: () => [bx(.09, .12, .7, 0x4b3a2a, 0, 0, .05), bx(.06, .06, .55, 0x15161a, 0, .06, -.4), bx(.06, .06, .5, 0x15161a, 0, -.03, -.35)],
    sniper: () => [bx(.08, .12, .85, 0x2f3a2f, 0, 0, 0), bx(.05, .05, .6, 0x15161a, 0, .02, -.7), bx(.06, .07, .22, 0x15161a, 0, .12, -.05), bx(.07, .1, .25, 0x3b4a3b, 0, 0, .55)]
  };
  const flash = new THREE.Sprite(new THREE.SpriteMaterial({color: 0xffd27a, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false})); flash.scale.set(.5, .5, 1); flash.visible = false; vm.add(flash);
  let flashT = 0;
  function showGun() {
    while (vm.children.length > 1) vm.remove(vm.children[vm.children.length - 1]);
    const g = gunOf(); if (!g) return; (shapes[g.def.shape] || shapes.rifle)().forEach(m => vm.add(m)); const L = g.def.shape === 'pistol' ? .22 : g.def.shape === 'sniper' ? .6 : .5; flash.position.set(0, .02, -L - .2);
    vm.scale.setScalar(.8); S.polish(); hudAmmo();
  }
  F.give = (id, full) => {
    const def = o.weapons.find(w => w.id === id), have = F.slots.findIndex(s => s.def.id === id);
    if (have >= 0) { const s = F.slots[have]; s.mag = def.mag; s.res = def.reserve; return have; }
    F.slots.push({def, mag: def.mag, res: def.reserve}); if (full !== false) { F.cur = F.slots.length - 1; reloadT = 0; showGun(); } return F.slots.length - 1;
  };
  F.switchTo = i => { if (i < 0 || i >= F.slots.length || i === F.cur) return; F.cur = i; reloadT = 0; setScope(false); showGun(); S.beep(300, .05, 'square', .02); };
  F.addAmmo = f => F.slots.forEach(s => { s.res = Math.min(s.def.reserve * 2, s.res + Math.ceil(s.def.reserve * f)); });
  function reload() { const g = gunOf(); if (!g || reloadT > 0 || g.mag >= g.def.mag || g.res <= 0) return; reloadT = g.def.reload; S.beep(220, .08, 'square', .03); }
  function setScope(on) {
    const g = gunOf(); on = !!(on && g && g.def.zoom); if (on === F.scoped) return; F.scoped = on; camera.fov = on ? (o.stage && o.stage.fov || 72) / g.def.zoom : (o.stage && o.stage.fov || 72); camera.updateProjectionMatrix(); vm.visible = !on; scopeEl.style.display = on ? 'block' : 'none'; crossEl.style.display = on ? 'none' : 'block';
  }
  F.setScope = setScope;

  // ---------- visual effects ----------
  const tracers = [], tmpV = new THREE.Vector3(), bv = new THREE.Vector3();
  function tracer(x0, y0, z0, x1, y1, z1, col) {
    let t = tracers.find(q => q.life <= 0);
    if (!t) { const g = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]), m = new THREE.LineBasicMaterial({color: col, transparent: true}); const l = new THREE.Line(g, m); l.frustumCulled = false; scene.add(l); t = {l, g, m, life: 0}; tracers.push(t); }
    t.g.attributes.position.setXYZ(0, x0, y0, z0); t.g.attributes.position.setXYZ(1, x1, y1, z1); t.g.attributes.position.needsUpdate = true; t.m.color.set(col); t.life = .08; t.l.visible = true;
  }
  const ensureMat = (() => { const cache = {}; return (c, rough) => cache[c + rough] || (cache[c + rough] = new THREE.MeshStandardMaterial({color: c, roughness: rough == null ? .7 : rough})); })();

  // ---------- bots ----------
  function makeBody(def) {
    const g = new THREE.Group(), sc = def.scale || 1, m = ensureMat(def.color, .6), sk = ensureMat(def.skin || 0xe2b48a, .8), dk = ensureMat(def.pants || 0x2a2d35, .8);
    const legs = [-1, 1].map(s => { const l = new THREE.Mesh(new THREE.BoxGeometry(.2, .72, .22), dk); l.geometry.translate(0, -.36, 0); l.position.set(s * .13, .72, 0); g.add(l); return l; });
    const torso = new THREE.Mesh(new THREE.BoxGeometry(.52, .66, .3), m); torso.position.y = 1.05; g.add(torso);
    const head = new THREE.Mesh(new THREE.SphereGeometry(.2, 12, 10), sk); head.position.y = 1.55; g.add(head);
    if (def.helmet !== false && !def.zombie) { const h = new THREE.Mesh(new THREE.SphereGeometry(.22, 12, 8, 0, TAU, 0, Math.PI / 2), ensureMat(def.helmet || 0x3a3f4a, .5)); h.position.y = 1.56; g.add(h); }
    const arms = [-1, 1].map(s => { const a = new THREE.Mesh(new THREE.BoxGeometry(.16, .6, .18), def.zombie ? sk : m); a.geometry.translate(0, -.3, 0); a.position.set(s * .36, 1.35, 0); if (def.zombie) a.rotation.x = -1.35; g.add(a); return a; });
    if (!def.zombie) { const gun = new THREE.Mesh(new THREE.BoxGeometry(.07, .09, .62), ensureMat(0x15161a, .4)); gun.position.set(.22, 1.12, .4); g.add(gun); }
    g.scale.setScalar(sc); g.userData = {legs, arms, head}; return g;
  }
  const hpBar = (() => { const geo = new THREE.PlaneGeometry(.8, .08), bgm = new THREE.MeshBasicMaterial({color: 0x000000, transparent: true, opacity: .6, depthTest: false}); return () => { const g = new THREE.Group(), bg = new THREE.Mesh(geo, bgm), fg = new THREE.Mesh(new THREE.PlaneGeometry(.8, .08).translate(.4, 0, 0), new THREE.MeshBasicMaterial({color: 0xef4444, depthTest: false})); fg.position.set(-.4, 0, .001); g.add(bg, fg); g.renderOrder = 20; bg.renderOrder = 20; fg.renderOrder = 21; g.userData.fg = fg; return g; }; })();
  F.spawn = (def, team, x, z) => {
    const e = {def, team, x, z, yaw: rnd(0, TAU), hp: def.hp, max: def.hp, sc: def.scale || 1, vx: 0, vz: 0, alive: true, cd: rnd(.3, 1.1), phase: rnd(0, 6), tgt: null, tgtT: 0, atk: 0, strafe: Math.random() < .5 ? 1 : -1, strafeT: rnd(1, 3), hitT: 0, dieT: 0, mesh: makeBody(def), r: .34 * (def.scale || 1), name: def.name};
    e.mesh.position.set(x, 0, z); scene.add(e.mesh);
    if (def.bar) { e.bar = hpBar(); e.bar.position.y = 2.1 * e.sc; e.mesh.add(e.bar); }
    F.enemies.push(e); S.polish(); return e;
  };
  F.clearEnemies = () => { F.enemies.forEach(e => scene.remove(e.mesh)); F.enemies.length = 0; };
  F.alive = team => F.enemies.filter(e => e.alive && (team == null || e.team === team));
  function killEnt(e, byPlayer, head, killer) {
    F.enemies.forEach(o2 => { if (o2.team === e.team) o2.alert = true; }); e.alive = false; e.dieT = 0; e.mesh.userData.fall = Math.random() < .5 ? 1 : -1; S.burst(bv.set(e.x, 1.1 * e.sc, e.z), e.def.zombie ? 0x4ade80 : 0xff4d4d, 18, 3);
    if (F.onKill) F.onKill(e, byPlayer, head, killer);
  }
  function damage(e, dmg, byPlayer, head, killer) {
    if (!e.alive) return; e.hp -= dmg; e.hitT = .15; e.alert = true;
    if (e.hp <= 0) killEnt(e, byPlayer, head, killer);
  }
  F.damage = damage;
  function hurtPlayer(dmg, fx, fz, killer) {
    if (!P.alive || (F.godT || 0) > 0) return; P.hp -= dmg; P.lastHit = T; vigEl.style.opacity = Math.min(1, .35 + dmg / 40); S.shake(Math.min(.5, dmg / 40));
    const a = Math.atan2(fx - P.x, fz - P.z); dirEl.style.opacity = 1; dirEl.style.transform = `rotate(${(((-(a - (P.yaw + Math.PI)) * 180 / Math.PI) % 360) + 360) % 360}deg)`; dirT = .9; S.beep(130, .08, 'sawtooth', .05);
    if (P.hp <= 0) { P.hp = 0; P.alive = false; if (F.onPlayerDeath) F.onPlayerDeath(killer); }
    hudHp();
  }
  F.hurtPlayer = hurtPlayer;

  function botShoot(e, tg) {
    const ex = e.x, ez = e.z, ey = 1.3 * e.sc, d = Math.hypot(tg.x - ex, tg.z - ez), pHit = clamp((e.def.acc || .5) - d * .012, .08, .95) * (tg.isPlayer ? 1 : .9);
    const spread = (1 - pHit) * 1.4, tx = tg.x + rnd(-spread, spread), tz = tg.z + rnd(-spread, spread), ty = (tg.isPlayer ? 1.3 : 1.2 * tg.sc) + rnd(-.3, .3);
    tracer(ex + Math.sin(e.yaw) * .6, ey, ez + Math.cos(e.yaw) * .6, tx, ty, tz, tg.isPlayer ? 0xffb06a : 0x8ac0ff);
    S.beep(110 + Math.random() * 30, .07, 'square', Math.min(.05, .12 / (1 + d / 6))); e.muzzle = .07;
    if (Math.random() < pHit) { if (tg.isPlayer) hurtPlayer(e.def.dmg, ex, ez, e); else damage(tg, e.def.dmg * (tg.def.armor ? .6 : 1), false, false, e); }
  }
  function updateBot(e, dt) {
    const def = e.def; e.phase += dt * (def.speed || 3) * 2.2; e.hitT = Math.max(0, e.hitT - dt); e.muzzle = Math.max(0, (e.muzzle || 0) - dt); e.cd -= dt; e.tgtT -= dt; e.strafeT -= dt; if (e.strafeT <= 0) { e.strafe *= -1; e.strafeT = rnd(1, 2.5); }
    let ready = P.alive && !F.frozen; let dxp = P.x - e.x, dzp = P.z - e.z, dp = Math.hypot(dxp, dzp);
    if (e.tgtT <= 0) { // pick nearest hostile we can see (zombies only chase)
      e.tgtT = .25 + Math.random() * .15; e.tgt = null; let bd = e.alert ? (def.alertSight || 90) : (def.sight || 40);
      if (!def.melee) F.enemies.forEach(o2 => { if (o2.alive && o2.team !== e.team) { const dd = Math.hypot(o2.x - e.x, o2.z - e.z); if (dd < bd && los(e, o2)) { bd = dd; e.tgt = o2; } } });
      if (ready && P.team !== e.team && dp < bd && (def.melee ? true : los(e, P))) { e.tgt = P; bd = dp; }
      if (!e.tgt && e.alert && !def.melee) e.tgt = null;
    }
    const tg = e.tgt && (e.tgt.isPlayer ? ready : e.tgt.alive) ? e.tgt : null; let mx = 0, mz = 0, want = 0;
    if (tg) {
      const dx = tg.x - e.x, dz = tg.z - e.z, d = Math.hypot(dx, dz) || 1, vis = def.melee ? true : los(e, tg);
      e.yaw = Math.atan2(dx, dz);
      if (def.melee) {
        if (d > 1.15 * e.sc + .3) { const f = pathClear(e, tg) ? [dx / d, dz / d] : flowDir(e); if (f) { mx = f[0]; mz = f[1]; want = 1; } }
        else if (e.cd <= 0) { e.cd = def.rate; e.atk = .25; if (tg.isPlayer) hurtPlayer(def.dmg, e.x, e.z, e); else damage(tg, def.dmg, false, false, e); S.beep(90, .1, 'sawtooth', .04); }
      } else if (vis && d < (def.range || 28)) {
        if (d > (def.hold || 12) + 3) { mx = dx / d; mz = dz / d; want = .6; } else if (d < 5) { mx = -dx / d; mz = -dz / d; want = .6; }
        else { mx = -dz / d * e.strafe; mz = dx / d * e.strafe; want = .55; }
        if (e.cd <= 0) { e.cd = def.rate * rnd(.8, 1.4); botShoot(e, tg); }
      } else { const f = pathClear(e, tg) ? [dx / d, dz / d] : flowDir(e); if (f) { mx = f[0]; mz = f[1]; want = 1; } }
    } else if (def.patrol) {
      if (!e.wp || Math.hypot(e.wp[0] - e.x, e.wp[1] - e.z) < 1.5 || (e.wpT -= dt) < 0) { for (let k = 0; k < 8; k++) { e.wp = def.pickWp ? def.pickWp(e) : F.randomCell(e.x, e.z, 8, 30); if (pathClear(e, {x: e.wp[0], z: e.wp[1]})) break; } e.wpT = 10; }
      const dx = e.wp[0] - e.x, dz = e.wp[1] - e.z, d = Math.hypot(dx, dz) || 1; mx = dx / d; mz = dz / d; want = .45; e.yaw = Math.atan2(mx, mz);
    } else if (ready && (def.melee || def.hunt !== false) && P.team !== e.team) { const f = flowDir(e); if (f) { mx = f[0]; mz = f[1]; want = def.melee ? 1 : .7; e.yaw = Math.atan2(mx, mz); } }
    else if (e.team === 0 && ready && dp > 9) { const f = flowDir(e); if (f) { mx = f[0]; mz = f[1]; want = .8; e.yaw = Math.atan2(mx, mz); } }
    e.atk = Math.max(0, e.atk - dt); const sp = (def.speed || 3) * want, k = Math.min(1, dt * 8); e.vx += (mx * sp - e.vx) * k; e.vz += (mz * sp - e.vz) * k;
    slide(e, e.vx * dt, e.vz * dt, e.r);
    F.enemies.forEach(o2 => { if (o2 !== e && o2.alive) { const dx = e.x - o2.x, dz = e.z - o2.z, d = Math.hypot(dx, dz), m = e.r + o2.r; if (d < m && d > 1e-4) slide(e, dx / d * (m - d) * .5, dz / d * (m - d) * .5, e.r); } });
    if (P.alive && Math.hypot(P.x - e.x, P.z - e.z) < e.r + P.r) slide(e, (e.x - P.x) * .1, (e.z - P.z) * .1, e.r);
  }
  const pathClear = (e, tg) => { const dx = tg.x - e.x, dz = tg.z - e.z, d = Math.hypot(dx, dz) || 1; return rayWall(e.x, .5, e.z, dx / d, 0, dz / d, d) >= d - .1; };

  // ---------- pickups ----------
  F.dropPickup = (kind, x, z) => {
    const col = kind === 'hp' ? 0x34d399 : 0xfbbf24, m = new THREE.Mesh(new THREE.BoxGeometry(.4, .4, .4), new THREE.MeshStandardMaterial({color: col, emissive: col, emissiveIntensity: .5}));
    m.position.set(x, .6, z); scene.add(m); F.pickups.push({kind, x, z, mesh: m, life: 25}); S.polish();
  };

  // ---------- DOM HUD ----------
  const mk = (css, html) => { const d = document.createElement('div'); d.style.cssText = css; if (html) d.innerHTML = html; wrap.appendChild(d); return d; };
  const crossEl = mk('position:absolute;left:50%;top:50%;width:0;height:0;pointer-events:none', '<i style="position:absolute;left:-1px;top:-14px;width:2px;height:9px;background:#fff;box-shadow:0 0 3px #000"></i><i style="position:absolute;left:-1px;top:5px;width:2px;height:9px;background:#fff;box-shadow:0 0 3px #000"></i><i style="position:absolute;left:-14px;top:-1px;width:9px;height:2px;background:#fff;box-shadow:0 0 3px #000"></i><i style="position:absolute;left:5px;top:-1px;width:9px;height:2px;background:#fff;box-shadow:0 0 3px #000"></i>');
  const hitEl = mk('position:absolute;left:50%;top:50%;width:26px;height:26px;margin:-13px 0 0 -13px;pointer-events:none;opacity:0;transition:opacity .15s;color:#fff;font:800 26px/26px sans-serif;text-align:center;text-shadow:0 0 4px #000', '✕');
  const vigEl = mk('position:absolute;inset:0;pointer-events:none;opacity:0;transition:opacity .4s;box-shadow:inset 0 0 90px 28px rgba(220,20,20,.75)');
  const dirEl = mk('position:absolute;left:50%;top:50%;width:0;height:0;pointer-events:none;opacity:0;transition:opacity .3s', '<i style="position:absolute;left:-18px;top:-96px;width:36px;height:12px;background:linear-gradient(rgba(255,60,60,.0),rgba(255,60,60,.9));clip-path:polygon(0 100%,50% 0,100% 100%)"></i>');
  const scopeEl = mk('position:absolute;inset:0;display:none;pointer-events:none;background:radial-gradient(circle at 50% 50%,transparent 0 31%,#000 32%)', '<i style="position:absolute;left:0;right:0;top:50%;height:1px;background:rgba(0,0,0,.8)"></i><i style="position:absolute;top:0;bottom:0;left:50%;width:1px;background:rgba(0,0,0,.8)"></i>');
  const hudBox = mk('position:absolute;left:10px;bottom:10px;pointer-events:none;font:700 13px "Space Grotesk",sans-serif;color:#fff;text-shadow:0 1px 4px #000;min-width:150px', '<div id="fpsHpT" style="margin-bottom:3px">HP 100</div><div style="height:9px;border-radius:5px;background:rgba(0,0,0,.55);border:1px solid rgba(255,255,255,.3);overflow:hidden;margin-bottom:6px"><div id="fpsHp" style="height:100%;width:100%;background:linear-gradient(90deg,#ef4444,#22c55e)"></div></div><div id="fpsGun" style="font-size:12px;opacity:.85"></div><div id="fpsAmmo" style="font-size:24px;letter-spacing:.04em"></div>');
  const feed = mk('position:absolute;right:10px;top:10px;pointer-events:none;font:700 12px "Space Grotesk",sans-serif;color:#fff;text-shadow:0 1px 4px #000;text-align:right;line-height:1.5');
  const prompt = mk('position:absolute;left:50%;bottom:78px;transform:translateX(-50%);pointer-events:none;font:700 14px "Space Grotesk",sans-serif;color:#fde68a;text-shadow:0 1px 4px #000;display:none;background:rgba(0,0,0,.45);padding:4px 10px;border-radius:8px');
  const q = id => hudBox.querySelector('#' + id);
  function hudHp() { q('fpsHp').style.width = Math.max(0, P.hp / P.max * 100) + '%'; q('fpsHpT').textContent = 'HP ' + Math.ceil(Math.max(0, P.hp)); }
  function hudAmmo() { const g = gunOf(); q('fpsGun').textContent = g ? g.def.name + (reloadT > 0 ? ' — reloading…' : '') : ''; q('fpsAmmo').textContent = g ? g.mag + ' / ' + g.res : ''; }
  F.hudHp = hudHp; F.hudAmmo = hudAmmo; F.prompt = t => { prompt.style.display = t ? 'block' : 'none'; if (t) prompt.textContent = t; };
  F.feed = (t, col) => { const d = document.createElement('div'); d.textContent = t; d.style.color = col || '#fff'; feed.appendChild(d); setTimeout(() => d.remove(), 4000); while (feed.children.length > 5) feed.firstChild.remove(); };
  let dirT = 0, hitT = 0;
  // mobile controls
  const touchUI = mk('position:absolute;inset:0;pointer-events:none;display:none');
  const stick = Object.assign(document.createElement('div'), {}); stick.style.cssText = 'position:absolute;left:18px;bottom:70px;width:104px;height:104px;border-radius:50%;border:2px solid rgba(255,255,255,.35);background:rgba(255,255,255,.08);pointer-events:auto;touch-action:none';
  const knob = document.createElement('div'); knob.style.cssText = 'position:absolute;left:32px;top:32px;width:40px;height:40px;border-radius:50%;background:rgba(255,255,255,.5)'; stick.appendChild(knob);
  const btn = (t, css, fn, up) => { const b = document.createElement('div'); b.textContent = t; b.style.cssText = 'position:absolute;pointer-events:auto;touch-action:none;border-radius:50%;background:rgba(0,0,0,.45);border:2px solid rgba(255,255,255,.5);color:#fff;font:800 13px "Space Grotesk",sans-serif;display:grid;place-items:center;user-select:none;' + css; b.addEventListener('pointerdown', e => { e.stopPropagation(); e.preventDefault(); fn(); }); if (up) { b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up); } touchUI.appendChild(b); return b; };
  touchUI.appendChild(stick); let stickId = null;
  stick.addEventListener('pointerdown', e => { stickId = e.pointerId; stick.setPointerCapture(e.pointerId); e.stopPropagation(); mvStick(e); });
  const mvStick = e => { const r = stick.getBoundingClientRect(), x = (e.clientX - r.left - 52) / 40, y = (e.clientY - r.top - 52) / 40, l = Math.hypot(x, y) || 1, k = Math.min(1, l); joy.x = x / l * k; joy.y = y / l * k; knob.style.transform = `translate(${joy.x * 30}px,${joy.y * 30}px)`; };
  stick.addEventListener('pointermove', e => { if (e.pointerId === stickId) mvStick(e); });
  const endStick = e => { if (e.pointerId === stickId) { stickId = null; joy.x = joy.y = 0; knob.style.transform = ''; } };
  stick.addEventListener('pointerup', endStick); stick.addEventListener('pointercancel', endStick);
  btn('FIRE', 'right:16px;bottom:78px;width:78px;height:78px;font-size:15px;background:rgba(220,38,38,.55)', () => { mouseDown = true; }, () => { mouseDown = false; });
  btn('R', 'right:104px;bottom:70px;width:44px;height:44px', reload);
  btn('SWAP', 'right:104px;bottom:122px;width:44px;height:44px;font-size:11px', () => F.switchTo((F.cur + 1) % F.slots.length));
  btn('USE', 'right:20px;bottom:166px;width:44px;height:44px;font-size:11px', () => { if (F.onInteract) F.onInteract(); });
  const scopeBtn = btn('SCOPE', 'right:76px;bottom:170px;width:48px;height:48px;font-size:10px;display:none', () => setScope(!F.scoped));
  const showTouch = () => { coarse = true; touchUI.style.display = 'block'; };
  if (coarse) showTouch(); el.addEventListener('pointerdown', e => { if (e.pointerType === 'touch') showTouch(); }, {capture: true});

  // ---------- input ----------
  const sens = () => .0022 * (F.scoped ? .35 : 1);
  document.addEventListener('pointerlockchange', () => { locked = document.pointerLockElement === el; if (F.active) S.status(locked ? 'Esc releases the mouse.' : 'Click the view to capture the mouse.'); });
  document.addEventListener('pointerlockerror', () => { drag = true; });
  el.addEventListener('mousedown', e => {
    if (!F.active || coarse) return;
    if (!locked && !drag && el.requestPointerLock) { el.requestPointerLock(); return; }
    if (e.button === 2) setScope(!F.scoped); else mouseDown = true;
  });
  window.addEventListener('mouseup', e => { if (e.button === 0) mouseDown = false; });
  el.addEventListener('contextmenu', e => e.preventDefault());
  document.addEventListener('mousemove', e => { if (!F.active || F.paused) return; if (locked || (drag && e.buttons & 1)) { P.yaw -= e.movementX * sens(); P.pitch = clamp(P.pitch - e.movementY * sens(), -1.45, 1.45); } });
  el.addEventListener('wheel', e => { if (F.active && F.slots.length > 1) { e.preventDefault(); F.switchTo((F.cur + (e.deltaY > 0 ? 1 : F.slots.length - 1)) % F.slots.length); } }, {passive: false});
  const looks = {};
  el.addEventListener('pointerdown', e => { if (e.pointerType === 'touch' && !e.target.closest('div[style*="pointer-events:auto"]')) looks[e.pointerId] = {x: e.clientX, y: e.clientY}; });
  window.addEventListener('pointermove', e => { const l = looks[e.pointerId]; if (!l || !F.active) return; P.yaw -= (e.clientX - l.x) * .006 * (F.scoped ? .4 : 1); P.pitch = clamp(P.pitch - (e.clientY - l.y) * .006 * (F.scoped ? .4 : 1), -1.45, 1.45); l.x = e.clientX; l.y = e.clientY; });
  const endLook = e => { delete looks[e.pointerId]; }; window.addEventListener('pointerup', endLook); window.addEventListener('pointercancel', endLook);
  document.addEventListener('keydown', e => {
    if (!F.active) return; const k = e.key.length > 1 ? e.key : e.key.toLowerCase(); keys[k] = true;
    if (['w', 'a', 's', 'd', ' ', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(k)) e.preventDefault();
    if (k === 'r') reload(); else if (k === 'e') { if (F.onInteract) F.onInteract(); } else if (k === 'q') F.switchTo((F.cur + 1) % F.slots.length);
    else if (k >= '1' && k <= '9') F.switchTo(+k - 1); else if (k === ' ' && drag) mouseDown = true; else if (k === 'x') setScope(!F.scoped);
  });
  document.addEventListener('keyup', e => { const k = e.key.length > 1 ? e.key : e.key.toLowerCase(); keys[k] = false; if (k === ' ') mouseDown = false; });

  // ---------- shooting ----------
  function fire() {
    const g = gunOf(); if (!g || fireCd > 0 || reloadT > 0 || bolt > 0) return;
    if (g.mag <= 0) { reload(); if (g.mag <= 0) { fireCd = .25; S.beep(80, .05, 'square', .03); } return; }
    const d = g.def; g.mag--; fireCd = d.rate; lastShot = T; flashT = .05; flash.visible = true; flash.material.rotation = Math.random() * 6; flashL.intensity = 2; vm.position.z += .06 + (d.recoil || .5) * .05; P.kick += (d.recoil || .5) * .012;
    S.noise && S.noise(.09, d.shape === 'sniper' ? .35 : .16, 500); S.beep(d.shape === 'sniper' ? 70 : 120, .12, 'square', .06);
    const spread = (d.spread || .01) * (F.scoped ? .15 : 1) * (1 + Math.hypot(P.vx || 0, P.vz || 0) * .05);
    camera.getWorldDirection(tmpV); const bdx = tmpV.x, bdy = tmpV.y, bdz = tmpV.z, ox = P.x, oy = P.eye, oz = P.z;
    const up = new THREE.Vector3(0, 1, 0), rt = new THREE.Vector3().crossVectors(tmpV, up).normalize(), u2 = new THREE.Vector3().crossVectors(rt, tmpV).normalize();
    let anyHit = false, anyKill = false;
    for (let p = 0; p < (d.pellets || 1); p++) {
      const sx = rnd(-spread, spread), sy = rnd(-spread, spread); const dx = bdx + rt.x * sx + u2.x * sy, dy = bdy + rt.y * sx + u2.y * sy, dz = bdz + rt.z * sx + u2.z * sy, l = Math.hypot(dx, dy, dz), ux = dx / l, uy = dy / l, uz = dz / l;
      let tw = rayWall(ox, oy, oz, ux, uy, uz, d.range || 120), hitE = null, ht = tw, head = false;
      F.enemies.forEach(e => { if (!e.alive || e.team === P.team) return; const h = rayEnt(e, ox, oy, oz, ux, uy, uz, coarse ? .08 : 0); if (h && h.t < ht) { ht = h.t; hitE = e; head = h.head; } });
      const ex = ox + ux * ht, ey = oy + uy * ht, ez = oz + uz * ht; const mx = ox + bdx * .6 + rt.x * .2, my = oy + bdy * .6 - .15, mz = oz + bdz * .6 + rt.z * .2;
      tracer(mx, my, mz, ex, ey, ez, 0xfff0b0);
      if (hitE) { const dmg = d.dmg * (head ? (d.headMul || 2.5) : 1) * (1 - Math.min(.5, ht / (d.range || 120) * (d.falloff || .3))); damage(hitE, dmg, true, head); anyHit = true; if (!hitE.alive) anyKill = true; S.burst(bv.set(ex, ey, ez), 0xcc2222, 6, 2.5); }
      else if (ht < (d.range || 120)) S.burst(bv.set(ex, ey, ez), 0xcfcfcf, 4, 2.2);
    }
    if (anyHit) { hitEl.style.opacity = 1; hitEl.style.color = anyKill ? '#ff4d4d' : '#fff'; hitT = .18; S.beep(anyKill ? 880 : 1200, .04, 'triangle', .04); }
    if (d.bolt) bolt = d.bolt; if (g.mag <= 0 && g.res > 0 && !d.bolt) reload(); hudAmmo();
    if (d.shape === 'sniper' && F.scoped && d.unscopeOnShot) setScope(false);
  }
  F.fire = fire;

  // ---------- reset / loop ----------
  F.reset = (spawnX, spawnZ, yaw) => {
    F.clearEnemies(); F.pickups.forEach(p => scene.remove(p.mesh)); F.pickups.length = 0; F.slots.length = 0; F.cur = 0; reloadT = 0; fireCd = 0; bolt = 0; setScope(false);
    Object.assign(P, {hp: P.max, alive: true, x: spawnX, z: spawnZ, yaw: yaw || 0, pitch: 0, vx: 0, vz: 0, kick: 0}); F.godT = 0; hudHp(); vigEl.style.opacity = 0; hitEl.style.opacity = 0; feed.innerHTML = ''; flowAt = -1; showGun();
  };
  F.respawnPlayer = (x, z, protect) => { Object.assign(P, {hp: P.max, alive: true, x, z, vx: 0, vz: 0}); F.godT = protect || 2; hudHp(); vigEl.style.opacity = 0; F.slots.forEach(s => { s.mag = s.def.mag; }); hudAmmo(); };
  F.cursorLock = () => { if (!coarse && el.requestPointerLock && !locked) el.requestPointerLock(); };
  F.releaseLock = () => { if (document.pointerLockElement) document.exitPointerLock(); };
  scopeBtn.style.display = 'none'; F.showScopeBtn = on => { scopeBtn.style.display = on ? 'grid' : 'none'; };

  S.polish();
  S.loop(dt => {
    T += dt; F.t = T;
    if (F.active && !F.paused) {
      F.godT = Math.max(0, (F.godT || 0) - dt); fireCd = Math.max(0, fireCd - dt); bolt = Math.max(0, bolt - dt);
      const g = gunOf();
      if (reloadT > 0) { reloadT -= dt; if (reloadT <= 0 && g) { const n = Math.min(g.def.mag - g.mag, g.res); g.mag += n; g.res -= n; hudAmmo(); } }
      // movement
      if (P.alive) {
        const f = (keys.w || keys.ArrowUp ? 1 : 0) - (keys.s || keys.ArrowDown ? 1 : 0) - joy.y, st = (keys.d || keys.ArrowRight ? 1 : 0) - (keys.a || keys.ArrowLeft ? 1 : 0) + joy.x;
        const sprint = keys.shift ? 1.5 : 1, mag = Math.hypot(f, st), k = mag > 1 ? 1 / mag : 1, sp = P.speed * sprint * (F.scoped ? .4 : 1) * (reloadT > 0 ? .85 : 1);
        const wx = -Math.sin(P.yaw), wz = -Math.cos(P.yaw), rx = Math.cos(P.yaw), rz = -Math.sin(P.yaw), vx = (wx * f + rx * st) * k * sp, vz = (wz * f + rz * st) * k * sp;
        P.vx = vx; P.vz = vz; if (!P.fixed) { slide(P, vx * dt, vz * dt, P.r); P.bob += mag * dt * 9 * sprint; }
        if (T - P.lastHit > (o.regenDelay || 6) && P.hp < P.max) { P.hp = Math.min(P.max, P.hp + (o.regen || 6) * dt); hudHp(); }
        if (mouseDown && g) { if (g.def.auto) fire(); else if (!F._held) fire(); } F._held = mouseDown;
        // flow field refresh
        flowT -= dt; const pc = cellOf(P.x) + cellOf(P.z) * MW; if (pc !== flowAt || flowT <= 0) { if (open(cellOf(P.x), cellOf(P.z))) { buildFlow(cellOf(P.x), cellOf(P.z)); flowAt = pc; } flowT = .6; }
      }
      F.enemies.forEach(e => { if (e.alive) updateBot(e, dt); });
      // pickups
      for (let i = F.pickups.length - 1; i >= 0; i--) { const p = F.pickups[i]; p.life -= dt; p.mesh.rotation.y += dt * 2; p.mesh.position.y = .6 + Math.sin(T * 3 + i) * .08; if (P.alive && Math.hypot(P.x - p.x, P.z - p.z) < 1.3) { if (p.kind === 'hp') { P.hp = Math.min(P.max, P.hp + 40); hudHp(); } else { F.addAmmo(.5); hudAmmo(); } S.beep(700, .1, 'triangle', .05); scene.remove(p.mesh); F.pickups.splice(i, 1); } else if (p.life <= 0) { scene.remove(p.mesh); F.pickups.splice(i, 1); } }
      if (F.onTick) F.onTick(dt);
    } else if (!F.active) { P.yaw += dt * .15; }
    // viewmodel + camera
    flashT -= dt; if (flashT <= 0) { flash.visible = false; flashL.intensity = 0; }
    vm.position.x += (.17 - vm.position.x) * Math.min(1, dt * 12); vm.position.y += ((-.19 + Math.sin(P.bob) * .006) - vm.position.y) * Math.min(1, dt * 12); vm.position.z += (-.4 - vm.position.z) * Math.min(1, dt * 14);
    P.kick *= Math.pow(.0005, dt); const bob = F.active && !P.fixed ? Math.abs(Math.sin(P.bob)) * .04 : 0, dead = !P.alive ? Math.min(1, (T - P.lastHit) * 2) : 0;
    camera.position.set(P.x, P.eye - bob - dead * 1.1, P.z); camera.rotation.set(P.pitch + P.kick + (P.swY || 0) - dead * .6, P.yaw + (P.swX || 0), dead * .6);
    // enemies visuals
    F.enemies.forEach(e => {
      const m = e.mesh, u = m.userData; m.position.set(e.x, 0, e.z); m.rotation.y = e.yaw;
      if (e.alive) { const sw = Math.sin(e.phase) * Math.min(1, Math.hypot(e.vx, e.vz) * .4); u.legs[0].rotation.x = sw * .8; u.legs[1].rotation.x = -sw * .8; if (!e.def.zombie) { u.arms[0].rotation.x = -sw * .3; u.arms[1].rotation.x = -1.3; } else { u.arms[0].rotation.x = -1.35 + e.atk * 3; u.arms[1].rotation.x = -1.35 + e.atk * 3; } m.position.y = e.hitT > 0 ? .02 : 0; if (e.bar) { e.bar.quaternion.copy(camera.quaternion); e.bar.userData.fg.scale.x = Math.max(.001, e.hp / e.max); } }
      else { e.dieT += dt; const a = Math.min(1, e.dieT * 3.5); m.rotation.z = (u.fall || 1) * a * 1.5; m.position.y = -a * .1; if (e.bar) e.bar.visible = false; }
    });
    for (let i = F.enemies.length - 1; i >= 0; i--) { const e = F.enemies[i]; if (!e.alive && e.dieT > 4) { scene.remove(e.mesh); F.enemies.splice(i, 1); } }
    tracers.forEach(t => { if (t.life > 0) { t.life -= dt; t.m.opacity = Math.max(0, t.life / .08); if (t.life <= 0) t.l.visible = false; } });
    hitT -= dt; if (hitT <= 0) hitEl.style.opacity = 0; dirT -= dt; if (dirT <= 0) dirEl.style.opacity = 0; if (P.alive) vigEl.style.opacity = Math.max(0, +vigEl.style.opacity - dt * .8);
    crossEl.style.transform = `scale(${1 + Math.min(1.2, (Math.hypot(P.vx || 0, P.vz || 0) * .08) + Math.max(0, .5 - (T - lastShot)) * .5)})`;
  });
  return F;
};

/* Procedural symmetric arena: border walls, mirrored wall blocks and crates, guaranteed connected. */
window.FPS.arena = function (w, h, opts) {
  let best = null, bestN = -1;
  for (let t = 0; t < 30; t++) { const m = FPS.arena1(w, h, opts), n = m.join('').split('.').length - 1; if (n > bestN) { best = m; bestN = n; } if (n >= .55 * (w - 2) * (h - 2)) break; }
  return best;
};
window.FPS.arena1 = function (w, h, opts) {
  opts = opts || {}; const g = Array.from({length: h}, (_, z) => Array.from({length: w}, (_, x) => (x === 0 || z === 0 || x === w - 1 || z === h - 1) ? '#' : '.'));
  const put = (x, z, c) => { [[x, z], [w - 1 - x, z], [x, h - 1 - z], [w - 1 - x, h - 1 - z]].forEach(([a, b]) => { if (a > 0 && b > 0 && a < w - 1 && b < h - 1) g[b][a] = c; }); };
  const rnd = n => Math.floor(Math.random() * n), nB = opts.blocks || 9, nC = opts.crates || 14;
  for (let i = 0; i < nB; i++) { const bw = 1 + rnd(3), bh = 1 + rnd(3), x = 2 + rnd(Math.floor(w / 2) - 3), z = 2 + rnd(Math.floor(h / 2) - 3); for (let a = 0; a < bw; a++) for (let b = 0; b < bh; b++) put(x + a, z + b, '#'); }
  for (let i = 0; i < nC; i++) { const x = 2 + rnd(Math.floor(w / 2) - 2), z = 2 + rnd(Math.floor(h / 2) - 2); if (g[z][x] === '.') put(x, z, 'C'); }
  const cx = Math.floor(w / 2), cz = Math.floor(h / 2); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) g[cz + b][cx + a] = '.';
  // keep only the region connected to the centre
  const seen = new Set([cz * w + cx]), q = [[cx, cz]]; for (let i = 0; i < q.length; i++) { const [x, z] = q[i]; [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([dx, dz]) => { const nx = x + dx, nz = z + dz; if (g[nz] && g[nz][nx] === '.' && !seen.has(nz * w + nx)) { seen.add(nz * w + nx); q.push([nx, nz]); } }); }
  for (let z = 0; z < h; z++) for (let x = 0; x < w; x++) if (g[z][x] === '.' && !seen.has(z * w + x)) g[z][x] = '#';
  return g.map(r => r.join(''));
};
