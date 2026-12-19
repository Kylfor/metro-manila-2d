import { SPOTS, NPCS } from './manilaMap.js?v=18';
import { createOsmCanvas } from './canvas.js?v=18';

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

let transport = null;
let toastTimer = null;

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

async function init() {
  try {
    const res = await fetch('./data/blumentritt-osm.json?v=7');
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const osm = await res.json();

    connModeEl.textContent = 'OSM Real Map';
    const key = 'blumentritt_osm_explorer_v1';
    const saved = JSON.parse(localStorage.getItem(key) || 'null');
    const player = saved || {
      id: 'explorer',
      name: 'Explorer',
      x: osm.spawn.x,
      y: osm.spawn.y,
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
      movePos: (x, y) => { player.x = x; player.y = y; checkLocalDisc(); save(); },
      chat: (text) => addLog(`${player.name}: ${text}`, true)
    };

    const areaCanvas = createOsmCanvas(
      document.getElementById('game-canvas'),
      document.getElementById('minimap'),
      osm,
      SPOTS,
      NPCS,
      {
        onMovePos: (x, y) => transport?.movePos(x, y),
        onNpcDialogue: (npc) => {
          dialogueName.textContent = npc.name;
          dialogueText.textContent = npc.dialogue;
          dialogueBox.classList.remove('hidden');
        },
        onTogglePassport: () => passportDrawer.classList.toggle('hidden'),
        onLocationChange: (label) => { locationEl.textContent = label; }
      }
    );

    renderHud(player);
    areaCanvas.syncPlayer(player);
    addLog('Loaded real OpenStreetMap geometry for Blumentritt × Rizal Ave. Walk with WASD/Click!');
  } catch (err) {
    addLog(`Map load error: ${err.message}`);
  }
}

passportToggle.addEventListener('click', () => passportDrawer.classList.toggle('hidden'));
dialogueClose.addEventListener('click', () => dialogueBox.classList.add('hidden'));

chatForm.addEventListener('submit', (e) => {
  e.preventDefault();
  const t = chatInput.value.trim();
  if (!t) return;
  transport?.chat(t);
  chatInput.value = '';
});

init();
