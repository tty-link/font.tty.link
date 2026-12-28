/* 공개 페이지(소개·사례·글꼴·문서) 공용 동작 — 복사 버튼, CDN 주소, 템플릿 내려받기.
 *
 * - [data-copy="<선택자>"]     그 요소의 textContent를 복사한다
 * - [data-copy-text="<글>"]    속성 값을 그대로 복사한다
 * - [data-copy-skill]          AI 설명서 전체(skills/font-kku-use/의 SKILL.md 목차와 그 표가 가리키는 주제
 *                              파일)를 한 글로 이어 복사한다 — 링크를 열 수 없는 AI에 통째로 붙여 넣는다.
 *                              읽지 못하면 CDN의 설명서를 새 탭으로 연다
 * - [data-template="<경로>"]   그 템플릿 HTML을 CDN 주소로 바꿔 복사한다
 *   [data-template-download]  함께 붙이면 복사 대신 파일로 내려받는다
 *
 * 저장소 안 페이지와 템플릿은 런타임을 상대 경로(`lib/font-kku.js`)로 불러 npm에 올리기 전의
 * 변경도 그대로 보여 준다. 밖으로 가져가는 코드는 toCdn()이 jsDelivr 주소로 바꾼다. 런타임은
 * jsDelivr 압축본 RUNTIME(`font-kku.min.js`)이다 — 런타임이 CSS·글꼴·확장도 `.min`으로 받는다(ADR-019 §2).
 * SKILL_PATH는 이 사이트가 직접 읽는 설명서 자리(배포 빌드가 lib/skill/로 옮긴다)이고, 프롬프트에 넣는
 * SKILL_URL은 font.tty.link의 최신 설명서다 — 문서는 npm 공개 없이 사이트로 고친다(ADR-022 §6, 2026-10-13).
 * 설명서 안의 코드 주소는 공개된 판(jsDelivr `@<버전>`)에 고정돼 있어 받는 코드와 어긋나지 않는다. */
(function () {
  "use strict";

  var CDN = "https://cdn.jsdelivr.net/npm/@tty.link/font-kku@0.1.8/";
  var SKILL_PATH = "skill/SKILL.md";
  var SKILL_URL = "https://font.tty.link/lib/skill/SKILL.md";
  /* 공개 사이트 — 사이트가 뿌리라 사례 템플릿은 SITE_URL + "examples/<파일>"이다(scripts/build.py). */
  var SITE_URL = "https://font.tty.link/";
  var SITE_ROOT = new URL("lib/", document.currentScript ? document.currentScript.src : location.href).href;
  /* 배포 빌드가 CDN을 사이트 lib/로 바꾸면(--base) 그곳에는 즉석 압축본이 없어 원본 이름을 쓴다. */
  var RUNTIME = CDN + (/^https:\/\/cdn\.jsdelivr\.net\//.test(CDN) ? "font-kku.min.js" : "font-kku.js");

  function fallbackCopy(text, button) {
    // 열린 대화 상자 밖의 요소는 선택할 수 없다. 요청이 시작된 창이 닫혔다면 다른 창의 선택을 건드리지 않는다.
    if (button && !button.isConnected) return false;
    var previous = document.activeElement;
    var root = button?.closest("dialog[open]") || previous?.closest("dialog[open]") || document.body;
    var area = document.createElement("textarea");
    area.value = text;
    area.setAttribute("readonly", "");
    area.style.position = "fixed";
    area.style.opacity = "0";
    area.style.inset = "0 auto auto 0";
    root.appendChild(area);
    try {
      area.focus({ preventScroll: true });
      area.select();
      return document.activeElement === area && document.execCommand("copy");
    } catch (error) {
      return false;
    } finally {
      area.remove();
      if (previous?.isConnected) previous.focus({ preventScroll: true });
    }
  }

  function flash(button, message) {
    if (!button) {
      return;
    }
    var label = button.getAttribute("data-label") || button.textContent;
    button.setAttribute("data-label", label);
    button.textContent = message;
    window.setTimeout(function () {
      button.textContent = label;
    }, 1600);
  }

  /* 비보안 문맥(http로 연 사내·tailnet 주소)에는 clipboard API가 없다 — execCommand로 폴백. */
  function copyText(text, button) {
    var manual = button?.closest("[data-copy-assist]")?.querySelector("[data-copy-manual]");
    if (manual) manual.hidden = true;
    function done(ok) {
      if (button && !button.isConnected) return;
      if (!ok && manual) {
        var field = manual.querySelector("textarea");
        field.value = text;
        manual.hidden = false;
        field.focus();
        field.select();
        return;
      }
      flash(button, ok ? "복사됨" : "복사 실패");
    }
    try {
      if (navigator.clipboard && navigator.clipboard.writeText && window.isSecureContext) {
        navigator.clipboard.writeText(text).then(function () { done(true); }, function () { done(fallbackCopy(text, button)); });
        return;
      }
    } catch (_) {
      // 브라우저 설정에 따라 클립보드 접근 자체가 막힐 수 있다.
    }
    done(fallbackCopy(text, button));
  }

  function download(name, text, button) {
    var blob = new Blob([text], { type: "text/html;charset=utf-8" });
    var link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = name;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(function () { URL.revokeObjectURL(link.href); }, 1000);
    flash(button, "내려받음");
  }

  /* 상대 경로 런타임과 확장(`lib/font-kku.js`, `../lib/font-kku-fx.js`, `lib/font-kku-looks.css`, `lib/profiles/x.css` …)을
   * CDN 주소로 바꾼다 — 가져간 HTML 한 장이 저장소 밖에서도 열리게. 런타임 `font-kku.js`만 RUNTIME으로 —
   * 직접 적은 CSS·확장은 이름 그대로 둔다(런타임이 받는 `.min`과 겹쳐 받지 않게). */
  function toCdn(html) {
    html = String(html);
    // 후보 꾸러미와 공개 꾸러미가 같은 번호일 때만 빌드가 이 표를 넣는다.
    // 스크립트의 입력값·본문·그림 이름까지 바꾸지 않고 글꼴 속성만 고친다.
    var tag = /<meta name="font-kku-copy-fonts" content="([a-z: -]+)">/.exec(html);
    if (tag) {
      var fonts = new Map(tag[1].split(" ").map(function (pair) { return pair.split(":"); }));
      html = html.replace(tag[0], "").replace(/ (data-fonts?|data-demo-font|font)="([a-z0-9 -]+)"/g, function (_, attr, value) {
        var list = value.split(" ").map(function (name) { return fonts.get(name) || name; });
        return " " + attr + '="' + Array.from(new Set(list)).join(" ") + '"';
      });
    }
    return html.replace(
      /((?:src|href)=["'])(?:\.\.\/)+(?:lib\/)?((?:font-kku(?:-fx|-ime|-export)?\.m?js)|(?:font-kku(?:-looks|-motion)?\.css)|(?:profiles\/[a-z0-9-]+\.(?:css|svg|jamo\.js)))(["'])/g,
      function (match, attr, file, quote) {
        return attr + (file === "font-kku.js" ? RUNTIME : CDN + file) + quote;
      });
  }

  /* SKILL.md(목차) 뒤에 목차 표가 가리키는 같은 폴더의 주제 파일을 차례대로 잇는다. */
  function skillBundle() {
    var dir = SITE_ROOT + SKILL_PATH.replace(/[^/]+$/, "");
    return fetchText(SITE_ROOT + SKILL_PATH).then(function (index) {
      var names = [];
      index.replace(/\[([a-z0-9-]+\.md)\]\(/g, function (match, name) {
        if (name !== "SKILL.md" && names.indexOf(name) < 0) {
          names.push(name);
        }
        return match;
      });
      return Promise.all(names.map(function (name) { return fetchText(dir + name); })).then(function (parts) {
        return [index].concat(parts.map(function (text, i) {
          return "\n\n---\n\n<!-- 파일: " + names[i] + " -->\n\n" + text;
        })).join("");
      });
    });
  }

  var localFiles = {};
  function localGallery(key) {
    if (!localFiles[key]) {
      localFiles[key] = new Promise(function (resolve, reject) {
        var script = document.createElement("script");
        script.src = "./examples/" + key.toLowerCase() + ".local.js";
        script.onload = function () { resolve(window["FontKkuLocal" + key]); };
        script.onerror = reject;
        document.head.append(script);
      }).catch(function (error) {
        delete localFiles[key];
        throw error;
      });
    }
    return localFiles[key];
  }

  function exampleIndex() {
    if (location.protocol === "file:") return localGallery("Index");
    return fetchText("./examples/index.json").then(JSON.parse);
  }

  function fetchText(path) {
    if (location.protocol === "file:" && /^\.\/examples\/[a-z0-9-]+\.html$/.test(path)) {
      return localGallery("Sources").then(function (sources) {
        if (typeof sources[path] !== "string") throw new Error(path);
        return sources[path];
      });
    }
    return fetch(new URL(path, location.href).href).then(function (response) {
      if (!response.ok) {
        throw new Error(String(response.status));
      }
      return response.text();
    });
  }

  document.addEventListener("click", function (event) {
    var target = event.target;
    if (!target || typeof target.closest !== "function") {
      return;
    }
    var button = target.closest("[data-copy]");
    if (button) {
      var source = document.querySelector(button.getAttribute("data-copy"));
      if (source) {
        copyText(source.textContent, button);
      }
      return;
    }
    button = target.closest("[data-copy-text]");
    if (button) {
      copyText(button.getAttribute("data-copy-text"), button);
      return;
    }
    button = target.closest("[data-copy-skill]");
    if (button) {
      skillBundle().then(function (text) {
        copyText(text, button);
      }, function () {
        window.open(SKILL_URL, "_blank", "noopener");
      });
      return;
    }
    button = target.closest("[data-template]");
    if (button) {
      var path = button.getAttribute("data-template");
      fetchText(path).then(function (text) {
        if (!button.isConnected) return;
        var html = toCdn(text);
        if (button.hasAttribute("data-template-download")) {
          download(path.split("/").pop(), html, button);
        } else {
          copyText(html, button);
        }
      }, function () {
        flash(button, "불러오기 실패");
      });
    }
  });

  // 작업실에서 한 번만 읽는다. 소개 페이지의 기존 요청에는 손글씨 설정을 넣지 않는다.
  function sendDrawing(cells, width, text, pen, cap) {
    try {
      window.localStorage.setItem("font-kku:studio-handoff", JSON.stringify({
        v: 1, from: pen ? "handwriting" : "landing", width: width, text: text, cells: cells, at: Date.now(),
        name: pen && pen.name, stroke: pen && pen.stroke,
        cap: !pen && (cap === "butt" || cap === "round") ? cap : undefined
      }));
      return true;
    } catch (_) {
      return false;
    }
  }

  window.FontKkuSite = {
    sendDrawing: sendDrawing,
    CDN: CDN,
    RUNTIME: RUNTIME,
    SKILL_URL: SKILL_URL,
    SITE_URL: SITE_URL,
    exampleIndex: exampleIndex,
    fetchText: fetchText,
    copyText: copyText,
    toCdn: toCdn,
    download: download,
    skillBundle: skillBundle
  };
})();
