/* 가독성 검수실. 조합실 파일은 건드리지 않고 원문 하나를 세 조건으로 그린다. */
(function () {
  "use strict";
  const $ = id => document.getElementById(id);
  const mix = window.FontKkuMix;
  const renderer = window.FontKkuMixRenderer;
  const core = window.FontKkuReadingCore;
  const model = window.FontKkuReading;
  const handoff = window.FontKkuReadingHandoff;
  const files = window.FontKkuMixFiles;
  // 검수 사이트의 미리보기는 스크립트만 허용한다. 주소의 출처가 비어 있는
  // 로컬 파일과 구별해 오프라인 묶음의 새 탭·내려받기를 유지한다.
  const restricted = globalThis.origin === "null" && /^https?:$/.test(location.protocol);
  if (!window.FontKku || !mix || !renderer || !core || !model || !handoff || !window.FontKkuReadingTest) {
    $("failure").textContent = "검수실의 표시 도구를 모두 읽지 못했습니다. 파일을 확인하고 다시 열어 주세요.";
    $("failure").hidden = false;
    return;
  }
  const narrow = matchMedia("(max-width: 980px)");
  const query = new URLSearchParams(location.search);
  new URLSearchParams(location.hash.slice(1)).forEach((value, key) => query.set(key, value));
  const examples = [
    ["안내문", "봄밤의 작은 빵집은 여덟 시에 문을 닫아요.\n따뜻한 우유 한 잔과 국화빵을 골랐어요."],
    ["가격과 숫자", "고정 가격은 2,500원입니다. 꼭꼭 씹어 드세요."],
    ["띄어쓰기", "꽃잎과 꽃 잎, 꼭꼭과 꼭 꼭\n가가가 나나나, 봄밤의 작은 빵집"],
    ["닮은 글자", "따 타 땅 탕 빠 파 쌍 상 로 르\n국 극 눈 는 굴 꿈 품 꼬 광 원\n봄 밤 말 밟 고정 블로그"],
    ["겹받침과 겹모음", "값 읽 흙 밟 닭 앉 밖 쌓\n꽉 광 궤 꿰 훤 권 닳 넓 읊"],
    ["기호와 분해형 한글", "3월 8일(토) A동 2층 · B-12 🥐\n한글  한글\t봄밤  봄밤"],
    ["세 문단", [
      "아침 일찍 빵집 앞을 지나는데 고소한 냄새가 났다. 문은 아직 닫혀 있었지만 안쪽에서는 접시를 쌓는 소리가 들렸다. 나는 벤치에 앉아 가게 앞에 떨어진 꽃잎을 셌다. 열두 장까지 세고 나니 기다리던 친구가 건너편에서 손을 흔들었다.",
      "우리는 둥근 빵을 하나씩 고르고 가장 넓은 창가에 자리를 잡았다. 먼 바다 위로 흰 배가 천천히 움직였다. 친구는 지도를 펼쳐 어제 걸었던 길을 짚었다. 좁은 골목과 작은 정원을 지날 때마다 잊었던 풍경이 떠올랐다.",
      "가방을 챙겨 길을 나설 무렵에는 낮은 구름이 걷히고 있었다. 우리는 오래된 나무 다리를 건넜다. 다리 끝에는 검은 글씨로 쓴 안내판이 서 있었다. 나는 그 아래 적힌 짧은 문장을 두 번 읽고 수첩에 옮겨 적었다."
    ].join("\n\n")],
    // 검사표와 순서를 맞춘다. 단어에서 뽑은 글자 뒤에는 짜임만 확인하는 음절도 있다.
    ["겹모음과 끝소리 · 37칸", "원웠쥡 권쉼퀸 훤웬쉽휜 윗웍훑흙 몫굵혼홀\n낮맞갖낯 맛값않읽 곩쏧꼾뷳 쑋뇷혻흸 랒쌪빶", "words"],
    ["겹받침 두 낱자 · 80칸", [
      "훑흙굵읽값닭몫앉잃않많삶없읊밟싫넓얇짧맑젊핥옳넋삯",
      "갃갅갆갉갊갋갌갍갎갏값", "곣곥곦곩곪곫곬곭곮곯곲", "굯굱굲굵굶굷굸굹굺굻굾",
      "귻귽귾긁긂긃긄긅긆긇긊", "궋궍궎궑궒궓궔궕궖궗궚"
    ].join("\n"), "finals"]
  ];
  const conditions = { native: "기기 기본", current: "원래 모양", candidate: "보정 후보" };
  const groups = { core: "기본 글꼴", solo: "한 서체로", rule: "규칙으로", draw: "무작위로" };
  const modes = { auto: "자동", text: "본문", display: "제목" };
  const faceList = [
    { id: "fixed", group: "core", name: "기본 세벌식" },
    { id: "gothic", group: "core", name: "네모 고딕" },
    ...mix.presets
  ];
  const faces = new Map(faceList.map(face => [face.id, face]));
  const fontNames = new Map(mix.fonts.map(font => [font.id, font.name]));
  const sampleLabels = ["가", "나", "다"];
  const glyphSelector = '[part="glyph"][data-hangul=true]';
  const view = {};
  let order = Object.keys(conditions);
  let selected = "candidate";
  let blind = false;
  let size = 16;
  let seed = 27;
  let mode = "auto";
  let ticket = 0;
  let delay;
  let measureFrame;
  let preview;
  let carried = null;
  let carriedText = null;
  let carriedName;
  let readingFile = false;
  let letters = [];
  let currentLetter = 0;

  function node(tag, content, className) {
    const el = document.createElement(tag);
    if (className) { el.className = className; }
    if (content != null) { el.textContent = content; }
    return el;
  }

  function pressed(el, on) { el.setAttribute("aria-pressed", String(on)); }

  function settings() {
    const face = faces.get($("preset").value);
    const reading = model.normalize({
      mode, strength: $("strength").valueAsNumber, identity: $("identity").valueAsNumber,
      variants: $("variants").checked, gaps: $("gaps").checked, snap: $("snap").checked
    });
    return {
      face, size, leading: Number($("leading").value), reading,
      mix: face.group === "core" ? null :
        mix.normalize({ ...carried, edition: 2, preset: face.id, seed, family: $("family").value })
    };
  }

  // textarea의 줄바꿈은 LF다. 고치지 않고 돌려보내는 CRLF 원문은 그대로 보존한다.
  function originalText() { return carriedText ?? $("source").value; }

  function copyProblem(cfg) {
    const text = originalText();
    if (readingFile) { return "편집 원본을 읽고 있습니다."; }
    if (!cfg.mix) { return "자모 조합실의 글꼴을 고르세요."; }
    if (!Number.isInteger(cfg.size)) { return "글자 크기를 정수로 맞추세요."; }
    if (!text.trim()) { return "빈칸 외에 글자를 한 자 이상 넣으세요."; }
    if (text.length > 240) {
      return "원문이 " + text.length + "칸입니다. 240칸까지 옮길 수 있습니다. 분해한 한글이나 이모지는 여러 칸을 씁니다(UTF-16).";
    }
    return "";
  }

  function draft(cfg) {
    return copyProblem(cfg) ? null : { text: originalText(), settings: cfg.mix, size: cfg.size, reading: cfg.reading };
  }

  function send(cfg) {
    if (restricted || !window.BroadcastChannel || $("mix-link").origin !== location.origin) { return null; }
    return draft(cfg);
  }

  function updateFields() {
    const cfg = settings();
    const { face, reading } = cfg;
    const reason = copyProblem(cfg);
    $("save-mix").disabled = !!reason;
    $("save-mix").textContent = restricted ? "3판 편집 사본 보기" : "3판 편집 사본 받기";
    $("mix-limit").textContent = reason || "조합실의 ‘내 조합’에서 다시 엽니다. 검수용 칸과 줄 높이는 제외합니다.";
    $("mix-code").hidden = true;
    $("mix-code").value = "";
    $("file-status").textContent = readingFile ? reason : "";
    for (const el of document.querySelectorAll("[data-size]")) { pressed(el, Number(el.dataset.size) === size); }
    for (const el of document.querySelectorAll("[data-mode]")) { pressed(el, el.dataset.mode === mode); }
    for (const key of ["strength", "identity"]) { $(key + "-value").textContent = reading[key] + "%"; }
    $("family-field").hidden = face.group !== "solo";
    $("seed-field").hidden = face.group !== "draw";
    const material = face.group === "solo" ? fontNames.get(cfg.mix.family) + " 요청 · " :
      face.group === "draw" ? "조합 번호 " + seed + " · " : "";
    $("material").textContent = material + (face.description || "원소 획으로 그립니다.") +
      (cfg.mix ? " 기기에서 실제로 선택한 서체와 굵기는 다를 수 있습니다." : "");
    const link = $("mix-link");
    link.hidden = readingFile;
    const path = link.getAttribute("href").split("#")[0];
    const params = new URLSearchParams({ preset: face.id, size, mode });
    link.setAttribute("href", path + (cfg.mix ? "#" + params : ""));
    if (restricted) {
      link.textContent = "조합실 예문 열기 (현재 탭)";
      $("source-note").textContent = "조합실로 이동하면 이 글은 사라집니다. 원문을 먼저 복사해 두세요. 시험 기록에도 원문은 담지 않습니다.";
      return;
    }
    const canSend = !!send(cfg);
    link.textContent = canSend ? "조합실에 이 글 열기 (새 탭)" : "조합실 예문 열기 (새 탭)";
    $("source-note").textContent = (canSend ?
      "‘조합실에 이 글 열기’를 누르면 새 탭에 원문과 설정을 한 번 전달합니다." :
      "지금은 조합실의 기본 예문으로 이동합니다. " + (reason || "원문을 옮기려면 편집 사본을 사용하세요.")) +
      " 입력한 원문은 주소와 시험 기록에 담지 않습니다.";
  }

  async function ready(cfg, retry = false) {
    if (cfg.mix) { await renderer.ready({ retry }); }
  }

  // 임시 디자인의 참조를 되돌린 뒤 바탕을 버린다. 원문은 처음에만 넣고
  // 런타임이 만든 [part=sr-source]나 글자 순서를 따로 바꾸지 않는다.
  function clear(container) {
    if (container.classList.contains("fkk-mix")) {
      renderer.clear(container);
    } else {
      for (const host of container.querySelectorAll("font-kku")) { core.clear(host); }
      container.replaceChildren();
    }
  }

  function draw(container, text, kind, cfg) {
    clear(container);
    container.style.setProperty("--size", cfg.size + "px");
    container.style.setProperty("--leading", cfg.leading);
    if (kind === "native" || !text) {
      container.textContent = text;
      return {};
    }
    const reading = kind === "candidate" ? cfg.reading : null;
    if (cfg.mix) {
      const plan = renderer.render(container, text, cfg.mix, { size: cfg.size, reading });
      const status = renderer.readingStatus(cfg.size, reading, cfg.mix.edition);
      return { ...status, plan };
    }
    const host = document.createElement("font-kku");
    if (cfg.face.id !== "fixed") { host.setAttribute("font", cfg.face.id); }
    host.setAttribute("size", cfg.size + "px");
    host.setAttribute("wrap-unit", "glyph");
    host.textContent = text;
    container.append(host);
    window.FontKku.upgradeAll(container);
    return reading ? core.apply(host, reading) : {};
  }

  function makeViews() {
    for (const key of order) {
      const box = node("article", "", "view");
      box.dataset.view = key;
      const title = node("h3");
      const canvas = node("div", "", "canvas");
      const paper = node("div", "", "text");
      const caption = node("p", "", "caption");
      const tab = node("button");
      tab.addEventListener("click", () => { selected = key; showView(); });
      canvas.append(paper);
      box.append(title, canvas, caption);
      view[key] = { box, title, paper, caption, tab };
    }
    labelViews();
  }

  function showView() {
    const sourceOnly = $("views").hasAttribute("data-source-only");
    $("tabs").hidden = sourceOnly;
    for (const [key, item] of Object.entries(view)) {
      const hidden = sourceOnly ? key !== "native" : narrow.matches && selected !== key;
      item.box.hidden = sourceOnly && hidden;
      pressed(item.tab, selected === key);
      item.box.inert = hidden;
      item.box.setAttribute("aria-hidden", String(hidden));
    }
  }

  function labelViews() {
    for (const [i, key] of order.entries()) {
      const { box, title, caption, tab } = view[key];
      const label = blind ? "보기 " + sampleLabels[i] : conditions[key];
      title.replaceChildren(node("span", "0" + (i + 1), "identifier"), label);
      tab.textContent = label;
      box.setAttribute("aria-label", label);
      caption.hidden = blind;
      $("tabs").append(tab);
      $("views").append(box);
    }
    showView();
  }

  function mask() {
    blind = !blind;
    if (blind) {
      for (let i = order.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [order[i], order[j]] = [order[j], order[i]];
      }
      selected = order[0];
      $("inspection").open = false;
    }
    $("lab").toggleAttribute("data-blind", blind);
    $("links").hidden = blind;
    $("blind-info").hidden = !blind;
    $("blind-info").textContent = size + "px · 순서를 섞었습니다. 이름을 열어도 순서는 유지됩니다.";
    $("blind").textContent = blind ? "이름 열기" : "이름 가리기";
    pressed($("blind"), blind);
    labelViews();
    inspect();
  }

  function reportSize() {
    if (!preview || $("lab").hidden) { return; }
    const { text, cfg } = preview;
    const width = view.native.paper.getBoundingClientRect().width;
    $("metrics").textContent = cfg.size + "px · 폭 " + Math.round(width * 100) / 100 + "px · 줄 높이 " + cfg.leading + "배";
    for (const item of Object.values(view)) {
      const height = item.paper.getBoundingClientRect().height;
      const leading = parseFloat(getComputedStyle(item.paper).lineHeight);
      const lines = Math.round(height / leading);
      const overflow = item.paper.scrollWidth > item.paper.clientWidth + 1;
      item.caption.textContent = !text ? "" : lines + "줄" + (overflow ? " · 오른쪽 바깥까지 확인" : "");
    }
    if ($("inspection").open && letters.length) {
      reportBreaks();
      if ($("geometry").open) { reportBounds(); }
    }
  }

  function measure() {
    cancelAnimationFrame(measureFrame);
    measureFrame = requestAnimationFrame(reportSize);
  }

  function schedule(slow, retry = false) {
    const stamp = ++ticket;
    clearTimeout(delay);
    if ($("lab").hidden) { return; }
    $("views").setAttribute("aria-busy", "true");
    $("check-rules").disabled = true;
    $("rule-result").textContent = "";
    $("open-test").disabled = false;
    $("failure").hidden = true;
    const count = Array.from($("source").value.normalize("NFC")).length;
    const units = originalText().length;
    $("count").textContent = count + "자" + (count !== units || units > 240 ? " · 원문 " + units + " / 240칸" : "");
    updateFields();
    // 긴 글을 붙여 넣거나 입력기를 쓰는 동안에는 마지막 입력을 그린다.
    delay = setTimeout(async () => {
      const cfg = settings();
      const text = $("source").value;
      let prepared = false;
      try {
        await ready(cfg, retry);
        prepared = true;
        if (stamp !== ticket) { return; }
        if ($("views").hasAttribute("data-source-only")) {
          $("views").removeAttribute("data-source-only");
          showView();
        }
        $("views").style.setProperty("--x", $("shift-x").value + "px");
        $("views").style.setProperty("--y", $("shift-y").value + "px");
        const changed = preview?.text !== text;
        const original = JSON.stringify([cfg.face.id, cfg.size, cfg.mix]);
        const retryRules = preview?.conflict;
        const redraw = changed || retryRules || original !== preview.original;
        const optical = JSON.stringify(cfg.reading);
        if (changed) { draw(view.native.paper, text, "native", cfg); }
        if (redraw) { draw(view.current.paper, text, "current", cfg); }
        for (const { paper } of Object.values(view)) {
          paper.style.setProperty("--size", cfg.size + "px");
          paper.style.setProperty("--leading", cfg.leading);
        }
        // 첫 그리기와 글·서체가 바뀌는 경우에만 원형도 갱신한다.
        // 원소 획의 보정은 현재 그려진 글자에 다시 적용할 수 있다.
        let candidate;
        if (!redraw && text && !cfg.mix) {
          candidate = core.apply(view.candidate.paper.querySelector("font-kku"), cfg.reading);
        } else if (redraw || optical !== preview.optical) {
          candidate = draw(view.candidate.paper, text, "candidate", cfg);
        } else { candidate = preview.candidate; }
        preview = { text, cfg, candidate, original, optical };
        $("empty").hidden = !!text;
        $("scope").textContent = cfg.size + "px · " + modes[mode] + " · " +
          (text ? candidate.reason || "원래 모양" : "글을 입력해 주세요.") +
          (cfg.size < 14 ? " · 12~13px는 짧은 문구로 먼저 확인하세요." : "");
        if (changed) { rebuildLetters(); }
        $("check-rules").disabled = !candidate.active;
        if (retryRules && candidate.active) { checkRules(); }
        inspect();
      } catch (error) {
        if (stamp !== ticket) { return; }
        for (const { paper, caption } of Object.values(view)) { clear(paper); caption.textContent = ""; }
        // 실패한 조합을 기기 글꼴로 오인하지 않도록 원문 한 칸만 표시한다.
        $("views").setAttribute("data-source-only", "");
        draw(view.native.paper, text, "native", cfg);
        $("empty").hidden = !!text;
        showView();
        preview = null;
        letters = [];
        $("inspection").hidden = true;
        $("scope").textContent = "";
        $("metrics").textContent = "";
        $("failure").textContent = error.message + " 기기 기본 글꼴로 원문만 표시합니다.";
        $("open-test").disabled = true;
        if (cfg.mix && !prepared) {
          const again = node("button", "서체 다시 불러오기");
          again.type = "button";
          again.onclick = () => schedule(false, true);
          $("failure").append(" ", again);
        }
        $("failure").hidden = false;
      } finally {
        if (stamp === ticket) { $("views").setAttribute("aria-busy", "false"); }
      }
    }, slow ? 120 : 0);
  }

  // 검사 요청이 없으면 보정 규칙과 우선순위를 따로 읽지 않는다.
  function checkRules() {
    if (!preview?.candidate.active) { return; }
    const { cfg } = preview;
    const paper = view.candidate.paper;
    const result = $("rule-result");
    const sheet = cfg.mix ? "reading-mix.css" : "reading-core.css";
    let audit;
    try {
      audit = window.FontKkuReadingRules.check(paper, sheet);
    } catch (error) {
      result.textContent = error.name === "SecurityError" ?
        "이 브라우저에서는 파일의 규칙을 읽을 수 없습니다. 검수실 묶음이나 같은 사이트에서 여세요." :
        "검사를 마치지 못했습니다. " + error.message;
      return;
    }
    if (!audit.conflicts.length) {
      result.textContent = sheet + "에서 이 문장에 적용된 규칙 " + audit.count + "개를 확인했습니다. 같은 우선순위의 충돌은 없습니다.";
      return;
    }
    // 순서에 따라 달라지는 후보로 읽기 기록이나 편집 사본을 만들지 않는다.
    if (cfg.mix) { renderer.previewReading(paper, cfg.size, null); }
    else { core.clear(paper.querySelector("font-kku")); }
    preview.conflict = true;
    preview.candidate.active = false;
    $("scope").textContent = "보정 규칙이 충돌해 후보 칸을 원래 모양으로 되돌렸습니다.";
    result.textContent = [sheet, ...audit.conflicts.map(c => {
      const where = c.positions.map(i => letters[i] && (i + 1) + "번째 " + letters[i].ch).filter(Boolean);
      return [c.property, where.join(", "), c.selectors.join(" ↔ ")].filter(Boolean).join(" · ");
    })].join("\n");
    $("open-test").disabled = $("check-rules").disabled = $("save-mix").disabled = true;
    $("mix-link").hidden = true;
    $("mix-code").hidden = true;
    $("mix-limit").textContent = "적용할 규칙을 확인할 때까지 사본 만들기를 잠시 멈춥니다.";
    measure();
  }

  // 읽는 동안은 원래 공백과 진행 폭을 그대로 둔다. 자모를 찾는 동안만 같은 칸에 맞춘다.
  function alignNative(on) {
    if (!preview) { return; }
    const native = view.native.paper;
    if (!on) {
      if (native.children.length) { native.textContent = preview.text; }
      return;
    }
    if (native.children.length) { return; }
    const pieces = document.createDocumentFragment();
    function plain(raw) {
      for (const part of raw.split(/([ \t\u00a0])/)) {
        if (!part) { continue; }
        pieces.append(/^[ \t\u00a0]$/.test(part) ? node("span", part, "native-space") : part);
      }
    }
    let start = 0;
    for (const letter of letters) {
      plain(preview.text.slice(start, letter.index));
      pieces.append(node("span", letter.raw, "native-cell"));
      start = letter.index + letter.raw.length;
    }
    plain(preview.text.slice(start));
    native.replaceChildren(pieces);
  }

  function rebuildLetters() {
    const { text } = preview;
    const segments = typeof Intl.Segmenter === "function" ?
      new Intl.Segmenter("ko").segment(text) :
      Array.from(text.matchAll(/./gs), m => ({ segment: m[0], index: m.index }));
    letters = [];
    for (const { segment, index } of segments) {
      const ch = segment.normalize("NFC");
      if (/^[가-힣]/.test(ch)) { letters.push({ raw: segment, ch, index }); }
    }
    currentLetter = Math.min(currentLetter, Math.max(0, letters.length - 1));
    $("inspection").hidden = !letters.length;
    $("position").replaceChildren(...letters.map((letter, i) => new Option((i + 1) + " · " + letter.ch, i)));
    $("position").value = currentLetter;
  }

  function describeLetter(letter) {
    // 혼합 조합은 전체 문장의 배정을 읽는다. 한 글자를 따로 다시 뽑으면 순번이 달라진다.
    const { candidate, cfg } = preview;
    const plan = candidate.plan || mix.plan(letter.ch);
    const glyph = plan.glyphs.filter(item => item.parts.length)[candidate.plan ? currentLetter : 0];
    const names = { initial: "첫소리", medial: "모음", final: "받침" };
    $("roles").replaceChildren();
    if (!glyph) { return; }
    for (const part of glyph.parts) {
      const el = node("span", names[part.role]);
      el.dataset.role = part.role;
      const source = part.pair ? part.pair.map(id => fontNames.get(id)).join(" · ") : fontNames.get(part.source);
      el.append(node("b", part.jamo), cfg.mix ? source : "원소 획");
      $("roles").append(el);
    }
    const clues = {
      fixed: "쌍자음의 두 낱자 안쪽과 사이가 열리는지, 받침이 윗글자와 이어져 보이는지 살펴보세요.",
      gothic: "‘국’과 ‘극’에서 모음 아래 짧은 획과 받침 사이를 살펴보세요.",
      whisper: "기울어진 손글씨 받침이 모음과 닿거나 다음 글자로 보이는지 살펴보세요.",
      horizon: "첫소리와 모음 사이가 열리면서 가로로 넓은 띠가 남는지 살펴보세요."
    };
    const selected = view.candidate.paper.querySelector("[data-inspected]");
    const left = selected?.querySelector('[data-fy-role="jong-left"]')?.dataset.spriteJamo;
    const right = selected?.querySelector('[data-fy-role="jong-right"]')?.dataset.spriteJamo;
    const clue = left && right ?
      "왼쪽 " + left + " · 오른쪽 " + right + " 사이의 빈틈과 각 낱자의 짧은 획을 확인하세요." :
      clues[cfg.face.id] || cfg.face.description;
    $("clue").textContent = clue +
      " 칸 맞추기와 자모별 색은 이 패널을 닫으면 해제됩니다.";
  }

  function inspect() {
    const open = !blind && $("inspection").open && letters.length > 0;
    const cells = open && $("cells").checked;
    $("views").classList.toggle("cells", cells);
    $("views").classList.toggle("colors", open && $("colors").checked);
    $("roles").classList.toggle("colors", open && $("colors").checked);
    alignNative(cells);
    if (preview?.cfg.mix && preview.cfg.reading.snap && preview.text && !preview.conflict) {
      renderer.previewReading(view.candidate.paper, preview.cfg.size, preview.cfg.reading);
    }
    for (const el of $("views").querySelectorAll("[data-inspected]")) { el.removeAttribute("data-inspected"); }
    $("chosen").textContent = open ? "한글 " + (currentLetter + 1) + " / " + letters.length : "";
    if (open) {
      $("position").value = currentLetter;
      $("previous").disabled = currentLetter === 0;
      $("next").disabled = currentLetter + 1 === letters.length;
      for (const item of Object.values(view)) {
        item.paper.querySelectorAll(glyphSelector + ", .native-cell")[currentLetter]?.setAttribute("data-inspected", "");
      }
      describeLetter(letters[currentLetter]);
    }
    measure();
  }

  // 실제 칸의 줄 위치를 한 번에 읽는다. 원문이 이어진 두 한글 사이에서
  // 줄이 바뀐 위치만 고른다. 칸은 잉크 경계가 아니므로 잘림으로 단정하지 않는다.
  function reportBreaks() {
    const records = [];
    for (const key of order) {
      const { paper } = view[key];
      const glyphs = paper.querySelectorAll(glyphSelector + ", .native-cell");
      const range = document.createRange();
      const plain = key === "native" && !glyphs.length;
      const breaks = [];
      let last;
      for (const [i, letter] of letters.entries()) {
        let rect;
        if (plain) {
          range.setStart(paper.firstChild, letter.index);
          range.setEnd(paper.firstChild, letter.index + letter.raw.length);
          rect = range.getBoundingClientRect();
        } else {
          rect = glyphs[i]?.getBoundingClientRect();
        }
        if (last && rect && rect.top - last.top > preview.cfg.size / 2 &&
            letters[i - 1].index + letters[i - 1].raw.length === letter.index) {
          breaks.push(i + "번째 " + letters[i - 1].ch + "│" + letter.ch);
        }
        last = rect;
      }
      const suffix = breaks.length > 4 ? " 외 " + (breaks.length - 4) + "곳" : "";
      const record = node("p");
      record.append(node("strong", conditions[key] + "  "),
        breaks.length ? breaks.slice(0, 4).join(" · ") + suffix : "한글 사이 줄바꿈 없음");
      records.push(record);
    }
    $("breaks").replaceChildren(...records);
  }

  // 자르기 전의 상자를 비교한다. 전체 폭의 차이와 칸 안의 이동을 분리해야
  // 다른 열에 놓인 같은 글자의 수치를 나란히 볼 수 있다.
  function reportBounds() {
    const cells = ["current", "candidate"].map(kind => view[kind].paper.querySelector("[data-inspected]"));
    $("bounds").replaceChildren();
    if (cells.some(cell => !cell)) {
      $("bounds-note").textContent = "두 보기에서 같은 음절을 확인할 수 없습니다.";
      return;
    }
    const unit = n => (Math.round(n * 100) / 100).toFixed(2);
    const pair = (x, y) => unit(x) + ", " + unit(y);
    const rows = [["글자 칸", null], ["첫소리", "choseong"], ["모음", "jungseong"], ["받침", "jongseong"]];
    $("bounds-note").textContent = "화면 화소 비율 " + devicePixelRatio + " · 단위는 CSS px입니다. 첫 줄은 가로와 세로 위치, 둘째 줄은 폭과 높이입니다. 글자 칸은 문서, 자모는 글자 칸의 왼쪽 위가 기준입니다.";
    for (const [title, role] of rows) {
      const row = node("tr");
      const head = node("th", title);
      head.scope = "row";
      row.append(head);
      for (const cell of cells) {
        const td = node("td");
        const box = cell.getBoundingClientRect();
        if (role) {
          const parts = [...cell.querySelectorAll('[part~="' + role + '"]')];
          const strokes = parts.flatMap(part => [...part.querySelectorAll('[part="element"]')]);
          const rects = (strokes.length ? strokes : parts).map(part => part.getBoundingClientRect());
          if (rects.length) {
            const x = Math.min(...rects.map(rect => rect.left));
            const y = Math.min(...rects.map(rect => rect.top));
            const w = Math.max(...rects.map(rect => rect.right)) - x;
            const h = Math.max(...rects.map(rect => rect.bottom)) - y;
            td.append(pair(x - box.left, y - box.top), node("br"), unit(w) + " × " + unit(h));
          } else { td.textContent = "없음"; }
        } else {
          td.append(pair(box.left + scrollX, box.top + scrollY), node("br"), unit(box.width) + " × " + unit(box.height));
        }
        row.append(td);
      }
      $("bounds").append(row);
    }
  }

  function chooseExample() {
    $("copy-status").textContent = "";
    if ($("examples").value === "custom") { $("source").focus(); return; }
    carriedText = null;
    $("source").value = examples[Number($("examples").value)][1];
    currentLetter = 0;
    schedule();
  }

  function setSize(value) {
    size = value;
    $("size").value = size;
    schedule();
  }

  // 기기 기본은 완성된 원문을 쓴다. 비교를 위해 글자마다 원소로 쪼개지 않고
  // 눌렀을 때만 원문의 글자 경계와 화면 위치를 대조한다.
  function letterAt(event) {
    const glyph = event.target.closest(glyphSelector + ", .native-cell");
    if (glyph) {
      const paper = glyph.closest(".text");
      return [...paper.querySelectorAll(glyphSelector + ", .native-cell")].indexOf(glyph);
    }
    const paper = view.native.paper;
    if (event.target !== paper || !paper.firstChild || paper.children.length) { return -1; }
    const x = event.clientX, y = event.clientY;
    const caret = document.caretPositionFromPoint?.(x, y) || document.caretRangeFromPoint?.(x, y);
    const offset = caret?.offset ?? caret?.startOffset;
    const range = document.createRange();
    return letters.findIndex(({ raw, index }) => {
      if (offset < index || offset > index + raw.length) { return false; }
      range.setStart(paper.firstChild, index);
      range.setEnd(paper.firstChild, index + raw.length);
      const box = range.getBoundingClientRect();
      return x >= box.left && x <= box.right && y >= box.top && y <= box.bottom;
    });
  }

  function controlEvents() {
    for (const button of document.querySelectorAll("[data-size]")) {
      button.addEventListener("click", () => setSize(Number(button.dataset.size)));
    }
    for (const button of document.querySelectorAll("[data-mode]")) {
      button.addEventListener("click", () => { mode = button.dataset.mode; schedule(); });
    }
    for (const [key, value] of [["size", () => size], ["seed", () => seed]]) {
      const el = $(key);
      el.addEventListener("input", () => {
        const valid = !!el.value && el.validity.valid;
        el.setAttribute("aria-invalid", String(!valid));
        $("invalid-setting").textContent = valid ? "" : key === "size" ?
          "표시 크기는 12~120px 안에서 입력하세요." : "조합 번호는 1~9999 사이의 정수로 입력하세요.";
        if (!valid) { return; }
        if (key === "size") { size = el.valueAsNumber; }
        else {
          seed = el.valueAsNumber;
          if (carried) { carried = { ...carried, rolls: {} }; }
        }
        schedule(true);
      });
      el.addEventListener("blur", () => {
        el.value = value();
        el.removeAttribute("aria-invalid");
        $("invalid-setting").textContent = "";
      });
    }
    $("preset").addEventListener("input", () => {
      carried = null;
      carriedName = undefined;
      $("handoff-note").textContent = "";
      schedule();
    });
    for (const key of ["strength", "identity", "variants", "gaps", "snap", "family", "shift-x", "shift-y", "leading"]) {
      $(key).addEventListener("input", () => schedule($(key).type === "range"));
    }
    $("reset").addEventListener("click", () => {
      carried = null;
      carriedName = undefined;
      $("handoff-note").textContent = "";
      mode = "auto";
      for (const key of ["strength", "identity"]) { $(key).value = model.defaults[key]; }
      for (const key of ["variants", "gaps", "snap"]) { $(key).checked = model.defaults[key]; }
      $("shift-x").value = $("shift-y").value = "0";
      $("leading").value = "1.8";
      $("family").value = "base";
      $("seed").value = seed = 27;
      schedule();
    });
    $("examples").addEventListener("change", chooseExample);
    $("source").addEventListener("input", event => {
      carriedText = null;
      $("examples").value = "custom";
      $("copy-status").textContent = "";
      schedule(event.isComposing || $("source").value.length > 120);
    });
    $("source").addEventListener("compositionend", () => schedule($("source").value.length > 120));
    $("copy").addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(originalText());
        $("copy-status").textContent = "원문을 복사했습니다.";
      } catch {
        $("source").select();
        $("copy-status").textContent = "원문을 선택했습니다. 기기의 복사 기능을 사용해 주세요.";
      }
    });
    $("blind").addEventListener("click", mask);
    $("paper").addEventListener("click", () => pressed($("paper"), $("views").classList.toggle("dark")));
    $("inspection").addEventListener("toggle", inspect);
    $("geometry").addEventListener("toggle", measure);
    $("check-rules").addEventListener("click", checkRules);
    $("position").addEventListener("change", () => { currentLetter = Number($("position").value); inspect(); });
    $("previous").addEventListener("click", () => { currentLetter--; inspect(); });
    $("next").addEventListener("click", () => { currentLetter++; inspect(); });
    for (const key of ["cells", "colors"]) { $(key).addEventListener("change", inspect); }
    $("views").addEventListener("click", event => {
      if (blind || !getSelection().isCollapsed) { return; }
      const index = letterAt(event);
      if (!letters[index]) { return; }
      currentLetter = index;
      $("inspection").open = true;
      inspect();
    });
    narrow.addEventListener("change", showView);
    window.addEventListener("resize", measure);
  }

  function receive(value) {
    carried = value.settings;
    carriedText = value.text;
    carriedName = value.name;
    $("preset").value = carried.preset;
    $("family").value = carried.family;
    $("seed").value = seed = carried.seed;
    $("size").value = size = value.size;
    mode = value.reading.mode;
    for (const key of ["strength", "identity"]) { $(key).value = value.reading[key]; }
    for (const key of ["variants", "gaps", "snap"]) { $(key).checked = value.reading[key]; }
    $("source").value = value.text;
    $("copy-status").textContent = "";
    currentLetter = 0;
    $("examples").value = "custom";
    $("handoff-note").textContent = "조합실의 원문과 설정을 가져왔습니다. 글꼴을 바꾸거나 조정을 초기화하면 전달받은 배정은 해제됩니다.";
  }

  function wireFiles() {
    if (!files) { $("transfer").hidden = true; return; }
    let request = 0;
    $("mix-file").addEventListener("change", async event => {
      const file = event.target.files[0];
      if (!file) { return; }
      event.target.value = "";
      const id = ++request, stamp = ticket;
      readingFile = true;
      updateFields();
      function keepCurrent(reason) {
        if (id !== request) { return; }
        // 실패한 파일의 이름이나 설정을 붙여서 이전 문서를 내려받지 않는다.
        readingFile = false;
        updateFields();
        const cfg = settings();
        $("save-mix").disabled = !draft(cfg) || !!preview?.conflict;
        $("mix-link").hidden = !!preview?.conflict;
        $("save-mix").textContent = restricted ? "화면에 남은 문서의 사본 보기" : "화면에 남은 문서의 사본 받기";
        $("file-status").textContent = "‘" + file.name + "’을 열지 않았습니다. " + reason +
          " 화면에는 기존 문서가 남아 있습니다. 사본에는 ‘" + (carriedName || cfg.face.name) + "’의 현재 문장과 설정이 들어갑니다.";
      }
      try {
        if (file.size > 256 * 1024) { throw new Error("256KB 이하의 편집 원본을 고르세요."); }
        const value = files.parse(await file.text());
        if (value.settings.edition !== 2) { throw new Error("1판은 조합실에서 원래 모양으로 열 수 있습니다."); }
        if (value.reading && !model.available(value.reading)) {
          throw new Error("이 보정표는 검수실에 없습니다. 조합실에서 원래 모양과 설정을 확인하세요.");
        }
        if (id !== request) { return; }
        if (stamp !== ticket || blind) { keepCurrent("읽는 동안 화면이 바뀌었습니다."); return; }
        const classic = !value.reading;
        receive({ ...value, reading: value.reading || model.defaults });
        readingFile = false;
        schedule();
        $("file-status").textContent = classic ? "2판 배정에 자동 보정을 켜서 비교합니다. 원본은 그대로입니다." :
          "3판 원문과 배정을 가져왔습니다.";
      } catch (error) {
        keepCurrent(error.message);
      }
    });
    $("save-mix").addEventListener("click", () => {
      const cfg = settings();
      const data = draft(cfg);
      if (!data) { return; }
      const text = files.serialize({ name: carriedName ?? cfg.face.name, ...data });
      if (!restricted) {
        const link = document.createElement("a");
        link.href = URL.createObjectURL(new Blob([text], { type: "application/json" }));
        link.download = "font-kku-" + cfg.face.id + "-" + data.size + "px.json";
        link.click();
        setTimeout(() => URL.revokeObjectURL(link.href), 30000);
        return;
      }
      const code = $("mix-code");
      code.value = text;
      code.hidden = false;
      code.select();
      $("file-status").textContent = "선택한 내용을 복사해 조합실의 ‘내 조합’에서 붙여 넣으세요.";
    });
  }

  function applyAddress(params) {
    const preset = params.get("preset");
    if (faces.has(preset) && $("preset").value !== preset) {
      carried = null;
      carriedName = undefined;
      $("handoff-note").textContent = "";
      $("preset").value = preset;
    }
    if (Object.hasOwn(modes, params.get("mode"))) { mode = params.get("mode"); }
    const n = Number(params.get("size"));
    if (n >= 12 && n <= 120) { $("size").value = size = n; }
  }

  async function init() {
    for (const [id, label] of Object.entries(groups)) {
      const group = node("optgroup");
      group.label = label;
      for (const face of faceList.filter(item => item.group === id)) { group.append(new Option(face.name, face.id)); }
      $("preset").append(group);
    }
    for (const font of mix.fonts) { $("family").add(new Option(font.name, font.id)); }
    for (const key of ["shift-x", "shift-y"]) {
      for (const n of [0, .25, .5, .75]) { $(key).add(new Option(n + "px", n)); }
    }
    examples.forEach(([name], index) => $("examples").add(new Option(name, index)));
    $("examples").add(new Option("직접 입력", "custom"));
    applyAddress(query);
    // 시트에서 처음 열 때 정해진 예문과 한글 차례만 받는다.
    // 주소 변경과 탭 사이의 전달은 편집 중인 글을 이 예문으로 바꾸지 않는다.
    const sample = query.has("handoff") || query.has("test") ? null : query.get("sample");
    const index = Math.max(0, examples.findIndex(([, , id]) => id === sample));
    $("examples").value = index;
    const text = examples[index][1];
    $("source").value = text;
    if (index) {
      const face = faces.get($("preset").value);
      const family = query.get("family"), number = query.get("seed");
      if (face.group === "solo" && fontNames.has(family)) { $("family").value = family; }
      if (face.group === "draw" && /^[1-9]\d{0,3}$/.test(number)) { $("seed").value = seed = Number(number); }
    }
    const spot = query.get("spot");
    if (index && /^\d{1,2}$/.test(spot) && Number(spot) < text.replace(/\s/g, "").length) {
      currentLetter = Number(spot);
      $("inspection").open = true;
    }
    makeViews();
    controlEvents();
    wireFiles();
    const trial = window.FontKkuReadingTest({
      conditions, faces, ready, draw, clear, node, restricted,
      close() {
        $("lab").hidden = false;
        $("links").hidden = false;
        $("open-test").focus();
        schedule();
      }
    });
    function start(round) {
      ++ticket;
      clearTimeout(delay);
      $("links").hidden = $("lab").hidden = $("failure").hidden = true;
      for (const { paper } of Object.values(view)) { clear(paper); }
      preview = null;
      letters = [];
      trial.open(settings(), round);
    }
    $("open-test").addEventListener("click", () => start());
    if (restricted) {
      $("restricted-note").hidden = false;
      $("mix-link").target = "_self";
    } else {
      handoff.link($("mix-link"), () => send(settings()));
    }
    window.addEventListener("hashchange", () => {
      if ($("lab").hidden || blind) { return; }
      const next = new URLSearchParams(location.hash.slice(1));
      if (!["preset", "size", "mode", "test"].some(key => next.has(key))) { return; }
      applyAddress(next);
      if (next.has("test") && next.get("test") !== "0") { start(next.get("round")); }
      else { schedule(); }
    });
    if (query.has("test") && query.get("test") !== "0") { start(query.get("round")); return; }
    $("lab").hidden = false;
    const stamp = ticket;
    const original = $("source").value;
    if (query.has("handoff")) {
      updateFields();
      $("handoff-note").textContent = "조합실의 원문을 기다리고 있습니다.";
    }
    const value = restricted ? null : await handoff.receive();
    if (stamp !== ticket || original !== $("source").value) {
      $("handoff-note").textContent = "먼저 바꾼 글과 설정을 유지했습니다.";
      return;
    }
    if (value) { receive(value); }
    else if (query.has("handoff")) {
      $("handoff-note").textContent = "원문을 받지 못해 예문으로 열었습니다. ‘조합 파일로 이어서 작업하기’에서 편집 원본을 여세요.";
      $("transfer").open = true;
    }
    schedule();
  }

  init().catch(error => {
    $("failure").textContent = "검수실을 열지 못했습니다. " + error.message;
    $("failure").hidden = false;
  });
})();
