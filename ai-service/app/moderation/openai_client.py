"""Client for the OpenAI Moderation API.

Inference only: send one text, get back a score per category. Deciding what
to do with those scores (allow, review, block) is the policy's job and lives
in its own module, so the provider can change without touching the rules.
"""

import os
from dataclasses import dataclass

import httpx

MODERATION_URL = "https://api.openai.com/v1/moderations"
# Pinned snapshot. The API echoes back whatever name we send, so with the
# "omni-moderation-latest" alias a silent model upgrade would shift the scores
# under our thresholds without any trace. On 2026-12-04 this snapshot gave the
# same scores as the alias on our probe samples.
MODEL = "omni-moderation-2024-09-26"
TIMEOUT_SECONDS = 5.0


class ModerationUnavailable(Exception):
    """The provider gave no usable answer. Callers must fail closed: never allow."""


@dataclass(frozen=True)
class ModerationScores:
    model: str                # model name as echoed by the API (the pinned snapshot above)
    flagged: bool             # OpenAI's own default verdict, kept for comparison only
    scores: dict[str, float]  # category -> score in [0, 1]; a signal, not a probability.
                              # Identical requests were seen to differ by ~0.02, so
                              # thresholds need a margin.


async def moderate(text: str, client: httpx.AsyncClient) -> ModerationScores:
    """Return OpenAI's category scores for `text`.

    The caller owns `client`, so one connection pool is reused across requests
    and tests can inject a fake transport.
    """
    if not text.strip():
        raise ValueError("text must not be empty")

    api_key = os.environ.get("OPENAI_API_KEY", "")
    if not api_key:
        raise ModerationUnavailable("OPENAI_API_KEY is not set")

    try:
        response = await client.post(
            MODERATION_URL,
            headers={"Authorization": f"Bearer {api_key}"},
            json={"model": MODEL, "input": text},
            timeout=TIMEOUT_SECONDS,
        )
    except httpx.TimeoutException as exc:
        raise ModerationUnavailable("provider timed out") from exc
    except httpx.HTTPError as exc:
        raise ModerationUnavailable("provider unreachable") from exc

    if response.status_code != 200:
        # The response body is deliberately left out: for a rejected key it
        # contains a partly masked copy of that key.
        raise ModerationUnavailable(f"provider returned HTTP {response.status_code}")

    try:
        body = response.json()
        result = body["results"][0]
        return ModerationScores(
            model=body["model"],
            flagged=bool(result["flagged"]),
            scores={name: float(score) for name, score in result["category_scores"].items()},
        )
    except (ValueError, KeyError, IndexError, TypeError) as exc:
        raise ModerationUnavailable("unexpected response format") from exc
