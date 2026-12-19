/**
 * Clean, lively daylight vector-canvas renderer for real OpenStreetMap Blumentritt x Rizal Ave data.
 */
import { drawCharacterSprite, drawJeepneySprite, drawTrainSprite } from './sprites.js?v=20';

const BLDG_PALETTE = [
  { roof: '#c26a4a', wall: '#8c462e' }, // Terracotta
  { roof: '#7c8b99', wall: '#525f6b' }, // Galvanized steel
  { roof: '#c7b9a5', wall: '#948775' }, // Warm cream
  { roof: '#527988', wall: '#36525e' }, // Slate teal
  { roof: '#b88b68', wall: '#826045' }, // Warm sand
  { roof: '#8c96a3', wall: '#616b78' }, // Cool grey
  { roof: '#6b8e78', wall: '#476352' }, // Sage green
  { roof: '#b56576', wall: '#7d414e' }, // Dusty rose
  { roof: '#d49a56', wall: '#966932' }, // Ochre
  { roof: '#687996', wall: '#46546b' }  // Denim blue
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

export function createOsmCanvas(canvas, minimap, osm, spots, npcs, callbacks) {
  const ctx = canvas.getContext('2d');
  const mctx = minimap.getContext('2d');
  const { width: WORLD_W, height: WORLD_H } = osm.world;

  // Build smooth transit/jeepney paths from real OSM data
  const lrtPath = osm.rails.find((r) => r.kind === 'light_rail')?.pts || [];
  const pnrPath = osm.rails.find((r) => r.kind === 'rail')?.pts || [];
  const primaryRoads = osm.roads.filter((r) => r.kind === 'primary' && r.pts.length >= 2);
  const jeepneys = primaryRoads.slice(0, 8).map((r, idx) => ({
    pts: r.pts,
    offset: (idx * 0.17) % 1,
    speed: 0.045 + (idx % 3) * 0.012,
    color: ['#eab308', '#ef4444', '#3b82f6', '#22c55e', '#f97316'][idx % 5]
  }));

  // Clean & Y-sort buildings once at startup (remove overlapping duplicates, inset slightly for crisp gaps, sort North->South)
  const cleanBuildings = [];
  {
    const sorted = [...osm.buildings]
      .filter((b) => b.bbox[2] - b.bbox[0] >= 10 && b.bbox[3] - b.bbox[1] >= 10)
      .sort((a, b) => a.bbox[3] - b.bbox[3]);

    for (const b of sorted) {
      const [x0, y0, x1, y1] = b.bbox;
      const areaA = (x1 - x0) * (y1 - y0);
      // Skip if heavily overlapping an already-accepted building
      const overlaps = cleanBuildings.some((other) => {
        const [ox0, oy0, ox1, oy1] = other.bbox;
        const ix = Math.max(0, Math.min(x1, ox1) - Math.max(x0, ox0));
        const iy = Math.max(0, Math.min(y1, oy1) - Math.max(y0, oy0));
        const inter = ix * iy;
        return inter > 0.45 * Math.min(areaA, (ox1 - ox0) * (oy1 - oy0));
      });
      if (overlaps) continue;

      // Inset polygon 1.5px toward centroid so adjacent row houses have clean separation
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
      const wallH = Math.round(4 + r1 * 11); // 4..15px varied building heights
      const palette = BLDG_PALETTE[Math.floor(r2 * BLDG_PALETTE.length)];
      cleanBuildings.push({ ...b, pts, wallH, palette });
    }
    cleanBuildings.sort((a, b) => a.bbox[3] - b.bbox[3]);
  }

  // Pre-render daylight minimap once
  const mmCache = document.createElement('canvas');
  mmCache.width = minimap.width;
  mmCache.height = minimap.height;
  const mmCtx = mmCache.getContext('2d');
  mmCtx.fillStyle = '#cbd5e1';
  mmCtx.fillRect(0, 0, mmCache.width, mmCache.height);
  const sx = mmCache.width / WORLD_W;
  const sy = mmCache.height / WORLD_H;

  mmCtx.fillStyle = '#94a3b8';
  for (const b of osm.buildings) {
    const [x0, y0, x1, y1] = b.bbox;
    mmCtx.fillRect(x0 * sx, y0 * sy, Math.max(1, (x1 - x0) * sx), Math.max(1, (y1 - y0) * sy));
  }
  for (const r of osm.roads) {
    mmCtx.strokeStyle = ['primary', 'trunk', 'secondary'].includes(r.kind) ? '#334155' : '#64748b';
    mmCtx.lineWidth = ['primary', 'trunk'].includes(r.kind) ? 2 : 1;
    mmCtx.beginPath();
    r.pts.forEach(([x, y], i) => (i === 0 ? mmCtx.moveTo(x * sx, y * sy) : mmCtx.lineTo(x * sx, y * sy)));
    mmCtx.stroke();
  }
  for (const rl of osm.rails) {
    mmCtx.strokeStyle = rl.kind === 'light_rail' ? '#16a34a' : '#d97706';
    mmCtx.lineWidth = 1.5;
    mmCtx.beginPath();
    rl.pts.forEach(([x, y], i) => (i === 0 ? mmCtx.moveTo(x * sx, y * sy) : mmCtx.lineTo(x * sx, y * sy)));
    mmCtx.stroke();
  }

  // Precompute clean, well-spaced mid-block street labels (multiple along long roads, never on intersections)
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

  function distToSegment(px, py, x1, y1, x2, y2) {
    const dx = x2 - x1, dy = y2 - y1;
    const l2 = dx * dx + dy * dy;
    if (l2 === 0) return Math.hypot(px - x1, py - y1);
    const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / l2));
    return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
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

  function drawCharacter(x, y, name, color, moving, showName = true) {
    const bob = moving ? Math.sin(time * 14) * 2 : 0;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(CHAR_SCALE, CHAR_SCALE);
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.fillRect(-8, 9, 16, 5);
    ctx.fillStyle = color;
    ctx.fillRect(-7, -5 + bob, 14, 15);
    ctx.fillStyle = '#f3d2b3';
    ctx.fillRect(-5, -13 + bob, 10, 8);
    ctx.fillStyle = '#1f2937';
    ctx.fillRect(-6, -16 + bob, 12, 4);

    if (showName) {
      ctx.font = '600 10px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(15, 23, 42, 0.82)';
      const w = ctx.measureText(name).width + 8;
      ctx.fillRect(-w / 2, -30 + bob, w, 13);
      ctx.fillStyle = '#ffffff';
      ctx.fillText(name, 0, -20 + bob);
    }
    ctx.restore();
  }

  function drawVehicle(x, y, angle, length, width, color, roofColor = '#f8fafc') {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.scale(CHAR_SCALE, CHAR_SCALE);
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.fillRect(-length / 2 + 2, -width / 2 + 2, length, width);
    ctx.fillStyle = color;
    ctx.fillRect(-length / 2, -width / 2, length, width);
    ctx.fillStyle = roofColor;
    ctx.fillRect(-length / 2 + 3, -width / 2 + 2, length - 8, width - 4);
    ctx.restore();
  }

  function roadWidth(kind) {
    if (kind === 'primary' || kind === 'trunk') return 38;
    if (kind === 'secondary' || kind === 'tertiary') return 28;
    if (kind === 'residential' || kind === 'unclassified') return 20;
    if (kind === 'service') return 13;
    return 8;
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

      // Warm daylight concrete ground
      ctx.fillStyle = '#d6d3cd';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      ctx.save();
      ctx.scale(ZOOM, ZOOM);
      ctx.translate(-cam.x, -cam.y);

      // 1. Roads: 3-pass rendering (curbs -> asphalt -> center dashes) for seamless continuous intersections
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      // Pass 1: Outer curb casing for all roads (skip steps; drawn separately as LRT stairs)
      ctx.strokeStyle = '#9ca3af';
      for (const r of osm.roads) {
        if (r.kind === 'steps') continue;
        ctx.lineWidth = roadWidth(r.kind) + 4;
        ctx.beginPath();
        r.pts.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
        ctx.stroke();
      }

      // Pass 2: Seamless asphalt fill for all roads (secondary first, primary on top)
      for (const r of osm.roads) {
        if (r.kind === 'steps' || ['primary', 'trunk', 'secondary'].includes(r.kind)) continue;
        ctx.strokeStyle = '#525b68';
        ctx.lineWidth = roadWidth(r.kind);
        ctx.beginPath();
        r.pts.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
        ctx.stroke();
      }
      for (const r of osm.roads) {
        if (!['primary', 'trunk', 'secondary'].includes(r.kind)) continue;
        ctx.strokeStyle = '#3f4652';
        ctx.lineWidth = roadWidth(r.kind);
        ctx.beginPath();
        r.pts.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
        ctx.stroke();
      }

      // Pass 2b: LRT-1 Station Stairs (OSM steps)
      for (const r of osm.roads) {
        if (r.kind !== 'steps') continue;
        ctx.strokeStyle = '#16a34a';
        ctx.lineWidth = 10;
        ctx.beginPath();
        r.pts.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
        ctx.stroke();

        ctx.save();
        ctx.setLineDash([2, 3]);
        ctx.strokeStyle = '#e2e8f0';
        ctx.lineWidth = 7;
        ctx.stroke();
        ctx.restore();
      }

      // Pass 3: Yellow center dashes on primary/trunk roads
      ctx.save();
      ctx.setLineDash([10, 10]);
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 2;
      for (const r of osm.roads) {
        if (r.kind !== 'primary' && r.kind !== 'trunk') continue;
        ctx.beginPath();
        r.pts.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
        ctx.stroke();
      }
      ctx.restore();

      // 2. Ground-Level PNR Tracks (clean, slim rail lines only) & Train
      for (const rl of osm.rails) {
        if (rl.kind !== 'rail') continue;
        ctx.strokeStyle = '#57534e';
        ctx.lineWidth = 5;
        ctx.beginPath();
        rl.pts.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
        ctx.stroke();

        ctx.strokeStyle = '#d6d3d1';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
      if (pnrPath.length >= 2) {
        const pnrPos = pointOnPath(pnrPath, time * 0.03);
        drawTrainSprite(ctx, pnrPos.x, pnrPos.y, pnrPos.angle, '#ea580c', '#fef08a', CHAR_SCALE);
      }

      // 3. Animated Jeepneys cruising primary roads
      for (const j of jeepneys) {
        const jp = pointOnPath(j.pts, j.offset + time * j.speed);
        drawJeepneySprite(ctx, jp.x, jp.y, jp.angle, j.color, CHAR_SCALE);
      }

      // 4. 2.5D Extruded Buildings (varied RNG heights upward from ground base, Y-sorted North->South)
      ctx.lineWidth = 1;
      for (const b of cleanBuildings) {
        const [x0, y0, x1, y1] = b.bbox;
        const wallH = b.wallH;
        if (x1 < vx0 || x0 > vx1 || y1 < vy0 || y0 - wallH > vy1) continue;

        const wallColor = b.name ? '#92400e' : b.palette.wall;
        const roofColor = b.name ? '#d97706' : b.palette.roof;

        // Ground shadow at base
        ctx.fillStyle = 'rgba(15, 23, 42, 0.14)';
        ctx.beginPath();
        b.pts.forEach(([x, y], idx) => (idx === 0 ? ctx.moveTo(x + 3, y + 3) : ctx.lineTo(x + 3, y + 3)));
        ctx.closePath();
        ctx.fill();

        // Extruded front/side wall quads rising upward from base (y) to roof (y - wallH)
        ctx.fillStyle = wallColor;
        ctx.strokeStyle = '#334155';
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

        // Raised Roof polygon at (y - wallH)
        ctx.fillStyle = roofColor;
        ctx.strokeStyle = '#334155';
        ctx.beginPath();
        b.pts.forEach(([x, y], idx) => (idx === 0 ? ctx.moveTo(x, y - wallH) : ctx.lineTo(x, y - wallH)));
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Subtle rooftop detail (AC unit / skylight) on larger buildings
        if (x1 - x0 > 32 && y1 - y0 > 28) {
          const cx = (x0 + x1) / 2;
          const cy = (y0 + y1) / 2 - wallH;
          ctx.fillStyle = 'rgba(15, 23, 42, 0.16)';
          ctx.fillRect(cx - 4, cy - 3, 8, 6);
        }
      }

      // 5. Elevated LRT-1 Viaduct & Gliding Train (clean slim corridor)
      for (const rl of osm.rails) {
        if (rl.kind !== 'light_rail') continue;
        ctx.strokeStyle = 'rgba(22, 163, 74, 0.22)';
        ctx.lineWidth = 12;
        ctx.beginPath();
        rl.pts.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
        ctx.stroke();

        ctx.strokeStyle = '#16a34a';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
      if (lrtPath.length >= 2) {
        const lrtPos = pointOnPath(lrtPath, time * 0.055);
        drawTrainSprite(ctx, lrtPos.x, lrtPos.y, lrtPos.angle, '#16a34a', '#fef08a', CHAR_SCALE);
      }

      // 6. Street Names painted cleanly on mid-block asphalt (away from intersections)
      ctx.font = '700 10px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (const sl of streetLabels) {
        if (sl.x < vx0 || sl.x > vx1 || sl.y < vy0 || sl.y > vy1) continue;
        ctx.save();
        ctx.translate(sl.x, sl.y);
        ctx.rotate(sl.angle);
        ctx.scale(CHAR_SCALE, CHAR_SCALE);
        ctx.fillStyle = 'rgba(248, 250, 252, 0.62)';
        ctx.fillText(sl.name.toUpperCase(), 0, 0);
        ctx.restore();
      }
      ctx.textBaseline = 'alphabetic';

      // 7. Station & Landmark Pins (skip corner pins, show label only within proximity)
      for (const sp of spots) {
        if (sp.hidePin) continue;
        if (sp.x < vx0 || sp.x > vx1 || sp.y < vy0 || sp.y > vy1) continue;
        const nearSpot = Math.hypot(sp.x - player.x, sp.y - player.y) <= 125;
        ctx.save();
        ctx.translate(sp.x, sp.y);
        ctx.scale(CHAR_SCALE, CHAR_SCALE);
        ctx.fillStyle = sp.id.includes('lrt') ? '#16a34a' : sp.id.includes('pnr') ? '#ea580c' : '#eab308';
        ctx.beginPath(); ctx.arc(0, 0, 7, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2; ctx.stroke();

        if (nearSpot) {
          ctx.font = '700 10px system-ui, sans-serif';
          ctx.textAlign = 'center';
          const w = ctx.measureText(sp.name).width + 10;
          ctx.fillStyle = 'rgba(15, 23, 42, 0.84)';
          ctx.fillRect(-w / 2, -25, w, 15);
          ctx.fillStyle = '#fde047';
          ctx.fillText(sp.name, 0, -14);
        }
        ctx.restore();
      }

      // 8. NPCs (names only when very close) & Player
      for (const npc of npcs) {
        const veryClose = Math.hypot(npc.x - player.x, npc.y - player.y) <= 55;
        const npcStyle =
          npc.id === 'taho_vendor'
            ? { shirt: '#f8fafc', hat: '#d97706', prop: 'taho' }
            : npc.id === 'pnr_flagman'
              ? { shirt: '#f97316', hat: '#1e293b', prop: 'flag' }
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
        shirt: '#2563eb',
        showName: true
      });

      const nearNpc = getNearestNpc();
      if (nearNpc) {
        ctx.save();
        ctx.translate(nearNpc.x, nearNpc.y);
        ctx.scale(CHAR_SCALE, CHAR_SCALE);
        ctx.fillStyle = '#facc15';
        ctx.fillRect(-28, -44, 56, 15);
        ctx.font = '700 10px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#111827';
        ctx.fillText('[E] Talk', 0, -33);
        ctx.restore();
      }

      ctx.restore();

      // Minimap
      mctx.drawImage(mmCache, 0, 0);
      mctx.fillStyle = '#ef4444';
      mctx.fillRect(player.x * sx - 3, player.y * sy - 3, 6, 6);
    }

    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);

  return { syncPlayer };
}
