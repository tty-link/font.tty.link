#!/usr/bin/env python3
"""Build the independent site from src/ and an installed or local npm package.

No font-kku source checkout, npm command, or network request is used.
"""
from __future__ import annotations

import argparse
import base64
import datetime as dt
import gzip
import hashlib
import html
import json
import posixpath
import re
import shutil
import tarfile
from html.parser import HTMLParser
from pathlib import Path, PurePosixPath
from urllib.parse import unquote, urljoin, urlsplit

if __package__:
    from . import build_sample_cards
else:
    import build_sample_cards

ROOT = Path(__file__).resolve().parents[1]
SITE_URL = "https://font.tty.link/"
MANIFEST = "lib/build.json"
NOTICE = """# font.tty.link generated deployment

This checkout contains generated static files. Edit the font.tty.link source
branch (`src/`, `scripts/`, `tests/`) and rebuild with `scripts/build.py`.
The font-kku runtime, authoring library and studio UI come from the npm package.
Do not run a build over the source checkout or edit this generated deployment.
"""
TEXT_SUFFIXES = {".html", ".js", ".mjs", ".css", ".md", ".json", ".txt"}
PUBLIC_DIRS = {"profiles", "spec", "authoring", "studio", "skills", "docs", "bin"}
PUBLIC_FILES = {"package.json", "README.md", "LICENSE", "THIRD_PARTY_NOTICES.md", "TESTING.md"}
REQUIRED = {"font-kku.js", "font-kku.css", "authoring/themes-data.js", "studio/mount.js", "studio/index.html", "skills/font-kku-use/SKILL.md"}
KEEP_IN_OUT = {".cloudflare", ".claude"}
RUNTIME_SUFFIXES = {".html", ".js", ".mjs", ".cjs", ".css", ".svg", ".png", ".webp", ".jpg", ".woff", ".woff2", ".ttf", ".otf"}
JSDELIVR = re.compile(r"cdn\.jsdelivr\.net/npm/((?:@[^/\s\"'<`]+/)?font-kku)@([^/\s\"'<`)]+)/?([^\s\"'<`)\]]*)")
SAMPLE = re.compile(r"<(pre|code|textarea)\b.*?</\1>", re.S)
LOCAL_REF = re.compile(r"""(?:src|href)=["']([^"'#?]+)""", re.I)
ABSOLUTE = re.compile(r"""https?://[^\s"'`)<>\]\\]+""")
OG_IMAGE = re.compile(r'(<meta property="og:image" content=")(?![a-z]+:)([^"]+)(")')
WORLD_REGISTRY = "worlds/registry.js"
WORLD_LINKS = "<!-- WORLD_LINKS -->"
WORLD_ID = re.compile(r"[a-z][a-z0-9-]*")
WORLD_TOPICS = {"build", "edit", "make", "express", "use", "export"}
SYLLABLE_COUNT = re.compile(r"(?<![\d,])(\d{2},?\d{3})\s*(?:자(?!모|판|리)|(?:개(?:의)?\s*)?(?:한글\s*)?(?:음절|글자))")


def wanted(name: str) -> bool:
    path = PurePosixPath(name)
    if name.startswith(("docs/NOTES/", "docs/REVIEW/")) or name in {"MEMORY.md", "AGENTS.md", "CLAUDE.md"}:
        return False
    return (path.parts[0] in PUBLIC_DIRS or name in PUBLIC_FILES or
            name.startswith("tests/baselines/") or
            (len(path.parts) == 1 and name.startswith("font-kku") and path.suffix in TEXT_SUFFIXES | {".ts", ".mts"}))


def package_files(directory: Path | None, archive: Path | None) -> dict[str, bytes]:
    files = {}
    if archive:
        with tarfile.open(archive, "r:*") as tar:
            for member in tar.getmembers():
                parts = PurePosixPath(member.name).parts
                if not parts or parts[0] != "package" or ".." in parts or member.name.startswith("/"):
                    raise ValueError(f"invalid package archive path: {member.name}")
                if member.issym() or member.islnk():
                    raise ValueError(f"package archive contains a link: {member.name}")
                if not member.isfile():
                    continue
                name = "/".join(parts[1:])
                if name in files:
                    raise ValueError(f"duplicate package archive path: {name}")
                if wanted(name):
                    files[name] = tar.extractfile(member).read()
    else:
        directory = directory or ROOT / "node_modules" / "@tty.link" / "font-kku"
        if not (directory / "package.json").is_file():
            raise ValueError("font-kku package is missing; install dependencies or pass --package-dir/--package-tarball")
        for path in sorted(directory.rglob("*")):
            name = path.relative_to(directory).as_posix()
            if wanted(name) and path.is_symlink():
                raise ValueError(f"package contains a link: {name}")
            if wanted(name) and path.is_file():
                files[name] = path.read_bytes()
    meta = json.loads(files.get("package.json", b"{}"))
    site_meta = json.loads((ROOT / "package.json").read_text())
    expected = site_meta["dependencies"]["@tty.link/font-kku"]
    if meta.get("name") != "@tty.link/font-kku" or meta.get("version") != expected:
        raise ValueError(f"expected @tty.link/font-kku@{expected}; got {meta.get('name')}@{meta.get('version')}")
    missing = sorted(REQUIRED - files.keys())
    if missing:
        raise ValueError("package is missing required distribution files: " + ", ".join(missing))
    return files


def lib_target(name: str) -> str:
    return "lib/" + name.replace("skills/font-kku-use/", "skill/", 1) if name.startswith("skills/font-kku-use/") else "lib/" + name


def normalize(name: str) -> str:
    return posixpath.normpath("/" + name).lstrip("/")


class PageLinks(HTMLParser):
    """Collect live attributes and links in markup constructed by inline scripts."""

    def __init__(self):
        super().__init__()
        self.refs = set()
        self.in_script = False

    def handle_starttag(self, tag, attrs):
        self.in_script = tag == "script"
        for key, value in attrs:
            if value and key.endswith(("src", "href")):
                ref = re.split(r"[?#]", value, maxsplit=1)[0]
                if ref:
                    self.refs.add(ref)

    def handle_endtag(self, tag):
        if tag == "script":
            self.in_script = False

    def handle_data(self, data):
        if self.in_script:
            # 설치법을 적은 설명 주석의 예시 태그와 실제로 생성하는 태그를 구분한다.
            code = re.sub(r"^[ \t]*/\*.*?\*/", "", data, flags=re.M | re.S)
            self.refs.update(LOCAL_REF.findall(code))


def check(files: dict[str, bytes], package: dict[str, bytes], site_url: str) -> list[str]:
    """Check real page links and versioned snippets without contacting remote hosts."""
    problems = []
    meta = json.loads(package["package.json"])
    for name, data in files.items():
        if Path(name).suffix not in TEXT_SUFFIXES:
            continue
        text = data.decode()
        for match in JSDELIVR.finditer(text):
            package_name, version, path = (value.rstrip(".,;:") for value in match.groups())
            if package_name != meta["name"] or version != meta["version"]:
                problems.append(f"{name}: unexpected jsDelivr package/version {package_name}@{version}")
            path = urlsplit(path).path
            plain = re.sub(r"\.min\.(js|css)$", r".\1", path)
            if path and "${" not in path and "{{" not in path and plain not in package and not any(p.startswith(path.rstrip('/') + '/') for p in package):
                problems.append(f"{name}: jsDelivr file missing in package: {path}")
        if name.endswith(".html"):
            links = PageLinks()
            links.feed(SAMPLE.sub("", text))
            links.close()
            for ref in links.refs:
                if re.match(r"^(?:[a-z]+:|//|\$\{|\{\{)", ref) or "${" in ref or "' +" in ref:
                    continue
                target = normalize(ref if ref.startswith("/") else posixpath.join(posixpath.dirname(name), ref))
                if ref.endswith("/") or target in ("", "."):
                    target = (target.rstrip("./") + "/" if target not in ("", ".") else "") + "index.html"
                if target not in files:
                    problems.append(f"{name}: {ref} -> missing {target}")
        for url in ABSOLUTE.findall(text):
            if not url.startswith(site_url):
                continue
            target = normalize(urlsplit(url.rstrip(".,;:")).path[len(urlsplit(site_url).path):])
            if target in ("", "."):
                target = "index.html"
            if target not in files and not any(key.startswith(target.rstrip("/") + "/") for key in files):
                problems.append(f"{name}: {url} -> missing {target}")
    return sorted(set(problems))


def compare_published(package: dict[str, bytes], published: dict[str, bytes]) -> None:
    runtime = {name for name in package.keys() | published.keys() if Path(name).suffix in RUNTIME_SUFFIXES}
    changed = [name for name in sorted(runtime) if package.get(name) != published.get(name)]
    if changed:
        raise ValueError("runtime differs from the published package: " + ", ".join(changed))


def world_json(path: Path, expected: type) -> dict | list:
    if path.is_symlink() or not path.is_file():
        raise ValueError(f"{path}: expected a regular file")
    try:
        value = json.loads(path.read_text(encoding="utf-8"))
    except ValueError as error:
        raise ValueError(f"{path}: {error}") from error
    if not isinstance(value, expected):
        raise ValueError(f"{path}: expected a JSON {expected.__name__}")
    return value


def required_text(record: dict, where: str, *fields: str) -> None:
    if not isinstance(record, dict):
        raise ValueError(f"{where}: expected an object")
    for field in fields:
        if not isinstance(record.get(field), str) or not record[field].strip():
            raise ValueError(f"{where}: missing or empty {field}")


def string_list(value: object, where: str) -> list[str]:
    if not isinstance(value, list) or any(not isinstance(item, str) or not item.strip() for item in value):
        raise ValueError(f"{where}: expected an array of nonempty strings")
    return value


def read_topics(path: Path) -> dict:
    topics = world_json(path, dict)
    missing = WORLD_TOPICS - topics.keys()
    if missing:
        raise ValueError(f"{path}: missing topics: {', '.join(sorted(missing))}")
    for name, topic in topics.items():
        required_text(topic, f"{path}: {name}", "summary", "fact", "scope", "evidence")
    build = topics["build"]
    if build.get("syllables") != 19 * 21 * 28 or build.get("cells") != list("ㄱㄴㅁㅅㅇㆍㅡㅣ"):
        raise ValueError(f"{path}: build must describe the eight base cells and 11,172 syllables")
    for name, topic in topics.items():
        check_counts(topic, f"{path}: {name}", topics)
    return topics


def check_counts(record: dict, where: str, topics: dict) -> None:
    """Check explicit five-digit syllable counts in copy. Leave user samples and scene ordering alone."""
    for field in ("title", "body", "intro", "description", "summary"):
        text = record.get(field)
        if isinstance(text, str):
            for count in SYLLABLE_COUNT.findall(text):
                if int(count.replace(",", "")) != topics["build"]["syllables"]:
                    raise ValueError(f"{where}.{field}: incorrect syllable count {count}")


def read_story(path: Path, topics: dict) -> list:
    story = world_json(path, list)
    scenes = set()
    covered = set()
    for index, scene in enumerate(story):
        where = f"{path}[{index}]"
        required_text(scene, where, "id", "title", "body", "demo", "sample")
        if scene["id"] in scenes:
            raise ValueError(f"{where}: duplicate scene id {scene['id']}")
        scenes.add(scene["id"])
        covers = string_list(scene.get("covers"), f"{where}.covers")
        if not covers or set(covers) - topics.keys():
            raise ValueError(f"{where}: empty or unknown topics in covers {covers}")
        covered.update(covers)
        if "build" in covers:
            check_counts(scene, where, topics)
    missing = topics.keys() - covered
    if missing:
        raise ValueError(f"{path}: missing topics: {', '.join(sorted(missing))}")
    return story


def world_registry(folder: Path) -> tuple[dict, set[Path]]:
    """Read only registration data from drafts. Never traverse their assets."""
    if folder.is_symlink():
        raise ValueError(f"source contains a link: {folder}")
    topics = read_topics(folder / "topics.json")
    drafts = set()
    worlds = []
    owners = {}
    for directory in sorted(folder.iterdir()):
        if directory.is_symlink():
            raise ValueError(f"source contains a link: {directory}")
        if not directory.is_dir():
            continue
        path = directory / "world.json"
        world = world_json(path, dict)
        required_text(world, str(path), "id", "status")
        if world["id"] != directory.name:
            raise ValueError(f"{path}: id must match directory name {directory.name}")
        if world["status"] not in ("published", "draft"):
            raise ValueError(f"{path}: expected status published or draft")
        aliases = world.get("aliases", [] if world["status"] == "draft" else None)
        aliases = string_list(aliases, f"{path}: aliases")
        for key in [world["id"], *aliases]:
            if not WORLD_ID.fullmatch(key):
                raise ValueError(f"{path}: invalid world id or alias {key!r}")
            if key in owners:
                raise ValueError(f"{path}: duplicate world id or alias {key!r} in {owners[key]}")
            owners[key] = path
        if world["status"] == "draft":
            drafts.add(directory)
            continue
        required_text(world, str(path), "name", "description", "lead", "appearance", "releasedOn")
        check_counts(world, str(path), topics)
        for field in ("category", "features"):
            string_list(world.get(field), f"{path}: {field}")
        if type(world.get("order")) not in (int, float):
            raise ValueError(f"{path}: expected numeric order")
        if world["lead"] not in topics:
            raise ValueError(f"{path}: unknown lead topic {world['lead']}")
        if world["appearance"] not in ("dark", "light"):
            raise ValueError(f"{path}: appearance must be dark or light")
        try:
            released = dt.date.fromisoformat(world["releasedOn"])
        except ValueError:
            released = None
        if not released or released.isoformat() != world["releasedOn"]:
            raise ValueError(f"{path}: expected releasedOn in YYYY-MM-DD format")
        for file in ("main.js", "style.css", "preview.js"):
            if not (directory / file).is_file():
                raise ValueError(f"{directory / file}: required for a published world")
        story = read_story(directory / "story.json", topics)
        worlds.append({**world, "story": story})
    worlds.sort(key=lambda world: (world["order"], world["id"]))
    return {"worlds": worlds, "topics": topics}, drafts


def source_paths(folder: Path, drafts: set[Path]):
    for path in sorted(folder.iterdir()):
        if path in drafts or path.name == ".DS_Store":
            continue
        if path.is_symlink():
            raise ValueError(f"source contains a link: {path.relative_to(ROOT)}")
        if path.is_dir():
            yield from source_paths(path, drafts)
        elif path.is_file():
            yield path


def site_markdown(name: str, data: bytes, package: dict[str, bytes]) -> bytes:
    """Keep examples verbatim. Resolve links against the packaged files, then the site layout."""
    def rewrite(match: re.Match[str]) -> str:
        label, ref = match.groups()
        url = urlsplit(ref)
        if not url.path or url.scheme or url.netloc or url.path.startswith("/"):
            return match[0]
        target = posixpath.normpath(posixpath.join(posixpath.dirname(name), unquote(url.path)))
        if target not in package and not any(p.startswith(target + "/") for p in package):
            # Previously published guides also reference development-only material.
            return label + " (설치판 미포함)"
        if lib_target(target) == "lib/" + target and lib_target(name) == "lib/" + name:
            return match[0]
        dest = posixpath.relpath(lib_target(target), posixpath.dirname(lib_target(name)))
        return f"[{label}]({url._replace(path=dest).geturl()})"

    lines = []
    fence = None
    for line in data.decode().splitlines(keepends=True):
        marker = re.match(r"^\s*(`{3,}|~{3,})", line)
        if marker:
            char = marker[1][0]
            fence = None if fence == char else fence or char
        elif not fence:
            line = re.sub(r"`[^`]*`|\[([^\]]+)\]\(([^\s)]+)\)",
                          lambda m: rewrite(m) if m[1] is not None else m[0], line)

        lines.append(line)
    return "".join(lines).encode()


def prepare_print_shop(files: dict[str, bytes], package: dict[str, bytes]) -> None:
    """Offer one offline editor next to the filtered works, outside examples/."""
    if "showcase.html" not in files:
        return
    name = "print-shop.html"
    if name in files:
        raise ValueError(f"src/{name} is reserved for printable cards")
    page = files["showcase.html"].decode()
    marker = "<!-- PRINT_SHOP -->"
    if page.count(marker) != 1:
        raise ValueError(f"src/showcase.html: expected one {marker}")
    # 공개판과 개발판이 같은 버전일 수 있다. 글꼴이 빠진 판에서도 인쇄용 작품은 연다.
    try:
        files[name] = build_sample_cards.card_html(package).encode()
    except build_sample_cards.MissingCardProfiles:
        action = '<p class="k-note">작은 인쇄소는 카드용 글꼴 12종을 모두 갖춘 판에서 열 수 있어요.</p>'
    else:
        action = f'<a class="k-btn k-btn--primary" data-print-open href="./{name}">작은 인쇄소 열기 →</a>'
    files["showcase.html"] = page.replace(marker, action).encode()


def prepare_examples(files: dict[str, bytes], package: dict[str, bytes]) -> None:
    """Keep the preview, the catalog and HTML saved outside the site usable with their own packages."""
    index = json.loads(files["examples/index.json"])
    version = json.loads(package["package.json"])["version"]
    # 0.1.7 후보의 글꼴 21종은 같은 번호의 공개 CDN에 없다. 원본에서는 갖춘 쪽을,
    # CDN에서 여는 사본에서는 공개판에 있는 대체 글꼴을 쓴다.
    alternatives = {
        "festival-route.html": {"noseondo": "gothic", "golmok": "pilgi"},
        "exhibit-labels.html": {"bareun": "gothic", "munjang": "pilgi", "madang": "sebul"},
        "book-club.html": {"chaekgalpi": "butgeul", "origi": "dunggeun"},
        "caption-proof.html": {"danmalgi": "pixel", "hoero": "gothic"},
        "postmark.html": {"saesun": "dunggeun", "neoul": "dojang"},
        "final-sound.html": {"nyang": "malang"},
    }
    helper = '<script src="../letter-input.js"></script>'
    for item in index["examples"]:
        name = "examples/" + item["file"]
        text = files[name].decode()
        if helper in text:
            text = text.replace(helper, "<script>\n" + files["letter-input.js"].decode() + "</script>")
        options = alternatives.get(item["file"])
        if options:
            if not all(f"profiles/{key}.css" in package for key in options):
                item["fonts"] = [options.get(font, font) for font in item["fonts"]]
                def replace_fonts(match):
                    values = dict.fromkeys(options.get(name, name) for name in match[2].split())
                    return f' {match[1]}="{" ".join(values)}"'

                text = re.sub(r' (data-fonts?|data-demo-font|font)="([a-z0-9 -]+)"', replace_fonts, text)
            elif version == "0.1.7":
                item["copyFonts"] = options
                mapping = " ".join(f"{key}:{value}" for key, value in options.items())
                tag = f'<meta name="font-kku-copy-fonts" content="{mapping}">'
                text = text.replace("</head>", "  " + tag + "\n</head>")
        files[name] = text.encode()
    files["examples/index.json"] = (json.dumps(index, ensure_ascii=False, indent=2) + "\n").encode()


def prepare_offline_titles(files: dict[str, bytes], package: dict[str, bytes]) -> None:
    """The two title tools share a runtime. Load each optional sheet only on an explicit request."""
    samples = b"data-picks-save" in files.get("fonts.html", b"")
    if not samples and b'id="df-save-offline"' not in files.get("device-font.html", b""):
        return
    name = "device-runtime.local.js"
    if name in files:
        raise ValueError(f"src/{name} is reserved for offline titles")
    assets = {"LICENSE": package["LICENSE"].decode()}
    paths = ["font-kku.js", "font-kku.css", "profiles/sebul.css", "profiles/gothic.css", "profiles/jikgyeol.css"]
    if samples:
        assets["THIRD_PARTY_NOTICES.md"] = package["THIRD_PARTY_NOTICES.md"].decode()
        paths.append("font-kku-looks.css")
    for path in paths:
        mime = "text/javascript" if path.endswith(".js") else "text/css"
        assets[path] = f"data:{mime};charset=utf-8;base64," + base64.b64encode(package[path]).decode("ascii")
    files[name] = ("window.FontKkuTitleAssets=" + json.dumps(assets, ensure_ascii=False) + ";\n").encode()
    if not samples:
        return
    # file://에서도 같은 패키지의 한 글꼴만 읽는다. 다른 글꼴을 미리 읽거나 다시 내보내지 않는다.
    for path, data in package.items():
        match = re.fullmatch(r"profiles/([a-z0-9-]+)\.css", path)
        if not match or path in paths or match[1] in {"default", "classic", "gothic2"}:
            continue
        font = match[1]
        name = f"font-sheets/{font}.js"
        if name in files:
            raise ValueError(f"src/{name} is reserved for offline titles")
        css = data.decode()
        rules = re.sub(r"/\*.*?\*/", "", css, flags=re.S)
        sprite = f'url("./{font}.svg")'
        if re.search(r"@import|url\s*\(", rules.replace(sprite, ""), re.I):
            raise ValueError(f"{path}: unexpected asset in offline title")
        sheet = {"id": font, "css": css}
        if sprite in rules:
            sheet["svg"] = package[f"profiles/{font}.svg"].decode()
        payload = json.dumps(sheet, ensure_ascii=False, separators=(",", ":")).encode()
        packed = base64.b64encode(gzip.compress(payload, compresslevel=6, mtime=0))
        files[name] = b'document.currentScript.fontKkuSheet="' + packed + b'";\n'


def build_files(package: dict[str, bytes], site_url: str = SITE_URL, published_verified: bool = False) -> dict[str, bytes]:
    files = {}
    for name, data in package.items():
        # 설치 폴더의 사용 설명서는 사이트에서 기존 /lib/skill/ 주소로 열린다.
        if name.endswith(".md"):
            data = site_markdown(name, data, package)
        files[lib_target(name)] = data
    registry, drafts = world_registry(ROOT / "src" / "worlds")
    for path in source_paths(ROOT / "src", drafts):
        name = path.relative_to(ROOT / "src").as_posix()
        if name == WORLD_REGISTRY:
            raise ValueError(f"src/{name} is reserved for the generated world registry")
        if name == "lib" or name.startswith("lib/"):
            raise ValueError("src/lib is reserved for package distribution assets")
        data = path.read_bytes()
        if path.suffix in TEXT_SUFFIXES:
            text = data.decode()
            text = OG_IMAGE.sub(lambda m: m.group(1) + urljoin(site_url + name, m.group(2)) + m.group(3), text)
            if name == "device-font.html":
                # 두 패키지가 같은 버전일 수 있다. 실제 작업실의 전달 기능을 확인한다.
                supported = "studio/font-studio-device.js" in package
                text = text.replace("{{DEVICE_STUDIO}}", "yes" if supported else "no")
            data = text.encode()
        files[name] = data
    prepare_offline_titles(files, package)
    # file://에서 fetch가 막히는 브라우저용 사본. 웹에서는 기존 JSON과 개별 HTML만 읽는다.
    if "examples/index.json" in files:
        prepare_examples(files, package)
        sources = {"./" + name: data.decode() for name, data in files.items()
                   if re.fullmatch(r"examples/[a-z0-9-]+\.html", name)}
        for key, data in (("Index", json.loads(files["examples/index.json"])), ("Sources", sources)):
            name = f"examples/{key.lower()}.local.js"
            if name in files:
                raise ValueError(f"src/{name} is reserved for the local gallery")
            encoded = json.dumps(data, ensure_ascii=False, allow_nan=False, separators=(",", ":"))
            files[name] = f"window.FontKkuLocal{key} = {encoded};\n".encode()
    prepare_print_shop(files, package)
    payload = json.dumps(registry, ensure_ascii=False, allow_nan=False, separators=(",", ":"))
    files[WORLD_REGISTRY] = ("window.FontKkuWorlds = " + payload + ";\n").encode()
    if registry["worlds"] or "worlds.html" in files:
        page = files.get("worlds.html", b"").decode()
        if page.count(WORLD_LINKS) != 1:
            raise ValueError(f"src/worlds.html: expected one {WORLD_LINKS}")
        links = "\n".join(f'<li><a href="./index.html#world={world["id"]}">{html.escape(world["name"])}</a></li>'
                          for world in registry["worlds"])
        files["worlds.html"] = page.replace(WORLD_LINKS, links).encode()
    files["README.md"] = files["AGENTS.md"] = NOTICE.encode()
    files["CLAUDE.md"] = b"@AGENTS.md\n"
    files[".gitignore"] = b".DS_Store\n.cloudflare/\n.claude/\n"
    meta = json.loads(package["package.json"])
    manifest = {"builder": "font.tty.link/source-v1", "name": meta["name"], "version": meta["version"],
                "built": dt.datetime.now(dt.timezone.utc).replace(microsecond=0).isoformat(),
                "base": f"https://cdn.jsdelivr.net/npm/{meta['name']}@{meta['version']}/",
                "publishedVerified": published_verified,
                "skill": site_url + "lib/skill/SKILL.md",
                "sha256": {name: hashlib.sha256(data).hexdigest() for name, data in sorted(files.items())}}
    files[MANIFEST] = (json.dumps(manifest, ensure_ascii=False, indent=2) + "\n").encode()
    problems = check(files, package, site_url)
    if problems:
        raise ValueError("broken links:\n  " + "\n  ".join(problems))
    return files


def validate_output(out: Path) -> None:
    out = out.resolve()
    if out == ROOT or out in ROOT.parents or (out / ".git").exists():
        raise ValueError("--out must be a generated-output directory, outside repository roots")
    for protected in ("src", "scripts", "tests", "node_modules", ".git"):
        path = ROOT / protected
        if out == path or path in out.parents or out in path.parents:
            raise ValueError(f"--out overlaps protected source directory: {protected}")


def write_output(out: Path, files: dict[str, bytes], force: bool = False) -> None:
    validate_output(out)
    if out.exists() and any(out.iterdir()):
        manifest_path = out / MANIFEST
        try:
            manifest = json.loads(manifest_path.read_text())
            if manifest.get("builder") != "font.tty.link/source-v1":
                raise ValueError("wrong builder")
            old = manifest["sha256"]
        except (OSError, KeyError, ValueError, TypeError) as error:
            raise ValueError(f"--out is not a source-site build directory: {out}") from error
        current = {p.relative_to(out).as_posix(): hashlib.sha256(p.read_bytes()).hexdigest()
                   for p in out.rglob("*") if p.is_file() and p.relative_to(out).as_posix() != MANIFEST
                   and p.name != ".DS_Store" and p.relative_to(out).parts[0] not in KEEP_IN_OUT}
        if current != old and not force:
            raise ValueError("--out contains edits; preserve them in src/ before removing and rebuilding the output directory")
        for path in out.iterdir():
            if path.name not in KEEP_IN_OUT:
                shutil.rmtree(path) if path.is_dir() else path.unlink()
    out.mkdir(parents=True, exist_ok=True)
    for name, data in files.items():
        target = out / name
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_bytes(data)


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    source = parser.add_mutually_exclusive_group()
    source.add_argument("--package-dir", type=Path, help="installed/extracted npm package directory")
    source.add_argument("--package-tarball", type=Path, help="local npm pack archive; never downloaded")
    parser.add_argument("--out", type=Path, default=ROOT / "dist")
    parser.add_argument("--site-url", default=SITE_URL)
    parser.add_argument("--check", action="store_true", help="build and check in memory without writing")
    parser.add_argument("--force", action="store_true", help="overwrite edited generated output; source protections still apply")
    parser.add_argument("--published-tarball", type=Path, help="compare runtime bytes with an independently obtained registry release archive")
    parser.add_argument("--require-published", action="store_true", help="refuse deployment output unless --published-tarball matches")
    args = parser.parse_args()
    if not args.site_url.endswith("/"):
        parser.error("--site-url must end with /")
    try:
        if not args.check:
            validate_output(args.out)
        package = package_files(args.package_dir, args.package_tarball)
        if args.require_published and not args.published_tarball:
            raise ValueError("--require-published needs --published-tarball from the npm registry")
        if args.published_tarball:
            published = package_files(None, args.published_tarball)
            compare_published(package, published)
        files = build_files(package, args.site_url, bool(args.published_tarball))
        if not args.check:
            write_output(args.out.resolve(), files, args.force)
        print(json.dumps({"files": len(files), "package": json.loads(package["package.json"])["version"],
                          "checked": args.check, "publishedVerified": bool(args.published_tarball)}))
    except (ValueError, OSError, tarfile.TarError) as error:
        raise SystemExit(f"build: {error}") from error


if __name__ == "__main__":
    main()
