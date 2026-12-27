"""갤러리의 새 페이지·원본·입력 사본과 패키지에 따른 인쇄 경로를 실제 파일로 확인한다."""
import json
from pathlib import Path
from unicodedata import normalize
from urllib.parse import urljoin

import pytest
from playwright.sync_api import expect

from check_sample_cards import check_print
from playwright_smoke import ROOT_DIR, REMIX_PREVIEW_READY_JS
from test_site_preserve import engine_page
from test_site_reusable import fits, gallery, intercept_package


def save(page, button, folder):
    with page.expect_download() as download:
        page.click(button)
    target = folder / download.value.suggested_filename
    download.value.save_as(target)
    return target


def test_new_page_without_a_selection_and_print_filter_history(engine_page, server_url):
    page = engine_page
    url = urljoin(server_url, "showcase.html?from=sample")
    page.goto(url + "#print")
    search = page.locator("[data-showcase-search]")
    printed = page.locator("[data-showcase-print]")
    expect(printed).to_be_checked()
    expect(page.locator("[data-print-shop]")).to_be_visible()
    cards = page.locator("[data-case]:not([hidden])")
    files = [name for name, item in gallery().items() if "인쇄용" in item["features"]]
    assert cards.evaluate_all("nodes => nodes.map(el => el.dataset.case)") == files
    expect(page.locator("[data-showcase-shown]")).to_have_text(f"작품 {len(files)}편")
    fits(page)
    page.check('[data-showcase-feature][value="움직임"]')
    expect(page.locator("[data-print-shop]")).to_be_hidden()
    search.fill(normalize("NFD", "책갈피"))
    expect(cards).to_have_attribute("data-case", "book-club.html")
    expect(page).to_have_url(url + "#print")
    page.get_by_role("link", name="새 페이지 만들기", exact=True).click()
    expect(page).to_have_url(urljoin(server_url, "create.html"))
    page.go_back()
    expect(printed).to_be_checked()
    expect(search).to_have_value(normalize("NFD", "책갈피"))
    expect(cards).to_have_attribute("data-case", "book-club.html")
    page.click("[data-showcase-reset]")
    expect(page).to_have_url(url)
    expect(printed).not_to_be_checked()
    expect(cards).to_have_count(len(gallery()))
    page.reload()
    expect(printed).not_to_be_checked()
    expect(cards).to_have_count(len(gallery()))
    page.evaluate("location.hash = 'print'")
    expect(printed).to_be_checked()
    expect(cards).to_have_count(len(files))
    page.evaluate("location.hash = 'case-neon-sign'")
    expect(page.locator("#case-neon-sign")).to_be_in_viewport()
    expect(page.locator("[data-print-shop]")).to_be_hidden()


def test_local_gallery_explains_which_inputs_stay_in_preview(page):
    page.set_viewport_size({"width": 320, "height": 700})
    page.goto((ROOT_DIR / "showcase.html").resolve().as_uri() + "#case-name-tag")
    page.click("#case-name-tag [data-view-case]")
    note = page.locator("[data-local-input-note]")
    expect(note).to_contain_text("웹에서 갤러리")
    expect(note).to_be_visible()
    expect(page.locator("[data-viewer-carry]")).to_be_hidden()
    expect(page.locator("[data-viewer-info]")).to_be_visible()
    fits(page)
    page.click("[data-viewer-remix]")
    expect(page.locator("[data-remix-template]")).to_have_value("name-tag.html")
    expect(page.locator("[data-remix-carry]")).to_be_hidden()
    expect(note).to_be_visible()
    expect(note).to_contain_text("글꼴만")
    page.select_option("[data-remix-template]", "neon-sign.html")
    expect(note).to_be_hidden()
    fits(page)


def test_original_edited_and_remixed_files_keep_their_own_text(engine_page, server_url, tmp_path):
    page = engine_page
    url = urljoin(server_url, "showcase.html#print")
    page.goto(url)
    page.check('[data-showcase-feature][value="입력하면 다시 그림"]')
    card = page.locator("#case-name-tag")
    card.locator("[data-view-case]").click()
    expect(page.locator("[data-viewer-remix]")).to_contain_text("이 작품 고쳐 쓰기")
    expect(page.locator("[data-local-input-note]")).to_be_hidden()
    name = page.frame_locator("[data-viewer-frame]").locator("#guest-name")
    before = name.input_value()
    custom = "우리 </script> 모임"
    name.fill(custom)
    expect(page.locator("[data-carry-save]")).to_be_hidden()
    page.check("[data-carry-check]")
    expect(page.locator("[data-carry-note]")).to_contain_text("인터넷이 필요")
    edited = save(page, "[data-carry-save]", tmp_path)
    page.get_by_role("button", name="그대로 쓰기").click()
    expect(page.locator("#original-note")).to_contain_text("인터넷이 필요")
    original = save(page, "[data-template-download]", tmp_path)
    assert edited.name == "name-tag-edited.html" and original.name == "name-tag.html"
    assert "우리 " not in original.read_text() and custom not in edited.read_text()
    page.click("[data-viewer-info]")
    expect(name).to_have_value(custom)
    page.click("[data-viewer-remix]")
    page.wait_for_url("**/remix.html#remix=name-tag")
    page.wait_for_function(REMIX_PREVIEW_READY_JS)
    expect(page.locator("#copy-note")).to_contain_text("이름표 글")
    expect(page.locator("#copy-note")).to_contain_text("인터넷이 필요")
    expect(page.locator("[data-remix-studio]")).to_have_attribute("href", "./font-studio.html#draw")
    page.frame_locator("[data-remix-preview]").locator("#guest-name").fill("푸른 들")
    remixed = save(page, "[data-remix-download]", tmp_path)
    assert remixed not in (original, edited)
    page.go_back()
    expect(page).to_have_url(url)
    expect(page.locator("[data-showcase-feature]:checked")).to_have_count(2)
    expect(card).to_be_in_viewport()
    assert not page.evaluate("x => JSON.stringify([history.state, localStorage, sessionStorage]).includes(x)", custom)
    requests = intercept_package(page)
    for path, text in [(original, before), (edited, custom), (remixed, "푸른 들")]:
        requests.clear()
        page.goto(path.as_uri())
        assert "font-kku.js" in requests
        expect(page.locator("#guest-name")).to_have_value(text)
        expect(page.locator("#badge-name")).to_have_attribute("data-source", text)
        page.fill("#guest-name", "다시 쓰기")
        expect(page.locator("#badge-name")).to_have_attribute("data-source", "다시 쓰기")


def test_print_shop_opens_only_with_all_profiles_and_resaves_offline(engine_page, server_url, tmp_path):
    page = engine_page
    requested = []
    page.on("request", lambda req: requested.append(req.url) if req.url.startswith(("http:", "https:")) else None)
    page.goto(urljoin(server_url, "showcase.html"))
    shop = page.locator("[data-print-shop]")
    entry = shop.locator("[data-print-open]")
    search = page.locator("[data-showcase-search]")
    search.fill("작은 인쇄소")
    expect(shop).to_be_visible()
    expect(page.locator("[data-showcase-shown]")).to_have_text("작품 0편")
    if entry.count():
        search.press("ArrowDown")
        expect(entry).to_be_focused()
    search.fill("")
    expect(shop).to_be_hidden()
    page.check("[data-showcase-print]")
    expect(shop).to_be_visible()
    expect(page).to_have_url(urljoin(server_url, "showcase.html#print"))
    assert urljoin(server_url, "print-shop.html") not in requested
    templates = Path(__file__).resolve().parents[1] / "scripts/sample_cards/cards.json"
    cards = json.loads(templates.read_text())
    fonts = [key for card in cards.values() for key in card["fonts"]]
    names = json.loads((ROOT_DIR / "lib/spec/themes.json").read_text())["fonts"]
    available = all(key in names and (ROOT_DIR / f"lib/profiles/{key}.{ext}").is_file()
                    for key in fonts for ext in ("css", "svg"))
    assert (ROOT_DIR / "print-shop.html").is_file() == available
    if not available:
        expect(shop).to_contain_text("카드용 글꼴")
        expect(shop.locator("a")).to_have_count(0)
        expect(shop.locator("[data-print-offline]")).to_be_hidden()
        expect(page.locator("#case-name-tag")).to_be_visible()
        return
    expect(shop.locator("[data-print-offline]")).to_be_visible()
    entry.click()
    expect(page).to_have_url(urljoin(server_url, "print-shop.html"))
    expect(page.locator("#save")).to_be_enabled()
    expect(page.locator("#help")).to_contain_text("인터넷 없이")
    expect(page.locator("#types button")).to_have_count(len(cards))
    fits(page)
    requested.clear()
    page.route("http://**/*", lambda route: route.abort())
    page.route("https://**/*", lambda route: route.abort())
    page.fill("#title", "다른 명찰")
    page.click('#types button[value="snack"]')
    page.fill("#title", "달콩빵")
    page.fill("#line", "열두 시까지")
    page.select_option("#font", "puding")
    copy = save(page, "#save", tmp_path)
    assert "다른 명찰" not in copy.read_text()
    page.goto(copy.as_uri())
    expect(page.locator("#title")).to_have_value("달콩빵")
    expect(page.locator("#line")).to_have_value("열두 시까지")
    expect(page.locator("#font")).to_have_value("puding")
    page.fill("#title", "다시 구운 빵")
    page.select_option("#font", "kongkong")
    updated = save(page, "#save", tmp_path / "again")
    page.goto(updated.as_uri())
    expect(page.locator("#title")).to_have_value("다시 구운 빵")
    expect(page.locator("#font")).to_have_value("kongkong")
    expect(page.locator("#print")).to_be_enabled()
    check_print(page)
    assert not requested


def test_ime_search_and_manual_original_copy_stay_in_the_gallery(page, server_url):
    page.goto(urljoin(server_url, "showcase.html"))
    search = page.locator("[data-showcase-search]")
    search.fill("직접입력 인쇄용")
    search.press("ArrowDown")
    expect(page.locator("[data-case]:not([hidden]) [data-view-case]").first).to_be_focused()
    search.fill("한글이름표")
    search.evaluate("""el => {
        el.dispatchEvent(new CompositionEvent('compositionstart'));
        el.value = '달빛극장';
        el.dispatchEvent(new InputEvent('input', {isComposing:true}));
    }""")
    search.press("Enter")
    expect(page.locator("[data-viewer]")).to_be_hidden()
    expect(page.locator("#case-name-tag")).to_be_visible()
    search.dispatch_event("compositionend")
    search.press("Enter")
    expect(page.locator("#viewer-title")).to_have_text("달빛 극장 전광판")
    page.evaluate("""() => {
      Object.defineProperty(navigator, "clipboard", {value: { writeText: () => Promise.reject() }});
      document.execCommand = () => {
        window.inDialog = !!document.activeElement.closest("dialog[open]");
        return false;
      };
    }""")
    page.click("[data-viewer-info]")
    page.click("[data-template]:not([data-template-download])")
    manual = page.locator("[data-copy-manual] textarea")
    expect(manual).to_be_focused()
    assert page.evaluate("window.inDialog")
    assert manual.evaluate("el => el.readOnly && !el.selectionStart && el.selectionEnd === el.value.length")
    assert page.evaluate("FontKkuSite.RUNTIME") in manual.input_value()
    page.keyboard.press("Escape")
    expect(search).to_be_focused()


@pytest.mark.parametrize("failure, explanation", [
    pytest.param("QuotaExceededError", "저장할 공간", id="quota"),
    pytest.param("SecurityError", "브라우저 설정", id="blocked"),
])
def test_gallery_download_still_works_if_the_tab_cannot_store_an_edit(
    engine_page, server_url, tmp_path, failure, explanation,
):
    page = engine_page
    page.set_viewport_size({"width": 320, "height": 760})
    url = urljoin(server_url, "showcase.html#case-craft-class")
    page.goto(url)
    page.click("#case-craft-class [data-view-case]")
    frame = page.frame_locator("[data-viewer-frame]")
    frame.locator("#hoop-input").fill("달초롱")
    frame.locator("[name=name]").fill("나만 볼 이름")
    page.check("[data-carry-check]")
    page.evaluate("""failure => {
      const fail = () => { throw new DOMException("Unavailable", failure); };
      if (failure === "SecurityError") {
        Object.defineProperty(window, "sessionStorage", { get: fail });
      } else {
        Storage.prototype.setItem = fail;
      }
    }""", failure)
    before = page.url
    page.click("[data-viewer-remix]")
    warning = page.locator("[data-carry-error]")
    expect(warning).to_contain_text(explanation)
    expect(warning).to_contain_text("내 글 HTML 받기")
    expect(warning).to_be_visible()
    assert page.locator("[data-viewer]").evaluate("node => node.scrollWidth <= node.clientWidth + 1")
    expect(page.locator("[data-viewer]")).to_be_visible()
    expect(frame.locator("#hoop-input")).to_have_value("달초롱")
    expect(page.locator("[data-carry-check]")).to_be_checked()
    assert page.url == before
    copy = save(page, "[data-carry-save]", tmp_path)
    expect(page.locator("[data-carry-error]")).to_be_empty()
    assert "나만 볼 이름" not in copy.read_text()
    intercept_package(page)
    page.goto(copy.as_uri())
    expect(page.locator("#hoop-input")).to_have_value("달초롱")
    expect(page.locator("[name=name]")).to_have_value("")


def test_save_error_keeps_input_and_opt_out_cancels_a_late_download(page, server_url):
    page.goto(urljoin(server_url, "showcase.html#case-craft-class"))
    page.click("#case-craft-class [data-view-case]")
    frame = page.frame_locator("[data-viewer-frame]")
    frame.locator("#hoop-input").fill("달초롱")
    frame.locator("[name=name]").fill("개인 정보")
    page.check("[data-carry-check]")
    path = "**/examples/craft-class.html"
    button = page.locator("[data-carry-save]")
    page.route(path, lambda route: route.abort(), times=1)
    button.click()
    expect(page.locator("[data-carry-error]")).to_contain_text("읽지 못했어요")
    expect(frame.locator("#hoop-input")).to_have_value("달초롱")
    downloads, pending = [], []
    page.on("download", lambda download: downloads.append(download.suggested_filename))
    page.route(path, lambda route: pending.append(route), times=1)
    with page.expect_request(path):
        button.click()
    page.uncheck("[data-carry-check]")
    with page.expect_response(path):
        pending.pop().continue_()
    page.check("[data-carry-check]")
    frame.locator("#hoop-input").fill("수국풀")
    with page.expect_download() as saved:
        button.click()
    html = saved.value.path().read_text()
    assert "수국풀" in html and "달초롱" not in html and "개인 정보" not in html
    assert downloads == ["craft-class-edited.html"]
