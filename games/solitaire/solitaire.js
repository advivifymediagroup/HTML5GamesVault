(() => {
  const CW = 84, CH = 116, GAP = 14, X0 = 44, TOP = 18, TAB = 172, DOWN = 14, UP = 30;
  const A = Arcade2D({key: 'solitaire', w: 760, h: 560, bg: '#0f5132', bestHud: 4});
  const {W, H, ctx, p} = A;
  const SUITS = ['♠', '♥', '♦', '♣'], RANKS = ['', 'A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
  let stock, waste, found, tab, mode = 'idle', drag = null, moves = 0, score = 0, time = 0, lastClick = {t: -9, id: null}, T = 0, win = 0, bits = [];
  const red = c => c.s === 1 || c.s === 2, colX = i => X0 + i * (CW + GAP);

  function deal() {
    const deck = []; for (let s = 0; s < 4; s++) for (let r = 1; r <= 13; r++) deck.push({s, r, up: false}); for (let i = deck.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [deck[i], deck[j]] = [deck[j], deck[i]]; }
    tab = []; for (let c = 0; c < 7; c++) { tab[c] = []; for (let k = 0; k <= c; k++) { const card = deck.pop(); card.up = k === c; tab[c].push(card); } }
    stock = deck; waste = []; found = [[], [], [], []]; moves = 0; score = 0; time = 0; drag = null; win = 0; bits = [];
  }
  function start() { deal(); mode = 'play'; hud(); A.status('Click the stock to draw. Drag cards between piles; double-click to send a card to its foundation.'); }
  const hud = () => { A.hud(1, moves); A.hud(2, Math.floor(time / 60) + ':' + String(Math.floor(time % 60)).padStart(2, '0')); A.hud(3, score); };
  const canTab = (card, pile) => pile.length ? (() => { const t = pile[pile.length - 1]; return t.up && red(t) !== red(card) && t.r === card.r + 1; })() : card.r === 13;
  const canFound = (card, f) => f.length ? f[f.length - 1].s === card.s && f[f.length - 1].r === card.r - 1 : card.r === 1;
  function flipTop(c) { const t = tab[c][tab[c].length - 1]; if (t && !t.up) { t.up = true; score += 5; } }
  function checkWin() { if (found.every(f => f.length === 13)) { mode = 'over'; win = 1; const bonus = Math.max(0, 700 - Math.floor(time) * 2); score += bonus; hud(); const isNew = A.best(score); for (let i = 0; i < 80; i++) bits.push({x: W / 2, y: H / 2, vx: (Math.random() - .5) * 600, vy: -Math.random() * 500, c: `hsl(${Math.random() * 360},90%,60%)`}); A.show('You won!', `Solved in ${moves} moves, ${Math.floor(time)}s — score ${score}${isNew ? ' (new best!)' : ''}`, 'Deal again'); A.beep(880, .3, 'triangle'); } }
  function tryAuto(src) { // try to send the card to a foundation
    const card = src.card; for (let f = 0; f < 4; f++) if (canFound(card, found[f])) { take(src); found[f].push(card); moves++; score += 10; if (src.kind === 'tab') flipTop(src.i); hud(); A.beep(700, .06, 'triangle', .04); checkWin(); return true; } return false;
  }
  function take(src) { if (src.kind === 'waste') waste.pop(); else if (src.kind === 'tab') tab[src.i].splice(src.idx); else if (src.kind === 'found') found[src.i].pop(); }
  function pick(x, y) {
    if (x >= colX(0) && x <= colX(0) + CW && y >= TOP && y <= TOP + CH) return {kind: 'stock'};
    if (x >= colX(1) && x <= colX(1) + CW && y >= TOP && y <= TOP + CH && waste.length) return {kind: 'waste', card: waste[waste.length - 1], ox: x - colX(1), oy: y - TOP};
    for (let f = 0; f < 4; f++) if (x >= colX(3 + f) && x <= colX(3 + f) + CW && y >= TOP && y <= TOP + CH && found[f].length) return {kind: 'found', i: f, card: found[f][found[f].length - 1], ox: x - colX(3 + f), oy: y - TOP};
    for (let c = 0; c < 7; c++) { if (x < colX(c) || x > colX(c) + CW) continue; const pile = tab[c]; let yy = TAB; const ys = pile.map(k => { const v = yy; yy += k.up ? UP : DOWN; return v; }); for (let i = pile.length - 1; i >= 0; i--) { const top = ys[i], bot = i === pile.length - 1 ? top + CH : ys[i] + CH; if (y >= top && y <= bot && pile[i].up) return {kind: 'tab', i: c, idx: i, card: pile[i], ox: x - colX(c), oy: y - top}; } }
    return null;
  }
  function dropTarget(x, y) {
    for (let f = 0; f < 4; f++) if (x >= colX(3 + f) - 8 && x <= colX(3 + f) + CW + 8 && y < TAB - 10) return {kind: 'found', i: f};
    for (let c = 0; c < 7; c++) if (x >= colX(c) - GAP / 2 && x <= colX(c) + CW + GAP / 2 && y >= TAB - 20) return {kind: 'tab', i: c}; return null;
  }

  const pad2 = TouchPad(A.wrap, {});
  deal();
  A.loop(dt => {
    T += dt; if (mode === 'play') { time += dt; if (Math.floor(time) !== Math.floor(time - dt)) hud(); }
    if (mode === 'play') {
      if (p.justDown) {
        const hit = pick(p.x, p.y);
        if (hit && hit.kind === 'stock') { if (stock.length) { const c = stock.pop(); c.up = true; waste.push(c); } else { while (waste.length) { const c = waste.pop(); c.up = false; stock.push(c); } score = Math.max(0, score - 20); } moves++; hud(); A.beep(400, .04, 'square', .03); }
        else if (hit) { const id = hit.kind + (hit.i || 0) + (hit.idx || 0) + hit.card.s + hit.card.r; if (lastClick.id === id && T - lastClick.t < .4 && (hit.kind !== 'tab' || hit.idx === tab[hit.i].length - 1)) { tryAuto(hit); lastClick = {t: -9, id: null}; } else { lastClick = {t: T, id}; drag = hit; drag.cards = hit.kind === 'tab' ? tab[hit.i].slice(hit.idx) : [hit.card]; } }
      }
      if (drag && p.justUp) {
        const tg = dropTarget(p.x, p.y), d = drag; drag = null;
        if (tg && !(tg.kind === d.kind && tg.i === d.i)) {
          if (tg.kind === 'found' && d.cards.length === 1 && canFound(d.card, found[tg.i])) { take(d); found[tg.i].push(d.card); moves++; score += 10; if (d.kind === 'tab') flipTop(d.i); hud(); A.beep(700, .06, 'triangle', .04); checkWin(); }
          else if (tg.kind === 'tab' && canTab(d.cards[0], tab[tg.i])) { take(d); tab[tg.i].push(...d.cards); moves++; if (d.kind === 'waste') score += 5; if (d.kind === 'found') score = Math.max(0, score - 15); if (d.kind === 'tab') flipTop(d.i); hud(); A.beep(500, .05, 'square', .03); }
        }
      }
    }
    // table
    const g = ctx.createRadialGradient(W / 2, H / 2, 60, W / 2, H / 2, W * .7); g.addColorStop(0, '#16794a'); g.addColorStop(1, '#0a3a24'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    const slot = (x, y, label) => { ctx.strokeStyle = 'rgba(255,255,255,.25)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x, y, CW, CH, 8) : ctx.rect(x, y, CW, CH); ctx.stroke(); if (label) A.text(label, x + CW / 2, y + CH / 2, 30, 'rgba(255,255,255,.25)'); };
    slot(colX(0), TOP, '↻'); slot(colX(1), TOP); for (let f = 0; f < 4; f++) slot(colX(3 + f), TOP, SUITS[f]); for (let c = 0; c < 7; c++) slot(colX(c), TAB, c === 0 ? '' : '');
    const card = (c, x, y, ghost) => {
      ctx.save(); if (ghost) ctx.globalAlpha = .92; ctx.shadowColor = 'rgba(0,0,0,.35)'; ctx.shadowBlur = ghost ? 14 : 3; ctx.shadowOffsetY = ghost ? 6 : 1; ctx.fillStyle = c.up ? '#fdfdf6' : '#1d4ed8'; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x, y, CW, CH, 8) : ctx.rect(x, y, CW, CH); ctx.fill(); ctx.shadowColor = 'transparent';
      if (c.up) { const col = red(c) ? '#dc2626' : '#111827'; ctx.fillStyle = col; ctx.font = '800 20px "Space Grotesk",sans-serif'; ctx.textAlign = 'left'; ctx.textBaseline = 'top'; ctx.fillText(RANKS[c.r], x + 7, y + 5); ctx.font = '18px sans-serif'; ctx.fillText(SUITS[c.s], x + 7, y + 27); ctx.font = '46px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(SUITS[c.s], x + CW / 2 + 4, y + CH / 2 + 10); }
      else { ctx.strokeStyle = '#93c5fd'; ctx.lineWidth = 2; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x + 6, y + 6, CW - 12, CH - 12, 5) : ctx.rect(x + 6, y + 6, CW - 12, CH - 12); ctx.stroke(); ctx.fillStyle = 'rgba(255,255,255,.15)'; for (let i = 0; i < 4; i++) for (let j = 0; j < 5; j++) ctx.fillRect(x + 14 + i * 16, y + 14 + j * 18, 8, 8); }
      ctx.restore();
    };
    if (stock.length) card({up: false}, colX(0), TOP); if (waste.length) { if (!(drag && drag.kind === 'waste')) card(waste[waste.length - 1], colX(1), TOP); else if (waste.length > 1) card(waste[waste.length - 2], colX(1), TOP); }
    for (let f = 0; f < 4; f++) { const pile = found[f]; if (pile.length) { const top = (drag && drag.kind === 'found' && drag.i === f) ? pile[pile.length - 2] : pile[pile.length - 1]; if (top) card(top, colX(3 + f), TOP); } }
    for (let c = 0; c < 7; c++) { let yy = TAB; tab[c].forEach((k, i) => { const hidden = drag && drag.kind === 'tab' && drag.i === c && i >= drag.idx; if (!hidden) card(k, colX(c), yy); yy += k.up ? UP : DOWN; }); }
    if (drag) drag.cards.forEach((k, i) => card(k, p.x - drag.ox, p.y - drag.oy + i * UP, true));
    if (win) { bits.forEach(b => { b.vy += 900 * dt; b.x += b.vx * dt; b.y += b.vy * dt; ctx.fillStyle = b.c; ctx.fillRect(b.x, b.y, 8, 8); }); }
    if (mode === 'idle') A.text('Klondike Solitaire', W / 2, H / 2, 34, 'rgba(255,255,255,.5)');
    pad2.endFrame();
  });
  A.onStart(start); A.hud(4, A.bestScore()); A.hud(1, 0); A.hud(2, '0:00'); A.hud(3, 0);
})();
