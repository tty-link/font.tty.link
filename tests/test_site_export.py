"""견본을 실제 파일로 받아, 폰꾸가 없는 문서에서 연 글자와 비교한다."""

import base64
from io import BytesIO
import json
from urllib.parse import urljoin

from PIL import Image, ImageChops
from playwright.sync_api import expect

from playwright_smoke import ROOT_DIR


def ink(png):
    pixels = Image.open(BytesIO(png)).convert("L").point(lambda n: 255 if n < 128 else 0)
    box = pixels.getbbox()
    assert box, "그린 획이 없다"
    return pixels.crop(box)


def same_ink(preview, exported):
    # 글자 자체의 좌우 여백과 화면에 찍히는 정수 픽셀 위치는 서로 다를 수 있다.
    web, file = ink(preview), ink(exported)
    size = (max(web.width, file.width) + 4, max(web.height, file.height) + 4)
    first = Image.new("L", size)
    first.paste(web, (2, 2))
    best = 0
    for x in range(5):
        for y in range(5):
            second = Image.new("L", size)
            second.paste(file, (x, y))
            common = ImageChops.darker(first, second).histogram()[255]
            total = ImageChops.lighter(first, second).histogram()[255]
            best = max(best, common / total)
    return best


def test_gallery_full_export_isolates_styles_per_download(page, server_url):
    page.goto(urljoin(server_url, "fonts.html"))
    page.add_script_tag(url=urljoin(server_url, "lib/font-kku-export.js"))
    # 두 요청을 겹치고 한쪽만 실패시킨다. 성공하는 쪽은 시간을 줄이려 같은 글자만
    # 두 번 그린다. 전체 11,223자를 실제로 받는 검사는 server-public-pages가 맡는다.
    page.evaluate("""() => {
        const exportFont = FontKkuExport.exportFont;
        window.jobs = {};
        FontKkuExport.exportFont = async options => {
            if (options.text != null) {
                window.sampleRoot = !!options.root;
                return exportFont(options);
            }
            const job = jobs[options.font] = {root: options.root};
            await new Promise((resolve, reject) => Object.assign(job, {resolve, reject}));
            const input = {...options, text: "값의 봄 ㄱ"};
            const separate = await exportFont(input);
            delete input.root;
            const direct = await exportFont(input);
            job.same = separate.ttf.length === direct.ttf.length &&
                separate.ttf.every((v, i) => v === direct.ttf[i]) &&
                JSON.stringify(separate.report) === JSON.stringify(direct.report);
            return separate;
        };
    }""")
    pixel = page.locator("[data-download-font=pixel]")
    other = page.locator("[data-download-font=chalk]")
    field = page.locator("[data-font-row=pixel] [data-file-range]")
    pixel.click()
    other.click()
    expect(pixel).to_be_disabled()
    expect(field).to_be_disabled()
    assert page.evaluate("""() => jobs.pixel.root !== jobs.chalk.root &&
        Object.values(jobs).every(({root}) => root instanceof ShadowRoot && root.isConnected)""")
    page.evaluate("() => jobs.chalk.reject(new Error('intended'))")
    expect(other).to_have_attribute("data-export-error", "intended")
    assert page.evaluate("() => !jobs.chalk.root.isConnected && jobs.pixel.root.isConnected")
    with page.expect_download() as downloaded:
        page.evaluate("() => jobs.pixel.resolve()")
    assert downloaded.value.suggested_filename == "fontkku-pixel.ttf"
    expect(pixel).to_have_attribute("data-exported", "4")
    assert page.evaluate("() => jobs.pixel.same && !jobs.pixel.root.isConnected")
    expect(field).to_be_enabled()
    page.locator("[data-font-row=chalk] [data-file-range]").select_option("sample")
    with page.expect_download() as sample:
        other.click()
    assert sample.value.suggested_filename == "fontkku-chalk-sample.ttf"
    assert page.evaluate("() => window.sampleRoot === false")


def test_gallery_full_export_recovers_only_with_matching_preview(page, server_url):
    page.goto(urljoin(server_url, "fonts.html"))
    page.add_script_tag(url=urljoin(server_url, "lib/font-kku-export.js"))
    # CSS가 캐시에 남아 있으면 통신을 끊어도 실패하지 않는다. 이 경계에서는
    # 첫 시도의 실패만 주고, 문서에 남은 글꼴로 실제 파일을 만들게 한다.
    page.evaluate("""() => {
        const exportFont = FontKkuExport.exportFont;
        window.attempts = [];
        window.failureCode = "EXPORT_FONT_NOT_LOADED";
        FontKkuExport.exportFont = async options => {
            attempts.push([options.font || "", !!options.root]);
            if (options.root) {
                window.measure = options.root;
                throw Object.assign(new Error(), {code: failureCode});
            }
            if (measure.isConnected) throw new Error("measurement still attached");
            return exportFont({...options, text: "가을"});
        };
    }""")
    for key, file_id in [("", "sebeolsik"), ("pixel", "pixel")]:
        button = page.locator(f"[data-download-font='{key}']")
        button.scroll_into_view_if_needed()
        page.wait_for_function("""key => FontKku.fontInfo(document.querySelector(
            `[data-download-font="${key}"]`).closest('.k-fontrow').querySelector('font-kku'))?.loaded""", arg=key)
        with page.expect_download() as download:
            button.click()
        assert download.value.suggested_filename == f"fontkku-{file_id}.ttf"
        expect(button).to_have_attribute("data-exported", "2")
        assert page.evaluate("() => attempts.splice(0)") == [[key, True], [key, False]]
    pixel = page.locator("[data-download-font=pixel]")
    page.evaluate("() => { failureCode = 'EXPORT_SOURCE_CHANGED'; }")
    pixel.click()
    expect(pixel).to_have_attribute("data-export-error", "EXPORT_SOURCE_CHANGED")
    assert page.evaluate("() => attempts.splice(0)") == [["pixel", True]]
    page.evaluate("""() => {
        failureCode = 'EXPORT_FONT_NOT_LOADED';
        document.querySelector('[data-font-row=pixel] .k-fontrow-stage font-kku').setAttribute('font', 'gothic');
    }""")
    pixel.click()
    expect(pixel).to_have_attribute("data-export-error", "EXPORT_FONT_NOT_LOADED")
    assert page.evaluate("() => attempts.splice(0)") == [["pixel", True]]
    assert page.evaluate("() => !measure.isConnected")


def test_export_displayed_sets_to_real_fonts(page, browser, server_url):
    page.emulate_media(reduced_motion="reduce")
    page.goto(urljoin(server_url, "fonts.html"))
    page.locator("[data-tester] input[name=text]").fill("음")
    page.locator("[data-tester] input[name=size]").evaluate("""input => {
        input.value = 112;
        input.dispatchEvent(new Event("input"));
    }""")
    ids = ["pilgi-box", "dunggeun-box", "butgeul-box", "claude-marker-1", "claude-balloon-2", "claude-pen-1"]
    assert page.locator("[data-download-set]").evaluate_all("items => items.map(el => el.dataset.downloadSet)") == ids
    empty = browser.new_page()
    try:
        for name in ids:
            row = page.locator(f"[data-set-row='{name}']")
            stage = row.locator(".k-fontrow-stage")
            stage.scroll_into_view_if_needed()
            expect(stage.locator("font-kku")).to_have_attribute("data-fy-face", "svg")
            expect(stage.locator("font-kku")).to_have_attribute("data-fy-layout", "sebul-cases-v1")
            expect(row.get_by_role("combobox")).to_have_value("all")
            row.get_by_role("combobox").select_option("sample")
            preview = stage.screenshot()
            button = row.locator("[data-download-set]")
            with page.expect_download() as downloaded:
                button.click()
            expect(button).to_have_attribute("data-exported", "1")
            assert downloaded.value.suggested_filename == f"fontkku-{name}-sample.ttf"
            data = base64.b64encode(downloaded.value.path().read_bytes()).decode()
            png = empty.evaluate("""async data => {
                const face = new FontFace("Example", "url(data:font/ttf;base64," + data + ")");
                document.fonts.add(await face.load());
                const canvas = document.createElement("canvas");
                canvas.width = canvas.height = 224;
                const ctx = canvas.getContext("2d");
                ctx.fillStyle = "white";
                ctx.fillRect(0, 0, 224, 224);
                ctx.fillStyle = "black";
                ctx.font = "112px Example";
                ctx.fillText("음", 50, 150);
                document.fonts.delete(face);
                return canvas.toDataURL().split(",")[1];
            }""", data)
            # 굵기나 세벌식 배치를 빠뜨리면 ㅇ·ㅡ·ㅁ의 위치 또는 획 전체가 달라진다.
            score = same_ink(preview, base64.b64decode(png))
            assert score >= 0.8, (name, score)
            expect(page.locator(".fl-export-set")).to_have_count(0)
    finally:
        empty.close()


def test_export_stops_for_empty_hangul_then_retries(page, server_url):
    page.set_viewport_size({"width": 360, "height": 780})
    page.goto(urljoin(server_url, "fonts.html"))
    row = page.locator("[data-set-row=claude-pen-1]")
    button = row.locator("[data-download-set]")
    field = page.locator("[data-tester] input[name=text]")
    field.fill("2026!")
    row.get_by_role("combobox").select_option("sample")
    downloads = []
    page.on("download", lambda download: downloads.append(download))
    page.route("**/lib/font-kku-export.js", lambda route: route.abort(), times=1)
    button.click()
    expect(row.get_by_role("status")).to_contain_text("연결을 확인하고 다시")
    expect(page.locator(".fl-export-set")).to_have_count(0)
    button.click()
    expect(button).to_have_attribute("data-export-error", "EXPORT_NO_HANGUL")
    expect(row.get_by_role("status")).to_contain_text("내보낼 한글이 없습니다")
    expect(page.locator(".fl-export-set")).to_have_count(0)
    assert not downloads
    field.fill("마음과 값 한글 2026!")
    with page.expect_download():
        button.evaluate("""button => {
          button.click();
          button.click();
          const field = document.querySelector("[data-tester] input[name=text]");
          field.value = "봄";
          field.dispatchEvent(new Event("input"));
        }""")
    expect(button).to_have_attribute("data-exported", "6")
    expect(row.get_by_role("status")).to_contain_text("한글 범위 밖")
    assert len(downloads) == 1
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")


def test_studio_embed_example_and_svg_reopen(page, browser, server_url):
    # 문서 예제를 고치지 않고 임의의 하위 경로에서 실행한다.
    page.goto(urljoin(server_url, "docs.html"))
    example = page.locator("#c-studio-embed").text_content()
    svg = page.locator("#c-studio-cell").text_content()
    base = urljoin(server_url, "app/cover/")
    page.route(base + "index.html", lambda route: route.fulfill(content_type="text/html", body=example))
    page.route(base + "font-kku/**", lambda route: route.continue_(
        url=route.request.url.replace(base + "font-kku/", urljoin(server_url, "lib/"))))
    failures = []
    page.on("response", lambda r: failures.append(r.url) if r.status >= 400 else None)
    page.goto(base + "index.html")
    save = page.get_by_role("button", name="원본 받고 닫기")
    expect(save).to_be_enabled(timeout=15000)
    frame = page.frame_locator("#editor iframe")
    expect(frame.locator("[data-studio-text]")).to_have_value("마음과 값")
    frame.get_by_text("SVG 가져오기 — AI·다른 도구에서", exact=True).click()
    frame.get_by_label("가져올 SVG 글").fill(svg)
    frame.get_by_role("button", name="칸마다 나눠 가져오기").click()
    frame.get_by_role("button", name="1칸 넣기").click()
    expect(frame.locator('[data-studio-host] svg[data-cell="ㅁ"]').first).to_be_visible()
    with page.expect_download() as download:
        save.click()
    expect(page.locator("#editor iframe")).to_have_count(0)
    assert not failures
    pkg = json.loads(download.value.path().read_text())
    assert pkg["preview"]["text"] == "마음과 값"
    assert list(pkg["drawings"]["cells"]) == ["ㅁ"]
    fresh = browser.new_page()
    try:
        fresh.goto(urljoin(server_url, "font-studio.html"))
        loaded = fresh.evaluate("""async pkg => {
            const editor = await window.fontKkuStudio.ready;
            const info = await editor.call("info");
            const actor = await editor.call("setActor", {kind:"agent"});
            const opened = await editor.call("load", pkg);
            const snapshot = await editor.call("snapshot");
            return [info.remote, actor.actor.kind, opened.ok, snapshot.contentRev, snapshot.package.drawings];
        }""", pkg)
        assert "draw.importSvg" in loaded[0]
        assert loaded[1:] == ["agent", True, pkg["manifest"]["contentRev"], pkg["drawings"]]
        # 복원한 ㅁ을 둔 채 llms.txt의 절차로 ㅇ 한 칸을 더 그린다.
        edited = fresh.evaluate("""async () => {
            const editor = await window.fontKkuStudio.ready;
            await editor.call("setText", "마음과 값 한글");
            const cells = {"ㅇ": '<svg data-jamo="ㅇ" viewBox="0 0 100 100"><ellipse cx="50" cy="50" rx="42" ry="28" fill="none" stroke="black"/></svg>'};
            const check = await editor.call("draw.importSvg", cells, {dryRun: true});
            if (check.applied || check.refused.length || !check.cells[0].ok) throw Error(JSON.stringify(check));
            const change = await editor.call("draw.importSvg", cells);
            await editor.call("settled", {timeoutMs: 10000});
            return [change.applied, await editor.exportPackage()];
        }""")
        assert edited[0]
        updated = edited[1]
        assert updated["preview"]["text"] == "마음과 값 한글"
        assert updated["manifest"]["contentRev"] != pkg["manifest"]["contentRev"]
        assert set(updated["drawings"]["cells"]) == {"ㅁ", "ㅇ"}
        assert updated["drawings"]["cells"]["ㅁ"] == pkg["drawings"]["cells"]["ㅁ"]
    finally:
        fresh.close()


def test_docs_build_and_guides(page, server_url):
    page.set_viewport_size({"width": 390, "height": 844})
    page.goto(urljoin(server_url, "docs.html"))
    header = page.locator(".d-intro")
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    expect(header).to_contain_text("글꼴 판독 대기")
    for rel in ("lib/build.json", "lib/skill/SKILL.md", "about.html", "worlds.html", "fonts.html", "apps.html"):
        link = header.locator(f'a[href="{rel}"]')
        expect(link).to_be_visible()
        response = page.request.get(urljoin(page.url, link.get_attribute("href")))
        assert response.ok, rel
        if rel == "lib/build.json":
            assert response.json()["version"] == header.locator("[data-fk-version]").inner_text()
        elif rel.endswith(".md"):
            assert "font-kku" in response.text()


def test_docs_export_example_runs_alone(page, server_url):
    # CDN 요청은 이 빌드에 쓰인 패키지로만 응답한다. 문서의 예제 코드는 그대로 연다.
    page.goto(urljoin(server_url, "docs.html"))
    example = page.locator("#c-font-file").text_content()
    base = "https://cdn.jsdelivr.net/npm/@tty.link/font-kku@"
    errors = []

    def local_package(route):
        resource = route.request.url[len(base):].split("/", 1)[1]
        resource = resource.replace(".min.", ".")  # jsDelivr가 압축하는 JS와 CSS
        route.fulfill(path=ROOT_DIR / "lib" / resource, headers={"Access-Control-Allow-Origin": "*"})

    page.route(base + "**", local_package)
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.on("console", lambda message: errors.append(message.text) if message.type == "error" else None)
    standalone = urljoin(server_url, "download-example.html")
    page.route(standalone, lambda route: route.fulfill(content_type="text/html", body=example))
    page.goto(standalone)
    expect(page.locator("#save-font")).to_have_text("TTF 받기", timeout=1000)
    with page.expect_download(timeout=10000) as download:
        page.get_by_role("button", name="TTF 받기").click()
    assert not errors
    assert download.value.suggested_filename == "my-hangul.ttf"
    assert download.value.path().read_bytes()[:4] == b"\x00\x01\x00\x00"
