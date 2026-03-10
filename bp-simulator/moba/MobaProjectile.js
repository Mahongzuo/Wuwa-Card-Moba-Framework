/**
 * MOBA 技能弹道/投射物
 */
export class MobaProjectile {
    constructor({ x, y, targetX, targetY, speed, radius, team, damage, range, color }) {
        this.x = x;
        this.y = y;
        this.radius = radius || 8;
        this.team = team;
        this.damage = damage || 0;
        this.color = color || '#ffaa00';
        this.alive = true;
        this.speed = speed || 600;

        const dx = targetX - x;
        const dy = targetY - y;
        const dist = Math.sqrt(dx * dx + dy * dy) || 1;
        this.vx = (dx / dist) * this.speed;
        this.vy = (dy / dist) * this.speed;

        this.maxTravel = range || 500;
        this.traveled = 0;
    }

    update(dt) {
        if (!this.alive) return;
        const step = this.speed * dt / 1000;
        this.x += this.vx * dt / 1000;
        this.y += this.vy * dt / 1000;
        this.traveled += step;

        if (this.traveled >= this.maxTravel) this.alive = false;
        if (this.x < 0 || this.x > 5000 || this.y < 0 || this.y > 5000) this.alive = false;
    }

    collidesWith(entity) {
        const dx = this.x - entity.x;
        const dy = this.y - entity.y;
        return Math.sqrt(dx * dx + dy * dy) < this.radius + entity.radius;
    }
}
