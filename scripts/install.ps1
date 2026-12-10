[CmdletBinding()]
param([string]$TyporaPath, [string]$DataPath, [switch]$Check, [switch]$InitializeProfile)

. (Join-Path $PSScriptRoot 'Common.ps1')
$layout = Get-Layout $TyporaPath $DataPath
Assert-TyporaClosed
if (-not (Test-Path -LiteralPath $layout.App)) {
    throw 'Unsupported Typora package: resources\app\window.html was not found. No files were changed.'
}
$hadProfile = Test-Path -LiteralPath $layout.Profile -PathType Leaf
if (-not $hadProfile -and $InitializeProfile) { $settings = [pscustomobject]@{} }
else { $settings = Read-Profile $layout.Profile }
$html = Remove-Loader ([IO.File]::ReadAllText($layout.App, $script:Utf8))
$bodyEnd = $html.LastIndexOf('</body>', [StringComparison]::OrdinalIgnoreCase)
if ($bodyEnd -lt 0) { throw 'The Typora entry page has no closing body tag. No files were changed.' }
$root = Split-Path -Parent $PSScriptRoot
$files = @(
    @{Source=Join-Path $root 'src\typora-enhancements.js'; Path=Join-Path $layout.Custom 'typora-enhancements.js'},
    @{Source=Join-Path $root 'src\typora-structure.js'; Path=Join-Path $layout.Custom 'typora-structure.js'},
    @{Source=Join-Path $root 'src\typora-tables.js'; Path=Join-Path $layout.Custom 'typora-tables.js'},
    @{Source=Join-Path $root 'src\typora-caret.js'; Path=Join-Path $layout.Custom 'typora-caret.js'},
    @{Source=Join-Path $root 'src\typora-lists.js'; Path=Join-Path $layout.Custom 'typora-lists.js'},
    @{Source=Join-Path $root 'src\typora-files.js'; Path=Join-Path $layout.Custom 'typora-files.js'},
    @{Source=Join-Path $root 'src\typora-math.js'; Path=Join-Path $layout.Custom 'typora-math.js'},
    @{Source=Join-Path $root 'themes\clear-study.css'; Path=$layout.Theme}
)
foreach ($entry in $files) { if (-not (Test-Path -LiteralPath $entry.Source)) { throw "Package file missing: $($entry.Source)" } }
$manifest = $null
if (Test-Path -LiteralPath $layout.Manifest) {
    $previous = Get-Content -LiteralPath $layout.Manifest -Raw -Encoding UTF8 | ConvertFrom-Json
    if (Get-PropertyValue $previous 'active' $true) { Assert-ManifestLayout $previous $layout; $manifest = $previous }
}
if ($Check) {
    Write-Output ([pscustomobject]@{Status='Ready'; Typora=$layout.Home; Data=$layout.Data; Update=($null -ne $manifest)})
    return
}
if ($null -eq $manifest) {
    $stamp = (Get-Date -Format 'yyyyMMdd-HHmmss-fff') + '-' + [Guid]::NewGuid().ToString('N').Substring(0,8)
    $backup = Join-Path $layout.Custom ('backups\' + $stamp)
    New-Item -ItemType Directory -Path $backup -Force | Out-Null
    Copy-Item -LiteralPath $layout.App -Destination (Join-Path $backup 'window.html')
    if ($hadProfile) { Copy-Item -LiteralPath $layout.Profile -Destination (Join-Path $backup 'profile.data') }
    if (Test-Path -LiteralPath $layout.Theme) { Copy-Item -LiteralPath $layout.Theme -Destination (Join-Path $backup 'clear-study.css') }
    $oldSettings = [ordered]@{}; $missingKeys = @()
    foreach ($name in @('theme','zoomFactor','zoomLevel','customZoom')) {
        $oldSettings[$name] = Get-PropertyValue $settings $name
        if ($null -eq $settings.PSObject.Properties[$name]) { $missingKeys += $name }
    }
    $manifest = [pscustomobject]@{
        schemaVersion=2; created=$stamp; app=$layout.App; profile=$layout.Profile; theme=$layout.Theme; profileCreated=(-not $hadProfile)
        backup=$backup; oldSettings=[pscustomobject]$oldSettings; missingKeys=$missingKeys
        originalWindowSha256=(Get-FileHash -LiteralPath $layout.App -Algorithm SHA256).Hash.ToLowerInvariant()
    }
}
$targetScript = [Uri](Join-Path $layout.Custom 'typora-enhancements.js')
$loader = $script:StartMarker + "`n<script src=`"" + $targetScript.AbsoluteUri + "`"></script>`n" + $script:EndMarker + "`n"
$newHtml = $html.Insert($bodyEnd, $loader)
foreach ($entry in @{theme='clear-study.css'; zoomFactor=1; zoomLevel=0; customZoom=$false}.GetEnumerator()) {
    $settings | Add-Member -MemberType NoteProperty -Name $entry.Key -Value $entry.Value -Force
}
$version = ([IO.File]::ReadAllText((Join-Path $root 'VERSION'))).Trim()
$sha = [Security.Cryptography.SHA256]::Create()
try { $htmlHash = [BitConverter]::ToString($sha.ComputeHash($script:Utf8.GetBytes($newHtml))).Replace('-','').ToLowerInvariant() } finally { $sha.Dispose() }
foreach ($entry in @{active=$true; version=$version; installedWindowSha256=$htmlHash; schemaVersion=2}.GetEnumerator()) {
    $manifest | Add-Member -MemberType NoteProperty -Name $entry.Key -Value $entry.Value -Force
}
$writes = @()
foreach ($entry in $files) { $writes += @{Path=$entry.Path; Bytes=[IO.File]::ReadAllBytes($entry.Source)} }
$writes += @{Path=$layout.Profile; Bytes=Encode-Profile $settings}
$writes += @{Path=$layout.App; Bytes=$script:Utf8.GetBytes($newHtml)}
$writes += @{Path=$layout.Manifest; Bytes=$script:Utf8.GetBytes(($manifest | ConvertTo-Json -Depth 30))}
Set-FileTransaction $writes
Write-Output "Clear Study $version installed. Reopen Typora."
Write-Output "Backup: $($manifest.backup)"
