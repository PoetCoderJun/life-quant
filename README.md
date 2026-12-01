# Life Quant（人生投研）

> **把人生当成一只主动管理基金来做量化投研。**  
> An AI Agent Skill for Personal Finance Quantitative Research — multi-source ledger estimation, institutional-grade editorial A4 PDF monograph (with Two-Layer Quant Risk, Counterfactual Backtest, Monte Carlo & Stress Testing), offline interactive L3 Strategy Lab, and shareable vertical insight cards.

---

## 核心理念（Three-Layer Architecture）

1. **Skill（本仓库 · 通用方法与引擎）**：提供零外部依赖的量化分析引擎、专刊级 SVG 图库、A4 打印模板与交互式实验台生成器。它是**参考起点**，不是死锁约束。
2. **Memory（本地 `memory.md` · 个性化层）**：仅存于用户本地，记录专属统计口径、画像特征、定制专题、商户别名与 FIRE 目标参数。本仓库不含任何个人数据。
3. **Ledger（本地 `ledger.xlsx` · 多源账本底座）**：汇集支付宝/微信/银行/信用卡账单导出、已授权邮箱记录或口述/截图材料，统一维护为 5 张表（`Transactions`、`Assets`、`FX`、`NetWorth`、`Meta`）。

---

## 核心能力

### 1. 多源自动估账与智能商户归一
- 支持多币种折算、自动去重与冲正抵减、订阅与固定刚性支出识别。
- `scripts/merchant.js` 自动清洗支付通道前缀与订单尾缀，并严格保护连续星号脱敏的个人姓名不被误合并。

### 2. 前浅后深 · 双层量化投研专刊（14 页 A4 PDF）
- **前半本（核心章节 01–04，通俗易懂）**：开支结构与月中节奏、收入台阶与来源集中度、储蓄防线与资金流向 Sankey、FIRE 财务自由路径与 12 因素敏感度龙卷风图——自然融入正结余胜率、历史净值回撤与概率区间视角。
- **后半本（Chapter 05 深度量化投研专题 · 3 页）**：
  - **风险审计与风格因子**：水下回撤曲线（Underwater Drawdown）、财务健康五维风格暴露（Factor Exposure）、全期净值增长归因桥。
  - **回测、消融与信号检验**：「如果当时」超额现金配置反事实回测（0%/3%/5%/7%）、多因素消融实验（Ablation Study）、月中领先信号 Spearman Rank IC 检验、月度消费滞后自相关（ACF）。
  - **概率仿真、滚动核验与抗压**：2,000 路径蒙特卡洛概率扇形图（P10/P50/P90）与达阵年限直方图、实际回报 × 涨薪节奏二维敏感度热力矩阵、历史滚动核验（Walk-Forward Audit）、6 情景极端抗压测试矩阵（Stress Test）。
  - **首次引入任何专业概念均配一句话白话释义**，兼顾专业深度与可读性。

### 3. L3 离线交互式个人财务实验台（`life_lab.html`）
- 零外网依赖、单文件浏览器离线运行：实时拖动月薪、开支、固定资产目标、实际回报、涨薪节奏与市场波动滑块，即时重跑 1,000 次蒙特卡洛并重绘概率扇形图，一键保存为多方案横向对比表；支持本地快照注册表（`life_lab_registry.json`）跨期追踪「上期预测 vs 本期实盘」。

### 4. 克制边界与隐私原则
- **只识别注意点与量化杠杆，不替用户发号施令**：客观摊清结构张力与边际弹性，具体消费与生活取舍完全由用户自主决定。
- **严格隐私粒度**：个人私密生活规划仅保留在本地 `memory.md`，研报正文抽象为财务目标项；独立的竖屏分享洞察卡默认脱敏。

---

## 目录结构

```text
.
├── SKILL.md                   # Skill 主入口（遵循 skill-creator 渐进式披露规范）
├── agents/openai.yaml         # Agent 接口元数据
├── references/
│   ├── bookkeeping.md         # 多源估账、账本结构与商户归一规范
│   ├── analysis.md            # 核心五块分析与 FIRE 推算口径
│   ├── quant-lab.md           # 双层量化架构、L2/L3 引擎与白话释义对照
│   ├── report.md              # 研报禁写清单、可插拔模块与版式蓝图
│   ├── charts.md              # 专刊级 SVG 图库使用文档
│   └── share.md               # 竖屏洞察卡选题与脱敏规范
├── scripts/
│   ├── quant.js               # L2/L3 量化引擎（回撤/五维画像/回测/MC/Rank IC/ACF/抗压/Walk-Forward）
│   ├── lab.js                 # L3 交互式个人财务实验台与快照注册表生成器
│   ├── projection.js          # 永续保本 FIRE 推算引擎
│   ├── charts-editorial.js    # 17 种高密度专刊 SVG 图库
│   ├── report-kit.js          # A4 专刊排版组件库
│   ├── book.js / merchant.js  # 账本读取与商户名归一
│   ├── ledger_io.py           # Excel ledger.xlsx <-> JSON 读写
│   └── render_pdf.sh / render_card.sh / check_deps.sh
└── assets/                    # A4 研报与竖屏卡片 HTML/CSS 模板
```

---

## 快速安装与使用

### 安装到 Agent Skills 目录
将本仓库克隆至你的 Agent Skills 目录即可（例如 `~/.agents/skills/life-quant` 或 `~/.codex/skills/life-quant`）：

```bash
git clone https://github.com/PoetCoderJun/life-quant.git ~/.agents/skills/life-quant
```

### 环境依赖检查
需要 Node.js、Python 3（`openpyxl` / `Pillow`）、Chrome/Chromium 与中文字体，可运行：

```bash
bash ~/.agents/skills/life-quant/scripts/check_deps.sh
```

### 开始使用
直接把你的支付宝/微信/银行账单导出（或已有 `ledger.xlsx`）交给支持 Skills 的 AI Agent，说一句：
> 「用人生投研帮我做一份个人财务深度量化研报和交互实验台」

---

## License

MIT License. See [LICENSE](./LICENSE).
