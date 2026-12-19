import { AREA_INFO, SPOTS } from './manilaMap.js';
import { createBlumentrittCanvas } from './canvas.js';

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
const dialogueBox = document.getElementById('dialogue-box');
const dialogueName = document.getElementById('dialogue-name');
const dialogueText = document.getElementById('dialogue-text');
const dialogueClose = document.getElementById('dialogue-close');
const discoveryToast = document.getElementById('discovery-toast');
const toastCat = document.getElementById('toast-cat');
const toastTitle = document.getElementById('toast-title');
const toastFact = document.getElementById('toast-fact');
const chatLog = document.getElementById('chat-log');
const chatForm = document.getElementById('chat-form');
const chatInput = document.getElementById('chat-input');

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
let areaCanvas = null;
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
  hudDisc.textContent = `${player.discovered.length}/${SPOTS.length} Spots`;
  xpFill.style.width = `${player.xp % 100}%`;
  renderPassport(player);
}

function renderPassport(player) {
  passportList.innerHTML = SPOTS.map((spot) => {
    const unlocked = player.discovered.includes(spot.id);
    return `<div class="pass-item ${unlocked ? 'unlocked' : ''}">
      <div class="pass-head"><strong>${unlocked ? spot.name : '???'}</strong><span>${spot.category}</span></div>
      ${unlocked ? `<p>${spot.fact}</p>` : '<p class="locked-note">Explore Blumentritt × Rizal Ave to unlock.</p>'}
    </div>`;
  }).join('');
}

function startLocalFallback(name) {
  connModeEl.textContent = 'Local Area';
  loginOverlay.classList.add('hidden');
  const key = `blumentritt_local_${name.toLowerCase()}`;
  const saved = JSON.parse(localStorage.getItem(key) || 'null');
  const player = saved || {
    id: name.toLowerCase(),
    name,
    x: AREA_INFO.spawn.x,
    y: AREA_INFO.spawn.y,
    facing: 'down',
    xp: 0,
    level: 1,
    discovered: []
  };

  function save() { try { localStorage.setItem(key, JSON.stringify(player)); } catch {} }

  function checkLocalDisc() {
    for (const spot of SPOTS) {
      if (Math.hypot(spot.x - player.x, spot.y - player.y) <= spot.radius && !player.discovered.includes(spot.id)) {
        player.discovered.push(spot.id);
        player.xp += 20;
        player.level = 1 + Math.floor(player.xp / 100);
        save();
        renderHud(player);
        showDiscoveryToast(spot.name, spot.category, spot.fact);
        addLog(`Discovered ${spot.name} (+20 XP)!`);
      }
    }
  }

  transport = {
    movePos: (x, y, facing) => { player.x = x; player.y = y; player.facing = facing; checkLocalDisc(); save(); },
    chat: (text) => addLog(`${player.name}: ${text}`, true)
  };

  renderHud(player);
  areaCanvas.syncPlayer(player);
  addLog('Exploring Area 1: Blumentritt Rd × Rizal Ave. Walk with WASD/Click, press E near NPCs!');
}

function connect(username, password, mode, wsUrl) {
  connModeEl.textContent = 'Connecting…';
  authSubmit.disabled = true;
  authSubmit.textContent = 'Connecting…';
  let settled = false;
  let ws;
  try { ws = new WebSocket(wsUrl); } catch { return startLocalFallback(username); }

  const fallbackNow = () => {
    if (!settled) {
      settled = true;
      clearTimeout(timer);
      try { ws.close(); } catch {}
      authSubmit.disabled = false;
      authSubmit.textContent = mode === 'login' ? 'Log In' : 'Create Account';
      addLog('Multiplayer server offline—running in Local Area Mode.');
      startLocalFallback(username);
    }
  };

  const timer = setTimeout(fallbackNow, 2500);
  ws.addEventListener('error', fallbackNow);
  ws.addEventListener('close', fallbackNow);

  ws.addEventListener('open', () => {
    settled = true;
    clearTimeout(timer);
    connModeEl.textContent = 'Live Server';
    ws.send(JSON.stringify({ type: mode, username, password }));
    transport = {
      movePos: (x, y, facing) => ws.send(JSON.stringify({ type: 'move_pos', x, y, facing })),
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
      areaCanvas.syncPlayer(msg.player);
      areaCanvas.syncPlayers(msg.playersHere);
      addLog('Arrived at Blumentritt × Rizal Ave. Press E near NPCs to talk!');
    } else if (msg.type === 'auth_error') {
      authSubmit.disabled = false;
      authSubmit.textContent = authMode === 'login' ? 'Log In' : 'Create Account';
      showAuthError(msg.error);
    } else if (msg.type === 'sync') {
      renderHud(msg.player);
      areaCanvas.syncPlayer(msg.player);
    } else if (msg.type === 'players_update') {
      areaCanvas.syncPlayers(msg.playersHere);
    } else if (msg.type === 'player_pos') {
      areaCanvas.updateRemotePos(msg);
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

areaCanvas = createBlumentrittCanvas(
  document.getElementById('game-canvas'),
  document.getElementById('minimap'),
  {
    onMovePos: (x, y, facing) => transport?.movePos(x, y, facing),
    onNpcDialogue: (npc) => {
      dialogueName.textContent = npc.name;
      dialogueText.textContent = npc.dialogue;
      dialogueBox.classList.remove('hidden');
    },
    onTogglePassport: () => passportDrawer.classList.toggle('hidden'),
    onLocationChange: (label) => { locationEl.textContent = label; }
  }
);

passportToggle.addEventListener('click', () => passportDrawer.classList.toggle('hidden'));
dialogueClose.addEventListener('click', () => dialogueBox.classList.add('hidden'));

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
