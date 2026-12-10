# JSON bridge used by the desktop launcher. No terminal interaction is required.
[CmdletBinding()]
param([Parameter(Mandatory=$true)][string]$RequestBase64)

. (Join-Path $PSScriptRoot 'Common.ps1')
[Console]::OutputEncoding = $script:Utf8
$root = Split-Path -Parent $PSScriptRoot

function Read-LauncherInfo([string]$AppPath, [string]$DataPath) {
    $packageVersion = ([IO.File]::ReadAllText((Join-Path $root 'VERSION'))).Trim()
    if (-not $DataPath) { $DataPath = Join-Path $env:APPDATA 'Typora' }
    $dataHome = Get-FullPath $DataPath
    if (-not $AppPath) {
        $remembered = Join-Path $dataHome 'ys-custom\launcher.json'
        if (Test-Path -LiteralPath $remembered) {
            try {
                $record = Get-Content -LiteralPath $remembered -Raw -Encoding UTF8 | ConvertFrom-Json
                if (Test-Path -LiteralPath $record.typoraPath) { $AppPath = $record.typoraPath }
            } catch { }
        }
    }
    try { $layout = Get-Layout $AppPath $dataHome }
    catch {
        if ($AppPath) { throw }
        return [pscustomobject]@{success=$true;state='NotFound';typoraPath='';dataPath=$dataHome;appVersion='';packageVersion=$packageVersion}
    }
    $exe = Join-Path $layout.Home 'Typora.exe'
    $metadata = Join-Path $layout.Home 'resources\app\package.json'
    $appVersion = ''
    if (Test-Path -LiteralPath $metadata) {
        try { $appVersion = (Get-Content -LiteralPath $metadata -Raw -Encoding UTF8 | ConvertFrom-Json).version } catch { }
    }
    $info = [pscustomobject]@{
        success=$true;state='Unsupported';typoraPath=$layout.Home;exePath=$exe;dataPath=$layout.Data
        appVersion=$appVersion;packageVersion=$packageVersion;installed=$false;canRestore=$false;running=(@(Get-Process -Name Typora -ErrorAction SilentlyContinue).Count -gt 0);profileMissing=(-not (Test-Path -LiteralPath $layout.Profile))
    }
    if ($appVersion -ne '0.9.96' -or -not (Test-Path -LiteralPath $layout.App) -or -not (Test-Path -LiteralPath $exe)) { return $info }
    if (-not $info.profileMissing) { $null = Read-Profile $layout.Profile }
    $installed = $false
    if (Test-Path -LiteralPath $layout.Manifest) {
        try {
            $manifest = Get-Content -LiteralPath $layout.Manifest -Raw -Encoding UTF8 | ConvertFrom-Json
            if (Get-PropertyValue $manifest 'active' $true) {
                Assert-ManifestLayout $manifest $layout
                $info.canRestore = $true
            }
            if ((Get-PropertyValue $manifest 'active' $true) -and (Get-PropertyValue $manifest 'version' '') -eq $packageVersion) {
                Assert-ManifestLayout $manifest $layout
                $html = [IO.File]::ReadAllText($layout.App, $script:Utf8)
                $sourceUri = ([Uri](Join-Path $layout.Custom 'typora-enhancements.js')).AbsoluteUri
                $installed = $html.Contains($script:StartMarker) -and $html.Contains($sourceUri)
                foreach ($pair in @(
                    @{Source=Join-Path $root 'src\typora-enhancements.js';Target=Join-Path $layout.Custom 'typora-enhancements.js'},
                    @{Source=Join-Path $root 'src\typora-structure.js';Target=Join-Path $layout.Custom 'typora-structure.js'},
                    @{Source=Join-Path $root 'src\typora-tables.js';Target=Join-Path $layout.Custom 'typora-tables.js'},
                    @{Source=Join-Path $root 'src\typora-caret.js';Target=Join-Path $layout.Custom 'typora-caret.js'},
                    @{Source=Join-Path $root 'src\typora-lists.js';Target=Join-Path $layout.Custom 'typora-lists.js'},
                    @{Source=Join-Path $root 'src\typora-files.js';Target=Join-Path $layout.Custom 'typora-files.js'},
                    @{Source=Join-Path $root 'src\typora-math.js';Target=Join-Path $layout.Custom 'typora-math.js'},
                    @{Source=Join-Path $root 'themes\clear-study.css';Target=$layout.Theme})) {
                    if (-not (Test-Path -LiteralPath $pair.Target) -or
                        (Get-FileHash -LiteralPath $pair.Source).Hash -ne (Get-FileHash -LiteralPath $pair.Target).Hash) { $installed = $false }
                }
            }
        } catch { $installed = $false }
    }
    $info.installed = $installed
    if ($installed) { $info.state = 'Installed' }
    elseif ($info.running) { $info.state = 'CloseTypora' }
    else { $info.state = 'Ready' }
    return $info
}

function Write-LauncherLocation($Info) {
    $target = Join-Path $Info.dataPath 'ys-custom\launcher.json'
    $value = [pscustomobject]@{typoraPath=$Info.typoraPath}
    $json = $value | ConvertTo-Json -Compress
    if ((Test-Path -LiteralPath $target) -and [IO.File]::ReadAllText($target,$script:Utf8) -ceq $json) { return }
    Set-FileTransaction @(@{Path=$target;Bytes=$script:Utf8.GetBytes($json)})
}

try {
    $request = $script:Utf8.GetString([Convert]::FromBase64String($RequestBase64)) | ConvertFrom-Json
    $action = [string](Get-PropertyValue $request 'action' 'Inspect')
    if ($action -notin @('Inspect','Install','Start','Restore')) { throw 'Unknown launcher action.' }
    $appPath = [string](Get-PropertyValue $request 'typoraPath' '')
    $dataPath = [string](Get-PropertyValue $request 'dataPath' '')
    $info = Read-LauncherInfo $appPath $dataPath
    if ($action -eq 'Restore') {
        & (Join-Path $PSScriptRoot 'restore.ps1') -DataPath $info.dataPath | Out-Null
        $info = Read-LauncherInfo $info.typoraPath $info.dataPath
        $info.state = 'Restored'
    } elseif ($action -eq 'Install' -or $action -eq 'Start') {
        if ($info.state -notin @('Ready','Installed')) {
            $info | ConvertTo-Json -Depth 6 -Compress
            return
        }
        $wasInstalled = $info.installed
        if (-not $wasInstalled) {
            & (Join-Path $PSScriptRoot 'install.ps1') -TyporaPath $info.typoraPath -DataPath $info.dataPath -InitializeProfile | Out-Null
            $info = Read-LauncherInfo $info.typoraPath $info.dataPath
            if (-not $info.installed) { throw 'Installed files could not be verified.' }
        }
        Write-LauncherLocation $info
        if ($action -eq 'Start') {
            $openFile = [string](Get-PropertyValue $request 'openFile' '')
            if ($openFile -and -not (Test-Path -LiteralPath $openFile -PathType Leaf)) { throw 'The document to open was not found.' }
            if (-not $openFile -and -not $wasInstalled) { $openFile = Join-Path $root 'examples\quick-start.md' }
            if ($openFile) {
                if ($openFile.Contains('"')) { throw 'Invalid document path.' }
                Start-Process -FilePath $info.exePath -ArgumentList ('"' + (Get-FullPath $openFile) + '"') -WorkingDirectory $info.typoraPath -WindowStyle Normal
            } else {
                Start-Process -FilePath $info.exePath -WorkingDirectory $info.typoraPath -WindowStyle Normal
            }
            $info.state = 'Started'
        }
    }
    $info | ConvertTo-Json -Depth 6 -Compress
} catch {
    $detail = $_.Exception.Message
    $code = 'Error'
    if ($_.Exception -is [UnauthorizedAccessException] -or $detail -match '(?i)access.+denied|denied.+access|\u62d2\u7edd\u8bbf\u95ee') { $code = 'AccessDenied' }
    elseif ($detail -match 'close all Typora') { $code = 'CloseTypora' }
    elseif ($detail -match 'Unsupported profile format') { $code = 'UnsupportedProfile' }
    [pscustomobject]@{success=$false;state=$code;message=$detail} | ConvertTo-Json -Compress
}
