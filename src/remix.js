/* 작품 고쳐 쓰기. 같은 HTML에서 미리보기(srcdoc)와 판을 고정한 복사본·내려받기를 만든다. */
(function () {
  "use strict";
  window.FontKkuDemo.renderNav("remix");

  var catalog = window.FontKkuShowcase;
  var site = window.FontKkuSite;
  var S = window.FontKkuLandingSets;
  var R = window.FontKkuRemix;
  var FIXED = R.FIXED;
  var byFile;
  var escapeHtml = catalog.escapeHtml;
  var baseName = catalog.baseName;
  var fontName = catalog.fontName;
  var reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function $(selector, scope) { return (scope || document).querySelector(selector); }

  // ── 고쳐 쓰기: 세트 ─────────────────────────────────────────────
  var DRAFT_KEY = "font-kku:landing-draft";
  var ORDER = R.ORDER;

  function readDraft() {
    var draft = null;
    try {
      var raw = window.localStorage.getItem(DRAFT_KEY);
      draft = raw ? JSON.parse(raw) : null;
    } catch (error) {
      return null;
    }
    if (!draft || draft.v !== 1 || !draft.cells || typeof draft.cells !== "object") return null;
    var cells = {};
    ORDER.forEach(function (key) {
      var cell = draft.cells[key];
      if (cell && Array.isArray(cell.shapes) && cell.shapes.length && Array.isArray(cell.box) && cell.box.length === 4) {
        cells[key] = { box: cell.box, shapes: cell.shapes };
      }
    });
    if (!Object.keys(cells).length) return null;
    return {
      cells: cells,
      width: /^0?\.\d+em$/.test(draft.width) ? draft.width : "0.13em",
      cap: draft.cap === "butt" ? "butt" : "round",
      edited: Array.isArray(draft.edited) ? draft.edited.filter(function (key) { return ORDER.indexOf(key) >= 0; }) : [],
      from: draft.from
    };
  }

  /* 등록 코드 머리 주석 — 답을 쓴 모델과 날짜는 적지 않고 답 원문이 있는 곳을 가리킨다 */
  function setLabel(set) {
    return "8칸 그림 세트 「" + set.feel + "」 — AI 답" + (set.edited ? "을 손본 것" : "(고치지 않음)") + ", 답 원문은 " +
      site.SITE_URL + "about.html#ai-answers. 원형 8칸만 그렸고 나머지 자모와 11,172자는 폰꾸가 조립한다";
  }

  /* 패키지에 든 그림 세트 — 자모를 모두 그려 둔 세트라 등록 코드 없이 jamo-set 이름만 건다(draw-jamo.md) */
  var BUILTIN_SETS = { "pilgi-box": fontName("pilgi"), "dunggeun-box": fontName("dunggeun"), "butgeul-box": fontName("butgeul") };

  function remixSet(id) {
    if (!id || !S) return null;
    if (BUILTIN_SETS[id]) return { name: id };
    if (id === "draft") {
      var draft = readDraft();
      return draft ? { cells: draft.cells, options: { frame: "box", cap: draft.cap, join: draft.cap === "butt" ? "miter" : "round" }, width: draft.width,
        label: "8칸 그림 세트 — 소개의 8칸 만들기에서 내가 그린 칸. 나머지 자모와 11,172자는 폰꾸가 조립한다" } : null;
    }
    var set = S.byId(id);
    var answer = set && S.read(set);
    return answer ? { cells: answer.cells, options: answer.options, width: answer.width, label: setLabel(set) } : null;
  }

  function aboutSet(id) {
    if (!id) return "작품의 원래 글꼴입니다. 씨앗만 켜 볼 수도 있습니다.";
    if (id === "draft") {
      var draft = readDraft();
      if (!draft) return "이 브라우저에 남은 칸이 없습니다.";
      return "소개에서 이 브라우저에 남긴 " + Object.keys(draft.cells).length + "칸입니다. 굵기 " +
        escapeHtml(draft.width) + " · " + (draft.cap === "butt" ? "반듯한 끝" : "둥근 끝") +
        (draft.edited.length ? " · 고친 칸 " + escapeHtml(draft.edited.join(" ")) : "");
    }
    if (BUILTIN_SETS[id]) {
      return "폰꾸에 든 " + escapeHtml(BUILTIN_SETS[id]) + " 세트입니다. <code>jamo-set=&quot;" + id + "&quot;</code>만 적으면 폰꾸가 자모 그림을 불러옵니다.";
    }
    var set = S.byId(id);
    if (!set) return "";
    var text = "“" + escapeHtml(set.feel) + "”로 요청했습니다. " + escapeHtml((/^1번째/.test(set.attempt) ? "첫 답" : set.attempt) + " · " + (set.edited ? "손본 답" : "고치지 않음")) + ".";
    if (set.followup) text += " 이어서 “" + escapeHtml(set.followup) + "”라고 요청했습니다.";
    if (id === "claude-balloon-2") text += " 큰 제목에 어울리고, 작은 글씨에서는 획이 뭉칩니다.";
    return text + ' <a href="./about.html#ai-answers">답 원문과 출처 →</a>';
  }

  // ── 고쳐 쓰기 ───────────────────────────────────────────────
  var remixBox = $("[data-remix]");
  var remixForm = $("[data-remix-form]");
  var templateSelect = $("[data-remix-template]");
  var frameBox = $("[data-remix-frame]");
  var caption = $("[data-remix-caption]");
  var diffOut = $("[data-remix-diff]");
  var diffTitle = $("[data-remix-diff-title]");
  var copyButton = $("[data-remix-copy]");
  var downloadButton = $("[data-remix-download]");
  var rerollButton = $("[data-remix-reroll]");
  var openLink = $("[data-remix-open]");
  var carry = $("[data-remix-carry]");
  var keep = $("[data-remix-keep]");
  var error = $("[data-remix-error]");
  var DEFAULT_TEMPLATE = "cafe-menu.html";
  var sources = {};
  var remix = { file: DEFAULT_TEMPLATE, set: "claude-marker-1", seed: false, fonts: [], out: "", ready: false, seq: 0, frame: null };
  var fontsBox = $("[data-remix-fonts-box]");
  var fontChips = $("[data-remix-fonts]");

  function loadSource(file) {
    if (!sources[file]) {
      sources[file] = site.fetchText("./examples/" + file);
      sources[file].catch(function () { delete sources[file]; });
    }
    return sources[file];
  }

  /* 처음에 바꿀 글꼴 — 작품의 글꼴 가운데 remixKeep(색 바탕 위 스티커처럼 글꼴이 제 색을 가진 곳)을 뺀 것 */
  function defaultFonts(item) {
    var keep = Array.isArray(item.remixKeep) ? item.remixKeep : [];
    return (item.fonts || []).filter(function (font) { return keep.indexOf(font) < 0; });
  }

  function renderFontChips() {
    var item = byFile[remix.file] || {};
    fontChips.innerHTML = (item.fonts || []).map(function (font) {
      return '<button type="button" data-remix-font="' + escapeHtml(font) + '" aria-pressed="' + (remix.fonts.indexOf(font) >= 0) + '">' +
        escapeHtml(fontName(font)) + (font === FIXED ? "" : " <code>" + escapeHtml(font) + "</code>") + "</button>";
    }).join("");
    renderFontsNote();
    fontsBox.hidden = !remix.set;
  }

  /* 바꿀 글꼴 칩 아래 안내 — 켠 칩이 없어 바뀌는 곳이 없으면(remix.empty) 그것부터 말한다 */
  function renderFontsNote() {
    var item = byFile[remix.file] || {};
    var keep = Array.isArray(item.remixKeep) ? item.remixKeep : [];
    var note = $("[data-remix-fonts-note]");
    var text = keep.length ?
      "색 바탕 위 스티커처럼 글꼴이 제 색으로 읽히는 곳(" + keep.map(fontName).join("·") + ")은 처음에 그대로 둡니다. 눌러서 켜고 끕니다." :
      "누르면 그 글꼴로 그린 곳만 켜고 끕니다.";
    if ((item.fonts || []).indexOf(FIXED) >= 0) text += " 세벌식(글꼴 이름을 비운 곳)에는 그림 세트만 걸어 글꼴 모양을 그대로 둡니다.";
    var prompt = remix.empty ? "바꿀 글꼴을 하나 이상 켜세요." :
      (remix.set && !remix.hosts && remix.values ? "원래 글꼴로 글만 저장합니다." : "");
    var html = (prompt ? "<strong>" + prompt + "</strong> " : "") + escapeHtml(text);
    /* 읽어 주는 영역(aria-live)이라 글이 바뀔 때만 고쳐 쓴다 */
    if (html === fontsNoteHtml) return;
    fontsNoteHtml = html;
    note.innerHTML = html;
    note.toggleAttribute("data-empty", Boolean(remix.empty));
  }
  var fontsNoteHtml = "";

  function syncDraftChoice() {
    var draft = readDraft();
    var row = $("[data-remix-draft]");
    row.hidden = !draft;
    $("[data-remix-draw-link]").hidden = Boolean(draft);
    if (!draft && remix.set === "draft") {
      remix.set = "claude-marker-1";
      remixForm.querySelector("input[name='set'][value='claude-marker-1']").checked = true;
    }
  }

  /* 넓은 틀은 1280px 화면을 줄여 보이고(휴대폰용 작품은 휴대폰 폭 그대로), 좁은 틀은 이 화면 폭 그대로 보인다. */
  var DESK = { width: 1280, height: 1200 };
  var frameWidth = -1;
  function layoutFrame() {
    var frame = remix.frame;
    var width = frameBox.clientWidth;
    var item = byFile[remix.file] || {};
    frameWidth = width;
    if (frame) frame.style.transform = "";
    if (width >= 560 && item.preview === "phone") {
      var phone = Math.min(width, 430);
      if (frame) {
        frame.style.width = phone + "px";
        frame.style.height = "";
      }
      caption.textContent = "휴대폰 폭(" + phone + "px)으로 표시합니다. 미리보기 안에서 스크롤하고 눌러 볼 수 있습니다.";
      frameBox.setAttribute("data-mode", "phone");
    } else if (width >= 560) {
      var scale = width / DESK.width;
      if (frame) {
        frame.style.width = DESK.width + "px";
        frame.style.height = DESK.height + "px";
        frame.style.transform = "scale(" + scale + ")";
      }
      caption.textContent = "1280px 화면을 " + (Math.round(scale * 100) / 100) + "배로 줄여 보입니다. 미리보기 안에서 스크롤하고 눌러 볼 수 있습니다.";
      frameBox.setAttribute("data-mode", "desk");
    } else {
      if (frame) {
        frame.style.width = "100%";
        frame.style.height = "";
      }
      caption.textContent = "미리보기 안에서 스크롤하고 눌러 볼 수 있습니다.";
      frameBox.setAttribute("data-mode", "narrow");
    }
  }

  /* 틀 크기는 폭이 바뀔 때만 다시 잡는다. 관찰 콜백 안에서 높이를 쓰면 'ResizeObserver loop' 오류가 나서 다음 그림 차례로 미룬다 */
  var layoutQueued = 0;
  function queueLayout() {
    if (layoutQueued) return;
    layoutQueued = window.requestAnimationFrame(function () {
      layoutQueued = 0;
      if (frameBox.clientWidth !== frameWidth) layoutFrame();
    });
  }

  function previewDoc(html, file) {
    var base = new URL("./examples/" + file, location.href).href;
    var tag = '<base href="' + escapeHtml(base) + '">';
    // 본문 링크는 글꼴과 그림이 다 오기 전부터 누를 수 있다. 이 알림은 저장한 작품에는 남기지 않는다.
    tag += '<script>frameElement.dispatchEvent(new Event("kku:remix-document"));document.currentScript.remove();</script>';
    return /<head\b[^>]*>/i.test(html) ? html.replace(/<head\b[^>]*>/i, function (head) { return head + "\n" + tag; }) : tag + html;
  }

  /* 미리보기 문서 안의 '#…' 링크는 <base> 때문에 원본 파일로 떠난다 — 그 자리에서 스크롤만 한다 */
  function keepAnchors(frame) {
    var doc = frame.contentDocument;
    if (!doc) return;
    doc.addEventListener("click", function (event) {
      var link = event.target && event.target.closest ? event.target.closest("a[href^='#']") : null;
      if (!link) return;
      event.preventDefault();
      var id = decodeURIComponent(link.getAttribute("href").slice(1));
      var target = id ? doc.getElementById(id) : doc.documentElement;
      if (!target) return;
      if (target.hasAttribute("tabindex")) target.focus({ preventScroll: true });
      target.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "start" });
    });
  }

  // srcdoc을 같은 틀에 다시 넣을 때마다 뒤로 가기가 쌓인다. 결과마다 새 틀로 교체한다.
  function showPreview(html, file) {
    var frame = document.createElement("iframe");
    frame.className = "sc-remix-iframe";
    frame.title = byFile[file].title + " 미리보기";
    frame.setAttribute("data-remix-preview", "");
    frame.addEventListener("kku:remix-document", function () { keepAnchors(frame); }, { once: true });
    frame.addEventListener("load", function () {
      if (remix.frame !== frame) return;
      if (!carry.hidden && frame.contentDocument) {
        keep.disabled = false;
        // 작품 안의 ‘다른 낱말’이나 ‘지우기’ 단추도 값을 바꾼다.
        ["input", "change", "click", "compositionend"].forEach(function (name) {
          frame.contentDocument.addEventListener(name, readEdits);
        });
        // 런타임보다 먼저 표시된 칸에서 이미 고친 글도 바뀐 줄과 사본에 반영한다.
        readEdits();
      }
      frameBox.setAttribute("data-loaded", "true");
    });
    frame.srcdoc = previewDoc(html, file);
    remix.frame = frame;
    frameBox.replaceChildren(frame);
    layoutFrame();
  }

  function renderDiff(result) {
    var rows = result.rows;
    var shown = [];
    rows.forEach(function (row, index) { if (row.op !== " ") shown.push(index); });
    if (!shown.length) {
      diffTitle.textContent = "바뀐 줄 없음";
      diffOut.innerHTML = "<code>원본과 같은 HTML입니다.</code>";
      return;
    }
    var indent = Infinity;
    shown.forEach(function (index) {
      var lead = /^\s*/.exec(rows[index].text)[0].length;
      if (rows[index].text.trim()) indent = Math.min(indent, lead);
    });
    if (!isFinite(indent)) indent = 0;
    var html = [];
    shown.forEach(function (index, i) {
      var row = rows[index];
      if (i > 0 && shown[i - 1] !== index - 1) html.push('<span class="sc-diff-gap" aria-hidden="true">⋯</span>');
      var number = row.op === "+" ? row.b : row.a;
      html.push('<span class="sc-diff-' + (row.op === "+" ? "ins" : "del") + '"><span class="sc-diff-n" aria-hidden="true">' + number +
        '</span><span class="sc-diff-op">' + (row.op === "+" ? "+" : "−") + "</span>" + escapeHtml(row.text.slice(indent)) + "</span>");
    });
    diffTitle.textContent = "바뀐 줄 (+" + result.added + " −" + result.removed + ")";
    diffOut.innerHTML = "<code>" + html.join("") + "</code>";
  }

  // 미리보기에서 타자 중에는 파일만 갱신하고, 줄 대조는 입력이 멎으면 한 번 한다.
  var diffTimer;
  function readEdits(event) {
    if (event && event.isComposing) return;
    if (!keep.checked || !remix.frame || !remix.ready) return;
    var values = catalog.inputs.read(remix.file, remix.frame.contentDocument, remix.values);
    if (!values || (remix.values && values.every(function (value, i) { return value === remix.values[i]; }))) return;
    remix.values = values;
    remix.out = catalog.inputs.apply(remix.base, remix.file, values);
    syncExport();
    clearTimeout(diffTimer);
    if (!remix.empty) diffTimer = setTimeout(showDiff, 180);
  }

  function syncExport() {
    // 바꿀 글꼴을 모두 꺼도 사용자가 고른 입력은 따로 파일에 담긴다.
    remix.empty = Boolean(remix.set) && !remix.hosts && !remix.values;
    renderFontsNote();
    var warning = $("[data-remix-warning]");
    warning.textContent = catalog.inputs.warning(remix.file, remix.values);
    warning.hidden = !warning.textContent;
    $("[data-remix-copy-note]").textContent = remix.values ?
      "입력한 내용(" + catalog.inputs.label(remix.file) + ")과 글꼴 설정을 함께 담아요." :
      "작품의 원래 글에 선택한 글꼴 설정을 적용해요.";
    copyButton.disabled = downloadButton.disabled = remix.empty;
  }

  function showDiff() {
    renderDiff(R.diff(site.toCdn(remix.src), site.toCdn(remix.out)));
  }

  keep.addEventListener("change", function () {
    if (keep.checked) readEdits();
    else {
      remix.values = null;
      updateRemix();
    }
  });

  function updateRemix() {
    readEdits();
    clearTimeout(diffTimer);
    keep.disabled = true;
    var token = remix.seq += 1;
    var file = remix.file;
    remix.ready = false;
    copyButton.disabled = true;
    downloadButton.disabled = true;
    frameBox.removeAttribute("data-loaded");
    loadSource(file).then(function (src) {
      if (token !== remix.seq) return;
      var result = R.remix(src, { set: remixSet(remix.set), seed: remix.seed, fonts: remix.fonts.slice() });
      remix.src = src;
      remix.base = result.html;
      var notice = $("[data-copy-fonts]");
      notice.textContent = catalog.copyNotice(byFile[file], result.html);
      notice.hidden = !notice.textContent;
      remix.out = catalog.inputs.apply(result.html, file, remix.values);
      remix.hosts = result.hosts;
      remix.ready = true;
      syncExport();
      if (remix.empty) {
        diffTitle.textContent = "바뀐 줄 없음";
        diffOut.innerHTML = "<code>바꿀 글꼴을 하나 이상 켜세요. 켠 글꼴이 없어 작품 HTML 그대로입니다.</code>";
      } else {
        showDiff();
      }
      showPreview(remix.out, file);
    }, function () {
      if (token !== remix.seq) return;
      remix.frame = null;
      frameBox.replaceChildren();
      var error = document.createElement("p");
      error.className = "k-note sc-remix-wait";
      error.textContent = "작품을 불러오지 못했습니다. 다른 작품을 고르거나 다시 시도하세요.";
      var retry = document.createElement("button");
      retry.className = "k-btn k-btn--small";
      retry.textContent = "다시 시도";
      retry.addEventListener("click", updateRemix);
      error.append(" ", retry);
      frameBox.append(error);
      diffTitle.textContent = "바뀐 줄";
      diffOut.textContent = file + "을 불러오지 못했습니다.";
    });
  }

  function syncRemixControls() {
    $("[data-remix-about]").innerHTML = aboutSet(remix.set);
    rerollButton.disabled = !remix.seed;
    openLink.href = "./examples/" + remix.file;
    fontsBox.hidden = !remix.set;
    if (templateSelect.value !== remix.file) templateSelect.value = remix.file;
  }

  function chooseTemplate(file, values) {
    remix.frame = null;
    remix.values = values || null;
    var label = catalog.inputs.label(file);
    carry.hidden = !label || location.protocol === "file:";
    $("[data-local-input-note]").hidden = !label || location.protocol !== "file:";
    keep.checked = Boolean(values);
    $("[data-remix-fields]", carry).textContent = label + " 함께 저장";
    remix.file = file;
    remix.empty = false;
    remix.fonts = defaultFonts(byFile[file]);
    renderFontChips();
    syncRemixControls();
    updateRemix();
  }

  function pickTemplate(file) {
    if (!byFile || !byFile[file] || byFile[file].remix === false) return;
    history.replaceState(history.state, "", "#remix=" + baseName(file));
    chooseTemplate(file);
  }

  function setupRemix(data) {
    byFile = data.byFile;
    var list = data.items.filter(function (item) { return item.remix !== false; });
    if (!list.length) {
      remixBox.textContent = "고쳐 쓸 수 있는 작품이 없습니다.";
      return;
    }
    var fallback = list.find(function (item) { return item.file === DEFAULT_TEMPLATE; }) || list[0];
    function fromAddress() {
      var hash;
      try { hash = decodeURIComponent(location.hash); } catch (_) { hash = ""; }
      error.hidden = true;
      if (hash.startsWith("#from=")) {
        var message;
        try { message = KkuTools.receive({ consume:true }); } catch (_) { /* 새 탭이나 저장소 차단 */ }
        if (message && byFile[message.file] && byFile[message.file].remix !== false &&
            catalog.inputs.valid(message.file, message.values)) {
          history.replaceState(history.state, "", "#remix=" + baseName(message.file));
          chooseTemplate(message.file, message.values);
          return;
        }
        error.textContent = "이 탭에서 보낸 글을 찾지 못했어요. 갤러리에서 다시 보내 주세요.";
        error.hidden = false;
      }
      var name = /^#remix=([a-z0-9-]+)$/.exec(hash);
      var item = name && byFile[name[1] + ".html"];
      chooseTemplate(item && item.remix !== false ? item.file : fallback.file);
    }
    var kinds = [];
    list.forEach(function (item) { if (kinds.indexOf(item.kind || "") < 0) kinds.push(item.kind || ""); });
    templateSelect.innerHTML = kinds.map(function (kind) {
      var options = list.filter(function (item) { return (item.kind || "") === kind; }).map(function (item) {
        return '<option value="' + escapeHtml(item.file) + '">' + escapeHtml(item.title) + "</option>";
      }).join("");
      return kind ? '<optgroup label="' + escapeHtml(kind) + '">' + options + "</optgroup>" : options;
    }).join("");
    syncDraftChoice();
    fromAddress();
    window.addEventListener("hashchange", fromAddress);
    if (window.ResizeObserver) new ResizeObserver(queueLayout).observe(frameBox);
    else window.addEventListener("resize", queueLayout);

    templateSelect.addEventListener("change", function () { error.hidden = true; pickTemplate(templateSelect.value); });
    fontChips.addEventListener("click", function (event) {
      var button = event.target.closest("[data-remix-font]");
      if (!button) return;
      var font = button.getAttribute("data-remix-font");
      var at = remix.fonts.indexOf(font);
      if (at >= 0) remix.fonts.splice(at, 1);
      else remix.fonts.push(font);
      button.setAttribute("aria-pressed", String(at < 0));
      updateRemix();
    });
    $("[data-remix-sets]").addEventListener("change", function (event) {
      if (event.target.name !== "set") return;
      remix.set = event.target.value;
      syncRemixControls();
      updateRemix();
    });
    $("[data-remix-seed]").addEventListener("change", function (event) {
      remix.seed = event.target.checked;
      syncRemixControls();
      updateRemix();
    });
    rerollButton.addEventListener("click", function () {
      var view = remix.frame && remix.frame.contentWindow;
      if (!view || !view.FontKku) return;
      Array.prototype.forEach.call(view.document.querySelectorAll("font-kku, .font-kku"), function (host) {
        if (host.hasAttribute("seed") || host.hasAttribute("data-seed")) view.FontKku.refresh(host);
      });
    });
    remixForm.addEventListener("submit", function (event) { event.preventDefault(); });
    copyButton.addEventListener("click", function () {
      readEdits();
      if (remix.ready && !remix.empty) site.copyText(site.toCdn(remix.out), copyButton);
    });
    downloadButton.addEventListener("click", function () {
      readEdits();
      if (!remix.ready || remix.empty) return;
      var set = remix.hosts && remixSet(remix.set);
      var name = baseName(remix.file) + (set ? "-" + R.setName(set) : "") + ".html";
      site.download(name, site.toCdn(remix.out), downloadButton);
    });
    window.addEventListener("storage", function (event) {
      if (event.key === DRAFT_KEY) {
        /* 다른 탭에서 칸을 지우면 syncDraftChoice가 마커로 돌린다 — 그 전에 '내가 그린 8칸'이었는지 기억해 다시 만든다 */
        var was = remix.set;
        syncDraftChoice();
        if (was === "draft" || remix.set === "draft") updateRemix();
        syncRemixControls();
      }
    });
  }

  catalog.remixState = function () {
    return { file: remix.file, set: remix.set, seed: remix.seed, fonts: remix.fonts.slice(), ready: remix.ready, hosts: remix.hosts || 0,
      empty: Boolean(remix.empty), html: remix.ready ? site.toCdn(remix.out) : "" };
  };
  catalog.pickTemplate = pickTemplate;
  catalog.load().then(setupRemix, function () {
    remixBox.textContent = "작품 목록(examples/index.json)을 불러오지 못했습니다. 새로고침해서 다시 시도하세요.";
  });
})();
