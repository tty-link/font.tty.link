from __future__ import annotations

import ast
import unicodedata
from collections.abc import Callable
from pathlib import Path
from urllib.parse import parse_qs, urlsplit

import pytest
from playwright.sync_api import expect

import playwright_smoke
from conftest import missing_engine
from playwright_smoke import (
    start_experience, click_nav, assert_demo, assert_public_pages, assert_showcase_page, assert_fonts_themes,
    assert_landing_problems, assert_effects_page, assert_basic_page, assert_gothic_context_page,
    assert_api_studio, assert_studio_presets, assert_sprite_demo, assert_faces_page, assert_animation_catalog,
    assert_sign_app, assert_memo_app, assert_studio_page_shell, launch_browser,
)


def test_missing_engine_policy(monkeypatch) -> None:
    """엔진이 없을 때: 기본은 건너뛰고, FONT_KKU_REQUIRE_ENGINES=1이면 설치 안내와 함께 실패한다. 브라우저 없이 돈다."""
    monkeypatch.delenv(playwright_smoke.REQUIRE_ENGINES_ENV, raising=False)
    with pytest.raises(pytest.skip.Exception, match="playwright install webkit"):
        missing_engine("webkit")
    monkeypatch.setenv(playwright_smoke.REQUIRE_ENGINES_ENV, "1")
    with pytest.raises(pytest.fail.Exception, match="playwright install firefox"):
        missing_engine("firefox")


# ── 모드(file·server) ────────────────────────────────────────────────────────
# 기본은 server 하나만 돈다. file:// 길이 따로 있는 검사(label·file: 분기가 든 assert_*)만 늘 두 모드를 돈다 —
# 나머지는 두 모드에서 같은 코드를 두 번 돌 뿐이었다. FONT_KKU_SMOKE_MODES=both(공개 층)면 모든 검사를 두 모드로.
# 시험 id는 그대로(server-…, 남긴 것은 file-…). FILE_DIFFERS는 test_smoke_registration_in_sync가 분기와 맞춰 본다.
BOTH_MODES = ("file", "server")
SMOKE_MODES = playwright_smoke.smoke_modes()
FILE_DIFFERS = frozenset({assert_demo, assert_public_pages, assert_showcase_page, assert_landing_problems})


def modes_for(*checks: Callable) -> tuple[str, ...]:
    return BOTH_MODES if any(check in FILE_DIFFERS for check in checks) else SMOKE_MODES


def over_modes(*checks: Callable):
    """smoke_target(주소, 모드)을 모드마다 매개변수로 — checks 가운데 file 길이 따로 있는 것이 있으면 늘 두 모드."""
    return pytest.mark.parametrize("smoke_target", modes_for(*checks), indirect=True)


def pytest_generate_tests(metafunc) -> None:
    """smoke_target을 쓰는데 모드를 직접 주지 않은 시험(새로 더한 것 포함)은 SMOKE_MODES로 돈다 — file 길이 따로 있으면
    over_modes(검사)를 단다."""
    if "smoke_target" not in metafunc.fixturenames:
        return
    for mark in metafunc.definition.iter_markers("parametrize"):
        names = mark.args[0]
        names = [name.strip() for name in names.split(",")] if isinstance(names, str) else list(names)
        if "smoke_target" in names:
            return
    metafunc.parametrize("smoke_target", SMOKE_MODES, indirect=True)


def run_surface(page, smoke_target, check: Callable) -> None:
    url, label = smoke_target
    page.goto(url, wait_until="load")
    check(page, url, label)


@pytest.fixture
def gallery(page, server_url):
    page.goto(server_url.replace("index.html", "showcase.html"), wait_until="load")
    page.wait_for_selector("[data-showcase-search]")
    return page


def test_showcase_gallery_filters_and_anchor(gallery):
    search = gallery.locator("[data-showcase-search]")
    visible = gallery.locator("[data-case]:not([hidden])")
    total = visible.count()
    search.fill(unicodedata.normalize("NFD", "달빛 도트"))
    expect(visible.first).to_have_attribute("data-case", "moon-cinema.html")
    gallery.click('[data-showcase-kinds] [data-kind="학교·배움"]')
    expect(visible).to_have_count(0)
    gallery.click("[data-showcase-reset]")
    assert visible.count() == total
    assert search.input_value() == ""
    # 작품 설명에 없는 한글 글꼴 이름도 지연 로드된 이름표에서 찾는다.
    search.fill("고딕 house-warming-note")
    expect(visible).to_have_count(1)
    expect(visible.first).to_have_attribute("data-case", "house-warming-note.html")
    search.fill("PiXeL")
    expect(gallery.locator("#case-house-warming-note")).to_be_hidden()
    gallery.evaluate("location.hash = 'case-house-warming-note'")
    expect(gallery.locator("#case-house-warming-note")).to_be_visible()
    expect(search).to_have_value("")


def test_showcase_gallery_pages_within_results_and_remixes(gallery):
    gallery.click('[data-showcase-kinds] [data-kind="행사·초대"]')
    cards = gallery.locator("[data-case]:not([hidden])")
    names = cards.evaluate_all("cards => cards.map(c => c.dataset.case)")
    cards.first.locator("[data-view-case]").click()
    dialog = gallery.locator("[data-viewer]")
    expect(dialog).to_be_visible()
    gallery.click("[data-viewer-prev]")
    expect(gallery.locator("[data-viewer-open]")).to_have_attribute("href", "./examples/" + names[-1])
    gallery.click("[data-viewer-next]")
    expect(gallery.locator("[data-viewer-count]")).to_have_text(f"1 / {len(names)}")
    target = "./remix.html#remix=" + names[0].removesuffix(".html")
    expect(gallery.locator("[data-viewer-remix]")).to_have_attribute("href", target)
    gallery.click("[data-viewer-remix]")
    gallery.wait_for_url("**/" + target[2:])
    expect(dialog).not_to_be_visible()
    gallery.wait_for_function(
        "file => FontKkuShowcase.remixState().ready && FontKkuShowcase.remixState().file === file", arg=names[0]
    )
    expect(gallery.locator("[data-remix-template]")).to_have_value(names[0])
    gallery.check("[data-remix-sets] input[value='pilgi-box']")
    gallery.wait_for_function(playwright_smoke.REMIX_PREVIEW_READY_JS)
    gallery.go_back()
    expect(gallery.locator('[data-showcase-kinds] [data-kind="행사·초대"]')).to_have_attribute("aria-pressed", "true")
    expect(cards).to_have_count(len(names))
    expect(dialog).not_to_be_visible()


def test_showcase_gallery_limits_frames_and_combines_features(gallery):
    gallery.set_viewport_size({"width": 360, "height": 800})
    data = gallery.evaluate("async () => (await FontKkuSite.exampleIndex()).examples")
    cards = gallery.locator("[data-case]")
    expect(cards).to_have_count(len(data))
    frames = cards.locator("iframe")
    expect(frames.first).to_be_visible()
    expect(frames.first).to_have_css("opacity", "1")
    expect(cards.last.locator("iframe")).to_have_count(0)
    assert frames.count() < len(data)
    # 첫 화면에 없는 끝 작품은 키보드로도 바로 열 수 있다. 먼 축소판은 내린다.
    last = cards.last.locator("[data-view-case]")
    last.focus()
    expect(cards.last.locator("iframe")).to_be_visible()
    expect(cards.last.locator("iframe")).to_have_css("opacity", "1")
    expect(cards.first.locator("iframe")).to_have_count(0)
    last.press("Enter")
    expect(gallery.locator("#viewer-title")).to_have_text(data[-1]["title"])
    gallery.keyboard.press("Escape")
    expect(last).to_be_focused()
    needed = set()
    for name in ("입력하면 다시 그림", "인쇄용"):
        feature = gallery.locator(f'[data-showcase-feature][value="{name}"]')
        feature.focus()
        feature.press("Space")
        needed.add(name)
        shown = [item["file"] for item in data if needed.issubset(item.get("features", []))]
        assert gallery.locator("[data-case]:not([hidden])").evaluate_all(
            "cards => cards.map(card => card.dataset.case)") == shown
        expect(gallery.locator("[data-showcase-shown]")).to_have_text(f"작품 {len(shown)}편")
    gallery.fill("[data-showcase-search]", "달빛")
    expect(frames).to_have_count(1)
    expect(frames.first).to_have_attribute("src", "./examples/moon-cinema.html")
    gallery.click("[data-showcase-reset]")
    expect(gallery.locator("[data-showcase-search]")).to_be_focused()
    expect(gallery.locator("[data-showcase-feature]:checked")).to_have_count(0)
    expect(gallery.locator("[data-case]:not([hidden])")).to_have_count(len(data))


def test_showcase_gallery_remix_consent_quota_and_independent_html(gallery):
    gallery.set_viewport_size({"width": 360, "height": 800})
    gallery.locator('[data-showcase-feature][value="입력하면 다시 그림"]').check()
    gallery.click("#case-moon-cinema [data-view-case]")
    transfer = gallery.locator("[data-carry-check]")
    expect(transfer).not_to_be_checked()
    viewed = gallery.frame_locator("[data-viewer-frame]")
    field = viewed.locator("input[name=title]")
    value = '봄 </script> & 별'
    field.fill(value)
    viewed.locator("input[name=start]").fill("21:45")
    transfer.check()
    link = gallery.locator("[data-viewer-remix]")
    expect(link).to_have_attribute("href", "./remix.html#remix=moon-cinema")
    assert not gallery.evaluate("text => JSON.stringify(sessionStorage).includes(text)", value)
    gallery.evaluate("""() => {
        window.setItemBefore = Storage.prototype.setItem;
        Storage.prototype.setItem = () => { throw new DOMException("full", "QuotaExceededError"); };
    }""")
    link.click()
    expect(gallery.locator("[data-carry-error]")).to_contain_text("공간")
    expect(field).to_have_value(value)
    gallery.evaluate("() => { Storage.prototype.setItem = setItemBefore; }")
    link.click()
    gallery.wait_for_url("**/remix.html#remix=moon-cinema")
    expect(gallery.locator("[data-remix-keep]")).to_be_checked()
    assert not gallery.evaluate("text => JSON.stringify([history.state, sessionStorage, localStorage]).includes(text)", value)
    gallery.check("[data-remix-sets] input[value='pilgi-box']")
    gallery.wait_for_function(playwright_smoke.REMIX_PREVIEW_READY_JS)
    edited = gallery.frame_locator("[data-remix-preview]")
    expect(edited.locator("#movie")).to_have_attribute("data-source", value)
    expect(edited.locator("time")).to_have_text("21:45")
    edited.locator("input[name=start]").fill("22:10")
    gallery.evaluate("Object.defineProperty(navigator,'clipboard',{value:{writeText: async text=>{window.copied=text}}})")
    gallery.click("[data-remix-copy]")
    html = gallery.evaluate("window.copied")
    assert '봄 </script>' not in html
    with gallery.context.browser.new_page() as outside:
        # 외부 CDN에는 요청하지 않고 같은 빌드에서 런타임과 CSS를 읽는다.
        stub = gallery.evaluate("() => [FontKkuSite.RUNTIME, new URL('./lib/font-kku.js',location.href).href]")
        assert stub[0] in html
        outside.set_content(html.replace(*stub))
        expect(outside.locator("#movie")).to_have_attribute("data-source", value)
        expect(outside.locator("time")).to_have_text("22:10")
        outside.emulate_media(media="print")
        expect(outside.locator("#movie")).to_be_visible()
        expect(outside.locator("input[name=title]")).to_be_hidden()
    gallery.uncheck("[data-remix-keep]")
    expect(edited.locator("#movie")).to_have_attribute("data-source", "밤을 걷는 고양이")
    gallery.go_back()
    expect(gallery.locator('[data-showcase-feature][value="입력하면 다시 그림"]')).to_be_checked()


def test_showcase_gallery_only_reads_approved_fields(gallery):
    gallery.locator('[data-showcase-feature][value="입력하면 다시 그림"]').check()
    cards = gallery.locator("[data-case]:not([hidden])")
    for index in range(cards.count()):
        card = cards.nth(index)
        card.locator("[data-view-case]").click()
        expect(gallery.locator("[data-carry-check]")).to_be_enabled()
        file = card.get_attribute("data-case")
        assert gallery.evaluate("""f => {
            const fields = FontKkuShowcase.inputs;
            const doc = document.querySelector('[data-viewer-frame]').contentDocument;
            return fields.valid(f, fields.read(f, doc));
        }""", file), file
        if file == "craft-class.html":
            frame = gallery.frame_locator("[data-viewer-frame]")
            frame.locator('#hoop-input').fill("달빛")
            frame.locator('[name=phone]').fill("010-0000-0000")
            frame.locator('[name=name]').fill("비공개 손님")
            assert gallery.evaluate("""f => FontKkuShowcase.inputs.read(f,
                document.querySelector('[data-viewer-frame]').contentDocument)""", file) == ["달빛"]
        gallery.click("[data-viewer-close]")


def test_showcase_gallery_interactive_preview_keeps_edits_across_widths(gallery):
    gallery.locator("#case-moon-cinema [data-view-case]").click()
    frame = gallery.frame_locator("[data-viewer-frame]")
    movie = frame.locator("#movie")
    field = frame.locator('input[name="title"]')
    expect(movie).to_have_attribute("data-fy-sprite-paint", "mask")
    assert movie.evaluate("el => getComputedStyle(el).color") == "rgb(255, 188, 92)"
    field.fill("꿈꾸는 작은 별")
    frame.locator('input[name="start"]').fill("21:00")
    gallery.click("[data-viewer-phone]")
    expect(movie).to_have_attribute("data-source", "꿈꾸는 작은 별")
    expect(frame.locator("time")).to_have_text("21:00")
    assert frame.locator("body").evaluate("() => innerWidth") == 390
    gallery.set_viewport_size({"width": 320, "height": 720})
    assert frame.locator("body").evaluate("() => document.documentElement.scrollWidth === innerWidth")
    assert gallery.evaluate("document.documentElement.scrollWidth === innerWidth")
    field.press("Escape")
    expect(gallery.locator("[data-viewer]")).not_to_be_visible()
    expect(gallery.locator("#case-moon-cinema [data-view-case]")).to_be_focused()


def test_showcase_gallery_source_copy_and_download(gallery):
    gallery.evaluate("""Object.defineProperty(navigator, "clipboard", {
        value: { writeText: async text => { window.copied = text; } }
    })""")
    gallery.click("#case-cafe-menu [data-view-case]")
    details = gallery.locator("[data-viewer-details]")
    expect(details).to_be_hidden()
    gallery.click("[data-viewer-info]")
    expect(details).to_be_visible()
    gallery.click("[data-viewer-source] summary")
    expected = gallery.evaluate("""async () => FontKkuSite.toCdn(
        await (await fetch("./examples/cafe-menu.html")).text()
    )""")
    gallery.wait_for_function("html => document.querySelector('[data-viewer-source] pre').textContent === html", arg=expected)
    assert gallery.evaluate("FontKkuSite.RUNTIME") in expected
    gallery.click("[data-template]:not([data-template-download])")
    gallery.wait_for_function("html => window.copied === html", arg=expected)
    with gallery.expect_download() as download:
        gallery.click("[data-template-download]")
    assert download.value.suggested_filename == "cafe-menu.html"
    assert download.value.path().read_text(encoding="utf-8") == expected
    gallery.click("[data-ask-ai]")
    assert gallery.evaluate("window.copied") == details.locator("[data-ask-ai]").get_attribute("data-copy-text")


def test_showcase_apps_keyboard_and_sign(page, server_url):
    page.goto(server_url.replace("index.html", "apps.html"))
    page.locator(".dir-keyboard > summary").click()
    keys = page.locator("[data-ime-keys]")
    output = page.locator("[data-ime-out]")
    expect(output).to_have_attribute("data-source", "안녕하세요")
    keys.fill("")
    expect(page.locator("[data-ime-sign]")).to_be_hidden()
    keys.fill("gksrmf")
    expect(output).to_have_attribute("data-source", "한글")
    keys.fill("jfs")
    for layout in ("sebeol-390", "sebeol-final"):
        button = page.locator(f'[data-ime-layout="{layout}"]')
        button.click()
        expect(button).to_have_attribute("aria-pressed", "true")
        expect(keys).to_have_value("jfs")
        expect(output).to_have_attribute("data-source", "안")
    page.click("[data-ime-sign]")
    page.wait_for_url("**/sign.html#from=*")
    expect(page.locator("[data-sign-text]")).to_have_attribute("data-source", "안")
    assert page.evaluate("FontKkuSign.editor.ime.getLayout()") == "sebeol-final"


def test_showcase_terminal_banner_and_copy(page, server_url):
    page.add_init_script("""Object.defineProperty(navigator, "clipboard", {
        value: { writeText: async text => { window.copied = text; } }
    })""")
    page.goto(server_url.replace("index.html", "showcase.html?from=docs#case-shell"), wait_until="commit")
    page.wait_for_url(server_url.replace("index.html", "terminal.html?from=docs#case-shell"))
    expect(page.locator("#case-shell")).to_be_in_viewport()
    field = page.locator("[data-banner-input]")
    preview = page.locator("[data-bot-preview]")
    plain = page.locator('[data-copy="#banner-output"]')
    fenced = page.locator("[data-banner-fenced]")
    expect(field).to_have_value("배포 완료")
    page.locator("[data-banner-preset]").filter(has_text="빌드 성공").click()
    expect(field).to_have_value("빌드 성공")
    field.fill("한글 123")
    expected = page.evaluate(r"""() => FontKku.renderText("한글 123").join("\n")""")
    assert preview.text_content() == expected
    plain.click()
    assert page.evaluate("window.copied") == expected
    fenced.click()
    assert page.evaluate("window.copied") == "```\n" + expected + "\n```"
    field.fill(" ")
    expect(preview).to_be_empty()
    expect(plain).to_be_disabled()
    expect(fenced).to_be_disabled()


def test_showcase_prompts_name_only_documented_api() -> None:
    """사례 목록(site/examples/index.json)의 요청 글은 AI가 설명서(skills/font-kku-use/)만 읽고 따라 하는 글이다 — 그 안의
    FontKku.* API와 --fy-* 변수 이름은 설명서에 있어야 한다(설명서에 없는 이름을 적으면 AI가 짐작해야 한다). 브라우저 없이 돈다."""
    import json
    import re

    root = playwright_smoke.ROOT_DIR
    skill = "\n".join(path.read_text(encoding="utf-8") for path in sorted((root / "lib" / "skill").glob("*.md")))
    data = json.loads((root / "examples" / "index.json").read_text(encoding="utf-8"))
    missing = []
    for item in data["examples"]:
        made = item.get("made") if isinstance(item.get("made"), dict) else {}
        for text in (item.get("prompt", ""), made.get("prompt", "")):
            for name in sorted(set(re.findall(r"FontKku\.\w+|--fy-[\w-]+", text, re.ASCII))):
                if name not in skill:
                    missing.append(f"{item['file']}: {name}")
    assert not missing, "prompts name APIs the AI guide does not document:\n" + "\n".join(missing)


REMIX_EDGE_JS = r"""
const fs = require("fs");
const path = require("path");
const root = process.argv[1];
const R = require(path.join(root, "showcase-remix.js"));
const set = { cells: { "ㄱ": { box: [0, 0, 100, 100], shapes: ["M0 0 L100 0"] } }, options: { frame: "box" }, width: "0.1em", label: "t" };
const RT = '<script src="../../font-kku.js" data-fonts="neon"></script>';
const failures = [];
function check(name, ok, info) { if (!ok) failures.push(name + ": " + JSON.stringify(info)); }
let src, r;
// 주석 속 런타임 태그는 건드리지 않고, 등록 코드는 진짜 런타임 태그 뒤에 선다
src = "<head><!-- " + RT + " -->\n" + RT + "\n</head><body><font-kku font=\"neon\">가</font-kku></body>";
r = R.remix(src, { set });
check("runtime in a comment", r.html.includes("<!-- " + RT + " -->") &&
  /-->\n<script src="[^"]+" data-fonts="sebul"><\/script>\n  <script>\n    \/\* t \*\/\n    FontKku\.registerJamo\("my-font"/.test(r.html), r.html);
// 속성 값 속 '>'는 태그 끝이 아니다
src = RT + '<h1 class="font-kku" data-font="neon" title="a > b">가</h1>';
r = R.remix(src, { set, seed: true });
check("'>' inside a value", r.html.includes('<h1 class="font-kku" data-font="sebul" data-jamo-set="my-font" title="a > b" data-seed="auto" data-jamo-seeds>'), r.html);
// 홑따옴표 class·data-font
src = RT + "<h1 class='font-kku' data-font='neon'>가</h1>";
r = R.remix(src, { set, fonts: ["neon"] });
check("single quotes", r.hosts === 1 && r.html.includes('<h1 class=\'font-kku\' data-font="sebul" data-jamo-set="my-font">'), r);
// 값 없는 seed는 있는 것으로 센다
src = RT + '<font-kku font="neon" seed>가</font-kku>';
r = R.remix(src, { set: null, seed: true });
check("bare seed", r.hosts === 1 && !r.html.includes('seed="auto"'), r);
// 글꼴 이름이 없는 바탕 요소는 "fixed" — jamo-set만 더해 세벌식 그대로, 칩으로 켜고 끈다
src = RT + '<font-kku size="40">가</font-kku><font-kku font="neon">나</font-kku>';
r = R.remix(src, { set, fonts: ["fixed"] });
check("fixed host gets jamo-set only", r.hosts === 1 && r.html.includes('<font-kku jamo-set="my-font" size="40">') &&
  r.html.includes('<font-kku font="neon">') && r.html.includes('data-fonts="sebul neon"'), r.html);
r = R.remix(src, { set, fonts: ["neon"] });
check("fixed chip off", r.hosts === 1 && r.html.includes('<font-kku size="40">'), r.html);
// 바꿀 곳이 없으면(씨앗을 켜도) 원문 그대로
r = R.remix(src, { set, seed: true, fonts: [] });
check("no host → source unchanged", r.hosts === 0 && r.html === src, r);
// 기본 제공 세트는 이름만 건다 — 등록 코드도 획 굵기 규칙도 없고, 이름 있는 글꼴은 네모꼴 sebul로. 이름 꼴이 아니면 바꾸지 않는다
r = R.remix(src, { set: { name: "pilgi-box" }, fonts: ["fixed", "neon"] });
check("built-in set by name", r.hosts === 2 && r.html.includes('<font-kku jamo-set="pilgi-box" size="40">') &&
  r.html.includes('<font-kku font="sebul" jamo-set="pilgi-box">') && !r.html.includes("registerJamo") && !r.html.includes("<style>") &&
  r.html.includes('data-fonts="sebul"></script>'), r.html);
check("built-in name must be a plain id", R.remix(src, { set: { name: "../x" }, fonts: ["neon"] }).hosts === 0, src);
// 쓰지 않게 된 템플릿 자신의 세트 등록은 빠지고(그것만 든 <script>는 통째로), 아직 쓰거나 식 속이면 남는다
src = "<head>" + RT + '\n  <script>\n    /* mine */\n    if (window.FontKku) {\n      FontKku.registerJamo("pen", { "ㄱ": { box: [0,0,1,1], shapes: ["M0 0)"] } }, { frame: "box" });\n    }\n  </script>\n</head><h1 class="font-kku" data-jamo-set="pen">가</h1>';
r = R.remix(src, { set, fonts: ["fixed"] });
check("unused set dropped", !r.html.includes('"pen"') && !r.html.includes("/* mine */") && r.html.includes('<h1 class="font-kku" data-jamo-set="my-font">'), r.html);
r = R.remix(src + '<p class="font-kku" data-font="neon" data-jamo-set="pen">x</p>', { set, fonts: ["fixed"] });
check("set still used", r.html.includes('FontKku.registerJamo("pen"'), r.html);
src = "<head>" + RT + '<script>var ok = FontKku.registerJamo("pen", {});</script></head><h1 class="font-kku" data-jamo-set="pen">가</h1>';
check("call inside an expression", R.remix(src, { set }).html.includes('var ok = FontKku.registerJamo("pen", {});'), src);
// 사례 목록의 fonts = 템플릿 바탕 요소의 글꼴 열쇠, 칩을 모두 끄면 원문 그대로, 모두 켜면 바탕 요소가 모두 그림 세트
const data = JSON.parse(fs.readFileSync(path.join(root, "examples", "index.json"), "utf8"));
for (const item of data.examples) {
  const text = fs.readFileSync(path.join(root, "examples", item.file), "utf8");
  const fonts = R.hostFonts(text);
  check("fonts of " + item.file, fonts.slice().sort().join() === (item.fonts || []).slice().sort().join(), { fonts, listed: item.fonts });
  const none = R.remix(text, { set, fonts: [] });
  check("no chip on " + item.file, none.hosts === 0 && none.html === text, none.hosts);
  const all = R.remix(text, { set, fonts: item.fonts });
  const body = all.html.split(/(<!--[\s\S]*?-->)/).filter((part, index) => index % 2 === 0).join("");
  const stray = (body.match(/<(?:font-kku\b[^>]*|[^>]*class=["'][^"']*\bfont-kku\b[^>]*)>/g) || []).filter((tag) => !/jamo-set="my-font"/.test(tag));
  check("all hosts of " + item.file, all.hosts > 0 && stray.length === 0, stray);
}
if (failures.length) { console.log(failures.join("\n")); process.exit(1); }
"""


def test_showcase_remix_transform() -> None:
    """사례 '고쳐 쓰기' 변환(site/showcase-remix.js)의 가장자리: 주석 속 런타임 태그, 속성 값 속 '>', 홑따옴표 속성, 값 없는
    seed, 글꼴 이름이 없는 바탕 요소(세벌식 — jamo-set만, 칩 "fixed"), 바꿀 곳이 없으면 원문 그대로, 기본 제공 세트(이름만), 쓰지 않게 된 세트 등록
    빼기. 그리고 사례 목록(index.json)의 fonts가 템플릿 바탕 요소의 글꼴과 같다. 브라우저 없이 node로 돈다."""
    import shutil
    import subprocess

    node = shutil.which("node")
    if not node:
        pytest.skip("node is not installed")
    root = playwright_smoke.ROOT_DIR
    result = subprocess.run([node, "-e", REMIX_EDGE_JS, str(root)], capture_output=True, text=True, timeout=60)
    assert result.returncode == 0, "showcase-remix.js edge cases failed:\n" + result.stdout + result.stderr


SITE_SURFACES = (
    (assert_public_pages, "public-pages"), (assert_showcase_page, "showcase"),
    (assert_fonts_themes, "fonts-themes"), (assert_landing_problems, "landing-problems"),
    (assert_effects_page, "effects"), (assert_basic_page, "basic-text"),
    (assert_gothic_context_page, "shape-comparison"), (assert_studio_presets, "studio-presets"),
    (assert_sprite_demo, "sprite-demo"), (assert_faces_page, "faces"),
    (assert_animation_catalog, "animation-catalog"),
    (assert_sign_app, "sign-app"), (assert_memo_app, "memo-app"),
    (assert_studio_page_shell, "studio-page-shell"),
)


def test_smoke_registration_in_sync() -> None:
    """Keep page coverage and file/server branches registered as the source evolves."""
    module = ast.parse(Path(playwright_smoke.__file__).read_text())
    surfaces = {fn.name for fn in module.body if isinstance(fn, ast.FunctionDef)
                and fn.name.startswith("assert_")
                and [arg.arg for arg in fn.args.args] == ["page", "url", "label"]}
    registered = {check.__name__ for check, _name in SITE_SURFACES}
    assert surfaces == registered, (surfaces - registered, registered - surfaces)
    file_branches = {fn.name for fn in module.body if isinstance(fn, ast.FunctionDef)
                     and fn.name.startswith("assert_") and any(
                         isinstance(node, ast.If) and "label" in ast.unparse(node.test)
                         and ("file" in ast.unparse(node.test) or "server" in ast.unparse(node.test))
                         for node in ast.walk(fn))}
    assert file_branches == {check.__name__ for check in FILE_DIFFERS}


@pytest.mark.parametrize(("smoke_target", "check"),
    [pytest.param(mode, check, id=f"{mode}-{name}")
     for mode in BOTH_MODES for check, name in SITE_SURFACES if mode in modes_for(check)],
    indirect=["smoke_target"])
def test_site_surface(page, smoke_target, check):
    run_surface(page, smoke_target, check)


@over_modes(assert_demo)
def test_landing(page, smoke_target):
    url, label = smoke_target
    page.goto(url, wait_until="load")
    assert_demo(page, label)


@over_modes(assert_api_studio)
def test_api_studio(page, smoke_target):
    url, label = smoke_target
    page.goto(url.replace("index.html", "api-studio.html"), wait_until="load")
    assert_api_studio(page, label)


@pytest.mark.parametrize("engine", ["browser", "webkit", "firefox"])
def test_narrow_examples_keyboard_scroll_only_inside_the_table_or_code(request, engine, server_url):
    browser = request.getfixturevalue(engine)
    with browser.new_page(viewport={"width": 360, "height": 800}, reduced_motion="reduce") as page:
        for name, selector in (("api-studio", "pre.demo-code"), ("shape-comparison", ".demo-specimen-catalog-wrap")):
            page.goto(server_url.replace("index.html", name + ".html"))
            box = page.locator(selector)
            expect(box).to_have_attribute("tabindex", "0")
            for width in (360, 390, 320):
                page.set_viewport_size({"width": width, "height": 800})
                assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
                assert box.evaluate("el => el.scrollWidth > el.clientWidth")
                box.focus()
                page.keyboard.press("ArrowRight")
                assert box.evaluate("el => el.scrollLeft > 0 && !window.scrollX")
                page.keyboard.press("ArrowLeft")
                assert box.evaluate("el => el.scrollLeft === 0")
                if name == "shape-comparison":
                    assert page.locator(".demo-specimen-pair").evaluate_all("""pairs => pairs.length > 0 &&
                        pairs.every(pair => [...pair.children].every(item => {
                            const label = item.querySelector('.demo-specimen-label');
                            return label && item.getBoundingClientRect().right <= innerWidth &&
                                label.getBoundingClientRect().bottom <= item.lastElementChild.getBoundingClientRect().top + 1;
                        }))""")


def test_real_file_showcase_without_flag(playwright_driver):
    browser = launch_browser(playwright_driver, headless=True)
    try:
        page = browser.new_page()
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.goto((playwright_smoke.ROOT_DIR / "showcase.html").as_uri(), wait_until="load")
        page.wait_for_function("() => window.FontKkuShowcase && document.querySelector('[data-showcase]').textContent.includes('index.json')", timeout=15000)
        assert not page.evaluate("Boolean(window.FontKkuLocalSources)")
        assert not page.locator("[data-remix], [data-remix-off]").count()
        first = page.locator("[data-case]").first
        expect(first).to_be_visible()
        file = first.get_attribute("data-case")
        first.locator("[data-view-case]").click()
        page.click("[data-viewer-remix]")
        page.wait_for_url((playwright_smoke.ROOT_DIR / "remix.html").as_uri() + "#remix=" + file.removesuffix(".html"))
        page.wait_for_function("FontKkuShowcase.remixState().ready", timeout=10000)
        expect(page.locator("[data-remix]")).to_be_visible()
        assert file == page.evaluate("FontKkuShowcase.remixState().file")
        assert page.evaluate("file => Boolean(window.FontKkuLocalSources['./examples/' + file])", file)
        assert not errors, errors
    finally:
        browser.close()


@pytest.mark.parametrize("engine", ["browser", "firefox", "webkit"])
def test_worlds_history_and_reading(request, server_url, engine):
    browser = request.getfixturevalue(engine)
    with browser.new_page(viewport={"width": 390, "height": 844}, reduced_motion="reduce") as page:
        errors = []
        page.on("pageerror", lambda exc: errors.append(str(exc)))
        page.goto(server_url)
        home = page.locator(".wh-home")
        expect(home).to_be_visible()
        first = home.get_attribute("data-world")
        assert first and page.url.endswith("#world=" + first)
        # Playwright Firefox의 page.reload()는 해시가 있으면 navigate로 기록될 수 있다.
        with page.expect_event("load"):
            page.evaluate("location.reload()")
        expect(home).to_be_visible()
        expect(home).not_to_have_attribute("data-world", first)
        first = home.get_attribute("data-world")
        assert page.url.endswith("#world=" + first)
        page.locator(".wh-input input").fill("앉은 봄 🌱")
        page.locator(".wh-all").click()
        expect(page.locator(".wc-dialog")).to_be_visible()
        page.keyboard.press("Escape")
        expect(page.locator(".wh-all")).to_be_focused()
        page.locator(".wh-portal").click()
        expect(home).not_to_have_attribute("data-world", first)
        other = home.get_attribute("data-world")
        page.go_back()
        expect(home).to_have_attribute("data-world", first)
        page.go_forward()
        expect(home).to_have_attribute("data-world", other)
        expect(page.locator(".wh-input input")).to_have_value("앉은 봄 🌱")
        page.locator(".wh-feature[data-topic=edit]").click()
        expect(page.locator("main[data-maker]")).to_have_attribute("data-world", other)
        expect(page.locator("#maker-line")).to_have_value("앉은 봄 🌱")
        expect_topic(page, other, "edit")
        page.locator("#maker-line").fill("열매가 맺힌 가을")
        page.locator("[data-about-topics] [data-topic=make]").click()
        expect_topic(page, other, "make")
        # 주제 이동은 현재 항목만 바꾼다. 한 번 뒤로 가면 읽기 전 세계로 돌아온다.
        page.go_back()
        expect(home).to_have_attribute("data-world", other)
        expect(page.locator(".wh-input input")).to_have_value("열매가 맺힌 가을")
        page.go_forward()
        expect_topic(page, other, "make")
        expect(page.locator("#maker-line")).to_have_value("열매가 맺힌 가을")
        page.goto(server_url.replace("index.html", "worlds.html"))
        expect(page.locator("[data-demo-nav-link][aria-current=page]")).to_have_attribute("data-demo-nav-link", "worlds")
        page.locator("header .k-brand").click()
        expect(home).to_be_visible()
        expect(home).not_to_have_attribute("data-world", other)
        expect(page.locator(".wh-input input")).to_have_value("열매가 맺힌 가을")
        assert not errors


TOPICS = {"build", "edit", "make", "express", "use", "export"}


def expect_topic(page, world, topic):
    expect(page.locator(f"[data-about-topics] a[data-topic={topic}]")).to_have_attribute("aria-current", "location")
    expect(page.locator(f"[data-story={topic}]")).to_be_in_viewport()
    address = urlsplit(page.url)
    assert address.path.endswith("/about.html") and not address.query
    assert parse_qs(address.fragment) == {"world": [world], "topic": [topic]}


@pytest.mark.parametrize("smoke_target", BOTH_MODES, indirect=True)
def test_worlds_stages_and_maker(page, smoke_target):
    url, _ = smoke_target
    errors, scripts = [], []
    page.on("pageerror", lambda exc: errors.append(str(exc)))
    page.on("request", lambda req: scripts.append(req.url) if urlsplit(req.url).path.endswith("/main.js") else None)
    page.goto(url + "?world=universe")
    expect(page.locator(".wh-universe")).to_be_visible()
    assert len(scripts) == 1 and urlsplit(scripts[0]).path.endswith("/universe/main.js")
    start_experience(page)
    page.locator(".wh-input input").fill("꿈이 피는 봄")
    page.locator(".wh-action").click()
    # ‘꿈’, ‘는’, ‘봄’의 받침을 모두 밝힌다. ㅁ 원형을 쓰는 곳은 그중 두 곳이다.
    expect(page.locator(".glowing [part~=jongseong]")).to_have_count(3)
    expect(page.locator('.glowing [data-sprite-jamo="ㅁ"]')).to_have_count(2)
    ids = page.evaluate("FontKkuWorlds.worlds.map(w => w.id)")
    assert set(ids) >= {"universe", "factory", "playground", "magazine", "anatomy", "museum", "vending", "notebook"}
    for i in range(len(ids)):
        key = ids[(ids.index("universe") + i) % len(ids)]
        expect(page.locator(".wh-home")).to_have_attribute("data-world", key)
        start_experience(page)
        expect(page.locator(".wh-story .wf-line")).to_be_visible()
        assert page.locator("[data-maker], .wh-tabs, #maker-line").count() == 0
        cards = page.locator("a.wh-feature[data-topic]")
        assert cards.count() == len(TOPICS)
        links = cards.evaluate_all("nodes => nodes.map(a => [a.dataset.topic, a.href])")
        assert {topic for topic, _ in links} == set(TOPICS)
        for topic, href in links:
            assert urlsplit(href).path.endswith("/about.html")
            assert not urlsplit(href).query and parse_qs(urlsplit(href).fragment) == {"world": [key], "topic": [topic]}
        assert page.locator(".wh-letters [part~=jamo]").count() > 0
        page.locator(".wh-action").click()
        if key == "factory":
            expect(page.locator(".wh-letters [data-jamo-set=world-round]")).to_be_visible()
        if key == "anatomy":
            page.locator(".wh-options > summary").click()
            page.locator(".wh-extra button").click()
            expect(page.locator(".wh-frame")).to_have_attribute("data-part", "choseong")
        if key == "museum":
            page.locator(".wh-options > summary").click()
            controls = page.locator(".wh-extra")
            controls.get_by_role("button", name="세로로 읽기", exact=True).click()
            expect(page.locator(".wh-frame.upright")).to_be_visible()
            expect(controls.get_by_role("button", name="가로로 읽기", exact=True)).to_be_visible()
        page.locator(".wh-all").click()
        page.locator(".wc-step").last.click()
    expect(page.locator(".wh-universe")).to_be_visible()
    assert len(scripts) == len(ids)
    # 각 무대는 한 번만 받아야 하고 캐시를 구분한 무대는 등록부와 같은 판이어야 한다.
    versions = page.evaluate("Object.fromEntries(FontKkuWorlds.worlds.map(w => [w.id, w.scriptRevision || '']))")
    requests = {urlsplit(src).path.split("/")[-2]: parse_qs(urlsplit(src).query) for src in scripts}
    assert requests == {key: ({"v": [versions[key]]} if versions[key] else {}) for key in ids}
    assert page.evaluate("""() => performance.getEntriesByType('resource').every(r =>
        !/\\/(landing-maker|landing-sections|about)\\.js/.test(r.name))""")
    page.goto(url + "#world=factory")
    expect(page.locator(".wh-factory")).to_be_visible()
    start_experience(page)
    page.locator(".wh-options > summary").click()
    page.locator(".wh-extra button").click()
    expect(page.locator("main[data-maker]")).to_have_attribute("data-world", "factory")
    expect(page.locator("[data-maker-pad]")).to_be_visible()
    expect(page.locator("[data-maker-pad-title]")).to_contain_text("ㅁ")
    assert not errors


def test_worlds_idle_rotation(page, server_url):
    page.clock.install()
    page.emulate_media(reduced_motion="no-preference")
    page.add_init_script("""Object.defineProperty(navigator, 'clipboard', {
        value: {writeText: async text => {window.copiedLink = text}}
    })""")
    page.goto(server_url + "#world=museum")
    home = page.locator(".wh-home")
    expect(home).to_have_attribute("data-world", "museum")
    pace = page.locator(".wc-pace select")
    menu = page.locator(".wh-all")

    def close_menu():
        page.keyboard.press("Escape")
        expect(menu).to_be_focused()

    menu.click()
    expect(pace).to_have_value("60")
    close_menu()
    entries = page.evaluate("history.length")

    def idle():
        page.clock.fast_forward(51000)
        page.clock.fast_forward(11000)

    start_experience(page)
    # 단추를 눌러도 초점을 주지 않는 터치 브라우저에서 메뉴를 읽는 중인 상황.
    page.locator("[data-nav-group=read] button").click()
    page.evaluate("document.activeElement.blur()")
    idle()
    expect(page.locator("#nav-read")).to_be_visible()
    expect(home).to_have_attribute("data-world", "museum")
    page.keyboard.press("Escape")
    page.locator(".wh-input input").fill("달이 뜨면")
    idle()
    expect(home).to_have_attribute("data-world", "museum")
    page.evaluate("""() => new Promise(done => {
        document.activeElement.blur();
        if (scrollY === 0) return done();
        document.addEventListener("scroll", () => done(), {once:true});
        window.scrollTo({top:0, behavior:"instant"});
    })""")
    page.clock.fast_forward(51000)
    expect(page.locator(".wh-counting")).to_be_visible()
    page.clock.fast_forward(11000)
    expect(home).not_to_have_attribute("data-world", "museum")
    key = home.get_attribute("data-world")
    assert page.url.endswith("#world=" + key)
    assert page.evaluate("history.length") == entries
    expect(page.locator(".wh-input input")).to_have_value("달이 뜨면")
    menu.click()
    page.locator(f"[data-world-id={key}] .wc-share").click()
    assert page.evaluate("window.copiedLink") == server_url.removesuffix("index.html") + "#world=" + key
    idle()
    expect(home).to_have_attribute("data-world", key)
    pace.select_option("keep")
    close_menu()
    page.reload()
    expect(home).to_have_attribute("data-world", key)
    menu.click()
    expect(pace).to_have_value("keep")
    close_menu()
    page.evaluate("document.activeElement.blur()")
    idle()
    expect(home).to_have_attribute("data-world", key)
    page.goto(server_url.replace("index.html", "worlds.html"))
    page.locator("header .k-brand").click()
    expect(home).to_have_attribute("data-world", key)
    page.goto(server_url + "#museum")
    expect(home).to_have_attribute("data-world", "museum")
    assert page.url.endswith("#world=museum")
    menu.click()
    pace.select_option("60")
    page.emulate_media(reduced_motion="reduce")
    expect(pace).to_have_value("visit")
    close_menu()
    page.evaluate("document.activeElement.blur()")
    idle()
    expect(home).to_have_attribute("data-world", "museum")


def test_worlds_catalog_and_recovery(page, server_url):
    page.goto(server_url + "?world=missing")
    expect(page.locator(".wh-factory")).to_be_visible()
    expect(page.locator("[data-world-alert]")).to_be_visible()
    start_experience(page)
    page.locator(".wh-input input").fill("값이 있는 글")
    page.route("**/museum/main.js*", lambda route: route.abort())
    page.locator(".wh-all").click()
    tile = page.locator("[data-world-id=museum]")
    tile.locator(".wc-pin").click()
    tile.locator(".wc-favorite").click()
    tile.locator("a").click()
    expect(page.locator("[data-world-alert] button")).to_be_visible()
    assert page.evaluate("WorldCatalog.snapshot().seen") == ["factory"]
    page.unroute("**/museum/main.js*")
    page.locator("[data-world-alert] button").click()
    expect(page.locator(".wh-museum")).to_be_visible()
    expect(page.locator(".wh-input input")).to_have_value("값이 있는 글")
    page.goto(server_url)
    expect(page.locator(".wh-museum")).to_be_visible()
    assert page.evaluate("WorldCatalog.snapshot().favorites") == ["museum"]
    page.goto(server_url + "#maker-draw")
    expect(page.locator("main[data-maker]")).to_have_attribute("data-world", "factory")
    expect(page.locator("[data-maker-pad]")).to_be_visible()
    expect(page.locator("#maker-line")).to_have_value("값이 있는 글")


def test_worlds_export_and_studio(page, server_url):
    page.goto(server_url + "?world=vending")
    start_experience(page)
    page.locator(".wh-input input").fill("값 <봄> & 달")
    page.locator(".wh-options > summary").click()
    page.locator(".wh-extra button").click()
    page.locator(".wh-action").click()
    page.evaluate("FontKkuSite.copyText = text => { window.copied = text }")
    page.locator(".wh-code").click()
    html = page.evaluate("window.copied")
    seed = page.locator(".wh-letters .font-kku").get_attribute("data-seed")
    assert html.startswith('<meta charset="utf-8">')
    assert seed and f'seed="{seed}"' in html and 'data-addons="looks"' in html
    assert "값 &lt;봄&gt; &amp; 달" in html and "FontKku.registerJamo" in html
    long_text = " 문장 🌱 " * 12 + "끝 "
    page.locator(".wh-input input").fill(long_text)
    expect(page.locator(".wh-limit")).to_be_visible()
    page.locator(".wh-code").click()
    assert long_text in page.evaluate("window.copied")
    page.locator(".wh-input input").fill("값 <봄> & 달")
    assert page.evaluate("localStorage.getItem('font-kku:studio-handoff')") is None
    page.locator(".wh-studio").click()
    page.wait_for_url("**/font-studio.html#draw")
    frame = playwright_smoke.studio_content(page)
    frame.wait_for_function("window.FontStudio?.draw?.doc()?.cells && Object.keys(FontStudio.draw.doc().cells).length === 8",
                            timeout=15000)
    expect(frame.locator("[data-studio-text]")).to_have_value("값 <봄> & 달")
    assert page.evaluate("localStorage.getItem('font-kku:studio-handoff')") is None


def test_worlds_storage_disabled(page, server_url):
    page.add_init_script("""for (const key of ['localStorage', 'sessionStorage'])
        Object.defineProperty(window, key, {get() {throw new Error(key)}})""")
    page.goto(server_url + "?world=factory")
    start_experience(page)
    page.locator(".wh-input input").fill("기억할 문장")
    page.locator(".wh-all").click()
    page.locator(".wc-random").click()
    expect(page.locator(".wh-home")).not_to_have_attribute("data-world", "factory")
    expect(page.locator(".wh-input input")).to_have_value("기억할 문장")
    start_experience(page)
    page.locator(".wh-studio").click()
    expect(page.locator(".wh-problem")).to_contain_text("복사")
    page.locator(".wh-all").click()
    expect(page.locator(".wc-storage")).to_be_visible()


def test_worlds_first_screen_per_world(page, server_url):
    page.goto(server_url + "?world=factory")
    stories = page.evaluate("""() => Object.fromEntries(WorldCatalog.worlds.map(w => [
        w.id, Object.fromEntries(w.story.flatMap(part => part.covers.map(topic => [topic, part.title])))
    ]))""")
    for viewport in ({"width": 320, "height": 640}, {"width": 390, "height": 844}):
        page.set_viewport_size(viewport)
        for key, titles in stories.items():
            page.evaluate("""id => {
                if (document.querySelector('.wh-home')?.dataset.world !== id) {
                    document.querySelector('.wh-all').click()
                    document.querySelector('[data-world-id="' + id + '"] a').click()
                }
            }""", key)
            expect(page.locator(".wh-home")).to_have_attribute("data-world", key)
            expect(page.locator(".wh-kind")).to_be_in_viewport(ratio=1)
            expect(page.locator(".wh-all")).to_be_in_viewport(ratio=1)
            expect(page.locator(".wf-skip")).to_be_in_viewport(ratio=1)
            expect(page.locator(".wh-input")).not_to_be_in_viewport()
            expect(page.locator(".wh-portal b")).to_be_in_viewport(ratio=1)
            start_experience(page)
            expect(page.locator(".wh-action")).to_be_in_viewport(ratio=1)
            assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), (key, viewport)
            if viewport["width"] == 390:
                # 도입 직후 세계별 체험, 규칙과 실시간 코드, 손글씨·파일 통합, 기존 글꼴, 성능·도구 모음으로 이어진다.
                assert page.evaluate("""() => [".wh-cover",".wh-try",".pk-rule",".pk-dual",".pk-hand",".pk-ways",".pk-speed",".pk-learn",".pk-end"]
                  .map(s => document.querySelector(s).getBoundingClientRect().top)
                  .every((y,i,all) => i === 0 || y > all[i-1])"""), key
                page.locator(".wh-feature[data-topic=build]").click()
                expect(page.locator("main[data-maker]")).to_have_attribute("data-world", key)
                expect(page.locator("[data-maker-cells]")).to_be_in_viewport(ratio=1)
                expect(page.locator("[data-story]")).to_have_count(len(TOPICS))
                for topic in TOPICS:
                    expect(page.locator(f"[data-story={topic}]")).to_contain_text(titles[topic])
                assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), key
                page.go_back()
                expect(page.locator(".wh-home")).to_have_attribute("data-world", key)
                page.evaluate("window.scrollTo(0, 0)")


@pytest.mark.parametrize("smoke_target", BOTH_MODES, indirect=True)
def test_about_legacy_links_and_reading(page, smoke_target):
    """Already shared home addresses must still open the intended topic, including collapsed code."""
    url, _ = smoke_target
    page.clock.install()
    page.emulate_media(reduced_motion="no-preference")
    page.goto(url + "#world=magazine&topic=edit")
    expect_topic(page, "magazine", "edit")
    page.locator("[data-about-topics] a[data-topic=build]").click()
    expect_topic(page, "magazine", "build")
    page.clock.fast_forward(51000)
    page.clock.fast_forward(11000)
    expect_topic(page, "magazine", "build")
    expect(page.locator("main[data-maker]")).to_have_attribute("data-world", "magazine")
    assert page.locator(".wh-home").count() == 0
    page.goto(url + "?world=museum&topic=use")
    expect_topic(page, "museum", "use")
    expect(page.locator("#web-code")).to_be_hidden()
    page.locator("[data-about-code] > summary").click()
    expect(page.locator("#web-code")).to_be_visible()
    page.goto(url + "#web-code")
    expect(page.locator("#web-code")).to_be_in_viewport()
    page.goto(url + "#ai-prompt")
    expect(page.locator("#ai-prompt")).to_be_in_viewport()
    page.goto(url + "#vary")
    expect(page.locator("#vary")).to_be_in_viewport()


def test_phrase_survives_navigation_without_leaking_into_url(page, server_url):
    page.goto(server_url + "#world=anatomy")
    start_experience(page)
    page.locator(".wh-input input").fill("겹받침 값 🌼")
    click_nav(page, "about")
    expect(page.locator("main[data-maker]")).to_have_attribute("data-world", "anatomy")
    expect(page.locator("#maker-line")).to_have_value("겹받침 값 🌼")
    original = "꽃 한 송이 <나> & 봄"
    page.fill("#maker-line", original)
    click_nav(page, "effects")
    expect(page.locator("#fx-text")).to_have_value(original)
    long_phrase = "봄🌱" * 24
    page.fill("#fx-text", long_phrase)
    click_nav(page, "fonts")
    expect(page.locator("[data-picks-text]")).to_have_value(long_phrase)
    expect(page.locator("[data-phrase-limit]")).to_be_visible()
    expect(page.locator(".fp-stage > .font-kku").first).to_have_attribute("data-source", long_phrase[:40])
    page.fill("[data-picks-text]", original)
    page.click("[data-picks-preset=shapes]")
    page.locator(".fp-stage").nth(1).click()
    page.click("[data-picks-studio]")
    frame = playwright_smoke.studio_content(page)
    assert parse_qs(urlsplit(page.url).query) == {"page": ["edit"], "font": ["jikgyeol"]}
    expect(frame.locator("[data-studio-text]")).to_have_value(original)
    # A previously shared address with explicit text still wins over the current tab's sentence.
    page.goto(server_url.replace("index.html", "font-studio.html?text=shared&page=edit"))
    frame = playwright_smoke.studio_content(page)
    expect(frame.locator("[data-studio-text]")).to_have_value("shared")
