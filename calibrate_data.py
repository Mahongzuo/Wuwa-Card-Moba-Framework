import json

# 读取 index.json
with open('bp-simulator/public/data/index.json', 'r', encoding='utf-8') as f:
    data = json.load(f)

healers = ["维里奈", "守岸人", "白芷", "莫宁"]

for char in data:
    # 标记治疗者
    if char['name'] in healers:
        char['role'] = 'healer'
    else:
        char['role'] = 'attacker'
    
    # 调整倍率平衡性
    if char['name'] == '弗洛洛':
        # 削弱：弗洛洛的倍率可能被解析成了总和，手动限制其技能与爆发上限
        if char['skills'].get('共鸣解放'): 
            char['skills']['共鸣解放']['lv10_multipliers'] = [350.5] # 限制在合理爆发范围
        if char['skills'].get('共鸣技能'):
            char['skills']['共鸣技能']['lv10_multipliers'] = [120.0, 80.0]
            
    if char['name'] == '卡提希娅':
        # 加强：补全其伤害倍率
        if char['skills'].get('共鸣技能'):
            char['skills']['共鸣技能']['lv10_multipliers'] = [150.0]
        if char['skills'].get('共鸣解放'):
            char['skills']['共鸣解放']['lv10_multipliers'] = [480.0]

# 写回数据
with open('bp-simulator/public/data/index.json', 'w', encoding='utf-8') as f:
    json.dump(data, f, ensure_ascii=False, indent=2)

print("Data Calibration Complete.")
