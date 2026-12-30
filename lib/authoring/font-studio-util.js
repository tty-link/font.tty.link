/* font-studio-util.js — 작업실·제작 모델이 함께 쓰는 작은 도구와 표 (PLAN-STUDIO-002 S6 '공용 유틸로 중복 줄이기')
 *
 * 전에는 모듈마다 손으로 적은 사본이었다(작업실 비판 검토 2026-10-18 §5). 여기 하나만 고친다.
 * - 자료 도구: clone(JSON 사본) · isObject · utf8Length · stableJson(키 차례를 고정한 JSON 글) · fnv1a(32비트 16진 8자) · hashPair(FNV-1a와 djb2 xor 짝)
 * - 한글 표: CHO·JUNG·JONG(호환 자모, 종성은 받침 없음 칸 없이 27자) · compose·decompose(완성형 음절) · josa(이름 뒤 조사) · isSvgSheet(자소판의 SVG 원문) · actorName(행위자 이름) · ROLE_LABELS(역할 이름)
 * - 디자인 영향: IMPACT_EFFECTS(심각한 차례) · IMPACT_TEXT(화면 말) — 디자인 규칙 impactOf와 편집 기록
 * - 그릴 단계: STAGE_ORDER · STAGE_NAMES · STAGE_JAMO(spec/authoring-stages.json — 시험이 대조한다)
 * - 글꼴 CSS 계층: LAYERS 등(spec/css-variables.json — 린트 생성 요약 DIGEST와 시험이 대조한다)
 * - 파생 글꼴 바탕 구간: DERIVED_BEGIN·DERIVED_END · derivedSection(글)
 * - 화면: previewSegments(표시할 글자의 원문과 위치) · element(태그, 클래스, 글) · download(이름, 글|Blob, 형식) — 문서가 있을 때만 · readFlag·writeFlag(켬·끔 기억)
 *
 * 해시·JSON 글은 저장되는 값(판 번호·지문·규칙 id)을 만든다. 글자 하나라도 바꾸면 저장한 기록과 어긋나니 고치지 않는다.
 * 런타임(font-kku.js)과 렌더러는 이 파일을 쓰지 않는다. 브라우저(window.FontStudioUtil)와 Node(require) 공용, 다른 authoring
 * 파일보다 먼저 싣는다.
 */
(function (global) {
  "use strict";

  // ── 자료 도구 ──────────────────────────────────────────────────────────

  /* 파일의 문장과 비교 문구는 한도와 정규화 방식이 다르다. 표시할 글자의 경계만 함께 찾는다.
   * 원문의 UTF-16 위치를 그대로 주고, 필요한 앞부분만 읽으면 멈출 수 있게 한다. */
  var previewCtor, previewSplitter;
  function previewSegments(text) {
    var ctor = typeof Intl !== "undefined" && typeof Intl.Segmenter === "function" ? Intl.Segmenter : null;
    if (!ctor) { return basicSegments(text); }
    if (previewCtor !== ctor) {
      previewSplitter = new ctor("ko");
      previewCtor = ctor;
    }
    return previewSplitter.segment(text);
  }

  // 분절기가 없어도 한글 첫가끝·결합 부호·흔한 이모지·국기는 표시 한도에서 끊지 않는다.
  function joinedLetter(last, next, units) {
    if (last === "\r" && next === "\n") { return true; }
    if (/[\r\n]/.test(last + next)) { return false; }
    if (last === "\u200d" || /[\p{M}\u200c\u200d\uff9e\uff9f\u{1f3fb}-\u{1f3ff}\u{e0020}-\u{e007f}]/u.test(next)) { return true; }
    var flag = /^[\u{1f1e6}-\u{1f1ff}]$/u;
    if (units === last.length && flag.test(last) && flag.test(next)) { return true; }
    var first = /[\u1100-\u115f\ua960-\ua97c]/, vowel = /[\u1160-\u11a7\ud7b0-\ud7c6]/, end = /[\u11a8-\u11ff\ud7cb-\ud7fb]/;
    if (first.test(last)) { return first.test(next) || vowel.test(next) || /[가-힣]/.test(next); }
    if (/[가-힣]/.test(last)) { last = last.normalize("NFD").slice(-1); }
    return vowel.test(last) ? vowel.test(next) || end.test(next) : end.test(last) && end.test(next);
  }

  function* basicSegments(text) {
    // 긴 결합 부호를 매번 문자열에 붙여 다시 읽지 않는다. 마지막 코드 포인트와 범위만 갖고 있다가 한 번 자른다.
    var last = "", begin = 0, end = 0;
    for (var point of text) {
      if (last && !joinedLetter(last, point, end - begin)) {
        yield { segment: text.slice(begin, end), index: begin };
        begin = end;
      }
      end += point.length;
      last = point;
    }
    if (last) { yield { segment: text.slice(begin, end), index: begin }; }
  }

  /* JSON으로 옮길 수 있는 값의 깊은 사본. undefined·null은 그대로 */
  function clone(value) {
    return value === undefined || value === null ? value : JSON.parse(JSON.stringify(value));
  }

  /* 배열이 아닌 객체(null 빼고) */
  function isObject(value) {
    return Boolean(value) && typeof value === "object" && !Array.isArray(value);
  }

  /* 검수 환경과 글꼴 묶음에서 같은 이름으로 굵기·기울임을 구별한다. */
  function deviceFontId(source) {
    return source.family.trim() + (source.weight ? ":" + source.weight : "") +
      (source.style && source.style !== "normal" ? ":" + source.style : "");
  }

  function exportSetWarning(set) {
    if (!set || !set.status) { return ""; }
    var name = "그림 세트 ‘" + set.requested + "’";
    if (set.status === "JAMO_SET_UNUSED") { return name + "에서 이번 파일에 쓴 그림이 없습니다."; }
    if (set.status === "JAMO_SET_OVERRIDDEN_BY_DESIGN") { return name + " 대신 디자인에서 고른 재료를 썼습니다."; }
    return name + "의 칸이 맞지 않아 글꼴의 기본 재료를 썼습니다.";
  }

  /* UTF-8 바이트 수(글 크기 한도) — 짝 없는 앞 대리 문자가 끝에 오면 3바이트로 센다 */
  function utf8Length(text) {
    var bytes = 0;
    for (var index = 0; index < text.length; index += 1) {
      var code = text.charCodeAt(index);
      if (code < 0x80) {
        bytes += 1;
      } else if (code < 0x800) {
        bytes += 2;
      } else if (code >= 0xd800 && code <= 0xdbff && index + 1 < text.length) {
        bytes += 4;
        index += 1;
      } else {
        bytes += 3;
      }
    }
    return bytes;
  }

  /* 키를 사전 차례로 늘어놓은 JSON 글 — 같은 자료면 같은 글. undefined는 null로 적는다(키를 빼지 않는다) */
  function stableJson(value) {
    if (Array.isArray(value)) {
      return "[" + value.map(stableJson).join(",") + "]";
    }
    if (value && typeof value === "object") {
      return "{" + Object.keys(value).sort().map(function (key) {
        return JSON.stringify(key) + ":" + stableJson(value[key]);
      }).join(",") + "}";
    }
    return JSON.stringify(value === undefined ? null : value);
  }

  /* FNV-1a 32비트, 16진 8자(앞을 0으로 채움). 암호 해시가 아니다 — 바뀜을 가리는 짧은 지문 */
  function fnv1a(text) {
    var hash = 0x811c9dc5;
    for (var index = 0; index < text.length; index += 1) {
      hash ^= text.charCodeAt(index);
      hash = Math.imul(hash, 0x01000193) >>> 0;
    }
    return ("0000000" + hash.toString(16)).slice(-8);
  }

  /* 두 해시 짝 [FNV-1a 16진, djb2-xor 16진](앞 0 없음) — 판 번호(contentRev)·묶음 지문·검수 지문이 이 짝으로 글을 만든다 */
  function hashPair(text) {
    var a = 2166136261;
    var b = 5381;
    for (var i = 0; i < text.length; i += 1) {
      var code = text.charCodeAt(i);
      a = Math.imul(a ^ code, 16777619);
      b = Math.imul(b, 33) ^ code;
    }
    return [(a >>> 0).toString(16), (b >>> 0).toString(16)];
  }

  // ── 한글 표 ────────────────────────────────────────────────────────────

  var CHO = "ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ";
  var JUNG = "ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ";
  var JONG = "ㄱㄲㄳㄴㄵㄶㄷㄹㄺㄻㄼㄽㄾㄿㅀㅁㅂㅄㅅㅆㅇㅈㅊㅋㅌㅍㅎ";
  var ROLE_LABELS = Object.freeze({ initial: "초성", medial: "중성", final: "종성", standalone: "낱자" });

  /* 고정 배치(세벌식·직결식)는 합자 모음을 조각 둘로 찍는다. 통째로(direct) 그리는 규칙은 런타임이 받지 않는다(DESIGN_FIXED_COMPOUND) */
  var FIXED_LAYOUTS = Object.freeze(["sebul-cases-v1", "sebul-fixed-v1"]);
  function fixedCompound(design, jamo, role, method) {
    var layout = isObject(design) && isObject(design.layout) ? design.layout.profile : null;
    return method === "direct" && FIXED_LAYOUTS.indexOf(layout) >= 0 && typeof jamo === "string" && jamo.length === 1 &&
      "ㅘㅙㅚㅝㅞㅟㅢ".indexOf(jamo) >= 0 && (!role || role === "medial");
  }
  /* 디자인을 바꾸기 전·후 영향(디자인 규칙 impactOf와 편집 기록) — 심각한 것부터 */
  var IMPACT_EFFECTS = Object.freeze(["error", "primitive", "lost-original", "degraded", "source-changed", "changed"]);
  var IMPACT_TEXT = Object.freeze({
    error: "오류",
    primitive: "원소로 떨어짐",
    "lost-original": "그린 원본을 잃음",
    degraded: "덜 그려짐",
    "source-changed": "소스 바뀜",
    changed: "바뀜"
  });

  /* 조합용 자모(초 U+1100 · 중 U+1161 · 종 U+11A8) → 호환 자모. 호환 자모는 그대로 */
  function compatJamo(text) {
    var code = text ? text.charCodeAt(0) : 0;
    if (code >= 0x1100 && code < 0x1100 + CHO.length) {
      return CHO[code - 0x1100];
    }
    if (code >= 0x1161 && code < 0x1161 + JUNG.length) {
      return JUNG[code - 0x1161];
    }
    if (code >= 0x11A8 && code < 0x11A8 + JONG.length) {
      return JONG[code - 0x11A8];
    }
    return text || "";
  }

  /* 완성형 음절 한 글자 → { initial, medial, final(없으면 null) }, 아니면 null */
  function decompose(syllable) {
    var code = syllable && syllable.length === 1 ? syllable.charCodeAt(0) - 0xAC00 : -1;
    if (!(code >= 0 && code < 11172)) {
      return null;
    }
    return { initial: CHO[Math.floor(code / 588)], medial: JUNG[Math.floor((code % 588) / 28)], final: code % 28 ? JONG[code % 28 - 1] : null };
  }

  /* 호환 자모 셋 → 완성형 음절(받침 없으면 final을 비운다). 표에 없는 자모를 주면 엉뚱한 글자가 나오니 부르는 쪽이 고른다 */
  function compose(initial, medial, final) {
    return String.fromCharCode(0xAC00 + (CHO.indexOf(initial) * 21 + JUNG.indexOf(medial)) * 28 + (final ? JONG.indexOf(final) + 1 : 0));
  }

  /* 자소판의 SVG 원문인가. 그림(<img>·url())으로만 쓰므로 안의 스크립트는 돌지 않고 바깥 자원도 읽지 않는다 */
  var SVG_LIMIT = 4000000;
  function isSvgSheet(text) {
    return typeof text === "string" && text.length <= SVG_LIMIT && /^\uFEFF?\s*<(?:svg[\s>]|\?xml\s|!--)/.test(text) && text.indexOf("<svg") >= 0;
  }

  /* 이름 뒤에 맞는 조사를 붙인다 — josa("도장", "을/를") → "도장을". 받침이 있을 때의 꼴을 앞에 적는다. 한글·호환 자모·숫자는 읽는
   * 소리로, 확장자와 영어 낱말은 흔히 읽는 소리로 어림한다(chalk.svg는, my.json을). 괄호와 따옴표는 건너뛴다 */
  function josa(name, pair) {
    var text = String(name === undefined || name === null ? "" : name);
    var forms = pair.split("/");
    var word = text.replace(/[^0-9A-Za-z\u3131-\u3163\uac00-\ud7a3]+$/, "");
    var last = word.slice(-1);
    var code = last.charCodeAt(0);
    var batchim = false;
    var rieul = false;
    if (code >= 0xAC00 && code < 0xAC00 + 11172) {
      batchim = (code - 0xAC00) % 28 > 0;
      rieul = (code - 0xAC00) % 28 === 8;
    } else if (code >= 0x3131 && code <= 0x314E) { // 기역 … 히읗. 리을만 ㄹ로 끝난다
      batchim = true;
      rieul = last === "ㄹ";
    } else if (/[0-9]/.test(last)) {
      batchim = "013678".indexOf(last) >= 0;
      rieul = "178".indexOf(last) >= 0;
    } else if (/\.(?:css|svg|png|ttf|otf|woff2?|js|html|txt|md)$/i.test(word)) {
      batchim = false;
    } else if (/[a-z]/i.test(last)) {
      batchim = /[lmn]$|ng$|[aeiou][bckpt]$|ic$|th$/i.test(word);
      rieul = /l$/i.test(word);
    }
    return text + (forms[0] === "으로" ? (batchim && !rieul ? "으로" : "로") : forms[batchim ? 0 : 1]);
  }

  /* 행위자를 화면의 말로 — 저장 창구는 { kind: "human" | "agent", id }를, 호스트의 창구 객체는 이름 글을 보내기도 한다. 없으면 "" */
  function actorName(actor) {
    if (!actor || typeof actor !== "object") {
      return typeof actor === "string" ? actor : "";
    }
    var id = typeof actor.id === "string" ? actor.id : "";
    return (actor.kind === "agent" ? "에이전트 " + id : id || (actor.kind === "human" ? "사람" : "")).trim();
  }

  // ── 그릴 단계(원형 8 → 기본 24 → 확장 40) ──────────────────────────────

  var STAGE_ORDER = Object.freeze(["origin8", "basic24", "full40"]);
  var STAGE_NAMES = Object.freeze({ origin8: "원형 8", basic24: "기본 24", full40: "확장 40" });
  var STAGE_JAMO = Object.freeze({
    origin8: "ㄱㄴㅁㅅㅇㆍㅡㅣ",
    basic24: "ㄱㄴㄷㄹㅁㅂㅅㅇㅈㅊㅋㅌㅍㅎㅏㅑㅓㅕㅗㅛㅜㅠㅡㅣ",
    full40: CHO + JUNG
  });

  // ── 글꼴 CSS 계층(ADR-008 §9, 고정 글꼴 모양 ADR-030 §2) ───────────────

  var LAYERS = Object.freeze(["font-kku.font", "font-kku.jamo", "font-kku.context"]);
  var SHAPE_LAYERS = Object.freeze(["font-kku.shape", "font-kku.tune"]);
  var LAYER_STATEMENT = "@layer " + LAYERS.join(", ") + ";";
  var TUNE_STATEMENT = "@layer " + LAYERS.concat(SHAPE_LAYERS).join(", ") + ";";

  // ── 글꼴 id ──

  /* 런타임이 글꼴 파일을 찾을 때 받는 이름과 같다(font-kku.js SCRIPT_LOADER_FONT_NAME). 게시 검사와 저장 창구(devsite)도 이 규칙이다. */
  var FONT_ID = /^[a-z0-9][a-z0-9-]*$/;

  function isFontId(value) {
    return typeof value === "string" && FONT_ID.test(value);
  }

  /* 규칙 밖의 이름을 저장할 이름으로 — 대문자는 런타임처럼 소문자로 읽고 나머지 글자는 '-'로 바꾼다. */
  function fontIdOf(value) {
    var id = String(value === undefined || value === null ? "" : value).toLowerCase().replace(/[^a-z0-9-]+/g, "-").replace(/^-+|-+$/g, "");
    return id || "font";
  }

  // ── 그리는 모양이 바뀐 판 ──

  /* after: 앞 모양으로 그린 마지막 공개판. layouts: 그 뒤에 올린 배치 판(번호가 같은 개발판을 가른다). what: 원소 획에서 달라지는 것.
   * sprite: 글꼴 CSS에 이 이름(uses)이 있으면 앞 코어가 그 값을 몰라 그림 자소가 달라지는 것.
   * 그리는 모양이 같은 판 사이에는 적지 않는다. */
  var LOOK_CHANGES = Object.freeze([
    Object.freeze({ after: "0.1.7", layouts: Object.freeze({ "sebul-cases-v1": 2, "sebul-fixed-v1": 4 }), what: "ㅎ과 작은 글씨의 획",
      sprite: Object.freeze({ uses: "--fy-sprite-em", what: "좁은 자리의 획 굵기" }) })
  ]);

  /* 판 번호 견주기 → 음수·0·양수. 판 번호가 아니면 NaN. 후보판(-rc.1)은 그 번호의 정식판보다 앞이다. */
  function compareVersions(a, b) {
    var left = /^(\d+)\.(\d+)\.(\d+)(-.+)?$/.exec(String(a || "")), right = /^(\d+)\.(\d+)\.(\d+)(-.+)?$/.exec(String(b || ""));
    if (!left || !right) { return NaN; }
    for (var index = 1; index < 4; index += 1) {
      if (left[index] !== right[index]) { return Number(left[index]) - Number(right[index]); }
    }
    return (left[4] ? 0 : 1) - (right[4] ? 0 : 1);
  }

  /* saved(글꼴 묶음의 manifest 또는 { runtime: { version } })를 저장한 뒤 달라진 것 → [what] */
  function looksChangedSince(saved, running) {
    var version = saved && saved.runtime && saved.runtime.version;
    var layouts = saved && saved.layouts || {};
    return LOOK_CHANGES.filter(function (change) {
      if (!(compareVersions(version, change.after) <= 0)) { return false; }
      var known = Object.keys(change.layouts).filter(function (name) { return layouts[name] !== undefined; });
      return known.length ? known.some(function (name) { return Number(layouts[name]) < change.layouts[name]; }) : version !== running;
    }).map(function (change) { return change.what; });
  }

  /* 원소 획은 코어가 그린다. 그림 자소와 기기 글꼴의 모양은 파일이 담은 CSS와 그림이 정한다. */
  function drawsStrokes(host) { return Boolean(host.querySelector('[part~="element"]')); }

  // ── 굵기를 바꾸는 값(굵기·획 두께·획 넓힘)을 재료가 받는가 ─────────────────
  /* 정본은 spec/materials.json의 thickness다(tests/studio_f/util.test.js가 대조한다). 값의 뜻도 거기에 있다 */
  var THICKNESS = Object.freeze({
    element: Object.freeze({ weight: "no", stroke: "corrections", dilate: "no" }),
    svg: Object.freeze({ weight: "no", stroke: "corrections", dilate: "no" }),
    device: Object.freeze({ weight: "yes", stroke: "yes", dilate: "no" }),
    plain: Object.freeze({ weight: "yes", stroke: "yes", dilate: "no" }),
    sprite: Object.freeze({ weight: "no", stroke: "no", dilate: "unmasked" }),
    vector: Object.freeze({ weight: "no", stroke: "no", dilate: "no" })
  });
  var CORRECTION = /^--fy-(?:jamo|case|ctx|syl)-/;

  /* 이 자모를 지금 그린 재료. 일부 자모만 담은 세트·자소판은 자모마다 다르다 */
  function nodeMaterial(node, host) {
    var data = host.dataset;
    if (data.fyMaterial === "sprite" || data.fyMaterial === "vector") {
      return node.dataset.fyVectorCell !== undefined ? "vector"
        : (data.fySpriteKinds || "").split(" ").indexOf(node.dataset.spriteJamoKind) >= 0 ? "sprite" : "plain";
    }
    return node.dataset.fyNodeFace || data.fyFace || "plain";
  }

  /* 이 자모에서 property(weight·stroke·dilate)를 variable에 적으면 들리는가 → null 또는 { material, why }.
   * why: "material"(그 재료는 받지 않는다) · "scope"(보정 범위에서만) · "mask"(마스크로 칠한다) · "fill"(면으로 칠한 그림이다) */
  function deafThickness(node, host, property, variable) {
    var material = nodeMaterial(node, host);
    var cell = THICKNESS[material] ? THICKNESS[material][property] : null;
    var why = !cell || cell === "yes" ? "" : cell === "no" ? "material"
      : cell === "unmasked" ? (host.dataset.fySpritePaint === "mask" ? "mask" : "")
        : material === "svg" && node.querySelector('[part="vector"] > [data-fill]') && !node.querySelector('[part="vector"] > :not([data-fill])') ? "fill"
          : CORRECTION.test(variable || "") ? "" : "scope";
    return why ? { material: material, why: why } : null;
  }

  /* 같은 번호의 공개판과 다르게 그리는 것 → [what]. 번호를 올리면 비고, 공개한 판에서는 늘 비어 있다.
   * css: 원소 획으로 그리지 않는 글꼴의 CSS. 공개판의 코어가 모르는 값을 쓸 때만 알린다. */
  function looksUnreleased(running, css) {
    return LOOK_CHANGES.filter(function (change) { return compareVersions(running, change.after) === 0; }).map(function (change) {
      if (typeof css !== "string") { return change.what; }
      return change.sprite && css.indexOf(change.sprite.uses) >= 0 ? change.sprite.what : null;
    }).filter(Boolean);
  }

  // ── 파생 글꼴 바탕 구간(ADR-030 §8, scripts/build_derived_fonts.js가 쓰는 표시) ──

  var DERIVED_BEGIN = "/* BEGIN GENERATED: scripts/build_derived_fonts.js";
  var DERIVED_END = "/* END GENERATED: scripts/build_derived_fonts.js */";
  var DERIVED_BASE = / — base profiles\/([a-z0-9][a-z0-9-]*)\.css \*\/$/;

  /* 글꼴 CSS의 바탕 구간 → { base(없으면 null), begin(표시 시작), headEnd(첫 표시 줄 끝), end(끝 표시 뒤) }, 없으면 null */
  function derivedSection(text) {
    var source = String(text);
    var begin = source.indexOf(DERIVED_BEGIN);
    var end = source.indexOf(DERIVED_END);
    if (begin < 0 || end < begin) {
      return null;
    }
    var headEnd = source.indexOf("*/", begin) + 2;
    var match = DERIVED_BASE.exec(source.slice(begin, headEnd));
    return { base: match ? match[1] : null, begin: begin, headEnd: headEnd, end: end + DERIVED_END.length };
  }

  // ── 화면 ───────────────────────────────────────────────────────────────

  /* 요소 하나 — className·text는 줄 때만(text는 textContent라 HTML로 읽지 않는다) */
  function element(tag, className, text) {
    var node = global.document.createElement(tag);
    if (className) {
      node.className = className;
    }
    if (text !== undefined) {
      node.textContent = text;
    }
    return node;
  }

  /* 켬·끔 기억(펼침 같은 보는 사람의 편의) — 저장소가 막혀도 던지지 않는다. 읽지 못하면 false, 쓰지 못하면 이번 화면에서만 */
  function readFlag(key) {
    try {
      return global.localStorage.getItem(key) === "1";
    } catch (error) {
      return false;
    }
  }

  function writeFlag(key, on) {
    try {
      global.localStorage.setItem(key, on ? "1" : "0");
    } catch (error) {
      /* 기억하지 못함 */
    }
  }

  /* 파일 받기 — data는 글 또는 Blob(글이면 type으로 Blob을 만든다) */
  function download(name, data, type) {
    var doc = global.document;
    if (!doc) {
      throw new Error("font-studio-util: download needs a document");
    }
    var blob = typeof data === "string" ? new Blob([data], { type: type }) : data;
    var link = doc.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = name;
    doc.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(function () { URL.revokeObjectURL(link.href); }, 0);
  }

  var FontStudioUtil = Object.freeze({
    clone: clone,
    previewSegments: previewSegments,
    isObject: isObject,
    deviceFontId: deviceFontId,
    exportSetWarning: exportSetWarning,
    utf8Length: utf8Length,
    stableJson: stableJson,
    fnv1a: fnv1a,
    hashPair: hashPair,
    CHO: CHO,
    JUNG: JUNG,
    JONG: JONG,
    ROLE_LABELS: ROLE_LABELS,
    FIXED_LAYOUTS: FIXED_LAYOUTS,
    fixedCompound: fixedCompound,
    IMPACT_EFFECTS: IMPACT_EFFECTS,
    IMPACT_TEXT: IMPACT_TEXT,
    compatJamo: compatJamo,
    decompose: decompose,
    compose: compose,
    josa: josa,
    SVG_LIMIT: SVG_LIMIT,
    isSvgSheet: isSvgSheet,
    actorName: actorName,
    STAGE_ORDER: STAGE_ORDER,
    STAGE_NAMES: STAGE_NAMES,
    STAGE_JAMO: STAGE_JAMO,
    LAYERS: LAYERS,
    FONT_LAYER: LAYERS[0],
    JAMO_LAYER: LAYERS[1],
    CONTEXT_LAYER: LAYERS[2],
    SHAPE_LAYERS: SHAPE_LAYERS,
    SHAPE_LAYER: SHAPE_LAYERS[0],
    TUNE_LAYER: SHAPE_LAYERS[1],
    LAYER_STATEMENT: LAYER_STATEMENT,
    TUNE_STATEMENT: TUNE_STATEMENT,
    isFontId: isFontId,
    fontIdOf: fontIdOf,
    LOOK_CHANGES: LOOK_CHANGES,
    drawsStrokes: drawsStrokes,
    THICKNESS: THICKNESS,
    nodeMaterial: nodeMaterial,
    deafThickness: deafThickness,
    looksChangedSince: looksChangedSince,
    looksUnreleased: looksUnreleased,
    DERIVED_BEGIN: DERIVED_BEGIN,
    DERIVED_END: DERIVED_END,
    derivedSection: derivedSection,
    element: element,
    readFlag: readFlag,
    writeFlag: writeFlag,
    download: download
  });

  if (typeof module !== "undefined" && module.exports) {
    module.exports = FontStudioUtil;
    if (typeof require === "function" && "FontStudioUtil" in global) { return; }
  }
  global.FontStudioUtil = FontStudioUtil;
})(typeof window !== "undefined" ? window : globalThis);
