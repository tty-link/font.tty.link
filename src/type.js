/* 빈 입력기에서 시작한다. 예문도 실제 자판을 거쳐 현재 커서에 넣는다. */
(function () {
  "use strict";

  const Apps = window.FontKkuApps;
  const W = window.FontKkuWriting;
  const { tr } = W;
  const $ = selector => document.querySelector(selector);
  window.FontKkuDemo.renderNav("apps");

  W.open((data, source) => {
    const returned = KkuTools.takeReturn();
    if (typeof returned?.text === "string" && returned.text.length <= W.LIMIT) {
      data = { ...data, text: returned.text, layout: W.validLayout(returned.layout) };
    }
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
      if (source === "tab") return W.updateTab(snapshot());
      const { text, layout } = snapshot();
      return KkuTools.remember({ text, layout });
    }
    const actions = W.actions({ editor, snapshot, beforeSend: remember });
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
