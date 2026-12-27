/* 입력기·메모장·전광판의 연결. 탭에서 건넨 초안, 주소에 담은 결과, 이 기기 메모를 구분한다. */
(function () {
  "use strict";

  const Apps = window.FontKkuApps;
  const Tools = window.KkuTools;
  const tr = (ko, en) => Apps.noFont.active ? en : ko;
  const $ = (selector) => document.querySelector(selector);
  const TAB = "#from=";
  const LIMIT = Tools.textLimits["memo.html"];
  const SIGN_LIMIT = Tools.textLimits["sign.html"];
  const PEN = "handwriting";
  const prefix = { "memo.html": "m1", "sign.html": "s1", "type.html": "i1" }[location.pathname.split("/").pop()];
  const initialHash = location.hash;
  const isResult = hash => hash.startsWith("#" + prefix + "=");
  const special = hash => hash.startsWith(TAB) || /^#[mis]\d+=/.test(hash);

  // 두 도구가 메모·주소·탭에서 되살릴 수 있는 그림 글꼴만 허용한다.
  // 0.1.5에는 새 글꼴 묶음이 없다. 이름표를 읽는 것만으로 자소판을 받지는 않는다.
  const themes = window.FontKkuThemes;
  const extraFonts = (themes?.lineup?.groups?.new || []).filter(id => themes.fonts[id]?.group === "sprite");
  const pictureFonts = new Set(["sprite-system", "pixel", "dojang", "chalk", ...extraFonts]);
  const english = {
    ascii: "Code Mosaic", bracket: "Brackets", prompt: "Shell Prompt", sigil: "At & Dollar",
    danmalgi: "Terminal", hoero: "Circuit Board", saesun: "Sprout", kongkong: "Hearts",
    puding: "Melting Pudding", nyang: "Cat Tail", neoul: "Waves", dujul: "Double Groove",
    chaekgalpi: "Bookmark", origi: "Paper Cut", cheoma: "Eaves", noseondo: "Transit Map",
    golmok: "Narrow Alley", pungseon: "Bubble Gum"
  };

  function restoreFont(id, pen, fallback) {
    const note = $("[data-font-fallback]");
    note.hidden = true;
    if (pictureFonts.has(id)) return id;
    if (pen && (!id || id === PEN)) return PEN;
    if (id) {
      note.hidden = false;
      note.textContent = tr("이 버전에 없는 글꼴이라 기본 글꼴로 표시해요.",
        "This font is not available in this version. Using the default font.");
    }
    return fallback;
  }

  function fontPicker(onChange) {
    const group = $("[data-font-choices]");
    const more = $("[data-more-fonts]");
    function choose(id) {
      $("[data-font-fallback]").hidden = true;
      onChange(id);
    }
    group.addEventListener("click", event => {
      const button = event.target.closest("button[data-font]");
      if (button && !button.hidden) choose(button.dataset.font);
    });
    if (extraFonts.length) {
      const label = tr("다른 글꼴 " + extraFonts.length + "종", extraFonts.length + " more fonts");
      const placeholder = new Option(label, "");
      placeholder.disabled = true;
      more.add(placeholder);
      for (const id of extraFonts) {
        more.add(new Option(tr(window.FontKkuFontNames.name(id), english[id] || id), id));
      }
      more.setAttribute("aria-label", label);
      more.addEventListener("change", () => choose(more.value));
      more.hidden = false;
    }
    return id => {
      pressGroup("[data-font-choices]", "data-font", id);
      more.value = extraFonts.includes(id) ? id : "";
      more.classList.toggle("is-selected", !!more.value);
    };
  }

  function bareURL() {
    const url = new URL(location.pathname, location.href);
    if (Apps.noFont.forced) url.searchParams.set("hangul-font", Apps.noFont.active ? "none" : "device");
    return url.href;
  }

  function penWithText(pen, text) {
    return { ...pen, text };
  }

  function validLayout(id) {
    try {
      return window.FontKkuIme.normalizeLayout(id || "dubeol");
    } catch {
      return "dubeol";
    }
  }

  // 전달·복원 경로는 잘라서 열지 않는다. 직접 입력의 한도는 입력 칸의 maxlength와 같다.
  function validate(value) {
    if (!value || typeof value.text !== "string") throw new Error("missing text");
    const text = value.text.normalize("NFC").replace(/\r\n?/g, "\n");
    if (text.length > LIMIT) throw new Error("text too long");
    const pen = value.pen ? window.PenKit.normalize(penWithText(value.pen, text)) : null;
    if (value.font === PEN && !pen) throw new Error("missing pen");
    return { ...value, text, pen, layout: validLayout(value.layout) };
  }

  function failed() {
    $("[data-writing]").hidden = true;
    const example = $("[data-type-example]");
    if (example) example.hidden = true;
    const message = $("[data-writing-error]");
    message.hidden = false;
    message.querySelector("p").textContent = tr(
      "이 탭의 초안이 만료됐거나 링크를 읽을 수 없어요. 원래 탭으로 돌아가 결과 링크를 다시 복사해 주세요. 기기에 저장한 내용은 그대로예요.",
      "This draft is unavailable or the link is incomplete. Return to the original tab and copy the result link again. Your saved work is unchanged."
    );
  }

  // 같은 문서의 새 결과 주소를 열 때 이전 편집기·손글씨·저장 타이머를 재사용하지 않는다.
  function open(mount) {
    Apps.applyNoFont();
    // 내부 바로가기는 주소의 #from이나 공유 내용을 지우지 않는다.
    document.querySelectorAll(".writing-skip").forEach(link => {
      link.addEventListener("click", event => {
        event.preventDefault();
        $(link.hash).focus();
      });
    });
    if (Apps.noFont.forced) {
      document.querySelectorAll(".writing-crumb, [data-writing-error] a, [data-memo-temporary] a").forEach(link => {
        link.search = new URL(bareURL()).search;
      });
    }
    window.addEventListener("hashchange", () => {
      if (special(initialHash) || special(location.hash)) location.reload();
    });
    const work = $("[data-writing]");
    function ready(raw, source) {
      if (location.hash !== initialHash) return;
      let data = null;
      try {
        if (source !== "local") data = validate(raw);
      } catch {
        failed();
        return;
      }
      work.hidden = false;
      work.dataset.source = source;
      mount(data, source);
    }
    if (isResult(initialHash)) {
      work.hidden = true;
      Tools.unpack(prefix, initialHash).then(data => ready(data, "link"), failed);
    } else if (initialHash.startsWith(TAB)) {
      let draft;
      try {
        draft = Tools.receive();
      } catch {
        failed();
        return;
      }
      ready(draft, "tab");
    } else if (special(initialHash)) {
      failed();
    } else {
      ready(null, "local");
    }
  }

  function updateTab(data) {
    if (!initialHash.startsWith(TAB) || location.hash !== initialHash) return false;
    try {
      return Tools.update(data);
    } catch {
      return false;
    }
  }

  function register(data, id) {
    if (!data || !data.pen) return "";
    window.PenKit.register(data.pen, id);
    const button = $('[data-font-choices] [data-font="handwriting"]');
    if (button) button.hidden = false;
    return id;
  }

  function keyboard(editor, show, enter = true) {
    const toggle = $("[data-keyboard-toggle]");
    const board = $("[data-keyboard]");
    const wrap = $("[data-keyboard-wrap]") || board;
    let keys;
    function display(enabled) {
      wrap.hidden = !enabled;
      toggle.setAttribute("aria-expanded", String(enabled));
      if (enabled && !keys) keys = Apps.createKeyboard(board, { editor, font: "sprite-system", enter });
      if (enabled && window.matchMedia("(pointer: coarse)").matches) {
        editor.field.setAttribute("inputmode", "none");
      } else {
        editor.field.removeAttribute("inputmode");
      }
    }
    toggle.addEventListener("click", () => display(wrap.hidden));
    const legend = wrap.querySelector(".kk-legend");
    if (legend) {
      const initial = legend.querySelector("li:first-child span");
      const final = legend.children[2];
      function updateLegend() {
        const two = editor.ime.getLayout() === "dubeol";
        initial.textContent = two ? tr("자음", "Consonant") : tr("초성", "Initial");
        final.hidden = two;
      }
      editor.subscribe((_, state, reason) => {
        if (reason === "layout") updateLegend();
      });
      updateLegend();
    }
    display(show);
    return keys;
  }

  function clearButton(editor) {
    const button = $("[data-write-clear]");
    const label = button.textContent;
    let timer;
    function reset() {
      clearTimeout(timer);
      timer = null;
      button.textContent = label;
      button.classList.remove("k-btn--red");
    }
    button.addEventListener("click", () => {
      if (timer) {
        reset();
        editor.setValue("");
        editor.focus();
      } else {
        button.textContent = tr("한 번 더 눌러 지우기", "Press again to clear");
        button.classList.add("k-btn--red");
        timer = setTimeout(reset, 3000);
      }
    });
    button.addEventListener("blur", reset);
  }

  function pressGroup(selector, attr, value) {
    document.querySelectorAll(selector + " [" + attr + "]").forEach(button => {
      button.setAttribute("aria-pressed", String(button.getAttribute(attr) === value));
    });
  }

  function downloadText(text) {
    const name = location.pathname.split("/").pop().replace(".html", "");
    const stamp = new Date().toISOString().slice(0, 16).replace(/[-:T]/g, "");
    Tools.download(new Blob([text], { type: "text/plain;charset=utf-8" }), name + "-" + stamp + ".txt");
  }

  // 받는 사람에게 열릴 화면, 원본 포함 여부, 복사된 주소를 한곳에 둔다.
  function setupShare() {
    const box = $("[data-writing-share]");
    box.innerHTML = `
      <summary></summary>
      <p>${prefix === "m1" ? tr("받는 사람은 먼저 읽기 전용 메모를 보고 사본을 편집할 수 있어요.", "The note opens in reading mode. Recipients can edit a copy.") :
        prefix === "s1" ? tr("받는 사람의 전광판에 이 글과 표시 설정이 열려요.", "The sign opens with this text and your display settings.") :
        tr("받는 사람의 입력기에 이 글이 열려요.", "The keyboard opens with your text.")}</p>
      <p>${tr("글은 서버에 저장하지 않아요. 링크를 가진 사람은 글을 읽고 복사할 수 있어요.", "Text stays out of server storage. Anyone with the link can read and copy the text.")}</p>
      <div class="writing-consent" data-share-options hidden>
        <label><input type="checkbox" data-share-pen> <span>${tr("손글씨 원본도 포함", "Include handwriting originals")}</span></label>
        <p data-share-source></p>
      </div>
      <div class="app-actions">
        <button type="button" class="k-btn k-btn--primary" data-share></button>
        <button type="button" class="k-btn" data-share-tool>${tr("도구 주소만 복사", "Copy tool link only")}</button>
      </div>
      <div class="writing-result" data-share-result hidden>
        <input data-share-url type="text" readonly aria-label="${tr("공유 주소", "Share link")}">
        <a data-share-open target="_blank" rel="noopener noreferrer">${tr("받는 화면 보기 ↗", "Preview link ↗")}</a>
      </div>
      <div class="writing-pen-files" data-pen-files hidden>
        <p>${tr("원본 파일에는 문장과 글꼴 이름, 설정, 그린 그림이 모두 들어가요.",
          "The project file includes your text, font name, settings and all drawings.")}</p>
        <button type="button" class="writing-quiet" data-download-pen>${tr("손글씨 원본 파일 받기 (.json)", "Download handwriting project (.json)")}</button>
        <button type="button" class="writing-quiet" data-send="font-file.html">${tr("이 손글씨로 글꼴 파일 만들기 →", "Create a font file with this handwriting →")}</button>
      </div>`;
  }

  const asLine = text => text.replace(/\n+/g, " ");

  // 편집기의 실제 선택을 읽는다. 글 복사, 파일, 저장, 다른 도구로 보내기는 늘 원문 전체를 쓴다.
  function passage(editor, changed) {
    const target = $("[data-send-part]");
    if (!editor || !target) return null;
    const pick = $("[data-pick-text]");
    const hint = $("[data-pick-hint]");
    const initial = { pick: pick.textContent, hint: hint.textContent, target: target.textContent };
    const page = target.dataset.send;
    const field = editor.field;
    let picking = false;
    let start = null;
    let lastRange = "";
    let lastState;

    function partial() {
      return field.selectionStart < field.selectionEnd &&
        (field.selectionStart > 0 || field.selectionEnd < field.value.length);
    }

    function selectedHint() {
      const text = field.value.slice(field.selectionStart, field.selectionEnd);
      const count = page === "sign.html" ? asLine(text).length : Array.from(KkuLetters.letters(text)).length;
      const limit = Tools.textLimits[page];
      const label = page === "sign.html" ? tr("전광판 한 줄", "LED sign") : tr("제목 문구만", "Title text only");
      return label + " · " + count + " / " + limit + tr("자", " characters") +
        (count > limit ? tr(" · 선택을 줄여 주세요.", " · Select less text.") : "");
    }

    function render() {
      const selected = partial();
      const range = selected ? field.selectionStart + ":" + field.selectionEnd : "";
      if (range !== lastRange) changed();
      lastRange = range;
      const state = [picking, start, range, !field.value].join("/");
      if (state === lastState) return;
      lastState = state;
      pick.disabled = !field.value;
      pick.textContent = picking ? tr("선택 취소", "Cancel selection") :
        selected ? tr("선택 해제", "Clear selection") : initial.pick;
      hint.textContent = picking
        ? start === null ? tr("보낼 글의 시작을 누르세요.", "Tap where the text starts.")
          : tr("마지막 글자 뒤를 누르세요.", "Tap just after the last character.")
        : selected ? selectedHint() : initial.hint;
      target.disabled = picking || !field.value;
      target.classList.toggle("has-selection", selected);
      target.textContent = !selected ? initial.target :
        page === "sign.html" ? tr("선택한 글만 전광판에 띄우기", "Show selection on LED sign") :
          tr("선택한 글만 제목으로 보내기", "Animate selected text");
    }

    function point(index) {
      if (start === null) {
        start = index;
        editor.root.classList.add("is-picking");
        editor.setSelection(index, index);
      } else if (start === index) {
        // 같은 곳을 두 번 누른 뒤 전체가 보내지는 일을 막는다.
        hint.textContent = tr("한 글자 이상 떨어진 곳을 누르세요.", "Tap a different position to select at least one character.");
      } else {
        const anchor = start;
        stop();
        editor.setSelection(Math.min(anchor, index), Math.max(anchor, index), index < anchor ? "backward" : "forward");
      }
    }
    function stop() {
      if (!picking) return;
      picking = false;
      start = null;
      editor.root.classList.remove("is-picking");
      editor.pickPoint(null);
      render();
    }
    pick.addEventListener("click", () => {
      if (picking) return stop();
      if (partial()) return editor.setSelection(field.selectionEnd, field.selectionEnd);
      changed();
      picking = true;
      editor.pickPoint(point);
      render();
    });
    field.addEventListener("focus", stop);
    document.addEventListener("keydown", event => { if (event.key === "Escape") stop(); });
    editor.subscribe((_, state, reason) => {
      if (reason === "input" || reason === "history" || reason === "set") stop();
      render();
    });
    render();
    return {
      page,
      read(text) {
        if (!partial()) return text;
        // 글자소 중간을 가리키는 선택은 넓히거나 잘라서 보내지 않는다.
        let cursor = 0;
        const { selectionStart: a, selectionEnd: b } = field;
        for (const letter of window.KkuLetters.letters(text)) {
          const end = cursor + letter.length;
          if ((cursor < a && a < end) || (cursor < b && b < end)) return null;
          if (end === b) return text.slice(a, b);
          cursor = end;
        }
        return null;
      }
    };
  }

  /* snapshot()은 표시 중인 글과 옵션만 반환한다. pen은 선택된 손글씨가 있을 때에만 담는다.
   * 같은 탭에서 건넬 때와 원본을 넣기로 한 결과 링크에만 그 값을 사용한다. */
  function actions({ editor, snapshot, address, edit, beforeSend }) {
    const status = $("[data-write-status]");
    const manual = $("[data-copy-fallback]");
    const sharing = !edit;
    if (sharing) setupShare();
    const consent = $("[data-share-pen]");
    const result = $("[data-share-result]");
    const preview = $("[data-sign-preview]");
    const copyButton = $("[data-write-copy]");
    const copyLabel = copyButton.textContent;
    const needsText = document.querySelectorAll('[data-write-copy], [data-write-download], [data-write-clear], [data-send]:not([data-send="font-file.html"]), [data-share], [data-memo-image]');
    let revision = 0;
    let latest = null;
    let previousPen, previousConsent;
    let copiedTimer;
    let pendingLine = null;
    function tell(message) {
      status.textContent = message;
    }

    function closePreview() {
      pendingLine = null;
      if (preview) preview.hidden = true;
    }
    const selection = passage(editor, () => {
      closePreview();
      tell("");
    });
    if (preview) {
      $("[data-cancel-line]").addEventListener("click", () => {
        closePreview();
        $('[data-send="sign.html"]:not([data-confirm-line])').focus();
      });
    }

    function current() {
      if (editor) editor.ime.commit();
      return snapshot();
    }

    function invalidate() {
      revision += 1;
      if (copiedTimer) {
        clearTimeout(copiedTimer);
        copiedTimer = null;
        copyButton.textContent = copyLabel;
      }
      if (!manual.hidden) {
        manual.hidden = true;
        manual.value = "";
      }
      if (status.textContent) tell("");
      closePreview();
      const data = snapshot();
      if (latest === null || Boolean(latest) !== Boolean(data.text)) {
        needsText.forEach(button => { button.disabled = !data.text; });
      }
      latest = data.text;
      if (!sharing) return;
      if (!result.hidden) {
        result.hidden = true;
        $("[data-share-url]").value = "";
        $("[data-share-open]").removeAttribute("href");
      }
      // 입력할 때마다 수천 개의 그림을 다시 세거나 공유 화면의 글을 덮지 않는다.
      if (!data.pen) consent.checked = false;
      if (previousPen === data.pen?.cells && previousConsent === consent.checked) return;
      previousPen = data.pen?.cells;
      previousConsent = consent.checked;
      $("[data-share-options]").hidden = !data.pen;
      $("[data-pen-files]").hidden = !data.pen;
      $("[data-writing-share] summary").textContent = data.pen
        ? tr("링크 공유와 글꼴 파일", "Share and save a font")
        : tr("링크로 공유", "Share a link");
      if (data.pen) {
        const n = Object.keys(data.pen.cells).length;
        $("[data-share-source]").textContent = consent.checked
          ? tr("글꼴 이름, 조립 설정, 그린 그림 " + n + "개가 모두 들어가요. 받는 사람이 그림을 다시 쓸 수 있어요.",
            "The font name, settings and all " + n + " drawings can be reused by recipients.")
          : tr("선택하지 않으면 그림과 이름을 보내지 않아요. 글은 기본 글꼴로 열려요.",
            "Unchecked, the link leaves out drawings and the font name. Text opens in the default font.");
      }
      $("[data-share]").textContent = data.pen
        ? consent.checked ? tr("손글씨 포함 링크 복사", "Copy with drawings") : tr("글만 담은 링크 복사", "Copy text-only link")
        : tr("결과 링크 복사", "Copy result link");
    }

    async function copy(value, link, token = revision) {
      const copied = await Tools.copy(value);
      if (token !== revision) return;
      if (link) {
        $("[data-share-url]").value = value;
        $("[data-share-open]").href = value;
        result.hidden = false;
      }
      if (copied) {
        tell(link ? tr("링크를 복사했어요.", "Link copied.") : tr("글을 복사했어요.", "Text copied."));
        if (!link) {
          copyButton.textContent = tr("복사됨", "Copied");
          copiedTimer = setTimeout(() => {
            copiedTimer = null;
            copyButton.textContent = copyLabel;
          }, 1600);
        }
      } else {
        const field = link ? $("[data-share-url]") : manual;
        field.value = value;
        field.hidden = false;
        field.focus();
        field.select();
        tell(tr("자동 복사를 사용할 수 없어요. 선택한 내용을 직접 복사해 주세요.", "Automatic copy unavailable. Copy the selection manually."));
      }
    }

    async function share(toolOnly) {
      const data = current();
      invalidate();
      const token = revision;
      if (toolOnly) {
        await copy(bareURL(), true, token);
        return;
      }
      if (data.pen && !consent.checked) {
        delete data.pen;
        delete data.font;
      }
      let url;
      try {
        const hash = address ? await address(data) : await Tools.pack(prefix, data);
        url = bareURL() + hash;
      } catch {
        if (token === revision) tell(tr(
          "링크로 담기 어렵습니다. 글을 줄이거나 글만 공유해 보세요. 파일로 내려받을 수도 있어요.",
          "This result does not fit a link. Shorten the text, send text only or download a file."
        ));
        return;
      }
      if (token === revision) await copy(url, true, token);
    }

    function deliver(page, payload) {
      Tools.sendText(page, payload, tell, Apps.noFont.active, beforeSend);
    }

    function send(page, confirmed) {
      if (confirmed) {
        // 초점이 버튼으로 옮겨간 뒤에도 방금 확인한 문구만 보낸다.
        if (pendingLine) deliver(page, pendingLine);
        return;
      }
      const data = current();
      if (selection?.page === page) {
        data.text = selection.read(data.text);
        if (data.text === null) {
          tell(tr("글자 중간이 선택됐어요. 한 글자 단위로 다시 골라 주세요.", "Select whole characters and try again."));
          return;
        }
      }
      if (page === "title.html") {
        deliver(page, { text: data.text });
        return;
      }
      const payload = edit ? data : { text: data.text };
      if (!edit && page !== "font-file.html") payload.layout = data.layout;
      if (data.pen) payload.pen = data.pen;
      else if (pictureFonts.has(data.font)) payload.font = data.font;
      if (page === "sign.html") {
        const line = asLine(data.text);
        payload.text = line;
        if (data.pen) payload.pen = penWithText(data.pen, line);
        if (line !== data.text) {
          const error = Tools.textError(page, line, Apps.noFont.active);
          if (error) return tell(error);
          const sample = preview.querySelector("font-kku");
          window.FontKku.refresh(sample, { text: line });
          if (data.pen) {
            window.PenKit.register(payload.pen, "pen-preview");
            window.PenKit.apply(sample, "pen-preview");
          } else {
            if (sample.hasAttribute("jamo-set")) window.PenKit.clear(sample);
            sample.setAttribute("font", pictureFonts.has(data.font) ? data.font : "pixel");
          }
          pendingLine = payload;
          preview.hidden = false;
          preview.querySelector("[data-confirm-line]").focus();
          return;
        }
      }
      deliver(page, payload);
    }

    copyButton.addEventListener("click", () => {
      const text = current().text;
      invalidate();
      copy(text, false);
    });
    $("[data-write-download]").addEventListener("click", () => {
      downloadText(current().text);
      tell(tr("유니코드 글을 .txt로 내려받았어요.", "Downloaded Unicode text as .txt."));
    });
    document.querySelectorAll("[data-send]").forEach(button => {
      button.addEventListener("click", () => send(button.dataset.send, button.hasAttribute("data-confirm-line")));
    });
    if (sharing) {
      consent.addEventListener("change", invalidate);
      $("[data-share]").addEventListener("click", () => share(false));
      $("[data-share-tool]").addEventListener("click", () => share(true));
      $("[data-download-pen]").addEventListener("click", () => {
        const { pen } = current();
        if (pen) Tools.download(new Blob([JSON.stringify(pen)], { type: "application/json" }), "handwriting.json");
      });
    }
    if (editor) editor.subscribe(text => {
      if (text !== latest) invalidate();
    });
    invalidate();
    return { invalidate, tell };
  }

  window.FontKkuWriting = {
    tr, open, updateTab, register, validLayout, penWithText, pressGroup, restoreFont, fontPicker,
    keyboard, clearButton, actions, downloadText, LIMIT, SIGN_LIMIT, PEN
  };
})();
