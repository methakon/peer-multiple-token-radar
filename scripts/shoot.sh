#!/usr/bin/env bash
# Render the three dashboard screenshots the gate requires, from the dashboard's own files.
#
# The gate asks for 3 or 4 screenshots of at most 512 KiB each, long side at most 1440 and short side
# at least 800, and it compares them against the entry they claim to show. So they must be real renders
# of this dashboard on this snapshot, taken from the same out/ the entry ships, not mock-ups:
#
#   1-board.png     the board's default view: the lede, the controls and the ranked table
#   2-detail.png    one protocol's detail drawer, opened the way a reader opens it
#   3-filtered.png  a filtered view: a category picked and a search term applied
#
# Chromium renders out/dashboard/index.html from disk. Screenshots are written into both out/screenshots
# (what the scorer reads back out of /output) and screenshots/ (the copy the entry commits).
set -euo pipefail

HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT="$(cd "$HERE/.." && pwd)"
OUT="${MAKEFUN_OUTPUT_DIR:-$ROOT/out}"
SHOTS="$ROOT/screenshots"
TARGETS="$OUT/screenshots"
SNAP="${1:-$ROOT/../token-radar-01-kit/input/snapshot.json}"
CHROME="${CHROME_BIN:-chromium-browser}"

# The gate's caps: 512 KiB a file, long side <= 1440, short side >= 800.
WIDTH=1440
HEIGHT=1200

rm -rf "$OUT" && mkdir -p "$OUT"
MAKEFUN_OUTPUT_DIR="$OUT" node "$ROOT/main.ts" --input "$SNAP"
mkdir -p "$SHOTS" "$TARGETS"

# Chromium refuses to write into a directory it was not given; --no-sandbox is required as root/opc here.
shoot() {
  local hash="$1" name="$2" height="${3:-$HEIGHT}"
  local url="file://$OUT/dashboard/index.html${hash}"
  "$CHROME" --headless --disable-gpu --no-sandbox --hide-scrollbars \
    --force-device-scale-factor=1 --virtual-time-budget=4000 \
    --window-size="${WIDTH},${height}" --screenshot="$TARGETS/$name" "$url" >/dev/null 2>&1
  if [ ! -s "$TARGETS/$name" ]; then
    echo "screenshot $name was not written" >&2
    exit 1
  fi
  cp "$TARGETS/$name" "$SHOTS/$name"
  local bytes
  bytes=$(stat -c %s "$TARGETS/$name")
  if [ "$bytes" -gt 524288 ]; then
    echo "screenshot $name is $bytes bytes, over the gate's 512 KiB cap" >&2
    exit 1
  fi
  echo "wrote screenshots/$name ($bytes bytes)"
}

# The board's default view: header, lede, controls and the top of the ranked table.
shoot "" "1-board.png" 1200
# A protocol's detail drawer, opened by hash so it needs no interaction.
shoot "#p=coinbase-bridge" "2-detail.png" 1200
# A filtered view: one category chosen, so the table and the count both change.
shoot "#category=Bridge&q=bridge" "3-filtered.png" 1200

echo "dashboard: 3 screenshots re-rendered from $OUT/dashboard into $SHOTS"
