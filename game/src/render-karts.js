// Drawing karts and the things they throw: chunky top-down karts with a
// driver, helmet, spoiler and turning front wheels; comet darts with
// trails; bubble slicks; shield and meteor auras; name plates so the
// field reads at a glance.

import { ITEMS } from './config.js';
import { drawStar } from './particles.js';
import { roundRect } from './render-track.js';

export function drawKart(ctx, kart, time) {
  const shrink = kart.shrunkTimer > 0 ? 0.68 : 1;
  const squash = 1 - kart.squash * 0.12;
  ctx.save();
  ctx.translate(kart.x, kart.y);

  // Ground shadow stays put while the body spins above it.
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath();
  ctx.ellipse(4, 9, 30 * shrink, 19 * shrink, 0, 0, Math.PI * 2);
  ctx.fill();

  if (kart.shieldTimer > 0) drawShieldAura(ctx, time);
  if (kart.meteorTimer > 0) drawMeteorAura(ctx, time);

  ctx.rotate(kart.heading + kart.spinAngle);
  ctx.scale(shrink * squash, shrink / squash);

  drawWheels(ctx, kart);
  drawKartBody(ctx, kart);
  drawDriver(ctx, kart);
  ctx.restore();

  drawNamePlate(ctx, kart);
}

function drawWheels(ctx, kart) {
  ctx.fillStyle = '#1b1e24';
  const wheel = (x, y, steer) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(steer);
    roundRect(ctx, -10, -6, 20, 12, 5);
    ctx.fill();
    ctx.fillStyle = '#495057';
    ctx.beginPath();
    ctx.arc(0, 0, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1b1e24';
    ctx.restore();
  };
  const steer = kart.steerVisual * 0.42;
  wheel(17, -19, steer);
  wheel(17, 19, steer);
  wheel(-17, -20, 0);
  wheel(-17, 20, 0);
}

function drawKartBody(ctx, kart) {
  const { body, trim } = kart.racer;
  // Rear spoiler on two struts.
  ctx.fillStyle = trim;
  roundRect(ctx, -30, -21, 9, 42, 4);
  ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.fillRect(-24, -14, 6, 5);
  ctx.fillRect(-24, 9, 6, 5);
  // Main shell: rounded nose, wide hips.
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(30, 0);
  ctx.quadraticCurveTo(31, -15, 14, -17);
  ctx.lineTo(-12, -19);
  ctx.quadraticCurveTo(-26, -19, -26, -8);
  ctx.lineTo(-26, 8);
  ctx.quadraticCurveTo(-26, 19, -12, 19);
  ctx.lineTo(14, 17);
  ctx.quadraticCurveTo(31, 15, 30, 0);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.28)';
  ctx.lineWidth = 2.5;
  ctx.stroke();
  // Nose stripe and side pods in trim colour.
  ctx.fillStyle = trim;
  ctx.beginPath();
  ctx.moveTo(30, 0);
  ctx.quadraticCurveTo(24, -8, 8, -7);
  ctx.lineTo(8, 7);
  ctx.quadraticCurveTo(24, 8, 30, 0);
  ctx.closePath();
  ctx.fill();
  roundRect(ctx, -16, -21, 24, 8, 4);
  ctx.fill();
  roundRect(ctx, -16, 13, 24, 8, 4);
  ctx.fill();
  // Exhausts.
  ctx.fillStyle = '#868e96';
  ctx.beginPath();
  ctx.arc(-27, -8, 4, 0, Math.PI * 2);
  ctx.arc(-27, 8, 4, 0, Math.PI * 2);
  ctx.fill();
  // Seat.
  ctx.fillStyle = '#23272e';
  roundRect(ctx, -18, -12, 22, 24, 7);
  ctx.fill();
}

function drawDriver(ctx, kart) {
  const { trim, helmet, body } = kart.racer;
  // Torso leaning with steering, arms to the wheel.
  const lean = kart.steerVisual * 3;
  ctx.fillStyle = trim;
  ctx.beginPath();
  ctx.ellipse(-6, lean, 11, 10, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = trim;
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-2, -8 + lean);
  ctx.lineTo(9, -8);
  ctx.moveTo(-2, 8 + lean);
  ctx.lineTo(9, 8);
  ctx.stroke();
  // Steering wheel.
  ctx.strokeStyle = '#23272e';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(11, 0, 7.5, 0, Math.PI * 2);
  ctx.stroke();
  // Helmet with a visor stripe.
  ctx.fillStyle = helmet;
  ctx.beginPath();
  ctx.arc(-7, lean, 10.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.25)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(-7, lean, 10.5, -0.7, 0.7);
  ctx.lineTo(-7, lean);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.beginPath();
  ctx.ellipse(-11, lean - 5, 4.5, 2.6, -0.6, 0, Math.PI * 2);
  ctx.fill();
}

function drawShieldAura(ctx, time) {
  const pulse = 1 + Math.sin(time * 6) * 0.05;
  ctx.strokeStyle = 'rgba(102,217,232,0.9)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(0, 0, 42 * pulse, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, 37 * pulse, time * 2.4, time * 2.4 + 4.2);
  ctx.stroke();
}

function drawMeteorAura(ctx, time) {
  for (let i = 0; i < 3; i++) {
    const angle = time * 5 + i * 2.1;
    ctx.fillStyle = '#ffd43b';
    drawStar(ctx, Math.cos(angle) * 40, Math.sin(angle) * 30, 8, angle);
  }
  ctx.strokeStyle = 'rgba(255,212,59,0.55)';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(0, 0, 40, 0, Math.PI * 2);
  ctx.stroke();
}

function drawNamePlate(ctx, kart) {
  ctx.save();
  ctx.translate(kart.x, kart.y - 44);
  ctx.font = '700 15px Trebuchet MS, Verdana, sans-serif';
  const label = kart.isPlayer ? kart.name + ' (YOU)' : kart.name;
  const width = ctx.measureText(label).width + 18;
  ctx.fillStyle = kart.isPlayer ? 'rgba(255,210,63,0.95)' : 'rgba(18,28,38,0.72)';
  roundRect(ctx, -width / 2, -13, width, 24, 12);
  ctx.fill();
  // Colour chip ties the plate to the kart below it.
  ctx.fillStyle = kart.racer.body;
  ctx.beginPath();
  ctx.arc(-width / 2 + 13, 0, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.8)';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.fillStyle = kart.isPlayer ? '#17242e' : '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, 7, 1);
  // Place arrow for the leader.
  if (kart.place === 1) {
    ctx.fillStyle = '#ffd43b';
    ctx.beginPath();
    ctx.moveTo(-8, -30);
    ctx.lineTo(8, -30);
    ctx.lineTo(0, -18);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

// Comet darts: a glowing head, fins, and a fading ribbon trail.
export function drawProjectiles(ctx, projectiles, time) {
  for (const dart of projectiles) {
    ctx.save();
    ctx.translate(dart.x, dart.y);
    ctx.rotate(dart.heading);
    const colour = dart.seeking ? '#b197fc' : '#4dabf7';
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath();
    ctx.ellipse(2, 10, 20, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    // Trail cone.
    const gradient = ctx.createLinearGradient(-58, 0, 0, 0);
    gradient.addColorStop(0, 'rgba(255,255,255,0)');
    gradient.addColorStop(1, colour);
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.moveTo(-58, 0);
    ctx.lineTo(-6, -9);
    ctx.lineTo(-6, 9);
    ctx.closePath();
    ctx.fill();
    // Fins and body.
    ctx.fillStyle = colour;
    ctx.beginPath();
    ctx.moveTo(-14, 0);
    ctx.lineTo(-24, -15);
    ctx.lineTo(-6, -6);
    ctx.closePath();
    ctx.moveTo(-14, 0);
    ctx.lineTo(-24, 15);
    ctx.lineTo(-6, 6);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#e7f5ff';
    ctx.beginPath();
    ctx.ellipse(2, 0, 19, 9.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = colour;
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = colour;
    drawStar(ctx, 8, 0, 7, time * 6);
    ctx.restore();
  }
}

// Bubble slicks: glossy teal puddles with rising bubbles, clearly a trap.
export function drawSlicks(ctx, slicks) {
  for (const slick of slicks) {
    ctx.save();
    ctx.translate(slick.x, slick.y);
    ctx.fillStyle = 'rgba(24,120,110,0.75)';
    ctx.beginPath();
    ctx.ellipse(0, 0, slick.radius, slick.radius * 0.78, slick.wobble * 0.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(99,230,190,0.8)';
    ctx.beginPath();
    ctx.ellipse(-6, -5, slick.radius * 0.66, slick.radius * 0.48, 0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.75)';
    ctx.lineWidth = 2.5;
    for (let i = 0; i < 4; i++) {
      const angle = slick.wobble + i * 1.7;
      const bx = Math.cos(angle) * slick.radius * 0.45;
      const by = Math.sin(angle) * slick.radius * 0.32;
      ctx.beginPath();
      ctx.arc(bx, by, 5 + (i % 3) * 2.4, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }
}

// Item icons, shared by the HUD slot and the roulette. Drawn, never loaded.
export function drawItemIcon(ctx, key, x, y, size) {
  const item = ITEMS[key];
  if (!item) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size / 48, size / 48);
  switch (item.icon) {
    case 'flare':
      drawFlame(ctx, 0, 2, 1, '#ff922b', '#ffd43b');
      break;
    case 'triple':
      drawFlame(ctx, -13, 6, 0.72, '#ff6b1a', '#ffa94d');
      drawFlame(ctx, 13, 6, 0.72, '#ff6b1a', '#ffa94d');
      drawFlame(ctx, 0, -6, 0.9, '#ff922b', '#ffe066');
      break;
    case 'dart':
    case 'seeker': {
      const colour = item.colour;
      ctx.rotate(-0.5);
      ctx.fillStyle = colour;
      ctx.beginPath();
      ctx.moveTo(-12, 0); ctx.lineTo(-22, -14); ctx.lineTo(-4, -6);
      ctx.closePath();
      ctx.moveTo(-12, 0); ctx.lineTo(-22, 14); ctx.lineTo(-4, 6);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#e7f5ff';
      ctx.beginPath();
      ctx.ellipse(2, 0, 19, 9.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = colour;
      ctx.lineWidth = 3.4;
      ctx.stroke();
      ctx.fillStyle = colour;
      drawStar(ctx, 8, 0, 7, 0.4);
      break;
    }
    case 'slick':
      ctx.fillStyle = 'rgba(99,230,190,0.9)';
      ctx.beginPath();
      ctx.ellipse(0, 6, 20, 13, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#0b7285';
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.9)';
      ctx.lineWidth = 2.4;
      for (const [bx, by, r] of [[-9, -2, 6], [7, -8, 8], [11, 6, 5]]) {
        ctx.beginPath();
        ctx.arc(bx, by, r, 0, Math.PI * 2);
        ctx.stroke();
      }
      break;
    case 'shield':
      ctx.strokeStyle = '#66d9e8';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(0, 0, 17, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = 'rgba(102,217,232,0.35)';
      ctx.beginPath();
      ctx.arc(0, 0, 17, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      drawStar(ctx, 0, 0, 9, 0.3);
      break;
    case 'meteor':
      ctx.fillStyle = '#ffd43b';
      drawStar(ctx, 4, -2, 17, 0.2);
      ctx.strokeStyle = '#f08c00';
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      for (const shift of [-12, 0, 12]) {
        ctx.beginPath();
        ctx.moveTo(-8, shift - 4);
        ctx.lineTo(-22, shift + 8);
        ctx.stroke();
      }
      break;
    case 'storm':
      ctx.fillStyle = '#e599f7';
      ctx.beginPath();
      ctx.moveTo(4, -22);
      ctx.lineTo(-13, 4);
      ctx.lineTo(-1, 4);
      ctx.lineTo(-6, 22);
      ctx.lineTo(14, -5);
      ctx.lineTo(1, -5);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#862e9c';
      ctx.lineWidth = 3;
      ctx.stroke();
      break;
    default:
      break;
  }
  ctx.restore();
}

function drawFlame(ctx, x, y, scale, outer, inner) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.fillStyle = outer;
  ctx.beginPath();
  ctx.moveTo(0, -24);
  ctx.quadraticCurveTo(15, -4, 11, 10);
  ctx.quadraticCurveTo(7, 22, 0, 22);
  ctx.quadraticCurveTo(-7, 22, -11, 10);
  ctx.quadraticCurveTo(-15, -4, 0, -24);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = inner;
  ctx.beginPath();
  ctx.moveTo(0, -8);
  ctx.quadraticCurveTo(8, 4, 5, 13);
  ctx.quadraticCurveTo(2, 19, 0, 19);
  ctx.quadraticCurveTo(-2, 19, -5, 13);
  ctx.quadraticCurveTo(-8, 4, 0, -8);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}
