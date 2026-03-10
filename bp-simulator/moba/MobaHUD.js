/**
 * MOBA HUD 界面
 */
export class MobaHUD {
    constructor(container) {
        this.container = container;
        this._portraitLoaded = false;
        this._panelImagesLoaded = {};
        this.equipmentData = [];
        this.isShopOpen = false;
        this._build();
        this._loadEquipment();
    }

    _build() {
        this.container.innerHTML = `
            <div class="hud-allies" id="hud-allies"></div>
            <div class="hud-enemies" id="hud-enemies"></div>
            <div class="hud-top">
                <div class="hud-timer" id="hud-timer">00:00</div>
                <div class="hud-score" id="hud-score">
                    <span class="blue-kills" id="blue-kills">0</span>
                    <span class="score-sep">:</span>
                    <span class="red-kills" id="red-kills">0</span>
                </div>
                <div class="hud-top-right">
                    <div class="hud-gold">
                        <span class="gold-icon">💰</span>
                        <span id="hud-gold-count">0</span>
                    </div>
                </div>
            </div>
            <div class="hud-bottom">
                <div class="hud-hero-info">
                    <div class="hero-portrait" id="hero-portrait"></div>
                    <div class="hero-stats">
                        <div class="hero-name-lv">
                            <span id="hud-hero-name">-</span>
                            <span class="hero-lv" id="hud-hero-lv">Lv.1</span>
                        </div>
                        <div class="hp-bar-wrap">
                            <div class="hp-bar" id="hud-hp-bar"></div>
                            <span class="hp-text" id="hud-hp-text">0/0</span>
                        </div>
                        <div class="xp-bar-wrap">
                            <div class="xp-bar" id="hud-xp-bar"></div>
                        </div>
                    </div>
                </div>
                <div class="hud-skills">
                    <div class="skill-slot" id="skill-q">
                        <div class="skill-key">Q</div>
                        <div class="skill-cd" id="skill-q-cd"></div>
                    </div>
                    <div class="skill-slot" id="skill-r">
                        <div class="skill-key">R</div>
                        <div class="skill-cd" id="skill-r-cd"></div>
                    </div>
                    <div class="skill-slot flash-slot" id="skill-e">
                        <div class="skill-key">E</div>
                        <div class="skill-cd" id="skill-e-cd"></div>
                    </div>
                </div>
                <div class="hud-kda" id="hud-kda">0/0/0</div>
            </div>
            <div class="hud-death-overlay hidden" id="death-overlay">
                <div class="death-text">已阵亡</div>
                <div class="death-timer" id="death-timer">0s</div>
            </div>
            <div class="hud-victory-overlay hidden" id="victory-overlay">
                <div class="victory-text" id="victory-text">胜利</div>
                <button class="victory-btn" id="victory-btn">返回大厅</button>
            </div>
            <div class="hud-input-hint hidden" id="input-hint"></div>
            <div class="hud-shop-overlay hidden" id="shop-overlay">
                <div class="shop-content">
                    <div class="shop-header">
                        <span>商店 (按 B 关闭)</span>
                        <div class="shop-gold">金币: <span id="shop-gold-count">0</span></div>
                    </div>
                    <div class="shop-body">
                        <div class="shop-categories">
                            <button class="active">全部</button>
                            <button>攻击</button>
                            <button>生存</button>
                            <button>技能</button>
                        </div>
                        <div class="shop-items" id="shop-items-list"></div>
                    </div>
                    <div class="shop-footer">
                        <div class="player-inventory" id="player-inventory">
                        </div>
                    </div>
                </div>
            </div>
        `;
    }

    async _loadEquipment() {
        try {
            const resp = await fetch('moba/MobaEquipment.json');
            this.equipmentData = await resp.json();
            this._renderShop();
        } catch (e) {
            console.error('加载武器数据失败:', e);
        }
    }

    toggleShop(game) {
        this.isShopOpen = !this.isShopOpen;
        const el = document.getElementById('shop-overlay');
        if (this.isShopOpen) {
            el.classList.remove('hidden');
            this._renderShop(game);
        } else {
            el.classList.add('hidden');
        }
    }

    _renderShop(game) {
        const listEl = document.getElementById('shop-items-list');
        if (!listEl) return;

        listEl.innerHTML = '';
        this.equipmentData.forEach(item => {
            const div = document.createElement('div');
            div.className = `shop-item rarity-${item.rarity}`;
            if (game && game.playerHero.gold < item.price) div.classList.add('too-expensive');
            if (item.exclusive && game && game.playerHero.name !== item.exclusive) div.classList.add('wrong-exclusive');

            div.innerHTML = `
                <div class="item-icon" style="background-image: url('${item.icon}')"></div>
                <div class="item-info">
                    <div class="item-name">${item.name}</div>
                    <div class="item-price">💰 ${item.price}</div>
                    <div class="item-stats">${this._formatStats(item.stats)}</div>
                    ${item.exclusive ? `<div class="item-exclusive">专属: ${item.exclusive}</div>` : ''}
                </div>
            `;
            div.onclick = () => {
                if (game) {
                    const res = game.playerHero.buyItem(item);
                    if (res.success) {
                        this._renderShop(game);
                        this._updateInventory(game.playerHero, game);
                    } else {
                        game.addFloatingText(game.playerHero.x, game.playerHero.y - 40, res.reason, '#ff4444');
                    }
                }
            };
            listEl.appendChild(div);
        });

        if (game) this._updateInventory(game.playerHero, game);
    }

    _formatStats(stats) {
        let parts = [];
        if (stats.atk) parts.push(`攻击+${stats.atk}`);
        if (stats.hp) parts.push(`生命+${stats.hp}`);
        if (stats.crit) parts.push(`暴击+${(stats.crit * 100).toFixed(1)}%`);
        if (stats.skillDmg) parts.push(`技能+${(stats.skillDmg * 100).toFixed(0)}%`);
        return parts.join(' ');
    }

    _updateInventory(hero, game) {
        const invEl = document.getElementById('player-inventory');
        if (!invEl) return;
        invEl.innerHTML = '';
        for (let i = 0; i < 6; i++) {
            const slot = document.createElement('div');
            slot.className = 'inventory-slot';
            if (hero.inventory[i]) {
                const item = hero.inventory[i];
                slot.style.backgroundImage = `url('${item.icon}')`;
                slot.classList.add(`rarity-${item.rarity}`);
                const sellPrice = Math.floor(item.price * 0.5);
                slot.title = `${item.name} (右键出售 💰${sellPrice})`;
                slot.oncontextmenu = (e) => {
                    e.preventDefault();
                    hero.sellItem(i);
                    if (game) {
                        game.addFloatingText(hero.x, hero.y - 40, `+${sellPrice} 💰`, '#ffd700', 14);
                    }
                    this._renderShop(game);
                    this._updateInventory(hero, game);
                };
            }
            invEl.appendChild(slot);
        }
        const goldCount = document.getElementById('shop-gold-count');
        if (goldCount) goldCount.textContent = Math.floor(hero.gold);
    }

    _loadPortrait(heroName) {
        if (this._portraitLoaded) return;
        this._portraitLoaded = true;
        const el = document.getElementById('hero-portrait');
        if (!el) return;

        const tryLoad = (paths, idx) => {
            if (idx >= paths.length) return;
            const img = new Image();
            img.src = paths[idx];
            img.onload = () => {
                el.style.backgroundImage = `url('${paths[idx]}')`;
            };
            img.onerror = () => tryLoad(paths, idx + 1);
        };
        tryLoad([
            `/images/${heroName}/profile_image.png`,
            `/images/${heroName}/card_image.png`,
            `/images/${heroName}/poster_image.png`
        ], 0);
    }

    _loadPanelPortrait(heroName, imgEl) {
        if (this._panelImagesLoaded[heroName]) {
            imgEl.style.backgroundImage = this._panelImagesLoaded[heroName];
            return;
        }
        const tryLoad = (paths, idx) => {
            if (idx >= paths.length) return;
            const img = new Image();
            img.src = paths[idx];
            img.onload = () => {
                const val = `url('${paths[idx]}')`;
                imgEl.style.backgroundImage = val;
                this._panelImagesLoaded[heroName] = val;
            };
            img.onerror = () => tryLoad(paths, idx + 1);
        };
        tryLoad([
            `/images/${heroName}/profile_image.png`,
            `/images/${heroName}/card_image.png`,
            `/images/${heroName}/poster_image.png`
        ], 0);
    }

    _updateTeamPanels(game) {
        const playerTeam = game.playerHero.team;
        const enemyTeam = playerTeam === 'blue' ? 'red' : 'blue';

        const allies = game.heroes.filter(h => h.team === playerTeam);
        const enemies = game.heroes.filter(h => h.team === enemyTeam);

        this._renderPanel('hud-allies', allies, 'ally');
        this._renderPanel('hud-enemies', enemies, 'enemy');
    }

    _renderPanel(containerId, heroes, panelType) {
        const el = document.getElementById(containerId);
        if (!el) return;

        if (el.childElementCount !== heroes.length) {
            el.innerHTML = '';
            for (const hero of heroes) {
                const row = document.createElement('div');
                row.className = 'team-hero-row';
                row.dataset.heroName = hero.name;
                row.innerHTML = `
                    <div class="team-hero-portrait" data-name="${hero.name}"></div>
                    <div class="team-hero-info">
                        <div class="team-hero-name">${hero.name} <span class="team-hero-lv">Lv.${hero.level}</span></div>
                        <div class="team-hp-bar-wrap">
                            <div class="team-hp-bar"></div>
                        </div>
                        <div class="team-skill-cds">
                            <span class="team-cd team-cd-q" title="Q">Q</span>
                            <span class="team-cd team-cd-r" title="R">R</span>
                        </div>
                    </div>
                `;
                el.appendChild(row);
            }
        }

        const rows = el.querySelectorAll('.team-hero-row');
        heroes.forEach((hero, i) => {
            if (!rows[i]) return;
            const row = rows[i];

            const portrait = row.querySelector('.team-hero-portrait');
            if (portrait && !portrait.style.backgroundImage) {
                this._loadPanelPortrait(hero.name, portrait);
            }

            const lv = row.querySelector('.team-hero-lv');
            if (lv) lv.textContent = `Lv.${hero.level}`;

            const hpBar = row.querySelector('.team-hp-bar');
            if (hpBar) {
                const ratio = hero.maxHp > 0 ? (hero.hp / hero.maxHp) * 100 : 0;
                hpBar.style.width = ratio + '%';
                if (hero.dead) {
                    hpBar.style.background = '#555';
                } else if (ratio < 30) {
                    hpBar.style.background = '#ff4444';
                } else {
                    hpBar.style.background = '#44cc66';
                }
            }

            const cdQ = row.querySelector('.team-cd-q');
            const cdR = row.querySelector('.team-cd-r');
            if (cdQ) {
                if (hero.dead) {
                    cdQ.textContent = '💀';
                    cdQ.classList.add('on-cd');
                } else if (hero.skillQCooldown > 0) {
                    cdQ.textContent = Math.ceil(hero.skillQCooldown / 1000) + 's';
                    cdQ.classList.add('on-cd');
                } else {
                    cdQ.textContent = 'Q';
                    cdQ.classList.remove('on-cd');
                }
            }
            if (cdR) {
                if (hero.dead) {
                    cdR.textContent = '💀';
                    cdR.classList.add('on-cd');
                } else if (hero.skillRCooldown > 0) {
                    cdR.textContent = Math.ceil(hero.skillRCooldown / 1000) + 's';
                    cdR.classList.add('on-cd');
                } else {
                    cdR.textContent = 'R';
                    cdR.classList.remove('on-cd');
                }
            }

            row.classList.toggle('dead', hero.dead);
        });
    }

    update(game) {
        const hero = game.playerHero;
        if (!hero) return;

        this._loadPortrait(hero.name);
        this._updateTeamPanels(game);

        const min = Math.floor(game.gameTime / 60000);
        const sec = Math.floor((game.gameTime % 60000) / 1000);
        document.getElementById('hud-timer').textContent =
            `${String(min).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;

        let blueKills = 0, redKills = 0;
        for (const h of game.heroes) {
            if (h.team === 'blue') blueKills += h.kills;
            else redKills += h.kills;
        }
        document.getElementById('blue-kills').textContent = blueKills;
        document.getElementById('red-kills').textContent = redKills;
        const goldCount = document.getElementById('hud-gold-count');
        if (goldCount) goldCount.textContent = Math.floor(hero.gold || 0);

        if (this.isShopOpen) {
            const shopGold = document.getElementById('shop-gold-count');
            if (shopGold) shopGold.textContent = Math.floor(hero.gold || 0);
        }

        document.getElementById('hud-hero-name').textContent = hero.name;
        document.getElementById('hud-hero-lv').textContent = `Lv.${hero.level}`;

        const hpRatio = hero.maxHp > 0 ? (hero.hp / hero.maxHp) * 100 : 0;
        document.getElementById('hud-hp-bar').style.width = hpRatio + '%';
        document.getElementById('hud-hp-text').textContent =
            `${Math.ceil(hero.hp)} / ${hero.maxHp}`;

        const xpRatio = hero.xpToNext > 0 ? (hero.xp / hero.xpToNext) * 100 : 100;
        document.getElementById('hud-xp-bar').style.width = xpRatio + '%';

        this._updateSkillSlot('skill-q-cd', hero.skillQCooldown, hero.skillQ.cooldown);
        this._updateSkillSlot('skill-r-cd', hero.skillRCooldown, hero.skillR.cooldown);
        this._updateSkillSlot('skill-e-cd', hero.flashCooldown, 60000);

        document.getElementById('skill-q').classList.toggle('active', game.inputState === 'aimQ');
        document.getElementById('skill-r').classList.toggle('active', game.inputState === 'aimR');
        document.getElementById('skill-e').classList.toggle('active', game.inputState === 'flashPending');

        document.getElementById('hud-kda').textContent =
            `${hero.kills}/${hero.deaths}/${hero.assists}`;

        const deathOverlay = document.getElementById('death-overlay');
        if (hero.dead) {
            deathOverlay.classList.remove('hidden');
            document.getElementById('death-timer').textContent =
                `${Math.ceil(hero.reviveTimer / 1000)}s 后复活`;
        } else {
            deathOverlay.classList.add('hidden');
        }

        const hint = document.getElementById('input-hint');
        if (game.inputState === 'flashPending') {
            hint.textContent = '闪现就绪 - 左键点击目标方向 | 右键/ESC 取消';
            hint.classList.remove('hidden');
        } else if (game.inputState === 'aimQ') {
            hint.textContent = 'Q 技能瞄准 - 左键释放 | 右键/ESC 取消';
            hint.classList.remove('hidden');
        } else if (game.inputState === 'aimR') {
            hint.textContent = 'R 大招瞄准 - 左键释放 | 右键/ESC 取消';
            hint.classList.remove('hidden');
        } else {
            hint.classList.add('hidden');
        }
    }

    _updateSkillSlot(cdId, current, max) {
        const el = document.getElementById(cdId);
        if (current > 0) {
            el.textContent = Math.ceil(current / 1000) + 's';
            el.classList.add('on-cd');
        } else {
            el.textContent = '';
            el.classList.remove('on-cd');
        }
    }

    showVictory(winner, isPlayerWin) {
        const overlay = document.getElementById('victory-overlay');
        const text = document.getElementById('victory-text');
        text.textContent = isPlayerWin ? '胜利！' : '失败...';
        text.className = 'victory-text ' + (isPlayerWin ? 'win' : 'lose');
        overlay.classList.remove('hidden');
    }
}
