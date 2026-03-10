import { BattleEngine } from './engine.js';

const engine = new BattleEngine();

// 测试用例 1: 卡提希娅 (HP 缩放角色, 5星)
const khatisia = {
    name: '卡提希娅',
    stats: { hp: 14800, atk: 312, def: 611 },
    element: '气动',
    skills: {
        '常态攻击': { lv10_multipliers: [{ value: 4.78 }, { value: 13.13 }] }
    }
};

// 测试用例 2: 某个 4 星角色 (非 HP 缩放)
const char4Star = {
    name: '普通角色',
    stats: { hp: 10000, atk: 400, def: 1000 },
    element: '冷凝',
    skills: {
        '常态攻击': { lv10_multipliers: [{ value: 50 }, { value: 60 }] }
    }
};

// 目标：普通防御桩
const dummy = {
    stats: { hp: 20000, atk: 100, def: 1000 },
    element: '气动'
};

console.log('--- 数值平衡测试 ---');

// 1. 测试基础伤害
const dmgK = engine.calculateDamage(khatisia, khatisia.skills['常态攻击'], dummy, '常态攻击');
console.log(`卡提希娅 常态攻击伤害: ${dmgK} (预期应远大于基于 312 ATK 计算出的值)`);

const rawBaseK = (khatisia.stats.atk * (4.78 + 13.13) / 100) * 0.8 * 1.1 * 0.5; // 近似旧公式
console.log(`如果不处理 HP 缩放，伤害约为: ${Math.floor(rawBaseK)}`);

// 2. 测试 4 星 vs 5 星
const dmg4 = engine.calculateDamage(char4Star, char4Star.skills['常态攻击'], dummy, '常态攻击');
console.log(`4星角色 常态攻击伤害: ${dmg4}`);

console.log('\n--- 验证完成 ---');
