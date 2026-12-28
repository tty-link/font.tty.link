"""패키지의 이름표, 사이트에서 고른 모양, 작업실과 가져간 코드가 같은 글꼴을 가리키는가."""

import base64
import json
from urllib.parse import parse_qs, urlsplit

import pytest
from playwright.sync_api import expect

from playwright_smoke import studio_content


FEATURED = ["auto", "jikgyeol", "gothic", "malang", "pilgi", "dunggeun", "butgeul", "pixel"]
FIRST_NEW = ["chaekgalpi", "origi", "cheoma", "noseondo", "golmok", "pungseon"]
TECH = ["ascii", "bracket", "prompt", "sigil", "danmalgi", "hoero"]
CUTE = ["saesun", "kongkong", "puding", "nyang"]
ADDED_NEW = [*TECH, *CUTE, "neoul", "dujul"]
SHORTCUTS = ["neon", "sticker", "geumbak", "glitch", "retro", "saekdong", "riso", "blueprint"]
TEXTURE = ["dojang", "chalk", "crayon", "jasu"]
MAKING = ["sprite-example", "sprite-system"]
PHRASE = '겹받침 값 <봄> & "꽃"'
# 글꼴 CSS 이름이 같은 auto와 sebul은 layout으로 가른다. 꾸러미는 기기 한글 글꼴 재료여야 한다.
RENDER = "h => [h.dataset.fyFont, h.dataset.fyLayout, h.dataset.fyFace || h.dataset.fyMaterial, h.dataset.source]"


def ids(page):
    return page.locator("[data-pick-id]").evaluate_all("rows => rows.map(r => r.dataset.pickId)")


def clipboard(page):
    page.add_init_script("""Object.defineProperty(navigator, "clipboard", {
      value: {writeText: text => { window.copied = text; return Promise.resolve(); }}
    });""")


def load_copy(page, server_url, code, runtime, *, local=False):
    """공개판 코드는 CDN 주소를 확인한 뒤 같은 판으로 대체하고 개발판 코드는 그대로 실행한다."""
    assert runtime.endswith("/font-kku.min.js")
    if local:
        assert 'src="./lib/font-kku.js"' in code and "개발판의 lib 폴더" in code
        assert runtime not in code and "cdn.jsdelivr.net" not in code
        html = code
    else:
        assert runtime in code and 'src="./lib/font-kku.js"' not in code
        html = code.replace(runtime, server_url.replace("index.html", "lib/font-kku.js"))
    address = server_url.replace("index.html", "lineup-copy.html")
    # 일회용 경로가 본문을 보낸 직후 사라지면 Chromium에서 다음 스크립트가
    # 응답을 받지 못할 때가 있다. 글꼴까지 읽은 뒤 이 문서의 경로만 해제한다.
    requests = []

    def respond(route):
        requests.append(route.request.url)
        route.fulfill(content_type="text/html; charset=utf-8", body=html)

    page.route(address, respond)
    try:
        response = page.goto(address)
        assert response is not None and response.status == 200
        assert response.body() == html.encode("utf-8")
        page.wait_for_function("() => window.FontKku?.fontInfo(document.querySelector('font-kku'))?.loaded")
        assert requests == [address]
    finally:
        page.unroute(address, respond)
    return page.locator("font-kku")


def test_groups_and_exact_matches(page, server_url):
    page.goto(server_url.replace("index.html", "fonts.html"))
    assert ids(page) == FEATURED
    expect(page.locator("[data-picks-name]")).to_have_text("기본 세벌식")
    page.fill("[data-picks-text]", PHRASE)
    page.click("[data-picks-preset='sebeol']")
    assert ids(page) == ["auto", "sebul", "jikgyeol"]
    assert page.locator(".fp-stage > .font-kku").evaluate_all(
        "hosts => hosts.map(h => [h.dataset.fyLayout, h.dataset.source])"
    ) == [[layout, PHRASE] for layout in ["sebul-cases-v1", None, "sebul-fixed-v1"]]
    page.click("[data-picks-preset='making']")
    assert ids(page) == MAKING
    assert page.locator(".fp-use").all_text_contents() == ["두 줄로 시작", "받침까지 다듬기"]
    page.click("[data-picks-preset='shortcut']")
    assert ids(page) == SHORTCUTS
    assert page.locator(".fp-use").all_text_contents() == ["꾸러미 · 기기 글꼴"] * len(SHORTCUTS)
    available = page.evaluate("Object.keys(FontKkuThemes.fonts)")
    # 0.1.7 공개판에는 새 묶음이 없다. 이후 묶음은 앞에 붙고, 이미 실린 글꼴은 순서대로 남는다.
    listed = page.evaluate("FontKkuThemes.lineup?.groups.new || []")
    assert len(set(listed)) == len(listed)
    assert set(listed) <= set(available).difference(FEATURED, MAKING, TEXTURE, ["sebul"])
    known = ADDED_NEW + FIRST_NEW if set(ADDED_NEW).intersection(available) else FIRST_NEW
    if set(known).intersection(available):
        assert listed[-len(known):] == known
    new = page.locator("[data-picks-preset='new']")
    assert new.is_visible() == bool(listed)
    if listed:
        expect(new).to_have_text(f"새 글꼴 {len(listed)}종")
        new.click()
        assert ids(page) == listed
    page.click("[data-picks-preset='all']")
    assert ids(page) == ["auto", *available, *SHORTCUTS]
    assert page.locator("[data-font-row]").count() == len(available)
    assert page.locator("[data-customize-font]").count() == len(available)
    assert page.locator("[data-set-row]").count() == 6
    # 명칭을 바꾸기 전의 검색어, 명칭을 바꾼 뒤의 이름, ID가 각각 한 항목으로 간다.
    matches = page.evaluate("""() => {
      const search = document.querySelector('[data-picks-search]');
      const labels = [...document.querySelectorAll('[data-pick-id]')].map(row => {
        const id = row.dataset.pickId;
        const label = row.querySelector('.fp-label').textContent;
        return [id, label, FontKkuThemes.lineup?.entries[id]?.exportName || label];
      });
      const missed = [];
      for (const [id, name, previous] of labels) {
        for (const query of new Set([id.toUpperCase(), name.normalize('NFD'), previous])) {
          search.value = query;
          search.dispatchEvent(new Event("input"));
          const result = [...document.querySelectorAll('[data-pick-id]')].map(r => r.dataset.pickId);
          if (result.length !== 1 || result[0] !== id) missed.push({id, query, result});
        }
      }
      return missed;
    }""")
    assert not matches
    if "ascii" in available:
        for query, expected in [
            ("개발자", TECH), ("해커", TECH), ("귀여운", CUTE),
            ("#", ["ascii", "prompt"]), ("-", ["ascii"]), (";", ["ascii", "prompt"]),
            ("|", ["ascii", "prompt"]), ("$", ["ascii", "sigil"]), ("@", ["sigil"]),
            ("[]", ["bracket"]), ("# - ; | $", ["ascii"]),
        ]:
            page.fill("[data-picks-search]", query)
            assert sorted(id for id in ids(page) if id in ADDED_NEW) == sorted(expected), query
    for value, expected in [("세벌", "sebul"), ("세벌식", "auto"), ("그림자소", "sprite-system"),
                            ("말랑", "malang"), (" default ", "sebul"), ("classic", "sebul"), ("gothic2", "gothic")]:
        page.fill("[data-picks-search]", value)
        assert ids(page) == [expected]
        expect(page.locator(".fp-stage > .font-kku")).to_have_attribute("data-source", PHRASE)


@pytest.mark.parametrize("engine", ["browser", "webkit", "firefox"])
def test_keyboard_and_small_screen(request, server_url, engine):
    page = request.getfixturevalue(engine).new_page(viewport={"width": 320, "height": 680}, reduced_motion="reduce")
    try:
        page.goto(server_url.replace("index.html", "fonts.html"))
        page.click("[data-picks-preset='sebeol']")
        search = page.get_by_role("searchbox", name="글꼴 찾기")
        search.fill("없는 이름")
        expect(page.locator("[data-picks-status]")).to_contain_text("없습니다")
        expect(page.locator("[data-picks-foot]")).to_be_hidden()
        search.fill("직결식")
        search.press("Enter")
        expect(page.locator("[data-pick-id='jikgyeol'] input")).to_be_focused()
        search.press("Escape")
        assert ids(page) == ["auto", "sebul", "jikgyeol"]
        search.press("ArrowDown")
        page.keyboard.press("ArrowLeft")
        expect(page.locator("[data-pick-id='sebul'] input")).to_be_checked()
        expect(page.locator("[data-picks-studio]")).to_have_attribute("href", "./font-studio.html?page=edit&font=sebul")
        assert urlsplit(page.url).query == "font=sebul"
        page.reload()
        expect(page.locator("[data-pick-id='sebul'] input")).to_be_checked()
        page.click("[data-picks-preset='making']")
        page.locator("[data-picks-size]").press("End")
        page.fill("[data-picks-text]", PHRASE)
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
        page.click("[data-picks-about]")
        expect(page.locator("[data-font-row='sprite-example'] font-kku")).to_have_attribute("data-source", PHRASE)
    finally:
        page.close()


def test_unsaved_phrase_survives_cached_return_until_next_save(page, server_url):
    page.goto(server_url.replace("index.html", "fonts.html"))
    field = page.locator("[data-picks-text]")
    preview = page.locator(".is-picked .fp-stage > .font-kku").first
    warning = page.locator("[data-phrase-unavailable]")

    def cached_return():
        # 브라우저의 캐시 사용 여부와 관계없이 복귀 처리와 뒤이은 견본 갱신까지 확인한다.
        page.evaluate("""() => {
          dispatchEvent(new PageTransitionEvent('pageshow', {persisted: true}));
          return new Promise(requestAnimationFrame);
        }""")

    field.fill("먼저 저장한 문장")
    # 읽기는 되지만 새 문장을 쓰는 한 번만 저장 공간이 부족하다.
    page.evaluate("""() => {
      const setItem = Storage.prototype.setItem;
      Storage.prototype.setItem = function (key, value) {
        if (this === sessionStorage && key === 'font-kku:world-text') {
          Storage.prototype.setItem = setItem;
          throw new DOMException('full', 'QuotaExceededError');
        }
        return setItem.call(this, key, value);
      };
    }""")
    field.fill("저장하지 못한 문장")
    expect(warning).to_be_visible()
    assert page.evaluate("sessionStorage.getItem('font-kku:world-text')") == "먼저 저장한 문장"
    cached_return()
    expect(field).to_have_value("저장하지 못한 문장")
    expect(preview).to_have_attribute("data-source", "저장하지 못한 문장")
    expect(warning).to_be_visible()

    field.fill("다시 저장한 문장")
    expect(warning).to_be_hidden()
    assert page.evaluate("sessionStorage.getItem('font-kku:world-text')") == "다시 저장한 문장"
    page.evaluate("sessionStorage.setItem('font-kku:world-text', '다른 화면의 새 문장')")
    cached_return()
    expect(field).to_have_value("다른 화면의 새 문장")
    expect(preview).to_have_attribute("data-source", "다른 화면의 새 문장")


@pytest.mark.parametrize("engine", ["browser", "webkit", "firefox"])
def test_paired_samples_and_copy(request, server_url, engine):
    page = request.getfixturevalue(engine).new_page(viewport={"width": 320, "height": 720}, reduced_motion="reduce")
    try:
        clipboard(page)
        page.goto(server_url.replace("index.html", "fonts.html?font=geumbak"))
        runtime = page.evaluate("FontKkuSite.RUNTIME")
        page.fill("[data-picks-text]", PHRASE)
        page.click("[data-picks-preset=pair]")
        hosts = page.locator(".fp-stage > .font-kku")
        assert ids(page) == ["geumbak", "glitch"]
        assert hosts.evaluate_all("es => es.map(e => e.dataset.source)") == [PHRASE, "꽃길 산책", "엄마 마음"] * 2
        expect(page.locator(".fp-use").first).to_contain_text("바탕 글꼴 포스터 세벌 · 원래 꾸밈 금박")
        page.select_option("[data-picks-look]", "inju")
        assert page.locator(".fp-stage").evaluate_all("es => es.map(e => e.dataset.tone)") == ["paper"] * 2
        colors = "es => [...new Set(es.map(e => getComputedStyle(e).color))]"
        assert page.locator(".fp-stage [part~=jamo]").evaluate_all(colors) == ["rgb(196, 30, 40)"]
        page.select_option("[data-picks-look]", "")
        assert page.locator(".fp-stage").evaluate_all("es => es.map(e => e.dataset.tone)") == ["dark"] * 2
        assert not page.locator(".fp-stage .kku-look-inju").count()
        page.locator(".fp-sheet-head select").last.select_option("geumbak")
        assert ids(page) == ["glitch", "geumbak"]
        assert urlsplit(page.url).query == "font=geumbak"
        page.click("[data-picks-recommend]")
        expect(page.locator("[data-picks-size]")).to_have_value("64")
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
        if page.locator("[data-picks-duo] option[value='bareun,gothic']").count():
            for option, px in [("bareun,gothic", 20), ("munjang,chaekgalpi", 24), ("madang,golmok", 64)]:
                page.select_option("[data-picks-duo]", option)
                page.click("[data-picks-recommend]")
                assert hosts.evaluate_all("es => es.map(e => e.dataset.size)") == [str(px)] * 6
                assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
        page.select_option("[data-picks-duo]", "riso,saekdong")
        page.select_option("[data-picks-look]", "inju")
        page.fill("[data-picks-text]", PHRASE + "봄" * 42)
        expect(hosts.first).to_have_attribute("data-source", (PHRASE + "봄" * 42)[:40])
        expect(hosts.nth(1)).to_have_attribute("data-source", "꽃길 산책")
        page.click("[data-picks-copy]")
        code = page.evaluate("window.copied")
        assert code.startswith('<meta charset="utf-8">')
        assert 'data-addons="looks"' in code and 'class="kku-look-inju"' in code
        assert "꽃길 산책" not in code and "엄마 마음" not in code
        assert urlsplit(page.url).query == "font=riso"
        copy = load_copy(page, server_url, code, runtime)
        expect(copy).to_have_attribute("data-source", PHRASE + "봄" * 42)
        expect(copy).to_have_attribute("data-fy-font", "riso")
        assert copy.locator("[part~=jamo]").evaluate_all(colors) == ["rgb(196, 30, 40)"]
    finally:
        page.close()


@pytest.mark.parametrize(("width", "initial"), [(360, 4), (1280, 8)])
def test_long_list_keeps_selection_focus_print_and_latest_input(page, server_url, width, initial):
    page.set_viewport_size({"width": width, "height": 800})
    page.goto(server_url.replace("index.html", "fonts.html?font=blueprint"))
    counts = page.evaluate("""() => {
      const el = name => document.querySelector("[data-picks-" + name + "]");
      const all = () => document.querySelector("[data-picks-preset=all]").click();
      all();
      const first = el("list").querySelectorAll(".fp-wait").length;
      const ids = Array.from(el("list").querySelectorAll(".fp-stage > [data-source]"), h => h.dataset.font);
      const order = Array.from(el("list").children, child => child.dataset.pickId);
      const chosen = el("list").querySelector(".is-picked [data-source]")?.dataset.font;
      const radio = el("list").querySelector(".fp-wait").closest("label").querySelector("input");
      radio.focus();
      const ready = !!radio.closest("label").querySelector("[data-source]");
      el("text").value = "마지막 원문";
      el("text").dispatchEvent(new Event("input"));
      dispatchEvent(new Event("beforeprint"));
      const matches = [...el("list").querySelectorAll(".fp-stage > span")].every(h => h.dataset.source === "마지막 원문");
      all();
      el("search").value = "jikgyeol";
      el("search").dispatchEvent(new Event("input"));
      return {first, chosen, ready, matches, ids, order};
    }""")
    assert counts["first"] > 0 and counts["chosen"] == "blueprint"
    assert counts["ids"] == list(dict.fromkeys([*counts["order"][:initial], "blueprint"]))
    assert counts["ready"] and counts["matches"]
    assert ids(page) == ["jikgyeol"]
    page.click("[data-picks-clear]")
    expect(page.locator(".fp-wait")).to_have_count(0)
    assert page.locator(".fp-stage > span").evaluate_all("es => es.every(h => h.dataset.source === '마지막 원문')")


@pytest.mark.parametrize("engine", ["browser", "webkit", "firefox"])
def test_comparison_browser_back_consistency(request, server_url, engine):
    page = request.getfixturevalue(engine).new_page(viewport={"width": 360, "height": 800})
    try:
        clipboard(page)
        page.goto(server_url.replace("index.html", "fonts.html?font=sebul"))
        page.fill("[data-picks-text]", PHRASE)
        page.click("[data-picks-preset=pair]")
        page.select_option("[data-picks-duo]", "geumbak,glitch")
        page.select_option("[data-picks-look]", "inju")
        page.locator("[data-picks-size]").press("End")
        page.check("[data-pick-id=glitch] input")
        assert urlsplit(page.url).query == "font=glitch"
        page.goto(server_url.replace("index.html", "examples/weekly-menu.html"))
        page.go_back()
        expect(page.locator("[data-pick-id=glitch] input")).to_be_checked()
        assert ids(page) == ["geumbak", "glitch"]
        expect(page.locator("[data-picks-look]")).to_have_value("inju")
        expect(page.locator("[data-picks-size]")).to_have_value("112")
        expect(page.locator("[data-picks-output]")).to_have_text("112px")
        host = page.locator(".is-picked .fp-stage > .font-kku").first
        expect(host).to_have_attribute("data-size", "112")
        expect(host).to_have_attribute("data-source", PHRASE)
        page.click("[data-picks-copy]")
        code = page.evaluate("window.copied")
        assert 'font="glitch"' in code and 'size="112"' in code and 'class="kku-look-inju"' in code
    finally:
        page.close()


def test_comparison_restored_when_entering_from_a_section(page, server_url):
    # 갤러리에서 세벌식의 짜임을 보러 오면 #layout에서 시작한다.
    page.goto(server_url.replace("index.html", "fonts.html#layout"))
    page.click("[data-picks-preset=pair]")
    page.select_option("[data-picks-duo]", "geumbak,glitch")
    page.select_option("[data-picks-look]", "inju")
    page.locator("[data-picks-size]").press("End")
    page.check("[data-pick-id=glitch] input")
    assert urlsplit(page.url).fragment == "layout"
    assert urlsplit(page.url).query == "font=glitch"
    # 뒤로 간 페이지를 브라우저가 통째로 보관하지 않고 다시 만드는 경로도 확인한다.
    page.goto(server_url.replace("index.html", "examples/weekly-menu.html"))
    page.go_back()
    page.reload()
    expect(page.locator("[data-picks-preset=pair]")).to_have_attribute("aria-pressed", "true")
    assert ids(page) == ["geumbak", "glitch"]
    expect(page.locator("[data-pick-id=glitch] input")).to_be_checked()
    expect(page.locator("[data-picks-look]")).to_have_value("inju")
    expect(page.locator("[data-picks-size]")).to_have_value("112")


def test_all_fonts_load_for_print_without_scrolling(page, server_url):
    page.set_viewport_size({"width": 360, "height": 740})
    page.goto(server_url.replace("index.html", "fonts.html"))
    page.click("[data-picks-preset=all]")
    ready = """() => [...document.querySelectorAll('.fp-stage > span')]
      .every(h => h.dataset.source && FontKku.fontInfo(h)?.loaded)"""
    page.wait_for_function(ready, timeout=12000)
    assert page.locator(".fp-stage").last.evaluate("e => e.getBoundingClientRect().top > innerHeight")
    page.emulate_media(media="print")
    assert page.evaluate(ready)
    assert len(ids(page)) == 1 + page.evaluate("Object.keys(FontKkuThemes.fonts).length") + len(SHORTCUTS)


def test_shortcut_below_the_fold_opens_without_scroll(page, server_url):
    # 화면이 작고 맨 아래에 있는 견본도 주소로 고르면 즉시 들어와야 한다.
    page.set_viewport_size({"width": 335, "height": 410})
    page.goto(server_url.replace("index.html", "fonts.html?font=blueprint"))
    assert ids(page) == SHORTCUTS
    current = page.locator(".is-picked .fp-stage > .font-kku")
    expect(current).to_have_attribute("data-fy-face", "device", timeout=15000)
    assert current.evaluate("h => FontKku.fontInfo(h)?.loaded")
    assert current.evaluate("h => h.getBoundingClientRect().top > innerHeight")
    assert current.get_attribute("data-fy-font") == "blueprint"
    assert page.evaluate("window.scrollY") == 0


def test_intro_studio_and_copy(page, server_url):
    clipboard(page)
    page.goto(server_url.replace("index.html", "about.html"))
    page.fill("#maker-line", PHRASE)
    page.click("[data-maker-compare]")
    expect(page.locator("[data-picks-text]")).to_have_value(PHRASE)
    address = page.url.split("?")[0]
    assert address.endswith("fonts.html") and urlsplit(page.url).query == "font=auto"
    runtime = page.evaluate("FontKkuSite.RUNTIME")
    new = page.evaluate("FontKkuThemes.lineup?.groups.new || []")
    for font in ["auto", "sebul", "jikgyeol", "neon", "chalk", *MAKING, *new]:
        if font != "auto":
            page.goto(address + "?font=" + font)
        selected = page.locator(".is-picked .fp-stage > .font-kku")
        expect(selected).to_have_attribute("data-font", font)
        page.wait_for_function("() => FontKku.fontInfo(document.querySelector('.is-picked .fp-stage > .font-kku'))?.loaded")
        expected = [font if font != "auto" else "sebul",
                    {"auto": "sebul-cases-v1", "jikgyeol": "sebul-fixed-v1"}.get(font),
                    "device" if font == "neon" else "element" if font in ("auto", "sebul", "jikgyeol") else "sprite",
                    PHRASE]
        assert selected.evaluate(RENDER) == expected
        page.click("[data-picks-copy]")
        code = page.evaluate("window.copied")
        assert f'data-fonts="{expected[0]}"' in code and f'font="{font}"' in code
        if font == "chalk":
            assert page.evaluate("FontKkuThemes.tones.board.background") in code
        page.click("[data-picks-studio]")
        frame = studio_content(page)
        assert parse_qs(urlsplit(page.url).query) == {"page": ["sheet" if font in MAKING else "edit"], "font": [font]}
        assert frame.locator("[data-studio-preview-root] [data-studio-host]").evaluate(RENDER) == expected
        local = "@0.1.7/" in runtime and font in new
        assert load_copy(page, server_url, code, runtime, local=local).evaluate(RENDER) == expected
        # 같은 탭에서 다음 글꼴로 넘어가기 전에 이전 작업실과 SVG 문서를 수거할 기회를 준다.
        # 저장 상태와 이동 기록은 유지하고, 실제 수거 여부를 통과 조건으로 쓰지 않는다.
        page.request_gc()


def test_texture_and_monochrome_copy(page, server_url):
    clipboard(page)
    page.goto(server_url.replace("index.html", "fonts.html"))
    page.click("[data-picks-preset='texture']")
    assert ids(page) == TEXTURE
    assert page.locator(".fp-stage").evaluate_all(
        "stages => stages.every(s => s.dataset.tone === FontKkuThemes.fonts[s.closest('article').dataset.pickId].tone)"
    )
    page.locator("[data-pick-id='crayon'] .fp-label").click()
    colors = "nodes => [...new Set(nodes.map(n => getComputedStyle(n).color))]"
    expect(page.locator(".is-picked .font-kku")).to_have_attribute("data-fy-sprite-paint", "mask")
    assert len(page.locator(".is-picked [part~='jamo']").evaluate_all(colors)) > 1
    page.check("[data-picks-mono]")
    assert page.locator(".fp-stage [part~='jamo']").evaluate_all(colors) == ["rgb(29, 27, 38)"]
    page.click("[data-picks-copy]")
    host = load_copy(page, server_url, page.evaluate("window.copied"), page.evaluate("FontKkuSite.RUNTIME"))
    assert host.get_attribute("font") == "crayon"
    assert host.locator("[part~='jamo']").evaluate_all(colors) == ["rgb(29, 27, 38)"]


def test_direct_shortcuts_and_theme_toggle(page, server_url):
    clipboard(page)
    url = server_url.replace("index.html", "fonts.html")
    page.goto(url + "#neon")
    for font in SHORTCUTS:
        page.goto(url + "#" + font)
        card = page.locator(f"[data-theme-card='{font}']")
        expect(card).to_be_visible()
        host = card.locator("font-kku")
        expect(host).to_have_attribute("font", font)
        expect(host).to_have_attribute("data-fy-face", "device")
        badge = card.locator(".ft-badges [data-axis=font] dd")
        expect(badge).to_have_text("기기 글꼴")
        expect(page.locator(".is-picked")).to_have_attribute("data-pick-id", font)
        card.locator("[data-theme-copy-short]").click()
        assert f'font="{font}"' in page.evaluate("window.copied")
        card.locator("[data-theme-original]").click()
        expect(host).to_have_attribute("data-fy-face", "element")
        expect(host).to_have_class("kku-look-" + font)
        expect(badge).to_have_text(page.evaluate("id => FontKkuThemes.fonts[FontKkuThemes.recipes[id].font].name", font))
        assert page.url.endswith("#theme-" + font)
        card.locator("[data-theme-copy]").click()
        assert "kku-look-" + font in page.evaluate("window.copied")


def test_old_composer_and_customizer_links(page, server_url):
    url = server_url.replace("index.html", "fonts.html")
    for alias, font in [("", "auto"), ("default", "sebul"), ("classic", "sebul"), ("gothic2", "gothic")]:
        page.goto(url + "#compose=look=neon" + ("&font=" + alias if alias else ""))
        expect(page.locator("[data-compose-host]")).to_have_attribute("font", font)
        expect(page.locator(f"[data-compose] [name=font][value='{font}']")).to_be_checked()
    for alias, font in [("", None), ("auto", None), ("classic", "sebul"), ("neon", "neon"), ("blueprint", "blueprint")]:
        state = {"f": alias, "n": "kku-my-old", "t": "그때의 내 글씨" if alias != "auto" else "봄" * 39 + "🌱"}
        encoded = base64.urlsafe_b64encode(json.dumps(state).encode()).decode().rstrip("=")
        # 앞 창의 지연된 close 이벤트가 다음 주소를 지우거나 다시 열린 창의 스타일을 걷어 내면 안 된다.
        page.evaluate("""hash => { FontKkuCustomizer.close(); location.hash = hash; }""", "#kku=" + encoded)
        host = page.locator("[data-kku-live]")
        expect(host).to_be_visible()
        expect(host).to_have_attribute("data-source", state["t"])
        expect(host).to_have_class(state["n"])
        assert host.get_attribute("font") == font
        if font in SHORTCUTS:
            expect(host).to_have_attribute("data-fy-face", "device")
        expect(page.locator("[data-kku-studio]")).to_have_attribute("href", "./font-studio.html?font=" + (font or "auto"))
        assert page.evaluate("location.hash.startsWith('#kku=') && document.documentElement.classList.contains('kku-open')")
    page.evaluate("FontKkuCustomizer.close()")
    page.wait_for_function("() => !location.hash.startsWith('#kku=')")


def test_old_download_family_name(page, server_url):
    page.goto(server_url.replace("index.html", "fonts.html"))
    # 패키지는 그대로 두고, 글꼴 제작기에 넘기는 이름까지만 확인한다.
    page.evaluate("""() => {
      window.FontKkuExport = { exportFont(options) {
        window.received = [options.font, options.familyName];
        return Promise.reject(new Error("test"));
      }};
    }""")
    for font, old_name in [("chalk", "분필"), ("butgeul", "붓"), ("sprite-example", "그림 자소 견본")]:
        row = page.locator(f"[data-font-row='{font}']")
        expect(row.locator("h3")).to_contain_text(page.evaluate("font => FontKkuThemes.fonts[font].name", font))
        row.locator("[data-download-font]").click()
        assert page.evaluate("window.received") == [font, "폰꾸 " + old_name]


def test_alias_bookmarks_focus_the_correct_row(page, server_url):
    url = server_url.replace("index.html", "fonts.html")
    for old_id, selected, anchor in [("classic", "sebul", "sebul"), ("gothic2", "gothic", "gothic"),
                                     ("auto", "auto", "sebeolsik"), ("sebeolsik", "auto", "sebeolsik")]:
        page.goto(url + "#" + old_id)
        expect(page.locator(".is-picked")).to_have_attribute("data-pick-id", selected)
        expect(page.locator("#" + anchor)).to_be_in_viewport()


def test_api_and_app_labels(page, server_url):
    page.goto(server_url.replace("index.html", "api-studio.html"))
    select = page.locator("[data-api-form] select[name=font]")
    output = page.locator("[data-api-output]")
    for value in ["", "sebul", "auto", "jikgyeol"]:
        select.select_option(value)
        expect(output).to_have_attribute("data-fy-font", "jikgyeol" if value == "jikgyeol" else "sebul")
        expected = {"": "sebul-cases-v1", "auto": "sebul-cases-v1", "jikgyeol": "sebul-fixed-v1"}.get(value)
        assert output.get_attribute("data-fy-layout") == expected
    for app in ("sign", "memo"):
        page.goto(server_url.replace("index.html", app + ".html?hangul-font=device"))
        choices = page.locator("[data-font-choices] [data-font]")
        expect(choices).to_have_count(5)
        assert choices.evaluate_all("""buttons => buttons.every(b =>
          b.dataset.font === "handwriting" ? b.textContent === "손글씨" && b.hidden :
          b.textContent === FontKkuThemes.fonts[b.dataset.font].name
        )""")
        more = page.locator("[data-more-fonts]")
        lineup = page.evaluate("FontKkuThemes.lineup?.groups.new || []")
        if lineup:
            expect(more).to_be_visible()
            assert more.evaluate("el => Array.from(el.options).slice(1).map(o => o.value)") == lineup
            assert more.evaluate("""el => Array.from(el.options).slice(1).every(o =>
              o.textContent === FontKkuThemes.fonts[o.value].name
            )""")
        else:
            expect(more).to_be_hidden()


@pytest.mark.parametrize("font,outline", [("auto", 0), ("sebul", 0.02), ("neon", 0.025), ("pilgi", 0)])
def test_customizer_gradient_preserves_only_intended_strokes(page, server_url, font, outline):
    clipboard(page)
    state = dict(f=font, t="꾸과한글", n="kku-gradient", p="gradient", ol=outline, olc="#1464af")
    encoded = base64.urlsafe_b64encode(json.dumps(state).encode()).decode().rstrip("=")
    page.goto(server_url.replace("index.html", "fonts.html") + "#kku=" + encoded)
    host = page.locator("[data-kku-live]")
    expect(host).to_have_attribute("data-source", state["t"])
    css = page.locator("[data-kku-css]").text_content()
    assert css == page.locator("[data-kku-style]").text_content()
    page.locator("[data-kku-action=css]").click()
    assert page.evaluate("window.copied") == css
    page.locator("[data-kku-action=html]").click()
    code = page.evaluate("window.copied")
    assert css.strip() in code.replace("\n    ", "\n")
    if font == "pilgi":
        assert "--fy-sprite-fill: linear-gradient" in css
        assert "-webkit-text-stroke-color" not in css
        return
    expect(host).to_have_attribute("data-fy-face", "device")
    assert "background-clip: text" in css
    strokes = "nodes => nodes.map(n => getComputedStyle(n).webkitTextStrokeColor)"
    colors = host.locator("[part~=jamo]").evaluate_all(strokes)
    copy = load_copy(page, server_url, code, page.evaluate("FontKkuSite.RUNTIME"))
    expect(copy).to_have_attribute("data-source", state["t"])
    assert copy.locator("[part~=jamo]").evaluate_all(strokes) == colors
    if font == "neon":
        assert "--fy-stroke: 0.025em" in css
        assert "-webkit-text-stroke-color" not in css
        assert colors and "rgba(0, 0, 0, 0)" not in colors
    else:
        assert set(colors) == ({"rgb(20, 100, 175)"} if outline else {"rgba(0, 0, 0, 0)"})
