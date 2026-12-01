#!/usr/bin/env node
/**
 * 洞察卡 HTML 拼装：把文案和场景图填进 assets/share 套件，不负责选题或计算。
 *
 *   const Share = require('./scripts/share-kit.js');
 *   Share.write(cards, { out, window, brand: '人生投研' });
 *
 * 或命令行：
 *   node scripts/share-kit.js cards.json --out out/cards --window "2025-11 至 2026-10"
 *
 * cards 每项见 assets/share/README.md。数字和标题必须由调用方写好，不要让绘图模型去写。
 */
const fs = require('fs');
const path = require('path');

const SHARE_DIR = path.join(__dirname, '..', 'assets', 'share');
const THEMES = ['wine', 'clay', 'olive', 'teal', 'garnet', 'ink', 'navy', 'moss', 'paper'];
const BRAND = '人生投研';
const FOOTER_LEFT = 'AI 自动记账 · 一句话生成';

const esc = s => String(s == null ? '' : s)
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function fileUrl(p) {
  const abs = path.resolve(p);
  return 'file://' + abs.split(path.sep).join('/');
}

function themeClass(theme) {
  const raw = String(theme || 'wine').trim();
  const slug = raw.replace(/^theme-/, '');
  const name = THEMES.includes(slug) ? slug : 'wine';
  return 'theme-' + name + (name === 'paper' ? ' paper' : '');
}

function sizeClass(size) {
  if (!size) return '';
  return String(size).split(/\s+/).filter(Boolean).map(s => 'size-' + s.replace(/^size-/, '')).join(' ');
}

function sceneDecl(scene, outDir) {
  if (!scene) return 'none';
  const abs = path.isAbsolute(scene) ? scene : path.resolve(outDir || process.cwd(), scene);
  if (!fs.existsSync(abs)) {
    // still emit the url so the caller can add the file later; warn
    process.stderr.write('share-kit: scene not found yet: ' + scene + '\n');
  }
  return 'url("' + fileUrl(abs) + '")';
}

function el(cls, text, tag) {
  if (text == null || String(text).trim() === '') return '';
  return '<' + (tag || 'div') + ' class="' + cls + '">' + esc(text) + '</' + (tag || 'div') + '>';
}

function bodyHtml(card) {
  const parts = [];
  parts.push(el('kicker', card.kicker));
  // Default order: kicker, title, hook, hero, lines, whisper, stamp.
  // If hook_first is set, hook goes before title (useful for a short hook above a big title).
  if (card.hook_first) {
    parts.push(el('hook', card.hook));
    parts.push(el('title', card.title));
  } else {
    parts.push(el('title', card.title));
    parts.push(el('hook', card.hook));
  }
  if (card.hero) {
    const unit = card.unit ? '<span class="unit">' + esc(card.unit) + '</span>' : '';
    parts.push('<div class="hero">' + esc(card.hero) + unit + '</div>');
  }
  const lines = Array.isArray(card.lines) ? card.lines : (card.lines ? [card.lines] : []);
  for (const line of lines) parts.push(el('line', line));
  parts.push(el('whisper', card.whisper));
  parts.push(el('stamp', card.stamp));
  return parts.filter(Boolean).join('\n      ');
}

function loadCss(outDir) {
  let css = fs.readFileSync(path.join(SHARE_DIR, 'card.css'), 'utf8');
  // Rewrite relative font/tex urls to absolute file:// so HTML can live in any output folder.
  css = css.replace(/url\((fonts\/[^)]+)\)/g, (_, rel) => 'url("' + fileUrl(path.join(SHARE_DIR, rel)) + '")');
  css = css.replace(/url\((tex\/[^)]+)\)/g, (_, rel) => 'url("' + fileUrl(path.join(SHARE_DIR, rel)) + '")');
  return css;
}

function footerRight(card, opts) {
  if (card.footer_right) return card.footer_right;
  const brand = opts.brand || BRAND;
  const win = card.window || opts.window || '';
  return win ? brand + ' · ' + win : brand;
}

function render(card, opts = {}) {
  const tpl = fs.readFileSync(path.join(SHARE_DIR, 'card-template.html'), 'utf8');
  const outDir = opts.outDir || opts.out || process.cwd();
  const theme = themeClass(card.theme);
  const extra = [sizeClass(card.size), card.paper ? 'paper' : '', card.class || ''].filter(Boolean).join(' ');
  const footerLeft = card.footer_left || opts.footer_left || FOOTER_LEFT;
  return tpl
    .replace('{{title}}', esc(card.title || card.id || '洞察卡'))
    .replace('{{css}}', loadCss(outDir))
    .replace('{{scene_decl}}', sceneDecl(card.scene, outDir))
    .replace('{{theme}}', theme)
    .replace('{{extra_class}}', extra)
    .replace('{{body}}', bodyHtml(card))
    .replace('{{footer_left}}', esc(footerLeft))
    .replace('{{footer_right}}', esc(footerRight(card, opts)));
}

function allHtml(cardsHtml) {
  const pages = cardsHtml.map((html, i) => {
    const inner = html.replace(/^[\s\S]*<body[^>]*>/i, '').replace(/<\/body>[\s\S]*$/i, '');
    return '<section class="page">' + inner + '</section>';
  }).join('\n');
  const css = loadCss();
  return `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<title>人生投研_洞察卡</title>
<style>
${css}
html,body{width:auto;height:auto;overflow:visible;background:#000;}
@page{size:1080px 1440px;margin:0;}
.page{width:1080px;height:1440px;break-after:page;page-break-after:always;overflow:hidden;}
.page .card{position:relative;}
</style>
</head>
<body>
${pages}
</body>
</html>
`;
}

function write(cards, opts = {}) {
  const outDir = path.resolve(opts.out || opts.outDir || 'cards');
  fs.mkdirSync(outDir, { recursive: true });
  const htmls = [];
  const files = [];
  cards.forEach((card, i) => {
    const id = card.id || String(i + 1).padStart(2, '0');
    const html = render(card, { ...opts, outDir });
    const fp = path.join(outDir, id + '.html');
    fs.writeFileSync(fp, html);
    htmls.push(html);
    files.push(fp);
  });
  const allPath = path.join(outDir, 'all.html');
  fs.writeFileSync(allPath, allHtml(htmls));
  return { outDir, files, all: allPath };
}

function parseArgs(argv) {
  const args = { json: null, out: 'cards', window: '', brand: BRAND };
  const rest = argv.slice(2);
  for (let i = 0; i < rest.length; i++) {
    if (rest[i] === '--out') args.out = rest[++i];
    else if (rest[i] === '--window') args.window = rest[++i];
    else if (rest[i] === '--brand') args.brand = rest[++i];
    else if (!args.json) args.json = rest[i];
  }
  return args;
}

if (require.main === module) {
  const args = parseArgs(process.argv);
  if (!args.json) {
    console.error('用法：node scripts/share-kit.js cards.json --out out/cards --window "2025-11 至 2026-10"');
    process.exit(1);
  }
  const cards = JSON.parse(fs.readFileSync(args.json, 'utf8'));
  const list = Array.isArray(cards) ? cards : (cards.cards || []);
  const window = args.window || cards.window || '';
  const result = write(list, { out: args.out, window, brand: args.brand });
  console.log(result.outDir, result.files.length, 'cards', result.all);
}

module.exports = { render, write, allHtml, THEMES, BRAND, FOOTER_LEFT, esc, themeClass };
