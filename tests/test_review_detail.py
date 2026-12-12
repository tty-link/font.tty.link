"""상세 소개의 작은 화면, 편집 초안, 문장과 웹 견본을 함께 확인한다."""

from urllib.parse import parse_qs, urlsplit

from playwright.sync_api import expect
from test_site_smoke import browser, page, playwright_driver, server_url  # noqa: F401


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
    expect(page.locator("[data-draft-status]")).to_contain_text("이 화면에서만")
    page.click("[data-maker-set=claude-pen-1]")
    page.click("[data-maker-set=draw]")
    assert page.evaluate("FontKkuLanding.state().cells") == drawing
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
        second.click("[data-maker-cell='ㅁ']")
        second.click("[data-maker-clear]")
        expect(second.locator("[data-draft-status]")).to_contain_text("이 화면에서만")
        assert second.evaluate(stored) == saved
        second.once("dialog", lambda dialog: dialog.accept())
        second.click("[data-maker-forget]")
        assert second.evaluate(stored) == saved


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
