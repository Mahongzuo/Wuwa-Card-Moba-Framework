/**
 * MOBA 水晶/基地类
 */
import { MobaEntity } from './MobaEntity.js';
import { MOBA_CONFIG } from './MobaConfig.js';

export class MobaCrystal extends MobaEntity {
    constructor(team) {
        const pos = team === 'blue'
            ? { x: 400, y: 400 }
            : { x: 4600, y: 4600 };

        super({
            x: pos.x, y: pos.y,
            radius: MOBA_CONFIG.CRYSTAL.radius,
            team,
            maxHp: MOBA_CONFIG.CRYSTAL.hp,
            atk: 0, def: 0
        });

        this.invulnerable = true;
        this.damageFreeTime = 0;
        this.speed = 0;
        this.level = 1;
    }

    update(dt, game) {
        if (!this.alive) return;
        super.update(dt);

        const baseTower = game.getTowersForTeam(this.team).find(t => t.towerType === 'base');
        this.invulnerable = baseTower && baseTower.alive;

        this.damageFreeTime += dt;
        if (this.damageFreeTime > MOBA_CONFIG.CRYSTAL.regenDelay) {
            this.heal(Math.floor(this.maxHp * MOBA_CONFIG.CRYSTAL.regenPercent * dt / 1000));
        }
    }

    takeDamage(amount) {
        if (this.invulnerable) return 0;
        this.damageFreeTime = 0;
        return super.takeDamage(amount);
    }
}
