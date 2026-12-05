#!/usr/bin/env sh
# Copies the third-party skills this repo bundles into skills/, at pinned commits, with their licences.
# Update a pin below, run `sh scripts/sync-upstream.sh`, review the diff, commit.
set -e
root="$(cd "$(dirname "$0")/.." && pwd)"
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT

# repo  commit  licence-files  skill-paths...  (path . = a repo whose root is the skill; it is named after the repo)
UPSTREAM='
bradautomates/claude-video 03ceb42f7fa2c4439aca01752118044baabffb8f LICENSE skills/watch
JuneYaooo/rea-video 14438825700334edff1292d09ede43dc4213018b LICENSE,NOTICE skills/rea-video
AustinZ21/cinematic-skills 0e5b3fe575740cd022d9ffdec7b7568684c885a5 LICENSE,NOTICE.md skills/shot-director skills/still-to-film
anthropics/skills c82f95bc9d46711013adb11f692bcd915f559ce0 - skills/webapp-testing
CloudAI-X/threejs-skills 0e181866f095b5f06d005133876e926515390d95 LICENSE skills/threejs-*
kelano86/reverse-video 0b4e1b329c38e7420aeb6d11488ab4c49ef90e7d - .
'

notice="$root/THIRD_PARTY.md"
{
  echo "# Third-party skills"
  echo
  echo "These skills are copied unchanged from their authors' repositories by \`scripts/sync-upstream.sh\`. Each folder keeps its original licence file. Credit and copyright belong to the authors."
  echo
  echo "| Skill | Source | Commit | Licence |"
  echo "|---|---|---|---|"
} > "$notice"

echo "$UPSTREAM" | while read -r repo sha licences paths; do
  [ -z "$repo" ] && continue
  src="$tmp/$(echo "$repo" | tr / _)"
  git clone -q --filter=blob:none --no-checkout "https://github.com/$repo.git" "$src"
  git -C "$src" checkout -q "$sha"
  licence="$(gh api "repos/$repo" --jq '.license.spdx_id // "see LICENSE"' 2>/dev/null || echo 'see LICENSE')"
  for pattern in $paths; do
    for dir in "$src"/$pattern; do
      name="$(basename "$dir")"
      [ "$pattern" = . ] && name="$(basename "$repo")"
      rm -rf "$root/skills/$name"
      cp -R "$dir" "$root/skills/$name"
      rm -rf "$root/skills/$name/.git"
      # Keep the repo-level licence/notice next to each copied skill (MIT and Apache-2.0 both require it).
      if [ "$licences" != "-" ]; then
        for f in $(echo "$licences" | tr , ' '); do cp "$src/$f" "$root/skills/$name/$f"; done
      fi
      [ -f "$root/skills/$name/LICENSE.txt" ] && [ "$licence" = "see LICENSE" ] && licence="see LICENSE.txt"
      echo "| \`$name\` | [$repo](https://github.com/$repo/tree/$sha/$( [ "$pattern" = . ] || echo "$(dirname "$pattern")/$name")) | \`$(echo "$sha" | cut -c1-7)\` | $licence |" >> "$notice"
      echo "synced $name from $repo@$(echo "$sha" | cut -c1-7)"
    done
  done
done
