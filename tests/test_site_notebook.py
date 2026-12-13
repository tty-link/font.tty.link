"""공책 시연, 문장 체험, 실제 손글씨 도구 및 글꼴 파일이 같은 칸을 쓰는지 확인한다."""

from urllib.parse import urljoin

import pytest
from playwright.sync_api import expect

from playwright_smoke import studio_content
from test_site_films import seek
from test_site_font_files import download, ink
from test_site_handwriting import choose, draw


@pytest.mark.parametrize("engine", ["browser", "firefox", "webkit"])
def test_notebook_film_rebuilds_the_same_sentence_one_cell_at_a_time(request, engine, server_url):
    with request.getfixturevalue(engine).new_page(viewport={"width": 320, "height": 640},
                                                   reduced_motion="reduce") as page:
        page.goto(server_url + "#world=notebook")
        player = page.locator('[data-film="notebook"]')
        before = player.locator(".nb-before .font-kku")
        current = player.locator(".nb-current .font-kku")
        expect(player).to_have_attribute("data-count", "8")
        expect(before).to_be_visible()
        expect(before).to_have_attribute("data-jamo-set", "notebook-2")
        expect(player.locator(".nb-slots [data-done]")).to_have_count(8)
        expect(page.locator(".wf-line")).to_contain_text("11,172자")
        expect(page.locator(".wf-skip")).to_be_in_viewport(ratio=1)
        expected = "ㅡㅇㅣㆍㄴㅅㄱㅁ"
        # 연필이 다음 칸으로 옮겨갈 때 이전 획을 짚던 색도 거둔다.
        models = ["땅", "목구멍", "사람", "하늘", "혀끝", "치아", "혀뿌리", "입"]
        assert player.locator(".nb-slots > div").evaluate_all("els => els.map(el => el.dataset.model)") == models
        for key, model, second in zip(expected, models, [0.6, 3, 8, 10.6, 14, 17, 19, 22.6]):
            seek(page, second)
            expect(player.locator("[data-latest]")).to_have_attribute("data-key", key)
            expect(player.locator(".nb-foot b")).to_contain_text(model)
            expect(page.locator(".wf-line")).to_contain_text("윗잇몸" if key == "ㄴ" else model)
            assert current.evaluate("""el => [...el.querySelectorAll('[data-cell]')]
                .every(part => getComputedStyle(part).color === getComputedStyle(el).color)""")
            if key in "ㅡㅇ":
                hint = player.locator(f'[data-hint="{key}"]')
                expect(hint).to_be_visible()
                assert hint.evaluate("""el => [...el.querySelectorAll('[data-cell]')]
                    .some(part => getComputedStyle(part).color !== getComputedStyle(el).color)""")
        # 정지 상태에서 앞뒤로 움직여도 이미 그린 칸만 사용한다.
        for n, second in [(1, 1.4), (2, 5), (3, 9), (4, 12), (5, 15), (6, 18),
                          (7, 20.5), (8, 25), (3, 9.2), (2, 5.2), (0, 0), (8, 29)]:
            seek(page, second)
            expect(player).to_have_attribute("data-count", str(n))
            expect(player.locator("[data-done]")).to_have_count(n)
            expect(current).to_have_attribute("data-jamo-set", f"notebook-{max(n, 2)}")
            assert current.evaluate("""el => Object.keys(WorldStage.setOf(el.dataset.jamoSet).cells).join('')""") == expected[:max(n, 2)]
            if n <= 2:
                expect(before).not_to_be_visible()
                expect(player.locator(".nb-fact")).to_be_visible()
            else:
                key = expected[n - 1]
                expect(before).to_be_visible()
                expect(before.locator(f'[data-cell="{key}"]')).to_have_count(0)
                part = current.locator(f'[data-cell="{key}"]')
                assert part.count() >= 1
                assert part.first.evaluate("el => getComputedStyle(el).color") != current.evaluate("el => getComputedStyle(el).color")
                expect(player.locator("[data-latest]")).to_have_attribute("data-key", key)
                if n == 8 and second == 25:
                    expect(page.locator(".wf-line")).to_contain_text("1,344자")
        expect(current.locator('[data-cell="ㅁ"]')).to_have_count(2)
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
        # 시연 재생 위치와 선택한 견본은 독립이다.
        page.locator(".wf-skip").click()
        steps = page.locator(".nb-picker button")
        expect(steps.first).to_have_attribute("aria-pressed", "true")
        expect(page.locator(".wh-input input")).to_have_value("고마운 사람")
        for n in range(2, 9):
            expect(steps.nth(n - 2)).to_have_attribute("aria-pressed", "true")
            expect(page.locator(".wh-letters .font-kku")).to_have_attribute("data-jamo-set", f"notebook-{n}")
            expect(page.locator("[data-face-name]")).to_contain_text(f"손글씨 공책 {n}칸")
            page.locator(".wh-action").click()
        expect(steps.first).to_have_attribute("aria-pressed", "true")
        expect(player).to_have_attribute("data-count", "8")


def test_notebook_keeps_text_and_only_passes_the_sentence_to_an_empty_pad(page, server_url):
    page.goto(urljoin(server_url, "handwriting.html"))
    page.locator("#hw-text").fill("남겨 둔 손글씨 초안")
    page.locator("#hw-sample").click()
    expect(page.locator("#hw-save-status")).to_contain_text("저장했어요")
    page.goto(server_url + "#world=factory")
    expect(page.locator(".wh-factory")).to_be_visible()
    assert page.evaluate("typeof HandwritingPad") == "undefined"
    page.evaluate("location.hash='world=notebook'")
    page.locator(".wf-skip").click()
    phrase = "고마운 사람과 나 ♡"
    page.locator(".wh-input input").fill(phrase)
    page.locator(".nb-picker button").last.click()
    for key in ("museum", "notebook"):
        page.evaluate("key => location.hash = 'world=' + key", key)
        expect(page.locator(".wh-home")).to_have_attribute("data-world", key)
        expect(page.locator(".wh-input input")).to_have_value(phrase)
    expect(page.locator(".nb-picker button").last).to_have_attribute("aria-pressed", "true")
    page.locator(".nb-picker a").click()
    page.wait_for_url("**/handwriting.html#from=*")
    expect(page.locator("#hw-text")).to_have_value(phrase)
    expect(page.locator("#hw-slots button")).to_have_count(2)
    expect(page.locator("#hw-ink path")).to_have_count(0)
    draw(page, [(8, 51), (53, 43), (90, 46)])
    choose(page, "ㅇ")
    draw(page, [(48, 12), (82, 32), (86, 63), (52, 90), (13, 78), (12, 37), (48, 12)])
    expect(page.locator("#hw-ready")).to_contain_text("11,172자")
    expect(page.locator("#hw-count")).to_have_text("직접 그린 모양 2개")
    choose(page, "ㅁ")
    draw(page, [(17, 20), (15, 84), (83, 81), (74, 12), (17, 20)])
    expect(page.locator('#hw-now [data-cell="ㅁ"]')).to_have_count(2)
    # 홈에서 건너온 세션은 기존 로컬 초안을 덮어쓰지 않는다.
    page.goto(urljoin(server_url, "handwriting.html"))
    expect(page.locator("#hw-text")).to_have_value("남겨 둔 손글씨 초안")
    expect(page.locator('#hw-slots [data-key="ㅡ"] svg')).to_be_visible()
    expect(page.locator("#hw-slots button")).to_have_count(2)


def test_notebook_partial_stage_carries_only_the_chosen_cells_to_studio(page, server_url):
    page.goto(server_url + "#world=notebook")
    page.locator(".wf-skip").click()
    page.locator(".nb-picker button").nth(3).click()
    page.locator(".wh-input input").fill("내 글씨를 담아")
    page.locator(".wh-studio").click()
    page.wait_for_url("**/font-studio.html#draw")
    frame = studio_content(page)
    expect(frame.locator("[data-studio-text]")).to_have_value("내 글씨를 담아")
    assert set(frame.evaluate("Object.keys(FontStudio.draw.doc().cells)")) == set("ㅡㅇㅣㆍㄴ")
    assert page.evaluate("localStorage.getItem('font-kku:studio-handoff')") is None


def test_notebook_can_open_handwriting_without_tab_storage(page, server_url):
    page.add_init_script("Object.defineProperty(window, 'sessionStorage', {get(){throw new Error('blocked')}})")
    page.goto(server_url + "#world=notebook")
    page.locator(".wf-skip").click()
    page.locator(".wh-input input").fill("이 문장은 주소에 넣지 않기")
    page.locator(".nb-picker a").click()
    expect(page).to_have_url(urljoin(server_url, "handwriting.html"))
    expect(page.locator("#hw-editor")).to_be_visible()


def test_notebook_exports_just_the_selected_shapes(page, server_url):
    page.goto(server_url + "#world=notebook")
    page.locator(".wf-skip").click()
    page.locator("[data-ff-scope]").select_option("text")
    page.locator(".nb-picker button").nth(5).click()
    filename, seven = download(page, "ttf")
    page.locator(".wh-action").click()
    renamed, eight = download(page, "ttf")
    assert filename != renamed
    a = ink(page, seven, "고마운사람")
    b = ink(page, eight, "고마운사람")
    assert all(a) and all(b)
    assert [ch for ch, s, t in zip("고마운사람", a, b) if s != t] == ["마", "람"]
    if page.evaluate("typeof CompressionStream === 'function'"):
        _, woff = download(page, "woff")
        assert ink(page, woff, "고마운사람") == b


def test_notebook_mieum_count_matches_the_handwriting_tool(page, server_url):
    page.goto(urljoin(server_url, "handwriting.html"))
    expect(page.locator("#hw-editor")).to_be_visible()
    # 엔진의 자모 조립 계획으로 겹받침까지 센다. 첫소리와 받침에 모두 쓰여도 한 글자다.
    affected = page.evaluate("""() => {
        const model = HandwritingGuide.forPen(HandwritingProject.samplePen(8));
        return Array.from({length:11172}, (_, n) => String.fromCharCode(0xac00 + n))
          .filter(ch => model.uses(ch, 'ㅁ')).join('');
    }""")
    assert len(affected) == 1344
    assert all(ch in affected for ch in "마람삶맘")
    assert affected == "".join(chr(0xac00 + n) for n in range(11172)
                               if n // 588 == 6 or n % 28 in (10, 16))
