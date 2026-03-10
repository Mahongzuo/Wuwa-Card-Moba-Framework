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

def get_character_list():
    payload = {
        "catalogueId": "1105",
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
    print("正在获取共鸣者列表...")
    char_list_data = get_character_list()
    if not char_list_data or char_list_data['code'] != 200:
        print("获取列表失败")
        return

    records = char_list_data['data']['results']['records']
    full_data = []

    for record in records:
        name = record['name']
        link_id = record['content']['linkId']
        print(f"正在抓取 {name} (ID: {link_id}) 的详细数据...")
        
        detail = get_detail(link_id)
        if detail and detail['code'] == 200:
            char_info = {
                "name": name,
                "rarity": record.get('rarity', '未知'),
                "linkId": link_id,
                "raw_detail": detail['data']
            }
            full_data.append(char_info)
        
        time.sleep(0.5) # 避免请求过快

    with open("raw_characters_wiki.json", "w", encoding="utf-8") as f:
        json.dump(full_data, f, ensure_ascii=False, indent=4)
    
    print(f"全部抓取完成，共 {len(full_data)} 个角色。数据已保存到 raw_characters_wiki.json")

if __name__ == "__main__":
    main()
