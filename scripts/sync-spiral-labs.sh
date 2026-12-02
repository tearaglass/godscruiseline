#!/bin/sh
# Copy the Spiral Lab runtime files into this site.
# The source repos are private, so the site serves copies.
#
# Usage: scripts/sync-spiral-labs.sh <path-to-spiral-lab> <path-to-spiral-lab-shader>
# Run from the site root, then commit the result.
set -eu

if [ $# -ne 2 ]; then
  echo "Usage: $0 <spiral-lab dir> <spiral-lab-shader dir>" >&2
  exit 1
fi

copy() {
  src=$1; dest=$2; shift 2
  mkdir -p "$dest"
  for file in "$@"; do
    cp "$src/$file" "$dest/$file"
  done
  echo "Copied $# files from $src at $(git -C "$src" rev-parse --short HEAD) to $dest/"
}

# 2D instrument (app.js is an unused legacy file and is left out).
copy "$1" spiral-lab \
  index.html style.css instrument.css instrument.js config.js geometry.js \
  materials.js renderer.js recording.js scenes.js

# Shader instrument: the same list shader-export.js packs into its ZIP.
copy "$2" spiral-lab-shader \
  index.html shader-instrument.js shader-config.js shader-renderer.js \
  shader-sources.js shader-export.js config.js scenes.js renderer.js \
  geometry.js materials.js recording.js style.css instrument.css
