"""Verify the arq_strict_mode config flag loads correctly."""


def test_arq_strict_mode_defaults_to_false(monkeypatch):
    """Default must be False so dev environments keep the sync fallback."""
    monkeypatch.delenv("U2ALGO_ARQ_STRICT_MODE", raising=False)
    from src.config import Settings
    s = Settings()
    assert s.arq_strict_mode is False


def test_arq_strict_mode_reads_env(monkeypatch):
    monkeypatch.setenv("U2ALGO_ARQ_STRICT_MODE", "true")
    from src.config import Settings
    s = Settings()
    assert s.arq_strict_mode is True
