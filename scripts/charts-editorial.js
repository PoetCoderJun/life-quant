'use strict';

/**
 * charts-editorial.js — 高密度私人财富投研专刊 SVG 图表参考引擎（零外部依赖）
 * 为 A4 打印 3 列（~225px）、2 列（~335px）及通栏（~685px）高密网格设计。
 * 视觉体系：深林绿 (#14453D) · 暖陶土红 (#C25638) · 哑光铜金 (#B88A3E) · 暖米白纸底 (#FAF8F4)。
 * 特色能力：直接事件标注（annotations）、票面双侧蝴蝶图（butterflyBuckets）、
 *           多因素龙卷风敏感度图（divergingHbars）、防重叠 Sankey（sankeyFlow）、
 *           双行紧凑环图图例（donutChart）、本金堆叠（capitalStack）与瀑布桥（waterfallBridge）。
 */

const COLORS = Object.freeze({
  ink: '#161B1A',
  body: '#3D4745',
  muted: '#757E7B',
  grid: '#E7E0D5',
  gridStrong: '#CFC6B8',
  paper: '#FAF8F4',
  white: '#FFFFFF',
  pine: '#14453D',
  pineMid: '#24665B',
  sage: '#5C8D76',
  sageSoft: '#DCEAE3',
  terra: '#C25638',
  terraSoft: '#F6E2DC',
  gold: '#B88A3E',
  goldSoft: '#F5EBD6',
  petrol: '#3E6B89',
  plum: '#6F5B8E',
  taupe: '#9A9488',
  stone: '#C6BEB1',
});

const PALETTE = Object.freeze([
  COLORS.pine,
  COLORS.terra,
  COLORS.gold,
  COLORS.petrol,
  COLORS.plum,
  COLORS.sage,
  COLORS.taupe,
  COLORS.stone,
]);

const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
}[c]));

const p = v => (Number.isFinite(v) ? Math.round(v * 100) / 100 : 0);

function textPx(str, size = 8.5) {
  let w = 0;
  for (const ch of String(str || '')) {
    w += /[\u2E80-\uFFFF]/.test(ch) ? size : size * 0.56;
  }
  return w;
}

function fmtMoney(v, compact = true) {
  if (typeof v !== 'number' || !Number.isFinite(v)) return '—';
  const a = Math.abs(v), sign = v < 0 ? '−' : '';
  if (compact && a >= 1e8) return sign + (a / 1e8).toFixed(2).replace(/\.?0+$/, '') + '亿';
  if (compact && a >= 1e4) {
    const dec = a >= 1e6 ? 0 : a >= 1e5 ? 1 : 2;
    const raw = (a / 1e4).toFixed(dec);
    return sign + (dec > 0 ? raw.replace(/\.?0+$/, '') : raw) + '万';
  }
  return sign + Math.round(a).toLocaleString('en-US');
}

function fmtPct(v, d = 1) {
  if (typeof v !== 'number' || !Number.isFinite(v)) return '—';
  return v.toFixed(d).replace(/\.0$/, '') + '%';
}

function shortMonth(m) {
  if (/^\d{4}-\d{2}$/.test(m)) return m.slice(2, 4) + '.' + m.slice(5, 7);
  return m;
}

function pickTicks(len, maxTicks) {
  if (len <= maxTicks) return Array.from({ length: len }, (_, i) => i);
  const stride = Math.ceil((len - 1) / (maxTicks - 1));
  const out = [];
  for (let i = 0; i < len; i += stride) out.push(i);
  const last = out[out.length - 1];
  if (last !== len - 1) {
    if (len - 1 - last < stride * 0.55) out[out.length - 1] = len - 1;
    else out.push(len - 1);
  }
  return out;
}

function wrapSvg(w, h, inner, cls = '') {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="100%" class="ed-svg ${cls}" style="display:block;height:auto;overflow:visible;font-variant-numeric:tabular-nums;">${inner}</svg>`;
}

function niceExtent(values, includeZero = true, padTop = 0.16) {
  const clean = values.filter(v => typeof v === 'number' && Number.isFinite(v));
  if (includeZero) clean.push(0);
  if (!clean.length) return [0, 1];
  let lo = Math.min(...clean), hi = Math.max(...clean);
  if (lo === hi) hi = lo === 0 ? 1 : lo * 1.2;
  const span = hi - lo;
  return [lo < 0 ? lo - span * 0.14 : lo, hi > 0 ? hi + span * padTop : hi];
}

function drawGridY(lo, hi, left, right, top, bottom, ticks = 3, formatter = fmtMoney, fontSize = 8.0) {
  let out = '';
  for (let i = 0; i <= ticks; i++) {
    const v = lo + (hi - lo) * i / ticks;
    const y = bottom - (bottom - top) * i / ticks;
    const isZero = Math.abs(v) < (hi - lo) * 0.001;
    out += `<line x1="${p(left)}" y1="${p(y)}" x2="${p(right)}" y2="${p(y)}" stroke="${isZero ? COLORS.gridStrong : COLORS.grid}" stroke-width="${isZero ? 0.9 : 0.65}"${isZero ? '' : ' stroke-dasharray="2 2"'}/>`;
    out += `<text x="${p(left - 5)}" y="${p(y + 3)}" text-anchor="end" font-size="${fontSize}" fill="${COLORS.muted}">${esc(formatter(v))}</text>`;
  }
  return out;
}

function drawLegend(items, left, right, yStart = 10, fontSize = 7.6) {
  let lx = left, ly = yStart, out = '', rows = 1;
  items.forEach(item => {
    const itemW = (item.type === 'line' ? 14 : 10) + textPx(item.label, fontSize) + 9;
    if (lx > left && lx + itemW > right + 4) {
      lx = left;
      ly += 11.5;
      rows++;
    }
    if (item.type === 'line') {
      out += `<line x1="${p(lx)}" y1="${p(ly - 2.5)}" x2="${p(lx + 11)}" y2="${p(ly - 2.5)}" stroke="${item.color}" stroke-width="1.8"${item.dash ? ' stroke-dasharray="3.5 2"' : ''}/>`;
      out += `<text x="${p(lx + 14)}" y="${p(ly)}" font-size="${fontSize}" fill="${COLORS.body}">${esc(item.label)}</text>`;
    } else {
      out += `<rect x="${p(lx)}" y="${p(ly - 6.5)}" width="7" height="7" rx="1.2" fill="${item.color}"/>`;
      out += `<text x="${p(lx + 10)}" y="${p(ly)}" font-size="${fontSize}" fill="${COLORS.body}">${esc(item.label)}</text>`;
    }
    lx += itemW;
  });
  return { svg: out, rows };
}

/** 1. 柱状 + 均线 + 直接事件标注 */
function comboBars({ labels, bars, barColors, line, barLabel = '月净消费', peakLabel = '尖峰', lineLabel = '3月均线', lineColor = COLORS.gold, annotations = [], width = 225, height = 148, yFmt = fmtMoney, maxTicks = 5 }) {
  const left = 36, right = width - 8, bottom = height - 20;
  const allVals = [...bars, ...(line || [])].filter(v => v != null);
  const [lo, hi] = niceExtent(allVals, true, annotations.length ? 0.28 : 0.16);
  const legItems = [{ type: 'box', color: COLORS.pine, label: barLabel }];
  if (barColors && barColors.some(c => c === COLORS.terra)) legItems.push({ type: 'box', color: COLORS.terra, label: peakLabel });
  if (line) legItems.push({ type: 'line', color: lineColor, dash: true, label: lineLabel });
  const leg = drawLegend(legItems, left, right, 10, 7.6);
  const plotTop = 16 + leg.rows * 11;
  const y = v => bottom - (v - lo) / (hi - lo) * (bottom - plotTop);
  const step = (right - left) / labels.length;
  const bw = Math.min(14, step * 0.65);

  let out = leg.svg + drawGridY(lo, hi, left, right, plotTop, bottom, 3, yFmt, 7.8);
  const tickSet = new Set(pickTicks(labels.length, maxTicks));

  labels.forEach((lab, i) => {
    const v = bars[i], cx = left + step * (i + 0.5);
    if (v != null) {
      const y0 = y(0), yv = y(v);
      out += `<rect x="${p(cx - bw / 2)}" y="${p(Math.min(y0, yv))}" width="${p(bw)}" height="${p(Math.max(1, Math.abs(y0 - yv)))}" fill="${(barColors && barColors[i]) || COLORS.pine}" rx="1"/>`;
    }
    if (tickSet.has(i)) out += `<text x="${p(cx)}" y="${p(bottom + 12)}" text-anchor="middle" font-size="7.6" fill="${COLORS.muted}">${esc(shortMonth(lab))}</text>`;
  });

  if (line && line.length) {
    let d = '';
    line.forEach((v, i) => { if (v != null) d += (d ? ' L' : 'M') + `${p(left + step * (i + 0.5))} ${p(y(v))}`; });
    if (d) out += `<path d="${d}" fill="none" stroke="${lineColor}" stroke-width="1.6" stroke-dasharray="3.5 2" stroke-linejoin="round"/>`;
  }

  annotations.forEach(a => {
    const cx = left + step * (a.index + 0.5), vy = y(bars[a.index]);
    const tx = cx + (a.dx || 0), ty = vy + (a.dy || -11);
    out += `<line x1="${p(cx)}" y1="${p(vy - 1.5)}" x2="${p(tx)}" y2="${p(ty + 2.5)}" stroke="${a.color || COLORS.terra}" stroke-width="0.75"/>`;
    out += `<text x="${p(tx)}" y="${p(ty)}" text-anchor="${a.anchor || 'middle'}" font-size="7.2" font-weight="650" fill="${a.color || COLORS.terra}">${esc(a.text)}</text>`;
  });

  return wrapSvg(width, height, out);
}

/** 2. 单系列 / 分组 / 堆叠竖柱（支持叠加折线与直接标注） */
function multiBars({ labels, series, stacked = false, overlay = null, width = 225, height = 148, yFmt = fmtMoney, valueLabels = false, annotations = [], maxTicks = null, hideLegend = false, leftPad = 36 }) {
  const left = leftPad, right = width - 8, bottom = height - 20;
  const legItems = hideLegend ? [] : series.map((s, si) => ({ type: 'box', color: s.color || PALETTE[si % PALETTE.length], label: s.label }));
  if (!hideLegend && overlay) legItems.push({ type: 'line', color: overlay.color || COLORS.gold, dash: overlay.dash, label: overlay.label });
  const leg = legItems.length ? drawLegend(legItems, left, right, 10, 7.6) : { svg: '', rows: 0 };
  const top = leg.rows ? 16 + leg.rows * 11 : 14;

  const vals = [];
  if (stacked) {
    labels.forEach((_, i) => {
      let pos = 0, neg = 0;
      series.forEach(s => { const v = s.values[i]; if (v != null) { if (v >= 0) pos += v; else neg += v; } });
      vals.push(pos, neg);
    });
  } else {
    series.forEach(s => s.values.forEach(v => { if (v != null) vals.push(v); }));
  }
  if (overlay) overlay.values.forEach(v => { if (v != null) vals.push(v); });
  const [lo, hi] = niceExtent(vals, true, valueLabels || annotations.length ? 0.26 : 0.16);
  const y = v => bottom - (v - lo) / (hi - lo) * (bottom - top);
  const step = (right - left) / labels.length;

  let out = leg.svg + drawGridY(lo, hi, left, right, top, bottom, 3, yFmt, 7.8);
  const defTicks = labels.length <= 7 ? labels.length : (width > 300 ? 7 : 5);
  const ticks = new Set(pickTicks(labels.length, maxTicks || defTicks));

  labels.forEach((lab, i) => {
    const cx = left + step * (i + 0.5);
    if (stacked) {
      const bw = Math.min(20, step * 0.65);
      let pos = 0, neg = 0;
      series.forEach((s, si) => {
        const v = s.values[i];
        if (v == null || v === 0) return;
        const start = v >= 0 ? pos : neg, end = start + v;
        if (v >= 0) pos = end; else neg = end;
        const col = (s.colors && s.colors[i]) || s.color || PALETTE[si % PALETTE.length];
        out += `<rect x="${p(cx - bw / 2)}" y="${p(Math.min(y(start), y(end)))}" width="${p(bw)}" height="${p(Math.max(0.8, Math.abs(y(start) - y(end))))}" fill="${col}" rx="1"/>`;
      });
      if (valueLabels && pos > 0) out += `<text x="${p(cx)}" y="${p(y(pos) - 3)}" text-anchor="middle" font-size="7.6" font-weight="650" fill="${COLORS.ink}">${esc(yFmt(pos))}</text>`;
    } else {
      const n = series.length;
      const groupW = Math.min(26 * n, step * 0.72);
      const bw = Math.max(2.5, (groupW - (n - 1) * 1.6) / n);
      series.forEach((s, si) => {
        const v = s.values[i];
        if (v == null) return;
        const bx = cx - groupW / 2 + si * (bw + 1.6);
        const y0 = y(0), yv = y(v);
        const col = (s.colors && s.colors[i]) || s.color || PALETTE[si % PALETTE.length];
        out += `<rect x="${p(bx)}" y="${p(Math.min(y0, yv))}" width="${p(bw)}" height="${p(Math.max(1, Math.abs(y0 - yv)))}" fill="${col}" rx="1"/>`;
        if (valueLabels) {
          const ly = v >= 0 ? yv - 3.5 : yv + 8.5;
          out += `<text x="${p(bx + bw / 2)}" y="${p(ly)}" text-anchor="middle" font-size="7.6" font-weight="650" fill="${v < 0 ? COLORS.terra : COLORS.ink}">${esc(yFmt(v))}</text>`;
        }
      });
    }
    if (ticks.has(i)) out += `<text x="${p(cx)}" y="${p(bottom + 12)}" text-anchor="middle" font-size="7.6" fill="${COLORS.muted}">${esc(shortMonth(lab))}</text>`;
  });

  if (overlay && overlay.values) {
    let d = '';
    overlay.values.forEach((v, i) => { if (v != null) d += (d ? ' L' : 'M') + `${p(left + step * (i + 0.5))} ${p(y(v))}`; });
    if (d) out += `<path d="${d}" fill="none" stroke="${overlay.color || COLORS.gold}" stroke-width="1.6"${overlay.dash ? ' stroke-dasharray="3.5 2"' : ''} stroke-linejoin="round"/>`;
  }

  annotations.forEach(a => {
    const cx = left + step * (a.index + 0.5), vy = y(a.yVal);
    const isBelow = (a.dy || -11) > 0;
    const tx = cx + (a.dx || 0), ty = vy + (a.dy || -11);
    out += `<line x1="${p(cx)}" y1="${p(isBelow ? vy + 2 : vy - 2)}" x2="${p(tx)}" y2="${p(isBelow ? ty - 8 : ty + 2.5)}" stroke="${a.color || COLORS.terra}" stroke-width="0.75"/>`;
    out += `<text x="${p(tx)}" y="${p(ty)}" text-anchor="${a.anchor || 'middle'}" font-size="7.3" font-weight="650" fill="${a.color || COLORS.terra}">${esc(a.text)}</text>`;
  });

  return wrapSvg(width, height, out);
}

/** 3. 多系列折线 / 面积图（支持虚线预测、水平目标线、垂直里程碑、端标） */
function lineChart({ series, labels, width = 225, height = 148, yFmt = fmtMoney, targets = [], vMarkers = [], includeZero = true, endLabels = false, padRight = 10, maxTicks = null, hideLegend = false, leftPad = 36 }) {
  const left = leftPad, right = width - padRight, bottom = height - 20;
  const legItems = hideLegend ? [] : series.filter(s => !s.hideLegend).map((s, si) => ({ type: 'line', color: s.color || PALETTE[si % PALETTE.length], dash: s.dash, label: s.label }));
  const leg = legItems.length ? drawLegend(legItems, left, right, 10, 7.6) : { svg: '', rows: 0 };
  const top = leg.rows ? 16 + leg.rows * 11 : 14;

  const allVals = [];
  series.forEach(s => s.values.forEach(v => { if (v != null) allVals.push(v); }));
  targets.forEach(t => allVals.push(t.value));
  const [lo, hi] = niceExtent(allVals, includeZero, 0.16);
  const y = v => bottom - (v - lo) / (hi - lo) * (bottom - top);
  const x = i => (labels.length <= 1 ? (left + right) / 2 : left + i / (labels.length - 1) * (right - left));

  let out = leg.svg + drawGridY(lo, hi, left, right, top, bottom, 3, yFmt, 7.8);

  vMarkers.forEach(vm => {
    const vx = x(vm.index);
    out += `<line x1="${p(vx)}" y1="${p(top)}" x2="${p(vx)}" y2="${p(bottom)}" stroke="${vm.color || COLORS.gridStrong}" stroke-width="0.9" stroke-dasharray="2.5 2.5"/>`;
    if (vm.label) out += `<text x="${p(vx + (vm.dx != null ? vm.dx : 3))}" y="${p(top + (vm.dy || 9))}" text-anchor="${vm.anchor || 'start'}" font-size="7.3" font-weight="650" fill="${vm.color || COLORS.muted}">${esc(vm.label)}</text>`;
  });

  targets.forEach(t => {
    const ty = y(t.value);
    out += `<line x1="${p(left)}" y1="${p(ty)}" x2="${p(right)}" y2="${p(ty)}" stroke="${t.color || COLORS.gold}" stroke-width="0.95" stroke-dasharray="3.5 2.5"/>`;
    if (t.label) out += `<text x="${p(t.left ? left + 3 : right - 2)}" y="${p(ty + (t.dy != null ? t.dy : -3.5))}" text-anchor="${t.left ? 'start' : 'end'}" font-size="7.3" font-weight="650" fill="${t.color || COLORS.gold}">${esc(t.label)}</text>`;
  });

  series.forEach((s, si) => {
    const col = s.color || PALETTE[si % PALETTE.length];
    let segs = [], cur = [];
    s.values.forEach((v, i) => {
      if (v == null) { if (cur.length) { segs.push(cur); cur = []; } }
      else cur.push({ i, v });
    });
    if (cur.length) segs.push(cur);
    segs.forEach(seg => {
      const d = seg.map((pt, idx) => `${idx === 0 ? 'M' : 'L'}${p(x(pt.i))} ${p(y(pt.v))}`).join(' ');
      if (s.area && seg.length > 1) {
        const yBase = y(Math.max(lo, 0));
        out += `<path d="${d} L${p(x(seg[seg.length - 1].i))} ${p(yBase)} L${p(x(seg[0].i))} ${p(yBase)} Z" fill="${col}" fill-opacity="0.11"/>`;
      }
      out += `<path d="${d}" fill="none" stroke="${col}" stroke-width="${s.width || 1.7}"${s.dash ? ' stroke-dasharray="4 2.5"' : ''} stroke-linejoin="round" stroke-linecap="round"/>`;
    });
    if (endLabels && !s.hideEndLabel && segs.length) {
      const last = segs[segs.length - 1].at(-1);
      out += `<circle cx="${p(x(last.i))}" cy="${p(y(last.v))}" r="2.3" fill="${col}"/>`;
      out += `<text x="${p(x(last.i) + 4.5)}" y="${p(y(last.v) + 2.8 + (s.endDy || 0))}" font-size="7.5" font-weight="650" fill="${col}">${esc(s.endText || yFmt(last.v))}</text>`;
    }
  });

  const ticks = new Set(pickTicks(labels.length, maxTicks || (width > 300 ? 7 : 5)));
  labels.forEach((lab, i) => { if (ticks.has(i)) out += `<text x="${p(x(i))}" y="${p(bottom + 12)}" text-anchor="middle" font-size="7.6" fill="${COLORS.muted}">${esc(shortMonth(lab))}</text>`; });
  return wrapSvg(width, height, out);
}

/** 4. 紧凑圆环图（stackedLegend 自动双行防重叠） */
function donutChart({ items, centerTitle, centerSub, width = 225, height = 148, stackedLegend = false }) {
  const pos = items.filter(d => d.value > 0);
  const total = pos.reduce((s, d) => s + d.value, 0) || 1;
  const isSmall = width <= 255;
  const rOut = isSmall ? 44 : 52, rIn = isSmall ? 29 : 34;
  const cx = isSmall ? 50 : 62, cy = height / 2;

  let out = `<circle cx="${cx}" cy="${cy}" r="${(rOut + rIn) / 2}" fill="none" stroke="${COLORS.grid}" stroke-width="${rOut - rIn}"/>`;
  let ang = -Math.PI / 2;
  const pt = (rad, a) => [p(cx + rad * Math.cos(a)), p(cy + rad * Math.sin(a))];

  pos.forEach((d, i) => {
    const col = d.color || PALETTE[i % PALETTE.length];
    const start = ang, sweep = (d.value / total) * Math.PI * 2;
    ang += sweep;
    const end = Math.min(ang, start + Math.PI * 2 - 0.0001);
    const large = end - start > Math.PI ? 1 : 0;
    const [a1x, a1y] = pt(rOut, start), [a2x, a2y] = pt(rOut, end);
    const [b1x, b1y] = pt(rIn, end), [b2x, b2y] = pt(rIn, start);
    out += `<path d="M${a1x} ${a1y} A${rOut} ${rOut} 0 ${large} 1 ${a2x} ${a2y} L${b1x} ${b1y} A${rIn} ${rIn} 0 ${large} 0 ${b2x} ${b2y} Z" fill="${col}" stroke="${COLORS.white}" stroke-width="1.3"/>`;
  });

  out += `<text x="${cx}" y="${cy - 1}" text-anchor="middle" font-size="${isSmall ? 11.2 : 13}" font-weight="750" fill="${COLORS.ink}">${esc(centerTitle)}</text>`;
  if (centerSub) out += `<text x="${cx}" y="${cy + 10.5}" text-anchor="middle" font-size="${isSmall ? 7 : 7.8}" fill="${COLORS.muted}">${esc(centerSub)}</text>`;

  const lx = isSmall ? 104 : 128;
  if (stackedLegend && pos.length <= 4) {
    const rowH = Math.min(32, (height - 12) / Math.max(1, pos.length));
    const startY = (height - rowH * pos.length) / 2 + 11;
    pos.forEach((d, i) => {
      const col = d.color || PALETTE[i % PALETTE.length];
      const ry = startY + i * rowH;
      const share = (d.value / total * 100).toFixed(1) + '%';
      out += `<rect x="${lx}" y="${p(ry - 6)}" width="6.5" height="6.5" rx="1.2" fill="${col}"/>`;
      out += `<text x="${lx + 9.5}" y="${p(ry)}" font-size="8.2" fill="${COLORS.ink}" font-weight="600">${esc(d.label)}</text>`;
      out += `<text x="${lx + 9.5}" y="${p(ry + 10.5)}" font-size="7.7" fill="${COLORS.body}"><tspan font-weight="700" fill="${col}">${esc(share)}</tspan> · ${esc(fmtMoney(d.value))}</text>`;
    });
  } else {
    const rowH = Math.min(20, (height - 12) / Math.max(1, pos.length));
    const startY = (height - rowH * pos.length) / 2 + rowH * 0.62;
    pos.forEach((d, i) => {
      const col = d.color || PALETTE[i % PALETTE.length];
      const ry = startY + i * rowH;
      const share = (d.value / total * 100).toFixed(pos.length > 5 ? 0 : 1) + '%';
      out += `<rect x="${lx}" y="${p(ry - 5.8)}" width="6.5" height="6.5" rx="1.2" fill="${col}"/>`;
      out += `<text x="${lx + 9.5}" y="${p(ry)}" font-size="8.0" fill="${COLORS.ink}" font-weight="500">${esc(d.label)}</text>`;
      out += `<text x="${width - 2}" y="${p(ry)}" text-anchor="end" font-size="7.9" font-weight="650" fill="${COLORS.ink}">${esc(share)}${!isSmall ? ` <tspan font-weight="400" fill="${COLORS.muted}">${esc(fmtMoney(d.value))}</tspan>` : ''}</text>`;
    });
  }
  return wrapSvg(width, height, out);
}

/** 5. 双向横向条（同比增减 / FIRE 单变量龙卷风敏感度图，负向留槽防碰撞） */
function divergingHbars({ items, width = 225, height = 148, formatter = v => (v > 0 ? '+' : '') + fmtMoney(v), posColor = COLORS.terra, negColor = COLORS.pine, unit = '', zeroLabel = '0', labelWidth = 56, negGutter = 42, posGutter = 44, fontSize = 7.9 }) {
  const minVal = Math.min(0, ...items.map(d => d.value));
  const maxVal = Math.max(0, ...items.map(d => d.value));
  const top = 18, bottom = height - 6;
  const barLeft = labelWidth + (minVal < 0 ? negGutter : 4);
  const barRight = width - (maxVal > 0 ? posGutter : 6);
  const span = (maxVal - minVal) || 1;
  const x = v => barLeft + (v - minVal) / span * (barRight - barLeft);
  const x0 = x(0);
  const rowH = (bottom - top) / items.length;
  const bh = Math.min(12.5, rowH * 0.62);

  let out = `<line x1="${p(x0)}" y1="${top - 3}" x2="${p(x0)}" y2="${bottom + 2}" stroke="${COLORS.ink}" stroke-width="0.9"/>`;
  out += `<text x="${p(x0)}" y="${top - 6.5}" text-anchor="middle" font-size="7.4" font-weight="650" fill="${COLORS.muted}">${esc(zeroLabel)}</text>`;

  items.forEach((d, i) => {
    const cy = top + rowH * (i + 0.5);
    const col = d.color || (d.value >= 0 ? posColor : negColor);
    const xv = x(d.value);
    const bx = Math.min(x0, xv), bw = Math.max(1.5, Math.abs(xv - x0));
    out += `<line x1="${labelWidth}" y1="${p(cy + rowH / 2)}" x2="${width - 2}" y2="${p(cy + rowH / 2)}" stroke="${COLORS.grid}" stroke-width="0.45"/>`;
    out += `<text x="${labelWidth - 5}" y="${p(cy + 2.8)}" text-anchor="end" font-size="${fontSize}" font-weight="${d.bold ? '700' : '500'}" fill="${d.bold ? COLORS.ink : COLORS.body}">${esc(d.label)}</text>`;
    out += `<rect x="${p(bx)}" y="${p(cy - bh / 2)}" width="${p(bw)}" height="${p(bh)}" fill="${col}" rx="1.4"/>`;
    const isRight = d.value >= 0;
    const tx = isRight ? xv + 4 : xv - 4;
    out += `<text x="${p(tx)}" y="${p(cy + 2.8)}" text-anchor="${isRight ? 'start' : 'end'}" font-size="${fontSize - 0.3}" font-weight="650" fill="${col}">${esc(formatter(d.value))}${esc(unit)}</text>`;
  });
  return wrapSvg(width, height, out);
}

/** 6. 横向排名条 */
function hbars({ items, width = 225, height = 148, labelWidth = 88, barColor = COLORS.pine, fmt = fmtMoney, rightGutter = 46 }) {
  const maxVal = Math.max(1, ...items.map(d => d.value));
  const top = 6, bottom = height - 6, left = labelWidth, right = width - rightGutter;
  const rowH = (bottom - top) / items.length;
  const bh = Math.min(11.5, rowH * 0.58);
  let out = '';
  items.forEach((d, i) => {
    const cy = top + rowH * (i + 0.5);
    const w = (d.value / maxVal) * (right - left);
    const col = d.color || barColor;
    out += `<text x="${left - 5}" y="${p(cy + 2.8)}" text-anchor="end" font-size="7.8" fill="${COLORS.ink}" font-weight="${i < 2 ? '650' : '400'}">${esc(d.label)}</text>`;
    out += `<rect x="${left}" y="${p(cy - bh / 2)}" width="${p(right - left)}" height="${p(bh)}" fill="${COLORS.paper}" rx="1.5"/>`;
    out += `<rect x="${left}" y="${p(cy - bh / 2)}" width="${p(Math.max(2, w))}" height="${p(bh)}" fill="${col}" rx="1.5"/>`;
    out += `<text x="${p(right + 4)}" y="${p(cy + 2.8)}" font-size="7.8" font-weight="650" fill="${COLORS.ink}">${esc(fmt(d.value))}</text>`;
  });
  return wrapSvg(width, height, out);
}

/** 7. 类别 × 月份热力矩阵 */
function heatmapMatrix({ months, rows, width = 335, height = 152 }) {
  const left = 48, right = width - 4, top = 16, bottom = height - 4;
  const cw = (right - left) / months.length, rh = (bottom - top) / rows.length;
  let out = '';
  months.forEach((m, mi) => {
    if (mi % 2 === 0 || mi === months.length - 1) {
      out += `<text x="${p(left + cw * (mi + 0.5))}" y="11" text-anchor="middle" font-size="7" font-weight="600" fill="${COLORS.muted}">${esc(shortMonth(m))}</text>`;
    }
  });
  rows.forEach((row, ri) => {
    const y = top + ri * rh;
    const rowMax = Math.max(1, ...row.values.map(v => Math.abs(v || 0)));
    out += `<text x="${left - 4}" y="${p(y + rh * 0.62)}" text-anchor="end" font-size="7.6" font-weight="600" fill="${COLORS.ink}">${esc(row.label)}</text>`;
    row.values.forEach((v, mi) => {
      const x = left + mi * cw;
      const ratio = v == null ? 0 : Math.sqrt(Math.abs(v) / rowMax);
      let txtCol = COLORS.muted;
      if (v > 0) {
        const alpha = 0.09 + ratio * 0.81;
        out += `<rect x="${p(x + 1)}" y="${p(y + 1)}" width="${p(cw - 2)}" height="${p(rh - 2)}" fill="${row.color || COLORS.pine}" fill-opacity="${p(alpha)}" rx="1.8"/>`;
        txtCol = alpha > 0.52 ? '#FFFFFF' : COLORS.ink;
      } else {
        out += `<rect x="${p(x + 1)}" y="${p(y + 1)}" width="${p(cw - 2)}" height="${p(rh - 2)}" fill="#F3EFE8" rx="1.8"/>`;
      }
      const txt = v == null || Math.abs(v) < 1 ? '·' : (v >= 1e4 ? (v / 1e4).toFixed(1) + '万' : (v >= 1000 ? (v / 1000).toFixed(1) + 'k' : String(Math.round(v))));
      out += `<text x="${p(x + cw / 2)}" y="${p(y + rh * 0.62)}" text-anchor="middle" font-size="6.6" font-weight="${ratio > 0.7 ? '700' : '500'}" fill="${txtCol}">${esc(txt)}</text>`;
    });
  });
  return wrapSvg(width, height, out);
}

/** 8. 票面双侧蝴蝶图（左：频次占比，右：金额占比） */
function butterflyBuckets({ buckets, width = 335, height = 148, leftLabel = '← 消费频次占比', rightLabel = '消费金额占比 →' }) {
  const totalCount = buckets.reduce((s, b) => s + b.count, 0) || 1;
  const totalAmt = buckets.reduce((s, b) => s + b.total, 0) || 1;
  const mid = width / 2, labelHalf = 34, maxBarW = mid - labelHalf - 34;
  const top = 20, bottom = height - 6, rowH = (bottom - top) / buckets.length, bh = Math.min(14, rowH * 0.60);

  let out = `<text x="${p(mid - labelHalf - 5)}" y="12" text-anchor="end" font-size="8.0" font-weight="650" fill="${COLORS.petrol}">${esc(leftLabel)}</text>`;
  out += `<text x="${p(mid + labelHalf + 5)}" y="12" text-anchor="start" font-size="8.0" font-weight="650" fill="${COLORS.terra}">${esc(rightLabel)}</text>`;

  buckets.forEach((b, i) => {
    const cy = top + rowH * (i + 0.5);
    const cPct = b.count / totalCount * 100;
    const aPct = b.total / totalAmt * 100;
    const cw = Math.max(2, (cPct / 80) * maxBarW);
    const aw = Math.max(2, (aPct / 80) * maxBarW);
    out += `<text x="${mid}" y="${p(cy + 3)}" text-anchor="middle" font-size="8.0" font-weight="650" fill="${COLORS.ink}">${esc(b.label)}</text>`;
    out += `<rect x="${p(mid - labelHalf - cw)}" y="${p(cy - bh / 2)}" width="${p(cw)}" height="${p(bh)}" fill="${COLORS.petrol}" rx="1.5" fill-opacity="0.88"/>`;
    out += `<text x="${p(mid - labelHalf - cw - 3.5)}" y="${p(cy + 3)}" text-anchor="end" font-size="7.8" font-weight="650" fill="${COLORS.petrol}">${cPct.toFixed(1)}%</text>`;
    out += `<rect x="${p(mid + labelHalf)}" y="${p(cy - bh / 2)}" width="${p(aw)}" height="${p(bh)}" fill="${COLORS.terra}" rx="1.5" fill-opacity="0.9"/>`;
    out += `<text x="${p(mid + labelHalf + aw + 3.5)}" y="${p(cy + 3)}" text-anchor="start" font-size="7.8" font-weight="650" fill="${COLORS.terra}">${aPct.toFixed(1)}%</text>`;
  });
  return wrapSvg(width, height, out);
}

/** 9. 尖峰月逐日柱（支持高额标色与事件直标） */
function dailyBars({ days, values, width = 335, height = 152, annotations = [], highThreshold = 8000, midThreshold = 2000 }) {
  const left = 34, right = width - 6, top = 22, bottom = height - 20;
  const [lo, hi] = niceExtent(values, true, 0.25);
  const y = v => bottom - (v - lo) / (hi - lo) * (bottom - top);
  const step = (right - left) / days.length, bw = Math.max(3, step * 0.72);
  let out = drawGridY(lo, hi, left, right, top, bottom, 3, fmtMoney, 7.6);

  days.forEach((d, i) => {
    const v = values[i] || 0, cx = left + step * (i + 0.5);
    const col = v >= highThreshold ? COLORS.terra : v >= midThreshold ? COLORS.gold : COLORS.pine;
    if (v > 0) out += `<rect x="${p(cx - bw / 2)}" y="${p(y(v))}" width="${p(bw)}" height="${p(Math.max(1, y(0) - y(v)))}" fill="${col}" rx="1"/>`;
    if (i === 0 || (i + 1) % 5 === 0 || i === days.length - 1) out += `<text x="${p(cx)}" y="${p(bottom + 12)}" text-anchor="middle" font-size="7.5" fill="${COLORS.muted}">${d}日</text>`;
  });

  annotations.forEach(a => {
    const cx = left + step * (a.index + 0.5), vy = y(values[a.index]);
    out += `<line x1="${p(cx)}" y1="${p(vy - 2)}" x2="${p(cx + (a.dx || 0))}" y2="${p(vy + (a.dy || -11) + 3)}" stroke="${COLORS.terra}" stroke-width="0.8"/>`;
    out += `<text x="${p(cx + (a.dx || 0))}" y="${p(vy + (a.dy || -11))}" text-anchor="${a.anchor || 'middle'}" font-size="7.6" font-weight="650" fill="${COLORS.terra}">${esc(a.text)}</text>`;
  });
  return wrapSvg(width, height, out);
}

/** 10. 防重叠通栏现金流 Sankey（直接消费 translateSankey 输出，严格守恒） */
function sankeyFlow({ graph, width = 685, height = 220, labelTransform = s => s, categoryColors = {}, minPctMerge = 0.005 }) {
  if (!graph || !graph.nodes || !graph.links || !graph.links.length) return '';
  const padY = 14, colX = [10, 240, 488], nodeW = 11;
  const leftNodes = graph.nodes.filter(n => n.kind === 'income_source' || n.kind === 'net_refund' || n.kind === 'deficit');
  const rightNodes = graph.nodes.filter(n => n.kind === 'savings' || n.kind === 'expense');
  const totalFlow = graph.links.filter(l => l.target === 'cashflow').reduce((s, l) => s + l.value, 0) || 1;
  const minVal = totalFlow * minPctMerge;

  const leftItems = [];
  let tinyInc = 0;
  for (const n of leftNodes) {
    const val = Math.abs(n.value || 0);
    if (n.kind === 'income_source' && val < minVal) tinyInc += val;
    else leftItems.push({
      id: n.id, label: labelTransform(n.label), value: val, kind: n.kind,
      color: n.kind === 'deficit' ? COLORS.terra : (n.kind === 'income_source' ? COLORS.pine : COLORS.sage)
    });
  }
  if (tinyInc > 0) leftItems.push({ id: 'tiny_inc', label: '其他零星流入', value: tinyInc, kind: 'income_source', color: COLORS.gold });
  leftItems.sort((a, b) => b.value - a.value);

  const rightItems = [];
  let tinyExp = 0;
  for (const n of rightNodes) {
    const val = Math.abs(n.value || 0);
    if (n.kind === 'expense' && val < minVal) tinyExp += val;
    else rightItems.push({
      id: n.id, label: labelTransform(n.label), value: val, kind: n.kind,
      color: n.kind === 'savings' ? COLORS.pine : (categoryColors[n.label] || PALETTE[(rightItems.length + 1) % PALETTE.length])
    });
  }
  if (tinyExp > 0) rightItems.push({ id: 'tiny_exp', label: '其余小额类别', value: tinyExp, kind: 'expense', color: COLORS.stone });
  rightItems.sort((a, b) => (a.kind === 'savings' ? -1 : b.kind === 'savings' ? 1 : b.value - a.value));

  const usableH = height - padY * 2, gapL = 8, gapR = 5.5;
  const scale = Math.min((usableH - gapL * Math.max(0, leftItems.length - 1)) / totalFlow, (usableH - gapR * Math.max(0, rightItems.length - 1)) / totalFlow);
  const layoutCol = (items, gap) => {
    const totalH = items.reduce((s, d) => s + Math.max(4, d.value * scale), 0) + gap * Math.max(0, items.length - 1);
    let cy = padY + (usableH - totalH) / 2;
    return items.map(d => { const h = Math.max(4, d.value * scale); const res = { ...d, y: cy, h }; cy += h + gap; return res; });
  };
  const L = layoutCol(leftItems, gapL), R = layoutCol(rightItems, gapR);
  const midH = totalFlow * scale, midY = padY + (usableH - midH) / 2;

  let out = '', mOffL = midY, mOffR = midY;
  L.forEach(d => {
    const mh = d.value * scale, x1 = colX[0] + nodeW, x2 = colX[1], c1 = x1 + (x2 - x1) * 0.48, c2 = x2 - (x2 - x1) * 0.48;
    out += `<path d="M${p(x1)} ${p(d.y)} C${p(c1)} ${p(d.y)} ${p(c2)} ${p(mOffL)} ${p(x2)} ${p(mOffL)} L${p(x2)} ${p(mOffL + mh)} C${p(c2)} ${p(mOffL + mh)} ${p(c1)} ${p(d.y + d.h)} ${p(x1)} ${p(d.y + d.h)} Z" fill="${d.color}" fill-opacity="0.22"/>`;
    mOffL += mh;
  });
  R.forEach(d => {
    const mh = d.value * scale, x1 = colX[1] + nodeW, x2 = colX[2], c1 = x1 + (x2 - x1) * 0.48, c2 = x2 - (x2 - x1) * 0.48;
    out += `<path d="M${p(x1)} ${p(mOffR)} C${p(c1)} ${p(mOffR)} ${p(c2)} ${p(d.y)} ${p(x2)} ${p(d.y)} L${p(x2)} ${p(d.y + d.h)} C${p(c2)} ${p(d.y + d.h)} ${p(c1)} ${p(mOffR + mh)} ${p(x1)} ${p(mOffR + mh)} Z" fill="${d.color}" fill-opacity="${d.kind === 'savings' ? '0.28' : '0.20'}"/>`;
    mOffR += mh;
  });
  L.forEach(d => {
    out += `<rect x="${colX[0]}" y="${p(d.y)}" width="${nodeW}" height="${p(d.h)}" fill="${d.color}" rx="1.8"/>`;
    out += `<text x="${colX[0] + nodeW + 6}" y="${p(d.y + d.h / 2 + 3)}" font-size="8.6" font-weight="600" fill="${COLORS.ink}">${esc(d.label)} <tspan font-weight="400" fill="${COLORS.body}">${esc(fmtMoney(d.value))} (${(d.value / totalFlow * 100).toFixed(1)}%)</tspan></text>`;
  });
  out += `<rect x="${colX[1]}" y="${p(midY)}" width="${nodeW}" height="${p(midH)}" fill="${COLORS.ink}" rx="1.8"/>`;
  out += `<text x="${colX[1] + nodeW / 2}" y="${p(midY - 5)}" text-anchor="middle" font-size="8.8" font-weight="700" fill="${COLORS.ink}">可分配现金流 ${esc(fmtMoney(totalFlow))}</text>`;
  R.forEach(d => {
    out += `<rect x="${colX[2]}" y="${p(d.y)}" width="${nodeW}" height="${p(d.h)}" fill="${d.color}" rx="1.8"/>`;
    out += `<text x="${colX[2] + nodeW + 7}" y="${p(d.y + d.h / 2 + 3)}" font-size="8.6" font-weight="${d.kind === 'savings' ? '700' : '600'}" fill="${d.kind === 'savings' ? COLORS.pine : COLORS.ink}">${esc(d.label)} <tspan font-weight="600" fill="${COLORS.body}">${esc(fmtMoney(d.value))}</tspan> <tspan font-weight="400" fill="${COLORS.muted}">(${(d.value / totalFlow * 100).toFixed(1)}%)</tspan></text>`;
  });
  return wrapSvg(width, height, out);
}

/** 11. 瀑布归因桥 */
function waterfallBridge({ items, totalLabel = '合计', width = 225, height = 148 }) {
  const left = 36, right = width - 6, top = 18, bottom = height - 20;
  let cum = 0;
  const steps = items.map(d => { const s = cum; cum += d.value; return { ...d, s, e: cum }; });
  const [lo, hi] = niceExtent([0, ...steps.flatMap(x => [x.s, x.e]), cum], true, 0.24);
  const y = v => bottom - (v - lo) / (hi - lo) * (bottom - top);
  const step = (right - left) / (steps.length + 1), bw = Math.min(28, step * 0.56);

  let out = drawGridY(lo, hi, left, right, top, bottom, 3, fmtMoney, 7.6);
  steps.forEach((st, i) => {
    const cx = left + step * (i + 0.5), col = st.color || (st.value >= 0 ? COLORS.pine : COLORS.terra);
    out += `<rect x="${p(cx - bw / 2)}" y="${p(Math.min(y(st.s), y(st.e)))}" width="${p(bw)}" height="${p(Math.max(2, Math.abs(y(st.s) - y(st.e))))}" fill="${col}" rx="1.5"/>`;
    out += `<text x="${p(cx)}" y="${p(Math.min(y(st.s), y(st.e)) - 4)}" text-anchor="middle" font-size="7.6" font-weight="700" fill="${col}">${esc((st.value >= 0 ? '+' : '') + fmtMoney(st.value))}</text>`;
    out += `<text x="${p(cx)}" y="${p(bottom + 12)}" text-anchor="middle" font-size="7.5" fill="${COLORS.body}">${esc(st.label)}</text>`;
    out += `<line x1="${p(cx + bw / 2)}" y1="${p(y(st.e))}" x2="${p(cx + step - bw / 2)}" y2="${p(y(st.e))}" stroke="${COLORS.gridStrong}" stroke-width="0.8" stroke-dasharray="2 2"/>`;
  });
  const cxT = left + step * (steps.length + 0.5);
  out += `<rect x="${p(cxT - bw / 2)}" y="${p(Math.min(y(0), y(cum)))}" width="${p(bw)}" height="${p(Math.max(2, Math.abs(y(0) - y(cum))))}" fill="${COLORS.gold}" rx="1.5"/>`;
  out += `<text x="${p(cxT)}" y="${p(Math.min(y(0), y(cum)) - 4)}" text-anchor="middle" font-size="7.8" font-weight="750" fill="${COLORS.ink}">${esc((cum >= 0 ? '+' : '') + fmtMoney(cum))}</text>`;
  out += `<text x="${p(cxT)}" y="${p(bottom + 12)}" text-anchor="middle" font-size="7.5" font-weight="650" fill="${COLORS.ink}">${esc(totalLabel)}</text>`;
  return wrapSvg(width, height, out);
}

/** 12. 复利本金积累堆叠柱 */
function capitalStack({ years, startCap, savedCum, growthCum, width = 225, height = 148, growthLabel = '实际复利' }) {
  const left = 36, right = width - 8, bottom = height - 20;
  const leg = drawLegend([
    { type: 'box', color: COLORS.stone, label: '起点' },
    { type: 'box', color: COLORS.pine, label: '累计结余' },
    { type: 'box', color: COLORS.gold, label: growthLabel },
  ], left, right, 10, 7.6);
  const top = 16 + leg.rows * 11;
  const totals = years.map((_, i) => startCap[i] + savedCum[i] + growthCum[i]);
  const [lo, hi] = niceExtent(totals, true, 0.2);
  const y = v => bottom - (v - lo) / (hi - lo) * (bottom - top);
  const step = (right - left) / years.length, bw = Math.min(20, step * 0.65);

  let out = leg.svg + drawGridY(lo, hi, left, right, top, bottom, 3, fmtMoney, 7.6);
  const tickSet = new Set(pickTicks(years.length, 5));
  years.forEach((yr, i) => {
    const cx = left + step * (i + 0.5);
    const v1 = startCap[i], v2 = v1 + savedCum[i], v3 = v2 + growthCum[i];
    out += `<rect x="${p(cx - bw / 2)}" y="${p(y(v1))}" width="${p(bw)}" height="${p(Math.max(0.5, y(0) - y(v1)))}" fill="${COLORS.stone}"/>`;
    out += `<rect x="${p(cx - bw / 2)}" y="${p(y(v2))}" width="${p(bw)}" height="${p(Math.max(0.5, y(v1) - y(v2)))}" fill="${COLORS.pine}"/>`;
    out += `<rect x="${p(cx - bw / 2)}" y="${p(y(v3))}" width="${p(bw)}" height="${p(Math.max(0.5, y(v2) - y(v3)))}" fill="${COLORS.gold}" rx="1"/>`;
    if (i === years.length - 1) out += `<text x="${p(cx)}" y="${p(y(v3) - 3.5)}" text-anchor="middle" font-size="7.6" font-weight="750" fill="${COLORS.ink}">${esc(fmtMoney(v3))}</text>`;
    if (tickSet.has(i)) out += `<text x="${p(cx)}" y="${p(bottom + 12)}" text-anchor="middle" font-size="7.5" fill="${COLORS.muted}">${esc(yr)}</text>`;
  });
  return wrapSvg(width, height, out);
}

/** 13. 进度条（支持参考刻度与副注） */
function progressMeter({ items, width = 225, height = 74 }) {
  const rowH = height / items.length;
  let out = '';
  items.forEach((d, i) => {
    const y = i * rowH;
    const pctVal = Math.max(0, Math.min(1, d.value / (d.max || 1)));
    const col = d.color || COLORS.pine;
    out += `<text x="0" y="${p(y + 13)}" font-size="8.2" font-weight="600" fill="${COLORS.ink}">${esc(d.label)}</text>`;
    out += `<text x="${width}" y="${p(y + 13)}" text-anchor="end" font-size="8.4" font-weight="750" fill="${col}">${esc(d.text)}</text>`;
    out += `<rect x="0" y="${p(y + 19)}" width="${width}" height="8" fill="#EAE3D7" rx="4"/>`;
    if (pctVal > 0) out += `<rect x="0" y="${p(y + 19)}" width="${p(Math.max(5, width * pctVal))}" height="8" fill="${col}" rx="4"/>`;
    if (d.mark != null) {
      const mx = Math.max(0, Math.min(1, d.mark / (d.max || 1))) * width;
      out += `<line x1="${p(mx)}" y1="${p(y + 16)}" x2="${p(mx)}" y2="${p(y + 30)}" stroke="${COLORS.ink}" stroke-width="1.1"/>`;
      if (d.markLabel) out += `<text x="${p(mx + 3.5)}" y="${p(y + 39)}" font-size="7.2" fill="${COLORS.muted}">${esc(d.markLabel)}</text>`;
    }
    if (d.sub) out += `<text x="0" y="${p(y + 40)}" font-size="7.4" fill="${COLORS.muted}">${esc(d.sub)}</text>`;
  });
  return wrapSvg(width, height, out);
}

/** 14. 概率区间扇形图（蒙特卡洛 P10-P90 区间 + P50 中位线 + 目标线） */
function fanChart({
  bands,
  target = null,
  targetLabel = '总目标',
  width = 330,
  height = 148,
  yFormat = fmtMoney,
  maxXTicks = 6
}) {
  if (!bands || bands.length < 2) return wrapSvg(width, height, '');
  const left = 38, right = width - 46, top = 22, bottom = height - 20;
  const W = right - left, H = bottom - top;
  const allVals = [0];
  bands.forEach(b => {
    if (b.p90 != null) allVals.push(b.p90);
    if (b.deterministic != null) allVals.push(b.deterministic);
  });
  if (target != null) allVals.push(target);
  const maxV = Math.max(...allVals) * 1.12 || 1;
  const x = i => left + (W * i) / (bands.length - 1);
  const y = v => bottom - (Math.max(0, v) / maxV) * H;

  let out = '';
  // Legend
  out += `<rect x="${left}" y="5" width="12" height="6" fill="${COLORS.pine}" fill-opacity="0.14" rx="1"/>`;
  out += `<text x="${left + 15}" y="11" font-size="7.2" fill="${COLORS.muted}">10%–90% 概率区间</text>`;
  out += `<line x1="${left + 98}" y1="8" x2="${left + 110}" y2="8" stroke="${COLORS.pine}" stroke-width="1.8"/>`;
  out += `<text x="${left + 114}" y="11" font-size="7.2" fill="${COLORS.ink}">中位路径</text>`;
  out += `<line x1="${left + 156}" y1="8" x2="${left + 168}" y2="8" stroke="${COLORS.gold}" stroke-width="1.3" stroke-dasharray="3,2"/>`;
  out += `<text x="${left + 172}" y="11" font-size="7.2" fill="${COLORS.muted}">基准线</text>`;

  // Y gridlines
  for (let i = 0; i <= 3; i++) {
    const gv = (maxV / 3) * i;
    const gy = y(gv);
    out += `<line x1="${left}" y1="${p(gy)}" x2="${right}" y2="${p(gy)}" stroke="${i === 0 ? COLORS.line : COLORS.grid}" stroke-width="${i === 0 ? 0.9 : 0.6}"/>`;
    out += `<text x="${left - 5}" y="${p(gy + 3)}" text-anchor="end" font-size="7.2" fill="${COLORS.muted}">${esc(yFormat(gv))}</text>`;
  }

  // Polygon helper
  const poly = (upperKey, lowerKey, fill, opacity) => {
    const ptsTop = bands.map((b, i) => `${p(x(i))},${p(y(b[upperKey]))}`);
    const ptsBot = [...bands].reverse().map((b, ri) => `${p(x(bands.length - 1 - ri))},${p(y(b[lowerKey]))}`);
    return `<polygon points="${ptsTop.concat(ptsBot).join(' ')}" fill="${fill}" fill-opacity="${opacity}"/>`;
  };
  out += poly('p90', 'p10', COLORS.pine, 0.13);
  out += poly('p75', 'p25', COLORS.pine, 0.22);

  // Target horizontal reference line
  if (target != null && target > 0) {
    const ty = y(target);
    out += `<line x1="${left}" y1="${p(ty)}" x2="${right}" y2="${p(ty)}" stroke="${COLORS.terra}" stroke-width="1" stroke-dasharray="4,2.5"/>`;
    out += `<text x="${left + 4}" y="${p(ty - 3.5)}" font-size="7.2" font-weight="650" fill="${COLORS.terra}">${esc(targetLabel)} ${esc(yFormat(target))}</text>`;
  }

  // Deterministic dashed line
  const detPts = bands.map((b, i) => b.deterministic != null ? `${p(x(i))},${p(y(b.deterministic))}` : null).filter(Boolean);
  if (detPts.length >= 2) {
    out += `<polyline points="${detPts.join(' ')}" fill="none" stroke="${COLORS.gold}" stroke-width="1.3" stroke-dasharray="3.5,2.5"/>`;
  }

  // P50 median line
  const p50Pts = bands.map((b, i) => `${p(x(i))},${p(y(b.p50))}`).join(' ');
  out += `<polyline points="${p50Pts}" fill="none" stroke="${COLORS.pine}" stroke-width="1.9"/>`;

  // Direct end labels (prevent overlap with minimum vertical spacing)
  const last = bands[bands.length - 1];
  const lx = right + 4;
  let y90 = y(last.p90) + 3;
  let y50 = y(last.p50) + 3;
  let y10 = y(last.p10) + 3;
  if (y50 - y90 < 10) y50 = y90 + 10;
  if (y10 - y50 < 10) y10 = y50 + 10;
  out += `<text x="${p(lx)}" y="${p(y90)}" font-size="7.1" fill="${COLORS.muted}">顺风 ${esc(yFormat(last.p90))}</text>`;
  out += `<text x="${p(lx)}" y="${p(y50)}" font-size="7.4" font-weight="750" fill="${COLORS.pine}">中位 ${esc(yFormat(last.p50))}</text>`;
  out += `<text x="${p(lx)}" y="${p(y10)}" font-size="7.1" fill="${COLORS.muted}">逆风 ${esc(yFormat(last.p10))}</text>`;

  // X ticks
  const step = Math.max(1, Math.ceil((bands.length - 1) / (maxXTicks - 1)));
  bands.forEach((b, i) => {
    if (i === 0 || i === bands.length - 1 || i % step === 0) {
      out += `<text x="${p(x(i))}" y="${p(bottom + 12)}" text-anchor="middle" font-size="7.3" fill="${COLORS.muted}">${esc(b.yearLabel)}</text>`;
    }
  });
  return wrapSvg(width, height, out);
}

/** 15. 五维财务画像条形图（通俗风险暴露 + 参考刻度 + 状态标签） */
function profileBars({ items, width = 330, height = 148 }) {
  if (!items || !items.length) return wrapSvg(width, height, '');
  const labelW = 90, rightW = 68, barW = width - labelW - rightW;
  const rowH = height / items.length;
  let out = '';
  items.forEach((d, i) => {
    const cy = i * rowH + rowH * 0.5;
    const pctVal = Math.max(0, Math.min(100, d.score ?? d.rawPct ?? 0));
    const col = d.band === '偏高' ? COLORS.terra : (d.band === '适中' ? COLORS.gold : COLORS.pine);
    out += `<text x="0" y="${p(cy + 3)}" font-size="8.0" font-weight="600" fill="${COLORS.ink}">${esc(d.label)}</text>`;
    out += `<rect x="${labelW}" y="${p(cy - 4.5)}" width="${barW}" height="9" fill="#EAE3D7" rx="4"/>`;
    if (pctVal > 0) {
      out += `<rect x="${labelW}" y="${p(cy - 4.5)}" width="${p(Math.max(4, (barW * pctVal) / 100))}" height="9" fill="${col}" rx="4"/>`;
    }
    if (d.refPct != null) {
      const rx = labelW + (barW * Math.max(0, Math.min(100, d.refPct))) / 100;
      out += `<line x1="${p(rx)}" y1="${p(cy - 7)}" x2="${p(rx)}" y2="${p(cy + 7)}" stroke="${COLORS.ink}" stroke-width="1" stroke-dasharray="2,1.5"/>`;
    }
    out += `<text x="${width - 26}" y="${p(cy + 3)}" text-anchor="end" font-size="8.0" font-weight="750" fill="${COLORS.ink}">${esc(String(d.rawPct))}%</text>`;
    out += `<text x="${width}" y="${p(cy + 3)}" text-anchor="end" font-size="7.4" font-weight="650" fill="${col}">${esc(d.band || '')}</text>`;
  });
  return wrapSvg(width, height, out);
}

/** 16. 水下回撤面积图（净资产相对阶段高点的回撤幅度曲线） */
function underwaterChart({ points, width = 330, height = 138, maxXTicks = 6 }) {
  if (!points || points.length < 2) return wrapSvg(width, height, '');
  const left = 36, right = width - 10, top = 14, bottom = height - 20;
  const W = right - left, H = bottom - top;
  const minDD = Math.min(-2, ...points.map(d => d.drawdownPct || 0));
  const floorV = minDD * 1.25;
  const x = i => left + (W * i) / (points.length - 1);
  const y = v => top + (Math.min(0, v) / floorV) * H;

  let out = '';
  // Zero line & 2 gridlines
  for (let i = 0; i <= 2; i++) {
    const gv = (floorV / 2) * i;
    const gy = y(gv);
    out += `<line x1="${left}" y1="${p(gy)}" x2="${right}" y2="${p(gy)}" stroke="${i === 0 ? COLORS.line : COLORS.grid}" stroke-width="${i === 0 ? 1 : 0.6}"/>`;
    out += `<text x="${left - 5}" y="${p(gy + 3)}" text-anchor="end" font-size="7.2" fill="${COLORS.muted}">${esc(gv === 0 ? '0%' : gv.toFixed(1) + '%')}</text>`;
  }

  const pts = points.map((d, i) => `${p(x(i))},${p(y(d.drawdownPct || 0))}`);
  const area = `${p(left)},${p(top)} ${pts.join(' ')} ${p(right)},${p(top)}`;
  out += `<polygon points="${area}" fill="${COLORS.terra}" fill-opacity="0.18"/>`;
  out += `<polyline points="${pts.join(' ')}" fill="none" stroke="${COLORS.terra}" stroke-width="1.5"/>`;

  // Highlight deepest trough
  let minIdx = 0;
  points.forEach((d, i) => { if ((d.drawdownPct || 0) < (points[minIdx].drawdownPct || 0)) minIdx = i; });
  const mx = x(minIdx), my = y(points[minIdx].drawdownPct || 0);
  out += `<circle cx="${p(mx)}" cy="${p(my)}" r="2.6" fill="${COLORS.terra}"/>`;
  const anchor = mx > right - 58 ? 'end' : 'start';
  const lx = mx > right - 58 ? mx - 5 : mx + 5;
  out += `<text x="${p(lx)}" y="${p(Math.min(bottom - 3, my + 3))}" text-anchor="${anchor}" font-size="7.3" font-weight="700" fill="${COLORS.terra}">最大回撤 ${esc(String(points[minIdx].drawdownPct))}%</text>`;

  const step = Math.max(1, Math.ceil((points.length - 1) / (maxXTicks - 1)));
  points.forEach((d, i) => {
    if (i === 0 || i === points.length - 1 || i % step === 0) {
      const lbl = (d.month || d.date || '').slice(2, 7).replace('-', '.');
      out += `<text x="${p(x(i))}" y="${p(bottom + 12)}" text-anchor="middle" font-size="7.2" fill="${COLORS.muted}">${esc(lbl)}</text>`;
    }
  });
  return wrapSvg(width, height, out);
}

/** 17. 二维参数敏感度热力矩阵（行：涨薪节奏，列：实际年增长率，格内：中位年限 + 15年达阵率） */
function matrix2DHeatmap({ growths, rows, width = 330, height = 148 }) {
  if (!growths || !rows || !rows.length) return wrapSvg(width, height, '');
  const left = 68, top = 20, right = width - 4, bottom = height - 4;
  const colW = (right - left) / growths.length;
  const rowH = (bottom - top) / rows.length;

  let out = '';
  growths.forEach((g, c) => {
    out += `<text x="${p(left + colW * (c + 0.5))}" y="13" text-anchor="middle" font-size="7.6" font-weight="700" fill="${COLORS.ink}">回报 ${esc(g)}</text>`;
  });

  rows.forEach((r, ri) => {
    const ry = top + ri * rowH;
    out += `<text x="${left - 6}" y="${p(ry + rowH * 0.5 + 3)}" text-anchor="end" font-size="7.5" font-weight="600" fill="${COLORS.ink}">${esc(r.label)}</text>`;
    r.cells.forEach((cell, ci) => {
      const cx = left + ci * colW;
      const yrs = cell.p50Years;
      let bg = '#E7EFEA', fg = COLORS.pine;
      if (yrs == null || yrs >= 20) { bg = '#F5DDD8'; fg = COLORS.terra; }
      else if (yrs >= 14) { bg = '#F6ECDA'; fg = '#8A611C'; }
      else if (yrs <= 11) { bg = '#1B4332'; fg = '#FFFDF9'; }
      out += `<rect x="${p(cx + 1.5)}" y="${p(ry + 1.5)}" width="${p(colW - 3)}" height="${p(rowH - 3)}" fill="${bg}" rx="3"/>`;
      out += `<text x="${p(cx + colW * 0.5)}" y="${p(ry + rowH * 0.46)}" text-anchor="middle" font-size="8.2" font-weight="750" fill="${fg}">${yrs != null ? esc(yrs + '年') : '>30年'}</text>`;
      out += `<text x="${p(cx + colW * 0.5)}" y="${p(ry + rowH * 0.78)}" text-anchor="middle" font-size="6.7" fill="${fg}" fill-opacity="0.85">15年内 ${esc(cell.prob15Pct + '%')}</text>`;
    });
  });
  return wrapSvg(width, height, out);
}

module.exports = {
  COLORS,
  PALETTE,
  esc,
  fmtMoney,
  fmtPct,
  comboBars,
  multiBars,
  lineChart,
  donutChart,
  divergingHbars,
  hbars,
  heatmapMatrix,
  butterflyBuckets,
  dailyBars,
  sankeyFlow,
  waterfallBridge,
  capitalStack,
  progressMeter,
  fanChart,
  profileBars,
  underwaterChart,
  matrix2DHeatmap,
};
