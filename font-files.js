/* 홈과 소개의 현재 그림 세트로 글꼴을 만든다. 버튼을 누르기 전에는 변환 모듈을 받지 않는다. */
(function () {
  "use strict";
  let loading;
  function exporter() {
    if (window.FontKkuExport) return Promise.resolve(window.FontKkuExport);
    if (!loading) loading = new Promise((resolve, reject) => {
      const tag = document.createElement("script");
      tag.src = "./lib/font-kku-export.js";
      tag.onload = tag.onerror = () => {
        loading = null;
        if (window.FontKkuExport) resolve(window.FontKkuExport);
        else {
          tag.remove();
          reject(new Error("font-kku-export.js"));
        }
      };
      document.head.append(tag);
    });
    return loading;
  }

  // 전체판과 문장판을 함께 설치할 수 있게 파일명·패밀리명·PostScript 이름을 함께 구분한다.
  function names({label, key, text}) {
    const title = (label || "").replace(/[^가-힣ㄱ-ㅎㅏ-ㅣa-z0-9 ]/gi, "").trim().slice(0, 14) || "내 글씨";
    let hash = 2166136261;
    for (let i = 0; i < key.length; i++) hash = Math.imul(hash ^ key.charCodeAt(i), 16777619);
    const id = (hash >>> 0).toString(16).padStart(8, "0");
    const variant = text === undefined ? " " : " 문장판 ";
    return {familyName:"폰꾸 " + title + variant + id, postscriptName:"FontKku-" + id};
  }

  const reasons = {
    EXPORT_NO_HANGUL: "내 문장에 한글을 넣거나 한글 전체를 선택해 주세요.",
    EXPORT_NO_GLYPHS: "그린 모양이 비어 있어요. 그림을 채운 뒤 다시 시도해 주세요.",
    EXPORT_SOURCE_CHANGED: "만드는 중 글꼴이나 스타일이 바뀌었어요. 다시 눌러 주세요.",
    EXPORT_JAMO_SET_NOT_LOADED: "그림 세트를 불러오지 못했어요. 글꼴을 다시 선택해 주세요."
  };

  function mount(node, {read, busy = () => {}}) {
    node.setAttribute("data-font-files", "");
    node.innerHTML = `
      <label class="ff-range">담을 글자
        <select data-ff-scope>
          <option value="all">한글 전체 · 11,172자</option>
          <option value="text">입력한 한글만</option>
        </select>
      </label>
      <div class="ff-buttons">
        <button type="button" data-ff-ttf>TTF 받기</button>
        <button type="button" data-ff-woff>WOFF 받기</button>
      </div>
      <div class="ff-work" hidden>
        <progress data-ff-progress max="100" value="0" aria-label="글꼴 파일 만들기"></progress>
        <span class="ff-percent" aria-hidden="true"></span>
        <button type="button" data-ff-cancel>취소</button>
      </div>
      <p data-ff-status role="status"></p>`;
    const find = selector => node.querySelector(selector);
    const scope = find("[data-ff-scope]"), ttf = find("[data-ff-ttf]"), woff = find("[data-ff-woff]");
    const work = find(".ff-work"), progress = find("progress"), percent = find(".ff-percent");
    const note = find("[data-ff-status]");
    woff.hidden = typeof CompressionStream !== "function";
    const events = new AbortController();
    let pending, cache, key;

    function source() {
      const {jamoSet, width, label, text, revision} = read();
      const selection = scope.value === "text" ? text || "" : undefined;
      return {
        jamoSet, width, label, text:selection,
        key:JSON.stringify([jamoSet, width, revision, selection, label])
      };
    }
    function running(value) {
      node.setAttribute("aria-busy", String(value));
      ttf.disabled = woff.disabled = scope.disabled = value;
      work.hidden = !value;
      busy(value);
    }
    function cancel(message) {
      if (!pending) return;
      pending = null;
      running(false);
      note.textContent = message;
    }
    function refresh() {
      const next = source();
      if (key === next.key) return next;
      key = next.key;
      cache = null;
      note.textContent = "";
      cancel(reasons.EXPORT_SOURCE_CHANGED);
      return next;
    }
    function showProgress(value) {
      progress.value = Math.round(value * 100);
      percent.textContent = progress.value + "%";
    }

    async function save(format) {
      if (pending) return;
      const current = refresh();
      if (!current.jamoSet) {
        note.textContent = reasons.EXPORT_NO_GLYPHS;
        return;
      }
      const job = {};
      pending = job;
      const active = () => pending === job && node.isConnected;
      const identity = names(current);
      running(true);
      showProgress(0);
      note.textContent = current.text === undefined ? "한글 전체를 만들고 있어요. 시간이 조금 걸려요." : "문장 속 한글을 만들고 있어요.";
      const root = document.createElement("div");
      try {
        const api = await exporter();
        if (!active()) return;
        if (!cache) {
          // 내보내기 모듈이 그리는 임시 글자에도 견본의 획 굵기를 물려준다.
          root.style.setProperty("--fy-element-width", current.width);
          document.body.append(root);
          const result = await api.exportFont({
            ...identity, root, jamoSet:current.jamoSet, text:current.text,
            onProgress(value) {
              // 작업을 닫거나 새로 시작하면 이전 묶음에서 멈춘다.
              if (!active()) throw new DOMException("Cancelled", "AbortError");
              showProgress(value);
            }
          });
          if (!active()) return;
          refresh();
          if (!active()) return;
          cache = result;
        }
        const {glyphs, missing, partial, skipped, verticalOverflow} = cache.report;
        if (missing.length || partial.length) {
          note.textContent = "빠진 글자 " + missing.length + "개, 획이 빠진 글자 " + partial.length +
            "개가 있어요. 그림을 확인한 뒤 다시 받아 주세요.";
          cache = null;
          return;
        }
        if (!cache[format]) {
          note.textContent = "이 브라우저에서는 TTF로 받아 주세요.";
          return;
        }
        const filename = identity.familyName.replaceAll(" ", "-") + "." + format;
        api.download(cache[format], filename);
        const count = current.text === undefined && glyphs === 11223
          ? "한글 11,172자와 자모 51자" : glyphs.toLocaleString("ko-KR") + "자";
        note.textContent = count + "를 담았어요." +
          (skipped.length ? " 한글 외 문자는 제외했어요." : "") +
          (verticalOverflow ? " 세로 범위를 넘는 " + verticalOverflow.count + "자 (" + verticalOverflow.examples.join(" ") +
            ")가 입력 칸에서 잘리는지 확인해 주세요." : "") +
          (format === "ttf" ? " 설치 후 글꼴 목록에서 ‘" + identity.familyName + "’를 찾으세요."
            : " 웹페이지의 @font-face에 " + filename + " 파일을 연결하세요.");
      } catch (error) {
        if (active()) note.textContent = reasons[error.code] || "글꼴 파일을 만들지 못했어요. 다시 시도해 주세요.";
      } finally {
        root.remove();
        if (job === pending) {
          pending = null;
          running(false);
        }
      }
    }

    const {signal} = events;
    ttf.addEventListener("click", () => save("ttf"), {signal});
    woff.addEventListener("click", () => save("woff"), {signal});
    scope.addEventListener("change", refresh, {signal});
    find("[data-ff-cancel]").addEventListener("click", () => cancel("글꼴 만들기를 취소했어요."), {signal});
    return {
      refresh,
      dispose() {
        events.abort();
        cancel("");
        cache = null;
        node.replaceChildren();
        node.removeAttribute("data-font-files");
      }
    };
  }
  window.FontKkuFiles = {mount};
})();
