/* 메모장. 내 메모는 기존 브라우저 저장소를 쓴다. 받은 글은 탭의 별도 초안으로 연다.
 * 공유 링크는 읽기 화면만 만들며 명시적으로 사본을 열기 전에는 저장소에 쓰지 않는다. */
(function () {
  "use strict";

  const Apps = window.FontKkuApps;
  const W = window.FontKkuWriting;
  const { tr } = W;
  const $ = selector => document.querySelector(selector);
  const STORAGE_KEY = "font-kku-memo";
  const FONTS = { "sprite-system": "", pixel: "", dojang: "paper", chalk: "board" };
  const SIZES = ["24", "34", "46"];

  window.FontKkuDemo.renderNav("memo");

  function load() {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_KEY)) || {};
    } catch {
      return {};
    }
  }

  function normalize(value, penId) {
    const font = typeof value.font === "string" && Object.prototype.hasOwnProperty.call(FONTS, value.font) ? value.font :
      penId ? W.PEN : "sprite-system";
    return {
      text: typeof value.text === "string" ? value.text : "",
      font,
      size: SIZES.includes(String(value.size)) ? String(value.size) : "34",
      layout: W.validLayout(value.layout)
    };
  }

  // 폰꾸가 이미 배치한 벡터의 화면 좌표를 그대로 칠한다. 받아 쓸 수 있는 원본 경로,
  // 글꼴 이름, 문장 데이터는 그림에 넣지 않는다. 스크롤 밖의 줄도 포함한다.
  async function memoImage(paper, text) {
    const lines = [...paper.querySelectorAll("font-kku.kk-line, .memo-read font-kku")];
    if (!lines.length || lines.map(line => line.dataset.source).join("\n") !== text) throw new Error();
    const glyphs = [...paper.querySelectorAll(".kk-line [part=glyph], .memo-read [part=glyph]")];
    const first = lines[0].getBoundingClientRect();
    const last = lines[lines.length - 1].getBoundingClientRect();
    const padding = Math.ceil(parseFloat(getComputedStyle(lines[0]).fontSize) * .75);
    let width = padding * 4;
    for (const glyph of glyphs) width = Math.max(width, glyph.getBoundingClientRect().right - first.left);
    width = Math.ceil(width) + padding * 2;
    const height = Math.ceil(last.bottom - first.top) + padding * 2;
    const scale = Math.min(3, Math.floor(8192 / Math.max(width, height)), Math.floor(Math.sqrt(16000000 / (width * height))));
    if (!scale) throw new Error();
    const canvas = document.createElement("canvas");
    canvas.width = width * scale;
    canvas.height = height * scale;
    const context = canvas.getContext("2d");
    context.scale(scale, scale);
    context.fillStyle = "#fffdf6";
    context.fillRect(0, 0, width, height);
    context.translate(padding - first.left, padding - first.top);
    context.lineCap = "round";
    context.lineJoin = "round";
    context.textBaseline = "middle";
    for (const glyph of glyphs) {
      const paths = [...glyph.querySelectorAll("svg path")].filter(path => path.getClientRects().length);
      if (paths.length) {
        for (const path of paths) {
          const matrix = path.getScreenCTM();
          if (!matrix) throw new Error();
          const drawing = new Path2D();
          drawing.addPath(new Path2D(path.getAttribute("d")), matrix);
          const style = getComputedStyle(path);
          context.strokeStyle = style.stroke;
          context.lineWidth = parseFloat(style.strokeWidth);
          context.stroke(drawing);
        }
      } else {
        if (glyph.dataset.hangul === "true") throw new Error();
        const style = getComputedStyle(glyph);
        const box = glyph.getBoundingClientRect();
        context.fillStyle = style.color;
        context.font = style.fontWeight + " " + style.fontSize + " " + style.fontFamily;
        context.fillText(glyph.dataset.source, box.left, box.top + box.height / 2);
      }
    }
    const image = await new Promise(resolve => canvas.toBlob(resolve, "image/png"));
    if (!image) throw new Error();
    window.KkuTools.download(image, "handwriting-note.png");
  }

  W.open((data, source) => {
    const tab = source === "tab";
    const penId = W.register(data, "pen-memo");
    const state = normalize(data || load(), penId);
    const paper = $("[data-memo-paper]");
    const intro = $("[data-memo-intro]");
    const status = $("[data-memo-status]");

    function activePen() {
      return state.font === W.PEN ? penId : "";
    }

    function snapshot() {
      const result = { ...state };
      if (activePen()) result.pen = W.penWithText(data.pen, state.text);
      return result;
    }

    function setupActions(editor) {
      const actions = W.actions({ editor, snapshot, edit: !editor });
      const button = $("[data-memo-image]");
      button.addEventListener("click", async () => {
        if (editor) editor.ime.commit();
        try {
          await memoImage(paper, state.text);
          actions.tell(tr("문장을 PNG 그림으로 저장했어요. 손글씨 원본은 포함되지 않아요.",
            "Saved a PNG image without the original handwriting data."));
        } catch {
          actions.tell(tr("그림을 만들 수 없어요. 문장을 줄이거나 원문을 파일로 받아 주세요.",
            "Could not create an image. Shorten the text or download a text file."));
        }
      });
      return actions;
    }

    function tone() {
      if (FONTS[state.font]) paper.dataset.tone = FONTS[state.font];
      else paper.removeAttribute("data-tone");
      $("[data-memo-image]").hidden = !activePen();
    }

    if (source === "link") {
      intro.textContent = tr(
        "설치 없이 읽고 복사하세요. 사본을 열면 내 메모를 그대로 둔 채 이어 쓸 수 있어요.",
        "Read and copy without installing anything. Editing a copy leaves your saved note untouched."
      );
      tone();
      const view = document.createElement("article");
      view.className = "memo-read";
      view.style.fontSize = state.size + "px";
      view.lang = "ko";
      view.dataset.memoRead = "";
      for (const text of state.text.split("\n")) {
        const line = document.createElement("font-kku");
        line.textContent = text;
        line.setAttribute("wrap-unit", "glyph");
        line.setAttribute("size", state.size);
        if (activePen()) window.PenKit.apply(line, penId);
        else line.setAttribute("font", state.font);
        view.appendChild(line);
      }
      paper.appendChild(view);
      setupActions();
      window.FontKkuMemo = { state: snapshot, readOnly: true };
      return;
    }

    intro.textContent = tab
      ? tr("가져온 글에 한 줄 더 써 보세요. 메모를 완성하면 읽기 전용 링크로 보낼 수 있어요.",
        "Continue your draft here, then share a read-only link.")
      : tr("영문 자판으로도 한글을 쓸 수 있어요. 이 메모는 현재 브라우저에 자동으로 저장돼요.",
        "Write Korean on an English keyboard, even without a Korean font. This note saves in your browser.");
    $("[data-memo-temporary]").hidden = !tab;

    let timer;
    let saved = tab || state.text ? true : undefined;
    function renderStatus() {
      const count = Array.from(state.text).length;
      const place = tab ? tr("이 탭에 저장됨", "Saved in tab") : tr("기기에 저장됨", "Saved on device");
      const label = saved === undefined ? tr("새 메모", "New note") :
        saved === null ? tr("저장 중…", "Saving…") :
        saved ? place : tr("저장하지 못했어요. 파일로 받아 두세요.", "Could not save. Download a copy.");
      status.textContent = tr(count + "자", count + " chars") + " · " + label;
    }

    function save() {
      if (saved !== null) return;
      clearTimeout(timer);
      if (tab) {
        const draft = { ...state };
        if (penId) draft.pen = W.penWithText(data.pen, state.text);
        saved = W.updateTab(draft);
      } else {
        try {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
          saved = true;
        } catch {
          saved = false;
        }
      }
      renderStatus();
    }

    function queueSave() {
      saved = null;
      renderStatus();
      clearTimeout(timer);
      timer = setTimeout(save, 400);
    }
    window.addEventListener("pagehide", save);
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "hidden") save();
    });

    const editor = Apps.createEditor(paper, {
      multiline: true,
      font: activePen() ? "sprite-system" : state.font,
      penId: activePen(),
      layout: state.layout,
      value: state.text,
      label: tr("메모 본문", "Note text"),
      placeholder: tr("오늘 할 일", "Write a note"),
      maxLength: W.LIMIT,
      onChange(value) {
        if (value !== state.text) {
          state.text = value;
          queueSave();
        }
      }
    });

    const actions = setupActions(editor);
    Apps.bindImeControls(editor, document, layout => {
      state.layout = layout;
      queueSave();
      actions.invalidate();
    });

    function applyLook() {
      editor.setFont(activePen() ? "sprite-system" : state.font, activePen());
      editor.root.style.setProperty("--kk-editor-size", state.size + "px");
      tone();
      W.pressGroup("[data-font-choices]", "data-font", state.font);
      W.pressGroup("[data-sizes]", "data-size", state.size);
      editor.relayout();
    }

    for (const [group, attr] of [["font-choices", "font"], ["sizes", "size"]]) {
      $("[data-" + group + "]").addEventListener("click", event => {
        const button = event.target.closest("button[data-" + attr + "]");
        if (!button || button.hidden) return;
        state[attr] = button.dataset[attr];
        applyLook();
        queueSave();
        actions.invalidate();
      });
    }

    W.clearButton(editor);
    const keyboard = W.keyboard(editor, true);
    applyLook();
    renderStatus();
    window.FontKkuMemo = { editor, keyboard, state: snapshot, storageKey: STORAGE_KEY, readOnly: false };
  });
})();
