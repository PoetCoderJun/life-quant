/* Extracted from the dashboard for the consumer-report skill (xiaofei-yanbao). lines() series accept `dash` for estimated/forecast lines.
 * Print use: call setStatic(true) once to drop click/drill attributes and the method footnotes under each chart.
 * Compact print charts for 2–3-up report grids: bars, trend, hbars, ring, tiles, bridge, meter (see references/charts.md). */
/* Zero-dependency, escaped SVG views. Amounts and analytical decisions belong to
 * the shared financial core; this module only lays out the supplied values. */
(function (root, factory) {
  'use strict';
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.WorkspaceCharts = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  const palette = Object.freeze(['#287d78', '#9280c8', '#e18c73', '#d1ac63', '#7299c2', '#91b8a0', '#b47d99', '#8c9b73']);
  const ink = '#294640', muted = '#66796e', grid = '#e7ede8', positive = palette[0], negative = palette[2];
  const esc = value => String(value == null ? '' : value).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const num = value => typeof value === 'number' && Number.isFinite(value) ? value : null;
  const arr = value => Array.isArray(value) ? value : [];
  const sum = values => values.reduce((a, v) => a + (num(v) === null ? 0 : v), 0);
  const round = v => Math.round(v * 100) / 100;
  const p = v => Number.isFinite(v) ? Math.round(v * 1000) / 1000 : 0;
  const color = (v, i) => typeof v === 'string' && /^#[0-9a-f]{3}(?:[0-9a-f]{3})?$/i.test(v) ? v : palette[(i || 0) % palette.length];
  function foreground(fill, opacity) {
    let hex = fill.slice(1); if (hex.length === 3) hex = hex.split('').map(v => v + v).join('');
    const alpha = opacity == null ? 1 : opacity;
    const components = [0, 2, 4].map(i => (parseInt(hex.slice(i, i + 2), 16) * alpha + 255 * (1 - alpha)) / 255).map(v => v <= .04045 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4));
    const lum = components[0] * .2126 + components[1] * .7152 + components[2] * .0722;
    if (1.05 / (lum + .05) >= 4.5) return '#fff';
    return (lum + .05) / .05516 >= 4.5 ? '#08120e' : '#000';
  }
  function fmt(value, compact) {
    if (num(value) === null) return '—';
    const a = Math.abs(value), sign = value < 0 ? '−' : '';
    if (compact && a >= 1e8) return sign + (a / 1e8).toFixed(a >= 1e9 ? 1 : 2).replace(/\.0+$/, '') + '亿';
    if (compact && a >= 1e4) return sign + (a / 1e4).toFixed(a >= 1e5 ? 1 : 2).replace(/\.0+$/, '') + '万';
    return sign + a.toLocaleString('zh-CN', { maximumFractionDigits: 2 });
  }
  let staticMode = false;
  const setStatic = value => { staticMode = !!value; return staticMode; };
  const note = (x, y, value, options) => staticMode ? '' : text(x, y, value, options);
  const pct = (v, total) => total > 0 ? (v / total * 100).toFixed(1) + '%' : '—';
  const short = (value, count) => { const s = Array.from(String(value == null ? '' : value)); return s.length > count ? s.slice(0, count - 1).join('') + '…' : s.join(''); };
  // 按像素宽度截断：中文按一个字号宽，西文和数字按 0.6 个字号
  const fit = (value, px, size) => { const s = Array.from(String(value == null ? '' : value)); let w = 0, out = ''; for (let i = 0; i < s.length; i++) { const cw = /[\u2e80-\uffff]/.test(s[i]) ? size : size * .6; if (w + cw > px) return out.slice(0, -1) + '…'; w += cw; out += s[i]; } return out; };
  function text(x, y, value, options) {
    const o = options || {};
    return '<text x="' + p(x) + '" y="' + p(y) + '" fill="' + (o.fill || ink) + '" font-size="' + (o.size || 12) + '"' + (o.anchor ? ' text-anchor="' + o.anchor + '"' : '') + (o.weight ? ' font-weight="' + o.weight + '"' : '') + '>' + esc(value) + '</text>';
  }
  const title = value => '<title>' + esc(value) + '</title>';
  const line = (x1, y1, x2, y2, stroke, dash) => '<line x1="' + p(x1) + '" y1="' + p(y1) + '" x2="' + p(x2) + '" y2="' + p(y2) + '" stroke="' + (stroke || grid) + '"' + (dash ? ' stroke-dasharray="' + dash + '"' : '') + '/>';
  function rect(x, y, w, h, fill, extra) {
    return '<rect x="' + p(x) + '" y="' + p(y) + '" width="' + p(Math.max(0, w)) + '" height="' + p(Math.max(0, h)) + '" fill="' + fill + '"' + (extra || '') + '/>';
  }
  function interactive(item, label, month) {
    if (staticMode) return '';
    const key = item && item.key != null ? item.key : item && item.label != null ? item.label : '';
    return ' role="button" tabindex="0" class="ws-chart-hit" data-ws-drill-key="' + esc(key) + '"' + (month != null ? ' data-ws-drill-month="' + esc(month) + '"' : '') + ' aria-label="' + esc(label + '；查看明细') + '"';
  }
  function svg(type, width, height, name, content, desc) {
    return '<svg xmlns="http://www.w3.org/2000/svg" class="ws-chart ws-chart-' + type + '" viewBox="0 0 ' + width + ' ' + height + '" width="100%" role="group" aria-label="' + esc(name) + '" style="display:block;height:auto;overflow:visible;font-family:inherit;font-variant-numeric:tabular-nums">' + title(name) + '<desc>' + esc(desc || name) + '</desc>' + content + '</svg>';
  }
  function empty(type, label) {
    return svg(type, 800, 270, label, '<circle cx="400" cy="105" r="35" fill="#f2f5f0" stroke="' + grid + '"/>' + line(383, 105, 417, 105, '#b6c3ba') + text(400, 174, label, { anchor: 'middle', size: 14, fill: muted }) + text(400, 198, '数据为零或当前范围没有可展示的金额', { anchor: 'middle', size: 11, fill: muted }));
  }
  function groupRows(groups) {
    return arr(groups).map((g, i) => ({ key: g.key == null ? (g.label == null ? String(i) : g.label) : g.key, label: g.label == null ? (g.key == null ? '未命名' : String(g.key)) : String(g.label), value: num(g.value), color: color(g.color, i), index: i }));
  }
  function extent(values, forceZero) {
    const clean = values.filter(v => num(v) !== null);
    if (forceZero) clean.push(0);
    let lo = clean.length ? Math.min.apply(null, clean) : 0, hi = clean.length ? Math.max.apply(null, clean) : 1;
    if (lo === hi) { if (lo === 0) hi = 1; else { const delta = Math.abs(lo) * .15 || 1; lo -= delta; hi += delta; } }
    const pad = (hi - lo) * .08;
    return [lo < 0 ? lo - pad : lo, hi > 0 ? hi + pad : hi];
  }
  function axis(min, max, left, right, top, bottom) {
    let out = '';
    for (let i = 0; i <= 4; i++) {
      const v = min + (max - min) * i / 4, y = bottom - (bottom - top) * i / 4;
      out += line(left, y, right, y) + text(left - 12, y + 4, fmt(v, true), { anchor: 'end', size: 10, fill: muted });
    }
    return out;
  }
  function legend(series, x, y, cols, step) {
    return series.map((s, i) => {
      const xx = x + (i % cols) * step, yy = y + Math.floor(i / cols) * 23;
      return rect(xx, yy - 9, 9, 9, color(s.color, i), ' rx="2"') + text(xx + 16, yy, short(s.label || s.key, 16), { size: 11, fill: muted });
    }).join('');
  }

  /** Diverging stacked columns. Missing is never silently turned into zero. */
  function stackedMonths(options) {
    const o = options || {}, months = arr(o.months), series = arr(o.series);
    if (!months.length || !series.length) return empty('stacked-months', '暂无月度收支数据');
    const totals = months.map((m, i) => ({ pos: sum(series.map(s => Math.max(0, num(arr(s.values)[i]) || 0))), neg: sum(series.map(s => Math.min(0, num(arr(s.values)[i]) || 0))) }));
    const ex = extent(totals.flatMap(t => [t.pos, t.neg]), true);
    const left = 74, right = 982, top = 40 + Math.ceil(series.length / 5) * 23, bottom = top + 230, height = bottom + 64;
    const y = v => bottom - (v - ex[0]) / (ex[1] - ex[0]) * (bottom - top), step = (right - left) / months.length, bw = Math.min(47, step * .68);
    let out = legend(series, left, 18, 5, 178) + axis(ex[0], ex[1], left, right, top, bottom);
    out += line(left, y(0), right, y(0), '#a5b7ac');
    months.forEach((month, i) => {
      const x = left + step * (i + .5), monthKey = typeof month === 'object' ? (month.key || month.month || month.label) : month, label = typeof month === 'object' ? (month.label || month.month || month.key) : month;
      let pos = 0, neg = 0, observed = 0;
      series.forEach((s, j) => {
        const value = num(arr(s.values)[i]);
        if (value === null) return;
        observed++;
        const start = value >= 0 ? pos : neg, end = start + value;
        if (value >= 0) pos = end; else neg = end;
        const labelText = label + ' · ' + (s.label || s.key) + '：' + fmt(value);
        out += '<g' + interactive(s, labelText, monthKey) + '>' + title(labelText) + rect(x - bw / 2, Math.min(y(start), y(end)), bw, Math.max(.8, Math.abs(y(start) - y(end))), color(s.color, j), ' rx="2"') + '</g>';
      });
      if (!observed) out += '<g' + interactive({ key: '' }, label + '：无数据', monthKey) + '>' + title(label + '：没有记录，不代表零') + rect(x - bw / 2, top + 5, bw, bottom - top - 10, '#f8faf7', ' stroke="#d4dfd7" stroke-dasharray="3 4" rx="4"') + text(x, (top + bottom) / 2, '无数据', { anchor: 'middle', size: Math.min(10, step / 3), fill: muted }) + '</g>';
      else if (observed < series.length) out += text(x, top - 8, '◇', { anchor: 'middle', fill: muted, size: 12 });
      if (months.length <= 18 || i % Math.ceil(months.length / 12) === 0 || i === months.length - 1) out += text(x, bottom + 24, short(label, 9), { anchor: 'middle', size: 10, fill: muted });
    });
    out += note(left, height - 10, '零线上方为正值，下方为负值／退款；◇ 表示部分系列缺少记录', { size: 10, fill: muted });
    return svg('stacked-months', 1000, height, '月度收支堆叠图', out, '各系列在零线上下分别堆叠；没有记录的月份留空，不按零处理。金额为本位币。');
  }

  /** Positive composition ring with signed adjustments kept in the legend. */
  function donut(groups, totalLabel, options) {
    const compact = options && options.compact;
    const rows = groupRows(groups), positives = rows.filter(g => g.value > 0), total = sum(positives.map(g => g.value)), net = sum(rows.map(g => g.value));
    if (!rows.length) return empty('donut', '暂无分类构成');
    const height = compact ? 280 : Math.max(336, 76 + rows.length * 41), cy = height / 2 - 8, cx = 160, r = 112, inner = 83;
    let out = '<circle cx="' + cx + '" cy="' + cy + '" r="' + (r + inner) / 2 + '" fill="none" stroke="#eef2ec" stroke-width="' + (r - inner) + '"/>';
    let angle = -Math.PI / 2;
    const point = (radius, a) => [p(cx + radius * Math.cos(a)), p(cy + radius * Math.sin(a))];
    positives.forEach(g => {
      const start = angle, end = angle + g.value / total * Math.PI * 2;
      angle = end;
      const b = Math.min(end, start + Math.PI * 2 - .000001), a1 = point(r, start), a2 = point(r, b), b1 = point(inner, b), b2 = point(inner, start), large = b - start > Math.PI ? 1 : 0;
      // A 360° SVG arc with identical endpoints is empty. Use two half-arcs
      // for a single-category ring instead of losing its entire visible shape.
      const path = g.value === total ? 'M' + a1 + ' A' + r + ' ' + r + ' 0 1 1 ' + point(r, start + Math.PI) + ' A' + r + ' ' + r + ' 0 1 1 ' + a1 + ' L' + b2 + ' A' + inner + ' ' + inner + ' 0 1 0 ' + point(inner, start + Math.PI) + ' A' + inner + ' ' + inner + ' 0 1 0 ' + b2 + ' Z' : 'M' + a1 + ' A' + r + ' ' + r + ' 0 ' + large + ' 1 ' + a2 + ' L' + b1 + ' A' + inner + ' ' + inner + ' 0 ' + large + ' 0 ' + b2 + ' Z';
      const label = g.label + '：' + fmt(g.value) + '，正值占比 ' + pct(g.value, total);
      out += '<path d="' + path + '" fill="' + g.color + '" stroke="#fff" stroke-width="2"' + interactive(g, label) + '>' + title(label) + '</path>';
    });
    const hasUnknown = rows.some(g => g.value === null);
    out += text(cx, cy - 4, fmt(net, true), { anchor: 'middle', size: compact ? 36 : 28, weight: 600 }) + text(cx, cy + 23, totalLabel || (hasUnknown ? '已知金额净额' : '净额合计'), { anchor: 'middle', size: compact ? 22 : 11, fill: muted });
    if (compact) return svg('donut', 320, height, '分类构成环形图', out, '正值按比例显示扇形，可选择分类查看对应资产。');
    rows.forEach((g, i) => {
      const y = 30 + i * 41, label = g.label + '：' + fmt(g.value) + (g.value > 0 ? '，' + pct(g.value, total) : g.value < 0 ? '，负值调整，不计入扇形' : g.value === null ? '，暂无金额' : '，零值');
      out += '<g' + interactive(g, label) + '>' + title(label) + rect(321, y - 14, 419, 38, '#fff', ' rx="5" fill-opacity="0"') + '<circle cx="332" cy="' + y + '" r="4.5" fill="' + (g.value === null ? '#c8d2ca' : g.color) + '"/>' + text(348, y + 4, short(g.label, 18), { size: 12 }) + text(726, y + 4, fmt(g.value), { anchor: 'end', size: 12, weight: 550 }) + text(348, y + 19, g.value > 0 ? pct(g.value, total) + ' · 正值构成' : g.value < 0 ? '负值调整／退款 · 不计入扇形' : g.value === null ? '暂无金额 · 不计入扇形' : '零值', { size: 9, fill: muted }) + '</g>';
    });
    out += note(cx, height - 12, hasUnknown ? '存在未知金额，中心仅显示已知项净额' : '扇形按正值构成，中心显示有符号净额', { anchor: 'middle', size: 10, fill: muted });
    return svg('donut', 760, height, '分类构成环形图', out, '正值按比例显示扇形；零值、负值和未知金额在明细中单列，中心为有符号合计。');
  }

  /** Stable binary treemap, with exactly proportional rectangle area. */
  function treemap(groups) {
    const rows = groupRows(groups), visible = rows.filter(g => g.value > 0).sort((a, b) => b.value - a.value || a.index - b.index), other = rows.filter(g => !(g.value > 0)), total = sum(visible.map(g => g.value));
    if (!rows.length) return empty('treemap', '暂无资产构成');
    const width = 900, chartHeight = 310, footer = other.length ? 42 + Math.ceil(other.length / 3) * 24 : 32, boxes = [];
    function layout(items, x, y, w, h) {
      if (!items.length) return;
      if (items.length === 1) { boxes.push({ item: items[0], x, y, w, h }); return; }
      const all = sum(items.map(g => g.value));
      let split = 1, partial = items[0].value;
      while (split < items.length - 1 && Math.abs(partial + items[split].value - all / 2) < Math.abs(partial - all / 2)) partial += items[split++].value;
      const ratio = partial / all;
      if (w >= h) { layout(items.slice(0, split), x, y, w * ratio, h); layout(items.slice(split), x + w * ratio, y, w * (1 - ratio), h); }
      else { layout(items.slice(0, split), x, y, w, h * ratio); layout(items.slice(split), x, y + h * ratio, w, h * (1 - ratio)); }
    }
    layout(visible, 0, 0, width, chartHeight);
    let out = '';
    if (!visible.length) out += rect(0, 0, width, chartHeight, '#f3f6f0', ' rx="9"') + text(width / 2, chartHeight / 2, '当前范围没有正值金额，负值与未知值见下方', { anchor: 'middle', fill: muted });
    boxes.forEach(b => {
      const g = b.item, label = g.label + '：' + fmt(g.value) + '，正值占比 ' + pct(g.value, total), textColor = foreground(g.color);
      out += '<g' + interactive(g, label) + '>' + title(label) + rect(b.x, b.y, b.w, b.h, g.color, ' stroke="#fff" stroke-width="4" rx="8"');
      if (b.w >= 65 && b.h >= 39) out += text(b.x + 13, b.y + 25, short(g.label, Math.max(3, Math.floor((b.w - 26) / 12))), { fill: textColor, size: 12, weight: 600 });
      if (b.w >= 80 && b.h >= 68) out += text(b.x + 13, b.y + 47, fmt(g.value, true), { fill: textColor, size: 15, weight: 550 });
      if (b.w >= 80 && b.h >= 90) out += text(b.x + 13, b.y + 67, pct(g.value, total), { fill: textColor, size: 10 });
      out += '</g>';
    });
    out += note(0, chartHeight + 22, '面积按正值金额成比例 · 点击区块查看明细', { size: 10, fill: muted });
    other.forEach((g, i) => { const x = i % 3 * 300, y = chartHeight + 47 + Math.floor(i / 3) * 24; out += '<g' + interactive(g, g.label + '：' + fmt(g.value)) + '>' + title(g.label + '：' + fmt(g.value) + '，不计入面积') + text(x, y, short(g.label, 13) + '  ' + fmt(g.value) + (g.value < 0 ? '（负值）' : g.value === null ? '（未知）' : '（零值）'), { fill: muted, size: 10 }) + '</g>'; });
    return svg('treemap', width, chartHeight + footer, '资产分类比例矩形图', out, '正值金额对应矩形面积；负值、零值及未知金额单列，不将负数当作正面积。');
  }

  /** Cumulative waterfall: each item is a signed change, never an absolute balance. */
  function waterfall(items) {
    const rows = groupRows(items);
    if (!rows.length) return empty('waterfall', '暂无变化贡献');
    let cumulative = 0, complete = true;
    const steps = rows.map(g => { const start = cumulative; if (g.value !== null) cumulative += g.value; else complete = false; return { g, start, end: cumulative }; });
    const ex = extent([0].concat(steps.flatMap(s => [s.start, s.end])), true), left = 75, right = 920, top = 32, bottom = 259, step = (right - left) / (rows.length + 1), bw = Math.min(76, step * .65);
    const y = v => bottom - (v - ex[0]) / (ex[1] - ex[0]) * (bottom - top);
    let out = axis(ex[0], ex[1], left, right, top, bottom) + line(left, y(0), right, y(0), '#a5b7ac');
    steps.forEach((s, i) => {
      const x = left + step * (i + .5), g = s.g, label = g.label + '：' + (g.value > 0 ? '+' : '') + fmt(g.value);
      if (i && g.value !== null && steps[i - 1].g.value !== null) out += line(x - step + bw / 2, y(s.start), x - bw / 2, y(s.start), '#b4bfb7', '3 4');
      out += '<g' + interactive(g, label) + '>' + title(label + '；已知贡献累计 ' + fmt(s.end)) + (g.value === null ? rect(x - bw / 2, y(s.start) - 8, bw, 16, '#f7f9f5', ' stroke="#aebdb1" stroke-dasharray="3 3"') : rect(x - bw / 2, Math.min(y(s.start), y(s.end)), bw, Math.max(1, Math.abs(y(s.start) - y(s.end))), g.value >= 0 ? positive : negative, ' rx="3"')) + text(x, Math.max(top + 10, Math.min(y(s.start), y(s.end)) - 9), (g.value > 0 ? '+' : '') + fmt(g.value, true), { anchor: 'middle', size: 10, fill: g.value < 0 ? '#ad6855' : ink }) + text(x, bottom + 25, short(g.label, 8), { anchor: 'middle', size: 10, fill: muted }) + '</g>';
    });
    const x = left + step * (rows.length + .5);
    out += rect(x - bw / 2, Math.min(y(0), y(cumulative)), bw, Math.max(1, Math.abs(y(0) - y(cumulative))), '#47645a', ' rx="3"') + text(x, Math.max(top + 10, Math.min(y(0), y(cumulative)) - 9), fmt(cumulative, true), { anchor: 'middle', size: 11, weight: 600 }) + text(x, bottom + 25, complete ? '合计变化' : '已知项合计', { anchor: 'middle', size: 10, fill: muted }) + note(left, 316, complete ? '绿色增加 · 珊瑚色减少 · 虚线连接累计变化' : '包含未知项：未知金额不当作零，合计仅包含已知贡献', { size: 10, fill: muted });
    return svg('waterfall', 950, 333, '有符号变化归因瀑布图', out, '各项是围绕零的变化贡献，连接线显示累计变化。');
  }

  function heatmap(options) {
    const o = options || {}, months = arr(o.months), rows = arr(o.rows);
    if (!months.length || !rows.length) return empty('heatmap', '暂无分类月度矩阵');
    const left = 132, top = 39, right = 974, cellW = (right - left) / months.length, rowH = 38, bottom = top + rows.length * rowH, max = Math.max(1, ...rows.flatMap(r => arr(r.values).map(v => num(v) === null ? 0 : Math.abs(v))));
    let out = '';
    months.forEach((m, i) => { const label = typeof m === 'object' ? (m.label || m.key || m.month) : m; if (months.length <= 18 || i % Math.ceil(months.length / 12) === 0) out += text(left + cellW * (i + .5), 20, short(label, 8), { anchor: 'middle', size: 10, fill: muted }); });
    rows.forEach((row, ri) => {
      const y = top + ri * rowH;
      out += text(left - 16, y + 23, short(row.label || row.key, 10), { anchor: 'end', size: 11 });
      months.forEach((month, mi) => {
        const m = typeof month === 'object' ? (month.key || month.month || month.label) : month, label = typeof month === 'object' ? (month.label || month.key || month.month) : month, value = num(arr(row.values)[mi]), intensity = value === null ? 0 : Math.sqrt(Math.abs(value) / max), fill = value === null ? '#f4f6f2' : value < 0 ? negative : positive;
        const description = (row.label || row.key) + ' · ' + label + '：' + (value === null ? '无数据，不代表零' : fmt(value));
        out += '<g' + interactive(row, description, m) + '>' + title(description) + rect(left + cellW * mi + 2, y + 2, Math.max(0, cellW - 4), rowH - 4, fill, value === null ? ' rx="4" stroke="#dce4dd" stroke-dasharray="2 3"' : ' rx="4" fill-opacity="' + p(value === 0 ? .045 : .14 + intensity * .8) + '"');
        if (cellW >= 43) out += text(left + cellW * (mi + .5), y + 23, value === null ? '—' : value === 0 ? '0' : fmt(value, true), { anchor: 'middle', size: cellW < 65 ? 9 : 10, fill: value === null ? muted : foreground(fill, value === 0 ? .045 : .14 + intensity * .8) });
        out += '</g>';
      });
    });
    out += rect(left, bottom + 21, 10, 10, positive, ' rx="2"') + text(left + 17, bottom + 30, '正值 · 越深金额越大', { size: 10, fill: muted }) + rect(left + 180, bottom + 21, 10, 10, negative, ' rx="2"') + text(left + 197, bottom + 30, '负值／退款', { size: 10, fill: muted }) + rect(left + 325, bottom + 21, 10, 10, '#f4f6f2', ' stroke="#c5d1c7" stroke-dasharray="2 2" rx="2"') + note(left + 342, bottom + 30, '无记录 ≠ 0 · 点击单元格下钻', { size: 10, fill: muted });
    return svg('heatmap', 1000, bottom + 52, '分类与月份金额热力矩阵', out, '每个单元格可按分类和月份下钻；绿色正值、珊瑚色负值，虚线框为没有记录。');
  }

  /** Lines retain x-domain gaps; null points always break the path. */
  function lines(options) {
    const o = options || {}, series = arr(o.series);
    const all = series.flatMap(s => arr(s.points));
    if (!all.length) return empty('lines', '暂无趋势数据');
    const keys = [];
    all.forEach((pt, i) => { const key = pt.x == null ? (pt.label == null ? i : pt.label) : pt.x; if (!keys.some(k => String(k) === String(key))) keys.push(key); });
    // Numeric x values use a real continuous scale, not equal category spacing.
    const numeric = keys.every(k => typeof k === 'number' && Number.isFinite(k));
    if (numeric) keys.sort((a, b) => a - b);
    else if (keys.every(k => /^\d{4}-\d{2}(?:-\d{2})?$/.test(String(k)))) {
      keys.sort((a, b) => String(a).localeCompare(String(b)));
      // A wholly absent calendar month is also a gap, even when every series
      // omitted that month rather than supplying an explicit null point.
      if (keys.every(k => /^\d{4}-(?:0[1-9]|1[0-2])$/.test(String(k))) && keys.length > 1) {
        const monthNumber = k => Number(String(k).slice(0, 4)) * 12 + Number(String(k).slice(5, 7)) - 1;
        const start = monthNumber(keys[0]), end = monthNumber(keys[keys.length - 1]);
        if (end - start <= 1200) {
          keys.length = 0;
          for (let m = start; m <= end; m++) keys.push(String(Math.floor(m / 12)).padStart(4, '0') + '-' + String(m % 12 + 1).padStart(2, '0'));
        }
      }
    }
    const target = num(typeof o.target === 'object' && o.target ? o.target.value : o.target), vals = all.map(pt => num(pt.value));
    if (target !== null) vals.push(target);
    const ex = extent(vals, true), left = 79, right = 974, top = 47 + Math.ceil(series.length / 5) * 23, bottom = top + 226, height = bottom + 65;
    const y = v => bottom - (v - ex[0]) / (ex[1] - ex[0]) * (bottom - top), low = numeric ? Math.min.apply(null, keys) : 0, high = numeric ? Math.max.apply(null, keys) : 1;
    const x = (key, i) => numeric && high !== low ? left + (key - low) / (high - low) * (right - left) : keys.length === 1 ? (left + right) / 2 : left + i / (keys.length - 1) * (right - left);
    let out = legend(series, left, 18, 5, 178) + axis(ex[0], ex[1], left, right, top, bottom);
    if (target !== null) {
      const label = typeof o.target === 'object' && o.target ? o.target.label || '目标' : '目标';
      out += line(left, y(target), right, y(target), '#b59b60', '5 5') + text(right, Math.max(top + 12, y(target) - 8), label + ' ' + fmt(target, true), { anchor: 'end', size: 11, fill: '#9b814b' });
    }
    series.forEach((s, si) => {
      const points = arr(s.points), lookup = new Map;
      points.forEach((pt, i) => lookup.set(String(pt.x == null ? (pt.label == null ? i : pt.label) : pt.x), pt));
      let path = '', open = false, previous = null;
      keys.forEach((key, ki) => {
        const pt = lookup.get(String(key)), value = pt ? num(pt.value) : null;
        if (value === null) { open = false; previous = null; return; }
        const xx = x(key, ki), yy = y(value);
        path += (open ? ' L' : 'M') + p(xx) + ' ' + p(yy); open = true;
        if (target !== null && previous && (previous.value < target && value >= target || previous.value > target && value <= target)) {
          const ratio = (target - previous.value) / (value - previous.value), crossingX = previous.x + (xx - previous.x) * ratio;
          out += '<circle cx="' + p(crossingX) + '" cy="' + p(y(target)) + '" r="5.5" fill="#fff" stroke="' + color(s.color, si) + '" stroke-width="2">' + title((s.label || s.key || '趋势') + '在此区间穿越目标线；交点按相邻点线性插值') + '</circle>';
        }
        previous = { value, x: xx };
      });
      out += '<path d="' + path + '" fill="none" stroke="' + color(s.color, si) + '" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"' + (s.dash ? ' stroke-dasharray="' + (s.dash === true ? '7 5' : s.dash) + '"' : '') + '/>';
      keys.forEach((key, ki) => {
        const pt = lookup.get(String(key)), value = pt ? num(pt.value) : null;
        if (value === null) return;
        const label = (s.label || s.key || '趋势') + ' · ' + (pt.label || key) + '：' + fmt(value), month = /^\d{4}-\d{2}/.test(String(key)) ? String(key).slice(0, 7) : null;
        out += '<g' + interactive(s, label, month) + '>' + title(label) + '<circle cx="' + p(x(key, ki)) + '" cy="' + p(y(value)) + '" r="9" fill="#fff" fill-opacity="0"/><circle cx="' + p(x(key, ki)) + '" cy="' + p(y(value)) + '" r="3.4" fill="#fff" stroke="' + color(s.color, si) + '" stroke-width="2"/></g>';
      });
    });
    keys.forEach((key, i) => {
      if (keys.length > 12 && i % Math.ceil(keys.length / 10) !== 0 && i !== keys.length - 1) return;
      const pt = all.find(pt => String(pt.x == null ? pt.label : pt.x) === String(key));
      out += text(x(key, i), bottom + 24, short(pt && pt.label != null ? pt.label : key, 10), { anchor: 'middle', size: 10, fill: muted });
    });
    out += note(left, height - 10, '空缺保持断开，不跨缺失值连线' + (target !== null ? ' · 空心圆标注目标交点（区间内线性插值）' : ''), { size: 10, fill: muted });
    return svg('lines', 1000, height, '金额趋势与目标线', out, '缺少记录的点保持断开；数值横轴按实际间隔绘制；交点为线性插值，不视为实际观测。');
  }

  /** A conserved cash-flow diagram: deficits and refunds are explicit sources,
   * income reversals explicit uses. Supplied totals do not invent category links. */
  function sankey(options) {
    const o = options || {}, sources = [], uses = [], isGraph = Array.isArray(o.nodes) && Array.isArray(o.links);
    const income = groupRows(o.income), expenses = groupRows(o.expenses), own = key => Object.prototype.hasOwnProperty.call(o, key);
    const derivedIncome = sum(income.map(g => g.value)), derivedExpense = sum(expenses.map(g => g.value)), derivedSurplus = round(derivedIncome - derivedExpense);
    let incomeTotal, expenseTotal, declaredSurplus, unknown = income.concat(expenses).filter(g => g.value === null).length;
    if (isGraph) {
      const totals = o.totals || {};
      incomeTotal = num(totals.income); expenseTotal = num(totals.net); declaredSurplus = num(totals.surplus);
      // The shared engine owns signs, balances and classifications. This is only
      // a layout projection: collapse its income relay and retain boundary nodes.
      let boundaryIndex = 0;
      arr(o.nodes).forEach(node => {
        const k = node.kind, incoming = ['income_source', 'net_refund', 'deficit'].includes(k), outgoing = ['expense', 'income_reversal', 'savings'].includes(k);
        if (!incoming && !outgoing) return;
        const nodeLinks = arr(o.links).filter(l => (incoming ? l.source : l.target) === node.id);
        const amount = sum(nodeLinks.map(l => num(l.value) !== null && l.value > 0 ? l.value : 0));
        if (!(amount > 0)) return;
        const kind = { income_source: 'income', income_reversal: 'reversal', net_refund: 'refund', expense: 'expense', savings: 'surplus', deficit: 'deficit' }[k];
        const key = String(node.id).startsWith('source:') ? String(node.id).slice(7) : String(node.id).startsWith('category:') ? String(node.id).slice(9) : kind;
        const label = String(node.label || key) + (kind === 'deficit' ? ' · 非收入' : kind === 'refund' ? ' · 退款净流入' : kind === 'reversal' ? ' · 收入冲回' : '');
        (incoming ? sources : uses).push({ key, label, value: amount, color: kind === 'surplus' ? '#91b8a0' : kind === 'deficit' ? negative : color(node.color, boundaryIndex++), kind, nodeId: node.id });
      });
    } else {
      incomeTotal = own('incomeTotal') ? num(o.incomeTotal) : income.some(g => g.value === null) ? null : derivedIncome;
      expenseTotal = own('expenseTotal') ? num(o.expenseTotal) : expenses.some(g => g.value === null) ? null : derivedExpense;
      declaredSurplus = own('surplus') ? num(o.surplus) : incomeTotal === null || expenseTotal === null ? null : round(incomeTotal - expenseTotal);
      income.forEach(g => { if (g.value > 0) sources.push({ ...g, kind: 'income' }); else if (g.value < 0) uses.push({ ...g, value: -g.value, label: g.label + ' · 收入冲回', kind: 'reversal' }); });
      expenses.forEach(g => { if (g.value > 0) uses.push({ ...g, kind: 'expense' }); else if (g.value < 0) sources.push({ ...g, value: -g.value, label: g.label + ' · 退款净流入', kind: 'refund' }); });
      if (derivedSurplus > 0) uses.push({ key: 'surplus', label: '结余', value: derivedSurplus, color: '#91b8a0', kind: 'surplus' });
      else if (derivedSurplus < 0) sources.push({ key: 'deficit', label: '资金缺口 · 非收入', value: -derivedSurplus, color: negative, kind: 'deficit' });
    }
    const header = text(20, 17, '收入来源', { fill: muted, size: 11 }) + text(20, 38, fmt(incomeTotal), { size: 20, weight: 600 }) + text(494, 17, '现金分配', { anchor: 'middle', fill: muted, size: 11 }) + text(494, 38, '结余 ' + fmt(declaredSurplus), { anchor: 'middle', size: 17, weight: 600 }) + text(978, 17, '净支出', { anchor: 'end', fill: muted, size: 11 }) + text(978, 38, fmt(expenseTotal), { anchor: 'end', size: 20, weight: 600 });
    const unavailable = incomeTotal === null || expenseTotal === null || declaredSurplus === null;
    if (unavailable) {
      const known = isGraph ? o.totals && o.totals.known || {} : { income: derivedIncome, net: derivedExpense };
      return svg('sankey', 1000, 285, '现金流金额不完整', header + rect(20, 72, 960, 151, '#f5f8f2', ' rx="9"') + text(500, 137, '部分金额尚无法折算，不绘制不完整的资金流向', { anchor: 'middle', size: 14, fill: muted }) + text(500, 166, '已知项：收入 ' + fmt(known.income) + ' · 净支出 ' + fmt(known.net), { anchor: 'middle', size: 11, fill: muted }) + text(20, 255, '— 表示总额不可用；已知项仅供参考，不视为完整收入、支出或结余。', { size: 10, fill: muted }));
    }
    const total = sum(sources.map(g => g.value));
    if (!(total > 0)) return empty('sankey', '暂无可展示的现金流');
    const maxRows = Math.max(sources.length, uses.length), plotH = Math.max(300, maxRows * 40), height = plotH + 157, top = 61, gap = 20, scale = (plotH - Math.max(0, maxRows - 1) * gap) / total;
    const barH = total * scale, middleX = 487, middleW = 14, middleY = top + (plotH - barH) / 2;
    const ribbon = (x1, y1, x2, y2, h, fill, dashed) => '<path d="M' + p(x1) + ' ' + p(y1) + ' C' + p((x1 + x2) / 2) + ' ' + p(y1) + ' ' + p((x1 + x2) / 2) + ' ' + p(y2) + ' ' + p(x2) + ' ' + p(y2) + ' L' + p(x2) + ' ' + p(y2 + h) + ' C' + p((x1 + x2) / 2) + ' ' + p(y2 + h) + ' ' + p((x1 + x2) / 2) + ' ' + p(y1 + h) + ' ' + p(x1) + ' ' + p(y1 + h) + ' Z" fill="' + fill + '" fill-opacity=".2"' + (dashed ? ' stroke="' + fill + '" stroke-width="1" stroke-dasharray="4 4"' : '') + '/>';
    let out = header;
    function drawSide(items, isSource) {
      let sy = top + (plotH - (total * scale + Math.max(0, items.length - 1) * gap)) / 2, centerOffset = 0;
      items.forEach(g => {
        const h = g.value * scale, centerY = middleY + centerOffset, x = isSource ? 207 : 772, labelX = isSource ? 194 : 799, label = g.label + '：' + fmt(g.value), isAdjustment = ['deficit', 'refund', 'reversal'].includes(g.kind);
        out += '<g' + interactive(g, label) + ' data-ws-drill-kind="' + (g.kind === 'reversal' ? 'income' : g.kind) + '"' + (g.nodeId == null ? '' : ' data-ws-node-id="' + esc(g.nodeId) + '"') + '>' + title(label + (g.kind === 'deficit' ? '，用于解释支出超过收入，不作为现金收入' : '')) + (isSource ? ribbon(x + 12, sy, middleX, centerY, h, g.color, isAdjustment) : ribbon(middleX + middleW, centerY, x, sy, h, g.color, isAdjustment)) + rect(x, sy, 12, Math.max(.6, h), g.color, ' rx="2"') + text(labelX, sy + h / 2 - 3, short(g.label, isSource ? 16 : 17), { anchor: isSource ? 'end' : 'start', size: 11 }) + text(labelX, sy + h / 2 + 14, fmt(g.value) + ' · ' + pct(g.value, total), { anchor: isSource ? 'end' : 'start', size: 10, fill: muted }) + '</g>';
        sy += h + gap; centerOffset += h;
      });
    }
    drawSide(sources, true); drawSide(uses, false);
    out += rect(middleX, middleY, middleW, barH, positive, ' rx="3"');
    const mismatched = !isGraph && (Math.abs(derivedIncome - incomeTotal) > .015 || Math.abs(derivedExpense - expenseTotal) > .015 || Math.abs(derivedSurplus - declaredSurplus) > .015);
    const graphPartial = isGraph && o.complete === false;
    out += staticMode ? '' : line(20, plotH + 85, 980, plotH + 85) + text(20, plotH + 106, '流带按金额比例 · 占比以图中总流入（含退款／资金缺口）为分母', { size: 10, fill: muted }) + text(20, plotH + 124, '虚线为退款、收入冲回或资金缺口；资金缺口不是收入', { size: 10, fill: muted }) + text(20, plotH + 142, graphPartial ? '所选范围含无记录月份；图中仅呈现已有记录的现金流，不代表完整周期。' : mismatched ? '顶部为传入总额；流向仅对应已展开分类，不补造未识别的资金连带。' : unknown ? '存在 ' + unknown + ' 项未知金额；图中仅呈现已知金额，不将缺失值计为零。' : '收入 − 净支出 = 结余；负结余以资金缺口单列，不伪装成收入。', { size: 10, fill: mismatched ? '#ad7655' : muted });
    return svg('sankey', 1000, height, '现金流来源与去向桑基图', out, '有符号分类金额转换为明确方向的流入和流出。负支出为退款流入、负收入为冲回流出、赤字为非收入资金缺口。流带宽度保持金额比例。');
  }


  /* ---------- Compact print charts（研报 2–3 列图组用）----------
   * 尺寸默认 340×210（三列）；两列时传 width: 480。字体 11–12，适合 A4 小图。
   * 共同约定：null = 空缺（不画、不当 0）；数值由引擎算好，这里只排版。 */
  const cInk = '#282c33', cMuted = '#697386', cGrid = '#edf0f5';
  const ym = x => { const s = String(x == null ? '' : x); const m = s.match(/^(\d{4})-(\d{2})/); return m ? m[1].slice(2) + '.' + m[2] : s; };
  const cfmt = (v, f) => num(v) === null ? '—' : f === 'pct' ? Math.round(v) + '%' : f === 'x' ? (Math.round(v * 10) / 10) + '×' : Math.abs(v) >= 1e4 ? fmt(v, true) : fmt(Math.round(v));
  function niceStep(span, n) { const raw = span / n, mag = Math.pow(10, Math.floor(Math.log10(raw))), f = raw / mag; return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * mag; }
  /* 整数刻度：返回 [lo, hi, step]，包含 0 */
  function cExtent(values, zero) {
    const clean = values.filter(v => num(v) !== null); if (zero !== false) clean.push(0);
    let lo = clean.length ? Math.min.apply(null, clean) : 0, hi = clean.length ? Math.max.apply(null, clean) : 1;
    if (lo === hi) { hi = lo === 0 ? 1 : hi + Math.abs(hi) * .2; lo = lo === 0 ? 0 : lo - Math.abs(lo) * .2; }
    const step = niceStep(hi - lo, 4); return [Math.floor(lo / step + 1e-9) * step, Math.ceil(hi / step - 1e-9) * step, step];
  }
  function cAxis(lo, hi, L, R, T, B, f, step) {
    let out = ''; const n = Math.max(1, Math.round((hi - lo) / (step || (hi - lo) / 3)));
    for (let i = 0; i <= n; i++) { const v = lo + (hi - lo) * i / n, yy = B - (B - T) * i / n; out += line(L, yy, R, yy, cGrid) + text(L - 5, yy + 4, cfmt(Math.abs(v) < 1e-9 ? 0 : v, f), { anchor: 'end', size: 10, fill: cMuted }); }
    return out;
  }
  function cLegend(items, x, y, width) {
    let out = '', xx = x, yy = y;
    items.forEach((s, i) => {
      const w = 18 + Array.from(String(s.label)).reduce((a, ch) => a + (ch.charCodeAt(0) > 255 ? 11 : 6.2), 0) + 10;
      if (xx + w > x + width && xx > x) { xx = x; yy += 15; }
      out += (s.dash ? line(xx, yy - 4, xx + 12, yy - 4, color(s.color, i), '3 2').replace('/>', ' stroke-width="2"/>') : rect(xx, yy - 8, 9, 9, color(s.color, i), ' rx="2"')) + text(xx + 15, yy, s.label, { size: 11, fill: cMuted });
      xx += w;
    });
    return { svg: out, height: yy - y + 15 };
  }
  function legendHeight(items, width) { return items.length ? cLegend(items, 0, 0, width).height : 0; }
  function every(n, step, chars) { const need = chars * 6.4 + 6; return Math.max(1, Math.ceil(need / Math.max(1, step))); }

  /** 竖柱：单系列、分组或堆叠，可叠一条折线（同轴）。o: {labels, series:[{label,color,values}], stacked, overlay:{label,color,values,dash}, format, width, height, valueLabels, highlight:[index]} */
  function bars(o) {
    o = o || {}; const W = o.width || 340, H = o.height || 210, labels = arr(o.labels), series = arr(o.series).map((s, i) => ({ ...s, color: color(s.color, i) }));
    if (!labels.length || !series.length) return empty('bars', '暂无数据');
    const leg = (series.length > 1 || o.overlay) && o.legend !== false ? [...series, ...(o.overlay ? [{ ...o.overlay, dash: true, color: o.overlay.color || '#47645a' }] : [])] : [];
    const T = 10 + legendHeight(leg, W - 10), B = H - 22, L = 44, R = W - 8;
    const vals = []; labels.forEach((_, i) => { if (o.stacked) { let pos = 0, neg = 0; series.forEach(s => { const v = num(arr(s.values)[i]); if (v !== null) { if (v >= 0) pos += v; else neg += v; } }); vals.push(pos, neg); } else series.forEach(s => vals.push(num(arr(s.values)[i]))); if (o.overlay) vals.push(num(arr(o.overlay.values)[i])); });
    const ex = cExtent(vals), y = v => B - (v - ex[0]) / (ex[1] - ex[0]) * (B - T), step = (R - L) / labels.length;
    let out = leg.length ? cLegend(leg, 8, 12, W - 16).svg : '';
    out += cAxis(ex[0], ex[1], L, R, T, B, o.format, ex[2]) + line(L, y(0), R, y(0), '#b9c2cf');
    const k = every(labels.length, step, Math.max(...labels.map(l => Array.from(ym(l)).length)));
    labels.forEach((lab, i) => {
      const cx = L + step * (i + .5), hl = arr(o.highlight).includes(i);
      if (o.stacked) {
        let pos = 0, neg = 0; const bw = Math.min(26, step * .66);
        series.forEach(s => { const v = num(arr(s.values)[i]); if (v === null || v === 0) return; const a = v >= 0 ? pos : neg, b = a + v; if (v >= 0) pos = b; else neg = b; out += rect(cx - bw / 2, Math.min(y(a), y(b)), bw, Math.max(.6, Math.abs(y(a) - y(b))), s.color, ' rx="1.5"'); });
        if (o.valueLabels) out += text(cx, y(pos) - 4, cfmt(pos, o.format), { anchor: 'middle', size: 9.5, fill: cInk });
      } else {
        const gw = Math.min(30, step * .74), bw = gw / series.length;
        series.forEach((s, j) => { const v = num(arr(s.values)[i]); if (v === null) return; const x0 = cx - gw / 2 + j * bw; out += rect(x0 + .5, Math.min(y(0), y(v)), Math.max(1, bw - 1), Math.max(.6, Math.abs(y(0) - y(v))), hl && series.length === 1 ? (s.highlightColor || '#b45349') : s.color, ' rx="1.5"'); if (o.valueLabels && series.length === 1) out += text(cx, v >= 0 ? y(v) - 4 : y(v) + 11, cfmt(v, o.format), { anchor: 'middle', size: 9.5, fill: cInk }); });
      }
      if (i % k === 0 || i === labels.length - 1 && labels.length <= 8) out += text(cx, B + 15, ym(lab), { anchor: 'middle', size: 10, fill: cMuted });
    });
    if (o.overlay) {
      let d = '', pen = false; labels.forEach((_, i) => { const v = num(arr(o.overlay.values)[i]); if (v === null) { pen = false; return; } const cx = L + step * (i + .5); d += (pen ? 'L' : 'M') + p(cx) + ' ' + p(y(v)); pen = true; });
      out += '<path d="' + d + '" fill="none" stroke="' + (o.overlay.color || '#47645a') + '" stroke-width="2"' + (o.overlay.dash ? ' stroke-dasharray="4 3"' : '') + '/>';
    }
    return svg('bars', W, H, o.title || '柱状图', out);
  }

  /** 折线：多系列，points 的 x 可为月份或日期，按并集排序；dash 画虚线；area 填充；target 画目标线。o: {series:[{label,color,points:[{x,value}],dash,area}], target:{value,label}, format, width, height, endLabels} */
  function trend(o) {
    o = o || {}; const W = o.width || 340, H = o.height || 210, series = arr(o.series).map((s, i) => ({ ...s, color: color(s.color, i) }));
    const xs = [...new Set(series.flatMap(s => arr(s.points).map(pt => String(pt.x))))].sort();
    if (!xs.length) return empty('trend', '暂无趋势数据');
    const leg = series.length > 1 && o.legend !== false ? series : [];
    const T = 12 + legendHeight(leg, W - 10), B = H - 22, L = 44, R = W - (o.endLabels ? 40 : 10);
    const vals = series.flatMap(s => arr(s.points).map(pt => num(pt.value))); if (o.target) vals.push(num(o.target.value));
    const ex = cExtent(vals, o.zero !== false), y = v => B - (v - ex[0]) / (ex[1] - ex[0]) * (B - T);
    const x = key => xs.length === 1 ? (L + R) / 2 : L + (R - L) * xs.indexOf(String(key)) / (xs.length - 1);
    let out = leg.length ? cLegend(leg, 8, 12, W - 16).svg : '';
    out += cAxis(ex[0], ex[1], L, R, T, B, o.format, ex[2]);
    if (ex[0] < 0) out += line(L, y(0), R, y(0), '#b9c2cf');
    if (o.target && num(o.target.value) !== null) out += line(L, y(o.target.value), R, y(o.target.value), '#b59b60', '5 4') + text(R, y(o.target.value) - 5, (o.target.label || '目标 ' + cfmt(o.target.value, o.format)), { anchor: 'end', size: 10, fill: '#9b814b' });
    series.forEach(s => {
      const pts = arr(s.points).slice().sort((a, b) => String(a.x).localeCompare(String(b.x)));
      let d = '', pen = false, first = null, last = null;
      pts.forEach(pt => { const v = num(pt.value); if (v === null) { pen = false; return; } d += (pen ? 'L' : 'M') + p(x(pt.x)) + ' ' + p(y(v)); pen = true; if (!first) first = pt; last = pt; });
      if (s.area && first) out += '<path d="' + d + 'L' + p(x(last.x)) + ' ' + p(y(Math.max(ex[0], 0))) + 'L' + p(x(first.x)) + ' ' + p(y(Math.max(ex[0], 0))) + 'Z" fill="' + s.color + '" fill-opacity=".10"/>';
      out += '<path d="' + d + '" fill="none" stroke="' + s.color + '" stroke-width="' + (s.width || 2) + '" stroke-linejoin="round"' + (s.dash ? ' stroke-dasharray="' + (typeof s.dash === 'string' ? s.dash : '5 4') + '"' : '') + '/>';
      if (pts.length <= 14) pts.forEach(pt => { if (num(pt.value) !== null) out += '<circle cx="' + p(x(pt.x)) + '" cy="' + p(y(pt.value)) + '" r="2.2" fill="#fff" stroke="' + s.color + '" stroke-width="1.5"/>'; });
      if (o.endLabels && last) out += text(x(last.x) + 4, y(last.value) + 4, cfmt(last.value, o.format), { size: 10, fill: s.color, weight: 600 });
    });
    const k = every(xs.length, (R - L) / Math.max(1, xs.length - 1), 5);
    xs.forEach((key, i) => { if (i % k === 0 || i === xs.length - 1 && (xs.length - 1) % k > k / 2) out += text(x(key), B + 15, ym(key), { anchor: 'middle', size: 10, fill: cMuted }); });
    return svg('trend', W, H, o.title || '趋势', out);
  }

  /** 横向排名条：items [{label, value, color, sub}]，按传入顺序；value 标在条尾。o: {format, width, max, rowHeight} */
  function hbars(items, o) {
    o = o || {}; const rows = arr(items).filter(g => num(g.value) !== null).slice(0, o.max || 8);
    if (!rows.length) return empty('hbars', '暂无数据');
    const W = o.width || 340, rh = o.rowHeight || 24, H = o.height || rows.length * rh + 12, labelW = o.labelWidth || 104, L = labelW + 6, R = W - 52;
    const top = Math.max(...rows.map(g => Math.abs(g.value))) || 1;
    let out = '';
    rows.forEach((g, i) => {
      const yy = 6 + i * rh, w = Math.abs(g.value) / top * (R - L), c = color(g.color, o.single ? 0 : i);
      out += text(labelW, yy + rh / 2 + 4, fit(g.label, labelW, 11), { anchor: 'end', size: 11, fill: cInk });
      out += rect(L, yy + 4, R - L, rh - 9, '#f3f5f9', ' rx="3"') + rect(L, yy + 4, Math.max(1.5, w), rh - 9, g.value < 0 ? negative : c, ' rx="3"');
      out += text(L + w + 4, yy + rh / 2 + 4, cfmt(g.value, o.format) + (g.sub ? ' · ' + g.sub : ''), { size: 10, fill: cMuted });
    });
    return svg('hbars', W, H, o.title || '排名', out);
  }

  /** 小环图：items [{label,value,color}]，只画正值；超过 max 项合并成「其他」。图例在右侧带占比。o: {center, sub, width, height, max} */
  function ring(items, o) {
    o = o || {}; let rows = groupRows(items).filter(g => g.value !== null && g.value > 0).sort((a, b) => b.value - a.value);
    if (!rows.length) return empty('ring', '暂无构成');
    const max = o.max || 6; if (rows.length > max) { const rest = rows.slice(max - 1); rows = rows.slice(0, max - 1).concat([{ key: 'rest', label: o.restLabel || '其余', value: sum(rest.map(g => g.value)), color: '#c3cad6' }]); }
    const W = o.width || 340, H = o.height || 210, cx = 82, cy = H / 2, r = Math.min(74, H / 2 - 12), inner = r * .62, total = sum(rows.map(g => g.value));
    let out = '', a0 = -Math.PI / 2;
    rows.forEach((g, i) => {
      const frac = g.value / total, a1 = a0 + frac * Math.PI * 2, c = g.color || color(null, i);
      if (frac >= .9999) out += '<circle cx="' + cx + '" cy="' + p(cy) + '" r="' + p((r + inner) / 2) + '" fill="none" stroke="' + c + '" stroke-width="' + p(r - inner) + '"/>';
      else { const large = a1 - a0 > Math.PI ? 1 : 0, P = (rad, a) => p(cx + rad * Math.cos(a)) + ' ' + p(cy + rad * Math.sin(a)); out += '<path d="M' + P(r, a0) + ' A' + r + ' ' + r + ' 0 ' + large + ' 1 ' + P(r, a1) + ' L' + P(inner, a1) + ' A' + p(inner) + ' ' + p(inner) + ' 0 ' + large + ' 0 ' + P(inner, a0) + ' Z" fill="' + c + '" stroke="#fff" stroke-width="1.5"/>'; }
      a0 = a1;
    });
    out += text(cx, cy + (o.sub ? 0 : 5), o.center == null ? cfmt(total) : o.center, { anchor: 'middle', size: 15, weight: 650, fill: cInk });
    if (o.sub) out += text(cx, cy + 16, o.sub, { anchor: 'middle', size: 10, fill: cMuted });
    const lx = 176, rowH = Math.min(26, (H - 16) / rows.length), ly = cy - rows.length * rowH / 2 + rowH / 2;
    rows.forEach((g, i) => { const yy = ly + i * rowH; out += rect(lx, yy - 8, 9, 9, g.color || color(null, i), ' rx="2"') + text(lx + 14, yy, short(g.label, 7), { size: 11, fill: cInk }) + text(W - 6, yy, (g.value / total * 100).toFixed(g.value / total < .1 ? 1 : 0) + '%', { anchor: 'end', size: 11, weight: 600, fill: cInk }); });
    return svg('ring', W, H, o.title || '构成', out);
  }

  /** 小热力：rows [{label, values}] × months；每行独立色阶（深色 = 该行自己的高月份），格内写简写金额。o: {months, rows, width, color} */
  function tiles(o) {
    o = o || {}; const months = arr(o.months), rows = arr(o.rows);
    if (!months.length || !rows.length) return empty('tiles', '暂无数据');
    const W = o.width || 340, labelW = o.labelWidth || 62, rh = o.rowHeight || 22, H = 22 + rows.length * rh + 4, cw = (W - labelW - 4) / months.length;
    let out = '';
    const k = every(months.length, cw, 5);
    months.forEach((m, i) => { if (i % k === 0) out += text(labelW + cw * (i + .5), 13, ym(m), { anchor: 'middle', size: 9.5, fill: cMuted }); });
    rows.forEach((r, ri) => {
      const yy = 20 + ri * rh, vals = arr(r.values).map(num), mx = Math.max(1, ...vals.filter(v => v !== null).map(Math.abs)), c = r.color || o.color || positive;
      out += text(labelW - 5, yy + rh / 2 + 4, short(r.label, Math.floor(labelW / 11)), { anchor: 'end', size: 10.5, fill: cInk });
      months.forEach((_, i) => {
        const v = vals[i]; const x0 = labelW + cw * i + 1;
        if (v === null) { out += rect(x0, yy + 1, cw - 2, rh - 2, '#f7f8fa', ' rx="2"'); return; }
        const t = Math.sqrt(Math.abs(v) / mx), fill = v < 0 ? negative : c, op = v === 0 ? .04 : .12 + t * .8;
        out += rect(x0, yy + 1, cw - 2, rh - 2, fill, ' rx="2" fill-opacity="' + p(op) + '"');
        if (cw >= 22 && v !== 0) out += text(x0 + (cw - 2) / 2, yy + rh / 2 + 3.5, cfmt(v), { anchor: 'middle', size: cw >= 30 ? 9 : 8, fill: op > .55 ? '#fff' : cInk });
      });
    });
    return svg('tiles', W, H, o.title || '热力', out);
  }

  /** 小瀑布：items [{label, value}] 有符号变化，末尾自动加合计柱。o: {width, height, totalLabel} */
  function bridge(items, o) {
    o = o || {}; const rows = arr(items).map(g => ({ label: g.label, value: num(g.value), color: g.color }));
    if (!rows.length) return empty('bridge', '暂无变化');
    const W = o.width || 340, H = o.height || 210, T = 16, B = H - 24, L = 44, R = W - 8; let run = 0; const steps = rows.map(g => { const s = run; run += g.value || 0; return { ...g, start: s, end: run }; });
    const total = o.total === false ? null : run, all = steps.flatMap(s => [s.start, s.end]).concat(total === null ? [] : [total]);
    const ex = cExtent(all), y = v => B - (v - ex[0]) / (ex[1] - ex[0]) * (B - T), n = steps.length + (total === null ? 0 : 1), step = (R - L) / n, bw = Math.min(34, step * .6);
    let out = cAxis(ex[0], ex[1], L, R, T, B, null, ex[2]) + line(L, y(0), R, y(0), '#b9c2cf');
    steps.forEach((s, i) => {
      const cx = L + step * (i + .5);
      if (i) out += line(cx - step + bw / 2, y(s.start), cx - bw / 2, y(s.start), '#b9c2cf', '2 2');
      if (s.value !== null) out += rect(cx - bw / 2, Math.min(y(s.start), y(s.end)), bw, Math.max(1, Math.abs(y(s.start) - y(s.end))), s.color || (s.value >= 0 ? positive : negative), ' rx="2"') + text(cx, Math.min(y(s.start), y(s.end)) - 4, (s.value > 0 ? '+' : '') + cfmt(s.value), { anchor: 'middle', size: 9.5, fill: cInk });
      out += text(cx, B + 15, short(s.label, Math.max(3, Math.floor(step / 10.5))), { anchor: 'middle', size: 10, fill: cMuted });
    });
    if (total !== null) { const cx = L + step * (n - .5); out += rect(cx - bw / 2, Math.min(y(0), y(total)), bw, Math.max(1, Math.abs(y(0) - y(total))), '#47645a', ' rx="2"') + text(cx, Math.min(y(0), y(total)) - 4, (total > 0 ? '+' : '') + cfmt(total), { anchor: 'middle', size: 9.5, weight: 600, fill: cInk }) + text(cx, B + 15, o.totalLabel || '合计', { anchor: 'middle', size: 10, fill: cMuted }); }
    return svg('bridge', W, H, o.title || '变化拆解', out);
  }

  /** 进度条组：items [{label, value, max, color, text}]，text 写在条右侧。o: {width, rowHeight} */
  function meter(items, o) {
    o = o || {}; const rows = arr(items); if (!rows.length) return empty('meter', '暂无数据');
    const W = o.width || 340, rh = o.rowHeight || 40, H = rows.length * rh + 6;
    let out = '';
    rows.forEach((g, i) => {
      const yy = 4 + i * rh, frac = Math.max(0, Math.min(1, (num(g.value) || 0) / (num(g.max) || 1)));
      out += text(0, yy + 12, g.label, { size: 11, fill: cInk }) + text(W, yy + 12, g.text == null ? Math.round(frac * 100) + '%' : g.text, { anchor: 'end', size: 11, weight: 600, fill: cInk });
      out += rect(0, yy + 19, W, 9, '#eef1f6', ' rx="4.5"') + rect(0, yy + 19, Math.max(2, W * frac), 9, color(g.color, i), ' rx="4.5"');
      if (g.mark != null) { const mx = W * Math.max(0, Math.min(1, g.mark / (g.max || 1))); out += line(mx, yy + 16, mx, yy + 31, cInk); }
    });
    return svg('meter', W, H, o.title || '进度', out);
  }

  return Object.freeze({ sankey, stackedMonths, donut, treemap, waterfall, heatmap, lines, bars, trend, hbars, ring, tiles, bridge, meter, setStatic, escape: esc, format: fmt, palette });
});
