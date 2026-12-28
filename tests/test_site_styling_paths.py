"""비교 문장·효과 견본을 고친 뒤 실제로 가져가는 제목, 링크와 HTML을 대조한다."""

from unicodedata import normalize
from urllib.parse import parse_qs, urljoin, urlsplit

import pytest
from playwright.sync_api import expect

from test_site_creative import copied, link, open_tool, standalone
from test_site_reusable import intercept_package


@pytest.fixture(params=["browser", "webkit", "firefox"])
def screen(request):
    browser = request.getfixturevalue(request.param)
    with browser.new_page(viewport={"width": 320, "height": 720}, reduced_motion="no-preference") as page:
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.set_default_timeout(7000)
        yield page
        assert not errors


def test_styling_phrase_to_theme_and_page(screen, server_url):
    page = screen
    page.emulate_media(reduced_motion="reduce")
    page.goto(urljoin(server_url, "fonts.html?font=chalk"))
    phrase = normalize("NFD", '봄 <&> "날" 👩‍🚀')
    field = page.locator("#fp-text")
    field.fill(phrase)
    page.click('[data-picks-use="themes"]')
    expect(page.locator("[data-theme-text]")).to_have_value(phrase)
    page.click('[data-theme-open="neon-sign"]')
    expect(page.locator("[data-compose-text]")).to_have_value(phrase)
    page.wait_for_function("location.hash.startsWith('#compose=')")
    assert "text=" not in page.url
    page.evaluate("""Object.defineProperty(navigator, 'clipboard', {configurable:true,
      value:{writeText:async text=>window.result=text}})""")
    page.click("[data-compose-link]")
    address = page.evaluate("window.result")
    assert parse_qs(urlsplit(address).fragment.removeprefix("compose="))["text"] == [phrase]
    page.click('[data-picks-use="compose"]')
    assert page.evaluate("FontKkuThemesPage.state().font") == "chalk"
    expect(page.locator("[data-compose-text]")).to_have_value(phrase)
    page.click('[data-picks-use="fonts"]')
    expect(page.locator("[data-tester] input[name=text]")).to_have_value(phrase)
    page.evaluate("FontKkuCustomizer.open('chalk')")
    page.wait_for_function("location.hash.startsWith('#kku=')")
    assert page.evaluate("FontKkuCustomizer.decode(location.hash.slice(5)).t") != phrase
    page.evaluate("FontKkuCustomizer.close()")
    page.wait_for_function("!location.hash.startsWith('#kku=')")
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    page.click("[data-picks-create]")
    expect(page.locator("[name=headline]")).to_have_value(phrase)
    expect(page.locator("[data-builder-fonts]")).to_have_value("chalk")
    expect(page.locator("[name=font][value=pick]")).to_be_checked()
    assert urlsplit(page.url).fragment.startswith("from=")
    assert "chalk" in page.locator("[data-builder-out]").text_content()
    code = page.locator("[data-ready-html]").text_content()
    assert '&lt;&amp;&gt;' in code and 'font="chalk"' in code
    with page.context.browser.new_page() as out:
        standalone(out, code)
        expect(out.locator("h1 font-kku")).to_have_attribute("data-source", phrase)
        expect(out.locator("h1 font-kku")).to_have_attribute("data-fy-font", "chalk")
    page.go_back()
    expect(field).to_have_value(phrase)
    expect(page.locator(".is-picked input")).to_have_value("chalk")


def test_styling_handoff_boundaries(page, server_url):
    page.emulate_media(reduced_motion="reduce")
    page.goto(urljoin(server_url, "fonts.html?font=auto"))
    field = page.locator("#fp-text")
    text = normalize("NFD", "봄" * 81)
    field.fill(text)
    page.click('[data-picks-use="themes"]')
    expect(page.locator("[data-picks-warning]")).to_contain_text("40자")
    expect(field).to_have_value(text)
    field.focus()
    field.evaluate("field => field.setSelectionRange(0, 120)")
    page.click('[data-picks-use="themes"]')
    expect(page.locator("[data-theme-text]")).to_have_value(text[:120])
    field.evaluate("field => field.setSelectionRange(0, 0)")
    page.click("[data-picks-create]")
    expect(page.locator("[data-picks-scope]")).to_contain_text("80자")
    field.fill("기본 세벌식")
    page.click("[data-picks-create]")
    expect(page.locator("[data-builder-fonts]")).to_have_value("fixed")
    code = page.locator("[data-ready-html]").text_content()
    assert 'data-fonts="sebul"' in code and 'font="sebul"' not in code
    assert '기본 세벌식' in code
    page.goto(urljoin(server_url, "fonts.html?font=sprite-example"))
    expect(page.locator("[data-picks-create]")).to_be_hidden()
    page.fill("[data-picks-search]", "gothic")
    page.evaluate("() => {Storage.prototype.setItem = () => {throw Error('blocked')}}")
    field.fill("남아 있어요")
    page.click("[data-picks-create]")
    expect(page.locator("[data-picks-scope]")).to_contain_text("복사")
    expect(field).to_have_value("남아 있어요")
    assert not urlsplit(page.url).fragment.startswith("from=")


def test_styling_effect_to_title_and_sign(screen, server_url):
    page = screen
    page.goto(urljoin(server_url, "effects.html"))
    expect(page.locator("[data-fx-title]")).to_have_count(10)
    expect(page.locator("[data-fx-download]")).to_have_count(6)
    page.fill("#fx-text", "봄을 기다리며")
    page.click("#fx-wave [data-fx-title]")
    expect(page.locator("#title-effect")).to_have_value("wave")
    text = page.locator("#cr-text")
    expect(text).to_have_value("봄을 기다리며")
    text.fill("내 문장 봄날")
    page.select_option("#title-speed", "fast")
    part = page.locator('#title-host [part~="jungseong"]').first
    expect(part).to_have_css("animation-name", "kku-wave")
    page.click("#title-pause")
    expect(part).to_have_css("animation-play-state", "paused")
    shared = link(page, "r2")
    with page.context.browser.new_page() as other:
        other.emulate_media(reduced_motion="reduce")
        other.goto(shared)
        expect(other.locator("#title-effect")).to_have_value("wave")
        expect(other.locator("#cr-text")).to_have_value("내 문장 봄날")
        expect(other.locator("#title-speed")).to_have_value("fast")
        expect(other.locator("#title-pause")).to_be_disabled()
        expect(other.locator('#title-host [part~="jungseong"]').first).to_have_css("animation-name", "none")
    text.focus()
    text.evaluate("field => field.setSelectionRange(5, 7)")
    page.click("#title-sign")
    expect(page.locator("[data-sign-editor] input")).to_have_value("봄날")
    assert page.evaluate("!location.hash.includes('봄날') && !decodeURIComponent(location.hash).includes('봄날')")
    page.go_back()
    expect(text).to_have_value("내 문장 봄날")
    expect(page.locator("#title-effect")).to_have_value("wave")
    expect(page.locator("#title-speed")).to_have_value("fast")
    expect(part).to_have_css("animation-play-state", "paused")
    page.click("#title-effects")
    expect(page.locator("#fx-text")).to_have_value("내 문장 봄날")
    assert page.evaluate("FontKkuDemo.readPhrase()") == "봄을 기다리며"
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")


def test_styling_tail_and_replay(screen, server_url):
    page = screen
    page.goto(urljoin(server_url, "effects.html"))
    page.click("#fx-tail")
    expect(page.locator("#title-letter")).to_have_value("ㅁ")
    expect(page.locator("#title-when")).to_have_value("only")
    expect(page.locator("#title-motion")).to_have_value("hop")
    text = page.locator("#cr-text")
    expect(text).to_have_value("마음")
    text.fill("봄날")
    expect(page.locator("#title-count")).to_have_text("받침 1곳에 적용")
    code = copied(page, "title-web")
    assert '[part~="jongseong"][data-sprite-jamo="ㅁ"]' in code
    old = link(page, "r1")
    page.select_option("#title-effect", "assemble")
    host = page.locator("#title-host")
    host.evaluate("host => host.getAnimations({subtree:true}).forEach(a=>a.finish())")
    expect(page.locator("#title-pause")).to_have_text("다시 재생")
    page.click("#title-pause")
    expect(page.locator("#title-motion-status")).to_have_text("재생 중")
    page.goto(old)
    expect(page.locator("#title-effect")).to_have_value("")
    expect(page.locator("#title-letter")).to_have_value("ㅁ")
    expect(text).to_have_value("봄날")


def test_styling_limits_and_denied_storage(page, server_url):
    page.goto(urljoin(server_url, "effects.html"))
    field = page.locator("#fx-text")
    long = normalize("NFD", "봄" * 81)
    field.fill(long)
    page.click("#fx-draw [data-fx-title]")
    expect(page.locator("#fx-draw [role=status]")).to_contain_text("80자")
    expect(field).to_have_value(long)
    field.focus()
    field.evaluate("field => field.setSelectionRange(0, 240)")
    page.click("#fx-draw [data-fx-title]")
    text = page.locator("#cr-text")
    expect(text).to_have_value(long[:240])
    page.click("#title-sign")
    expect(page.locator("#cr-feedback")).to_contain_text("200자")
    expect(text).to_have_value(long[:240])
    page.go_back()
    expect(field).to_have_value(long)
    field.fill("원문 보존")
    page.evaluate("() => {Storage.prototype.setItem=()=>{throw Error('blocked')}}")
    page.click("#fx-draw [data-fx-title]")
    expect(page.locator("#fx-draw [role=status]")).to_contain_text("복사")
    expect(field).to_have_value("원문 보존")


def test_styling_no_font_title_keeps_english_mode(screen, server_url):
    page = screen
    page.goto(urljoin(server_url, "title.html?hangul-font=none"))
    expect(page.locator("#title-no-font")).to_be_visible()
    expect(page.locator("#title-sign")).to_have_text("Send text to LED sign")
    expect(page.locator("#title-effect option[value=wave]")).to_have_text("Wave")
    page.fill("#cr-text", "함께 봄")
    page.select_option("#title-effect", "wave")
    expect(page.locator("#title-host")).to_have_attribute("data-source", "함께 봄")
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    page.click("#title-sign")
    expect(page.locator("[data-sign-editor] input")).to_have_value("함께 봄")
    assert "sign.html?hangul-font=none#from=" in page.url
    page.go_back()
    expect(page.locator("#title-effect")).to_have_value("wave")
    page.click("#title-effects")
    expect(page.locator("#fx-text")).to_have_value("함께 봄")
    expect(page.locator("#fx-basic [data-fx-title]")).to_have_text("Apply to title")
    page.select_option("#fx-basic select", "bounce")
    page.click("#fx-basic [data-fx-title]")
    expect(page.locator("#title-effect")).to_have_value("bounce")
    expect(page.locator("#cr-text")).to_have_value("함께 봄")
    page.click("#title-type")
    page.wait_for_url("**/type.html?hangul-font=none#from=*")
    assert page.evaluate("!decodeURIComponent(location.hash).includes('함께 봄')")


def test_styling_rejects_unknown_effect_without_changing_title(page, server_url):
    open_tool(page, server_url, "title")
    page.fill("#cr-text", "오늘의 글")
    page.select_option("#title-effect", "cycle")
    page.evaluate("""async () => {
      location.hash = await KkuTools.pack("r2", {text:"새 문장", effect:"constructor", speed:"fast"});
    }""")
    expect(page.locator("#cr-feedback")).to_contain_text("설정")
    expect(page.locator("#cr-text")).to_have_value("오늘의 글")
    expect(page.locator("#title-effect")).to_have_value("cycle")
    expect(page.locator("#title-speed")).to_have_value("medium")


def test_styling_exported_effects_reapply_and_reduce(page, server_url):
    open_tool(page, server_url, "title")
    phrase = '한글 <&>" 꿀'
    page.fill("#cr-text", phrase)
    page.select_option("#title-speed", "slow")
    page.locator("#cr-code").evaluate("el=>{el.open=true}")
    cases = page.evaluate("Object.keys(KkuTitleEffects.choices)")
    assert len(cases) == 16
    # 글꼴을 바꿀 때 자소판의 주소와 칸을 감지하는 1ms 전환도 getAnimations()에 섞인다.
    # 그 전환이 끝나면 미리보기와 저장한 파일에서 재생 중인 효과 이름과 길이를 모두 비교한다.
    measure = """async host=>{
      const animations = () => host.getAnimations({subtree:true});
      await Promise.allSettled(animations().filter(item =>
        item instanceof CSSTransition && item.transitionProperty.startsWith("--fy-sprite-")
      ).map(item => item.finished));
      const effects = animations();
      return {
        text:host.dataset.source, font:host.dataset.fyFont, face:host.dataset.fyFace,
        color:getComputedStyle(host).color, composition:host.dataset.fyComposition,
        motion:host.dataset.fyAnimate, depth:host.dataset.fyStrokeDepth,
        names:[...new Set(effects.map(item=>item.animationName))],
        durations:[...new Set(effects.map(item=>item.effect.getTiming().duration))]
      };
    }"""
    for key in cases:
        page.select_option("#title-effect", key)
        host = page.locator("#title-host")
        expected = host.evaluate(measure)
        assert expected["text"] == phrase and expected["names"], (key, expected)
        assert all(expected["names"]) and all(expected["durations"]), (key, expected)
        source = page.locator("#cr-snippet").text_content()
        with page.context.browser.new_page() as out:
            standalone(out, source)
            rendered = out.locator(".kku-title")
            expect(rendered).to_have_attribute("data-fy-animate", expected["motion"])
            assert rendered.evaluate(measure) == expected, key
            out.click("#toggle")
            assert rendered.evaluate("el=>el.getAnimations({subtree:true}).every(a=>a.playState==='paused')"), key
            out.emulate_media(reduced_motion="reduce")
            expect(out.locator("#toggle")).to_be_hidden()
            out.wait_for_function("!document.querySelector('.kku-title').getAnimations({subtree:true}).length")


def test_styling_web_examples_run_independently(page, server_url):
    page.goto(urljoin(server_url, "effects.html"))
    text = "봄 <&> 오다"
    page.fill("#fx-text", text)
    for key in ["scroll", "type", "scatter", "magnet", "shuffle", "origin"]:
        card = page.locator("#fx-" + key)
        expect(card.locator("[data-fx-title]")).to_have_count(0)
        with page.expect_download() as saved:
            card.locator("[data-fx-download]").click()
        code = saved.value.path().read_text(encoding="utf-8")
        assert code == card.locator("pre code").text_content()
        with page.context.browser.new_page() as out:
            intercept_package(out)
            out.set_content(code)
            host = out.locator('font-kku[data-fy-upgraded="true"]').first
            expect(host).to_be_visible()
            if key not in ("type", "origin"):
                expect(host).to_have_attribute("data-source", text)
            if key == "scroll":
                assert out.evaluate("document.documentElement.scrollHeight > innerHeight")
            if key == "shuffle":
                first = host.get_attribute("seed")
                out.locator("button").first.click()
                assert host.get_attribute("seed") != first


def test_styling_public_and_local_font_choices(page, server_url):
    page.goto(urljoin(server_url, "fonts.html?font=auto"))
    local = page.evaluate("""() => Object.keys(FontKkuThemes.fonts).filter(FontKkuFontNames.localOnly)""")
    assert page.evaluate("""() => ['auto','sebeolsik','sebul','default','gothic2','neon','sprite-system','chalk']
      .every(id=>!FontKkuFontNames.localOnly(id))""")
    # 새 글꼴은 전시 분류다. 배포 여부는 그 판의 CDN 주소로 확인한다.
    listed = page.evaluate("FontKkuThemes.lineup?.groups.new || []")
    preset = page.locator('[data-picks-preset="new"]')
    if not listed:
        assert not local
        expect(preset).to_be_hidden()
        return
    expect(preset).to_have_text(f"새 글꼴 {len(listed)}종")
    preset.click()
    if local:
        assert set(local) == set(listed)
    font = (local or listed)[-1]
    runtime = page.evaluate("FontKkuSite.RUNTIME")
    page.fill("[data-picks-search]", font)
    page.fill("[data-picks-text]", "내 글씨")
    scope = page.locator("[data-picks-scope]")
    if local:
        expect(scope).to_contain_text("개발판")
    else:
        expect(scope).not_to_contain_text("개발판")
    page.evaluate("""Object.defineProperty(navigator, 'clipboard', {configurable:true,
      value:{writeText:async text=>window.result=text}})""")
    page.click("[data-picks-copy]")
    code = page.evaluate("window.result")
    page.click("[data-picks-create]")
    expect(page.locator("[data-builder-fonts]")).to_have_value(font)
    expect(page.locator("[data-builder-out]")).to_contain_text(font)
    download = page.locator("[data-ready-download]")
    html = page.locator("[data-ready-html]")
    if local:
        assert 'src="./lib/font-kku.js"' in code and "개발판" in code
        expect(download).to_be_disabled()
        expect(html).to_have_text("")
    else:
        assert runtime.startswith("https://cdn.jsdelivr.net/npm/@tty.link/font-kku@")
        assert runtime in code and "개발판" not in code
        expect(download).to_be_enabled()
        expect(html).to_contain_text(runtime)
        with page.context.browser.new_page() as out:
            requests = intercept_package(out)
            out.set_content(html.text_content())
            expect(out.locator("h1 font-kku")).to_have_attribute("data-fy-font", font)
            expect(out.locator("h1 font-kku")).to_have_attribute("data-source", "내 글씨")
            assert "font-kku.js" in requests


def test_styling_partial_clusters_keep_selection(screen, server_url):
    page = screen
    page.goto(urljoin(server_url, "effects.html?hangul-font=none"))
    phrase = normalize("NFD", "봄") + "👩‍🚀날"
    field = page.locator("#fx-text")
    field.fill(phrase)
    field.evaluate("el=>el.setSelectionRange(1,3)")
    page.click("#fx-wave [data-fx-title]")
    expect(page.locator("#fx-wave [role=status]")).to_contain_text("whole characters")
    expect(field).to_have_value(phrase)
    field.evaluate("el=>el.setSelectionRange(0,8)")
    page.click("#fx-wave [data-fx-title]")
    text = page.locator("#cr-text")
    expect(text).to_have_value(phrase[:-1])
    for a, b in [(0, 1), (3, 4), (5, 8)]:
        text.evaluate("(el, span)=>el.setSelectionRange(...span)", [a, b])
        page.click("#title-sign")
        expect(page.locator("#cr-feedback")).to_contain_text("whole characters")
        assert text.evaluate("el=>[el.selectionStart,el.selectionEnd]") == [a, b]
    text.evaluate("el=>el.setSelectionRange(3,8)")
    page.click("#title-sign")
    expect(page.locator("[data-sign-editor] input")).to_have_value("👩‍🚀")
    page.go_back()
    expect(text).to_have_value(phrase[:-1])
    assert text.evaluate("el=>[el.selectionStart,el.selectionEnd]") == [3, 8]
    page.go_back()
    expect(field).to_have_value(phrase)
    assert field.evaluate("el=>[el.selectionStart,el.selectionEnd]") == [0, 8]


def test_styling_prepares_only_the_requested_list_and_retries_a_missing_style(screen, server_url):
    page = screen
    page.goto(urljoin(server_url, "fonts.html?font=auto"))
    # 모두 보기를 누른 뒤 첫 화면을 그리기도 전에 검색하면 취소한 목록의 마지막 CSS는 요청하지 않는다.
    requests = []
    page.on("request", lambda req: requests.append(req.url) if req.url.endswith("/blueprint.css") else None)
    page.evaluate("""async () => {
      document.querySelector('[data-picks-preset=all]').click();
      const search = document.querySelector('[data-picks-search]');
      search.value = 'jikgyeol';
      search.dispatchEvent(new Event('input'));
      await new Promise(requestAnimationFrame);
    }""")
    expect(page.locator("[data-pick-id]")).to_have_count(1)
    assert not requests
    # 긴 목록의 마지막 칸을 그리기 전에 CSS를 요청한다. 첫 요청을 못 받은 뒤에도 다시 열 수 있다.
    page.route("**/lib/profiles/blueprint.css", lambda route: route.abort(), times=1)
    with page.expect_event("requestfailed", predicate=lambda req: req.url.endswith("/blueprint.css")):
        status = page.evaluate("""async () => {
          document.querySelector('[data-picks-preset=all]').click();
          await new Promise(requestAnimationFrame);
          const links = document.querySelectorAll('link[href$="/blueprint.css"]').length;
          const waiting = !!document.querySelector('[data-pick-id=blueprint] .fp-wait');
          // 응답을 기다리는 CSS가 다음 검사 스크립트를 늦출 수 있어 같은 프레임에서 관찰을 시작한다.
          const start = performance.now();
          while (document.querySelector('.fp-wait') && performance.now() - start < 5000) {
            await new Promise(requestAnimationFrame);
          }
          return {links, waiting, ready: !document.querySelector('.fp-wait') && performance.now() - start < 5000};
        }""")
    assert status == {"links": 1, "waiting": True, "ready": True}
    page.click("[data-picks-preset=all]")
    page.wait_for_function("""() => FontKku.fontInfo(
      document.querySelector('[data-pick-id=blueprint] .fp-stage > span'))?.loaded""")
    assert len(requests) == 2
    expect(page.locator('link[href$="/blueprint.css"]')).to_have_count(1)
    expect(page.locator("[data-pick-id=blueprint] .fp-use")).to_have_text("꾸러미 · 기기 글꼴")


def test_styling_waits_for_the_style_already_requested_by_the_list(screen, server_url):
    """늦게 온 CSS를 재사용하고 화면 밖의 마지막 견본까지 그린다."""
    page = screen
    page.goto(urljoin(server_url, "fonts.html?font=auto"))
    held = []
    pattern = "**/lib/profiles/blueprint.css"

    def hold(route):
        held.append(route)

    page.route(pattern, hold)
    try:
        # 마지막 CSS 하나를 보류한다. 다른 견본을 그리는 동안 해당 링크에
        # loadFont도 걸면 응답이 올 때 문서 전체를 한 번 더 맞추게 된다.
        with page.expect_request(pattern):
            result = page.evaluate("""async () => {
              const original = FontKku.loadFont;
              let calls = 0;
              FontKku.loadFont = function (url, ...args) {
                if (String(url).endsWith('/blueprint.css')) calls++;
                return original.call(this, url, ...args);
              };
              try {
                document.querySelector('[data-picks-preset=all]').click();
                const start = performance.now();
                while (document.querySelector('.fp-wait') && performance.now() - start < 5000) {
                  await new Promise(requestAnimationFrame);
                }
                const host = document.querySelector('[data-pick-id=blueprint] .fp-stage > span');
                return {calls, loaded: FontKku.fontInfo(host)?.loaded, waiting: !!document.querySelector('.fp-wait')};
              } finally {
                FontKku.loadFont = original;
              }
            }""")
    finally:
        for route in held:
            route.continue_()
        page.unroute(pattern, hold)
    assert len(held) == 1
    assert result == {"calls": 0, "loaded": False, "waiting": False}
    page.wait_for_function("""() => FontKku.fontInfo(
      document.querySelector('[data-pick-id=blueprint] .fp-stage > span'))?.loaded""")
    expect(page.locator('link[href$="/blueprint.css"]')).to_have_count(1)
    expect(page.locator("[data-pick-id=blueprint] .fp-use")).to_have_text("꾸러미 · 기기 글꼴")


def test_styling_choices_clear_the_fixed_actions(screen, server_url):
    page = screen
    page.set_viewport_size({"width": 320, "height": 568})
    page.emulate_media(reduced_motion="reduce")
    page.goto(urljoin(server_url, "fonts.html"))
    last = page.locator('[data-picks-preset="all"]')
    foot = page.locator("[data-picks-foot]")
    expect(foot).to_be_attached()
    expect(page.locator(".fp-sheet").first).to_be_visible()
    assert last.bounding_box()["y"] + last.bounding_box()["height"] < foot.bounding_box()["y"]
    page.locator("[data-picks-search]").press("ArrowDown")
    for key in [None, "ArrowRight", "ArrowRight", "ArrowRight", "ArrowLeft"]:
        if key:
            page.keyboard.press(key)
        selected = page.locator(".fp-sheet.is-picked input[type=radio]")
        expect(selected).to_be_focused()
        page.wait_for_function("""() => {
            const el = document.activeElement;
            const sample = el.closest(".fp-sheet")?.getBoundingClientRect();
            return sample && sample.top >= document.querySelector(".k-header").getBoundingClientRect().bottom &&
              sample.bottom <= Math.min(innerHeight, document.querySelector(".fp-foot").getBoundingClientRect().top);
        }""")
