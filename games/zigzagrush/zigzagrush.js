(() => {
  const S = Stage3D({key: 'zigzagrush', bg: 0x1a0f3a, sky: ['#2b1068', '#6d28d9', '#f0abfc'], fog: [26, 70], bestHud: 3, fov: 50, exposure: 1.05});
  if (!S) return;
  const {scene, camera} = S, CELL = 2;
  const pad = TouchPad(S.wrap, {});
  scene.add(new THREE.HemisphereLight(0xe9d5ff, 0x3b0764, .8)); const sun = new THREE.DirectionalLight(0xffffff, 1.0); sun.position.set(-6, 14, 8); scene.add(sun);
  const ball = new THREE.Mesh(new THREE.SphereGeometry(.42, 24, 18), new THREE.MeshStandardMaterial({color: 0xffffff, roughness: .25, metalness: .2, emissive: 0x7c3aed, emissiveIntensity: .45})); scene.add(ball);
  const gemG = new THREE.OctahedronGeometry(.34), gemM = new THREE.MeshStandardMaterial({color: 0x22d3ee, emissive: 0x0891b2, emissiveIntensity: .9, roughness: .2, metalness: .5});
  const tileG = new THREE.BoxGeometry(CELL - .06, .8, CELL - .06), mats = {};
  const tmat = h => mats[h] || (mats[h] = new THREE.MeshStandardMaterial({color: new THREE.Color().setHSL(h / 360, .65, .58), roughness: .5, metalness: .1}));
  let tiles, cells, gx, gz, dirX, segLeft, ci, hue, mode = 'idle', T = 0, dir = 0, bx = 0, bz = 0, speed = 6, vy = 0, falling = false, fallT = 0, score = 0, gems = 0, trail = 0;
  const key = (x, z) => x + ',' + z;
  function addTile() {
    if (segLeft <= 0) { dirX = !dirX; segLeft = 2 + ((Math.random() * 5) | 0) + (ci < 8 ? 2 : 0); }
    if (dirX) gx++; else gz--; segLeft--; ci++;
    hue = (ci * 3) % 360; const m = new THREE.Mesh(tileG, tmat(hue)); const y0 = ci <= 14 ? -.4 : -6; m.position.set(gx * CELL, y0, gz * CELL); m.userData = {i: ci, y: y0, drop: 0}; scene.add(m);
    const t = {x: gx, z: gz, m, gem: null, i: ci}; if (ci > 4 && Math.random() < .28) { const g = new THREE.Mesh(gemG, gemM); g.position.set(gx * CELL, .75, gz * CELL); scene.add(g); t.gem = g; }
    tiles[key(gx, gz)] = t; cells.push(t);
  }
  function reset() {
    if (tiles) Object.values(tiles).forEach(t => { scene.remove(t.m); if (t.gem) scene.remove(t.gem); });
    tiles = {}; cells = []; gx = 0; gz = 0; dirX = true; segLeft = 4; ci = 0; hue = 0; for (let i = 0; i < 3; i++) { gx = i - 1; } gx = -1; gz = 0;
    for (let i = 0; i < 40; i++) addTile();
    bx = 0; bz = 0; dir = 0; speed = 6; vy = 0; falling = false; fallT = 0; score = 0; gems = 0; ball.position.set(0, .42, 0); S.hud(1, 0); S.hud(2, 0);
  }
  function start() { reset(); mode = 'play'; S.status('Tap, click or press Space to switch direction. Stay on the path and collect the gems!'); }
  function turn() { if (mode === 'play' && !falling) { dir ^= 1; S.beep(dir ? 620 : 520, .04, 'square', .03); } }
  S.el.addEventListener('pointerdown', e => { if (e.button === 0 || e.pointerType !== 'mouse') turn(); });
  function die() { if (falling) return; falling = true; vy = 0; S.beep(160, .3, 'sine', .06); }

  S.loop(dt => {
    T += dt; if (pad.keyHit(' ') || pad.keyHit('ArrowLeft') || pad.keyHit('ArrowRight') || pad.keyHit('ArrowUp')) turn();
    if (mode === 'play') {
      if (!falling) {
        speed = Math.min(11, 6 + score * .025); if (dir === 0) bx += speed * dt; else bz -= speed * dt;
        const cx = Math.round(bx / CELL), cz = Math.round(bz / CELL), t = tiles[key(cx, cz)];
        if (!t) die();
        else { if (t.i > score) { score = t.i; S.hud(1, score); while (cells[cells.length - 1].i < score + 36) addTile(); } if (t.gem) { scene.remove(t.gem); t.gem = null; gems++; S.hud(2, gems); S.beep(1000 + gems * 15, .08, 'triangle', .04); S.burst({x: t.x * CELL, y: .8, z: t.z * CELL}, 0x22d3ee, 12, 3); } }
        trail -= dt; if (trail <= 0) { trail = .06; S.burst({x: bx, y: .3, z: bz}, 0xe9d5ff, 3, 1); }
      } else { vy -= 24 * dt; ball.position.y += vy * dt; fallT += dt; bx += (dir ? 0 : speed) * dt * .4; bz -= (dir ? speed : 0) * dt * .4; if (fallT > 1) { mode = 'over'; const isNew = S.best(score); S.show('You fell!', `You covered ${score} tiles and grabbed ${gems} gems${isNew ? ' — new best!' : '.'}`, 'Try again'); } }
    }
    if (!falling) ball.position.set(bx, .42 + (mode === 'play' ? Math.abs(Math.sin(T * 14)) * 0 : 0), bz); else { ball.position.x = bx; ball.position.z = bz; }
    ball.rotation.x -= dt * 6;
    // tiles rise in ahead, sink away behind
    for (const k in tiles) { const t = tiles[k], m = t.m, ahead = t.i - score; if (m.userData.y < -.4) { m.userData.y = Math.min(-.4, m.userData.y + dt * 14 * (ahead < 16 ? 2 : .6)); } if (ahead < -3) { m.userData.drop += dt; m.userData.y -= m.userData.drop * 12 * dt; if (m.userData.y < -30) { scene.remove(m); if (t.gem) scene.remove(t.gem); delete tiles[k]; continue; } } m.position.y = m.userData.y; if (t.gem) { t.gem.rotation.y = T * 3; t.gem.position.y = .75 + Math.sin(T * 3 + t.i) * .1; } }
    camera.position.set(bx - 7.5, 10.5, bz + 8.5); camera.lookAt(bx + 1.5, 0, bz - 2); sun.position.set(bx - 6, 14, bz + 8); sun.target.position.set(bx, 0, bz); sun.target.updateMatrixWorld();
    pad.endFrame();
  });
  S.hud(1, 0); S.hud(2, 0); S.hud(3, S.bestScore()); reset(); S.onStart(start);
})();
