/* 자모 조합 화면과 그 화면에서 꺼낸 HTML이 함께 쓰는 표시기. 기본 런타임에는 등록하지 않는다. */
(function (global) {
  "use strict";

  const runtime = global.FontKku;
  const mix = global.FontKkuMix;
  const layouts = { plinth: "gothic", shadow: "gothic", tower: "gothic",
    pinwheel: "jikgyeol", sprout: "jikgyeol", kite: "jikgyeol" };
  const angles = [-7, 4, -2, 8, -5, 2, -8, 6, -3, 5, 0];
  const weights = { base: 600, book: 700, pen: 700, block: 400, soft: 400, note: 400 };
  const device = { system: "system-ui", malgun: "Malgun Gothic", apple: "Apple SD Gothic Neo", serif: "serif" };
  const deviceIds = new Map(Object.entries(device).map(([id, family]) => [family, id]));
  const materials = Object.freeze(Object.fromEntries(mix.fonts.map(({ id }) => [id, Object.freeze({
    family: device[id] || "Ink" + id, weight: weights[id] || 600, device: !!device[id]
  })])));
  const doubles = { "ㄲ": "giyeok", "ㄸ": "digeut", "ㅃ": "bieup", "ㅆ": "siot", "ㅉ": "jieut" };
  const depth = { vowel: "split", coda: "whole" };
  const glyphs = Array.from({ length: 51 }, (_, i) => {
    const jamo = String.fromCharCode(0x3131 + i);
    return { jamo, candidates: [{ id: "j" + i, text: jamo }] };
  });

  // 서체를 담은 스타일시트를 처음에 받지 못한 경우에만 사용자가 다시 요청한다.
  // 파일 하나로 묶은 도구와 내보낸 조합에는 이 링크도, 새 요청도 없다.
  function reloadFonts() {
    const original = document.querySelector('link[rel="stylesheet"][href="./font-mix-fonts.css"]');
    if (!original) { return Promise.resolve(); }
    return new Promise((resolve, reject) => {
      const next = original.cloneNode(false);
      const timeout = setTimeout(() => finish(false), 8000);
      function finish(ok) {
        clearTimeout(timeout);
        next.onload = next.onerror = null;
        if (ok) {
          original.remove();
          resolve();
        } else {
          next.remove();
          reject(new Error("자모 서체 파일을 받지 못했습니다."));
        }
      }
      next.onload = () => finish(true);
      next.onerror = () => finish(false);
      original.after(next);
    });
  }

  let loaded;
  function ready({ retry = false } = {}) {
    if (!loaded) {
      const load = () => Promise.all(Object.entries(weights).map(async ([id, weight]) => {
        const faces = await document.fonts.load(weight + " 64px Ink" + id, "가ㄱㅏㅁㅢ");
        if (!faces.length) {
          throw new Error(mix.fonts.find(font => font.id === id).name + "의 자모를 읽지 못했습니다.");
        }
      }));
      loaded = (retry ? reloadFonts().then(load) : load()).catch(error => { loaded = null; throw error; });
    }
    return loaded;
  }

  // 원문은 화면 읽기와 복사에 그대로 쓴다. 배정에서 센 NFC 위치를 원문의 글자 경계로 되돌린다.
  function originalOffsets(text, normalized) {
    if (text === normalized) { return offset => offset; }
    const offsets = new Map([[0, 0]]);
    let length = 0;
    if (typeof Intl.Segmenter === "function") {
      for (const { segment, index } of new Intl.Segmenter("ko").segment(text)) {
        length += segment.normalize("NFC").length;
        offsets.set(length, index + segment.length);
      }
    }
    return offset => {
      if (!offsets.has(offset)) {
        let index = 0;
        for (const char of text) {
          index += char.length;
          offsets.set(text.slice(0, index).normalize("NFC").length, index);
        }
      }
      return offsets.get(offset);
    };
  }

  // 같은 역할의 같은 낱자가 두 서체를 요구할 때 바탕 요소를 나눈다.
  // 예를 들어 '과가'의 ㅘ 안 ㅏ와 단독 ㅏ의 배정이 달라도 둘 다 살린다.
  function segments(text, plan, splitLong) {
    const offsets = originalOffsets(text, plan.text);
    const result = [];
    let choices = new Map();
    let start = 0;
    let at = 0;
    let boundary = 0;
    let afterHangul = false;
    for (const glyph of plan.glyphs) {
      // 한 서체로 긴 글을 편집할 때는 이미 한 글자씩 줄을 바꿀 수 있는 두 한글
      // 음절 사이에서만 나눈다. 공백, 줄바꿈, 분해형 한글의 중간은 나누지 않는다.
      if (splitLong && afterHangul && glyph.parts.length && at - boundary >= 24) {
        const end = offsets(at);
        result.push({ text: text.slice(start, end), choices });
        start = end;
        boundary = at;
        choices = new Map();
      }
      afterHangul = !!glyph.parts.length;
      if (glyph.parts.length) {
        // decomposeGlyph는 조합용 중성(ᅡ–ᅵ)을, 디자인의 match는 호환 자모(ㅏ–ㅣ)를 쓴다.
        const medial = runtime.decomposeGlyph(glyph.text, 0, depth).jamo.jungseong
          .map(jamo => String.fromCharCode(jamo.charCodeAt(0) - 0x1161 + 0x314F));
        const parts = glyph.parts.flatMap(part => part.role === "medial"
          ? medial.map(jamo => ({ ...part, jamo })) : [part]);
        for (const part of parts) {
          const previous = choices.get(part.role + part.jamo);
          if (previous && (previous.source !== part.source || !!previous.pair !== !!part.pair)) {
            const end = offsets(at);
            result.push({ text: text.slice(start, end), choices });
            start = end;
            choices = new Map();
            break;
          }
        }
        for (const part of parts) { choices.set(part.role + part.jamo, part); }
      }
      at += glyph.text.length;
    }
    if (start < text.length) { result.push({ text: text.slice(start), choices }); }
    return result;
  }

  function assignment(choices, solo) {
    const roleSources = {};
    const rules = [];
    const ids = new Set();
    for (const { role, jamo, source, pair } of choices.values()) {
      if (!roleSources[role]) { roleSources[role] = source; }
      ids.add(source);
      if (!pair && source === roleSources[role]) { continue; }
      const apply = { source };
      if (pair) {
        ids.add(pair[0]);
        ids.add(pair[1]);
        apply.method = "compose";
        apply.recipe = "double-" + doubles[jamo];
        apply.bindings = { left: { source: pair[0] }, right: { source: pair[1] } };
      }
      rules.push({ id: "mix" + rules.length, match: { jamo, role }, apply });
    }
    if (!ids.size) { ids.add(solo || "base"); }
    const defaults = { source: ids.values().next().value, method: "direct" };
    const key = JSON.stringify([!!solo, defaults.source, roleSources, rules]);
    return { key, design() {
      const sources = {};
      for (const id of ids) {
        const source = { kind: "font", family: materials[id].family };
        // 기기 서체는 런타임이 낱자 전체를 재서 맞춘다. 내장 파일에는 호환 자모 51자만
        // 있어 조합용 자모를 그대로 쓰면 시스템 대체 서체가 보일 수 있다.
        if (!materials[id].device) { source.glyphs = glyphs; }
        // 한 서체로 만드는 조합은 첫소리·모음·받침마다 CSS에서 굵기를 바꾼다.
        if (!solo) { source.weight = materials[id].weight; }
        sources[id] = source;
      }
      return { version: "2.0", mode: "font", defaults, roleSources, rules, sources };
    } };
  }

  // 한 문장과 여러 견본에 쓰인 같은 디자인을 공유한다. 마지막 사용처를 비우면 등록도 지운다.
  const users = new WeakMap();
  const editingRuns = new WeakMap();
  const entries = new Map();
  let nextId = 0;

  function acquire(spec, used) {
    let entry = entries.get(spec.key);
    if (!entry) {
      let id;
      do { id = "fkk-mix-" + (++nextId); } while (runtime.designs().includes(id));
      runtime.registerDesign(id, spec.design());
      entry = { id, key: spec.key, count: 0 };
      entries.set(spec.key, entry);
    }
    if (!used.has(entry)) { used.add(entry); entry.count++; }
    return entry.id;
  }

  function release(used) {
    if (!used) { return; }
    for (const entry of used) {
      if (--entry.count === 0) {
        entries.delete(entry.key);
        runtime.unregisterDesign(entry.id);
      }
    }
  }

  function clear(container) {
    editingRuns.delete(container);
    container.replaceChildren();
    container.classList.remove("fkk-mix");
    container.removeAttribute("data-mix");
    container.removeAttribute("data-mix-edition");
    container.removeAttribute("data-mix-small");
    resetReading(container);
    release(users.get(container));
    users.delete(container);
  }

  // 배정 충돌로 나뉜 요소, 띄어쓰기와 잘라 본 구간을 지나도 한글 음절의 박자는 이어진다.
  function rhythm(container, plan, visible) {
    const { preset, seed } = plan.settings;
    if (!["lead", "ridge", "stepping", "fickle", "ripple", "weather", "collage"].includes(preset)) { return; }
    const all = plan.glyphs.filter(glyph => glyph.parts.length);
    const start = visible === plan ? 0 : all.indexOf(visible.glyphs.find(glyph => glyph.parts.length));
    const nodes = container.querySelectorAll('[part="glyph"][data-hangul="true"]');
    nodes.forEach((node, offset) => {
      const index = start + offset;
      const glyph = all[index];
      if (!glyph) { return; }
      if (preset === "lead") { node.toggleAttribute("data-mix-head", !!glyph.head); }
      if (preset === "ridge" || preset === "stepping" || preset === "fickle") {
        const beat = String(index % (preset === "ridge" ? 5 : 2));
        if (node.dataset.mixBeat !== beat) { node.dataset.mixBeat = beat; }
      }
      if (preset === "ripple") { node.style.setProperty("--mix-phase", index % 4 * 90 + "deg"); }
      if (preset === "weather") {
        node.style.setProperty("--mix-progress", all.length === 1 ? ".5" : String(index / (all.length - 1)));
      }
      if (preset === "collage") {
        node.style.setProperty("--mix-tilt", angles[(index + seed) % angles.length] + "deg");
      }
    });
  }

  function isSmall(size) { return size < 34; }

  function readingStatus(size, reading, edition = 2) {
    const original = reason => ({ active: false, reason });
    if (reading == null) { return original("원래 모양"); }
    if (edition !== 2) { return original("1판은 원래 모양을 유지합니다."); }
    if (!global.FontKkuReading) { return original("크기별 보정 도구를 읽지 못했습니다."); }
    const spec = global.FontKkuReading.resolve(size, reading);
    if (!spec.available) { return original("저장된 보정표가 없어 원래 모양을 보여 줍니다."); }
    if (!spec.active) { return original("강도 0에서는 원래 모양을 씁니다."); }
    if (!spec.small) { return original("48px부터는 원래 모양을 씁니다."); }
    return { active: true, reason: "크기별 보정 시안", spec };
  }

  const readingStyles = new WeakMap();
  function resetReading(container) {
    const previous = readingStyles.get(container);
    if (!previous) { return; }
    for (const [key, value, priority] of previous.props) {
      if (value) { container.style.setProperty(key, value, priority); }
      else { container.style.removeProperty(key); }
    }
    // CSSOM을 연달아 갱신하면 Chromium이 빈 style 속성의 직렬화를 미룬다.
    if (!previous.inline && container.getAttribute("style") === "") { container.removeAttribute("style"); }
    container.removeAttribute("data-mix-reading");
    container.removeAttribute("data-mix-whole-finals");
    readingStyles.delete(container);
  }

  // 배정·서체·음절 수와 무관하게 한 번만 계산한다. 34px 경계의 두 표시 경로는 배타적이다.
  function applyReading(container, size, status) {
    resetReading(container);
    container.toggleAttribute("data-mix-small", !status.active && isSmall(size));
    if (!status.active) { return; }
    const { reading, amount, expression, small, micro, body } = status.spec;
    const values = {
      size: size + "px",
      compact: Math.min(1, 2 * small), small: amount * small, micro: amount * micro,
      calm: expression * body * small, gap: reading.gaps ? amount * small : 0,
      // 두 받침의 폭은 한 칸의 절반 남짓이다. 틈은 44px까지 유지하고 48px에서 원형으로 돌아간다.
      "final-gap": reading.gaps ? amount * Math.min(1, (48 - size) / 4) : 0,
      "micro-gap": reading.gaps ? amount * micro : 0,
      "accent-gap": reading.gaps ? (reading.mode === "display" ? amount : amount - expression) * small : 0,
      variant: reading.variants ? amount * small : 0, shift: "0px"
    };
    const previous = { inline: container.hasAttribute("style"), props: [] };
    for (const [name, value] of Object.entries(values)) {
      const key = "--mix-read-" + name;
      previous.props.push([key, container.style.getPropertyValue(key), container.style.getPropertyPriority(key)]);
      container.style.setProperty(key, String(value));
    }
    readingStyles.set(container, previous);
    container.dataset.mixReading = "1";
    // 네모틀의 두 낱자는 같은 서체 안에서 통글자 또는 조각 중 하나만 칠한다.
    container.toggleAttribute("data-mix-whole-finals", reading.variants);
  }

  // 화소 정렬을 선택했을 때만 첫 한글 칸의 가운데를 한 번 잰다.
  // 상위 요소의 확대를 고려하고 한 문장에 같은 양만큼 옮겨 진행 폭과 줄 수는 유지한다.
  function alignReading(container, status) {
    if (!status.active || !status.spec.reading.snap) { return; }
    const glyph = container.querySelector('[part="glyph"][data-hangul="true"]');
    const view = container.ownerDocument.defaultView;
    if (!glyph || !view) { return; }
    const box = glyph.getBoundingClientRect();
    if (!(box.height > 0)) { return; }
    const scale = box.height / parseFloat(view.getComputedStyle(glyph).height) || 1;
    const dpr = view.devicePixelRatio || 1;
    const middle = box.top + box.height / 2;
    const shift = (Math.round(middle * dpr) / dpr - middle) / scale;
    const { amount, small } = status.spec;
    container.style.setProperty("--mix-read-shift", shift * amount * small + "px");
  }

  // 크기 조절 막대를 끌 동안에는 임시 디자인을 새로 등록하지 않는다. 마지막 값은 render에서 다시 맞춘다.
  function previewReading(container, size, reading) {
    if (!Number.isFinite(size) || size <= 0) { throw new TypeError("글자 크기를 확인하세요."); }
    const status = readingStatus(size, reading, Number(container.dataset.mixEdition));
    if (users.has(container)) {
      editingRuns.delete(container);
      applyReading(container, size, status);
      alignReading(container, status);
    }
    return status;
  }

  // 편집 중인 문장에 한해 그대로인 앞뒤 구간을 둔다. 전체 재배정 뒤 실제 구간,
  // 원문과 디자인이 일치한 경우만 쓴다.
  function reuseEdges(container, key, text, runs) {
    const saved = editingRuns.get(container);
    if (!key || !saved || saved.key !== key || saved.text === text ||
        saved.runs.length !== container.childNodes.length) { return [0, 0]; }
    const prior = saved.runs;
    function same(i, j) {
      const old = prior[i], run = runs[j];
      if (old.text !== run.text || old.design !== run.design ||
          old.host !== container.childNodes[i] || old.host.dataset.source !== run.text) { return false; }
      run.host = old.host;
      return true;
    }
    const limit = Math.min(runs.length, prior.length);
    let head = 0, tail = 0;
    while (head < limit && same(head, head)) { head++; }
    while (head + tail < limit && same(prior.length - 1 - tail, runs.length - 1 - tail)) { tail++; }
    return [head, tail];
  }

  function render(container, text, options, { size = 58, excerpt, reading = null, editing = false } = {}) {
    if (!Number.isFinite(size) || size <= 0) { throw new TypeError("글자 크기를 확인하세요."); }
    const plan = mix.plan(text, options);
    const status = readingStatus(size, reading, plan.settings.edition);
    // '날씨'처럼 문장 길이에 따라 배정이 달라지는 견본은 전체를 먼저 배정한 뒤 앞부분만 그린다.
    let visible = plan;
    if (excerpt) {
      const glyphs = plan.glyphs.slice(excerpt[0], excerpt[1]);
      text = glyphs.map(glyph => glyph.text).join("");
      visible = { text, glyphs };
    }
    const { preset, family, seed } = plan.settings;
    const solo = mix.presets.find(p => p.id === preset).group === "solo" ? family : "";
    const layout = plan.settings.edition === 2 && preset === "lottery" ? "gothic" : layouts[preset];
    const used = new Set();
    const fragment = container.ownerDocument.createDocumentFragment();
    const live = editing && status.active && !excerpt;
    const splitLong = !!(live && solo && text.length >= 60);
    const key = live ? JSON.stringify([plan.settings, size, status.spec.reading, splitLong]) : null;
    let runs, head, tail;
    try {
      runs = segments(text, visible, splitLong).map(run => ({
        text: run.text, design: acquire(assignment(run.choices, solo), used)
      }));
      [head, tail] = reuseEdges(container, key, text, runs);
      for (let i = head; i < runs.length - tail; i++) {
        const run = runs[i];
        const host = container.ownerDocument.createElement("font-kku");
        if (layout) { host.setAttribute("font", layout); }
        host.setAttribute("size", size + "px");
        host.setAttribute("seed", String(seed));
        host.setAttribute("wrap-unit", "glyph");
        host.setAttribute("vowel-depth", depth.vowel);
        host.setAttribute("coda-depth", depth.coda);
        host.style.setProperty("--fy-design", run.design);
        host.textContent = run.text;
        fragment.appendChild(host);
        run.host = host;
      }
    } catch (error) {
      release(used);
      throw error;
    }
    editingRuns.delete(container);
    if (head || tail) {
      // replaceChildren은 살아 있는 구간까지 떼어 연결·해제 작업을 다시 일으킨다.
      const next = tail ? runs[runs.length - tail].host : null;
      while (container.childNodes.length > head + tail) { container.childNodes[head].remove(); }
      container.insertBefore(fragment, next);
      if (status.spec.reading.snap) { container.style.setProperty("--mix-read-shift", "0px"); }
    } else {
      container.classList.add("fkk-mix");
      container.dataset.mix = preset;
      container.dataset.mixEdition = String(plan.settings.edition);
      applyReading(container, size, status);
      container.replaceChildren(fragment);
    }
    release(users.get(container));
    users.set(container, used);
    runtime.upgradeAll(container);
    // 런타임은 요소에 든 글의 맨 앞과 맨 뒤 줄바꿈 하나를 코드 정리의 흔적으로 보고 뺀다. 글을 구간으로 나눈 자리의 줄바꿈은 글이므로 그대로 넘긴다
    for (const run of runs.slice(head, runs.length - tail)) {
      if (/^[ \t]*\r?\n|\n[ \t]*$/.test(run.text)) { runtime.render(run.host, { text: run.text }); }
    }
    // --fy-glyph-index는 data-glyph-index와 같은 바탕 안의 순번이다.
    // 문장 전체의 높낮이와 기울기만 rhythm에서 한글 순서대로 매긴다.
    if (plan.settings.edition === 2) { rhythm(container, plan, visible); }
    alignReading(container, status);
    // 통째로 그리는 자모에는 조각 출처가 없다. 서체별 색을 칠할 때 쓸 요청 이름만 읽는다.
    for (const part of container.querySelectorAll('[part~="jamo"]:not([data-fy-glyph-mapped])')) {
      const first = part.style.fontFamily.split(",", 1)[0].trim().replace(/^["']|["']$/g, "");
      const id = deviceIds.get(first);
      if (id && part.dataset.mixDevice !== id) { part.dataset.mixDevice = id; }
    }
    if (key) { editingRuns.set(container, { key, text, runs }); }
    return plan;
  }

  global.FontKkuMixRenderer = Object.freeze({ ready, render, clear, materials, isSmall, readingStatus, previewReading });
})(globalThis);
