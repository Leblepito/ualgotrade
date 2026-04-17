#!/usr/bin/env python3
"""Hedge Bot — Railway Entry Point"""
import os, sys
from pathlib import Path

PROJECT_ROOT = Path(__file__).parent
os.chdir(PROJECT_ROOT)
sys.path.insert(0, str(PROJECT_ROOT))
sys.path.insert(0, str(PROJECT_ROOT.parent / "_shared"))

import uvicorn

def main():
    port = int(os.environ.get("PORT", 8082))
    uvicorn.run("api.app:app", host="0.0.0.0", port=port, reload=False)

if __name__ == "__main__":
    main()
