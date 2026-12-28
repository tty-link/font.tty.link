/* 갤러리와 두 제작 페이지가 공유하는 작품 목록. 글꼴 표시 이름은 패키지의 테마 표가 기준이다. */
(function () {
  "use strict";

  function load() {
    return window.FontKkuSite.exampleIndex().then(function (data) {
      // 파일 이름을 주소와 속성에 그대로 넣으므로 작품 폴더의 파일 이름 꼴만 받는다.
      var items = data.examples.filter(function (item) { return item && /^[a-z0-9-]+\.html$/.test(item.file); });
      var byFile = Object.create(null);
      items.forEach(function (item) { byFile[item.file] = item; });
      return { items: items, byFile: byFile, kinds: data.kinds };
    });
  }

  function escapeHtml(value) {
    return String(value).replace(/[&<>"]/g, function (ch) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[ch];
    });
  }
  function baseName(file) { return String(file).replace(/\.html$/, ""); }

  var FIXED = "fixed"; // 글꼴 이름을 비운 기본 세벌식
  var choices;
  function fontChoices() {
    if (choices) return choices;
    var T = window.FontKkuThemes;
    var out = [];
    if (!T) return out;
    Object.keys(T.fonts || {}).forEach(function (id) {
      var font = T.fonts[id];
      if (font.group !== "starter" && id !== "sprite-system") out.push({ id: id, name: font.name });
    });
    Object.keys(T.looks || {}).forEach(function (id) {
      var look = T.looks[id];
      if (look.from && !out.some(function (item) { return item.id === look.from; })) out.push({ id: look.from, name: look.name });
    });
    choices = out;
    return choices;
  }

  function fontName(id) {
    return window.FontKkuFontNames.name(id === FIXED ? "auto" : id);
  }

  function copyNotice(item, html) {
    if (!item.copyFonts) return "";
    var mapped = Object.keys(item.copyFonts).filter(function (id) {
      return !html || html.includes('data-font="' + id + '"') || html.includes(' font="' + id + '"');
    });
    if (!mapped.length) return "";
    return "공개판에서 열 수 있게 HTML을 받을 때만 글꼴을 바꿉니다. " +
      mapped.map(function (id) { return fontName(id) + " → " + fontName(item.copyFonts[id]); }).join(", ") +
      ". 줄바꿈이 달라질 수 있어요.";
  }

  // 실제로 받은 AI 답에는 출처와 요청 글이 있다. 일반 작품의 prompt는 그 작품을 글로 설명한 예시다.
  function madeOf(item) {
    return item && item.made && typeof item.made === "object" ? item.made : null;
  }

  function attemptLabel(made) {
    return /^1번째/.test(made.attempt || "") || !made.attempt ? "첫 답" : made.attempt;
  }

  function madeMeta(made) {
    var edited = !made.edited ? "고치지 않음" : typeof made.edited === "string" ? "손봄: " + made.edited : "손봄";
    return [attemptLabel(made), edited, made.by, made.where, made.date].filter(Boolean).join(" · ");
  }

  window.FontKkuShowcase = {
    load: load,
    escapeHtml: escapeHtml,
    baseName: baseName,
    fonts: function () { return fontChoices().slice(); },
    fontName: fontName,
    copyNotice: copyNotice,
    madeOf: madeOf,
    madeMeta: madeMeta,
    madeSummary: "이 페이지를 받은 요청 글"
  };
})();
