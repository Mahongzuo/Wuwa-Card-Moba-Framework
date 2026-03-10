import json
import re

def clean_html(raw_html):
    """简单清洗 HTML 标签"""
    cleanr = re.compile('<.*?>')
    cleantext = re.sub(cleanr, '', raw_html)
    return cleantext.strip()

def extract_level_90_stats(modules):
    """从模块中提取 90 级数值"""
    for module in modules:
        for component in module.get('components', []):
            if component.get('type') == 'tabs-component' and component.get('title') == '角色统计':
                # 寻找 title 为 "90" 的 tab
                for tab in component.get('tabs', []):
                    if tab.get('title') == '90':
                        content = tab.get('content', '')
                        # 使用正则提取数值
                        # 基础生命
                        hp_match = re.search(r'基础生命.*?colspan="2">(\d+)<', content)
                        atk_match = re.search(r'基础攻击.*?colspan="2">(\d+)<', content)
                        def_match = re.search(r'基础防御.*?colspan="2">(\d+)<', content)
                        
                        return {
                            "hp": int(hp_match.group(1)) if hp_match else 0,
                            "atk": int(atk_match.group(1)) if atk_match else 0,
                            "def": int(def_match.group(1)) if def_match else 0
                        }
    return {"hp": 0, "atk": 0, "def": 0}

def extract_images(modules):
    """提取各种立绘链接"""
    images = {}
    for module in modules:
        for component in module.get('components', []):
            if component.get('type') == 'role-component':
                role_data = component.get('role', {})
                figures = role_data.get('figures', [])
                for fig in figures:
                    name = fig.get('name')
                    url = fig.get('url')
                    if name == "基础信息":
                        images["card_image"] = url  # 对应图一
                    elif name == "编队立绘":
                        images["profile_image"] = url # 对应图二
                    elif name == "海报立绘":
                        images["poster_image"] = url
                
                # 兜底：如果没找到对应名称，取第一个
                if not images.get("card_image") and figures:
                    images["card_image"] = figures[0].get("url")
                if not images.get("profile_image") and len(figures) > 1:
                    images["profile_image"] = figures[1].get("url")
                
                return images
    return images

def parse_wiki_data():
    with open("raw_characters_wiki.json", "r", encoding="utf-8") as f:
        raw_data = json.load(f)
    
    formatted_characters = []
    
    for item in raw_data:
        name = item['name']
        # 排除某些可能不是角色的条目（如果有的话）
        if "前瞻" in item['raw_detail'].get('orgFullName', ''):
             # 实际上前瞻里也有正式角色，不一定要排除，但要注意
             pass
        
        detail = item['raw_detail']
        content = detail.get('content', {})
        modules = content.get('modules', [])
        
        stats = extract_level_90_stats(modules)
        images = extract_images(modules)
        
        # 提取属性和武器（通常在第一个组件的 info 里）
        element = "未知"
        weapon = "未知"
        for module in modules:
            for component in module.get('components', []):
                if component.get('type') == 'role-component':
                    info_list = component.get('role', {}).get('info', [])
                    for info in info_list:
                        text = info.get('text', '')
                        if "属性：" in text:
                            element = text.replace("属性：", "")
                        if "武器：" in text:
                            weapon = text.replace("武器：", "")
        
        char_entry = {
            "name": name,
            "element": element,
            "weapon": weapon,
            "stats": stats,
            "images": images,
            "description": clean_html(detail.get('content', {}).get('roleDescription', ""))
        }
        
        # 只有在有数值或图的情况下才加入，防止空数据
        if stats['hp'] > 0 or images:
            formatted_characters.append(char_entry)

    with open("data/characters.json", "w", encoding="utf-8") as f:
        json.dump(formatted_characters, f, ensure_ascii=False, indent=4)
    
    print(f"解析完成，已转换 {len(formatted_characters)} 个角色的数据至 data/characters.json")

if __name__ == "__main__":
    parse_wiki_data()
