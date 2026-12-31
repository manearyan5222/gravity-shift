$ErrorActionPreference = "Stop"

$ProjRoot = Split-Path -Parent $PSScriptRoot
$AndroidDir = $PSScriptRoot
$SdkDir = Join-Path $env:LOCALAPPDATA "Android\Sdk"
$PlatformJar = Join-Path $SdkDir "platforms\android-35\android.jar"
$BuildTools = Join-Path $SdkDir "build-tools\35.0.0"

$Aapt2 = Join-Path $BuildTools "aapt2.exe"
$D8 = Join-Path $BuildTools "d8.bat"
$ZipAlign = Join-Path $BuildTools "zipalign.exe"
$ApkSigner = Join-Path $BuildTools "apksigner.bat"

if (!(Test-Path $PlatformJar)) { throw "Missing $PlatformJar" }
if (!(Test-Path $Aapt2)) { throw "Missing $Aapt2" }

Write-Host "1. Syncing web assets into android/assets/www..."
$WwwDir = Join-Path $AndroidDir "assets\www"
if (Test-Path $WwwDir) { Remove-Item -Recurse -Force $WwwDir }
New-Item -ItemType Directory -Force -Path $WwwDir | Out-Null
Copy-Item (Join-Path $ProjRoot "index.html") (Join-Path $WwwDir "index.html")
if (Test-Path (Join-Path $ProjRoot "bt_controller.html")) {
    Copy-Item (Join-Path $ProjRoot "bt_controller.html") (Join-Path $WwwDir "bt_controller.html")
}
if (Test-Path (Join-Path $ProjRoot "controller.html")) {
    Copy-Item (Join-Path $ProjRoot "controller.html") (Join-Path $WwwDir "controller.html")
}
foreach ($folder in @("assets", "styles", "src", "vendor")) {
    $srcFolder = Join-Path $ProjRoot $folder
    if (Test-Path $srcFolder) {
        Copy-Item -Recurse $srcFolder (Join-Path $WwwDir $folder)
    }
}

$BuildDir = Join-Path $AndroidDir "build"
if (Test-Path $BuildDir) { Remove-Item -Recurse -Force $BuildDir }
$GenDir = Join-Path $BuildDir "gen"
$ClassesDir = Join-Path $BuildDir "classes"
$DexDir = Join-Path $BuildDir "dex"
New-Item -ItemType Directory -Force -Path $GenDir, $ClassesDir, $DexDir | Out-Null

Write-Host "2. Compiling resources with aapt2..."
$ResZip = Join-Path $BuildDir "res.zip"
& $Aapt2 compile --dir (Join-Path $AndroidDir "res") -o $ResZip
if ($LASTEXITCODE -ne 0) { throw "aapt2 compile failed" }

Write-Host "3. Linking APK & generating R.java..."
$UnalignedApk = Join-Path $BuildDir "unaligned.apk"
& $Aapt2 link -o $UnalignedApk -I $PlatformJar `
    --manifest (Join-Path $AndroidDir "AndroidManifest.xml") `
    -A (Join-Path $AndroidDir "assets") `
    --java $GenDir `
    -R $ResZip `
    --auto-add-overlay
if ($LASTEXITCODE -ne 0) { throw "aapt2 link failed" }

Write-Host "4. Compiling Java sources..."
$JavaFiles = @(Get-ChildItem -Path $GenDir, (Join-Path $AndroidDir "src") -Recurse -Filter "*.java" | ForEach-Object { $_.FullName })
& javac -source 8 -target 8 -Xlint:-options -classpath $PlatformJar -d $ClassesDir @JavaFiles
if ($LASTEXITCODE -ne 0) { throw "javac failed" }

Write-Host "5. Converting bytecode to DEX via d8..."
$ClassFiles = @(Get-ChildItem -Path $ClassesDir -Recurse -Filter "*.class" | ForEach-Object { $_.FullName })
& $D8 --lib $PlatformJar --min-api 24 --output $DexDir @ClassFiles
if ($LASTEXITCODE -ne 0) { throw "d8 failed" }

Write-Host "6. Injecting classes.dex into APK..."
$ClassesDex = Join-Path $DexDir "classes.dex"
python -c "import zipfile; z = zipfile.ZipFile(r'$UnalignedApk', 'a', zipfile.ZIP_DEFLATED); z.write(r'$ClassesDex', 'classes.dex'); z.close()"
if ($LASTEXITCODE -ne 0) { throw "Failed to add classes.dex" }

Write-Host "7. Aligning APK..."
$AlignedApk = Join-Path $BuildDir "aligned.apk"
& $ZipAlign -f -p 4 $UnalignedApk $AlignedApk
if ($LASTEXITCODE -ne 0) { throw "zipalign failed" }

$KsPass = $env:GS_KEYSTORE_PASS
if ([string]::IsNullOrWhiteSpace($KsPass)) {
    throw "Set GS_KEYSTORE_PASS environment variable before building/signing the APK."
}

$Keystore = Join-Path $AndroidDir "gravity-shift.keystore"
if (!(Test-Path $Keystore)) {
    Write-Host "8. Generating signing keystore..."
    & keytool -genkeypair -v -keystore $Keystore -alias gravityshift `
        -keyalg RSA -keysize 2048 -validity 10000 `
        -storepass $KsPass -keypass $KsPass `
        -dname "CN=Aryan Mane, OU=GameDev, O=GravityShift, L=India, S=MH, C=IN"
    if ($LASTEXITCODE -ne 0) { throw "keytool failed" }
}

$OutApk = Join-Path $ProjRoot "gravity-shift.apk"
Write-Host "9. Signing APK -> $OutApk..."
& $ApkSigner sign --ks $Keystore --ks-pass "pass:$KsPass" --key-pass "pass:$KsPass" --out $OutApk $AlignedApk
if ($LASTEXITCODE -ne 0) { throw "apksigner sign failed" }

Write-Host "10. Verifying APK signature..."
& $ApkSigner verify --print-certs $OutApk
if ($LASTEXITCODE -ne 0) { throw "apksigner verify failed" }

Get-Item $OutApk | Select-Object FullName, Length
