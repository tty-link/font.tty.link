"""평문·전송 주소·저장 파일은 같은 글이어야 한다."""

import re
from urllib.parse import urljoin, urlsplit

import pytest
from playwright.sync_api import expect

from playwright_smoke import ROOT_DIR


def open_tool(page, server_url):
    page.goto(urljoin(server_url, "text.html"))
    expect(page.locator("#result")).to_contain_text("작은 음악회")


def link(page, option="only"):
    page.locator("#share").click()
    page.locator("#" + option).check()
    expect(page.locator("#copyurl")).to_be_enabled()
    return page.locator("#url").input_value()


@pytest.mark.parametrize("engine", ["browser", "firefox", "webkit"])
def test_text_formats_and_shared_output(request, engine, server_url):
    browser = request.getfixturevalue(engine)
    errors = []
    with browser.new_page(viewport={"width": 320, "height": 700}) as page:
        page.on("pageerror", lambda exc: errors.append(str(exc)))
        open_tool(page, server_url)
        result = page.locator("#result")
        expected = result.text_content()
        assert expected.splitlines()[0].startswith("보　ㄴㅏ  ⡇")
        assert "☑ 돗자리 준비\n☐ 좋아하는 책 한 권" in expected
        assert "【토요일 오후 세 시】" in expected and "│ 비가 오면" in expected
        page.locator("#html").click()
        assert result.text_content() == expected
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
        address = link(page)
        assert "text.html#t1=" in address
        assert page.locator("#preview").text_content() == expected
        page.locator("#close").click()
        with page.expect_download() as saving:
            page.locator("#save").click()
        assert saving.value.suggested_filename.endswith(".txt")
        assert saving.value.path().read_bytes() == expected.encode()
    with browser.new_page() as reader:
        reader.goto(address)
        expect(reader.locator("h1")).to_have_text("공유받은 글")
        assert reader.locator("#result").text_content() == expected
        expect(reader.locator("#src")).to_be_hidden()
        assert reader.locator("#src").input_value() == ""
        address = link(reader)
        expect(reader.locator("#full")).to_be_hidden()
        assert reader.evaluate("async () => Object.keys(await TextTransfer.read(location.hash)).sort()") == ["mode", "text"]
        reader.locator("#tool").check()
        expect(reader.locator("#copyurl")).to_be_enabled()
        assert reader.locator("#url").input_value() == urljoin(server_url, "text.html")
        reader.locator("#close").click()
        reader.locator("#new").click()
        expect(reader.locator("#src")).to_be_visible()
    assert not errors


@pytest.mark.parametrize("engine", ["browser", "firefox", "webkit"])
def test_text_source_shared_only_by_choice_and_inert(request, engine, server_url):
    browser = request.getfixturevalue(engine)
    requests = []
    raw = """<article>
<h1>한글과 HTML 2026</h1><p>확인할 문장</p><!-- 편집용 메모 -->
<p hidden>숨김</p><span aria-hidden="true">숨김</span>
<img src="https://example.org/photo.png" alt="산과 바다"><iframe src="/never.html"></iframe>
<style>body {color:pink}</style><script>window.unexpected = true</script>
<p style="display:none">숨김</p><p><a href="https://example.org/">자세히</a></p>
</article>"""
    with browser.new_page() as page:
        open_tool(page, server_url)
        page.on("request", lambda req: requests.append(req.url))
        page.locator("#html").click()
        page.locator("#style").select_option("2")
        page.locator("#width").select_option("68")
        page.locator("#links").uncheck()
        page.locator("#src").fill(raw)
        page.locator("#share").click()
        expect(page.locator("#copyurl")).to_be_enabled()
        out = page.locator("#result").text_content()
        assert "확인할 문장" in out and "〔그림 · 산과 바다〕" in out and "█" in out
        assert all(s not in out for s in ["숨김", "unexpected", "example.org", "편집용", "pink"])
        assert not page.evaluate("window.unexpected")
        assert not page.evaluate("document.querySelector('#result').childElementCount")
        page.locator("#full").check()
        expect(page.locator("#preview")).to_be_visible()
        assert page.locator("#preview").text_content() == raw
        expect(page.locator("#copyurl")).to_be_enabled()
        address = page.locator("#url").input_value()
        assert "/text.html#t1=" in address
    with browser.new_page() as recipient:
        recipient.on("request", lambda req: requests.append(req.url))
        recipient.goto(address)
        expect(recipient.locator("#src")).to_have_value(raw)
        assert recipient.locator("#width").input_value() == "68"
        assert recipient.locator("#style").input_value() == "2"
        assert not recipient.locator("#links").is_checked()
        assert recipient.locator("#result").text_content() == out
        assert not recipient.evaluate("window.unexpected")
        recipient.locator("#src").fill("바꾼 원문")
        expect(recipient.locator("#result")).to_have_text("바꾼 원문")
        assert "바꾼 원문" not in recipient.evaluate("JSON.stringify([localStorage,sessionStorage])")
    assert not any("example.org" in req or "never.html" in req or "t1=" in req for req in requests)


def test_text_paste_files_clipboard_and_last_input(page, server_url):
    open_tool(page, server_url)
    page.locator("#clear").click()
    page.evaluate("""() => {
        const data = new DataTransfer();
        data.setData('text/plain', '<article><h1>입력</h1></article>');
        document.querySelector('#src').dispatchEvent(new ClipboardEvent('paste',{clipboardData:data}));
    }""")
    expect(page.locator("#html")).to_have_attribute("aria-pressed", "true")
    page.locator("#md").click()
    page.locator("#open").set_input_files({"name": "공연.md", "mimeType": "text/plain", "buffer": "### 소리".encode()})
    expect(page.locator("#result")).to_have_text("› 소리")
    page.locator("#open").set_input_files({"name": "빈.html", "mimeType": "text/html", "buffer": b"\xfe\xfe\x00"})
    expect(page.locator("#error")).to_contain_text("UTF-8")
    assert page.locator("#src").input_value() == "### 소리"
    page.locator("#sample").click()
    page.locator("#confirm [value=cancel]").click()
    assert page.locator("#src").input_value() == "### 소리"
    page.evaluate("""() => {
        Object.defineProperty(navigator, 'clipboard', {value:{writeText: async text => window.copyResult = text}});
        const input = document.querySelector('#src');
        input.value = '마지막 **수정**';
        input.dispatchEvent(new Event('input'));
        document.querySelector('#copy').click();
    }""")
    assert page.evaluate("window.copyResult") == "마지막 【수정】"
    page.evaluate("() => { navigator.clipboard.writeText = async () => { throw Error() }; }")
    page.locator("#copy").click()
    expect(page.locator("#snack")).to_contain_text("선택")
    assert page.evaluate("getSelection().toString()") == "마지막 【수정】"


def test_text_structure_width_and_fallback(page, server_url):
    open_tool(page, server_url)

    def convert(text, kind="md", **overrides):
        opts = dict(type=kind, width=32, style=1, big=1, links=True)
        opts.update(overrides)
        return page.evaluate("args => TextTool.convert(...args)", [text, opts])

    url = "https://example.org/" + "abc" * 20
    text = convert(f"""### 순서

8. 하나
9. 둘
   - 목록

> [안내]({url})와 [장소]({url})

~~~js
  # 원문
    **코드**
~~~""")
    assert "8. 하나\n9. 둘\n   ◦ 목록" in text and "│ 안내 [1]와 장소 [1]" in text
    assert text.count(url) == 1 and text.endswith("[1] " + url)
    assert "      # 원문\n        **코드**" in text
    assert convert("<ol start='5' reversed><li>하나</li><li value='3'>둘</li></ol>", "html") == "5. 하나\n3. 둘"
    assert "─┼─" in convert("|안내|시간|\n|--|--|\n|공연|3시|")
    assert "제목 · " in convert("|제목|시간|\n|--|--|\n|" + "작은 음악회 " * 10 + "|3시|")
    assert convert("# 한글") == convert("# 한글")
    assert convert("# 한글", big=0).startswith("한글\n━")
    assert convert("# " + "한글" * 12).startswith("한글")
    assert convert("## 이름", big=2) == convert("# 이름")
    assert "👩‍🔬" in convert("가" * 16 + "👩‍🔬")
    assert convert("<article><div><p>문장<br>다음", "html") == "문장\n다음"
    for phrase in ["한글과 HTML 2026", "Hello 한글 🔍", "ABCxyz 09", "여름밤 2026 LIVE", "가 나 다 라 마 바 사"]:
        for style in [1, 2]:
            widths = page.evaluate("""([s, style]) => TextLetters.banner(s, 32, style)
                .map(pair => pair.split('\\n').map(TextLetters.width))""", [phrase, style])
            assert all(a == b and a <= 32 for a, b in widths)


def test_text_rejects_truncated_links_and_preserves_work(page, server_url):
    open_tool(page, server_url)
    page.locator("#src").fill("아직 쓰는 글")
    expect(page.locator("#result")).to_have_text("아직 쓰는 글")
    page.evaluate("location.hash='t1=gBAD'")
    expect(page.locator("#error")).to_be_visible()
    assert page.locator("#src").input_value() == "아직 쓰는 글"
    page.evaluate("""async () => location.hash = await TextTransfer.make({mode:'plain', text:'도착'})
        .then(url => new URL(url).hash)""")
    expect(page.locator("#confirm")).to_be_visible()
    page.locator("#confirm [value=cancel]").click()
    expect(page.locator("#confirm")).to_be_hidden()
    assert page.locator("#src").input_value() == "아직 쓰는 글"
    page.locator("#src").fill("긴 문서 " * 16000)
    expect(page.locator("#error")).to_contain_text("6만")
    expect(page.locator("#copy")).to_be_disabled()
    page.locator("#src").fill(" ".join(str(i) for i in range(5000)))
    page.locator("#share").click()
    expect(page.locator("#hint")).to_contain_text("파일")
    expect(page.locator("#copyurl")).to_be_disabled()
    assert not page.locator("#url").input_value()
    assert page.locator("#src").input_value().endswith("4999")


def test_text_file_mode_without_network(browser):
    with browser.new_page() as page:
        page.goto((ROOT_DIR / "text.html").as_uri())
        expect(page.locator("#result")).to_contain_text("작은 음악회")
        address = link(page)
        assert re.fullmatch(r"text\.html#t1=[gu][\w-]+", address)
        assert urlsplit(page.locator("#test").get_attribute("href")).scheme == "file"


def test_text_view_reuses_structure_and_replaces_it_on_change(page, server_url):
    open_tool(page, server_url)
    page.evaluate("""() => {
        let reads = 0;
        const read = TextReader.read;
        window.TextReader = {...TextReader, read(...args) { reads++; return read(...args); }};
        window.readCount = () => reads;
    }""")
    page.locator("#src").fill("# 오늘 회의\n\n**결정** 한글을 씁니다.")
    expect(page.locator("#result")).to_contain_text("【결정】")
    page.locator("#width").select_option("68")
    page.locator("#big").select_option("0")
    expect(page.locator("#result")).to_contain_text("오늘 회의")
    assert page.evaluate("readCount()") == 1
    page.locator("#html").click()
    expect(page.locator("#result")).to_contain_text("**결정**")
    page.locator("#src").fill("<h1>수정</h1><p>이전 글과 달라요.</p>")
    expect(page.locator("#result")).to_contain_text("이전 글과 달라요.")
    assert page.evaluate("readCount()") == 3
    assert "오늘 회의" not in page.locator("#result").text_content()


@pytest.mark.parametrize("engine", ["browser", "firefox", "webkit"])
def test_text_first_input_replaces_only_an_example(request, engine, server_url):
    browser = request.getfixturevalue(engine)
    with browser.new_page() as page:
        open_tool(page, server_url)
        field = page.locator("#src")
        original = field.input_value()
        expect(page.locator("#chars")).to_contain_text("예문")
        field.click()
        page.keyboard.type("# Intro")
        expect(field).to_have_value("# Intro")
        expect(page.locator("#chars")).not_to_contain_text("예문")
        page.keyboard.insert_text("\n한글")
        expect(field).to_have_value("# Intro\n한글")

        page.reload()
        field.click()
        page.keyboard.insert_text("안녕")
        expect(field).to_have_value("안녕")
        expect(page.locator("#result")).to_have_text("안녕")

        # 예문의 일부만 편집하려고 영역을 고른 경우에는 나머지 문장을 보존한다.
        page.reload()
        field.focus()
        field.evaluate("el => el.setSelectionRange(2, 4)")
        page.keyboard.insert_text("가을")
        expect(field).to_have_value(original.replace("봄날", "가을"))

        # 예문과 같은 내용의 실제 파일과 받은 원본은 예문으로 간주하면 안 된다.
        page.reload()
        page.locator("#open").set_input_files({"name": "음악회.md", "mimeType": "text/plain", "buffer": original.encode()})
        expect(page.locator("#chars")).not_to_contain_text("예문")
        address = link(page, "full")
        page.locator("#close").click()
        field.focus()
        field.evaluate("el=>el.setSelectionRange(0,0)")
        page.keyboard.type("A")
        expect(field).to_have_value("A" + original)
        with browser.new_page() as recipient:
            recipient.goto(address)
            received = recipient.locator("#src")
            expect(received).to_have_value(original)
            received.focus()
            received.evaluate("el=>el.setSelectionRange(0,0)")
            recipient.keyboard.type("B")
            expect(received).to_have_value("B" + original)


def test_text_merged_table_keeps_values_under_the_right_heading(page, server_url):
    open_tool(page, server_url)

    def convert(html, width=68):
        return page.evaluate(
            "([html,width]) => TextTool.convert(html, {type:'html',width,style:1,big:1,links:true})",
            [html, width],
        )

    html = """<table>
      <thead><tr><th rowspan="2">날짜</th><th colspan="2">공연</th></tr>
      <tr><th>시간</th><th>장소</th></tr></thead>
      <tbody><tr><td rowspan="0">월요일</td><td>1시</td><td>교실</td></tr>
      <tr><td>2시</td><td>광장</td></tr></tbody>
      <tbody><tr><td>목요일</td><td colspan="2">미정</td></tr></tbody>
    </table>"""
    lines = convert(html).splitlines()
    assert [[cell.strip() for cell in line.split("│")] for line in [lines[0], *lines[2:]]] == [
        ["날짜", "공연 / 시간", "공연 / 장소"],
        ["월요일", "1시", "교실"],
        ["월요일", "2시", "광장"],
        ["목요일", "미정", "미정"],
    ]
    small = convert(html.replace('rowspan="0"', 'rowspan="2"'), 32)
    assert "날짜 · 월요일\n공연 / 시간 · 2시\n공연 / 장소 · 광장" in small
    assert "날짜 · 목요일" in small
    assert "─┼─" not in convert('<table><tr><th scope="row">시간</th><td>3시</td></tr></table>')
    page.locator("#html").click()
    page.locator("#src").fill('<table><tr><td colspan="181">정보</td></tr></table>')
    expect(page.locator("#error")).to_contain_text("열이 너무")
    expect(page.locator("#result")).to_have_text("")
    page.locator("#src").fill(html)
    expect(page.locator("#result")).to_contain_text("광장")
    expect(page.locator("#error")).to_be_hidden()


@pytest.mark.parametrize("engine", ["browser", "firefox", "webkit"])
def test_text_keeps_paragraphs_and_lists_apart_inside_cells_and_links(request, engine, server_url):
    """태그 사이에 공백이 없어도 12와 34가 1234로 읽히면 안 된다."""
    browser = request.getfixturevalue(engine)

    def cell(content):
        return "<table><tr><th>항목</th><th>내용</th></tr><tr><td>값</td><td>" + content + "</td></tr></table>"

    with browser.new_page() as page:
        open_tool(page, server_url)

        def convert(html):
            return page.evaluate("html => TextTool.convert(html, {type:'html',width:68,style:1,big:0,links:true})", html)

        for content, expected in (
            ("<p>12</p><p>34</p>", "12 34"),
            ("12<br>34", "12 34"),
            ("<div>12</div><div></div><p> </p>34", "12 34"),
            ("<b><p>12</p></b>34", "【12】 34"),
            ("앞<ul><li>물 한 병</li><li>얇은 겉옷</li></ul>뒤", "앞 • 물 한 병 • 얇은 겉옷 뒤"),
            ("<ol start='3'><li>접수</li><li>발표</li></ol>", "3. 접수 4. 발표"),
            ("<ul><li><input type='checkbox' checked> 예약</li><li><input type='checkbox'> 결제</li></ul>", "☑ 예약 ☐ 결제"),
            ("<p>서울</p>", "서울"),
            ("서<b>울</b>역", "서【울】역"),
        ):
            assert convert(cell(content)).splitlines()[-1] == "값   │ " + expected, content
        refs = "\n\n관련 링크\n[1] https://example.org/a"
        assert convert('<a href="https://example.org/a"><div>제목</div><div>설명 글</div></a>') == "제목\n설명 글 [1]" + refs
        assert convert("<b><p>첫 문단</p><p>둘째 문단</p></b>") == "【첫 문단\n둘째 문단】"
        assert convert("<p>가까운 <b>글자</b>는 <i>그대로</i>.</p>") == "가까운 【글자】는 「그대로」."


@pytest.mark.parametrize("engine", ["browser", "firefox", "webkit"])
def test_text_undo_never_brings_back_the_previous_document(request, engine, server_url):
    browser = request.getfixturevalue(engine)
    undo, redo = "ControlOrMeta+z", "ControlOrMeta+Shift+z"
    with browser.new_page() as page:
        open_tool(page, server_url)
        source, result = page.locator("#src"), page.locator("#result")

        def choose(name, text):
            page.locator("#open").set_input_files({"name": name, "mimeType": "text/plain", "buffer": text.encode()})
            page.wait_for_function(
                "text => document.getElementById('confirm').open || document.getElementById('src').value === text", arg=text)
            if page.locator("#confirm").is_visible():
                page.locator("#confirm [value=ok]").click()
            expect(source).to_have_value(text)

        for way in ("clear", "delete", "typed"):
            choose("봄.md", "봄 소풍")
            if way == "typed":
                source.focus()
                page.keyboard.type("비밀 메모 ")
            if way == "clear":
                page.locator("#clear").click()
            else:
                source.press("ControlOrMeta+a")
                source.press("Delete")
            expect(source).to_have_value("")
            choose("가을.md", "가을 축제")
            source.focus()
            for keys in (undo, redo):
                for _ in range(4):
                    page.keyboard.press(keys)
                expect(source).to_have_value("가을 축제")
                expect(result).to_have_text("가을 축제")
        # 한 문서 안에서는 실행 취소와 다시 실행이 그대로다. 지운 글도 되살린다.
        page.locator("#clear").click()
        expect(source).to_have_value("")
        source.focus()
        page.keyboard.press(undo)
        expect(source).to_have_value("가을 축제")
        if engine != "webkit":
            # 창 없는 WebKit은 한 번에 그때까지의 편집을 모두 되돌린다.
            page.keyboard.press(redo)
            expect(source).to_have_value("")


@pytest.mark.parametrize("engine", ["browser", "firefox", "webkit"])
def test_text_asks_before_closing_only_while_written_text_exists_nowhere_else(request, engine, server_url):
    browser = request.getfixturevalue(engine)
    asks = "!dispatchEvent(new Event('beforeunload', {cancelable: true}))"
    # browser.new_page()는 확인 없이 모두 닫는다. 창만 따로 닫을 수 있게 연다.
    with browser.new_context() as context:
        page = context.new_page()
        open_tool(page, server_url)
        source = page.locator("#src")
        assert not page.evaluate(asks)
        page.locator("#open").set_input_files({"name": "모임.md", "mimeType": "text/plain", "buffer": "모임 안내".encode()})
        expect(source).to_have_value("모임 안내")
        assert not page.evaluate(asks)
        source.focus()
        page.keyboard.type("새로 쓴 글 ")
        assert page.evaluate(asks)
        questions = []

        def stay(dialog):
            questions.append(dialog.type)
            dialog.dismiss()

        page.on("dialog", stay)
        page.close(run_before_unload=True)
        for _ in range(50):
            if questions:
                break
            page.wait_for_timeout(100)
        assert questions == ["beforeunload"]
        expect(source).to_have_value("새로 쓴 글 모임 안내")
        page.locator("#clear").click()
        assert not page.evaluate(asks)
        address = page.evaluate("async () => TextTransfer.make({mode: 'plain', text: '완성한 글'})")
        with context.new_page() as reader:
            reader.goto(address)
            expect(reader.locator("#result")).to_have_text("완성한 글")
            assert not reader.evaluate(asks)
