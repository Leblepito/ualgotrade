"""AES-256 encryption for exchange API keys using Fernet.

ENCRYPTION_KEY must be set in Railway env vars for production.
In dev, an ephemeral key is generated (NOT SAFE FOR PRODUCTION).
"""

import os
import structlog
from cryptography.fernet import Fernet, InvalidToken

logger = structlog.get_logger()

_KEY = os.environ.get("ENCRYPTION_KEY", "")
_fernet_instance: Fernet | None = None


def _get_fernet() -> Fernet:
    """Get or create Fernet instance."""
    global _fernet_instance
    if _fernet_instance is not None:
        return _fernet_instance

    key = _KEY
    if not key:
        logger.warning("encryption_key_missing", msg="Using ephemeral key — NOT FOR PRODUCTION")
        key = Fernet.generate_key().decode()

    try:
        _fernet_instance = Fernet(key.encode() if isinstance(key, str) else key)
    except (ValueError, Exception) as e:
        logger.error("encryption_key_invalid", error=str(e))
        # Fallback to ephemeral
        _fernet_instance = Fernet(Fernet.generate_key())

    return _fernet_instance


def encrypt(plaintext: str) -> str:
    """Encrypt plaintext string, return base64 token."""
    if not plaintext:
        raise ValueError("Cannot encrypt empty string")
    return _get_fernet().encrypt(plaintext.encode()).decode()


def decrypt(ciphertext: str) -> str:
    """Decrypt base64 token, return plaintext."""
    if not ciphertext:
        raise ValueError("Cannot decrypt empty string")
    try:
        return _get_fernet().decrypt(ciphertext.encode()).decode()
    except InvalidToken:
        logger.error("decryption_failed", msg="Invalid token or wrong key")
        raise ValueError("Decryption failed — invalid token or key mismatch")


def mask_key(key: str) -> str:
    """Mask an API key for display: 'bina****...****3f2a'."""
    if len(key) <= 8:
        return "****"
    return f"{key[:4]}****...****{key[-4:]}"
