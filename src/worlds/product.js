/* 같은 설명은 모든 도입에서 공유한다. 글꼴 생성기는 파일을 받을 때만 연다. */
(function () {
  "use strict";

  const language = new URLSearchParams(location.search).get("hangul-font");
  if (language === "none" || (language !== "device" && window.FontKku?.hasHangulFont?.() === false)) {
    document.querySelector("[data-typing-help]").hidden = false;
  }

  const quiet = matchMedia("(prefers-reduced-motion: reduce)");
  const compactCode = matchMedia("(max-width: 960px)");
  const names = {
    "world-square":"도형", "world-round":"둥근 ㅁ", "claude-marker-1":"마커",
    "claude-marker-2":"마커 두 번째", "claude-brush-1":"붓펜", "claude-pen-1":"가는 펜",
    "claude-balloon-2":"풍선"
  };

  function print(node, id, width) {
    node.dataset.jamoSet = id;
    node.dataset.size = "1em";
    node.style.setProperty("--fy-element-width", width || WorldStage.setOf(id).width);
    node.classList.add("font-kku");
    FontKku.upgrade(node);
  }

  function escapeHtml(text) {
    return String(text).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
  }

  // 기본 세벌식은 글꼴 이름을 비워 쓴다. data-fonts="sebul"은 CSS를 미리 읽는 설정이다.
  const rule = { mode:"preset", preset:"마음", custom:"마음", target:"all" };
  const selectors = {
    all:':is([data-jamo="ᄆ"], [data-jamo="ᆷ"])',
    tail:'[part~="jongseong"][data-jamo="ᆷ"]',
    move:'[part~="jongseong"]'
  };
  function ruleCSS(parent, animation, active = "") {
    const target = parent + " " + selectors[rule.target];
    const color = target + " { color: #bd311d; }";
    if (rule.target !== "move") return color;
    return "\n  " + color + "\n" +
      "  @media (prefers-reduced-motion: no-preference) {\n" +
      "    " + active + target + " { animation: " + animation + " .68s ease-in-out 5; }\n" +
      "  }\n" +
      "  @keyframes " + animation + " { 50% { translate: 0 .09em; } }\n";
  }
  function applyRule(main) {
    const host = main.querySelector(".pk-heart");
    const reason = main.querySelector(".pk-reason");
    const original = main.querySelector("[data-rule-original]");
    let copyRequest = 0;
    function clearManualCopy() {
      original.hidden = true;
      original.value = "";
    }
    const modes = main.querySelectorAll("[data-role]");
    const wordButtons = main.querySelectorAll("[data-word]");
    const customButton = main.querySelector("[data-word-custom]");
    const label = main.querySelector(".pk-roles");
    const codeNode = main.querySelector("[data-live-code]");
    const codePanel = main.querySelector("[data-live-code-panel]");
    const copyCodeButton = main.querySelector("[data-copy-live-code]");
    const pages = main.querySelector("[data-rule-pages]");
    const expand = main.querySelector("[data-rule-expand]");
    const prev = main.querySelector("[data-rule-prev]");
    const next = main.querySelector("[data-rule-next]");
    const style = document.createElement("style");
    const letters = document.createElement("span");
    let currentCode = "";
    let lastPhrase;
    let lastTarget;
    let nextOffset;
    let expanded = false;
    const offsets = [0];
    host.append(style, letters);
    letters.className = "font-kku";
    letters.dataset.wrapUnit = "glyph";
    letters.dataset.size = "1em";
    letters.textContent = FontKkuDemo.previewText(currentPhrase(), 10) || " ";
    FontKku.upgrade(letters);

    function currentPhrase() {
      return rule.mode === "custom" ? rule.custom : rule.preset;
    }

    function snippetFor(phrase) {
      const escaped = escapeHtml(phrase);
      const runtime = window.FontKkuSite?.RUNTIME || "https://cdn.jsdelivr.net/npm/@tty.link/font-kku@0.1.7/font-kku.min.js";
      return '<meta charset="utf-8">\n<script src="' + runtime + '" data-fonts="sebul"></script>\n' +
        '<font-kku class="demo" size="64" wrap-unit="glyph">' + escaped + "</font-kku>\n" +
        "<style>" + ruleCSS(".demo", "beat") + "</style>";
    }

    // 긴 붙여넣기에도 한 번에 40자만 그린다. 다음 시작점은 분해형 한글과 이모지 경계에 맞춘다.
    function draw() {
      const phrase = currentPhrase();
      ++copyRequest;
      clearManualCopy();
      if (phrase !== lastPhrase) {
        offsets.length = 1;
        expanded = false;
        lastPhrase = phrase;
      }
      const start = offsets.at(-1);
      const short = FontKkuDemo.previewText(phrase.slice(start), expanded ? 40 : 10);
      nextOffset = start + short.length;
      const more = nextOffset < phrase.length;
      pages.hidden = !expanded && !more;
      expand.setAttribute("aria-expanded", String(expanded));
      if (!pages.hidden) {
        expand.textContent = expanded ? "앞 10자만 보기" : FontKkuDemo.previewText(phrase, 40) === phrase
          ? "전체 문장 보기" : "40자씩 보기";
      }
      prev.hidden = next.hidden = !expanded || (!start && !more);
      prev.disabled = start === 0;
      next.disabled = !more;
      const n = Math.max(2, Math.min(10, Array.from(KkuLetters.letters(short)).length));
      host.style.setProperty("--sample", Math.min(34, 84/n) + "cqw");
      host.dataset.target = rule.target;
      if (lastTarget !== rule.target) {
        style.textContent = ruleCSS(".pk-heart", "pk-beat", ".pk-active ");
        lastTarget = rule.target;
      }
      if (letters.dataset.source !== (short || " ")) FontKku.refresh(letters, {text:short || " "});
      label.hidden = phrase !== "마음";
      for (const node of modes) node.setAttribute("aria-pressed", String(node.dataset.role === rule.target));
      for (const node of wordButtons) {
        node.setAttribute("aria-pressed", String(rule.mode === "preset" && node.dataset.word === rule.preset));
      }
      customButton.setAttribute("aria-pressed", String(rule.mode === "custom"));
      const count = letters.querySelectorAll(selectors[rule.target]).length;
      const which = {all:"ㅁ", tail:"받침 ㅁ", move:"받침"}[rule.target];
      const detail = rule.target === "move" && !quiet.matches ? "곳이 움직여요" : "곳에 색을 입혀요";
      const scope = short === phrase ? "" : !expanded ? "앞 10자에는 "
        : offsets.length + "번째 부분" + (more ? "" : " (끝)") + "에는 ";
      reason.textContent = scope + (!phrase.trim()
        ? "위 입력 칸에 내 문장을 써 보세요."
        : count ? which + " " + count + detail + ". 복사하면 원문이 남아요."
        : which + (scope ? "이 없어요. 코드는 전체 문장에 적용돼요." : "이 없어서 그대로예요."));
      if (copyCodeButton) copyCodeButton.disabled = !phrase.trim();
      const code = snippetFor(phrase);
      if (codeNode && currentCode !== code) codeNode.textContent = code;
      currentCode = code;
    }

    expand.onclick = () => { offsets.length = 1; expanded = !expanded; draw(); };
    next.onclick = () => { offsets.push(nextOffset); draw(); if (next.disabled) prev.focus(); };
    prev.onclick = () => { offsets.pop(); draw(); if (prev.disabled) next.focus(); };
    if (codePanel) codePanel.open = !compactCode.matches;
    for (const button of modes) button.onclick = () => { rule.target = button.dataset.role; draw(); };
    for (const button of wordButtons) {
      button.onclick = () => {
        rule.mode = "preset";
        rule.preset = button.dataset.word;
        draw();
      };
    }
    customButton.onclick = () => {
      rule.mode = "custom";
      draw();
    };
    const editInput = main.querySelector("[data-go-input]");
    if (editInput) {
      editInput.onclick = () => {
        const input = main.querySelector(".wh-input input");
        if (!input) return;
        input.scrollIntoView({block:"center", behavior:"instant"});
        input.focus({preventScroll:true});
      };
    }
    main.querySelector("[data-copy-rule]").onclick = async () => {
      const value = currentPhrase();
      if (!value) {
        const input = main.querySelector(".wh-input input");
        if (input) input.focus();
        return;
      }
      const request = ++copyRequest;
      clearManualCopy();
      const copied = await KkuTools.copy(value);
      // 권한을 기다리는 사이에 다른 문장이나 효과를 고르면 그 화면을 그대로 둔다.
      if (request !== copyRequest) return;
      if (copied) {
        reason.textContent = "꾸미기 전 원문을 복사했어요.";
        return;
      }
      // 위 입력 칸에는 이전에 쓰던 문장이 있을 수 있다. 예문도 생략 없는 원문으로 보여 준다.
      reason.textContent = "자동 복사를 쓸 수 없어요. 아래 칸의 원문을 직접 복사해 주세요.";
      original.value = value;
      original.hidden = false;
      original.focus();
      original.select();
    };
    if (copyCodeButton) {
      copyCodeButton.onclick = e => FontKkuSite.copyText(currentCode, e.currentTarget);
    }
    main.querySelector("[data-move-to-title]").onclick = event => {
      const value = currentPhrase();
      if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
      event.preventDefault();
      if (!value.trim()) {
        reason.textContent = "제목으로 쓸 문장을 먼저 입력해 주세요.";
        return;
      }
      const max = KkuTools.textLimits["title.html"];
      if (KkuLetters.prefix(value, max) !== value) {
        reason.textContent = "제목은 " + max + "자까지예요. 문장을 줄이거나 ‘원문 복사’로 모두 가져가세요.";
        return;
      }
      try { KkuTools.send("title.html", {text:value, rule:rule.target}); }
      catch (_) { reason.textContent = "현재 탭에 저장할 공간이 없어요. 원문을 복사해서 사용하세요."; }
    };

    let wasQuiet = quiet.matches;
    return {
      update() {
        if (wasQuiet !== quiet.matches) { wasQuiet = quiet.matches; draw(); }
      },
      setPhrase(value, userEdit) {
        rule.custom = value;
        if (userEdit) rule.mode = "custom";
        draw();
      },
      openCode() {
        if (codePanel) codePanel.open = true;
        const box = main.querySelector("#live-code");
        if (box) {
          box.focus({preventScroll:true});
          box.scrollIntoView({block:"start", behavior:"instant"});
        }
      }
    };
  }

  function letter(root, active, onSelectMode) {
    const tiles = root.querySelector(".pk-tiles");
    const host = root.querySelector(".pk-ink");
    const modes = root.querySelectorAll("[data-letter-mode]");
    const {cells, width} = WorldStage.setOf("product-three");
    for (const id of ["ㅡ","ㅇ","ㅁ"]) {
      const item = document.createElement("span");
      item.append(FontKkuLandingSets.cellSvg(cells[id], width));
      tiles.append(item);
    }
    let timer;
    let currentMode = quiet.matches ? "three" : "two";
    function set(mode, byUser = false) {
      clearTimeout(timer);
      currentMode = mode;
      if (root.dataset.show !== mode) {
        root.dataset.show = mode;
        const word = document.createElement("span");
        word.textContent = "엄마 고마워";
        host.replaceChildren(word);
        print(word, "product-" + mode);
        for (const button of modes) button.setAttribute("aria-pressed", String(button.dataset.letterMode === mode));
      }
      if (byUser) onSelectMode(mode);
    }
    let selected = false;
    for (const button of modes) button.onclick = () => { selected = true; set(button.dataset.letterMode, true); };
    set(currentMode, false);
    function update() {
      clearTimeout(timer);
      if (selected || !active() || root.dataset.show === "three") return;
      if (quiet.matches) set("three", false);
      else timer = setTimeout(() => set("three", false), 1800);
    }
    update();
    return {
      update,
      mode: () => currentMode
    };
  }

  // 두 표본은 같은 세트, 같은 문장과 같은 크기다. 입력값이나 측정값은 저장하지 않는다.
  function speed(panel) {
    const stage = panel.querySelector(".pk-paces");
    const button = panel.querySelector("[data-benchmark]");
    const label = panel.querySelector("[data-speed-label]");
    const result = panel.querySelector("[data-speed-result]");
    const lines = ["봄날의 꿈", "여름의 빛"];
    const nodes = [];
    let frame = 0;
    function reset() {
      if (frame) {
        cancelAnimationFrame(frame);
        frame = 0;
        button.disabled = false;
        result.textContent = "비교를 멈췄어요. 이 예문이 보일 때 다시 시도해 주세요.";
      }
      label.textContent = quiet.matches ? "받침 색만 적용" : "받침 색과 움직임";
    }
    function prepare() {
      reset();
      if (!panel.open || nodes.length) return;
      for (const slot of stage.querySelectorAll("[data-speed]")) {
        const node = document.createElement("span");
        node.textContent = lines[0];
        slot.append(node);
        print(node, "product-three");
        nodes.push(node);
      }
    }
    const watch = "IntersectionObserver" in window && new IntersectionObserver(([entry]) => {
      stage.classList.toggle("pk-active", entry.isIntersecting);
      if (!entry.isIntersecting) reset();
    });
    if (watch) watch.observe(stage);
    else stage.classList.add("pk-active");
    panel.addEventListener("toggle", prepare);
    const median = values => {
      values.sort((a,b) => a-b);
      const n = (values[5] + values[6]) / 2;
      return n === 0 ? "측정 해상도 미만" : n.toFixed(2) + " ms";
    };
    button.onclick = () => {
      prepare();
      button.disabled = true;
      result.textContent = "같은 글을 두 가지 방식으로 조립하는 중…";
      const samples = [[], []];
      let i = 0;
      function measure() {
        if (!stage.isConnected || !panel.open || document.hidden) return reset();
        const text = lines[(i+1)%2];
        // 먼저 실행하는 쪽을 번갈아 바꾸고, 처음 두 번은 집계하지 않는다.
        for (const j of (i%2 ? [1,0] : [0,1])) {
          const start = performance.now();
          FontKku.refresh(nodes[j], {text});
          nodes[j].getBoundingClientRect();
          const elapsed = performance.now() - start;
          if (i >= 2) samples[j].push(elapsed);
        }
        if (++i < 14) {
          frame = requestAnimationFrame(measure);
          return;
        }
        frame = 0;
        button.disabled = false;
        result.textContent = "기본 글씨 " + median(samples[0]) + " · " + label.textContent + " " + median(samples[1]);
        button.textContent = "다시 비교";
      }
      frame = requestAnimationFrame(measure);
    };
    quiet.addEventListener("change", reset);
    document.addEventListener("visibilitychange", reset);
    return () => {
      reset();
      watch?.disconnect();
      quiet.removeEventListener("change", reset);
      document.removeEventListener("visibilitychange", reset);
    };
  }

  let journalTitle = "봉선화 밭";
  function journal(main) {
    const section = main.querySelector("[data-journal]");
    const [cover, next] = section.querySelectorAll(".pk-cover-word");
    const note = section.querySelector(".pk-journal-note");
    const input = section.querySelector("input");
    input.value = journalTitle;
    const prompt = "기기의 자모로 만듭니다. 다른 기기에서는 획 모양이 달라질 수 있어요.";
    const letters = window.DeviceLetters;
    if (!letters) {
      note.textContent = "기존 글꼴로 만들기를 열어 내 문장으로 바꿔 보세요.";
      input.closest("label").hidden = true;
      return;
    }
    function change() {
      journalTitle = input.value;
      const short = FontKkuDemo.previewText(journalTitle, 8);
      letters.paint(next, letters.create(short));
      next.parentElement.style.setProperty("--length", Math.max(3.7, Array.from(short).length * 1.14));
      note.textContent = short === journalTitle ? prompt : "표지는 앞 8자만 보여요. 도구에는 제목 전체가 이어져요.";
    }
    letters.paint(cover, letters.create());
    input.addEventListener("input", event => { if (!event.isComposing) change(); });
    input.addEventListener("compositionend", change);
    section.querySelector("a").onclick = event => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || !input.value.trim()) return;
      event.preventDefault();
      try { KkuTools.send("device-font.html", letters.create(input.value)); }
      catch (_) {
        note.textContent = "이 탭에서 문장을 전달할 수 없어요. 제목을 복사한 뒤 도구를 열어 주세요.";
        input.select();
        event.currentTarget.onclick = null;
      }
    };
    change();
  }

  function mount(main, onChange) {
    const find = selector => main.querySelector(selector);
    const output = find(".pk-output");
    const stopSpeed = speed(find("[data-compare-speed]"));
    const sourceButtons = main.querySelectorAll("[data-export-source]");
    const editStageBtn = find("[data-edit-stage-text]");
    let stageInk = null, exportSource = "stage", handwritingMode = "three";
    let busy = false, disposed = false;
    const visible = new Set();
    const controllers = new Map();
    let ruleController = null;
    let letterController = null;
    let latestPhrase = "마음", latestUserEdit = false;

    function handwritingInk() {
      const id = "product-" + handwritingMode;
      const set = WorldStage.setOf(id);
      return {
        jamoSet: id,
        width: set.width,
        text: "엄마 고마워",
        original: "엄마 고마워",
        set,
        label: handwritingMode === "two" ? "손글씨 견본 · 두 칸" : "손글씨 견본 · 세 칸"
      };
    }

    function activeInk() {
      if (exportSource === "handwriting") return handwritingInk();
      return stageInk;
    }

    function syncExportUI(refreshFiles = true) {
      const current = activeInk();
      for (const button of sourceButtons) {
        button.setAttribute("aria-pressed", String(button.dataset.exportSource === exportSource));
      }
      if (editStageBtn) editStageBtn.hidden = exportSource !== "stage";
      if (!current) return;
      find("[data-face-name]").textContent = current.label + " · 한글 윤곽";
      if (refreshFiles) files?.refresh();
      proof();
    }

    function proof() {
      const current = activeInk();
      if (!current || !visible.has(output)) return;
      const text = (current.text || current.original || "").normalize("NFC").replace(/[^가-힣ㄱ-ㅣ]/gu, "").slice(0, 8);
      const sample = document.createElement("span");
      sample.textContent = text || "가나다";
      output.replaceChildren(sample);
      output.style.setProperty("--length", Math.max(4, sample.textContent.length));
      print(sample, current.jamoSet, current.width);
    }

    const files = window.FontKkuFiles?.mount(find("[data-font-files]"), {
      read:() => activeInk(),
      busy(value) {
        busy = value;
        onChange();
      }
    });
    if (!files) find("[data-font-files]").textContent = "작업실에서 이어 그린 뒤 글꼴 파일로 내보내세요.";

    for (const button of sourceButtons) {
      button.onclick = () => {
        const next = button.dataset.exportSource;
        if (next === exportSource) return;
        exportSource = next;
        if (exportSource === "handwriting" && letterController) {
          handwritingMode = letterController.mode();
        }
        syncExportUI(true);
      };
    }

    const copyBtn = find(".wh-code");
    if (copyBtn) {
      copyBtn.onclick = e => {
        const current = activeInk();
        if (!current) return;
        FontKkuSite.copyText(WorldStage.codeFor(current), e.currentTarget);
      };
    }
    const studioBtn = find(".wh-take");
    if (studioBtn) {
      studioBtn.onclick = e => {
        const current = activeInk();
        if (!current) return;
        if (!FontKkuSite.sendDrawing(current.set.cells, current.width, current.original)) {
          e.preventDefault();
          find(".wh-problem").textContent = "브라우저에 그림을 임시 저장할 수 없어요. 글꼴 코드를 먼저 복사해 주세요.";
        }
      };
    }

    function onInk(next) {
      stageInk = {...next, label:next.label || names[next.jamoSet] || "내 글씨"};
      if (exportSource === "stage") syncExportUI(true);
    }

    function ensureRule() {
      if (!ruleController) {
        ruleController = applyRule(main);
        controllers.set(find(".pk-rule-stage"), ruleController.update);
        ruleController.setPhrase(latestPhrase, latestUserEdit);
      }
      return ruleController;
    }

    function onPhrase(value, userEdit) {
      if (userEdit && value === latestPhrase && rule.mode === "custom") return;
      latestPhrase = value;
      rule.custom = value;
      if (userEdit) {
        latestUserEdit = true;
        rule.mode = "custom";
      }
      if (ruleController) ruleController.setPhrase(latestPhrase, Boolean(userEdit));
    }

    function openCode() {
      ensureRule().openCode();
    }

    function isActive(node) { return !disposed && !document.hidden && visible.has(node); }
    function show(node) {
      if (controllers.has(node)) return controllers.get(node)?.();
      const active = () => isActive(node);
      if (node === output) { controllers.set(node, proof); proof(); }
      else if (node.hasAttribute("data-issues")) {
        controllers.set(node, null);
        journal(main);
      } else if (node.hasAttribute("data-letter")) {
        letterController = letter(node, active, mode => {
          handwritingMode = mode;
          // 자동 시연이 아니라 사용자가 직접 칸 수를 바꿨을 때, 손글씨 출처가 선택돼 있으면 함께 갱신한다.
          if (exportSource === "handwriting") syncExportUI(true);
        });
        controllers.set(node, letterController.update);
      } else {
        ensureRule();
      }
    }
    const magazine = find("[data-journal]");
    for (const event of ["focusin", "input", "click"]) {
      magazine.addEventListener(event, () => show(find("[data-issues]")), {capture:true, once:true});
    }
    find("[data-device-try]").onclick = event => {
      const field = find(".wh-input input");
      if (!window.DeviceLetters || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || !field.value.trim()) return;
      event.preventDefault();
      try {
        if (Array.from(field.value).length > DeviceLetters.limit) throw new Error();
        KkuTools.send("device-font.html", DeviceLetters.create(field.value));
      } catch (_) {
        field.select();
        event.currentTarget.textContent = "문장을 복사하고 도구만 열기 ↗";
        event.currentTarget.onclick = null;
      }
    };
    // 규칙 작업대는 이미 로드된 기본 세벌식을 쓰므로 처음부터 코드와 함께 준비해 둔다.
    ensureRule();
    const observer = "IntersectionObserver" in window ? new IntersectionObserver(entries => {
      if (disposed) return;
      for (const {target, isIntersecting} of entries) {
        target.classList.toggle("pk-active", isIntersecting);
        if (isIntersecting) { visible.add(target); show(target); }
        else { visible.delete(target); controllers.get(target)?.(); }
      }
    }) : null;
    for (const item of main.querySelectorAll(".pk-art, .pk-output")) {
      if (observer) observer.observe(item);
      else { item.classList.add("pk-active"); visible.add(item); show(item); }
    }
    function resume() {
      for (const update of controllers.values()) update?.();
    }
    document.addEventListener("visibilitychange", resume);
    quiet.addEventListener("change", resume);
    return {
      onInk,
      onPhrase,
      openCode,
      get busy() { return busy; },
      dispose() {
        disposed = true;
        observer?.disconnect();
        quiet.removeEventListener("change", resume);
        document.removeEventListener("visibilitychange", resume);
        visible.clear();
        resume();
        stopSpeed();
        files?.dispose();
      }
    };
  }
  window.WorldProduct = { mount };
})();
