"""사용자가 입력한 글과 실제 화면이 자료를 옮긴 뒤에도 남는지 검사한다."""

import re
from time import sleep
from unicodedata import normalize
from urllib.parse import urljoin

import pytest
from playwright.sync_api import expect

from test_site_creative import copied, link
from test_site_reusable import fits, intercept_package


@pytest.fixture(params=["browser", "webkit", "firefox"])
def engine_page(request):
    browser = request.getfixturevalue(request.param)
    page = browser.new_page(viewport={"width": 320, "height": 800}, reduced_motion="reduce", locale="ko-KR")
    errors = []
    page.on("pageerror", lambda err: errors.append(str(err)))
    yield page
    page.close()
    assert not errors


def test_start_selected_area_then_add_tags(engine_page, server_url):
    """설명서 안 예제를 프레임워크 없이 ESM으로 실행한다. 등록 전·후를 같은 루트로 비교한다."""
    page = engine_page
    page.goto(urljoin(server_url, "docs.html"))
    snippet = page.locator("#c-config").text_content().replace("@tty.link/font-kku", "./lib/font-kku.mjs")
    url = urljoin(server_url, "poster.html")
    html = """<!doctype html><html lang="ko"><meta charset="utf-8">
        <link rel="stylesheet" href="./lib/font-kku.css">
        <link rel="stylesheet" href="./lib/profiles/sebul.css">
        <div id="poster"><font-kku>가</font-kku><b class="font-kku">나</b></div>
        <div id="next"><font-kku>다</font-kku><b class="font-kku">라</b></div>"""
    page.route(url, lambda route: route.fulfill(content_type="text/html", body=html))
    page.goto(url)
    page.evaluate("async () => {" + snippet + "}")
    managed = '() => Array.from(document.querySelectorAll("font-kku, .font-kku"), el => el.dataset.source || "")'
    assert page.evaluate(managed) == ["가", "나", "", ""]
    append = """id => document.getElementById(id).insertAdjacentHTML(
        "beforeend", '<font-kku>마</font-kku><b class="font-kku">바</b>')"""
    page.evaluate(append, "poster")
    assert page.evaluate(managed) == ["가", "나", "", "", "", ""]
    page.evaluate("FontKku.upgradeAll(document.querySelector('#poster'))")
    assert page.evaluate(managed) == ["가", "나", "마", "바", "", ""]
    page.evaluate("FontKku.bootstrap(document.querySelector('#poster'))")
    page.evaluate(append, "next")
    assert page.evaluate(managed) == ["가", "나", "마", "바", "다", "", "마", ""]


def test_syllables_and_clusters_survive_edit(engine_page, server_url):
    page = engine_page
    word = normalize("NFD", "한글값")
    page.goto(urljoin(server_url, "examples/hangul-class.html"))
    page.fill("#word-input", "한글값")
    parts = page.locator("#word-parts li")
    original = parts.all_text_contents()
    assert len(original) == 3 and "ㅄ" in original[-1]
    page.fill("#word-input", "")
    page.keyboard.insert_text(word)
    expect(page.locator("#word-input")).to_have_value(word)
    assert parts.all_text_contents() == original
    page.goto(urljoin(server_url, "examples/dev-meetup-poster.html"))
    # 조합 중인 두 번째 글자까지 임의로 끊지 않고, 조합이 끝났을 때 첫 글자를 보존한다.
    field = page.locator("#glyph-input")
    value = normalize("NFD", "값하")
    field.evaluate("""(el, value) => {
      el.dispatchEvent(new CompositionEvent("compositionstart"));
      el.value = value;
      el.dispatchEvent(new InputEvent("input", { isComposing:true }));
    }""", value)
    expect(field).to_have_value(value)
    field.evaluate('el => el.dispatchEvent(new CompositionEvent("compositionend"))')
    expect(field).to_have_value(normalize("NFD", "값"))
    expect(page.locator("#glyph")).to_have_attribute("data-source", "값")
    page.goto(urljoin(server_url, "examples/picture-diary.html"))
    text = word + " 👩‍🚀 e\u0301"
    page.fill("#text-input", text)
    expect(page.locator("#diary-sr")).to_have_text(text)
    expect(page.locator("#count")).to_contain_text("7 / 96자")
    chars = """() => [...document.querySelectorAll('#manuscript .font-kku')].map(el=>el.dataset.source).filter(Boolean)"""
    assert page.evaluate(chars) == ["한", "글", "값", "👩‍🚀", "é"]
    # 열 수가 바뀌어도 같은 글을 그리며 원고지의 크기 관찰이 다시 레이아웃을 바꾸지 않아야 한다.
    for width, total in [(610, 108), (320, 110)]:
        page.set_viewport_size({"width": width, "height": 800})
        expect(page.locator("#manuscript .cell")).to_have_count(total)
        assert page.evaluate(chars) == ["한", "글", "값", "👩‍🚀", "é"]
        expect(page.locator("#text-input")).to_have_value(text)
        fits(page)
    last = normalize("NFD", "값")
    page.fill("#text-input", "\n"*95 + last + "끝")
    expect(page.locator("#text-input")).to_have_value("\n"*95 + last)
    expect(page.locator("#count")).to_contain_text("96 / 96자")
    assert page.evaluate(chars) == ["값"]
    assert page.locator("#manuscript .cell").count() >= 960
    # 화면 열 칸으로 열 줄인 문장은 종이 열두 칸으로도 열 줄이다. 아홉 줄이 넘으면 미리 알려 준다.
    lines = "\n".join(["별"] * 10)
    page.fill("#text-input", lines)
    expect(page.locator("#count")).to_contain_text("장수를 확인")
    page.evaluate("window.dispatchEvent(new Event('beforeprint'))")
    expect(page.locator("#manuscript .cell")).to_have_count(120)
    assert page.evaluate(chars) == ["별"] * 10
    page.evaluate("window.dispatchEvent(new Event('afterprint'))")
    expect(page.locator("#manuscript .cell")).to_have_count(110)
    expect(page.locator("#text-input")).to_have_value(lines)
    page.fill("#text-input", "글")
    expect(page.locator("#count")).not_to_contain_text("장수를 확인")
    assert page.locator("#manuscript .cell").count() <= 110
    fits(page)


def test_home_and_title_same_letter_budget(engine_page, server_url):
    page = engine_page
    page.goto(server_url + "#world=factory")
    field = page.locator(".wh-input input")
    page.locator('[data-role="tail"]').click()
    phrase = normalize("NFD", "봄" * 79) + "👩‍🚀"
    field.fill(phrase + "숲")
    page.locator("[data-move-to-title]").click()
    expect(page.locator(".pk-reason")).to_contain_text("80자")
    expect(field).to_have_value(phrase + "숲")
    field.fill(phrase)
    page.locator("[data-move-to-title]").click()
    title = page.locator("#cr-text")
    expect(title).to_have_value(phrase)
    expect(page.locator("#title-count")).to_have_text("받침 79곳에 적용")
    title.focus()
    title.evaluate("el => el.setSelectionRange(3,3)")
    page.keyboard.insert_text("긴 글")
    expect(title).to_have_value(phrase)
    assert copied(page, "title-plain") == phrase
    shared = link(page, "r1")
    page.goto(urljoin(server_url, "about.html"))
    page.goto(shared)
    expect(title).to_have_value(phrase)
    expect(page.locator("#title-count")).to_have_text("받침 79곳에 적용")


def test_repeat_same_paste_uses_my_rule_instead_of_example(engine_page, server_url):
    page = engine_page
    page.goto(server_url + "#world=factory")
    phrase = normalize("NFD", "봄" * 27)
    field = page.locator(".wh-input input")
    field.fill(phrase)
    page.reload()
    expect(field).to_have_value(phrase)
    field.select_text()
    page.keyboard.insert_text(phrase)
    page.locator('[data-role="tail"]').click()
    expect(page.locator(".pk-reason")).to_contain_text("받침 ㅁ 10곳")
    page.click("[data-move-to-title]")
    expect(page.locator("#cr-text")).to_have_value(phrase)
    expect(page.locator("#title-count")).to_have_text("받침 27곳에 적용")


def test_no_glyph_clips_and_reduce_does_not_create_transitions(engine_page, server_url):
    page = engine_page
    page.add_init_script("""window.transitions = [];
      document.addEventListener("transitionrun", event => {
        if (event.target.closest?.("font-kku,.font-kku")) transitions.push(event.propertyName);
      }, true);""")
    page.goto(urljoin(server_url, "basic-text.html"))
    page.wait_for_function('() => document.querySelector("[part~=glyph]") && !document.querySelector("style[data-font-kku-loader]")')
    page.evaluate('() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))')
    assert page.evaluate("transitions.filter(name=>name!=='--fy-sprite-url').length") == 0
    for path, box, widths, total in (
        ("layout-modes", ".demo-poster", (320, 360, 390, 430, 480, 540, 768, 1280), 18),
        ("about", "#make-shape .k-tile-stage--row", (320, 360, 390), 6),
    ):
        page.goto(urljoin(server_url, path + ".html"))
        for width in widths:
            page.set_viewport_size({"width": width, "height": 800})
            visible = page.locator(box).evaluate_all("""frames => frames.flatMap(frame => {
              const outer = frame.getBoundingClientRect();
              return [...frame.querySelectorAll('[part~="glyph"]')].filter(g=>/[가-힣]/.test(g.dataset.source))
                .map(g => {
                  const r = g.getBoundingClientRect();
                  return r.width > 0 && r.left >= outer.left-1 && r.right <= outer.right+1 &&
                    r.top >= outer.top-1 && r.bottom <= outer.bottom+1;
                });
            })""")
            assert len(visible) == total and all(visible), (path, width, visible)
    page.set_viewport_size({"width": 320, "height": 800})
    page.goto(urljoin(server_url, "create.html"))
    page.locator("details:has([data-like-template]) summary").click()
    select = page.locator("[data-like-template]")
    expect(select).to_be_visible()
    assert select.evaluate("e => e.getBoundingClientRect().right <= innerWidth && e.scrollWidth<=e.clientWidth+1")
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    page.goto(urljoin(server_url, "examples/craft-class.html"))
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")


def test_rpg_focus_and_motion_change(engine_page, server_url):
    page = engine_page
    page.emulate_media(reduced_motion="no-preference")
    page.goto(urljoin(server_url, "examples/rpg-dialogue.html"))
    expect(page.get_by_role("heading", level=1)).to_have_accessible_name("별빛마을 · 촌장 할머니와의 대화")
    expect(page.locator("[data-line] [part~=glyph]").first).to_be_visible()
    page.emulate_media(reduced_motion="reduce")
    expect(page.locator("[data-motion]")).to_be_disabled()
    expect(page.locator("[data-dialog]")).to_have_class(re.compile("is-done"))
    first = page.locator("[data-line]").get_attribute("data-source")
    canvas = page.locator("[data-scene]")
    still = canvas.evaluate("el => el.toDataURL()")
    page.wait_for_timeout(760)
    assert canvas.evaluate("el => el.toDataURL()") == still
    page.click("[data-restart]")
    expect(page.locator("[data-screen]")).to_be_focused()
    page.keyboard.press("Enter")
    expect(page.locator("[data-line]")).not_to_have_attribute("data-source", first)
    page.keyboard.press("Space")
    page.keyboard.press("ArrowDown")
    expect(page.locator("[data-choice]").nth(1)).to_be_focused()
    page.emulate_media(reduced_motion="no-preference")
    expect(page.locator("[data-motion]")).to_be_enabled()
    expect(page.locator("[data-choice]").nth(1)).to_be_focused()
    page.keyboard.press("Enter")
    expect(page.locator("[data-screen]")).to_be_focused()
    page.click("[data-motion]")
    expect(page.locator("[data-dialog]")).to_have_class(re.compile("is-done"))
    expect(page.locator("[data-motion]")).to_have_attribute("aria-pressed", "true")


def assert_menu_visible(page):
    expect(page.locator("style[data-font-kku-loader]")).to_have_count(0)
    for selector in ("h1", "#bread-line"):
        host = page.locator(selector)
        ink = host.locator("[part~=jamo]")
        expect(ink.first).to_be_visible()
        assert ink.evaluate_all("""els => els.every(e => {
            const s = getComputedStyle(e);
            return s.visibility === 'visible' && s.display !== 'none' && Number(s.opacity) > 0;
        })""")
    assert not page.locator("[data-fy-error]").count()


def test_weekly_menu_survives_three_saves(engine_page, server_url, tmp_path):
    page = engine_page
    intercept_package(page)

    def delayed(route):
        sleep(.05)  # 서식 복제 시점에 로더의 가림막을 떼지 못하도록 한다.
        route.fallback()

    page.route("**/*.css", delayed)
    for source in ("direct", "gallery", "remix"):
        if source == "direct":
            page.goto(urljoin(server_url, "examples/weekly-menu.html"))
        else:
            if source == "gallery":
                page.goto(urljoin(server_url, "showcase.html#case-weekly-menu"))
                page.click("#case-weekly-menu [data-view-case]")
                if not page.locator("[data-viewer-details]").is_visible():
                    page.click("[data-viewer-info]")
                button = "[data-template-download]"
            else:
                page.goto(urljoin(server_url, "remix.html#remix=weekly-menu"))
                button = "[data-remix-download]"
            with page.expect_download() as saved:
                page.click(button)
            path = tmp_path / (source + ".html")
            saved.value.save_as(path)
            page.goto(path.as_uri())
        assert_menu_visible(page)
        for i, text in enumerate(("가을밤 크림빵", "달빛 쑥식빵", "보리빵")):
            page.fill("#bread-name", text)
            page.fill("#bread-price", str(4000 + 100*i))
            with page.expect_download() as saved:
                page.click("#save")
            out = tmp_path / f"{source}-{i}.html"
            saved.value.save_as(out)
            assert "<style data-font-kku-loader" not in out.read_text(encoding="utf-8")
            page.goto(out.as_uri())
            assert_menu_visible(page)
            expect(page.locator("#bread-name")).to_have_value(text)
            expect(page.locator("#bread-line")).to_have_attribute("data-source", text)
            expect(page.locator("#price")).to_have_text(f"4,{i}00원")
            if source == "remix":
                expect(page.locator("#bread-line")).to_have_attribute("data-jamo-set", "my-font")


def test_keep_words_without_remixing_and_recover_price(engine_page, server_url):
    page = engine_page
    page.goto(urljoin(server_url, "remix.html#remix=weekly-menu"))
    frame = page.frame_locator("[data-remix-preview]")
    page.check("[data-remix-keep]")
    frame.locator("#bread-name").fill("봄날 쑥식빵")
    frame.locator("#bread-price").fill("4,200")
    expect(page.locator("[data-remix-warning]")).to_contain_text("초안")
    for font in ("chalk", "sebul"):
        page.click(f'[data-remix-font="{font}"]')
        expect(page.locator("[data-remix-keep]")).to_be_enabled()
    expect(page.locator("[data-remix-fonts-note]")).to_contain_text("글만 저장")
    expect(frame.locator("#price")).to_have_text("가격 미정")
    expect(frame.locator("#print")).to_be_disabled()
    expect(frame.locator("#save")).to_be_disabled()
    with page.expect_download() as saved:
        page.click("[data-remix-download]")
    assert saved.value.suggested_filename == "weekly-menu.html"
    draft = saved.value.path().read_text(encoding="utf-8")
    assert "4,200" in draft and "봄날 쑥식빵" in draft
    frame.locator("#bread-price").fill("4200")
    expect(page.locator("[data-remix-warning]")).to_be_hidden()
    expect(frame.locator("#price")).to_have_text("4,200원")
    expect(frame.locator("#print")).to_be_enabled()
    expect(page.locator("[data-remix-copy]")).to_be_enabled()
    page.uncheck("[data-remix-keep]")
    expect(frame.locator("#bread-name")).to_have_value("밤식빵")
    expect(page.locator("[data-remix-download]")).to_be_disabled()


@pytest.mark.parametrize("slug,field,text", [
    ("hangul-class", "#word-input", "밤달사슴친구"),
    ("picture-diary", "#text-input", normalize("NFD", "꿈"*96)),
    ("event-poster", None, None),
])
def test_print_a4_without_trailing_pages(page, server_url, slug, field, text):
    page.goto(urljoin(server_url, "examples/" + slug + ".html"))
    for fill in (False, True) if field else (False,):
        if fill:
            page.fill(field, text)
        pdf = page.pdf(format="A4", margin={side: "10mm" for side in ("top", "bottom", "left", "right")})
        assert len(re.findall(rb"/Type\s*/Page\b", pdf)) == 1, (slug, fill)


def test_diary_title_wraps_without_losing_the_last_letter(engine_page, server_url):
    """띄어쓰기가 없는 열네 글자 제목도 종이 폭에서 휴대폰 폭으로 돌아올 때 잘리지 않는다."""
    page = engine_page
    page.set_viewport_size({"width": 320, "height": 780})
    page.goto(urljoin(server_url, "examples/picture-diary.html"))
    title = page.locator("#title-view")
    for text in ("그림일기로기억하는첫눈오는날", normalize("NFD", "뷁" * 14)):
        page.fill("#title-input", text)
        expect(title.locator('[part="glyph"]')).to_have_count(14)
        for width in (320, 390, 768, 320):
            page.set_viewport_size({"width": width, "height": 780})
            fits(page)
            assert title.evaluate("""el => {
              const bounds = el.parentElement.getBoundingClientRect();
              return [...el.querySelectorAll('[part="glyph"]')].every(glyph => {
                const r = glyph.getBoundingClientRect();
                return r.width > 0 && r.left >= bounds.left && r.right <= bounds.right;
              });
            }""")
        expect(page.locator("#title-input")).to_have_value(text)
        assert normalize("NFC", title.get_attribute("data-source")) == normalize("NFC", text)


def test_diary_prints_a_full_paper_from_a_narrow_screen(page, server_url):
    page.set_viewport_size({"width": 320, "height": 780})
    page.goto(urljoin(server_url, "examples/picture-diary.html"))
    page.fill("#title-input", "한" * 14)
    text = normalize("NFD", "꿈" * 96)
    page.fill("#text-input", text)
    cells = page.locator("#manuscript .cell")
    expect(cells).to_have_count(110)
    pdf = page.pdf(format="A4", margin={side: "10mm" for side in ("top", "bottom", "left", "right")})
    assert len(re.findall(rb"/Type\s*/Page\b", pdf)) == 1
    expect(cells).to_have_count(110)
    expect(page.locator("#text-input")).to_have_value(text)
    expect(page.locator('#manuscript .font-kku[data-source="꿈"]')).to_have_count(96)


def test_new_page_uses_choices_and_keeps_original(engine_page, server_url):
    page = engine_page
    intercept_package(page)
    page.add_init_script("""Object.defineProperty(navigator, 'clipboard',
      {value: {writeText: async text => {window.copied = text;}}});""")
    page.goto(urljoin(server_url, "create.html"))
    original = page.locator("[data-start-code]").text_content()
    title = normalize("NFD", '봄 </title> & "우리" 별')
    page.fill("[data-builder] [name=what]", title)
    page.select_option("[data-builder-fonts]", "chalk")
    for key in ("seed", "assemble", "input"):
        page.check("[data-builder] [name=" + key + "]")
    code = page.locator("[data-ready-html]")
    html = code.text_content()
    assert 'font="chalk"' in html and 'data-addons="motion"' in html
    assert 'animate="assemble"' in html and 'seed="auto" jamo-seeds' in html
    assert '&lt;/title&gt;' in html and '&quot;우리&quot;' in normalize("NFC", html)
    assert page.locator("[data-start-code]").text_content() == original
    page.click("[data-ready-copy]")
    assert page.evaluate("window.copied") == html
    with page.expect_download() as saved:
        page.click("[data-ready-download]")
    assert saved.value.path().read_text(encoding="utf-8") == html
    page.check("[name=font][value=draw]")
    drawn = code.text_content()
    assert 'FontKku.registerJamo("my-font"' in drawn
    if page.locator("[data-builder-fonts] option[value=bareun]").count():
        page.select_option("[data-builder-fonts]", "bareun")
        if page.evaluate("FontKkuSite.CDN.endsWith('@0.1.7/')"):
            expect(page.locator("[data-ready-download]")).to_be_disabled()
            expect(page.locator("[data-ready-note]")).to_contain_text("공개판")
            expect(page.locator("[data-builder-out]")).to_contain_text("bareun")
    for index, source in enumerate([html, drawn]):
        dest = urljoin(server_url, f"test-starter-{index}.html")
        page.route(dest, lambda route: route.fulfill(content_type="text/html; charset=utf-8", body=source))
        page.goto(dest)
        expect(page.locator("#words")).to_have_value(title)
        expect(page.locator("#title")).to_have_attribute("data-fy-font", "sebul" if index else "chalk")
        expect(page.locator("#title [part~=glyph]").first).to_be_visible()
        page.fill("#words", "제목을 바꿨어요")
        expect(page.locator("#title")).to_have_attribute("data-source", "제목을 바꿨어요")
        assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")


def test_same_size_anonymous_swatches_keyboard_and_original(engine_page, server_url):
    page = engine_page
    page.goto(urljoin(server_url, "fonts.html"))
    phrase = "엄마마음가득 마지막 별"
    page.fill("[data-picks-text]", phrase)
    page.click("[data-picks-preset=pair]")
    size = page.locator("[data-picks-size]")
    if page.locator("[data-picks-duo] option[value='bracket,prompt']").count():
        page.select_option("[data-picks-duo]", "bracket,prompt")
        original = size.input_value()
        page.click("[data-picks-larger]")
        expect(size).to_have_value("64")
        page.click("[data-picks-larger]")
        expect(size).to_have_value(original)
    size.press("End")
    expect(size).to_have_value("112")
    page.check("[data-picks-test]")
    page.check("[data-picks-blind]")
    page.check("[data-picks-line]")
    expect(page.locator("[data-picks-duo]")).to_be_hidden()
    expect(page.locator(".fp-anonymous")).to_have_text(["견본 1", "견본 2"])
    expect(page.locator(".fp-choice input").first).to_have_accessible_name("견본 1 선택")
    expect(page.locator(".fp-choice input").last).to_have_accessible_name("견본 2 선택")
    for stage in page.locator(".fp-stage").all():
        assert stage.locator(":scope > .font-kku").evaluate_all("es=>es.map(e=>e.dataset.source)") == [
            phrase, "꽃길 산책", "엄마 마음", "파도 모임"]
        assert stage.evaluate("el => el.scrollWidth > el.clientWidth")
        stage.focus()
        stage.press("ArrowRight")
        expect(stage).to_be_focused()
        page.wait_for_function("e=>e.scrollLeft>0", arg=stage.element_handle(), timeout=3000)
        stage.press("End")
        assert stage.evaluate("""el => {
            const all=el.firstElementChild.querySelectorAll('[part~="glyph"]');
            const end=all[all.length-1].getBoundingClientRect();
            return end.right<=el.getBoundingClientRect().right+1 && end.top===all[0].getBoundingClientRect().top;
        }""")
        stage.press("Home")
        assert stage.evaluate("el=>el.scrollLeft") == 0
    assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
    page.uncheck("[data-picks-blind]")
    expect(page.locator("[data-picks-duo]")).to_be_visible()
    page.fill("[data-picks-search]", "고딕")
    page.fill("[data-picks-search]", "")
    expect(size).to_have_value("112")
    expect(page.locator("[data-picks-text]")).to_have_value(phrase)
    page.uncheck("[data-picks-test]")
    expect(page.locator(".fp-stage > .font-kku")).to_have_count(6)


def test_blog_keyboard_links_keep_the_preview(engine_page, server_url):
    from playwright_smoke import ROOT_DIR

    page = engine_page
    page.goto(urljoin(server_url, "examples/blog-post.html"))
    links = page.locator('a[href^="#"]')
    assert links.count() == 14
    for link in links.all():
        target = link.get_attribute("href")
        assert target != "#"
        dest = page.locator(target)
        expect(dest).to_have_count(1)
        link.press("Enter")
        expect(dest).to_be_focused()
        expect(dest).to_be_in_viewport()
    fits(page)

    # 그림·글꼴을 받기 전에도 차례를 누르면 편집 중인 화면 안에서 이동한다.
    article = (ROOT_DIR / "examples/blog-post.html").read_text(encoding="utf-8")
    article = article.replace("</body>", '<script src="./late.js"></script></body>')
    page.route("**/examples/blog-post.html", lambda r: r.fulfill(body=article, content_type="text/html; charset=utf-8"))
    held = []
    page.route("**/examples/late.js", lambda route: held.append(route), times=1)
    with page.expect_request("**/examples/late.js"):
        page.goto(urljoin(server_url, "remix.html#remix=blog-post"), wait_until="domcontentloaded")
    frame = page.frame_locator("[data-remix-preview]")
    try:
        for name in ("route", "jeonju", "neighbors"):
            frame.locator(f'a[href="#{name}"]').first.press("Enter")
            expect(frame.locator("#" + name)).to_be_focused()
            assert frame.locator("body").evaluate("() => location.href") == "about:srcdoc"
    finally:
        held[0].fulfill(body="", content_type="text/javascript")
    frame.locator('a[href="#morning"]').first.press("Enter")
    expect(frame.locator("#morning")).to_be_focused()
    assert page.url.endswith("#remix=blog-post")


def test_poster_and_attendance_controls(engine_page, server_url):
    page = engine_page
    page.goto(urljoin(server_url, "examples/dev-meetup-poster.html"))
    summary = page.locator("#apply summary")
    info = page.locator("#apply p").last
    expect(info).to_be_hidden()
    summary.press("Enter")
    expect(info).to_be_visible()
    expect(info).to_contain_text("실제 참가 신청은 받지 않습니다")
    fits(page)
    summary.press("Space")
    expect(info).to_be_hidden()

    page.goto(urljoin(server_url, "examples/game-notice.html"))
    button = page.get_by_role("button", name="출석 도장 찍기")
    days = page.locator(".rewards .day")
    labels = days.all_text_contents()
    rewards = page.locator(".rewards b").all_text_contents()
    assert len(rewards) == 7
    result = page.locator("#stamp-result")
    for i, reward in enumerate(rewards, 1):
        button.press("Space" if i % 2 else "Enter")
        expect(result).to_have_text(f"도장 {i} / 7개 · {reward}")
        expect(page.locator("[data-stamped]")).to_have_count(i)
        assert days.nth(i - 1).text_content().startswith("✓ ")
    fits(page)
    page.get_by_role("button", name="처음부터 다시").press("Enter")
    expect(result).to_have_text("도장 0 / 7개")
    expect(page.locator("[data-stamped]")).to_have_count(0)
    assert days.all_text_contents() == labels
    expect(button).to_be_focused()


def test_invitation_copies_the_edited_text_and_keeps_a_manual_selection(engine_page, server_url):
    page = engine_page
    page.add_init_script("""{
      window.copies = [];
      Object.defineProperty(navigator, "clipboard", { value: { writeText: async text => {
        if (window.delay) return new Promise((_, reject) => window.rejectCopy = reject);
        if (window.denied) throw new Error();
        window.copies.push(text);
      }}});
      document.execCommand = () => false;
    }""")
    page.goto(urljoin(server_url, "examples/wedding-invitation.html"))
    address = "비눗방울길 3층 꽃무늬홀"
    set_text = "(el, text) => { el.textContent = text; }"
    page.locator("[data-address]").evaluate(set_text, address)
    copy = page.get_by_role("button", name="주소 복사")
    copy.press("Enter")
    rows = page.locator(".account")
    expect(rows).to_have_count(4)
    expected = [address]
    for i, row in enumerate(rows.all(), 1):
        row.locator("[data-account]").evaluate(set_text, "예시 계좌")
        row.locator("[data-holder]").evaluate(set_text, f"햇살 {i}")
        row.locator("button").click()
        expected.append(f"예시 계좌 햇살 {i}")
    assert page.evaluate("window.copies") == expected

    # 먼저 누른 주소 복사가 늦게 거절돼도 뒤에 고른 줄을 바꾸지 않는다.
    page.evaluate("window.delay = true")
    copy.click()
    page.evaluate("window.delay = false; window.denied = true")
    rows.last.locator("button").press("Enter")
    manual = page.locator("[data-copy-manual]")
    expect(manual).to_have_value(expected[-1])
    page.evaluate("window.rejectCopy()")
    expect(manual).to_have_count(1)
    expect(manual).to_be_focused()
    selected = "el => el.value.slice(el.selectionStart, el.selectionEnd)"
    assert manual.evaluate(selected) == expected[-1]
    fits(page)
    copy.click()
    assert manual.evaluate(selected) == address
    fits(page)
