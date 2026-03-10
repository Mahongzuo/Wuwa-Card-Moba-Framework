import json
from bs4 import BeautifulSoup

def extract_level_stats(html_content):
    """使用 BeautifulSoup 提取 90 级数值"""
    soup = BeautifulSoup(html_content, 'html.parser')
    stats = {"hp": 0, "atk": 0, "def": 0}
    
    # 查找包含 90 级数据的表格
    # 通常 90 级数据所在的 <td> 标签后面跟着具体的数值
    tds = soup.find_all('td')
    for i, td in enumerate(tds):
        text = td.get_text().strip()
        if "基础生命" in text:
            # 尝试在后续的 td 中找数值
            for next_td in tds[i+1:i+5]:
                val_text = next_td.get_text().strip()
                if val_text.isdigit():
                    stats["hp"] = int(val_text)
                    break
        elif "基础攻击" in text:
            for next_td in tds[i+1:i+5]:
                val_text = next_td.get_text().strip()
                if val_text.isdigit():
                    stats["atk"] = int(val_text)
                    break
        elif "基础防御" in text:
            for next_td in tds[i+1:i+5]:
                val_text = next_td.get_text().strip()
                if val_text.isdigit():
                    stats["def"] = int(val_text)
                    break
    return stats

def process_data():
    with open("raw_characters_wiki.json", "r", encoding="utf-8") as f:
        raw_data = json.load(f)
    
    formatted_characters = []
    
    for item in raw_data:
        name = item['name']
        detail = item['raw_detail']
        modules = detail.get('content', {}).get('modules', [])
        
        final_stats = {"hp": 0, "atk": 0, "def": 0}
        images = {}
        element = "未知"
        weapon = "未知"
        description = detail.get('content', {}).get('roleDescription', "")

        for module in modules:
            for component in module.get('components', []):
                ctype = component.get('type')
                
                # 提取等级数值
                if ctype == 'tabs-component' and component.get('title') == '角色统计':
                    for tab in component.get('tabs', []):
                        if tab.get('title') == '90':
                            st = extract_level_stats(tab.get('content', ''))
                            if st['hp'] > 0: final_stats = st
                            
                # 提取图片和基础信息
                if ctype == 'role-component':
                    role_data = component.get('role', {})
                    # 基础信息
                    info_list = role_data.get('info', [])
                    for info in info_list:
                        itxt = info.get('text', '')
                        if "属性：" in itxt: element = itxt.replace("属性：", "")
                        if "武器：" in itxt: weapon = itxt.replace("武器：", "")
                    
                    # 立绘
                    figures = role_data.get('figures', [])
                    for fig in figures:
                        fname = fig.get('name')
                        furl = fig.get('url')
                        if "信息" in fname or "预告" in fname: images["card_image"] = furl
                        if "编队" in fname: images["profile_image"] = furl
                        if "海报" in fname: images["poster_image"] = furl
                    
                    if not images.get("card_image") and figures: images["card_image"] = figures[0].get("url")
                    if not images.get("profile_image") and len(figures) > 1: images["profile_image"] = figures[1].get("url")

        char_entry = {
            "name": name,
            "element": element,
            "weapon": weapon,
            "stats": final_stats,
            "images": images,
            "description": description.replace("\n", " ").strip()
        }
        formatted_characters.append(char_entry)

    with open("data/characters.json", "w", encoding="utf-8") as f:
        json.dump(formatted_characters, f, ensure_ascii=False, indent=4)
    print(f"解析完成，优化后共整理 {len(formatted_characters)} 个角色的数据。")

if __name__ == "__main__":
    process_data()
