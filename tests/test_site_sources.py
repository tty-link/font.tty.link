"""소개에서 고른 그림과 섞는 규칙이 맞는 편집기까지 이어지는지 본다."""

from urllib.parse import urljoin

from playwright.sync_api import expect

from playwright_smoke import ROOT_DIR, studio_content
from test_site_preserve import engine_page
from test_site_reusable import fits, intercept_package


def test_new_designs_follow_the_loaded_layout(engine_page, server_url):
    """새 디자인이 현재 읽은 개정 번호로 등록되고, 복사한 HTML에서도 다시 그려지는지 본다."""
    page = engine_page

    def inspect(host, name):
        host.scroll_into_view_if_needed()
        host.locator("svg").first.wait_for(state="attached")
        actual = host.evaluate("""h => {
          const {design, layout} = FontKku.fontInfo(h);
          const current = FontKku.layoutProfiles["sebul-cases-v1"].revision;
          return {design, current, layout, source:h.dataset.source};
        }""")
        assert actual["design"] == name and actual["source"]
        layout = actual["layout"]
        assert layout["profile"] == "sebul-cases-v1" and layout["revision"] == actual["current"]
        assert not layout.get("requested")
        return actual["source"]

    for path, selector, name, code in [
        ("docs", "[data-design-demo]", "hand", "#c-design"),
        ("mix", "#mix-preview font-kku", "my-mix", "#cr-snippet"),
    ]:
        page.goto(urljoin(server_url, path + ".html"))
        if path == "docs":
            labels = page.locator("#design [data-layout-revision]")
            expect(labels).to_have_count(3)
            assert labels.evaluate_all("""labels => labels.every(el =>
                el.textContent === FontKku.layoutProfiles[el.dataset.layoutRevision].revision)""")
        else:
            page.locator("#cr-code summary").click()
        expect(page.locator(code)).to_contain_text("FontKku.registerDesign(")
        source = page.locator(code).text_content()
        assert "FontKku.layoutProfiles[" in source
        original = inspect(page.locator(selector), name)
        with page.context.browser.new_page() as outside:
            requests = intercept_package(outside)
            outside.set_content(source)
            assert outside.evaluate("document.compatMode") == "CSS1Compat"
            assert outside.evaluate("document.documentElement.lang") == "ko"
            assert inspect(outside.locator("font-kku"), name) == original
            assert "font-kku.js" in requests


def test_mixed_sources_keep_request_after_fallback(engine_page, server_url):
    page = engine_page
    address = "lib/studio/mixed-example.html"
    page.goto(urljoin(server_url, "about.html#mixed-sources"))
    link = page.locator("#mixed-sources a").first
    expect(link).to_be_visible()
    expect(link).to_have_attribute("href", address)
    fits(page)
    link.press("Enter")
    row = page.locator('[data-example-rows] tr[data-jamo="ㅓ"]')
    expect(row).to_have_attribute("data-requested", "ink")
    expect(row).to_have_attribute("data-resolved", "lines")
    expect(row).to_have_attribute("data-fallback", "true")
    for fallback in ("false", "true"):
        page.locator("[data-example-toggle-eo]").press("Enter")
        expect(row).to_have_attribute("data-fallback", fallback)
        expect(row).to_have_attribute("data-resolved", "ink" if fallback == "false" else "lines")
        page.locator("[data-example-roundtrip]").click()
        expect(page.locator("[data-example-roundtrip-status]")).to_contain_text("왕복 확인 통과")
    assert page.locator("[data-example-export]").get_attribute("data-export-code")
    for source in ("mix.html", "docs.html#mixed-sources"):
        page.goto(urljoin(server_url, source))
        assert page.locator(f'a[href="{address}"]').count() == 1


def test_ai_answer_edits_reach_studio(engine_page, server_url):
    page = engine_page
    page.goto(urljoin(server_url, "about.html#ai-answers"))
    cards = page.locator("[data-answer]")
    expect(cards).to_have_count(6)
    for card in cards.all():
        target = "./ai-font.html?answer=" + card.get_attribute("data-answer")
        expect(card.locator("a")).to_have_attribute("href", target)
    page.click('[data-ai-preset="1"]')
    edit = page.locator("[data-answer-edit]")
    expect(edit).to_have_attribute("href", "./ai-font.html?answer=claude-brush-1")
    fits(page)
    edit.press("Enter")
    expect(page.locator("#ai-samples")).to_have_value("claude-brush-1")
    expect(page.locator("#ai-stroke")).to_have_value("9")
    expect(page.locator("#ai-cells button")).to_have_count(8)
    page.fill("#cr-text", "붓펜으로 쓴 마음")
    page.locator("#ai-right").click()
    edited = page.locator("#ai-path").input_value().splitlines()
    page.locator("#ai-stroke").fill("8")
    page.locator("#ai-studio").click()
    page.wait_for_url(urljoin(server_url, "font-studio.html#draw"))
    studio = studio_content(page)
    studio.wait_for_function("() => Object.keys(FontStudio.draw?.doc()?.cells || {}).length === 8")
    expect(studio.locator("[data-studio-text]")).to_have_value("붓펜으로 쓴 마음")
    drawing = studio.evaluate("FontStudio.draw.doc()")
    cell = drawing["cells"]["ㅁ"]
    assert [path for part in cell["parts"] for path in part["shapes"]] == edited
    if (ROOT_DIR / "lib/studio/font-studio-use.js").is_file():
        assert drawing["options"]["stroke"] == 8
    assert page.evaluate("localStorage.getItem('font-kku:studio-handoff')") is None


def test_unknown_ai_answer_does_not_create_an_import(page, server_url):
    page.goto(urljoin(server_url, "ai-font.html?answer=absent"))
    expect(page.locator("#ai-samples")).to_have_value("claude-marker-1")
    expect(page.locator("#cr-feedback")).to_contain_text("찾을 수 없어")
    expect(page.locator("#ai-answer")).to_have_value("")
    expect(page.locator("#ai-use")).to_be_hidden()


def test_studio_links_open_sheet_and_pass_mode(page, server_url):
    link = "./font-studio.html?font=sprite-example&page=sheet"
    for source in ("docs.html", "fonts.html", "sprite-demo.html"):
        page.goto(urljoin(server_url, source))
        assert page.locator(f'a[href="{link}"]').count()
    page.goto(urljoin(server_url, link + "&mode=precise"))
    frame = studio_content(page)
    expect(frame.locator("[data-studio]")).to_have_attribute("data-page", "sheet")
    expect(frame.locator("[data-studio]")).to_have_attribute("data-studio-mode", "precise")


def test_remix_reuses_the_landing_pen_in_preview_and_download(engine_page, server_url, tmp_path):
    page = engine_page
    page.goto(urljoin(server_url, "about.html#maker-draw"))
    page.locator("[data-maker-width]").fill("0.065")
    page.click("[data-maker-cap=butt]")
    page.goto(urljoin(server_url, "remix.html#remix=postmark"))
    page.check("[data-remix-draft] input")
    preview = page.frame_locator("[data-remix-preview]")
    expect(page.locator("[data-remix-about]")).to_contain_text("반듯한 끝")
    expect(preview.locator(".mark [part=vector]").first).to_have_css("stroke-linecap", "butt")
    page.check("[data-remix-keep]")
    preview.locator("#stamp-word").fill("봄 소식")
    with page.expect_download() as saving:
        page.click("[data-remix-download]")
    out = tmp_path / "postmark.html"
    saving.value.save_as(out)
    # 다른 탭에서 예전 초안으로 바꿔도 ‘함께 저장’으로 고친 문구는 그대로다.
    page.evaluate("""() => {
      const key = "font-kku:landing-draft";
      const draft = JSON.parse(localStorage.getItem(key));
      delete draft.cap;
      const other = document.createElement("iframe");
      other.hidden = true;
      document.body.append(other);
      other.contentWindow.localStorage.setItem(key, JSON.stringify(draft));
      other.remove();
    }""")
    expect(page.locator("[data-remix-about]")).to_contain_text("둥근 끝")
    expect(preview.locator(".mark [part=vector]").first).to_have_css("stroke-linecap", "round")
    expect(preview.locator("#stamp-word")).to_have_value("봄 소식")
    intercept_package(page)
    page.goto(out.as_uri())
    expect(page.locator("#stamp-word")).to_have_value("봄 소식")
    expect(page.locator(".mark")).to_have_count(2)
    for mark in page.locator(".mark").all():
        expect(mark).to_have_attribute("data-source", "봄 소식")
        assert mark.evaluate("h=>getComputedStyle(h).getPropertyValue('--fy-element-width').trim()") == "0.065em"
        expect(mark.locator("[part=vector]").first).to_have_css("stroke-linecap", "butt")
        expect(mark.locator("[part=vector]").first).to_have_css("stroke-linejoin", "miter")


def test_drawn_composition_paints_the_selected_group(engine_page, server_url, tmp_path):
    page = engine_page
    page.goto(urljoin(server_url, "about.html#drawn-composition"))
    panel = page.locator("#drawn-composition")
    expect(panel.locator("figure")).to_have_count(3)
    fits(page)

    def check_rows(where, selected, colors, source, width):
        rows = page.locator(where + " figure font-kku")
        expect(rows.last).to_have_attribute("data-fy-face", "svg")
        state = rows.evaluate_all("""hosts => hosts.map(host => {
          const used = FontKku.traceOf(host).nodes.every(node => node.requests.every(req =>
            req.source === host.getAttribute("jamo-set") && !["primitive","none"].includes(req.result)));
          const colored = Array.from(host.querySelectorAll('[part~="jamo"]'))
            .filter(jamo => getComputedStyle(jamo).color === "rgb(180, 35, 50)").map(jamo => jamo.dataset.jamo);
          return [host.dataset.fyComposition,host.dataset.fyCompositionStatus || "",host.getAttribute("jamo-set"),
            used,getComputedStyle(host).getPropertyValue("--fy-element-width").trim(),
            host.closest("figure").querySelector("b").textContent,colored];
        })""")
        assert state == [[mode, "", source, True, width, label, [value]]
                         for mode, label, value in zip(("syllable", "whole", "jamo"), selected, colors)]

    check_rows("#drawn-composition", "호ㅘㅗ", "호ᅪᅩ", "claude-marker-1", "0.075em")
    panel.evaluate("node => window.hwaGlyphs = [...node.querySelectorAll('figure font-kku')]")
    panel.locator("[value='ㅗ']").press("ArrowRight")
    check_rows("#drawn-composition", "ㅏㅘㅏ", "ᅡᅪᅡ", "claude-marker-1", "0.075em")
    assert page.evaluate("hwaGlyphs.length === 3 && hwaGlyphs.every(host => host.isConnected)")
    panel.locator("[value='ㅎ']").check()
    check_rows("#drawn-composition", "호ㅎㅎ", "호ᄒᄒ", "claude-marker-1", "0.075em")
    page.click('[data-maker-set="claude-pen-1"]')
    page.click('[data-maker-cap="butt"]')
    page.fill("#maker-line", "비교표에서 빼는 글")
    check_rows("#drawn-composition", "호ㅎㅎ", "호ᄒᄒ", "claude-pen-1", "0.05em")
    expect(panel.locator("[part=vector]").first).to_have_css("stroke-linecap", "butt")
    with page.expect_download() as download:
        panel.locator("[data-hwa-save]").click()
    html = tmp_path / "hwa.html"
    download.value.save_as(html)
    assert "비교표에서 빼는 글" not in html.read_text()
    page.click('[data-maker-cell="ㅇ"]')
    page.click("[data-maker-clear]")
    expect(panel.locator("figure")).to_have_count(0)
    expect(panel.locator("[data-hwa-reading]")).to_contain_text("ㅇ")
    expect(panel.locator("[data-hwa-save]")).to_be_hidden()

    files = intercept_package(page)
    page.goto(html.as_uri())
    check_rows("body", "호ㅎㅎ", "호ᄒᄒ", "my-font", "0.05em")
    assert "font-kku.js" in files
    expect(page.locator("[part=vector]").first).to_have_css("stroke-linecap", "butt")
    expect(page.locator("[value='ㅎ']")).to_be_checked()
    page.locator("[value='ㅎ']").press("ArrowRight")
    check_rows("body", "호ㅘㅗ", "호ᅪᅩ", "my-font", "0.05em")
    expect(page.get_by_role("status")).to_contain_text("ㅗ만 칠하려면")
    page.locator("[value='ㅏ']").check()
    check_rows("body", "ㅏㅘㅏ", "ᅡᅪᅡ", "my-font", "0.05em")
    fits(page)
