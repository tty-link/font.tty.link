"""소개에서 고른 그림과 섞는 규칙이 맞는 편집기까지 이어지는지 본다."""

from urllib.parse import urljoin

from playwright.sync_api import expect

from playwright_smoke import ROOT_DIR, studio_content
from test_site_preserve import engine_page
from test_site_reusable import fits


def test_mixed_sources_keep_request_after_fallback(engine_page, server_url):
    page = engine_page
    address = "lib/studio/mixed-example.html"
    page.goto(urljoin(server_url, "about.html#mixed-sources"))
    link = page.locator("#mixed-sources a").first
    expect(link).to_be_visible()
    expect(link).to_have_attribute("href", address)
    fits(page)
    link.press("Enter")
    row = page.locator('[data-example-rows] tr[data-jamo="ㅓ"]')
    expect(row).to_have_attribute("data-requested", "ink")
    expect(row).to_have_attribute("data-resolved", "lines")
    expect(row).to_have_attribute("data-fallback", "true")
    for fallback in ("false", "true"):
        page.locator("[data-example-toggle-eo]").press("Enter")
        expect(row).to_have_attribute("data-fallback", fallback)
        expect(row).to_have_attribute("data-resolved", "ink" if fallback == "false" else "lines")
        page.locator("[data-example-roundtrip]").click()
        expect(page.locator("[data-example-roundtrip-status]")).to_contain_text("왕복 확인 통과")
    assert page.locator("[data-example-export]").get_attribute("data-export-code")
    for source in ("mix.html", "docs.html#mixed-sources"):
        page.goto(urljoin(server_url, source))
        assert page.locator(f'a[href="{address}"]').count() == 1


def test_ai_answer_edits_reach_studio(engine_page, server_url):
    page = engine_page
    page.goto(urljoin(server_url, "about.html#ai-answers"))
    cards = page.locator("[data-answer]")
    expect(cards).to_have_count(6)
    for card in cards.all():
        target = "./ai-font.html?answer=" + card.get_attribute("data-answer")
        expect(card.locator("a")).to_have_attribute("href", target)
    page.click('[data-ai-preset="1"]')
    edit = page.locator("[data-answer-edit]")
    expect(edit).to_have_attribute("href", "./ai-font.html?answer=claude-brush-1")
    fits(page)
    edit.press("Enter")
    expect(page.locator("#ai-samples")).to_have_value("claude-brush-1")
    expect(page.locator("#ai-stroke")).to_have_value("9")
    expect(page.locator("#ai-cells button")).to_have_count(8)
    page.fill("#cr-text", "붓펜으로 쓴 마음")
    page.locator("#ai-right").click()
    edited = page.locator("#ai-path").input_value().splitlines()
    page.locator("#ai-stroke").fill("8")
    page.locator("#ai-studio").click()
    page.wait_for_url(urljoin(server_url, "font-studio.html#draw"))
    studio = studio_content(page)
    studio.wait_for_function("() => Object.keys(FontStudio.draw?.doc()?.cells || {}).length === 8")
    expect(studio.locator("[data-studio-text]")).to_have_value("붓펜으로 쓴 마음")
    drawing = studio.evaluate("FontStudio.draw.doc()")
    cell = drawing["cells"]["ㅁ"]
    assert [path for part in cell["parts"] for path in part["shapes"]] == edited
    if (ROOT_DIR / "lib/studio/font-studio-use.js").is_file():
        assert drawing["options"]["stroke"] == 8
    assert page.evaluate("localStorage.getItem('font-kku:studio-handoff')") is None


def test_unknown_ai_answer_does_not_create_an_import(page, server_url):
    page.goto(urljoin(server_url, "ai-font.html?answer=absent"))
    expect(page.locator("#ai-samples")).to_have_value("claude-marker-1")
    expect(page.locator("#cr-feedback")).to_contain_text("찾을 수 없어")
    expect(page.locator("#ai-answer")).to_have_value("")
    expect(page.locator("#ai-use")).to_be_hidden()


def test_studio_links_open_sheet_and_pass_mode(page, server_url):
    link = "./font-studio.html?font=sprite-example&page=sheet"
    for source in ("docs.html", "fonts.html", "sprite-demo.html"):
        page.goto(urljoin(server_url, source))
        assert page.locator(f'a[href="{link}"]').count()
    page.goto(urljoin(server_url, link + "&mode=precise"))
    frame = studio_content(page)
    expect(frame.locator("[data-studio]")).to_have_attribute("data-page", "sheet")
    expect(frame.locator("[data-studio]")).to_have_attribute("data-studio-mode", "precise")
