/* font-studio-provenance.js — 살펴보기 출처 패널 (설계 v1.2 §13.5, PLAN-HANGUL-001 F2)
 *
 * 살펴보기(aside)의 [data-studio-f=provenance] 칸에 고른 자모의 다섯 질문 답을 보인다 — 무엇인가(직접·조합·대체), 어디서 왔나
 * (출처 확인), 어느 규칙이 이겼나(무시한 것과 까닭), 상위 원본을 따라가나, 획 편집·필기 애니메이션·독립 벡터가 되나.
 * 답은 FontStudioProvenanceModel.answer가 낸다: traceOf 기록, 그 기록을 낸 디자인 JSON(지금 디자인일 때만), 그림 문서 참가자
 * (drawings), 노드의 획([part=hoek])·글꼴 조각 잎([part=leaf]).
 * FontStudio.design.renderTrace를 바꿔 끼워 기본 출처 한 줄([data-design-trace], "출처: …")은 그대로 두고 칸을 그린다. 칸은 처음
 * 자모를 고를 때 붙인다(맨 작업실 첫 화면은 그대로). 접힌 한 줄(무엇 · 어디서)이 기본이고 펼치면 다섯 답 — 펼친 칸이 살펴보기의
 * 편집 범위·속성 칸을 화면 밖으로 밀지 않게(펼침은 보는 사람마다 기억). 디자인이 바뀌거나(change) 미리보기를 런타임이 다시
 * 그리면(font-kku:render — 그림 세트가 늦게 실린 때) 고른 자모로 다시 답한다. FontStudio.provenance = { answers(), refresh(), check(), open() }.
 */
(function () {
  "use strict";

  var Util = window.FontStudioUtil; // authoring/font-studio-util.js — 공용 도구·표(S6)

  var Studio = window.FontStudio;
  var Model = window.FontStudioProvenanceModel;
  var Design = window.FontStudioDesign;
  var FontKku = window.FontKku;
  if (!Studio || !Model || !FontKku || !Studio.design || !Studio.f || typeof FontKku.traceOf !== "function") {
    return;
  }

  var design = Studio.design;
  var host = Studio.host;
  /* font-kku.js traceOf가 기록을 읽는 노드(DRAWN_NODES) */
  var DRAWN = '[part~="jamo"], [part="content"][data-fy-standalone]';
  var QUESTIONS = [
    { id: "kind", label: "직접·조합·대체" },
    { id: "origin", label: "가져온 곳" },
    { id: "rule", label: "고른 규칙" },
    { id: "follow", label: "상위 원본" },
    { id: "capability", label: "할 수 있는 일" }
  ];
  var BUILTIN = Design && Array.isArray(Design.SVG_SETS) ? Design.SVG_SETS.map(function (entry) { return entry.id; }) : Model.BUILTIN_SETS;
  var OPEN_KEY = "font-kku-studio-provenance-open";
  var usage = typeof Symbol === "function" && Symbol.for && FontKku[Symbol.for("font-kku.usage.v1")];
  var usageOpen = false;
  var imageChecks = new Map();
  var pickedCell = "";
  var pickedSlot = "";
  var clearMark = function () {};
  var panel = null;
  var waiting = false;
  var timer = null;
  /* 깨어 있는 동안의 수명 맥락 — 살펴보기 칸이 보이는 페이지(디자인·고치기)에서만 출처를 그린다(S1). 잠든 동안 고른 자모는
   * 깨면 따라잡는다 */
  var life = null;
  var opened = readOpen();

  /* 펼침 기억은 보는 사람의 편의 — 저장소가 막혀도 접힌 채로 돈다 */
  function readOpen() {
    return Util.readFlag(OPEN_KEY);
  }

  function writeOpen(value) {
    opened = Boolean(value);
    Util.writeFlag(OPEN_KEY, opened);
  }

  function jamoOf(node) {
    return node.getAttribute("data-jamo") || node.getAttribute("data-fy-standalone");
  }

  function roleOf(node) {
    return node.getAttribute("data-fy-role") || (node.hasAttribute("data-fy-standalone") ? "standalone" : null);
  }

  /* 기록 노드 ↔ DOM 노드: traceOf는 그린 노드를 문서 차례로 담는다(기록이 없는 노드는 건너뛴다) — 차례대로 맞추고, 어긋나면
   * 자리·자모가 같은 첫 노드 */
  function traceFor(node, trace) {
    if (!trace || !Array.isArray(trace.nodes) || !trace.nodes.length) {
      return null;
    }
    var nodes = host.querySelectorAll(DRAWN);
    var at = 0;
    for (var index = 0; index < nodes.length && at < trace.nodes.length; index += 1) {
      var entry = trace.nodes[at];
      var same = entry.jamo === jamoOf(nodes[index]) && (entry.pos || null) === nodes[index].getAttribute("data-fy-pos") &&
        entry.role === roleOf(nodes[index]);
      if (same) {
        if (nodes[index] === node) {
          return entry;
        }
        at += 1;
      } else if (nodes[index] === node) {
        break;
      }
    }
    return trace.nodes.filter(function (entry) {
      return entry.pos === node.getAttribute("data-fy-pos") && entry.jamo === jamoOf(node);
    })[0] || null;
  }

  function nodeInfo(node) {
    var glyph = node.closest('[part~="glyph"]');
    return {
      jamo: jamoOf(node),
      roleAttr: roleOf(node),
      pos: node.getAttribute("data-fy-pos"),
      layoutKey: glyph ? glyph.getAttribute("data-layout-key") || "" : "",
      syllable: glyph ? glyph.getAttribute("data-source") || "" : "",
      sprite: node.hasAttribute("data-sprite-jamo-kind") || Boolean(node.querySelector("[data-sprite-jamo-kind]"))
    };
  }

  function hoeksOf(node) {
    return Array.prototype.map.call(node.querySelectorAll(':scope > [part="hoek"]'), function (hoek) {
      var element = hoek.querySelector('[part="element"]');
      var order = hoek.getAttribute("data-hoek");
      return {
        drawing: hoek.getAttribute("data-hoek-drawing"),
        strokeIndex: order === null ? null : Number(order) - 1,
        element: element ? element.getAttribute("data-element") : null,
        alias: element ? element.getAttribute("data-element-drawing") : null
      };
    });
  }

  function leavesOf(node) {
    /* 잘라 그린 문자 잎(data-fy-glyph-slice)은 조각 하나를 여러 잎으로 그린다 — 첫 잎만 센다 */
    return Array.prototype.filter.call(node.querySelectorAll(':scope > [part="leaf"]'), function (leaf) {
      var slice = leaf.getAttribute("data-fy-glyph-slice");
      return !slice || slice === "0";
    }).map(function (leaf) {
      return { path: leaf.getAttribute("data-leaf-path") || "", source: leaf.getAttribute("data-leaf-source") || "", glyph: leaf.textContent };
    });
  }

  /* 모델 입력 — 디자인 JSON은 그 기록을 낸 이름이 지금 디자인일 때만(묶음 편집이 임시 이름을 미리보기 중이면 규칙을 풀지 않는다) */
  function inputs(node, trace) {
    var drawnName = trace && trace.design;
    var current = drawnName && drawnName === design.name() ? design.json() : null;
    var participants = design.participants();
    var match = traceFor(node, trace);
    return {
      node: nodeInfo(node),
      entries: match ? match.requests : [],
      design: current,
      drawings: participants.drawings || null,
      hoeks: hoeksOf(node),
      leaves: leavesOf(node),
      applied: Boolean(design.state && design.state.applied),
      face: host.dataset.fyFace || "",
      designStatus: host.dataset.fyDesignStatus || (trace && trace.designStatus) || "",
      designNote: drawnName && !current ? "미리보기 중인 임시 디자인 " + drawnName + " — 규칙 풀이는 편집을 마친 뒤에" : "",
      generatorStatus: typeof design.liveGeneratorStatus === "function" ? design.liveGeneratorStatus() : null,
      builtinSets: BUILTIN
    };
  }

  function mount() {
    if (!panel) {
      panel = Studio.f.mount("provenance", { label: "출처", activate: activate, deactivate: deactivate });
    }
    return panel;
  }

  function activate(ctx) {
    life = ctx;
    panel = panel || ctx.section; // 처음 붙이는 mount() 안에서 깬다 — 돌려받기 전이다
    ctx.listen(design, "change", refreshSoon);
    ctx.listen(host, "font-kku:render", refreshSoon);
    refreshSoon(); // 잠든 동안 고른 자모·바뀐 디자인을 따라잡는다
  }

  function deactivate() {
    clearMark();
    imageChecks.clear();
    life = null;
    clearTimeout(timer);
    timer = null;
    waiting = false;
  }

  function setData(element, values) {
    Object.keys(values).forEach(function (key) {
      var value = values[key];
      if (value === null || value === undefined || value === "") {
        delete element.dataset[key];
      } else {
        element.dataset[key] = Array.isArray(value) ? value.join(" ") : String(value);
      }
    });
  }

  function draw(node, answers) {
    var root = mount();
    clearMark();
    /* 다시 그리기 전에 지금 펼침을 읽는다 — toggle 사건은 늦게 오고, 그 사이 칸을 다시 그리면 오지 않는다 */
    var previous = root.querySelector("[data-provenance-fold]");
    if (previous && previous.open !== opened) {
      writeOpen(previous.open);
    }
    var focused = Boolean(previous) && previous.querySelector("summary") === document.activeElement;
    var restore = root.contains(document.activeElement) && document.activeElement.dataset.usageControl;
    root.textContent = "";
    root.dataset.provenanceState = "answered";
    var fold = document.createElement("details");
    fold.className = "studio-provenance-fold";
    fold.dataset.provenanceFold = "";
    fold.open = opened;
    fold.addEventListener("toggle", function () { writeOpen(fold.open); });
    var summary = document.createElement("summary");
    summary.className = "studio-provenance-summary";
    var title = document.createElement("span");
    title.className = "studio-provenance-title";
    title.textContent = "출처 다섯 질문";
    var brief = document.createElement("span");
    brief.className = "studio-provenance-brief";
    brief.textContent = Util.compatJamo(jamoOf(node)) + " · " + answers.kind.text + " · " + answers.origin.code;
    summary.appendChild(title);
    summary.appendChild(brief);
    var list = document.createElement("dl");
    list.className = "studio-provenance";
    list.dataset.provenance = "";
    QUESTIONS.forEach(function (question) {
      var answer = answers[question.id];
      var item = document.createElement("div");
      item.className = "studio-provenance-item";
      item.dataset.provenanceQ = question.id;
      item.dataset.code = answer.code;
      var term = document.createElement("dt");
      term.textContent = question.label;
      var body = document.createElement("dd");
      var code = document.createElement("code");
      code.className = "studio-provenance-code";
      code.textContent = answer.code;
      var text = document.createElement("span");
      text.className = "studio-provenance-text";
      text.textContent = answer.text;
      body.appendChild(code);
      body.appendChild(text);
      if (answer.detail) {
        var small = document.createElement("small");
        small.textContent = answer.detail;
        body.appendChild(small);
      }
      item.appendChild(term);
      item.appendChild(body);
      list.appendChild(item);
    });
    var by = function (id) { return list.querySelector('[data-provenance-q="' + id + '"]'); };
    setData(by("kind"), { recipe: answers.kind.recipe });
    setData(by("origin"), { source: answers.origin.source, sources: answers.origin.sources, drawing: answers.origin.drawing,
      effectiveSource: answers.origin.effectiveSource });
    setData(by("rule"), { winner: answers.rule.winner, ignored: answers.rule.ignored, unmatched: answers.rule.unmatched,
      winnerSource: answers.rule.winners ? answers.rule.winners.source : "", winnerBundle: answers.rule.winners ? answers.rule.winners.bundle : "" });
    setData(by("follow"), { upstream: answers.follow.upstream, formerly: answers.follow.formerly });
    setData(by("capability"), { stroke: answers.capability.stroke, animation: answers.capability.animation, vector: answers.capability.vector });
    fold.appendChild(summary);
    fold.appendChild(list);
    /* 쉬운 모드(S3)는 한국어 한 줄만 — 다섯 질문(코드·소스 id)은 정밀 모드에서 */
    fold.setAttribute("data-studio-precise", "");
    var easy = document.createElement("p");
    easy.className = "studio-provenance-line";
    easy.dataset.provenanceLine = "";
    easy.setAttribute("data-studio-easy", "");
    easy.textContent = (jamoOf(node) ? Util.compatJamo(jamoOf(node)) + " — " : "") + (EASY_KIND[answers.kind.code] || "출처 확인 불가") +
      " · " + easyOrigin(answers.origin);
    root.appendChild(easy);
    if (Design && Design.isMixed(design.state.json) && typeof design.analyzeMixed === "function") {
      var info = nodeInfo(node);
      var mixed = design.analyzeMixed(info.syllable || "");
      var role = Design.nodeRole(info.roleAttr);
      var hit = (mixed.fallbacks || []).filter(function (fb) {
        return fb.syllable === info.syllable && fb.role === role;
      })[0];
      if (hit) {
        easy.textContent = hit.easyReason;
        if (hit.actionableDraw && typeof design.openDrawForJamo === "function") {
          var drawBtn = document.createElement("button");
          drawBtn.type = "button";
          drawBtn.className = "studio-link-button";
          drawBtn.dataset.provenanceDrawJamo = hit.jamo;
          drawBtn.textContent = " " + hit.jamo + " 그리기";
          drawBtn.addEventListener("click", function () {
            design.openDrawForJamo(hit.jamo, { assetSet: hit.assetSet });
          });
          easy.appendChild(drawBtn);
        } else if (hit.reason === "HEAD_SOURCE_CONFLICT" && typeof design.applySplitSuggestion === "function") {
          var splitBtn = document.createElement("button");
          splitBtn.type = "button";
          splitBtn.className = "studio-link-button";
          splitBtn.dataset.provenanceSplitJamo = hit.syllable;
          splitBtn.textContent = " 자모로 나누기";
          splitBtn.addEventListener("click", function () {
            design.applySplitSuggestion();
          });
          easy.appendChild(splitBtn);
        }
      }
    }
    root.appendChild(fold);
    appendUsage(root, node, restore);
    if (focused) {
      summary.focus(); // 키보드로 펼친 채 다시 그려도 초점을 잃지 않게
    }
  }

  // ── ENGINE E1–E2: 현재 그린 그림에서 문장 안의 사용처 찾기 ───────────

  /* 글자마다 sourceRange를 부르지 않고 복사·선택이 쓰는 원문 경계를 한 번 받는다.
   * 조합 자모·빈칸·줄바꿈을 포함한 원문 위치는 실제 글자와 맞을 때만 쓴다. */
  function sourceMap(meta) {
    var glyphs = Array.from(host.querySelectorAll('[part~="glyph"]:not([data-fy-probe])'));
    var source = meta.source || host.dataset.source || "";
    var positions = new Map();
    var index = 0;
    var offset = 0;
    var exact = true;
    (meta.units || []).forEach(function (unit) {
      var raw = source.slice(unit.start, unit.end);
      var text = raw.normalize("NFC");
      if (unit.kind === "glyph") {
        var glyph = glyphs[index++];
        if (!glyph || glyph.dataset.source !== text) { exact = false; }
        positions.set(glyph, { start: unit.start, end: unit.end, raw: raw, planIndex: offset });
      }
      offset += Array.from(text).length;
    });
    if (!exact || index !== glyphs.length) { positions.clear(); }
    glyphs.forEach(function (glyph, i) {
      positions.set(glyph, Object.assign({ glyph: i }, positions.get(glyph)));
    });
    return { text: source.normalize("NFC"), positions: positions };
  }

  /* 코어가 획에 지정한 단일 그림만 확인한다. 자소판이 분리됐으면 그 칸의 Blob을 읽는다.
   * 다른 CSS가 그림을 덮은 경우에는 원래 칸을 그렸다고 단정하지 않는다. */
  function imageUrl(value) {
    var match = /^url\("((?:[^"\\]|\\.)+)"\)$/.exec(value || "");
    if (!match) { return null; }
    try { return new URL(match[1].replace(/\\(["\\])/g, "$1"), document.baseURI).href; }
    catch (_) { return null; }
  }

  function loadImage(key, url, cors) {
    var check = { state: "loading" };
    var image = new Image();
    if (cors) { image.crossOrigin = "anonymous"; }
    function finish(state, failure) {
      check.state = state;
      check.failure = failure;
      // 앞 문장이나 교체 전 판의 응답이 늦게 와도 지금 보는 사용처만 갱신한다.
      if (imageChecks.get(key) === check && usageOpen) { refreshSoon(); }
    }
    image.onerror = function () { finish("failed", "load"); };
    image.onload = function () {
      if (imageChecks.get(key) !== check) { return; }
      if (typeof image.decode !== "function") { finish("ready"); return; }
      image.decode().then(function () { finish("ready"); }, function () { finish("failed", "decode"); });
    };
    image.src = url;
    return check;
  }

  function checkImage(element, part, source, checks) {
    var mask = element.style.maskImage || element.style.webkitMaskImage;
    var url = imageUrl(mask || element.style.backgroundImage);
    var style = getComputedStyle(element);
    if (!url || url !== imageUrl(mask ? style.maskImage || style.webkitMaskImage : style.backgroundImage)) {
      return "unknown";
    }
    if (!checks.sheets.has(source.sheet)) {
      checks.sheets.set(source.sheet, usage.sheet && usage.sheet(source, host));
    }
    var sheet = checks.sheets.get(source.sheet);
    if (usage.sheet && (!sheet || !sheet.url)) { return "unknown"; }
    if (sheet && !url.startsWith("blob:")) {
      try { if (new URL(sheet.url, document.baseURI).href !== url) { return "unknown"; } }
      catch (_) { return "unknown"; }
    }
    part.sheetRevision = sheet && sheet.revision || source.revision || null;
    // CSS 마스크는 같은 출처라도 anonymous 방식이다. 배경과 응답·오류를 공유하지 않을 수 있다.
    var cors = Boolean(mask);
    var key = JSON.stringify([url, sheet && sheet.serial, part.sheetRevision, cors]);
    var check = checks.images.get(key) || imageChecks.get(key) || loadImage(key, url, cors);
    checks.images.set(key, check);
    part.imageFailure = check.failure;
    return check.state;
  }

  /* 칸 키는 그림 자체나 실제 획의 원소 그림에서 다시 확인한다. 호출 전 기록·다른 미리보기·경로가
   * 빠진 옛 코어에서는 쓰였다고 단정하지 않는다. 잎의 잘라 그린 사본은 leavesOf가 걸러 준다. */
  function paintedPart(hoek, current, checks) {
    var part = usage && usage.part(host, hoek);
    if (!part) { return null; }
    var element = hoek.querySelector('[part="element"]');
    var key = hoek.dataset.hoekDrawing || (element && element.dataset.elementDrawing) || null;
    part.painted = Boolean(element && part.key === key && (!key || element.querySelector("svg")));
    var source = part.sprite && current && current.sources[part.source];
    if (element && key && part.key === key && !part.set && source && source.kind === "sprite") {
      part.imageState = checkImage(element, part, source, checks);
      part.painted = part.imageState === "ready";
    }
    part.role = hoek.dataset.fyHeadPart;
    return part;
  }

  function readPreview(selected) {
    var meta = usage && usage.meta(host) || {};
    var trace = FontKku.traceOf(host);
    var source = sourceMap(meta);
    var current = trace && trace.design && trace.design === design.name() && meta.designRevision === design.state.revision
      ? design.json() : null;
    var nodes = Array.from(host.querySelectorAll(DRAWN));
    var entries = trace && trace.nodes || [];
    var checks = { images: new Map(), sheets: new Map() };
    var index = 0;
    var exact = true;
    var slots = nodes.map(function (node) {
      var glyph = node.closest('[part~="glyph"]');
      var info = Object.assign(nodeInfo(node), source.positions.get(glyph));
      var item = (usage ? usage.has(node) : nodes.length === entries.length) && entries[index++];
      if (item && (item.role !== info.roleAttr || item.jamo !== info.jamo || item.pos !== info.pos)) { exact = false; }
      return {
        node: info, entries: item && item.requests || [],
        hoeks: Array.from(node.querySelectorAll(':scope > [part="hoek"]'), function (hoek) {
          return paintedPart(hoek, current, checks);
        }),
        leaves: leavesOf(node).map(function (leaf) {
          return { source: leaf.source, path: leaf.path ? leaf.path.split("/") : [], glyph: leaf.glyph };
        })
      };
    });
    // 이번 미리보기에서 쓰는 주소만 남긴다. 사용처를 닫으면 실패한 주소까지 모두 비운다.
    imageChecks = checks.images;
    if (!exact || index !== entries.length) { slots.forEach(function (slot) { slot.entries = []; }); }
    var options = current && {
      usage: meta, sets: design.liveSetsMap(), generators: design.liveGeneratorStatus(), layoutProfiles: FontKku.layoutProfiles
    };
    var plan = current && Model.explainPlan(current, source.text, options);
    var selectedAt = nodes.indexOf(selected);
    var preview = Model.inspectPreview({ slots: slots, selected: selectedAt, design: current, plan: plan, revision: meta.designRevision });
    return { preview: preview, nodes: nodes, selected: selectedAt, design: current, options: options };
  }

  var STROKE_NAMES = { dot: "점", h: "가로", v: "세로", hv: "가로꺾기", vh: "세로꺾기", ring: "고리", lf: "왼삐침", rf: "오른삐침" };
  var ALIAS_NAMES = { "@line": "선", "@ring": "고리", "@dot": "점" };
  var PART_NAMES = { left: "왼쪽", right: "오른쪽", top: "위쪽", bottom: "아래쪽", ring: "고리", bar: "가로획", cap: "꼭지",
    base: "바탕", stem: "기둥", ground: "가로획", horizontal: "가로 모음", vertical: "세로 모음", middle: "가운데",
    dot: "점", dot1: "첫 점", dot2: "둘째 점", lower: "아래", leftExtension: "왼 연장선", rightExtension: "오른 연장선" };
  var element = Util.element;

  function precise(parent, text) {
    var note = element("small", "studio-usage-detail", text);
    note.setAttribute("data-studio-precise", "");
    parent.appendChild(note);
  }

  function where(row) {
    var path = row.path.map(function (id) { return PART_NAMES[id] || "조각"; }).join(" › ");
    return Util.ROLE_LABELS[row.role] + " " + row.root + (path ? " " + path : "") +
      (row.jamo !== row.root ? " " + row.jamo : "");
  }

  // 표시한 조각을 거꾸로 합치지 않고, 원문의 자모에서 시작한다. ‘화’의 ㅎ 안에
  // 그려진 ㅗ는 여기서 ㅎ의 제자 계통에 들어가지 않는다.
  function explainOrigins(article, roots) {
    var lines = new Set();
    var seen = new Set();
    function visit(jamo) {
      if (seen.has(jamo)) { return; }
      seen.add(jamo);
      var item = Model.lineageOf(jamo);
      if (item.text) { lines.add(item.text); }
      if (item.members.length) { item.members.forEach(visit); }
      else if (item.kind === "added") { visit(item.chain[0]); }
      else if (item.kind === "first" || item.kind === "second") { item.relatives.forEach(visit); }
    }
    roots.forEach(function (row) { visit(row.root); });
    if (roots.some(function (row) { return row.role === "final"; })) {
      lines.add("종성부용초성 · 받침에는 첫소리 글자를 다시 씁니다. 그림은 역할마다 다르게 고를 수 있습니다.");
    }
    if (lines.size < 2) { return; }
    var more = element("details", "studio-usage-principles");
    more.appendChild(element("summary", "", "기본자까지 따라가기"));
    lines.forEach(function (line) { more.appendChild(element("div", "", line)); });
    article.appendChild(more);
  }

  function showRoots(container, slot) {
    var node = slot.node;
    var article = element("div", "studio-usage-origin");
    var raw = node.raw || node.syllable;
    article.appendChild(element("strong", "", "원문 ‘" + raw + "’ · " + (slot.roots.map(where).join(" + ") || node.jamo)));
    slot.roots.forEach(function (row) {
      var info = Model.lineageOf(row.display);
      if (row.root !== row.display) {
        article.appendChild(element("span", "", Model.lineageOf(row.root).text));
      }
      if (info.text) { article.appendChild(element("span", "", "제자 · " + info.text)); }
      if (info.strokes.length) {
        article.appendChild(element("span", "", "뼈대 획순 · " + info.strokes.map(function (s) { return STROKE_NAMES[s] || "획"; }).join(" → ")));
      }
    });
    var drawn = [];
    slot.records.forEach(function (row) {
      row.cells.forEach(function (piece) {
        drawn.push((ALIAS_NAMES[piece.cell.jamo] || piece.cell.jamo) + (piece.borrowed ? " 차용" : ""));
      });
      row.leaves.forEach(function (glyph) { drawn.push("‘" + glyph + "’ 글자 잎"); });
      if (row.strokes) { drawn.push("기본 획 " + row.strokes + "개"); }
    });
    if (slot.conflict) { drawn.push(Model.DIAGNOSTICS.HEAD_SOURCE_CONFLICT + " · 기본 획으로 대체"); }
    article.appendChild(element("span", "", "실제 그리기 · " + (drawn.join(" + ") || "그린 조각 미확인")));
    slot.inactive.forEach(function (binding) {
      var name = PART_NAMES[binding.path[binding.path.length - 1]] || "조각";
      var note = element("span", "", binding.jamo + " 원본 우선 · " + name + " " + binding.part + " 지정은 보관 중이며 지금 쓰지 않음");
      note.dataset.usageInactive = binding.path.join("/");
      article.appendChild(note);
      precise(article, [binding.recipe, binding.path.join("/"), binding.source].filter(Boolean).join(" · "));
    });
    if (slot.unresolved || node.start === undefined) {
      article.appendChild(element("small", "", "원문 위치 또는 그리기 기록 일부를 확인할 수 없습니다."));
    }
    explainOrigins(article, slot.roots);
    container.appendChild(article);
  }

  /* 강조는 편집 범위·선택 표시와 분리한다. 미리보기 안의 그림, 변수, 복사용 원문은 바꾸지 않는다. */
  function mark(button, node, piece) {
    var previous = button.getAttribute("aria-pressed") === "true";
    clearMark();
    if (previous || !host.contains(node)) { return; }
    var targets = [];
    var hoeks = node.querySelectorAll(':scope > [part="hoek"]');
    (piece ? piece.parts : []).forEach(function (at) {
      if (hoeks[at]) { targets.push.apply(targets, Array.from(hoeks[at].querySelectorAll('[part="element"]'))); }
    });
    if (!targets.length) { targets.push(node); }
    var outline = element("div", "studio-usage-mark");
    outline.setAttribute("aria-hidden", "true");
    document.body.appendChild(outline);
    button.setAttribute("aria-pressed", "true");
    function position() {
      if (!host.contains(node)) { clearMark(); return; }
      var rects = targets.map(function (target) { return target.getBoundingClientRect(); });
      var edge = function (name, choose) { return choose.apply(null, rects.map(function (rect) { return rect[name]; })); };
      var left = edge("left", Math.min), top = edge("top", Math.min);
      outline.style.left = (left - 3) + "px";
      outline.style.top = (top - 3) + "px";
      outline.style.width = (edge("right", Math.max) - left + 6) + "px";
      outline.style.height = (edge("bottom", Math.max) - top + 6) + "px";
    }
    clearMark = function () {
      outline.remove();
      button.setAttribute("aria-pressed", "false");
      window.removeEventListener("scroll", position, true);
      window.removeEventListener("resize", position);
      clearMark = function () {};
    };
    window.addEventListener("scroll", position, true);
    window.addEventListener("resize", position);
    var glyph = node.closest('[part~="glyph"]');
    (glyph || targets[0]).scrollIntoView({ block: "nearest", inline: "nearest" });
    var visible = targets[0].getBoundingClientRect();
    if (visible.top < 12) { window.scrollBy(0, visible.top - 12); }
    else if (visible.bottom > window.innerHeight - 12) { window.scrollBy(0, visible.bottom - window.innerHeight + 12); }
    position();
  }

  function displayCell(cell) {
    var key = cell.key || cell.jamo;
    var suffix = key.split("@")[1];
    var context = { cho: "첫소리", bar: "가로 모음 앞", jong: "받침", solo: "낱자" };
    var kind = cell.kind === "sprite" ? "자소판" : cell.kind === "generator" ? "이번 생성 그림" : "그림";
    return (ALIAS_NAMES[key] || cell.jamo) +
      (context[suffix] ? " " + context[suffix] : "") + " " + kind;
  }

  function renderMatches(panel, data, target) {
    clearMark();
    var preview = data.preview;
    var result = Model.usageOf(preview, target);
    panel.textContent = "";
    var summary = element("p", "studio-usage-counts", (ALIAS_NAMES[target.jamo] || target.jamo) +
      " 표시 자리 " + result.displayed.length + " · " + (target.id ? "이 칸을 쓴 조각 " + result.used.length +
      " · 음절 " + result.glyphs + "곳(" + result.distinct + "종)" : target.primitive ? "기본 획으로 그려 공유 그림 칸이 없습니다." :
        result.replaced.length ? "요청대로 그리지 못한 조각 " + result.replaced.length + "개" : "확인된 그림 칸 없음"));
    summary.setAttribute("role", "status");
    setData(summary, { usageDisplayed: result.displayed.length, usagePieces: result.used.length,
      usageGlyphs: result.glyphs, usageDistinct: result.distinct, usageKey: target.key, usageSet: target.set,
      usageRevision: target.revision, usageDesignRevision: preview.revision });
    panel.appendChild(summary);
    if (target.id) { precise(panel, [target.set, target.key, "판 " + (target.revision || "미확인")].join(" · ")); }
    var list = element("ul", "studio-usage-list");
    function append(row, state, label, piece) {
      var slot = preview.slots[row.slot];
      var node = slot.node;
      var item = element("li");
      setData(item, { usageState: state, usageRole: row.role, usagePath: row.path.join("/"), usageGlyph: node.glyph,
        usageStart: node.start, usageEnd: node.end, usageRoot: row.root, usageSource: row.source, usageRequested: row.requested,
        usageBorrowed: piece && piece.borrowed, usageImage: row.imageState,
        usagePlan: row.plan ? row.plan.same ? "same" : "different" : "unknown", usageDiagnostic: row.diagnostic });
      var title = (node.glyph + 1) + "번째 ‘" + node.syllable + "’ · " + where(row);
      var text = element("button", "studio-usage-target", title);
      text.type = "button";
      text.setAttribute("aria-pressed", "false");
      text.setAttribute("aria-label", title + " · " + label + " · 미리보기에서 강조");
      text.addEventListener("click", function () { mark(text, data.nodes[row.slot], piece); });
      item.appendChild(text);
      item.appendChild(element("span", "", label));
      var source = row.source || (row.result === "none" ? "그리지 않음" : "기본 획");
      var proof = [row.requested !== source ? row.requested + " → " + source : source, row.recipes.join(" › "), row.path.join("/"),
        row.rules.length ? "규칙 " + Array.from(new Set(row.rules)).join(" · ") : "", row.diagnostic, row.reason,
        row.imageState && row.imageState !== "ready" ? "조립 기록만 확인" :
          row.plan ? row.plan.same ? "계획 일치" : "계획과 달라 실제 기록 기준" : "계획 미확인"];
      precise(item, proof.filter(Boolean).join(" · "));
      list.appendChild(item);
    }
    result.used.forEach(function (hit) {
      append(hit.row, "used", "실제 사용" + (hit.piece.borrowed ? " · 빌린 조각" : " · 문자 구성") +
        (hit.row.replaced ? " · 대체로 사용" : ""), hit.piece);
    });
    result.replaced.forEach(function (row) {
      var pending = row.imageState && row.imageState !== "ready";
      append(row, "replaced", (row.result === "none" ? "그리지 못함" : pending ? "대체 시도" : "대체") + " · " +
        (Model.DIAGNOSTICS[row.reason || row.diagnostic] || (pending ? "다른 원천을 요청함" : "다른 원천을 사용함")));
    });
    result.related.forEach(function (row) { append(row, "related", "연관만 있음 · " + Model.lineageOf(row.display).text); });
    result.unknown.forEach(function (row) { append(row, "unknown", "미확인 · " + (row.unknown || "일부 조각의 기록이 없음")); });
    if (list.childElementCount) { panel.appendChild(list); }
  }

  /* 사용처와 별개로 원천별 빈칸 하나만 더한 경우를 비교한다. 펼친 순간의 문장만 보고, 그림이나 문장이
   * 바뀌면 옛 예측을 버린다. 원형 조립의 전체 범위는 문장·그림 세트와 무관해 처음 요청할 때만 센다. */
  var originRange = null;

  function appendSuggestions(parent, data) {
    if (!data.design || !data.preview.records.some(function (row) { return row.requestedSet; })) { return; }
    var details = element("details", "studio-usage-suggestions");
    details.dataset.usageSuggestions = "";
    var summary = element("summary", "", "이 문장에 더 그릴 칸 찾기");
    details.appendChild(summary);
    details.addEventListener("toggle", function () {
      if (!details.open || !details.isConnected || details.childElementCount > 1) { return; }
      var result = Model.suggestCells(data);
      var sets = Array.from(new Set(data.preview.records.map(function (row) { return row.requestedSet; }).filter(Boolean)));
      var label = function (c) { return c.jamo + (sets.length > 1 ? " · 그림 세트 " + (sets.indexOf(c.set) + 1) : ""); };
      if (result.candidates.length) {
        details.appendChild(element("p", "", "한 칸씩 채웠다고 가정한 예상입니다. 고른 자리부터 대체가 줄어드는 순서로 봅니다."));
        if (!originRange) { originRange = Model.originCoverage(FontKku); }
        var list = element("ol", "studio-usage-list");
        list.tabIndex = 0;
        list.setAttribute("aria-label", "더 그릴 칸과 예상 효과");
        result.candidates.forEach(function (c) {
          var item = element("li");
          setData(item, { usageCandidate: c.jamo, usageCandidateSet: c.set, usageSlots: c.slots, usageRelieved: c.replaced,
            usageSyllables: c.syllables.length, usageUncovered: c.uncovered, usageRoles: c.roles, usageLayouts: c.layouts });
          item.appendChild(element("strong", "", label(c) + (c.selected ? " · 고른 자리" : "")));
          item.appendChild(element("span", "", "이 문장 " + c.slots + "자리 · 대체 해소 " + c.replaced + "자리"));
          var examples = c.syllables.slice(0, 6).join("·") + (c.syllables.length > 6 ? " 등" : "");
          item.appendChild(element("span", "", examples + " " + c.syllables.length + "종 중 이 세트의 그림이 없던 글자 " +
            c.uncovered + "종"));
          var roles = c.roles.map(function (role) { return Util.ROLE_LABELS[role]; }).join("·");
          item.appendChild(element("span", "", roles + (c.layouts.length ? " · 짜임 " + c.layouts.length + "종" : "")));
          item.appendChild(element("small", "", "원형으로 조립할 때 현대 한글 " + originRange.total.toLocaleString("ko-KR") +
            "자 중 " + (originRange.requests.get(c.jamo) || 0).toLocaleString("ko-KR") + "자에서 요청 가능"));
          precise(item, c.set);
          list.appendChild(item);
        });
        details.appendChild(list);
      } else {
        details.appendChild(element("p", "", "지금 문장에서 더 그릴 만한 빈칸이 없습니다."));
      }
      var skipped = new Map();
      result.skipped.forEach(function (entry) {
        if (!skipped.has(entry.reason)) { skipped.set(entry.reason, []); }
        skipped.get(entry.reason).push(label(entry));
      });
      skipped.forEach(function (keys, reason) {
        details.appendChild(element("small", "", reason + " · " + keys.join(", ")));
      });
    });
    parent.appendChild(details);
  }

  function showUsage(parent, node, restore) {
    var data = readPreview(node);
    var slot = data.preview.slots[data.nodes.indexOf(node)];
    parent.textContent = "";
    if (!slot) { return; }
    showRoots(parent, slot);
    var choices = new Map();
    slot.records.forEach(function (row) {
      row.cells.forEach(function (piece) { choices.set(piece.cell.id, piece.cell); });
    });
    slot.records.forEach(function (row) {
      if (row.role === "head" || (!row.replaced && !row.unknown && !row.strokes)) { return; }
      var id = JSON.stringify([row.requested, row.jamo]);
      choices.set(id, { jamo: row.jamo, set: row.requestedSet, requested: row.requested,
        primitive: Boolean(row.strokes && !row.unknown && !row.replaced && row.kind === "primitive") });
    });
    var jamo = new Set(Array.from(choices.values(), function (cell) { return cell.jamo; }));
    data.preview.cells.forEach(function (cell) {
      if (cell.kind !== "generator" && jamo.has(cell.jamo)) { choices.set(cell.id, cell); }
    });
    if (!choices.size) { appendSuggestions(parent, data); return; }
    var output = element("div", "studio-usage-result");
    var label = element("label", "studio-usage-label", "사용처 찾기");
    var select = element("select", "studio-usage-select");
    select.dataset.usageControl = "cell";
    var sets = new Map();
    choices.forEach(function (cell, id) {
      var name = cell.id ? displayCell(cell) : cell.jamo + " 요청";
      var set = cell.set || cell.requested;
      if (!sets.has(set)) { sets.set(set, sets.size + 1); }
      var option = element("option", "", name + (choices.size > 1 ? " · 원천 " + sets.get(set) : ""));
      option.value = id;
      select.appendChild(option);
    });
    var signature = JSON.stringify([slot.node.glyph, slot.node.syllable, slot.node.roleAttr]);
    if (signature === pickedSlot && choices.has(pickedCell)) { select.value = pickedCell; }
    function choose() {
      pickedSlot = signature;
      var target = choices.get(select.value);
      // 기다리는 동안 하나뿐인 '요청'을 고정하면 뒤늦게 확인된 대체 그림을 볼 수 없다.
      pickedCell = choices.size === 1 && slot.records.some(function (row) { return row.imageState === "loading"; })
        ? "" : select.value;
      renderMatches(output, data, target);
    }
    select.addEventListener("change", choose);
    if (choices.size > 1) {
      label.appendChild(select);
      parent.appendChild(label);
    }
    parent.appendChild(output);
    choose();
    appendSuggestions(parent, data);
    if (restore === "cell") { select.focus({ preventScroll: true }); }
  }

  function appendUsage(root, node, restore) {
    var button = element("button", "studio-usage-toggle", "원리와 사용처");
    button.type = "button";
    button.dataset.usageControl = "toggle";
    button.setAttribute("aria-controls", "studio-usage");
    var area = element("div", "studio-usage");
    area.id = "studio-usage";
    function expand(on) {
      clearMark();
      usageOpen = on;
      button.setAttribute("aria-expanded", String(on));
      area.hidden = !on;
      if (on) { showUsage(area, node, restore); }
      else { area.textContent = ""; imageChecks.clear(); }
    }
    button.addEventListener("click", function () { expand(!usageOpen); });
    area.addEventListener("keydown", function (event) {
      if (event.key === "Escape") {
        event.stopPropagation();
        expand(false);
        button.focus();
      }
    });
    root.appendChild(button);
    root.appendChild(area);
    expand(usageOpen);
    if (restore === "toggle") { button.focus({ preventScroll: true }); }
  }

  /* 쉬운 모드의 '어디서' — 소스 id·세트 이름 없이(S3 화면 말: 개발 식별자 0) */
  var EASY_KIND = {
    direct: "원본 그대로", composed: "조각을 조합함", strokes: "획(원소)", primitive: "기본 획으로 대체",
    pending: "그림 세트 받는 중", degraded: "다른 원천으로 대체", error: "그리지 못함", none: "그리지 않음"
  };
  var EASY_ORIGIN = {
    "svg-authored": "작업실에서 그린 그림", "svg-detached": "떼어 낸 독립 그림", "svg-builtin": "기본 제공 그림 세트",
    "svg-set": "등록된 그림 세트", primitive: "선·점·원", "sprite-cell": "자소판 칸", "sprite-borrow": "자소판 칸",
    generator: "동적 생성기", "device-glyph": "기기 글꼴 낱자",
    "font-css": "글꼴 CSS", "font-unverified": "기기·웹 글꼴", "font-fallback-suspected": "기기·웹 글꼴(⚠ 대체 글꼴일 수 있음)",
    none: "그린 것 없음"
  };

  function easyOrigin(origin) {
    var text = origin && EASY_ORIGIN[origin.code];
    if (text && origin.glyphs && origin.glyphs.length) {
      text += " · " + origin.glyphs.map(function (glyph) { return glyph.jamo + " → " + glyph.text; }).join(" · ");
    }
    return text || "출처를 알 수 없음";
  }

  function clear() {
    clearMark();
    imageChecks.clear();
    if (panel) {
      panel.textContent = "";
      panel.dataset.provenanceState = "empty";
    }
  }

  function render(node, trace) {
    if (!node || !node.isConnected) {
      clear();
      return null;
    }
    var answers = Model.answer(inputs(node, trace === undefined ? FontKku.traceOf(host) : trace));
    draw(node, answers);
    return answers;
  }

  /* 고른 자모로 다시(기본 출처 한 줄도) — 런타임이 스스로 다시 그린 뒤에는 Studio가 select를 다시 알리지 않는다 */
  function refresh() {
    waiting = false;
    timer = null;
    if (life) {
      life.work();
    }
    var node = Studio.selected();
    if (!node) {
      clear();
      return null;
    }
    var trace = FontKku.traceOf(host);
    base(node, trace);
    return render(node, trace);
  }

  function refreshSoon() {
    if (!waiting && panel && life) {
      waiting = true;
      timer = setTimeout(refresh, 0);
    }
  }

  /* 미리보기의 모든 노드에서 되짚은 이긴 규칙이 기록과 같은가 — 다르면 [{ jamo, pos, path, traced, explained }] */
  function check() {
    var trace = FontKku.traceOf(host);
    var drawnName = trace && trace.design;
    var current = drawnName && drawnName === design.name() ? design.json() : null;
    if (!current) {
      return [];
    }
    var out = [];
    Array.prototype.forEach.call(host.querySelectorAll(DRAWN), function (node) {
      var match = traceFor(node, trace);
      if (match) {
        Model.mismatches(nodeInfo(node), match.requests, current).forEach(function (miss) {
          miss.pos = node.getAttribute("data-fy-pos");
          miss.node = jamoOf(node);
          out.push(miss);
        });
      }
    });
    return out;
  }

  var base = design.renderTrace;
  design.renderTrace = function (node, trace) {
    base(node, trace);
    if (life) {
      render(node, trace);
    }
  };
  design.addBusy(function () { return waiting; });

  Studio.provenance = {
    /* 고른 자모의 다섯 답 { kind, origin, rule, follow, capability, requests } — 고른 것이 없으면 null */
    answers: function () {
      var node = Studio.selected();
      return node ? Model.answer(inputs(node, FontKku.traceOf(host))) : null;
    },
    refresh: refresh,
    check: check,
    /* 다섯 답 펼치기·접기 — 돌려준 값은 펼쳤는지 */
    open: function (value) {
      writeOpen(value !== false);
      var fold = panel && panel.querySelector("[data-provenance-fold]");
      if (fold) {
        fold.open = opened;
      }
      return opened;
    }
  };

  /* 처음 쓸 때 실린다(font-studio-lazy.js — 자모를 고르면). 칸을 붙이면 지금 페이지에서 깨어 고른 자모의 출처를 그린다 */
  mount();
})();
