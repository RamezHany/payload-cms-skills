#!/usr/bin/env python3
"""Refresh the skills.sh total install count in README.md and docs/index.html.

Source of truth: the public skills.sh badge endpoint
https://skills.sh/b/RamezHany/payload-cms-skills (an SVG whose text carries
the total install count). If the badge cannot be fetched or parsed, or the
parsed number is lower than the published one, the files are left untouched
and the script exits 0 with a warning, so a skills.sh outage never breaks
the daily workflow or publishes a smaller number.
"""
import re
import sys
import urllib.request
from pathlib import Path

BADGE_URL = "https://skills.sh/b/RamezHany/payload-cms-skills"
START = "<!-- skills-installs:start -->"
END = "<!-- skills-installs:end -->"
FILES = ["README.md", "docs/index.html"]


def parse_count(svg: str):
    # Badge text looks like "40 installs" or "49.9K installs".
    m = re.search(r"([\d][\d,]*(?:\.\d+)?)\s*([KMB])?\s*installs", svg, re.I)
    if not m:
        return None
    value = float(m.group(1).replace(",", ""))
    mult = {"K": 1_000, "M": 1_000_000, "B": 1_000_000_000}.get(m.group(2) or "", 1)
    return int(value * mult)


def format_count(n: int) -> str:
    return f"{n:,}"


def current_count(text: str):
    m = re.search(re.escape(START) + r".*?([\d][\d,]*)\s+total installs", text, re.S)
    return int(m.group(1).replace(",", "")) if m else None


def main() -> int:
    try:
        req = urllib.request.Request(BADGE_URL, headers={"User-Agent": "payload-cms-skills-install-counter"})
        with urllib.request.urlopen(req, timeout=30) as resp:
            svg = resp.read().decode("utf-8", "replace")
    except Exception as exc:  # network / HTTP error: keep published number
        print(f"warning: could not fetch skills.sh badge ({exc}); keeping published count")
        return 0

    count = parse_count(svg)
    if count is None:
        print("warning: could not parse install count from skills.sh badge; keeping published count")
        return 0

    root = Path(__file__).resolve().parent.parent
    for rel in FILES:
        path = root / rel
        text = path.read_text(encoding="utf-8")
        published = current_count(text)
        if published is not None and count < published:
            print(f"warning: badge count {count} < published {published} in {rel}; keeping published count")
            continue
        new_text, n = re.subn(
            re.escape(START) + r".*?" + re.escape(END),
            lambda m: re.sub(r"[\d][\d,]*(?=\s+total installs)", format_count(count), m.group(0)),
            text,
            flags=re.S,
        )
        if n == 0:
            print(f"warning: markers not found in {rel}; skipped")
            continue
        if new_text != text:
            path.write_text(new_text, encoding="utf-8")
            print(f"{rel}: updated to {format_count(count)} total installs")
        else:
            print(f"{rel}: already {format_count(count)} total installs")
    return 0


if __name__ == "__main__":
    sys.exit(main())
