#!/usr/bin/env bash
# HTML 洞察卡 → PNG 或合订 PDF。用法：
#   scripts/render_card.sh card.html card.png
#   scripts/render_card.sh all.html 人生投研_洞察卡.pdf
#   scripts/render_card.sh cards-dir/          # 目录里每个单卡 .html 出一张同名 PNG，并把 PNG 合订为 人生投研_洞察卡.pdf
# 需要：Chrome 或 Chromium；中文字体（与 render_pdf.sh 相同）。合订 PDF 优先用 Python + Pillow 按 1080×1440 拼页。
# 出图前可先运行 scripts/check_deps.sh。
set -euo pipefail
in="$1"
out="${2:-}"
for c in "${CHROME:-}" "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" "/Applications/Chromium.app/Contents/MacOS/Chromium" google-chrome chromium chromium-browser; do
  [ -n "$c" ] && { [ -x "$c" ] || command -v "$c" >/dev/null 2>&1; } && { bin="$c"; break; }
done
[ -n "${bin:-}" ] || { echo "找不到 Chrome/Chromium：macOS 装 Google Chrome；Linux 运行 sudo apt-get install -y chromium fonts-noto-cjk" >&2; exit 1; }

shot() {
  "$bin" --headless=new --disable-gpu --no-sandbox --hide-scrollbars \
    --force-device-scale-factor=2 --window-size=1080,1440 \
    --virtual-time-budget=8000 \
    --screenshot="$2" "file://$1" 2>/dev/null
  echo "$2"
}
topdf() {
  "$bin" --headless=new --disable-gpu --no-sandbox --no-pdf-header-footer \
    --print-to-pdf="$2" "file://$1" 2>/dev/null
  echo "$2"
}
stitch() {
  # $1 = directory, $2 = output pdf
  python3 - "$1" "$2" << 'PY'
import sys
from pathlib import Path
try:
    from PIL import Image
except ImportError:
    sys.exit(2)
d = Path(sys.argv[1])
out = Path(sys.argv[2])
pages = sorted(p for p in d.glob("*.png") if p.name != "all.png")
# Prefer numbered cards like 01-foo.png
pref = [p for p in pages if p.stem[:2].isdigit()]
pages = pref or pages
if not pages:
    sys.exit(3)
ims = [Image.open(p).convert("RGB") for p in pages]
ims[0].save(out, save_all=True, append_images=ims[1:], resolution=144)
print(out)
PY
}

if [ -d "$in" ]; then
  dir="$(cd "$in" && pwd)"
  shopt -s nullglob
  for f in "$dir"/*-*.html; do
    shot "$f" "${f%.html}.png"
  done
  pdf="$dir/${CARD_PDF_NAME:-人生投研_洞察卡.pdf}"
  if stitch "$dir" "$pdf"; then
    exit 0
  elif [ -f "$dir/all.html" ]; then
    topdf "$dir/all.html" "$pdf"
  else
    echo "无法合订 PDF：需要 Python + Pillow，或目录里提供 all.html" >&2
    exit 1
  fi
  exit 0
fi

in="$(cd "$(dirname "$in")" && pwd)/$(basename "$in")"
if [ -z "$out" ]; then echo "用法：render_card.sh card.html card.png|cards.pdf  或  render_card.sh 目录/" >&2; exit 1; fi
# If relative out, keep it relative to cwd (already provided by caller)
case "$out" in
  *.pdf) topdf "$in" "$out" ;;
  *)     shot "$in" "$out" ;;
esac
