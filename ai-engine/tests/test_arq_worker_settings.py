"""Guard-rail test: ensure WorkerSettings stays wired up."""


def test_worker_registers_all_three_backtest_functions():
    from src.workers.arq_worker import (
        WorkerSettings,
        backtest_strategy,
        backtest_ew_smc,
        backtest_indicator,
    )
    registered = set(WorkerSettings.functions)
    assert registered == {backtest_strategy, backtest_ew_smc, backtest_indicator}


def test_worker_uses_dedicated_queue_name():
    from src.workers.arq_worker import WorkerSettings
    assert WorkerSettings.queue_name == "u2algo:backtest"


def test_worker_max_jobs_matches_semaphore():
    """max_jobs must match combined_backtest._MAX_CONCURRENT (Bot Safety #14)."""
    from src.workers.arq_worker import WorkerSettings
    from src.services import combined_backtest

    semaphore_value = getattr(combined_backtest._MAX_CONCURRENT, "_value", None)
    assert semaphore_value is not None, "Could not read semaphore initial value"
    assert WorkerSettings.max_jobs == semaphore_value
