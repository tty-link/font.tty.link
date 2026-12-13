/* 같은 설명은 모든 도입에서 공유한다. 입력기와 글꼴 생성기는 필요한 시점에만 연다. */
(function () {
  "use strict";

  const language = new URLSearchParams(location.search).get("hangul-font");
  if (language === "none" || (language !== "device" && window.FontKku?.hasHangulFont?.() === false)) {
    document.querySelector("[data-typing-help]").hidden = false;
  }

  const quiet = matchMedia("(prefers-reduced-motion: reduce)");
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

  // 내보내기는 문서의 스타일 변경을 감지한다. 이미 시작한 로드는 기다리고,
  // 생성 도중 처음 화면에 들어온 예시의 스타일은 생성이 끝난 뒤 붙인다.
  let sprite;
  function spriteFont() {
    if (!sprite) sprite = FontKku.loadFont("./lib/profiles/sprite-system.css")
      .then(() => "sprite-system", () => { sprite = null; return "sebul"; });
    return sprite;
  }

  let ime;
  function keyboard() {
    if (window.FontKkuIme) return Promise.resolve();
    if (!ime) ime = new Promise((resolve, reject) => {
      const tag = document.createElement("script");
      tag.src = "./lib/font-kku-ime.js";
      tag.onload = resolve;
      tag.onerror = () => { ime = null; tag.remove(); reject(); };
      document.head.append(tag);
    });
    return ime;
  }

  // 문서 밖, 다른 탭, 조용히 보기를 구별한다. 숨었다 다시 나타나면 남은 단계만 재생한다.
  function typeExample(root, active) {
    const screen = root.querySelector(".pk-screen"), keys = root.dataset.keys;
    const output = document.createElement("font-kku");
    output.setAttribute("size", "1em");
    const buttons = Array.from(keys, key => {
      const cap = document.createElement("kbd");
      cap.textContent = key;
      return cap;
    });
    root.querySelector(".pk-keys").append(...buttons);
    let index = 0, timer, ready = false;
    function update() {
      clearTimeout(timer);
      if (!ready || !active() || index === keys.length) return;
      index = quiet.matches || !window.FontKkuIme ? keys.length : index + 1;
      const word = window.FontKkuIme?.convert(keys.slice(0, index), "dubeol") || "한글";
      if (!output.isConnected) {
        output.textContent = word;
        screen.append(output);
      } else {
        FontKku.refresh(output, {text:word});
      }
      buttons.forEach((cap, i) => cap.classList.toggle("pressed", i === index-1 && index < keys.length));
      if (index < keys.length) timer = setTimeout(update, 370);
    }
    Promise.allSettled([spriteFont(), quiet.matches ? null : keyboard()]).then(([font]) => {
      output.setAttribute("font", font.value || "sebul");
      ready = true;
      update();
    });
    return update;
  }

  // 방문자가 고른 내용은 도입의 예문·세계별 체험과 따로 유지한다.
  const rule = {phrase:"마음", target:"all"};
  function applyRule(main) {
    const input = main.querySelector(".pk-edit input");
    const host = main.querySelector(".pk-heart");
    const reason = main.querySelector(".pk-reason");
    const modes = main.querySelectorAll("[data-role]");
    const words = main.querySelectorAll(".pk-words button");
    const letters = document.createElement("span");
    const label = main.querySelector(".pk-roles");
    input.value = rule.phrase;
    host.append(letters);
    letters.textContent = rule.phrase || " ";
    print(letters, "product-three");
    function draw() {
      const phrase = input.value;
      rule.phrase = phrase;
      const short = FontKkuDemo.previewText(phrase, 10);
      const n = Math.max(2, Array.from(short).length);
      host.style.setProperty("--sample", Math.min(34, 84/n) + "cqw");
      host.dataset.target = rule.target;
      if (letters.dataset.source !== (short || " ")) FontKku.refresh(letters, {text:short || " "});
      label.hidden = phrase !== "마음";
      for (const node of modes) node.setAttribute("aria-pressed", String(node.dataset.role === rule.target));
      for (const node of words) node.setAttribute("aria-pressed", String(node.textContent === phrase));
      const count = host.querySelectorAll(rule.target === "all" ? '[data-cell="ㅁ"]' : rule.target === "tail"
        ? '[part~="jongseong"] [data-cell="ㅁ"]' : '[part~="jongseong"]').length;
      const which = {all:"ㅁ",tail:"받침 ㅁ",move:"받침"}[rule.target];
      const detail = rule.target === "move" && !quiet.matches ? "곳이 움직여요" : "곳에 색을 입혀요";
      reason.textContent = (short === phrase ? "" : "앞 10자 미리보기 · ") + (!short.trim() ? "문장을 입력해 보세요."
        : count ? which + " " + count + detail + ". 복사하면 원문이 남아요."
        : which + "이 없어서 그대로예요.");
    }
    input.addEventListener("input", e => { if (!e.isComposing) draw(); });
    input.addEventListener("compositionend", draw);
    for (const button of modes) button.onclick = () => { rule.target = button.dataset.role; draw(); };
    for (const button of words) button.onclick = () => { input.value = button.textContent; draw(); };
    main.querySelector("[data-copy-rule]").onclick = async () => {
      if (!input.value) return input.focus();
      if (await KkuTools.copy(input.value)) reason.textContent = "꾸미기 전 원문을 복사했어요.";
      else { input.select(); reason.textContent = "선택한 원문을 복사하세요."; }
    };
    main.querySelector("[data-move-to-title]").onclick = event => {
      if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey || !input.value.trim()) return;
      event.preventDefault();
      try { KkuTools.send("title.html", {text:input.value}); }
      catch (_) { reason.textContent = "현재 탭에 저장할 공간이 없어요. 원문을 복사해서 사용하세요."; }
    };
    draw();
    let wasQuiet = quiet.matches;
    return () => {
      if (wasQuiet !== quiet.matches) { wasQuiet = quiet.matches; draw(); }
    };
  }

  function letter(root, active) {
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
    function set(mode) {
      clearTimeout(timer);
      if (root.dataset.show === mode) return;
      root.dataset.show = mode;
      const word = document.createElement("span");
      word.textContent = "엄마 고마워";
      host.replaceChildren(word);
      print(word, "product-" + mode);
      for (const button of modes) button.setAttribute("aria-pressed", String(button.dataset.letterMode === mode));
    }
    let selected = false;
    for (const button of modes) button.onclick = () => { selected = true; set(button.dataset.letterMode); };
    set(quiet.matches ? "three" : "two");
    function update() {
      clearTimeout(timer);
      if (selected || !active() || root.dataset.show === "three") return;
      if (quiet.matches) set("three");
      else timer = setTimeout(() => set("three"), 1800);
    }
    update();
    return update;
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
    let ink, busy = false, disposed = false;
    const visible = new Set();
    const controllers = new Map();
    function proof() {
      if (!ink || !visible.has(output)) return;
      const text = ink.text.normalize("NFC").replace(/[^가-힣ㄱ-ㅣ]/gu, "").slice(0, 8);
      const sample = document.createElement("span");
      sample.textContent = text || "가나다";
      output.replaceChildren(sample);
      output.style.setProperty("--length", Math.max(4, sample.textContent.length));
      print(sample, ink.jamoSet, ink.width);
    }
    const files = window.FontKkuFiles?.mount(find("[data-font-files]"), {
      read:() => ink,
      beforeLayout:() => sprite,
      busy(value) {
        busy = value;
        if (!busy && !disposed) {
          for (const node of visible) {
            if (node.dataset.keys && !controllers.has(node)) show(node);
          }
        }
        onChange();
      }
    });
    if (!files) find("[data-font-files]").textContent = "작업실에서 이어 그린 뒤 글꼴 파일로 내보내세요.";
    function onInk(next) {
      ink = {...next, label:next.label || names[next.jamoSet] || "내 글씨"};
      find("[data-face-name]").textContent = ink.label + " · 한글 윤곽";
      files?.refresh();
      proof();
    }

    function isActive(node) { return !disposed && !document.hidden && visible.has(node); }
    function show(node) {
      if (controllers.has(node)) return controllers.get(node)?.();
      const active = () => isActive(node);
      if (node === output) { controllers.set(node, proof); proof(); }
      else if (node.dataset.keys) {
        const screen = node.querySelector(".pk-screen");
        if (busy && !sprite) {
          if (!screen.firstChild) {
            const still = document.createElement("font-kku");
            still.setAttribute("font", "sebul");
            still.setAttribute("size", "1em");
            still.textContent = "한글";
            screen.append(still);
          }
          return;
        }
        screen.replaceChildren();
        controllers.set(node, typeExample(node, active));
      } else if (node.hasAttribute("data-issues")) {
        controllers.set(node, null);
        journal(main);
      } else if (node.hasAttribute("data-letter")) controllers.set(node, letter(node, active));
      else controllers.set(node, applyRule(main));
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
    // 작은 화면에서 그림을 건너뛰고 키보드나 링크로 조작부에 직접 들어오는 경우.
    const ruleSection = find(".pk-rule");
    const activate = () => show(find(".pk-rule-stage"));
    for (const event of ["focusin", "input", "click"]) {
      ruleSection.addEventListener(event, activate, {capture:true, once:true});
    }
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
