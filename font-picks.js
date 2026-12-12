/* 글꼴과 테마 — 한 문장을 견본 세 장으로 견준다. 글꼴과 복사 코드는 아래 견본 행과 같은 목록·함수를 쓴다. */
(function () {
  "use strict";
  var presets = {
    fonts: ["", "butgeul", "pixel"],
    shapes: ["", "jikgyeol", "gothic"],
    strokes: ["pilgi", "dunggeun", "butgeul"]
  };
  var phrases = ["한밤의 빵집", "달빛 소나기", "오늘도 뒹굴", "고양이 우체국"];

  function init(fonts, groups, snippet) {
    var root = document.querySelector("[data-picks]");
    function find(name) { return root.querySelector("[data-picks-" + name + "]"); }
    var themes = window.FontKkuThemesPage;
    var input = find("text"), size = find("size"), list = find("list");
    var buttons = root.querySelectorAll("[data-picks-preset]");
    var phraseIndex = 0;
    var selected = 0;

    function text() { return input.value.trim() ? input.value : input.defaultValue; }

    function updateActions() {
      var font = sheets[selected].font;
      var query = new URLSearchParams({ page: "edit" });
      if (font.id) query.set("font", font.id);
      find("studio").href = "./font-studio.html?" + query.toString();
      find("about").href = "#" + (font.id || "sebeolsik");
      find("name").textContent = font.name;
    }

    function choose(index) {
      selected = index;
      sheets.forEach(function (sheet, i) {
        sheet.radio.checked = i === selected;
        sheet.node.classList.toggle("is-picked", i === selected);
      });
      buttons.forEach(function (button) {
        var preset = presets[button.dataset.picksPreset];
        button.setAttribute("aria-pressed", String(sheets.every(function (sheet, i) { return sheet.font.id === preset[i]; })));
      });
      updateActions();
    }

    function setFont(sheet, id) {
      var font = fonts.find(function (entry) { return entry.id === id; });
      sheet.font = font;
      sheet.select.value = id;
      sheet.radio.setAttribute("aria-label", font.name + " 선택");
      sheet.node.querySelector(".fp-note").textContent = font.group === "system"
        ? themes.shapeOf(id).name + " · " + font.material : themes.strokeOf(id);
      // 비교할 때 바탕은 모두 밝게 유지한다. 흰 분필처럼 반대 명도의 글꼴은 같은 색을 코드에도 싣는다.
      sheet.ink = themes.inkFor(id, "light");
      var host = document.createElement("span");
      host.className = "font-kku";
      host.dataset.size = size.value;
      host.dataset.wrapUnit = "glyph";
      if (id) host.dataset.font = id;
      if (sheet.ink) {
        host.style.color = sheet.ink;
        host.style.setProperty("--fy-sprite-paint", "mask");
      }
      host.textContent = window.FontKkuDemo.previewText(text());
      sheet.node.querySelector(".fp-stage").replaceChildren(host);
      sheet.host = host;
    }

    function switchPreset(name) {
      presets[name].forEach(function (id, i) { setFont(sheets[i], id); });
      window.FontKku.upgradeAll(list);
      choose(selected);
    }

    var sheets = presets.fonts.map(function (_, i) {
      var node = find("template").content.firstElementChild.cloneNode(true);
      var select = node.querySelector("select");
      var radio = node.querySelector("input");
      node.querySelector(".fp-index").textContent = "0" + (i + 1);
      select.setAttribute("aria-label", "견본 " + (i + 1) + " 글꼴 바꾸기");
      groups.forEach(function (group) {
        if (group.id === "starter") return;
        var options = document.createElement("optgroup");
        options.label = group.name;
        fonts.forEach(function (font) {
          if (font.group === group.id) options.append(new Option(font.name, font.id));
        });
        if (options.children.length) select.append(options);
      });
      select.addEventListener("change", function () {
        setFont(sheets[i], select.value);
        window.FontKku.upgrade(sheets[i].host);
        choose(i);
      });
      radio.addEventListener("change", function () { choose(i); });
      list.append(node);
      return { node: node, radio: radio, select: select };
    });

    function write() {
      var phrase = window.FontKkuDemo.previewText(text());
      sheets.forEach(function (sheet) {
        if (sheet.host.dataset.source !== phrase) window.FontKku.refresh(sheet.host, { text: phrase });
      });
      updateActions();
    }

    window.FontKkuDemo.bindPhrase(input, write);
    // '작업실에서 열기'로 고른 기본 예문은 다른 페이지에 사용자의 문장으로 남기지 않는다.
    find("studio").addEventListener("click", function (event) {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      var key = "font-kku:pick-sample";
      var phrase = window.FontKkuDemo.readPhrase();
      try {
        sessionStorage.removeItem(key);
        if ((!phrase || !phrase.trim()) && text() === input.defaultValue) {
          sessionStorage.setItem(key, JSON.stringify({ search: this.search, text: input.defaultValue, at: Date.now() }));
        }
      } catch (_) { /* 탭 저장이 막혀도 선택한 글꼴은 열린다. */ }
    });
    find("next").addEventListener("click", function () {
      input.value = phrases[phraseIndex];
      phraseIndex = (phraseIndex + 1) % phrases.length;
      input.dispatchEvent(new Event("input", { bubbles: true }));
    });
    buttons.forEach(function (button) {
      button.addEventListener("click", function () { switchPreset(button.dataset.picksPreset); });
    });
    function updateSize() {
      var cssSize = size.value + "px";
      find("output").value = cssSize;
      list.style.setProperty("--fp-size", cssSize);
    }
    size.addEventListener("input", function () {
      updateSize();
      sheets.forEach(function (sheet) { sheet.host.dataset.size = size.value; });
    });
    find("copy").addEventListener("click", function () {
      var sheet = sheets[selected];
      window.FontKkuSite.copyText(snippet(sheet.font, text(), sheet.ink, size.value), this);
    });
    if (window.matchMedia("(max-width: 720px)").matches) size.value = "34";
    updateSize();
    switchPreset("fonts");
  }

  window.FontKkuPicks = { init: init };
})();
