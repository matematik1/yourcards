#!/usr/bin/env bash
# Знімає картинки для чатів (assets/og/*.jpg і assets/og.png). Потрібні запущений npm start, Chrome і Python з Pillow.
# Запуск: tools/og.sh [мова] ["привід привід"]
set -eu
cd "$(dirname "$0")/.."
chrome="${CHROME:-/c/Program Files/Google/Chrome/Application/chrome.exe}"
work="$(mktemp -d)"
mkdir -p assets/og
snap() { # мова привід
  timeout 40 "$chrome" --headless=new --disable-gpu --hide-scrollbars --user-data-dir="$(cygpath -w "$work" 2>/dev/null || echo "$work")/p-$1-$2" \
    --window-size=1200,630 --virtual-time-budget=3500 --screenshot="$(cygpath -w "$work" 2>/dev/null || echo "$work")/$1-$2.png" \
    "http://localhost:8080/tests/og.html?lang=$1&template=$2" >/dev/null 2>&1
}
for lang in ${1:-uk ru en}; do
  for id in ${2:-months birthday love newyear thanks flowers sorry miss getwell success wedding easter}; do
    snap "$lang" "$id" &
    while [ "$(jobs -rp | wc -l)" -ge 3 ]; do wait -n; done
  done
done
wait
python -c "
import glob, os, sys
from PIL import Image
for f in glob.glob(sys.argv[1] + '/*.png'):
    Image.open(f).convert('RGB').save('assets/og/' + os.path.basename(f)[:-4] + '.jpg', quality=84, optimize=True, progressive=True)
" "$(cygpath -w "$work" 2>/dev/null || echo "$work")"
rm -rf "$work"
