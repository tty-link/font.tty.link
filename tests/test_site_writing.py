"""입력기에서 시작해 메모·전광판을 편집하고 다른 브라우저에서 읽는 흐름."""

from io import BytesIO
import json
import random
import re
from urllib.parse import parse_qs, urljoin, urlsplit

from PIL import Image
import pytest
from playwright.sync_api import expect

from playwright_smoke import assert_no_system_hangul, sprite_painted


ORIGINAL = '{"text":"내가 쓰던 글","size":"46","font":"chalk","layout":"dubeol"}'
PEN = {
    "v": 1,
    "name": "손으로 쓴 글",
    "text": "이전 예문은 링크에 담지 않는다",
    "stroke": 9,
    "cells": {
        "ㅡ": {"box": [5, 45, 95, 55], "shapes": ["M5 53L38 45L95 55"]},
        "ㅇ": {"box": [10, 10, 90, 90], "shapes": ["M50 10 A40 40 0 1 0 50 90 A40 40 0 1 0 50 10"]},
        "가": {"box": [10, 12, 90, 90], "shapes": ["M10 15 L45 12 L40 45 L12 75", "M70 12L65 90", "M68 55L90 52"]},
    },
    "reuse": ["가"],
}


def fake_clipboard(page):
    page.add_init_script("""Object.defineProperty(navigator, "clipboard", {
        value: {writeText: async text => {window.copiedText = text}}
    })""")


def received(page):
    return page.evaluate("KkuTools.receive()")


def preserved(page):
    assert page.evaluate("localStorage.getItem('font-kku-memo')") == ORIGINAL


def seed(page, server_url):
    fake_clipboard(page)
    page.goto(urljoin(server_url, "type.html?hangul-font=none"))
    page.evaluate("text => localStorage.setItem('font-kku-memo', text)", ORIGINAL)


def result_link(page, *, with_pen=False, tool_only=False):
    panel = page.locator("[data-writing-share]")
    if not panel.evaluate("el => el.open"):
        panel.locator("summary").click()
    if with_pen:
        consent = panel.locator("[data-share-pen]")
        consent.check()
        # 원본을 보내기로 바꾸면 이전 주소가 사라지고 복사 단추에도 새 범위가 표시돼야 한다.
        expect(consent).to_be_checked()
        expect(panel.locator("[data-share-result]")).to_be_hidden()
        expect(panel.locator("[data-share-url]")).to_have_value("")
        expect(panel.locator("[data-share-open][href]")).to_have_count(0)
        expect(panel.locator("[data-share]")).to_have_text(re.compile("^(손글씨 포함 링크 복사|Copy with drawings)$"))
    page.evaluate("window.copiedText = null")
    panel.locator("[data-share-tool]" if tool_only else "[data-share]").click()
    page.wait_for_function("!!window.copiedText")
    link = page.evaluate("window.copiedText")
    expect(panel.locator("[data-share-url]")).to_have_value(link)
    expect(panel.locator("[data-share-open]")).to_have_attribute("href", link)
    assert "#from=" not in link
    return link


def download(page, selector):
    with page.expect_download() as event:
        page.locator(selector).click()
    return event.value.path().read_bytes()


@pytest.mark.parametrize("engine", ["browser", "firefox", "webkit"])
def test_writing_keyboard_english_without_fonts(request, engine, server_url):
    """기기 글꼴을 지운 화면에서 실제 영문 키·세벌식·복사·파일을 확인한다."""
    browser = request.getfixturevalue(engine)
    with browser.new_page(viewport={"width": 320, "height": 700}) as page:
        errors, fonts = [], []

        def no_web_fonts(route):
            if route.request.resource_type == "font":
                fonts.append(route.request.url)
                route.abort()
            else:
                route.continue_()

        page.on("pageerror", lambda error: errors.append(str(error)))
        page.route("**/*", no_web_fonts)
        fake_clipboard(page)
        page.goto(urljoin(server_url, "type.html?hangul-font=none"))
        expect(page.locator("html")).to_have_attribute("lang", "en")
        expect(page.locator("[data-type-copy]")).to_be_disabled()
        field = page.locator("[data-type-editor] textarea")
        expect(field).to_have_accessible_name("Type Korean")
        field.focus()
        page.keyboard.type("gksrmf")
        expect(field).to_have_value("한글")
        expect(page.locator("[data-type-editor] .kk-compose")).to_have_count(1)
        line = "[data-type-editor] .kk-line"
        expect(page.locator(line)).to_have_attribute("data-source", "한글")
        painted = sprite_painted(page, line)
        assert painted == {"nodes": 6, "bad": [], "unpainted": [], "sheet": True}
        if engine == "browser":
            assert_no_system_hangul(page, "type", "type.html?hangul-font=none")
        page.locator("[data-type-copy]").click()
        expect(page.locator("[data-write-status]")).to_have_text("Text copied.")
        assert page.evaluate("window.copiedText") == "한글"
        assert download(page, "[data-write-download]").decode() == "한글"
        for layout in ("sebeol-390", "sebeol-final"):
            page.click("[data-layouts] [data-layout=" + layout + "]")
            page.locator("[data-type-example]").click()
        expect(field).to_have_value("한글안안")
        field.focus()
        page.keyboard.press("Shift+Space")
        page.keyboard.type(" OK")
        expect(field).to_have_value("한글안안 OK")
        page.locator("[data-write-clear]").click()
        page.locator("[data-write-clear]").click()
        expect(field).to_have_value("")
        expect(page.locator("[data-type-copy]")).to_be_disabled()
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
        assert not fonts and not errors


@pytest.mark.parametrize("engine", ["browser", "webkit"])
def test_writing_touch_layouts_and_keyboard_toggle(request, engine, server_url):
    browser = request.getfixturevalue(engine)
    with browser.new_page(viewport={"width": 360, "height": 780}, has_touch=True, is_mobile=True) as page:
        page.goto(urljoin(server_url, "type.html?hangul-font=none"))
        field = page.locator("[data-type-editor] textarea")
        expect(field).to_have_attribute("inputmode", "none")
        for layout, keys in [("dubeol", "gksrmf"), ("sebeol-390", "jfs"), ("sebeol-final", "jfs")]:
            page.locator("[data-layouts] [data-layout=" + layout + "]").tap()
            for key in keys:
                page.locator("[data-keyboard] [data-key=" + key + "]").tap()
        expect(field).to_have_value("한글안안")
        page.locator("[data-keyboard] [data-action=backspace]").tap()
        expect(field).to_have_value("한글안아")
        page.locator("[data-keyboard-toggle]").tap()
        expect(page.locator("[data-keyboard]")).to_be_hidden()
        assert field.get_attribute("inputmode") is None
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")


def test_writing_type_to_note_link_and_independent_copy(page, browser, server_url):
    seed(page, server_url)
    field = page.locator("[data-type-editor] textarea")
    field.focus()
    page.keyboard.type("gksrmf")
    page.keyboard.press("Enter")
    page.keyboard.type("dkssud")
    assert page.evaluate("FontKkuType.editor.ime.state().composing.text") == "녕"
    page.click('[data-send="memo.html"]')
    expect(page.locator("[data-memo-app]")).to_have_attribute("data-source", "tab")
    assert "memo.html?hangul-font=none#from=" in page.url
    assert received(page)["text"] == "한글\n안녕"
    note = page.locator("[data-memo-paper] textarea")
    expect(note).to_have_value("한글\n안녕")
    note.focus()
    page.keyboard.type("gktpdy")
    page.reload()
    text = "한글\n안녕하세요"
    expect(note).to_have_value(text)
    assert received(page)["text"] == text
    preserved(page)

    page.locator("[data-sizes] [data-size='46']").click()
    page.locator("[data-font-choices] [data-font=dojang]").click()
    link = result_link(page)
    assert "#m1=" in link
    assert result_link(page, tool_only=True) == urljoin(server_url, "memo.html?hangul-font=none")
    assert "#from=" in page.url
    with browser.new_page(viewport={"width": 320, "height": 640}) as reader:
        seed(reader, server_url)
        reader.goto(link)
        expect(reader.locator("[data-memo-read] font-kku")).to_have_count(2)
        expect(reader.locator("[data-memo-read] font-kku").first).to_have_attribute("font", "dojang")
        expect(reader.locator("[data-memo-read] font-kku").first).to_have_attribute("size", "46")
        expect(reader.locator("[data-memo-paper] textarea, [data-keyboard] button")).to_have_count(0)
        expect(reader.locator("[data-memo-clear]")).to_be_hidden()
        reader.locator("[data-memo-copy]").click()
        assert reader.evaluate("window.copiedText") == text
        assert download(reader, "[data-memo-download]").decode() == text
        assert reader.evaluate("document.documentElement.scrollWidth <= innerWidth")
        preserved(reader)
        reader.click("[data-memo-edit]")
        expect(reader.locator("[data-memo-app]")).to_have_attribute("data-source", "tab")
        reader.locator("[data-memo-paper] textarea").focus()
        reader.keyboard.press("Shift+Digit1")
        reader.wait_for_function("KkuTools.receive().text.endsWith('!')", timeout=5000)
        reader.go_back()
        expect(reader.locator("[data-memo-read]")).to_be_visible()
        assert reader.evaluate("FontKkuMemo.state().text") == text
        preserved(reader)
    preserved(page)


def test_writing_type_to_sign_one_line_and_original_address(page, server_url):
    seed(page, server_url)
    page.evaluate("value => FontKkuType.editor.setValue(value)", "두 줄\n\n예문")
    page.click('[data-send="sign.html"]:not([data-confirm-line])')
    expect(page.locator("[data-sign-preview] font-kku")).to_have_attribute("data-source", "두 줄 예문")
    assert "type.html" in page.url
    page.click("[data-confirm-line]")
    expect(page.locator("[data-sign-text]")).to_have_attribute("data-source", "두 줄 예문")
    assert "sign.html?hangul-font=none#from=" in page.url
    ticket = page.url
    page.locator("[data-sign-editor] input").focus()
    page.keyboard.type("gksrmf")
    page.click("[data-modes] [data-mode='static']")
    page.click("[data-colors] [data-color='#30d158']")
    page.wait_for_function("KkuTools.receive().color === '#30d158'", timeout=5000)
    assert page.url == ticket
    link = result_link(page)
    assert parse_qs(urlsplit(link).fragment)["t"] == ["두 줄 예문한글"]
    page.reload()
    expect(page.locator("[data-sign-text]")).to_have_attribute("data-source", "두 줄 예문한글")
    assert page.evaluate("FontKkuSign.state().mode") == "static"
    page.goto(link)
    expect(page.locator("[data-sign-text]")).to_have_attribute("data-source", "두 줄 예문한글")
    page.click('[data-send="memo.html"]')
    expect(page.locator("[data-memo-paper] textarea")).to_have_value("두 줄 예문한글")
    preserved(page)


@pytest.mark.parametrize("engine", ["browser", "firefox", "webkit"])
def test_writing_pen_note_original_opt_in_and_flat_image(request, engine, server_url):
    """다른 브라우저에서 원본 선택·해제, 실제 손글씨·PNG·읽기 화면 복원을 검사한다."""
    browser = request.getfixturevalue(engine)
    with browser.new_page(viewport={"width": 940, "height": 780}) as page:
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        seed(page, server_url)
        page.evaluate("pen => KkuTools.send('memo.html', {text:'가각', pen})", PEN)
        expect(page.locator('.kk-line [data-pen-layer="가"]')).to_have_count(2)
        page.locator("[data-memo-paper] textarea").focus()
        page.keyboard.press("Enter")
        page.keyboard.type("gksrmf")
        text = "가각\n한글"
        expect(page.locator(".kk-line")).to_have_count(2)
        expect(page.locator(".kk-line").last).to_have_attribute("jamo-set", "pen-memo")
        page.click("[data-font-choices] [data-font='pixel']")
        expect(page.locator(".kk-line [data-pen-layer]")).to_have_count(0)
        expect(page.locator("[data-memo-image]")).to_be_hidden()
        page.click("[data-font-choices] [data-font='handwriting']")
        expect(page.locator('.kk-line [data-pen-layer="가"]')).to_have_count(2)
        flat = download(page, "[data-memo-image]")
        with Image.open(BytesIO(flat)) as image:
            assert image.format == "PNG"
            for half in range(2):
                area = (0, half * image.height // 2, image.width, (half + 1) * image.height // 2)
                assert image.convert("L").crop(area).getextrema()[0] < 100
            assert not image.text
        assert PEN["name"].encode() not in flat
        plain = result_link(page)
        result = page.evaluate("async link => KkuTools.unpack('m1', new URL(link).hash)", plain)
        assert result["text"] == text and "pen" not in result and "font" not in result
        assert json.loads(download(page, "[data-download-pen]")) == {**PEN, "text": text}
        link = result_link(page, with_pen=True)
        payload = page.evaluate("async link => KkuTools.unpack('m1', new URL(link).hash)", link)
        assert payload["text"] == text
        assert payload["pen"] == {**PEN, "text": text}
        preserved(page)
        assert not errors

    with browser.new_page(viewport={"width": 360, "height": 720}) as reader:
        seed(reader, server_url)
        reader.goto(plain)
        expect(reader.locator("[data-memo-read] font-kku").first).to_have_attribute("font", "sprite-system")
        reader.goto(link)
        expect(reader.locator('[data-memo-read] [data-pen-layer="가"]')).to_have_count(2)
        expect(reader.locator("[data-memo-read] font-kku").last).to_have_attribute("jamo-set", "pen-memo")
        assert reader.evaluate("document.documentElement.scrollWidth <= innerWidth")
        assert download(reader, "[data-memo-image]").startswith(b"\x89PNG")
        reader.locator("[data-memo-edit]").click()
        expect(reader.locator('.kk-line [data-pen-layer="가"]')).to_have_count(2)
        preserved(reader)


def test_writing_handwritten_sign_resolves_only_on_explicit_share(page, browser, server_url):
    seed(page, server_url)
    page.evaluate("pen => KkuTools.send('memo.html', {text:'가각\\n한글', pen})", PEN)
    page.click('[data-send="sign.html"]:not([data-confirm-line])')
    expect(page.locator('[data-sign-preview] [data-pen-layer="가"]')).to_have_count(2)
    page.click("[data-confirm-line]")
    expect(page.locator('[data-sign-text] [data-pen-layer="가"]')).to_have_count(2)
    page.click("[data-font-choices] [data-font='chalk']")
    expect(page.locator('[data-sign-text] [data-pen-layer]')).to_have_count(0)
    page.click("[data-font-choices] [data-font='handwriting']")
    page.click("[data-modes] [data-mode='static']")
    page.click("[data-colors] [data-color='#30d158']")
    page.click("[data-dot-choices] [data-dot='off']")
    link = result_link(page, with_pen=True)
    assert "#s1=" in link and "#from=" in page.url
    with browser.new_page(viewport={"width": 320, "height": 640}) as recipient:
        recipient.goto(link)
        expect(recipient.locator('[data-sign-text] [data-pen-layer="가"]')).to_have_count(2)
        expect(recipient.locator("[data-sign-text]")).to_have_attribute("data-source", "가각 한글")
        expect(recipient.locator("[data-sign]")).to_have_attribute("data-mode", "static")
        assert recipient.evaluate("FontKkuSign.state().color") == "#30d158"
        expect(recipient.locator("[data-sign]")).to_have_attribute("data-dots", "off")
        assert recipient.evaluate("document.documentElement.scrollWidth <= innerWidth")
    preserved(page)


def test_writing_unavailable_storage_and_clipboard_preserve_work(page, server_url):
    page.add_init_script("""
      Object.defineProperty(window,'sessionStorage',{get(){throw new Error('disabled')}});
      Object.defineProperty(window,'localStorage',{get(){throw new Error('disabled')}});
      Object.defineProperty(navigator,'clipboard',{value:{writeText:async()=>{throw new Error('unavailable')}}});
    """)
    page.goto(urljoin(server_url, "type.html?hangul-font=none"))
    page.locator("[data-type-example]").click()
    page.locator('[data-send="memo.html"]').click()
    expect(page.locator("[data-write-status]")).to_contain_text("Could not send")
    expect(page.locator("[data-type-editor] textarea")).to_have_value("한글")
    page.locator("[data-type-copy]").click()
    expect(page.locator("[data-copy-fallback]")).to_have_value("한글")
    page.locator("[data-writing-share] summary").click()
    page.locator("[data-share]").click()
    expect(page.locator("[data-share-result]")).to_be_visible()
    assert "#i1=" in page.locator("[data-share-url]").input_value()
    page.goto(urljoin(server_url, "memo.html?hangul-font=none"))
    page.evaluate("FontKkuMemo.editor.setValue('남겨야 할 글')")
    expect(page.locator("[data-memo-status]")).to_contain_text("Could not save")
    assert download(page, "[data-memo-download]").decode() == "남겨야 할 글"


def test_writing_rejects_bad_links_and_limits_without_truncation(page, server_url):
    seed(page, server_url)
    page.evaluate("FontKkuType.editor.setValue('한'.repeat(199) + '😊')")
    page.click('[data-send="sign.html"]:not([data-confirm-line])')
    expect(page.locator("[data-write-status]")).to_contain_text("Shorten")
    assert page.evaluate("FontKkuType.editor.getValue()") == "한" * 199 + "😊"
    for fragment in ["#m1=gX", "#m2=future", "#from=unknown", "#from=" + "a" * 24]:
        page.goto(urljoin(server_url, "memo.html?hangul-font=none" + fragment))
        expect(page.locator("[data-writing-error]")).to_be_visible()
        expect(page.locator("[data-memo-paper] textarea")).to_have_count(0)
        preserved(page)
    page.goto(urljoin(server_url, "type.html?hangul-font=none"))
    rng = random.Random(17)
    paths = ["M0 0" + "".join(f"L{rng.random()*90:.4f} {rng.random()*90:.4f}" for _ in range(1450))]
    big = {**PEN, "cells": {**PEN["cells"], "ㅂ": {"box": [0, 0, 100, 100], "shapes": paths}}}
    page.evaluate("pen => KkuTools.send('memo.html', {text:'원본 보존', pen})", big)
    page.locator("[data-writing-share] summary").click()
    page.locator("[data-share-pen]").check()
    page.locator("[data-share]").click()
    expect(page.locator("[data-write-status]")).to_contain_text("does not fit")
    expect(page.locator("[data-share-result]")).to_be_hidden()
    assert received(page)["pen"]["cells"]["ㅂ"]["shapes"] == paths
    page.locator("[data-share-pen]").uncheck()
    assert "#m1=" in result_link(page)
    preserved(page)


def test_writing_type_result_keeps_layout_and_tool_link_is_empty(page, browser, server_url):
    seed(page, server_url)
    page.locator("[data-layouts] [data-layout='sebeol-final']").click()
    page.locator("[data-type-example]").click()
    link = result_link(page)
    assert "#i1=" in link
    empty = result_link(page, tool_only=True)
    assert empty == urljoin(server_url, "type.html?hangul-font=none")
    with browser.new_page(viewport={"width": 320, "height": 640}) as recipient:
        recipient.goto(link)
        field = recipient.locator("[data-type-editor] textarea")
        expect(field).to_have_value("안")
        expect(recipient.locator("[data-layouts] [data-layout='sebeol-final']")).to_have_attribute("aria-pressed", "true")
        field.focus()
        recipient.keyboard.type(" jfs")
        expect(field).to_have_value("안 안")
        recipient.goto(empty)
        expect(field).to_have_value("")
    preserved(page)


@pytest.mark.parametrize("engine", ["browser", "firefox", "webkit"])
def test_writing_back_to_keyboard_after_send_restores_only_that_visit(request, engine, server_url):
    browser = request.getfixturevalue(engine)
    with browser.new_page() as page:
        seed(page, server_url)
        original = page.url
        text = "원래의\n두 줄"
        page.locator("[data-layouts] [data-layout='sebeol-390']").click()
        page.evaluate("value => FontKkuType.editor.setValue(value)", text)
        page.click('[data-send="sign.html"]:not([data-confirm-line])')
        page.click("[data-confirm-line]")
        expect(page.locator("[data-sign-text]")).to_have_attribute("data-source", "원래의 두 줄")
        page.go_back()
        assert page.url == original
        expect(page.locator("[data-type-editor] textarea")).to_have_value(text)
        expect(page.locator("[data-layouts] [data-layout='sebeol-390']")).to_have_attribute("aria-pressed", "true")
        with browser.new_page() as fresh:
            fresh.goto(original)
            expect(fresh.locator("[data-type-editor] textarea")).to_have_value("")
        preserved(page)


def test_writing_first_sign_input_replaces_example_and_long_sign_fits(page, server_url):
    page.set_viewport_size({"width": 320, "height": 680})
    page.emulate_media(reduced_motion="reduce")
    page.goto(urljoin(server_url, "sign.html?hangul-font=none"))
    page.locator("[data-sign-editor] .kk-editor-view").click()
    page.keyboard.type("gksrmf")
    expect(page.locator("[data-sign-text]")).to_have_attribute("data-source", "한글")
    expect(page.locator("[data-sign]")).to_have_attribute("data-mode", "static")
    page.evaluate("FontKkuSign.editor.setValue('가'.repeat(200))")
    expect(page.locator("[data-sign-fit]")).to_be_visible()
    page.wait_for_function("""() => {
        const windowEl = document.querySelector('[data-sign-window]');
        return windowEl.scrollHeight <= windowEl.clientHeight + 1 &&
            windowEl.scrollWidth <= windowEl.clientWidth + 1;
    }""", timeout=5000)
    assert page.evaluate("parseFloat(getComputedStyle(document.querySelector('[data-sign-text]')).fontSize) < FontKkuSign.state().size")
    page.wait_for_function("new URLSearchParams(location.hash.slice(1)).get('t')?.length === 200", timeout=5000)
    assert parse_qs(urlsplit(page.url).fragment)["z"] == [str(page.evaluate("FontKkuSign.state().size"))]


def test_writing_many_lines_keep_caret_and_unicode_text(page, server_url):
    page.set_viewport_size({"width": 340, "height": 680})
    page.goto(urljoin(server_url, "memo.html?hangul-font=none"))
    text = ("다음 줄 🌱\n\n" * 25) + "마지막 "
    page.evaluate("text => { FontKkuMemo.editor.setValue(text); FontKkuMemo.editor.focus() }", text)
    page.keyboard.type("gksrmf")
    page.wait_for_function("""() => {
        const editor = FontKkuMemo.editor;
        const box = editor.view.getBoundingClientRect();
        const caret = editor.view.querySelector('.kk-caret').getBoundingClientRect();
        return editor.view.scrollTop > 0 && caret.top >= box.top - 1 && caret.bottom <= box.bottom + 1;
    }""", timeout=5000)
    assert download(page, "[data-memo-download]").decode() == text + "한글"
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")


def expect_picture_font(page, selector, font):
    host = page.locator(selector).first
    expect(host).to_have_attribute("data-fy-font", font)
    expect(host).to_have_attribute("data-fy-material", "sprite")
    page.wait_for_function(
        "selector => FontKku.fontInfo(document.querySelector(selector))?.loaded",
        arg=selector,
    )
    painted = sprite_painted(page, selector)
    assert painted["nodes"] and painted["sheet"] and not painted["bad"] and not painted["unpainted"]


def test_writing_picture_font_list_is_lazy_and_matches_the_package(page, server_url):
    page.set_viewport_size({"width": 320, "height": 740})
    requested = set()
    page.on("request", lambda request: requested.add(urlsplit(request.url).path))
    page.goto(urljoin(server_url, "memo.html?hangul-font=device"))
    page.evaluate("FontKkuMemo.editor.setValue('봄날의 한글')")
    choices = page.locator("[data-more-fonts]")
    ids = page.evaluate("FontKkuThemes.lineup?.groups.new || []")
    if not ids:
        expect(choices).to_be_hidden()
        # 공개 패키지에서 아직 없는 글꼴의 주소를 받아도 글이 사라지면 안 된다.
        page.goto(urljoin(server_url, "sign.html#t=오늘도&f=ascii&m=static"))
        expect(page.locator("[data-sign-text]")).to_have_attribute("data-source", "오늘도")
        expect_picture_font(page, "[data-sign-text]", "pixel")
        expect(page.locator("[data-font-fallback]")).to_be_visible()
        page.evaluate("location.hash = 't=오늘도&f=chalk&m=static'")
        expect_picture_font(page, "[data-sign-text]", "chalk")
        expect(page.locator("[data-font-fallback]")).to_be_hidden()
        assert "/lib/profiles/ascii.css" not in requested
        return

    expect(choices).to_be_visible()
    assert all("/lib/profiles/" + f + ext not in requested for f in ids for ext in (".css", ".svg"))
    for font in ids:
        choices.select_option(font)
        expect_picture_font(page, "[data-memo-paper] .kk-line", font)
        expect(page.locator("[data-font-choices] [aria-pressed=true]")).to_have_count(0)
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    page.reload()
    expect(choices).to_have_value(ids[-1])
    expect_picture_font(page, "[data-memo-paper] .kk-line", ids[-1])
    page.click("[data-font-choices] [data-font=chalk]")
    expect(choices).to_have_value("")
    expect(page.locator("[data-memo-paper]")).to_have_attribute("data-tone", "board")


def test_writing_picture_font_sign_hash_changes_in_place(page, server_url):
    page.set_viewport_size({"width": 320, "height": 740})
    page.goto(urljoin(server_url, "sign.html?hangul-font=none#t=아침&f=missing&m=static"))
    expect_picture_font(page, "[data-sign-text]", "pixel")
    expect(page.locator("[data-font-fallback]")).to_contain_text("default font")
    more = page.locator("[data-more-fonts]")
    ids = page.evaluate("FontKkuThemes.lineup?.groups.new || []")
    for font in [*ids, "sprite-system", "dojang", "chalk", "pixel"]:
        page.evaluate("id => { location.hash = 't=아침&f=' + id + '&m=static'; }", font)
        expect_picture_font(page, "[data-sign-text]", font)
        expect(page.locator("[data-font-fallback]")).to_be_hidden()
        expect(more).to_have_value(font if font in ids else "")
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    expect(page.locator("[data-sign-editor] input")).to_have_value("아침")
    assert_no_system_hangul(page, "sign", "sign.html?hangul-font=none")


@pytest.mark.parametrize("engine", ["browser", "webkit", "firefox"])
def test_writing_picture_font_joins_notes_signs_and_shared_copies(request, engine, server_url):
    browser = request.getfixturevalue(engine)
    with browser.new_page(viewport={"width": 360, "height": 800}, reduced_motion="reduce") as page:
        seed(page, server_url)
        page.evaluate("pen => KkuTools.send('memo.html', {text:'아침\\n산책', pen})", PEN)
        expect(page.locator("[data-memo-app]")).to_have_attribute("data-source", "tab")
        expect(page.locator("[data-font=handwriting]")).to_have_attribute("aria-pressed", "true")
        choices = page.locator("[data-more-fonts]")
        ids = page.evaluate("FontKkuThemes.lineup?.groups.new || []")
        font = "golmok" if "golmok" in ids else "dojang"
        if ids:
            expect(choices).to_have_accessible_name(f"{len(ids)} more fonts")
            assert choices.bounding_box()["height"] >= 34
            page.locator("[data-writing-share] summary").click()
            page.locator("[data-share-pen]").check()
            choices.select_option(font)
            expect(page.locator("[data-share-pen]")).not_to_be_checked()
            page.reload()
            expect(choices).to_have_value(font)
            page.click("[data-font-choices] [data-font=handwriting]")
            expect(choices).to_have_value("")
            expect(page.locator("[data-share-pen]")).not_to_be_checked()
            expect(page.locator("[data-memo-paper] .kk-line").first).to_have_attribute("jamo-set", "pen-memo")
            choices.select_option(font)
        else:
            page.click(f"[data-font-choices] [data-font={font}]")
        expect_picture_font(page, "[data-memo-paper] .kk-line", font)
        expect(page.locator("[data-pen-layer]")).to_have_count(0)
        note = result_link(page)
        assert "pen" not in page.evaluate("url => KkuTools.unpack('m1', new URL(url).hash)", note)
        with browser.new_page() as reader:
            reader.goto(note)
            expect_picture_font(reader, "[data-memo-read] font-kku", font)
            expect(reader.locator("[data-memo-read] font-kku")).to_have_count(2)
            reader.click("[data-memo-edit]")
            expect_picture_font(reader, "[data-memo-paper] .kk-line", font)
        page.click('[data-send="sign.html"]:not([data-confirm-line])')
        expect_picture_font(page, "[data-sign-preview] font-kku", font)
        page.click("[data-confirm-line]")
        expect_picture_font(page, "[data-sign-text]", font)
        assert received(page)["text"] == "아침 산책"
        assert "pen" not in received(page)
        if ids:
            expect(choices).to_have_value(font)
            font = ids[0]
            choices.select_option(font)
            expect_picture_font(page, "[data-sign-text]", font)
        if engine == "browser":
            assert_no_system_hangul(page, "sign", "sign.html?hangul-font=none")
        sign = result_link(page)
        assert parse_qs(urlsplit(sign).fragment)["f"] == [font]
        with browser.new_page() as reader:
            reader.goto(sign)
            expect_picture_font(reader, "[data-sign-text]", font)
            reader.click('[data-send="memo.html"]')
            expect_picture_font(reader, "[data-memo-paper] .kk-line", font)
            expect(reader.locator("[data-memo-paper] textarea")).to_have_value("아침 산책")
        preserved(page)


@pytest.mark.parametrize("engine", ["browser", "firefox", "webkit"])
def test_writing_legacy_sign_refuses_partial_text_and_recovers(request, engine, server_url):
    with request.getfixturevalue(engine).new_page() as page:
        bare = urljoin(server_url, "sign.html?hangul-font=none")
        exact = "봄" * 198 + "🌱"
        excess = "봄" * 199 + "🌱"
        error = page.locator("[data-writing-error]")
        for text, too_long in [(excess, True), (exact, False), ("가" * 201, True), ("다시 열린 전광판", False)]:
            page.goto(bare + "#t=" + text + "&m=static")
            if too_long:
                expect(error).to_contain_text("200", timeout=4000)
                expect(page.locator("[data-sign-app]")).to_be_hidden()
            else:
                expect(page.locator("[data-sign-text]")).to_have_attribute("data-source", text)
                expect(error).to_be_hidden()
            assert parse_qs(urlsplit(page.url).fragment)["t"] == [text]


@pytest.mark.parametrize("engine", ["browser", "firefox", "webkit"])
def test_writing_shared_sign_detects_a_cut_link_and_accepts_legacy(request, engine, server_url):
    """결과 주소가 문장 도중이나 설정 끝에서 끊겼을 때 일부만 정상처럼 보여 주지 않는다."""
    browser = request.getfixturevalue(engine)
    bare = urljoin(server_url, "sign.html")
    with browser.new_page() as sender:
        fake_clipboard(sender)
        sender.goto(bare + "#t=옛글&f=chalk&m=static&s=8")
        text = "봄날 &end=1 + # 끝 🌱"
        sender.locator("[data-sign-editor] input").fill(text)
        expect(sender.locator("[data-sign-text]")).to_have_attribute("data-source", text)
        link = result_link(sender)
        # 이전 전광판도 URLSearchParams로 같은 본문과 옵션을 꺼낼 수 있어야 한다.
        query = parse_qs(urlsplit(link).fragment)
        assert query["t"] == [text]
        assert query["m"] == ["static"] and query["f"] == ["chalk"] and query["s"] == ["8"]
        sender.wait_for_function("location.hash.startsWith('#t=') && new URLSearchParams(location.hash.slice(1)).get('t') === FontKkuSign.state().text")
        assert result_link(sender, tool_only=True) == bare
    cuts = [link.split("+", 1)[0], link.split("&f=", 1)[0], link[:-1]]
    with browser.new_page() as reader:
        error = reader.locator("[data-writing-error]")
        sign = reader.locator("[data-sign-text]")
        for broken in cuts:
            reader.goto(broken)
            expect(error).to_be_visible(timeout=4500)
            expect(error).to_contain_text("전체 주소")
            expect(reader.locator("[data-sign-app]")).to_be_hidden()
            assert reader.url == broken
            reader.goto(link)
            expect(sign).to_have_attribute("data-source", text)
            expect(error).to_be_hidden()
            assert reader.evaluate("FontKkuSign.state().mode === 'static' && FontKkuSign.state().speed === 8")
        reader.goto(bare + "#t=옛글&m=static")
        expect(sign).to_have_attribute("data-source", "옛글")
        expect(error).to_be_hidden()
        reader.goto(bare + "?hangul-font=none#" + urlsplit(cuts[-1]).fragment)
        expect(error).to_contain_text("complete link")
