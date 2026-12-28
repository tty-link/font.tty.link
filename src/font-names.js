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
    // 갤러리는 한글 검색과 대체 글꼴 안내에 이름표를 읽는다.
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

  // 같은 0.1.7로 작업 중인 글꼴도 있다. '새 글꼴' 같은 전시 묶음은 공개 여부를 보장하지 않는다.
  // 공개 꾸러미에 있는 이름만 CDN에서 불러온다. auto는 sebul.css를 읽는다.
  var public017 = new Set([
    "auto", "sebul", "jikgyeol", "gothic", "malang", "pilgi", "dunggeun", "butgeul", "pixel",
    "dojang", "chalk", "crayon", "jasu", "sprite-example", "sprite-system",
    "neon", "sticker", "geumbak", "glitch", "retro", "saekdong", "riso", "blueprint"
  ]);

  function localOnly(id) {
    return window.FontKkuSite.CDN.endsWith("@0.1.7/") && !public017.has(canonical(id));
  }

  function install(id, addons) {
    var local = localOnly(id);
    var runtime = local ? "./lib/font-kku.js" : window.FontKkuSite.RUNTIME;
    return (local ? "<!-- 공개판에 없는 글꼴입니다. 이 HTML 옆에 같은 개발판의 lib 폴더를 두세요. -->\n" : "") +
      '<script src="' + runtime + '" data-fonts="' + (id || "sebul") + '"' +
      (addons?.length ? ' data-addons="' + addons.join(" ") + '"' : "") + "></script>";
  }

  window.FontKkuFontNames = {
    canonical: canonical, entry: entry, name: name, words: words, fileFont: fileFont,
    localOnly: localOnly, install: install
  };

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
