"""화면 간 문장과 작업실 초안 보존을 실제 브라우저에서 확인한다."""

import pytest
from playwright.sync_api import expect

from playwright_smoke import studio_content
from test_site_smoke import browser, page, playwright_driver, server_url


def test_copy_immediately_keeps_the_full_phrase(page, server_url):
    page.add_init_script("""
      Object.defineProperty(navigator, 'clipboard', {
        value: {writeText: value => {window.copied = value; return Promise.resolve();}}
      })
    """)
    page.goto(server_url.replace("index.html", "effects.html"))
    preview = "  " + "봄" * 37 + "👨‍👩‍👧‍👦"
    original = preview + " <꽃> & 새싹  "
    # 입력과 복사를 같은 차례에 실행해 미리보기 지연 시간에 의존하지 않는다.
    code = page.evaluate("""value => {
      const input = document.querySelector('#fx-text');
      input.value = value;
      input.dispatchEvent(new Event('input'));
      document.querySelector('#fx-assemble [data-copy]').click();
      return window.copied;
    }""", original)
    escaped = preview + " &lt;꽃&gt; &amp; 새싹  "
    assert escaped in code
    assert page.evaluate("s => FontKkuDemo.previewText(s, 1)", "각다") == "각"
    page.click("[data-demo-nav-link=fonts]")
    expect(page.locator("[data-picks-text]")).to_have_value(original)
    expect(page.locator("[data-phrase-limit]")).to_be_visible()
    expect(page.locator(".fp-stage .font-kku").first).to_have_attribute("data-source", preview)
    page.click("[data-picks-copy]")
    assert escaped in page.evaluate("window.copied")
    page.fill("[data-picks-text]", "두 번째")
    page.go_back()
    expect(page.locator("#fx-text")).to_have_value("두 번째")
    expect(page.locator("#fx-code-assemble")).to_contain_text(">두 번째</font-kku>")


def test_effects_use_committed_text_during_ime_composition(page, server_url):
    page.goto(server_url.replace("index.html", "effects.html"))
    page.locator("#fx-text").evaluate("""input => {
      input.value = '이전';
      input.dispatchEvent(new Event('input'));
      input.dispatchEvent(new CompositionEvent('compositionstart'));
      input.value = '이전과';
      input.dispatchEvent(new Event('input'));
    }""")
    code = page.locator("#fx-code-assemble")
    expect(code).to_contain_text(">이전</font-kku>")
    assert page.evaluate("sessionStorage.getItem('font-kku:world-text')") == "이전"
    page.locator("#fx-text").dispatch_event("compositionend")
    expect(code).to_contain_text(">이전과</font-kku>")
    assert page.evaluate("sessionStorage.getItem('font-kku:world-text')") == "이전과"


def test_mobile_storage_unavailable_does_not_break_preview(page, server_url):
    page.set_viewport_size({"width": 320, "height": 680})
    page.add_init_script("""Object.defineProperty(window, 'sessionStorage', {
      get() { throw new Error('blocked'); }
    })""")
    page.goto(server_url.replace("index.html", "fonts.html"))
    page.fill("[data-picks-text]", "작은 화면")
    expect(page.locator("[data-phrase-unavailable]")).to_be_visible()
    expect(page.locator(".fp-stage .font-kku").first).to_have_attribute("data-source", "작은 화면")
    assert page.locator("[data-picks-studio]").get_attribute("href") == "./font-studio.html?page=edit"
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")


@pytest.mark.parametrize("clear_input", [True, False])
def test_default_font_sample_does_not_replace_the_visitors_phrase(page, server_url, clear_input):
    page.goto(server_url.replace("index.html", "fonts.html"))
    field = page.locator("[data-picks-text]")
    sample = field.input_value()
    if clear_input:
        field.fill("")
    page.click("[data-picks-studio]")
    expect(studio_content(page).locator("[data-studio-text]")).to_have_value(sample)
    assert page.evaluate("sessionStorage.getItem('font-kku:world-text')") == ("" if clear_input else None)
    page.reload()
    expect(studio_content(page).locator("[data-studio-text]")).not_to_have_value(sample)


@pytest.mark.parametrize("suffix", ["", ":pending"])
def test_existing_studio_draft_takes_priority(page, server_url, suffix):
    page.goto(server_url.replace("index.html", "fonts.html"))
    page.fill("[data-picks-text]", "새 화면의 예문")
    key = "font-kku-font-studio-v2" + suffix
    saved = page.evaluate("""key => {
      const draft = JSON.stringify({css: '/* saved */', text: '작업 중'});
      localStorage.setItem(key, draft);
      return draft;
    }""", key)
    page.click("[data-picks-studio]")
    frame = studio_content(page)
    expect(frame.locator("[data-studio-text]")).not_to_have_value("새 화면의 예문")
    assert page.evaluate("key => localStorage.getItem(key)", key) == saved
