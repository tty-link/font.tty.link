/* ADR-044 · 기본 세벌식과 네모 고딕의 원소 획 검수판.
 * 폰꾸가 그린 뼈대·밀도·끝 처리에는 쓰지 않는다. 검수 CSS가 원래 값과 목표값을
 * 잇는다. 글자 크기 변경이나 원형 복귀에 재분해·재추첨·노드 교체가 없다. */
(function (global) {
  "use strict";

  const states = new WeakMap();
  const model = global.FontKkuReading;
  const marker = "data-kku-reading";
  // 보정 치수를 눈으로 확인한 세벌식 배치 판. 2는 받침 ㅎ·ㄶ·ㅀ의 도장만 1과 다르다.
  const CHECKED = ["1", "2"];
  const manual = ["element-width", "element-weight", "element-outline", "clip", "scale-x", "scale-y",
    "jamo-stroke", "case-stroke", "ctx-stroke", "syl-stroke", "body-scale-x", "body-scale-y", "body-rotate"];

  function original(reason) {
    return { active: false, reason };
  }

  function targetOf(host, css, size) {
    const d = host.dataset;
    if (d.fyFace !== "element" || d.fyMaterial || d.fyDesign || d.fyDesignStatus ||
        d.fyFaceStatus || d.fyJamoSetStatus || d.fyElementCap) {
      return original("기본 원소 획만 비교할 수 있어 원래 재료를 유지했어요.");
    }
    const font = d.fyHost === "decorator" ? d.font : host.getAttribute("font");
    const fixed = d.fyFont === "sebul" && d.fyLayout === "sebul-cases-v1" && (!font || font === "auto");
    const gothic = d.fyFont === "gothic" && !d.fyLayout;
    if (!(fixed || gothic) || d.fyLayoutStatus || d.fyComposition || d.fyCompositionStatus ||
        d.fyVowelDepth !== "split" || d.fyCodaDepth !== (fixed ? "whole" : "split")) {
      return original("글꼴을 생략한 세벌식과 네모 고딕의 기본 나누기만 보정해요.");
    }
    const profile = global.FontKku?.layoutProfiles?.[d.fyLayout];
    if (css.getPropertyValue("--fy-font-id").trim() !== d.fyFont ||
        css.getPropertyValue("--fy-contract").trim() !== "2" || (fixed && !CHECKED.includes(profile?.revision))) {
      return original("확인한 글꼴과 모양 판을 불러오면 다시 적용해요.");
    }
    // 이미 손본 굵기·윤곽·끝·자르기에는 기본 뼈대의 여백 치수를 대입하지 않는다.
    const width = css.getPropertyValue("--fy-el-w").trim();
    const nonstandard = width.endsWith("px") && Math.abs(parseFloat(width) - (fixed ? .1 : .072) * size) > .01;
    if (nonstandard || d.fyLook !== undefined || manual.some(key => css.getPropertyValue("--fy-" + key).trim())) {
      return original("직접 정한 모양이나 꾸밈을 보존하려고 원래대로 표시했어요.");
    }
    if (css.getPropertyValue("--kr-sheet").trim() !== "hangul-1") {
      return original("보정 스타일을 읽지 못해 원래 모양을 표시했어요.");
    }
    return { active: true, face: fixed ? "fixed" : "gothic" };
  }

  // 새로 쓰는 속성은 그리는 나무 안에만 둔다. 페이지의 바탕 요소와 원문 거울,
  // 원소 좌표와 선택의 노드는 건드리지 않는다.
  function write(state, node, values) {
    const previous = node.getAttribute("style");
    for (const [key, value] of Object.entries(values)) { node.style.setProperty(key, value); }
    state.writes.push({ node, values, previous, written: node.getAttribute("style") });
  }

  function reset(state) {
    if (state.root) {
      state.root.removeAttribute(marker);
      state.root.removeAttribute("data-kku-micro");
      state.root.removeAttribute("data-kku-tight");
      state.root.removeAttribute("data-kku-stem");
      state.root.removeAttribute("data-kku-ssangbieup");
      state.root = null;
    }
    for (const { node, values, previous, written } of state.writes) {
      if (node.getAttribute("style") === written) {
        // 처음의 표기와 빈 style 속성 유무까지 복원한다.
        if (previous === null) { node.removeAttribute("style"); }
        else { node.setAttribute("style", previous); }
      } else {
        // 검수 도중 페이지가 덧붙인 선언은 건드리지 않는다.
        for (const key of Object.keys(values)) { node.style.removeProperty(key); }
        if (node.getAttribute("style") === "") { node.removeAttribute("style"); }
      }
    }
    state.writes.length = 0;
  }

  function clear(host) {
    const state = states.get(host);
    if (state) {
      states.delete(host);
      host.removeEventListener("font-kku:render", state.update);
      if (state.resize) { state.resize.disconnect(); }
      if (state.changes) { state.changes.disconnect(); }
      reset(state);
    }
    return original("원래 모양이에요.");
  }

  // 기본은 끔. 뼈대·밀도 조정 뒤의 첫 획을 화소 경계로 옮겨 보는 별도 실험이다.
  // 한 칸의 오차를 다음 칸에 더하지 않는다. 이동 전의 나무를 한 번 읽고 나서 쓴다.
  function align(state, view, weight) {
    const dpr = view.devicePixelRatio || 1;
    // 상위 요소의 CSS 확대는 화면에서 잰 이동량만 지역 좌표로 되돌린다.
    const frame = state.cell.getBoundingClientRect();
    const css = view.getComputedStyle(state.cell);
    const ratio = (actual, computed) => {
      const scale = actual / parseFloat(computed);
      return Number.isFinite(scale) && scale > 0 && Math.abs(scale - 1) > .001 ? scale : 1;
    };
    const sx = ratio(frame.width, css.width);
    const sy = ratio(frame.height, css.height);
    const delta = (n, scale) => (Math.round(n * dpr) / dpr - n) * weight / scale;
    const moves = [];
    for (const body of state.root.querySelectorAll('[part="glyph-body"]')) {
      const first = body.querySelector('[part="element"][data-element="line"]');
      if (first) {
        const box = first.getBoundingClientRect();
        moves.push([body, delta(box.left, sx) + "px " + delta(box.top, sy) + "px"]);
      }
    }
    for (const [body, move] of moves) {
      write(state, body, { "--kr-snap": move });
    }
  }

  function update(host, state, force) {
    if (states.get(host) !== state) { return; }
    const root = host.querySelector(':scope > [part="root"]');
    const view = host.ownerDocument.defaultView;
    // 첫 한글 칸만 살핀다. 줄바꿈, 상속·rem·유동 크기와 숨김/재연결을
    // 따라가되 글자 수에 맞춰 관찰자를 늘리지 않는다.
    const cell = root && root.querySelector('[part="glyph"][data-hangul="true"]');
    if (cell !== state.cell) {
      if (state.resize && state.cell) { state.resize.unobserve(state.cell); }
      if (state.resize && cell) { state.resize.observe(cell); }
      state.cell = cell;
    }
    if (!cell || !host.isConnected || !view || !cell.getClientRects().length) {
      reset(state);
      return original("한글이 화면에 놓이면 실제 크기로 다시 확인해요.");
    }
    const css = view.getComputedStyle(host);
    const size = parseFloat(css.fontSize);
    const target = targetOf(host, css, size);
    if (!target.active || !(size > 0) || size >= 48) {
      reset(state);
      return !target.active ? target : original(size >= 48 ?
        "48px부터 글꼴 고유의 모양으로 돌아가요." : "표시 크기를 기다리고 있어요.");
    }
    if (!force && root === state.root && size === state.size && target.face === state.face &&
        !state.reading.snap) { return state.result; }

    const { amount, reading, small, micro, body, expression } = model.resolve(size, state.reading);
    reset(state);
    state.size = size;
    state.face = target.face;
    state.root = root;
    root.setAttribute(marker, target.face);
    const settings = {
      "--kr-size": size + "px",
      "--kr-variant": reading.variants ? small * amount : 0,
      "--kr-gap": reading.gaps ? small * amount : 0,
      "--kr-density": (small + .12 * micro) * amount,
      "--kr-rhythm": body * small * expression
    };
    // 작은 ㅃ의 안쪽 기둥이 겹치는 구간만 보간한다. 모음 쪽 바깥선은
    // 오히려 안으로 당긴다. 1배에서 18·20px까지 적용하면 두 ㅂ이 붙는다.
    if (target.face === "fixed" && reading.variants && Math.abs(size - 16) < 1) {
      root.setAttribute("data-kku-ssangbieup", "");
      settings["--kr-ssangbieup"] = amount * (1 - Math.abs(size - 16));
    }
    // 네모 고딕의 보통 획이 한 화소에 못 미치면 모음·받침이 통째로 사라진다.
    // 원래 지정한 크기와 밀도는 유지하고 보통 획의 목표만 보간한다.
    const width = size * .072;
    if (target.face === "gothic" && width < 1) {
      settings["--kr-stroke"] = (width + (1 - width) * amount) + "px";
    }
    if (target.face === "gothic" && size < 14) {
      root.setAttribute("data-kku-micro", "");
      const move = reading.gaps ? -.04 * size * Math.min(1, 14 - size) * amount : 0;
      settings["--kr-split-move"] = move + "px";
    }
    if (target.face === "gothic" && reading.gaps && size > 14 && size < 24) {
      // 닫힌 칸 안 두 기둥과 겹모음의 여백. 16px에서 가장 좁아지는
      // 틈을 벌리고 양옆의 기준 크기에서 원래 뼈대로 돌아간다.
      root.setAttribute("data-kku-tight", "");
      settings["--kr-tight"] = amount * model.interpolate(size, [0, 0, 1, 0, 0]);
      // 1배에서 16px로 반올림되는 폭만 ㅜ·ㅡ 아래의 ㄱ을 맞춘다.
      // 이웃한 15·17px과 2배에서는 오히려 구별이 나빠졌다.
      const match = 1 - 2 * Math.abs(size - 16);
      if (match > 0) {
        root.setAttribute("data-kku-stem", "");
        settings["--kr-match"] = match * amount;
      }
    }
    write(state, root, settings);
    if (reading.snap) { align(state, view, amount * small); }
    state.result = { active: true, reason: size < 14 ?
      "짧은 표지 전용 실험이에요. 이 크기에서 읽기는 아직 확인하지 않았어요." :
      "작은 글씨 시안이에요. 읽기는 아직 확인하지 않았어요." };
    return state.result;
  }

  function apply(host, input) {
    const reading = model.normalize(input); // 잘못된 입력이어도 기존 검수 상태를 잃지 않는다.
    if (!reading || reading.strength === 0) { return clear(host); }
    if (!model.available(reading)) {
      clear(host);
      return original("요청한 보정표가 없어 글꼴을 원래대로 표시했어요.");
    }
    const view = host.ownerDocument.defaultView;
    let state = states.get(host);
    if (!state) {
      state = { writes: [] };
      states.set(host, state);
      state.update = () => update(host, state, true);
      host.addEventListener("font-kku:render", state.update);
      if (view && view.ResizeObserver) {
        state.resize = new view.ResizeObserver(() => update(host, state, false));
        state.resize.observe(host);
      }
      if (view && view.MutationObserver) {
        state.changes = new view.MutationObserver(state.update);
        state.changes.observe(host, { attributes: true, attributeFilter: ["style", "class"] });
      }
    }
    state.reading = reading;
    return update(host, state, true);
  }

  global.FontKkuReadingCore = Object.freeze({ apply, clear });
})(globalThis);
