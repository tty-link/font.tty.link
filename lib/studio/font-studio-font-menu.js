/* 글꼴 고르기 — 목록과 이름은 배포본의 두 정본에서 온다. auto는 기본 CSS에 디자인을 건 선택지다.
 * 작업실의 편집 문서와 메뉴 견본은 서로 다른 그림자 트리를 쓴다. UI는 저장·열기를 직접 처리하지 않는다. */
window.FontStudioFontMenu = function (Studio, bar, closeMenu) {
  "use strict";
  var Util = window.FontStudioUtil;
  var make = Util.element;
  var button = bar.querySelector('[data-studio-menu-button="font"]');
  var label = button.querySelector("[data-studio-font-current]");
  var panel = bar.querySelector("[data-studio-font-menu]");
  var search = panel.querySelector("[data-studio-font-search]");
  var groups = panel.querySelector("[data-studio-font-groups]");
  var status = panel.querySelector("[data-studio-font-status]");
  var ink = panel.querySelector("[data-studio-font-ink]");
  var mono = ink.querySelector("input");
  var contrast = window.matchMedia("(forced-colors: active)");
  var compare = panel.querySelector("[data-studio-font-compare]");
  var phrase = panel.querySelector("[data-studio-font-phrase]");
  var list = panel.querySelector('[role="menu"]');
  var choices = panel.querySelector("[data-studio-font-choices]");
  var mine = panel.querySelector("[data-studio-store-fonts]");
  var input = document.querySelector("[data-studio-text]");
  var mixLink = panel.querySelector("[data-studio-mix]");
  // 새 탭과 한 번만 통신한다. 문장을 주소, 방문 기록, 이 탭의 저장 공간에 남기지 않는다. 받은 탭은 닫힐 때까지 갖고 있는다(font-mix.js).
  function handoff() {
    mixLink.hash = "";
    var words = input.value;
    if (!words.trim() || words === input.defaultValue) { return; }
    if (words.length > 240) { mixLink.hash = "long"; return; }
    if (!window.BroadcastChannel) { return; }
    try {
      var id = Array.from(crypto.getRandomValues(new Uint32Array(4))).join("-");
      var channel = new BroadcastChannel("font-kku.mix." + id);
      var timer = setTimeout(function () { channel.close(); }, 15000);
      channel.onmessage = function (event) {
        if (event.data !== "ready") { return; }
        channel.postMessage({ text: words });
        clearTimeout(timer);
        channel.close();
      };
      mixLink.hash = "draft=" + id;
    } catch (_error) { /* 탭 간 통신을 막은 환경은 기본 문장으로 연다. */ }
  }
  if (mixLink) {
    mixLink.addEventListener("click", handoff);
    mixLink.addEventListener("auxclick", handoff);
  }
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

  /* 분필·도면·네온처럼 밝은 색으로 그리는 글꼴은 흰 바탕에서 보이지 않는다. 이 목록이 견본에 까는 바탕(테마 자료의 tone)을 작업실의
   * 미리보기·자소판 칸·검수 칸과 받는 웹 페이지에도 쓴다. 색을 어둡게 고쳐 흰 바탕에서도 읽히면 깔지 않는다. 새 이름으로 저장한 글꼴은
   * CSS 첫 줄에 남은 기본 글꼴 이름(scripts/build_derived_fonts.js가 적는다)으로 찾는다. manifest.base는 자모 배치의 바탕이라 색을 모른다. */
  function fontPaper() {
    var origin = /^\s*\/\* ([a-z0-9][a-z0-9-]*) — 파생 폰트/.exec(Studio.css() || "");
    var id = origin ? origin[1] : Studio.state.fontId;
    var light = (getComputedStyle(Studio.host).color.match(/[\d.]+/g) || []).slice(0, 3).reduce(function (sum, value, index) {
      return sum + Math.pow(value / 255, 2.2) * [0.2126, 0.7152, 0.0722][index];
    }, 0);
    if (!id || light < 0.5) { return Promise.resolve(null); }
    return Studio.need("looks").then(function (value) {
      var entry = value.fonts[id] || value.themes[id];
      var tone = entry && value.tones[entry.tone];
      return tone && tone.ink !== value.tones.light.ink ? { font: id, name: tone.name, background: tone.background, ink: tone.ink } : null;
    }, function () { return null; });
  }

  var root = document.querySelector("[data-studio]");
  var paperTurn = 0;

  function syncPaper() {
    var turn = paperTurn += 1;
    fontPaper().then(function (paper) {
      if (turn !== paperTurn || (paper ? paper.background : "") === (root.dataset.studioPaper || "")) { return; }
      if (paper) { root.dataset.studioPaper = paper.background; } else { delete root.dataset.studioPaper; }
      root.style.setProperty("--studio-paper", paper ? paper.background : "");
      root.style.setProperty("--studio-paper-ink", paper ? paper.ink : "");
    });
  }

  Studio.fontPaper = fontPaper;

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

  /* 글꼴 목록의 바탕 정보가 빠지면 꾸러미를 만든 테마에서 찾는다. */
  function baseOf(id) {
    var font = catalog.fonts.find(function (entry) { return entry.id === id; });
    return (font && font.base) || (details(id).shortcut === id && details(id).font) || "";
  }

  function isShortcut(id) {
    return sections.some(function (entry) { return entry.key === "shortcut" && entry.ids.includes(id); });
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
      var base = isShortcut(id) && baseOf(id);
      return [id, nameOf(id), details(id).use, base && nameOf(base) + " 꾸러미"].concat(aliases, entry && entry.keywords)
        .some(function (word) { return key(word).includes(query); });
    });
  }

  var purposes = { auto: "짜임별 자모 배치", "sprite-example": "두 줄로 시작", "sprite-system": "받침까지 다듬기" };

  /* 목록의 설명은 견본을 그리는 순서와 무관하다. 테마나 목록이 늦게 오면 빈 곳만 채운다. */
  function describe(item, id) {
    var base = baseOf(id);
    if (base) {
      item.dataset.studioFontBase = base;
      item.title = "바탕 " + nameOf(base) + " (" + base + ")";
      if (isShortcut(id) && !item.querySelector(".studio-font-origin")) {
        item.querySelector(".studio-font-id").appendChild(make("span", "studio-font-origin", nameOf(base) + " 바탕"));
      }
    }
    var hint = purposes[id] || details(id).use;
    var px = details(id).sampleSize;
    if (px) hint += " · " + px + "px";
    if (hint && !item.querySelector(".studio-font-use")) {
      item.querySelector(".studio-font-name").appendChild(make("small", "studio-font-use", hint));
    }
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
    describe(item, id);
    var sample = make("span", "studio-font-sample");
    sample.setAttribute("aria-hidden", "true");
    sample.dataset.studioFontSample = id;
    item.appendChild(sample);
    rows.set(id, item);
    return item;
  }

  /* 직접 적은 문장이 우선이다. 기본 예문일 때만 첫소리의 자리, 획의 결, 겹받침을
   * 각 분류 안에서 같은 글자로 비교한다. */
  var phrases = { sebeol: "고 과 곽", texture: "봄바람", making: "값 읽 흙", shortcut: "밤의 빛" };

  // 표시할 글자의 끝을 확인한 뒤 그 앞부분만 NFC로 합친다. 원문 전체를 분절하거나 정규화하지 않는다.
  function snippet(value, limit) {
    var end = Math.min(value.length, limit * 2 + 2);
    while (true) {
      if (end < value.length && /[\ud800-\udbff]/.test(value.charAt(end - 1))) { end++; }
      var count = 0, used = 0;
      for (var part of Util.previewSegments(value.slice(0, end))) {
        used = part.index + part.segment.length;
        if (++count === limit) { break; }
      }
      if (end === value.length || used < end) {
        return { text: value.slice(0, used).normalize("NFC"), clipped: used < value.length };
      }
      // 마지막 글자에 부호나 이모지가 더 이어질 수 있다. 글자의 끝이 확인될 때까지만 범위를 늘린다.
      end = Math.min(value.length, end * 2);
    }
  }

  function excerpt() {
    if (phrase.value) return phrase.value;
    var text = input.value.trim();
    if (!text || text === input.defaultValue.trim()) {
      return (!key(search.value) && phrases[section]) || "봄밤의 빵집";
    }
    return snippet(text, 6).text;
  }

  /* fontInfo.loaded는 CSS까지만 확인한다. 런타임이 나눈 그림을 받은 경우에는 자소판을 다시 청하지 않는다.
   * 칸이 비어 있을 때는 렌더 알림을 기다린다. WebKit처럼 자소판을 통째로 쓰는 경우에만 주소를 직접 확인한다. */
  function checkImage(entry) {
    var host = entry.host;
    var waiting = '[data-fy-sprite-cell="wait"]';
    function check() {
      if (!host.isConnected) { return false; }
      if (!host.querySelector("[data-sprite-jamo]")) { return true; }
      if (!host.querySelector(waiting) && host.querySelector("[data-fy-sprite-cell]")) { return true; }
      var mask = host.dataset.fySpritePaint === "mask";
      if (entry.image && mask === entry.mask) { return entry.image; }
      var image = getComputedStyle(host).getPropertyValue("--fy-sprite-url").trim();
      var url = /^url\(["']?(.*?)["']?\)$/.exec(image);
      if (!url) { return false; }
      entry.mask = mask;
      var loading = new Promise(function (resolve) {
        var probe = new Image();
        // CSS 마스크와 같은 방식으로 받아 WebKit이 같은 파일을 다시 내려받지 않게 한다.
        if (mask && location.protocol !== "file:") { probe.crossOrigin = "anonymous"; }
        probe.onload = function () { resolve(true); };
        probe.onerror = function () {
          if (entry.image === loading) { entry.image = null; }
          resolve(false);
        };
        probe.src = url[1];
      });
      entry.image = loading;
      return loading;
    }
    if (!host.querySelector(waiting)) { return check(); }
    return new Promise(function (resolve) {
      // 렌더 알림이 오지 않으면 직접 그림을 확인한다.
      var timer = setTimeout(finish, 5000);
      function finish() {
        clearTimeout(timer);
        host.removeEventListener("font-kku:render", painted);
        resolve(check());
      }
      function painted() {
        if (!host.isConnected || !host.querySelector(waiting)) { finish(); }
      }
      host.addEventListener("font-kku:render", painted);
    });
  }

  function confirmSample(sample, entry) {
    var turn = ++entry.turn, host = entry.host;
    sample.dataset.drawn = "loading";
    function failed() {
      if (turn !== entry.turn) { return; }
      sample.dataset.drawn = "failed";
      sample.style.backgroundColor = sample.style.color = "";
      sample.shadowRoot.replaceChildren(make("small", "", "견본 없음"));
    }
    entry.ready = entry.styles.then(function () {
      var info = window.FontKku.fontInfo(host);
      if (!host.isConnected || !info || !info.loaded) { return false; }
      // 기기의 영문·숫자만 놓으면 그림 자소판이 없어도 지금 문구는 그릴 수 있다.
      return host.dataset.fyMaterial !== "sprite" || checkImage(entry);
    }).then(function (ok) {
      if (turn !== entry.turn) { return; }
      if (ok) { sample.dataset.drawn = "true"; } else { failed(); }
    }, failed);
    return entry.ready;
  }

  /* 목록과 비교 창이 같은 글꼴 CSS와 칠을 쓴다. 각 칸은 글꼴을 바꾸면 새 그림자 트리를 쓴다. */
  function drawSample(sample, text, options) {
    var id = options ? options.id : sample.dataset.studioFontSample;
    var saved = samples.get(sample);
    // 고대비에서는 흰 분필의 바탕도 흰색이 될 수 있다. 견본만 코어의 시스템 색 마스크로 그린다.
    var singleInk = contrast.matches || (options ? options.mono : !themes.tones || (!ink.hidden && mono.checked));
    var inkChanged = sample.hasAttribute("data-mono") !== singleInk;
    sample.toggleAttribute("data-mono", singleInk);
    // 바탕 자료를 못 받은 뒤에 다시 열면, 이전 견본도 제 바탕과 칠을 되찾는다.
    var tone = (themes.tones || {})[details(id).tone || "light"];
    if (tone) {
      sample.style.backgroundColor = tone.background;
      sample.style.color = tone.ink;
    }
    if (saved && sample.dataset.drawn !== "failed") {
      /* --fy-sprite-paint는 런타임이 그릴 때 읽는다. 색만 바꾸어도 마스크 도장을 다시 찍어야 한다. */
      if (inkChanged || sample.dataset.text !== text) {
        sample.dataset.text = text;
        window.FontKku.render(saved.host, { text: text });
        return confirmSample(sample, saved);
      }
      return saved.ready;
    }
    // 검색과 다시 열기에서 실패한 칸만 재시도한다. 기존 그림자 트리에 새 바탕 요소를 넣는다.
    var shadow = sample.shadowRoot || sample.attachShadow({ mode: "open" });
    sample.dataset.drawn = "loading";
    shadow.replaceChildren();
    var file = id === "auto" ? catalog.defaultFont : id;
    var href = new URL("profiles/" + file + ".css", Studio.coreHref()).href;
    var style = make("style", "", ":host([data-mono]) font-kku { --fy-sprite-paint: mask; --fy-glow: none;" +
      " color: #1d1b26; text-shadow: none; }" +
      ":host([data-mono]) :is([part~=jamo], [part~=content]) { color: inherit; -webkit-text-fill-color: currentColor;" +
      " -webkit-text-stroke-color: currentColor; text-shadow: none; }");
    var host = make("font-kku", "", text);
    host.setAttribute("size", "var(--studio-sample-size, 1em)");
    if (id !== "auto") { host.setAttribute("font", id); }
    var sheets = [Studio.coreHref(), href].map(function (url) {
      return window.FontKku.loadFont(url, { root: shadow });
    });
    shadow.append(style, host);
    sample.dataset.text = text;
    var entry = { host: host, styles: Promise.all(sheets), turn: 0 };
    samples.set(sample, entry);
    return confirmSample(sample, entry);
  }

  /* 보이는 분류만 최대 넷씩. 검색·분류가 바뀌거나 닫히면 이전 대기열은 더 청하지 않는다. */
  function drawSamples() {
    var ticket = ++draw;
    var queue = Array.from(choices.querySelectorAll("[data-studio-font-sample]"));
    var text = excerpt();
    /* 같은 글자 크기로 비교한다. 띄어쓰기는 반 칸으로 잡고 그림 자소의 여백을 남긴다. */
    var length = 0;
    for (var part of Util.previewSegments(text)) { length += /\s/.test(part.segment) ? 0.5 : 1; }
    choices.style.setProperty("--studio-sample-length", String(length));
    panel.dataset.samples = "drawing";
    async function next() {
      await themesReady;
      while (queue.length && ticket === draw) {
        var sample = queue.shift();
        await drawSample(sample, text);
      }
    }
    Promise.all([next(), next(), next(), next()]).then(function () {
      if (ticket !== draw) { return; }
      panel.dataset.samples = "drawn";
      if (contrast.matches) {
        status.textContent += " · 고대비 한 색";
      } else if (!themes.tones) {
        if (document.activeElement === mono) { search.focus(); }
        ink.hidden = true;
        if (hasInkChoice()) { status.textContent = sectionHint(true); }
        status.textContent += " · 바탕 자료를 받지 못해 한 색으로 표시합니다.";
      }
      var missing = choices.querySelectorAll('[data-drawn="failed"]').length;
      if (missing) {
        status.textContent += " · 견본 " + missing + "개를 받지 못했습니다. 목록을 다시 열어 주세요.";
      }
    });
  }

  // 비교 창에서 찾기를 눌러도 고르는 일과 미저장 확인은 기존 목록에 맡긴다.
  function locate(id) {
    Studio.header.open("font");
    search.value = id;
    render();
    (rows.get(id) || search).focus();
  }

  function sectionHint(singleInk) {
    return {
      sebeol: "첫소리와 받침의 자리를 비교해 보세요.",
      texture: singleInk ? "획의 결" : mono.checked ? "한 색으로 본 획의 결" : "권장 바탕의 획",
      making: "그림 자소를 그려 넣을 바탕을 고르세요.",
      shortcut: singleInk || mono.checked ? "꾸밈을 뺀 바탕 글꼴" : "세벌과 고딕에 입힌 꾸밈"
    }[section];
  }

  function hasInkChoice() {
    return !key(search.value) && (section === "texture" || section === "shortcut");
  }

  // 저장 창구의 내 글꼴은 비교에 쓰지 않는다. 단추의 설명과 실제 A를 같은 줄에서 구한다.
  function firstFont() {
    var pick = choices.querySelector('[tabindex="0"]') || choices.firstElementChild;
    return pick ? pick.dataset.studioFontOption : selected;
  }

  function describeCompare() {
    var all = sections.find(function (group) { return group.key === "all"; });
    var id = firstFont();
    compare.title = all && all.ids.length > 1
      ? "A · " + nameOf(all.ids.includes(id) ? id : all.ids[0]) + " — 작품을 그대로 두고 비교합니다."
      : "기본 제공 글꼴을 비교합니다.";
  }

  /* 목록을 닫거나 다시 열었으면 늦게 도착한 모듈이 작업실의 초점을 가져가지 않는다. */
  var compareTurn = 0;
  compare.addEventListener("click", function () {
    if (compare.hasAttribute("aria-busy")) { return; }
    var turn = ++compareTurn;
    compare.setAttribute("aria-busy", "true");
    status.textContent = "비교 도구를 받는 중…";
    Promise.all([Studio.need("fontCompare"), themesReady]).then(function (modules) {
      if (turn !== compareTurn || panel.hidden) { return; }
      compare.removeAttribute("aria-busy");
      var all = sections.find(function (group) { return group.key === "all"; });
      if (!all || all.ids.length < 2) {
        status.textContent = "글꼴 목록을 받은 뒤 다시 열어 주세요.";
        return;
      }
      var sample = choices.querySelector("[data-studio-font-sample]");
      var host = sample && sample.shadowRoot && sample.shadowRoot.querySelector("font-kku");
      var size = host && host.dataset.fyUpgraded ? parseFloat(getComputedStyle(host).fontSize) : null;
      // 파일을 열었을 때 한 줄 입력 칸에서 빠진 줄바꿈도 비교 창으로 보낸다.
      var original = Studio.previewText(), trimmed = original.trim();
      var options = {
        ids: all.ids, first: firstFont(),
        name: nameOf, details: details, base: function (id) { return isShortcut(id) && baseOf(id); },
        original: original, sample: excerpt(), size: size, snippet: snippet,
        useOriginal: !phrase.value && trimmed && trimmed !== input.defaultValue.trim(),
        hasColors: Boolean(themes.tones), mono: hasInkChoice() && mono.checked, paint: drawSample, locate: locate
      };
      closeMenu(true);
      modules[0].open(options);
    }, function () {
      if (turn !== compareTurn) { return; }
      compare.removeAttribute("aria-busy");
      status.textContent = "비교 도구를 받지 못했습니다. 다시 눌러 주세요.";
    });
  });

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

  function render(keepPlace) {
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
    // 문구와 칠만 바꾼 뒤에도 자판으로 살펴보던 글꼴이 A다. 검색이나 분류를 바꾸면 새 목록에서 시작한다.
    var previous = keepPlace === true && choices.querySelector('[tabindex="0"]');
    var active = items.includes(previous) ? previous : items.includes(checked) ? checked : items[0];
    items.forEach(function (item) { item.tabIndex = item === active ? 0 : -1; });
    /* 같은 목록을 다시 여는 경우 그림자 트리와 CSS 링크를 떼었다 붙이지 않는다. */
    if (choices.childElementCount !== items.length || items.some(function (item, index) { return choices.children[index] !== item; })) {
      choices.replaceChildren(...items);
    }
    if (active !== previous) { list.scrollTop = 0; }
    describeCompare();
    var total = ids.length + filterStore();
    var first = mine.querySelector("button:not([hidden])");
    if (first) { first.tabIndex = ids.length ? -1 : 0; }
    ink.hidden = contrast.matches || !hasInkChoice();
    status.textContent = query ? (total ? "검색 결과 " + total + "개" : "일치하는 글꼴이 없습니다.")
      : sectionHint(contrast.matches) || "미리보기 · " + excerpt() + (section === "all" ? " · 전체 " + ids.length + "개" : "");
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
        var bits = [entry.rev && "판 " + String(entry.rev).slice(0, 7), entry.updatedAt && !isNaN(when) && when.toLocaleString(), Util.actorName(entry.actor)];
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
    var active = event.target;
    if (!active.matches("button")) { return; }
    list.querySelectorAll("button").forEach(function (item) { item.tabIndex = item === active ? 0 : -1; });
    // Firefox는 줄의 일부만 보여도 멈춘다. 설명과 초점 테두리까지 목록 안에 들이고 뒤쪽 문서는 움직이지 않는다.
    if (active.matches(":focus-visible")) {
      for (var area of [list, panel]) {
        if (area.scrollHeight <= area.clientHeight) { continue; }
        var row = active.getBoundingClientRect(), box = area.getBoundingClientRect();
        if (row.top < box.top) { area.scrollTop += row.top - box.top; }
        else if (row.bottom > box.bottom) { area.scrollTop += row.bottom - box.bottom; }
      }
    }
    describeCompare();
  });
  function refresh() { render(true); }
  mono.addEventListener("change", refresh);
  phrase.addEventListener("change", refresh);
  contrast.addEventListener("change", function () {
    if (panel.hidden) { return; }
    if (contrast.matches && document.activeElement === mono) { search.focus(); }
    refresh();
  });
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
    rows.forEach(describe);
  });
  Studio.on("load", syncFont);
  Studio.on("render", syncFont);
  Studio.on("render", syncPaper);
  if (Studio.css()) { syncPaper(); } // 첫 글꼴이 이 메뉴보다 먼저 그려졌을 수 있다(WebKit)
  input.addEventListener("input", function () {
    if (!panel.hidden) { render(); }
  });
  syncFont();

  return {
    onOpen: function () {
      search.value = "";
      mono.checked = false;
      phrase.value = "";
      phrase.options[0].textContent = input.value.trim() && input.value.trim() !== input.defaultValue.trim() ? "내 문장" : "기본 예문";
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
        } else {
          rows.forEach(describe);
          if (!panel.hidden && key(search.value)) { refresh(); }
        }
      }, function () { /* 이름·ID와 원본은 테마 자료가 없어도 고를 수 있다. */ });
      buildGroups();
      loadStore();
      render();
    },
    onClose: function () {
      compareTurn += 1;
      compare.removeAttribute("aria-busy");
      draw += 1;
      storeLoad += 1;
    }
  };
};
