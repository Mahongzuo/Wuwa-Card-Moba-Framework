/**
 * MOBA Canvas 渲染引擎
 */
import { MOBA_CONFIG, MAP_DATA } from './MobaConfig.js';

export class MobaRenderer {
    constructor(canvas, minimapCanvas) {
        this.canvas = canvas;
        this.ctx = canvas.getContext('2d');
        this.miniCanvas = minimapCanvas;
        this.miniCtx = minimapCanvas ? minimapCanvas.getContext('2d') : null;
        this.minimapSize = 220;
        this.minimapScale = this.minimapSize / MOBA_CONFIG.MAP_WIDTH;
        this.heroImages = {};
        this.assetImages = {};
        this._imageLoadQueue = new Set();
        this._loadGameAssets();
    }

    _loadGameAssets() {
        const assets = {
            'tower_blue': '/moba_tower_blue.png',
            'tower_red': '/moba_tower_red.png',
            'minion_blue': '/moba_minion_blue.png',
            'minion_red': '/moba_minion_red.png',
            'monster': '/moba_monster.png',
            'crystal_blue': '/moba_base_blue.png',
            'crystal_red': '/moba_base_red.png',
            'grass': '/moba_grass.png',
            'road': '/moba_road.png',
            'river': '/moba_river.png',
            'tree': '/moba_tree.png'
        };
        for (const [key, url] of Object.entries(assets)) {
            const img = new Image();
            img.src = url;
            img.onload = () => { this.assetImages[key] = img; };
        }
    }

    loadHeroImage(name) {
        if (this.heroImages[name] || this._imageLoadQueue.has(name)) return;
        this._imageLoadQueue.add(name);
        const tryLoad = (paths, idx) => {
            if (idx >= paths.length) return;
            const img = new Image();
            img.src = paths[idx];
            img.onload = () => { this.heroImages[name] = img; };
            img.onerror = () => tryLoad(paths, idx + 1);
        };
        tryLoad([
            `/images/${name}/profile_image.png`,
            `/images/${name}/card_image.png`,
            `/images/${name}/poster_image.png`
        ], 0);
    }

    resize() {
        this.canvas.width = window.innerWidth;
        this.canvas.height = window.innerHeight;
    }

    render(game) {
        const cam = game.map.camera;
        const ctx = this.ctx;
        const cw = this.canvas.width;
        const ch = this.canvas.height;
        const scale = Math.min(cw / MOBA_CONFIG.VIEWPORT_W, ch / MOBA_CONFIG.VIEWPORT_H);

        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.fillStyle = '#000';
        ctx.fillRect(0, 0, cw, ch);

        const vpW = MOBA_CONFIG.VIEWPORT_W * scale;
        const vpH = MOBA_CONFIG.VIEWPORT_H * scale;
        const offsetX = (cw - vpW) / 2;
        const offsetY = (ch - vpH) / 2;

        ctx.save();
        ctx.translate(offsetX, offsetY);
        ctx.scale(scale, scale);

        ctx.beginPath();
        ctx.rect(0, 0, MOBA_CONFIG.VIEWPORT_W, MOBA_CONFIG.VIEWPORT_H);
        ctx.clip();

        ctx.fillStyle = MOBA_CONFIG.COLORS.mapBg;
        ctx.fillRect(0, 0, MOBA_CONFIG.VIEWPORT_W, MOBA_CONFIG.VIEWPORT_H);

        this._drawBackgroundGrass(cam);
        this._drawGrid(cam);
        this._drawLanePaths(cam);
        this._drawGrass(cam, game);
        this._drawFountains(cam);
        this._drawTowers(cam, game);
        this._drawCrystals(cam, game);
        this._drawMonsters(cam, game);
        this._drawMinions(cam, game);
        this._drawHeroes(cam, game);
        this._drawProjectiles(cam, game);
        this._drawVFX(cam, game);
        this._drawFloatingTexts(cam, game);
        this._drawKillFeed(game);

        ctx.restore();

        this._drawMinimap(game);
    }

    _drawGrid(cam) {
        const ctx = this.ctx;
        ctx.strokeStyle = 'rgba(255,255,255,0.03)';
        ctx.lineWidth = 1;
        const gridSize = 200;
        const startX = Math.floor(cam.x / gridSize) * gridSize;
        const startY = Math.floor(cam.y / gridSize) * gridSize;
        for (let x = startX; x < cam.x + cam.w + gridSize; x += gridSize) {
            const sx = x - cam.x;
            ctx.beginPath(); ctx.moveTo(sx, 0); ctx.lineTo(sx, cam.h); ctx.stroke();
        }
        for (let y = startY; y < cam.y + cam.h + gridSize; y += gridSize) {
            const sy = y - cam.y;
            ctx.beginPath(); ctx.moveTo(0, sy); ctx.lineTo(cam.w, sy); ctx.stroke();
        }
    }

    _drawBackgroundGrass(cam) {
        const ctx = this.ctx;
        const grassImg = this.assetImages['grass'];
        if (!grassImg || !grassImg.complete) return;

        if (!this._grassPattern) {
            this._grassPattern = ctx.createPattern(grassImg, 'repeat');
        }

        ctx.save();
        // Shift pattern to world coordinates and apply scale
        const scale = 0.2; // Denser grass pattern
        const matrix = new DOMMatrix()
            .translate(-cam.x, -cam.y)
            .scale(scale);
        this._grassPattern.setTransform(matrix);

        ctx.fillStyle = this._grassPattern;
        ctx.fillRect(0, 0, cam.w, cam.h);
        ctx.restore();
    }

    _drawLanePaths(cam) {
        const ctx = this.ctx;
        const roadImg = this.assetImages['road'];
        if (!roadImg || !roadImg.complete) {
            ctx.setLineDash([8, 12]);
            ctx.strokeStyle = MOBA_CONFIG.COLORS.lanePath;
            ctx.lineWidth = 2;
            for (const lane of ['top', 'mid', 'bot']) {
                const wps = MAP_DATA.lanes[lane].waypoints;
                ctx.beginPath();
                for (let i = 0; i < wps.length; i++) {
                    const s = cam.worldToScreen(wps[i].x, wps[i].y);
                    if (i === 0) ctx.moveTo(s.x, s.y);
                    else ctx.lineTo(s.x, s.y);
                }
                ctx.stroke();
            }
            ctx.setLineDash([]);
            return;
        }

        if (!this._roadPattern) {
            this._roadPattern = ctx.createPattern(roadImg, 'repeat');
        }

        ctx.save();
        const scale = 0.2; // Denser road pattern
        const matrix = new DOMMatrix()
            .translate(-cam.x, -cam.y)
            .scale(scale);
        this._roadPattern.setTransform(matrix);
        ctx.strokeStyle = this._roadPattern;
        ctx.lineWidth = 140; // Even wider roads
        ctx.lineJoin = 'round';
        ctx.lineCap = 'round';

        for (const lane of ['top', 'mid', 'bot']) {
            const wps = MAP_DATA.lanes[lane].waypoints;
            ctx.beginPath();
            for (let i = 0; i < wps.length; i++) {
                const s = cam.worldToScreen(wps[i].x, wps[i].y);
                if (i === 0) ctx.moveTo(s.x, s.y);
                else ctx.lineTo(s.x, s.y);
            }
            ctx.stroke();

            // Darker shadow for road depth
            ctx.save();
            ctx.globalAlpha = 0.3;
            ctx.strokeStyle = '#000';
            ctx.setLineDash([15, 25]);
            ctx.stroke();
            ctx.restore();
        }
        ctx.restore();
    }

    _drawGrass(cam, game) {
        const ctx = this.ctx;
        const grassImg = this.assetImages['grass'];
        for (const g of MAP_DATA.grass) {
            if (!cam.isVisible(g.x, g.y, 100)) continue;
            const s = cam.worldToScreen(g.x, g.y);

            if (grassImg) {
                // Disable tree clusters for now as they have white backgrounds
                // We'll rely on the tiled grass pattern until we have a transparent tree asset
                ctx.fillStyle = MOBA_CONFIG.COLORS.grass;
                ctx.globalAlpha = 0.3;
                ctx.beginPath();
                ctx.ellipse(s.x, s.y, g.w / 2, g.h / 2, 0, 0, Math.PI * 2);
                ctx.fill();
                ctx.globalAlpha = 1.0;
            } else {
                ctx.fillStyle = MOBA_CONFIG.COLORS.grass;
                ctx.beginPath();
                ctx.ellipse(s.x, s.y, g.w / 2, g.h / 2, 0, 0, Math.PI * 2);
                ctx.fill();
            }
        }
    }

    _drawFountains(cam) {
        const ctx = this.ctx;
        for (const team of ['blue', 'red']) {
            const f = MAP_DATA.fountains[team];
            if (!cam.isVisible(f.x, f.y, f.radius)) continue;
            const s = cam.worldToScreen(f.x, f.y);
            ctx.fillStyle = team === 'blue' ? 'rgba(68,136,255,0.15)' : 'rgba(255,68,68,0.15)';
            ctx.beginPath();
            ctx.arc(s.x, s.y, f.radius, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = team === 'blue' ? 'rgba(68,136,255,0.3)' : 'rgba(255,68,68,0.3)';
            ctx.lineWidth = 1;
            ctx.stroke();
        }
    }

    _drawTowers(cam, game) {
        const ctx = this.ctx;
        for (const tower of game.towers) {
            if (!tower.alive) continue;
            if (!cam.isVisible(tower.x, tower.y, 50)) continue;
            const s = cam.worldToScreen(tower.x, tower.y);

            ctx.setLineDash([4, 6]);
            ctx.strokeStyle = tower.team === 'blue' ? 'rgba(77,166,255,0.2)' : 'rgba(255,77,77,0.2)';
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.arc(s.x, s.y, tower.range, 0, Math.PI * 2);
            ctx.stroke();
            ctx.setLineDash([]);

            const color = tower.team === 'blue' ? MOBA_CONFIG.COLORS.blueTower : MOBA_CONFIG.COLORS.redTower;
            const towerImg = tower.team === 'blue' ? this.assetImages['tower_blue'] : this.assetImages['tower_red'];

            if (towerImg) {
                ctx.save();
                ctx.globalCompositeOperation = 'screen';
                // Render towers even larger for better visibility as requested
                const renderSize = tower.radius * 1.8;
                ctx.drawImage(towerImg, s.x - renderSize, s.y - renderSize, renderSize * 2, renderSize * 2);
                ctx.restore();
            } else {
                ctx.fillStyle = color;
                ctx.beginPath();
                ctx.arc(s.x, s.y, tower.radius, 0, Math.PI * 2);
                ctx.fill();
                ctx.strokeStyle = '#fff';
                ctx.lineWidth = 2;
                ctx.stroke();
            }

            if (tower.shieldActive) {
                ctx.strokeStyle = 'rgba(255,255,255,0.5)';
                ctx.lineWidth = 3;
                ctx.beginPath();
                ctx.arc(s.x, s.y, tower.radius + 5, 0, Math.PI * 2);
                ctx.stroke();
            }

            ctx.fillStyle = '#fff';
            ctx.font = '10px sans-serif';
            ctx.textAlign = 'center';
            const labels = { outer: '外塔', inner: '内塔', base: '基地塔' };
            ctx.fillText(labels[tower.towerType] || '', s.x, s.y + 3);

            this._drawHpBar(s.x, s.y - tower.radius - 10, tower.radius * 2, 4, tower.hp, tower.maxHp, color);
        }
    }

    _drawCrystals(cam, game) {
        const ctx = this.ctx;
        for (const crystal of game.crystals) {
            if (!crystal.alive) continue;
            if (!cam.isVisible(crystal.x, crystal.y, 120)) continue;
            const s = cam.worldToScreen(crystal.x, crystal.y);
            const color = crystal.team === 'blue' ? MOBA_CONFIG.COLORS.blueCrystal : MOBA_CONFIG.COLORS.redCrystal;
            const crystalImg = crystal.team === 'blue' ? this.assetImages['crystal_blue'] : this.assetImages['crystal_red'];

            const renderSize = crystal.radius * 1.8;

            if (crystalImg) {
                ctx.save();
                ctx.beginPath();
                ctx.arc(s.x, s.y, renderSize, 0, Math.PI * 2);
                ctx.clip();
                ctx.drawImage(crystalImg, s.x - renderSize, s.y - renderSize, renderSize * 2, renderSize * 2);
                ctx.restore();

                ctx.strokeStyle = color;
                ctx.lineWidth = 2;
                ctx.beginPath();
                ctx.arc(s.x, s.y, renderSize, 0, Math.PI * 2);
                ctx.stroke();
            } else {
                ctx.fillStyle = color;
                ctx.beginPath();
                ctx.arc(s.x, s.y, crystal.radius, 0, Math.PI * 2);
                ctx.fill();
                ctx.strokeStyle = '#fff';
                ctx.lineWidth = 3;
                ctx.stroke();
            }

            ctx.fillStyle = '#fff';
            ctx.font = 'bold 12px sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText(crystal.team === 'blue' ? '蓝方基地' : '红方基地', s.x, s.y + renderSize + 14);

            const hpBarWidth = crystal.radius * 2;
            this._drawHpBar(s.x, s.y - renderSize - 8, hpBarWidth, 5, crystal.hp, crystal.maxHp, color);
        }
    }

    _drawMonsters(cam, game) {
        const ctx = this.ctx;
        for (const m of game.monsters) {
            if (!m.alive) continue;
            if (!cam.isVisible(m.x, m.y, 40)) continue;
            const s = cam.worldToScreen(m.x, m.y);

            let color = MOBA_CONFIG.COLORS.monster;
            if (m.monsterType === 'redBuff' || m.monsterType === 'blueBuff') color = MOBA_CONFIG.COLORS.buffMonster;
            if (m.monsterType === 'boss' || m.monsterType === 'lord') color = MOBA_CONFIG.COLORS.boss;

            const monsterImg = this.assetImages['monster'];
            if (monsterImg) {
                ctx.save();
                ctx.globalCompositeOperation = 'screen';
                ctx.drawImage(monsterImg, s.x - m.radius, s.y - m.radius, m.radius * 2, m.radius * 2);
                ctx.restore();
            } else {
                ctx.fillStyle = color;
                ctx.beginPath();
                ctx.arc(s.x, s.y, m.radius, 0, Math.PI * 2);
                ctx.fill();
                ctx.strokeStyle = '#555';
                ctx.lineWidth = 1.5;
                ctx.stroke();
            }

            if (m.monsterType === 'boss' || m.monsterType === 'lord') {
                ctx.strokeStyle = '#ffd700';
                ctx.lineWidth = 2;
                ctx.beginPath();
                ctx.arc(s.x, s.y, m.radius + 4, 0, Math.PI * 2);
                ctx.stroke();
            }

            this._drawHpBar(s.x, s.y - m.radius - 8, m.radius * 2, 3, m.hp, m.maxHp, color);
        }
    }

    _drawMinions(cam, game) {
        const ctx = this.ctx;
        for (const entity of game.entities) {
            if (!entity.alive || entity.minionType === undefined) continue;
            if (!cam.isVisible(entity.x, entity.y, 20)) continue;
            const s = cam.worldToScreen(entity.x, entity.y);
            const color = entity.team === 'blue' ? MOBA_CONFIG.COLORS.blueMinion : MOBA_CONFIG.COLORS.redMinion;
            const minionImg = entity.team === 'blue' ? this.assetImages['minion_blue'] : this.assetImages['minion_red'];

            if (minionImg) {
                ctx.save();
                ctx.globalCompositeOperation = 'screen';
                ctx.drawImage(minionImg, s.x - entity.radius, s.y - entity.radius, entity.radius * 2, entity.radius * 2);
                ctx.restore();
            } else {
                ctx.fillStyle = color;
                ctx.beginPath();
                ctx.arc(s.x, s.y, entity.radius, 0, Math.PI * 2);
                ctx.fill();
            }

            if (entity.hp < entity.maxHp) {
                this._drawHpBar(s.x, s.y - entity.radius - 5, entity.radius * 2, 2, entity.hp, entity.maxHp, color);
            }
        }
    }

    _drawHeroes(cam, game) {
        const ctx = this.ctx;
        for (const hero of game.heroes) {
            this.loadHeroImage(hero.name);

            if (hero.dead) {
                this._drawDeadMarker(cam, hero);
                continue;
            }
            if (!cam.isVisible(hero.x, hero.y, 50)) continue;
            const s = cam.worldToScreen(hero.x, hero.y);
            const color = hero.team === 'blue' ? MOBA_CONFIG.COLORS.blueHero : MOBA_CONFIG.COLORS.redHero;
            const r = hero.radius;

            // Team color ring under hero (no white ring)
            ctx.strokeStyle = color;
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(s.x, s.y, r + 2, 0, Math.PI * 2);
            ctx.stroke();

            // Hero portrait (clipped circle)
            const img = this.heroImages[hero.name];
            if (img) {
                ctx.save();
                ctx.beginPath();
                ctx.arc(s.x, s.y, r, 0, Math.PI * 2);
                ctx.clip();
                ctx.drawImage(img, s.x - r, s.y - r, r * 2, r * 2);
                ctx.restore();
            } else {
                ctx.fillStyle = color;
                ctx.beginPath();
                ctx.arc(s.x, s.y, r, 0, Math.PI * 2);
                ctx.fill();
            }

            // Player highlight glow (subtle, no hard white ring)
            if (hero.isPlayerControlled) {
                ctx.shadowColor = '#66ccff';
                ctx.shadowBlur = 10;
                ctx.strokeStyle = 'rgba(100,200,255,0.5)';
                ctx.lineWidth = 2;
                ctx.beginPath();
                ctx.arc(s.x, s.y, r + 2, 0, Math.PI * 2);
                ctx.stroke();
                ctx.shadowBlur = 0;

                ctx.setLineDash([3, 5]);
                ctx.strokeStyle = 'rgba(255,255,255,0.12)';
                ctx.lineWidth = 1;
                ctx.beginPath();
                ctx.arc(s.x, s.y, hero.attackRange + r, 0, Math.PI * 2);
                ctx.stroke();
                ctx.setLineDash([]);
            }

            // Flash pending
            if (hero.flashPending) {
                ctx.strokeStyle = '#00ff88';
                ctx.lineWidth = 2;
                ctx.setLineDash([4, 4]);
                ctx.beginPath();
                ctx.arc(s.x, s.y, r + 8, 0, Math.PI * 2);
                ctx.stroke();
                ctx.setLineDash([]);
            }

            // Name below hero
            ctx.fillStyle = '#fff';
            ctx.font = 'bold 10px sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText(hero.name, s.x, s.y + r + 14);

            // Level badge
            ctx.fillStyle = '#000';
            ctx.beginPath();
            ctx.arc(s.x + r - 2, s.y - r + 2, 9, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#ffd700';
            ctx.font = 'bold 10px sans-serif';
            ctx.fillText(hero.level, s.x + r - 2, s.y - r + 5);

            // HP bar
            this._drawHpBar(s.x, s.y - r - 14, r * 2 + 10, 5, hero.hp, hero.maxHp, color);

            // Shield
            if (hero.passiveState?.shieldHp > 0) {
                ctx.strokeStyle = 'rgba(255,255,100,0.6)';
                ctx.lineWidth = 2;
                ctx.beginPath();
                ctx.arc(s.x, s.y, r + 5, 0, Math.PI * 2);
                ctx.stroke();
            }

            // Buff dots
            let buffY = s.y + r + 22;
            if (hero.buffs.find(b => b.type === 'redBuff')) {
                ctx.fillStyle = '#ff4400';
                ctx.beginPath(); ctx.arc(s.x - 8, buffY, 4, 0, Math.PI * 2); ctx.fill();
            }
            if (hero.buffs.find(b => b.type === 'blueBuff')) {
                ctx.fillStyle = '#4488ff';
                ctx.beginPath(); ctx.arc(s.x + 8, buffY, 4, 0, Math.PI * 2); ctx.fill();
            }
        }
    }

    _drawDeadMarker(cam, hero) {
        if (!cam.isVisible(hero.x, hero.y, 30)) return;
        const s = cam.worldToScreen(hero.x, hero.y);
        const ctx = this.ctx;
        ctx.globalAlpha = 0.4;
        const img = this.heroImages[hero.name];
        const r = hero.radius * 0.6;
        if (img) {
            ctx.save();
            ctx.beginPath(); ctx.arc(s.x, s.y, r, 0, Math.PI * 2); ctx.clip();
            ctx.drawImage(img, s.x - r, s.y - r, r * 2, r * 2);
            ctx.restore();
        } else {
            ctx.fillStyle = '#666';
            ctx.beginPath(); ctx.arc(s.x, s.y, r, 0, Math.PI * 2); ctx.fill();
        }
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 12px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`${Math.ceil(hero.reviveTimer / 1000)}s`, s.x, s.y + 4);
        ctx.globalAlpha = 1;
    }

    _drawProjectiles(cam, game) {
        const ctx = this.ctx;
        for (const p of game.projectiles) {
            if (!p.alive) continue;
            if (!cam.isVisible(p.x, p.y, 20)) continue;
            const s = cam.worldToScreen(p.x, p.y);
            ctx.fillStyle = p.color || '#ffaa00';
            ctx.beginPath();
            ctx.arc(s.x, s.y, p.radius, 0, Math.PI * 2);
            ctx.fill();
        }
    }

    _drawVFX(cam, game) {
        const ctx = this.ctx;
        for (const v of game.vfxList) {
            if (!cam.isVisible(v.x, v.y, v.radius + 50)) continue;
            const s = cam.worldToScreen(v.x, v.y);
            const progress = v.elapsed / v.duration;

            if (v.type === 'autoAttack') {
                ctx.globalAlpha = 1 - progress;
                ctx.strokeStyle = v.color;
                ctx.lineWidth = 2;
                const r = v.radius * (0.5 + progress * 0.8);
                ctx.beginPath();
                for (let i = 0; i < 4; i++) {
                    const angle = (i / 4) * Math.PI * 2 + progress * Math.PI;
                    const len = r * 0.8;
                    ctx.moveTo(s.x + Math.cos(angle) * r * 0.3, s.y + Math.sin(angle) * r * 0.3);
                    ctx.lineTo(s.x + Math.cos(angle) * len, s.y + Math.sin(angle) * len);
                }
                ctx.stroke();
                ctx.globalAlpha = 1;
            } else if (v.type === 'skillQ') {
                ctx.globalAlpha = (1 - progress) * 0.5;
                const r = v.radius * progress;
                ctx.strokeStyle = v.color;
                ctx.lineWidth = 3;
                ctx.beginPath();
                ctx.arc(s.x, s.y, r, 0, Math.PI * 2);
                ctx.stroke();
                ctx.strokeStyle = v.color;
                ctx.lineWidth = 1.5;
                ctx.beginPath();
                ctx.arc(s.x, s.y, r * 0.6, 0, Math.PI * 2);
                ctx.stroke();
                ctx.globalAlpha = 1;
            } else if (v.type === 'skillR') {
                ctx.globalAlpha = (1 - progress) * 0.6;
                const r = v.radius * (0.3 + progress * 0.7);
                const grad = ctx.createRadialGradient(s.x, s.y, 0, s.x, s.y, r);
                grad.addColorStop(0, v.color);
                grad.addColorStop(1, 'transparent');
                ctx.fillStyle = grad;
                ctx.beginPath();
                ctx.arc(s.x, s.y, r, 0, Math.PI * 2);
                ctx.fill();
                ctx.strokeStyle = v.color;
                ctx.lineWidth = 2;
                for (let i = 0; i < 6; i++) {
                    const a = (i / 6) * Math.PI * 2 + progress * Math.PI * 3;
                    ctx.beginPath();
                    ctx.moveTo(s.x, s.y);
                    ctx.lineTo(s.x + Math.cos(a) * r * 1.2, s.y + Math.sin(a) * r * 1.2);
                    ctx.stroke();
                }
                ctx.globalAlpha = 1;
            }
        }
    }

    _drawFloatingTexts(cam, game) {
        const ctx = this.ctx;
        for (const ft of game.floatingTexts) {
            if (!cam.isVisible(ft.x, ft.y, 50)) continue;
            const s = cam.worldToScreen(ft.x, ft.y);
            const progress = ft.elapsed / ft.duration;
            ctx.globalAlpha = 1 - progress;
            ctx.font = `bold ${ft.size || 14}px sans-serif`;
            ctx.textAlign = 'center';
            ctx.strokeStyle = '#000';
            ctx.lineWidth = 3;
            ctx.strokeText(ft.text, s.x, s.y - progress * 40);
            ctx.fillStyle = ft.color || '#ff4444';
            ctx.fillText(ft.text, s.x, s.y - progress * 40);
            ctx.globalAlpha = 1;
        }
    }

    _drawKillFeed(game) {
        const ctx = this.ctx;
        const feed = game.killFeed;
        if (!feed || feed.length === 0) return;

        let y = 60;
        for (let i = feed.length - 1; i >= 0; i--) {
            const entry = feed[i];
            const alpha = Math.max(0, 1 - entry.elapsed / 6000);
            ctx.globalAlpha = alpha;

            ctx.fillStyle = 'rgba(0,0,0,0.55)';
            const textW = 220;
            ctx.fillRect(10, y, textW, 24);

            ctx.font = 'bold 11px sans-serif';
            ctx.textAlign = 'left';
            ctx.fillStyle = entry.killerTeam === 'blue' ? '#4488ff' : '#ff4444';
            ctx.fillText(entry.killerName, 16, y + 16);

            const killerW = ctx.measureText(entry.killerName).width;
            ctx.fillStyle = '#999';
            ctx.font = '11px sans-serif';
            ctx.fillText(' 击杀 ', 16 + killerW, y + 16);

            const midW = ctx.measureText(' 击杀 ').width;
            ctx.font = 'bold 11px sans-serif';
            ctx.fillStyle = entry.victimTeam === 'blue' ? '#4488ff' : '#ff4444';
            ctx.fillText(entry.victimName, 16 + killerW + midW, y + 16);

            y += 28;
            ctx.globalAlpha = 1;
        }
    }

    _drawHpBar(cx, y, w, h, hp, maxHp, color) {
        const ctx = this.ctx;
        const x = cx - w / 2;
        ctx.fillStyle = 'rgba(0,0,0,0.6)';
        ctx.fillRect(x, y, w, h);
        const ratio = Math.max(0, hp / maxHp);
        ctx.fillStyle = ratio > 0.5 ? color : ratio > 0.25 ? '#ffaa00' : '#ff3333';
        ctx.fillRect(x, y, w * ratio, h);
    }

    // ── Minimap ──
    _drawMinimap(game) {
        if (!this.miniCtx) return;
        const ctx = this.miniCtx;
        const s = this.minimapScale;
        const size = this.minimapSize;

        ctx.fillStyle = '#111';
        ctx.fillRect(0, 0, size, size);

        ctx.strokeStyle = 'rgba(255,255,255,0.15)';
        ctx.lineWidth = 1;
        for (const lane of ['top', 'mid', 'bot']) {
            const wps = MAP_DATA.lanes[lane].waypoints;
            ctx.beginPath();
            for (let i = 0; i < wps.length; i++) {
                if (i === 0) ctx.moveTo(wps[i].x * s, wps[i].y * s);
                else ctx.lineTo(wps[i].x * s, wps[i].y * s);
            }
            ctx.stroke();
        }

        for (const tower of game.towers) {
            if (!tower.alive) continue;
            ctx.fillStyle = tower.team === 'blue' ? '#4da6ff' : '#ff4d4d';
            ctx.fillRect(tower.x * s - 2, tower.y * s - 2, 4, 4);
        }

        for (const c of game.crystals) {
            if (!c.alive) continue;
            ctx.fillStyle = c.team === 'blue' ? '#66ccff' : '#ff6666';
            ctx.fillRect(c.x * s - 3, c.y * s - 3, 6, 6);
        }

        for (const m of game.monsters) {
            const mx = m.homeX * s;
            const my = m.homeY * s;
            let color = '#888';
            if (m.monsterType === 'redBuff' || m.monsterType === 'blueBuff') color = '#ff8800';
            if (m.monsterType === 'boss' || m.monsterType === 'lord') color = '#ffd700';
            if (m.alive) {
                ctx.fillStyle = color;
                ctx.beginPath();
                ctx.arc(mx, my, m.monsterType === 'boss' || m.monsterType === 'lord' ? 4 : 2.5, 0, Math.PI * 2);
                ctx.fill();
            } else {
                ctx.strokeStyle = 'rgba(128,128,128,0.4)';
                ctx.lineWidth = 1;
                ctx.beginPath();
                ctx.arc(mx, my, 2.5, 0, Math.PI * 2);
                ctx.stroke();
            }
        }

        for (const e of game.entities) {
            if (!e.alive || e.minionType === undefined) continue;
            ctx.fillStyle = e.team === 'blue' ? 'rgba(119,153,255,0.6)' : 'rgba(255,119,153,0.6)';
            ctx.fillRect(e.x * s - 1, e.y * s - 1, 2, 2);
        }

        for (const h of game.heroes) {
            if (h.dead) continue;
            ctx.fillStyle = h.team === 'blue' ? '#4488ff' : '#ff4444';
            ctx.beginPath();
            ctx.arc(h.x * s, h.y * s, h.isPlayerControlled ? 4 : 3, 0, Math.PI * 2);
            ctx.fill();
            if (h.isPlayerControlled) {
                ctx.strokeStyle = '#fff';
                ctx.lineWidth = 1;
                ctx.stroke();
            }
        }

        const cam = game.map.camera;
        ctx.strokeStyle = 'rgba(255,255,255,0.5)';
        ctx.lineWidth = 1;
        ctx.strokeRect(cam.x * s, cam.y * s, cam.w * s, cam.h * s);
    }
}
