/* 글꼴 페이지의 시험대 씨앗과 "내 글꼴 만들기" — 시험대 변주 도구, 글꼴 뽑기, 만들기 카드.
 *
 * 변주: 바탕 요소에 seed와 jamo-seeds를 주면 런타임이 자모 노드마다 --fy-jamo-seed(0–1)를 걸고,
 * 씨앗에 반응하는 글꼴(fonts[].seed)은 그 값으로 자모마다 기울기·위치를 흔든다. 끔 / 매번 새로
 * (seed="auto", 그릴 때마다 새 씨앗) / 씨앗 고정(같은 씨앗 = 같은 모양) 셋이다. 씨앗에 반응하지
 * 않는 글꼴은 속성을 줘도 모양이 그대로라 그 사실을 행 표시(씨앗 반응)와 시험대 안내 한 줄로 밝힌다
 * (다른 글꼴은 조합기의 변주로 흔든다). 코드 복사(attrs)는 씨앗에 반응하는 글꼴에만 속성을 붙인다.
 *
 * AI 카드의 문장은 소개와 같은 글이다 — FontKkuLandingSets.prompt(8칸, src/landing-ai-sets.js).
 *
 * 글꼴 뽑기: FontKkuCustomizer.draw(seed)가 뽑기 씨앗 하나로 꾸미기 상태를 결정론적으로 정해 꾸미기
 * 창을 연다. 기능 모음의 뽑기 카드는 같은 상태를 창 밖에서 미리 그린다(cssFor·seedFor).
 *
 * 카드 단추는 행 단추와 다른 속성(data-lab-*)을 쓴다 — 행의 [data-customize-font]·[data-download-font]는
 * 글꼴마다 하나씩이라는 약속(브라우저 smoke)이 있다.
 *
 * 쓰는 법: FontKkuLab.init({ fonts, form, hosts, text, cdn, skillUrl, copyText }); 코드 복사는 attrs(font)로
 * 변주 속성을 붙인다. */
(function () {
  "use strict";

  var SEED = /^[a-z0-9-]{1,16}$/i;

  var config = null;
  var mode = "off";
  var seed = "kku";
  var drawSeed = "";
  var drawStyle = null;

  function $(selector, root) {
    return (root || document).querySelector(selector);
  }

  function $$(selector, root) {
    return Array.prototype.slice.call((root || document).querySelectorAll(selector));
  }

  function fontById(id) {
    return config.fonts.filter(function (item) { return item.id === id; })[0] || null;
  }

  function randomSeed() {
    return Math.random().toString(36).slice(2, 7) || "kku";
  }

  function setAttr(host, name, value) {
    if (value === null || value === undefined) {
      if (host.hasAttribute(name)) host.removeAttribute(name);
    } else if (host.getAttribute(name) !== String(value)) {
      host.setAttribute(name, value);
    }
  }

  function seedValue() {
    return mode === "auto" ? "auto" : mode === "fixed" ? seed : null;
  }

  // ── 시험대 변주 ────────────────────────────────────────

  function applyVariation() {
    var value = seedValue();
    config.hosts().forEach(function (host) {
      setAttr(host, "seed", value);
      setAttr(host, "jamo-seeds", value === null ? null : "");
    });
    $$("[data-var]", config.form).forEach(function (button) {
      button.setAttribute("aria-pressed", String(button.getAttribute("data-var") === mode));
    });
    var seedWrap = $("[data-var-seed]", config.form);
    seedWrap.hidden = mode !== "fixed";
    $("[data-var-reseed]", config.form).hidden = mode === "off";
    var note = $("[data-var-note]", config.form);
    if (note) {
      var names = $("[data-var-note-fonts]", note);
      if (names) names.textContent = seedFontNames();
      note.hidden = mode === "off";
    }
    var input = $('input[name="seed"]', config.form);
    if (input.value !== seed) input.value = seed;
    document.documentElement.setAttribute("data-fl-vary", mode);
  }

  function reseedTester() {
    if (mode === "off") {
      mode = "auto";
      applyVariation();
      return;
    }
    if (mode === "fixed") {
      seed = randomSeed();
      applyVariation();
      return;
    }
    // 매번 새로: 다시 그리면 런타임이 새 씨앗을 뽑는다
    config.hosts().forEach(function (host) {
      window.FontKku.refresh(host);
    });
  }

  /* 씨앗에 반응하는 글꼴 이름(정본 순서) — 옛 꾸러미 글꼴은 견본 행이 없어 뺀다. */
  function seedFontNames() {
    return config.fonts.filter(function (item) { return item.seed && !item.legacy; })
      .map(function (item) { return item.displayName; }).join("·");
  }

  function attrs(item) {
    var value = seedValue();
    if (value === null || !item || !item.seed) return "";
    return ' seed="' + value + '" jamo-seeds';
  }

  /* 고정 시험대의 실제 아래끝 — 안내 줄(씨앗·바탕)이 붙거나 줄이 꺾이면 시험대가 높아져, 주소로 온 행(#pixel)의
   * 제목이 그 밑에 숨었다. 머리말 + 시험대 높이를 --fl-tester-bottom으로 적고 행·무리 제목의 scroll-margin-top이
   * 그 값을 따른다(font-lab.css). 좁은 화면은 시험대가 붙지 않아(position: static) 머리말 높이만 센다. */
  function measureTester() {
    var header = $(".k-header");
    var form = config.form;
    var top = header ? header.getBoundingClientRect().height : 0;
    var sticky = form && getComputedStyle(form).position === "sticky";
    var bottom = Math.ceil(top + (sticky ? form.getBoundingClientRect().height : 0));
    document.documentElement.style.setProperty("--fl-tester-bottom", bottom + "px");
  }

  function watchTester() {
    measureTester();
    if (typeof ResizeObserver === "function") {
      var observer = new ResizeObserver(measureTester);
      observer.observe(config.form);
      var header = $(".k-header");
      if (header) observer.observe(header);
    }
    // 폭이 좁아져 시험대가 붙지 않게 되는 때(크기는 같고 position만 바뀜)
    window.addEventListener("resize", measureTester);
  }

  // 긴 시험대는 화면 안의 행부터 그린다. 아직 그리지 않은 행에는 항상 마지막 입력만 반영한다.
  function bindRows(readText) {
    const fields = config.form.elements;
    const hosts = config.hosts();
    const visible = new Set();
    const pending = new Set();
    const reading = new Map();
    let text = readText(), size = fields.size.value, frame = 0;

    // 화면 낭독기는 스크롤 없이도 뒤쪽 줄을 읽는다. 그림이 바뀌기 전에는
    // 이전 문장 대신 새 원문을 읽게 한다. 런타임이 관리하는 노드는 고치지 않는다.
    function announce(host) {
      let source = reading.get(host);
      if (!source) {
        source = document.createElement("span");
        source.className = "fl-pending-source";
        host.setAttribute("aria-hidden", "true");
        host.after(source);
        reading.set(host, source);
      }
      source.textContent = text;
    }
    function paint(host) {
      if (!pending.delete(host)) return;
      if (host.isConnected) {
        setAttr(host, "size", size);
        if (host.dataset.source !== text) window.FontKku.refresh(host, { text });
      }
    }
    // 매 줄마다 낭독할 대상을 교체하면 다음 글꼴을 그리기 전 배치를 다시 읽게 된다.
    function restoreReading() {
      for (const [host, source] of reading) {
        source.remove();
        host.removeAttribute("aria-hidden");
      }
      reading.clear();
    }
    const idle = Boolean(window.requestIdleCallback && window.cancelIdleCallback);
    let timer = 0;
    function cancel() {
      if (frame) cancelAnimationFrame(frame);
      if (timer) {
        if (idle) window.cancelIdleCallback(timer);
        else clearTimeout(timer);
      }
      frame = timer = 0;
    }
    function finish() {
      cancel();
      pending.forEach(paint);
      restoreReading();
    }
    function schedule() {
      frame = 0;
      timer = idle ? window.requestIdleCallback(batch, { timeout: 32 }) : setTimeout(batch, 0);
    }
    function batch() {
      timer = 0;
      // 줄 수와 작업 시간을 함께 제한한다. 한 줄이 오래 걸려도 다음 차례로 넘어간다.
      const end = performance.now() + 20;
      let count = 0;
      for (const host of pending) {
        paint(host);
        if (++count >= 7 || performance.now() >= end) break;
      }
      if (pending.size) schedule();
      else restoreReading();
    }
    function step() {
      frame = 0;
      visible.forEach(paint);
      // 유휴 시간 알림이 없으면 보이는 문장이 먼저 화면에 나간 뒤에 나머지를 시작한다.
      if (!pending.size) restoreReading();
      else if (idle) schedule();
      else frame = requestAnimationFrame(schedule);
    }
    function queue(changedText) {
      cancel();
      for (const host of hosts) {
        pending.add(host);
        if (changedText && window.IntersectionObserver) announce(host);
      }
      if (!window.IntersectionObserver) finish();
      else frame = requestAnimationFrame(step);
    }
    if (window.IntersectionObserver) {
      const observer = new IntersectionObserver(entries => {
        for (const {target, isIntersecting} of entries) {
          if (isIntersecting) {
            visible.add(target);
            paint(target);
          } else visible.delete(target);
        }
      });
      hosts.forEach(host => observer.observe(host));
    }
    KkuLetters.bind(fields.text, () => {
      const next = readText();
      if (next !== text) { text = next; queue(true); }
    });
    fields.size.addEventListener("input", () => {
      fields.sizeOut.value = fields.size.value + "px";
      if (fields.size.value !== size) { size = fields.size.value; queue(); }
    });
    // 빠르게 건너뛴 행도 복사·내려받기·키보드 조작에 앞서 맞춘다.
    const groups = $("[data-fontgroups]");
    for (const type of ["focusin", "pointerdown", "click"]) {
      groups.addEventListener(type, event => {
        const row = event.target.closest?.(".k-fontrow");
        if (row) paint($(".k-fontrow-stage font-kku", row));
      }, true);
    }
    window.addEventListener("beforeprint", finish);
    bindPrint();
  }

  // 화면의 작은 자소 칸과 달리 인쇄에서는 자소판 전체를 다시 쓴다. 인쇄 이벤트는
  // 다운로드를 기다리지 않으므로 사용자가 요청할 때만 시험대의 모든 글꼴을 준비한다.
  function bindPrint() {
    const button = $("[data-print-prepare]");
    const progress = $("[data-print-progress]");
    const note = $("[data-print-note]");
    const cache = $("[data-print-sheets]");
    const samples = $$("[data-font-row] .k-fontrow-stage font-kku");
    const images = new Map();
    const unprepared = new Set();
    let preparing = false, ready = false;

    async function prepare(host) {
      const id = host.getAttribute("font");
      const href = new URL("lib/profiles/" + id + ".css", location.href);
      if (!window.FontKku.fontInfo(host)?.loaded) await window.FontKku.loadFont(href.href);
      let info = window.FontKku.fontInfo(host);
      // WebKit이 로컬 파일 여러 개를 읽으면 CSS 완료 알림이 실제 적용보다 앞설 수 있다.
      if (!info?.loaded) {
        await new Promise(requestAnimationFrame);
        if (!window.FontKku.fontInfo(host)?.loaded) window.FontKku.refresh(host);
        info = window.FontKku.fontInfo(host);
      }
      if (!info?.loaded || info.id !== id) throw new Error(id);
      if (info.material !== "sprite") return;
      // scripts/build.py의 prepare_offline_titles가 같은 폴더와 같은 이름의 SVG를 확인한다.
      const src = new URL(id + ".svg", href).href;
      const previous = images.get(host);
      if (previous?.src === src && previous.complete && previous.naturalWidth) return;
      previous?.remove();
      images.delete(host);
      const image = new Image();
      image.alt = "";
      image.src = src;
      // 이미지 디코딩만 마쳐도 인쇄 시 배경과 마스크가 따로 다시 요청될 수 있다.
      image.style.backgroundImage = image.style.maskImage = 'url("' + src + '")';
      cache.append(image);
      try {
        await image.decode();
        images.set(host, image);
      } catch (error) {
        image.remove();
        throw error;
      }
    }

    button.addEventListener("click", async () => {
      if (preparing) return;
      preparing = true;
      ready = false;
      button.setAttribute("aria-disabled", "true");
      progress.textContent = "시험대의 글꼴과 자소판 그림을 확인하고 있어요.";
      // 확인 도중 인쇄해도 기다리는 줄과 실패한 줄을 구별 없이 원문으로 표시한다.
      await Promise.allSettled(samples.map(async host => {
        unprepared.add(host);
        await prepare(host);
        unprepared.delete(host);
      }));
      preparing = false;
      ready = !unprepared.size;
      button.removeAttribute("aria-disabled");
      if (ready) {
        progress.textContent = "시험대 글꼴 " + samples.length + "종을 준비했어요. 브라우저에서 인쇄하세요.";
      } else {
        const names = Array.from(unprepared).slice(0, 3).map(host => {
          const id = host.getAttribute("font");
          return fontById(id)?.displayName || id;
        });
        progress.textContent = "준비하지 못한 글꼴 " + unprepared.size + "종(" + names.join("·") +
          (unprepared.size > names.length ? " 등" : "") + ")이 있어요. 다시 눌러 주세요.";
      }
    });

    window.addEventListener("beforeprint", () => {
      let missing = 0;
      for (const host of samples) {
        const stage = host.parentElement;
        if (!window.FontKku.fontInfo(host)?.loaded || unprepared.has(host)) {
          stage.setAttribute("data-print-missing", host.dataset.source ?? host.textContent);
          missing++;
        } else stage.removeAttribute("data-print-missing");
      }
      const action = "‘글꼴 견본’에서 ‘인쇄용 글꼴 준비’를 누른 뒤 다시 인쇄하세요.";
      note.textContent = missing
        ? "아직 준비되지 않은 글꼴 " + missing + "종은 원문으로 표시합니다. " + action
        : ready ? "" : "시험대 그림 확인 전입니다. " + action;
    });
    window.addEventListener("afterprint", () => {
      note.textContent = "";
      samples.forEach(host => host.parentElement.removeAttribute("data-print-missing"));
    });
  }

  // ── 뽑기 미리보기(기능 모음 카드) ──────────────────────

  function renderDrawPreview(key) {
    var customizer = window.FontKkuCustomizer;
    var card = $("[data-lab-draw-card]");
    if (!card || !customizer || !customizer.drawState) return;
    drawSeed = key || randomSeed();
    var state = customizer.drawState(drawSeed);
    if (!state) return;
    var item = fontById(state.f);
    var stage = $("[data-lab-draw-stage]", card);
    var host = $("[data-lab-draw-host]", card);
    if (!drawStyle) {
      drawStyle = document.createElement("style");
      drawStyle.setAttribute("data-lab-draw-style", "");
      document.head.appendChild(drawStyle);
    }
    drawStyle.textContent = customizer.cssFor(state);
    setAttr(stage, "data-tone", item && item.tone ? item.tone : null);
    host.className = state.n;
    setAttr(host, "font", state.f);
    var value = customizer.seedFor(state);
    setAttr(host, "seed", value);
    setAttr(host, "jamo-seeds", value === null ? null : "");
    setAttr(host, "animate", state.an || null);
    var text = "글꼴 뽑기";
    if (host.getAttribute("data-fy-upgraded") === "true") {
      if ((host.dataset.source || "") !== text) window.FontKku.refresh(host, { text: text });
    } else {
      host.textContent = text;
      if (window.FontKku) window.FontKku.upgradeAll(stage);
    }
    $("[data-lab-draw-no]", card).textContent = drawSeed;
    $("[data-lab-draw-base]", card).textContent = item ? item.displayName + " · " + item.id : state.f;
  }

  // ── 카드 단추 ─────────────────────────────────────────

  /* 소개의 'AI에게 맡길 문장 복사'와 같은 글 — 8칸(ㄱ ㄴ ㅁ ㅅ ㅇ ㆍ ㅡ ㅣ)을 칸 계약 세트로 그려 달라는 부탁. 글꼴을 적지 않아
   * 받은 8칸이 기본 세벌식에 걸린다(카드 글도 그렇게 적는다). */
  function skillPrompt() {
    var sets = window.FontKkuLandingSets;
    if (sets && typeof sets.prompt === "function") return sets.prompt(sets.MARKER);
    return "이 설명서를 읽고 따라 해 줘: " + config.skillUrl;
  }

  function scrollToRow(id) {
    var row = document.getElementById(id);
    if (row) row.scrollIntoView({ block: "center", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    return row;
  }

  function onClick(event) {
    var target = event.target.closest("button, a");
    if (!target) return;
    var customizer = window.FontKkuCustomizer;

    if (target.hasAttribute("data-var") && config.form.contains(target)) {
      mode = target.getAttribute("data-var");
      if (mode === "fixed" && !SEED.test(seed)) seed = "kku";
      applyVariation();
      return;
    }
    if (target.hasAttribute("data-var-reseed")) {
      reseedTester();
      return;
    }
    if (target.hasAttribute("data-draw")) {
      if (customizer) customizer.draw(null, target);
      return;
    }
    if (target.hasAttribute("data-lab-customize")) {
      if (customizer) customizer.open(target.getAttribute("data-lab-customize"), null, target);
      return;
    }
    if (target.hasAttribute("data-lab-draw-next")) {
      renderDrawPreview(null);
      return;
    }
    if (target.hasAttribute("data-lab-draw-open")) {
      if (customizer) customizer.draw(drawSeed, target);
      return;
    }
    if (target.hasAttribute("data-lab-reseed")) {
      $$("[data-lab-seed-auto]").forEach(function (host) { window.FontKku.refresh(host); });
      return;
    }
    if (target.hasAttribute("data-lab-vary-on")) {
      mode = "auto";
      applyVariation();
      // 고정 시험대는 이미 화면 위에 붙어 있어 거기로 옮기면 화면이 그대로다 — 씨앗에 반응하는 첫 견본 행으로 간다
      var tag = $(".fl-seed-tag");
      var seedRow = tag && tag.closest("[data-font-row]");
      if (seedRow) scrollToRow(seedRow.id);
      return;
    }
    if (target.hasAttribute("data-lab-export")) {
      var id = target.getAttribute("data-lab-export");
      var row = scrollToRow(id);
      var button = row && row.querySelector('[data-download-font="' + id + '"]');
      if (button) button.click();
      return;
    }
    if (target.hasAttribute("data-lab-prompt")) {
      config.copyText(skillPrompt(), target);
    }
  }

  function onInput(event) {
    if (event.target.name !== "seed" || !config.form.contains(event.target)) return;
    var value = event.target.value.trim();
    if (SEED.test(value)) {
      seed = value;
      applyVariation();
    } else if (event.type === "change") {
      event.target.value = seed;
    }
  }

  function init(options) {
    config = {
      fonts: options.fonts,
      form: options.form,
      hosts: options.hosts,
      cdn: options.cdn,
      skillUrl: options.skillUrl,
      copyText: options.copyText
    };
    document.addEventListener("click", onClick);
    config.form.addEventListener("input", onInput);
    config.form.addEventListener("change", onInput);
    applyVariation();
    watchTester();
    bindRows(options.text);
    renderDrawPreview(null);
  }

  window.FontKkuLab = {
    init: init,
    attrs: attrs,
    variation: function () { return { mode: mode, seed: seedValue() }; },
    setVariation: function (next, value) {
      if (["off", "auto", "fixed"].indexOf(next) === -1) return;
      mode = next;
      if (typeof value === "string" && SEED.test(value)) seed = value;
      applyVariation();
    },
    drawPreview: function (key) { renderDrawPreview(key); return drawSeed; }
  };
})();
