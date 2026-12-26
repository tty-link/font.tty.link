/* 작품별로 사용자가 옮길 수 있는 칸만 읽는다. 신청서·연락처, 그림판, 다른 페이지는 읽지 않는다. */
(function () {
  "use strict";
  const specs = new Map([
    ["moon-cinema.html", ["상영작·시작 시각", ['input[name="title"]', 18], ['input[name="start"]', 12]]],
    ["bakery-board.html", ["칠판 한마디", ["#slate-input", 20]]],
    ["picture-diary.html", ["날짜·제목·일기", ["#day", 10], ["#title-input", 14], ["#text-input", 96]]],
    ["dev-meetup-poster.html", ["구조도 글자", ["#glyph-input", 1]]],
    ["craft-class.html", ["수놓을 글", ["#hoop-input", 4]]],
    ["hangul-class.html", ["좋아하는 낱말", ["#word-input", 6]]],
    ["weekly-menu.html", ["빵 이름·가격", ["#bread-name", 24], ["#bread-price", 9]]],
    ["name-tag.html", ["이름표 글", ["#guest-name", 32]]],
    ["poetry-ticket.html", ["손님 이름", ["#ticket-name", 24]]],
    ["festival-route.html", ["야시장·별 관측소 위치", ["#route-start", 24], ["#route-end", 24]]]
  ]);

  function label(file) {
    return specs.get(file)?.[0] || "";
  }

  function valid(file, values) {
    const fields = specs.get(file)?.slice(1);
    return Boolean(fields && Array.isArray(values) && values.length === fields.length &&
      fields.every(([, max], i) => typeof values[i] === "string" && values[i].length <= max));
  }

  function read(file, doc) {
    if (!doc || !specs.has(file)) return null;
    const source = new URL(doc.baseURI);
    source.hash = "";
    if (source.href !== new URL("./examples/" + file, location.href).href) return null;
    const values = specs.get(file).slice(1).map(([selector]) => doc.querySelector(selector)?.value);
    return valid(file, values) ? values : null;
  }

  // 작품 자체의 입력 핸들러가 미리보기와 내보낸 문서에서 똑같이 그린다.
  // '<'로 script를 닫거나 입력한 경로가 CDN 주소로 치환되지 않게 한다.
  function apply(html, file, values) {
    if (!valid(file, values)) return html;
    const fields = specs.get(file).slice(1).map(([selector], i) => [selector, values[i]]);
    const data = JSON.stringify(fields).replace(/[</\u2028\u2029]/g, ch => "\\u" + ch.charCodeAt(0).toString(16).padStart(4, "0"));
    const script = "<script>\n" +
      "  document.addEventListener('DOMContentLoaded', () => {\n" +
      "    for (const [selector, value] of " + data + ") {\n" +
      "      const field = document.querySelector(selector);\n" +
      "      if (!field || field.value === value) continue;\n" +
      "      field.value = value;\n" +
      "      field.dispatchEvent(new Event('input', { bubbles: true }));\n" +
      "    }\n" +
      "  });\n" +
      "</script>\n";
    const end = html.lastIndexOf("</body>");
    return end < 0 ? html + script : html.slice(0, end) + script + html.slice(end);
  }

  window.FontKkuShowcase.inputs = { label, valid, read, apply };
})();
