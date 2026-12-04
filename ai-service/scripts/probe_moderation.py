"""Send the smoke samples to the moderation provider and print the raw scores.

Development tool only. It prints the sample texts, which are synthetic;
production code must never log user content.

Run inside the ai-service container (from the repository root):
    docker compose run --rm --build --no-deps ai-service python -m scripts.probe_moderation
"""

import asyncio
import json
import sys
import time
from pathlib import Path

import httpx

from app.moderation.openai_client import ModerationUnavailable, moderate

SAMPLES = Path(__file__).resolve().parent.parent / "eval" / "smoke_samples.jsonl"


def load_samples(path: Path) -> list[dict]:
    with path.open(encoding="utf-8") as file:
        return [json.loads(line) for line in file if line.strip()]


def top_categories(scores: dict[str, float], count: int = 2) -> str:
    best = sorted(scores.items(), key=lambda item: item[1], reverse=True)[:count]
    return ", ".join(f"{name}={score:.2f}" for name, score in best)


async def main() -> int:
    samples = load_samples(SAMPLES)
    matches = 0
    model = "unknown"

    async with httpx.AsyncClient() as client:
        for sample in samples:
            started = time.perf_counter()
            try:
                result = await moderate(sample["text"], client)
            except ModerationUnavailable as exc:
                print(f"moderation unavailable: {exc}", file=sys.stderr)
                return 1
            elapsed_ms = (time.perf_counter() - started) * 1000

            model = result.model
            expected_flag = sample["expected"] != "allow"  # review and block both expect a flag
            matches += result.flagged == expected_flag
            print(
                f"{sample['id']}  {sample['lang']:<11}  expected={sample['expected']:<6}  "
                f"flagged={str(result.flagged):<5}  {elapsed_ms:4.0f} ms  "
                f"{top_categories(result.scores):<44}  {sample['text']}"
            )

    print(f"\nmodel: {model}")
    print(
        f"OpenAI's default 'flagged' matched our expected label on {matches}/{len(samples)} "
        "samples. Smoke check only: too few samples, and labels not yet reviewed."
    )
    return 0


if __name__ == "__main__":
    sys.exit(asyncio.run(main()))
