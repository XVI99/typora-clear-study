Set-StrictMode -Version 2.0
$ErrorActionPreference = 'Stop'
$script:Utf8 = New-Object System.Text.UTF8Encoding($false)
$script:StartMarker = '<!-- clear-study-local:start -->'
$script:EndMarker = '<!-- clear-study-local:end -->'

function Get-PropertyValue($Object, [string]$Name, $Default = $null) {
    $property = $Object.PSObject.Properties[$Name]
    if ($null -eq $property) { return $Default }
    return $property.Value
}

function Get-FullPath([string]$Path) {
    return [IO.Path]::GetFullPath($Path)
}

function Find-TyporaHome([string]$Path) {
    if ($Path) {
        $item = Get-Item -LiteralPath $Path
        if (-not $item.PSIsContainer) { return $item.Directory.FullName }
        return $item.FullName
    }
    $candidates = New-Object 'System.Collections.Generic.List[string]'
    foreach ($process in @(Get-Process -Name Typora -ErrorAction SilentlyContinue)) {
        if ($process.Path) { $candidates.Add((Split-Path -Parent $process.Path)) }
    }
    foreach ($key in @('HKCU:\Software\Microsoft\Windows\CurrentVersion\App Paths\Typora.exe',
                       'HKLM:\Software\Microsoft\Windows\CurrentVersion\App Paths\Typora.exe')) {
        if (Test-Path -LiteralPath $key) {
            $exe = (Get-Item -LiteralPath $key).GetValue('')
            if ($exe) { $candidates.Add((Split-Path -Parent $exe)) }
        }
    }
    foreach ($parent in @('HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall',
                          'HKLM:\Software\Microsoft\Windows\CurrentVersion\Uninstall',
                          'HKLM:\Software\WOW6432Node\Microsoft\Windows\CurrentVersion\Uninstall')) {
        if (-not (Test-Path -LiteralPath $parent)) { continue }
        foreach ($key in @(Get-ChildItem -LiteralPath $parent)) {
            $value = Get-ItemProperty -LiteralPath $key.PSPath
            if ((Get-PropertyValue $value 'DisplayName' '') -like 'Typora*') {
                $location = Get-PropertyValue $value 'InstallLocation' ''
                if ($location) { $candidates.Add($location) }
            }
        }
    }
    foreach ($base in @($env:ProgramFiles, ${env:ProgramFiles(x86)}, $env:LOCALAPPDATA)) {
        if ($base) {
            $candidates.Add((Join-Path $base 'Typora'))
            $candidates.Add((Join-Path $base 'Programs\Typora'))
        }
    }
    foreach ($candidate in $candidates) {
        if ((Test-Path -LiteralPath (Join-Path $candidate 'Typora.exe')) -or (Test-Path -LiteralPath (Join-Path $candidate 'resources\app\window.html'))) { return (Get-FullPath $candidate) }
    }
    throw 'Typora was not found. Pass -TyporaPath with its installation directory.'
}

function Get-Layout([string]$TyporaPath, [string]$DataPath) {
    $appHome = Find-TyporaHome $TyporaPath
    if (-not $DataPath) {
        if (-not $env:APPDATA) { throw 'APPDATA is unavailable. Pass -DataPath with the Typora data directory.' }
        $DataPath = Join-Path $env:APPDATA 'Typora'
    }
    $dataHome = Get-FullPath $DataPath
    $custom = Join-Path $dataHome 'ys-custom'
    return [pscustomobject]@{
        Home = $appHome; Data = $dataHome; Custom = $custom
        App = Join-Path $appHome 'resources\app\window.html'
        Profile = Join-Path $dataHome 'profile.data'
        Theme = Join-Path $dataHome 'themes\clear-study.css'
        Manifest = Join-Path $custom 'manifest.json'
    }
}

function Assert-TyporaClosed {
    if (@(Get-Process -Name Typora -ErrorAction SilentlyContinue).Count) {
        throw 'Save your documents and close all Typora windows before continuing.'
    }
}

function Read-Profile([string]$Path) {
    if (-not (Test-Path -LiteralPath $Path)) { throw 'profile.data is missing. Open Typora once before installing, or check -DataPath.' }
    $hex = [IO.File]::ReadAllText($Path).Trim()
    if ($hex.Length % 2 -or $hex -notmatch '\A[0-9a-fA-F]+\z') {
        throw 'Unsupported profile format. This installer supports the hex-encoded profile used by Typora 0.9.96.'
    }
    $bytes = [byte[]]::new($hex.Length / 2)
    for ($i = 0; $i -lt $bytes.Length; $i++) { $bytes[$i] = [Convert]::ToByte($hex.Substring($i * 2, 2), 16) }
    return ([Text.Encoding]::UTF8.GetString($bytes) | ConvertFrom-Json)
}

function Encode-Profile($Settings) {
    $json = $Settings | ConvertTo-Json -Depth 100 -Compress
    return [Text.Encoding]::ASCII.GetBytes([BitConverter]::ToString($script:Utf8.GetBytes($json)).Replace('-', '').ToLowerInvariant())
}

function Remove-Loader([string]$Html) {
    $starts = [regex]::Matches($Html, [regex]::Escape($script:StartMarker)).Count
    $ends = [regex]::Matches($Html, [regex]::Escape($script:EndMarker)).Count
    if ($starts -ne $ends -or $starts -gt 1) { throw 'The existing Clear Study loader is incomplete or duplicated; restore it before installing.' }
    return [regex]::Replace($Html, '<!-- clear-study-local:start -->[\s\S]*?<!-- clear-study-local:end -->\r?\n?', '')
}

function Assert-ManifestLayout($Manifest, $Layout) {
    foreach ($name in @('App', 'Profile', 'Theme')) {
        $recorded = Get-PropertyValue $Manifest $name.ToLowerInvariant()
        if (-not $recorded -or (Get-FullPath $recorded) -ine (Get-FullPath $Layout.$name)) {
            throw 'The existing backup belongs to another installation or data directory. Use its matching paths before updating or restoring.'
        }
    }
    $backup = Get-FullPath $Manifest.backup
    $backupRoot = (Get-FullPath (Join-Path $Layout.Custom 'backups')).TrimEnd('\') + '\'
    if (-not $backup.StartsWith($backupRoot, [StringComparison]::OrdinalIgnoreCase)) { throw 'The backup path is outside the Typora custom backup directory.' }
    if (-not (Test-Path -LiteralPath (Join-Path $backup 'window.html'))) { throw 'The original window.html backup is missing.' }
}

function Set-FileTransaction($Writes) {
    # Keep exact pre-write bytes in memory and restore them if any destination fails.
    $snapshots = @()
    foreach ($entry in $Writes) {
        $exists = Test-Path -LiteralPath $entry.Path -PathType Leaf
        $oldBytes = $null
        if ($exists) { $oldBytes = [IO.File]::ReadAllBytes($entry.Path) }
        $snapshots += [pscustomobject]@{Path=$entry.Path; Exists=$exists; Bytes=$oldBytes}
    }
    $written = 0
    try {
        foreach ($entry in $Writes) {
            $parent = Split-Path -Parent $entry.Path
            if (-not (Test-Path -LiteralPath $parent)) { New-Item -ItemType Directory -Path $parent -Force | Out-Null }
            $written++
            [IO.File]::WriteAllBytes($entry.Path, [byte[]]$entry.Bytes)
        }
    } catch {
        $originalError = $_
        for ($i = $written - 1; $i -ge 0; $i--) {
            $snapshot = $snapshots[$i]
            try {
                if ($snapshot.Exists) { [IO.File]::WriteAllBytes($snapshot.Path, [byte[]]$snapshot.Bytes) }
                elseif (Test-Path -LiteralPath $snapshot.Path -PathType Leaf) { Remove-Item -LiteralPath $snapshot.Path }
            } catch { Write-Warning "Rollback could not restore $($snapshot.Path). Use the backup directory." }
        }
        throw $originalError
    }
}
