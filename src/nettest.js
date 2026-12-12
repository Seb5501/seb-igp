// ---- nettest.js: the connection test at seb.how/igp/nettest (multiplayer step 1) ----
// One browser hosts and runs the real simulation: players, enemies and hits. Guests send their keys 60 times a
// second and draw what the host sends back 20 times a second, with the three tricks from the plan:
//  - prediction: your own dot moves the moment you press; when the host's answer arrives it is quietly corrected;
//  - smoothing (interpolation): everything else is drawn 100 ms in the past, blended between two snapshots;
//  - shots are events: one small message per shot, and every browser flies the bullet itself.
// The options switch each trick off, fake a worse network, and set who decides hits, so the difference can be felt.
// Movement matches the game: speed 235, dash 1050 px/s for 0.16 s (1 s cooldown), radius 14.
(() => {
const VERSION = 'nettest 2'; // 2: the relay
const FORCE_RELAY = new URLSearchParams(location.search).get('relay') === 'force'; // check the relay works: only it is used
const W = 1600, H = 900, TICK = 60, DT = 1 / TICK, SNAP_EVERY = 3, INTERP = 100;
const SPEED = 235, R = 14, DASH_V = 1050, DASH_T = .16, DASH_CD = 1;
const FIRE_CD = 1 / 7, B_SPEED = 950, B_LIFE = .8;
const E_SPEED = 92, E_R = 12, E_HP = 3;
const COLS = ['#F3C544', '#5BC0EB', '#FF6B9A', '#7FD69B'];
const $ = id => document.getElementById(id);
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const r1 = v => Math.round(v * 10) / 10, r2 = v => Math.round(v * 100) / 100, r3 = v => Math.round(v * 1000) / 1000;
const now = () => performance.now();
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const num = v => typeof v === 'number' && isFinite(v);

// ---------- state
let S = null, role = null, myId = null, myName = '', started = false, t0 = 0;
const opt = { predict: true, smooth: true, ghost: false };
const cfg = { enemies: 10, shooter: 0 };      // room settings: the host's, sent to guests in every snapshot
const roster = new Map();                     // id -> { name, col }
const keys = {}, mouse = { sx: 0, sy: 0, x: W / 2, y: H / 2, down: false };
let T = { sc: 1, ox: 0, oy: 0 };              // world -> screen
let bullets = [], fireCd = 0, shots = 0, seenHits = 0;
// host
const P = new Map();                          // id -> player
let enemies = [], eNext = 1, eSpawnT = 0, tickN = 0;
// guest
let me = null, seq = 0, pending = [], recent = [], snaps = [], clockOff = null, lastSnapAt = 0, hostHidden = 0;
const corr = { x: 0, y: 0 }; let corrAvg = 0, corrN = 0;
const prevHp = new Map(), flashes = new Map();

// ---------- the shared rules
// One 1/60 s step of a player. Host and guest run exactly this, so a guest's guess matches the host's answer.
// k: bits 1 up, 2 left, 4 down, 8 right, 16 dash.
function step(p, k, a) {
  let mx = (k & 8 ? 1 : 0) - (k & 2 ? 1 : 0), my = (k & 4 ? 1 : 0) - (k & 1 ? 1 : 0);
  const ml = Math.hypot(mx, my);
  if (ml) { mx /= ml; my /= ml; }
  p.dashCd = Math.max(0, p.dashCd - DT);
  if (p.dashT > 0) { p.dashT = Math.max(0, p.dashT - DT); p.x += p.dx * DASH_V * DT; p.y += p.dy * DASH_V * DT; }
  else {
    p.x += mx * SPEED * DT; p.y += my * SPEED * DT;
    if (k & 16 && p.dashCd <= 0) {
      if (ml) { p.dx = mx; p.dy = my; } else { p.dx = Math.cos(a); p.dy = Math.sin(a); }
      p.dashT = DASH_T; p.dashCd = DASH_CD;
    }
  }
  p.x = clamp(p.x, R, W - R); p.y = clamp(p.y, R, H - R); p.aim = a;
}
function keyBits() {
  return (keys.KeyW || keys.ArrowUp ? 1 : 0) | (keys.KeyA || keys.ArrowLeft ? 2 : 0) | (keys.KeyS || keys.ArrowDown ? 4 : 0)
    | (keys.KeyD || keys.ArrowRight ? 8 : 0) | (keys.Space || keys.ShiftLeft || keys.ShiftRight ? 16 : 0);
}
function fire(x, y, a, by, real, mine) {
  bullets.push({ x, y, vx: Math.cos(a) * B_SPEED, vy: Math.sin(a) * B_SPEED, t: 0, by, real, mine });
}
// My own shots. The host's are real at once; a guest's fly here at once and go to the host as an event.
function tryFire(p) {
  fireCd -= DT;
  if (!mouse.down || fireCd > 0) return;
  fireCd = FIRE_CD; shots++;
  const a = r2(p.aim), x = r1(p.x + Math.cos(a) * (R + 4)), y = r1(p.y + Math.sin(a) * (R + 4));
  fire(x, y, a, myId, role === 'host', true);
  if (role === 'host') S.broadcast({ t: 'F', by: myId, x, y, a }, true);
  else S.send(hostPeer(), { t: 'f', x, y, a }, true);
}
function bulletTick(list) {
  for (const b of bullets) {
    b.t += DT; b.x += b.vx * DT; b.y += b.vy * DT;
    if (b.t > B_LIFE || b.x < 0 || b.x > W || b.y < 0 || b.y > H) { b.dead = true; continue; }
    for (const e of list) {
      if ((e.x - b.x) ** 2 + (e.y - b.y) ** 2 > (E_R + 3) ** 2) continue;
      b.dead = true;
      if (role === 'host') { if (b.real) damage(e, b.by); else flashes.set(e.id, .08); }
      else if (b.mine) {
        seenHits++;
        if (cfg.shooter) { S.send(hostPeer(), { t: 'h', e: e.id }, true); flashes.set(e.id, .12); }
      }
      break;
    }
  }
  bullets = bullets.filter(b => !b.dead);
}

// ---------- host
function newPlayer(id, name) {
  const used = new Set([...P.values()].map(p => p.col));
  const col = COLS.find(c => !used.has(c)) || COLS[P.size % 4];
  const p = { id, name, col, x: W / 2 + (Math.random() - .5) * 300, y: H / 2 + (Math.random() - .5) * 200, dx: 1, dy: 0, dashT: 0, dashCd: 0, aim: 0, seq: 0, kills: 0, hits: 0 };
  P.set(id, p);
  sendRoster();
  return p;
}
function sendRoster() {
  roster.clear();
  for (const p of P.values()) roster.set(p.id, { name: p.name, col: p.col });
  S.broadcast({ t: 'roster', p: [...P.values()].map(p => [p.id, p.name, p.col]) }, true);
}
// A guest's inputs: the newest 4, so one lost message costs nothing. Applied as they arrive, in order.
function applyInputs(p, m) {
  if (!num(m.s) || !Array.isArray(m.h)) return;
  for (let i = Math.min(m.h.length, 8) - 1; i >= 0; i--) {
    const s = m.s - i, inp = m.h[i];
    if (s <= p.seq || !Array.isArray(inp)) continue;
    step(p, inp[0] | 0, num(inp[1]) ? inp[1] : 0);
    p.seq = s;
  }
}
function spawnEnemy() {
  const side = Math.random() * 4 | 0, f = Math.random();
  const x = side === 0 ? E_R : side === 1 ? W - E_R : f * W, y = side === 2 ? E_R : side === 3 ? H - E_R : f * H;
  enemies.push({ id: eNext++, x, y, hp: E_HP });
}
function enemyTick() {
  const ps = [...P.values()];
  eSpawnT -= DT;
  if (enemies.length < cfg.enemies && eSpawnT <= 0) { spawnEnemy(); eSpawnT = .25; }
  while (enemies.length > cfg.enemies) enemies.pop();
  for (const e of enemies) {
    let best = null, bd = Infinity;
    for (const p of ps) { const d = (p.x - e.x) ** 2 + (p.y - e.y) ** 2; if (d < bd) { bd = d; best = p; } }
    if (!best) continue;
    const d = Math.sqrt(bd) || 1;
    let vx = (best.x - e.x) / d, vy = (best.y - e.y) / d;
    for (const o of enemies) {
      if (o === e) continue;
      const ox = e.x - o.x, oy = e.y - o.y, od = ox * ox + oy * oy;
      if (od > 0 && od < 900) { const q = Math.sqrt(od); vx += ox / q * .8; vy += oy / q * .8; }
    }
    if (d < R + E_R + 2) { e.x -= (best.x - e.x) / d * 40; e.y -= (best.y - e.y) / d * 40; } // bounces off (no damage here)
    e.x = clamp(e.x + vx * E_SPEED * DT, E_R, W - E_R); e.y = clamp(e.y + vy * E_SPEED * DT, E_R, H - E_R);
  }
}
function damage(e, by) {
  if (!enemies.includes(e)) return;
  const p = P.get(by);
  if (p) p.hits++;
  e.hp--; flashes.set(e.id, .12);
  if (e.hp <= 0) { enemies.splice(enemies.indexOf(e), 1); if (p) p.kills++; eSpawnT = Math.max(eSpawnT, .6); }
}
function snapshot() {
  const ps = [];
  for (const p of P.values()) {
    const peer = S.peers.get(p.id);
    ps.push([p.id, r1(p.x), r1(p.y), r2(p.aim), p.seq, r3(p.dashT), r3(p.dashCd), r3(p.dx), r3(p.dy), p.kills, p.hits, peer ? Math.round(peer.rttAvg) : -1]);
  }
  return { t: 's', n: tickN, c: [cfg.enemies, cfg.shooter, document.hidden ? 1 : 0], p: ps, e: enemies.map(e => [e.id, Math.round(e.x), Math.round(e.y), e.hp]) };
}
function hostTick() {
  tickN++;
  const mine = P.get(myId);
  step(mine, keyBits(), Math.atan2(mouse.y - mine.y, mouse.x - mine.x));
  tryFire(mine);
  enemyTick();
  bulletTick(enemies);
  if (tickN % SNAP_EVERY === 0 && S.openPeers().length) S.broadcast(snapshot(), false);
}
function hostMessage(peer, m) {
  const p = P.get(peer.id);
  if (!p || !m) return;
  if (m.t === 'i') applyInputs(p, m);
  else if (m.t === 'f' && num(m.x) && num(m.y) && num(m.a)) {
    fire(m.x, m.y, m.a, p.id, !cfg.shooter, false);
    S.broadcast({ t: 'F', by: p.id, x: m.x, y: m.y, a: m.a }, true, peer);
  } else if (m.t === 'h' && cfg.shooter) {
    const e = enemies.find(x => x.id === m.e);
    if (e) damage(e, p.id);
  }
}

// ---------- guest
const hostPeer = () => S.peers.get(S.hostId);
function onSnap(m) {
  if (!Array.isArray(m.p) || !Array.isArray(m.e) || !num(m.n)) return;
  if (snaps.length && m.n <= snaps[snaps.length - 1].n) return; // arrived late: a newer one is already here
  const t = now(), ms = m.n * 1000 / TICK, off = t - ms;
  // The host's clock, from the fastest arrivals: draw others at (host time - 100 ms).
  clockOff = clockOff === null || off < clockOff ? off : clockOff + (off - clockOff) * .02;
  lastSnapAt = t;
  const s = { n: m.n, ms, p: new Map(), e: new Map() };
  for (const a of m.p) s.p.set(a[0], a);
  for (const a of m.e) {
    s.e.set(a[0], a);
    const ph = prevHp.get(a[0]);
    if (ph !== undefined && a[3] < ph) flashes.set(a[0], .12);
    prevHp.set(a[0], a[3]);
  }
  snaps.push(s);
  if (snaps.length > 60) snaps.shift();
  if (Array.isArray(m.c)) { cfg.enemies = m.c[0]; cfg.shooter = m.c[1]; hostHidden = m.c[2]; }
  const mine = s.p.get(myId);
  if (!mine) return;
  const first = !me;
  const before = me ? { x: me.x + corr.x, y: me.y + corr.y } : null;
  me = Object.assign(me || {}, { x: mine[1], y: mine[2], dashT: mine[5], dashCd: mine[6], dx: mine[7], dy: mine[8] });
  while (pending.length && pending[0].s <= mine[4]) pending.shift();
  if (!opt.predict || first) return;
  // Correct my guess: start from where the host has me, replay the inputs it hasn't seen yet, and keep the
  // drawn dot where it was; the difference fades out over a few frames instead of jumping.
  for (const i of pending) step(me, i.k, i.a);
  corr.x = before.x - me.x; corr.y = before.y - me.y;
  const c = Math.hypot(corr.x, corr.y);
  if (c > 200) corr.x = corr.y = 0;
  corrAvg += c; corrN++;
}
function guestTick() {
  if (!me || !hostPeer() || hostPeer().state !== 'open') return;
  const at = myPos();
  const k = keyBits(), a = r2(Math.atan2(mouse.y - at.y, mouse.x - at.x));
  seq++;
  pending.push({ s: seq, k, a });
  if (pending.length > 240) pending.shift();
  recent.unshift([k, a]);
  if (recent.length > 4) recent.pop();
  S.send(hostPeer(), { t: 'i', s: seq, h: recent }, false);
  if (opt.predict) step(me, k, a);
  else me.aim = a;
  const v = view();
  tryFire(opt.predict ? me : Object.assign({}, v.p.get(myId) || me, { aim: a }));
  bulletTick([...v.e.values()]);
}
function guestMessage(peer, m) {
  if (!m) return;
  if (m.t === 's') onSnap(m);
  else if (m.t === 'roster' && Array.isArray(m.p)) { roster.clear(); for (const [id, name, col] of m.p) roster.set(id, { name, col }); }
  else if (m.t === 'F' && num(m.x) && num(m.y) && num(m.a)) fire(m.x, m.y, m.a, m.by, false, false);
}
// Where to draw everyone: between the two snapshots around (host time - 100 ms), or the newest if smoothing is off.
function view() {
  const v = { p: new Map(), e: new Map(), last: snaps[snaps.length - 1] };
  if (!snaps.length) return v;
  let A = v.last, B = null, f = 0;
  if (opt.smooth && snaps.length > 1) {
    const rt = now() - clockOff - INTERP;
    A = snaps[0];
    for (let i = snaps.length - 1; i > 0; i--) {
      if (snaps[i - 1].ms <= rt) { A = snaps[i - 1]; B = snaps[i]; f = clamp((rt - A.ms) / (B.ms - A.ms), 0, 1); break; }
    }
  }
  const lerp = (a, b) => a + (b - a) * f;
  const lerpA = (a, b) => { let d = b - a; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return a + d * f; };
  for (const [id, b] of (B || A).p) {
    const a = B ? A.p.get(id) || b : b;
    v.p.set(id, { x: lerp(a[1], b[1]), y: lerp(a[2], b[2]), aim: lerpA(a[3], b[3]), dashT: b[5], dx: b[7], dy: b[8] });
  }
  for (const [id, b] of (B || A).e) {
    const a = B ? A.e.get(id) || b : b;
    v.e.set(id, { id, x: lerp(a[1], b[1]), y: lerp(a[2], b[2]), hp: b[3] });
  }
  return v;
}
function myPos() {
  if (role === 'host') return P.get(myId);
  if (opt.predict && me) return { x: me.x + corr.x, y: me.y + corr.y, aim: me.aim };
  return view().p.get(myId) || me || { x: W / 2, y: H / 2 };
}

// ---------- clocks
let lastT = 0, acc = 0;
function onTick() {
  if (!started) return;
  const t = now();
  acc += t - lastT; lastT = t;
  let n = 0;
  while (acc >= 1000 / TICK && n++ < 30) {
    acc -= 1000 / TICK;
    mouseToWorld();
    if (role === 'host') hostTick(); else guestTick();
    for (const [id, f] of flashes) if ((f - DT) > 0) flashes.set(id, f - DT); else flashes.delete(id);
  }
  if (acc > 1000) acc = 0;
}
function begin() {
  started = true; t0 = now(); lastT = now();
  $('lobby').hidden = true; $('hud').hidden = false;
  document.body.classList.toggle('host', role === 'host');
  NET.ticker(onTick, 60);
  setInterval(panel, 250);
  requestAnimationFrame(render);
}

// ---------- drawing
const cv = $('cv'), cx = cv.getContext('2d');
function mouseToWorld() { mouse.x = (mouse.sx - T.ox) / T.sc; mouse.y = (mouse.sy - T.oy) / T.sc; }
function render() {
  requestAnimationFrame(render);
  const dpr = window.devicePixelRatio || 1, cw = innerWidth, ch = innerHeight;
  if (cv.width !== Math.round(cw * dpr) || cv.height !== Math.round(ch * dpr)) { cv.width = Math.round(cw * dpr); cv.height = Math.round(ch * dpr); }
  const top = 54, bottom = 52;
  const sc = Math.min((cw - 24) / W, (ch - top - bottom) / H);
  T = { sc, ox: (cw - W * sc) / 2, oy: top + (ch - top - bottom - H * sc) / 2 };
  cx.setTransform(dpr, 0, 0, dpr, 0, 0);
  cx.fillStyle = '#0E0F12'; cx.fillRect(0, 0, cw, ch);
  cx.setTransform(dpr * sc, 0, 0, dpr * sc, dpr * T.ox, dpr * T.oy);
  cx.fillStyle = '#13151A'; cx.fillRect(0, 0, W, H);
  cx.strokeStyle = '#1C1F26'; cx.lineWidth = 1 / sc;
  cx.beginPath();
  for (let x = 100; x < W; x += 100) { cx.moveTo(x, 0); cx.lineTo(x, H); }
  for (let y = 100; y < H; y += 100) { cx.moveTo(0, y); cx.lineTo(W, y); }
  cx.stroke();
  cx.strokeStyle = '#2A2D34'; cx.lineWidth = 2 / sc; cx.strokeRect(0, 0, W, H);
  if (!started) return;
  let ps, es;
  if (role === 'host') { ps = P; es = enemies; }
  else {
    const v = view();
    ps = new Map(); es = [...v.e.values()];
    for (const [id, p] of v.p) ps.set(id, { ...p, ...(roster.get(id) || { name: '?', col: '#888' }) });
    if (me && ps.has(myId) && opt.predict) Object.assign(ps.get(myId), myPos(), { aim: me.aim, dashT: me.dashT, dx: me.dx, dy: me.dy });
    corr.x *= .85; corr.y *= .85;
    if (opt.ghost && v.last && v.last.p.get(myId)) {
      const g = v.last.p.get(myId);
      cx.strokeStyle = '#EDEEF0'; cx.globalAlpha = .6; cx.lineWidth = 2;
      cx.beginPath(); cx.arc(g[1], g[2], R + 3, 0, 7); cx.stroke(); cx.globalAlpha = 1;
    }
  }
  for (const e of es) {
    cx.fillStyle = flashes.has(e.id) ? '#FFFFFF' : '#C46A3C';
    cx.beginPath(); cx.arc(e.x, e.y, E_R, 0, 7); cx.fill();
    cx.fillStyle = '#2B1510';
    for (let i = 0; i < E_HP; i++) cx.fillRect(e.x - 9 + i * 7, e.y + E_R + 4, 5, 3);
    cx.fillStyle = '#E5384B';
    for (let i = 0; i < e.hp; i++) cx.fillRect(e.x - 9 + i * 7, e.y + E_R + 4, 5, 3);
  }
  cx.lineWidth = 3; cx.lineCap = 'round';
  for (const b of bullets) {
    const p = ps.get(b.by);
    cx.strokeStyle = p ? p.col : '#EDEEF0';
    cx.beginPath(); cx.moveTo(b.x, b.y); cx.lineTo(b.x - b.vx * .012, b.y - b.vy * .012); cx.stroke();
  }
  cx.font = '600 15px system-ui, sans-serif'; cx.textAlign = 'center';
  for (const [id, p] of ps) {
    cx.strokeStyle = p.col; cx.lineWidth = 4; cx.globalAlpha = .7;
    cx.beginPath(); cx.moveTo(p.x + Math.cos(p.aim) * (R + 2), p.y + Math.sin(p.aim) * (R + 2)); cx.lineTo(p.x + Math.cos(p.aim) * (R + 16), p.y + Math.sin(p.aim) * (R + 16)); cx.stroke();
    cx.globalAlpha = 1;
    if (p.dashT > 0) { cx.fillStyle = p.col; cx.globalAlpha = .25; cx.beginPath(); cx.arc(p.x - p.dx * 18, p.y - p.dy * 18, R, 0, 7); cx.fill(); cx.globalAlpha = 1; }
    cx.fillStyle = p.col; cx.beginPath(); cx.arc(p.x, p.y, R, 0, 7); cx.fill();
    cx.strokeStyle = '#0E0F12'; cx.lineWidth = 2; cx.stroke();
    cx.fillStyle = id === myId ? '#EDEEF0' : '#A3A7B0';
    cx.fillText(p.name, p.x, p.y - R - 9);
  }
  // crosshair
  cx.strokeStyle = '#EDEEF0'; cx.lineWidth = 1.5 / sc * 1.2;
  cx.beginPath(); cx.arc(mouse.x, mouse.y, 7, 0, 7); cx.stroke();
}

// ---------- panel
const linkShort = l => !l ? '…' : l.kind === 'lan' ? 'Same network' : l.kind === 'relay' ? 'Relay' : 'Internet';
const kb = b => (b / 1024).toFixed(1);
function peerCells(p) {
  if (!p) return ['', '', '', ''];
  if (p.state === 'connecting') return ['connecting…', '', '', ''];
  if (p.state === 'failed') return ['<b class="bad">failed</b>', '', '', ''];
  const l = p.link, tip = l ? `${NET.linkName(l.kind)} (${l.proto}, ${l.local}/${l.remote})` : '';
  return [`<span title="${esc(tip)}">${linkShort(l)}</span>${p.state === 'closed' ? ' · left' : ''}`,
    p.rttN ? `${Math.round(p.rttAvg)} ms` : '…', `${p.lossNow().toFixed(1)}%`, `${kb(p.rateOut)} / ${kb(p.rateIn)}`];
}
function panel() {
  if (!started) return;
  const rows = [];
  const row = (col, name, you, cells, kills) => rows.push(`<tr><td><i style="background:${col}"></i>${esc(name)}${you ? ' <em>you</em>' : ''}</td>${cells.map(c => `<td>${c}</td>`).join('')}<td>${kills}</td></tr>`);
  if (role === 'host') {
    const mine = P.get(myId);
    row(mine.col, mine.name, true, ['host', '', '', ''], `${mine.kills}`);
    for (const p of S.peers.values()) {
      if ((p.state === 'closed' || p.state === 'failed') && now() - p.tEnd > 30000) continue;
      const pl = P.get(p.id);
      row(pl ? pl.col : '#555', p.name, false, peerCells(p), pl ? `${pl.kills}` : '');
    }
  } else {
    const last = snaps[snaps.length - 1];
    if (last) for (const [id, a] of last.p) {
      const r = roster.get(id) || { name: '?', col: '#888' };
      const cells = id === myId ? peerCells(hostPeer()) : a[11] < 0 ? ['host', '', '', ''] : ['', `${a[11]} ms`, '', ''];
      row(r.col, r.name, id === myId, cells, `${a[9]}`);
    }
  }
  $('rows').innerHTML = rows.join('');
  const up = [...S.peers.values()].reduce((s, p) => s + p.rateOut, 0), down = [...S.peers.values()].reduce((s, p) => s + p.rateIn, 0);
  let foot = `Me: ↑ ${kb(up)} ↓ ${kb(down)} KB/s · enemies ${cfg.enemies} · hits decided by ${cfg.shooter ? 'shooter' : 'host'} · relay ${S.forceRelay ? 'only' : S.relay.servers.length ? 'ready' : 'off'}`;
  if (role === 'guest') {
    const mine = snaps.length && snaps[snaps.length - 1].p.get(myId);
    foot += `<br>My hits: I saw ${seenHits}, the host counted ${mine ? mine[10] : 0}`;
    if (corrN) foot += ` · corrections ${(corrAvg / corrN).toFixed(1)} px avg`;
  }
  $('foot').innerHTML = foot;
  let ban = '';
  if (role === 'guest' && lastSnapAt && now() - lastSnapAt > 1000) ban = `Nothing from the host for ${Math.round((now() - lastSnapAt) / 1000)} s`;
  else if (role === 'guest' && hostHidden) ban = "The host's tab is in the background";
  $('banner').textContent = ban; $('banner').hidden = !ban;
}

// ---------- results to paste back into a chat
function browserName() {
  const u = navigator.userAgent;
  const b = /Edg\//.test(u) ? 'Edge' : /OPR\//.test(u) ? 'Opera' : /Firefox\//.test(u) ? 'Firefox' : /Chrome\//.test(u) ? 'Chrome' : /Safari\//.test(u) ? 'Safari' : 'browser';
  const v = (u.match(/(?:Edg|OPR|Firefox|Chrome|Version)\/(\d+)/) || [])[1] || '';
  const os = /Windows/.test(u) ? 'Windows' : /iPhone|iPad/.test(u) ? 'iOS' : /Mac OS/.test(u) ? 'Mac' : /Android/.test(u) ? 'Android' : /Linux/.test(u) ? 'Linux' : '';
  return `${b} ${v}${os ? ' on ' + os : ''}`;
}
function results() {
  const L = [], mins = ((now() - t0) / 60000).toFixed(1);
  L.push(`Illegal Gun Parts connection test (${VERSION}), ${new Date().toISOString().slice(0, 16).replace('T', ' ')} UTC`);
  L.push(`Me: ${myName}, ${role}, ${browserName()}, room ${S.code}, ${mins} min`);
  L.push(`Relay: ${S.relay.servers.length ? (S.forceRelay ? 'forced (relay only)' : 'ready, used only if no direct route works') : 'not available (' + S.relay.why + ')'}`);
  for (const p of S.peers.values()) {
    const who = role === 'guest' ? 'Host' : p.name;
    if (p.state === 'open' || p.state === 'closed') {
      const secs = Math.max(1, ((p.state === 'open' ? now() : p.tEnd || now()) - p.tOpen) / 1000);
      const l = p.link;
      L.push(`- ${who}: ${l ? `${NET.linkName(l.kind)} (${l.proto}, ${l.local}/${l.remote})` : 'link type not read yet'}`
        + `, ping ${p.rttN ? `${Math.round(p.rttSum / p.rttN)} ms avg (${Math.round(p.rttMin)}-${Math.round(p.rttMax)}), jitter ${Math.round(p.jitter)} ms` : 'not measured'}`
        + `, lost ${p.lossPct().toFixed(1)}%, up ${kb(p.bytesOut / secs)} down ${kb(p.bytesIn / secs)} KB/s avg${p.state === 'closed' ? `, left (${p.why || 'closed'})` : ''}`);
    } else {
      L.push(`- ${who}: ${p.state === 'failed' ? `FAILED (${p.why || '?'})` : 'still connecting'}, my addresses: ${[...p.localTypes].join(', ') || 'none'}; theirs: ${[...p.remoteTypes].join(', ') || 'none'}`);
    }
  }
  if (!S.peers.size) L.push('- nobody joined');
  L.push(`Options: prediction ${opt.predict ? 'on' : 'off'}, smoothing ${opt.smooth ? 'on' : 'off'}, fake delay ${S.sim.delay} ms, fake loss ${Math.round(S.sim.loss * 100)}%, enemies ${cfg.enemies}, hits decided by ${cfg.shooter ? 'shooter' : 'host'}`);
  if (role === 'guest') {
    const mine = snaps.length && snaps[snaps.length - 1].p.get(myId);
    L.push(`Shots ${shots}, hits I saw ${seenHits}, hits the host counted ${mine ? mine[10] : 0}${corrN ? `, prediction corrections ${(corrAvg / corrN).toFixed(1)} px avg` : ''}`);
  } else if (P.get(myId)) L.push(`Shots ${shots}, hits ${P.get(myId).hits}`);
  return L.join('\n');
}
function copyResults() {
  const txt = results();
  const fallback = () => showMsg(`<p>Copy this:</p><textarea readonly rows="8">${esc(txt)}</textarea>`, [['Close', hideMsg]]);
  if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(txt).then(() => toast('Copied'), fallback);
  else fallback();
}

// ---------- messages
let toastT = 0;
function toast(t) { const el = $('toast'); el.textContent = t; el.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove('on'), 2600); }
function showMsg(html, buttons = []) {
  const el = $('msg');
  el.innerHTML = `<div class="card">${html}<div class="btns"></div></div>`;
  for (const [label, fn, main] of buttons) {
    const b = document.createElement('button'); b.textContent = label; if (main) b.className = 'main'; b.onclick = fn;
    el.querySelector('.btns').appendChild(b);
  }
  el.hidden = false;
}
function hideMsg() { $('msg').hidden = true; }
const toLobby = () => { location.href = location.pathname; };
const retry = () => { location.reload(); };
const ERRORS = {
  nohost: 'Nobody is hosting this room. The host may have left, or the link is wrong.',
  full: 'This game is full (4 players).',
  busy: 'This room is busy. Try again in a moment.',
  'room-lost': 'Lost the room service before connecting.',
  hostgone: 'The host left before you were connected.',
};
const blocked = () => S.relay.servers.length
  ? '<p><b>Couldn\'t connect to the host, even through the relay.</b></p><p>A network on one side blocks this kind of traffic altogether (some offices and schools). Try another network, for example a phone hotspot.</p>'
  : '<p><b>Couldn\'t open a direct link to the host.</b></p><p>One of your two networks blocks direct links between browsers (common on school, office and some mobile networks). Try another network, for example a phone hotspot.</p>';

// ---------- starting
function inviteUrl() { return `${location.origin}${location.pathname}?room=${S.code}${FORCE_RELAY ? '&relay=force' : ''}`; }
function showRoom() {
  $('code').textContent = S.code;
  if (role === 'host') $('inviteLink').textContent = inviteUrl().replace(/^https?:\/\//, '');
}
function wire() {
  S.on('message', role === 'host' ? hostMessage : guestMessage);
  S.on('code', showRoom);
  S.on('error', code => {
    if (role === 'host' && started) { toast('Room service lost: new players can\'t join right now'); return; }
    showMsg(`<p>${esc(ERRORS[code] || 'Something went wrong: ' + code)}</p>`, [['Try again', retry, true], ['Back', toLobby]]);
  });
}
function host() {
  role = 'host';
  S = new NET.Session({ role, name: myName, forceRelay: FORCE_RELAY }).start();
  wire();
  S.on('ready', () => {
    if (started) return; // the room reconnected: the game goes on
    myId = S.myId;
    newPlayer(myId, myName);
    showRoom(); begin();
  });
  S.on('peer-open', p => { newPlayer(p.id, p.name); toast(`${p.name} joined`); });
  S.on('peer-close', p => { P.delete(p.id); sendRoster(); toast(`${p.name} left`); });
  S.on('peer-fail', p => { if (p.why !== 'left') toast(`Couldn't link with ${p.name}`); });
  showMsg('<p>Opening a room…</p>');
  S.on('ready', hideMsg);
}
function join(code) {
  role = 'guest';
  S = new NET.Session({ role, code, name: myName, forceRelay: FORCE_RELAY }).start();
  wire();
  showMsg(`<p>Finding room ${esc(code)}…</p>`, [['Cancel', toLobby]]); // (asking for the relay comes first)
  S.on('status', s => showMsg(`<p>${s === 'room' ? `Finding room ${esc(code)}…` : 'Opening a direct link to the host…'}</p>`, [['Cancel', toLobby]]));
  S.on('ready', () => { myId = S.myId; });
  S.on('peer-open', () => { hideMsg(); showRoom(); begin(); });
  S.on('peer-fail', () => { if (!S.failed) showMsg(blocked(), [['Copy results', copyResults, true], ['Try again', retry], ['Back', toLobby]]); });
  S.on('peer-close', p => { showMsg(`<p>The host left${p.why === 'silent' ? ' (nothing heard for 10 s)' : ''}.</p>`, [['Copy results', copyResults, true], ['Back', toLobby]]); });
}

// ---------- page wiring
function setup() {
  let saved = '';
  try { saved = localStorage.getItem('igp.name') || ''; } catch {}
  $('name').value = saved;
  const code = (new URLSearchParams(location.search).get('room') || '').toUpperCase();
  const valid = NET.CODE_RE.test(code);
  document.body.classList.toggle('invited', valid);
  if (valid) { $('joinCode').value = code; $('or').textContent = 'or host your own'; }
  const go = fn => () => {
    myName = $('name').value.replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 16) || (fn === host ? 'Host' : 'Guest');
    try { localStorage.setItem('igp.name', myName); } catch {}
    fn();
  };
  $('btnHost').onclick = go(host);
  $('btnJoin').onclick = go(() => {
    const c = $('joinCode').value.trim().toUpperCase();
    if (!NET.CODE_RE.test(c)) { toast('Room codes are 5 letters and digits'); return; }
    join(c);
  });
  $('joinCode').onkeydown = e => { if (e.key === 'Enter') $('btnJoin').click(); };
  $('name').onkeydown = e => { if (e.key === 'Enter') (valid ? $('btnJoin') : $('btnHost')).click(); };
  $('copyInvite').onclick = () => {
    const u = inviteUrl();
    if (navigator.clipboard) navigator.clipboard.writeText(u).then(() => toast('Invite link copied'), () => toast(u));
    else toast(u);
  };
  $('copy').onclick = copyResults;
  $('fold').onclick = () => { const min = $('panel').classList.toggle('min'); $('fold').textContent = min ? 'Stats' : 'Hide'; $('fold').blur(); };
  if (!saved) $('name').focus();
  const bind = (id, fn) => { const el = $(id); el.onchange = () => { fn(el); el.blur(); }; };
  bind('oPredict', el => { opt.predict = el.checked; corr.x = corr.y = 0; });
  bind('oSmooth', el => { opt.smooth = el.checked; });
  bind('oGhost', el => { opt.ghost = el.checked; });
  bind('oDelay', el => { S.sim.delay = +el.value; });
  bind('oLoss', el => { S.sim.loss = +el.value / 100; });
  bind('oEnemies', el => { cfg.enemies = +el.value; });
  bind('oHits', el => { cfg.shooter = +el.value; });
  const typing = e => e.target && e.target.tagName === 'INPUT' && e.target.type === 'text';
  addEventListener('keydown', e => {
    if (typing(e) || !started) return;
    keys[e.code] = true;
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
  });
  addEventListener('keyup', e => { keys[e.code] = false; });
  addEventListener('blur', () => { for (const k in keys) keys[k] = false; mouse.down = false; });
  addEventListener('pagehide', () => { if (S) S.leave(); }); // closes the links at once, so the others know right away
  addEventListener('pointermove', e => { mouse.sx = e.clientX; mouse.sy = e.clientY; });
  cv.addEventListener('pointerdown', e => { if (e.button === 0) { mouse.down = true; mouse.sx = e.clientX; mouse.sy = e.clientY; } });
  addEventListener('pointerup', e => { if (e.button === 0) mouse.down = false; });
  cv.addEventListener('contextmenu', e => e.preventDefault());
  requestAnimationFrame(render);
}
setup();
// For the automated tests (test/net.py).
window.NT = { get S() { return S; }, P, opt, cfg, roster, keys, mouse, get me() { return me; }, get snaps() { return snaps; },
  get enemies() { return enemies; }, get bullets() { return bullets; }, get myId() { return myId; }, get role() { return role; },
  get seenHits() { return seenHits; }, get shots() { return shots; }, get T() { return T; }, NET, results, view, myPos };
})();
