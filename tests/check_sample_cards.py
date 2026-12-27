"""Exercise the optional local card proof, without the gallery or a network."""
from pathlib import Path
import argparse
import re
import tempfile

from playwright.sync_api import expect, sync_playwright


def check_print(page):
    page.emulate_media(media="print")
    expect(page.locator("#paper")).to_be_visible()
    expect(page.locator(".settings")).to_be_hidden()
    assert page.evaluate("""() => {
      const p = document.querySelector('#paper');
      return [p.offsetWidth, p.offsetHeight, document.querySelector('.measure').offsetWidth];
    }""") == [559, 378, 189]  # 148 × 100 mm와 50 mm 눈금
    if page.context.browser.browser_type.name == "chromium":
        pdf = page.pdf(format="A4", print_background=True, prefer_css_page_size=True)
        assert len(re.findall(rb"/Type\s*/Page\b", pdf)) == 1
        media = re.search(rb"/MediaBox\s*\[0 0 ([\d.]+) ([\d.]+)\]", pdf)
        assert media and abs(float(media[1]) - 595) < 1 and abs(float(media[2]) - 842) < 1


def check(browser, source: Path, target: Path):
    page = browser.new_page(viewport={"width": 320, "height": 720})
    errors = []
    page.on("pageerror", lambda exc: errors.append(str(exc)))
    page.route("http://**/*", lambda route: route.abort())
    page.route("https://**/*", lambda route: route.abort())
    page.on("request", lambda req: errors.append(req.url) if req.url.startswith(("http:", "https:")) else None)
    page.goto(source.as_uri())
    save = page.locator("#save")
    title = page.locator("#title")
    page.locator("#zoom").click()
    for button in page.locator("#types button").all():
        button.click()
        expect(save).to_be_enabled()
        for font in page.locator("#font option").evaluate_all("all => all.map(el => el.value)"):
            page.select_option("#font", font)
            expect(save).to_be_enabled()
            assert page.evaluate("""font => {
              const doc = document.documentElement, title = document.querySelector("#ink font-kku");
              const info = FontKku.fontInfo(title);
              return info.loaded && info.id === font && title.querySelector('[part~="jamo"]')
                && doc.scrollWidth <= doc.clientWidth
                && parseFloat(getComputedStyle(document.querySelector('#detail font-kku')).fontSize) >= 144;
            }""", font), font
    page.locator("#zoom").click()
    title.fill("다른카드비밀")
    # Calculate the fit on a desktop, then compare to a copy opened on a phone.
    page.set_viewport_size({"width": 1280, "height": 840})
    page.locator('#types [value="garden"]').click()
    title.dispatch_event("compositionstart")
    title.evaluate("el => { el.value = '각'.repeat(8); el.dispatchEvent(new InputEvent('input')); }")
    expect(save).to_be_disabled()
    title.dispatch_event("compositionend")
    expect(save).to_be_enabled()
    expect(page.locator("#limit-title")).to_have_text("8 / 8자")
    title.fill("각" * 9)
    expect(save).to_be_disabled()
    expect(title).to_have_value("각" * 9)
    title.fill("각 $& 봄")
    page.fill("#line", "해 </script> $1 & 봄")
    page.select_option("#font", "nyang")
    page.locator("#shuffle").click()
    expect(save).to_be_enabled()
    page.set_viewport_size({"width": 320, "height": 720})

    def positions():
        return page.evaluate("""() => {
          const paper = document.querySelector('#paper').getBoundingClientRect();
          return [...document.querySelectorAll('#ink [part~="jamo"], #caption')].map(n => {
            const r = n.getBoundingClientRect();
            return [r.x - paper.x, r.y - paper.y, r.width, r.height].map(x => Math.round(x * 100));
          });
        }""")

    original = positions()
    assert len(original) >= 7
    copies = []
    for n in range(2):
        with page.expect_download() as download:
            save.click()
        new = target / f"copy-{n}.html"
        download.value.save_as(new)
        copies.append(new.read_bytes())
        assert "다른카드비밀" not in copies[-1].decode()
        page.goto(new.as_uri())
        expect(save).to_be_enabled()
        expect(title).to_have_value("각 $& 봄")
        expect(page.locator("#line")).to_have_value("해 </script> $1 & 봄")
        expect(page.locator("#seed")).to_have_text("씨앗 1")
        expect(page.locator("#font")).to_have_value("nyang")
        assert positions() == original
    assert copies[0] == copies[1]
    check_print(page)
    assert not errors, errors
    page.close()


if __name__ == "__main__":
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("file", type=Path)
    args = cli.parse_args()
    with tempfile.TemporaryDirectory() as out, sync_playwright() as pw:
        for engine in (pw.chromium, pw.firefox, pw.webkit):
            with engine.launch() as browser:
                check(browser, args.file.resolve(strict=True), Path(out))
                print(engine.name, "OK")
