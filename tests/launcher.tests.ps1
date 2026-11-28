$ErrorActionPreference = 'Stop'
Set-StrictMode -Version 2.0
$root = Split-Path -Parent $PSScriptRoot
. (Join-Path $root 'scripts\Common.ps1')
function Assert($Condition, [string]$Message) { if (-not $Condition) { throw $Message } }
$global:ClearStudyFixtureRunning = $false
$global:ClearStudyFixtureLaunched = @()
function Get-Process { param($Name,$ErrorAction) if ($global:ClearStudyFixtureRunning) { return @([pscustomobject]@{Path='fixture'}) } return @() }
function Start-Process { param($FilePath,$ArgumentList,$WorkingDirectory,$WindowStyle) $global:ClearStudyFixtureLaunched += [pscustomobject]@{Exe=$FilePath;Argument=$ArgumentList;WindowStyle=$WindowStyle} }
function Bridge([string]$Action,[string]$App,[string]$Data,[string]$Document='') {
    $json = @{action=$Action;typoraPath=$App;dataPath=$Data;openFile=$Document} | ConvertTo-Json -Compress
    $encoded = [Convert]::ToBase64String($script:Utf8.GetBytes($json))
    return (& (Join-Path $root 'scripts\Launcher.ps1') -RequestBase64 $encoded | ConvertFrom-Json)
}
$fixture = Join-Path ([IO.Path]::GetTempPath()) ('clear-study-launcher-test-' + [Guid]::NewGuid().ToString('N'))
$app = Join-Path $fixture "Program's Folder\Typora"
$data = Join-Path $fixture ([string]::Concat([char]0x7528,[char]0x6237,' Data\Typora'))
New-Item -ItemType Directory -Path (Join-Path $app 'resources\app') -Force | Out-Null
[IO.File]::WriteAllText((Join-Path $app 'Typora.exe'),'fixture')
[IO.File]::WriteAllText((Join-Path $app 'resources\app\package.json'),'{"version":"0.9.96"}')
[IO.File]::WriteAllText((Join-Path $app 'resources\app\window.html'),'<html><body><div id="write"></div></body></html>')
try {
    $info = Bridge 'Inspect' $app $data
    Assert ($info.state -eq 'Ready' -and $info.profileMissing) ('First-run profile was not recognized: '+($info | ConvertTo-Json -Compress))
    Assert (-not (Test-Path -LiteralPath $data)) 'Inspection wrote to the user data directory'
    Assert (-not $info.canRestore) 'Restore was offered before the first backup existed'
    $global:ClearStudyFixtureRunning = $true
    $blocked = Bridge 'Start' $app $data
    Assert ($blocked.state -eq 'CloseTypora' -and $global:ClearStudyFixtureLaunched.Count -eq 0) 'Launcher changed an unconfigured running instance'
    Assert (-not (Test-Path -LiteralPath $data)) 'Blocked launch created user data'
    $global:ClearStudyFixtureRunning = $false
    $started = Bridge 'Start' $app $data
    Assert ($started.success -and $started.state -eq 'Started') ('First-run configuration failed: ' + $started.state)
    Assert ($global:ClearStudyFixtureLaunched.Count -eq 1 -and $global:ClearStudyFixtureLaunched[0].Argument.Contains('quick-start.md') -and $global:ClearStudyFixtureLaunched[0].WindowStyle -eq 'Normal') 'First launch did not open the visible example document'
    $profile = Read-Profile (Join-Path $data 'profile.data')
    Assert ($profile.theme -eq 'clear-study.css') 'First-run theme was not configured'
    $manifest = Get-Content -LiteralPath (Join-Path $data 'ys-custom\manifest.json') -Raw | ConvertFrom-Json
    Assert ($manifest.profileCreated) 'First-run profile creation was not recorded'
    Assert ((Bridge 'Inspect' $app $data).canRestore) 'Restore was not offered for an installed backup'
    $before = (Get-FileHash -LiteralPath (Join-Path $data 'profile.data')).Hash
    $global:ClearStudyFixtureRunning = $true
    $note = Join-Path $fixture "note with spaces & apostrophe's.md"
    [IO.File]::WriteAllText($note,'# Sample')
    $again = Bridge 'Start' $app $data $note
    Assert ($again.state -eq 'Started' -and $global:ClearStudyFixtureLaunched[1].Argument -eq ('"'+$note+'"')) 'Configured launch did not preserve the document path'
    Assert ((Get-FileHash -LiteralPath (Join-Path $data 'profile.data')).Hash -eq $before) 'A repeated launch rewrote native preferences'
    $global:ClearStudyFixtureRunning = $false
    $restored = Bridge 'Restore' $app $data
    Assert ($restored.state -eq 'Restored') 'Desktop restore did not complete'
    [IO.File]::WriteAllText((Join-Path $app 'resources\app\package.json'),'{"version":"1.99.0"}')
    $unsupported = Bridge 'Start' $app $data
    Assert ($unsupported.state -eq 'Unsupported' -and $global:ClearStudyFixtureLaunched.Count -eq 2) 'An unverified Typora version was started'
    Write-Output 'PASS: read-only inspect, first-run configuration, running-instance guard, visible launch, quoted document path, repeat launch, restore and unsupported-version guard'
} finally {
    $absolute = [IO.Path]::GetFullPath($fixture)
    $tempRoot = [IO.Path]::GetFullPath([IO.Path]::GetTempPath()).TrimEnd('\') + '\'
    if ($absolute.StartsWith($tempRoot,[StringComparison]::OrdinalIgnoreCase) -and (Split-Path -Leaf $absolute) -like 'clear-study-launcher-test-*') {
        Remove-Item -LiteralPath $absolute -Recurse -Force
    }
}
