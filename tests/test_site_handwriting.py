"""두 모양으로 쓰기에서 시작해 모양 우선순위, 복원, 공유, 글꼴 파일을 실제 브라우저에서 검사한다."""

import json
from math import cos, pi, sin
from urllib.parse import urljoin

import pytest
from playwright.sync_api import expect

from test_site_font_files import ink


def start(page, server_url):
    page.goto(urljoin(server_url, "handwriting.html"))
    expect(page.locator("#hw-editor")).to_be_visible()


def draw(page, points):
    pad = page.locator("#hw-ink")
    pad.scroll_into_view_if_needed()
    box = pad.bounding_box()
    for i, (x, y) in enumerate(points):
        page.mouse.move(box["x"] + x * box["width"] / 100, box["y"] + y * box["height"] / 100, steps=2)
        if not i:
            page.mouse.down()
    page.mouse.up()


def choose(page, key):
    page.locator(f'#hw-slots [data-key="{key}"]').click()


def sample(page):
    page.locator("#hw-sample").click()
    page.locator("#hw-next").click()
    page.locator("#hw-sample").click()
    expect(page.locator("#hw-ready")).to_contain_text("11,172자")


def save_file(page):
    page.locator("#hw-files-open").click()
    with page.expect_download() as download:
        page.locator("#hw-save").click()
    page.locator("#hw-files [data-close]").click()
    return download.value


def open_letter(page, char):
    page.locator("#hw-atlas-open").click()
    page.locator("#hw-char").fill(char)
    page.locator("#hw-char").press("Enter")
    expect(page.locator("#hw-origin-char")).to_contain_text(char)
    page.locator("#hw-whole").click()


def test_handwriting_two_real_shapes_then_live_strokes(page, server_url):
    start(page, server_url)
    expect(page.locator("#hw-slots button")).to_have_count(2)
    expect(page.locator("#hw-state")).to_contain_text("견본")
    expect(page.locator('button[data-mode="common"]')).to_be_disabled()
    # 순서를 바꾸고 미리 입력해도 두 칸만 갖추면 바로 사용할 수 있다.
    choose(page, "ㅇ")
    draw(page, [(50 + 35 * sin(i * pi / 10), 50 - 35 * cos(i * pi / 10)) for i in range(21)])
    page.locator("#hw-text").fill("엄마 고마워")
    expect(page.locator("#hw-ready-actions")).to_be_hidden()
    page.locator("#hw-next").click()
    draw(page, [(8, 52), (50, 51), (92, 47)])
    expect(page.locator("#hw-slots button")).to_have_count(8)
    expect(page.locator("#hw-ready")).to_contain_text("11,172자")
    expect(page.locator("#hw-count")).to_have_text("직접 그린 모양 2개")
    expect(page.locator("#hw-export-open")).to_be_enabled()
    page.locator("#hw-strategy").select_option("mine")
    assert page.locator("[data-suggest]").evaluate_all(
        "nodes => nodes.map(b => [b.dataset.suggest, b.lastElementChild.textContent])"
    ) == [["ㆍ", "5곳"], ["ㅣ", "4곳"], ["ㅁ", "3곳"], ["ㄱ", "1곳"]]

    choose(page, "ㅁ")
    draw(page, [(20, 15), (16, 85), (78, 85)])
    draw(page, [(20, 16), (84, 12), (78, 88)])
    expect(page.locator("#hw-ink path")).to_have_count(2)
    expect(page.locator("#hw-impact")).to_contain_text("3곳")
    expect(page.locator('#hw-now [data-cell="ㅁ"]')).to_have_count(3)
    expect(page.locator('#hw-slots [data-key="ㅁ"]')).to_have_attribute("aria-pressed", "true")
    page.locator("#hw-compare-open").click()
    expect(page.locator('#hw-before [data-cell="ㅁ"]')).to_have_count(0)
    page.locator("#hw-before-kind").select_option("previous")
    expect(page.locator('#hw-before [data-cell="ㅁ"]')).to_have_count(3)
    page.locator("#hw-compare [data-close]").click()
    page.locator("#hw-undo").click()
    expect(page.locator("#hw-ink path")).to_have_count(1)
    page.locator("#hw-redo").click()
    expect(page.locator("#hw-ink path")).to_have_count(2)
    page.locator("#hw-erase").click()
    expect(page.locator('#hw-now [data-cell="ㅁ"]')).to_have_count(0)
    page.locator("#hw-undo").click()
    expect(page.locator('#hw-now [data-cell="ㅁ"]')).to_have_count(3)

    # 새 밑바탕 획을 긋기 전에는 원래 글꼴을 그대로 둔다.
    choose(page, "ㅡ")
    old = page.locator('#hw-now [data-cell="ㅡ"] path').first.get_attribute("d")
    page.locator("#hw-erase").click()
    expect(page.locator('#hw-now [data-cell="ㅡ"] path').first).to_have_attribute("d", old)
    page.locator("#hw-erase").click()
    expect(page.locator("#hw-save-status")).to_contain_text("저장했어요")
    page.reload()
    expect(page.locator("#hw-count")).to_have_text("직접 그린 모양 3개")
    page.locator("#hw-text").fill("봄날")
    expect(page.locator('#hw-now [data-cell="ㅁ"]')).to_have_count(1)
    choose(page, "ㅅ")
    draw(page, [(48, 17), (42, 63), (8, 88)])
    expect(page.locator("#hw-extra")).to_be_visible()
    expect(page.locator("#hw-text")).to_have_value("봄날")


def test_handwriting_recommendations_follow_visible_materials(page, server_url):
    start(page, server_url)
    result = page.evaluate("""() => {
      const G = HandwritingGuide;
      const sequence = (mode, withFinal = false) => {
        const pen = HandwritingProject.samplePen(4);
        const list = [];
        for (let i = 0; i < 8; i++) {
          const [row] = G.forPen(pen).rank(mode, { strategy: "balanced", text: "", withFinal });
          pen.cells[row.key] = pen.cells["ㅡ"];
          if (withFinal) pen.reuse.push(row.key);
          list.push(row.key);
        }
        return list;
      };
      const pen = HandwritingProject.samplePen(4);
      pen.cells["종ㅁ"] = pen.cells["ㅇ"];
      pen.cells["마"] = pen.cells["ㅡ"];
      const model = G.forPen(pen);
      const hit = model.rank("common", { strategy: "mine", text: "엄마가 마음을 담아" }).find(row => row.key === "ㅁ");
      const closed = model.rank("letter", { strategy: "mine", range: "closed", text: "삶 ".repeat(15000) });
      return {
        simple: G.forPen(HandwritingProject.samplePen(4)).rank("simple", { strategy:"mine", text:"엄마 고마워" })[0].key,
        common: sequence("common"), role: sequence("role").slice(0, 6),
        base: sequence("letter"), extended: sequence("letter", true),
        hit: hit.hits, closed: [closed[0].key, closed[0].hits], total: closed.length
      };
    }""")
    assert result == {
        "simple": "ㅁ", "common": list("ㄴㅅㅏㄱㄹㅓㅗㅈ"), "role": ["ㅏ", "초ㅅ", "초ㄴ", "ㅓ", "종ㄴ", "ㅗ"],
        "base": list("이다고에의하로서"), "extended": list("이하으다저고느서"),
        "hit": 0, "closed": ["삶", 15000], "total": 10773,
    }


def test_handwriting_role_and_whole_override(page, server_url):
    start(page, server_url)
    sample(page)
    page.locator('button[data-mode="common"]').click()
    page.locator("#hw-find-open").click()
    expect(page.locator("#hw-find-list [data-key]")).to_have_count(40 + 1 + 11)
    page.locator('#hw-find-list [data-key="ㅁ"]').click()
    draw(page, [(15, 15), (85, 15), (85, 85), (15, 85), (15, 15)])
    page.locator('button[data-mode="role"]').click()
    page.locator("#hw-find-open").click()
    expect(page.locator("#hw-find-list [data-key]")).to_have_count(67)
    page.locator('#hw-find-list [data-key="종ㅁ"]').click()
    draw(page, [(25, 25), (90, 15), (75, 85), (10, 85), (25, 25)])
    expect(page.locator('#hw-now [data-cell="ㅁ@jong"]')).to_have_count(1)
    expect(page.locator('#hw-now [data-cell="ㅁ"]')).to_have_count(2)
    page.locator('#hw-now [part="glyph"][data-source="엄"]').click()
    expect(page.locator("#hw-origin-detail")).to_contain_text("직접 그린 종성 ㅁ")
    page.locator("#hw-atlas [data-close]").click()
    page.locator("#hw-erase").click()
    expect(page.locator('#hw-now [data-cell="ㅁ"]')).to_have_count(3)

    page.locator("#hw-text").fill("가각간값")
    page.locator('button[data-mode="letter"]').click()
    page.locator("#hw-find-open").click()
    page.locator("#hw-find-list select").select_option("ㅣ")
    assert page.locator("#hw-find-list .hw-index-grid").first.locator("button").all_inner_texts()[:7] == list("기니디리미비시")
    page.locator('#hw-find-list [data-key="기"]').first.click()
    open_letter(page, "가")
    draw(page, [(8, 20), (60, 16), (35, 85)])
    draw(page, [(83, 12), (79, 84)])
    expect(page.locator('#hw-now [data-pen-layer="가"]')).to_have_count(1)
    page.locator("#hw-extend-open").click()
    expect(page.locator('#hw-reuse-one [data-pen-layer="가"]')).to_have_count(1)
    expect(page.locator('#hw-reuse-all [data-pen-layer="가"]')).to_have_count(4)
    expect(page.locator('#hw-reuse-all [data-source="값"] [data-jamo-role="jongseong"]').first).to_be_visible()
    page.locator("#hw-reuse-on").click()
    expect(page.locator('#hw-now [data-pen-layer="가"]')).to_have_count(4)
    open_letter(page, "간")
    draw(page, [(12, 12), (88, 44), (22, 78)])
    expect(page.locator('#hw-now [data-pen-layer="간"]')).to_have_count(1)
    expect(page.locator('#hw-now [data-pen-layer="가"]')).to_have_count(3)
    choose_from = page.locator("#hw-find-open")
    choose_from.click()
    page.locator('[data-find="common"]').click()
    page.locator('#hw-find-list [data-key="ㄱ"]').click()
    draw(page, [(14, 18), (88, 10), (76, 78)])
    expect(page.locator('#hw-now [data-pen-layer="간"]')).to_have_count(1)
    expect(page.locator("#hw-impact")).to_contain_text("1곳")
    page.locator("#hw-atlas-open").click()
    page.locator("#hw-char").fill("힣")
    page.locator("#hw-char").press("Enter")
    expect(page.locator("#hw-atlas-grid button")).to_have_count(28)
    expect(page.locator('#hw-atlas-grid [data-char="힣"]')).to_have_attribute("aria-pressed", "true")
    expect(page.locator("#hw-atlas-note")).to_contain_text("399 / 399")
    page.locator("#hw-next-group").click()
    expect(page.locator('#hw-atlas-grid [data-char="가"]')).to_be_visible()
    page.locator("#hw-atlas [data-close]").click()
    page.locator("#hw-studio").click()
    expect(page.locator("#hw-confirm-description")).to_contain_text("한 자씩 그린 2자")
    page.locator("#hw-confirm [data-close]").first.click()
    saved = save_file(page)
    project = json.loads(saved.path().read_text())
    assert project["reuse"] == ["가"]
    assert {"가", "간", "ㄱ"} <= set(project["cells"])
    page.locator("#hw-files-open").click()
    page.locator("#hw-file").set_input_files(saved.path())
    expect(page.locator("#hw-separate")).to_be_visible()
    expect(page.locator('#hw-now [data-pen-layer="간"]')).to_have_count(1)
    expect(page.locator('#hw-now [data-pen-layer="가"]')).to_have_count(3)


def test_handwriting_edit_file_and_read_only_link(page, server_url):
    start(page, server_url)
    page.locator("#hw-text").fill("내 초안")
    page.locator("#hw-sample").click()
    saved = save_file(page)
    assert saved.suggested_filename.endswith(".pen.json")
    assert list(json.loads(saved.path().read_text())["cells"]) == ["ㅡ"]
    page.locator("#hw-next").click()
    page.locator("#hw-sample").click()
    page.locator("#hw-text").fill("보낼 글과 내 모양")
    page.locator("#hw-share-open").click()
    page.locator("#hw-copy").click()
    expect(page.locator("#hw-url")).to_have_value(urljoin(server_url, "handwriting.html"))
    page.locator('[name="hw-share-type"][value="result"]').check()
    expect(page.locator("#hw-share-text")).to_have_text("보낼 글과 내 모양")
    page.locator("#hw-copy").click()
    expect(page.locator("#hw-url")).to_be_visible()
    address = page.locator("#hw-url").input_value()
    assert "#h1=" in address and "모양" not in address
    page.locator("#hw-share [data-close]").click()
    page.locator("#hw-text").fill("이 기기의 기존 초안")
    expect(page.locator("#hw-save-status")).to_contain_text("저장했어요")
    page.goto(address)
    expect(page.locator("#hw-read-text")).to_have_text("보낼 글과 내 모양")
    expect(page.locator("#hw-editor")).to_be_hidden()
    page.locator("#hw-adopt").click()
    expect(page.locator("#hw-separate")).to_be_visible()
    page.locator("#hw-text").fill("사본의 문장")
    page.reload()
    expect(page.locator("#hw-text")).to_have_value("사본의 문장")
    page.locator("#hw-separate a").click()
    expect(page.locator("#hw-text")).to_have_value("이 기기의 기존 초안")
    page.locator("#hw-files-open").click()
    page.locator("#hw-file").set_input_files({
        "name": "잘못된파일.json", "mimeType": "application/json", "buffer": b'{"v":1,"cells":{"a":42}}',
    })
    expect(page.locator("#hw-file-status")).not_to_be_empty()
    page.locator("#hw-file").set_input_files(saved.path())
    expect(page.locator("#hw-separate")).to_be_visible()
    expect(page.locator("#hw-text")).to_have_value("내 초안")
    expect(page.locator("#hw-count")).to_contain_text("견본 1개")
    expect(page.locator("#hw-ready-actions")).to_be_hidden()
    page.locator("#hw-adopt-local").click()
    page.locator("#hw-confirm-yes").click()
    expect(page.locator("#hw-separate")).to_be_hidden()
    page.reload()
    expect(page.locator("#hw-text")).to_have_value("내 초안")


def test_handwriting_font_files_keep_own_letter(page, server_url):
    start(page, server_url)
    sample(page)
    page.locator("#hw-text").fill("초종값")
    page.locator("#hw-export-open").click()
    page.locator("#hw-family").fill("내 손글씨")
    expect(page.locator("#hw-coverage")).to_have_value("full")
    page.locator("#hw-coverage").select_option("text")

    def get_font(extension):
        with page.expect_download() as saved:
            page.locator("#hw-" + extension).click()
        assert saved.value.suggested_filename == "내 손글씨." + extension
        return saved.value.path().read_bytes()

    page.locator("#hw-build").click()
    expect(page.locator("#hw-ttf")).to_be_visible()
    first = ink(page, get_font("ttf"), "초종값")
    assert all(first)
    page.locator("#hw-export [data-close]").click()
    for char in "초종":
        open_letter(page, char)
        draw(page, [(12, 85), (86, 10)])
    page.locator("#hw-export-open").click()
    page.locator("#hw-build").click()
    expect(page.locator("#hw-export-status")).to_contain_text("3자")
    updated = ink(page, get_font("ttf"), "초종값")
    assert updated[0] != first[0] and updated[1] != first[1] and updated[2] == first[2]
    if page.evaluate("typeof CompressionStream === 'function'"):
        assert ink(page, get_font("woff"), "초종값") == updated


@pytest.mark.parametrize("engine", ["browser", "webkit", "firefox"])
def test_handwriting_small_screen_demo_and_keyboard(request, engine, server_url):
    with request.getfixturevalue(engine).new_page(viewport={"width": 390, "height": 844}, reduced_motion="reduce") as page:
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        start(page, server_url)
        page.locator("#hw-ink").focus()
        for key in ["ArrowLeft", "Space", "ArrowRight", "ArrowRight", "Space"]:
            page.keyboard.press(key)
        expect(page.locator("#hw-count")).to_contain_text("직접 그린 모양 1개")
        page.locator("#hw-next").click()
        page.locator("#hw-sample").click()
        page.locator("#hw-start-demo").click()
        expect(page.locator("#hw-demo-comparison")).to_be_visible()
        page.locator('[data-step="6"]').click()
        expect(page.locator('#hw-demo-line [data-cell="ㅅ"]')).to_have_count(1)
        page.locator("#hw-play").click()
        expect(page.locator("#hw-play")).to_have_text("멈추기")
        page.locator("#hw-play").click()
        page.locator("#hw-demo-return").click()
        expect(page.locator("#hw-count")).to_have_text("직접 그린 모양 1개 · 견본 1개")
        page.locator("#hw-start-demo").click()
        page.locator("#hw-demo-use").click()
        expect(page.locator("#hw-count")).to_have_text("직접 그린 모양 0개 · 견본 8개")
        page.locator("#hw-separate a").click()
        expect(page.locator("#hw-count")).to_have_text("직접 그린 모양 1개 · 견본 1개")
        page.locator("#hw-atlas-open").click()
        for width, height in [(320, 640), (390, 844), (740, 320), (855, 710), (1360, 960)]:
            page.set_viewport_size({"width": width, "height": height})
            assert page.evaluate("""() => {
              const atlas = document.querySelector('#hw-atlas');
              const cell = atlas.querySelector('font-kku [part="glyph"]');
              return document.body.scrollWidth <= innerWidth && atlas.scrollWidth <= atlas.clientWidth + 1
                && cell.getBoundingClientRect().height >= 20;
            }"""), (width, height)
        assert not errors


def test_handwriting_clock_and_demo_preserve_the_draft(page, server_url):
    page.clock.install()
    start(page, server_url)
    page.locator("#hw-text").fill("오늘, 나의 한글.")
    page.locator("#hw-start-demo").click()
    expect(page.locator('[data-step="2"]')).to_have_attribute("aria-pressed", "true")
    page.locator("#hw-play").click()
    page.clock.fast_forward(6000)
    expect(page.locator('[data-step="2"]')).to_have_attribute("aria-pressed", "true")
    page.locator("#hw-play").click()
    for step in range(3, 9):
        page.clock.fast_forward(2400)
        expect(page.locator(f'[data-step="{step}"]')).to_have_attribute("aria-pressed", "true")
    expect(page.locator('#hw-demo-line [data-cell="ㅁ"]')).to_have_count(2)
    page.clock.fast_forward(2400)
    expect(page.locator("#hw-demo-comparison")).to_be_visible()
    expect(page.locator("#hw-play")).to_have_text("다시 보기")
    page.locator("#hw-demo-return").click()
    expect(page.locator("#hw-text")).to_have_value("오늘, 나의 한글.")
    expect(page.locator("#hw-count")).to_have_text("직접 그린 모양 0개")
    page.locator("#hw-rotate").click()
    page.locator("#hw-rotate").click()
    page.locator("#hw-personal").click()
    expect(page.locator("#hw-text")).to_have_value("오늘, 나의 한글.")
    page.locator("#hw-rotate").click()
    page.locator("#hw-sample").click()
    expect(page.locator("#hw-save-status")).to_contain_text("저장했어요")
    page.reload()
    expect(page.locator("#hw-text")).to_have_value("오늘, 나의 한글.")


def test_handwriting_storage_unavailable_and_oversized_result(page, server_url):
    page.add_init_script("Object.defineProperty(window, 'indexedDB', {get(){throw new Error('unavailable')}})")
    start(page, server_url)
    expect(page.locator("#hw-alert")).to_contain_text("편집 파일")
    sample(page)
    sentence = "큰글씨" * 19000
    page.locator("#hw-text").fill(sentence)
    expect(page.locator("#hw-preview-limit")).to_be_visible()
    page.locator("#hw-share-open").click()
    page.locator('[name="hw-share-type"][value="result"]').check()
    page.locator("#hw-copy").click()
    expect(page.locator("#hw-copy-status")).to_contain_text("파일")
    expect(page.locator("#hw-url")).to_be_hidden()
    page.locator("#hw-share [data-close]").click()
    assert json.loads(save_file(page).path().read_text())["text"] == sentence


def test_handwriting_all_syllables_in_an_editable_copy(page, server_url):
    start(page, server_url)
    page.evaluate("""() => {
      const pen = HandwritingProject.samplePen(2, "가힣");
      for (let i=0; i < 11172; i++) pen.cells[String.fromCharCode(0xac00 + i)] = pen.cells["ㅇ"];
      KkuTools.send("handwriting.html", { pen, text: pen.text });
    }""")
    expect(page.locator("#hw-separate")).to_be_visible()
    expect(page.locator('#hw-now [data-pen-layer="힣"]')).to_have_count(1)
    page.locator("#hw-text").fill("여름날")
    expect(page.locator('#hw-now [data-pen-layer]')).to_have_count(3)
    page.locator("#hw-atlas-open").click()
    expect(page.locator('#hw-atlas [data-pen-layer]')).to_have_count(28)


def test_handwriting_full_font_survives_ink_highlight_expiry(page, server_url):
    start(page, server_url)
    sample(page)
    page.locator("#hw-text").fill("엄마")
    choose(page, "ㅁ")
    draw(page, [(18, 14), (18, 80), (78, 82), (84, 14), (18, 14)])
    cell = page.locator('#hw-now [data-cell="ㅁ"]').first
    normal = cell.evaluate("el => getComputedStyle(el.parentElement).color")
    expect(cell).not_to_have_css("color", normal)
    page.locator("#hw-export-open").click()
    expect(page.locator("#hw-coverage")).to_have_value("full")
    page.locator("#hw-build").click()
    # 강조를 거둘 때 문서 스타일을 건드리면 전체 글꼴의 다음 묶음에서 중단된다.
    expect(page.locator("#hw-state")).to_contain_text("바꾼 부분")
    expect(page.locator("#hw-state")).to_have_text("내 글씨", timeout=15000)
    expect(cell).to_have_css("color", normal)
    expect(page.locator("#hw-build")).to_be_enabled(timeout=180000)
    expect(page.locator("#hw-export-status")).to_contain_text("11,223")
    shapes = []
    for ext in ["ttf", "woff"]:
        with page.expect_download() as saving:
            page.locator("#hw-" + ext).click()
        assert saving.value.suggested_filename.endswith("." + ext)
        shapes.append(ink(page, saving.value.path().read_bytes(), "가힣ㅁ엄마"))
    assert all(shapes[0]) and shapes[0] == shapes[1]


@pytest.mark.parametrize("engine", ["browser", "firefox", "webkit"])
def test_handwriting_draw_as_soon_as_a_cell_is_chosen(request, engine, server_url):
    """글자 찾기를 닫은 직후, 화면에 보이는 연습장에 바로 그어도 첫 획이 도망가지 않는다."""
    with request.getfixturevalue(engine).new_page(viewport={"width": 1280, "height": 720}) as page:
        start(page, server_url)
        sample(page)
        page.locator("#hw-text").fill("가각간값")
        page.locator('button[data-mode="letter"]').click()
        # 위로 더 움직일 여지가 있는 위치에서 전체 글자를 선택한다.
        page.evaluate("""() => {
          const pad = document.querySelector('#hw-ink');
          window.scrollTo({top: scrollY + pad.getBoundingClientRect().top - 110, behavior: 'instant'});
        }""")
        open_letter(page, "간")
        ink = page.locator("#hw-ink")
        box = ink.bounding_box()
        assert 0 <= box["y"] and box["y"] + box["height"] <= 720, box
        # scroll_into_view_if_needed()를 먼저 부르면 이미 움직임이 끝난 뒤에만 그리게 된다.
        x, y = box["x"], box["y"]
        w, h = box["width"], box["height"]
        page.mouse.move(x + w * .12, y + h * .12, steps=2)
        page.mouse.down()
        page.mouse.move(x + w * .88, y + h * .44, steps=3)
        page.mouse.move(x + w * .22, y + h * .78, steps=3)
        page.mouse.up()
        expect(page.locator('#hw-now [data-pen-layer="간"]')).to_have_count(1)
        assert ink.bounding_box()["y"] == pytest.approx(y, abs=1)
        end = ink.locator("path").evaluate("p => p.getPointAtLength(p.getTotalLength()).y")
        assert end == pytest.approx(78, abs=1)
