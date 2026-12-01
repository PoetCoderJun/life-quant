#!/usr/bin/env bash
# 检查出研报 PDF 和洞察卡所需的运行环境。全部就绪退出 0；有缺失退出 1，并打印安装提示。
set -u
ok=0
fail() { echo "缺失：$1" >&2; echo "  $2" >&2; ok=1; }
found() { echo "OK  $1"; }

chrome=""
for c in "${CHROME:-}" "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" "/Applications/Chromium.app/Contents/MacOS/Chromium" google-chrome chromium chromium-browser; do
  [ -n "$c" ] && { [ -x "$c" ] || command -v "$c" >/dev/null 2>&1; } && { chrome="$c"; break; }
done
if [ -n "$chrome" ]; then found "Chrome/Chromium ($chrome)"; else fail "Chrome 或 Chromium" "macOS 安装 Google Chrome；Linux：sudo apt-get install -y chromium。或设置 CHROME=/path/to/chrome"; fi

if command -v python3 >/dev/null 2>&1; then
  found "Python 3 ($(python3 -V 2>&1))"
  python3 -c "import openpyxl" 2>/dev/null && found "openpyxl" || fail "openpyxl" "pip install openpyxl  或  sudo apt-get install -y python3-openpyxl"
  python3 -c "import PIL" 2>/dev/null && found "Pillow（合订洞察卡 PDF）" || echo "提示：合订洞察卡 PDF 需要 Pillow：pip install pillow" >&2
else
  fail "Python 3" "安装 Python 3，并 pip install openpyxl pillow"
fi

if command -v node >/dev/null 2>&1; then found "Node.js ($(node -v))"; else fail "Node.js" "安装 Node.js（用于分析、图表和 HTML 拼装）"; fi

# CJK fonts: macOS PingFang, or Noto / Source Han on Linux
if [ "$(uname -s)" = "Darwin" ]; then
  found "中文字体（macOS，将使用苹方 PingFang）"
elif command -v fc-list >/dev/null 2>&1; then
  if fc-list :lang=zh 2>/dev/null | grep -qiE 'Noto Sans CJK|Noto Serif CJK|Source Han|WenQuanYi|PingFang'; then
    found "中文字体（已检测到 CJK 字体）"
  else
    fail "中文字体" "Linux：sudo apt-get install -y fonts-noto-cjk"
  fi
else
  echo "提示：未能检测字体列表。Linux 请确认已安装 fonts-noto-cjk。" >&2
fi

exit "$ok"
