/**
 * Procedural 4-directional pixel-art character, jeepney, and train sprites.
 */

export function drawCharacterSprite(ctx, x, y, opts) {
  const {
    name = 'Explorer',
    facing = 'down',
    moving = false,
    time = 0,
    scale = 0.55,
    shirt = '#2563eb',
    hair = '#1e293b',
    hat = null,
    pack = '#92400e',
    prop = null, // 'taho' | 'flag' | null
    showName = true
  } = opts;

  const stride = moving ? Math.sin(time * 15) * 2.5 : 0;
  const bob = moving ? Math.abs(Math.cos(time * 15)) * -1.5 : 0;

  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);

  // Ground shadow
  ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
  ctx.beginPath();
  ctx.ellipse(0, 11, 8, 3.5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Legs / Shoes (animated stride)
  ctx.fillStyle = '#1f2937';
  if (facing === 'left' || facing === 'right') {
    ctx.fillRect(-3 + stride, 5, 5, 6);
    ctx.fillRect(-2 - stride, 5, 5, 6);
  } else {
    ctx.fillRect(-5, 5 + stride * 0.5, 4, 6);
    ctx.fillRect(1, 5 - stride * 0.5, 4, 6);
  }

  // Side backpack (drawn before torso on left/right)
  if (facing === 'left') {
    ctx.fillStyle = pack;
    ctx.fillRect(3, -4 + bob, 5, 9);
  } else if (facing === 'right') {
    ctx.fillStyle = pack;
    ctx.fillRect(-8, -4 + bob, 5, 9);
  }

  // Torso / Shirt
  ctx.fillStyle = shirt;
  ctx.fillRect(-6, -5 + bob, 12, 11);

  // Back-facing backpack (drawn ON TOP of torso when facing up)
  if (facing === 'up') {
    ctx.fillStyle = pack;
    ctx.fillRect(-5, -4 + bob, 10, 9);
    ctx.fillStyle = '#b45309';
    ctx.fillRect(-5, -4 + bob, 10, 3);
  }

  // Arms
  ctx.fillStyle = '#f3d2b3';
  if (facing === 'down' || facing === 'up') {
    ctx.fillRect(-9, -4 + bob - stride * 0.4, 3, 8);
    ctx.fillRect(6, -4 + bob + stride * 0.4, 3, 8);
  } else {
    ctx.fillRect(-2 + stride * 0.6, -3 + bob, 4, 8);
  }

  // NPC Props (Taho buckets or PNR signal flag)
  if (prop === 'taho') {
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(-13, 1 + bob, 4, 6);
    ctx.fillRect(9, 1 + bob, 4, 6);
  } else if (prop === 'flag') {
    ctx.fillStyle = '#78350f';
    ctx.fillRect(7, -10 + bob, 2, 14);
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(9, -10 + bob, 6, 4);
  }

  // Head
  ctx.fillStyle = '#f3d2b3';
  ctx.fillRect(-5, -14 + bob, 10, 9);

  // Hair / Hat
  ctx.fillStyle = hair;
  if (facing === 'up') {
    ctx.fillRect(-5, -15 + bob, 10, 9);
  } else if (facing === 'left') {
    ctx.fillRect(-5, -15 + bob, 10, 3);
    ctx.fillRect(1, -12 + bob, 4, 5);
  } else if (facing === 'right') {
    ctx.fillRect(-5, -15 + bob, 10, 3);
    ctx.fillRect(-5, -12 + bob, 4, 5);
  } else {
    ctx.fillRect(-5, -15 + bob, 10, 3);
  }

  if (hat) {
    ctx.fillStyle = hat;
    ctx.fillRect(-7, -16 + bob, 14, 3);
    ctx.fillRect(-5, -19 + bob, 10, 3);
  }

  // Eyes (when not facing up)
  ctx.fillStyle = '#0f172a';
  if (facing === 'down') {
    ctx.fillRect(-3, -10 + bob, 2, 2);
    ctx.fillRect(1, -10 + bob, 2, 2);
  } else if (facing === 'left') {
    ctx.fillRect(-4, -10 + bob, 2, 2);
  } else if (facing === 'right') {
    ctx.fillRect(2, -10 + bob, 2, 2);
  }

  // Nameplate
  if (showName) {
    ctx.font = '600 10px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(15, 23, 42, 0.82)';
    const w = ctx.measureText(name).width + 8;
    ctx.fillRect(-w / 2, -32 + bob, w, 13);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(name, 0, -22 + bob);
  }

  ctx.restore();
}

export function drawJeepneySprite(ctx, x, y, angle, color, scale = 0.55) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(scale, scale);

  // Shadow
  ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
  ctx.fillRect(-13, -5, 28, 13);

  // Main body
  ctx.fillStyle = color;
  ctx.fillRect(-14, -7, 24, 14);

  // Chrome hood & grille (front is +x)
  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(10, -6, 6, 12);

  // Headlights
  ctx.fillStyle = '#fef08a';
  ctx.fillRect(15, -5, 2, 3);
  ctx.fillRect(15, 2, 2, 3);

  // Windshield
  ctx.fillStyle = '#38bdf8';
  ctx.fillRect(7, -5, 3, 10);

  // White roof & silver top-load rack
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(-12, -5, 19, 10);
  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 1;
  ctx.strokeRect(-10, -4, 14, 8);

  // Side accent stripe
  ctx.fillStyle = '#facc15';
  ctx.fillRect(-13, -7, 21, 1.5);
  ctx.fillRect(-13, 5.5, 21, 1.5);

  ctx.restore();
}

export function drawTrainSprite(ctx, x, y, angle, primary, stripe, scale = 0.55) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(scale, scale);

  // 2 coupled carriages
  for (const offset of [-22, 22]) {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
    ctx.fillRect(offset - 19, -7, 40, 16);

    ctx.fillStyle = '#f1f5f9';
    ctx.fillRect(offset - 20, -8, 40, 16);

    // Roof & stripe
    ctx.fillStyle = primary;
    ctx.fillRect(offset - 20, -8, 40, 3);
    ctx.fillRect(offset - 20, 5, 40, 3);

    // Windows
    ctx.fillStyle = '#1e293b';
    for (let wx = -15; wx <= 11; wx += 7) {
      ctx.fillRect(offset + wx, -4, 5, 8);
    }
  }

  // Coupler
  ctx.fillStyle = '#475569';
  ctx.fillRect(-2, -3, 4, 6);

  // Cab headlight
  ctx.fillStyle = stripe;
  ctx.fillRect(41, -4, 2, 8);

  ctx.restore();
}
