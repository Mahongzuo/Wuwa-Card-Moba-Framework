# 鸣潮对战模拟器 (Wuwa Card & MOBA Framework)

基于《鸣潮》角色数据的对战模拟器，包含**卡牌对战**与**MOBA 对战**两种模式，支持人机与 P2P 联机。

---

## 项目概述

本项目是一个鸣潮主题的 Web 对战模拟器，提供：

- **卡牌对战**：回合制 3v3 BP 选人，策略博弈，支持单机 vs AI 与 P2P 联机
- **MOBA 对战**：实时推塔竞技，支持 1v1/3v3 人机与 P2P 联机

---

## 功能特性

### 卡牌对战模式

- 回合制战斗，3 人小队选人
- 元素克制、技能释放、延奏技能
- 单机对战 AI
- **P2P 联机**：通过 PeerJS (WebRTC) 与好友实时对战

### MOBA 对战模式

- 实时推塔攻水晶
- **1v1 人机**：单路对线，与 AI 单挑
- **3v3 人机**：三路激战，2 名 AI 队友
- **1v1 对战**：P2P 联机，与好友 1v1
- **3v3 对战**：P2P 联机，与好友 3v3（含 AI 队友）
- 英雄技能（Q/R）、闪现、普攻、商店购买
- 小兵、野怪、防御塔、水晶

---

## 项目架构

```
Wuwa/
├── bp-simulator/           # 主应用
│   ├── home.html           # 首页入口
│   ├── index.html          # 卡牌对战入口
│   ├── moba.html           # MOBA 对战入口
│   ├── main.js             # 卡牌模式主逻辑（含 P2P）
│   ├── moba-main.js        # MOBA 模式入口（含 P2P）
│   ├── battle.js           # 卡牌战斗管理器
│   ├── engine.js           # 卡牌伤害计算引擎
│   ├── ai.js               # 卡牌 AI
│   ├── moba/               # MOBA 模块
│   │   ├── MobaGame.js     # 游戏主循环、状态、网络
│   │   ├── MobaConfig.js   # 配置与地图数据
│   │   ├── MobaEngine.js   # 伤害计算
│   │   ├── MobaMap.js      # 地图与相机
│   │   ├── MobaHero.js     # 英雄
│   │   ├── MobaMinion.js   # 小兵
│   │   ├── MobaMonster.js  # 野怪
│   │   ├── MobaTower.js    # 防御塔
│   │   ├── MobaCrystal.js  # 水晶
│   │   ├── MobaRenderer.js # 渲染
│   │   ├── MobaHUD.js      # HUD
│   │   └── MobaAI.js       # MOBA AI
│   └── public/
│       ├── data/index.json # 角色数据（卡牌与 MOBA 共用）
│       └── images/         # 角色图片
├── waves-plugin-main/      # 鸣潮 Waves 插件
└── *.py                   # 数据处理脚本
```

### 技术栈

- **前端**：原生 JavaScript (ES Module)、HTML5 Canvas
- **构建**：Vite
- **联机**：PeerJS (WebRTC P2P)
- **数据**：JSON 角色数据

---

## 使用方法

### 环境要求

- Node.js 16+
- npm 或 pnpm

### 安装依赖

```bash
cd bp-simulator
npm install
```

### 启动开发服务器

```bash
npm run dev
```

浏览器访问 `http://localhost:5173`，默认会跳转到首页 `home.html`。

### 构建生产版本

```bash
npm run build
```

构建产物在 `dist/` 目录，可部署到任意静态托管服务。

### 预览构建结果

```bash
npm run preview
```

---

## 联机说明

### 卡牌对战 P2P

1. 进入卡牌对战 → 选择「联机对战 (P2P)」
2. **创建房间**：复制你的 Peer ID 发给好友
3. **加入房间**：输入好友的 Peer ID 并点击「加入」
4. 连接成功后轮流选人，选满后开始战斗

### MOBA 对战 P2P

1. 进入 MOBA 对战 → 选择「1v1 对战」或「3v3 对战」
2. **创建房间**：复制 Peer ID 发给好友
3. **加入房间**：输入好友的 Peer ID 并点击「加入」
4. 双方选择英雄并确认，游戏自动开始
5. **房主**运行完整游戏逻辑，**客人**发送操作、接收状态同步

> 联机使用 PeerJS 默认信令服务器，首次连接可能需要几秒建立 WebRTC 通道。

---

## 操作说明

### 卡牌对战

- 选人阶段：点击角色卡片选择，确认后轮到对方
- 战斗阶段：使用技能按钮、延奏、结束回合

### MOBA 对战

| 操作 | 按键 |
|------|------|
| 移动 | WASD |
| 技能 Q | Q（点击目标释放） |
| 技能 R | R（点击目标释放） |
| 闪现 | E（点击目标位置） |
| 商店 | B |
| 普攻/移动 | 左键点击敌人 / 右键点击地面 |
| 小地图 | 点击或拖拽移动视角 |

---

## 数据来源

角色数据来自 `public/data/index.json`，包含角色名称、元素、武器、属性、技能等。可通过项目中的 Python 脚本（如 `process_wiki_data.py`、`fetch_weapons_wiki.py`）从维基等来源更新数据。

---

## 许可证

本项目为爱好者作品，仅供学习交流使用。鸣潮及相关角色、素材版权归库洛游戏所有。
