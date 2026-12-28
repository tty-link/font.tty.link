"""상세 소개의 작은 화면, 편집 초안, 문장과 웹 견본을 함께 확인한다."""

import json
from urllib.parse import parse_qs, urlsplit

from playwright.sync_api import expect

from playwright_smoke import ROOT_DIR
from test_site_preserve import engine_page


def open_guide(page, server_url, topic="build"):
    page.emulate_media(reduced_motion="reduce")
    page.goto(server_url.replace("index.html", f"about.html#world=universe&topic={topic}"))
    expect(page.locator(f"[data-about-topics] [data-topic={topic}]")).to_have_attribute("aria-current", "location")


def test_detail_edit_from_last_topic(page, server_url):
    page.set_viewport_size({"width": 320, "height": 640})
    open_guide(page, server_url, "use")
    page.click("[data-maker-set=draw]")
    top = page.locator(".k-fontbar").bounding_box()
    cells = page.locator("[data-maker-cells]").bounding_box()
    assert cells["y"] >= top["y"] + top["height"]
    expect(page.locator("[data-maker-canvas]")).to_be_in_viewport(ratio=1)
    expect(page.locator("[data-maker-done]")).to_be_in_viewport(ratio=1)
    page.locator("[data-maker-cell='ㅁ']").click()
    assert parse_qs(urlsplit(page.url).fragment) == {
        "world": ["universe"], "anchor": ["maker-draw"], "cell": ["ㅁ"]
    }
    page.reload()
    expect(page.locator("[data-maker-pad-title]")).to_contain_text("ㅁ")
    page.click("[data-maker-done]")
    expect(page.locator("[data-maker-cell='ㅁ']")).to_be_focused()
    assert page.url.endswith("#world=universe&topic=build")


def test_detail_interrupted_stroke_and_unavailable_storage(page, server_url):
    page.add_init_script("""Object.defineProperty(window, 'localStorage', {
        get() { throw Error('storage unavailable'); }
    })""")
    open_guide(page, server_url)
    page.click("[data-maker-set=draw]")
    original = page.evaluate("FontKkuLanding.state().cells")
    canvas = page.locator("[data-maker-canvas]")
    canvas.evaluate("node => node.addEventListener('pointerdown', e => node.dataset.pid=e.pointerId)")
    box = canvas.bounding_box()
    page.mouse.move(box["x"] + 20, box["y"] + 24)
    page.mouse.down()
    canvas.dispatch_event("pointercancel", {"pointerId": int(canvas.get_attribute("data-pid"))})
    page.mouse.up()
    assert page.evaluate("FontKkuLanding.state().cells") == original
    page.mouse.down()
    page.mouse.move(box["x"] + 180, box["y"] + 54, steps=4)
    page.mouse.up()
    drawing = page.evaluate("FontKkuLanding.state().cells")
    assert drawing["ㄱ"] != original["ㄱ"]
    page.click("[data-maker-cap=butt]")
    expect(page.locator("[data-draft-status]")).to_contain_text("이 화면에서만")
    page.click("[data-maker-set=claude-pen-1]")
    page.click("[data-maker-cap=round]")
    page.click("[data-maker-set=draw]")
    assert page.evaluate("FontKkuLanding.state().cells") == drawing
    assert page.evaluate("FontKkuLanding.state().cap") == "butt"
    page.once("dialog", lambda dialog: dialog.dismiss())
    page.click("[data-maker-forget]")
    assert page.evaluate("FontKkuLanding.state().cells") == drawing


def test_detail_other_tab_draft_preserved(browser, server_url):
    with browser.new_context() as context:
        first = context.new_page()
        second = context.new_page()
        for tab in [first, second]:
            open_guide(tab, server_url)
            tab.click("[data-maker-set=draw]")
        first.click("[data-maker-clear]")
        stored = "localStorage.getItem('font-kku:landing-draft')"
        saved = first.evaluate(stored)
        assert saved
        second.click("[data-maker-cap=butt]")
        assert second.evaluate(stored) == saved
        second.click("[data-maker-cell='ㅁ']")
        second.click("[data-maker-clear]")
        expect(second.locator("[data-draft-status]")).to_contain_text("이 화면에서만")
        assert second.evaluate(stored) == saved
        second.once("dialog", lambda dialog: dialog.accept())
        second.click("[data-maker-forget]")
        assert second.evaluate(stored) == saved


def test_detail_draft_restores_width_cap_and_older_cells(engine_page, server_url):
    page = engine_page
    open_guide(page, server_url)
    page.click("[data-maker-set=draw]")
    page.click("[data-maker-clear]")
    page.locator("[data-maker-width]").evaluate("e=>{e.value=.065;e.dispatchEvent(new Event('input'))}")
    page.click("[data-maker-cap=butt]")
    saved = page.evaluate("JSON.parse(localStorage.getItem('font-kku:landing-draft'))")
    assert saved["v"] == 1 and saved["cap"] == "butt" and saved["width"] == "0.065em"
    assert "ㄱ" not in saved["cells"]
    page.reload()
    expect(page.locator("[data-maker-cap=butt]")).to_have_attribute("aria-pressed", "true")
    expect(page.locator("[data-maker-host] [part=vector]").first).to_have_css("stroke-linecap", "butt")
    assert page.evaluate("FontKkuLanding.state().cells") == saved["cells"]
    assert page.evaluate("FontKkuLanding.state().width") == saved["width"]
    assert 'cap: "butt", join: "miter"' in page.evaluate("FontKkuLanding.pageCode()")
    del saved["cap"]
    page.evaluate("d=>localStorage.setItem('font-kku:landing-draft',JSON.stringify(d))", saved)
    page.reload()
    expect(page.locator("[data-maker-cap=round]")).to_have_attribute("aria-pressed", "true")
    assert page.evaluate("FontKkuLanding.state().cells") == saved["cells"]
    assert page.evaluate("JSON.parse(localStorage.getItem('font-kku:landing-draft'))") == saved


def test_detail_example_and_export_match(page, server_url):
    open_guide(page, server_url)
    text = "봄밤에 꿈을 꾸다 " * 6
    page.fill("#maker-line", text)
    page.click("[data-try-paint=seal]")
    page.click("[data-maker-vary]")
    expect(page.locator("[data-fix-example]")).to_be_visible()
    expect(page.locator("[data-web-limit]")).to_be_visible()
    expect(page.locator("[data-web-host]")).to_have_attribute("data-source", text[:40])
    expect(page.locator("[data-web-host]")).to_have_attribute("data-fy-jamo-seeds", "true")
    expect(page.locator(".k-web-stage")).to_have_css("background-color", "rgb(191, 35, 52)")
    code = page.locator("[data-web-code]").text_content()
    assert text in code and "#bf2334" in code and "kku-vary-ink" in code
    page.click("[data-fix-example] a")
    expect(page.locator("#maker-line")).to_be_focused()
    page.wait_for_url("**/about.html#world=universe&anchor=maker-line", timeout=5000)
    page.fill("#maker-line", "소소한 일상")
    expect(page.locator("[data-fix-example]")).to_be_hidden()
    expect(page.locator("[data-fix-host]")).to_have_attribute("data-source", "소소한 일상")
    expect(page.locator("[data-web-limit]")).to_be_hidden()


def test_detail_file_uses_selected_answer_and_raw_input(page, server_url):
    page.set_viewport_size({"width": 320, "height": 640})
    open_guide(page, server_url, "export")
    expect(page.locator("[data-ff-ttf]")).to_be_in_viewport(ratio=1)
    expect(page.locator("[data-about-topics] a")).to_have_count(6)
    page.click("[data-about-topics] [data-topic=make]")
    page.click('[data-ai-preset="1"]')
    page.click(".ab-answer-file")
    assert page.url.endswith("#world=universe&topic=export")
    expect(page.locator("[data-maker-tabs] [aria-selected=true]")).to_have_attribute("data-maker-set", "claude-brush-1")
    expect(page.locator("[data-file-host]")).to_have_attribute("jamo-set", "claude-brush-1")
    assert page.locator(".k-fontbar-inner").evaluate("bar => bar.scrollWidth <= bar.clientWidth")
    page.fill("#maker-line", "마음과 값" * 10)
    expect(page.locator("[data-file-short]")).to_be_visible()
    expect(page.locator("[data-file-host]")).to_have_attribute("data-source", ("마음과 값" * 10)[:40])
    page.fill("#maker-line", "")
    page.click("[data-maker-export]")
    expect(page.locator("[data-file-blank]")).to_be_visible()
    page.locator("[data-ff-scope]").select_option("text")
    page.click("[data-ff-ttf]")
    expect(page.locator("[data-ff-status]")).to_contain_text("한글")
    page.click("[data-maker-set=claude-balloon-2]")
    expect(page.locator("[data-file-host]")).to_have_attribute("jamo-set", "claude-balloon-2")
    expect(page.locator("[data-ff-status]")).to_be_empty()
    expect(page.locator("[data-maker-extra]")).to_have_count(0)


def test_detail_empty_drawing_cannot_export_old_strokes(page, server_url):
    open_guide(page, server_url)
    for key in page.evaluate("FontKkuLanding.ORDER"):
        page.click(f'[data-maker-cell="{key}"]')
        page.click("[data-maker-clear]")
    page.click("[data-maker-done]")
    for selector in ["[data-maker-copy]", "[data-maker-download]", '[data-copy="#web-code"]', "[data-fullcheck]"]:
        expect(page.locator(selector)).to_be_disabled()
    expect(page.locator("[data-jamomap-grid] font-kku")).to_have_count(0)
    expect(page.locator("[data-web-code]")).to_have_text("")
    for selector in ["[data-maker-studio]", "[data-about-studio]"]:
        link = page.locator(selector)
        assert link.get_attribute("href") is None
        link.evaluate("a=>a.click()")
    assert page.evaluate("localStorage.getItem('font-kku:studio-handoff')") is None
    page.click("[data-about-topics] [data-topic=export]")
    expect(page.locator("[data-file-empty]")).to_be_visible()
    expect(page.locator("[data-font-files]")).to_be_hidden()
    page.click("[data-maker-set=claude-pen-1]")
    expect(page.locator("[data-file-empty]")).to_be_hidden()
    expect(page.locator("[data-ff-ttf]")).to_be_visible()
    expect(page.locator("[data-maker-studio]")).to_have_attribute("href", "./font-studio.html#draw")
    expect(page.locator("[data-web-code]")).to_contain_text("registerJamo")
    page.click("[data-maker-set=draw]")
    page.reload()
    expect(page.locator("[data-maker-cell][data-empty=true]")).to_have_count(8)
    expect(page.locator("[data-maker-download]")).to_be_disabled()
    box = page.locator("[data-maker-canvas]").bounding_box()
    page.mouse.move(box["x"] + 20, box["y"] + 24)
    page.mouse.down()
    page.mouse.move(box["x"] + 110, box["y"] + 54, steps=4)
    page.mouse.up()
    expect(page.locator("[data-maker-download]")).to_be_enabled()
    expect(page.locator("[data-fullcheck]")).to_be_enabled()
    assert len(page.evaluate("Object.keys(FontKkuLanding.state().cells)")) == 1


def test_detail_new_stroke_stops_old_proof(page, server_url):
    open_guide(page, server_url)
    page.click("[data-maker-set=draw]")
    assert page.evaluate("""() => {
      const button = document.querySelector("[data-fullcheck]");
      button.click();
      const running = button.disabled && !!document.querySelector(".k-fullcheck-probe");
      document.querySelector("[data-maker-clear]").click();
      return running && !button.disabled && !document.querySelector(".k-fullcheck-probe");
    }""")
    expect(page.locator("[data-fullcheck-out]")).to_contain_text("다시 세어")
    expect(page.locator("[data-fullcheck-sample] font-kku")).to_have_count(0)


def open_pen_copy(page):
    expect(page.locator("[data-maker-pen]")).to_be_hidden()
    page.click('[data-maker-set="claude-balloon-2"]')
    page.click("[data-maker-set=draw]")
    page.click('[data-maker-cell="ㄱ"]')
    pad = page.locator("[data-maker-canvas]")
    pad.scroll_into_view_if_needed()
    box = pad.bounding_box()
    page.mouse.move(box["x"] + 20, box["y"] + 24)
    page.mouse.down()
    page.mouse.move(box["x"] + 120, box["y"] + 32, steps=5)
    page.mouse.move(box["x"] + 110, box["y"] + 112, steps=5)
    page.mouse.up()
    page.click("[data-maker-done]")
    page.fill("#maker-line", "봄 소풍 · 원문 " * 9)
    page.locator("[data-maker-width]").evaluate("""el => {
      el.value = "0.125"; el.dispatchEvent(new Event("input", {bubbles:true}));
    }""")
    page.click('[data-maker-cap="butt"]')
    page.click("[data-maker-vary]")
    assert page.evaluate("!window.PenKit && !window.FontStudioDrawModel")
    page.click("[data-maker-pen] summary")
    expect(page.locator("[data-maker-pen]")).to_contain_text("둥근 획 끝")
    expect(page.locator("[data-maker-pen-file]")).to_be_enabled()
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")


def download_pen_copy(page):
    with page.expect_download() as saved:
        page.click("[data-maker-pen-file]")
    assert saved.value.suggested_filename.endswith(".pen.json")
    file = json.loads(saved.value.path().read_bytes())
    assert file["stroke"] == 12.5 and file["text"] == "봄 소풍 · 원문 " * 9
    cells = page.evaluate("FontKkuLanding.state().cells")
    assert len(file["cells"]) == len(cells) == 8
    assert file["cells"]["ㄱ"] == cells["ㄱ"]
    assert "ellipse" in cells["ㅇ"]["shapes"][0]
    assert file["cells"]["ㅇ"]["shapes"] == [page.evaluate(
        "v => FontStudioDrawModel.ellipseData(...v)", cells["ㅇ"]["shapes"][0]["ellipse"]
    )]
    return file


def test_detail_drawing_continues_in_separate_pen_copy(engine_page, server_url):
    page = engine_page
    hand = server_url.replace("index.html", "handwriting.html")
    page.goto(hand)
    page.fill("#hw-text", "기존 손글씨")
    page.click("#hw-sample")
    expect(page.locator("#hw-save-status")).to_contain_text("저장했어요")
    open_guide(page, server_url)
    open_pen_copy(page)
    file = download_pen_copy(page)
    original = page.evaluate("localStorage.getItem('font-kku:landing-draft')")
    assert original
    page.click("[data-maker-pen-open]")
    page.wait_for_url("**/handwriting.html#from=*")
    expect(page.locator("#hw-text")).to_have_value(file["text"])
    expect(page.locator("#hw-separate")).to_be_visible()
    assert page.evaluate("KkuTools.receive().pen") == file
    page.fill("#hw-text", "손글씨에서 고침")
    page.reload()
    expect(page.locator("#hw-text")).to_have_value("손글씨에서 고침")
    page.goto(hand)
    expect(page.locator("#hw-text")).to_have_value("기존 손글씨")
    assert page.evaluate("localStorage.getItem('font-kku:landing-draft')") == original


def test_detail_pen_copy_retains_drawing_on_missing_cells_and_storage_failure(page, server_url):
    open_guide(page, server_url)
    open_pen_copy(page)
    previous = download_pen_copy(page)
    page.evaluate("""() => {
      const write = Storage.prototype.setItem;
      Storage.prototype.setItem = function(key, value) {
        if (this === sessionStorage && key.startsWith("font-kku:tools:")) throw Error("cannot save");
        write.call(this, key, value);
      };
    }""")
    page.click("[data-maker-pen-open]")
    expect(page.locator("[data-maker-pen-status]")).to_contain_text("사본을 열지 못했어요")
    assert download_pen_copy(page) == previous
    page.set_viewport_size({"width": 320, "height": 800})
    page.click('[data-maker-cell="ㅡ"]')
    # ㅡ의 설명이 길어지는 좁은 화면에서 누르는 도중에 단추가 밀리면 첫 클릭이 사라진다.
    page.click("[data-maker-clear]")
    expect(page.locator('[data-maker-cell="ㅡ"]')).to_have_attribute("data-empty", "true")
    page.click("[data-maker-done]")
    for button in ("open", "file"):
        page.click(f"[data-maker-pen-{button}]")
        expect(page.locator("[data-maker-pen-status]")).to_contain_text("가로선")
        assert "about.html" in page.url
    assert page.evaluate("FontKkuLanding.state().cells['ㄱ']") == previous["cells"]["ㄱ"]


def test_detail_pen_file_reopens_without_a_server(page):
    page.goto((ROOT_DIR / "about.html").resolve().as_uri())
    open_pen_copy(page)
    expect(page.locator("[data-maker-pen-open]")).to_be_hidden()
    file = download_pen_copy(page)
    page.goto((ROOT_DIR / "handwriting.html").resolve().as_uri())
    page.click("#hw-files-open")
    page.locator("#hw-file").set_input_files({
        "name":"eight.pen.json", "mimeType":"application/json", "buffer":json.dumps(file).encode()
    })
    expect(page.locator("#hw-text")).to_have_value(file["text"])
    expect(page.locator("#hw-separate")).to_be_visible()


def test_detail_retry_pen_copy_without_losing_the_drawing(page, server_url):
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    open_guide(page, server_url)
    page.click("[data-maker-set=draw]")
    page.click("[data-maker-done]")
    original = page.evaluate("FontKkuLanding.state().cells")
    page.route("**/lib/authoring/font-studio-util.js", lambda route: route.abort(), times=1)
    panel = page.locator("[data-maker-pen] summary")
    panel.click()
    expect(page.locator("[data-maker-pen-status]")).to_contain_text("다시 펼치")
    expect(page.locator("[data-maker-pen-open]")).to_be_disabled()
    assert page.evaluate("!window.FontStudioDrawModel && !window.PenKit")
    panel.click()
    panel.click()
    expect(page.locator("[data-maker-pen-open]")).to_be_enabled()
    assert page.evaluate("FontKkuLanding.state().cells") == original
    assert not errors
