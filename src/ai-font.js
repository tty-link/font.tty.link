(function () {
  "use strict";
  const { el, action, check, copy, say, start, string, jsonDownload, sampleField } = KkuCreative;
  const draw = FontStudioDrawModel;
  const examples = FontKkuLandingSets;
  const pen = PenKit;
  const keys = ["ㅡ", "ㅇ", "ㅣ", "ㆍ", "ㄴ", "ㅅ", "ㄱ", "ㅁ"];
  const labels = ["삐뚤 마커", "다른 마커", "붓펜", "풍선", "다듬은 풍선", "가는 펜"];
  const text = el("cr-text");
  const field = el("ai-answer");
  const host = el("ai-preview");
  const samples = el("ai-samples");
  const limit = draw.BUNDLE_LIMITS.maxBytes;
  let original, project, pending, sample, selected = "ㅁ", compare = false;
  const drafts = new Map();

  function prompt() {
    const feel = el("ai-wish").value.trim();
    el("ai-request").value = [
      `‘${feel}’ 느낌으로 한글 자모 ${keys.join(" ")}을 SVG로 그려 주세요.`,
      "한 벌처럼 보이도록 굵기와 획 끝을 일치시키고 각 칸을 충분히 채워 주세요.",
      '자모마다 <svg data-jamo="ㅡ" viewBox="0 0 100 100" fill="none" stroke="#000" stroke-width="10" stroke-linecap="round" stroke-linejoin="round">…</svg> 꼴로 작성하세요.',
      "data-jamo 값은 해당 자모로 바꾸세요. ㆍ는 ㅏ와 ㅗ에 붙일 짧은 가로획으로 그리세요.",
      "채우지 않은 중심선을 사용하세요. 선마다 path, line, polyline, circle, ellipse 중 하나를 쓰세요.",
      "글자, 이미지, 외부 참조, 스타일, 스크립트를 넣지 마세요. 설명 없이 SVG 여덟 개만 차례로 답해 주세요."
    ].join("\n");
  }

  // 사람이 확인할 수 있는 선으로만 가져온다. SVG 원문을 문서에 삽입하지 않는다.
  function path(shape) {
    if (typeof shape === "string") return shape;
    check(!shape.fill, '채운 그림은 사용할 수 없어요. fill="none"과 stroke로 그린 선을 요청해 주세요.');
    if (shape.ellipse) return draw.ellipseData(...shape.ellipse);
    return shape.d;
  }

  function onlyJamo(cells) {
    check(cells && Object.keys(cells).length && Object.keys(cells).every(k => /^[ㄱ-ㅣㆍ]$/u.test(k)),
      "여기서는 자모 한 칸씩만 고칠 수 있어요. 음절이나 받침을 따로 그린 원본은 손글씨 도구에서 열어 주세요.");
  }

  function normalize(data) {
    onlyJamo(data?.cells);
    const next = pen.normalize(data);
    check(next.text.length <= text.maxLength, "글꼴과 함께 담긴 문구를 80자 이내로 줄여 주세요.");
    return next;
  }

  function svgCells(value) {
    const doc = draw.createDoc({ options:{ stroke:10 } });
    const bundle = draw.bundleImport(doc, value);
    check(bundle.ok && bundle.complete, "자모 이름과 그림을 확인해 주세요. data-jamo가 다른 SVG를 한 칸씩 넣어 주세요.");
    check(bundle.rows.every(row => !row.rejected.length && !row.warnings.length),
      "읽을 수 없는 요소가 있어요. 외부 참조나 코드가 없는 선 그림으로 다시 요청해 주세요.");
    onlyJamo(bundle.cells);
    let next = doc;
    for (const [key, shapes] of Object.entries(bundle.cells)) {
      next = draw.setCell(next, key, shapes.map(path), { origin:"imported" });
    }
    return draw.toCells(next);
  }

  function readAnswer(raw) {
    check(new TextEncoder().encode(raw).length <= limit, "2 MB 이하의 SVG나 JSON으로 열어 주세요.");
    const value = raw.trim().replace(/^```(?:json|svg|xml)?\s*/i, "").replace(/\s*```$/, "");
    check(value, "받은 그림을 붙여 넣거나 견본으로 연습해 보세요.");
    let data;
    if (value.startsWith("{")) {
      try { data = JSON.parse(value); }
      catch (_) { throw new Error("JSON을 읽지 못했어요. 여는 괄호부터 닫는 괄호까지 확인해 주세요."); }
    } else {
      check(!/<\s*(?:script|style|html|iframe|img|image|foreignObject)\b|\son\w+\s*=/i.test(value),
        "HTML이나 실행 코드는 열지 않아요. SVG 선 그림 또는 자모 JSON만 넣어 주세요.");
      data = { cells:svgCells(value) };
    }
    const cells = data.cells || data;
    onlyJamo(cells);
    const fresh = Boolean(cells["ㅡ"] && cells["ㅇ"]);
    const next = fresh ? normalize({
      v:data.v ?? 1, cells, name:data.name || "AI와 만든 글씨", text:data.text ?? text.value, stroke:data.stroke ?? 10
    }) : normalize({ ...project, text:text.value, cells:{ ...project.cells, ...cells } });
    // 손글씨 원본과 폰꾸 자체의 경로 검사를 모두 통과한 복사본만 견본에 쓴다.
    pen.register(next, "pen-ai-review");
    return { next, fresh, keys:Object.keys(cells) };
  }

  function clearReview() {
    pending = null;
    el("ai-checked").textContent = "";
    el("ai-review-grid").hidden = el("ai-review-actions").hidden = true;
    el("ai-review-grid").replaceChildren();
  }

  function cellArt(key, data, tag) {
    const card = document.createElement(tag);
    const label = document.createElement("span");
    label.textContent = key;
    card.append(examples.cellSvg(data.cells[key], data.stroke / 100 + "em"), label);
    return card;
  }

  function review() {
    clearReview();
    try {
      pending = readAnswer(field.value);
      const grid = el("ai-review-grid");
      for (const key of pending.keys) grid.append(cellArt(key, pending.next, "div"));
      grid.hidden = el("ai-review-actions").hidden = false;
      el("ai-checked").textContent = pending.fresh
        ? `자모 ${pending.keys.length}칸을 새 글꼴로 엽니다. 적용 전까지 지금 그림을 유지해요.`
        : `${pending.keys.join(" ")}만 교체하고 나머지는 그대로 둡니다.`;
    } catch (error) {
      el("ai-checked").textContent = error.message;
    }
  }

  function changed() {
    return project.stroke !== original.stroke || JSON.stringify(project.cells) !== JSON.stringify(original.cells);
  }

  function preview() {
    const edited = changed();
    if (!edited) compare = false;
    el("ai-badge").textContent = compare ? "처음 모양" : edited ? "내가 고친 글씨" : sample ? "실제 AI 답변 견본" : "가져온 그림";
    el("ai-compare").hidden = !edited;
    el("ai-compare-hint").hidden = !compare;
    el("ai-compare").textContent = compare ? "편집본 보기" : "처음 모양 보기";
    el("ai-compare").setAttribute("aria-pressed", String(compare));
    const id = compare ? "pen-ai-original" : "pen-ai";
    pen.apply(host, id, text.value);
  }

  function editor(focus = false) {
    const grid = el("ai-cells");
    grid.replaceChildren();
    for (const key of Object.keys(project.cells)) {
      const button = cellArt(key, project, "button");
      button.type = "button";
      button.dataset.cellKey = key;
      button.setAttribute("aria-pressed", String(selected === key));
      button.addEventListener("click", () => {
        selected = key;
        editor(true);
      });
      grid.append(button);
      if (focus && selected === key) button.focus({preventScroll:true});
    }
    el("ai-stroke").value = project.stroke;
    el("ai-stroke-value").value = Number(project.stroke.toFixed(1)) + " / 24";
    el("ai-current").textContent = selected + " 모양";
    el("ai-revert").disabled = JSON.stringify(project.cells[selected]) === JSON.stringify(original.cells[selected]);
    el("ai-path").value = drafts.get(selected) ?? project.cells[selected].shapes.join("\n");
  }

  function change(next) {
    next = normalize(next);
    pen.register(next, "pen-ai");
    compare = false;
    project = next;
    clearReview();
    preview();
    editor();
  }

  function open(next, set = null) {
    const base = normalize(next);
    pen.register(base, "pen-ai-original");
    drafts.clear();
    original = base;
    sample = set;
    selected = base.cells["ㅁ"] ? "ㅁ" : Object.keys(base.cells)[0];
    text.value = base.text;
    samples.value = set?.id || "";
    el("ai-author").textContent = set ? `${set.by} · ${set.date} · ${set.attempt}` : base.name;
    el("ai-history").textContent = set ? [set.feel, set.followup].filter(Boolean).join(" · ")
      : "가져온 그림을 원본으로 두고 고칠 수 있어요.";
    el("ai-example").disabled = !set;
    change(base);
  }

  function selectExample(index) {
    // 이 경로에는 저장소에 실린 여섯 답만 들어간다. 받은 답은 readAnswer로만 읽는다.
    const chosen = examples.sets[index];
    const answer = examples.register(chosen.id);
    const cells = {};
    for (const [key, cell] of Object.entries(answer.cells)) {
      cells[key] = { box:cell.box, shapes:cell.shapes.map(path) };
    }
    open({ v:1, name:labels[index], text:text.value, cells, stroke:Number.parseFloat(answer.width) * 100 }, chosen);
  }

  const replaceable = () => (sample && !changed() && drafts.size === 0) || window.confirm("지금 편집한 그림 대신 새 글꼴을 열까요? 남길 그림은 먼저 JSON으로 저장하세요.");
  samples.add(new Option("가져온 그림", ""));
  samples.options[0].disabled = true;
  examples.sets.forEach((item, index) => samples.add(new Option(labels[index] + " · " + item.attempt, item.id)));
  samples.addEventListener("change", () => {
    const index = examples.sets.findIndex(item => item.id === samples.value);
    if (index >= 0 && replaceable()) selectExample(index);
    else samples.value = sample?.id || "";
  });

  sampleField(el("ai-wish"));
  el("ai-wish").addEventListener("input", prompt);
  action("ai-copy", () => {
    check(el("ai-wish").value.trim(), "원하는 글씨 느낌을 입력해 주세요.");
    return copy(el("ai-request").value, "AI 요청문을");
  });
  action("ai-example", () => { el("ai-wish").value = sample.feel; prompt(); });
  field.addEventListener("input", clearReview);
  action("ai-review", review);
  action("ai-open", () => el("ai-input").click());
  el("ai-input").addEventListener("change", async event => {
    const file = event.target.files[0];
    if (!file) return;
    clearReview();
    event.target.value = "";
    if (file.size > limit) { say("2 MB 이하의 파일을 열어 주세요.", true); return; }
    try { field.value = await file.text(); review(); }
    catch (_) { say("파일을 읽지 못했어요. 그림을 직접 붙여 넣어 주세요.", true); }
  });
  action("ai-fill", () => {
    field.value = Object.entries(original.cells).map(([key, cell]) =>
      `<svg data-jamo="${key}" viewBox="0 0 100 100" fill="none" stroke="#000" stroke-width="10">\n`
      + cell.shapes.map(d => `  <path d="${d}" />`).join("\n") + "\n</svg>").join("\n");
    review();
  });
  action("ai-cancel", clearReview);
  action("ai-use", () => {
    if (!pending) return;
    const { next, fresh, keys } = pending;
    if (fresh) {
      if (!replaceable()) return;
      open(next);
    } else {
      keys.forEach(key => drafts.delete(key));
      selected = keys[0];
      change({ ...next, text:text.value });
    }
    say("검토한 자모를 적용했어요.");
  });
  function edit(shapes) {
    const doc = draw.createDoc({ options:{ stroke:project.stroke } });
    const cells = draw.toCells(draw.setCell(doc, selected, shapes));
    check(cells[selected], "그림의 선 모양을 확인해 주세요.");
    change({ ...project, cells:{ ...project.cells, [selected]:cells[selected] } });
    drafts.delete(selected);
    el("ai-path").value = project.cells[selected].shapes.join("\n");
  }
  const rotate = angle => edit(draw.transformShapes(project.cells[selected].shapes, draw.Matrix.rotate(angle, 50, 50)));
  action("ai-left", () => rotate(-5));
  action("ai-right", () => rotate(5));
  el("ai-path").addEventListener("input", event => drafts.set(selected, event.target.value));
  action("ai-path-apply", () => {
    try {
      edit(el("ai-path").value.trim().split(/\n/).map(d => d.trim()).filter(Boolean));
      say(selected + " 모양을 바꿨어요.");
    } catch (_) { say("한 줄에 한 획씩, M으로 시작하는 SVG 경로를 적어 주세요.", true); }
  });
  action("ai-revert", () => {
    drafts.delete(selected);
    const cells = { ...project.cells };
    if (original.cells[selected]) cells[selected] = original.cells[selected];
    else { delete cells[selected]; selected = Object.keys(cells)[0]; }
    change({ ...project, cells });
  });
  text.addEventListener("input", () => FontKku.refresh(host, { text:text.value }));
  el("ai-stroke").addEventListener("input", event => change({ ...project, stroke:Number(event.target.value) }));
  action("ai-compare", () => { compare = !compare; preview(); });
  const read = () => normalize({ ...project, text:text.value });
  const transferable = () => ({ text:text.value, pen:read() });
  action("ai-original", () => jsonDownload(original, original.name + "-원본"));
  action("ai-edited", () => jsonDownload(read(), project.name + "-편집본"));
  action("ai-hand", () => KkuTools.send("handwriting.html", transferable()));
  action("ai-file", () => KkuTools.send("font-file.html", transferable()));
  action("ai-studio", () => pen.studio(read()));
  const restore = data => open({ ...data.pen, text:string(data.text, text.maxLength) });
  prompt();
  // 소개 페이지의 링크는 여기 실린 견본의 이름만 고른다. 주소로 그림이나 코드를 받지 않는다.
  const requested = new URLSearchParams(location.search).get("answer");
  const index = examples.sets.findIndex(item => item.id === requested);
  selectExample(index < 0 ? 0 : index);
  if (requested && index < 0 && !location.hash) say("이 이름의 견본을 찾을 수 없어 첫 번째 글꼴을 열었어요.", true);
  start({
    prefix:"a1", read:transferable, restore, receive:restore,
    scope:() => "지금 편집한 자모 그림과 글꼴 이름, 문구를 보냅니다. 요청문과 편집 전 그림은 포함하지 않아요."
  });
})();
