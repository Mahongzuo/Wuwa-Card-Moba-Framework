import json
import requests
import os
import time

def download_images():
    with open("data/characters.json", "r", encoding="utf-8") as f:
        characters = json.load(f)
    
    base_dir = "images"
    if not os.path.exists(base_dir):
        os.makedirs(base_dir)
    
    total_chars = len(characters)
    for i, char in enumerate(characters):
        name = char['name']
        char_img_dir = os.path.join(base_dir, name)
        if not os.path.exists(char_img_dir):
            os.makedirs(char_img_dir)
        
        print(f"[{i+1}/{total_chars}] 正在下载 {name} 的图片资源...")
        
        for img_type, url in char.get('images', {}).items():
            if not url: continue
            
            # 确定文件名
            ext = ".png" # 默认为 png
            if ".jpg" in url.lower() or ".jpeg" in url.lower():
                ext = ".jpg"
                
            filename = f"{img_type}{ext}"
            filepath = os.path.join(char_img_dir, filename)
            
            if os.path.exists(filepath):
                # print(f"  - {filename} 已存在，跳过")
                continue
                
            try:
                response = requests.get(url, timeout=10)
                if response.status_code == 200:
                    with open(filepath, "wb") as f:
                        f.write(response.content)
                    print(f"  - 已下载 {filename}")
                else:
                    print(f"  - 下载 {filename} 失败: HTTP {response.status_code}")
            except Exception as e:
                print(f"  - 下载 {filename} 出错: {e}")
            
            time.sleep(0.1) # 稍微延迟

    print("立绘资源同步完成。")

if __name__ == "__main__":
    download_images()
