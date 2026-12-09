// ============================================================
// Procedural gun art — every part drawn in its own brand style
// Gun points +x, origin = top of the grip (where the hand is)
// ============================================================
const GEO = {
  pistol:   { x0: -8,  x1: 14, y0: -9,  y1: 0, L: 12, th: 4,   cy: -6, gx: -3, mx: 1,  mw: 5, mh: 8,  sx: 1,  sl: 0 },
  smg:      { x0: -12, x1: 16, y0: -9,  y1: 1, L: 14, th: 4,   cy: -5, gx: -5, mx: 6,  mw: 5, mh: 13, sx: 0,  sl: 14 },
  ar:       { x0: -14, x1: 22, y0: -9,  y1: 1, L: 22, th: 4,   cy: -5, gx: -5, mx: 10, mw: 6, mh: 14, sx: 3,  sl: 18 },
  shotgun:  { x0: -14, x1: 18, y0: -10, y1: 1, L: 24, th: 6,   cy: -6, gx: -5, mx: 8,  mw: 7, mh: 9,  sx: 2,  sl: 18 },
  sniper:   { x0: -14, x1: 24, y0: -8,  y1: 1, L: 36, th: 3.4, cy: -4.5, gx: -5, mx: 12, mw: 5, mh: 10, sx: 3, sl: 20 },
  launcher: { x0: -18, x1: 26, y0: -14, y1: 3, L: 9,  th: 17,  cy: -5.5, gx: -2, mx: 12, mw: 9, mh: 9, sx: 4, sl: 10 },
};
const OUT = '#141210';

function bp(c) { c.beginPath(); }
function RR(c, x, y, w, h, r) {
  if (c.roundRect) c.roundRect(x, y, w, h, r);
  else { r = Math.min(r, w / 2, h / 2); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
}
function fillStroke(c, fill, stroke = OUT) { c.fillStyle = fill; c.fill(); if (stroke) { c.strokeStyle = stroke; c.stroke(); } }
function poly(c, pts) { c.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]); c.closePath(); }
function box(c, x, y, w, h, fill, r = 0, stroke = OUT) { bp(c); r ? RR(c, x, y, w, h, r) : c.rect(x, y, w, h); fillStroke(c, fill, stroke); }
function dot(c, x, y, r, fill, stroke = null) { bp(c); c.arc(x, y, r, 0, Math.PI * 2); fillStroke(c, fill, stroke); }
function line(c, x1, y1, x2, y2, col, w) { const lw = c.lineWidth; c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.strokeStyle = col; if (w) c.lineWidth = w; c.stroke(); c.lineWidth = lw; }
function hazard(c, x, y, w, h, a, b) {
  c.save(); bp(c); c.rect(x, y, w, h); c.clip();
  c.fillStyle = a; c.fillRect(x, y, w, h); c.fillStyle = b;
  for (let i = -h; i < w + h; i += 4) { bp(c); poly(c, [x + i, y + h, x + i + 2, y + h, x + i + 2 + h, y, x + i + h, y]); c.fill(); }
  c.restore(); bp(c); c.rect(x, y, w, h); c.strokeStyle = OUT; c.stroke();
}
function shade(hex, f) { // f<0 darken, f>0 lighten
  const n = parseInt(hex.slice(1), 16); let r = n >> 16, g = n >> 8 & 255, b = n & 255;
  if (f < 0) { r *= 1 + f; g *= 1 + f; b *= 1 + f; } else { r += (255 - r) * f; g += (255 - g) * f; b += (255 - b) * f; }
  return '#' + ((1 << 24) | (Math.round(r) << 16) | (Math.round(g) << 8) | Math.round(b)).toString(16).slice(1);
}

// ---------- BODY ----------
function drawBody(c, G, brand, g) {
  const C = BRANDS[brand].col, x0 = G.x0, x1 = G.x1, y0 = G.y0, y1 = G.y1, w = x1 - x0, h = y1 - y0;
  switch (brand) {
    case 'scrapjaw':
      bp(c); poly(c, [x0, y0 + 2, x0 + 4, y0, x1 - 7, y0, x1 - 3, y0 + 1.5, x1, y0 + 3, x1, y1, x0 + 2, y1, x0, y1 - 2]); fillStroke(c, C.main);
      box(c, x0 + w * .3, y0, 3, h, C.acc, 0); box(c, x1 - 9, y0 + 2, 6, h * .45, C.metal, 0);
      for (let i = 0; i < 4; i++) dot(c, x0 + 3 + i * (w - 6) / 3, y1 - 2, .8, C.acc);
      break;
    case 'dravek':
      bp(c); poly(c, [x0, y0 + 2, x0 + 2, y0, x1 - 2, y0, x1, y0 + 2, x1, y1, x0, y1]); fillStroke(c, C.main);
      box(c, x0 + 3, y0 - 1.6, w - 8, 1.6, C.dark, 0);
      for (let i = 0; i < 3; i++) box(c, x0 + w * .55 + i * 2.6, y0 + h * .3, 1.2, h * .45, C.dark, 0, null);
      box(c, x0 + 2, y0 + h * .55, w * .35, 1.2, C.acc, 0, null);
      break;
    case 'helix':
      box(c, x0, y0, w, h, C.main, h * .45);
      box(c, x0 + 3, y0 + h * .42, w - 6, 1.6, C.acc, .8, null);
      box(c, x0 + w * .6, y0 + 1.5, w * .25, h * .28, '#2b3340', 1, null);
      break;
    case 'gravewood':
      box(c, x0, y0 + h * .4, w, h * .6, C.main, 1.5);
      line(c, x0 + 2, y0 + h * .65, x1 - 4, y0 + h * .62, C.dark, .5); line(c, x0 + 4, y0 + h * .82, x1 - 6, y0 + h * .8, C.dark, .5);
      box(c, x0 + 3, y0, w - 6, h * .45, C.metal, 1);
      box(c, x0 + 3, y0 + h * .4, w - 6, 1.2, C.acc, 0, null);
      dot(c, x0 + w * .55, y0 + h * .22, 1, C.acc);
      break;
    case 'aetherion':
      bp(c); c.moveTo(x0, y1); c.lineTo(x0, y0 + h * .5); c.quadraticCurveTo(x0 + 2, y0, x0 + w * .35, y0); c.lineTo(x1 - 3, y0);
      c.quadraticCurveTo(x1, y0, x1, y0 + h * .4); c.lineTo(x1, y1); c.closePath(); fillStroke(c, C.main);
      c.save(); c.shadowColor = C.acc; c.shadowBlur = 6; line(c, x0 + 3, y0 + h * .55, x1 - 3, y0 + h * .35, C.acc, 1.2); c.restore();
      box(c, x0 + w * .15, y0 + 1.5, w * .3, h * .22, C.metal, 1, null);
      break;
    case 'tossco':
      box(c, x0, y0, w, h, C.main, 3);
      dot(c, x0 + w * .55, y0 + h * .5, Math.min(h * .32, 4), C.acc, OUT); dot(c, x0 + w * .55, y0 + h * .5, Math.min(h * .13, 1.6), C.main);
      box(c, x0 + 3, y1 - 2.2, w - 6, 1.2, C.acc, .6, null);
      break;
    case 'blastwerk':
      box(c, x0, y0, w, h, C.main, 1.2);
      hazard(c, x0 + w * .45, y0 + 1.5, w * .3, h - 3, C.acc, C.dark);
      box(c, x0 + 2, y0 + 1.5, w * .3, h * .35, C.metal, .6);
      break;
    case 'zavod':
      bp(c); poly(c, [x0, y0 + 3, x0 + 5, y0, x1 - 1, y0, x1, y0 + 1, x1, y1, x0 + 3, y1]); fillStroke(c, C.main);
      for (let i = 0; i < 5; i++) line(c, x0 + 6 + i * 3, y0 + 1.5, x0 + 6 + i * 3, y1 - 1.5, C.dark, .8);
      box(c, x1 - w * .3, y0 + 1.5, w * .25, 1.6, C.acc, 0, null);
      break;
  }
}

// ---------- BARREL ----------
function drawBarrel(c, G, p) {
  const C = BRANDS[p.brand].col, x = G.x1 - 1, L = G.L, th = G.th, cy = G.cy, y = cy - th / 2;
  const launcher = G === GEO.launcher;
  switch (p.brand) {
    case 'scrapjaw':
      box(c, x, y, L, th, C.metal, 0); box(c, x + L * .25, y - .6, 2.4, th + 1.2, C.acc, 0); box(c, x + L * .65, y - .6, 2, th + 1.2, C.acc, 0);
      bp(c); poly(c, [x + L, y - .8, x + L + 2.5, y - .4, x + L + 2, y + th + .8, x + L, y + th + .4]); fillStroke(c, C.main);
      break;
    case 'dravek':
      box(c, x, y + .4, L, th - .8, C.metal, 0);
      box(c, x, y - 1, L * .7, th * .55 + 1, C.main, .6);
      for (let i = 0; i < 4; i++) dot(c, x + 2.5 + i * (L * .7 - 4) / 3, y + th * .12, .55, C.dark);
      box(c, x + L - 1, y - .6, 3, th + 1.2, C.dark, .5);
      break;
    case 'helix':
      box(c, x, y + .3, L, th - .6, C.main, th / 2);
      box(c, x + L * .45, y - .4, 1.6, th + .8, C.acc, .4);
      bp(c); poly(c, [x + L * .7, y, x + L * .9, y - 2.4, x + L, y - 2.4, x + L, y]); fillStroke(c, C.metal);
      box(c, x + L, y - .3, 2, th + .6, C.metal, .8);
      break;
    case 'gravewood':
      box(c, x, y + .4, L + 2, th - .8, C.metal, 0); line(c, x + 1, y + th * .35, x + L + 1, y + th * .35, shade(C.metal, .4), .5);
      box(c, x - 1, y + th * .5, L * .55, th * .9, C.main, 1.2);
      dot(c, x + L + 1.5, y - .6, .7, C.acc);
      break;
    case 'aetherion':
      box(c, x, y + .3, L, th - .6, C.metal, 1);
      c.save(); c.shadowColor = C.acc; c.shadowBlur = 5;
      for (let i = 0; i < 3; i++) box(c, x + 2 + i * (L - 5) / 2, y - .8, 1.6, th + 1.6, C.acc, .6, null);
      c.restore(); box(c, x + L - 1, y - .2, 2.6, th + .4, C.main, 1);
      break;
    case 'tossco':
      box(c, x, y, L, th, C.main, th * .45); box(c, x + L - 2, y - .3, 3, th + .6, C.acc, 1.2);
      dot(c, x + L * .4, y + th / 2, Math.min(1.2, th * .3), C.acc);
      break;
    case 'blastwerk':
      box(c, x, y - .8, L, th + 1.6, C.main, .6);
      box(c, x + L - 1, y - 1.6, 4, th + 3.2, C.metal, .4);
      for (let i = 0; i < 2; i++) box(c, x + L, y - .6 + i * (th + 1.2) / 2, 3, .9, C.dark, 0, null);
      hazard(c, x + 1.5, y - .4, L * .35, 2.2, C.acc, C.dark);
      break;
    case 'zavod': {
      const n = launcher ? 4 : 3, tt = Math.max(1.3, th / n * 1.05);
      for (let i = 0; i < n; i++) box(c, x, cy - (n * tt) / 2 + i * tt, L + (i % 2) * 1.5, tt, C.metal, tt / 2);
      box(c, x + L * .3, cy - (n * tt) / 2 - .6, 2.4, n * tt + 1.2, C.main, .4);
      box(c, x + L * .75, cy - (n * tt) / 2 - .6, 2, n * tt + 1.2, C.main, .4);
      break;
    }
  }
}

// ---------- MAG ----------
function drawMag(c, G, p) {
  const C = BRANDS[p.brand].col, x = G.mx, y = G.y1 - .5, w = G.mw, h = G.mh;
  switch (p.brand) {
    case 'scrapjaw': box(c, x, y, w, h * .45, C.metal, 0); dot(c, x + w / 2, y + h * .55, Math.max(w * .85, 4), C.main, OUT); dot(c, x + w / 2, y + h * .55, Math.max(w * .3, 1.4), C.acc); break;
    case 'dravek': box(c, x, y, w, h, C.main, .6); box(c, x, y + h - 1.6, w, 1.6, C.dark, 0); break;
    case 'helix': bp(c); poly(c, [x, y, x + w, y, x + w + 2, y + h, x + 2, y + h]); fillStroke(c, C.main); box(c, x + 1, y + h * .35, w - .5, 1.2, C.acc, 0, null); break;
    case 'gravewood': box(c, x - 1, G.y0 + 1.5, w + 2, (G.y1 - G.y0) * .6, C.metal, 1.8); for (let i = 0; i < 3; i++) line(c, x + i * (w / 2), G.y0 + 2.2, x + i * (w / 2), G.y0 + (G.y1 - G.y0) * .55, OUT, .4); box(c, x, y, w, h * .35, C.main, .6); break;
    case 'aetherion': box(c, x, y, w, h, C.metal, w * .4); c.save(); c.shadowColor = C.acc; c.shadowBlur = 6; box(c, x + w * .25, y + 1.5, w * .5, h - 3, C.acc, w * .2, null); c.restore(); break;
    case 'tossco': box(c, x, y, w, h, C.main, 1.8); box(c, x + .6, y + h * .3, w - 1.2, h * .35, C.acc, .5, null); break;
    case 'blastwerk': box(c, x - .5, y, w + 1, h, C.main, .4); hazard(c, x, y + h * .55, w, h * .3, C.acc, C.dark); break;
    case 'zavod': bp(c); c.moveTo(x, y); c.lineTo(x + w, y); c.quadraticCurveTo(x + w + 3, y + h * .6, x + w + 5, y + h * 1.15); c.lineTo(x + 5 - .5, y + h * 1.2); c.quadraticCurveTo(x + 1.5, y + h * .6, x, y); c.closePath(); fillStroke(c, C.main); for (let i = 1; i < 4; i++) line(c, x + i * 1.5, y + i * h * .25, x + w + i * 1.5 - .5, y + i * h * .25, C.dark, .5); break;
  }
}

// ---------- GRIP ----------
function drawGrip(c, G, p) {
  const C = BRANDS[p.brand].col, x = G.gx, y = G.y1 - .5;
  const pts = (w1, w2, h, back) => [x - w1 / 2, y, x + w1 / 2, y, x + w2 / 2 - back, y + h, x - w2 / 2 - back, y + h];
  switch (p.brand) {
    case 'scrapjaw': bp(c); poly(c, pts(6, 6, 11, 3)); fillStroke(c, C.metal); for (let i = 0; i < 3; i++) box(c, x - 3.4 - i * .9, y + 2 + i * 3, 6.4, 1.4, C.acc, 0); break;
    case 'dravek': bp(c); poly(c, pts(6, 6.5, 12, 3.5)); fillStroke(c, C.main); for (let i = 0; i < 4; i++) line(c, x - 2.5 - i * .8, y + 2.5 + i * 2.4, x + 2 - i * .8, y + 2.5 + i * 2.4, C.dark, .6); break;
    case 'helix': bp(c); c.moveTo(x - 3, y); c.lineTo(x + 3, y); c.quadraticCurveTo(x + 1, y + 7, x - 1, y + 12); c.lineTo(x - 6.5, y + 12); c.quadraticCurveTo(x - 4, y + 6, x - 3, y); c.closePath(); fillStroke(c, C.main); box(c, x - 6, y + 10.6, 5.5, 1.4, C.acc, .6, null); break;
    case 'gravewood': bp(c); c.moveTo(x - 3, y); c.lineTo(x + 3.2, y); c.quadraticCurveTo(x + 1, y + 8, x - 2, y + 12.5); c.quadraticCurveTo(x - 6, y + 13.5, x - 7, y + 11); c.quadraticCurveTo(x - 4.5, y + 6, x - 3, y); c.closePath(); fillStroke(c, C.main); dot(c, x - 2.2, y + 5, .8, C.acc); line(c, x - 1, y + 2, x - 4, y + 10, C.dark, .4); break;
    case 'aetherion': bp(c); poly(c, pts(5.5, 4.5, 12, 4)); fillStroke(c, C.main); c.save(); c.shadowColor = C.acc; c.shadowBlur = 4; line(c, x + 1.6, y + 1.5, x - 1.8, y + 10.5, C.acc, .9); c.restore(); break;
    case 'tossco': bp(c); RR(c, x - 3.5, y - .5, 6.5, 12.5, 3); fillStroke(c, C.main); box(c, x - 2.6, y + 3, 4.6, 5, C.acc, 1.5, null); break;
    case 'blastwerk': bp(c); poly(c, pts(7.5, 8, 11, 2.5)); fillStroke(c, C.main); box(c, x - 5.5, y + 8.5, 8, 2.5, C.metal, .4); break;
    case 'zavod': bp(c); poly(c, pts(6, 6, 11.5, 3)); fillStroke(c, C.metal); box(c, x - 4.2, y + 2, 5.2, 7.5, C.main, .6); break;
  }
}

// ---------- SIGHT ----------
function drawSight(c, G, p) {
  const C = BRANDS[p.brand].col, x = G.sx, y = G.y0;
  const big = G === GEO.sniper ? 1.5 : 1;
  switch (p.brand) {
    case 'scrapjaw': box(c, x - 4, y - 2.5, 1.6, 2.5, C.metal, 0); box(c, x + 8, y - 2.8, 1.6, 2.8, C.metal, 0); dot(c, x + 8.8, y - 3, .6, C.acc); break;
    case 'dravek': box(c, x - 1, y - 1, 9, 1, C.dark, 0); box(c, x, y - 4.6, 7, 3.8, C.main, .8); dot(c, x + 6, y - 2.7, .9, '#ff3b2f'); break;
    case 'helix': box(c, x - 4 * big, y - 1.2, 2, 1.2, C.metal, 0); box(c, x + 7 * big, y - 1.2, 2, 1.2, C.metal, 0); box(c, x - 6 * big, y - 5, 18 * big, 4, C.main, 2); box(c, x - 6 * big, y - 5.4, 2.6, 4.8, C.acc, 1); box(c, x + 12 * big - 2, y - 5.4, 2.6, 4.8, C.acc, 1); break;
    case 'gravewood': box(c, x - 2, y - 1.2, 1.4, 1.2, C.metal, 0); box(c, x + 9 * big, y - 1.2, 1.4, 1.2, C.metal, 0); box(c, x - 5 * big, y - 4.2, 18 * big, 3, C.acc, 1.4); dot(c, x + 13 * big, y - 2.7, 1, '#9ad1ff'); break;
    case 'aetherion': box(c, x + 1, y - 1.5, 4, 1.5, C.metal, 0); c.save(); c.shadowColor = C.acc; c.shadowBlur = 6; bp(c); c.arc(x + 3, y - 5, 3.2, 0, Math.PI * 2); c.strokeStyle = C.acc; c.lineWidth *= 1.6; c.stroke(); c.restore(); break;
    case 'tossco': box(c, x, y - 1.5, 3, 1.5, C.main, 0); dot(c, x + 1.5, y - 3.8, 2.4, C.main, OUT); dot(c, x + 1.5, y - 3.8, 1, '#111'); break;
    case 'blastwerk': box(c, x - 2, y - 5.5, 10 * big, 5.5, C.main, .6); box(c, x + 10 * big - 3, y - 4.8, 2.4, 4, C.metal, .4); hazard(c, x - 1.5, y - 2, 6, 1.6, C.acc, C.dark); break;
    case 'zavod': box(c, x, y - 1.5, 8, 1.5, C.dark, 0); box(c, x + 1, y - 5, 6, 3.6, C.main, .5); dot(c, x + 7.2, y - 3.2, 1.8, C.metal, OUT); dot(c, x + 7.2, y - 3.2, .7, '#ffd6a0'); break;
  }
}

// ---------- STOCK ----------
function drawStock(c, G, p) {
  const C = BRANDS[p.brand].col, x = G.x0 + .5, y0 = G.y0 + 1, y1 = G.y1, L = G.sl;
  if (!L) return;
  const h = y1 - y0;
  switch (p.brand) {
    case 'scrapjaw': line(c, x, y0 + 2, x - L, y0 + 1, C.metal, 1.6); line(c, x, y1 - 2, x - L, y1 + 1, C.metal, 1.6); box(c, x - L - 2, y0 - .5, 3, h + 3, C.main, 0); box(c, x - L * .55, y0 + 1, 2, h - 2, C.acc, 0); break;
    case 'dravek': bp(c); poly(c, [x, y0, x - L, y0 + 1, x - L, y1 + 3, x - L + 2.5, y1 + 3, x - L + 2.5, y0 + 3, x, y0 + 3]); fillStroke(c, C.main); line(c, x, y1 - 1, x - L + 2, y1 + 2.5, C.main, 1.6); break;
    case 'helix': bp(c); c.moveTo(x, y0); c.quadraticCurveTo(x - L * .6, y0 - 1, x - L, y0 + 1); c.lineTo(x - L, y1 + 3); c.quadraticCurveTo(x - L * .5, y1 + 1, x, y1); c.closePath(); fillStroke(c, C.main); bp(c); RR(c, x - L * .7, y0 + h * .3, L * .45, h * .45, 2); fillStroke(c, '#20262e'); break;
    case 'gravewood': bp(c); c.moveTo(x, y0 + 1); c.lineTo(x - L, y0 + 2.5); c.quadraticCurveTo(x - L - 1.5, y0 + h * .7, x - L, y1 + 4.5); c.lineTo(x - L * .4, y1 + 1.5); c.lineTo(x, y1); c.closePath(); fillStroke(c, C.main); line(c, x - 2, y0 + 3.5, x - L + 2, y0 + 4.5, C.dark, .4); box(c, x - L - 1.2, y0 + 2.2, 1.8, h + 2.2, C.dark, .4); break;
    case 'aetherion': bp(c); c.moveTo(x, y0 + 1); c.quadraticCurveTo(x - L * .5, y0 - 1, x - L, y0 + h * .3); c.quadraticCurveTo(x - L * .8, y1 + 3, x, y1); c.closePath(); fillStroke(c, C.main); c.save(); c.shadowColor = C.acc; c.shadowBlur = 4; line(c, x - 2, y0 + h * .5, x - L * .7, y0 + h * .45, C.acc, .9); c.restore(); break;
    case 'tossco': box(c, x - L, y0 + .5, L + 1, h + 1.5, C.main, 3); box(c, x - L + 1.5, y0 + h * .4, L * .5, 2, C.acc, 1, null); break;
    case 'blastwerk': box(c, x - L, y0, L + 1, h + 1, C.main, .6); box(c, x - L - 2.5, y0 - 1, 3, h + 3.5, C.metal, .8); break;
    case 'zavod': bp(c); poly(c, [x, y0, x - L + 2, y0, x - L, y0 + 2, x - L, y1 + 2.5, x - L * .4, y1 + 1, x, y1]); fillStroke(c, C.main); for (let i = 0; i < 3; i++) line(c, x - 3 - i * 3, y0 + 1, x - 3 - i * 3, y1, C.dark, .6); break;
  }
}

// ---------- ACCESSORY ----------
function drawAccessory(c, G, p) {
  const C = BRANDS[p.brand].col, bx = G.x1, by = G.cy + G.th / 2, L = G.L;
  const kind = p.leg ? p.leg : p.special || p.acc;
  if (kind === 'bayonet') {
    box(c, bx + L * .55, by - .2, 3, 2.4, C.main, .4);
    bp(c); poly(c, [bx + L * .55 + 2.5, by + .2, bx + L + 9, by + 1.2, bx + L * .55 + 2.5, by + 2.4]); fillStroke(c, '#d9dee3');
    return;
  }
  if (kind === 'grenadier') {
    box(c, bx, by + .2, L * .7, 3.6, C.main, 1.2); box(c, bx + L * .7 - .5, by, 2, 4, C.metal, .5); return;
  }
  if (kind === 'fractal') {
    box(c, bx + 1, by + .3, L * .5, 3.4, C.main, 1); line(c, bx + 3, by + 2, bx + 6, by + 1, '#ff9c27', .5); line(c, bx + 3, by + 2, bx + 6, by + 3, '#ff9c27', .5); dot(c, bx + 6.4, by + 1, .7, '#ffd23f'); dot(c, bx + 6.4, by + 3, .7, '#ffd23f'); return;
  }
  if (kind === 'akimbo') {
    box(c, bx + 1, by + .2, 3, 4.2, '#2b2b30', .6); box(c, bx + 4, by + 1.2, L * .45, 2, '#ff9c27', .6); box(c, bx + 4 + L * .45, by + .4, 2, 3.6, '#2b2b30', .6); return;
  }
  if (kind === 'lucky') {
    line(c, bx + 2, by, bx + 3, by + 3, '#c9a64a', .5); dot(c, bx + 3.2, by + 4.6, 2, '#ffd34a', OUT); dot(c, bx + 3.2, by + 4.6, .8, '#7a5a10'); return;
  }
  const light = { dmg: '#ff5a3a', rate: '#ffd23f', acc: '#ff2a2a', mag: '#9ad1ff', crit: '#ff4fa0', reload: '#7cff8a', elem: '#c66bff', pel: '#ffb23f', cdmg: '#ff4fa0', pierce: '#e8e8e8', splash: '#ff8a2a', home: '#6bffea', speed: '#9ad1ff' }[kind] || '#fff';
  box(c, bx + 1.5, by + .2, 6.5, 3.2, C.main, .8);
  c.save(); c.shadowColor = light; c.shadowBlur = 5; dot(c, bx + 6.8, by + 1.8, .9, light); c.restore();
  if (kind === 'dmg' || kind === 'pel' || kind === 'speed') box(c, bx + L - .5, G.cy - G.th / 2 - .6, 2.6, G.th + 1.2, C.main, .4);
}

// ---------- ELEMENT ----------
function elemColor(e, t = 0) {
  if (e === 'prism') return ELEMENTS[ELEM_IDS[Math.floor(t * 4) % 5]].color;
  return ELEMENTS[e] ? ELEMENTS[e].color : '#fff';
}
function drawElementOnGun(c, G, p, t) {
  const col = elemColor(p.elem, t), x = G.x0 + (G.x1 - G.x0) * .28, y = G.y0 + (G.y1 - G.y0) * .18;
  c.save(); c.shadowColor = col; c.shadowBlur = 7;
  box(c, x, y, 5, (G.y1 - G.y0) * .55, '#1a1d22', 1);
  box(c, x + 1, y + 1, 3, (G.y1 - G.y0) * .55 - 2, col, .6, null);
  c.restore();
}
function drawChip(c, p, t = 0) { // standalone chip (icons)
  const col = elemColor(p.elem, t), C = BRANDS[p.brand].col;
  for (let i = 0; i < 5; i++) { box(c, -7 + i * 3.2, -7.5, 1.2, 2.2, '#c8b26a', 0, null); box(c, -7 + i * 3.2, 5.3, 1.2, 2.2, '#c8b26a', 0, null); }
  box(c, -9, -5.5, 18, 11, C.main, 1.5);
  c.save(); c.shadowColor = col; c.shadowBlur = 8; box(c, -5, -3, 10, 6, col, 1.2); c.restore();
  box(c, -9, -5.5, 3, 11, C.dark, 1, null);
}

// ---------- whole gun ----------
// opts: { t, explode (0..1), glow (px), only: slot }
const EXPLODE = { stock: [-14, 0], grip: [-5, 13], mag: [3, 16], barrel: [15, 0], sight: [0, -13], accessory: [12, 12], element: [-2, -16] };

function drawGun(c, g, opts = {}) {
  const G = GEO[g.type], t = opts.t || 0, ex = opts.explode || 0;
  const order = ['stock', 'grip', 'mag', 'body', 'barrel', 'accessory', 'sight', 'element'];
  for (const s of order) {
    if (s === 'body') {
      c.save(); if (ex) c.translate(0, 0); drawBody(c, G, g.brand, g); c.restore();
      if (!g.parts.element && g.innate) drawElementOnGun(c, G, { elem: g.innate, brand: g.brand }, t);
      if (BRANDS[g.brand].gyro) { c.save(); c.shadowColor = '#ffd23f'; c.shadowBlur = 5; box(c, G.x0 + (G.x1 - G.x0) * .28, G.y0 + 2, 4, 2, '#ffd23f', .5, null); c.restore(); }
      continue;
    }
    const p = g.parts[s]; if (!p) continue;
    c.save();
    if (ex) { const o = EXPLODE[s]; c.translate(o[0] * ex, o[1] * ex); }
    if (p.leg && opts.glow !== false) { c.shadowColor = '#ff9c27'; c.shadowBlur = opts.glow || 6; }
    if (p.cursed && opts.glow !== false) { c.shadowColor = '#ff2e63'; c.shadowBlur = (opts.glow || 6) + 2; }
    drawPartOn(c, G, p, t);
    c.restore();
  }
}
function drawPartOn(c, G, p, t) {
  switch (p.slot) {
    case 'barrel': drawBarrel(c, G, p); break;
    case 'mag': drawMag(c, G, p); break;
    case 'grip': drawGrip(c, G, p); break;
    case 'sight': drawSight(c, G, p); break;
    case 'stock': drawStock(c, G, p); break;
    case 'accessory': drawAccessory(c, G, p); break;
    case 'element': drawElementOnGun(c, G, p, t); break;
  }
}

// ---------- cropped image rendering (cached) ----------
const IMG_CACHE = new Map();
const SCRATCH = document.createElement('canvas');
SCRATCH.width = 480; SCRATCH.height = 280;
function cropFit(drawFn, W, H, pad = 4, maxScale = 99) {
  const s = SCRATCH, c = s.getContext('2d', { willReadFrequently: true });
  c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, s.width, s.height);
  // every picture starts from a clean canvas: a glow (shadow), alpha or filter left over from the
  // previous drawing (a cursed part's pink, say) used to leak into the next gun and get cached with it
  c.save();
  c.shadowBlur = 0; c.shadowColor = 'rgba(0,0,0,0)'; c.shadowOffsetX = c.shadowOffsetY = 0; c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; c.filter = 'none'; c.setLineDash([]);
  const sc = 3.5; c.translate(200, s.height / 2); c.scale(sc, sc); c.lineWidth = 1.6 / sc * 1.4; c.lineJoin = 'round';
  drawFn(c);
  c.restore();
  c.setTransform(1, 0, 0, 1, 0, 0);
  const d = c.getImageData(0, 0, s.width, s.height).data;
  let x0 = s.width, y0 = s.height, x1 = 0, y1 = 0;
  for (let y = 0; y < s.height; y += 2) for (let x = 0; x < s.width; x += 2) {
    if (d[(y * s.width + x) * 4 + 3] > 20) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  }
  const out = document.createElement('canvas'); out.width = W; out.height = H;
  if (x1 <= x0) return out;
  x0 = Math.max(0, x0 - 2); y0 = Math.max(0, y0 - 2); x1 = Math.min(s.width, x1 + 3); y1 = Math.min(s.height, y1 + 3);
  const bw = x1 - x0, bh = y1 - y0, k = Math.min((W - pad * 2) / bw, (H - pad * 2) / bh, maxScale);
  const oc = out.getContext('2d'); oc.imageSmoothingQuality = 'high';
  oc.drawImage(s, x0, y0, bw, bh, (W - bw * k) / 2, (H - bh * k) / 2, bw * k, bh * k);
  return out;
}
function gunImage(g, W = 220, H = 110) {
  const key = 'g' + g.id + ':' + (g.ver || 0) + ':' + W + 'x' + H;
  let u = IMG_CACHE.get(key);
  if (!u) { u = cropFit(c => drawGun(c, g, { glow: 8 }), W, H, 6, 1.4).toDataURL(); IMG_CACHE.set(key, u); }
  return u;
}
function partImage(p, W = 84, H = 56) {
  const key = 'p' + p.id + ':' + W + 'x' + H;
  let u = IMG_CACHE.get(key);
  if (!u) {
    u = cropFit(c => {
      if (p.slot === 'element') { drawChip(c, p); return; }
      const G = GEO[p.type || (p.slot === 'stock' ? 'ar' : 'ar')];
      if (p.leg) { c.shadowColor = '#ff9c27'; c.shadowBlur = 10; }
      if (p.cursed) { c.shadowColor = '#ff2e63'; c.shadowBlur = 12; }
      if (p.slot === 'accessory') { // draw a ghost barrel for context
        c.save(); c.globalAlpha = .25; box(c, G.x1 - 1, G.cy - G.th / 2, G.L, G.th, '#888', 0, null); c.restore();
      }
      drawPartOn(c, G, p, 0);
    }, W, H, 4, 1.25).toDataURL();
    IMG_CACHE.set(key, u);
  }
  return u;
}
