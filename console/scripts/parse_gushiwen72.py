#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Parse 高中生必背古诗文72篇.md → console/src/data/gushiwen72.ts"""

from __future__ import annotations

import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
MD = ROOT / "备考资料" / "语文" / "高中生必背古诗文72篇.md"
OUT = ROOT / "console" / "src" / "data" / "gushiwen72.ts"

SECTION_MAP = {
    "（一）必修": ("wenyan", "必修"),
    "（二）选择性必修": ("wenyan", "选必"),
    "（三）选修": ("wenyan", "选修"),
}


def main() -> None:
    text = MD.read_text(encoding="utf-8")
    lines = text.splitlines()

    pieces: list[dict] = []
    kind = "wenyan"
    group = "必修"
    cur: dict | None = None
    buf: list[str] = []

    def flush() -> None:
        nonlocal cur, buf
        if not cur:
            return
        body = "\n".join(buf).strip()
        body = re.sub(r"\n{3,}", "\n\n", body)
        cur["text"] = body
        pieces.append(cur)
        cur = None
        buf = []

    heading_re = re.compile(r"^###\s+(\d+)\.\s*(.+)$")
    h2_re = re.compile(r"^##\s+(.+)$")
    h1_re = re.compile(r"^#\s+(.+)$")

    for line in lines:
        if h1_re.match(line):
            title = h1_re.match(line).group(1)
            if "诗词曲" in title:
                flush()
                kind = "shici"
                group = "诗词曲"
            elif "文言文" in title:
                flush()
                kind = "wenyan"
                group = "必修"
            continue

        m2 = h2_re.match(line)
        if m2:
            h = m2.group(1)
            if "使用建议" in h:
                flush()
                break
            for key, (k, g) in SECTION_MAP.items():
                if key in h:
                    flush()
                    kind, group = k, g
                    break
            continue

        mh = heading_re.match(line)
        if mh:
            flush()
            num = int(mh.group(1))
            title = mh.group(2).strip()
            # strip trailing notes in title like （节选）
            cur = {
                "id": f"gs{num:02d}",
                "no": num,
                "title": title,
                "kind": kind,
                "group": group,
                "text": "",
            }
            buf = []
            continue

        if cur is not None:
            # skip horizontal rules and trailing usage section after last poem
            if line.startswith("---") and cur["no"] >= 40 and kind == "shici":
                # might be between pieces; keep collecting until next ###
                continue
            if line.startswith("## 使用建议"):
                flush()
                break
            if line.startswith("*整理日期"):
                flush()
                break
            buf.append(line)

    flush()

    # Deduplicate / fix: poetry section numbers restart at 1 in the md
    # In the source file, poetry uses ### 1. 静女 etc. so no collision with wenyan if we use sequential ids from parse order
    # Re-number ids by appearance order to be unique
    for i, p in enumerate(pieces, start=1):
        p["id"] = f"gs{i:02d}"
        p["no"] = i

    # TypeScript emit
    payload = json.dumps(pieces, ensure_ascii=False, indent=2)
    ts = f"""/* Auto-generated from 备考资料/语文/高中生必背古诗文72篇.md — do not edit by hand */
export type GushiKind = 'wenyan' | 'shici'

export interface GushiPiece {{
  id: string
  no: number
  title: string
  kind: GushiKind
  group: string
  text: string
}}

export const GUSHIWEN72: GushiPiece[] = {payload}

export const GUSHI_GROUPS = ['必修', '选必', '选修', '诗词曲'] as const
"""
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(ts, encoding="utf-8")
    print(f"Wrote {OUT} ({len(pieces)} pieces)")
    for p in pieces[:3]:
        print(p["no"], p["title"], p["group"], len(p["text"]))
    for p in pieces[-3:]:
        print(p["no"], p["title"], p["group"], len(p["text"]))


if __name__ == "__main__":
    main()
