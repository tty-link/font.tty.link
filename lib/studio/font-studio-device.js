/* 기기 한글 글꼴로 만들기 (PLAN-DEVICE-001 P5).
 * 바탕은 기존 디자인의 font 소스, 배치는 layout, 내 편집은 CSS다. 검수판의 이름·판만 디자인 참가자가 보관한다.
 * 보이는 서체·측정값·비교 상태를 프로젝트에 쓰지 않는다. */
(function () {
  "use strict";
  var Studio = window.FontStudio, Design = window.FontStudioDesign, Model = window.FontStudioModel;
  if (!Studio || !Studio.f || !Studio.design || !Design || !Model) { return; }
  var design = Studio.design, host = Studio.host;
  var input = document.querySelector("[data-studio-text]");
  var zoom = document.querySelector("[data-studio-zoom]");
  var names = { system: "system-ui", malgun: "Malgun Gothic", apple: "Apple SD Gothic Neo", noto: "Noto Sans CJK KR" };
  var profiles = { auto: Design.FIXED_PROFILE, gothic: Design.SQUARE_PROFILE, jikgyeol: Design.JIKGYEOL_PROFILE };
  var roles = { initialG: "ᄀ", initialB: "ᄇ", medialA: "ᅡ", finalG: "ᆨ", finalM: "ᆷ" };
  var HANDOFF = "font-kku:device-handoff";

  function $(key) { return document.querySelector("[data-device-" + key + "]"); }
  function own(object, key) { return typeof key === "string" && Object.prototype.hasOwnProperty.call(object, key); }
  function isFont() {
    return design.state.json.mode === "font" && design.state.applied && host.dataset.fyFace === "device";
  }
  function baseFamily() { return (Design.currentFamilies(design.state.json) || {}).base || ""; }
  function preset(family) {
    return Object.keys(names).find(function (key) { return names[key] === family; }) || "custom";
  }
  function roleName(role) {
    if (role === "choseong") { return "초성"; }
    if (/^jung-/.test(role)) { return "중성"; }
    if (/^jong-/.test(role)) { return "받침"; }
    return role === "head" ? "머리 음절" : "자모";
  }

  // 같은 탭에서 '작업실에서 계속'을 눌렀을 때 한 번만 받는다. 서체·CSS 원문·외부 주소는 받지 않는다.
  function validTitle(value) {
    if (!value || value.v !== 1 || value.from !== "device-font" || !Number.isSafeInteger(value.at) ||
        value.at > Date.now() || Date.now() - value.at >= 120000 ||
        !own(names, value.family) || !own(profiles, value.layout) || typeof value.text !== "string" ||
        !value.text.trim() || Array.from(value.text).length > 80 || /[\u0000-\u001f\u007f]/.test(value.text) ||
        !value.edits || typeof value.edits !== "object" || Array.isArray(value.edits)) { return false; }
    return Object.keys(value.edits).every(function (key) {
      var factor = value.edits[key];
      return own(roles, key) && Number.isFinite(factor) && factor >= 0.75 && factor <= 1.2;
    });
  }

  function start(params) {
    var raw, value, note;
    try {
      raw = sessionStorage.getItem(HANDOFF);
      sessionStorage.removeItem(HANDOFF);
      if (raw && raw.length < 4096) { value = JSON.parse(raw); }
    } catch (_) { note = "제목을 받을 수 없어 새 견본을 열었어요."; }
    if (!validTitle(value)) {
      if (raw) { note = "받은 제목이 만료됐거나 형식이 맞지 않아 새 견본을 열었어요."; }
      value = { text: "봄밤", family: "system", layout: "auto", edits: {} };
    } else { note = "제목과 바탕 서체, 자모 배치를 이어받았어요."; }
    var json = Design.withMode(Design.defaultDesign(FontKku.layoutProfiles), "font",
      { families: { base: names[value.family] } }).design;
    json = Design.withLayout(json, profiles[value.layout], FontKku.layoutProfiles).design;
    return { text: params.has("text") ? params.get("text") : value.text, design: { json: json, applied: true },
      layout: value.layout, edits: value.edits, note: note };
  }

  function finish(opening) {
    var css = Studio.css();
    // 사이트에서 고친 다섯 자모도 원래 편집과 같은 규칙으로 넣는다. 다른 음절에서도 같은 자모에 이어진다.
    Object.keys(opening.edits).forEach(function (key) {
      if (opening.edits[key] === 1) { return; }
      var info = { jamo: roles[key], layout: profiles[opening.layout],
        role: key.startsWith("final") ? "final" : key.startsWith("medial") ? "medial" : "initial" };
      var width = String(opening.edits[key]);
      css = Model.setDeclaration(css, "font-kku.jamo", Model.fontScope(Studio.state.fontId) +
        ' [data-jamo="' + info.jamo + '"]', "--fy-jamo-scale-x", width);
      [Design.FIXED_PROFILE, Design.JIKGYEOL_PROFILE].forEach(function (profile) {
        info.layout = profile;
        var target = Model.shapeTarget(Model.parse(css), Studio.state.fontId, info, "scale-x", "jamo");
        css = Model.applyTarget(css, target, width);
      });
    });
    if (css !== Studio.css()) { Studio.setCss(css, "제목에서 고친 자모 너비 가져오기"); }
    Studio.f.show("device");
    $("handoff").hidden = !opening.note;
    $("handoff").textContent = opening.note || "";
  }

  function choose() {
    Studio.timeline.batch("", function () { // 카드 하나 = 되돌리기 한 번
      if (!design.state.applied) { design.setApplied(true); }
      if (design.state.json.mode !== "font") { design.setMode("font", { families: { base: names.system } }); }
    });
    Studio.f.show("device");
    $("family").focus();
  }

  // 알 수 없는 판이나 앞으로 추가할 참가자 형식은 버리지 않고 원본에 그대로 돌려준다.
  var saved = null, trial = null, common = false;
  var token = /^[a-z0-9][a-z0-9.-]{0,63}$/;
  function validRefs(value) {
    if (!value || value.version !== 1 || !Array.isArray(value.refs) || value.refs.length < 1 || value.refs.length > 4) { return []; }
    var seen = new Set(), out = [];
    for (var ref of value.refs) {
      if (!ref || typeof ref.id !== "string" || typeof ref.revision !== "string" || !token.test(ref.id) ||
          !token.test(ref.revision) || seen.has(ref.id)) { return []; }
      seen.add(ref.id);
      out.push({ id: ref.id, revision: ref.revision });
    }
    return out;
  }
  function keyOf(ref) { return ref.id + "@" + ref.revision; }
  function resetViews() { trial = null; common = false; }
  function activeRefs() { return common ? [] : trial || validRefs(saved); }
  design.participant("device", {
    get: function () { return saved; },
    set: function (value) { saved = value; resetViews(); }
  });

  function commit(refs) {
    return design.edit(refs.length ? "서체별 보정판 적용" : "서체 보정 끄기", undefined,
      { participants: { device: refs.length ? { version: 1, refs: refs } : null } });
  }
  function refsOf(snapshot) {
    return snapshot && snapshot.applied && snapshot.json && snapshot.json.mode === "font"
      ? validRefs(snapshot.participants && snapshot.participants.device) : [];
  }

  // 이전 작업실에서 열 사본은 원래 디자인을 extra에 둔다. 배치 판이 같아도 이전 편집기에서
  // 디자인을 고칠 수 있으므로 복구용 사본을 제공한다. 검토한 판만 변환한다. 배치 판이 오르기 전에 저장한
  // 디자인도 런타임이 받는 판이면 같은 사본을 만든다.
  var oldLayouts = { "sebul-cases-v1": ["1", "2"], "sebul-fixed-v1": ["3", "4"], "square-context-v1": ["1"] };
  function canCopyLayout(layout) {
    if (!layout || !own(oldLayouts, layout.profile)) { return false; }
    var current = FontKku.layoutProfiles[layout.profile];
    var known = current && (layout.revision === current.revision || (current.accepts || []).includes(layout.revision));
    return Boolean(known && oldLayouts[layout.profile].includes(layout.revision));
  }
  function canCopy(pkg) {
    var source = pkg && pkg.design, json = source && source.json;
    return Boolean(source && source.applied && json && json.mode === "font" && canCopyLayout(json.layout) &&
      !(pkg.extra && own(pkg.extra, "deviceStudioOriginal")));
  }
  // 0.1.7은 더 높은 배치 판을 거절한 뒤에도 다른 디자인으로 파일을 쓸 수 있다.
  // 파일로 내줄 때만 같은 복구 칸을 쓴다. 작업 중인 묶음·초안·창구와 내용 지문은 그대로 둔다.
  function protectDownload(pkg) {
    if (!canCopy(pkg)) { return pkg; }
    var json = pkg.design.json;
    if (json.layout.revision === oldLayouts[json.layout.profile][0] || !design.validate(json).ok) { return pkg; }
    var extra = Design.clone(pkg.extra || {});
    extra.deviceStudioOriginal = { version: 1, purpose: "layout-recovery", json: Design.clone(json) };
    return Object.assign({}, pkg, { extra: extra });
  }
  function oldCopy(pkg) {
    if (!canCopy(pkg)) { throw new Error("현재 디자인으로는 이전 작업실용 사본을 만들 수 없습니다."); }
    var copy = Design.clone(pkg), json = copy.design.json;
    copy.extra = copy.extra || {};
    copy.extra.deviceStudioOriginal = { version: 1, json: Design.clone(json) };
    json.layout.revision = oldLayouts[json.layout.profile][0];
    delete copy.history;
    delete copy.review;
    delete copy.environment;
    copy.manifest.contentRev = window.FontStudioPackage.contentRev(copy);
    return copy;
  }
  var backup = null, compared = null;
  function backupOf(meta, opened) {
    var origin = meta && meta.extra && meta.extra.deviceStudioOriginal;
    var json = origin && origin.version === 1 && origin.json;
    if (!json || json.mode !== "font" || !canCopyLayout(json.layout) || !design.validate(json).ok) { return null; }
    // 파일이 그대로 돌아오면 중복분만 비운다. 다음에 받을 때는 그때 고친 디자인을 보호한다.
    // 구판용 사본과 모르는 필드는 보관한다. 다른 디자인이 돌아왔다면 복구는 사용자가 선택한다.
    if (origin.purpose === "layout-recovery" && Object.keys(origin).length === 3 &&
        opened && opened.applied && Design.stableJson(opened.json) === Design.stableJson(json)) {
      delete meta.extra.deviceStudioOriginal;
      return null;
    }
    return json;
  }
  function recovery() {
    if (!backup || design.state.json === compared) { return; }
    compared = design.state.json;
    $("recover").hidden = Design.stableJson(backup) === Design.stableJson(compared);
    $("backup-title").textContent = "원래 디자인 · " + (Design.currentFamilies(backup).base || "이 기기의 기본 글꼴") +
      " · " + Design.layoutLabel(backup.layout.profile) + " · " + backup.layout.revision + "판";
  }
  $("keep").addEventListener("click", function () { $("recover").hidden = true; backup = null; });
  $("restore").addEventListener("click", function () {
    if (!backup) { return; }
    if (Studio.sourceDirty() || Design.textState(design.text(), design.state.json).state !== "clean") {
      Studio.message("적용하지 않은 원문이 있습니다. 먼저 원문을 확인하세요.", "warn"); return;
    }
    design.edit("사본의 원래 디자인으로 복구", backup).then(function (result) {
      if (result.ok) { Studio.message("원래 디자인을 복구했습니다. 편집한 CSS와 문장은 그대로입니다."); }
      else { Studio.message("원래 디자인을 복구하지 못했습니다. 편집 원본을 확인하세요.", "warn"); }
    });
  });

  // 기기 서체를 쓰지 않는 작업실에는 확장 모듈과 검사 요청 모두 없다.
  var loading = false, failed = false, bindings = new Map();
  function runtime() { return window.FontKkuDevice; }
  function ready() {
    if (!Studio.need || runtime() || loading || failed) { return; }
    loading = true;
    Studio.need("deviceFit").then(function () {
      loading = false;
      sync();
      if (Studio.review && Studio.page() === "review") { Studio.review.refresh(); }
    }, function () { loading = false; failed = true; sync(); });
  }
  function release(el) {
    var current = bindings.get(el);
    if (!current) { return; }
    bindings.delete(el);
    if (current.stop) { current.stop(); }
    current.api.detach(el);
  }
  // 코어가 글을 바꿀 때 이미 다시 맞춘다. 불러올 판이 바뀌었을 때만 새로 연결한다.
  function bind(el, refs, change) {
    var api = runtime();
    if (!api || !refs) { release(el); return null; }
    var key = refs.map(keyOf).join(","), before = bindings.get(el);
    if (before && before.api === api && before.key === key) { return api.inspect(el); }
    release(el);
    var snapshot, entry = { api: api, key: key };
    try { snapshot = api.attach(el, refs); }
    catch (error) {
      if (error.code !== "DEVICE_FIT_INVALID") { throw error; }
      failed = true;
      return null;
    }
    bindings.set(el, entry);
    if (change) {
      entry.stop = api.subscribe(el, function (result) {
        if (bindings.get(el) === entry) { change(result); }
      });
    }
    return snapshot;
  }

  // 등록은 문서 편집과 분리한다. 검수 근거는 파일 자체의 주장이다. 내용은 이 창의 모듈에만 남는다.
  var filePlates = new Set(), fileEpoch = 0, pending = null, registryKey = "";
  function fileStatus(message, error) {
    $("file-status").textContent = message;
    $("file-status").dataset.tone = error ? "warn" : "info";
  }
  function discard() {
    fileEpoch++;
    pending = null;
    $("pending").hidden = true;
    $("evidence").replaceChildren();
    $("file").value = "";
  }
  function describeTable(t) {
    var info = document.createElement("dl"), source = t.source, evidence = t.evidence;
    function row(title, value) {
      var term = document.createElement("dt"), text = document.createElement("dd");
      term.textContent = title;
      text.textContent = value;
      info.append(term, text);
    }
    row("보정판", t.label + " · " + keyOf(t));
    row("바탕 서체", source.request + " · 요청 굵기 " + source.weight + " · 측정 굵기 " + source.measuredWeight);
    row("자모 배치", Design.layoutLabel(t.layout.profile) + " · " + t.layout.revision + "판");
    row("글자 크기", t.sizes.join(", ") + " px");
    row("적용 조건", t.cases.map(caseName).join(" / ") + " · 표시 자모 " + t.coverage.length + "개 · 규칙 " + t.rules.length + "개");
    row("검수 기록", evidence.review + " · " + evidence.method);
    row("검수 범위", evidence.scope);
    row("대조 기준", evidence.controls);
    row("다시 검수", evidence.recheck);
    return info;
  }
  function registry(entries) {
    $("file").disabled = !runtime() || failed;
    if (!$("files").open || !runtime()) { return; }
    var key = JSON.stringify(entries.map(keyOf));
    if (key === registryKey) { return; }
    registryKey = key;
    var panel = $("registry");
    panel.replaceChildren();
    entries.forEach(function (entry) {
      var id = keyOf(entry), local = filePlates.has(id);
      var more = document.createElement("details"), title = document.createElement("summary");
      title.textContent = (local ? "파일에서 등록 · " : "미리 등록됨 · ") + entry.label + " · " + id;
      more.append(title, describeTable(runtime().table(entry.id, entry.revision)));
      if (local) {
        var button = document.createElement("button");
        button.type = "button";
        button.dataset.deviceUnregister = id;
        button.textContent = "이 창에서 등록 해제";
        button.addEventListener("click", function () {
          if (filePlates.delete(id)) { runtime().unregister(entry.id, entry.revision); }
          if (trial && trial.some(function (item) { return keyOf(item) === id; })) { resetViews(); }
          sync();
          var kept = validRefs(saved).some(function (item) { return keyOf(item) === id; });
          fileStatus(kept ? "등록을 해제했습니다. 보정판의 이름과 버전, 내 편집은 남고 공통 맞춤으로 보입니다." :
            "등록을 해제했습니다. 저장할 디자인은 그대로입니다.");
          $("file").focus();
        });
        more.appendChild(button);
      }
      panel.appendChild(more);
    });
  }
  $("files").addEventListener("toggle", function () {
    if (!$("files").open) { discard(); fileStatus(""); }
    else if (runtime()) { options(); }
  });
  $("file").addEventListener("change", async function () {
    var file = this.files[0];
    discard();
    var epoch = fileEpoch;
    if (!file || !runtime()) { return; }
    if (file.size > 2 * 1024 * 1024) { fileStatus("2 MB 이내의 보정판 JSON 파일을 선택하세요.", true); return; }
    fileStatus("보정판 형식을 확인하고 있어요.");
    var table;
    try { table = JSON.parse(await file.text()); }
    catch (_) {
      if (epoch === fileEpoch) { fileStatus("보정판 JSON을 읽을 수 없습니다.", true); }
      return;
    }
    if (epoch !== fileEpoch) { return; }
    var check = runtime().validate(table);
    if (!check.ok) {
      var message = check.errors[0].path === "evidence" ? "검수를 마친 파일만 등록할 수 있어요." :
        "이 작업실에서 쓸 수 없는 판입니다. " + check.errors[0].message.slice(0, 200);
      fileStatus(message, true);
      return;
    }
    if (runtime().table(table.id, table.revision)) { fileStatus("이름과 버전이 같은 판이 이미 등록되어 있어요.", true); return; }
    var known = validRefs(saved).some(function (item) { return keyOf(item) === keyOf(table); });
    pending = table;
    $("pending").hidden = false;
    $("evidence").replaceChildren(describeTable(table));
    fileStatus(known ? "이 작업에 저장한 판입니다. 등록하면 확인된 글자에 보정이 다시 적용됩니다." :
      "등록할 판의 검수 기록을 확인하세요.");
  });
  $("discard").addEventListener("click", function () { discard(); fileStatus(""); $("file").focus(); });
  $("register").addEventListener("click", function () {
    if (!pending || !runtime()) { return; }
    var ref;
    try { ref = runtime().register(pending); }
    catch (err) { discard(); fileStatus("등록할 수 없습니다. " + err.message, true); return; }
    filePlates.add(keyOf(ref));
    registryKey = "";
    discard();
    sync();
    if (validRefs(saved).some(function (entry) { return keyOf(entry) === keyOf(ref); })) {
      fileStatus("저장해 둔 판을 다시 연결했습니다. 위에서 글자마다 적용한 결과를 확인하세요.");
    } else if (offered.some(function (entry) { return keyOf(entry) === keyOf(ref); })) {
      fileStatus("이 창에 등록했습니다. 위에서 새 판을 골라 미리 볼 수 있어요.");
    } else {
      fileStatus("이 창에 등록했습니다. 바탕 서체와 자모 배치가 맞아야 선택할 수 있어요.");
    }
    $("file").focus();
  });

  function requestedFamilies() {
    // 제일 앞이 이름을 정한 서체여야 다음 바탕의 검수판도 고를 수 있다.
    var first = baseFamily();
    if (!first || /^(?:serif|sans-serif|monospace|cursive|fantasy|system-ui|ui-.*|math|emoji|fangsong)$/i.test(first)) { return []; }
    var node = host.querySelector('[part~="jamo"]');
    var family = node ? getComputedStyle(node, "::before").fontFamily : "";
    var result = [first];
    family.split(",").forEach(function (name) {
      var clean = name.trim().replace(/^["']|["']$/g, "");
      if (clean && !result.includes(clean)) { result.push(clean); }
    });
    return result;
  }

  var offered = [], chooserKey = "";
  function offerSizes(refs) {
    var tables = offered.filter(function (item) {
      return refs.some(function (ref) { return keyOf(item) === keyOf(ref); });
    });
    var sizes = tables.length && tables.length === refs.length ? tables[0].sizes.filter(function (size) {
      return size >= Number(zoom.min) && size <= Number(zoom.max) && (size - Number(zoom.min)) % Number(zoom.step) === 0 &&
        tables.every(function (table) { return table.sizes.includes(size); });
    }) : [];
    $("sizes").hidden = !sizes.length;
    if (!sizes.length) { return; }
    var list = $("size");
    if (list.dataset.sizes !== sizes.join(",")) {
      list.dataset.sizes = sizes.join(",");
      list.replaceChildren(new Option("검수한 크기 선택", ""));
      list.firstChild.disabled = true;
      sizes.sort(function (a, b) { return a - b; }).forEach(function (value) { list.add(new Option(value + "px", String(value))); });
    }
    list.value = sizes.includes(Number(zoom.value)) ? zoom.value : "";
  }
  $("size").addEventListener("change", function () {
    if (this.value) {
      zoom.value = this.value;
      zoom.dispatchEvent(new Event("input", { bubbles: true }));
    }
  });
  zoom.addEventListener("input", function () { if (isFont()) { sync(); } });

  function options() {
    var registered = runtime() ? runtime().list() : [];
    filePlates.forEach(function (id) {
      if (!registered.some(function (entry) { return keyOf(entry) === id; })) { filePlates.delete(id); }
    });
    registry(registered);
    var families = registered.length ? requestedFamilies() : [], layout = host.dataset.fyLayout, profile = FontKku.layoutProfiles[layout];
    offered = registered.filter(function (table) {
      return families.includes(table.source.request) && table.layout.profile === layout && profile &&
        String(table.layout.revision) === String(profile.revision);
    }).sort(function (a, b) {
      return families.indexOf(a.source.request) - families.indexOf(b.source.request);
    });
    if (!offered.some(function (entry) { return entry.source.request === families[0]; })) { offered = []; }
    var refs = validRefs(saved);
    var reviewable = trial || refs;
    offerSizes(reviewable);
    $("setup").hidden = !saved && !offered.length;
    $("clear").hidden = !saved;
    $("compare").hidden = !reviewable.length;
    $("compare").setAttribute("aria-pressed", String(common));
    $("compare").textContent = common ? "비교 마치기" : "공통 맞춤과 비교";
    $("apply").hidden = $("cancel").hidden = !trial;
    $("apply").textContent = trial && !trial.length ? "공통 맞춤으로 적용" : "보고 있는 판으로 적용";
    $("apply").disabled = common || Boolean(trial && trial.some(function (ref) {
      return !offered.some(function (entry) { return keyOf(entry) === keyOf(ref); });
    }));
    $("saved").textContent = refs.length ? "저장할 판 · " + refs.map(keyOf).join(" → ") +
      "  ·  새 판을 적용하면 글자별 편집을 다시 확인하세요." : saved ?
      "이 작업실이 읽지 못하는 형식입니다. 원래 설정을 보관했어요." : "현재 공통 맞춤을 사용해요.";
    var key = JSON.stringify([offered.map(keyOf), reviewable.map(keyOf)]);
    if (key === chooserKey) { return; }
    chooserKey = key;
    var rows = $("tables"), focus = document.activeElement;
    var first = families[0];
    var active = rows.contains(focus) && focus.dataset.request;
    rows.replaceChildren();
    Array.from(new Set(offered.map(function (entry) { return entry.source.request; }))).forEach(function (request) {
      var label = document.createElement("label"), select = document.createElement("select");
      label.append(request);
      select.dataset.request = request;
      select.add(new Option("공통 맞춤", ""));
      offered.filter(function (entry) { return entry.source.request === request; }).forEach(function (entry) {
        var selected = reviewable.some(function (ref) { return keyOf(ref) === keyOf(entry); });
        select.add(new Option(entry.label + " · " + entry.source.weight + " · " + entry.revision, keyOf(entry), false, selected));
      });
      select.disabled = request !== first && !(rows.querySelector("select") || {}).value;
      label.appendChild(select);
      rows.appendChild(label);
      if (request === active && !select.disabled) { select.focus(); }
    });
  }

  $("tables").addEventListener("change", function () {
    var next = [], controls = $("tables").querySelectorAll("select");
    if (controls.length && controls[0].value) {
      controls.forEach(function (select) {
        var table = offered.find(function (item) { return keyOf(item) === select.value; });
        if (table) { next.push({ id: table.id, revision: table.revision }); }
      });
    }
    if (next.length && !validRefs({ version: 1, refs: next }).length) {
      Studio.message("같은 보정판의 여러 판을 동시에 고를 수 없습니다. 서로 다른 판을 순서대로 네 개까지 고르세요.", "warn");
      chooserKey = "";
    } else {
      trial = Design.stableJson(next) === Design.stableJson(validRefs(saved)) ? null : next;
      common = false;
    }
    sync();
  });
  $("apply").addEventListener("click", function () {
    if (!trial || common) { return; }
    commit(trial);
  });
  $("clear").addEventListener("click", function () { commit([]); });
  $("cancel").addEventListener("click", function () { resetViews(); sync(); });
  $("compare").addEventListener("click", function () { common = !common; sync(); });
  // 새 이름으로 만들거나 CSS에서 글꼴을 교체했을 때 다른 글꼴의 원문을 끼우지 않는다.
  var originalCss = null, originalFont = null;
  function sameSource() {
    var css = Studio.state.original;
    if (!css) { return null; }
    if (originalCss !== css) {
      var doc = Model.parse(css);
      originalFont = Model.scopeFontIds(doc)[0] || Model.readMetadata(doc)["font-id"] || "untitled";
      originalCss = css;
    }
    return Studio.state.fontId === originalFont ? css : null;
  }
  $("reset").addEventListener("click", function () {
    var css = sameSource();
    if (!Studio.sourceDirty() && css && Studio.css() !== css) {
      Studio.setCss(css, "이번에 고친 CSS 되돌리기");
    } else if (Studio.sourceDirty()) { Studio.message("적용하지 않은 CSS가 있습니다. 원문을 먼저 확인하세요.", "warn"); }
  });

  // 확인할 수 있는 것만 말한다. 요청한 서체와 실제로 확인한 조건은 별개다.
  var reasons = new Map([
    ["missing-table", "저장한 보정판을 불러올 수 없어요."],
    ["module", "보정 기능을 불러올 수 없어요."],
    ["bounds", "조정한 모양이 배치 칸을 벗어나요."],
    ["layout", "글꼴 모양이나 배치판이 달라요."],
    ["depth", "자모를 나누는 방법이 달라요."],
    ["material", "이 재료는 보정 대상에 들지 않아요."],
    ["source", "요청한 서체 또는 순서와 맞지 않아요."],
    ["weight", "글자 굵기가 검수 조건과 달라요."],
    ["size", "검수한 크기를 벗어났어요."],
    ["style", "검수한 글자 꼴과 달라요."],
    ["unmeasured", "글자 크기와 위치를 확인할 수 없어요."],
    ["unsupported", "검수한 범위에 들지 않아요."],
    ["local", "요청한 서체를 확인할 수 없어요."],
    ["outside", "화면의 자모가 검수한 모양과 달라요."],
    ["ambiguous", "어떤 서체가 쓰였는지 분명하지 않아요."]
  ]);
  function status(item) {
    if (!item) { return "공통 맞춤"; }
    if (item.status === "pending") { return "서체를 준비하고 있어요."; }
    if (item.status === "applied") { return "보정 적용" + (item.ref ? " · " + keyOf(item.ref) : ""); }
    if (item.status === "unchanged") { return "검수한 글자예요. 더할 조정은 없어요."; }
    if (item.status === "unavailable") { return reasons.get(item.reason) || "글자 모양을 잴 수 없어요."; }
    return (reasons.has(item.reason) ? reasons.get(item.reason) + " " : "") + "공통 맞춤";
  }
  function caseName(direction) {
    var place = /^bottom:/.test(direction) ? "가로 모음" : /^right:/.test(direction) ? "세로 모음" : "합자 모음";
    var shape = /:none$/.test(direction) ? "받침 없음" : /:single$/.test(direction) ? "홑받침" : "겹받침";
    return place + " · " + shape;
  }
  function unicode(ch) {
    return ch ? ch + " (U+" + ch.codePointAt(0).toString(16).toUpperCase().padStart(4, "0") + ")" : "확인할 수 없음";
  }
  function drawn(node) {
    if (!node || node.hasAttribute("data-fy-leaves") || node.hasAttribute("data-fy-glyph-mapped")) { return ""; }
    try { return JSON.parse(node.style.getPropertyValue("--fy-face-glyph")); } catch (_) { return ""; }
  }

  function report(snapshot) {
    var glyphs = snapshot && snapshot.glyphs || [];
    $("reasons").hidden = !glyphs.length || !activeRefs().length;
    var body = $("report");
    if (!$("reasons").open || $("reasons").hidden) { body.replaceChildren(); return; }
    var fragment = document.createDocumentFragment();
    glyphs.forEach(function (glyph) {
      var row = document.createElement("p");
      row.textContent = glyph.source + " · " + status(glyph) + " · " + glyph.parts.map(function (part) {
        return roleName(part.role) + " " + (part.drawn || "확인 불가") + (part.rules.length ? " (" + part.rules.join(", ") + ")" : "");
      }).join(" / ");
      fragment.append(row);
    });
    body.replaceChildren(fragment);
  }
  function summary(snapshot) {
    if (!snapshot) { return ""; }
    if (snapshot.status !== "partial") { return status(snapshot); }
    var adjusted = snapshot.glyphs.filter(function (glyph) { return glyph.status === "applied"; });
    if (adjusted.length === 1) { return "‘" + adjusted[0].source + "’에 서체 보정을 더했어요."; }
    if (adjusted.length) { return "‘" + adjusted[0].source + "’ 등 " + adjusted.length + "글자에 서체 보정을 더했어요."; }
    return "글자마다 맞춤 상태가 달라요.";
  }
  function notice(snapshot) {
    var family = baseFamily();
    var requested = family === names.system ? "브라우저가 이 기기에서 글꼴을 골라요." :
      (family === names.malgun ? "맑은 고딕" : family) + " 우선 · 다른 글꼴로 보일 수 있어요.";
    var line = "";
    if (common) { line = "비교 중 · 서체 보정만 잠시 껐어요. 내 편집은 그대로예요."; }
    else if (saved && !validRefs(saved).length && !trial) { line = "저장한 설정을 읽을 수 없어 공통 맞춤으로 열었어요."; }
    else if (failed) { line = "보정 기능을 불러올 수 없어 공통 맞춤으로 열었어요."; }
    else if (snapshot && (activeRefs().length || ["pending", "unavailable", "partial"].includes(snapshot.status))) {
      line = summary(snapshot);
    } else if (snapshot && snapshot.glyphs.length && snapshot.glyphs.every(function (g) { return g.reason === "ready"; })) {
      line = "공통 맞춤 ·";
    }
    if (trial && !common) { line = "미리보기 중 · 아직 적용하지 않았어요. " + line; }
    $("retry").hidden = !failed || Boolean(runtime());
    $("message").textContent = [line, requested].filter(Boolean).join(" ");
    report(snapshot);
    inspect(snapshot);
  }

  var manualNames = { dx: "가로 이동", dy: "세로 이동", size: "크기", "scale-x": "너비", "scale-y": "높이", rotate: "회전",
    weight: "굵기", stroke: "획", clip: "자르기", top: "세로 위치", left: "가로 위치" };
  var rangeNames = { jamo: "같은 자모", "case": "같은 짜임", ctx: "문맥", syl: "이 글자", shape: "손 보정" };
  function comparisonCss() {
    var source = Studio.state.pristine;
    return source && source.id === Studio.state.fontId ? source.css : sameSource();
  }
  var comparedCss = null, comparedDoc = null;
  function myValues(node) {
    // 바탕 CSS에 원래 들어 있던 문맥별 조정은 내 편집에서 제외한다.
    var css = comparisonCss();
    if (!css) { return "비교할 바탕 CSS가 없어요."; }
    if (css === Studio.css()) { return "이 자모에 별도로 더한 값 없음"; }
    if (comparedCss !== css) { comparedCss = css; comparedDoc = Model.parse(css); }
    var original = Model.createResolver(comparedDoc, node, host);
    var resolver = Model.createResolver(Studio.doc(), node, host), output = [];
    Object.keys(rangeNames).forEach(function (scope) {
      var values = [];
      Object.keys(manualNames).forEach(function (name) {
        var key = "--fy-" + scope + "-" + name;
        var winner = resolver.lookup(key), start = original.lookup(key);
        if ((winner && winner.value) !== (start && start.value)) {
          values.push(manualNames[name] + " " + (winner ? winner.value : "지움"));
        }
      });
      if (values.length) { output.push(rangeNames[scope] + " · " + values.join(", ")); }
    });
    return output.join(" / ") || "이 자모에 별도로 더한 값 없음";
  }
  function inspect(snapshot) {
    var node = Studio.selected();
    $("diagnose").hidden = $("selection").hidden = !node || !isFont();
    if ($("selection").hidden) { return; }
    var root = node.closest('[part="glyph"]'), source = root.dataset.source, role = node.dataset.fyRole;
    var glyph = snapshot && snapshot.glyphs.find(function (row) { return row.index === Studio.state.selection.glyph && row.source === source; });
    var part = glyph && glyph.parts.find(function (item) { return item.role === role && item.jamo === node.dataset.jamo; });
    var drawnText = part && part.drawn || drawn(node);
    $("part").textContent = "‘" + source + "’의 " + roleName(role) + " · " + unicode(node.dataset.jamo);
    $("drawn").textContent = unicode(drawnText) + (part && part.weight ? " · 요청 굵기 " + part.weight : "") +
      (part && part.measuredWeight ? " · 측정 기준 " + part.measuredWeight : "");
    var direction = glyph && glyph.case || (FontKku.decomposeGlyph(source)?.topology?.placementKey || "");
    $("position").textContent = Design.layoutLabel(host.dataset.fyLayout) +
      (direction ? " · " + caseName(direction) : "") + (node.dataset.fyPos ? " (" + node.dataset.fyPos + ")" : "");
    var adjustment = part && part.adjust;
    $("applied").textContent = !activeRefs().length ? "공통 맞춤" :
      (glyph ? status(glyph) : "적용 근거 없음") + (adjustment ?
        " · " + part.rules.join(", ") + " · 이동 " + adjustment.dx + ", " + adjustment.dy +
        " em · 배율 " + adjustment.sx + " × " + adjustment.sy : "");
    $("manual").textContent = myValues(node);
  }

  // 보정 전후에는 같은 CSS를 쓴다. 별도로 바탕의 편집 전 CSS가 있을 때 ‘내 편집’ 칸을 한 칸 더 놓는다.
  var deck = document.createElement("div");
  deck.className = "studio-device-deck";
  var cards = {}, timer = null, reviewText = "", scope = null, pristineSheet = new CSSStyleSheet(), lastCss = "";
  function card(key, title, source, size, refs, pristine) {
    var item = cards[key];
    if (!item) {
      var box = document.createElement("div");
      box.dataset.deviceCard = key;
      var label = document.createElement("strong"), stage = document.createElement("div");
      var note = document.createElement("small");
      note.hidden = true;
      box.append(label, stage, note);
      deck.appendChild(box);
      item = cards[key] = { box: box, label: label, stage: stage, note: note };
      if (key !== "original") {
        var shadow = stage.attachShadow({ mode: "open" });
        var link = document.createElement("link");
        link.rel = "stylesheet"; link.href = Studio.coreHref();
        item.host = document.createElement("font-kku");
        item.host.setAttribute("wrap-unit", "glyph");
        item.host.setAttribute("data-studio-host", "");
        shadow.append(link, item.host);
        item.root = shadow;
        link.addEventListener("load", function () { if (!box.hidden && box.isConnected) { scheduleCards(); } });
      }
    }
    item.label.textContent = title;
    item.box.hidden = false;
    item.stage.style.fontSize = size + "px";
    if (!item.host) {
      var first = host.querySelector('[part~="jamo"]');
      item.stage.style.fontFamily = first ? getComputedStyle(first, "::before").fontFamily : "";
      item.stage.textContent = source;
      return;
    }
    if (pristine) {
      if (item.current) { Studio.removePreviewRoot(item.root); item.current = false; }
      item.root.adoptedStyleSheets = [pristineSheet];
    } else if (!item.current) {
      Studio.addPreviewRoot(item.root); item.current = true;
    }
    var child = item.host;
    child.setAttribute("size", size + "px");
    child.setAttribute("font", Studio.state.fontId || "untitled");
    child.style.cssText = host.style.cssText;
    if (Studio.glyphs) { Studio.glyphs.applyPreviewOptions(child); }
    FontKku.render(child, { text: source });
    function describe(detail) {
      item.note.hidden = !refs.length;
      item.note.textContent = refs.length ? summary(detail) || "공통 맞춤" : "";
      if (detail) { item.box.dataset.deviceStatus = detail.status; } else { delete item.box.dataset.deviceStatus; }
    }
    describe(bind(child, refs.length ? refs : null, describe));
  }
  function hideCard(key) {
    var item = cards[key];
    if (!item || item.box.hidden) { return; }
    item.box.hidden = true;
    if (item.host) { release(item.host); }
    if (item.current) { Studio.removePreviewRoot(item.root); item.current = false; }
  }
  function stopCards() {
    clearTimeout(timer); timer = null;
    Object.keys(cards).forEach(hideCard);
    deck.remove();
  }
  function mountPoint() {
    if (!isFont()) { return null; }
    if (Studio.page() === "review" && $("review").open) { return $("review-mount"); }
    return scope && Studio.page() === "design" ? $("design-mount") : null;
  }
  function paintCards() {
    timer = null;
    var point = mountPoint();
    if (!point) { stopCards(); return; }
    if (scope) { scope.work(); }
    if (deck.parentNode !== point) { point.appendChild(deck); }
    var review = Studio.page() === "review";
    var source = review ? reviewText : input.value;
    var size = review ? 48 : parseFloat(getComputedStyle(host).fontSize) || 48;
    var refs = review ? validRefs(saved) : trial || validRefs(saved);
    var original = Studio.state.pristine;
    var before = comparisonCss();
    var edited = Boolean(before && before !== Studio.css());
    deck.toggleAttribute("data-device-short", Boolean(edited || refs.length) && Array.from(source).length * size < 220);
    if (edited && before !== lastCss) {
      lastCss = before;
      pristineSheet.replaceSync(Model.previewCss(before, Studio.state.baseUrl));
    }
    card("original", "원래 글자", source, size, []);
    card("common", "공통 맞춤" + (edited && !original ? " · 열었을 때" : ""), source, size, [], edited);
    if (refs.length) { card("adjusted", "선택한 서체 보정", source, size, refs, edited); } else { hideCard("adjusted"); }
    if (edited) { card("edited", "내 편집 포함", source, size, refs); } else { hideCard("edited"); }
  }
  function scheduleCards() {
    clearTimeout(timer);
    if (!mountPoint()) { stopCards(); return; }
    timer = setTimeout(paintCards, 65);
  }
  function activate(ctx) { scope = ctx; scheduleCards(); }
  function deactivate() { scope = null; stopCards(); }
  Studio.f.mount("device", { label: "기기 글꼴 비교", modes: ["font"], activate: activate, deactivate: deactivate });
  design.addBusy(function () {
    if (timer !== null) { return true; }
    return Boolean(last && bindings.has(host) && last.reason !== "hidden" &&
      (last.status === "pending" || last.status === "partial" && last.glyphs.some(function (row) { return row.status === "pending"; })));
  });

  // 검수 첫 화면·비교 기준·다시 검수 판정도 저장한 판을 쓴다. 잠깐 본 판은 넘어가지 않는다.
  var reviewHosts = new Set();
  function reviewHost(el, snapshot, notify) {
    var refs = snapshot === undefined ? (isFont() ? validRefs(saved) : []) : refsOf(snapshot);
    if (!refs.length) { reviewHosts.delete(el); release(el); return null; }
    if (!runtime()) { ready(); return null; }
    reviewHosts.add(el);
    return bind(el, refs, notify);
  }
  function endReview() {
    reviewHosts.forEach(release);
    reviewHosts.clear();
    if (deck.parentNode === $("review-mount")) { stopCards(); }
  }
  // 판정에는 크기마다 실제 적용한 역할과 규칙만 남긴다. 자모 측정값은 이 창 밖에 쓰지 않는다.
  function reviewReference(source, samples) {
    var refs = refsOf(source);
    if (!refs.length || !source.json.layout) { return null; }
    var api = runtime(), layout = source.json.layout, tables = api ? api.list() : [];
    var sizes = samples.map(function (sample) {
      var view = api && api.inspect(sample.host), uses = new Map(), reasons = new Set();
      var rows = view && view.glyphs || [], applied = 0;
      if (!view || view.status === "off") { reasons.add("module"); }
      rows.forEach(function (glyph) {
        if (glyph.reason !== "ready") { reasons.add(glyph.reason); }
        if (!glyph.ref || glyph.status !== "applied") { return; }
        applied++;
        var table = tables.find(function (item) { return keyOf(item) === keyOf(glyph.ref); });
        glyph.parts.forEach(function (part) {
          if (!part.adjust && !(table && table.baseFit === "weight")) { return; }
          var id = glyph.ref.id, key = id + ":" + part.role;
          if (!uses.has(key)) { uses.set(key, { id: id, role: part.role, count: 0, rules: [] }); }
          var row = uses.get(key);
          row.count++;
          part.rules.forEach(function (rule) { if (!row.rules.includes(rule)) { row.rules.push(rule); } });
        });
      });
      return { size: sample.size, applied: applied, total: rows.length, reasons: Array.from(reasons), uses: Array.from(uses.values()) };
    });
    return { version: 1, refs: refs, layout: { profile: layout.profile, revision: layout.revision }, sizes: sizes };
  }
  function reviewChanged(source, previous) {
    var refs = refsOf(source);
    if (!refs.length || !previous) { return Boolean(previous || refs.length); }
    var layout = source.json.layout;
    if (!layout || layout.profile !== previous.layout.profile || layout.revision !== previous.layout.revision) { return true; }
    return refs.map(keyOf).join(",") !== previous.refs.map(keyOf).join(",");
  }
  function observation(row) {
    return row.size + "px · " + (row.applied ? row.total + "글자 중 " + row.applied + "글자 보정" : "보정 미적용") +
      (row.reasons.length ? " · " + row.reasons.map(function (key) {
        return reasons.get(key) || (key === "pending" ? "서체를 준비하고 있어요." : "공통 맞춤");
      }).join(" ") : "");
  }
  function showProof(now, previous) {
    $("proof").hidden = !now && !previous;
    if ($("proof").hidden) { return; }
    var row = now && now.sizes.find(function (item) { return item.size === 48; });
    $("proof-title").textContent = "크기별 서체 보정 · " + (row ? observation(row) : "이전 판정 기록");
    var panel = $("proof-list");
    panel.replaceChildren();
    function append(info, heading) {
      if (!info) { return; }
      var title = document.createElement("strong");
      title.textContent = heading + " · " + Design.layoutLabel(info.layout.profile) + " " + info.layout.revision +
        "판 · " + info.refs.map(keyOf).join(" → ");
      panel.append(title);
      info.sizes.forEach(function (size) {
        var line = document.createElement("p");
        line.textContent = observation(size);
        panel.append(line);
        size.uses.forEach(function (item) {
          var source = info.refs.find(function (ref) { return item.id === ref.id; });
          var detail = document.createElement("p");
          detail.textContent = "↳ " + keyOf(source) + " · " + roleName(item.role) + " " + item.count + "개 · " +
            (item.rules.join(", ") || "요청한 굵기로 맞춤");
          panel.append(detail);
        });
      });
    }
    append(now, "지금 모습");
    append(previous, "판정 당시");
  }
  function previewReview(text) {
    reviewText = text;
    $("review").hidden = !isFont();
    scheduleCards();
  }
  $("review").addEventListener("toggle", scheduleCards);

  var last = null;
  function refreshNotice(snapshot) {
    last = snapshot;
    options();
    notice(snapshot);
  }
  function sync() {
    recovery();
    var enabled = isFont();
    $("controls").hidden = !enabled;
    $("diagnose").hidden = $("selection").hidden = true;
    $("review").hidden = !enabled;
    if (!enabled) {
      resetViews();
      last = null;
      release(host);
      endReview();
      stopCards();
      return;
    }
    ready();
    $("family").value = preset(baseFamily());
    $("layout").value = host.dataset.fyLayout || "";
    var original = sameSource();
    $("reset").hidden = $("reset-note").hidden = !original || original === Studio.css();
    if (Studio.page() === "design" || Studio.page() === "edit") {
      refreshNotice(bind(host, activeRefs(), refreshNotice));
    } else {
      release(host);
    }
    scheduleCards();
  }

  $("retry").addEventListener("click", function () { failed = false; this.hidden = true; ready(); });
  function dismissHandoff() { $("handoff").hidden = true; }
  input.addEventListener("input", dismissHandoff);
  $("family").addEventListener("change", function () {
    dismissHandoff();
    var choice = $("family").value;
    if (!own(names, choice)) {
      $("family").value = preset(baseFamily());
      Studio.setPage("design");
      design.fold(true);
      var field = document.querySelector("[data-design-family]");
      field.focus(); field.select();
      return;
    }
    var families = Design.currentFamilies(design.state.json);
    families.base = names[choice];
    design.setMode("font", { families: families });
  });
  $("layout").addEventListener("change", function () {
    dismissHandoff();
    if (!design.setLayout(this.value)) {
      $("layout").value = host.dataset.fyLayout || "";
      Studio.setPage("design");
      design.fold(true);
      document.querySelector("[data-design-mismatch]").scrollIntoView({ block: "center" });
    }
  });
  $("controls").addEventListener("click", function (event) {
    var button = event.target.closest("[data-device-example]");
    if (!button) { return; }
    input.value = button.dataset.deviceExample;
    input.dispatchEvent(new Event("input", { bubbles: true }));
    if (button.hasAttribute("data-device-final")) {
      Studio.setPage("edit");
      var coda = host.querySelector('[data-jamo="ᆨ"]');
      if (coda) {
        Studio.select(coda);
        Studio.setScope("glyph");
        document.querySelector("[data-studio-preview]").focus();
      }
    }
  });
  var returnPage = "design";
  $("view").addEventListener("click", function () {
    returnPage = Studio.page();
    Studio.setPage("design");
    Studio.f.show("device");
    clearTimeout(timer);
    paintCards();
    $("design-mount").focus({ preventScroll: true });
    var long = $("design-mount").getBoundingClientRect().height >= window.innerHeight * 0.8;
    $("design-mount").scrollIntoView({ block: long ? "start" : "center" });
  });
  $("back").addEventListener("click", function () {
    Studio.setPage(returnPage);
    input.focus({ preventScroll: true });
    input.scrollIntoView({ block: "center" });
    returnPage = "design";
  });
  $("diagnose").addEventListener("click", function () {
    $("selection").focus({ preventScroll: true });
    $("selection").scrollIntoView({ block: "start" });
  });
  $("reasons").addEventListener("toggle", function () { report(last); });
  $("use").addEventListener("click", function () { if (Studio.use) { Studio.use.open(); } });

  Studio.on("render", sync);
  Studio.on("select", function () { if (isFont()) { inspect(last); } });
  Studio.on("page", function () { resetViews(); sync(); });
  Studio.on("load", function (info) {
    if (!info.design && info.packageMeta) { saved = null; }
    backup = backupOf(info.packageMeta, info.design);
    compared = null;
    $("recover").hidden = true;
    returnPage = "design";
    $("handoff").hidden = true;
    discard();
    fileStatus("");
    resetViews();
    sync();
  });
  design.on("change", function () { resetViews(); sync(); });
  Studio.device = { start: start, finish: finish, choose: choose, refsOf: refsOf, canCopy: canCopy, oldCopy: oldCopy,
    protectDownload: protectDownload,
    reviewHost: reviewHost, reviewReference: reviewReference, reviewChanged: reviewChanged, showProof: showProof,
    previewReview: previewReview, endReview: endReview, comparing: function () { return common || Boolean(trial); } };
  if (Studio.doc()) { sync(); }
})();
