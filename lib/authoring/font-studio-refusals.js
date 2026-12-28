/* 작업실 거절 표(PLAN-STUDIO-002 '자동화 계약 v1', 원칙 6 — 화면 거절 문구와 API 거절 코드는 같은 표에서 나온다).
 *
 * 코드 하나 = { tone, text(params) → 한 줄(한국어, 끝 마침표 없음), hint?(params) → 해결 길(끝 마침표 없음) }.
 * - make(code, params) → { code, message, hint?, detail?, suggestScope? } — FontStudio.api의 refused[] 한 줄, FontStudio.setValue의 { code, message }
 * - line(refusal) → 화면 알림 한 줄: warn·error는 "⚠ " + message + "." + (hint ? " " + hint + "." : ""), info는 "⚠" 없이
 * 모르는 코드는 던진다(오타로 말없는 거절을 만들지 않는다). 브라우저와 Node 공용, 문서·렌더러 없이 돈다. */
(function (global) {
  "use strict";

  var Util = typeof module !== "undefined" && module.exports && typeof require === "function" ? require("./font-studio-util.js") : global.FontStudioUtil;

  function text(value) {
    return value === undefined || value === null ? "" : String(value);
  }

  /* '획을 그려' 만든 재료를 화면 말로 — 뒤에 '그려'가 온다 */
  var MATERIAL_WORDS = { element: "선과 원으로", svg: "그림의 선으로", device: "기기 글꼴로", plain: "기기 글꼴로", sprite: "자소판 그림으로", vector: "벡터 그림으로" };

  var CODES = {
    PROPERTY_UNKNOWN: {
      tone: "warn",
      text: function (p) { return "모르는 속성입니다: " + text(p.property); }
    },
    NO_SELECTION: {
      tone: "warn",
      text: function () { return "고른 자모가 없습니다"; },
      hint: function () { return "미리보기에서 자모를 고르세요"; }
    },
    TARGET_NOT_FOUND: {
      tone: "warn",
      text: function (p) {
        return p.what === "jamo" ? "그 글자에 " + text(p.jamo) + " 자모가 없습니다"
          : p.what === "point" ? "그 자리에 고를 자모가 없습니다"
          : "미리보기에 그 글자가 없습니다" + (p.glyph ? ": " + text(p.glyph) : "");
      }
    },
    NO_TARGET: {
      tone: "warn",
      /* action: "위치를 옮길"처럼 동사까지 — 없으면 "<속성 이름>을 고칠" */
      text: function (p) { return "이 범위에서는 " + (p.action ? text(p.action) : Util.josa(text(p.name), "을/를") + " 고칠") + " 수 없습니다"; },
      hint: function () { return "범위를 바꾸세요"; }
    },
    SCOPE_UNAVAILABLE: {
      tone: "warn",
      text: function (p) { return "이 자모에는 '" + text(p.scopeName || p.scope) + "' 범위가 없습니다"; },
      hint: function (p) { return p.available ? "쓸 수 있는 범위: " + text(p.available) : "다른 범위를 고르세요"; }
    },
    CONTEXT_UNAVAILABLE: {
      tone: "warn",
      text: function () { return "이 자모에는 그 문맥이 없습니다"; },
      hint: function () { return "같은 글자에 있는 다른 자모를 문맥으로 고르세요"; }
    },
    EDIT_BLOCKED: {
      tone: "warn",
      /* reason: 가려진 까닭 문장(작업실의 refusalText), escalation: '대신 고치기' 길이 있는가, narrower: 이 자모에 먹는 가장 가까운
       * 좁은 범위의 이름(범위 사다리, ADR-035 — 결과의 suggestScope에 그 범위 id) */
      text: function (p) { return text(p.reason) || "다른 규칙이 이 값을 정해 고칠 수 없습니다"; },
      hint: function (p) {
        if (p.narrower) {
          return "'" + text(p.narrower) + "' 범위로 고치면 이 자모에 보입니다" + (p.escalation ? " — 또는 '대신 … 규칙 고치기'를 누르세요" : "");
        }
        return p.escalation ? "'대신 … 규칙 고치기'를 누르거나 범위를 바꾸세요" : "범위를 바꾸세요";
      }
    },
    EDIT_FAILED: {
      tone: "error",
      text: function () { return "편집하지 못했습니다"; }
    },
    VALUE_INVALID: {
      tone: "warn",
      /* kind: "move"(끌기·방향키) | "step"(크기·회전 키) | "value"(값을 셈할 수 없음) | "factor"(배수 보정 칸에 수도 크기 길이도 아닌 값 —
       * 이 자모 어디서나·같은 짜임 모두·문맥·이 글자만의 크기·배율은 배수다, ADR-035) */
      text: function (p) {
        return p.kind === "move" ? text(p.name) + " 값이 길이의 합이 아니라 끌거나 키로 옮길 수 없습니다"
          : p.kind === "step" ? text(p.name) + " 값은 키로 셈할 수 없습니다"
          : p.kind === "factor" ? "이 범위의 " + Util.josa(text(p.name), "은/는") + " 배수로 적습니다" + (p.value !== undefined ? ": " + text(p.value) : "")
          : text(p.name) + " 값을 셈할 수 없습니다" + (p.value !== undefined ? ": " + text(p.value) : "");
      },
      hint: function (p) {
        return p.kind === "factor" ? "수(예: 1.1)를 적으세요 — 크기는 em·px 길이도 받아 지금 보이는 크기에 맞춘 배수로 바꿉니다"
          : "값 칸에서 직접 고치세요";
      }
    },
    VALUE_NO_EFFECT: {
      tone: "warn",
      /* deaf: Util.deafThickness의 결과(없으면 까닭 없이), property, name: 속성 이름, narrower: 듣는 가장 가까운 범위의 이름 */
      text: function (p) {
        var deaf = p.deaf || {};
        var name = Util.josa(text(p.name), "이/가");
        return deaf.why === "mask" ? "마스크로 칠하는 자소판에는 " + name + " 듣지 않습니다"
          : deaf.why === "fill" ? "면으로 칠한 그림에는 " + name + " 듣지 않습니다"
          : !deaf.material ? "이 자모에는 " + name + " 듣지 않습니다"
          : "이 자모는 " + MATERIAL_WORDS[deaf.material] + " 그려 " + (deaf.why === "scope" ? "이 범위의 " : "") + name + " 듣지 않습니다";
      },
      hint: function (p) {
        var deaf = p.deaf || {};
        return deaf.why === "scope" ? (p.narrower ? "'" + text(p.narrower) + "' 범위로 고치면 보입니다" : "'이 자모 어디서나' 범위에서 고치세요")
          : deaf.material === "vector" ? "그림의 선 두께(--fy-vector-stroke)나 그림을 고치세요"
          : deaf.material === "sprite" || deaf.why === "fill" ? "그림을 고치거나 굵은 그림으로 바꾸세요"
          : deaf.material === "device" || deaf.material === "plain" ? "굵기나 획 두께를 고치세요"
          : deaf.material ? "획 두께를 '이 자모 어디서나'나 '같은 짜임 모두' 범위에서 고치세요" : "";
      }
    },
    MODULE_UNAVAILABLE: {
      tone: "warn",
      text: function (p) { return "이 기능을 아직 쓸 수 없습니다" + (p.module ? " (" + text(p.module) + ")" : ""); },
      hint: function () { return "작업실이 다 열린 뒤 다시 하세요"; }
    },
    NOT_READY: {
      tone: "warn",
      text: function (p) { return Util.josa(text(p.what || "작업실"), "이/가") + " 아직 준비되지 않았습니다"; },
      hint: function () { return "잠시 뒤 다시 하세요"; }
    },
    NOTHING_TO_UNDO: {
      tone: "info",
      text: function () { return "되돌릴 것이 없습니다"; }
    },
    NOTHING_TO_REDO: {
      tone: "info",
      text: function () { return "다시 할 것이 없습니다"; }
    },
    /* 하나의 기록(PLAN-STUDIO-002 S2) — 되돌리기·다시·건너뛰기가 막힌 까닭 */
    UNDO_FAILED: {
      tone: "warn",
      text: function () { return "되돌리지 못했습니다"; },
      hint: function () { return "편집 기록에서 그 앞 항목을 누르거나 다시 고치세요"; }
    },
    REDO_FAILED: {
      tone: "warn",
      text: function () { return "다시 하지 못했습니다"; }
    },
    ENTRY_BLOCKED: {
      tone: "warn",
      text: function () { return "이 일은 여러 갈래를 함께 바꿨고 그 뒤에 한 일이 있어 따로 되돌릴 수 없습니다"; },
      hint: function () { return "Ctrl+Z(⌘Z)로 차례대로 되돌리세요"; }
    },
    ENTRY_UNKNOWN: {
      tone: "warn",
      text: function () { return "편집 기록에 없는 항목입니다"; }
    },
    BATCH_OPEN: {
      tone: "info",
      text: function () { return "한 번에 묶어 고치는 중입니다"; },
      hint: function () { return "끝난 뒤 다시 하세요"; }
    },
    NO_CHANGE: {
      tone: "info",
      text: function () { return "바꿀 것이 없습니다"; }
    },
    PAGE_UNKNOWN: {
      tone: "warn",
      text: function (p) { return "모르는 작업실 페이지입니다: " + text(p.page); },
      hint: function () { return "design · edit · sheet · review 중 하나를 쓰세요"; }
    },
    MODE_UNKNOWN: {
      tone: "warn",
      text: function (p) { return "모르는 보기입니다: " + text(p.mode); },
      hint: function () { return "easy(쉬운) · precise(정밀) 중 하나를 쓰세요"; }
    },
    EXPORT_SOURCE_CHANGED: {
      tone: "error",
      text: function () { return "만드는 동안 글꼴이나 디자인이 바뀌어 멈췄습니다"; },
      hint: function () { return "다시 내보내세요"; }
    },
    EXPORT_IMAGE_FAILED: {
      tone: "error",
      text: function () { return "자모 그림을 읽지 못해 글꼴 파일을 만들지 않았습니다"; },
      hint: function () { return "연결과, 작업실을 붙인 페이지의 보안 설정(CSP img-src)이 data:와 blob: 그림을 막는지 확인하세요. 자소판이 다른 서버에 있으면 그 서버의 읽기 허용(CORS)도 필요합니다"; }
    },
    EXPORT_MIXED_UNSUPPORTED: {
      tone: "warn",
      text: function (p) { return p.reason ? text(p.reason).replace(/[.。]\s*$/, "") : "원천을 섞은 디자인은 아직 TTF·WOFF 글꼴 파일로 내보낼 수 없습니다"; },
      hint: function () { return "웹 페이지 코드나 글꼴 묶음(.font-kku.json)으로 쓰거나 단일 원천 사본으로 내보내세요"; }
    },
    EXPORT_DYNAMIC_UNSUPPORTED: {
      tone: "warn",
      text: function (p) { return p.reason ? text(p.reason).replace(/[.。]\s*$/, "") : "동적 생성기 원천이 들어 있어 정적 TTF·WOFF 글꼴 파일로 내보낼 수 없습니다"; },
      hint: function () { return "동적 생성기는 웹 런타임에서 쓰거나 고정 그림으로 바꾼 뒤 내보내세요"; }
    },
    EXPORT_UNSUPPORTED_FACE: {
      tone: "warn",
      text: function (p) { return p.reason ? text(p.reason).replace(/[.。]\s*$/, "") : "이 디자인 재료는 TTF·WOFF 글꼴 파일로 내보낼 수 없습니다"; },
      hint: function () { return "선·원이나 직접 그린 그림으로 만든 글꼴만 내보낼 수 있습니다"; }
    },
    MIXED_OPT_IN_REQUIRED: {
      tone: "warn",
      text: function () { return "기존 단일 원천 디자인을 그대로 덮어쓰지 않도록 원천 섞기를 먼저 켜야 합니다"; },
      hint: function () { return "원천 섞기 켜기로 혼합 판을 만든 뒤 역할마다 원천을 고르세요"; }
    },
    PROJECT_INVALID: {
      tone: "error",
      text: function (p) { return "프로젝트를 열지 못했습니다" + (p.reason ? " — " + text(p.reason) : ""); }
    },
    DESIGN_INVALID: {
      tone: "warn",
      text: function (p) { return "디자인 검사에 걸려 적용하지 않았습니다" + (p.first ? " — " + text(p.first) : ""); }
    },
    DESIGN_NOT_APPLIED: {
      tone: "warn",
      text: function () { return "파일의 디자인은 이 작업실에서 쓸 수 없어 글꼴 CSS로만 그립니다"; },
      hint: function () { return "디자인을 고치지 않고 저장하면 파일에 그대로 남습니다"; }
    },
    DRAWINGS_NOT_READ: {
      tone: "warn",
      text: function () { return "파일의 그림은 이 작업실에서 읽을 수 없어 보이지 않습니다"; },
      hint: function () { return "새로 그리지 않고 저장하면 파일에 그대로 남습니다"; }
    },
    REVIEW_NOT_READ: {
      tone: "warn",
      text: function () { return "더 새 작업실의 검수 기록이라 보이지 않습니다"; },
      hint: function () { return "검수를 새로 적지 않고 저장하면 파일에 그대로 남습니다"; }
    },
    DESIGN_CANCELLED: {
      tone: "info",
      text: function () { return "영향을 확인하고 바꾸지 않았습니다"; }
    },
    SVG_REFUSED: {
      tone: "warn",
      text: function (p) { return text(p.key) + " 칸의 SVG를 가져오지 않았습니다" + (p.reason ? " — " + text(p.reason) : ""); }
    },
    SAMPLE_UNKNOWN: {
      tone: "warn",
      text: function (p) { return "검수 항목이 없습니다: " + text(p.key); }
    },
    VERDICT_UNKNOWN: {
      tone: "warn",
      text: function (p) { return "모르는 판정입니다: " + text(p.verdict); },
      hint: function () { return "pass(통과) · needs-fix(고칠 것) · hold(보류) 중 하나를 쓰세요"; }
    },
    /* 글꼴 묶음·저장 창구(PLAN-STUDIO-002 S2) — FontStudio.save·openAny·reloadFromStore */
    NO_FONT: {
      tone: "warn",
      text: function () { return "연 글꼴이 없습니다"; }
    },
    SAVE_NEEDS_CHOICE: {
      tone: "info",
      text: function (p) { return p.reason ? text(p.reason) : "처음 저장입니다 — 기본 제공 글꼴 " + Util.josa(text(p.font), "을/를") + " 새 글꼴로 저장할지 정하세요"; },
      hint: function (p) { return p.suggestedName ? "새 이름 예: " + text(p.suggestedName) : ""; }
    },
    /* 짓는 방식(ADR-034, PLAN-COMPOSE-001 C3) — FontStudio.composition.set·api.setComposition */
    COMPOSITION_INVALID: {
      tone: "warn",
      text: function (p) { return "짓는 방식 값을 알 수 없습니다: " + text(p.value); },
      hint: function () { return "모양대로·음절로·겹모음 통째로·자모로·조각으로·원형으로 가운데 하나, 또는 모음·받침 나누기와 조각 깊이를 고르세요"; }
    },
    SOURCE_INVALID: {
      tone: "warn",
      text: function (p) { return "원문에 구문 오류가 " + text(p.count) + "건 있어 적용하지 않았습니다"; },
      hint: function () { return "원문 칸 아래 목록에서 그 줄을 고치거나 Esc로 되돌리세요"; }
    },
    NAME_INVALID: {
      tone: "warn",
      text: function (p) { return "새 글꼴 이름을 쓸 수 없습니다: " + text(p.name); },
      hint: function () { return "a-z, 0-9, - 조합으로 쓰고 -로 시작하지 마세요"; }
    },
    SAME_NAME_BLOCKED: {
      tone: "warn",
      text: function (p) { return p.reason ? text(p.reason).replace(/[.。]\s*$/, "") : "기본 제공 글꼴 " + Util.josa(text(p.font), "은/는") + " 같은 이름으로 저장하지 않습니다"; },
      hint: function (p) { return p.reason ? "" : "새 글꼴로 저장하세요"; }
    },
    STORE_UNAVAILABLE: {
      tone: "error",
      text: function () { return "저장 창구가 준비되지 않았습니다"; }
    },
    STORE_UNREACHABLE: {
      tone: "error",
      text: function (p) { return "저장 창구에 닿지 못했습니다" + (p.reason ? " — " + text(p.reason) : ""); }
    },
    STORE_FORBIDDEN: {
      tone: "error",
      text: function (p) { return "저장 권한이 없습니다" + (p.reason ? " — " + text(p.reason) : ""); },
      hint: function () { return "이 기기를 짝 맺거나 권한이 있는 곳에서 저장하세요"; }
    },
    STORE_FAILED: {
      tone: "error",
      text: function (p) { return "저장하지 못했습니다" + (p.reason ? " — " + text(p.reason) : ""); }
    },
    REV_MISMATCH: {
      tone: "warn",
      text: function (p) { return "다른 곳에서 먼저 바뀌어 저장하지 않았습니다" + (p.actor ? " (" + text(p.actor) + ")" : ""); },
      hint: function () { return "다시 싣거나 덮어쓰세요"; }
    },
    STORE_NOT_FOUND: {
      tone: "warn",
      text: function (p) { return "저장 창구에 " + Util.josa(text(p.font), "이/가") + " 없습니다"; }
    },
    PACKAGE_INVALID: {
      tone: "error",
      text: function (p) { return "글꼴 묶음을 열 수 없습니다" + (p.reason ? " — " + text(p.reason) : ""); }
    },
    OPEN_FAILED: {
      tone: "error",
      text: function (p) { return (p.file ? Util.josa(text(p.file), "을/를") + " " : "") + "열지 못했습니다" + (p.reason ? " — " + text(p.reason) : ""); }
    }
  };

  var LIST = Object.keys(CODES);

  function has(code) {
    return Object.prototype.hasOwnProperty.call(CODES, code);
  }

  /* 거절 한 줄. params.detail(원문: 변수·규칙 줄)은 그대로 실린다 — 화면에서는 접는 '자세히'로 */
  function make(code, params) {
    if (!has(code)) {
      throw new Error("font-studio-refusals: unknown refusal code " + JSON.stringify(code));
    }
    var p = params || {};
    var entry = CODES[code];
    var out = { code: code, message: entry.text(p) };
    var hint = entry.hint ? entry.hint(p) : "";
    if (hint) {
      out.hint = hint;
    }
    if (p.detail) {
      out.detail = String(p.detail);
    }
    if (p.narrowerScope) {
      out.suggestScope = String(p.narrowerScope);
    }
    return out;
  }

  function tone(code) {
    return has(code) ? CODES[code].tone : "warn";
  }

  /* 화면 알림의 본문 한 줄(‘자세히’ 원문은 빼고) */
  function line(refusal) {
    if (!refusal || !refusal.code) {
      return "";
    }
    var warn = tone(refusal.code) !== "info";
    return (warn ? "⚠ " : "") + refusal.message + "." + (refusal.hint ? " " + refusal.hint + "." : "");
  }

  var api = { CODES: LIST, has: has, make: make, tone: tone, line: line };
  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
    if (typeof require === "function" && "FontStudioRefusals" in global) { return; }
  }
  global.FontStudioRefusals = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
