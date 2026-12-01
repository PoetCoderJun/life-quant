/**
 * 商户名归一（参考脚本，不是必须使用的唯一实现）。
 * 原始 counterparty 保留在账本里，不覆盖不打码；分析与排名用 canonical / displayName。
 *
 * 规则要点（见 references/bookkeeping.md 第 3.1 节）：
 * 1. 保留空白为空字符串（展示时由报表层标为「未提供交易对手」）。
 * 2. 含连续星号脱敏的个人名（如 `MS L**** C******`、`ZHANG Y****`）绝不去掉 `*`，避免不同人误合并。
 * 3. 去除首尾/多余空白、全角空格、中英文公司后缀（Ltd/Inc/有限公司/股份有限公司等）。
 * 4. 去除常见支付/收单前缀（`PayPal *`、`SQ *`、`SP *`、`SP `、`Google *`、`APPLE.COM/BILL` 等）。
 * 5. 去除清晰的「品牌 · 订单/航线/商品明细」后缀（仅在主体明确时），不敢并的保持分开。
 * 6. 支持传入来自 memory.md「商户别名」的 aliases 映射，优先生效。
 *
 * const { canonical, displayName, attach } = require('./merchant.js');
 * canonical('PayPal *OPENAI INC')           -> 'openai'
 * displayName('PayPal *OPENAI INC')         -> 'OpenAI'
 * canonical('MS L**** C******')             -> 'masked:ms l**** c******'
 */
'use strict';

function strip(s) {
  return String(s == null ? '' : s)
    .replace(/\u3000/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const COMPANY_SUFFIX = /\b(limited|ltd\.?|l\.?l\.?c\.?|inc\.?|incorporated|co\.?|company|pty\.?|gmbh|k\.?k\.?|s\.?a\.?|plc)\b\.?/gi;
const COMPANY_SUFFIX_CJK = /股份有限公司|有限责任公司|有限責任公司|責任有限公司|有限公司|株式会社/g;
const PROCESSOR_PREFIX = /^(paypal\s*\*|pp\*|sq\s*\*|tst\s*\*|sp\s*\*|pos\s*\*|gbr\s*\*|google\s*\*|chk\s*\*|www\.|https?:\/\/)/i;
const PROCESSOR_SPACE_PREFIX = /^(sp|sq|tst|pos|paypal)\s+(?=[A-Za-z\u4e00-\u9fff])/i;

function isMaskedPersonal(raw) {
  return /\*{2,}/.test(raw);
}

function canonicalKey(s) {
  return strip(s)
    .toLowerCase()
    .replace(/[.,;:|*#_/\\]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

// 剥离「主体 · 订单/航线/分项」尾部明细（如 `Trip.com flight · HK/TYO` -> `Trip.com`）
function stripOrderDetail(raw) {
  if (!/[·•]/.test(raw)) return raw;
  const head = strip(raw.split(/[·•]/)[0]);
  if (!head || head.length < 2) return raw;
  // 去掉紧跟在品牌后的通用订单词（flight / hotel / order / bill 等）
  const cleaned = strip(head.replace(/\s+(flight|hotel|order|booking|ticket|usage|bill)\b.*$/i, ''));
  return cleaned.length >= 2 ? cleaned : head;
}

function normalizeAliasMap(aliases = {}) {
  const out = {};
  for (const [k, v] of Object.entries(aliases || {})) {
    if (!k || !v) continue;
    out[canonicalKey(k)] = strip(v);
  }
  return out;
}

function canonical(name, aliases = {}) {
  let s = strip(name);
  if (!s) return '';
  if (isMaskedPersonal(s)) return 'masked:' + s.toLowerCase();

  const aliasMap = normalizeAliasMap(aliases);
  const directKey = canonicalKey(s);
  if (aliasMap[directKey]) return canonicalKey(aliasMap[directKey]);

  s = s.replace(/^["']|["']$/g, '');
  s = stripOrderDetail(s);
  s = s.replace(/apple\.com\/bill/i, 'Apple');
  s = s.replace(PROCESSOR_PREFIX, '');
  s = s.replace(PROCESSOR_SPACE_PREFIX, '');
  s = strip(s);
  s = s.replace(COMPANY_SUFFIX_CJK, ' ');
  s = s.replace(COMPANY_SUFFIX, ' ');
  s = s.replace(/[.,;:|*#_/\\]+/g, ' ');
  s = strip(s).toLowerCase();
  if (!s) return '';
  if (aliasMap[s]) return canonicalKey(aliasMap[s]);
  return s;
}

function titleish(s) {
  if (/[\u4e00-\u9fff]/.test(s)) return s;
  return s.replace(/\b([a-z0-9]+)\b/g, m => m.charAt(0).toUpperCase() + m.slice(1));
}

function displayName(name, aliases = {}) {
  const raw = strip(name);
  if (!raw) return '';
  if (isMaskedPersonal(raw)) return raw;

  const aliasMap = normalizeAliasMap(aliases);
  const directKey = canonicalKey(raw);
  if (aliasMap[directKey]) return aliasMap[directKey];

  const baseKey = canonical(raw);
  if (!baseKey) return '';
  if (aliasMap[baseKey]) return aliasMap[baseKey];

  const key = canonical(raw, aliases);
  if (aliasMap[key]) return aliasMap[key];

  // 优先保留清理后的原始大小写，不凭空造品牌名
  let s = raw.replace(/^["']|["']$/g, '');
  s = stripOrderDetail(s);
  s = s.replace(/apple\.com\/bill/i, 'Apple');
  s = s.replace(PROCESSOR_PREFIX, '');
  s = s.replace(PROCESSOR_SPACE_PREFIX, '');
  s = strip(s).replace(COMPANY_SUFFIX_CJK, ' ').replace(COMPANY_SUFFIX, ' ');
  s = strip(s.replace(/[,;:|*#_/\\]+/g, ' '));
  return s || titleish(key);
}

function attach(transactions, aliases = {}) {
  return (transactions || []).map(r => {
    const raw = r.counterparty == null ? '' : String(r.counterparty);
    return Object.assign({}, r, {
      merchant: displayName(raw, aliases) || raw,
      merchant_key: canonical(raw, aliases),
    });
  });
}

module.exports = { canonical, displayName, attach, isMaskedPersonal };
