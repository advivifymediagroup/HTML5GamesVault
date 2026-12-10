(() => {
  const S = Stage3D({key: 'hoproad', bg: 0x9bd8ff, sky: ['#6cc0ff', '#b9e4ff', '#e6f6ff'], fog: [24, 52], bestHud: 3, fov: 46, exposure: 1.05});
  if (!S) return;
  const {scene, camera} = S, pad = TouchPad(S.wrap, {});
  const GC = {}, MC = {};
  const geo = (w, h, d) => GC[[w, h, d]] || (GC[[w, h, d]] = new THREE.BoxGeometry(w, h, d));
  const mat = c => MC[c] || (MC[c] = new THREE.MeshLambertMaterial({color: c}));
  const box = (w, h, d, c, x, y, z, cast) => { const m = new THREE.Mesh(geo(w, h, d), mat(c)); m.position.set(x || 0, y || 0, z || 0); m.castShadow = cast !== false; m.receiveShadow = true; return m; };
  scene.add(new THREE.HemisphereLight(0xdff1ff, 0x6c9a4a, .5));
  const sun = new THREE.DirectionalLight(0xffffff, .7); sun.position.set(5, 11, 6); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, {left: -13, right: 13, top: 13, bottom: -13, near: 1, far: 40}); sun.shadow.bias = -.0006; scene.add(sun, sun.target);

  // ---- player (voxel chicken) ----
  const P = new THREE.Group(), body = new THREE.Group(); P.add(body);
  body.add(box(.62, .55, .72, 0xffffff, 0, .32, 0), box(.36, .36, .4, 0xffffff, 0, .78, -.2), box(.1, .14, .3, 0xff3b30, 0, 1.03, -.2), box(.2, .1, .22, 0xffa51f, 0, .74, -.46), box(.06, .06, .06, 0x111111, .13, .85, -.4, false), box(.06, .06, .06, 0x111111, -.13, .85, -.4, false), box(.1, .3, .5, 0xe8e8e8, .34, .36, .05), box(.1, .3, .5, 0xe8e8e8, -.34, .36, .05));
  scene.add(P);
  const pl = {x: 0, r: 0, y: 0, hop: -1, fx: 0, fr: 0, tx: 0, tr: 0, ride: null, dead: '', buf: null}, HOP = .13;
  let rows = {}, maxR = 0, coins = 0, mode = 'idle', T = 0, idleT = 0, deadT = 0, camX = 0, camZ = 0, lastType = '', run = 0, warned = false;

  // ---- lane generation ----
  const CAR = [0xef4444, 0x3b82f6, 0xfacc15, 0x22c55e, 0xf97316, 0xa855f7, 0xec4899];
  function tree(x, z, big) { const t = new THREE.Group(); t.add(box(.3, .6, .3, 0x7c4a21, 0, .3, 0), box(.95, .8, .95, 0x2fa84a, 0, 1.0, 0), box(.6, .55, .6, 0x3fc25c, 0, 1.55, 0)); t.position.set(x, 0, z); if (big) t.scale.setScalar(1.15); return t; }
  function makeRow(r) {
    let type = 'grass';
    if (r >= 4) { const k = Math.random(); type = k < .3 ? 'grass' : k < .68 ? 'road' : 'river'; if (type === lastType && run >= 3) type = type === 'grass' ? 'road' : 'grass'; }
    run = type === lastType ? run + 1 : 1; lastType = type;
    const g = new THREE.Group(); g.position.z = -r; scene.add(g);
    const row = {r, type, g, cars: [], logs: [], trees: {}, coins: []};
    if (type === 'grass') {
      g.add(box(34, .5, 1, r % 2 ? 0x86e05a : 0x78d44c, 0, -.25, 0, false));
      for (let x = -8; x <= 8; x++) if (r > 1 && Math.random() < .2 && Math.abs(x) + r > 3 && !(r < 4 && Math.abs(x) < 2)) { row.trees[x] = 1; g.add(tree(x, 0)); }
      for (let x = 9; x <= 14; x++) { if (Math.random() < .75) { g.add(tree(x, 0, true)); g.add(tree(-x, 0, true)); } }
      if (r > 0 && Math.random() < .3) { let x; do { x = ((Math.random() * 15) | 0) - 7; } while (row.trees[x]); addCoin(row, x); }
    } else if (type === 'road') {
      g.add(box(34, .5, 1, 0x3a3d4a, 0, -.25, 0, false)); for (let x = -15; x < 16; x += 3) g.add(box(1.2, .02, .08, 0xe5e7eb, x, .01, 0, false));
      const dir = Math.random() < .5 ? 1 : -1, v = (1.6 + Math.random() * 3.2 + Math.min(2, r * .02)) * dir, truck = Math.random() < .3, len = truck ? 2.5 : 1.4, gap = 4.2 + Math.random() * 5;
      for (let x = -14 + Math.random() * 3; x < 14; x += len + gap) {
        const c = new THREE.Group(), col = CAR[(Math.random() * CAR.length) | 0];
        if (truck) c.add(box(2.5, .8, .8, 0xe5e7eb, 0, .55, 0), box(.7, .65, .8, col, dir * 1.0, .5, 0), box(.5, .3, .6, 0x7dd3fc, dir * 1.1, .85, 0, false));
        else c.add(box(1.4, .5, .8, col, 0, .42, 0), box(.75, .42, .7, col, 0, .84, 0), box(.5, .26, .72, 0x9ad4f5, 0, .86, 0, false));
        c.add(box(.28, .28, .85, 0x15151c, -.45 * (len / 1.4), .15, 0, false), box(.28, .28, .85, 0x15151c, .45 * (len / 1.4), .15, 0, false)); c.position.set(x, 0, 0); g.add(c); row.cars.push({m: c, x, v, half: len / 2 + .05});
      }
      if (Math.random() < .25) addCoin(row, ((Math.random() * 13) | 0) - 6);
    } else {
      const w = box(34, .3, 1, 0x2a8de0, 0, -.28, 0, false); w.material = new THREE.MeshLambertMaterial({color: 0x2a8de0, transparent: true, opacity: .92}); g.add(w);
      const dir = Math.random() < .5 ? 1 : -1, v = (1.1 + Math.random() * 1.6) * dir;
      for (let x = -15 + Math.random() * 2; x < 15; x += 0) { const len = 2 + ((Math.random() * 3) | 0), lg = box(len, .32, .78, 0x9a5b2b, 0, -.04, 0); lg.add(box(len + .02, .06, .8, 0xb97a3e, 0, .17, 0, false)); lg.position.x = x + len / 2; g.add(lg); row.logs.push({m: lg, x: x + len / 2, v, half: len / 2}); x += len + 1.2 + Math.random() * 2.2; }
    }
    rows[r] = row; return row;
  }
  function addCoin(row, x) { const c = new THREE.Mesh(new THREE.CylinderGeometry(.22, .22, .08, 14), new THREE.MeshLambertMaterial({color: 0xfacc15, emissive: 0x7a5a00})); c.rotation.x = Math.PI / 2; c.position.set(x, .6, 0); row.g.add(c); row.coins.push({m: c, x, got: false}); }
  function ensure() { for (let r = Math.max(-5, maxR - 10); r <= maxR + 22; r++) if (!rows[r]) makeRow(r); for (const k in rows) if (+k < maxR - 12) { scene.remove(rows[k].g); delete rows[k]; } }
  function reset() { for (const k in rows) scene.remove(rows[k].g); rows = {}; lastType = ''; run = 0; maxR = 0; coins = 0; idleT = 0; warned = false; deadT = 0; Object.assign(pl, {x: 0, r: 0, y: 0, hop: -1, ride: null, dead: '', buf: null}); P.position.set(0, 0, 0); body.scale.set(1, 1, 1); body.rotation.set(0, 0, 0); body.position.y = 0; P.rotation.y = 0; camX = 0; camZ = 0; ensure(); S.hud(1, 0); S.hud(2, 0); }
  function start() { reset(); mode = 'play'; S.status('Swipe or use arrow keys / WASD to hop. Tap to hop forward. Cross roads, ride the logs, avoid the eagle!'); }

  // ---- movement ----
  const hopTo = (dx, dr) => {
    if (mode !== 'play' || pl.dead) return; if (pl.hop >= 0) { pl.buf = [dx, dr]; return; }
    const tr = pl.r + dr; if (tr < Math.max(0, maxR - 3) || !rows[tr]) return; const tg = rows[tr].type === 'grass' || (dx && rows[pl.r].type === 'grass');
    let tx = pl.x + dx; if (tg) tx = Math.round(pl.x) + dx; if (Math.abs(tx) > 8.2) return;
    if (rows[tr].type === 'grass' && rows[tr].trees[Math.round(tx)]) { S.beep(150, .06, 'square', .03); return; }
    Object.assign(pl, {hop: 0, fx: pl.x, fr: pl.r, tx, tr, ride: null}); P.rotation.y = dx ? (dx > 0 ? -Math.PI / 2 : Math.PI / 2) : (dr > 0 ? 0 : Math.PI); S.beep(dr > 0 ? 520 : 400, .05, 'square', .03);
  };
  function die(why) {
    if (pl.dead || mode !== 'play') return; pl.dead = why; mode = 'dead'; deadT = 0; S.shake(.5);
    if (why === 'car') { S.beep(110, .3, 'sawtooth', .08); body.scale.y = .12; body.scale.x = 1.5; S.burst({x: pl.x, y: .5, z: -pl.r}, 0xffffff, 24, 5); }
    else if (why === 'water') { S.beep(200, .3, 'sine', .06); S.burst({x: pl.x, y: .2, z: -pl.r}, 0x9bd8ff, 30, 4); }
    else S.beep(700, .4, 'sawtooth', .06);
  }
  function addCoins() { const row = rows[pl.r]; if (!row) return; row.coins.forEach(c => { if (!c.got && Math.abs(c.x - pl.x) < .6) { c.got = true; c.m.visible = false; coins++; S.hud(2, coins); S.beep(900 + coins * 20, .08, 'triangle', .04); } }); }
  function land() {
    pl.r = pl.tr; pl.x = pl.tx; pl.hop = -1; pl.y = 0; if (pl.r > maxR) { maxR = pl.r; idleT = 0; warned = false; S.hud(1, maxR); ensure(); }
    const row = rows[pl.r]; if (row.type === 'river') { const lg = row.logs.find(l => Math.abs(l.x - pl.x) < l.half + .1); if (lg) pl.ride = lg; else { die('water'); return; } } addCoins();
    if (pl.buf) { const b = pl.buf; pl.buf = null; hopTo(b[0], b[1]); }
  }

  // ---- input ----
  let sx = 0, sy = 0, sd = false;
  S.el.addEventListener('pointerdown', e => { sd = true; sx = e.clientX; sy = e.clientY; });
  window.addEventListener('pointerup', e => { if (!sd) return; sd = false; if (e.target !== S.renderer.domElement) return; const dx = e.clientX - sx, dy = e.clientY - sy; if (Math.hypot(dx, dy) < 22) hopTo(0, 1); else if (Math.abs(dx) > Math.abs(dy)) hopTo(dx > 0 ? 1 : -1, 0); else hopTo(0, dy < 0 ? 1 : -1); });

  S.loop(dt => {
    T += dt;
    if (mode === 'play') {
      if (pad.keyHit('ArrowUp') || pad.keyHit('w') || pad.keyHit(' ')) hopTo(0, 1); else if (pad.keyHit('ArrowDown') || pad.keyHit('s')) hopTo(0, -1); else if (pad.keyHit('ArrowLeft') || pad.keyHit('a')) hopTo(-1, 0); else if (pad.keyHit('ArrowRight') || pad.keyHit('d')) hopTo(1, 0);
      idleT += dt; if (idleT > 5 && !warned) { warned = true; S.flash('Keep hopping! 🦅', 1200); } if (idleT > 8) die('eagle');
    }
    for (const k in rows) { const row = rows[k]; row.cars.forEach(c => { c.x += c.v * dt; if (c.x > 15) c.x = -15; if (c.x < -15) c.x = 15; c.m.position.x = c.x; }); row.logs.forEach(l => { l.x += l.v * dt; if (l.v > 0 && l.x - l.half > 15) l.x = -15 - l.half; if (l.v < 0 && l.x + l.half < -15) l.x = 15 + l.half; l.m.position.x = l.x; }); row.coins.forEach(c => { c.m.rotation.z = T * 3; }); }
    if (mode === 'play') {
      if (pl.hop >= 0) { pl.hop += dt / HOP; if (pl.hop >= 1) land(); }
      if (pl.hop >= 0) { const t = pl.hop; pl.y = Math.sin(t * Math.PI) * .55; P.position.x = pl.fx + (pl.tx - pl.fx) * t; P.position.z = -(pl.fr + (pl.tr - pl.fr) * t); }
      else { if (pl.ride) { pl.x += pl.ride.v * dt; if (Math.abs(pl.x) > 9.5) die('water'); } P.position.x = pl.x; P.position.z = -pl.r; pl.y = 0; }
      P.position.y = pl.y; const sq = pl.hop >= 0 ? 1 + Math.sin(pl.hop * Math.PI) * .12 : 1 - Math.max(0, Math.sin(T * 6)) * .02; body.scale.set(1 / Math.sqrt(sq), sq, 1 / Math.sqrt(sq));
      const rr = Math.round(-P.position.z), row = rows[rr];
      if (row && row.type === 'road' && pl.y < .5) for (const c of row.cars) if (Math.abs(c.x - P.position.x) < c.half + .28) { die('car'); break; }
      if (pl.hop < 0) addCoins();
    } else if (mode === 'dead') {
      deadT += dt; if (pl.dead === 'eagle') { P.position.y += dt * 12; P.rotation.y += dt * 10; } if (pl.dead === 'water') P.position.y = Math.max(-.6, P.position.y - dt * 2);
      if (deadT > .9) { mode = 'over'; const isNew = S.best(maxR); S.show(pl.dead === 'car' ? 'Splat!' : pl.dead === 'water' ? 'Splash!' : 'Carried off by an eagle!', `You hopped ${maxR} rows and collected ${coins} coins${isNew ? ' — new best!' : '.'}`, 'Hop again'); }
    }
    // camera + sun follow
    const tx = P.position.x * .55, tz = P.position.z; camX += (tx - camX) * Math.min(1, dt * 4); camZ += (tz - camZ) * Math.min(1, dt * 5);
    camera.position.set(camX + 3.6, 8.6, camZ + 6.4); camera.lookAt(camX + .3, 0, camZ - 1.6); sun.position.set(camX + 5, 11, camZ + 6); sun.target.position.set(camX, 0, camZ - 2);
    sun.target.updateMatrixWorld();
    pad.endFrame();
  });
  S.hud(1, 0); S.hud(2, 0); S.hud(3, S.bestScore()); reset();
  S.onStart(start);
})();
