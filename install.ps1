# Installs video-style-studio for the current user in Claude Code and Google Antigravity.
# Run from the cloned repo:  powershell -ExecutionPolicy Bypass -File install.ps1
$src = Join-Path $PSScriptRoot 'skills\video-style-studio'
foreach ($dir in "$HOME\.claude\skills", "$HOME\.gemini\config\skills") {
    $dest = Join-Path $dir 'video-style-studio'
    if (Test-Path $dest) {
        if ((Get-Item $dest).LinkType) { Write-Host "Skipped $dest (it is a link you made; update its target instead)"; continue }
        Remove-Item $dest -Recurse -Force
    }
    New-Item -ItemType Directory -Force $dir | Out-Null
    Copy-Item $src $dest -Recurse
    Write-Host "Installed -> $dest"
}
Write-Host "Done. Restart Claude Code / Antigravity. Needs Node 18+ and FFmpeg; the skill installs Playwright itself on first use."
