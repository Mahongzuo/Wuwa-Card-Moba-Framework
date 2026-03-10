/**
 * MOBA 野怪类
 */
import { MobaEntity } from './MobaEntity.js';
import { MOBA_CONFIG } from './MobaConfig.js';

export class MobaMonster extends MobaEntity {
    constructor(campData, monsterType) {
        const cfg = MOBA_CONFIG.MONSTERS[monsterType];
        super({
            x: campData.x, y: campData.y,
            radius: cfg.radius,
            team: 'neutral',
            maxHp: cfg.hp, atk: cfg.atk, def: cfg.def
        });

        this.monsterType = monsterType;
        this.campId = campData.id || monsterType;
        this.homeX = campData.x;
        this.homeY = campData.y;

        this.aggroRange = cfg.aggroRange;
        this.leashRange = cfg.leashRange;
        this.attackInterval = cfg.atkInterval;
        this.speed = 120;
        this.returnSpeed = 200;

        this.xpReward = cfg.xp;
        this.respawnTime = cfg.respawn;
        this.respawnTimer = 0;

        this.aggroTarget = null;
        this.returning = false;
        this.level = 1;

        this.hpPerMin = cfg.hpPerMin || 0;
        this.atkPerMin = cfg.atkPerMin || 0;
        this.defPerMin = cfg.defPerMin || 0;

        this.givesBuff = monsterType === 'redBuff' ? 'red'
            : monsterType === 'blueBuff' ? 'blue'
            : monsterType === 'boss' ? 'boss'
            : monsterType === 'lord' ? 'lord'
            : null;
    }

    update(dt, game) {
        if (!this.alive) {
            this.respawnTimer -= dt;
            if (this.respawnTimer <= 0) this._respawn(game);
            return;
        }

        super.update(dt);

        if (this.hpPerMin > 0) {
            const gameMin = game.gameTime / 60000;
            const cfg = MOBA_CONFIG.MONSTERS[this.monsterType];
            this.maxHp = cfg.hp + Math.floor(this.hpPerMin * gameMin);
            this.atk = cfg.atk + Math.floor(this.atkPerMin * gameMin);
            this.def = cfg.def + Math.floor(this.defPerMin * gameMin);
        }

        // Returning to home (walk, not teleport)
        if (this.returning) {
            const dx = this.homeX - this.x;
            const dy = this.homeY - this.y;
            const dist = Math.sqrt(dx * dx + dy * dy);
            if (dist < 5) {
                this.x = this.homeX;
                this.y = this.homeY;
                this.returning = false;
                this.hp = this.maxHp;
            } else {
                const step = this.returnSpeed * (dt / 1000);
                this.x += (dx / dist) * Math.min(step, dist);
                this.y += (dy / dist) * Math.min(step, dist);
                // Regen while returning
                this.heal(Math.floor(this.maxHp * 0.05 * dt / 1000));
            }
            return;
        }

        // Check aggro
        if (!this.aggroTarget) {
            const hero = game.getNearestHeroInRange(this.homeX, this.homeY, this.aggroRange);
            if (hero) this.aggroTarget = hero;
        }

        if (this.aggroTarget) {
            if (!this.aggroTarget.alive || this.distanceTo({ x: this.homeX, y: this.homeY, radius: 0 }) > this.leashRange) {
                this._startReturn();
                return;
            }

            const dist = this.distanceTo(this.aggroTarget);
            if (dist > 80) {
                this.moveToward(this.aggroTarget.x, this.aggroTarget.y, dt);
            }

            if (dist <= 80 + this.aggroTarget.radius && this.attackCooldown <= 0) {
                const dmg = this.aggroTarget.takeDamage(this.atk);
                if (dmg > 0) {
                    game.addFloatingText(this.aggroTarget.x, this.aggroTarget.y - this.aggroTarget.radius, `-${dmg}`, '#cc8833', 12);
                }
                this.aggroTarget.lastCombatTime = game.gameTime;
                this.attackCooldown = this.attackInterval;
                if (!this.aggroTarget.alive && this.aggroTarget.die) {
                    this.aggroTarget.die(game, this);
                }
            }
        }
    }

    _startReturn() {
        this.aggroTarget = null;
        this.returning = true;
    }

    die(game, killer) {
        this.alive = false;
        this.respawnTimer = this.respawnTime;
        this.returning = false;
        const buffTarget = killer || this.aggroTarget;
        if (buffTarget && this.givesBuff) {
            this._applyBuff(buffTarget, game);
        }
    }

    takeDamage(amount) {
        if (this.returning) {
            this.returning = false;
        }
        return super.takeDamage(amount);
    }

    _applyBuff(killer, game) {
        const buffType = this.givesBuff;
        const buffCfg = MOBA_CONFIG.BUFFS[buffType];
        if (!buffCfg) return;

        if (buffType === 'red') {
            killer.addBuff('redBuff', 1, buffCfg.duration);
        } else if (buffType === 'blue') {
            killer.addBuff('blueBuff', 1, buffCfg.duration);
        } else if (buffType === 'boss' || buffType === 'lord') {
            const heroes = game.getHeroes(killer.team);
            for (const h of heroes) {
                h.addBuff(buffType + 'Buff', 1, buffCfg.duration);
            }
        }
    }

    _respawn(game) {
        this.alive = true;
        this.returning = false;
        this.x = this.homeX;
        this.y = this.homeY;
        const cfg = MOBA_CONFIG.MONSTERS[this.monsterType];
        const gameMin = game.gameTime / 60000;
        this.maxHp = cfg.hp + Math.floor((this.hpPerMin || 0) * gameMin);
        this.hp = this.maxHp;
        this.atk = cfg.atk + Math.floor((this.atkPerMin || 0) * gameMin);
        this.def = cfg.def + Math.floor((this.defPerMin || 0) * gameMin);
        this.aggroTarget = null;
    }
}
