"""섞기·제목·AI·글꼴 파일 도구의 링크, 실제 내보내기와 독립 실행 결과를 확인한다."""

import json
from urllib.parse import urljoin, urlsplit

import pytest
from playwright.sync_api import expect

from playwright_smoke import ROOT_DIR
from test_site_font_files import ink


def open_tool(page, base, slug, fragment=""):
    page.goto(urljoin(base, slug + ".html") + fragment)
    page.wait_for_selector('.cr-page[data-ready="true"]')


def download(page, button, suffix):
    with page.expect_download() as pending:
        page.locator("#" + button).click()
    file = pending.value
    assert file.suggested_filename.endswith(suffix)
    return file.suggested_filename, file.path().read_bytes()


def copied(page, button):
    page.evaluate("""() => {
        window.lastCopy = "";
        Object.defineProperty(navigator, "clipboard", {configurable:true, value:{
          writeText:async value => { window.lastCopy = value; }
        }});
    }""")
    page.locator("#" + button).click()
    page.wait_for_function("window.lastCopy !== ''")
    return page.evaluate("window.lastCopy")


def link(page, prefix):
    old_url = page.url
    page.locator("#cr-open-share").click()
    expect(page.locator("#cr-share-scope")).to_be_visible()
    blank = copied(page, "cr-copy-tool")
    assert blank == old_url.split("#")[0].split("?")[0]
    shared = copied(page, "cr-copy-result")
    assert shared.startswith(blank + "#" + prefix + "=")
    assert page.url == old_url
    return shared


def shapes(page, selector):
    return page.locator(selector + " [part~=jamo]").evaluate_all("""nodes => nodes.map(node => [
      node.dataset.spriteJamo,
      Array.from(node.querySelectorAll("svg")).map(svg => svg.innerHTML).join("")
    ])""")


def standalone(page, source):
    # 공유한 HTML 자체를 사이트가 없는 탭에서 실행한다. 네트워크 없이 같은 버전의 배포 파일을 쓴다.
    def local_runtime(route):
        requested = urlsplit(route.request.url).path.split("font-kku@")[-1]
        filename = requested.split("/", 1)[-1].replace(".min.", ".")
        route.fulfill(path=ROOT_DIR / "lib" / filename, headers={"Access-Control-Allow-Origin": "*"})

    page.route("https://cdn.jsdelivr.net/**", local_runtime)
    page.set_content(source)
    page.wait_for_selector('h1 font-kku[data-fy-upgraded="true"] [part~=jamo]')


@pytest.mark.parametrize("slug", ["mix", "title", "ai-font", "font-file"])
def test_creative_narrow_and_wide(page, server_url, slug):
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    open_tool(page, server_url, slug)
    expect(page.locator(".cr-preview [part~=jamo]").first).to_be_visible()
    for width in [320, 390, 1280]:
        page.set_viewport_size({"width": width, "height": 844})
        assert page.evaluate("""() => {
          const plate = document.querySelector(".cr-preview");
          return document.documentElement.scrollWidth <= innerWidth && plate.scrollWidth <= plate.clientWidth + 1;
        }""")
    assert not errors


def test_creative_mix_roles_pins_seed_and_files(page, server_url):
    open_tool(page, server_url, "mix")
    page.locator("#cr-text").fill("마음")
    base = shapes(page, "#mix-preview")
    assert [row[0] for row in base] == list("ㅁㅏㅇㅡㅁ")
    page.locator("#mix-letter").select_option("ㅁ")
    page.locator("#mix-face").select_option("pilgi")
    page.locator("#mix-pin").click()
    fixed = shapes(page, "#mix-preview")
    assert [a != b for a, b in zip(base, fixed)] == [True, False, False, False, True]
    page.locator('[name="mix-method"][value="shuffle"]').check()
    page.locator("#mix-seed").fill("초여름")
    chosen = shapes(page, "#mix-preview")
    page.locator("#mix-shuffle").click()
    assert page.locator("#mix-seed").input_value() != "초여름"
    another = shapes(page, "#mix-preview")
    assert chosen[0] == another[0] == fixed[0] and chosen[-1] == another[-1] == fixed[-1]
    page.locator("#mix-seed").fill("초여름")
    assert shapes(page, "#mix-preview") == chosen

    address = link(page, "x1")
    with page.context.browser.new_page() as recipient:
        recipient.goto(address)
        recipient.wait_for_selector('.cr-page[data-ready="true"]')
        expect(recipient.locator("#mix-seed")).to_have_value("초여름")
        assert shapes(recipient, "#mix-preview") == chosen
        recipient.locator("#cr-code summary").click()
        source = copied(recipient, "cr-copy-code")
        with recipient.context.browser.new_page() as outside:
            standalone(outside, source)
            assert shapes(outside, "h1") == chosen

    page.locator("#mix-export").click()
    page.wait_for_url("**/font-file.html#from=*")
    expect(page.locator("#file-source")).to_have_value("mix")
    assert shapes(page, "#file-preview") == chosen
    page.locator("#file-scope").select_option("text")
    _, downloaded = download(page, "file-ttf", ".ttf")
    assert all(ink(page, downloaded, "마음"))
    page.locator("#file-edit").click()
    page.wait_for_url("**/mix.html#from=*")
    assert shapes(page, "#mix-preview") == chosen


def test_creative_mix_syllable_and_web_code(page, server_url):
    open_tool(page, server_url, "mix")
    page.locator("#cr-text").fill("봄꽃봄")
    page.locator('[data-unit="syllable"]').click()
    page.locator("#mix-letter").select_option("봄")
    page.locator("#mix-face").select_option("dunggeun")
    page.locator("#mix-pin").click()
    expect(page.locator("#mix-export")).to_be_hidden()
    expected = ["dunggeun-box", "butgeul-box", "dunggeun-box"]
    names = "hosts => hosts.map(e => e.getAttribute('jamo-set'))"
    assert page.locator("#mix-preview font-kku").evaluate_all(names) == expected
    page.locator("#cr-code summary").click()
    _, source = download(page, "cr-save-code", ".html")
    with page.context.browser.new_page() as outside:
        standalone(outside, source.decode())
        assert outside.locator("h1 font-kku").evaluate_all(names) == expected
        assert shapes(outside, "h1") == shapes(page, "#mix-preview")


def test_creative_title_role_motion_conditions_and_code(page, server_url):
    open_tool(page, server_url, "title")
    phrase = '살랑 꿀 & <봄> "빛"'
    page.locator("#cr-text").fill(phrase)
    page.locator("#title-when").select_option("only")
    page.locator("#title-letter").select_option("ㄹ")
    page.locator('[data-color="#1d5bbc"]').click()
    page.locator("#title-scale").fill("105")
    page.locator("#title-motion").select_option("slide")
    page.locator("#title-face").select_option("dunggeun")
    page.locator('[data-target="choseong"]').click()
    page.locator("#title-when").select_option("closed")
    page.locator("#title-motion").select_option("tilt")
    page.locator("#title-speed").select_option("fast")
    end = page.locator('#title-host [part~="jongseong"][data-sprite-jamo="ㄹ"]').first
    expect(end).to_have_css("color", "rgb(29, 91, 188)")
    expect(end).to_have_css("animation-name", "title-slide")
    expect(end).to_have_css("scale", "1.05")
    expect(page.locator('#title-host [part~="jongseong"][data-sprite-jamo="ㅇ"]')).to_have_css("animation-name", "none")
    expect(page.locator('#title-host [part~="choseong"]').first).to_have_css("animation-name", "title-tilt")
    page.locator("#title-pause").click()
    expect(end).to_have_css("animation-play-state", "paused")
    assert copied(page, "title-plain") == phrase
    code = copied(page, "title-web")
    assert "&lt;봄&gt;" in code
    with page.context.browser.new_page() as outside:
        standalone(outside, code)
        expect(outside.locator("h1 font-kku")).to_have_attribute("data-source", phrase)
        part = outside.locator('h1 [part~="jongseong"]').first
        expect(part).to_have_css("animation-name", "title-slide")
        outside.locator("#toggle").click()
        expect(part).to_have_css("animation-play-state", "paused")
        outside.emulate_media(reduced_motion="reduce")
        expect(part).to_have_css("animation-name", "none")
    address = link(page, "r1")
    with page.context.browser.new_page(reduced_motion="reduce") as recipient:
        recipient.goto(address)
        expect(recipient.locator("#cr-text")).to_have_value(phrase)
        expect(recipient.locator("#title-speed")).to_have_value("fast")
        expect(recipient.locator("#title-pause")).to_be_disabled()
        expect(recipient.locator('#title-host [part~="jongseong"]').first).to_have_css("animation-name", "none")


def test_creative_ai_samples_svg_review_and_edit(page, server_url):
    open_tool(page, server_url, "ai-font")
    page.locator("#ai-wish").fill("가볍고 둥근 잔물결")
    prompt = copied(page, "ai-copy")
    assert "가볍고 둥근 잔물결" in prompt and 'data-jamo="ㅡ"' in prompt
    for index in range(1, 7):
        page.locator("#ai-samples").select_option(index=index)
        page.locator("#ai-fill").click()
        expect(page.locator("#ai-review-grid svg")).to_have_count(8)
        expect(page.locator("#ai-review-grid svg path").first).to_have_css("fill", "none")
    old = shapes(page, "#ai-preview")
    page.locator("#ai-answer").fill("""<svg data-jamo="ㅡ" stroke="#000" fill="none" viewBox="0 0 100 100">
      <path d="M10 50Q50 42 90 50"/></svg>
      <svg data-jamo="ㅇ" stroke="#000" fill="none" viewBox="0 0 100 100">
      <circle cx="50" cy="50" r="36"/></svg>""")
    page.locator("#ai-review").click()
    expect(page.locator("#ai-review-grid svg")).to_have_count(2)
    assert shapes(page, "#ai-preview") == old
    page.locator("#ai-use").click()
    expect(page.locator("#ai-cells button")).to_have_count(2)
    page.locator("#ai-answer").fill("""<svg data-jamo="ㅁ" stroke="#000" fill="none" viewBox="0 0 100 100">
      <path d="M15 10L85 16L90 84L15 88Z"/></svg>""")
    page.locator("#ai-review").click()
    page.locator("#ai-use").click()
    expect(page.locator("#ai-cells button")).to_have_count(3)
    page.locator("#ai-right").click()
    page.locator("#ai-stroke").fill("7")
    edited = shapes(page, "#ai-preview")
    page.locator("#ai-compare").click()
    assert shapes(page, "#ai-preview") != edited
    page.locator("#ai-compare").click()
    assert shapes(page, "#ai-preview") == edited
    page.locator(".cr-proof summary").click()
    _, source = download(page, "ai-original", ".json")
    _, modified = download(page, "ai-edited", ".json")
    assert "ㅁ" not in json.loads(source)["cells"]
    assert json.loads(modified)["stroke"] == 7 and "ㅁ" in json.loads(modified)["cells"]
    address = link(page, "a1")
    with page.context.browser.new_page() as recipient:
        recipient.goto(address)
        recipient.wait_for_selector('.cr-page[data-ready="true"]')
        assert shapes(recipient, "#ai-preview") == edited
        assert "가볍고 둥근 잔물결" not in recipient.locator("#ai-wish").input_value()
    page.locator("#ai-file").click()
    page.wait_for_url("**/font-file.html#from=*")
    expect(page.locator("#file-source")).to_have_value("pen")
    assert shapes(page, "#file-preview") == edited
    page.locator("#file-scope").select_option("text")
    _, data = download(page, "file-ttf", ".ttf")
    assert all(ink(page, data, "마음담아"))


def test_creative_ai_invalid_reply_and_copy_fallback(page, server_url):
    open_tool(page, server_url, "ai-font")
    before = shapes(page, "#ai-preview")
    for reply in ["<html><script>window.called = true</script></html>", "<svg></svg>", '{"cells":{"ㅇ":{}}}', '{"cells":']:
        page.locator("#ai-answer").fill(reply)
        page.locator("#ai-review").click()
        expect(page.locator("#ai-use")).to_be_hidden()
        assert page.locator("#ai-checked").inner_text()
        assert shapes(page, "#ai-preview") == before
        assert not page.evaluate("window.called")
    page.evaluate("""() => Object.defineProperty(navigator, "clipboard", {value:undefined})""")
    page.locator("#ai-copy").click()
    expect(page.locator("#cr-manual")).to_be_visible()
    assert "SVG" in page.locator("#cr-manual").input_value()


def test_creative_font_vertical_warning_survives_report_download(page, server_url):
    open_tool(page, server_url, "font-file")
    page.locator("#file-source").select_option("auto")
    page.locator("#file-scope").select_option("text")
    page.locator("#cr-text").fill("앓닳싫")
    overflow = {"count": 3, "examples": list("앓닳싫"), "above": 0, "below": 17}
    page.evaluate("""overflow => {
      const original = FontKkuExport.exportFont;
      FontKkuExport.exportFont = async options => {
        const file = await original(options);
        file.report.verticalOverflow = overflow;
        FontKkuExport.exportFont = original;
        return file;
      };
    }""", overflow)
    _, data = download(page, "file-ttf", ".ttf")
    assert data[:4] == b"\x00\x01\x00\x00"
    expect(page.locator("#file-status")).to_contain_text("줄 간격")
    expect(page.locator("#file-stats")).to_contain_text("3개 (앓 닳 싫)")
    expect(page.locator("#file-stats")).to_contain_text("아래로 최대 17")
    _, report = download(page, "file-report-save", ".json")
    assert json.loads(report)["verticalOverflow"] == overflow
    page.locator("#cr-text").fill("봄")
    download(page, "file-ttf", ".ttf")
    expect(page.locator("#file-status")).not_to_contain_text("줄 간격")
    expect(page.locator("#file-stats")).not_to_contain_text("세로 범위")


def test_creative_font_subset_report_settings_and_reload(page, server_url):
    open_tool(page, server_url, "font-file")
    page.locator("#file-source").select_option("vector-pixel")
    page.locator("#file-name").fill("봄 편지")
    page.locator("#cr-text").fill("마음과 값! 123")
    page.locator("#file-scope").select_option("text")
    name, font = download(page, "file-ttf", ".ttf")
    assert "봄-편지-문장판" in name and font[:4] == b"\x00\x01\x00\x00"
    expected = ink(page, font, "마음과값")
    assert all(expected)
    expect(page.locator("#file-status")).to_contain_text("제외")
    _, report = download(page, "file-report-save", ".json")
    data = json.loads(report)
    assert data["glyphs"] == 4 and data["skipped"] == list("!123")
    assert not data["missing"] and not data["partial"]
    if page.evaluate("typeof CompressionStream === 'function'"):
        filename, web = download(page, "file-woff", ".woff")
        assert web.startswith(b"wOFF") and ink(page, web, "마음과값") == expected
        assert filename in copied(page, "file-css")
    file, settings = download(page, "file-save", ".json")
    page.locator("#file-source").select_option("auto")
    expect(page.locator("#file-report")).to_be_hidden()
    page.locator("#file-input").set_input_files({"name":file, "mimeType":"application/json", "buffer":settings})
    expect(page.locator("#file-source")).to_have_value("vector-pixel")
    address = link(page, "f1")
    with page.context.browser.new_page() as recipient:
        recipient.goto(address)
        expect(recipient.locator("#file-source")).to_have_value("vector-pixel")
        expect(recipient.locator("#file-name")).to_have_value("봄 편지")
        expect(recipient.locator("#file-scope")).to_have_value("text")
        expect(recipient.locator("#cr-text")).to_have_value("마음과 값! 123")


def test_creative_font_cancel_invalid_and_retry(page, server_url):
    open_tool(page, server_url, "font-file")
    files = []
    page.on("download", lambda item: files.append(item.suggested_filename))
    expect(page.locator("#file-scope")).to_have_value("all")
    page.locator("#file-ttf").click()
    expect(page.locator("#file-progress")).to_be_visible()
    page.locator("#file-cancel").click()
    expect(page.locator("#file-status")).to_contain_text("취소")
    page.locator("#file-scope").select_option("text")
    page.locator("#cr-text").fill("123")
    page.locator("#file-ttf").click()
    expect(page.locator("#file-status")).to_contain_text("한글을 넣거나")
    page.locator("#cr-text").fill("가가")
    download(page, "file-ttf", ".ttf")
    expect(page.locator("#file-stats")).to_contain_text("1자")
    assert len(files) == 1


@pytest.mark.parametrize("slug,prefix", [("ai-font", "a1"), ("mix", "x1"), ("font-file", "f1"), ("title", "r1")])
def test_creative_unreadable_link_retains_editable_example(page, server_url, slug, prefix):
    open_tool(page, server_url, slug, "#" + prefix + "=bad")
    expect(page.locator("#cr-feedback")).to_be_visible()
    page.locator("#cr-text").fill("나의 예문")
    expect(page.locator(".cr-preview [data-source='나의 예문']").first).to_be_visible()


@pytest.mark.parametrize("engine", ["firefox", "webkit"])
def test_creative_other_engines_small_viewport_and_transfer(request, engine, server_url):
    with request.getfixturevalue(engine).new_page(viewport={"width":390, "height":844}) as page:
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.set_default_timeout(10000)
        open_tool(page, server_url, "title")
        page.locator("#title-when").select_option("only")
        page.locator("#title-letter").select_option("ㄹ")
        expect(page.locator("#title-count")).to_contain_text("2곳")
        page.locator("#title-pause").click()
        expect(page.locator("#title-host")).to_have_attribute("data-paused", "")
        open_tool(page, server_url, "mix")
        page.locator('[name="mix-method"][value="shuffle"]').check()
        page.locator("#mix-seed").fill("여름")
        page.locator("#mix-pin").click()
        expect(page.locator("#mix-pins button")).to_have_count(1)
        open_tool(page, server_url, "ai-font")
        page.locator("#ai-fill").click()
        expect(page.locator("#ai-review-grid svg")).to_have_count(8)
        page.locator("#ai-use").click()
        page.locator("#ai-right").click()
        expect(page.locator("#ai-compare")).to_be_visible()
        page.locator("#ai-file").click()
        page.wait_for_url("**/font-file.html#from=*")
        expect(page.locator("#file-source")).to_have_value("pen")
        page.locator("#file-scope").select_option("text")
        _, font = download(page, "file-ttf", ".ttf")
        assert all(ink(page, font, "마음담아"))
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
        assert not errors


def test_creative_mix_pool_comparison_and_reopening(page, server_url):
    open_tool(page, server_url, "mix")
    page.locator('[name="mix-method"][value="shuffle"]').check()
    page.locator('[name="mix-pool"][value="butgeul"]').uncheck()
    page.locator('#mix-seed').fill("첫날")
    first = shapes(page, "#mix-preview")
    page.locator("#mix-shuffle").click()
    page.locator("#mix-previous").click()
    expect(page.locator("#mix-seed")).to_have_value("첫날")
    assert shapes(page, "#mix-preview") == first
    page.locator("details:has(#mix-settings) > summary").click()
    filename, data = download(page, "mix-settings", ".json")
    assert json.loads(data)["mix"]["pool"] == ["pilgi", "dunggeun"]
    page.locator("#mix-reset").click()
    page.locator("#mix-input").set_input_files({"name":filename, "mimeType":"application/json", "buffer":data})
    expect(page.locator('[name="mix-method"][value="shuffle"]')).to_be_checked()
    expect(page.locator('[name="mix-pool"][value="butgeul"]')).not_to_be_checked()
    assert shapes(page, "#mix-preview") == first
    open_tool(page, server_url, "font-file")
    page.locator("#file-input").set_input_files({"name":filename, "mimeType":"application/json", "buffer":data})
    expect(page.locator("#file-source")).to_have_value("mix")
    assert shapes(page, "#file-preview") == first


def test_creative_file_pen_original_and_link_do_not_send_unselected_drawing(page, server_url):
    open_tool(page, server_url, "font-file")
    data = {
        "v": 1, "name": "손그림", "text": "가각 마음", "stroke": 9, "reuse": ["가"],
        "cells": {
            "ㅡ": {"box": [10, 40, 90, 60], "shapes": ["M10 50L90 55"]},
            "ㅇ": {"box": [10, 10, 90, 90], "shapes": ["M10 50 Q50 -15 90 50 Q50 115 10 50Z"]},
            "가": {"box": [10, 9, 89, 81], "shapes": ["M10 10 L48 10 L48 81 M70 9V81 M70 39H89"]}
        }
    }
    page.locator("#file-input").set_input_files({
        "name":"drawn.json", "mimeType":"application/json", "buffer":json.dumps(data).encode()
    })
    expect(page.locator("#file-source")).to_have_value("pen")
    expect(page.locator('#file-preview [data-cell="가"]')).to_have_count(2)
    page.locator("#file-scope").select_option("text")
    _, font = download(page, "file-ttf", ".ttf")
    assert all(ink(page, font, "가각마음"))
    shared = link(page, "f1")
    with page.context.browser.new_page() as other:
        other.goto(shared)
        expect(other.locator('#file-preview [data-cell="가"]')).to_have_count(2)
        _, project = download(other, "file-save", ".json")
        assert json.loads(project) == data
    page.locator("#file-source").select_option("gothic")
    expect(page.locator('#file-preview [data-cell="가"]')).to_have_count(0)
    public = link(page, "f1")
    state = page.evaluate("hash => KkuTools.unpack('f1', hash)", "#" + urlsplit(public).fragment)
    assert "pen" not in state and state["source"] == "gothic"


def test_creative_double_check_import_and_failed_send_preserve_work(page, server_url):
    page.add_init_script("""Object.defineProperty(window, 'sessionStorage', {
      get() { throw new DOMException('Unavailable', 'SecurityError'); }
    })""")
    open_tool(page, server_url, "mix")
    page.locator("#cr-text").fill("보관할 글")
    page.locator("#mix-export").click()
    expect(page.locator("#cr-feedback")).to_contain_text("JSON")
    expect(page.locator("#cr-text")).to_have_value("보관할 글")
    page.locator("details:has(#mix-settings) > summary").click()
    _, backup = download(page, "mix-settings", ".json")
    assert json.loads(backup)["text"] == "보관할 글"
    open_tool(page, server_url, "font-file")
    page.locator("#file-input").set_input_files({
        "name":"invalid.json", "mimeType":"application/json", "buffer":b'{"v":1,"cells":{}}'
    })
    expect(page.locator("#cr-feedback")).to_be_visible()
    expect(page.locator("#file-source")).to_have_value("auto")
