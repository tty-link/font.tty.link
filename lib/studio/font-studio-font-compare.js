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
  var current = one("current"), recommend = one("recommend");
  var stage = one("stage"), status = one("status"), retry = one("retry");
  var fonts = both("font"), gaps = both("gap"), labels = both("label"), uses = both("use"), lanes = both("lane");
  var options, timer, turn = 0;
  var images = new WeakMap();
  var limit = 240;

  // 같은 짜임, 같은 뼈대, ㅇ·ㅍ의 표지, 너비를 비교하기 좋은 시작 쌍. 목록에 없으면 첫 다른 글꼴을 쓴다.
  var pairs = [
    ["auto", "sebul"], ["jikgyeol", "auto"], ["bracket", "prompt"], ["sigil", "bracket"],
    ["danmalgi", "nyang"], ["kongkong", "nyang"], ["sprite-system", "dunggeun"],
    ["dojang", "chalk"], ["bareun", "munjang"], ["golmok", "madang"]
  ];

  function partner(id) {
    var pair = pairs.find(function (ids) { return ids.includes(id) && ids.every(function (key) { return options.ids.includes(key); }); });
    var base = options.base(id);
    if (base && options.ids.includes(base)) { return base; }
    return (pair || options.ids).find(function (key) { return key !== id; });
  }

  function describe() {
    var sizes = [];
    fonts.forEach(function (font, index) {
      var item = options.details(font.value);
      var base = options.base(font.value);
      var letter = index ? "B" : "A";
      labels[index].textContent = blind.checked ? letter : letter + " · " + options.name(font.value);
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
    recommend.textContent = recommend.hidden ? "" : "권장 " + px + "px";
    recommend.title = "두 글꼴에 표시된 권장 크기 중 큰 값";
    one("picks").hidden = blind.checked;
    one("sign").hidden = blind.checked || !options.ids.includes("golmok");
  }

  // 글꼴 CSS만 받아도 fontInfo.loaded는 참이다. 끊어진 자소판을 빈 견본으로 내지 않는다.
  function checkImage(host) {
    if (!host || !window.FontKku.fontInfo(host).loaded) { return Promise.resolve(false); }
    var image = getComputedStyle(host).getPropertyValue("--fy-sprite-url").trim();
    var url = /^url\(["']?(.*?)["']?\)$/.exec(image);
    if (!url) { return Promise.resolve(host.dataset.fyMaterial !== "sprite"); }
    return new Promise(function (resolve) {
      var probe = new Image();
      probe.onload = function () { resolve(true); };
      probe.onerror = function () { resolve(false); };
      probe.src = url[1];
    });
  }

  function paint(index, text, vertical) {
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
    sample.style.writingMode = writing.value;
    sample.style.textOrientation = vertical && upright.checked ? "upright" : "mixed";
    var ready = options.paint(sample, text, { id: id, mono: mono.checked });
    var host = sample.shadowRoot.querySelector("font-kku");
    if (host) { host.style.setProperty("--fy-glyph-gap", vertical ? gaps[index].value : ""); }
    return ready.then(function () {
      if (!sample.isConnected || sample.dataset.drawn !== "true") { return false; }
      if (!images.has(sample)) { images.set(sample, checkImage(host)); }
      return images.get(sample);
    });
  }

  function draw() {
    if (!dialog.open) { return; }
    clearTimeout(timer);
    var ticket = ++turn;
    var vertical = writing.value !== "horizontal-tb";
    one("vertical").hidden = !vertical;
    stage.dataset.writing = writing.value;
    describe();
    var text = options.letters(words.value, limit + 1);
    var line = text.slice(0, limit).join("");
    one("limit").textContent = text.length > limit ? "앞 " + limit + "자만 표시합니다. 작업실 원문은 그대로입니다." : "";
    retry.hidden = true;
    if (!size.value || !size.validity.valid || !line.trim()) {
      stage.hidden = true;
      stage.setAttribute("aria-busy", "false");
      status.textContent = !line.trim() ? "비교할 문구를 적어 주세요." : "글자 크기는 8~192px로 적어 주세요.";
      return;
    }
    stage.hidden = false;
    stage.setAttribute("aria-busy", "true");
    status.textContent = "견본을 준비하는 중…";
    Promise.all(lanes.map(function (_, i) {
      return paint(i, line, vertical).catch(function () { return false; });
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
      var scroll = stage.scrollWidth > stage.clientWidth || stage.scrollHeight > stage.clientHeight;
      var ink = !options.hasColors ? "바탕 자료를 받지 못해 한 색으로 비교합니다." : mono.checked ? "한 색" : "원래 칠";
      status.textContent = failed.length ? failed.join("·") + " 견본을 받지 못했습니다. 연결을 확인해 주세요." :
        size.value + "px · " + ink + (scroll ? " · 밀거나 방향키로 함께 봅니다." : "");
    });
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
    var other = partner(first);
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
    blind.checked = upright.checked = false;
    writing.value = "horizontal-tb";
    words.value = options.useOriginal ? options.original : options.sample;
    phrase.value = words.value === options.original ? "original" : "sample";
    current.hidden = !(options.size >= Number(size.min) && options.size <= Number(size.max));
    current.value = current.hidden ? 0 : Math.round(options.size * 100) / 100;
    current.textContent = "목록 " + current.value + "px";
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
    words.value = "";
    options = null;
  }

  // 바깥 작업실의 방향키·크기 단축키·되돌리기가 편집 문서에 닿지 않게 한다.
  dialog.addEventListener("keydown", function (event) { event.stopPropagation(); });
  dialog.addEventListener("close", clear);
  one("close").addEventListener("click", function () { dialog.close(); });
  gaps.forEach(function (select) {
    ["", "-0.13em", "0em", "0.1em", "0.2em"].forEach(function (value) { select.add(new Option(value || "기본", value)); });
  });
  fonts.concat(gaps, [mono, writing, upright]).forEach(function (item) { item.addEventListener("change", draw); });
  words.addEventListener("input", function (event) { phrase.value = ""; schedule(event); });
  words.addEventListener("compositionend", schedule);
  size.addEventListener("input", schedule);
  phrase.addEventListener("change", function () {
    if (!phrase.value) { words.focus(); return; }
    words.value = phrase.value === "sample" ? options.sample : phrase.value === "original" ? options.original : phrase.value;
    draw();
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
    fonts[0].value = fonts[1].value = "golmok";
    gaps[0].value = "";
    gaps[1].value = "0em";
    writing.value = "vertical-rl";
    words.value = "봄밤달빛책방 08";
    phrase.value = "";
    size.value = "64";
    draw();
    stage.scrollIntoView({ block: "nearest" });
  });
  retry.addEventListener("click", draw);
  Studio.fontCompare = { open: open };
})();
