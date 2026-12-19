/**
 * Cartoon-retro 4-directional pixel-art character, jeepney, and train sprites
 * styled with crisp #241911 dark-ink outlines to match the stein.world palette.
 */

const INK = '#241911';

function outlinedRect(ctx, x, y, w, h, fill) {
  ctx.fillStyle = fill;
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.2;
  ctx.strokeRect(x, y, w, h);
}

export function drawCharacterSprite(ctx, x, y, opts) {
  const {
    name = 'Explorer',
    facing = 'down',
    moving = false,
    time = 0,
    scale = 0.55,
    shirt = '#3b82f6',
    hair = '#3b2416',
    hat = null,
    pack = '#a16207',
    prop = null,
    showName = true
  } = opts;

  const stride = moving ? Math.sin(time * 15) * 2.5 : 0;
  const bob = moving ? Math.abs(Math.cos(time * 15)) * -1.5 : 0;

  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);

  // Soft warm shadow
  ctx.fillStyle = 'rgba(36, 25, 17, 0.30)';
  ctx.beginPath();
  ctx.ellipse(0, 11.5, 8.5, 3.8, 0, 0, Math.PI * 2);
  ctx.fill();

  // Legs / Boots
  if (facing === 'left' || facing === 'right') {
    outlinedRect(ctx, -3 + stride, 5, 5, 6, '#3d2c1e');
    outlinedRect(ctx, -2 - stride, 5, 5, 6, '#3d2c1e');
  } else {
    outlinedRect(ctx, -5.5, 5 + stride * 0.5, 4.5, 6, '#3d2c1e');
    outlinedRect(ctx, 1, 5 - stride * 0.5, 4.5, 6, '#3d2c1e');
  }

  // Side backpack
  if (facing === 'left') outlinedRect(ctx, 3, -4 + bob, 5, 9, pack);
  else if (facing === 'right') outlinedRect(ctx, -8, -4 + bob, 5, 9, pack);

  // Torso / Shirt
  outlinedRect(ctx, -6, -5 + bob, 12, 11, shirt);

  // Back-facing backpack (drawn on top of torso)
  if (facing === 'up') {
    outlinedRect(ctx, -5, -4 + bob, 10, 9, pack);
    ctx.fillStyle = '#d97706';
    ctx.fillRect(-4, -3 + bob, 8, 3);
  }

  // Arms
  if (facing === 'down' || facing === 'up') {
    outlinedRect(ctx, -9, -4 + bob - stride * 0.4, 3, 8, '#f5d0a9');
    outlinedRect(ctx, 6, -4 + bob + stride * 0.4, 3, 8, '#f5d0a9');
  } else {
    outlinedRect(ctx, -2 + stride * 0.6, -3 + bob, 4, 8, '#f5d0a9');
  }

  // NPC Props
  if (prop === 'taho') {
    outlinedRect(ctx, -13.5, 1 + bob, 4.5, 6, '#cbd5e1');
    outlinedRect(ctx, 9, 1 + bob, 4.5, 6, '#cbd5e1');
  } else if (prop === 'flag') {
    ctx.fillStyle = '#6b4226';
    ctx.fillRect(7, -10 + bob, 2, 14);
    outlinedRect(ctx, 9, -10 + bob, 6, 4.5, '#dc2626');
  }

  // Head
  outlinedRect(ctx, -5.5, -14.5 + bob, 11, 9.5, '#f5d0a9');

  // Hair
  ctx.fillStyle = hair;
  if (facing === 'up') {
    outlinedRect(ctx, -5.5, -15.5 + bob, 11, 9.5, hair);
  } else if (facing === 'left') {
    ctx.fillRect(-5.5, -15 + bob, 11, 3.5);
    ctx.fillRect(1, -12 + bob, 4.5, 5.5);
  } else if (facing === 'right') {
    ctx.fillRect(-5.5, -15 + bob, 11, 3.5);
    ctx.fillRect(-5.5, -12 + bob, 4.5, 5.5);
  } else {
    ctx.fillRect(-5.5, -15 + bob, 11, 3.5);
  }

  if (hat) {
    outlinedRect(ctx, -7.5, -16.5 + bob, 15, 3, hat);
    outlinedRect(ctx, -5, -19.5 + bob, 10, 3, hat);
  }

  // Eyes
  ctx.fillStyle = INK;
  if (facing === 'down') {
    ctx.fillRect(-3.2, -10 + bob, 2, 2.2);
    ctx.fillRect(1.2, -10 + bob, 2, 2.2);
  } else if (facing === 'left') {
    ctx.fillRect(-4, -10 + bob, 2, 2.2);
  } else if (facing === 'right') {
    ctx.fillRect(2, -10 + bob, 2, 2.2);
  }

  // Outlined retro nameplate (stein.world style—no box!)
  if (showName) {
    ctx.font = '700 10px "Fredoka", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 2.6;
    ctx.strokeStyle = INK;
    ctx.strokeText(name, 0, -21 + bob);
    ctx.fillStyle = '#fef3c7';
    ctx.fillText(name, 0, -21 + bob);
  }

  ctx.restore();
}

export function drawJeepneySprite(ctx, x, y, angle, color, scale = 0.55) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(scale, scale);

  // Shadow
  ctx.fillStyle = 'rgba(36, 25, 17, 0.28)';
  ctx.fillRect(-13, -5, 30, 14);

  // Main body + chrome hood with dark ink outline
  outlinedRect(ctx, -14, -7, 24, 14, color);
  outlinedRect(ctx, 10, -6, 6, 12, '#e2e8f0');

  // Headlights
  ctx.fillStyle = '#fef08a';
  ctx.fillRect(14.5, -5, 2, 3);
  ctx.fillRect(14.5, 2, 2, 3);

  // Windshield
  outlinedRect(ctx, 7, -5, 3, 10, '#38bdf8');

  // Cream roof & top-load rack
  outlinedRect(ctx, -12, -5, 19, 10, '#f5ecd7');
  ctx.strokeStyle = '#8c704c';
  ctx.lineWidth = 1;
  ctx.strokeRect(-10, -3.5, 14, 7);

  // Side racing stripe
  ctx.fillStyle = '#facc15';
  ctx.fillRect(-13, -6.5, 21, 1.5);
  ctx.fillRect(-13, 5, 21, 1.5);

  ctx.restore();
}

export function drawTrainSprite(ctx, x, y, angle, primary, stripe, scale = 0.55) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(scale, scale);

  for (const offset of [-22, 22]) {
    ctx.fillStyle = 'rgba(36, 25, 17, 0.28)';
    ctx.fillRect(offset - 19, -7, 40, 17);

    outlinedRect(ctx, offset - 20, -8, 40, 16, '#f5ecd7');

    ctx.fillStyle = primary;
    ctx.fillRect(offset - 19, -7.5, 38, 3);
    ctx.fillRect(offset - 19, 4.5, 38, 3);

    ctx.fillStyle = '#29211a';
    for (let wx = -15; wx <= 11; wx += 7) {
      ctx.fillRect(offset + wx, -3.5, 5, 7);
    }
  }

  outlinedRect(ctx, -2, -3, 4, 6, '#5c5248');
  ctx.fillStyle = stripe;
  ctx.fillRect(40.5, -4, 2, 8);

  ctx.restore();
}
