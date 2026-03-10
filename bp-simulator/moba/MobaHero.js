/**
 * MOBA 英雄类
 */
import { MobaEntity } from './MobaEntity.js';
import { MOBA_CONFIG, PASSIVE_DEFS } from './MobaConfig.js';
import { MobaEngine } from './MobaEngine.js';

export class MobaHero extends MobaEntity {
    constructor(charData, team, spawnX, spawnY) {
        const baseStats = charData.stats;
        const lv1 = MOBA_CONFIG.getStatsAtLevel(baseStats, 1);
        super({
            x: spawnX, y: spawnY,
            radius: MOBA_CONFIG.HERO_RADIUS,
            team,
            maxHp: lv1.hp, atk: lv1.atk, def: lv1.def
        });

        this.name = charData.name;
        this.element = charData.element;
        this.weapon = charData.weapon || '';
        this.baseStats = baseStats;
        this.charData = charData;

        this.level = 1;
        this.xp = 0;
        this.xpToNext = MOBA_CONFIG.LEVEL_XP[0];

        this.spawnX = spawnX;
        this.spawnY = spawnY;
        this.speed = MOBA_CONFIG.WEAPON_SPEED[this.weapon] || MOBA_CONFIG.DEFAULT_MOVE_SPEED;

        this.isFiveStar = MobaEngine.isFiveStar(this.name);
        this.isHpScaler = MobaEngine.isHpScaler(this.name);
        this.attackRange = MOBA_CONFIG.WEAPON_RANGE[this.weapon] || MOBA_CONFIG.DEFAULT_ATTACK_RANGE;

        this.moveTarget = null; // { x, y }
        this.isPlayerControlled = false;
        this.isNetworkControlled = false;
        this.keysDown = {};

        // Skills
        const skills = charData.skills || {};
        this.skillQ = this._extractSkill(skills['共鸣技能'], 'skill');
        this.skillR = this._extractSkill(skills['共鸣解放'], 'ultimate');
        this.autoMultiplier = this._extractMultiplier(skills['常态攻击']) * MOBA_CONFIG.SKILL_ADAPTATION.autoAttack.multiplierScale;

        this.skillQCooldown = 0;
        this.skillRCooldown = 0;
        this.flashCooldown = 0;
        this.attackInterval = MOBA_CONFIG.SKILL_ADAPTATION.autoAttack.interval;

        // Passive
        this.passiveDef = PASSIVE_DEFS[this.name] || null;
        this.passiveState = {};

        // Combat tracking
        this.kills = 0;
        this.deaths = 0;
        this.assists = 0;
        this.lastCombatTime = 0;
        this.lastAttackTarget = null;
        this.consecutiveHitsOnSame = 0;
        this.damageLog = []; // { from, time }

        this.reviveTimer = 0;
        this.dead = false;

        // Flash pending state
        this.flashPending = false;

        // Skill aim state
        this.aimingSkill = null; // 'Q' or 'R' or null

        // Economy & Items
        this.gold = MOBA_CONFIG.INITIAL_GOLD || 0;
        this.inventory = []; // Array of { name, tier, stats, icon }
        this.totalStatsBonus = { hp: 0, atk: 0, skillDmg: 0, ultDmg: 0, def: 0 };
    }

    _extractMultiplier(skillData) {
        if (!skillData) return 0.4;
        const mults = skillData.lv10_multipliers;
        if (!mults || (Array.isArray(mults) && mults.length === 0)) return 0.4;
        let total = 0;
        if (Array.isArray(mults)) {
            total = mults.reduce((s, item) => s + (typeof item === 'object' ? (item.value || 0) : (typeof item === 'number' ? item : 0)), 0);
        } else if (typeof mults === 'number') {
            total = mults;
        }
        return Math.min(total, 800) / 100;
    }

    _extractSkill(skillData, type) {
        const adapt = MOBA_CONFIG.SKILL_ADAPTATION[type];
        const mult = this._extractMultiplier(skillData) * adapt.multiplierScale;
        return {
            multiplier: mult,
            cooldown: adapt.baseCooldown,
            range: adapt.range,
            name: skillData?.name || (type === 'skill' ? '共鸣技能' : '共鸣解放')
        };
    }

    addXp(amount) {
        if (this.level >= MOBA_CONFIG.MAX_LEVEL) return;
        this.xp += amount;
        while (this.level < MOBA_CONFIG.MAX_LEVEL && this.xp >= this.xpToNext) {
            this.xp -= this.xpToNext;
            this.level++;
            if (this.level < MOBA_CONFIG.MAX_LEVEL) {
                this.xpToNext = MOBA_CONFIG.LEVEL_XP[this.level - 1];
            }
            this._onLevelUp();
        }
        if (this.level >= MOBA_CONFIG.MAX_LEVEL) this.xp = 0;
    }

    _onLevelUp() {
        const stats = MOBA_CONFIG.getStatsAtLevel(this.baseStats, this.level);
        const hpRatio = this.hp / this.maxHp;
        this.maxHp = stats.hp;
        this.hp = Math.floor(this.maxHp * hpRatio);
        this.atk = stats.atk;
        this.def = stats.def;
    }

    canUseSkillQ() {
        return this.skillQCooldown <= 0 && this.silenced <= 0 && this.stunned <= 0 && this.alive;
    }

    canUseSkillR() {
        return this.skillRCooldown <= 0 && this.silenced <= 0 && this.stunned <= 0 && this.alive;
    }

    canFlash() {
        return this.flashCooldown <= 0 && this.stunned <= 0 && this.alive;
    }

    useSkillQ(targetX, targetY, game) {
        if (!this.canUseSkillQ()) return [];
        this.skillQCooldown = this.skillQ.cooldown * this._getCDR();
        this.lastCombatTime = game.gameTime;
        return this._dealSkillDamage(targetX, targetY, this.skillQ, game, 'Q');
    }

    useSkillR(targetX, targetY, game) {
        if (!this.canUseSkillR()) return [];
        this.skillRCooldown = this.skillR.cooldown * this._getCDR();
        this.lastCombatTime = game.gameTime;
        return this._dealSkillDamage(targetX, targetY, this.skillR, game, 'R');
    }

    useFlash(targetX, targetY) {
        if (!this.canFlash()) return false;
        const dx = targetX - this.x;
        const dy = targetY - this.y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist < 1) return false;

        const flashDist = MOBA_CONFIG.FLASH_DISTANCE;
        this.x += (dx / dist) * flashDist;
        this.y += (dy / dist) * flashDist;
        this.clampToMap(MOBA_CONFIG.MAP_WIDTH, MOBA_CONFIG.MAP_HEIGHT);
        this.flashCooldown = MOBA_CONFIG.FLASH_COOLDOWN;
        this.flashPending = false;
        return true;
    }

    _getCDR() {
        let cdr = 1.0;
        const blueBuff = this.buffs.find(b => b.type === 'blueBuff');
        if (blueBuff) cdr *= (1 - MOBA_CONFIG.BUFFS.blue.cdrPercent);
        if (this.passiveDef?.type === 'dayNight' && this.passiveState.dayCDR) {
            cdr *= (1 - this.passiveDef.dayCDR);
        }
        return Math.max(0.4, cdr);
    }

    _dealSkillDamage(tx, ty, skill, game, skillKey) {
        const hits = [];
        const enemies = game.getEnemiesInRange(this.team, tx, ty, skill.range);
        for (const enemy of enemies) {
            const bonusMods = this._getPassiveBonusMods(enemy, skillKey);
            const dmg = MobaEngine.calcDamage(this, skill.multiplier, enemy, bonusMods);
            enemy.takeDamage(dmg);
            hits.push({ target: enemy, damage: dmg });
            this._onHitEnemy(enemy, game, skillKey);
            if (!enemy.alive) {
                if (enemy.die) enemy.die(game, this);
                this._onKill(enemy, game);
            }
        }
        this._onSkillUsed(skillKey, game);
        return hits;
    }

    performAutoAttack(target, game) {
        if (!this.alive || this.stunned > 0 || this.attackCooldown > 0) return null;
        if (!target || !target.alive) return null;
        if (!this.isInRange(target, this.attackRange)) return null;

        this.attackCooldown = this.attackInterval;
        this.lastCombatTime = game.gameTime;

        if (this.lastAttackTarget === target) {
            this.consecutiveHitsOnSame++;
        } else {
            this.consecutiveHitsOnSame = 1;
            this.lastAttackTarget = target;
        }

        const bonusMods = this._getPassiveBonusMods(target, 'AA');
        const dmg = MobaEngine.calcDamage(this, this.autoMultiplier, target, bonusMods);
        target.takeDamage(dmg);

        if (dmg > 0 && !this.isPlayerControlled) {
            game.addFloatingText(target.x, target.y - target.radius, `-${dmg}`, '#ddd', 12);
        }

        this._applyOnHitEffects(target, game);
        this._onHitEnemy(target, game, 'AA');

        if (!target.alive) {
            if (target.die) target.die(game, this);
            this._onKill(target, game);
        }

        return { target, damage: dmg };
    }

    _getPassiveBonusMods(target, skillKey) {
        const mods = { dmgBonus: 0, armorPen: 0 };
        if (!this.passiveDef) return mods;
        const p = this.passiveDef;

        if (p.type === 'dmgStack' && this.lastAttackTarget === target) {
            mods.dmgBonus += Math.min(this.consecutiveHitsOnSame, p.maxStacks) * p.stackPercent;
        }
        if (p.type === 'executeDmg' && target.hp / target.maxHp < p.hpThreshold) {
            mods.dmgBonus += p.bonusDmg;
        }
        if (p.type === 'armorPen') {
            mods.armorPen = p.penPercent;
        }
        if (p.type === 'bonusVsSlow' && target.slowed > 0) {
            mods.dmgBonus += p.bonusDmg;
        }
        if (p.type === 'postSkillAADouble' && skillKey === 'AA' && this.passiveState.nextAADouble) {
            mods.dmgBonus += 1.0;
            this.passiveState.nextAADouble = false;
        }
        if (p.type === 'postSkillAA' && skillKey === 'AA' && (this.passiveState.bonusAALeft || 0) > 0) {
            mods.dmgBonus += p.bonusDmg;
            this.passiveState.bonusAALeft--;
        }
        if (p.type === 'combatRamp') {
            mods.dmgBonus += Math.min(p.maxBonus, (this.passiveState.combatRamp || 0));
        }
        if (p.type === 'skillStack') {
            mods.dmgBonus += (this.passiveState.skillStacks || 0) * p.stackPercent;
        }
        if (p.type === 'firstHitBonus' && target.hp >= target.maxHp) {
            mods.dmgBonus += p.bonusDmg;
        }
        if (p.type === 'backstab') {
            mods.dmgBonus += p.bonusDmg * 0.5;
        }
        if (p.type === 'nthHitTrue' && this.consecutiveHitsOnSame % p.every === 0 && skillKey === 'AA') {
            mods.dmgBonus += p.trueDmgPercent;
        }
        if (p.type === 'minionKillStacks') {
            mods.dmgBonus += (this.passiveState.starStacks || 0) * p.statBonus;
        }
        if (p.type === 'rageQ' && skillKey === 'Q' && this.passiveState.rageFull) {
            mods.dmgBonus += p.bonusDmg;
            this.passiveState.rageFull = false;
            this.passiveState.rage = 0;
        }

        return mods;
    }

    _applyOnHitEffects(target, game) {
        if (!this.passiveDef) return;
        const p = this.passiveDef;
        const redBuff = this.buffs.find(b => b.type === 'redBuff');
        if (redBuff) {
            target.addBuff('slow', MOBA_CONFIG.BUFFS.red.slowPercent, MOBA_CONFIG.BUFFS.red.slowDuration);
        }
        if (p.type === 'stackFreeze') {
            target.addBuff('slow', p.slowPercent, p.slowDuration);
            const stacks = (target._freezeStacks || 0) + 1;
            target._freezeStacks = stacks;
            if (stacks >= p.freezeStacks) {
                target.addBuff('stun', 1, p.freezeDuration);
                target._freezeStacks = 0;
            }
        }
        if (p.type === 'dot') {
            target.addBuff('dot', { dps: this.atk * p.dotPercent, from: this }, p.dotDuration);
        }
        if (p.type === 'poisonDot') {
            target.addBuff('dot', { dps: this.atk * p.dotPerSec, from: this }, p.dotDuration);
        }
        if (p.type === 'lifeSteal') {
            const healAmt = Math.floor(this.atk * this.autoMultiplier * p.stealPercent);
            this.heal(healAmt);
        }
        if (p.type === 'aaSlow') {
            target.addBuff('slow', p.slowPercent, 1500);
        }
        if (p.type === 'dmgMark') {
            target.addBuff('dmgMark', p.dmgAmp, p.markDuration);
        }
    }

    _onHitEnemy(target, game, skillKey) {
        if (target.damageLog) {
            target.damageLog.push({ from: this, time: game.gameTime });
        }
    }

    _onSkillUsed(skillKey, game) {
        if (!this.passiveDef) return;
        const p = this.passiveDef;
        if (p.type === 'postSkillAADouble') this.passiveState.nextAADouble = true;
        if (p.type === 'postSkillAA') this.passiveState.bonusAALeft = p.bonusAA;
        if (p.type === 'skillStack') {
            this.passiveState.skillStacks = Math.min((this.passiveState.skillStacks || 0) + 1, p.maxStacks);
            this.passiveState.skillStackTime = game.gameTime;
        }
        if (p.type === 'atkSpeedOnSkill') {
            this.passiveState.atkSpeedBuff = p.duration;
            this.attackInterval = MOBA_CONFIG.SKILL_ADAPTATION.autoAttack.interval * (1 - p.speedBonus);
        }
    }

    _onKill(target, game) {
        if (target instanceof MobaHero) {
            this.kills++;
            const xp = MOBA_CONFIG.XP_HERO_KILL_BASE + MOBA_CONFIG.XP_HERO_KILL_PER_LEVEL * target.level;
            const gold = MOBA_CONFIG.GOLD_HERO_KILL_BASE + MOBA_CONFIG.GOLD_HERO_KILL_PER_LEVEL * target.level;
            this.addXp(xp);
            this.addGold(gold);

            if (this.passiveDef?.type === 'killResetQ') {
                this.skillQCooldown = 0;
                this.addBuff('speed', this.passiveDef.speedBonus, this.passiveDef.speedDuration);
            }
            if (this.passiveDef?.type === 'flashCDR') {
                this.flashCooldown = Math.max(0, this.flashCooldown - this.passiveDef.heroKill);
            }
            game.distributeAssistXP(target, this);
            game.distributeAssistGold(target, this);
        } else {
            // Minion or Monster kill
            const stats = target.minionType ? MOBA_CONFIG.MINIONS[target.minionType] : (target.monsterType ? MOBA_CONFIG.MONSTERS[target.monsterType] : null);
            if (stats) {
                const gold = stats.goldBase || stats.gold || 0;
                this.addGold(gold);
            }
        }
        if (this.passiveDef?.type === 'minionKillStacks' && !(target instanceof MobaHero)) {
            this.passiveState.minionKills = (this.passiveState.minionKills || 0) + 1;
            if (this.passiveState.minionKills >= this.passiveDef.killsPerStack) {
                this.passiveState.minionKills = 0;
                this.passiveState.starStacks = Math.min((this.passiveState.starStacks || 0) + 1, this.passiveDef.maxStacks);
            }
        }
        if (this.passiveDef?.type === 'flashCDR' && !(target instanceof MobaHero)) {
            this.flashCooldown = Math.max(0, this.flashCooldown - this.passiveDef.minionKill);
        }
    }

    die(game, killer) {
        if (this.dead) return;
        this.alive = false;
        this.dead = true;
        this.deaths++;
        this.reviveTimer = MOBA_CONFIG.getReviveTime(this.level) * 1000;
        this.hp = 0;
        this.lastKiller = killer || null;
        if (game && game.addKillFeedEntry && killer) {
            game.addKillFeedEntry(killer, this);
        }
    }

    update(dt, game) {
        if (this.dead) {
            this.reviveTimer -= dt;
            if (this.reviveTimer <= 0) this.respawn();
            return;
        }

        super.update(dt);

        // Cooldowns
        if (this.skillQCooldown > 0) this.skillQCooldown = Math.max(0, this.skillQCooldown - dt);
        if (this.skillRCooldown > 0) this.skillRCooldown = Math.max(0, this.skillRCooldown - dt);
        if (this.flashCooldown > 0) this.flashCooldown = Math.max(0, this.flashCooldown - dt);

        // Passive state updates
        this._updatePassive(dt, game);

        // Fountain healing
        if (game.map.isInFountain(this, this.team)) {
            this.heal(Math.floor(this.maxHp * MOBA_CONFIG.FOUNTAIN_HEAL_PERCENT * dt / 1000));
        }

        // Passive XP & Gold
        this.addXp(MOBA_CONFIG.PASSIVE_XP_PER_SEC * dt / 1000);
        this.addGold(MOBA_CONFIG.PASSIVE_GOLD_PER_SEC * dt / 1000);

        // Attack speed buff
        if (this.passiveState.atkSpeedBuff > 0) {
            this.passiveState.atkSpeedBuff -= dt;
            if (this.passiveState.atkSpeedBuff <= 0) {
                this.attackInterval = MOBA_CONFIG.SKILL_ADAPTATION.autoAttack.interval;
            }
        }

        // Movement via WASD or move target
        if (this.isPlayerControlled || this.isNetworkControlled) {
            this._handlePlayerMovement(dt);
        } else if (this.moveTarget) {
            this.moveToward(this.moveTarget.x, this.moveTarget.y, dt);
            if (this.distanceTo({ x: this.moveTarget.x, y: this.moveTarget.y, radius: 0 }) < 5) {
                this.moveTarget = null;
            }
        }

        this.clampToMap(MOBA_CONFIG.MAP_WIDTH, MOBA_CONFIG.MAP_HEIGHT);

        // DOT damage
        for (const b of this.buffs) {
            if (b.type === 'dot' && b.value) {
                this.takeDamage(Math.floor(b.value.dps * dt / 1000));
                if (!this.alive) { this.die(game); return; }
            }
        }

        // Blue buff regen
        const blueBuff = this.buffs.find(b => b.type === 'blueBuff');
        if (blueBuff) {
            this.heal(Math.floor(this.maxHp * MOBA_CONFIG.BUFFS.blue.regenPercent * dt / 1000));
        }
    }

    _handlePlayerMovement(dt) {
        const k = this.keysDown;
        let dx = 0, dy = 0;
        if (k['w'] || k['W'] || k['ArrowUp']) dy -= 1;
        if (k['s'] || k['S'] || k['ArrowDown']) dy += 1;
        if (k['a'] || k['A'] || k['ArrowLeft']) dx -= 1;
        if (k['d'] || k['D'] || k['ArrowRight']) dx += 1;

        if (dx !== 0 || dy !== 0) {
            const len = Math.sqrt(dx * dx + dy * dy);
            let spd = this.speed;
            if (this.slowed > 0) spd *= (1 - this.slowed);
            const speedBuff = this.buffs.find(b => b.type === 'speed');
            if (speedBuff) spd *= (1 + speedBuff.value);
            this.x += (dx / len) * spd * dt / 1000;
            this.y += (dy / len) * spd * dt / 1000;
            this.moveTarget = null;
        } else if (this.moveTarget) {
            this.moveToward(this.moveTarget.x, this.moveTarget.y, dt);
            const d = Math.sqrt((this.x - this.moveTarget.x) ** 2 + (this.y - this.moveTarget.y) ** 2);
            if (d < 5) this.moveTarget = null;
        }
    }

    _updatePassive(dt, game) {
        if (!this.passiveDef) return;
        const p = this.passiveDef;
        const timeSinceCombat = game.gameTime - this.lastCombatTime;

        if (p.type === 'oocRegen' && timeSinceCombat > p.delay) {
            this.heal(Math.floor(this.maxHp * p.regenPercent * dt / 1000));
        }
        if (p.type === 'oocShield' && timeSinceCombat > p.delay && !this.passiveState.hasShield) {
            this.passiveState.hasShield = true;
            this.passiveState.shieldHp = Math.floor(this.maxHp * p.shieldPercent);
        }
        if (p.type === 'defPerHpLost') {
            const lostPercent = Math.floor((1 - this.hp / this.maxHp) * 10);
            this.passiveState.defBonus = Math.min(p.maxBonus, lostPercent * p.per10Percent);
        }
        if (p.type === 'combatRamp' && timeSinceCombat < 1000) {
            this.passiveState.combatRamp = Math.min(p.maxBonus, (this.passiveState.combatRamp || 0) + p.perSec * dt / 1000);
        } else if (p.type === 'combatRamp') {
            this.passiveState.combatRamp = 0;
        }
        if (p.type === 'skillStack' && this.passiveState.skillStackTime) {
            if (game.gameTime - this.passiveState.skillStackTime > p.decayTime) {
                this.passiveState.skillStacks = 0;
            }
        }
        if (p.type === 'auraRegen') {
            const allies = game.getHeroes(this.team).filter(h => h !== this && h.alive && this.distanceTo(h) < p.range);
            for (const a of allies) {
                a.heal(Math.floor(a.maxHp * p.regenPercent * dt / 1000));
            }
        }
        if (p.type === 'petDps') {
            const nearest = game.getNearestEnemy(this, 300);
            if (nearest) {
                const dps = this.atk * p.dpsPercent;
                nearest.takeDamage(Math.floor(dps * dt / 1000));
            }
        }
        if (p.type === 'rageQ') {
            if (this.passiveState.rage === undefined) this.passiveState.rage = 0;
        }
        if (p.type === 'dayNight') {
            const min = game.gameTime / 60000;
            this.passiveState.isNight = min >= p.nightStart && min < p.nightEnd;
            this.passiveState.dayCDR = !this.passiveState.isNight;
        }
        if (p.type === 'autoShieldAlly') {
            if (!this.passiveState.shieldCd || this.passiveState.shieldCd <= 0) {
                const allies = game.getHeroes(this.team).filter(h => h.alive);
                if (allies.length) {
                    const lowest = allies.reduce((a, b) => (a.hp / a.maxHp < b.hp / b.maxHp ? a : b));
                    lowest.passiveState.shieldHp = Math.floor(lowest.maxHp * p.shieldPercent);
                    this.passiveState.shieldCd = p.cooldown;
                }
            } else {
                this.passiveState.shieldCd -= dt;
            }
        }
    }

    respawn() {
        // Save gold and inventory
        const oldGold = this.gold;
        const oldInventory = this.inventory;

        this.dead = false;
        this.alive = true;
        this.x = this.spawnX;
        this.y = this.spawnY;
        const stats = MOBA_CONFIG.getStatsAtLevel(this.baseStats, this.level);
        this.maxHp = stats.hp;
        this.hp = stats.hp;
        this.atk = stats.atk;
        this.def = stats.def;
        this.buffs = [];
        this.slowed = 0;
        this.stunned = 0;
        this.silenced = 0;
        this.skillQCooldown = 0;
        this.skillRCooldown = 0;
        this.passiveState = {};
        this.gold = oldGold;
        this.inventory = oldInventory;
        this._updateTotalStatsBonus();
    }

    buyItem(item) {
        if (this.gold < item.price) return { success: false, reason: '金币不足' };
        if (this.inventory.length >= 6) return { success: false, reason: '背包已满' };

        this.gold -= item.price;
        this.inventory.push(JSON.parse(JSON.stringify(item))); // Deep copy
        this._updateTotalStatsBonus();
        return { success: true };
    }

    sellItem(index) {
        if (index < 0 || index >= this.inventory.length) return false;
        const item = this.inventory[index];
        this.gold += Math.floor(item.price * 0.5);
        this.inventory.splice(index, 1);
        this._updateTotalStatsBonus();
        return true;
    }

    addGold(amount) {
        this.gold += amount;
    }

    applyItem(item) {
        if (this.inventory.length >= 6) return false;
        this.inventory.push(item);
        this._updateTotalStatsBonus();
        return true;
    }

    _updateTotalStatsBonus() {
        this.totalStatsBonus = { hp: 0, atk: 0, skillDmg: 0, ultDmg: 0, def: 0 };
        for (const item of this.inventory) {
            const stats = item.stats || {};
            for (const key in stats) {
                this.totalStatsBonus[key] += stats[key];
            }
        }
        // Re-calculate derived stats
        const base = MOBA_CONFIG.getStatsAtLevel(this.baseStats, this.level);
        const oldMaxHp = this.maxHp;
        this.maxHp = base.hp + (this.totalStatsBonus.hp || 0);
        this.hp = Math.min(this.maxHp, this.hp + (this.maxHp - oldMaxHp));
        this.atk = base.atk + (this.totalStatsBonus.atk || 0);
        this.def = base.def + (this.totalStatsBonus.def || 0);
    }

    takeDamage(amount) {
        // Death save passive
        if (this.passiveDef?.type === 'deathSave' && this.hp - amount <= 0 && !this.passiveState.deathSaveUsed) {
            const cd = this.passiveDef.cooldown || 180000;
            if (!this.passiveState.deathSaveCdLeft || this.passiveState.deathSaveCdLeft <= 0) {
                this.hp = 1;
                this.heal(Math.floor(this.maxHp * this.passiveDef.healPercent));
                this.passiveState.deathSaveUsed = true;
                this.passiveState.deathSaveCdLeft = cd;
                return 0;
            }
        }
        // Fatal reduce
        if (this.passiveDef?.type === 'fatalReduce' && this.hp - amount <= 0) {
            amount = Math.floor(amount * (1 - this.passiveDef.reducePercent));
        }
        // Shield
        if (this.passiveState.shieldHp > 0) {
            const absorbed = Math.min(this.passiveState.shieldHp, amount);
            this.passiveState.shieldHp -= absorbed;
            amount -= absorbed;
        }
        // Rage passive
        if (this.passiveDef?.type === 'rageQ') {
            this.passiveState.rage = (this.passiveState.rage || 0) + amount * 0.01;
            if (this.passiveState.rage >= 1) this.passiveState.rageFull = true;
        }
        return super.takeDamage(amount);
    }
}
