# 图表目录（ChartsEditorial & WorkspaceCharts）

本技能提供两套零依赖 SVG 图表参考渲染器，均只负责排版已算好的数值、不做财务判断：

1. **`scripts/charts-editorial.js`（打印研报优先推荐）**：高密度私人财富专刊视觉体系（深林绿 `#14453D` · 陶土红 `#C25638` · 铜金 `#B88A3E` · 暖米白纸底），专为 A4 三列（`width: 225`）、两列（`width: 335`）与通栏（`width: 685`）高密网格设计，内置：
   - `comboBars`（柱 + 均线 + 直接事件标注 `annotations`）
   - `multiBars`（单系列/分组/堆叠柱 + 叠加折线 + 标注）
   - `lineChart`（多系列折线/面积 + 虚线预测 + 目标水平线 + 垂直里程碑）
   - `donutChart`（紧凑环图，`stackedLegend: true` 双行图例防重叠）
   - `divergingHbars`（双向横向条，用于同比增减与 **FIRE 龙卷风敏感度图**，负向自动留槽防碰撞）
   - `hbars`（横向排名条）
   - `heatmapMatrix`（类别 × 月份热力矩阵）
   - `butterflyBuckets`（**票面频次占比 vs 金额占比双侧蝴蝶图**）
   - `dailyBars`（尖峰月逐日柱 + 高额标色与事件直标）
   - `sankeyFlow`（防重叠通栏现金流 Sankey，直接消费 `translateSankey` 输出）
   - `waterfallBridge`（同比结余桥 / 净值归因桥 / 达阵贡献桥）
   - `capitalStack`（FIRE 起点本金 + 累计结余 + 实际复利堆叠柱）
   - `progressMeter`（带参考刻度的进度条）
2. **`scripts/workspace-charts.js`（兼容旧版图库）**：保留原 dashboard 图与旧版小图，详目见下。

## 目录

- [研报小图](#研报小图)
  - [bars（竖柱：单系列、分组、堆叠）](#bars竖柱单系列分组堆叠)
  - [trend（折线）](#trend折线)
  - [hbars（横向排名条）](#hbars横向排名条)
  - [ring（小环图）](#ring小环图)
  - [tiles（小热力）](#tiles小热力)
  - [bridge（小瀑布）](#bridge小瀑布)
  - [meter（进度条组）](#meter进度条组)
- [原 dashboard 大图](#原-dashboard-大图)
- [stackedMonths（月度堆叠柱）](#stackedmonths月度堆叠柱)
- [donut（构成环）](#donut构成环)
- [treemap（比例矩形）](#treemap比例矩形)
- [waterfall（有符号变化瀑布）](#waterfall有符号变化瀑布)
- [heatmap（分类 × 月份矩阵）](#heatmap分类--月份矩阵)
- [lines（趋势折线）](#lines趋势折线)
- [sankey（现金流来源与去向）](#sankey现金流来源与去向)
- [辅助导出](#辅助导出)

渲染器：`scripts/workspace-charts.js`。两类图：

- **研报小图**（打印用，优先）：`bars`、`trend`、`hbars`、`ring`、`tiles`、`bridge`、`meter`。为 A4 上一行 2–3 张的图组设计：三列传 `width: 340`，两列传 `width: 480`，字号 10–12。
- **原 dashboard 大图**：`sankey`、`stackedMonths`、`donut`、`treemap`、`waterfall`、`heatmap`、`lines`，宽 1000，适合通栏。研报里只有 `sankey` 建议用（通栏）；其余优先换成对应的小图。

辅助导出：`setStatic(true)`（打印前调用一次：去掉点击/下钻属性、交互提示和图下方的方法说明）、`escape`、`format`、`palette`。

模块只负责排版已算好的数值，**不做任何财务判断**。缺失值传 `null`：渲染器把 `null` 画成空缺，不当成 0。在 Node 中：`const Charts = require('./scripts/workspace-charts.js'); Charts.setStatic(true);`，输出是 SVG 字符串，用 `report-kit.js` 的 `K.fig(title, svg)` 放进图组。

金额和分析引擎同一套本位币。标签由调用方翻译：引擎给出类别 key（如 `housing`），用 `scripts/book.js` 的 `label(key)` 翻成中文（对照表见 [bookkeeping.md](bookkeeping.md) 第 1 节）；sankey 用 `translateSankey(graph)`；资产可用性用 `LIQUIDITY_LABELS`。

下列「分析 API」均来自 `scripts/`。`FinancialAnalysis` 简称 `A`，`FinanceWorkspace` 简称 `W`，`FinanceTransactions` 简称 `T`。

---

## 研报小图

共同参数：`width`（默认 340）、`height`（默认 210）、`format`（`'money'` 默认，万为单位简写；`'pct'` 百分比；`'int'` 整数）。月份 `'YYYY-MM'` 和日期 `'YYYY-MM-DD'` 在横轴自动缩写成 `YY.MM`，太密时自动隔几个标一次。

### bars（竖柱：单系列、分组、堆叠）

```js
Charts.bars({
  labels: ['20XX-01', '20XX-02'],                       // 横轴
  series: [{ label: '收入', color: '#287d78', values: [30000, 32000] },
           { label: '净消费', color: '#e18c73', values: [15000, 18000] }],
  stacked: false,                                       // true = 按系列堆叠（正负分开）
  overlay: { label: '结余', values: [15000, 14000] },   // 可选：同轴折线
  highlight: [1],                                       // 可选：单系列时把这些柱标成强调色
  valueLabels: true, width: 340
})
```

来源：`W.analyze(book,{start,end}).cumulative`（`income`、`net`、`surplus`）；类别堆叠用 `.stacks`（`months = stacks.series.map(s => s.month)`，每个 `stacks.keys[k]` 的 `values = stacks.series.map(s => s.values[k].value)`）；单类/单商户月度用 `W.costExplorer(...).history`；年度对比用 `W.yearComparison`。用于：收入 vs 净消费、类别逐月结构、某类走势、按星期/金额档的分布。

### trend（折线）

```js
Charts.trend({
  series: [{ label: '储蓄率', color: '#5367d8', points: [{ x: '20XX-01', value: 50.0 }], area: true },
           { label: '预测', dash: true, points: [{ x: '20XX-12-01', value: 500000 }] }],
  target: { value: 50, label: '目标' },   // 可选
  format: 'pct', endLabels: true, zero: true
})
```

`points[].x` 可为月份或日期，按所有系列的并集排序；`value: null` 断开。来源：储蓄率、累计结余用 `cumulative`；本月 vs 上月日累计用 `W.monthlyReview(...).daily.current|previous`（对 `value` 做累加）；每日消费用 `W.consumptionTimeline`；净值用 `W.wealthHistory`（历史行一条线，`scenario` 行另一条 `dash: true` 的线、图例「预测」，把交界那一行同时放进两条线让它们相接）。

### hbars（横向排名条）

```js
Charts.hbars([{ label: '商户A', value: 120000, sub: '12 次' }], { width: 340, max: 8, single: false, format: 'money' })
```

来源：`ranking.merchant` / `ranking.category`、`A.grouping`、`W.recurringCandidates`（年化 = 金额 × 每年次数）、`W.assets(...).groups`。用于 Top 商户、订阅年化、类别占收入比例、机构分布。

### ring（小环图）

```js
Charts.ring([{ label: '住房', value: 120000, color: '#287d78' }], { center: '30.0 万', sub: '窗口净消费', max: 6 })
```

只画正值，超过 `max` 项合并为「其他」，右侧图例带占比。来源：`ranking.category`、`incomeStacks`/`ranking`（收入来源）、`W.assets(book,{dimension})` 的 `groups`（资产类别、币种、机构、可用性）。

### tiles（小热力）

```js
Charts.tiles({ months: ['20XX-01', '20XX-02'], rows: [{ label: '旅行', values: [0, 18000] }], width: 480 })
```

每行独立色阶（深色 = 该行自己的高月份，和 dashboard 的类别矩阵一致），格子够宽时写简写金额；`null` 格子留浅灰。来源：`W.analyze(...).heatmap`（`values: row.cells.map(c => c.value)`）、`A.matrix`、`W.incomeContinuity`（活跃月记 1）。

### bridge（小瀑布）

```js
Charts.bridge([{ label: '收入变化', value: 0 }, { label: '消费影响', value: 23601 }], { totalLabel: '结余变化' })
```

每项是有符号变化，末尾自动加合计柱（`total: false` 关掉）。来源：`W.accumulationDrivers`（`comparable` 为 true 时：`incomeChange`、`costEffect`，合计 = `surplusChange`）；`W.changeContribution(...).category`（`available` 为 true 时，用 `delta`，消费增加为正）；`W.balanceBridge`（`cashSurplus` 与 `unreconciled`，标签写「工资结余」「其他变动」）。

### meter（进度条组）

```js
Charts.meter([{ label: '现金可覆盖生活费', value: 16, max: 24, text: '16 个月' }], { width: 340 })
```

用于 FIRE/目标进度、现金覆盖月数、固定支出占收入比、储蓄率与目标对比。`mark` 可画一条参考刻度。

---

## 原 dashboard 大图

## stackedMonths（月度堆叠柱）

**一句话：** 各月金额如何按类别（或商户、账户）堆叠，正负分开，缺月保持空洞。

**回答的问题：** 「这几个月的钱主要花在（或来自）哪些类别？哪个月结构变了？」

**输入：**

```js
Charts.stackedMonths({
  months: ['20XX-01', '20XX-02'],          // 或 {key,label,month}
  series: [
    { key: 'housing', label: '住房', color: '#287d78', values: [10000, null] }
  ]
})
```

`values[i]` 与 `months[i]` 对齐。`null` = 该月无记录或金额未折算，柱段不画，也不得改成 0。某类该月确实没有交易、但该月是已记录月，应传 `0`。

**由哪套分析产出：**

- `W.analyze(book, filters).heatmap`（来自 `A.matrix`）：`months` 用 `heatmap.months`，每行 `{key: row.key, label: label(row.key), values: row.cells.map(c => c.value)}`。
- 或 `W.analyze(...).stacks` / `incomeStacks`（`W.stackData`）：`months = stacks.series.map(s => s.month)`；对每个 `stacks.keys[k]`，`values = stacks.series.map(s => s.values[k].value)`。
- `A.report(book, {month, months, mode}).trend`：可画单系列净支出或收入，`values: trend.map(r => r.net)`；缺月 `r.income/expense/net` 为 `null`。
- `W.costExplorer(...).history`：某一类/商户的月度序列 `[{month, value}]`。

**何时用：** 通用分析里展示「类别（或收入来源）随月变化」；证明某个发现「集中在某几个月」或「本月结构与前几个月不同」。

**何时不用：** 只有一个月、或只想看当期构成（改用 `donut`/`treemap`）；要看累计路径（改用 `lines`）；要看资金进出守恒（改用 `sankey`）。本渲染器不在柱上叠加折线；需要「柱 + 结余线」时另画一张 `lines`。

**不完整规则：** 未出现在 `coverage.recordedMonths` 里的月，对应 `values` 必须是 `null`。不要把缺口补成 0，否则柱高会假装「这个月没花钱」。空输入返回「暂无月度收支数据」。

---

## donut（构成环）

**一句话：** 当期（或选定范围）正值金额的构成比例，负值/调整留在图例里，不画进环。

**回答的问题：** 「这笔合计主要是哪些类别/商户/资产组成的？」

**输入：**

```js
Charts.donut(
  [{ key: 'housing', label: '住房', value: 9200, color: '#287d78' }],
  '净支出',                // 中心合计标签
  { compact: true }        // 可选
)
```

只把 `value > 0` 的项画成扇区；`value < 0` 或 `null` 出现在图例，不占弧长。全环只有一类时仍会画出完整圆环（避免 360° 弧退化）。

**由哪套分析产出：**

- 消费/收入构成：`W.analyze(...).ranking.category` 或 `.ranking.merchant`，或 `A.grouping(rows, field, mode)`。`value` 是带符号合计（消费为正的净支出）。
- 首页/月度回顾：`W.overviewAnalysis` / `W.monthlyReview` 的 `expense`、`income` 分组。
- 资产构成一般更适合 `treemap`；若只要简单占比也可用本图，数据来自 `W.assets(book).groups`。

**何时用：** 当期结构、找到「占比最高的一类」；封面或核心发现需要一眼看出集中度。

**何时不用：** 要看随时间变化（`stackedMonths`/`heatmap`）；有大量负值需要解释累计变化（`waterfall`）；没有正值可画时会得到「暂无分类构成」。

**不完整规则：** 组内若有 `unvalued`，该组 `value` 应为 `null`，不得填 0。`A.totals` / `grouping` 已遵守这条。缺类别不是「其他=0」。

---

## treemap（比例矩形）

**一句话：** 用面积表示正值构成，负值/零/未知单列在图外，不把负数当成正面积。

**回答的问题：** 「在可加总的正值里，各块相对有多大？」尤其适合资产或大类消费版图。

**输入：** 与 donut 相同的 `[{key,label,value,color}]`。`Charts.treemap(groups)`。

**由哪套分析产出：** 同 donut。资产页优先 `W.assets(book, {dimension})` 的 `groups`（按 family/institution/currency/liquidity）。消费版图用 `ranking` 或 `grouping`。

**何时用：** 类别或资产块比较多、需要强调「谁占了最大一块」；与 donut 选一个即可，不必重复。资产构成默认用本图，因为面积直觉强，且负值（负债）被明确排除在面积之外。

**何时不用：** 只有两三项（donut 更清晰）；要表达「较上期变化」而不是存量构成（用 `waterfall`）。空输入返回「暂无资产构成」。

**不完整规则：** `value === null` 列在图下并标注「未知」，不计入面积。负债或负值标注「负值」，也不计入面积。不要把负债取绝对值后混进同一块面积里，除非你在讲「债务规模」并在标题里写清楚。

---

## waterfall（有符号变化瀑布）

**一句话：** 每一项都是围绕零的**变化贡献**，用连接线表示累计变化，不是账户余额。

**回答的问题：** 「这一期比上一期多出来（或少掉）的钱，主要来自哪些类别/商户？收入变化和消费变化是否加得上结余变化？」

**输入：**

```js
Charts.waterfall([
  { key: 'income', label: '收入变化', value: 0 },
  { key: 'housing', label: '住房', value: 200 },
  { key: 'shopping', label: '购物', value: 7600 }
])
```

`value` 是有符号变化（增加为正、减少为负）。`null` 画成虚线占位，**不把未知当 0**，右侧合计改称「已知项合计」。

**由哪套分析产出：**

- 类别/商户贡献：`A.report(...).contributors.category|merchant`，或 `W.changeContribution(book, {month, mode}).category|merchant`。用 `delta` 作为 `value`。可比标志：`A.report().previousAvailable`、`W.changeContribution().available`，为 `true` 时才有贡献明细。
- 结余拆解：`W.accumulationDrivers(book, {month})`，可比标志是 `comparable`。在可比时，`incomeChange + costEffect === surplusChange`。可画三项瀑布：收入变化、消费影响、结余变化。
- 净值桥：`W.balanceBridge(book)` 画两项 `[{label:'工资结余', value: cashSurplus}, {label:'其他变动', value: unreconciled}]`，图标题写期初到期末的净值。其他变动包含估值、汇率和没进收支的资金，不写成投资收益。

**何时用：** 核心发现是「为什么比上月多花/多剩」；用图完成加法，正文只点出最大的一两项。

**何时不用：** 没有可比的上一自然期（上面的可比标志为 `false`、覆盖未完成、或最新月尚未结束且不能按「同日对照」比较）——就不画这张图，正文也不提。

**不完整规则：** 任一 `delta === null` 时不得改 0。瀑布会继续画已知项，并声明合计不完整。百分比变化另见 `monthlyReview`：上期净消费为 0 或负时，只保留金额差，不给百分比。

---

## heatmap（分类 × 月份矩阵）

**一句话：** 每个格子是某一类在某月的金额；绿色正值、珊瑚色负值/退款，虚线框是「无记录」，不是零。

**回答的问题：** 「哪一类在哪个月异常偏高或突然消失？集中是长期习惯还是单月事件？」

**输入：**

```js
Charts.heatmap({
  months: ['20XX-01', '20XX-02'],
  rows: [{ key: 'shopping', label: '购物', values: [null, 5000] }]
})
```

`values[i]` 对齐 `months[i]`。文案写「无记录 ≠ 0」。

**由哪套分析产出：**

- `W.analyze(...).heatmap` 或 `A.matrix(rows, months, mode, field, endDates, availableMonths)`：`values: row.cells.map(c => c.value)`。
- `W.overviewAnalysis` / `W.monthlyReview` 的 `matrix` 字段（窗口内的同类矩阵）。
- `W.costExplorer` 可提供某一维度的历史列，但默认矩阵仍由 `A.matrix` 得到。

**何时用：** 从「问题」出发找异常月、季节性、某类突然出现/消失；为「最离谱的一笔所在类别是否只是单月尖峰」提供证据。

**何时不用：** 只有一个月；或类别极少、更适合堆叠柱。窗口不要默认拉到没有交易的远古月份——`A.matrix` 对不在 `availableMonths` 中的月给 `null`。

**不完整规则：** 缺月格子必须是 `null`（图上为「—」和虚线框）。矩阵的 `total` 在有缺口时也是 `null`，只有 `knownTotal` 是已记录小计。不要用 `knownTotal` 假装完整合计。

---

## lines（趋势折线）

**一句话：** 金额随时间的路径；缺失点或缺失月份都会断开，绝不跨空缺连线。

**回答的问题：** 「结余/支出/收入是如何走过来的？有没有某段加速或中断？」

**输入：**

```js
Charts.lines({
  series: [{
    key: 'cumulative',
    label: '累计结余',
    points: [{ x: '20XX-01', label: '20XX-01', value: 15000 }]
  }],
  target: { value: 20000, label: '目标' }   // 可选；交点是相邻点线性插值，不是观测值
})
```

系列可加 `dash: true`（或 `'4 3'` 这样的 dasharray）画虚线，用于往后的预测段。`points[].x` 可以是 `'YYYY-MM'`、`'YYYY-MM-DD'` 或数值。若全是月份且中间缺月，渲染器会把缺月补进横轴并断开折线。`value: null` 或该月没有点 = 断开。

**由哪套分析产出：**

- 累计现金结余：`W.analyze(...).cumulative`。完整时用 `p.cumulative`；一旦某月缺失，后续 `cumulative` 为 `null`，改用 `knownCumulative` 并把缺月的点设为 `null`，线自然断开即可，不另写说明。
- 日度消费曲线：`W.monthlyReview(...).daily.current|previous`，或 `W.consumptionTimeline(book, {start,end})`。更长月份多出来的日子仍保留；上月曲线停在上月月末；数据截止日期之前的日期才有值。
- 商户/类别自身趋势：`T.context(book, row).merchantTrend|categoryTrend`，每项 `{month, value}`（缺月为 `null`）。
- 净值：`W.wealthHistory(book)` 返回 NetWorth **全部行**（`{date, net_assets, basis, estimated}`），一行都不丢。历史行（`observed`、`backcast`、`mixed_snapshot`、`forward`）画一条「净值」线；`scenario` 行画虚线，图例「预测」。想让两段相接，把交界那一行同时放进两段。
  ```js
  const NAME = {observed:'净值', backcast:'净值', mixed_snapshot:'净值', forward:'净值', scenario:'预测'};
  const by = {}; W.wealthHistory(book).forEach(r => (by[NAME[r.basis] || r.basis] ||= []).push(r));
  Charts.lines({series: Object.entries(by).map(([g, rs]) => ({key: g, label: '净值（' + g + '）', dash: g === '预测', points: rs.map(r => ({x: r.date, value: r.net_assets}))}))});
  ```
- 单个资产：`W.assetDetail(book, id).history`（`{date, value, estimated}`），估计点同样画出。未知余额断开，不线性补点。

**何时用：** 累计结余、窗口趋势、对照目标线、净值路径（含预测段）、单账户余额路径。

**何时不用：** 表达构成（donut/treemap）；表达「为什么变了」（waterfall）。不要把累计结余说成净资产轨迹——`cumulative` 只累加现金结余（收入 − 净消费），不含估值变动。

**不完整规则：** 空缺保持断开。目标交点是插值，正文不得写成「在该日实际达到」。没有点时返回「暂无趋势数据」。

---

## sankey（现金流来源与去向）

**一句话：** 守恒的资金流向：收入来源进入可分配现金流，再流向各类消费或结余；净退款是流入，赤字是「资金缺口」而**不是收入**。

**回答的问题：** 「这个月（或这段时间）的钱从哪来、到哪去？支出是否大于收入？」

**输入（推荐，直接喂分析引擎的图）：**

```js
Charts.sankey(translateSankey(W.analyze(book, filters).sankey))   // 类别节点 label 是 key，先翻译
// 或 Charts.sankey(translateSankey(W.cashflowSankey(rows, coverage)))
```

图结构字段：`{ nodes, links, totals, complete }`。节点 `kind` 包括 `income_source`、`income_reversal`、`net_refund`、`expense`、`savings`、`deficit`。也兼容旧的分类数组形式 `{ income, expenses, incomeTotal, expenseTotal, surplus }`。

**由哪套分析产出：** 只应使用 `W.cashflowSankey` / `W.analyze().sankey`。不要手搓流量，以免破坏守恒。`A.totals` 与 `A.grouping(..., 'income'|'expense')` 是其内部输入。转账和投资划转已被排除在这张图外。

**何时用：** 通用分析的「资金流向」页；解释「这个月其实在吃老本」（出现资金缺口节点）；解释退款如何回流。缺口节点的提示是「用于解释支出超过收入，不作为现金收入」。

**何时不用：** `totals.income` 或 `totals.net` 为 `null`（有金额尚未折算）——引擎会给出空 links，渲染器显示「部分金额尚无法折算，不绘制不完整的资金流向」，**不要改画一张假装完整的图**。没有正流入时返回「暂无可展示的现金流」。当月完全没有收入、只有支出时，图上应出现「资金缺口」而不是把缺口画成收入。

**不完整规则：** `coverage.complete === false` 时，即便部分金额已知，也不要把流向表述为完整闭环。`reconciliation.balanced` 应用于自检，不平衡先查实现，不要在正文里圆过去。

---

## 辅助导出

- `format(value, compact)`：`null`/非有限数显示为「—」；大数可缩成万/亿。
- `escape(string)`：写入 SVG 文本前转义。
- `palette`：默认 8 色。颜色只是视觉编码，不表示健康度或评分。

