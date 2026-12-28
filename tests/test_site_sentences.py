"""조합형 한글과 이모지는 입력·견본·주소에서 같은 경계까지만 자른다."""

from unicodedata import normalize
from urllib.parse import quote, urljoin

from playwright.sync_api import expect

from test_site_preserve import engine_page
from test_site_reusable import fits


def paste(page, selector, text):
    field = page.locator(selector)
    field.focus()
    field.evaluate("input => input.select()")
    page.keyboard.insert_text(text)
    expect(field).to_have_value(text)
    return field


def test_fonts_keep_graphemes_in_controls_and_addresses(engine_page, server_url):
    page = engine_page
    phrase = "봄" * 39 + "🌱"
    page.goto(urljoin(server_url, "fonts.html#compose=font=sebul&text=" + quote(phrase)))
    preview = page.locator("[data-compose-host]")
    expect(preview).to_have_attribute("data-source", phrase)
    assert page.evaluate("FontKkuThemesPage.decode(FontKkuThemesPage.encode()).text") == phrase
    text = normalize("NFD", "별") * 15
    field = paste(page, "[data-compose-text]", text)
    expect(preview).to_have_attribute("data-source", text)
    # 다 쓰기 전에는 글자 수와 주소를 고정하고, 끝나면 온전한 40글자를 남긴다.
    limit = text + "가" * 24 + "👨‍👧‍👧"
    field.evaluate("""(el, value) => {
      el.dispatchEvent(new CompositionEvent("compositionstart"));
      el.value = value;
      el.dispatchEvent(new InputEvent("input", {isComposing:true, bubbles:true}));
    }""", limit + "ㄴ")
    expect(field).to_have_value(limit + "ㄴ")
    assert page.evaluate("FontKkuThemesPage.state().text") == text
    field.dispatch_event("compositionend")
    expect(field).to_have_value(limit)
    expect(preview).to_have_attribute("data-source", limit)
    expect(page.locator("[data-compose-text] + [role=status]")).to_contain_text("40자")
    assert field.bounding_box()["width"] >= 100
    fits(page)
    page.locator("[data-theme-stage]").first.scroll_into_view_if_needed()
    paste(page, "[data-theme-text]", text)
    expect(page.locator("[data-theme-stage] font-kku").first).to_have_attribute("data-source", text)
    paste(page, "[data-tester] [name=text]", text)
    expect(page.locator(".k-fontrow-stage font-kku").first).to_have_attribute("data-source", text)
    page.evaluate("FontKkuCustomizer.open('sebul')")
    paste(page, "[data-kku-text]", text)
    expect(page.locator("[data-kku-live]")).to_have_attribute("data-source", text)
    page.wait_for_function("""text => location.hash.startsWith('#kku=') &&
      FontKkuCustomizer.decode(location.hash.slice(5)).t === text""", arg=text)
    page.click("[data-kku-close]")
    page.wait_for_function("location.hash.startsWith('#compose=')")
    page.reload()
    expect(preview).to_have_attribute("data-source", limit)


def test_docs_examples_keep_combining_sequences(engine_page, server_url):
    page = engine_page
    page.goto(urljoin(server_url, "docs.html#text"))
    text = normalize("NFD", "봄밤") * 7
    paste(page, "[data-text-input]", text)
    assert page.locator("#text-out").text_content() == page.evaluate(
        r"text => FontKku.renderText(text).join('\n')", text
    )
    paste(page, "[data-api-text]", text)
    expect(page.locator("[data-api-host]")).to_have_attribute("data-source", text)
    fits(page)


def test_device_comparison_keeps_whole_title_for_handoff(engine_page, server_url):
    page = engine_page
    page.goto(urljoin(server_url, "fonts.html#device-compare"))
    text = "여름밤🌸" * 20
    field = paste(page, "[data-device-text]", text)
    sample = page.locator("[data-device-normal]")
    expect(sample).to_have_text(text[:12])
    expect(page.locator("[data-device-status]")).to_contain_text("앞 12자")
    # 기기 글꼴 도구의 기존 파일 규격은 코드 포인트 80개다. 초과한 원문도 칸에 남긴다.
    field.fill("글" + text)
    expect(field).to_have_attribute("aria-invalid", "true")
    expect(page.locator("[data-device-status]")).to_contain_text("80자")
    page.locator("[data-device-transfer]").click()
    expect(field).to_have_value("글" + text)
    expect(sample).to_have_text(text[:12])
    field.fill(text)
    expect(field).to_have_attribute("aria-invalid", "false")
    page.locator("[data-device-transfer]").click()
    expect(page.locator("#df-text")).to_have_value(text)
    expect(page.locator("#df-output")).to_have_attribute("data-source", text)
