# 高考3500 · AI / 计算机科学与技术 语境 Anki 牌组

面向：高考英语词汇 + 未来专业方向（人工智能 / 计算机科学与技术）。

## 已生成文件

| 文件 | 位置 |
|------|------|
| `gaokao3500_AI_CS.apkg` | `output/`，并复制到 **`E:\Anki\`** |
| `gaokao3500_AI_CS.tsv` | 同上（备用导入；含音标列） |
| `media/us/gaokao3500_us_*.mp3` | 单词美式发音缓存 |
| `media/us/gaokao3500_us_ex_*.mp3` | 例句美式朗读缓存 |
| `导入说明.txt` | 同上 |

词条约 **3624**（高考源 3591 + Gemini CS 扩展 33；其中 46 词用 Gemini 稳定例句）。

## 导入 Anki（E 盘）

1. 打开 Anki → **文件 → 导入**  
2. 选：`E:\Anki\gaokao3500_AI_CS.apkg`  
3. 牌组名：**高考3500 · AI与计算机语境**  
4. 每词两张卡：`EN → CN`、`CN → EN`

> 覆盖导入前请先备份旧牌组。听不到声音时检查「自动播放音频」。

## 牌组特点（v6）

- 释义：高考词表中文义（并合并 Gemini CS 扩展词）  
- **音标**：美式 IPA（CMU / `eng-to-ipa`，个别生僻词可能空缺）  
- **例句**：优先 `data/examples_curated.jsonl`（APIMart/`gpt-4o-mini` **生成+审核**的真实 IT/AI 工业场景句）；其次 Gemini 手写覆盖；最后才是旧模板兜底  
- **发音**：Edge TTS 美式（`en-US-JennyNeural`）  
  - `EN→CN`：正面播**单词**；翻面再播**例句**  
  - `CN→EN`：翻面播单词 + 例句  

## 重新生成

```bash
cd ~/projects/高考备考/anki-gaokao-cs
source .venv/bin/activate
# 大陆访问外网常需代理（Windows 本机 Clash）：
export HTTP_PROXY=http://127.0.0.1:7890 HTTPS_PROXY=http://127.0.0.1:7890

# 1) 配置 APIMart（OpenAI 兼容），密钥只放本地 .env，勿提交
# OPENAI_API_KEY=sk-...
# OPENAI_BASE_URL=https://api.apimart.ai/v1
# OPENAI_MODEL=gpt-4o-mini

# 2) LLM 生成+审核例句（断点续跑；已有 curated 会跳过）
pip install -r requirements.txt
python generate_examples_llm.py --batch-size 20

# 3) 单词配音（已有会跳过）
python generate_audio_us.py --concurrency 8

# 4) 例句配音（例句变了会按 hash 自动重录）
python generate_audio_us.py --examples --concurrency 6

# 5) 打包
python build_deck.py
cp -f output/gaokao3500_AI_CS.apkg /mnt/e/Anki/
```

## 与晨记配合

每天 06:50–07:30：

1. **本牌组 Anki** 约 25′（新词 + 到期）  
2. **[Qwerty Learner](https://qwerty.kaiyi.cool/)** 约 10–15′  
3. 错词回 Anki 加重即可  

总工具表：`../备考资料/学习工具与站点总表.md`
