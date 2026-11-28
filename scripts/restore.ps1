[CmdletBinding()]
param([string]$DataPath)

. (Join-Path $PSScriptRoot 'Common.ps1')
Assert-TyporaClosed
if (-not $DataPath) { $DataPath = Join-Path $env:APPDATA 'Typora' }
$dataHome = Get-FullPath $DataPath
$manifestPath = Join-Path $dataHome 'ys-custom\manifest.json'
if (-not (Test-Path -LiteralPath $manifestPath)) { throw 'Clear Study backup manifest was not found.' }
$manifest = Get-Content -LiteralPath $manifestPath -Raw -Encoding UTF8 | ConvertFrom-Json
if (-not (Get-PropertyValue $manifest 'active' $true)) { Write-Output 'Clear Study has already been restored.'; return }
$layout = [pscustomobject]@{
    App=$manifest.app; Profile=Join-Path $dataHome 'profile.data'; Theme=Join-Path $dataHome 'themes\clear-study.css'
    Custom=Join-Path $dataHome 'ys-custom'
}
Assert-ManifestLayout $manifest $layout
$settings = Read-Profile $layout.Profile
$currentHash = (Get-FileHash -LiteralPath $layout.App -Algorithm SHA256).Hash.ToLowerInvariant()
if ($currentHash -eq $manifest.installedWindowSha256) {
    $appBytes = [IO.File]::ReadAllBytes((Join-Path $manifest.backup 'window.html'))
} else {
    # Preserve unrelated changes (including an app update) and remove only our marked loader.
    $appBytes = $script:Utf8.GetBytes((Remove-Loader ([IO.File]::ReadAllText($layout.App, $script:Utf8))))
}
foreach ($property in $manifest.oldSettings.PSObject.Properties) {
    if ($manifest.missingKeys -contains $property.Name) { $settings.PSObject.Properties.Remove($property.Name) }
    else { $settings | Add-Member -MemberType NoteProperty -Name $property.Name -Value $property.Value -Force }
}
$manifest | Add-Member -MemberType NoteProperty -Name active -Value $false -Force
$writes = @(
    @{Path=$layout.App; Bytes=$appBytes},
    @{Path=$layout.Profile; Bytes=Encode-Profile $settings},
    @{Path=$manifestPath; Bytes=$script:Utf8.GetBytes(($manifest | ConvertTo-Json -Depth 30))}
)
$oldTheme = Join-Path $manifest.backup 'clear-study.css'
if (Test-Path -LiteralPath $oldTheme) { $writes += @{Path=$layout.Theme; Bytes=[IO.File]::ReadAllBytes($oldTheme)} }
Set-FileTransaction $writes
Write-Output 'Original theme and display settings restored. Reopen Typora.'
Write-Output 'Backup files and inactive extension sources are retained in the Typora data directory.'
