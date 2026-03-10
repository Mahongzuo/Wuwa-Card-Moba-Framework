import { BattleEngine } from './engine.js';

export class BattleManager {
    constructor(p1Team, p2Team) {
        this.engine = new BattleEngine();

        // 团队初始化
        this.teams = {
            1: p1Team.map(c => ({ ...c, currentHp: c.stats.hp, isAlive: true })),
            2: p2Team.map(c => ({ ...c, currentHp: c.stats.hp, isAlive: true }))
        };

        this.gameState = {
            activePlayer: 1,
            p1ActiveIdx: 0, // 选中的当前操作者
            p2ActiveIdx: 0, // 选中的受击目标/操作者
            ap: { 1: 2, 2: 2 },
            turnCount: 1,
            isFinished: false,
            // 每回合消耗限制 (改为 1)
            skillLimits: {
                1: { S: 0, R: 0, O: 0 },
                2: { S: 0, R: 0, O: 0 }
            },
            // 全队 Buff 状态
            teamBuffs: {
                1: { atkBonus: 0, dmgBonus: 0 },
                2: { atkBonus: 0, dmgBonus: 0 }
            }
        };
    }

    /**
     * 执行行动
     * @param skillType 技能类型
     * @param attackerIdx 攻击者在队中的索引
     * @param defenderIdx 防御者在队中的索引
     */
    performAction(skillType, attackerIdx, defenderIdx) {
        if (this.gameState.isFinished) return { error: '游戏已结束' };

        const pId = this.gameState.activePlayer;
        const oppId = pId === 1 ? 2 : 1;

        const actor = this.teams[pId][attackerIdx];
        const target = this.teams[oppId][defenderIdx];

        if (!actor.isAlive) return { error: '攻击者已阵亡' };
        if (!target.isAlive) return { error: '目标已阵亡' };

        const skill = actor.skills[skillType];
        const apCost = this.getAPCost(skillType);

        // 1. AP 检查
        if (this.gameState.ap[pId] < apCost) return { error: 'AP 不足' };

        // 2. 技能频率检查 (每回合限放 1 次)
        if (skillType === '共鸣技能') {
            if (this.gameState.skillLimits[pId].S >= 1) return { error: '本回合技能冷却中' };
            this.gameState.skillLimits[pId].S++;
        }
        if (skillType === '共鸣解放') {
            if (this.gameState.skillLimits[pId].R >= 1) return { error: '本回合解放冷却中' };
            this.gameState.skillLimits[pId].R++;
        }

        // 3. 执行
        this.gameState.ap[pId] -= apCost;

        // 计算伤害 (带入 Buff，增加 skillType 识别)
        const damage = this.engine.calculateDamage(actor, skill, target, skillType, this.gameState.teamBuffs[pId]);
        const isDead = this.engine.applyDamage(target, damage);

        // 4. 治疗特性
        let healAmount = 0;
        if (actor.role === 'healer' && (skillType === '共鸣技能' || skillType === '共鸣解放')) {
            const baseHp = (actor.stats && actor.stats.hp) ? actor.stats.hp : 0;
            healAmount = Math.floor(baseHp * 0.15); // 给全队回 15%
            this.teams[pId].forEach(c => {
                if (c.isAlive) this.engine.applyHeal(c, healAmount);
            });
        }

        if (isDead) {
            target.isAlive = false;
            const victory = this.checkVictory();
            if (victory) {
                return { damage, healAmount, attackerIdx, defenderIdx, pId, oppId, skillType, isDead, victory };
            }
        }

        return { damage, healAmount, attackerIdx, defenderIdx, pId, oppId, skillType, isDead };
    }

    /**
     * 执行延奏技能
     */
    performOutro(attackerIdx) {
        if (this.gameState.isFinished) return { error: '游戏已经结束' };
        const pId = this.gameState.activePlayer;

        if (this.gameState.ap[pId] < 0.5) return { error: 'AP 不足' };
        if (this.gameState.skillLimits[pId].O >= 1) return { error: '本回合延奏已使用' };

        const actor = this.teams[pId][attackerIdx];
        this.gameState.ap[pId] -= 0.5;
        this.gameState.skillLimits[pId].O++;

        let effect = { type: 'none', value: 0 };

        if (actor.role === 'healer') {
            // 延奏回血
            const baseHp = (actor.stats && actor.stats.hp) ? actor.stats.hp : 0;
            const heal = Math.floor(baseHp * 0.2);
            this.teams[pId].forEach(c => {
                if (c.isAlive) this.engine.applyHeal(c, heal);
            });
            effect = { type: 'heal', value: heal };
        } else {
            // 提供 Buff (例如增伤 20%)
            this.gameState.teamBuffs[pId].dmgBonus = 0.2;
            effect = { type: 'buff', value: 0.2 };
        }

        return { effect, attackerIdx, pId };
    }

    getAPCost(type) {
        switch (type) {
            case '常态攻击': return 0.5;
            case '共鸣技能': return 1;
            case '共鸣解放': return 1;
            default: return 0;
        }
    }

    checkVictory() {
        const p1Alive = this.teams[1].some(c => c.isAlive);
        const p2Alive = this.teams[2].some(c => c.isAlive);

        if (!p1Alive || !p2Alive) {
            this.gameState.isFinished = true;
            return {
                winner: p1Alive ? 1 : 2,
                p1Team: this.teams[1],
                p2Team: this.teams[2]
            };
        }
        return null;
    }

    endTurn() {
        // 重置限次与 Buff
        const pId = this.gameState.activePlayer;
        this.gameState.skillLimits[pId] = { S: 0, R: 0, O: 0 };
        this.gameState.teamBuffs[pId].dmgBonus = 0; // 延奏 Buff 到结束回合消失

        this.gameState.activePlayer = this.gameState.activePlayer === 1 ? 2 : 1;
        this.gameState.turnCount++;
        // 每回合开始恢复 2 AP，上限 4
        this.gameState.ap[this.gameState.activePlayer] = Math.min(4, this.gameState.ap[this.gameState.activePlayer] + 2);
    }
}
