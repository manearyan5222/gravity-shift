param(
    [Parameter(Mandatory = $true)]
    [string]$ZipPath
)

$ErrorActionPreference = "Stop"
$Root = Split-Path -Parent $PSScriptRoot
Set-Location $Root

Write-Host "[1/3] Installing Svara-TTS v1 voices + ultra-light warm speaker DSP + cleaning legacy edge-tts files..."
python scripts/install_svara_voices.py $ZipPath --clean-legacy

Write-Host "[2/3] Rebuilding gravity-shift-web-itchio.zip..."
python -c @"
import pathlib, zipfile
root = pathlib.Path('.')
out = root / 'gravity-shift-web-itchio.zip'
include_files = ['index.html', 'manifest.webmanifest', 'service-worker.js']
include_dirs = ['assets', 'src', 'styles', 'vendor']
with zipfile.ZipFile(out, 'w', zipfile.ZIP_DEFLATED) as zf:
    for f in include_files:
        p = root / f
        if p.exists():
            zf.write(p, f)
    for d in include_dirs:
        dp = root / d
        if dp.exists():
            for p in sorted(dp.rglob('*')):
                if p.is_file():
                    zf.write(p, p.relative_to(root).as_posix())
print(f'REBUILT {out.name}: {out.stat().st_size/1024/1024:.2f} MB')
"@

Write-Host "[3/3] Rebuilding signed gravity-shift.apk..."
powershell -ExecutionPolicy Bypass -File android/build_apk.ps1

Write-Host "ALL DONE! Upload gravity-shift-web-itchio.zip to itch.io and distribute gravity-shift.apk."
