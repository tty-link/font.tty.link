/* 새 페이지 만들기. 실제 AI 답의 요청 글을 그대로 복원할 수 있는 설정만 불러온다. */
(function () {
  "use strict";
  window.FontKkuDemo.renderNav("create");

  var catalog = window.FontKkuShowcase;
  var site = window.FontKkuSite;
  var S = window.FontKkuLandingSets;
  var R = window.FontKkuRemix;
  var items = [];
  var byFile;
  var FONTS = catalog.fonts();
  var escapeHtml = catalog.escapeHtml;
  var fontName = catalog.fontName;
  var madeOf = catalog.madeOf;
  var MADE_SUMMARY = catalog.madeSummary;

  function $(selector, scope) { return (scope || document).querySelector(selector); }
  function $$(selector, scope) { return Array.prototype.slice.call((scope || document).querySelectorAll(selector)); }
  /* 조사 고르기 — pair는 "은는"·"을를"처럼 받침 있을 때, 없을 때 차례 */
  function josa(word, pair) {
    var text = String(word);
    var code = text.charCodeAt(text.length - 1) - 0xac00;
    return text + (code >= 0 && code < 11172 && code % 28 !== 0 ? pair[0] : pair[1]);
  }
  // ── 요청 글 만들기 ────────────────────────────────────────────
  var FEEL_DEFAULT = "가는 펜으로 또박또박 쓴 단정한 글씨";

  /* auto는 AI에게 맡기기, fixed는 글꼴 이름을 비운 기본 세벌식이다. */
  function buildPrompt(opts) {
    opts = opts || {};
    var font = opts.font || "auto";
    var lines = [
      "이 설명서를 읽고 따라 해 줘: " + site.SKILL_URL,
      "",
      opts.what + " 페이지를 HTML 파일 하나로 만들어 줘.",
      "- 제목과 짧은 강조 문구만 폰꾸로 꾸미고, 본문은 폰꾸 없이 페이지 글꼴로 둬."
    ];
    if (opts.headline) lines.push("- 제목 문구는 " + JSON.stringify(opts.headline) + " 그대로 써 줘.");
    if (font === "fixed") {
      lines.push("- 기본 세벌식으로 써 줘. data-fonts에는 sebul을 쓰고 제목의 font 속성은 비워 둬.");
    } else if (font === "auto") {
      lines.push("- 폰꾸 글꼴은 설명서 fonts.md의 글꼴 표에서 페이지 바탕에 어울리는 것으로 골라 줘.");
    } else if (font === "draw") {
      var feel = String(opts.feel || "").trim() || FEEL_DEFAULT;
      feel = feel.replace(/\.$/, "");
      lines.push("- 제목 글꼴은 새로 그려 줘. 느낌: " + feel + ". draw-jamo.md의 「세벌·고딕에 그림 세트 걸기」대로 ㄱ ㄴ ㅁ ㅅ ㅇ ㆍ ㅡ ㅣ 여덟 칸만 SVG 경로로 그려 FontKku.registerJamo로 등록하고, 제목에 jamo-set으로 걸어 줘.");
    } else {
      lines.push("- 폰꾸 글꼴은 이것으로: " + (opts.fontName || fontName(font)) + "(" + font + "). fonts.md에 적힌 그 글꼴의 바탕 조건을 지켜 줘.");
    }
    if (opts.seed) lines.push("- 제목은 같은 글자도 볼 때마다 조금씩 다르게 해 줘(styling.md의 씨앗 — seed=\"auto\"와 jamo-seeds).");
    if (opts.assemble) lines.push("- 제목이 화면에 들어올 때 자모가 모여 글자가 되게 해 줘(compose.md의 움직임).");
    if (opts.input) lines.push("- 입력칸에 쓴 글을 그 자리에서 폰꾸로 다시 그리게 해 줘(setup.md의 동적 변경).");
    lines.push("- 움직임 줄이기 설정이면 움직이지 않게, 휴대폰 폭 360px에서도 가로로 넘치지 않게 해 줘.");
    return lines.join("\n");
  }

  var builder = $("[data-builder]");
  var builderOut = $("[data-builder-out]");
  var fontSelect = $("[data-builder-fonts]");
  var feelInput = $("[data-builder-feel]");

  function builderOptions() {
    var form = builder.elements;
    var pressed = $("[data-builder-what] [aria-pressed='true']", builder);
    var typed = form.what.value.trim();
    var choice = form.font.value;
    var font = choice === "pick" ? fontSelect.value : choice;
    return {
      what: typed || (pressed ? pressed.getAttribute("data-what") : "청첩장·초대장"),
      headline: form.headline.value.trim() ? form.headline.value : "",
      font: font,
      fontName: choice === "pick" ? fontName(font) : undefined,
      feel: feelInput.value,
      seed: form.seed.checked,
      assemble: form.assemble.checked,
      input: form.input.checked
    };
  }

  function renderPrompt() {
    var opts = builderOptions();
    builderOut.textContent = buildPrompt(opts);
    if (makeReady) makeReady(opts);
  }

  /* 고르기를 opts(buildPrompt와 같은 모양)로 되돌린다 — 사례의 made.builder를 '이 설정 불러오기'로 */
  function loadBuilder(opts) {
    var form = builder.elements;
    var font = opts.font || "auto";
    var choice = font === "auto" || font === "draw" ? font : "pick";
    var chip = $$("[data-what]", builder).filter(function (button) { return button.getAttribute("data-what") === opts.what; })[0];
    $$("[data-what]", builder).forEach(function (button) { button.setAttribute("aria-pressed", String(button === chip)); });
    form.what.value = chip ? "" : opts.what || "";
    form.headline.value = opts.headline || "";
    $("[data-builder-incoming]").hidden = true;
    builder.querySelector("input[name='font'][value='" + choice + "']").checked = true;
    if (choice === "pick") fontSelect.value = font;
    feelInput.value = opts.feel || "";
    form.seed.checked = Boolean(opts.seed);
    form.assemble.checked = Boolean(opts.assemble);
    form.input.checked = Boolean(opts.input);
    renderPrompt();
  }

  if (builder) {
    fontSelect.innerHTML = FONTS.map(function (font) {
      return '<option value="' + escapeHtml(font.id) + '">' + escapeHtml(font.name) + " (" + escapeHtml(font.id) + ")</option>";
    }).join("");
    fontSelect.add(new Option(fontName("fixed"), "fixed"));
    feelInput.placeholder = FEEL_DEFAULT;
    $("[data-builder-what]", builder).addEventListener("click", function (event) {
      var button = event.target.closest("[data-what]");
      if (!button) return;
      $$("[data-what]", builder).forEach(function (other) { other.setAttribute("aria-pressed", String(other === button)); });
      builder.elements.what.value = "";
      renderPrompt();
    });
    builder.elements.what.addEventListener("input", function () {
      var typed = builder.elements.what.value.trim();
      if (typed) $$("[data-what]", builder).forEach(function (other) { other.setAttribute("aria-pressed", "false"); });
      else if (!$("[data-what][aria-pressed='true']", builder)) $("[data-what]", builder).setAttribute("aria-pressed", "true");
    });
    fontSelect.addEventListener("change", function () { builder.querySelector("input[name='font'][value='pick']").checked = true; });
    feelInput.addEventListener("focus", function () { builder.querySelector("input[name='font'][value='draw']").checked = true; renderPrompt(); });
    var fields = [builder.elements.what, builder.elements.headline, feelInput];
    fields.forEach(function (field) { KkuLetters.bind(field, renderPrompt); });
    builder.addEventListener("input", function (event) {
      if (!fields.includes(event.target)) renderPrompt();
    });
    builder.addEventListener("change", renderPrompt);
    builder.addEventListener("submit", function (event) { event.preventDefault(); });
    if (location.hash.startsWith("#from=")) {
      const notice = $("[data-builder-incoming]");
      notice.hidden = false;
      try {
        const data = KkuTools.receive();
        const font = data.font === "auto" ? "fixed" : data.font;
        const accepted = font === "fixed" || FONTS.some(item => item.id === font);
        if (!accepted || typeof data.text !== "string" || KkuTools.textError("title.html", data.text)) {
          throw new Error("옮긴 글꼴이나 문구를 사용할 수 없어요. 원래 화면에서 다시 선택해 주세요.");
        }
        builder.elements.headline.value = data.text;
        builder.elements.font.value = "pick";
        fontSelect.value = font;
        notice.textContent = "비교한 글꼴과 문구를 가져왔어요. 요청 글과 HTML에 제목 문구가 포함돼요.";
      } catch (error) { notice.textContent = error.message; }
    }
    renderPrompt();
  }

  // ── 빈 페이지에서 ────────────────────────────────────────────
  var STARTER_SET = "claude-marker-1";
  var makeReady;
  var starterCode = $("[data-start-code]");
  if (starterCode && S && R) {
    var starter = S.read(S.byId(STARTER_SET));
    var register = R.registerCode({ cells: starter.cells, options: starter.options, label: "원형 8칸만 그린다 — 나머지 자모와 11,172자는 폰꾸가 조립한다" });
    /* 글꼴을 비워 기본 세벌식에 건다. 세벌식도 sebul 글꼴 CSS 위에 지어 data-fonts에는 sebul을 적는다(setup.md) */
    starterCode.textContent = '<!doctype html>\n<html lang="ko">\n<head>\n<meta charset="utf-8">\n' +
      '<meta name="viewport" content="width=device-width, initial-scale=1">\n<title>오늘의 기록</title>\n' +
      '<script src="' + site.RUNTIME + '" data-fonts="sebul"></' + "script>\n" + register + "\n</head>\n<body>\n" +
      '<h1><font-kku jamo-set="my-font" size="56"\n  style="--fy-element-width: ' + (starter.width || "0.13em") + '">오늘의 기록</font-kku></h1>\n' +
      "<p>본문은 폰꾸 없이 페이지 글꼴로 씁니다.</p>\n</body>\n</html>";
    var download = $("[data-start-download]");
    download.addEventListener("click", function () { site.download("index.html", starterCode.textContent, download); });
    var starterSet = S.byId(STARTER_SET);
    $("[data-start-about]").innerHTML = "파일을 내려받아 브라우저에서 열어 보세요. 제목은 " +
      '<a href="./about.html#ai-answers">AI 마커 답</a>' + (starterSet.edited ? "을 손본 것" : "을 고치지 않고 옮긴 것") +
      "으로, 기본 세벌식에 입혔습니다. 등록 코드의 여덟 칸을 바꾸면 내 글씨로 쓸 수 있습니다.";

    var copyReady = $("[data-ready-copy]"), downloadReady = $("[data-ready-download]");
    var codeReady = $("[data-ready-html]"), noteReady = $("[data-ready-note]");
    makeReady = function (opts) {
      var drawing = opts.font === "draw";
      var basic = opts.font === "fixed";
      var id = drawing || basic || opts.font === "auto" ? "sebul" : opts.font;
      var themes = window.FontKkuThemes;
      var font = themes.fonts[id] || themes.looks[id];
      // 공개판 0.1.7과 같은 번호의 후보판은 새 글꼴을 요청 글에만 쓸 수 있다.
      var unavailable = window.FontKkuFontNames.localOnly(id);
      copyReady.disabled = downloadReady.disabled = Boolean(unavailable);
      $("[data-ready-code]").hidden = Boolean(unavailable);
      if (unavailable) {
        noteReady.textContent = "이 글꼴은 HTML이 불러올 공개판에 없습니다. 요청 글에는 남겨 두고, 코드가 필요하면 다른 글꼴을 고르세요.";
        codeReady.textContent = "";
        return;
      }
      var tone = themes.tones[font?.tone] || themes.tones.light;
      var title = escapeHtml(opts.headline || opts.what);
      var features = [opts.seed && "씨앗", opts.assemble && "자모 모으기", opts.input && "입력 칸"].filter(Boolean);
      noteReady.textContent = (drawing ? "새 그림의 느낌은 AI 요청에만 들어갑니다. 코드에는 예제의 마커 여덟 칸을 씁니다." :
        opts.font === "auto" ? "코드에는 포스터 세벌을 씁니다." : fontName(opts.font) + " 글꼴을 씁니다.") +
        (features.length ? " 더한 기능은 " + features.join(" · ") + "입니다." : "") +
        " 열 때 인터넷 연결이 필요합니다.";
      var attrs = drawing ? 'jamo-set="my-font" style="--fy-element-width: ' + (starter.width || "0.13em") + '"' :
        basic ? '' : 'font="' + escapeHtml(id) + '"';
      if (opts.seed) attrs += ' seed="auto" jamo-seeds';
      if (opts.assemble) attrs += ' animate="assemble"';
      var lines = [
        '<!doctype html>', '<html lang="ko">', '<head>', '<meta charset="utf-8">',
        '<meta name="viewport" content="width=device-width, initial-scale=1">',
        '<title>' + title + '</title>',
        '<script src="' + site.RUNTIME + '" data-fonts="' + escapeHtml(id) + '"' +
          (opts.assemble ? ' data-addons="motion"' : "") + '></' + 'script>',
        drawing && register,
        '<style>',
        '  body { margin: 8vw; color: ' + tone.ink + '; background: ' + tone.background + '; font: 1rem/1.6 system-ui, sans-serif; }',
        '  h1 { font-weight: normal; line-height: 1.45; overflow-wrap: anywhere; }',
        opts.seed && R.HAND_RULE,
        opts.input && '  input { width: min(100%, 36rem); padding: .5em; box-sizing: border-box; display: block; font: inherit; }',
        '</style>', '</head>', '<body>',
        '<h1><font-kku id="title" size="clamp(32px, 9vw, 64px)" wrap-unit="glyph" ' + attrs + '>' + title + '</font-kku></h1>',
        '<p>여기에 본문을 넣으세요.</p>'
      ];
      if (opts.input) lines.push(
        '<label>제목 고치기<input id="words" value="' + title + '"></label>',
        '<script>',
        '  const field = document.getElementById("words");',
        '  const host = document.getElementById("title");',
        '  function update(event) {',
        '    if (event.isComposing) return;',
        '    if (window.FontKku) FontKku.refresh(host, {text: field.value});',
        '    else host.textContent = field.value;',
        '  }',
        '  field.addEventListener("input", update);',
        '  field.addEventListener("compositionend", update);',
        '</' + 'script>'
      );
      codeReady.textContent = lines.filter(Boolean).concat(["</body>", "</html>"]).join("\n");
    };
    copyReady.addEventListener("click", function () { site.copyText(codeReady.textContent, copyReady); });
    downloadReady.addEventListener("click", function () { site.download("my-page.html", codeReady.textContent, downloadReady); });
    makeReady(builderOptions());
  }

  function withSkill(prompt) {
    var text = String(prompt || "");
    return /^이 설명서를 읽고/.test(text) ? text : "이 설명서를 읽고 따라 해 줘: " + site.SKILL_URL + "\n\n" + text;
  }

  function galleryLink(item) {
    return '<a href="./showcase.html#case-' + catalog.baseName(item.file) + '">' + escapeHtml(item.title) + "</a>";
  }

  function renderEvidence() {
    var examples = items.filter(madeOf);
    var text = 'AI가 그린 8칸 글꼴 ' + S.sets.length + '개는 <a href="./about.html#ai-answers">폰꾸란?</a>에서 볼 수 있습니다.';
    if (examples.length) {
      text += " " + examples.map(galleryLink).join(" · ") + "의 제작 기록은 갤러리에서 작품을 열고 ‘작품 정보’의 '" +
        MADE_SUMMARY + "'을 펼쳐 보세요.";
    }
    $("[data-evidence]").innerHTML = text;
  }

  function setupBuilderMade() {
    var box = $("[data-builder-made]");
    if (!box || !builder) return;
    var list = items.filter(function (item) {
      var made = madeOf(item);
      return made && made.builder && typeof made.builder === "object" && made.prompt && buildPrompt(made.builder) === made.prompt;
    });
    if (!list.length) return;
    $("[data-builder-made-lead]", box).innerHTML = "<strong>이 요청 글로 만든 작품</strong><br>" +
      "아래 설정으로 만든 요청 글을 그대로 건넸습니다. AI는 폰꾸 설명서만 읽고 페이지를 만들었습니다.";
    $("[data-builder-made-list]", box).innerHTML = list.map(function (item) {
      return '<li><span class="sc-proof-name">' + galleryLink(item) +
        '<span class="sc-proof-meta">' + escapeHtml(item.made.builder.what || "") + "</span></span>" +
        '<button type="button" class="k-btn k-btn--small" data-builder-load="' + escapeHtml(item.file) + '">이 설정 불러오기</button></li>';
    }).join("");
    var status = $("[data-builder-made-status]", box);
    box.addEventListener("click", function (event) {
      var button = event.target.closest("[data-builder-load]");
      var item = button && byFile[button.getAttribute("data-builder-load")];
      if (!item) return;
      loadBuilder(item.made.builder);
      var same = builderOut.textContent === item.made.prompt;
      status.textContent = josa(item.title, "을를") + " 받은 설정을 불러왔습니다. " +
        (same ? "위 요청 글이 그때 준 글과 한 글자도 같습니다." : "그때 준 글과 다릅니다 — 요청 글 만들기가 그 뒤에 바뀌었습니다.");
    });
    box.hidden = false;
  }

  // ── 갤러리 작품처럼 ───────────────────────────────────────────────
  var like = $("[data-like]");
  var likeSelect = $("[data-like-template]");

  function renderLike() {
    var item = byFile[likeSelect.value];
    if (!item) return;
    var made = madeOf(item);
    $("[data-like-title]").textContent = made ? MADE_SUMMARY : "이 페이지를 글로 적은 요청";
    $("[data-like-about]").textContent = made ?
      "이 작품은 아래 글을 그대로 AI에게 주고 받은 답입니다(" + catalog.madeMeta(made) + "). 같은 글을 다시 줘도 답은 AI마다, 할 때마다 다릅니다." :
      "이 페이지의 모습을 글로 적은 요청입니다. 이 글로 받은 답을 싣지는 않았고, 같은 페이지가 나온다는 보장은 없습니다. 답은 AI마다 다릅니다.";
    $("[data-like-out]").textContent = withSkill(made ? made.prompt : item.prompt);
  }

  function setupLike() {
    var list = items.filter(function (item) { return (item.made && item.made.prompt) || item.prompt; });
    if (!like || !list.length) return;
    likeSelect.innerHTML = list.map(function (item) {
      return '<option value="' + escapeHtml(item.file) + '">' + escapeHtml(item.title) + (item.kind ? " — " + escapeHtml(item.kind) : "") + "</option>";
    }).join("");
    likeSelect.addEventListener("change", renderLike);
    like.hidden = false;
    renderLike();
  }

  // 작품별 요청 글이 뒤늦게 들어오므로 예전 갤러리 주소에서도 해당 구획을 다시 맞춘다.
  function followHash() {
    if (!/^#(ask-title|new-prompt|like-prompt|start-title|start-code)$/.test(location.hash)) return;
    if (location.hash === "#like-prompt") like.open = true;
    document.getElementById(location.hash.slice(1)).scrollIntoView({ behavior: "instant", block: "start" });
  }

  catalog.buildPrompt = buildPrompt;
  catalog.load().then(function (data) {
    items = data.items;
    byFile = data.byFile;
    setupBuilderMade();
    setupLike();
    renderEvidence();
    followHash();
    window.addEventListener("hashchange", followHash);
  }, renderEvidence);
})();
