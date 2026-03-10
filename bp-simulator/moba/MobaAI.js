/**
 * MOBA 人机 AI - 行为树
 */
import { MOBA_CONFIG, MAP_DATA } from './MobaConfig.js';

export class MobaAI {
    constructor(hero, game, assignedLane) {
        this.hero = hero;
        this.assignedLane = assignedLane || 'mid';
        this.state = 'laning';
        this.thinkTimer = 0;
        this.thinkInterval = 300 + Math.random() * 500;
        this.patrolIdx = 0;
        this.idleTime = 0;
        this.lastX = hero.x;
        this.lastY = hero.y;
        this.jungleTimer = 0;
        this.laneHoldPoint = this._calcLaneHoldPoint();
    }

    _calcLaneHoldPoint() {
        const team = this.hero.team;
        const wps = team === 'blue'
            ? MAP_DATA.lanes[this.assignedLane]?.waypoints || []
            : [...(MAP_DATA.lanes[this.assignedLane]?.waypoints || [])].reverse();
        if (wps.length < 3) return wps[0] || { x: 2500, y: 2500 };
        const midIdx = Math.floor(wps.length * 0.45);
        return { x: wps[midIdx].x, y: wps[midIdx].y };
    }

    update(dt, game) {
        if (this.hero.dead || !this.hero.alive) return;

        this.thinkTimer += dt;
        this.jungleTimer += dt;

        if (this.thinkTimer < this.thinkInterval) {
            return;
        }
        this.thinkTimer = 0;
        this.thinkInterval = 300 + Math.random() * 500;

        const hero = this.hero;
        const hpRatio = hero.hp / hero.maxHp;

        // Track idling
        const dx = hero.x - this.lastX;
        const dy = hero.y - this.lastY;
        if (Math.abs(dx) < 5 && Math.abs(dy) < 5) {
            this.idleTime += this.thinkInterval;
        } else {
            this.idleTime = 0;
        }
        this.lastX = hero.x;
        this.lastY = hero.y;

        const inOwnFountain = game.map.isInFountain(hero, hero.team);

        // 0. Stay in fountain until fully healed, then leave
        if (inOwnFountain) {
            if (hpRatio >= 0.99) {
                this.state = 'leaving_base';
                this._leaveBase(game);
            }
            return;
        }

        // 1. Under enemy tower without minion cover -> flee immediately
        if (this._isUnderEnemyTower(game) && !this._hasAllyMinionsNearby(game)) {
            this.state = 'retreating';
            this._retreatFromTower(game);
            return;
        }

        // 2. Survival retreat
        if (hpRatio < 0.25 && !inOwnFountain) {
            this.state = 'retreating';
            this._retreat(game);
            return;
        }

        // 3. Spot enemy hero
        const nearestEnemy = this._findNearestEnemyHero(game, 700);
        if (nearestEnemy) {
            const enemyHpRatio = nearestEnemy.hp / nearestEnemy.maxHp;
            const wouldDive = this._wouldEnterEnemyTower(nearestEnemy, game);

            // Never chase into tower without minion escort
            if (wouldDive && !this._hasAllyMinionsNearTowerOf(nearestEnemy, game)) {
                // Don't dive, farm lane or jungle instead
            } else {
                const canKill = enemyHpRatio < 0.25 || (hpRatio > 0.65 && hero.level >= nearestEnemy.level);

                if (canKill) {
                    this.state = 'fighting';
                    this._engage(nearestEnemy, game);
                    return;
                } else if (hpRatio > 0.5) {
                    this.state = 'fighting';
                    this._harass(nearestEnemy, game);
                    return;
                } else {
                    this.state = 'retreating';
                    this._retreat(game);
                    return;
                }
            }
        }

        // 4. Follow allied minions pushing toward enemy tower
        const allyMinionNearTower = this._findAllyMinionNearEnemyTower(game);
        if (allyMinionNearTower) {
            this.state = 'pushing';
            this._followMinionsToTower(allyMinionNearTower, game);
            return;
        }

        // 5. Lane farming - kill enemy minions
        const nearestMinion = this._findNearestEnemyMinion(game, 600);
        if (nearestMinion) {
            this.state = 'laning';
            this._attackTarget(nearestMinion, game);
            return;
        }

        // 6. Jungle when lane is empty
        if (this.jungleTimer > 3000 || this.idleTime > 2000) {
            const camp = this._findNearestJungleCamp(game, 2000);
            if (camp) {
                this.state = 'jungling';
                this.jungleTimer = 0;
                this._attackTarget(camp, game);
                return;
            }
        }

        // 7. Push lane
        if (this.idleTime > 3000) {
            this.idleTime = 0;
            this._moveToLaneHold(game);
            return;
        }

        this.state = 'pushing';
        this._pushLane(game);
    }

    _isUnderEnemyTower(game) {
        return game.isUnderEnemyTower(this.hero);
    }

    _hasAllyMinionsNearby(game) {
        const enemyTeam = this.hero.team === 'blue' ? 'red' : 'blue';
        for (const t of game.towers) {
            if (t.team === enemyTeam && t.alive) {
                const dist = Math.sqrt((this.hero.x - t.x) ** 2 + (this.hero.y - t.y) ** 2);
                if (dist <= t.range) {
                    return game.hasAllyMinionsNearTower(this.hero, t);
                }
            }
        }
        return false;
    }

    _hasAllyMinionsNearTowerOf(target, game) {
        const enemyTeam = this.hero.team === 'blue' ? 'red' : 'blue';
        for (const t of game.towers) {
            if (t.team === enemyTeam && t.alive) {
                const dist = Math.sqrt((target.x - t.x) ** 2 + (target.y - t.y) ** 2);
                if (dist <= t.range) {
                    return game.hasAllyMinionsNearTower(this.hero, t);
                }
            }
        }
        return false;
    }

    _wouldEnterEnemyTower(target, game) {
        const enemyTeam = this.hero.team === 'blue' ? 'red' : 'blue';
        for (const t of game.towers) {
            if (t.team === enemyTeam && t.alive) {
                const dist = Math.sqrt((target.x - t.x) ** 2 + (target.y - t.y) ** 2);
                if (dist <= t.range) return true;
            }
        }
        return false;
    }

    _retreatFromTower(game) {
        const fountain = MAP_DATA.fountains[this.hero.team];
        const dx = fountain.x - this.hero.x;
        const dy = fountain.y - this.hero.y;
        const dist = Math.sqrt(dx * dx + dy * dy) || 1;
        this.hero.moveTarget = {
            x: this.hero.x + (dx / dist) * 400,
            y: this.hero.y + (dy / dist) * 400
        };
        this.hero.targetEntity = null;
    }

    _leaveBase(game) {
        this._moveToLaneHold(game);
    }

    _moveToLaneHold(game) {
        this.hero.moveTarget = { x: this.laneHoldPoint.x, y: this.laneHoldPoint.y };
        this.hero.targetEntity = null;
    }

    _findNearestEnemyHero(game, range) {
        const enemyTeam = this.hero.team === 'blue' ? 'red' : 'blue';
        let nearest = null;
        let minDist = range;
        for (const h of game.heroes) {
            if (h.team !== enemyTeam || !h.alive) continue;
            const dist = this.hero.distanceTo(h);
            if (dist < minDist) { minDist = dist; nearest = h; }
        }
        return nearest;
    }

    _findNearestEnemyMinion(game, range) {
        const enemyTeam = this.hero.team === 'blue' ? 'red' : 'blue';
        let nearest = null;
        let minDist = range;
        for (const e of game.entities) {
            if (e.team !== enemyTeam || !e.alive || e.minionType === undefined) continue;
            const dist = this.hero.distanceTo(e);
            if (dist < minDist) { minDist = dist; nearest = e; }
        }
        return nearest;
    }

    _findAllyMinionNearEnemyTower(game) {
        const enemyTeam = this.hero.team === 'blue' ? 'red' : 'blue';
        for (const t of game.towers) {
            if (t.team !== enemyTeam || !t.alive || t.invulnerable) continue;
            for (const e of game.entities) {
                if (e.team !== this.hero.team || !e.alive || e.minionType === undefined) continue;
                const dist = Math.sqrt((e.x - t.x) ** 2 + (e.y - t.y) ** 2);
                if (dist < t.range + 200) {
                    return { minion: e, tower: t };
                }
            }
        }
        return null;
    }

    _followMinionsToTower(info, game) {
        const { tower } = info;
        const dist = this.hero.distanceTo(tower);
        if (dist <= this.hero.attackRange + tower.radius) {
            this.hero.targetEntity = tower;
            this.hero.performAutoAttack(tower, game);
        } else {
            this.hero.moveTarget = { x: tower.x, y: tower.y };
        }
    }

    _findNearestJungleCamp(game, range) {
        let nearest = null;
        let minDist = range;
        for (const m of game.monsters) {
            if (!m.alive || m.returning) continue;
            const dist = this.hero.distanceTo(m);
            if (dist < minDist) { minDist = dist; nearest = m; }
        }
        return nearest;
    }

    _engage(enemy, game) {
        this.hero.targetEntity = enemy;

        if (this.hero.canUseSkillR() && enemy.hp / enemy.maxHp < 0.4) {
            const hits = this.hero.useSkillR(enemy.x, enemy.y, game);
            if (hits.length > 0) {
                game.addVFX('skillR', enemy.x, enemy.y, '#ff66ff', 500, 60);
                for (const h of hits) {
                    game.addFloatingText(h.target.x, h.target.y - h.target.radius, `-${h.damage}`, '#ff66ff', 14);
                }
            }
        } else if (this.hero.canUseSkillQ()) {
            const hits = this.hero.useSkillQ(enemy.x, enemy.y, game);
            if (hits.length > 0) {
                game.addVFX('skillQ', enemy.x, enemy.y, '#4dc8ff', 400, 40);
                for (const h of hits) {
                    game.addFloatingText(h.target.x, h.target.y - h.target.radius, `-${h.damage}`, '#4dc8ff', 14);
                }
            }
        }

        if (this.hero.isInRange(enemy, this.hero.attackRange)) {
            const result = this.hero.performAutoAttack(enemy, game);
            if (result && result.damage > 0) {
                game.addVFX('autoAttack', enemy.x, enemy.y, '#ddd', 200, 12);
            }
        } else {
            this.hero.moveTarget = { x: enemy.x, y: enemy.y };
        }

        if (enemy.hp / enemy.maxHp < 0.2 && !this.hero.isInRange(enemy, this.hero.attackRange) && this.hero.canFlash()) {
            this.hero.useFlash(enemy.x, enemy.y);
        }
    }

    _harass(enemy, game) {
        const dist = this.hero.distanceTo(enemy);
        if (this.hero.canUseSkillQ() && dist < this.hero.skillQ.range) {
            const hits = this.hero.useSkillQ(enemy.x, enemy.y, game);
            if (hits.length > 0) {
                game.addVFX('skillQ', enemy.x, enemy.y, '#4dc8ff', 400, 40);
                for (const h of hits) {
                    game.addFloatingText(h.target.x, h.target.y - h.target.radius, `-${h.damage}`, '#4dc8ff', 14);
                }
            }
        }
        if (this.hero.isInRange(enemy, this.hero.attackRange)) {
            const result = this.hero.performAutoAttack(enemy, game);
            if (result && result.damage > 0) {
                game.addVFX('autoAttack', enemy.x, enemy.y, '#ddd', 200, 12);
            }
            this.hero.targetEntity = enemy;
        } else {
            const safeRange = this.hero.attackRange * 0.8;
            if (dist < safeRange) {
                this._retreatFrom(enemy);
            }
        }
    }

    _attackTarget(target, game) {
        this.hero.targetEntity = target;
        if (this.hero.isInRange(target, this.hero.attackRange)) {
            this.hero.performAutoAttack(target, game);
        } else {
            this.hero.moveTarget = { x: target.x, y: target.y };
        }
    }

    _retreat(game) {
        const fountain = MAP_DATA.fountains[this.hero.team];
        this.hero.moveTarget = { x: fountain.x, y: fountain.y };
        this.hero.targetEntity = null;

        if (this.hero.hp / this.hero.maxHp < 0.15 && this.hero.canFlash()) {
            this.hero.useFlash(fountain.x, fountain.y);
        }
    }

    _retreatFrom(enemy) {
        const dx = this.hero.x - enemy.x;
        const dy = this.hero.y - enemy.y;
        const dist = Math.sqrt(dx * dx + dy * dy) || 1;
        this.hero.moveTarget = {
            x: this.hero.x + (dx / dist) * 200,
            y: this.hero.y + (dy / dist) * 200
        };
    }

    _pushLane(game) {
        const lane = this.assignedLane;
        const wps = this.hero.team === 'blue'
            ? game.map.getLaneWaypoints(lane)
            : game.map.getReversedWaypoints(lane);

        if (wps.length === 0) return;

        let closestIdx = 0;
        let closestDist = Infinity;
        for (let i = 0; i < wps.length; i++) {
            const dist = Math.sqrt((this.hero.x - wps[i].x) ** 2 + (this.hero.y - wps[i].y) ** 2);
            if (dist < closestDist) { closestDist = dist; closestIdx = i; }
        }

        const targetIdx = Math.min(closestIdx + 1, wps.length - 1);
        this.hero.moveTarget = { x: wps[targetIdx].x, y: wps[targetIdx].y };
    }
}
