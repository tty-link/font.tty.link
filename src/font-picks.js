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
    var pageFonts = new Set(["auto", ...window.FontKkuShowcase.fonts().map(font => font.id)]);
    var lineup = window.FontKkuThemes.lineup || original;
    var byId = new Map(fonts.map(function (font) { return [names.canonical(font.id), font]; }));
    var presets = Object.assign({}, lineup.groups, {
      fonts: lineup.featured,
      pair: ["auto", "jikgyeol"],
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
    var pair = find("pair"), duo = find("duo"), look = find("look"), recommend = find("recommend");
    var blind = find("blind"), line = find("line"), test = find("test"), larger = find("larger");
    var previousSize, pairSize;
    var pairs = [
      ["bracket", "prompt"], ["kongkong", "nyang"], ["nyang", "puding"], ["danmalgi", "nyang"],
      ["sprite-system", "dojang"], ["riso", "saekdong"], ["geumbak", "glitch"], ["neon", "sticker"],
      ["noseondo", "hoero"], ["bareun", "gothic"], ["madang", "golmok"], ["munjang", "chaekgalpi"],
      ["auto", "jikgyeol"], ["pilgi", "dunggeun"]
    ].filter(function (ids) { return ids.every(function (id) { return byId.has(id); }); });
    pairs.forEach(function (ids) {
      duo.add(new Option(ids.map(function (id) { return byId.get(id).displayName; }).join(" · "), ids.join(",")));
    });

    function matchPair(id) {
      if (!id || presets.pair.includes(id)) return;
      var match = pairs.find(function (ids) { return ids.includes(id); });
      presets.pair = [id, match ? match.find(function (key) { return key !== id; }) : "auto"];
    }

    function describePair() {
      if (pair.hidden) return;
      var named = pairs.find(function (ids) { return ids.every(function (id) { return presets.pair.includes(id); }); });
      duo.value = named ? named.join(",") : "";
      var px = selected.font.sampleSize;
      recommend.textContent = px ? "선택한 글꼴 권장 크기 · " + px + "px" : "제목 크기 · 64px";
      var max = Math.max(...sheets.map(function (sheet) { return sheet.font.sampleSize || 0; }));
      larger.value = String(max || 64);
      larger.textContent = previousSize ? "이전 크기 · " + previousSize + "px" :
        max ? "둘 중 큰 권장 크기 · " + max + "px" : "같은 크기 · 64px";
      larger.hidden = !previousSize && (!max || (max === px && !blind.checked));
      if (previousSize && size.value !== larger.value) {
        size.value = larger.value;
        resizeSamples();
      }
      updateProof();
    }

    function updateProof() {
      var anonymous = !pair.hidden && blind.checked;
      var oneLine = !pair.hidden && line.checked;
      root.toggleAttribute("data-blind", anonymous);
      root.toggleAttribute("data-line", oneLine);
      find("hint").hidden = !oneLine;
      if (pair.hidden) return;
      sheets.forEach(function (sheet, i) {
        var name = "견본 " + (i + 1);
        sheet.node.querySelector(".fp-anonymous").textContent = name;
        sheet.radio.setAttribute("aria-label", name + (anonymous ? "" : " " + sheet.font.displayName) + " 선택");
        if (anonymous) sheet.radio.removeAttribute("aria-describedby");
        else sheet.radio.setAttribute("aria-describedby", "fp-note-" + i);
        var stage = sheet.node.querySelector(".fp-stage");
        if (oneLine) {
          stage.tabIndex = 0;
          stage.setAttribute("role", "region");
          stage.setAttribute("aria-label", name + " 좌우로 보기");
        } else {
          stage.removeAttribute("tabindex");
          stage.removeAttribute("role");
          stage.removeAttribute("aria-label");
          stage.scrollLeft = 0;
        }
      });
    }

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

    function profileUrl(id) {
      return new URL("lib/profiles/" + id + ".css", location.href).href;
    }

    // 긴 목록을 펼칠 때 뒤쪽 글꼴의 CSS부터 함께 요청한다. 네 칸을 그릴 때마다
    // 늦게 도착한 스타일로 이전 견본까지 다시 해석하는 일을 줄인다.
    const listStyles = new Map();
    function requestListStyles(items) {
      const known = new Set(Array.from(document.head.querySelectorAll('link[rel~="stylesheet"]'), link => link.href));
      const links = document.createDocumentFragment();
      for (const sheet of items) {
        if (sheet.id === "auto") continue;
        const id = sheet.id;
        const href = profileUrl(id);
        if (known.has(href)) continue;
        known.add(href);
        const link = document.createElement("link");
        link.rel = "stylesheet";
        link.href = href;
        const pending = { link };
        listStyles.set(href, pending);
        function settled(event) {
          link.removeEventListener("load", settled);
          link.removeEventListener("error", settled);
          if (event.type === "error") link.remove();
          if (listStyles.get(href) !== pending) return;
          listStyles.delete(href);
          // 코어가 도착한 스타일을 함께 반영한 뒤에도 글꼴이 빠진 칸만 다시 시도한다.
          // 그동안 검색이나 선택이 바뀌었으면 지금 목록에서 이미 그린 칸만 찾는다.
          if (pending.needed) requestAnimationFrame(function () {
            sheets.forEach(function (item) {
              if (item.id === id && !item.host.classList.contains("fp-wait")) ensureFont(item);
            });
          });
        }
        link.addEventListener("load", settled);
        link.addEventListener("error", settled);
        links.append(link);
      }
      document.head.append(links);
    }

    // 직접 고른 견본과 모두 펼친 목록은 화면 밖에서도 인쇄할 수 있어야 한다.
    function ensureFont(sheet) {
      if (sheet.id !== "auto" && !window.FontKku.fontInfo(sheet.host)?.loaded) {
        var host = sheet.host;
        const href = profileUrl(sheet.id);
        const pending = listStyles.get(href);
        // 미리 요청한 링크에 loadFont까지 연결하면 CSS마다 문서 전체를 다시 맞춘다.
        if (pending?.link.isConnected) {
          pending.needed = true;
          return;
        }
        window.FontKku.loadFont(href).catch(function () {
          if (host.isConnected && sheet.host === host && !window.FontKku.fontInfo(host)?.loaded) {
            sheet.node.querySelector(".fp-use").textContent = "글꼴을 불러오지 못했습니다.";
          }
        });
      }
    }

    function choose(sheet) {
      selected = sheet;
      find("foot").hidden = !sheet;
      if (!sheet) return;
      finish(sheet);
      describePair();
      sheets.forEach(function (item) {
        item.radio.checked = item === sheet;
        item.node.classList.toggle("is-picked", item === sheet);
      });
      ensureFont(sheet);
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
      find("format").textContent = names.localOnly(sheet.id) ?
        "복사 코드에는 개발판 lib 폴더가 필요해요. 한 파일로 받으면 그대로 열려요." :
        "복사 코드는 공개판을 불러와요. 한 파일로 받으면 이 판을 담아요.";
      find("create").hidden = !pageFonts.has(sheet.id);
      find("scope").textContent = find("create").hidden
        ? "이 글꼴은 새 페이지 만들기에서 지원하지 않아요. 코드 복사로 가져가세요."
        : names.localOnly(sheet.id) ? "새 페이지에서는 이 개발판 글꼴을 AI 요청 글에만 넣을 수 있어요."
        : "새 페이지에는 글꼴과 제목 문구만 옮겨요. 비교한 색과 크기는 코드 복사로 가져가세요.";
    }

    function pointsToFont(hash) {
      return Boolean(hash && byId.has(names.canonical(hash.slice(1))));
    }
    function pointsToEditor(hash) {
      return /^#(?:kku|compose)=/.test(hash);
    }

    // 비교에서 고른 모양만 주소에 남긴다. 검색어·문장은 보내지 않고, 꾸미기·조합기 주소도 건드리지 않는다.
    function rememberChoice() {
      if (!selected || pointsToEditor(location.hash)) return;
      var url = new URL(location.href);
      url.searchParams.set("font", selected.id);
      if (pointsToFont(url.hash)) url.hash = "";
      // 뒤로 돌아왔을 때도 크기, 칠, 고른 쌍을 같이 복원한다. 개인 문장과 검색어는 담지 않는다.
      var view = {
        font: selected.id, preset: preset, size: selected.host.dataset.size, mono: selected.mono, look: selected.look,
        ids: selected.select ? sheets.map(function (item) { return item.id; }) : null
      };
      try { history.replaceState(Object.assign({}, history.state, { fontComparison: view }), "", url); }
      catch (_) { /* 로컬 파일에서도 현재 화면의 선택은 유지한다. */ }
    }

    function note(font, id) {
      if (!pair.hidden) {
        if (font.legacy) return "바탕 글꼴 " + byId.get(font.base).displayName + " · 원래 꾸밈 " + font.originalLook;
        return (font.use || font.material) + (font.sampleSize ? " · 권장 " + font.sampleSize + "px" : "");
      }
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

    function setFont(sheet, id, defer) {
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
      var light = pair.hidden && sheet.select && !font.legacy;
      sheet.look = pair.hidden ? "" : look.value;
      sheet.tone = sheet.look ? window.FontKkuThemes.looks[sheet.look].tone :
        light || sheet.mono ? "light" : font.tone || "light";
      sheet.ink = sheet.look ? "" : sheet.mono ? window.FontKkuThemes.tones.light.ink : themes.inkFor(id, sheet.tone);
      var stage = sheet.node.querySelector(".fp-stage");
      stage.dataset.tone = sheet.tone;
      if (!pair.hidden) stage.style.backgroundColor = window.FontKkuThemes.tones[sheet.tone].background;
      function sample(text) {
        var host = document.createElement("span");
        host.className = defer ? "fp-wait" : "font-kku";
        if (sheet.mono) host.classList.add("fp-mono-ink");
        if (sheet.look) host.classList.add("kku-look-" + sheet.look);
        host.dataset.size = size.value;
        host.dataset.wrapUnit = "glyph";
        host.dataset.font = id;
        if (sheet.ink) {
          host.style.color = sheet.ink;
          host.style.setProperty("--fy-sprite-paint", "mask");
        }
        host.textContent = text;
        return host;
      }
      sheet.host = sample(window.FontKkuDemo.previewText(phrase));
      sheet.samples = [sheet.host];
      if (!pair.hidden) {
        sheet.samples.push(sample("꽃길 산책"), sample("엄마 마음"));
        if (test.checked) sheet.samples.push(sample("파도 모임"));
      }
      stage.replaceChildren(...sheet.samples);
    }

    // 긴 목록의 이름·라디오와 원문은 한 번에 놓는다. 첫 여덟 장(한 열은 네 장)과 고른 글꼴부터 찍고
    // 나머지는 한 번에 네 장씩 만든다. 검색이 바뀌면 이전 대기열을 버린다.
    var frame, waiting = [], shownSearch = "";
    function prepare(sheet) { return sheet.host.classList.replace("fp-wait", "font-kku"); }
    function finish(sheet) {
      if (prepare(sheet)) window.FontKku.upgrade(sheet.host);
    }
    function drawNext() {
      var batch = waiting.splice(0, 4);
      var prepared = batch.filter(prepare);
      if (prepared.length) window.FontKku.upgradeAll(list);
      batch.forEach(ensureFont);
      if (waiting.length) frame = requestAnimationFrame(drawNext);
    }
    window.addEventListener("beforeprint", function () {
      if (!waiting.length) return;
      cancelAnimationFrame(frame);
      var rest = waiting.splice(0);
      rest.forEach(prepare);
      window.FontKku.upgradeAll(list);
      rest.forEach(ensureFont);
    });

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
        var id = select.value;
        if (!pair.hidden) {
          // 2번 칸에서 1번과 같은 이름을 고르면 두 자리를 맞바꾼다.
          var other = sheets[1 - i];
          if (id === other.id) setFont(other, sheet.id);
          presets.pair[1 - i] = other.id;
          presets.pair[i] = id;
        }
        setFont(sheet, id);
        window.FontKku.upgradeAll(list);
        choose(sheet);
        rememberChoice();
      });
    }

    function show(preferred) {
      shownSearch = search.value;
      var query = normalized(search.value);
      cancelAnimationFrame(frame);
      waiting = [];
      var browsing = Boolean(query) || preset !== "pair";
      if (browsing && !pair.hidden) pairSize = previousSize || size.value;
      if (browsing) previousSize = undefined;
      pair.hidden = browsing;
      if (!pair.hidden) matchPair(preferred);
      if (pair.hidden) updateProof();
      size.min = pair.hidden ? "24" : "16";
      size.max = pair.hidden ? "80" : "112";
      if (!browsing && pairSize) {
        size.value = pairSize;
        pairSize = undefined;
      }
      updateSize();
      var ids = query ? matches(query) : presets[preset];
      var manual = !pair.hidden || (!query && (preset === "shapes" || preset === "strokes"));
      mono.parentElement.hidden = Boolean(query) || preset !== "texture";
      buttons.forEach(function (button) {
        button.setAttribute("aria-pressed", String(!query && preset === button.dataset.picksPreset));
      });
      find("results").hidden = !query;
      find("status").textContent = ids.length ? "검색 결과 " + ids.length + "종" : "맞는 글꼴이 없습니다.";
      list.hidden = !ids.length;
      list.dataset.count = String(ids.length);
      var firstCount = window.matchMedia("(max-width: 560px)").matches ? 4 : 8;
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
        var defer = ids.length > 8 && i >= firstCount && id !== preferred;
        setFont(sheet, id, defer);
        if (defer) waiting.push(sheet);
        sheet.radio.addEventListener("focus", function () { finish(sheet); });
        return sheet;
      });
      list.replaceChildren(...sheets.map(function (sheet) { return sheet.node; }));
      window.FontKku.upgradeAll(list);
      choose(sheets.find(function (sheet) { return sheet.id === preferred; }) || sheets[0]);
      if (waiting.length) {
        frame = requestAnimationFrame(function () {
          sheets.slice(0, firstCount).forEach(ensureFont);
          if (!query) requestListStyles(waiting);
          frame = requestAnimationFrame(drawNext);
        });
      } else if (preset === "all" || !pair.hidden) sheets.forEach(ensureFont);
    }

    function write() {
      find("warning").hidden = true;
      phrase = readText();
      var preview = window.FontKkuDemo.previewText(phrase);
      sheets.forEach(function (sheet) {
        if (sheet.host.classList.contains("fp-wait")) sheet.host.textContent = preview;
        else if (sheet.host.dataset.source !== preview) window.FontKku.refresh(sheet.host, { text: preview });
      });
    }

    // 기존 글꼴 주소는 아래 견본 행 또는 테마 카드를 연다. 위로 돌아와도 같은 글꼴을 고른 상태다.
    function reveal() {
      var hash = pointsToFont(location.hash) ? location.hash.slice(1) : "";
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
    function chosenText() {
      return input.value === phrase ? KkuLetters.selected(phrase, input) : phrase;
    }
    function usePhrase(event) {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      var text = chosenText();
      if (text === null || KkuLetters.prefix(text, 40) !== text) {
        event.preventDefault();
        find("warning").textContent = text === null ? "한 글자가 나뉘었어요. 글자 전체를 선택해 주세요." :
          "원문은 그대로예요. 옮길 부분을 40자 안에서 선택해 주세요.";
        find("warning").hidden = false;
        input.focus();
        return;
      }
      if (selected) rememberChoice();
      find("warning").hidden = true;
      var destination = this.dataset.picksUse || (selected.font.legacy ? "themes" : "fonts");
      if (destination === "fonts") {
        var field = document.querySelector("[data-tester] [name=text]");
        field.dataset.fromComparison = "";
        field.value = text;
        field.dispatchEvent(new Event("input", { bubbles: true }));
      } else {
        var choice = selected && !root.hasAttribute("data-blind") ?
          { font:selected.id, look:selected.look, tone:selected.tone } : null;
        themes.useComparison(destination, text, choice);
      }
    }
    root.querySelectorAll("[data-picks-use], [data-picks-about]").forEach(link => link.addEventListener("click", usePhrase));
    find("create").addEventListener("click", function () {
      if (!selected || this.hidden || !pageFonts.has(selected.id)) return;
      const text = chosenText();
      const error = text === null ? "한 글자가 나뉘었어요. 글자 전체를 선택해 주세요." : KkuTools.textError("title.html", text);
      if (error) { find("scope").textContent = error; return; }
      rememberChoice();
      KkuTools.sendText("create.html", { text, font:selected.id }, message => { find("scope").textContent = message; });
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
    function repaint() {
      show(selected.id);
      rememberChoice();
    }
    mono.addEventListener("change", repaint);
    look.addEventListener("change", repaint);
    blind.addEventListener("change", describePair);
    line.addEventListener("change", updateProof);
    test.addEventListener("change", repaint);
    // 브라우저는 고정한 받기 단추 뒤의 라디오 단추도 보이는 것으로 여길 수 있다.
    list.addEventListener("focusin", function ({ target }) {
      // WebKit은 방향키로 고른 라디오 단추에도 :focus-visible을 붙이지 않는다.
      if (!target.matches('input[type="radio"], :focus-visible')) return;
      requestAnimationFrame(function () {
        if (target !== document.activeElement) return;
        const foot = find("foot");
        const top = (document.querySelector(".k-header")?.getBoundingClientRect().bottom || 0) + 8;
        const bottom = innerHeight - (getComputedStyle(foot).position === "sticky" ? foot.offsetHeight : 0) - 8;
        const sheet = target.closest(".fp-sheet").getBoundingClientRect();
        const box = sheet.height <= bottom - top ? sheet : target.getBoundingClientRect();
        const shift = box.top < top ? box.top - top : Math.max(0, box.bottom - bottom);
        if (Math.abs(shift) >= 1) window.scrollBy({ top:shift, behavior:"instant" });
      });
    });
    list.addEventListener("keydown", function (event) {
      // WebKit에서 가로 스크롤 영역에 초점을 둬도 방향키가 문서를 움직일 수 있다.
      var stage = event.target;
      if (!root.hasAttribute("data-line") || !stage.matches(".fp-stage") || event.altKey ||
          event.ctrlKey || event.metaKey || event.shiftKey || event.isComposing) return;
      var step = Number(size.value);
      if (event.key === "ArrowLeft") stage.scrollLeft -= step;
      else if (event.key === "ArrowRight") stage.scrollLeft += step;
      else if (event.key === "Home") stage.scrollLeft = 0;
      else if (event.key === "End") stage.scrollLeft = stage.scrollWidth;
      else return;
      event.preventDefault();
    });
    duo.addEventListener("change", function () {
      if (!duo.value) {
        sheets[0].select.focus();
        return;
      }
      presets.pair = duo.value.split(",");
      show(presets.pair[0]);
      rememberChoice();
    });
    recommend.addEventListener("click", function () {
      size.value = String(selected.font.sampleSize || 64);
      size.dispatchEvent(new Event("input"));
      rememberChoice();
    });
    larger.addEventListener("click", function () {
      var current = size.value;
      size.value = previousSize || larger.value;
      previousSize = previousSize ? undefined : current;
      resizeSamples();
      describePair();
      rememberChoice();
    });
    function updateSize() {
      var cssSize = size.value + "px";
      find("output").value = cssSize;
      list.style.setProperty("--fp-size", cssSize);
    }
    function resizeSamples() {
      updateSize();
      sheets.forEach(function (sheet) {
        sheet.samples.forEach(function (host) { host.dataset.size = size.value; });
      });
    }
    size.addEventListener("input", function () {
      previousSize = undefined;
      pairSize = undefined;
      resizeSamples();
      describePair();
    });
    size.addEventListener("change", rememberChoice);
    function sampleCode(embedded) {
      return snippet(selected.font, phrase, selected.ink, selected.host.dataset.size,
        selected.tone, selected.mono, selected.look, embedded);
    }
    find("copy").addEventListener("click", function () {
      window.FontKkuSite.copyText(sampleCode(false), this);
    });
    window.FontKkuSheet.bind(find("save"), find("progress"), function () {
      if (!selected || root.hasAttribute("data-blind")) return null;
      return { id: selected.font.id || "sebul", name: selected.font.displayName,
        color: getComputedStyle(selected.host.parentElement).color, look: selected.look, content: sampleCode(true) };
    });
    if (window.matchMedia("(max-width: 720px)").matches) size.value = "32";
    updateSize();
    initDeviceComparison(input);
    // 주소로 바로 온 사람에게 대표 견본을 한 번 그렸다 지우면, 쓰지 않을 글꼴 파일까지 받아 버린다.
    var back = history.state?.fontComparison;
    // #layout 같은 절은 문서 안의 위치만 가리킨다. 글꼴·꾸미기·조합기를 지정한 링크는 그 선택을 우선한다.
    if (back && !pointsToFont(location.hash) && !pointsToEditor(location.hash) &&
        byId.has(back.font) && back.font === new URLSearchParams(location.search).get("font") &&
        Object.prototype.hasOwnProperty.call(presets, back.preset)) {
      var manual = ["pair", "shapes", "strokes"].includes(back.preset);
      if (manual && Array.isArray(back.ids) && back.ids.length === presets[back.preset].length &&
          back.ids.every(function (id) { return byId.has(id); }) && back.ids.includes(back.font)) {
        presets[back.preset] = back.ids;
      }
      if (presets[back.preset].includes(back.font)) {
        preset = back.preset;
        size.min = preset === "pair" ? "16" : "24";
        size.max = preset === "pair" ? "112" : "80";
        size.value = back.size;
        mono.checked = back.mono;
        look.value = back.look === "inju" ? "inju" : "";
        show(back.font);
      }
    }
    reveal();
    if (!selected) show();

    // 브라우저가 폼의 순번만 보고 복원한 값은 지금 고른 글꼴과 다를 수 있다.
    window.addEventListener("pageshow", function () {
      requestAnimationFrame(function () {
        search.value = shownSearch;
        if (readText() !== phrase) write();
        if (!selected) return;
        size.value = selected.host.dataset.size;
        updateSize();
        if (!mono.parentElement.hidden) mono.checked = selected.mono;
        if (!pair.hidden) look.value = selected.look;
        sheets.forEach(function (sheet) {
          if (sheet.select) sheet.select.value = sheet.id;
          sheet.radio.checked = sheet === selected;
        });
        describePair();
      });
    });
    window.addEventListener("hashchange", function () {
      if (pointsToFont(location.hash)) reveal();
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
    let separate = Boolean(letters.titleIssue(field.value));
    if (field.value && field.value !== field.defaultValue && !separate) title.value = field.value;
    function item() {
      return { ...letters.create(title.value), family:base.value, layout:layout.value };
    }
    function show() {
      active = true;
      const issue = letters.titleIssue(title.value);
      title.setCustomValidity(issue);
      title.setAttribute("aria-invalid", String(Boolean(issue)));
      if (issue) {
        status.textContent = issue + " 고치면 다시 비교하고 제목을 넘길 수 있어요.";
        return;
      }
      const model = item();
      model.text = FontKkuDemo.previewText(model.text, 12);
      root.style.setProperty("--df-length", Math.max(5.2, Array.from(model.text).length * 1.2));
      get("name").textContent = letters.layouts[model.layout][0];
      normal.textContent = model.text;
      normal.style.fontFamily = letters.stack(model.family);
      letters.paint(fitted, model);
      const note = separate ? "위 문장을 다 넘길 수 없어요. 비교할 제목을 따로 쓰세요. " :
        model.text !== title.value ? "앞 12자만 보여요. " : "";
      status.textContent = note + "기기에서 첫 서체를 쓸 수 없으면 다른 글꼴로 보일 수 있어요. 이름이 달라도 같은 모양일 수 있어요.";
    }
    function trackField(event) {
      if (event.isComposing) return;
      separate = Boolean(letters.titleIssue(field.value));
      if (!separate) title.value = field.value;
      if (active) show();
    }
    function trackTitle(event) {
      if (!event.isComposing) { separate = false; show(); }
    }
    for (const type of ["input", "compositionend"]) {
      field.addEventListener(type, trackField);
      title.addEventListener(type, trackTitle);
    }
    for (const select of [base, layout]) select.addEventListener("change", show);
    get("transfer").onclick = event => {
      if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
      if (!title.reportValidity()) return event.preventDefault();
      if (!title.value.trim()) return;
      event.preventDefault();
      try { KkuTools.send("device-font.html", item()); }
      catch (_) {
        status.textContent = "이 탭에서 제목을 전달할 수 없어요. 입력한 제목을 복사한 뒤 도구를 열어 주세요.";
        title.select();
        event.currentTarget.onclick = null;
        event.currentTarget.textContent = "내 기기 글꼴로 만들기 →";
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
