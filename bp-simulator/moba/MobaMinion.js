/**
 * MOBA 小兵类
 */
import { MobaEntity } from './MobaEntity.js';
import { MOBA_CONFIG } from './MobaConfig.js';

export class MobaMinion extends MobaEntity {
    constructor(type, team, lane, waypoints, gameMinutes) {
        const cfg = MOBA_CONFIG.MINIONS[type];
        const growth = 1 + MOBA_CONFIG.MINION_GROWTH_PER_MIN * gameMinutes;
        const spawn = waypoints[0];

        super({
            x: spawn.x, y: spawn.y,
            radius: cfg.radius,
            team,
            maxHp: Math.floor(cfg.hp * growth),
            atk: Math.floor(cfg.atk * growth),
            def: Math.floor(cfg.def * growth)
        });

        this.minionType = type;
        this.lane = lane;
        this.speed = cfg.speed;
        this.attackRange = cfg.range;
        this.attackInterval = type === 'ranged' ? 1200 : 1000;

        this.waypoints = waypoints;
        this.waypointIdx = 0;
        this.level = 1;

        this.xpReward = cfg.xpBase + cfg.xpPerMin * gameMinutes;
    }

    update(dt, game) {
        if (!this.alive) return;
        super.update(dt);

        // 1. Attack nearest enemy in attack range
        const enemy = game.getNearestEnemy(this, this.attackRange);
        if (enemy && this.attackCooldown <= 0) {
            enemy.takeDamage(this.atk);
            this.attackCooldown = this.attackInterval;
            if (!enemy.alive && enemy.die) enemy.die(game);
            return;
        }

        // Chase nearby enemy minions within aggro range
        const chaseTarget = game.getNearestEnemy(this, 600);
        if (chaseTarget && chaseTarget.minionType !== undefined) {
            this.moveToward(chaseTarget.x, chaseTarget.y, dt);
            return;
        }

        // 2. Check for enemy tower nearby on path (within 150 units of current pos)
        const nearTower = this._findNearestEnemyTower(game, 400);
        if (nearTower) {
            const dist = this.distanceTo(nearTower);
            if (dist <= this.attackRange + nearTower.radius) {
                if (this.attackCooldown <= 0) {
                    nearTower.takeMinionDamage(this.atk);
                    this.attackCooldown = this.attackInterval;
                    if (!nearTower.alive && nearTower.die) nearTower.die(game);
                }
                return;
            }
            // Move toward the tower instead of waypoint
            this.moveToward(nearTower.x, nearTower.y, dt);
            return;
        }

        // 3. Check for enemy crystal if no towers left in lane
        const nearCrystal = this._findEnemyCrystal(game);
        if (nearCrystal) {
            const dist = this.distanceTo(nearCrystal);
            if (dist < 300) {
                if (dist <= this.attackRange + nearCrystal.radius) {
                    if (this.attackCooldown <= 0) {
                        nearCrystal.takeDamage(this.atk);
                        this.attackCooldown = this.attackInterval;
                        if (!nearCrystal.alive) {
                            // Crystal destroyed handled by game loop
                        }
                    }
                    return;
                }
                this.moveToward(nearCrystal.x, nearCrystal.y, dt);
                return;
            }
        }

        // 4. Move along waypoints
        if (this.waypointIdx < this.waypoints.length) {
            const wp = this.waypoints[this.waypointIdx];
            this.moveToward(wp.x, wp.y, dt);
            const dist = Math.sqrt((this.x - wp.x) ** 2 + (this.y - wp.y) ** 2);
            if (dist < 15) this.waypointIdx++;
        }
    }

    _findNearestEnemyTower(game, range) {
        const enemyTeam = this.team === 'blue' ? 'red' : 'blue';
        let nearest = null;
        let minDist = range;
        for (const t of game.towers) {
            if (t.team !== enemyTeam || !t.alive) continue;
            if (t.invulnerable) continue;
            const dist = this.distanceTo(t);
            if (dist < minDist) { minDist = dist; nearest = t; }
        }
        return nearest;
    }

    _findEnemyCrystal(game) {
        const enemyTeam = this.team === 'blue' ? 'red' : 'blue';
        for (const c of game.crystals) {
            if (c.team === enemyTeam && c.alive) return c;
        }
        return null;
    }
}

export class MinionSpawner {
    constructor(mode) {
        this.mode = mode;
        this.waveTimer = 0;
        this.waveCount = 0;
    }

    update(dt, game) {
        this.waveTimer += dt;
        if (this.waveTimer < MOBA_CONFIG.MINION_WAVE_INTERVAL) return;
        this.waveTimer -= MOBA_CONFIG.MINION_WAVE_INTERVAL;
        this.waveCount++;

        const gameMin = game.gameTime / 60000;
        const lanes = this.mode === '1v1' ? ['mid'] : ['top', 'mid', 'bot'];

        for (const lane of lanes) {
            this._spawnWave('blue', lane, gameMin, game);
            this._spawnWave('red', lane, gameMin, game);
        }
    }

    _spawnWave(team, lane, gameMin, game) {
        const wp = team === 'blue'
            ? game.map.getLaneWaypoints(lane)
            : game.map.getReversedWaypoints(lane);

        const cfg = MOBA_CONFIG.MINIONS;

        for (let i = 0; i < cfg.melee.count; i++) {
            const m = new MobaMinion('melee', team, lane, this._offsetWP(wp, i * 30), gameMin);
            game.addEntity(m);
        }
        for (let i = 0; i < cfg.ranged.count; i++) {
            const m = new MobaMinion('ranged', team, lane, this._offsetWP(wp, (cfg.melee.count + i) * 30), gameMin);
            game.addEntity(m);
        }
        if (this.waveCount % cfg.siege.everyNWaves === 0) {
            const m = new MobaMinion('siege', team, lane, this._offsetWP(wp, 0), gameMin);
            game.addEntity(m);
        }
    }

    _offsetWP(wp, offset) {
        return wp.map((p, i) => {
            if (i === 0) return { x: p.x + (Math.random() - 0.5) * offset, y: p.y + (Math.random() - 0.5) * offset };
            return p;
        });
    }
}
