"""홈의 임시 예문, 전환 타이머와 입력 보존을 검증한다."""

from io import BytesIO
from urllib.parse import urljoin, urlsplit

import pytest
from PIL import Image
from playwright.sync_api import expect
from playwright_smoke import start_experience


@pytest.mark.parametrize("entry", ["index.html", "about.html"])
def test_home_reuses_preloaded_scripts(page, server_url, entry):
    """미리 읽은 스크립트를 실행할 때 버전까지 같은 주소를 써야 한 번만 받는다."""
    requests = []
    page.on("request", lambda req: requests.append(req.url))
    page.goto(urljoin(server_url, entry))
    preloads = page.locator('link[rel~="preload"][as="script"]').evaluate_all("nodes => nodes.map(n => n.href)")
    scripts = page.locator("script[src]").evaluate_all("nodes => nodes.map(n => n.src)")
    assert preloads
    for address in preloads:
        assert address in scripts
        path = urlsplit(address).path
        assert [url for url in requests if urlsplit(url).path == path] == [address]


@pytest.mark.parametrize("engine", ["browser", "firefox", "webkit"])
def test_home_previews_ime_without_saving_unfinished_text(request, engine, server_url):
    with request.getfixturevalue(engine).new_page(reduced_motion="reduce") as page:
        page.goto(server_url + "#world=magazine")
        field = page.locator(".wh-input input")
        letters = page.locator(".wh-letters > .font-kku")
        field.fill("무슨 말을 하는")
        page.locator(".wh-action").click()
        field.focus()
        field.dispatch_event("compositionstart")
        for draft in ("무슨 말을 하는ㄱ", "무슨 말을 하는거", "무슨 말을 하는건"):
            # 한글 입력기는 한 글자가 끝나기 전에 같은 자리를 여러 번 바꾼다.
            assert field.evaluate("""(el, value) => {
                el.value = value;
                el.dispatchEvent(new InputEvent("input", {bubbles:true, isComposing:true}));
                return [document.activeElement === el, el.selectionStart, el.value,
                        document.querySelector('.wh-letters > .font-kku').dataset.source,
                        sessionStorage.getItem("font-kku:world-text")];
            }""", draft) == [True, len(draft), draft, draft, "무슨 말을 하는"]
        expect(page.locator(".wh-frame[data-example]")).to_have_count(0)
        # 조합 취소로 저장값과 같은 원문이 돌아와도 마지막 견본을 지워야 한다.
        field.evaluate("el => el.value = '무슨 말을 하는'")
        field.dispatch_event("compositionend")
        expect(letters).to_have_attribute("data-source", "무슨 말을 하는")
        field.dispatch_event("compositionstart")
        field.evaluate("""el => {
            el.value = '무슨 말을 하는거지?';
            el.dispatchEvent(new InputEvent('input', {bubbles:true}));
        }""")
        expect(letters).to_have_attribute("data-source", "무슨 말을 하는거지?")
        last = letters.element_handle()
        field.dispatch_event("compositionend")
        field.dispatch_event("input")
        assert last.evaluate("el => el.isConnected")
        assert page.evaluate("sessionStorage.getItem('font-kku:world-text')") == "무슨 말을 하는거지?"
        page.reload()
        expect(letters).to_have_attribute("data-source", "무슨 말을 하는거지?")


def test_magazine_short_vowel_strokes_remain_visible(page, server_url):
    page.set_viewport_size({"width": 1348, "height": 850})
    page.goto(server_url + "#world=magazine")
    page.locator(".wh-input input").fill("무슨 말을 하는거지?")
    # 독립 자모와 음절 속 모음은 크기가 다르다. 실제 제목에서 모음 자리만 잘라
    # ㅏ·ㅓ는 옆으로, ㅜ는 아래로 기둥 굵기 이상의 짧은 획이 남는지 본다.
    for letter in "말거무":
        glyph = page.locator(f'.wh-letters [part~=glyph][data-source="{letter}"]')
        with Image.open(BytesIO(glyph.screenshot())) as image:
            mask = image.convert("RGB").getchannel("G").point(lambda v: 255 if v > 150 else 0)
            w, h = mask.size
            if letter == "무":
                mask = mask.crop((0, round(h * .38), w, h)).transpose(Image.Transpose.ROTATE_90)
            else:
                mask = mask.crop((round(w * .55), 0, w, round(h * .60)))
            left, top, right, _ = mask.getbbox()
            stem = mask.crop((left, top + 4, right, top + 5)).getbbox()
            assert stem and right - left >= 2 * (stem[2] - stem[0]), letter


@pytest.mark.parametrize("engine", ["browser", "firefox", "webkit"])
def test_worlds_keep_input_while_exploring(request, engine, server_url):
    browser = request.getfixturevalue(engine)
    with browser.new_page(viewport={"width": 320, "height": 640}, reduced_motion="reduce") as page:
        errors = []
        page.on("pageerror", lambda exc: errors.append(str(exc)))
        page.goto(server_url + "#world=magazine")
        field = page.locator(".wh-input input")
        button = page.locator(".wh-action")
        letters = page.locator(".wh-letters > .font-kku")
        expect(page.locator(".wh-rotation")).to_be_hidden()
        for key in ["magazine", "museum", "factory", "anatomy"]:
            page.evaluate("key => location.hash = 'world=' + key", key)
            expect(page.locator(".wh-home")).to_have_attribute("data-world", key)
            field.fill("나비야")
            button.click()
            expect(page.locator(".wh-frame[data-example]")).to_be_visible()
            expect(field).to_have_value("나비야")
            assert page.evaluate("sessionStorage.getItem('font-kku:world-text')") == "나비야"
            if key != "museum":
                expect(button).to_have_text("내 문장 보기")
                button.click()
                expect(letters).to_have_attribute("data-source", "나비야")
                button.click()
            field.fill("여우")
            expect(letters).to_have_attribute("data-source", "여우")
            expect(page.locator(".wh-frame[data-example]")).to_have_count(0)
            if key in {"anatomy", "factory"}:
                field.fill("ㅁ")
                expect(button).not_to_have_text("ㅁ 예시 보기")
                path = letters.locator('[data-cell="ㅁ"] path').first
                before = path.get_attribute("d")
                button.click()
                expect(path).not_to_have_attribute("d", before)
                expect(letters).to_have_attribute("data-source", "ㅁ")
        field.fill("여우")
        page.evaluate("location.hash = 'world=universe'")
        expect(button).to_have_text("첫소리 빛내기")
        button.click()
        expect(page.locator(".glowing[data-light=choseong] [part~=choseong]")).to_have_count(2)
        field.fill("꿈")
        expect(page.locator(".glowing[data-light=jongseong] [part~=jongseong]")).to_have_count(1)
        page.evaluate("location.hash = 'world=playground'")
        expect(page.locator(".wh-playground")).to_be_visible()
        field.fill("우주")
        expect(button).to_have_text("전체 표시")
        button.click()
        expect(page.locator(".wh-letters")).to_have_attribute("data-emphasis", "jamo")
        page.emulate_media(reduced_motion="no-preference")
        expect(button).to_have_text("전체 튕기기")
        field.fill("봄")
        expect(button).to_have_text("받침 튕기기")
        expect(page.locator(".wh-letters[data-emphasis]")).to_have_count(0)
        for key in ("playground", "universe"):
            page.evaluate("key => location.hash = 'world=' + key", key)
            expect(page.locator(".wh-home")).to_have_attribute("data-world", key)
            start_experience(page)
            field.fill("ABC")
            button.click()
            expect(page.locator(".wh-frame[data-example]")).to_be_visible()
            button.click()
            expect(letters).to_have_attribute("data-source", "ABC")
        assert not errors


def test_worlds_choose_mark_compare_beats_and_saved_drawing(page, server_url):
    page.set_viewport_size({"width": 360, "height": 800})
    page.emulate_media(reduced_motion="reduce")
    page.goto(server_url + "#world=factory")
    field = page.locator(".wh-input input")
    note = page.locator(".wh-note")
    letters = page.locator(".wh-letters > .font-kku")
    field.fill("몸")
    page.click(".wh-action")
    expect(note).to_contain_text("2곳")
    for world in ("universe", "playground", "museum"):
        page.evaluate("key => location.hash = 'world=' + key", world)
        expect(page.locator(".wh-home")).to_have_attribute("data-world", world)
        page.click(".wh-options summary")
        if world == "universe":
            letters.evaluate("host => { window.firstMark = host.querySelector('[part~=jamo]'); }")
            page.get_by_role("button", name="모음 빛내기", exact=True).click()
            expect(page.locator(".glowing[data-light=jungseong] [part~=jungseong]")).to_have_count(1)
            # 색만 바꾸면 첫소리·모음·받침을 다시 만들지 않는다.
            assert letters.evaluate("host => host.querySelector('[part~=jamo]') === firstMark")
        elif world == "playground":
            page.get_by_role("button", name="다른 말에 같은 색").click()
            expect(letters).to_have_attribute("data-source", "달빛 숲")
            expect(page.locator(".wh-letters")).to_have_attribute("data-emphasis", "jongseong")
            page.get_by_role("button", name="내 문장과 비교").click()
            page.emulate_media(reduced_motion="no-preference")
            # 클릭한 직후 같은 박자와 효과를 읽어 재생이 끝나는 시각에 의존하지 않는다.
            measure = """button => {
                button.click();
                const first = document.querySelector('.wh-letters [part~=jongseong]');
                const effect = first.getAnimations()[0].effect;
                return [effect.getTiming().duration, effect.getKeyframes().map(frame => frame.translate)];
            }"""
            beat = page.get_by_role("button", name="효과 바꾸기").evaluate(measure)
            other = page.get_by_role("button", name="다른 말로 같은 박자")
            assert other.evaluate(measure) == beat
            expect(note).to_contain_text("물결")
            assert page.get_by_role("button", name="내 문장과 비교").evaluate(measure) == beat
            page.emulate_media(reduced_motion="reduce")
        else:
            page.get_by_role("button", name="다른 편지의 ㅁ 찾기").click()
            expect(note).to_contain_text("편지 견본의 ㅁ")
            drawing = "M8 10 L90 10 L93 58 L11 90 L8 10"
            before = page.evaluate("""d => {
                const draft = JSON.stringify({v:1, edited:["ㅁ"], cells:{"ㅁ":{box:[8,10,93,90], shapes:[d]}}});
                localStorage.setItem("font-kku:landing-draft", draft);
                return draft;
            }""", drawing)
            page.get_by_role("button", name="내가 그린 ㅁ 불러오기").click()
            expect(note).to_contain_text("직접 그린 ㅁ")
            page.get_by_role("button", name="다른 편지의 ㅁ 찾기").click()
            marks = letters.locator('[data-cell="ㅁ"] path')
            expect(marks).to_have_count(3)
            assert marks.evaluate_all("paths => paths.map(p => p.getAttribute('d'))") == [drawing] * 3
            assert page.evaluate("localStorage.getItem('font-kku:landing-draft')") == before
            page.click(".wh-action")
        expect(field).to_have_value("몸")
        expect(letters).to_have_attribute("data-source", "몸")
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")


def test_worlds_pause_resume_and_last_seconds(page, server_url):
    page.set_viewport_size({"width": 320, "height": 640})
    page.emulate_media(reduced_motion="no-preference")
    page.clock.install()
    page.goto(server_url + "#world=anatomy")
    button = page.locator(".wh-rotation")
    expect(button).to_be_in_viewport(ratio=1)
    expect(button).to_contain_text("자동 1분")
    expect(page.locator(".wh-current b")).to_have_text("한글 해부실")
    assert page.locator(".wh-current b").evaluate("n => n.scrollWidth <= n.clientWidth")
    button.click()
    expect(button).to_have_attribute("aria-label", "세계 자동 전환 다시 시작 · 1분 간격")
    page.evaluate("document.activeElement.blur()")
    page.clock.fast_forward(51000)
    page.clock.fast_forward(11000)
    expect(page.locator(".wh-anatomy")).to_be_visible()
    button.click()
    page.clock.fast_forward(51000)
    expect(page.locator(".wh-counting")).to_be_visible()
    page.mouse.move(10, 200)
    expect(page.locator(".wh-counting")).to_have_count(0)
    page.clock.fast_forward(11000)
    expect(page.locator(".wh-anatomy")).to_be_visible()
    page.clock.fast_forward(41000)
    page.clock.fast_forward(11000)
    expect(page.locator(".wh-home")).not_to_have_attribute("data-world", "anatomy")
    assert page.evaluate("WorldCatalog.pace()") == "60"


@pytest.mark.parametrize("smoke_target", ["file", "server"], indirect=True)
def test_worlds_recover_settings_and_load_variation_on_demand(page, smoke_target):
    url, _ = smoke_target
    errors = []
    page.on("pageerror", lambda exc: errors.append(str(exc)))
    resources = []
    page.on("request", lambda req: resources.append(req.url) if req.url.endswith("/font-kku-looks.css") else None)
    page.add_init_script("""for (const id of ['anatomy', 'vending', 'museum', 'playground']) {
        sessionStorage.setItem('font-kku:world-state:' + id, JSON.stringify({
            role: 18, font: 200, seed: -1, index: 'outside', color: null, effect: 80
        }));
    }""")
    page.goto(url + "#world=factory")
    expect(page.locator(".wh-factory")).to_be_visible()
    assert resources == []
    start_experience(page)
    page.wait_for_selector(".wh-window .font-kku")
    # 두 도장은 기본 도형이다. 추천한 세계의 필체만 추가로 필요하다.
    expected = set()
    preview = page.locator(".wh-window .font-kku").get_attribute("data-jamo-set")
    if preview and preview.startswith("claude-"):
        expected.add(preview)
    assert page.evaluate("FontKku.jamoSets().filter(id => id.startsWith('claude-')).sort()") == sorted(expected)
    for name in ["anatomy", "museum", "playground", "vending", "factory", "vending"]:
        page.evaluate("id => location.hash = 'world=' + id", name)
        expect(page.locator(".wh-home")).to_have_attribute("data-world", name)
        start_experience(page)
        page.locator(".wh-action").click()
        if name == "museum":
            # 여덟 칸, 특히 짧은 획은 일반 글꼴의 점이 아닌 붓펜 세트의 실제 그림으로 전시한다.
            expect(page.locator(".wh-exhibit svg[data-origin-cell]")).to_have_count(8)
            dot = page.evaluate("FontKkuLandingSets.read(FontKkuLandingSets.byId('claude-brush-1')).cells['ㆍ'].shapes[0]")
            expect(page.locator('.wh-exhibit [data-origin-cell="ㆍ"] path')).to_have_attribute("d", dot)
            page.locator(".wh-action").click()
            expect(page.locator('.wh-exhibit [data-origin-cell="ㆍ"] path')).to_have_count(2)
            expect(page.locator('.wh-exhibit .font-kku [data-cell="ㆍ"] path')).to_have_count(2)
            assert page.locator(".wh-exhibit .font-kku").evaluate_all("nodes => nodes.map(n => n.dataset.source)") == ["ㅏ", "ㅗ"]
        else:
            expect(page.locator(".wh-letters [part~=jamo]").first).to_be_visible()
    assert len(resources) == 1
    assert not errors
