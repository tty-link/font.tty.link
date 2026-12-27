"""일부만 보낼 때 편집 원문·손글씨·기기 저장분과 전달할 문구가 섞이지 않는지 확인한다."""

from urllib.parse import parse_qs, urljoin, urlsplit

import pytest
from playwright.sync_api import expect

from test_site_writing import PEN, download, preserved, received, result_link, seed


def select(field, start, end):
    field.evaluate("""(el, [a, b]) => {
        el.focus();
        el.setSelectionRange(a, b);
        el.dispatchEvent(new Event('select'));
    }""", [start, end])


@pytest.mark.parametrize("engine", ["browser", "firefox", "webkit"])
def test_writing_selection_keeps_handwriting_only_on_the_sign(request, engine, server_url):
    with request.getfixturevalue(engine).new_page(viewport={"width": 390, "height": 830}) as page:
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        seed(page, server_url)
        intro = "긴 글 " * 68
        original = intro + "가각\n\n한글\n마무리"
        page.evaluate("data => KkuTools.send('memo.html', data)", {"text": "받아 온 글", "pen": PEN})
        note = page.locator("[data-memo-paper] textarea")
        expect(note).to_have_value("받아 온 글")
        note.fill(original)
        expect(note).to_have_value(original)
        send = page.locator("[data-send-part]")
        expect(send).to_have_count(1)
        send.click()
        expect(page.locator("[data-write-status]")).to_contain_text("200")
        select(note, 0, 201)
        expect(page.locator("[data-pick-hint]")).to_contain_text("201 / 200")
        send.click()
        expect(page.locator("[data-write-status]")).to_contain_text("200")
        select(note, len(intro), len(intro) + 6)
        expect(page.locator("[data-pick-hint]")).to_contain_text("5 / 200")
        expect(page.locator("[data-pick-hint]")).to_contain_text("full text")
        expect(send).to_contain_text("selection")
        send.click()
        preview = page.locator("[data-sign-preview]")
        expect(preview.locator("font-kku")).to_have_attribute("data-source", "가각 한글")
        expect(preview.locator('[data-pen-layer="가"]')).to_have_count(2)
        page.locator("[data-cancel-line]").click()
        expect(preview).to_be_hidden()
        expect(send).to_be_focused()
        expect(note).to_have_value(original)
        if engine == "browser":
            page.locator("[data-write-copy]").click()
            assert page.evaluate("window.copiedText") == original
            assert download(page, "[data-write-download]").decode() == original
        send.click()
        expect(preview).to_be_visible()
        select(note, len(intro), len(intro) + 2)
        expect(preview).to_be_hidden()
        select(note, len(intro), len(intro) + 6)
        send.click()
        expect(page.locator("[data-confirm-line]")).to_be_focused()
        page.keyboard.press("Enter")
        sign = page.locator("[data-sign-editor] input")
        expect(sign).to_have_value("가각 한글")
        assert "sign.html?hangul-font=none#from=" in page.url
        assert received(page) == {"text": "가각 한글", "layout": "dubeol", "pen": {**PEN, "text": "가각 한글"}}
        expect(page.locator('[data-sign-text] [data-pen-layer="가"]')).to_have_count(2)
        preserved(page)
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
        page.locator('[data-colors] [data-color="#30d158"]').click()
        sign.focus()
        page.keyboard.press("Shift+ArrowLeft")
        page.keyboard.press("Shift+ArrowLeft")
        expect(page.locator("[data-pick-hint]")).to_contain_text("full text")
        expect(send).to_contain_text("selected text")
        expect(page.locator("[data-pick-hint]")).to_contain_text("2 / 80")
        send.click()
        expect(page.locator("#cr-text")).to_have_value("한글")
        assert received(page) == {"text": "한글"}
        assert "title.html?hangul-font=none#from=" in page.url
        page.go_back()
        expect(sign).to_have_value("가각 한글")
        expect(page.locator('[data-colors] [data-color="#30d158"]')).to_have_attribute("aria-pressed", "true")
        page.go_back()
        expect(note).to_have_value(original)
        page.reload()
        expect(note).to_have_value(original)
        assert received(page)["pen"]["text"] == original
        preserved(page)
        assert not errors


@pytest.mark.parametrize("engine", ["browser", "webkit"])
def test_writing_pick_boundaries_by_tapping_without_a_keyboard(request, engine, server_url):
    with request.getfixturevalue(engine).new_page(
        viewport={"width": 320, "height": 720}, has_touch=True, is_mobile=True
    ) as page:
        page.goto(urljoin(server_url, "memo.html?hangul-font=device"))
        page.evaluate("FontKkuMemo.editor.setValue('날이 참 좋다')")
        pick = page.locator("[data-pick-text]")
        send = page.locator("[data-send-part]")
        expect(pick).to_have_count(1)

        def tap_before(char):
            at = page.locator(f'.kk-line [part="glyph"][data-source="{char}"]')
            at.scroll_into_view_if_needed()
            box = at.bounding_box()
            page.touchscreen.tap(box["x"] + 1, box["y"] + box["height"] / 2)

        pick.tap()
        expect(send).to_be_disabled()
        tap_before("다")
        tap_before("다")
        expect(send).to_be_disabled()
        expect(page.locator("[data-pick-hint]")).to_contain_text("한 글자")
        page.keyboard.press("Escape")
        expect(send).to_be_enabled()
        expect(pick).to_have_text("일부 선택")
        pick.tap()
        tap_before("다")
        tap_before("참")
        expect(send).to_have_text("선택한 글만 전광판에 띄우기")
        assert page.locator("[data-memo-paper] textarea").evaluate("el => el.selectionDirection") == "backward"
        pick.tap()
        expect(send).to_have_text("전광판에 띄우기")
        pick.tap()
        tap_before("참")
        tap_before("다")
        send.tap()
        expect(page.locator("[data-sign-editor] input")).to_have_value("참 좋")
        pick.tap()
        tap_before("참")
        tap_before("좋")
        expect(send).to_have_text("선택한 글만 제목으로 보내기")
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
        send.tap()
        expect(page.locator("#cr-text")).to_have_value("참 ")


@pytest.mark.parametrize("engine", ["browser", "firefox", "webkit"])
def test_writing_title_counts_clusters_and_restores_direct_sign(request, engine, server_url):
    with request.getfixturevalue(engine).new_page(viewport={"width": 320, "height": 760}) as page:
        page.goto(urljoin(server_url, "sign.html?hangul-font=device#t=이전&f=chalk&m=static"))
        expect(page.locator('[data-writing] a[href="./terminal.html"]')).to_be_visible()
        phrase = "봄" * 79 + "👩‍🎓"
        sign = page.locator("[data-sign-editor] input")
        send = page.locator("[data-send-part]")
        expect(send).to_have_count(1)
        sign.fill(phrase + "날")
        send.press("Enter")
        expect(page.locator("[data-write-status]")).to_contain_text("80")
        select(sign, 0, 6)
        expect(page.locator("[data-pick-hint]")).to_contain_text("6 / 80")
        assert page.locator("[data-sign-editor] .kk-editor-view").evaluate("el => el.scrollLeft") == 0
        select(sign, 79, 80)
        expect(send).to_have_text("선택한 글만 제목으로 보내기")
        send.press("Enter")
        expect(page.locator("[data-write-status]")).to_contain_text("글자 중간")
        expect(sign).to_have_value(phrase + "날")
        sign.fill(phrase)
        page.locator('[data-colors] [data-color="#30d158"]').click()
        send.press("Enter")
        expect(page.locator("#cr-text")).to_have_value(phrase)
        assert received(page) == {"text": phrase}
        page.go_back()
        expect(sign).to_have_value(phrase)
        options = parse_qs(urlsplit(page.url).fragment)
        assert options["t"] == [phrase] and options["c"] == ["30d158"] and options["f"] == ["chalk"]


@pytest.mark.parametrize("engine", ["browser", "firefox", "webkit"])
def test_writing_shared_sign_back_keeps_the_edit_private(request, engine, server_url):
    with request.getfixturevalue(engine).new_page() as page:
        seed(page, server_url)
        shared = page.evaluate("""pen => KkuTools.pack('s1', {text:'가각', mode:'static', pen})""", PEN)
        address = urljoin(server_url, "sign.html?hangul-font=none" + shared)
        page.goto(address)
        sign = page.locator("[data-sign-editor] input")
        expect(sign).to_have_value("가각")
        sign.fill("가각 봄날")
        page.locator('[data-colors] [data-color="#30d158"]').click()
        select(sign, 3, 5)
        page.locator("[data-send-part]").press("Enter")
        expect(page.locator("#cr-text")).to_have_value("봄날")
        assert received(page) == {"text": "봄날"}
        page.go_back()
        expect(sign).to_have_value("가각 봄날")
        assert page.url == address
        expect(page.locator('[data-colors] [data-color="#30d158"]')).to_have_attribute("aria-pressed", "true")
        expect(page.locator('[data-sign-text] [data-pen-layer="가"]')).to_have_count(2)
        assert page.evaluate("!Object.keys(sessionStorage).some(key => key.startsWith('font-kku:sign-return:'))")
        page.reload()
        expect(sign).to_have_value("가각")
        preserved(page)


def test_writing_selection_is_only_for_transfer_and_result_links_open_full_text(page, server_url):
    seed(page, server_url)
    page.goto(urljoin(server_url, "memo.html?hangul-font=device"))
    original = "준비물\n가을 소풍\n한글 모임\n뒷정리"
    page.evaluate("text => KkuTools.send('memo.html', { text })", original)
    field = page.locator("[data-memo-paper] textarea")
    expect(field).to_have_value(original)
    select(field, original.index("가을"), original.index("뒷정리") - 1)
    expect(page.locator("[data-pick-hint]")).to_contain_text("글 전체")
    link = result_link(page)
    expect(page.locator("[data-writing-share]")).to_contain_text("메모 전체")
    tool = result_link(page, tool_only=True)
    assert not urlsplit(tool).fragment
    with page.context.browser.new_page() as other:
        other.goto(tool)
        expect(other.locator("[data-memo-paper] textarea")).to_have_value("")
        other.goto(link)
        expect(other.locator("[data-memo-read] font-kku")).to_have_count(4)
        assert other.evaluate("FontKkuMemo.state().text") == original
        page.click("[data-send-part]")
        page.click("[data-confirm-line]")
        sign = page.locator("[data-sign-editor] input")
        expect(sign).to_have_value("가을 소풍 한글 모임")
        select(sign, 0, 5)
        other.goto(result_link(page))
        expect(page.locator("[data-writing-share]")).to_contain_text("문구 전체")
        expect(other.locator("[data-sign-editor] input")).to_have_value("가을 소풍 한글 모임")
        page.click("[data-send-part]")
        expect(page.locator("#cr-text")).to_have_value("가을 소풍")
        expect(page.locator("#cr-share-scope")).to_contain_text("제목 전체")
    preserved(page)


def test_writing_send_keeps_unsaved_original_and_removes_temporary_copy(page, server_url):
    page.add_init_script("""{
        const save = Storage.prototype.setItem;
        Storage.prototype.setItem = function (key, value) {
            if (window.block && key.startsWith(window.block)) throw new DOMException("Full", "QuotaExceededError");
            return save.call(this, key, value);
        };
    }""")
    seed(page, server_url)
    page.evaluate("window.block = 'font-kku:type-return:'")
    page.locator("[data-type-example]").click()
    page.locator('[data-send="memo.html"]').click()
    expect(page.locator("[data-write-status]")).to_contain_text("Could not save")
    expect(page.locator("[data-type-editor] textarea")).to_have_value("한글")
    assert page.evaluate("!Object.keys(sessionStorage).some(key => key.startsWith('font-kku:tools:1:'))")
    preserved(page)
    page.goto(urljoin(server_url, "memo.html?hangul-font=none"))
    page.evaluate("window.block = 'font-kku-memo'")
    page.evaluate("FontKkuMemo.editor.setValue('내 메모와 새 문장')")
    field = page.locator("[data-memo-paper] textarea")
    select(field, 6, 10)
    send = page.locator("[data-send-part]")
    send.click()
    expect(page.locator("[data-write-status]")).to_contain_text("Could not save")
    expect(field).to_have_value("내 메모와 새 문장")
    preserved(page)
    page.evaluate("window.block = null")
    send.click()
    sign = page.locator("[data-sign-editor] input")
    expect(sign).to_have_value("새 문장")
    # 받는 사본은 쓸 수 있지만 오래된 탭 초안을 갱신할 수 없는 경우다.
    page.evaluate("window.block = 'font-kku:tools:1:' + location.hash.slice(6)")
    sign.fill("새 문장 편집")
    select(sign, 5, 7)
    send.press("Enter")
    expect(page.locator("[data-write-status]")).to_contain_text("Could not save")
    expect(sign).to_have_value("새 문장 편집")
    assert received(page)["text"] == "새 문장"
    assert page.evaluate("Object.keys(sessionStorage).filter(key => key.startsWith('font-kku:tools:1:')).length") == 1
    page.evaluate("window.block = null")
    send.press("Enter")
    expect(page.locator("#cr-text")).to_have_value("편집")
    page.go_back()
    expect(sign).to_have_value("새 문장 편집")
    expect(page.locator("[data-sign-storage]")).not_to_contain_text("Could not save")
    page.go_back()
    expect(field).to_have_value("내 메모와 새 문장")


def test_writing_direct_sign_waits_for_the_edited_address(page, server_url):
    page.goto(urljoin(server_url, "sign.html?hangul-font=device#t=원래값"))
    address = page.url
    page.evaluate("""() => {
        const replace = history.replaceState.bind(history);
        history.replaceState = (...args) => {
            if (!window.allowSave) throw new DOMException('Busy', 'SecurityError');
            replace(...args);
        };
    }""")
    sign = page.locator("[data-sign-editor] input")
    sign.fill("바꾼 문구")
    send = page.locator("[data-send-part]")
    for _ in range(2):
        send.press("Enter")
        expect(page.locator("[data-write-status]")).to_contain_text("저장하지 못해")
        assert page.url == address
        expect(sign).to_have_value("바꾼 문구")
    page.evaluate("window.allowSave = true")
    send.press("Enter")
    expect(page.locator("#cr-text")).to_have_value("바꾼 문구")
    page.go_back()
    expect(sign).to_have_value("바꾼 문구")
    assert parse_qs(urlsplit(page.url).fragment)["t"] == ["바꾼 문구"]


@pytest.mark.parametrize("language", ["none", "device"])
def test_writing_keyboard_and_preview_explain_transfer_the_same_way(page, server_url, language):
    page.add_init_script("""Object.defineProperty(window,'sessionStorage',{get(){throw new Error('disabled')}})""")
    page.goto(urljoin(server_url, f"apps.html?hangul-font={language}#ime-title"))
    page.locator("[data-ime-sign]").click()
    message = page.locator("#dir-status").text_content()
    assert ("Could not send" if language == "none" else "건네지 못했어요") in message
    expect(page.locator("[data-ime-out]")).to_have_attribute("data-source", "안녕하세요")
    page.goto(urljoin(server_url, f"type.html?hangul-font={language}"))
    page.locator("[data-type-example]").click()
    page.locator('[data-send="sign.html"]:not([data-confirm-line])').click()
    expect(page.locator("[data-write-status]")).to_have_text(message)
    expect(page.locator("[data-type-editor] textarea")).to_have_value("한글")


@pytest.mark.parametrize("name, limit", [("type", 5000), ("memo", 5000), ("sign", 200)])
def test_writing_transfer_matches_input_length(page, server_url, name, limit):
    page.goto(urljoin(server_url, f"{name}.html?hangul-font=device"))
    expect(page.locator(".kk-editor-input")).to_have_attribute("maxlength", str(limit))
    assert page.evaluate("""([name, limit]) => {
        const check = text => KkuTools.textError(name + '.html', text);
        return !check('봄'.repeat(limit - 2) + '🌱') && !!check('봄'.repeat(limit - 1) + '🌱');
    }""", [name, limit])
