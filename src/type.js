/* 빈 입력기에서 시작한다. 예문도 실제 자판을 거쳐 현재 커서에 넣는다. */
(function () {
  "use strict";

  const Apps = window.FontKkuApps;
  const W = window.FontKkuWriting;
  const { tr } = W;
  const $ = selector => document.querySelector(selector);
  window.FontKkuDemo.renderNav("apps");

  // 메모나 전광판으로 보낸 뒤 뒤로가기로 돌아올 때만 원래 줄바꿈과 배열을 되살린다.
  // 방문 기록에는 임의 번호만 둔다. 같은 주소를 새로 연 사람에게는 빈 입력기가 열린다.
  const RETURN_KEY = "font-kku:type-return:";
  function takeReturn() {
    const token = history.state?.typeReturn;
    if (!token) return null;
    try {
      const draft = JSON.parse(sessionStorage.getItem(RETURN_KEY + token));
      sessionStorage.removeItem(RETURN_KEY + token);
      history.replaceState({ ...history.state, typeReturn: null }, "");
      if (typeof draft?.text === "string" && draft.text.length <= W.LIMIT) {
        return { text: draft.text, layout: W.validLayout(draft.layout) };
      }
    } catch { /* 탭 저장소가 비활성화되면 열려는 주소의 내용만 쓴다. */ }
    return null;
  }

  W.open((data, source) => {
    const returned = takeReturn();
    if (returned) data = { ...data, ...returned };
    window.addEventListener("pageshow", event => {
      if (event.persisted) takeReturn();
    });
    const penId = W.register(data, "pen-type");
    const editor = Apps.createEditor($("[data-type-editor]"), {
      multiline: true,
      font: "sprite-system",
      penId,
      layout: data ? data.layout : "dubeol",
      value: data ? data.text : "",
      label: tr("한글 입력", "Type Korean"),
      placeholder: tr("여기에 써 보세요", "Type here"),
      maxLength: W.LIMIT
    });
    const keyboard = W.keyboard(editor, true);
    // 좁은 화면에서도 자판 아래로 스크롤하지 않고 바로 복사한다.
    const small = matchMedia("(max-width: 910px)");
    const copyButton = $("[data-type-copy]");
    function placeCopy() {
      if (small.matches) $(".type-meta").append(copyButton);
      else $(".type-buttons").prepend(copyButton);
    }
    placeCopy();
    small.addEventListener("change", placeCopy);
    function snapshot() {
      const current = { text: editor.getValue(), layout: editor.ime.getLayout() };
      if (penId) current.pen = W.penWithText(data.pen, current.text);
      return current;
    }
    function remember() {
      if (source === "tab") {
        W.updateTab(snapshot());
        return;
      }
      try {
        const token = crypto.getRandomValues(new Uint32Array(3)).join("-");
        const { text, layout } = snapshot();
        sessionStorage.setItem(RETURN_KEY + token, JSON.stringify({ text, layout }));
        history.replaceState({ ...history.state, typeReturn: token }, "");
      } catch { /* 건넨 내용은 이미 다음 화면에서 열 수 있다. */ }
    }
    const actions = W.actions({ editor, snapshot, onSend: remember });
    W.clearButton(editor);

    function count(text) {
      const n = Array.from(text).length;
      $("[data-type-status]").textContent = text.length >= W.LIMIT
        ? tr("입력 한도에 도달했어요.", "Character limit reached.")
        : tr(n + "자", n + " characters");
    }

    function keys() {
      return editor.ime.getLayout() === "dubeol" ? "gksrmf" : "jfs";
    }

    function example() {
      const chars = keys();
      const row = $("[data-type-keys]");
      const sample = window.FontKkuIme.convert(chars, editor.ime.getLayout());
      row.replaceChildren();
      for (const key of chars) {
        const cap = document.createElement("kbd");
        cap.textContent = key;
        row.appendChild(cap);
      }
      window.FontKku.refresh($("[data-type-sample]"), { text: sample });
      $("[data-type-example]").setAttribute("aria-label", tr(
        "예문 넣기. " + chars + " 키로 " + sample,
        "Insert example. Type " + chars + " for " + sample
      ));
    }

    $("[data-type-example]").addEventListener("click", () => {
      const ime = editor.ime;
      ime.commit();
      editor.focus();
      ime.setMode("hangul");
      for (const key of keys()) ime.feed(key);
      ime.commit();
    });
    Apps.bindImeControls(editor, document, () => {
      example();
      actions.invalidate();
    });
    editor.subscribe(count);
    count(editor.getValue());
    example();
    if (source === "local" && !matchMedia("(pointer: coarse)").matches && editor.root.getBoundingClientRect().top < innerHeight) {
      editor.focus();
    }
    window.FontKkuType = { editor, keyboard };
  });
})();
