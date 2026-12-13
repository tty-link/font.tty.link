"""그리기를 방해하지 않으면서 여덟 기본자의 유래와 쓰이는 자리를 보여 준다."""

import pytest
from playwright.sync_api import expect

from test_site_detail import open_guide
from test_site_handwriting import choose, draw, sample, start


def highlighted(lesson):
    """색상값을 고정하지 않고 바탕과 달라진 실제 획과 자음을 찾는다."""
    return lesson.locator(".kk-example").evaluate("""el => {
        const ink = getComputedStyle(el).color;
        const parts = [...el.querySelectorAll('[part~=jamo], [part~=hoek]')];
        return parts.filter(n => ink !== getComputedStyle(n).color)
            .map(n => n.dataset.jamoRole || n.dataset.hoekRole).filter(k => k && k !== 'base');
    }""")


def check(lesson, model, letter, *roles):
    expect(lesson.locator("strong")).to_contain_text(model)
    expect(lesson.locator('[part="glyph"]')).to_have_attribute("data-source", letter)
    assert highlighted(lesson) == list(roles)


@pytest.mark.parametrize("engine", ["browser", "firefox", "webkit"])
def test_each_origin_and_its_part_stay_together(request, engine, server_url):
    with request.getfixturevalue(engine).new_page(viewport={"width": 320, "height": 640},
                                                   reduced_motion="reduce") as page:
        start(page, server_url)
        lesson = page.locator("#hw-lesson")
        check(lesson, "땅", "고", "earth")
        expect(page.locator("#hw-ink")).to_have_attribute("aria-describedby", "hw-lesson hw-key-info")
        sample(page)
        for key, model, letter, *roles in [
            ("ㅡ", "땅", "고", "earth"), ("ㅇ", "목구멍", "운", "choseong"),
            ("ㅣ", "사람", "마", "person"), ("ㆍ", "하늘", "고", "heaven"),
            ("ㄴ", "윗잇몸", "운", "jongseong"), ("ㅅ", "치아", "사", "choseong"),
            ("ㄱ", "혀뿌리", "고", "choseong"), ("ㅁ", "입", "맘", "choseong", "jongseong")
        ]:
            slot = page.locator(f'#hw-slots [data-key="{key}"]')
            slot.press("Enter")
            expect(slot).to_be_focused()
            expect(slot).to_have_attribute("aria-pressed", "true")
            check(lesson, model, letter, *roles)
            assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
            assert page.locator('#hw-pad').bounding_box()["height"] < 640 - 60
        expect(page.locator("#hw-count")).to_have_text("직접 그린 모양 0개 · 견본 2개")
        page.locator("#hw-roots summary").click()
        roots = page.locator("#hw-roots")
        check(roots.locator('[data-compare="ㅡ"]'), "땅", "고", "earth")
        check(roots.locator('[data-compare="ㆍ"]'), "아래아", "고", "heaven")
        expect(roots).to_contain_text("폰꾸의 방식")
        assert roots.locator("a").get_attribute("href").startswith("https://contents.history.go.kr/")
        page.locator("#hw-start-demo").click()
        page.locator('[data-step="4"]').click()
        expect(page.locator("#hw-demo-origin")).to_contain_text("둥근 하늘")
        expect(page.locator("#hw-demo-impact")).to_contain_text("짧은 획")
        page.locator("#hw-demo-return").click()
        expect(lesson).to_have_attribute("data-form", "ㅁ")
        # 작은 세로 화면과 가로 화면 모두 선택한 칸, 그릴 곳과 다음 동작을 함께 본다.
        for width, height in [(320, 568), (360, 730), (568, 320), (844, 390)]:
            page.set_viewport_size({"width": width, "height": height})
            page.locator("#hw-pad").evaluate("el => el.scrollIntoView({block:'end'})")
            for key in ("ㅡ", "ㆍ", "ㄴ"):
                choose(page, key)
                expect(lesson).to_be_in_viewport(ratio=1)
                expect(page.locator("#hw-ink")).to_be_in_viewport(ratio=1)
                expect(page.locator("#hw-next")).to_be_in_viewport(ratio=1)
                assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")


def test_drawing_guide_tracks_roles_and_leaves_other_cells_and_history_alone(page, server_url):
    start(page, server_url)
    sample(page)
    choose(page, "ㆍ")
    draw(page, [(30, 55), (65, 40)])
    choose(page, "ㅡ")
    expect(page.locator("#hw-lesson")).to_contain_text("긴 가로획")
    choose(page, "ㆍ")
    page.locator("#hw-undo").click()
    expect(page.locator("#hw-count")).to_contain_text("직접 그린 모양 0개")
    page.locator("#hw-redo").click()
    expect(page.locator("#hw-count")).to_contain_text("직접 그린 모양 1개")
    page.locator('button[data-mode="role"]').click()
    lesson = page.locator("#hw-lesson")
    for key, letter, position in [("초ㄴ", "나", "첫소리"), ("종ㄴ", "운", "받침"), ("ㅏ", "", "")]:
        page.locator("#hw-find-open").click()
        page.locator(f'#hw-find-list [data-key="{key}"]').click()
        if letter:
            check(lesson, "윗잇몸", letter, "choseong" if key[0] == "초" else "jongseong")
            expect(lesson).to_contain_text(position)
        else:
            expect(lesson).to_be_hidden()
            expect(lesson).to_be_empty()
    page.locator('button[data-mode="letter"]').click()
    expect(lesson).to_be_hidden()
    expect(page.locator("#hw-count")).to_contain_text("직접 그린 모양 1개")


def test_about_pad_shows_the_same_vowel_with_two_different_parts(page, server_url):
    page.set_viewport_size({"width": 320, "height": 640})
    open_guide(page, server_url)
    page.locator("[data-maker-set=draw]").click()
    lesson = page.locator("#maker-lesson")
    for key, origin, mark in [("ㅡ", "땅", "earth"), ("ㆍ", "하늘", "heaven")]:
        page.locator(f'[data-maker-cell="{key}"]').click()
        check(lesson, origin, "고", mark)
        expect(page.locator("[data-maker-canvas]")).to_be_in_viewport(ratio=1)
        expect(page.locator("[data-maker-done]")).to_be_in_viewport(ratio=1)
    page.reload()
    check(lesson, "하늘", "고", "heaven")
