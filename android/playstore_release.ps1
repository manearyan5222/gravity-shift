<#
  Play Store Release Builder Script for GRAVITY SHIFT
  ---------------------------------------------------
  Produces a Play-Store-ready signed build targeting API 36 with HTTPS-only manifest.
  NEVER commit keystore files or real passwords to source control.

  Required Environment Variables:
    GS_UPLOAD_KEYSTORE   - Path to your private upload .jks / .keystore file
    GS_KEY_ALIAS         - Key alias inside the keystore (e.g. gravityshift-upload)
    GS_STORE_PASS        - Keystore password
    GS_KEY_PASS          - Key password (defaults to GS_STORE_PASS if omitted)

  Optional:
    BUNDLETOOL_JAR       - Path to bundletool-all-*.jar for packaging .aab directly
#>
$ErrorActionPreference = "Stop"

$ProjRoot = Split-Path -Parent $PSScriptRoot
$AndroidDir = $PSScriptRoot
$SdkDir = Join-Path $env:LOCALAPPDATA "Android\Sdk"
$PlatformJar = Join-Path $SdkDir "platforms\android-36\android.jar"
$BuildTools = Join-Path $SdkDir "build-tools\36.0.0"
if (!(Test-Path $BuildTools)) {
    $BuildTools = Join-Path $SdkDir "build-tools\35.0.0"
}

if (!(Test-Path $PlatformJar)) {
    Write-Host "[ACTION NEEDED] Android SDK platform android-36 is not installed yet." -ForegroundColor Yellow
    Write-Host "Install it via Android Studio SDK Manager OR run:"
    Write-Host "  sdkmanager `"platforms;android-36`" `"build-tools;36.0.0`""
    exit 2
}

$Keystore = $env:GS_UPLOAD_KEYSTORE
$Alias = if ($env:GS_KEY_ALIAS) { $env:GS_KEY_ALIAS } else { "gravityshift-upload" }
$StorePass = $env:GS_STORE_PASS
$KeyPass = if ($env:GS_KEY_PASS) { $env:GS_KEY_PASS } else { $StorePass }

if (!$Keystore -or !(Test-Path $Keystore) -or !$StorePass) {
    Write-Host "[ACTION NEEDED] Set GS_UPLOAD_KEYSTORE and GS_STORE_PASS env vars before running." -ForegroundColor Yellow
    Write-Host "To generate a NEW private Play Store upload keystore (keep safe & private!):"
    Write-Host "  keytool -genkeypair -v -keystore C:\secure\gravityshift-upload.jks -alias gravityshift-upload -keyalg RSA -keysize 2048 -validity 10000"
    exit 3
}

$Aapt2 = Join-Path $BuildTools "aapt2.exe"
$D8 = Join-Path $BuildTools "d8.bat"
$ZipAlign = Join-Path $BuildTools "zipalign.exe"
$ApkSigner = Join-Path $BuildTools "apksigner.bat"

Write-Host "1. Syncing web assets..."
$WwwDir = Join-Path $AndroidDir "assets\www"
if (Test-Path $WwwDir) { Remove-Item -Recurse -Force $WwwDir }
New-Item -ItemType Directory -Force -Path $WwwDir | Out-Null
Copy-Item (Join-Path $ProjRoot "index.html") (Join-Path $WwwDir "index.html")
foreach ($item in @("manifest.webmanifest", "service-worker.js")) {
    $srcItem = Join-Path $ProjRoot $item
    if (Test-Path $srcItem) { Copy-Item $srcItem (Join-Path $WwwDir $item) }
}
foreach ($folder in @("assets", "styles", "src", "vendor")) {
    $srcFolder = Join-Path $ProjRoot $folder
    if (Test-Path $srcFolder) { Copy-Item -Recurse $srcFolder (Join-Path $WwwDir $folder) }
}

$BuildDir = Join-Path $AndroidDir "build_release"
if (Test-Path $BuildDir) { Remove-Item -Recurse -Force $BuildDir }
$GenDir = Join-Path $BuildDir "gen"
$ClassesDir = Join-Path $BuildDir "classes"
$DexDir = Join-Path $BuildDir "dex"
New-Item -ItemType Directory -Force -Path $GenDir, $ClassesDir, $DexDir | Out-Null

Write-Host "2. Compiling resources with aapt2 (API 36)..."
$ResZip = Join-Path $BuildDir "res.zip"
& $Aapt2 compile --dir (Join-Path $AndroidDir "res") -o $ResZip
if ($LASTEXITCODE -ne 0) { throw "aapt2 compile failed" }

$UseProto = [bool]($env:BUNDLETOOL_JAR -and (Test-Path $env:BUNDLETOOL_JAR))
$UnalignedOut = Join-Path $BuildDir "base.apk"
& $Aapt2 link -o $UnalignedOut -I $PlatformJar `
    --manifest (Join-Path $AndroidDir "AndroidManifest.release.xml") `
    -A (Join-Path $AndroidDir "assets") `
    --java $GenDir `
    -R $ResZip `
    --auto-add-overlay `
    $(if ($UseProto) { "--proto-format" })
if ($LASTEXITCODE -ne 0) { throw "aapt2 link failed" }

Write-Host "3. Compiling Java sources & DEX..."
$JavaFiles = @(Get-ChildItem -Path $GenDir, (Join-Path $AndroidDir "src") -Recurse -Filter "*.java" | ForEach-Object { $_.FullName })
& javac -source 8 -target 8 -Xlint:-options -classpath $PlatformJar -d $ClassesDir @JavaFiles
if ($LASTEXITCODE -ne 0) { throw "javac failed" }
$ClassFiles = @(Get-ChildItem -Path $ClassesDir -Recurse -Filter "*.class" | ForEach-Object { $_.FullName })
& $D8 --lib $PlatformJar --min-api 24 --output $DexDir @ClassFiles
if ($LASTEXITCODE -ne 0) { throw "d8 failed" }

if ($UseProto) {
    Write-Host "4. Building Play Store .aab via bundletool..."
    $BaseZip = Join-Path $BuildDir "base.zip"
    $OutAab = Join-Path $ProjRoot "gravity-shift-release.aab"
    python -c "import os, zipfile; src=r'$UnalignedOut'; dst=r'$BaseZip'; dex=r'$DexDir\classes.dex'; z_in=zipfile.ZipFile(src,'r'); z_out=zipfile.ZipFile(dst,'w',zipfile.ZIP_DEFLATED); [z_out.writestr(('manifest/' + n) if n=='AndroidManifest.xml' else n, z_in.read(n)) for n in z_in.namelist()]; z_out.write(dex,'dex/classes.dex'); z_in.close(); z_out.close()"
    if ($LASTEXITCODE -ne 0) { throw "Failed to prepare base.zip" }
    & java -jar $env:BUNDLETOOL_JAR build-bundle --modules=$BaseZip --output=$OutAab --overwrite
    if ($LASTEXITCODE -ne 0) { throw "bundletool build-bundle failed" }
    & jarsigner -keystore $Keystore -storepass $StorePass -keypass $KeyPass $OutAab $Alias
    if ($LASTEXITCODE -ne 0) { throw "jarsigner failed" }
    Write-Host "SUCCESS -> Signed Play Store Bundle: $OutAab" -ForegroundColor Green
} else {
    Write-Host "4. Packaging signed release APK (set BUNDLETOOL_JAR to emit .aab directly)..."
    python -c "import zipfile; z=zipfile.ZipFile(r'$UnalignedOut','a',zipfile.ZIP_DEFLATED); z.write(r'$DexDir\classes.dex','classes.dex'); z.close()"
    $AlignedApk = Join-Path $BuildDir "aligned.apk"
    & $ZipAlign -f -p 4 $UnalignedOut $AlignedApk
    $OutApk = Join-Path $ProjRoot "gravity-shift-release.apk"
    & $ApkSigner sign --ks $Keystore --ks-key-alias $Alias --ks-pass "pass:$StorePass" --key-pass "pass:$KeyPass" --out $OutApk $AlignedApk
    & $ApkSigner verify --print-certs $OutApk
    Write-Host "SUCCESS -> Signed Release APK: $OutApk" -ForegroundColor Green
}
