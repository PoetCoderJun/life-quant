#!/usr/bin/env bash
# HTML → PDF（headless Chrome/Chromium 打印）。用法：scripts/render_pdf.sh report.html 人生投研_截至YYYY-MM-DD.pdf
# 需要：Chrome 或 Chromium；中文字体（macOS 自带苹方；Linux：sudo apt-get install -y fonts-noto-cjk）。
# 出图前可先运行 scripts/check_deps.sh。找不到浏览器时用环境变量 CHROME=/path/to/chrome。
set -euo pipefail
in="$(cd "$(dirname "$1")" && pwd)/$(basename "$1")"; out="$2"
for c in "${CHROME:-}" "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" "/Applications/Chromium.app/Contents/MacOS/Chromium" google-chrome chromium chromium-browser; do
  [ -n "$c" ] && { [ -x "$c" ] || command -v "$c" >/dev/null 2>&1; } && { bin="$c"; break; }
done
[ -n "${bin:-}" ] || { echo "找不到 Chrome/Chromium：macOS 装 Google Chrome；Linux 运行 sudo apt-get install -y chromium fonts-noto-cjk" >&2; exit 1; }
"$bin" --headless=new --disable-gpu --no-sandbox --no-pdf-header-footer --print-to-pdf="$out" "file://$in" 2>/dev/null
echo "$out"
