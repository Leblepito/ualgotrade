"""Multi-provider AI chat endpoint.

POST /api/v1/multi-chat

Supports: anthropic (default), openai, gemini.
If the requested provider key is missing, falls back to Anthropic with a notice.
"""

from __future__ import annotations

import asyncio
import logging
import os
from typing import Any

from fastapi import APIRouter, HTTPException, Request
from pydantic import BaseModel, Field

from src.core.errors import ProviderUnavailableError

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/v1", tags=["multi-chat"])

SUPPORTED_PROVIDERS = {"anthropic", "openai", "gemini"}

DEFAULT_MODELS = {
    "anthropic": "claude-sonnet-4-6",
    "openai": "gpt-4o",
    "gemini": "gemini-2.0-flash",
}

# Provider API call timeout (seconds)
_PROVIDER_TIMEOUT = 30.0


class ChatMessage(BaseModel):
    role: str = Field(..., pattern="^(user|assistant|system)$")
    content: str = Field(..., min_length=1, max_length=32_000)


class MultiChatRequest(BaseModel):
    provider: str = Field("anthropic", description="AI provider: anthropic | openai | gemini")
    model: str | None = Field(None, description="Model ID (uses provider default if omitted)")
    messages: list[ChatMessage] = Field(..., min_length=1, max_length=50)
    system: str | None = Field(None, max_length=8_000, description="System prompt override")
    max_tokens: int = Field(2048, ge=64, le=8192)


class MultiChatResponse(BaseModel):
    provider_used: str
    model_used: str
    content: str
    fallback: bool = False
    fallback_reason: str | None = None


@router.post("/multi-chat", response_model=MultiChatResponse)
async def multi_chat(request: MultiChatRequest, req: Request) -> MultiChatResponse:
    """Send a chat request to the specified AI provider.

    Falls back to Anthropic if the requested provider key is missing.
    """
    provider = request.provider.lower()
    if provider not in SUPPORTED_PROVIDERS:
        raise HTTPException(
            status_code=400,
            detail=f"Unknown provider '{provider}'. Supported: {sorted(SUPPORTED_PROVIDERS)}",
        )

    model = request.model or DEFAULT_MODELS[provider]

    # Try the requested provider first
    try:
        result = await _dispatch(provider, model, request)
        return MultiChatResponse(
            provider_used=provider,
            model_used=model,
            content=result,
        )
    except ProviderUnavailableError as exc:
        logger.info("Provider '%s' unavailable (%s), falling back to Anthropic", provider, exc)
        # Only fall back if the originally requested provider wasn't already anthropic
        if provider == "anthropic":
            raise HTTPException(status_code=503, detail="Anthropic provider unavailable") from exc
        fallback_model = DEFAULT_MODELS["anthropic"]
        try:
            result = await _dispatch("anthropic", fallback_model, request)
            return MultiChatResponse(
                provider_used="anthropic",
                model_used=fallback_model,
                content=result,
                fallback=True,
                fallback_reason=f"Provider '{provider}' is not connected. Used Anthropic instead.",
            )
        except Exception as fb_exc:
            logger.error("Anthropic fallback also failed: %s", fb_exc)
            raise HTTPException(status_code=503, detail="All AI providers unavailable") from fb_exc
    except asyncio.TimeoutError as exc:
        logger.error("Provider '%s' timed out after %.0fs", provider, _PROVIDER_TIMEOUT)
        raise HTTPException(status_code=504, detail=f"Provider '{provider}' timed out") from exc
    except Exception as exc:
        logger.error("Chat error with provider %s: %s", provider, exc)
        raise HTTPException(status_code=500, detail=str(exc)) from exc


async def _dispatch(provider: str, model: str, request: MultiChatRequest) -> str:
    """Route to the appropriate provider implementation."""
    if provider == "anthropic":
        return await _call_anthropic(model, request)
    elif provider == "openai":
        return await _call_openai(model, request)
    elif provider == "gemini":
        return await _call_gemini(model, request)
    raise ValueError(f"Unknown provider: {provider}")


async def _call_anthropic(model: str, request: MultiChatRequest) -> str:
    api_key = (
        os.getenv("ANTHROPIC_API_KEY") or os.getenv("anthropic_api_key") or ""
    )
    if not api_key or api_key.startswith("sk-ant-test"):
        raise ProviderUnavailableError("anthropic")

    try:
        from anthropic import AsyncAnthropic
    except ImportError as exc:
        raise ProviderUnavailableError("anthropic") from exc

    client = AsyncAnthropic(api_key=api_key)
    kwargs: dict[str, Any] = {
        "model": model,
        "max_tokens": request.max_tokens,
        "messages": [{"role": m.role, "content": m.content} for m in request.messages if m.role != "system"],
    }
    if request.system:
        kwargs["system"] = request.system

    response = await asyncio.wait_for(
        client.messages.create(**kwargs),
        timeout=_PROVIDER_TIMEOUT,
    )
    return response.content[0].text if response.content else ""


async def _call_openai(model: str, request: MultiChatRequest) -> str:
    api_key = os.getenv("OPENAI_API_KEY") or os.getenv("openai_api_key") or ""
    if not api_key:
        raise ProviderUnavailableError("openai")

    try:
        from openai import AsyncOpenAI
    except ImportError as exc:
        raise ProviderUnavailableError("openai") from exc

    client = AsyncOpenAI(api_key=api_key)
    messages: list[dict] = []
    if request.system:
        messages.append({"role": "system", "content": request.system})
    messages.extend({"role": m.role, "content": m.content} for m in request.messages)

    completion = await asyncio.wait_for(
        client.chat.completions.create(
            model=model,
            max_tokens=request.max_tokens,
            messages=messages,
        ),
        timeout=_PROVIDER_TIMEOUT,
    )
    return completion.choices[0].message.content or "" if completion.choices else ""


async def _call_gemini(model: str, request: MultiChatRequest) -> str:
    api_key = (
        os.getenv("GEMINI_API_KEY")
        or os.getenv("gemini_api_key")
        or os.getenv("U2ALGO_GEMINI_API_KEY")
        or ""
    )
    if not api_key:
        raise ProviderUnavailableError("gemini")

    try:
        import google.generativeai as genai
    except ImportError as exc:
        raise ProviderUnavailableError("gemini") from exc

    genai.configure(api_key=api_key)
    gemini_model = genai.GenerativeModel(
        model_name=model,
        system_instruction=request.system,
    )
    history = [
        {"role": "model" if m.role == "assistant" else "user", "parts": [m.content]}
        for m in request.messages[:-1]
    ]
    last_message = request.messages[-1].content

    chat = gemini_model.start_chat(history=history)
    response = await asyncio.wait_for(
        chat.send_message_async(last_message),
        timeout=_PROVIDER_TIMEOUT,
    )
    return response.text or ""
