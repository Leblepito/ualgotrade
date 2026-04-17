#!/bin/bash
# Setup TradingView Charting Library for u2Algo
#
# Prerequisites:
#   1. Get access at: https://tradingview.com/charting-library-docs/latest
#   2. Add to package.json dependencies:
#      "charting_library": "git@github.com:tradingview/charting_library.git"
#   3. Run: npm install
#   4. Run this script: bash scripts/setup-charting-library.sh

set -e

DEST="public/static/charting_library"

if [ -d "node_modules/charting_library" ]; then
  echo "Copying charting_library to $DEST..."
  rm -rf "$DEST"
  cp -R node_modules/charting_library "$DEST"
  echo "Done! Library ready at /$DEST"
elif [ -d "../charting_library" ]; then
  echo "Copying charting_library from parent directory..."
  rm -rf "$DEST"
  cp -R "../charting_library" "$DEST"
  echo "Done! Library ready at /$DEST"
else
  echo "ERROR: charting_library not found."
  echo ""
  echo "Option 1: Add to package.json and run npm install"
  echo '  "charting_library": "git@github.com:tradingview/charting_library.git"'
  echo ""
  echo "Option 2: Clone the repo and place it at ../charting_library/"
  echo "  git clone git@github.com:tradingview/charting_library.git ../charting_library"
  echo ""
  echo "Then run this script again."
  exit 1
fi

# Also copy datafeeds if available (optional — we use custom BinanceDatafeed)
if [ -d "node_modules/datafeeds" ]; then
  echo "Copying datafeeds..."
  cp -R node_modules/datafeeds public/static/datafeeds
fi

echo ""
echo "TradingView Charting Library setup complete!"
echo "The chart will now render at /indicators and other chart pages."
