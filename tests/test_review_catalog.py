"""세계 목록에서 키보드·해시 이동과 저장 실패를 확인한다."""
import pytest
from playwright.sync_api import expect
from test_site_smoke import browser, firefox, page, playwright_driver, server_url, webkit


@pytest.mark.parametrize("engine", ["browser", "webkit", "firefox"])
def test_catalog_address_while_open(request, server_url, engine):
    instance = request.getfixturevalue(engine)
    with instance.new_page(reduced_motion="reduce") as page:
        home = page.locator(".wh-home")
        panel = page.locator(".wc-dialog")
        page.goto(server_url + "#world=universe")
        page.locator(".wh-all").click()
        expect(panel).to_be_visible()
        count = page.evaluate("history.length")
        for _ in range(2):
            with page.expect_event("load"):
                page.evaluate("location.reload()")
            expect(panel).to_be_visible()
            assert page.evaluate("history.length") == count
        page.goto(server_url + "#world=factory")
        expect(panel).to_have_count(0)
        expect(home).to_have_attribute("data-world", "factory")
        page.go_back()
        expect(panel).to_be_visible()
        expect(home).to_have_attribute("data-world", "universe")
        expect(page.locator("[data-world-id=universe] .wc-choose")).to_have_attribute("aria-current", "page")
        page.go_forward()
        expect(home).to_have_attribute("data-world", "factory")
        expect(panel).to_have_count(0)


def test_catalog_latest_selection_and_search(page, server_url):
    page.goto(server_url + "#world=universe")
    for _ in range(3):
        page.locator(".wh-all").click()
        expect(page.locator(".wc-dialog")).to_have_count(1)
        page.locator(".wc-close").click()
        expect(page.locator(".wh-all")).to_be_focused()
    page.locator(".wh-all").click()
    page.evaluate("""() => {
        for (const id of ["museum", "factory"]) {
            document.querySelector('[data-world-id=' + id + '] .wc-choose').click()
        }
    }""")
    expect(page.locator(".wh-home")).to_have_attribute("data-world", "factory")
    page.locator(".wh-all").click()
    page.locator("[data-world-id=factory] .wc-choose").click()
    expect(page.locator(".wc-dialog")).to_have_count(0)
    page.go_back()
    expect(page.locator(".wh-home")).to_have_attribute("data-world", "universe")
    page.locator(".wh-all").click()
    search = page.locator(".wc-filters input[type=search]")
    search.fill("없는 항목")
    search.press("Enter")
    expect(page.locator(".wc-reset")).to_be_focused()
    page.keyboard.press("Enter")
    expect(search).to_be_focused()
    expect(search).to_have_value("")
    search.fill("박물관")
    search.press("Escape")
    expect(search).to_have_value("")
    search.press("ArrowDown")
    expect(page.locator(".wc-choose").first).to_be_focused()
    search.fill("#world=museum")
    search.press("Enter")
    expect(page.locator(".wh-home")).to_have_attribute("data-world", "museum")
    assert page.url.endswith("#world=museum")


def test_catalog_small_screen_and_storage(page, server_url):
    page.set_viewport_size({"width": 320, "height": 640})
    page.add_init_script("""Object.defineProperty(navigator, 'clipboard', {
        value: { writeText: async () => { throw new Error("unavailable") } }
    })""")
    page.goto(server_url + "#world=universe")
    text = "한글은아름다워👨‍👩‍👧‍👦가나다"
    page.locator(".wh-input input").fill(text)
    page.locator(".wh-all").click()
    panel = page.locator(".wc-dialog")
    expect(panel.locator(".wc-preview .font-kku").first).to_have_attribute("data-source", "한글은아름다워👨‍👩‍👧‍👦…")
    assert panel.evaluate("el => el.clientWidth === el.scrollWidth")
    last = page.locator("[data-world-id=museum]")
    last.locator(".wc-share").click()
    field = last.locator("input[readonly]")
    expect(field).to_be_focused()
    expect(field).to_be_in_viewport()
    expect(last.locator(".wc-share")).to_be_in_viewport()
    assert field.input_value().endswith("/#world=museum")
    pin = last.locator(".wc-pin")
    pin.focus()
    page.evaluate("""window.dispatchEvent(new StorageEvent("storage", {
        key:"font-kku:worlds:v1", newValue:JSON.stringify({version:1, favorites:["museum"]})
    }))""")
    expect(pin).to_be_focused()
    expect(last.locator(".wc-favorite")).to_have_attribute("aria-pressed", "true")
    page.evaluate("""() => { Storage.prototype.setItem = () => { throw new Error("full") }; }""")
    pin.click()
    expect(pin).to_have_attribute("aria-pressed", "false")
    expect(last.locator(".wc-notice")).to_contain_text("저장하지 못했어요")
    expect(last.locator(".wc-notice")).to_be_in_viewport()
    assert page.evaluate("WorldCatalog.snapshot().pinned") is None


def test_catalog_reset_filters_and_restore_focus(page, server_url):
    page.goto(server_url.replace("index.html", "worlds.html"))
    favorite = page.locator("[data-world-id=museum] .wc-favorite")
    favorite.click()
    page.locator(".wc-checks [name=favorites]").check()
    expect(page.locator(".wc-card")).to_have_count(1)
    favorite.click()
    expect(page.locator(".wc-reset")).to_be_focused()
    page.on("dialog", lambda dialog: dialog.accept())
    page.locator(".wc-clear").click()
    expect(page.locator(".wc-card")).to_have_count(page.evaluate("WorldCatalog.worlds.length"))
    expect(page.locator(".wc-filters input[type=search]")).to_be_focused()
    page.reload()
    expect(page.locator(".wc-checks [name=favorites]")).not_to_be_checked()
