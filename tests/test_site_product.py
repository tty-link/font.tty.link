"""처음 온 사람의 동선. 홈, 도구 모음과 작업실을 실제 링크로 오가며 결과를 비교한다."""

import re
from urllib.parse import urljoin, urlsplit

import pytest
from PIL import Image
from playwright.sync_api import expect

from playwright_smoke import QUICK_TOOLS, ROOT_DIR, studio_content
from test_site_creative import download
from test_site_font_files import download as ff_download, ink
from test_site_handwriting import draw, open_letter, sample, start
from test_site_writing import fake_clipboard, preserved, result_link, seed


GROUPS = {
    "make": {"handwriting", "device-font", "mix"},
    "write": {"type", "memo", "sign"},
    "share": {"fonts", "title"},
}
TOOLS = set.union(*GROUPS.values())
TOOL_LINKS = TOOLS | set(QUICK_TOOLS) | {"text"}


def test_product_links_have_static_previews_without_user_data():
    # 공유 앱은 자바스크립트를 실행하지 않고 기본 HTML과 정적 그림을 읽을 수 있어야 한다.
    for name in sorted(TOOL_LINKS | {"apps"}):
        html = (ROOT_DIR / f"{name}.html").read_text().split("</head>")[0]
        fields = dict(re.findall(r'<meta property="og:([^"]+)" content="([^"]+)"', html))
        assert fields["title"] == re.search(r"<title>([^<]+)</title>", html)[1]
        assert fields["description"] == re.search(r'<meta name="description" content="([^"]+)"', html)[1]
        assert fields["image"] == f"https://font.tty.link/tool-covers/{name}.png"
        assert fields["image:alt"] and fields["type"] == "website"
        with Image.open(ROOT_DIR / "tool-covers" / f"{name}.png") as image:
            assert image.size == (int(fields["image:width"]), int(fields["image:height"])) == (1200, 630)
            image.verify()


@pytest.mark.parametrize("engine", ["browser", "firefox", "webkit"])
def test_product_directory_deep_links_keyboard_and_copy(request, engine, server_url):
    browser = request.getfixturevalue(engine)
    with browser.new_page(viewport={"width":320, "height":640}) as page:
        fake_clipboard(page)
        page.goto(urljoin(server_url, "apps.html#write"))
        items = page.locator(".dir-item:visible [data-app]")

        def check_set(group, expected):
            expect(page.locator(f'[data-filter="{group}"]')).to_have_attribute("aria-pressed", "true")
            assert set(items.evaluate_all("nodes => nodes.map(n => n.dataset.app)")) == expected
            shortcuts = page.locator(".dir-quick [data-app]:visible")
            assert shortcuts.evaluate_all("items => items.map(a => a.dataset.app)") == QUICK_TOOLS
            assert page.locator("[data-app=text]").is_visible() == (group != "make")
            assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")

        check_set("write", GROUPS["write"])
        for group in ("make", "share", "all"):
            page.locator(f'[data-filter="{group}"]').press("Enter")
            check_set(group, GROUPS.get(group, TOOLS))
        for name in sorted(TOOL_LINKS):
            card = page.locator(f'[data-app="{name}"]').locator("..")
            expected = urljoin(server_url, name + ".html")
            assert card.locator("[data-app]").evaluate("el => el.href") == expected
            card.locator(".dir-share").click()
            assert page.evaluate("window.copiedText") == expected
        page.go_back()
        check_set("share", GROUPS["share"])
        page.locator('[data-app="text"]').press("Enter")
        expect(page.locator("#result")).to_contain_text("작은 음악회")
        page.go_back()
        check_set("share", GROUPS["share"])


@pytest.mark.parametrize("engine", ["browser", "firefox", "webkit"])
def test_rule_copy_fallback_keeps_preset_and_original_separate(request, engine, server_url):
    browser = request.getfixturevalue(engine)
    with browser.new_page(viewport={"width": 320, "height": 740}, reduced_motion="reduce") as page:
        page.add_init_script("""Object.defineProperty(navigator, "clipboard", {configurable:true, value:undefined});""")
        page.goto(server_url)
        original = page.locator(".wh-input input")
        active = page.locator("[data-word-custom]")
        copy = page.locator("[data-copy-rule]")
        manual = page.get_by_role("textbox", name="직접 복사할 원문")
        phrase = "생일 축하 <봄> & 달빛 " * 4
        original.fill(phrase)
        page.locator('[data-word="봄날"]').click()
        copy.click()
        expect(page.locator(".pk-reason")).to_contain_text("직접 복사")
        expect(manual).to_have_value("봄날", timeout=1800)
        assert manual.evaluate("n => n.readOnly && n.selectionStart === 0 && n.selectionEnd === n.value.length")
        expect(original).to_have_value(phrase)
        active.click()
        expect(manual).to_be_hidden()
        page.evaluate("""() => Object.defineProperty(navigator, 'clipboard', {configurable:true,
          value:{writeText:async () => {throw Error("denied");}}})""")
        copy.click()
        expect(manual).to_have_value(phrase)
        assert manual.evaluate("n => n.selectionEnd === n.value.length && n.selectionStart === 0")
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
        # 늦게 온 거절은 다음 화면의 문장과 초점을 바꾸지 않는다.
        page.evaluate("""() => {navigator.clipboard.writeText = () => new Promise((ok,no) => window.rejectCopy=no);}""")
        copy.click()
        page.locator('[data-word="바다"]').click()
        page.evaluate("() => window.rejectCopy(Error('denied'))")
        expect(manual).to_be_hidden()
        expect(page.locator(".pk-reason")).not_to_contain_text("직접 복사")
        expect(original).to_have_value(phrase)
        assert not page.locator("[data-rule-original]").input_value()


def test_product_rule_new_words_original_and_title(page, server_url):
    fake_clipboard(page)
    resources = []
    page.on("request", lambda r: resources.append(urlsplit(r.url).path))
    page.emulate_media(reduced_motion="no-preference")
    page.goto(server_url + "#world=universe")
    expect(page.locator(".wf-canvas")).to_be_in_viewport()
    assert not any(path.endswith(("font-kku-ime.js", "font-kku-export.js", "sprite-system.svg")) for path in resources)
    page.locator(".pk-rule").scroll_into_view_if_needed()
    sample_text = page.locator(".pk-heart .font-kku")
    expect(sample_text).to_have_attribute("data-source", "마음")
    expect(page.locator(".pk-reason")).to_contain_text("2곳")
    expect(page.locator("[data-live-code]")).to_contain_text(':is([data-jamo="ᄆ"], [data-jamo="ᆷ"])')
    page.locator('[data-role="tail"]').click()
    expect(page.locator(".pk-reason")).to_contain_text("1곳")
    expect(page.locator("[data-live-code]")).to_contain_text('[part~="jongseong"][data-jamo="ᆷ"]')
    page.locator('[data-role="move"]').click()
    page.locator(".pk-words button[data-word='봄날']").click()
    expect(page.locator(".pk-reason")).to_contain_text("2곳이 움직여요")
    expect(page.locator("[data-live-code]")).to_contain_text("@media (prefers-reduced-motion: no-preference)")
    assert page.locator(".pk-heart [part~=jongseong]").evaluate_all(
        "nodes => nodes.length === 2 && nodes.every(n => getComputedStyle(n).animationName === 'pk-beat')"
    )
    page.locator(".pk-words button[data-word='바다']").click()
    expect(page.locator(".pk-reason")).to_contain_text("받침이 없어서")
    phrase = "달과 별과 여름 바다를 보러 가요"
    page.locator("[data-go-input]").click()
    expect(page.locator(".wh-input input")).to_be_focused()
    page.locator(".wh-input input").fill(phrase)
    expect(page.locator("[data-word-custom]")).to_have_attribute("aria-pressed", "true")
    expect(page.locator(".pk-reason")).to_contain_text("앞 10자")
    expect(page.locator("[data-live-code]")).to_contain_text(f">{phrase}</font-kku>")
    page.locator("[data-copy-rule]").click()
    assert page.evaluate("copiedText") == phrase
    page.locator("[data-move-to-title]").click()
    expect(page.locator("#cr-text")).to_have_value(phrase)
    assert re.fullmatch("from=[0-9a-f]{24}", urlsplit(page.url).fragment)
    expect(page.locator("#title-host")).to_have_attribute("data-source", phrase)
    expect(page.locator("#title-motion")).to_have_value("beat")
    expect(page.locator("#title-host [part~=jongseong]").first).to_have_css("animation-iteration-count", "5")
    page.locator("#title-host").evaluate("host => host.getAnimations({subtree:true}).forEach(item => item.finish())")
    expect(page.locator("#title-pause")).to_have_text("다시 재생")
    page.locator("#title-pause").click()
    expect(page.locator("#title-motion-status")).to_have_text("재생 중")


def test_rule_pages_and_title_keep_the_selected_role(page, server_url):
    page.set_viewport_size({"width": 360, "height": 800})
    page.emulate_media(reduced_motion="reduce")
    page.goto(server_url + "#world=factory")
    field = page.locator(".wh-input input")
    phrase = "바다" * 5 + "마음"
    field.fill(phrase)
    page.locator('[data-role="tail"]').click()
    expect(page.locator(".pk-reason")).to_contain_text("앞 10자에는 받침 ㅁ이 없어요")
    expand = page.locator("[data-rule-expand]")
    expand.press("Enter")
    expect(expand).to_have_attribute("aria-expanded", "true")
    expect(page.locator(".pk-heart .font-kku")).to_have_attribute("data-source", phrase)
    expect(page.locator(".pk-reason")).to_contain_text("받침 ㅁ 1곳")
    # 한글 자모와 이모지의 경계를 지키며 한 번에 40자까지만 그린다.
    phrase = "바" * 39 + "👩‍👩‍👧" + "봄날" * 20
    field.fill(phrase)
    expand.click()
    page.locator("[data-rule-next]").press("Enter")
    expect(page.locator(".pk-heart .font-kku")).to_have_attribute("data-source", "봄날" * 20)
    expect(page.locator("[data-rule-prev]")).to_be_focused()
    expect(page.locator("[data-live-code]")).to_contain_text(phrase)
    # 한도는 80글자다. 가족 이모지가 든 원문 80글자는 보존하고 81글자는 자르지 않는다.
    field.fill(phrase + "숲")
    page.locator("[data-move-to-title]").click()
    expect(page.locator(".pk-reason")).to_contain_text("80자")
    expect(field).to_have_value(phrase + "숲")
    field.fill(phrase)
    page.locator("[data-move-to-title]").click()
    expect(page.locator("#cr-text")).to_have_value(phrase)
    expect(page.locator("#title-count")).to_have_text("받침 20곳에 적용")
    page.locator("#cr-text").fill("봄날")
    expect(page.locator("#title-when")).to_have_value("only")
    expect(page.locator("#title-letter")).to_have_value("ㅁ")
    expect(page.locator("#title-count")).to_have_text("받침 1곳에 적용")
    expect(page.locator("#title-motion")).to_have_value("still")
    page.locator("#cr-text").fill("바다")
    expect(page.locator("#title-count")).to_contain_text("없어요")
    page.goto(server_url + "#world=universe")
    page.locator('[data-word="마음"]').click()
    page.locator('[data-role="all"]').click()
    page.locator("[data-move-to-title]").click()
    expect(page.locator("#title-count")).to_contain_text("2곳")
    both = page.locator('#title-host [data-sprite-jamo="ㅁ"]')
    expect(both).to_have_count(2)
    assert both.evaluate_all("parts => parts.every(p => getComputedStyle(p).color === 'rgb(189, 49, 29)')")
    page.goto(urljoin(server_url, "title.html"))
    expect(page.locator("#title-when")).to_have_value("all")
    expect(page.locator("#title-motion")).to_have_value("hop")


def test_webkit_home_copy_is_a_utf8_document(webkit, server_url):
    """사용자가 복사한 글을 그대로 파일로 저장하면 인코딩을 알려 주는 HTTP 헤더가 없다."""
    with webkit.new_page(reduced_motion="reduce") as page, webkit.new_page() as blank:
        fake_clipboard(page)
        page.goto(server_url + "#world=factory")
        page.locator(".wh-input input").fill("마음 <봄>")
        page.click('[data-role="tail"]')
        runtime = page.evaluate("FontKkuSite.RUNTIME")
        html = []
        for selector in ("[data-copy-live-code]", ".wh-code"):
            page.click(selector)
            html.append(page.evaluate("copiedText"))
        page.goto(urljoin(server_url, "about.html"))
        page.wait_for_function("document.querySelector('[data-web-code]').textContent.includes('registerJamo')")
        html.append(page.locator("[data-web-code]").text_content())
        for i, snippet in enumerate(html):
            assert runtime in snippet
            url = urljoin(server_url, f"plain-{i}.html")
            document = snippet.replace(runtime, urljoin(server_url, "lib/font-kku.js"))
            blank.route(url, lambda route: route.fulfill(body=document.encode(), content_type="text/html"))
            blank.goto(url)
            assert blank.evaluate("document.characterSet") == "UTF-8"
            # 자모는 display:contents일 수 있다. 위치를 가진 글자와 그 안에 조립된 자모를 확인한다.
            expect(blank.locator("font-kku[data-fy-upgraded=true]")).to_be_visible()
            expect(blank.locator("font-kku [part~=jamo]").first).to_be_attached()
            assert blank.locator("font-kku").evaluate("host => FontKku.fontInfo(host).loaded")


def test_home_clarity_above_fold_live_code_and_export_sources(page, browser, server_url):
    fake_clipboard(page)
    page.emulate_media(reduced_motion="reduce")
    page.goto(server_url + "#world=universe")
    ids = page.evaluate("WorldCatalog.worlds.map(w => w.id)")
    for viewport in ({"width": 320, "height": 640}, {"width": 390, "height": 844},
                     {"width": 768, "height": 1024}, {"width": 1440, "height": 900}):
        page.set_viewport_size(viewport)
        for wid in ids:
            page.evaluate("id => location.hash = 'world=' + id", wid)
            expect(page.locator(".wh-home")).to_have_attribute("data-world", wid)
            expect(page.locator(".wh-kind")).to_be_in_viewport(ratio=1)
            expect(page.locator(".wh-cta-primary")).to_be_in_viewport(ratio=1)
            expect(page.locator(".wh-cta-secondary")).to_be_in_viewport(ratio=1)
            expect(page.locator(".wh-meta")).to_contain_text("MIT")
            expect(page.locator(".wh-portal")).to_be_in_viewport(ratio=1)
            expect(page.locator(".wh-all")).to_be_in_viewport(ratio=1)
            assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), (wid, viewport)

    # 모바일에서 코드 패널은 접혀 시작하고, 히어로 '웹 코드 보기'를 누르면 펼쳐지며 이동한다.
    page.set_viewport_size({"width": 390, "height": 844})
    page.goto(server_url + "#world=factory")
    panel = page.locator("[data-live-code-panel]")
    assert not panel.evaluate("el => el.open")
    page.locator("[data-open-code]").click()
    assert panel.evaluate("el => el.open")
    expect(page.locator("[data-live-code]")).to_be_in_viewport()

    # 생성된 실시간 HTML/CSS 코드가 빈 페이지에서 독립 실행돼 같은 자모에 적용되는지 확인한다.
    page.emulate_media(reduced_motion="no-preference")
    page.set_viewport_size({"width": 1440, "height": 900})
    page.goto(server_url + "#world=universe")
    page.locator(".wh-input input").fill("마음 <봄> & 날")
    local_runtime = urljoin(server_url, "lib/font-kku.js")
    for role, expected_selector, expected_count in (
        ("all", ':is([data-jamo="ᄆ"], [data-jamo="ᆷ"])', 3),
        ("tail", '[part~="jongseong"][data-jamo="ᆷ"]', 2),
        ("move", '[part~="jongseong"]', 3),
    ):
        page.locator(f'[data-role="{role}"]').click()
        page.locator("[data-copy-live-code]").click()
        snippet = page.evaluate("copiedText")
        assert snippet.startswith('<meta charset="utf-8">')
        assert snippet == page.locator("[data-live-code]").inner_text()
        assert "마음 &lt;봄&gt; &amp; 날" in snippet
        standalone = re.sub(r'https://cdn\.jsdelivr\.net/npm/@tty\.link/font-kku@[^/]+/font-kku\.min\.js', local_runtime, snippet)
        with browser.new_page(reduced_motion="no-preference") as blank:
            blank.set_content(f"<!doctype html><html lang='ko'><body>{standalone}</body></html>", wait_until="networkidle")
            blank.wait_for_selector("font-kku.demo[data-fy-upgraded='true']")
            profile = "host => FontKku.fontInfo(host).layout?.profile"
            local = page.locator(".pk-heart .font-kku")
            assert local.evaluate(profile) == blank.locator("font-kku.demo").evaluate(profile) == "sebul-cases-v1"
            places = """host => [...host.querySelectorAll('[part~=jamo]')].map(el => [
                el.dataset.jamo, el.dataset.fyPos, getComputedStyle(el).color === 'rgb(189, 49, 29)',
                getComputedStyle(el).animationIterationCount
            ])"""
            assert local.evaluate(places) == blank.locator("font-kku.demo").evaluate(places)
            matched = blank.locator(f"font-kku.demo {expected_selector}")
            expect(matched).to_have_count(expected_count)
            assert matched.evaluate_all("els => els.every(el => getComputedStyle(el).color === 'rgb(189, 49, 29)')")
            if role == "move":
                assert matched.evaluate_all("els => els.every(el => getComputedStyle(el).animationName === 'beat' && "
                                            "getComputedStyle(el).animationIterationCount === '5')")
                for tab in (blank, page):
                    tab.emulate_media(reduced_motion="reduce")
                expect(matched.first).to_have_css("animation-name", "none")
                expect(page.locator(".pk-heart [part~=jongseong]").first).to_have_css("animation-name", "none")

    # 3구역: 손글씨 견본과 체험 글꼴 출처를 전환해 실제 TTF 윤곽 차이를 확인한다.
    page.locator("[data-export-source='handwriting']").click()
    expect(page.locator("[data-face-name]")).to_contain_text("손글씨 견본")
    page.locator("[data-ff-scope]").select_option("text")
    page.locator("[data-letter-mode='two']").click()
    expect(page.locator("[data-face-name]")).to_contain_text("두 칸")
    _, two_ttf = ff_download(page, "ttf")
    page.locator("[data-letter-mode='three']").click()
    expect(page.locator("[data-face-name]")).to_contain_text("세 칸")
    _, three_ttf = ff_download(page, "ttf")
    two_ink = ink(page, two_ttf, "엄마고")
    three_ink = ink(page, three_ttf, "엄마고")
    assert all(two_ink) and all(three_ink)
    assert two_ink[0] != three_ink[0] and two_ink[1] != three_ink[1] and two_ink[2] == three_ink[2]
    page.locator("[data-export-source='stage']").click()
    expect(page.locator("[data-face-name]")).to_contain_text("마커")


@pytest.mark.parametrize("width", [390, 1440])
def test_product_home_keeps_creation_and_routes_to_tools(page, server_url, width):
    page.set_viewport_size({"width": width, "height": 844})
    page.goto(server_url + "?hangul-font=device#world=factory")
    home = page.locator(".wh-home")
    expect(home.locator(".wh-try .wh-input")).to_be_visible()
    expect(page.locator("[data-typing-help]")).to_be_hidden()
    # 상단 메뉴와 글꼴 없는 기기용 안내는 본문과 분리돼 있다.
    for name in ("type", "memo", "text", "sign"):
        expect(home.locator(f'a[href*="{name}.html"]')).to_have_count(0)
    expect(home.locator('.wh-next a[href="./font-file.html"]')).to_be_visible()
    expect(home.locator('[data-ff-ttf]')).to_be_visible()
    expect(home.locator('[data-ff-woff]')).to_be_visible()
    expect(home.locator('.pk-end a[href="./showcase.html"]')).to_be_visible()
    home.locator('.pk-end a[href="./apps.html"]').click()
    expect(page.locator(".dir-item [data-app]")).to_have_count(len(TOOLS))
    for name in ("type", "memo", "text", "sign"):
        expect(page.locator(f'a[data-app="{name}"]')).to_have_attribute("href", f"./{name}.html")


def test_product_letter_and_fontless_help_keep_typing_on_its_own_page(page, server_url):
    page.emulate_media(reduced_motion="no-preference")
    page.goto(server_url + "?hangul-font=none#world=museum")
    expect(page.locator("[data-typing-help] a")).to_be_visible()
    note = page.locator("[data-letter]")
    note.scroll_into_view_if_needed()
    page.locator('[data-letter-mode="two"]').click()
    expect(page.locator('.pk-ink [data-cell="ㅁ"]')).to_have_count(0)
    page.locator('[data-letter-mode="three"]').click()
    expect(page.locator('.pk-ink [data-cell="ㅁ"]')).to_have_count(3)
    page.locator(".pk-end").scroll_into_view_if_needed()
    assert page.evaluate("typeof FontKkuIme") == "undefined"
    expect(page.locator('link[href*="sprite-system.css"]')).to_have_count(0)
    assert page.evaluate("typeof FontKkuExport") == "undefined"
    page.locator("[data-typing-help] a").click()
    expect(page.locator("html")).to_have_attribute("data-hangul-font", "none")
    assert page.evaluate("FontKkuIme.convert('gksrmf', 'dubeol')") == "한글"


def test_product_seed_and_magazine_real_file_and_fallback(page, server_url):
    page.emulate_media(reduced_motion="reduce")
    page.goto(server_url + "#world=vending")
    expect(page.locator(".ticket")).to_have_count(3)
    variants = page.locator(".ticket").evaluate_all("""nodes => nodes.map(ticket =>
        Array.from(ticket.querySelectorAll("[part~=jamo]"), n => {
            const css = getComputedStyle(n);
            return [css.transform, css.translate];
        }))""")
    assert len(variants[0]) == 6 and variants[0] == variants[2] and variants[0] != variants[1]
    page.goto(server_url + "#world=magazine")
    expect(page.locator(".mag-word")).to_have_attribute("data-ttf", "true")
    expect(page.locator(".mag-word > span").first).to_be_visible()
    assert page.evaluate("document.fonts.check('48px MagazineAutumn','가을')")
    page.route("**/autumn.ttf", lambda r: r.abort())
    page.goto(server_url + "?withoutFont#world=magazine")
    expect(page.locator(".mag-word .font-kku")).to_be_visible()
    expect(page.locator(".mag-word .font-kku")).to_have_attribute("data-source", "가을")
    page.evaluate("document.fonts.ready")
    expect(page.locator(".mag-word")).not_to_have_attribute("data-ttf", "true")


def test_product_handwriting_to_memo_another_reader_and_font(page, browser, server_url):
    seed(page, server_url)
    start(page, server_url)
    sample(page)
    page.locator("#hw-text").fill("가각간")
    page.locator('[data-mode="letter"]').click()
    open_letter(page, "가")
    draw(page, [(10, 22), (55, 21), (28, 82)])
    draw(page, [(78, 11), (74, 85)])
    page.locator("#hw-extend-open").click()
    page.locator("#hw-reuse-on").click()
    page.locator('[data-page="memo.html"]').click()
    expect(page.locator('.kk-line [data-pen-layer="가"]')).to_have_count(3)
    address = page.url
    assert re.fullmatch("from=[0-9a-f]{24}", urlsplit(address).fragment)
    link = result_link(page, with_pen=True)
    with browser.new_page() as reader:
        reader.goto(address)
        expect(reader.locator("[data-writing-error]")).to_be_visible()
        reader.goto(link)
        expect(reader.locator('[data-memo-read] [data-pen-layer="가"]')).to_have_count(3)
        expect(reader.locator("[data-memo-paper] textarea")).to_have_count(0)
    page.locator('[data-send="font-file.html"]').click()
    expect(page.locator("#file-source")).to_have_value("pen")
    expect(page.locator('#file-preview [data-pen-layer="가"]')).to_have_count(3)
    page.locator("#file-scope").select_option("text")
    _, data = download(page, "file-ttf", ".ttf")
    appearance = ink(page, data, "가각간")
    assert all(appearance) and len(set(appearance)) == 3
    page.locator("#file-edit").click()
    expect(page.locator("#hw-separate")).to_be_visible()
    expect(page.locator('#hw-now [data-pen-layer="가"]')).to_have_count(3)
    preserved(page)


def test_product_handwriting_limits_one_line_and_back(page, server_url):
    start(page, server_url)
    sample(page)
    text = page.locator("#hw-text")
    for name, size in [("sign", 200), ("memo", 5000)]:
        text.fill("가" * (size + 1))
        page.locator(f'[data-page="{name}.html"]').click()
        expect(page.locator("#hw-alert")).to_contain_text(f"{size:,}자")
        expect(text).to_have_value("가" * (size + 1))
    text.fill("엄마\n고마워")
    page.locator('[data-page="sign.html"]').click()
    expect(page.locator("#hw-confirm")).to_contain_text("엄마 고마워")
    page.locator("#hw-confirm-yes").click()
    expect(page.locator("[data-sign-text]")).to_have_attribute("data-source", "엄마 고마워")
    assert page.evaluate("KkuTools.receive().pen.text") == "엄마 고마워"
    page.go_back()
    expect(text).to_have_value("엄마\n고마워")


def test_product_two_shapes_open_in_studio(page, server_url):
    start(page, server_url)
    sample(page)
    page.locator("#hw-text").fill("봄 여름")
    page.locator("#hw-studio").click()
    page.wait_for_url("**/font-studio.html#draw")
    studio = studio_content(page)
    studio.wait_for_function("() => FontStudio.draw.doc() && FontStudio.draw.doc().cells['ㅡ']")
    assert set(studio.evaluate("Object.keys(FontStudio.draw.doc().cells)")) == {"ㅡ", "ㅇ"}
    assert page.evaluate("localStorage.getItem('font-kku:studio-handoff')") is None


@pytest.mark.parametrize("engine", ["browser", "firefox", "webkit"])
def test_product_comparison_only_on_request_and_respects_motion(request, engine, server_url):
    browser = request.getfixturevalue(engine)
    with browser.new_page(viewport={"width":360, "height":700}, reduced_motion="no-preference") as page:
        page.goto(server_url + "#world=factory")
        expect(page.locator(".wf-player")).to_be_visible()
        expect(page.locator(".pk-paces .font-kku")).to_have_count(0)
        page.locator("[data-compare-speed] summary").click()
        run = page.locator("[data-benchmark]")
        result = page.locator("[data-speed-result]")
        run.click()
        expect(result).to_contain_text("기본 글씨")
        expect(result).to_contain_text("받침 색과 움직임")
        expect(page.locator('.pk-paces [data-source="봄날의 꿈"]')).to_have_count(2)
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
        page.emulate_media(reduced_motion="reduce")
        run.click()
        expect(result).to_contain_text("받침 색만 적용")
        assert page.evaluate("document.querySelector('.pk-paces').getAnimations({subtree:true}).length") == 0
        run.evaluate("button => { button.click(); button.closest('details').open = false; }")
        expect(run).to_be_enabled()
        expect(result).to_contain_text("멈췄어요")


def test_product_preview_draws_each_change_once_and_preserves_roles(page, server_url):
    start(page, server_url)
    sample(page)
    page.evaluate("""() => {
        window.draws = [];
        document.getElementById("hw-now").addEventListener("font-kku:render", event =>
            draws.push(event.target.dataset.source));
    }""")
    for word in ["마음", "엄마 고마워", "월요일"]:
        page.locator("#hw-text").fill(word)
    assert page.evaluate("draws") == ["마음", "엄마 고마워", "월요일"]
    page.locator('button[data-mode="role"]').click()
    for key in ["초ㅁ", "종ㅁ", "ㅏ"]:
        page.locator("#hw-find-open").click()
        page.locator(f'#hw-find-list [data-key="{key}"]').click()
        draw(page, [(15,15),(75,19),(75,75),(10,85),(18,17)])
    page.locator("#hw-text").fill("마음")
    page.locator("#hw-studio").click()
    page.wait_for_url("**/font-studio.html#draw")
    studio = studio_content(page)
    studio.wait_for_function("() => FontStudio.draw.doc()?.cells['ㅁ@jong']")
    assert set(studio.evaluate("Object.keys(FontStudio.draw.doc().cells)")) == {"ㅡ","ㅇ","ㅁ@cho","ㅁ@bar","ㅁ@jong","ㅏ"}
    expect(studio.locator("[data-studio-text]")).to_have_value("마음")


def test_product_offscreen_stage_and_film_pause(page, server_url):
    page.emulate_media(reduced_motion="no-preference")
    page.goto(server_url + "#world=universe")

    def art_state(state):
        page.wait_for_function("""state => {
            const art = document.querySelector(".wh-frame .world-art");
            const tracks = art?.getAnimations({subtree: true});
            return tracks?.length && tracks.every(track => track.playState === state);
        }""", arg=state)

    art_state("paused")
    page.locator(".wf-skip").click()
    art_state("running")
    # 실제 프레임을 여러 번 보낸 뒤에도 화면 밖 시연은 재생 위치를 소모하지 않는다.
    assert page.evaluate("""async () => {
        const frame = () => new Promise(requestAnimationFrame);
        await frame(); await frame();
        const track = document.querySelector(".wf-timeline");
        const start = track.value;
        const time = performance.now();
        while (performance.now() - time < 250) await frame();
        return start === track.value;
    }""")
    page.evaluate("window.scrollTo({top:0, behavior:'instant'})")
    art_state("paused")


@pytest.mark.parametrize("engine", ["browser", "firefox", "webkit"])
def test_product_directory_art_and_link_buttons_fit(request, engine, server_url):
    # 도구 모음 전체에 가로 넘침이 없어도 그림만 잘리거나 버튼이 설명을 가릴 수 있다.
    browser = request.getfixturevalue(engine)
    with browser.new_page(viewport={"width": 320, "height": 830}, reduced_motion="reduce") as page:
        for mode in ("device", "none"):
            page.goto(urljoin(server_url, "apps.html?hangul-font=" + mode))
            page.wait_for_selector(".k-app-preview font-kku [part~=jamo]")
            page.evaluate("document.fonts.ready")
            for width in (320, 390, 760, 761, 820, 950, 951, 1151, 1440):
                page.set_viewport_size({"width": width, "height": 830})
                clipped = page.locator("[data-app]").evaluate_all("""async links => {
                  await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
                  const bad = [];
                  for (const link of links) {
                    const box = link.closest(".dir-item, .dir-shortcut");
                    const button = box.querySelector(".dir-share").getBoundingClientRect();
                    const preview = link.querySelector(".k-app-preview");
                    const area = preview.getBoundingClientRect();
                    const outside = [...preview.children].some(item => {
                      const r = item.getBoundingClientRect();
                      return r.width && (r.left < area.left - 1 || r.right > area.right + 1 ||
                        r.top < area.top - 1 || r.bottom > area.bottom + 1);
                    });
                    const overlap = [...link.querySelectorAll("[id]")].some(item => {
                      const r = item.getBoundingClientRect();
                      return r.width && r.right > button.left + 1 && r.left < button.right - 1 &&
                        r.top < button.bottom - 1 && r.bottom > button.top + 1;
                    });
                    if (outside || overlap || button.width < 36 || button.height < 36 ||
                        link.scrollWidth > link.clientWidth + 1) bad.push(link.dataset.app);
                  }
                  if (document.documentElement.scrollWidth > innerWidth) bad.push("page");
                  return bad;
                }""")
                assert not clipped, (mode, width, clipped)


def test_product_directory_reopens_keyboard_and_copies_only_tool_address(page, server_url):
    page.add_init_script("Object.defineProperty(navigator, 'clipboard', {value: undefined})")
    page.goto(urljoin(server_url, "apps.html?hangul-font=none#write"))
    link = page.locator("a[href='#ime-title']")
    link.press("Enter")
    entry = page.locator("#ime-keys")
    entry.fill("gksrmf")
    page.locator(".dir-keyboard > summary").click()
    expect(entry).to_be_hidden()
    link.press("Enter")
    expect(entry).to_have_value("gksrmf")
    expect(entry).to_be_in_viewport()
    page.locator("[data-filter=share]").click()
    page.locator("[data-app=title] + .dir-share").press("Enter")
    manual = page.locator("#dir-status input")
    expect(manual).to_have_value(urljoin(server_url, "title.html?hangul-font=none"))
    assert manual.evaluate("el => el.readOnly && !el.selectionStart && el.selectionEnd === el.value.length")
    page.keyboard.press("Tab")
    expect(manual).to_have_count(0)
    expect(entry).to_have_value("gksrmf")


@pytest.mark.parametrize("destination", ["hand", "studio"])
def test_product_ai_routes_only_use_reviewed_drawing(page, server_url, destination):
    start(page, server_url)
    sample(page)
    page.locator("#hw-text").fill("원래 초안")
    expect(page.locator("#hw-save-status")).to_contain_text("저장했어요")
    with page.expect_popup() as opened:
        page.locator('.tool-route a[href="./ai-font.html"]').click()
    ai = opened.value
    try:
        expect(ai).to_have_url(urljoin(server_url, "ai-font.html"))
        ai.locator("#cr-text").fill("함께 그린 글")
        ai.locator("#ai-answer").fill("""
            <svg data-jamo="ㅡ" stroke="#000" fill="none" viewBox="0 0 100 100">
              <path d="M15 55L85 55"/></svg>
            <svg data-jamo="ㅇ" stroke="#000" fill="none" viewBox="0 0 100 100">
              <circle cx="50" cy="50" r="35"/></svg>""")
        ai.locator("#ai-review").click()
        expect(ai.locator("#ai-review-grid svg")).to_have_count(2)
        expect(ai.locator("#ai-cells button")).to_have_count(8)
        ai.locator("#ai-use").click()
        expect(ai.locator("#ai-cells button")).to_have_count(2)
        ai.locator("#ai-stroke").fill("7")
        ai.locator("#ai-" + destination).click()
        if destination == "studio":
            ai.wait_for_url("**/font-studio.html#draw")
            studio = studio_content(ai)
            studio.wait_for_function("() => FontStudio.draw.doc()?.cells['ㅡ']")
            assert set(studio.evaluate("Object.keys(FontStudio.draw.doc().cells)")) == {"ㅡ", "ㅇ"}
        else:
            ai.wait_for_url("**/handwriting.html#from=*")
            expect(ai.locator("#hw-separate")).to_be_visible()
            expect(ai.locator("#hw-text")).to_have_value("함께 그린 글")
            pen = ai.evaluate("KkuTools.receive().pen")
            assert set(pen["cells"]) == {"ㅡ", "ㅇ"} and pen["stroke"] == 7
            ai.locator("#hw-text").fill("전달받아 다듬는 글")
    finally:
        ai.close()
    expect(page.locator("#hw-text")).to_have_value("원래 초안")
    page.reload()
    expect(page.locator("#hw-text")).to_have_value("원래 초안")


@pytest.mark.parametrize("source", ["mix", "device-font"])
def test_product_multiple_families_open_without_replacing_current_project(page, server_url, source):
    page.goto(urljoin(server_url, source + ".html"))
    field = page.locator("#cr-text" if source == "mix" else "#df-text")
    field.fill("바다 위로")
    with page.expect_popup() as opened:
        page.locator(".tool-route a").click()
    room = opened.value
    try:
        expect(room).to_have_url(urljoin(server_url, "lib/studio/font-mix.html"))
        expect(room.locator("#total")).to_have_text("27")
        assert room.locator("#words").input_value() != "바다 위로"
        assert room.evaluate("window.opener === null")
        preset = room.locator("#preset").input_value()
        with room.expect_popup() as lookup:
            room.locator("#reading-lab").click()
        reading = lookup.value
        try:
            assert reading.url.split("#")[0] == urljoin(server_url, "lib/studio/reading.html")
            expect(reading.locator("#preset")).to_have_value(preset)
            expect(reading.locator("#size")).to_have_value("16")
        finally:
            reading.close()
    finally:
        room.close()
    expect(field).to_have_value("바다 위로")
