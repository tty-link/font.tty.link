/* 입력 칸과 저장본의 길이는 같은 글자 단위로 센다. 원문을 정규화해서 덮어쓰지 않는다. */
(function () {
  "use strict";
  const segmenter = typeof Intl.Segmenter === "function" && new Intl.Segmenter("ko", { granularity: "grapheme" });

  function* letters(text) {
    if (segmenter) {
      for (const item of segmenter.segment(text)) yield item.segment;
    } else {
      // 분절기를 쓸 수 없어도 조합형 한글은 합칠 수 있는 범위까지 한 음절로 둔다.
      let group = "";
      for (const part of text) {
        if (group && Array.from((group + part).normalize("NFC")).length > 1) {
          yield group;
          group = "";
        }
        group += part;
      }
      if (group) yield group;
    }
  }

  function prefix(text, limit) {
    if (text.length <= limit) return text;
    let end = 0;
    for (const letter of letters(text)) {
      if (limit-- <= 0) return text.slice(0, end);
      end += letter.length;
    }
    return text;
  }

  // 부분 선택을 넓히지 않는다. 한글 조합이나 이모지 한가운데를 가리키면 다시 선택할 때까지 보내지 않는다.
  function selected(text, field) {
    const { selectionStart: a, selectionEnd: b } = field;
    if (a === b || (a === 0 && b === text.length)) return text;
    let cursor = 0;
    for (const letter of letters(text)) {
      const end = cursor + letter.length;
      if ((cursor < a && a < end) || (cursor < b && b < end)) return null;
      if (end === b) return text.slice(a, b);
      cursor = end;
    }
    return null;
  }

  function bind(field, draw) {
    const limit = Number(field.dataset.maxLetters);
    let composing = false;
    let notice;
    function update(event) {
      if (composing || event.isComposing) return;
      const value = field.value;
      if (prefix(value, limit) !== value) {
        // 가운데 붙여넣을 때 삽입 지점 뒤에 있던 글은 남긴다.
        const cursor = field.selectionEnd ?? value.length;
        const rest = prefix(value.slice(cursor), limit);
        const head = prefix(value.slice(0, cursor), limit - Array.from(letters(rest)).length);
        field.value = head + rest;
        field.setSelectionRange(head.length, head.length);
        if (!notice) {
          notice = document.createElement("small");
          notice.setAttribute("role", "status");
          field.after(notice);
        }
        notice.textContent = limit + "자까지 입력할 수 있어요. 넘친 글은 들어가지 않았어요.";
      } else if (notice) notice.textContent = "";
      draw();
    }
    field.addEventListener("compositionstart", () => { composing = true; });
    field.addEventListener("compositionend", event => { composing = false; update(event); });
    field.addEventListener("input", update);
  }

  window.KkuLetters = { letters, prefix, selected, bind };
})();
