const GEM_ICON = '<svg class="gemi" viewBox="0 0 12 12" aria-hidden="true"><path d="M3 1h6l3 3.5L6 11 0 4.5z" fill="#b36bff" stroke="#2a1240" stroke-width="1"/><path d="M3 1l3 3.5L9 1M0 4.5h12" fill="none" stroke="#e3c8ff" stroke-width=".7"/></svg>';
// ============================================================
// UI: HUD, cards, inventory workbench, stores, screens
// ============================================================
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pct = v => Math.round(v * 100) + '%';
const DS_PX = 90, DS_MARK = 66;
const DIFFS = [[2, 'Easy', '#5fd35a'], [3, 'Medium', '#c7d35a'], [4, 'Hard', '#f3c544'], [5, 'Very Hard', '#ff9c27'], [6, 'Insane', '#ff5a3a'], [7, 'Impossible', '#e2432a'], [99, 'OVERKILL', '#c66bff']];
const HEART_PATH = 'M12 21C5.5 15.6 1.5 11.6 1.5 7.2 1.5 4.1 3.9 1.8 6.9 1.8c2.1 0 3.9 1.1 5.1 2.9 1.2-1.8 3-2.9 5.1-2.9 3 0 5.4 2.3 5.4 5.4 0 4.4-4 8.4-10.5 13.8z';
const ARMOR_PATH = 'M12 1.5 21 5v6.2c0 5.4-3.8 9.3-9 11.3-5.2-2-9-5.9-9-11.3V5z';
function rankDiamonds(r, just = 0) {
  const n = UP_MAX, D = 30, H = 34, pad = 7, W = n * D + pad * 2, HH = H + pad * 2, cy = pad + H / 2;
  const dp = (cx, w, h) => `M${cx} ${cy - h / 2}L${cx + w / 2} ${cy}L${cx} ${cy + h / 2}L${cx - w / 2} ${cy}Z`;
  let body = '', rings = '';
  for (let i = 0; i < n; i++) {
    const k = i + 1, cx = pad + D / 2 + i * D, sp = k === 3 ? 'r3' : k === n ? 'r6' : '';
    body += `<path class="dm ${k <= r ? 'f' : ''} ${sp} ${k === r + 1 ? 'nx' : ''} ${k === just ? 'just' : ''}" d="${dp(cx, D - 3, H - 3)}"/>`;
    if (sp) rings += `<path class="ring ${sp}" d="${dp(cx, D + 9, H + 10)}"/>`;
  }
  return `<svg class="rdia" viewBox="0 0 ${W} ${HH}" width="${W}" height="${HH}" role="img" aria-label="Rank ${r} of ${n}">${body}${rings}</svg>`;
}
function heartIcon(kind) { // full | half | empty | armor
  if (kind === 'armor') return `<svg viewBox="0 0 24 24" class="hp-heart"><path d="${ARMOR_PATH}" fill="#5aa8ff"/><path d="M12 5v14" stroke="#cfe6ff" stroke-width="1.6"/></svg>`;
  const fill = kind === 'full' ? '#e5384b' : kind === 'half' ? 'url(#hhalf)' : '#2b1216';
  return `<svg viewBox="0 0 24 23" class="hp-heart"><path d="${HEART_PATH}" fill="${fill}"/>${kind !== 'empty' ? '<path d="M6 6.5c.6-1.6 2-2.2 3-2" stroke="#ffb3bc" stroke-width="1.6" fill="none" stroke-linecap="round"/>' : ''}</svg>`;
}
function heartsHTML() {
  let h = '';
  for (let i = 0; i < P.maxHearts / 2; i++) { const v = P.hearts - i * 2; h += heartIcon(v >= 2 ? 'full' : v === 1 ? 'half' : 'empty'); }
  for (let i = 0; i < P.armor; i++) h += heartIcon('armor');
  return h;
}
function lvlTag(g) {
  if (!G.portal || G.state === 'title' || G.state === 'starter') return 'Lv ' + g.level;
  const gap = itemLevel() - g.level;
  return gap >= 3 ? `<span class="lvl-low" title="Enemies are level ${itemLevel()}">Lv ${g.level} · ${gap} behind</span>` : 'Lv ' + g.level;
}
const SPECIAL_DESC = { bayonet: 'Dash through enemies to stab them for 3x damage.', grenadier: 'Every 6th shot launches a grenade.', homing: 'Rockets seek out targets.' };
const mmss = t => { t = Math.floor(t); return Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0'); };

function itemRarity(it) { return it.kind === 'gun' ? gunRarity(it) : it.rarity; }
function elemName(e) { return e === 'prism' ? 'Prism' : ELEMENTS[e] ? ELEMENTS[e].name : 'None'; }
function elemCol(e) { return e === 'prism' ? '#ff9c27' : ELEMENTS[e] ? ELEMENTS[e].color : '#888'; }
function brandChip(b) { const C = BRANDS[b].col; return `<span class="brand-chip" style="background:${C.main};color:${C.main === '#ebe6d8' || C.main === '#f07c1e' ? '#1a1a1a' : '#fff'};border:1px solid ${C.acc}">${esc(BRANDS[b].name)}</span>`; }

// ---------------- stat rows + comparisons (green better / red worse) ----------------
// [label, format(S), number(S), direction (+1 higher is better), mode]
function statRows(S, N) {
  const rows = [
    ['Damage', s => fmtNum(s.dmg) + (s.pellets > 1 ? ' ×' + s.pellets : ''), s => s.dmg * s.pellets, 1],
    ['Fire rate', s => s.rate.toFixed(2) + '/s', s => s.rate, 1],
    ['Magazine', s => s.fx.infinite ? '∞' : String(s.mag), s => s.fx.infinite ? 999 : s.mag, 1],
    ['Reload time', s => s.reload.toFixed(2) + 's', s => s.reload, -1],
    ['Accuracy', s => String(s.acc), s => s.acc, 1],
    ['Crit chance', s => pct(s.crit), s => s.crit, 1, 'pts'],
    ['Crit damage', s => '×' + s.critDmg.toFixed(2), s => s.critDmg, 1],
    ['Element', s => s.elem ? elemName(s.elem) + (s.elemChance ? ' ' + pct(s.elemChance) : '') : 'None', s => s.elemChance * s.elemDmg, 1, 'elem'],
  ];
  if (S.splash || (N && N.splash)) rows.push(['Blast radius', s => String(Math.round(s.splash)), s => s.splash, 1]);
  if (S.pierce || (N && N.pierce)) rows.push(['Pierce', s => String(s.pierce), s => s.pierce, 1]);
  if (S.move || (N && N.move)) rows.push(['Move speed', s => (s.move >= 0 ? '+' : '') + pct(s.move), s => s.move, 1, 'pts']);
  rows.push(['Est. DPS', s => fmtNum(s.dps), s => s.dps, 1]);
  return rows;
}
function deltaSpan(row, A, B) { // A = current, B = candidate
  const [k, , num, dir, mode] = row, a = num(A), b = num(B);
  if (mode === 'elem' && A.elem !== B.elem) return `<span class="d ${b >= a ? 'up' : 'down'}">${esc(elemName(B.elem))}</span>`;
  if (Math.abs(b - a) < 1e-6) return '';
  const better = (b - a) * dir > 0;
  let t;
  if (mode === 'pts') t = (b > a ? '+' : '−') + Math.round(Math.abs(b - a) * 100) + ' pts';
  else if (a === 0) t = '+' + (b < 10 ? b.toFixed(2) : Math.round(b));
  else t = (b > a ? '+' : '−') + Math.round(Math.abs(b / a - 1) * 100) + '%';
  return `<span class="d ${better ? 'up' : 'down'}">${better ? '▲' : '▼'} ${esc(t)}</span>`;
}
function sheetHTML(A, B) { // shows B's values with deltas vs A (B may be null)
  return statRows(A, B).map(r => `<span class="k">${r[0]}</span><span class="v">${esc(r[1](B || A))}</span>${(B && deltaSpan(r, A, B)) || '<span class="d"></span>'}`).join('');
}
function compareHTML(g, base) {
  return `<div class="cmp-head">Compared to <b style="color:${RAR[gunRarity(base)].color}">${esc(gunName(base))}</b></div><div class="sheet cmp">${sheetHTML(stats(base), stats(g))}</div>`;
}
function partCompareHTML(p, g) {
  if (!g) return '';
  const ok = canInstall(g, p);
  if (!ok.ok) return `<div class="cmp-head">Doesn't fit your <b>${esc(gunName(g))}</b>: ${esc(ok.why)}</div>`;
  const A = stats(g), B = previewInstall(g, p);
  const rows = statRows(A, B).map(r => [r, deltaSpan(r, A, B)]).filter(x => x[1]);
  const cur = g.parts[p.slot];
  return `<div class="cmp-head">On your <b style="color:${RAR[gunRarity(g)].color}">${esc(gunName(g))}</b>${cur ? ' (replacing ' + esc(partName(cur)) + ')' : ''}${p.brand === g.brand ? ' · <span class="g">factory fit ×1.25</span>' : ''}</div>
    <div class="sheet cmp">${rows.length ? rows.map(([r, d]) => `<span class="k">${r[0]}</span><span class="v">${esc(r[1](B))}</span>${d}`).join('') : '<span class="k">No stat change</span><span></span><span></span>'}</div>`;
}

// ---------------- cards ----------------
function modsHTML(p) {
  const li = Object.entries(p.mods).filter(([k, v]) => v).map(([k, v]) => `<li class="${modGood(k, v) ? 'good' : 'bad'}">${esc(fmtMod(k, v))}</li>`).join('');
  return `<ul class="c-mods">${li}</ul>`;
}
function partExtra(p) {
  let h = '';
  if (p.leg) { const L = LEG[p.leg]; h += `<div class="c-red">${esc(L.desc)}</div><div class="c-flav">“${esc(L.flavor)}”</div>`; }
  if (p.cursed) h += `<div class="c-red cursed">${esc(CURSES[p.curse].desc)}</div><div class="c-fit">${esc(CURSE_SHIFTS[p.shift || 'time'].name)}: the numbers above reshuffle ${esc(CURSE_SHIFTS[p.shift || 'time'].txt)}. ${esc(curseRangeText(p))}.</div><div class="c-curse">Once bolted to a gun, it never comes off.</div>`;
  if (p.special && SPECIAL_DESC[p.special]) h += `<div class="c-red">${esc(SPECIAL_DESC[p.special])}</div>`;
  if (p.slot === 'accessory' && p.prefix) h += `<div class="c-fit">Gives the gun the <b>${esc(p.prefix)}</b> prefix</div>`;
  if (p.slot === 'element' && p.elem && p.elem !== 'prism') h += `<div class="c-fit" style="color:${elemCol(p.elem)}">${esc(ELEMENTS[p.elem].desc)}</div>`;
  return h;
}
function partCard(p, o = {}) {
  const r = p.rarity;
  return `<div class="card r${r}"><div class="c-name" style="color:${RAR[r].color}">${esc(partName(p))}</div>
  <div class="c-sub">${RAR[r].name} · ${esc(partSub(p))}</div>
  <img class="c-img" style="max-width:150px" src="${partImage(p, 150, 90)}" alt="">
  ${modsHTML(p)}${partExtra(p)}
  ${p.cursed ? '' : `<div class="c-fit">Factory fit on ${esc(BRANDS[p.brand].name)} guns: bonuses ×1.25</div>`}${o.note ? `<div class="c-fit">${esc(o.note)}</div>` : ''}${o.cmp ? partCompareHTML(p, o.cmp) : ''}</div>`;
}
function statGrid(S) {
  const cells = [['DMG', fmtNum(S.dmg) + (S.pellets > 1 ? '×' + S.pellets : '')], ['RATE', S.rate.toFixed(1)], ['MAG', S.mag], ['RELOAD', S.reload.toFixed(1) + 's'], ['ACC', S.acc], ['CRIT', pct(S.crit)]];
  if (S.elem) cells.push(['ELEM', S.elem === 'explosive' ? 'Boom' : pct(S.elemChance)]);
  cells.push(['DPS', fmtNum(S.dps)]);
  return `<div class="c-stats">${cells.map(c => `<div><span>${c[0]}</span><b>${esc(c[1])}</b></div>`).join('')}</div>`;
}
// brand colors brightened enough to read on dark panels
function brandUiCol(id) { const c = BRANDS[id].col.main, n = parseInt(c.slice(1), 16), r = n >> 16, g = n >> 8 & 255, b = n & 255, L = .3 * r + .59 * g + .11 * b; if (L > 110) return c; const k = 110 / Math.max(20, L); return '#' + [r, g, b].map(v => Math.min(255, Math.round(v * k + 30)).toString(16).padStart(2, '0')).join(''); }
// "Rare: 4 of its 6 parts are Rare" — the gun's rarity always comes from its parts
function rarityWhy(g) {
  const c = gunRarityCounts(g), r = gunRarity(g), n = c.reduce((a, b) => a + b, 0);
  if (!n) return 'No parts: Common';
  if (r === 5) return `<b style="color:${RAR[5].color}">Cursed</b>: a cursed part is bolted on`;
  if (r === 4) return `<b style="color:${RAR[4].color}">Legendary</b>: it carries a legendary part`;
  return `Rarity from its parts: ${[3, 2, 1, 0].filter(k => c[k]).map(k => `<span style="color:${RAR[k].color}">${c[k]} ${RAR[k].name}</span>`).join(' · ')}`;
}
function pipsHTML(n, tot) { let h = '<span class="pips">'; for (let i = 0; i < tot; i++) h += `<i class="${i < n ? 'on' : ''}"></i>`; return h + '</span>'; }
const SYN_ICON = '<svg class="synico" viewBox="0 0 16 16" aria-hidden="true"><path d="M6.6 9.4l2.8-2.8M7.2 4.6l1.1-1.1a2.6 2.6 0 013.7 3.7L10.9 8.3M8.8 11.4l-1.1 1.1a2.6 2.6 0 01-3.7-3.7L5.1 7.7" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/></svg>';
// synergy names on a gun: undiscovered ones stay secret until the gun is yours
function synNames(g) { const f = synFound(); return (stats(g).synList || []).map(id => f.has(id) ? SYN_BY[id].name : '???'); }
function gunCard(g, o = {}) {
  const S = stats(g), r = gunRarity(g), B = BRANDS[g.brand];
  const tierName = S.tier ? B.tiers[S.tier - 1][0] : 'no set bonus';
  const elemLine = S.elem ? `<div class="c-fit">Element: <b style="color:${elemCol(S.elem)}">${esc(elemName(S.elem))}</b></div>` : '';
  const parts = o.parts ? `<div class="c-fit">${gunSlots(g).map(s => g.parts[s] ? `<span style="color:${RAR[g.parts[s].rarity].color}">${esc(g.parts[s].name)}</span>` : '').filter(Boolean).join(' · ')}</div>` : '';
  return `<div class="card r${r}"><div class="c-name" style="color:${RAR[r].color}">${esc(gunName(g))}</div>
  <div class="c-sub">${lvlTag(g)} · ${RAR[r].name} ${esc(B.name)} ${esc(TYPES[g.type].name)}</div>
  <img class="c-img" src="${gunImage(g, 260, 120)}" alt="">
  ${o.cmp && o.cmp !== g ? compareHTML(g, o.cmp) : statGrid(S)}${elemLine}
  <div class="c-fit">Factory fit ${S.matched}/${S.nslots}${pipsHTML(S.matched, S.nslots)} · ${esc(tierName)}</div><div class="c-fit rwhy">${rarityWhy(g)}</div>${(S.synList || []).length ? `<div class="c-syn">${SYN_ICON} Synergy: ${synNames(g).map(esc).join(', ')}</div>` : ''}${parts}
  <div class="c-red">${esc(B.gimmick)}</div>${o.note ? `<div class="c-fit">${esc(o.note)}</div>` : ''}</div>`;
}
function itemCard(it, o) { return it.kind === 'gun' ? gunCard(it, o) : partCard(it, o); }

// ---------------- UI object ----------------
// messages and pops are for the player at this keyboard: another player's pickups and purchases stay quiet here
function mine() { return typeof ME === 'undefined' || !ME || P === ME; }
const UI = {
  dirty: true, slotSig: '', txt: {}, el: {}, frame: 0, inspected: null, 
  bench: { mode: 'shop', sel: null, filter: 'all', hover: null, hoverSlot: null, market: [], confirm: null, rerolls: 0, tab: 'bench', showAttached: true, pending: null },

  init() {
    for (const id of ['shBar', 'hpBar', 'bossHp', 'bossSh']) this.el[id] = $(id);
    $('btnStart').onclick = () => { AU.init(); AU.click(); this.showStarter(); };
    $('btnHow').onclick = () => { AU.init(); this.showHow(); };
    $('btnHow2').onclick = () => this.showHow();
    $('btnResume').onclick = () => this.resume();
    $('btnQuit').onclick = () => { $('pause').classList.add('hidden'); this.showTitle(); };
    $('vol').oninput = e => AU.setVol(+e.target.value);
    document.querySelectorAll('[data-close]').forEach(b => b.onclick = () => $(b.dataset.close).classList.add('hidden'));
    document.querySelectorAll('[data-dev]').forEach(b => b.onclick = () => this.dev(b.dataset.dev));
    $('brandTable').innerHTML = BRAND_IDS.map(id => {
      const B = BRANDS[id];
      return `<div class="brand-row"><div class="sw" style="background:linear-gradient(${B.col.main},${B.col.acc})"></div><div>
        <div class="bn">${esc(B.name)} <span class="bm">“${esc(B.motto)}”</span></div>
        <div class="bg">${esc(B.gimmick)}</div>
        <div class="bt">Makes: ${B.types.map(t => TYPES[t].name).join(', ')}</div>
        <div class="bt">Set bonus: ${B.tiers.map((t, i) => `<b>${['2', '4', 'All'][i]}</b> ${esc(t[0])} (${esc(t[1])})`).join(' · ')}</div></div></div>`;
    }).join('');
    $('enemyTable').innerHTML = Object.keys(ENEMIES).map(id => `<div class="en-row"><div><span class="sw" style="background:${ENEMIES[id].col}"></span><b>${esc(ENEMIES[id].name)}</b><div class="ht">${esc(ENEMY_NOTES[id][0])}</div></div><div>${esc(ENEMY_NOTES[id][1])}</div></div>`).join('')
      + `<p style="margin:10px 0 4px">Elites wear a colored ring and resist one element (it does 25% damage and never procs):</p>`
      + AFFIX_IDS.map(k => `<div class="en-row"><div><span class="sw" style="background:${AFFIXES[k].col}"></span><b>${esc(AFFIXES[k].name)}</b></div><div>${esc(AFFIXES[k].desc)}</div></div>`).join('');
    // workbench delegation
    const bench = $('bench');
    bench.addEventListener('click', e => this.benchClick(e));
    bench.addEventListener('mouseover', e => this.benchHover(e, true));
    bench.addEventListener('mouseout', e => this.benchHover(e, false));
    const PT = 'application/x-igp-part', GT = 'application/x-igp-gun';
    bench.addEventListener('dragstart', e => {
      $('tip').classList.add('hidden');
      const pe = e.target.closest('.bpart'), ge = e.target.closest('.rgun[data-id]');
      if (pe) {
        e.dataTransfer.setData(PT, pe.dataset.id); e.dataTransfer.setData('text/plain', 'part ' + pe.dataset.id); pe.classList.add('dragging'); this.dragging = 'part';
        const p = this.findItem(+pe.dataset.id); bench.querySelectorAll('.ps').forEach(t => { if (p && t.dataset.slot === p.slot && canInstall(this.bench.sel, p).ok) t.classList.add('target'); });
      } else if (ge) {
        e.dataTransfer.setData(GT, ge.dataset.id); e.dataTransfer.setData('text/plain', 'gun ' + ge.dataset.id); e.dataTransfer.effectAllowed = 'move';
        ge.classList.add('dragging'); this.dragging = 'gun'; bench.classList.add('gundrag');
      }
    });
    bench.addEventListener('dragend', () => { this.dragging = null; bench.classList.remove('gundrag'); bench.querySelectorAll('.target,.dragging,.over').forEach(t => t.classList.remove('target', 'dragging', 'over')); });
    const dropTarget = (e) => {
      const ty = e.dataTransfer.types;
      if (ty.includes(PT)) return e.target.closest('.ps');
      if (ty.includes(GT)) return e.target.closest('[data-lslot]') || e.target.closest('.stashzone') || e.target.closest('.lockzone');
      return null;
    };
    bench.addEventListener('dragover', e => {
      const t = dropTarget(e); if (!t) return; e.preventDefault(); e.dataTransfer.dropEffect = 'move';
      if (!t.classList.contains('over')) { bench.querySelectorAll('.over').forEach(x => x.classList.remove('over')); t.classList.add('over'); }
    });
    bench.addEventListener('drop', e => {
      const t = dropTarget(e); if (!t) return; e.preventDefault();
      if (e.dataTransfer.types.includes(PT)) { const p = this.findItem(+e.dataTransfer.getData(PT)); if (p && p.slot === t.dataset.slot) { this.bench.pending = null; this.planPart(p, 'slot:' + p.slot); this.dragging = null; this.renderBench(); } return; }
      const g = this.findItem(+e.dataTransfer.getData(GT)); if (!g) return;
      if (t.dataset.lslot != null) this.moveGun(g, { slot: +t.dataset.lslot }); else if (t.classList.contains('lockzone')) this.moveGun(g, { lock: true }); else this.moveGun(g, { stash: true });
      this.dragging = null; this.renderBench();
    });
    $('over').addEventListener('click', e => { const a = e.target.closest('[data-act2]'); if (!a) return; const k = a.dataset.act2; if (k === 'endless') { G.endless = true; G.state = 'play'; this.showScreen(null); $('hud').classList.remove('hidden'); this.toast('Endless mode: loot up and take the portal to the Hideout.', 'tip', 6000); } else if (k === 'again') this.showStarter(); else this.showTitle(); });
    // tooltips
    document.addEventListener('mousemove', e => { if (!$('tip').classList.contains('hidden')) this.placeTip(e.clientX, e.clientY); });
  },

  placeTip(mx, my) { const t = $('tip'), w = 330, h = t.offsetHeight; let x = mx + 18, y = my + 14; if (x + w > innerWidth) x = mx - w - 12; if (y + h > innerHeight) y = Math.max(8, innerHeight - h - 8); t.style.left = x + 'px'; t.style.top = y + 'px'; },
  showScreen(id) {
    document.querySelectorAll('.goldpop').forEach(e => e.remove());
    for (const s of ['title', 'starter', 'how', 'pause', 'bench', 'over']) $(s).classList.toggle('hidden', s !== id);
    document.body.classList.toggle('inshop', id === 'bench');
  },
  showTitle() { G.state = 'title'; this.showScreen('title'); $('hud').classList.add('hidden'); TitleGun.start(); },
  showHow() { $('how').classList.remove('hidden'); },
  showStarter() {
    G.state = 'starter'; this.showScreen('starter'); TitleGun.stop();
    const types = ['pistol', 'smg', 'shotgun', 'ar'].sort(() => rnd() - .5).slice(0, 3);
    const used = [];
    this.starters = types.map((t, i) => {
      const brands = BRAND_IDS.filter(b => BRANDS[b].types.includes(t) && !used.includes(b));
      const b = pick(brands); used.push(b);
      return makeGun({ type: t, brand: b, rarity: i === 0 ? 1 : 0, level: 1, matchChance: .6 });
    });
    $('starterRow').innerHTML = this.starters.map((g, i) => `<div data-i="${i}" tabindex="0">${gunCard(g)}</div>`).join('');
    $('starterRow').querySelectorAll('[data-i]').forEach(el => {
      const go = () => { AU.click(); this.startRun(this.starters[+el.dataset.i]); };
      el.querySelector('.card').onclick = go; el.onkeydown = e => { if (e.key === 'Enter') go(); };
    });
  },
  startRun(g) { this.showScreen(null); $('hud').classList.remove('hidden'); newRun(g); this.dirty = true; },
  pause() { if (G.state !== 'play') return; G.state = 'paused'; $('pause').querySelector('h2').textContent = G.players.length > 1 ? 'Menu' : 'Paused'; $('pause').classList.remove('hidden'); }, // co-op: the game goes on
  // co-op: you got hit while in a menu
  menuHit() { document.body.classList.remove('menuhit'); void document.body.offsetWidth; document.body.classList.add('menuhit'); clearTimeout(this.mhT); this.mhT = setTimeout(() => document.body.classList.remove('menuhit'), 450); },
  closeMenus() { if (G.state === 'inv') this.closeInv(); else if (G.state === 'shop') this.closeStation(); else if (G.state === 'paused') this.resume(); },
  resume() { $('pause').classList.add('hidden'); $('how').classList.add('hidden'); if (G.state === 'paused') G.state = 'play'; },
  dev(a) {
    if (!P) return;
    if (a === 'gold') G.gold += 500;
    if (a === 'loot') { for (let i = 0; i < 6; i++) dropLoot(makePart({ luck: 1 }), P.x, P.y, 1.4); for (let i = 0; i < 2; i++) dropLoot(makeGun({ level: itemLevel(), luck: 1 }), P.x, P.y, 1.4); }
    if (a === 'legend') dropLoot(rnd() < .5 ? makePart({ rarity: 4, noCursed: true }) : makeGun({ rarity: 4, level: itemLevel() }), P.x, P.y, 1.2);
    if (a === 'cursed') dropLoot(makePart({ rarity: 5 }), P.x, P.y, 1.2);
    if (a === 'missions' && !G.hub && G.state !== 'over') devMissions();
    if (a === 'bot') addBot();
    if (a === 'reveal' && G.fog) { G.fog.fill(1); if (G.portal) G.portal.found = true; for (const m of G.missions) m.found = true; }
    if (a === 'boss' && G.portal.state === 'idle') summonBoss();
    if (a === 'kill') for (const e of G.enemies) if (!e.boss && !e.nest) killEnemy(e);
    if (a === 'god') { G.god = !G.god; this.toast('God mode ' + (G.god ? 'ON' : 'OFF')); }
    if (a === 'wanted' && G.wanted && !G.wanted.e && !G.wanted.done) { G.wanted.called = true; G.wanted.spawnT = 0; const m = G.missions.find(q => q.type === 'bounty'); if (m) { m.found = true; m.state = 'called'; } updateWanted(); }
    if (a === 'stage') { $('pause').classList.add('hidden'); G.stage++; startStage(); return; }
    if (a === 'gems') { G.gems += 10; this.toast('+10 gems'); }
    if (a === 'shop') { $('pause').classList.add('hidden'); G.enemies = []; G.boss = null; G.portal.state = 'open'; G.state = 'play'; enterPortal(); return; }
    this.resume();
  },

  banner(t, s, danger) {
    const b = $('banner'); b.querySelector('.bn-t').textContent = t; b.querySelector('.bn-s').textContent = s || '';
    b.classList.remove('show', 'danger'); void b.offsetWidth; b.classList.add('show'); if (danger) b.classList.add('danger');
  },
  addToast(el, dur = 4200) {
    const box = $('toasts'); box.prepend(el);
    while (box.children.length > 5) box.lastChild.remove();
    setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 400); }, dur);
  },
  toast(msg, kind, dur) { if (!mine()) return; const el = document.createElement('div'); el.className = 'toast ' + (kind || ''); el.innerHTML = `<div class="tn">${esc(msg)}</div>`; this.addToast(el, dur); },
  lootToast(it, note) {
    if (!mine()) return;
    const r = itemRarity(it), el = document.createElement('div'); el.className = 'toast'; el.style.borderLeftColor = RAR[r].color;
    const name = it.kind === 'gun' ? gunName(it) : partName(it);
    const kind = it.kind === 'gun' ? BRANDS[it.brand].name + ' ' + TYPES[it.type].name : SLOT_NAMES[it.slot];
    el.innerHTML = `<img src="${it.kind === 'gun' ? gunImage(it, 112, 56) : partImage(it, 84, 56)}" alt=""><div><div class="tn" style="color:${RAR[r].color}">${esc(name)}</div><div class="tx">${RAR[r].name} ${esc(kind)} · ${esc(note)}</div></div>`;
    this.addToast(el); this.dirty = true;
  },
  inspect(it, gun) {
    const key = it ? it.id + ':' + (gun ? gun.id + ':' + gun.ver + ':' + G.loadout.indexOf(gun) : '') : '';
    if (key === this.inspected) return; this.inspected = key;
    const el = $('inspect');
    if (!it) { el.classList.add('hidden'); return; }
    el.innerHTML = itemCard(it, { cmp: gun }); el.classList.remove('hidden');
  },

  // ---------------- HUD ----------------
  // v18: the strip scrolls with the difficulty coeff (90 px per tier, a notch per enemy level). A new stage multiplies it
  // by 1.15, so on arrival the strip slides forward over a second or so and says by how much.
  diffStrip(d) {
    const rail = $('diffRail'); if (!rail) return;
    if (!rail.firstChild) { let h = '', lo = 1; for (const [hi, , col] of DIFFS) { h += `<i style="left:${(lo - 1) * DS_PX}px;width:${(hi - lo) * DS_PX}px;--c:${col}"></i>`; lo = hi; } rail.innerHTML = h; }
    const now = performance.now(), dt = Math.min(.1, (now - (this.dsT || now)) / 1000); this.dsT = now;
    let s = this.dShow;
    if (s == null || d < s - .001 || G.hub) s = d;
    else if (d - s > .02) {
      if (!this.dJump) { this.dJump = true; const j = $('diffJump'); j.textContent = '+' + Math.round((d / s - 1) * 100) + '%'; j.classList.remove('on'); void j.offsetWidth; j.classList.add('on'); $('diffStrip').classList.add('jump'); }
      s += Math.max(.004, (d - s) * Math.min(1, dt * 2.2));
      if (s > d) s = d;
    } else s = d;
    if (s === d && this.dJump) { this.dJump = false; $('diffStrip').classList.remove('jump'); }
    this.dShow = s;
    rail.style.transform = `translateX(${(DS_MARK - (s - 1) * DS_PX).toFixed(1)}px)`;
  },
  st(id, v) { if (this.txt[id] !== v) { this.txt[id] = v; $(id).textContent = v; } },
  sb(id, k) { this.el[id].style.transform = 'scaleX(' + clamp(k, 0, 1).toFixed(3) + ')'; },
  hud() {
    const show = G.state === 'play' || G.state === 'paused';
    $('hud').classList.toggle('hidden', !show);
    if (!show || !P) return;
    this.frame++;
    $('classicBars').classList.toggle('hidden', G.hearts); $('hearts').classList.toggle('hidden', !G.hearts);
    if (G.hearts) {
      const sig = P.hearts + '/' + P.maxHearts + '/' + P.armor;
      if (sig !== this.heartSig) { const hit = this.heartSig && P.hearts < +this.heartSig.split('/')[0]; this.heartSig = sig; const el = $('hearts'); el.innerHTML = heartsHTML(); if (hit) { el.classList.remove('hit'); void el.offsetWidth; el.classList.add('hit'); } }
    } else {
      this.sb('shBar', P.shield / P.maxShield); this.st('shTxt', Math.ceil(P.shield) + ' / ' + P.maxShield);
      this.sb('hpBar', P.hp / P.maxHp); this.st('hpTxt', Math.ceil(P.hp) + ' / ' + P.maxHp);
    }
    if (G.hub) this.st('stageTxt', 'The Hideout · next up: stage ' + (G.stage + 1)); else this.st('stageTxt', (G.endless || G.stage > FINAL_STAGE ? 'Stage ' + G.stage + ' · endless' : 'Stage ' + G.stage + '/' + FINAL_STAGE) + ' · ' + G.biome.name);
    this.st('wantedTxt', '');
    const ml = missionLines(), mh = ml.length ? '<h4>Missions <small>optional</small></h4>' + ml.map(l => `<div class="ms ${l.done ? 'done' : ''}" style="--mc:${l.col}"><i></i>${esc(l.t)}</div>`).join('') : '';
    if (mh !== this.mhLast) { this.mhLast = mh; $('missions').innerHTML = mh; $('missions').classList.toggle('hidden', !mh); }
    const th = teamHTML(); // co-op: your teammates, their hearts, down or out
    if (th !== this.thLast) { this.thLast = th; $('team').innerHTML = th; $('team').classList.toggle('hidden', !th); }
    this.st('timerTxt', mmss(G.runTime));
    const d = diffNow(); let i = 0; while (d > DIFFS[i][0]) i++;
    const lo = i ? DIFFS[i - 1][0] : 1;
    this.st('diffTxt', 'Enemy Lv ' + enemyLevel() + ' · ' + DIFFS[i][1]); $('diffTxt').style.color = DIFFS[i][2];
    this.st('capsTxt', 'Stash ' + G.stash.length + '/' + G.stashCap + ' · Parts ' + G.bin.length + '/' + G.binCap);
    this.diffStrip(d);
    const b = G.boss && !G.boss.dead ? G.boss : null;
    $('bossBox').classList.toggle('hidden', !b);
    if (b) { this.st('bossName', b.D.name); this.sb('bossHp', b.hp / b.maxHp); this.el.bossHp.classList.toggle('armor', b.hpType === 'armor'); this.sb('bossSh', b.maxShield ? b.shield / b.maxShield : 0);
      this.st('bossFlaw', G.hearts ? (G.bossHit ? 'Hit taken · no heart container' : 'Flawless so far · heart container on the line') : ''); $('bossFlaw').classList.toggle('lost', !!G.bossHit); }
    this.st('goldTxt', String(G.gold)); this.st('gemTxt', String(G.gems || 0)); $('mini').style.display = G.hub ? 'none' : '';
    const g = curGun();
    if (g) {
      const S = stats(g), r = gunRarity(g);
      this.st('gunName', gunName(g)); $('gunName').style.color = RAR[r].color;
      const behind = itemLevel() - g.level;
      this.st('gunSub', 'Lv ' + g.level + ' ' + BRANDS[g.brand].name + ' ' + TYPES[g.type].name + (S.elem ? ' · ' + elemName(S.elem) : '') + (behind >= 3 ? ' · ' + behind + ' levels behind' : ''));
      $('gunSub').style.color = behind >= 3 ? '#ff7a5a' : '';
      const og = offhandGun();
      this.st('gunSyn', 'Factory fit ' + S.matched + '/' + S.nslots + (S.tier ? ' · ' + BRANDS[g.brand].tiers[S.tier - 1][0] : '') + ((S.synList || []).length ? ' · ' + synNames(g).join(' · ') : '') + (og ? ' · Off-hand: ' + gunName(og) + ' ' + (og.reloadT > 0 ? '(reloading)' : Math.max(0, og.ammo == null ? stats(og).mag : og.ammo) + '/' + stats(og).mag) : ''));
      this.st('ammoTxt', g.reloadT > 0 ? '—' : S.fx.infinite ? '∞' : String(Math.max(0, g.ammo)));
      if (G.limitedAmmo && !S.fx.infinite) { const res = G.ammo[g.type]; this.st('magTxt', '/' + res); $('magTxt').style.color = res < G.ammoMax[g.type] * .15 ? '#ff7a5a' : ''; }
      else { this.st('magTxt', '/' + S.mag); $('magTxt').style.color = ''; }
    }
    const sig = G.loadout.map(x => x ? x.id + ':' + x.ver : '-').join(',') + '|' + G.cur;
    if (sig !== this.slotSig) {
      this.slotSig = sig;
      $('slots').innerHTML = G.loadout.map((x, i) => `<div class="slot ${i === G.cur ? 'on' : ''}"><span class="k">${i + 1}</span>${x ? `<img src="${gunImage(x, 160, 76)}" alt=""><div class="rb" style="background:${RAR[gunRarity(x)].color}"></div>` : ''}</div>`).join('');
    }
    if (this.frame % 6 === 0) this.minimap();
  },
  // the minimap only shows what you've explored (fog of war); the portal appears once you've found it
  minimap() {
    const c = $('mini'), x = c.getContext('2d'), M = c.width, s = M / WORLD;
    x.fillStyle = '#050607'; x.fillRect(0, 0, M, M);
    if (G.fog) { const n = G.fogN, cs = FOG_CELL * s; x.fillStyle = '#272b31'; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) if (G.fog[j * n + i]) x.fillRect(i * cs, j * cs, cs + .6, cs + .6); }
    x.fillStyle = '#3a3e46'; for (const o of G.obstacles) if (seen(o.x, o.y) && !o.breakable) x.fillRect(o.x * s - 1.5, o.y * s - 1.5, 3, 3);
    for (const b of G.blds) if (seen(b.x + b.w / 2, b.y + b.h / 2) || seen(b.x, b.y) || seen(b.x + b.w, b.y + b.h)) { x.fillStyle = '#4a4236'; x.fillRect(b.x * s, b.y * s, b.w * s, b.h * s); x.strokeStyle = '#8a8070'; x.lineWidth = 1; x.strokeRect(b.x * s, b.y * s, b.w * s, b.h * s); }
    for (const o of G.obstacles) if (o.breakable && seen(o.x, o.y)) { x.fillStyle = o.kind === 'bammo' ? '#e8d27a' : '#ff6a7a'; x.fillRect(o.x * s - 1.5, o.y * s - 1.5, 3, 3); }
    for (const ch of G.chests) if (seen(ch.x, ch.y)) { x.fillStyle = ch.open ? '#3a3a3a' : '#f3c544'; x.fillRect(ch.x * s - 2.5, ch.y * s - 2.5, 5, 5); }
    for (const L of G.loot) { if (!canTake(L, ME)) continue; x.fillStyle = RAR[itemRarity(L.item)].color; x.fillRect(L.x * s - 1.5, L.y * s - 1.5, 3, 3); }
    x.fillStyle = '#e54b3c99'; for (const e of G.enemies) if (!e.boss && !e.nest && dist2(e.x, e.y, P.x, P.y) < 900 * 900) x.fillRect(e.x * s, e.y * s, 2, 2);
    for (const m of G.missions || []) if (m.found && m.drives) for (const d of m.drives) if (!d.got) { x.fillStyle = '#7dff9a'; x.strokeStyle = '#000'; x.lineWidth = 1; x.fillRect(d.x * s - 2.5, d.y * s - 2.5, 5, 5); x.strokeRect(d.x * s - 2.5, d.y * s - 2.5, 5, 5); }
    for (const m of G.missions || []) if (m.found) { const I = MISSION_INFO[m.type]; x.fillStyle = m.state === 'done' || m.state === 'lost' ? '#5a6a5a' : I.col; x.strokeStyle = '#000'; x.lineWidth = 1; x.beginPath(); x.moveTo(m.x * s, m.y * s - 5); x.lineTo(m.x * s + 5, m.y * s); x.lineTo(m.x * s, m.y * s + 5); x.lineTo(m.x * s - 5, m.y * s); x.closePath(); x.fill(); x.stroke(); }
    const p = G.portal;
    if (p.found || p.state !== 'idle') { x.fillStyle = p.state === 'open' ? '#5ff2ff' : p.state === 'boss' ? '#ff3b2f' : '#a86bff'; x.beginPath(); x.arc(p.x * s, p.y * s, 5, 0, 7); x.fill(); x.strokeStyle = '#000'; x.stroke(); }
    if (G.boss && !G.boss.dead) { x.fillStyle = '#ff3b2f'; x.beginPath(); x.arc(G.boss.x * s, G.boss.y * s, 4, 0, 7); x.fill(); }
    const we = G.wanted && G.wanted.e; if (we && !we.dead) { x.fillStyle = '#ffcf3a'; x.strokeStyle = '#000'; x.lineWidth = 1; x.beginPath(); x.moveTo(we.x * s - 5, we.y * s + 3); x.lineTo(we.x * s - 5, we.y * s - 3); x.lineTo(we.x * s - 2, we.y * s); x.lineTo(we.x * s, we.y * s - 4); x.lineTo(we.x * s + 2, we.y * s); x.lineTo(we.x * s + 5, we.y * s - 3); x.lineTo(we.x * s + 5, we.y * s + 3); x.closePath(); x.fill(); x.stroke(); }
    x.strokeStyle = '#ffffff55'; x.strokeRect((G.cam.x - VW / 2 / ZOOM) * s, (G.cam.y - VH / 2 / ZOOM) * s, VW / ZOOM * s, VH / ZOOM * s);
    for (const q of G.players) if (q !== P && !q.out) { x.fillStyle = q.down ? '#ff5a3a' : q.col; x.strokeStyle = '#000'; x.lineWidth = 1; x.beginPath(); x.arc(q.x * s, q.y * s, 3, 0, 7); x.fill(); x.stroke(); } // teammates
    x.fillStyle = '#fff'; x.beginPath(); x.arc(P.x * s, P.y * s, 3, 0, 7); x.fill();
  },

  // ---------------- game over ----------------
  gameOver() {
    $('hud').classList.add('hidden'); $('toasts').innerHTML = '';
    let best = null, bd = -1;
    for (const g of [...G.loadout, ...G.stash]) if (g && stats(g).dps > bd) { bd = stats(g).dps; best = g; }
    const rows = [['Stage reached', G.stage], ['Time', mmss(G.runTime)], ['Kills', G.stats.kills], ['Damage dealt', fmtNum(G.stats.dmg)], ['Gold collected', G.stats.gold], ['Crates opened', G.stats.chests], ['Parts found', G.stats.parts], ['Guns found', G.stats.guns], ['Bosses killed', G.stats.bosses], ['Bounties collected', G.stats.bounties || 0], ['Enemy level reached', enemyLevel()]];
    $('overBody').innerHTML = `<h2>${G.won ? 'Run over, but you won' : 'Run over'}</h2><p class="lead">Taken down on stage ${G.stage} in ${esc(G.biome.name)} after ${mmss(G.runTime)}.</p>
      <div class="over-grid"><div class="ostats">${rows.map(r => `<span>${r[0]}</span><b>${r[1]}</b>`).join('')}</div>
      <div>${best ? '<h3 style="margin-top:0">Best gun</h3>' + gunCard(best, { parts: true }) : ''}</div></div>
      <div style="display:flex;gap:10px;margin-top:18px;flex-wrap:wrap"><button class="btn big" data-act2="again">Run again</button><button class="btn" data-act2="title">Title screen</button></div>`;
    $('over').classList.remove('hidden');
  },

  victory() {
    $('hud').classList.add('hidden'); $('toasts').innerHTML = '';
    let best = null, bd = -1;
    for (const g of [...G.loadout, ...G.stash]) if (g && stats(g).dps > bd) { bd = stats(g).dps; best = g; }
    const rows = [['Time', mmss(G.runTime)], ['Kills', G.stats.kills], ['Damage dealt', fmtNum(G.stats.dmg)], ['Gold collected', G.stats.gold], ['Crates opened', G.stats.chests], ['Bosses killed', G.stats.bosses], ['Bounties collected', G.stats.bounties || 0], ['Enemy level reached', enemyLevel()]];
    $('overBody').innerHTML = `<h2 class="win">The city is yours</h2><p class="lead">The Kingpin is down after ${mmss(G.runTime)}. Every illegal part in town just changed owners.</p>
      <div class="over-grid"><div class="ostats">${rows.map(r => `<span>${r[0]}</span><b>${r[1]}</b>`).join('')}</div>
      <div>${best ? '<h3 style="margin-top:0">Your best gun</h3>' + gunCard(best, { parts: true }) : ''}</div></div>
      <p class="small" style="margin-top:14px">Keep going and the run turns endless: stages keep getting harder, and the Kingpin's crew comes back every ${FINAL_STAGE} stages.</p>
      <div style="display:flex;gap:10px;margin-top:10px;flex-wrap:wrap"><button class="btn big" data-act2="endless">Keep going (endless)</button><button class="btn" data-act2="again">New run</button><button class="btn" data-act2="title">Title screen</button></div>`;
    $('over').classList.remove('hidden');
  },

  // ---------------- WORKBENCH ----------------
  // a fresh visit to the hideout: new stock, new gem cards
  hubRefresh() { const B = this.bench; B.rerolls = { fparts: 0, fguns: 0 }; B.gemBuys = 0; this.genMarket(); },
  openStation(kind) {
    if (!STORES[kind]) { if (G.state === 'shop') this.closeStation(); return this.openInv(); } // the old Chop Shop: rebuilding happens in the Hideout inventory now
    const B = this.bench, S = STORES[kind];
    G.state = 'shop'; B.mode = 'shop'; B.store = kind; B.tab = S.tabs[0][0]; B.sel = curGun() || G.loadout.find(Boolean); B.filter = this.binDefault || null; B.hover = null; B.pending = null;
    input.down = false; AU.click();
    this.showScreen('bench'); $('hud').classList.add('hidden');
    this.renderBench(); $('bench').scrollTop = 0;
  },
  closeStation() {
    this.bench.pending = null; $('tip').classList.add('hidden');
    this.showScreen(null); $('hud').classList.remove('hidden'); G.state = 'play'; input.down = false; this.dirty = true;
    if (G.quips && this.bench.store && STORES[this.bench.store].quips.length) G.quips[this.bench.store] = pick(STORES[this.bench.store].quips);
  },
  openShop(tab) { if (tab && tab !== 'bench' && STORES[tab]) this.openStation(tab); else this.openInv(); },
  // Tab: in a stage you can only swap or drop guns; in the Hideout this is where you rebuild them
  openInv() {
    if (G.state !== 'play') return;
    G.state = 'inv'; const B = this.bench; B.mode = G.hub ? 'shop' : 'field'; B.store = null; B.tab = 'bench'; B.sel = curGun(); B.filter = this.binDefault || null; B.hover = null; B.hoverRemove = null; B.pending = null;
    input.down = false; this.showScreen('bench'); $('hud').classList.add('hidden'); this.renderBench(); $('bench').scrollTop = 0;
  },
  closeInv() { if (G.state !== 'inv') return; this.bench.pending = null; $('tip').classList.add('hidden'); this.showScreen(null); $('hud').classList.remove('hidden'); G.state = 'play'; this.dirty = true; input.down = false; },
  // guns you can work on: in hand, in the stash, and (at the Hideout) in the lockup
  ownedGuns() { return [...G.loadout.filter(Boolean), ...G.stash, ...(G.hub && G.lockup ? G.lockup.guns : [])]; },
  lockRoom() { return G.hub && G.lockup && G.lockup.parts.length < G.lockup.partCap; },
  partRoom(n = 1) { return G.bin.length + n <= G.binCap || (G.hub && G.lockup && G.bin.length + G.lockup.parts.length + n <= G.binCap + G.lockup.partCap); },
  stowPart(p) { if (G.bin.length < G.binCap || !this.lockRoom()) G.bin.push(p); else G.lockup.parts.push(p); }, // bin first, then the lockup
  // the two fence stalls: Nico sells parts, Lux sells guns
  genFence(k) {
    const cs = costScale(), parts = k === 'fparts';
    this.bench[k] = Array.from({ length: parts ? 4 : 3 }, () => {
      const it = parts ? makePart({ pool: 'market', luck: luckNow() }) : makeGun({ level: itemLevel(), pool: 'market', luck: luckNow() });
      return { it, price: Math.round((parts ? 25 : 50) * [1, 1.8, 3.4, 6.5, 12, 9][itemRarity(it)] * cs), sold: false };
    });
  },
  genMarket() {
    const cs = costScale();
    this.genFence('fparts'); this.genFence('fguns');
    this.bench.supplies = G.hearts ? [
      { k: 'heart', name: 'Bandage', desc: 'Heal 1 heart', price: Math.round(40 * cs), icon: 'full' },
      { k: 'armor', name: 'Armor plate', desc: 'Blocks one hit', price: Math.round(60 * cs), icon: 'armor' },
      { k: 'container', name: 'Heart container', desc: '+1 max heart (one per visit)', price: Math.round(260 * cs), icon: 'half' },
    ] : [];
  },
  rerollCost() { return Math.round(20 * costScale()); },
  findItem(id) {
    for (const g of [...G.loadout, ...G.stash]) { if (!g) continue; if (g.id === id) return g; for (const s of SLOTS) if (g.parts[s] && g.parts[s].id === id) return g.parts[s]; }
    for (const p of G.bin) if (p.id === id) return p;
    if (G.lockup) { for (const g of G.lockup.guns) { if (g.id === id) return g; for (const s of SLOTS) if (g.parts[s] && g.parts[s].id === id) return g.parts[s]; } for (const p of G.lockup.parts) if (p.id === id) return p; }
    for (const m of [...(this.bench.fparts || []), ...(this.bench.fguns || [])]) if (m.it.id === id) return m.it;
    if (this.starters) for (const g of this.starters) if (g.id === id) return g;
    return null;
  },

  renderBench() {
    const B = this.bench, shop = B.mode === 'shop', store = G.state === 'shop' ? B.store : null, S = store ? STORES[store] : null;
    if (!B.sel || !this.ownedGuns().includes(B.sel)) B.sel = curGun() || G.loadout.find(Boolean);
    if (!store && B.tab !== 'book') B.tab = 'bench';
    synScan(); // bolting the last piece of a synergy discovers it right here
    if (B.tab === 'medic' && !G.hearts) B.tab = 'bench';
    if (B.tab === 'ammo' && !G.limitedAmmo) B.tab = 'bench';
    const keep = {}; for (const id of ['binList', 'stashList', 'lockList', 'fenceGuns', 'upList', 'bookList']) if ($(id)) keep[id] = $(id).scrollTop;
    let h = `<div class="bwrap" style="--sc:${S ? S.col : '#e2b13c'}" data-store="${store || 'inv'}"><div class="bhead">`;
    if (store) {
      h += `<div class="storehead"><img class="sh-p" src="${npcPortrait(store)}" alt=""><div class="sh-t"><h2>${esc(S.name)}</h2><div class="sh-o">${S.owner ? esc(S.owner) + ' · ' + S.role : esc(S.sub || 'Stays at the hideout')}</div></div>${G.quips && G.quips[store] ? `<div class="sh-q">“${esc(G.quips[store])}”</div>` : ''}</div>`;
      if (S.tabs.length > 1) h += `<nav class="places" role="tablist">${S.tabs.map(([k, n]) => `<button role="tab" aria-selected="${B.tab === k}" class="place ${B.tab === k ? 'on' : ''}" data-act="tab" data-t="${k}">${n}</button>`).join('')}</nav>`;
    } else h += `<button class="btn sm bookbtn ${B.tab === 'book' ? 'on' : ''}" data-act="book">${SYN_ICON} Synergy book <b>${synFound().size}/${SYN.length}</b></button><div class="btitle"><h2>Inventory</h2><span class="sub">${G.hub ? 'The Hideout' : 'Stage ' + G.stage + ' · paused'}</span></div>${G.hub ? '' : '<div class="lockbar">Parts are locked until the Hideout.</div>'}`;
    h += `<div class="spacer"></div><span class="goldtag" id="goldTag">${G.gold}g</span><span class="gemtag" id="gemTag">${GEM_ICON}${G.gems}</span>`;
    h += store ? `<button class="btn big" data-act="continue">Back to the hideout <kbd>Tab</kbd></button>` : `<button class="btn big" data-act="closeinv">${G.hub ? 'Back to the hideout' : 'Back to the fight'} <kbd>Tab</kbd></button>`;
    h += `</div>`;
    if (B.tab === 'fparts' || B.tab === 'fguns') h += this.fenceHTML(B.tab);
    else if (B.tab === 'medic') h += this.medicHTML();
    else if (B.tab === 'ammo') h += this.ammoHTML();
    else if (B.tab === 'gems') h += this.gemsHTML();
    else if (B.tab === 'lockup') h += this.lockupHTML();
    else if (B.tab === 'upcycle') h += this.upcycleHTML();
    else if (B.tab === 'book') h += this.bookHTML();
    else h += this.workbenchHTML(shop);
    h += `</div>`;
    $('bench').innerHTML = h;
    for (const id in keep) if ($(id)) $(id).scrollTop = keep[id];
    this.renderSheet(); this.renderSyn(); this.lockBottom();
    if (B.flashSlot) { const t = document.querySelector(`.ps[data-slot="${B.flashSlot}"]`); if (t) t.classList.add('flash'); B.flashSlot = null; }
    this.applyFitFx();
  },
  rackHTML(shop) {
    let h = `<div class="pane rack"><h3>Loadout</h3><div class="rack-list">`;
    G.loadout.forEach((x, i) => { h += x ? this.rgunHTML(x, i) : `<div class="rgun empty" data-lslot="${i}">Empty</div>`; });
    const full = G.stash.length >= G.stashCap;
    h += `</div><h3 class="sp">Stash <small class="${full ? 'capfull' : ''}">${G.stash.length} / ${G.stashCap}${full ? ' · full' : ''}</small></h3>`;
    h += `<div class="rack-list stashzone" id="stashList">`;
    h += G.stash.length ? G.stash.map(x => this.rgunHTML(x, -1)).join('') : `<div class="empty-note">Empty</div>`;
    h += `</div>`;
    if (G.hub && G.lockup) {
      const L = G.lockup;
      h += `<h3 class="sp">Lockup <small>${L.guns.length} / ${L.gunCap}</small></h3><div class="rack-list lockzone" id="lockList">`;
      h += L.guns.length ? L.guns.map(x => this.rgunHTML(x, -2)).join('') : `<div class="empty-note">Empty</div>`;
      h += `</div>`;
    }
    return h + `</div>`;
  },
  workbenchHTML(shop) {
    const B = this.bench, g = B.sel;
    let h = `<div class="bcols">` + this.rackHTML(shop);
    const Br = BRANDS[g.brand], r = gunRarity(g);
    const binFull = !this.partRoom();
    const filled = SLOTS.filter(s => g.parts[s] && !g.parts[s].cursed), stripFee = filled.reduce((t, s) => t + unboltFee(g.parts[s]), 0);
    const stripBtn = shop && filled.length ? `<button class="btn xs ${!this.partRoom(filled.length) ? 'warn' : ''}" data-act="strip">${!this.partRoom(filled.length) ? 'Strip all · bin too full' : 'Strip all'}</button>` : '';
    h += `<div class="table"><div class="mat"><canvas id="benchCv"></canvas>
      <div class="gtitle"><div class="c-name" style="color:${RAR[r].color}">${esc(gunName(g))}</div><div class="c-sub">${lvlTag(g)} · ${RAR[r].name} ${esc(Br.name)} ${esc(TYPES[g.type].name)}</div></div>
      <div class="gimmick">${esc(Br.gimmick)}</div><div class="actions">${stripBtn}</div>${this.pendHTML('strip')}</div>`;
    h += `<div class="slotzone">${shop && binFull ? `<div class="warnbar">Parts bin full (${G.bin.length}/${G.binCap}): you can't unbolt right now. Swapping still works. Sell a loose part, or expand the bin at Nico’s parts stall.</div>` : ''}<div class="pslots">${SLOTS.map(s => this.slotTile(g, s, shop)).join('')}</div></div>`;
    h += `<div class="tbottom"><div class="pane"><h3>Stats</h3><div id="sheet"></div></div><div class="pane syn" id="syn"></div></div></div>`;
    const entries = this.binEntries(g);
    const counts = {}; for (const e of entries) counts[e.p.slot] = (counts[e.p.slot] || 0) + 1;
    h += `<div class="pane bin"><h3>Parts bin <small class="${G.bin.length >= G.binCap ? 'capfull' : ''}">${G.bin.length} / ${G.binCap} loose${G.hub && G.lockup ? ` · lockup ${G.lockup.parts.length}/${G.lockup.partCap}` : ''}</small></h3>`;
    h += `<div class="filters">`;
    h += [['fits', 'Fits'], ...SLOTS.map(s => [s, SLOT_NAMES[s].replace(' Chip', '').replace('Accessory', 'Acc.').replace('Magazine', 'Mag')])].map(([k, n]) => `<button class="${B.filter === k ? 'on' : ''}" data-act="filter" data-f="${k}">${esc(n)}${counts[k] ? ' ' + counts[k] : ''}</button>`).join('');
    h += `</div><div class="bin-list" id="binList">`;
    let list = entries;
    if (!B.filter) list = [];
    else if (B.filter === 'fits') list = list.filter(e => canInstall(g, e.p).ok);
    else if (B.filter !== 'all') list = list.filter(e => e.p.slot === B.filter); // 'all' has no button any more (tests use it)
    // loose factory-fit parts first, then loose parts of other brands, then parts on your other guns, then what doesn't fit
    const grp = e => e.host ? 2 : !canInstall(g, e.p).ok ? 3 : e.p.brand === g.brand ? 0 : 1;
    list.forEach(e => { e.grp = grp(e); e.fit = canInstall(g, e.p).ok; });
    list.sort((a, b) => (a.grp - b.grp) || (b.fit - a.fit) || ((b.p.brand === g.brand) - (a.p.brand === g.brand)) || (b.p.rarity - a.p.rarity) || (SLOTS.indexOf(a.p.slot) - SLOTS.indexOf(b.p.slot)));
    const heads = [`${esc(BRANDS[g.brand].name)} parts · factory fit ×1.25`, 'Other brands', 'On other guns', "Doesn't fit this gun"];
    let lastG = -1;
    h += list.length ? list.map(e => { let hd = ''; if (e.grp !== lastG) { lastG = e.grp; hd = `<div class="bgroup g${e.grp}">${heads[e.grp]}<span>${list.filter(x => x.grp === e.grp).length}</span></div>`; } return hd + this.binPartHTML(e.p, g, shop, e.host, e.lock); }).join('') : `<div class="empty-note ${!B.filter ? 'pick' : ''}">${!B.filter ? (entries.length ? `Pick a part type.<span>${G.bin.length} loose${G.hub && G.lockup ? ' · ' + G.lockup.parts.length + ' in the lockup' : ''}${entries.some(e => e.host) ? ' · ' + entries.filter(e => e.host).length + ' on your other guns' : ''}</span>` : 'No loose parts yet. Strip a spare gun, or buy from Nico’s parts stall.') : entries.length ? 'Nothing here for this filter.' : 'No loose parts yet. Strip a spare gun, or buy from Nico’s parts stall.'}</div>`;
    h += `</div></div></div>`;
    return h;
  },
  binEntries(g) {
    const out = G.bin.map(p => ({ p, host: null }));
    if (G.hub && G.lockup) for (const p of G.lockup.parts) out.push({ p, host: null, lock: true });
    for (const h of this.ownedGuns()) { if (h === g) continue; for (const s of SLOTS) if (h.parts[s]) out.push({ p: h.parts[s], host: h }); }
    return out;
  },
  findHost(p) { for (const h of this.ownedGuns()) if (h.parts[p.slot] === p) return h; return null; },
  isLoose(p) { return G.bin.includes(p) || !!(G.hub && G.lockup && G.lockup.parts.includes(p)); },
  // a small gun chip for the stall screens (pick which gun the stock is compared against)
  miniGunHTML(x) {
    const r = gunRarity(x), B = this.bench, where = G.loadout.includes(x) ? 'in hand' : G.stash.includes(x) ? 'stash' : 'lockup';
    return `<div class="mgun ${B.sel === x ? 'sel' : ''}" data-act="fsel" data-id="${x.id}" data-tip="${x.id}" style="--rc:${RAR[r].color}"><img src="${gunImage(x, 96, 48)}" alt=""><div><div class="rn" style="color:${RAR[r].color}">${esc(gunName(x))}</div><div class="rs">${esc(TYPES[x.type].name)} · ${fmtNum(stats(x).dps)} DPS · ${where}</div></div></div>`;
  },
  // one offer at a stall: rarity-colored frame and glow, so good stock stands out
  offerHTML(m, i, k) {
    const it = m.it, r = itemRarity(it), col = RAR[r].color, gun = it.kind === 'gun';
    const sub = gun ? `${lvlTag(it)} ${esc(BRANDS[it.brand].name)} ${esc(TYPES[it.type].name)} · ${fmtNum(stats(it).dps)} DPS` : `${esc(BRANDS[it.brand].name)} · ${esc(it.slot === 'barrel' || it.slot === 'accessory' ? (it.uni ? SLOT_NAMES[it.slot] : TYPES[it.type].name + ' ' + SLOT_NAMES[it.slot].toLowerCase()) : SLOT_NAMES[it.slot])}`;
    const comp = !gun && this.bench.sel && !m.sold && canInstall(this.bench.sel, it).ok ? synWouldComplete(this.bench.sel, it) : [];
    return `<div class="offer r${r} ${m.sold ? 'sold' : ''} ${comp.length ? 'syncomp' : ''}" style="--rc:${col}" data-tip="${it.id}" ${gun ? '' : `data-id="${it.id}"`}>
      <div class="of-img"><img src="${gun ? gunImage(it, 150, 75) : partImage(it)}" alt=""></div>
      <div class="of-t"><div class="of-r" style="color:${col}">${RAR[r].name}</div><div class="of-n" style="color:${col}">${esc(gun ? gunName(it) : partName(it))}</div><div class="of-s">${sub}</div>${comp.length ? `<div class="syntag">${SYN_ICON} Completes ${esc(comp.map(id => SYN_BY[id].name).join(', '))}</div>` : ''}</div>
      <div class="of-b">${m.sold ? '<span class="small">Sold</span>' : `<button class="btn xs gold" data-act="buy" data-k="${k}" data-i="${i}" ${G.gold < m.price ? 'disabled' : ''}>Buy · ${m.price}g</button>`}</div></div>`;
  },
  fenceHTML(k) {
    const B = this.bench, g = B.sel, parts = k === 'fparts', list = B[k] || [], r = gunRarity(g);
    let h = `<div class="placebody fence2 ${k}"><div class="pane f-inv"><h3>Your guns</h3><div class="mguns" id="fenceGuns">${this.ownedGuns().map(x => this.miniGunHTML(x)).join('')}</div>`;
    h += `<div class="f-sel"><img class="f-gimg" src="${gunImage(g, 360, 180)}" alt=""><div><div class="c-name" style="color:${RAR[r].color}">${esc(gunName(g))}</div><div class="c-sub">${lvlTag(g)} · ${RAR[r].name} ${esc(BRANDS[g.brand].name)} ${esc(TYPES[g.type].name)}</div></div></div>`;
    h += `<div class="pslots">${SLOTS.map(s => this.slotTile(g, s, false)).join('')}</div>`;
    h += `<div class="f-stats"><h3>Stats</h3><div id="sheet"></div></div>`;
    h += `<div class="f-cap">${parts ? `Parts bin <b>${G.bin.length} / ${G.binCap}</b>${G.hub && G.lockup ? ` · lockup ${G.lockup.parts.length}/${G.lockup.partCap}` : ''}` : `Stash <b>${G.stash.length} / ${G.stashCap}</b>`}</div></div>`;
    h += `<div class="pane f-shop"><div class="f-top"><h3>${parts ? 'Parts on the table' : 'Guns on the rack'}</h3><div class="f-acts"><button class="btn sm" data-act="reroll" data-k="${k}" ${G.gold < this.rerollCost(k) ? 'disabled' : ''}>New stock · ${this.rerollCost(k)}g</button>`;
    h += parts ? (G.binUp < 4 ? `<button class="btn sm gold" data-act="upbin" ${G.gold < binUpCost() ? 'disabled' : ''}>Bin +4 slots · ${binUpCost()}g</button>` : '')
      : (G.stashUp < 4 ? `<button class="btn sm gold" data-act="upstash" ${G.gold < stashUpCost() ? 'disabled' : ''}>Stash +1 slot · ${stashUpCost()}g</button>` : '');
    h += `</div></div><div class="offers">${list.map((m, i) => this.offerHTML(m, i, k)).join('')}</div></div></div>`;
    return h;
  },
  medicHTML() {
    const B = this.bench;
    let h = `<div class="placebody medic-place"><div class="place-intro"><p>Beat a boss without taking a hit to earn a free heart container.</p></div>`;
    h += `<div class="bighearts">${heartsHTML()}</div><div class="mk-list" style="max-width:560px">`;
    h += B.supplies.map(s => `<div class="supply ${s.sold ? 'sold' : ''}">${heartIcon(s.icon)}<div><div class="bn">${esc(s.name)}</div><div class="bs">${esc(s.desc)}</div></div>${s.sold ? '<span class="small">Sold</span>' : `<button class="btn xs gold" data-act="supply" data-k="${s.k}" ${G.gold < s.price || (s.k === 'heart' && P.hearts >= P.maxHearts) ? 'disabled' : ''}>${s.price}g</button>`}</div>`).join('');
    h += `</div></div>`;
    return h;
  },
  ammoHTML() {
    const used = new Set(ammoTypes());
    let h = `<div class="placebody ammo-place"><div class="ammo-list">`;
    for (const t of TYPE_IDS) {
      const A = AMMO[t], cur = G.ammo[t], max = G.ammoMax[t], miss = max - cur;
      const fillP = this.ammoPrice(t, miss), qtr = Math.min(miss, Math.ceil(max * .25)), qP = this.ammoPrice(t, qtr), capP = this.capPrice(t);
      h += `<div class="ammo-row ${used.has(t) ? 'used' : ''}"><div class="an"><b>${TYPES[t].name}</b>${used.has(t) ? '<span class="tag">in your loadout</span>' : ''}</div>
        <div class="abar"><i style="width:${(cur / max * 100).toFixed(1)}%;background:${A.col}"></i><span>${cur} / ${max}</span></div>
        <div class="abtns">${miss > 0 ? `<button class="btn xs gold" data-act="ammo" data-t="${t}" data-n="${qtr}" ${G.gold < qP ? 'disabled' : ''}>+${qtr} · ${qP}g</button><button class="btn xs gold" data-act="ammo" data-t="${t}" data-n="${miss}" ${G.gold < fillP ? 'disabled' : ''}>Fill · ${fillP}g</button>` : '<span class="small afull">Full</span>'}
        ${G.capUp[t] < 4 ? `<button class="btn xs" data-act="capUp" data-t="${t}" ${G.gold < capP ? 'disabled' : ''}>Capacity +${A.capUp} · ${capP}g</button>` : '<span class="small acap">Capacity maxed</span>'}</div></div>`;
    }
    h += `</div></div>`;
    return h;
  },
  ammoPrice(t, n) { return Math.max(1, Math.round(AMMO[t].price * (n / AMMO[t].max) * costScale())); },
  capPrice(t) { return Math.round(90 * Math.pow(1.6, G.capUp[t]) * costScale()); },
  // ---------- two-step actions: the card turns into CONFIRM / CANCEL ----------
  pendHTML(anchor) {
    const pd = this.bench.pending; if (!pd || pd.anchor !== anchor) return '';
    const label = pd.gems ? `CONFIRM ${GEM_ICON}${pd.gems}` : pd.gain ? `CONFIRM +${pd.gain}g` : `CONFIRM ${pd.cost ? pd.cost + 'g' : '· free'}`;
    return `<div class="pend" data-act="noop"><div class="pt">${esc(pd.text)}</div>${pd.sub ? `<div class="ps2">${esc(pd.sub)}</div>` : ''}<div class="pb"><button class="btn gold sm" data-act="confirm">${label}</button><button class="btn sm" data-act="cancel">CANCEL</button></div></div>`;
  },
  planPart(p, anchor) {
    const B = this.bench, g = B.sel;
    if (B.mode !== 'shop') { this.toast('Parts stay bolted on during a stage. Rebuild at the Hideout.', 'bad'); AU.click(); return; }
    const ok = canInstall(g, p); if (!ok.ok) { this.toast(ok.why, 'bad'); AU.click(); return; }
    const host = this.isLoose(p) ? null : this.findHost(p), old = g.parts[p.slot], fromLock = !G.bin.includes(p) && !host;
    if (host && p.cursed) { this.toast(`${partName(p)} is cursed. It never comes off ${gunName(host)}.`, 'bad', 5000); AU.click(); return; }
    let cost, text, sub = '';
    if (host) {
      const back = old && canInstall(host, old).ok;
      if (old && !back && !this.partRoom()) { this.toast(`Parts bin is full (${G.bin.length}/${G.binCap}): no room for your ${partName(old)}`, 'bad', 5000); AU.click(); return; }
      cost = unboltFee(p) + (old ? unboltFee(old) : 0);
      text = `Move ${partName(p)} from ${gunName(host)} to ${gunName(g)}?`;
      if (old) sub = back ? `Your ${partName(old)} goes onto ${gunName(host)}.` : `Your ${partName(old)} goes to the bin.`;
    } else {
      cost = old ? unboltFee(old) : 0;
      text = old ? `Replace ${partName(old)} with ${partName(p)}?` : `Bolt ${partName(p)} onto ${gunName(g)}?`;
      if (old) sub = `${partName(old)} goes to your ${fromLock ? 'lockup' : 'bin'}.`;
    }
    if (G.gold < cost) { this.toast(`That costs ${cost}g and you have ${G.gold}g`, 'bad'); AU.click(); return; }
    if (p.cursed) sub = `Cursed: once it's on, it never comes off ${gunName(g)}.` + (sub ? ' ' + sub : '');
    B.pending = { type: host ? 'move' : 'install', id: p.id, anchor, cost, text, sub };
    AU.click();
  },
  confirmPending() {
    const B = this.bench, pd = B.pending; B.pending = null; if (!pd) return;
    const before = G.gold, g = B.sel;
    if (pd.type === 'install' || pd.type === 'move') { const p = this.findItem(pd.id); if (p) this.install(p); }
    else if (pd.type === 'gem') {
      const g0 = G.gems, rk = buyUpgrade(pd.cat, pd.tid);
      if (rk) { const pk = upPerk(pd.cat, pd.tid, rk); AU.lvl(); this.toast(`${trackName(pd.cat, pd.tid)} is now rank ${rk}.` + (pk ? ` Unlocked ${pk[0]}: ${pk[1]}.` : ''), 'tip', 6000); }
      this.renderBench(); if (G.gems !== g0) this.gemFx(G.gems - g0); return;
    }
    else if (pd.type === 'remove') this.doRemove(pd.slot);
    else if (pd.type === 'strip') this.doStrip();
    else if (pd.type === 'scrap') { const p = this.findItem(pd.id); if (p && this.isLoose(p)) { const src = G.bin.includes(p) ? G.bin : G.lockup.parts; src.splice(src.indexOf(p), 1); G.gold += scrapValue(p); B.hover = null; AU.coin(); } }
    else if (pd.type === 'scrapgun') { const x = this.findItem(pd.id), li = G.loadout.indexOf(x);
      if (x && (G.stash.includes(x) || (li >= 0 && G.loadout.filter(Boolean).length > 1))) {
        if (li >= 0) { G.loadout[li] = null; if (G.cur === li) G.cur = G.loadout.findIndex(Boolean); } else G.stash.splice(G.stash.indexOf(x), 1);
        G.gold += scrapValue(x); AU.coin(); if (B.sel === x) B.sel = null; } }
    this.renderBench();
    if (pd.slot || pd.type === 'install' || pd.type === 'move') { const s = pd.slot || (this.findItem(pd.id) || {}).slot; const t = s && document.querySelector(`.ps[data-slot="${s}"]`); if (t) t.classList.add('flash'); }
    if (G.gold !== before) this.goldFx(G.gold - before);
  },
  doRemove(s) {
    const g = this.bench.sel; if (!g.parts[s] || g.parts[s].cursed) return;
    const fee = unboltFee(g.parts[s]);
    if (!this.partRoom()) { this.toast(`Can't unbolt: your parts bin is full (${G.bin.length}/${G.binCap}). Sell a loose part or expand the bin at Nico’s parts stall.`, 'bad', 6000); AU.click(); return; }
    if (G.gold < fee) { this.toast(`Unbolting costs ${fee}g`, 'bad'); AU.click(); return; }
    const toLock = G.bin.length >= G.binCap;
    G.gold -= fee; this.stowPart(g.parts[s]); g.parts[s] = null; touch(g); fixMag(g); this.bench.hoverRemove = null; AU.install();
    if (toLock) this.toast('Your bin is full, so it went into the lockup.', 'tip');
  },
  doStrip() {
    const g = this.bench.sel, ps = SLOTS.filter(s => g.parts[s] && !g.parts[s].cursed), fee = ps.reduce((t, s) => t + unboltFee(g.parts[s]), 0);
    if (!this.partRoom(ps.length)) { this.toast(`Can't strip: ${ps.length} parts won't fit in your bin (${G.bin.length}/${G.binCap}).`, 'bad', 6000); AU.click(); return; }
    if (G.gold < fee) { this.toast(`Stripping this gun costs ${fee}g`, 'bad'); AU.click(); return; }
    G.gold -= fee; for (const s of ps) { this.stowPart(g.parts[s]); g.parts[s] = null; } touch(g); fixMag(g); AU.install();
  },
  // floating "−40g" next to whichever gold counter is on screen
  goldFx(d) {
    if (!mine()) return;
    const tgt = G.state === 'shop' || G.state === 'inv' ? $('goldTag') : document.querySelector('#hud .gold');
    if (!tgt || !d) return;
    const r = tgt.getBoundingClientRect(), el = document.createElement('div');
    el.className = 'goldpop ' + (d > 0 ? 'plus' : 'minus'); el.textContent = (d > 0 ? '+' : '−') + Math.abs(d) + 'g';
    el.style.left = (r.left - 22) + 'px'; el.style.top = (r.top + r.height / 2) + 'px';
    document.body.appendChild(el); setTimeout(() => el.remove(), 1300);
    tgt.classList.remove('bump'); void tgt.offsetWidth; tgt.classList.add('bump');
  },
  gemFx(d) {
    if (!mine()) return;
    const tgt = G.state === 'shop' || G.state === 'inv' ? $('gemTag') : document.querySelector('#hud .gems');
    if (!tgt || !d) return;
    const r = tgt.getBoundingClientRect(), el = document.createElement('div');
    el.className = 'goldpop gem ' + (d > 0 ? 'plus' : 'minus'); el.innerHTML = (d > 0 ? '+' : '−') + Math.abs(d) + ' ' + GEM_ICON;
    const inShop = G.state === 'shop' || G.state === 'inv'; // in a store the gold tag sits to the left, so drop below instead
    el.style.left = (inShop ? r.right : r.left - 22) + 'px'; el.style.top = (inShop ? r.bottom + 16 : r.top + r.height / 2) + 'px';
    document.body.appendChild(el); setTimeout(() => el.remove(), 1300);
    tgt.classList.remove('bump'); void tgt.offsetWidth; tgt.classList.add('bump');
  },
  gemsHTML() {
    const B = this.bench, cat = B.gemTab || 'brand', own = new Set(this.ownedGuns().map(g => cat === 'brand' ? g.brand : g.type));
    const ids = cat === 'brand' ? BRAND_IDS : Object.keys(TYPES);
    let h = `<div class="placebody gem-place"><div class="gem-top"><div class="gem-tabs" role="tablist">
      <button role="tab" class="gtab ${cat === 'brand' ? 'on' : ''}" data-act="gemtab" data-t="brand">Brands</button><button role="tab" class="gtab ${cat === 'type' ? 'on' : ''}" data-act="gemtab" data-t="type">Gun types</button></div>
      <div class="gem-actions"><div class="gem-bank">${GEM_ICON}<b>${G.gems}</b><span>gems</span></div>
      <button class="btn sm gold" data-act="gemgold" ${G.gold < gemGoldPrice() ? 'disabled' : ''} title="Each gem you buy this visit costs more">Buy a gem · ${gemGoldPrice()}g</button></div></div>`;
    h += `<div class="glist"><div class="ghead"><span class="r3">Rank 3</span><span class="r6">Rank ${UP_MAX}</span><span></span><span></span></div>${ids.map(id => this.trackHTML(cat, id, own.has(id))).join('')}</div>`;
    return h + `</div>`;
  },
  trackHTML(cat, id, used) {
    const r = trackRank(cat, id), c = upCost(cat, id), U = cat === 'brand' ? UP_BRAND[id] : UP_TYPE[id];
    const col = cat === 'brand' ? brandUiCol(id) : '#d9c7ff', dmg = cat === 'brand' ? 6 : 4, B = this.bench;
    const just = B.gemJust && B.gemJust.cat === cat && B.gemJust.id === id && performance.now() - B.gemJust.t < 700 ? B.gemJust.rank : 0;
    const perk = n => { const [nm, d] = upPerk(cat, id, n); return `<div class="gr-k r${n} ${r >= n ? 'got' : ''}"><b>${esc(nm)}</b><span>${esc(d)}</span></div>`; };
    const buy = c == null ? `<div class="gr-buy max">MAX</div>`
      : `<button class="gr-buy ${G.gems < c ? 'poor' : ''}" data-act="gembuy" data-cat="${cat}" data-id2="${id}" title="Rank ${r + 1}">${c}${GEM_ICON}</button>`;
    return `<div class="grow ${r ? 'tuned' : ''}" style="--gc:${col}">${perk(3)}${perk(UP_MAX)}
      <div class="gr-n"><div class="gr-t"><b>${esc(cat === 'brand' ? BRANDS[id].name : TYPES[id].name)}.</b><span class="gr-e">+${dmg}% damage, ${esc(U.txt)} per rank</span></div><div class="gr-d">${rankDiamonds(r, just)}${used ? '<span class="gt-u" title="You own a gun this helps">in use</span>' : ''}</div></div>
      <div class="gr-b">${buy}</div></div>`;
  },
  // ---------- the Upcycler: feed it 4 parts (or 4 guns), get 1 random one of better quality ----------
  // the synergy book: everything you've found (kept between runs) and clues for the rest
  bookHTML() {
    const found = synFound(), owned = this.ownedGuns();
    let h = `<div class="placebody book-place"><div class="book-head"><h3>${SYN_ICON} Synergy book</h3><span class="bk-count">${found.size} / ${SYN.length} found</span><div class="spacer"></div><button class="btn sm" data-act="book">Back to your guns</button></div><div class="book-grid" id="bookList">`;
    for (const s of SYN) {
      if (!found.has(s.id)) { h += `<div class="bk unk"><div class="bk-n">???</div><div class="bk-c">${esc(s.clue)}</div></div>`; continue; }
      const on = owned.filter(g => (stats(g).synList || []).includes(s.id));
      h += `<div class="bk ${on.length ? 'live' : ''}"><div class="bk-n">${esc(s.name)}</div><div class="bk-r">${esc(synGunText(s))} + ${esc(synPartText(s))}</div><div class="bk-d">${esc(s.desc)}</div>${on.length ? `<div class="bk-on">On your ${on.map(g => esc(gunName(g))).join(', ')}</div>` : ''}</div>`;
    }
    return h + `</div></div>`;
  },
  upPool(kind) {
    const L = G.lockup || { parts: [], guns: [] };
    const list = kind === 'gun' ? [...G.stash.map(it => ({ it, where: 'stash' })), ...L.guns.map(it => ({ it, where: 'lockup' }))]
      : [...G.bin.map(it => ({ it, where: 'bin' })), ...L.parts.map(it => ({ it, where: 'lockup' }))];
    return list.filter(e => upcycleOk(e.it)).sort((a, b) => (itemRarity(a.it) - itemRarity(b.it)) || (a.it.kind === 'part' ? SLOTS.indexOf(a.it.slot) - SLOTS.indexOf(b.it.slot) : 0));
  },
  upItemHTML(e, inside) {
    const it = e.it, r = itemRarity(it), col = RAR[r].color, gun = it.kind === 'gun';
    const sub = gun ? `${lvlTag(it)} ${esc(BRANDS[it.brand].name)} ${esc(TYPES[it.type].name)}` : `${esc(BRANDS[it.brand].name)} · ${esc(SLOT_NAMES[it.slot])}`;
    return `<div class="upi ${inside ? 'in' : ''}" data-act="upin" data-id="${it.id}" data-tip="${it.id}" style="--rc:${col}"><img src="${gun ? gunImage(it, 120, 60) : partImage(it)}" alt="">
      <div class="upt"><div class="upn" style="color:${col}">${esc(gun ? gunName(it) : partName(it))}</div><div class="ups">${sub} · ${e.where}</div></div>${inside ? '<span class="upck">✓</span>' : ''}</div>`;
  },
  upcycleHTML() {
    const B = this.bench, kind = B.upKind || 'part', pool = this.upPool(kind);
    B.upIn = (B.upIn || []).filter(id => pool.some(e => e.it.id === id));
    const ins = B.upIn.map(id => pool.find(e => e.it.id === id).it), full = ins.length === 4;
    const out = full ? upcycleRarity(ins) : null, last = B.upLast && B.upLast.kind === kind ? B.upLast : null;
    const slot = i => { const it = ins[i]; if (!it) return `<div class="ups-slot"></div>`; const r = itemRarity(it);
      return `<div class="ups-slot full" data-act="upout" data-id="${it.id}" data-tip="${it.id}" style="--rc:${RAR[r].color}"><img src="${it.kind === 'gun' ? gunImage(it, 120, 60) : partImage(it)}" alt=""><span style="color:${RAR[r].color}">${RAR[r].name}</span></div>`; };
    let outH;
    if (out != null) outH = `<div class="upc-out q" style="--rc:${RAR[out].color}"><b>?</b><span>${RAR[out].name} ${kind}</span>${out < 4 ? `<em style="color:${RAR[out + 1].color}">small chance of ${RAR[out + 1].name}</em>` : ''}</div>`;
    else if (last) { const r = itemRarity(last); outH = `<div class="upc-out got ${B.upFresh ? 'fresh' : ''} ${B.upJack ? 'jackpot' : ''}" data-tip="${last.id}" style="--rc:${RAR[r].color}"><img src="${last.kind === 'gun' ? gunImage(last, 200, 100) : partImage(last, 120, 80)}" alt=""><span style="color:${RAR[r].color}">${esc(last.kind === 'gun' ? gunName(last) : partName(last))}</span></div>`; }
    else outH = `<div class="upc-out"></div>`;
    B.upFresh = false;
    let h = `<div class="placebody upc-place"><div class="upc-machine"><div class="gem-tabs"><button class="gtab ${kind === 'part' ? 'on' : ''}" data-act="uptab" data-t="part">Parts</button><button class="gtab ${kind === 'gun' ? 'on' : ''}" data-act="uptab" data-t="gun">Guns</button></div>
      <div class="upc-rig"><div class="upc-ins">${[0, 1, 2, 3].map(slot).join('')}</div><div class="upc-arrow">➜</div>${outH}</div>
      <button class="btn gold upc-go" data-act="upgo" ${full ? '' : 'disabled'}>Upcycle</button></div>`;
    h += `<div class="upc-list"><div class="upc-lh"><b>${kind === 'gun' ? 'Spare guns' : 'Loose parts'}</b><span>${pool.length}</span><div class="spacer"></div>${pool.length >= 4 && !full ? '<button class="btn xs" data-act="upauto">Auto-fill</button>' : ''}${ins.length ? '<button class="btn xs" data-act="upclear">Clear</button>' : ''}</div>
      <div class="upc-grid" id="upList">${pool.length ? pool.map(e => this.upItemHTML(e, B.upIn.includes(e.it.id))).join('') : `<div class="empty-note">${kind === 'gun' ? 'No spare guns in your stash or lockup.' : 'No loose parts.'}</div>`}</div></div></div>`;
    return h;
  },
  upcycleRun() {
    const B = this.bench, kind = B.upKind || 'part', pool = this.upPool(kind);
    const ins = (B.upIn || []).map(id => pool.find(e => e.it.id === id)).filter(Boolean).map(e => e.it);
    if (ins.length !== 4) return;
    const L = G.lockup || { parts: [], guns: [] };
    for (const it of ins) for (const arr of kind === 'gun' ? [G.stash, L.guns] : [G.bin, L.parts]) { const i = arr.indexOf(it); if (i >= 0) { arr.splice(i, 1); break; } }
    const base = upcycleRarity(ins), jack = base < 4 && rnd() < (this.upJackpot != null ? this.upJackpot : UPCYCLE_JACKPOT);
    const res = upcycleMake(ins, jack ? 1 : 0);
    if (kind === 'gun') { if (G.stash.length < G.stashCap || !G.lockup) G.stash.push(res); else L.guns.push(res); }
    else this.stowPart(res);
    if (ins.includes(B.sel)) B.sel = null;
    B.upIn = []; B.upLast = res; B.upFresh = true; B.upJack = jack; B.hover = null;
    const r = itemRarity(res);
    if (jack) AU.setBonus(); else if (r >= 4) AU.lvl(); else AU.install();
    this.toast(`${jack ? 'JACKPOT! ' : ''}Upcycled: ${res.kind === 'gun' ? gunName(res) : partName(res)} (${RAR[r].name})`, jack || r >= 3 ? 'tip' : '', jack ? 6000 : 4500);
  },
  lockupHTML() {
    const L = G.lockup;
    const gunRow = (g, act, where) => `<div class="lk-row" style="border-left-color:${RAR[gunRarity(g)].color}" data-tip="${g.id}"><img src="${gunImage(g, 120, 60)}" alt=""><div class="lk-t"><div class="rn" style="color:${RAR[gunRarity(g)].color}">${esc(gunName(g))}</div><div class="rs">${lvlTag(g)} ${esc(TYPES[g.type].name)} · ${fmtNum(stats(g).dps)} DPS${where ? ' · ' + where : ''}</div></div><button class="btn xs" data-act="${act}" data-id="${g.id}">${act === 'lockin' ? 'Store →' : '← Take'}</button></div>`;
    const partRow = (p, act) => `<div class="lk-row" style="border-left-color:${RAR[p.rarity].color}"><img src="${partImage(p)}" alt=""><div class="lk-t"><div class="rn" style="color:${RAR[p.rarity].color}">${esc(partName(p))}</div><div class="rs">${esc(BRANDS[p.brand].name)} · ${esc(SLOT_NAMES[p.slot])}</div></div><button class="btn xs" data-act="${act}" data-id="${p.id}">${act === 'lockin' ? 'Store →' : '← Take'}</button></div>`;
    const mine = [...G.loadout.filter(Boolean).map(g => gunRow(g, 'lockin', 'in hand')), ...G.stash.map(g => gunRow(g, 'lockin', 'stash'))].join('');
    let h = `<div class="placebody lockup-place"><div class="place-intro"><p>Stored things stay at the hideout and can't be used in a stage.</p></div><div class="lk-cols">`;
    h += `<div class="lk-col"><h4>On you</h4><div class="lk-sub">Guns <small>${G.loadout.filter(Boolean).length} in hand · stash ${G.stash.length}/${G.stashCap}</small></div><div class="lk-list">${mine}</div>
      <div class="lk-sub">Parts bin <small>${G.bin.length}/${G.binCap}</small></div><div class="lk-list">${G.bin.map(p => partRow(p, 'lockin')).join('') || '<div class="empty-note">No loose parts.</div>'}</div></div>`;
    h += `<div class="lk-col"><h4>In the lockup</h4><div class="lk-sub">Guns <small>${L.guns.length}/${L.gunCap}</small></div><div class="lk-list">${L.guns.map(g => gunRow(g, 'lockout')).join('') || '<div class="empty-note">Empty.</div>'}</div>
      <div class="lk-sub">Parts <small>${L.parts.length}/${L.partCap}</small></div><div class="lk-list">${L.parts.map(p => partRow(p, 'lockout')).join('') || '<div class="empty-note">Empty.</div>'}</div></div>`;
    return h + `</div></div>`;
  },
  lockIn(id) {
    const L = G.lockup, it = this.findItem(id); if (!it) return;
    if (it.kind === 'gun') {
      const li = G.loadout.indexOf(it);
      if (li >= 0 && G.loadout.filter(Boolean).length <= 1) { this.toast('Keep at least one gun on you.', 'bad'); AU.click(); return; }
      if (L.guns.length >= L.gunCap) { this.toast(`The lockup holds ${L.gunCap} guns.`, 'bad'); AU.click(); return; }
      if (li >= 0) { G.loadout[li] = null; if (G.cur === li) G.cur = G.loadout.findIndex(Boolean); } else G.stash.splice(G.stash.indexOf(it), 1);
      L.guns.push(it); if (this.bench.sel === it) this.bench.sel = null;
    } else {
      if (!G.bin.includes(it)) return;
      if (L.parts.length >= L.partCap) { this.toast(`The lockup holds ${L.partCap} parts.`, 'bad'); AU.click(); return; }
      G.bin.splice(G.bin.indexOf(it), 1); L.parts.push(it);
    }
    AU.click();
  },
  lockOut(id) {
    const L = G.lockup, it = this.findItem(id); if (!it) return;
    if (it.kind === 'gun') {
      if (!L.guns.includes(it)) return;
      const fi = G.loadout.indexOf(null);
      if (fi < 0 && G.stash.length >= G.stashCap) { this.toast('No room on you: your hands and stash are full.', 'bad'); AU.click(); return; }
      L.guns.splice(L.guns.indexOf(it), 1); resetGunState(it); it.ammo = Math.min(it.ammo || 0, stats(it).mag);
      if (fi >= 0) G.loadout[fi] = it; else G.stash.push(it);
    } else {
      if (!L.parts.includes(it)) return;
      if (G.bin.length >= G.binCap) { this.toast('Your parts bin is full.', 'bad'); AU.click(); return; }
      L.parts.splice(L.parts.indexOf(it), 1); G.bin.push(it);
    }
    AU.click();
  },
  rgunHTML(x, slotIdx) {
    const B = this.bench, shop = B.mode === 'shop', S = stats(x), r = gunRarity(x);
    let btns = '';
    const nLoad = G.loadout.filter(Boolean).length;
    const sell = `<button class="btn xs" data-act="scrapgun" data-id="${x.id}" title="Sell it for ${scrapValue(x)} gold">Sell</button>`, drop = `<button class="btn xs" data-act="dropgun" data-id="${x.id}" title="${G.hub ? 'Put it on the floor here (gone once the van leaves)' : 'Leave it on the ground'}">Drop</button>`;
    if (slotIdx >= 0) { if (nLoad > 1) btns += shop ? sell + (G.hub ? drop : '') : drop; }
    else if (slotIdx === -2) btns += `<button class="btn xs" data-act="lockout" data-id="${x.id}">Take</button>`;
    else {
      btns += G.loadout.includes(null) ? `<button class="btn xs" data-act="equip" data-id="${x.id}">Equip</button>` : '';
      btns += shop ? sell + (G.hub ? drop : '') : drop;
    }
    return `<div class="rgun ${B.sel === x ? 'sel' : ''}" draggable="true" data-act="sel" data-id="${x.id}" data-tip="${x.id}" ${slotIdx >= 0 ? `data-lslot="${slotIdx}"` : ''} style="border-left-color:${RAR[r].color}">
      <img src="${gunImage(x, 144, 72)}" alt=""><div class="rtx"><div class="rn" style="color:${RAR[r].color}">${slotIdx >= 0 ? `<span class="kslot">${slotIdx + 1}</span> ` : ''}${esc(gunName(x))}</div>
      <div class="rs">${lvlTag(x)} ${esc(TYPES[x.type].name)} · ${fmtNum(S.dps)} DPS · fit ${S.matched}/${S.nslots}</div>
      ${btns ? `<div class="ra">${btns}</div>` : ''}</div>${this.pendHTML('gun:' + x.id)}</div>`;
  },
  slotTile(g, s, shop) {
    const allowed = slotAllowed(g, s), p = g.parts[s], B = this.bench;
    const binFull = !this.partRoom();
    const sn = p ? synSlots(g)[s] : null, fl = sn && this.synFlash && performance.now() - this.synFlash.t < 2200 && (stats(g).synList || []).some(id => this.synFlash.ids.includes(id));
    let cls = 'ps' + (p ? ' filled' : '') + (p && p.brand === g.brand ? ' fitpart' : '') + (sn ? ' synpart' : '') + (fl ? ' synflash' : '') + (!allowed ? ' dis' : '') + (B.filter === s ? ' filter-on' : '');
    let inner = `<div class="pl"><span>${SLOT_NAMES[s].replace(' Chip', '')}${sn ? `<i class="synl" title="Synergy: ${esc(sn.join(', '))}">${SYN_ICON}</i>` : ''}</span>${p && p.cursed ? '<span class="stucktag">Cursed · stuck</span>' : p && shop ? `<button class="btn xs rm ${binFull ? 'warn' : ''}" data-act="remove" data-slot="${s}" title="${binFull ? 'Parts bin is full' : 'Take this part off · ' + unboltFee(p) + 'g'}">${binFull ? 'Bin full' : 'Unbolt'}</button>` : ''}</div>`;
    if (!allowed) inner += `<div class="pm" style="color:var(--mute)">${esc(s === 'stock' ? "Pistols don't take stocks" : BRANDS[g.brand].name + ' refuses element chips')}</div>`;
    else if (p) {
      inner += `<div class="pbody"><img src="${partImage(p)}" alt=""><div><div class="pn" style="color:${RAR[p.rarity].color}">${esc(partName(p))}</div><div class="pbrand ${p.brand === g.brand ? 'fit' : ''}">${esc(BRANDS[p.brand].name)}</div></div></div>`;
    } else {
      const innate = s === 'element' && g.innate ? `Innate: <b style="color:${elemCol(g.innate)}">${esc(elemName(g.innate))}</b>` : '';
      inner += `<div class="pn" style="color:var(--mute)">Empty</div><div class="pm" style="color:var(--mute)">${innate}</div>`;
    }
    const style = p ? `style="border-left-color:${RAR[p.rarity].color}"` : '';
    return `<div class="${cls}" data-act="slot" data-slot="${s}" ${p ? `data-tip="${p.id}"` : ''} ${style}>${inner}${this.pendHTML('slot:' + s)}</div>`;
  },
  binPartHTML(p, g, shop, host, lock) {
    const ok = canInstall(g, p), r = p.rarity, v = scrapValue(p);
    const old = ok.ok ? g.parts[p.slot] : null;
    let action = '', stuck = '';
    if (host && p.cursed) stuck = `<div class="stuck">Cursed · stuck on ${esc(gunName(host))}</div>`;
    else if (host && ok.ok && shop) { const fee = unboltFee(p) + (old ? unboltFee(old) : 0); action = `<button class="btn xs gold act move" data-act="bolt" data-id="${p.id}" title="Take it off ${esc(gunName(host))} and put it on ${esc(gunName(g))} · ${fee}g">Move</button>`; }
    else if (!host && ok.ok && shop) action = `<button class="btn xs gold act" data-act="bolt" data-id="${p.id}" title="${old ? 'Replace your ' + esc(partName(old)) + ' · ' + unboltFee(old) + 'g' : 'Bolt it onto ' + esc(gunName(g))}">${old ? 'Swap' : 'Bolt on'}</button>`;
    const dropB = `<button class="btn xs sc" data-act="droppart" data-id="${p.id}" title="${G.hub ? 'Put it on the floor here (gone once the van leaves)' : 'Leave it on the ground'}">Drop</button>`;
    const side = host ? '' : shop ? `<button class="btn xs sc" data-act="scrap" data-id="${p.id}" title="Sell for ${v} gold">Sell</button>${G.hub && !lock ? dropB : ''}` : dropB;
    const kind = p.slot === 'barrel' || p.slot === 'accessory' ? (p.uni ? SLOT_NAMES[p.slot] : TYPES[p.type].name + ' ' + SLOT_NAMES[p.slot].toLowerCase()) : SLOT_NAMES[p.slot];
    const comp = ok.ok ? synWouldComplete(g, p) : [];
    return `<div class="bpart ${ok.ok ? '' : 'no'} ${host ? 'attached' : ''} ${lock ? 'inlock' : ''} ${comp.length ? 'syncomp' : ''}" data-act="part" data-id="${p.id}" ${shop && ok.ok ? 'draggable="true"' : ''} ${ok.ok ? '' : `title="${esc(ok.why)}"`} style="border-left-color:${RAR[r].color}">
      <img src="${partImage(p)}" alt=""><div class="btx"><div class="bn" style="color:${RAR[r].color}">${esc(partName(p))}</div>
      <div class="bs"><span class="${ok.ok && p.brand === g.brand ? 'fitb' : ''}">${esc(BRANDS[p.brand].name)}</span> · ${esc(kind)}</div>${host ? `<div class="host">on ${esc(gunName(host))}</div>` : lock ? '<div class="host lk">in your lockup</div>' : ''}${comp.length ? `<div class="syntag">${SYN_ICON} Completes ${esc(comp.map(id => SYN_BY[id].name).join(', '))}</div>` : ''}${stuck}</div><div class="bacts">${action}${side}</div>${this.pendHTML('part:' + p.id)}</div>`;
  },
  previewStats() {
    const B = this.bench, g = B.sel, pd = B.pending;
    if (pd && (pd.type === 'install' || pd.type === 'move')) { const p = this.findItem(pd.id); if (p && canInstall(g, p).ok) return previewInstall(g, p); }
    if (pd && pd.type === 'remove' && g.parts[pd.slot]) return previewRemove(g, pd.slot);
    if (B.hover && B.hover.kind === 'part' && canInstall(g, B.hover).ok) return previewInstall(g, B.hover);
    if (B.hoverRemove) return previewRemove(g, B.hoverRemove);
    return null;
  },
  renderSheet() {
    const g = this.bench.sel; if (!g || !$('sheet')) return;
    const S = stats(g), N = this.previewStats();
    const rows = statRows(S, N), wide = rows.filter(r => r[0] === 'Element' || r[0] === 'Est. DPS'), core = rows.filter(r => !wide.includes(r)), half = Math.ceil(core.length / 2);
    const row = r => `<span class="k">${r[0]}</span><span class="v">${esc(r[1](N || S))}</span>${(N && deltaSpan(r, S, N)) || '<span class="d"></span>'}`;
    const col = rs => `<div class="sheet">${rs.map(row).join('')}</div>`;
    const hp = this.bench.hover && this.bench.hover.kind === 'part' ? this.bench.hover : null;
    let note = '';
    if (hp) {
      const ok = canInstall(g, hp), eff = hp.cursed ? 'Cursed: ' + CURSES[hp.curse].desc + ' Never comes off.' : hp.leg ? LEG[hp.leg].desc : hp.special && SPECIAL_DESC[hp.special] ? SPECIAL_DESC[hp.special] : hp.slot === 'accessory' && hp.prefix ? 'Prefix: ' + hp.prefix : '';
      if (!ok.ok || eff) note = `<div class="pv-note">${ok.ok ? esc(eff) : '<span class="why">' + esc(ok.why) + '</span>'}</div>`;
    }
    $('sheet').innerHTML = `<div class="sheet2">${col(core.slice(0, half))}${col(core.slice(half))}</div><div class="sheet sheetw">${wide.map(row).join('')}</div>${note}`;
  },
  lockBottom() {
    const tb = document.querySelector('#bench .tbottom'); if (!tb) return;
    const B = this.bench, key = (B.sel ? B.sel.id : 0) + ':' + innerWidth + 'x' + innerHeight;
    if (B.tbKey !== key) { B.tbKey = key; B.tbH = 0; }
    tb.style.height = ''; const nat = Math.ceil(tb.getBoundingClientRect().height);
    B.tbH = Math.max(B.tbH || 0, nat); tb.style.height = B.tbH + 'px';
  },
  renderSyn() {
    const g = this.bench.sel; if (!g || !$('syn')) return;
    const S = stats(g), N = this.previewStats(), B = BRANDS[g.brand];
    const need = [2, 4, S.t3];
    const m = N ? N.matched : S.matched, tier = N ? N.tier : S.tier;
    let h = `<h3>Factory fit <small>${esc(B.name)}</small></h3><div class="sline">${m} of ${S.nslots} parts are ${esc(B.name)}${pipsHTML(m, S.nslots)}${N && N.matched !== S.matched ? ` <span class="d ${N.matched > S.matched ? 'up' : 'down'}">${N.matched > S.matched ? '+1' : '−1'}</span>` : ''}</div>
      <div class="sline small">Same-brand parts get ×1.25.</div>`;
    h += B.tiers.map((t, i) => `<div class="tier ${tier > i ? 'on' : ''}"><div class="tn">${need[i] === S.nslots && i === 2 ? 'ALL' : need[i]}</div><div><b>${esc(t[0])}</b><span>${esc(t[1])}</span></div></div>`).join('');
    const now = S.synList || [], next = N ? (N.synList || []) : now, all = [...new Set([...now, ...next])], found = synFound();
    if (all.length) {
      const tag = id => { const s = SYN_BY[id], nm = found.has(id) || now.includes(id) ? s.name : '???'; return !next.includes(id) ? `<s class="lost" title="This change breaks it">${esc(nm)}</s>` : !now.includes(id) ? `<b class="gain" title="${esc(s.desc)}">+ ${esc(nm)}</b>` : `<b title="${esc(s.desc)}">${esc(nm)}</b>`; };
      const one = all.length === 1 ? SYN_BY[all[0]] : null;
      h += `<div class="synrow">${SYN_ICON}<div>${all.map(tag).join(' · ')}<span>${one ? (next.includes(one.id) ? esc(one.desc) : 'This change breaks it.') : 'Hover a name for what it does.'}</span></div></div>`;
    }
    $('syn').innerHTML = h;
  },
  benchHover(e, on) {
    const B = this.bench;
    const tipEl = e.target.closest('[data-tip]');
    if (e.target.closest('.pend')) { $('tip').classList.add('hidden'); return; }
    if (on && tipEl && !tipEl.classList.contains('bpart') && !tipEl.classList.contains('mgun') && !this.dragging) { const it = this.findItem(+tipEl.dataset.tip); if (it && it !== B.sel) { $('tip').innerHTML = itemCard(it, { parts: it.kind === 'gun', cmp: it.kind === 'gun' ? B.sel : null }); $('tip').classList.remove('hidden'); this.placeTip(e.clientX, e.clientY); } }
    if (!on && tipEl) $('tip').classList.add('hidden');
    const pe = e.target.closest('.bpart, .mk, .offer[data-id]');
    const se = e.target.closest('.ps');
    const rm = e.target.closest('[data-act="remove"]');
    let changed = false;
    if (on) {
      if (pe) { const it = this.findItem(+(pe.dataset.id || pe.dataset.tip)); if (it !== B.hover) { B.hover = it; changed = true; } }
      if (se) { if (B.hoverSlot !== se.dataset.slot) { B.hoverSlot = se.dataset.slot; changed = true; } }
      if (rm) { B.hoverRemove = rm.dataset.slot; changed = true; }
    } else {
      const to = e.relatedTarget;
      if (pe && (!to || !pe.contains(to))) { B.hover = null; changed = true; }
      if (se && (!to || !se.contains(to))) { B.hoverSlot = null; changed = true; }
      if (rm && (!to || !rm.contains(to))) { B.hoverRemove = null; changed = true; }
    }
    if (changed) { this.renderSheet(); this.renderSyn(); this.lockBottom(); }
  },
  install(p) {
    const B = this.bench, g = B.sel;
    if (B.mode !== 'shop') { this.toast('Parts stay bolted on during a stage. Rebuild at the Hideout.', 'bad'); AU.click(); return; }
    const ok = canInstall(g, p);
    if (!ok.ok) { this.toast(ok.why, 'bad'); AU.click(); return; }
    const host = this.isLoose(p) ? null : this.findHost(p);
    if (host) return this.installFrom(p, host);
    const old = g.parts[p.slot], src = G.bin.includes(p) ? G.bin : G.lockup.parts; // a part from the lockup swaps with the old one there
    if (old) { const fee = unboltFee(old); if (G.gold < fee) { this.toast(`Unbolting ${partName(old)} costs ${fee}g`, 'bad'); AU.click(); return; } G.gold -= fee; }
    src.splice(src.indexOf(p), 1);
    const tier0 = stats(g).tier;
    g.parts[p.slot] = p; if (old) src.push(old);
    touch(g); fixMag(g); AU.install(); B.hover = null;
    this.renderBench();
    const t = document.querySelector(`.ps[data-slot="${p.slot}"]`); if (t) t.classList.add('flash');
    TitleGun.pulse = { slot: p.slot, t: 0 };
    this.fitFx(g, p, tier0);
  },
  // take a part off another gun and bolt it onto the selected one; the displaced part goes onto the donor if it fits, else to the bin
  installFrom(p, host) {
    const B = this.bench, g = B.sel, s = p.slot, old = g.parts[s];
    const back = old && canInstall(host, old).ok;
    if (old && !back && !this.partRoom()) { this.toast(`Parts bin is full (${G.bin.length}/${G.binCap}): no room for your ${partName(old)}`, 'bad'); AU.click(); return; }
    const fee = unboltFee(p) + (old ? unboltFee(old) : 0);
    if (G.gold < fee) { this.toast(`Moving this part costs ${fee}g`, 'bad'); AU.click(); return; }
    G.gold -= fee;
    host.parts[s] = back ? old : null; if (old && !back) this.stowPart(old);
    const tier0 = stats(g).tier;
    g.parts[s] = p;
    touch(g); touch(host); fixMag(g); fixMag(host); AU.install(); B.hover = null;
    this.toast(`Moved ${partName(p)} from ${gunName(host)}` + (old ? (back ? `; ${partName(old)} went onto it` : `; ${partName(old)} went to the bin`) : ''), 'tip');
    this.renderBench();
    const t = document.querySelector(`.ps[data-slot="${s}"]`); if (t) t.classList.add('flash');
    this.fitFx(g, p, tier0);
  },
  // a same-brand part just went on: gold frame pulse, a chime, and a fanfare if it unlocked a set bonus
  fitFx(g, p, tier0) {
    if (p.brand !== g.brand) return;
    const S = stats(g), up = S.tier > tier0;
    this.bench.fitPending = { slot: p.slot, tier: up ? S.tier : 0 };
    if (up) { AU.setBonus(); this.toast(`Set bonus unlocked: ${BRANDS[g.brand].tiers[S.tier - 1][0]} (${BRANDS[g.brand].tiers[S.tier - 1][1]})`, 'tip', 5000); }
    else AU.fit();
    this.applyFitFx();
  },
  applyFitFx() { // runs after every bench render until shown once
    const F = this.bench.fitPending; if (!F) return;
    const t = document.querySelector(`.ps[data-slot="${F.slot}"]`); if (!t) return;
    t.classList.add('fitflash'); if (!t.querySelector('.fitpop')) t.insertAdjacentHTML('beforeend', `<div class="fitpop">Factory fit · ×1.25</div>`);
    if (F.tier) { const tr = document.querySelectorAll('#syn .tier')[F.tier - 1]; if (tr) tr.classList.add('unlocked'); }
    const syn = document.querySelector('#syn .sline'); if (syn) syn.classList.add('bump');
    clearTimeout(this.fitT); this.fitT = setTimeout(() => { this.bench.fitPending = null; }, 60);
  },
  // move a gun to a loadout slot ({slot: i}) or to the stash ({stash: true}); swaps when the slot is taken
  moveGun(g, to) {
    const from = G.loadout.indexOf(g), inStash = G.stash.indexOf(g), L = G.hub && G.lockup ? G.lockup : null, inLock = L ? L.guns.indexOf(g) : -1;
    if (to.slot != null) {
      const i = to.slot, occ = G.loadout[i];
      if (occ === g) return false;
      if (from >= 0) { G.loadout[from] = occ; G.loadout[i] = g; }
      else if (inStash >= 0) { G.stash.splice(inStash, 1); G.loadout[i] = g; if (occ) G.stash.splice(inStash, 0, occ); }
      else if (inLock >= 0) { L.guns.splice(inLock, 1); G.loadout[i] = g; if (occ) L.guns.splice(inLock, 0, occ); }
      else return false;
      for (const x of [g, occ]) if (x) { const am = x.ammo; resetGunState(x); x.ammo = am; fixMag(x); }
    } else if (to.stash) {
      if (inLock >= 0) {
        if (G.stash.length >= G.stashCap) { this.toast(`Stash is full (${G.stash.length}/${G.stashCap})`, 'bad'); return false; }
        L.guns.splice(inLock, 1); const am = g.ammo; resetGunState(g); g.ammo = am; fixMag(g); G.stash.unshift(g);
      } else {
        if (from < 0) return false;
        if (G.loadout.filter(Boolean).length <= 1) { this.toast('Keep at least one gun equipped', 'bad'); return false; }
        if (G.stash.length >= G.stashCap) { this.toast(`Stash is full (${G.stash.length}/${G.stashCap})`, 'bad'); return false; }
        G.loadout[from] = null; G.stash.unshift(g);
      }
    } else if (to.lock) {
      if (!L || inLock >= 0) return false;
      if (L.guns.length >= L.gunCap) { this.toast(`The lockup holds ${L.gunCap} guns.`, 'bad'); return false; }
      if (from >= 0) { if (G.loadout.filter(Boolean).length <= 1) { this.toast('Keep at least one gun on you.', 'bad'); return false; } G.loadout[from] = null; }
      else if (inStash >= 0) G.stash.splice(inStash, 1); else return false;
      L.guns.unshift(g);
    }
    if (!G.loadout[G.cur]) G.cur = G.loadout.findIndex(Boolean);
    AU.click(); this.dirty = true; return true;
  },
  benchClick(e) {
    const a = e.target.closest('[data-act]'); if (!a) return;
    const B = this.bench, shop = B.mode === 'shop', act = a.dataset.act, id = +a.dataset.id;
    if (act === 'noop') return;
    if (act === 'confirm') { $('tip').classList.add('hidden'); this.confirmPending(); return; }
    if (act === 'cancel') { B.pending = null; AU.click(); this.renderBench(); return; }
    const hadPending = !!B.pending; B.pending = null;
    switch (act) {
      case 'continue': this.closeStation(); return;
      case 'closeinv': $('tip').classList.add('hidden'); this.closeInv(); return;
      case 'sel': { if (e.target.closest('button')) return; const g = this.findItem(id); if (g) { B.sel = g; B.hover = null; AU.click(); } break; }
      case 'equip': { const g = this.findItem(id), i = G.loadout.indexOf(null); if (g && i >= 0) this.moveGun(g, { slot: i }); break; }
      case 'unequip': { const g = this.findItem(id); if (g) this.moveGun(g, { stash: true }); break; }
      case 'dropgun': {
        const g = this.findItem(id); if (!g || (shop && !G.hub) || !(G.loadout.includes(g) || G.stash.includes(g))) break;
        const i = G.loadout.indexOf(g);
        if (i >= 0) { if (G.loadout.filter(Boolean).length <= 1) break; G.loadout[i] = null; if (G.cur === i) G.cur = G.loadout.findIndex(Boolean); }
        else G.stash.splice(G.stash.indexOf(g), 1);
        if (this.bench.sel === g) this.bench.sel = null;
        dropItem(g); this.toast('Dropped ' + gunName(g) + (G.hub ? ' on the floor' : ' on the ground')); AU.click(); break;
      }
      case 'droppart': { const p = this.findItem(id); if (!p || (shop && !G.hub) || !G.bin.includes(p)) break; G.bin.splice(G.bin.indexOf(p), 1); dropItem(p); B.hover = null; this.toast('Dropped ' + partName(p) + (G.hub ? ' on the floor' : ' on the ground')); AU.click(); break; }
      case 'upstash': { const c = stashUpCost(); if (!shop || G.gold < c || G.stashUp >= 4) return; G.gold -= c; G.stashUp++; G.stashCap += 1; AU.install(); this.renderBench(); this.goldFx(-c); return; }
      case 'upbin': { const c = binUpCost(); if (!shop || G.gold < c || G.binUp >= 4) return; G.gold -= c; G.binUp++; G.binCap += 4; AU.install(); this.renderBench(); this.goldFx(-c); return; }
      case 'scrapgun': { const g = this.findItem(id); if (!g || !shop || !(G.stash.includes(g) || G.loadout.includes(g))) break; if (G.loadout.includes(g) && G.loadout.filter(Boolean).length <= 1) { this.toast('Keep at least one gun on you.', 'bad'); AU.click(); break; } B.pending = { type: 'scrapgun', id, anchor: 'gun:' + id, gain: scrapValue(g), text: `Sell ${gunName(g)}? Its parts go with it.` }; AU.click(); break; }
      case 'slot': if (e.target.closest('button')) return; B.filter = B.filter === a.dataset.slot ? null : a.dataset.slot; break;
      case 'remove': {
        const s = a.dataset.slot, g = B.sel, p = g.parts[s]; if (!shop || !p) return;
        if (p.cursed) { this.toast(`${partName(p)} is cursed. It never comes off.`, 'bad'); AU.click(); break; }
        if (!this.partRoom()) { this.toast(`Can't unbolt: your parts bin is full (${G.bin.length}/${G.binCap}). Sell a loose part or expand the bin at Nico’s parts stall.`, 'bad', 6000); AU.click(); break; }
        const fee = unboltFee(p); if (G.gold < fee) { this.toast(`Unbolting costs ${fee}g and you have ${G.gold}g`, 'bad'); AU.click(); break; }
        B.pending = { type: 'remove', slot: s, anchor: 'slot:' + s, cost: fee, text: `Unbolt ${partName(p)}?`, sub: G.bin.length < G.binCap ? 'It goes to your parts bin.' : 'Your bin is full, so it goes to the lockup.' }; AU.click(); break;
      }
      case 'strip': {
        const g = B.sel, ps = SLOTS.filter(s => g.parts[s] && !g.parts[s].cursed), fee = ps.reduce((t, s) => t + unboltFee(g.parts[s]), 0);
        if (!ps.length) { this.toast('Nothing to strip: cursed parts never come off.', 'bad'); AU.click(); break; }
        if (!this.partRoom(ps.length)) { this.toast(`Can't strip: ${ps.length} parts won't fit in your bin (${G.bin.length}/${G.binCap}).`, 'bad', 6000); AU.click(); break; }
        if (G.gold < fee) { this.toast(`Stripping this gun costs ${fee}g`, 'bad'); AU.click(); break; }
        B.pending = { type: 'strip', anchor: 'strip', cost: fee, text: `Strip all ${ps.length} parts off ${gunName(g)}?`, sub: 'They all go to your parts bin.' }; AU.click(); break;
      }
      case 'bolt': { const p = this.findItem(id); if (p) this.planPart(p, 'part:' + id); break; }
      case 'part': {
        if (e.target.closest('button')) return;
        const p = this.findItem(id); if (!p) return;
        const host = this.isLoose(p) ? null : this.findHost(p);
        if (host) { B.sel = host; B.hover = null; B.flashSlot = p.slot; B.filter = p.slot; AU.click(); break; } // jump to the gun it's bolted to
        if (shop && canInstall(B.sel, p).ok) this.planPart(p, 'part:' + id);
        else if (!shop) { this.toast('Parts stay bolted on during a stage. Rebuild at the Hideout.', 'bad'); AU.click(); }
        else { this.toast(canInstall(B.sel, p).why, 'bad'); AU.click(); }
        break;
      }
      case 'scrap': { const p = this.findItem(id); if (!p || !this.isLoose(p)) break; B.pending = { type: 'scrap', id, anchor: 'part:' + id, gain: scrapValue(p), text: `Sell ${partName(p)}?` }; AU.click(); break; }
      case 'gembuy': {
        const cat = a.dataset.cat, tid = a.dataset.id2, c = upCost(cat, tid);
        if (c == null) break; if (G.gems < c) { this.toast(`That takes ${c} gems. Elites, missions and bosses drop them, or buy them here.`, 'bad'); AU.click(); break; }
        const g0 = G.gems, rk = buyUpgrade(cat, tid); if (!rk) break;
        const pk = upPerk(cat, tid, rk); B.gemJust = { cat, id: tid, rank: rk, t: performance.now() };
        if (pk) { AU.lvl(); this.toast(`${trackName(cat, tid)} rank ${rk}: ${pk[0]}. ${pk[1]}.`, 'tip', 6000); } else AU.loot(2);
        this.renderBench(); this.gemFx(G.gems - g0); return;
      }
      case 'lockin': { const x = this.findItem(id); if (x && x.kind === 'gun' && G.state === 'inv') this.moveGun(x, { lock: true }); else this.lockIn(id); break; }
      case 'lockout': this.lockOut(id); break;
      case 'fsel': { const x = this.findItem(id); if (x) { B.sel = x; B.hover = null; AU.click(); } break; }
      case 'filter': B.filter = B.filter === a.dataset.f ? null : a.dataset.f; break;
      case 'attached': B.showAttached = !B.showAttached; break;
      case 'tab': B.tab = a.dataset.t; B.hover = null; break;
      case 'gemtab': B.gemTab = a.dataset.t; break;
      case 'book': B.tab = B.tab === 'book' ? 'bench' : 'book'; B.pending = null; AU.click(); break;
      case 'uptab': if ((B.upKind || 'part') !== a.dataset.t) { B.upKind = a.dataset.t; B.upIn = []; } break;
      case 'upin': { const x = id; B.upIn = B.upIn || []; if (B.upIn.includes(x)) B.upIn = B.upIn.filter(v => v !== x); else if (B.upIn.length < 4) B.upIn.push(x); else { AU.click(); return; } AU.click(); break; }
      case 'upout': B.upIn = (B.upIn || []).filter(v => v !== id); AU.click(); break;
      case 'upclear': B.upIn = []; AU.click(); break;
      case 'upauto': { const pool = this.upPool(B.upKind || 'part'); B.upIn = B.upIn || []; for (const e of pool) { if (B.upIn.length >= 4) break; if (!B.upIn.includes(e.it.id)) B.upIn.push(e.it.id); } AU.click(); break; }
      case 'upgo': this.upcycleRun(); break;
      case 'ammo': { const t = a.dataset.t, n = Math.min(+a.dataset.n, G.ammoMax[t] - G.ammo[t]), c = this.ammoPrice(t, n); if (n <= 0 || G.gold < c) return; G.gold -= c; G.ammo[t] += n; AU.reload(); this.renderBench(); this.goldFx(-c); return; }
      case 'capUp': { const t = a.dataset.t, c = this.capPrice(t); if (G.gold < c || G.capUp[t] >= 4) return; G.gold -= c; G.capUp[t]++; G.ammoMax[t] += AMMO[t].capUp; AU.install(); this.renderBench(); this.goldFx(-c); return; }
      case 'buy': {
        const m = (B[a.dataset.k] || [])[+a.dataset.i]; if (!m || m.sold || G.gold < m.price) return;
        const gun = m.it.kind === 'gun', L = G.hub && G.lockup ? G.lockup : null;
        const toLock = !lootSpace(m.it) && L && (gun ? L.guns.length < L.gunCap : L.parts.length < L.partCap); // full? it goes to your lockup instead
        if (!lootSpace(m.it) && !toLock) { this.toast(gun ? 'No room: loadout, stash and lockup are full' : 'No room: parts bin and lockup are full', 'bad'); AU.click(); return; }
        G.gold -= m.price; m.sold = true; AU.loot(itemRarity(m.it));
        if (gun) resetGunState(m.it), m.it.ammo = stats(m.it).mag;
        if (toLock) { (gun ? L.guns : L.parts).push(m.it); this.toast(`No room on you, so it went into your lockup.`, 'tip'); }
        else if (gun) { const fi = G.loadout.indexOf(null); if (fi >= 0) G.loadout[fi] = m.it; else G.stash.unshift(m.it); } else G.bin.push(m.it);
        this.renderBench(); this.goldFx(-m.price); return;
      }
      case 'supply': {
        const s = B.supplies.find(x => x.k === a.dataset.k); if (!s || s.sold || G.gold < s.price) return;
        if (s.k === 'heart') { if (P.hearts >= P.maxHearts) return; P.hearts = Math.min(P.maxHearts, P.hearts + 2); }
        if (s.k === 'armor') P.armor++;
        if (s.k === 'container') { P.maxHearts += 2; P.hearts += 2; s.sold = true; }
        G.gold -= s.price; AU.lvl(); this.renderBench(); this.goldFx(-s.price); return;
      }
      case 'reroll': { const k = a.dataset.k, c = this.rerollCost(k); if (G.gold < c) return; G.gold -= c; B.rerolls[k] = (B.rerolls[k] || 0) + 1; this.genFence(k); AU.click(); this.renderBench(); this.goldFx(-c); return; }
      case 'gemgold': { const c = gemGoldPrice(); if (G.gold < c) return; G.gold -= c; G.gems++; B.gemBuys = (B.gemBuys || 0) + 1; G.stats.gems = (G.stats.gems || 0) + 1; AU.loot(3); this.renderBench(); this.goldFx(-c); this.gemFx(1); return; }
    }
    $('tip').classList.add('hidden');
    this.renderBench();
  },
};
// Co-op: each player has their own stall stock and visit counters. These bench fields are the player in hand's own
// (P.shop), like G's per-player fields; the screen shows yours (outside asPlayer, P is you).
const NOSHOP = {};
function shopOf(p) { return p ? (p.shop || (p.shop = {})) : NOSHOP; }
for (const k of ['fparts', 'fguns', 'supplies', 'rerolls', 'gemBuys']) Object.defineProperty(UI.bench, k, { get() { return shopOf(P)[k]; }, set(v) { shopOf(P)[k] = v; }, enumerable: true, configurable: true });

// ---------------- live canvases: bench gun + title exploded view ----------------
const TitleGun = {
  gun: null, t: 0, run: false, pulse: null,
  start() { this.run = true; this.t = 0; this.gun = makeGun({ rarity: 2 + Math.floor(rnd() * 2), level: 1, matchChance: .35 }); },
  stop() { this.run = false; },
  fit(cv) {
    const r = cv.getBoundingClientRect(); const w = Math.round(r.width * DPR), h = Math.round(r.height * DPR);
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    return [r.width, r.height];
  },
  drawGunIn(cv, g, ex, extra, margin = 10, fill = .86) {
    const [W, H] = this.fit(cv); if (W < 10) return;
    const c = cv.getContext('2d'); c.setTransform(DPR, 0, 0, DPR, 0, 0); c.clearRect(0, 0, W, H);
    const Gm = GEO[g.type];
    const minX = Gm.x0 - Gm.sl - 4 - margin, maxX = Gm.x1 + Gm.L + 12 + margin, minY = Gm.y0 - 9 - margin, maxY = Gm.y1 + 18 + margin;
    const s = Math.min(W * fill / (maxX - minX), H * .8 / (maxY - minY));
    const ox = W / 2 - (minX + maxX) / 2 * s, oy = H * .5 - (minY + maxY) / 2 * s;
    const bob = Math.sin(G.time * 1.6) * 3;
    c.save(); c.translate(ox, oy + bob); c.scale(s, s); c.lineWidth = 2.2 / s; c.lineJoin = 'round';
    drawGun(c, g, { t: G.time, explode: ex, glow: 12 });
    if (extra) extra(c, Gm, s);
    c.restore();
    return { c, ox, oy: oy + bob, s, Gm, W, H };
  },
  frame() {
    // title: a gun that comes apart and labels its parts
    if (this.run && G.state === 'title') {
      const cyc = 5.5, prev = this.t; this.t += 1 / 60;
      if (Math.floor(this.t / cyc) !== Math.floor(prev / cyc)) this.gun = makeGun({ rarity: 2 + Math.floor(rnd() * 2.4), level: 1, matchChance: .35 });
      const k = (this.t % cyc) / cyc;
      const ease = x => x < .5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2;
      const ex = k < .12 ? 0 : k < .3 ? ease((k - .12) / .18) : k < .84 ? 1 : k < .97 ? 1 - ease((k - .84) / .13) : 0;
      const R = this.drawGunIn($('titleGun'), this.gun, ex, null, 26, .9);
      if (R) this.labels(R, this.gun, ex, clamp((ex - .55) / .45, 0, 1));
    }
    // bench: live gun with hovered-part preview
    if ((G.state === 'shop' || G.state === 'inv') && $('benchCv')) {
      const B = UI.bench, g = B.sel; if (!g) return;
      let show = g;
      if (B.hover && B.hover.kind === 'part' && canInstall(g, B.hover).ok) show = { ...g, parts: { ...g.parts, [B.hover.slot]: B.hover }, ver: -1 };
      if (B.hoverRemove) show = { ...g, parts: { ...g.parts, [B.hoverRemove]: null }, ver: -1 };
      const target = B.hoverSlot ? .6 : 0;
      this.ex = (this.ex || 0) + (target - (this.ex || 0)) * .15;
      const hl = (B.hover && show !== g) ? B.hover.slot : B.hoverSlot;
      this.drawGunIn($('benchCv'), show, this.ex, (c, Gm) => {
        if (hl && show.parts[hl]) {
          c.save(); const o = EXPLODE[hl]; c.translate(o[0] * this.ex, o[1] * this.ex);
          c.shadowColor = '#f3c544'; c.shadowBlur = 16 + 6 * Math.sin(G.time * 8); c.globalAlpha = .9;
          drawPartOn(c, Gm, show.parts[hl], G.time); c.restore();
        }
      }, 12, .8);
    }
  },
  labels(R, g, ex, a) {
    if (a <= 0) return;
    const { c, ox, oy, s, Gm, W, H } = R;
    c.save(); c.setTransform(DPR, 0, 0, DPR, 0, 0); c.globalAlpha = a;
    const anchors = { barrel: [Gm.x1 + Gm.L * .6, Gm.cy], mag: [Gm.mx + Gm.mw / 2, Gm.y1 + Gm.mh * .7], grip: [Gm.gx - 3, Gm.y1 + 9], sight: [Gm.sx + 4, Gm.y0 - 4], stock: [Gm.x0 - Gm.sl * .6, (Gm.y0 + Gm.y1) / 2], accessory: [Gm.x1 + Gm.L * .45, Gm.cy + Gm.th / 2 + 2], element: [Gm.x0 + (Gm.x1 - Gm.x0) * .3, Gm.y0 + 2] };
    const LDIR = { barrel: [1, -.15], accessory: [.7, .9], mag: [.15, 1], grip: [-.6, 1], stock: [-1, -.1], element: [-.75, -1], sight: [.45, -1] };
    const L = Math.max(46, Math.min(80, s * 9));
    for (const sl of SLOTS) {
      const p = g.parts[sl]; if (!p) continue;
      const o = EXPLODE[sl], d = LDIR[sl], dl = Math.hypot(d[0], d[1]);
      const px = ox + (anchors[sl][0] + o[0] * ex) * s, py = oy + (anchors[sl][1] + o[1] * ex) * s;
      const lx = px + d[0] / dl * L, ly = py + d[1] / dl * L;
      c.strokeStyle = '#ffffff70'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(px, py); c.lineTo(lx, ly); c.stroke();
      c.fillStyle = '#fff'; c.beginPath(); c.arc(px, py, 3, 0, 7); c.fill();
      const al = d[0] > .3 ? 'left' : d[0] < -.3 ? 'right' : 'center';
      const tx = lx + (al === 'left' ? 6 : al === 'right' ? -6 : 0), ty = ly + (d[1] > .3 ? 12 : d[1] < -.3 ? -16 : 0);
      c.textAlign = al; c.textBaseline = 'middle'; c.lineJoin = 'round';
      c.font = '600 13px "Chakra Petch", sans-serif'; c.lineWidth = 4; c.strokeStyle = '#0d0f12';
      const nm = SLOT_NAMES[sl].toUpperCase();
      c.strokeText(nm, tx, ty - 8); c.fillStyle = '#a29c8f'; c.fillText(nm, tx, ty - 8);
      c.font = '700 15px "Chakra Petch", sans-serif';
      const sub = partName(p) + (p.brand === g.brand ? '  ×1.25' : '');
      c.strokeText(sub, tx, ty + 9); c.fillStyle = RAR[p.rarity].color; c.fillText(sub, tx, ty + 9);
    }
    // body caption
    const B = BRANDS[g.brand];
    c.textAlign = 'center'; c.font = '600 13px "Chakra Petch", sans-serif'; c.fillStyle = '#a29c8f';
    c.fillText('BODY  ·  sets the brand, type and gimmick', W / 2, H - 34);
    c.font = '700 17px "Chakra Petch", sans-serif'; c.fillStyle = B.col.acc === '#f6f2e8' ? '#f07c1e' : B.col.acc;
    c.fillText(B.name + ' ' + TYPES[g.type].name + '  ·  ' + gunName(g), W / 2, H - 14);
    c.restore();
  },
};
