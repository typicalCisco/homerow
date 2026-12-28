# Installs or updates Homerow for this Windows user. No administrator rights needed; results are kept.
#   install.ps1           install or update
#   install.ps1 -Remove   remove the app but keep the results
param([switch]$Remove)
$ErrorActionPreference = 'Stop'

$base = Join-Path $env:LOCALAPPDATA 'Homerow'
$app = Join-Path $base 'app'
$profileDir = Join-Path $base 'profile'
$links = @('Programs', 'Desktop') | ForEach-Object { [Environment]::GetFolderPath($_) } |
    Where-Object { $_ } | ForEach-Object { Join-Path $_ 'Homerow.lnk' }

if ($Remove) {
    foreach ($item in @($app) + $links) {
        if (Test-Path -LiteralPath $item) { Remove-Item -LiteralPath $item -Recurse -Force }
    }
    Write-Host "Homerow is removed. Your results are still in $profileDir"
    exit 0
}

# Edge comes with Windows. Chrome works the same way.
$browser = @(
    "${env:ProgramFiles(x86)}\Microsoft\Edge\Application\msedge.exe",
    "$env:ProgramFiles\Microsoft\Edge\Application\msedge.exe",
    "$env:ProgramFiles\Google\Chrome\Application\chrome.exe",
    "${env:ProgramFiles(x86)}\Google\Chrome\Application\chrome.exe",
    "$env:LOCALAPPDATA\Google\Chrome\Application\chrome.exe"
) | Where-Object { Test-Path -LiteralPath $_ } | Select-Object -First 1
if (-not $browser) {
    Write-Host 'Homerow needs Microsoft Edge or Google Chrome, and neither was found.'
    exit 1
}

New-Item -ItemType Directory -Force -Path $base | Out-Null
if (Test-Path -LiteralPath $app) { Remove-Item -LiteralPath $app -Recurse -Force }
Copy-Item -LiteralPath (Join-Path $PSScriptRoot 'app') -Destination $app -Recurse

# The shortcut opens the browser directly, in a window and a profile of its own.
$url = ([Uri](Join-Path $app 'index.html')).AbsoluteUri
$shell = New-Object -ComObject WScript.Shell
foreach ($link in $links) {
    $s = $shell.CreateShortcut($link)
    $s.TargetPath = $browser
    $s.Arguments = "--app=`"$url`" --user-data-dir=`"$profileDir`" --no-first-run --no-default-browser-check --disable-background-networking --disable-component-update --disable-sync"
    $s.WorkingDirectory = $base
    $s.IconLocation = (Join-Path $app 'icon.ico') + ',0'
    $s.Description = 'Offline typing practice'
    $s.Save()
}
Write-Host 'Homerow is installed. Open it from the Start menu or the desktop.'
