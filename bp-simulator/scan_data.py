import json

data_path = r'c:\Users\admin\Desktop\PLayGround\Wuwa\bp-simulator\public\data\index.json'

with open(data_path, 'r', encoding='utf-8') as f:
    data = json.load(f)

def get_total_multiplier(mults):
    if not mults: return 0
    total = 0
    for item in mults:
        if isinstance(item, dict):
            total += item.get('value', 0)
        elif isinstance(item, (int, float)):
            total += item
    return total

issues = []
for char in data:
    name = char.get('name', 'Unknown')
    skills = char.get('skills', {})
    
    for s_type, s_data in skills.items():
        mults = s_data.get('lv10_multipliers', [])
        total_val = get_total_multiplier(mults)
        
        if total_val == 0:
            issues.append(f"ZERO_VAL: {name} - {s_type}")
        elif total_val > 5000:
            issues.append(f"EXTREME_VAL: {name} - {s_type} ({total_val}%)")

print(f"Total characters: {len(data)}")
print("\n--- Numerical Issues Found ---")
for issue in issues:
    print(issue)

# 特别检查西格莉卡
sig = next((c for c in data if c['name'] == '西格莉卡'), None)
if sig:
    print(f"\nSigrid (西格莉卡) stats: {sig.get('stats')}")
    print(f"Sigrid skills: {sig.get('skills').keys()}")
    for s_n, s_d in sig.get('skills').items():
        print(f"  {s_n} multipliers: {s_d.get('lv10_multipliers')}")
else:
    print("\nSigrid (西格莉卡) not found in data.")
