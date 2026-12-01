/* ledger_io.py 读出的 JSON → 分析引擎要的 book。所有行都保留，不筛掉任何交易或净值行。
   用法：const book = require('./scripts/book.js').fromLedger(require('/tmp/ledger.json')); */
const merchant = require('./merchant.js');
const num = v => (typeof v === 'number' && Number.isFinite(v) ? v : null);
const str = v => (v === null || v === undefined ? '' : String(v));

// 资产可用性：Assets 有 liquidity 列就用它；否则按类型推：负债 liability，退休/MPF restricted，现金类 immediate，其余 market（可变现但有价格波动）
function liquidityOf(r) {
  if (r.liquidity) return str(r.liquidity);
  const t = str(r.asset_type), text = str(r.goal) + str(r.asset_name);
  if (t === 'liability') return 'liability';
  if (/退休|MPF|pension/i.test(text)) return 'restricted';
  if (['cash', 'deposit', 'savings'].includes(t)) return 'immediate';
  return 'market';
}
const LIQUIDITY_LABELS = { immediate: '随时可用', market: '可变现', restricted: '受限', liability: '负债' };

function fromLedger(ledger, options = {}) {
  const aliases = options.aliases || {};
  const meta = Object.fromEntries((ledger.Meta || []).map(r => [r.key, r.value]));
  const transactions = (ledger.Transactions || []).map(r => ({
    transaction_id: str(r.transaction_id),
    date: str(r.date).slice(0, 10),
    amount: num(r.converted_amount),            // 本位币带符号；折算不了是 null，不是 0
    type: str(r.type) || 'unknown',
    counterparty: str(r.counterparty),
    merchant: merchant.displayName(r.counterparty, aliases) || str(r.counterparty),
    merchant_key: merchant.canonical(r.counterparty, aliases),
    category: str(r.category) || 'unclassified',
    account: str(r.account_id),
    original_amount: num(r.original_amount), original_currency: str(r.original_currency),
    source_ref: str(r.source_ref), related_transaction_id: str(r.related_transaction_id), notes: str(r.notes),
  }));
  const latest = new Map();                     // 每个资产取最新观察点
  for (const r of ledger.Assets || []) {
    const id = str(r.asset_id), cur = latest.get(id);
    if (!cur || str(r.snapshot_date) >= str(cur.snapshot_date)) latest.set(id, r);
  }
  const assets = [...latest.values()].map(r => ({
    id: str(r.asset_id), account_id: str(r.account_id), asset_name: str(r.asset_name),
    asset_class: str(r.asset_type), family: r.family || undefined, amount: num(r.converted_amount),
    original_currency: str(r.original_currency), snapshot_date: str(r.snapshot_date).slice(0, 10),
    institution: str(r.channel) || undefined, goal: str(r.goal) || undefined, liquidity: liquidityOf(r),
  }));
  const asset_history = (ledger.NetWorth || []).map(r => ({
    date: str(r.date).slice(0, 10), net_assets: num(r.net_assets),
    basis: str(r.basis) || 'observed',          // observed | backcast | forward | scenario | mixed_snapshot …
  }));
  const months = [...new Set(transactions.map(r => r.date.slice(0, 7)).filter(Boolean))].sort();
  return { reporting_currency: meta.reporting_currency || 'HKD', meta, transactions, assets, asset_history, months };
}

// category 存英文 key（用户自定义的中文类别如「餐饮与交通」原样作 key），展示时翻成中文。新 key 先补进这里和 bookkeeping.md 的对照表。
// other 同时装猜不出的支出和个人之间的相互小额转账（转出 expense、转入 refund），所以叫「其他」而不是「其他消费」。
// 雇主入账一律记 salary；旧账本里的 employer_income 也显示为「工资」。
const CATEGORY_LABELS = {
  housing: '住房', travel: '旅行', subscriptions: '订阅', sports: '运动', shopping: '购物', entertainment: '娱乐',
  medical: '医疗', education: '教育', insurance: '保险', utilities: '水电通讯', gifts: '礼物人情',
  other: '其他', unclassified: '未分类', salary: '工资', employer_income: '工资', other_income: '其他收入',
  transfer: '本人转账', investment: '投资划转', unknown: '未知',
};
const label = key => CATEGORY_LABELS[key] || key;
// sankey 的类别节点 label 是引擎给的 key，画图前翻译
function translateSankey(graph) {
  return { ...graph, nodes: (graph.nodes || []).map(n => (String(n.id).startsWith('category:') ? { ...n, label: label(n.label) } : n)) };
}

module.exports = { fromLedger, CATEGORY_LABELS, LIQUIDITY_LABELS, label, translateSankey };
