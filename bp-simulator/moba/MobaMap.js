/**
 * MOBA 地图 + 相机系统
 */
import { MOBA_CONFIG, MAP_DATA } from './MobaConfig.js';

export class Camera {
    constructor() {
        this.x = 0;
        this.y = 0;
        this.w = MOBA_CONFIG.VIEWPORT_W;
        this.h = MOBA_CONFIG.VIEWPORT_H;
        this.overrideTarget = null;
        this._overrideTimer = 0;
    }

    follow(entity) {
        if (this.overrideTarget) {
            this.x = this.overrideTarget.x - this.w / 2;
            this.y = this.overrideTarget.y - this.h / 2;
        } else {
            this.x = entity.x - this.w / 2;
            this.y = entity.y - this.h / 2;
        }
        this.x = Math.max(0, Math.min(MOBA_CONFIG.MAP_WIDTH - this.w, this.x));
        this.y = Math.max(0, Math.min(MOBA_CONFIG.MAP_HEIGHT - this.h, this.y));
    }

    lookAt(worldX, worldY) {
        this.overrideTarget = { x: worldX, y: worldY };
    }

    clearOverride() {
        this.overrideTarget = null;
    }

    worldToScreen(wx, wy) {
        return { x: wx - this.x, y: wy - this.y };
    }

    screenToWorld(sx, sy) {
        return { x: sx + this.x, y: sy + this.y };
    }

    isVisible(wx, wy, margin = 100) {
        return wx >= this.x - margin && wx <= this.x + this.w + margin &&
               wy >= this.y - margin && wy <= this.y + this.h + margin;
    }
}

export class MobaMap {
    constructor(mode) {
        this.mode = mode;
        this.width = MOBA_CONFIG.MAP_WIDTH;
        this.height = MOBA_CONFIG.MAP_HEIGHT;
        this.camera = new Camera();
    }

    getActiveLanes() {
        if (this.mode === '1v1') return ['mid'];
        return ['top', 'mid', 'bot'];
    }

    getLaneWaypoints(lane) {
        return MAP_DATA.lanes[lane]?.waypoints || [];
    }

    getReversedWaypoints(lane) {
        return [...this.getLaneWaypoints(lane)].reverse();
    }

    getTowersForTeam(team) {
        const data = MAP_DATA.towers[team];
        if (!data) return [];
        const result = [];
        for (const lane of ['top', 'mid', 'bot']) {
            if (data[lane]) {
                for (const t of data[lane]) {
                    result.push({ ...t, lane, team });
                }
            }
        }
        if (data.base) {
            for (const t of data.base) {
                result.push({ ...t, lane: 'base', team });
            }
        }
        return result;
    }

    getCrystal(team) {
        return MAP_DATA.crystals[team];
    }

    getJungleCamps() {
        return MAP_DATA.jungleCamps;
    }

    getBosses() {
        const result = [MAP_DATA.bosses.boss];
        if (this.mode === '3v3') result.push(MAP_DATA.bosses.lord);
        return result;
    }

    getGrass() {
        return MAP_DATA.grass;
    }

    getFountain(team) {
        return MAP_DATA.fountains[team];
    }

    isInFountain(entity, team) {
        const f = this.getFountain(team);
        const dx = entity.x - f.x;
        const dy = entity.y - f.y;
        return Math.sqrt(dx * dx + dy * dy) <= f.radius;
    }

    isInGrass(x, y) {
        for (const g of MAP_DATA.grass) {
            const dx = x - g.x;
            const dy = y - g.y;
            if (Math.abs(dx) < g.w / 2 && Math.abs(dy) < g.h / 2) return true;
        }
        return false;
    }
}
