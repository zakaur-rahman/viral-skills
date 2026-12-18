# Installs every skill in this repo for the current user in Claude Code, Codex and Google Antigravity.
# Run from the cloned repo:  powershell -ExecutionPolicy Bypass -File install.ps1
foreach ($dir in "$HOME\.claude\skills", "$HOME\.codex\skills", "$HOME\.gemini\config\skills") {
    New-Item -ItemType Directory -Force $dir | Out-Null
    foreach ($skill in Get-ChildItem (Join-Path $PSScriptRoot 'skills') -Directory) {
        $dest = Join-Path $dir $skill.Name
        if (Test-Path $dest) {
            if ((Get-Item $dest).LinkType) { Write-Host "Skipped $dest (it is a link you made; update its target instead)"; continue }
            Remove-Item $dest -Recurse -Force
        }
        # node_modules is machine-specific; the skill reinstalls it on first use.
        Copy-Item $skill.FullName $dest -Recurse -Exclude node_modules
        if (Test-Path "$dest\scripts\node_modules") { Remove-Item "$dest\scripts\node_modules" -Recurse -Force }
    }
    Write-Host "Installed $((Get-ChildItem (Join-Path $PSScriptRoot 'skills') -Directory).Count) skills -> $dir"
}
Write-Host "Done. Restart your agent (Claude Code / Codex / Antigravity). Needs Node 18+ and FFmpeg; Python 3.10+ for reference videos."
