"""사례를 골라 문장을 고친 다음에도 복사·재사용·인쇄가 이어지는가."""
import json
import re
from io import BytesIO
from urllib.parse import parse_qs, urljoin, urlsplit

import pytest
from PIL import Image
from playwright.sync_api import expect

from playwright_smoke import ROOT_DIR


CASES = {
    "weekly-menu": ("bread-name", "bread-line", "쑥크림빵"),
    "name-tag": ("guest-name", "badge-name", "다솜"),
    "poetry-ticket": ("ticket-name", "guest", "한겨울"),
    "festival-route": ("route-end", "destination", "별빛도서관 앞"),
}


def gallery():
    return {entry["file"]: entry for entry in json.loads((ROOT_DIR / "examples/index.json").read_text())["examples"]}


def test_reusable_catalog():
    items = gallery()
    for case in CASES:
        entry = items.get(case + ".html")
        assert entry and {"입력하면 다시 그림", "인쇄용"} <= set(entry["features"]), case
        for font in entry["fonts"]:
            name = font if font != "fixed" else "sebul"
            assert (ROOT_DIR / f"lib/profiles/{name}.css").is_file()
    drawing = (ROOT_DIR / "lib/profiles/noseondo.css").is_file() and (ROOT_DIR / "lib/profiles/golmok.css").is_file()
    assert items["festival-route.html"]["fonts"] == (["noseondo", "golmok"] if drawing else ["gothic", "pilgi"])


def intercept_package(page):
    """독립 HTML의 jsDelivr 경로와 버전을 확인하고 같은 패키지의 실제 파일로 응답한다."""
    manifest = json.loads((ROOT_DIR / "lib/build.json").read_text())
    requests = []

    def answer(route):
        url = route.request.url
        assert url.startswith(manifest["base"]), url
        path = re.sub(r"\.min\.(js|css)$", r".\1", urlsplit(url[len(manifest["base"]):]).path)
        asset = ROOT_DIR / "lib" / path
        assert asset.is_file(), path
        requests.append(path)
        route.fulfill(path=asset, headers={"Access-Control-Allow-Origin": "*"})

    page.route("https://cdn.jsdelivr.net/**", answer)
    return requests


def fits(page):
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    assert page.locator("main").evaluate("e => e.scrollWidth <= e.clientWidth + 1")


@pytest.mark.parametrize("case", CASES)
def test_no_prompt_on_print_and_long_names_fit_a4(page, server_url, case):
    page.set_viewport_size({"width": 794, "height": 1123})
    page.goto(urljoin(server_url, "examples/" + case + ".html"))
    field, _, _ = CASES[case]
    for name in ([field, "route-start"] if case == "festival-route" else [field]):
        input_box = page.locator("#" + name)
        input_box.fill("   ")
        expect(page.locator("#print")).to_be_disabled()
        limit = 32 if case == "name-tag" else 24
        expect(input_box).to_have_attribute("data-max-letters", str(limit))
        input_box.fill("별" * limit)
        expect(input_box).to_have_value("별" * limit)
        expect(page.locator("#print")).to_be_enabled()
    page.emulate_media(media="print")
    expect(page.locator("[data-controls]")).to_be_hidden()
    fits(page)
    pdf = page.pdf(format="A4", margin={side: "10mm" for side in ("top", "bottom", "left", "right")})
    # Chromium의 PDF에서 자식 페이지 사전만 센다. 상위 /Pages와 구별한다.
    assert len(re.findall(rb"/Type\s*/Page\b", pdf)) == 1


@pytest.mark.parametrize("case", CASES)
def test_reusable_example(page, server_url, case):
    field, host, new = CASES[case]
    page.set_viewport_size({"width": 360, "height": 800})
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    response = page.goto(urljoin(server_url, "examples/" + case + ".html"))
    assert response.ok
    page.fill("#" + field, new)
    expect(page.locator("#" + host)).to_have_attribute("data-source", new)
    fits(page)
    page.fill("#" + field, "별" * 24)
    expect(page.locator("#" + host)).to_have_attribute("data-source", "별" * 24)
    fits(page)
    page.emulate_media(media="print")
    expect(page.locator("[data-controls]")).to_be_hidden()
    expect(page.locator("#" + host)).to_be_visible()
    assert not errors


@pytest.mark.parametrize("case", CASES)
def test_reusable_copy_and_remix(page, server_url, case, tmp_path):
    field, host, new = CASES[case]
    page.set_viewport_size({"width": 390, "height": 844})
    requests = intercept_package(page)
    page.goto(urljoin(server_url, "remix.html#remix=" + case))
    page.wait_for_function("name => { const m = FontKkuShowcase.remixState(); return m.ready && m.file === name }",
                           arg=case + ".html")
    raw, remixed = page.evaluate("""async file => {
      const raw = await (await fetch('./examples/'+file)).text();
      return [FontKkuSite.toCdn(raw), FontKkuShowcase.remixState().html];
    }""", case + ".html")
    assert raw != remixed and "my-font" in remixed
    for index, html in enumerate([raw, remixed]):
        assert "../lib/" not in html
        dest = urljoin(server_url, f"copy-{case}-{index}.html")
        page.route(dest, lambda route: route.fulfill(content_type="text/html; charset=utf-8", body=html))
        page.goto(dest)
        page.fill("#" + field, new)
        expect(page.locator("#" + host)).to_have_attribute("data-source", new)
        assert not page.locator("[data-fy-error]").count()
        if index:
            assert page.locator('[data-fy-face="svg"]').count()
        fits(page)
        if case == "poetry-ticket":
            check_layouts(page)
        if case == "festival-route":
            check_route_ink(page)
        if case == "weekly-menu" and index:
            page.fill("#bread-price", "4900")
            with page.expect_download() as saved:
                page.click("#save")
            path = tmp_path / "new-menu.html"
            saved.value.save_as(path)
            page.goto(path.as_uri())
            expect(page.locator("#bread-line")).to_have_attribute("data-source", new)
            expect(page.locator("#price")).to_have_text("4,900원")
            expect(page.locator("#bread-line")).to_have_attribute("data-jamo-set", "my-font")
            expect(page.locator("#bread-line")).to_have_attribute("data-fy-face", "svg")
            assert not page.locator("[data-fy-error]").count()
    assert "font-kku.js" in requests


@pytest.mark.parametrize("case", CASES)
def test_forms_match_preview_on_back_and_restore(page, server_url, case):
    field, host, new = CASES[case]
    page.goto(urljoin(server_url, "examples/" + case + ".html"))
    page.fill("#" + field, new)
    if case == "weekly-menu":
        page.fill("#bread-price", "7300")
    page.goto(urljoin(server_url, "examples/poetry-ticket.html" if case != "poetry-ticket" else "examples/name-tag.html"))
    page.go_back()
    # 자동 완성 여부가 달라도 브라우저가 선택한 폼 값과 출력은 같아야 한다.
    expected = page.locator("#" + field).input_value().strip()
    expect(page.locator("#" + host)).to_have_attribute("data-source", expected)
    if case == "weekly-menu":
        price = page.locator("#bread-price").input_value()
        expect(page.locator("#price")).to_have_text(f"{int(price):,}원")
    # input 사건 없이 pageshow 직후에 복원하는 브라우저를 재현한다.
    page.evaluate("""id => {
      dispatchEvent(new Event('pageshow'));
      document.getElementById(id).value = '다시 온 별';
      const price = document.getElementById('bread-price');
      if (price) price.value = '-1';
    }""", field)
    expect(page.locator("#" + host)).to_have_attribute("data-source", "다시 온 별")
    if case == "weekly-menu":
        expect(page.locator("#print")).to_be_disabled()
        expect(page.locator("#save")).to_be_disabled()
    if case == "name-tag":
        assert parse_qs(urlsplit(page.locator("#sign-link").get_attribute("href")).fragment)["t"] == ["다시 온 별"]


def check_route_ink(page):
    # 노선도의 제 색은 파랑 바탕에서 사라진다. 글자 칸 안에 실제로 칠해진 밝은 획과 어두운 획을 센다.
    for sign, bright in [("#origin", True), ("#destination", False)]:
        glyph = page.locator(sign + " [part~=glyph]").first
        with Image.open(BytesIO(glyph.screenshot())) as image:
            histogram = image.convert("L").histogram()
            ink = sum(histogram[200:] if bright else histogram[:100])
            assert ink > image.width * image.height * .02, (sign, ink, image.size)


def test_two_route_inks_on_screen_and_print(page, server_url):
    page.set_viewport_size({"width": 360, "height": 800})
    page.goto(urljoin(server_url, "examples/festival-route.html"))
    check_route_ink(page)
    page.click("#swap")
    check_route_ink(page)
    page.emulate_media(media="print")
    check_route_ink(page)


def test_name_tag_manual_copy_uses_the_same_trimmed_name(page, server_url):
    page.goto(urljoin(server_url, "examples/name-tag.html"))
    page.evaluate("Object.defineProperty(navigator, 'clipboard', {value: null})")
    page.fill("#guest-name", "  해님  ")
    page.click("#copy")
    selected = page.locator("#guest-name").evaluate("e => e.value.substring(e.selectionStart,e.selectionEnd)")
    assert selected == "해님"


def remix_copy(page, server_url, slug, all_fonts=False):
    page.set_viewport_size({"width": 390, "height": 844})
    page.emulate_media(reduced_motion="reduce")
    intercept_package(page)
    page.goto(urljoin(server_url, "remix.html#remix=" + slug))
    page.wait_for_function("""name => { const r = FontKkuShowcase.remixState();
      return r.ready && r.file === name; }""", arg=slug + ".html")
    if all_fonts:
        for button in page.locator("[data-remix-font]").all():
            if button.get_attribute("aria-pressed") == "false":
                button.click()
        page.wait_for_function("FontKkuShowcase.remixState().ready")
        expect(page.locator('[data-remix-font][aria-pressed="false"]')).to_have_count(0)
    html = page.evaluate("FontKkuShowcase.remixState().html")
    copy = urljoin(server_url, slug + "-copy.html")
    page.route(copy, lambda route: route.fulfill(content_type="text/html; charset=utf-8", body=html))
    return copy


def test_remix_neon_off_also_dims_the_open_sign(page, server_url):
    page.goto(remix_copy(page, server_url, "neon-sign"))
    letters = page.locator('.open-sign[data-jamo-set] [part~=jamo]').first
    expect(letters).to_have_css("color", "rgb(141, 255, 181)")
    page.click("[data-switch]")
    expect(letters).to_have_css("animation-name", "none")
    expect(letters).to_have_css("color", "rgb(90, 76, 92)")
    page.click("[data-switch]")
    expect(letters).to_have_css("color", "rgb(141, 255, 181)")


def assert_caption_ink(host, bright=False):
    # 기기 글꼴의 외곽선이 없는 마커 사본에서 글씨 자체가 바탕과 구분되어야 한다.
    letter = host.locator("[jamo-set] [part~=glyph]").first
    with Image.open(BytesIO(letter.screenshot(animations="disabled"))) as image:
        histogram = image.convert("L").histogram()
        ink = sum(histogram[200:] if bright else histogram[:85])
        assert ink > image.width * image.height * .025, (host, ink, image.size)


def test_remix_poster_badge(page, server_url):
    page.goto(remix_copy(page, server_url, "event-poster", all_fonts=True))
    assert_caption_ink(page.locator(".badge"))


@pytest.mark.parametrize("all_fonts", [False, True])
def test_remix_dark_captions_on_light_scenes(page, server_url, all_fonts):
    page.goto(remix_copy(page, server_url, "variety-caption", all_fonts))
    for scene in ("market", "food", "twist", "sunset"):
        selector = page.locator(f".scene-{scene}")
        expect(selector).to_be_visible()
        if scene != "twist":
            assert_caption_ink(selector.locator(".cap-main"), bright=scene == "market")
        if all_fonts:
            assert_caption_ink(selector.locator(".slide").first)
            if scene in ("market", "sunset"):
                # 기울어진 첫 글자의 사각형에는 시장 천막의 짙은 줄도 들어간다. 실제 획의 색을 함께 확인한다.
                mark = selector.locator(".cap-sfx")
                assert_caption_ink(mark)
                expect(mark.locator("[jamo-set] [part~=jamo]").first).to_have_css("color", "rgb(67, 32, 64)")
        page.click("[data-next]")


def test_thread_colors_change_both_in_original_and_with_new_drawings(page, server_url):
    copy = remix_copy(page, server_url, "craft-class")
    for src in (urljoin(server_url, "examples/craft-class.html"), copy):
        page.goto(src)
        page.fill("#hoop-input", "가을")
        hoop = page.locator("#hoop-text")
        expect(hoop).to_have_attribute("data-source", "가을")
        if src == copy:
            expect(hoop).to_have_attribute("jamo-set", "my-font")

        def colors():
            with Image.open(BytesIO(hoop.screenshot(animations="disabled"))) as image:
                samples = image.convert("RGB").getcolors(maxcolors=1_000_000)
                red = sum(n for n, (r, g, b) in samples if r > max(b, g) + 60)
                blue = sum(n for n, (r, g, b) in samples if b > r + 60)
                return red, blue

        red, _ = colors()
        page.get_by_role("button", name="쪽빛 실").click()
        _, blue = colors()
        assert min(red, blue) > 90, (src, red, blue)
        page.get_by_role("button", name="진홍 실").click()
        assert colors()[0] > 90
        page.fill('#apply-form input[name="name"]', "가을")
        page.click("#apply-form button")
        expect(page.locator("#apply-done")).to_contain_text("신청 예시 · 가을")
        assert page.url == src
        assert not page.locator("[data-fy-error]").count()


def test_weekly_menu_saves_another_editable_copy(page, server_url, tmp_path):
    page.goto(urljoin(server_url, "examples/weekly-menu.html"))
    page.click("#next-week")
    expect(page.locator("#bread-line")).to_have_attribute("data-source", "쑥크림빵")
    expect(page.locator("#price")).to_have_text("4,200원")
    expect(page.locator('#bread-line [part~="glyph"][data-source="빵"]')).to_have_count(1)
    page.fill("#bread-price", "-1")
    expect(page.locator("#save")).to_be_disabled()
    page.fill("#bread-price", "5200")
    name = '달빛 <빵> & "봄"'
    page.fill("#bread-name", name)
    requests = intercept_package(page)
    for iteration in range(2):
        with page.expect_download() as saved:
            page.click("#save")
        path = tmp_path / f"bread{iteration}.html"
        saved.value.save_as(path)
        html = path.read_text()
        assert "../lib/" not in html and "<base " not in html and "data-fy-upgraded" not in html
        page.goto(path.as_uri())
        expect(page.locator("#bread-name")).to_have_value(name)
        expect(page.locator("#bread-line")).to_have_attribute("data-source", name)
        expect(page.locator("#price")).to_have_text("5,200원")
        name = "올리브빵"
        page.fill("#bread-name", name)
    assert requests.count("font-kku.js") >= 2


def test_name_tag_keyboard_and_sign(page, server_url):
    page.goto(urljoin(server_url, "examples/name-tag.html"))
    field = page.locator("#guest-name")
    field.fill("")
    field.press_sequentially("gksrmf")
    expect(field).to_have_value("한글")
    expect(page.locator("#badge-name")).to_have_attribute("data-source", "한글")
    assert page.locator("#badge-name").get_attribute("data-fy-font") == "sprite-system"
    assert "한글" not in page.url
    with page.expect_popup() as popup:
        page.click("#sign-link")
    sign = popup.value
    try:
        sign.wait_for_load_state()
        assert urlsplit(sign.url).path == "/sign.html"
        fragment = parse_qs(urlsplit(sign.url).fragment)
        assert fragment["t"] == ["한글"] and fragment["end"] == ["1"]
        expect(sign.locator('[data-source="한글"]').first).to_be_visible()
    finally:
        sign.close()


@pytest.mark.parametrize("engine", ["firefox", "webkit"])
def test_ticket_editor_fits_embedded_view(request, engine, server_url):
    """좁은 틀에서도 이름 입력칸과 첫소리 비교를 옆으로 밀지 않고 읽는다."""
    page = request.getfixturevalue(engine).new_page(viewport={"width": 242, "height": 840})
    try:
        page.goto(urljoin(server_url, "examples/poetry-ticket.html"))
        page.fill("#ticket-name", "이다솜")
        expect(page.locator("#guest")).to_have_attribute("data-source", "이다솜")
        for layered in (False, True):
            if layered:
                page.click("#overlay")
                expect(page.locator("#overlay")).to_have_attribute("aria-pressed", "true")
            fits(page)
            assert page.locator("[data-controls]").evaluate("e => e.scrollWidth <= e.clientWidth + 1")
    finally:
        page.close()


def test_poetry_overlay_keeps_a_second_cue_in_forced_colors(page, server_url):
    page.emulate_media(forced_colors="active")
    page.goto(urljoin(server_url, "examples/poetry-ticket.html"))
    page.click("#overlay")
    for name, style in [("typewriter", "solid"), ("sebeol", "dashed")]:
        assert page.locator("#" + name + " [part~=choseong]").evaluate_all(
            "js => js.map(j => getComputedStyle(j).outlineStyle)"
        ) == [style] * 4
    assert page.locator(".legend b").evaluate_all(
        "es => es.map(e => getComputedStyle(e).borderBottomStyle)") == ["solid", "dashed"]


def check_layouts(page):
    for selector, layout in [("#typewriter", "sebul-fixed-v1"), ("#sebeol", "sebul-cases-v1")]:
        expect(page.locator(selector)).to_have_attribute("data-fy-layout", layout)
        expect(page.locator(selector + ' [part~="choseong"]')).to_have_count(4)
    page.click("#overlay")
    expect(page.locator("#overlay")).to_have_attribute("aria-pressed", "true")
    positions = page.evaluate("""() => ["#typewriter", "#sebeol"].map(id =>
        Array.from(document.querySelectorAll(id + ' [part~="glyph"]'), cell => {
          const box = cell.getBoundingClientRect();
          const head = cell.querySelector('[part~="choseong"]').getBoundingClientRect();
          return [box.x, box.y, head.x - box.x, head.y - box.y];
        }))""")
    for fixed, cases in zip(*positions):
        assert abs(fixed[0] - cases[0]) < 1 and abs(fixed[1] - cases[1]) < 1
    assert max(v[2] for v in positions[0]) - min(v[2] for v in positions[0]) < 1
    assert max(v[2] for v in positions[1]) - min(v[2] for v in positions[1]) > 2
    expect(page.locator('#samples [part~="jungseong"]').first).to_have_css("opacity", "0")


def test_poetry_typewriter_and_route_swap(page, server_url):
    page.goto(urljoin(server_url, "examples/poetry-ticket.html"))
    check_layouts(page)
    page.goto(urljoin(server_url, "examples/festival-route.html"))
    page.fill("#route-start", "다리")
    page.fill("#route-end", "새벽 책방")
    page.click("#swap")
    expect(page.locator("#origin")).to_have_attribute("data-source", "새벽 책방")
    expect(page.locator("#destination")).to_have_attribute("data-source", "다리")
    assert [page.locator(node).get_attribute("data-fy-font") for node in ("#origin", "#destination")] == gallery()["festival-route.html"]["fonts"]


def test_festival_route_location_handoff(page, server_url):
    """두 위치를 같은 글꼴로 바꿔도 안내와 각 칸의 이름이 맞아야 한다."""
    page.set_viewport_size({"width": 360, "height": 800})
    page.goto(urljoin(server_url, "showcase.html#case-festival-route"))
    page.click("#case-festival-route [data-view-case]")
    original = page.frame_locator("[data-viewer-frame]")
    original.get_by_label("01 야시장 위치").fill("붉은 다리")
    original.get_by_label("02 별 관측소 위치").fill("솔숲")
    places = "야시장·별 관측소 위치"
    expect(page.locator("[data-carry-fields]")).to_have_text(places)
    page.check("[data-carry-check]")
    page.click("[data-viewer-remix]")
    page.wait_for_url("**/remix.html#remix=festival-route")
    expect(page.locator("[data-remix-fields]")).to_have_text(places + " 함께 저장")
    preview = page.frame_locator("[data-remix-preview]")
    expect(preview.locator("#origin")).to_have_attribute("data-source", "붉은 다리")
    expect(preview.locator("#destination")).to_have_attribute("data-source", "솔숲")
    expect(preview.locator(".label [data-jamo-set='my-font']")).to_have_count(2)
    expect(preview.locator("[data-controls] p")).to_contain_text("글꼴이나 화면 너비")
