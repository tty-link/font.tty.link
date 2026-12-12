"""영문 키를 조합하고 웹폰트와 기기 글자 없이 그림 자소가 실제로 보이는지 검사한다."""

from io import BytesIO
from urllib.parse import urljoin, urlsplit

from PIL import Image
import pytest
from playwright.sync_api import expect


@pytest.mark.parametrize("engine", ["browser", "firefox", "webkit"])
def test_image_typing_without_web_fonts(request, engine, server_url):
    browser = request.getfixturevalue(engine)
    with browser.new_page(viewport={"width": 320, "height": 640}) as page:
        errors, fonts, sheets = [], [], []

        def intercept(route):
            if route.request.resource_type == "font":
                fonts.append(route.request.url)
                route.abort()
            else:
                route.continue_()

        def sprite(response):
            if urlsplit(response.url).path.endswith("/profiles/sprite-system.svg"):
                sheets.append(response.ok)

        page.route("**/*", intercept)
        page.on("response", sprite)
        page.on("pageerror", lambda exc: errors.append(str(exc)))
        page.add_init_script("""Object.defineProperty(navigator, 'clipboard', {
          value: {writeText: async text => {window.copied = text}}
        })""")
        page.goto(urljoin(server_url, "apps.html?hangul-font=none#ime-title"))
        expect(page.locator("#ime-title")).to_have_text("Try the keyboard")
        expect(page.locator("#ime-title")).to_be_in_viewport(ratio=1)
        keys = page.locator("[data-ime-keys]")
        output = page.locator("[data-ime-out]")
        copy = page.locator("[data-ime-copy]")
        page.locator("[data-ime-clear]").click()
        expect(keys).to_be_focused()
        expect(copy).to_be_disabled()
        keys.press_sequentially("gksrmf")
        expect(output).to_have_attribute("data-source", "한글")
        expect(output).to_have_attribute("data-fy-material", "sprite")
        expect(output.locator("[data-sprite-jamo-kind]")).to_have_count(6)

        # 언어 설정 시뮬레이션만으로는 실제 시스템 글꼴이 남는다. 글자 칠을 지우고
        # 자소판 배경 이미지로 그려진 두 칸에 각각 검은 잉크가 있는지 확인한다.
        page.add_style_tag(content="""
            [data-ime-out], [data-ime-out] * {
                color: transparent !important; -webkit-text-fill-color: transparent !important;
                text-shadow: none !important;
            }
            [data-ime-out] { background-color: white !important }
        """)
        assert output.evaluate("""node => [...node.querySelectorAll('[data-sprite-jamo-kind]')]
            .every(j => getComputedStyle(j).backgroundImage !== 'none')""")
        with Image.open(BytesIO(output.screenshot())) as shot:
            for side in range(2):
                area = (shot.width * side // 2, 0, shot.width * (side + 1) // 2, shot.height)
                assert shot.convert("L").crop(area).getextrema()[0] < 100
        assert sheets and all(sheets)
        copy.click()
        expect(page.locator("[data-ime-status]")).to_have_text("Copied")
        assert page.evaluate("window.copied") == "한글"
        keys.fill("jfs")
        for layout in ("sebeol-390", "sebeol-final"):
            page.locator(f"[data-ime-layout={layout}]").click()
            expect(output).to_have_attribute("data-source", "안")
        page.locator("[data-ime-demo] summary").click()
        expect(page.locator("[data-ime-demo] details")).to_contain_text("SVG")
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
        assert not fonts and not errors
