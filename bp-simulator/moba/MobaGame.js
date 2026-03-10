/**
 * MOBA 游戏主循环 + 状态管理
 */
import { MOBA_CONFIG, MAP_DATA } from './MobaConfig.js';
import { MobaMap } from './MobaMap.js';
import { MobaHero } from './MobaHero.js';
import { MobaMinion, MinionSpawner } from './MobaMinion.js';
import { MobaMonster } from './MobaMonster.js';
import { MobaTower } from './MobaTower.js';
import { MobaCrystal } from './MobaCrystal.js';
import { MobaRenderer } from './MobaRenderer.js';
import { MobaHUD } from './MobaHUD.js';
import { MobaAI } from './MobaAI.js';
import { MobaProjectile } from './MobaProjectile.js';

export class MobaGame {
    constructor(canvas, minimapCanvas, hudContainer) {
        this.canvas = canvas;
        this.renderer = new MobaRenderer(canvas, minimapCanvas);
        this.hud = new MobaHUD(hudContainer);

        this.state = 'lobby';
        this.mode = '1v1';
        this.matchType = 'pve';

        this.map = null;
        this.heroes = [];
        this.towers = [];
        this.crystals = [];
        this.monsters = [];
        this.entities = [];
        this.projectiles = [];
        this.aiControllers = [];
        this.floatingTexts = [];
        this.killFeed = [];
        this.vfxList = [];

        this.minionSpawner = null;
        this.gameTime = 0;
        this.running = false;
        this.lastTime = 0;

        this.playerHero = null;
        this.winner = null;

        this._inputState = 'normal';
        this.showShop = false;

        // Network
        this.networkMode = null; // 'host', 'guest', null
        this.sendFn = null;
        this.remoteHero = null;
        this._syncTimer = 0;
        this._syncInterval = 100;
    }

    addFloatingText(x, y, text, color, size) {
        this.floatingTexts.push({
            x, y: y - 10, text, color: color || '#ff4444',
            size: size || 14, elapsed: 0, duration: 900
        });
    }

    addKillFeedEntry(killer, victim) {
        const entry = {
            killerName: killer.name || '防御塔',
            killerTeam: killer.team || 'neutral',
            victimName: victim.name,
            victimTeam: victim.team,
            time: this.gameTime,
            elapsed: 0
        };
        this.killFeed.push(entry);
        if (this.killFeed.length > 6) this.killFeed.shift();
    }

    addVFX(type, x, y, color, duration, radius) {
        this.vfxList.push({
            type, x, y, color: color || '#fff',
            radius: radius || 30, duration: duration || 400,
            elapsed: 0
        });
    }

    initMatch(mode, matchType, playerCharData, allCharacters) {
        this.mode = mode;
        this.matchType = matchType;
        this.map = new MobaMap(mode);
        this.gameTime = 0;
        this.winner = null;
        this.heroes = [];
        this.towers = [];
        this.crystals = [];
        this.monsters = [];
        this.entities = [];
        this.projectiles = [];
        this.aiControllers = [];
        this.floatingTexts = [];
        this.killFeed = [];
        this.vfxList = [];

        const blueSpawn = MAP_DATA.fountains.blue;
        this.playerHero = new MobaHero(playerCharData, 'blue', blueSpawn.x, blueSpawn.y);
        this.playerHero.isPlayerControlled = true;
        this.heroes.push(this.playerHero);

        const redSpawn = MAP_DATA.fountains.red;
        if (mode === '1v1') {
            const enemyChar = this._pickRandomChar(allCharacters, [playerCharData.name]);
            const enemy = new MobaHero(enemyChar, 'red', redSpawn.x, redSpawn.y);
            this.heroes.push(enemy);
            this.aiControllers.push(new MobaAI(enemy, this));
        } else {
            const usedNames = [playerCharData.name];
            for (let i = 0; i < 2; i++) {
                const allyChar = this._pickRandomChar(allCharacters, usedNames);
                usedNames.push(allyChar.name);
                const laneOffsets = [{ x: -80, y: 80 }, { x: 80, y: -80 }];
                const ally = new MobaHero(allyChar, 'blue', blueSpawn.x + laneOffsets[i].x, blueSpawn.y + laneOffsets[i].y);
                this.heroes.push(ally);
                this.aiControllers.push(new MobaAI(ally, this, ['top', 'bot'][i]));
            }
            for (let i = 0; i < 3; i++) {
                const enemyChar = this._pickRandomChar(allCharacters, usedNames);
                usedNames.push(enemyChar.name);
                const offsets = [{ x: -80, y: 0 }, { x: 0, y: -80 }, { x: 80, y: 80 }];
                const enemy = new MobaHero(enemyChar, 'red', redSpawn.x + offsets[i].x, redSpawn.y + offsets[i].y);
                this.heroes.push(enemy);
                this.aiControllers.push(new MobaAI(enemy, this, ['top', 'mid', 'bot'][i]));
            }
        }

        for (const team of ['blue', 'red']) {
            const towerDataList = this.map.getTowersForTeam(team);
            for (const td of towerDataList) {
                this.towers.push(new MobaTower(td));
            }
        }

        this.crystals.push(new MobaCrystal('blue'));
        this.crystals.push(new MobaCrystal('red'));

        for (const camp of this.map.getJungleCamps()) {
            const count = camp.count || 1;
            for (let i = 0; i < count; i++) {
                const offset = { x: (i - (count - 1) / 2) * 40, y: 0 };
                this.monsters.push(new MobaMonster(
                    { ...camp, x: camp.x + offset.x, y: camp.y + offset.y },
                    camp.type
                ));
            }
        }

        for (const bossData of this.map.getBosses()) {
            this.monsters.push(new MobaMonster(bossData, bossData.type));
        }

        this.minionSpawner = new MinionSpawner(mode);

        this.state = 'playing';
        this.renderer.resize();
    }

    initPvPMatch(setup, isHost) {
        const { mode, heroData } = setup;
        this.mode = mode;
        this.matchType = 'pvp';
        this.map = new MobaMap(mode);
        this.gameTime = 0;
        this.winner = null;
        this.heroes = [];
        this.towers = [];
        this.crystals = [];
        this.monsters = [];
        this.entities = [];
        this.projectiles = [];
        this.aiControllers = [];
        this.floatingTexts = [];
        this.killFeed = [];
        this.vfxList = [];

        const blueSpawn = MAP_DATA.fountains.blue;
        const redSpawn = MAP_DATA.fountains.red;

        // heroData[0] = host hero (blue), heroData[1] = guest hero (red)
        const hostHero = new MobaHero(heroData[0], 'blue', blueSpawn.x, blueSpawn.y);
        const guestHero = new MobaHero(heroData[1], 'red', redSpawn.x, redSpawn.y);

        if (isHost) {
            hostHero.isPlayerControlled = true;
            guestHero.isNetworkControlled = true;
            this.playerHero = hostHero;
            this.remoteHero = guestHero;
        } else {
            guestHero.isPlayerControlled = true;
            this.playerHero = guestHero;
            this.remoteHero = null;
        }

        this.heroes.push(hostHero);
        this.heroes.push(guestHero);

        if (mode === '3v3') {
            const laneOffsets = [{ x: -80, y: 80 }, { x: 80, y: -80 }];
            // heroData[2..3] = blue AI allies
            for (let i = 0; i < 2; i++) {
                const ally = new MobaHero(heroData[2 + i], 'blue',
                    blueSpawn.x + laneOffsets[i].x, blueSpawn.y + laneOffsets[i].y);
                this.heroes.push(ally);
                if (isHost) {
                    this.aiControllers.push(new MobaAI(ally, this, ['top', 'bot'][i]));
                }
            }
            // heroData[4..5] = red AI allies
            const redOffsets = [{ x: -80, y: 0 }, { x: 80, y: 80 }];
            for (let i = 0; i < 2; i++) {
                const enemy = new MobaHero(heroData[4 + i], 'red',
                    redSpawn.x + redOffsets[i].x, redSpawn.y + redOffsets[i].y);
                this.heroes.push(enemy);
                if (isHost) {
                    this.aiControllers.push(new MobaAI(enemy, this, ['top', 'bot'][i]));
                }
            }
        }

        for (const team of ['blue', 'red']) {
            const towerDataList = this.map.getTowersForTeam(team);
            for (const td of towerDataList) {
                this.towers.push(new MobaTower(td));
            }
        }

        this.crystals.push(new MobaCrystal('blue'));
        this.crystals.push(new MobaCrystal('red'));

        for (const camp of this.map.getJungleCamps()) {
            const count = camp.count || 1;
            for (let i = 0; i < count; i++) {
                const offset = { x: (i - (count - 1) / 2) * 40, y: 0 };
                this.monsters.push(new MobaMonster(
                    { ...camp, x: camp.x + offset.x, y: camp.y + offset.y },
                    camp.type
                ));
            }
        }

        for (const bossData of this.map.getBosses()) {
            this.monsters.push(new MobaMonster(bossData, bossData.type));
        }

        if (isHost) {
            this.minionSpawner = new MinionSpawner(mode);
        } else {
            this.minionSpawner = { update() {} };
        }

        this.state = 'playing';
        this.renderer.resize();
    }

    setupNetwork(mode, sendFn) {
        this.networkMode = mode;
        this.sendFn = sendFn;
    }

    serializeState() {
        return {
            gameTime: this.gameTime,
            state: this.state,
            winner: this.winner,
            heroes: this.heroes.map(h => ({
                x: h.x, y: h.y, hp: h.hp, maxHp: h.maxHp,
                level: h.level, xp: h.xp, xpToNext: h.xpToNext,
                dead: h.dead, alive: h.alive,
                skillQCooldown: h.skillQCooldown,
                skillRCooldown: h.skillRCooldown,
                flashCooldown: h.flashCooldown,
                gold: h.gold,
                kills: h.kills, deaths: h.deaths, assists: h.assists,
                reviveTimer: h.reviveTimer,
                atk: h.atk, def: h.def,
                moveTarget: h.moveTarget,
                buffs: h.buffs.map(b => ({ type: b.type, value: b.value, remaining: b.remaining })),
                inventory: h.inventory,
                passiveState: { shieldHp: h.passiveState?.shieldHp || 0 }
            })),
            towers: this.towers.map(t => ({
                hp: t.hp, maxHp: t.maxHp, alive: t.alive
            })),
            crystals: this.crystals.map(c => ({
                hp: c.hp, maxHp: c.maxHp, alive: c.alive
            })),
            monsters: this.monsters.map(m => ({
                x: m.x, y: m.y, hp: m.hp, maxHp: m.maxHp, alive: m.alive,
                respawnTimer: m.respawnTimer
            })),
            entities: this.entities.map(e => ({
                x: e.x, y: e.y, hp: e.hp, maxHp: e.maxHp,
                alive: e.alive, team: e.team, radius: e.radius,
                minionType: e.minionType
            })),
            projectiles: this.projectiles.map(p => ({
                x: p.x, y: p.y, radius: p.radius,
                alive: p.alive, team: p.team, color: p.color
            })),
            killFeed: this.killFeed,
            floatingTexts: this.floatingTexts,
            vfxList: this.vfxList
        };
    }

    applySnapshot(snap) {
        if (this.networkMode !== 'guest') return;

        this.gameTime = snap.gameTime;

        for (let i = 0; i < this.heroes.length && i < snap.heroes.length; i++) {
            const h = this.heroes[i];
            const s = snap.heroes[i];
            if (h === this.playerHero) {
                h.hp = s.hp; h.maxHp = s.maxHp;
                h.level = s.level; h.xp = s.xp; h.xpToNext = s.xpToNext;
                h.dead = s.dead; h.alive = s.alive;
                h.skillQCooldown = s.skillQCooldown;
                h.skillRCooldown = s.skillRCooldown;
                h.flashCooldown = s.flashCooldown;
                h.gold = s.gold;
                h.kills = s.kills; h.deaths = s.deaths; h.assists = s.assists;
                h.reviveTimer = s.reviveTimer;
                h.atk = s.atk; h.def = s.def;
                h.buffs = s.buffs || [];
                h.inventory = s.inventory || [];
                if (s.passiveState) h.passiveState = { ...h.passiveState, ...s.passiveState };
                // Snap position from server to correct prediction drift
                h.x = s.x; h.y = s.y;
            } else {
                h.x = s.x; h.y = s.y;
                h.hp = s.hp; h.maxHp = s.maxHp;
                h.level = s.level; h.xp = s.xp; h.xpToNext = s.xpToNext;
                h.dead = s.dead; h.alive = s.alive;
                h.skillQCooldown = s.skillQCooldown;
                h.skillRCooldown = s.skillRCooldown;
                h.flashCooldown = s.flashCooldown;
                h.gold = s.gold;
                h.kills = s.kills; h.deaths = s.deaths; h.assists = s.assists;
                h.reviveTimer = s.reviveTimer;
                h.atk = s.atk; h.def = s.def;
                h.moveTarget = s.moveTarget;
                h.buffs = s.buffs || [];
                h.inventory = s.inventory || [];
                if (s.passiveState) h.passiveState = { ...h.passiveState, ...s.passiveState };
            }
        }

        for (let i = 0; i < this.towers.length && i < snap.towers.length; i++) {
            this.towers[i].hp = snap.towers[i].hp;
            this.towers[i].maxHp = snap.towers[i].maxHp;
            this.towers[i].alive = snap.towers[i].alive;
        }

        for (let i = 0; i < this.crystals.length && i < snap.crystals.length; i++) {
            this.crystals[i].hp = snap.crystals[i].hp;
            this.crystals[i].maxHp = snap.crystals[i].maxHp;
            this.crystals[i].alive = snap.crystals[i].alive;
        }

        for (let i = 0; i < this.monsters.length && i < snap.monsters.length; i++) {
            const m = this.monsters[i];
            const sm = snap.monsters[i];
            m.x = sm.x; m.y = sm.y;
            m.hp = sm.hp; m.maxHp = sm.maxHp;
            m.alive = sm.alive;
        }

        this.entities = (snap.entities || []).map(e => ({
            x: e.x, y: e.y, hp: e.hp, maxHp: e.maxHp,
            alive: e.alive, team: e.team, radius: e.radius,
            minionType: e.minionType,
            distanceTo(other) {
                return Math.sqrt((this.x - other.x) ** 2 + (this.y - other.y) ** 2);
            }
        }));

        this.projectiles = (snap.projectiles || []).map(p => ({
            x: p.x, y: p.y, radius: p.radius,
            alive: p.alive, team: p.team, color: p.color
        }));

        this.killFeed = snap.killFeed || [];
        this.floatingTexts = snap.floatingTexts || [];
        this.vfxList = snap.vfxList || [];

        if (snap.state === 'victory' && this.state !== 'victory') {
            this.winner = snap.winner;
            this.state = 'victory';
            this.hud.showVictory(snap.winner, snap.winner === this.playerHero.team);
        }
    }

    applyRemoteInput(data) {
        if (this.networkMode !== 'host' || !this.remoteHero) return;
        const hero = this.remoteHero;

        switch (data.type) {
            case 'keys':
                hero.keysDown = data.keys || {};
                break;
            case 'mouse':
                if (hero.dead) break;
                if (data.button === 2) {
                    hero.moveTarget = { x: data.wx, y: data.wy };
                    hero.targetEntity = null;
                } else if (data.button === 0) {
                    const target = this._findClickTargetForTeam(hero.team, data.wx, data.wy);
                    if (target) {
                        hero.targetEntity = target;
                        hero.moveTarget = null;
                        const result = hero.performAutoAttack(target, this);
                        if (result && result.damage > 0) {
                            this.addFloatingText(target.x, target.y - target.radius, `-${result.damage}`, '#fff', 13);
                            this.addVFX('autoAttack', target.x, target.y, '#fff', 250, 15);
                        }
                    }
                }
                break;
            case 'skillQ':
                if (!hero.dead && hero.canUseSkillQ()) {
                    const hits = hero.useSkillQ(data.wx, data.wy, this);
                    this.addVFX('skillQ', data.wx, data.wy, '#4dc8ff', 500, hero.skillQ.range * 0.6);
                    for (const h of hits) {
                        this.addFloatingText(h.target.x, h.target.y - h.target.radius, `-${h.damage}`, '#4dc8ff', 16);
                    }
                }
                break;
            case 'skillR':
                if (!hero.dead && hero.canUseSkillR()) {
                    const hits = hero.useSkillR(data.wx, data.wy, this);
                    this.addVFX('skillR', data.wx, data.wy, '#ff66ff', 700, hero.skillR.range * 0.7);
                    for (const h of hits) {
                        this.addFloatingText(h.target.x, h.target.y - h.target.radius, `-${h.damage}`, '#ff66ff', 18);
                    }
                }
                break;
            case 'flash':
                if (!hero.dead) hero.useFlash(data.wx, data.wy);
                break;
            case 'buy':
                hero.buyItem(data.item);
                break;
            case 'sell':
                hero.sellItem(data.index);
                break;
        }
    }

    _findClickTargetForTeam(heroTeam, wx, wy) {
        const enemyTeam = heroTeam === 'blue' ? 'red' : 'blue';
        let best = null;
        let bestDist = 80;

        const check = (entity) => {
            if (!entity.alive) return;
            if (entity.team !== enemyTeam && entity.team !== 'neutral') return;
            const dist = Math.sqrt((entity.x - wx) ** 2 + (entity.y - wy) ** 2);
            if (dist < bestDist) { bestDist = dist; best = entity; }
        };

        for (const h of this.heroes) check(h);
        for (const e of this.entities) check(e);
        for (const m of this.monsters) check(m);
        for (const t of this.towers) check(t);
        for (const c of this.crystals) check(c);
        return best;
    }

    _predictMovement(dt) {
        const hero = this.playerHero;
        if (!hero || hero.dead) return;

        const k = hero.keysDown;
        let dx = 0, dy = 0;
        if (k['w'] || k['W'] || k['ArrowUp']) dy -= 1;
        if (k['s'] || k['S'] || k['ArrowDown']) dy += 1;
        if (k['a'] || k['A'] || k['ArrowLeft']) dx -= 1;
        if (k['d'] || k['D'] || k['ArrowRight']) dx += 1;

        if (dx !== 0 || dy !== 0) {
            const len = Math.sqrt(dx * dx + dy * dy);
            let spd = hero.speed;
            if (hero.slowed > 0) spd *= (1 - hero.slowed);
            const speedBuff = hero.buffs.find(b => b.type === 'speed');
            if (speedBuff) spd *= (1 + speedBuff.value);
            hero.x += (dx / len) * spd * dt / 1000;
            hero.y += (dy / len) * spd * dt / 1000;
            hero.clampToMap(MOBA_CONFIG.MAP_WIDTH, MOBA_CONFIG.MAP_HEIGHT);
        }

        this.floatingTexts = this.floatingTexts.filter(ft => {
            ft.elapsed += dt;
            return ft.elapsed < ft.duration;
        });
        this.vfxList = this.vfxList.filter(v => {
            v.elapsed += dt;
            return v.elapsed < v.duration;
        });
        for (const entry of this.killFeed) entry.elapsed += dt;
        this.killFeed = this.killFeed.filter(e => e.elapsed < 6000);
    }

    _pickRandomChar(allChars, usedNames) {
        const pool = allChars.filter(c => !usedNames.includes(c.name));
        return pool[Math.floor(Math.random() * pool.length)] || allChars[0];
    }

    start() {
        this.running = true;
        this.lastTime = performance.now();
        this._loop();
    }

    stop() { this.running = false; }

    _loop() {
        if (!this.running) return;
        const now = performance.now();
        const dt = Math.min(now - this.lastTime, 100);
        this.lastTime = now;

        if (this.state === 'playing') {
            if (this.networkMode === 'guest') {
                this._predictMovement(dt);
            } else {
                this.gameTime += dt;
                this._update(dt);
            }

            if (!this.playerHero.dead) {
                this._freeCam = false;
                this.map.camera.follow(this.playerHero);
            } else {
                this._handleDeadCamera(dt);
            }

            if (this.networkMode === 'host' && this.sendFn) {
                this._syncTimer += dt;
                if (this._syncTimer >= this._syncInterval) {
                    this._syncTimer = 0;
                    this.sendFn({ type: 'snapshot', data: this.serializeState() });
                }
            }
        }

        this.renderer.render(this);
        if (this.state === 'playing') {
            this.hud.update(this);
        }

        requestAnimationFrame(() => this._loop());
    }

    _update(dt) {
        for (const hero of this.heroes) {
            hero.update(dt, this);
        }

        // Safety: catch heroes killed without die() being called
        for (const hero of this.heroes) {
            if (!hero.alive && !hero.dead) {
                hero.die(this, this._findLastAttacker(hero));
            }
        }

        // Tower collision: push heroes away from towers
        for (const tower of this.towers) {
            if (!tower.alive) continue;
            for (const hero of this.heroes) {
                if (hero.dead || !hero.alive) continue;
                const dist = hero.distanceTo(tower);
                const minDist = hero.radius + tower.radius;
                if (dist < minDist && dist > 0) {
                    const pushDx = (hero.x - tower.x) / dist;
                    const pushDy = (hero.y - tower.y) / dist;
                    hero.x = tower.x + pushDx * minDist;
                    hero.y = tower.y + pushDy * minDist;
                }
            }
        }

        // Crystal collision: push heroes away (minions exempt so they can attack)
        for (const crystal of this.crystals) {
            if (!crystal.alive) continue;
            const collisionRadius = crystal.radius * 1.8;
            for (const hero of this.heroes) {
                if (hero.dead || !hero.alive) continue;
                const dx = hero.x - crystal.x;
                const dy = hero.y - crystal.y;
                const dist = Math.sqrt(dx * dx + dy * dy);
                const minDist = hero.radius + collisionRadius;
                if (dist < minDist && dist > 0) {
                    hero.x = crystal.x + (dx / dist) * minDist;
                    hero.y = crystal.y + (dy / dist) * minDist;
                }
            }
        }

        for (const tower of this.towers) {
            tower.update(dt, this);
        }

        for (const crystal of this.crystals) {
            crystal.update(dt, this);
            if (!crystal.alive) {
                this.winner = crystal.team === 'blue' ? 'red' : 'blue';
                this.state = 'victory';
                this.hud.showVictory(this.winner, this.winner === this.playerHero.team);
                return;
            }
        }

        for (const m of this.monsters) {
            m.update(dt, this);
        }

        for (const e of this.entities) {
            e.update(dt, this);
        }
        this.entities = this.entities.filter(e => e.alive);

        for (const p of this.projectiles) {
            p.update(dt);
            if (!p.alive) continue;
            const enemies = this.getEntitiesInRange(p.x, p.y, p.radius + 30, p.team === 'blue' ? 'red' : 'blue');
            for (const e of enemies) {
                if (p.collidesWith(e)) {
                    const dmg = e.takeDamage(p.damage);
                    if (dmg > 0) this.addFloatingText(e.x, e.y - e.radius, `-${dmg}`, '#ffaa00');
                    if (!e.alive && e.die) e.die(this);
                    p.alive = false;
                    break;
                }
            }
        }
        this.projectiles = this.projectiles.filter(p => p.alive);

        this.minionSpawner.update(dt, this);

        for (const ai of this.aiControllers) {
            ai.update(dt, this);
        }

        // Auto-attack for player
        if (this.playerHero.alive && this.playerHero.targetEntity) {
            const target = this.playerHero.targetEntity;
            if (target.alive && this.playerHero.isInRange(target, this.playerHero.attackRange)) {
                const result = this.playerHero.performAutoAttack(target, this);
                if (result && result.damage > 0) {
                    this.addFloatingText(target.x, target.y - target.radius, `-${result.damage}`, '#fff', 13);
                    this.addVFX('autoAttack', target.x, target.y, '#fff', 250, 15);
                }
            } else if (!target.alive) {
                this.playerHero.targetEntity = null;
            }
        }

        // Auto-attack for remote hero (PvP host)
        if (this.remoteHero && this.remoteHero.alive && this.remoteHero.targetEntity) {
            const target = this.remoteHero.targetEntity;
            if (target.alive && this.remoteHero.isInRange(target, this.remoteHero.attackRange)) {
                const result = this.remoteHero.performAutoAttack(target, this);
                if (result && result.damage > 0) {
                    this.addFloatingText(target.x, target.y - target.radius, `-${result.damage}`, '#fff', 13);
                    this.addVFX('autoAttack', target.x, target.y, '#fff', 250, 15);
                }
            } else if (!target.alive) {
                this.remoteHero.targetEntity = null;
            }
        }

        // Update floating texts
        this.floatingTexts = this.floatingTexts.filter(ft => {
            ft.elapsed += dt;
            return ft.elapsed < ft.duration;
        });

        // Update VFX
        this.vfxList = this.vfxList.filter(v => {
            v.elapsed += dt;
            return v.elapsed < v.duration;
        });

        // Update kill feed timers
        for (const entry of this.killFeed) {
            entry.elapsed += dt;
        }
        this.killFeed = this.killFeed.filter(e => e.elapsed < 6000);
    }

    _findLastAttacker(hero) {
        if (!hero.damageLog || hero.damageLog.length === 0) return null;
        const last = hero.damageLog[hero.damageLog.length - 1];
        return last?.from || null;
    }

    // ── Query helpers ──

    addEntity(entity) { this.entities.push(entity); }

    getHeroes(team) {
        return this.heroes.filter(h => h.team === team && h.alive);
    }

    getTowersForTeam(team) {
        return this.towers.filter(t => t.team === team);
    }

    isUnderEnemyTower(hero) {
        const enemyTeam = hero.team === 'blue' ? 'red' : 'blue';
        for (const t of this.towers) {
            if (t.team === enemyTeam && t.alive) {
                const dist = Math.sqrt((hero.x - t.x) ** 2 + (hero.y - t.y) ** 2);
                if (dist <= t.range) return true;
            }
        }
        return false;
    }

    hasAllyMinionsNearTower(hero, tower) {
        for (const e of this.entities) {
            if (e.team === hero.team && e.alive && e.minionType !== undefined) {
                const dist = Math.sqrt((e.x - tower.x) ** 2 + (e.y - tower.y) ** 2);
                if (dist <= tower.range) return true;
            }
        }
        return false;
    }

    getEnemiesInRange(team, x, y, range) {
        const enemyTeam = team === 'blue' ? 'red' : 'blue';
        const result = [];
        for (const h of this.heroes) {
            if (h.team === enemyTeam && h.alive) {
                const dist = Math.sqrt((h.x - x) ** 2 + (h.y - y) ** 2);
                if (dist <= range + h.radius) result.push(h);
            }
        }
        for (const e of this.entities) {
            if (e.team === enemyTeam && e.alive) {
                const dist = Math.sqrt((e.x - x) ** 2 + (e.y - y) ** 2);
                if (dist <= range + e.radius) result.push(e);
            }
        }
        for (const m of this.monsters) {
            if (m.alive) {
                const dist = Math.sqrt((m.x - x) ** 2 + (m.y - y) ** 2);
                if (dist <= range + m.radius) result.push(m);
            }
        }
        for (const t of this.towers) {
            if (t.team === enemyTeam && t.alive) {
                const dist = Math.sqrt((t.x - x) ** 2 + (t.y - y) ** 2);
                if (dist <= range + t.radius) result.push(t);
            }
        }
        for (const c of this.crystals) {
            if (c.team === enemyTeam && c.alive) {
                const dist = Math.sqrt((c.x - x) ** 2 + (c.y - y) ** 2);
                if (dist <= range + c.radius) result.push(c);
            }
        }
        return result;
    }

    getEntitiesInRange(x, y, range, team) {
        const result = [];
        for (const h of this.heroes) {
            if (h.team === team && h.alive) {
                const dist = Math.sqrt((h.x - x) ** 2 + (h.y - y) ** 2);
                if (dist <= range + h.radius) result.push(h);
            }
        }
        for (const e of this.entities) {
            if (e.team === team && e.alive) {
                const dist = Math.sqrt((e.x - x) ** 2 + (e.y - y) ** 2);
                if (dist <= range + e.radius) result.push(e);
            }
        }
        return result;
    }

    getNearestEnemy(entity, range) {
        const enemyTeam = entity.team === 'blue' ? 'red' : 'blue';
        let nearest = null;
        let minDist = range + 100;

        const check = (target) => {
            if (!target.alive || target === entity) return;
            if (target.team !== enemyTeam && target.team !== 'neutral') return;
            const dist = entity.distanceTo(target);
            if (dist < minDist) { minDist = dist; nearest = target; }
        };

        for (const h of this.heroes) check(h);
        for (const e of this.entities) check(e);
        for (const t of this.towers) check(t);
        return nearest;
    }

    getNearestHeroInRange(x, y, range) {
        let nearest = null;
        let minDist = range;
        for (const h of this.heroes) {
            if (!h.alive) continue;
            const dist = Math.sqrt((h.x - x) ** 2 + (h.y - y) ** 2);
            if (dist < minDist) { minDist = dist; nearest = h; }
        }
        return nearest;
    }

    distributeAssistGold(deadHero, killer) {
        const now = this.gameTime;
        const gold = MOBA_CONFIG.GOLD_HERO_KILL_BASE + MOBA_CONFIG.GOLD_HERO_KILL_PER_LEVEL * deadHero.level;
        const assistGold = Math.floor(gold * MOBA_CONFIG.GOLD_ASSIST_RATIO);

        if (!deadHero.damageLog) return;
        const assistors = new Set();
        for (const entry of deadHero.damageLog) {
            if (entry.from !== killer && entry.from.team === killer.team && now - entry.time < MOBA_CONFIG.XP_ASSIST_WINDOW) {
                assistors.add(entry.from);
            }
        }
        for (const a of assistors) {
            a.addGold(assistGold);
        }
    }

    distributeAssistXP(deadHero, killer) {
        const now = this.gameTime;
        const xp = MOBA_CONFIG.XP_HERO_KILL_BASE + MOBA_CONFIG.XP_HERO_KILL_PER_LEVEL * deadHero.level;
        const assistXp = Math.floor(xp * MOBA_CONFIG.XP_ASSIST_RATIO);

        if (!deadHero.damageLog) return;
        const assistors = new Set();
        for (const entry of deadHero.damageLog) {
            if (entry.from !== killer && entry.from.team === killer.team && now - entry.time < MOBA_CONFIG.XP_ASSIST_WINDOW) {
                assistors.add(entry.from);
            }
        }
        for (const a of assistors) {
            a.addXp(assistXp);
            a.assists++;
        }
        deadHero.damageLog = [];
    }

    // ── Input handling ──

    handleKeyDown(key) {
        if (!this.playerHero || this.state !== 'playing') return;
        // Allow WASD camera panning when dead
        if (this.playerHero.dead) {
            this.playerHero.keysDown[key] = true;
            return;
        }
        this.playerHero.keysDown[key] = true;

        if (key === 'q' || key === 'Q') {
            if (this.playerHero.canUseSkillQ()) {
                this._inputState = 'aimQ';
            }
        }
        if (key === 'r' || key === 'R') {
            if (this.playerHero.canUseSkillR()) {
                this._inputState = 'aimR';
            }
        }
        if (key === 'e' || key === 'E') {
            if (this.playerHero.canFlash()) {
                this._inputState = 'flashPending';
                this.playerHero.flashPending = true;
            }
        }
        if (key === 'b' || key === 'B') {
            this.hud.toggleShop(this);
        }
        if (key === 'Escape') {
            this._inputState = 'normal';
            this.playerHero.flashPending = false;
            this.playerHero.aimingSkill = null;
        }
    }

    handleKeyUp(key) {
        if (!this.playerHero) return;
        delete this.playerHero.keysDown[key];
    }

    handleMouseDown(button, worldX, worldY) {
        if (!this.playerHero || this.state !== 'playing' || this.playerHero.dead) return;

        if (button === 2) {
            if (this._inputState === 'flashPending' || this._inputState === 'aimQ' || this._inputState === 'aimR') {
                this._inputState = 'normal';
                this.playerHero.flashPending = false;
                this.playerHero.aimingSkill = null;
                return;
            }
            this.playerHero.moveTarget = { x: worldX, y: worldY };
            this.playerHero.targetEntity = null;
            return;
        }

        if (button === 0) {
            if (this._inputState === 'flashPending') {
                this.playerHero.useFlash(worldX, worldY);
                this._inputState = 'normal';
                return;
            }
            if (this._inputState === 'aimQ') {
                const hits = this.playerHero.useSkillQ(worldX, worldY, this);
                this.addVFX('skillQ', worldX, worldY, '#4dc8ff', 500, this.playerHero.skillQ.range * 0.6);
                for (const h of hits) {
                    this.addFloatingText(h.target.x, h.target.y - h.target.radius, `-${h.damage}`, '#4dc8ff', 16);
                }
                this._inputState = 'normal';
                this.playerHero.aimingSkill = null;
                return;
            }
            if (this._inputState === 'aimR') {
                const hits = this.playerHero.useSkillR(worldX, worldY, this);
                this.addVFX('skillR', worldX, worldY, '#ff66ff', 700, this.playerHero.skillR.range * 0.7);
                for (const h of hits) {
                    this.addFloatingText(h.target.x, h.target.y - h.target.radius, `-${h.damage}`, '#ff66ff', 18);
                }
                this._inputState = 'normal';
                this.playerHero.aimingSkill = null;
                return;
            }

            const clickTarget = this._findClickTarget(worldX, worldY);
            if (clickTarget) {
                this.playerHero.targetEntity = clickTarget;
                this.playerHero.moveTarget = null;
                const result = this.playerHero.performAutoAttack(clickTarget, this);
                if (result && result.damage > 0) {
                    this.addFloatingText(clickTarget.x, clickTarget.y - clickTarget.radius, `-${result.damage}`, '#fff', 13);
                    this.addVFX('autoAttack', clickTarget.x, clickTarget.y, '#fff', 250, 15);
                }
            }
        }
    }

    _findClickTarget(wx, wy) {
        const enemyTeam = this.playerHero.team === 'blue' ? 'red' : 'blue';
        let best = null;
        let bestDist = 80;

        const check = (entity) => {
            if (!entity.alive) return;
            if (entity.team !== enemyTeam && entity.team !== 'neutral') return;
            const dist = Math.sqrt((entity.x - wx) ** 2 + (entity.y - wy) ** 2);
            if (dist < bestDist) { bestDist = dist; best = entity; }
        };

        for (const h of this.heroes) check(h);
        for (const e of this.entities) check(e);
        for (const m of this.monsters) check(m);
        for (const t of this.towers) check(t);
        for (const c of this.crystals) check(c);
        return best;
    }

    _handleDeadCamera(dt) {
        const cam = this.map.camera;
        const speed = 600 * (dt / 1000);
        const hero = this.playerHero;

        if (!this._freeCam) {
            cam.x = hero.x - cam.w / 2;
            cam.y = hero.y - cam.h / 2;
            this._freeCam = true;
        }

        if (hero.keysDown['w'] || hero.keysDown['W']) cam.y -= speed;
        if (hero.keysDown['s'] || hero.keysDown['S']) cam.y += speed;
        if (hero.keysDown['a'] || hero.keysDown['A']) cam.x -= speed;
        if (hero.keysDown['d'] || hero.keysDown['D']) cam.x += speed;

        cam.x = Math.max(0, Math.min(MOBA_CONFIG.MAP_WIDTH - cam.w, cam.x));
        cam.y = Math.max(0, Math.min(MOBA_CONFIG.MAP_HEIGHT - cam.h, cam.y));
    }

    get inputState() { return this._inputState; }
}
