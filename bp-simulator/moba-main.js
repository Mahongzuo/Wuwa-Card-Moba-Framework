/**
 * MOBA 模式入口 - 含 P2P 联机支持
 */
import { MobaGame } from './moba/MobaGame.js';

const DATA_URL = '/data/index.json';
const IMAGE_BASE = '/images/';

let characters = [];
let selectedChar = null;
let selectedMode = '1v1';
let selectedMatch = 'pve';
let game = null;

// P2P State
let peer = null;
let conn = null;
let isHost = false;
let myHeroConfirmed = false;
let remoteHeroData = null;
let remoteHeroConfirmed = false;

// Input cleanup
let inputAbort = null;

const screens = {
    lobby: document.getElementById('lobby-screen'),
    p2p: document.getElementById('p2p-screen'),
    heroSelect: document.getElementById('hero-select-screen'),
    game: document.getElementById('game-screen')
};

function showScreen(name) {
    for (const [k, el] of Object.entries(screens)) {
        el.classList.toggle('hidden', k !== name);
    }
}

// ── Toast ──
function showToast(msg, type = 'info') {
    let container = document.querySelector('.moba-toast-container');
    if (!container) {
        container = document.createElement('div');
        container.className = 'moba-toast-container';
        document.body.appendChild(container);
    }
    const toast = document.createElement('div');
    toast.className = `moba-toast ${type}`;
    toast.textContent = msg;
    container.appendChild(toast);
    setTimeout(() => toast.remove(), 3000);
}

// ── Data Loading ──
async function loadCharacters() {
    const res = await fetch(DATA_URL);
    characters = await res.json();
}

// ── Lobby ──
function initLobby() {
    document.querySelectorAll('.lobby-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            if (btn.disabled) return;
            selectedMode = btn.dataset.mode;
            selectedMatch = btn.dataset.match;

            if (selectedMatch === 'pvp') {
                showP2PScreen();
            } else {
                showScreen('heroSelect');
                renderHeroSelect();
            }
        });
    });
}

// ── P2P Connection ──
function showP2PScreen() {
    showScreen('p2p');
    document.getElementById('p2p-mode-label').textContent =
        `${selectedMode.toUpperCase()} 对战`;
    resetP2PState();
    initPeer();
}

function resetP2PState() {
    myHeroConfirmed = false;
    remoteHeroData = null;
    remoteHeroConfirmed = false;
    if (conn) { conn.close(); conn = null; }
    if (peer) { peer.destroy(); peer = null; }
}

function initPeer() {
    peer = new Peer();

    peer.on('open', id => {
        document.getElementById('my-peer-id').textContent = id;
    });

    peer.on('error', err => {
        showToast(`连接错误: ${err.type}`, 'error');
    });

    // Host: receive incoming connection
    peer.on('connection', c => {
        conn = c;
        isHost = true;
        setupConnection();
        const statusEl = document.getElementById('p2p-status');
        statusEl.classList.remove('hidden');
        statusEl.classList.add('connected');
        document.getElementById('p2p-status-text').textContent = '好友已连接！你是房主';
        showToast('好友已加入！', 'success');

        conn.on('open', () => {
            conn.send({ type: 'init', mode: selectedMode, role: 'guest' });
            setTimeout(() => {
                showScreen('heroSelect');
                renderHeroSelect();
            }, 500);
        });
    });

    // Join button
    document.getElementById('join-btn').onclick = () => {
        const targetId = document.getElementById('join-peer-id').value.trim();
        if (!targetId) {
            showToast('请输入对方 ID', 'error');
            return;
        }
        const statusEl = document.getElementById('p2p-status');
        statusEl.classList.remove('hidden', 'connected');
        document.getElementById('p2p-status-text').textContent = '正在连接...';

        conn = peer.connect(targetId);
        isHost = false;

        conn.on('open', () => {
            setupConnection();
            statusEl.classList.add('connected');
            document.getElementById('p2p-status-text').textContent = '已连接！你是客人';
            showToast('连接成功！', 'success');
        });

        conn.on('error', () => {
            showToast('连接失败', 'error');
        });
    };

    // Copy ID button
    document.getElementById('copy-id-btn').onclick = () => {
        const id = document.getElementById('my-peer-id').textContent;
        if (id && id !== '生成中...') {
            navigator.clipboard.writeText(id).then(() => {
                showToast('已复制 ID', 'success');
            });
        }
    };

    // Back button
    document.getElementById('p2p-back').onclick = (e) => {
        e.preventDefault();
        resetP2PState();
        showScreen('lobby');
    };
}

function setupConnection() {
    conn.on('data', handleNetworkData);

    conn.on('close', () => {
        showToast('连接已断开', 'error');
        if (game) {
            game.stop();
            game = null;
        }
        showScreen('lobby');
        resetP2PState();
    });
}

function handleNetworkData(data) {
    switch (data.type) {
        case 'init':
            selectedMode = data.mode;
            isHost = false;
            setTimeout(() => {
                showScreen('heroSelect');
                renderHeroSelect();
            }, 300);
            break;

        case 'heroPick':
            remoteHeroData = data.charData;
            remoteHeroConfirmed = true;
            updatePvPReadyStatus();
            if (myHeroConfirmed && remoteHeroConfirmed) {
                startPvPGame();
            }
            break;

        case 'gameInit':
            initAndStartGame(data.setup, false);
            break;

        case 'snapshot':
            if (game) game.applySnapshot(data.data);
            break;

        // Remote input (host receives from guest)
        case 'keys':
        case 'mouse':
        case 'skillQ':
        case 'skillR':
        case 'flash':
        case 'buy':
        case 'sell':
            if (game) game.applyRemoteInput(data);
            break;
    }
}

// ── Hero Select ──
const ELEMENTS = ['热熔', '冷凝', '气动', '导电', '衍射', '湮灭'];
let elementFilter = '';

function renderHeroSelect() {
    const modeText = selectedMatch === 'pvp'
        ? `${selectedMode.toUpperCase()} 对战 (P2P)`
        : `${selectedMode.toUpperCase()} ${selectedMatch === 'pve' ? '人机' : '对战'}`;
    document.getElementById('select-mode-label').textContent = modeText;

    // Show/hide PvP ready status
    const readyEl = document.getElementById('pvp-ready-status');
    if (selectedMatch === 'pvp') {
        readyEl.classList.remove('hidden');
        updatePvPReadyStatus();
    } else {
        readyEl.classList.add('hidden');
    }

    const filterContainer = document.getElementById('element-filters');
    filterContainer.innerHTML = '';
    for (const elem of ELEMENTS) {
        const btn = document.createElement('button');
        btn.className = 'elem-btn' + (elementFilter === elem ? ' active' : '');
        btn.textContent = elem;
        btn.onclick = () => {
            elementFilter = elementFilter === elem ? '' : elem;
            renderHeroGrid();
            renderHeroSelect();
        };
        filterContainer.appendChild(btn);
    }

    renderHeroGrid();
}

function updatePvPReadyStatus() {
    const readyEl = document.getElementById('pvp-ready-status');
    const readyText = document.getElementById('pvp-ready-text');
    if (!readyEl || selectedMatch !== 'pvp') return;

    if (myHeroConfirmed && remoteHeroConfirmed) {
        readyText.textContent = '双方已准备，即将开始...';
        readyEl.classList.add('both-ready');
    } else if (myHeroConfirmed) {
        readyText.textContent = '等待对方确认...';
        readyEl.classList.remove('both-ready');
    } else if (remoteHeroConfirmed) {
        readyText.textContent = '对方已准备，请选择英雄';
        readyEl.classList.remove('both-ready');
    } else {
        readyText.textContent = '双方选择英雄中...';
        readyEl.classList.remove('both-ready');
    }
}

function renderHeroGrid() {
    const grid = document.getElementById('hero-grid');
    const search = document.getElementById('hero-search').value;
    grid.innerHTML = '';

    const filtered = characters.filter(c => {
        if (search && !c.name.includes(search) && !c.element.includes(search)) return false;
        if (elementFilter && c.element !== elementFilter) return false;
        return true;
    });

    for (const char of filtered) {
        const card = document.createElement('div');
        card.className = 'hero-card' + (selectedChar?.name === char.name ? ' selected' : '');

        const imgUrl = `${IMAGE_BASE}${char.name}/card_image.png`;
        card.innerHTML = `
            <div class="hero-card-img" style="background-image:url('${imgUrl}')"></div>
            <div class="hero-card-info">
                <div class="hero-card-name">${char.name}</div>
                <div class="hero-card-elem">${char.element}</div>
            </div>
        `;

        card.onclick = () => {
            if (selectedMatch === 'pvp' && myHeroConfirmed) return;
            selectedChar = char;
            renderHeroGrid();
            updateSelectedHero();
        };

        grid.appendChild(card);
    }
}

function updateSelectedHero() {
    const btn = document.getElementById('confirm-hero-btn');
    if (!selectedChar) {
        document.getElementById('selected-hero-name').textContent = '未选择';
        document.getElementById('selected-hero-stats').textContent = '';
        document.getElementById('selected-hero-img').style.backgroundImage = '';
        btn.disabled = true;
        return;
    }

    document.getElementById('selected-hero-name').textContent = selectedChar.name;
    const s = selectedChar.stats;
    document.getElementById('selected-hero-stats').textContent =
        `HP:${s.hp} ATK:${s.atk} DEF:${s.def} | ${selectedChar.element} | ${selectedChar.weapon || ''}`;
    document.getElementById('selected-hero-img').style.backgroundImage =
        `url('${IMAGE_BASE}${selectedChar.name}/card_image.png')`;
    btn.disabled = myHeroConfirmed;
}

function initHeroSelect() {
    document.getElementById('hero-search').oninput = () => renderHeroGrid();
    document.getElementById('confirm-hero-btn').onclick = () => {
        if (!selectedChar) return;

        if (selectedMatch === 'pvp') {
            confirmHeroPvP();
        } else {
            startGame();
        }
    };
}

// ── PvP Hero Confirmation ──
function confirmHeroPvP() {
    if (!conn || !conn.open) {
        showToast('连接已断开', 'error');
        return;
    }

    myHeroConfirmed = true;
    conn.send({ type: 'heroPick', charData: selectedChar });

    const btn = document.getElementById('confirm-hero-btn');
    btn.textContent = '等待对方...';
    btn.disabled = true;
    updatePvPReadyStatus();

    if (myHeroConfirmed && remoteHeroConfirmed) {
        startPvPGame();
    }
}

function startPvPGame() {
    if (isHost) {
        const setup = generateGameSetup();
        conn.send({ type: 'gameInit', setup });
        initAndStartGame(setup, true);
    }
    // Guest waits for 'gameInit' message from host
}

function generateGameSetup() {
    const heroData = [selectedChar, remoteHeroData];
    const usedNames = [selectedChar.name, remoteHeroData.name];

    if (selectedMode === '3v3') {
        for (let i = 0; i < 2; i++) {
            const char = pickRandomChar(characters, usedNames);
            usedNames.push(char.name);
            heroData.push(char);
        }
        for (let i = 0; i < 2; i++) {
            const char = pickRandomChar(characters, usedNames);
            usedNames.push(char.name);
            heroData.push(char);
        }
    }

    return { mode: selectedMode, heroData };
}

function pickRandomChar(allChars, usedNames) {
    const pool = allChars.filter(c => !usedNames.includes(c.name));
    return pool[Math.floor(Math.random() * pool.length)] || allChars[0];
}

function initAndStartGame(setup, asHost) {
    showScreen('game');

    const canvas = document.getElementById('game-canvas');
    const minimap = document.getElementById('minimap-canvas');
    const hudContainer = document.getElementById('hud-container');

    game = new MobaGame(canvas, minimap, hudContainer);
    game.initPvPMatch(setup, asHost);
    game.setupNetwork(asHost ? 'host' : 'guest', (data) => {
        if (conn && conn.open) conn.send(data);
    });

    if (asHost) {
        setupInput(canvas, game);
    } else {
        setupGuestInput(canvas, game);
        patchGuestShop(game);
    }

    // Victory button
    setTimeout(() => {
        const victoryBtn = document.getElementById('victory-btn');
        if (victoryBtn) {
            victoryBtn.onclick = () => {
                game.stop();
                game = null;
                cleanupInput();
                showScreen('lobby');
                selectedChar = null;
                myHeroConfirmed = false;
                remoteHeroConfirmed = false;
                remoteHeroData = null;
            };
        }
    }, 100);

    window.addEventListener('resize', () => {
        if (game) game.renderer.resize();
    });
    game.start();
}

function patchGuestShop(game) {
    const hero = game.playerHero;
    const origBuy = hero.buyItem.bind(hero);
    hero.buyItem = function (item) {
        const result = origBuy(item);
        if (result.success && conn && conn.open) {
            conn.send({ type: 'buy', item });
        }
        return result;
    };
    const origSell = hero.sellItem.bind(hero);
    hero.sellItem = function (index) {
        const result = origSell(index);
        if (result && conn && conn.open) {
            conn.send({ type: 'sell', index });
        }
        return result;
    };
}

// ── PVE Game Start ──
function startGame() {
    if (!selectedChar) return;
    showScreen('game');

    const canvas = document.getElementById('game-canvas');
    const minimap = document.getElementById('minimap-canvas');
    const hudContainer = document.getElementById('hud-container');

    game = new MobaGame(canvas, minimap, hudContainer);
    game.initMatch(selectedMode, selectedMatch, selectedChar, characters);

    setupInput(canvas, game);

    setTimeout(() => {
        const victoryBtn = document.getElementById('victory-btn');
        if (victoryBtn) {
            victoryBtn.onclick = () => {
                game.stop();
                cleanupInput();
                showScreen('lobby');
                selectedChar = null;
            };
        }
    }, 100);

    window.addEventListener('resize', () => game.renderer.resize());
    game.start();
}

function cleanupInput() {
    if (inputAbort) {
        inputAbort.abort();
        inputAbort = null;
    }
}

// ── Host Input (same as PvE) ──
function setupInput(canvas, game) {
    cleanupInput();
    inputAbort = new AbortController();
    const sig = { signal: inputAbort.signal };

    document.addEventListener('keydown', (e) => {
        if (e.repeat) return;
        if (e.key === ' ') {
            game.map.camera.clearOverride();
            return;
        }
        game.handleKeyDown(e.key);
    }, sig);
    document.addEventListener('keyup', (e) => {
        game.handleKeyUp(e.key);
    }, sig);

    canvas.addEventListener('contextmenu', (e) => e.preventDefault(), sig);

    canvas.addEventListener('mousedown', (e) => {
        game.map.camera.clearOverride();
        const world = canvasToWorld(canvas, e, game);
        game.handleMouseDown(e.button, world.x, world.y);
    }, sig);

    setupMinimapInput(game, sig);
}

// ── Guest Input (send to host) ──
function setupGuestInput(canvas, game) {
    cleanupInput();
    inputAbort = new AbortController();
    const sig = { signal: inputAbort.signal };

    const sendInput = (data) => {
        if (conn && conn.open) conn.send(data);
    };

    document.addEventListener('keydown', (e) => {
        if (e.repeat) return;
        if (e.key === ' ') {
            game.map.camera.clearOverride();
            return;
        }

        if (game.playerHero.dead) {
            game.playerHero.keysDown[e.key] = true;
            return;
        }

        game.playerHero.keysDown[e.key] = true;
        sendInput({ type: 'keys', keys: { ...game.playerHero.keysDown } });

        if ((e.key === 'q' || e.key === 'Q') && game.playerHero.canUseSkillQ()) {
            game._inputState = 'aimQ';
        }
        if ((e.key === 'r' || e.key === 'R') && game.playerHero.canUseSkillR()) {
            game._inputState = 'aimR';
        }
        if ((e.key === 'e' || e.key === 'E') && game.playerHero.canFlash()) {
            game._inputState = 'flashPending';
            game.playerHero.flashPending = true;
        }
        if (e.key === 'b' || e.key === 'B') {
            game.hud.toggleShop(game);
        }
        if (e.key === 'Escape') {
            game._inputState = 'normal';
            game.playerHero.flashPending = false;
        }
    }, sig);

    document.addEventListener('keyup', (e) => {
        delete game.playerHero.keysDown[e.key];
        if (!game.playerHero.dead) {
            sendInput({ type: 'keys', keys: { ...game.playerHero.keysDown } });
        }
    }, sig);

    canvas.addEventListener('contextmenu', (e) => e.preventDefault(), sig);

    canvas.addEventListener('mousedown', (e) => {
        game.map.camera.clearOverride();
        if (!game.playerHero || game.state !== 'playing' || game.playerHero.dead) return;

        const world = canvasToWorld(canvas, e, game);

        if (e.button === 2) {
            if (game._inputState !== 'normal') {
                game._inputState = 'normal';
                game.playerHero.flashPending = false;
                return;
            }
            sendInput({ type: 'mouse', button: 2, wx: world.x, wy: world.y });
            return;
        }

        if (e.button === 0) {
            if (game._inputState === 'flashPending') {
                sendInput({ type: 'flash', wx: world.x, wy: world.y });
                game._inputState = 'normal';
                game.playerHero.flashPending = false;
                return;
            }
            if (game._inputState === 'aimQ') {
                sendInput({ type: 'skillQ', wx: world.x, wy: world.y });
                game._inputState = 'normal';
                return;
            }
            if (game._inputState === 'aimR') {
                sendInput({ type: 'skillR', wx: world.x, wy: world.y });
                game._inputState = 'normal';
                return;
            }
            sendInput({ type: 'mouse', button: 0, wx: world.x, wy: world.y });
        }
    }, sig);

    setupMinimapInput(game, sig);
}

// ── Shared Utilities ──
function canvasToWorld(canvas, e, game) {
    const rect = canvas.getBoundingClientRect();
    const cw = canvas.width;
    const ch = canvas.height;
    const scale = Math.min(cw / 1200, ch / 800);
    const vpW = 1200 * scale;
    const vpH = 800 * scale;
    const offsetX = (cw - vpW) / 2;
    const offsetY = (ch - vpH) / 2;
    const pixelRatio = cw / rect.width;
    const canvasX = (e.clientX - rect.left) * pixelRatio;
    const canvasY = (e.clientY - rect.top) * pixelRatio;
    const sx = (canvasX - offsetX) / scale;
    const sy = (canvasY - offsetY) / scale;
    return game.map.camera.screenToWorld(sx, sy);
}

function setupMinimapInput(game, sig) {
    const minimap = document.getElementById('minimap-canvas');
    if (!minimap) return;
    const mapW = 5000;

    minimap.addEventListener('mousedown', (e) => {
        e.stopPropagation();
        const rect = minimap.getBoundingClientRect();
        const mx = (e.clientX - rect.left) / rect.width * mapW;
        const my = (e.clientY - rect.top) / rect.height * mapW;
        game.map.camera.lookAt(mx, my);
    }, sig);
    minimap.addEventListener('mousemove', (e) => {
        if (e.buttons !== 1) return;
        const rect = minimap.getBoundingClientRect();
        const mx = (e.clientX - rect.left) / rect.width * mapW;
        const my = (e.clientY - rect.top) / rect.height * mapW;
        game.map.camera.lookAt(mx, my);
    }, sig);
    minimap.addEventListener('mouseup', () => {
        game.map.camera.clearOverride();
    }, sig);
    minimap.addEventListener('contextmenu', (e) => e.preventDefault(), sig);
}

// ── Init ──
async function init() {
    await loadCharacters();
    initLobby();
    initHeroSelect();
    showScreen('lobby');
}

init();
