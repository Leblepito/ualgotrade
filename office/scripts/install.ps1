Write-Host "Installing u2Algo Virtual Office..."
Set-Location "$PSScriptRoot\.."

# Install all dependencies
npm install
Set-Location tui; npm install; Set-Location ..
Set-Location 3d; npm install; Set-Location ..

# Build supervisor
npm run build

# Setup pm2 to run on system startup
npx pm2 startup
npx pm2 start ecosystem.config.cjs
npx pm2 save

Write-Host ""
Write-Host "u2Algo Virtual Office installed!"
Write-Host "   Supervisor: running in background (survives terminal close)"
Write-Host "   3D Office:  http://localhost:3333"
Write-Host "   Health:     http://localhost:3335/health"
Write-Host "   Logs:       npm run supervisor:logs"
Write-Host "   Status:     npm run supervisor:status"
