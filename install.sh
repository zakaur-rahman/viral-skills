#!/usr/bin/env sh
# Installs video-style-studio for the current user in Claude Code and Google Antigravity.
# Run from the cloned repo:  sh install.sh
set -e
src="$(cd "$(dirname "$0")" && pwd)/skills/video-style-studio"
for dir in "$HOME/.claude/skills" "$HOME/.gemini/config/skills"; do
  dest="$dir/video-style-studio"
  if [ -L "$dest" ]; then echo "Skipped $dest (it is a link you made; update its target instead)"; continue; fi
  rm -rf "$dest"
  mkdir -p "$dir"
  cp -R "$src" "$dest"
  echo "Installed -> $dest"
done
echo "Done. Restart Claude Code / Antigravity. Needs Node 18+ and FFmpeg; the skill installs Playwright itself on first use."
