(function () {
  "use strict";

  window.FontKkuDemo.renderNav("terminal");

  const input = document.querySelector("[data-banner-input]");
  const output = document.querySelector("[data-bot-preview]");
  const lines = document.querySelector("[data-banner-line]");
  const picker = document.querySelector("[data-banner-picker]");
  const keys = document.querySelector("[data-banner-keys]");
  const count = document.querySelector("[data-banner-count]");
  const manual = document.querySelector("[data-copy-manual]");
  const error = document.querySelector("[data-banner-error]");
  const plain = document.querySelector('[data-copy="#banner-output"]');
  const fenced = document.querySelector("[data-banner-fenced]");
  const original = document.querySelector("[data-banner-original]");
  const download = document.querySelector("[data-banner-download]");
  let messages = [];

  function banner(text) {
    return window.FontKku.renderText(text).join("\n");
  }

  function choose(index) {
    const text = messages[index] || "";
    lines.selectedIndex = index;
    manual.hidden = true;
    error.textContent = "";
    output.textContent = text ? banner(text) : "";
    output.setAttribute("aria-label", text ? text + " 두 줄 배너" : "빈 배너");
    output.scrollLeft = 0;
    count.textContent = text ? "문구 " + (index + 1) + " / " + messages.length : "문구를 적어 주세요";
    plain.disabled = fenced.disabled = original.disabled = download.disabled = !text;
  }

  // 입력 중에는 고친 줄을, 예시를 불러오면 첫 줄을 연다. 빈 줄만 건너뛰고 나머지 공백은 살린다.
  function build(cursor) {
    const current = input.value.slice(0, cursor).split("\n").length - 1;
    let index = 0;
    messages = [];
    lines.replaceChildren();
    input.value.split("\n").forEach(function (text, row) {
      if (!text.trim()) return;
      if (row <= current) index = messages.length;
      messages.push(text);
      lines.add(new Option(text, String(row)));
    });
    keys.hidden = picker.hidden = messages.length < 2;
    choose(messages.length ? index : -1);
  }

  function move(step) {
    if (messages.length > 1) choose((lines.selectedIndex + step + messages.length) % messages.length);
  }

  KkuLetters.bind(input, function () { build(input.selectionStart); });
  document.querySelectorAll("[data-banner-preset], [data-banner-program]").forEach(function (button) {
    button.addEventListener("click", function () {
      input.value = button.hasAttribute("data-banner-program") ?
        "10시 책 장터\n12시 낭독회\n16시 문 닫아요" : button.textContent;
      build(0);
    });
  });
  lines.addEventListener("change", function () { choose(lines.selectedIndex); });
  document.querySelector("[data-banner-prev]").addEventListener("click", function () { move(-1); });
  document.querySelector("[data-banner-next]").addEventListener("click", function () { move(1); });
  output.addEventListener("keydown", function (event) {
    if (picker.hidden || event.defaultPrevented || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey ||
        event.isComposing || !["ArrowUp", "ArrowDown"].includes(event.key)) return;
    event.preventDefault();
    move(event.key === "ArrowUp" ? -1 : 1);
  });
  original.addEventListener("click", function () {
    window.FontKkuSite.copyText(messages[lines.selectedIndex], original);
  });
  fenced.addEventListener("click", function () {
    window.FontKkuSite.copyText("```\n" + output.textContent + "\n```", fenced);
  });
  download.addEventListener("click", function () {
    const text = messages.map(function (value) {
      return value + "\n" + banner(value);
    }).join("\n\n") + "\n";
    error.textContent = "";
    try {
      KkuTools.download(new Blob([text], { type: "text/plain;charset=utf-8" }), "폰꾸-배너.txt");
    } catch (_) {
      error.textContent = "파일을 만들 수 없어요. 문구를 하나씩 복사하세요.";
    }
  });
  build(0);
})();
