# Setup u2Algo Virtual Office to auto-start on Windows login
# Run this once: powershell -ExecutionPolicy Bypass -File office/scripts/setup-autostart.ps1

$taskName = "u2AlgoOffice"
$officeDir = Split-Path -Parent (Split-Path -Parent $MyInvocation.MyCommand.Path)
$npmPath = (Get-Command npm).Source
$pm2Path = Join-Path $officeDir "node_modules\.bin\pm2.cmd"
$ecosystemPath = Join-Path $officeDir "ecosystem.config.cjs"

# Build TypeScript first
Write-Host "Building supervisor..."
Set-Location $officeDir
& npx tsc -p tsconfig.json

# Check if task already exists
$existing = Get-ScheduledTask -TaskName $taskName -ErrorAction SilentlyContinue
if ($existing) {
    Write-Host "Removing existing task..."
    Unregister-ScheduledTask -TaskName $taskName -Confirm:$false
}

# Create the scheduled task
$action = New-ScheduledTaskAction `
    -Execute "cmd.exe" `
    -Argument "/c cd /d `"$officeDir`" && npx pm2 start ecosystem.config.cjs" `
    -WorkingDirectory $officeDir

$trigger = New-ScheduledTaskTrigger -AtLogOn -User $env:USERNAME

$settings = New-ScheduledTaskSettingsSet `
    -AllowStartIfOnBatteries `
    -DontStopIfGoingOnBatteries `
    -StartWhenAvailable `
    -DontStopOnIdleEnd

Register-ScheduledTask `
    -TaskName $taskName `
    -Action $action `
    -Trigger $trigger `
    -Settings $settings `
    -Description "Start u2Algo Virtual Office (supervisor + 3D office) on login" `
    -RunLevel Highest

Write-Host ""
Write-Host "u2Algo Virtual Office auto-start configured!"
Write-Host "  Task: $taskName"
Write-Host "  Trigger: At login ($env:USERNAME)"
Write-Host "  Action: pm2 start ecosystem.config.cjs"
Write-Host ""
Write-Host "To verify: Get-ScheduledTask -TaskName $taskName"
Write-Host "To remove: Unregister-ScheduledTask -TaskName $taskName"
