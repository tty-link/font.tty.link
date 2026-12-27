"""글꼴을 비교하고, 문구와 함께 옮겨서, 같은 글꼴을 받는 동선을 검증한다."""

import re
from urllib.parse import urljoin, urlsplit

from playwright.sync_api import expect

from test_site_creative import download, open_tool
from test_site_font_files import ink


def test_file_handoff_keeps_text_in_tab_and_family_in_file(page, server_url):
    page.set_viewport_size({"width": 320, "height": 690})
    profiles = []
    page.on("request", lambda request: profiles.append(urlsplit(request.url).path))
    page.goto(urljoin(server_url, "fonts.html?font=chalk"))
    page.wait_for_function("() => FontKku.fontInfo(document.querySelector('.is-picked .fp-stage > .font-kku'))?.loaded")
    # 분필로 바로 들어오면 화면 밖의 대표 글꼴과 두 줄 견본까지 받지는 않는다.
    assert "/lib/profiles/chalk.css" in profiles
    assert not {"/lib/profiles/malang.css", "/lib/profiles/sprite-example.css"}.intersection(profiles)
    phrase = "한글의 봄 " * 7 + "꽃"
    page.fill("[data-picks-text]", phrase)
    target = page.locator("[data-picks-file]")
    expect(target).to_have_attribute("href", "./font-file.html?font=chalk")
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    label = page.locator("[data-picks-name]").inner_text()
    target.press("Enter")
    page.wait_for_url("**/font-file.html#from=*")
    assert re.fullmatch("from=[0-9a-f]{24}", urlsplit(page.url).fragment)
    expect(page.locator("#file-source")).to_have_value("chalk")
    expect(page.locator("#file-source-label")).to_have_text(label)
    expect(page.locator("#file-name")).to_have_value("폰꾸 분필")
    expect(page.locator("#file-preview")).to_have_attribute("data-fy-sprite-paint", "mask")
    assert page.locator("#file-preview [part~=jamo]").first.evaluate(
        "node => getComputedStyle(node).color === getComputedStyle(node.closest('.cr-plate')).color"
    )
    expect(page.locator("#cr-text")).to_have_value(phrase)
    expect(page.locator("#file-compare")).to_have_attribute("href", "./fonts.html?font=chalk")
    page.locator("#file-scope").select_option("text")
    filename, data = download(page, "file-ttf", ".ttf")
    assert filename.startswith("폰꾸-분필-문장판-")
    expected = ink(page, data, "한봄꽃")
    assert all(expected)
    if page.locator("#file-woff").is_visible():
        _, web = download(page, "file-woff", ".woff")
        assert web[:4] == b"wOFF" and ink(page, web, "한봄꽃") == expected


def test_file_handoff_follows_installed_fonts_and_direct_links(page, server_url):
    open_tool(page, server_url, "font-file")
    new = page.evaluate("FontKkuThemes.lineup?.groups.new || []")
    available = page.evaluate("Object.keys(FontKkuThemes.fonts).filter(id => id !== 'sprite-example')")
    choices = page.locator("#file-source option").evaluate_all("all => all.map(option => option.value)")
    assert len(choices) == len(set(choices))
    assert set(choices) == {"auto", *available, "vector-pixel", "pilgi-box", "dunggeun-box", "butgeul-box"}
    assert [font for font in choices if font in new] == new
    chosen = new[-1] if new else "dunggeun"
    page.set_viewport_size({"width": 320, "height": 410})
    page.goto(urljoin(server_url, "fonts.html?font=" + chosen))
    page.wait_for_function("() => FontKku.fontInfo(document.querySelector('.is-picked .fp-stage > .font-kku'))?.loaded")
    assert page.evaluate("window.scrollY") == 0
    target = page.locator("[data-picks-file]")
    expect(target).to_have_attribute("href", "./font-file.html?font=" + chosen)
    expected_label = page.locator("[data-picks-name]").inner_text()
    page.fill("[data-picks-text]", "이 탭의 문구")
    # 저장소 사용이 막히면 문구를 주소에 싣지 않고 선택 글꼴 링크로 이동한다.
    page.evaluate("() => { Storage.prototype.setItem = () => { throw new Error('storage unavailable'); }; }")
    target.click()
    page.wait_for_url("**/font-file.html?font=" + chosen)
    expect(page.locator("#file-source")).to_have_value(chosen)
    expect(page.locator("#file-source-label")).to_have_text(expected_label)
    expect(page.locator("#cr-text")).to_have_value("시작하는 봄")
    expect(page.locator("#file-preview")).to_have_attribute("font", chosen)
    page.locator("#file-scope").select_option("text")
    _, data = download(page, "file-ttf", ".ttf")
    assert all(ink(page, data, "시봄"))
    page.locator("#file-source").select_option("vector-pixel")
    expect(page.locator("#file-compare")).to_have_attribute("href", "./fonts.html")
    page.locator("#file-source").select_option("auto")
    expect(page.locator("#file-compare")).to_have_attribute("href", "./fonts.html?font=auto")
    open_tool(page, server_url, "font-file", "?font=constructor")
    expect(page.locator("#file-source")).to_have_value("auto")
    expect(page.locator("#cr-feedback")).to_contain_text("다른 글꼴")


def test_file_handoff_skips_presets_and_partial_examples(page, server_url):
    page.goto(urljoin(server_url, "fonts.html?font=neon"))
    target = page.locator("[data-picks-file]")
    expect(target).to_be_hidden()
    page.fill("[data-picks-search]", "sprite-example")
    expect(target).to_be_hidden()
    page.fill("[data-picks-search]", "sprite-system")
    expect(target).to_be_visible()
    expect(target).to_have_attribute("href", "./font-file.html?font=sprite-system")


def test_file_handoff_directory_distinguishes_handwriting_and_drawing(page, server_url):
    page.set_viewport_size({"width": 320, "height": 720})
    page.goto(urljoin(server_url, "apps.html#make"))
    expect(page.locator(".dir-item [data-app]")).to_have_count(8)
    card = page.locator(".dir-item:has([data-app=handwriting])")
    expect(card.locator("[data-app]")).to_have_attribute("href", "./handwriting.html")
    studio = page.locator("[data-category=make] .dir-studio")
    expect(studio).to_be_visible()
    expect(studio).to_have_attribute("href", "./font-studio.html#draw")
    page.click("[data-filter=write]")
    expect(studio).to_be_hidden()
    page.goto(urljoin(server_url, "apps.html?hangul-font=none#make"))
    expect(studio).to_have_text("Draw individual letters in Studio")
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
