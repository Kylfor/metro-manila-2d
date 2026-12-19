import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { WebSocketServer } from 'ws';
import { MAP_W, MAP_H, TILE, AREA_INFO, buildBlumentrittGrid } from '../public/js/manilaMap.js';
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

const { grid, spots } = buildBlumentrittGrid();
const accounts = loadAccounts();
const clients = new Map();

function getLevel(xp) {
  return 1 + Math.floor(xp / 100);
}

function createPlayer(name) {
  return {
    id: name.toLowerCase(),
    name,
    area: AREA_INFO.id,
    x: AREA_INFO.spawn.x,
    y: AREA_INFO.spawn.y,
    facing: 'down',
    xp: 0,
    level: 1,
    discovered: []
  };
}

function getPlayer(pid) {
  return accounts[pid]?.player || null;
}

function getOnlinePlayers() {
  const list = [];
  for (const [, pid] of clients.entries()) {
    const p = getPlayer(pid);
    if (p) list.push({ id: p.id, name: p.name, x: p.x, y: p.y, facing: p.facing, level: p.level });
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
  let changed = false;
  for (const spot of spots) {
    if (Math.hypot(spot.x - player.x, spot.y - player.y) <= spot.radius) {
      if (!player.discovered.includes(spot.id)) {
        player.discovered.push(spot.id);
        player.xp += 20;
        player.level = getLevel(player.xp);
        changed = true;
        send(ws, {
          type: 'discovery',
          id: spot.id,
          name: spot.name,
          category: spot.category,
          fact: spot.fact,
          xp: player.xp,
          level: player.level
        });
      }
    }
  }
  if (changed) saveAccounts(accounts);
}

function completeAuth(ws, player) {
  // Ensure existing accounts from older map reset cleanly to Blumentritt spawn if out of bounds
  if (player.area !== AREA_INFO.id) {
    player.area = AREA_INFO.id;
    player.x = AREA_INFO.spawn.x;
    player.y = AREA_INFO.spawn.y;
    player.discovered = [];
  }

  for (const [otherWs, otherPid] of clients.entries()) {
    if (otherPid === player.id && otherWs !== ws) {
      send(otherWs, { type: 'auth_error', error: 'Logged in from another location.' });
      otherWs.close();
      clients.delete(otherWs);
    }
  }

  clients.set(ws, player.id);
  send(ws, { type: 'welcome', player, playersHere: getOnlinePlayers() });
  broadcastAll({ type: 'players_update', playersHere: getOnlinePlayers() }, ws);
  broadcastAll({ type: 'log', text: `${player.name} arrived at Blumentritt × Rizal Ave.` }, ws);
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
      const nx = Math.max(0.5, Math.min(MAP_W - 1.5, Number(msg.x)));
      const ny = Math.max(0.5, Math.min(MAP_H - 1.5, Number(msg.y)));
      if (!Number.isFinite(nx) || !Number.isFinite(ny)) return;
      const t = grid[Math.round(ny)]?.[Math.round(nx)];
      if (t === TILE.BUILDING || t === TILE.LRT_PIER || t === TILE.TREE) return;

      player.x = nx;
      player.y = ny;
      player.facing = msg.facing || player.facing;
      checkDiscoveries(ws, player);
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
  console.log(`Blumentritt area server running on http://localhost:${PORT}`);
});
