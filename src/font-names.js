/* 이름은 패키지가 정한다. 0.1.5에는 lineup이 없어 같은 판의 글꼴·꾸밈 표를 읽는다.
 * auto는 CSS 파일명이 아니다. default·classic은 명시한 sebul이고 셋을 섞지 않는다. */
(function () {
  "use strict";

  var aliases = new Map([["default", "sebul"], ["classic", "sebul"], ["gothic2", "gothic"], ["sebeolsik", "auto"]]);

  function canonical(value) {
    var id = (value || "auto").trim().toLowerCase();
    return aliases.get(id) || id;
  }

  function entry(id) {
    // 갤러리는 방문자가 한글로 검색할 때에만 이름표를 읽는다.
    var table = window.FontKkuThemes?.lineup?.entries;
    return table && Object.hasOwn(table, id) ? table[id] : null;
  }

  function name(id) {
    id = canonical(id);
    var themes = window.FontKkuThemes;
    return entry(id)?.name || themes?.fonts[id]?.name || themes?.looks[id]?.name ||
      (id === "auto" ? "기본 세벌식" : id);
  }

  function words(id) {
    id = canonical(id);
    var item = entry(id);
    var terms = [id, name(id)].concat(item?.keywords || []);
    if (item?.exportName) terms.push(item.exportName);
    if (id === "auto") terms.push("세벌식");
    if (!item && id === "sprite-system") terms.push("실측판");
    aliases.forEach(function (font, alias) { if (font === id) terms.push(alias); });
    return terms;
  }

  // 파일 도구는 묶음 꾸밈과 제작용 두 줄 자소판을 제외하고, 설치한 패키지에 있는 글꼴만 받는다.
  function fileFont(id) {
    if (id === "auto") return true;
    var fonts = window.FontKkuThemes?.fonts;
    return !!fonts && Object.hasOwn(fonts, id) && ["system", "sprite", "texture"].includes(fonts[id].group);
  }

  window.FontKkuFontNames = { canonical: canonical, entry: entry, name: name, words: words, fileFont: fileFont };

  // 전광판과 메모장의 영문 대체 이름, 놀이터의 글꼴 값과 그림 세트 이름은 보존한다.
  document.querySelectorAll("[data-lineup-name]").forEach(function (node) {
    node.textContent = name(node.dataset.lineupName);
  });
  document.querySelectorAll("[data-font-choices] [data-font]").forEach(function (button) {
    // 도구에서 직접 가져온 손글씨는 패키지의 글꼴 목록에 없다.
    if (button.dataset.font !== "handwriting") button.textContent = name(button.dataset.font);
  });
  document.querySelectorAll("select[data-lineup] option").forEach(function (option) {
    var id = option.value;
    var set = id.endsWith("-box");
    var label = set ? name(id.slice(0, -4)) + " 세트" : name(id);
    if (option.dataset.lineupNote) label += " · " + option.dataset.lineupNote;
    option.textContent = (id || "생략") + " (" + label + ")";
  });
})();
