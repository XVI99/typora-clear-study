# Run only against isolated fixtures under the system temp directory.
$ErrorActionPreference = 'Stop'
Set-StrictMode -Version 2.0
$root = Split-Path -Parent $PSScriptRoot
. (Join-Path $root 'scripts\Common.ps1')
function Assert($Condition, [string]$Message) { if (-not $Condition) { throw $Message } }
# The fixtures are not running applications. Avoid depending on other desktop apps.
function Get-Process { param($Name, $ErrorAction) return @() }
$fixture = Join-Path ([IO.Path]::GetTempPath()) ('clear-study-test-' + [Guid]::NewGuid().ToString('N'))
$app = Join-Path $fixture 'Program Files\Typora'
$data = Join-Path $fixture 'User Data\Typora'
$page = Join-Path $app 'resources\app\window.html'
New-Item -ItemType Directory -Path (Split-Path -Parent $page),(Join-Path $data 'themes') -Force | Out-Null
$originalHtml = '<!doctype html><html><body><div id="write"></div></body></html>'
[IO.File]::WriteAllText($page, $originalHtml, $script:Utf8)
$initial = [pscustomobject]@{theme='github.css';zoomFactor=1.25;unrelated='keep'}
[IO.File]::WriteAllBytes((Join-Path $data 'profile.data'), (Encode-Profile $initial))
[IO.File]::WriteAllText((Join-Path $data 'themes\clear-study.css'), 'previous theme', $script:Utf8)
try {
    & (Join-Path $root 'scripts\install.ps1') -TyporaPath $app -DataPath $data -Check | Out-Null
    Assert (-not (Test-Path -LiteralPath (Join-Path $data 'ys-custom'))) 'Check created installer data'
    & (Join-Path $root 'scripts\install.ps1') -TyporaPath $app -DataPath $data | Out-Null
    $manifestPath = Join-Path $data 'ys-custom\manifest.json'
    $manifest = Get-Content -LiteralPath $manifestPath -Raw | ConvertFrom-Json
    $firstBackup = $manifest.backup
    $installed = [IO.File]::ReadAllText($page)
    Assert ($installed.Contains('file:///') -and $installed.Contains('User%20Data')) 'Loader path is not a portable escaped file URI'
    Assert ([regex]::Matches($installed, '<!-- clear-study-local:start -->').Count -eq 1) 'Loader was not inserted exactly once'
    Assert (Test-Path -LiteralPath (Join-Path $data 'ys-custom\typora-structure.js')) 'Structure module missing'
    $profile = Read-Profile (Join-Path $data 'profile.data')
    Assert ($profile.theme -eq 'clear-study.css' -and $profile.unrelated -eq 'keep') 'Installer changed unrelated preferences'
    $profile | Add-Member -MemberType NoteProperty -Name later -Value 'preserve' -Force
    [IO.File]::WriteAllBytes((Join-Path $data 'profile.data'), (Encode-Profile $profile))
    & (Join-Path $root 'scripts\install.ps1') -TyporaPath $app -DataPath $data | Out-Null
    $updated = Get-Content -LiteralPath $manifestPath -Raw | ConvertFrom-Json
    Assert ($updated.backup -eq $firstBackup) 'Update replaced original uninstall backup'
    Assert ([regex]::Matches([IO.File]::ReadAllText($page), '<!-- clear-study-local:start -->').Count -eq 1) 'Update duplicated loader'
    & (Join-Path $root 'scripts\restore.ps1') -DataPath $data | Out-Null
    Assert ([IO.File]::ReadAllText($page) -ceq $originalHtml) 'Restore did not restore the exact original entry page'
    $restored = Read-Profile (Join-Path $data 'profile.data')
    Assert ($restored.theme -eq 'github.css' -and $restored.zoomFactor -eq 1.25 -and $restored.later -eq 'preserve') 'Original preferences or later unrelated settings lost'
    Assert ($null -eq $restored.PSObject.Properties['zoomLevel']) 'Restore kept a preference that originally did not exist'
    Assert ([IO.File]::ReadAllText((Join-Path $data 'themes\clear-study.css')) -eq 'previous theme') 'Previous custom theme lost'
    & (Join-Path $root 'scripts\restore.ps1') -DataPath $data | Out-Null
    & (Join-Path $root 'scripts\install.ps1') -TyporaPath $app -DataPath $data | Out-Null
    [IO.File]::AppendAllText($page, '<!-- unrelated later change -->', $script:Utf8)
    & (Join-Path $root 'scripts\restore.ps1') -DataPath $data | Out-Null
    Assert ([IO.File]::ReadAllText($page) -ceq ($originalHtml + '<!-- unrelated later change -->')) 'Restore erased an unrelated entry page edit'
    $firstFile = Join-Path $fixture 'rollback.txt'; [IO.File]::WriteAllText($firstFile, 'original')
    $blocked = Join-Path $fixture 'blocked.txt'; New-Item -ItemType Directory -Path $blocked | Out-Null
    $failed = $false
    try { Set-FileTransaction @(@{Path=$firstFile;Bytes=$script:Utf8.GetBytes('changed')},@{Path=$blocked;Bytes=$script:Utf8.GetBytes('fail')}) } catch { $failed = $true }
    Assert ($failed -and [IO.File]::ReadAllText($firstFile) -eq 'original') 'Failed transaction did not roll back earlier writes'
    Write-Output 'PASS: check-only, escaped loader URI, install/update/restore, original backup, unrelated settings and entry edits, failure rollback'
} finally {
    # Delete only the exact fixture we created and checked beneath TEMP.
    $absolute = [IO.Path]::GetFullPath($fixture)
    $tempRoot = [IO.Path]::GetFullPath([IO.Path]::GetTempPath()).TrimEnd('\') + '\'
    if ($absolute.StartsWith($tempRoot, [StringComparison]::OrdinalIgnoreCase) -and (Split-Path -Leaf $absolute) -like 'clear-study-test-*') {
        Remove-Item -LiteralPath $absolute -Recurse -Force
    }
}
