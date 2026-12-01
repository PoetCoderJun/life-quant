# 洞察卡套件

给「人生投研」做可转发竖屏卡。视觉是满版色 + 场景图 + 颗粒质感 + 超大展示字体。不要改成浅灰底加白色 KPI 卡片。

## 文件

- `card.css`：字体、版式、九种色板（`theme-wine` / `clay` / `olive` / `teal` / `garnet` / `ink` / `navy` / `moss` / `paper`）
- `card-template.html`：单卡骨架，由 `scripts/share-kit.js` 填写
- `fonts/`：Smiley Sans、Big Shoulders Display、Anton，以及各自的 OFL 许可证
- `tex/`：通用颗粒叠层（不是某个人的插画）

不要把某一次交付里的场景插画或用户文案放进这个目录。

## 怎么填一张卡

先为这张卡的结论生成一张场景图（毛毡、拼贴、插画都可以），**不要让绘图模型写数字或标题**。然后写一条记录：

```json
{
  "id": "01-persona",
  "theme": "wine",
  "scene": "scenes/01-persona.jpg",
  "kicker": "消费人格",
  "title": "可自称的短称号",
  "hook": "一句会想截图的话",
  "lines": ["再用一两句把事实说死。默认脱敏：只写比例、排名、类别。"],
  "whisper": "可选的小字补充",
  "stamp": "可选印章",
  "hero": "",
  "unit": "",
  "size": ""
}
```

字段含义：

| 字段 | 作用 |
|---|---|
| `id` | 文件名（如 `01-persona`），建议两位数字开头，方便排序 |
| `theme` | 上表九种色板之一，可写 `wine` 或 `theme-wine` |
| `scene` | 场景图路径；没有时只用满版色 |
| `kicker` | 左上角小标签 |
| `title` | 超大标题（封面称号或一句短钩子） |
| `hook` | 标题上下的钩子句 |
| `hero` / `unit` | 超大数字（完整版才用金额）和它的单位说明 |
| `lines` | 一两句正文，也可写成字符串 |
| `whisper` | 更小的补充句 |
| `stamp` | 倾斜印章 |
| `size` | 可选字号微调：`title-lg` / `title-md` / `title-sm` / `hook-lg` / `hero-xl` / `hero-lg` / `hero-md` / `hero-sm`，可空格组合 |
| `footer_left` / `footer_right` | 一般不用改。默认左「AI 自动记账 · 一句话生成」，右「人生投研 · {分析窗口}」 |
| `paper` | `true` 时用纸质颗粒（`theme-paper` 默认已开） |

缺的字段不会输出空标签。页脚分析窗口用命令行 `--window` 统一传入。

```bash
node scripts/share-kit.js cards.json --out out/cards --window "2025-11 至 2026-10"
scripts/render_card.sh out/cards/
# 写出各张 PNG，以及 人生投研_洞察卡.pdf
```

完整版文件名加 `_完整`，例如 `人生投研_洞察卡_完整.pdf`：

```bash
CARD_PDF_NAME=人生投研_洞察卡_完整.pdf scripts/render_card.sh out/cards-full/
```

`share-kit.js` 会把字体和颗粒纹理改写成绝对 `file://` 路径，方便 Chrome 直接打开输出目录里的 HTML。单卡 HTML 的占位结构也可以手写，但 CSS 请继续引用本套件，不要另起一套。
