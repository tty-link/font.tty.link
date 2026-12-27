/* 만들기 도구에서 입력한 글과 공유 주소는 따로 관리한다. 주소는 복사를 누를 때만 만든다. */
(function () {
  "use strict";

  const el = id => document.getElementById(id);
  const tools = window.KkuTools;
  const site = window.FontKkuSite;

  function check(condition, message = "알 수 없는 설정이 있어요. 원래 주소나 파일을 확인해 주세요.") {
    if (!condition) throw new TypeError(message);
  }

  function string(value, limit) {
    check(typeof value === "string" && value.length <= limit);
    return value;
  }

  function oneOf(value, values) {
    check(values.includes(value));
    return value;
  }

  function html(text) {
    return text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
  }

  function documentCode({ title, css = "", assets = [], fonts = "sebul", addons = "", script = "", content, tail = "" }) {
    // assets, css, script에는 페이지에서 정한 이름과 값만 들어간다. 문장은 html()로 이스케이프한다.
    const load = assets.map(id => `<script src="${site.CDN}profiles/${id}.jamo.js"></script>`);
    return [
      "<!doctype html>",
      '<html lang="ko">',
      '<meta charset="utf-8">',
      '<meta name="viewport" content="width=device-width, initial-scale=1">',
      `<title>${html(title)}</title>`,
      `<script src="${site.RUNTIME}" data-fonts="${fonts}"${addons ? ' data-addons="' + addons + '"' : ""}></script>`,
      ...load,
      "<style>",
      "  body { margin: 0; padding: 8vw; color: #192c25; background: #fffdf7; overflow-wrap: anywhere; }",
      "  h1 { margin: 0; font: inherit; line-height: 1.45; isolation: isolate; white-space: pre-wrap; }",
      css,
      "</style>",
      script ? `<script>\n${script}\n</script>` : "",
      `<h1>${content}</h1>`,
      tail,
      "</html>"
    ].filter(Boolean).join("\n");
  }

  let timer;
  function say(message, error = false) {
    const note = el("cr-feedback");
    clearTimeout(timer);
    note.classList.toggle("cr-error", error);
    note.textContent = message;
    if (message && !error) timer = setTimeout(() => { note.textContent = ""; }, 3900);
  }

  function action(id, run) {
    el(id).addEventListener("click", async () => {
      try { await run(); }
      catch (error) {
        const storage = ["SecurityError", "QuotaExceededError"].includes(error.name);
        say(storage ? "이 탭에서 내용을 전달할 수 없어요. 편집 원본을 JSON 파일로 받아서 옮겨 주세요." : error.message, true);
      }
    });
  }

  async function copy(text, label) {
    check(text.trim(), "복사할 글을 먼저 입력해 주세요.");
    const ok = await tools.copy(text);
    if (!ok) {
      const manual = el("cr-manual");
      manual.value = text;
      el("cr-dialog").showModal();
      manual.select();
    } else {
      say(document.documentElement.lang === "en" ? "Copied." : label + " 복사했어요.");
    }
  }

  function codePanel(readCode, filename) {
    const panel = el("cr-code");
    const code = () => {
      check(el("cr-text").value.trim(), "문구를 입력해 주세요.");
      return readCode();
    };
    action("cr-copy-code", () => copy(code(), "HTML 코드를"));
    action("cr-save-code", () => tools.download(new Blob([code()], {type:"text/html;charset=utf-8"}), filename));
    panel.addEventListener("toggle", () => { if (panel.open) el("cr-snippet").textContent = readCode(); });
    return () => { if (panel.open) el("cr-snippet").textContent = readCode(); };
  }

  function jsonDownload(data, name) {
    const safeName = name.replace(/[^\w가-힣ㄱ-ㅎㅏ-ㅣ-]+/g, "-").slice(0, 60) || "font-kku";
    const file = new Blob([JSON.stringify(data, null, 2)], {type:"application/json"});
    tools.download(file, safeName + ".json");
  }

  // 처음 직접 쓰는 사람에게만 예문 전체를 선택해 준다. 전달된 원문이나 편집 중인 글은 건드리지 않는다.
  function sampleField(field) {
    let example = true;
    field.addEventListener("focus", () => { if (example && field.value === field.defaultValue) field.select(); }, {once:true});
    field.addEventListener("input", () => { example = false; }, {once:true});
    return () => { example = false; };
  }

  function start({ prefix, read, restore, receive, scope, alternate, resume, english = false }) {
    window.FontKkuDemo.renderNav("apps");
    const clearExample = sampleField(el("cr-text"));
    const url = new URL(location.href);
    url.hash = url.search = "";
    el("cr-share-scope").textContent = scope();
    action("cr-open-share", () => {
      const panel = el("cr-share");
      panel.open = true;
      panel.querySelector("summary").focus({preventScroll:true});
      panel.scrollIntoView({block:"center"});
    });
    action("cr-copy-tool", () => copy(url.href, "도구 주소만"));
    action("cr-copy-result", async () => {
      const hash = await tools.pack(alternate?.active() ? alternate.prefix : prefix, read());
      await copy(url.href + hash, "공유 주소를");
    });
    const shell = document.querySelector(".cr-page");
    const reset = () => {
      el("cr-share-scope").textContent = scope();
      if (el("cr-feedback").textContent) say("");
    };
    shell.addEventListener("input", reset);
    shell.addEventListener("change", reset);
    el("cr-share").addEventListener("toggle", reset);
    let revision = 0;
    async function open() {
      const hash = location.hash;
      const version = ++revision;
      const key = alternate && hash.startsWith("#" + alternate.prefix + "=") ? alternate.prefix : prefix;
      if (!hash.startsWith("#from=") && !hash.startsWith("#" + key + "=")) return;
      try {
        const from = hash.startsWith("#from=");
        const data = from ? tools.receive() : await tools.unpack(key, hash);
        if (version !== revision || hash !== location.hash) return;
        if (from) {
          check(receive, "이 페이지에서 이어 쓸 수 없는 내용이에요.");
          receive(data);
        } else {
          restore(data, key);
        }
        clearExample();
        reset();
        if (english) say(from ? "Opened the text from this tab." : "Opened a copy of the shared result.");
        else say(from ? "이 탭에서 보낸 내용을 열었어요." : "공유한 내용을 열었어요. 여기서 바꿔도 원래 주소는 그대로예요.");
      } catch (error) {
        if (version === revision) say(error.message, true);
      }
    }
    window.addEventListener("hashchange", open);
    const previous = resume && tools.takeReturn();
    if (previous) {
      try { resume(previous); clearExample(); reset(); }
      catch (error) { say(error.message, true); }
      shell.dataset.ready = "true";
    } else {
      open().finally(() => { shell.dataset.ready = "true"; });
    }
  }

  window.KkuCreative = Object.freeze({ el, check, string, oneOf, html, documentCode, say, action, copy, codePanel, jsonDownload, sampleField, start });
})();
