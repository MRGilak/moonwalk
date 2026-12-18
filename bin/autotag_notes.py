#!/usr/bin/env python3
"""Auto-tag the notes collection.

First-pass tagging from structure:
  * top-level discipline folder (e.g. Control, Robotics)
  * every intermediate folder on the path (e.g. Adaptive Control, MFAC)
  * existing front matter tags (so tags added by the converter survive)
  * leading hashtag lines already in the content (#Control #SignalControlSystems)

Writes a `tags:` list into each note's front matter, removes the leading
hashtag lines from the body (they are rendered as tag chips instead), and
regenerates notes/tag/<slug>.md — a page per tag — so Jekyll publishes
/notes/tag/<slug>/.

NOTE: pages are used (not a `tags` collection) because Jekyll 4.2.2 overflows
the stack when a collection-doc page iterates the `site.notes` collection.

Usage: python3 bin/autotag_notes.py [--dry-run]
"""

import argparse
import re
import sys
import unicodedata
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
NOTES_DIR = ROOT / "_notes"
TAG_PAGES_DIR = ROOT / "notes" / "tag"
SKIP = {"Home.md"}

HASHTAG_RE = re.compile(r"#([A-Za-z0-9][A-Za-z0-9_/-]*)")
HASHTAG_TOKEN_RE = re.compile(r"#[A-Za-z0-9][A-Za-z0-9_/-]*")
CAMEL_RE = re.compile(r"(?<=[a-z0-9])(?=[A-Z][a-z])|(?<=[A-Z])(?=[A-Z][a-z])")

LAYOUT = """---
layout: notetag
tag: "{tag}"
title: "{tag}"
count: {count}
---
"""


def slugify(name):
    normalized = unicodedata.normalize("NFKD", name).encode("ascii", "ignore").decode()
    slug = re.sub(r"[^A-Za-z0-9]+", "-", normalized).strip("-").lower()
    return slug or "misc"


def tidy(name):
    spaced = CAMEL_RE.sub(" ", name)
    spaced = re.sub(r"[_/-]+", " ", spaced)
    return " ".join(part for part in spaced.split())


def tag_key(name):
    return re.sub(r"[^a-z0-9]+", " ", name.lower()).strip()


def dedupe_tags(tags):
    seen = set()
    out = []
    for tag in tags:
        key = tag_key(tag)
        if key and key not in seen:
            seen.add(key)
            out.append(tag)
    return out


def is_hashtag_line(line):
    stripped = line.strip()
    if not stripped or not stripped.startswith("#"):
        return False
    return all(HASHTAG_TOKEN_RE.fullmatch(tok) for tok in stripped.split())


def split_front_matter(raw):
    lines = raw.split("\n")
    if lines and lines[0].strip() == "---":
        for i in range(1, len(lines)):
            if lines[i].strip() == "---":
                return lines[: i + 1], lines[i + 1 :]
    return [], lines


def existing_tags(raw):
    fm_lines, _ = split_front_matter(raw)
    if not fm_lines:
        return []
    tags = []
    in_tags = False
    for line in fm_lines[1:-1]:
        if re.match(r"^tags:\s*$", line):
            in_tags = True
            continue
        if in_tags:
            m = re.match(r'^\s*-\s+["\']?(.*?)["\']?\s*$', line)
            if m:
                tags.append(m.group(1))
            else:
                in_tags = False
    return tags


def lead_hashtags(text):
    tags = []
    for line in text.splitlines():
        if not line.strip():
            continue
        if not is_hashtag_line(line):
            break
        for token in HASHTAG_RE.findall(line):
            tags.append(tidy(token))
    return tags


def collect_tags(rel_path, raw):
    parts = rel_path.with_suffix("").parts
    tags = [parts[0]]  # discipline folder
    tags.extend(parts[1:-1])  # intermediate folders
    tags.extend(existing_tags(raw))
    _, body_lines = split_front_matter(raw)
    tags.extend(lead_hashtags("\n".join(body_lines)))
    return dedupe_tags(tags)


def replace_front_matter_tags(fm_lines, tags):
    lines = list(fm_lines)
    start = None
    for i, line in enumerate(lines[:15]):
        if line.rstrip() == "layout: note":
            start = i + 1
            break
    if start is None:
        return lines

    j = start
    if j < len(lines) and lines[j].startswith("tags:"):
        j += 1
        while j < len(lines) and lines[j].startswith("  - "):
            j += 1
    block = []
    if tags:
        block.append("tags:")
        block.extend(f'  - "{tag}"' for tag in tags)
    return lines[:start] + block + lines[j:]


def update_note(raw, tags):
    fm_lines, body_lines = split_front_matter(raw)
    if not fm_lines:
        return raw
    fm_lines = replace_front_matter_tags(fm_lines, tags)

    idx = 0
    while idx < len(body_lines):
        stripped = body_lines[idx].strip()
        if not stripped or is_hashtag_line(body_lines[idx]):
            idx += 1
            continue
        break
    rest = body_lines[idx:]

    body = ["", *rest] if rest else [""]
    updated = "\n".join(fm_lines + body)
    if raw.endswith("\n") and not updated.endswith("\n"):
        updated += "\n"
    return updated


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--dry-run", action="store_true")
    args = parser.parse_args()

    tag_counts = {}
    changed = 0
    skipped = 0
    for path in sorted(NOTES_DIR.rglob("*.md")):
        if path.name in SKIP:
            skipped += 1
            continue
        rel = path.relative_to(NOTES_DIR)
        text = path.read_text(encoding="utf-8")
        tags = collect_tags(rel, text)
        for tag in tags:
            tag_counts[tag] = tag_counts.get(tag, 0) + 1
        if not args.dry_run:
            path.write_text(update_note(text, tags), encoding="utf-8")
        changed += 1

    if not args.dry_run:
        TAG_PAGES_DIR.mkdir(parents=True, exist_ok=True)
        for stale in TAG_PAGES_DIR.glob("*.md"):
            stale.unlink()
        for tag, count in sorted(tag_counts.items()):
            slug = slugify(tag)
            (TAG_PAGES_DIR / f"{slug}.md").write_text(
                LAYOUT.format(tag=tag, count=count), encoding="utf-8"
            )

    print(f"Processed {changed} notes ({skipped} skipped), {len(tag_counts)} tags.")
    print("Tags:", ", ".join(f"{k} ({v})" for k, v in sorted(tag_counts.items())))
    return 0


if __name__ == "__main__":
    sys.exit(main())
