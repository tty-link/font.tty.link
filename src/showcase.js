/* 작품 갤러리. 목록 순서를 지키고 거르기는 hidden으로만 한다. */
(function () {
  "use strict";

  // 옛 구획으로 들어온 방문 기록을 새 문서로 교체한다. 뒤로 가기로 다시 이 주소를 거치지 않는다.
  function redirectLegacy() {
    var hash;
    try { hash = decodeURIComponent(location.hash); } catch (_) { return false; }
    var page;
    if (/^#remix(?:-title|=[a-z0-9-]+)?$/.test(hash)) page = "remix";
    if (/^#(new|new-title|ask-title|new-prompt|like-prompt|start-title|start-code)$/.test(hash)) page = "create";
    if (/^#apps(?:-title)?$/.test(hash)) page = "apps";
    if (/^#(bot|bot-title|case-slack|case-actions|case-shell)$/.test(hash)) page = "terminal";
    if (!page) return false;
    var anchor = /^#(remix|new|apps|bot)$/.test(hash) ? "" : hash;
    location.replace("./" + page + ".html" + location.search + anchor);
    return true;
  }

  if (redirectLegacy()) return;
  window.FontKkuDemo.renderNav("showcase");
  var catalog = window.FontKkuShowcase;
  var site = window.FontKkuSite;
  var baseName = catalog.baseName;
  var escapeHtml = catalog.escapeHtml;
  var madeOf = catalog.madeOf;

  function $(selector, scope) { return (scope || document).querySelector(selector); }
  function $$(selector, scope) { return Array.prototype.slice.call((scope || document).querySelectorAll(selector)); }

  var mount = $("[data-showcase]");
  var filterBox = $("[data-showcase-filter]");
  var kindsBox = $("[data-showcase-kinds]");
  var shownOut = $("[data-showcase-shown]");
  var search = $("[data-showcase-search]");
  var results = $("[data-showcase-results]");
  var activeKind = "";
  var features = $$("[data-showcase-feature]");
  var printFilter = $("[data-showcase-print]");
  var printShop = $("[data-print-shop]");
  var printLink = $("[data-print-open]", printShop);
  var printNames = [printShop.getAttribute("aria-label"), "인쇄", printFilter.value]
    .concat($("[data-print-kinds]", printShop).textContent.split("·"))
    .map(function (name) { return normalized(name).replace(/\s/g, ""); });
  $("[data-print-details]", printShop).hidden = !printLink;
  var labels = new Map(features.map(function (control) {
    return [control.value, control.closest("label").textContent.trim()];
  }));
  var query = "";
  var composing = false;
  var items = [];
  var byFile = {};
  var saved = history.state && history.state.gallery;

  function cardFeatures(item) {
    return (item.features || []).map(function (feature) { return labels.get(feature); }).filter(Boolean);
  }

  function card(item) {
    var name = baseName(item.file);
    var title = escapeHtml(item.title);
    var href = "./examples/" + item.file;
    var uses = [item.kind].concat(cardFeatures(item)).filter(Boolean).join(" · ");
    return '<article class="k-showcase-card sc-card" id="case-' + name + '" data-case="' + item.file + '"' +
      (item.kind ? ' data-kind="' + escapeHtml(item.kind) + '"' : "") + ">" +
      '<div class="k-case-frame"' + (item.preview === "phone" ? ' data-preview="phone"' : "") + ">" +
      '<span aria-hidden="true" class="sc-loading">미리보기 불러오는 중…</span>' +
      '<button class="sc-enlarge" type="button" data-view-case aria-haspopup="dialog" aria-describedby="uses-' + name + '" aria-label="' + title + ' 크게 보기">' +
      '<span><svg width="16" height="16" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">' +
      '<path d="M3 8V3H8M12 3H17V8M17 12V17H12M8 17H3V12"/></svg>크게 보기</span></button>' +
      "</div>" +
      '<div class="k-showcase-body sc-caption"><h3><a href="' + href + '" target="_blank" rel="noopener">' + title + "</a></h3>" +
      '<p class="sc-kind" id="uses-' + name + '">' + escapeHtml(uses) + "</p>" +
      "</div></article>";
  }

  // 크게 보기와 달리 카드의 축소판에는 입력할 수 없다. 화면에서 멀어지면 문서도 내린다.
  var retiring = new WeakMap();
  function preview(node, visible) {
    var frame = $("iframe", node);
    if (frame && retiring.has(frame)) {
      clearTimeout(retiring.get(frame));
      retiring.delete(frame);
    }
    if (!visible || node.hidden) {
      if (!frame) return;
      // 빠르게 훑는 중 WebKit이 그림 글꼴을 받다 끊지 않도록 잠깐 기다린다. 검색에서 빠진 카드는 바로 내린다.
      if (node.hidden) frame.remove();
      else retiring.set(frame, setTimeout(function () { frame.remove(); }, 450));
      return;
    }
    if (frame) return;
    var item = byFile[node.dataset.case];
    frame = document.createElement("iframe");
    frame.setAttribute("aria-hidden", "true");
    frame.tabIndex = -1;
    frame.title = item.title + " 미리보기";
    // 화면 근처인지는 위에서 검사한다. WebKit에서는 지연 로딩을 겹쳐 쓰면 지나간 카드가 비기도 한다.
    if (!previews) frame.loading = "lazy";
    frame.addEventListener("load", function () { frame.classList.add("is-ready"); }, {once:true});
    frame.src = "./examples/" + item.file;
    $(".k-case-frame", node).prepend(frame);
  }

  var previews = window.IntersectionObserver && new IntersectionObserver(function (changes) {
    changes.forEach(function (entry) { preview(entry.target, entry.isIntersecting); });
  }, { rootMargin:"200px 0px 280px" });

  function selectedFeatures() {
    return features.filter(function (control) { return control.checked; }).map(function (control) { return control.value; });
  }

  // 검색어와 카드 위치는 떠날 때 이 방문 기록에만 둔다. 미리보기 안에서 쓴 글은 넣지 않는다.
  function remember(file) {
    var gallery = { search: query, kind: activeKind, features: selectedFeatures(), file: file };
    history.replaceState(Object.assign({}, history.state, { gallery: gallery }), "");
  }

  function syncPrintHash() {
    if (printFilter.checked === (location.hash === "#print")) return;
    var url = new URL(location.href);
    url.hash = printFilter.checked ? "print" : "";
    history.replaceState(history.state, "", url);
  }

  // 뒤로 온 뒤 조건을 고치면 새로고침해도 지난 검색어와 카드가 되살아나지 않게 한다.
  function changeFilter(kind) {
    if (history.state && history.state.gallery) {
      var state = Object.assign({}, history.state);
      delete state.gallery;
      history.replaceState(state, "");
    }
    applyFilter(kind);
  }

  function kindsOf(data) {
    var order = Array.isArray(data.kinds) ? data.kinds.slice() : [];
    items.forEach(function (item) {
      if (item.kind && order.indexOf(item.kind) < 0) order.push(item.kind);
    });
    return order.map(function (kind) {
      return { kind: kind, count: items.filter(function (item) { return item.kind === kind; }).length };
    }).filter(function (entry) { return entry.count > 0; });
  }

  // 글꼴의 이름과 코드, 한국어 입력기의 완성형·조합형 표기를 함께 찾는다.
  function normalized(value) {
    return String(value).normalize("NFC").toLowerCase();
  }

  function searchable(item) {
    var fonts = item.fonts || [];
    var terms = fonts.flatMap(function (id) { return window.FontKkuFontNames.words(id === "fixed" ? "auto" : id); });
    return [item.title, item.kind, item.summary, "examples/" + item.file, "#case-" + baseName(item.file), madeOf(item) ? "AI 답" : ""]
      .concat(fonts, terms, item.features || [], cardFeatures(item))
      .map(function (value) { return normalized(value || "").replace(/\s/g, ""); }).join(" ");
  }

  // 한국어로 검색하거나 바뀌는 글꼴을 살필 때 이름표를 읽는다.
  var loadingFonts;
  function loadFontNames() {
    if (window.FontKkuThemes || loadingFonts) return;
    var script = document.createElement("script");
    loadingFonts = script;
    script.src = "./lib/authoring/themes-data.js";
    script.onload = function () {
      loadingFonts = null;
      searchIndex.forEach(function (entry) { entry.text = searchable(byFile[entry.card.dataset.case]); });
      var warning = $("[data-copy-fonts]");
      if (warning) warning.textContent = catalog.copyNotice(byFile[warning.dataset.copyFonts]);
      applyFilter(activeKind);
    };
    script.onerror = function () { loadingFonts = null; };
    document.head.append(script);
  }

  var searchIndex = [];
  function applyFilter(kind) {
    activeKind = kind;
    var required = selectedFeatures();
    var words = normalized(query).trim().split(/\s+/).filter(Boolean);
    if (/[가-힣]/.test(words.join(""))) loadFontNames();
    var shown = 0;
    searchIndex.forEach(function (entry) {
      var hide = Boolean(kind && entry.kind !== kind) ||
        !required.every(function (feature) { return entry.features.includes(feature); }) ||
        !words.every(function (word) { return entry.text.includes(word); });
      if (!hide) shown += 1;
      if (entry.hidden === hide) return;
      entry.hidden = entry.card.hidden = hide;
      if (previews) {
        if (!hide) previews.observe(entry.card);
        else previews.unobserve(entry.card);
      }
      if (hide || !previews) preview(entry.card, !hide);
    });
    $$("button", kindsBox).forEach(function (button) {
      button.setAttribute("aria-pressed", String(button.getAttribute("data-kind") === kind));
    });
    results.hidden = !kind && !words.length && !required.length;
    // 인쇄소는 작품 수와 이전·다음 이동에 포함하지 않는다.
    var showPrint = words.length ? printNames.includes(words.join("")) : printFilter.checked;
    printShop.hidden = !showPrint || !!kind ||
      required.some(function (feature) { return feature !== printFilter.value && feature !== "입력하면 다시 그림"; });
    shownOut.textContent = shown || !printShop.hidden ? "작품 " + shown + "편" : "맞는 작품이 없습니다. 낱말이나 쓰임, 기능을 바꿔 보세요.";
    $("[data-showcase-enter]").hidden = shown !== 1 || !words.length;
  }

  function clearFilter(printOnly) {
    search.value = query = "";
    features.forEach(function (control) { control.checked = !!printOnly && control === printFilter; });
    syncPrintHash();
    changeFilter("");
  }

  function renderFilter(kinds) {
    kindsBox.innerHTML = '<button type="button" data-kind="" aria-pressed="true">모두 <span class="sc-n">' + items.length + "</span></button>" +
      kinds.map(function (entry) {
        return '<button type="button" data-kind="' + escapeHtml(entry.kind) + '" aria-pressed="false">' + escapeHtml(entry.kind) +
          ' <span class="sc-n">' + entry.count + "</span></button>";
      }).join("");
    kindsBox.addEventListener("click", function (event) {
      var button = event.target.closest("button[data-kind]");
      if (button) changeFilter(button.getAttribute("data-kind"));
    });
    searchIndex = items.map(function (item) {
      return { card: document.getElementById("case-" + baseName(item.file)), kind: item.kind, text: searchable(item), features: item.features || [] };
    });
    features.forEach(function (control) {
      control.checked = saved ? Array.isArray(saved.features) && saved.features.includes(control.value) :
        control === printFilter && location.hash === "#print";
      control.addEventListener("change", function () {
        if (control === printFilter) syncPrintHash();
        changeFilter(activeKind);
      });
    });
    // 조합이 끝나기 전에는 원래 결과와 미리보기를 보존한다. 이름표가 늦게 와도 마지막 확정 검색어로 거른다.
    function commitSearch() {
      if (query === search.value) return;
      query = search.value;
      changeFilter(activeKind);
    }
    search.addEventListener("compositionstart", function () { composing = true; });
    search.addEventListener("compositionend", function () { composing = false; commitSearch(); });
    search.addEventListener("input", function (event) {
      if (!composing && !event.isComposing) commitSearch();
    });
    $("[data-showcase-reset]").addEventListener("click", function () {
      clearFilter();
      search.focus();
    });
    filterBox.hidden = !items.length;
    $$("[data-showcase-create], [data-print-open]").forEach(function (link) {
      link.addEventListener("click", function () { remember(); });
    });
    if (saved) search.value = query = saved.search || "";
    applyFilter(saved && kinds.some(function (entry) { return entry.kind === saved.kind; }) ? saved.kind : "");
  }

  /* 'AI에게 고쳐 달라기' — 공개 사이트의 사례 주소와 설명서 주소를 담은 요청 글 */
  function askText(item) {
    return [
      "이 설명서를 읽고 따라 해 줘: " + site.SKILL_URL,
      "",
      "이 폰꾸 사례 템플릿을 바탕으로 내 페이지를 만들어 줘: " + site.SITE_URL + "examples/" + item.file + " (" + item.title + ")",
      "바꿀 것: (여기에 적어 주세요 — 이름, 날짜, 글, 색, 글꼴)",
      "- 폰꾸로 꾸민 제목과 강조는 폰꾸로 두고, 글꼴을 바꾸면 fonts.md에 적힌 바탕 조건을 지켜 줘.",
      "- 런타임 스크립트는 설명서의 jsDelivr 주소로 바꿔 HTML 파일 하나로 줘.",
      "- 휴대폰 폭 360px에서도 가로로 넘치지 않게 해 줘."
    ].join("\n");
  }

  function detailsFor(item) {
    var href = "./examples/" + item.file;
    var made = madeOf(item);
    var notice = catalog.copyNotice(item);
    var tags = (item.fonts || []).map(function (font) {
      if (font === "fixed") return '<li class="sc-fixed"><a href="./fonts.html#layout" title="글꼴 이름을 비워 기본 글꼴 모양(세벌식)으로 그린 글자">세벌식</a></li>';
      return '<li><a href="./fonts.html#' + escapeHtml(font) + '"><code>' + escapeHtml(font) + "</code></a></li>";
    }).concat((item.features || []).map(function (feature) {
      return '<li class="sc-feature">' + escapeHtml(feature) + "</li>";
    })).join("");
    var madeBlock = "";
    if (made) {
      madeBlock = '<details class="sc-made" data-made>' +
        "<summary>" + catalog.madeSummary + "</summary>" +
        '<p class="k-note">' + escapeHtml(catalog.madeMeta(made)) + (made.note ? ". " + escapeHtml(made.note) : "") +
        ". 아래 글로 받은 답입니다. 같은 글을 다시 줘도 답은 AI마다, 할 때마다 다릅니다.</p>" +
        '<pre class="sc-made-prompt">' + escapeHtml(made.prompt || "") + "</pre>" +
        '<button type="button" class="k-btn k-btn--small" data-copy-text="' + escapeHtml(made.prompt || "") + '">요청 글 복사</button>' +
        "</details>";
    }
    return '<h3>작품 정보' + (made ? ' <span class="sc-badge">AI 답</span>' : "") + "</h3>" +
      "<p>" + escapeHtml(item.summary) + "</p>" +
      '<ul class="k-fontrow-tags sc-tags">' + tags + "</ul>" +
      '<h3>원본 HTML</h3>' +
      '<p class="k-note" id="original-note">원본에는 미리보기에서 입력한 글이 들어가지 않아요. 파일을 열 때는 인터넷이 필요해요.</p>' +
      (notice ? '<p class="k-note" data-copy-fonts="' + escapeHtml(item.file) + '">' + escapeHtml(notice) + '</p>' : "") +
      '<div class="k-showcase-actions">' +
      '<button type="button" aria-describedby="original-note" data-template="' + href + '">원본 HTML 복사</button>' +
      '<button type="button" aria-describedby="original-note" data-template="' + href + '" data-template-download>원본 받기</button>' +
      '</div><p class="k-note">복사하거나 내려받은 코드는 jsDelivr에서 <code>' +
      escapeHtml(site.RUNTIME.replace(/^https:\/\/cdn\.jsdelivr\.net\/npm\//, "")) + '</code>를 불러옵니다.</p>' +
      '<details data-viewer-source><summary>코드 보기</summary><pre tabindex="0"></pre></details>' +
      '<h3>AI에게 고쳐 달라기</h3>' +
      '<p class="k-note">작품과 설명서 주소가 든 요청 글입니다. 바꿀 내용을 적어 대화창에 붙여 넣으세요. ' +
      'AI가 링크를 열 수 없다면 원본 HTML도 함께 붙여 넣으세요.</p>' +
      '<button type="button" data-ask-ai data-copy-text="' + escapeHtml(askText(item)) + '">수정 요청 글 복사</button>' +
      madeBlock +
      '<label class="sc-manual" data-copy-manual hidden>자동 복사가 막혔어요. 선택한 내용을 직접 복사하세요.' +
      '<textarea readonly spellcheck="false" rows="6"></textarea></label>';
  }

  // 작은 그림은 원본의 축소판이다. 크게 볼 때는 독립된 문서 하나만 열어 입력·동작을 그대로 체험한다.
  function setupViewer() {
    var viewer = $("[data-viewer]");
    var stage = $("[data-viewer-stage]", viewer);
    var info = $("[data-viewer-info]", viewer);
    var details = $("[data-viewer-details]", viewer);
    var prev = $("[data-viewer-prev]", viewer);
    var next = $("[data-viewer-next]", viewer);
    var phone = $("[data-viewer-phone]", viewer);
    var remixLink = $("[data-viewer-remix]", viewer);
    var carry = $("[data-viewer-carry]", viewer);
    var check = $("[data-carry-check]", carry);
    var error = $("[data-carry-error]", carry);
    var save = $("[data-carry-save]", carry);
    var note = $("[data-carry-note]", carry);
    var warning = $("[data-carry-warning]", carry);
    var online = " 파일을 열 때는 인터넷이 필요해요.";
    var ready = "위 항목만 담아요." + online;
    var revision = 0;
    var visible;
    var current;

    function currentItem() { return byFile[visible[current].dataset.case]; }
    function close() { viewer.close(); }

    function checkedValues() {
      if (carry.hidden || !check.checked || check.disabled || !viewer.open) return null;
      return catalog.inputs.read(currentItem().file, $("iframe", stage).contentDocument);
    }
    function updateWarning() {
      var item = currentItem();
      var message = check.checked ?
        catalog.inputs.warning(item.file, checkedValues()) || catalog.copyNotice(item) : "";
      if (warning.textContent !== message) warning.textContent = message;
    }
    function syncCarry() {
      revision++;
      error.textContent = "";
      save.hidden = !check.checked;
      save.disabled = false;
      note.textContent = check.checked ? ready : "선택해야 입력한 글도 가져가요. 닫거나 작품을 바꾸면 입력이 사라져요.";
      remixLink.textContent = check.checked ? "내 글로 고쳐 쓰기 →" : "이 작품 고쳐 쓰기 →";
      if (check.checked && currentItem().copyFonts) {
        loadFontNames();
        if (loadingFonts) loadingFonts.addEventListener("load", updateWarning, { once: true });
      }
      updateWarning();
    }
    check.addEventListener("change", syncCarry);
    save.addEventListener("click", async function () {
      var item = currentItem();
      var values = checkedValues();
      if (!values) {
        error.textContent = "이 작품의 입력 칸을 찾지 못했어요. 원본을 다시 열어 주세요.";
        return;
      }
      var request = ++revision;
      save.disabled = true;
      error.textContent = "";
      note.textContent = "입력한 글을 담고 있어요.";
      try {
        var source = await site.fetchText("./examples/" + item.file);
        // 작품을 넘겼거나 동의를 거두거나 글을 고쳤으면 이전 값으로 파일을 만들지 않는다.
        if (request !== revision || !viewer.open) return;
        var latest = checkedValues();
        if (!latest || values.some(function (value, i) { return latest[i] !== value; })) {
          note.textContent = "입력이 바뀌었어요. 다시 눌러 주세요." + online;
          return;
        }
        var html = catalog.inputs.apply(site.toCdn(source), item.file, values);
        site.download(baseName(item.file) + "-edited.html", html);
        note.textContent = "내 글을 담았어요. 건네기 전에 내용을 확인하세요." + online;
      } catch (_) {
        if (request !== revision || !viewer.open) return;
        note.textContent = ready;
        error.textContent = "원본을 읽지 못했어요. 입력을 남겨 두고 다시 눌러 주세요.";
      } finally {
        if (request === revision) save.disabled = false;
      }
    });

    function showInfo(open) {
      info.setAttribute("aria-expanded", String(open));
      details.hidden = !open;
      if (!open) {
        details.replaceChildren();
        return;
      }
      var item = currentItem();
      details.innerHTML = detailsFor(item);
      if (item.copyFonts) loadFontNames();
      details.scrollTop = 0;
      var source = $("[data-viewer-source]", details);
      source.addEventListener("toggle", function () {
        var code = $("pre", source);
        if (!source.open || code.textContent) return;
        code.textContent = "불러오는 중…";
        site.fetchText("./examples/" + item.file).then(function (text) {
          code.textContent = site.toCdn(text);
        }, function () {
          code.textContent = "원본 HTML을 불러오지 못했습니다.";
        });
      });
    }

    function show(index) {
      current = (index + visible.length) % visible.length;
      var item = currentItem();
      var path = "./examples/" + item.file;
      $("#viewer-title", viewer).textContent = item.title;
      $("[data-viewer-count]", viewer).textContent = (current + 1) + " / " + visible.length;
      prev.disabled = next.disabled = visible.length < 2;
      $("[data-viewer-open]", viewer).href = path;
      remixLink.hidden = item.remix === false;
      remixLink.href = "./remix.html#remix=" + baseName(item.file);
      var label = catalog.inputs.label(item.file);
      $("[data-carry-fields]", carry).textContent = label;
      var editable = Boolean(label) && !remixLink.hidden;
      carry.hidden = !editable || location.protocol === "file:";
      $("[data-local-input-note]", viewer).hidden = !editable || location.protocol !== "file:";
      check.checked = false;
      check.disabled = true;
      syncCarry();

      // 파일로 열어도 이전·다음 작품이 브라우저 탐색 기록에 남지 않도록 새 틀에서 연다.
      var frame = document.createElement("iframe");
      frame.setAttribute("data-viewer-frame", "");
      frame.title = item.title + " 미리보기";
      frame.src = path;
      frame.addEventListener("load", function () {
        if (!viewer.open || !frame.isConnected || location.protocol === "file:" || !frame.contentDocument) return;
        if (!carry.hidden) check.disabled = false;
        frame.contentDocument.addEventListener("input", function (event) {
          if (!check.checked || event.isComposing || !frame.isConnected) return;
          if (!save.disabled && note.textContent !== ready) note.textContent = ready;
          if (error.textContent) error.textContent = "";
          updateWarning();
        });
        // Firefox에서 대화 상자 안의 첫 클릭이 틀에만 초점을 줄 때가 있다.
        // 작품이 다른 곳으로 초점을 보냈다면 그대로 둔다.
        frame.contentDocument.addEventListener("click", function (event) {
          var target = event.target;
          var doc = target.ownerDocument;
          if (!event.defaultPrevented && target.matches("input:enabled, textarea:enabled") && doc.activeElement === doc.body) {
            target.focus({ preventScroll: true });
          }
        });
        frame.contentDocument.addEventListener("keydown", function (event) {
          if (event.key === "Escape" && !event.defaultPrevented && !event.isComposing) close();
        });
      });
      stage.replaceChildren(frame);
      if (!details.hidden) showInfo(true);
    }

    function openCard(button, opener) {
      visible = $$("[data-case]:not([hidden])", mount);
      var index = visible.indexOf(button.closest("[data-case]"));
      if (index < 0) return;
      show(index);
      opener.focus({ preventScroll: true });
      viewer.showModal();
    }
    mount.addEventListener("click", function (event) {
      var button = event.target.closest("[data-view-case]");
      if (button) openCard(button, button);
    });
    search.addEventListener("keydown", function (event) {
      if (composing || event.isComposing || event.defaultPrevented || event.ctrlKey || event.altKey || event.metaKey) return;
      if (event.key !== "Enter" && event.key !== "ArrowDown") return;
      var buttons = $$("[data-case]:not([hidden]) [data-view-case]", mount);
      if (!buttons.length && !printShop.hidden && printLink && event.key === "ArrowDown") {
        event.preventDefault();
        printLink.focus();
        return;
      }
      if (!buttons.length || (event.key === "Enter" && buttons.length !== 1)) return;
      event.preventDefault();
      if (event.key === "ArrowDown") buttons[0].focus();
      else openCard(buttons[0], search);
    });
    prev.addEventListener("click", function () { show(current - 1); });
    next.addEventListener("click", function () { show(current + 1); });
    phone.addEventListener("click", function () {
      phone.setAttribute("aria-pressed", String(viewer.classList.toggle("is-phone")));
    });
    info.addEventListener("click", function () { showInfo(details.hidden); });
    viewer.addEventListener("keydown", function (event) {
      if (prev.disabled || event.isComposing || event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey ||
          event.target.closest("pre, input, textarea, select, [contenteditable]")) return;
      if (event.key === "ArrowLeft") show(current - 1);
      if (event.key === "ArrowRight") show(current + 1);
    });
    $("[data-viewer-close]", viewer).addEventListener("click", close);
    remixLink.addEventListener("click", function (event) {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      remember(currentItem().file);
      if (!carry.hidden && check.checked) {
        event.preventDefault();
        var file = currentItem().file;
        var values = checkedValues();
        if (!values) {
          error.textContent = "이 작품의 입력 칸을 찾지 못했어요. 원본을 다시 열어 주세요.";
          return;
        }
        try {
          KkuTools.send("remix.html", { file:file, values:values });
        } catch (failure) {
          var reason = "이 탭에 글을 저장하지 못했어요.";
          if (failure && failure.name === "QuotaExceededError") reason = "이 탭에 저장할 공간이 부족해요.";
          if (failure && failure.name === "SecurityError") reason = "브라우저 설정 때문에 이 탭에 저장할 수 없어요.";
          error.textContent = reason + " 먼저 ‘내 글 HTML 받기’로 글을 보관하세요. 선택을 풀면 원본에서 시작해요.";
          return;
        }
      }
      close();
    });
    viewer.addEventListener("close", function () {
      if (viewer.open) return;
      stage.replaceChildren();
      showInfo(false);
    });
  }

  function revealCard(id) {
    var node = document.getElementById(id);
    if (!node || !node.matches("[data-case]")) return;
    if (node.hidden) clearFilter();
    node.scrollIntoView({ block: "start", behavior: "instant" });
  }

  function followHash() {
    if (redirectLegacy()) return;
    if (location.hash.startsWith("#case-")) revealCard(location.hash.slice(1));
    if (location.hash === "#print") {
      clearFilter(true);
      printFilter.scrollIntoView({ block: "center", behavior: "instant" });
    }
  }

  catalog.askText = askText;
  window.addEventListener("hashchange", followHash);
  catalog.load().then(function (data) {
    items = data.items;
    byFile = data.byFile;
    mount.innerHTML = items.map(card).join("");
    if (location.protocol === "file:") {
      var note = document.createElement("p");
      note.className = "k-note";
      note.style.gridColumn = "1 / -1";
      note.textContent = "이 기기에 저장한 작품 목록(examples/index.json)을 보고 있어요.";
      mount.append(note);
    }
    renderFilter(kindsOf(data));
    setupViewer();
    if (saved && byFile[saved.file]) {
      // ‘필기’처럼 설명 없이 글꼴 이름으로만 찾은 작품은 이름표가 도착한 뒤 드러난다.
      var resume = function () {
        if (search.value === saved.search && activeKind === saved.kind) revealCard("case-" + baseName(saved.file));
      };
      if (loadingFonts) loadingFonts.addEventListener("load", resume);
      else resume();
    } else if (!saved && location.hash !== "#print") followHash();
  }, function () {
    mount.innerHTML = '<p class="k-note">작품 목록(<code>examples/index.json</code>)을 불러오지 못했습니다. 새로고침해서 다시 시도하세요.</p>';
  });
})();
