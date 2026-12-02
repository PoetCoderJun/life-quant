---
name: rensheng-touyan
description: >-
  当用户要做个人财务投研、自动估账、更新账本、出个人财务量化研报 PDF、做个人财务回测与抗压测试、
  生成离线交互式财务实验台、查订阅或（可选）做 FIRE 财务自由规划时使用。以账单导出
  （支付宝/微信/银行/信用卡）、已授权邮箱记录及其他收支与资产材料为输入，维护 ledger.xlsx 与
  memory.md，交付高密度 A4 双层量化投研研报 PDF 与离线交互实验台。
---
# 人生投研

只做两件事：**估账单**（把多源收支和资产材料估成一份大致准确的账本，够做财务分析即可，不逐笔审计）与**出投研**（交付高密度个人财务双层量化研报 PDF，以及可选的离线交互实验台）。

## 三层架构

1. **Skill（本目录 · 参考方法与脚本）**：提供通用的估账方法、分析引擎、高密度专刊 SVG 图库与打印模板。脚本与版式都是**参考起点**，不是死锁约束——遇到不同财务结构的个人时，按实际账本与需求选用、替换或扩展。
2. **Memory（`<账本文件夹>/memory.md` · 个性化层）**：记录单个用户的专属口径、画像特征、定制专题、商户别名与推算参数。开源初始为空，由助手在使用中自动沉淀；**凡与默认参考不同之处，一律以 `memory.md` 为准**。
3. **账本（`<账本文件夹>/ledger.xlsx` · 多源底座）**：汇集账单导出、邮箱记录以及截图/口述等任何收支与资产材料，统一写入五张表（`Transactions`、`Assets`、`FX`、`NetWorth`、`Meta`）。

## 不可破的底线

1. **估，不审计；不编造数据。** 所有交易与资产数字必须来自材料或明确计算；原始 `counterparty` 保留不覆盖不打码，分析和排名按归一名归组；含连续星号脱敏的个人名绝不合并。不要拿日常消费分类去问用户。
2. **只问会改变结论的大额问题与已启用的目标参数。** FIRE 财务自由分析（测算什么时候能退休）为**可选模块、非必填**——首轮主动询问用户需不需要；若不需要则全程跳过 FIRE 提问与章节。大额性质（如薪资/奖金/房租/互转）及（仅在启用 FIRE 时的）目标参数只在聊天里问，回答后写入账本和 `memory.md`；未回答不阻塞其余章节。
3. **研报只写客观财务分析、关注点与杠杆测算，严守禁写与隐私粒度。** 记账口径、数据来源、待确认项、对账数字、信用/逾期/负债行为都不进研报；个人生活细节（如具体置业城市、具体买房买车计划或私密动机）只留在 `memory.md`，研报正文统一抽象为「预留固定资产目标 / 余额」等财务项。**识别数据中值得注意的信号与结构张力，但不要居高临下直接替用户做消费或生活决策**（例如不直接指令用户停掉某项订阅、砍掉某项爱好或强行设消费硬顶），而是用客观事实和量化杠杆把取舍摊清，由用户自行判断。
4. **交付物清晰、中文无缺字。** 本版聚焦交付高密度双层量化研报 PDF（`人生投研_截至YYYY-MM-DD.pdf`，遵循上述隐私粒度）与离线交互式财务实验台（`life_lab.html`）。

## 工作流

1. **读与冷启动**：先读 `memory.md` 和 `ledger.xlsx`。首次使用且两者与输入材料均为空时，请用户提供至少一路材料（支付宝/微信/银行账单导出、授权消费邮箱，或其他收支/资产材料），并**顺手询问是否需要做 FIRE 财务自由分析（测算什么时候能退休）**，等待输入后再建账；不要编造空报告。
2. **估账与合并**：将新增材料按 [references/bookkeeping.md](references/bookkeeping.md) 合并归类并更新 `ledger.xlsx` 与 `memory.md`（若仅出研报且账本已就绪，跳过此步）。
3. **问与画像适配**：集中询问会影响结论的大额项；**仅在用户需要 FIRE 分析时**追问 FIRE 目标参数（不需要则直接跳过并在 `memory.md` 记为关闭）；同时结合账本特征，向用户提议 1–2 个贴合其画像的可插拔专题（或承接用户自提视角），确认后记入 `memory.md`。
4. **分析与推算**：按 [references/analysis.md](references/analysis.md) 跑核心分析及已启用专题（商户按归一名聚合）；若启用 FIRE，用 `scripts/projection.js`（或 `memory.md` 定制方法）更新未来情景；同时按 [references/quant-lab.md](references/quant-lab.md) 调用 `scripts/quant.js` 与 `scripts/lab.js`：前半本核心章节自然融入胜率回撤、月中信号与（若启用 FIRE）概率区间等量化思维，后半本可独立展开 2–3 页深度量化专题（首次引入专业概念须配一句话白话释义）并产出 L3 交互实验台。
5. **出研报与自检**：按 [references/report.md](references/report.md)（含 FIRE 默认 11 页核心骨架 + 2–3 页深度量化专题；跳过 FIRE 时自动省略 FIRE 章节，已定制按 `memory.md`），用 `scripts/charts-editorial.js` + `scripts/report-kit.js`（善用 `K.editorialNote` 填补单页底部留白，将真实统计数据翻译为类似年度报告般有共鸣、有故事感的生活洞察，不硬套人设）+ `assets/report-template.html` 生成 HTML，`scripts/render_pdf.sh` 导出 PDF，并完成禁写词扫描与逐页视觉核验。
6. **交付与汇报**：交付研报 PDF，如启用 L3 实验台则同步输出本地可离线打开的 `life_lab.html` 与快照注册表。聊天里仅汇报截至日期、两三个核心发现、待确认问题与可选专题，不复述明细。

## 按需加载参考

- 估账、账本结构、商户名归一、`memory.md` 初始骨架 → [references/bookkeeping.md](references/bookkeeping.md)
- 核心分析、非固定月薪适配、可选 FIRE 推算参数 → [references/analysis.md](references/analysis.md)
- 量化风控、历史回测、概率区间、抗压测试与 L3 交互实验台 → [references/quant-lab.md](references/quant-lab.md)
- 研报禁写清单、核心骨架 + 可插拔模块、版式蓝图与自检 → [references/report.md](references/report.md)
- 高密专刊 SVG 图库（`charts-editorial.js`）与兼容图库 → [references/charts.md](references/charts.md)
- 环境检查：出图前可运行 `scripts/check_deps.sh`（需 Chrome/Chromium、中文字体、Node.js、Python 3 + `openpyxl`）。
