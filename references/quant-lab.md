# 人生量化投研与交互实验台（双层融合 + L3 深度专题）

本模块把机构投研的量化方法论（回撤审计、风格因子暴露、反事实回测、消融实验、领先信号 Rank IC、自相关 ACF、蒙特卡洛路径仿真、二维敏感度矩阵、样本外滚动核验与交互实验台）引入个人财务，采用**「前浅后深」双层结构**。

---

## 一、双层融合原则

### 第一层：前半本核心章节（01–04）——自然融入量化思维（普通人一眼看懂）
在原有开支、收入、储蓄资产与 FIRE 章节中，**润物细无声地融入量化视角**，不堆砌黑话、不生硬说教：
- **01 开支**：除趋势与分类外，自然带出大额脉冲集中度与月中花销节奏信号（如前 10 天花超中位线时月底储蓄率的变化）。
- **02 收入**：自然带出单一来源/雇主集中度（类似单票集中度风险视角）与收入台阶稳定性。
- **03 储蓄与资产**：自然带出月度正结余胜率、历史净值最大回撤与现金闲置拖累。
- **04 FIRE 财务自由（可选，仅在用户需要时启用）**：不再只靠单条确定性直线——在基准路径旁自然并列**概率区间**（顺风前 10% / 中位 50% / 逆风 90% 达阵年限与 15 年内达阵概率），让读者既看清公式基准，也一眼明白现实波动范围。若用户首轮选择不做 FIRE 分析，则跳过本章及蒙特卡洛达阵年限，量化专题聚焦水下回撤、五维风格、历史对照回测、多因素消融、领先信号 Rank IC、消费 ACF、历史滚动核验与极端抗压测试。

### 第二层：后半本专门量化专题（Chapter 05，建议 2–3 页深度展开）——越深越专业越好
专门开辟多页**「05 量化投研专题」**，放心做深做透；唯一要求是：**首次引入某个专业概念时，顺手配一句大白话释义**（说明它是什么、看它有什么用），避免零解释直接甩黑话。

| 专业概念 | 首次出现时的一句话白话释义（可直接化用） |
| :--- | :--- |
| 水下回撤曲线（Underwater Drawdown） | 追踪净资产相对此前阶段最高点的跌幅与修复时长，直观衡量财富曲线最难熬的回撤期。 |
| 财务风格因子画像（Factor Exposure） | 把个人财务拆成开支刚性、现金闲置、大额脉冲、收入集中、跨币种五个维度体检，看清结构张力所在。 |
| 历史对照回测（Counterfactual Backtest） | 用真实历史现金流模拟「如果当时把超额现金拿去理财，净资产与收益会差多少」。 |
| 多因素消融实验（Ablation Study） | 分别剔除某一项波动来源（如最高 3 个脉冲月、订阅增量等），量化它对历史储蓄率的真实拖累。 |
| 领先信号 Rank IC（Leading Signal IC） | 衡量上半月花销特征对月底储蓄率的提前预测相关度（绝对值越大、预警越准）。 |
| 滞后自相关（ACF） | 检验本月消费与 1–6 个月前是否有关联，判断支出是「持续惯性」还是「脉冲后自然回落」。 |
| 蒙特卡洛路径仿真（Monte Carlo） | 把市场涨跌、涨薪延期与偶发空窗放进 2,000 次随机模拟，生成顺风/中位/逆风的达阵概率分布。 |
| 历史滚动核验（Walk-Forward Audit） | 站在半年前仅用当时已知数据往后推算，再与真实结果比对，检验预测模型是否贴近现实。 |
| 极端抗压测试（Stress Test） | 模拟断薪 3–12 个月或投资大跌 25% 等极端情况，测算现有安全垫可撑月数与修复周期。 |

同时全程严守 `SKILL.md` 底线：**只客观呈现量化事实、结构张力与不同选择的杠杆后果，不替用户发号施令**；**个人私密生活细节不进研报**（统一抽象为「预留固定资产目标」）。

---

## 二、专门量化专题的 3 页参考蓝图（Chapter 05 · P12–P14）

- **05 (1/3) 风险审计、水下回撤与风格因子画像**：
  - 4 KPI（月度正结余胜率、历史最大净值回撤、月均开支波动率、现金安全垫月数）
  - 水下回撤面积图（`CE.underwaterChart`）+ 财务健康五维风格暴露图（`CE.profileBars`）
  - 净值增长归因桥（`CE.waterfallBridge`：底薪贡献 / 奖金脉冲 / 开支控制 / 估值与汇兑残差）+ 历史净值回撤明细表
- **05 (2/3) 历史对照回测、消融实验与信号检验**：
  - 「如果当时」超额现金配置回测多曲线图（`CE.lineChart`：0% / 3% / 5% / 7%）+ 多因素消融实验柱图（`CE.multiBars` / `CE.hbars`）
  - 月中领先信号 Rank IC 检验横向条（`CE.divergingHbars` 或 `CE.hbars`）+ 月度消费滞后自相关 ACF 柱图（Lag 1–6，含 ±置信参考线）
  - 一句话白话释义 + 客观发现解读
- **05 (3/3) 蒙特卡洛概率分布、二维敏感度、滚动核验与极端抗压**：
  - 2,000 路径蒙特卡洛概率扇形图（`CE.fanChart`）+ 达阵年限概率分布直方图（`CE.multiBars`）
  - 实际年回报 × 涨薪节奏二维敏感度热力矩阵（`CE.matrix2DHeatmap`）+ 历史滚动核验（Walk-Forward：站在 6 个月前预测 vs 真实）
  - 6 情景极端抗压测试矩阵表（`RK.table`）

---

## 三、L2/L3 核心脚本接口

1. **`scripts/quant.js`**（零依赖、固定随机种子可复现）：
   - `analyzeStability(monthlySeries, netWorthSeries)`（注意：`netWorthSeries` 必须过滤掉 `forward`/`scenario` 未来推算行，只保留截至日期前的真实历史行！）
   - `computeLifeProfile(params)`
   - `runCounterfactual(monthlySeries, opts)`
   - `runMonteCarlo(projParams, mcOpts)`（含 `yearlyBands` 与 `arrivalHistogram`）
   - `runStressTests(params)`
   - `analyzeEarlyWarnings(spendTxs, monthlySeries, opts)`
   - `computeLeadingSignalIC(spendTxs, monthlySeries)`（Spearman Rank IC）
   - `computeACF(values, maxLag)`（滞后 1–6 月自相关）
   - `runMcHeatmap2D(projParams, opts)`（实际回报 × 涨薪节奏二维矩阵）
   - `runWalkForwardAudit(completeMonths, netWorthSeries, opts)`
2. **`scripts/charts-editorial.js`** 新增量化专刊图：
   - `fanChart`、`profileBars`、`underwaterChart`、`matrix2DHeatmap`
3. **`scripts/lab.js`**（L3 交互式个人财务实验台 + 跨期快照注册表）：
   - `updateRegistry(registryPath, snapshot, defaultExperiments)`：将快照与方案表存于用户本地目录（如 `life_lab_registry.json`），绝不写入开源 Skill 目录。
   - `renderLifeLabHtml(payload)`：输出零外网依赖的离线交互式 `life_lab.html`，支持实时调参重算蒙特卡洛并一键保存为对比方案。
