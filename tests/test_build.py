"""Offline build and output protection contracts; no installed package is needed."""
from __future__ import annotations

import gzip
import hashlib
import base64
import importlib.util
import io
import json
from pathlib import Path
import re
import sys
import tarfile
import tempfile
import unittest
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location("site_build", ROOT / "scripts/build.py")
B = importlib.util.module_from_spec(spec)
with patch.object(sys, "path", [str(ROOT / "scripts"), *sys.path]):
    spec.loader.exec_module(B)
version_spec = importlib.util.spec_from_file_location("site_version", ROOT / "scripts/update_package.py")
V = importlib.util.module_from_spec(version_spec)
version_spec.loader.exec_module(V)
preview_spec = importlib.util.spec_from_file_location("site_preview", ROOT / "scripts/site_preview_check.py")
P = importlib.util.module_from_spec(preview_spec)
preview_spec.loader.exec_module(P)


def built(files):
    manifest = {"builder": "font.tty.link/source-v1", "sha256": {
        name: hashlib.sha256(data).hexdigest() for name, data in files.items()}}
    return {**files, B.MANIFEST: json.dumps(manifest).encode()}


FILES = built({"index.html": b"<p>hi</p>", "lib/font-kku.js": b"// runtime", "CNAME": b"font.tty.link"})


class DocumentPaths(unittest.TestCase):
    def test_site_guide_links(self):
        guide = "skills/font-kku-use/SKILL.md"
        package = {"README.md": f"[guide]({guide})".encode(), guide: b"[setup](setup.md#start)",
                   "skills/font-kku-use/setup.md": b"# Start"}
        self.assertEqual(B.site_markdown("README.md", package["README.md"], package), b"[guide](skill/SKILL.md)")
        self.assertEqual(B.site_markdown(guide, package[guide], package), package[guide])
        old = b"[notes](docs/NOTES/example.md) [`fixture`](tests/fixtures/) `[sample](a)`"
        self.assertEqual(B.site_markdown("README.md", old, package).decode(), "notes (설치판 미포함) `fixture` (설치판 미포함) `[sample](a)`")

class OutputProtection(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.out = Path(self.temp.name) / "output"

    def test_empty_missing_and_repeated_build(self):
        B.write_output(self.out, FILES)
        B.write_output(self.out, FILES)
        self.assertEqual((self.out / "index.html").read_bytes(), b"<p>hi</p>")

    def test_changed_added_removed_files_stop_without_modifying_output(self):
        edits = (
            lambda: (self.out / "index.html").write_text("hand edit"),
            lambda: (self.out / "extra.html").write_text("new page"),
            lambda: (self.out / "lib/font-kku.js").unlink(),
        )
        for edit in edits:
            with self.subTest(edit=edit):
                B.write_output(self.out, FILES, force=True)
                edit()
                before = {p.relative_to(self.out): p.read_bytes() for p in self.out.rglob("*") if p.is_file()}
                with self.assertRaisesRegex(ValueError, "contains edits"):
                    B.write_output(self.out, FILES)
                self.assertEqual(before, {p.relative_to(self.out): p.read_bytes() for p in self.out.rglob("*") if p.is_file()})

    def test_force_only_overwrites_recognized_generated_output(self):
        B.write_output(self.out, FILES)
        (self.out / "index.html").write_text("hand edit")
        B.write_output(self.out, FILES, force=True)
        self.assertEqual((self.out / "index.html").read_bytes(), b"<p>hi</p>")
        other = self.out.parent / "notes"
        other.mkdir()
        (other / "notes.txt").write_text("source")
        with self.assertRaisesRegex(ValueError, "not a source-site build"):
            B.write_output(other, FILES, force=True)
        self.assertEqual((other / "notes.txt").read_text(), "source")

    def test_output_without_file_list_is_never_force_overwritten(self):
        (self.out / "lib").mkdir(parents=True)
        (self.out / "lib/build.json").write_text(json.dumps({"builder": "font.tty.link/source-v1"}))
        with self.assertRaisesRegex(ValueError, "not a source-site build"):
            B.write_output(self.out, FILES, force=True)

    def test_local_configuration_is_preserved_and_finder_files_are_ignored(self):
        B.write_output(self.out, FILES)
        for name in (".cloudflare/account.json", ".claude/settings.local.json", ".DS_Store", "lib/.DS_Store"):
            path = self.out / name
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_text("x")
        B.write_output(self.out, FILES)
        self.assertEqual((self.out / ".claude/settings.local.json").read_text(), "x")
        self.assertEqual((self.out / ".cloudflare/account.json").read_text(), "x")

    def test_repository_and_source_directories_are_protected_even_with_force(self):
        for path in (ROOT, ROOT.parent, ROOT / "src", ROOT / "src/nested", ROOT / "scripts", ROOT / "tests", ROOT / "node_modules", ROOT / ".git"):
            with self.subTest(path=path), self.assertRaisesRegex(ValueError, "repository roots|protected source"):
                B.write_output(path, FILES, force=True)
        (self.out / ".git").mkdir(parents=True)
        with self.assertRaisesRegex(ValueError, "repository roots"):
            B.write_output(self.out, FILES, force=True)


class PackageBoundary(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.package = Path(self.temp.name) / "package"
        self.package.mkdir()
        self.meta = {"name": "@tty.link/font-kku", "version": V.current_version(ROOT)}
        for name in B.REQUIRED:
            path = self.package / name
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_text("")
        (self.package / "package.json").write_text(json.dumps(self.meta))

    def test_package_directory_and_tarball_work_without_source_checkout(self):
        (self.package / "tests").mkdir()
        (self.package / "tests/private.txt").write_text("not public")
        archive = self.package.parent / "candidate.tgz"
        with tarfile.open(archive, "w:gz") as tar:
            tar.add(self.package, arcname="package")
        directory = B.package_files(self.package, None)
        self.assertEqual(directory, B.package_files(None, archive))
        self.assertNotIn("tests/private.txt", directory)
        self.assertEqual(B.lib_target("skills/font-kku-use/SKILL.md"), "lib/skill/SKILL.md")

    def test_wrong_version_and_missing_public_ui_are_rejected(self):
        (self.package / "package.json").write_text('{"name":"@tty.link/font-kku","version":"0.1.3"}')
        with self.assertRaisesRegex(ValueError, re.escape(f"expected @tty.link/font-kku@{self.meta['version']}")):
            B.package_files(self.package, None)
        (self.package / "package.json").write_text(json.dumps(self.meta))
        (self.package / "studio/mount.js").unlink()
        with self.assertRaisesRegex(ValueError, "missing required distribution files"):
            B.package_files(self.package, None)

    def test_unsafe_archive_paths_and_links_are_rejected(self):
        for name, kind in (("package/../../secret", tarfile.REGTYPE), ("package/link", tarfile.SYMTYPE), ("/absolute", tarfile.REGTYPE)):
            archive = self.package.parent / "bad.tgz"
            with tarfile.open(archive, "w:gz") as tar:
                item = tarfile.TarInfo(name)
                item.type = kind
                tar.addfile(item, io.BytesIO(b""))
            with self.subTest(name=name), self.assertRaisesRegex(ValueError, "invalid package archive path|contains a link"):
                B.package_files(None, archive)

    def test_page_links_and_versioned_copy_snippets_are_checked(self):
        package = B.package_files(self.package, None)
        files = {"index.html": b'<script src="lib/font-kku.js"></script><a href="./missing.html">broken</a>',
                 **{B.lib_target(name): data for name, data in package.items()}}
        self.assertEqual(B.check(files, package, B.SITE_URL), ["index.html: ./missing.html -> missing missing.html"])
        files["index.html"] = (f'<pre>&lt;script src="https://cdn.jsdelivr.net/npm/@tty.link/font-kku@{self.meta["version"]}/font-kku.min.js"&gt;</pre>').encode()
        self.assertEqual(B.check(files, package, B.SITE_URL), [])
        files["index.html"] = files["index.html"].replace(self.meta["version"].encode(), b"0.1.3")
        self.assertTrue(any("unexpected jsDelivr" in p for p in B.check(files, package, B.SITE_URL)))

    def test_site_root_links_resolve_to_index(self):
        package = B.package_files(self.package, None)
        files = {"index.html": b'<a href="/">home</a><a href="https://font.tty.link/">home</a>'}
        self.assertEqual(B.check(files, package, B.SITE_URL), [])

    def test_published_comparison_rejects_runtime_changes_additions_and_removals(self):
        published = {"font-kku.js": b"released", "studio/index.html": b"<main>released UI</main>", "README.md": b"old docs"}
        B.compare_published({**published, "README.md": b"new docs"}, published)
        for package in ({**published, "font-kku.js": b"candidate"},
                        {**published, "studio/mount.js": b"new UI"},
                        {**published, "studio/index.html": b"<main>unpublished UI</main>"},
                        {"README.md": b"docs only"}):
            with self.subTest(package=package), self.assertRaisesRegex(ValueError, "runtime differs"):
                B.compare_published(package, published)


class WorldRegistry(unittest.TestCase):
    """Exercise the same in-memory build used by --check with an independent, temporary site."""

    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name)
        self.src = self.root / "src"
        self.worlds = self.src / "worlds"
        self.worlds.mkdir(parents=True)
        (self.src / "index.html").write_text('<script src="./worlds/registry.js"></script>')
        (self.src / "worlds.html").write_text("<ol><!-- WORLD_LINKS --></ol>")
        (self.worlds / "topics.json").write_bytes((ROOT / "src/worlds/topics.json").read_bytes())
        self.package = {"package.json": json.dumps({"name": V.PACKAGE, "version": V.current_version(ROOT)}).encode(),
                        "skills/font-kku-use/SKILL.md": b"# Guide"}

    def build(self):
        with patch.object(B, "ROOT", self.root):
            return B.build_files(self.package)

    def test_device_tool_uses_the_packaged_studio_at_build_time(self):
        (self.src / "device-font.html").write_text('<main data-studio="{{DEVICE_STUDIO}}"></main>')
        files = self.build()
        self.assertIn(b'data-studio="no"', files["device-font.html"])
        self.assertNotIn("lib/font-kku-device.js", files)

        self.package["font-kku-device.js"] = b"/* optional browser module */"
        self.assertIn(b'data-studio="no"', self.build()["device-font.html"])
        self.package["studio/font-studio-device.js"] = b"/* title handoff */"
        files = self.build()
        self.assertIn(b'data-studio="yes"', files["device-font.html"])
        self.assertEqual(files["lib/font-kku-device.js"], self.package["font-kku-device.js"])

    def test_offline_title_uses_same_package_and_only_the_requested_assets(self):
        (self.src / "device-font.html").write_text('<button id="df-save-offline"></button>')
        self.package["LICENSE"] = b"example license"
        self.package["studio/index.html"] = b"not part of a title"
        paths = ("font-kku.js", "font-kku.css", "profiles/sebul.css", "profiles/gothic.css", "profiles/jikgyeol.css")
        for i, name in enumerate(paths):
            self.package[name] = ("입력 " + str(i)).encode()
        script = self.build()["device-runtime.local.js"].decode()
        data = json.loads(script.split("=", 1)[1][:-2])
        self.assertEqual(data.pop("LICENSE"), "example license")
        self.assertEqual(set(data), set(paths))
        for name, address in data.items():
            self.assertEqual(base64.b64decode(address.split(",", 1)[1]), self.package[name])
        (self.src / "device-runtime.local.js").write_text("old")
        with self.assertRaisesRegex(ValueError, "reserved"):
            self.build()

    def test_offline_font_sheets_keep_one_profile_and_its_own_sprite(self):
        files = {"fonts.html": b"<button data-picks-save></button>"}
        package = {name: name.encode() for name in (
            "LICENSE", "THIRD_PARTY_NOTICES.md", "font-kku.js", "font-kku.css", "font-kku-looks.css",
            "profiles/sebul.css", "profiles/gothic.css", "profiles/jikgyeol.css"
        )}
        package["profiles/soon.css"] = b'body { --fy-sprite-url: url("./soon.svg"); }'
        package["profiles/soon.svg"] = "<svg>봄</svg>".encode()
        package["profiles/other.css"] = b"body { color: green; }"
        package["profiles/default.css"] = b'@import "./sebul.css";'
        B.prepare_offline_titles(files, package)
        self.assertEqual(set(files), {
            "fonts.html", "device-runtime.local.js", "font-sheets/soon.js", "font-sheets/other.js"
        })
        for name in ("soon", "other"):
            script = files[f"font-sheets/{name}.js"]
            data = json.loads(gzip.decompress(base64.b64decode(script.split(b'"')[1])))
            expected = {"id": name, "css": package[f"profiles/{name}.css"].decode()}
            if name == "soon":
                expected["svg"] = package["profiles/soon.svg"].decode()
            self.assertEqual(data, expected)
        with self.assertRaisesRegex(ValueError, "reserved"):
            B.prepare_offline_titles({"fonts.html": files["fonts.html"], "font-sheets/soon.js": b"old"}, package)
        package["profiles/soon.css"] = b'body { --fy-sprite-url: url("./outside.svg"); }'
        with self.assertRaisesRegex(ValueError, "unexpected asset"):
            B.prepare_offline_titles({"fonts.html": files["fonts.html"]}, package)

    def registry(self, files):
        script = files["worlds/registry.js"].decode()
        self.assertTrue(script.startswith("window.FontKkuWorlds = ") and script.endswith(";\n"))
        return json.loads(script.split(" = ", 1)[1][:-2])

    def add_world(self, key, **changes):
        directory = self.worlds / key
        directory.mkdir(exist_ok=True)
        world = {"id": key, "name": "한글 " + key, "description": "새로운 보기", "order": 1, "category": ["그림"],
                 "features": ["jamo"], "lead": "make", "appearance": "light", "releasedOn": "2026-12-12",
                 "status": "published", "aliases": [], **changes}
        (directory / "world.json").write_text(json.dumps(world))
        for name in ("main.js", "preview.js", "style.css"):
            (directory / name).write_text("/* " + key + " */")
        story = [{"id": "start", "title": "손으로 그리기", "body": "바탕이 되는 한 칸을 그려 봐요.",
                  "covers": ["make", "edit"], "demo": "ink", "sample": "꿈이 피는 봄"},
                 {"id": "end", "title": "문장으로", "body": "현대 한글 11,172자를 조립해요.",
                  "covers": ["use", "build", "express", "export"], "demo": "try-a-sentence", "sample": "한글"}]
        (directory / "story.json").write_text(json.dumps(story))
        return directory

    def test_home_topic_summaries_are_present_and_use_the_same_syllable_count(self):
        path = self.worlds / "topics.json"
        topics = json.loads(path.read_text())
        for text, problem in [(" ", "summary"), ("한글 11,271자를 조립해요.", "syllable count")]:
            topics["build"]["summary"] = text
            path.write_text(json.dumps(topics))
            with self.subTest(text=text), self.assertRaisesRegex(ValueError, problem):
                self.build()

    def test_counts_and_links_follow_the_sorted_public_list(self):
        for size in range(51):
            if size:
                self.add_world(f"world-{size}", order=size % 3)
            if size not in (0, 1, 2, 7, 8, 50):
                continue
            with self.subTest(size=size):
                files = self.build()
                registry = self.registry(files)
                expected = [key for _, key in sorted((n % 3, f"world-{n}") for n in range(1, size + 1))]
                self.assertEqual([world["id"] for world in registry["worlds"]], expected)
                self.assertEqual(set(registry["topics"]), {"build", "edit", "make", "express", "use", "export"})
                links = "\n".join(f'<li><a href="./index.html#world={key}">한글 {key}</a></li>' for key in expected)
                self.assertEqual(files["worlds.html"].decode(), f"<ol>{links}</ol>")
                self.assertEqual(json.loads(files[B.MANIFEST])["sha256"]["worlds/registry.js"],
                                 hashlib.sha256(files["worlds/registry.js"]).hexdigest())

    def test_story_order_words_extra_fields_and_gallery_are_independent(self):
        extras = {"title": "한글\n그리기", "intro": "써 보세요", "action": "그리기", "colors": ["#fff"]}
        directory = self.add_world("new", name="빛 & <소리>", aliases=["old"], **extras)
        story_path = directory / "story.json"
        story = list(reversed(json.loads(story_path.read_text())))
        story[0].update(body="문장을 다시 써 보세요.", covers=["use", "express", "build", "edit", "export"])
        story_path.write_text(json.dumps(story))
        files = self.build()
        entry = self.registry(files)["worlds"][0]
        self.assertEqual((entry["story"], entry["aliases"]), (story, ["old"]))
        self.assertEqual({name: entry[name] for name in extras}, extras)
        self.assertIn("빛 &amp; &lt;소리&gt;", files["worlds.html"].decode())
        (self.src / "examples").mkdir()
        (self.src / "examples/world.json").write_text("{}")
        self.assertEqual(files["worlds/registry.js"], self.build()["worlds/registry.js"])

    def test_unpublishing_and_removing_a_world_drops_its_whole_tree(self):
        self.add_world("open")
        removed = self.add_world("private", aliases=["old-private"])
        (removed / "assets").mkdir()
        (removed / "assets/drawing.png").write_bytes(b"pixels")
        out = self.root / "output"
        B.write_output(out, self.build())
        self.assertTrue((out / "worlds/private/assets/drawing.png").is_file())
        self.add_world("private", status="draft", releasedOn=None, aliases=["old-private"])
        (removed / "story.json").write_text("unfinished")
        (removed / "assets/test.html").write_text('<img src="./unfinished.png">')
        (removed / "main.js").unlink()
        files = self.build()
        B.write_output(out, files)
        self.assertFalse((out / "worlds/private").exists())
        self.assertNotIn(b"private", files["worlds/registry.js"] + files["worlds.html"] + files[B.MANIFEST])
        removed.rename(self.root / "archived")
        self.assertEqual(files["worlds/registry.js"], self.build()["worlds/registry.js"])

    def test_duplicate_ownership_and_invalid_data_stop_the_build(self):
        self.add_world("first", aliases=["old-name"])
        for fields, problem in [
            ({"aliases": ["first"]}, "duplicate"), ({"aliases": ["old-name"]}, "duplicate"),
            ({"aliases": ["alias", "alias"]}, "duplicate"), ({"aliases": ["../other"]}, "invalid world"),
            ({"id": "wrong"}, "directory name"), ({"status": "public"}, "status"),
            ({"releasedOn": "2026-02-29"}, "releasedOn"), ({"releasedOn": None}, "releasedOn"),
            ({"lead": "unknown"}, "lead"), ({"order": True}, "order"),
            ({"appearance": "purple"}, "appearance"), ({"category": "그림"}, "category"),
            ({"features": [42]}, "features"), ({"name": "  "}, "name"),
            ({"title": "한글 11,271자"}, "syllable count"),
        ]:
            self.add_world("second", **fields)
            with self.subTest(fields=fields), self.assertRaisesRegex(ValueError, problem):
                self.build()

    def test_missing_files_and_generated_links_are_checked(self):
        for name in ("world.json", "story.json", "main.js", "style.css", "preview.js"):
            (self.add_world("first") / name).unlink()
            with self.subTest(file=name), self.assertRaisesRegex(ValueError, name):
                self.build()
        self.add_world("first")
        (self.src / "index.html").unlink()
        with self.assertRaisesRegex(ValueError, "missing index.html"):
            self.build()
        (self.src / "worlds.html").write_text("<ol></ol>")
        with self.assertRaisesRegex(ValueError, "WORLD_LINKS"):
            self.build()

    def test_incomplete_or_contradictory_stories_are_rejected(self):
        path = self.add_world("first") / "story.json"
        original = json.loads(path.read_text())
        for fields, problem in [
            ({"id": "start"}, "duplicate scene"), ({"covers": ["express", "use", "export"]}, "missing topics: build"),
            ({"covers": ["express", "use", "build"]}, "missing topics: export"),
            ({"covers": ["unknown"]}, "unknown topics"), ({"sample": ""}, "sample"),
            ({"demo": "  "}, "demo"), ({"body": None}, "body"), ({"title": None}, "title"),
            ({"body": "한글 11,173자"}, "syllable count"), ({"title": "11171개의 음절"}, "syllable count"),
        ]:
            path.write_text(json.dumps([original[0], {**original[1], **fields}]))
            with self.subTest(fields=fields), self.assertRaisesRegex(ValueError, problem):
                self.build()
        path.write_text("{")
        with self.assertRaisesRegex(ValueError, "story.json"):
            self.build()

    def test_common_facts_cannot_be_dropped_or_recounted(self):
        path = self.worlds / "topics.json"
        topics = json.loads(path.read_text())
        topics["build"]["syllables"] += 1
        path.write_text(json.dumps(topics))
        with self.assertRaisesRegex(ValueError, "11,172"):
            self.build()
        del topics["make"]
        path.write_text(json.dumps(topics))
        with self.assertRaisesRegex(ValueError, "missing topics: make"):
            self.build()


class PreviewConsumers(unittest.TestCase):
    def jobs(self, only=None, match=""):
        return P.plan(only, match, ["index.html", "font-studio.html"], ["", "pages/joke.html"], "http://127.0.0.1:8494/")

    def test_moved_catalog_keeps_all_pages_and_adds_the_brand_home(self):
        from collections import Counter
        jobs = self.jobs()
        self.assertEqual(Counter(job["site"] for job in jobs), {"font": 14, "tty": 5, "lol": 10})
        self.assertEqual({job["url"] for job in jobs}, {
            "http://127.0.0.1:8494/index.html", "http://127.0.0.1:8494/font-studio.html",
            "https://font.tty.link/index.html", "https://font.tty.link/font-studio.html",
            "https://tty.link/", "https://lol.tty.link/", "https://lol.tty.link/pages/joke.html"})

    def test_only_tty_covers_both_external_consumers(self):
        self.assertEqual({job["site"] for job in self.jobs("tty")}, {"tty", "lol"})
        self.assertEqual({job["site"] for job in self.jobs("font")}, {"font"})

    def test_match_retains_before_and_after_for_the_moved_page(self):
        jobs = self.jobs(match="pages/joke.html")
        self.assertEqual(len(jobs), 5)
        self.assertEqual({job["side"] for job in jobs}, {"before", "after"})
        self.assertTrue(all(job["url"] == "https://lol.tty.link/pages/joke.html" for job in jobs))

    def test_unloaded_lazy_frames_do_not_block_loaded_document_checks(self):
        from types import SimpleNamespace

        def unloaded(_script):
            raise AssertionError("the lazy frame has no document execution context yet")

        main = SimpleNamespace(url="about:blank", evaluate=lambda _script: {
            "hosts": 1, "notReady": 0, "sample": [], "version": "candidate"})
        pending = SimpleNamespace(url="about:blank", evaluate=unloaded)
        loaded = SimpleNamespace(url="about:srcdoc", evaluate=lambda _script: {
            "hosts": 2, "notReady": 1, "sample": ["unfinished child glyph"], "version": "candidate"})
        page = SimpleNamespace(main_frame=main, frames=[main, pending, loaded])
        self.assertEqual(P.host_info(page), {
            "hosts": 3, "notReady": 1, "sample": ["unfinished child glyph"], "version": "candidate"})

    def test_unopened_frames_fail_only_the_candidate_side(self):
        base = {"site": "font", "page": "showcase.html", "engine": "webkit", "vp": "mobile"}
        stuck = ["./examples/cafe-menu.html"]
        problems = P.verdict([dict(base, side="before", unopened=stuck), dict(base, side="after", unopened=stuck)])
        self.assertEqual(len(problems), 1)
        self.assertIn("열리지 않은 iframe 1", problems[0])
        self.assertEqual(P.verdict([dict(base, side="after", revisited=4, unopened=[])]), [])

    def test_aborts_count_only_when_the_same_url_never_loaded(self):
        pixel = "http://127.0.0.1:8494/lib/profiles/pixel.svg"
        crayon = "http://127.0.0.1:8494/lib/profiles/crayon.svg"
        failed, ignored = P.split_failures([
            (pixel, "NS_BINDING_ABORTED"),           # Firefox, loaded again → ignored
            (pixel, "Load request cancelled"),       # WebKit, loaded again → ignored
            (crayon, "net::ERR_ABORTED"),            # never loaded → still a failure
            (pixel, "net::ERR_CONNECTION_REFUSED"),  # not an abort → still a failure
        ], {pixel})
        self.assertEqual(failed, [f"{crayon} (net::ERR_ABORTED)", f"{pixel} (net::ERR_CONNECTION_REFUSED)"])
        self.assertEqual(ignored, [f"{pixel} (NS_BINDING_ABORTED)", f"{pixel} (Load request cancelled)"])


class PackageUpgrade(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name)
        (self.root / "src").mkdir()
        (self.root / "package.json").write_text(json.dumps({"name": "site", "dependencies": {V.PACKAGE: "0.1.4-rc.1"}}))
        (self.root / "src/docs.html").write_text(
            'https://cdn.jsdelivr.net/npm/@tty.link/font-kku@0.1.4-rc.1/font-kku.js\n'
            'tty.link-font-kku-0.1.4-rc.1.tgz\n<span data-fk-version>0.1.4-rc.1</span>\n'
            '0.1.3에서 0.1.4로 바뀐 것 — 2026-10-16')
        (self.root / "README.md").write_text("historical @tty.link/font-kku@0.1.3")

    def test_upgrade_updates_dependency_and_pinned_examples_without_rewriting_history(self):
        changed = V.update(self.root, "0.1.5-rc.2")
        self.assertEqual(changed, ["package.json", "src/docs.html"])
        self.assertEqual(V.current_version(self.root), "0.1.5-rc.2")
        self.assertEqual(V.check_version(self.root), [])
        source = (self.root / "src/docs.html").read_text()
        self.assertEqual(source.count("0.1.5-rc.2"), 3)
        self.assertIn("0.1.3에서 0.1.4로 바뀐 것 — 2026-10-16", source)
        self.assertEqual((self.root / "README.md").read_text(), "historical @tty.link/font-kku@0.1.3")

    def test_drift_rejects_upgrade_before_changing_any_files(self):
        path = self.root / "src/docs.html"
        path.write_text(path.read_text().replace("font-kku@0.1.4-rc.1", "font-kku@0.1.3"))
        before = {p: p.read_bytes() for p in self.root.rglob("*") if p.is_file()}
        self.assertTrue(V.check_version(self.root))
        with self.assertRaisesRegex(ValueError, "fix version drift"):
            V.update(self.root, "0.1.5")
        self.assertEqual(before, {p: p.read_bytes() for p in self.root.rglob("*") if p.is_file()})

    def test_dependency_ranges_and_invalid_target_versions_are_rejected(self):
        with self.assertRaisesRegex(ValueError, "exact"):
            V.update(self.root, "^0.1.5")
        (self.root / "package.json").write_text(json.dumps({"dependencies": {V.PACKAGE: "^0.1.4"}}))
        with self.assertRaisesRegex(ValueError, "pin an exact"):
            V.check_version(self.root)


class StandaloneCards(unittest.TestCase):
    def setUp(self):
        self.builder = B.build_sample_cards
        self.fonts = "ascii bracket prompt sigil puding kongkong pungseon saesun cheoma nyang dujul neoul".split()
        self.files = {
            "spec/themes.json": json.dumps({"fonts": {key: {"name": key} for key in self.fonts}}).encode(),
            "font-kku.js": b"// core", "font-kku.css": b"/* core */",
            "LICENSE": b"rights & notice", "THIRD_PARTY_NOTICES.md": b"<credits>",
        }
        for key in self.fonts:
            self.files[f"profiles/{key}.css"] = f'--fy-sprite-url: url("./{key}.svg");'.encode()
            self.files[f"profiles/{key}.svg"] = f'<svg id="{key}"/>'.encode()

    def test_offline_copy_includes_every_selected_sprite_once(self):
        text = self.builder.card_html(self.files)
        self.assertIn("rights &amp; notice", text)
        self.assertIn("&lt;credits&gt;", text)
        self.assertNotRegex(text, r'@@[A-Z_]+@@|<script[^>]* src=')
        data = json.loads(re.search(r'<script type="application/json" id="bank">(.*?)</script>', text)[1])
        self.assertEqual(list(data["cards"]), ["badge", "snack", "garden", "record"])
        self.assertEqual([font for card in data["cards"].values() for font in card["fonts"]], self.fonts)
        for key in self.fonts:
            part = data["fonts"][key]
            self.assertEqual(part["css"].encode(), self.files[f"profiles/{key}.css"])
            self.assertEqual(gzip.decompress(base64.b64decode(part["svg"])), self.files[f"profiles/{key}.svg"])

    def test_incomplete_or_external_profiles_cannot_be_built_as_offline_cards(self):
        with self.assertRaisesRegex(ValueError, "ascii"):
            self.builder.card_html({})
        self.files["profiles/nyang.css"] = b'--fy-sprite-url: url("https://example.org/font.svg");'
        with self.assertRaisesRegex(ValueError, "nyang"):
            self.builder.card_html(self.files)

    def test_gallery_links_only_to_a_complete_standalone_editor(self):
        gallery = {"showcase.html": b"<!-- PRINT_SHOP -->", "examples/index.json": b"{}"}
        built = gallery.copy()
        B.prepare_print_shop(built, self.files)
        self.assertEqual(built["print-shop.html"].decode(), self.builder.card_html(self.files))
        self.assertIn(b'href="./print-shop.html"', built["showcase.html"])
        self.assertEqual(built["examples/index.json"], b"{}")
        for missing in ("profiles/saesun.css", "profiles/dujul.svg", "spec/themes.json"):
            with self.subTest(missing=missing):
                built = gallery.copy()
                B.prepare_print_shop(built, {name: data for name, data in self.files.items() if name != missing})
                self.assertNotIn("print-shop.html", built)
                self.assertNotIn(b"href", built["showcase.html"])
                self.assertNotIn(b"<!-- PRINT_SHOP -->", built["showcase.html"])
        with self.assertRaisesRegex(ValueError, "reserved"):
            B.prepare_print_shop({**gallery, "print-shop.html": b"existing"}, self.files)
        with self.assertRaisesRegex(ValueError, "PRINT_SHOP"):
            B.prepare_print_shop({"showcase.html": b""}, self.files)
        # 준비된 글꼴의 잘못된 외부 참조는 그냥 인쇄소를 숨길 사유가 아니다.
        with self.assertRaisesRegex(ValueError, "nyang"):
            B.prepare_print_shop(gallery, {**self.files, "profiles/nyang.css": b"url(https://example.org/a.svg)"})

    def test_embedded_runtime_comment_is_not_a_script_request(self):
        script = b"""  /* example: <script src=".../font-kku.js"> */
            const tag = '<a href="code.html">';"""
        package = {"package.json": b'{"name":"test", "version":"1"}', "font-kku.js": script}
        page = b'<script>' + script + b'</script><script src = ".../font-kku.js"></script>'
        self.assertEqual(B.check({"card.html": page}, package, B.SITE_URL), [
            "card.html: .../font-kku.js -> missing .../font-kku.js", "card.html: code.html -> missing code.html"])
        self.assertEqual(B.check({"card.html": b'<script>' + script + b'</script>'}, package, B.SITE_URL),
                         ["card.html: code.html -> missing code.html"])
        example = b"<script>/* https://cdn.jsdelivr.net/npm/font-kku@2/font-kku.js */</script>"
        self.assertIn("card.html: unexpected jsDelivr package/version font-kku@2",
                      B.check({"card.html": example}, package, B.SITE_URL))


if __name__ == "__main__":
    unittest.main()
