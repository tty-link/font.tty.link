/* 두 칸으로 시작한 글씨를 그리기·메모·전광판·글꼴 파일에서 함께 쓴다.
 * 저장 형식의 키와 폰꾸의 자모 키 사이 변환은 여기서만 한다. */
(function (global) {
  "use strict";

  const whole = /^[가-힣]$/;
  const ns = "http://www.w3.org/2000/svg";
  const sets = new Map();
  const mounted = new WeakMap();
  const invalid = () => new TypeError("손글씨 원본의 형식이나 획을 확인해 주세요.");
  const isRecord = item => item !== null && typeof item === "object" && !Array.isArray(item);
  const bottom = ch => (ch.charCodeAt(0) - 0xac00) % 28;
  const has = (object, key) => Object.prototype.hasOwnProperty.call(object, key);

  function usable(key) {
    return whole.test(key) || /^[ㄱ-ㅣㆍ]$/.test(key)
      || (key.length === 2 && ((key[0] === "초" && FontStudioUtil.CHO.includes(key[1]))
        || (key[0] === "종" && FontStudioUtil.JONG.includes(key[1]))));
  }

  // 등록하기 전에 문서 전체를 읽는다. 실패해도 현재 미리보기를 바꾸지 않는다.
  function normalize(input) {
    if (!isRecord(input) || input.v !== 1 || !isRecord(input.cells)
      || !has(input.cells, "ㅡ") || !has(input.cells, "ㅇ")) throw invalid();
    const { name = "나의 손글씨", text = "", stroke = 10, reuse = [] } = input;
    if (typeof name !== "string" || name.length > 60 || typeof text !== "string" || text.length > 60000
        || !Number.isFinite(stroke) || stroke < 1 || stroke > 24 || !Array.isArray(reuse)
        || reuse.length > 399) throw invalid();
    const cells = {};
    let budget = 32 * 1024 * 1024;
    for (const [key, cell] of Object.entries(input.cells)) {
      if (!usable(key) || !isRecord(cell)) throw invalid();
      const {box, shapes} = cell;
      if (!Array.isArray(box) || box.length !== 4
          || !box.every(n => Number.isFinite(n) && n >= -100 && n <= 200)
          || !(box[2] > box[0] && box[3] > box[1])
          || !Array.isArray(shapes) || !shapes.length || shapes.length > 128) throw invalid();
      let size = 0;
      let count = 0;
      for (const path of shapes) {
        if (typeof path !== "string" || (size += path.length) > 160000
          || (budget -= path.length) < 0 || !/^\s*[Mm][MmLlHhVvCcSsQqTtAaZz0-9eE.,\s+-]+$/.test(path)) throw invalid();
        let segments;
        try { segments = FontStudioDrawModel.parsePath(path); }
        catch (_) { throw invalid(); }
        count += segments.length;
        if (count > 2000 || !segments.some(s => s.c !== "M" && s.c !== "Z")
          || segments.some(s => s.p.some(n => !Number.isFinite(n) || Math.abs(n) > 10000))) throw invalid();
      }
      cells[key] = { box: box.slice(), shapes: shapes.slice() };
    }
    if (reuse.some(key => typeof key !== "string" || !whole.test(key) || bottom(key) || !cells[key])) throw invalid();
    return { v: 1, name, text, cells, reuse: [...new Set(reuse)], stroke };
  }

  // 여덟 칸 견본과 소개에서 직접 고친 칸을 같은 방식으로 손글씨 편집 원본에 담는다.
  function fromDrawing(drawing, name, text) {
    const cells = {};
    for (const [key, cell] of Object.entries(drawing.cells)) {
      const shapes = cell.shapes.map(shape => {
        if (typeof shape === "string") return shape;
        if (shape.fill) throw invalid();
        return shape.ellipse ? FontStudioDrawModel.ellipseData(...shape.ellipse) : shape.d;
      });
      cells[key] = { box:cell.box, shapes };
    }
    return normalize({ v:1, name, text, cells, stroke:Number.parseFloat(drawing.width) * 100 });
  }

  function jamos(pen) {
    const cells = {};
    for (const [key, item] of Object.entries(pen.cells)) {
      if (whole.test(key)) continue;
      if (key[0] === "초") cells[key[1] + "@cho"] = cells[key[1] + "@bar"] = item;
      else if (key[0] === "종") cells[key[1] + "@jong"] = item;
      else cells[key] = item;
    }
    return cells;
  }

  function install(pen, id) {
    const state = { pen, reuse: new Set(pen.reuse), direct: Object.keys(pen.cells).some(key => whole.test(key)) };
    sets.set(id, state);  // registerJamo가 이전 바탕 요소에도 동기적으로 render를 보낸다.
    FontKku.registerJamo(id, jamos(pen), { frame: "box", stroke: pen.stroke, cap: "round", join: "round" });
    return id;
  }

  function register(input, id = "pen-user") {
    if (!/^[a-z0-9][a-z0-9-]*$/.test(id) || id === "pen-file") throw invalid();
    return install(normalize(input), id);
  }

  function keyFor(ch, state) {
    if (!whole.test(ch)) return null;
    if (state.pen.cells[ch]) return ch;
    if (!bottom(ch)) return null;
    const base = String.fromCharCode(ch.charCodeAt(0) - bottom(ch));
    return state.reuse.has(base) ? base : null;
  }

  // 글자 단위 그림도 공개 render 사건에서 같은 vector 마디로 보탠다.
  // 원문·선택 범위·글자 상자와, 받침을 빌릴 때의 실제 받침은 그대로 유지한다.
  function place(glyph, state, key, borrowed) {
    const {box, shapes} = state.pen.cells[key];
    const body = glyph.querySelector('[part="glyph-body"]');
    if (!body) return;
    for (const node of body.children) {
      if (!node.hasAttribute("data-jamo-role") || (borrowed && node.dataset.jamoRole === "jongseong")) continue;
      node.style.setProperty("display", "none", "important");
    }
    const layer = document.createElement("span");
    layer.setAttribute("part", "element");
    layer.dataset.penLayer = key;
    layer.setAttribute("aria-hidden", "true");
    layer.style.cssText = "position:absolute;top:0;left:0;width:100%;height:100%;font-size:inherit;transform:none;pointer-events:none;background:none";
    const svg = document.createElementNS(ns, "svg");
    svg.setAttribute("part", "vector");
    svg.setAttribute("data-cell", key);
    svg.setAttribute("viewBox", [box[0], box[1], box[2] - box[0], box[3] - box[1]].join(" "));
    svg.setAttribute("preserveAspectRatio", "none");
    svg.setAttribute("focusable", "false");
    svg.setAttribute("stroke-linejoin", "round");
    svg.setAttribute("stroke-linecap", "round");
    const stroke = state.pen.stroke / 100;
    // 세벌식의 글자 상자는 윗변보다 잉크가 먼저 시작한다. 겹받침의 첫 획 위에도 여백을 둔다.
    const scale = Math.min((0.77 - stroke) / (box[2] - box[0]), (0.86 - stroke) / (box[3] - box[1]));
    const width = (box[2] - box[0]) * scale;
    const height = Math.min((box[3] - box[1]) * scale, (borrowed ? 0.49 : 0.86) - stroke);
    const top = (borrowed ? 0.155 : 0.343) - height / 2;
    svg.style.cssText = "position:absolute;overflow:visible;transform:none;fill:none;stroke:currentColor;"
      + "left:calc(50% - " + width / 2 + "em);top:" + top + "em;"
      + "width:" + width + "em;height:" + height + "em;stroke-width:" + stroke + "em";
    for (const d of shapes) {
      const path = document.createElementNS(ns, "path");
      path.setAttribute("d", d);
      path.setAttribute("vector-effect", "non-scaling-stroke");
      svg.append(path);
    }
    layer.append(svg);
    body.append(layer);
  }

  function decorate(host, state, seen) {
    if (!state?.direct) return;
    for (const glyph of host.querySelectorAll('[part="glyph"][data-hangul]')) {
      const ch = (glyph.dataset.source || "").normalize("NFC");
      const key = keyFor(ch, state);
      if (!key || glyph.querySelector("[data-pen-layer]")) continue;
      place(glyph, state, key, ch !== key);
      if (seen && glyph.querySelector("[data-pen-layer]")) seen.add(ch);
    }
  }

  const styles = ["--fy-vowel-depth", "--fy-coda-depth", "--fy-element-width"];
  function setHost(host, state) {
    const values = ["whole", "whole", state.pen.stroke / 100 + "em"];
    let changed = false;
    styles.forEach((prop, i) => {
      if (host.style.getPropertyValue(prop) === values[i]) return;
      host.style.setProperty(prop, values[i]);
      changed = true;
    });
    return changed;
  }

  function apply(host, id = "pen-user", text) {
    const state = sets.get(id);
    if (!state) throw invalid();
    let record = mounted.get(host);
    if (!record) {
      const prefix = host.localName === "font-kku" ? "" : "data-";
      record = {
        attrs: [prefix + "font", prefix + "jamo-set"].map(attr => [attr, host.getAttribute(attr)]),
        styles: styles.map(prop => [prop, host.style.getPropertyValue(prop), host.style.getPropertyPriority(prop)]),
        render(event) {
          if (event.target !== host) return;
          record.drawn = sets.get(record.id);
          decorate(host, record.drawn);
        }
      };
      mounted.set(host, record);
      host.addEventListener("font-kku:render", record.render);
    }
    record.id = id;
    let changed = setHost(host, state);
    record.attrs.forEach(([attr], i) => {
      const value = i ? id : "sebul";
      if (host.getAttribute(attr) === value) return;
      host.setAttribute(attr, value);
      changed = true;
    });
    // registerJamo가 이미 갱신한 표본을 다시 그리지 않는다. 문장과 필체는 함께 한 번만 바꾼다.
    if (text !== undefined && host.dataset.source !== text) FontKku.refresh(host, {text});
    else if (changed || record.drawn !== state) FontKku.refresh(host);
    return host;
  }

  function clear(host) {
    const record = mounted.get(host);
    if (!record) return;
    mounted.delete(host);
    host.removeEventListener("font-kku:render", record.render);
    for (const [attr, before] of record.attrs) {
      if (before === null) host.removeAttribute(attr);
      else host.setAttribute(attr, before);
    }
    record.styles.forEach(([prop, value, priority]) => host.style.setProperty(prop, value, priority));
    FontKku.refresh(host);
  }

  function studio(input) {
    const pen = normalize(input);
    if (Object.keys(pen.cells).some(key => whole.test(key))) {
      throw new Error("작업실에서는 자모만 가져올 수 있어요. 한 글자씩 쓴 그림은 손글씨 원본으로 보관해 주세요.");
    }
    // 기본 이름은 작업실에서 모양별로 다른 자동 이름을 받을 수 있게 비워 둔다.
    const settings = { name: pen.name === "나의 손글씨" ? "" : pen.name, stroke: pen.stroke };
    if (!global.FontKkuSite?.sendDrawing(jamos(pen), pen.stroke / 100 + "em", pen.text, settings)) {
      throw new Error("작업실로 보낼 공간이 부족해요. 손글씨 원본을 파일로 보관해 주세요.");
    }
    location.assign("./font-studio.html#draw");
  }

  // 내보내기 도중 미리보기를 바꿔도 파일은 시작할 때의 한 벌로만 만든다.
  let exporting = false;
  async function exportFont(input, options = {}) {
    if (exporting) throw new Error("먼저 요청한 글꼴 파일을 만들고 있어요.");
    const pen = normalize(input);
    const id = install(pen, "pen-file");
    const state = sets.get(id);
    const root = document.createElement("div");
    const seen = new Set();
    root.addEventListener("font-kku:render", event => {
      const host = event.target;
      if (host.dataset.jamoSet !== id) return;
      setHost(host, state);
      decorate(host, state, seen);
    });
    setHost(root, state);
    document.body.append(root);
    exporting = true;
    try {
      const digest = FontStudioDrawModel.fnv1a(JSON.stringify([pen.name, pen.stroke, pen.cells, pen.reuse]));
      const result = await FontKkuExport.exportFont({
        familyName: pen.name.trim() || "나의 손글씨",
        postscriptName: "FontKku-Pen-" + digest,
        ...options, font: "sebul", jamoSet: id, root
      });
      if (state.direct) {
        const expected = options.text == null ? Object.keys(pen.cells).filter(ch => whole.test(ch))
          : [...String(options.text).normalize("NFC")].filter(ch => keyFor(ch, state));
        if (expected.some(ch => !seen.has(ch))) throw new Error("직접 쓴 글자의 포함 여부를 확인할 수 없어 파일을 만들지 않았어요.");
      }
      return result;
    } finally {
      exporting = false;
      root.remove();
      sets.delete(id);
    }
  }

  global.PenKit = Object.freeze({ normalize, fromDrawing, register, apply, clear, studio, exportFont });
})(window);
