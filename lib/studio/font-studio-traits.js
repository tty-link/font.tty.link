/* 특징 함께 바꾸기(ENGINE E5). 실제 자모를 고른 뒤에만 싣는다. 연결 정보는 이 문서를
 * 닫을 때까지다. 글꼴에는 원래의 자모 보정·칠 규칙만 남긴다. */
(function () {
  "use strict";

  var Studio = window.FontStudio;
  var Model = window.FontStudioModel;
  var host = Studio.host;
  var dialog = document.querySelector("[data-traits-dialog]");
  function field(name) { return dialog.querySelector("[data-traits-" + name + "]"); }
  var property = field("property");
  var number = field("value");
  var color = field("color");
  var choices = field("choices");
  var apply = field("apply");
  var status = field("status");
  var rules = field("rules").querySelector("pre");
  var session = null;
  /* 한 번에 바꾼 기록 줄에만 붙인다. 되돌리기·다시 하기에서 그 기록이 빠지거나 돌아오면
   * 비교 기준도 따라간다. 기록을 버리거나 다른 글꼴을 열면 따로 보존할 참조가 없다. */
  var batches = new WeakMap();

  function priorEdits(records) {
    var made = new Map();
    records.forEach(function (record) {
      (batches.get(record) || []).forEach(function (edit) { made.set(edit.key, edit); });
    });
    return made;
  }

  /* 첫 제안만 정한다. 계통과 무관한 자모도 따로 고를 수 있고, 다른 역할은 자동으로 고르지 않는다. */
  var suggestions = ["ㄱㅋ", "ㄴㄷㅌ", "ㅁㅂㅍ", "ㅅㅈㅊ", "ㅇㅎ", "ㅏㅑㅓㅕ", "ㅗㅛㅜㅠ", "ㅐㅒㅔㅖ", "ㄲㄸㅃㅆㅉ"];
  var settings = {
    "scale-x": { label: "현재 가로의 비율 (%)", value: 95, min: 1, max: 500, step: 0.1, neutral: "1" },
    "scale-y": { label: "현재 세로의 비율 (%)", value: 95, min: 1, max: 500, step: 0.1, neutral: "1" },
    rotate: { label: "더할 각도 (°)", value: 3, min: -360, max: 360, step: 0.1, neutral: "0deg" },
    stroke: { label: "더할 두께 (px)", value: 1, min: -24, max: 24, step: 0.1, neutral: "0px" },
    weight: { label: "서체 굵기", value: 600, min: 1, max: 1000, step: 1 },
    color: { label: "자모 색" }
  };

  function letter(node) {
    return node.dataset.spriteJamo || node.dataset.jamo;
  }

  function material(node) {
    return node.dataset.fyNodeFace || host.dataset.fyMaterial || host.dataset.fyFace;
  }

  var faceNames = { device: "서체", svg: "그림", element: "원소 획", sprite: "자소판", vector: "벡터 자소판", mixed: "혼합" };

  function ruleKey(layer, selector, variable) {
    return [layer, Model.canonicalSelector(selector), variable].join("\n");
  }

  function manualSlots() {
    var shipped = Studio.state.pristine;
    var base = shipped && shipped.id === Studio.state.fontId ? shipped.css : Studio.state.original;
    if (!base || base === Studio.css()) { return new Set(); }
    return new Set(Model.declarationDiff(base, Studio.doc()).map(function (entry) {
      return ruleKey(entry.layer, entry.selector, entry.property);
    }));
  }

  function unsupported(node, key) {
    var face = material(node);
    var sheet = face === "sprite" || face === "vector";
    if (key === "weight" && face !== "device") { return "서체 굵기는 기기 글꼴에만 적용해요."; }
    if (key === "stroke") {
      if (sheet || face === "mixed") { return "그림의 획 두께를 따로 바꿀 수 없어요."; }
      if (node.querySelector('[part="vector"] > [data-fill]')) { return "면으로 그린 부분은 획 두께를 받지 않아요."; }
    }
    if (key === "color") {
      if (face === "mixed" || (sheet && host.dataset.fySpritePaint !== "mask")) { return "원본 그림의 칠을 그대로 써요."; }
      var style = getComputedStyle(node);
      if (sheet && style.getPropertyValue("--fy-sprite-fill").trim()) { return "자소판에 지정한 칠이 있어요."; }
      if (face === "element" || face === "svg") {
        var fill = (style.getPropertyValue("--fy-element-fill") || style.getPropertyValue("--fy-font-element-fill")).trim();
        if (fill && fill.toLowerCase() !== "currentcolor") { return "획 안쪽의 칠을 따로 지정했어요."; }
      }
    }
    return "";
  }

  /* 제안과 쓰기 모두 같은 선택자를 쓴다. 다른 자모와 공유하는 공급 규칙이나, 같은 자모라도
   * 한 자리에서만 이기는 공급 규칙의 값을 다른 자리들로 퍼뜨리지 않는다. */
  function inspect(row, node, key) {
    var plan = row.plan;
    if (!session.resolvers.has(node)) { session.resolvers.set(node, Model.createResolver(Studio.doc(), node, host)); }
    var resolver = session.resolvers.get(node);
    var supplier = resolver.lookupAt(node, plan.variable);
    var tune = plan.layer === Model.TUNE_LAYER;
    if (supplier && (!tune || supplier.layer === Model.TUNE_LAYER || supplier.important)) {
      if (supplier.important || supplier.uncertain) { return "우선 적용되는 규칙을 확인해 주세요."; }
      if (supplier.rule !== plan.rule && !(key === "color" && supplier.layer === "font-kku.font")) {
        return "다른 규칙에서 같은 값을 정해 두었어요. 그 규칙은 그대로 둡니다.";
      }
    }
    if (!tune && key !== "color" && session.manualSlots.size) {
      var base = resolver.entry(key).source;
      if (base && !base.rule.locked && session.manualSlots.has(ruleKey(base.layer, base.selector, base.variable))) {
        row.kept.add("자리 값 " + base.value);
      }
    }
    var others = tune ? ["shape"] : ["case", "ctx", "syl"];
    others.forEach(function (level) {
      var other = resolver.lookupAt(node, "--fy-" + level + "-" + key);
      if (!other || (tune && other.layer !== Model.TUNE_LAYER)) { return; }
      var where = { shape: "고정 모양", "case": "짜임", ctx: "문맥", syl: "글자" }[level];
      row.kept.add(where + " 보정 " + other.value);
    });
    return unsupported(node, key);
  }

  function proposed(row, key) {
    if (key === "color") { return color.value; }
    var n = number.valueAsNumber;
    if (key === "weight") { return String(n); }
    if (key === "scale-x" || key === "scale-y") {
      var ratio = Number(row.from);
      var scaled = Math.round(ratio * n * 10000) / 1000000;
      return Number.isFinite(scaled) && scaled > 0 ? String(scaled) : null;
    }
    var unit = key === "rotate" ? "deg" : "px";
    var result = Model.offsetAdd(row.from, n, unit);
    return result === "0%" ? "0" + unit : result;
  }

  function addChoice(row, key, suggested) {
    var label = document.createElement("label");
    var check = document.createElement("input");
    check.type = "checkbox";
    check.dataset.traitsJamo = row.node.dataset.jamo;
    var title = document.createElement("strong");
    title.textContent = row.role + " " + row.symbol;
    if (row.plan.info && row.plan.info.piece) {
      var piece = row.plan.info.piece;
      title.textContent += " (" + piece.base + " + " + piece.tail + " 안에서)";
    } else if (row.node.dataset.spriteJamoKind === "coda-cluster") {
      title.textContent += " 통째";
    }
    var affected = document.createElement("span");
    affected.textContent = Array.from(row.sources).join(" · ") + " (" + row.indices.length + "곳) · " + Array.from(row.faces).join("·");
    var value = document.createElement("span");
    var warning = document.createElement("span");
    warning.dataset.traitsWarning = "";
    var last = session.made.get(row.key);
    var existing = row.plan.existing;
    row.from = existing ? existing.value : settings[key].neutral;
    if (!row.from) {
      row.from = Array.from(new Set(row.indices.map(function (i) {
        return effect(session.nodes[i], key);
      }))).join(" · ");
    }
    var changed = last && (!existing || existing.value !== last.value);
    var manual = changed || (!last && existing) || row.kept.size > 0 || row.wholeRole;
    var note = changed ? "함께 바꾼 뒤 따로 고쳤어요." : last ? "앞서 " + last.from + "에서 함께 바꿨어요." : existing ? "기존 값이 있어요." : "";
    if (row.wholeRole) { note += " 이 조각만 따로 바꿀 수 없어요. 같은 역할의 " + row.symbol + " 전체에 적용돼요."; }
    if (row.kept.size) { note += " " + Array.from(row.kept).join(" · ") + " 유지."; }
    if (manual) { note += " 함께 바꾸려면 직접 골라 주세요."; }
    if (!row.skip && proposed(row, key) === null) { row.skip = "지금 보정값으로는 함께 계산할 수 없어요."; }
    warning.textContent = row.skip || note.trim();
    check.disabled = Boolean(row.skip);
    /* 속성을 바꿔도 제외한 자모는 빼 둔다. 칠을 고르며 적용 범위가 합쳐질 때는 한 곳이라도
     * 빠졌던 자모를 자동으로 넣지 않는다. 손 보정은 속성마다 다시 확인받는다. */
    check.checked = !check.disabled && !manual && row.indices.every(function (i) {
      return session.picks.has(i) ? session.picks.get(i) : suggested;
    });
    check.addEventListener("change", function () {
      row.indices.forEach(function (i) { session.picks.set(i, check.checked); });
    });
    row.value = value;
    row.check = check;
    label.append(check, title, affected, value);
    if (row.candidates.size) {
      var retained = document.createElement("span");
      retained.textContent = "문자 후보 유지 · " + Array.from(row.candidates).join(" · ");
      label.append(retained);
    }
    label.append(warning);
    choices.append(label);
  }

  function chooseProperty() {
    var key = property.value;
    var spec = settings[key];
    field("unit").textContent = spec.label;
    color.hidden = key !== "color";
    number.hidden = !color.hidden;
    if (!number.hidden) {
      number.min = spec.min;
      number.max = spec.max;
      number.step = spec.step;
      number.value = spec.value;
    }
    var selected = Studio.selected();
    var role = session.env.role(selected);
    var symbol = letter(selected);
    var family = suggestions.find(function (s) { return s.includes(symbol); }) || symbol;
    var groups = new Map();
    var notes = new Set();
    session.nodes.forEach(function (node, i) {
      var plan = session.env.target(node, key);
      var source = node.closest('[part="glyph"]').dataset.source;
      if (!plan) {
        notes.add("‘" + source + "’의 묶인 부분은 한 자모씩 고칠 수 없어요.");
        return;
      }
      if (node.dataset.spriteJamoKind === "coda-cluster") {
        notes.add("통째로 그린 " + letter(node) + " 안의 한쪽만 따로 고칠 수 없어요.");
      }
      var id = ruleKey(plan.layer, plan.selector, plan.variable);
      if (!groups.has(id)) {
        groups.set(id, { key: id, node: node, symbol: letter(node), role: session.env.role(node), plan: plan,
          sources: new Set(), indices: [], faces: new Set(), candidates: new Set(), kept: new Set(), skip: "" });
      }
      var row = groups.get(id);
      /* 선택한 ㅁ이 '삶'의 오른쪽이면 그 조각을 기본 선택하지 않는다. 자모 규칙은 다른
       * 끝소리 ㅁ에도 닿는다. 모양별로 짝 모음을 구별할 수 있는 경우만 그 쌍에 한정한다. */
      if (/^(?:jong-left|jong-right|jung-base|jung-tail)$/.test(node.dataset.fyRole) &&
          !(plan.info && plan.info.piece) && (selected === node || key === "color")) {
        row.wholeRole = true;
      }
      row.sources.add(source);
      row.faces.add(faceNames[material(node)] || "기본");
      node.querySelectorAll("[data-fy-glyph-candidate]").forEach(function (leaf) {
        row.candidates.add(leaf.dataset.fyGlyphText || leaf.dataset.fyGlyphCandidate);
      });
      row.indices.push(i);
      row.skip = row.skip || inspect(row, node, key);
      row.suggested = row.suggested || selected === node || (row.role === role && family.includes(row.symbol) && row.symbol !== symbol);
    });
    choices.replaceChildren();
    session.rows = Array.from(groups.values()).sort(function (a, b) { return Number(b.suggested) - Number(a.suggested); });
    var needsChoice = session.rows.some(function (row) {
      return (row.wholeRole || row.skip) && row.indices.some(function (i) { return session.nodes[i] === selected; });
    });
    session.rows.forEach(function (row) { addChoice(row, key, row.suggested && !needsChoice); });
    field("intro").textContent = (role ? "고른 자모는 " + role + " ‘" + symbol + "’입니다. " : "실제로 나뉜 자모를 골라 보세요. ") +
      "함께 바꿀 자모를 더 고르거나 빼세요.";
    field("scope").textContent = "다른 문장에서도 같은 역할의 같은 자모에 적용돼요. " +
      (key === "color" ? "칠은 다른 글꼴 모양과 나눈 모음 속 같은 자모에도 쓰여요." :
        Studio.layoutModel() === "case-fixed" || Studio.layoutModel() === "fixed-three" ?
          "지금 글꼴 모양의 모든 짜임에 같은 값을 써요." : "나눈 겹받침과 겹모음 속 같은 자모도 포함해요.");
    if (key === "scale-x" || key === "scale-y" || key === "stroke" || key === "weight") {
      notes.add("지금 그린 모양으로 비교해요. 적용하면 획과 자동 맞춤을 다시 계산해요.");
    }
    field("notes").textContent = Array.from(notes).join(" ");
    field("notes").hidden = !notes.size;
    compare();
  }

  /* 이미 그린 나무를 두 벌 복사한다. <font-kku>를 새로 연결하거나 render를 부르면
   * 씨앗·후보·생성기·등록부를 다시 건드리므로 일반 요소에 현재 노드와 시트만 옮긴다. */
  function mirror(box, env, sheet) {
    var root = box.shadowRoot || box.attachShadow({ mode: "open" });
    var link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = Studio.coreHref();
    var copy = document.createElement("span");
    Array.from(host.attributes).forEach(function (attr) { copy.setAttribute(attr.name, attr.value); });
    copy.classList.add("font-kku");
    Array.from(host.childNodes).forEach(function (node) { copy.append(node.cloneNode(true)); });
    root.adoptedStyleSheets = [sheet].concat(env.overlays);
    var ready = new Promise(function (resolve, reject) { link.onload = resolve; link.onerror = reject; });
    root.replaceChildren(link, copy);
    return { ready: ready, nodes: copy.querySelectorAll('[part~="jamo"]') };
  }

  function effect(node, key) {
    var style = getComputedStyle(node);
    if (key === "color" || key === "weight") { return key === "color" ? style.color : style.fontWeight; }
    if (key === "stroke") { return material(node) === "device" ? style.webkitTextStrokeWidth : style.getPropertyValue("--fy-el-plus"); }
    return style.transform;
  }

  function stop(reason) {
    apply.disabled = true;
    status.textContent = reason;
    if (session) { session.css = ""; }
    field("reach").hidden = true;
  }

  /* 규칙을 펼쳤을 때만 현대 한글의 선택자 일치 수를 센다. 실제 선택된 재료나 더 좁은 예외의
   * 영향을 알 수 없으므로 문장에서 확인한 변경 수와 섞지 않는다. */
  function showReach() {
    if (!session || !session.ready || !session.css || !field("rules").open || !Studio.reach) { return; }
    var reach = field("reach");
    var request = session;
    var plans = request.edits.map(function (edit) {
      return { selector: edit.plan.selector, variable: edit.plan.variable };
    });
    var key = plans.map(function (plan) { return plan.selector; }).join("\n");
    if (request.countKey === key && !reach.hidden) { return; }
    request.countKey = key;
    reach.hidden = false;
    reach.textContent = "현재 나누기에서 규칙과 일치하는 현대 한글을 세고 있어요.";
    Studio.reach.count(plans, host).then(function (result) {
      if (session !== request || request.countKey !== key || !request.css) { return; }
      reach.textContent = "현재 나누기에서 규칙에 맞는 현대 한글 " + result.total.toLocaleString("ko-KR") +
        "자. 실제로 달라지는 글자는 재료와 다른 보정에 따라 줄어들 수 있어요.";
    }, function () { if (session === request && request.countKey === key) { reach.hidden = true; } });
  }

  function compare() {
    if (!session || !session.ready) { return; }
    var key = property.value;
    var valid = key === "color" || number.checkValidity();
    var edits = [];
    var count = 0;
    session.rows.forEach(function (row) {
      var chosen = row.check.checked && !row.check.disabled && valid;
      var value = chosen ? proposed(row, key) : row.from;
      row.value.textContent = row.skip ? "" : (key === "color" ? "칠 " : row.plan.layer === Model.TUNE_LAYER ? "모양 위 보정 " : "자모 보정 ") + row.from +
        (chosen ? " → " + value : "");
      if (chosen && value !== row.from) {
        edits.push({ row: row, plan: row.plan, value: value });
        count += row.indices.length;
      }
    });
    rules.textContent = edits.map(function (edit) {
      return "@layer " + edit.plan.layer + " { " + edit.plan.selector + " { " + edit.plan.variable + ": " + edit.value + "; } }";
    }).join("\n");
    apply.disabled = true;
    try {
      /* 앞의 삽입이 뒤 규칙의 원문 위치를 바꿀 수 있다. 적용할 때마다 같은 선택자로 다시 찾는다. */
      var css = edits.reduce(function (text, edit) {
        return Model.applyTarget(text, Object.assign({}, edit.plan, { rule: null }), edit.value);
      }, Studio.css());
      session.sheet.replaceSync(Model.rewriteUrls(css, Studio.state.baseUrl));
      if (!valid) { return stop(number.min + "부터 " + number.max + "까지 " + number.step + " 단위로 넣어 주세요."); }
      if (session.rows.every(function (row) { return row.skip; })) { return stop("이 특징을 지원하는 자모가 없어요."); }
      if (!edits.length || css === Studio.css()) { return stop("바꿀 자모와 값을 골라 주세요."); }
      var blocked = edits.filter(function (edit) {
        return edit.row.indices.some(function (i) {
          return effect(session.before.nodes[i], key) === effect(session.after.nodes[i], key);
        });
      });
      if (blocked.length) {
        return stop(blocked.map(function (edit) { return edit.row.role + " " + edit.row.symbol; }).join(" · ") +
          "에 변화가 없는 곳이 있어요. 값을 바꾸거나 선택에서 빼 주세요.");
      }
      session.edits = edits;
      session.css = css;
      status.textContent = "자모 " + edits.length + "개 · 문장 " + count + "곳";
      apply.disabled = false;
      showReach();
    } catch (error) {
      stop("규칙을 비교하지 못했어요. 선택과 원문을 확인해 주세요.");
    }
  }

  function dispose() {
    if (!session) { return; }
    session.observer.disconnect();
    session = null;
    ["before", "after"].forEach(function (name) {
      var root = field(name).shadowRoot;
      root.adoptedStyleSheets = [];
      root.replaceChildren();
    });
    rules.textContent = "";
    choices.replaceChildren();
  }

  function close() {
    dialog.close();
    dispose();
  }

  function stale() {
    if (session) {
      session.ready = false;
      stop("미리보기가 달라졌어요. 취소한 뒤 다시 비교해 주세요.");
    }
  }

  function open(env) {
    if (dialog.open) { return; }
    // Esc로 닫은 뒤 close 사건보다 먼저 다시 열어도 이전 감시자와 비교 화면부터 놓는다.
    dispose();
    property.value = "scale-x";
    field("rules").open = false;
    field("intro").textContent = "비교할 자모를 불러오고 있어요.";
    field("notes").hidden = true;
    field("scope").textContent = "";
    var sheet = new CSSStyleSheet();
    var before = mirror(field("before"), env, env.style);
    var after = mirror(field("after"), env, sheet);
    var request = { env: env, nodes: Array.from(host.querySelectorAll('[part~="jamo"]')), picks: new Map(),
      made: priorEdits(env.records()), manualSlots: manualSlots(), resolvers: new WeakMap(),
      sheet: sheet, before: before, after: after, observer: new MutationObserver(stale) };
    session = request;
    request.observer.observe(host, { childList: true, subtree: true, attributes: true, characterData: true });
    stop("");
    dialog.showModal();
    dialog.querySelector(".studio-traits-inner").scrollTop = 0;
    Promise.all([before.ready, after.ready]).then(function () {
      if (session !== request) { return; }
      if (!env.current() || request.ready === false) { stale(); return; }
      request.ready = true;
      chooseProperty();
    }, function () {
      if (session === request) { stop("미리보기에 필요한 글꼴 스타일을 읽지 못했어요."); }
    });
  }

  apply.addEventListener("click", function () {
    if (!session || !session.ready || !session.css) { return; }
    if (!session.env.current() || session.observer.takeRecords().length) { stale(); return; }
    var records = session.env.records;
    var updates = session.edits.map(function (edit) {
      return { key: edit.row.key, from: edit.row.from, value: edit.value };
    });
    var css = session.css;
    var label = property.selectedOptions[0].textContent + " 함께 바꾸기 · " + updates.length + "개";
    close();
    if (Studio.setCss(css, label)) {
      var record = records().pop();
      if (record) { batches.set(record, updates); }
    }
  });
  field("cancel").addEventListener("click", close);
  dialog.addEventListener("close", function () { if (!dialog.open) { dispose(); } });
  dialog.addEventListener("keydown", function (event) { event.stopPropagation(); });
  property.addEventListener("change", function () { if (session && session.ready) { chooseProperty(); } });
  field("rules").addEventListener("toggle", showReach);
  choices.addEventListener("change", compare);
  number.addEventListener("input", compare);
  color.addEventListener("input", compare);
  Studio.on("load", close);
  Studio.on("page", close);
  Studio.on("mode", close);
  Studio.on("render", stale);
  Studio.traits = { open: open };
})();
