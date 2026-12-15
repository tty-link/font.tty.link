/* ENGINE E5. 나눠서 비교 — 견본 한 글자에만 기존 composition 설정을 적용한다.
 * 입력·편집 이력·실제 미리보기·글꼴 CSS를 쓰지 않는다. 이 파일은 단추를 눌러야 읽힌다. */
(function () {
  "use strict";
  var Studio = window.FontStudio;
  var Kku = window.FontKku;
  var Util = window.FontStudioUtil;
  var picker = Studio.composition;
  var dialog = document.querySelector("[data-splits-dialog]");
  var find = function (key) { return dialog.querySelector("[data-splits-" + key + "]"); };
  var letter = find("letter");
  var preset = find("preset");
  var axes = Array.from(dialog.querySelectorAll("[data-splits-axis]"));
  var sides = Array.from(dialog.querySelectorAll("[data-splits-side]"));
  var roots = [];
  var lease = null;
  var env = null;
  var timer = null;
  var pageAxes = ["--fy-composition", "--fy-vowel-depth", "--fy-coda-depth", "--fy-jamo-depth", "--fy-split-fit"];

  function spec() {
    var value = {};
    axes.forEach(function (select) { value[select.dataset.splitsAxis] = select.value; });
    return value;
  }

  function choosePreset() {
    var value = picker.normalize(preset.value);
    axes.forEach(function (select) { select.value = value[select.dataset.splitsAxis]; });
    draw();
  }

  function release() {
    clearTimeout(timer);
    roots.forEach(function (root) {
      var host = root.querySelector("font-kku");
      if (host) { host.remove(); }
    });
    if (lease) { lease.release(); lease = null; }
  }

  function relevant(axis) {
    var syllable = Util.decompose(letter.value);
    if (!syllable) { return false; }
    if (axis === "vowel") { return window.FontStudioDesign.COMPOUND_MEDIALS.indexOf(syllable.medial) >= 0; }
    if (axis === "coda") { return syllable.final && Util.CHO.indexOf(syllable.final) < 0; }
    return true;
  }

  function clear() {
    release();
    roots.forEach(function (root) { Studio.removePreviewRoot(root); });
    roots = [];
    env = null;
    letter.replaceChildren();
    find("body").hidden = true;
  }

  function refuse(message) {
    clear();
    find("alert").textContent = message;
    find("alert").hidden = false;
  }

  function unavailable() {
    var info = Kku.fontInfo(Studio.host);
    if (!Studio.ready() || !info || !info.loaded || info.designStatus || info.jamoSetStatus) {
      return "글꼴과 재료가 준비되면 다시 열어 주세요.";
    }
    var useDesign = picker.current().where === "design";
    if (info.design !== (useDesign ? Studio.design.name() : null)) {
      return "지금 적용된 디자인을 확인할 수 없습니다. 원본에서 실제 사용처를 확인하세요.";
    }
    var json = useDesign && Studio.design.json();
    if (json && Object.values(json.sources || {}).some(function (source) { return source.kind === "generator"; })) {
      return "생성기를 다시 실행하지 않도록 비교를 보류했습니다. 출처에서 현재 그려진 결과를 확인하세요.";
    }
    if (Studio.host.dataset.fyJamoSeeds === "true" ||
        (json && json.editor && json.editor.glyphPreview && json.editor.glyphPreview.jamoSeeds)) {
      return "문장 속 순서에 따라 다른 꼴을 쓸 수 있어요. 자모별 변주를 끄고 비교하세요.";
    }
    return "";
  }

  // 화면에 실제로 표시한 자리와 그 안에서 쓴 조립을 분리한다. 규칙이 조각 깊이보다 앞설 수 있다.
  function describe(side, index) {
    var host = roots[index].querySelector("font-kku");
    var info = host && Kku.fontInfo(host);
    var parts = side.querySelector("[data-splits-parts]");
    var depth = side.querySelector("[data-splits-depth]");
    var why = side.querySelector("[data-splits-why]");
    parts.textContent = "";
    depth.textContent = "";
    why.textContent = "";
    if (!info || !info.loaded) { why.textContent = "견본 준비 중…"; return; }
    var slots = Array.from(host.querySelectorAll('[part~="jamo"][data-jamo]'));
    parts.textContent = slots.map(function (slot) { return Util.compatJamo(slot.dataset.jamo); }).join(" + ");
    var value = { vowel: host.dataset.fyVowelDepth, coda: host.dataset.fyCodaDepth,
      pieces: info.composition && info.composition.pieces || "none" };
    depth.textContent = axes.map(function (select) {
      var name = select.dataset.splitsAxis;
      if (!relevant(name)) { return ""; }
      if (name === "pieces" && value[name] === "none") { return "기본 조립"; }
      if (name === "pieces" && /\bCOMPOSITION_UNSUPPORTED\b/.test(info.composition.status || "")) { return "조각 사용 불가"; }
      return (env.axes[name][value[name]] || "미확인").replace(/\(.*\)$/, "");
    }).filter(Boolean).join(" · ");
    var notes = [];
    if (info.designStatus || info.faceStatus || info.jamoSetStatus) {
      notes.push("일부 재료를 확인하지 못했습니다.");
    }
    String(info.composition && info.composition.status || "").split(/\s+/).filter(Boolean).forEach(function (code) {
      notes.push(env.reason(code, host) || "이 재료에서는 선택한 방식이 제한됩니다.");
    });
    var wanted = spec();
    if (index) {
      var page = getComputedStyle(host);
      Object.keys(wanted).forEach(function (axis) {
        if (!relevant(axis) || !wanted[axis] || wanted[axis] === value[axis]) { return; }
        var name = { vowel: "모음", coda: "받침", pieces: "조각" }[axis];
        var precise = axis === "pieces" ? "" : page.getPropertyValue("--fy-" + axis + "-depth").trim();
        var level = precise ? name + " 나누기" : page.getPropertyValue("--fy-composition").trim() ? "짓는 방식" :
          page.getPropertyValue("--fy-jamo-depth").trim() ? "자모 나누기" : "";
        notes.push(level ? "페이지의 ‘" + level + "’ 설정을 먼저 따릅니다." : name + " 설정과 실제 나누기가 다릅니다.");
      });
    }
    var trace = Kku.traceOf(host);
    var easy = document.querySelector("[data-studio]").dataset.studioMode === "easy";
    var rules = new Set();
    (trace && trace.nodes || []).forEach(function (node) {
      node.requests.forEach(function (item) {
        item.rules.forEach(function (rule) { rules.add(rule); });
        if (item.status !== "ok") { notes.push("요청한 재료 일부를 쓰지 못했습니다."); }
        if (item.result !== "composed") { return; }
        var children = node.requests.filter(function (r) {
          return r.path.length === item.path.length + 1 && item.path.every(function (key, i) { return key === r.path[i]; });
        });
        if (children.length) { notes.push(item.jamo + " 안에 " + children.map(function (r) { return r.jamo; }).join(" + ")); }
      });
    });
    if (rules.size) {
      notes.push(easy ? "따로 지정한 규칙을 먼저 따릅니다." : "적용 규칙 · " + Array.from(rules).join(", "));
    }
    why.textContent = Array.from(new Set(notes)).join("\n");
  }

  function readLater() {
    clearTimeout(timer);
    timer = setTimeout(function () {
      if (env && dialog.open) { sides.forEach(describe); }
    }, 20);
  }

  function draw() {
    if (!env) { return; }
    var reason = unavailable();
    if (reason) { refuse(reason); return; }
    try {
      // 임시 이름의 내용을 갱신할 때 이전 견본이 다시 그려지지 않게 먼저 떼어 낸다.
      var oldSample = roots[1].querySelector("font-kku");
      if (oldSample) { oldSample.remove(); }
      var design = picker.current().where === "design";
      var value = spec();
      var page = getComputedStyle(Studio.host);
      var selectors = pageAxes.map(function (name) { return [name, page.getPropertyValue(name).trim()]; });
      if (design) {
        var draft = Util.clone(Studio.design.json());
        var choice = env.designValue(value);
        if (choice === null) { delete draft.composition; } else { draft.composition = choice; }
        if (lease) { lease.update(draft); }
        else { lease = Studio.design.lease(draft); }
      }
      roots.forEach(function (root, index) {
        var previous = root.querySelector("font-kku");
        if (previous && !index && previous.dataset.source === letter.value) { return; }
        if (previous) { previous.remove(); }
        var host = document.createElement("font-kku");
        host.setAttribute("font", Studio.state.fontId);
        host.setAttribute("size", "84px");
        host.setAttribute("wrap-unit", "glyph");
        ["jamo-set", "data-jamo-set"].forEach(function (key) {
          if (Studio.host.hasAttribute(key)) { host.setAttribute(key, Studio.host.getAttribute(key)); }
        });
        // seed="auto"·"random"도 원문에 이미 뽑힌 수를 두 견본에 똑같이 쓴다.
        var seed = Studio.host.dataset.fySeed;
        if (seed) { host.setAttribute("seed", seed); }
        selectors.forEach(function (v) { if (v[1]) { host.style.setProperty(v[0], v[1]); } });
        if (design) {
          host.style.setProperty("--fy-design", index ? lease.name : Studio.design.name());
        } else if (index) {
          env.cssWrites(value, preset.value).forEach(function (v) {
            // 빈 값은 미리보기 스타일시트 아래에 있는 기존 글꼴 선언도 가린다.
            host.style.setProperty(v[0], v[1] || "initial");
          });
        }
        root.appendChild(host);
        Kku.render(host, { text: letter.value });
      });
      readLater();
    } catch (error) {
      refuse("이 설정으로 견본을 만들 수 없습니다. 기존 문장은 그대로입니다.");
    }
  }

  function mount(side) {
    var stage = side.querySelector(".studio-splits-stage");
    var root = stage.shadowRoot;
    if (!root) {
      root = stage.attachShadow({ mode: "open" });
      var link = document.createElement("link");
      link.rel = "stylesheet";
      link.href = Studio.coreHref();
      root.appendChild(link);
      root.addEventListener("font-kku:render", readLater);
      link.addEventListener("load", readLater);
    }
    Studio.addPreviewRoot(root, [env.chrome]);
    return root;
  }

  function open(tools) {
    if (dialog.open) { return; }
    clear();
    find("alert").hidden = true;
    var reason = unavailable();
    if (reason) { refuse(reason); dialog.showModal(); return; }
    env = tools;
    roots = sides.map(mount);
    var picked = Studio.selected();
    var glyph = picked && picked.closest('[part~="glyph"]');
    var selected = glyph && glyph.getAttribute("data-source");
    var letters = new Set();
    if (selected && Util.decompose(selected)) { letters.add(selected); }
    Studio.host.querySelectorAll('[part~="glyph"][data-source]').forEach(function (node) {
      var ch = node.dataset.source;
      if (Util.decompose(ch)) { letters.add(ch); }
    });
    "화황맘삶값괆읽까".split("").forEach(function (ch) { letters.add(ch); });
    letters.forEach(function (ch) { letter.add(new Option(ch, ch)); });
    preset.replaceChildren();
    picker.PRESETS.concat(["custom"]).forEach(function (key) {
      var option = new Option(picker.LABELS[key], key);
      option.disabled = key === "custom";
      preset.add(option);
    });
    axes.forEach(function (select) {
      var labels = env.axes[select.dataset.splitsAxis];
      select.replaceChildren();
      Object.keys(labels).forEach(function (k) { select.add(new Option(labels[k].replace(/\(.*\)$/, ""), k)); });
    });
    preset.value = picker.current().preset === "pieces" ? "origins" : "pieces";
    find("body").hidden = false;
    dialog.showModal();
    choosePreset();
  }

  find("close").addEventListener("click", function () { dialog.close(); });
  dialog.addEventListener("close", function () { if (!dialog.open) { clear(); } });
  letter.addEventListener("change", draw);
  preset.addEventListener("change", choosePreset);
  axes.forEach(function (select) {
    select.addEventListener("change", function () { preset.value = env.preset(spec()); draw(); });
  });
  function invalidate() {
    if (env && dialog.open) { refuse("원본이 바뀌었습니다. 닫고 다시 열면 지금 설정과 비교할 수 있습니다."); }
  }
  Studio.on("load", invalidate);
  Studio.on("change", invalidate);
  Studio.design.on("change", invalidate);
  Studio.splitCompare = { open: open };
})();
