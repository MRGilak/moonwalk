#!/usr/bin/env python3
"""Publish notes from the Obsidian vault to the Jekyll site in one command.

Steps:
  1. Run the Obsidian -> Jekyll Markdown converter (unless --skip-convert).
  2. Auto-tag notes and rebuild notes/tag/<slug>.md pages.
  3. Regenerate the notes graph, social-preview images (if Pillow is available)
     and JS bundles.
  4. Optionally start the local Jekyll server (--serve).

Defaults match the local Windows setup; override with --vault, --converter and
--output-dir if your folders live elsewhere.

Usage:
  python bin/publish_notes.py
  python bin/publish_notes.py --skip-convert --serve
  python bin/publish_notes.py --vault "D:/Obsidian/Vault" --converter path/to/convert.py
"""

import argparse
import os
import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DEFAULT_VAULT = Path(r"E:\Documents\Obsidian\Convert\Obsidian Notes Input")
DEFAULT_CONVERTER = Path(r"C:\code\VS Code\Obsidian to html\markdown_to_html_with_api.py")


def run(cmd, cwd=ROOT):
    printable = " ".join(str(part) for part in cmd)
    print(f"\n==> {printable}")
    subprocess.run(cmd, cwd=str(cwd), check=True)


def converter_python(converter):
    """Prefer the vault project's virtualenv if it exists."""
    candidates = []
    if os.environ.get("CONVERTER_PYTHON"):
        candidates.append(os.environ["CONVERTER_PYTHON"])
    for name in (".venv\\Scripts\\python.exe", "venv\\Scripts\\python.exe", ".venv/bin/python", "venv/bin/python"):
        candidates.append(str(Path(converter).parent / name))
    candidates.append(sys.executable)
    for candidate in candidates:
        if candidate and Path(candidate).exists():
            return candidate
    return sys.executable


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--vault", type=Path, default=DEFAULT_VAULT, help="Obsidian vault folder to convert")
    parser.add_argument("--converter", type=Path, default=DEFAULT_CONVERTER, help="markdown_to_html_with_api.py path")
    parser.add_argument("--output-dir", type=Path, default=ROOT, help="Jekyll repo root (default: this repo)")
    parser.add_argument("--skip-convert", action="store_true", help="Skip the Obsidian converter, only regenerate site files")
    parser.add_argument("--serve", action="store_true", help="Run `bundle exec jekyll serve` after publishing")
    parser.add_argument("--skip-graph", action="store_true", help="Skip notes graph regeneration")
    parser.add_argument("--skip-og", action="store_true", help="Skip Open Graph image regeneration")
    parser.add_argument("--skip-bundle", action="store_true", help="Skip JS bundle regeneration")
    args = parser.parse_args()

    output_dir = args.output_dir.resolve()
    if not (output_dir / "_notes").is_dir():
        sys.exit(f"Not a Jekyll notes output folder (missing _notes): {output_dir}")

    if not args.skip_convert:
        if not args.vault.is_dir():
            sys.exit(f"Vault not found: {args.vault} (pass --vault or use --skip-convert)")
        if not args.converter.is_file():
            sys.exit(f"Converter not found: {args.converter} (pass --converter or use --skip-convert)")
        python = converter_python(args.converter)
        run([python, str(args.converter), str(args.vault), str(output_dir)])

    run([sys.executable, str(output_dir / "bin" / "autotag_notes.py")], cwd=output_dir)

    if not args.skip_graph:
        run([sys.executable, str(output_dir / "bin" / "generate_notes_graph.py")], cwd=output_dir)

    if not args.skip_og:
        try:
            run([sys.executable, str(output_dir / "bin" / "generate_note_og.py")], cwd=output_dir)
        except subprocess.CalledProcessError:
            print("Warning: OG image generation failed (is Pillow installed? try `pip install pillow`). Continuing.")

    if not args.skip_bundle:
        run([sys.executable, str(output_dir / "bin" / "bundle_js.py")], cwd=output_dir)

    print(f"\nPublished notes into {output_dir}.")

    if args.serve:
        jekyll = shutil.which("bundle")
        if not jekyll:
            sys.exit("`bundle` was not found on PATH; run `bundle exec jekyll serve` manually.")
        run([jekyll, "exec", "jekyll", "serve", "--host", "0.0.0.0", "--port", "4000"], cwd=output_dir)


if __name__ == "__main__":
    main()
