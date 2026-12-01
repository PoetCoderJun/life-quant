/**
 * quant.js — 人生投研通用量化分析引擎（L2/L3）
 *
 * 将机构投研的回撤审计、风险画像、历史对照回测、蒙特卡洛路径分布、
 * 极端抗压测试、月中预警信号与样本外滚动核验，全部翻译为通俗直观的个人财务指标。
 *
 * 零外部依赖、确定性随机种子（可复现）、完全去个人化。
 */
'use strict';

const { project, resolveRaise } = require('./projection');

// Deterministic Mulberry32 PRNG for reproducible Monte Carlo fan charts
function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeNormal(rng) {
  let spare = null;
  return function () {
    if (spare !== null) {
      const v = spare;
      spare = null;
      return v;
    }
    let u = 0, v = 0;
    while (u === 0) u = rng();
    while (v === 0) v = rng();
    const mag = Math.sqrt(-2.0 * Math.log(u));
    spare = mag * Math.sin(2.0 * Math.PI * v);
    return mag * Math.cos(2.0 * Math.PI * v);
  };
}

function percentile(sorted, p) {
  if (!sorted.length) return null;
  const idx = (sorted.length - 1) * p;
  const lo = Math.floor(idx), hi = Math.ceil(idx);
  if (lo === hi) return sorted[lo];
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (idx - lo);
}

function mean(arr) {
  if (!arr.length) return 0;
  return arr.reduce((a, b) => a + b, 0) / arr.length;
}

function stdDev(arr) {
  if (arr.length < 2) return 0;
  const m = mean(arr);
  return Math.sqrt(arr.reduce((s, x) => s + (x - m) ** 2, 0) / (arr.length - 1));
}

function round(v, d = 2) {
  if (v == null || !Number.isFinite(v)) return null;
  const f = 10 ** d;
  return Math.round(v * f) / f;
}

function daysBetween(d1, d2) {
  const t1 = Date.parse(d1), t2 = Date.parse(d2);
  if (!Number.isFinite(t1) || !Number.isFinite(t2)) return 0;
  return Math.max(0, Math.round((t2 - t1) / 86400000));
}

/**
 * 1. 净值回撤与现金流稳定性审计
 * @param {Array<{month:string, income:number, spend:number, surplus:number, savingsRate?:number}>} monthlySeries
 * @param {Array<{date:string, netWorth:number}>} netWorthSeries
 */
function analyzeStability(monthlySeries, netWorthSeries = []) {
  const sortedNW = [...netWorthSeries]
    .filter(r => r && r.date && Number.isFinite(r.netWorth))
    .sort((a, b) => a.date.localeCompare(b.date));

  const drawdowns = [];
  if (sortedNW.length >= 2) {
    let peakVal = sortedNW[0].netWorth;
    let peakDate = sortedNW[0].date;
    let troughVal = peakVal;
    let troughDate = peakDate;
    let inDD = false;

    for (let i = 1; i < sortedNW.length; i++) {
      const { date, netWorth } = sortedNW[i];
      if (netWorth >= peakVal) {
        if (inDD && troughVal < peakVal && peakVal > 0) {
          drawdowns.push({
            peakDate,
            troughDate,
            recoveryDate: date,
            drawdownPct: round(((troughVal - peakVal) / peakVal) * 100, 2),
            drawdownAmt: round(troughVal - peakVal, 0),
            peakToTroughDays: daysBetween(peakDate, troughDate),
            recoveryDays: daysBetween(peakDate, date),
            recovered: true
          });
        }
        peakVal = netWorth;
        peakDate = date;
        troughVal = netWorth;
        troughDate = date;
        inDD = false;
      } else {
        inDD = true;
        if (netWorth < troughVal) {
          troughVal = netWorth;
          troughDate = date;
        }
      }
    }
    if (inDD && troughVal < peakVal && peakVal > 0) {
      const lastDate = sortedNW[sortedNW.length - 1].date;
      drawdowns.push({
        peakDate,
        troughDate,
        recoveryDate: null,
        drawdownPct: round(((troughVal - peakVal) / peakVal) * 100, 2),
        drawdownAmt: round(troughVal - peakVal, 0),
        peakToTroughDays: daysBetween(peakDate, troughDate),
        recoveryDays: daysBetween(peakDate, lastDate),
        recovered: false
      });
    }
    drawdowns.sort((a, b) => a.drawdownPct - b.drawdownPct);
  }

  const totalMonths = monthlySeries.length;
  const positiveMonths = monthlySeries.filter(m => m.surplus > 0).length;
  const deficitMonths = monthlySeries.filter(m => m.surplus < 0);
  const spends = monthlySeries.map(m => m.spend);
  const avgSpend = mean(spends);
  const spendStd = stdDev(spends);
  const spendCV = avgSpend > 0 ? spendStd / avgSpend : 0;

  // Downside spend excess (only months above average spend)
  const upsideSpends = spends.filter(s => s > avgSpend);
  const avgOverspend = upsideSpends.length ? mean(upsideSpends.map(s => s - avgSpend)) : 0;

  // Worst surplus month
  const sortedBySurplus = [...monthlySeries].sort((a, b) => a.surplus - b.surplus);
  const worstMonth = sortedBySurplus[0] || null;
  const bestMonth = sortedBySurplus[sortedBySurplus.length - 1] || null;

  // Underwater drawdown curve (per observation point)
  const underwater = [];
  if (sortedNW.length >= 2) {
    let runPeak = sortedNW[0].netWorth;
    for (const r of sortedNW) {
      if (r.netWorth > runPeak) runPeak = r.netWorth;
      const ddPct = runPeak > 0 ? round(((r.netWorth - runPeak) / runPeak) * 100, 2) : 0;
      underwater.push({ date: r.date, month: r.date.slice(0, 7), netWorth: round(r.netWorth, 0), drawdownPct: ddPct });
    }
  }

  return {
    totalMonths,
    positiveMonths,
    surplusWinRatePct: totalMonths ? round((positiveMonths / totalMonths) * 100, 1) : 0,
    deficitCount: deficitMonths.length,
    deficitMonths: deficitMonths.map(m => ({ month: m.month, surplus: round(m.surplus, 0) })),
    avgMonthlySpend: round(avgSpend, 0),
    spendVolatilityAmt: round(spendStd, 0),
    spendVolatilityPct: round(spendCV * 100, 1),
    avgOverspendAmt: round(avgOverspend, 0),
    worstMonth: worstMonth ? { month: worstMonth.month, surplus: round(worstMonth.surplus, 0), spend: round(worstMonth.spend, 0) } : null,
    bestMonth: bestMonth ? { month: bestMonth.month, surplus: round(bestMonth.surplus, 0), income: round(bestMonth.income, 0) } : null,
    maxDrawdown: drawdowns[0] || null,
    topDrawdowns: drawdowns.slice(0, 3),
    underwater
  };
}

/**
 * 2. 人生财务五维画像（通俗版风格因子暴露，0–100 分，分值越高代表该维度张力/暴露越大）
 * @param {object} p
 * @param {number} p.fixedRatioPct        固定刚性支出占常规月薪比（%）
 * @param {number} p.cashRatioPct         低息现金占可投资资产比（%）
 * @param {number} p.pulseSpendSharePct   大额单笔（如 ≥5 千）占消费总额比（%）
 * @param {number} p.topIncomeSharePct    第一大收入来源占总收入比（%）
 * @param {number} [p.fxSpendSharePct]    非本位币消费占比（%），单币种时可传 null
 * @param {number} [p.top2CatSharePct]    前两大消费类别占比（%），单币种时替代第 5 维
 */
function computeLifeProfile(p) {
  const clamp = v => Math.max(0, Math.min(100, Math.round(v)));
  const band = (score, lo, hi) => score <= lo ? '低' : (score <= hi ? '适中' : '偏高');

  const items = [
    {
      key: 'fixedRigidity',
      label: '固定开支压力',
      rawPct: round(p.fixedRatioPct, 1),
      score: clamp(p.fixedRatioPct),
      band: band(p.fixedRatioPct, 35, 55),
      refPct: 40,
      note: `固定刚性占月薪 ${round(p.fixedRatioPct, 1)}%，安全舒适区通常在 40% 以内`
    },
    {
      key: 'cashDrag',
      label: '现金闲置程度',
      rawPct: round(p.cashRatioPct, 1),
      score: clamp(p.cashRatioPct),
      band: band(p.cashRatioPct, 35, 60),
      refPct: 50,
      note: `低息现金占可投资资产 ${round(p.cashRatioPct, 1)}%，防御强但长期偏高会拖慢复利`
    },
    {
      key: 'pulseExposure',
      label: '大额脉冲波动',
      rawPct: round(p.pulseSpendSharePct, 1),
      score: clamp(p.pulseSpendSharePct),
      band: band(p.pulseSpendSharePct, 25, 45),
      refPct: 35,
      note: `大额单笔占消费 ${round(p.pulseSpendSharePct, 1)}%，决定年度开支中枢的波动幅度`
    },
    {
      key: 'incomeConcentration',
      label: '收入单一依赖',
      rawPct: round(p.topIncomeSharePct, 1),
      score: clamp(p.topIncomeSharePct),
      band: band(p.topIncomeSharePct, 65, 85),
      refPct: 80,
      note: `第一大来源占收入 ${round(p.topIncomeSharePct, 1)}%，反映职业路径与主业的绑定度`
    }
  ];

  if (p.fxSpendSharePct != null && p.fxSpendSharePct > 1) {
    items.push({
      key: 'fxExposure',
      label: '跨币种消费敞口',
      rawPct: round(p.fxSpendSharePct, 1),
      score: clamp(p.fxSpendSharePct),
      band: band(p.fxSpendSharePct, 20, 45),
      refPct: 30,
      note: `非本位币支出占 ${round(p.fxSpendSharePct, 1)}%，受跨境消费与汇率波动影响`
    });
  } else {
    const c2 = p.top2CatSharePct ?? 50;
    items.push({
      key: 'categoryFocus',
      label: '头部支出集中度',
      rawPct: round(c2, 1),
      score: clamp(c2),
      band: band(c2, 45, 65),
      refPct: 55,
      note: `前两大消费类别合计占 ${round(c2, 1)}%，支出重心高度聚焦`
    });
  }

  return items;
}

/**
 * 3. 历史对照回测（「如果当时…」反事实回测 + 脉冲月消融）
 * @param {Array<{month:string, income:number, spend:number, surplus:number}>} monthlySeries
 * @param {object} opts
 * @param {number} [opts.initialInvestable=0]   期初可投资资产
 * @param {number} [opts.bufferMonths=6]        保留的安全垫月数
 * @param {number} [opts.avgMonthlySpend]       参考月均开支（默认用全期均值）
 * @param {Array<{name:string, annualPct:number}>} [opts.strategies]
 */
function runCounterfactual(monthlySeries, opts = {}) {
  const initialInvestable = opts.initialInvestable ?? 0;
  const bufferMonths = opts.bufferMonths ?? 6;
  const avgSpend = opts.avgMonthlySpend ?? mean(monthlySeries.map(m => m.spend));
  const bufferAmt = bufferMonths * avgSpend;

  const strategies = opts.strategies || [
    { key: 'cash0', name: '全额活期留存 (0%)', annualPct: 0 },
    { key: 'steady3', name: '超额现金稳健 3%', annualPct: 3 },
    { key: 'balanced5', name: '超额现金均衡 5%', annualPct: 5 },
    { key: 'growth7', name: '超额现金进取 7%', annualPct: 7 }
  ];

  const results = strategies.map(st => {
    const rm = (1 + st.annualPct / 100) ** (1 / 12) - 1;
    let total = initialInvestable;
    let cumGain = 0;
    const path = [];
    for (const m of monthlySeries) {
      const deployable = Math.max(0, total - bufferAmt);
      const gain = deployable * rm;
      cumGain += gain;
      total = total + gain + m.surplus;
      path.push({
        month: m.month,
        total: round(total, 0),
        deployable: round(deployable, 0),
        gain: round(gain, 0)
      });
    }
    return {
      key: st.key,
      name: st.name,
      annualPct: st.annualPct,
      endTotal: round(total, 0),
      extraGain: round(cumGain, 0),
      path
    };
  });

  // Pulse month ablation: what if top-3 highest spend months were replaced by median spend?
  const sortedSpends = [...monthlySeries.map(m => m.spend)].sort((a, b) => a - b);
  const medSpend = percentile(sortedSpends, 0.5) || avgSpend;
  const topPulse = [...monthlySeries]
    .sort((a, b) => b.spend - a.spend)
    .slice(0, 3);
  const totalInc = monthlySeries.reduce((s, m) => s + m.income, 0);
  const totalSpend = monthlySeries.reduce((s, m) => s + m.spend, 0);
  const pulseExcess = topPulse.reduce((s, m) => s + Math.max(0, m.spend - medSpend), 0);
  const actualSR = totalInc > 0 ? ((totalInc - totalSpend) / totalInc) * 100 : 0;
  const ablatedSR = totalInc > 0 ? ((totalInc - (totalSpend - pulseExcess)) / totalInc) * 100 : 0;

  return {
    bufferMonths,
    bufferAmt: round(bufferAmt, 0),
    strategies: results,
    pulseAblation: {
      topPulseMonths: topPulse.map(m => ({ month: m.month, spend: round(m.spend, 0), excessOverMedian: round(Math.max(0, m.spend - medSpend), 0) })),
      medianMonthlySpend: round(medSpend, 0),
      pulseExcessTotal: round(pulseExcess, 0),
      actualSavingsRatePct: round(actualSR, 1),
      withoutTop3PulseSavingsRatePct: round(ablatedSR, 1),
      savingsRateLiftPct: round(ablatedSR - actualSR, 1)
    }
  };
}

/**
 * 4. 蒙特卡洛未来路径仿真（P10 顺风 / P50 中位 / P90 逆风）
 * 与 projection.js 完全共享目标口径与参数结构，确保数字自洽。
 */
function runMonteCarlo(projParams, mcOpts = {}) {
  const base = project(projParams);
  const pathsCount = mcOpts.paths ?? 2000;
  const seed = mcOpts.seed ?? 20261129;
  const years = projParams.years ?? 30;
  const maxMonths = years * 12;

  // Realistic, transparent uncertainty defaults
  const returnVolAnnual = (mcOpts.returnVolPct ?? 8) / 100;   // 8% annual std dev for balanced portfolio
  const spendVolAnnual = (mcOpts.spendVolPct ?? 10) / 100;    // 10% monthly spending variability
  const raiseSlipProb = mcOpts.raiseSlipProb ?? 0.25;         // 25% chance each scheduled raise slips by 12M
  const gapAnnualProb = mcOpts.gapAnnualProb ?? 0.04;         // 4% annual chance of a brief income gap
  const gapDurationMonths = mcOpts.gapDurationMonths ?? 3;

  const rng = mulberry32(seed);
  const randn = makeNormal(rng);

  const target = base.target;
  const realMeanAnnual = base.realReturn;
  const muM = Math.log(1 + realMeanAnnual) / 12;
  const sigmaM = returnVolAnnual / Math.sqrt(12);
  const spendSigmaM = spendVolAnnual / Math.sqrt(12);
  const gapMonthProb = 1 - (1 - gapAnnualProb) ** (1 / 12);
  const other = projParams.otherAssets || 0;
  const currentFixed = projParams.currentFixed || 0;
  const baseRaise = resolveRaise(projParams);

  const [startY, startM] = projParams.start.split('-').map(Number);
  const startAbs = startY * 12 + (startM - 1);
  const firstRaiseAbs = baseRaise
    ? (Number(baseRaise.first.split('-')[0]) * 12 + Number(baseRaise.first.split('-')[1]) - 1)
    : null;

  const arrivalMonths = [];
  // Store yearly netWorth snapshots across all paths: yearIdx 0..years
  const yearlySnapshots = Array.from({ length: years + 1 }, () => new Float64Array(pathsCount));

  for (let pIdx = 0; pIdx < pathsCount; pIdx++) {
    let cap = projParams.capital;
    let salary = projParams.salary;
    let nextRaiseAbs = firstRaiseAbs;
    let gapLeft = 0;
    let arrived = (target != null && cap >= target) ? 0 : null;

    yearlySnapshots[0][pIdx] = cap + other + currentFixed;

    for (let i = 0; i < maxMonths; i++) {
      const t = startAbs + i;
      const mon = (t % 12) + 1;

      if (baseRaise && nextRaiseAbs !== null && t >= nextRaiseAbs) {
        if (rng() < raiseSlipProb) {
          // Raise slips by 1 year
          nextRaiseAbs += 12;
        } else {
          salary *= (1 + baseRaise.pct / 100);
          nextRaiseAbs += baseRaise.everyMonths;
        }
      }

      if (gapLeft === 0 && rng() < gapMonthProb) {
        gapLeft = gapDurationMonths;
      }
      const activeSalary = gapLeft > 0 ? 0 : salary;
      if (gapLeft > 0) gapLeft--;

      let bonus = 0;
      if (activeSalary > 0 && projParams.bonus && mon === projParams.bonus.payMonth) {
        const bFirst = Number(projParams.bonus.first.split('-')[0]) * 12 + Number(projParams.bonus.first.split('-')[1]) - 1;
        if (t >= bFirst) {
          bonus = activeSalary * (t === bFirst && projParams.bonus.firstMonths != null ? projParams.bonus.firstMonths : projParams.bonus.months);
        }
      }

      const spendFactor = Math.max(0.7, Math.min(1.6, 1 + randn() * spendSigmaM));
      const monthSpend = projParams.spending * spendFactor;
      const saved = activeSalary + bonus - monthSpend + (projParams.extra || 0);

      // Log-normal monthly return step
      const rStep = Math.exp((muM - 0.5 * sigmaM * sigmaM) + sigmaM * randn()) - 1;
      cap = Math.max(0, cap * (1 + rStep) + saved);

      if (arrived === null && target != null && cap >= target) {
        arrived = i + 1;
      }

      if ((i + 1) % 12 === 0) {
        const yrIdx = (i + 1) / 12;
        yearlySnapshots[yrIdx][pIdx] = cap + other + currentFixed;
      }
    }

    arrivalMonths.push(arrived === null ? maxMonths + 12 : arrived);
  }

  arrivalMonths.sort((a, b) => a - b);
  const toYears = m => m > maxMonths ? null : round(m / 12, 2);

  const horizonYears = Math.min(years, Math.max(15, Math.ceil((base.arrivalYears || 12) + 4)));
  const yearlyBands = [];
  for (let y = 0; y <= horizonYears; y++) {
    const arr = Array.from(yearlySnapshots[y]).sort((a, b) => a - b);
    const detVal = y === 0
      ? (projParams.capital + other + currentFixed)
      : (base.path[y * 12 - 1]?.netWorth ?? null);
    yearlyBands.push({
      yearOffset: y,
      yearLabel: String(startY + y),
      p10: round(percentile(arr, 0.10), 0),
      p25: round(percentile(arr, 0.25), 0),
      p50: round(percentile(arr, 0.50), 0),
      p75: round(percentile(arr, 0.75), 0),
      p90: round(percentile(arr, 0.90), 0),
      deterministic: detVal != null ? round(detVal, 0) : null
    });
  }

  const baseMonths = base.arrivalMonth ?? maxMonths;
  const probWithin = mLimit => round((arrivalMonths.filter(m => m <= mLimit).length / pathsCount) * 100, 1);

  // Arrival year distribution histogram (1-year buckets around P10..P90)
  const validArrYears = arrivalMonths.filter(m => m <= maxMonths).map(m => m / 12);
  const arrivalHistogram = [];
  if (validArrYears.length) {
    const minY = Math.max(1, Math.floor(percentile(validArrYears, 0.02)));
    const maxY = Math.min(years, Math.ceil(percentile(validArrYears, 0.98)));
    for (let y = minY; y <= Math.max(minY + 4, maxY); y++) {
      const cnt = validArrYears.filter(v => v >= y - 0.5 && v < y + 0.5).length;
      arrivalHistogram.push({ year: y, label: `${y}年`, pct: round((cnt / pathsCount) * 100, 1), count: cnt });
    }
  }

  return {
    paths: pathsCount,
    assumptions: {
      returnVolPct: mcOpts.returnVolPct ?? 8,
      spendVolPct: mcOpts.spendVolPct ?? 10,
      raiseSlipProbPct: round(raiseSlipProb * 100, 0),
      gapAnnualProbPct: round(gapAnnualProb * 100, 0)
    },
    target: round(target, 0),
    deterministicYears: base.arrivalYears != null ? round(base.arrivalYears, 2) : null,
    p10Years: toYears(percentile(arrivalMonths, 0.10)), // 顺风（最快前 10%）
    p25Years: toYears(percentile(arrivalMonths, 0.25)),
    p50Years: toYears(percentile(arrivalMonths, 0.50)), // 中位路径
    p75Years: toYears(percentile(arrivalMonths, 0.75)),
    p90Years: toYears(percentile(arrivalMonths, 0.90)), // 逆风（较慢 90% 分位）
    probWithinBasePct: probWithin(baseMonths),
    probWithin12yPct: probWithin(12 * 12),
    probWithin15yPct: probWithin(15 * 12),
    probWithin20yPct: probWithin(20 * 12),
    yearlyBands,
    arrivalHistogram
  };
}

/**
 * 5. 极端抗压测试矩阵（通俗版 Stress Test）
 * @param {object} p
 * @param {number} p.liquidCash          当前流动现金净额
 * @param {number} p.investMarket        当前可变现投资市值
 * @param {number} p.monthlySpend        当前月均总开支
 * @param {number} p.essentialSpend      紧缩后基础月开支（默认取固定开支或总开支的 65%）
 * @param {number} p.normalMonthlySurplus 常规月结余（用于估算修复月数）
 */
function runStressTests(p) {
  const cash = p.liquidCash ?? 0;
  const inv = p.investMarket ?? 0;
  const spend = p.monthlySpend ?? 1;
  const essential = p.essentialSpend ?? Math.round(spend * 0.65);
  const surplus = Math.max(1, p.normalMonthlySurplus ?? Math.round(spend * 0.5));

  const defs = [
    { id: 'gap3', name: '收入中断 3 个月', sub: '维持当前开支水位', gapMonths: 3, burn: spend, invDropPct: 0 },
    { id: 'gap6', name: '收入中断 6 个月', sub: '维持当前开支水位', gapMonths: 6, burn: spend, invDropPct: 0 },
    { id: 'gap6_tight', name: '收入中断 6 个月（紧缩）', sub: `开支压至基础项`, gapMonths: 6, burn: essential, invDropPct: 0 },
    { id: 'mkt25', name: '投资资产大跌 25%', sub: '现金流正常、净值承压', gapMonths: 0, burn: spend, invDropPct: 25 },
    { id: 'combo', name: '断薪 6 月 + 投资跌 25%', sub: '双重压力叠加情景', gapMonths: 6, burn: spend, invDropPct: 25 },
    { id: 'gap12_tight', name: '收入中断 12 个月（紧缩）', sub: `开支压至基础项`, gapMonths: 12, burn: essential, invDropPct: 0 }
  ];

  return defs.map(d => {
    const cashBurn = d.gapMonths * d.burn;
    const invLoss = inv * (d.invDropPct / 100);
    const minCash = cash - cashBurn;
    const totalLoss = cashBurn + invLoss;
    const runwayMonths = d.burn > 0 ? round(cash / d.burn, 1) : 99;
    const recoveryMonths = round(totalLoss / surplus, 1);
    const status = minCash >= d.burn * 3 ? '从容' : (minCash >= 0 ? '可控' : '现金吃紧');
    return {
      id: d.id,
      name: d.name,
      sub: d.sub,
      cashBurn: round(cashBurn, 0),
      invLoss: round(invLoss, 0),
      totalImpact: round(totalLoss, 0),
      minCash: round(minCash, 0),
      runwayMonths,
      recoveryMonths,
      status
    };
  });
}

/**
 * 6. 月中预警信号检验（通俗版 Leading Signal）
 * 检验「每月前 10 天累计消费」与「前 15 天是否出现单笔大额」对月底储蓄率的影响。
 * @param {Array<{date:string, month:string, amount:number, type:string}>} spendTxs  已折算本位币的净消费/支出交易（amount > 0）
 * @param {Array<{month:string, income:number, spend:number, surplus:number}>} monthlySeries
 * @param {object} [opts]
 */
function analyzeEarlyWarnings(spendTxs, monthlySeries, opts = {}) {
  const bigThreshold = opts.bigThreshold ?? 3000;
  const byMonth = new Map();
  for (const m of monthlySeries) {
    byMonth.set(m.month, { ...m, first10Spend: 0, earlyBigCount: 0 });
  }
  for (const tx of spendTxs) {
    const rec = byMonth.get(tx.month);
    if (!rec) continue;
    const day = Number((tx.date || '').slice(8, 10));
    if (day >= 1 && day <= 10) rec.first10Spend += tx.amount;
    if (day >= 1 && day <= 15 && tx.amount >= bigThreshold) rec.earlyBigCount += 1;
  }

  const rows = [...byMonth.values()].filter(r => r.income > 0);
  if (rows.length < 4) return null;

  const f10Sorted = rows.map(r => r.first10Spend).sort((a, b) => a - b);
  const f10Med = percentile(f10Sorted, 0.5);
  const hi10 = rows.filter(r => r.first10Spend >= f10Med);
  const lo10 = rows.filter(r => r.first10Spend < f10Med);

  const avgSR = arr => arr.length ? round(mean(arr.map(r => (r.surplus / r.income) * 100)), 1) : null;
  const avgSp = arr => arr.length ? round(mean(arr.map(r => r.spend)), 0) : null;

  const hasBig = rows.filter(r => r.earlyBigCount > 0);
  const noBig = rows.filter(r => r.earlyBigCount === 0);

  return {
    sampleMonths: rows.length,
    first10Median: round(f10Med, 0),
    highFirst10AvgSavingsRatePct: avgSR(hi10),
    lowFirst10AvgSavingsRatePct: avgSR(lo10),
    highFirst10AvgSpend: avgSp(hi10),
    lowFirst10AvgSpend: avgSp(lo10),
    bigThreshold,
    withEarlyBigMonths: hasBig.length,
    withEarlyBigAvgSavingsRatePct: avgSR(hasBig),
    withoutEarlyBigAvgSavingsRatePct: avgSR(noBig)
  };
}

/**
 * 7. 历史滚动核验（L3 Walk-Forward Self-Check：站在 N 个月前预测，对照真实发生）
 * @param {Array<{month:string, income:number, spend:number, surplus:number}>} completeMonths
 * @param {Array<{date:string, netWorth:number}>} netWorthSeries
 * @param {object} [opts]
 */
function runWalkForwardAudit(completeMonths, netWorthSeries, opts = {}) {
  const horizon = opts.horizonMonths ?? 6;
  const lookback = opts.lookbackMonths ?? 6;
  if (completeMonths.length < horizon + 4) return null;

  const cutIdx = completeMonths.length - horizon; // exclusive index of history
  const histSlice = completeMonths.slice(Math.max(0, cutIdx - lookback), cutIdx);
  const evalSlice = completeMonths.slice(cutIdx);
  const cutoffMonth = completeMonths[cutIdx - 1].month;

  // Find actual netWorth closest to end of cutoffMonth
  const nwByMonth = new Map();
  for (const r of [...netWorthSeries].sort((a, b) => a.date.localeCompare(b.date))) {
    nwByMonth.set(r.date.slice(0, 7), r.netWorth);
  }
  const startNW = nwByMonth.get(cutoffMonth);
  if (startNW == null) return null;

  const predMonthlyInc = mean(histSlice.map(m => m.income));
  const predMonthlySpend = mean(histSlice.map(m => m.spend));
  const predMonthlySurplus = predMonthlyInc - predMonthlySpend;

  let predNW = startNW;
  const series = [];
  for (const m of evalSlice) {
    predNW += predMonthlySurplus;
    const actualNW = nwByMonth.get(m.month) ?? null;
    series.push({
      month: m.month,
      predictedNW: round(predNW, 0),
      actualNW: actualNW != null ? round(actualNW, 0) : null,
      diffNW: actualNW != null ? round(actualNW - predNW, 0) : null,
      predictedSpend: round(predMonthlySpend, 0),
      actualSpend: round(m.spend, 0),
      predictedIncome: round(predMonthlyInc, 0),
      actualIncome: round(m.income, 0)
    });
  }

  const last = [...series].reverse().find(s => s.actualNW != null) || series[series.length - 1];
  const actualAvgSpend = mean(evalSlice.map(m => m.spend));
  const actualAvgInc = mean(evalSlice.map(m => m.income));

  return {
    cutoffMonth,
    evalStartMonth: evalSlice[0].month,
    evalEndMonth: evalSlice[evalSlice.length - 1].month,
    horizonMonths: evalSlice.length,
    startNW: round(startNW, 0),
    endPredictedNW: last.predictedNW,
    endActualNW: last.actualNW,
    endDiffNW: last.diffNW,
    endDiffPct: last.predictedNW ? round((last.diffNW / last.predictedNW) * 100, 1) : null,
    predAvgIncome: round(predMonthlyInc, 0),
    actualAvgIncome: round(actualAvgInc, 0),
    predAvgSpend: round(predMonthlySpend, 0),
    actualAvgSpend: round(actualAvgSpend, 0),
    series
  };
}

/**
 * 8. 深度量化扩展：Spearman Rank IC、滞后自相关（ACF）、多因素消融实验与二维参数热力矩阵
 */
function spearmanRankCorr(xs, ys) {
  if (!xs || xs.length < 4 || xs.length !== ys.length) return null;
  const rank = arr => {
    const idx = arr.map((v, i) => ({ v, i })).sort((a, b) => a.v - b.v);
    const r = new Array(arr.length);
    for (let i = 0; i < idx.length; ) {
      let j = i;
      while (j + 1 < idx.length && idx[j + 1].v === idx[i].v) j++;
      const avgR = (i + j) / 2 + 1;
      for (let k = i; k <= j; k++) r[idx[k].i] = avgR;
      i = j + 1;
    }
    return r;
  };
  const rx = rank(xs), ry = rank(ys);
  const mx = mean(rx), my = mean(ry);
  let num = 0, dx = 0, dy = 0;
  for (let i = 0; i < rx.length; i++) {
    const ax = rx[i] - mx, ay = ry[i] - my;
    num += ax * ay;
    dx += ax * ax;
    dy += ay * ay;
  }
  return dx > 0 && dy > 0 ? round(num / Math.sqrt(dx * dy), 3) : 0;
}

/** 消费/结余序列的滞后自相关 ACF（Lag 1..maxLag），检验是否存在惯性或周期反弹 */
function computeACF(values, maxLag = 6) {
  const n = values.length;
  if (n < maxLag + 3) return [];
  const m = mean(values);
  const denom = values.reduce((s, v) => s + (v - m) ** 2, 0);
  if (denom <= 0) return [];
  const ci = round(1.96 / Math.sqrt(n), 2);
  const out = [];
  for (let lag = 1; lag <= maxLag; lag++) {
    let num = 0;
    for (let i = lag; i < n; i++) num += (values[i] - m) * (values[i - lag] - m);
    out.push({ lag, label: `滞后${lag}月`, acf: round(num / denom, 3), ci });
  }
  return out;
}

/** 领先信号 Rank IC 矩阵：评估月初各类特征对当月储蓄率的提前预测力 */
function computeLeadingSignalIC(spendTxs, monthlySeries) {
  const byM = new Map();
  for (const m of monthlySeries) {
    byM.set(m.month, {
      month: m.month,
      income: m.income,
      spend: m.spend,
      sr: m.income > 0 ? (m.surplus / m.income) * 100 : 0,
      first10Spend: 0,
      first15Spend: 0,
      first15MaxTx: 0,
      first10TxCount: 0
    });
  }
  for (const tx of spendTxs) {
    const rec = byM.get(tx.month);
    if (!rec) continue;
    const day = Number((tx.date || '').slice(8, 10));
    if (day >= 1 && day <= 10) {
      rec.first10Spend += tx.amount;
      rec.first10TxCount += 1;
    }
    if (day >= 1 && day <= 15) {
      rec.first15Spend += tx.amount;
      if (tx.amount > rec.first15MaxTx) rec.first15MaxTx = tx.amount;
    }
  }
  const rows = [...byM.values()].filter(r => r.income > 0);
  if (rows.length < 6) return [];
  const srs = rows.map(r => r.sr);
  const defs = [
    { key: 'first15Spend', label: '前15天累计花销', vals: rows.map(r => r.first15Spend) },
    { key: 'first10Spend', label: '前10天累计花销', vals: rows.map(r => r.first10Spend) },
    { key: 'first15MaxTx', label: '上半月最大单笔', vals: rows.map(r => r.first15MaxTx) },
    { key: 'first10TxCount', label: '前10天消费频次', vals: rows.map(r => r.first10TxCount) }
  ];
  return defs.map(d => {
    const ic = spearmanRankCorr(d.vals, srs);
    const strength = Math.abs(ic) >= 0.45 ? '强预警' : (Math.abs(ic) >= 0.25 ? '中预警' : '弱相关');
    return { key: d.key, label: d.label, rankIC: ic, strength };
  });
}

/** 二维参数热力矩阵（实际年增长率 × 涨薪节奏 → 中位达阵年限与 15 年达阵概率） */
function runMcHeatmap2D(projParams, opts = {}) {
  const growths = opts.growths || [2, 3, 4, 5];
  const raiseSpecs = opts.raiseSpecs || [
    { label: '每1.5年+20%', everyMonths: 18 },
    { label: '每2年+20%', everyMonths: 24 },
    { label: '每3年+20%', everyMonths: 36 },
    { label: '不涨薪', everyMonths: 0 }
  ];
  const paths = opts.paths ?? 600;
  const rows = raiseSpecs.map(rs => {
    const cells = growths.map(g => {
      const p = {
        ...projParams,
        realGrowth: g,
        raise: rs.everyMonths > 0
          ? { pct: 20, everyMonths: rs.everyMonths, first: projParams.raise?.first || '2028-12' }
          : null
      };
      const r = runMonteCarlo(p, { paths, seed: 20261129 });
      return {
        growth: g,
        p50Years: r.p50Years,
        prob15Pct: r.probWithin15yPct,
        target: r.target
      };
    });
    return { label: rs.label, everyMonths: rs.everyMonths, cells };
  });
  return { growths: growths.map(g => `${g}%`), rows };
}

module.exports = {
  analyzeStability,
  computeLifeProfile,
  runCounterfactual,
  runMonteCarlo,
  runStressTests,
  analyzeEarlyWarnings,
  runWalkForwardAudit,
  spearmanRankCorr,
  computeACF,
  computeLeadingSignalIC,
  runMcHeatmap2D
};
