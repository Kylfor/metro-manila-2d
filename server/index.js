import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { WebSocketServer } from 'ws';
import { MAP_W, MAP_H, TILE_TYPE, buildManilaGrid, project } from '../public/js/manilaMap.js';
import { validateCredentials, hashPassword, verifyPassword, loadAccounts, saveAccounts } from './auth.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = path.resolve(__dirname, '..', 'public');
const PORT = Number(process.env.PORT || 3002);

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8'
};

const { grid, roadLabels, stations, landmarks } = buildManilaGrid();
const LUNETA_SPAWN = project(14.5826, 120.9787);

const accounts = loadAccounts();
const clients = new Map(); // ws -> playerId

function getLevel(xp) {
  return 1 + Math.floor(xp / 100);
}

function createPlayer(name) {
  return {
    id: name.toLowerCase(),
    name,
    x: LUNETA_SPAWN.x,
    y: LUNETA_SPAWN.y,
    facing: 'down',
    xp: 0,
    level: 1,
    discovered: ['luneta']
  };
}

function getPlayer(pid) {
  return accounts[pid]?.player || null;
}

function getOnlinePlayers() {
  const list = [];
  for (const [, pid] of clients.entries()) {
    const p = getPlayer(pid);
    if (p) {
      list.push({ id: p.id, name: p.name, x: p.x, y: p.y, facing: p.facing, level: p.level });
    }
  }
  return list;
}

function send(ws, msg) {
  if (ws.readyState === 1) ws.send(JSON.stringify(msg));
}

function broadcastAll(msg, excludeWs = null) {
  for (const [ws] of clients.entries()) {
    if (ws !== excludeWs) send(ws, msg);
  }
}

function checkDiscoveries(ws, player) {
  const rx = Math.round(player.x);
  const ry = Math.round(player.y);
  let changed = false;

  const grant = (id, name, category, fact) => {
    if (!player.discovered.includes(id)) {
      player.discovered.push(id);
      player.xp += 20;
      player.level = getLevel(player.xp);
      changed = true;
      send(ws, { type: 'discovery', id, name, category, fact, xp: player.xp, level: player.level });
    }
  };

  const road = roadLabels.get(`${rx},${ry}`);
  if (road) grant(road.id, road.name, 'Main Road', road.fact);

  for (const st of stations) {
    if (Math.hypot(st.x - player.x, st.y - player.y) <= 1.5) {
      grant(st.id, st.name, `${st.line} · ${st.city}`, st.fact);
    }
  }

  for (const lm of landmarks) {
    if (Math.hypot(lm.x - player.x, lm.y - player.y) <= 2.0) {
      grant(lm.id, lm.name, `Landmark · ${lm.city}`, lm.fact);
    }
  }

  if (changed) saveAccounts(accounts);
}

function completeAuth(ws, player) {
  for (const [otherWs, otherPid] of clients.entries()) {
    if (otherPid === player.id && otherWs !== ws) {
      send(otherWs, { type: 'auth_error', error: 'Logged in from another location.' });
      otherWs.close();
      clients.delete(otherWs);
    }
  }

  clients.set(ws, player.id);
  send(ws, {
    type: 'welcome',
    player,
    playersHere: getOnlinePlayers()
  });
  broadcastAll({ type: 'players_update', playersHere: getOnlinePlayers() }, ws);
  broadcastAll({ type: 'log', text: `${player.name} began exploring Metro Manila.` }, ws);
}

const server = http.createServer((req, res) => {
  const urlPath = (req.url || '/').split('?')[0];
  if (urlPath === '/health') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    return res.end(JSON.stringify({ status: 'ok', online: clients.size }));
  }
  const filePath = path.join(PUBLIC_DIR, urlPath === '/' ? 'index.html' : urlPath);
  if (!filePath.startsWith(PUBLIC_DIR)) {
    res.writeHead(403);
    return res.end('Forbidden');
  }
  fs.readFile(filePath, (err, content) => {
    if (err) {
      res.writeHead(404);
      return res.end('Not found');
    }
    const ext = path.extname(filePath).toLowerCase();
    res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
    res.end(content);
  });
});

const wss = new WebSocketServer({ server });

wss.on('connection', (ws) => {
  ws.on('message', (raw) => {
    let msg;
    try { msg = JSON.parse(raw.toString()); } catch { return; }

    if (msg.type === 'register') {
      const v = validateCredentials(msg.username, msg.password);
      if (!v.ok) return send(ws, { type: 'auth_error', error: v.error });
      const id = v.username.toLowerCase();
      if (accounts[id]) return send(ws, { type: 'auth_error', error: 'That username is already taken.' });
      const player = createPlayer(v.username);
      accounts[id] = { passwordHash: hashPassword(v.password), player };
      saveAccounts(accounts);
      return completeAuth(ws, player);
    }

    if (msg.type === 'login') {
      const v = validateCredentials(msg.username, msg.password);
      if (!v.ok) return send(ws, { type: 'auth_error', error: v.error });
      const id = v.username.toLowerCase();
      const acct = accounts[id];
      if (!acct || !verifyPassword(v.password, acct.passwordHash)) {
        return send(ws, { type: 'auth_error', error: 'Invalid username or password.' });
      }
      return completeAuth(ws, acct.player);
    }

    const pid = clients.get(ws);
    if (!pid) return;
    const player = getPlayer(pid);
    if (!player) return;

    if (msg.type === 'move_pos') {
      const nx = Math.max(1, Math.min(MAP_W - 2, Number(msg.x)));
      const ny = Math.max(1, Math.min(MAP_H - 2, Number(msg.y)));
      if (!Number.isFinite(nx) || !Number.isFinite(ny)) return;
      const tile = grid[Math.round(ny)]?.[Math.round(nx)];
      if (tile === TILE_TYPE.WATER) return;

      player.x = nx;
      player.y = ny;
      player.facing = msg.facing || player.facing;
      checkDiscoveries(ws, player);
      broadcastAll({ type: 'player_pos', id: player.id, x: player.x, y: player.y, facing: player.facing }, ws);
    } else if (msg.type === 'ride_train') {
      const dest = stations.find((s) => s.id === msg.stationId);
      const near = stations.find((s) => Math.hypot(s.x - player.x, s.y - player.y) <= 2.4);
      if (!dest || !near) return;
      const sameLine = dest.line === near.line || near.transfer === dest.id;
      if (!sameLine) return;

      player.x = dest.x;
      player.y = dest.y;
      saveAccounts(accounts);
      checkDiscoveries(ws, player);
      send(ws, { type: 'sync', player });
      send(ws, { type: 'log', text: `Rode ${dest.line} to ${dest.name} (${dest.city}).` });
      broadcastAll({ type: 'player_pos', id: player.id, x: player.x, y: player.y, facing: player.facing }, ws);
    } else if (msg.type === 'chat') {
      const text = String(msg.text || '').trim().slice(0, 200);
      if (text) broadcastAll({ type: 'chat', sender: player.name, text });
    }
  });

  ws.on('close', () => {
    const pid = clients.get(ws);
    clients.delete(ws);
    if (pid) {
      const p = getPlayer(pid);
      if (p) saveAccounts(accounts);
      broadcastAll({ type: 'players_update', playersHere: getOnlinePlayers() });
    }
  });
});

server.listen(PORT, () => {
  console.log(`metro-manila-2d server running on http://localhost:${PORT}`);
});
