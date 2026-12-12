/* 전광판 — 영문 자판으로 친 한글을 그림 자소 글꼴로 띄우는 도트 전광판.
 * 상태(글·글꼴·움직임·속도·크기·색·점·배열)는 주소의 #에 담아 링크로 나눈다. */
(function () {
  "use strict";

  var FontKku = window.FontKku;
  var Ime = window.FontKkuIme;
  var Apps = window.FontKkuApps;
  var W = window.FontKkuWriting;
  var tr = W.tr;

  window.FontKkuDemo.renderNav("sign");

  var FONTS = ["pixel", "sprite-system", "dojang", "chalk"];
  var MODES = ["scroll", "blink", "static"];
  var DEFAULTS = {
    text: "어서 오세요 · 폰꾸 전광판",
    font: "pixel",
    mode: "scroll",
    speed: 4,
    size: window.innerWidth < 540 ? 64 : 120,
    color: "#ff3b30",
    dots: "on",
    layout: "dubeol"
  };
  var reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var coarse = window.matchMedia && window.matchMedia("(pointer: coarse)").matches;

  function clampInt(value, min, max, fallback) {
    var number = parseInt(value, 10);
    return isNaN(number) ? fallback : Math.max(min, Math.min(max, number));
  }

  function readHash() {
    var params = new URLSearchParams(location.hash.slice(1));
    var state = Object.assign({}, DEFAULTS);
    if (params.has("t")) {
      state.text = params.get("t").replace(/[\r\n]+/g, " ").slice(0, W.SIGN_LIMIT).replace(/[\uD800-\uDBFF]$/, "");
    }
    if (FONTS.indexOf(params.get("f")) !== -1) {
      state.font = params.get("f");
    }
    if (MODES.indexOf(params.get("m")) !== -1) {
      state.mode = params.get("m");
    } else if (reduceMotion) {
      state.mode = "static";
    }
    state.speed = clampInt(params.get("s"), 1, 10, DEFAULTS.speed);
    state.size = Math.round(clampInt(params.get("z"), 48, 240, DEFAULTS.size) / 8) * 8;
    if (/^[0-9a-f]{6}$/i.test(params.get("c") || "")) {
      state.color = "#" + params.get("c").toLowerCase();
    }
    if (params.get("d") === "off") {
      state.dots = "off";
    }
    try {
      state.layout = Ime.normalizeLayout(params.get("k") || DEFAULTS.layout);
    } catch (error) {
      state.layout = DEFAULTS.layout;
    }
    return state;
  }

  function hashFor(state) {
    var params = new URLSearchParams();
    params.set("t", state.text);
    params.set("f", state.font || DEFAULTS.font);
    params.set("m", state.mode);
    params.set("s", String(state.speed));
    params.set("z", String(state.size));
    params.set("c", state.color.slice(1));
    params.set("d", state.dots);
    params.set("k", state.layout);
    return "#" + params.toString();
  }

  function signData(data) {
    if (!data) return readHash();
    var state = Object.assign({}, DEFAULTS);
    state.text = data.text.replace(/\n+/g, " ");
    state.font = FONTS.indexOf(data.font) >= 0 ? data.font : data.pen ? W.PEN : DEFAULTS.font;
    state.layout = data.layout;
    state.mode = MODES.indexOf(data.mode) >= 0 ? data.mode : reduceMotion ? "static" : DEFAULTS.mode;
    state.speed = clampInt(data.speed, 1, 10, DEFAULTS.speed);
    state.size = Math.round(clampInt(data.size, 48, 240, DEFAULTS.size) / 8) * 8;
    if (typeof data.color === "string" && /^#[0-9a-f]{6}$/i.test(data.color)) state.color = data.color.toLowerCase();
    if (data.dots === "off") state.dots = "off";
    return state;
  }

  W.open(function start(data, source) {
    var state = signData(data);
    var work = document.querySelector("[data-sign-app]");
    if (state.text.length > W.SIGN_LIMIT) {
      work.hidden = true;
      var warning = document.querySelector("[data-writing-error]");
      warning.hidden = false;
      warning.querySelector("p").textContent = tr("전광판은 한 줄에 한글 200자까지 표시해요. 원래 화면에서 글을 줄여 다시 보내 주세요.",
        "The sign fits up to 200 Korean characters. Go back and shorten the text before sending.");
      return;
    }
    var penId = W.register(data, "pen-sign");
    var hashTimer = 0;
    var actions;
    var storage = document.querySelector("[data-sign-storage]");
    storage.textContent = source === "local"
      ? tr("일반 전광판은 글과 설정을 주소에 자동으로 담아요. 주소를 복사하면 같은 화면을 보낼 수 있어요.",
        "On a regular sign, the address updates automatically with your text and settings.")
      : tr("가져온 글은 주소에 자동으로 담지 않아요. 공유하려면 아래에서 결과 링크를 복사하세요.",
        "Edits to imported text stay out of the address. Copy a result link below to share.");

    function activePen() {
      return state.font === W.PEN ? penId : "";
    }

    function snapshot() {
      var result = Object.assign({}, state);
      if (activePen()) result.pen = W.penWithText(data.pen, state.text);
      return result;
    }

    // 열어 둔 일반 전광판은 기존 #t= 주소를 유지한다. 전달받은 초안은 탭의 보관함만 갱신한다.
    function save() {
      if (!hashTimer) return;
      clearTimeout(hashTimer);
      hashTimer = 0;
      if (source === "local") {
        if (!/^#(s1|from)=/.test(location.hash)) history.replaceState(null, "", hashFor(state));
      } else if (source === "tab") {
        var draft = Object.assign({}, state);
        if (penId) draft.pen = W.penWithText(data.pen, state.text);
        if (!W.updateTab(draft)) storage.textContent = tr("이 탭에 저장하지 못했어요. 원문을 파일로 받아 두세요.",
          "Could not save in this tab. Download your text before leaving.");
      }
    }

    function writeHash() {
      clearTimeout(hashTimer);
      hashTimer = setTimeout(save, 250);
      if (actions) actions.invalidate();
    }

    window.addEventListener("pagehide", save);
    document.addEventListener("visibilitychange", function () {
      if (document.visibilityState === "hidden") save();
    });

    var sign = document.querySelector("[data-sign]");
    var windowEl = sign.querySelector("[data-sign-window]");
    var track = sign.querySelector("[data-sign-track]");
    var host = sign.querySelector("[data-sign-text]");
    Apps.ensureTint("sign-led", state.color);

    // ── 전광판 그리기 ───────────────────────────────────────
    var animation = null;
    var restartQueued = false;

    function sizePx() {
      return parseFloat(getComputedStyle(host).fontSize) || state.size;
    }

    function isFull() {
      return document.fullscreenElement === sign || sign.classList.contains("is-pseudo-fullscreen");
    }

    /* 멈춤·깜빡이기는 전체 화면에서 한 줄, 편집할 때는 작은 화면에서도 글이 잘리지
     * 않도록 여러 줄로 맞춘다. 공유할 글자 크기는 그대로 두고 화면에서만 줄인다. */
    function fitSign() {
      var note = document.querySelector("[data-sign-fit]");
      note.hidden = true;
      sign.style.removeProperty("--sign-size-fit");
      if (state.mode === "scroll" || !windowEl.clientWidth) return;
      if (!isFull()) {
        var fitted = sizePx();
        for (var step = 0; step < 4 && windowEl.scrollHeight > windowEl.clientHeight + 1 && fitted > 16; step += 1) {
          var ratio = Math.sqrt(windowEl.clientHeight / windowEl.scrollHeight);
          fitted = Math.max(16, Math.floor(fitted * ratio * 0.94));
          sign.style.setProperty("--sign-size-fit", fitted + "px");
        }
        if (step) {
          note.hidden = false;
          note.textContent = tr("이 화면에 맞춰 " + fitted + "px로 줄여 보여요. 크게 보려면 흐르기를 고르세요.",
            "Fitted to this screen at " + fitted + "px. Choose Scroll for larger text.");
        }
        return;
      }
      var available = windowEl.clientWidth;
      var natural = track.scrollWidth;
      if (natural > available && natural > 0) {
        sign.style.setProperty("--sign-size-fit", Math.floor((sizePx() * available) / natural) + "px");
      }
    }

    function restart() {
      restartQueued = false;
      if (animation) {
        animation.cancel();
        animation = null;
      }
      sign.setAttribute("data-mode", state.mode);
      fitSign();
      sign.style.setProperty("--blink", Math.max(0.35, 2.2 - state.speed * 0.18).toFixed(2) + "s");
      if (state.mode !== "scroll" || typeof track.animate !== "function") {
        return;
      }
      var dot = sizePx() / 32; /* apps.css --dot와 같은 간격 */
      var width = windowEl.clientWidth;
      var trackWidth = track.getBoundingClientRect().width;
      /* 출발·도착을 점 간격에 맞추고 한 점씩 옮긴다 — 진짜 LED처럼 점 단위로 흐른다 */
      var from = Math.ceil(width / dot) * dot;
      var to = -Math.ceil(trackWidth / dot) * dot;
      var distance = from - to;
      if (!(distance > 0) || !(dot > 0)) {
        return; /* 아직 배치되지 않음(숨은 탭 등) — 크기가 생기면 resize가 다시 부른다 */
      }
      var pxPerSecond = sizePx() * (0.5 + state.speed * 0.45);
      var duration = (distance / pxPerSecond) * 1000;
      animation = track.animate(
        [{ transform: "translateX(" + from + "px)" }, { transform: "translateX(" + to + "px)" }],
        {
          duration: duration,
          iterations: Infinity,
          easing: state.dots === "on" ? "steps(" + Math.max(1, Math.round(distance / dot)) + ", end)" : "linear"
        }
      );
      /* 글을 고칠 때마다 다시 시작하므로 첫 글자가 왼쪽 끝에 보이는 자리에서 출발한다 */
      animation.currentTime = (duration * Math.max(0, from - dot * 2)) / distance;
    }

    function queueRestart() {
      if (restartQueued) {
        return;
      }
      restartQueued = true;
      requestAnimationFrame(restart);
    }

    function applySign() {
      sign.style.setProperty("--sign-size-user", state.size + "px");
      sign.style.setProperty("--led", state.color);
      sign.setAttribute("data-dots", state.dots);
      Apps.ensureTint("sign-led", state.color);
      var wrap = state.mode === "scroll" || isFull() ? "line" : "glyph";
      if (host.getAttribute("wrap-unit") !== wrap) {
        host.setAttribute("wrap-unit", wrap);
      }
      if (activePen()) {
        if (host.getAttribute("jamo-set") !== penId) window.PenKit.apply(host, penId);
      } else {
        if (host.hasAttribute("jamo-set")) window.PenKit.clear(host);
        if (host.getAttribute("font") !== state.font) host.setAttribute("font", state.font);
      }
      editor.setFont("sprite-system", activePen());
      queueRestart();
    }

    function setText(text) {
      state.text = text;
      renderCount();
      if (host.getAttribute("data-source") !== text) {
        FontKku.refresh(host, { text: text });
      }
      queueRestart();
      writeHash();
    }

    host.addEventListener("font-kku:render", queueRestart);
    window.addEventListener("resize", queueRestart);
    document.addEventListener("fullscreenchange", function () {
      applySign();
    });

    // ── 입력 ─────────────────────────────────────────────────
    function renderCount() {
      document.querySelector("[data-sign-count]").textContent = state.text.length + " / " + W.SIGN_LIMIT;
    }

    var editor = Apps.createEditor(document.querySelector("[data-sign-editor]"), {
      multiline: false,
      font: "sprite-system",
      layout: state.layout,
      value: state.text,
      replaceExample: source === "local" && !new URLSearchParams(location.hash.slice(1)).has("t"),
      penId: activePen(),
      label: tr("전광판에 띄울 글", "Sign text"),
      placeholder: tr("여기에 입력", "Type here"),
      maxLength: W.SIGN_LIMIT,
      onChange: function (value) {
        if (value !== state.text) {
          setText(value);
        }
      }
    });

    var renderMode = Apps.bindImeControls(editor, document, function (layout) {
      state.layout = layout;
      writeHash();
    });

    W.keyboard(editor, coarse || Apps.noFont.active, false);

    // ── 조작 ─────────────────────────────────────────────────
    function syncControls() {
      W.pressGroup("[data-font-choices]", "data-font", state.font);
      W.pressGroup("[data-modes]", "data-mode", state.mode);
      W.pressGroup("[data-dot-choices]", "data-dot", state.dots);
      W.pressGroup("[data-colors]", "data-color", state.color);
      document.querySelector("[data-speed-range]").value = String(state.speed);
      document.querySelector("[data-speed-out]").value = String(state.speed);
      document.querySelector("[data-size-range]").value = String(state.size);
      document.querySelector("[data-size-out]").value = state.size + "px";
      document.querySelector("[data-color-custom]").value = state.color;
    }

    function change(patch) {
      Object.assign(state, patch);
      syncControls();
      applySign();
      writeHash();
    }

    document.querySelector("[data-font-choices]").addEventListener("click", function (event) {
      var button = event.target.closest("[data-font]");
      if (button && !button.hidden) change({ font: button.getAttribute("data-font") });
    });
    document.querySelector("[data-modes]").addEventListener("click", function (event) {
      var button = event.target.closest("[data-mode]");
      if (button) change({ mode: button.getAttribute("data-mode") });
    });
    document.querySelector("[data-dot-choices]").addEventListener("click", function (event) {
      var button = event.target.closest("[data-dot]");
      if (button) change({ dots: button.getAttribute("data-dot") });
    });
    document.querySelector("[data-colors]").addEventListener("click", function (event) {
      var button = event.target.closest("[data-color]");
      if (button) change({ color: button.getAttribute("data-color") });
    });
    document.querySelector("[data-color-custom]").addEventListener("input", function (event) {
      change({ color: event.target.value.toLowerCase() });
    });
    document.querySelector("[data-speed-range]").addEventListener("input", function (event) {
      change({ speed: clampInt(event.target.value, 1, 10, DEFAULTS.speed) });
    });
    document.querySelector("[data-size-range]").addEventListener("input", function (event) {
      change({ size: clampInt(event.target.value, 48, 240, DEFAULTS.size) });
    });

    function toggleFullscreen() {
      if (document.fullscreenElement) {
        document.exitFullscreen();
        return;
      }
      if (sign.classList.contains("is-pseudo-fullscreen")) {
        sign.classList.remove("is-pseudo-fullscreen");
        applySign();
        return;
      }
      function pseudo() {
        sign.classList.add("is-pseudo-fullscreen");
        applySign();
      }
      if (sign.requestFullscreen) {
        sign.requestFullscreen().catch(pseudo);
      } else {
        pseudo();
      }
    }
    Array.prototype.forEach.call(document.querySelectorAll("[data-sign-fullscreen]"), function (button) {
      button.addEventListener("click", toggleFullscreen);
    });
    document.addEventListener("keydown", function (event) {
      if (event.key === "Escape" && sign.classList.contains("is-pseudo-fullscreen")) {
        sign.classList.remove("is-pseudo-fullscreen");
        applySign();
      }
    });

    actions = W.actions({
      editor: editor,
      snapshot: snapshot,
      address: function (payload) {
        return payload.pen ? window.KkuTools.pack("s1", payload) : hashFor(payload);
      }
    });

    window.addEventListener("hashchange", function () {
      if (source !== "local" || /^#(s1|from)=/.test(location.hash)) return;
      editor.ime.commit();
      clearTimeout(hashTimer);
      hashTimer = 0;
      var next = readHash();
      var textChanged = next.text !== state.text;
      state = next;
      if (textChanged) {
        editor.setValue(state.text);
        FontKku.refresh(host, { text: state.text });
      }
      if (editor.ime.getLayout() !== state.layout) {
        editor.ime.setLayout(state.layout);
        renderMode();
      }
      syncControls();
      applySign();
      renderCount();
      actions.invalidate();
    });

    // ── 시작 ─────────────────────────────────────────────────
    FontKku.refresh(host, { text: state.text });
    syncControls();
    applySign();
    renderCount();

    window.FontKkuSign = {
      state: function () {
        return Object.assign({}, state);
      },
      editor: editor,
      animation: function () {
        return animation;
      }
    };
  });
})();
