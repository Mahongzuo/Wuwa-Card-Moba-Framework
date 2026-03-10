import { BattleManager } from './battle.js';
import { AIController } from './ai.js';

const CONFIG = {
    DATA_URL: '/data/index.json',
    IMAGE_BASE: '/images/',
    MAX_TEAM_SIZE: 3
};

let characters = [];
let p1Team = [];
let p2Team = [];
let currentTurn = 1; // 1 for P1, 2 for P2
let pendingPick = null; // 当前待确认的角色
let battleManager = null;
let aiController = null;
let gameMode = 'pve'; // 'pve' or 'pvp'
let myRole = 1; // 1 为 Host(P1), 2 为 Guest(P2)
let peer = null;
let conn = null;

// DOM Elements
const grid = document.getElementById('character-grid');
const p1Slots = document.getElementById('p1-slots');
const p2Slots = document.getElementById('p2-slots');
const statusLabel = document.getElementById('game-status');
const searchInput = document.getElementById('char-search');
const startBtn = document.getElementById('start-battle-btn');
const resetBtn = document.getElementById('reset-btn');
const battleOverlay = document.getElementById('battle-overlay');

function showToast(msg, type = 'error') {
    const container = document.getElementById('toast-container');
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    toast.innerText = msg;
    container.appendChild(toast);
    setTimeout(() => toast.remove(), 3000);
}

async function init() {
    try {
        const res = await fetch(CONFIG.DATA_URL);
        characters = await res.json();
        renderGrid();
        updateUI();
        initModeSelector();
    } catch (err) {
        console.error('Failed to load character data:', err);
    }
}

function initModeSelector() {
    const btnPve = document.getElementById('mode-pve');
    const btnPvp = document.getElementById('mode-pvp');
    const p2pInfo = document.getElementById('p2p-info');

    btnPve.onclick = () => {
        gameMode = 'pve';
        btnPve.classList.add('active');
        btnPvp.classList.remove('active');
        p2pInfo.classList.add('hidden');
        if (peer) peer.destroy();
    };

    btnPvp.onclick = () => {
        gameMode = 'pvp';
        btnPvp.classList.add('active');
        btnPve.classList.remove('active');
        p2pInfo.classList.remove('hidden');
        initPeer();
    };
}

function initPeer() {
    peer = new Peer();
    peer.on('open', id => {
        document.getElementById('my-peer-id').innerText = id;
    });

    // 作为接收端 (Host)
    peer.on('connection', c => {
        conn = c;
        myRole = 1;
        setupConn();
        showToast('好友已加入！你作为 PLAYER 1', 'success');
        // 发送初始化消息同步角色
        conn.on('open', () => {
            conn.send({ type: 'init', role: 2 });
            renderGrid();
        });
    });

    document.getElementById('join-btn').onclick = () => {
        const targetId = document.getElementById('join-peer-id').value;
        if (!targetId) return;
        conn = peer.connect(targetId);
        myRole = 2;
        showToast('正在连接...', 'success');

        conn.on('open', () => {
            setupConn();
            showToast('已连接好友！你作为 PLAYER 2', 'success');
            renderGrid();
        });
    };
}

function handleActionResult(res) {
    if (!res || res.error) return;

    if (res.type === 'action') {
        const targetSide = res.pId === 1 ? 'p2' : 'p1';
        showDamageFX(res.damage, targetSide, res.skillType);
        if (res.healAmount > 0) showHealFX(res.healAmount, res.pId === 1 ? 'p1' : 'p2');

        // 检查胜负并在 UI 显示
        if (res.victory) {
            setTimeout(() => showGameOver(res.victory), 1500);
        }
    } else if (res.type === 'outro') {
        const side = res.pId === 1 ? 'p1' : 'p2';
        if (res.effect.type === 'heal') {
            showHealFX(res.effect.value, side, true);
        } else {
            updateBattleLog(`玩家 ${res.pId} 激活了延奏增益！`);
        }
    }
}

function setupConn() {
    conn.on('data', data => {
        console.log('Recv Data:', data);
        if (data.type === 'init') {
            myRole = data.role;
            showToast(`同步完成：你是 PLAYER ${myRole}`, 'success');
            renderGrid();
        } else if (data.type === 'pick') {
            handleRemotePick(data.character);
        } else if (data.type === 'action') {
            const res = battleManager.performAction(data.skillType, data.attackerIdx, data.defenderIdx);
            if (res && !res.error) {
                handleActionResult({ type: 'action', ...res });
            }
            updateBattleUI();
        } else if (data.type === 'outro') {
            const res = battleManager.performOutro(data.attackerIdx);
            if (res && !res.error) {
                handleActionResult({ type: 'outro', ...res });
            }
            updateBattleUI();
        } else if (data.type === 'endTurn') {
            battleManager.endTurn();
            updateBattleUI();
        } else if (data.type === 'start') {
            startBattle(true);
        }
    });
}

function renderGrid(filter = '') {
    grid.innerHTML = '';
    const filtered = characters.filter(c =>
        c.name.includes(filter) || c.element.includes(filter)
    );

    filtered.forEach(char => {
        const isPicked = p1Team.find(p => p.name === char.name) || p2Team.find(p => p.name === char.name);
        const isPending = pendingPick && pendingPick.name === char.name;

        const card = document.createElement('div');
        card.className = `card ${isPicked ? 'picked' : ''} ${isPending ? 'pending' : ''}`;

        const cardImg = `${CONFIG.IMAGE_BASE}${char.name}/card_image.png`;

        card.innerHTML = `
            <div class="card-img-container">
                <img src="${cardImg}" class="card-img" onerror="this.src='https://placehold.co/200x300?text=${char.name}'">
            </div>
            <div class="card-info">
                <div class="card-name">${char.name}</div>
                <div class="card-element">${char.element}</div>
            </div>
            ${isPending ? `
                <div class="confirm-overlay">
                    <div class="confirm-content">
                        <div class="confirm-title">确认选择?</div>
                        <div class="confirm-info">${char.name} · ${char.element}</div>
                    </div>
                </div>
            ` : ''}
        `;

        if (!isPicked) {
            card.onclick = () => {
                if (gameMode === 'pvp') {
                    if (!conn || !conn.open) {
                        showToast('请等待连接建立');
                        return;
                    }
                    if (currentTurn !== myRole) {
                        showToast('现在是对方的选择回合');
                        return;
                    }
                }

                if (isPending) {
                    confirmPick();
                } else {
                    pendingPick = char;
                    renderGrid(searchInput.value);
                }
            };
        }
        grid.appendChild(card);
    });
}

function confirmPick() {
    if (!pendingPick) return;
    const char = pendingPick;

    if (currentTurn === 1) {
        p1Team.push(char);
        currentTurn = 2;
    } else {
        p2Team.push(char);
        currentTurn = 1;
    }

    if (gameMode === 'pvp' && conn && conn.open) {
        conn.send({ type: 'pick', character: char });
    }

    pendingPick = null;
    renderGrid(searchInput.value);
    updateUI();

    // AI 处理 (PVE)
    if (gameMode === 'pve' && currentTurn === 2 && p2Team.length < CONFIG.MAX_TEAM_SIZE) {
        if (!aiController) aiController = new AIController(null, 2);
        const available = characters.filter(c => !p1Team.find(p => p.name === c.name) && !p2Team.find(p => p.name === c.name));
        aiController.planDraftPick(available, (choice) => {
            pendingPick = choice;
            confirmPick();
        });
    }
}

function handleRemotePick(char) {
    if (currentTurn === 1) p1Team.push(char); else p2Team.push(char);
    currentTurn = currentTurn === 1 ? 2 : 1;
    updateUI();
    renderGrid(searchInput.value);
}

function updateUI() {
    // Update Slots
    renderSlots(p1Slots, p1Team, 'p1');
    renderSlots(p2Slots, p2Team, 'p2');

    // Update Turn Label
    if (p1Team.length < CONFIG.MAX_TEAM_SIZE || p2Team.length < CONFIG.MAX_TEAM_SIZE) {
        statusLabel.innerText = `PLAYER ${currentTurn} 正在挑选...`;
        document.body.className = currentTurn === 1 ? 'turn-p1' : 'turn-p2';
    } else {
        statusLabel.innerText = '阵容锁定！准备战斗';
        statusLabel.style.color = 'var(--primary)';
        startBtn.disabled = false;
        document.body.className = 'draft-complete';
    }
}

function renderSlots(container, team, playerKey) {
    const slots = container.querySelectorAll('.slot');
    slots.forEach((slot, i) => {
        if (team[i]) {
            slot.className = 'slot filled';
            const char = team[i];

            // 修正路径：确保使用 public/images 结构中的图片
            // 调试发现：role_image.png 可能是立绘，而 card_image.png 适合卡面
            const roleImg = `${CONFIG.IMAGE_BASE}${char.name}/role_image.png`;
            const posterImg = `${CONFIG.IMAGE_BASE}${char.name}/poster_image.png`;
            const cardImg = `${CONFIG.IMAGE_BASE}${char.name}/card_image.png`;

            // 采用多重回退机制：立绘 -> 海报 -> 卡面
            slot.innerHTML = `
                <div class="picked-card" style="background-image: url('${roleImg}'), url('${posterImg}'), url('${cardImg}')">
                    <div class="picked-card-info">
                        <div class="card-name">${char.name}</div>
                        <div class="card-element">${char.element}</div>
                    </div>
                </div>
            `;
        } else {
            slot.className = 'slot empty';
            slot.innerHTML = '';
        }
    });
}

// Event Listeners
searchInput.oninput = (e) => renderGrid(e.target.value);

// Battle Mode Integration
function startBattle(isRemote = false) {
    battleOverlay.classList.remove('hidden');
    battleManager = new BattleManager(p1Team, p2Team);
    if (gameMode === 'pve') aiController = new AIController(battleManager, 2);
    if (!isRemote && gameMode === 'pvp' && conn) {
        conn.send({ type: 'start' });
    }
    updateBattleUI();
}

startBtn.onclick = () => startBattle();

function updateBattleUI() {
    const s = battleManager.gameState;

    // 渲染全队头像
    renderTeamPips('p1-team-pips', 1, s.p1ActiveIdx, s.activePlayer === 1);
    renderTeamPips('p2-team-pips', 2, s.p2ActiveIdx, s.activePlayer === 2);

    const p1Char = battleManager.teams[1][s.p1ActiveIdx];
    const p2Char = battleManager.teams[2][s.p2ActiveIdx];

    // HP & Names
    document.getElementById('p1-active-name').innerText = p1Char.name;
    document.getElementById('p2-active-name').innerText = p2Char.name;

    document.getElementById('p1-hp-fill').style.width = (p1Char.currentHp / p1Char.stats.hp * 100) + '%';
    document.getElementById('p2-hp-fill').style.width = (p2Char.currentHp / p2Char.stats.hp * 100) + '%';
    document.getElementById('p1-hp-text').innerText = `${Math.ceil(p1Char.currentHp)} / ${p1Char.stats.hp}`;
    document.getElementById('p2-hp-text').innerText = `${Math.ceil(p2Char.currentHp)} / ${p2Char.stats.hp}`;

    // AP & Limits
    renderAP('p1-ap-pips', s.ap[1]);
    renderAP('p2-ap-pips', s.ap[2]);

    document.getElementById('p1-limits').innerText = `S: ${1 - s.skillLimits[1].S}/1 | R: ${1 - s.skillLimits[1].R}/1 | O: ${1 - s.skillLimits[1].O}/1`;
    document.getElementById('p2-limits').innerText = `S: ${1 - s.skillLimits[2].S}/1 | R: ${1 - s.skillLimits[2].R}/1 | O: ${1 - s.skillLimits[2].O}/1`;

    // Buff 高亮样式
    document.getElementById('p1-hud-group').classList.toggle('buff-active', s.teamBuffs[1].dmgBonus > 0);
    document.getElementById('p2-hud-group').classList.toggle('buff-active', s.teamBuffs[2].dmgBonus > 0);

    // 立绘展示
    const p1Poster = `${CONFIG.IMAGE_BASE}${p1Char.name}/poster_image.png`;
    const p1Role = `${CONFIG.IMAGE_BASE}${p1Char.name}/role_image.png`;
    const p1Card = `${CONFIG.IMAGE_BASE}${p1Char.name}/card_image.png`;
    const p2Poster = `${CONFIG.IMAGE_BASE}${p2Char.name}/poster_image.png`;
    const p2Role = `${CONFIG.IMAGE_BASE}${p2Char.name}/role_image.png`;
    const p2Card = `${CONFIG.IMAGE_BASE}${p2Char.name}/card_image.png`;

    document.getElementById('p1-char-view').style.backgroundImage = `url('${p1Role}'), url('${p1Poster}'), url('${p1Card}')`;
    document.getElementById('p2-char-view').style.backgroundImage = `url('${p2Role}'), url('${p2Poster}'), url('${p2Card}')`;

    // 禁用不符合条件的按钮
    document.querySelectorAll('.skill-btn').forEach(btn => {
        const type = btn.getAttribute('data-skill');
        const limit = s.skillLimits[s.activePlayer];
        btn.disabled = s.isFinished;
    });

    // AI Turn (PVE)
    if (gameMode === 'pve' && s.activePlayer === 2 && !s.isFinished && !aiController.isThinking) {
        aiController.playTurn(() => updateBattleUI(), (res) => handleActionResult(res));
    }
}

function renderTeamPips(containerId, pId, activeIdx, isTurn) {
    const container = document.getElementById(containerId);
    container.innerHTML = '';

    battleManager.teams[pId].forEach((char, idx) => {
        const pip = document.createElement('div');
        const isActive = idx === activeIdx;
        pip.className = `char-pip ${isActive ? 'active' : ''} ${!char.isAlive ? 'dead' : ''}`;
        pip.style.backgroundImage = `url('${CONFIG.IMAGE_BASE}${char.name}/card_image.png')`;

        // 血条微缩展示
        const hpPercent = (char.currentHp / char.stats.hp) * 100;
        pip.innerHTML = `<div class="pip-hp"><div class="pip-hp-fill" style="width:${hpPercent}%"></div></div>`;

        pip.onclick = () => {
            if (!char.isAlive) return;
            battleManager.gameState[pId === 1 ? 'p1ActiveIdx' : 'p2ActiveIdx'] = idx;
            updateBattleUI();
        };
        container.appendChild(pip);
    });
}

function renderAP(containerId, count) {
    const container = document.getElementById(containerId);
    container.innerHTML = '';
    for (let i = 0; i < 4; i++) {
        const pip = document.createElement('div');
        pip.className = `ap-pip ${i < count ? 'filled' : ''}`;
        container.appendChild(pip);
    }
}

function updateBattleLog(msg) {
    const log = document.getElementById('battle-log');
    const entry = document.createElement('div');
    entry.innerText = `> ${msg}`;
    log.prepend(entry); // 最新的在上面
}

// Action Listeners
document.querySelectorAll('.skill-btn').forEach(btn => {
    btn.onclick = () => {
        const s = battleManager.gameState;
        if (gameMode === 'pve' && s.activePlayer === 2) return;
        if (gameMode === 'pvp' && s.activePlayer !== myRole) {
            showToast('现在不是你的回合');
            return;
        }

        const skillType = btn.getAttribute('data-skill');
        if (!skillType) return; // 跳过 outro 按钮

        // 获取当前操作者和目标
        const attackerIdx = s.activePlayer === 1 ? s.p1ActiveIdx : s.p2ActiveIdx;
        const defenderIdx = s.activePlayer === 1 ? s.p2ActiveIdx : s.p1ActiveIdx;

        const res = battleManager.performAction(skillType, attackerIdx, defenderIdx);
        if (res.error) {
            showToast(res.error);
        } else {
            if (gameMode === 'pvp' && conn) conn.send({ type: 'action', skillType, attackerIdx, defenderIdx });
            handleActionResult({ type: 'action', ...res });
            updateBattleUI();
        }
    };
});

document.getElementById('outro-btn').onclick = () => {
    const s = battleManager.gameState;
    if (gameMode === 'pve' && s.activePlayer === 2) return;
    if (gameMode === 'pvp' && s.activePlayer !== myRole) {
        showToast('现在不是你的回合');
        return;
    }
    const attackerIdx = s.activePlayer === 1 ? s.p1ActiveIdx : s.p2ActiveIdx;

    const res = battleManager.performOutro(attackerIdx);
    if (res.error) {
        showToast(res.error);
    } else {
        if (gameMode === 'pvp' && conn) conn.send({ type: 'outro', attackerIdx });
        handleActionResult({ type: 'outro', ...res });
        updateBattleUI();
    }
};

function showHealFX(val, side, isOutro = false) {
    updateBattleLog(`${side === 'p1' ? 'PLAYER 1' : 'PLAYER 2'} 全队恢复了 ${val} 点生命值${isOutro ? ' (延奏)' : ''}`);
    const fxLayer = document.getElementById('fx-layer');
    const num = document.createElement('div');
    num.className = 'heal-number';
    num.innerText = `+${val}`;
    num.style.left = side === 'p1' ? '25%' : '75%';
    num.style.top = '30%';
    fxLayer.appendChild(num);
    setTimeout(() => num.remove(), 1000);
}

function showDamageFX(dmg, side, skillName = '攻击') {
    updateBattleLog(`${side === 'p1' ? 'PLAYER 2' : 'PLAYER 1'} 使用 ${skillName} 造成了 ${dmg} 点伤害`);
    const fxLayer = document.getElementById('fx-layer');
    const num = document.createElement('div');
    num.className = 'dmg-number';
    num.innerText = `-${dmg}`;
    num.style.left = side === 'p1' ? '25%' : '75%';
    num.style.top = '40%';
    fxLayer.appendChild(num);

    document.getElementById(`${side}-hud-group`).classList.add('shake');
    setTimeout(() => {
        num.remove();
        document.getElementById(`${side}-hud-group`).classList.remove('shake');
    }, 1000);
}

function showGameOver(victory) {
    const winner = victory.winner;
    const modal = document.createElement('div');
    modal.className = 'game-over-modal';
    modal.innerHTML = `
        <div class="modal-content">
            <h1 class="${winner === 1 ? 'p1-win' : 'p2-win'}">PLAYER ${winner} 获胜！</h1>
            <p>战斗已结束，点击下方按钮返回选人画面</p>
            <button class="primary-btn" id="finish-battle-btn">返回阵容选人</button>
        </div>
    `;
    document.body.appendChild(modal);
    document.getElementById('finish-battle-btn').onclick = () => {
        modal.remove();
        battleOverlay.classList.add('hidden');
        resetBtn.click();
    };
}

document.getElementById('end-turn-btn').onclick = () => {
    const s = battleManager.gameState;
    if (gameMode === 'pve' && s.activePlayer === 2) return;
    if (gameMode === 'pvp' && s.activePlayer !== myRole) {
        showToast('现在不是你的回合');
        return;
    }
    battleManager.endTurn();
    if (gameMode === 'pvp' && conn) conn.send({ type: 'endTurn' });
    updateBattleUI();
};

document.getElementById('exit-battle-btn').onclick = () => {
    battleOverlay.classList.add('hidden');
};

resetBtn.onclick = () => {
    p1Team = [];
    p2Team = [];
    currentTurn = 1;
    pendingPick = null;
    startBtn.disabled = true;
    battleOverlay.classList.add('hidden');
    renderGrid();
    updateUI();
};

init();
