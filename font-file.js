(function () {
  "use strict";
  const { el, check, string, oneOf, jsonDownload, action, say, copy, start } = KkuCreative;
  const tools = KkuTools;
  const names = FontKkuFontNames;
  const catalog = FontKkuThemes;
  // 화면에는 비교실의 이름을 쓰고, 내려받을 때는 이미 설치한 글꼴과 같은 이름을 쓴다.
  const sources = { auto:{ label:names.name("auto"), family:"세벌식", group:"획으로 만든 글꼴" } };
  function addFonts(ids, group) {
    for (const id of ids) {
      if (!names.fileFont(id) || Object.hasOwn(sources, id)) continue;
      sources[id] = { label:names.name(id), family:names.entry(id)?.exportName || catalog.fonts[id].name, font:id, group };
    }
  }
  const group = kind => Object.keys(catalog.fonts).filter(id => catalog.fonts[id].group === kind);
  addFonts(group("system"), "획으로 만든 글꼴");
  addFonts(catalog.lineup?.groups.new || [], "새 글꼴");
  addFonts(group("sprite"), "그림 자소판");
  addFonts(group("texture"), "획 표현");
  for (const id of ["pilgi", "dunggeun", "butgeul"]) {
    sources[id + "-box"] = {
      label:names.name(id) + " 세트", family:sources[id].family + " 세트",
      jamoSet:id + "-box", group:"그림 세트"
    };
  }
  sources["vector-pixel"] = { label:"픽셀", family:"픽셀", font:"sprite-system", jamoSet:"pixel", group:"벡터 자소" };
  function defaultName(id) {
    return "폰꾸 " + sources[id].family;
  }
  const source = el("file-source");
  const text = el("cr-text");
  const name = el("file-name");
  const scope = el("file-scope");
  const status = el("file-status");
  const ttf = el("file-ttf");
  const woff = el("file-woff");
  const host = el("file-preview");
  const subset = () => scope.value === "text";
  const custom = () => source.value === "pen" || source.value === "mix";
  const errors = {
    EXPORT_NO_HANGUL:"문구에 한글을 넣거나 한글 전체를 선택해 주세요.",
    EXPORT_UNSUPPORTED_FACE:"이 재료는 웹에서만 쓸 수 있어요. 다른 글꼴을 선택해 주세요.",
    EXPORT_NO_GLYPHS:"그릴 수 있는 한글이 없어요. 원본 그림을 확인해 주세요.",
    EXPORT_SOURCE_CHANGED:"도중에 글꼴이 바뀌었어요. 다시 시도해 주세요.",
    EXPORT_JAMO_SET_NOT_LOADED:"그림 세트를 읽지 못했어요. 다시 열어 주세요."
  };
  let pen, mix, pending, cache, report, webRule, serial = 0;

  for (const [id, entry] of Object.entries(sources)) {
    if (source.lastElementChild?.label !== entry.group) {
      const group = document.createElement("optgroup");
      group.label = entry.group;
      source.append(group);
    }
    source.lastElementChild.append(new Option(entry.label, id));
  }
  woff.hidden = typeof CompressionStream !== "function";
  el("file-woff-note").hidden = !woff.hidden;

  function normalize(data) {
    check(data && typeof data === "object");
    check(!data.format || data.format === "font-kku-file-settings",
      "이 파일은 작업실에서 열어 주세요. 여기서는 손글씨·AI 글꼴·섞기 결과를 읽어요.");
    const project = data.cells ? data : data.pen;
    const id = project ? "pen" : data.mix ? "mix" : oneOf(data.source, Object.keys(sources));
    const out = { source:id, scope:oneOf(data.scope ?? "all", ["all", "text"]) };
    if (id === "pen") out.pen = PenKit.normalize(project);
    if (id === "mix") {
      out.mix = KkuMix.normalize(data.mix);
      check(out.mix.unit === "jamo", "한 글자씩 섞은 문구는 웹에서 사용하세요. 자모별로 섞으면 글꼴 파일이 됩니다.");
    }
    const label = id === "pen" ? out.pen.name : id === "mix" ? "나의 섞은 글씨" : defaultName(id);
    out.name = string(data.name ?? label, name.maxLength);
    out.text = string(data.text ?? out.pen?.text ?? text.defaultValue, text.maxLength);
    return out;
  }

  function read() {
    const data = { format:"font-kku-file-settings", source:source.value, scope:scope.value, text:text.value, name:name.value.trim() };
    if (source.value === "pen") data.pen = { ...pen, text:text.value, name:data.name };
    if (source.value === "mix") data.mix = mix;
    return data;
  }

  function shareScope() {
    const included = source.value === "pen" ? "편집할 수 있는 원본 그림" :
      source.value === "mix" ? "섞기 규칙 전체와 씨앗" : "글꼴 선택";
    return "글꼴 이름, 문구, 범위와 " + included + "을 함께 보냅니다. 받는 사람이 직접 파일을 만들 수 있어요.";
  }

  function showSource() {
    PenKit.clear(host);
    host.style.removeProperty("--fy-design");
    host.removeAttribute("font");
    host.removeAttribute("jamo-set");
    const id = source.value;
    if (id === "pen") {
      PenKit.apply(host, "pen-download");
    } else if (id === "mix") {
      host.style.setProperty("--fy-design", "my-mix");
    } else {
      const { font, jamoSet } = sources[id];
      if (font) host.setAttribute("font", font);
      if (jamoSet) host.setAttribute("jamo-set", jamoSet);
    }
    el("file-source-label").textContent = source.selectedOptions[0].text;
    const compare = el("file-compare");
    compare.href = names.fileFont(id) ? "./fonts.html?font=" + encodeURIComponent(id) : "./fonts.html";
    el("file-edit").hidden = !custom();
    el("file-preserve").textContent = id === "pen"
      ? "손글씨와 자모 그림, 글꼴 이름과 문구를 JSON으로 받아 두세요. 손글씨 도구에서 다시 열 수 있어요."
      : id === "mix" ? "글꼴을 섞은 규칙과 씨앗을 JSON으로 저장하면 여기서 다시 열어 고칠 수 있어요."
      : "이름과 글꼴 선택, 문구와 범위를 JSON으로 저장하면 여기서 다시 열 수 있어요.";
    el("file-save").textContent = custom() ? "편집 원본 JSON ↓" : "설정 JSON ↓";
    FontKku.refresh(host);
  }

  function summary() {
    const content = text.value.normalize("NFC");
    const preview = Array.from(content).slice(0, 72).join("");
    if (host.dataset.source !== preview) FontKku.refresh(host, { text:preview });
    const count = new Set(content.match(/[가-힣ㄱ-ㅣ]/gu)).size;
    const hint = subset() ? "문구에 있는 서로 다른 한글 " + count.toLocaleString("ko-KR") + "자만 담습니다." :
      "문구를 바꿔도 한글 전체를 담습니다.";
    el("file-count").textContent = (content.length > preview.length ? "처음 72자만 미리 보여요. " : "") + hint;
    el("file-scope-label").textContent = subset() ? "문장판" : "한글 전체";
    el("file-caption").textContent = (name.value.trim() || "글꼴 이름을 입력하세요") + (subset() ? " · 문장판" : "");
    el("file-limit").textContent = subset() ?
      "문구에 없는 한글과 영문, 숫자, 기호는 빠져요. 설치 목록에서 구별하도록 이름에 ‘문장판’과 번호를 붙여요." :
      "한글 외의 영문, 숫자, 문장 부호는 담지 않아요.";
  }

  function busy(value) {
    ttf.disabled = woff.disabled = value;
    el("file-work").hidden = !value;
    el("file-options").parentElement.setAttribute("aria-busy", String(value));
  }

  function cancel(message) {
    if (!pending) return;
    pending = null;
    busy(false);
    status.textContent = message;
  }

  function invalidate() {
    serial++;
    cache = report = webRule = null;
    el("file-report").hidden = true;
    status.textContent = "";
    cancel("설정이 바뀌어 만들기를 멈췄어요.");
    summary();
  }

  function restore(input) {
    const data = normalize(input);
    if (data.pen) {
      PenKit.register(data.pen, "pen-download");
      pen = data.pen;
    }
    if (data.mix) {
      KkuMix.register(data.mix);
      mix = data.mix;
    }
    if (data.pen || data.mix) {
      const old = source.querySelector(`option[value="${data.source}"]`);
      const label = data.pen ? "가져온 글꼴 원본" : "내가 섞은 글꼴";
      if (!old) source.prepend(new Option(label, data.source));
    }
    source.value = data.source;
    name.value = data.name;
    text.value = data.text;
    scope.value = data.scope;
    showSource();
    invalidate();
  }

  async function importFile(file) {
    check(file.size <= 32 * 1024 * 1024, "32 MB 이하의 JSON으로 열어 주세요.");
    const version = ++serial;
    let data;
    try { data = JSON.parse(await file.text()); }
    catch (_) { throw new Error("파일을 읽지 못했어요. 편집 원본 JSON을 선택해 주세요."); }
    if (version !== serial) return;
    restore(data);
    say("원본을 열었어요. 이름과 담을 글자를 확인해 주세요.");
  }

  function progress(value) {
    const percent = Math.round(value * 100);
    el("file-progress").value = percent;
    el("file-percent").textContent = percent + "%";
  }

  // 이름과 범위뿐 아니라 원본 그림이나 섞기 규칙이 다르면 PostScript 이름도 다르게 만든다.
  function identity() {
    const data = read();
    check(data.name && /^[가-힣ㄱ-ㅣa-zA-Z0-9 _.-]+$/u.test(data.name) && /[가-힣ㄱ-ㅣa-zA-Z0-9]/u.test(data.name),
      "글꼴 이름에는 한글, 영문, 숫자, 공백과 - _ . 만 쓸 수 있어요.");
    const selection = subset() ? data.text : undefined;
    const artwork = data.pen && [data.pen.cells, data.pen.reuse, data.pen.stroke];
    const hash = FontStudioDrawModel.fnv1a(JSON.stringify([data.name, data.source, selection, artwork || data.mix]));
    const familyName = data.name + (subset() ? " 문장판 " + hash.slice(0, 6) : "");
    return { familyName, postscriptName:"FontKku-" + hash, text:selection };
  }

  function results(result, format, filename, id) {
    const stats = result.report;
    const sample = chars => chars.length + "개" + (chars.length ? " · " + chars.slice(0, 15).join(" ") + (chars.length > 15 ? " …" : "") : "");
    const labels = {
      "글꼴 이름":id.familyName,
      "담은 글자":stats.glyphs === 11223 ? "한글 11,172자와 자모 51자" : stats.glyphs.toLocaleString("ko-KR") + "자",
      "빠진 글자":sample(stats.missing),
      "일부만 그린 글자":sample(stats.partial.map(entry => entry.char)),
      "한글 외 제외":sample(stats.skipped)
    };
    if (stats.unclipped) labels["자르지 못한 획 묶음"] = stats.unclipped + "개";
    const excess = stats.verticalOverflow;
    if (excess) {
      labels["세로 범위를 넘는 글자"] = excess.count + "개 (" + excess.examples.join(" ") + ") · 1em을 1,000으로 볼 때 위로 최대 " +
        excess.above + ", 아래로 최대 " + excess.below;
    }
    if (result[format]) labels["파일 크기"] = (result[format].byteLength / 1024).toFixed(1) + " KB";
    const table = el("file-stats");
    table.replaceChildren();
    for (const [label, value] of Object.entries(labels)) {
      const term = document.createElement("dt");
      const entry = document.createElement("dd");
      term.textContent = label;
      entry.textContent = value;
      table.append(term, entry);
    }
    report = { familyName:id.familyName, format, ...stats };
    el("file-report").hidden = false;
    webRule = format === "woff" && result.woff && !stats.missing.length && !stats.partial.length ?
      `@font-face {\n  font-family: "${id.familyName}";\n  src: url("./${filename}") format("woff");\n  font-display: swap;\n}\n\nbody { font-family: "${id.familyName}", sans-serif; }` : "";
    el("file-css").hidden = !webRule;
  }

  async function create(format) {
    if (pending) return;
    const job = {};
    pending = job;
    const current = () => pending === job;
    busy(true);
    progress(0);
    status.textContent = subset() ? "문구의 한글을 만들고 있어요." : "한글 전체를 만들고 있어요. 시간이 조금 걸려요.";
    try {
      const id = identity();
      if (!cache) {
        const options = { ...id, onProgress(value) {
          if (!current()) throw new DOMException("Cancelled", "AbortError");
          progress(value);
        } };
        const built = sources[source.value];
        const result = source.value === "pen" ? await PenKit.exportFont(pen, options) :
          await FontKkuExport.exportFont({ ...options, font:built?.font, jamoSet:built?.jamoSet, design:mix && source.value === "mix" ? "my-mix" : undefined });
        if (!current()) return;
        cache = result;
      }
      const filename = id.familyName.replace(/^\.+/, "").replaceAll(" ", "-") + "." + format;
      results(cache, format, filename, id);
      const { missing, partial, skipped, verticalOverflow } = cache.report;
      if (missing.length || partial.length) {
        status.textContent = "빠진 글자나 획이 있어 파일을 저장하지 않았어요. 보고서를 확인해 주세요.";
        cache = null;
        return;
      }
      if (!cache[format]) {
        status.textContent = "이 브라우저에서는 TTF로 저장해 주세요.";
        return;
      }
      FontKkuExport.download(cache[format], filename);
      status.textContent = (format === "ttf" ? `설치한 뒤 문서 앱의 글꼴 목록에서 ‘${id.familyName}’ 이름을 찾으세요.` :
        "WOFF와 CSS를 같은 폴더에 두고 아래 웹용 CSS를 사용하세요.") + (skipped.length ? " 한글 외의 문자는 제외했어요." : "") +
        (verticalOverflow ? " 보고서에 표시된 글자가 입력 칸에서 잘리면 줄 간격이나 자모 위치를 조정해 주세요." : "");
    } catch (error) {
      if (current()) status.textContent = errors[error.code] || (error instanceof TypeError && !error.code
        ? error.message : "글꼴을 만들지 못했어요. 원본 그림과 이름을 확인하고 다시 시도해 주세요.");
    } finally {
      if (current()) { pending = null; busy(false); }
    }
  }

  text.addEventListener("input", invalidate);
  name.addEventListener("input", invalidate);
  scope.addEventListener("change", invalidate);
  source.addEventListener("change", () => {
    name.value = source.value === "pen" ? pen.name : source.value === "mix" ? "나의 섞은 글씨" : defaultName(source.value);
    showSource();
    invalidate();
  });
  el("file-input").addEventListener("change", async event => {
    const file = event.target.files[0];
    event.target.value = "";
    if (!file) return;
    try { await importFile(file); }
    catch (error) { say(error.message, true); }
  });
  action("file-open", () => el("file-input").click());
  action("file-edit", () => {
    const data = read();
    if (data.pen) tools.send("handwriting.html", { text:data.text, pen:data.pen });
    else {
      check(data.text.length <= 80, "섞기에서 열려면 문구를 80자 이내로 줄여 주세요.");
      tools.send("mix.html", { text:data.text, mix:data.mix });
    }
  });
  action("file-ttf", () => create("ttf"));
  action("file-woff", () => create("woff"));
  action("file-cancel", () => cancel("만들기를 취소했어요."));
  action("file-save", () => {
    const data = read();
    jsonDownload(data.pen || data, data.name + (custom() ? "-원본" : "-설정"));
  });
  action("file-css", () => copy(webRule, "웹용 CSS를"));
  action("file-report-save", () => jsonDownload(report, report.familyName + "-보고서"));
  KkuCreative.sampleField(name);
  const queryFont = new URLSearchParams(location.search).get("font");
  if (!location.hash && queryFont && names.fileFont(names.canonical(queryFont))) {
    restore({ source:names.canonical(queryFont) });
  } else {
    showSource();
    summary();
    if (!location.hash && queryFont) say("이 글꼴은 여기에서 받을 수 없어요. 목록에서 다른 글꼴을 선택해 주세요.", true);
  }
  start({ prefix:"f1", read, restore, receive:restore, scope:shareScope });
})();
