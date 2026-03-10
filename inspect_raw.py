import json

with open("raw_characters_wiki.json", "r", encoding="utf-8") as f:
    data = json.load(f)

# 找一个典型角色，比如 相里要 或 嘉贝莉娜
target = next((c for c in data if c['name'] == "嘉贝莉娜"), None)
if target:
    with open("inspect_char.json", "w", encoding="utf-8") as f:
        json.dump(target['raw_detail'], f, ensure_ascii=False, indent=4)
    print("已保存嘉贝莉娜的原始数据到 inspect_char.json")
