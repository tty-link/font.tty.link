"""페이지가 늦게 오거나 다른 곳을 바로 열어도 미리보기와 주소를 지킨다."""

from io import BytesIO
from urllib.parse import urljoin

import pytest
from PIL import Image
from playwright.sync_api import expect

from playwright_smoke import ROOT_DIR
from test_site_preserve import engine_page


def test_tester_prepares_sheets_for_print_without_switching_the_comparison(engine_page, server_url):
    page = engine_page
    requests = []
    page.on("request", lambda req: requests.append(req.url))
    page.goto(urljoin(server_url, "fonts.html"))
    button = page.locator("[data-print-prepare]")
    status = page.locator("[data-print-progress]")
    chalk = page.locator("#chalk .k-fontrow-stage")
    rows = page.locator("[data-font-row] .k-fontrow-stage font-kku")
    expect(rows.last).to_have_attribute("data-fy-upgraded", "true")
    row_count = page.locator("[data-fontgroups] .k-fontrow").count()
    actions = page.locator("[data-fontgroups] .k-fontrow-actions:visible")
    notes = page.locator("[data-fontgroups] .k-fontrow-meta > :is(h3, p, .k-fontrow-tags):visible")
    before = notes.all_text_contents()
    assert len(before) == row_count * 3
    expect(actions).to_have_count(row_count)
    assert not any(url.endswith("/chalk.svg") for url in requests)
    expect(page.locator("[data-print-sheets] img")).to_have_count(0)
    page.evaluate("dispatchEvent(new Event('beforeprint'))")
    page.emulate_media(media="print")
    expect(page.locator("[data-print-note]")).to_contain_text("원문")
    expect(chalk).to_have_attribute("data-print-missing", "다람쥐 헌 쳇바퀴")
    expect(chalk.locator("font-kku")).to_be_hidden()
    expect(actions).to_have_count(0)
    assert notes.all_text_contents() == before
    expect(page.locator("[data-picks-preset=all]")).to_be_visible()
    page.emulate_media(media="screen")
    page.evaluate("dispatchEvent(new Event('afterprint'))")
    expect(page.locator("[data-print-missing]")).to_have_count(0)
    expect(chalk.locator("font-kku")).to_be_visible()
    expect(actions).to_have_count(row_count)

    page.locator("[data-picks-text]").fill("위에서 고른 문장")
    page.locator("[data-tester] [name=text]").fill("시험대에 쓴 문장")
    pick = page.locator(".fp-sheet.is-picked").get_attribute("data-pick-id")
    button.press("Enter")
    assert rows.evaluate_all("hs => hs.map(h => h.getAttribute('font')).sort()") == page.evaluate(
        "Object.keys(FontKkuThemes.fonts).sort()"
    )
    expect(status).to_contain_text(f"시험대 글꼴 {rows.count()}종을 준비했어요", timeout=30000)
    expect(page.locator(".fp-sheet.is-picked")).to_have_attribute("data-pick-id", pick)
    expect(page.locator("[data-picks-text]")).to_have_value("위에서 고른 문장")
    expect(page.locator("[data-tester] [name=text]")).to_have_value("시험대에 쓴 문장")
    assert rows.evaluate_all("hs => hs.every(h => FontKku.fontInfo(h)?.loaded)")
    sheets = page.locator("[data-print-sheets] img")
    count = rows.evaluate_all("hs => hs.filter(h => FontKku.fontInfo(h)?.material === 'sprite').length")
    assert sheets.count() == count > 0
    assert sheets.evaluate_all("imgs => imgs.every(i => i.complete && i.naturalWidth && i.naturalHeight)")
    assert any(url.endswith("/chalk.svg") for url in requests)
    page.evaluate("""() => {
      const field = document.querySelector('[data-tester] [name=text]');
      field.value = '인쇄 직전';
      field.dispatchEvent(new Event('input'));
      dispatchEvent(new Event('beforeprint'));
    }""")
    assert rows.evaluate_all("hs => hs.every(h => h.dataset.source === '인쇄 직전')")
    expect(page.locator("[data-print-note]")).to_be_empty()
    expect(page.locator("[data-print-missing]")).to_have_count(0)
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    page.emulate_media(media="print")
    expect(chalk).to_have_css("print-color-adjust", "exact")


def test_tester_print_wraps_an_unbroken_sentence_at_maximum_size(engine_page, server_url):
    page = engine_page
    page.set_viewport_size({"width": 794, "height": 1123})
    page.goto(urljoin(server_url, "fonts.html?font=pixel"))
    expect(page.locator("#pixel .k-fontrow-stage font-kku")).to_have_attribute("data-fy-material", "sprite")
    page.locator("[data-tester] input[name=text]").fill("한글" * 20)
    page.locator("[data-tester] input[name=size]").press("End")
    page.evaluate("dispatchEvent(new Event('beforeprint'))")
    page.emulate_media(media="print")
    for selector in ("#sebeolsik", "#pixel"):
        host = page.locator(selector + " .k-fontrow-stage font-kku")
        expect(host).to_have_attribute("size", "112")
        assert host.evaluate("""el => {
          const stage = el.parentElement.getBoundingClientRect();
          const glyphs = [...el.querySelectorAll('[part="glyph"]')].map(g => g.getBoundingClientRect());
          return glyphs.length === 40 && glyphs[0].top < glyphs[39].top && glyphs.every(g =>
            g.left >= stage.left && g.right <= stage.right && g.top >= stage.top && g.bottom <= stage.bottom);
        }"""), selector


def test_tester_print_uses_the_same_sheet_for_local_folders_with_quotes_and_parentheses(engine_page, tmp_path):
    page = engine_page
    folder = tmp_path / "견본 (오늘) Kim's"
    folder.symlink_to(ROOT_DIR, target_is_directory=True)
    # 인용부호와 괄호를 그대로 둔 주소에서 실제 이미지·배경·마스크가 같은 그림을 가리켜야 한다.
    url = (folder / "fonts.html").as_uri().replace("%27", "'").replace("%28", "(").replace("%29", ")")
    page.goto(url)
    page.locator("[data-print-prepare]").click()
    expect(page.locator("[data-print-progress]")).to_contain_text("브라우저에서 인쇄하세요", timeout=30000)
    assert page.locator("[data-print-sheets] img").evaluate_all("""images => {
      const base = new URL("lib/profiles/", location.href).href;
      return images.length > 0 && images.every(i => i.complete && i.naturalWidth && i.src.startsWith(base)
        && i.style.backgroundImage.includes(i.src) && i.style.backgroundImage === i.style.maskImage);
    }""")


def test_tester_print_warns_before_sheet_check_even_after_showing_all_fonts(page, server_url):
    page.goto(urljoin(server_url, "fonts.html"))
    page.click("[data-picks-preset=all]")
    page.wait_for_function("""() => [...document.querySelectorAll('[data-font-row] .k-fontrow-stage font-kku')]
      .every(h => FontKku.fontInfo(h)?.loaded)""", timeout=30000)
    page.evaluate("dispatchEvent(new Event('beforeprint'))")
    expect(page.locator("[data-print-missing]")).to_have_count(0)
    expect(page.locator("[data-print-note]")).to_contain_text("그림 확인 전")


def test_tester_print_while_loading_reports_missing_rows_and_reuses_decoded_sheets(page, server_url):
    page.goto(urljoin(server_url, "fonts.html"))
    held = []
    url = "**/profiles/chalk.css"
    page.route(url, lambda route: held.append(route), times=1)
    with page.expect_request(url):
        page.evaluate("""() => {
          const button = document.querySelector('[data-print-prepare]');
          button.click();
          button.click();
        }""")
    button = page.locator("[data-print-prepare]")
    expect(button).to_have_attribute("aria-disabled", "true")
    page.evaluate("dispatchEvent(new Event('beforeprint'))")
    expect(page.locator("#chalk .k-fontrow-stage")).to_have_attribute("data-print-missing", "다람쥐 헌 쳇바퀴")
    expect(page.locator("[data-print-note]")).to_contain_text("원문")
    page.evaluate("dispatchEvent(new Event('afterprint'))")
    assert len(held) == 1
    held[0].continue_()
    expect(page.locator("[data-print-progress]")).to_contain_text("브라우저에서 인쇄하세요", timeout=30000)
    original = page.evaluate_handle("[...document.querySelectorAll('[data-print-sheets] img')]")
    button.click()
    expect(page.locator("[data-print-progress]")).to_contain_text("브라우저에서 인쇄하세요", timeout=30000)
    assert original.evaluate("images => images.length > 0 && images.every(image => image.isConnected)")


@pytest.mark.parametrize("suffix", ["css", "svg"])
def test_tester_print_retries_missing_stylesheet_or_damaged_image(page, server_url, suffix):
    page.goto(urljoin(server_url, "fonts.html"))
    button = page.locator("[data-print-prepare]")
    status = page.locator("[data-print-progress]")
    url = "**/profiles/chalk." + suffix
    if suffix == "css":
        page.route(url, lambda route: route.abort())
    else:
        page.route(url, lambda route: route.fulfill(content_type="image/svg+xml", body="broken"))
    button.click()
    expect(status).to_contain_text("준비하지 못한 글꼴", timeout=30000)
    expect(status).to_contain_text("분필")
    page.evaluate("dispatchEvent(new Event('beforeprint'))")
    expect(page.locator("#chalk .k-fontrow-stage")).to_have_attribute("data-print-missing", "다람쥐 헌 쳇바퀴")
    expect(page.locator("[data-print-note]")).to_contain_text("다시 인쇄")
    page.evaluate("dispatchEvent(new Event('afterprint'))")
    page.unroute(url)
    button.click()
    expect(status).to_contain_text("브라우저에서 인쇄하세요", timeout=30000)
    page.evaluate("dispatchEvent(new Event('beforeprint'))")
    expect(page.locator("[data-print-missing]")).to_have_count(0)
    expect(page.locator("[data-print-note]")).to_be_empty()


def test_customizer_restores_pending_composition(engine_page, server_url):
    page = engine_page
    page.goto(urljoin(server_url, "fonts.html#compose=font=sebul&text=old"))
    host = page.locator("[data-compose-host]")
    expect(host).to_have_attribute("data-source", "old")
    for edit in ("font", "sentence", "both"):
        # 모두 같은 이벤트 안에서 실행해 지연 시간을 기다리기 전에 창을 연다.
        target = page.evaluate("""edit => {
          function input(selector, text) {
            const field = document.querySelector(selector);
            field.value = text;
            field.dispatchEvent(new Event("input", {bubbles:true}));
          }
          if (edit === "font") document.querySelector('[data-compose] [name=font][value=gothic]').click();
          else input("[data-compose-text]", edit === "both" ? "새 조합" : "고친 글");
          if (edit === "both") input("[data-theme-text]", "갤러리 견본");
          const result = {hash: "#compose=" + FontKkuThemesPage.encode(), text: FontKkuThemesPage.state().text};
          FontKkuCustomizer.open("sebul");
          return result;
        }""", edit)
        expect(host).to_have_attribute("data-source", target["text"])
        page.wait_for_function("location.hash.startsWith('#kku=')")
        page.click("[data-kku-close]")
        page.wait_for_function("hash => location.hash === hash", arg=target["hash"])
    page.reload()
    expect(host).to_have_attribute("data-source", "새 조합")
    expect(host).to_have_attribute("font", "gothic")
    # 조합 주소를 쓰기 직전에 직접 다른 절로 가는 경우도 따로 확인한다.
    page.evaluate("""() => {
      FontKkuThemesPage.setState({font:"pilgi", text:"다음 문장"});
      location.hash = "#layout";
    }""")
    expect(host).to_have_attribute("data-source", "다음 문장")
    page.evaluate("FontKkuCustomizer.open('sebul')")
    page.wait_for_function("location.hash.startsWith('#kku=')")
    page.click("[data-kku-close]")
    page.wait_for_function("location.hash === '#layout'")


def test_tester_uses_one_final_sentence_per_row_before_print(engine_page, server_url):
    page = engine_page
    page.goto(urljoin(server_url, "fonts.html"))
    page.locator("[data-tester]").scroll_into_view_if_needed()
    expect(page.locator(".k-fontrow-stage font-kku").last).to_have_attribute("data-fy-upgraded", "true")
    rows = page.evaluate("""() => {
      const text = document.querySelector("[data-tester] [name=text]");
      const hosts = Array.from(document.querySelectorAll(".k-fontrow-stage font-kku"));
      const updates = hosts.map(() => []);
      function track(event) {
        const index = hosts.indexOf(event.target);
        if (index >= 0) updates[index].push(event.target.dataset.source);
      }
      document.addEventListener("font-kku:render", track);
      function input(value, isComposing = false) {
        text.value = value;
        text.dispatchEvent(new InputEvent("input", {bubbles:true, isComposing}));
      }
      input("첫 문장");
      input("고치는 중");
      text.dispatchEvent(new CompositionEvent("compositionstart"));
      input("마지막 ㄱ", true);
      text.value = "마지막 글";
      text.dispatchEvent(new CompositionEvent("compositionend"));
      input(text.value);
      const before = updates.flat().length;
      // 화면 밖으로 키보드로 건너뛰는 행은 다음 프레임을 기다리지 않는다.
      const last = hosts.at(-1).closest(".k-fontrow");
      last.querySelector("button").focus({preventScroll:true});
      const focused = hosts.at(-1).dataset.source;
      window.dispatchEvent(new Event("beforeprint"));
      document.removeEventListener("font-kku:render", track);
      return {before, focused, count:hosts.length, updates};
    }""")
    assert rows["count"] > 10
    assert rows["before"] == 0 and rows["focused"] == "마지막 글"
    assert rows["updates"] == [["마지막 글"]] * rows["count"]


def test_tester_copies_latest_and_eventually_updates_every_row(engine_page, server_url):
    page = engine_page
    page.goto(urljoin(server_url, "fonts.html"))
    copied = page.evaluate("""() => {
      let copy;
      Object.defineProperty(navigator, "clipboard", {value:{writeText:async value=>{copy=value}}});
      const tester = document.querySelector("[data-tester]").elements;
      for (const [text,size] of [["이전",52],["지금",88]]) {
        tester.text.value = text;
        tester.text.dispatchEvent(new Event("input"));
        tester.size.value = size;
        tester.size.dispatchEvent(new Event("input"));
      }
      const button = document.querySelector("[data-copy-set='claude-pen-1']");
      button.click();
      const host = button.closest(".k-fontrow").querySelector("font-kku");
      return [copy, host.dataset.source, host.getAttribute("size"),tester.sizeOut.value];
    }""")
    assert "지금</font-kku>" in copied[0] and "이전" not in copied[0]
    assert 'size="88"' in copied[0]
    assert copied[1:] == ["지금", "88", "88px"]
    page.wait_for_function("""() => [...document.querySelectorAll('.k-fontrow-stage font-kku')]
      .every(host => host.dataset.source === '지금' && host.getAttribute('size') === '88')""")


def test_tester_empty_input_copies_what_the_row_shows(engine_page, server_url):
    page = engine_page
    page.goto(urljoin(server_url, "fonts.html"))
    rows = page.evaluate("""() => {
      let copied;
      Object.defineProperty(navigator, "clipboard", {value:{writeText:async text => { copied=text; }}});
      const tester = document.querySelector("[data-tester]").elements;
      tester.text.value = "   ";
      tester.text.dispatchEvent(new Event("input"));
      tester.size.value = "84";
      tester.size.dispatchEvent(new Event("input"));
      return ["[data-copy-font='']", "[data-copy-font=chalk]", "[data-copy-set=claude-pen-1]"].map(selector => {
        const button = document.querySelector(selector);
        button.click();
        const host = button.closest(".k-fontrow").querySelector("font-kku");
        const sample = new DOMParser().parseFromString(copied, "text/html").querySelector("font-kku");
        return [host.dataset.source, sample.textContent, host.getAttribute("size"), sample.getAttribute("size")];
      });
    }""")
    assert rows == [["다람쥐 헌 쳇바퀴", "다람쥐 헌 쳇바퀴", "84", "84"]] * 3


def test_tester_download_uses_the_sentence_at_click(engine_page, server_url):
    page = engine_page
    page.goto(urljoin(server_url, "fonts.html"))
    held = []
    page.route("**/lib/font-kku-export.js", lambda route: held.append(route), times=1)
    # 클릭은 화면 밖 그림을 기다리지 않는다. 모듈을 받는 사이에 또 입력해도 요청한 세 글자를 담는다.
    with page.expect_download() as received:
        with page.expect_request("**/lib/font-kku-export.js"):
            state = page.evaluate("""() => {
              const row = document.querySelector("[data-font-row=chalk]");
              const field = document.querySelector("[data-tester] [name=text]");
              for (const value of ["어제", "새별밤"]) {
                field.value = value;
                field.dispatchEvent(new Event("input"));
              }
              row.querySelector("[data-file-range]").value = "sample";
              row.querySelector("[data-download-font]").click();
              return [row.querySelector("font-kku").dataset.source, !!document.querySelector(".fl-pending-source")];
            }""")
        try:
            assert state == ["새별밤", True]
            page.fill("[data-tester] [name=text]", "봄")
        finally:
            held[0].continue_()
    assert received.value.suggested_filename == "fontkku-chalk-sample.ttf"
    assert received.value.path().read_bytes()[:4] == b"\x00\x01\x00\x00"
    expect(page.locator("[data-download-font=chalk]")).to_have_attribute("data-exported", "3")
    expect(page.locator("[data-font-row=chalk] font-kku")).to_have_attribute("data-source", "봄")


def test_tester_uses_all_rows_without_intersection_observer(page, server_url):
    page.add_init_script("delete window.IntersectionObserver")
    page.goto(urljoin(server_url, "fonts.html"))
    assert page.evaluate("""() => {
      const field = document.querySelector("[data-tester] [name=text]");
      field.value = "모두 그리기";
      field.dispatchEvent(new Event("input", {bubbles:true}));
      const hosts = [...document.querySelectorAll(".k-fontrow-stage font-kku")];
      return hosts.length > 10 && hosts.every(h => h.dataset.source === field.value);
    }""")


def test_tester_reads_pending_text_and_paints_last_visible_row_first(engine_page, server_url):
    page = engine_page
    page.goto(urljoin(server_url, "fonts.html"))
    stages = page.locator(".k-fontrow-stage")
    stages.last.scroll_into_view_if_needed()
    page.evaluate("() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))")
    # 바로 다음 프레임을 잠깐 붙들어, 화면 밖의 이전 그림이 남아 있을 때 낭독할 문장을 살핀다.
    page.evaluate("""() => {
      const field = document.querySelector("[data-tester] [name=text]");
      const schedule = window.requestAnimationFrame;
      window.requestAnimationFrame = fn => { window.paintTester = fn; return 0; };
      try {
        for (const value of ["여름 소식", "가을 소식"]) {
          field.value = value;
          field.dispatchEvent(new Event("input"));
        }
      } finally {
        window.requestAnimationFrame = schedule;
      }
    }""")
    first = stages.first.locator("font-kku")
    expect(first).not_to_have_attribute("data-source", "가을 소식")
    snapshot = stages.first.aria_snapshot()
    assert "여름 소식" not in snapshot and snapshot.count("가을 소식") == 1
    assert first.get_attribute("data-source") not in snapshot
    assert page.evaluate("""() => {
      window.paintTester();
      const hosts = [...document.querySelectorAll(".k-fontrow-stage font-kku")];
      return hosts.at(-1).dataset.source === "가을 소식" && hosts[12].dataset.source !== "가을 소식";
    }""")
    page.evaluate("window.dispatchEvent(new Event('beforeprint'))")
    expect(stages.locator("font-kku[aria-hidden=true]")).to_have_count(0)
    assert stages.first.aria_snapshot().count("가을 소식") == 1


def test_remix_reserves_the_preview_before_the_catalog(engine_page, server_url):
    page = engine_page
    page.add_init_script("""{
      const get = window.fetch;
      const pending = new Promise(resolve => { window.releaseCatalog = resolve; });
      window.fetch = async (...args) => {
        if (String(args[0]).endsWith("/examples/index.json")) await pending;
        return get(...args);
      };
    }""")
    url = urljoin(server_url, "remix.html")
    frame = page.locator("[data-remix-frame]")
    for width, mode in ((1280, "phone"), (360, "narrow")):
        page.set_viewport_size({"width": width, "height": 800})
        page.goto(url + "#remix=wedding-invitation")
        expect(page.locator("[data-remix-wait]")).to_be_visible()
        height = frame.bounding_box()["height"]
        page.evaluate("releaseCatalog()")
        expect(frame).to_have_attribute("data-loaded", "true")
        expect(frame).to_have_attribute("data-mode", mode)
        assert abs(height - frame.bounding_box()["height"]) <= 1
        page.select_option("[data-remix-template]", "moon-cinema.html")
        expect(frame).to_have_attribute("data-loaded", "true")
        expect(frame).to_have_attribute("data-mode", "desk" if width > 360 else mode)
        assert abs(height - frame.bounding_box()["height"]) <= 1
        page.goto("about:blank")


def test_card_texture_stems_webkit(webkit, server_url):
    """같은 40px 글자를 실제 미리보기 틀 안에 두고 ㅓ의 세로 잉크를 잰다."""
    with webkit.new_page(viewport={"width": 1100, "height": 750}, device_scale_factor=1) as page:
        html = """<!doctype html><html lang="ko"><meta charset="utf-8">
          <style>[part~=jamo]:not([part~=jungseong]) { visibility:hidden!important }
            body { margin: 0 } div { padding:30px 42px; line-height:1; background:white }
          </style><script src="../lib/font-kku.js" data-fonts="chalk crayon dojang"></script>
          <div style="background:#24392f"><font-kku font="chalk" size="40">어</font-kku></div>
          <div><font-kku font="crayon" size="40">어</font-kku></div>
          <div><font-kku font="dojang" size="40">어</font-kku></div></html>"""
        page.route("**/examples/bakery-board.html", lambda r: r.fulfill(body=html, content_type="text/html"))
        page.goto(urljoin(server_url, "showcase.html#case-bakery-board"))
        page.locator("[data-showcase-search]").fill("bakery-board.html")
        card = page.locator("#case-bakery-board")
        card.scroll_into_view_if_needed()
        frame = card.locator("iframe")
        expect(frame).to_have_class("is-ready")
        inside = frame.element_handle().content_frame()
        expect(inside.locator("[part~=glyph]")).to_have_count(3)
        inside.evaluate("""async () => {
          await Promise.all(["chalk","crayon","dojang"].map(name => {
            const image = new Image();
            image.src = "../lib/profiles/" + name + ".svg";
            return image.decode();
          }));
          await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
        }""")
        shot = Image.open(BytesIO(page.screenshot())).convert("RGB")
        for i, bg in enumerate(((36, 57, 47), (255, 255, 255), (255, 255, 255))):
            rect = inside.locator("[part~=glyph]").nth(i).bounding_box()
            top, left = int(rect["y"]), int(rect["x"])
            bottom, right = round(rect["y"] + rect["height"]), round(rect["x"] + rect["width"])
            assert 0 <= left < right <= shot.width and 0 <= top < bottom <= shot.height
            def ink(x, y):
                return max(abs(a - b) for a, b in zip(shot.getpixel((x, y)), bg)) > 24
            longest = max(sum(ink(x, y) for y in range(top, bottom)) for x in range(left, right))
            assert longest / (bottom - top) >= .4, (i, longest, rect)


def test_web_samples_stay_inside_the_preview_after_resize(engine_page, server_url):
    """한 열에서 여러 열로 바뀌면 글이 새 너비에 맞춰 다시 꺾인 만큼 바탕도 늘어나야 한다."""
    page = engine_page
    phrase = "뛴값" * 20
    cases = (
        ("about.html", "[data-web-host], [data-answer-host], [data-answer-host-2]", [390, 768, 1280, 960, 1024]),
        ("fonts.html", "[data-layout-sample]", [390, 768, 380, 1500]),
    )
    for path, selector, widths in cases:
        page.goto(urljoin(server_url, path))
        hosts = page.locator(selector)
        if path == "about.html":
            page.fill("#maker-line", phrase)
            expect(page.locator("[data-web-host]")).to_have_attribute("data-source", phrase)
            expect(page.locator("[data-answer-host]")).to_have_attribute("data-source", phrase)
        expect(hosts).to_have_count(3)
        for width in widths:
            page.set_viewport_size({"width": width, "height": 720})
            gaps = hosts.evaluate_all("""async hosts => {
              const frame = () => new Promise(requestAnimationFrame);
              await document.fonts.ready;
              await frame(); await frame(); await frame();
              return hosts.map(host => {
                const fig = host.parentElement.getBoundingClientRect();
                const glyphs = [...host.querySelectorAll('[part="glyph"]')];
                if (!glyphs.length) return -Infinity;
                return Math.min(...glyphs.map(glyph => {
                  const rect = glyph.getBoundingClientRect();
                  return Math.min(rect.top - fig.top, fig.bottom - rect.bottom,
                    rect.left - fig.left, fig.right - rect.right);
                }));
              });
            }""")
            assert min(gaps) >= 0, (path, width, gaps)


def test_tester_replaces_a_partial_update_before_print(engine_page, server_url):
    """맨 아래에서 문장을 바꾼 직후 다시 썼을 때 이전 입력이 뒤늦게 끼어들지 않는다."""
    page = engine_page
    page.goto(urljoin(server_url, "fonts.html"))
    page.locator(".k-fontrow-stage").last.scroll_into_view_if_needed()
    result = page.evaluate("""async () => {
      const tick = () => new Promise(requestAnimationFrame);
      await tick(); await tick();
      const field = document.querySelector("[data-tester] [name=text]");
      const hosts = [...document.querySelectorAll(".k-fontrow-stage font-kku")];
      const enter = value => {
        field.value = value;
        field.dispatchEvent(new Event("input", {bubbles:true}));
      };
      enter("바다 곁");
      await tick();
      const partial = hosts.at(-1).dataset.source === field.value &&
        hosts.some(h => h.dataset.source !== field.value);
      enter("산길 끝");
      const reading = [...document.querySelectorAll(".fl-pending-source")];
      const latest = reading.length === hosts.length && reading.every(node => node.textContent === field.value);
      await tick();
      const before = hosts.at(-1).dataset.source === field.value;
      window.dispatchEvent(new Event("beforeprint"));
      const complete = () => hosts.every(h => h.dataset.source === field.value && !h.hasAttribute("aria-hidden"))
        && !document.querySelector(".fl-pending-source");
      const printed = complete();
      await tick(); await tick();
      return {partial, latest, before, printed, after:complete()};
    }""")
    assert all(result.values()), result
