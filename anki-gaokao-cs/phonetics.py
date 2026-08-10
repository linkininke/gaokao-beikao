#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""American IPA helpers for Gaokao 3500 words (CMU-based via eng-to-ipa)."""

from __future__ import annotations

import re

_converter = None


def _get_converter():
    global _converter
    if _converter is None:
        import eng_to_ipa as ipa  # type: ignore

        _converter = ipa
    return _converter


def american_ipa(word: str) -> str:
    """Return /.../ IPA for American English; empty string if unknown."""
    w = word.strip()
    if not w:
        return ""
    try:
        ipa = _get_converter()
        raw = ipa.convert(w, keep_punct=False, retrieve_all=False)
    except Exception:  # noqa: BLE001
        return ""
    if not raw:
        return ""
    # eng-to-ipa marks unknowns with *
    if "*" in raw:
        return ""
    raw = raw.strip().lower()
    raw = re.sub(r"\s+", " ", raw)
    if not raw or not re.search(r"[a-zɪʊɑɔæəɚɝθðʃʒŋˈˌː]", raw):
        # allow common IPA chars; if convert failed oddly, skip
        if not re.search(r"[a-z]", raw):
            return ""
    return f"/{raw}/"
