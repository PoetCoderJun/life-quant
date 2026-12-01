/**
 * projection.js：通用永续保本财务自由推算参考脚本。
 * 默认预期年增长率（实际）为 3%。用户也可同时给出名义投资回报和通胀，增长率按「回报 − 通胀」计算。
 * 2%（例如 5% 名义减 3% 通胀）只作为研报里的保守对照，不是默认。
 * 递推按今天的购买力，全程使用这一增长率。
 *
 * 所需投资本金 = max(0, 退休后年开支 - 退休后年收入) ÷ 预期年增长率。
 * 到达目标 = 所需投资本金 + max(0, 预留固定资产目标 - 已有固定资产)。
 * 默认路径：每 2 年涨薪 20%。第一次涨薪在开始月的 24 个月后。
 * 用户必须给定「每多少年涨薪 20%」；没给时按这个默认。
 * 用户明确说不涨薪时，传 raise: null。
 *
 * project(p) 参数：
 *   start            'YYYY-MM'，第一个推算月
 *   capital          起点可投资资产（不含受限退休金）
 *   otherAssets      不参与投资回报、原样加回净资产的部分，默认 0
 *   salary           用户自定的每月收入（到手）
 *   spending         当前每月开支（只用于计算结余，不决定目标）
 *   retireSpending   退休后每月开支（用户自定）
 *   retireIncome     退休后每月持续收入（用户自定，默认 0）
 *   desiredFixed     希望拥有的固定资产（房子和车子），默认 0
 *   currentFixed     已有的固定资产，默认 0
 *   realGrowth       预期年增长率 %（实际），默认 3
 *   inflation        年通胀 %；若未给 realGrowth、但给了名义回报，则用「回报 − 通胀」
 *   nominalReturn    名义年投资回报 %（也接受 preReturn）；只在未给 realGrowth 时用来计算增长率
 *   raise            {pct, everyMonths, first:'YYYY-MM'}；省略时默认 {pct:20, everyMonths:24, first: start+24 个月}
 *                    传 null / false / 0 表示不涨薪。everyYears 可代替 everyMonths（年 × 12）。
 *   bonus            可选 {months, payMonth, first:'YYYY-MM', firstMonths}，默认 null
 *   extra            每月额外投入，默认 0
 *   years            最多推多少年，默认 40
 * 返回 {investTarget, fixedGap, target, realReturn, raise, arrivalMonth, arrivalYears, arrivalDate,
 *        path:[{month, salary, bonus, spending, saved, capital, netWorth}]}
 * 命令行：node projection.js params.json
 */
const ym = s => { const [y, m] = s.split('-').map(Number); return y * 12 + (m - 1); };
const fmt = n => { const y = Math.floor(n / 12), m = n % 12 + 1; return y + '-' + String(m).padStart(2, '0'); };

function resolveRaise(p) {
  if (p.raise === null || p.raise === false || p.raise === 0) return null;
  const raise = p.raise == null ? { pct: 20, everyMonths: 24 } : p.raise;
  const everyMonths = raise.everyMonths != null
    ? raise.everyMonths
    : (raise.everyYears != null ? raise.everyYears * 12 : 24);
  if (!everyMonths || everyMonths <= 0) return null;
  const pct = raise.pct == null ? 20 : raise.pct;
  if (!pct) return null;
  const first = raise.first || fmt(ym(p.start) + everyMonths);
  return { pct, everyMonths, first };
}

function project(p) {
  const retireSpending = p.retireSpending ?? p.retireSpend;
  if (retireSpending == null) throw new Error('retireSpending is required');
  if (p.salary == null) throw new Error('salary is required');
  if (p.spending == null) throw new Error('spending is required');
  const retireIncome = p.retireIncome ?? 0;
  const annualGap = Math.max(0, retireSpending * 12 - retireIncome * 12);
  let growthPct;
  if (p.realGrowth != null) growthPct = p.realGrowth;
  else if (p.nominalReturn != null || p.preReturn != null) {
    growthPct = (p.nominalReturn ?? p.preReturn) - (p.inflation ?? 3);
  } else {
    growthPct = 3;
  }
  const realReturn = growthPct / 100;
  let investTarget;
  if (annualGap === 0) investTarget = 0;
  else if (realReturn <= 0) investTarget = null;
  else investTarget = annualGap / realReturn;
  const desiredFixed = p.desiredFixed ?? 0;
  const currentFixed = p.currentFixed ?? 0;
  const fixedGap = Math.max(0, desiredFixed - currentFixed);
  const target = investTarget == null ? null : investTarget + fixedGap;
  const raise = resolveRaise(p);
  const r = (1 + realReturn) ** (1 / 12) - 1;
  const s0 = ym(p.start), n = (p.years ?? 40) * 12, other = p.otherAssets || 0;
  let cap = p.capital, arrival = (target != null && cap >= target) ? 0 : null;
  const path = [];
  for (let i = 0; i < n; i++) {
    const t = s0 + i, month = fmt(t), mon = t % 12 + 1;
    let salary = p.salary;
    if (raise && t >= ym(raise.first)) {
      salary *= (1 + raise.pct / 100) ** (Math.floor((t - ym(raise.first)) / raise.everyMonths) + 1);
    }
    let bonus = 0;
    if (p.bonus && mon === p.bonus.payMonth && t >= ym(p.bonus.first)) {
      bonus = salary * (t === ym(p.bonus.first) && p.bonus.firstMonths != null ? p.bonus.firstMonths : p.bonus.months);
    }
    const saved = salary + bonus - p.spending + (p.extra || 0);
    cap = cap * (1 + r) + saved;
    path.push({
      month,
      salary: Math.round(salary * 100) / 100,
      bonus: Math.round(bonus * 100) / 100,
      spending: p.spending,
      saved: Math.round(saved * 100) / 100,
      capital: Math.round(cap * 100) / 100,
      netWorth: Math.round((cap + other + currentFixed) * 100) / 100
    });
    if (arrival === null && target != null && cap >= target) arrival = i + 1;
  }
  return {
    investTarget,
    fixedGap,
    target,
    realReturn,
    raise,
    arrivalMonth: arrival,
    arrivalYears: arrival === null ? null : arrival / 12,
    arrivalDate: arrival === null ? null : arrival === 0 ? p.start : path[arrival - 1].month,
    path
  };
}

module.exports = { project, resolveRaise };

if (require.main === module) {
  const p = JSON.parse(require('fs').readFileSync(process.argv[2], 'utf8'));
  const s = project(p);
  const at = k => s.path[k * 12 - 1]?.netWorth;
  const yrs = s.arrivalYears == null ? '>' + (p.years ?? 40) : s.arrivalYears.toFixed(1);
  const roundOrNull = v => v == null || !Number.isFinite(v) ? null : Math.round(v);
  console.log(JSON.stringify({
    investTarget: roundOrNull(s.investTarget),
    fixedGap: Math.round(s.fixedGap),
    target: roundOrNull(s.target),
    realReturn: Math.round(s.realReturn * 10000) / 10000,
    raise: s.raise,
    arrivalYears: s.arrivalYears,
    arrivalDate: s.arrivalDate,
    netWorth1y: at(1) == null ? null : Math.round(at(1)),
    netWorth3y: at(3) == null ? null : Math.round(at(3)),
    netWorth5y: at(5) == null ? null : Math.round(at(5)),
    label: `FIRE in ${yrs} y`
  }, null, 2));
}
