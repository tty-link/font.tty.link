/* 편집 중에는 문장과 조합 설정만 기억하고, 새로 고침에 대비해 이 탭(sessionStorage)에도 둔다. 배정과 견본은 그때그때 같은 계획에서 만든다. */
(function () {
  "use strict";

  const mix = window.FontKkuMix;
  const renderer = window.FontKkuMixRenderer;
  const restricted = globalThis.origin === "null" && /^https?:$/.test(location.protocol);
  const $ = id => document.getElementById(id);
  const assets = $("reading-assets");
  const resources = new Map();
  let reading = window.FontKkuReading;
  let canRead = !assets && !!reading;
  let loading;
  let failed = !assets && !canRead;
  let selection;
  const uses = { auto: "자동", text: "본문", display: "제목" };
  const readingLabel = value => uses[value.mode];
  const readingExample = "봄밤의 빵집은 오늘도 따뜻한 빵을 굽습니다.\n흙길 끝 작은 가게에서 꼭 만나기로 해요.";
  const defaults = mix.normalize();
  const roles = { initial: "첫소리", medial: "모음", final: "받침" };
  const names = Object.fromEntries(mix.fonts.map(f => [f.id, f.name]));
  const presets = Object.fromEntries(mix.presets.map(p => [p.id, p]));
  const groups = { solo: "한 서체로", rule: "규칙으로", draw: "무작위로" };
  // 세 갈래에서 두 가지씩, 한 줄마다 짜임·획·배정 방식이 다른 견본을 놓는다.
  const ranges = {
    featured: ["shout", "twins", "stepping", "horizon", "whisper", "collage"].map(id => presets[id]),
    all: mix.presets
  };
  for (const id of Object.keys(groups)) { ranges[id] = mix.presets.filter(p => p.group === id); }
  const last = { solo: "shout", rule: "ink", draw: "lottery" };
  const options = new URLSearchParams(location.hash.slice(1));
  const initial = mix.presets.find(p => p.id === options.get("preset")) || mix.presets[0];
  const family = mix.fonts.find(font => font.id === options.get("family")) || mix.fonts[0];
  let doc = {
    text: options.has("example") ? initial.sample : $("words").value,
    settings: mix.normalize({ preset: initial.id, family: family.id }),
    size: Math.max(34, Math.min(82, Math.floor((innerWidth - 76) / 6)))
  };
  const requestedMode = options.get("mode");
  const sizeParam = options.get("size");
  const requestedSize = /^[1-9]\d{1,2}$/.test(sizeParam) && Number(sizeParam) <= 120 ? Number(sizeParam) : 0;
  if (requestedSize >= 20) { doc.size = requestedSize; }
  const past = [];
  const future = [];
  const mobile = matchMedia("(max-width: 825px)");
  let editing;
  let syllables = [];
  let selected = 0;
  let toast;
  let active = false;
  let comparing = false;
  let edits = 0;
  const shownReading = () => canRead && !comparing ? doc.reading : undefined;
  const current = () => presets[doc.settings.preset];
  const mode = () => current().group;
  const groupPresets = () => ranges[mode()];
  const label = key => roles[key] || key;

  function node(tag, text, className) {
    const el = document.createElement(tag);
    if (text !== undefined) { el.textContent = text; }
    if (className) { el.className = className; }
    return el;
  }

  function tell(text) {
    clearTimeout(toast);
    $("notice").textContent = text;
    toast = setTimeout(() => { $("notice").textContent = ""; }, 3400);
  }

  function fail(error) {
    $("failure").hidden = false;
    $("failure").textContent = "조합을 표시할 수 없습니다. " + error.message;
  }

  function remember(next, field, deferWords = false) {
    if (JSON.stringify(next) === JSON.stringify(doc)) {
      if (comparing) { comparing = false; update(); }
      return;
    }
    // 도구가 도착하기 전에 직접 수정한 항목은 앞서 요청한 예문이나 크기보다 우선한다.
    if (selection) {
      if (next.text !== doc.text) { delete selection.changes.text; }
      if (next.size !== doc.size) { delete selection.changes.size; }
    }
    comparing = false;
    edits++;
    if (!field || editing !== field) {
      past.push(doc);
      if (past.length > 80) { past.shift(); }
    }
    editing = field;
    future.length = 0;
    doc = next;
    watchLeaving();
    keep();
    if (deferWords && active) { queueWords(); }
    else { update(field); }
  }

  // 직접 적은 문장이나 고친 설정이 있을 때만 떠나기 전에 묻는다. 조합과 예문을 넘겨 본 것은 단추 한 번으로 되찾는다.
  // 늘 듣고 있으면 Firefox가 뒤로 가기용으로 이 화면을 남겨 두지 않으므로 물을 것이 있는 동안만 듣는다.
  const samples = new Set([readingExample, ...mix.presets.map(p => p.sample)]);
  const work = () => JSON.stringify([doc.text, doc.settings, doc.reading ?? null]);
  let kept;
  let guarding = false;
  function askLeaving(event) {
    event.preventDefault();
    event.returnValue = "";
  }
  function watchLeaving() {
    const { preset, family, edition, seed } = doc.settings;
    const plain = mix.normalize({ preset, family, edition, seed });
    const own = !samples.has(doc.text) || JSON.stringify(plain) !== JSON.stringify(mix.normalize(doc.settings));
    const needed = own && work() !== kept;
    if (needed === guarding) { return; }
    guarding = needed;
    window[needed ? "addEventListener" : "removeEventListener"]("beforeunload", askLeaving);
  }
  // 받은 문장, 연 조합, 저장한 조합은 다시 가져올 수 있다.
  function markKept() {
    kept = work();
    watchLeaving();
    keep();
  }

  // 새로 고치거나 다녀와도 이 탭에서 하던 조합을 잇는다. 탭을 닫으면 사라지고 다른 탭과 저장한 목록에는 닿지 않는다.
  // 문장을 들고 온 주소(draft·handoff)를 새로 열면 그 문장이 앞선다.
  const HERE = "font-kku.mix.tab";
  const address = () => location.pathname + location.search + location.hash;
  function keep() {
    try {
      sessionStorage.setItem(HERE, JSON.stringify({
        at: address(), named: doc.name !== undefined, saved: work() === kept,
        doc: window.FontKkuMixFiles.serialize({ ...doc, name: doc.name ?? "" })
      }));
    } catch (_error) { /* 저장 공간이 닫힌 창에서는 이 화면에만 남는다. */ }
  }
  async function resume() {
    const [visit] = performance.getEntriesByType("navigation");
    if ((options.has("draft") || options.has("handoff")) && visit?.type === "navigate") { return false; }
    try {
      const left = JSON.parse(sessionStorage.getItem(HERE));
      if (!left || left.at !== address() || JSON.parse(left.doc).version === 3 && !await prepareReading()) { return false; }
      const { name, ...rest } = window.FontKkuMixFiles.parse(left.doc);
      const next = left.named ? { ...rest, name } : rest;
      if (JSON.stringify(next) !== JSON.stringify(doc)) { past.push(doc); }
      doc = next;
      edits++;
      if (left.saved) { kept = work(); }
      return true;
    } catch (_error) { return false; }
  }

  function restore(from, to) {
    if (!from.length) { return; }
    selection = null;
    comparing = false;
    edits++;
    editing = null;
    to.push(doc);
    doc = from.pop();
    watchLeaving();
    keep();
    selected = 0;
    update();
  }

  function change(values) {
    remember({ ...doc, settings: mix.normalize({ ...doc.settings, ...values }) });
  }

  function choose(id) {
    if (id !== current().id) {
      selected = 0;
      change({ preset: id, edition: defaults.edition });
    }
  }

  function step(n) {
    const list = groupPresets();
    const i = list.indexOf(current());
    choose(list[(i + n + list.length) % list.length].id);
  }

  // 구판을 편집하는 동안에는 template 안의 네 파일을 요청하지 않는다.
  // 같은 파일을 기다리는 조작은 한 요청을 공유하고, 실패한 파일만 다시 받는다.
  function loadResource(source) {
    if (resources.has(source)) { return resources.get(source); }
    const pending = new Promise((resolve, reject) => {
      const el = document.createElement(source.localName);
      if (el.localName === "script") { el.async = false; }
      for (const attr of source.attributes) { el.setAttribute(attr.name, attr.value); }
      const timeout = setTimeout(() => finish(false), 8000);
      function finish(ok) {
        clearTimeout(timeout);
        el.onload = el.onerror = null;
        if (ok) { resolve(); return; }
        resources.delete(source);
        el.remove();
        reject(new Error("크기별 보정 도구를 읽지 못했습니다."));
      }
      el.onload = () => {
        if (el.localName === "link") { finish(!!el.sheet); return; }
        finish(el.src.endsWith("/reading-size.js") ? !!window.FontKkuReading?.normalize : !!window.FontKkuReadingHandoff?.link);
      };
      el.onerror = () => finish(false);
      assets.before(el);
    });
    resources.set(source, pending);
    return pending;
  }

  function prepareReading() {
    if (canRead || !assets) { return Promise.resolve(canRead); }
    if (loading) { return loading; }
    failed = false;
    loading = Promise.all([...assets.content.children].map(loadResource)).then(() => {
      reading = window.FontKkuReading;
      canRead = true;
      if (!restricted) { window.FontKkuReadingHandoff.link($("reading-lab"), labDocument); }
      return true;
    }).catch(() => {
      failed = true;
      return false;
    }).finally(() => {
      loading = null;
      readingControls();
    });
    readingControls();
    return loading;
  }

  async function chooseReading(mode, changes = {}, initial = false) {
    const request = { mode, changes: { ...selection?.changes, ...changes } };
    selection = request;
    const ok = canRead || await prepareReading();
    if (selection !== request) { return; }
    selection = null;
    if (!ok) { readingControls(); return; }
    if (initial) { doc = { ...doc, ...request.changes, reading: reading.normalize({ mode }) }; }
    else {
      if (request.changes.text) { selected = 0; }
      adjust({ mode }, request.changes);
    }
    if (!active) { readingControls(); }
  }

  function readingControls() {
    const value = doc.reading;
    const missing = value && !reading.available(value);
    const locked = (!canRead && !assets) || missing;
    const status = value && canRead && renderer.readingStatus(doc.size, value, doc.settings.edition);
    $("open-export").disabled = !!selection;
    $("reading-modes").setAttribute("aria-busy", !!loading);
    $("size").min = value ? 12 : 20;
    const paper = document.querySelector(".paper");
    paper.toggleAttribute("data-reading-small", !!value && doc.size < 48);
    paper.toggleAttribute("data-reading-body", !!value && doc.size < 48 && value.mode !== "display");
    for (const input of $("reading-modes").querySelectorAll("input")) {
      input.checked = input.value === (selection?.mode || value?.mode || "original");
      input.disabled = input.value !== "original" && !!locked;
    }
    $("reading-example").disabled = $("reading-small").disabled = !!locked;
    $("reading-actions").hidden = !value;
    $("copy-words").disabled = !doc.text;
    $("reading-before").hidden = !!locked;
    $("reading-before").disabled = !status || !status.active;
    $("reading-before").setAttribute("aria-pressed", comparing);
    $("reading-replace").hidden = !canRead || !missing;
    $("reading-details").hidden = !value || $("reading-more").getAttribute("aria-expanded") !== "true";
    $("reading-details").disabled = !!locked;
    if (value) {
      for (const key of ["strength", "identity"]) {
        const input = $("reading-" + key);
        if (input.valueAsNumber !== value[key]) { input.value = value[key]; }
        const output = input.nextElementSibling;
        if (output.value !== value[key] + "%") { output.value = value[key] + "%"; }
      }
      for (const key of ["variants", "gaps", "snap"]) { $("reading-" + key).checked = value[key]; }
    }
    let note;
    if (!active && !$("failure").hidden) {
      note = "자모 서체를 읽지 못해 원문을 표시합니다. 글과 조합 설정은 유지됩니다.";
      $("reading-before").disabled = true;
    } else if (loading) {
      note = "크기별 보정 도구를 준비하고 있습니다. 문장을 계속 편집해도 됩니다.";
    } else if (failed) {
      note = "보정 도구를 불러오지 못해 원래 모양을 유지합니다. " +
        (assets ? "쓰임을 다시 고르면 재시도합니다." : "조합실 파일을 확인하세요.");
    } else if (!value) {
      note = doc.settings.edition === 1
        ? "쓰임을 고르면 새 모양(2판)으로 3판 사본을 만듭니다. 12px부터 조절할 수 있습니다."
        : "자동·본문·제목을 고르면 12px부터 조절할 수 있는 3판 사본을 만듭니다.";
    } else if (missing) {
      note = value.profile + " " + value.revision + "판 보정표가 없어 원래 모양으로 표시합니다. 편집 원본에 요청한 설정을 보존합니다.";
    } else {
      const result = comparing ? "같은 크기의 원래 모양을 비교 중입니다." :
        status.active ? readingLabel(value) + " 보정을 시험하고 있습니다." : status.reason;
      note = "3판 사본 · " + result;
    }
    if (value && doc.size < 14) { note += " 12~13px는 짧은 문구로 먼저 확인하세요."; }
    if (value) { note += " ‘원래 모양’을 고르면 보정 없이 2판" + (doc.size < 20 ? "(20px)" : "") + "으로 돌아갑니다."; }
    if ($("reading-note").textContent !== note) { $("reading-note").textContent = note; }
    const lab = $("reading-lab");
    if (lab && !restricted) {
      lab.hash = new URLSearchParams({ preset: current().id, size: value ? doc.size : 16, mode: value ? value.mode : "auto" });
      lab.title = locked || doc.settings.edition !== 2 || !doc.text.trim()
        ? "새 탭에서 예문으로 열기" : "새 탭에서 이 문장과 같은 조합으로 비교하기";
    }
  }

  function adjust(values, changes = {}, field) {
    const settings = doc.settings.edition === 2 ? doc.settings : mix.normalize({ ...doc.settings, edition: 2 });
    remember({ ...doc, ...changes, settings, reading: reading.normalize({ ...doc.reading, ...values }) }, field);
  }

  function labDocument() {
    if (!canRead || doc.settings.edition !== 2 || (doc.reading && !reading.available(doc.reading))) { return null; }
    return { text: doc.text, settings: doc.settings, size: doc.reading ? doc.size : 16, reading: doc.reading || reading.defaults };
  }

  function wireReading() {
    const lab = $("reading-lab");
    if (restricted && lab) { lab.hidden = true; }
    else if (lab && canRead) { window.FontKkuReadingHandoff?.link(lab, labDocument); }
    else if (lab) {
      let opening = false;
      async function open(event) {
        if (canRead || event.defaultPrevented || event.button > 1 || doc.settings.edition === 1) { return; }
        event.preventDefault();
        if (opening) { return; }
        opening = true;
        const ready = await prepareReading();
        opening = false;
        if (ready) { lab.click(); }
      }
      lab.addEventListener("click", open);
      lab.addEventListener("auxclick", open);
    }
    $("reading-modes").onchange = event => {
      if (event.target.value !== "original") { chooseReading(event.target.value); return; }
      selection = null;
      if (!doc.reading) { readingControls(); return; }
      const { reading: removed, ...plain } = doc;
      remember({ ...plain, size: Math.max(20, plain.size) });
      tell("보정을 뺀 2판 모양입니다. 되돌리기로 3판 사본을 다시 볼 수 있습니다.");
    };
    $("reading-small").onclick = () => chooseReading("text", { size: 16 });
    $("reading-example").onclick = () => chooseReading("text", { text: readingExample, size: 16 });
    $("reading-before").onclick = () => {
      comparing = !comparing;
      update();
    };
    $("reading-replace").onclick = () => {
      const { profile, revision } = reading.defaults;
      adjust({ profile, revision });
      $("reading-more").focus({ preventScroll: true });
    };
    $("reading-more").onclick = () => {
      $("reading-details").hidden = !$("reading-details").hidden;
      $("reading-more").setAttribute("aria-expanded", !$("reading-details").hidden);
    };
    for (const key of ["strength", "identity"]) {
      const input = $("reading-" + key);
      input.oninput = () => adjust({ [key]: input.valueAsNumber }, {}, input.id);
      input.onchange = input.onblur = finishRange;
    }
    for (const key of ["variants", "gaps", "snap"]) {
      const input = $("reading-" + key);
      input.onchange = () => adjust({ [key]: input.checked });
    }
  }

  // 조합이나 바탕 서체가 바뀌면 화면 낭독기에 이름을 알린다. 처음 그릴 때와 문장·크기만 바뀔 때는 말하지 않는다.
  let spoken;
  function speak(preset) {
    const text = preset.name + " 조합" + (preset.group === "draw" ? "" : ", 바탕 서체 " + names[doc.settings.family]);
    if (spoken !== undefined && spoken !== text) { $("spoken").textContent = text; }
    spoken = text;
  }

  function presetControls() {
    const preset = current();
    speak(preset);
    last[preset.group] = preset.id;
    document.body.dataset.mode = preset.group;
    for (const el of document.querySelectorAll(".groups button")) {
      el.setAttribute("aria-pressed", el.dataset.group === preset.group);
    }
    const list = groupPresets();
    $("preset").value = preset.id;
    $("use").textContent = preset.use;
    $("position").textContent = list.indexOf(preset) + 1 + " / " + list.length;
    $("description").textContent = preset.description;
    $("description").hidden = doc.settings.edition === 1;
    $("previous").hidden = doc.settings.edition !== 1;
    $("undo").disabled = !past.length;
    $("redo").disabled = !future.length;
    $("words").rows = Math.min(4, doc.text.split(/\r\n?|\n/).length);
    updateLength();
    readingControls();
    $("size").value = doc.size;
    if ($("pixels").textContent !== doc.size + "px") { $("pixels").textContent = doc.size + "px"; } // 같은 값도 다시 쓰면 다시 읽는다
    $("suggested").textContent = preset.sample;
    for (const el of document.querySelectorAll(".writing button")) {
      if (el.id === "reading-example") {
        el.setAttribute("aria-pressed", doc.text === readingExample && doc.size === 16 && doc.reading?.mode === "text");
        continue;
      }
      el.hidden = el.id !== "suggested" && el.textContent === preset.sample;
      el.setAttribute("aria-pressed", el.textContent === doc.text);
    }
  }

  function inspect() {
    const glyph = syllables[selected];
    const solo = mode() === "solo";
    $("parts").replaceChildren();
    $("syllable").hidden = !glyph;
    if (!glyph) {
      $("trace-hint").textContent = "한글 음절을 입력하면 자모마다 어떤 서체를 썼는지 볼 수 있습니다.";
      return;
    }
    $("syllable").value = String(selected);
    const actual = $("preview").querySelectorAll('[part="glyph"][data-hangul="true"]')[selected];
    const jamoRoles = { initial: "choseong", medial: "jungseong", final: "jongseong" };
    for (const part of glyph.parts) {
      const el = node(solo ? "div" : "button", undefined, "part");
      el.dataset.role = part.role;
      const font = part.pair ? part.pair.map(id => names[id]).join(" + ") : names[part.source];
      el.append(node("b", part.jamo), roles[part.role], node("span", font));
      if (solo) {
        const draw = actual && actual.querySelector('[part~="' + jamoRoles[part.role] + '"]');
        if (draw) { el.append(node("small", "요청 굵기 " + getComputedStyle(draw).fontWeight)); }
      } else {
        const lock = doc.settings.locks[part.jamo] || doc.settings.locks[part.role];
        if (lock || part.protected) { el.append(node("small", lock ? "고정" : "보호")); }
        el.addEventListener("click", () => {
          $("target").value = part.jamo;
          $("fixed").value = part.source;
          showTarget();
          $("fixed").focus();
        });
      }
      $("parts").append(el);
    }
    $("trace-hint").textContent = solo
      ? "미리보기의 글자를 눌러 보세요. 실제 굵기는 서체가 지원하는 범위에 따라 달라집니다."
      : "글자를 눌러 살펴보고, 자모를 고르면 그 자모에 쓸 서체를 정할 수 있습니다.";
  }

  function showColors() {
    const bySource = $("sources").checked;
    document.body.classList.toggle("show-roles", $("color").checked);
    document.body.classList.toggle("show-sources", bySource);
    const key = $("source-key");
    key.hidden = !bySource || !syllables.length;
    key.replaceChildren();
    if (key.hidden) { return; }
    const used = new Set();
    for (const glyph of syllables) {
      for (const part of glyph.parts) {
        for (const id of part.pair || [part.source]) { used.add(id); }
      }
    }
    for (const { id, name } of mix.fonts) {
      if (!used.has(id)) { continue; }
      const entry = node("span", name);
      entry.dataset.keySource = id;
      entry.setAttribute("role", "listitem");
      key.append(entry);
    }
  }

  function drawControls(parts) {
    const s = doc.settings;
    const random = mode() === "draw";
    const genes = s.preset === "genes";
    $("draw-controls").hidden = !random;
    $("families").hidden = mode() === "rule";
    $("pinning").hidden = mode() === "solo";
    $("presets").hidden = !random;
    $("parents").hidden = !genes;
    $("family-grid").hidden = genes;
    $("compatibility").hidden = !random;
    if (random) {
      $("seed").value = s.seed;
      $("intensity").value = s.intensity;
      $("protect").checked = s.protect;
      const count = parts.filter(p => p.protected).length;
      $("draw-note").textContent = s.protect
        ? "겹받침·겹모음·쌍자음에 획이 덜 뭉치는 서체를 우선합니다. 이 문장에서 " + count + "곳을 바꿨습니다."
        : "획이 복잡한 자모도 뽑은 서체 그대로 씁니다.";
    }
    const ids = random ? (genes ? s.parents : s.palette) : [s.family];
    $("family-heading").textContent = random ? (genes ? "부모 서체" : "뽑을 서체") : "바탕 서체";
    $("family-count").textContent = random ? ids.length + (genes ? " / 2" : " / 6") : "";
    $("family-hint").textContent = !random ? "서체 하나로 자모의 크기와 무게를 달리해 봅니다."
      : genes ? "서로 다른 두 서체를 고르세요."
      : "두 가지에서 여섯 가지까지 고르세요. 숫자는 고른 순서입니다.";
    for (const el of $("family-grid").children) {
      const i = ids.indexOf(el.dataset.font);
      el.dataset.order = random ? i + 1 : "✓";
      el.setAttribute("aria-pressed", i !== -1);
    }
    if (random) {
      $("parent-a").value = s.parents[0];
      $("parent-b").value = s.parents[1];
      for (const el of $("presets").children) {
        el.hidden = genes && el.dataset.ids.split(",").length > 2;
        el.setAttribute("aria-pressed", el.dataset.ids === ids.join());
      }
      $("compatibility").textContent = (ids.length > 2 ? "처음 두 서체인 " : "") + names[ids[0]] + " · " + names[ids[1]] + " — " +
        mix.compatibility(ids[0], ids[1]).note;
    }
    const device = parts.some(p => renderer.materials[p.source].device) ||
      mode() !== "rule" && ids.some(id => renderer.materials[id].device);
    $("device-note").hidden = !device;
    if (mode() === "rule" && device) {
      $("trace-hint").textContent += " " + $("device-note").textContent;
    }
  }

  function showTarget() {
    const key = $("target").value;
    const locks = doc.settings.locks;
    if (locks[key]) { $("fixed").value = locks[key]; }
    $("pin").textContent = locks[key] ? "고정 바꾸기" : "고정하기";
    $("roll-part").disabled = !!locks[key];
  }

  function showPins() {
    const s = doc.settings;
    $("roll-part").hidden = mode() !== "draw";
    $("reset-pins").disabled = !Object.keys(s.locks).length;
    $("pins").replaceChildren();
    for (const [key, id] of Object.entries(s.locks)) {
      const el = node("button", label(key) + " · " + names[id] + " ×");
      el.setAttribute("aria-label", label(key) + " 고정 풀기");
      el.addEventListener("click", () => remember({ ...doc, settings: mix.lock(doc.settings, key, null) }));
      $("pins").append(el);
    }
    const rolls = Object.entries(s.rolls).map(([key, n]) => label(key) + " " + n + "회");
    $("rolls").textContent = mode() === "draw" && rolls.length ? "부분 뽑기 · " + rolls.join(", ") : "";
    showTarget();
  }

  // 견본은 조합 설정이나 저장 문장을 바꾸지 않는다. 구간은 글자소 단위로 고르고
  // 배정은 원문 전체의 코드 포인트 순번을 쓴다. '날씨'와 '변덕쟁이'도 미리보기와 같다.
  const segmenter = typeof Intl.Segmenter === "function" ? new Intl.Segmenter("ko") : null;
  let proofText;
  let passages;
  function preparePassages() {
    const text = doc.text.normalize("NFC");
    if (text === proofText) { return; }
    proofText = text;
    passages = [];
    let offset = 0;
    for (const line of text.split(/(\r\n?|\n)/)) {
      const trimmed = line.trimStart();
      const chars = segmenter ? Array.from(segmenter.segment(trimmed), g => g.segment) : Array.from(trimmed);
      const start = offset + Array.from(line.slice(0, line.length - trimmed.length)).length;
      offset += Array.from(line).length;
      for (let i = 0; i < chars.length; i += 6) {
        // 마지막 한두 글자도 앞말과 함께 보여 준다.
        const from = Math.max(0, Math.min(i, chars.length - 6));
        const part = chars.slice(from, from + 6).join("");
        if (!part.trim()) { continue; }
        const a = start + Array.from(chars.slice(0, from).join("")).length;
        passages.push({ part, excerpt: [a, a + Array.from(part).length] });
      }
    }
    if (!passages.length) { passages.push({ part: "", excerpt: [0, 0] }); }
    const labels = passages.map(({ part }, i) =>
      new Option((passages.length === 1 ? "내 문장" : "구간 " + (i + 1)) + " · " + (part || "빈 문장"), String(i)));
    $("passages").replaceChildren(...labels);
    // 쌍자음이 원문 뒤에만 있을 때도 '짝꿍'의 두 서체가 보이는 구간으로 시작한다.
    let chosen = 0;
    if (passages.length > 1) {
      const { glyphs } = mix.plan(text, { preset: "twins" });
      const pair = glyphs.findIndex(g => g.parts.some(p => p.pair));
      const index = pair < 0 ? glyphs.findIndex(g => g.parts.length) : pair;
      chosen = Math.max(0, passages.findIndex(({ excerpt: [a, b] }) => a <= index && index < b));
    }
    $("compare-text").value = String(chosen);
  }

  // '수평선'처럼 폭이 넓은 조합도 한 줄로 견주도록 실제 너비를 재고 모두 같은 크기로 맞춘다.
  function fitSamples(boxes, preferred) {
    for (const box of boxes) { box.style.whiteSpace = "nowrap"; }
    let size = preferred;
    for (const box of boxes) {
      let width = 0;
      for (const host of box.children) { width += host.getBoundingClientRect().width; }
      if (width) { size = Math.min(size, Math.floor(preferred * (box.clientWidth - 6) / width)); }
    }
    size = Math.max(doc.reading ? 12 : 20, size);
    // 새 보정은 연속값이라 1px 차이도 마지막 크기에서 다시 계산한다.
    const redraw = doc.reading ? size !== preferred : renderer.isSmall(preferred) !== renderer.isSmall(size);
    for (const box of boxes) {
      box.style.whiteSpace = "";
      if (redraw || size === preferred) { continue; }
      for (const host of box.children) { host.style.fontSize = size + "px"; }
    }
    return redraw ? size : 0;
  }

  function smallProof() {
    const el = $("mobile-sample");
    if (!mobile.matches) { renderer.clear(el); return; }
    const { excerpt } = passages[Number($("compare-text").value)] || passages[0];
    const limit = Math.max(20, Math.min(42, Math.floor((el.clientWidth - 6) / 6)));
    const size = doc.reading ? Math.min(doc.size, limit) : limit;
    const reading = shownReading();
    renderer.render(el, proofText, doc.settings, { size, excerpt, reading });
    const smaller = fitSamples([el], size);
    if (smaller) { renderer.render(el, proofText, doc.settings, { size: smaller, excerpt, reading }); }
  }

  // 처음에는 대표 조합, 특정 서체나 조합을 편집하면 그 갈래를 보여 준다.
  // 사용자가 직접 고른 범위는 글이나 설정을 바꿔도 유지한다.
  let range = options.has("all") ? "all" : null;
  let order;
  function setRange(id) {
    range = id;
    order = null;
    if ($("blind").checked) {
      order = ranges[id].slice();
      // 같은 자리에 남는 견본 없이 섞되 이름을 다시 보여도 그 자리에서 확인하게 한다.
      for (let i = order.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * i);
        [order[i], order[j]] = [order[j], order[i]];
      }
    }
    compare();
  }

  // 미리보기를 먼저 보여 주고 짧은 견본을 나눠 그린다.
  let waiting;
  let frame;
  let pendingWords;

  function updateLength() {
    $("length").textContent = doc.text.length + " / 240";
    $("length-note").hidden = doc.text.length < 240 &&
      Array.from(doc.text.replace(/\r\n?/g, "\n").normalize("NFC")).length === doc.text.length;
  }

  // 짧은 문장은 조합 중에도 바로 그린다. 긴 문장은 입력을 즉시 이력에 담고 미리보기 갱신만 모은다.
  // 확정 전에 다른 문서를 열거나 되돌려도 앞선 작업이 뒤늦게 덮어쓰지 않는다.
  function queueWords() {
    clearTimeout(waiting);
    cancelAnimationFrame(frame);
    clearTimeout(pendingWords);
    $("cards").removeAttribute("data-ready");
    $("preview").setAttribute("aria-busy", "true");
    $("undo").disabled = !past.length;
    $("redo").disabled = !future.length;
    updateLength();
    pendingWords = setTimeout(() => update("words"), 90);
  }
  let cardKey = "";
  function nameCards() {
    const blind = $("blind").checked;
    $("cards").classList.toggle("blind", blind);
    for (const [i, card] of Array.from($("cards").children).entries()) {
      const preset = presets[card.dataset.id];
      const button = card.querySelector("button");
      const chosen = preset === current();
      card.toggleAttribute("data-current", !blind && chosen);
      const caption = chosen && doc.settings.edition === 1 ? "이전 모양" : preset.use;
      card.querySelector(".between span").textContent = blind ? "" : caption;
      if (blind) {
        button.removeAttribute("aria-pressed");
        // 예전 이름 가리기 주소로 들어오면 파일과 같은 번호를 보여 준다.
        const number = order ? i + 1 : mix.presets.indexOf(preset) + 1;
        button.textContent = "견본 " + String(number).padStart(2, "0");
      } else {
        button.setAttribute("aria-pressed", chosen);
        button.textContent = preset.name;
      }
    }
  }

  function compare(typing) {
    if (!active) { return; }
    clearTimeout(waiting);
    cancelAnimationFrame(frame);
    const custom = options.has("preset") || options.has("family") ||
      current().id !== defaults.preset || doc.settings.family !== defaults.family;
    const scope = range || (custom ? mode() : "featured");
    $("show-" + scope).checked = true;
    const list = order || ranges[scope];
    const value = $("compare-text").value;
    const passage = passages[Number(value)];
    const text = passage ? proofText : value;
    const excerpt = passage ? passage.excerpt : [0, Array.from(value).length];
    const { preset, ...settings } = doc.settings;
    const previous = settings.edition === 1 ? preset : null;
    const reading = shownReading();
    const limit = innerWidth <= 600 ? 42 : 48;
    let size = doc.reading ? Math.min(doc.size, limit) : limit;
    const key = JSON.stringify([scope, list.map(p => p.id), previous, settings, text, excerpt, size, reading]);
    const cards = $("cards");
    $("compare-note").textContent = !passage ? "비교용 예문입니다. 내 문장은 바뀌지 않습니다."
      : !/[가-힣]/.test(passage.part) ? "한글이 있는 구간이나 예문을 골라 보세요."
      : "견본을 누르면 내 문장을 그 조합으로 크게 봅니다.";
    if (key === cardKey && cards.hasAttribute("data-ready")) { nameCards(); return; }
    cardKey = key;
    cards.removeAttribute("data-ready");
    waiting = setTimeout(() => {
      for (const el of cards.querySelectorAll(".mini")) { renderer.clear(el); }
      cards.replaceChildren();
      cards.dataset.range = scope;
      let next = 0;
      const jobs = [];
      for (const p of list) {
        const card = node("div", undefined, "card");
        card.dataset.group = p.group;
        card.dataset.id = p.id;
        const bar = node("div", undefined, "between");
        const button = node("button");
        button.addEventListener("click", () => {
          range = scope;
          choose(p.id);
          $("preset").focus({ preventScroll: true });
          document.querySelector(".groups").scrollIntoView({ block: "start" });
        });
        bar.append(button, node("span"));
        const box = node("div", undefined, "mini");
        box.setAttribute("aria-hidden", "true");
        card.append(bar, box);
        cards.append(card);
        jobs.push(() => {
          if (excerpt[1] > excerpt[0]) {
            // 옛 파일의 현재 조합만 이전 모양을 지킨다. 다른 견본은 누르면 보게 될 새 모양이다.
            const edition = p.id === preset ? settings.edition : defaults.edition;
            renderer.render(box, text, { ...settings, preset: p.id, edition }, { size, excerpt, reading });
          } else {
            box.textContent = "문장을 입력해 주세요";
          }
        });
      }
      nameCards();
      function paint() {
        try {
          const started = performance.now();
          do { jobs[next++](); } while (next < jobs.length && performance.now() - started < 28);
          if (next === jobs.length) {
            const smaller = fitSamples(cards.querySelectorAll(".mini"), size);
            if (!smaller) {
              cards.setAttribute("data-ready", "");
              return;
            }
            size = smaller;
            next = 0;
          }
          frame = requestAnimationFrame(paint);
        } catch (error) { fail(error); }
      }
      paint();
    }, typing ? 230 : 0);
  }

  function finishRange(event) {
    if (editing !== event.target.id) { return; }
    editing = null;
    update();
  }

  function update(field) {
    if (!active && $("failure").hidden) { return; }
    if (field !== "words" && $("words").value !== doc.text.replace(/\r\n?/g, "\n")) { $("words").value = doc.text; }
    if (!active) {
      presetControls();
      $("preview").textContent = doc.text;
      $("empty").hidden = !!doc.text;
      return;
    }
    const pending = pendingWords !== undefined;
    if (pending) {
      clearTimeout(pendingWords);
      pendingWords = undefined;
      $("preview").removeAttribute("aria-busy");
    }
    if (!pending && (field === "size" || field === "reading-strength" || field === "reading-identity")) {
      // 손잡이를 움직이는 동안에는 240자를 다시 만들지 않는다. 놓을 때 한 번만
      // 최종 굵기와 실제 크기로 모든 견본을 맞춘다.
      if (field === "size") {
        for (const host of $("preview").children) { host.style.fontSize = doc.size + "px"; }
        $("pixels").textContent = doc.size + "px";
      }
      if (doc.reading) {
        clearTimeout(waiting);
        cancelAnimationFrame(frame);
        readingControls();
        if (canRead) { renderer.previewReading($("preview"), doc.size, shownReading()); }
      }
      return;
    }
    presetControls();
    try {
      const plan = renderer.render($("preview"), doc.text, doc.settings,
        { size: doc.size, reading: shownReading(), editing: true });
      $("failure").hidden = true;
      $("empty").hidden = !!doc.text;
      syllables = plan.glyphs.filter(g => g.parts.length);
      if (selected >= syllables.length) { selected = 0; }
      $("syllable").replaceChildren(...syllables.map((g, i) => new Option(i + 1 + " · " + g.text, String(i))));
      inspect();
      showColors();
      drawControls(syllables.flatMap(g => g.parts));
      showPins();
      preparePassages();
      smallProof();
      compare(field === "words");
    } catch (error) { fail(error); }
  }

  function toggleFamily(id) {
    const s = doc.settings;
    if (mode() === "solo") { change({ family: id }); return; }
    const palette = s.palette.includes(id) ? s.palette.filter(other => other !== id) : s.palette.concat(id);
    if (palette.length < 2) { tell("다른 서체를 먼저 더해 두 가지 이상을 남겨 주세요."); return; }
    if (palette.length > 6) { tell("선택한 서체를 하나 빼면 새 서체를 더할 수 있습니다."); return; }
    change({ palette });
  }

  function buildControls() {
    $("total").textContent = mix.presets.length;
    for (const el of document.querySelectorAll(".groups button")) {
      el.querySelector("small").textContent = ranges[el.dataset.group].length;
    }
    for (const el of $("ranges").querySelectorAll("input")) {
      el.parentElement.querySelector("small").textContent = ranges[el.value].length;
    }
    for (const [id, name] of Object.entries(groups)) {
      const group = node("optgroup");
      group.label = name;
      for (const p of ranges[id]) { group.append(new Option(p.name, p.id)); }
      $("preset").append(group);
    }
    for (const { name, ids } of mix.palettes.concat([{ name: "내장 6종", ids: defaults.palette }])) {
      const button = node("button", name);
      button.dataset.ids = ids.join();
      button.addEventListener("click", () => {
        if (current().id === "genes") { change({ parents: ids.slice(0, 2) }); }
        else { change({ palette: ids }); }
      });
      $("presets").append(button);
    }
    for (const { id, name } of mix.fonts) {
      const material = renderer.materials[id];
      const el = node("button");
      el.dataset.font = id;
      const sample = node("span", "ㅂㅏㅁ", "sample");
      sample.setAttribute("aria-hidden", "true");
      sample.style.fontFamily = material.family;
      sample.style.fontWeight = material.weight;
      el.append(sample, name);
      el.addEventListener("click", () => toggleFamily(id));
      $("family-grid").append(el);
      for (const key of ["fixed", "parent-a", "parent-b"]) { $(key).append(new Option(name, id)); }
    }
    for (const [key, role] of Object.entries(roles)) { $("target").append(new Option(role + " 전체", key)); }
    for (let n = 0x3131; n <= 0x3163; n++) {
      const jamo = String.fromCharCode(n);
      $("target").append(new Option(jamo + " 하나", jamo));
    }
  }

  function reroll(target) {
    const before = JSON.stringify(syllables);
    remember({ ...doc, settings: mix.reroll(doc.settings, target) });
    if (before === JSON.stringify(syllables)) { tell("다시 뽑았지만 이 문장의 서체는 같습니다."); }
  }

  function wire() {
    $("undo").onclick = () => restore(past, future);
    $("redo").onclick = () => restore(future, past);
    const words = $("words");
    $("copy-words").onclick = async () => {
      // 표시한 글자 선택 복사는 기존 계약대로 NFC다. 원문 단추는 파일에 넣을 문자열을 쓴다.
      const text = doc.text;
      try {
        await navigator.clipboard.writeText(text);
        tell("입력한 원문을 복사했습니다.");
      } catch (_) {
        if (text !== doc.text) { return; }
        words.select();
        tell("원문을 선택했습니다. 기기의 복사 기능을 사용해 주세요.");
      }
    };
    words.oninput = () => {
      const defer = !!doc.reading && words.value.length >= 60;
      remember({ ...doc, text: words.value }, "words", defer);
    };
    words.addEventListener("compositionend", () => {
      if (!doc.reading) { return; }
      if (doc.text !== words.value) {
        remember({ ...doc, text: words.value }, "words", words.value.length >= 60);
      } else if (pendingWords !== undefined && words.value.length < 60) { update("words"); }
    });
    $("size").oninput = () => remember({ ...doc, size: $("size").valueAsNumber }, "size");
    words.onblur = () => {
      if (pendingWords !== undefined) { update("words"); }
      editing = null;
    };
    $("size").onchange = $("size").onblur = finishRange;
    $("prev").onclick = () => step(-1);
    $("next").onclick = () => step(1);
    $("upgrade").onclick = () => {
      change({ edition: defaults.edition });
      $("preset").focus({ preventScroll: true });
      tell("새 모양을 적용했습니다. 되돌리기로 이전 모양을 볼 수 있습니다.");
    };
    $("preset").onchange = () => choose($("preset").value);
    for (const el of document.querySelectorAll(".groups button")) {
      el.onclick = () => choose(last[el.dataset.group]);
    }
    for (const el of document.querySelectorAll(".writing button")) {
      el.onclick = () => { selected = 0; remember({ ...doc, text: el.textContent }); };
    }
    wireReading();
    $("syllable").onchange = () => { selected = Number($("syllable").value); inspect(); };
    $("preview").onclick = event => {
      const glyph = event.target.closest('[part="glyph"][data-hangul="true"]');
      if (!glyph) { return; }
      selected = Array.from($("preview").querySelectorAll('[part="glyph"][data-hangul="true"]')).indexOf(glyph);
      inspect();
    };
    $("colors").onchange = showColors;
    $("ranges").onchange = event => setRange(event.target.value);
    $("compare-text").onchange = () => { if (active) { smallProof(); compare(); } };
    $("blind").onchange = () => {
      if (!active) { return; }
      if ($("blind").checked) { setRange($("ranges").querySelector(":checked").value); }
      else { nameCards(); }
    };
    $("back-to-proof").onclick = () => {
      $("preset").focus({ preventScroll: true });
      document.querySelector(".groups").scrollIntoView({ block: "start" });
    };
    let resizing;
    window.addEventListener("resize", () => {
      clearTimeout(resizing);
      resizing = setTimeout(() => {
        if (!active) { return; }
        if (shownReading()?.snap) { renderer.previewReading($("preview"), doc.size, shownReading()); }
        cardKey = "";
        smallProof();
        compare();
      }, 180);
    });
    for (const id of ["featured", "all"]) {
      $(id).onclick = event => {
        event.preventDefault();
        setRange(id);
        $("compare").focus();
        $("compare").scrollIntoView({ block: "start" });
      };
    }
    for (const [i, key] of ["parent-a", "parent-b"].entries()) {
      $(key).onchange = () => {
        const parents = doc.settings.parents.slice();
        if ($(key).value === parents[1 - i]) { parents.reverse(); }
        else { parents[i] = $(key).value; }
        change({ parents });
      };
    }
    $("seed").onchange = () => {
      if (!$("seed").value || !$("seed").validity.valid) {
        $("seed").value = doc.settings.seed;
        tell("조합 번호는 1부터 9999까지 정수로 입력하세요.");
        return;
      }
      change({ seed: $("seed").valueAsNumber, rolls: {} });
    };
    $("seed").onkeydown = event => { if (event.key === "Enter") { $("seed").blur(); } };
    $("intensity").onchange = () => change({ intensity: $("intensity").value });
    $("protect").onchange = () => change({ protect: $("protect").checked });
    $("target").onchange = showTarget;
    $("pin").onclick = () => remember({ ...doc, settings: mix.lock(doc.settings, $("target").value, $("fixed").value) });
    $("reset-pins").onclick = () => change({ locks: {} });
    $("reroll").onclick = () => reroll("all");
    $("roll-part").onclick = () => reroll($("target").value);
    $("reset").onclick = () => {
      if (mode() === "solo") { change({ family: "base" }); }
      else if (mode() === "rule") { change({ locks: {} }); }
      else { change({ ...defaults, edition: doc.settings.edition, preset: current().id, family: doc.settings.family }); }
    };
    window.FontKkuMixLibrary({
      current: () => doc,
      load: next => { selection = null; selected = 0; remember(next); markKept(); },
      kept: markKept,
      rename: name => { doc = { ...doc, name }; keep(); },
      tell, readingLabel, prepareReading, readingReady: () => canRead
    });
  }

  async function receiveSentence() {
    if (options.has("handoff")) {
      const next = await prepareReading() && await window.FontKkuReadingHandoff?.receive();
      if (edits || $("library").open || $("export").open) { return; }
      if (canRead && next) { doc = { ...doc, ...next }; markKept(); }
      else { tell("검수실 문장을 받지 못했습니다. ‘내 조합’에서 편집 사본을 여세요."); }
      return;
    }
    if (options.has("long")) { tell("작업실 원문이 240칸(UTF-16)을 넘어 예문을 열었습니다."); }
    const draft = options.get("draft");
    if (!draft || !/^\d{1,10}(-\d{1,10}){3}$/.test(draft)) { return; }
    try {
      history.replaceState(null, "", location.pathname + location.search);
      const channel = new BroadcastChannel("font-kku.mix." + draft);
      const sentence = await new Promise(resolve => {
        const timer = setTimeout(resolve, 1200);
        channel.onmessage = event => { clearTimeout(timer); resolve(event.data && event.data.text); };
        channel.postMessage("ready");
      });
      channel.close();
      if (typeof sentence === "string" && sentence.length <= 240) {
        samples.add(sentence);
        if (!edits) { doc = { ...doc, text: sentence }; keep(); }
        return;
      }
    } catch (_error) { /* file: 또는 분리된 탭에서는 예문으로 시작할 수 있다. */ }
    tell("문장을 가져오지 못했습니다. 작업실에서 복사해 붙여 넣어 주세요.");
  }

  async function start() {
    if (restricted) {
      $("preview-limits").hidden = false;
      // 검수 창은 method="dialog" 제출도 막는다. 두 창을 닫을 때는 폼을 거치지 않는다.
      for (const dialog of document.querySelectorAll("dialog")) {
        const close = dialog.querySelector("form button");
        close.type = "button";
        close.onclick = () => dialog.close();
      }
    }
    samples.add(doc.text);
    const resumed = await resume();
    buildControls();
    $("words").value = doc.text;
    $("blind").checked = options.has("blind");
    $(options.has("sources") ? "sources" : options.has("roles") ? "color" : "plain").checked = true;
    wire();
    presetControls();
    const initialReading = !resumed && Object.hasOwn(uses, requestedMode)
      ? chooseReading(requestedMode, requestedSize >= 12 ? { size: requestedSize } : {}, true) : null;
    if (resumed) { watchLeaving(); }
    if (past.length) { tell("이 탭에서 하던 조합을 이었습니다. 처음 모습은 ‘되돌리기’로 봅니다."); }
    // 실패해도 입력·파일·전달을 처음부터 다시 실행하지 않는다. 재시도는 최신 문장을 그린다.
    async function open(retry = false) {
      const [error] = await Promise.all([
        renderer.ready({ retry }).then(() => null, reason => reason),
        initialReading,
        retry || resumed ? null : receiveSentence()
      ]);
      if (error) {
        fail(error);
        update();
        const again = node("button", "서체 다시 불러오기");
        again.type = "button";
        again.onclick = () => {
          again.disabled = true;
          again.textContent = "서체 불러오는 중";
          open(true).catch(fail);
        };
        $("failure").append(" ", again);
        return;
      }
      active = true;
      update();
      document.documentElement.dataset.mixReady = "true";
    }
    await open();
  }
  start().catch(fail);
})();
