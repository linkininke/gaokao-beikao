#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Generate & cache American English (en-US) TTS for words and example sentences."""

from __future__ import annotations

import argparse
import asyncio
import hashlib
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent
MEDIA_DIR = ROOT / "media" / "us"
VOICE = "en-US-JennyNeural"
DEFAULT_RATE = "-5%"
EXAMPLE_RATE = "+0%"


def word_media_filename(word: str) -> str:
    safe = re.sub(r"[^A-Za-z0-9\-]", "_", word.strip().lower())
    safe = re.sub(r"_+", "_", safe).strip("_") or "word"
    return f"gaokao3500_us_{safe}.mp3"


def example_media_filename(word: str) -> str:
    safe = re.sub(r"[^A-Za-z0-9\-]", "_", word.strip().lower())
    safe = re.sub(r"_+", "_", safe).strip("_") or "word"
    return f"gaokao3500_us_ex_{safe}.mp3"


def media_filename(word: str) -> str:
    """Back-compat alias: word audio filename."""
    return word_media_filename(word)


def media_path(word: str) -> Path:
    return MEDIA_DIR / word_media_filename(word)


def example_media_path(word: str) -> Path:
    return MEDIA_DIR / example_media_filename(word)


def sound_tag(word: str) -> str:
    return f"[sound:{word_media_filename(word)}]"


def example_sound_tag(word: str) -> str:
    return f"[sound:{example_media_filename(word)}]"


def content_hash(text: str) -> str:
    return hashlib.md5(text.strip().encode("utf-8")).hexdigest()[:12]


async def synth_text(
    text: str,
    out: Path,
    *,
    voice: str,
    rate: str,
    sem: asyncio.Semaphore,
    meta: str = "",
) -> tuple[str, str]:
    """Returns (meta_or_text, status). Skips if file exists and large enough."""
    label = meta or text[:40]
    if out.exists() and out.stat().st_size > 200:
        return label, "skip"
    text = text.strip()
    if not text:
        return label, "fail:empty"
    async with sem:
        try:
            import edge_tts  # type: ignore

            communicate = edge_tts.Communicate(text, voice, rate=rate)
            out.parent.mkdir(parents=True, exist_ok=True)
            tmp = out.with_suffix(".tmp.mp3")
            await communicate.save(str(tmp))
            if not tmp.exists() or tmp.stat().st_size < 200:
                tmp.unlink(missing_ok=True)
                return label, "fail:too_small"
            tmp.replace(out)
            return label, "ok"
        except Exception as e:  # noqa: BLE001
            return label, f"fail:{e}"


async def synth_one(word: str, voice: str, rate: str, sem: asyncio.Semaphore) -> tuple[str, str]:
    return await synth_text(word, media_path(word), voice=voice, rate=rate, sem=sem, meta=word)


async def synth_many(
    words: list[str],
    *,
    voice: str = VOICE,
    rate: str = DEFAULT_RATE,
    concurrency: int = 6,
) -> dict[str, int]:
    MEDIA_DIR.mkdir(parents=True, exist_ok=True)
    sem = asyncio.Semaphore(concurrency)
    counts = {"ok": 0, "skip": 0, "fail": 0}
    total = len(words)
    done = 0

    async def run(w: str) -> None:
        nonlocal done
        _, status = await synth_one(w, voice, rate, sem)
        key = status.split(":", 1)[0]
        counts[key] = counts.get(key, 0) + 1
        done += 1
        if done % 50 == 0 or done == total or key == "fail":
            print(f"[{done}/{total}] {w}: {status}  (ok={counts['ok']} skip={counts['skip']} fail={counts['fail']})")

    await asyncio.gather(*(run(w) for w in words))
    return counts


async def synth_examples(
    items: list[tuple[str, str]],
    *,
    voice: str = VOICE,
    rate: str = EXAMPLE_RATE,
    concurrency: int = 4,
) -> dict[str, int]:
    """items: list of (word, example_sentence)."""
    MEDIA_DIR.mkdir(parents=True, exist_ok=True)
    sem = asyncio.Semaphore(concurrency)
    counts = {"ok": 0, "skip": 0, "fail": 0}
    total = len(items)
    done = 0

    async def run(word: str, example: str) -> None:
        nonlocal done
        out = example_media_path(word)
        # If example text changed, regenerate (store sidecar hash)
        h = content_hash(example)
        hash_file = out.with_suffix(".txt")
        if out.exists() and hash_file.exists() and hash_file.read_text(encoding="utf-8").strip() == h:
            status = "skip"
        else:
            if out.exists():
                out.unlink(missing_ok=True)
            _, status = await synth_text(
                example, out, voice=voice, rate=rate, sem=sem, meta=f"ex:{word}"
            )
            if status == "ok" or (out.exists() and out.stat().st_size > 200):
                hash_file.write_text(h, encoding="utf-8")
                if status.startswith("fail") and out.exists():
                    status = "ok"
        key = status.split(":", 1)[0]
        counts[key] = counts.get(key, 0) + 1
        done += 1
        if done % 50 == 0 or done == total or key == "fail":
            print(
                f"[{done}/{total}] ex:{word}: {status}  "
                f"(ok={counts['ok']} skip={counts['skip']} fail={counts['fail']})"
            )

    await asyncio.gather(*(run(w, ex) for w, ex in items))
    return counts


def load_words_from_build() -> list[str]:
    from build_deck import load_words

    return [w for w, _ in load_words()]


def load_examples_from_build() -> list[tuple[str, str]]:
    from build_deck import load_words, make_example

    items: list[tuple[str, str]] = []
    for word, gloss in load_words():
        example, _ = make_example(word, gloss)
        items.append((word, example))
    return items


def main() -> None:
    parser = argparse.ArgumentParser(description="Cache en-US TTS mp3 for Anki deck")
    parser.add_argument("--limit", type=int, default=0, help="Only first N items (test)")
    parser.add_argument("--voice", default=VOICE)
    parser.add_argument("--rate", default="", help='override rate, e.g. "-5%"')
    parser.add_argument("--concurrency", type=int, default=6)
    parser.add_argument("--word", default="", help="Generate a single word audio")
    parser.add_argument(
        "--examples",
        action="store_true",
        help="Generate example-sentence audio (not single words)",
    )
    args = parser.parse_args()

    if args.examples:
        items = load_examples_from_build()
        if args.limit > 0:
            items = items[: args.limit]
        rate = args.rate or EXAMPLE_RATE
        print(f"Examples: {len(items)}  voice={args.voice}  rate={rate}  dir={MEDIA_DIR}")
        print("Tip: mainland network may need HTTP(S)_PROXY=http://127.0.0.1:7890")
        counts = asyncio.run(
            synth_examples(items, voice=args.voice, rate=rate, concurrency=args.concurrency)
        )
        print("Done:", counts)
        missing = [w for w, _ in items if not example_media_path(w).exists()]
        if missing:
            print(f"Missing example audio for {len(missing)} words, e.g. {missing[:10]}")
            raise SystemExit(1)
        return

    if args.word:
        words = [args.word]
    else:
        words = load_words_from_build()
        if args.limit > 0:
            words = words[: args.limit]

    rate = args.rate or DEFAULT_RATE
    print(f"Words: {len(words)}  voice={args.voice}  rate={rate}  dir={MEDIA_DIR}")
    print("Tip: mainland network may need HTTP(S)_PROXY=http://127.0.0.1:7890")
    counts = asyncio.run(
        synth_many(words, voice=args.voice, rate=rate, concurrency=args.concurrency)
    )
    print("Done:", counts)
    missing = [w for w in words if not media_path(w).exists()]
    if missing:
        print(f"Missing audio for {len(missing)} words, e.g. {missing[:10]}")
        raise SystemExit(1)


if __name__ == "__main__":
    main()
