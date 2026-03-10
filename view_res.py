import json

with open("data/characters_with_skills.json", "r", encoding="utf-8") as f:
    data = json.load(f)

target = next((c for c in data if c['name'] == "嘉贝莉娜"), None)
if target:
    print(json.dumps(target['skills'], ensure_ascii=False, indent=4))
else:
    print("未找到嘉贝莉娜")
