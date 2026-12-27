"""공개판 코드, 개발판 코드와 글꼴을 담아 받은 문서에서 각각 읽는 파일을 확인한다."""
from unicodedata import normalize
from urllib.parse import urljoin

import pytest
from playwright.sync_api import expect

from playwright_smoke import ROOT_DIR
from test_site_lineup import FEATURED, MAKING, SHORTCUTS, TEXTURE, clipboard, load_copy
from test_site_preserve import engine_page


def test_snippets_name_their_actual_package(page, server_url):
    clipboard(page)
    url = urljoin(server_url, "fonts.html")
    font = "bareun" if (ROOT_DIR / "lib/profiles/bareun.css").exists() else "pilgi"
    page.goto(url + "?font=" + font)
    runtime = page.evaluate("FontKkuSite.RUNTIME")
    if "@0.1.7/" in runtime:
        public = {*FEATURED, *MAKING, *TEXTURE, *SHORTCUTS, "sebul"}
        choices = page.evaluate("['auto', ...Object.keys(FontKkuThemes.fonts)]")
        candidates = [*choices, *SHORTCUTS, "custom-drawing"]
        assert page.evaluate("ids => ids.filter(FontKkuFontNames.localOnly)", candidates) == [
            name for name in candidates if name not in public
        ]
    local = font == "bareun" and "@0.1.7/" in runtime
    expect(page.locator("[data-picks-format]")).to_contain_text("lib 폴더" if local else "공개판")
    page.click("[data-picks-copy]")
    examples = [page.evaluate("window.copied")]
    page.click(f'[data-copy-font="{font}"]')
    examples.append(page.evaluate("window.copied"))
    page.click(f'[data-compose-font="{font}"]')
    expect(page.locator("[data-compose-host]")).to_have_attribute("font", font)
    expect(page.locator("[data-compose-format]")).to_contain_text("lib 폴더" if local else "한 장")
    examples.append(page.locator("[data-compose-code]").text_content())
    page.click(f'[data-customize-font="{font}"]')
    assert page.locator("[data-kku-local]").is_visible() == local
    page.click("[data-kku-action=html]")
    examples.append(page.evaluate("window.copied"))
    for code in examples:
        host = load_copy(page, server_url, code, runtime, local=local)
        expect(host).to_have_attribute("data-fy-font", font)


@pytest.mark.parametrize("smoke_target", ["file", "server"], indirect=True)
def test_sheet_keeps_the_selection_on_its_own(engine_page, smoke_target, tmp_path):
    page = engine_page
    base, _ = smoke_target
    font = "bareun" if (ROOT_DIR / "lib/profiles/bareun.css").exists() else "pilgi"
    requests = []
    page.on("request", lambda req: requests.append(req.url))
    # Firefox가 file: 스크립트를 request 이벤트로 모두 알리지는 않는다.
    page.add_init_script("""window.added = [];
      new MutationObserver(records => {
        for (const record of records) for (const node of record.addedNodes) {
          if (node.nodeName === "SCRIPT" && node.src) added.push(node.src);
        }
      }).observe(document, {childList:true, subtree:true});
    """)
    page.goto(urljoin(base, "fonts.html?font=" + font))
    page.click("[data-picks-preset=pair]")
    page.select_option("[data-picks-look]", "inju")
    phrase = normalize("NFD", "한글값") + " & </script> <봄> " + "🎨손" * 23
    page.fill("[data-picks-text]", phrase)
    preview = page.locator(".is-picked .fp-stage > .font-kku").first
    expect(preview).to_have_attribute("data-fy-font", font)
    assert len(preview.get_attribute("data-source")) < len(phrase)
    assert not [url for url in page.evaluate("added") if "device-runtime.local.js" in url or "/font-sheets/" in url]
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    with page.expect_download() as got:
        page.click("[data-picks-save]")
    saved = tmp_path / "saved.html"
    got.value.save_as(saved)
    expect(page.locator("[data-picks-progress]")).to_contain_text("인터넷 없이")
    assert [url.split("/")[-1] for url in page.evaluate("added") if "/font-sheets/" in url] == [font + ".js"]
    html = saved.read_text()
    assert "꽃길 산책" not in html and "엄마 마음" not in html
    assert "blob:http" not in html and "blob:null/" not in html
    requests.clear()
    page.goto(saved.as_uri())
    host = page.locator("font-kku")
    expect(host).to_have_count(1)
    assert host.get_attribute("data-source") == phrase
    expect(host).to_have_attribute("data-fy-font", font)
    assert host.evaluate("el => FontKku.fontInfo(el).loaded")
    assert host.locator("[part~=jamo]").evaluate_all(
        "els => [...new Set(els.map(el => getComputedStyle(el).color))]"
    ) == ["rgb(196, 30, 40)"]
    assert page.evaluate("""async () => {
      const host = document.querySelector("font-kku");
      const url = getComputedStyle(host).getPropertyValue("--fy-sprite-url").split('"')[1];
      const image = new Image();
      image.src = url;
      await image.decode();
      return url.startsWith("blob:") && image.naturalWidth > 0;
    }""")
    assert not [url for url in requests if not (url == saved.as_uri() or url.startswith(("blob:", "data:")))]
    credits = page.evaluate("document.querySelector('#licenses').content.textContent")
    for file in ("LICENSE", "THIRD_PARTY_NOTICES.md"):
        assert (ROOT_DIR / "lib" / file).read_text().strip() in credits
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")


def test_sheet_recovers_and_discards_outdated_work(page, server_url):
    downloads = []
    page.on("download", lambda event: downloads.append(event.suggested_filename))
    page.goto(urljoin(server_url, "fonts.html?font=pilgi"))
    save = page.locator("[data-picks-save]")
    status = page.locator("[data-picks-progress]")
    page.route("**/device-runtime.local.js", lambda route: route.abort(), times=1)
    save.click()
    expect(status).to_contain_text("담지 못했어요")
    expect(save).to_be_enabled()
    pending = []
    page.route("**/font-sheets/pilgi.js", lambda route: pending.append(route), times=1)
    with page.expect_request("**/font-sheets/pilgi.js"):
        save.click()
    expect(save).to_be_disabled()
    page.fill("[data-picks-text]", "고친 문장")
    pending.pop().continue_()
    expect(status).to_contain_text("바뀌었어요")
    assert not downloads
    with page.expect_download() as received:
        save.click()
    assert "고친 문장" in received.value.path().read_text()
