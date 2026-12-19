import { ROADS, STATIONS, LANDMARKS, buildManilaGrid, project } from './manilaMap.js';
import { createManilaCanvas } from './canvas.js';

const loginOverlay = document.getElementById('login-overlay');
const loginForm = document.getElementById('login-form');
const nameInput = document.getElementById('login-name');
const passwordInput = document.getElementById('login-password');
const tabLogin = document.getElementById('tab-login');
const tabRegister = document.getElementById('tab-register');
const authError = document.getElementById('auth-error');
const authSubmit = document.getElementById('auth-submit');

const hudName = document.getElementById('hud-name');
const hudLevel = document.getElementById('hud-level');
const hudDisc = document.getElementById('hud-disc');
const xpFill = document.getElementById('xp-fill');
const locationEl = document.getElementById('hud-location');
const connModeEl = document.getElementById('conn-mode');

const passportToggle = document.getElementById('passport-toggle');
const passportDrawer = document.getElementById('passport-drawer');
const passportList = document.getElementById('passport-list');
const transitModal = document.getElementById('transit-modal');
const transitTitle = document.getElementById('transit-title');
const transitFact = document.getElementById('transit-fact');
const transitList = document.getElementById('transit-list');
const transitClose = document.getElementById('transit-close');
const discoveryToast = document.getElementById('discovery-toast');
const toastCat = document.getElementById('toast-cat');
const toastTitle = document.getElementById('toast-title');
const toastFact = document.getElementById('toast-fact');
const chatLog = document.getElementById('chat-log');
const chatForm = document.getElementById('chat-form');
const chatInput = document.getElementById('chat-input');

const TOTAL_DISCOVERIES = ROADS.length + STATIONS.length + LANDMARKS.length;
const USERNAME_RE = /^[a-zA-Z0-9_]{3,18}$/;
const PASSWORD_RE = /^(?=.*[A-Za-z])(?=.*\d).{8,64}$/;

const DEFAULT_WS_URL =
  new URLSearchParams(window.location.search).get('server') ||
  (location.hostname === 'localhost' || location.hostname === '127.0.0.1'
    ? `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}`
    : 'wss://metro-manila-2d.onrender.com');

let authMode = 'login';
let currentPlayer = null;
let transport = null;
let manilaCanvas = null;
let toastTimer = null;

function showAuthError(msg) {
  if (!msg) {
    authError.classList.add('hidden');
    authError.textContent = '';
  } else {
    authError.textContent = msg;
    authError.classList.remove('hidden');
  }
}

function setAuthMode(mode) {
  authMode = mode;
  tabLogin.classList.toggle('active', mode === 'login');
  tabRegister.classList.toggle('active', mode === 'register');
  passwordInput.setAttribute('autocomplete', mode === 'login' ? 'current-password' : 'new-password');
  authSubmit.textContent = mode === 'login' ? 'Log In' : 'Create Account';
  showAuthError('');
}
tabLogin.addEventListener('click', () => setAuthMode('login'));
tabRegister.addEventListener('click', () => setAuthMode('register'));

function addLog(text, isChat = false) {
  const div = document.createElement('div');
  div.className = isChat ? 'log-line log-chat' : 'log-line';
  div.textContent = text;
  chatLog.appendChild(div);
  while (chatLog.children.length > 60) chatLog.removeChild(chatLog.firstChild);
  chatLog.scrollTop = chatLog.scrollHeight;
}

function showDiscoveryToast(name, category, fact) {
  toastCat.textContent = `Discovered · ${category}`;
  toastTitle.textContent = name;
  toastFact.textContent = fact;
  discoveryToast.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => discoveryToast.classList.add('hidden'), 6500);
}

function renderHud(player) {
  if (!player) return;
  currentPlayer = player;
  hudName.textContent = player.name;
  hudLevel.textContent = `Lv.${player.level}`;
  hudDisc.textContent = `${player.discovered.length}/${TOTAL_DISCOVERIES} Explored`;
  xpFill.style.width = `${player.xp % 100}%`;
  renderPassport(player);
}

function renderPassport(player) {
  const all = [
    ...STATIONS.map((s) => ({ id: s.id, name: s.name, sub: `${s.line} · ${s.city}`, fact: s.fact })),
    ...LANDMARKS.map((l) => ({ id: l.id, name: l.name, sub: `Landmark · ${l.city}`, fact: l.fact })),
    ...ROADS.map((r) => ({ id: r.id, name: r.name, sub: 'Main Road', fact: r.fact }))
  ];
  passportList.innerHTML = all
    .map((item) => {
      const unlocked = player.discovered.includes(item.id);
      return `<div class="pass-item ${unlocked ? 'unlocked' : ''}">
        <div class="pass-head"><strong>${unlocked ? item.name : '???'}</strong><span>${item.sub}</span></div>
        ${unlocked ? `<p>${item.fact}</p>` : '<p class="locked-note">Walk here to unlock historical facts.</p>'}
      </div>`;
    })
    .join('');
}

function openTransit(station) {
  transitTitle.textContent = `${station.name} (${station.line})`;
  transitFact.textContent = station.fact;
  const { stations } = buildManilaGrid();
  const options = stations.filter((s) => (s.line === station.line || station.transfer === s.id) && s.id !== station.id);
  transitList.innerHTML = options
    .map((s) => {
      const isTransfer = s.id === station.transfer;
      return `<button type="button" class="transit-btn" data-st="${s.id}">
        <span class="line-dot" style="background:${s.color}"></span>
        <span>${isTransfer ? `Transfer → ${s.name} (${s.line})` : `${s.name} (${s.city})`}</span>
      </button>`;
    })
    .join('');
  transitList.querySelectorAll('[data-st]').forEach((btn) => {
    btn.addEventListener('click', () => {
      transport?.rideTrain(btn.getAttribute('data-st'));
      transitModal.classList.add('hidden');
    });
  });
  transitModal.classList.remove('hidden');
}

function startLocalFallback(name) {
  connModeEl.textContent = 'Local Explorer';
  loginOverlay.classList.add('hidden');
  const { roadLabels, stations, landmarks } = buildManilaGrid();
  const spawn = project(14.5826, 120.9787);
  const key = `mm2d_local_${name.toLowerCase()}`;
  const saved = JSON.parse(localStorage.getItem(key) || 'null');
  const player = saved || { id: name.toLowerCase(), name, x: spawn.x, y: spawn.y, facing: 'down', xp: 0, level: 1, discovered: ['luneta'] };

  function save() { try { localStorage.setItem(key, JSON.stringify(player)); } catch {} }

  function checkLocalDisc() {
    const rx = Math.round(player.x), ry = Math.round(player.y);
    const grant = (id, label, cat, fact) => {
      if (!player.discovered.includes(id)) {
        player.discovered.push(id);
        player.xp += 20;
        player.level = 1 + Math.floor(player.xp / 100);
        save();
        renderHud(player);
        showDiscoveryToast(label, cat, fact);
        addLog(`Discovered ${label} (+20 XP)!`);
      }
    };
    const rd = roadLabels.get(`${rx},${ry}`);
    if (rd) grant(rd.id, rd.name, 'Main Road', rd.fact);
    for (const st of stations) if (Math.hypot(st.x - player.x, st.y - player.y) <= 1.5) grant(st.id, st.name, `${st.line} · ${st.city}`, st.fact);
    for (const lm of landmarks) if (Math.hypot(lm.x - player.x, lm.y - player.y) <= 2.0) grant(lm.id, lm.name, `Landmark · ${lm.city}`, lm.fact);
  }

  transport = {
    movePos: (x, y, facing) => { player.x = x; player.y = y; player.facing = facing; checkLocalDisc(); save(); },
    rideTrain: (stationId) => {
      const dest = stations.find((s) => s.id === stationId);
      if (!dest) return;
      player.x = dest.x;
      player.y = dest.y;
      manilaCanvas.syncPlayer(player);
      checkLocalDisc();
      save();
      addLog(`Rode ${dest.line} to ${dest.name}.`);
    },
    chat: (text) => addLog(`${player.name}: ${text}`, true)
  };

  renderHud(player);
  manilaCanvas.syncPlayer(player);
  addLog('Exploring Metro Manila in Local Mode. Walk with WASD or Click!');
}

function connect(username, password, mode, wsUrl) {
  connModeEl.textContent = 'Connecting…';
  authSubmit.disabled = true;
  authSubmit.textContent = 'Connecting…';
  let settled = false;
  let ws;
  try { ws = new WebSocket(wsUrl); } catch { return startLocalFallback(username); }

  const timer = setTimeout(() => {
    if (!settled) {
      settled = true;
      try { ws.close(); } catch {}
      authSubmit.disabled = false;
      authSubmit.textContent = mode === 'login' ? 'Log In' : 'Create Account';
      addLog('Multiplayer server unreachable—switched to Local Explorer Mode.');
      startLocalFallback(username);
    }
  }, 5000);

  ws.addEventListener('open', () => {
    settled = true;
    clearTimeout(timer);
    connModeEl.textContent = 'Live Server';
    ws.send(JSON.stringify({ type: mode, username, password }));
    transport = {
      movePos: (x, y, facing) => ws.send(JSON.stringify({ type: 'move_pos', x, y, facing })),
      rideTrain: (stationId) => ws.send(JSON.stringify({ type: 'ride_train', stationId })),
      chat: (text) => ws.send(JSON.stringify({ type: 'chat', text }))
    };
  });

  ws.addEventListener('message', (ev) => {
    let msg;
    try { msg = JSON.parse(ev.data); } catch { return; }
    if (msg.type === 'welcome') {
      authSubmit.disabled = false;
      loginOverlay.classList.add('hidden');
      renderHud(msg.player);
      manilaCanvas.syncPlayer(msg.player);
      manilaCanvas.syncPlayers(msg.playersHere);
      addLog('Welcome to Metro Manila! Walk with WASD/Click, press E at stations.');
    } else if (msg.type === 'auth_error') {
      authSubmit.disabled = false;
      authSubmit.textContent = authMode === 'login' ? 'Log In' : 'Create Account';
      showAuthError(msg.error);
    } else if (msg.type === 'sync') {
      renderHud(msg.player);
      manilaCanvas.syncPlayer(msg.player);
    } else if (msg.type === 'players_update') {
      manilaCanvas.syncPlayers(msg.playersHere);
    } else if (msg.type === 'player_pos') {
      manilaCanvas.updateRemotePos(msg);
    } else if (msg.type === 'discovery') {
      if (currentPlayer) {
        currentPlayer.discovered.push(msg.id);
        currentPlayer.xp = msg.xp;
        currentPlayer.level = msg.level;
        renderHud(currentPlayer);
      }
      showDiscoveryToast(msg.name, msg.category, msg.fact);
      addLog(`Discovered ${msg.name} (+20 XP)!`);
    } else if (msg.type === 'log') {
      addLog(msg.text);
    } else if (msg.type === 'chat') {
      addLog(`${msg.sender}: ${msg.text}`, true);
    }
  });
}

manilaCanvas = createManilaCanvas(
  document.getElementById('game-canvas'),
  document.getElementById('minimap'),
  {
    onMovePos: (x, y, facing) => transport?.movePos(x, y, facing),
    onOpenTransit: (st) => openTransit(st),
    onTogglePassport: () => passportDrawer.classList.toggle('hidden'),
    onLocationChange: (label) => { locationEl.textContent = label; }
  }
);

passportToggle.addEventListener('click', () => passportDrawer.classList.toggle('hidden'));
transitClose.addEventListener('click', () => transitModal.classList.add('hidden'));

chatForm.addEventListener('submit', (e) => {
  e.preventDefault();
  const t = chatInput.value.trim();
  if (!t) return;
  transport?.chat(t);
  chatInput.value = '';
});

loginForm.addEventListener('submit', (e) => {
  e.preventDefault();
  const username = nameInput.value.trim();
  const password = passwordInput.value;
  if (!USERNAME_RE.test(username)) return showAuthError('Username must be 3–18 characters (letters, numbers, underscores).');
  if (!PASSWORD_RE.test(password)) return showAuthError('Password must be 8–64 chars with at least 1 letter and 1 number.');
  showAuthError('');
  connect(username, password, authMode, DEFAULT_WS_URL);
});
