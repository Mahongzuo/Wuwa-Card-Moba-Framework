import json
import os
import re
import requests
from bs4 import BeautifulSoup

RAW_DATA_FILE = "raw_weapons_wiki.json"
OUTPUT_CONFIG_FILE = "bp-simulator/moba/MobaEquipment.json"
IMAGE_DIR = "bp-simulator/Images/weapon"

# 确保目录存在
if not os.path.exists(IMAGE_DIR):
    os.makedirs(IMAGE_DIR)

# 专武映射 (从 Alias/weapon.yaml 提取)
EXCLUSIVE_MAP = {
    "苍鳞千嶂": "忌炎",
    "掣傀之手": "吟霖",
    "时和岁稔": "今汐",
    "赫奕流明": "长离",
    "琼枝冰绡": "折枝",
    "诸方玄枢": "相里要",
    "星序协响": "守岸人",
    "裁春": "椿"
}

# 稀有度与价格映射
RARITY_PRICE = {
    "5": 3600,
    "4": 1800,
    "3": 1000,
    "2": 400,
    "1": 150
}

def extract_image_url(html_content):
    soup = BeautifulSoup(html_content, 'html.parser')
    img = soup.find('img')
    if img and img.get('src'):
        return img['src']
    return None

def extract_stats(html_content):
    # 提取初始攻击力等
    soup = BeautifulSoup(html_content, 'html.parser')
    text = soup.get_text()
    atk = 0
    secondary = ""
    
    atk_match = re.search(r"攻击力：(\d+)", text)
    if atk_match:
        atk = int(atk_match.group(1))
    
    # 提取副属性
    lines = text.split('\n')
    for line in lines:
        if "：" in line and "攻击力" not in line:
            secondary = line.strip()
            break
            
    return atk, secondary

def process():
    if not os.path.exists(RAW_DATA_FILE):
        print(f"错误: 找不到 {RAW_DATA_FILE}")
        return

    with open(RAW_DATA_FILE, 'r', encoding='utf-8') as f:
        raw_data = json.load(f)

    processed_weapons = []

    for item in raw_data:
        name = item.get('name')
        raw_detail = item.get('raw_detail', {})
        content = raw_detail.get('content', {})
        modules = content.get('modules', [])
        
        if not modules:
            continue
            
        # 基础模块
        base_comp = modules[0]['components'][0]['content']
        img_url = extract_image_url(base_comp)
        
        # 提取稀有度 (从 HTML 中找星星图的数量或文字，或者直接从 raw_detail 找)
        # raw_detail 里的 rarity 可能是 "未知"，我们根据属性表找
        rarity = "3" # 默认
        if "447c67ca0df441a5b0dda02a5588d53620240427.png" in base_comp: rarity = "5"
        elif "f19992ad9267425892518c0c4664883420240427.png" in base_comp: rarity = "4"
        elif "6d72852277d34202863920c7414995f720240427.png" in base_comp: rarity = "3"
        elif "816b349079ea447285320573e35ef65d20240427.png" in base_comp: rarity = "2"
        elif "6516a246949b49119614f8841a01314420240427.png" in base_comp: rarity = "1"

        # 详细数值面板 (模块0，组件2)
        atk = 0
        secondary = ""
        if len(modules[0]['components']) > 2:
            stats_content = modules[0]['components'][2]['content']
            atk, secondary = extract_stats(stats_content)

        # 下载图片
        local_img = f"{name}.png"
        local_path = os.path.join(IMAGE_DIR, local_img)
        if img_url and not os.path.exists(local_path):
            try:
                print(f"正在下载 {name} 的图片...")
                resp = requests.get(img_url, timeout=10)
                if resp.status_code == 200:
                    with open(local_path, 'wb') as img_f:
                        img_f.write(resp.content)
            except Exception as e:
                print(f"下载 {name} 失败: {e}")

        weapon_info = {
            "id": name,
            "name": name,
            "rarity": int(rarity),
            "price": RARITY_PRICE.get(rarity, 1000),
            "atk": atk,
            "secondary": secondary,
            "exclusive": EXCLUSIVE_MAP.get(name),
            "icon": f"Images/weapon/{local_img}"
        }
        
        # 设计装备属性
        stats = {
            "atk": atk * 2,
            "hp": 0,
            "skillDmg": 0,
            "ultDmg": 0,
            "crit": 0
        }
        
        if "暴击" in secondary:
            val = re.search(r"([\d.]+)%", secondary)
            if val: stats["crit"] = float(val.group(1)) / 100
        
        # 多样化属性设计
        if any(kw in name for kw in ["盾", "铠", "石", "磐", "守护", "壁"]):
            stats["hp"] = 400 * int(rarity)
            stats["atk"] = int(stats.get("atk", 0) * 0.5)
        elif any(kw in name for kw in ["枪", "刀", "刃", "刺", "锋", "杀"]):
            stats["atk"] = int(stats.get("atk", 0) * 1.5)
            stats["skillDmg"] = 0.05 * int(rarity)
        elif any(kw in name for kw in ["琴", "音", "笛", "协", "奏"]):
            stats["ultDmg"] = 0.08 * int(rarity)
            stats["skillDmg"] = 0.04 * int(rarity)
        
        if rarity == "5":
            if stats["hp"] == 0: stats["hp"] = 500
            stats["skillDmg"] += 0.1
            stats["ultDmg"] += 0.1
        elif rarity == "4":
            if stats["hp"] == 0: stats["hp"] = 250
        
        weapon_info["stats"] = stats
        processed_weapons.append(weapon_info)

    # 排序：按稀有度降序，价格降序
    processed_weapons.sort(key=lambda x: (x['rarity'], x['price']), reverse=True)

    with open(OUTPUT_CONFIG_FILE, 'w', encoding='utf-8') as f:
        json.dump(processed_weapons, f, ensure_ascii=False, indent=4)
    
    print(f"处理完成，共 {len(processed_weapons)} 个武器。配置已保存到 {OUTPUT_CONFIG_FILE}")

if __name__ == "__main__":
    process()
