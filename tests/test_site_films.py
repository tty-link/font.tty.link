"""세계마다 자동 시연이 먼저 재생되고 같은 세계의 편집으로 이어지는지 확인한다."""

import pytest
from playwright.sync_api import expect


def seek(page, seconds):
    page.locator(".wf-timeline").evaluate("""(track, value) => {
        track.value = value;
        track.dispatchEvent(new Event("input"));
    }""", seconds)


@pytest.mark.parametrize("engine", ["browser", "firefox", "webkit"])
def test_films_all_worlds_play_once_then_edit(request, engine, server_url):
    browser = request.getfixturevalue(engine)
    with browser.new_page(viewport={"width": 390, "height": 844}, reduced_motion="no-preference") as page:
        errors = []
        page.on("pageerror", lambda exc: errors.append(str(exc)))
        page.goto(server_url + "#world=universe")
        ids = page.evaluate("WorldCatalog.worlds.map(world => world.id)")
        titles = set()
        for index, name in enumerate(ids):
            page.set_viewport_size({"width": (320, 390, 1024)[index % 3], "height": (640, 844, 768)[index % 3]})
            page.evaluate("id => location.hash = 'world=' + id", name)
            main = page.locator(".wh-home")
            expect(main).to_have_attribute("data-world", name)
            player = page.locator(".wf-player")
            expect(player).to_have_attribute("data-playing", "true")
            expect(page.locator(".wf-skip")).to_be_in_viewport(ratio=1)
            # 영상을 끄거나 기다리지 않아도 본문을 읽고 체험할 수 있다.
            expect(page.locator(".wh-input")).not_to_be_in_viewport()
            expect(page.locator(".wh-action")).not_to_be_in_viewport()
            expect(page.locator(".wh-overview")).to_be_visible()
            expect(page.locator(".wh-lead h1")).to_have_text("한글을 프로그래밍하다.")
            expect(page.locator(".wh-lead strong")).to_have_text("아름답게. 자유롭게. 가볍게.")
            expect(page.locator(".wf-canvas")).to_have_attribute("data-film", name)
            expect(page.locator(".wf-canvas .font-kku[data-fy-upgraded=true]").first).to_be_attached()
            assert page.locator(".wf-canvas [part~=jamo]").count() > 0
            titles.add(page.locator(".wf-title").inner_text())
            page.wait_for_function("Number(document.querySelector('.wf-timeline').value) > 0")
            page.locator(".wf-play").click()
            expect(player).to_have_attribute("data-playing", "false")
            duration = float(page.locator(".wf-timeline").get_attribute("max"))
            assert 10 <= duration <= 30
            transcript = page.locator(".wf-transcript p").all_text_contents()
            assert len(set(transcript)) >= 4 and all(transcript)
            concept = {"universe":"받침", "museum":"ㅁ", "factory":"도장", "anatomy":"모음",
                       "playground":"받침", "vending":"042", "magazine":"TTF", "notebook":"11,172자"}
            if name in concept:
                assert concept[name] in "".join(transcript)
            # 정지 중 직접 움직인 위치도 자막과 그림 양쪽에 적용된다.
            for t in (round(duration * .72, 1), 0, round(duration * .4, 1), duration - .3):
                seek(page, t)
                cue = int(player.get_attribute("data-cue"))
                expect(page.locator(".wf-line")).to_have_text(transcript[cue])
                assert page.locator(".wf-time").text_content() == f"{int(t)} / {int(duration)}초"
                assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
                assert page.locator(".wf-canvas").evaluate("""root => {
                  const tracks = root.getAnimations({subtree:true});
                  return tracks.length && tracks.every(t => t.playState === 'paused');
                }""")
            expect(page.locator(".wf-line")).to_have_text(transcript[-1])
            page.locator(".wf-play").click()
            expect(player).to_have_attribute("data-ended", "true")
            expect(player).to_have_attribute("data-playing", "false")
            expect(page.locator(".wf-line")).to_have_text(transcript[-1])
            expect(page.locator(".wf-canvas")).to_be_in_viewport()
            assert page.evaluate("scrollY") == 0
            page.locator(".wf-skip").click()
            expect(page.locator("#try-font")).to_be_focused()
            expect(page.locator(".wh-input")).to_be_in_viewport()
            examples = {"factory":"마음 봄", "museum":"엄마 고마워", "playground":"쿵짝쿵",
                        "vending":"하하하", "anatomy":"봄밤", "universe":"별밤", "magazine":"봄날",
                        "notebook":"고마운 사람"}
            expect(page.locator(".wh-input input")).to_have_value(examples.get(name, "꿈이 피는 봄"))
            expect(page.locator(".wh-action")).to_be_visible()
            expect(page.locator(".wh-feature")).to_have_count(6)
            assert page.url.endswith("#world=" + name)
        assert len(titles) == len(ids)
        assert not errors


def test_films_preserve_edits_and_stop_during_menus(page, server_url):
    page.clock.install()
    page.emulate_media(reduced_motion="no-preference")
    page.goto(server_url + "#world=universe")
    track = page.locator(".wf-timeline")
    page.wait_for_function("Number(document.querySelector('.wf-timeline')?.value) >= .1")
    page.locator(".wf-play").click()
    frozen = track.input_value()
    page.clock.fast_forward(65000)
    assert track.input_value() == frozen
    expect(page.locator(".wh-home")).to_have_attribute("data-world", "universe")
    page.locator(".wf-play").click()
    page.locator("[data-nav-group=read] button").click()
    frozen = track.input_value()
    page.clock.fast_forward(7000)
    assert track.input_value() == frozen
    page.keyboard.press("Escape")
    page.locator(".wh-all").click()
    expect(page.locator(".wc-dialog")).to_be_visible()
    frozen = track.input_value()
    page.clock.fast_forward(9000)
    assert track.input_value() == frozen
    page.keyboard.press("Escape")
    page.locator(".wf-skip").click()
    field = page.locator(".wh-input input")
    field.fill("한 번 쓴 내 문장 🌙")
    page.locator(".wh-action").click()
    expect(page.locator(".wh-frame")).to_have_class("wh-frame glowing")
    seek(page, 10)
    expect(page.locator(".wf-player")).to_have_attribute("data-ended", "true")
    page.locator(".wf-play").click()
    expect(field).not_to_be_in_viewport()
    expect(field).to_have_value("한 번 쓴 내 문장 🌙")
    expect(page.locator(".wf-player")).to_have_attribute("data-cue", "0")
    page.locator(".wf-skip").click()
    expect(page.locator(".wh-frame.glowing")).to_be_visible()
    expect(field).to_have_value("한 번 쓴 내 문장 🌙")
    assert page.evaluate("sessionStorage.getItem('font-kku:world-text')") == "한 번 쓴 내 문장 🌙"
    assert page.url.endswith("#world=universe")


def test_films_motion_preferences_and_fallback(page, server_url):
    page.emulate_media(reduced_motion="reduce")
    page.goto(server_url + "#world=universe")
    expect(page.locator(".wh-action")).to_be_visible()
    expect(page.locator(".wf-player")).to_have_attribute("data-ended", "true")
    expect(page.locator(".wf-player")).to_have_attribute("data-playing", "false")
    expect(page.locator(".wf-canvas")).to_be_in_viewport()
    expect(page.locator(".wf-timeline")).to_have_value("10")
    page.locator(".wf-transcript summary").click()
    expect(page.locator(".wf-transcript")).to_contain_text("받침")
    page.emulate_media(reduced_motion="no-preference")
    page.locator(".wf-play").click()
    expect(page.locator(".wf-player")).to_have_attribute("data-playing", "true")
    page.emulate_media(reduced_motion="reduce")
    expect(page.locator(".wf-player")).to_have_attribute("data-playing", "false")
    expect(page.locator(".wf-player")).to_have_attribute("data-ended", "true")
    expect(page.locator(".wf-timeline")).to_have_value("10")
    expect(page.locator(".wh-input")).to_be_visible()
    # 시연 전용 파일을 받을 수 없는 경우에도 체험과 상세 소개는 접근할 수 있다.
    page.route("**/worlds/film.js*", lambda route: route.abort())
    page.emulate_media(reduced_motion="no-preference")
    page.goto(server_url + "?loading=fallback#world=universe")
    expect(page.locator(".wh-action")).to_be_visible()
    expect(page.locator(".wh-guide")).to_be_visible()
    assert page.evaluate("typeof WorldFilm") == "undefined"


def test_films_first_file_load_keeps_moving_strokes(firefox):
    from playwright_smoke import DEMO_FILE

    with firefox.new_page(reduced_motion="no-preference") as page:
        page.goto(DEMO_FILE.resolve().as_uri() + "#world=playground")
        page.locator(".wf-play").click()
        seek(page, 9.7)
        # 글꼴 CSS가 나중에 적용돼 획이 교체되면 애니메이션도 함께 사라진다.
        expect(page.locator(".pg-first [part~=jongseong]")).to_have_count(1)
        notes = page.locator(".pg-note .pg-next [part~=jongseong]")
        expect(notes).to_have_count(3)
        assert notes.evaluate_all("""notes => notes.every(note =>
            note.querySelector("path") && note.getAnimations({subtree:true}).length > 0
        )""")
