(function (global) {
  "use strict";
  global.FontKkuDemo?.renderNav("apps");
  const $ = id => document.getElementById(id);
  const sample = {
md:`# 봄날 LIVE

## 작은 음악회
**토요일 오후 세 시**, 정원에서 만나요.

- [x] 돗자리 준비
- [ ] 좋아하는 책 한 권

> 비가 오면 2층으로 옮겨요.

[공연 안내](https://example.org/live)`,
html:`<article>
  <h1>봄날 LIVE</h1>
  <h2>작은 음악회</h2>
  <p><strong>토요일 오후 세 시</strong>, 정원에서 만나요.</p>
  <ul>
    <li><input type="checkbox" checked> 돗자리 준비</li>
    <li><input type="checkbox"> 좋아하는 책 한 권</li>
  </ul>
  <blockquote>비가 오면 2층으로 옮겨요.</blockquote>
  <p><a href="https://example.org/live">공연 안내</a></p>
</article>`};

  // 입력 칸의 글을 다른 문서로 바꾼 뒤 실행 취소하면 브라우저가 앞 문서의 글을 새 문서에 끼워 넣을 때가 있다.
  // 지금 문서에서 나온 적 없는 글로 바뀌면 그 실행 취소를 물린다. 글은 남기지 않고 길이와 요약 값만 기억한다.
  function createUndoBoundary(field) {
    const seen = new Set();
    let waiting = false, late = false, mending = false, before;

    function summary(text) {
      let value = 0;
      for (let i = 0; i < text.length; i++) value = Math.imul(value, 31) + text.charCodeAt(i) | 0;
      return text.length + ":" + value;
    }
    function remember() { seen.add(summary(field.value)); }

    // 여러 줄을 붙이면 input이 수천 번 오는 브라우저가 있다. 한 번에 몰려온 입력은 처음과 끝만 본다.
    function note() {
      if (waiting) {
        late = true;
        return;
      }
      waiting = true;
      remember();
      setTimeout(() => {
        waiting = false;
        if (late) remember();
        late = false;
      });
    }

    const moves = event => event.inputType === "historyUndo" || event.inputType === "historyRedo";

    function mend(back) {
      const [text, start, end, direction] = before;
      mending = true;
      // 브라우저의 기록도 제자리로 돌려놓아야 이 문서에서 고친 내용을 다시 실행할 수 있다.
      try { document.execCommand?.(back ? "redo" : "undo"); }
      finally { mending = false; }
      if (field.value !== text) field.value = text;
      field.setSelectionRange(start, end, direction);
    }

    // 다른 입력 처리보다 먼저 본다. 물린 글은 변환과 저장 표시에 닿지 않는다.
    field.addEventListener("beforeinput", event => {
      if (mending) return event.stopImmediatePropagation();
      if (!moves(event)) return note();
      remember();
      before = [field.value, field.selectionStart, field.selectionEnd, field.selectionDirection];
    }, true);
    field.addEventListener("input", event => {
      if (mending) return event.stopImmediatePropagation();
      if (!moves(event)) return note();
      // 글이 그대로인 실행 취소는 고친 것으로 치지 않는다.
      if (before && field.value === before[0]) return event.stopImmediatePropagation();
      if (!before || seen.has(summary(field.value))) return;
      event.stopImmediatePropagation();
      mend(event.inputType === "historyUndo");
    }, true);

    return function reset() {
      seen.clear();
      before = undefined;
      late = false;
      remember();
    };
  }

  const source = $("src");
  const startHistory = createUndoBoundary(source);
  const output = $("result");
  const dialog = $("dialog");
  const confirmation = $("confirm");
  const initialTitle = document.querySelector("h1").innerHTML;
  const initialIntro = $("intro").textContent;
  const widthDefault = innerWidth <= 650 ? 32 : 48;
  let format = "md";
  let chosen = false;
  let reading = false;
  let changed = false;
  let example = false;
  let kept;
  let editing = false;
  let lastHash = "";
  let revision = 0;
  let navigation = 0;
  let timer;
  let notice;
  let parsed = null;

  function options() {
    return {type: format, style: +$("style").value, width: +$("width").value, big: +$("big").value, links: $("links").checked};
  }

  function toast(text) {
    $("snack").textContent = text;
    clearTimeout(notice);
    notice = setTimeout(() => $("snack").textContent = "", 3800);
  }

  function warning(text) {
    $("error").textContent = text;
    $("error").hidden = !text;
  }

  function display(text) {
    if (output.textContent !== text) output.textContent = text;
    $("lineCount").textContent = (text ? text.split("\n").length : 0).toLocaleString("ko") + "줄";
    $("save").disabled = $("copy").disabled = !text;
  }

  function refresh() {
    clearTimeout(timer);
    if (reading) return;
    $("chars").textContent = (example ? "예문 · " : "") + source.value.length.toLocaleString("ko") + "자";
    $("style").disabled = $("big").value === "0";
    try {
      // 제목 모양과 열 수만 바꾸면 이미 읽은 본문 구조를 그대로 쓴다.
      const input = source.value;
      if (parsed?.text !== input || parsed.format !== format) {
        parsed = null;
        parsed = {text:input, format, tree:TextReader.read(input, format)};
      }
      display(TextTool.render(parsed.tree, options()));
      warning("");
    } catch (error) {
      display("");
      const message = error.message.length < 120 && /[가-힣]/.test(error.message)
        ? error.message : "원문을 읽지 못했어요. 중첩을 줄이거나 일부씩 나눠 주세요.";
      warning(message);
    }
  }

  function selectFormat(type) {
    format = type;
    for (const id of ["md", "html"]) $(id).setAttribute("aria-pressed", id === type ? "true" : "false");
  }

  function confirmReplace(note, action) {
    if (!changed || !source.value || reading) {
      action();
      return;
    }
    if (confirmation.open) return;
    $("replace-note").textContent = note;
    confirmation.returnValue = "cancel";
    confirmation.onclose = () => {
      if (confirmation.returnValue === "ok") action();
      else if (location.hash !== lastHash) history.replaceState(null, "", location.pathname + location.search + lastHash);
    };
    confirmation.showModal();
  }

  function setSource(text, type, dirty, isExample = false) {
    example = isExample;
    source.value = text;
    kept = source.value;
    startHistory();
    source.scrollTop = output.scrollTop = 0;
    source.setSelectionRange(0, 0);
    selectFormat(type);
    changed = dirty;
    refresh();
  }
  // 예문 속 한 부분을 선택하면 그 부분만 편집한다. 빈 커서로 새 글을 쓸 때는 예문을 대체한다.
  // 범위만 바꾸고 삽입은 브라우저에 맡겨 한글 조합과 실행 취소를 유지한다.
  function prepareInput() {
    if (example && source.selectionStart === source.selectionEnd) source.select();
  }
  // WebKit은 beforeinput을 보낼 때 이미 삽입 위치를 기억한다. 키보드와 터치 진입 시 먼저 고른다.
  source.addEventListener("focus", prepareInput);
  source.addEventListener("click", () => {
    // WebKit의 클릭 기본 동작이 끝난 뒤에 선택한다.
    if (example) setTimeout(() => { if (document.activeElement === source) prepareInput(); }, 0);
  });
  source.addEventListener("keydown", event => {
    if (!event.ctrlKey && !event.metaKey && event.key?.length === 1) prepareInput();
  });
  source.addEventListener("beforeinput", event => {
    if (event.inputType?.startsWith("insert")) prepareInput();
  });
  source.addEventListener("input", () => {
    example = false;
    changed = true;
    // 내용이 처음 들어올 때도 곧바로 복사와 저장이 가능하게 한다.
    $("copy").disabled = $("save").disabled = false;
    clearTimeout(timer);
    if (!editing) timer = setTimeout(refresh, 85);
  });
  source.addEventListener("compositionstart", () => { prepareInput(); editing = true; });
  source.addEventListener("compositionend", () => { editing = false; refresh(); });
  source.addEventListener("paste", event => {
    prepareInput();
    // 통째로 붙인 글은 복사한 곳에 그대로 있다. 고치기 전에는 닫을 때 묻지 않는다.
    if (event.clipboardData && source.selectionEnd - source.selectionStart === source.value.length) {
      kept = event.clipboardData.getData("text/plain").replace(/\r\n?/g, "\n");
    }
    if (chosen || !event.clipboardData || (source.value && source.selectionEnd - source.selectionStart !== source.value.length)) return;
    selectFormat(TextReader.detect(event.clipboardData.getData("text/plain")));
  });
  for (const id of ["md", "html"]) $(id).onclick = () => {
    chosen = true;
    if (example) setSource(sample[id], id, false, true);
    else { selectFormat(id); refresh(); }
  };
  for (const id of ["width", "big", "links", "style"]) $(id).onchange = refresh;
  $("sample").onclick = () => confirmReplace("지금 쓴 글 대신 예문을 열어요.", () => setSource(sample[format], format, false, true));
  $("clear").onclick = () => {
    // 편집기의 실행 취소로 원문을 복원할 수 있게 한다.
    source.focus();
    source.select();
    if (!document.execCommand?.("delete") || source.value) source.value = "";
    example = false;
    changed = false;
    refresh();
  };
  $("pick").onclick = () => $("open").click();
  $("open").onchange = async () => {
    const file = $("open").files[0];
    if (!file) return;
    $("open").value = "";
    const turn = navigation;
    try {
      if (file.size > TextReader.maxChars * 4) throw new Error();
      const value = new TextDecoder("utf-8", {fatal: true}).decode(await file.arrayBuffer());
      if (turn !== navigation) return;
      if (value.length > TextReader.maxChars) throw new Error();
      const type = /\.html?$/i.test(file.name) ? "html" : /\.(md|markdown)$/i.test(file.name) ? "md" : TextReader.detect(value);
      confirmReplace("지금 쓴 글 대신 선택한 파일을 열어요.", () => {
        chosen = true;
        setSource(value, type, true);
      });
    } catch (_) { warning("UTF-8로 저장한 6만 자 이내의 파일을 선택해 주세요."); }
  };

  $("save").onclick = () => {
    refresh();
    if (output.textContent) KkuTools.download(new Blob([output.textContent], {type: "text/plain;charset=utf-8"}), "폰꾸-텍스트.txt");
  };
  $("copy").onclick = async () => {
    refresh();
    if (!output.textContent) return;
    if (await KkuTools.copy(output.textContent)) toast("일반 텍스트를 복사했어요.");
    else {
      output.focus();
      getSelection().selectAllChildren(output);
      toast("글을 선택했어요. 복사 메뉴를 이용하세요.");
    }
  };

  async function makeLink() {
    const turn = ++revision;
    const original = $("full").checked && !reading;
    const toolOnly = $("tool").checked;
    const item = original ? {mode: "doc", ...options(), text: source.value} : {mode: "plain", text: output.textContent};
    $("sending").hidden = toolOnly;
    $("sending").open = original;
    $("preview").textContent = toolOnly ? "" : item.text;
    $("url").value = "";
    $("copyurl").disabled = $("test").hidden = true;
    $("test").removeAttribute("href");
    $("hint").textContent = "주소를 만들고 있어요.";
    try {
      const link = toolOnly ? location.href.split(/[?#]/)[0] : await TextTransfer.make(item);
      if (turn !== revision) return;
      const local = location.protocol === "file:";
      $("url").value = local ? "text.html" + new URL(link).hash : link;
      $("test").href = link;
      $("test").hidden = $("copyurl").disabled = false;
      $("hint").textContent = local ? "파일로 열었어요. 받는 사람에게도 같은 도구가 필요해요."
        : link.length > 2000 ? "긴 주소예요. 보내는 앱에서 잘리면 파일로 나누세요."
        : toolOnly ? "도구를 열면 예문부터 보여요." : link.length + "자 · 선택한 내용이 주소에 포함돼요.";
    } catch (error) {
      if (turn === revision) $("hint").textContent = error.message;
    }
  }
  $("share").onclick = () => {
    refresh();
    $("only").disabled = !output.textContent;
    $("full").disabled = reading || !source.value || source.value.length > TextReader.maxChars;
    $("editrow").hidden = reading;
    $(output.textContent ? "only" : "tool").checked = true;
    dialog.showModal();
    makeLink();
  };
  for (const id of ["only", "full", "tool"]) $(id).onchange = makeLink;
  $("close").onclick = () => dialog.close();
  dialog.addEventListener("close", () => {
    revision++;
    $("preview").textContent = $("url").value = "";
    $("test").removeAttribute("href");
  });
  $("url").onclick = () => $("url").select();
  $("copyurl").onclick = async () => {
    const turn = revision;
    const ok = await KkuTools.copy($("url").value);
    if (turn !== revision) return;
    if (!ok) { $("url").focus(); $("url").select(); }
    $("hint").textContent = ok ? "주소를 복사했어요." : "주소를 선택했어요. 복사 메뉴를 이용하세요.";
  };

  function show(item, hash) {
    if (dialog.open) dialog.close();
    lastHash = hash;
    reading = item.mode === "plain";
    $("converter").classList.toggle("tx-read", reading);
    $("new").hidden = !hash;
    warning("");
    if (reading) {
      document.querySelector("h1").textContent = "공유받은 글";
      $("intro").textContent = "변환된 텍스트만 받았어요. 그대로 복사하거나 파일로 보관하세요.";
      source.value = "";
      startHistory();
      parsed = null;
      example = false;
      changed = false;
      display(item.text);
      return;
    }
    document.querySelector("h1").innerHTML = initialTitle;
    $("intro").textContent = hash ? "원본과 변환 설정을 받았어요. 수정해도 보낸 사람의 원본은 그대로예요." : initialIntro;
    for (const id of ["style", "width", "big"]) $(id).value = String(item[id]);
    $("links").checked = item.links;
    chosen = !!hash;
    setSource(item.text, item.type, false, !hash);
  }

  async function navigate() {
    const turn = ++navigation;
    const hash = location.hash;
    try {
      const data = hash ? await TextTransfer.read(hash) :
        {mode: "doc", type: "md", text: sample.md, big: 1, width: widthDefault, links: true, style: 1};
      if (turn !== navigation) return;
      confirmReplace("지금 편집한 글은 저장되지 않아요. 주소의 내용으로 바꿀까요?", () => {
        if (turn === navigation) show(data, hash);
      });
    } catch (error) {
      if (turn !== navigation) return;
      if (!source.value && !reading) display("");
      warning(error.message);
      $("new").hidden = false;
    }
  }

  window.addEventListener("hashchange", navigate);
  // 브라우저가 정한 문구로 묻는다. 글을 어디에도 남기지 않으므로 닫은 뒤에는 되살릴 수 없다.
  window.addEventListener("beforeunload", event => {
    if (!changed || reading || !source.value || source.value === kept) return;
    event.preventDefault();
    // 이 값이 있어야 묻는 브라우저가 남아 있다.
    event.returnValue = true;
  });
  navigate();
})(window);
