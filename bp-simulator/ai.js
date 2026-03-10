/**
 * 鸣潮卡牌对战：简单 AI 控制器
 * 实现非阻塞的随机决策逻辑
 */

export class AIController {
    constructor(battleManager, pId) {
        this.bm = battleManager;
        this.pId = pId;
        this.isThinking = false;
    }

    /**
     * 自动选人逻辑 (BP阶段)
     * @param availablePool 可选角色池
     * @param onPick 回调函数
     */
    async planDraftPick(availablePool, onPick) {
        if (this.isThinking) return;
        this.isThinking = true;

        // 模拟思考 1-2s
        await new Promise(r => setTimeout(r, 1000 + Math.random() * 1000));

        const randomIdx = Math.floor(Math.random() * availablePool.length);
        const choice = availablePool[randomIdx];

        this.isThinking = false;
        onPick(choice);
    }

    /**
     * 自动战斗逻辑 (对战阶段)
     * @param onUpdate UI更新回调
     * @param onActionResult 行动结果回调 (用于显示特效)
     */
    async playTurn(onUpdate, onActionResult) {
        if (this.isThinking || this.bm.gameState.activePlayer !== this.pId) return;
        this.isThinking = true;

        const s = this.bm.gameState;
        const myTeam = this.bm.teams[this.pId];
        const oppTeam = this.bm.teams[this.pId === 1 ? 2 : 1];

        // 只要还有 AP 且游戏未结束，就尝试行动
        while (s.ap[this.pId] >= 0.5 && !s.isFinished && s.activePlayer === this.pId) {
            await new Promise(r => setTimeout(r, 1200 + Math.random() * 500));

            // 1. 寻找存活的己方角色和敌方目标
            const aliveMe = myTeam.map((c, i) => ({ ...c, idx: i })).filter(c => c.isAlive);
            const aliveOpp = oppTeam.map((c, i) => ({ ...c, idx: i })).filter(c => c.isAlive);

            if (aliveMe.length === 0 || aliveOpp.length === 0) break;

            const actor = aliveMe[Math.floor(Math.random() * aliveMe.length)];
            const target = aliveOpp[Math.floor(Math.random() * aliveOpp.length)];

            // 锁定当前操作者索引
            if (this.pId === 1) s.p1ActiveIdx = actor.idx;
            else s.p2ActiveIdx = actor.idx;

            // 2. 随机选择合法动作
            const actionPool = ['常态攻击'];
            if (s.ap[this.pId] >= 1) {
                if (s.skillLimits[this.pId].S < 1) actionPool.push('共鸣技能');
                if (s.skillLimits[this.pId].R < 1) actionPool.push('共鸣解放');
            }
            if (s.ap[this.pId] >= 0.5 && s.skillLimits[this.pId].O < 1) {
                actionPool.push('延奏技能');
            }

            const chosenAction = actionPool[Math.floor(Math.random() * actionPool.length)];

            // 3. 执行
            let res;
            if (chosenAction === '延奏技能') {
                res = this.bm.performOutro(actor.idx);
                if (onActionResult && !res.error) onActionResult({ type: 'outro', ...res });
            } else {
                res = this.bm.performAction(chosenAction, actor.idx, target.idx);
                if (onActionResult && !res.error) onActionResult({ type: 'action', ...res });
            }

            onUpdate();
        }

        // 4. 结束回合
        await new Promise(r => setTimeout(r, 800));
        this.bm.endTurn();
        this.isThinking = false;
        onUpdate();
    }
}
