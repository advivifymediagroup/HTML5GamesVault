(() => {
  const K = GameKit({key: 'cookiefactory', bestHud: 4}), root = K.el, SAVE = 'cookiefactory-save-v1';
  const BUILD = [
    {id: 'cursor', name: 'Auto Cursor', icon: '👆', base: 15, cps: .2, desc: 'Clicks the cookie for you'}, {id: 'grandma', name: 'Baking Grandma', icon: '👵', base: 100, cps: 1, desc: 'Bakes with love'},
    {id: 'farm', name: 'Cookie Farm', icon: '🌾', base: 1100, cps: 8, desc: 'Grows cookie plants'}, {id: 'mine', name: 'Choco Mine', icon: '⛏️', base: 12000, cps: 47, desc: 'Digs chocolate chunks'},
    {id: 'factory', name: 'Factory', icon: '🏭', base: 130000, cps: 260, desc: 'Mass production'}, {id: 'bank', name: 'Dough Bank', icon: '🏦', base: 1.4e6, cps: 1400, desc: 'Generates interest in cookies'},
    {id: 'temple', name: 'Cookie Temple', icon: '🛕', base: 2e7, cps: 7800, desc: 'Worshipped by hungry monks'}, {id: 'portal', name: 'Oven Portal', icon: '🌀', base: 3.3e8, cps: 44000, desc: 'Cookies from another dimension'}
  ];
  const UPG = [
    {id: 'c2', name: 'Reinforced Finger', cost: 100, desc: 'Clicking is twice as powerful', show: s => true, fx: s => { s.clickMul *= 2; }}, {id: 'c3', name: 'Carpal Cream', cost: 800, desc: 'Clicking is twice as powerful', show: s => s.up.c2, fx: s => { s.clickMul *= 2; }},
    {id: 'c4', name: 'Golden Spatula', cost: 15000, desc: 'Clicking is 3× as powerful', show: s => s.up.c3, fx: s => { s.clickMul *= 3; }}, {id: 'lucky', name: 'Lucky Charm', cost: 20000, desc: 'Golden cookies appear twice as often', show: s => s.total > 5000, fx: s => { s.gold = 2; }}
  ];
  BUILD.forEach(b => { UPG.push({id: b.id + '10', name: b.name + ' ×2', cost: b.base * 10, desc: `${b.name}s are twice as efficient`, show: s => (s.own[b.id] || 0) >= 10, fx: s => { s.mul[b.id] = (s.mul[b.id] || 1) * 2; }}); UPG.push({id: b.id + '25', name: b.name + ' ×2 (II)', cost: b.base * 100, desc: `${b.name}s are twice as efficient again`, show: s => (s.own[b.id] || 0) >= 25, fx: s => { s.mul[b.id] = (s.mul[b.id] || 1) * 2; }}); });
  let s = {cookies: 0, total: 0, clicks: 0, own: {}, up: {}, clickMul: 1, mul: {}, gold: 1, frenzy: 0, saved: Date.now()}, T = 0, mode = 'idle';

  const fmt = n => { if (n < 1e4) return n < 100 ? n.toFixed(n < 10 ? 1 : 0).replace(/\.0$/, '') : Math.floor(n).toLocaleString(); const U = ['K', 'M', 'B', 'T', 'Qa', 'Qi']; let i = -1; while (n >= 1000 && i < U.length - 1) { n /= 1000; i++; } return n.toFixed(n < 10 ? 2 : n < 100 ? 1 : 0) + U[i]; };
  const cost = b => Math.ceil(b.base * Math.pow(1.15, s.own[b.id] || 0));
  const cps = () => BUILD.reduce((t, b) => t + (s.own[b.id] || 0) * b.cps * (s.mul[b.id] || 1), 0) * (s.frenzy > 0 ? 7 : 1);
  const clickVal = () => s.clickMul * (1 + Math.floor(cps() * .01)) ;

  // ---- UI ----
  const css = document.createElement('style');
  css.textContent = `.cf{display:grid;grid-template-columns:minmax(210px,34%) 1fr;gap:10px;height:100%;padding:10px;color:#fff;font-family:'Space Grotesk',sans-serif;background:radial-gradient(circle at 20% 10%,#5a3a22,#2b1b12 70%);box-sizing:border-box}
  .cf-left{display:flex;flex-direction:column;align-items:center;gap:6px;min-width:0}.cf-cnt{font-size:clamp(20px,4vw,30px);font-weight:800;text-align:center;line-height:1.1}.cf-sub{font-size:12px;opacity:.8}
  .cf-cookie{width:min(70%,190px);aspect-ratio:1;border-radius:50%;border:0;cursor:pointer;margin-top:6px;background:radial-gradient(circle at 35% 30%,#e8b46a,#c98a45 55%,#a0642b);box-shadow:inset -8px -10px 0 rgba(0,0,0,.18),0 10px 24px rgba(0,0,0,.45);position:relative;transition:transform .06s;touch-action:manipulation}
  .cf-cookie:active{transform:scale(.94)}.cf-cookie i{position:absolute;width:11%;height:9%;border-radius:50%;background:#4b2a14;box-shadow:inset -2px -2px 0 rgba(0,0,0,.4)}
  .cf-right{display:flex;flex-direction:column;gap:8px;min-width:0;overflow:auto;padding-right:2px}.cf-sec{font:700 11px 'Space Grotesk';letter-spacing:.12em;text-transform:uppercase;opacity:.7;margin:2px 0}
  .cf-upg{display:flex;gap:6px;flex-wrap:wrap}.cf-u{background:rgba(255,255,255,.1);border:1px solid rgba(255,255,255,.25);border-radius:8px;color:#fff;padding:6px 8px;cursor:pointer;font:600 11px 'Space Grotesk';text-align:left;max-width:170px}.cf-u:disabled{opacity:.4;cursor:default}
  .cf-b{display:grid;grid-template-columns:34px 1fr auto;gap:8px;align-items:center;background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.18);border-radius:10px;padding:6px 8px;color:#fff;cursor:pointer;text-align:left;font-family:inherit}.cf-b:disabled{opacity:.45;cursor:default}.cf-b:not(:disabled):hover{background:rgba(255,255,255,.16)}
  .cf-b .n{font-weight:700;font-size:13px}.cf-b .d{font-size:11px;opacity:.75}.cf-b .c{font-weight:800;font-size:13px;color:#fcd34d}.cf-b .o{font-size:18px;font-weight:800;opacity:.85;text-align:right}
  .cf-float{position:absolute;pointer-events:none;font:800 18px 'Space Grotesk';color:#fde68a;text-shadow:0 2px 4px #000;animation:cfup 1s forwards}@keyframes cfup{to{transform:translateY(-60px);opacity:0}}
  .cf-gold{position:absolute;width:56px;height:56px;border-radius:50%;border:0;cursor:pointer;background:radial-gradient(circle at 35% 30%,#fff7ae,#facc15 55%,#ca8a04);box-shadow:0 0 24px 8px rgba(250,204,21,.7);font-size:26px;animation:cfpulse 1s infinite;z-index:6}@keyframes cfpulse{50%{transform:scale(1.12)}}`;
  document.head.appendChild(css);
  root.style.cssText += ';position:relative;overflow:hidden';
  root.innerHTML = `<div class="cf"><div class="cf-left"><div class="cf-cnt" id="cfCount">0 cookies</div><div class="cf-sub" id="cfCps">per second: 0</div><button class="cf-cookie" id="cfCookie" aria-label="Bake a cookie"></button><div class="cf-sub" id="cfFrenzy" style="color:#fcd34d;min-height:16px"></div></div><div class="cf-right"><div class="cf-sec">Upgrades</div><div class="cf-upg" id="cfUpg"></div><div class="cf-sec">Buildings</div><div id="cfB" style="display:grid;gap:6px"></div></div></div>`;
  const ck = root.querySelector('#cfCookie'); [[24, 28], [58, 22], [40, 52], [68, 56], [22, 66], [52, 76]].forEach(([x, y]) => { const i = document.createElement('i'); i.style.left = x + '%'; i.style.top = y + '%'; ck.appendChild(i); });
  const bBox = root.querySelector('#cfB'), uBox = root.querySelector('#cfUpg'), bEls = {};
  BUILD.forEach(b => { const e = document.createElement('button'); e.className = 'cf-b'; e.innerHTML = `<span style="font-size:24px">${b.icon}</span><span><div class="n">${b.name}</div><div class="d">${b.desc} · +${b.cps}/s</div></span><span><div class="o">0</div><div class="c"></div></span>`; e.addEventListener('click', () => buy(b)); bBox.appendChild(e); bEls[b.id] = e; });

  function buy(b) { const c = cost(b); if (s.cookies < c) return; s.cookies -= c; s.own[b.id] = (s.own[b.id] || 0) + 1; K.beep(500 + (s.own[b.id] % 8) * 40, .05, 'triangle', .03); render(); }
  function buyUp(u) { if (s.up[u.id] || s.cookies < u.cost) return; s.cookies -= u.cost; s.up[u.id] = true; u.fx(s); K.beep(800, .1, 'triangle', .04); render(); }
  function render() {
    root.querySelector('#cfCount').textContent = fmt(s.cookies) + (Math.floor(s.cookies) === 1 ? ' cookie' : ' cookies'); root.querySelector('#cfCps').textContent = 'per second: ' + fmt(cps()); root.querySelector('#cfFrenzy').textContent = s.frenzy > 0 ? `🔥 FRENZY ×7 — ${Math.ceil(s.frenzy)}s` : '';
    BUILD.forEach(b => { const e = bEls[b.id], c = cost(b); e.disabled = s.cookies < c; e.querySelector('.o').textContent = s.own[b.id] || 0; e.querySelector('.c').textContent = '🍪 ' + fmt(c); });
    const av = UPG.filter(u => !s.up[u.id] && u.show(s)).slice(0, 6); uBox.innerHTML = ''; av.forEach(u => { const e = document.createElement('button'); e.className = 'cf-u'; e.disabled = s.cookies < u.cost; e.innerHTML = `<b>${u.name}</b><br><span style="opacity:.8">${u.desc}</span><br><span style="color:#fcd34d">🍪 ${fmt(u.cost)}</span>`; e.addEventListener('click', () => buyUp(u)); uBox.appendChild(e); }); if (!av.length) uBox.innerHTML = '<span style="font-size:12px;opacity:.6">Keep baking — more upgrades unlock as you grow.</span>';
    K.hud(1, fmt(s.cookies)); K.hud(2, fmt(cps())); K.hud(3, s.clicks); K.best(Math.floor(s.total)); K.hud(4, fmt(Math.max(K.bestScore(), s.total)));
  }
  function float(text, x, y) { const f = document.createElement('div'); f.className = 'cf-float'; f.textContent = text; f.style.left = x + 'px'; f.style.top = y + 'px'; root.appendChild(f); setTimeout(() => f.remove(), 1000); }
  ck.addEventListener('pointerdown', e => { if (mode !== 'play') return; const v = clickVal(); s.cookies += v; s.total += v; s.clicks++; const r = root.getBoundingClientRect(); float('+' + fmt(v), e.clientX - r.left - 10 + (Math.random() * 30 - 15), e.clientY - r.top - 30); K.beep(260 + Math.random() * 60, .03, 'square', .015); updateCount(); });
  const updateCount = () => { root.querySelector('#cfCount').textContent = fmt(s.cookies) + (Math.floor(s.cookies) === 1 ? ' cookie' : ' cookies'); K.hud(1, fmt(s.cookies)); K.hud(3, s.clicks); };
  // golden cookie
  let goldT = 40 + Math.random() * 40;
  function spawnGold() {
    const b = document.createElement('button'); b.className = 'cf-gold'; b.textContent = '★'; const r = root.getBoundingClientRect(); b.style.left = (20 + Math.random() * (r.width - 100)) + 'px'; b.style.top = (20 + Math.random() * (r.height - 100)) + 'px'; root.appendChild(b); K.beep(900, .15, 'triangle', .05);
    const rm = setTimeout(() => b.remove(), 9000); b.addEventListener('click', () => { clearTimeout(rm); b.remove(); if (Math.random() < .5) { s.frenzy = 30; K.flash('FRENZY! ×7 for 30s', 1200); } else { const g = Math.max(13, s.cookies * .15 + cps() * 5); s.cookies += g; s.total += g; K.flash('LUCKY! +' + fmt(g), 1200); } K.beep(1200, .2, 'triangle', .06); render(); });
  }
  function tick(dt) {
    if (mode !== 'play') return; const g = cps() * dt; s.cookies += g; s.total += g; if (s.frenzy > 0) s.frenzy -= dt; goldT -= dt; if (goldT <= 0) { goldT = (45 + Math.random() * 60) / s.gold; spawnGold(); }
  }
  function save() { try { s.saved = Date.now(); localStorage.setItem(SAVE, JSON.stringify(s)); } catch (e) {} }
  function load() { try { const d = JSON.parse(localStorage.getItem(SAVE) || 'null'); if (d) { s = Object.assign(s, d); s.clickMul = 1; s.mul = {}; s.gold = 1; UPG.forEach(u => { if (s.up[u.id]) u.fx(s); }); const away = Math.min(3600, (Date.now() - (d.saved || Date.now())) / 1000); if (away > 30) { const g = cps() * away * .5; s.cookies += g; s.total += g; K.status(`Welcome back! Your bakers made ${fmt(g)} cookies while you were away.`); } } } catch (e) {} }
  function begin() { mode = 'play'; K.status('Click the cookie! Buy buildings and upgrades. Catch golden cookies for bonuses.'); render(); }
  load(); render();
  K.onStart(() => {
    if (mode === 'idle') return begin();
    if (!confirm('Reset your cookie empire and start over?')) return;
    s = {cookies: 0, total: 0, clicks: 0, own: {}, up: {}, clickMul: 1, mul: {}, gold: 1, frenzy: 0, saved: Date.now()}; save(); render();
  });
  let last = performance.now(); setInterval(() => { const n = performance.now(); tick(Math.min(1, (n - last) / 1000)); last = n; }, 100); setInterval(() => { if (mode === 'play') { render(); save(); } }, 1000); window.addEventListener('beforeunload', save);
})();
