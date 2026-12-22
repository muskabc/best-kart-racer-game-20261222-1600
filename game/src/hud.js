// The heads-up display: position and lap counters, race clock, live
// standings tower, item slot with roulette, speedometer, minimap with
// every racer as a coloured dot, centre messages and the countdown.

import { VIEW_W, VIEW_H, ITEMS, ITEM_KEYS } from './config.js';
import { SAMPLES, SAMPLE_COUNT, WORLD_BOUNDS, SHORTCUT } from './track.js';
import { formatTime, ordinal } from './race.js';
import { roundRect } from './render-track.js';
import { drawItemIcon } from './render-karts.js';

const FONT = 'Trebuchet MS, Verdana, sans-serif';

function panel(ctx, x, y, w, h, alpha) {
  ctx.fillStyle = 'rgba(15,26,36,' + (alpha ?? 0.78) + ')';
  roundRect(ctx, x, y, w, h, 14);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.lineWidth = 2;
  roundRect(ctx, x, y, w, h, 14);
  ctx.stroke();
}

export function drawHud(ctx, race, ui) {
  const player = race.player;
  drawPositionAndLap(ctx, race);
  drawStandingsTower(ctx, race);
  drawItemSlot(ctx, race, ui.time);
  drawSpeedometer(ctx, player);
  drawMinimap(ctx, race);
  drawRaceClock(ctx, race);
  if (race.message && race.wallTime < race.message.until) drawCentreMessage(ctx, race);
  if (race.phase === 'countdown') drawCountdown(ctx, race);
  if (ui.muted) drawMutedTag(ctx);
}

function drawPositionAndLap(ctx, race) {
  const player = race.player;
  panel(ctx, 22, 20, 218, 104);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#ffd23f';
  ctx.font = '900 58px ' + FONT;
  ctx.fillText(ordinal(player.place), 40, 82);
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.font = '700 21px ' + FONT;
  ctx.fillText('/ ' + race.karts.length, 152, 82);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 27px ' + FONT;
  const lapShown = Math.min(player.lap, race.laps);
  ctx.fillText('LAP ' + lapShown + ' / ' + race.laps, 40, 114);
  // Lap pips.
  for (let i = 0; i < race.laps; i++) {
    ctx.fillStyle = i < lapShown ? '#69db7c' : 'rgba(255,255,255,0.28)';
    ctx.beginPath();
    ctx.arc(196 + i * 17, 106, 6, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawStandingsTower(ctx, race) {
  const x = 22;
  const y = 140;
  const rowH = 30;
  panel(ctx, x, y, 218, rowH * race.karts.length + 16, 0.66);
  ctx.textBaseline = 'middle';
  race.standings.forEach((kart, i) => {
    const rowY = y + 8 + i * rowH;
    if (kart.isPlayer) {
      ctx.fillStyle = 'rgba(255,210,63,0.9)';
      roundRect(ctx, x + 6, rowY + 2, 206, rowH - 4, 8);
      ctx.fill();
    }
    ctx.fillStyle = kart.isPlayer ? '#17242e' : '#ffffff';
    ctx.font = '900 19px ' + FONT;
    ctx.textAlign = 'left';
    ctx.fillText(String(i + 1), x + 16, rowY + rowH / 2 + 1);
    ctx.fillStyle = kart.racer.body;
    ctx.beginPath();
    ctx.arc(x + 48, rowY + rowH / 2, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = kart.isPlayer ? '#17242e' : '#ffffff';
    ctx.font = (kart.isPlayer ? '900 ' : '700 ') + '19px ' + FONT;
    ctx.fillText(kart.name, x + 66, rowY + rowH / 2 + 1);
    // Gap to the leader, in seconds of track.
    ctx.textAlign = 'right';
    ctx.font = '700 16px ' + FONT;
    ctx.fillStyle = kart.isPlayer ? 'rgba(23,36,46,0.8)' : 'rgba(255,255,255,0.72)';
    if (i === 0) ctx.fillText('LEADER', x + 204, rowY + rowH / 2 + 1);
    else {
      const gapSamples = race.standings[0].progress - kart.progress;
      const gapSeconds = (gapSamples * 14) / 480;
      ctx.fillText('+' + gapSeconds.toFixed(1), x + 204, rowY + rowH / 2 + 1);
    }
  });
}

function drawItemSlot(ctx, race, time) {
  const player = race.player;
  const x = VIEW_W - 150;
  const y = 20;
  panel(ctx, x, y, 128, 128, 0.8);
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.font = '900 15px ' + FONT;
  ctx.textAlign = 'center';
  ctx.fillText('ITEM  [E]', x + 64, y + 24);
  if (player.rouletteTimer > 0) {
    // Roulette: cycle icons fast, slowing as it settles.
    const spin = Math.floor(time * (10 + player.rouletteTimer * 14)) % ITEM_KEYS.length;
    drawItemIcon(ctx, ITEM_KEYS[spin], x + 64, y + 72, 66);
    ctx.strokeStyle = '#ffd23f';
    ctx.lineWidth = 4;
    roundRect(ctx, x + 8, y + 32, 112, 88, 12);
    ctx.stroke();
  } else if (player.heldItem) {
    const bounce = Math.sin(time * 4) * 3;
    drawItemIcon(ctx, player.heldItem, x + 64, y + 70 + bounce, 72);
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 16px ' + FONT;
    ctx.fillText(ITEMS[player.heldItem].label, x + 64, y + 118);
    if (player.itemCount > 1) {
      ctx.fillStyle = '#ffd23f';
      ctx.beginPath();
      ctx.arc(x + 108, y + 44, 15, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#17242e';
      ctx.font = '900 18px ' + FONT;
      ctx.fillText('x' + player.itemCount, x + 108, y + 50);
    }
  } else {
    ctx.strokeStyle = 'rgba(255,255,255,0.3)';
    ctx.lineWidth = 3;
    ctx.setLineDash([8, 8]);
    roundRect(ctx, x + 30, y + 40, 68, 68, 12);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.font = '700 15px ' + FONT;
    ctx.fillText('grab a', x + 64, y + 70);
    ctx.fillText('prism box', x + 64, y + 90);
  }
}

function drawSpeedometer(ctx, player) {
  const cx = VIEW_W - 118;
  const cy = VIEW_H - 104;
  const radius = 78;
  panel(ctx, cx - radius - 14, cy - radius - 14, (radius + 14) * 2, (radius + 14) * 2, 0.72);
  const kmh = Math.round(Math.abs(player.speed) * 0.32);
  const fraction = Math.min(1, Math.abs(player.speed) / 840);
  // Gauge arc.
  ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.lineWidth = 13;
  ctx.beginPath();
  ctx.arc(cx, cy, radius - 12, Math.PI * 0.78, Math.PI * 2.22);
  ctx.stroke();
  const boosting = player.boostTimer > 0 || player.meteorTimer > 0;
  ctx.strokeStyle = boosting ? '#ff922b' : '#69db7c';
  ctx.beginPath();
  ctx.arc(cx, cy, radius - 12, Math.PI * 0.78, Math.PI * (0.78 + 1.44 * fraction));
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.font = '900 44px ' + FONT;
  ctx.fillText(String(kmh), cx, cy + 12);
  ctx.fillStyle = 'rgba(255,255,255,0.7)';
  ctx.font = '800 16px ' + FONT;
  ctx.fillText('km/h', cx, cy + 38);
  if (player.drifting) {
    const charged = player.driftCharge >= 1.15;
    ctx.fillStyle = charged ? '#4dabf7' : '#ffffff';
    ctx.font = '900 17px ' + FONT;
    ctx.fillText(charged ? 'BOOST READY' : 'DRIFTING', cx, cy - 44);
  } else if (boosting) {
    ctx.fillStyle = '#ffb35c';
    ctx.font = '900 19px ' + FONT;
    ctx.fillText('BOOST!', cx, cy - 44);
  }
}

export function drawMinimap(ctx, race) {
  const w = 252;
  const h = 196;
  const x = VIEW_W - w - 22;
  const y = VIEW_H - h - 212;
  panel(ctx, x, y, w, h, 0.7);
  const bounds = WORLD_BOUNDS;
  const scale = Math.min((w - 28) / (bounds.maxX - bounds.minX), (h - 28) / (bounds.maxY - bounds.minY));
  const ox = x + w / 2 - ((bounds.minX + bounds.maxX) / 2) * scale;
  const oy = y + h / 2 - ((bounds.minY + bounds.maxY) / 2) * scale;
  const px = (wx) => ox + wx * scale;
  const py = (wy) => oy + wy * scale;
  // Shortcut hint on the map.
  ctx.strokeStyle = 'rgba(214,178,116,0.9)';
  ctx.lineWidth = 4;
  ctx.setLineDash([5, 5]);
  ctx.beginPath();
  ctx.moveTo(px(SHORTCUT.ax), py(SHORTCUT.ay));
  ctx.lineTo(px(SHORTCUT.bx), py(SHORTCUT.by));
  ctx.stroke();
  ctx.setLineDash([]);
  // Track ribbon.
  ctx.strokeStyle = '#e9e2d0';
  ctx.lineWidth = 9;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  for (let i = 0; i <= SAMPLE_COUNT; i += 3) {
    const s = SAMPLES[i % SAMPLE_COUNT];
    if (i === 0) ctx.moveTo(px(s.x), py(s.y)); else ctx.lineTo(px(s.x), py(s.y));
  }
  ctx.closePath();
  ctx.stroke();
  ctx.strokeStyle = '#4a4f57';
  ctx.lineWidth = 5;
  ctx.stroke();
  // Racer dots, player last with a white ring.
  const ordered = race.karts.slice().sort((a, b) => (a.isPlayer ? 1 : 0) - (b.isPlayer ? 1 : 0));
  for (const kart of ordered) {
    ctx.fillStyle = kart.racer.body;
    ctx.beginPath();
    ctx.arc(px(kart.x), py(kart.y), kart.isPlayer ? 8 : 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = kart.isPlayer ? '#ffffff' : 'rgba(0,0,0,0.45)';
    ctx.lineWidth = kart.isPlayer ? 3 : 1.6;
    ctx.stroke();
  }
}

function drawRaceClock(ctx, race) {
  const player = race.player;
  panel(ctx, VIEW_W / 2 - 150, 18, 300, 66, 0.66);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 34px ' + FONT;
  ctx.fillText(formatTime(race.time), VIEW_W / 2, 56);
  ctx.fillStyle = 'rgba(255,255,255,0.72)';
  ctx.font = '700 16px ' + FONT;
  const lapText = player.bestLap ? 'best lap ' + formatTime(player.bestLap) : 'Prism Peak Circuit';
  ctx.fillText(lapText, VIEW_W / 2, 76);
}

function drawCentreMessage(ctx, race) {
  const remaining = race.message.until - race.wallTime;
  const alpha = Math.min(1, remaining / 0.45);
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.textAlign = 'center';
  ctx.font = '900 76px ' + FONT;
  ctx.lineWidth = 12;
  ctx.strokeStyle = 'rgba(15,26,36,0.85)';
  ctx.strokeText(race.message.text, VIEW_W / 2, 238);
  ctx.fillStyle = '#ffd23f';
  ctx.fillText(race.message.text, VIEW_W / 2, 238);
  if (race.message.sub) {
    ctx.font = '800 27px ' + FONT;
    ctx.lineWidth = 7;
    ctx.strokeText(race.message.sub, VIEW_W / 2, 282);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(race.message.sub, VIEW_W / 2, 282);
  }
  ctx.restore();
}

function drawCountdown(ctx, race) {
  const value = Math.ceil(race.countdown - 0.6);
  if (value < 1 || value > 3) return;
  const phase = (race.countdown - 0.6) % 1;
  const scale = 1 + (1 - phase) * 0.25;
  ctx.save();
  ctx.translate(VIEW_W / 2, 300);
  ctx.scale(scale, scale);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  // Three lamps, lighting up as the count falls.
  for (let i = 0; i < 3; i++) {
    const lit = 3 - value >= i;
    ctx.fillStyle = lit ? '#e63b4e' : 'rgba(20,30,40,0.75)';
    ctx.beginPath();
    ctx.arc(-70 + i * 70, -108, 27, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 4;
    ctx.stroke();
  }
  ctx.font = '900 150px ' + FONT;
  ctx.lineWidth = 18;
  ctx.strokeStyle = 'rgba(15,26,36,0.88)';
  ctx.strokeText(String(value), 0, 20);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(String(value), 0, 20);
  ctx.restore();
}

function drawMutedTag(ctx) {
  panel(ctx, VIEW_W / 2 - 62, VIEW_H - 48, 124, 34, 0.7);
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 17px ' + FONT;
  ctx.textAlign = 'center';
  ctx.fillText('SOUND OFF [M]', VIEW_W / 2, VIEW_H - 25);
}
