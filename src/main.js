// ============================================================
// Boot, input, main loop
// ============================================================
function initInput() {
  const keyGuard = ['Space', 'Tab', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'];
  window.addEventListener('keydown', e => {
    if (e.target && (e.target.tagName === 'INPUT')) return;
    if (keyGuard.includes(e.code) && (G.state === 'play' || G.state === 'inv' || G.state === 'shop')) e.preventDefault();
    if (e.code === 'Tab') e.preventDefault();
    LOCAL_INPUT.keys[e.code] = true;
    if (e.repeat) return;
    if (e.code === 'Escape') {
      if (!$('how').classList.contains('hidden')) { $('how').classList.add('hidden'); return; }
      if ((G.state === 'shop' || G.state === 'inv') && UI.bench.pending) { UI.bench.pending = null; UI.renderBench(); return; }
      if (G.state === 'shop') { UI.closeStation(); return; }
      if (G.state === 'play') UI.pause(); else if (G.state === 'paused') UI.resume(); else if (G.state === 'inv') UI.closeInv();
      return;
    }
    if (e.code === 'Tab') { // Tab opens the inventory and closes any menu
      if (!$('how').classList.contains('hidden')) { $('how').classList.add('hidden'); return; }
      if (G.state === 'play') UI.openInv(); else if (G.state === 'inv') UI.closeInv(); else if (G.state === 'shop') UI.closeStation(); else if (G.state === 'paused') UI.resume();
      return;
    }
    if (e.code === 'KeyM') { AU.on = !AU.on; UI.toast('Sound ' + (AU.on ? 'on' : 'off')); return; }
    if (G.state !== 'play') return;
    if (G.vaultUI && vaultKey(e.code)) return; // the vault panel takes digits (code) and E (dial)
    if (e.code === 'KeyE' || e.code === 'KeyF') interactDown();
    if (e.code >= 'Digit1' && e.code <= 'Digit4') switchGun(+e.code.slice(5) - 1);
    if (e.code === 'KeyQ') cycleGun(1);
  });
  window.addEventListener('keyup', e => { LOCAL_INPUT.keys[e.code] = false; if (e.code === 'KeyE' || e.code === 'KeyF') interactUp(); });
  cvs.addEventListener('mousemove', e => { LOCAL_INPUT.mx = e.clientX; LOCAL_INPUT.my = e.clientY; });
  cvs.setAttribute('draggable', 'false');
  cvs.addEventListener('dragstart', e => e.preventDefault());
  document.addEventListener('selectstart', e => { if (!e.target.closest || !e.target.closest('input, textarea')) e.preventDefault(); });
  cvs.addEventListener('dblclick', e => e.preventDefault());
  cvs.addEventListener('mousedown', e => {
    e.preventDefault(); // holding the trigger must never start a selection or an image drag
    const sel = window.getSelection && window.getSelection(); if (sel && sel.rangeCount) sel.removeAllRanges();
    AU.init();
    if (e.button === 0) { LOCAL_INPUT.down = true; LOCAL_INPUT.clicked = true; }
    if (e.button === 2) LOCAL_INPUT.rdown = true;
  });
  window.addEventListener('mouseup', e => { if (e.button === 0) LOCAL_INPUT.down = false; if (e.button === 2) LOCAL_INPUT.rdown = false; });
  cvs.addEventListener('contextmenu', e => e.preventDefault());
  cvs.addEventListener('wheel', e => { if (G.state === 'play') { cycleGun(e.deltaY > 0 ? 1 : -1); e.preventDefault(); } }, { passive: false });
  window.addEventListener('blur', () => { LOCAL_INPUT.keys = {}; LOCAL_INPUT.down = false; LOCAL_INPUT.rdown = false; G.eHold = null; if (G.state === 'play') UI.pause(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden && G.state === 'play') UI.pause(); });
  window.addEventListener('resize', resize);
}

let lastT = 0;
function loop(t) {
  const dt = Math.min(.05, Math.max(0, (t - lastT) / 1000 || 0));
  lastT = t;
  try {
    update(dt);
    draw();
    UI.hud();
    vaultPanelFrame();
    TitleGun.frame();
  } catch (err) {
    console.error(err);
    if (!window.__igpErr) { window.__igpErr = err; UI.toast('Error: ' + err.message, 'bad'); }
  }
  requestAnimationFrame(loop);
}

function boot() {
  cvs = $('game'); ctx = cvs.getContext('2d');
  resize();
  initInput();
  UI.init();
  vaultInitUI();
  UI.showTitle();
  requestAnimationFrame(loop);
  // handle for testing / tinkering from the console
  window.IGP = { G, get P() { return P; }, get ME() { return ME; }, asPlayer, asOwner, mkPlayer, legReset, addBot, findInteract, startHub, leaveHub, worldOn, inMenu, shopOf, gemGoldPrice, enterPortal, canJoin, nPlayers, playerFactor, crowd, bossPlayers, LOOT, missionReward, forLooters, dropFor, canTake, anyNear, bookOf, missionWaveSize, breakCrate, dataTick, enemyLevelF, updateBullets, buyOffer, wantedKilled, playerFell, revivePlayer, updateRevive, coopTarget, teamMarkers, teamHTML, camTarget, spawnAnchor, closestPlayerDist, botThink, REVIVE_T, DOWN_T, nearestPlayer, enemyTarget, LOCAL_INPUT, UI, AU, devMissions, missionSetup, missionTick, callSupply, supplyHit, supplyTargetFor, pressTerminal, dataLedger, vaultPress, vaultGame, vaultWire, vaultDigit, vaultOrderPress, vaultDialStop, vaultKey, vaultPanelFrame, vaultCloseUI, VAULT_GAMES, lowAmmoDrop, lowAmmoChance, ammoFrac, loseInterest, updateEnemies, updateEBullets, killEnemy, missionLines, findInteract, interactDown, MCONST: { SUPPLY_UNLOCK, SUPPLY_FALL, SUPPLY_HP, VAULT_TIME, VAULT_LOCKS, VAULT_MISS, HOLD_R, HOLD_DRAIN, DATA_N, DATA_UPLOAD, AMMO_LOW, WAVE_K, ENEMY_HP_K }, ENEMIES, diffStripVal: () => UI.dShow, switchGun, equipLoot, openLootable, openChest, pressBeacon, ammoTypes, gunImage, partImage, updateBoss, nestUpdate, holdTick, smallLoot, needs, capRoom, enemiesAlive, bossTotalHp, wantedHpMul, enemyCap, findInteract, collectLoot, updatePickups, CURSE_SHIFTS, curseShift, synBounceWall, SYN, SYN_BY, synergiesOn, synFound, synScan, synSave, synWouldComplete, synSlots, synRate, FIT, curseRoll, makeCursed, curseUpdate, upPerk, upcycleRarity, upcycleMake, upcycleOk, scrapValue, waveScale, wantedHpMul, spawnTick, UP_MAX, UP_COST, rankDiamonds, TYPES, fireGun, bulletHit, explode, startReload, itemCard, gunRarity, WORLD, CURSES, gunName, missionLines, navTarget, losClear, inBldBox, hitWall, bldAt, genMissions, startHub, leaveHub, genGemOffers, buyUpgrade, upCost, trackRank, STORES, HUB, LEGENDARIES, offhandGun, legFx, bossForStage, updateWanted, BOSSES, isFinalStage, LEGENDARIES, offhandGun, legFx, makeGun, makePart, stats, computeStats, input, update, draw, newRun, startStage, enterPortal, summonBoss, killEnemy, spawnEnemy, slotAllowed, touch, LEG, BRANDS, SLOTS, ZOOM: () => ZOOM, diffNow, itemLevel, canInstall, previewInstall, doInteract, interactDown, interactUp, nextStage, gunRarity, dropLoot, findInteract, unboltFee, enemyLevel, costScale, hurtPlayer, stats };
}
boot();
