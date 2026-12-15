(function () {
  "use strict";
  FontKkuDemo.renderNav("apps");
  const get = id => document.getElementById("df-" + id);
  const main = document.querySelector("#device-font");
  const device = window.DeviceLetters;
  const tools = window.KkuTools;
  const text = get("text"), preview = get("output"), source = get("source");
  const role = get("role-note"), base = get("family"), scale = get("scale");
  const hasStudio = main.dataset.studio === "yes";
  const address = new URL(location.href);
  const language = address.searchParams.get("hangul-font");
  const noHangul = language === "none" || (language !== "device" && window.FontKku?.hasHangulFont?.() === false);
  address.hash = address.search = "";
  const local = address.protocol === "file:";
  const shareAddress = local ? "./device-font.html" : address.href;
  let state = device.create(), selected = "initialB", view = "result", mark = true;
  let version = 0, timer, previousTitle = "";

  function buttons(key, run) {
    for (const button of main.querySelectorAll("[data-df-" + key + "]")) {
      button.addEventListener("click", () => run(button.getAttribute("data-df-" + key), button));
    }
  }
  function pressed(key, value) {
    for (const button of main.querySelectorAll("[data-df-" + key + "]")) {
      button.setAttribute("aria-pressed", String(button.getAttribute("data-df-" + key) === value));
    }
  }
  function say(message, error = false) {
    clearTimeout(timer);
    const note = get("status");
    note.textContent = message;
    note.classList.toggle("df-warning", error);
    timer = setTimeout(() => { note.textContent = ""; }, error ? 6300 : 3200);
  }
  function warn(message) {
    get("error").textContent = message;
    get("error").hidden = !message;
  }
  async function copy(value, success) {
    if (!value.trim()) { text.focus(); return say("제목을 입력해 주세요."); }
    if (!(await tools.copy(value))) {
      get("clipboard").value = value;
      get("manual").showModal();
      get("clipboard").select();
    } else {
      const dialog = main.querySelector("dialog[open]");
      if (dialog) dialog.close();
      say(success);
    }
  }

  function updateRole() {
    const [name, , , example] = device.roles[selected];
    const count = preview.querySelectorAll(device.selector(selected)).length;
    const suffix = view === "original" ? " · ‘내 배치’에서 보세요." :
      view === "before" ? " · 조정 전 너비를 보고 있어요." : "에 적용해요.";
    role.textContent = !count ? "이 문장에 " + name + "이 없어요." : name + " " + count + "곳" + suffix;
    get("example").hidden = Boolean(count);
    get("example").textContent = "‘" + example + "’ 보기";
    get("mark").hidden = !count;
    get("mark").disabled = view === "original";
    get("mark").setAttribute("aria-pressed", String(mark));
    preview.dataset.mark = mark ? selected : "";
    scale.value = Math.round(state.edits[selected] * 100);
    scale.setAttribute("aria-label", name + " 너비");
    scale.setAttribute("aria-valuetext", scale.value + "%");
    get("scale-value").value = scale.value + "%";
    const adjusted = Object.values(state.edits).some(value => value !== 1);
    get("reset").disabled = !adjusted;
    get("before").hidden = !adjusted;
    get("before").textContent = view === "before" ? "내 조정 보기" : "조정 전 보기";
    get("before").setAttribute("aria-pressed", String(view === "before"));
    get("restore").hidden = !previousTitle || previousTitle === state.text || !text.validity.valid;
  }

  // 선택한 서체를 실제로 썼다고 단정하지 않는다. 엔진이 이 문장에 남긴 상태만 읽는다.
  function checkFit() {
    const nodes = preview.querySelectorAll('[part~="glyph"][data-hangul="true"] [part~="jamo"]');
    const noInk = Array.from(nodes).some(node => !node.style.getPropertyValue("--fy-face-glyph")
      && !node.querySelector('[part~="leaf"]'));
    get("fallback").hidden = Boolean(window.FontKku) && !noInk
      && (preview.dataset.fyFace === "device" || !/[가-힣]/.test(state.text));
  }

  function paint() {
    const original = view === "original";
    const [layout, note] = device.layouts[state.layout];
    const length = Array.from(state.text).length;
    const empty = !state.text.trim();
    preview.hidden = empty || original;
    source.hidden = empty || !original;
    get("empty").hidden = !empty;
    const n = Math.max(3.2, Math.min(13, length * 1.15));
    get("proof").style.setProperty("--df-size", (90 / n) + "cqw");
    get("length").textContent = Array.from(text.value).length + " / " + device.limit + "자";
    if (source.textContent !== state.text) source.textContent = state.text;
    source.style.fontFamily = device.stack(state.family);
    device.paint(preview, view === "before" ? {...state, edits:device.create().edits} : state);
    base.value = state.family;
    get("base-note").textContent = state.family === "system" ? "기기마다 자모의 획이 달라질 수 있어요." :
      "먼저 요청할 서체예요. 다른 서체로 보일 수 있어요.";
    get("layout-note").textContent = note;
    get("headline").textContent = device.label(state) + "  /  " + (original ? "원문" : layout);
    if (view === "before") get("headline").textContent += " · 조정 전";
    get("number").textContent = original ? "00" : "0" + (Object.keys(device.layouts).indexOf(state.layout) + 1);
    for (const button of main.querySelectorAll("[data-df-example]")) {
      button.setAttribute("aria-pressed", String(button.textContent === state.text));
    }
    for (const button of main.querySelectorAll("[data-df-open=code], #df-copy, #df-copy-result")) {
      button.disabled = empty;
    }
    pressed("layout", state.layout);
    pressed("view", view === "before" ? "result" : view);
    pressed("role", selected);
    updateRole();
    checkFit();
  }

  function apply(item) {
    state = item;
    previousTitle = "";
    warn("");
    text.setCustomValidity("");
    text.setAttribute("aria-invalid", "false");
    text.value = state.text;
    selected = Object.keys(state.edits).find(key => state.edits[key] !== 1) || "initialB";
    mark = true;
    change();
  }
  function change(nextView = "result") {
    version++;
    view = nextView;
    paint();
  }
  // 한 번 적은 제목을 예문과 번갈아 보아도 작업 중인 너비 조정은 그대로 둔다.
  function example(value) {
    if (!previousTitle && state.text !== value && state.text.trim() &&
        !main.querySelector("[data-df-example][aria-pressed=true]")) previousTitle = state.text;
    write(value);
  }
  function write(value, edited = false) {
    const chars = Array.from(value);
    // 조합 중에는 자르지 않는다. 너무 길면 아직 원문을 남겨 사용자가 직접 줄인다.
    const tooLong = chars.length > device.limit;
    const invalid = /[\u0000-\u001f\u007f\ud800-\udfff]/u.test(value);
    text.setCustomValidity(tooLong ? "제목을 80자 이내로 줄여 주세요." :
      invalid ? "제목에 지원하지 않는 문자가 있습니다." : "");
    text.setAttribute("aria-invalid", String(tooLong || invalid));
    if (tooLong || invalid) {
      version++;
      get("restore").hidden = true;
      get("length").textContent = chars.length + " / 80자";
      warn(invalid ? "제목의 제어 문자를 지우면 미리보기와 저장에 반영됩니다." :
        "80자까지 쓸 수 있어요. 글을 줄이면 미리보기와 저장에 반영됩니다.");
      return;
    }
    warn("");
    if (edited) previousTitle = "";
    if (text.value !== value) text.value = value;
    state.text = value;
    change(view);
  }
  function valid() {
    if (text.reportValidity()) return true;
    main.querySelector("dialog[open]")?.close();
    text.focus();
    return false;
  }

  function code(assets) {
    const id = state.layout === "auto" ? "sebul" : state.layout;
    const attr = state.layout === "auto" ? "" : ' font="' + state.layout + '"';
    const title = state.text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
    const rules = Object.entries(state.edits).filter(([, ratio]) => ratio !== 1)
      .map(([key, ratio]) => "  .title " + device.selector(key) + " { --fy-jamo-scale-x: " + ratio + "; }");
    return [
      "<!doctype html>", '<html lang="ko">', '<meta charset="utf-8">',
      '<meta name="viewport" content="width=device-width, initial-scale=1">', "<title>" + title + "</title>",
      ...(assets ? [
        "<!-- " + assets.LICENSE.replaceAll("--", "—") + " -->",
        '<link rel="stylesheet" href="' + assets["font-kku.css"] + '">',
        '<link rel="stylesheet" href="' + assets["profiles/" + id + ".css"] + '">',
        '<script data-autoload="false" src="' + assets["font-kku.js"] + '"></script>'
      ] : ['<script src="' + FontKkuSite.RUNTIME + '" data-fonts="' + id + '"></script>']),
      "<style>",
      "  body { margin: 7vw; background: #ffda72; color: #182c76; }",
      "  h1 { font: inherit; text-align: center; overflow-wrap: anywhere; }",
      "  .title { --fy-face: device; --fy-font-family: " + device.stack(state.family) + "; }",
      ...(id === "gothic" ? ["  .title { --fy-layout: square-context-v1; }"] : []),
      ...rules,
      "</style>",
      '<h1><font-kku class="title"' + attr + ' size="clamp(36px, 10vw, 128px)" wrap-unit="glyph">' + title + "</font-kku></h1>",
      "</html>"
    ].join("\n");
  }

  // 스크립트는 버튼을 누른 경우에만 읽는다. 압축을 풀어 연 페이지도 같은 패키지로 저장한다.
  async function standalone() {
    const button = get("save-offline");
    const note = get("offline-status");
    const current = version;
    button.disabled = true;
    note.hidden = false;
    note.textContent = "지금 쓰는 폰꾸와 배치를 담고 있어요.";
    try {
      if (!window.FontKkuTitleAssets) {
        await new Promise((resolve, reject) => {
          const script = document.createElement("script");
          script.src = "./device-runtime.local.js";
          script.onload = () => { script.remove(); resolve(); };
          script.onerror = () => { script.remove(); reject(new Error("offline")); };
          document.head.appendChild(script);
        });
      }
      if (version !== current || !get("code").open) { note.hidden = true; return; }
      const assets = window.FontKkuTitleAssets;
      if (!assets) throw new Error("offline");
      const file = new Blob([code(assets)], {type:"text/html;charset=utf-8"});
      tools.download(file, "폰꾸-제목-오프라인.html");
      note.textContent = "받은 파일을 브라우저로 열어 보세요. 다른 기기로 이 파일만 보내도 됩니다.";
    } catch (_) {
      note.textContent = "폰꾸를 담지 못했어요. 연결을 확인하거나 압축을 모두 푼 폴더에서 다시 시도해 주세요.";
    } finally {
      button.disabled = false;
    }
  }

  // 한글 글꼴을 쓸 수 없을 때도 이 제목의 원문을 그대로 읽고 입력할 수 있게 한다.
  if (noHangul) {
    get("no-font").hidden = false;
    get("no-font").querySelector("a").onclick = event => {
      if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey || !state.text.trim()) return;
      event.preventDefault();
      if (!valid()) return;
      try { tools.send("type.html", {text:state.text, layout:"dubeol"}); }
      catch (_) {
        say("Copy your title first. This tab cannot pass it to the keyboard.", true);
        text.select();
        event.currentTarget.onclick = null;
      }
    };
  }

  // 브라우저가 일부만 보이는 입력칸을 화면 안으로 판단하면 고정 표지에 가릴 수 있다.
  main.addEventListener("focusin", ({target}) => {
    if (target.closest("dialog") || !target.matches(":focus-visible")) return;
    requestAnimationFrame(() => {
      if (target !== document.activeElement) return;
      const box = target.getBoundingClientRect();
      let top = document.querySelector(".k-header")?.getBoundingClientRect().bottom || 0;
      const proof = get("proof");
      const style = getComputedStyle(proof);
      if (target.closest(".df-compose, .df-settings") && style.position === "sticky") {
        // 화면 아래에서 거슬러 올 때는 아직 고정되기 전인 표지의 자리도 확보한다.
        top = Math.max(top, parseFloat(style.top) + proof.getBoundingClientRect().height);
      }
      const shift = box.top < top + 12 ? box.top - top - 12 : Math.max(0, box.bottom + 12 - innerHeight);
      if (Math.abs(shift) >= 1) window.scrollBy({top:shift, behavior:"instant"});
    });
  });

  device.options(base);
  base.addEventListener("change", () => { state.family = base.value; change(view); });
  buttons("layout", value => { state.layout = value; change(); });
  buttons("role", value => { selected = value; mark = true; change(); });
  buttons("view", value => { view = value; paint(); });
  buttons("example", (_, button) => {
    if (!valid()) return;
    const sample = button.textContent;
    if (sample.startsWith("가")) {
      if (!selected.endsWith("G") && selected !== "medialA") selected = "finalG";
    } else if (sample.startsWith("마")) selected = "finalM";
    else selected = "initialB";
    example(sample);
  });
  get("example").onclick = () => { if (valid()) example(device.roles[selected][3]); };
  get("restore").onclick = () => { write(previousTitle, true); text.focus(); };
  get("before").onclick = () => { view = view === "before" ? "result" : "before"; paint(); };
  get("mark").onclick = () => { mark = !mark; updateRole(); };
  get("reset").onclick = () => { state.edits = device.create().edits; change(); };
  scale.oninput = () => { state.edits[selected] = Number(scale.value) / 100; change(); };
  text.oninput = event => { if (!event.isComposing) write(text.value, true); };
  text.addEventListener("compositionend", () => write(text.value, true));
  preview.addEventListener("font-kku:render", () => { checkFit(); updateRole(); });
  document.fonts?.addEventListener("loadingdone", () => requestAnimationFrame(checkFit));

  // 편집 중인 문장은 주소에 넣지 않는다. 방문자가 직접 만든 주소에만 작업 설정이 담긴다.
  buttons("open", id => {
    if (!valid()) return;
    if (id === "code") {
      get("html").textContent = code();
      get("offline-status").hidden = true;
    }
    get(id).showModal();
  });
  buttons("close", (_, button) => button.closest("dialog").close());
  get("copy").onclick = () => valid() && copy(state.text, "꾸미기 전의 원문을 복사했어요.");
  get("copy-code").onclick = () => copy(get("html").textContent, "웹용 코드를 복사했어요.");
  get("save-offline").onclick = standalone;
  get("save-code").onclick = () => tools.download(new Blob([get("html").textContent], {type:"text/html;charset=utf-8"}), "폰꾸-제목.html");
  get("copy-tool").onclick = () => copy(shareAddress, "도구 주소만 복사했어요.");
  get("copy-result").onclick = async () => {
    if (!valid()) return;
    const current = version;
    try {
      const hash = await tools.pack("d1", device.read(state));
      if (current === version && get("share").open) await copy(shareAddress + hash, "내 문장과 설정을 담은 주소를 복사했어요.");
    } catch (error) { get("share").close(); say(error.message, true); }
  };
  if (local) {
    get("share").insertAdjacentHTML("afterbegin", '<p class="df-error">같은 폴더에서 여는 상대 주소를 복사해요. 다른 기기로는 작업 파일을 보내세요.</p>');
  }
  get("download").onclick = () => {
    if (valid()) tools.download(new Blob([JSON.stringify(state, null, 2)], {type:"application/json"}), "폰꾸-웹제목.json");
  };
  get("open").onclick = () => get("file").click();
  get("file").onchange = async () => {
    const file = get("file").files[0];
    if (!file) return;
    get("file").value = "";
    const current = ++version;
    try {
      if (file.size > 8192) throw new Error();
      const item = device.read(JSON.parse(await file.text()));
      if (version !== current) return;
      if (!confirm("지금 편집 중인 제목과 설정을 파일의 내용으로 바꿀까요?")) return;
      apply(item);
      say("작업을 열었어요.");
    } catch (_) {
      if (version === current) say("작업을 열지 못했어요. 이 도구에서 저장한 JSON 파일을 선택하세요.", true);
    }
  };

  const studio = get("studio");
  if (local) {
    studio.hidden = true;
    get("delivery").textContent = "파일로 열면 작업실이 설정을 받기 어려워요. 아래에서 작업을 저장하고, 사이트에서 이 도구로 다시 여세요.";
  } else if (hasStudio) {
    studio.href = "./font-studio.html?page=design#device";
    get("delivery").textContent = "같은 탭에서 작업실로 이어 가면 문장과 설정을 가져가요.";
    studio.onclick = event => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      if (!valid()) { event.preventDefault(); return; }
      if (!state.text.trim()) { event.preventDefault(); text.focus(); return say("옮길 제목을 먼저 입력해 주세요."); }
      try {
        sessionStorage.setItem("font-kku:device-handoff", JSON.stringify({...state, at:Date.now(), from:"device-font"}));
      } catch (_) {
        event.preventDefault();
        say("이 탭의 저장 공간을 쓸 수 없어요. 아래에서 작업을 저장해 주세요.", true);
      }
    };
  } else {
    studio.textContent = "작업실 열기 →";
    get("delivery").textContent = "이 버전의 작업실에는 설정이 이어지지 않아요. 아래에서 작업을 따로 저장하세요.";
  }

  async function load() {
    const current = ++version;
    try {
      const data = location.hash.startsWith("#from=") ? tools.receive()
        : location.hash ? await tools.unpack("d1") : device.create();
      if (current !== version) return;
      apply(device.read(data));
      if (location.hash.startsWith("#d1=")) say("전달받은 문장과 규칙을 이 기기에서 열었어요.");
    } catch (_) {
      if (current !== version) return;
      apply(device.create());
      warn("이 주소에서 작업을 열지 못했어요. 예문으로 시작합니다. 공유 주소 전체를 다시 확인해 주세요.");
    }
  }
  window.addEventListener("hashchange", load);
  load();
})();
