/* font-studio-design-model.js — 작업실 디자인 패널의 순수 도우미 (설계 v1.2 §13, ADR-025 F, ADR-026)
 *
 * DOM 없이 디자인 JSON(spec/design.schema.json)을 다룬다. 기본 디자인(세벌식, ADR-028), 재료 바꾸기, 배치 바꾸기와 문맥 규칙 충돌,
 * JSON 읽기 오류의 줄·칸, 검증 오류 코드의 한국어 설명, 비교 칸 자리 세기. 정본 검증은 런타임 FontKku.validateDesign(오류 전부)·
 * registerDesign이 한다 — 여기서는 화면이 미리 알려 줄 것만 본다. 작업실은 이름 하나(STUDIO_NAME)를 registerDesign의
 * { replace: true }로 바꿔 쓴다 — 등록부가 늘지 않는다. 브라우저(window.FontStudioDesign)와 Node(require) 공용.
 */
(function (global) {
  "use strict";

  var Util = typeof module !== "undefined" && module.exports && typeof require === "function" ? require("./font-studio-util.js") : global.FontStudioUtil;
  if (!Util) {
    throw new Error("font-studio-design-model: load font-studio-util.js first");
  }
  var clone = Util.clone;
  var stableJson = Util.stableJson;
  var isObject = Util.isObject;

  /* spec/design.schema.json의 맨 위 속성 — 단위 시험이 스키마와 대조한다 */
  var TOP_KEYS = ["$schema", "version", "id", "title", "mode", "layout", "composition", "sources", "defaults", "roleSources", "rules", "fallback",
    "editor", "display"];
  /* 작업실이 등록하는 이름 하나 — 고칠 때마다 registerDesign(STUDIO_NAME, json, { replace: true })로 바꾼다 */
  var STUDIO_NAME = "studio-design";
  /* 새 디자인의 배치 — 세벌식(짜임 고정, ADR-028). 직결식(세벌 고정)도 같은 고정 배치라 같은 제약을 받는다 */
  var FIXED_PROFILE = "sebul-cases-v1";
  var JIKGYEOL_PROFILE = "sebul-fixed-v1";
  var SQUARE_PROFILE = "square-context-v1";
  /* 도장 표로 찍는 고정 배치 모델(font-kku.js STAMPED_MODELS와 같다) — 역할·자모로만 고르고 자리마다 변주가 없다 */
  var FIXED_MODELS = { "fixed-three": true, "case-fixed": true };
  /* 고정 배치가 조각 둘로 찍는 합자 모음(font-kku.js FIXED_COMPOUND_MEDIALS와 같다) */
  var COMPOUND_MEDIALS = "ㅘㅙㅚㅝㅞㅟㅢ";
  var DEFAULT_FAMILY = "Apple SD Gothic Neo";
  var ROLES = ["initial", "medial", "final"];
  var ALL_ROLES = ["initial", "medial", "final", "standalone"];
  var MIXED_VERSION = "draft-mixed";
  var MIXED_MODE = "mixed";
  var SOURCE_KINDS = ["primitive", "svg", "font", "generator", "sprite"];
  var SYMBOL_CANDIDATES = Object.freeze(["#", "-", ";", "|", "$"]);
  var SOURCE_KIND_LABELS = {
    primitive: "선·원",
    svg: "내 그림·그림 세트",
    font: "기존 글꼴",
    generator: "동적 생성기",
    sprite: "자소판 칸"
  };
  var EASY_ROLE_LABELS = {
    initial: "첫소리",
    medial: "모음",
    final: "받침",
    standalone: "낱자"
  };
  var MIXED_DIAGNOSTIC_TEXT = {
    DESIGN_SPRITE_BOUNDS_UNCONFIRMED: "자소판 칸 경계가 아직 확정되지 않았습니다 — 확인하기 전에는 쓰지 않습니다",
    DESIGN_SET_UNKNOWN: "아직 등록되지 않은 그림 세트를 가리킵니다 — 세트를 등록하면 원래 그림이 복원됩니다",
    DESIGN_RECIPE_CYCLE: "조립식이 서로를 가리켜 순환합니다",
    SOURCE_MISSING: "고른 원천에 이 자모가 없습니다",
    SOURCE_FALLBACK: "비어 있는 자모를 승인된 대체 원천으로 그렸습니다",
    SET_UNREGISTERED: "그림 세트가 아직 등록되지 않았습니다",
    SET_PENDING: "그림 세트를 불러오는 중입니다",
    FONT_PENDING: "글꼴을 불러오는 중입니다",
    FONT_UNAVAILABLE: "글꼴을 쓸 수 없습니다",
    GLYPH_CANDIDATE_MISSING: "지정한 문자 후보를 찾을 수 없습니다",
    GLYPH_MAPPING_MISSING: "이 자모에 연결된 문자 후보가 없습니다",
    HEAD_SOURCE_CONFLICT: "초성과 모음이 다른 원천이라 한 머리 음절로 합치지 못했습니다",
    RECIPE_CYCLE: "조립식 순환이 감지되어 기본 획으로 복구했습니다",
    RECIPE_DEPTH: "조립식이 너무 깊어 기본 획으로 복구했습니다",
    DYNAMIC_GENERATOR_UNATTACHED: "동적 생성기가 아직 연결되지 않았습니다",
    DYNAMIC_VERSION_MISMATCH: "연결된 동적 생성기 판이 디자인과 다릅니다",
    DYNAMIC_CELL_UNHANDLED: "동적 생성기가 이 자모를 다루지 않습니다",
    DYNAMIC_DRAW_THROWN: "동적 생성기 실행 중 오류가 났습니다",
    DYNAMIC_CELL_INVALID: "동적 생성기가 올바른 그림을 돌려주지 않았습니다",
    DYNAMIC_REENTRANT: "동적 생성기 재진입 호출이 차단되었습니다",
    SPRITE_CELL_MISSING: "자소판에 이 자모 칸이 없습니다",
    SPRITE_BOUNDS_UNCONFIRMED: "자소판 칸 경계가 확정되지 않았습니다",
    SPRITE_SHEET_UNAVAILABLE: "자소판 그림을 불러올 수 없습니다",
    SPRITE_GRID_MISMATCH: "자소판 격자 크기가 디자인과 다릅니다",
    SPRITE_REVISION_MISMATCH: "자소판 판이 디자인과 다릅니다",
    EXPORT_MIXED_UNSUPPORTED: "원천을 섞은 디자인은 아직 TTF·WOFF 글꼴 파일로 내보낼 수 없습니다",
    EXPORT_DYNAMIC_UNSUPPORTED: "동적 생성기 원천이 들어 있어 정적 TTF·WOFF 글꼴 파일로 내보낼 수 없습니다",
    EXPORT_UNSUPPORTED_FACE: "이 디자인 재료는 TTF·WOFF 글꼴 파일로 내보낼 수 없습니다"
  };

  function ruleResolution() {
    return (typeof module !== "undefined" && module.exports && typeof require === "function" ? require("./font-kku-rule-resolution.js") : global.FontKkuRuleResolution) || null;
  }

  function refusalsModel() {
    return (typeof module !== "undefined" && module.exports && typeof require === "function" ? require("./font-studio-refusals.js") : global.FontStudioRefusals) || null;
  }

  function isMixed(design) {
    return Boolean(design && (design.mode === MIXED_MODE || design.version === MIXED_VERSION));
  }
  /* 칸 계약 그림 세트(profiles/<id>.jamo.js) — 작업실이 직접 싣는다 */
  var SVG_SETS = [
    { id: "dunggeun-box", label: "둥근" },
    { id: "pilgi-box", label: "필기" },
    { id: "butgeul-box", label: "붓" }
  ];
  /* 설계 v1.2 §13.1 시작 화면의 세 선택지 — "무엇으로 그릴까"만 바꾸고 배치는 그대로 둔다 */
  var MATERIALS = [
    { mode: "primitive", title: "선·원으로 만들기", help: "획을 선·점·원 원소로 그린다. 기기 글꼴 없이 어디서나 같은 모양" },
    { mode: "svg", title: "직접 그려 만들기", help: "SVG 그림 세트. 원형 8부터 기본 24·확장 40으로 늘린다" },
    { mode: "font", title: "기존 글꼴로 만들기", help: "기기·웹 글꼴의 자모를 재료로. 역할마다 다른 글꼴도" }
  ];
  /* 설계 v1.2 §13.2 대표 비교 — 고친 초성 ㄱ·중성 ㅏ가 모든 사용처에 똑같이 찍히는지 */
  var COMPARE_ROWS = [
    { id: "initial", text: "가 고 과 각 곽", role: "initial", jamo: "ᄀ", label: "초성 ㄱ" },
    { id: "medial", text: "가 나 간 난", role: "medial", jamo: "ᅡ", label: "중성 ㅏ" }
  ];
  /* 화면 이름(PLAN-STUDIO-002 S3 용어 — '배치' → 글꼴 모양, '네모 문맥' → 네모꼴) */
  var LAYOUT_LABELS = { "sebul-cases-v1": "세벌식", "sebul-fixed-v1": "직결식", "square-context-v1": "네모꼴", legacy: "지금 모양" };
  var NODE_ROLES = { choseong: "initial", head: "head" };
  var SOURCE_ID = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;
  var RESERVED = { legacy: true, inherit: true, initial: true, unset: true, revert: true, "revert-layer": true, none: true };

  /* 새 디자인 — 1.2, 세벌식, 선·원 재료. revision은 런타임 프로파일에서 읽는다(손으로 적지 않는다) */
  function defaultDesign(profiles) {
    var profile = profiles && profiles[FIXED_PROFILE];
    if (!profile) {
      throw new TypeError("font-studio-design: layout profile " + FIXED_PROFILE + " is not available");
    }
    return {
      version: "1.2",
      id: "my-design",
      title: "내 디자인",
      mode: "primitive",
      layout: { profile: FIXED_PROFILE, revision: profile.revision },
      sources: { primitive: { kind: "primitive" } },
      defaults: { source: "primitive", method: "auto" },
      rules: [],
      fallback: { sourceIds: [], allowPrimitive: true, onComposeFailure: "error", unverifiedFont: "allow-with-warning" }
    };
  }

  /* 배치 상태: fixed(고정 배치 — 세벌식·직결식) · square(네모꼴) · legacy(배치를 적지 않은 1.0·1.1 — 지금 배치) · unknown(모르는 프로파일) */
  function layoutState(design, profiles) {
    var layout = design && design.layout;
    if (!isObject(layout)) {
      return { kind: "legacy", profile: null, revision: null, model: null };
    }
    var info = profiles && profiles[layout.profile];
    if (!info) {
      return { kind: "unknown", profile: layout.profile || null, revision: layout.revision || null, model: null };
    }
    return {
      kind: FIXED_MODELS[info.model] ? "fixed" : "square",
      profile: layout.profile,
      revision: layout.revision,
      model: info.model
    };
  }

  function layoutLabel(profile) {
    return LAYOUT_LABELS[profile || "legacy"] || profile;
  }

  /* 규칙·조각 binding이 가리키는 소스 id 전부 */
  function applySourceIds(apply, out) {
    if (!isObject(apply)) {
      return out;
    }
    if (typeof apply.source === "string") {
      out.push(apply.source);
    }
    if (Array.isArray(apply.fallbackSources)) {
      apply.fallbackSources.forEach(function (id) { out.push(id); });
    }
    if (isObject(apply.bindings)) {
      Object.keys(apply.bindings).forEach(function (part) { applySourceIds(apply.bindings[part], out); });
    }
    return out;
  }

  function ruleSourceIds(rule) {
    return applySourceIds(rule && rule.apply, []);
  }

  function sourceKind(design, id) {
    var source = design && isObject(design.sources) ? design.sources[id] : null;
    return source && source.kind;
  }

  /* 지금 디자인의 그림 세트·글꼴(재료 칸에 보일 값) */
  function currentSet(design) {
    var sources = design && isObject(design.sources) ? design.sources : null;
    if (!sources) {
      return null;
    }
    var id = design.defaults && design.defaults.source;
    var source = sources[id];
    if (source && source.kind === "svg") {
      return source.assetSet || null;
    }
    if (isMixed(design)) {
      var roleOrder = ["medial", "initial", "final", "standalone"];
      for (var i = 0; i < roleOrder.length; i += 1) {
        var rid = design.roleSources && design.roleSources[roleOrder[i]];
        if (rid && sources[rid] && sources[rid].kind === "svg" && sources[rid].assetSet) {
          return sources[rid].assetSet;
        }
      }
      var keys = Object.keys(sources);
      for (var j = 0; j < keys.length; j += 1) {
        var entry = sources[keys[j]];
        if (entry && entry.kind === "svg" && entry.assetSet) {
          return entry.assetSet;
        }
      }
    }
    return null;
  }

  function currentFamilies(design) {
    if (!design || design.mode !== "font" || !isObject(design.sources)) {
      return null;
    }
    var family = function (id) {
      var source = design.sources[id];
      return source && source.kind === "font" ? source.family : null;
    };
    var out = { base: family(design.defaults && design.defaults.source) };
    ROLES.forEach(function (role) {
      var id = design.roleSources && design.roleSources[role];
      if (id && family(id) && family(id) !== out.base) {
        out[role] = family(id);
      }
    });
    return out;
  }

  function cleanFamily(value) {
    return typeof value === "string" ? value.trim() : "";
  }

  function nextFontId(taken) {
    for (var index = 0; index < 26; index += 1) {
      var id = "font-" + String.fromCharCode(97 + index);
      if (!taken[id]) {
        return id;
      }
    }
    var serial = 27;
    while (taken["font-" + serial]) {
      serial += 1;
    }
    return "font-" + serial;
  }

  /* 규칙·대체가 가리키는데 소스에서 빠진 것을 정리한다 — 빠진 규칙 id를 돌려준다 */
  function pruneDangling(next) {
    var dropped = [];
    if (Array.isArray(next.rules)) {
      next.rules = next.rules.filter(function (rule) {
        var keep = ruleSourceIds(rule).every(function (id) { return next.sources[id]; });
        if (!keep) {
          dropped.push(rule && rule.id);
        }
        return keep;
      });
    }
    if (isObject(next.fallback) && Array.isArray(next.fallback.sourceIds)) {
      next.fallback.sourceIds = next.fallback.sourceIds.filter(function (id) { return next.sources[id]; });
    }
    return dropped;
  }

  /* 재료 바꾸기(설계 v1.2 §13.1) — 배치·id·제목·표시는 그대로 둔다. 같은 재료면 기본 소스만 고치고 다른 소스·규칙은 두며,
   * 다른 재료면 소스를 새로 만들고 사라진 소스를 가리키던 규칙을 뺀다(dropped). 1.0·1.1 디자인에 배치를 끼워 넣지 않는다.
   * params — svg: { set }, font: { families: { base, initial?, medial?, final? } } */
  function withMode(design, mode, params) {
    var opts = params || {};
    if (!MATERIALS.some(function (entry) { return entry.mode === mode; })) {
      throw new TypeError("font-studio-design: mode is primitive, svg or font (got " + JSON.stringify(mode) + ")");
    }
    var next = clone(design) || {};
    var same = next.mode === mode && isObject(next.sources);
    var method = next.defaults && next.defaults.method === "direct" ? "direct" : "auto";
    var sources = same ? next.sources : {};
    var base;
    if (mode === "primitive") {
      base = same && sourceKind(next, next.defaults && next.defaults.source) === "primitive" ? next.defaults.source : "primitive";
      sources[base] = sources[base] || { kind: "primitive" };
    } else if (mode === "svg") {
      var set = opts.set || currentSet(next) || SVG_SETS[0].id;
      base = same && sourceKind(next, next.defaults && next.defaults.source) === "svg" ? next.defaults.source : "art";
      sources[base] = Object.assign({}, same ? sources[base] : {}, { kind: "svg", assetSet: set });
      next.editor = Object.assign({}, isObject(next.editor) ? next.editor : {});
      next.editor.authoringTarget = next.editor.authoringTarget || "origin8";
    } else {
      var families = opts.families || currentFamilies(next) || {};
      var main = cleanFamily(families.base) || DEFAULT_FAMILY;
      var byFamily = {};
      var taken = {};
      Object.keys(sources).forEach(function (id) {
        taken[id] = true;
        if (sources[id] && sources[id].kind === "font" && !byFamily[sources[id].family]) {
          byFamily[sources[id].family] = id;
        }
      });
      var used = {};
      var idFor = function (family) {
        if (!byFamily[family]) {
          var id = nextFontId(taken);
          taken[id] = true;
          byFamily[family] = id;
          sources[id] = { kind: "font", family: family };
        }
        used[byFamily[family]] = true;
        return byFamily[family];
      };
      /* 기본 소스는 자리를 지킨다 — 다른 규칙이 그 id를 가리켜도 글꼴만 바뀐다 */
      var current = same && sourceKind(next, next.defaults && next.defaults.source) === "font" ? next.defaults.source : null;
      if (current && sources[current].family !== main && !byFamily[main]) {
        delete byFamily[sources[current].family];
        sources[current] = Object.assign({}, sources[current], { family: main });
        byFamily[main] = current;
      }
      base = idFor(main);
      var roleSources = {};
      ROLES.forEach(function (role) {
        var family = cleanFamily(families[role]);
        if (family && family !== main) {
          roleSources[role] = idFor(family);
        }
      });
      if (isObject(next.roleSources) && next.roleSources.standalone && sources[next.roleSources.standalone]) {
        roleSources.standalone = next.roleSources.standalone;
        used[roleSources.standalone] = true;
      }
      if (Object.keys(roleSources).length) {
        next.roleSources = roleSources;
      } else {
        delete next.roleSources;
      }
      /* 패널이 만든 글꼴 소스(font-x) 가운데 이제 아무도 가리키지 않는 것은 지운다 */
      var referenced = {};
      (next.rules || []).forEach(function (rule) { ruleSourceIds(rule).forEach(function (id) { referenced[id] = true; }); });
      ((next.fallback && next.fallback.sourceIds) || []).forEach(function (id) { referenced[id] = true; });
      Object.keys(sources).forEach(function (id) {
        if (/^font-[a-z0-9]+$/.test(id) && !used[id] && !referenced[id]) {
          delete sources[id];
        }
      });
    }
    if (mode !== "font") {
      delete next.roleSources;
    }
    if (next.version === MIXED_VERSION) {
      var hasGlyphs = Object.keys(sources).some(function (id) {
        return sources[id] && sources[id].kind === "font" && Array.isArray(sources[id].glyphs) && sources[id].glyphs.length > 0;
      }) || (isObject(next.editor) && next.editor.glyphPreview !== undefined);
      next.version = hasGlyphs ? "2.0" : isObject(next.layout) ? "1.2" : "1.1";
    }
    next.mode = mode;
    next.sources = sources;
    next.defaults = { source: base, method: method };
    return { design: next, dropped: pruneDangling(next) };
  }

  /* 고정 배치에서 걸리는 것 모두(설계 v1.2 L08·L09·L13): 이웃 모음·받침으로 고르는 규칙, 자리마다 다른 변주, 통짜 합자 모음.
   * ADR-030 §5부터 앞의 둘은 원칙 안내(principleWarnings — 받아 그대로 그린다), 통짜 합자 모음만 막는다(blockingConflicts) */
  function fixedConflicts(design) {
    var out = [];
    (design && Array.isArray(design.rules) ? design.rules : []).forEach(function (rule) {
      var match = rule && isObject(rule.match) ? rule.match : {};
      if (match.vowelLayout !== undefined) {
        out.push({ ruleId: rule.id, field: "vowelLayout", value: match.vowelLayout, jamo: match.jamo, role: match.role || null });
      }
      if (match.hasFinal !== undefined) {
        out.push({ ruleId: rule.id, field: "hasFinal", value: match.hasFinal, jamo: match.jamo, role: match.role || null });
      }
      if (COMPOUND_MEDIALS.indexOf(match.jamo) >= 0 && (!match.role || match.role === "medial") &&
          isObject(rule.apply) && rule.apply.method === "direct") {
        out.push({ ruleId: rule.id, field: "method", value: "direct", jamo: match.jamo, role: match.role || null });
      }
    });
    if (design && isObject(design.display) && design.display.variationScope === "occurrence") {
      out.push({ ruleId: null, field: "variationScope", value: "occurrence", jamo: null, role: null });
    }
    return out;
  }

  /* 모양의 원칙을 깨는 것(ADR-030 §5) — 그 모양이 밝힌 원칙(layoutProfiles[id].match·occurrence) 밖의 규칙 조건과 자리 변주.
   * 런타임 validateDesign의 경고(DESIGN_FIXED_CONTEXT·DESIGN_FIXED_VARIATION)와 같은 판정이다. 받아서 그대로 그린다 */
  function principleWarnings(design, profile, profiles) {
    var info = profiles && profiles[profile];
    var match = info && Array.isArray(info.match) ? info.match : null;
    if (!info) {
      return [];
    }
    return fixedConflicts(design).filter(function (conflict) {
      if (conflict.field === "variationScope") {
        return info.occurrence === false;
      }
      return (conflict.field === "vowelLayout" || conflict.field === "hasFinal") && match !== null && match.indexOf(conflict.field) < 0;
    });
  }

  /* '이 모양과 맞지 않는 규칙'의 경고(원칙 안내, S5-B)가 맡는 런타임 진단 코드 — 나머지 진단은 디자인 칸의 진단 목록이 보인다 */
  var PRINCIPLE_CODES = ["DESIGN_FIXED_CONTEXT", "DESIGN_FIXED_VARIATION"];
  var PRINCIPLE_PATH = /^rules\[(\d+)\]\.match\.(vowelLayout|hasFinal)$/;

  /* 런타임 validateDesign의 진단(warnings)에서 원칙 안내 줄을 만든다 — principleWarnings와 같은 꼴({ ruleId, field, value, jamo,
   * role }). 판정은 런타임 것을 쓰고(어느 규칙이 원칙을 깨는가), 줄 설명에 쓸 값만 디자인 JSON에서 읽는다. 진단을 내지 않는
   * 예전 런타임에서는 작업실이 principleWarnings(같은 판정의 사본)로 돌아간다 */
  function principleFromWarnings(design, warnings) {
    var rules = design && Array.isArray(design.rules) ? design.rules : [];
    var out = [];
    (Array.isArray(warnings) ? warnings : []).forEach(function (warning) {
      var code = warning && warning.code;
      if (code === "DESIGN_FIXED_VARIATION") {
        out.push({ ruleId: null, field: "variationScope", value: "occurrence", jamo: null, role: null });
        return;
      }
      var at = code === "DESIGN_FIXED_CONTEXT" && typeof warning.path === "string" ? PRINCIPLE_PATH.exec(warning.path) : null;
      var rule = at ? rules[Number(at[1])] : null;
      if (!rule) {
        return;
      }
      var match = isObject(rule.match) ? rule.match : {};
      out.push({ ruleId: rule.id, field: at[2], value: match[at[2]], jamo: match.jamo, role: match.role || null });
    });
    return out;
  }

  /* 고정 배치가 그릴 수 없어 막는 것 — 통짜(direct) 합자 모음 규칙(런타임 DESIGN_FIXED_COMPOUND 오류, L13) */
  function blockingConflicts(design, profile, profiles) {
    var info = profiles && profiles[profile];
    if (!info || !FIXED_MODELS[info.model]) {
      return [];
    }
    return fixedConflicts(design).filter(function (conflict) { return conflict.field === "method"; });
  }

  /* '이 모양과 맞지 않는 규칙' 한 줄(S5-B) — 한국어만(규칙 이름·코드 없이 — 쉬운 모드에도 보인다). 이름은 describeConflict가 앞에 붙인다 */
  var ROLE_NAMES = Util.ROLE_LABELS;
  var VOWEL_LAYOUT_NAMES = { right: "세로모음", bottom: "가로모음", "split-right": "합자모음", vertical: "세로모음", horizontal: "가로모음",
    mixed: "합자모음" };

  function jamoRole(jamo, role) {
    return (jamo || "?") + "(" + (role ? ROLE_NAMES[role] || role : "모든 역할") + ")";
  }

  function conflictText(conflict) {
    switch (conflict.field) {
      case "vowelLayout":
        return Util.josa(jamoRole(conflict.jamo, conflict.role), "을/를") + " " + (VOWEL_LAYOUT_NAMES[conflict.value] || conflict.value) + " 짜임일 때만 따로 고름";
      case "hasFinal":
        return Util.josa(jamoRole(conflict.jamo, conflict.role), "을/를") + " 받침이 " + (conflict.value ? "있을" : "없을") + " 때만 따로 고름";
      case "method":
        return "합자 모음 " + Util.josa(conflict.jamo, "을/를") + " 통째로(원본 그대로) 그림 — 이 모양은 조각 둘로 찍습니다";
      default:
        return "글자 자리마다 다른 변주";
    }
  }

  /* 충돌 한 줄 설명(정밀 — 규칙 이름과 함께) */
  function describeConflict(conflict) {
    return conflict.ruleId ? "규칙 " + conflict.ruleId + " — " + conflictText(conflict) : "표시 — " + conflictText(conflict);
  }

  /* 배치 바꾸기 — 사용자가 고를 때만 1.2 + layout이 된다(L25: 이전 디자인에 배치를 몰래 끼우지 않는다). 고정 배치가 그릴 수 없는
   * 규칙(통짜 합자 모음)이 있으면 디자인을 돌려주지 않고 conflicts만 돌려준다 — 지우기 전에는 적용하지 않는다(§13.2). 모양의 원칙을
   * 깨는 문맥 규칙·자리 변주는 막지 않고 바꾼 디자인과 함께 warnings로 돌려준다(ADR-030 §5 — 작업실이 "원칙대로 되돌리기"를 보인다) */
  function withLayout(design, profile, profiles) {
    var info = profiles && profiles[profile];
    if (!info) {
      throw new TypeError("font-studio-design: unknown layout profile " + JSON.stringify(profile));
    }
    var conflicts = blockingConflicts(design, profile, profiles);
    var warnings = principleWarnings(design, profile, profiles);
    if (conflicts.length) {
      return { design: null, conflicts: conflicts, warnings: warnings };
    }
    var next = clone(design);
    next.version = design.version === MIXED_VERSION ? MIXED_VERSION : design.version === "2.0" ? "2.0" : "1.2";
    next.layout = { profile: profile, revision: info.revision };
    return { design: next, conflicts: [], warnings: warnings };
  }

  function specificity(match) {
    return 1 + (match.role ? 1 : 0) + (match.vowelLayout !== undefined ? 1 : 0) + (match.hasFinal !== undefined ? 1 : 0);
  }

  function construction(apply) {
    if (!isObject(apply) || (apply.method === undefined && apply.recipe === undefined && apply.bindings === undefined)) {
      return null;
    }
    return stableJson({ method: apply.method || "auto", recipe: apply.recipe || null, bindings: apply.bindings || null });
  }

  /* 같은 요청에 함께 맞는 두 규칙이 다른 소스·조립을 고르면 런타임이 등록을 거부한다(같은 구체성 충돌) — 그 쌍을 미리 찾는다 */
  function ruleCollisions(rules) {
    var out = [];
    var list = Array.isArray(rules) ? rules : [];
    if (list.length < 2) { return out; }
    /* 편집 중인 원문에는 정규화한 규칙의 표를 쓸 수 없다. 아직 유효하지 않은 값도
     * 원문 그대로 묶고, 같은 자모의 다음 줄만 입력 차례로 잇는다. 다음 줄은 항상
     * 첫 줄보다 뒤라서 0이 끝이다. 새로 고친 내용은 다음 호출에서 다시 읽는다. */
    var next = new Uint32Array(list.length);
    var last = new Map();
    list.forEach(function (rule, i) {
      var jamo = isObject(rule && rule.match) ? rule.match.jamo : undefined;
      var previous = last.get(jamo);
      if (previous !== undefined) { next[previous] = i; }
      last.set(jamo, i);
    });
    list.forEach(function (a, i) {
      var ma = isObject(a && a.match) ? a.match : {};
      for (var j = next[i]; j; j = next[j]) {
        var b = list[j];
        var mb = isObject(b && b.match) ? b.match : {};
        var together = ma.jamo === mb.jamo && specificity(ma) === specificity(mb) &&
          (!ma.role || !mb.role || ma.role === mb.role) &&
          (ma.vowelLayout === undefined || mb.vowelLayout === undefined || ma.vowelLayout === mb.vowelLayout) &&
          (ma.hasFinal === undefined || mb.hasFinal === undefined || ma.hasFinal === mb.hasFinal);
        if (!together) {
          continue;
        }
        var sa = a.apply && a.apply.source;
        var sb = b.apply && b.apply.source;
        if (sa && sb && sa !== sb) {
          out.push({ rules: [a.id, b.id], jamo: ma.jamo, role: ma.role || null, field: "source", values: [sa, sb] });
        }
        var ca = construction(a.apply);
        var cb = construction(b.apply);
        if (ca && cb && ca !== cb) {
          out.push({ rules: [a.id, b.id], jamo: ma.jamo, role: ma.role || null, field: "construction", values: [ca, cb] });
        }
      }
    });
    return out;
  }

  function isConflicting(rule) {
    return fixedConflicts({ rules: [rule] }).length > 0;
  }

  /* 충돌 풀기·원칙대로 되돌리기 — drop: 문맥 규칙·통짜 합자 모음 규칙을 지운다. flatten(원칙대로 되돌리기): 문맥 조건
   * (vowelLayout·hasFinal)만 떼어 역할별 값으로 확정하고 통짜 합자 모음 규칙은 지운다(removed). 떼어 낸 뒤 같은 자모·역할에 다른
   * 값이 남으면 합치지 않고 collisions로 돌려준다(design: null). 자리마다 변주는 둘 다 jamo로 바꾼다. compound: 고정 배치가 그릴 수
   * 없는 통짜 합자 모음 규칙만 지우고 나머지(원칙 안내 대상)는 둔다. 남은 것을 profile 배치로 바꾼다. */
  function resolveConflicts(design, kind, profile, profiles) {
    if (kind !== "drop" && kind !== "flatten" && kind !== "compound") {
      throw new TypeError("font-studio-design: resolve with drop, flatten or compound (got " + JSON.stringify(kind) + ")");
    }
    var next = clone(design);
    var removed = [];
    var flattened = [];
    if (Array.isArray(next.rules)) {
      next.rules = next.rules.filter(function (rule) {
        if (!isConflicting(rule)) {
          return true;
        }
        var match = rule.match || {};
        var direct = COMPOUND_MEDIALS.indexOf(match.jamo) >= 0 && (!match.role || match.role === "medial") &&
          isObject(rule.apply) && rule.apply.method === "direct";
        if (kind === "compound" && !direct) {
          return true;
        }
        if (kind === "drop" || direct) {
          removed.push(rule.id);
          return false;
        }
        delete match.vowelLayout;
        delete match.hasFinal;
        flattened.push(rule.id);
        return true;
      });
    }
    if (kind !== "compound" && isObject(next.display) && next.display.variationScope === "occurrence") {
      next.display.variationScope = "jamo";
    }
    var collisions = kind === "flatten" ? ruleCollisions(next.rules).filter(function (entry) {
      return flattened.indexOf(entry.rules[0]) >= 0 || flattened.indexOf(entry.rules[1]) >= 0;
    }) : [];
    if (collisions.length) {
      return { design: null, removed: removed, flattened: flattened, collisions: collisions };
    }
    var layout = withLayout(next, profile || FIXED_PROFILE, profiles);
    return { design: layout.design, removed: removed, flattened: flattened, collisions: [], conflicts: layout.conflicts,
      warnings: layout.warnings };
  }

  /* 충돌 쌍 — 한국어만(쉬운 모드) · 정밀은 규칙 이름·소스 이름까지 */
  function collisionText(entry) {
    return jamoRole(entry.jamo, entry.role) + "에 함께 맞는 규칙 둘이 " + (entry.field === "source" ? "다른 소스" : "다른 조립식") + "를 고름";
  }

  function describeCollision(entry) {
    return "규칙 " + entry.rules.join("·") + " — " + jamoRole(entry.jamo, entry.role) + "에 " +
      (entry.field === "source" ? "다른 소스 " + entry.values.join(" / ") : "다른 조립식") + "을 고름";
  }

  /* 문맥 규칙(이웃 모음 짜임·받침으로 고르는 규칙) — 작업실 화면은 S5-B부터 규칙 목록(font-studio-design-rules.js describeRule)이 모든 규칙을 보인다 */
  function contextRules(design) {
    return (design && Array.isArray(design.rules) ? design.rules : []).filter(function (rule) {
      var match = rule && isObject(rule.match) ? rule.match : {};
      return match.vowelLayout !== undefined || match.hasFinal !== undefined;
    }).map(function (rule) {
      var match = rule.match;
      var when = [];
      if (match.vowelLayout !== undefined) {
        when.push("짜임 " + match.vowelLayout);
      }
      if (match.hasFinal !== undefined) {
        when.push(match.hasFinal ? "받침 있음" : "받침 없음");
      }
      var apply = rule.apply || {};
      var what = [];
      if (apply.source) {
        what.push("소스 " + apply.source);
      }
      if (apply.method || apply.recipe) {
        what.push((apply.method || "auto") + (apply.recipe ? " " + apply.recipe : ""));
      }
      return { id: rule.id, text: match.jamo + " " + (match.role || "") + " · " + when.join(" · ") + " → " + (what.join(" · ") || "-") };
    });
  }

  function removeRule(design, id) {
    var next = clone(design);
    next.rules = (next.rules || []).filter(function (rule) { return !rule || rule.id !== id; });
    return next;
  }

  /* 첫 문법 오류의 위치 — 브라우저마다 JSON.parse 오류 글이 다르고(V8의 "Unexpected token …"은 위치가 없다) 줄·칸을 늘 보이려고
   * 작은 검사기로 직접 찾는다. 문법이 맞으면 -1 */
  var NUMBER = /-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?/y;

  function syntaxOffset(text) {
    var i = 0;
    function fail() {
      throw { offset: i };
    }
    function space() {
      while (i < text.length && " \t\n\r".indexOf(text.charAt(i)) >= 0) {
        i += 1;
      }
    }
    function string() {
      i += 1;
      while (i < text.length) {
        var ch = text.charAt(i);
        if (ch === "\"") {
          i += 1;
          return;
        }
        if (ch < " ") {
          fail();
        }
        i += ch === "\\" ? 2 : 1;
      }
      fail();
    }
    function value() {
      space();
      var ch = text.charAt(i);
      if (ch === "{" || ch === "[") {
        var close = ch === "{" ? "}" : "]";
        i += 1;
        space();
        if (text.charAt(i) === close) {
          i += 1;
          return;
        }
        for (;;) {
          if (close === "}") {
            space();
            if (text.charAt(i) !== "\"") {
              fail();
            }
            string();
            space();
            if (text.charAt(i) !== ":") {
              fail();
            }
            i += 1;
          }
          value();
          space();
          if (text.charAt(i) === ",") {
            i += 1;
            continue;
          }
          if (text.charAt(i) === close) {
            i += 1;
            return;
          }
          fail();
        }
      }
      if (ch === "\"") {
        string();
        return;
      }
      NUMBER.lastIndex = i;
      if (NUMBER.test(text)) {
        i = NUMBER.lastIndex;
        return;
      }
      var words = ["true", "false", "null"];
      for (var index = 0; index < words.length; index += 1) {
        if (text.substr(i, words[index].length) === words[index]) {
          i += words[index].length;
          return;
        }
      }
      fail();
    }
    try {
      value();
      space();
      if (i < text.length) {
        fail();
      }
      return -1;
    } catch (error) {
      if (error && typeof error.offset === "number") {
        return error.offset;
      }
      throw error;
    }
  }

  /* 오류 위치(글자 차례) → 줄·칸. 검사기가 못 찾으면 V8 오류 글의 "line L column C"·"position N"을 쓴다 */
  function errorPosition(message, source) {
    var offset = syntaxOffset(source);
    if (offset < 0) {
      var lineColumn = /line (\d+) column (\d+)/.exec(message);
      if (lineColumn) {
        return { line: Number(lineColumn[1]), column: Number(lineColumn[2]) };
      }
      var position = /position (\d+)/.exec(message);
      if (!position) {
        return { line: null, column: null };
      }
      offset = Number(position[1]);
    }
    var before = source.slice(0, offset).split("\n");
    return { line: before.length, column: before[before.length - 1].length + 1 };
  }

  /* 디자인 JSON 읽기 → { design } | { error: { message, line, column } }. 모양만 본다 — 검증은 registerDesign */
  function parseDesignText(text) {
    var source = String(text == null ? "" : text);
    if (!source.trim()) {
      return { error: { message: "디자인 JSON이 비었습니다", line: null, column: null } };
    }
    var value;
    try {
      value = JSON.parse(source);
    } catch (error) {
      var at = errorPosition(String(error && error.message), source);
      return {
        error: {
          message: "JSON 문법 오류" + (at.line ? " — " + at.line + "줄 " + at.column + "칸" : "") + ": " + (error && error.message),
          line: at.line,
          column: at.column
        }
      };
    }
    if (!isObject(value)) {
      return { error: { message: "디자인 JSON은 객체({ … })여야 합니다", line: 1, column: 1 } };
    }
    if (value.format === "font-kku-font-project") {
      return { error: { message: "글꼴 프로젝트 파일입니다 — 도구 막대의 '프로젝트 열기'로 여세요", line: null, column: null } };
    }
    if (typeof value.mode !== "string" || !isObject(value.sources)) {
      return { error: { message: "디자인 JSON이 아닙니다 — mode와 sources가 있어야 합니다", line: null, column: null } };
    }
    return { design: value };
  }

  /* JSON 칸의 글이 마지막 정상 디자인과 같은가 — clean(같은 내용, 띄어쓰기·키 차례는 보지 않는다) · unapplied(읽히지만 다름) ·
   * unreadable(JSON 문법 오류). 저장·복사가 칸의 글이 아니라 마지막 정상 디자인을 쓸 때 알릴지 가른다 */
  function textState(text, design) {
    var parsed = parseDesignText(text);
    if (parsed.error) {
      return { state: "unreadable", design: null, error: parsed.error };
    }
    return { state: stableJson(parsed.design) === stableJson(design) ? "clean" : "unapplied", design: parsed.design, error: null };
  }

  /* 런타임 오류 글의 앞머리(작업실 이름) 떼기: 'font-kku: design "studio-design" rules[0]…' → 'rules[0]…' */
  function stripErrorPrefix(text) {
    return String(text == null ? "" : text).replace(/^(TypeError: )?font-kku: design "[^"]*" /, "");
  }

  /* 검증 오류 코드(FontKku.validateDesign·registerDesign, font-kku.d.ts DesignErrorCode)의 한국어 설명. 화면은 코드(영어)와
   * 런타임 문구(자리 포함)를 함께 보인다 — 없는 코드는 런타임 문구만 */
  var ERROR_TEXT = {
    DESIGN_NOT_OBJECT: "디자인 JSON은 객체({ … })여야 합니다",
    DESIGN_VERSION_INVALID: "version은 1.0·1.1·1.2·2.0 가운데 하나입니다",
    DESIGN_MODE_INVALID: "mode는 primitive·svg·font 가운데 하나입니다",
    DESIGN_LAYOUT_MISSING: "1.2 디자인은 글꼴 모양 layout { profile, revision }을 적어야 합니다",
    DESIGN_LAYOUT_UNKNOWN: "모르는 글꼴 모양입니다 — sebul-cases-v1(세벌식)·sebul-fixed-v1(직결식)·square-context-v1(네모꼴)",
    DESIGN_LAYOUT_REVISION: "글꼴 모양 revision이 런타임 프로파일과 다릅니다 — 글꼴 모양 단추로 다시 고르면 맞춥니다",
    DESIGN_FIXED_COMPOUND: "세벌식·직결식은 합자 모음을 조각 둘로 찍습니다 — 통째로(direct) 그리는 규칙은 네모꼴에서만",
    DESIGN_SOURCES_EMPTY: "소스(sources)가 하나는 있어야 합니다",
    DESIGN_GLYPHS_INVALID: "문자 후보·고정·잠금 설정이 올바르지 않습니다",
    DESIGN_COMPOSITION_INVALID: "짓는 방식(composition)이 틀렸습니다 — 프리셋(auto·syllable·whole·jamo·pieces·origins) 하나, 또는 { preset, vowel, coda, pieces }",
    DESIGN_SOURCE_INVALID: "소스 모양이 틀렸습니다 — id는 글자·숫자로 시작, svg는 assetSet(그림 세트 이름), font는 family",
    DESIGN_SOURCE_KIND: "소스 종류(kind)가 디자인 재료(mode)와 다릅니다",
    DESIGN_SOURCE_UNKNOWN: "sources에 없는 소스를 가리킵니다",
    DESIGN_METHOD_INVALID: "방법(method)이 틀렸습니다 — auto·direct·compose(기본값은 auto·direct), direct는 조립식을 고르지 않습니다",
    DESIGN_ROLE_INVALID: "역할은 initial·medial·final·standalone 가운데 하나입니다",
    DESIGN_RULE_INVALID: "규칙(rules)은 객체의 목록입니다",
    DESIGN_RULE_ID: "규칙마다 겹치지 않는 id가 있어야 합니다",
    DESIGN_RULE_MATCH: "규칙의 match가 틀렸습니다 — jamo는 현대 호환 자모, 짜임·받침 조건은 role과 함께",
    DESIGN_RULE_EMPTY: "규칙의 apply가 아무것도 고르지 않습니다",
    DESIGN_RULE_CONFLICT: "같은 구체성의 두 규칙이 같은 요청에 다른 값을 고릅니다 — 하나를 지우거나 더 좁히세요",
    DESIGN_APPLY_INVALID: "규칙의 apply는 객체여야 합니다",
    DESIGN_RECIPE_INVALID: "조립식(recipe)이 틀렸습니다 — spec/jamo-recipes.json의 id로 그 자모를 짓는 것, compose·bindings에는 꼭",
    DESIGN_BINDING_INVALID: "조각 소스(bindings)가 그 조립식의 자모 조각이 아닙니다",
    DESIGN_FALLBACK_INVALID: "대체(fallback) 설정이 틀렸습니다 — 소스 목록, onComposeFailure는 error·direct·primitive"
  };

  /* 런타임은 받지만 묶음이 받지 않는 글(font-studio-bundle-model.js scanUnsafe) — 작업실이 적용할 때 미리 거절한다 */
  var SAVE_TEXT = {
    BUNDLE_UNSAFE_TEXT: "저장한 파일을 다시 열 수 없는 글입니다. 제목과 문자 후보 밖에는 꼬리표·url()·data: 주소를, 어디에도 제어 문자를 적을 수 없습니다",
    BUNDLE_TOO_DEEP: "너무 깊이 겹친 자료라 저장한 파일을 다시 열 수 없습니다"
  };

  /* 진단 코드(받아들이지만 알리는 것 — font-kku.d.ts DesignWarningCode)의 한국어 설명. 원칙 안내는 ADR-030 §5 */
  var WARNING_TEXT = {
    DESIGN_FIELD_UNKNOWN: "디자인에 없는 칸입니다 — 파일에는 남지만 그림에 쓰지 않습니다. 이름이 맞는지 보세요",
    DESIGN_LAYOUT_REVISION_ACCEPTED: "이전 배치 revision입니다 — 지금 모양 값으로 그립니다. 배치 단추로 다시 고르면 맞춥니다",
    DESIGN_LAYOUT_REVISION_NEWER: "더 새 판에서 저장한 배치 revision입니다 — 지금 모양 값으로 그려 만든 곳과 다를 수 있습니다. 폰꾸를 새 판으로 올리면 맞습니다",
    DESIGN_FIXED_CONTEXT: "이 글꼴 모양은 같은 역할·자모를 한 가지로 그린다고 밝혔습니다 — 짜임·받침 조건(vowelLayout·hasFinal) 규칙은 그대로 지키지만 원칙을 깹니다",
    DESIGN_FIXED_VARIATION: "이 글꼴 모양은 자리마다 다른 변주를 막는다고 밝혔습니다 — display.variationScope: occurrence는 원칙을 깹니다",
    DESIGN_SPRITE_BOUNDS_UNCONFIRMED: "자소판 칸 경계가 아직 확정되지 않았습니다 — 확인하기 전에는 쓰지 않습니다"
  };

  /* 오류·진단 하나({ code, path, message } — 문법 오류는 code 없이) → 화면에 보일 { code, path, message, text } */
  function describeError(error) {
    var entry = error && typeof error === "object" ? error : { message: String(error) };
    var code = typeof entry.code === "string" ? entry.code : null;
    var own = function (table) { return code && Object.prototype.hasOwnProperty.call(table, code); };
    return { code: code, path: typeof entry.path === "string" ? entry.path : "", message: stripErrorPrefix(entry.message),
      text: own(ERROR_TEXT) ? ERROR_TEXT[code] : own(WARNING_TEXT) ? WARNING_TEXT[code] : own(MIXED_DIAGNOSTIC_TEXT) ? MIXED_DIAGNOSTIC_TEXT[code] :
        own(SAVE_TEXT) ? SAVE_TEXT[code] : null };
  }

  /* 한 줄: [CODE] 한국어 — 런타임 문구 */
  function errorLine(error) {
    var entry = describeError(error);
    return (entry.code ? "[" + entry.code + "] " : "") + (entry.text ? entry.text + " — " : "") + entry.message;
  }

  function designFileName(design) {
    var id = design && typeof design.id === "string" && design.id ? design.id : "design";
    return id.replace(/[^A-Za-z0-9._-]+/g, "-") + ".design.json";
  }

  /* 페이지에 쓸 이름 — 디자인 id를 등록 이름 문법(소문자·숫자·-)으로 */
  function pageName(design) {
    var name = String(design && design.id ? design.id : "").toLowerCase().replace(/[^a-z0-9-]+/g, "-").replace(/^-+|-+$/g, "");
    return name && /^[a-z0-9]/.test(name) && !RESERVED[name] ? name : "my-design";
  }

  function pretty(design) {
    return JSON.stringify(design, null, 2);
  }

  /* 페이지용 코드 — registerDesign은 실험 API로 0.1.1부터 있다(npm 0.1.0에는 없다) */
  function pageSnippet(design) {
    var name = pageName(design);
    var json = pretty(design).replace(/[<>&\u2028\u2029]/g, function (ch) {
      return "\\u" + ("0000" + ch.charCodeAt(0).toString(16)).slice(-4);
    }).split("\n").join("\n  ");
    return [
      "<!-- font-kku 디자인(실험 API — font-kku.js 0.1.1부터, npm 0.1.0에는 없다): 런타임 스크립트 다음에 둔다.",
      "     디자인은 표준 잉크 상자를 밝힌 글꼴(sebul·gothic 등)이나 font 속성이 없는 바탕 요소에서 그려진다. -->",
      "<script>",
      "  FontKku.registerDesign(" + JSON.stringify(name) + ", " + json + ");",
      "</script>",
      "<style>",
      "  font-kku, .font-kku { --fy-design: " + name + "; }",
      "</style>",
      previewElement(design),
      ""
    ].join("\n");
  }

  /* 후보 미리보기 설정은 디자인 등록과 별도로 바탕 요소 속성에 밝힌다. */
  function previewElement(design) {
    var preview = design && design.editor && design.editor.glyphPreview;
    if (!preview || (design.version !== "2.0" && design.version !== MIXED_VERSION)) { return ""; }
    var seed = String(preview.seed).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
    return '<font-kku seed="' + seed + '"' + (preview.jamoSeeds ? ' jamo-seeds' : '') + '>한글</font-kku>';
  }

  // ── 혼합 원천 모델(PLAN-SOURCE-001 S3) ───────────────────────────────

  function ownKey(obj, key) {
    return Boolean(obj) && Object.prototype.hasOwnProperty.call(obj, key);
  }

  /* 구판(1.0–2.0)을 건드리지 않고 명시적으로 draft-mixed 사본을 만든다.
   * 원본은 backup으로 그대로 돌려준다 — 몰래 덮어쓰지 않는다. */
  function enableMixed(design, options) {
    var opts = options || {};
    var backup = clone(design);
    if (isMixed(design)) {
      return { design: clone(design), backup: backup, converted: false, warnings: [] };
    }
    var next = clone(design) || {};
    next.version = MIXED_VERSION;
    next.mode = MIXED_MODE;
    if (typeof opts.id === "string" && opts.id.trim()) {
      next.id = opts.id.trim();
    } else if (typeof opts.idSuffix === "string" && opts.idSuffix) {
      next.id = (typeof next.id === "string" && next.id ? next.id : "my-design") + opts.idSuffix;
    }
    if (!isObject(next.sources) || !Object.keys(next.sources).length) {
      next.sources = { lines: { kind: "primitive" } };
    }
    if (!isObject(next.defaults) || !next.defaults.source || !ownKey(next.sources, next.defaults.source)) {
      next.defaults = { source: Object.keys(next.sources)[0], method: "auto" };
    }
    if (!Array.isArray(next.rules)) {
      next.rules = [];
    }
    if (!isObject(next.fallback)) {
      next.fallback = { sourceIds: [], allowPrimitive: true, onComposeFailure: "primitive", unverifiedFont: "allow-with-warning" };
    }
    return { design: next, backup: backup, converted: true, warnings: [] };
  }

  /* 혼합 디자인 → 단일 원천 구판 사본(원본은 건드리지 않는다). 잃는 원천·역할·규칙을 losses로 알린다. */
  function toLegacyCopy(design, targetMode, options) {
    var opts = options || {};
    if (!MATERIALS.some(function (entry) { return entry.mode === targetMode; })) {
      throw new TypeError("font-studio-design: targetMode is primitive, svg or font (got " + JSON.stringify(targetMode) + ")");
    }
    var original = clone(design) || {};
    var sources = isObject(original.sources) ? original.sources : {};
    var losses = { sources: [], roles: [], rules: [], fallbacks: [], dynamic: [], sprite: [] };
    var keptSources = {};
    Object.keys(sources).forEach(function (id) {
      var src = sources[id];
      if (!isObject(src)) { return; }
      if (src.kind === targetMode) {
        var copySrc = clone(src);
        delete copySrc.strokeScale;
        keptSources[id] = copySrc;
      } else {
        losses.sources.push({ id: id, kind: src.kind });
        if (src.kind === "generator") { losses.dynamic.push(id); }
        if (src.kind === "sprite") { losses.sprite.push(id); }
      }
    });
    if (!Object.keys(keptSources).length) {
      var fallbackResult = withMode(original, targetMode, opts);
      return { ok: true, design: fallbackResult.design, targetMode: targetMode, losses: losses, original: original };
    }
    var next = clone(original);
    next.mode = targetMode;
    next.sources = keptSources;
    var defaultId = next.defaults && ownKey(keptSources, next.defaults.source) ? next.defaults.source : Object.keys(keptSources)[0];
    next.defaults = { source: defaultId, method: next.defaults && next.defaults.method === "direct" ? "direct" : "auto" };
    if (isObject(next.roleSources)) {
      var keptRoles = {};
      Object.keys(next.roleSources).forEach(function (role) {
        var sid = next.roleSources[role];
        if (ownKey(keptSources, sid)) {
          keptRoles[role] = sid;
        } else {
          losses.roles.push({ role: role, sourceId: sid });
        }
      });
      if (Object.keys(keptRoles).length && targetMode === "font") {
        next.roleSources = keptRoles;
      } else {
        Object.keys(keptRoles).forEach(function (role) {
          if (keptRoles[role] !== defaultId) {
            losses.roles.push({ role: role, sourceId: keptRoles[role] });
          }
        });
        delete next.roleSources;
      }
    }
    if (Array.isArray(next.rules)) {
      var keptRules = [];
      next.rules.forEach(function (rule) {
        var ids = ruleSourceIds(rule);
        if (ids.every(function (id) { return ownKey(keptSources, id); })) {
          keptRules.push(rule);
        } else {
          losses.rules.push(rule && rule.id ? rule.id : "");
        }
      });
      next.rules = keptRules;
    }
    if (isObject(next.fallback) && Array.isArray(next.fallback.sourceIds)) {
      var keptFb = [];
      next.fallback.sourceIds.forEach(function (id) {
        if (ownKey(keptSources, id)) {
          keptFb.push(id);
        } else {
          losses.fallbacks.push(id);
        }
      });
      next.fallback.sourceIds = keptFb;
    }
    var hasGlyphs = targetMode === "font" && (Object.keys(keptSources).some(function (id) {
      return Array.isArray(keptSources[id].glyphs) && keptSources[id].glyphs.length > 0;
    }) || (isObject(next.editor) && next.editor.glyphPreview !== undefined));
    next.version = hasGlyphs ? "2.0" : isObject(next.layout) ? "1.2" : "1.1";
    if (!hasGlyphs) {
      /* 문자 후보 칸은 비어 있어도 2.0에서만 받는다 */
      Object.keys(keptSources).forEach(function (id) { delete keptSources[id].glyphs; });
      if (isObject(next.editor)) { delete next.editor.glyphPreview; }
    }
    return { ok: true, design: next, targetMode: targetMode, losses: losses, original: original };
  }

  function sourceSummary(id, source, easy) {
    if (!isObject(source)) {
      return easy ? "원천 없음" : String(id || "-");
    }
    if (source.kind === "primitive") {
      return easy ? "선·원" : "선·원 (" + id + ")";
    }
    if (source.kind === "svg") {
      var builtin = SVG_SETS.filter(function (entry) { return entry.id === source.assetSet; })[0];
      if (easy) {
        return builtin ? "그림 세트(" + builtin.label + ")" : "내 그림";
      }
      return "그림 세트 " + (source.assetSet || "-") + " (" + id + ")";
    }
    if (source.kind === "font") {
      if (easy) {
        return "기존 글꼴";
      }
      return "글꼴 " + (source.family || "-") + (source.weight ? " " + source.weight : "") + " (" + id + ")";
    }
    if (source.kind === "generator") {
      return easy ? "동적 생성기" : "동적 생성기 " + (source.generatorId || "-") + "@" + (source.revision || "-") + " (" + id + ")";
    }
    if (source.kind === "sprite") {
      return easy ? "자소판 칸" : "자소판 " + (source.sheet || "-") + " (" + id + ")";
    }
    return easy ? "알 수 없는 원천" : String(id || "-");
  }

  /* 역할별 원천 배치 요약 — 쉬운 화면과 자동화 API가 같은 표를 본다 */
  function roleAssignments(design) {
    var sources = design && isObject(design.sources) ? design.sources : {};
    var defId = design && design.defaults && design.defaults.source ? design.defaults.source : null;
    var defSrc = defId && ownKey(sources, defId) ? sources[defId] : null;
    var roleMap = design && isObject(design.roleSources) ? design.roleSources : {};
    var roles = {};
    ALL_ROLES.forEach(function (role) {
      var assigned = ownKey(roleMap, role) && ownKey(sources, roleMap[role]) ? roleMap[role] : null;
      var effectiveId = assigned || defId;
      var src = effectiveId && ownKey(sources, effectiveId) ? sources[effectiveId] : null;
      var kind = src ? src.kind : null;
      roles[role] = {
        role: role,
        label: EASY_ROLE_LABELS[role] || role,
        sourceId: effectiveId,
        explicitSourceId: assigned,
        inherited: !assigned,
        kind: kind,
        kindLabel: kind ? (SOURCE_KIND_LABELS[kind] || kind) : "",
        easySummary: sourceSummary(effectiveId, src, true),
        summary: sourceSummary(effectiveId, src, false),
        source: src ? clone(src) : null
      };
    });
    var list = Object.keys(sources).map(function (id) {
      var src = sources[id];
      return {
        id: id,
        kind: src && src.kind ? src.kind : null,
        kindLabel: src && src.kind ? (SOURCE_KIND_LABELS[src.kind] || src.kind) : "",
        easySummary: sourceSummary(id, src, true),
        summary: sourceSummary(id, src, false),
        source: clone(src)
      };
    });
    return {
      isMixed: isMixed(design),
      version: design && design.version ? design.version : null,
      mode: design && design.mode ? design.mode : null,
      defaultSourceId: defId,
      defaultSource: defSrc ? clone(defSrc) : null,
      roles: roles,
      sources: list
    };
  }

  function nextSourceId(sources, base) {
    if (!ownKey(sources, base)) {
      return base;
    }
    var n = 2;
    while (ownKey(sources, base + "-" + n)) {
      n += 1;
    }
    return base + "-" + n;
  }

  function sameSourceSpec(existing, candidate) {
    if (!isObject(existing) || !isObject(candidate) || existing.kind !== candidate.kind) {
      return false;
    }
    if (candidate.kind === "primitive") {
      return (existing.strokeScale || null) === (candidate.strokeScale || null);
    }
    if (candidate.kind === "svg") {
      return existing.assetSet === candidate.assetSet && stableJson(existing.cells || null) === stableJson(candidate.cells || null);
    }
    if (candidate.kind === "font") {
      return existing.family === candidate.family && (existing.weight || null) === (candidate.weight || null) &&
        (existing.style || null) === (candidate.style || null) && (existing.stretch || null) === (candidate.stretch || null);
    }
    if (candidate.kind === "generator") {
      return existing.generatorId === candidate.generatorId && existing.revision === candidate.revision &&
        stableJson(existing.params || null) === stableJson(candidate.params || null);
    }
    if (candidate.kind === "sprite") {
      return existing.sheet === candidate.sheet && (existing.sheetType || "registered") === (candidate.sheetType || "registered") &&
        stableJson(existing.slices || null) === stableJson(candidate.slices || null);
    }
    return false;
  }

  function buildSourceFromSpec(spec) {
    if (!isObject(spec) || typeof spec.kind !== "string") {
      throw new TypeError("font-studio-design: source spec requires kind");
    }
    if (SOURCE_KINDS.indexOf(spec.kind) < 0) {
      throw new TypeError("font-studio-design: unknown source kind " + JSON.stringify(spec.kind));
    }
    if (spec.kind === "primitive") {
      var prim = { kind: "primitive" };
      if (typeof spec.strokeScale === "number") { prim.strokeScale = spec.strokeScale; }
      return prim;
    }
    if (spec.kind === "svg") {
      var assetSet = typeof spec.assetSet === "string" && spec.assetSet.trim() ? spec.assetSet.trim().toLowerCase() : SVG_SETS[0].id;
      var svg = { kind: "svg", assetSet: assetSet };
      if (Array.isArray(spec.cells)) { svg.cells = spec.cells.slice(); }
      if (typeof spec.strokeScale === "number") { svg.strokeScale = spec.strokeScale; }
      return svg;
    }
    if (spec.kind === "font") {
      var family = cleanFamily(spec.family) || DEFAULT_FAMILY;
      var font = { kind: "font", family: family };
      if (typeof spec.weight === "number" && Number.isInteger(spec.weight) && spec.weight >= 1 && spec.weight <= 1000) {
        font.weight = spec.weight;
      }
      if (typeof spec.style === "string" && spec.style.trim() && spec.style.trim() !== "normal") {
        font.style = spec.style.trim();
      }
      if (typeof spec.stretch === "string" && spec.stretch.trim() && spec.stretch.trim() !== "normal") {
        font.stretch = spec.stretch.trim();
      }
      if (typeof spec.strokeScale === "number") { font.strokeScale = spec.strokeScale; }
      return font;
    }
    if (spec.kind === "generator") {
      var gen = { kind: "generator", generatorId: String(spec.generatorId || ""), revision: String(spec.revision || "") };
      if (isObject(spec.params)) { gen.params = clone(spec.params); }
      if (Array.isArray(spec.inputs)) { gen.inputs = spec.inputs.slice(); }
      if (spec.cap) { gen.cap = spec.cap; }
      if (spec.join) { gen.join = spec.join; }
      if (typeof spec.strokeScale === "number") { gen.strokeScale = spec.strokeScale; }
      return gen;
    }
    var sp = { kind: "sprite", sheet: String(spec.sheet || ""), slices: isObject(spec.slices) ? clone(spec.slices) : {} };
    if (spec.sheetType) { sp.sheetType = spec.sheetType; }
    if (spec.revision) { sp.revision = spec.revision; }
    if (spec.paint) { sp.paint = spec.paint; }
    if (spec.rendering) { sp.rendering = spec.rendering; }
    if (isObject(spec.grid)) { sp.grid = clone(spec.grid); }
    if (typeof spec.strokeScale === "number") { sp.strokeScale = spec.strokeScale; }
    return sp;
  }

  /* 역할(initial·medial·final·standalone·default)의 원천 바꾸기.
   * 단일 원천 구판에서 다른 종류의 원천을 고르려면 options.allowMixed === true가 있어야 한다(몰래 혼합 판으로 바꾸지 않는다). */
  function withRoleSource(design, role, spec, options) {
    var opts = options || {};
    var validRole = role === "default" || ALL_ROLES.indexOf(role) >= 0;
    if (!validRole) {
      throw new TypeError("font-studio-design: role is initial, medial, final, standalone or default (got " + JSON.stringify(role) + ")");
    }
    var current = clone(design) || {};
    var backup = null;
    var converted = false;
    /* 역할 지정 풀기(기본 원천 따르기) */
    if (spec === null || spec === undefined || (isObject(spec) && spec.inherit === true)) {
      if (role === "default") {
        return { ok: false, code: "DESIGN_SOURCE_UNKNOWN", design: null, backup: null, converted: false, sourceId: null };
      }
      if (isObject(current.roleSources)) {
        delete current.roleSources[role];
        if (!Object.keys(current.roleSources).length) {
          delete current.roleSources;
        }
      }
      return { ok: true, design: current, backup: null, converted: false, sourceId: current.defaults ? current.defaults.source : null, warnings: [] };
    }
    var sources = isObject(current.sources) ? current.sources : {};
    var requestedKind = null;
    if (isObject(spec) && typeof spec.sourceId === "string" && spec.sourceId) {
      if (!ownKey(sources, spec.sourceId)) {
        return { ok: false, code: "DESIGN_SOURCE_UNKNOWN", design: null, backup: null, converted: false, sourceId: null };
      }
      requestedKind = sources[spec.sourceId] && sources[spec.sourceId].kind;
    } else if (isObject(spec) && typeof spec.kind === "string") {
      requestedKind = spec.kind;
    } else {
      throw new TypeError("font-studio-design: spec must be { sourceId }, { kind, ... }, { inherit: true } or null");
    }
    var needsMixed = !isMixed(current) && (requestedKind !== current.mode || requestedKind === "generator" || requestedKind === "sprite");
    if (needsMixed) {
      if (opts.allowMixed !== true) {
        return { ok: false, code: "MIXED_OPT_IN_REQUIRED", design: null, backup: null, converted: false, sourceId: null };
      }
      var enabled = enableMixed(current, opts);
      current = enabled.design;
      backup = enabled.backup;
      converted = enabled.converted;
      sources = current.sources;
    }
    var sourceId;
    if (typeof spec.sourceId === "string" && spec.sourceId) {
      sourceId = spec.sourceId;
    } else {
      var built = buildSourceFromSpec(spec);
      var preferredId = typeof spec.id === "string" && SOURCE_ID.test(spec.id) ? spec.id : null;
      if (preferredId && ownKey(sources, preferredId) && sources[preferredId].kind === built.kind) {
        sources[preferredId] = built;
        sourceId = preferredId;
      } else {
        var match = Object.keys(sources).filter(function (id) { return sameSourceSpec(sources[id], built); })[0];
        if (match && !preferredId) {
          sourceId = match;
        } else {
          var baseName = preferredId || (built.kind === "font" ? (role === "initial" ? "title" : "font-" + role)
            : built.kind === "svg" ? (role === "medial" ? "ink" : "svg-" + role)
            : built.kind === "primitive" ? "lines"
            : built.kind + "-" + role);
          sourceId = nextSourceId(sources, baseName);
          sources[sourceId] = built;
        }
      }
      current.sources = sources;
    }
    if (role === "default") {
      current.defaults = Object.assign({}, isObject(current.defaults) ? current.defaults : { method: "auto" }, { source: sourceId });
    } else {
      current.roleSources = isObject(current.roleSources) ? current.roleSources : {};
      current.roleSources[role] = sourceId;
    }
    return { ok: true, design: current, backup: backup, converted: converted, sourceId: sourceId, warnings: [] };
  }

  /* 대체 원천(fallback.sourceIds / allowPrimitive) 설정 — 원본을 바꾸지 않는다 */
  function withFallbackSources(design, sourceIds, options) {
    var opts = options || {};
    var next = clone(design) || {};
    var sources = isObject(next.sources) ? next.sources : {};
    var list = Array.isArray(sourceIds) ? sourceIds.filter(function (id) { return typeof id === "string" && id; }) : [];
    var seen = {};
    list = list.filter(function (id) {
      if (seen[id]) { return false; }
      seen[id] = true;
      return true;
    });
    for (var i = 0; i < list.length; i += 1) {
      if (!ownKey(sources, list[i])) {
        return { ok: false, code: "DESIGN_SOURCE_UNKNOWN", design: null, missingSourceId: list[i] };
      }
    }
    next.fallback = Object.assign(
      { sourceIds: [], allowPrimitive: true, onComposeFailure: "primitive", unverifiedFont: "allow-with-warning" },
      isObject(next.fallback) ? next.fallback : {},
      { sourceIds: list }
    );
    if (typeof opts.allowPrimitive === "boolean") {
      next.fallback.allowPrimitive = opts.allowPrimitive;
    }
    if (opts.onComposeFailure === "error" || opts.onComposeFailure === "direct" || opts.onComposeFailure === "primitive") {
      next.fallback.onComposeFailure = opts.onComposeFailure;
    }
    return { ok: true, design: next };
  }

  /* 문서 예시(resolution.md §2 / studio.md §1)의 시작용 혼합 디자인 생성기 */
  function createMixedStarter(profiles, options) {
    var opts = options || {};
    var profile = profiles && profiles[FIXED_PROFILE];
    var out = {
      version: MIXED_VERSION,
      id: opts.id || "mixed-starter",
      title: opts.title || "혼합 글꼴",
      mode: MIXED_MODE,
      sources: {
        title: { kind: "font", family: cleanFamily(opts.fontFamily) || "Malgun Gothic", weight: opts.fontWeight || 700 },
        ink: { kind: "svg", assetSet: typeof opts.assetSet === "string" && opts.assetSet.trim() ? opts.assetSet.trim().toLowerCase() : SVG_SETS[0].id },
        lines: { kind: "primitive" }
      },
      defaults: { source: "lines", method: "auto" },
      roleSources: { initial: "title", medial: "ink", final: "lines" },
      rules: [],
      fallback: {
        sourceIds: ["lines"],
        allowPrimitive: true,
        onComposeFailure: "primitive",
        unverifiedFont: "allow-with-warning"
      }
    };
    if (profile && profile.revision !== undefined) {
      out.layout = { profile: FIXED_PROFILE, revision: profile.revision };
    }
    return out;
  }

  function easyFallbackReason(design, syllable, slot, prov) {
    var sources = design && isObject(design.sources) ? design.sources : {};
    var reqId = prov && prov.requestedSource ? prov.requestedSource.id : null;
    var reqSrc = reqId && ownKey(sources, reqId) ? sources[reqId] : null;
    var resId = prov && prov.resolvedSource ? prov.resolvedSource.id : null;
    var resSrc = resId && ownKey(sources, resId) ? sources[resId] : null;
    var roleText = slot.role === "head" ? "머리 음절" : (EASY_ROLE_LABELS[slot.role] || "자모");
    var reqName = reqSrc ? sourceSummary(reqId, reqSrc, true) : "고른 원천";
    var resName = resSrc ? sourceSummary(resId, resSrc, true) : (prov && prov.resolvedSource && prov.resolvedSource.kind === "primitive" ? "선·원" : "대체 원천");
    var reason = (prov && prov.fallback && prov.fallback.reason) || slot.diagnostic || "SOURCE_MISSING";
    var why = reason === "SET_UNREGISTERED" ? reqName + " 세트가 아직 열리지 않아"
      : reason === "SET_PENDING" ? reqName + " 세트를 불러오는 중이라"
      : reason === "HEAD_SOURCE_CONFLICT" ? "첫소리와 모음 원천이 서로 달라"
      : reason === "DYNAMIC_GENERATOR_UNATTACHED" ? "동적 생성기가 연결되지 않아"
      : reason === "SPRITE_BOUNDS_UNCONFIRMED" ? "자소판 칸 경계가 확정되지 않아"
      : reqName + "에 " + Util.josa(slot.jamo, "이/가") + " 없어";
    return "'" + syllable + "'의 " + roleText + " " + slot.jamo + " — " + why + " " + Util.josa(resName, "으로/로") + " 대신 그렸어요";
  }

  /* TTF·WOFF 내보내기 가능 여부 — FontStudioRefusals의 정확한 코드(EXPORT_MIXED_UNSUPPORTED·EXPORT_DYNAMIC_UNSUPPORTED·EXPORT_UNSUPPORTED_FACE)로 맞춘다 */
  function exportEligibility(design, text, options) {
    return eligibilityFor(design, text, options, null);
  }

  function eligibilityFor(design, text, options, known) {
    var Res = ruleResolution();
    var Ref = refusalsModel();
    var makeRefusal = function (code, reason) {
      if (Ref && Ref.has(code)) {
        return Ref.make(code, reason ? { reason: reason } : {});
      }
      return { code: code, message: reason || MIXED_DIAGNOSTIC_TEXT[code] || code };
    };
    if (!isObject(design)) {
      return { ok: true, code: null, refusal: null, blockers: [], hasHiddenBlockers: false, hiddenSources: [] };
    }
    if (Res && typeof Res.analyzeDependencies === "function") {
      if (known || Res.validateDesign(design, options).ok) {
        var deps = known || Res.analyzeDependencies(design, text || "", options);
        var elig = deps.exportEligibility;
        var code = elig.ok ? null : (elig.code || "EXPORT_MIXED_UNSUPPORTED");
        return {
          ok: elig.ok,
          code: code,
          refusal: code ? makeRefusal(code) : null,
          /* 분석 결과의 두 목록은 따로 고칠 수 있는 사본으로 남긴다. */
          blockers: known ? clone(elig.blockers) : elig.blockers,
          hasHiddenBlockers: elig.hasHiddenBlockers,
          hiddenSources: known ? clone(deps.hiddenSources) : deps.hiddenSources
        };
      }
    }
    var sources = isObject(design.sources) ? design.sources : {};
    var hasGen = Object.keys(sources).some(function (id) { return sources[id] && sources[id].kind === "generator"; });
    if (hasGen) {
      return { ok: false, code: "EXPORT_DYNAMIC_UNSUPPORTED", refusal: makeRefusal("EXPORT_DYNAMIC_UNSUPPORTED"), blockers: [{ code: "EXPORT_DYNAMIC_UNSUPPORTED" }], hasHiddenBlockers: false, hiddenSources: [] };
    }
    if (isMixed(design) || Object.keys(sources).some(function (id) { return sources[id] && sources[id].kind === "sprite"; })) {
      return { ok: false, code: "EXPORT_MIXED_UNSUPPORTED", refusal: makeRefusal("EXPORT_MIXED_UNSUPPORTED"), blockers: [{ code: "EXPORT_MIXED_UNSUPPORTED" }], hasHiddenBlockers: false, hiddenSources: [] };
    }
    if (design.mode === "font") {
      return { ok: false, code: "EXPORT_UNSUPPORTED_FACE", refusal: makeRefusal("EXPORT_UNSUPPORTED_FACE"), blockers: [{ code: "EXPORT_UNSUPPORTED_FACE" }], hasHiddenBlockers: false, hiddenSources: [] };
    }
    return { ok: true, code: null, refusal: null, blockers: [], hasHiddenBlockers: false, hiddenSources: [] };
  }

  function recipeCatalog() {
    return (typeof module !== "undefined" && module.exports && typeof require === "function" ? require("./font-studio-recipe-catalog.js") : global.FontStudioRecipeCatalog) || null;
  }

  function spriteBorrowModel() {
    return (typeof module !== "undefined" && module.exports && typeof require === "function" ? require("./font-kku-sprite-borrow.js") : global.FontKkuSpriteBorrow) || null;
  }

  function finiteNum(value) {
    return typeof value === "number" && Number.isFinite(value);
  }

  /* S4 정밀 제어: 자모·역할 단위 또는 조립식 조각(part) 단위 원천 예외 지정.
   * spec: { jamo, role?, recipe?, part?, sourceId?, sourceSpec?, method?, partMethod? }
   * 단일 원천 구판에서 다른 종류의 원천을 쓰려면 options.allowMixed === true(또는 spec.allowMixed === true)가 필요하다. */
  function withPartOverride(design, spec, options) {
    var input = isObject(spec) ? spec : {};
    var opts = isObject(options) ? options : {};
    var allowMixed = opts.allowMixed === true || input.allowMixed === true;
    var jamo = typeof input.jamo === "string" ? input.jamo.trim() : "";
    if (jamo.length !== 1) {
      return { ok: false, code: "DESIGN_RULE_MATCH", design: null, message: "자모 한 글자를 지정하세요" };
    }
    var role = input.role === undefined || input.role === null || input.role === "" || input.role === "any" ? null : String(input.role);
    if (role !== null && ALL_ROLES.indexOf(role) < 0) {
      return { ok: false, code: "DESIGN_ROLE_INVALID", design: null, message: "역할은 initial·medial·final·standalone 가운데 하나입니다" };
    }
    var part = typeof input.part === "string" && input.part.trim() ? input.part.trim() : null;
    var current = clone(design) || {};
    var sources = isObject(current.sources) ? current.sources : {};
    var requestedKind = null;
    if (typeof input.sourceId === "string" && input.sourceId) {
      if (!ownKey(sources, input.sourceId)) {
        return { ok: false, code: "DESIGN_SOURCE_UNKNOWN", design: null, message: "sources에 없는 원천입니다: " + input.sourceId };
      }
      requestedKind = sources[input.sourceId] && sources[input.sourceId].kind;
    } else if (isObject(input.sourceSpec) && typeof input.sourceSpec.kind === "string") {
      requestedKind = input.sourceSpec.kind;
    } else {
      return { ok: false, code: "DESIGN_SOURCE_UNKNOWN", design: null, message: "sourceId 또는 sourceSpec이 필요합니다" };
    }

    var backup = null;
    var converted = false;
    var needsMixed = !isMixed(current) && (requestedKind !== current.mode || requestedKind === "generator" || requestedKind === "sprite");
    if (needsMixed) {
      if (!allowMixed) {
        return { ok: false, code: "MIXED_OPT_IN_REQUIRED", design: null, backup: null, converted: false };
      }
      var enabled = enableMixed(current, opts);
      current = enabled.design;
      backup = enabled.backup;
      converted = enabled.converted;
      sources = current.sources;
    }

    var sourceId;
    if (typeof input.sourceId === "string" && input.sourceId) {
      sourceId = input.sourceId;
    } else {
      var built = buildSourceFromSpec(input.sourceSpec);
      var preferredId = typeof input.sourceSpec.id === "string" && SOURCE_ID.test(input.sourceSpec.id) ? input.sourceSpec.id : null;
      if (preferredId && ownKey(sources, preferredId) && sources[preferredId].kind === built.kind) {
        sources[preferredId] = built;
        sourceId = preferredId;
      } else {
        var found = Object.keys(sources).filter(function (id) { return sameSourceSpec(sources[id], built); })[0];
        if (found && !preferredId) {
          sourceId = found;
        } else {
          var hexBase = ("0000" + jamo.charCodeAt(0).toString(16)).slice(-4);
          sourceId = nextSourceId(sources, preferredId || (built.kind + "-u" + hexBase));
          sources[sourceId] = built;
        }
      }
      current.sources = sources;
    }

    var rules = Array.isArray(current.rules) ? current.rules.slice() : [];
    var hex = ("0000" + jamo.charCodeAt(0).toString(16)).slice(-4);
    var existingIdx = -1;
    for (var i = 0; i < rules.length; i += 1) {
      var r = rules[i];
      var m = r && isObject(r.match) ? r.match : null;
      if (m && m.jamo === jamo && (m.role || null) === role && m.vowelLayout === undefined && m.hasFinal === undefined) {
        existingIdx = i;
        break;
      }
    }

    var ruleId;
    if (part) {
      var catalog = recipeCatalog();
      var recipeId = typeof input.recipe === "string" && input.recipe.trim() ? input.recipe.trim()
        : (catalog && catalog.defaults && ownKey(catalog.defaults, jamo) ? catalog.defaults[jamo] : null);
      if (!recipeId) {
        return { ok: false, code: "DESIGN_RECIPE_INVALID", design: null, message: jamo + "에 맞는 조립식을 찾지 못했습니다" };
      }
      if (catalog && Array.isArray(catalog.recipes)) {
        var rec = catalog.recipes.filter(function (entry) { return entry.id === recipeId && entry.target === jamo; })[0];
        if (!rec) {
          return { ok: false, code: "DESIGN_RECIPE_INVALID", design: null, message: "조립식 " + Util.josa(recipeId, "은/는") + " " + jamo + "용이 아닙니다" };
        }
        var partOk = (rec.parts || []).some(function (p) { return p.id === part && p.jamo !== undefined; });
        if (!partOk) {
          return { ok: false, code: "DESIGN_BINDING_INVALID", design: null, message: "조각 " + Util.josa(part, "은/는") + " 조립식 " + recipeId + "의 자모 조각이 아닙니다" };
        }
      }
      var existing = existingIdx >= 0 ? clone(rules[existingIdx]) : null;
      var bindings = existing && isObject(existing.apply) && existing.apply.recipe === recipeId && isObject(existing.apply.bindings)
        ? clone(existing.apply.bindings) : {};
      var bindingEntry = { source: sourceId };
      if (input.partMethod === "auto" || input.partMethod === "direct" || input.partMethod === "compose") {
        bindingEntry.method = input.partMethod;
      }
      bindings[part] = bindingEntry;
      var applyObj = Object.assign(
        existing && isObject(existing.apply) ? clone(existing.apply) : {},
        { method: "compose", recipe: recipeId, bindings: bindings }
      );
      var matchObj = role ? { jamo: jamo, role: role } : { jamo: jamo };
      if (existing) {
        ruleId = existing.id;
        rules[existingIdx] = { id: ruleId, match: matchObj, apply: applyObj };
      } else {
        ruleId = nextSourceId(rules.reduce(function (m, x) { if (x && x.id) { m[x.id] = true; } return m; }, {}),
          "part-" + (role || "any") + "-u" + hex);
        rules.push({ id: ruleId, match: matchObj, apply: applyObj });
      }
    } else {
      var prev = existingIdx >= 0 ? clone(rules[existingIdx]) : null;
      var nextApply = Object.assign(prev && isObject(prev.apply) ? clone(prev.apply) : {}, { source: sourceId });
      if (input.method === "auto" || input.method === "direct" || input.method === "compose") {
        nextApply.method = input.method;
        if (input.method === "direct") {
          delete nextApply.recipe;
          delete nextApply.bindings;
        }
      }
      if (Util.fixedCompound(current, jamo, role, nextApply.method)) {
        return { ok: false, code: "DESIGN_FIXED_COMPOUND", design: null, message: ERROR_TEXT.DESIGN_FIXED_COMPOUND };
      }
      var matchPlain = role ? { jamo: jamo, role: role } : { jamo: jamo };
      if (prev) {
        ruleId = prev.id;
        rules[existingIdx] = { id: ruleId, match: matchPlain, apply: nextApply };
      } else {
        ruleId = nextSourceId(rules.reduce(function (m, x) { if (x && x.id) { m[x.id] = true; } return m; }, {}),
          "pick-" + (role || "any") + "-u" + hex);
        rules.push({ id: ruleId, match: matchPlain, apply: nextApply });
      }
    }
    current.rules = rules;
    return { ok: true, design: current, ruleId: ruleId, sourceId: sourceId, backup: backup, converted: converted };
  }

  /* S4 기호·문자 후보 재료(# - ; | $ 등) 지정 — draft-mixed 또는 2.0 글꼴 소스에 glyphs 매핑과 preview seed를 기록한다 */
  function withSymbolMaterial(design, spec, options) {
    var input = isObject(spec) ? spec : {};
    var opts = isObject(options) ? options : {};
    var allowMixed = opts.allowMixed === true || input.allowMixed === true;
    var jamo = typeof input.jamo === "string" ? input.jamo.trim() : "";
    if (jamo.length !== 1) {
      return { ok: false, code: "DESIGN_GLYPHS_INVALID", design: null, message: "자모 한 글자를 지정하세요" };
    }
    var role = input.role === undefined || input.role === null || input.role === "" || input.role === "any" ? null : String(input.role);
    if (role !== null && ALL_ROLES.indexOf(role) < 0) {
      return { ok: false, code: "DESIGN_ROLE_INVALID", design: null, message: "역할은 initial·medial·final·standalone 가운데 하나입니다" };
    }
    var rawCands = Array.isArray(input.candidates) ? input.candidates
      : (typeof input.text === "string" && input.text ? [input.text] : []);
    var candidates = [];
    rawCands.forEach(function (entry, idx) {
      if (typeof entry === "string" && entry.length) {
        candidates.push({ id: "sym-" + (idx + 1), text: entry });
      } else if (isObject(entry) && typeof entry.text === "string" && entry.text.length) {
        candidates.push({
          id: typeof entry.id === "string" && SOURCE_ID.test(entry.id) ? entry.id : ("sym-" + (idx + 1)),
          text: entry.text
        });
      }
    });
    if (!candidates.length) {
      return { ok: false, code: "DESIGN_GLYPHS_INVALID", design: null, message: "최소 한 개의 기호·문자 후보가 필요합니다" };
    }
    var part = typeof input.part === "string" && input.part.trim() ? input.part.trim() : null;
    var resolvedRecipe = typeof input.recipe === "string" && input.recipe.trim() ? input.recipe.trim() : null;
    var mappingJamo = jamo;
    if (part) {
      var catalog = recipeCatalog();
      var recipeId = resolvedRecipe || (catalog && catalog.defaults && ownKey(catalog.defaults, jamo) ? catalog.defaults[jamo] : null);
      if (!recipeId) {
        return { ok: false, code: "DESIGN_RECIPE_INVALID", design: null, message: jamo + "에 맞는 조립식을 찾지 못했습니다" };
      }
      if (catalog && Array.isArray(catalog.recipes)) {
        var rec = catalog.recipes.filter(function (entry) { return entry.id === recipeId && entry.target === jamo; })[0];
        if (!rec) {
          return { ok: false, code: "DESIGN_RECIPE_INVALID", design: null, message: "조립식 " + Util.josa(recipeId, "은/는") + " " + jamo + "용이 아닙니다" };
        }
        var partDef = (rec.parts || []).filter(function (p) { return p.id === part && p.jamo !== undefined; })[0];
        if (!partDef) {
          return { ok: false, code: "DESIGN_BINDING_INVALID", design: null, message: "조각 " + Util.josa(part, "은/는") + " 조립식 " + recipeId + "의 자모 조각이 아닙니다" };
        }
        mappingJamo = partDef.jamo;
      }
      resolvedRecipe = recipeId;
    }
    var current = clone(design) || {};
    var backup = null;
    var converted = false;
    if (!isMixed(current) && current.mode !== "font") {
      if (!allowMixed) {
        return { ok: false, code: "MIXED_OPT_IN_REQUIRED", design: null, backup: null, converted: false };
      }
      var enabled = enableMixed(current, opts);
      current = enabled.design;
      backup = enabled.backup;
      converted = enabled.converted;
    }
    var sources = isObject(current.sources) ? current.sources : {};
    var sourceId = typeof input.sourceId === "string" && input.sourceId && ownKey(sources, input.sourceId) && sources[input.sourceId].kind === "font"
      ? input.sourceId : null;
    if (!sourceId) {
      var preferredId = typeof input.sourceId === "string" && SOURCE_ID.test(input.sourceId) ? input.sourceId : "symbols";
      if (ownKey(sources, preferredId) && sources[preferredId].kind === "font") {
        sourceId = preferredId;
      } else {
        sourceId = nextSourceId(sources, preferredId);
        sources[sourceId] = { kind: "font", family: cleanFamily(input.family) || "Malgun Gothic" };
        if (typeof input.weight === "number" && Number.isInteger(input.weight) && input.weight >= 1 && input.weight <= 1000) {
          sources[sourceId].weight = input.weight;
        }
      }
    }
    var fontSrc = clone(sources[sourceId]);
    if (typeof input.family === "string" && input.family.trim()) {
      fontSrc.family = input.family.trim();
    }
    var glyphs = Array.isArray(fontSrc.glyphs) ? fontSrc.glyphs.filter(function (entry) {
      return !(entry && entry.jamo === mappingJamo && (entry.role || null) === role);
    }) : [];
    var selected = typeof input.selected === "string" && candidates.some(function (c) { return c.id === input.selected; })
      ? input.selected : candidates[0].id;
    var mapping = { jamo: mappingJamo, candidates: candidates, selected: selected };
    if (role) { mapping.role = role; }
    if (input.locked === true) { mapping.locked = true; }
    glyphs.push(mapping);
    fontSrc.glyphs = glyphs;
    sources[sourceId] = fontSrc;
    current.sources = sources;
    if (!isMixed(current) && current.version !== "2.0") {
      current.version = "2.0";
    }
    if (typeof input.seed === "string" && input.seed.trim()) {
      current.editor = Object.assign({}, isObject(current.editor) ? current.editor : {}, {
        glyphPreview: { seed: input.seed.trim(), jamoSeeds: Boolean(input.jamoSeeds) }
      });
    }
    if (input.assignRule !== false) {
      var ruled = withPartOverride(current, {
        jamo: jamo,
        role: role,
        recipe: resolvedRecipe,
        part: part,
        sourceId: sourceId,
        method: part ? undefined : (input.method || "direct"),
        partMethod: part ? "direct" : undefined
      }, { allowMixed: true });
      if (!ruled.ok) {
        return ruled;
      }
      current = ruled.design;
    }
    return { ok: true, design: current, sourceId: sourceId, mappingJamo: mappingJamo, backup: backup, converted: converted };
  }

  /* S5 동적 생성기 메타데이터·연결 상태 읽기 전용 점검 — 절대 함수를 실행·탐색·다운로드하지 않는다 */
  function inspectGenerators(design, options) {
    var opts = isObject(options) ? options : {};
    var sources = design && isObject(design.sources) ? design.sources : {};
    var attachedMap = isObject(opts.generators) ? opts.generators : {};
    var out = [];
    Object.keys(sources).sort().forEach(function (id) {
      var src = sources[id];
      if (!isObject(src) || src.kind !== "generator") {
        return;
      }
      var genId = typeof src.generatorId === "string" ? src.generatorId : "";
      var rev = typeof src.revision === "string" ? src.revision : "";
      var live = ownKey(attachedMap, genId) && isObject(attachedMap[genId]) ? attachedMap[genId] : null;
      var status = !live ? "unattached" : (live.revision && rev && live.revision !== rev ? "version-mismatch" : "attached");
      var easyStatus = status === "attached" ? "페이지에서 연결됨"
        : status === "version-mismatch" ? "연결된 생성기 판이 디자인과 다름"
        : "아직 연결되지 않음 (문서 열기만으로 실행하지 않음)";
      out.push({
        sourceId: id,
        generatorId: genId,
        revision: rev,
        params: isObject(src.params) ? clone(src.params) : {},
        inputs: Array.isArray(src.inputs) ? src.inputs.slice() : [],
        cap: src.cap || null,
        join: src.join || null,
        status: status,
        attachedRevision: live && live.revision ? String(live.revision) : null,
        calls: live && typeof live.calls === "number" ? live.calls : 0,
        errors: live && typeof live.errors === "number" ? live.errors : 0,
        codeExecuted: false,
        exportBlockCode: "EXPORT_DYNAMIC_UNSUPPORTED",
        easyStatus: easyStatus,
        preciseStatus: genId + "@" + rev + " [" + status + "]"
      });
    });
    return out;
  }

  /* S6 자소판 칸 빌리기 상태·경계 확인 관문 점검(원본 자소판·design.json 비파괴) */
  function inspectSprites(design, options) {
    var opts = isObject(options) ? options : {};
    var sources = design && isObject(design.sources) ? design.sources : {};
    var Borrow = spriteBorrowModel();
    var reload = Borrow && typeof Borrow.prepareReload === "function"
      ? Borrow.prepareReload(design, opts.sheets || null) : null;
    var out = [];
    Object.keys(sources).sort().forEach(function (id) {
      var src = sources[id];
      if (!isObject(src) || src.kind !== "sprite") {
        return;
      }
      var slices = isObject(src.slices) ? src.slices : {};
      var reloadEntry = reload && reload.sources && reload.sources[id] ? reload.sources[id] : null;
      var sliceList = [];
      var unconfirmedCount = 0;
      var readyCount = 0;
      Object.keys(slices).sort().forEach(function (sliceKey) {
        var sl = slices[sliceKey];
        if (!isObject(sl)) { return; }
        var confirmed = sl.boundsConfirmed === true;
        var rel = reloadEntry && reloadEntry.slices && reloadEntry.slices[sliceKey] ? reloadEntry.slices[sliceKey] : null;
        var status = !confirmed ? "unconfirmed"
          : (rel && rel.status === "missing-sheet" && !opts.sheets ? "confirmed-pending-sheet"
            : (rel ? rel.status : "ready"));
        var diagnostic = !confirmed ? "SPRITE_BOUNDS_UNCONFIRMED" : (rel ? rel.diagnostic : null);
        if (!confirmed) { unconfirmedCount += 1; }
        if (status === "ready" || status === "confirmed-pending-sheet") { readyCount += 1; }
        sliceList.push({
          sliceKey: sliceKey,
          cellKey: sl.cellKey || null,
          inkBox: Array.isArray(sl.inkBox) ? sl.inkBox.slice() : null,
          anchor: Array.isArray(sl.anchor) ? sl.anchor.slice() : [0.5, 0.5],
          margin: Array.isArray(sl.margin) ? sl.margin.slice() : [0, 0, 0, 0],
          fit: sl.fit || "preserve-aspect",
          rotate: typeof sl.rotate === "number" ? sl.rotate : 0,
          boundsConfirmed: confirmed,
          boundsSource: sl.boundsSource || null,
          status: status,
          diagnostic: diagnostic
        });
      });
      out.push({
        sourceId: id,
        sheet: src.sheet || "",
        sheetType: src.sheetType || "profile",
        revision: src.revision || null,
        paint: src.paint || "auto",
        rendering: src.rendering || "auto",
        grid: isObject(src.grid) ? clone(src.grid) : null,
        slices: sliceList,
        unconfirmedCount: unconfirmedCount,
        readyCount: readyCount,
        keepOnOriginalSprite: unconfirmedCount > 0,
        exportBlockCode: "EXPORT_MIXED_UNSUPPORTED"
      });
    });
    return out;
  }

  /* S6 자소판 칸 경계 명시적 확인(boundsConfirmed: true) — inkBox·anchor·margin·fit 검토 후 승인 */
  function confirmSpriteBounds(design, spec) {
    var input = isObject(spec) ? spec : {};
    var sourceId = typeof input.sourceId === "string" ? input.sourceId : "";
    var sliceKey = typeof input.sliceKey === "string" ? input.sliceKey : "";
    var current = clone(design) || {};
    var sources = isObject(current.sources) ? current.sources : {};
    var src = sourceId && ownKey(sources, sourceId) ? sources[sourceId] : null;
    if (!src || src.kind !== "sprite") {
      return { ok: false, code: "DESIGN_SOURCE_UNKNOWN", design: null, message: "자소판 원천을 찾지 못했습니다: " + sourceId };
    }
    var slices = isObject(src.slices) ? src.slices : {};
    if (!sliceKey || !ownKey(slices, sliceKey) || !isObject(slices[sliceKey])) {
      return { ok: false, code: "SPRITE_CELL_MISSING", design: null, message: "자소판 칸을 찾지 못했습니다: " + sliceKey };
    }
    var nextSlice = clone(slices[sliceKey]);
    if (input.inkBox !== undefined) {
      var b = input.inkBox;
      if (!Array.isArray(b) || b.length !== 4 || !b.every(finiteNum) || !(b[0] >= 0 && b[1] >= 0 && b[2] <= 100 && b[3] <= 100 && b[0] < b[2] && b[1] < b[3])) {
        return { ok: false, code: "DESIGN_SOURCE_INVALID", design: null, message: "inkBox는 0..100 범위의 [x0, y0, x1, y1] (x0<x1, y0<y1)여야 합니다" };
      }
      nextSlice.inkBox = b.slice();
    }
    if (input.anchor !== undefined) {
      var a = input.anchor;
      if (!Array.isArray(a) || a.length !== 2 || !a.every(finiteNum) || a[0] < 0 || a[0] > 1 || a[1] < 0 || a[1] > 1) {
        return { ok: false, code: "DESIGN_SOURCE_INVALID", design: null, message: "anchor는 0..1 범위의 [ax, ay]여야 합니다" };
      }
      nextSlice.anchor = a.slice();
    }
    if (input.margin !== undefined) {
      var m = input.margin;
      if (!Array.isArray(m) || m.length !== 4 || !m.every(finiteNum) || m.some(function (v) { return v < 0 || v > 50; })) {
        return { ok: false, code: "DESIGN_SOURCE_INVALID", design: null, message: "margin은 0..50 범위의 [t, r, b, l]여야 합니다" };
      }
      nextSlice.margin = m.slice();
    }
    if (input.fit !== undefined) {
      if (input.fit !== "preserve-aspect" && input.fit !== "allow-anisotropic") {
        return { ok: false, code: "DESIGN_SOURCE_INVALID", design: null, message: "fit은 preserve-aspect 또는 allow-anisotropic입니다" };
      }
      nextSlice.fit = input.fit;
    }
    if (input.rotate !== undefined) {
      if (!finiteNum(input.rotate) || input.rotate < -180 || input.rotate > 180) {
        return { ok: false, code: "DESIGN_SOURCE_INVALID", design: null, message: "rotate는 -180..180 사이의 수여야 합니다" };
      }
      nextSlice.rotate = input.rotate;
    }
    var confirm = input.confirm !== false;
    nextSlice.boundsConfirmed = confirm;
    if (confirm) {
      nextSlice.boundsSource = "user-confirmed";
    }
    slices[sliceKey] = nextSlice;
    src.slices = slices;
    sources[sourceId] = src;
    current.sources = sources;
    return { ok: true, design: current, sourceId: sourceId, sliceKey: sliceKey, slice: clone(nextSlice) };
  }

  /* S6 자소판 칸 빌리기 비파괴 되돌리기 — 원본 자소판 파일·CSS·material을 건드리지 않고 design.json에서 빌린 원천만 제거 */
  function revertSpriteBorrow(design, spec) {
    var input = isObject(spec) ? spec : {};
    var sourceId = typeof input.sourceId === "string" ? input.sourceId : "";
    var original = clone(design) || {};
    var sources = isObject(original.sources) ? original.sources : {};
    if (!sourceId || !ownKey(sources, sourceId) || !isObject(sources[sourceId]) || sources[sourceId].kind !== "sprite") {
      return { ok: false, code: "DESIGN_SOURCE_UNKNOWN", design: null, message: "되돌릴 자소판 원천을 찾지 못했습니다: " + sourceId };
    }
    var next = clone(original);
    var remaining = Object.keys(next.sources).filter(function (id) { return id !== sourceId; });
    var replacement = typeof input.fallbackSourceId === "string" && ownKey(next.sources, input.fallbackSourceId) && input.fallbackSourceId !== sourceId
      ? input.fallbackSourceId : remaining[0] || null;
    if (!replacement) {
      next.sources.lines = { kind: "primitive" };
      replacement = "lines";
    }
    delete next.sources[sourceId];
    if (isObject(next.defaults) && next.defaults.source === sourceId) {
      next.defaults.source = replacement;
    }
    var clearedRoles = [];
    if (isObject(next.roleSources)) {
      Object.keys(next.roleSources).forEach(function (role) {
        if (next.roleSources[role] === sourceId) {
          delete next.roleSources[role];
          clearedRoles.push(role);
        }
      });
      if (!Object.keys(next.roleSources).length) {
        delete next.roleSources;
      }
    }
    var droppedRules = pruneDangling(next);
    return {
      ok: true,
      design: next,
      removedSourceId: sourceId,
      replacementSourceId: replacement,
      clearedRoles: clearedRoles,
      droppedRules: droppedRules,
      original: original
    };
  }

  /* 문장·디자인을 S1 엔진으로 분석 → 자모별 대체/빈칸 이유, 바로 그리기 대상, 머리 음절 충돌(S4), 생성기(S5), 자소판 관문(S6), 숨은 의존성, 내보내기 판정 */
  function analyzeMixed(design, text, options) {
    var opts = options || {};
    var Res = ruleResolution();
    var sample = String(text === undefined || text === null ? "" : text);
    var generators = inspectGenerators(design, opts);
    var sprites = inspectSprites(design, opts);
    if (!Res || !isObject(design)) {
      return {
        ok: false, isMixed: isMixed(design), validation: { ok: false, errors: [], warnings: [] },
        text: sample, plan: null, fallbacks: [], headConflicts: [], generators: generators, sprites: sprites,
        dependencies: null, hiddenDependencies: [],
        exportEligibility: exportEligibility(design, sample, opts)
      };
    }
    var validation = Res.validateDesign(design, opts);
    if (!validation.ok) {
      return {
        ok: false, isMixed: isMixed(design), validation: validation,
        text: sample, plan: null, fallbacks: [], headConflicts: [], generators: generators, sprites: sprites,
        dependencies: null, hiddenDependencies: [],
        exportEligibility: exportEligibility(design, sample, opts)
      };
    }
    var together = typeof Symbol === "function" && Symbol.for && Res[Symbol.for("font-kku.studio-plan.v1")];
    var analysis = together && together(validation.normalized, sample, opts);
    var plan = analysis ? analysis.plan : Res.planText(sample, design, opts);
    var deps = analysis ? analysis.dependencies : Res.analyzeDependencies(design, sample, opts);
    var sources = isObject(design.sources) ? design.sources : {};
    var fallbacks = [];
    var headConflicts = [];
    plan.glyphs.forEach(function (glyph, gIdx) {
      (glyph.slots || []).forEach(function (slot) {
        var prov = slot.provenance || {};
        var fb = prov.fallback || {};
        if (slot.slot === "head" && slot.diagnostic === "HEAD_SOURCE_CONFLICT") {
          var initReq = prov.requestedSource && prov.requestedSource.initial ? prov.requestedSource.initial.id : null;
          var medReq = prov.requestedSource && prov.requestedSource.medial ? prov.requestedSource.medial.id : null;
          headConflicts.push({
            syllable: glyph.syllable,
            index: gIdx,
            jamo: slot.jamo,
            initialSource: initReq,
            medialSource: medReq,
            diagnostic: "HEAD_SOURCE_CONFLICT",
            suggestion: slot.suggestion || "split-jamo",
            compositionPreserved: true,
            easyText: "'" + glyph.syllable + "'의 첫소리와 모음 원천이 서로 달라 한 머리 음절로 합치지 못했어요 — 자모로 나누면 각 원천을 그대로 쓸 수 있어요",
            preciseText: glyph.syllable + " head: initial=" + (initReq || "-") + " vs medial=" + (medReq || "-") + " (HEAD_SOURCE_CONFLICT → suggestion: split-jamo)"
          });
        }
        var isFallback = Boolean(fb.used) || slot.status === "degraded" || slot.status === "error" || slot.status === "pending";
        if (!isFallback) { return; }
        var reqId = prov.requestedSource && typeof prov.requestedSource.id === "string" ? prov.requestedSource.id : null;
        var reqSrc = reqId && ownKey(sources, reqId) ? sources[reqId] : null;
        var resId = prov.resolvedSource && typeof prov.resolvedSource.id === "string" ? prov.resolvedSource.id : (fb.sourceId || null);
        var resKind = prov.resolvedSource ? prov.resolvedSource.kind : (fb.sourceKind || null);
        var reason = fb.reason || slot.diagnostic || "SOURCE_MISSING";
        var actionableDraw = Boolean(reqSrc && reqSrc.kind === "svg" && (reason === "SOURCE_MISSING" || reason === "SET_UNREGISTERED"));
        fallbacks.push({
          syllable: glyph.syllable,
          index: gIdx,
          slot: slot.slot,
          jamo: slot.jamo,
          originalJamo: slot.originalJamo,
          role: slot.role,
          roleLabel: EASY_ROLE_LABELS[slot.role] || slot.role,
          requestedSourceId: reqId,
          requestedKind: reqSrc ? reqSrc.kind : (prov.requestedSource ? prov.requestedSource.kind : null),
          resolvedSourceId: resId,
          resolvedKind: resKind,
          status: slot.status,
          diagnostic: slot.diagnostic,
          reason: reason,
          easyReason: easyFallbackReason(design, glyph.syllable, slot, prov),
          actionableDraw: actionableDraw,
          assetSet: reqSrc && reqSrc.kind === "svg" ? reqSrc.assetSet : null
        });
      });
    });
    var hiddenDependencies = (deps.hiddenSources || []).map(function (entry) {
      var roleNames = (entry.roles || []).map(function (r) { return EASY_ROLE_LABELS[r] || r; });
      var src = ownKey(sources, entry.sourceId) ? sources[entry.sourceId] : null;
      var rolePart = roleNames.length ? roleNames.join("·") + " 자리" : "다른 글자";
      return {
        sourceId: entry.sourceId,
        kind: entry.kind,
        roles: entry.roles.slice(),
        declaredAt: entry.declaredAt.slice(),
        fallbackOnly: entry.fallbackOnly,
        exportBlocking: entry.exportBlocking,
        exportBlockCode: entry.exportBlockCode,
        easyText: "지금 문장에는 안 보이지만 " + rolePart + "가 나오면 " + sourceSummary(entry.sourceId, src, true) + " 원천을 써요",
        preciseText: entry.sourceId + " (" + entry.kind + ", " + entry.declaredAt.join(", ") + ")"
      };
    });
    return {
      ok: true,
      isMixed: isMixed(design),
      validation: validation,
      text: sample,
      plan: plan,
      fallbacks: fallbacks,
      headConflicts: headConflicts,
      generators: generators,
      sprites: sprites,
      dependencies: deps,
      hiddenDependencies: hiddenDependencies,
      exportEligibility: eligibilityFor(design, sample, opts, deps)
    };
  }

  // ── 비교 칸 자리 세기 ──────────────────────────────────────────────

  /* 자모 노드의 역할: data-fy-role(choseong · jung-* · jong-* · head)에서. stampAttr는 예전 도장 표시(data-fy-stamp, 2026-10-17
   * ADR-030으로 없어짐)를 넘기던 호출의 호환 자리 — 주면 그 값이 먼저다 */
  function nodeRole(roleAttr, stampAttr) {
    if (stampAttr) {
      return stampAttr;
    }
    var role = String(roleAttr || "");
    if (NODE_ROLES[role]) {
      return NODE_ROLES[role];
    }
    if (/^jung-/.test(role)) {
      return "medial";
    }
    if (/^jong-/.test(role)) {
      return "final";
    }
    return role || null;
  }

  /* 머리 음절(과의 "고")이 대상 자모를 품는가 — 네모꼴은 초성 ㄱ을 머리 음절 안에 따로 그린다 */
  function headHas(syllable, target) {
    var code = String(syllable || "").charCodeAt(0) - 0xac00;
    if (!(code >= 0 && code < 11172)) {
      return false;
    }
    if (target.role === "initial") {
      return String.fromCharCode(0x1100 + Math.floor(code / 588)) === target.jamo;
    }
    if (target.role === "medial") {
      return String.fromCharCode(0x1161 + Math.floor((code % 588) / 28)) === target.jamo;
    }
    return false;
  }

  /* 비교 칸 한 줄 — entries: [{ role, jamo, box: [x, y, w, h] }](글자 상자 기준 px). 대상 자모가 몇 번 나오고(count) 자리가
   * 몇 가지인지(variants — tolerance px 안이면 같은 자리), 머리 음절로 그려진 곳(heads)이 몇인지 */
  function placementReadout(entries, target, tolerance) {
    var tol = tolerance === undefined ? 0.75 : tolerance;
    var groups = [];
    var count = 0;
    var heads = 0;
    (entries || []).forEach(function (entry) {
      if (entry.role === "head") {
        if (headHas(entry.jamo, target)) {
          heads += 1;
          count += 1;
        }
        return;
      }
      if (entry.role !== target.role || entry.jamo !== target.jamo) {
        return;
      }
      count += 1;
      var box = entry.box;
      var group = groups.filter(function (other) {
        return other.every(function (value, index) { return Math.abs(value - box[index]) <= tol; });
      })[0];
      if (!group) {
        groups.push(box.slice());
      }
    });
    return { count: count, variants: groups.length, heads: heads };
  }

  function readoutText(row, readout, layout) {
    return row.label + " " + readout.count + "곳 · 자리 " + readout.variants + "가지" +
      (readout.heads ? " + 머리 음절 " + readout.heads + "곳" : "") + (layout ? " (" + layout + ")" : "");
  }

  var FontStudioDesign = {
    TOP_KEYS: TOP_KEYS,
    STUDIO_NAME: STUDIO_NAME,
    ERROR_TEXT: ERROR_TEXT,
    WARNING_TEXT: WARNING_TEXT,
    FIXED_PROFILE: FIXED_PROFILE,
    JIKGYEOL_PROFILE: JIKGYEOL_PROFILE,
    FIXED_MODELS: FIXED_MODELS,
    SQUARE_PROFILE: SQUARE_PROFILE,
    COMPOUND_MEDIALS: COMPOUND_MEDIALS,
    DEFAULT_FAMILY: DEFAULT_FAMILY,
    SVG_SETS: SVG_SETS,
    MATERIALS: MATERIALS,
    COMPARE_ROWS: COMPARE_ROWS,
    LAYOUT_LABELS: LAYOUT_LABELS,
    SOURCE_ID: SOURCE_ID,
    MIXED_VERSION: MIXED_VERSION,
    MIXED_MODE: MIXED_MODE,
    ROLES: ROLES,
    ALL_ROLES: ALL_ROLES,
    SOURCE_KINDS: SOURCE_KINDS,
    SYMBOL_CANDIDATES: SYMBOL_CANDIDATES,
    SOURCE_KIND_LABELS: SOURCE_KIND_LABELS,
    EASY_ROLE_LABELS: EASY_ROLE_LABELS,
    MIXED_DIAGNOSTIC_TEXT: MIXED_DIAGNOSTIC_TEXT,
    clone: clone,
    stableJson: stableJson,
    isMixed: isMixed,
    defaultDesign: defaultDesign,
    enableMixed: enableMixed,
    toLegacyCopy: toLegacyCopy,
    roleAssignments: roleAssignments,
    withRoleSource: withRoleSource,
    withPartOverride: withPartOverride,
    withSymbolMaterial: withSymbolMaterial,
    withFallbackSources: withFallbackSources,
    inspectGenerators: inspectGenerators,
    inspectSprites: inspectSprites,
    confirmSpriteBounds: confirmSpriteBounds,
    revertSpriteBorrow: revertSpriteBorrow,
    createMixedStarter: createMixedStarter,
    exportEligibility: exportEligibility,
    analyzeMixed: analyzeMixed,
    layoutState: layoutState,
    layoutLabel: layoutLabel,
    ruleSourceIds: ruleSourceIds,
    currentSet: currentSet,
    currentFamilies: currentFamilies,
    withMode: withMode,
    fixedConflicts: fixedConflicts,
    principleWarnings: principleWarnings,
    PRINCIPLE_CODES: PRINCIPLE_CODES,
    principleFromWarnings: principleFromWarnings,
    blockingConflicts: blockingConflicts,
    describeConflict: describeConflict,
    conflictText: conflictText,
    withLayout: withLayout,
    ruleCollisions: ruleCollisions,
    resolveConflicts: resolveConflicts,
    describeCollision: describeCollision,
    collisionText: collisionText,
    contextRules: contextRules,
    removeRule: removeRule,
    syntaxOffset: syntaxOffset,
    parseDesignText: parseDesignText,
    textState: textState,
    stripErrorPrefix: stripErrorPrefix,
    describeError: describeError,
    errorLine: errorLine,
    designFileName: designFileName,
    pageName: pageName,
    pretty: pretty,
    pageSnippet: pageSnippet,
    previewElement: previewElement,
    nodeRole: nodeRole,
    headHas: headHas,
    placementReadout: placementReadout,
    readoutText: readoutText
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = FontStudioDesign;
    if (typeof require === "function" && "FontStudioDesign" in global) { return; }
  }
  global.FontStudioDesign = FontStudioDesign;
})(typeof window !== "undefined" ? window : globalThis);
