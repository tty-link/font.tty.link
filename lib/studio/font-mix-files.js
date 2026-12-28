/* 자모 조합실 전용 조합 파일과 웹페이지. 편집 파일에는 문장과 조합법만 저장한다.
 * buildPage(value)는 HTML 문서를, buildPage(value, { fragment: true })는 본문에 붙일 조각을 만든다. */
(function (global, factory) {
  "use strict";
  if (typeof module === "object" && module.exports && typeof require === "function") {
    const fs = require("node:fs/promises");
    const path = require("node:path");
    module.exports = factory(global, require("../authoring/font-mix.js"), () => require("../authoring/reading-size.js"),
      file => fs.readFile(path.join(__dirname, "..", file), "utf8"));
    return;
  }

  // 가져가기 버튼을 누를 때는 currentScript가 없다. 설치한 스크립트를 기준으로 경로를 먼저 잡는다.
  const script = global.document.currentScript;
  const base = script && script.src ? new URL("../", script.src) : null;
  global.FontKkuMixFiles = factory(global, global.FontKkuMix, () => global.FontKkuReading, async file => {
    if (!base) {
      const files = global.FontKkuMixAssets;
      return files && Object.hasOwn(files, file) ? files[file] : null;
    }
    const response = await global.fetch(new URL(file, base), { redirect: "error" });
    return response.ok ? response.text() : null;
  });
})(typeof globalThis === "object" ? globalThis : this, function (global, Mix, getReading, read) {
  "use strict";

  const format = "font-kku-mix";
  const fields = ["format", "version", "name", "text", "settings", "size"];

  function documentData(value) {
    if (!value || typeof value.name !== "string" || value.name.length > 120 || Array.from(value.name).length > 60) {
      throw new TypeError("조합 이름은 60자 이내로 입력하세요.");
    }
    if (typeof value.text !== "string" || value.text.length > 240) {
      throw new TypeError("원문은 240칸(UTF-16) 이내로 입력하세요. 분해한 한글과 이모지는 여러 칸을 씁니다.");
    }
    if (value.settings === undefined) { throw new TypeError("조합 설정이 없습니다."); }
    const settings = Mix.normalize(value.settings);
    const doc = { name: value.name, text: value.text, settings, size: value.size };
    if (value.reading != null) {
      const Reading = getReading();
      if (!Reading) { throw new TypeError("크기별 보정 도구를 불러오지 못했습니다."); }
      if (settings.edition !== 2) { throw new TypeError("크기별 보정은 2판 모양을 바탕으로 씁니다."); }
      doc.reading = Reading.normalize(value.reading);
    }
    const min = doc.reading ? 12 : 20;
    if (!Number.isInteger(doc.size) || doc.size < min || doc.size > 120) {
      throw new TypeError("글자 크기는 " + min + "부터 120까지의 정수로 입력하세요.");
    }
    return doc;
  }

  function serialize(value) {
    const doc = documentData(value);
    // 3판부터 파일 판과 바탕 모양 판을 구분한다. 구판의 파일 구조와 필드 순서는 유지한다.
    if (doc.reading) { return JSON.stringify({ format, version: 3, ...doc }, null, 2) + "\n"; }
    const { edition: version, ...settings } = doc.settings;
    return JSON.stringify({ format, version, ...doc, settings }, null, 2) + "\n";
  }

  function parse(source) {
    let value;
    try {
      if (typeof source === "string") { value = JSON.parse(source.replace(/^\uFEFF/, "")); }
    } catch (_error) {
      throw new TypeError("조합 파일을 읽지 못했습니다. 저장한 원본을 확인하세요.");
    }
    if (!value || value.format !== format) { throw new TypeError("폰꾸 자모 조합실에서 저장한 조합 파일을 고르세요."); }
    if (![1, 2, 3].includes(value.version)) { throw new TypeError("이 버전의 조합 파일은 열 수 없습니다."); }
    const corrected = value.version === 3;
    if (Object.keys(value).some(key => !fields.includes(key) && !(corrected && key === "reading"))) {
      throw new TypeError("조합 파일에 알 수 없는 항목이 있습니다.");
    }
    if (!value.settings || typeof value.settings !== "object" || Array.isArray(value.settings) ||
        (corrected ? value.settings.edition !== 2 : Object.hasOwn(value.settings, "edition"))) {
      throw new TypeError("조합 파일의 설정을 확인하세요.");
    }
    if (corrected) {
      // 파일에 빠진 선택값을 현재 조합실의 기본값으로 바꾸면 다른 모양을 열 수 있다.
      const doc = documentData(value);
      if (!doc.reading || Object.keys(doc.reading).some(key => !Object.hasOwn(value.reading, key))) {
        throw new TypeError("3판 조합의 보정 설정이 빠졌습니다.");
      }
      return doc;
    }
    return documentData({ ...value, settings: { ...value.settings, edition: value.version } });
  }

  const baseStyles = [
    "font-kku.css", "profiles/sebul.css", "profiles/gothic.css", "profiles/jikgyeol.css",
    "studio/font-mix-fonts.css", "studio/font-mix-faces.css"
  ];
  const notices = ["LICENSE", "studio/font-mix-licenses.txt"];

  async function asset(file) {
    const source = await read(file).catch(() => null);
    if (typeof source !== "string" || !source.trim() || /^\s*<(?:!doctype|html)\b/i.test(source)) {
      throw new Error(file + " 파일을 읽지 못했습니다. 조합을 저장한 뒤 웹에서 다시 시도하세요.");
    }
    if (file.endsWith(".css")) {
      const css = source.replace(/\/\*[\s\S]*?\*\//g, "")
        .replace(/url\(\s*["']?data:font\/woff2;base64,[A-Za-z0-9+/=]+["']?\s*\)/gi, "");
      if (/@import\b|\burl\s*\(/i.test(css)) {
        throw new Error(file + " 파일이 외부 자료를 사용해 한 장으로 만들 수 없습니다.");
      }
    }
    return [file, source];
  }

  function text(s) {
    return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/\r/g, "&#13;");
  }

  function script(source) {
    return '<script data-autoload="false">\n' + source.replace(/<\/script/gi, "<\\/script") + "\n<\/script>";
  }

  /* 이 함수만 웹페이지 본문에 옮긴다. 한 문서에 여러 조합을 붙여도 자기 문장과 설정만 읽는다. */
  async function display(container, scope) {
    const host = container.querySelector("[data-mix-text]");
    const sentence = host.textContent;
    const note = container.querySelector("[data-mix-note]");
    try {
      const data = JSON.parse(container.querySelector("[data-mix-options]").textContent);
      const renderer = scope.FontKkuMixRenderer;
      const mix = scope.FontKkuMix;
      await renderer.ready();
      const missing = data.version === 3 && !scope.FontKkuReading?.available(data.reading);
      const plan = renderer.render(host, sentence, data.settings, { size: data.size, reading: missing ? null : data.reading });
      const used = new Set();
      if (mix.presets.some(p => p.id === plan.settings.preset && p.group === "solo")) {
        used.add(plan.settings.family);
      }
      for (const glyph of plan.glyphs) {
        for (const part of glyph.parts) {
          for (const id of part.pair || [part.source]) { used.add(id); }
        }
      }
      const devices = mix.fonts.filter(f => used.has(f.id) && ["system", "serif", "malgun", "apple"].includes(f.id));
      if (!devices.length && !missing) { return; }
      const messages = [];
      if (missing) { messages.push("보정표를 찾지 못해 원래 모양으로 표시합니다."); }
      if (devices.length) {
        messages.push("기기에 설치된 서체를 사용한 부분은 모양이 달라질 수 있습니다. (" + devices.map(f => f.name).join(" · ") + ")");
      }
      note.textContent = messages.join(" ");
    } catch (_error) {
      host.textContent = sentence;
      note.textContent = "글꼴 조합을 표시하지 못해 원문을 보여 드립니다.";
    }
    note.hidden = false;
  }

  async function buildPage(value, options = {}) {
    const { name, text: sentence, settings, size, reading } = documentData(value);
    if (reading && !getReading().available(reading)) {
      throw new TypeError("요청한 보정표가 없어 웹페이지를 만들 수 없습니다. 편집 원본을 받아 두세요.");
    }
    const styles = reading ? baseStyles.concat("studio/reading-mix.css", "studio/reading-lines.css") : baseStyles;
    const scripts = ["font-kku.js", "authoring/font-mix.js"];
    if (reading) { scripts.push("authoring/reading-size.js"); }
    scripts.push("authoring/font-mix-renderer.js");
    const files = Object.fromEntries(await Promise.all([...styles, ...scripts, ...notices].map(asset)));
    const css = styles.map(path => files[path]).join("\n").replace(/<\/style/gi, "\\3c /style");
    const config = JSON.stringify(reading ? { version: 3, size, settings, reading } : { size, settings }, null, 2)
      .replace(/</g, "\\u003c");
    // 1판 조각은 window에 먼저 설치된 표시기를 쓴다. 조각마다 동봉한 배정기와
    // 표시기를 한 쌍으로 실행해 붙이는 순서가 달라도 다른 판의 표시기를 쓰지 않게 한다.
    const scope = options.fragment ? "{ FontKku: window.FontKku }" : "window";
    const program = [
      "(function (globalThis, module) {",
      ...scripts.slice(1).map(path => files[path]),
      "if (!window.FontKkuMix) { window.FontKkuMix = globalThis.FontKkuMix; }",
      "(" + display.toString() + ")(document.currentScript.parentElement, globalThis);",
      "})(" + scope + ");"
    ].join("\n");
    const body = [
      // 잘라 쓴 모음의 보이지 않는 부분이 가로 스크롤을 만들지 않게 잉크 바깥 여백에서 자른다.
      '<div lang="ko" data-font-kku-mix' +
        (options.fragment ? ' style="overflow-x:clip;padding-inline:' + Math.ceil(size / 10) + 'px"' : '') + '>',
      '<!-- 아래 칸의 글을 바꾸면 같은 조합으로 새 문장을 씁니다. -->',
      '<div data-mix-text>' + text(sentence) + '</div>',
      '<p data-mix-note hidden></p>',
      '<script type="application/json" data-mix-options>' + config + '<\/script>',
      '<style>',
      '[data-font-kku-mix]{min-width:0;overflow-wrap:anywhere}',
      '[data-font-kku-mix]>[data-mix-text]:not(.fkk-mix){white-space:pre-wrap}',
      '[data-font-kku-mix]>p,[data-font-kku-mix]>details{margin:1.5rem 0 0;font:14px/1.6 system-ui,sans-serif}',
      '[data-font-kku-mix]>details summary{cursor:pointer}',
      '[data-font-kku-mix]>details pre{white-space:pre-wrap}',
      css, '</style>',
      script(files[scripts[0]]),
      script(program),
      '<details' + (options.fragment ? ' hidden' : '') + '><summary>폰꾸와 서체의 출처 및 이용 조건</summary>',
      '<pre>폰꾸 · https://font.tty.link/\n\n' + text(files[notices[0]]) + '\n' + text(files[notices[1]]) + '</pre>',
      '</details>', '</div>', ''
    ].join("\n");
    if (options.fragment) { return body; }
    return [
      '<!doctype html>', '<html lang="ko">', '<head>', '<meta charset="utf-8">',
      '<meta name="viewport" content="width=device-width,initial-scale=1">',
      '<title>' + text(name || "폰꾸 자모 조합실") + '</title>',
      '<style>body{margin:0}main{overflow-x:clip;padding:clamp(16px,6vw,80px);color:#151f22;background:white}</style>',
      '</head>', '<body>', '<main>', body, '</main>', '</body>', '</html>', ''
    ].join("\n");
  }

  function download(content, filename, mime) {
    const link = global.document.createElement("a");
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    link.href = url;
    link.download = filename;
    global.document.body.appendChild(link);
    try { link.click(); }
    finally {
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 0);
    }
  }

  return Object.freeze({ serialize, parse, buildPage, download });
});
