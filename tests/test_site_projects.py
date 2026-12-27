"""글을 고친 작품의 원본, 넘긴 입력과 저장한 HTML을 같은 내용으로 확인한다."""

import re
from struct import unpack_from
from unicodedata import normalize
from urllib.parse import urljoin

import pytest
from playwright.sync_api import expect

from playwright_smoke import ROOT_DIR, REMIX_PREVIEW_READY_JS
from test_site_preserve import engine_page
from test_site_reusable import fits, gallery, intercept_package

PROOFS = {
    "exhibit-labels": {"piece": "달 </script> & 봄", "artist": "한아름", "material": "2024 · 종이에 펜",
                       "description": "조각, 불빛\n돌담 너머 마지막 봄", "face": "2"},
    "book-club": {"club": "모레 책방", "current": "우리의 오늘", "next": "봄날의 마음"},
    "caption-proof": {"before": "잠깐 뒤 시작", "correction": "잠깐 멈춥니다", "format": "portrait", "phase": "before"},
    "postmark": {"stamp-word": "섬의별", "message": "밤 </script> 봄", "left": "05", "right": "12"},
    "final-sound": {"sentence": "우린 같이 읽어요", "mission": "none"},
}


def test_catalog_and_sitemap_cover_every_example():
    items = gallery()
    all_html = {file.name for file in (ROOT_DIR / "examples").glob("*.html")}
    assert set(items) == all_html
    listed = re.findall(r"/examples/([-a-z]+\.html)</loc>", (ROOT_DIR / "sitemap.xml").read_text())
    assert sorted(items) == sorted(listed)
    for slug in PROOFS:
        entry = items[slug + ".html"]
        assert "입력하면 다시 그림" in entry["features"]
        assert all((ROOT_DIR / "lib/profiles" / (font + ".css")).is_file()
                   for font in entry["fonts"] if font != "fixed")


def check_controls(scope, expected):
    for field, value in expected.items():
        expect(scope.locator("#" + field)).to_have_value(value)


@pytest.mark.parametrize("slug", PROOFS)
def test_transfer_redraw_download_and_edit(engine_page, server_url, slug, tmp_path):
    page = engine_page
    page.set_default_timeout(10000)
    intercept_package(page)
    page.add_init_script("""Object.defineProperty(navigator, 'clipboard',
      {value: {writeText: async s => { window.copied = s; }}});""")
    page.goto(urljoin(server_url, "showcase.html#case-" + slug))
    page.click("#case-" + slug + " [data-view-case]")
    expect(page.locator("[data-carry-check]")).to_be_enabled()
    view = page.frame_locator("[data-viewer-frame]")
    edits = PROOFS[slug]
    for name, value in edits.items():
        field = view.locator("#" + name)
        if field.evaluate("el => el.tagName") == "SELECT":
            field.select_option(value)
        else:
            field.click()
            expect(field).to_be_focused()
            field.fill(value)
    check_controls(view, edits)
    page.check("[data-carry-check]")
    page.click("[data-viewer-remix]")
    page.wait_for_url("**/remix.html#remix=" + slug)
    page.wait_for_function(REMIX_PREVIEW_READY_JS)
    preview = page.frame_locator("[data-remix-preview]")
    check_controls(preview, edits)
    page.check("[data-remix-sets] input[value='pilgi-box']")
    page.wait_for_function(REMIX_PREVIEW_READY_JS)
    check_controls(preview, edits)
    assert page.evaluate("""file => {
        const s = FontKkuShowcase.remixState();
        return s.ready && s.file === file && s.hosts > 0;
    }""", slug + ".html")
    page.click("[data-remix-copy]")
    page.wait_for_function("() => !!window.copied")
    with page.expect_download() as download:
        page.click("[data-remix-download]")
    target = tmp_path / (slug + ".html")
    download.value.save_as(target)
    html = target.read_text(encoding="utf-8")
    assert "../lib/" not in html and "../letter-input.js" not in html
    assert page.evaluate("window.copied") == html
    page.goto(target.as_uri())
    check_controls(page, edits)
    expect(page.locator("[data-fy-error]")).to_have_count(0)
    if slug == "exhibit-labels":
        expect(page.locator(".card h2 .font-kku").first).to_have_attribute("data-source", edits["piece"])
        page.fill("#piece", "새 제목")
        expect(page.locator(".card h2 .font-kku").last).to_have_attribute("data-source", "새 제목")
    elif slug == "book-club":
        expect(page.locator("#current-view")).to_have_attribute("data-jamo-set", "pilgi-box")
        page.click("#advance")
        expect(page.locator("#current-view")).to_have_attribute("data-source", edits["next"])
        expect(page.locator("#next")).to_be_focused()
        with page.expect_download() as font:
            page.click("#subset")
        assert font.value.path().read_bytes()[:4] == b"\x00\x01\x00\x00"
    elif slug == "caption-proof":
        expect(page.locator(".screen")).to_have_attribute("data-format", "portrait")
        page.select_option("#phase", "correction")
        expect(page.locator("#live")).to_have_attribute("data-source", edits["correction"])
    elif slug == "postmark":
        expect(page.locator(".number")).to_have_text(["제05판", "제12판"])
        expect(page.locator(".message").first).to_have_text(edits["message"])
        expect(page.locator(".mark").last).to_have_attribute("data-jamo-set", "pilgi-box")
        page.click("#match")
        expect(page.locator("#right")).to_have_value("05")
        page.fill("#stamp-word", "별무리")
        expect(page.locator(".mark").last).to_have_attribute("data-source", "별무리")
        expect(page.locator(".mark").last).to_have_attribute("data-jamo-set", "pilgi-box")
    elif slug == "final-sound":
        expect(page.locator("#matches")).to_have_text("1번 우 · 4번 이 · 6번 어 · 7번 요")
        expect(page.locator(".letter").first).to_have_attribute("data-jamo-set", "pilgi-box")
        page.fill("#sentence", "앉아")
        expect(page.locator("#matches")).to_have_text("2번 아")
        expect(page.locator(".letter").last).to_have_attribute("data-jamo-set", "pilgi-box")
    else:
        pytest.fail("사본에서 다시 고칠 칸을 확인하세요.")
    fits(page)


@pytest.mark.parametrize("slug", [*PROOFS, "festival-route"])
def test_download_can_load_public_fonts(page, server_url, slug):
    requests = intercept_package(page)
    page.goto(urljoin(server_url, "showcase.html#case-" + slug))
    page.click("#case-" + slug + " [data-view-case]")
    if not page.locator("[data-viewer-details]").is_visible():
        page.click("[data-viewer-info]")
    item = gallery()[slug + ".html"]
    fallback = item.get("copyFonts", {})
    if fallback:
        expect(page.locator("[data-viewer-details]")).to_contain_text("공개판")
        expect(page.locator("[data-copy-fonts]")).to_contain_text(re.compile(r"[가-힣] → [가-힣]"))
    with page.expect_download() as saved:
        page.click("[data-template-download]")
    html = saved.value.path().read_text(encoding="utf-8")
    assert "../lib/" not in html and "../letter-input.js" not in html
    assert "font-kku-copy-fonts" not in html
    dest = urljoin(server_url, slug + "-public.html")
    page.route(dest, lambda route: route.fulfill(content_type="text/html; charset=utf-8", body=html))
    page.goto(dest)
    assert "font-kku.js" in requests
    for font in item["fonts"]:
        expected = "sebul" if font == "fixed" else fallback.get(font, font)
        assert f"profiles/{expected}.css" in requests, requests
    expect(page.locator("[data-fy-error]")).to_have_count(0)


def test_exhibit_reversible_sample_and_dimensions(engine_page, server_url):
    page = engine_page
    page.goto(urljoin(server_url, "examples/exhibit-labels.html"))
    assert page.evaluate("typeof customElements.get('font-kku')") == "undefined"
    options = gallery()["exhibit-labels.html"]["fonts"]
    for index, font in enumerate(options):
        page.select_option("#face", str(index))
        expect(page.locator(".proof .font-kku")).to_have_count(2)
        page.fill("#piece", "봄밤")
        page.click("#sample")
        expect(page.locator(".proof .font-kku").first).to_have_attribute("data-fy-font", font)
        expect(page.locator("#measure")).to_contain_text(re.compile("벽면 [2-9]줄 · 진열장 [3-9]줄"))
        fits(page)
        page.click("#sample")
        expect(page.locator("#piece")).to_have_value("봄밤")
    page.set_viewport_size({"width": 794, "height": 1123})
    page.emulate_media(media="print")
    expect(page.locator(".tools")).to_be_hidden()
    widths = page.locator(".card,.ruler svg").evaluate_all("a=>a.map(e=>Math.round(e.getBoundingClientRect().width*25.4/96))")
    assert widths == [109, 63, 50]
    assert all(size == "36px" for size in page.locator(".proof .font-kku").evaluate_all(
        "nodes => nodes.map(el=>getComputedStyle(el).fontSize)"))


@pytest.mark.parametrize("slug", ["exhibit-labels", "book-club"])
def test_projects_print_without_trailing_page(page, server_url, slug):
    page.goto(urljoin(server_url, "examples/" + slug + ".html"))
    for field in page.locator("[data-max-letters]").all():
        field.fill("각"*int(field.get_attribute("data-max-letters")))
    pdf = page.pdf(format="A4", margin={side: "10mm" for side in ("top", "bottom", "left", "right")})
    assert len(re.findall(rb"/Type\s*/Page\b", pdf)) == 1


def check_vertical_bounds(download):
    """Check every exported outline using the font's overall head bounds."""
    data = download.path().read_bytes()
    assert data[:4] == b"\x00\x01\x00\x00"
    count, = unpack_from(">H", data, 4)
    tables = {}
    for i in range(count):
        tag, _, offset, length = unpack_from(">4sIII", data, 12 + 16 * i)
        tables[tag] = data[offset:offset + length]
    bottom, _, top = unpack_from(">hhh", tables[b"head"], 38)
    ascent, descent = unpack_from(">hh", tables[b"hhea"], 4)
    win_top, win_bottom = unpack_from(">HH", tables[b"OS/2"], 74)
    assert max(descent, -win_bottom) <= bottom < top <= min(ascent, win_top)
    names = tables[b"name"]
    count, base = unpack_from(">HH", names, 2)
    labels = {}
    for i in range(count):
        platform, _, _, key, size, start = unpack_from(">6H", names, 6 + i * 12)
        if platform == 3:
            labels[key] = names[base + start:base + start + size].decode("utf-16-be")
    assert labels[1] == labels[4]
    assert re.fullmatch(r"Books-(Subset|Full)-[0-9a-f]{8}", labels[6])
    assert labels[1].endswith(" " + labels[6][-8:])
    return labels[1], labels[6]


def test_book_club_missing_and_included_ttf_glyphs(engine_page, server_url):
    page = engine_page
    page.goto(urljoin(server_url, "examples/book-club.html"))
    assert page.evaluate("typeof window.FontKkuExport") == "undefined"
    expect(page.locator("#proof mark")).to_have_text(["과", "별"])
    for field, size in [("club", 12), ("current", 18), ("next", 18)]:
        value = normalize("NFD", "뷁" * size)
        page.fill("#" + field, value)
        expect(page.locator("#" + field)).to_have_value(value)
    expect(page.locator("#proof")).to_have_text("뷁" * 18)
    fits(page)
    page.fill("#club", normalize("NFD", "달빛"))
    page.fill("#current", "달빛 책")
    page.fill("#next", "책과 별")
    expect(page.locator("#scope")).to_contain_text("3자")
    with page.expect_download() as saved:
        page.click("#subset")
    assert saved.value.suggested_filename == "books-subset.ttf"
    first = check_vertical_bounds(saved.value)
    assert first[0].startswith("달빛 문장판 ") and first[1].startswith("Books-Subset-")
    expect(page.locator("#status")).to_contain_text(first[0])
    assert page.evaluate("typeof FontKkuExport.exportFont") == "function"
    expect(page.locator("#status")).to_contain_text("3자를 담았어요")
    assert page.evaluate("document.fonts.check('18px BookProof')")
    expect(page.locator("#proof mark")).to_have_text(["과", "별"])
    page.fill("#club", "달빛")
    page.fill("#next", "오늘의 밤")
    expect(page.locator("#proof mark")).to_have_text(list("오늘의밤"))
    assert "BookProof" in page.locator("#proof").evaluate("node => node.style.fontFamily")
    expect(page.locator("#status")).to_contain_text(first[0])
    with page.expect_download() as same:
        page.click("#subset")
    assert check_vertical_bounds(same.value) == first
    page.fill("#next", "책과 별")
    page.click("#advance")
    expect(page.locator("#next")).to_be_focused()
    expect(page.locator("#current")).to_have_value("책과 별")
    assert not page.locator("#proof").evaluate("node => node.style.fontFamily")
    expect(page.locator("#status")).to_be_empty()
    expect(page.locator("#current-view[data-turned]")).to_have_count(0)
    expect(page.locator("#subset")).to_be_enabled()
    with page.expect_download() as next_month:
        page.click("#subset")
    second = check_vertical_bounds(next_month.value)
    assert first[0] != second[0] and first[1] != second[1]
    page.emulate_media(reduced_motion="no-preference")
    page.evaluate("""() => {
      window.turns = 0;
      document.addEventListener('animationstart', e => { if(e.animationName === 'turn-page') turns++; });
    }""")
    page.fill("#next", "여름의 끝")
    page.click("#advance")
    page.wait_for_function("window.turns===1")
    page.emulate_media(reduced_motion="reduce")
    expect(page.locator("#current-view[data-turned]")).to_have_count(0)
    expect(page.locator("#current-view")).to_have_attribute("data-source", "여름의 끝")
    page.fill("#club", "")
    page.fill("#current", "앓닳싫")
    with page.expect_download() as low:
        page.click("#subset")
    check_vertical_bounds(low.value)
    page.fill("#current", "123")
    expect(page.locator("#subset")).to_be_disabled()
    expect(page.locator("#full")).to_be_enabled()


def test_book_club_full_font(page, server_url):
    page.goto(urljoin(server_url, "examples/book-club.html"))
    with page.expect_download(timeout=120000) as saved:
        page.click("#full")
    assert saved.value.suggested_filename == "books-full.ttf"
    family, ps = check_vertical_bounds(saved.value)
    assert "전체판" in family and ps.startswith("Books-Full-")
    expect(page.locator("#status")).to_contain_text("11,223자를 담았어요")
    expect(page.locator("#proof mark")).to_have_count(0)
    expect(page.locator("#missing")).to_contain_text("모두 들어갑니다")
    assert page.evaluate("document.fonts.check('18px BookProof')")
    page.fill("#next", "앓닳싫")
    expect(page.locator("#proof")).to_have_text("앓닳싫")
    expect(page.locator("#proof mark")).to_have_count(0)
    expect(page.locator("#status")).to_contain_text(family)
    assert "BookProof" in page.locator("#proof").evaluate("node => node.style.fontFamily")
    page.fill("#club", "달빛 서점")
    expect(page.locator("#status")).to_be_empty()
    expect(page.locator("#proof mark")).to_have_count(3)


def test_caption_last_word_fits_and_can_copy(engine_page, server_url):
    page = engine_page
    page.emulate_media(reduced_motion="no-preference")
    page.add_init_script("""Object.defineProperty(navigator,'clipboard',{value:{
        writeText: async text => {window.copied=text;}
    }});""")
    page.goto(urljoin(server_url, "examples/caption-proof.html"))
    expect(page.locator("#first-label")).to_be_visible()
    expect(page.locator("#fix-label")).to_be_hidden()
    page.click("#play")
    expect(page.locator("#play")).to_have_text("일시 정지")
    page.emulate_media(reduced_motion="reduce")
    expect(page.locator("#first-label")).to_be_hidden()
    expect(page.locator("#fix-label")).to_be_visible()
    expect(page.locator("#phase")).to_have_value("correction")
    expect(page.locator("#play")).to_have_text("정정 바로 보기")
    assert page.locator("[data-accent]").evaluate_all("g=>g.map(el=>el.dataset.source).join('')") == "시작합니다"
    expect(page.locator('[data-accent] [part~="jongseong"]').first).to_have_css("color", "rgb(227, 238, 84)")
    text = normalize("NFD", "별"*34 + " 끝")
    page.fill("#correction", text)
    page.click("#copy")
    assert page.evaluate("window.copied") == text
    for width in (320, 390, 1280):
        page.set_viewport_size({"width": width, "height": 800})
        for mode in ("landscape", "portrait"):
            page.select_option("#format", mode)
            expect(page.locator("#check")).to_contain_text("안전선 안에")
            glyphs = page.locator('#live [part~="glyph"]')
            assert glyphs.last.get_attribute("data-source") == "끝"
            assert glyphs.evaluate_all("""els => {
                const s = document.querySelector(".safe").getBoundingClientRect();
                return els.every(el=>{const r=el.getBoundingClientRect(); return r.width && r.left>=s.left &&
                   r.right<=s.right && r.top>=s.top && r.bottom<=s.bottom;});
            }""")
            fits(page)
    page.evaluate("() => { navigator.clipboard.writeText = () => Promise.reject(); }")
    page.click("#copy")
    expect(page.locator("#status")).to_contain_text("원문을 선택")
    assert page.locator("#correction").evaluate("e => !e.selectionStart && e.selectionEnd===e.value.length")
    # 같은 '뒤'의 ㄷ이 넓은 화면에서 좁혀 왔을 때와 지금 크기로 그렸을 때 달라지지 않아야 한다.
    page.fill("#correction", normalize("NFD", "정정합니다. 잠깐 뒤 저녁이 옵니다"))
    page.set_viewport_size({"width": 320, "height": 800})
    page.evaluate("() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))")
    live = page.locator("#live")
    assert live.evaluate('e => e.dataset.size + "px" === getComputedStyle(e).fontSize')
    marks = live.locator('[part~="glyph"][data-source="뒤"] [part~="element"]')
    coordinates = "nodes => nodes.map(el => el.getAttribute('style'))"
    resized = marks.evaluate_all(coordinates)
    assert resized
    page.locator("#correction").dispatch_event("input")
    assert marks.evaluate_all(coordinates) == resized


def test_postmark_edition_repeats_the_same_jamo_angles(engine_page, server_url):
    page = engine_page
    page.goto(urljoin(server_url, "examples/postmark.html"))
    marks = page.locator(".mark")
    rotation = """nodes => nodes.map(el => [...el.querySelectorAll('[part~=jamo]')].map(j =>
        getComputedStyle(j).getPropertyValue('--fy-rotate').trim()))"""
    first, other = marks.evaluate_all(rotation)
    assert len(first) > 4 and all("18deg" in value for value in first) and first != other
    assert all(item >= 44 for item in page.locator("input,button,select").evaluate_all("all => all.map(el=>el.offsetHeight)"))
    page.locator("#match").press("Enter")
    assert marks.evaluate_all(rotation) == [first, first]
    expect(page.locator("#comparison")).to_contain_text("같은 판")
    page.locator("#advance").press("Space")
    assert marks.evaluate_all(rotation) == [first, other]
    page.select_option("#right", "12")
    page.click("#advance")
    expect(page.locator("#right")).to_have_value("01")
    word = normalize("NFD", "한글편지")
    page.fill("#stamp-word", word + "끝")
    expect(page.locator("#stamp-word")).to_have_value(word)
    page.fill("#message", "기" * 18)
    expect(page.locator(".message")).to_have_text(["기" * 18] * 2)
    page.click("#match")
    pair = marks.evaluate_all(rotation)
    assert len(pair[0]) > 4 and pair[0] == pair[1]
    for width in (320, 960):
        page.set_viewport_size({"width": width, "height": 840})
        assert marks.evaluate_all(rotation) == pair
        assert marks.evaluate_all("nodes => nodes.every(m => m.offsetWidth < m.parentElement.clientWidth)")
        fits(page)
    page.fill("#stamp-word", "A & B")
    expect(page.locator("#angle")).to_contain_text("한글을 넣으면")
    page.fill("#stamp-word", "파도편지")
    assert marks.evaluate_all(rotation) == [first, first]


def test_final_sound_keyboard_and_distinct_endings(engine_page, server_url):
    page = engine_page
    page.goto(urljoin(server_url, "examples/final-sound.html"))
    sentence = page.locator("#sentence")
    mission = page.locator("#mission")
    answers = page.locator("#answers")
    tiles = page.locator(".tile")
    assert mission.evaluate("el => el.offsetHeight >= 44")
    expect(tiles).to_have_count(9)
    expect(answers).to_be_hidden()
    expect(page.locator("#matches")).to_have_text("1번 닭 · 3번 앉 · 7번 읽")
    page.click("#check")
    expect(page.locator("#report")).to_contain_text("더 찾을 글자 3개")
    tiles.first.focus()
    for key in ("Space", "ArrowRight", "Enter"):
        page.keyboard.press(key)
    expect(tiles.nth(1)).to_be_focused()
    page.click("#check")
    expect(page.locator("#report")).to_contain_text("다시 볼 글자 2번 이")
    page.click("#reset")
    expect(tiles.first).to_be_focused()
    page.keyboard.press("End")
    expect(tiles.last).to_be_focused()
    page.keyboard.press("Home")
    expect(tiles.first).to_be_focused()
    for index in (0, 2, 6):
        tiles.nth(index).press("Enter")
    page.click("#check")
    expect(answers).to_be_visible()
    expect(page.locator("#report")).to_have_text("모두 찾았어요!")
    expect(page.locator("#key li").first).to_contain_text("ㄺ (ㄹ+ㄱ)")
    expect(tiles.first.locator("[part~=jongseong]").first).to_have_css("color", "rgb(174, 56, 24)")
    page.click("#solve")
    expect(answers).to_be_hidden()
    # 쌍받침 둘·겹받침 열한 가지·한글 이외의 글자를 섞는다.
    text = normalize("NFD", "밖있넋앉많닭삶밟곬핥읊싫값 나🙂")
    sentence.fill(text)
    expect(sentence).to_have_value(text)
    expect(page.locator(".tile[aria-pressed=true]")).to_have_count(0)
    expect(tiles).to_have_count(14)
    expect(page.locator("#key .target")).to_have_count(11)
    mission.select_option("any")
    expect(page.locator("#key .target")).to_have_count(13)
    mission.select_option("none")
    expect(page.locator("#matches")).to_have_text("14번 나")
    sentence.fill("ㄱ 123 👩‍🚀")
    expect(tiles).to_have_count(0)
    expect(page.locator("#check")).to_be_disabled()
    expect(page.locator("#report")).to_contain_text("한글 음절")
    sentence.fill("닭닭")
    page.click("#check")
    expect(page.locator("#report")).to_contain_text("해당하는 글자가 없어요")
    page.click("#sample")
    expect(answers).to_be_hidden()
    expect(tiles).to_have_count(9)
    fits(page)


@pytest.mark.parametrize("slug", ["postmark", "final-sound"])
def test_activity_pages_print_question_and_key_on_one_sheet(page, server_url, slug):
    page.goto(urljoin(server_url, "examples/" + slug + ".html"))
    if slug == "postmark":
        page.fill("#stamp-word", "앉" * 4)
        page.fill("#message", "출" * 18)
    else:
        page.fill("#sentence", "앉" * 18)
        page.locator(".tile").first.click()
        expect(page.locator("#answers")).to_be_hidden()
    page.emulate_media(media="print")
    expect(page.locator("input").first).to_be_hidden()
    if slug == "postmark":
        assert page.locator(".slip").evaluate_all(
            "all => all.length===2 && all.every(el => Math.abs(el.offsetWidth * 25.4/96 - 76)<0.3)"
        )
        expect(page.locator(".scale")).to_be_visible()
    else:
        expect(page.locator("#answers")).to_be_visible()
        expect(page.locator("#key .target")).to_have_count(18)
        assert page.locator(".tile").first.evaluate(
            "el => getComputedStyle(el, '::after').content === getComputedStyle(el.nextElementSibling, '::after').content"
        )
    pdf = page.pdf(prefer_css_page_size=True, print_background=True)
    assert len(re.findall(rb"/Type\s*/Page\b", pdf)) == 1
