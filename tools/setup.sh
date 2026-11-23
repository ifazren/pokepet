#!/bin/sh
# pokepet setup: fetches what the repository does not ship, into the user's own data folder.
#   1. the Pokémon sprites (animated Showdown GIFs from PokeAPI's sprite collection on GitHub,
#      with the jsDelivr mirror of the same repository as a fallback), listed in sprites.tsv
#   2. Electron for the desktop window, pinned to the version in window/package.json
# Safe to run again: it skips what is already there and only retries what failed.
# Usage: sh setup.sh <data folder, e.g. ~/.pokepet>
set -u

DATA="${1:?usage: setup.sh <data folder>}"
HERE="$(cd "$(dirname "$0")" && pwd)"
ROOT="$(dirname "$HERE")"
SPRITES="$DATA/sprites"
RUNTIME="$DATA/runtime"
ELECTRON_VERSION="$(sed -n 's/.*"electron": *"\([0-9.]*\)".*/\1/p' "$ROOT/window/package.json")"
PRIMARY="https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/showdown"
MIRROR="https://cdn.jsdelivr.net/gh/PokeAPI/sprites@master/sprites/pokemon/other/showdown"

mkdir -p "$SPRITES" "$RUNTIME"

# One run at a time, even when several chats start setup at the same moment: creating a folder is
# atomic, so only one run gets the lock. A lock older than 15 minutes is a dead run's.
LOCK="$DATA/setup.lock"
if ! mkdir "$LOCK" 2>/dev/null; then
  if [ -n "$(find "$LOCK" -maxdepth 0 -mmin +15 2>/dev/null)" ]; then
    rmdir "$LOCK" 2>/dev/null; mkdir "$LOCK" 2>/dev/null || { echo "another setup is running"; exit 0; }
  else
    echo "another setup is running"; exit 0
  fi
fi
trap 'rmdir "$LOCK" 2>/dev/null' EXIT

rm -f "$DATA/setup.done"
echo "pokepet setup → $DATA"

# 1. sprites
got=0; have=0; failed=""
while IFS="$(printf '\t')" read -r file path; do
  [ -n "$file" ] || continue
  out="$SPRITES/$file.gif"
  if [ -s "$out" ]; then have=$((have + 1)); continue; fi
  if curl -fsSL --retry 2 --max-time 60 -o "$out.$$.part" "$PRIMARY/$path.gif" ||
     curl -fsSL --retry 2 --max-time 60 -o "$out.$$.part" "$MIRROR/$path.gif"; then
    mv "$out.$$.part" "$out"; got=$((got + 1))
  else
    rm -f "$out.$$.part"; failed="$failed $file"
  fi
done < "$HERE/sprites.tsv"
echo "sprites: $got downloaded, $have already there"
[ -z "$failed" ] || echo "sprites that failed (run /pokepet setup again later):$failed"

# 2. Electron for the desktop window (macOS)
APP="$RUNTIME/node_modules/electron/dist/Electron.app"
if [ -d "$APP" ]; then
  echo "electron: already installed"
elif ! command -v npm >/dev/null 2>&1; then
  echo "electron: npm not found — install Node.js (https://nodejs.org), then run /pokepet setup again"
else
  echo "electron: installing $ELECTRON_VERSION"
  # the runtime folder gets its own package.json: without one, npm climbs to the nearest parent
  # that has one (e.g. a package.json in the home folder) and installs there instead
  [ -f "$RUNTIME/package.json" ] || echo '{ "name": "pokepet-runtime", "private": true }' > "$RUNTIME/package.json"
  (cd "$RUNTIME" && npm install --prefix "$RUNTIME" --no-audit --no-fund --no-save "electron@$ELECTRON_VERSION" >> "$DATA/npm.log" 2>&1)
  # some npm setups skip Electron's own download step; run it directly when the app is missing
  [ -d "$APP" ] || (cd "$RUNTIME/node_modules/electron" 2>/dev/null && node install.js >/dev/null 2>&1)
  [ -d "$APP" ] && echo "electron: installed" || echo "electron: install failed — run /pokepet setup again"
fi

[ -z "$failed" ] && [ -d "$APP" ] && date > "$DATA/setup.done"

# open the pet window (it keeps a single instance, so this is harmless if one is open)
[ -d "$APP" ] && [ "$(uname)" = Darwin ] && /usr/bin/open -n -g -a "$APP" --args "$ROOT/window"
echo "done"
