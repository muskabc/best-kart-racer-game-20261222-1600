// Full-screen states: the title menu (pick your racer and cup, read the
// controls, see the circuit), the pause overlay, and the results podium
// with the full classification table.

import { VIEW_W, VIEW_H, RACERS, DIFFICULTIES, RACE_LAPS } from './config.js';
import { SAMPLES, SAMPLE_COUNT, WORLD_BOUNDS, SHORTCUT } from './track.js';
import { formatTime, ordinal, resultsTable } from './race.js';
import { roundRect } from './render-track.js';
import { drawStar } from './particles.js';

const FONT = 'Trebuchet MS, Verdana, sans-serif';

export const MENU_BUTTONS = {
  start: { x: VIEW_W / 2 - 170, y: 548, w: 340, h: 76 },
  sound: { x: VIEW_W - 196, y: 24, w: 172, h: 48 },
};

export function racerCardRect(index) {
  const cardW = 128;
  const gap = 14;
  const total = RACERS.length * cardW + (RACERS.length - 1) * gap;
  return { x: VIEW_W / 2 - total / 2 + index * (cardW + gap), y: 330, w: cardW, h: 148 };
}

export function difficultyRect(index) {
  return { x: VIEW_W / 2 - 330 + index * 228, y: 492, w: 212, h: 44 };
}

export function drawMenu(ctx, ui, time) {
  drawMenuBackdrop(ctx, time);
  drawTitle(ctx, time);
  drawCircuitPreview(ctx);
  drawRacerPicker(ctx, ui);
  drawDifficultyPicker(ctx, ui);
  drawStartButton(ctx, ui, time);
  drawControlsFooter(ctx);
  drawSoundButton(ctx, ui);
}

function drawMenuBackdrop(ctx, time) {
  const sky = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  sky.addColorStop(0, '#7ec8e8');
  sky.addColorStop(0.45, '#bfe8d8');
  sky.addColorStop(1, '#57a047');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  // Sun with rays.
  ctx.save();
  ctx.translate(1150, 104);
  ctx.rotate(time * 0.05);
  ctx.fillStyle = 'rgba(255,212,59,0.5)';
  for (let i = 0; i < 12; i++) {
    ctx.rotate(Math.PI / 6);
    ctx.beginPath();
    ctx.moveTo(0, -14);
    ctx.lineTo(112, 0);
    ctx.lineTo(0, 14);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
  ctx.fillStyle = '#ffd43b';
  ctx.beginPath();
  ctx.arc(1150, 104, 52, 0, Math.PI * 2);
  ctx.fill();
  // Rolling hills and distant peaks.
  ctx.fillStyle = '#8fce7a';
  hillBand(ctx, 430, 90, 0.004, 1.7);
  ctx.fillStyle = '#6db75e';
  hillBand(ctx, 500, 110, 0.003, 4.2);
  ctx.fillStyle = '#5b7fa6';
  peak(ctx, 150, 430, 300, 250);
  peak(ctx, 1130, 440, 340, 290);
  ctx.fillStyle = '#ffffff';
  peakCap(ctx, 150, 430, 300, 250);
  peakCap(ctx, 1130, 440, 340, 290);
  // Clouds.
  ctx.fillStyle = 'rgba(255,255,255,0.62)';
  for (let i = 0; i < 5; i++) {
    const x = ((i * 330 + time * (14 + i * 4)) % (VIEW_W + 320)) - 160;
    const y = 66 + i * 44;
    cloud(ctx, x, y, 46 + i * 7);
  }
  // Meadow floor.
  ctx.fillStyle = '#4c8f3e';
  ctx.fillRect(0, 612, VIEW_W, VIEW_H - 612);
  ctx.fillStyle = '#57a047';
  for (let i = 0; i < 16; i++) {
    if (i % 2 === 0) ctx.fillRect(i * 80, 612, 80, VIEW_H - 612);
  }
}

function hillBand(ctx, baseY, amp, freq, phase) {
  ctx.beginPath();
  ctx.moveTo(0, VIEW_H);
  for (let x = 0; x <= VIEW_W; x += 32) {
    ctx.lineTo(x, baseY + Math.sin(x * freq + phase) * amp * 0.4);
  }
  ctx.lineTo(VIEW_W, VIEW_H);
  ctx.closePath();
  ctx.fill();
}

function peak(ctx, cx, baseY, w, h) {
  ctx.beginPath();
  ctx.moveTo(cx - w / 2, baseY);
  ctx.lineTo(cx, baseY - h);
  ctx.lineTo(cx + w / 2, baseY);
  ctx.closePath();
  ctx.fill();
}

function peakCap(ctx, cx, baseY, w, h) {
  const capH = h * 0.3;
  const capW = w * 0.3;
  ctx.beginPath();
  ctx.moveTo(cx - capW / 2, baseY - h + capH);
  ctx.lineTo(cx, baseY - h);
  ctx.lineTo(cx + capW / 2, baseY - h + capH);
  ctx.lineTo(cx + capW * 0.18, baseY - h + capH * 0.72);
  ctx.lineTo(cx - capW * 0.2, baseY - h + capH * 0.85);
  ctx.closePath();
  ctx.fill();
}

function cloud(ctx, x, y, r) {
  for (const [dx, dy, rr] of [[0, 0, r], [r * 0.9, 8, r * 0.72], [-r * 0.9, 10, r * 0.66], [r * 0.3, -r * 0.4, r * 0.7]]) {
    ctx.beginPath();
    ctx.arc(x + dx, y + dy, rr, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawTitle(ctx, time) {
  ctx.textAlign = 'center';
  const bob = Math.sin(time * 1.6) * 4;
  ctx.font = '900 92px ' + FONT;
  ctx.lineWidth = 16;
  ctx.strokeStyle = '#17242e';
  ctx.strokeText('PRISM PEAK', VIEW_W / 2, 128 + bob);
  const gradient = ctx.createLinearGradient(0, 50, 0, 140);
  gradient.addColorStop(0, '#ffe066');
  gradient.addColorStop(0.55, '#ff922b');
  gradient.addColorStop(1, '#e63b4e');
  ctx.fillStyle = gradient;
  ctx.fillText('PRISM PEAK', VIEW_W / 2, 128 + bob);
  ctx.font = '900 54px ' + FONT;
  ctx.lineWidth = 12;
  ctx.strokeText('KART RALLY', VIEW_W / 2, 192 + bob);
  ctx.fillStyle = '#ffffff';
  ctx.fillText('KART RALLY', VIEW_W / 2, 192 + bob);
  // Rainbow underline swoosh.
  const colours = ['#ff6b6b', '#ffa94d', '#ffd43b', '#69db7c', '#4dabf7', '#b197fc'];
  colours.forEach((colour, i) => {
    ctx.strokeStyle = colour;
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(VIEW_W / 2 - 300, 216 + i * 2);
    ctx.quadraticCurveTo(VIEW_W / 2, 244 + i * 2, VIEW_W / 2 + 300, 216 + i * 2);
    ctx.stroke();
  });
  ctx.fillStyle = 'rgba(255,255,255,0.95)';
  ctx.font = '800 23px ' + FONT;
  ctx.fillText('Eight racers  •  ' + RACE_LAPS + ' laps  •  one very questionable shortcut', VIEW_W / 2, 282);
}

function drawCircuitPreview(ctx) {
  const x = 34;
  const y = 24;
  const w = 262;
  const h = 206;
  ctx.fillStyle = 'rgba(15,26,36,0.9)';
  roundRect(ctx, x, y, w, h, 16);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 2;
  roundRect(ctx, x, y, w, h, 16);
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 19px ' + FONT;
  ctx.textAlign = 'center';
  ctx.fillText('PRISM PEAK CIRCUIT', x + w / 2, y + 30);
  const bounds = WORLD_BOUNDS;
  const scale = Math.min((w - 36) / (bounds.maxX - bounds.minX), (h - 66) / (bounds.maxY - bounds.minY));
  const ox = x + w / 2 - ((bounds.minX + bounds.maxX) / 2) * scale;
  const oy = y + h / 2 + 16 - ((bounds.minY + bounds.maxY) / 2) * scale;
  const px = (wx) => ox + wx * scale;
  const py = (wy) => oy + wy * scale;
  ctx.strokeStyle = 'rgba(214,178,116,0.95)';
  ctx.lineWidth = 5;
  ctx.setLineDash([6, 6]);
  ctx.beginPath();
  ctx.moveTo(px(SHORTCUT.ax), py(SHORTCUT.ay));
  ctx.lineTo(px(SHORTCUT.bx), py(SHORTCUT.by));
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.strokeStyle = '#f4f1e6';
  ctx.lineWidth = 13;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  for (let i = 0; i <= SAMPLE_COUNT; i += 3) {
    const s = SAMPLES[i % SAMPLE_COUNT];
    if (i === 0) ctx.moveTo(px(s.x), py(s.y)); else ctx.lineTo(px(s.x), py(s.y));
  }
  ctx.closePath();
  ctx.stroke();
  ctx.strokeStyle = '#4a4f57';
  ctx.lineWidth = 8;
  ctx.stroke();
  // Start marker.
  const start = SAMPLES[0];
  ctx.fillStyle = '#ffd23f';
  drawStar(ctx, px(start.x), py(start.y), 11, 0.3);
  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  ctx.font = '700 15px ' + FONT;
  ctx.fillText('dashed = dirt shortcut', x + w / 2, y + h - 14);
}

function drawRacerPicker(ctx, ui) {
  ctx.textAlign = 'center';
  ctx.fillStyle = '#17242e';
  ctx.font = '900 24px ' + FONT;
  ctx.fillText('PICK YOUR RACER', VIEW_W / 2, 322);
  RACERS.forEach((racer, i) => {
    const shifted = racerCardRect(i);
    const selected = ui.playerIndex === i;
    const hovered = ui.hover && ui.hover.kind === 'racer' && ui.hover.index === i;
    ctx.fillStyle = selected ? '#fff3d6' : 'rgba(255,255,255,0.88)';
    roundRect(ctx, shifted.x, shifted.y, shifted.w, shifted.h, 16);
    ctx.fill();
    ctx.strokeStyle = selected ? '#ff922b' : hovered ? '#4dabf7' : 'rgba(23,36,46,0.25)';
    ctx.lineWidth = selected ? 6 : 3;
    roundRect(ctx, shifted.x, shifted.y, shifted.w, shifted.h, 16);
    ctx.stroke();
    drawMiniKart(ctx, racer, shifted.x + shifted.w / 2, shifted.y + 58, selected ? 1.12 : 1);
    ctx.fillStyle = '#17242e';
    ctx.font = '900 23px ' + FONT;
    ctx.fillText(racer.name, shifted.x + shifted.w / 2, shifted.y + 118);
    ctx.fillStyle = 'rgba(23,36,46,0.62)';
    ctx.font = '700 15px ' + FONT;
    ctx.fillText(racerTagline(racer.name), shifted.x + shifted.w / 2, shifted.y + 140);
  });
}

function racerTagline(name) {
  return {
    Pippa: 'corner artist', Bram: 'steady hand', Suki: 'drift devotee',
    Otto: 'grass is fine', Vera: 'apex hunter', Milo: 'item gambler',
    Tova: 'shortcut fan', Ren: 'quiet menace',
  }[name] || 'racer';
}

// A tiny front-three-quarter kart for the picker cards.
export function drawMiniKart(ctx, racer, cx, cy, scale) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.beginPath();
  ctx.ellipse(0, 30, 46, 12, 0, 0, Math.PI * 2);
  ctx.fill();
  // Wheels.
  ctx.fillStyle = '#1b1e24';
  for (const [x, y] of [[-38, 16], [38, 16], [-30, -2], [30, -2]]) {
    roundRect(ctx, x - 11, y - 13, 22, 26, 8);
    ctx.fill();
  }
  // Body and nose.
  ctx.fillStyle = racer.body;
  roundRect(ctx, -38, -16, 76, 42, 16);
  ctx.fill();
  ctx.fillStyle = racer.trim;
  ctx.beginPath();
  ctx.moveTo(-14, 26);
  ctx.lineTo(14, 26);
  ctx.lineTo(7, -8);
  ctx.lineTo(-7, -8);
  ctx.closePath();
  ctx.fill();
  // Spoiler.
  ctx.fillStyle = racer.trim;
  roundRect(ctx, -42, -38, 84, 13, 6);
  ctx.fill();
  ctx.fillRect(-30, -28, 8, 16);
  ctx.fillRect(22, -28, 8, 16);
  // Driver.
  ctx.fillStyle = racer.trim;
  ctx.beginPath();
  ctx.ellipse(0, -12, 17, 14, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = racer.helmet;
  ctx.beginPath();
  ctx.arc(0, -30, 17, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = racer.body;
  roundRect(ctx, -15, -38, 30, 11, 5);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  ctx.beginPath();
  ctx.ellipse(-6, -40, 6, 3.4, -0.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawDifficultyPicker(ctx, ui) {
  DIFFICULTIES.forEach((difficulty, i) => {
    const shifted = difficultyRect(i);
    const selected = ui.difficultyIndex === i;
    ctx.fillStyle = selected ? '#17242e' : 'rgba(255,255,255,0.85)';
    roundRect(ctx, shifted.x, shifted.y, shifted.w, shifted.h, 22);
    ctx.fill();
    ctx.strokeStyle = selected ? '#ffd23f' : 'rgba(23,36,46,0.3)';
    ctx.lineWidth = selected ? 4 : 2;
    roundRect(ctx, shifted.x, shifted.y, shifted.w, shifted.h, 22);
    ctx.stroke();
    ctx.fillStyle = selected ? '#ffd23f' : '#17242e';
    ctx.font = '900 21px ' + FONT;
    ctx.textAlign = 'center';
    ctx.fillText(difficulty.label, shifted.x + shifted.w / 2, shifted.y + 29);
  });
}

function drawStartButton(ctx, ui, time) {
  const rect = MENU_BUTTONS.start;
  const hovered = ui.hover && ui.hover.kind === 'start';
  const pulse = 1 + Math.sin(time * 3.2) * 0.015;
  ctx.save();
  ctx.translate(rect.x + rect.w / 2, rect.y + rect.h / 2);
  ctx.scale(pulse, pulse);
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  roundRect(ctx, -rect.w / 2, -rect.h / 2 + 7, rect.w, rect.h, 20);
  ctx.fill();
  const gradient = ctx.createLinearGradient(0, -rect.h / 2, 0, rect.h / 2);
  gradient.addColorStop(0, hovered ? '#ff8787' : '#ff6b6b');
  gradient.addColorStop(1, '#d6336c');
  ctx.fillStyle = gradient;
  roundRect(ctx, -rect.w / 2, -rect.h / 2, rect.w, rect.h, 20);
  ctx.fill();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 4;
  roundRect(ctx, -rect.w / 2, -rect.h / 2, rect.w, rect.h, 20);
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 40px ' + FONT;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('START RACE', 0, 2);
  ctx.restore();
}

function drawControlsFooter(ctx) {
  ctx.fillStyle = 'rgba(15,26,36,0.82)';
  roundRect(ctx, 150, 648, VIEW_W - 300, 52, 14);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 19px ' + FONT;
  ctx.textAlign = 'center';
  ctx.fillText(
    'Drive: WASD / arrows    Drift: hold SHIFT or SPACE in a bend, release for boost    Item: E    Pause: P    Sound: M',
    VIEW_W / 2, 681);
}

function drawSoundButton(ctx, ui) {
  const rect = MENU_BUTTONS.sound;
  ctx.fillStyle = 'rgba(15,26,36,0.78)';
  roundRect(ctx, rect.x, rect.y, rect.w, rect.h, 14);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 2;
  roundRect(ctx, rect.x, rect.y, rect.w, rect.h, 14);
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 20px ' + FONT;
  ctx.textAlign = 'center';
  ctx.fillText(ui.muted ? 'SOUND: OFF' : 'SOUND: ON', rect.x + rect.w / 2, rect.y + 31);
}

export function drawPause(ctx) {
  ctx.fillStyle = 'rgba(10,20,28,0.62)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.fillStyle = '#fff8ea';
  roundRect(ctx, VIEW_W / 2 - 300, 190, 600, 330, 24);
  ctx.fill();
  ctx.strokeStyle = '#ff922b';
  ctx.lineWidth = 6;
  roundRect(ctx, VIEW_W / 2 - 300, 190, 600, 330, 24);
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#17242e';
  ctx.font = '900 58px ' + FONT;
  ctx.fillText('PAUSED', VIEW_W / 2, 272);
  ctx.font = '700 24px ' + FONT;
  const lines = [
    'P or ESC — back to the race',
    'R — restart this race',
    'Q — quit to the menu',
    'M — sound on / off',
  ];
  lines.forEach((line, i) => ctx.fillText(line, VIEW_W / 2, 338 + i * 44));
}

export const RESULTS_BUTTONS = {
  again: { x: VIEW_W / 2 - 330, y: 618, w: 310, h: 62 },
  menu: { x: VIEW_W / 2 + 20, y: 618, w: 310, h: 62 },
};

export function drawResults(ctx, race, ui, time) {
  // Dim the finished race behind the panel; the track stays visible.
  ctx.fillStyle = 'rgba(10,24,20,0.45)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const table = resultsTable(race);
  const playerRow = table.find((row) => row.kart.isPlayer);

  ctx.textAlign = 'center';
  ctx.font = '900 72px ' + FONT;
  ctx.lineWidth = 14;
  ctx.strokeStyle = 'rgba(15,26,36,0.9)';
  const headline = playerRow.place === 1 ? 'YOU WIN!' : 'FINISHED ' + ordinal(playerRow.place).toUpperCase();
  ctx.strokeText(headline, VIEW_W / 2, 104);
  ctx.fillStyle = playerRow.place === 1 ? '#ffd43b' : '#ffffff';
  ctx.fillText(headline, VIEW_W / 2, 104);
  ctx.font = '800 25px ' + FONT;
  ctx.lineWidth = 7;
  const sub = playerRow.place === 1
    ? 'Prism Peak champion — the shortcut sends its regards'
    : 'Winner: ' + table[0].kart.name + '  •  your best lap ' + formatTime(playerRow.bestLap);
  ctx.strokeText(sub, VIEW_W / 2, 146);
  ctx.fillStyle = '#e7f5ff';
  ctx.fillText(sub, VIEW_W / 2, 146);

  drawPodium(ctx, table, time);
  drawClassification(ctx, table);
  drawResultsButtons(ctx, ui);
}

function drawPodium(ctx, table, time) {
  const baseY = 470;
  const steps = [
    { row: table[1], x: VIEW_W / 2 - 300, h: 92, colour: '#ced4da' },
    { row: table[0], x: VIEW_W / 2 - 110, h: 140, colour: '#ffd43b' },
    { row: table[2], x: VIEW_W / 2 + 80, h: 64, colour: '#e0a370' },
  ];
  for (const step of steps) {
    if (!step.row) continue;
    const bob = step.row.place === 1 ? Math.abs(Math.sin(time * 3.4)) * 10 : 0;
    drawMiniKart(ctx, step.row.kart.racer, step.x + 95, baseY - step.h - 52 - bob, 1.05);
    ctx.fillStyle = step.colour;
    roundRect(ctx, step.x, baseY - step.h, 190, step.h, 10);
    ctx.fill();
    ctx.strokeStyle = 'rgba(23,36,46,0.35)';
    ctx.lineWidth = 3;
    roundRect(ctx, step.x, baseY - step.h, 190, step.h, 10);
    ctx.stroke();
    ctx.fillStyle = '#17242e';
    ctx.textAlign = 'center';
    ctx.font = '900 44px ' + FONT;
    ctx.fillText(ordinal(step.row.place), step.x + 95, baseY - step.h + 52);
    ctx.font = '900 24px ' + FONT;
    ctx.fillText(step.row.kart.name + (step.row.kart.isPlayer ? ' (YOU)' : ''), step.x + 95, baseY - 14);
  }
  if (table[0]) {
    ctx.fillStyle = '#ffd43b';
    drawStar(ctx, VIEW_W / 2 - 15, baseY - 238 + Math.sin(time * 3.4) * 5, 22, time * 1.2);
  }
}

function drawClassification(ctx, table) {
  const x = VIEW_W / 2 + 300;
  const y = 178;
  const w = 330;
  const rowH = 40;
  ctx.fillStyle = 'rgba(15,26,36,0.88)';
  roundRect(ctx, x, y, w, rowH * table.length + 58, 16);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 2;
  roundRect(ctx, x, y, w, rowH * table.length + 58, 16);
  ctx.stroke();
  ctx.fillStyle = '#ffd23f';
  ctx.font = '900 22px ' + FONT;
  ctx.textAlign = 'left';
  ctx.fillText('CLASSIFICATION', x + 20, y + 34);
  table.forEach((row, i) => {
    const rowY = y + 48 + i * rowH;
    if (row.kart.isPlayer) {
      ctx.fillStyle = 'rgba(255,210,63,0.92)';
      roundRect(ctx, x + 8, rowY, w - 16, rowH - 4, 9);
      ctx.fill();
    }
    const ink = row.kart.isPlayer ? '#17242e' : '#ffffff';
    ctx.fillStyle = ink;
    ctx.font = '900 21px ' + FONT;
    ctx.fillText(ordinal(row.place), x + 20, rowY + 26);
    ctx.fillStyle = row.kart.racer.body;
    ctx.beginPath();
    ctx.arc(x + 82, rowY + 18, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = ink;
    ctx.font = (row.kart.isPlayer ? '900 ' : '700 ') + '21px ' + FONT;
    ctx.fillText(row.kart.name, x + 102, rowY + 26);
    ctx.textAlign = 'right';
    ctx.font = '700 19px ' + FONT;
    ctx.fillText((row.estimated ? '~' : '') + formatTime(row.time), x + w - 20, rowY + 26);
    ctx.textAlign = 'left';
  });
}

function drawResultsButtons(ctx, ui) {
  const buttons = [
    { rect: RESULTS_BUTTONS.again, label: 'RACE AGAIN  [R]', kind: 'again' },
    { rect: RESULTS_BUTTONS.menu, label: 'MENU  [Q]', kind: 'menu' },
  ];
  for (const { rect, label, kind } of buttons) {
    const hovered = ui.hover && ui.hover.kind === kind;
    ctx.fillStyle = hovered ? '#ff8787' : '#e63b4e';
    roundRect(ctx, rect.x, rect.y, rect.w, rect.h, 16);
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3.5;
    roundRect(ctx, rect.x, rect.y, rect.w, rect.h, 16);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 27px ' + FONT;
    ctx.textAlign = 'center';
    ctx.fillText(label, rect.x + rect.w / 2, rect.y + 41);
  }
}
