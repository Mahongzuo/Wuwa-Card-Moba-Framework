/**
 * MOBA 防御塔类
 */
import { MobaEntity } from './MobaEntity.js';
import { MOBA_CONFIG } from './MobaConfig.js';
import { MobaEngine } from './MobaEngine.js';

export class MobaTower extends MobaEntity {
    constructor(towerData) {
        const cfg = MOBA_CONFIG.TOWERS[towerData.type];
        super({
            x: towerData.x, y: towerData.y,
            radius: cfg.radius,
            team: towerData.team,
            maxHp: cfg.hp, atk: cfg.atk, def: 0
        });

        this.towerType = towerData.type;
        this.lane = towerData.lane;
        this.range = cfg.range;
        this.attackInterval = cfg.atkInterval;
        this.armorPen = cfg.armorPen;
        this.speed = 0;

        this.currentTarget = null;
        this.consecutiveHits = 0;
        this.invulnerable = false;
        this.shieldActive = false;
        this.level = 1;
    }

    update(dt, game) {
        if (!this.alive) return;
        super.update(dt);

        // Shield check: outer towers invulnerable to heroes for first 3 min
        if (this.towerType === 'outer' && game.gameTime < MOBA_CONFIG.TOWER_SHIELD_DURATION) {
            this.shieldActive = true;
        } else {
            this.shieldActive = false;
        }

        // Check invulnerable state (prev towers in lane not destroyed)
        this.invulnerable = this._checkInvulnerable(game);

        // Target selection
        this._selectTarget(game);

        // Attack
        if (this.currentTarget && this.attackCooldown <= 0) {
            const dmg = MobaEngine.calcTowerDamage(this, this.currentTarget, this.consecutiveHits);
            this.currentTarget.takeDamage(dmg);
            if (dmg > 0) {
                game.addFloatingText(this.currentTarget.x, this.currentTarget.y - this.currentTarget.radius, `-${dmg}`, '#ff6600', 13);
            }
            this.currentTarget.lastCombatTime = game.gameTime;
            this.consecutiveHits++;
            this.attackCooldown = this.attackInterval;

            if (!this.currentTarget.alive) {
                if (this.currentTarget.die) this.currentTarget.die(game, this);
                this.currentTarget = null;
                this.consecutiveHits = 0;
            }
        }
    }

    _selectTarget(game) {
        const enemyTeam = this.team === 'blue' ? 'red' : 'blue';
        const inRange = game.getEntitiesInRange(this.x, this.y, this.range, enemyTeam);
        if (inRange.length === 0) {
            this.currentTarget = null;
            this.consecutiveHits = 0;
            return;
        }

        // Priority: minions first
        const minions = inRange.filter(e => e.minionType);
        if (minions.length > 0) {
            if (!this.currentTarget || !this.currentTarget.alive || this.currentTarget.minionType === undefined) {
                this.currentTarget = minions[0];
                this.consecutiveHits = 0;
            }
            return;
        }

        // Then heroes attacking our heroes
        const heroes = inRange.filter(e => e.isPlayerControlled !== undefined);
        const heroesAttackingAllies = heroes.filter(h => {
            return h.lastAttackTarget && h.lastAttackTarget.team === this.team;
        });
        if (heroesAttackingAllies.length > 0) {
            if (!this.currentTarget || !this.currentTarget.alive) {
                this.currentTarget = heroesAttackingAllies[0];
                this.consecutiveHits = 0;
            }
            return;
        }

        // Nearest hero
        if (!this.currentTarget || !this.currentTarget.alive) {
            this.currentTarget = heroes[0] || inRange[0];
            this.consecutiveHits = 0;
        }
    }

    _checkInvulnerable(game) {
        const teamTowers = game.getTowersForTeam(this.team);
        if (this.towerType === 'inner') {
            const outerInLane = teamTowers.find(t => t.lane === this.lane && t.towerType === 'outer');
            if (outerInLane && outerInLane.alive) return true;
        }
        if (this.towerType === 'base') {
            const innerAlive = teamTowers.some(t => t.towerType === 'inner' && t.alive);
            if (innerAlive) return true;
        }
        return false;
    }

    takeDamage(amount) {
        if (this.invulnerable) return 0;
        // Shield: heroes can't damage, only minions can during shield
        if (this.shieldActive) return 0;
        return super.takeDamage(amount);
    }

    takeMinionDamage(amount) {
        if (this.invulnerable) return 0;
        return MobaEntity.prototype.takeDamage.call(this, amount);
    }
}
