"""실제 내보낸 글꼴을 폰꾸가 없는 빈 탭에서 열고 원문, ㅁ 교체와 획 굵기를 확인한다."""

from base64 import b64encode
from urllib.parse import urljoin

import pytest
from playwright.sync_api import expect


def download(page, extension):
    with page.expect_download() as saving:
        page.locator(f"[data-ff-{extension}]").click()
    file = saving.value
    assert file.suggested_filename.endswith("." + extension)
    data = file.path().read_bytes()
    assert data[:4] == (b"wOFF" if extension == "woff" else b"\x00\x01\x00\x00")
    return file.suggested_filename, data


def ink(page, data, phrase):
    # 켜져 있는 폰꾸 런타임이나 운영체제 글꼴에 의존하지 않고 내려받은 글꼴을 직접 렌더링한다.
    with page.context.browser.new_page() as blank:
        return blank.evaluate("""async ([bytes, phrase]) => {
          const file = Uint8Array.from(atob(bytes), ch => ch.charCodeAt(0));
          document.fonts.add(await new FontFace("Downloaded", file).load());
          const canvas = document.createElement("canvas");
          canvas.width = canvas.height = 180;
          const ctx = canvas.getContext("2d");
          ctx.font = "140px Downloaded";
          return [...phrase].map(ch => {
            ctx.clearRect(0,0,180,180);
            ctx.fillText(ch, 12, 132);
            const rgba = ctx.getImageData(0,0,180,180).data;
            let total = 0;
            for (let i=3; i<rgba.length; i+=4) total += rgba[i];
            return total;
          });
        }""", [b64encode(data).decode(), phrase])


@pytest.mark.parametrize("engine", ["browser", "firefox", "webkit"])
def test_font_files_use_actual_world_and_outline(request, engine, server_url):
    with request.getfixturevalue(engine).new_page(viewport={"width": 390, "height": 844}) as page:
        page.goto(server_url + "#world=factory")
        page.locator(".wf-skip").click()
        page.locator(".wh-input input").fill("마음과 값 123")
        scope = page.locator("[data-ff-scope]")
        expect(scope).to_have_value("all")
        assert page.evaluate("typeof FontKkuExport") == "undefined"
        scope.select_option("text")
        filename, ttf = download(page, "ttf")
        expect(page.locator("[data-ff-status]")).to_contain_text("4자")
        expect(page.locator("[data-ff-status]")).to_contain_text("설치 후")
        expect(page.locator("[data-ff-status]")).to_contain_text("제외")
        first = ink(page, ttf, "마음과값")
        assert all(first)
        if page.evaluate("typeof CompressionStream === 'function'"):
            web_name, woff = download(page, "woff")
            assert web_name.removesuffix(".woff") == filename.removesuffix(".ttf")
            assert ink(page, woff, "마음과값") == first
        page.locator(".wh-action").click()
        changed_name, changed = download(page, "ttf")
        second = ink(page, changed, "마음과값")
        assert filename != changed_name
        assert first[0] != second[0] and first[1] != second[1]
        assert first[2:] == second[2:]


def test_font_files_detail_pen_width_and_retry(page, server_url):
    page.set_viewport_size({"width": 320, "height": 640})
    page.goto(urljoin(server_url, "about.html#world=anatomy&topic=build"))
    page.locator("#maker-line").fill("한글")
    page.locator("[data-ff-scope]").select_option("text")
    page.route("**/lib/font-kku-export.js", lambda route: route.abort(), times=1)
    page.locator("[data-ff-ttf]").click()
    expect(page.locator("[data-ff-status]")).to_contain_text("다시 시도")
    first_name, thick = download(page, "ttf")
    page.locator("[data-maker-width]").fill("0.05")
    page.wait_for_function("""document.querySelector("[data-maker-host]").style
      .getPropertyValue("--fy-element-width") === "0.05em" """)
    second_name, thin = download(page, "ttf")
    assert first_name != second_name
    assert sum(ink(page, thin, "한글")) < sum(ink(page, thick, "한글"))
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")


def test_font_files_cancel_full_then_retry_subset(page, server_url):
    page.goto(server_url + "#world=factory")
    page.locator(".wf-skip").click()
    downloads = []
    page.on("download", lambda file: downloads.append(file))
    page.locator("[data-ff-ttf]").click()
    expect(page.locator("[data-ff-ttf]")).to_be_disabled()
    expect(page.locator("[data-ff-progress]")).to_be_visible()
    page.locator("[data-ff-cancel]").click()
    expect(page.locator("[data-ff-status]")).to_contain_text("취소")
    page.locator(".wh-input input").fill("123")
    page.locator("[data-ff-scope]").select_option("text")
    page.locator("[data-ff-ttf]").click()
    expect(page.locator("[data-ff-status]")).to_contain_text("한글을 넣거나")
    page.locator(".wh-input input").fill("봄봄")
    download(page, "ttf")
    expect(page.locator("[data-ff-status]")).to_contain_text("1자")
    expect(page.locator("[data-ff-progress]")).to_be_hidden()
    assert len(downloads) == 1


def test_font_files_edit_before_export_completes(page, server_url):
    page.goto(server_url + "#world=factory")
    page.locator(".wf-skip").click()
    downloads = []
    page.on("download", lambda file: downloads.append(file))
    # 같은 화면에서 모듈을 불러오는 중에 필체를 바꾼다.
    page.evaluate("""() => {
      document.querySelector("[data-ff-ttf]").click();
      document.querySelector(".wh-action").click();
    }""")
    expect(page.locator("[data-ff-status]")).to_contain_text("바뀌었어요")
    expect(page.locator("[data-ff-ttf]")).to_be_enabled()
    page.locator("[data-ff-scope]").select_option("text")
    download(page, "ttf")
    assert len(downloads) == 1


def test_font_files_full_while_scrolling_to_typing_example(page, server_url):
    page.goto(server_url + "#world=universe")
    page.locator(".wf-skip").click()
    sprite = page.locator('link[href*="sprite-system.css"]')
    expect(sprite).to_have_count(0)
    with page.expect_download(timeout=180000) as file:
        page.locator("[data-ff-ttf]").click()
        page.wait_for_function("document.querySelector('[data-ff-progress]').value > 0")
        # 처음 보는 예시가 새 스타일시트를 붙여 진행 중인 생성을 멈추면 안 된다.
        page.locator(".pk-terminal").scroll_into_view_if_needed()
        output = page.locator(".pk-screen font-kku")
        expect(output).to_have_attribute("data-source", "한글")
        expect(sprite).to_have_count(0)
        expect(page.locator("[data-ff-ttf]")).to_be_enabled(timeout=180000)
        expect(page.locator("[data-ff-status]")).to_contain_text("11,172자와 자모 51자")
    expect(output).to_have_attribute("data-fy-material", "sprite")
    assert all(ink(page, file.value.path().read_bytes(), "가힣ㅁ한글"))


def test_font_files_wait_for_pending_example_styles(page, server_url):
    held = []
    page.route("**/profiles/sprite-system.css", lambda route: held.append(route))
    page.goto(server_url + "#world=universe")
    with page.expect_request("**/profiles/sprite-system.css"):
        page.locator(".pk-terminal").scroll_into_view_if_needed()
    page.locator("[data-ff-scope]").select_option("text")
    page.locator("[data-ff-ttf]").click()
    page.wait_for_function("!!window.FontKkuExport")
    expect(page.locator("[data-ff-ttf]")).to_be_disabled()
    assert len(held) == 1
    with page.expect_download() as file:
        held[0].continue_()
    assert file.value.suggested_filename.endswith(".ttf")
    expect(page.locator("[data-ff-status]")).to_contain_text("담았어요")
