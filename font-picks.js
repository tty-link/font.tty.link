/* 글꼴과 테마 — 같은 문장을 쓰임별로 비교한다. 아래 시험대의 자료와 복사 코드를 같이 쓴다.
 * 검색은 현재 묶음과 무관하게 전체를 찾는다. 별칭과 예전 표시 이름은 원본 하나로 모은다. */
(function () {
  "use strict";
  var phrases = ["한밤의 빵집", "달빛 소나기", "오늘도 뒹굴", "고양이 우체국"];
  // 0.1.5에는 글꼴·꾸밈만 있다. 새 글꼴은 패키지의 목록과 실제 글꼴이 함께 있을 때만 보인다.
  var original = {
    featured: ["auto", "jikgyeol", "gothic", "malang", "pilgi", "dunggeun", "butgeul", "pixel"],
    groups: {
      sebeol: ["auto", "sebul", "jikgyeol"],
      texture: ["dojang", "chalk", "crayon", "jasu"],
      making: ["sprite-example", "sprite-system"]
    }
  };

  function normalized(text) {
    return text.normalize("NFC").toLowerCase().replace(/\s+/g, "");
  }

  function init(fonts, groups, snippet) {
    var root = document.querySelector("[data-picks]");
    function find(name) { return root.querySelector("[data-picks-" + name + "]"); }
    var themes = window.FontKkuThemesPage;
    var names = window.FontKkuFontNames;
    var lineup = window.FontKkuThemes.lineup || original;
    var byId = new Map(fonts.map(function (font) { return [names.canonical(font.id), font]; }));
    var presets = Object.assign({}, lineup.groups, {
      fonts: lineup.featured,
      shortcut: lineup.groups.shortcut || fonts.filter(function (font) { return font.legacy; }).map(function (font) { return font.id; }),
      shapes: ["auto", "jikgyeol", "gothic"],
      strokes: ["pilgi", "dunggeun", "butgeul"],
      all: Array.from(byId.keys())
    });
    var input = find("text"), search = find("search"), size = find("size"), list = find("list");
    var mono = find("mono");
    var buttons = root.querySelectorAll("[data-picks-preset]");
    var phraseIndex = 0;
    var preset = "fonts";
    var sheets = [];
    var selected;
    var phrase;

    function readText() { return input.value.trim() ? input.value : input.defaultValue; }

    // 이름과 ID가 완전히 일치하면 '세벌'과 '세벌식', '그림 자소'와 '그림 자소 견본'도 각각 하나만 나온다.
    var index = presets.all.map(function (id) {
      var font = byId.get(id);
      var exact = [id, font.displayName, font.name];
      var words = names.words(id).concat(font.use || "").map(normalized);
      return { id: id, exact: exact.map(normalized), words: words };
    });
    function matches(query) {
      var exact = index.find(function (item) { return item.id === names.canonical(query) || item.exact.includes(query); });
      if (exact) return [exact.id];
      // 하이픈 하나는 기호를 쓴 글꼴을 찾는다. ID 안의 구분자는 제외한다.
      return index.filter(function (item) {
        return query === "-" ? item.words.includes(query) : item.words.some(function (word) { return word.includes(query); });
      })
        .map(function (item) { return item.id; });
    }

    function choose(sheet) {
      selected = sheet;
      find("foot").hidden = !sheet;
      if (!sheet) return;
      sheets.forEach(function (item) {
        item.radio.checked = item === sheet;
        item.node.classList.toggle("is-picked", item === sheet);
      });
      // 주소로 고른 글꼴은 화면 밖에 있어도 받아 둔다. 나머지 견본은 런타임이 보이는 순서대로 받는다.
      if (sheet.id !== "auto" && !window.FontKku.fontInfo(sheet.host)?.loaded) {
        var host = sheet.host;
        var href = new URL("lib/profiles/" + sheet.id + ".css", location.href);
        window.FontKku.loadFont(href.href).catch(function () {
          if (host.isConnected && sheet.host === host && !window.FontKku.fontInfo(host)?.loaded) {
            sheet.node.querySelector(".fp-use").textContent = "글꼴을 불러오지 못했습니다.";
          }
        });
      }
      var making = presets.making.includes(sheet.id);
      var query = new URLSearchParams({ page: making ? "sheet" : "edit", font: sheet.id });
      find("studio").href = "./font-studio.html?" + query.toString();
      var file = find("file");
      file.hidden = !names.fileFont(sheet.id);
      if (file.hidden) file.removeAttribute("href");
      else file.href = "./font-file.html?font=" + encodeURIComponent(sheet.id);
      find("studio").textContent = making ? "자소판에서 열기 ↗" : "작업실에서 열기 ↗";
      find("about").href = "#" + (sheet.font.id || "sebeolsik");
      find("name").textContent = sheet.font.displayName;
    }

    // 비교에서 고른 모양만 주소에 남긴다. 검색어·문장은 보내지 않고, 꾸미기·조합기 주소도 건드리지 않는다.
    function rememberChoice() {
      if (!selected || /^#(?:kku|compose)=/.test(location.hash)) return;
      var url = new URL(location.href);
      url.searchParams.set("font", selected.id);
      if (url.hash && byId.has(names.canonical(url.hash.slice(1)))) url.hash = "";
      if (url.href !== location.href) {
        try { history.replaceState(history.state, "", url); } catch (_) { /* 로컬 파일에서도 선택은 유지한다. */ }
      }
    }

    function note(font, id) {
      if (font.legacy) return "꾸러미 · 기기 글꼴";
      if (id === "sprite-example") return "두 줄로 시작";
      if (id === "sprite-system") return "받침까지 다듬기";
      if (preset === "sebeol" && !search.value) {
        if (id === "auto") return "짜임마다 다른 자리";
        if (id === "sebul") return "굵은 제목 · 가까운 받침";
        if (id === "jikgyeol") return "어디서나 같은 자리";
      }
      if (preset === "shapes" && !search.value) return themes.shapeOf(font.id).name + " · " + font.material;
      if (preset === "strokes" && !search.value) return themes.strokeOf(font.id) || font.material;
      return font.use || font.material;
    }

    function setFont(sheet, id) {
      var font = byId.get(id);
      sheet.font = font;
      sheet.id = id;
      sheet.node.dataset.pickId = id;
      if (sheet.select) sheet.select.value = id;
      else sheet.node.querySelector(".fp-label").textContent = font.displayName;
      sheet.radio.value = id;
      sheet.radio.setAttribute("aria-label", (sheet.position || "") + font.displayName + " 선택");
      sheet.node.querySelector(".fp-use").textContent = note(font, id);
      sheet.node.querySelector(".fp-id").textContent = id;
      // 기존 모양별·획별 비교는 밝은 바탕을 유지한다. 질감은 원래 바탕과 한 색을 오간다.
      sheet.mono = !mono.parentElement.hidden && mono.checked;
      var light = sheet.select && !font.legacy;
      sheet.tone = light || sheet.mono ? "light" : font.tone || "light";
      sheet.ink = sheet.mono ? window.FontKkuThemes.tones.light.ink : themes.inkFor(id, sheet.tone);
      var stage = sheet.node.querySelector(".fp-stage");
      stage.dataset.tone = sheet.tone;
      var host = document.createElement("span");
      host.className = "font-kku" + (sheet.mono ? " fp-mono-ink" : "");
      host.dataset.size = size.value;
      host.dataset.wrapUnit = "glyph";
      host.dataset.font = id;
      if (sheet.ink) {
        host.style.color = sheet.ink;
        host.style.setProperty("--fy-sprite-paint", "mask");
      }
      host.textContent = window.FontKkuDemo.previewText(phrase);
      stage.replaceChildren(host);
      sheet.host = host;
    }

    // 세 장을 직접 바꿔 보던 선택기는 모양별·획별에 남긴다. 긴 목록에서는 라디오 한 묶음만 순회한다.
    function addSelector(sheet, i) {
      var select = sheet.select = sheet.node.querySelector("select");
      sheet.node.querySelector(".fp-label").remove();
      sheet.position = "견본 " + (i + 1) + " ";
      select.setAttribute("aria-label", sheet.position + "글꼴 바꾸기");
      groups.concat({ id: "legacy", name: "꾸러미" }).forEach(function (group) {
        var options = document.createElement("optgroup");
        options.label = group.name;
        byId.forEach(function (font, id) {
          if (font.group === group.id) options.append(new Option(font.displayName, id));
        });
        if (options.children.length) select.append(options);
      });
      select.addEventListener("change", function () {
        setFont(sheet, select.value);
        window.FontKku.upgrade(sheet.host);
        choose(sheet);
        rememberChoice();
      });
    }

    function show(preferred) {
      var query = normalized(search.value);
      var ids = query ? matches(query) : presets[preset];
      var manual = !query && (preset === "shapes" || preset === "strokes");
      mono.parentElement.hidden = Boolean(query) || preset !== "texture";
      buttons.forEach(function (button) {
        button.setAttribute("aria-pressed", String(!query && preset === button.dataset.picksPreset));
      });
      find("results").hidden = !query;
      find("status").textContent = ids.length ? "검색 결과 " + ids.length + "종" : "맞는 글꼴이 없습니다.";
      list.hidden = !ids.length;
      list.dataset.count = String(ids.length);
      sheets = ids.map(function (id, i) {
        var node = find("template").content.firstElementChild.cloneNode(true);
        var sheet = { node: node, radio: node.querySelector("input") };
        if (manual) addSelector(sheet, i);
        else {
          node.querySelector("select").remove();
          sheet.radio.id = "fp-radio-" + id;
          node.querySelector(".fp-label").htmlFor = sheet.radio.id;
        }
        var note = node.querySelector(".fp-note");
        note.id = "fp-note-" + i;
        sheet.radio.setAttribute("aria-describedby", note.id);
        sheet.radio.addEventListener("change", function () {
          choose(sheet);
          rememberChoice();
        });
        setFont(sheet, id);
        return sheet;
      });
      list.replaceChildren(...sheets.map(function (sheet) { return sheet.node; }));
      window.FontKku.upgradeAll(list);
      choose(sheets.find(function (sheet) { return sheet.id === preferred; }) || sheets[0]);
    }

    function write() {
      phrase = readText();
      var preview = window.FontKkuDemo.previewText(phrase);
      sheets.forEach(function (sheet) {
        if (sheet.host.dataset.source !== preview) window.FontKku.refresh(sheet.host, { text: preview });
      });
    }

    // 기존 글꼴 주소는 아래 견본 행 또는 테마 카드를 연다. 위로 돌아와도 같은 글꼴을 고른 상태다.
    function reveal() {
      var hash = location.hash.slice(1);
      if (hash && !byId.has(names.canonical(hash))) hash = "";
      var value = hash || new URLSearchParams(location.search).get("font");
      if (!value) return;
      var id = names.canonical(value);
      if (!byId.has(id)) return;
      if (selected?.id !== id) {
        search.value = "";
        preset = ["fonts", "sebeol", "texture", "making", "new", "shortcut", "all"].find(function (key) {
          return presets[key].includes(id);
        });
        show(id);
      }
      if (hash && !document.getElementById(hash)) {
        var anchor = document.getElementById(byId.get(id).id || "sebeolsik");
        anchor?.scrollIntoView({ block: "start", behavior: "instant" });
      }
    }

    window.FontKkuDemo.bindPhrase(input, write);
    phrase = readText();
    // 기본 예문은 해당 링크로 막 진입한 한 번에만 사용한다. 사용자의 문장은 주소에 쓰지 않는다.
    find("studio").addEventListener("click", function (event) {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      rememberChoice();
      var key = "font-kku:pick-sample";
      var saved = window.FontKkuDemo.readPhrase();
      try {
        sessionStorage.removeItem(key);
        if (!saved?.trim() && phrase === input.defaultValue) {
          sessionStorage.setItem(key, JSON.stringify({ search: this.search, text: phrase, at: Date.now() }));
        }
      } catch (_) { /* 탭 저장이 막혀도 선택한 글꼴은 열린다. */ }
    });
    find("file").addEventListener("click", function (event) {
      if (!selected || this.hidden || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      rememberChoice();
      // 링크를 복사할 때는 글꼴만 담고, 같은 탭에서 누른 경우에만 전체 문장을 이어 쓴다.
      if (location.protocol === "file:") return;
      try {
        window.KkuTools.send("font-file.html", { source: selected.id, text: phrase });
        event.preventDefault();
      } catch (_) { /* 탭 저장을 쓸 수 없어도 글꼴을 지정한 링크는 열린다. */ }
    });
    find("about").addEventListener("click", function () {
      rememberChoice();
      var field = document.querySelector(selected.font.legacy ? "[data-theme-text]" : "[data-tester] [name=text]");
      field.value = window.FontKkuDemo.previewText(phrase);
      field.dispatchEvent(new Event("input", { bubbles: true }));
    });
    find("next").addEventListener("click", function () {
      input.value = phrases[phraseIndex];
      phraseIndex = (phraseIndex + 1) % phrases.length;
      input.dispatchEvent(new Event("input", { bubbles: true }));
    });
    buttons.forEach(function (button) {
      var key = button.dataset.picksPreset;
      presets[key] = (presets[key] || []).filter(function (id) { return byId.has(id); });
      button.hidden = !presets[key].length;
      if (key === "fonts") button.textContent = "대표 " + presets[key].length + "종";
      if (key === "new") button.textContent = "새 글꼴 " + presets[key].length + "종";
      button.addEventListener("click", function () {
        preset = key;
        search.value = "";
        show(selected?.id);
        rememberChoice();
      });
    });
    search.addEventListener("input", function (event) {
      if (!event.isComposing) show(selected?.id);
    });
    search.addEventListener("compositionend", function () { show(selected?.id); });
    function clear() {
      search.value = "";
      show(selected?.id);
      rememberChoice();
      search.focus();
    }
    find("clear").addEventListener("click", clear);
    search.addEventListener("keydown", function (event) {
      if (event.isComposing) return;
      if (event.key === "Escape") { event.preventDefault(); clear(); }
      if (event.key === "Enter" || event.key === "ArrowDown") {
        event.preventDefault();
        rememberChoice();
        (selected ? selected.radio : find("clear")).focus();
      }
    });
    mono.addEventListener("change", function () { show(selected.id); });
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
      window.FontKkuSite.copyText(snippet(selected.font, phrase, selected.ink, size.value, selected.tone, selected.mono), this);
    });
    if (window.matchMedia("(max-width: 720px)").matches) size.value = "32";
    updateSize();
    initDeviceComparison(input);
    // 주소로 바로 온 사람에게 대표 견본을 한 번 그렸다 지우면, 쓰지 않을 글꼴 파일까지 받아 버린다.
    reveal();
    if (!selected) show();
    window.addEventListener("hashchange", function () {
      if (location.hash && byId.has(names.canonical(location.hash.slice(1)))) reveal();
    });
  }
  // 기기 서체와 배치의 조합을 글꼴 등록부에 더하지 않는다. 화면에 들어온 뒤 한 견본만 그린다.
  function initDeviceComparison(field) {
    const root = document.querySelector("#device-compare");
    const letters = window.DeviceLetters;
    if (!root || !letters) return;
    const get = id => root.querySelector("[data-device-" + id + "]");
    const title = get("text"), base = get("base"), layout = get("layout");
    const fitted = get("fitted"), normal = get("normal"), status = get("status");
    letters.options(base);
    for (const [value, [name]] of Object.entries(letters.layouts)) layout.add(new Option(name, value));
    let active = false;
    let long = field.value.length > title.maxLength;
    if (field.value && field.value !== field.defaultValue && !long) title.value = field.value;
    function item() {
      return { ...letters.create(title.value), family:base.value, layout:layout.value };
    }
    function show() {
      active = true;
      const model = item();
      model.text = FontKkuDemo.previewText(model.text, 12);
      root.style.setProperty("--df-length", Math.max(5.2, Array.from(model.text).length * 1.2));
      get("name").textContent = letters.layouts[model.layout][0];
      normal.textContent = model.text;
      normal.style.fontFamily = letters.stack(model.family);
      letters.paint(fitted, model);
      const note = long ? "위 문장이 길어 비교용 제목을 따로 쓰세요. " :
        model.text !== title.value ? "앞 12자만 보여요. " : "";
      status.textContent = note + "기기에서 첫 서체를 쓸 수 없으면 다른 글꼴로 보일 수 있어요. 이름이 달라도 같은 모양일 수 있어요.";
    }
    field.addEventListener("input", event => {
      if (event.isComposing) return;
      long = field.value.length > title.maxLength;
      if (!long) title.value = field.value;
      if (active) show();
    });
    title.addEventListener("input", event => {
      if (!event.isComposing) { long = false; show(); }
    });
    title.addEventListener("compositionend", () => { long = false; show(); });
    for (const select of [base, layout]) select.addEventListener("change", show);
    get("transfer").onclick = event => {
      if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey || !title.value.trim()) return;
      event.preventDefault();
      try { KkuTools.send("device-font.html", item()); }
      catch (_) {
        status.textContent = "이 탭에서 제목을 전달할 수 없어요. 입력한 제목을 복사한 뒤 도구를 열어 주세요.";
        title.select();
        event.currentTarget.onclick = null;
        event.currentTarget.textContent = "기존 글꼴로 만들기 →";
      }
    };
    if (!window.IntersectionObserver) return show();
    const observer = new IntersectionObserver(entries => {
      if (!entries.some(entry => entry.isIntersecting)) return;
      observer.disconnect();
      if (!active) show();
    });
    observer.observe(root);
    root.addEventListener("focusin", () => { if (!active) show(); }, {once:true});
  }
  window.FontKkuPicks = { init: init };
})();
