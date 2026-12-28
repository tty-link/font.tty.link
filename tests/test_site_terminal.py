"""진행자가 필요한 문구를 골라 두 줄로 복사하고 원문까지 함께 보관한다."""
from unicodedata import normalize
from urllib.parse import urljoin

from playwright.sync_api import expect

from test_site_preserve import engine_page


def banner(page, text):
    return page.evaluate(r"""text => FontKku.renderText(text).join("\n")""", text)


def test_terminal_program_keyboard_and_export(engine_page, server_url):
    page = engine_page
    page.add_init_script("""Object.defineProperty(navigator, "clipboard", {
      value: { writeText: async text => { window.copied = text; } }
    })""")
    url = urljoin(server_url, "terminal.html")
    page.goto(url)
    field = page.locator("[data-banner-input]")
    preview = page.locator("[data-bot-preview]")
    selector = page.locator("[data-banner-line]")
    plain = page.locator('[data-copy="#banner-output"]')
    original = page.locator("[data-banner-original]")
    fenced = page.locator("[data-banner-fenced]")
    download = page.locator("[data-banner-download]")
    expect(selector).to_be_hidden()
    page.locator("[data-banner-program]").press("Enter")
    items = field.input_value().splitlines()
    assert len(items) == 3
    expect(selector).to_be_visible()
    assert preview.text_content() == banner(page, items[0])
    preview.press("ArrowDown")
    expect(preview).to_be_focused()
    expect(page.locator("[data-banner-count]")).to_have_text("문구 2 / 3")
    expect(preview).to_have_attribute("aria-label", items[1] + " 두 줄 배너")
    expected = banner(page, items[1])
    plain.click()
    assert page.evaluate("window.copied") == expected
    fenced.click()
    assert page.evaluate("window.copied") == "```\n" + expected + "\n```"
    page.click("[data-banner-prev]")
    preview.press("ArrowUp")
    original.click()
    assert page.evaluate("window.copied") == items[-1]
    page.click("[data-banner-next]")
    expect(selector).to_have_value("0")
    nfd = normalize("NFD", "한글")
    raw = ["  시작  ", nfd + " 👨‍👩‍👧", "마지막 줄"]
    field.fill("\n \n".join(raw))
    expect(selector.locator("option")).to_have_count(3)
    assert preview.text_content() == banner(page, raw[2])
    selector.select_option(index=0)
    original.click()
    assert page.evaluate("window.copied") == raw[0]
    with page.expect_download() as result:
        download.click()
    expected = "\n\n".join(text + "\n" + banner(page, text) for text in raw) + "\n"
    assert result.value.path().read_text(encoding="utf-8") == expected
    # macOS WebKit은 파일 이름을 분해형으로 돌려준다. 위의 본문은 원문 그대로 비교한다.
    assert normalize("NFC", result.value.suggested_filename) == "폰꾸-배너.txt"
    assert page.url == url
    for width in [320, 360, 768, 1280]:
        page.set_viewport_size({"width": width, "height": 720})
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    field.fill("\n   \n")
    expect(selector).to_be_hidden()
    expect(preview).to_be_empty()
    for button in [plain, fenced, original, download]:
        expect(button).to_be_disabled()


def test_terminal_program_manual_copy_and_composition(engine_page, server_url):
    page = engine_page
    page.add_init_script("""Object.defineProperty(navigator, "clipboard", {value:null});
      document.execCommand = () => false;""")
    page.goto(urljoin(server_url, "terminal.html"))
    field = page.locator("[data-banner-input]")
    output = page.locator("[data-bot-preview]")
    original = output.text_content()
    message = normalize("NFD", "별") * 119 + "👨‍👩‍👧"
    field.evaluate("""(el, text) => {
      el.dispatchEvent(new CompositionEvent('compositionstart'));
      el.value = text;
      el.dispatchEvent(new InputEvent('input',{bubbles:true}));
    }""", message + "밖")
    assert output.text_content() == original
    field.evaluate("el => el.dispatchEvent(new CompositionEvent('compositionend'))")
    expect(field).to_have_value(message)
    assert output.text_content() == banner(page, message)
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    page.click('[data-copy="#banner-output"]')
    manual = page.locator("[data-copy-manual] textarea")
    expect(manual).to_be_focused()
    assert manual.input_value() == output.text_content()
    assert manual.evaluate("e => e.selectionStart === 0 && e.selectionEnd === e.value.length && e.readOnly")
    page.click("[data-banner-program]")
    expect(manual).to_be_hidden()
    expect(page.locator("[data-banner-count]")).to_have_text("문구 1 / 3")
