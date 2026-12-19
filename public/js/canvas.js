import { MAP_W, MAP_H, TILE_TYPE, buildManilaGrid } from './manilaMap.js';

const TILE = 32;

export function createManilaCanvas(canvas, minimap, callbacks) {
  const ctx = canvas.getContext('2d');
  const mctx = minimap.getContext('2d');

  const { grid, roadLabels, stations, landmarks } = buildManilaGrid();

  let player = null;
  const remotes = new Map();
  const keys = new Set();
  let clickTarget = null;
  let lastSent = 0;
  let time = 0;
  let lastLocationKey = '';

  function resize() {
    canvas.width = canvas.clientWidth || window.innerWidth;
    canvas.height = canvas.clientHeight || window.innerHeight;
    ctx.imageSmoothingEnabled = false;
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
      const st = getNearestStation();
      if (st) callbacks.onOpenTransit(st);
    } else if (k === 'p') {
      e.preventDefault();
      callbacks.onTogglePassport();
    }
  });

  window.addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));

  function getCamera() {
    if (!player) return { x: 0, y: 0 };
    const maxCamX = Math.max(0, MAP_W * TILE - canvas.width);
    const maxCamY = Math.max(0, MAP_H * TILE - canvas.height);
    return {
      x: Math.max(0, Math.min(maxCamX, player.x * TILE - canvas.width / 2)),
      y: Math.max(0, Math.min(maxCamY, player.y * TILE - canvas.height / 2))
    };
  }

  canvas.addEventListener('click', (e) => {
    if (!player) return;
    const rect = canvas.getBoundingClientRect();
    const cam = getCamera();
    const wx = (e.clientX - rect.left + cam.x) / TILE;
    const wy = (e.clientY - rect.top + cam.y) / TILE;

    const st = stations.find((s) => Math.hypot(s.x - wx, s.y - wy) < 1.2);
    if (st && Math.hypot(st.x - player.x, st.y - player.y) <= 2.4) {
      callbacks.onOpenTransit(st);
      return;
    }

    clickTarget = {
      x: Math.max(1.2, Math.min(MAP_W - 1.2, wx)),
      y: Math.max(1.2, Math.min(MAP_H - 1.2, wy))
    };
  });

  function getNearestStation() {
    if (!player) return null;
    return stations.find((s) => Math.hypot(s.x - player.x, s.y - player.y) <= 2.2) || null;
  }

  function updateLocationReadout() {
    if (!player) return;
    const rx = Math.round(player.x);
    const ry = Math.round(player.y);
    const st = stations.find((s) => Math.hypot(s.x - player.x, s.y - player.y) <= 1.5);
    const lm = landmarks.find((l) => Math.hypot(l.x - player.x, l.y - player.y) <= 2.2);
    const rd = roadLabels.get(`${rx},${ry}`);

    let label = 'Metro Manila';
    if (st) label = `${st.name} (${st.line} · ${st.city})`;
    else if (lm) label = `${lm.name} (${lm.city})`;
    else if (rd) label = rd.name;

    if (label !== lastLocationKey) {
      lastLocationKey = label;
      callbacks.onLocationChange(label);
    }
  }

  function syncPlayer(p) {
    player = { ...p };
    updateLocationReadout();
  }

  function syncPlayers(list) {
    const seen = new Set();
    for (const p of list || []) {
      if (player && p.id === player.id) continue;
      seen.add(p.id);
      const ex = remotes.get(p.id);
      if (ex) { ex.targetX = p.x; ex.targetY = p.y; ex.facing = p.facing; }
      else remotes.set(p.id, { ...p, targetX: p.x, targetY: p.y });
    }
    for (const id of remotes.keys()) if (!seen.has(id)) remotes.delete(id);
  }

  function updateRemotePos({ id, x, y, facing }) {
    const r = remotes.get(id);
    if (r) { r.targetX = x; r.targetY = y; r.facing = facing; }
  }

  function drawCharacter(x, y, name, color, moving) {
    const px = x * TILE;
    const py = y * TILE;
    const bob = moving ? Math.sin(time * 14) * 2 : 0;

    ctx.fillStyle = 'rgba(0,0,0,0.4)';
    ctx.fillRect(px - 8, py + 9, 16, 5);
    ctx.fillStyle = color;
    ctx.fillRect(px - 7, py - 5 + bob, 14, 15);
    ctx.fillStyle = '#f3d2b3';
    ctx.fillRect(px - 5, py - 13 + bob, 10, 8);
    ctx.fillStyle = '#1f2937';
    ctx.fillRect(px - 6, py - 16 + bob, 12, 4);

    ctx.font = '600 10px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(0,0,0,0.72)';
    const w = ctx.measureText(name).width + 8;
    ctx.fillRect(px - w / 2, py - 30 + bob, w, 13);
    ctx.fillStyle = '#f9fafb';
    ctx.fillText(name, px, py - 20 + bob);
  }

  function drawMinimap() {
    if (!player) return;
    const mw = minimap.width;
    const mh = minimap.height;
    const sx = mw / MAP_W;
    const sy = mh / MAP_H;

    for (let y = 0; y < MAP_H; y += 2) {
      for (let x = 0; x < MAP_W; x += 2) {
        const t = grid[y][x];
        if (t === TILE_TYPE.WATER) mctx.fillStyle = '#0c4a6e';
        else if (t === TILE_TYPE.ROAD || t === TILE_TYPE.BRIDGE) mctx.fillStyle = '#64748b';
        else if (t === TILE_TYPE.PARK) mctx.fillStyle = '#166534';
        else mctx.fillStyle = '#1e2430';
        mctx.fillRect(x * sx, y * sy, sx * 2 + 0.5, sy * 2 + 0.5);
      }
    }

    for (const st of stations) {
      mctx.fillStyle = st.color;
      mctx.fillRect(st.x * sx - 1.5, st.y * sy - 1.5, 3, 3);
    }

    mctx.fillStyle = '#facc15';
    mctx.fillRect(player.x * sx - 2.5, player.y * sy - 2.5, 5, 5);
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
      const curTile = grid[Math.round(player.y)]?.[Math.round(player.x)];
      const speed = curTile === TILE_TYPE.ROAD || curTile === TILE_TYPE.BRIDGE ? 8.5 : 6.2;

      if (dx !== 0 || dy !== 0) {
        const l = Math.hypot(dx, dy);
        dx /= l; dy /= l; moving = true;
      } else if (clickTarget) {
        const tx = clickTarget.x - player.x;
        const ty = clickTarget.y - player.y;
        const d = Math.hypot(tx, ty);
        if (d > 0.15) { dx = tx / d; dy = ty / d; moving = true; }
        else clickTarget = null;
      }

      if (moving) {
        const nx = Math.max(1.2, Math.min(MAP_W - 1.2, player.x + dx * speed * dt));
        const ny = Math.max(1.2, Math.min(MAP_H - 1.2, player.y + dy * speed * dt));
        if (grid[Math.round(player.y)]?.[Math.round(nx)] !== TILE_TYPE.WATER) player.x = nx;
        if (grid[Math.round(ny)]?.[Math.round(player.x)] !== TILE_TYPE.WATER) player.y = ny;
        player.facing = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up');
        updateLocationReadout();

        if (now - lastSent > 80) {
          lastSent = now;
          callbacks.onMovePos(Number(player.x.toFixed(2)), Number(player.y.toFixed(2)), player.facing);
        }
      }

      for (const r of remotes.values()) {
        r.x += (r.targetX - r.x) * 0.25;
        r.y += (r.targetY - r.y) * 0.25;
      }

      const cam = getCamera();
      ctx.fillStyle = '#0f141c';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      ctx.save();
      ctx.translate(-Math.round(cam.x), -Math.round(cam.y));

      // Viewport culling
      const startX = Math.max(0, Math.floor(cam.x / TILE) - 1);
      const endX = Math.min(MAP_W - 1, Math.ceil((cam.x + canvas.width) / TILE) + 1);
      const startY = Math.max(0, Math.floor(cam.y / TILE) - 1);
      const endY = Math.min(MAP_H - 1, Math.ceil((cam.y + canvas.height) / TILE) + 1);

      for (let y = startY; y <= endY; y++) {
        for (let x = startX; x <= endX; x++) {
          const t = grid[y][x];
          const px = x * TILE;
          const py = y * TILE;
          if (t === TILE_TYPE.WATER) {
            ctx.fillStyle = '#0c4a6e';
            ctx.fillRect(px, py, TILE, TILE);
            ctx.fillStyle = 'rgba(56, 189, 248, 0.14)';
            if ((x + y) % 3 === 0) ctx.fillRect(px + 6, py + 14 + Math.sin(time * 2 + x) * 2, 14, 2);
          } else if (t === TILE_TYPE.ROAD) {
            ctx.fillStyle = '#334155';
            ctx.fillRect(px, py, TILE, TILE);
            ctx.fillStyle = 'rgba(250, 204, 21, 0.35)';
            ctx.fillRect(px + 13, py + 15, 6, 2);
          } else if (t === TILE_TYPE.BRIDGE) {
            ctx.fillStyle = '#475569';
            ctx.fillRect(px, py, TILE, TILE);
            ctx.fillStyle = '#94a3b8';
            ctx.fillRect(px, py, TILE, 2);
            ctx.fillRect(px, py + TILE - 2, TILE, 2);
          } else if (t === TILE_TYPE.PARK) {
            ctx.fillStyle = '#14532d';
            ctx.fillRect(px, py, TILE, TILE);
            ctx.fillStyle = '#22c55e';
            if ((x * 7 + y) % 4 === 0) ctx.fillRect(px + 10, py + 10, 8, 8);
          } else if (t === TILE_TYPE.RAIL) {
            ctx.fillStyle = '#1f2937';
            ctx.fillRect(px, py, TILE, TILE);
            ctx.fillStyle = '#6b7280';
            ctx.fillRect(px + 8, py + 14, 16, 4);
          } else if (t === TILE_TYPE.STATION) {
            ctx.fillStyle = '#334155';
            ctx.fillRect(px, py, TILE, TILE);
          } else {
            ctx.fillStyle = '#1e2430';
            ctx.fillRect(px, py, TILE, TILE);
            ctx.strokeStyle = 'rgba(255,255,255,0.03)';
            ctx.strokeRect(px, py, TILE, TILE);
          }
        }
      }

      // Draw Landmarks
      for (const lm of landmarks) {
        if (lm.x < startX - 2 || lm.x > endX + 2 || lm.y < startY - 2 || lm.y > endY + 2) continue;
        const lx = lm.x * TILE + 16;
        const ly = lm.y * TILE + 16;
        ctx.fillStyle = '#facc15';
        ctx.beginPath(); ctx.arc(lx, ly, 7, 0, Math.PI * 2); ctx.fill();
        ctx.font = '600 10px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = '#fef08a';
        ctx.fillText(lm.name, lx, ly + 18);
      }

      // Draw Stations
      for (const st of stations) {
        if (st.x < startX - 2 || st.x > endX + 2 || st.y < startY - 2 || st.y > endY + 2) continue;
        const sx = st.x * TILE;
        const sy = st.y * TILE;
        ctx.fillStyle = st.color;
        ctx.fillRect(sx + 4, sy + 4, 24, 24);
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        ctx.strokeRect(sx + 4, sy + 4, 24, 24);
        ctx.font = '700 9px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = '#ffffff';
        ctx.fillText(st.line, sx + 16, sy + 19);
        ctx.font = '600 10px system-ui, sans-serif';
        ctx.fillText(st.name, sx + 16, sy + 38);
      }

      // Remote players
      for (const r of remotes.values()) {
        drawCharacter(r.x, r.y, r.name, '#38bdf8', Math.hypot(r.targetX - r.x, r.targetY - r.y) > 0.05);
      }

      // Local player
      drawCharacter(player.x, player.y, player.name, '#60a5fa', moving);

      // [E] Board Train prompt
      const nearSt = getNearestStation();
      if (nearSt) {
        const bx = nearSt.x * TILE + 16;
        const by = nearSt.y * TILE - 10;
        ctx.fillStyle = '#facc15';
        ctx.fillRect(bx - 42, by - 11, 84, 15);
        ctx.font = '700 10px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = '#111827';
        ctx.fillText('[E] Board Train', bx, by);
      }

      ctx.restore();
      drawMinimap();
    }

    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);

  return { syncPlayer, syncPlayers, updateRemotePos, getNearestStation };
}
