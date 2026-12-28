/* 직접 저장한 조합만 이 브라우저에 남긴다(고치는 중인 조합은 font-mix.js가 그 탭에만 둔다). 저장 공간이 닫힌 견본 창에서도 JSON은 가져갈 수 있다. */
window.FontKkuMixLibrary = function (editor) {
  "use strict";

  const { current, load, rename, tell } = editor;
  const files = window.FontKkuMixFiles;
  const $ = id => document.getElementById(id);
  // 구판 조합실은 모르는 판이 하나라도 있으면 목록 전체를 열 수 없다.
  // unread는 읽지 못한 항목의 원문이다. 목록에 보이지 않지만 다음 저장 때 그대로 돌려 둔다.
  const classic = { key: "font-kku.mix.saved.v1", local: true, saved: [], unread: [] };
  const corrected = { key: "font-kku.mix.saved.v3", local: true, saved: [], unread: [] };
  const shelf = data => data.reading ? corrected : classic;
  const sandbox = window.origin === "null" && location.protocol !== "file:";
  const preset = data => window.FontKkuMix.presets.find(p => p.id === data.settings.preset);
  const title = data => data.name?.trim() || preset(data).name;
  let opening = 0;
  let exporting = 0;
  let session = 0;

  function explain() {
    const text = shelf(current()).local
      ? "이 브라우저에 저장합니다. 다른 기기에서도 쓰려면 편집 원본을 받아 두세요."
      : "이 창에서는 탭을 닫으면 저장한 조합이 사라집니다. 편집 원본을 복사해 두세요.";
    $("export").querySelector(".storage").textContent = text;
    $("library").querySelector(".storage").textContent = classic.local && corrected.local ? text :
      "저장 공간을 일부 읽지 못했습니다. 이 탭에만 있는 조합은 닫기 전에 편집 원본을 받아 두세요.";
  }

  function refresh() {
    for (const group of [classic, corrected]) {
      if (!group.local) { continue; }
      // 보정 도구를 아직 요청하지 않은 구판 편집기가 3판 원본을 손상된 기록으로 오인하지 않게 한다.
      if (group === corrected && !editor.readingReady()) { continue; }
      try {
        const list = JSON.parse(localStorage.getItem(group.key) ?? "[]");
        if (!Array.isArray(list)) { throw new Error(); }
        const saved = [];
        const unread = [];
        for (const source of list) {
          try {
            const data = files.parse(source);
            if (shelf(data) !== group) { throw new Error(); }
            saved.push(data);
          } catch (_error) { unread.push(source); }
        }
        group.saved = saved;
        group.unread = unread;
      } catch (_error) {
        // 낯선 파일이나 권한 오류가 있을 때 기존 기록을 덮어쓰지 않는다.
        group.local = false;
      }
    }
    explain();
  }

  function store(group, next) {
    if (group.local) {
      try { localStorage.setItem(group.key, JSON.stringify([...next.map(data => files.serialize(data)), ...group.unread])); }
      catch (_error) { group.local = false; }
    }
    group.saved = next;
    explain();
  }

  function openDoc(data) {
    load(data);
    $("library").close();
    tell(title(data) + " 조합을 열었습니다.");
  }

  function showSaved() {
    refresh();
    const list = $("saved");
    list.replaceChildren();
    const saved = [...corrected.saved, ...classic.saved];
    const unread = corrected.unread.length + classic.unread.length;
    if (!saved.length && !unread) {
      list.textContent = "아직 저장한 조합이 없습니다.";
      return;
    }
    if (unread) {
      const note = document.createElement("p");
      note.className = "note";
      note.textContent = "읽지 못한 조합이 " + unread + "개 있습니다. 지우지 않고 그대로 두었습니다. 새 판에서 저장한 조합이면 새 판에서 여세요.";
      list.append(note);
    }
    for (const data of saved) {
      const item = document.createElement("div");
      const open = document.createElement("button");
      const caption = document.createElement("small");
      open.textContent = title(data);
      const type = preset(data);
      const seed = type.group === "draw" ? " · " + data.settings.seed + "번" : "";
      const group = shelf(data);
      const edition = data.reading ? " · 3판 · " + editor.readingLabel(data.reading)
        : data.settings.edition === 1 ? " · 이전 모양" : " · 2판";
      caption.textContent = type.name + seed + edition + " · " + data.size + "px" +
        (group.local ? "" : " · 이 탭에만 저장") + "\n" + Array.from(data.text).slice(0, 38).join("");
      open.append(caption);
      open.onclick = () => openDoc(data);
      const remove = document.createElement("button");
      remove.textContent = "지우기";
      remove.setAttribute("aria-label", title(data) + " 지우기");
      remove.onclick = () => {
        if (!remove.hasAttribute("data-confirm")) {
          remove.textContent = "정말 지우기";
          remove.setAttribute("data-confirm", "");
          return;
        }
        refresh();
        const chosen = files.serialize(data);
        store(group, group.saved.filter(other => files.serialize(other) !== chosen));
        showSaved();
      };
      item.append(open, remove);
      list.append(item);
    }
  }

  async function prepareCopies() {
    const id = session;
    $("reading-library").textContent = "3판 사본을 준비하고 있습니다.";
    const ready = await editor.prepareReading();
    if (id !== session || !$("library").open) { return false; }
    $("reading-library").textContent = ready ? "" :
      "보정 도구를 불러오지 못했습니다. 3판 사본은 그대로 남아 있습니다. 연결을 확인하고 다시 열어 주세요.";
    return ready;
  }

  async function importText(source, request) {
    if (!editor.readingReady()) {
      let version;
      try { version = JSON.parse(source.replace(/^\uFEFF/, ""))?.version; }
      catch (_error) { /* 정식 검사에서 원본 오류를 안내한다. */ }
      if (version === 3 && (!await prepareCopies() || opening !== request)) { return; }
    }
    try { openDoc(files.parse(source)); }
    catch (error) { $("file-error").textContent = error.message; }
  }

  $("open-library").onclick = async () => {
    opening++;
    session++;
    $("file-error").textContent = "";
    $("reading-library").textContent = "";
    $("pasted").value = "";
    $("paste").open = false;
    showSaved();
    $("library").showModal();
    if (!editor.readingReady()) {
      let copies;
      try { copies = localStorage.getItem(corrected.key); }
      catch (_error) { return; }
      if (copies && copies !== "[]" && await prepareCopies()) { showSaved(); }
    }
  };
  $("file").onchange = async () => {
    const request = ++opening;
    const pending = () => opening === request && $("library").open;
    const file = $("file").files[0];
    $("file").value = "";
    if (!file) { return; }
    $("file-error").textContent = "";
    if (file.size > 128 * 1024) {
      $("file-error").textContent = "편집 원본으로 쓰기에는 파일이 큽니다. 자모 조합실의 JSON 파일을 골라 주세요.";
      return;
    }
    try {
      const source = await file.text();
      if (pending()) { importText(source, request); }
    } catch (_error) {
      if (pending()) { $("file-error").textContent = "파일을 읽을 수 없습니다."; }
    }
  };
  $("pasted").oninput = () => { opening++; };
  $("import").onclick = () => importText($("pasted").value, ++opening);

  // 내장판에서 긴 코드를 선택할 때만 모달 뒤의 접힌 이용 조건을 숨긴다.
  // .page:has(…)로 연결하면 Chromium이 입력 중에도 견본 전체의 스타일을 다시 계산한다.
  const terms = document.querySelector("details#license-link");
  function resetExport() {
    exporting++;
    $("manual-copy").hidden = true;
    $("manual-copy").value = "";
    if (terms) { terms.hidden = false; }
    $("outcome").textContent = "";
  }

  $("export").addEventListener("close", () => {
    if (!$("export").open) { resetExport(); }
  });
  $("name").oninput = resetExport;
  $("open-export").onclick = () => {
    refresh();
    resetExport();
    const data = current();
    const missing = data.reading && !window.FontKkuReading.available(data.reading);
    $("html").disabled = $("code").disabled = !!missing;
    $("edition-note").textContent = data.reading
      ? "3판 사본 · 2판 모양에 " + editor.readingLabel(data.reading) + " 설정과 " + data.size +
        "px 크기를 저장합니다. " + (missing ? "보정표가 없어 웹으로 내보낼 수 없습니다." :
          "원래 모양과 비교 중에도 선택한 설정을 내보냅니다.")
      : data.settings.edition + "판 원본 · 크기별 보정 없이 저장합니다.";
    $("name").value = title(data);
    $("export").showModal();
    $("name").select();
  };

  function snapshot() {
    const before = current();
    const name = $("name").value;
    // 새 화면은 조합 이름을 제안한다. 원본에서 빈 이름과 바깥 공백도 그대로 가져온다.
    const keep = before.name !== undefined && name === title(before);
    const data = { ...before, name: keep ? before.name : name.trim() || title(before) };
    const json = files.serialize(data);
    function accept() {
      if (!keep && (before.name !== undefined || data.name !== preset(before).name)) { rename(data.name); }
    }
    return { data, json, accept };
  }

  $("save").onclick = () => {
    try {
      resetExport();
      refresh();
      const { data, json, accept } = snapshot();
      const group = shelf(data);
      store(group, [data, ...group.saved.filter(other => files.serialize(other) !== json)]);
      accept();
      if (group.local) { editor.kept(); }
      $("outcome").textContent = "‘" + title(data) + "’ 조합을 " + (group.local ? "이 브라우저" : "이 탭") + "에 저장했습니다.";
    } catch (error) { $("outcome").textContent = error.message; }
  };

  async function copy(source, blocked, pending, original) {
    if (!blocked && navigator.clipboard) {
      try {
        await navigator.clipboard.writeText(source);
        if (!pending()) { return; }
        if (original) { editor.kept(); }
        $("outcome").textContent = "복사했습니다.";
        return;
      } catch (_error) { /* 아래에서 사용자가 직접 복사할 수 있게 한다. */ }
    }
    if (!pending()) { return; }
    $("outcome").textContent = blocked
      ? "견본 창에서는 파일을 받을 수 없습니다. 아래 내용을 복사하거나 내려받은 조합실을 열어 주세요."
      : "아래 선택한 내용을 직접 복사해 주세요.";
    const manual = $("manual-copy");
    if (terms && !terms.open) { terms.hidden = true; }
    manual.hidden = false;
    manual.value = source;
    manual.focus();
    manual.select();
  }

  for (const id of ["html", "code", "json", "copy-json"]) {
    $(id).onclick = async () => {
      const asPage = id === "html" || id === "code";
      const download = id === "json" || id === "html";
      resetExport();
      const request = exporting;
      const before = current();
      const pending = () => exporting === request && $("export").open && current() === before;
      $("outcome").textContent = "파일을 준비하고 있습니다.";
      try {
        const { data, json, accept } = snapshot();
        const source = asPage ? await files.buildPage(data, { fragment: id === "code" }) : json;
        if (!pending()) { return; }
        if (!download || sandbox) {
          await copy(source, sandbox && download, pending, !asPage);
          if (pending()) { accept(); }
          return;
        }
        const name = title(data).replace(/[<>:"/\\|?*\x00-\x1F]/g, "-") + (data.reading ? "-3판" : "");
        files.download(source, name + (asPage ? ".html" : ".font-kku-mix.json"),
          asPage ? "text/html;charset=utf-8" : "application/json;charset=utf-8");
        accept();
        if (!asPage) { editor.kept(); } // 웹페이지는 다시 고칠 수 있는 원본이 아니다
        $("outcome").textContent = "파일을 준비했습니다. 브라우저의 다운로드 목록을 확인하세요.";
      } catch (error) {
        if (pending()) { $("outcome").textContent = error.message; }
      }
    };
  }
};
