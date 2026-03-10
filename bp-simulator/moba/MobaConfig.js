/**
 * MOBA 模式 - 所有数值配置
 */

export const MOBA_CONFIG = {
    MAP_WIDTH: 5000,
    MAP_HEIGHT: 5000,
    VIEWPORT_W: 1200,
    VIEWPORT_H: 800,
    TICK_RATE: 16, // ~60fps

    // ── 等级系统 ──
    MAX_LEVEL: 15,
    LEVEL_XP: [0, 100, 150, 200, 260, 330, 410, 500, 600, 710, 830, 960, 1100, 1250, 1420],
    PASSIVE_XP_PER_SEC: 6,
    PASSIVE_GOLD_PER_SEC: 2,
    INITIAL_GOLD: 500,

    getStatsAtLevel(baseStats, level) {
        const g = 0.4 + 0.6 * (level - 1) / 14;
        return {
            hp: Math.floor(baseStats.hp * g),
            atk: Math.floor(baseStats.atk * g),
            def: Math.floor(baseStats.def * g)
        };
    },

    getReviveTime(level) {
        if (level <= 5) return 3 + level * 2;
        if (level <= 10) return 5 + level * 2;
        return 10 + level * 2;
    },

    // ── 移动速度（按武器类型区分，近战快远程慢） ──
    HERO_MOVE_SPEED: 260,
    WEAPON_SPEED: {
        '臂铠': 310, '迅刀': 300, '长刃': 285, '佩枪': 265, '音感仪': 245
    },
    DEFAULT_MOVE_SPEED: 270,
    FLASH_DISTANCE: 300,
    FLASH_COOLDOWN: 60000,

    // ── 技能 ──
    SKILL_ADAPTATION: {
        autoAttack: { multiplierScale: 0.25, interval: 800 },
        skill: { multiplierScale: 0.60, baseCooldown: 10000, range: 350 },
        ultimate: { multiplierScale: 0.50, baseCooldown: 50000, range: 420 }
    },

    WEAPON_RANGE: {
        '臂铠': 110, '迅刀': 115, '长刃': 140, '佩枪': 200, '音感仪': 260
    },
    DEFAULT_ATTACK_RANGE: 140,

    // ── 伤害公式 ──
    FIVE_STARS: [
        '守岸人', '椿', '相里要', '长离', '今汐', '吟霖', '忌炎',
        '鉴心', '卡卡罗', '安可', '维里奈', '凌阳', '折枝',
        '卡提希娅', '西格莉卡', '陆·赫斯', '嘉贝莉娜', '珂莱塔',
        '漂泊者-女-气动', '漂泊者-男-气动', '漂泊者-女-湮灭',
        '漂泊者-男-湮灭', '漂泊者-女-衍射', '漂泊者-男-衍射'
    ],
    HP_SCALERS: ['卡提希娅', '守岸人', '莫宁', '维里奈'],
    HP_SCALE_FACTOR: 0.12,
    RARITY_MOD_5: 1.15,
    RARITY_MOD_4: 0.9,
    ELEM_ADVANTAGE: 1.2,
    ELEM_DISADVANTAGE: 0.85,
    DEF_BASE_K: 800,
    DEF_K_PER_LEVEL: 40,
    LEVEL_DIFF_MOD: 0.025,

    // ── 泉水 ──
    FOUNTAIN_HEAL_PERCENT: 0.08,
    FOUNTAIN_RADIUS: 200,

    // ── 兵线小兵 ──
    MINION_WAVE_INTERVAL: 30000,
    MINION_GROWTH_PER_MIN: 0.05,
    MINIONS: {
        melee: { count: 3, hp: 600, atk: 35, def: 15, speed: 180, range: 80, radius: 25, xpBase: 45, xpPerMin: 5, goldBase: 25, goldPerMin: 2 },
        ranged: { count: 2, hp: 400, atk: 45, def: 8, speed: 180, range: 300, radius: 25, xpBase: 35, xpPerMin: 4, goldBase: 20, goldPerMin: 2 },
        siege: { count: 1, hp: 1000, atk: 60, def: 25, speed: 150, range: 250, radius: 35, xpBase: 100, xpPerMin: 8, goldBase: 65, goldPerMin: 5, everyNWaves: 3 }
    },

    // ── 野怪 ──
    MONSTERS: {
        small: { hp: 800, atk: 40, def: 20, atkInterval: 1200, aggroRange: 400, leashRange: 450, xp: 60, gold: 45, respawn: 60000, radius: 35 },
        medium: { hp: 1500, atk: 65, def: 40, atkInterval: 1000, aggroRange: 450, leashRange: 500, xp: 120, gold: 85, respawn: 75000, radius: 45 },
        redBuff: { hp: 2500, atk: 85, def: 55, atkInterval: 1000, aggroRange: 500, leashRange: 550, xp: 200, gold: 120, respawn: 90000, radius: 55 },
        blueBuff: { hp: 2500, atk: 75, def: 65, atkInterval: 1000, aggroRange: 500, leashRange: 550, xp: 200, gold: 120, respawn: 90000, radius: 55 },
        boss: { hp: 5000, atk: 110, def: 80, atkInterval: 800, aggroRange: 600, leashRange: 700, xp: 450, gold: 300, respawn: 120000, radius: 80, hpPerMin: 200, atkPerMin: 5, defPerMin: 3 },
        lord: { hp: 8000, atk: 150, def: 100, atkInterval: 700, aggroRange: 600, leashRange: 700, xp: 700, gold: 500, respawn: 180000, radius: 80, hpPerMin: 300, atkPerMin: 8, defPerMin: 5 }
    },

    BUFFS: {
        red: { duration: 60000, atkBonus: 0.15, slowPercent: 0.20, slowDuration: 2000 },
        blue: { duration: 60000, cdrPercent: 0.20, regenPercent: 0.02 },
        boss: { duration: 90000, atkBonus: 0.10, defBonus: 0.10 },
        lord: { duration: 90000, minionAtkBonus: 0.30, minionHpBonus: 0.30 }
    },

    // ── 防御塔 ──
    TOWERS: {
        outer: { hp: 3500, atk: 220, range: 600, atkInterval: 1000, armorPen: 0.30, radius: 60 },
        inner: { hp: 4500, atk: 280, range: 600, atkInterval: 800, armorPen: 0.40, radius: 60 },
        base: { hp: 5500, atk: 350, range: 650, atkInterval: 700, armorPen: 0.50, radius: 60 }
    },
    TOWER_RAMP_PER_HIT: 0.25,
    TOWER_RAMP_MAX: 1.0,
    TOWER_SHIELD_DURATION: 180000,

    // ── 水晶 ──
    CRYSTAL: { hp: 4500, radius: 80, regenPercent: 0.01, regenDelay: 10000 },

    // ── 击杀奖励 ──
    XP_HERO_KILL_BASE: 250,
    XP_HERO_KILL_PER_LEVEL: 50,
    GOLD_HERO_KILL_BASE: 300,
    GOLD_HERO_KILL_PER_LEVEL: 30,
    XP_ASSIST_RATIO: 0.60,
    GOLD_ASSIST_RATIO: 0.50,
    XP_ASSIST_WINDOW: 10000,

    // ── 装备配置 ──
    EQUIPMENT_TIERS: {
        white: { color: '#ffffff', bonusMult: 1.0, costRange: [0, 500] },
        green: { color: '#44ff44', bonusMult: 1.5, costRange: [501, 1200] },
        blue: { color: '#4488ff', bonusMult: 2.2, costRange: [1201, 2400] },
        purple: { color: '#cc44ff', bonusMult: 3.2, costRange: [2401, 4000] },
        gold: { color: '#ffcc44', bonusMult: 4.8, costRange: [4001, 9999] }
    },
    EQUIPMENT_STATS: {
        hp: 400,
        atk: 30,
        skillDmg: 0.10,
        ultDmg: 0.15,
        def: 20
    },

    SHOP_ITEMS: [
        // 白色
        { name: '粗制长刃', tier: 'white', cost: 200, stats: { atk: 15 } },
        { name: '训练臂铠', tier: 'white', cost: 200, stats: { hp: 200 } },
        // 绿色
        { name: '卫兵佩枪', tier: 'green', cost: 600, stats: { atk: 35, skillDmg: 0.05 } },
        { name: '流浪者刀', tier: 'green', cost: 600, stats: { atk: 30, ultDmg: 0.08 } },
        // 蓝色
        { name: '今州迅刀', tier: 'blue', cost: 1400, stats: { atk: 70, skillDmg: 0.12, hp: 400 } },
        { name: '夜色音感仪', tier: 'blue', cost: 1400, stats: { atk: 60, ultDmg: 0.15, def: 40 } },
        // 紫色
        { name: '不归孤军', tier: 'purple', cost: 2800, stats: { atk: 120, skillDmg: 0.20, hp: 800 } },
        { name: '奇幻变奏', tier: 'purple', cost: 2800, stats: { atk: 100, ultDmg: 0.25, def: 80 } },
        // 金色 (Exclusive Weapons)
        { name: '苍鳞千嶂', tier: 'gold', cost: 5000, stats: { atk: 250, skillDmg: 0.35, ultDmg: 0.35, hp: 1500 } },
        { name: '掣傀之手', tier: 'gold', cost: 5000, stats: { atk: 220, skillDmg: 0.45, hp: 1200, def: 150 } },
        { name: '时和岁稔', tier: 'gold', cost: 5000, stats: { atk: 280, ultDmg: 0.50, hp: 1000 } },
        { name: '赫奕流明', tier: 'gold', cost: 5000, stats: { atk: 260, skillDmg: 0.40, ultDmg: 0.30 } }
    ],

    // ── 颜色 ──
    COLORS: {
        blueTower: '#4da6ff', redTower: '#ff4d4d',
        blueCrystal: '#66ccff', redCrystal: '#ff6666',
        blueHero: '#4488ff', redHero: '#ff4444',
        blueMinion: '#7799ff', redMinion: '#ff7799',
        monster: '#888888', buffMonster: '#ff8800',
        boss: '#ffd700', grass: 'rgba(51,170,51,0.4)',
        lanePath: 'rgba(255,255,255,0.13)',
        mapBg: '#1a2a1a'
    },

    HERO_RADIUS: 45,
};

// ── 51 角色被动 ──
export const PASSIVE_DEFS = {
    '西格莉卡': { id: 'stormCombo', name: '风暴连击', type: 'dmgStack', stackPercent: 0.04, maxStacks: 5, resetOnSwitch: true },
    '卡卡罗': { id: 'lethalScent', name: '致命嗅觉', type: 'executeDmg', hpThreshold: 0.3, bonusDmg: 0.3 },
    '忌炎': { id: 'blazeBlade', name: '燃尽之刃', type: 'nthHitTrue', every: 4, trueDmgPercent: 0.8 },
    '长离': { id: 'flameAfter', name: '烈焰余韵', type: 'postSkillAA', bonusAA: 3, bonusDmg: 0.15 },
    '安可': { id: 'flameReso', name: '焰心共鸣', type: 'atkSpeedOnSkill', speedBonus: 0.25, duration: 4000 },
    '鉴心': { id: 'thunderPen', name: '雷霆贯穿', type: 'armorPen', penPercent: 0.15 },
    '凌阳': { id: 'icePierce', name: '冰晶穿刺', type: 'bonusVsSlow', bonusDmg: 0.2 },
    '相里要': { id: 'overload', name: '超载芯片', type: 'postSkillAADouble' },
    '陆·赫斯': { id: 'lightJudge', name: '光之裁定', type: 'combatRamp', perSec: 0.03, maxBonus: 0.15, combatTime: 5000 },
    '嘉贝莉娜': { id: 'blazeChase', name: '炽焰追击', type: 'killResetQ', speedBonus: 0.3, speedDuration: 3000 },
    '珂莱塔': { id: 'melodyAmp', name: '旋律增幅', type: 'skillStack', stackPercent: 0.08, maxStacks: 3, decayTime: 5000 },
    '今汐': { id: 'coldPulse', name: '寒潮脉冲', type: 'markDetonate', markDuration: 3000, detonateDmg: 0.4 },
    '漂泊者-女-气动': { id: 'swiftStep', name: '疾风步', type: 'aaSpeedBuff', speedBonus: 0.15, duration: 2000 },
    '漂泊者-男-气动': { id: 'skySlash', name: '裂空斩', type: 'aoeNoFalloff', rangeBonus: 0.2 },
    '漂泊者-女-湮灭': { id: 'voidErosion', name: '虚空侵蚀', type: 'dot', dotPercent: 0.05, dotDuration: 3000 },
    '漂泊者-男-湮灭': { id: 'shadowPen', name: '暗影穿透', type: 'firstHitBonus', bonusDmg: 0.25 },
    '漂泊者-女-衍射': { id: 'prismLight', name: '折光棱镜', type: 'debuffZone', zoneDuration: 3000, dmgAmp: 0.10, zoneRadius: 150 },
    '漂泊者-男-衍射': { id: 'focusLens', name: '聚光透镜', type: 'critStack', critPerStack: 0.05, maxStacks: 5, critDmg: 1.5 },
    '椿': { id: 'immortal', name: '不朽花', type: 'deathSave', hpThreshold: 0.20, healPercent: 0.15, cooldown: 180000 },
    '折枝': { id: 'photoShield', name: '光合护盾', type: 'oocShield', delay: 4000, shieldPercent: 0.10 },
    '卡提希娅': { id: 'deepShelter', name: '深海庇护', type: 'fatalReduce', reducePercent: 0.30, defBuff: 0.20, defDuration: 8000 },
    '守岸人': { id: 'rockWill', name: '磐石意志', type: 'defPerHpLost', per10Percent: 0.03, maxBonus: 0.30 },
    '夏空': { id: 'windDodge', name: '疾风回旋', type: 'postFlashDR', drPercent: 0.20, duration: 3000 },
    '维里奈': { id: 'lifeBloom', name: '生命绽放', type: 'oocRegen', delay: 3000, regenPercent: 0.025 },
    '白芷': { id: 'healZone', name: '治愈领域', type: 'skillHealAlly', healPercent: 0.08 },
    '莫宁': { id: 'dawnBlessing', name: '晨曦庇佑', type: 'auraRegen', range: 500, regenPercent: 0.005 },
    '桃祈': { id: 'spiritInfuse', name: '灵力灌注', type: 'lifeSteal', stealPercent: 0.10 },
    '吟霖': { id: 'frostTouch', name: '霜冻之触', type: 'stackFreeze', slowPercent: 0.20, slowDuration: 1500, freezeStacks: 3, freezeDuration: 1000 },
    '菲比': { id: 'soundDisrupt', name: '音波干扰', type: 'skillSilence', silenceDuration: 1500 },
    '釉瑚': { id: 'slimeTrap', name: '粘液陷阱', type: 'aaSlow', slowPercent: 0.30, zoneDuration: 3000, zoneRadius: 80 },
    '散华': { id: 'iceMark', name: '冰刃标记', type: 'dmgMark', markDuration: 4000, dmgAmp: 0.10 },
    '秧秧': { id: 'chainLightning', name: '雷电链接', type: 'chainDmg', chainRange: 300, maxChains: 2, chainDmg: 0.30 },
    '坎特蕾拉': { id: 'toxicSpread', name: '毒雾扩散', type: 'poisonDot', dotPerSec: 0.03, dotDuration: 5000 },
    '琳奈': { id: 'precisionCut', name: '精准切割', type: 'backstab', bonusDmg: 0.20, slowPercent: 0.25, slowDuration: 2000 },
    '弗洛洛': { id: 'petFollow', name: '小跟班', type: 'petDps', dpsPercent: 0.15 },
    '千咲': { id: 'flowerPath', name: '花之径', type: 'trailEffect', healPercent: 0.01, slowPercent: 0.15, trailDuration: 3000 },
    '尤诺': { id: 'gravityField', name: '重力场', type: 'autoZone', cooldown: 15000, radius: 300, duration: 3000, slowPercent: 0.35 },
    '奥古斯塔': { id: 'chargeHorn', name: '冲锋号角', type: 'momentumStrike', chargeTime: 2000, bonusDmg: 0.25, knockback: 100 },
    '灯灯': { id: 'flare', name: '照明弹', type: 'autoReveal', cooldown: 20000, radius: 600, duration: 3000 },
    '布兰特': { id: 'heavyCharge', name: '重击蓄力', type: 'standStrike', chargeTime: 1500, bonusDmg: 0.50, stunDuration: 800 },
    '炽霞': { id: 'burnTrail', name: '灼烧之路', type: 'skillFireTrail', duration: 4000, dpsPercent: 0.08 },
    '洛可可': { id: 'melodyShield', name: '旋律护盾', type: 'autoShieldAlly', cooldown: 12000, shieldPercent: 0.06 },
    '仇远': { id: 'shadowStep', name: '暗影步', type: 'flashCDR', minionKill: 5000, heroKill: 15000 },
    '卜灵': { id: 'ghostSight', name: '幽灵视界', type: 'killVision', duration: 3000 },
    '爱弥斯': { id: 'flameLeap', name: '火焰跃迁', type: 'flashFireZone', radius: 200, duration: 3000, dpsPercent: 0.10 },
    '秋水': { id: 'phantomClone', name: '幻影分身', type: 'lowHpClone', hpThreshold: 0.40, cloneDuration: 4000, cloneDmg: 0.30, cooldown: 90000 },
    '丹瑾': { id: 'starBless', name: '星辰护佑', type: 'minionKillStacks', killsPerStack: 5, maxStacks: 3, statBonus: 0.03 },
    '渊武': { id: 'rageCharge', name: '怒气积蓄', type: 'rageQ', bonusDmg: 0.60 },
    '露帕': { id: 'moonCharge', name: '月光充能', type: 'dayNight', nightStart: 8, nightEnd: 18, nightBonus: 0.08, dayCDR: 0.10 },
    '莫特斐': { id: 'turret', name: '工程炮台', type: 'placeTurret', cooldown: 25000, dpsPercent: 0.20, turretDuration: 10000, maxTurrets: 1 },
    '赞妮': { id: 'soundReso', name: '音律共振', type: 'allySpeedOnHit', speedBonus: 0.10, duration: 3000, range: 400 }
};

// ── 地图数据 ──
export const MAP_DATA = {
    blueBase: { x: 400, y: 400 },
    redBase: { x: 4600, y: 4600 },

    fountains: {
        blue: { x: 250, y: 250, radius: 200 },
        red: { x: 4750, y: 4750, radius: 200 }
    },

    lanes: {
        top: {
            waypoints: [
                { x: 400, y: 400 }, { x: 350, y: 700 }, { x: 350, y: 1500 },
                { x: 350, y: 2500 }, { x: 350, y: 3500 }, { x: 700, y: 4200 },
                { x: 1500, y: 4400 }, { x: 2500, y: 4500 }, { x: 3500, y: 4500 },
                { x: 4200, y: 4500 }, { x: 4600, y: 4600 }
            ]
        },
        mid: {
            waypoints: [
                { x: 400, y: 400 }, { x: 800, y: 800 }, { x: 1500, y: 1500 },
                { x: 2500, y: 2500 }, { x: 3500, y: 3500 }, { x: 4200, y: 4200 },
                { x: 4600, y: 4600 }
            ]
        },
        bot: {
            waypoints: [
                { x: 400, y: 400 }, { x: 700, y: 350 }, { x: 1500, y: 350 },
                { x: 2500, y: 350 }, { x: 3500, y: 350 }, { x: 4200, y: 700 },
                { x: 4400, y: 1500 }, { x: 4500, y: 2500 }, { x: 4500, y: 3500 },
                { x: 4500, y: 4200 }, { x: 4600, y: 4600 }
            ]
        }
    },

    towers: {
        blue: {
            top: [
                { x: 500, y: 1800, type: 'outer' },
                { x: 450, y: 1000, type: 'inner' }
            ],
            mid: [
                { x: 1600, y: 1600, type: 'outer' },
                { x: 1000, y: 1000, type: 'inner' }
            ],
            bot: [
                { x: 1800, y: 500, type: 'outer' },
                { x: 1000, y: 450, type: 'inner' }
            ],
            base: [{ x: 600, y: 600, type: 'base' }]
        },
        red: {
            top: [
                { x: 3200, y: 4500, type: 'outer' },
                { x: 4000, y: 4550, type: 'inner' }
            ],
            mid: [
                { x: 3400, y: 3400, type: 'outer' },
                { x: 4000, y: 4000, type: 'inner' }
            ],
            bot: [
                { x: 4500, y: 3200, type: 'outer' },
                { x: 4550, y: 4000, type: 'inner' }
            ],
            base: [{ x: 4400, y: 4400, type: 'base' }]
        }
    },

    crystals: {
        blue: { x: 400, y: 400 },
        red: { x: 4600, y: 4600 }
    },

    jungleCamps: [
        // Blue side
        { id: 'blue_small1', type: 'small', x: 900, y: 2200, team: 'blue', count: 2 },
        { id: 'blue_small2', type: 'small', x: 1800, y: 800, team: 'blue', count: 2 },
        { id: 'blue_small3', type: 'small', x: 500, y: 1600, team: 'blue', count: 2 },
        { id: 'blue_med1', type: 'medium', x: 1200, y: 2800, team: 'blue', count: 1 },
        { id: 'blue_med2', type: 'medium', x: 1500, y: 1200, team: 'blue', count: 1 },
        { id: 'blue_buff', type: 'blueBuff', x: 700, y: 3200, team: 'blue', count: 1 },
        // Red side
        { id: 'red_small1', type: 'small', x: 2800, y: 1200, team: 'red', count: 2 },
        { id: 'red_small2', type: 'small', x: 3200, y: 4200, team: 'red', count: 2 },
        { id: 'red_small3', type: 'small', x: 4500, y: 3400, team: 'red', count: 2 },
        { id: 'red_med1', type: 'medium', x: 3200, y: 900, team: 'red', count: 1 },
        { id: 'red_med2', type: 'medium', x: 3500, y: 3800, team: 'red', count: 1 },
        { id: 'red_buff', type: 'redBuff', x: 3800, y: 1800, team: 'red', count: 1 },
        // Neutral river
        { id: 'river_small1', type: 'small', x: 2000, y: 1600, team: 'neutral', count: 2 },
        { id: 'river_small2', type: 'small', x: 3000, y: 3400, team: 'neutral', count: 2 },
        { id: 'river_med1', type: 'medium', x: 2500, y: 1400, team: 'neutral', count: 1 },
        { id: 'river_med2', type: 'medium', x: 2500, y: 3600, team: 'neutral', count: 1 },
        { id: 'river_small3', type: 'small', x: 1500, y: 3800, team: 'neutral', count: 2 },
        { id: 'river_small4', type: 'small', x: 3800, y: 1200, team: 'neutral', count: 2 }
    ],

    bosses: {
        boss: { x: 2200, y: 2200, type: 'boss' },
        lord: { x: 2800, y: 2800, type: 'lord' }
    },

    grass: [
        { x: 1000, y: 1800, w: 160, h: 100 },
        { x: 1800, y: 1000, w: 160, h: 100 },
        { x: 2200, y: 1800, w: 160, h: 100 },
        { x: 1800, y: 2800, w: 160, h: 100 },
        { x: 3200, y: 3200, w: 160, h: 100 },
        { x: 3800, y: 4000, w: 160, h: 100 },
        { x: 4000, y: 3200, w: 160, h: 100 },
        { x: 2800, y: 2200, w: 160, h: 100 },
        { x: 800, y: 3800, w: 160, h: 100 },
        { x: 3800, y: 800, w: 160, h: 100 }
    ]
};
