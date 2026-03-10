import requests
import json
import time

BASE_URL = "https://api.kurobbs.com"
WIKI_LIST_URL = f"{BASE_URL}/wiki/core/catalogue/item/getPage"
WIKI_DETAIL_URL = f"{BASE_URL}/wiki/core/catalogue/item/getEntryDetail"

HEADERS = {
    "wiki_type": "9",
    "source": "ios",
    "Content-Type": "application/x-www-form-urlencoded"
}

def get_weapon_list():
    payload = {
        "catalogueId": "1106", # 武器列表 ID
        "limit": 1000
    }
    response = requests.post(WIKI_LIST_URL, data=payload, headers=HEADERS)
    if response.status_code == 200:
        return response.json()
    return None

def get_detail(link_id):
    payload = {
        "id": link_id
    }
    response = requests.post(WIKI_DETAIL_URL, data=payload, headers=HEADERS)
    if response.status_code == 200:
        return response.json()
    return None

def main():
    print("正在获取武器列表...")
    weapon_list_data = get_weapon_list()
    if not weapon_list_data or weapon_list_data['code'] != 200:
        print("获取列表失败")
        return

    records = weapon_list_data['data']['results']['records']
    full_data = []

    for record in records:
        name = record.get('name', '未知武器')
        content = record.get('content', {})
        link_id = content.get('linkId')
        
        if not link_id:
            print(f"警告: {name} 缺少 linkId，跳过...")
            continue
            
        print(f"正在抓取 {name} (ID: {link_id}) 的详细数据...")
        
        try:
            detail = get_detail(link_id)
            if detail and detail['code'] == 200:
                weapon_info = {
                    "name": name,
                    "rarity": record.get('rarity', '未知'),
                    "linkId": link_id,
                    "raw_detail": detail['data']
                }
                full_data.append(weapon_info)
            else:
                print(f"获取 {name} 详情失败: {detail.get('msg') if detail else '无响应'}")
        except Exception as e:
            print(f"抓取 {name} 出错: {e}")
        
        time.sleep(0.3)

    with open("raw_weapons_wiki.json", "w", encoding="utf-8") as f:
        json.dump(full_data, f, ensure_ascii=False, indent=4)
    
    print(f"全部抓取完成，共 {len(full_data)} 个武器。数据已保存到 raw_weapons_wiki.json")

if __name__ == "__main__":
    main()
