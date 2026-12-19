import { SPOTS, NPCS } from './manilaMap.js?v=27';
import { createOsmCanvas } from './canvas.js?v=27';
import { ICONS } from './icons.js?v=27';

const hudName = document.getElementById('hud-name');
const hudLevel = document.getElementById('hud-level');
const hudDisc = document.getElementById('hud-disc');
const xpFill = document.getElementById('xp-fill');
const xpText = document.getElementById('xp-text');
const hotbarXpFill = document.getElementById('hotbar-xp-fill');
const locationEl = document.getElementById('hud-location');
const locToggle = document.getElementById('loc-toggle');
const locPill = document.getElementById('loc-pill');
const connModeEl = document.getElementById('conn-mode');

const minimapWrap = document.getElementById('minimap-wrap');
const passportDrawer = document.getElementById('passport-drawer');
const passportClose = document.getElementById('passport-close');
const passportList = document.getElementById('passport-list');
const helpModal = document.getElementById('help-modal');
const helpClose = document.getElementById('help-close');
const dialogueBox = document.getElementById('dialogue-box');
const dialogueName = document.getElementById('dialogue-name');
const dialogueText = document.getElementById('dialogue-text');
const dialogueClose = document.getElementById('dialogue-close');
const discoveryToast = document.getElementById('discovery-toast');
const toastCat = document.getElementById('toast-cat');
const toastTitle = document.getElementById('toast-title');
const toastFact = document.getElementById('toast-fact');

const chatCollapseBtn = document.getElementById('chat-collapse-btn');
const chatBody = document.getElementById('chat-body');
const chatTabGeneral = document.getElementById('chat-tab-general');
const chatTabService = document.getElementById('chat-tab-service');
const chatLog = document.getElementById('chat-log');
const chatForm = document.getElementById('chat-form');
const chatInput = document.getElementById('chat-input');
const hotbarSlotsEl = document.getElementById('hotbar-slots');
const menuDockEl = document.getElementById('menu-dock');

chatCollapseBtn.innerHTML = ICONS.chat;

let transport = null;
let toastTimer = null;
let chatFilter = 'general'; // 'general' | 'service'
const messages = [];

function renderChat() {
  chatLog.innerHTML = '';
  const visible = chatFilter === 'service' ? messages.filter((m) => m.kind === 'service') : messages;
  for (const m of visible.slice(-60)) {
    const div = document.createElement('div');
    div.className = m.kind === 'service' ? 'log-service' : 'log-chat';
    div.textContent = m.text;
    chatLog.appendChild(div);
  }
  chatLog.scrollTop = chatLog.scrollHeight;
}

function addLog(text, isChat = false) {
  messages.push({ kind: isChat ? 'chat' : 'service', text: isChat ? text : `[Service] ${text}` });
  if (messages.length > 100) messages.shift();
  renderChat();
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
  const xpPct = player.xp % 100;
  hudName.textContent = player.name;
  hudLevel.textContent = String(player.level);
  hudDisc.textContent = `${player.discovered.length}/${SPOTS.length} Spots Discovered`;
  xpFill.style.width = `${xpPct}%`;
  xpText.textContent = `${xpPct}/100`;
  hotbarXpFill.style.width = `${xpPct}%`;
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
    const res = await fetch('./data/blumentritt-osm.json?v=27');
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const osm = await res.json();

    connModeEl.textContent = 'OSM';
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

    const actions = {
      passport: () => passportDrawer.classList.toggle('hidden'),
      minimap: () => minimapWrap.classList.toggle('hidden'),
      spawn: () => {
        player.x = osm.spawn.x;
        player.y = osm.spawn.y;
        areaCanvas.syncPlayer(player);
        save();
        addLog('Returned to Blumentritt × Rizal Avenue.');
      },
      lrt: () => {
        player.x = 1068;
        player.y = 1045;
        areaCanvas.syncPlayer(player);
        checkLocalDisc();
        save();
        addLog('Moved to LRT-1 Blumentritt Station.');
      },
      chat: () => chatBody.classList.toggle('hidden'),
      help: () => helpModal.classList.toggle('hidden')
    };

    // Build 8-slot stein.world-style hotbar
    const hotbarDefs = [
      { key: '1', icon: ICONS.book, title: 'Area Log (1 / P)', run: actions.passport },
      { key: '2', icon: ICONS.map, title: 'Toggle Minimap (2 / M)', run: actions.minimap },
      { key: '3', icon: ICONS.compass, title: 'Return to Corner (3)', run: actions.spawn },
      { key: '4', icon: ICONS.train, title: 'LRT-1 Blumentritt (4)', run: actions.lrt },
      { key: '5', icon: '', title: 'Empty Slot' },
      { key: '6', icon: '', title: 'Empty Slot' },
      { key: '7', icon: '', title: 'Empty Slot' },
      { key: '8', icon: '', title: 'Empty Slot' }
    ];

    hotbarSlotsEl.innerHTML = hotbarDefs
      .map(
        (s, i) =>
          `<button type="button" class="hotbar-slot" data-slot="${i}" title="${s.title}" ${s.run ? '' : 'disabled'}>
            ${s.icon}
            <span class="slot-num">${s.key}</span>
          </button>`
      )
      .join('');
    hotbarSlotsEl.querySelectorAll('[data-slot]').forEach((btn) => {
      const idx = Number(btn.getAttribute('data-slot'));
      if (hotbarDefs[idx].run) btn.addEventListener('click', hotbarDefs[idx].run);
    });

    // Build Bottom-Right Menu Dock
    const dockDefs = [
      { icon: ICONS.book, title: 'Area Log (P)', run: actions.passport },
      { icon: ICONS.map, title: 'Toggle Minimap (M)', run: actions.minimap },
      { icon: ICONS.compass, title: 'Return to Blumentritt × Rizal Ave', run: actions.spawn },
      { icon: ICONS.chat, title: 'Toggle Chat', run: actions.chat },
      { icon: ICONS.help, title: 'Controls & Guide', run: actions.help }
    ];
    menuDockEl.innerHTML = dockDefs
      .map((d, i) => `<button type="button" class="stein-icon-btn" data-dock="${i}" title="${d.title}">${d.icon}</button>`)
      .join('');
    menuDockEl.querySelectorAll('[data-dock]').forEach((btn) => {
      const idx = Number(btn.getAttribute('data-dock'));
      btn.addEventListener('click', dockDefs[idx].run);
    });

    window.addEventListener('keydown', (e) => {
      const active = document.activeElement;
      if (active && (active.tagName === 'INPUT' || active.tagName === 'TEXTAREA')) return;
      const k = e.key.toLowerCase();
      if (k === 'm') actions.minimap();
      else if (k >= '1' && k <= '4') hotbarDefs[Number(k) - 1].run?.();
      else if (k === 'escape') {
        passportDrawer.classList.add('hidden');
        helpModal.classList.add('hidden');
        dialogueBox.classList.add('hidden');
      }
    });

    renderHud(player);
    areaCanvas.syncPlayer(player);
    addLog('Connected to Area 1: Blumentritt × Rizal Avenue (OSM).');
    addLog('Walk with WASD or Click. Press [E] near NPCs to talk.');
  } catch (err) {
    addLog(`Map load error: ${err.message}`);
  }
}

locToggle.addEventListener('click', () => locPill.classList.toggle('hidden'));
passportClose.addEventListener('click', () => passportDrawer.classList.add('hidden'));
helpClose.addEventListener('click', () => helpModal.classList.add('hidden'));
dialogueClose.addEventListener('click', () => dialogueBox.classList.add('hidden'));
chatCollapseBtn.addEventListener('click', () => chatBody.classList.toggle('hidden'));

chatTabGeneral.addEventListener('click', () => {
  chatFilter = 'general';
  chatTabGeneral.classList.add('active');
  chatTabService.classList.remove('active');
  renderChat();
});
chatTabService.addEventListener('click', () => {
  chatFilter = 'service';
  chatTabService.classList.add('active');
  chatTabGeneral.classList.remove('active');
  renderChat();
});

chatForm.addEventListener('submit', (e) => {
  e.preventDefault();
  const t = chatInput.value.trim();
  if (!t) return;
  transport?.chat(t);
  chatInput.value = '';
});

init();
