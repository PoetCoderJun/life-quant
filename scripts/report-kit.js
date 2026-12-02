/* 研报 HTML 拼装参考工具：把正文片段套进 assets/report-template.html 的高密度私人财富专刊体系。
   只负责排版，不做任何财务计算或判断。
   - 推荐高密页面 API：K.sheet / K.masthead / K.footer / K.chHead / K.leadBox / K.kpiStrip / K.grp / K.card / K.take / K.playCard / K.horizon / K.table / K.render
   - 兼容流式 API：K.chapter / K.group / K.fig / K.figs / K.kpis / K.takeaways / K.money / K.pct / K.d */
'use strict';

const fs = require('fs');
const path = require('path');

const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const nw = s => '<span class="nw">' + s + '</span>';

function money(v, opts = {}) {
  if (typeof v !== 'number' || !Number.isFinite(v)) return '—';
  const a = Math.abs(v), sign = v < 0 ? '−' : (opts.sign && v > 0 ? '+' : '');
  let body;
  if (opts.compact !== false && a >= 1e4) {
    const dec = a >= 1e6 ? 0 : a >= 1e5 ? 1 : 2;
    const raw = (a / 1e4).toFixed(dec);
    body = (dec > 0 ? raw.replace(/\.?0+$/, '') : raw) + ' 万';
  } else {
    body = a.toLocaleString('zh-CN', { maximumFractionDigits: opts.digits ?? 0 });
  }
  return nw(sign + body);
}

const pct = (v, digits = 0) => (typeof v === 'number' && Number.isFinite(v) ? nw(v.toFixed(digits) + '%') : '—');
const d = s => nw(esc(s));

// --- 新版高密度专刊组件 ---
const masthead = (sec, code, asOf = '') =>
  `<div class="masthead"><span class="brand">人生投研 · PERSONAL WEALTH RESEARCH</span><span class="sec">${sec}</span><span class="code">${code}${asOf ? ' · 截至 ' + esc(asOf) : ''}</span></div>`;

const footer = (pg, total, note) =>
  `<div class="sheet-foot"><span>${note}</span><span class="pg">${String(pg).padStart(2, '0')} / ${String(total).padStart(2, '0')}</span></div>`;

const sheet = ({ head = '', body = '', foot = '', cls = '', bodyCls = '' }) =>
  `<section class="sheet${cls ? ' ' + cls : ''}">${head}<div class="sheet-body${bodyCls ? ' ' + bodyCls : ''}">${body}</div>${foot}</section>`;

const chHead = ({ kicker = '', title = '', no = '', mid = false }) =>
  `<div class="ch-head${mid ? ' mid' : ''}"><div><div class="ch-kicker">${kicker}</div><h1>${title}</h1></div><div class="ch-num">${no}</div></div>`;

const leadBox = (html, tone = '') => `<div class="lead-box${tone ? ' ' + tone : ''}">${html}</div>`;

const kpiStrip = items =>
  `<div class="kpi-strip" style="--n:${Math.min(5, items.length)}">` +
  items.map(k => `<div class="kpi-item"><div class="k-lbl">${k.label}</div><div class="k-val${k.tone ? ' ' + k.tone : ''}">${k.value}</div>${k.note ? `<div class="k-note">${k.note}</div>` : ''}</div>`).join('') +
  '</div>';

const card = (title, sub, svg, tone = '') =>
  `<div class="card${tone ? ' ' + tone : ''}"><div class="c-head"><span class="c-title">${title}</span>${sub ? `<span class="c-sub">${sub}</span>` : ''}</div>${svg}</div>`;

const take = (html, tone = '') => `<div class="take${tone ? ' ' + tone : ''}">${html}</div>`;

const editorialNote = ({ tag = '投研人话翻译 · BEHAVIORAL NOTE', headline = '', body = '', quote = '', tone = '' }) =>
  `<div class="ed-note${tone ? ' ' + tone : ''}"><div class="en-head"><span class="en-tag">${tag}</span></div>` +
  (headline ? `<h4>${headline}</h4>` : '') +
  (body ? `<p>${body}</p>` : '') +
  (quote ? `<div class="en-quote">「${quote}」</div>` : '') +
  `</div>`;

const grp = ({ title = '', sub = '', cols = 3, cards = [], html = '', insight = '', tone = '' }) =>
  `<div class="grp">` +
  (title ? `<div class="grp-head"><h3>${title}</h3>${sub ? `<span class="g-sub">${sub}</span>` : ''}</div>` : '') +
  (cards.length ? `<div class="cols-${cols}">${cards.join('')}</div>` : '') +
  (html || '') +
  (insight ? take(insight, tone) : '') +
  `</div>`;

const playCard = ({ no, impact, title, body, effect, trigger, effectLabel = '量化杠杆', triggerLabel = '观察与取舍', tone = '' }) =>
  `<div class="play-card${tone ? ' ' + tone : ''}"><div class="play-head"><span class="play-no">${no}</span><span class="play-impact">${impact}</span></div><h4>${title}</h4><p>${body}</p><div class="play-meta"><div><b>${effectLabel}</b>${effect}</div><div><b>${triggerLabel}</b>${trigger}</div></div></div>`;

const horizon = steps =>
  `<div class="horizon">` +
  steps.map(s => `<div class="h-step"><div class="h-yr">${s.yr}</div><div class="h-val">${s.val}</div><div class="h-desc">${s.desc}</div></div>`).join('') +
  `</div>`;

// --- 兼容旧版流式组件 ---
const kpis = items => '<div class="kpis" style="--n:' + Math.min(5, items.length) + '">' + items.map(k => '<div class="kpi"><span>' + k.label + '</span><b>' + k.value + '</b>' + (k.note ? '<small>' + k.note + '</small>' : '') + '</div>').join('') + '</div>';
const takeaways = items => '<div class="takeaways' + (items.length === 4 || items.length === 2 ? ' cols-2' : '') + '">' + items.map(t => '<div><b>' + t.title + '</b>' + t.text + '</div>').join('') + '</div>';
const fig = (title, svg, o = {}) => '<div class="fig"><h4>' + title + (o.sub ? '<em>' + o.sub + '</em>' : '') + '</h4>' + svg + (o.cap ? '<div class="cap">' + o.cap + '</div>' : '') + '</div>';
const figs = (list, o = {}) => '<div class="figs ' + (o.layout || 'cols-' + (o.cols || list.length)) + '">' + list.join('') + '</div>';
const paras = x => (Array.isArray(x) ? x : [x]).filter(Boolean).map(p => '<p>' + p + '</p>').join('');
const group = o => '<div class="group">' + (o.title ? '<h3>' + o.title + '</h3>' : '') + (o.kpis || '') + (o.figs ? figs(o.figs, o) : '') + (o.html || '') + (o.insight ? '<div class="insight">' + paras(o.insight) + '</div>' : '') + '</div>';

function table(headers, rows, o = {}) {
  const right = new Set(o.right || []);
  const cls = o.editorial ? 'ed-table' : 'mini';
  return `<table class="${cls}"><thead><tr>` + headers.map((h, i) => '<th' + (right.has(i) ? ' class="r"' : '') + '>' + h + '</th>').join('') + '</tr></thead><tbody>' +
    rows.map(r => '<tr>' + r.map((c, i) => '<td class="' + (right.has(i) ? 'r num' : '') + (/^\d{4}-\d{2}(-\d{2})?$/.test(String(c)) ? ' date' : '') + '">' + c + '</td>').join('') + '</tr>').join('') + '</tbody></table>';
}

const chapter = o => {
  const blocks = Array.isArray(o.body) ? o.body : [o.body];
  const head = '<div class="chapter-head"><div><div class="kicker">' + (o.kicker || '') + '</div><h2>' + o.title + '</h2></div><div class="no">' + (o.no || '') + '</div></div>' + (o.lead ? '<div class="lead">' + o.lead + '</div>' : '');
  return '<section class="chapter' + (o.page ? ' page' : '') + '"><div class="keep">' + head + (blocks[0] || '') + '</div>' + blocks.slice(1).join('') + '</section>';
};

const NOWRAP = /(\d{4}-\d{2}(?:-\d{2})?|[+−-]?\d[\d,.]*\s?[–~-]\s?\d[\d,.]*\s?(?:个月|月|日|万|元|%)?|[+−-]?\d[\d,.]*\s?(?:个月|万|元|%|月|日|年|倍|天|次))/g;
function protect(html) {
  return html.split(/(<svg[\s\S]*?<\/svg>)/).map(part => part.startsWith('<svg') ? part :
    part.replace(/>([^<]+)</g, (m, t) => '>' + t.replace(NOWRAP, '<span class="nw">$1</span>') + '<')).join('');
}

function render(body, o = {}) {
  const tpl = fs.readFileSync(path.join(__dirname, '..', 'assets', 'report-template.html'), 'utf8');
  return tpl.replace('{{标题}}', esc(o.title || '人生投研')).replace('{{BODY}}', protect(body));
}

module.exports = {
  esc, nw, money, pct, d,
  masthead, footer, sheet, chHead, leadBox, kpiStrip, card, take, editorialNote, grp, playCard, horizon,
  kpis, takeaways, fig, figs, group, table, chapter, render, paras,
};
