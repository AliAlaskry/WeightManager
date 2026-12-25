param([string]$Repo = 'AliAlaskry/WeightManager')
$ErrorActionPreference = 'Stop'
$dir = Join-Path (Get-Location) '.signing'
if (Test-Path -LiteralPath $dir) { throw 'Signing directory already exists. Restore or reuse it; do not overwrite the key.' }
$existing = @(gh secret list --repo $Repo --json name --jq '.[].name')
if ($LASTEXITCODE -ne 0) { throw 'GitHub authentication failed.' }
if ($existing -contains 'WM_KEYSTORE_BASE64' -or $existing -contains 'WM_SIGN_PASS') {
    throw 'Signing secrets already exist. Preserve the existing signing identity.'
}
$keytool = (Get-Command keytool -ErrorAction SilentlyContinue).Source
if (!$keytool) {
    $keytool = 'C:\Program Files\Java\jdk-26.0.2.1\bin\keytool.exe'
}
if (!(Test-Path -LiteralPath $keytool)) { throw 'keytool is required.' }
New-Item -ItemType Directory -Path $dir | Out-Null
$bytes = [byte[]]::new(32)
[System.Security.Cryptography.RandomNumberGenerator]::Fill($bytes)
$pass = [Convert]::ToBase64String($bytes)
$key = Join-Path $dir 'weightmanager.p12'
try {
    $env:WM_SIGN_PASS = $pass
    & $keytool -genkeypair -alias weightmanager -keyalg RSA -keysize 3072 -validity 10000 -storetype PKCS12 -keystore $key -storepass:env WM_SIGN_PASS -keypass:env WM_SIGN_PASS -dname 'CN=WeightManager'
    if ($LASTEXITCODE -ne 0) { throw 'Key generation failed.' }
    ConvertTo-SecureString $pass -AsPlainText -Force | ConvertFrom-SecureString |
        Set-Content -LiteralPath (Join-Path $dir 'password.dpapi')
    [Convert]::ToBase64String([IO.File]::ReadAllBytes($key)) | gh secret set WM_KEYSTORE_BASE64 --repo $Repo
    if ($LASTEXITCODE -ne 0) { throw 'Keystore secret upload failed.' }
    $pass | gh secret set WM_SIGN_PASS --repo $Repo
    if ($LASTEXITCODE -ne 0) { throw 'Password secret upload failed.' }
} finally {
    Remove-Item Env:WM_SIGN_PASS -ErrorAction SilentlyContinue
    $pass = $null
}
Write-Host 'Signing key created and repository secrets configured. Back up the keystore and its password securely.'
