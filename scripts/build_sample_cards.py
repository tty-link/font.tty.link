#!/usr/bin/env python3
"""Make a standalone, editable proof from the pinned font-kku package."""
from __future__ import annotations

import argparse
import base64
import gzip
import hashlib
import html
import json
import re
from pathlib import Path

TEMPLATES = Path(__file__).with_name("sample_cards")


class MissingCardProfiles(ValueError):
    """The installed package cannot offer the four printable designs."""


def card_html(files: dict[str, bytes]) -> str:
    cards = json.loads((TEMPLATES / "cards.json").read_text(encoding="utf-8"))
    ids = [key for card in cards.values() for key in card["fonts"]]
    names = json.loads(files.get("spec/themes.json", b"{}")).get("fonts", {})
    missing = [key for key in ids if not names.get(key, {}).get("name")
               or not files.get(f"profiles/{key}.css") or not files.get(f"profiles/{key}.svg")]
    if missing:
        raise MissingCardProfiles("this package lacks the required card profiles: " + ", ".join(missing))
    bank = {}
    for key in ids:
        css = files[f"profiles/{key}.css"].decode()
        if set(re.findall(r'url\((.*?)\)', css)) != {f'"./{key}.svg"'}:
            raise ValueError(f"expected one local sprite for {key}")
        sprite = files[f"profiles/{key}.svg"]
        bank[key] = {
            "name": names[key]["name"],
            "css": css,
            "svg": base64.b64encode(gzip.compress(sprite, compresslevel=6, mtime=0)).decode(),
        }

    data = json.dumps({"cards": cards, "fonts": bank}, ensure_ascii=False, separators=(",", ":"))
    artwork = "\n".join(f'<template id="art-{key}">' + (TEMPLATES / f"{key}.svg").read_text(encoding="utf-8") +
                        "</template>" for key in cards)
    parts = {
        "DATA": data.replace("<", r"\u003c"),
        "ARTWORK": artwork,
        "NOTICES": html.escape((files["LICENSE"] + b"\n" + files["THIRD_PARTY_NOTICES.md"]).decode()),
        "CORE_CSS": files["font-kku.css"].decode(),
        "CORE_JS": files["font-kku.js"].decode(),
        "CARDS_CSS": (TEMPLATES / "cards.css").read_text(encoding="utf-8"),
        "CARDS_JS": (TEMPLATES / "cards.js").read_text(encoding="utf-8"),
    }
    for key in ("CORE_JS", "CARDS_JS", "CORE_CSS", "CARDS_CSS"):
        end = "</script" if key.endswith("JS") else "</style"
        if end in parts[key].lower():
            raise ValueError(f"cannot safely embed {key}")
    template = (TEMPLATES / "index.html").read_text(encoding="utf-8")
    return re.sub(r"@@([A-Z_]+)@@", lambda m: parts[m[1]], template).rstrip()


def main() -> None:
    from build import package_files

    cli = argparse.ArgumentParser(description=__doc__)
    src = cli.add_mutually_exclusive_group()
    src.add_argument("--package-dir", type=Path)
    src.add_argument("--package-tarball", type=Path)
    cli.add_argument("--out", required=True, type=Path, help="New standalone HTML file outside the deployment")
    args = cli.parse_args()
    if args.out.suffix.lower() != ".html":
        cli.error("expected a new .html output file")
    try:
        page = card_html(package_files(args.package_dir, args.package_tarball)).encode()
        args.out.parent.mkdir(parents=True, exist_ok=True)
        with args.out.open("xb") as output:
            output.write(page)
    except (ValueError, OSError, KeyError) as error:
        cli.error(str(error))
    print(f"{args.out}  {len(page)} bytes  sha256 {hashlib.sha256(page).hexdigest()}")


if __name__ == "__main__":
    main()
