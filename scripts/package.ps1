param([switch]$SkipBuild)
$ErrorActionPreference = 'Stop'
$repoRoot = Split-Path -Parent $PSScriptRoot
$package = Get-Content -Raw -LiteralPath (Join-Path $repoRoot 'package.json') | ConvertFrom-Json
if (-not $SkipBuild) { Push-Location $repoRoot; try { npm run build } finally { Pop-Location } }
$distPath = Join-Path $repoRoot 'dist'
if (-not (Test-Path -LiteralPath (Join-Path $distPath 'manifest.json'))) { throw 'dist/manifest.json is missing.' }
$artifactDir = Join-Path $repoRoot 'artifacts'
New-Item -ItemType Directory -Force -Path $artifactDir | Out-Null
$zipPath = Join-Path $artifactDir ("my-translate-{0}.zip" -f $package.version)
if (Test-Path -LiteralPath $zipPath) { Remove-Item -LiteralPath $zipPath }
Compress-Archive -Path (Join-Path $distPath '*') -DestinationPath $zipPath -CompressionLevel Optimal
Write-Host "Created $zipPath"
