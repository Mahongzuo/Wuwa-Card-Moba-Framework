import json

# 读取数据
with open('data/characters_with_skills.json', 'r', encoding='utf-8') as f:
    data = json.load(f)

healers = ["维里奈", "守岸人", "白芷", "莫宁"]
targets = ["弗洛洛", "卡提希娅"] + healers

print(f"{'角色':<10} | {'属性':<10} | {'常态':<10} | {'技能':<10} | {'解放':<10} | {'延奏'}")
print("-" * 100)

for char in data:
    if char['name'] in targets:
        name = char['name']
        element = char['element']
        
        skills_summary = {}
        for s_type, s_data in char['skills'].items():
            mult_vals = []
            for m in s_data.get('lv10_multipliers', []):
                if isinstance(m, dict):
                    # 尝试从字典中提取值
                    v = m.get('value', '0')
                    try: mult_vals.append(float(v.replace('%', '')))
                    except: pass
                elif isinstance(m, (int, float)):
                    mult_vals.append(float(m))
                elif isinstance(m, str):
                    try: mult_vals.append(float(m.replace('%', '')))
                    except: pass
            
            total = sum(mult_vals)
            skills_summary[s_type] = f"{total:.1f}%"
            
        outro = char.get('outro_effect', '无').replace('\n', ' ')
        print(f"{name:<10} | {element:<10} | {skills_summary.get('常态攻击', '0%'):<10} | {skills_summary.get('共鸣技能', '0%'):<10} | {skills_summary.get('共鸣解放', '0%'):<10} | {outro[:40]}...")
