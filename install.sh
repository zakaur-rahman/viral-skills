#!/usr/bin/env sh
# Installs every skill in this repo for the current user in Claude Code, Codex and Google Antigravity.
# Run from the cloned repo:  sh install.sh
set -e
skills="$(cd "$(dirname "$0")" && pwd)/skills"
for dir in "$HOME/.claude/skills" "$HOME/.codex/skills" "$HOME/.gemini/config/skills"; do
  mkdir -p "$dir"
  count=0
  for src in "$skills"/*/; do
    name="$(basename "$src")"
    dest="$dir/$name"
    if [ -L "$dest" ]; then echo "Skipped $dest (it is a link you made; update its target instead)"; continue; fi
    rm -rf "$dest"
    cp -R "$src" "$dest"
    rm -rf "$dest/scripts/node_modules" # machine-specific; the skill reinstalls it on first use
    count=$((count + 1))
  done
  echo "Installed $count skills -> $dir"
done
echo "Done. Restart your agent (Claude Code / Codex / Antigravity). Needs Node 18+ and FFmpeg; Python 3.10+ for reference videos."
