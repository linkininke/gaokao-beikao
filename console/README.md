# 山西高考 · 个人备考控制台

把仓库里的 Markdown 计划变成可勾选、可计时、可阅览的本地 Web 控制台。

**不做**：高考直通车题库、新东方正文搬运。  
**做**：今日课表、复习进度、模块过关、古诗文默写、错题 1/3/7、成绩、启动清单、资源外链与刷题记账。

---

## 启动（务必进真正的 Linux shell）

提示符是 `PS ...>` → 先输入 `wsl` 回车；变成 `user@host:~$` 后再执行。

```bash
cd /home/l14645/projects/高考备考/console
unset HTTP_PROXY HTTPS_PROXY http_proxy https_proxy ALL_PROXY all_proxy

# 首次或缺依赖：
# npm install --registry=https://registry.npmmirror.com

node start-dev.mjs
```

PowerShell 一行代跑：

```powershell
wsl -d Ubuntu-24.04 -- bash -lc "cd /home/l14645/projects/高考备考/console && unset HTTP_PROXY HTTPS_PROXY http_proxy https_proxy && node start-dev.mjs"
```

浏览器：**http://localhost:5173/**

备用（等价）：

```bash
node ./node_modules/vite/bin/vite.js --host 0.0.0.0 --port 5173
```

说明：

- `start-dev.mjs`：只启动，不删 `node_modules`（日常用这个）。  
- `fix-and-start.mjs`：会删依赖并重装，仅在环境损坏时用。  
- WSL 内不要把 `HTTP_PROXY` 指到 `127.0.0.1:7890`，否则 `npm install` 易卡住。

停止：终端 `Ctrl+C`，或 `pkill -f 'vite.*5173'`。

---

## 功能页

| 页 | 作用 |
|----|------|
| 今日 | 全日课表勾选 + 块计时 + 到期回访 + 复盘 |
| 进度 | 阶段 / 月里程碑 / 教材推进 / 分科过关率 / 周记复制到 `复习进度.md` |
| 模块 | 语英 / 数物化生模块过关；设置今日主线 |
| **默写** | 课标古诗文 72 篇阅览 + 遮挡默写 + **白话译文** + 过关标记 |
| 错题 | K/R/M/C 入库；D+1 / D+3 / D+7 打卡 |
| 成绩 | 模考分项录入与轨迹 |
| 启动日 | 启动检查清单 |
| 资源 | 新东方 / 原题 / 直通车 / Anki / Qwerty 外链 + 刷题记账 |
| **随手笔记** | 右侧侧栏：草稿随时写；「保存备用」进存档列表，可随时打开查看/修改 |

### 数据会不会丢？

| 情况 | 会不会丢 | 怎么办 |
|------|----------|--------|
| 改代码 / 重装依赖 / 重启 Vite | **不会** | 进度在浏览器，不在 `node_modules` |
| 换浏览器、清站点数据、无痕模式 | **会** | 页脚「导出备份」→ 存到仓库 `user-data/` |
| 点「重置数据」 | 主数据清空 | 重置前自动留「重置前」快照 →「从快照恢复」；仍建议先导出 |
| 升级模块种子（代码里加模块） | **不会清进度** | 按 id 合并，旧过关状态保留 |

页脚：**导出备份** / **导入备份** / **从快照恢复** / 重置（双确认）。  
长期存放：[`../user-data/`](../user-data/README.md)。

---

## 古诗文 72 篇数据

- 原文源文件：`../备考资料/语文/高中生必背古诗文72篇.md`  
- 原文生成物：`src/data/gushiwen72.ts`  
- **白话译文**：`src/data/gushiwen72-yiwen.ts`（备考意译，独立维护，不被 parse 脚本覆盖）

改完原文 md 后重新生成：

```bash
cd ~/projects/高考备考
python3 console/scripts/parse_gushiwen72.py
```

译文直接改 `gushiwen72-yiwen.ts` 即可，刷新浏览器生效。
---

## 和 Markdown 的关系

控制台种子 / 页面数据对齐：

- `全日高效作息.md`、启动清单、语英 / 理科模块清单  
- `第一轮复习计划.md` 月里程碑与教材推进  
- `复习进度.md`（周末把「进度」页周记贴回去）  
- `对话记录.md` 画像与基线分 402  

Markdown 仍是说明与纸质台账；**日常执行优先用本控制台**。

可选部署：见 `DEPLOY.md`（国内访问 Cloudflare Pages 可能不稳定）。
