// ============================================================
// v19 vault: three small lock puzzles against a 60 s clock.
// They live in a panel beside you that never pauses the fight: the alarm keeps calling enemies in.
// A mistake costs VAULT_MISS seconds and brings the next alarm wave straight away.
// ============================================================
const VAULT_GAMES = ['wires', 'code', 'order', 'dial'];
const VAULT_HINT = { wires: 'Match the wires', code: 'Remember the code, then type it', order: 'Press 1 to 8 in order', dial: 'Stop the needle in the green (click or E)' };
const WIRES = [['#ff4a3a', '●'], ['#4f9dff', '▲'], ['#f3c544', '■'], ['#d86bff', '◆']]; // colour + shape, so it works without colour too
const CODE_LEN = 4, CODE_SHOW = 2.2, ORDER_N = 8, DIAL_HITS = 2, VAULT_REACH = 190;

function shuffled(a) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

// ---------- logic ----------
function vaultPress(m) {
  if (m.state === 'idle') {
    m.state = 'crack'; m.time = VAULT_TIME; m.step = 0; m.miss = 0; m.waveT = 3; m.alT = 0; m.res = null; m.gid = 0;
    m.games = shuffled(VAULT_GAMES).slice(0, VAULT_LOCKS);
    vaultGame(m); G.alarm = m; AU.boss(); vaultOpenUI(m); return;
  }
  if (m.state !== 'crack') return;
  if (G.vaultUI !== m) vaultOpenUI(m);
}
function vaultGame(m) { // set up the puzzle for the current step
  const kind = m.games[m.step]; m.gid++;
  if (kind === 'wires') m.g = { kind, left: shuffled([0, 1, 2, 3]), right: shuffled([0, 1, 2, 3]), done: [false, false, false, false], sel: null };
  if (kind === 'code') m.g = { kind, code: Array.from({ length: CODE_LEN }, () => Math.floor(rnd() * 10)).join(''), showT: CODE_SHOW, typed: '' };
  if (kind === 'order') m.g = { kind, pos: shuffled(Array.from({ length: ORDER_N }, (_, i) => i + 1)), next: 1 };
  if (kind === 'dial') m.g = { kind, ang: 0, w: 3.4, hw: .5, tgt: .8 + rnd() * 4.6, hits: 0 };
  m.dirty = true;
}
function vaultLive(m, kind) { return m && m.state === 'crack' && m.g && m.g.kind === kind; }
function vaultWire(m, li, ri) { // plug left wire li into right socket ri
  if (!vaultLive(m, 'wires')) return; const g = m.g, c = g.left[li];
  if (c === undefined || g.done[c]) return;
  g.sel = null; m.dirty = true;
  if (g.right[ri] !== c) { vaultMiss(m); return; }
  g.done[c] = true; AU.click();
  if (g.done.every(Boolean)) vaultStepDone(m);
}
function vaultDigit(m, d) {
  if (!vaultLive(m, 'code')) return; const g = m.g;
  if (g.showT > 0) return; // still showing the code
  m.dirty = true;
  if (String(d) !== g.code[g.typed.length]) { vaultMiss(m); vaultGame(m); return; } // wrong: a new code to remember
  g.typed += d; AU.click();
  if (g.typed.length >= CODE_LEN) vaultStepDone(m);
}
function vaultOrderPress(m, n) {
  if (!vaultLive(m, 'order')) return; const g = m.g;
  m.dirty = true;
  if (n !== g.next) { g.next = 1; vaultMiss(m); return; }
  g.next++; AU.click();
  if (g.next > ORDER_N) vaultStepDone(m);
}
function vaultDialStop(m) {
  if (!vaultLive(m, 'dial')) return; const g = m.g;
  m.dirty = true;
  if (angDiff(g.ang, g.tgt) > g.hw) { vaultMiss(m); return; }
  g.hits++; AU.click();
  if (g.hits >= DIAL_HITS) { vaultStepDone(m); return; }
  g.w *= 1.3; g.hw *= .8; g.tgt = (g.ang + 1.6 + rnd() * 3) % (Math.PI * 2);
}
function vaultMiss(m) {
  m.time -= VAULT_MISS; m.miss++; m.res = { ok: false, t: G.time };
  m.waveT = 0; // the alarm answers straight away
  AU.clank(); G.cam.shake = Math.max(G.cam.shake, 6);
  addText(P.x, P.y - 70, '−' + VAULT_MISS + 's', '#ff5a3a', 1.2);
}
function vaultStepDone(m) {
  m.step++; m.res = { ok: true, t: G.time }; AU.install();
  addFx({ kind: 'ring', x: m.x, y: m.y, r: 30, R: 80, t: 0, life: .35, col: '#5fe36a' });
  if (m.step >= VAULT_LOCKS) { vaultOpen(m); return; }
  vaultGame(m);
}
function angDiff(a, b) { let d = (a - b) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return Math.abs(d); }
function vaultTick(m, dt) {
  if (m.state !== 'crack') return;
  m.time -= dt; m.waveT -= dt; m.alT -= dt;
  const g = m.g;
  if (g && g.kind === 'dial') g.ang = (g.ang + g.w * dt) % (Math.PI * 2);
  if (g && g.kind === 'code' && g.showT > 0) { g.showT -= dt; if (g.showT <= 0) m.dirty = true; }
  if (G.vaultUI === m && dist2(m.x, m.y, P.x, P.y) > VAULT_REACH * VAULT_REACH) vaultCloseUI(); // walked off: the panel closes, the clock doesn't stop
  if (m.alT <= 0) { m.alT = 1.3; AU.alarm(); }
  if (m.waveT <= 0) { m.waveT = 6.5 + rnd() * 1.5; const A = spawnAnchor(); missionWave(m, missionWaveSize(), A.x, A.y, false); } // co-op: around one of you
  if (m.time <= 0) {
    m.state = 'lost'; G.alarm = null; vaultCloseUI(); AU.clank();
    addText(m.x, m.y - 70, 'LOCKDOWN', '#ff5a3a', 1.6);
    UI.toast('The vault locked down. Whatever is in there stays in there.', 'bad', 5000);
  }
}
function vaultOpen(m) {
  m.state = 'done'; G.alarm = null; vaultCloseUI(); AU.boom(1.2);
  const gold = Math.round(120 * costScale());
  for (let i = 0; i < 14; i++) G.pickups.push({ kind: 'gold', v: Math.max(1, Math.round(gold / 14)), x: m.x, y: m.y + 40, vx: (rnd() - .5) * 420, vy: rnd() * 260, t: 0 });
  missionReward(m, m.x, m.y + 50);
}

// ---------- the panel ----------
function vaultOpenUI(m) { G.vaultUI = m; m.dirty = true; }
function vaultCloseUI() { G.vaultUI = null; const el = $('vault'); if (el) el.classList.add('hidden'); }
// keys while the panel is open: digits type the code, E stops the dial. Returns true when the key was used.
function vaultKey(code) {
  const m = G.vaultUI; if (!m || m.state !== 'crack' || !m.g) return false;
  if (m.g.kind === 'code') { const d = /^(Digit|Numpad)(\d)$/.exec(code); if (d) { vaultDigit(m, +d[2]); return true; } }
  if (m.g.kind === 'dial' && (code === 'KeyE' || code === 'KeyF')) { vaultDialStop(m); return true; }
  return false;
}
function vaultArc(cx, cy, r, a0, a1) {
  const p = a => `${(cx + Math.cos(a) * r).toFixed(1)} ${(cy + Math.sin(a) * r).toFixed(1)}`;
  return `M${p(a0)}A${r} ${r} 0 ${a1 - a0 > Math.PI ? 1 : 0} 1 ${p(a1)}`;
}
function vaultBody(m) {
  const g = m.g;
  if (g.kind === 'wires') {
    const y = i => 30 + i * 50; let s = '<svg class="v-wires" viewBox="0 0 300 210">';
    for (let c = 0; c < 4; c++) if (g.done[c]) {
      const yl = y(g.left.indexOf(c)), yr = y(g.right.indexOf(c));
      s += `<path d="M44 ${yl}C150 ${yl} 150 ${yr} 256 ${yr}" stroke="${WIRES[c][0]}" stroke-width="8" fill="none" stroke-linecap="round"/>`;
    }
    s += '<line id="vDrag" x1="0" y1="0" x2="0" y2="0" stroke-width="8" stroke-linecap="round" visibility="hidden"/>';
    g.left.forEach((c, i) => { s += `<g class="v-plug${g.done[c] ? ' on' : ''}${g.sel === i ? ' sel' : ''}" data-l="${i}"><rect x="6" y="${y(i) - 16}" width="38" height="32" rx="4" fill="${WIRES[c][0]}"/><text x="25" y="${y(i) + 6}">${WIRES[c][1]}</text></g>`; });
    g.right.forEach((c, i) => { s += `<g class="v-sock${g.done[c] ? ' on' : ''}" data-r="${i}"><rect x="256" y="${y(i) - 16}" width="38" height="32" rx="4" fill="#15181d" stroke="${WIRES[c][0]}" stroke-width="3"/><text x="275" y="${y(i) + 6}" fill="${WIRES[c][0]}">${WIRES[c][1]}</text></g>`; });
    return s + '</svg>';
  }
  if (g.kind === 'code') {
    let s = '<div class="v-code" id="vCode"></div><div class="v-pad">';
    for (const d of [1, 2, 3, 4, 5, 6, 7, 8, 9, null, 0, null]) s += d === null ? '<i></i>' : `<button class="v-key" tabindex="-1" data-d="${d}">${d}</button>`;
    return s + '</div>';
  }
  if (g.kind === 'order') {
    let s = '<div class="v-order">';
    for (const n of g.pos) s += `<button class="v-num${n < g.next ? ' on' : ''}" tabindex="-1" data-n="${n}">${n}</button>`;
    return s + '</div>';
  }
  // dial
  let s = `<svg class="v-dial" viewBox="0 0 200 200"><circle cx="100" cy="100" r="70" fill="#0b0d10" stroke="#4a4f58" stroke-width="10"/>`;
  s += `<path d="${vaultArc(100, 100, 70, g.tgt - g.hw, g.tgt + g.hw)}" stroke="#5fe36a" stroke-width="12" fill="none"/>`;
  s += '<line id="vNeedle" x1="100" y1="100" x2="176" y2="100" stroke="#fff" stroke-width="5" stroke-linecap="round"/><circle cx="100" cy="100" r="7" fill="#fff"/>';
  for (let i = 0; i < DIAL_HITS; i++) s += `<circle cx="${92 + i * 16}" cy="190" r="5" fill="${i < g.hits ? '#5fe36a' : '#2a2d33'}" stroke="#000" stroke-width="2"/>`;
  return s + '</svg>';
}
function vaultRender(m) {
  const el = $('vault');
  let steps = ''; for (let i = 0; i < VAULT_LOCKS; i++) steps += `<i class="${i < m.step ? 'on' : i === m.step ? 'now' : ''}"></i>`;
  el.innerHTML = `<div class="v-head"><b>VAULT</b><span class="v-steps">${steps}</span><span class="v-time" id="vTime"></span><button class="v-x" tabindex="-1" data-x="1" title="Close (walking away closes it too)">✕</button></div>`
    + `<div class="v-body">${vaultBody(m)}</div><div class="v-hint">${VAULT_HINT[m.g.kind]}</div>`;
  m.dirty = false; m.shown = m.gid;
}
function vaultPanelFrame() {
  const el = $('vault'); if (!el) return;
  const m = G.vaultUI;
  const on = !!m && m.state === 'crack' && G.state === 'play' && !G.hub;
  document.body.classList.toggle('invault', on); // toasts move to the bottom corner, out of the panel's way
  if (!on) { el.classList.add('hidden'); if (m && m.state !== 'crack') G.vaultUI = null; return; }
  el.classList.remove('hidden');
  if (m.dirty) vaultRender(m);
  const t = $('vTime'); if (t) { t.textContent = mmss(Math.max(0, m.time)); t.classList.toggle('low', m.time < 15); }
  const g = m.g;
  if (g.kind === 'dial') { const n = $('vNeedle'); if (n) { n.setAttribute('x2', (100 + Math.cos(g.ang) * 76).toFixed(1)); n.setAttribute('y2', (100 + Math.sin(g.ang) * 76).toFixed(1)); } }
  if (g.kind === 'code') { const c = $('vCode'); if (c) { const txt = g.showT > 0 ? g.code : g.typed.padEnd(CODE_LEN, '_'); if (c.textContent !== txt) c.textContent = txt; c.classList.toggle('show', g.showT > 0); el.classList.toggle('wait', g.showT > 0); } }
  else el.classList.remove('wait');
  const f = m.res && G.time - m.res.t < .35 ? (m.res.ok ? 'good' : 'bad') : '';
  el.classList.toggle('good', f === 'good'); el.classList.toggle('bad', f === 'bad');
}
function vaultInitUI() {
  const el = $('vault'); if (!el) return;
  const svgPt = (svg, e) => { const r = svg.getBoundingClientRect(); return { x: (e.clientX - r.left) * 300 / r.width, y: (e.clientY - r.top) * 210 / r.height }; };
  let drag = null;
  el.addEventListener('pointerdown', e => {
    e.preventDefault(); e.stopPropagation(); AU.init();
    const m = G.vaultUI; if (!m || m.state !== 'crack') return;
    const t = e.target.closest('[data-x],[data-d],[data-n],[data-l],[data-r],.v-dial');
    if (!t) return;
    if (t.dataset.x) { vaultCloseUI(); return; }
    if (t.dataset.d !== undefined) { vaultDigit(m, +t.dataset.d); return; }
    if (t.dataset.n !== undefined) { vaultOrderPress(m, +t.dataset.n); return; }
    if (t.classList.contains('v-dial')) { vaultDialStop(m); return; }
    if (t.dataset.r !== undefined) { if (m.g.sel !== null) vaultWire(m, m.g.sel, +t.dataset.r); return; } // click a plug, then a socket
    if (t.dataset.l !== undefined) {
      const li = +t.dataset.l; if (m.g.done[m.g.left[li]]) return;
      m.g.sel = li; const svg = t.ownerSVGElement, p = svgPt(svg, e);
      drag = { svg, li, x0: p.x, y0: p.y, moved: false };
      const ln = $('vDrag'); ln.setAttribute('stroke', WIRES[m.g.left[li]][0]); ln.setAttribute('x1', 44); ln.setAttribute('y1', 30 + li * 50); ln.setAttribute('x2', p.x); ln.setAttribute('y2', p.y); ln.setAttribute('visibility', 'visible');
      try { el.setPointerCapture(e.pointerId); } catch (_) {}
      el.querySelectorAll('.v-plug').forEach(q => q.classList.toggle('sel', +q.dataset.l === li));
    }
  });
  el.addEventListener('pointermove', e => {
    if (!drag) return; const p = svgPt(drag.svg, e), ln = $('vDrag'); if (!ln) return;
    if (Math.hypot(p.x - drag.x0, p.y - drag.y0) > 8) drag.moved = true;
    ln.setAttribute('x2', p.x); ln.setAttribute('y2', p.y);
  });
  el.addEventListener('pointerup', e => {
    if (!drag) return; const d = drag; drag = null;
    const m = G.vaultUI, ln = $('vDrag'); if (ln) ln.setAttribute('visibility', 'hidden');
    if (!m || !vaultLive(m, 'wires')) return;
    const p = svgPt(d.svg, e);
    let ri = -1; for (let i = 0; i < 4; i++) if (Math.abs(p.x - 275) < 34 && Math.abs(p.y - (30 + i * 50)) < 22) ri = i;
    if (ri >= 0) vaultWire(m, d.li, ri);
    else if (d.moved) { m.g.sel = null; m.dirty = true; } // dropped on nothing: let go
  });
}

// ---------- in the world: the clock and the locks above the vault while the panel is closed ----------
function drawVaultStatus(m) {
  ctx.save(); ctx.translate(m.x, m.y - 96);
  ctx.fillStyle = 'rgba(10,10,12,.85)'; fr(-48, -22, 96, 38);
  ctx.font = 'bold 17px "Chakra Petch", sans-serif'; ctx.textAlign = 'center';
  ctx.fillStyle = m.time < 15 ? '#ff5a3a' : '#fff'; ctx.fillText(mmss(Math.max(0, m.time)), 0, -2);
  for (let i = 0; i < VAULT_LOCKS; i++) { ctx.fillStyle = i < m.step ? '#5fe36a' : '#2a2d33'; ctx.strokeStyle = '#000'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(-16 + i * 16, 8, 5, 0, 7); ctx.fill(); ctx.stroke(); }
  ctx.restore();
}
