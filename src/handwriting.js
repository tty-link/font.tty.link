(function (G, P, Pad, Kit, Tools) {
  "use strict";
  window.FontKkuDemo.renderNav("apps");
  const el = id => document.getElementById("hw-" + id);
  const principles = window.HandwritingPrinciples;
  el("roots").addEventListener("toggle", () => {
    if (!el("roots").open) return;
    for (const item of el("roots").querySelectorAll("[data-compare]")) principles?.show(item, item.dataset.compare);
  });
  const control = id => el(id).value;
  const examples = ["엄마 고마워", "고마운 사람", "내 마음에 봄", "하늘을 걷다", "가을엔 함께 걸어요", "봄날의 꽃잎"];
  const sample = P.samplePen(2);
  let project = P.create({}, "new");
  const current = () => project;
  let source = "local";
  let mode = "simple";
  let selected = "ㅡ";
  let suggestions = [];
  let replace = false;
  let guide = true;
  let personal = null;
  let markTimer;
  const ready = () => P.ready(project.pen);
  const present = key => !!project.pen.cells[key];
  const notice = message => { el("prompt").textContent = message; };
  const warn = message => {
    el("alert").textContent = message;
    el("alert").hidden = !message;
    if (message) el("alert").scrollIntoView({ block: "nearest" });
  };
  const countLabel = n => n.toLocaleString("ko-KR");
  const text = () => project.pen.text.normalize("NFC");
  const clip = value => Array.from(value.replace(/\s+/g, " ").trim()).slice(0, 80).join("");
  const line = () => clip(text());

  for (const button of document.querySelectorAll("#handwriting [data-close]")) {
    button.addEventListener("click", () => button.closest("dialog").close());
  }
  function confirm(title, description, proceed, onYes) {
    el("confirm-title").textContent = title;
    el("confirm-description").textContent = description;
    el("confirm-yes").textContent = proceed;
    el("confirm-yes").onclick = () => {
      el("confirm").close();
      onYes();
    };
    el("confirm").showModal();
  }

  // 공개 렌더러에 문장 전체를 맡긴다. 재등록은 그림이나 적용 범위가 달라질 때만 한다.
  const mounted = new WeakMap();
  function apply(host, id, value) {
    Kit.apply(host, id, value || " ");
  }
  // 통째로 그린 글자가 많아도 미리보기에 쓰지 않을 그림은 등록하지 않는다.
  // 공통·자리별 자모와 받침을 붙일 밑글자는 남기고, 파일과 공유에는 원본을 쓴다.
  function visiblePen(pen, sentence) {
    const keys = Object.keys(pen.cells);
    if (keys.length < 160) return pen;
    const letters = new Set();
    for (const char of sentence) {
      if (!G.isLetter(char)) continue;
      letters.add(char);
      letters.add(G.get(char).head);
    }
    const cells = {};
    for (const key of keys) if (!G.isLetter(key) || letters.has(key)) cells[key] = pen.cells[key];
    return { ...pen, cells, reuse: pen.reuse.filter(key => letters.has(key)) };
  }
  function render(host, pen, value = pen.text, mark = "") {
    if (marks.has(host)) paint(host, "");
    const id = "pen-" + host.id.slice(3);
    const sentence = clip(value);
    const old = mounted.get(host);
    if (old?.pen.cells !== pen.cells || old.pen.reuse !== pen.reuse || old.pen.stroke !== pen.stroke ||
        (old.subset && old.sentence !== sentence)) {
      const subset = visiblePen(pen, sentence);
      Kit.register(subset, id);
      mounted.set(host, { pen, sentence, subset: subset !== pen });
    }
    host.style.setProperty("--hw-letters", Math.max(1, Math.min(12, Array.from(sentence).length)));
    apply(host, id, sentence);
    paint(host, mark);
  }
  // 글꼴 생성기는 배치 도중 문서의 스타일시트가 바뀌면 작업을 중단한다.
  // 칠한 표시만 예문 위에 얹었다가 거둔다. 움직임 줄이기에서도 색은 한 값으로 유지한다.
  const marks = new WeakMap();
  function paint(host, key) {
    const prior = marks.get(host);
    if (prior) {
      for (const effect of prior.effects) effect.cancel();
      marks.delete(host);
    }
    if (!key) return;
    const selector = G.ids(key).map(id => '[data-cell="' + CSS.escape(id) + '"]').join(",");
    const effects = [];
    const color = "var(--tool-accent)";
    for (const cell of host.querySelectorAll(selector)) {
      if (cell.animate) effects.push(cell.animate([{ color }, { color }], { duration: 1, fill: "both" }));
    }
    marks.set(host, { key, effects });
  }
  document.addEventListener("font-kku:render", event => {
    const mark = marks.get(event.target);
    if (mark) paint(event.target, mark.key);
  });

  // 직접 그린 글씨 전체, 받침을 빌려 쓴 글씨와 자리별 자모를 먼저 빼고 사용한 자리만 센다.
  function preview(key = "", removed = false) {
    clearTimeout(markTimer);
    const canUse = ready();
    const visible = line();
    const previewPen = canUse ? project.pen : sample;
    render(el("now"), previewPen, visible, removed ? "" : key);
    const searchable = canUse && /[가-힣]/.test(visible);
    el("result").disabled = !searchable;
    el("result").setAttribute("aria-label", (visible || "빈 문장") + (searchable ? " · 고칠 글자 찾기" : ""));
    el("preview-limit").hidden = Array.from(text().trim()).length <= 80;
    el("extra").hidden = true;
    el("compare-open").disabled = !canUse;
    el("jump").hidden = !canUse;
    el("state").textContent = canUse ? (key && !removed ? "● 바꾼 부분" : "내 글씨") : "견본 · 두 칸";
    const impact = el("impact");
    const hint = searchable ? "한 글자를 눌러 어떤 모양을 썼는지 보세요." : "한글을 적어 보세요.";
    if (!canUse) {
      impact.textContent = "먼저 내 문장을 적어도 좋아요.";
    } else if (removed) {
      impact.textContent = G.label(key, mode) + " 자리를 다시 조립했어요.";
    } else if (key) {
      const model = G.forPen(project.pen);
      const hits = Array.from(visible).filter(char => model.uses(char, key));
      const count = hits.length;
      const item = G.label(key, mode);
      const intro = !project.previous && Object.keys(project.pen.cells).length === 2;
      if (intro) {
        impact.textContent = "두 모양으로 벌써 한글을 쓸 수 있어요.";
      } else if (count) {
        const chars = [...new Set(hits)].slice(0, 3).join("·");
        impact.textContent = item + " 모양을 ‘" + chars + "’" + (new Set(hits).size > 3 ? " 등" : "") + " " + count + "곳에 썼어요.";
      } else {
        const example = G.isLetter(key) ? key :
          Object.keys(window.HandwritingFrequency).find(char => model.uses(char, key))
            || Array.from({ length: 11172 }, (_, i) => String.fromCharCode(0xac00 + i)).find(char => model.uses(char, key));
        if (example) {
          el("extra").hidden = false;
          render(el("extra"), previewPen, example, key);
          impact.textContent = "이 문장 밖에서 " + item + " 모양을 찾았어요.";
        } else {
          impact.textContent = "이미 그린 글자나 자리별 모양을 먼저 써요.";
        }
      }
      markTimer = setTimeout(() => {
        paint(el("now"), "");
        paint(el("extra"), "");
        el("state").textContent = "내 글씨";
      }, 3100);
    } else {
      impact.textContent = hint;
    }
  }

  function ranked() {
    const pen = project.pen;
    if (!ready()) return P.missing(pen).map(key => ({ key }));
    return G.forPen(pen).rank(mode, {
      text: text(), strategy: control("strategy"),
      range: control("letter-range"), withFinal: el("more").checked,
    });
  }
  function rank() {
    suggestions = ranked().slice(0, 8);
    const canUse = ready();
    const suggest = el("suggestions");
    const showMore = mode === "letter" && control("letter-range") === "open";
    el("range").hidden = mode !== "letter";
    el("more").parentNode.hidden = !showMore;
    el("strategy").hidden = !canUse;
    el("tip-title").textContent = canUse ? "다음에 그려 볼 모양" : "두 칸부터 시작해요";
    suggest.replaceChildren();
    const reason = el("reason");
    if (!canUse) {
      reason.textContent = "선을 돌리고 이어서 한글을 만들어요. 두 칸부터 자유롭게 다른 글자로 옮겨 갈 수 있어요.";
    } else if (!suggestions.length) {
      reason.textContent = "이 범위는 충분히 채웠어요. 다른 방법을 고르거나 지금 글씨를 써 보세요.";
    } else {
      reason.textContent = {
        simple: "마음에 드는 모양부터 골라도 돼요. ㅡ는 긴 가로획, ㆍ는 모음에 붙는 짧은 획이에요.",
        common: "자음을 그리면 첫소리와 받침에 함께 써요. 모음은 중성과 공유해요.",
        role: "자리마다 다르게 쓸 수 있어요. 초성 ㅁ과 종성 ㅁ을 각각 그려 보세요.",
        letter: showMore && el("more").checked
          ? "추천에만 받침을 고려해요. 실제로 쓸 때는 붙인 모습을 보고 고를 수 있어요."
          : "그린 글자는 그대로 쓰고, 아직 그리지 않은 글자만 조립해요.",
      }[mode];
    }
    for (const row of suggestions.slice(0, 4)) {
      const button = document.createElement("button");
      const key = document.createElement("strong");
      const fine = document.createElement("span");
      key.textContent = G.label(row.key, mode);
      if (!canUse) fine.textContent = row.key === "ㅡ" ? "가로선" : "동그라미";
      else if (control("strategy") === "mine") fine.textContent = row.hits ? countLabel(row.hits) + "곳" : "다른 예문";
      else if (control("strategy") === "frequent") fine.textContent = "표본 " + countLabel(row.mass) + "회";
      else if (row.count > 1) fine.textContent = countLabel(row.count) + "자";
      else fine.textContent = row.hits ? "내 문장" : "한 글자";
      button.append(key, fine);
      button.dataset.suggest = row.key;
      if (canUse) {
        const detail = row.hits ? "내 문장 " + row.hits + "곳" : "예를 들어 ‘" + row.example + "’";
        button.title = "적용할 글자 " + countLabel(row.count) + "자 · " + detail;
      }
      button.addEventListener("click", () => choose(row.key, mode, true));
      suggest.append(button);
    }
    suggest.hidden = !suggestions.length;
    if (!canUse) suggest.dataset.start = "";
    else delete suggest.dataset.start;
  }

  // 다음 추천이 바뀌어도 그리는 칸과 지금 보이는 칸 목록은 그대로 둔다.
  let slotKeys = [];
  function setSlots() {
    if (!ready()) slotKeys = G.simple.slice(0, 2);
    else if (mode === "simple") slotKeys = G.simple;
    else {
      const drawn = Object.keys(project.pen.cells).reverse().filter(key =>
        mode === "common" ? G.common.includes(key) : mode === "role" ? G.roles.includes(key) : G.isLetter(key)
      );
      slotKeys = [...new Set([selected, ...suggestions.map(row => row.key), ...drawn])].slice(0, 8);
    }
  }
  function slots() {
    const root = el("slots");
    const refocus = root.contains(document.activeElement);
    root.dataset.mode = ready() ? mode : "start";
    root.replaceChildren();
    for (const key of slotKeys) {
      const button = document.createElement("button");
      const cell = project.pen.cells[key];
      button.dataset.key = key;
      button.setAttribute("aria-pressed", key === selected);
      const form = principles?.lookup(key);
      const title = [G.label(key, mode), form?.name, project.origin(key) || "비어 있음"].filter(Boolean).join(" · ");
      button.setAttribute("aria-label", title);
      button.title = title;
      if (cell) {
        button.dataset.origin = project.origin(key);
        button.append(Pad.drawing(cell, project.pen.stroke));
      } else button.textContent = key.at(-1);
      if (ready() && mode === "simple" && form) {
        const tag = document.createElement("span");
        tag.textContent = form.model;
        tag.className = "hw-model";
        button.append(tag);
      } else if (!ready() || mode === "role") {
        const tag = document.createElement("span");
        tag.textContent = mode === "role" ? (key.length === 2 ? key[0] : "중") : (key === "ㅡ" ? "가로선" : "동그라미");
        button.append(tag);
      }
      button.addEventListener("click", () => choose(key, mode, true));
      root.append(button);
      if (refocus && key === selected) button.focus({ preventScroll:true });
    }
  }

  function undo(redo = false) {
    if (replace) {
      replace = false;
      pad();
      return;
    }
    if (redo ? !project.canRedo(selected) : !project.canUndo(selected)) return;
    const wasReady = ready();
    if (!project.history(selected, redo)) return full();
    update(selected, wasReady !== ready());
    save();
  }

  const showPad = Pad.attach(el("ink"), { commit: cell => change(selected, cell), notify: notice, undo });
  function pad() {
    slots();
    const { pen } = project;
    const cell = pen.cells[selected];
    const base = selected === "ㅡ" || selected === "ㅇ";
    const form = principles?.lookup(selected);
    const title = mode === "simple" && form ? form.name + " " + selected : G.label(selected, mode);
    principles?.show(el("lesson"), selected);
    const origin = project.origin(selected);
    const startOver = replace || origin === "견본" || origin === "가져옴";
    el("pad-title").textContent = title + " 그리기";
    el("ink").setAttribute("aria-label", title + " 그리기");
    el("ink-label").textContent = replace ? "새 선을 그리면 교체" : origin || "펜 · 마우스 · 손가락";
    el("undo").disabled = !replace && !project.canUndo(selected);
    el("redo").disabled = replace || !project.canRedo(selected);
    el("erase").disabled = !cell;
    el("erase").textContent = replace ? "취소" : base ? "다시 그리기" : "이 칸 지우기";
    el("ghost-toggle").textContent = guide ? "안내선 끄기" : "안내선 켜기";
    el("ghost-toggle").setAttribute("aria-pressed", guide);
    el("extend").hidden = !(cell && G.isLetter(selected) && !G.get(selected).z);
    el("extend-state").textContent = pen.reuse.includes(selected) ? "받침과 함께 사용 중" : "이 글자에만 쓰는 중";
    el("sample").hidden = !G.simple.includes(selected) || (!!cell && !replace);
    el("sample").textContent = selected + " 견본으로 이 칸 채우기";
    el("next").disabled = !ready() && !cell;
    const next = suggestions.find(row => row.key !== selected);
    el("next").textContent = !ready() && next && cell ? next.key + " 그리기 →" : !next && ready() ? "전체 보기 →" : "다음 칸 →";
    notice(replace ? "첫 획을 그리면 이전 모양이 바뀌어요."
      : origin && origin !== "직접 그림" ? "한 획 그리면 이 모양이 교체돼요."
      : cell ? ready() ? "✓ 문장에 반영했어요." : "남은 한 칸도 그려 보세요."
      : selected === "ㆍ" ? "짧은 선이나 점을 그려 보세요." : "평소 글씨처럼 그려 보세요.");
    showPad({ key: selected, cell, replace: startOver, showPrevious: !replace, guide, stroke: pen.stroke });
  }

  function choose(key, method = mode, scroll = false) {
    if (!ready() && !["ㅡ", "ㅇ"].includes(key)) return;
    // 직전에 강조한 획과 새 안내의 강조색을 혼동하지 않게 한다.
    if (marks.has(el("now")) || marks.has(el("extra"))) preview();
    const changed = mode !== method;
    mode = method;
    selected = key;
    replace = false;
    if (mode === "letter") el("letter-range").value = G.get(key).z ? "closed" : "open";
    if (changed || !slotKeys.includes(key)) {
      rank();
      setSlots();
    }
    modes();
    pad();
    // 칸을 고른 직후 그은 첫 획이 이동 중인 연습장 밖에서 시작하거나 휘지 않게 한다.
    if (scroll) el("pad").scrollIntoView({ block: "nearest", behavior: "instant" });
  }

  function modes() {
    for (const button of document.querySelectorAll("#handwriting button[data-mode]")) {
      button.setAttribute("aria-pressed", button.dataset.mode === mode);
      button.disabled = !ready() && button.dataset.mode !== "simple";
    }
    el("find-open").disabled = !ready();
  }
  function update(changed = "", resetSlots = false) {
    if (!ready()) mode = "simple";
    preview(changed, changed && !present(changed));
    modes();
    rank();
    if (resetSlots || !slotKeys.length) setSlots();
    pad();
    const { drawn, samples, imported } = project.counts;
    el("count").textContent = ["직접 그린 모양 " + countLabel(drawn) + "개",
      samples ? "견본 " + samples + "개" : "", imported ? "가져온 모양 " + countLabel(imported) + "개" : ""].filter(Boolean).join(" · ");
    el("ready").textContent = ready() ? "✓ 현대 한글 11,172자 사용 가능" : "두 칸을 채우면 현대 한글 11,172자를 쓸 수 있어요";
    el("ready-actions").hidden = !ready();
  }
  function change(key, cell, origin, reuse) {
    const wasReady = ready();
    if (!project.edit(key, cell, origin, reuse)) return full();
    replace = false;
    update(key, wasReady !== ready());
    save();
  }
  function full() {
    pad();
    notice("이 글꼴에 담을 수 있는 용량을 넘었어요. 다른 칸의 획을 줄여 주세요.");
  }

  let revision = 0;
  function draftFile() {
    // 예문을 훑어보는 동안에도 초안은 직접 입력한 문장으로 남긴다.
    const file = project.serialize();
    if (personal !== null) file.text = personal;
    return file;
  }
  async function save() {
    const stamp = ++revision;
    const status = el("save-status");
    try {
      if (source === "session") {
        const pen = draftFile();
        Tools.update({ text: pen.text, pen, source: "file" });
        status.textContent = "이 탭에서만 이어 그릴 수 있어요.";
      } else if (source === "local") {
        status.textContent = "초안 저장 중…";
        await P.draft(draftFile());
        if (revision === stamp) status.textContent = "이 브라우저에 초안을 저장했어요.";
      } else {
        status.textContent = "이 사본은 자동으로 저장되지 않아요. 편집 파일로 보관하세요.";
      }
    } catch (_) {
      if (revision === stamp) status.textContent = "초안을 저장하지 못했어요. 편집 파일로 보관하세요.";
    }
  }

  function begin(next, kind) {
    project = next;
    source = kind;
    revision++;
    mode = "simple";
    selected = P.missing(project.pen)[0] || G.simple.find(key => !present(key)) || "ㅡ";
    replace = false;
    personal = null;
    el("personal").hidden = true;
    el("text").value = project.pen.text;
    el("read").hidden = true;
    el("editor").hidden = false;
    el("files-open").hidden = false;
    el("start-demo").hidden = false;
    el("share-open").hidden = false;
    el("separate").hidden = kind === "local";
    el("save-status").textContent = kind === "local" ? "이 브라우저에 초안을 자동으로 저장해요."
      : kind === "session" ? "이 탭에서만 이어 그릴 수 있어요." : "편집 파일로 보관하세요.";
    update("", true);
  }

  // 다른 사람의 편집 원본과 견본은 항상 따로 연다. 저장 공간이 부족해도 내 초안은 건드리지 않는다.
  function separate(file, from = "received") {
    try {
      Tools.send("handwriting.html", { text: file.text, pen: file, source: from });
    } catch (_) {
      begin(P.create(file, from), "volatile");
      warn("이 탭에 보관하지 못해 임시로 열었어요. 편집 파일로 저장해 주세요.");
    }
  }

  const browser = window.HandwritingBrowser({ el, current, choose, render, apply, change, visiblePen });
  const demo = window.HandwritingDemo({ el, current, render, separate });
  window.HandwritingFiles({ el, current, save, separate, confirm, warn });

  el("start-demo").addEventListener("click", demo);
  el("jump").addEventListener("click", () => {
    const actions = el("ready-actions");
    actions.focus({ preventScroll: true });
    actions.scrollIntoView({ block: "center" });
  });
  el("sample").addEventListener("click", () => change(selected, Pad.sample[selected], "견본"));
  el("undo").addEventListener("click", () => undo(false));
  el("redo").addEventListener("click", () => undo(true));
  el("erase").addEventListener("click", () => {
    if (selected === "ㅡ" || selected === "ㅇ") {
      replace = !replace;
      pad();
    } else {
      change(selected, null);
    }
  });
  el("ghost-toggle").addEventListener("click", () => { guide = !guide; pad(); });
  el("next").addEventListener("click", () => {
    const next = suggestions.find(row => row.key !== selected);
    if (next) choose(next.key);
    else browser.showFind(mode === "simple" ? "common" : mode);
  });
  el("extend-open").addEventListener("click", () => browser.showReuse(selected));
  el("find-open").addEventListener("click", () => browser.showFind(mode === "simple" ? "common" : mode));
  for (const button of document.querySelectorAll("#handwriting button[data-mode]")) {
    button.addEventListener("click", () => {
      mode = button.dataset.mode;
      rank();
      const first = { simple: "ㅡ", common: "ㄱ", role: "초ㄱ", letter: "가" }[mode];
      selected = suggestions[0]?.key || first;
      setSlots();
      choose(selected);
    });
  }
  for (const id of ["strategy", "letter-range", "more"]) {
    el(id).addEventListener("change", () => {
      rank();
      if (id === "letter-range" && suggestions.length) {
        selected = suggestions[0].key;
        replace = false;
        setSlots();
      }
      pad();
    });
  }
  function reviseText(example = false) {
    if (!example) personal = null;
    el("personal").hidden = personal === null;
    project.update({ text: control("text") });
    preview();
    rank();
    if (personal === null) save();
  }
  el("text").addEventListener("input", () => reviseText());
  el("rotate").addEventListener("click", () => {
    if (personal === null && text() && !examples.includes(text())) personal = project.pen.text;
    el("text").value = examples[(examples.indexOf(text()) + 1) % examples.length];
    reviseText(true);
  });
  el("personal").addEventListener("click", () => {
    el("text").value = personal;
    reviseText();
  });
  el("result").addEventListener("click", event => {
    const hit = event.target.closest('[part="glyph"]')?.dataset.source;
    const key = hit && G.isLetter(hit) ? hit : Array.from(line()).find(G.isLetter);
    if (key) browser.openAtlas(key);
  });

  function compare() {
    const pen = control("before-kind") === "previous" ? project.previous : project.first;
    render(el("before"), pen, line());
    render(el("after"), project.pen, line());
    el("compare-note").textContent = "같은 문장을 " + Object.keys(pen.cells).length + "개와 " +
      Object.keys(project.pen.cells).length + "개의 모양으로 각각 그렸어요.";
  }
  el("compare-open").addEventListener("click", () => {
    el("before-kind").value = "first";
    el("before-kind").querySelector('[value="previous"]').disabled = !project.previous;
    el("compare").showModal();
    compare();
  });
  el("before-kind").addEventListener("change", compare);

  el("adopt-local").addEventListener("click", () =>
    confirm("내 초안으로 저장할까요?", "이 기기의 기존 초안을 지금 사본으로 바꿔요.", "초안 바꾸기", async () => {
      try {
        await P.draft(project.serialize());
        history.replaceState(null, "", location.pathname + location.search);
        begin(project, "local");
      } catch (_) {
        warn("초안을 바꾸지 못했어요. 편집 파일로 보관해 주세요.");
      }
    }));
  el("reset").addEventListener("click", () =>
    confirm("새 글씨로 시작할까요?", "지금 문장과 그린 모양을 비워요. 남겨 두려면 먼저 편집 파일로 저장해 주세요.", "비우고 시작", () => {
      begin(P.create({}, "new"), source);
      save();
      el("pad").scrollIntoView({ block: "nearest", behavior: "instant" });
    }));

  let routeVersion = 0;
  async function open() {
    const route = ++routeVersion;
    const hash = location.hash;
    warn("");
    for (const dialog of document.querySelectorAll("#handwriting dialog[open]")) dialog.close();
    el("editor").hidden = true;
    el("read").hidden = true;
    el("files-open").hidden = el("share-open").hidden = el("start-demo").hidden = true;
    try {
      if (hash.startsWith("#h1=")) {
        const received = await Tools.unpack("h1", hash);
        if (route !== routeVersion) return;
        const pen = Kit.normalize(received.pen);
        project = P.create(pen, "received");
        source = "received";
        el("read").hidden = false;
        el("read-name").textContent = pen.name;
        el("read-text").textContent = pen.text;
        el("read-limit").hidden = Array.from(pen.text.normalize("NFC").trim()).length <= 80;
        render(el("read-preview"), pen);
        el("adopt").onclick = () => separate(pen);
        return;
      }
      const received = Tools.receive();
      if (received?.pen) {
        begin(P.create(received.pen, received.source === "file" ? "file" : "received"), "session");
        return;
      }
      if (received && typeof received.text === "string" && received.text.length <= 60000) {
        begin(P.create({ text: received.text }, "new"), "session");
        return;
      }
    } catch (error) {
      warn(error.message + " 기존 초안은 그대로예요.");
    }
    try {
      const file = await P.draft();
      if (route !== routeVersion) return;
      begin(file ? P.create(file) : P.create({}, "new"), "local");
      if (hash === "#demo") demo();
    } catch (_) {
      if (route !== routeVersion) return;
      begin(P.create({}, "new"), "volatile");
      warn("기존 초안을 열 수 없어요. 편집 파일로 보관하세요.");
    }
  }

  window.addEventListener("hashchange", open);
  open();
})(window.HandwritingGuide, window.HandwritingProject, window.HandwritingPad, window.PenKit, window.KkuTools);
