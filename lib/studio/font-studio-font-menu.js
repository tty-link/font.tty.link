/* 글꼴 고르기 — 목록과 이름은 배포본의 두 정본에서 온다. auto는 기본 CSS에 디자인을 건 선택지다.
 * 작업실의 편집 문서와 메뉴 견본은 서로 다른 그림자 트리를 쓴다. UI는 저장·열기를 직접 처리하지 않는다. */
window.FontStudioFontMenu = function (Studio, bar, closeMenu) {
  "use strict";
  var make = window.FontStudioUtil.element;
  var button = bar.querySelector('[data-studio-menu-button="font"]');
  var label = button.querySelector("[data-studio-font-current]");
  var panel = bar.querySelector("[data-studio-font-menu]");
  var search = panel.querySelector("[data-studio-font-search]");
  var groups = panel.querySelector("[data-studio-font-groups]");
  var status = panel.querySelector("[data-studio-font-status]");
  var ink = panel.querySelector("[data-studio-font-ink]");
  var mono = ink.querySelector("input");
  var list = panel.querySelector('[role="menu"]');
  var choices = panel.querySelector("[data-studio-font-choices]");
  var mine = panel.querySelector("[data-studio-store-fonts]");
  var input = document.querySelector("[data-studio-text]");
  var themes = window.FontKkuThemes || {};
  var lineup = window.FontKkuLineup || themes.lineup || {};
  var themesReady;
  var samples = new WeakMap();
  var catalog = Studio.fonts();
  var sections = [];
  var section = "featured";
  var selected = null;
  var rows = new Map();
  var storeLoad = 0;
  var draw = 0;

  function details(id) {
    return (themes.fonts && themes.fonts[id]) || (themes.themes && themes.themes[id]) || {};
  }

  function nameOf(id) {
    var entry = lineup.entries && Object.prototype.hasOwnProperty.call(lineup.entries, id) && lineup.entries[id];
    return (entry && entry.name) || (id === "auto" ? "기본 세벌식" : id);
  }

  /* 기본 세벌식과 포스터 세벌의 CSS id는 같다. 묶음으로 다시 열거나 디자인을 꺼도 실제 배치를 따른다. */
  function syncFont() {
    var id = Studio.state.fontName;
    var current = id === catalog.defaultFont && Studio.host.dataset.fyLayout === window.FontStudioDesign.FIXED_PROFILE
      ? "auto" : id;
    var custom = Studio.state.packageMeta && Studio.state.packageMeta.displayName;
    var name = custom || (current ? nameOf(current) : "-");
    if (selected === current && label.textContent === name) { return; }
    selected = current;
    label.textContent = name;
    label.dataset.studioFontCurrent = id || "";
    label.dataset.studioFontChoice = current || "";
    button.title = current ? "글꼴 고르기 · " + name + (name === current ? "" : " (" + current + ")") : "글꼴 고르기";
    rows.forEach(function (row, key) { row.setAttribute("aria-checked", String(key === selected)); });
  }

  function sectionRows() {
    var sets = lineup.groups || {};
    var known = new Set(catalog.fonts.map(function (font) { return font.id; }));
    if (known.has(catalog.defaultFont)) { known.add("auto"); }
    var shortcuts = sets.shortcut || Object.values(themes.themes || {}).map(function (theme) { return theme.shortcut; });
    return [
      ["featured", "대표", lineup.featured],
      ["new", "새 글꼴", sets.new],
      ["sebeol", "세벌 비교", sets.sebeol],
      ["texture", "질감", sets.texture],
      ["making", "직접 만들기", sets.making],
      ["shortcut", "꾸러미", shortcuts],
      ["all", "전체", ["auto"].concat(Array.from(known))]
    ].map(function (entry) {
      var ids = Array.from(new Set(entry[2])).filter(function (id) { return known.has(id); });
      return { key: entry[0], title: entry[1], ids: ids };
    }).filter(function (group) { return group.ids.length; });
  }

  function buildGroups() {
    sections = sectionRows();
    groups.replaceChildren();
    sections.forEach(function (group) {
      var showCount = group.key === "featured" || group.key === "new";
      var tab = make("button", "", group.title + (showCount ? " " + group.ids.length : ""));
      tab.type = "button";
      tab.dataset.studioFontGroup = group.key;
      tab.setAttribute("role", "radio");
      groups.appendChild(tab);
    });
    var current = sections.find(function (entry) { return entry.key === section && entry.ids.includes(selected); });
    var matching = sections.find(function (entry) { return entry.ids.includes(selected); });
    section = (current || matching || sections[0] || {}).key;
  }

  function key(value) {
    var compact = String(value || "").normalize("NFKC").toLowerCase().replace(/\s/g, "");
    // 단독 하이픈은 기호 이름이다. sprite-system 같은 ID 안의 하이픈만 접는다.
    return compact === "-" ? compact : compact.replace(/-/g, "");
  }

  /* 옛 이름·ID가 정확히 맞으면 '세벌'로 '기본 세벌식'까지, '그림 자소'로 두 자소판까지 내지 않는다. */
  function matches(ids, query) {
    var exact = ids.filter(function (id) {
      var entry = lineup.entries && lineup.entries[id];
      return [id, nameOf(id), entry && entry.exportName].some(function (word) { return key(word) === query; });
    });
    if (exact.length) { return exact; }
    return ids.filter(function (id) {
      var entry = lineup.entries && lineup.entries[id];
      var aliases = Object.keys(catalog.aliases).filter(function (alias) { return catalog.aliases[alias] === id; });
      return [id, nameOf(id), details(id).use].concat(aliases, entry && entry.keywords)
        .some(function (word) { return key(word).includes(query); });
    });
  }

  function fontRow(id) {
    if (rows.has(id)) { return rows.get(id); }
    var item = make("button", "studio-font-option");
    item.type = "button";
    item.setAttribute("role", "menuitemradio");
    item.setAttribute("aria-checked", String(id === selected));
    item.dataset.studioFontOption = id;
    var text = make("span", "studio-font-name", nameOf(id));
    text.appendChild(make("small", "studio-font-id", id === "auto" ? "auto · 글꼴 생략" : id));
    item.appendChild(text);
    var sample = make("span", "studio-font-sample");
    sample.setAttribute("aria-hidden", "true");
    sample.dataset.studioFontSample = id;
    item.appendChild(sample);
    var entry = catalog.fonts.find(function (font) { return font.id === id; });
    if (entry && entry.base) {
      item.dataset.studioFontBase = entry.base;
      item.title = "바탕 " + nameOf(entry.base) + " (" + entry.base + ")";
    }
    rows.set(id, item);
    return item;
  }

  /* 원문은 바꾸지 않고 견본만 짧게 자른다. 같은 줄을 글꼴마다 그려야 차이를 볼 수 있다. */
  function excerpt() {
    var text = input.value.trim();
    if (!text || text === input.defaultValue.trim()) { return "한글 꾸미기"; }
    return Array.from(text.normalize("NFC")).slice(0, 6).join("");
  }

  function drawSample(sample, text) {
    var id = sample.dataset.studioFontSample;
    var saved = samples.get(sample);
    var singleInk = !ink.hidden && mono.checked;
    var inkChanged = sample.hasAttribute("data-mono") !== singleInk;
    sample.toggleAttribute("data-mono", singleInk);
    if (saved) {
      /* --fy-sprite-paint는 런타임이 그릴 때 읽는다. 색만 바꾸어도 마스크 도장을 다시 찍어야 한다. */
      if (inkChanged || sample.dataset.text !== text) {
        sample.dataset.text = text;
        window.FontKku.render(saved.host, { text: text });
      }
      return saved.loaded;
    }
    var hint = id === "sprite-example" ? "두 줄로 시작" : id === "sprite-system" ? "받침까지 다듬기" : details(id).use;
    if (hint) {
      sample.parentElement.querySelector(".studio-font-name").appendChild(make("small", "studio-font-use", hint));
    }
    var shadow = sample.attachShadow({ mode: "open" });
    var file = id === "auto" ? catalog.defaultFont : id;
    var href = new URL("profiles/" + file + ".css", Studio.coreHref()).href;
    var core = make("link");
    core.rel = "stylesheet";
    core.href = Studio.coreHref();
    var style = make("style", "", ":host([data-mono]) font-kku { --fy-sprite-paint: mask; color: #1d1b26; }" +
      ":host([data-mono]) [part~=jamo] { color: inherit; }");
    var tone = (themes.tones || {})[details(id).tone || "light"];
    if (tone) {
      sample.style.backgroundColor = tone.background;
      sample.style.color = tone.ink;
    }
    var host = make("font-kku", "", text);
    if (id !== "auto") { host.setAttribute("font", id); }
    shadow.append(core, style, host);
    sample.dataset.text = text;
    var loaded = window.FontKku.loadFont(href, { root: shadow }).then(function () {
      sample.dataset.drawn = "true";
    }, function () {
      sample.dataset.drawn = "failed";
      shadow.replaceChildren(make("small", "", "견본을 읽지 못했습니다."));
    });
    samples.set(sample, { host: host, loaded: loaded });
    return loaded;
  }

  /* 보이는 분류만 최대 넷씩. 검색·분류가 바뀌거나 닫히면 이전 대기열은 더 청하지 않는다. */
  function drawSamples() {
    var ticket = ++draw;
    var queue = Array.from(choices.querySelectorAll("[data-studio-font-sample]"));
    var text = excerpt();
    panel.dataset.samples = "drawing";
    async function next() {
      await themesReady;
      while (queue.length && ticket === draw) {
        var sample = queue.shift();
        await drawSample(sample, text);
      }
    }
    Promise.all([next(), next(), next(), next()]).then(function () {
      if (ticket === draw) { panel.dataset.samples = "drawn"; }
    });
  }

  function filterStore() {
    var query = key(search.value);
    var count = 0;
    mine.querySelectorAll("[data-studio-store-font]").forEach(function (row) {
      row.tabIndex = -1;
      row.hidden = !key(row.dataset.studioStoreFont).includes(query);
      if (!row.hidden) { count += 1; }
    });
    mine.hidden = !mine.childElementCount || Boolean(query && !count);
    return count;
  }

  function render() {
    var query = key(search.value);
    var selectedGroup = sections.find(function (group) { return group.key === section; });
    var all = sections.find(function (group) { return group.key === "all"; });
    var ids = query && all ? matches(all.ids, query) : selectedGroup ? selectedGroup.ids : [];
    groups.querySelectorAll("button").forEach(function (tab) {
      var on = tab.dataset.studioFontGroup === (query ? "all" : section);
      tab.setAttribute("aria-checked", String(on));
      tab.tabIndex = on ? 0 : -1;
    });
    var items = ids.map(fontRow);
    var checked = rows.get(selected);
    var active = items.includes(checked) ? checked : items[0];
    items.forEach(function (item) { item.tabIndex = item === active ? 0 : -1; });
    /* 같은 목록을 다시 여는 경우 그림자 트리와 CSS 링크를 떼었다 붙이지 않는다. */
    if (choices.childElementCount !== items.length || items.some(function (item, index) { return choices.children[index] !== item; })) {
      choices.replaceChildren(...items);
    }
    list.scrollTop = 0;
    var total = ids.length + filterStore();
    var first = mine.querySelector("button:not([hidden])");
    if (first) { first.tabIndex = ids.length ? -1 : 0; }
    ink.hidden = query || section !== "texture";
    var hints = {
      sebeol: "받침과 모음의 자리를 비교해 보세요.",
      texture: mono.checked ? "같은 먹색으로 본 획의 결" : "권장 바탕에서 본 획의 결",
      making: "그림 자소를 그려 넣을 바탕을 고르세요.",
      shortcut: "기기 글꼴에 꾸밈을 입힌 원본입니다."
    };
    status.textContent = query ? (total ? "검색 결과 " + total + "개" : "일치하는 글꼴이 없습니다.")
      : hints[section] || "미리보기 · " + excerpt() + (section === "all" ? " · 전체 " + ids.length + "개" : "");
    drawSamples();
  }

  function loadStore() {
    var ticket = ++storeLoad;
    mine.replaceChildren();
    mine.hidden = true;
    if (Studio.store().kind === "local") { return; }
    var title = make("p", "studio-menu-group", "내 글꼴");
    title.setAttribute("role", "presentation");
    var note = make("p", "studio-menu-note", "목록을 받는 중…");
    mine.append(title, note);
    mine.hidden = false;
    Studio.storeList().then(function (fonts) {
      if (ticket !== storeLoad) { return; }
      if (!Array.isArray(fonts)) {
        note.textContent = "저장 창구 목록을 받지 못했습니다" + (fonts && fonts.message ? " — " + fonts.message : "") + ".";
        return;
      }
      if (!fonts.length) {
        note.textContent = "아직 저장한 글꼴이 없습니다.";
        return;
      }
      note.remove();
      fonts.forEach(function (entry) {
        if (!entry || typeof entry.id !== "string") { return; }
        var item = make("button", "studio-font-option studio-store-font");
        item.type = "button";
        item.tabIndex = -1;
        item.setAttribute("role", "menuitem");
        item.dataset.studioStoreFont = entry.id;
        item.appendChild(make("span", "studio-font-name", entry.id));
        var when = new Date(entry.updatedAt);
        var bits = [entry.rev && "판 " + String(entry.rev).slice(0, 7), entry.updatedAt && !isNaN(when) && when.toLocaleString(), entry.actor];
        item.appendChild(make("small", "", bits.filter(Boolean).join(" · ")));
        mine.appendChild(item);
      });
      if (key(search.value)) {
        var total = choices.childElementCount + filterStore();
        if (total) { status.textContent = "검색 결과 " + total + "개"; }
        if (!choices.childElementCount && total) { mine.querySelector("button:not([hidden])").tabIndex = 0; }
      }
    });
  }

  function choose(tab) {
    section = tab.dataset.studioFontGroup;
    search.value = "";
    render();
  }

  groups.addEventListener("click", function (event) {
    var tab = event.target.closest("button");
    if (tab) { choose(tab); }
  });
  groups.addEventListener("keydown", function (event) {
    var tabs = Array.from(groups.querySelectorAll("button"));
    var index = tabs.indexOf(event.target);
    var steps = { ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1 };
    if (steps[event.key]) {
      event.preventDefault();
      var tab = tabs[(index + steps[event.key] + tabs.length) % tabs.length];
      choose(tab);
      tab.focus();
    }
  });
  list.addEventListener("focusin", function (event) {
    list.querySelectorAll("button").forEach(function (item) { item.tabIndex = item === event.target ? 0 : -1; });
  });
  mono.addEventListener("change", render);
  search.addEventListener("input", render);
  panel.addEventListener("keydown", function (event) {
    if (event.isComposing) { return; }
    if (event.key === "Escape" && search.value) {
      event.preventDefault();
      search.value = "";
      render();
      search.focus();
    } else if (event.key === "Tab" && event.shiftKey && event.target === search) {
      event.preventDefault();
      closeMenu(true);
    } else if (event.key === "/" && event.target !== search) {
      event.preventDefault();
      search.focus();
    } else if (event.target === search && ["Enter", "ArrowDown", "ArrowUp"].includes(event.key)) {
      event.preventDefault();
      var items = list.querySelectorAll('[role^="menuitem"]:not([hidden])');
      var item = items[event.key === "ArrowUp" ? items.length - 1 : 0];
      if (item) { item.focus(); }
      if (event.key === "Enter" && items.length === 1) { item.click(); }
    }
  });
  panel.addEventListener("focusout", function (event) {
    if (!panel.hidden && event.relatedTarget && !panel.contains(event.relatedTarget) && event.relatedTarget !== button) {
      closeMenu(false);
    }
  });
  panel.addEventListener("click", function (event) {
    var option = event.target.closest("[data-studio-font-option]");
    var store = event.target.closest("[data-studio-store-font]");
    if (option) {
      Studio.openShipped(option.dataset.studioFontOption);
    } else if (store) {
      var id = store.dataset.studioStoreFont;
      Studio.guardLoad("저장 창구의 " + id, function () { Studio.reloadFromStore(id); });
    } else if (event.target.closest("[data-studio-font-close]")) {
      closeMenu(true);
    } else if (event.target.closest("[data-studio-open-item]")) {
      closeMenu(true);
      bar.querySelector("[data-studio-open-file]").click();
    }
  });

  Studio.on("catalog", function (info) {
    catalog = info;
    syncFont();
    if (!panel.hidden) { buildGroups(); render(); }
  });
  Studio.on("load", syncFont);
  Studio.on("render", syncFont);
  input.addEventListener("input", function () {
    if (!panel.hidden) { render(); }
  });
  syncFont();

  return {
    onOpen: function () {
      search.value = "";
      mono.checked = false;
      themesReady = Studio.need("looks").then(function (value) {
        themes = value;
        /* 작은 이름표를 받지 못했어도 같은 정본으로 만든 테마 자료가 오면 분류와 옛 이름 검색을 살린다. */
        if (!lineup.entries && themes.lineup) {
          lineup = themes.lineup;
          rows.clear();
          section = "featured";
          syncFont();
          if (panel.hidden) { return; }
          var refocus = choices.contains(document.activeElement) || groups.contains(document.activeElement);
          buildGroups();
          render();
          if (refocus) { (choices.querySelector('[tabindex="0"]') || search).focus(); }
        } else if (!panel.hidden && key(search.value)) {
          render();
        }
      }, function () { /* 이름·ID와 원본은 테마 자료가 없어도 고를 수 있다. */ });
      buildGroups();
      loadStore();
      render();
    },
    onClose: function () {
      draw += 1;
      storeLoad += 1;
    }
  };
};
