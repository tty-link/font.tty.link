"""작품의 입력 칸이 스크립트보다 먼저 보여도 새로 쓴 글을 지킨다."""
from urllib.parse import urljoin

from playwright.sync_api import expect

from playwright_smoke import ROOT_DIR


def open_editor(page, server_url, case):
    page.goto(urljoin(server_url, "remix.html#remix=" + case))
    page.evaluate("""Object.defineProperty(navigator, 'clipboard', {
        value: {writeText: async html => { window.copied = html; }}
    })""")
    page.check("[data-remix-keep]")
    return page.frame_locator("[data-remix-preview]")


def copy_html(page):
    page.click("[data-remix-copy]")
    return page.evaluate("window.copied")


def test_slow_preview_keeps_the_last_edit(page, server_url):
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    preview = open_editor(page, server_url, "bakery-board")
    field = preview.locator("#slate-input")
    field.fill("단팥빵 한 개")

    # 칠판의 #slate-input은 본문 맨 끝의 런타임을 기다리는 동안 이미 문서에 있다.
    held = []
    page.route("**/lib/font-kku.js", lambda route: held.append(route), times=1)
    with page.expect_request("**/lib/font-kku.js"):
        page.check("[data-remix-sets] input[value='pilgi-box']")
    try:
        field.wait_for(state="attached")
        field.evaluate("field => field.ownerDocument.dispatchEvent(new Event('input'))")
        assert "단팥빵 한 개" in copy_html(page)
        field.click()
        page.keyboard.insert_text("소금빵 두 개")
        expect(field).to_have_value("소금빵 두 개")
        assert "소금빵 두 개" in copy_html(page)
        field.fill("밤식빵 세 개")
    finally:
        held[0].continue_()
    expect(page.locator("[data-remix-keep]")).to_be_enabled()
    expect(field).to_have_value("밤식빵 세 개")
    expect(preview.locator("#slate-text")).to_have_attribute("data-source", "밤식빵 세 개")
    assert "밤식빵 세 개" in page.evaluate("FontKkuShowcase.remixState().html")
    assert not errors


def test_slow_preview_changes_one_field_and_saves_another_copy(page, server_url):
    # 실제 메뉴의 맨 뒤에 시험용 로컬 스크립트만 더해 두 칸의 복원 시점을 제어한다.
    menu = (ROOT_DIR / "examples/weekly-menu.html").read_text(encoding="utf-8")
    menu = menu.replace("</body>", '<script src="./late.js"></script></body>')
    page.route("**/examples/weekly-menu.html", lambda r: r.fulfill(body=menu, content_type="text/html; charset=utf-8"))
    page.route("**/late.js", lambda r: r.fulfill(body="", content_type="text/javascript"))
    preview = open_editor(page, server_url, "weekly-menu")
    name = preview.locator("#bread-name")
    price = preview.locator("#bread-price")
    name.fill("감자빵")
    price.fill("7300")
    held = []
    page.route("**/late.js", lambda r: held.append(r), times=1)
    with page.expect_request("**/late.js"):
        page.check("[data-remix-sets] input[value='pilgi-box']")
    try:
        name.fill("고구마빵")
        html = copy_html(page)
        assert "고구마빵" in html and "7300" in html and "감자빵" not in html
        # 비우기도 사용자의 입력이다. 칩을 다시 고를 때 가격만 이어 가야 한다.
        name.fill("")
        page.click("[data-remix-font=chalk]")
    finally:
        held[0].fulfill(body="", content_type="text/javascript")
    expect(page.locator("[data-remix-keep]")).to_be_enabled()
    expect(name).to_have_value("")
    expect(price).to_have_value("7300")
    name.fill("솔잎빵")
    with page.expect_download() as first:
        preview.locator("#save").click()
    html = first.value.path().read_text(encoding="utf-8")
    assert "솔잎빵" in html and "7300" in html
    runtime = page.evaluate("FontKkuSite.RUNTIME")
    local = html.replace(runtime, urljoin(server_url, "lib/font-kku.js"))
    page.route("**/reopen.html", lambda r: r.fulfill(body=local, content_type="text/html; charset=utf-8"))
    page.goto(urljoin(server_url, "reopen.html"))
    expect(page.locator("#bread-name")).to_have_value("솔잎빵")
    expect(page.locator("#bread-price")).to_have_value("7300")
    page.fill("#bread-price", "6400")
    with page.expect_download() as second:
        page.click("#save")
    saved = second.value.path().read_text(encoding="utf-8")
    assert "솔잎빵" in saved and "6400" in saved and "7300" not in saved
