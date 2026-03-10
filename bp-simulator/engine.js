/**
 * 鸣潮卡牌对战：战斗计算引擎
 * 负责所有的数值结算、属性克制、伤害公式
 */

export const ELEMENTS = {
    '热熔': { beats: '冷凝', color: '#ff4d4d' },
    '冷凝': { beats: '气动', color: '#4da6ff' },
    '气动': { beats: '导电', color: '#4dffb5' },
    '导电': { beats: '热熔', color: '#cc4dff' },
    '衍射': { beats: '湮灭', color: '#fff74d' },
    '湮灭': { beats: '衍灭', color: '#7d4dff' }
};

export class BattleEngine {
    constructor() {
        this.K = 1000; // 防御平衡常数
        // 5 星角色列表
        this.fiveStars = ['守岸人', '椿', '相里要', '长离', '今汐', '吟霖', '忌炎', '鉴心', '卡卡罗', '安可', '维里奈', '凌阳', '折枝', '卡提希娅', '西格莉卡'];
    }

    /**
     * 从解析的技能数据中获取 Lv.10 总倍率，并进行健壮性检查
     */
    extractSkillMultiplier(attackerName, skillType, skillData) {
        if (!skillData) return 0;

        // 1. 特殊补全：西格莉卡 (Sigrid) 数据缺失修复
        if (attackerName === '西格莉卡') {
            if (skillType === '常态攻击') return 60;
            if (skillType === '共鸣技能') return 120;
            if (skillType === '共鸣解放') return 300;
        }

        const mults = skillData.lv10_multipliers;
        if (!mults || (Array.isArray(mults) && mults.length === 0)) {
            // 如果数据确实缺失，返回默认保底值 (避免 0 伤害)
            if (skillType === '常态攻击') return 40;
            return 150;
        }

        let total = 0;
        if (Array.isArray(mults)) {
            total = mults.reduce((sum, item) => {
                if (typeof item === 'object') return sum + (item.value || 0);
                if (typeof item === 'number') return sum + item;
                return sum;
            }, 0);
        } else if (typeof mults === 'number') {
            total = mults;
        }

        // 2. 数值熔断：防止数据溢出 (高达 16000% 的垃圾数据，不仅是 capped，也要 scale down)
        // 普攻上限 150%，技能上限 400%，解放上限 800%
        if (skillType === '常态攻击' && total > 150) total = 150;
        if (skillType === '共鸣技能' && total > 400) total = 400;
        if (skillType === '共鸣解放' && total > 800) total = 800;

        return total;
    }

    /**
     * 计算伤害
     * @param attacker 攻击者
     * @param skill 技能数据
     * @param defender 防御者
     * @param skillType 技能类型 ('常态攻击', '共鸣技能', '共鸣解放', '延奏技能')
     * @param buffs 增益状态
     */
    calculateDamage(attacker, skill, defender, skillType = '常态攻击', buffs = { atkBonus: 0, dmgBonus: 0 }) {
        if (!attacker || !defender) return 0;
        const stats = attacker.stats || { atk: 0, hp: 0, def: 0 };
        const defStats = defender.stats || { atk: 0, hp: 0, def: 0 };

        // 1. 基础倍率 (整合健壮性提取)
        const rawMultiplier = this.extractSkillMultiplier(attacker.name, skillType, skill);
        let multiplier = (isNaN(rawMultiplier) ? 0 : rawMultiplier) / 100;

        const isFiveStar = this.fiveStars.includes(attacker.name);

        // 全局平衡：常态攻击伤害大幅降低 (防止普攻秒杀)
        if (skillType === '常态攻击') {
            multiplier *= isFiveStar ? 0.6 : 0.4;
        }

        // 2. 基础攻击结算 (支持 HP 缩放)
        // 判定是否为 HP 缩放角色 (HP/ATK 比例极高，或特定名字)
        const isHpScaler = (stats.hp / Math.max(1, stats.atk)) > 20 || ['卡提希娅', '守岸人', '莫宁', '维里奈'].includes(attacker.name);

        let baseValue = stats.atk || 0;
        if (isHpScaler) {
            // HP 缩放公式：基础攻击 = 0.15 * 最大生命 (让 10k HP 等效于 1500 ATK，处于健康区间)
            baseValue = (stats.hp || 0) * 0.15;
        }

        const atkBonus = buffs.atkBonus || 0;
        const totalAtk = baseValue * (1 + atkBonus);
        let baseDamage = totalAtk * multiplier;

        // 3. 稀有度权重 (5星 vs 4星)
        const rarityMod = isFiveStar ? 1.2 : 0.8;

        // 4. 属性克制修正
        let elementalMod = 1.0;
        if (attacker.element && defender.element) {
            if (ELEMENTS[attacker.element]?.beats === defender.element) {
                elementalMod = 1.3;
            } else if (ELEMENTS[defender.element]?.beats === attacker.element) {
                elementalMod = 0.8;
            }
        }

        // 5. 防御减免
        const targetDef = defStats.def || 0;
        const defReduction = 1 - (targetDef / (targetDef + this.K));

        // 6. 伤害加成 (dmgBonus)
        const bonusMod = 1 + (buffs.dmgBonus || 0);

        // 7. 最终结算
        const finalDamage = baseDamage * rarityMod * elementalMod * defReduction * bonusMod;

        return isNaN(finalDamage) ? 0 : Math.floor(finalDamage);
    }

    /**
     * 治疗逻辑
     */
    applyHeal(character, amount) {
        if (!character || !character.stats) return;
        const heal = isNaN(amount) ? 0 : amount;
        character.currentHp = Math.min(character.stats.hp || 0, (character.currentHp || 0) + heal);
    }

    /**
     * 移除旧有的单参数提取方法，使用带有上下文的新方法
     */
    // extractSkillMultiplier... (已整合至上方)

    /**
     * 更新血量
     * @param character 目标角色
     * @param damage 伤害值
     * @returns {boolean} 是否死亡
     */
    applyDamage(character, damage) {
        character.currentHp = Math.max(0, character.currentHp - damage);
        return character.currentHp <= 0;
    }
}
