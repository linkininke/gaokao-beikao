#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Generate + review IT/AI industrial example sentences via OpenAI-compatible API (APIMart)."""

from __future__ import annotations

import argparse
import json
import os
import re
import time
from pathlib import Path
from typing import Any

from dotenv import load_dotenv

ROOT = Path(__file__).resolve().parent
DATA_DIR = ROOT / "data"
CURATED_PATH = DATA_DIR / "examples_curated.jsonl"
FAILURES_PATH = ROOT / "output" / "example_failures.jsonl"

load_dotenv(ROOT / ".env", override=True)

GEN_SYSTEM = """You write high-school Gaokao vocabulary example sentences for learners who care about IT/AI careers.
Rules:
- One natural American-English sentence (8鈥?8 words) that uses the TARGET WORD correctly (right POS/sense).
- One accurate Simplified-Chinese translation of that same sentence.
- Scene must be a realistic industrial IT/AI workplace situation: software engineering, DevOps, data, MLOps, security, product, SRE, cloud, LLM apps, etc.
- Do NOT invent nonsense by forcing the word into an algorithm metaphor.
- Do NOT use meta classroom tricks (sticky notes, shouting the word at a hackathon, "remember the word X").
- Function words (a/the/of/to...) must appear naturally in a real technical sentence.
- Sensitive/medical/political words: use a plausible peripheral workplace/news/policy/tech-compliance/HR context; never force them into model-training nonsense.
- Concrete everyday nouns (food, family, holiday props, currency, metric units): use realistic office peripheral scenes (canteen, facilities, logistics, budget report, site survey, holiday lobby display). This is OK and preferred over forced algorithm metaphors.
- The exact TARGET WORD spelling must appear in the English sentence (not plural/US variant): use "dollar" not "dollars", "kilometre" not "kilometer", "egg" not "eggs" unless the lemma itself is plural.
- Avoid Chinglish and template sameness across items.
Return ONLY valid JSON array. Each item:
{"word":"...","example_en":"...","example_zh":"..."}
"""

REVIEW_SYSTEM = """You are a strict QA editor for English vocabulary example sentences in IT/AI industrial contexts.
For each item, check:
1) Grammar & natural US English
2) Target word used with correct meaning/POS matching the given gloss; the exact spelling must appear in the English sentence
3) Realistic IT/AI workplace or plausible office peripheral scene (canteen/facilities/logistics/budget/HR/compliance/site survey/holiday lobby). Not absurd, not classroom meta. Everyday concrete nouns in such peripheral scenes should PASS. For unit/currency lemmas (kilometre, metre, centimetre, dollar), the exact singular spelling MUST appear (e.g. "one kilometre") and must PASS; do not demand plural.
4) Chinese translation matches English
5) Length roughly 8鈥?8 English words
Return ONLY valid JSON array:
{"word":"...","verdict":"pass"|"fail","reason":"short reason"}
"""


def get_client():
    from openai import OpenAI

    api_key = os.getenv("OPENAI_API_KEY", "").strip()
    base_url = os.getenv("OPENAI_BASE_URL", "https://api.apimart.ai/v1").strip()
    if not api_key:
        raise SystemExit("OPENAI_API_KEY missing in .env")
    return OpenAI(api_key=api_key, base_url=base_url), os.getenv(
        "OPENAI_MODEL", "gpt-4o-mini"
    ).strip()


def load_curated(path: Path = CURATED_PATH) -> dict[str, dict[str, str]]:
    out: dict[str, dict[str, str]] = {}
    if not path.exists():
        return out
    for line in path.read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if not line:
            continue
        try:
            obj = json.loads(line)
        except json.JSONDecodeError:
            continue
        w = str(obj.get("word", "")).strip().lower()
        if not w or not obj.get("example_en"):
            continue
        out[w] = {
            "word": obj.get("word") or w,
            "example_en": str(obj["example_en"]).strip(),
            "example_zh": str(obj.get("example_zh", "")).strip(),
            "gloss": str(obj.get("gloss", "")).strip(),
            "reviewed": str(obj.get("reviewed", "pass")),
        }
    return out


def append_jsonl(path: Path, rows: list[dict[str, Any]]) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("a", encoding="utf-8") as f:
        for row in rows:
            f.write(json.dumps(row, ensure_ascii=False) + "\n")


def extract_json_array(text: str) -> list[dict[str, Any]]:
    text = text.strip()
    if text.startswith("```"):
        text = re.sub(r"^```(?:json)?\s*", "", text)
        text = re.sub(r"\s*```$", "", text)
    try:
        data = json.loads(text)
        if isinstance(data, list):
            return data
        if isinstance(data, dict):
            if "items" in data and isinstance(data["items"], list):
                return list(data["items"])
            # single object -> one-item list
            return [data]
    except json.JSONDecodeError:
        pass
    m = re.search(r"\[[\s\S]*\]", text)
    if m:
        return json.loads(m.group(0))
    m2 = re.search(r"\{[\s\S]*\}", text)
    if m2:
        obj = json.loads(m2.group(0))
        return [obj] if isinstance(obj, dict) else list(obj)
    raise ValueError(f"No JSON in model output: {text[:200]}")


def chat_json(client, model: str, system: str, user: str, *, retries: int = 4) -> list[dict]:
    last_err: Exception | None = None
    for attempt in range(retries):
        try:
            resp = client.chat.completions.create(
                model=model,
                temperature=0.4 if "QA" in system or "strict" in system.lower() else 0.7,
                stream=False,
                messages=[
                    {"role": "system", "content": system},
                    {"role": "user", "content": user},
                ],
            )
            content = resp.choices[0].message.content or ""
            return extract_json_array(content)
        except Exception as e:  # noqa: BLE001
            last_err = e
            wait = 2 ** attempt
            print(f"  API retry {attempt + 1}/{retries}: {e} (sleep {wait}s)")
            time.sleep(wait)
    raise RuntimeError(f"API failed after retries: {last_err}")


def batch_generate(
    client,
    model: str,
    items: list[tuple[str, str]],
    *,
    feedback: dict[str, str] | None = None,
) -> dict[str, dict[str, str]]:
    lines = []
    for w, g in items:
        note = ""
        if feedback and w.lower() in feedback:
            note = f" | previous_fail_reason: {feedback[w.lower()]}"
        lines.append(f"- word: {w} | gloss: {g}{note}")
    user = (
        "Create one example for each word below.\n"
        "Keep each sentence independent and realistic.\n\n" + "\n".join(lines)
    )
    arr = chat_json(client, model, GEN_SYSTEM, user)
    out: dict[str, dict[str, str]] = {}
    wanted = {w.lower() for w, _ in items}
    for obj in arr:
        w = str(obj.get("word", "")).strip()
        if not w or w.lower() not in wanted:
            continue
        en = str(obj.get("example_en", "")).strip()
        zh = str(obj.get("example_zh", "")).strip()
        if not en or not zh:
            continue
        # Soft check: target word should appear (allow case variants / simple forms)
        if w.lower() not in en.lower() and w.lower().rstrip("s") not in en.lower():
            # still keep; reviewer may fail it
            pass
        out[w.lower()] = {
            "word": w,
            "example_en": en,
            "example_zh": zh,
        }
    return out


def batch_review(
    client,
    model: str,
    items: list[tuple[str, str]],
    candidates: dict[str, dict[str, str]],
) -> dict[str, dict[str, str]]:
    lines = []
    for w, g in items:
        c = candidates.get(w.lower())
        if not c:
            continue
        lines.append(
            f"- word: {w} | gloss: {g}\n"
            f"  EN: {c['example_en']}\n"
            f"  ZH: {c['example_zh']}"
        )
    if not lines:
        return {}
    user = "Review these examples:\n\n" + "\n".join(lines)
    arr = chat_json(client, model, REVIEW_SYSTEM, user)
    out: dict[str, dict[str, str]] = {}
    for obj in arr:
        w = str(obj.get("word", "")).strip().lower()
        if not w:
            continue
        verdict = str(obj.get("verdict", "fail")).strip().lower()
        if verdict not in ("pass", "fail"):
            verdict = "fail"
        out[w] = {
            "verdict": verdict,
            "reason": str(obj.get("reason", "")).strip(),
        }
    return out


def process_batch(
    client,
    model: str,
    batch: list[tuple[str, str]],
    *,
    max_retries: int = 2,
) -> tuple[list[dict[str, Any]], list[dict[str, Any]]]:
    feedback: dict[str, str] = {}
    pending = list(batch)
    passed: list[dict[str, Any]] = []
    failed: list[dict[str, Any]] = []

    for attempt in range(max_retries + 1):
        if not pending:
            break
        print(f"  generate attempt {attempt + 1}: {len(pending)} words")
        try:
            cands = batch_generate(client, model, pending, feedback=feedback or None)
        except Exception as e:  # noqa: BLE001
            print(f"  generate error: {e}")
            for w, g in pending:
                failed.append({"word": w, "gloss": g, "reason": f"generate error: {e}"})
            pending = []
            break
        missing = [w for w, _ in pending if w.lower() not in cands]
        for w in missing:
            feedback[w.lower()] = "model did not return this word"
        # Review only returned candidates
        review_items = [(w, g) for w, g in pending if w.lower() in cands]
        try:
            reviews = batch_review(client, model, review_items, cands)
        except Exception as e:  # noqa: BLE001
            print(f"  review error: {e}")
            reviews = {
                w.lower(): {"verdict": "fail", "reason": f"review error: {e}"}
                for w, _ in review_items
            }
        next_pending: list[tuple[str, str]] = []
        gloss_map = {w.lower(): g for w, g in pending}
        for w, g in pending:
            key = w.lower()
            if key not in cands:
                next_pending.append((w, g))
                continue
            rev = reviews.get(key, {"verdict": "fail", "reason": "missing review"})
            en = cands[key]["example_en"]
            # Hard gate: exact word must appear (case-insensitive whole word)
            if not re.search(rf"\b{re.escape(w)}\b", en, flags=re.I):
                rev = {
                    "verdict": "fail",
                    "reason": f"exact word '{w}' missing in EN sentence",
                }
            if rev["verdict"] == "pass":
                passed.append(
                    {
                        "word": cands[key]["word"],
                        "gloss": gloss_map[key],
                        "example_en": cands[key]["example_en"],
                        "example_zh": cands[key]["example_zh"],
                        "reviewed": "pass",
                        "model": model,
                    }
                )
            else:
                feedback[key] = rev.get("reason") or "failed review"
                next_pending.append((w, g))
        pending = next_pending

    for w, g in pending:
        failed.append(
            {
                "word": w,
                "gloss": g,
                "reason": feedback.get(w.lower(), "exhausted retries"),
            }
        )
    return passed, failed


def main() -> None:
    parser = argparse.ArgumentParser(description="LLM generate+review Anki examples")
    parser.add_argument("--limit", type=int, default=0, help="Only first N missing words")
    parser.add_argument("--batch-size", type=int, default=20)
    parser.add_argument("--offset", type=int, default=0)
    parser.add_argument("--words", default="", help="Comma-separated specific words")
    parser.add_argument("--force", action="store_true", help="Regenerate even if curated")
    parser.add_argument("--max-retries", type=int, default=2)
    args = parser.parse_args()

    from build_deck import load_words

    client, model = get_client()
    print(f"model={model} base={os.getenv('OPENAI_BASE_URL')}")

    all_words = load_words()
    curated = {} if args.force else load_curated()
    print(f"words={len(all_words)} curated={len(curated)}")

    if args.words:
        want = {w.strip().lower() for w in args.words.split(",") if w.strip()}
        todo = [(w, g) for w, g in all_words if w.lower() in want]
    else:
        todo = [(w, g) for w, g in all_words if args.force or w.lower() not in curated]

    if args.offset:
        todo = todo[args.offset :]
    if args.limit > 0:
        todo = todo[: args.limit]

    print(f"todo={len(todo)} batch_size={args.batch_size}")
    if not todo:
        print("Nothing to do.")
        return

    DATA_DIR.mkdir(parents=True, exist_ok=True)
    total_pass = 0
    total_fail = 0
    for i in range(0, len(todo), args.batch_size):
        batch = todo[i : i + args.batch_size]
        print(f"\n=== batch {i // args.batch_size + 1} ({i + 1}-{i + len(batch)}/{len(todo)}) ===")
        for w, _ in batch:
            print(f"  - {w}")
        passed, failed = process_batch(
            client, model, batch, max_retries=args.max_retries
        )
        if passed:
            # If force, rewrite file later; for simplicity append and dedupe on load (last wins via rebuild)
            if args.force:
                # rewrite curated excluding these words then append
                existing = load_curated()
                for row in passed:
                    existing.pop(row["word"].lower(), None)
                CURATED_PATH.parent.mkdir(parents=True, exist_ok=True)
                with CURATED_PATH.open("w", encoding="utf-8") as f:
                    for key in sorted(existing.keys()):
                        f.write(json.dumps(existing[key], ensure_ascii=False) + "\n")
            append_jsonl(CURATED_PATH, passed)
            total_pass += len(passed)
            for row in passed[:3]:
                print(f"  PASS {row['word']}: {row['example_en']}")
        if failed:
            append_jsonl(FAILURES_PATH, failed)
            total_fail += len(failed)
            for row in failed:
                print(f"  FAIL {row['word']}: {row['reason']}")
        # gentle pacing
        time.sleep(0.3)

    # Deduplicate curated file (keep last occurrence)
    merged = load_curated()
    # load_curated keeps first; re-read raw for last-wins
    last: dict[str, dict] = {}
    if CURATED_PATH.exists():
        for line in CURATED_PATH.read_text(encoding="utf-8").splitlines():
            if not line.strip():
                continue
            try:
                obj = json.loads(line)
            except json.JSONDecodeError:
                continue
            w = str(obj.get("word", "")).strip().lower()
            if w and obj.get("example_en"):
                last[w] = {
                    "word": obj.get("word") or w,
                    "example_en": str(obj["example_en"]).strip(),
                    "example_zh": str(obj.get("example_zh", "")).strip(),
                    "gloss": str(obj.get("gloss", "")).strip(),
                    "reviewed": str(obj.get("reviewed", "pass")),
                }
    with CURATED_PATH.open("w", encoding="utf-8") as f:
        for key in sorted(last.keys()):
            f.write(json.dumps(last[key], ensure_ascii=False) + "\n")

    print(f"\nDone. pass={total_pass} fail={total_fail} curated_total={len(last)}")
    print(f"curated: {CURATED_PATH}")
    if total_fail:
        print(f"failures: {FAILURES_PATH}")


if __name__ == "__main__":
    main()

