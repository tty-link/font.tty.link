/* 작품별로 사용자가 옮길 수 있는 칸만 읽는다. 신청서·연락처, 그림판, 다른 페이지는 읽지 않는다. */
(function () {
  "use strict";
  const editions = Array.from({length: 12}, (_, i) => String(i + 1).padStart(2, "0"));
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
    ["festival-route.html", ["야시장·별 관측소 위치", ["#route-start", 24], ["#route-end", 24]]],
    ["exhibit-labels.html", ["작품 정보·글꼴 선택", ["#piece", 24], ["#artist", 18], ["#material", 24],
      ["#description", 80], ["#face", ["0", "1", "2"]]]],
    ["book-club.html", ["모임 이름·이번 달과 다음 달 제목", ["#club", 12], ["#current", 18], ["#next", 18]]],
    ["caption-proof.html", ["두 자막·화면 비율·보는 장면", ["#before", 36], ["#correction", 36],
      ["#format", ["landscape", "portrait"]], ["#phase", ["before", "correction"]]]],
    ["postmark.html", ["도장 글씨·한마디·두 판 번호", ["#stamp-word", 4], ["#message", 18],
      ["#left", editions], ["#right", editions]]],
    ["final-sound.html", ["문장·찾을 글자 조건", ["#sentence", 18], ["#mission", ["any", "pair", "none"]]]]
  ]);

  function label(file) {
    return specs.get(file)?.[0] || "";
  }

  function valid(file, values) {
    const fields = specs.get(file)?.slice(1);
    return Boolean(fields && Array.isArray(values) && values.length === fields.length &&
      fields.every(([, max], i) => typeof values[i] === "string" &&
        (Array.isArray(max) ? max.includes(values[i]) : KkuLetters.prefix(values[i], max) === values[i])));
  }

  function read(file, doc, previous) {
    if (!doc || !specs.has(file)) return null;
    const source = new URL(doc.baseURI);
    source.hash = "";
    if (source.href !== new URL("./examples/" + file, location.href).href) return null;
    // 로드 도중에 다시 글꼴을 바꾸거나 복사해도 아직 손대지 않은 칸은 이전 값을 쓴다.
    const restoring = doc.readyState === "loading" && valid(file, previous);
    const values = specs.get(file).slice(1).map(([selector], i) => {
      const field = doc.querySelector(selector);
      return restoring && !field?.hasAttribute("data-remix-edited") ? previous[i] : field?.value;
    });
    return valid(file, values) ? values : null;
  }

  function warning(file, values) {
    const draft = file === "weekly-menu.html" && values &&
      (!values[0].trim() || !/^[1-9][0-9]{0,8}$/.test(values[1]));
    return draft ? "메뉴 초안으로 저장합니다. 인쇄 전에 빵 이름을 적고 가격은 쉼표 없이 1원부터 숫자로 입력하세요." : "";
  }

  // 작품 자체의 입력 핸들러가 미리보기와 내보낸 문서에서 똑같이 그린다.
  // '<'로 script를 닫거나 입력한 경로가 CDN 주소로 치환되지 않게 한다.
  function apply(html, file, values) {
    if (!valid(file, values)) return html;
    const fields = specs.get(file).slice(1).map(([selector], i) => [selector, values[i]]);
    const data = JSON.stringify(fields).replace(/[</\u2028\u2029]/g, ch => "\\u" + ch.charCodeAt(0).toString(16).padStart(4, "0"));
    // 칠판처럼 입력 칸 다음에 런타임이 오는 작품도 있다. 칸이 생기기 전부터 입력을
    // 구분하고, 빵집 메뉴가 내려받기용 서식을 복제하기 전에 일회용 스크립트를 뺀다.
    const script = `<script>
  (() => {
    const fields = ${data};
    function edited(event) {
      if (fields.some(([selector]) => event.target.matches?.(selector))) event.target.dataset.remixEdited = "";
    }
    document.addEventListener("input", edited, true);
    document.addEventListener("DOMContentLoaded", () => {
      document.removeEventListener("input", edited, true);
      for (const [selector, value] of fields) {
        const field = document.querySelector(selector);
        if (!field) continue;
        if (field.hasAttribute("data-remix-edited")) delete field.dataset.remixEdited;
        else if (field.value !== value) field.value = value;
        else continue;
        field.dispatchEvent(new Event("input", { bubbles: true }));
      }
    });
    document.currentScript.remove();
  })();
</script>
`;
    const head = html.indexOf("</head>");
    const end = head < 0 ? html.lastIndexOf("</body>") : head;
    return end < 0 ? html + script : html.slice(0, end) + script + html.slice(end);
  }

  window.FontKkuShowcase.inputs = { label, valid, read, warning, apply };
})();
