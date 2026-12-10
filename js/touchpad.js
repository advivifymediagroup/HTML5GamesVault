/* Shared input: keyboard state + optional on-screen joystick/buttons (shown on touch devices).
   const pad = TouchPad(wrapEl, {stick: true, buttons: [{id: 'atk', label: 'ATK'}, ...]});
   pad.axis() -> {x,y} from WASD/arrows/stick; pad.down.id / pad.hit(id) (true once per press). Call pad.endFrame() each frame. */
(function () {
  const keys = {}, edge = {};
  document.addEventListener('keydown', e => {
    const k = e.key.length > 1 ? e.key : e.key.toLowerCase();
    if (!keys[k]) edge[k] = true; keys[k] = true;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(k) && !(e.target && /input|textarea|select/i.test(e.target.tagName))) e.preventDefault();
  });
  document.addEventListener('keyup', e => { keys[e.key.length > 1 ? e.key : e.key.toLowerCase()] = false; });
  window.addEventListener('blur', () => { for (const k in keys) keys[k] = false; });

  window.TouchPad = function (wrap, o) {
    o = o || {}; const pad = {keys, down: {}, joy: {x: 0, y: 0}, touch: matchMedia('(pointer:coarse)').matches}, edgeBtn = {};
    const ui = document.createElement('div'); ui.style.cssText = 'position:absolute;inset:0;pointer-events:none;display:none;z-index:5'; wrap.appendChild(ui);
    const show = () => { pad.touch = true; ui.style.display = 'block'; };
    if (pad.touch) show(); wrap.addEventListener('pointerdown', e => { if (e.pointerType === 'touch') show(); }, true);
    if (o.stick) {
      const st = document.createElement('div'); st.style.cssText = 'position:absolute;left:14px;bottom:14px;width:110px;height:110px;border-radius:50%;border:2px solid rgba(255,255,255,.35);background:rgba(255,255,255,.08);pointer-events:auto;touch-action:none';
      const kn = document.createElement('div'); kn.style.cssText = 'position:absolute;left:35px;top:35px;width:40px;height:40px;border-radius:50%;background:rgba(255,255,255,.5)'; st.appendChild(kn); ui.appendChild(st);
      let id = null; const mv = e => { const r = st.getBoundingClientRect(), x = (e.clientX - r.left - 55) / 42, y = (e.clientY - r.top - 55) / 42, l = Math.hypot(x, y) || 1, k = Math.min(1, l); pad.joy.x = x / l * k; pad.joy.y = y / l * k; kn.style.transform = `translate(${pad.joy.x * 32}px,${pad.joy.y * 32}px)`; };
      st.addEventListener('pointerdown', e => { id = e.pointerId; st.setPointerCapture(id); mv(e); e.stopPropagation(); });
      st.addEventListener('pointermove', e => { if (e.pointerId === id) mv(e); });
      const up = e => { if (e.pointerId === id) { id = null; pad.joy.x = pad.joy.y = 0; kn.style.transform = ''; } };
      st.addEventListener('pointerup', up); st.addEventListener('pointercancel', up);
    }
    (o.buttons || []).forEach((b, i) => {
      const d = document.createElement('div'), size = b.size || 62; d.textContent = b.label;
      d.style.cssText = `position:absolute;right:${b.right != null ? b.right : 14 + (i % 2) * (size + 10)}px;bottom:${b.bottom != null ? b.bottom : 14 + Math.floor(i / 2) * (size + 10)}px;width:${size}px;height:${size}px;border-radius:50%;background:rgba(0,0,0,.45);border:2px solid rgba(255,255,255,.5);color:#fff;font:800 12px "Space Grotesk",sans-serif;display:grid;place-items:center;pointer-events:auto;touch-action:none;user-select:none`;
      d.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); pad.down[b.id] = true; edgeBtn[b.id] = true; d.style.background = 'rgba(255,255,255,.35)'; });
      const up = () => { pad.down[b.id] = false; d.style.background = 'rgba(0,0,0,.45)'; }; d.addEventListener('pointerup', up); d.addEventListener('pointercancel', up); d.addEventListener('pointerleave', up);
      ui.appendChild(d);
    });
    pad.axis = () => { let x = (keys.d || keys.ArrowRight ? 1 : 0) - (keys.a || keys.ArrowLeft ? 1 : 0) + pad.joy.x, y = (keys.s || keys.ArrowDown ? 1 : 0) - (keys.w || keys.ArrowUp ? 1 : 0) + pad.joy.y, l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } return {x, y}; };
    pad.hit = id => !!edgeBtn[id]; pad.key = k => !!keys[k]; pad.keyHit = k => !!edge[k];
    pad.endFrame = () => { for (const k in edge) delete edge[k]; for (const k in edgeBtn) delete edgeBtn[k]; };
    return pad;
  };
})();
