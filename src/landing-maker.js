/* 소개의 '8칸 만들기' — 글꼴 바(세트 탭)와 무대(8칸·큰 문장), 그 세트를 따라 그리는 증명(자모 지도·칸마다 글자 수·11,172자)과
 * '5 · 내 페이지에' 코드. [data-maker]는 main 전체라 글꼴 바가 페이지를 따라다닌다.
 *
 * 세트는 src/landing-ai-sets.js가 AI 답 HTML 그대로 등록한 칸 계약 그림 세트(frame: "box")다. 글꼴 바에서 세트를 고르거나
 * 칸을 직접 그으면(직접 그리기 = 고른 세트를 복사한 'landing-draw' 세트를 registerJamo로 다시 등록) [data-follow-set]
 * 바탕 요소(페이지 제목·구획 제목·견본)가 모두 그 세트로 다시 그려진다. 다른 구획은 window.FontKkuLanding.on으로 따라온다
 * (src/landing-sections.js).
 *
 * 그린 칸은 이 브라우저(localStorage 'font-kku:landing-draft')에 남아 다시 와서 '✎ 이어 그리기'로 연다. 작업실로 넘길 때는
 * 'font-kku:studio-handoff'에 칸을 남기고 font-studio.html#draw로 간다 — 작업실이 한 번 읽고 지운다(font-studio-draw.js).
 * 저장소가 막힌 브라우저(사생활 보호 창 등)에서는 남기지 않을 뿐 데모는 그대로 돈다.
 *
 * 숫자는 모두 이 브라우저가 센 값이다:
 * - 칸 하나가 들어가는 글자 수 — 자모마다 FontKku.planJamo로 조립 계획을 세워, 그 칸의 그림(drawing)이나 그 칸이 대신 긋는
 *   획(alias)이 든 자모를 고르고 11,172자(초성 19 × 중성 21 × 받침 28)에서 센다.
 * - 11,172자 모두 그려 보기 — 가부터 힣까지 588자씩 실제로 그려 FontKku.traceOf로 자모 노드마다 출처를 본다.
 * 움직임 줄이기를 켜면 처음의 획순 그리기와 조립 움직임을 건너뛴다. */
(function () {
  "use strict";

  var FK = window.FontKku;
  var S = window.FontKkuLandingSets;
  var site = window.FontKkuSite;
  var maker = document.querySelector("[data-maker]");
  if (!FK || !S || !maker || typeof FK.registerJamo !== "function") return;

  var ORDER = ["ㄱ", "ㄴ", "ㅁ", "ㅅ", "ㅇ", "ㆍ", "ㅡ", "ㅣ"];
  var VOWEL_CELLS = { "ㆍ": true, "ㅡ": true, "ㅣ": true };
  var CHO = "ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ".split("");
  var JUNG = "ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ".split("");
  var JONG = [""].concat("ㄱㄲㄳㄴㄵㄶㄷㄹㄺㄻㄼㄽㄾㄿㅀㅁㅂㅄㅅㅆㅇㅈㅊㅋㅌㅍㅎ".split(""));
  var BAR_VOWELS = "ㅗㅛㅜㅠㅡ";
  var DRAW_SET = "landing-draw";
  var FLAT_SET = "landing-file-flat";
  var DRAFT_KEY = "font-kku:landing-draft";
  var DEFAULT_TEXT = "다람쥐 헌 쳇바퀴에 타고파";
  var SVG_NS = "http://www.w3.org/2000/svg";
  var reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function $(selector, scope) { return (scope || document).querySelector(selector); }
  function $$(selector, scope) { return Array.prototype.slice.call((scope || document).querySelectorAll(selector)); }
  function num(n) { return Number(n).toLocaleString("ko-KR"); }
  function particle(jamo) { return VOWEL_CELLS[jamo] ? "를" : "을"; }
  function clone(value) { return JSON.parse(JSON.stringify(value)); }
  function escapeHtml(text) {
    return String(text).replace(/[&<>"]/g, function (ch) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;" }[ch]; });
  }

  // ── 세트 ───────────────────────────────────────────────────
  var answers = {};
  S.sets.forEach(function (set) { answers[set.id] = S.register(set.id); });

  var state = {
    source: S.sets[0].id,      // 고른 AI 세트(직접 그리기는 이 세트를 복사해 시작한다)
    mode: "set",               // set | draw
    width: answers[S.sets[0].id].width || "0.13em",
    cap: "round",
    vary: false,
    draw: null,                // 직접 그리기 칸: { ㄱ: { box, shapes, touched } }
    selected: null,            // 그리는 칸
    edited: []                 // 직접 고친 칸
  };

  function currentSet() { return state.mode === "draw" ? DRAW_SET : state.source; }

  function currentCells() {
    if (state.mode === "draw") {
      var out = {};
      ORDER.forEach(function (key) {
        var cell = state.draw[key];
        if (cell && cell.shapes.length) out[key] = { box: cell.box.slice(), shapes: cell.shapes.slice() };
      });
      return out;
    }
    return answers[state.source].cells;
  }

  function registerOptions() {
    return state.cap === "butt" ? { frame: "box", cap: "butt", join: "miter" } : { frame: "box", cap: "round", join: "round" };
  }

  function registerDraw() {
    var cells = currentCells();
    if (!Object.keys(cells).length) return false;
    FK.registerJamo(DRAW_SET, cells, { frame: "box", cap: "round", join: "round" });
    depCache[DRAW_SET] = null;
    return true;
  }

  // ── 칸이 들어가는 글자 수(조립 계획으로 센다) ─────────────────
  var depCache = {};
  function cellsOf(jamo, setName, role, context) {
    var plan = FK.planJamo(jamo, { set: setName, role: role, context: context });
    var used = {};
    plan.items.forEach(function (item) {
      if (item.drawing) used[item.drawing] = (used[item.drawing] || 0) + 1;
      if (item.alias) used[item.alias] = (used[item.alias] || 0) + 1;
    });
    return used;
  }

  /* 자모마다 쓰는 칸 — 초성은 문맥(세로 모음 옆 cho, 가로 모음 위 bar)마다 */
  function deps(setName) {
    if (depCache[setName]) return depCache[setName];
    var d = {
      cho: CHO.map(function (j) { return { cho: cellsOf(j, setName, "initial", "cho"), bar: cellsOf(j, setName, "initial", "bar") }; }),
      jung: JUNG.map(function (j) { return cellsOf(j, setName, "medial"); }),
      jong: JONG.map(function (j) { return j ? cellsOf(j, setName, "final", "jong") : {}; })
    };
    depCache[setName] = d;
    return d;
  }

  function syllableUses(d, l, v, t, key) {
    var cho = BAR_VOWELS.indexOf(JUNG[v]) >= 0 ? d.cho[l].bar : d.cho[l].cho;
    return Boolean(cho[key] || d.jung[v][key] || d.jong[t][key]);
  }

  var countCache = {};
  function affected(setName, key) {
    var cacheKey = setName + "|" + key;
    if (setName !== DRAW_SET && countCache[cacheKey]) return countCache[cacheKey];
    var d = deps(setName);
    var n = 0;
    for (var l = 0; l < 19; l += 1) {
      for (var v = 0; v < 21; v += 1) {
        for (var t = 0; t < 28; t += 1) {
          if (syllableUses(d, l, v, t, key)) n += 1;
        }
      }
    }
    if (setName !== DRAW_SET) countCache[cacheKey] = n;
    return n;
  }

  function textAffected(setName, key, text) {
    var d = deps(setName);
    var n = 0;
    Array.from(text).forEach(function (ch) {
      var code = ch.charCodeAt(0) - 0xac00;
      if (code < 0 || code > 11171) return;
      if (syllableUses(d, Math.floor(code / 588), Math.floor(code / 28) % 21, code % 28, key)) n += 1;
    });
    return n;
  }

  function hangulCount(text) {
    return Array.from(text).filter(function (ch) { return ch >= "가" && ch <= "힣"; }).length;
  }

  var shapeNode = S.shapeNode;
  function cellSvg(cell) { return S.cellSvg(cell, state.width); }

  var cellsMount = $("[data-maker-cells]", maker);
  /* 칸 단추를 새로 만든다 — 그 안에 있던 키보드 포커스는 같은 칸의 새 단추로 옮긴다(body로 떨어지지 않게) */
  function renderCells() {
    var cells = state.mode === "draw" ? state.draw : answers[state.source].cells;
    var active = document.activeElement;
    var keep = active && cellsMount.contains(active) ? active.getAttribute("data-maker-cell") : null;
    cellsMount.innerHTML = "";
    ORDER.forEach(function (key) {
      var cell = cells[key];
      var li = document.createElement("li");
      var button = document.createElement("button");
      button.type = "button";
      button.className = "k-maker-cell";
      button.setAttribute("data-maker-cell", key);
      button.setAttribute("aria-pressed", String(state.mode === "draw" && state.selected === key));
      button.setAttribute("aria-label", key + " 칸 — 눌러서 직접 그리기");
      var empty = !cell || !cell.shapes || !cell.shapes.length;
      button.setAttribute("data-empty", String(empty));
      button.appendChild(cellSvg(empty ? null : cell));
      var label = document.createElement("b");
      label.textContent = key;
      button.appendChild(label);
      li.appendChild(button);
      cellsMount.appendChild(li);
      if (keep === key) button.focus({ preventScroll: true });
    });
  }

  // ── 칸에 커서를 올리면: 그 칸으로 짓는 자모와 그 칸이 든 글자 수 ─────────
  /* "8칸으로 어떻게 11,172자가 나오나"의 답을 증명 보기(자모 지도)를 펼치기 전에 칸 위에서 보인다. 짓는 자모는 조립 계획(deps)에서
   * 그 칸을 쓰는 초성·중성이고, 글자 수는 칸마다 글자 수(affected)와 같은 셈이다. 그리기 모드에서 칸을 아직 하나도 긋지 않았으면
   * 세트가 비어 셀 수 없다 — 안내만 둔다 */
  var deriveOut = $("[data-maker-derive]", maker);
  var DERIVE_DEFAULT = deriveOut ? deriveOut.textContent : "";
  function derivedJamo(setName, key) {
    var d = deps(setName);
    var out = [];
    CHO.forEach(function (j, i) { if (j !== key && (d.cho[i].cho[key] || d.cho[i].bar[key])) out.push(j); });
    JUNG.forEach(function (j, i) { if (j !== key && d.jung[i][key]) out.push(j); });
    return out;
  }
  function showDerive(key) {
    if (!deriveOut) return;
    // 그리는 동안 선택한 칸의 설명을 유지한다. 누르던 단추나 획 아래에서 줄 수가 바뀌지 않게 한다.
    if (!key) key = state.selected;
    if (!key || (state.mode === "draw" && !Object.keys(currentCells()).length)) {
      deriveOut.textContent = DERIVE_DEFAULT;
      return;
    }
    var setName = currentSet();
    var list = derivedJamo(setName, key);
    var label = key === "ㆍ" ? "짧은 획" : key;
    deriveOut.innerHTML = "<strong>" + label + " 칸</strong>" +
      (list.length ? "으로 짓는 자모 " + list.map(function (j) { return "<b>" + j + "</b>"; }).join(" ") : "은 그대로 쓰입니다") +
      " · 이 칸이 든 글자 <strong>" + num(affected(setName, key)) + "</strong>자 — 누르면 이 칸을 고칩니다";
  }
  if (deriveOut) {
    cellsMount.addEventListener("pointerover", function (event) {
      var cell = event.target.closest("[data-maker-cell]");
      if (cell) showDerive(cell.getAttribute("data-maker-cell"));
    });
    cellsMount.addEventListener("pointerleave", function () { showDerive(null); });
    cellsMount.addEventListener("focusin", function (event) {
      var cell = event.target.closest("[data-maker-cell]");
      if (cell) showDerive(cell.getAttribute("data-maker-cell"));
    });
    cellsMount.addEventListener("focusout", function (event) {
      if (!cellsMount.contains(event.relatedTarget)) showDerive(null);
    });
  }

  // ── 따라 그리는 바탕 요소 ─────────────────────────────────────
  var host = $("[data-maker-host]", maker);

  function followers() { return $$("[data-follow-set]"); }

  /* 바탕 요소(<font-kku>)는 jamo-set, 꾸미개(.font-kku)는 data-jamo-set을 읽는다 */
  function setAttrOf(node) { return node.localName === "font-kku" ? "jamo-set" : "data-jamo-set"; }

  /* 페이지 제목은 굵기를 따라가되 0.14em에서 멈춘다 — 그보다 굵으면 짧은 획이 묻혀 '다'가 '디'처럼 읽힌다 */
  var TITLE_MAX_WIDTH = 0.14;
  function widthFor(node) {
    return node.closest("#hero-title") ? Math.min(parseFloat(state.width), TITLE_MAX_WIDTH) + "em" : state.width;
  }

  function applyToHosts() {
    var setName = currentSet();
    var hasCells = state.mode !== "draw" || Object.keys(currentCells()).length > 0;
    followers().forEach(function (node) {
      var attr = setAttrOf(node);
      node.style.setProperty("--fy-element-width", widthFor(node));
      if (hasCells) {
        if (node.getAttribute(attr) !== setName) node.setAttribute(attr, setName);
        else FK.refresh(node);
      } else if (node.hasAttribute(attr)) {
        node.removeAttribute(attr);
      }
    });
  }

  /* 변주: 자모마다 기울기·자리(이 페이지의 .k-hand)와 농담 */
  function applyHeroOptions() {
    $$("[data-maker-host], [data-web-host]", maker).forEach(function (node) {
      ["k-hand", "kku-vary-ink"].forEach(function (cls) { node.classList.toggle(cls, state.vary); });
      if (!node.classList.length) node.removeAttribute("class");
      if (state.vary) {
        node.setAttribute("seed", "auto");
        node.setAttribute("jamo-seeds", "");
      } else {
        node.removeAttribute("seed");
        node.removeAttribute("jamo-seeds");
      }
    });
    maker.setAttribute("data-cap", state.cap);
  }

  // ── 셈 줄과 기록 줄 ───────────────────────────────────────────
  var countOut = $("[data-maker-count]", maker);
  var metaOut = $("[data-maker-meta]", maker);
  var keepRow = $("[data-maker-keep]", maker);
  var lastEdit = null;

  function drawnCount() {
    return Object.keys(currentCells()).length;
  }

  function renderCount() {
    var text = host.dataset.source || host.textContent || "";
    var base = "그린 칸 <strong>" + drawnCount() + "</strong> · 이 문장 <strong>" + num(hangulCount(text)) + "</strong>자 · 쓸 수 있는 글자 <strong>11,172</strong>자 모두";
    if (lastEdit) {
      countOut.innerHTML = lastEdit.key + particle(lastEdit.key) + " 고쳐 <strong>" + num(lastEdit.total) + "</strong>자가 바뀌었습니다 · 이 문장에서는 <strong>" +
        num(textAffected(currentSet(), lastEdit.key, text)) + "</strong>자 · " + base;
    } else {
      countOut.innerHTML = base;
    }
  }

  function renderMeta() {
    var set = S.byId(state.source);
    keepRow.hidden = state.mode !== "draw";
    if (state.mode === "draw") {
      if (!drawnCount()) {
        metaOut.textContent = "그린 칸이 없어 기본 획을 보여 드려요. 한 칸 이상 그리면 코드와 HTML을 받거나 작업실로 가져갈 수 있어요.";
        return;
      }
      metaOut.innerHTML = "직접 그리기 — " + escapeHtml(tabLabel(state.source)) + "에서 시작했습니다" +
        (state.edited.length ? ". 고친 칸: " + escapeHtml(state.edited.join(" ")) : ". 칸을 누르고 그어 보세요") +
        ". 아래 <a href=\"#web\">내 페이지에 쓰기</a> 코드에도 그대로 들어갑니다.";
    } else {
      /* 받은 모델·날짜는 답 원문(#ai-answers)을 펼친 곳에만 적는다 */
      var from = (set.attempt === "1번째 답" ? "첫 답" : set.attempt) + (set.edited ? " · 고침" : " · 고치지 않음");
      metaOut.innerHTML = "AI 답 그대로 — 느낌 '" + escapeHtml(set.feel) + "' · " + escapeHtml(from) + " · <a href=\"#ai-answers\">프롬프트와 답 원문</a>";
    }
  }

  function tabLabel(id) {
    var tab = $('[data-maker-set="' + id + '"]', maker);
    if (tab) return tab.textContent.trim();
    var set = S.byId(id);
    return set ? "AI 답(" + set.feel + ")" : id;
  }

  // ── 고르기 ──────────────────────────────────────────────────
  var tabs = $$("[data-maker-set]", maker);
  var drawTab = $('[data-maker-set="draw"]', maker);
  var pad = $("[data-maker-pad]", maker);

  // AI의 원문 목록에는 상단 세 버튼 밖의 필체도 있다. 고른 답 하나만 탭에 더한다.
  var extraTab;
  function selectTab(id) {
    var extra = { "claude-marker-2": "마커 2", "claude-brush-1": "붓펜", "claude-balloon-1": "풍선 1" };
    if (extraTab && extraTab.dataset.makerSet !== id) {
      extraTab.remove();
      tabs.splice(tabs.indexOf(extraTab), 1);
      extraTab = null;
    }
    if (!tabs.some(function (tab) { return tab.dataset.makerSet === id; })) {
      extraTab = document.createElement("button");
      extraTab.type = "button";
      extraTab.setAttribute("role", "tab");
      extraTab.dataset.makerSet = id;
      extraTab.dataset.makerExtra = "";
      extraTab.textContent = extra[id] || ("AI " + (S.sets.indexOf(S.byId(id)) + 1));
      drawTab.before(extraTab);
      tabs.splice(tabs.indexOf(drawTab), 0, extraTab);
    }
    tabs.forEach(function (tab) {
      var on = tab.getAttribute("data-maker-set") === id;
      tab.setAttribute("aria-selected", String(on));
      tab.tabIndex = on ? 0 : -1;
    });
  }

  // 저장이 실패해도 이 문서 안에서 AI 견본과 내 글씨를 오갈 수 있게 한다.
  var pendingDraft = null;
  var savedDraft = null;
  var draftStatus = $("[data-draft-status]", maker);
  var forget = $("[data-maker-forget]", maker);
  function readDraft() {
    if (pendingDraft) return pendingDraft;
    try {
      savedDraft = window.localStorage.getItem(DRAFT_KEY);
      var draft = savedDraft && JSON.parse(savedDraft);
      return validDraft(draft) ? draft : null;
    } catch (error) {
      return null;
    }
  }
  function writeDraft(draft) {
    try {
      // 다른 탭에서 먼저 저장한 그림을 예전 탭의 획이나 지우기로 덮지 않는다.
      if (window.localStorage.getItem(DRAFT_KEY) !== savedDraft) return false;
      var next = draft && JSON.stringify(draft);
      if (next) window.localStorage.setItem(DRAFT_KEY, next);
      else window.localStorage.removeItem(DRAFT_KEY);
      savedDraft = next;
      return true;
    } catch (error) {
      return false;
    }
  }
  function showDraftStatus(draft) {
    forget.hidden = !draft;
    draftStatus.toggleAttribute("data-unsaved", !!pendingDraft);
    var message = pendingDraft ? "이 화면에서만 유지돼요." + (drawnCount() ? " 떠나기 전에 내 글꼴 HTML을 받아 두세요." : "") :
      draft ? "이 브라우저에 저장했어요. 다음에는 ‘이어 그리기’로 여세요." :
        "브라우저가 저장을 허용하면 그린 칸을 여기에 남겨 둬요.";
    if (draftStatus.textContent !== message) draftStatus.textContent = message;
  }

  function syncDrawTab() {
    drawTab.textContent = state.mode !== "draw" && readDraft() ? "✎ 이어 그리기" : "✎ 직접 그리기";
  }

  function chooseSet(id) {
    cancelStroke();
    state.mode = "set";
    state.source = id;
    state.width = answers[id].width || state.width;
    state.selected = null;
    lastEdit = null;
    pad.hidden = true;
    showDerive(null);
    widthInput.value = String(parseFloat(state.width));
    selectTab(id);
    syncDrawTab();
    renderCells();
    applyToHosts();
    renderCount();
    renderMeta();
    emit();
  }

  function validDraft(draft) {
    if (!draft || draft.v !== 1 || !draft.cells || typeof draft.cells !== "object" || !S.byId(draft.from)) return false;
    if (ORDER.some(function (key) { return draft.cells[key] && Array.isArray(draft.cells[key].shapes); })) return true;
    // 사용자가 여덟 칸을 하나씩 모두 비우면 그림은 없어도 고친 칸의 기록이 남는다.
    return !Object.keys(draft.cells).length && Array.isArray(draft.edited) && ORDER.every(function (key) {
      return draft.edited.includes(key);
    });
  }

  function enterDraw(key) {
    if (state.mode !== "draw") {
      var draft = readDraft();
      state.mode = "draw";
      state.draw = {};
      if (draft) {
        /* 지난번에 그리던 칸 — 이 브라우저에 남겨 둔 것 */
        state.source = draft.from;
        /* 굵기 막대의 끝(0.15em — 풍선 둘째 답의 굵기, 그보다 굵으면 짧은 획이 묻힌다. 예전에는 0.2em까지)을 넘는 값은 끝으로 */
        state.width = /^0?\.\d+em$/.test(draft.width) ? Math.min(parseFloat(draft.width), Number(widthInput.max)) + "em" : state.width;
        if (draft.cap === "round" || draft.cap === "butt") selectCap(draft.cap);
        state.edited = Array.isArray(draft.edited) ? draft.edited.filter(function (k) { return ORDER.indexOf(k) >= 0; }) : [];
        ORDER.forEach(function (k) {
          var cell = draft.cells[k];
          var ok = cell && Array.isArray(cell.shapes) && Array.isArray(cell.box) && cell.box.length === 4;
          state.draw[k] = ok ? { box: cell.box.slice(), shapes: clone(cell.shapes), touched: state.edited.indexOf(k) >= 0 } : { box: [0, 0, 100, 100], shapes: [], touched: true };
        });
        widthInput.value = String(parseFloat(state.width));
      } else {
        state.edited = [];
        var cells = answers[state.source].cells;
        ORDER.forEach(function (k) {
          var cell = cells[k];
          state.draw[k] = cell ? { box: (cell.box || [0, 0, 100, 100]).slice(), shapes: clone(cell.shapes), touched: false } : { box: [0, 0, 100, 100], shapes: [], touched: false };
        });
      }
      registerDraw();
      applyToHosts();
      showDraftStatus(draft);
    }
    selectTab("draw");
    syncDrawTab();
    openPad(key || state.selected || "ㄱ");
    renderCount();
    renderMeta();
    emit();
  }

  function saveDraft() {
    if (state.mode !== "draw") return;
    var draft = { v: 1, from: state.source, width: state.width, cap: state.cap, edited: state.edited.slice(), cells: currentCells(), at: Date.now() };
    pendingDraft = writeDraft(draft) ? null : draft;
    showDraftStatus(draft);
  }

  // ── 직접 그리기 ─────────────────────────────────────────────
  var canvas = $("[data-maker-canvas]", maker);
  var padTitle = $("[data-maker-pad-title]", maker);
  var ghost = null;
  var inkLayer = null;
  var stroke = null;

  function openPad(key) {
    cancelStroke();
    state.selected = key;
    pad.hidden = false;
    showDerive(key);
    var form = window.HandwritingPrinciples?.lookup(key);
    padTitle.textContent = (form ? form.name + " " : "") + key + " 칸";
    window.HandwritingPrinciples?.show($("#maker-lesson", maker), key);
    renderCells();
    renderPad();
    revealPad();
  }

  /* 좁은 화면에서는 그리기 칸(위)과 문장(아래)이 세로로 놓인다. 둘이 한 화면에 들어가면 둘 다 보이게 옮겨, 한 획을 그을
   * 때마다 문장이 바뀌는 것을 보며 그린다. 안 들어가면 그리기 칸만 다 보이게 */
  /* 화면 위에 붙어 있는 것(머리말·글꼴 바)의 아래 끝 — 그 아래가 보이는 자리다 */
  function stuckBottom() {
    var bottom = 0;
    [".k-header", ".k-fontbar"].forEach(function (selector) {
      var node = $(selector);
      if (node && getComputedStyle(node).position !== "static") bottom = Math.max(bottom, node.getBoundingClientRect().bottom);
    });
    return bottom;
  }

  function revealPad() {
    var top = stuckBottom();
    var room = window.innerHeight - top;
    var cv = canvas.getBoundingClientRect();
    var stage = $("[data-maker-stage]", maker).getBoundingClientRect();
    var margin = 8;
    var by = 0;
    var cellsTop = cellsMount.getBoundingClientRect().top;
    var padBottom = pad.getBoundingClientRect().bottom;
    if (padBottom - cellsTop <= room - margin * 2 &&
        (cellsTop < top || padBottom > window.innerHeight - margin)) {
      jumpTo(window.scrollY + cellsTop - top - margin);
      return;
    }
    // 아래 장의 고정 탭에서 열면 그릴 칸도 선택할 수 있어야 한다.
    if (cellsTop < top && cv.bottom - cellsTop <= room - margin * 2) {
      jumpTo(window.scrollY + cellsTop - top - margin);
      return;
    }
    if (stage.bottom - cv.top <= room - margin * 2) {
      if (stage.bottom > window.innerHeight - margin) by = stage.bottom - window.innerHeight + margin;
      else if (cv.top < top + margin) by = cv.top - top - margin;
    } else if (cv.bottom > window.innerHeight - margin) {
      by = Math.min(cv.bottom - window.innerHeight + margin, cv.top - top - margin);
    } else if (cv.top < top + margin) {
      by = cv.top - top - margin;
    }
    /* 무대를 다 보이려고 내려도 8칸 줄이 붙은 머리말·글꼴 바 밑으로 들어가지는 않게 — 어느 칸을 고치는지 보여야 한다 */
    if (by > 0) by = Math.min(by, Math.max(0, cellsTop - top - margin));
    /* 바로 옮긴다 — 부드럽게 옮기면 옮기는 사이에 그은 획이 엇나간다. site.css의 html { scroll-behavior: smooth }를
     * 따르지 않게 instant를 밝힌다(모르는 브라우저는 그냥 옮긴다) */
    if (Math.abs(by) > 1) jumpTo(window.scrollY + by);
  }

  function jumpTo(top) {
    try {
      window.scrollTo({ top: top, behavior: "instant" });
    } catch (error) {
      window.scrollTo(0, top);
    }
  }

  function renderPad() {
    canvas.innerHTML = "";
    var cell = state.draw[state.selected];
    ghost = document.createElementNS(SVG_NS, "g");
    ghost.setAttribute("data-ghost", "");
    inkLayer = document.createElementNS(SVG_NS, "g");
    if (cell && !cell.touched) {
      cell.shapes.forEach(function (shape) { ghost.appendChild(shapeNode(shape)); });
    } else if (cell) {
      cell.shapes.forEach(function (shape) { inkLayer.appendChild(shapeNode(shape)); });
    }
    canvas.appendChild(ghost);
    canvas.appendChild(inkLayer);
  }

  function point(event) {
    var rect = canvas.getBoundingClientRect();
    return [
      Math.max(0, Math.min(100, (event.clientX - rect.left) / rect.width * 100)),
      Math.max(0, Math.min(100, (event.clientY - rect.top) / rect.height * 100))
    ];
  }

  /* 점 목록을 줄인다(Ramer–Douglas–Peucker). 처음과 끝이 거의 같은 닫힌 획(ㅇ을 한 번에 돌려 그은 것)은 잴 선이 없으므로
   * 처음 점에서 떨어진 거리로 잰다 — 선까지의 거리로 재면 모든 점이 0이 되어 획이 점 하나로 줄었다 */
  function simplify(points, epsilon) {
    if (points.length < 3) return points;
    var first = points[0];
    var last = points[points.length - 1];
    var dx = last[0] - first[0];
    var dy = last[1] - first[1];
    var len = Math.sqrt(dx * dx + dy * dy);
    var index = 0;
    var max = 0;
    for (var i = 1; i < points.length - 1; i += 1) {
      var dist = len < 1e-6
        ? Math.sqrt(Math.pow(points[i][0] - first[0], 2) + Math.pow(points[i][1] - first[1], 2))
        : Math.abs(dy * points[i][0] - dx * points[i][1] + last[0] * first[1] - last[1] * first[0]) / len;
      if (dist > max) { max = dist; index = i; }
    }
    if (max > epsilon) {
      var left = simplify(points.slice(0, index + 1), epsilon);
      return left.slice(0, -1).concat(simplify(points.slice(index), epsilon));
    }
    return [first, last];
  }

  function pathOf(points) {
    var r = function (n) { return Math.round(n * 10) / 10; };
    if (points.length === 1) points = [points[0], [points[0][0] + 1, points[0][1]]];
    return points.map(function (p, i) { return (i ? "L" : "M") + r(p[0]) + " " + r(p[1]); }).join(" ");
  }

  function boxOf(shapes) {
    var xs = [];
    var ys = [];
    shapes.forEach(function (d) {
      String(d).replace(/[ML]\s*(-?[\d.]+)\s+(-?[\d.]+)/g, function (m, x, y) { xs.push(Number(x)); ys.push(Number(y)); return m; });
    });
    var box = [Math.min.apply(null, xs), Math.min.apply(null, ys), Math.max.apply(null, xs), Math.max.apply(null, ys)];
    /* 납작한 획(ㅡ·ㅣ·ㆍ)도 범위가 0이 되지 않게 */
    [[0, 2], [1, 3]].forEach(function (pair) {
      if (box[pair[1]] - box[pair[0]] < 4) {
        var mid = (box[pair[0]] + box[pair[1]]) / 2;
        box[pair[0]] = mid - 2;
        box[pair[1]] = mid + 2;
      }
    });
    return box.map(function (n) { return Math.round(n * 10) / 10; });
  }

  function commitCell(key) {
    var cell = state.draw[key];
    if (cell.shapes.length) cell.box = boxOf(cell.shapes);
    if (state.edited.indexOf(key) < 0) state.edited.push(key);
    var ok = registerDraw();
    if (!ok || host.getAttribute("jamo-set") !== DRAW_SET) applyToHosts();
    else followers().forEach(function (node) { if (node !== host) FK.refresh(node); });
    lastEdit = ok ? { key: key, total: affected(DRAW_SET, key) } : null;
    showDerive(key);
    saveDraft();
    renderCells();
    renderCount();
    renderMeta();
    emit();
  }

  canvas.addEventListener("pointerdown", function (event) {
    if (stroke || !state.selected || event.button !== 0 || !event.isPrimary) return;
    event.preventDefault();
    canvas.setPointerCapture(event.pointerId);
    stroke = { pointerId: event.pointerId, points: [point(event)], node: document.createElementNS(SVG_NS, "path") };
    inkLayer.appendChild(stroke.node);
    stroke.node.setAttribute("d", pathOf(stroke.points));
  });

  canvas.addEventListener("pointermove", function (event) {
    if (!stroke || event.pointerId !== stroke.pointerId) return;
    var p = point(event);
    var last = stroke.points[stroke.points.length - 1];
    if (Math.abs(p[0] - last[0]) + Math.abs(p[1] - last[1]) < 1.2) return;
    stroke.points.push(p);
    stroke.node.setAttribute("d", pathOf(stroke.points));
  });

  function endStroke(event) {
    if (!stroke || event.pointerId !== stroke.pointerId) return;
    // 손을 떼기 전까지는 원래 칸을 보존한다. 취소된 터치가 빈 칸을 저장하면 안 된다.
    var cell = state.draw[state.selected];
    if (!cell.touched) {
      cell.touched = true;
      cell.shapes = [];
    }
    var d = pathOf(simplify(stroke.points, 0.8));
    stroke.node.setAttribute("d", d);
    cell.shapes.push(d);
    stroke = null;
    commitCell(state.selected);
  }

  function cancelStroke(event) {
    if (!stroke || (event && event.pointerId !== stroke.pointerId)) return;
    stroke.node.remove();
    stroke = null;
  }
  canvas.addEventListener("pointerup", endStroke);
  canvas.addEventListener("pointercancel", cancelStroke);
  canvas.addEventListener("lostpointercapture", cancelStroke);

  $("[data-maker-undo]", maker).addEventListener("click", function () {
    cancelStroke();
    var cell = state.draw && state.draw[state.selected];
    if (!cell || !cell.touched || !cell.shapes.length) return;
    cell.shapes.pop();
    renderPad();
    commitCell(state.selected);
  });

  $("[data-maker-clear]", maker).addEventListener("click", function () {
    cancelStroke();
    var cell = state.draw && state.draw[state.selected];
    if (!cell) return;
    cell.touched = true;
    cell.shapes = [];
    renderPad();
    commitCell(state.selected);
  });

  $("[data-maker-done]", maker).addEventListener("click", function () {
    cancelStroke();
    var key = state.selected;
    pad.hidden = true;
    state.selected = null;
    renderCells();
    $('[data-maker-cell="' + key + '"]', maker)?.focus();
  });

  maker.addEventListener("click", function (event) {
    var answer = event.target.closest("[data-answer-file]");
    if (answer) {
      var choice = answer.dataset.answerFile || $("[data-answer-host]").getAttribute("jamo-set");
      if (S.byId(choice)) chooseSet(choice);
      return;
    }
    var tab = event.target.closest("[data-maker-set]");
    if (tab) {
      var id = tab.getAttribute("data-maker-set");
      if (id === "draw") enterDraw(state.selected || "ㄱ");
      else chooseSet(id);
      return;
    }
    var cell = event.target.closest("[data-maker-cell]");
    if (cell) enterDraw(cell.getAttribute("data-maker-cell"));
  });

  $("[data-maker-tabs]", maker).addEventListener("keydown", function (event) {
    var index = tabs.indexOf(document.activeElement);
    if (index < 0) return;
    var next = { ArrowRight: index + 1, ArrowLeft: index - 1, Home: 0, End: tabs.length - 1 }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    var tab = tabs[(next + tabs.length) % tabs.length];
    tab.focus();
    tab.click();
  });

  // ── 그린 글꼴 가져가기: 작업실로 · HTML 한 장 · 페이지 코드 ─────────────
  function cellsCode(cells) {
    return ORDER.filter(function (key) { return cells[key]; }).map(function (key) {
      var cell = cells[key];
      return '    "' + key + '": { box: ' + JSON.stringify(cell.box) + ", shapes: " + JSON.stringify(cell.shapes) + " }";
    }).join(",\n");
  }

  function runtimeUrl() {
    return site && site.RUNTIME ? site.RUNTIME : "https://cdn.jsdelivr.net/npm/@tty.link/font-kku@0.1.7/font-kku.min.js";
  }

  /* 등록 코드 — 스크립트 두 줄(런타임 · registerJamo). 끝 모양은 히어로에서 고른 것 */
  function registerCode(info, vary = state.vary) {
    var options = registerOptions();
    return '<script src="' + runtimeUrl() + '" data-fonts="sebul"' + (vary ? ' data-addons="looks"' : "") + '></' + "script>\n" +
      "<script>\n" +
      '  FontKku.registerJamo("my-font", {\n' + cellsCode(info.cells) + "\n" +
      '  }, { frame: "box", cap: "' + options.cap + '", join: "' + options.join + '" });\n' +
      "</" + "script>";
  }

  var specimen = $("[data-try]", maker);
  var papers = { ink: ["#211f1c", "#fffaf1"], paper: ["#fffaf1", "#211f1c"], seal: ["#bf2334", "#fffaf1"] };

  function paintSpecimen(paint) {
    specimen.dataset.try = paint;
    $$(".k-try, .k-web-stage", maker).forEach(function (sample) {
      sample.style.setProperty("--paper", papers[paint][0]);
      sample.style.setProperty("--pen", papers[paint][1]);
    });
    pressGroup("[data-try-paint]", "data-try-paint", paint);
  }
  $$("[data-try-paint]", maker).forEach(function (button) {
    button.addEventListener("click", function () { paintSpecimen(button.dataset.tryPaint); renderWeb(info()); });
  });
  paintSpecimen(specimen.dataset.try);

  function headingCode(info, text, size) {
    var pair = papers[specimen.dataset.try];
    var vary = state.vary ? ' seed="auto" jamo-seeds class="k-hand kku-vary-ink"' : "";
    var style = state.vary ? '<style>.k-hand [part~="jamo"] { --fy-rotate: calc((var(--fy-jamo-seed, .5) - .5) * 12deg); translate: calc(sin(var(--fy-jamo-seed, .5) * 23rad) * .03em) calc(sin(var(--fy-jamo-seed, .5) * 31rad) * .03em); }</style>\n' : "";
    return style + '<h1 style="padding: 1em; background: ' + pair[0] + '; color: ' + pair[1] + '">\n' +
      '  <font-kku jamo-set="my-font" size="' + size + '" wrap-unit="glyph"' + vary + '\n' +
      '    style="white-space:pre-wrap;--fy-element-width: ' + info.width + '">' + escapeHtml(text) + "</font-kku>\n</h1>";
  }

  function pageCode(info, text) {
    if (!Object.keys(info.cells).length) return "";
    return '<meta charset="utf-8">\n' + registerCode(info) + "\n" + headingCode(info, text, 48);
  }

  function heroText() {
    return input.value.trim() ? input.value : DEFAULT_TEXT;
  }

  function previewText() {
    return window.FontKkuDemo.previewText(heroText());
  }

  function sendDrawing(cells, width, text) {
    return Object.keys(cells).length > 0 && site.sendDrawing(cells, width, text, undefined, state.cap);
  }

  // 손글씨로 옮길 때만 같은 판의 그림 검사기와 전달 도구를 읽는다. 작업실과 초안은 열지 않는다.
  var penPanel = $("[data-maker-pen]", maker);
  var openPen = $("[data-maker-pen-open]", penPanel);
  var savePen = $("[data-maker-pen-file]", penPanel);
  var penStatus = $("[data-maker-pen-status]", penPanel);
  var penLoading = false;
  var fileMode = location.protocol === "file:";
  openPen.hidden = fileMode;
  function loadPart(name, url) {
    if (window[name]) return;
    return new Promise(function (resolve, reject) {
      var script = document.createElement("script");
      script.src = url;
      script.onload = script.onerror = function () {
        if (window[name]) resolve();
        else { script.remove(); reject(new Error(name)); }
      };
      document.head.append(script);
    });
  }
  penPanel.addEventListener("toggle", async function () {
    if (!penPanel.open || penLoading) return;
    penLoading = true;
    penStatus.textContent = "손글씨 도구를 준비하고 있어요.";
    try {
      // 앞 파일을 받지 못한 경우 그 파일에 의존하는 코드가 실행되지 않게 한다.
      await loadPart("FontStudioUtil", "./lib/authoring/font-studio-util.js");
      await loadPart("FontStudioDrawModel", "./lib/authoring/font-studio-draw-model.js");
      await loadPart("KkuTools", "./tool-kit.js?v=20261228-1");
      await loadPart("PenKit", "./pen-kit.js?v=20261228-2");
      openPen.disabled = savePen.disabled = false;
      penStatus.textContent = fileMode ? "이 페이지를 파일로 열었어요. 원본을 받아 손글씨 도구의 ‘편집 파일’에서 여세요." : "";
    } catch (_) {
      penStatus.textContent = "손글씨 도구를 읽지 못했어요. 접었다 다시 펼치거나 내 글꼴 HTML을 받아 두세요.";
    } finally {
      penLoading = false;
    }
  });

  function carryPen(event) {
    var drawing = info();
    if (!drawing.cells["ㅡ"] || !drawing.cells["ㅇ"]) {
      penStatus.textContent = "가로선(ㅡ)과 동그라미(ㅇ)가 모두 있어야 해요. 빈 칸을 먼저 그려 주세요.";
      return;
    }
    var pen;
    try {
      pen = window.PenKit.fromDrawing(drawing, "나의 여덟 칸", input.value);
    } catch (_) {
      penStatus.textContent = "손글씨로 옮길 수 없는 그림이나 문장이 있어요. 내 글꼴 HTML로 보관하세요.";
      return;
    }
    if (event.currentTarget === savePen) {
      window.KkuTools.download(new Blob([JSON.stringify(pen)], { type: "application/json" }), "나의-여덟-칸.pen.json");
      penStatus.textContent = "손글씨 도구의 ‘편집 파일’에서 받은 원본을 열면 이어 그릴 수 있어요.";
      return;
    }
    try {
      window.KkuTools.send("handwriting.html", { text: pen.text, pen: pen });
    } catch (_) {
      penStatus.textContent = "이 탭에서 사본을 열지 못했어요. 손글씨 원본을 받아 파일로 열어 주세요.";
    }
  }
  openPen.addEventListener("click", carryPen);
  savePen.addEventListener("click", carryPen);

  function handoffToStudio(event) {
    if (!drawnCount()) {
      event.preventDefault();
      return;
    }
    if (!sendDrawing(currentCells(), state.width, heroText())) {
      event.preventDefault();
      var message = event.currentTarget.hasAttribute("data-about-studio") ? $("[data-about-error]") : metaOut;
      message.hidden = false;
      message.textContent = "브라우저 저장 공간이 막혀 작업실에 옮기지 못했어요. 페이지 코드를 복사해 두세요.";
    }
  }
  var studioLinks = $$("[data-maker-studio], [data-about-studio]", maker);
  var studioHref = studioLinks[0].getAttribute("href");
  studioLinks.forEach(function (link) {
    link.addEventListener("click", handoffToStudio);
  });
  $("[data-maker-cta]", maker).addEventListener("click", function (event) {
    if (state.mode === "draw" && state.edited.length && drawnCount()) handoffToStudio(event);
  });

  /* HTML 한 장 — AI 답과 같은 모양이라 브라우저로 열면 내 글꼴로 그린 문장이 보이고, 코드를 그대로 옮겨 쓴다 */
  $("[data-maker-download]", maker).addEventListener("click", function (event) {
    var current = info();
    var html = "<!doctype html>\n<html lang=\"ko\">\n<head>\n<meta charset=\"utf-8\">\n<title>내 폰꾸 글꼴</title>\n" +
      registerCode(current) + "\n</head>\n<body>\n" + headingCode(current, heroText(), 64) + "\n</body>\n</html>\n";
    if (site && site.download) site.download("my-font-kku.html", html, event.currentTarget);
  });

  $("[data-maker-copy]", maker).addEventListener("click", function (event) {
    if (site && site.copyText) site.copyText(pageCode(info(), heroText()), event.currentTarget);
  });

  forget.addEventListener("click", function () {
    if (!window.confirm("직접 그린 칸을 모두 지울까요? 지우면 처음 고른 글씨로 돌아갑니다.")) return;
    if (!writeDraft(null) && !pendingDraft) {
      draftStatus.textContent = "다른 탭에서 그림이 바뀌었거나 저장소를 쓸 수 없어 지우지 않았어요.";
      return;
    }
    pendingDraft = null;
    chooseSet(state.source);
    drawTab.focus();
  });

  // ── 펜 · 변주 ────────────────────────────────────────────────
  var widthInput = $("[data-maker-width]", maker);
  var widthTimer = 0;
  widthInput.addEventListener("input", function () {
    state.width = Number(widthInput.value).toFixed(3).replace(/0+$/, "") + "em";
    renderCells();
    saveDraft();
    clearTimeout(widthTimer);
    widthTimer = setTimeout(function () {
      applyToHosts();
      emit();
    }, 60);
  });

  function pressGroup(selector, attr, value) {
    $$(selector, maker).forEach(function (button) {
      button.setAttribute("aria-pressed", String(button.getAttribute(attr) === value));
    });
  }

  function selectCap(cap) {
    state.cap = cap;
    pressGroup("[data-maker-cap]", "data-maker-cap", cap);
    applyHeroOptions();
  }
  $("[data-maker-caps]", maker).addEventListener("click", function (event) {
    var button = event.target.closest("[data-maker-cap]");
    if (!button || button.dataset.makerCap === state.cap) return;
    selectCap(button.dataset.makerCap);
    saveDraft();
    emit();
  });

  var varyButton = $("[data-maker-vary]", maker);
  varyButton.addEventListener("click", function () {
    state.vary = !state.vary;
    varyButton.setAttribute("aria-pressed", String(state.vary));
    applyHeroOptions();
    renderWeb(info());
  });

  // ── 문장 ────────────────────────────────────────────────────
  var form = $("[data-maker-form]", maker);
  var input = form.querySelector("input");
  var exampleTimer = 0;

  function applyText() {
    FK.refresh(host, { text: previewText() });
    scheduleExamples();
    renderCount();
    fileControls?.refresh();
  }
  form.addEventListener("submit", function (event) { event.preventDefault(); });
  window.FontKkuDemo.bindPhrase(input, applyText);
  // 입력하지 않은 첫 예문도 '같은 문장으로 비교'를 누른 경우에만 건넨다.
  $("[data-maker-compare]", maker).addEventListener("click", function () {
    window.FontKkuDemo.savePhrase(heroText());
  });
  if (input.value !== input.defaultValue) applyText();
  var examples = ["봄밤에 쓴 손편지", "반가워, 나의 한글!", "별빛 아래 걷는 우리", DEFAULT_TEXT];
  var example = 0;
  $("[data-try-next]", maker).addEventListener("click", function () {
    input.value = examples[example++ % examples.length];
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });

  // ── 처음: 8칸이 획순대로 그어지는 동안에도 견본은 읽고 고칠 수 있다 ─────────
  function intro() {
    if (reduceMotion) return;
    var paths = $$(".k-maker-cell svg :is(path, ellipse)", maker);
    var perCell = 1500 / ORDER.length;
    $$(".k-maker-cell", maker).forEach(function (cell, i) {
      var list = $$("svg :is(path, ellipse)", cell);
      list.forEach(function (node, j) {
        node.style.setProperty("--k-stroke-delay", Math.round(i * perCell + j * perCell / list.length) + "ms");
        node.style.setProperty("--k-stroke-dur", Math.round(perCell / list.length + 40) + "ms");
      });
    });
    if (!paths.length) return;
    maker.setAttribute("data-intro", "drawing");
    setTimeout(function () {
      maker.removeAttribute("data-intro");
    }, 1560);
  }

  // ── 따라 그리는 다른 구간에 알린다 ──────────────────────────────
  var listeners = [];
  function info() {
    return { set: currentSet(), cells: currentCells(), width: state.width, mode: state.mode, source: state.source, cap: state.cap };
  }
  function emit() {
    var current = info();
    listeners.forEach(function (fn) { fn(current); });
  }

  window.FontKkuLanding = {
    on: function (fn) { listeners.push(fn); fn(info()); },
    state: info,
    sendDrawing: sendDrawing,
    setText: function (text) {
      if (input.value === text) return;
      input.value = text;
      applyText();
    },
    affected: function (key) { return affected(currentSet(), key); },
    deps: function () { return deps(currentSet()); },
    pageCode: function () { return pageCode(info(), heroText()); },
    cellsOf: cellsOf,
    ORDER: ORDER
  };

  // 빈 세트는 등록할 수 없다. 첫 획이 들어오면 내보내기를 다시 켠다.
  window.FontKkuLanding.on(function (current) {
    var empty = !Object.keys(current.cells).length;
    $$('[data-maker-download], [data-maker-copy], [data-copy="#web-code"]', maker).forEach(function (button) {
      button.disabled = empty;
    });
    studioLinks.forEach(function (link) {
      if (empty) {
        link.removeAttribute("href");
        link.setAttribute("aria-disabled", "true");
      } else {
        link.setAttribute("href", studioHref);
        link.removeAttribute("aria-disabled");
      }
    });
    var message = $("[data-about-error]");
    message.hidden = !empty;
    if (empty) message.textContent = "작업실로 가져가려면 위에서 한 칸 이상 그려 주세요.";
  });

  // ‘ㅗ’는 음절로 지은 머리의 일부도, 통째로 지은 ㅘ의 일부도, 그 자체로도 칠할 수 있다.
  // 가로획이 붙는 굵은 펜에서도 차이가 보이도록 이 비교표에서만 최대 0.075em로 맞춘다.
  function initHwa(panel) {
    var modes = [
      { id:"syllable", label:"음절로", groups:["호", "ㅏ"], parts:["head", "jungseong-tail"], pick:[0, 0, 1] },
      { id:"whole", label:"겹모음 통째로", groups:["ㅎ", "ㅘ"], parts:["choseong", "jungseong"], pick:[0, 1, 1] },
      { id:"jamo", label:"자모로", groups:["ㅎ", "ㅗ", "ㅏ"], parts:["choseong", "jungseong-base", "jungseong-tail"], pick:[0, 1, 2] }
    ];
    var messages = [
      "ㅎ만 칠하려면 겹모음을 통째로 묶거나 자모로 지으세요. 음절로 지으면 ‘호’가 함께 칠해져요.",
      "ㅗ만 칠하려면 자모로 지으세요. 다른 두 방식에서는 ‘호’나 ‘ㅘ’가 함께 칠해져요.",
      "ㅏ만 칠하려면 음절이나 자모로 지으세요. 겹모음을 통째로 묶으면 ‘ㅘ’가 함께 칠해져요."
    ];
    // 이 함수는 받은 HTML에서도 쓴다. 색을 옮길 때는 세 글자를 다시 그리지 않는다.
    function colorHwa(root, modes, messages) {
      var choice = root.querySelector('input[name="hwa"]:checked').value;
      var pick = ["ㅎ", "ㅗ", "ㅏ"].indexOf(choice);
      var figures = root.querySelectorAll("[data-hwa-grid] figure");
      if (!figures.length) return;
      figures.forEach(function (figure, i) {
        var mode = modes[i];
        var index = mode.pick[pick];
        figure.dataset.ink = mode.parts[index];
        var line = figure.querySelector("figcaption > span");
        line.replaceChildren();
        mode.groups.forEach(function (group, j) {
          if (j) line.append(" + ");
          if (j === index) {
            var marked = document.createElement("b");
            marked.textContent = group;
            line.append(marked);
          } else line.append(group);
        });
      });
      root.querySelector("[data-hwa-reading]").textContent = messages[pick];
    }
    var grid = $("[data-hwa-grid]", panel);
    var reading = $("[data-hwa-reading]", panel);
    var controls = $("[data-hwa-controls]", panel);
    function draw(current, save) {
      if (!panel.open) return;
      var missing = ["ㅇ", "ㆍ", "ㅡ", "ㅣ"].filter(function (letter) { return !current.cells[letter]; });
      controls.hidden = $("fieldset", panel).disabled = missing.length > 0;
      if (missing.length) {
        grid.replaceChildren();
        reading.textContent = "‘화’를 지을 " + missing.join(" · ") + " 칸이 비어 있어요. 먼저 칸을 채우거나 다른 글씨를 골라 주세요.";
        return;
      }
      var width = Math.min(0.075, parseFloat(current.width)) + "em";
      var label = current.mode === "draw" ? "직접 그린 글씨" : tabLabel(current.set);
      var rows = modes.map(function (mode) {
        return '<figure>\n' +
          '  <font-kku class="' + mode.id + '" jamo-set="' + (save ? "my-font" : current.set) + '" size="84"' +
          ' style="--fy-composition: ' + mode.id + '; --fy-element-width: ' + width + '">화</font-kku>\n' +
          '  <figcaption><span>' + mode.groups.join(" + ") + '</span><span>' + mode.label + '</span><code>' + mode.id + '</code></figcaption>\n</figure>';
      }).join("\n");
      if (!save) {
        grid.innerHTML = rows;
        colorHwa(panel, modes, messages);
        $("[data-hwa-label]", panel).textContent = label;
        $("[data-hwa-width]", panel).textContent = width;
        return;
      }
      var rules = Array.from(new Set(modes.flatMap(function (mode) { return mode.parts; }))).map(function (part) {
        return '[data-ink="' + part + '"] [part~="' + part + '"] { color: #b42332; }';
      });
      var selected = $("input:checked", panel).value;
      var choices = ["ㅎ", "ㅗ", "ㅏ"].map(function (letter) {
        return '<label><input type="radio" name="hwa" value="' + letter + '"' + (letter === selected ? ' checked' : '') + '> ' + letter + '</label>';
      }).join("\n");
      var html = '<!doctype html>\n<html lang="ko">\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1">\n' +
        '<title>화 한 글자, 세 가지 짓는 방식</title>\n' + registerCode(current, false) +
        '\n<style>\nbody { margin: 2rem 1rem; text-align:center; font: 1rem/1.65 system-ui,sans-serif; background:#fff; color:#24221f; }\n' +
        'h1 { font-size: 1.5rem; }\nfieldset { border:0; margin:1.5rem auto 0; padding:0; }\n' +
        'label { display:inline-flex; align-items:center; min-height:44px; padding:0 .75rem; border:1px solid #ccc; border-radius:8px; cursor:pointer; }\n' +
        'label:has(:checked) { border-color:#b42332; color:#b42332; }\ninput { accent-color:#b42332; }\n' +
        'figure { display:inline-grid; margin:1rem; justify-items:center; gap:1rem; }\n' +
        'figcaption { display:grid; }\nb { color:#b42332; text-decoration:underline; text-underline-offset:.2em; }\n' +
        rules.join("\n") + '\n</style>\n<body>\n<main>\n<h1>화 한 글자, 세 가지 짓는 방식</h1>\n' +
        '<fieldset>\n<legend>칠할 자모</legend>\n' + choices + '\n</fieldset>\n<p role="status" data-hwa-reading></p>\n' +
        '<div data-hwa-grid>\n' + rows + '\n</div>\n<p>' + escapeHtml(label) + ' · ' + width + '</p>\n</main>\n' +
        '<script>\n' + colorHwa.toString() + '\nfunction paint() { colorHwa(document, ' + JSON.stringify(modes) + ', ' + JSON.stringify(messages) + '); }\n' +
        'document.querySelector("fieldset").addEventListener("change", paint);\npaint();\n</' + 'script>\n</body>\n</html>\n';
      site.download("hwa.html", html, $("[data-hwa-save]", panel));
    }
    function refresh() { draw(info(), false); }
    panel.addEventListener("toggle", refresh);
    panel.addEventListener("change", function () { colorHwa(panel, modes, messages); });
    $("[data-hwa-save]", panel).addEventListener("click", function () { draw(info(), true); });
    window.FontKkuLanding.on(function (current) { draw(current, false); });
  }
  if ($("#drawn-composition")) initHwa($("#drawn-composition"));

  // ── 다른 페이지에서 그리러 온 길: about.html#maker-draw ───────────────────
  /* 사례·글꼴 페이지의 '8칸 그리러 가기'가 여기로 온다. 데모로 옮기고 '✎ 직접 그리기'(남겨 둔 그림이 있으면 '이어 그리기')를
   * 누른 것처럼 그리기 칸을 연다. #maker는 id라 브라우저가 옮긴다 — 둘 다 landing.css의 scroll-margin-top으로 붙은 머리말 아래 */
  function drawHash() {
    return location.hash === "#maker-draw" || new URLSearchParams(location.hash.slice(1)).get("anchor") === "maker-draw";
  }
  /* 8칸 줄을 붙은 머리말·글꼴 바 바로 아래에 세운다 — [data-maker]는 main 전체라 그 위치로는 옮길 수 없다 */
  function toMaker() {
    jumpTo(window.scrollY + cellsMount.getBoundingClientRect().top - stuckBottom() - 12);
    revealPad();
  }
  function followHash() {
    if (!drawHash()) return false;
    var cell = new URLSearchParams(location.hash.slice(1)).get("cell");
    enterDraw(ORDER.indexOf(cell) >= 0 ? cell : state.selected || "ㄱ");
    toMaker();
    return true;
  }
  window.addEventListener("hashchange", followHash);

  renderCells();
  renderCount();
  renderMeta();
  syncDrawTab();
  applyHeroOptions();
  if (followHash()) {
    /* 위쪽 제목이 다 그려지기 전에 옮겼다면 8칸 줄이 아래로 밀리고, 브라우저도 그때 스크롤을 스스로 고친다(scroll anchoring).
     * 잠깐 동안 다시 맞추되, 사용자가 손을 댄(휠·터치·키·포인터) 뒤에는 건드리지 않는다 */
    var userMoved = false;
    ["wheel", "touchstart", "keydown", "pointerdown"].forEach(function (type) {
      window.addEventListener(type, function () { userMoved = true; }, { passive: true, once: true });
    });
    var settle = function () {
      if (!drawHash() || userMoved) return false;
      toMaker();
      return true;
    };
    window.addEventListener("load", settle, { once: true });
    var settleTries = 0;
    var settleTimer = setInterval(function () {
      settleTries += 1;
      if (!settle() || settleTries >= 12) clearInterval(settleTimer);
    }, 200);
  } else {
    intro();
  }

  // ── 하나: 자모 지도 · 칸마다 글자 수 · 11,172자 ────────────────────
  var mapGrids = {};
  $$("[data-jamomap-grid]").forEach(function (grid) { mapGrids[grid.getAttribute("data-group")] = grid; });

  /* 조립 식의 항 — ['ㆍ×2', 'ㅡ', 'ㅣ'] */
  function recipeTerms(jamo, setName, drawn) {
    if (drawn[jamo]) return ["그린 칸"];
    var role = /[ㅏ-ㅣ]/.test(jamo) ? "medial" : "initial";
    var used = cellsOf(jamo, setName, role, role === "initial" ? "cho" : undefined);
    var terms = Object.keys(used).map(function (key) { return key + (used[key] > 1 ? "×" + used[key] : ""); });
    return terms.length ? terms : ["원소 획"];
  }

  /* 식은 붙여 쓰고(ㆍ×2+ㅡ+ㅣ) 칸이 좁으면 '+' 뒤에서만 줄을 바꾼다 — 'ㅣ'와 '×2'가 갈라지지 않게 */
  function mapItems(list, info, drawn) {
    return list.map(function (j) {
      var terms = recipeTerms(j, info.set, drawn);
      return '<li data-jamo="' + j + '" data-drawn="' + Boolean(drawn[j]) + '" title="' + j + " = " + escapeHtml(terms.join(" + ")) + '">' +
        '<font-kku jamo-set="' + info.set + '" size="40" style="--fy-element-width:' + info.width + '">' + j + "</font-kku>" +
        "<small>" + terms.map(function (term) { return "<span>" + escapeHtml(term) + "</span>"; }).join("+<wbr>") + "</small></li>";
    }).join("");
  }

  function renderMap(info) {
    if (!mapGrids.consonant || !mapGrids.vowel) return;
    var drawn = {};
    Object.keys(info.cells).forEach(function (key) { drawn[key] = true; });
    mapGrids.consonant.innerHTML = mapItems(CHO, info, drawn);
    mapGrids.vowel.innerHTML = mapItems(JUNG, info, drawn);
    /* 짧은 획 ㆍ는 자모가 아니라 ㅏ·ㅗ 같은 모음의 짧은 획(천)이다 — 그린 칸 그대로 보인다 */
    var dot = document.createElement("li");
    dot.setAttribute("data-jamo", "ㆍ");
    dot.setAttribute("data-drawn", String(Boolean(drawn["ㆍ"])));
    dot.className = "k-jamomap-dot";
    dot.appendChild(cellSvg(info.cells["ㆍ"] || null));
    var small = document.createElement("small");
    small.textContent = drawn["ㆍ"] ? "그린 칸" : "짧은 획";
    dot.appendChild(small);
    mapGrids.vowel.appendChild(dot);
  }

  var countList = $("[data-cellcount]");
  function renderCellCounts(info) {
    if (!countList) return;
    var keys = ORDER.filter(function (key) { return info.cells[key]; });
    var counts = keys.map(function (key) { return [key, affected(info.set, key)]; });
    /* ㆍ 하나만 쓰면 목록의 글머리표(·)처럼 보인다 — '짧은 획'으로 적는다 */
    countList.innerHTML = counts.map(function (pair) {
      var label = pair[0] === "ㆍ" ? '<b class="k-cellcount-short" title="ㆍ">짧은 획</b>' : "<b>" + pair[0] + "</b>";
      return "<li>" + label + '<i style="--k-bar:' + (pair[1] / 11172 * 100).toFixed(1) + '%"></i><span>' + num(pair[1]) + "자</span></li>";
    }).join("");
  }

  // 11,172자 모두 그려 보기 — 숨은 칸에서 588자씩 그려 세고, 끝나면 고르게 뽑은 48자를 칸마다 하나씩 보인다
  var fullButton = $("[data-fullcheck]");
  var fullOut = $("[data-fullcheck-out]");
  var fullSample = $("[data-fullcheck-sample]");
  var fullSignature;
  var stopCheck;
  if (fullButton) {
    var checkLabel = fullButton.textContent;
    window.FontKkuLanding.on(function (current) {
      var signature = JSON.stringify([current.set, current.cells, current.width, current.cap]);
      if (fullSignature === signature) return;
      fullSignature = signature;
      // 세트 이름이 같아도 다시 등록하면 측정 중인 그림이 달라진다.
      if (stopCheck) stopCheck();
      var empty = !Object.keys(current.cells).length;
      fullButton.disabled = empty;
      fullButton.textContent = checkLabel;
      fullSample.hidden = true;
      fullSample.replaceChildren();
      if (fullOut.textContent) fullOut.textContent = empty ? "" : "그림이나 펜 설정이 달라졌어요. 다시 세어 보세요.";
      $("[data-proof-empty]").hidden = !empty;
      $("[data-jamomap]").hidden = empty;
      $("[data-make-proof]").hidden = empty;
    });
    fullButton.addEventListener("click", function () {
      var current = window.FontKkuLanding.state();
      fullButton.disabled = true;
      fullOut.textContent = "그리는 중… 0 / 11,172";
      fullSample.hidden = true;
      fullSample.innerHTML = "";
      var probe = document.createElement("font-kku");
      probe.className = "k-fullcheck-probe";
      probe.setAttribute("jamo-set", current.set);
      probe.setAttribute("size", "14");
      probe.setAttribute("wrap-unit", "glyph");
      probe.style.setProperty("--fy-element-width", current.width);
      fullSample.parentNode.insertBefore(probe, fullSample);
      var frame;
      stopCheck = function () {
        cancelAnimationFrame(frame);
        probe.remove();
        stopCheck = null;
      };
      var started = performance.now();
      var start = 0xac00;
      var tally = { glyphs: 0, nodes: 0, fromSet: 0, other: 0 };
      function step() {
        var text = "";
        for (var c = start; c < Math.min(start + 588, 0xd7a4); c += 1) text += String.fromCharCode(c);
        FK.refresh(probe, { text: text });
        frame = requestAnimationFrame(measure);
      }
      function measure() {
        tally.glyphs += probe.querySelectorAll('[part~="glyph"]').length;
        var trace = FK.traceOf(probe);
        (trace ? trace.nodes : []).forEach(function (node) {
          tally.nodes += 1;
          var ok = node.requests.every(function (q) { return q.source === current.set && q.result !== "primitive" && q.result !== "none"; });
          if (ok) tally.fromSet += 1; else tally.other += 1;
        });
        start += 588;
        fullOut.textContent = "그리는 중… " + num(Math.min(start - 0xac00, 11172)) + " / 11,172";
        if (start <= 0xd7a3) {
          frame = requestAnimationFrame(step);
          return;
        }
        var seconds = ((performance.now() - started) / 1000).toFixed(1);
        fullOut.textContent = "11,172자 중 " + num(tally.glyphs) + "자를 그렸습니다. 자모 노드 " + num(tally.nodes) + "개 가운데 " + num(tally.fromSet) +
          "개가 그린 " + Object.keys(current.cells).length + "칸에서 나왔고, 다른 데서 온 것은 " + num(tally.other) + "개입니다 (이 브라우저, " + seconds +
          "초 — 자모마다 출처를 추적한 시간이라 그리는 속도와 다릅니다).";
        stopCheck();
        /* 고르게 뽑은 48자 — 칸마다 하나씩, 겹치지 않게 */
        var cells = [];
        for (var k = 0; k < 48; k += 1) cells.push(String.fromCharCode(0xac00 + Math.floor(k * 11172 / 48) + (k * 37) % 200));
        fullSample.innerHTML = cells.map(function (ch) {
          return '<span><font-kku jamo-set="' + current.set + '" size="34" style="--fy-element-width:' + current.width + '">' + ch + "</font-kku></span>";
        }).join("");
        fullSample.hidden = false;
        fullButton.disabled = false;
        fullButton.textContent = "다시 세기";
      }
      frame = requestAnimationFrame(step);
    });
  }

  // ── 다섯: 내 페이지에 쓰는 코드 ─────────────────────────────────
  var webCode = $("[data-web-code]");
  var webSize = $("[data-web-size]");
  // 아래 단추를 입력 직후 눌러도 공통 복사기가 확정한 최신 문장을 받도록 한다.
  $('[data-copy="#web-code"]')?.addEventListener("click", function () { renderWeb(info()); });
  function renderWeb(current) {
    if (!webCode) return;
    webCode.textContent = pageCode(current, heroText());
    if (webSize) {
      if (!webCode.textContent) {
        webSize.textContent = "한 칸 이상 그리면 여기에 웹 코드가 나와요.";
        return;
      }
      var bytes = new Blob([JSON.stringify(current.cells)]).size;
      webSize.textContent = "그린 칸 " + Object.keys(current.cells).length + "개, 칸 자료 " + num(bytes) + "바이트 — 이것이 글꼴 전부입니다. 나머지는 런타임이 조립합니다.";
    }
  }

  // 파일에는 고른 그림의 윤곽만 담는다. 반듯한 획 끝은 화면의 CSS를 등록 옵션으로 옮긴다.
  var fileNode = $("[data-font-files]", maker);
  var fileControls;
  if (fileNode) {
    var fileLabel = $("[data-file-label]", maker);
    var empty = $("[data-file-empty]", maker);
    var signature;
    function fileInput() {
      return {
        jamoSet: empty.hidden ? (state.cap === "butt" ? FLAT_SET : currentSet()) : null,
        width: state.width,
        text: input.value,
        label: fileLabel.textContent,
        revision: signature
      };
    }
    if (window.FontKkuFiles) {
      fileControls = window.FontKkuFiles.mount(fileNode, { read: fileInput });
      $("[data-file-fallback]", maker).hidden = true;
      $("[data-file-no-woff]", maker).hidden = typeof CompressionStream === "function";
      window.addEventListener("pagehide", function (event) {
        if (!event.persisted) fileControls.dispose();
      });
    }
    window.FontKkuLanding.on(function (current) {
      var hasCells = Object.keys(current.cells).length > 0;
      empty.hidden = hasCells;
      fileNode.hidden = !fileControls || !hasCells;
      fileLabel.textContent = !hasCells ? "기본 획 예시" :
        current.mode === "draw" ? "직접 그린 글씨" : tabLabel(current.source);
      var revision = JSON.stringify([current.cells, current.cap]);
      if (hasCells && current.cap === "butt" && revision !== signature) {
        FK.registerJamo(FLAT_SET, current.cells, registerOptions());
      }
      signature = revision;
      fileControls?.refresh();
    });
  }

  // 본문 견본은 조합이 끝나고 잠깐 쉰 뒤에만 바꿔, 첫 무대의 입력 반응을 늦추지 않는다.
  function scheduleExamples() {
    clearTimeout(exampleTimer);
    exampleTimer = setTimeout(function () {
      var text = previewText();
      $$("[data-answer-host], [data-about-expression], [data-web-host], [data-file-host]").forEach(function (node) {
        if (node.dataset.source !== text) FK.refresh(node, { text: text });
      });
      // ㅅ이 쓰이지 않는 문장이라면 ㅅ 변화가 보이는 원래 예문을 유지한다.
      var fix = $("[data-fix-host]");
      var useText = drawnCount() && textAffected(currentSet(), "ㅅ", text);
      var sample = useText ? text : "소소한 저녁, 찻집에서 쉬자";
      if (fix && fix.dataset.source !== sample) FK.refresh(fix, { text: sample });
      $("[data-fix-example]").hidden = !!useText;
      $("[data-web-limit]").hidden = text === heroText();
      $("[data-file-short]").hidden = text === heroText();
      $("[data-file-blank]").hidden = !!input.value.trim();
      renderWeb(info());
    }, 140);
  }
  scheduleExamples();

  var followTimer = 0;
  window.FontKkuLanding.on(function (current) {
    renderWeb(current);
    clearTimeout(followTimer);
    if (!Object.keys(current.cells).length) {
      Object.values(mapGrids).forEach(function (grid) { grid.replaceChildren(); });
      countList?.replaceChildren();
      return;
    }
    followTimer = setTimeout(function () {
      renderMap(current);
      renderCellCounts(current);
    }, current.mode === "draw" ? 250 : 0);
  });
})();
