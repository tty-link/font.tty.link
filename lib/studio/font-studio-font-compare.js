/* 글꼴 목록에서만 여는 비교 창. 편집 문서·저장 공간에 연결하지 않고 같은 문구로 두 칸만 그린다. */
(function () {
  "use strict";
  var Studio = window.FontStudio;
  var make = window.FontStudioUtil.element;
  var dialog = document.querySelector("[data-compare-dialog]");
  function one(key) { return dialog.querySelector("[data-compare-" + key + "]"); }
  function both(key) { return Array.from(dialog.querySelectorAll("[data-compare-" + key + "]")); }
  var words = one("text"), phrase = one("phrase"), size = one("size");
  var writing = one("writing"), mono = one("mono"), blind = one("blind"), upright = one("upright");
  var hangul = one("hangul"), context = one("context");
  var current = one("current"), recommend = one("recommend"), width = one("width");
  var probe = one("probe"), suggest = one("suggest"), locate = both("locate"), typed;
  var stage = one("stage"), status = one("status"), retry = one("retry");
  var jump = one("jump"), header = dialog.querySelector("header"), offset = 0, summary = "";
  var fonts = both("font"), gaps = both("gap"), labels = both("label"), uses = both("use"), lanes = both("lane");
  var options, timer, turn = 0;
  var limit = 240;
  var korean = "밝은 봄 · ", koreanLength = Array.from(window.FontStudioUtil.previewSegments(korean)).length;
  var contrast = window.matchMedia("(forced-colors: active)");

  // 한 글꼴에 여러 짝이 있으면 첫 쌍으로 시작한다. 직접 고른 두 글꼴은 순서와 무관하게 안내한다.
  var pairs = [
    ["auto", "sebul", "고 과 곽", "가로 모음 아래의 빈자리와 받침의 높이를 보세요."],
    ["jikgyeol", "auto", "가 고 과 각 곽", "‘가’와 ‘각’의 ㄱ 끝이 비스듬히 뻗는지 보세요."],
    ["bracket", "prompt", "파도 모임", "ㅍ의 기둥과 ㅇ 안의 빗금을 보세요."],
    ["sigil", "bracket", "우리 모임", "ㅇ 안의 골뱅이와 위아래로 벌어진 틈을 보세요."],
    ["danmalgi", "nyang", "가까운 오락실", "ㄱ이 꺾이는 곳과 ㅇ 위쪽의 귀를 보세요."],
    ["kongkong", "nyang", "아기 고양이", "ㅇ 위의 두 귀와 아래쪽 하트 끝을 보세요."],
    ["sprite-system", "dunggeun", "라면 한 그릇", "획 끝과 ㄹ이 꺾이는 곳을 보세요."],
    ["dojang", "chalk", "참 잘했어요", "한 색으로 바꿔 도장과 분필의 빈 자국을 보세요."],
    ["bareun", "munjang", "봄을 감싸는 햇살", "‘봄’의 ㅂ과 ‘감’의 ㄱ 끝에 작은 부리가 있는지 보세요."],
    ["golmok", "madang", "구름꽃시장", "64px에서 ‘가로 · 같은 폭’을 골라 320px에 몇 줄이 되는지 보세요."],
    ["gothic", "bareun", "금요일 오후 3시 A동 앞", "20px에서 ‘후’의 ㅜ 길이와 ‘3시’의 획 굵기를 보세요."],
    ["sprite-example", "sprite-system", "의 값 흙", "겹모음과 겹받침의 짜임을 보세요."],
    ["malang", "sebul", "로 교 세", "기울어진 첫소리와 모음 사이를 보세요."],
    ["pixel", "origi", "문을 열어 봄", "네모난 계단과 비스듬히 자른 틈을 보세요."],
    ["crayon", "chalk", "봄 소풍", "한 색으로 바꿔 획 가장자리의 결을 보세요."],
    ["jasu", "noseondo", "다음 역은 봄", "선 끝의 점과 짧은 실땀을 보세요."],
    ["pilgi", "dunggeun", "오늘의 편지", "세로획의 기울기와 둥근 끝을 보세요."],
    ["butgeul", "chaekgalpi", "낮은 목소리", "붓을 뗀 자국과 가로획의 작은 부리를 보세요."],
    ["cheoma", "neoul", "여름의 소리", "가로획의 양 끝과 가운데가 휘는 방향을 보세요."],
    ["pungseon", "dunggeun", "방울방울", "획 끝과 이음새의 굵기를 보세요."],
    ["ascii", "sigil", "우리 코드", "112px에서 ㅇ을 그린 달러 기호와 골뱅이를 보세요."],
    ["hoero", "danmalgi", "새벽 한 시", "‘새’의 ㅅ 끝에 작은 네모가 있는지 보세요."],
    ["saesun", "puding", "우유 한 모금", "가지 끝의 잎과 아래로 맺힌 방울을 보세요."],
    ["dujul", "neoul", "여름의 소리", "두 선 사이의 홈과 한 획 안의 물결을 보세요."],
    ["munjang", "chaekgalpi", "밝은 봄날에 읽은 책", "24px에서 가로획 굵기와 끝 장식을 보세요."],
    ["golmok", "gothic", "심야 극장", "ㅇ의 세로 길이와 한 줄의 너비를 보세요."],
    ["nyang", "neoul", "구름과 옥빛 물결", "ㅇ 위의 귀와 가로획의 물결을 보세요."],
    ["bracket", "nyang", "가까운 카페", "ㄱ과 ㅋ의 꺾임과 획 끝을 보세요."],
    ["prompt", "kongkong", "아빠의 파도", "ㅇ의 빗금과 하트 아래쪽을 보세요."],
    ["danmalgi", "kongkong", "아가의 봄", "ㅇ 아래쪽과 ㄱ의 모서리를 보세요."],
    ["sprite-system", "dojang", "구름꽃 도장", "한 색으로 바꿔 획 중간에 남은 빈 자국을 보세요."]
  ];

  function partners(first) {
    var list = [], base = options.base(first);
    var change = mono.checked ? "‘한 색으로’를 끄고 " : "한 색을 켰다 꺼서 ";
    var locked = contrast.matches ? "고대비에서는 꾸밈을 걷어낸 바탕 글꼴을 봅니다."
      : !options.hasColors ? "꾸밈을 보려면 연결을 확인하고 글꼴 목록을 다시 여세요." : "";
    var paint = locked || change + "바탕 글꼴과 꾸밈의 차이를 보세요.";
    var shared = "바탕 글꼴이 같습니다. " + (locked || change + "꾸밈을 비교하세요.");
    function add(id, text, tip) {
      if (id && id !== first && options.ids.includes(id)) { list.push({ id: id, text: text, tip: tip }); }
    }
    // 꾸러미는 바탕을 먼저 보여 준다. 같은 바탕의 다른 꾸러미도 한 쌍씩 살펴볼 수 있다.
    if (base) { add(base, "밤의 빛", paint); }
    for (var pair of pairs) {
      if (pair[0] === first) { add(pair[1], pair[2], pair[3]); }
      if (pair[1] === first) { add(pair[0], pair[2], pair[3]); }
    }
    options.ids.forEach(function (id) {
      if (options.base(id) === (base || first)) { add(id, "밤의 빛", base ? shared : paint); }
    });
    return list;
  }

  function guide() {
    var first = fonts[0].value, second = fonts[1].value;
    var show = !blind.checked && (first !== second || one("vertical").hidden);
    var list = show ? partners(first) : [];
    var index = list.findIndex(function (item) { return item.id === second; });
    var match = list[index];
    var next = list[index + 1] || (index > 0 && list[0]);
    one("guide").hidden = !list.length;
    probe.hidden = !match;
    probe.value = match ? match.text : "";
    probe.textContent = match ? "‘" + match.text + "’ 보기" : "";
    suggest.hidden = !next;
    suggest.value = next ? next.id : "";
    var name = next ? options.name(next.id) : "";
    suggest.textContent = !next ? "" : match ? "다음 짝 · " + name : "B에 " + name + " 놓기";
    suggest.setAttribute("aria-label", next && match ? suggest.textContent + " · B만 바꾸기" : suggest.textContent);
    var tip = match ? match.tip : next ? "A와 견주기 좋은 글꼴입니다." : "";
    if (contrast.matches || mono.checked) { tip = tip.replace(/^한 색으로 바꿔 /, ""); }
    one("tip").textContent = tip;
  }

  function describe() {
    var sizes = [];
    fonts.forEach(function (font, index) {
      var item = options.details(font.value);
      var base = options.base(font.value);
      var letter = index ? "B" : "A";
      labels[index].textContent = blind.checked ? letter : letter + " · " + options.name(font.value);
      locate[index].setAttribute("aria-label", blind.checked ? "" : letter + " 찾기 · " + options.name(font.value));
      font.disabled = blind.checked;
      if (blind.checked) { font.removeAttribute("title"); } else { font.title = font.value; }
      // 서로 다른 자간도 어느 쪽인지 알려 주는 단서다. 이름을 가린 동안 값은 유지하고 조작부만 거둔다.
      gaps[index].closest("label").hidden = blind.checked;
      uses[index].textContent = blind.checked ? "" : [base && options.name(base) + " 바탕", item.use,
        item.sampleSize && "권장 " + item.sampleSize + "px"].filter(Boolean).join(" · ");
      if (item.sampleSize) { sizes.push(item.sampleSize); }
    });
    var px = sizes.length ? Math.max.apply(null, sizes) : 0;
    recommend.hidden = !px || blind.checked;
    recommend.value = px;
    recommend.textContent = recommend.hidden ? "" : "권장 " + px;
    recommend.title = "두 글꼴에 표시된 권장 크기 중 큰 값";
    recommend.setAttribute("aria-label", recommend.hidden ? "" : recommend.textContent + "px");
    mono.closest("label").hidden = contrast.matches;
    one("lookup").hidden = blind.checked;
    one("picks").hidden = blind.checked;
    one("sign").hidden = blind.checked || !options.ids.includes("golmok");
    guide();
  }

  function paint(index, text, vertical, wrap) {
    var lane = lanes[index], id = fonts[index].value;
    var sample = lane.firstElementChild;
    if (!sample || sample.dataset.compareSample !== id || sample.dataset.drawn === "failed") {
      sample = make("div", "font-compare-sample");
      sample.dataset.compareSample = id;
      lane.replaceChildren(sample);
    }
    // 목록 값은 표시만 소수 두 자리로 줄인다. 그림의 세부 표현이 바뀌는 경계에서도 같은 크기를 쓴다.
    var px = !current.hidden && size.value === current.value ? options.size : size.valueAsNumber;
    sample.style.setProperty("--studio-sample-size", px + "px");
    sample.style.writingMode = wrap ? "horizontal-tb" : writing.value;
    sample.style.textOrientation = vertical && upright.checked ? "upright" : "mixed";
    var ready = options.paint(sample, text, { id: id, mono: mono.checked });
    var host = sample.shadowRoot.querySelector("font-kku");
    if (host) {
      host.style.setProperty("--fy-glyph-gap", vertical ? gaps[index].value : "");
      host.style.inlineSize = host.style.maxInlineSize = wrap ? "100%" : "";
    }
    return ready.then(function () {
      return sample.isConnected && sample.dataset.drawn === "true";
    });
  }

  // 글자 수로 추측하면 폭이 다른 한글과 영문을 섞을 때 줄바꿈이 맞지 않는다.
  // 화면 속 글자 칸이 놓인 줄만 센다. 획 끝과 그림자는 칸 밖에도 그려질 수 있다.
  function lines(lane, index) {
    var host = lane.firstElementChild.shadowRoot.querySelector("font-kku");
    var box = host.getBoundingClientRect();
    var starts = [], offset = 0, over = false;
    host.querySelectorAll("[part=line]").forEach(function (line) {
      // 맨 앞뒤의 공백은 단독으로 한 줄을 차지할 수 있다. 높이 1px인 공백 칸은 같은 줄의 글자와 위끝이 다르다.
      var cells = line.querySelectorAll("[part=glyph], [part=space]:first-child, [part=space]:last-child");
      var bottom = -Infinity;
      if (!cells.length) { starts.push(offset); } // 원문의 빈 줄
      cells.forEach(function (cell, i) {
        var rect = cell.getBoundingClientRect();
        if (rect.top >= bottom - 0.05) { starts.push(offset + i); }
        bottom = Math.max(bottom, rect.bottom);
        if (rect.left < box.left - 0.1 || rect.right > box.right + 0.1) { over = true; }
      });
      offset += cells.length + 1;
    });
    return { starts: starts, note: (index ? "B " : "A ") + starts.length + "줄" + (over ? " (폭 넘침)" : "") };
  }

  function breaks() {
    var a = lines(lanes[0], 0), b = lines(lanes[1], 1);
    var change = a.starts.length === b.starts.length && a.starts.findIndex(function (i, n) { return i !== b.starts[n]; });
    return " · 폭 " + width.valueAsNumber + "px · " + a.note + " · " + b.note +
      (change > 0 ? " · " + (change === 1 ? "첫" : change + "번째") + " 줄 끝이 달라요." : "");
  }

  function atSamples() { return dialog.scrollTop > 0 && dialog.scrollTop >= offset - 1; }

  function describeJump() {
    var back = atSamples();
    var label = back ? "문구 보기" : "견본 보기";
    if (jump.textContent !== label) {
      jump.textContent = label;
      jump.setAttribute("aria-controls", back ? words.id : stage.id);
    }
  }

  // 가로로 돌리거나 창 크기를 바꾸면 견본 안팎의 스크롤 범위가 달라진다.
  function updateView() {
    if (!dialog.open) { return; }
    if (summary) {
      var scroll = stage.scrollWidth > stage.clientWidth || stage.scrollHeight > stage.clientHeight;
      var message = summary + (scroll ? " · 밀거나 방향키로 함께 봅니다." : "");
      if (status.textContent !== message) { status.textContent = message; }
    }
    // 두 견본을 우선 보이고, 자리가 남으면 크기와 줄 수도 함께 보인다.
    var spare = Math.max(0, dialog.clientHeight - header.offsetHeight - stage.offsetHeight);
    offset = stage.hidden ? 0 : Math.min(dialog.scrollHeight - dialog.clientHeight,
      stage.offsetTop - header.offsetHeight - Math.min(spare, stage.offsetTop - status.offsetTop));
    jump.hidden = offset < 2;
    describeJump();
  }

  function draw() {
    if (!dialog.open) { return; }
    clearTimeout(timer);
    var ticket = ++turn;
    summary = "";
    var wrap = writing.value === "wrap";
    var vertical = !wrap && writing.value !== "horizontal-tb";
    width.closest("label").hidden = !wrap;
    one("vertical").hidden = !vertical;
    stage.dataset.writing = writing.value;
    describe();
    // 한글 예문까지 합쳐 한도 안에서 본다. 입력 칸과 직접 입력한 내용은 그대로 보존한다.
    var snippet = options.snippet(words.value, hangul.checked ? limit - koreanLength : limit);
    var line = (hangul.checked ? korean : "") + snippet.text;
    words.rows = line.split("\n", 4).length || 1;
    var clipped = snippet.clipped || (phrase.value === "original" && options.clipped);
    one("limit").textContent = clipped ? (hangul.checked ? "한글 예문을 포함해 " : "") +
      "앞 " + limit + "자만 표시합니다. 작업실 원문은 그대로입니다." : "";
    retry.hidden = true;
    var error = !line.trim() ? "비교할 문구를 적어 주세요." :
      !size.value || !size.validity.valid ? "글자 크기는 8~192px로 적어 주세요." :
      wrap && (!width.value || !width.validity.valid) ? "폭은 80~1920px 사이 정수로 적어 주세요." : "";
    if (error) {
      one("coverage").textContent = "";
      context.hidden = !hangul.checked;
      stage.hidden = true;
      stage.setAttribute("aria-busy", "false");
      status.textContent = error;
      updateView();
      return;
    }
    stage.style.setProperty("--studio-line-width", wrap ? width.valueAsNumber + "px" : "");
    stage.hidden = false;
    stage.setAttribute("aria-busy", "true");
    status.textContent = "견본을 준비하는 중…";
    Promise.all(lanes.map(function (_, i) {
      return paint(i, line, vertical, wrap).catch(function () { return false; });
    })).then(function (results) {
      if (ticket !== turn) { return; }
      stage.setAttribute("aria-busy", "false");
      var failed = [];
      results.forEach(function (ok, index) {
        if (!ok) {
          failed.push(index ? "B" : "A");
          lanes[index].replaceChildren();
        }
      });
      retry.hidden = !failed.length;
      // 외국 문자와 숫자만 있을 때 서로 다른 글꼴도 기기의 같은 글자로 보일 수 있다.
      var deviceOnly = !failed.length && lanes.every(function (lane) {
        return !lane.firstElementChild.shadowRoot.querySelector('[part~="jamo"], [data-fy-standalone], [data-sprite-jamo]');
      });
      // 한글 자소판을 받지 못해도 다시 기기 글자만 볼 수 있어야 한다.
      context.hidden = !deviceOnly && !hangul.checked;
      one("coverage").textContent = context.hidden ? "" : "입력한 문구는 기기 글자로 보입니다.";
      var ink = contrast.matches ? "고대비 한 색" : !options.hasColors
        ? "바탕 자료를 받지 못해 한 색으로 비교합니다." : mono.checked ? "한 색" : "원래 칠";
      var measures = wrap && !failed.length ? breaks() : "";
      if (failed.length) { status.textContent = failed.join("·") + " 견본을 받지 못했습니다. 연결을 확인해 주세요."; }
      else { summary = size.value + "px · " + ink + measures; }
      updateView();
    });
  }

  // 새 문구의 판정을 기다리는 중에 이전 문구의 한글 예문을 켜지 못하게 한다.
  function resetContext() {
    hangul.checked = false;
    context.hidden = true;
    one("coverage").textContent = "";
  }

  function schedule(event) {
    turn += 1;
    clearTimeout(timer);
    if (!event.isComposing) { timer = setTimeout(draw, 120); }
  }

  function swap() {
    [fonts, gaps].forEach(function (items) {
      var value = items[0].value;
      items[0].value = items[1].value;
      items[1].value = value;
    });
  }

  function open(config) {
    options = config;
    var first = options.ids.includes(options.first) ? options.first : options.ids[0];
    var start = partners(first)[0];
    var other = start ? start.id : options.ids.find(function (id) { return id !== first; });
    fonts.forEach(function (select, i) {
      select.replaceChildren();
      options.ids.forEach(function (id) {
        select.add(new Option(options.name(id), id));
      });
      select.value = i ? other : first;
      gaps[i].value = "";
    });
    mono.disabled = !options.hasColors;
    mono.checked = mono.disabled || options.mono;
    resetContext();
    blind.checked = upright.checked = false;
    writing.value = "horizontal-tb";
    width.value = width.defaultValue;
    typed = null;
    phrase.options[0].textContent = "직접 입력";
    // 전체 문장은 작업실에 둔다. 비교 칸에는 한도 안의 앞부분만 넘긴다.
    var head = options.snippet(options.original, limit);
    options.clipped = head.clipped;
    if (options.clipped) { options.original = head.text; }
    words.value = options.useOriginal ? options.original : options.sample;
    phrase.value = options.useOriginal ? "original" : "sample";
    current.hidden = !(options.size >= Number(size.min) && options.size <= Number(size.max));
    current.value = current.hidden ? 0 : Math.round(options.size * 100) / 100;
    current.textContent = "목록 " + current.value;
    current.setAttribute("aria-label", current.textContent + "px");
    size.value = current.hidden ? 48 : current.value;
    dialog.showModal();
    dialog.scrollTop = 0;
    stage.scrollTop = stage.scrollLeft = 0;
    draw();
  }

  function clear() {
    if (dialog.open) { return; }
    clearTimeout(timer);
    turn += 1;
    lanes.forEach(function (lane) { lane.replaceChildren(); });
    words.value = summary = "";
    typed = options = null;
  }

  // 바깥 작업실의 방향키·크기 단축키·되돌리기가 편집 문서에 닿지 않게 한다.
  dialog.addEventListener("keydown", function (event) { event.stopPropagation(); });
  // WebKit에서는 초점을 둔 견본도 방향키로 밀리지 않을 수 있다. 끝에서는 창의 기본 이동을 막지 않는다.
  stage.addEventListener("keydown", function (event) {
    if (event.target !== stage || event.defaultPrevented || event.isComposing ||
        event.ctrlKey || event.altKey || event.metaKey || event.shiftKey) { return; }
    var x = stage.scrollLeft, y = stage.scrollTop;
    switch (event.key) {
      case "ArrowLeft": stage.scrollLeft -= 40; break;
      case "ArrowRight": stage.scrollLeft += 40; break;
      case "ArrowUp": stage.scrollTop -= 40; break;
      case "ArrowDown": stage.scrollTop += 40; break;
      default: return;
    }
    if (x !== stage.scrollLeft || y !== stage.scrollTop) { event.preventDefault(); }
  });
  dialog.addEventListener("close", clear);
  dialog.addEventListener("scroll", describeJump);
  // Shift+Tab으로 위로 갈 때 브라우저는 고정 제목 뒤에 있는 단추도 보이는 것으로 센다.
  dialog.addEventListener("focusin", function (event) {
    var target = event.target;
    if (header.contains(target) || !target.matches(":focus-visible")) { return; }
    var box = target.getBoundingClientRect();
    var top = header.getBoundingClientRect().bottom + 5;
    var bottom = dialog.getBoundingClientRect().bottom - 6;
    if (box.top < top) { dialog.scrollTop += box.top - top; }
    else if (box.bottom > bottom) { dialog.scrollTop += box.bottom - bottom; }
  });
  jump.addEventListener("click", function () {
    var back = atSamples();
    (back ? words : stage).focus({ preventScroll: true });
    dialog.scrollTop = back ? 0 : offset;
    describeJump();
  });
  if (window.ResizeObserver) {
    var observer = new ResizeObserver(function () { if (dialog.open) { requestAnimationFrame(updateView); } });
    [dialog, stage, words].forEach(function (item) { observer.observe(item); });
  } else { window.addEventListener("resize", updateView); }
  contrast.addEventListener("change", function () {
    if (!dialog.open) { return; }
    if (contrast.matches && document.activeElement === mono) { blind.focus(); }
    draw();
  });
  one("close").addEventListener("click", function () { dialog.close(); });
  gaps.forEach(function (select) {
    ["", "-0.13em", "0em", "0.1em", "0.2em"].forEach(function (value) { select.add(new Option(value || "기본", value)); });
  });
  fonts.concat(gaps, [mono, writing, upright, hangul]).forEach(function (item) { item.addEventListener("change", draw); });
  words.addEventListener("input", function (event) {
    resetContext();
    typed = words.value;
    phrase.options[0].textContent = "직접 입력한 글";
    phrase.value = "";
    schedule(event);
  });
  words.addEventListener("compositionend", schedule);
  size.addEventListener("input", schedule);
  width.addEventListener("input", schedule);
  phrase.addEventListener("change", function () {
    resetContext();
    if (!phrase.value) {
      if (typed !== null) { words.value = typed; }
      words.focus();
    } else {
      words.value = phrase.value === "sample" ? options.sample : phrase.value === "original" ? options.original : phrase.value;
    }
    draw();
  });
  probe.addEventListener("click", function () {
    resetContext();
    words.value = probe.value;
    phrase.value = "example";
    draw();
  });
  suggest.addEventListener("click", function () {
    // 문구는 예문 단추를 누를 때만 바꾼다. 직접 고른 B는 다음 짝을 요청한 때에만 교체한다.
    var cycling = !probe.hidden;
    fonts[1].value = suggest.value;
    draw();
    if (!cycling || suggest.hidden) { probe.focus(); }
  });
  [current, recommend].forEach(function (button) {
    button.addEventListener("click", function () { size.value = button.value; draw(); });
  });
  one("swap").addEventListener("click", function () { swap(); draw(); });
  blind.addEventListener("change", function () {
    if (blind.checked) {
      mono.checked = true;
      if (Math.random() < 0.5) { swap(); }
    }
    draw();
  });
  one("sign").addEventListener("click", function () {
    resetContext();
    fonts[0].value = fonts[1].value = "golmok";
    gaps[0].value = "";
    gaps[1].value = "0em";
    writing.value = "vertical-rl";
    words.value = "봄밤달빛책방 08";
    phrase.value = "example";
    size.value = "64";
    draw();
    stage.scrollIntoView({ block: "nearest" });
  });
  locate.forEach(function (button, i) {
    button.addEventListener("click", function () {
      var id = fonts[i].value, find = options.locate;
      dialog.close();
      find(id);
    });
  });
  retry.addEventListener("click", draw);
  Studio.fontCompare = { open: open };
})();
