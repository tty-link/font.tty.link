/* 작업실에서 가져가기 — 같은 편집을 웹페이지·편집 원본·설치용 글꼴로 건넨다.
 * 화면 전용 모듈이다. 삽입 핸들에서 파일 시스템이나 다운로드를 제어하지 않는다. */
(function () {
  "use strict";
  var Studio = window.FontStudio;
  var Package = window.FontStudioPackage;
  var Util = window.FontStudioUtil;
  var Bundle = window.FontStudioBundleModel;
  var dialog = document.querySelector("[data-use-dialog]");
  var base = new URL("../", document.currentScript.src);
  /* 내보낸 HTML에 런타임 사용 조건을 함께 둔다. 설치 경로가 LICENSE를 따로 제공하지 않아도 된다.
   * tests/test_studio_practical_use.py가 저장소 원문과 대조한다. */
  var notice = `MIT License

Copyright (c) 2026 font-kku contributors

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.`;
  var cdn = "https://cdn.jsdelivr.net/npm/@tty.link/font-kku@" + FontKku.version + "/";
  var $ = function (key) { return dialog.querySelector("[data-use-" + key + "]"); };
  var full = dialog.querySelector('[value="all"]');
  var sentence = document.querySelector("[data-studio-text]");
  var progress = dialog.querySelector("progress");
  var footer = dialog.querySelector("footer");
  var jobPanel = $("job");
  var stopButton = $("stop");
  var phase = $("phase");
  var activeJob = null;
  var sending = false;
  var ticket = 0;
  var last = null;
  var defaultName = "";

  function sheet() {
    return Studio.material && Studio.material.state.active ? Studio.material : null;
  }

  function canExport() {
    var active = sheet();
    return active ? active.state.editable && !active.state.loading : Boolean(Studio.drawnExportFace());
  }

  function text(value) {
    return String(value).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }

  function displayName() {
    return cleanName($("name").value);
  }

  function cleanName(value) {
    return value.normalize("NFC").replace(/[\u0000-\u001f\u007f]/g, "").trim();
  }

  function fileStem(name) {
    var stem = name.replace(/[\\/:*?"<>|]/g, "-").replace(/^[. ]+|[. ]+$/g, "");
    if (/^(?:con|prn|aux|nul|com\d|lpt\d)(?:\.|$)/i.test(stem)) { stem = "font-" + stem; }
    return stem || "font-kku";
  }

  /* 한글 이름에서 ASCII만 남기면 서로 같은 이름이 된다. 이름 전체의 지문을 붙인다. */
  function postscriptName(family) {
    var ascii = family.replace(/[^A-Za-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 34);
    return "FontKku-" + (ascii || "Hangul") + "-" + Util.hashPair(family).join("");
  }

  function automaticName(pkg) {
    var id = pkg.manifest.id;
    var drawn = pkg.drawings && Object.keys(pkg.drawings.cells || {}).length;
    var meta = Studio.state.packageMeta;
    // 기본 자소판도 원본을 열 때는 PNG로 들어온다. 같은 내용을 다시 받기만 해도 이름이 바뀌지 않게 한다.
    var edited = sheet() && sheet().edited() && (!meta || meta.baseSheetRev !== pkg.manifest.contentRev);
    return drawn || edited ? id + "-" + pkg.manifest.contentRev.split("-")[1].slice(0, 8) : id;
  }

  function names(pkg) {
    var chosen = displayName();
    var family = chosen || automaticName(pkg);
    return { name: family, stem: fileStem(family), personal: Boolean(chosen || family !== pkg.manifest.id),
      mode: chosen ? "manual" : "auto",
      postscript: postscriptName(family) };
  }

  function resetName() {
    var meta = Studio.state.packageMeta;
    $("name").value = meta && meta.displayName || "";
    full.checked = true;
    invalidate();
  }

  // 새 작업실에서만 손글씨 이름을 채운다. 빈 이름은 기존 자동 이름 규칙을 따른다.
  function adoptName(value) {
    if (typeof value !== "string" || value.length > $("name").maxLength || displayName()) { return; }
    var name = cleanName(value);
    if (!name) { return; }
    Studio.state.packageMeta = Object.assign({}, Studio.state.packageMeta, { displayName: name, nameMode: "manual" });
    resetName();
  }

  // 보고서의 skipped는 고유 문자 목록이다. 안내는 반복한 글자까지 원문대로 보인다.
  function excluded(value) {
    var other = value.normalize("NFC").match(/[^가-힣ㄱ-ㅣ\s]+/gu);
    if (!other) { return ""; }
    var glyphs = Array.from(other.join(" · "));
    return "문장 중 ‘" + glyphs.slice(0, 20).join("") + (glyphs.length > 20 ? "…" : "") + "’ 제외";
  }

  function updateHint() {
    var name = displayName() || defaultName;
    $("hint").textContent = (displayName() ? "" : "비워 두면 ") + fileStem(name) +
      ($("font-options").hidden ? ".html로 받습니다. 편집 중인 글꼴은 그대로입니다." :
        ".ttf로 받습니다. 두 글꼴을 함께 쓰려면 다른 이름을 지어 주세요.");
    var chars = Array.from(new Set(Array.from(sentence.value.normalize("NFC"))));
    var korean = chars.filter(function (ch) { return /[가-힣ㄱ-ㅣ]/.test(ch); });
    var other = excluded(sentence.value);
    $("coverage").textContent = (full.checked ? "한글 음절 11,172자와 호환 자모 51자 · 수십 초 걸릴 수 있습니다." :
      korean.length ? "한글 " + korean.length + "자 · " + korean.slice(0, 20).join(" ") : "한글이 없습니다. 문장을 바꾸거나 전체 한글을 고르세요.") +
      (other ? "  " + other + ". 영문과 숫자, 기호는 들어가지 않습니다." : "  영문과 숫자, 기호는 포함하지 않습니다.");
    $("ttf").disabled = sending || (!full.checked && !korean.length);
  }

  function status(line, warn) {
    footer.hidden = !line;
    footer.dataset.tone = warn ? "warn" : "info";
    $("status").textContent = line;
  }

  function forgetFile() {
    if (last) { URL.revokeObjectURL(last.href); }
    last = null;
    $("woff").hidden = $("retry").hidden = $("detail").hidden = true;
    $("detail").open = false;
    $("detail").querySelector("pre").textContent = "";
    $("retry").removeAttribute("href");
  }

  function invalidate() {
    ticket += 1;
    forgetFile();
    $("code").hidden = true;
    $("code").value = "";
    if (!sending) { status(""); }
    if (dialog.open) { updateHint(); }
  }

  function lock(on) {
    sending = on;
    dialog.setAttribute("aria-busy", String(on));
    dialog.querySelectorAll("input,button:not([data-use-close],[data-use-stop])").forEach(function (node) { node.disabled = on; });
    var quick = document.querySelector("[data-studio-export-font]");
    quick.disabled = on || !canExport();
    quick.setAttribute("aria-busy", String(on));
    var material = document.querySelector("[data-material-export-font]");
    if (material) { material.disabled = on || Boolean(Studio.material && Studio.material.state.fontJobs); }
    updateHint();
  }

  // 닫기와 취소를 구분한다. 빠른 내보내기 도중 가져가기를 열어도 중단할 수 있다.
  function placeJob() {
    if (activeJob && !dialog.open) { document.body.appendChild(jobPanel); }
    else { footer.prepend(jobPanel); }
  }

  function checkJob(job) {
    if (job.cancelled) { throw new DOMException("글꼴 파일 만들기를 취소했습니다.", "AbortError"); }
    if (ticket !== job.ticket) { throw Object.assign(new Error(), { code: "EXPORT_SOURCE_CHANGED" }); }
  }

  stopButton.addEventListener("click", function () {
    if (!activeJob) { return; }
    activeJob.cancelled = true;
    stopButton.disabled = true;
    phase.textContent = "취소하는 중…";
  });
  dialog.addEventListener("close", placeJob);

  var webHelp = $("web-info").textContent;

  /* 페이지와 글꼴 파일은 화면에 그리는 디자인으로 만든다. 이 작업실이 받지 못한 디자인은 편집 원본에만 남는다 */
  function drawnPackage() {
    var pkg = Studio.package({ history: false });
    return Studio.design ? Studio.design.asDrawn(pkg) : pkg;
  }

  function deviceDesign(pkg) {
    return Boolean(pkg.design && pkg.design.applied && pkg.design.json.mode === "font");
  }

  function mixedDesign(pkg) {
    var DesignModel = window.FontStudioDesign;
    return Boolean(pkg.design && pkg.design.applied && DesignModel && DesignModel.isMixed(pkg.design.json));
  }

  function webPlan(pkg) {
    if (!mixedDesign(pkg)) { return null; }
    // 문장을 바꿔도 쓰는 페이지이므로 보이지 않는 받침과 대체 경로까지 같은 계획에서 찾는다.
    return window.FontStudioDesign.analyzeMixed(pkg.design.json, pkg.preview.text.normalize("NFC"), {
      sets: Studio.design.liveSetsMap(), layoutProfiles: FontKku.layoutProfiles
    });
  }

  function designExportCheck(pkg) {
    var DesignModel = window.FontStudioDesign;
    if (!pkg || !pkg.design || !pkg.design.applied || !DesignModel || typeof DesignModel.exportEligibility !== "function") {
      return { ok: true, code: null, refusal: null, blockers: [], hasHiddenBlockers: false, hiddenSources: [] };
    }
    return DesignModel.exportEligibility(pkg.design.json, sentence ? sentence.value : "");
  }

  function deviceUse(pkg) {
    var refs = Studio.device ? Studio.device.refsOf(pkg.design) : [];
    if (!refs.length) { return null; }
    var api = window.FontKkuDevice;
    var tables = refs.map(function (ref) { return api && api.table(ref.id, ref.revision); }).filter(Boolean);
    return { refs: refs, tables: tables, available: refs.length === tables.length };
  }

  function open() {
    if (Studio.draw && Studio.draw.hasUnfinishedLine()) { return; }
    if (!Studio.ready()) { Studio.message("글꼴을 여는 중입니다. 잠시 뒤 다시 눌러 주세요.", "warn"); return; }
    if (!sending) {
      var pkg = drawnPackage();
      defaultName = automaticName(pkg);
      $("name").placeholder = "예) 마음체";
      var plan = webPlan(pkg);
      var elig = plan ? plan.exportEligibility : designExportCheck(pkg);
      var eligible = canExport() && elig.ok;
      $("font-options").hidden = !eligible;
      $("unavailable").hidden = eligible;
      if (sheet()) {
        $("reason").textContent = "자소판을 읽을 수 없습니다. 원래 그림을 확인하고 다시 여세요.";
        delete $("reason").dataset.refusalCode;
      } else if (!elig.ok && elig.refusal && (elig.code === "EXPORT_MIXED_UNSUPPORTED" || elig.code === "EXPORT_DYNAMIC_UNSUPPORTED")) {
        var Ref = window.FontStudioRefusals;
        var extra = elig.hasHiddenBlockers ? " 지금 문장에 보이지 않는 역할·규칙에도 내보낼 수 없는 원천이 들어 있습니다." : "";
        $("reason").textContent = (Ref ? Ref.line(elig.refusal) : elig.refusal.message + ".") + extra;
        $("reason").dataset.refusalCode = elig.code;
      } else {
        $("reason").textContent = "기기 글꼴이나 글꼴 재료가 든 디자인은 글꼴 파일로 복제할 수 없습니다. 웹에서는 기기에 설치된 글꼴로 보입니다. 원소 획 사본은 문장만 유지하며 모양이 달라집니다.";
        if (elig.code) { $("reason").dataset.refusalCode = elig.code; } else { delete $("reason").dataset.refusalCode; }
      }
      $("new").hidden = Boolean(sheet());
      $("legacy-help").hidden = !Studio.device || !Studio.device.canCopy(pkg);
      $("legacy-help").open = false;
      if ($("legacy-warning")) { $("legacy-warning").hidden = $("legacy-help").hidden; }
      var chosen = deviceUse(pkg);
      $("web-info").textContent = (chosen ? chosen.available
        ? "웹 코드와 HTML에 폰꾸와 선택한 보정판을 함께 담아요. 기기에서 글자를 확인해 맞는 경우에만 다듬습니다."
        : "선택한 보정판이 없어 웹에는 공통 맞춤과 내 편집만 적용됩니다. 편집 원본은 선택한 판을 보관합니다."
        : plan ? "HTML과 복사한 코드에 내 문장과 폰꾸를 담아요. 함께 담기지 않는 재료는 편집 원본과 따로 보관하세요."
        : deviceDesign(pkg) ? "내 문장과 폰꾸를 함께 담아요." : webHelp) + (deviceDesign(pkg)
          ? " 복사하는 코드도 길지만 인터넷 없이 쓸 수 있어요. 서체 파일은 담지 않습니다. CSS만 옮기면 바탕 서체와 배치 설정이 빠져요. 이전 작업실에서는 편집 원본을 덮어쓰지 마세요." : "") +
        (Studio.design && Studio.design.refused() ? " 이 작업실에서 쓸 수 없는 디자인은 편집 원본에만 담습니다." : "") +
        (Studio.device && Studio.device.comparing() ? " 비교용 미리보기는 저장하지 않습니다." : "");
      var unreleased = Util.looksUnreleased(FontKku.version, Util.drawsStrokes(Studio.host) ? null : pkg.css);
      var large = Boolean(pkg.material && !(sheet() && sheet().original()) && String(pkg.material.sheet || "").length > SHEET_LIMIT);
      $("unreleased").hidden = !unreleased.length || embedsCore(pkg, large);
      $("unreleased").textContent = "복사한 코드는 공개판(" + FontKku.version + ")을 부릅니다. 이 작업실은 공개 전이라 모양이 조금 다르게 보일 수 있습니다(" +
        unreleased.join(", ") + "). 지금 모양 그대로 쓰려면 ‘HTML 받기’를 누르세요.";
      showWebAssets(pkg, plan);
      var draft = document.querySelector("[data-studio-draft-status]");
      if (draft.dataset.tone === "warn" || draft.dataset.tone === "error") { status(draft.textContent, true); }
      updateHint();
    }
    if (!dialog.open) { dialog.showModal(); }
    if (activeJob) { placeJob(); }
  }

  /* Chrome은 사용자 정의 속성(--fy-sprite-url)에 적은 값이 2,097,152자를 넘으면 그 선언을 버린다. 주소 둘레의 글자 몫을 남겨 둔다. */
  var SHEET_LIMIT = 2097152 - 1024;
  var SHEET_SLOT = "font-kku-sheet:0";

  /* 복사한 코드에도 이 작업실의 코어를 넣는가. 기기 서체 보정과 혼합 원천의 결과를 보존하려면 넣어야 하고, Firefox는 다른 출처의
   * 코어 CSS가 쓰는 blob: 그림을 막으므로 긴 자소판도 그렇다. */
  function embedsCore(pkg, largeSheet) {
    return deviceDesign(pkg) || mixedDesign(pkg) || largeSheet;
  }

  /* 페이지에 함께 넣을 자소판 한 장. 고치지 않은 SVG 자소판은 원문을, 픽셀로 고친 것은 미리보기와 같은 PNG를 쓴다. 원문을 읽지 못하면 PNG로 넣는다. */
  async function pageSheet(png, original) {
    if (!/^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(png || "")) { return null; }
    if (original) {
      try { return { url: await dataUrl(original, "image/svg+xml"), original: true }; } catch (_error) { /* 아래 PNG */ }
    }
    return { url: png, original: false };
  }

  /* 긴 자소판은 CSS에 자리만 두고 스크립트에 담는다. 바로 앞 <style>의 그 자리를 blob: 주소로 바꾸며, 폰꾸를 싣기 전에 돈다. */
  function sheetScript(url) {
    var data = /^data:([^;,]+)[^,]*,(.*)$/.exec(url);
    return "<script>\n(function(style, type, data){\n" +
      "  var raw = atob(data), bytes = new Uint8Array(raw.length);\n" +
      "  for (var i = 0; i < raw.length; i += 1) bytes[i] = raw.charCodeAt(i);\n" +
      "  style.textContent = style.textContent.split(" + JSON.stringify(SHEET_SLOT) + ").join(URL.createObjectURL(new Blob([bytes], {type: type})));\n" +
      "})(document.currentScript.previousElementSibling, " + JSON.stringify(data[1]) + ", " + JSON.stringify(data[2]) + ");\n</script>";
  }

  /* 내려받는 페이지에 작업실의 주소나 저장 기록은 싣지 않는다. */
  /* 다른 곳에서 무엇을 읽어 오는 말. image-set()은 문자열이나 변수로도 주소를 받으니 배율·형식만 남아야 한다 */
  var OUTSIDE = /@import\b|\b(?:url|src)\s*\(|image-set\((?!(?:[\s,]|[\d.]+(?:x|dppx|dpi|dpcm)|type\([^)]*\))*\))/i;

  /* 선언의 범위만 바꾼다. 폴더의 괄호나 따옴표도 주소에 남겨야 서로 다른 자소판을 구별할 수 있다. */
  function embedPicture(css, original, slot) {
    var Model = window.FontStudioModel;
    var refs = [], sheetUrl;
    Model.parse(css).rules.forEach(function (rule) {
      rule.declarations.forEach(function (d) {
        if (!/^--fy-sprite-(?:url(?:-[23]x)?|weights-url)$/.test(d.name)) { return; }
        var url = Model.readUrlValue(d.value);
        if (!url) { return; }
        if (d.name === "--fy-sprite-url") { sheetUrl = url; }
        refs.push({ declaration: d, url: url });
      });
    });
    var text = "", start = 0;
    refs.sort(function (a, b) { return a.declaration.start - b.declaration.start; }).forEach(function (ref) {
      var d = ref.declaration;
      /* PNG에는 6행 아래 굵기 보정 칸이 없다. 원문에서도 같은 자소판의 보정 칸만 쓴다. */
      if (d.name === "--fy-sprite-weights-url" && (!original || ref.url !== sheetUrl)) {
        text += css.slice(start, d.start);
        start = d.end;
      } else {
        text += css.slice(start, d.valueStart) + slot;
        start = d.valueEnd;
      }
    });
    return text + css.slice(start);
  }

  function portableCss(pkg, picture) {
    var Model = window.FontStudioModel;
    /* 그런 말이 든 주석은 싣지 않고, 남은 글은 주석까지 통째로 살핀다. 주석을 브라우저와 다르게 읽더라도 살피지 않은 글이 나가지 않는다 */
    var css = Model.withoutComments(Model.withoutDeepRules(pkg.css), function (comment) { return OUTSIDE.test(Model.readableText(comment)); });
    var plain = Model.readableText(css);
    if (/@import\b/i.test(plain)) { throw new Error("다른 CSS를 불러오는 @import가 있습니다. CSS를 한 파일로 합친 뒤 다시 받으세요."); }
    var slot = 'url("' + SHEET_SLOT + '")';
    if (picture) { css = embedPicture(css, picture.original, slot); }
    /* 함께 넣은 그림을 빼고도 주소가 남으면 받지 않는다 */
    var rest = Model.readableText(css).split(slot).join("")
      .replace(/url\(\s*["']?data:image\/png;base64,[A-Za-z0-9+/=]+["']?\s*\)/gi, "");
    if (OUTSIDE.test(rest)) {
      throw new Error("파일 밖의 그림이나 글꼴이 필요합니다. 편집 원본과 해당 파일을 함께 보관하세요.");
    }
    return css.replace(/<\/style/gi, "\\3c /style");
  }

  var WEB_STATES = { included: "함께 담김", separate: "별도 파일 필요", unknown: "확인할 수 없음" };

  function showWebAssets(pkg, plan) {
    var details = $("web-assets");
    details.hidden = !plan;
    if (!plan) { return; }
    try { renderWebChecks(collect(pkg, plan).checks); }
    catch (error) {
      details.querySelector("summary").textContent = error.message;
      details.querySelector("ul").replaceChildren();
    }
  }

  function renderWebChecks(checks) {
    var details = $("web-assets");
    var list = details.querySelector("ul");
    list.replaceChildren();
    var warnings = checks.filter(function (item) { return item.state !== "included"; }).length;
    details.hidden = !checks.length;
    details.open = warnings > 0;
    details.querySelector("summary").textContent = warnings ? "글자 모양이 달라질 수 있어요 · " + warnings + "곳 확인" :
      "함께 담기는 그림과 자소판 칸 " + checks.length + "개";
    checks.forEach(function (item) {
      var row = document.createElement("li");
      var label = document.createElement("strong");
      var detail = document.createElement("span");
      row.dataset.state = item.state;
      label.textContent = WEB_STATES[item.state];
      detail.hidden = Studio.mode() === "easy";
      detail.textContent = " · " + item.detail;
      row.append(label, " · " + item.where + " · " + item.material, detail);
      if (item.note) { row.append(" — " + item.note); }
      list.appendChild(row);
    });
  }

  function setPath(id) { return "profiles/" + id + ".jamo.js"; }
  function sheetPath(id) { return "profiles/" + id + ".svg"; }

  function shippedSet(id, current) {
    return Bundle.RESERVED_SETS.includes(id) && (!current || current.url === new URL(setPath(id), base).href);
  }

  var WEB_ROLES = { initial: "첫소리", medial: "모음", final: "받침", standalone: "낱자" };

  /* 요청한 칸과 실제 대체 후보가 어느 글자의 어느 자리에 쓰이는지 모은다. */
  function webCells(plan, design) {
    var requested = Object.create(null);
    plan.plan.glyphs.forEach(function (glyph) {
      glyph.trace.forEach(function (entry) {
        if (entry.result === "composed") { return; }
        var context = entry.role === "final" ? "jong" : entry.role === "standalone" ? "solo" :
          entry.role === "initial" ? (glyph.topology.jungLayout === "right" ? "cho" : "bar") : "";
        [entry.requestedSource, entry.resolvedSource].forEach(function (ref) {
          var src = ref && design.sources[ref.id];
          if (!src || src.kind === "primitive") { return; }
          var key = entry.jamo;
          if (src.slices && context && src.slices[key + "@" + context]) { key += "@" + context; }
          var byCell = requested[ref.id] || (requested[ref.id] = Object.create(null));
          var cell = byCell[key] || (byCell[key] = { glyphs: new Set(), roles: new Set() });
          cell.glyphs.add(glyph.syllable);
          cell.roles.add(WEB_ROLES[entry.role] || "조각");
          if (ref === entry.requestedSource && entry.fallback.reason === "SOURCE_MISSING") { cell.missing = true; }
        });
      });
    });
    return requested;
  }

  /* 편집 원본 묶음은 참조를 저장한다. 한 장으로 건네는 HTML은 생성기를 실행하거나
   * 사용자 주소를 읽지 않고 실제로 동봉할 수 있는 파일을 따로 고른다. */
  function mixedAssets(plan, design, doc, requireSet, prefix) {
    var usage = FontKku[Symbol.for("font-kku.usage.v1")];
    var borrow = window.FontKkuSpriteBorrow;
    if (!plan.ok || !plan.dependencies || !borrow || !usage || !usage.sheet || !usage.jamo) {
      throw new Error("문장의 원천을 확인하지 못했습니다. 디자인과 작업실 버전을 확인하세요.");
    }
    var checks = [];
    var sheets = new Map();
    var requested = webCells(plan, design);
    plan.dependencies.visibleSources.concat(plan.dependencies.hiddenSources).forEach(function (dep) {
      var src = design.sources[dep.sourceId];
      if (src.kind === "primitive") { return; }
      var cells = requested[dep.sourceId] || {};
      var hidden = dep.roles.map(function (role) { return WEB_ROLES[role]; }).join("·") ||
        (dep.fallbackOnly ? "대체 원천" : "다른 글자");
      function check(key, state, material, detail, note, path) {
        var cell = cells[key];
        var where = cell ? "‘" + Array.from(cell.glyphs).join("·") + "’ " + Array.from(cell.roles).join("·") : hidden;
        if (key) { where += " " + key.split("@")[0]; }
        checks.push({ state: state, where: where, material: material, detail: detail, note: note, path: path });
      }
      if (src.kind !== "sprite") {
        var keys = Object.keys(cells);
        var ownSet = doc && doc.set === src.assetSet;
        var shipped = src.kind === "svg" && !ownSet && shippedSet(src.assetSet, usage.jamo(src.assetSet));
        if (shipped) { requireSet(src.assetSet); }
        (keys.length ? keys : [""]).forEach(function (key) {
          if (src.kind === "font") {
            check(key, "separate", "기기 글꼴", src.family, "같은 서체를 설치하세요. 없으면 기기의 다른 서체로 대체됩니다.");
          } else if (src.kind === "generator") {
            check(key, "separate", "동적 생성기", src.generatorId + " " + src.revision, "페이지에서 같은 판을 연결하세요. 없으면 대체 경로를 씁니다.");
          } else if ((ownSet || shipped) && cells[key] && cells[key].missing) {
            check(key, "unknown", "그림 세트", src.assetSet, "이 칸이 비어 있어 대체 경로를 씁니다. 그림을 채워 주세요.");
          } else if (ownSet || shipped) {
            check(key, "included", "그림 세트", src.assetSet, null, shipped && setPath(src.assetSet));
          } else {
            check(key, "separate", "그림 세트", src.assetSet, "원본을 불러오거나 페이지에 등록하세요. 없으면 대체 경로를 씁니다.");
          }
        });
        return;
      }
      var sheet = usage.sheet(src, Studio.host);
      var paint = borrow.effectivePaintFor(src, sheet);
      var vector = paint === "vector";
      var set = (sheet && sheet.vectorSet) || src.sheet;
      var current = vector && usage.jamo(set);
      var external = sheet && (sheet.registered || (sheet.builtin && sheet.url !== new URL(sheetPath(sheet.id), base).href));
      var material = vector ? "벡터 자소판" : paint === "mask" ? "마스크 자소판" : "자소판";
      // 같은 이름으로 다시 등록한 자소판은 기본 파일로 바꿔 내보내지 않는다.
      if (external && (!src.sheetType || src.sheetType === "profile")) {
        src.sheetType = "registered";
      }
      new Set(Object.keys(src.slices).concat(Object.keys(cells))).forEach(function (key) {
        var slice = src.slices[key];
        var parts = key.split("@");
        var detail = src.sheet + " · " + ((slice && slice.cellKey) || key);
        if (!slice || !slice.boundsConfirmed) {
          check(key, "unknown", material, detail, slice ? "경계를 확인할 때까지 대체 경로를 씁니다." : "이 칸이 없어 대체 경로를 씁니다.");
        } else if (!sheet || external || (vector && (!current || !shippedSet(set, current)))) {
          check(key, "separate", material, detail, "같은 자소판을 페이지에 등록하세요. 없으면 대체 경로를 씁니다.");
        } else if ((!sheet.builtin && !vector) || (vector && !current.cells.includes(slice.cellKey)) ||
            !borrow.resolveBorrowedCell(src, { jamo: parts[0], context: parts[1] }, { [src.sheet]: sheet }).ok) {
          check(key, "unknown", material, detail, "격자와 칸 위치를 확인하세요. 맞지 않으면 대체 경로를 씁니다.");
        } else {
          if (vector) { requireSet(set); }
          else {
            if (!sheets.has(sheet.id)) {
              sheets.set(sheet.id, Object.assign({ name: prefix + sheet.id, cells: new Set() }, sheet));
            }
            if (slice.cellKey) { sheets.get(sheet.id).cells.add(slice.cellKey); }
          }
          check(key, "included", material, detail, null, vector ? setPath(set) : sheetPath(sheet.id));
        }
      });
      // 같은 이름의 자소판과 벡터 세트는 행 수가 다를 수 있다. 한 장 안에서만 자소판에 다른 이름을 준다.
      if (sheet && !vector && sheets.has(sheet.id)) { src.sheet = sheets.get(sheet.id).name; }
    });
    return { sheets: Array.from(sheets.values()), checks: checks };
  }

  function collect(pkg, plan, standalone) {
    var design = pkg.design && pkg.design.applied ? pkg.design.json : null;
    if (Studio.design && Studio.design.state.previewName) {
      throw new Error("임시 미리보기가 열려 있습니다. 먼저 적용하거나 닫고 다시 받으세요.");
    }
    var sets = [];
    var scripts = [];
    var mixed = { sheets: [], checks: [] };
    // 이 작업실이 읽지 못한 그림도 묶음에는 남아 있다. 그것으로 쪽을 만들지 않는다
    var doc = pkg.drawings && Object.keys(pkg.drawings.cells || {}).length && window.FontStudioDrawModel.normalizeDoc(pkg.drawings).ok ? pkg.drawings : null;
    var jamo = Studio.host.getAttribute("jamo-set") || Studio.host.getAttribute("data-jamo-set");
    var revision = pkg.manifest.contentRev.split("-")[1];
    /* 원본을 받아 한 칸만 고쳐도 편집 파일의 세트 이름은 같다. 웹에 등록할 사본에만
     * 칸 내용에 따른 새 이름을 주고 소스도 함께 바꾼다. 서로 다른 두 판을 한 페이지에 쓸 수 있다. */
    if (doc) {
      var copy = Bundle.resolveNames({ design: design, drawings: [doc] }, [doc.set]).bundle;
      if (jamo === doc.set) { jamo = copy.drawings[0].set; }
      design = copy.design;
      doc = copy.drawings[0];
    }
    function requireSet(id) {
      if (!id || (doc && id === doc.set) || sets.indexOf(id) >= 0) { return; }
      if (Bundle.RESERVED_SETS.indexOf(id) === -1) {
        throw new Error("‘" + id + "’ 그림 세트의 원본이 없습니다. 원본을 불러온 뒤 다시 받으세요.");
      }
      sets.push(id);
    }
    requireSet(jamo);
    var attrs = jamo ? ' jamo-set="' + text(jamo) + '"' : "";
    if (doc && (design || jamo === doc.set)) { scripts.push(Bundle.jamoJs(doc)); }
    if (design) {
      var name = "page-" + revision;
      plan = plan || webPlan(pkg);
      if (plan) {
        design = Util.clone(design);
        mixed = mixedAssets(plan, design, doc, requireSet, standalone ? name + "-" : "");
      } else {
        Object.keys(design.sources || {}).forEach(function (key) {
          var source = design.sources[key];
          if (source.kind === "svg") { requireSet(source.assetSet); }
        });
      }
      scripts.push("FontKku.registerDesign(" + JSON.stringify(name) + ", " + JSON.stringify(design).replace(/</g, "\\u003c") + ");");
      attrs += ' style="--fy-design: ' + name + '"';
      var preview = (design.version === "2.0" || design.version === "draft-mixed") && design.editor && design.editor.glyphPreview;
      if (preview) {
        attrs += ' seed="' + text(preview.seed) + '"' + (preview.jamoSeeds ? " jamo-seeds" : "");
      }
    }
    return { scripts: scripts, sets: sets, attrs: attrs, font: doc ? "web-" + revision : pkg.manifest.id,
      sheets: mixed.sheets, checks: mixed.checks };
  }

  function tag(src) {
    return '<script src="' + text(src) + '"></script>';
  }

  function fileError(path, reason) {
    return Object.assign(new Error(path + " " + reason), { assetPath: path });
  }

  async function asset(path) {
    var response;
    try {
      response = await fetch(new URL(path, base), { redirect: "error" });
    } catch (error) {
      if (base.protocol === "file:") {
        throw new Error("브라우저가 로컬 파일 읽기를 막았습니다. 편집 원본을 받은 뒤 HTTP로 연 작업실에서 다시 시도하세요.");
      }
      throw fileError(path, "파일을 읽지 못했습니다. 연결을 확인하고 다시 받으세요.");
    }
    if (!response.ok) { throw fileError(path, "파일을 불러오지 못했습니다. 연결을 확인하고 다시 받으세요."); }
    return response;
  }

  async function dataUrl(path, type) {
    var bytes = new Uint8Array(await (await asset(path)).arrayBuffer());
    if (path.endsWith(".jamo.js")) {
      // 배포 파일의 등록 자료만 옮긴다. 응답 본문을 그대로 실행하지 않는다.
      var match = new TextDecoder().decode(bytes).match(/\.push\((\[[\s\S]*\])\);\s*$/);
      var payload;
      try { payload = match && JSON.parse(match[1]); } catch (_error) { payload = null; }
      var usage = FontKku[Symbol.for("font-kku.usage.v1")];
      var current = payload && usage && usage.jamo && usage.jamo(payload[0]);
      if (!payload || setPath(payload[0]) !== path || !payload[1] || typeof payload[1] !== "object" ||
          !Object.keys(payload[1]).length || (current && current.cells.some(function (key) { return !payload[1][key]; }))) {
        throw fileError(path, "파일에서 그림 세트를 읽지 못했습니다. 원본을 확인한 뒤 다시 받으세요.");
      }
      bytes = new TextEncoder().encode("FontKkuJamo.push(" + JSON.stringify(payload) + ");");
    }
    var data = "";
    for (var i = 0; i < bytes.length; i += 8192) {
      data += String.fromCharCode.apply(null, bytes.subarray(i, i + 8192));
    }
    return "data:" + (type || (path.endsWith(".css") ? "text/css" : "text/javascript")) + ";charset=utf-8;base64," + btoa(data);
  }

  async function embedSheet(sheet) {
    // 등록된 외부 주소와 작업실 Blob은 싣지 않는다. 함께 배포된 파일만 읽고 새 문서에서 주소를 만든다.
    var path = sheetPath(sheet.id);
    var svg = await (await asset(path)).text();
    var parsed = new DOMParser().parseFromString(svg, "image/svg+xml");
    if (parsed.documentElement.localName !== "svg" || !parsed.querySelector("g[id]") ||
        parsed.querySelector("script, image, foreignObject") || /@import|\b(?:href|on\w+)\s*=|url\((?!#)/i.test(svg) ||
        Array.from(sheet.cells).some(function (key) { return !parsed.getElementById(key); })) {
      throw fileError(path, "파일에서 자소판을 읽지 못했습니다. 원본을 확인한 뒤 다시 받으세요.");
    }
    var meta = { grid: sheet.grid, paint: sheet.paint, rendering: sheet.rendering, hasTexture: sheet.hasTexture,
      vectorSet: sheet.vectorSet, sheetType: "profile" };
    return "FontKku.registerSpriteSheet(" + JSON.stringify(sheet.name) + ", Object.assign(" +
      JSON.stringify(meta) + ", {url: URL.createObjectURL(new Blob([" + JSON.stringify(svg).replace(/</g, "\\u003c") +
      "], {type: 'image/svg+xml'}))}));";
  }

  /* 미리보기에 깐 바탕(font-studio-font-menu.js의 fontPaper)을 받는 페이지에도 넣는다. 네온은 앞선 판이 쓰던 색을 지킨다. */
  async function pageBackground() {
    var paper = await Studio.fontPaper();
    return !paper ? "" : paper.font === "neon" ? "background:#13101f;color:#fff;" : "background:" + paper.background + ";color:" + paper.ink + ";";
  }

  async function webPage(pkg, name, offline) {
    var use = collect(pkg, null, true);
    var original = sheet() && sheet().original();
    /* CSS의 이름이 묶음 id와 다를 수 있다(My-Font → my-font). 아래에서 태그에 적는 이름과 맞춘다. */
    var scope = Studio.state.fontId || pkg.manifest.id;
    var background = await pageBackground();
    var picture = await pageSheet(pkg.material && pkg.material.sheet, original);
    var css = portableCss(pkg, picture);
    if (use.font !== scope) {
      css = window.FontStudioModel.renameFont(css, scope, use.font);
    }
    var late = Boolean(picture && picture.url.length > SHEET_LIMIT);
    if (picture && !late) { css = css.split(SHEET_SLOT).join(picture.url); }
    var files = ["font-kku.css", "font-kku.js"].concat(use.sets.map(setPath));
    var device = deviceUse(pkg);
    if (embedsCore(pkg, late)) { offline = true; }
    if (device && device.available) { files.push("font-kku-device.js"); }
    // 검수한 크기를 반응형 셈으로 바꾸면 보정 조건부터 달라진다.
    var size = device && device.available ? getComputedStyle(Studio.host).fontSize : "clamp(36px, 7vw, 88px)";
    var urls, scripts;
    try {
      urls = await Promise.all(files.map(function (path) { return offline ? dataUrl(path) : cdn + path; }));
      scripts = (await Promise.all(use.sheets.map(embedSheet))).concat(use.scripts);
    } catch (error) {
      use.checks.forEach(function (item) {
        if (item.path && item.path === error.assetPath) {
          item.state = "unknown";
          item.note = "파일을 읽지 못했습니다. 원본을 확인한 뒤 다시 받으세요.";
        }
      });
      throw error;
    } finally {
      if (use.checks.length) { renderWebChecks(use.checks); }
    }
    var license = offline ? notice : cdn + "LICENSE";
    var body = '<font-kku font="' + text(use.font) + '"' + use.attrs + ' size="' + text(size) + '" wrap-unit="glyph">' +
      text(pkg.preview.text) + "</font-kku>";
    if (device) {
      if (device.available) {
        // 검수판은 검증한 수치와 문자열만 담은 JSON이다. HTML 구문으로 읽히지 않게 한다.
        var data = JSON.stringify({ tables: device.tables, refs: device.refs }).replace(/</g, "\\u003c");
        body += "\n<script>\n" +
          "(function(api, el, data){\n" +
          "  if (!api) return;\n" +
          "  data.tables.forEach(function(t){ api.register(t); });\n" +
          "  api.attach(el, data.refs);\n" +
          "})(window.FontKkuDevice, document.currentScript.previousElementSibling, " + data + ");\n</script>";
      } else {
        body += "\n<!-- 보정판을 찾지 못해 공통 맞춤을 사용합니다. 설정은 편집 원본에 있습니다. -->";
      }
    }
    return { warn: use.checks.some(function (item) { return item.state !== "included"; }), code: [
      "<!doctype html>", '<html lang="ko">', '<meta charset="utf-8">', '<meta name="viewport" content="width=device-width,initial-scale=1">',
      "<title>" + text(name) + "</title>", "<!-- 폰꾸 " + FontKku.version + " · 아래 font-kku 태그의 글을 바꿔 쓰세요. -->",
      "<!--\n" + license.replace(/-->/g, "--&gt;") + "\n-->",
      '<link rel="stylesheet" href="' + urls[0] + '">', "<style>",
      "body{" + background + "margin:0;padding:8vw;overflow-wrap:anywhere} main{display:grid;align-items:center;min-height:60vh}",
      css, "</style>" + (late ? "\n" + sheetScript(picture.url) : ""), urls.slice(1).map(tag).join("\n"),
      scripts.length ? "<script>\n" + scripts.join("\n") + "\n</script>" : "",
      "<main>", body, "</main>", "</html>", ""
    ].join("\n") };
  }

  function errorText(error) {
    var Ref = window.FontStudioRefusals;
    switch (error && error.code) {
      case "EXPORT_NO_HANGUL": return "문장에 한글 음절이나 호환 자모가 없습니다. 전체 한글로 다시 받으세요.";
      case "EXPORT_NO_GLYPHS": return "글자에 잉크가 없습니다. 비어 있는 자모 칸과 자소판 그림을 확인하세요.";
      case "EXPORT_MIXED_UNSUPPORTED":
      case "EXPORT_DYNAMIC_UNSUPPORTED":
        return Ref && Ref.has(error.code) ? Ref.line(Ref.make(error.code)) : (error.message || "이 디자인은 글꼴 파일로 내보낼 수 없습니다.");
      case "EXPORT_UNSUPPORTED_FACE":
      case "EXPORT_DESIGN_UNSUPPORTED":
      case "EXPORT_GLYPH_MAPPING_UNSUPPORTED": return "이 재료나 문자 매핑은 글꼴 파일에 담을 수 없습니다. 웹페이지나 편집 원본을 받으세요.";
      case "EXPORT_IMAGE_FAILED": return Ref.line(Ref.make(error.code));
      case "EXPORT_SOURCE_CHANGED": return "만드는 동안 글꼴이 바뀌었습니다. 지금 모양을 확인하고 다시 받으세요.";
      default: return error && error.message || "파일을 만들지 못했습니다. 편집 원본을 보관하고 다시 시도하세요.";
    }
  }

  async function makeFont(pkg, chosen, quick, job) {
    var opts = {
      download: false,
      // 작업실에서만 진행 알림과 취소 확인의 간격을 줄인다.
      batch: 96,
      fileName: chosen.stem + ".ttf",
      text: quick || full.checked ? undefined : pkg.preview.text,
      excludedText: excluded(pkg.preview.text),
      // 기존 진행 콜백에서만 중단한다. 완성 전의 파일은 내려받거나 다시 쓰지 않는다.
      onProgress: function (fraction, step) {
        checkJob(job);
        progress.value = fraction;
        phase.textContent = (step === "layout" ? "글자 배치 " : step === "outline" ? "윤곽 만들기 " : "파일 완성 ") +
          Math.round(fraction * 100) + "%";
      }
    };
    if (chosen.personal) {
      opts.familyName = chosen.name;
      opts.postscriptName = chosen.postscript;
    }
    var material = sheet();
    var result = await (material ? material.exportFontFile(opts) : Studio.exportDrawnFont(opts));
    checkJob(job);
    var report = result.report;
    var warnings = [];
    var setWarning = Util.exportSetWarning(report.jamoSet);
    if (setWarning) { warnings.push(setWarning); }
    if (report.missing.length) { warnings.push("비어 뺀 글자 " + report.missing.length + "개 (" + report.missing.slice(0, 5).join(" ") + ")"); }
    if (report.partial.length) {
      var first = report.partial[0];
      warnings.push("일부 자모 누락 " + report.partial.length + "개. ‘" + first.char + "’의 " +
        first.cells.map(function (part) { return part.key; }).join("·") + " 칸을 채우세요");
    }
    if (opts.excludedText || report.skipped.length) {
      warnings.push("범위 밖 · " + (opts.excludedText || report.skipped.slice(0, 8).join(" ")));
    }
    if (report.unclipped) { warnings.push("잘림을 반영하지 못한 획 묶음 " + report.unclipped + "개. 웹과 비교하세요"); }
    if (report.verticalOverflow) { warnings.push(Studio.exportBoundsWarning(report.verticalOverflow)); }
    if (!quick) {
      forgetFile();
      last = { result: result, stem: chosen.stem, href: URL.createObjectURL(new Blob([result.ttf], { type: "font/ttf" })) };
      $("retry").download = opts.fileName;
      $("retry").href = last.href;
      $("retry").hidden = false;
      $("woff").hidden = !result.woff;
      $("detail").hidden = false;
      $("detail").querySelector("pre").textContent = JSON.stringify(report, null, 2);
      status(opts.fileName + " · " + report.glyphs.toLocaleString() + "자. 다운로드 목록을 확인하세요. " + warnings.join(" · ") +
        (!result.woff ? " 이 브라우저에서는 WOFF를 만들 수 없습니다." : ""), Boolean(warnings.length));
    }
    window.FontKkuExport.download(result.ttf, opts.fileName);
  }

  async function savePage(pkg, chosen, copy) {
    var page = await webPage(pkg, chosen.name, !copy);
    var code = page.code;
    var warning = "함께 담기지 않은 재료와 대체 안내를 확인하세요.";
    if (!copy) {
      Util.download(chosen.stem + ".html", code, "text/html;charset=utf-8");
      status(chosen.stem + ".html을 다운로드 목록에서 열어 보세요. " +
        (page.warn ? warning : "글꼴 재료가 기기 글꼴이면 기기마다 모양이 다릅니다."), page.warn);
    } else if (await Studio.copyText(code)) {
      status("웹페이지 코드를 복사했습니다. " + (page.warn ? warning : code.includes("data:text/javascript;")
        ? "HTML 파일에 붙이면 인터넷 없이 열립니다." : "HTML 파일에 붙이고 인터넷에 연결해 여세요."), page.warn);
    } else {
      $("code").hidden = false;
      $("code").value = code;
      $("code").focus();
      $("code").select();
      status("복사 권한이 없습니다. 선택된 코드를 직접 복사하거나 HTML을 받으세요.", true);
    }
  }

  async function saveProject(pkg, chosen, action) {
    var substitute = action === "new", legacy = action === "legacy";
    if (legacy) { pkg = Studio.device.oldCopy(pkg); }
    if (!legacy && !substitute && Studio.device && Studio.device.protectDownload) {
      pkg = Studio.device.protectDownload(pkg);
    }
    if (substitute) {
      var css = await (await asset("profiles/sebul.css")).text();
      pkg = Package.fromProject({ font: { id: "sebul", css: css, baseUrl: new URL("profiles/", base).href }, preview: pkg.preview },
        { id: "sebul", runtime: Bundle.runtimeInfo(FontKku) });
    }
    var label = chosen.stem + (substitute ? "-원소획" : legacy ? "-이전판" : "") + ".font-kku.json";
    pkg.manifest.name = chosen.name + (substitute ? " 원소 획" : legacy ? " 이전판" : "");
    pkg.manifest.nameMode = substitute || legacy ? "manual" : chosen.mode;
    Util.download(label, Package.serialize(pkg), "application/json");
    status(Util.josa(label, "을/를") + " 다운로드 목록에서 확인하세요. " + (legacy ? "이전 작업실에서 사본만 여세요. 편집 원본은 따로 보관하세요." : substitute ? "원본은 그대로 두고 문장만 원소 획 글꼴에 옮겼습니다." :
      "‘편집 원본 열기’로 이어서 고칠 수 있습니다. 외부 글꼴이나 이미지를 썼다면 그 파일도 보관하세요."));
  }

  async function run(action) {
    if (sending) { return; }
    if (Studio.draw && Studio.draw.hasUnfinishedLine()) { return; }
    var quick = action === "quick";
    var font = quick || action === "ttf";
    var current = ticket;
    lock(true);
    $("code").hidden = true;
    if (font) {
      forgetFile();
      activeJob = { ticket: current, cancelled: false };
      placeJob();
      jobPanel.hidden = false;
      phase.textContent = "글꼴 준비 중…";
      stopButton.disabled = false;
      progress.removeAttribute("value");
    }
    status(font ? "글꼴 파일을 만드는 중입니다. 이 탭을 열어 두세요." : "내 문장과 글꼴을 준비하는 중입니다.");
    try {
      await Studio.api.settled({ timeoutMs: 10000 });
      if (font) { checkJob(activeJob); }
      else if (ticket !== current) { throw Object.assign(new Error(), { code: "EXPORT_SOURCE_CHANGED" }); }
      var pkg = action === "project" ? Studio.package() : drawnPackage();
      var chosen = names(pkg);
      if (font) { await makeFont(pkg, chosen, quick, activeJob); }
      else if (action === "html" || action === "copy") { await savePage(pkg, chosen, action === "copy"); }
      else { await saveProject(pkg, chosen, action); }
      if (ticket !== current) {
        forgetFile();
        status("내보내는 동안 작업이 바뀌었습니다. 받은 파일은 시작할 때의 모양입니다. 지금 모양으로 다시 받으세요.", true);
      } else if (quick) { status(""); }
    } catch (error) {
      if (activeJob && activeJob.cancelled) {
        var notice = "글꼴 파일 만들기를 취소했습니다. 같은 설정으로 다시 받을 수 있습니다.";
        status(notice);
        Studio.message(notice, "info");
        return;
      }
      var line = errorText(error);
      status(line, true);
      Studio.message(line, "error");
    } finally {
      var restoreFocus = jobPanel.contains(document.activeElement) || activeJob && activeJob.cancelled && !dialog.contains(document.activeElement);
      activeJob = null;
      jobPanel.hidden = true;
      placeJob();
      lock(false);
      if (restoreFocus && dialog.open) { ($("ttf").disabled ? $("close") : $("ttf")).focus(); }
    }
  }

  $("close").addEventListener("click", function () { dialog.close(); });
  $("name").addEventListener("input", invalidate);
  dialog.querySelector("fieldset").addEventListener("change", invalidate);
  ["ttf", "html", "copy", "project", "legacy", "new"].forEach(function (action) {
    $(action).addEventListener("click", function () { run(action); });
  });
  $("woff").addEventListener("click", function () {
    if (!last || !last.result.woff) { return; }
    window.FontKkuExport.download(last.result.woff, last.stem + ".woff");
    status(last.stem + ".woff를 다운로드 목록에서 확인하세요. 웹에서 글꼴 파일로 연결할 수 있습니다.");
  });
  sentence.addEventListener("input", invalidate);
  Studio.on("load", resetName);
  Studio.on("change", invalidate);
  resetName();
  Studio.use = { open: open, adoptName: adoptName, quick: function () { return run("quick"); }, busy: function () { return sending; },
    escape: text, automaticName: automaticName, postscriptName: postscriptName, pageAssets: function () { return collect(drawnPackage()); }, excluded: excluded };
})();
