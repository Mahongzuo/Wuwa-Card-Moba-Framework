/**
 * MOBA 实体基类 - 所有地图对象的基础
 */
export class MobaEntity {
    constructor({ x, y, radius, team, maxHp, atk, def }) {
        this.x = x || 0;
        this.y = y || 0;
        this.radius = radius || 20;
        this.team = team || 'neutral'; // 'blue', 'red', 'neutral'

        this.maxHp = maxHp || 1000;
        this.hp = this.maxHp;
        this.atk = atk || 0;
        this.def = def || 0;

        this.alive = true;
        this.visible = true;

        this.vx = 0;
        this.vy = 0;
        this.speed = 0;

        this.targetEntity = null;
        this.attackCooldown = 0;
        this.attackInterval = 1000;

        this.buffs = [];
        this.slowed = 0;
        this.stunned = 0;
        this.silenced = 0;
    }

    get isEnemy() { return null; }

    distanceTo(other) {
        const dx = this.x - other.x;
        const dy = this.y - other.y;
        return Math.sqrt(dx * dx + dy * dy);
    }

    collidesWith(other) {
        return this.distanceTo(other) < this.radius + other.radius;
    }

    isInRange(other, range) {
        return this.distanceTo(other) <= range + this.radius + other.radius;
    }

    moveToward(tx, ty, dt) {
        if (this.stunned > 0) return;
        const dx = tx - this.x;
        const dy = ty - this.y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist < 2) return;

        let spd = this.speed;
        if (this.slowed > 0) spd *= (1 - this.slowed);

        const step = spd * (dt / 1000);
        if (step >= dist) {
            this.x = tx;
            this.y = ty;
        } else {
            this.x += (dx / dist) * step;
            this.y += (dy / dist) * step;
        }
    }

    takeDamage(amount) {
        if (!this.alive) return 0;
        const actual = Math.max(0, Math.min(this.hp, amount));
        this.hp -= actual;
        if (this.hp <= 0) {
            this.hp = 0;
            this.alive = false;
        }
        return actual;
    }

    heal(amount) {
        if (!this.alive) return;
        this.hp = Math.min(this.maxHp, this.hp + amount);
    }

    updateBuffs(dt) {
        this.buffs = this.buffs.filter(b => {
            b.remaining -= dt;
            return b.remaining > 0;
        });

        if (this.slowed > 0) this.slowed = 0;
        if (this.stunned > 0) this.stunned = Math.max(0, this.stunned - dt);
        if (this.silenced > 0) this.silenced = Math.max(0, this.silenced - dt);

        for (const b of this.buffs) {
            if (b.type === 'slow') this.slowed = Math.max(this.slowed, b.value);
            if (b.type === 'stun') this.stunned = b.remaining;
            if (b.type === 'silence') this.silenced = b.remaining;
        }
    }

    addBuff(type, value, duration) {
        this.buffs.push({ type, value, remaining: duration });
    }

    update(dt) {
        this.updateBuffs(dt);
        if (this.attackCooldown > 0) this.attackCooldown = Math.max(0, this.attackCooldown - dt);
    }

    clampToMap(w, h) {
        this.x = Math.max(this.radius, Math.min(w - this.radius, this.x));
        this.y = Math.max(this.radius, Math.min(h - this.radius, this.y));
    }
}
