import { BattleEngine } from './engine.js';

const engine = new BattleEngine();

// 测试用例 1: 西格莉卡 (Sigrid) - 之前数据缺失导致 0 伤害
const sigrid = {
    name: '西格莉卡',
    stats: { hp: 10300, atk: 462, def: 1100 },
    element: '气动',
    skills: {
        '共鸣技能': {} // 空技能
    }
};

// 测试用例 2: 漂泊者 (Broken Multiplier) - 之前 16000% 导致秒杀
const rover = {
    name: '漂泊者-男-湮灭',
    stats: { hp: 10000, atk: 500, def: 1000 },
    element: '湮灭',
    skills: {
        '共鸣解放': { lv10_multipliers: [11084.23] } // 11000% 溢出倍率
    }
};

const dummy = {
    name: '桩子',
    stats: { hp: 20000, atk: 100, def: 1000 },
    element: '热熔'
};

console.log('--- 核心平衡验证 V2 ---');

// 1. 验证西格莉卡是否有伤害 (手动补全生效)
const dmgSig = engine.calculateDamage(sigrid, sigrid.skills['共鸣技能'], dummy, '共鸣技能');
console.log(`西格莉卡 技能伤害 (手动补全): ${dmgSig} (预期 > 0)`);

// 2. 验证漂泊者是否被熔断 (防止秒杀)
const dmgRover = engine.calculateDamage(rover, rover.skills['共鸣解放'], dummy, '共鸣解放');
console.log(`漂泊者 终极伤害 (熔断后): ${dmgRover} (预期被限制在合理范围内，不再是几万)`);

// 3. 验证卡提希娅 Ultimate (防止因为空数据导致 0)
const khatisia = {
    name: '卡提希娅',
    stats: { hp: 14800, atk: 312, def: 611 },
    skills: { '共鸣解放': {} }
};
const dmgKUlt = engine.calculateDamage(khatisia, khatisia.skills['共鸣解放'], dummy, '共鸣解放');
console.log(`卡提希娅 终极伤害 (保底机制): ${dmgKUlt} (预期 > 0)`);

console.log('\n--- 验证结束 ---');
