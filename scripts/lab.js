/**
 * lab.js — 人生投研 L3 实盘追踪与交互式方案对比台生成器
 *
 * 1. updateRegistry(registryPath, snapshot, defaultExperiments):
 *    维护本地 JSON 历史快照与方案实验表（跨期对比「上期预测 vs 本期实盘」）。
 * 2. renderLifeLabHtml(payload):
 *    生成零外部依赖、可离线打开的交互式「人生财务实验台」HTML：
 *    - 交互式人生方案对比台（实时调参重算蒙特卡洛区间与抗压能力，一键存为对比方案）
 *    - 历史滚动核验（过去预测 vs 真实发生 + 历次快照追踪表）
 *    - 历史对照回测（「如果当时把超额现金拿去理财…」）
 *    - 五维财务画像、极端抗压测试与月中预警信号
 */
'use strict';

const fs = require('fs');
const path = require('path');
const { COLORS, esc, fmtMoney, fanChart, profileBars, lineChart } = require('./charts-editorial');

function loadRegistry(registryPath) {
  if (registryPath && fs.existsSync(registryPath)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(registryPath, 'utf8'));
      return {
        version: parsed.version || 1,
        currency: parsed.currency || '元',
        snapshots: Array.isArray(parsed.snapshots) ? parsed.snapshots : [],
        experiments: Array.isArray(parsed.experiments) ? parsed.experiments : []
      };
    } catch (_) { /* fall through to empty */ }
  }
  return { version: 1, currency: '元', snapshots: [], experiments: [] };
}

function updateRegistry(registryPath, snapshot, defaultExperiments = []) {
  const reg = loadRegistry(registryPath);
  if (snapshot.currency) reg.currency = snapshot.currency;

  const idx = reg.snapshots.findIndex(s => s.asOfDate === snapshot.asOfDate);
  if (idx >= 0) reg.snapshots[idx] = snapshot;
  else reg.snapshots.push(snapshot);
  reg.snapshots.sort((a, b) => a.asOfDate.localeCompare(b.asOfDate));

  if (!reg.experiments.length && defaultExperiments.length) {
    reg.experiments = defaultExperiments;
  }

  if (registryPath) {
    fs.mkdirSync(path.dirname(registryPath), { recursive: true });
    fs.writeFileSync(registryPath, JSON.stringify(reg, null, 2), 'utf8');
  }
  return reg;
}

function renderLifeLabHtml(payload) {
  const {
    title = '人生投研 · 交互式财务实验台',
    asOfDate = '',
    currency = '港元',
    summary = {},
    profile = [],
    stability = {},
    counterfactual = null,
    monteCarlo = null,
    stressTests = [],
    earlyWarnings = null,
    walkForward = null,
    registry = { snapshots: [], experiments: [] },
    baseParams = {}
  } = payload;

  // Pre-render static editorial SVGs for instant crisp paint (even in headless screenshots)
  const fanSvg = monteCarlo
    ? fanChart({ bands: monteCarlo.yearlyBands, target: monteCarlo.target, width: 520, height: 220 })
    : '';
  const profileSvg = profile.length
    ? profileBars({ items: profile, width: 460, height: 175 })
    : '';

  const cfSvg = counterfactual && counterfactual.strategies?.length
    ? lineChart({
        labels: counterfactual.strategies[0].path.map(r => r.month.slice(2).replace('-', '.')),
        series: counterfactual.strategies.map((s, idx) => ({
          label: s.name.replace('超额现金', ''),
          values: s.path.map(r => r.total),
          color: [COLORS.stone, COLORS.pine, COLORS.gold, COLORS.terra][idx % 4],
          dash: idx === 0
        })),
        width: 520,
        height: 195,
        maxXTicks: 7
      })
    : '';

  const wfSvg = walkForward && walkForward.series?.length
    ? lineChart({
        labels: walkForward.series.map(r => r.month.slice(2).replace('-', '.')),
        series: [
          { label: '实际净资产', values: walkForward.series.map(r => r.actualNW), color: COLORS.pine },
          { label: '当时预测', values: walkForward.series.map(r => r.predictedNW), color: COLORS.gold, dash: true }
        ],
        width: 520,
        height: 185,
        maxXTicks: 6
      })
    : '';

  const safeJson = obj => JSON.stringify(obj).replace(/</g, '\\u003c');

  const stressRows = stressTests.map(s => {
    const badgeCls = s.status === '从容' ? 'b-ok' : (s.status === '可控' ? 'b-mid' : 'b-warn');
    return `<tr>
      <td><strong>${esc(s.name)}</strong><div class="sub">${esc(s.sub)}</div></td>
      <td class="num">${esc(fmtMoney(s.totalImpact))}</td>
      <td class="num ${s.minCash < 0 ? 'neg' : ''}">${esc(fmtMoney(s.minCash))}</td>
      <td class="num">${s.runwayMonths} 个月</td>
      <td class="num">${s.recoveryMonths} 个月</td>
      <td><span class="badge ${badgeCls}">${esc(s.status)}</span></td>
    </tr>`;
  }).join('');

  const snapshotRows = (registry.snapshots || []).map(sn => `<tr>
    <td class="mono">${esc(sn.asOfDate)}</td>
    <td class="num">${esc(fmtMoney(sn.netWorth))}</td>
    <td class="num">${esc(fmtMoney(sn.monthlySpend))}</td>
    <td class="num">${sn.savingsRatePct != null ? sn.savingsRatePct + '%' : '—'}</td>
    <td class="num">${sn.p50Years != null ? sn.p50Years + ' 年' : '—'}</td>
    <td class="num">${sn.proj6mNetWorth != null ? esc(fmtMoney(sn.proj6mNetWorth)) : '—'}</td>
  </tr>`).join('');

  const ewBlock = earlyWarnings ? `
    <div class="ew-grid">
      <div class="ew-card">
        <div class="ew-k">每月前 10 天节奏</div>
        <div class="ew-v">中位线 ${esc(fmtMoney(earlyWarnings.first10Median))}</div>
        <p>当月前 10 天花超中位线时，月底平均储蓄率为 <strong>${earlyWarnings.highFirst10AvgSavingsRatePct}%</strong>（月均花 ${esc(fmtMoney(earlyWarnings.highFirst10AvgSpend))}）；未超线时平均储蓄率为 <strong>${earlyWarnings.lowFirst10AvgSavingsRatePct}%</strong>。</p>
      </div>
      <div class="ew-card">
        <div class="ew-k">上半月大额单笔信号（≥${esc(fmtMoney(earlyWarnings.bigThreshold))}）</div>
        <div class="ew-v">${earlyWarnings.withEarlyBigMonths} / ${earlyWarnings.sampleMonths} 个月触发</div>
        <p>前 15 天出现单笔 ≥${esc(fmtMoney(earlyWarnings.bigThreshold))} 时，当月平均储蓄率为 <strong>${earlyWarnings.withEarlyBigAvgSavingsRatePct ?? '—'}%</strong>；无大额触发的月份平均储蓄率为 <strong>${earlyWarnings.withoutEarlyBigAvgSavingsRatePct ?? '—'}%</strong>。</p>
      </div>
    </div>` : '<p class="muted">样本月数不足，暂未生成月中预警信号。</p>';

  const wfSummary = walkForward ? `
    <div class="wf-note">
      站在 <strong>${esc(walkForward.cutoffMonth)}</strong>，仅用当时已知的近 6 个月收支推算未来 ${walkForward.horizonMonths} 个月：
      预计 ${esc(walkForward.evalEndMonth)} 净资产为 <strong>${esc(fmtMoney(walkForward.endPredictedNW))}</strong>，
      真实结果为 <strong>${esc(fmtMoney(walkForward.endActualNW))}</strong>
      （偏差 <strong>${walkForward.endDiffNW >= 0 ? '+' : ''}${esc(fmtMoney(walkForward.endDiffNW))}</strong>，${walkForward.endDiffPct >= 0 ? '+' : ''}${walkForward.endDiffPct}%）。
    </div>` : '';

  const cfSummary = counterfactual ? `
    <div class="cf-pills">
      ${counterfactual.strategies.map(s => `
        <div class="cf-pill">
          <div class="k">${esc(s.name)}</div>
          <div class="v">${esc(fmtMoney(s.endTotal))}</div>
          <div class="s">${s.extraGain > 0 ? '多增 +' + esc(fmtMoney(s.extraGain)) : '基准留存'}</div>
        </div>
      `).join('')}
    </div>
    <div class="wf-note">
      保留 <strong>${counterfactual.bufferMonths} 个月</strong> 安全垫（${esc(fmtMoney(counterfactual.bufferAmt))}）后，仅将超额现金按月投入配置；
      另测算：若剔除历史最高的 3 个脉冲月超额支出（合计 ${esc(fmtMoney(counterfactual.pulseAblation.pulseExcessTotal))}），全期储蓄率将由
      <strong>${counterfactual.pulseAblation.actualSavingsRatePct}%</strong> 升至 <strong>${counterfactual.pulseAblation.withoutTop3PulseSavingsRatePct}%</strong>。
    </div>` : '';

  return `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8"/>
<meta name="viewport" content="width=device-width,initial-scale=1"/>
<title>${esc(title)}</title>
<style>
  :root{
    --bg:#F7F4EE; --paper:#FFFDF9; --ink:#1A1F1C; --muted:#636B65; --line:#DDD5C7;
    --pine:#1B4332; --pine-soft:#E7EFEA; --gold:#B0802F; --rust:#A84A32;
    --serif:"Songti SC","Noto Serif CJK SC","STSong",Georgia,serif;
    --sans:"PingFang SC","Source Han Sans CN","Hiragino Sans GB",-apple-system,sans-serif;
    --mono:"SF Mono","Maple Mono NF CN",Menlo,monospace;
  }
  *{box-sizing:border-box}
  body{margin:0;background:var(--bg);color:var(--ink);font-family:var(--sans);line-height:1.55;-webkit-font-smoothing:antialiased}
  .wrap{max-width:1180px;margin:0 auto;padding:24px 24px 56px}
  header.hero{background:var(--pine);color:#F6F3EC;border-radius:10px;padding:26px 30px 22px;margin-bottom:20px;border-bottom:3px solid var(--gold)}
  .hero-top{display:flex;justify-content:space-between;align-items:center;font-size:12px;letter-spacing:.08em;color:#C8D8CE;margin-bottom:8px}
  .hero h1{margin:0 0 6px;font-family:var(--serif);font-size:28px;font-weight:700;letter-spacing:.02em}
  .hero p{margin:0;color:#DCE6DF;font-size:13.5px}
  .kpis{display:grid;grid-template-columns:repeat(4,1fr);gap:12px;margin-bottom:20px}
  .kpi{background:var(--paper);border:1px solid var(--line);border-radius:8px;padding:14px 16px}
  .kpi .k{font-size:12px;color:var(--muted)}
  .kpi .v{font-family:var(--serif);font-size:24px;font-weight:700;color:var(--pine);margin:4px 0 2px;font-variant-numeric:tabular-nums}
  .kpi .s{font-size:11.5px;color:var(--muted)}
  .card{background:var(--paper);border:1px solid var(--line);border-radius:10px;padding:20px 22px;margin-bottom:18px}
  .card-head{display:flex;justify-content:space-between;align-items:baseline;border-bottom:1px solid var(--line);padding-bottom:10px;margin-bottom:16px}
  .card-head h2{margin:0;font-family:var(--serif);font-size:19px;color:var(--ink)}
  .card-head .hint{font-size:12px;color:var(--muted)}
  .grid-2{display:grid;grid-template-columns:1fr 1fr;gap:18px}
  .sim-grid{display:grid;grid-template-columns:340px 1fr;gap:22px;align-items:start}
  .ctrl{margin-bottom:11px}
  .ctrl label{display:flex;justify-content:space-between;font-size:12.5px;color:var(--ink);margin-bottom:4px}
  .ctrl label span.val{font-family:var(--mono);font-weight:700;color:var(--pine)}
  .ctrl input[type=range]{width:100%;accent-color:var(--pine);cursor:pointer}
  .btn-row{display:flex;gap:8px;margin-top:14px;flex-wrap:wrap}
  button{border:none;border-radius:6px;padding:8px 13px;font-size:12.5px;font-weight:600;cursor:pointer;font-family:var(--sans)}
  .btn-primary{background:var(--pine);color:#FFFDF9}
  .btn-primary:hover{opacity:.92}
  .btn-ghost{background:#EFEAE0;color:var(--ink)}
  .btn-ghost:hover{background:#E5DDD0}
  .live-strip{display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin-bottom:12px}
  .live-box{background:#F8F5EE;border:1px solid var(--line);border-radius:6px;padding:10px 12px}
  .live-box .lk{font-size:11px;color:var(--muted)}
  .live-box .lv{font-size:18px;font-weight:700;color:var(--pine);font-family:var(--mono);margin-top:2px}
  .live-box .ls{font-size:11px;color:var(--muted)}
  table{width:100%;border-collapse:collapse;font-size:12.5px;margin-top:8px}
  th{text-align:left;font-weight:600;color:var(--muted);border-bottom:1.5px solid var(--line);padding:8px 8px;font-size:11.5px}
  td{border-bottom:1px solid #ECE6DB;padding:8px 8px;vertical-align:middle}
  td.num,th.num{text-align:right;font-variant-numeric:tabular-nums;font-family:var(--mono);white-space:nowrap}
  td.mono{font-family:var(--mono);white-space:nowrap}
  td .sub{font-size:11px;color:var(--muted)}
  .neg{color:var(--rust);font-weight:700}
  .badge{display:inline-block;padding:2px 8px;border-radius:99px;font-size:11px;font-weight:600;white-space:nowrap}
  .b-ok{background:#E3F1E8;color:#1B4332}
  .b-mid{background:#F6ECDA;color:#8A611C}
  .b-warn{background:#F7E3DF;color:#A84A32}
  .wf-note{margin-top:12px;padding:10px 12px;background:#F8F5EE;border-left:3px solid var(--pine);font-size:12.5px;color:#2E3530;border-radius:0 6px 6px 0}
  .cf-pills{display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin-top:10px}
  .cf-pill{background:#FAF7F1;border:1px solid var(--line);border-radius:6px;padding:9px 10px}
  .cf-pill .k{font-size:11px;color:var(--muted)}
  .cf-pill .v{font-size:15px;font-weight:700;color:var(--pine);font-family:var(--mono);margin:2px 0}
  .cf-pill .s{font-size:11px;color:var(--gold);font-weight:600}
  .ew-grid{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-top:10px}
  .ew-card{background:#FAF7F1;border:1px solid var(--line);border-radius:8px;padding:12px 14px}
  .ew-k{font-size:11.5px;color:var(--muted)}
  .ew-v{font-size:16px;font-weight:700;color:var(--pine);margin:3px 0 6px;font-family:var(--mono)}
  .ew-card p{margin:0;font-size:12.5px;color:#2E3530}
  .svg-box svg{width:100%;height:auto;display:block}
  footer{text-align:center;font-size:11.5px;color:var(--muted);margin-top:26px}
  @media (max-width:900px){.kpis,.grid-2,.sim-grid,.live-strip,.cf-pills,.ew-grid{grid-template-columns:1fr}}
</style>
</head>
<body>
<div class="wrap">
  <header class="hero">
    <div class="hero-top">
      <span>人生投研 · 个人财务实验台</span>
      <span>截至 ${esc(asOfDate)} · ${esc(currency)}本位</span>
    </div>
    <h1>${esc(title)}</h1>
    <p>客观呈现历史回测、未来概率区间与抗压能力；拖动参数即可即时推演不同人生选择的量化后果，具体取舍完全由你决定。</p>
  </header>

  <section class="kpis">
    <div class="kpi">
      <div class="k">当前净资产</div>
      <div class="v">${esc(fmtMoney(summary.netWorth || 0))}</div>
      <div class="s">可投资 ${esc(fmtMoney(summary.investable || 0))}</div>
    </div>
    <div class="kpi">
      <div class="k">月度正结余胜率</div>
      <div class="v">${stability.surplusWinRatePct ?? '—'}%</div>
      <div class="s">${stability.positiveMonths ?? 0} / ${stability.totalMonths ?? 0} 个月实现净结余</div>
    </div>
    <div class="kpi">
      <div class="k">现金安全垫</div>
      <div class="v">${summary.runwayMonths ?? '—'} 个月</div>
      <div class="s">最大历史净值回撤 ${stability.maxDrawdown ? stability.maxDrawdown.drawdownPct + '%' : '极微'}</div>
    </div>
    <div class="kpi">
      <div class="k">中位达阵年限（概率区间）</div>
      <div class="v">${monteCarlo?.p50Years ?? '—'} 年</div>
      <div class="s">顺风 ${monteCarlo?.p10Years ?? '—'} 年 · 逆风 ${monteCarlo?.p90Years ?? '—'} 年</div>
    </div>
  </section>

  <!-- 1. 交互式人生方案对比台 -->
  <section class="card">
    <div class="card-head">
      <h2>1. 人生方案推演与横向对比台</h2>
      <span class="hint">实时 1,000 次随机路径模拟（含市场波动、涨薪延期与偶发空窗）</span>
    </div>
    <div class="sim-grid">
      <div>
        <div class="ctrl">
          <label>常规月薪 (${esc(currency)}) <span class="val" id="v-salary"></span></label>
          <input type="range" id="in-salary" min="10000" max="150000" step="500"/>
        </div>
        <div class="ctrl">
          <label>当前月均开支 (${esc(currency)}) <span class="val" id="v-spend"></span></label>
          <input type="range" id="in-spend" min="5000" max="100000" step="500"/>
        </div>
        <div class="ctrl">
          <label>退休后月开支 (${esc(currency)}) <span class="val" id="v-rspend"></span></label>
          <input type="range" id="in-rspend" min="5000" max="60000" step="500"/>
        </div>
        <div class="ctrl">
          <label>预留固定资产目标 (${esc(currency)}) <span class="val" id="v-fixed"></span></label>
          <input type="range" id="in-fixed" min="0" max="8000000" step="100000"/>
        </div>
        <div class="ctrl">
          <label>预期实际年增长率 (%) <span class="val" id="v-growth"></span></label>
          <input type="range" id="in-growth" min="1" max="7" step="0.5"/>
        </div>
        <div class="ctrl">
          <label>涨薪节奏 (每几年 +20%，0=不涨薪) <span class="val" id="v-raise"></span></label>
          <input type="range" id="in-raise" min="0" max="5" step="0.5"/>
        </div>
        <div class="ctrl">
          <label>市场年化波动幅度 (%) <span class="val" id="v-vol"></span></label>
          <input type="range" id="in-vol" min="2" max="20" step="1"/>
        </div>
        <div class="btn-row">
          <button class="btn-primary" id="btn-save">＋ 保存为对比方案</button>
          <button class="btn-ghost" id="btn-reset">恢复默认参数</button>
        </div>
      </div>

      <div>
        <div class="live-strip">
          <div class="live-box"><div class="lk">所需总目标</div><div class="lv" id="out-target">—</div><div class="ls" id="out-target-sub">—</div></div>
          <div class="live-box"><div class="lk">顺风达阵 (前10%)</div><div class="lv" id="out-p10">—</div><div class="ls">较顺利情景</div></div>
          <div class="live-box"><div class="lk">中位达阵 (50%)</div><div class="lv" id="out-p50">—</div><div class="ls" id="out-det">—</div></div>
          <div class="live-box"><div class="lk">逆风达阵 (90%)</div><div class="lv" id="out-p90">—</div><div class="ls" id="out-prob15">—</div></div>
        </div>
        <div class="svg-box" id="live-fan">${fanSvg}</div>
      </div>
    </div>

    <div style="margin-top:18px">
      <div style="font-size:13px;font-weight:700;color:var(--ink);margin-bottom:4px">已保存方案横向对比表</div>
      <table>
        <thead>
          <tr>
            <th>方案名称</th>
            <th class="num">实际增长</th>
            <th class="num">涨薪节奏</th>
            <th class="num">总目标</th>
            <th class="num">顺风 (10%)</th>
            <th class="num">中位 (50%)</th>
            <th class="num">逆风 (90%)</th>
            <th class="num">15年内达阵概率</th>
          </tr>
        </thead>
        <tbody id="exp-tbody"></tbody>
      </table>
    </div>
  </section>

  <!-- 2. 历史滚动核验 & 历史对照回测 -->
  <div class="grid-2">
    <section class="card">
      <div class="card-head">
        <h2>2. 历史滚动核验（过去预测 vs 真实）</h2>
        <span class="hint">站在半年前仅用当时数据往后推算，再对照真实结果检验准度</span>
      </div>
      <div class="svg-box">${wfSvg || '<p class="muted">数据期数尚短，积累满 10 个完整月后自动激活。</p>'}</div>
      ${wfSummary}
      ${snapshotRows ? `
      <div style="margin-top:14px;font-size:12.5px;font-weight:700">历次快照追踪记录</div>
      <table>
        <thead><tr><th>截至日期</th><th class="num">净资产</th><th class="num">月均开支</th><th class="num">储蓄率</th><th class="num">中位年限</th><th class="num">6月后预测</th></tr></thead>
        <tbody>${snapshotRows}</tbody>
      </table>` : ''}
    </section>

    <section class="card">
      <div class="card-head">
        <h2>3. 历史对照回测（「如果当时…」）</h2>
        <span class="hint">用真实历史现金流模拟：如果把超额现金拿去理财会多赚多少</span>
      </div>
      <div class="svg-box">${cfSvg}</div>
      ${cfSummary}
    </section>
  </div>

  <!-- 3. 五维财务画像 & 极端抗压测试 -->
  <div class="grid-2">
    <section class="card">
      <div class="card-head">
        <h2>4. 财务健康五维画像与月中预警</h2>
        <span class="hint">五维体检看哪项偏紧；月中预警看上半月花销是否提前预示月底储蓄滑落</span>
      </div>
      <div class="svg-box">${profileSvg}</div>
      ${ewBlock}
    </section>

    <section class="card">
      <div class="card-head">
        <h2>5. 极端抗压测试（能撑多久）</h2>
        <span class="hint">客观量化底线缓冲，不做恐慌假设</span>
      </div>
      <table>
        <thead>
          <tr><th>压力情景</th><th class="num">总资金冲击</th><th class="num">最低剩余现金</th><th class="num">现金可撑</th><th class="num">预计修复</th><th>状态</th></tr>
        </thead>
        <tbody>${stressRows}</tbody>
      </table>
    </section>
  </div>

  <footer>人生投研 · 个人财务实验台（本地离线运行，数据仅存于本机）</footer>
</div>

<script>
const BASE = ${safeJson(baseParams)};
const INIT_EXPS = ${safeJson(registry.experiments || [])};
const experiments = JSON.parse(JSON.stringify(INIT_EXPS));

function fmtM(v){
  if(v==null||!isFinite(v)) return '—';
  const a=Math.abs(v), s=v<0?'-':'';
  if(a>=1e4){
    const raw=(a/1e4).toFixed(a>=1e6?0:1);
    return s + (a>=1e6 ? raw : raw.replace(/\\.0$/,'')) + '万';
  }
  return s + Math.round(a).toLocaleString('en-US');
}
function mulberry32(seed){let a=seed>>>0;return function(){a|=0;a=(a+0x6D2B79F5)|0;let t=Math.imul(a^(a>>>15),1|a);t=(t+Math.imul(t^(t>>>7),61|t))^t;return ((t^(t>>>14))>>>0)/4294967296;};}
function makeNormal(rng){let sp=null;return function(){if(sp!==null){const v=sp;sp=null;return v;}let u=0,v=0;while(!u)u=rng();while(!v)v=rng();const m=Math.sqrt(-2*Math.log(u));sp=m*Math.sin(2*Math.PI*v);return m*Math.cos(2*Math.PI*v);};}
function pct(sorted,p){const i=(sorted.length-1)*p,lo=Math.floor(i),hi=Math.ceil(i);return lo===hi?sorted[lo]:sorted[lo]+(sorted[hi]-sorted[lo])*(i-lo);}

function simLive(cfg){
  const annualGap=Math.max(0, cfg.retireSpending*12 - (cfg.retireIncome||0)*12);
  const rAnn=cfg.realGrowth/100;
  const investTarget=rAnn>0 ? annualGap/rAnn : 0;
  const fixedGap=Math.max(0, cfg.desiredFixed - (cfg.currentFixed||0));
  const target=investTarget + fixedGap;
  const years=25, maxM=years*12, paths=1000;
  const rng=mulberry32(20261129), randn=makeNormal(rng);
  const muM=Math.log(1+rAnn)/12, sigM=(cfg.volPct/100)/Math.sqrt(12), spSig=0.10/Math.sqrt(12);
  const gapP=1-Math.pow(1-0.04,1/12);
  const raiseEveryM=cfg.raiseYears>0 ? Math.round(cfg.raiseYears*12) : 0;
  const [sy,sm]=(cfg.start||'2026-12').split('-').map(Number);

  // Deterministic baseline
  const detM = (1+rAnn)**(1/12)-1;
  let dCap=cfg.capital, dArr=dCap>=target?0:null;
  const detByY=[dCap+(cfg.otherAssets||0)];
  for(let i=0;i<maxM;i++){
    let sal=cfg.salary;
    if(raiseEveryM>0 && i+1>=raiseEveryM) sal *= Math.pow(1.2, Math.floor((i+1-raiseEveryM)/raiseEveryM)+1);
    dCap = dCap*(1+detM) + (sal - cfg.spending);
    if(dArr===null && dCap>=target) dArr=i+1;
    if((i+1)%12===0) detByY.push(dCap+(cfg.otherAssets||0));
  }

  const arrs=[];
  const snaps=Array.from({length:years+1},()=>new Float64Array(paths));
  for(let p=0;p<paths;p++){
    let cap=cfg.capital, sal=cfg.salary, nextR=raiseEveryM||9999, gap=0, arr=cap>=target?0:null;
    snaps[0][p]=cap+(cfg.otherAssets||0);
    for(let i=0;i<maxM;i++){
      if(raiseEveryM>0 && i+1>=nextR){
        if(rng()<0.25) nextR+=12;
        else { sal*=1.2; nextR+=raiseEveryM; }
      }
      if(gap===0 && rng()<gapP) gap=3;
      const actSal = gap>0 ? 0 : sal;
      if(gap>0) gap--;
      const sp=cfg.spending*Math.max(0.7,Math.min(1.6,1+randn()*spSig));
      const rStep=Math.exp((muM-0.5*sigM*sigM)+sigM*randn())-1;
      cap=Math.max(0, cap*(1+rStep) + (actSal - sp));
      if(arr===null && cap>=target) arr=i+1;
      if((i+1)%12===0) snaps[(i+1)/12][p]=cap+(cfg.otherAssets||0);
    }
    arrs.push(arr===null ? maxM+12 : arr);
  }
  arrs.sort((a,b)=>a-b);
  const toY=m=>m>maxM?null:Math.round((m/12)*100)/100;
  const horizon=Math.min(years, Math.max(14, Math.ceil((dArr?dArr/12:14)+3)));
  const bands=[];
  for(let y=0;y<=horizon;y++){
    const a=Array.from(snaps[y]).sort((x,z)=>x-z);
    bands.push({yearLabel:String(sy+y),p10:pct(a,0.1),p25:pct(a,0.25),p50:pct(a,0.5),p75:pct(a,0.75),p90:pct(a,0.9),det:detByY[y]});
  }
  return {
    investTarget, fixedGap, target,
    detYears: dArr==null?null:Math.round((dArr/12)*100)/100,
    p10: toY(pct(arrs,0.1)), p50: toY(pct(arrs,0.5)), p90: toY(pct(arrs,0.9)),
    prob15: Math.round((arrs.filter(m=>m<=180).length/paths)*1000)/10,
    bands
  };
}

function drawFan(res){
  const W=520, H=220, L=44, R=W-56, T=22, B=H-22, pw=R-L, ph=B-T;
  const maxV=Math.max(res.target||0, ...res.bands.map(b=>b.p90))*1.12 || 1;
  const x=i=>L+(pw*i)/(res.bands.length-1);
  const y=v=>B-(Math.max(0,v)/maxV)*ph;
  const poly=(u,l,op)=>{
    const t=res.bands.map((b,i)=>x(i).toFixed(1)+','+y(b[u]).toFixed(1));
    const bo=[...res.bands].reverse().map((b,ri)=>x(res.bands.length-1-ri).toFixed(1)+','+y(b[l]).toFixed(1));
    return '<polygon points="'+t.concat(bo).join(' ')+'" fill="#1B4332" fill-opacity="'+op+'"/>';
  };
  let s='<svg viewBox="0 0 '+W+' '+H+'" xmlns="http://www.w3.org/2000/svg">';
  s+='<rect x="'+L+'" y="5" width="12" height="6" fill="#1B4332" fill-opacity="0.14"/><text x="'+(L+16)+'" y="11" font-size="9" fill="#636B65">10%–90% 概率区间</text>';
  s+='<line x1="'+(L+115)+'" y1="8" x2="'+(L+129)+'" y2="8" stroke="#1B4332" stroke-width="2"/><text x="'+(L+133)+'" y="11" font-size="9" fill="#1A1F1C">中位路径</text>';
  s+='<line x1="'+(L+185)+'" y1="8" x2="'+(L+199)+'" y2="8" stroke="#B0802F" stroke-width="1.4" stroke-dasharray="3,2"/><text x="'+(L+203)+'" y="11" font-size="9" fill="#636B65">基准线</text>';
  for(let i=0;i<=3;i++){
    const gv=(maxV/3)*i, gy=y(gv);
    s+='<line x1="'+L+'" y1="'+gy.toFixed(1)+'" x2="'+R+'" y2="'+gy.toFixed(1)+'" stroke="'+(i===0?'#DDD5C7':'#EFEAE0')+'"/>';
    s+='<text x="'+(L-6)+'" y="'+(gy+3).toFixed(1)+'" text-anchor="end" font-size="9" fill="#636B65">'+fmtM(gv)+'</text>';
  }
  s+=poly('p90','p10',0.13)+poly('p75','p25',0.22);
  if(res.target>0){
    const ty=y(res.target);
    s+='<line x1="'+L+'" y1="'+ty.toFixed(1)+'" x2="'+R+'" y2="'+ty.toFixed(1)+'" stroke="#A84A32" stroke-dasharray="4,2.5"/>';
    s+='<text x="'+(L+4)+'" y="'+(ty-4).toFixed(1)+'" font-size="9" font-weight="600" fill="#A84A32">总目标 '+fmtM(res.target)+'</text>';
  }
  s+='<polyline fill="none" stroke="#B0802F" stroke-width="1.4" stroke-dasharray="4,2.5" points="'+res.bands.map((b,i)=>x(i).toFixed(1)+','+y(b.det).toFixed(1)).join(' ')+'"/>';
  s+='<polyline fill="none" stroke="#1B4332" stroke-width="2.2" points="'+res.bands.map((b,i)=>x(i).toFixed(1)+','+y(b.p50).toFixed(1)).join(' ')+'"/>';
  const last=res.bands[res.bands.length-1];
  let y90=y(last.p90)+3, y50=y(last.p50)+3, y10=y(last.p10)+3;
  if(y50-y90<12) y50=y90+12; if(y10-y50<12) y10=y50+12;
  s+='<text x="'+(R+5)+'" y="'+y90.toFixed(1)+'" font-size="8.5" fill="#636B65">顺风 '+fmtM(last.p90)+'</text>';
  s+='<text x="'+(R+5)+'" y="'+y50.toFixed(1)+'" font-size="9" font-weight="700" fill="#1B4332">中位 '+fmtM(last.p50)+'</text>';
  s+='<text x="'+(R+5)+'" y="'+y10.toFixed(1)+'" font-size="8.5" fill="#636B65">逆风 '+fmtM(last.p10)+'</text>';
  const step=Math.max(1,Math.ceil((res.bands.length-1)/6));
  res.bands.forEach((b,i)=>{if(i===0||i===res.bands.length-1||i%step===0) s+='<text x="'+x(i).toFixed(1)+'" y="'+(B+14)+'" text-anchor="middle" font-size="9" fill="#636B65">'+b.yearLabel+'</text>';});
  return s+'</svg>';
}

const el=id=>document.getElementById(id);
function readCfg(){
  return {
    start: BASE.start || '2026-12',
    capital: BASE.capital || 0,
    otherAssets: BASE.otherAssets || 0,
    currentFixed: BASE.currentFixed || 0,
    retireIncome: BASE.retireIncome || 0,
    salary: Number(el('in-salary').value),
    spending: Number(el('in-spend').value),
    retireSpending: Number(el('in-rspend').value),
    desiredFixed: Number(el('in-fixed').value),
    realGrowth: Number(el('in-growth').value),
    raiseYears: Number(el('in-raise').value),
    volPct: Number(el('in-vol').value)
  };
}
function setInputs(p){
  el('in-salary').value=p.salary||30000;
  el('in-spend').value=p.spending||20000;
  el('in-rspend').value=p.retireSpending||15000;
  el('in-fixed').value=p.desiredFixed||0;
  el('in-growth').value=p.realGrowth||3;
  el('in-raise').value=p.raiseYears!=null?p.raiseYears:2;
  el('in-vol').value=p.volPct||8;
}
function renderExpTable(){
  el('exp-tbody').innerHTML = experiments.map(e => '<tr>'
    +'<td><strong>'+e.name+'</strong></td>'
    +'<td class="num">'+e.realGrowth+'%</td>'
    +'<td class="num">'+(e.raiseYears>0?'每'+e.raiseYears+'年+20%':'不涨薪')+'</td>'
    +'<td class="num">'+fmtM(e.target)+'</td>'
    +'<td class="num">'+(e.p10!=null?e.p10+'年':'>25年')+'</td>'
    +'<td class="num"><strong>'+(e.p50!=null?e.p50+'年':'>25年')+'</strong></td>'
    +'<td class="num">'+(e.p90!=null?e.p90+'年':'>25年')+'</td>'
    +'<td class="num">'+e.prob15+'%</td></tr>').join('');
}
let lastRes=null;
function update(){
  const cfg=readCfg();
  el('v-salary').textContent=fmtM(cfg.salary);
  el('v-spend').textContent=fmtM(cfg.spending);
  el('v-rspend').textContent=fmtM(cfg.retireSpending);
  el('v-fixed').textContent=fmtM(cfg.desiredFixed);
  el('v-growth').textContent=cfg.realGrowth.toFixed(1)+'%';
  el('v-raise').textContent=cfg.raiseYears>0?('每 '+cfg.raiseYears+' 年 +20%'):'不涨薪';
  el('v-vol').textContent=cfg.volPct+'%';
  lastRes=simLive(cfg);
  el('out-target').textContent=fmtM(lastRes.target);
  el('out-target-sub').textContent='本金 '+fmtM(lastRes.investTarget)+' + 固定资产 '+fmtM(lastRes.fixedGap);
  el('out-p10').textContent=lastRes.p10!=null?lastRes.p10+' 年':'>25 年';
  el('out-p50').textContent=lastRes.p50!=null?lastRes.p50+' 年':'>25 年';
  el('out-det').textContent='基准线 '+(lastRes.detYears!=null?lastRes.detYears+' 年':'>25 年');
  el('out-p90').textContent=lastRes.p90!=null?lastRes.p90+' 年':'>25 年';
  el('out-prob15').textContent='15 年内达阵概率 '+lastRes.prob15+'%';
  el('live-fan').innerHTML=drawFan(lastRes);
}

['in-salary','in-spend','in-rspend','in-fixed','in-growth','in-raise','in-vol'].forEach(id=>el(id).addEventListener('input',update));
el('btn-reset').addEventListener('click',()=>{setInputs(BASE);update();});
el('btn-save').addEventListener('click',()=>{
  const cfg=readCfg();
  const idx=experiments.length+1;
  experiments.push({
    name:'自定义方案 #'+idx+'（'+cfg.realGrowth+'% / '+(cfg.raiseYears>0?'每'+cfg.raiseYears+'年涨薪':'不涨薪')+'）',
    realGrowth:cfg.realGrowth, raiseYears:cfg.raiseYears,
    target:lastRes.target, p10:lastRes.p10, p50:lastRes.p50, p90:lastRes.p90, prob15:lastRes.prob15
  });
  renderExpTable();
});

setInputs(BASE);
update();
renderExpTable();
</script>
</body>
</html>`;
}

module.exports = { loadRegistry, updateRegistry, renderLifeLabHtml };
