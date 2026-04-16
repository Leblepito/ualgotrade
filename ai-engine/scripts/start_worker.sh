#!/usr/bin/env bash
# Backtest worker entrypoint. Used by Railway "ai-engine-worker" service.
# Runs the ARQ worker against the backtest queue defined in src/workers/arq_worker.py.
set -euo pipefail
exec arq src.workers.arq_worker.WorkerSettings
