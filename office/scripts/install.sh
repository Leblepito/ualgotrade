#!/bin/bash
echo "Installing u2Algo Virtual Office..."
cd "$(dirname "$0")/.."

# Install all dependencies
npm install
cd tui && npm install && cd ..
cd 3d && npm install && cd ..

# Build supervisor
npm run build

# Setup pm2 to run on system startup
npx pm2 startup
npx pm2 start ecosystem.config.cjs
npx pm2 save

echo ""
echo "u2Algo Virtual Office installed!"
echo "   Supervisor: running in background (survives terminal close)"
echo "   3D Office:  http://localhost:3333"
echo "   Health:     http://localhost:3335/health"
echo "   Logs:       npm run supervisor:logs"
echo "   Status:     npm run supervisor:status"
