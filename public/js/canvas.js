import { MAP_W, MAP_H, TILE, buildBlumentrittGrid } from './manilaMap.js';

const TSIZE = 32;

export function createBlumentrittCanvas(canvas, minimap, callbacks) {
  const ctx = canvas.getContext('2d');
  const mctx = minimap.getContext('2d');
  const { grid, spots, npcs } = buildBlumentrittGrid();

  let player = null;
  const remotes = new Map();
  const keys = new Set();
  let clickTarget = null;
  let lastSent = 0;
  let time = 0;
  let lastSpotLabel = '';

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
    const maxCamX = Math.max(0, MAP_W * TSIZE - canvas.width);
    const maxCamY = Math.max(0, MAP_H * TSIZE - canvas.height);
    return {
      x: Math.max(0, Math.min(maxCamX, player.x * TSIZE - canvas.width / 2)),
      y: Math.max(0, Math.min(maxCamY, player.y * TSIZE - canvas.height / 2))
    };
  }

  canvas.addEventListener('click', (e) => {
    if (!player) return;
    const rect = canvas.getBoundingClientRect();
    const cam = getCamera();
    const wx = (e.clientX - rect.left + cam.x) / TSIZE;
    const wy = (e.clientY - rect.top + cam.y) / TSIZE;

    const npc = npcs.find((n) => Math.hypot(n.x - wx, n.y - wy) < 1.1);
    if (npc && Math.hypot(npc.x - player.x, npc.y - player.y) <= 2.4) {
      callbacks.onNpcDialogue(npc);
      return;
    }

    clickTarget = {
      x: Math.max(0.8, Math.min(MAP_W - 0.8, wx)),
      y: Math.max(0.8, Math.min(MAP_H - 0.8, wy))
    };
  });

  function isBlocked(x, y) {
    const t = grid[Math.round(y)]?.[Math.round(x)];
    return t === TILE.BUILDING || t === TILE.LRT_PIER || t === TILE.TREE;
  }

  function getNearestNpc() {
    if (!player) return null;
    return npcs.find((n) => Math.hypot(n.x - player.x, n.y - player.y) <= 2.2) || null;
  }

  function updateLocationReadout() {
    if (!player) return;
    const spot = spots.find((s) => Math.hypot(s.x - player.x, s.y - player.y) <= s.radius);
    let label = 'Blumentritt × Rizal Ave · Santa Cruz';
    if (spot) label = `${spot.name} (${spot.category})`;
    else if (Math.round(player.x) >= 27 && Math.round(player.x) <= 31) label = 'Rizal Avenue (Avenida)';
    else if (Math.round(player.y) >= 22 && Math.round(player.y) <= 24) label = 'Blumentritt Road';
    else if (Math.round(player.y) >= 11 && Math.round(player.y) <= 12) label = 'Cavite Street';
    else if (Math.round(player.y) >= 37 && Math.round(player.y) <= 38) label = 'Antipolo Street';
    else if (Math.round(player.x) >= 41 && Math.round(player.x) <= 42) label = 'Leonor Rivera Street';

    if (label !== lastSpotLabel) {
      lastSpotLabel = label;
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
    const px = x * TSIZE + 16;
    const py = y * TSIZE + 16;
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

    for (let y = 0; y < MAP_H; y++) {
      for (let x = 0; x < MAP_W; x++) {
        const t = grid[y][x];
        if (t === TILE.ROAD || t === TILE.CROSSWALK) mctx.fillStyle = '#475569';
        else if (t === TILE.BUILDING) mctx.fillStyle = '#1e293b';
        else if (t === TILE.MARKET) mctx.fillStyle = '#b45309';
        else if (t === TILE.STATION) mctx.fillStyle = '#22c55e';
        else if (t === TILE.PNR_TRACK) mctx.fillStyle = '#78350f';
        else mctx.fillStyle = '#334155';
        mctx.fillRect(x * sx, y * sy, sx + 0.5, sy + 0.5);
      }
    }
    mctx.fillStyle = '#facc15';
    mctx.fillRect(player.x * sx - 2, player.y * sy - 2, 5, 5);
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
      const speed = 5.4;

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
        const nx = Math.max(0.8, Math.min(MAP_W - 1.8, player.x + dx * speed * dt));
        const ny = Math.max(0.8, Math.min(MAP_H - 1.8, player.y + dy * speed * dt));
        if (!isBlocked(nx, player.y)) player.x = nx;
        if (!isBlocked(player.x, ny)) player.y = ny;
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
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      ctx.save();
      ctx.translate(-Math.round(cam.x), -Math.round(cam.y));

      const startX = Math.max(0, Math.floor(cam.x / TSIZE) - 1);
      const endX = Math.min(MAP_W - 1, Math.ceil((cam.x + canvas.width) / TSIZE) + 1);
      const startY = Math.max(0, Math.floor(cam.y / TSIZE) - 1);
      const endY = Math.min(MAP_H - 1, Math.ceil((cam.y + canvas.height) / TSIZE) + 1);

      for (let y = startY; y <= endY; y++) {
        for (let x = startX; x <= endX; x++) {
          const t = grid[y][x];
          const px = x * TSIZE;
          const py = y * TSIZE;

          if (t === TILE.SIDEWALK) {
            ctx.fillStyle = '#64748b';
            ctx.fillRect(px, py, TSIZE, TSIZE);
            ctx.strokeStyle = 'rgba(15, 23, 42, 0.16)';
            ctx.strokeRect(px, py, TSIZE, TSIZE);
          } else if (t === TILE.ROAD) {
            ctx.fillStyle = '#1e293b';
            ctx.fillRect(px, py, TSIZE, TSIZE);
            if (x === 29) {
              ctx.fillStyle = '#eab308';
              ctx.fillRect(px + 15, py, 2, TSIZE);
            } else if (y === 23) {
              ctx.fillStyle = '#eab308';
              ctx.fillRect(px, py + 15, TSIZE, 2);
            }
          } else if (t === TILE.CROSSWALK) {
            ctx.fillStyle = '#1e293b';
            ctx.fillRect(px, py, TSIZE, TSIZE);
            ctx.fillStyle = '#e2e8f0';
            ctx.fillRect(px + 4, py + 4, 24, 6);
            ctx.fillRect(px + 4, py + 18, 24, 6);
          } else if (t === TILE.BUILDING) {
            ctx.fillStyle = '#334155';
            ctx.fillRect(px, py, TSIZE, TSIZE);
            ctx.fillStyle = '#475569';
            ctx.fillRect(px + 2, py + 2, TSIZE - 4, TSIZE - 6);
          } else if (t === TILE.MARKET) {
            ctx.fillStyle = '#78350f';
            ctx.fillRect(px, py, TSIZE, TSIZE);
            ctx.fillStyle = (x + y) % 2 === 0 ? '#ea580c' : '#d97706';
            ctx.fillRect(px + 3, py + 3, TSIZE - 6, TSIZE - 6);
          } else if (t === TILE.LRT_PIER) {
            ctx.fillStyle = '#1e293b';
            ctx.fillRect(px, py, TSIZE, TSIZE);
            ctx.fillStyle = '#94a3b8';
            ctx.fillRect(px + 6, py + 6, 20, 20);
          } else if (t === TILE.PNR_TRACK) {
            ctx.fillStyle = '#292524';
            ctx.fillRect(px, py, TSIZE, TSIZE);
            ctx.fillStyle = '#78350f';
            ctx.fillRect(px + 4, py + 6, 24, 4);
            ctx.fillRect(px + 4, py + 20, 24, 4);
            ctx.fillStyle = '#a8a29e';
            ctx.fillRect(px + 8, py, 3, TSIZE);
            ctx.fillRect(px + 21, py, 3, TSIZE);
          } else if (t === TILE.STATION) {
            ctx.fillStyle = '#166534';
            ctx.fillRect(px, py, TSIZE, TSIZE);
            ctx.strokeStyle = '#22c55e';
            ctx.strokeRect(px + 2, py + 2, TSIZE - 4, TSIZE - 4);
          } else if (t === TILE.TREE) {
            ctx.fillStyle = '#64748b';
            ctx.fillRect(px, py, TSIZE, TSIZE);
            ctx.fillStyle = '#15803d';
            ctx.beginPath(); ctx.arc(px + 16, py + 16, 11, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = '#22c55e';
            ctx.beginPath(); ctx.arc(px + 14, py + 14, 6, 0, Math.PI * 2); ctx.fill();
          }
        }
      }

      // Elevated LRT-1 Viaduct shadow/deck above Rizal Avenue (x = 28..30)
      ctx.fillStyle = 'rgba(15, 23, 42, 0.28)';
      ctx.fillRect(28 * TSIZE, 0, 3 * TSIZE, MAP_H * TSIZE);
      ctx.strokeStyle = 'rgba(34, 197, 94, 0.45)';
      ctx.lineWidth = 2;
      ctx.strokeRect(28 * TSIZE, 0, 3 * TSIZE, MAP_H * TSIZE);

      // Street & Landmark Labels
      ctx.font = '700 11px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#facc15';
      ctx.fillText('LRT-1 BLUMENTRITT', 29.5 * TSIZE, 15.5 * TSIZE);
      ctx.fillText('BLUMENTRITT MARKET', 37 * TSIZE, 28.5 * TSIZE);
      ctx.fillText('PNR BLUMENTRITT', 46.5 * TSIZE, 18.5 * TSIZE);
      ctx.fillStyle = '#e2e8f0';
      ctx.fillText('BLUMENTRITT RD', 14 * TSIZE, 23.5 * TSIZE);
      ctx.fillText('RIZAL AVE (AVENIDA)', 29.5 * TSIZE, 33.5 * TSIZE);

      // NPCs
      for (const npc of npcs) {
        drawCharacter(npc.x, npc.y, npc.name, '#eab308', false);
      }

      // Remote players
      for (const r of remotes.values()) {
        drawCharacter(r.x, r.y, r.name, '#38bdf8', Math.hypot(r.targetX - r.x, r.targetY - r.y) > 0.05);
      }

      // Local player
      drawCharacter(player.x, player.y, player.name, '#60a5fa', moving);

      // [E] Talk prompt
      const nearNpc = getNearestNpc();
      if (nearNpc) {
        const bx = nearNpc.x * TSIZE + 16;
        const by = nearNpc.y * TSIZE - 20;
        ctx.fillStyle = '#facc15';
        ctx.fillRect(bx - 28, by - 11, 56, 15);
        ctx.font = '700 10px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#111827';
        ctx.fillText('[E] Talk', bx, by);
      }

      ctx.restore();
      drawMinimap();
    }

    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);

  return { syncPlayer, syncPlayers, updateRemotePos };
}
