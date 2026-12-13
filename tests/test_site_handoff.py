"""손글씨의 편집 정보가 주소에 새지 않고 작업실과 내려받은 파일까지 이어진다."""

import json
import unicodedata

import pytest
from playwright.sync_api import expect

from playwright_smoke import ROOT_DIR, studio_content
from test_site_font_files import ink
from test_site_handwriting import sample, start


@pytest.mark.parametrize("engine", ["browser", "firefox", "webkit"])
def test_handwriting_to_studio_and_font(request, engine, server_url):
    with request.getfixturevalue(engine).new_page(reduced_motion="reduce") as page:
        start(page, server_url)
        sample(page)
        text = "마음을 담아 고마워 33"
        name = "한낮의 그림자"
        page.locator("#hw-text").fill(text)
        page.locator("#hw-files-open").click()
        page.locator("#hw-name").fill(name)
        with page.expect_download() as saving:
            page.locator("#hw-save").click()
        original = json.loads(saving.value.path().read_text())
        page.locator("#hw-files [data-close]").click()
        page.locator("#hw-studio").click()
        page.wait_for_url("**/font-studio.html#draw")
        assert "?" not in page.url
        studio = studio_content(page)
        studio.wait_for_function("() => window.FontStudio.draw?.doc()?.cells['ㅡ']")
        studio.evaluate("() => FontStudio.settled()")
        assert page.evaluate("localStorage.getItem('font-kku:studio-handoff')") is None
        expect(studio.locator("[data-studio-text]")).to_have_value(text)
        drawing = studio.evaluate("FontStudio.draw.doc()")
        assert set(drawing["cells"]) == set(original["cells"]) == {"ㅡ", "ㅇ"}
        for key, cell in drawing["cells"].items():
            assert cell["provenance"]["origin"] == "imported"
            assert [path for part in cell["parts"] for path in part["shapes"]] == original["cells"][key]["shapes"]
        if not (ROOT_DIR / "lib/studio/font-studio-use.js").is_file():
            return  # 기존 배포판은 칸과 문장을 이어받는다.
        assert drawing["options"]["stroke"] == original["stroke"]
        studio.locator("[data-try-use]").click()
        expect(studio.locator("[data-use-name]")).to_have_value(name)
        with page.expect_download() as project:
            studio.locator("[data-use-project]").click()
        data = json.loads(project.value.path().read_text())
        assert data["manifest"]["name"] == name and data["manifest"]["nameMode"] == "manual"
        assert data["preview"]["text"] == text
        assert data["drawings"]["options"]["stroke"] == original["stroke"]
        studio.locator('[name="use-range"][value="text"]').check()
        with page.expect_download() as font:
            studio.locator("[data-use-ttf]").click()
        assert unicodedata.normalize("NFC", font.value.suggested_filename) == name + ".ttf"
        glyphs = "마음을담아고워"
        original_ink = ink(page, font.value.path().read_bytes(), glyphs)
        assert all(original_ink)

        # 같은 글자 앞에 여러 획을 더해도 측정 위치가 윤곽을 바꾸지 않아야 한다.
        studio.locator("[data-use-close]").click()
        studio.locator("[data-try-text]").fill("각갓간갉갈감갔갗 " + text)
        studio.locator("[data-try-use]").click()
        studio.locator('[name="use-range"][value="text"]').check()
        with page.expect_download() as extended:
            studio.locator("[data-use-ttf]").click()
        assert ink(page, extended.value.path().read_bytes(), glyphs) == original_ink
