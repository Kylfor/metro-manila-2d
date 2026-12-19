/**
 * Cartoon-retro (stein.world-styled) vector-canvas renderer for real OpenStreetMap Blumentritt x Rizal Ave data.
 */
import { drawCharacterSprite, drawJeepneySprite, drawTrainSprite } from './sprites.js?v=25';

const INK = '#241911';

const BLDG_PALETTE = [
  { roof: '#c86442', wall: '#8f4228' }, // Terracotta
  { roof: '#d49a45', wall: '#966826' }, // Warm ochre
  { roof: '#6d9152', wall: '#486334' }, // Moss sage
  { roof: '#4f848c', wall: '#32585e' }, // Dusty teal
  { roof: '#b57c52', wall: '#7d5233' }, // Cedar brown
  { roof: '#c45b5b', wall: '#8a3939' }, // Brick coral
  { roof: '#c8b493', wall: '#8f7d60' }, // Sandstone
  { roof: '#7d8a96', wall: '#505b66' }, // Galvanized tin
  { roof: '#a86f86', wall: '#734759' }, // Warm plum
  { roof: '#7c9665', wall: '#50663e' }  // Olive roof
];

function seededRng(x, y) {
  const n = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453;
  return n - Math.floor(n);
}

function pointInPoly(px, py, pts) {
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const xi = pts[i][0], yi = pts[i][1];
    const xj = pts[j][0], yj = pts[j][1];
    const intersect = yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi + 1e-9) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function pointOnPath(pts, tNorm) {
  if (!pts.length) return { x: 0, y: 0, angle: 0 };
  if (pts.length === 1) return { x: pts[0][0], y: pts[0][1], angle: 0 };
  let total = 0;
  const segs = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const len = Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]);
    segs.push(len);
    total += len;
  }
  let target = (tNorm % 1) * total;
  for (let i = 0; i < segs.length; i++) {
    if (target <= segs[i] || i === segs.length - 1) {
      const f = segs[i] ? target / segs[i] : 0;
      const x = pts[i][0] + (pts[i + 1][0] - pts[i][0]) * f;
      const y = pts[i][1] + (pts[i + 1][1] - pts[i][1]) * f;
      const angle = Math.atan2(pts[i + 1][1] - pts[i][1], pts[i + 1][0] - pts[i][0]);
      return { x, y, angle };
    }
    target -= segs[i];
  }
  return { x: pts[0][0], y: pts[0][1], angle: 0 };
}

function distToSegment(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1, dy = y2 - y1;
  const l2 = dx * dx + dy * dy;
  if (l2 === 0) return Math.hypot(px - x1, py - y1);
  const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / l2));
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

function createGroundPattern(ctx) {
  const tile = document.createElement('canvas');
  tile.width = 32;
  tile.height = 32;
  const tctx = tile.getContext('2d');
  // Warm sandy-parchment sidewalk paver texture
  tctx.fillStyle = '#d9c7a4';
  tctx.fillRect(0, 0, 32, 32);
  tctx.strokeStyle = 'rgba(140, 112, 76, 0.22)';
  tctx.lineWidth = 1;
  tctx.strokeRect(0.5, 0.5, 15, 15);
  tctx.strokeRect(16.5, 0.5, 15, 15);
  tctx.strokeRect(0.5, 16.5, 15, 15);
  tctx.strokeRect(16.5, 16.5, 15, 15);
  // Subtle warm pixel speckles
  tctx.fillStyle = '#cbb68d';
  tctx.fillRect(4, 5, 2, 2);
  tctx.fillRect(21, 11, 2, 2);
  tctx.fillRect(10, 24, 2, 2);
  tctx.fillStyle = '#e8d9ba';
  tctx.fillRect(25, 22, 2, 2);
  tctx.fillRect(13, 3, 2, 2);
  return ctx.createPattern(tile, 'repeat');
}

export function createOsmCanvas(canvas, minimap, osm, spots, npcs, callbacks) {
  const ctx = canvas.getContext('2d');
  const mctx = minimap.getContext('2d');
  const { width: WORLD_W, height: WORLD_H } = osm.world;
  const groundPattern = createGroundPattern(ctx);

  // Build smooth transit/jeepney paths from real OSM data
  const lrtPath = osm.rails.find((r) => r.kind === 'light_rail')?.pts || [];
  const pnrPath = osm.rails.find((r) => r.kind === 'rail')?.pts || [];
  const primaryRoads = osm.roads.filter((r) => r.kind === 'primary' && r.pts.length >= 2);
  const jeepneys = primaryRoads.slice(0, 8).map((r, idx) => ({
    pts: r.pts,
    offset: (idx * 0.17) % 1,
    speed: 0.045 + (idx % 3) * 0.012,
    color: ['#eab308', '#dc2626', '#2563eb', '#16a34a', '#ea580c'][idx % 5]
  }));

  // Clean & Y-sort buildings once at startup
  const cleanBuildings = [];
  {
    const sorted = [...osm.buildings]
      .filter((b) => b.bbox[2] - b.bbox[0] >= 10 && b.bbox[3] - b.bbox[1] >= 10)
      .sort((a, b) => a.bbox[3] - b.bbox[3]);

    for (const b of sorted) {
      const [x0, y0, x1, y1] = b.bbox;
      const areaA = (x1 - x0) * (y1 - y0);
      const overlaps = cleanBuildings.some((other) => {
        const [ox0, oy0, ox1, oy1] = other.bbox;
        const ix = Math.max(0, Math.min(x1, ox1) - Math.max(x0, ox0));
        const iy = Math.max(0, Math.min(y1, oy1) - Math.max(y0, oy0));
        return ix * iy > 0.45 * Math.min(areaA, (ox1 - ox0) * (oy1 - oy0));
      });
      if (overlaps) continue;

      const cx = (x0 + x1) / 2;
      const cy = (y0 + y1) / 2;
      const pts = b.pts.map(([px, py]) => {
        const dx = px - cx, dy = py - cy;
        const len = Math.hypot(dx, dy) || 1;
        const pull = Math.min(1.6, len * 0.15);
        return [px - (dx / len) * pull, py - (dy / len) * pull];
      });
      const r1 = seededRng(x0, y0);
      const r2 = seededRng(x1, y1);
      const wallH = Math.round(5 + r1 * 10);
      const palette = BLDG_PALETTE[Math.floor(r2 * BLDG_PALETTE.length)];
      cleanBuildings.push({ ...b, pts, wallH, palette });
    }
    cleanBuildings.sort((a, b) => a.bbox[3] - b.bbox[3]);
  }

  function roadWidth(kind) {
    if (kind === 'primary' || kind === 'trunk') return 38;
    if (kind === 'secondary' || kind === 'tertiary') return 28;
    if (kind === 'residential' || kind === 'unclassified') return 20;
    if (kind === 'service') return 13;
    return 8;
  }

  // Group nearby OSM 'steps' ways into clean rectangular RPG staircases (the 4 LRT-1 entrances)
  const staircases = [];
  {
    const stepWays = osm.roads.filter((r) => r.kind === 'steps' && r.pts.length >= 2);
    for (const r of stepWays) {
      let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
      for (const [x, y] of r.pts) {
        if (x < minX) minX = x; if (y < minY) minY = y;
        if (x > maxX) maxX = x; if (y > maxY) maxY = y;
      }
      const cx = (minX + maxX) / 2;
      const cy = (minY + maxY) / 2;
      const existing = staircases.find((s) => Math.hypot(s.cx - cx, s.cy - cy) < 34);
      if (existing) {
        existing.cx = (existing.cx + cx) / 2;
        existing.cy = (existing.cy + cy) / 2;
      } else {
        staircases.push({ cx, cy, w: 22, h: 16 });
      }
    }
  }

  // Scatter deterministic stein.world-style cartoon trees on open sidewalk spaces
  const trees = [];
  for (let i = 0; i < 120; i++) {
    const tx = 80 + seededRng(i * 3.1, 17.7) * (WORLD_W - 160);
    const ty = 80 + seededRng(29.3, i * 5.7) * (WORLD_H - 160);

    let bad = false;
    for (const b of cleanBuildings) {
      const [x0, y0, x1, y1] = b.bbox;
      if (tx >= x0 - 10 && tx <= x1 + 10 && ty >= y0 - 14 && ty <= y1 + 10) { bad = true; break; }
    }
    if (bad) continue;
    for (const r of osm.roads) {
      const half = roadWidth(r.kind) / 2 + 9;
      for (let j = 0; j < r.pts.length - 1; j++) {
        if (distToSegment(tx, ty, r.pts[j][0], r.pts[j][1], r.pts[j + 1][0], r.pts[j + 1][1]) < half) {
          bad = true; break;
        }
      }
      if (bad) break;
    }
    if (!bad && trees.every((t) => Math.hypot(t.x - tx, t.y - ty) > 26)) {
      trees.push({ x: tx, y: ty, r: 7 + seededRng(tx, ty) * 4 });
    }
  }

  // Pre-render warm parchment minimap once
  const mmCache = document.createElement('canvas');
  mmCache.width = minimap.width;
  mmCache.height = minimap.height;
  const mmCtx = mmCache.getContext('2d');
  mmCtx.fillStyle = '#d9c7a4';
  mmCtx.fillRect(0, 0, mmCache.width, mmCache.height);
  const sx = mmCache.width / WORLD_W;
  const sy = mmCache.height / WORLD_H;

  mmCtx.fillStyle = '#9c7f57';
  for (const b of cleanBuildings) {
    const [x0, y0, x1, y1] = b.bbox;
    mmCtx.fillRect(x0 * sx, y0 * sy, Math.max(1, (x1 - x0) * sx), Math.max(1, (y1 - y0) * sy));
  }
  for (const r of osm.roads) {
    mmCtx.strokeStyle = ['primary', 'trunk', 'secondary'].includes(r.kind) ? '#4d443c' : '#7a6c5d';
    mmCtx.lineWidth = ['primary', 'trunk'].includes(r.kind) ? 2 : 1;
    mmCtx.beginPath();
    r.pts.forEach(([x, y], i) => (i === 0 ? mmCtx.moveTo(x * sx, y * sy) : mmCtx.lineTo(x * sx, y * sy)));
    mmCtx.stroke();
  }
  for (const rl of osm.rails) {
    if (rl.kind !== 'light_rail' && rl.kind !== 'rail') continue;
    mmCtx.strokeStyle = rl.kind === 'light_rail' ? '#2d7a46' : '#b45309';
    mmCtx.lineWidth = 1.5;
    mmCtx.beginPath();
    rl.pts.forEach(([x, y], i) => (i === 0 ? mmCtx.moveTo(x * sx, y * sy) : mmCtx.lineTo(x * sx, y * sy)));
    mmCtx.stroke();
  }

  // Precompute clean, well-spaced mid-block street labels
  const streetLabels = [];
  {
    const namedRoads = osm.roads.filter(
      (r) => r.name && ['primary', 'secondary', 'tertiary', 'residential'].includes(r.kind) && r.pts.length >= 2
    );
    const byName = new Map();
    for (const r of namedRoads) {
      if (!byName.has(r.name)) byName.set(r.name, []);
      byName.get(r.name).push(r);
    }

    for (const [name, segGroups] of byName.entries()) {
      const candidates = [];
      for (const r of segGroups) {
        for (let i = 0; i < r.pts.length - 1; i++) {
          const [x1, y1] = r.pts[i];
          const [x2, y2] = r.pts[i + 1];
          const segLen = Math.hypot(x2 - x1, y2 - y1);
          if (segLen < 28) continue;

          const mx = (x1 + x2) / 2;
          const my = (y1 + y2) / 2;
          if (mx < 60 || mx > WORLD_W - 60 || my < 60 || my > WORLD_H - 60) continue;

          let minOther = Infinity;
          for (const other of namedRoads) {
            if (other.name === name) continue;
            for (let j = 0; j < other.pts.length - 1; j++) {
              const d = distToSegment(mx, my, other.pts[j][0], other.pts[j][1], other.pts[j + 1][0], other.pts[j + 1][1]);
              if (d < minOther) minOther = d;
            }
          }

          if (minOther >= 24) {
            let angle = Math.atan2(y2 - y1, x2 - x1);
            if (angle > Math.PI / 2 || angle < -Math.PI / 2) angle += Math.PI;
            candidates.push({ name, x: mx, y: my, angle, score: Math.min(minOther, 90) + segLen * 0.1 });
          }
        }
      }

      candidates.sort((a, b) => b.score - a.score);
      const placedForThisRoad = [];
      for (const c of candidates) {
        const farFromSame = placedForThisRoad.every((p) => Math.hypot(p.x - c.x, p.y - c.y) >= 210);
        const farFromAny = streetLabels.every((p) => Math.hypot(p.x - c.x, p.y - c.y) >= 85);
        if (farFromSame && farFromAny) {
          placedForThisRoad.push(c);
          streetLabels.push(c);
        }
      }
    }
  }

  let player = null;
  const ZOOM = 2.8;
  const CHAR_SCALE = 0.55;
  const keys = new Set();
  let clickTarget = null;
  let time = 0;
  let lastLoc = '';

  function resize() {
    canvas.width = canvas.clientWidth || window.innerWidth;
    canvas.height = canvas.clientHeight || window.innerHeight;
  }
  window.addEventListener('resize', resize);
  resize();

  function isTyping() {
    const a = document.activeElement;
    return a && (a.tagName === 'INPUT' || a.tagName === 'TEXTAREA');
  }

  window.addEventListener('keydown', (e) => {
    if (isTyping()) return;
    const k = e.key.toLowerCase();
    if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) {
      e.preventDefault();
      keys.add(k);
      clickTarget = null;
    } else if (k === 'e') {
      e.preventDefault();
      const npc = getNearestNpc();
      if (npc) callbacks.onNpcDialogue(npc);
    } else if (k === 'p') {
      e.preventDefault();
      callbacks.onTogglePassport();
    }
  });

  window.addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));

  function getCamera() {
    if (!player) return { x: 0, y: 0 };
    const viewW = canvas.width / ZOOM;
    const viewH = canvas.height / ZOOM;
    const maxCamX = Math.max(0, WORLD_W - viewW);
    const maxCamY = Math.max(0, WORLD_H - viewH);
    return {
      x: Math.max(0, Math.min(maxCamX, player.x - viewW / 2)),
      y: Math.max(0, Math.min(maxCamY, player.y - viewH / 2))
    };
  }

  canvas.addEventListener('click', (e) => {
    if (!player) return;
    const rect = canvas.getBoundingClientRect();
    const cam = getCamera();
    const wx = (e.clientX - rect.left) / ZOOM + cam.x;
    const wy = (e.clientY - rect.top) / ZOOM + cam.y;

    const npc = npcs.find((n) => Math.hypot(n.x - wx, n.y - wy) < 20);
    if (npc && Math.hypot(npc.x - player.x, npc.y - player.y) <= 45) {
      callbacks.onNpcDialogue(npc);
      return;
    }

    clickTarget = {
      x: Math.max(20, Math.min(WORLD_W - 20, wx)),
      y: Math.max(20, Math.min(WORLD_H - 20, wy))
    };
  });

  function isBlocked(x, y) {
    for (const b of cleanBuildings) {
      const [x0, y0, x1, y1] = b.bbox;
      if (x >= x0 && x <= x1 && y >= y0 && y <= y1) {
        if (pointInPoly(x, y, b.pts)) return true;
      }
    }
    return false;
  }

  function getNearestNpc() {
    if (!player) return null;
    return npcs.find((n) => Math.hypot(n.x - player.x, n.y - player.y) <= 42) || null;
  }

  function updateLocationReadout() {
    if (!player) return;
    const spot = spots.find((s) => Math.hypot(s.x - player.x, s.y - player.y) <= s.radius);
    let label = 'Blumentritt × Rizal Ave · Santa Cruz';
    if (spot) {
      label = `${spot.name} (${spot.category})`;
    } else {
      let bestDist = 26;
      for (const r of osm.roads) {
        if (!r.name) continue;
        for (let i = 0; i < r.pts.length - 1; i++) {
          const d = distToSegment(player.x, player.y, r.pts[i][0], r.pts[i][1], r.pts[i + 1][0], r.pts[i + 1][1]);
          if (d < bestDist) {
            bestDist = d;
            label = r.name;
          }
        }
      }
    }
    if (label !== lastLoc) {
      lastLoc = label;
      callbacks.onLocationChange(label);
    }
  }

  function syncPlayer(p) {
    player = { ...p };
    updateLocationReadout();
  }

  function drawStaircase(cx, cy, w, h) {
    const x = cx - w / 2;
    const y = cy - h / 2;
    const railW = 2.6;
    const frontH = 4.2;

    // Soft shadow
    ctx.fillStyle = 'rgba(36, 25, 17, 0.24)';
    ctx.fillRect(x + 2, y + 2, w, h);

    // Step treads & shaded risers (light cream stone + slate-olive riser)
    const innerX = x + railW;
    const innerW = w - railW * 2;
    const stepsH = h - frontH;
    const stepCount = 4;
    const stepH = stepsH / stepCount;

    for (let i = 0; i < stepCount; i++) {
      const sy = y + i * stepH;
      ctx.fillStyle = '#e8e2c5';
      ctx.fillRect(innerX, sy, innerW, stepH * 0.62);
      ctx.fillStyle = '#666b5e';
      ctx.fillRect(innerX, sy + stepH * 0.62, innerW, stepH * 0.38);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(innerX, sy + stepH);
      ctx.lineTo(innerX + innerW, sy + stepH);
      ctx.stroke();
    }

    // Wooden left & right side railings
    ctx.fillStyle = '#b88948';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.1;
    ctx.fillRect(x, y, railW, h);
    ctx.strokeRect(x, y, railW, h);
    ctx.fillRect(x + w - railW, y, railW, h);
    ctx.strokeRect(x + w - railW, y, railW, h);

    // Front wooden balustrade (top rail + vertical balusters + bottom sill)
    const fy = y + stepsH;
    ctx.fillStyle = '#7a5429';
    ctx.fillRect(x, fy, w, frontH);
    ctx.strokeRect(x, fy, w, frontH);

    // Balusters
    ctx.fillStyle = '#47311a';
    for (let bx = x + 3.5; bx < x + w - 3.5; bx += 3.5) {
      ctx.fillRect(bx, fy + 1.2, 1.4, frontH - 2.2);
    }

    // Top oak handrail bar
    ctx.fillStyle = '#c99853';
    ctx.fillRect(x, fy - 1, w, 2);
    ctx.strokeRect(x, fy - 1, w, 2);
  }

  function drawTree(tx, ty, r) {
    ctx.fillStyle = 'rgba(36, 25, 17, 0.22)';
    ctx.beginPath(); ctx.ellipse(tx + 2, ty + r * 0.7, r * 0.9, r * 0.45, 0, 0, Math.PI * 2); ctx.fill();

    ctx.fillStyle = '#3f7d32';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.arc(tx, ty, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

    ctx.fillStyle = '#65b344';
    ctx.beginPath(); ctx.arc(tx - r * 0.22, ty - r * 0.22, r * 0.62, 0, Math.PI * 2); ctx.fill();

    ctx.fillStyle = '#9be06c';
    ctx.beginPath(); ctx.arc(tx - r * 0.35, ty - r * 0.35, r * 0.28, 0, Math.PI * 2); ctx.fill();
  }

  let last = performance.now();
  function loop(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    time += dt;

    if (player) {
      let dx = 0, dy = 0;
      if (keys.has('w') || keys.has('arrowup')) dy -= 1;
      if (keys.has('s') || keys.has('arrowdown')) dy += 1;
      if (keys.has('a') || keys.has('arrowleft')) dx -= 1;
      if (keys.has('d') || keys.has('arrowright')) dx += 1;

      let moving = false;
      const speed = 165;

      if (dx !== 0 || dy !== 0) {
        const l = Math.hypot(dx, dy);
        dx /= l; dy /= l; moving = true;
      } else if (clickTarget) {
        const tx = clickTarget.x - player.x;
        const ty = clickTarget.y - player.y;
        const d = Math.hypot(tx, ty);
        if (d > 5) { dx = tx / d; dy = ty / d; moving = true; }
        else clickTarget = null;
      }

      if (moving) {
        if (Math.abs(dx) > Math.abs(dy)) player.facing = dx > 0 ? 'right' : 'left';
        else player.facing = dy > 0 ? 'down' : 'up';

        const nx = Math.max(20, Math.min(WORLD_W - 20, player.x + dx * speed * dt));
        const ny = Math.max(20, Math.min(WORLD_H - 20, player.y + dy * speed * dt));
        if (!isBlocked(nx, player.y)) player.x = nx;
        if (!isBlocked(player.x, ny)) player.y = ny;
        updateLocationReadout();
        callbacks.onMovePos(Math.round(player.x), Math.round(player.y));
      }

      const cam = getCamera();
      const viewW = canvas.width / ZOOM;
      const viewH = canvas.height / ZOOM;
      const vx0 = cam.x - 40, vy0 = cam.y - 40;
      const vx1 = cam.x + viewW + 40, vy1 = cam.y + viewH + 40;

      ctx.save();
      ctx.scale(ZOOM, ZOOM);
      ctx.translate(-cam.x, -cam.y);

      // Textured warm sandy-parchment sidewalk ground
      ctx.fillStyle = groundPattern || '#d9c7a4';
      ctx.fillRect(vx0, vy0, viewW + 80, viewH + 80);

      // 1. Roads: 4-pass cartoon-retro rendering (ink edge -> sandstone curb -> warm umber asphalt -> gold dashes)
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      ctx.strokeStyle = INK;
      for (const r of osm.roads) {
        if (r.kind === 'steps') continue;
        ctx.lineWidth = roadWidth(r.kind) + 5;
        ctx.beginPath();
        r.pts.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
        ctx.stroke();
      }

      ctx.strokeStyle = '#c9b38c';
      for (const r of osm.roads) {
        if (r.kind === 'steps') continue;
        ctx.lineWidth = roadWidth(r.kind) + 3;
        ctx.beginPath();
        r.pts.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
        ctx.stroke();
      }

      for (const r of osm.roads) {
        if (r.kind === 'steps' || ['primary', 'trunk', 'secondary'].includes(r.kind)) continue;
        ctx.strokeStyle = '#63584e';
        ctx.lineWidth = roadWidth(r.kind);
        ctx.beginPath();
        r.pts.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
        ctx.stroke();
      }
      for (const r of osm.roads) {
        if (!['primary', 'trunk', 'secondary'].includes(r.kind)) continue;
        ctx.strokeStyle = '#4d443c';
        ctx.lineWidth = roadWidth(r.kind);
        ctx.beginPath();
        r.pts.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
        ctx.stroke();
      }

      // Pass 2b: Rectangular RPG Staircases at the 4 LRT-1 Blumentritt entrances
      for (const sc of staircases) {
        if (sc.cx < vx0 || sc.cx > vx1 || sc.cy < vy0 || sc.cy > vy1) continue;
        drawStaircase(sc.cx, sc.cy, sc.w, sc.h);
      }

      // Pass 3: Warm golden center dashes on primary/trunk roads
      ctx.save();
      ctx.setLineDash([10, 10]);
      ctx.strokeStyle = '#f5d061';
      ctx.lineWidth = 2;
      for (const r of osm.roads) {
        if (r.kind !== 'primary' && r.kind !== 'trunk') continue;
        ctx.beginPath();
        r.pts.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
        ctx.stroke();
      }
      ctx.restore();

      // 2. Ground-Level PNR Tracks (warm timber + steel + ink) & Train
      for (const rl of osm.rails) {
        if (rl.kind !== 'rail') continue;
        ctx.strokeStyle = INK;
        ctx.lineWidth = 7;
        ctx.beginPath();
        rl.pts.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
        ctx.stroke();

        ctx.strokeStyle = '#735334';
        ctx.lineWidth = 5;
        ctx.stroke();

        ctx.strokeStyle = '#e6d8be';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
      if (pnrPath.length >= 2) {
        const pnrPos = pointOnPath(pnrPath, time * 0.03);
        drawTrainSprite(ctx, pnrPos.x, pnrPos.y, pnrPos.angle, '#ea580c', '#fef08a', CHAR_SCALE);
      }

      // 3. Animated Jeepneys
      for (const j of jeepneys) {
        const jp = pointOnPath(j.pts, j.offset + time * j.speed);
        drawJeepneySprite(ctx, jp.x, jp.y, jp.angle, j.color, CHAR_SCALE);
      }

      // 4. 2.5D Cartoon Buildings (ink outlines, warm RNG facades, rooftop details)
      ctx.lineWidth = 1.1;
      for (const b of cleanBuildings) {
        const [x0, y0, x1, y1] = b.bbox;
        const wallH = b.wallH;
        if (x1 < vx0 || x0 > vx1 || y1 < vy0 || y0 - wallH > vy1) continue;

        const wallColor = b.name ? '#9a5b13' : b.palette.wall;
        const roofColor = b.name ? '#e09126' : b.palette.roof;

        ctx.fillStyle = 'rgba(36, 25, 17, 0.18)';
        ctx.beginPath();
        b.pts.forEach(([x, y], idx) => (idx === 0 ? ctx.moveTo(x + 3, y + 3) : ctx.lineTo(x + 3, y + 3)));
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = wallColor;
        ctx.strokeStyle = INK;
        for (let k = 0; k < b.pts.length - 1; k++) {
          const [ax, ay] = b.pts[k];
          const [bx, by] = b.pts[k + 1];
          ctx.beginPath();
          ctx.moveTo(ax, ay);
          ctx.lineTo(bx, by);
          ctx.lineTo(bx, by - wallH);
          ctx.lineTo(ax, ay - wallH);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        }

        ctx.fillStyle = roofColor;
        ctx.strokeStyle = INK;
        ctx.beginPath();
        b.pts.forEach(([x, y], idx) => (idx === 0 ? ctx.moveTo(x, y - wallH) : ctx.lineTo(x, y - wallH)));
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Rooftop skylight/vent on larger buildings
        if (x1 - x0 > 30 && y1 - y0 > 26) {
          const cx = (x0 + x1) / 2;
          const cy = (y0 + y1) / 2 - wallH;
          ctx.fillStyle = 'rgba(36, 25, 17, 0.22)';
          ctx.fillRect(cx - 4, cy - 3, 8, 6);
          ctx.strokeStyle = INK;
          ctx.lineWidth = 0.8;
          ctx.strokeRect(cx - 4, cy - 3, 8, 6);
          ctx.lineWidth = 1.1;
        }
      }

      // 4b. Sidewalk Trees
      for (const tr of trees) {
        if (tr.x < vx0 || tr.x > vx1 || tr.y < vy0 || tr.y > vy1) continue;
        drawTree(tr.x, tr.y, tr.r);
      }

      // 5. Elevated LRT-1 Viaduct & Gliding Train
      for (const rl of osm.rails) {
        if (rl.kind !== 'light_rail') continue;
        ctx.strokeStyle = 'rgba(36, 25, 17, 0.35)';
        ctx.lineWidth = 14;
        ctx.beginPath();
        rl.pts.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
        ctx.stroke();

        ctx.strokeStyle = 'rgba(45, 122, 70, 0.32)';
        ctx.lineWidth = 11;
        ctx.stroke();

        ctx.strokeStyle = '#4ade80';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
      if (lrtPath.length >= 2) {
        const lrtPos = pointOnPath(lrtPath, time * 0.055);
        drawTrainSprite(ctx, lrtPos.x, lrtPos.y, lrtPos.angle, '#2d7a46', '#fef08a', CHAR_SCALE);
      }

      // 6. Street Names painted cleanly on mid-block asphalt
      ctx.font = '700 10px "Fredoka", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (const sl of streetLabels) {
        if (sl.x < vx0 || sl.x > vx1 || sl.y < vy0 || sl.y > vy1) continue;
        ctx.save();
        ctx.translate(sl.x, sl.y);
        ctx.rotate(sl.angle);
        ctx.scale(CHAR_SCALE, CHAR_SCALE);
        ctx.fillStyle = 'rgba(245, 236, 215, 0.68)';
        ctx.fillText(sl.name.toUpperCase(), 0, 0);
        ctx.restore();
      }
      ctx.textBaseline = 'alphabetic';

      // 7. Station & Landmark Pins (skip corner pins, outlined text within proximity)
      for (const sp of spots) {
        if (sp.hidePin) continue;
        if (sp.x < vx0 || sp.x > vx1 || sp.y < vy0 || sp.y > vy1) continue;
        const nearSpot = Math.hypot(sp.x - player.x, sp.y - player.y) <= 125;
        ctx.save();
        ctx.translate(sp.x, sp.y);
        ctx.scale(CHAR_SCALE, CHAR_SCALE);
        ctx.fillStyle = sp.id.includes('lrt') ? '#22c55e' : sp.id.includes('pnr') ? '#ea580c' : '#eab308';
        ctx.beginPath(); ctx.arc(0, 0, 7, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.stroke();

        if (nearSpot) {
          ctx.font = '700 11px "Fredoka", system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.lineWidth = 3;
          ctx.strokeStyle = INK;
          ctx.strokeText(sp.name, 0, -13);
          ctx.fillStyle = '#fde047';
          ctx.fillText(sp.name, 0, -13);
        }
        ctx.restore();
      }

      // 8. NPCs & Player
      for (const npc of npcs) {
        const veryClose = Math.hypot(npc.x - player.x, npc.y - player.y) <= 55;
        const npcStyle =
          npc.id === 'taho_vendor'
            ? { shirt: '#f5ecd7', hat: '#d97706', prop: 'taho' }
            : npc.id === 'pnr_flagman'
              ? { shirt: '#f97316', hat: '#3d2c1e', prop: 'flag' }
              : { shirt: '#0d9488', hair: '#451a03' };
        drawCharacterSprite(ctx, npc.x, npc.y, {
          name: npc.name,
          facing: 'down',
          moving: false,
          time,
          scale: CHAR_SCALE,
          showName: veryClose,
          ...npcStyle
        });
      }
      drawCharacterSprite(ctx, player.x, player.y, {
        name: player.name,
        facing: player.facing || 'down',
        moving,
        time,
        scale: CHAR_SCALE,
        shirt: '#3b82f6',
        showName: true
      });

      const nearNpc = getNearestNpc();
      if (nearNpc) {
        ctx.save();
        ctx.translate(nearNpc.x, nearNpc.y);
        ctx.scale(CHAR_SCALE, CHAR_SCALE);
        ctx.fillStyle = '#fde047';
        ctx.fillRect(-28, -44, 56, 15);
        ctx.strokeStyle = INK;
        ctx.lineWidth = 1.5;
        ctx.strokeRect(-28, -44, 56, 15);
        ctx.font = '700 10px "Fredoka", system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = INK;
        ctx.fillText('[E] Talk', 0, -33);
        ctx.restore();
      }

      ctx.restore();

      // Minimap
      mctx.drawImage(mmCache, 0, 0);
      mctx.fillStyle = '#dc2626';
      mctx.fillRect(player.x * sx - 3, player.y * sy - 3, 6, 6);
      mctx.strokeStyle = INK;
      mctx.lineWidth = 1;
      mctx.strokeRect(player.x * sx - 3, player.y * sy - 3, 6, 6);
    }

    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);

  return { syncPlayer };
}
