/**
 * MOBA 伤害计算引擎
 */
import { MOBA_CONFIG } from './MobaConfig.js';

const ELEMENTS = {
    '热熔': { beats: '冷凝', color: '#ff4d4d' },
    '冷凝': { beats: '气动', color: '#4da6ff' },
    '气动': { beats: '导电', color: '#4dffb5' },
    '导电': { beats: '热熔', color: '#cc4dff' },
    '衍射': { beats: '湮灭', color: '#fff74d' },
    '湮灭': { beats: '衍射', color: '#7d4dff' }
};

export { ELEMENTS };

export class MobaEngine {
    static isFiveStar(name) {
        return MOBA_CONFIG.FIVE_STARS.includes(name);
    }

    static isHpScaler(name) {
        return MOBA_CONFIG.HP_SCALERS.includes(name);
    }

    static getElementMod(atkElement, defElement) {
        if (!atkElement || !defElement) return 1.0;
        if (ELEMENTS[atkElement]?.beats === defElement) return MOBA_CONFIG.ELEM_ADVANTAGE;
        if (ELEMENTS[defElement]?.beats === atkElement) return MOBA_CONFIG.ELEM_DISADVANTAGE;
        return 1.0;
    }

    static calcDamage(attacker, skillMultiplier, defender, bonusMods = {}) {
        const atkStats = MOBA_CONFIG.getStatsAtLevel(attacker.baseStats, attacker.level);
        const defStats = defender.baseStats
            ? MOBA_CONFIG.getStatsAtLevel(defender.baseStats, defender.level || 1)
            : { hp: defender.maxHp || 1000, atk: defender.atk || 0, def: defender.def || 0 };

        const baseValue = this.isHpScaler(attacker.name)
            ? atkStats.hp * MOBA_CONFIG.HP_SCALE_FACTOR
            : atkStats.atk;

        let baseDamage = baseValue * skillMultiplier;

        const rarityMod = this.isFiveStar(attacker.name)
            ? MOBA_CONFIG.RARITY_MOD_5
            : MOBA_CONFIG.RARITY_MOD_4;

        const elemMod = this.getElementMod(attacker.element, defender.element);

        const defVal = defStats.def || 0;
        const K = MOBA_CONFIG.DEF_BASE_K + (defender.level || 1) * MOBA_CONFIG.DEF_K_PER_LEVEL;
        let defReduction = 1 - defVal / (defVal + K);

        const armorPen = bonusMods.armorPen || 0;
        if (armorPen > 0) {
            const effectiveDef = defVal * (1 - armorPen);
            defReduction = 1 - effectiveDef / (effectiveDef + K);
        }

        const atkLevel = attacker.level || 1;
        const defLevel = defender.level || 1;
        const lvlMod = Math.max(0.5, Math.min(1.5,
            1 + (atkLevel - defLevel) * MOBA_CONFIG.LEVEL_DIFF_MOD));

        const extraDmg = 1 + (bonusMods.dmgBonus || 0);

        const final = baseDamage * rarityMod * elemMod * defReduction * lvlMod * extraDmg;
        return Math.max(1, Math.floor(final));
    }

    static calcTowerDamage(tower, target, consecutiveHits = 0) {
        const cfg = MOBA_CONFIG.TOWERS[tower.towerType];
        let dmg = cfg.atk;
        const ramp = Math.min(consecutiveHits * MOBA_CONFIG.TOWER_RAMP_PER_HIT, MOBA_CONFIG.TOWER_RAMP_MAX);
        dmg *= (1 + ramp);

        if (target.baseStats) {
            const defStats = MOBA_CONFIG.getStatsAtLevel(target.baseStats, target.level || 1);
            const effectiveDef = defStats.def * (1 - cfg.armorPen);
            const K = MOBA_CONFIG.DEF_BASE_K + (target.level || 1) * MOBA_CONFIG.DEF_K_PER_LEVEL;
            dmg *= 1 - effectiveDef / (effectiveDef + K);
        }

        return Math.max(1, Math.floor(dmg));
    }

    static calcMonsterDamage(monster) {
        return monster.atk || 0;
    }
}
