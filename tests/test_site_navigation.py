"""사이트 공통 메뉴의 경로, 키보드 이동, 반응형 전환을 실제 브라우저에서 확인한다."""

import re
from urllib.parse import urljoin

import pytest
from playwright.sync_api import expect

from playwright_smoke import PUBLIC_NAV, click_nav, public_nav


def test_navigation_destinations_and_keyboard(page, server_url):
    page.goto(server_url + "#world=factory")
    nav = page.locator("header [data-demo-nav]")
    expect(page.locator("header .k-brand")).to_have_attribute("aria-current", "page")
    assert nav.locator("[data-demo-nav-link]").evaluate_all(
        "links => links.map(a => [a.dataset.demoNavLink, a.getAttribute('href')])"
    ) == [[slug, f"./{slug}.html"] for slug in PUBLIC_NAV]
    assert nav.locator("[data-nav-group] > button").all_text_contents() == ["폰꾸 소개", "개발 문서"]
    expect(nav.locator("[data-demo-nav-ai]")).to_have_attribute("href", "lib/skill/SKILL.md")
    for button in nav.locator("[data-nav-group] > button").all():
        panel = nav.locator("#" + button.get_attribute("aria-controls"))
        expect(panel).to_be_hidden()
        button.focus()
        page.keyboard.press("Enter")
        expect(button).to_have_attribute("aria-expanded", "true")
        expect(panel).to_be_visible()
        expect(nav.locator(".nav-panel:visible")).to_have_count(1)
        page.keyboard.press("Tab")
        expect(panel.locator("a").first).to_be_focused()
        page.keyboard.press("Escape")
        expect(panel).to_be_hidden()
        expect(button).to_be_focused()

    nav.locator('[data-nav-group="intro"] button').click()
    nav.locator('[data-nav-group="read"] button').click()
    expect(nav.locator(".nav-panel:visible")).to_have_count(1)
    expect(nav.locator("#nav-read")).to_be_visible()
    page.locator(".wh-home h1:visible").click()
    expect(nav.locator(".nav-panel:visible")).to_have_count(0)
    page.keyboard.press("Escape")
    click_nav(page, "showcase")
    expect(page).to_have_url(urljoin(server_url, "showcase.html"))
    expect(nav.locator("[aria-current=page]")).to_have_attribute("data-demo-nav-link", "showcase")
    click_nav(page, "api-studio")
    expect(nav.locator("[data-nav-group=read]")).to_have_attribute("data-current", "")
    expect(nav.locator("[aria-current=page]")).to_have_attribute("data-demo-nav-link", "api-studio")
    expect(page.locator("[data-demo-context-next]")).to_have_attribute("href", "./basic-text.html")


@pytest.mark.parametrize("engine", ["browser", "webkit", "firefox"])
def test_navigation_adapts_without_losing_links(request, engine, server_url):
    instance = request.getfixturevalue(engine)
    page = instance.new_page(reduced_motion="reduce", viewport={"width": 320, "height": 640})
    try:
        page.goto(urljoin(server_url, "worlds.html"))
        nav = page.locator("[data-demo-nav]")
        toggle = nav.locator(".nav-toggle")
        menu = nav.locator("#nav-sections")
        for w, h in [(320, 640), (375, 667), (390, 844), (740, 320), (880, 610)]:
            page.set_viewport_size({"width": w, "height": h})
            expect(toggle).to_be_visible()
            expect(menu).to_be_hidden()
            expect(nav.locator("[data-demo-nav-link=apps]")).to_be_visible()
            expect(nav.locator("[data-demo-nav-link=showcase]")).to_be_visible()
            expect(nav.locator("[data-demo-nav-link=font-studio]")).to_be_visible()
            toggle.click()
            expect(toggle).to_have_attribute("aria-expanded", "true")
            expect(menu).to_be_visible()
            assert nav.locator("[data-demo-nav-link]:visible").evaluate_all(
                "items => items.map(item => item.dataset.demoNavLink)") == public_nav(page)
            expect(nav.locator("[aria-current=page]")).to_have_attribute("data-demo-nav-link", "worlds")
            assert nav.evaluate("""nav => [...nav.querySelectorAll('a, button')].every(node => {
              const box = node.getBoundingClientRect();
              return !box.width || (box.left >= 0 && box.right <= innerWidth && box.height >= 38);
            })""")
            assert menu.evaluate("el => el.scrollWidth <= el.clientWidth && el.getBoundingClientRect().bottom <= innerHeight")
            nav.locator("[data-demo-nav-ai]").focus()
            expect(nav.locator("[data-demo-nav-ai]")).to_be_in_viewport()
            page.keyboard.press("Escape")
            expect(toggle).to_be_focused()
            expect(menu).to_be_hidden()

        toggle.click()
        page.set_viewport_size({"width": 881, "height": 750})
        expect(toggle).to_be_hidden()
        expect(nav.locator(".nav-panel:visible")).to_have_count(0)
        expect(nav.locator("[aria-expanded=true]")).to_have_count(0)
        assert nav.locator("[data-demo-nav-link]").evaluate_all(
            "items => items.map(item => item.dataset.demoNavLink)") == PUBLIC_NAV
        nav.locator("[data-nav-group=read] button").click()
        expect(nav.locator("#nav-read")).to_be_visible()
        nav.locator("[data-nav-group=read] button").focus()
        page.set_viewport_size({"width": 360, "height": 700})
        # matchMedia 이벤트 전에도 데스크톱 메뉴가 페이지를 밀어내지 않아야 한다.
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
        expect(menu).to_be_hidden()
        expect(toggle).to_be_focused()
        click_nav(page, "terminal")
        expect(page).to_have_url(urljoin(server_url, "terminal.html"))
        expect(nav.locator("[aria-current=page]")).to_have_attribute("data-demo-nav-link", "terminal")
        click_nav(page, "font-studio")
        expect(page).to_have_url(re.compile(r"/font-studio\.html"))
        expect(nav.locator("[aria-current=page]")).to_have_attribute("data-demo-nav-link", "font-studio")
        toggle.click()
        expect(nav.locator("[data-demo-boundary-toggle]")).to_be_visible()
    finally:
        page.close()


def test_no_font_navigation_uses_english_for_labels_and_hints(page, server_url):
    page.goto(urljoin(server_url, "apps.html?hangul-font=none"))
    nav = page.locator("[data-demo-nav]")
    expect(nav).to_have_attribute("aria-label", "Site navigation")
    assert not re.search("[가-힣]", nav.text_content())
    expect(nav.locator("[data-demo-nav-link=apps]")).to_have_text("Tools")
    expect(page.locator("#open-sign")).to_have_text("LED sign")
    expect(page.locator("#open-memo")).to_have_text("Notepad")
    expect(nav.locator("[data-demo-nav-link=font-studio]")).to_have_text("Studio")


@pytest.mark.parametrize("anchor, destination", [
    ("remix", "remix"),
    ("new", "create"),
    ("like-prompt", "create"),
    ("apps", "apps"),
    ("bot", "terminal"),
])
def test_old_gallery_bookmarks_keep_the_query_and_back_button(page, server_url, anchor, destination):
    start = urljoin(server_url, "worlds.html")
    page.goto(start)
    page.goto(urljoin(server_url, f"showcase.html?from=bookmark#{anchor}"), wait_until="commit")
    expect(page).to_have_url(re.compile(rf"/{destination}\.html\?from=bookmark(?:#.*)?$"))
    current = "showcase" if destination in ("create", "remix") else destination
    expect(page.locator("[data-demo-nav] [aria-current=page]")).to_have_attribute("data-demo-nav-link", current)
    if anchor == "like-prompt":
        expect(page.locator("#like-prompt")).to_be_in_viewport()
    page.go_back()
    expect(page).to_have_url(start)


@pytest.mark.parametrize("width", [360, 1280])
def test_navigation_draw_and_related_tools_keep_the_studio_editor(page, server_url, width):
    page.set_viewport_size({"width": width, "height": 800})
    page.goto(server_url + "#world=factory")
    nav = page.locator("[data-demo-nav]")
    if width == 360:
        nav.locator(".nav-toggle").click()
    else:
        nav.locator("[data-nav-group=intro] button").press("Enter")
        for target in ("about", "worlds", "fonts", "effects"):
            page.keyboard.press("Tab")
            expect(nav.locator(f"[data-demo-nav-link={target}]")).to_be_focused()
    expect(nav.locator("a[href$='#draw'], a[href$='create.html'], a[href$='remix.html']")).to_have_count(0)
    page.keyboard.press("Escape")
    click_nav(page, "apps")
    page.locator("[data-filter=make]").press("Enter")
    draw = page.locator(".dir-studio")
    expect(draw).to_have_attribute("href", "./font-studio.html#draw")
    draw.press("Enter")
    expect(page).to_have_url(urljoin(server_url, "font-studio.html#draw"))
    expect(page.frame_locator("[data-studio-host] iframe").locator("[data-draw-canvas]")).to_be_visible()
    expect(nav.locator("[aria-current=page]")).to_have_attribute("data-demo-nav-link", "font-studio")
    # 이미 연 편집기가 사라지지 않게 그 안의 바로 가기는 새 탭을 쓴다.
    related = page.locator(".studio-routes a")
    assert related.evaluate_all("links => links.map(a => a.getAttribute('href'))") == [
        "./ai-font.html", "./lib/studio/font-mix.html", "./lib/studio/reading.html", "./lib/studio/mixed-example.html"
    ]
    for link in related.all():
        expect(link).to_be_visible()
        expect(link).to_have_attribute("target", "_blank")
        expect(link).to_have_attribute("rel", "noopener")
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")


def test_studio_opens_role_example_and_preserves_drawing_page(page, server_url):
    page.goto(urljoin(server_url, "font-studio.html#draw"))
    canvas = page.frame_locator("[data-studio-host] iframe").locator("[data-draw-canvas]")
    expect(canvas).to_be_visible()
    with page.expect_popup() as opening:
        page.locator('.studio-routes a[href$="/mixed-example.html"]').click()
    example = opening.value
    try:
        expect(example).to_have_url(urljoin(server_url, "lib/studio/mixed-example.html"))
        example.locator("[data-example-text]").fill("봉선화 밭")
        example.locator("[data-example-toggle-eo]").click()
        example.locator("[data-example-roundtrip]").click()
        expect(example.locator("[data-example-roundtrip-status]")).to_have_attribute("data-roundtrip-ok", "true")
    finally:
        example.close()
    expect(canvas).to_be_visible()
    expect(page).to_have_url(urljoin(server_url, "font-studio.html#draw"))


@pytest.mark.parametrize("engine", ["browser", "webkit", "firefox"])
def test_demo_skip_link_focuses_the_visible_heading(request, engine, server_url):
    """목록과 이전·다음 링크를 건너뛴 뒤에도 고정 메뉴가 본문 제목을 가리지 않는다."""
    browser = request.getfixturevalue(engine)
    with browser.new_page(reduced_motion="reduce", viewport={"width": 320, "height": 720}) as page:
        for slug in ["animation-catalog", "api-studio", "basic-text", "faces",
                     "layout-modes", "shape-comparison", "sprite-demo"]:
            page.goto(urljoin(server_url, slug + ".html"))
            main = page.get_by_role("main")
            expect(main).to_have_count(1)
            heading = main.get_by_role("heading", level=1)
            skip = page.get_by_role("link", name="본문으로 건너뛰기")
            page.keyboard.press("Tab")
            if engine == "webkit" and not skip.evaluate("el => el === document.activeElement"):
                # 키보드 탐색 설정에 따라 Tab으로 링크를 건너뛰는 WebKit도 있다.
                page.goto(urljoin(server_url, slug + ".html"))
                page.keyboard.press("Alt+Tab")
            expect(skip).to_be_focused()
            expect(skip).to_be_in_viewport(ratio=1)
            skip.press("Enter")
            expect(heading).to_be_focused()
            expect(heading).to_be_in_viewport(ratio=1)
            assert heading.evaluate("""target => target.getBoundingClientRect().top >=
                document.querySelector(".demo-topbar").getBoundingClientRect().bottom""")
            if slug == "api-studio":
                page.keyboard.press("Tab")
                assert main.evaluate("root => root.contains(document.activeElement)")
