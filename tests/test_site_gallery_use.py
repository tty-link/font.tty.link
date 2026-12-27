"""갤러리에서 실제 보이는 이름으로 찾아 미리보고 승인한 칸만 사본에 담는다."""
from unicodedata import normalize
from urllib.parse import urljoin

from playwright.sync_api import expect

from test_site_preserve import engine_page
from test_site_reusable import gallery, intercept_package


def test_gallery_search_matches_the_controls_and_defers_ime(engine_page, server_url):
    page = engine_page
    page.goto(urljoin(server_url, "showcase.html"))
    search = page.locator("[data-showcase-search]")
    cards = page.locator("[data-case]:not([hidden])")
    items = gallery()
    for text, feature in (("직접 입력", "입력하면 다시 그림"), ("직접입력", "입력하면 다시 그림"),
                          ("씨앗변주", "씨앗 변주"), ("움직임", "움직임"), ("인쇄용", "인쇄용")):
        search.fill(normalize("NFD", text))
        expected = [file for file, item in items.items() if feature in item.get("features", ())]
        assert cards.evaluate_all("nodes => nodes.map(el => el.dataset.case)") == expected
        expect(cards.first.locator(".sc-kind")).to_contain_text("직접 입력" if text.startswith("직접") else feature)
    search.fill("직접 입력 인쇄용")
    printed = [file for file, item in items.items() if {"입력하면 다시 그림", "인쇄용"} <= set(item.get("features", ()))]
    assert cards.evaluate_all("nodes => nodes.map(el => el.dataset.case)") == printed
    search.press("ArrowDown")
    expect(cards.first.locator("[data-view-case]")).to_be_focused()
    for text in ("달빛극장", "moon-cinema.html", "#case-moon-cinema"):
        search.fill(text)
        expect(cards).to_have_count(1)
        expect(cards).to_have_attribute("data-case", "moon-cinema.html")
    expect(cards.locator("iframe")).to_be_visible()
    search.evaluate("""field => {
      window.frameBefore = document.querySelector('[data-case]:not([hidden]) iframe');
      field.dispatchEvent(new CompositionEvent("compositionstart"));
      field.value = '입력하는 중';
      field.dispatchEvent(new InputEvent("input", {isComposing:true}));
      field.dispatchEvent(new InputEvent("input"));
    }""")
    search.press("Enter")
    expect(page.locator("[data-viewer]")).to_be_hidden()
    assert page.evaluate("frameBefore.isConnected")
    search.evaluate("""field => {
      field.value = '받침탐정';
      field.dispatchEvent(new CompositionEvent("compositionend"));
    }""")
    expect(cards).to_have_attribute("data-case", "final-sound.html")
    search.press("Enter")
    expect(page.locator("#viewer-title")).to_have_text("받침 탐정")
    page.keyboard.press("Escape")
    expect(search).to_be_focused()
    expect(search).to_have_value("받침탐정")


def test_gallery_copy_stays_inside_the_dialog(engine_page, server_url):
    page = engine_page
    page.add_init_script("""Object.defineProperty(navigator, "clipboard", {value: {
      writeText: async () => { throw new Error("declined"); }
    }});
    window.attempts = [];
    document.execCommand = action => {
      const el = document.activeElement;
      attempts.push([action, el.tagName, !!el.closest("dialog[open]"), el.selectionStart,
        el.selectionEnd === el.value?.length, el.value]);
      return attempts.length === 1;
    };""")
    page.goto(urljoin(server_url, "showcase.html"))
    page.click("#case-moon-cinema [data-view-case]")
    page.click("[data-viewer-info]")
    ask = page.locator("[data-ask-ai]")
    requested = ask.get_attribute("data-copy-text")
    ask.focus()
    ask.press("Enter")
    expect(ask).to_have_text("복사됨")
    expect(ask).to_be_focused()
    assert page.evaluate("attempts[0]") == ["copy", "TEXTAREA", True, 0, True, requested]
    page.evaluate("() => { navigator.clipboard.writeText = () => { throw new Error('blocked'); }; }")
    page.click("[data-template]:not([data-template-download])")
    manual = page.locator("[data-copy-manual] textarea")
    expect(manual).to_be_focused()
    assert manual.evaluate("el => el.selectionStart === 0 && el.selectionEnd === el.value.length && el.readOnly")
    html = manual.input_value()
    assert "달빛" in html and page.evaluate("FontKkuSite.RUNTIME") in html
    assert page.evaluate("attempts[1]") == ["copy", "TEXTAREA", True, 0, True, html]
    manual.press("ArrowRight")
    expect(page.locator("#viewer-title")).to_have_text("달빛 극장 전광판")
    page.click("[data-viewer-next]")
    expect(page.locator("[data-copy-manual]")).to_be_hidden()
    assert not page.locator("[data-copy-manual] textarea").input_value()


def test_gallery_save_selected_fields_without_storage(engine_page, server_url, tmp_path):
    page = engine_page
    origin = urljoin(server_url, "showcase.html")
    files = []
    entries = {
        "craft-class": {"#hoop-input": "하늘"},
        "postmark": {"#stamp-word": normalize("NFD", "한글"), "#message": "봄 </script> 별", "#right": "11"},
        "weekly-menu": {"#bread-name": "밤빵", "#bread-price": "3,500"},
    }
    for slug, fields in entries.items():
        page.goto(origin + "#case-" + slug)
        page.click("#case-" + slug + " [data-view-case]")
        check = page.locator("[data-carry-check]")
        save = page.locator("[data-carry-save]")
        expect(check).to_be_enabled()
        expect(check).not_to_be_checked()
        expect(save).to_be_hidden()
        view = page.frame_locator("[data-viewer-frame]")
        if slug == "craft-class":
            view.locator("[name=name]").fill("사본에 없는 이름")
            view.locator("[name=phone]").fill("사본에 없는 연락처")
        for selector, value in fields.items():
            el = view.locator(selector)
            if el.evaluate("e => e.tagName === 'SELECT'"):
                el.select_option(value)
            else:
                el.fill(value)
        page.evaluate("() => { Storage.prototype.setItem = () => { throw new DOMException('full', 'QuotaExceededError'); }; }")
        check.check()
        warning = page.locator("[data-carry-warning]")
        if slug == "weekly-menu":
            expect(warning).to_contain_text("메뉴 초안")
            view.locator("#bread-price").fill("3500")
            expect(warning).to_be_empty()
            view.locator("#bread-price").fill("3,500")
        if gallery()[slug + ".html"].get("copyFonts"):
            expect(warning).to_contain_text("공개판")
        assert page.locator("[data-viewer]").evaluate("el => el.scrollWidth <= el.clientWidth + 1")
        with page.expect_download() as saved:
            save.click()
        assert saved.value.suggested_filename == slug + "-edited.html"
        path = tmp_path / saved.value.suggested_filename
        saved.value.save_as(path)
        html = path.read_text(encoding="utf-8")
        assert "사본에 없는 이름" not in html and "사본에 없는 연락처" not in html
        assert "봄 </script> 별" not in html and "../lib/" not in html
        assert page.evaluate("FontKkuSite.RUNTIME") in html
        files.append((slug, path))
        check.uncheck()
        expect(save).to_be_hidden()
        page.click("[data-viewer-close]")
    requests = intercept_package(page)
    for slug, path in files:
        requests.clear()
        page.goto(path.as_uri())
        assert "font-kku.js" in requests
        for selector, value in entries[slug].items():
            expect(page.locator(selector)).to_have_value(value)
        if slug == "craft-class":
            expect(page.locator("[name=name]")).to_have_value("")
            expect(page.locator("[name=phone]")).to_have_value("010-0000-0000")
        if slug == "postmark":
            expect(page.locator(".message").first).to_have_text(entries[slug]["#message"])
            mapping = gallery()[slug + ".html"].get("copyFonts", {})
            for before, after in mapping.items():
                assert "profiles/" + before + ".css" not in requests
                assert "profiles/" + after + ".css" in requests
            page.click("#advance")
            expect(page.locator("#right")).to_have_value("12")


def test_gallery_save_cancels_a_late_result_and_can_retry(page, server_url):
    page.goto(urljoin(server_url, "showcase.html"))
    page.click("#case-moon-cinema [data-view-case]")
    check = page.locator("[data-carry-check]")
    save = page.locator("[data-carry-save]")
    title = page.frame_locator("[data-viewer-frame]").locator("input[name=title]")
    title.fill("초안")
    check.check()
    downloads = []
    page.on("download", lambda result: downloads.append(result.suggested_filename))
    path = "**/examples/moon-cinema.html"
    page.route(path, lambda route: route.abort(), times=1)
    save.click()
    expect(page.locator("[data-carry-error]")).to_contain_text("읽지 못했어요")
    expect(title).to_have_value("초안")
    for action in ("edit", "uncheck", "next"):
        pending = []
        page.route(path, lambda route: pending.append(route), times=1)
        with page.expect_request(path):
            save.click()
        expect(save).to_be_disabled()
        if action == "edit":
            title.fill("고친 영화")
        elif action == "uncheck":
            check.uncheck()
        else:
            page.click("[data-viewer-next]")
        with page.expect_response(path):
            pending.pop().continue_()
        if action == "edit":
            expect(page.locator("[data-carry-note]")).to_contain_text("입력이 바뀌었어요")
        if action == "uncheck":
            expect(save).to_be_hidden()
            check.check()
    page.click("[data-viewer-prev]")
    check.check()
    title.fill("새 영화")
    with page.expect_download() as saved:
        save.click()
    assert "새 영화" in saved.value.path().read_text()
    note = page.locator("[data-carry-note]")
    expect(note).to_contain_text("담았어요")
    title.fill("한 번 더")
    expect(note).to_contain_text("위 항목만")
    assert downloads == ["moon-cinema-edited.html"]
