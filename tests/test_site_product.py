"""처음 온 사람의 동선. 홈, 열 가지 도구와 작업실을 실제 링크로 오가며 결과를 비교한다."""

import re
from pathlib import Path
from urllib.parse import urljoin, urlsplit

import pytest
from PIL import Image
from playwright.sync_api import expect

from playwright_smoke import studio_content
from test_site_creative import download
from test_site_font_files import ink
from test_site_handwriting import draw, open_letter, sample, start
from test_site_writing import fake_clipboard, preserved, result_link, seed


GROUPS = {
    "make": {"handwriting", "device-font", "mix", "font-file", "ai-font"},
    "write": {"type", "memo", "sign"},
    "share": {"memo", "sign", "title", "text"},
}
TOOLS = set.union(*GROUPS.values())


def test_product_links_have_static_previews_without_user_data():
    # 공유 앱은 자바스크립트를 실행하지 않고 기본 HTML과 정적 그림을 읽을 수 있어야 한다.
    root = Path(__file__).resolve().parents[1] / "dist"
    for name in sorted(TOOLS | {"apps"}):
        html = (root / f"{name}.html").read_text().split("</head>")[0]
        fields = dict(re.findall(r'<meta property="og:([^"]+)" content="([^"]+)"', html))
        assert fields["title"] == re.search(r"<title>([^<]+)</title>", html)[1]
        assert fields["description"] == re.search(r'<meta name="description" content="([^"]+)"', html)[1]
        assert fields["image"] == f"https://font.tty.link/tool-covers/{name}.png"
        assert fields["image:alt"] and fields["type"] == "website"
        with Image.open(root / "tool-covers" / f"{name}.png") as image:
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
            assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")

        check_set("write", GROUPS["write"])
        for group in ("make", "share", "all"):
            page.locator(f'[data-filter="{group}"]').press("Enter")
            check_set(group, GROUPS.get(group, TOOLS))
        for name in TOOLS:
            card = page.locator(f'.dir-item:has([data-app="{name}"])')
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


def test_product_rule_new_words_original_and_title(page, server_url):
    fake_clipboard(page)
    resources = []
    page.on("request", lambda r: resources.append(urlsplit(r.url).path))
    page.emulate_media(reduced_motion="no-preference")
    page.goto(server_url + "#world=universe")
    expect(page.locator(".wf-canvas")).to_be_in_viewport()
    assert not any(path.endswith(("font-kku-ime.js", "font-kku-export.js", "sprite-system.svg")) for path in resources)
    page.locator(".pk-edit input").focus()
    sample_text = page.locator(".pk-heart .font-kku")
    expect(sample_text).to_have_attribute("data-source", "마음")
    expect(page.locator(".pk-reason")).to_contain_text("2곳")
    page.locator('[data-role="tail"]').click()
    expect(page.locator(".pk-reason")).to_contain_text("1곳")
    page.locator('[data-role="move"]').click()
    page.locator(".pk-words button").get_by_text("봄날").click()
    expect(page.locator(".pk-reason")).to_contain_text("2곳이 움직여요")
    assert page.locator(".pk-heart [part~=jongseong]").evaluate_all(
        "nodes => nodes.length === 2 && nodes.every(n => getComputedStyle(n).animationName === 'pk-beat')"
    )
    page.locator(".pk-words button").get_by_text("바다").click()
    expect(page.locator(".pk-reason")).to_contain_text("받침이 없어서")
    phrase = "달과 별과 여름 바다를 보러 가요"
    page.locator(".pk-edit input").fill(phrase)
    expect(page.locator(".pk-reason")).to_contain_text("앞 10자")
    page.locator("[data-copy-rule]").click()
    assert page.evaluate("copiedText") == phrase
    page.locator("[data-move-to-title]").click()
    expect(page.locator("#cr-text")).to_have_value(phrase)
    assert re.fullmatch("from=[0-9a-f]{24}", urlsplit(page.url).fragment)
    expect(page.locator("#title-host")).to_have_attribute("data-source", phrase)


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
