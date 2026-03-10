import json
import re
from bs4 import BeautifulSoup

def clean_html(html):
    if not html: return ""
    return BeautifulSoup(html, 'html.parser').get_text(separator=' ').strip()

def parse_multiplier(text):
    """
    尝试解析复杂的倍率字符串，如 "745.54%+49.71%*5"
    返回一个总百分比数（浮点数）
    """
    text = text.replace(' ', '').replace('+', ' + ').replace('*', ' * ')
    # 提取所有百分比数值
    # 匹配 数字%
    parts = re.split(r'\s*\+\s*', text)
    total = 0.0
    for part in parts:
        # 处理 * 乘法
        if '*' in part:
            subparts = part.split('*')
            base_str = subparts[0].replace('%', '')
            try:
                base_val = float(base_str)
                multiplier = float(subparts[1])
                total += base_val * multiplier
            except: pass
        else:
            val_str = part.replace('%', '')
            try:
                total += float(val_str)
            except: pass
    return round(total, 2)

def parse_multiplier_from_text(text):
    """
    从描述文本中提取所有百分比并尝试求和，用于处理没有表格的延奏技能
    """
    if not text: return 0.0
    # 匹配 79.5%*3 或 556.5%
    matches = re.findall(r'(\d+\.?\d*)%\s*(\*\s*(\d+))?', text)
    total = 0.0
    for val_str, _, mult_str in matches:
        try:
            val = float(val_str)
            mult = float(mult_str) if mult_str else 1.0
            total += val * mult
        except: pass
    return round(total, 2)

def extract_skills(modules):
    skills = {}
    target_titles = ["常态攻击", "共鸣技能", "共鸣回路", "共鸣解放", "变奏技能", "延奏技能"]
    
    # 记录每个技能标题对应的质量得分（有表格优先）
    skill_scores = {t: -1 for t in target_titles}

    for module in modules:
        # 如果模块标题包含“养成”或“消耗”，降低优先级，但如果是“技能介绍”或“技能说明”则提高
        module_title = module.get('title', '')
        base_score = 10
        if "材料" in module_title or "养成" in module_title:
            base_score = 0
        elif "技能" in module_title:
            base_score = 20

        for component in module.get('components', []):
            tabs = []
            if component.get('type') == 'tabs-component':
                tabs = component.get('tabs', [])
            
            # 有时技能在 basic-component 中，但通常在 tabs 中
            for tab in tabs:
                title = tab.get('title', '').strip()
                if title in target_titles:
                    content = tab.get('content', '')
                    if not content or "材料消耗" in content: continue
                    
                    soup = BeautifulSoup(content, 'html.parser')
                    table = soup.find('table', class_='attribs')
                    
                    # 打分：有表格 +100，基础分
                    current_score = base_score + (100 if table else 0)
                    
                    if current_score > skill_scores[title]:
                        skill_scores[title] = current_score
                        
                        skill_info = {
                            "name": "",
                            "description": clean_html(content),
                            "lv10_multipliers": []
                        }
                        
                        # 尝试提取真正的技能名
                        # Wiki 通常在 <strong style="color: rgb(187, 159, 94);">名字</strong> 中
                        name_tag = soup.find('strong')
                        if name_tag:
                            skill_info["name"] = name_tag.get_text().strip()
                        
                        if table:
                            rows = table.find_all('tr')
                            if len(rows) > 1:
                                header = rows[0].find_all('th' if rows[0].find('th') else 'td')
                                lv10_idx = -1
                                for idx, td in enumerate(header):
                                    if "Lv 10" in td.get_text():
                                        lv10_idx = idx
                                        break
                                
                                if lv10_idx != -1:
                                    for row in rows[1:]:
                                        tds = row.find_all('td')
                                        if len(tds) > lv10_idx:
                                            attr_name = tds[0].get_text().strip()
                                            val_text = tds[lv10_idx].get_text().strip()
                                            if '%' in val_text:
                                                multi = parse_multiplier(val_text)
                                                skill_info["lv10_multipliers"].append({
                                                    "attribute": attr_name,
                                                    "value": multi
                                                })
                        
                        # 如果是延奏技能且没表格，或者倍率列表为空，尝试从文本解析
                        if (title == "延奏技能" or not skill_info["lv10_multipliers"]) and not table:
                           text_multi = parse_multiplier_from_text(skill_info["description"])
                           if text_multi > 0:
                               skill_info["lv10_multipliers"].append({
                                   "attribute": "技能总倍率(预估)",
                                   "value": text_multi
                               })

                        skills[title] = skill_info
    return skills

def main():
    with open("raw_characters_wiki.json", "r", encoding="utf-8") as f:
        raw_data = json.load(f)
    
    # 读取现有的基础数据，在其基础上补充技能
    with open("data/characters.json", "r", encoding="utf-8") as f:
        existing_chars = json.load(f)
    
    char_map = {c['name']: c for c in existing_chars}
    
    for item in raw_data:
        name = item['name']
        if name in char_map:
            detail = item['raw_detail']
            modules = detail.get('content', {}).get('modules', [])
            skills = extract_skills(modules)
            char_map[name]["skills"] = skills
            
            # 特别提取延奏技能（协奏技能的核心 buffs）
            outro = skills.get("延奏技能", {})
            if outro:
                char_map[name]["outro_effect"] = outro.get("description", "")

    with open("data/characters_with_skills.json", "w", encoding="utf-8") as f:
        json.dump(existing_chars, f, ensure_ascii=False, indent=4)
    
    print(f"处理完成，包含技能的数据已保存至 data/characters_with_skills.json")

if __name__ == "__main__":
    main()
