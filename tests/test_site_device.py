"""기기 글꼴 체험과 같은 탭으로 이어지는 작업실, 원문과 명시적 공유 계약."""

import json
import re
from urllib.parse import urljoin, urlsplit

import pytest
from playwright.sync_api import expect

from playwright_smoke import ROOT_DIR, studio_content
from test_site_films import seek
from test_site_writing import fake_clipboard


def role_width(output, jamo):
    return output.locator(f'[data-jamo="{jamo}"]').evaluate_all(
        """nodes => nodes.map(n => Number(getComputedStyle(n).getPropertyValue('--fy-jamo-scale-x').trim() || 1))"""
    )


def fits(page):
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")


def start(page, server_url):
    fake_clipboard(page)
    page.goto(urljoin(server_url, "device-font.html"))
    output = page.locator("#df-output")
    expect(output).to_have_attribute("data-fy-face", "device")
    expect(output).to_have_attribute("data-fy-layout", "sebul-cases-v1")
    expect(output).to_have_attribute("data-source", "봄밤")
    return output


@pytest.mark.parametrize("engine", ["browser", "firefox", "webkit"])
def test_device_keyboard_focus_stays_clear_of_sticky_preview_and_navigation(request, server_url, engine):
    browser = request.getfixturevalue(engine)
    for width, height, motion in [(750, 700, "reduce"), (820, 650, "no-preference"),
                                  (850, 1024, "reduce"), (851, 800, "no-preference")]:
        with browser.new_page(viewport={"width": width, "height": height}, reduced_motion=motion) as page:
            start(page, server_url)
            page.locator(".df-back").focus()
            page.evaluate("window.scrollTo(0, 0)")
            for key in ("Tab", "Shift+Tab"):
                seen = []
                for _ in range(40):
                    page.keyboard.press(key)
                    focus = page.evaluate("""async () => {
                      await new Promise(requestAnimationFrame);
                      const el = document.activeElement;
                      if (!el.closest('#device-font') || el.matches('summary')) return null;
                      const {left, top, width, height} = el.getBoundingClientRect();
                      const target = document.elementFromPoint(left + width / 2, top + height / 2);
                      return [el.id || el.className || el.textContent.trim(), el.contains(target)];
                    }""")
                    if not focus:
                        break
                    name, visible = focus
                    assert visible, (key, width, name)
                    seen.append(name)
                    if name == ("df-open" if key == "Tab" else "df-back"):
                        break
                # Some engines omit buttons and links from the default tab order.
                assert "df-text" in seen


@pytest.mark.parametrize("engine", ["browser", "firefox", "webkit"])
def test_device_composition_and_touch_keep_the_title_intact(request, server_url, engine):
    browser = request.getfixturevalue(engine)
    with browser.new_page(viewport={"width": 375, "height": 700}, device_scale_factor=2,
                          has_touch=True, locale="ko-KR") as page:
        host = start(page, server_url)
        text = page.locator("#df-text")
        text.fill("비 온 ")
        text.tap()
        observed = text.evaluate("""input => {
          input.dispatchEvent(new CompositionEvent("compositionstart", {bubbles:true}));
          return ["ㅂ", "바", "밤"].map(piece => {
            input.value = "비 온 " + piece;
            input.dispatchEvent(new InputEvent("input", {inputType:"insertCompositionText",
              data:piece, isComposing:true, bubbles:true}));
            return document.getElementById("df-output").dataset.source;
          });
        }""")
        assert observed == ["비 온 "] * 3
        text.dispatch_event("compositionend")
        expect(host).to_have_attribute("data-source", "비 온 밤")
        assert not urlsplit(page.url).fragment
        limit = "여름밤🌸" * 20
        text.fill(limit)
        expect(host).to_have_attribute("data-source", limit)
        text.fill(limit + "봄")
        page.locator("[data-df-example]").first.tap()
        expect(text).to_have_value(limit + "봄")
        expect(host).to_have_attribute("data-source", limit)
        text.fill("봉선화 밭")
        page.locator("[data-df-layout=gothic]").tap()
        expect(host).to_have_attribute("data-fy-layout", "square-context-v1")
        expect(host).to_have_attribute("data-source", "봉선화 밭")
        fits(page)


@pytest.mark.parametrize("engine", ["browser", "firefox", "webkit"])
def test_device_editor_keeps_roles_and_title_while_switching_layout(request, server_url, engine):
    browser = request.getfixturevalue(engine)
    with browser.new_page(viewport={"width": 390, "height": 844}, locale="ko-KR") as page:
        errors = []
        page.on("pageerror", lambda err: errors.append(str(err)))
        host = start(page, server_url)
        assert not host.get_attribute("data-font")
        def first_b_widths():
            return host.locator('[data-jamo="ᄇ"]').evaluate_all("a=>a.map(n=>n.getBoundingClientRect().width)")

        default_widths = first_b_widths()
        page.locator("#df-scale").press("Home")
        assert role_width(host, "ᄇ") == [.75, .75]
        assert first_b_widths() == pytest.approx([.75 * x for x in default_widths], abs=.05)
        page.get_by_role("button", name="봉선화 밭", exact=True).click()
        expect(host).to_have_attribute("data-source", "봉선화 밭")
        assert role_width(host, "ᄇ") == [.75, .75]
        page.fill("#df-text", "각 마음 봄밤")
        page.locator("#df-family").select_option("malgun")
        page.locator("[data-df-role=finalG]").press("Enter")
        page.locator("#df-scale").press("End")
        page.locator("#df-before").click()
        assert role_width(host, "ᆨ") == [1]
        page.locator("#df-before").click()
        assert role_width(host, "ᆨ") == [1.2]
        page.get_by_role("button", name="가각 고곡", exact=True).click()
        assert role_width(host, "ᆨ") == [1.2, 1.2]
        page.locator("[data-df-role=medialA]").click()
        page.locator("#df-scale").press("Home")
        assert role_width(host, "ᅡ") == [.75, .75]
        assert role_width(host, "ᅩ") == [1, 1]
        assert role_width(host, "ᄀ") == [1] * 4
        assert role_width(host, "ᆨ") == [1.2, 1.2]
        page.locator("#df-restore").click()
        expect(page.locator("#df-text")).to_have_value("각 마음 봄밤")
        assert role_width(host, "ᄀ") == [1]
        assert role_width(host, "ᆨ") == [1.2]
        assert role_width(host, "ᄆ") == [1]
        for layout, profile in [("gothic", "square-context-v1"), ("jikgyeol", "sebul-fixed-v1"), ("auto", "sebul-cases-v1")]:
            page.locator(f"[data-df-layout={layout}]").press("Enter")
            expect(host).to_have_attribute("data-fy-font", layout if layout != "auto" else "sebul")
            assert host.get_attribute("data-fy-layout") == profile
            assert page.locator(".df-paper").evaluate("n => n.scrollHeight <= n.clientHeight + 1")
            assert role_width(host, "ᄀ") == [1] and role_width(host, "ᆨ") == [1.2]
            assert role_width(host, "ᄇ") == [.75, .75]
            families = host.locator("[part~=choseong]").first.evaluate(
                "n => getComputedStyle(n, '::before').fontFamily"
            )
            assert families.split(",")[0].strip("\"' ") == "Malgun Gothic"
            expect(host.locator("[part~=sr-source]")).to_have_text("각 마음 봄밤")
            fits(page)
        page.locator(".df-meta [data-df-view=original]").click()
        expect(page.locator("#df-source")).to_have_text("각 마음 봄밤")
        expect(host).to_be_hidden()
        page.locator("#df-family").select_option("noto")
        page.fill("#df-text", "각")
        expect(page.locator("#df-source")).to_have_text("각")
        expect(page.locator("#df-source")).to_be_visible()
        page.fill("#df-text", "각 마음 봄밤")
        page.locator(".df-meta [data-df-view=result]").click()
        expect(host).to_have_attribute("data-base-family", "noto")
        assert role_width(host, "ᆨ") == [1.2]
        page.locator("#df-copy").click()
        assert page.evaluate("copiedText") == "각 마음 봄밤"
        page.locator("#df-reset").click()
        assert role_width(host, "ᆨ") == [1] and role_width(host, "ᄇ") == [1, 1]
        assert role_width(host, "ᅡ") == [1, 1, 1]
        assert not urlsplit(page.url).fragment and not urlsplit(page.url).query
        assert not errors


def test_device_links_workfile_and_web_code_roundtrip(page, server_url, browser):
    page.set_viewport_size({"width": 320, "height": 640})
    host = start(page, server_url)
    text = '봄밤 · "각" & </font-kku> <b>봄</b>'
    page.fill("#df-text", text)
    page.locator("#df-family").select_option("noto")
    page.locator("[data-df-layout=gothic]").click()
    page.locator("#df-scale").press("Home")
    expect(host).to_have_attribute("data-source", text)
    assert not host.locator("b").count()
    original = page.url
    page.locator("[data-df-open=share]").click()
    page.locator("#df-copy-tool").click()
    assert page.evaluate("copiedText") == original
    page.locator("[data-df-open=share]").click()
    page.locator("#df-copy-result").click()
    expect(page.locator("#df-share")).not_to_be_visible()
    shared = page.evaluate("copiedText")
    assert shared.startswith(original + "#d1=") and page.url == original
    with browser.new_page() as recipient:
        recipient.goto(shared)
        expect(recipient.locator("#df-text")).to_have_value(text)
        expect(recipient.locator("#df-family")).to_have_value("noto")
        expect(recipient.locator("#df-output")).to_have_attribute("data-fy-font", "gothic")
        assert role_width(recipient.locator("#df-output"), "ᄇ") == [.75, .75, .75]
        recipient.fill("#df-text", "각")
        assert recipient.url == shared
    # 작업 파일에는 선택한 설정과 원문만 쓴다.
    with page.expect_download() as saved:
        page.locator("#df-download").click()
    raw = saved.value.path().read_bytes()
    data = json.loads(raw)
    assert data == {"v": 1, "text": text, "family": "noto", "layout": "gothic",
                    "edits": {"initialB": .75, "initialG": 1, "medialA": 1, "finalG": 1, "finalM": 1}}
    page.fill("#df-text", "읽기")
    page.once("dialog", lambda dia: dia.accept())
    page.set_input_files("#df-file", {"name": "web.json", "mimeType": "application/json", "buffer": raw})
    expect(page.locator("#df-text")).to_have_value(text)
    page.locator("[data-df-open=code]").click()
    with page.expect_download() as code:
        page.locator("#df-save-code").click()
    html = code.value.path().read_text()
    page.locator("#df-copy-code").click()
    assert page.evaluate("copiedText") == html
    runtime = page.evaluate("FontKkuSite.RUNTIME")
    assert runtime in html and "&lt;/font-kku&gt;" in html
    # 빈 문서에 붙이고 문장만 바꾸어도 기기 재료와 폭 조정이 남는다.
    with browser.new_page() as blank:
        blank.set_content(html.replace(runtime, urljoin(server_url, "lib/font-kku.js")))
        title = blank.locator("font-kku")
        expect(title).to_have_attribute("data-source", text)
        expect(title).to_have_attribute("data-fy-face", "device")
        expect(title).to_have_attribute("data-fy-font", "gothic")
        expect(title).to_have_attribute("data-fy-layout", "square-context-v1")
        title.evaluate("el => FontKku.refresh(el, {text:'봉선화 밭'})")
        expect(title.locator("[part~=sr-source]")).to_have_text("봉선화 밭")
        assert role_width(title, "ᄇ") == [.75, .75]
    fits(page)


@pytest.mark.parametrize("engine", ["browser", "firefox", "webkit"])
@pytest.mark.parametrize("mode", ["server", "file"])
def test_device_portable_title_runs_offline_with_the_same_layout_and_new_text(request, engine, mode, server_url, tmp_path):
    browser = request.getfixturevalue(engine)
    url = urljoin(server_url, "device-font.html") if mode == "server" else (ROOT_DIR / "device-font.html").as_uri()
    with browser.new_page(viewport={"width": 320, "height": 700}) as page:
        page.set_default_timeout(10000)
        page.goto(url)
        if mode == "file":
            expect(page.locator("#df-studio")).to_be_hidden()
            expect(page.locator("#df-delivery")).to_contain_text("파일")
        title = "봄밤 · <봄> & 2026"
        page.fill("#df-text", title)
        page.locator("#df-scale").press("Home")
        for layout, profile in [("auto", "sebul-cases-v1"), ("gothic", "square-context-v1"), ("jikgyeol", "sebul-fixed-v1")]:
            page.locator(f"[data-df-layout={layout}]").click()
            page.locator("[data-df-open=code]").click()
            if layout == "auto":
                assert not page.evaluate("Boolean(window.FontKkuTitleAssets)")
            fits(page)
            with page.expect_download() as download:
                page.locator("#df-save-offline").click()
            path = tmp_path / (layout + ".html")
            download.value.save_as(path)
            html = path.read_text()
            assert "MIT License" in html and "봄밤 · &lt;봄&gt; &amp; 2026" in html
            assert html.count("data:text/css;charset=utf-8;base64,") == 2
            assert html.count("data:text/javascript;charset=utf-8;base64,") == 1
            page.locator("#df-code [data-df-close]").click()
            # WebKit의 offline 옵션은 한 줄짜리 file: 문서도 열지 못한다. 세 엔진에서
            # HTTP(S)를 전부 차단하고 요청 시도 자체가 없는지 따로 검사한다.
            with browser.new_page() as reopened:
                reopened.route(re.compile(r"^https?://"), lambda route: route.abort())
                requests = []
                errors = []
                reopened.on("request", lambda req: requests.append(req.url) if req.url.startswith("http") else None)
                reopened.on("pageerror", lambda err: errors.append(str(err)))
                reopened.goto(path.resolve().as_uri())
                output = reopened.locator("font-kku")
                expect(output).to_have_attribute("data-fy-layout", profile)
                expect(output).to_have_attribute("data-fy-face", "device")
                expect(output).to_have_attribute("data-source", title)
                assert role_width(output, "ᄇ") == [.75, .75, .75]
                output.evaluate("host => {host.textContent = '봉선화 밭'; FontKku.render(host)}")
                expect(output).to_have_attribute("data-source", "봉선화 밭")
                assert role_width(output, "ᄇ") == [.75, .75]
                assert not requests and not errors


def test_device_rejected_inputs_preserve_the_open_title(page, server_url):
    host = start(page, server_url)
    page.fill("#df-text", "각")
    page.fill("#df-text", "가" * 81)
    expect(page.locator("#df-error")).to_contain_text("80자")
    expect(host).to_have_attribute("data-source", "각")
    page.fill("#df-text", "비오는 날")
    page.get_by_role("button", name="마음 봄밤", exact=True).click()
    expect(page.locator("#df-restore")).to_be_visible()
    page.fill("#df-text", "가" * 81)
    expect(page.locator("#df-error")).to_contain_text("80자")
    expect(page.locator("#df-restore")).to_be_hidden()
    page.get_by_role("button", name="가각 고곡", exact=True).click()
    expect(page.locator("#df-text")).to_have_value("가" * 81)
    expect(page.locator("#df-text")).to_be_focused()
    expect(host).to_have_attribute("data-source", "마음 봄밤")
    page.locator("[data-df-role=initialG]").click()
    page.locator("#df-example").click()
    expect(page.locator("#df-text")).to_have_value("가" * 81)
    expect(page.locator("#df-restore")).to_be_hidden()
    page.fill("#df-text", "나무")
    assert page.evaluate("""() => {
      const old = DeviceLetters.create("읽던 문장");
      delete old.edits.medialA;
      return DeviceLetters.read(old).edits.medialA;
    }""") == 1
    invalid = page.evaluate("""() => {
      const payload = DeviceLetters.create("지운 문구");
      payload.edits.initialB = 1.4;
      return KkuTools.pack("d1", payload);
    }""")
    page.set_input_files("#df-file", {"name": "invalid.json", "mimeType": "application/json", "buffer": b"{}"})
    expect(page.locator("#df-status")).to_contain_text("열지 못했어요")
    expect(host).to_have_attribute("data-source", "나무")
    page.goto(urljoin(server_url, "device-font.html") + invalid)
    expect(page.locator("#df-error")).to_contain_text("주소")
    expect(host).to_have_attribute("data-source", "봄밤")


@pytest.mark.parametrize("engine", ["browser", "firefox", "webkit"])
def test_device_anatomy_and_product_transfer(request, server_url, engine):
    browser = request.getfixturevalue(engine)
    with browser.new_page(reduced_motion="reduce", viewport={"width": 320, "height": 640}) as p:
        p.goto(server_url + "#world=anatomy")
        expect(p.locator(".wf-player")).to_have_attribute("data-ended", "true")
        expect(p.locator(".draft-cover [data-fy-face=device]")).to_have_count(2)
        expect(p.locator(".draft-cover").last.locator("[data-source='봉선화 밭']")).to_be_visible()
        cues = ((0, "지금 쓰는"), (3, "ㅗ"), (6, "봉선화 밭"), (10, "다음 제목"))
        for pos, cue in cues:
            seek(p, pos)
            expect(p.locator(".wf-line")).to_contain_text(cue)
            assert p.locator(".draft-new").is_visible() == (pos >= 8)
            fits(p)
        title = p.locator(".draft-new input")
        title.fill("봉선화 밭의 봄")
        title.press("Enter")
        expect(p.locator(".pk-journal input")).to_be_focused()
        words = p.locator(".pk-cover-word")
        expect(words.last).to_have_attribute("data-source", "봉선화 밭의 봄")
        expect(p.locator(".draft-cover").last.locator("[data-source='봉선화 밭']")).to_be_visible()
        assert urlsplit(p.url).fragment == "world=anatomy"
        p.fill(".pk-journal input", "봉선화 밭")

        def cases():
            return words.locator('[part~=choseong][data-jamo="ᄇ"]').evaluate_all(
                """nodes => nodes.map(n => n.closest('[part="glyph"]').dataset.layoutKey)"""
            )
        assert cases() == ["bottom:single", "right:single"] * 2
        p.fill(".pk-journal input", "봄이 오는 길")
        assert cases() == ["bottom:single", "right:single", "bottom:single"]
        p.locator(".pk-journal .pk-btn").press("Enter")
        expect(p.locator("#df-text")).to_have_value("봄이 오는 길")
        assert re.fullmatch("from=[a-f0-9]{24}", urlsplit(p.url).fragment)
        fits(p)


@pytest.mark.parametrize("layout,profile", [("auto", "sebul-cases-v1"), ("gothic", "square-context-v1"),
                                             ("jikgyeol", "sebul-fixed-v1")])
def test_device_compare_to_studio_keeps_title_and_edits(page, server_url, layout, profile):
    page.goto(urljoin(server_url, "fonts.html#device-compare"))
    page.fill("[data-device-text]", "봄밤 각")
    page.select_option("[data-device-base]", "malgun")
    page.select_option("[data-device-layout]", layout)
    expect(page.locator("[data-device-normal]")).to_have_text("봄밤 각")
    expect(page.locator("[data-device-fitted]")).to_have_attribute("data-fy-face", "device")
    page.locator("[data-device-transfer]").click()
    expect(page.locator("#df-family")).to_have_value("malgun")
    expect(page.locator("#df-text")).to_have_value("봄밤 각")
    expect(page.locator(f"[data-df-layout={layout}]")).to_have_attribute("aria-pressed", "true")
    page.locator("[data-df-role=medialA]").click()
    page.locator("#df-scale").press("Home")
    page.locator("[data-df-role=finalG]").click()
    page.locator("#df-scale").press("End")
    studio = page.locator("#df-studio")
    if not (ROOT_DIR / "lib/studio/font-studio-device.js").is_file():
        expect(page.locator("#df-delivery")).to_contain_text("이어지지 않아요")
        expect(studio).to_have_attribute("href", "./font-studio.html?page=design")
        return
    assert (ROOT_DIR / "lib/font-kku-device.js").is_file()
    page.evaluate("sessionStorage.setItem('font-kku:world-text','이전 제목')")
    studio.click()
    assert page.url.endswith("font-studio.html?page=design#device")
    frame = studio_content(page)
    assert frame.evaluate("""() => {
      const host = FontStudio.host;
      return [host.dataset.source, host.dataset.fyFace, host.dataset.fyLayout,
        document.querySelector('[data-device-family]').value,
        Number(getComputedStyle(host.querySelector('[data-jamo="ᆨ"]')).getPropertyValue('--fy-jamo-scale-x')),
        Number(getComputedStyle(host.querySelector('[data-jamo="ᅡ"]')).getPropertyValue('--fy-jamo-scale-x')),
        sessionStorage.getItem('font-kku:device-handoff')];
    }""") == ["봄밤 각", "device", profile, "malgun", 1.2, .75, None]
    assert "text=" not in frame.url


def test_device_intro_gallery_and_doc_examples(page, server_url):
    page.set_viewport_size({"width": 320, "height": 640})
    page.goto(urljoin(server_url, "about.html#device-start"))
    expect(page.locator(".ab-specimen font-kku[data-fy-face=device]")).to_have_count(2)
    fits(page)
    page.goto(urljoin(server_url, "examples/spring-covers.html"))
    expect(page.locator("font-kku[data-fy-face=device]")).to_have_count(2)
    expect(page.locator('[part~=choseong][data-jamo="ᄇ"]')).to_have_count(4)
    fits(page)
    page.goto(urljoin(server_url, "docs.html#device-letters"))
    examples = page.locator(".d-device font-kku")
    expect(examples.last).to_have_attribute("data-fy-font", "gothic")
    for example in examples.all():
        assert example.locator('[data-jamo="ᆷ"]').evaluate_all(
            """nodes => nodes.length===3 && nodes.every(n=>getComputedStyle(n).color==='rgb(123, 59, 176)')"""
        )
        assert example.locator('[data-jamo="ᆷ"]').first.evaluate(
            "n => Number(getComputedStyle(n).getPropertyValue('--fy-scale-x'))"
        ) == .94
        assert example.locator('[data-jamo="ᄆ"]').evaluate("n => getComputedStyle(n).color!=='rgb(123, 59, 176)'")
    fits(page)



def test_device_image_keyboard_receives_original_only(page, server_url):
    page.goto(urljoin(server_url, "device-font.html?hangul-font=none"))
    title = "한글을 프로그래밍하다."
    page.fill("#df-text", title)
    page.locator("#df-family").select_option("malgun")
    page.locator("#df-no-font a").click()
    page.wait_for_function("window.FontKkuType?.editor?.getValue() === '한글을 프로그래밍하다.'")
    assert re.fullmatch("from=[0-9a-f]{24}", urlsplit(page.url).fragment)
    assert page.evaluate("KkuTools.receive()") == {"text": title, "layout": "dubeol"}


def test_device_file_link_uses_relative_path_and_keeps_title_private(page):
    fake_clipboard(page)
    page.goto((ROOT_DIR / "device-font.html").as_uri())
    page.fill("#df-text", "한글 제목")
    page.locator("[data-df-open=share]").click()
    page.locator("#df-copy-tool").click()
    assert page.evaluate("copiedText") == "./device-font.html"
    page.locator("[data-df-open=share]").click()
    page.locator("#df-copy-result").click()
    expect(page.locator("#df-share")).not_to_be_visible()
    assert page.evaluate("copiedText").startswith("./device-font.html#d1=")
    assert not urlsplit(page.url).fragment
