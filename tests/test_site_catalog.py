"""세계 목록에서 키보드·해시 이동과 저장 실패를 확인한다."""
import pytest
from playwright.sync_api import expect
from playwright_smoke import start_experience


@pytest.mark.parametrize("engine", ["browser", "webkit", "firefox"])
def test_catalog_address_while_open(request, server_url, engine):
    instance = request.getfixturevalue(engine)
    with instance.new_page(reduced_motion="reduce") as page:
        home = page.locator(".wh-home")
        panel = page.locator(".wc-dialog")
        page.goto(server_url + "#world=universe")
        page.locator(".wh-all").click()
        expect(panel).to_be_visible()
        count = page.evaluate("history.length")
        for _ in range(2):
            with page.expect_event("load"):
                page.evaluate("location.reload()")
            expect(panel).to_be_visible()
            assert page.evaluate("history.length") == count
        page.goto(server_url + "#world=factory")
        expect(panel).to_have_count(0)
        expect(home).to_have_attribute("data-world", "factory")
        page.go_back()
        expect(panel).to_be_visible()
        expect(home).to_have_attribute("data-world", "universe")
        expect(page.locator("[data-world-id=universe] .wc-choose")).to_have_attribute("aria-current", "page")
        page.go_forward()
        expect(home).to_have_attribute("data-world", "factory")
        expect(panel).to_have_count(0)


def test_catalog_latest_selection_and_search(page, server_url):
    page.goto(server_url + "#world=universe")
    for _ in range(3):
        page.locator(".wh-all").click()
        expect(page.locator(".wc-dialog")).to_have_count(1)
        page.locator(".wc-close").click()
        expect(page.locator(".wh-all")).to_be_focused()
    page.locator(".wh-all").click()
    page.evaluate("""() => {
        for (const id of ["museum", "factory"]) {
            document.querySelector('[data-world-id=' + id + '] .wc-choose').click()
        }
    }""")
    expect(page.locator(".wh-home")).to_have_attribute("data-world", "factory")
    page.locator(".wh-all").click()
    page.locator("[data-world-id=factory] .wc-choose").click()
    expect(page.locator(".wc-dialog")).to_have_count(0)
    page.go_back()
    expect(page.locator(".wh-home")).to_have_attribute("data-world", "universe")
    page.locator(".wh-all").click()
    search = page.locator(".wc-filters input[type=search]")
    search.fill("없는 항목")
    search.press("Enter")
    expect(page.locator(".wc-reset")).to_be_focused()
    page.keyboard.press("Enter")
    expect(search).to_be_focused()
    expect(search).to_have_value("")
    search.fill("박물관")
    search.press("Escape")
    expect(search).to_have_value("")
    search.press("ArrowDown")
    expect(page.locator(".wc-choose").first).to_be_focused()
    search.fill("#world=museum")
    search.press("Enter")
    expect(page.locator(".wh-home")).to_have_attribute("data-world", "museum")
    assert page.url.endswith("#world=museum")


@pytest.mark.parametrize("engine", ["browser", "webkit", "firefox"])
def test_catalog_composition_end_searches_once_with_or_without_final_input(request, server_url, engine):
    with request.getfixturevalue(engine).new_page(reduced_motion="reduce") as page:
        for modal in (True, False):
            page.goto(server_url + "#world=universe" if modal else server_url.replace("index.html", "worlds.html"))
            if modal:
                page.locator(".wh-all").click()
            search = page.get_by_role("searchbox", name="세계 이름 또는 ID 찾기")
            search.focus()
            # 목록을 다시 만들면 같은 검색 결과라도 첫 카드가 새 노드로 바뀐다.
            states = search.evaluate("""field => {
                const list = document.querySelector(".wc-grid");
                const ids = () => Array.from(list.children, item => item.dataset.worldId);
                const type = isComposing => field.dispatchEvent(new InputEvent("input", { isComposing }));
                const compose = event => field.dispatchEvent(new CompositionEvent(event));
                const initial = ids();
                compose("compositionstart");
                field.value = "박물관".normalize("NFD");
                type(true);
                const pending = ids();
                compose("compositionend");
                const committed = ids();
                const card = list.firstElementChild;
                type(false);
                const unchanged = list.firstElementChild === card;
                compose("compositionstart");
                field.value = "공ㅈ";
                type(false);
                const unflagged = list.firstElementChild === card;
                field.value = "공장";
                compose("compositionend");
                return { initial, pending, committed, unchanged, unflagged, final:ids() };
            }""")
            assert len(states["initial"]) > 1
            assert states["pending"] == states["initial"]
            assert states["committed"] == ["museum"]
            assert states["unchanged"] and states["unflagged"]
            assert states["final"] == ["factory"]
            expect(search).to_be_focused()
            search.fill("없는 항목")
            expect(page.locator(".wc-card")).to_have_count(0)


def test_catalog_small_screen_and_storage(page, server_url):
    page.set_viewport_size({"width": 320, "height": 640})
    page.add_init_script("""Object.defineProperty(navigator, 'clipboard', {
        value: { writeText: async () => { throw new Error("unavailable") } }
    })""")
    page.goto(server_url + "#world=universe")
    start_experience(page)
    text = "한글은아름다워👨‍👩‍👧‍👦가나다"
    page.locator(".wh-input input").fill(text)
    page.locator(".wh-all").click()
    panel = page.locator(".wc-dialog")
    expect(panel.locator(".wc-preview .font-kku").first).to_have_attribute("data-source", "한글은아름다워👨‍👩‍👧‍👦…")
    assert panel.evaluate("el => el.clientWidth === el.scrollWidth")
    last = page.locator("[data-world-id=museum]")
    last.locator(".wc-share").click()
    field = last.locator("input[readonly]")
    expect(field).to_be_focused()
    expect(field).to_be_in_viewport()
    expect(last.locator(".wc-share")).to_be_in_viewport()
    assert field.input_value().endswith("/#world=museum")
    pin = last.locator(".wc-pin")
    pin.focus()
    page.evaluate("""window.dispatchEvent(new StorageEvent("storage", {
        key:"font-kku:worlds:v1", newValue:JSON.stringify({version:1, favorites:["museum"]})
    }))""")
    expect(pin).to_be_focused()
    expect(last.locator(".wc-favorite")).to_have_attribute("aria-pressed", "true")
    page.evaluate("""() => { Storage.prototype.setItem = () => { throw new Error("full") }; }""")
    pin.click()
    expect(pin).to_have_attribute("aria-pressed", "false")
    expect(last.locator(".wc-notice")).to_contain_text("저장하지 못했어요")
    expect(last.locator(".wc-notice")).to_be_in_viewport()
    assert page.evaluate("WorldCatalog.snapshot().pinned") is None


def test_catalog_reset_filters_and_restore_focus(page, server_url):
    page.goto(server_url.replace("index.html", "worlds.html"))
    favorite = page.locator("[data-world-id=museum] .wc-favorite")
    favorite.click()
    page.locator(".wc-checks [name=favorites]").check()
    expect(page.locator(".wc-card")).to_have_count(1)
    favorite.click()
    expect(page.locator(".wc-reset")).to_be_focused()
    page.on("dialog", lambda dialog: dialog.accept())
    page.locator(".wc-clear").click()
    expect(page.locator(".wc-card")).to_have_count(page.evaluate("WorldCatalog.worlds.length"))
    expect(page.locator(".wc-filters input[type=search]")).to_be_focused()
    page.reload()
    expect(page.locator(".wc-checks [name=favorites]")).not_to_be_checked()


@pytest.mark.parametrize("engine", ["browser", "firefox", "webkit"])
def test_catalog_cached_selection_from_experience_stays_at_top(request, engine, server_url):
    with request.getfixturevalue(engine).new_page(viewport={"width": 320, "height": 640}) as page:
        page.goto(server_url + "#world=factory")
        for world in ("universe", "factory", "universe"):
            start_experience(page)
            expect(page.locator(".wh-action")).to_be_in_viewport(ratio=1)
            # 긴 문서의 아래에서 목록을 열어 이전에 불러온 세계를 다시 고른다.
            page.evaluate("""id => {
                document.querySelector('.wh-all').click();
                document.querySelector('[data-world-id="' + id + '"] .wc-choose').click();
            }""", world)
            expect(page.locator(".wh-home")).to_have_attribute("data-world", world)
            # popstate 뒤에 시작된 이전 문서의 스크롤 복원도 확인한다.
            positions = page.evaluate("""async () => {
              const offsets = [];
              for (let i = 0; i < 8; i++) {
                await new Promise(requestAnimationFrame);
                offsets.push(scrollY);
              }
              return offsets;
            }""")
            assert max(positions) <= 1, (world, positions)
            expect(page.locator(".wf-skip")).to_be_in_viewport(ratio=1)


@pytest.mark.parametrize("engine", ["browser", "firefox", "webkit"])
def test_catalog_does_not_restore_an_old_scroll_over_a_new_world(request, engine, server_url):
    """긴 화면에서 이전 문서로 돌아온 직후, 목록을 닫는 동작과 새로 고르는 동작을 구별한다."""
    with request.getfixturevalue(engine).new_page(viewport={"width": 390, "height": 844}) as page:
        # 목록을 닫고 아래 문서로 돌아오는 순간에만 자동 복원을 막아야 한다.
        page.add_init_script("""addEventListener('popstate', () => {
            window.previousWorldRestoration = history.scrollRestoration;
        })""")
        page.goto(server_url + "#world=magazine")
        home = page.locator(".wh-home")
        panel = page.locator(".wc-dialog")
        expect(home).to_have_attribute("data-world", "magazine")
        for preference in ("auto", "manual"):
            original = page.evaluate("""mode => {
                history.scrollRestoration = mode;
                window.scrollTo({top: 904, behavior: "instant"});
                document.querySelector(".wh-all").click();
                return scrollY;
            }""", preference)
            expect(panel).to_be_visible()
            assert original > 800
            assert page.evaluate("history.scrollRestoration") == preference
            page.locator(".wc-close").click()
            expect(panel).to_have_count(0)
            assert page.evaluate("history.scrollRestoration") == preference
            assert page.evaluate("scrollY") == pytest.approx(original, abs=1)

        page.evaluate("history.scrollRestoration = 'auto'")
        for target in ("anatomy", "magazine", "anatomy"):
            start_experience(page)
            page.locator(".wh-feature[data-topic=build]").click()
            expect(page.locator("[data-maker-cells]")).to_be_in_viewport(ratio=1)
            page.go_back()
            expect(home).to_be_visible()
            # 스크롤이 끝나기 전 목록을 열고 곧바로 시연을 고른다.
            page.evaluate("""async target => {
                window.scrollTo({top: 4000, behavior: 'instant'});
                window.scrollTo({top: 0, behavior: 'smooth'});
                for (let i = 0; i < 3; i++) await new Promise(requestAnimationFrame);
                document.querySelector('.wh-all').click();
                document.querySelector('[data-world-id="'+target+'"] .wc-choose').click();
            }""", target)
            expect(home).to_have_attribute("data-world", target)
            assert page.evaluate("window.previousWorldRestoration") == "manual"
            assert page.evaluate("history.scrollRestoration") == "auto"
            positions = page.evaluate("""async () => {
                const samples = [];
                for (let i = 0; i < 12; i++) {
                    await new Promise(requestAnimationFrame);
                    samples.push(scrollY);
                }
                return samples;
            }""")
            assert max(positions) <= 1, (target, positions)
            expect(page.locator(".wf-skip")).to_be_in_viewport(ratio=1)
