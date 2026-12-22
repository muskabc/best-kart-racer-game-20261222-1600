// Drawing the world: striped meadow, the asphalt ribbon with red-and-white
// kerbs, the dirt shortcut, start gantry and checker line, boost pads,
// floating item boxes, ponds, trees and drifting cloud shadows.

import { PALETTE } from './config.js';
import {
  SAMPLES, SAMPLE_COUNT, TRACK_HALF_WIDTH, START_INDEX, SHORTCUT,
  BOOST_PADS, pointAt,
} from './track.js';
import { drawStar } from './particles.js';

// Camera: world -> screen transform centred on the player with look-ahead.
export function makeCamera(player, zoom) {
  const lead = 0.32;
  return {
    x: player.x + player.vx * lead,
    y: player.y + player.vy * lead,
    zoom,
  };
}

export function applyCamera(ctx, camera, viewW, viewH, shake) {
  ctx.translate(viewW / 2, viewH / 2);
  if (shake > 0) {
    ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
  }
  ctx.scale(camera.zoom, camera.zoom);
  ctx.translate(-camera.x, -camera.y);
}

export function drawMeadow(ctx, camera, viewW, viewH, time) {
  const halfW = viewW / 2 / camera.zoom + 80;
  const halfH = viewH / 2 / camera.zoom + 80;
  const left = camera.x - halfW;
  const top = camera.y - halfH;
  ctx.fillStyle = PALETTE.grassDark;
  ctx.fillRect(left, top, halfW * 2, halfH * 2);
  // Mowing stripes, clipped to the visible band for speed.
  const stripe = 190;
  ctx.fillStyle = PALETTE.grassStripe;
  const firstStripe = Math.floor(left / stripe);
  for (let i = firstStripe; i * stripe < left + halfW * 2; i++) {
    if (i % 2 !== 0) continue;
    ctx.fillRect(i * stripe, top, stripe, halfH * 2);
  }
  // Soft light patches so the field is not flat.
  ctx.fillStyle = 'rgba(255,255,210,0.05)';
  for (let i = 0; i < 5; i++) {
    const px = camera.x + Math.sin(i * 2.4 + time * 0.01) * halfW * 0.8;
    const py = camera.y + Math.cos(i * 1.7) * halfH * 0.8;
    ctx.beginPath();
    ctx.ellipse(px, py, 340, 190, i, 0, Math.PI * 2);
    ctx.fill();
  }
}

// One ribbon pass: a thick polyline through every sample.
function strokeRibbon(ctx, width, style, offset) {
  ctx.strokeStyle = style;
  ctx.lineWidth = width;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.beginPath();
  for (let i = 0; i <= SAMPLE_COUNT; i++) {
    const s = SAMPLES[i % SAMPLE_COUNT];
    const x = s.x + (offset ? s.nx * offset : 0);
    const y = s.y + (offset ? s.ny * offset : 0);
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.stroke();
}

export function drawTrackSurface(ctx) {
  // Dirt shortcut first so the asphalt overlaps its mouths cleanly.
  ctx.strokeStyle = PALETTE.dirtDark;
  ctx.lineWidth = SHORTCUT.halfWidth * 2 + 18;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(SHORTCUT.ax, SHORTCUT.ay);
  ctx.lineTo(SHORTCUT.bx, SHORTCUT.by);
  ctx.stroke();
  ctx.strokeStyle = PALETTE.dirt;
  ctx.lineWidth = SHORTCUT.halfWidth * 2;
  ctx.beginPath();
  ctx.moveTo(SHORTCUT.ax, SHORTCUT.ay);
  ctx.lineTo(SHORTCUT.bx, SHORTCUT.by);
  ctx.stroke();
  drawShortcutRuts(ctx);

  // Kerbs: alternating red and white dashes just outside the asphalt.
  drawKerbs(ctx, TRACK_HALF_WIDTH + 9);
  drawKerbs(ctx, -TRACK_HALF_WIDTH - 9);

  // Asphalt with a darker worn centre and pale edge lines.
  strokeRibbon(ctx, TRACK_HALF_WIDTH * 2 + 6, PALETTE.asphaltEdge, 0);
  strokeRibbon(ctx, TRACK_HALF_WIDTH * 2, PALETTE.asphalt, 0);
  strokeRibbon(ctx, TRACK_HALF_WIDTH * 1.25, 'rgba(255,255,255,0.045)', 0);
  strokeRibbon(ctx, 5, 'rgba(244,241,230,0.85)', TRACK_HALF_WIDTH - 7);
  strokeRibbon(ctx, 5, 'rgba(244,241,230,0.85)', -TRACK_HALF_WIDTH + 7);
  drawCentreDashes(ctx);
  drawStartLine(ctx);
  drawBoostPads(ctx);
}

function drawKerbs(ctx, offset) {
  const dashSamples = 4;
  for (let i = 0; i < SAMPLE_COUNT; i += dashSamples) {
    const a = SAMPLES[i];
    const b = SAMPLES[(i + dashSamples) % SAMPLE_COUNT];
    ctx.strokeStyle = (i / dashSamples) % 2 === 0 ? PALETTE.kerbRed : PALETTE.kerbWhite;
    ctx.lineWidth = 17;
    ctx.lineCap = 'butt';
    ctx.beginPath();
    ctx.moveTo(a.x + a.nx * offset, a.y + a.ny * offset);
    ctx.lineTo(b.x + b.nx * offset, b.y + b.ny * offset);
    ctx.stroke();
  }
}

function drawCentreDashes(ctx) {
  ctx.strokeStyle = 'rgba(244,241,230,0.4)';
  ctx.lineWidth = 6;
  ctx.setLineDash([34, 42]);
  ctx.beginPath();
  for (let i = 0; i <= SAMPLE_COUNT; i++) {
    const s = SAMPLES[i % SAMPLE_COUNT];
    if (i === 0) ctx.moveTo(s.x, s.y); else ctx.lineTo(s.x, s.y);
  }
  ctx.closePath();
  ctx.stroke();
  ctx.setLineDash([]);
}

function drawShortcutRuts(ctx) {
  const dx = SHORTCUT.bx - SHORTCUT.ax;
  const dy = SHORTCUT.by - SHORTCUT.ay;
  const len = Math.hypot(dx, dy);
  const nx = -dy / len;
  const ny = dx / len;
  ctx.strokeStyle = 'rgba(90,64,34,0.35)';
  ctx.lineWidth = 13;
  ctx.setLineDash([46, 30]);
  for (const side of [-30, 30]) {
    ctx.beginPath();
    ctx.moveTo(SHORTCUT.ax + nx * side, SHORTCUT.ay + ny * side);
    ctx.lineTo(SHORTCUT.bx + nx * side, SHORTCUT.by + ny * side);
    ctx.stroke();
  }
  ctx.setLineDash([]);
  // A weathered sign hints the cut exists for racers who go looking.
  const signX = SHORTCUT.ax + nx * (SHORTCUT.halfWidth + 34);
  const signY = SHORTCUT.ay + ny * (SHORTCUT.halfWidth + 34);
  ctx.save();
  ctx.translate(signX, signY);
  ctx.fillStyle = '#6b4a2a';
  ctx.fillRect(-4, -6, 8, 34);
  ctx.fillStyle = '#a9743f';
  ctx.strokeStyle = '#5d3d20';
  ctx.lineWidth = 3;
  roundRect(ctx, -52, -42, 104, 38, 6);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#fff3d6';
  ctx.font = 'bold 19px Trebuchet MS, Verdana, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('SHORT CUT', 0, -23);
  ctx.restore();
}

export function drawStartLine(ctx) {
  const s = SAMPLES[START_INDEX];
  ctx.save();
  ctx.translate(s.x, s.y);
  ctx.rotate(s.angle);
  const cols = 8;
  const rows = 3;
  const cellW = (TRACK_HALF_WIDTH * 2) / cols;
  const cellH = 15;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      ctx.fillStyle = (r + c) % 2 === 0 ? '#15181d' : '#f8f9fa';
      ctx.fillRect(-cellH * rows / 2 + r * cellH, -TRACK_HALF_WIDTH + c * cellW, cellH, cellW);
    }
  }
  ctx.restore();
}

// The start gantry: two posts, a banner and bunting over the line.
export function drawStartGantry(ctx, time) {
  const s = SAMPLES[START_INDEX];
  ctx.save();
  ctx.translate(s.x, s.y);
  ctx.rotate(s.angle + Math.PI / 2);
  const span = TRACK_HALF_WIDTH + 66;
  for (const side of [-1, 1]) {
    ctx.fillStyle = '#37414d';
    ctx.fillRect(side * span - 11, -16, 22, 44);
    ctx.fillStyle = '#e63b4e';
    ctx.fillRect(side * span - 11, -16, 22, 10);
  }
  // Banner board (drawn in screen-ish orientation over the road).
  ctx.fillStyle = '#17242e';
  roundRect(ctx, -span, -64, span * 2, 46, 10);
  ctx.fill();
  ctx.strokeStyle = '#ffd23f';
  ctx.lineWidth = 4;
  roundRect(ctx, -span, -64, span * 2, 46, 10);
  ctx.stroke();
  ctx.fillStyle = '#ffd23f';
  ctx.font = '900 30px Trebuchet MS, Verdana, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('PRISM PEAK', 0, -40);
  // Bunting triangles swaying under the banner.
  const colours = ['#ff6b6b', '#ffd43b', '#4dabf7', '#69db7c', '#e599f7'];
  for (let i = 0; i < 15; i++) {
    const x = -span + (i + 0.5) * (span * 2 / 15);
    const sway = Math.sin(time * 2.2 + i * 0.9) * 3;
    ctx.fillStyle = colours[i % colours.length];
    ctx.beginPath();
    ctx.moveTo(x - 13, -16);
    ctx.lineTo(x + 13, -16);
    ctx.lineTo(x + sway, 12);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function drawBoostPads(ctx) {
  for (const pad of BOOST_PADS) {
    ctx.save();
    ctx.translate(pad.x, pad.y);
    ctx.rotate(pad.angle);
    ctx.fillStyle = 'rgba(255,146,43,0.28)';
    roundRect(ctx, -46, -40, 92, 80, 14);
    ctx.fill();
    ctx.strokeStyle = '#ff922b';
    ctx.lineWidth = 4;
    roundRect(ctx, -46, -40, 92, 80, 14);
    ctx.stroke();
    ctx.fillStyle = '#ffb35c';
    for (const shift of [-24, 2]) {
      ctx.beginPath();
      ctx.moveTo(shift, -26);
      ctx.lineTo(shift + 24, 0);
      ctx.lineTo(shift, 26);
      ctx.lineTo(shift + 10, 0);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }
}

// Floating prism item boxes: a spinning rainbow cube with a star, bobbing
// over a soft shadow. Taken boxes show a faint outline until they respawn.
export function drawItemBoxes(ctx, boxes, time) {
  for (const box of boxes) {
    const bob = Math.sin(time * 2.6 + box.phase) * 6;
    ctx.save();
    ctx.translate(box.x, box.y);
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.beginPath();
    ctx.ellipse(0, 16, 24, 9, 0, 0, Math.PI * 2);
    ctx.fill();
    if (box.taken) {
      ctx.strokeStyle = 'rgba(255,255,255,0.35)';
      ctx.lineWidth = 3;
      ctx.setLineDash([7, 7]);
      roundRect(ctx, -21, -21 + bob, 42, 42, 9);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
      continue;
    }
    ctx.translate(0, bob);
    ctx.rotate(Math.sin(time * 1.8 + box.phase) * 0.16);
    const hue = (time * 90 + box.phase * 60) % 360;
    const gradient = ctx.createLinearGradient(-24, -24, 24, 24);
    gradient.addColorStop(0, 'hsl(' + hue + ', 92%, 68%)');
    gradient.addColorStop(0.55, 'hsl(' + ((hue + 70) % 360) + ', 92%, 60%)');
    gradient.addColorStop(1, 'hsl(' + ((hue + 150) % 360) + ', 92%, 66%)');
    ctx.fillStyle = gradient;
    roundRect(ctx, -24, -24, 48, 48, 10);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.95)';
    ctx.lineWidth = 4;
    roundRect(ctx, -24, -24, 48, 48, 10);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    drawStar(ctx, 0, 1, 15, time * 1.4 + box.phase);
    ctx.restore();
  }
}

export function drawScenery(ctx, scenery, camera, viewW, viewH, time) {
  const margin = 260;
  const halfW = viewW / 2 / camera.zoom + margin;
  const halfH = viewH / 2 / camera.zoom + margin;
  for (const item of scenery) {
    if (Math.abs(item.x - camera.x) > halfW + item.size) continue;
    if (Math.abs(item.y - camera.y) > halfH + item.size) continue;
    if (item.kind === 'pond') drawPond(ctx, item, time);
    else if (item.kind === 'pine') drawPine(ctx, item);
    else if (item.kind === 'tree') drawRoundTree(ctx, item);
    else if (item.kind === 'rock') drawRock(ctx, item);
    else drawFlowerPatch(ctx, item);
  }
}

function drawPond(ctx, item, time) {
  ctx.save();
  ctx.translate(item.x, item.y);
  ctx.fillStyle = PALETTE.sand;
  ctx.beginPath();
  ctx.ellipse(0, 0, item.size, item.size * 0.62, item.tone, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.water;
  ctx.beginPath();
  ctx.ellipse(0, 0, item.size * 0.9, item.size * 0.54, item.tone, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 4;
  for (let i = 0; i < 3; i++) {
    const y = -item.size * 0.25 + i * item.size * 0.24;
    const wobble = Math.sin(time * 1.6 + i * 2.1 + item.tone * 9) * 14;
    ctx.beginPath();
    ctx.moveTo(-item.size * 0.45 + wobble, y);
    ctx.quadraticCurveTo(0, y - 12, item.size * 0.45 + wobble, y);
    ctx.stroke();
  }
  ctx.restore();
}

function drawPine(ctx, item) {
  const s = item.size;
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.beginPath();
  ctx.ellipse(item.x + s * 0.22, item.y + s * 0.3, s * 0.72, s * 0.34, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#6b4a2a';
  ctx.fillRect(item.x - 4, item.y + s * 0.18, 8, s * 0.4);
  const greens = ['#1e6b3c', '#27834a', '#2f9e57'];
  for (let layer = 0; layer < 3; layer++) {
    const w = s * (1.05 - layer * 0.26);
    const baseY = item.y + s * 0.32 - layer * s * 0.42;
    ctx.fillStyle = greens[layer];
    ctx.beginPath();
    ctx.moveTo(item.x - w / 2, baseY);
    ctx.lineTo(item.x + w / 2, baseY);
    ctx.lineTo(item.x, baseY - s * 0.78);
    ctx.closePath();
    ctx.fill();
  }
}

function drawRoundTree(ctx, item) {
  const s = item.size;
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.beginPath();
  ctx.ellipse(item.x + s * 0.25, item.y + s * 0.34, s * 0.8, s * 0.36, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#7a5230';
  ctx.fillRect(item.x - 5, item.y, 10, s * 0.55);
  const greens = item.tone > 0.5 ? ['#3d9142', '#4cab4e', '#63c25e'] : ['#2f7d46', '#3d9955', '#52b06a'];
  const blobs = [[0, -s * 0.35, s * 0.72], [-s * 0.45, -s * 0.05, s * 0.5], [s * 0.45, -s * 0.08, s * 0.54]];
  blobs.forEach(([dx, dy, r], i) => {
    ctx.fillStyle = greens[i];
    ctx.beginPath();
    ctx.arc(item.x + dx, item.y + dy, r, 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.beginPath();
  ctx.arc(item.x - s * 0.24, item.y - s * 0.58, s * 0.3, 0, Math.PI * 2);
  ctx.fill();
}

function drawRock(ctx, item) {
  const s = item.size;
  ctx.fillStyle = 'rgba(0,0,0,0.16)';
  ctx.beginPath();
  ctx.ellipse(item.x + 5, item.y + s * 0.4, s * 0.85, s * 0.34, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#8d99a6';
  ctx.beginPath();
  ctx.moveTo(item.x - s, item.y + s * 0.42);
  ctx.lineTo(item.x - s * 0.55, item.y - s * 0.5);
  ctx.lineTo(item.x + s * 0.25, item.y - s * 0.78);
  ctx.lineTo(item.x + s, item.y + s * 0.42);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#aeb9c4';
  ctx.beginPath();
  ctx.moveTo(item.x - s * 0.55, item.y - s * 0.5);
  ctx.lineTo(item.x + s * 0.25, item.y - s * 0.78);
  ctx.lineTo(item.x + s * 0.3, item.y + s * 0.42);
  ctx.lineTo(item.x - s * 0.3, item.y + s * 0.42);
  ctx.closePath();
  ctx.fill();
}

function drawFlowerPatch(ctx, item) {
  const colours = ['#ff8fab', '#ffd43b', '#ffffff', '#e599f7'];
  for (let i = 0; i < 9; i++) {
    const angle = i * 2.4 + item.tone * 9;
    const dist = item.size * (0.25 + (i % 3) * 0.3);
    const x = item.x + Math.cos(angle) * dist;
    const y = item.y + Math.sin(angle) * dist * 0.7;
    ctx.fillStyle = colours[i % colours.length];
    ctx.beginPath();
    ctx.arc(x, y, 4.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f59f00';
    ctx.beginPath();
    ctx.arc(x, y, 1.9, 0, Math.PI * 2);
    ctx.fill();
  }
}

// Slow cloud shadows drifting over the meadow for depth.
export function drawCloudShadows(ctx, camera, viewW, viewH, time) {
  ctx.fillStyle = 'rgba(18,48,34,0.13)';
  for (let i = 0; i < 4; i++) {
    const span = 3400;
    const x = ((i * 977 + time * 26) % span) - span / 2;
    const y = -900 + i * 560 + Math.sin(time * 0.05 + i) * 60;
    if (Math.abs(x - camera.x) > viewW / camera.zoom) continue;
    if (Math.abs(y - camera.y) > viewH / camera.zoom) continue;
    for (const [dx, dy, r] of [[0, 0, 230], [180, 30, 160], [-190, 40, 150], [40, -70, 150]]) {
      ctx.beginPath();
      ctx.ellipse(x + dx, y + dy, r, r * 0.55, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

// Grandstand with a striped roof and a crowd of coloured dots, parked
// outside the start straight.
export function drawGrandstand(ctx) {
  const spot = pointAt(START_INDEX + 4, TRACK_HALF_WIDTH + 190);
  ctx.save();
  ctx.translate(spot.x, spot.y);
  ctx.rotate(spot.angle);
  ctx.fillStyle = 'rgba(0,0,0,0.2)';
  roundRect(ctx, -270, -66, 560, 150, 14);
  ctx.fill();
  ctx.fillStyle = '#e9e2d0';
  roundRect(ctx, -280, -78, 560, 150, 14);
  ctx.fill();
  // Crowd rows.
  const colours = ['#ff6b6b', '#ffd43b', '#4dabf7', '#69db7c', '#e599f7', '#ffa94d', '#ffffff'];
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 34; col++) {
      ctx.fillStyle = colours[(row * 7 + col * 3) % colours.length];
      ctx.beginPath();
      ctx.arc(-258 + col * 15.5, -34 + row * 24, 6, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Striped roof.
  for (let i = 0; i < 14; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#e63b4e' : '#f4f1e6';
    ctx.fillRect(-280 + i * 40, -78, 40, 30);
  }
  ctx.strokeStyle = '#b02a3a';
  ctx.lineWidth = 4;
  ctx.strokeRect(-280, -78, 560, 30);
  ctx.restore();
}

export function roundRect(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.arcTo(x + w, y, x + w, y + radius, radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.arcTo(x + w, y + h, x + w - radius, y + h, radius);
  ctx.lineTo(x + radius, y + h);
  ctx.arcTo(x, y + h, x, y + h - radius, radius);
  ctx.lineTo(x, y + radius);
  ctx.arcTo(x, y, x + radius, y, radius);
  ctx.closePath();
}
