/* 읽기 시험 기록을 이 탭에서만 묶는다. 직접 쓴 의견·파일명은 읽기 결과에 싣지 않는다. */
(function () {
  "use strict";
  const id = key => document.getElementById("records-" + key);
  const input = id("files"), status = id("status"), output = id("output"), clear = id("clear");
  const names = new Map([["fixed", "기본 세벌식"], ["gothic", "네모 고딕"],
    ...FontKkuMix.presets.map(face => [face.id, face.name])]);
  const conditions = { native: "기기 기본", current: "원래 모양", candidate: "보정 후보" };
  const modes = { auto: "자동", text: "본문", display: "제목" };
  const count = n => Number.isSafeInteger(n) && n >= 0;
  const median = values => {
    const list = [...values].sort((a, b) => a - b);
    const i = list.length >> 1;
    return list.length % 2 ? list[i] : (list[i - 1] + list[i]) / 2;
  };
  const seconds = n => (n / 1000).toFixed(2) + "초";
  function check(ok) {
    if (!ok) { throw new TypeError("읽기 기록 형식을 확인하세요."); }
  }

  function groupOf(report) {
    const { preset, size, leading, mix, reading } = report.settings;
    const { width, height, pixelRatio, forcedColors, background } = report.environment;
    check(names.has(preset) && [14, 16, 20].includes(size) && Number.isFinite(leading) && leading > 0);
    check(count(width) && width > 0 && count(height) && height > 0 && Number.isFinite(pixelRatio) && pixelRatio > 0 &&
      typeof forcedColors === "boolean" && background === "white");
    const model = FontKkuReading.normalize(reading);
    check(FontKkuReading.available(model));
    let materials = null, separate = false;
    if (preset === "fixed" || preset === "gothic") { check(mix === null); }
    else {
      const { lockCount, rollCount, ...opts } = mix;
      check(count(lockCount) && count(rollCount) && opts.edition === 2 && opts.preset === preset &&
        !Object.hasOwn(opts, "locks") && !Object.hasOwn(opts, "rolls"));
      materials = FontKkuMix.normalize(opts);
      // 저장하지 않는 고정·부분 뽑기 세부 값이 다를 수 있어 같은 건수라도 합산하지 않는다.
      separate = !!(lockCount || rollCount);
    }
    const key = JSON.stringify([preset, size, leading, model, materials, width, height, pixelRatio, forcedColors,
      separate ? [mix.lockCount, mix.rollCount] : null]);
    const title = [names.get(preset), size + "px", modes[model.mode], "강도 " + model.strength + "%"].join(" · ");
    const detail = [width + "×" + height, pixelRatio + "배", "줄 높이 " + leading + "배",
      "개성 " + model.identity + "%", model.variants ? "전용 자모 사용" : "기존 자모",
      model.gaps ? "틈 보정" : "기본 틈", model.snap ? "화소 정렬" : "정렬 끔"];
    if (forcedColors) { detail.push("강제 색"); }
    if (materials) {
      detail.push("번호 " + materials.seed);
      const label = id => FontKkuMix.fonts.find(font => font.id === id)?.name || id;
      const { group } = FontKkuMix.presets.find(face => face.id === preset);
      if (group === "solo") { detail.push(label(materials.family)); }
      if (group === "draw") {
        const ids = preset === "genes" ? materials.parents : materials.palette;
        detail.push(ids.map(label).join("·"));
      }
    }
    return { key, title, detail: detail.join(" · "), separate };
  }

  function inspect(report) {
    check(report.format === "font-kku-reading-trial" && report.version === 1 &&
      typeof report.completed === "boolean" && Array.isArray(report.blocks));
    if (!report.completed) { return "stopped"; }
    check(count(report.row) && report.row >= 1 && report.row <= 6 && report.blocks.length === 3 &&
      ["equal", "candidate", "current"].includes(report.preference) &&
      Array.isArray(report.matches) && report.matches.length === 2);
    const group = groupOf(report);
    const spec = FontKkuReadingTest.protocol(report.row, report.settings.size, report.settings.preset);
    const rows = {}, widths = {};
    const fingerprint = [group.key, report.row, report.preference];
    let interrupted = false;
    for (const [index, block] of report.blocks.entries()) {
      const { condition, fatigue, refinds, items, set } = block;
      const plan = spec.blocks[index];
      check(condition === plan.condition && set === plan.set && block.id === report.settings.size + "-" + (set + 1) &&
        count(fatigue) && fatigue >= 1 && fatigue <= 5 && count(refinds) &&
        Array.isArray(items) && items.length === plan.items.length);
      if (condition === "candidate") {
        check(block.active === FontKkuReading.resolve(report.settings.size, report.settings.reading).active);
      }
      const row = { fatigue, refinds, errors: 0, skipped: 0, understood: 0, confusions: [] };
      fingerprint.push(condition, set, fatigue, refinds);
      for (const [i, item] of items.entries()) {
        const { task, answer, expected, correct, interruptions, readMs, answerMs } = item;
        const target = plan.items[i];
        check(task === target.task && item.index === i + 1 && expected === target.expected &&
          Array.isArray(item.options) && item.options.length === target.choices.length &&
          target.choices.every(value => item.options.includes(value)) &&
          (answer === null || target.choices.includes(answer)) && correct === (answer === expected) &&
          Number.isFinite(item.width) && item.width > 0 &&
          Array.isArray(interruptions) && count(readMs) && count(answerMs));
        // 기존 1판 파일에서도 쉬는 동안 바뀐 폭을 찾는다. 한 글자·안내문·문단은 따로 비교한다.
        if (interruptions.length || (widths[task] !== undefined && widths[task] !== item.width)) {
          interrupted = true;
        }
        widths[task] = item.width;
        fingerprint.push(readMs, answerMs, answer, expected);
        if (task === "glyph") {
          if (answer === null) { row.skipped++; }
          else if (!correct) { row.errors++; }
          if (!correct) { row.confusions.push(expected + " → " + (answer ?? "건너뜀")); }
        } else if (correct) { row.understood++; }
        if (task === "passage") {
          check(item.syllables === target.syllables);
          row.ms = Math.round(readMs * 100 / target.syllables);
        }
      }
      rows[condition] = row;
    }
    for (const [index, match] of report.matches.entries()) {
      const { condition, answer, expected, correct, reference, impression } = match;
      const target = spec.matches[index];
      check(condition === target.condition && reference === target.reference && expected === target.expected &&
        spec.impressions.includes(impression) && [0, 1, null].includes(answer) && correct === (answer === expected));
      rows[condition].match = correct;
      rows[condition].impression = impression;
      fingerprint.push(condition, expected, answer, impression);
    }
    if (interrupted) { return "interrupted"; }
    // 표시할 때만 반올림한다. 같은 화면 크기에서도 스크롤 막대 등에 따라 실제 폭은 다를 수 있다.
    const px = n => Number(n.toFixed(2)) + "px";
    group.detail += " · 문단 폭 " + px(widths.passage);
    if (widths.notice !== widths.passage) { group.detail += " · 안내문 폭 " + px(widths.notice); }
    if (widths.glyph !== widths.passage) { group.detail += " · 한 글자 폭 " + px(widths.glyph); }
    group.key = JSON.stringify([group.key, widths]);
    fingerprint.push(widths);
    return { group, rows, fingerprint: JSON.stringify(fingerprint), preference: report.preference, order: report.row };
  }

  function line(parent, tag, text, className) {
    const node = document.createElement(tag);
    node.textContent = text;
    if (className) { node.className = className; }
    parent.append(node);
    return node;
  }

  function show({ title, detail, separate, records }) {
    const section = line(output, "section", "", "reading-group");
    const total = records.length;
    line(section, "h3", title + " · 기록 " + total + "건");
    line(section, "p", detail, "note");
    const turns = Array.from({ length: 6 }, (_, i) => records.filter(r => r.order === i + 1).length);
    line(section, "p", "제시 순서 1~6번의 기록 수는 " + turns.join(" · ") + "건입니다." +
      (new Set(turns).size > 1 ? " 순서에 따라 읽은 글이 달라집니다. 적게 나온 차례를 먼저 보충하세요." : ""), "note");
    if (separate) {
      line(section, "p", "자모 고정이나 부분 뽑기의 구체적인 값이 기록에 없어 따로 표시합니다.", "note");
    }
    const views = line(section, "div", "", "records-grid");
    for (const [key, name] of Object.entries(conditions)) {
      const rows = records.map(r => r.rows[key]);
      const sum = prop => rows.reduce((n, row) => n + Number(row[prop]), 0);
      const times = rows.map(row => row.ms);
      const panel = line(views, "section", "");
      line(panel, "h4", name);
      line(panel, "strong", seconds(median(times)) + " / 100음절");
      line(panel, "p", "범위 " + seconds(Math.min(...times)) + " ~ " + seconds(Math.max(...times)), "note");
      line(panel, "p", "한 글자 " + (total * 3) + "회 중 오독 " + sum("errors") + "회, 건너뜀 " + sum("skipped") + "회");
      const misses = new Map();
      for (const { confusions } of rows) {
        for (const pair of confusions) { misses.set(pair, (misses.get(pair) || 0) + 1); }
      }
      if (misses.size) {
        const detail = line(panel, "details", "");
        line(detail, "summary", "헷갈린 글자 보기");
        for (const [pair, count] of [...misses].sort((a, b) => b[1] - a[1])) {
          line(detail, "p", pair + " · " + count + "회");
        }
      }
      line(panel, "p", "내용 정답 " + sum("understood") + " / " + (total * 2));
      line(panel, "p", "눈의 부담 " + median(rows.map(row => row.fatigue)) + " / 5 · 줄 다시 찾기 총 " + sum("refinds") + "회");
      if (key !== "native") {
        line(panel, "p", "제목 짝 일치 " + sum("match") + " / " + total +
          " · 첫인상 선호 " + records.filter(r => r.preference === key).length + "건");
        const impression = value => rows.filter(row => row.impression === value).length;
        line(panel, "p", "제목 특징이 남음 " + impression("느껴져요") + "건 · 사라짐 " +
          impression("사라졌어요") + "건 · 모름 " + impression("잘 모르겠어요") + "건");
      }
    }
    for (const other of ["current", "native"]) {
      const ms = median(records.map(r => r.rows.candidate.ms - r.rows[other].ms));
      const difference = ms && Math.abs(ms) < 5 ? "0.01초 미만" : (ms > 0 ? "+" : "") + seconds(ms);
      const worse = predicate => records.filter(({ rows }) => predicate(rows.candidate, rows[other])).length;
      line(section, "p", conditions[other] + " 대비 후보의 기록별 차이 중앙값은 100음절당 " + difference +
        "입니다. 오독·건너뜀이 늘어난 기록 " + worse((a, b) => a.errors + a.skipped > b.errors + b.skipped) +
        "건, 내용 정답이 줄어든 기록 " + worse((a, b) => a.understood < b.understood) +
        "건, 눈의 부담이 커진 기록 " + worse((a, b) => a.fatigue > b.fatigue) + "건입니다.");
    }
  }

  let turn = 0;
  function empty() {
    turn++;
    input.value = "";
    clear.disabled = true;
    status.textContent = "";
    output.replaceChildren();
  }
  clear.addEventListener("click", empty);
  document.getElementById("open-test").addEventListener("click", empty);
  input.addEventListener("change", async () => {
    const files = [...input.files];
    if (!files.length) { return; }
    empty();
    const token = turn;
    clear.disabled = false;
    status.textContent = "기록을 확인하고 있습니다.";
    const counts = { included: 0, stopped: 0, interrupted: 0, duplicates: 0, invalid: 0 };
    const groups = new Map(), seen = new Set();
    for (const file of files) {
      try {
        check(file.size <= 256 * 1024);
        const result = inspect(JSON.parse(await file.text()));
        if (token !== turn) { return; }
        if (typeof result === "string") { counts[result]++; continue; }
        if (seen.has(result.fingerprint)) { counts.duplicates++; continue; }
        seen.add(result.fingerprint);
        const { group, rows, preference, order } = result;
        const key = group.separate ? Symbol() : group.key;
        if (!groups.has(key)) { groups.set(key, { ...group, records: [] }); }
        groups.get(key).records.push({ rows, preference, order });
        counts.included++;
      } catch (_) { counts.invalid++; }
      if (token !== turn) { return; }
    }
    if (token !== turn) { return; }
    status.textContent = "선택 " + files.length + "건 중 집계 " + counts.included +
      "건 · 중단 " + counts.stopped + "건 · 화면 전환 등 방해 " + counts.interrupted +
      "건 · 같은 기록 " + counts.duplicates + "건 · 잘못된 형식 또는 256KB 초과 " + counts.invalid + "건";
    if (groups.size) {
      line(output, "p", "시간과 눈의 부담은 중앙값입니다. 음수는 후보를 더 빨리 읽었다는 뜻입니다. 같은 사람이 여러 번 참여했을 수 있습니다. 실제 서체와 브라우저를 확인하고 속도와 오독을 함께 비교하세요.", "note");
      groups.forEach(show);
    }
  });
})();
