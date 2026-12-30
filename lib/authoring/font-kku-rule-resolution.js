/* 조립 규칙의 순수 선택기. 런타임에는 같은 본문을 생성해 한 파일 설치를 유지한다.
 * 입력은 검증·정규화된 디자인/요청이다. 파싱과 한국어 설명은 호출자의 책임이다. */
(function (global) {
  "use strict";

  /* BEGIN SHARED RULE RESOLUTION */
  /* BEGIN SHARED SOURCE REFERENCES */
  /* 목록에만 둔 원천은 제외하고 문장 밖의 받침과 조각의 대체 경로까지 찾는다.
   * 작업실·코어는 정규화한 규칙을, 등록 전 JSON을 거절하는 내보내기는 원문을 읽는다. */
  function visitSourceReferences(design, record, raw) {
    var seen = raw ? new Set() : null;
    function fallbacks(list, path, role) {
      if (!Array.isArray(list)) { return; }
      list.forEach(function (id, i) { record(id, path + "[" + i + "]", role, true); });
    }
    function visitApply(apply, path, role) {
      if (!apply || typeof apply !== "object") { return; }
      if (seen) {
        if (seen.has(apply)) { return; }
        seen.add(apply);
      }
      if (apply.source) { record(apply.source, path + ".source", role, false); }
      fallbacks(apply.fallbackSources, path + ".fallbackSources", role);
      var bindings = raw ? apply.bindings : apply.bundle && apply.bundle.bindings;
      if (!bindings || typeof bindings !== "object") { return; }
      Object.keys(bindings).forEach(function (part) {
        visitApply(bindings[part], path + ".bindings." + part, role);
      });
    }
    if (design.defaults) { record(design.defaults.source, "defaults.source", null, false); }
    Object.keys(design.roleSources || {}).forEach(function (role) {
      record(design.roleSources[role], "roleSources." + role, role, false);
    });
    if (Array.isArray(design.rules)) {
      design.rules.forEach(function (rule, i) {
        if (!rule) { return; }
        visitApply(raw ? rule.apply : rule, "rules[" + i + "](" + rule.id + ").apply",
          raw ? rule.match && rule.match.role : rule.role);
      });
    }
    fallbacks(design.fallback && design.fallback.sourceIds, "fallback.sourceIds", null);
  }
  /* END SHARED SOURCE REFERENCES */

  /* 키 차례가 정해진 직렬화 — 같은 내용이면 같은 revision */
  function stableJson(value) {
    if (Array.isArray(value)) {
      return "[" + value.map(stableJson).join(",") + "]";
    }
    if (value && typeof value === "object") {
      var keys = Object.keys(value).sort();
      var out = "{";
      for (var i = 0; i < keys.length; i += 1) {
        var key = keys[i];
        out += (i ? "," : "") + JSON.stringify(key) + ":" + stableJson(value[key]);
      }
      return out + "}";
    }
    return JSON.stringify(value === undefined ? null : value);
  }

  function fnv1a(text) {
    var hash = 0x811c9dc5;
    for (var i = 0; i < text.length; i += 1) {
      hash ^= text.charCodeAt(i);
      hash = Math.imul ? Math.imul(hash, 0x01000193) >>> 0 : (hash * 0x01000193) >>> 0;
    }
    return ("0000000" + hash.toString(16)).slice(-8);
  }

  /* 디자인은 JSON 데이터다 — 자기를 가리키는 고리(작업실 상태 객체를 그대로 넘긴 경우 등)나 BigInt가 있으면 그 자리를 돌려준다.
   * revision은 입력 전체의 직렬화(stableJson)라 고리를 만나면 스택이 넘친다. 같은 객체를 여러 곳에서 가리키는 것(고리 아님)은 괜찮다 */
  function designDataProblem(value, path, ancestors) {
    if (typeof value === "bigint") {
      return { path: path, message: "is a BigInt" };
    }
    if (!value || typeof value !== "object") {
      return null;
    }
    if (ancestors.indexOf(value) >= 0) {
      return { path: path, message: "refers back to itself" };
    }
    ancestors.push(value);
    var list = Array.isArray(value);
    var keys = list ? value.map(function (item, index) { return index; }) : Object.keys(value);
    var found = null;
    for (var i = 0; i < keys.length && !found; i += 1) {
      var key = keys[i];
      var child = value[key];
      if (typeof child === "bigint" || (child && typeof child === "object")) {
        found = designDataProblem(child, list ? path + "[" + key + "]" : (path ? path + "." : "") + key, ancestors);
      }
    }
    ancestors.pop();
    return found;
  }

  /* 검사를 통과해 동결할 규칙만 배열의 수명 동안 찾는다. 작은 목록은 표 없이 읽는다. */
  var RULE_CANDIDATES = new WeakMap();
  var RULE_INDEX_MIN = 8;
  var RULE_HEADS = 52;

  /* ㄱ부터 ㅣ까지 51칸과 나머지 한 칸. 실제 일치는 원래 자모 값으로 판단한다. */
  function ruleHead(jamo) {
    var n = typeof jamo === "string" ? jamo.charCodeAt(0) - 0x3131 : -1;
    return n >= 0 && n < RULE_HEADS - 1 ? n : RULE_HEADS - 1;
  }

  /* 앞에는 자모별 첫 규칙, 뒤에는 각 규칙 다음에 오는 같은 자모의 순번을 둔다.
   * 순번에 1을 더해 두므로 0은 끝이다. 뒤에서부터 이으면 앞에서부터 읽는다. */
  function ruleLinks(rules) {
    if (rules.length < RULE_INDEX_MIN) { return null; }
    var Links = rules.length <= 0xffff ? Uint16Array : Uint32Array;
    var links = new Links(RULE_HEADS + rules.length);
    for (var i = rules.length - 1; i >= 0; i -= 1) {
      var head = ruleHead(rules[i].jamo);
      links[RULE_HEADS + i] = links[head];
      links[head] = i + 1;
    }
    return links;
  }

  /* 바깥쪽과 안쪽 모두 입력 차례를 지켜 첫 오류와 모은 오류의 순서를 보존한다.
   * 유효하지 않은 규칙을 걸러 낸 뒤에도 오류 경로는 원본의 순번을 가리킨다. */
  function checkRuleConflicts(rules, ruleIndex, check) {
    if (rules.length < 2) { return; }
    var links = ruleLinks(rules);
    var signatures;
    function next(i) {
      return links ? links[RULE_HEADS + i] - 1 : i + 1;
    }
    function signature(value) {
      if (!signatures) { signatures = new Map(); }
      if (!signatures.has(value)) { signatures.set(value, stableJson(value)); }
      return signatures.get(value);
    }
    for (var i = 0; i < rules.length; i += 1) {
      var a = rules[i];
      for (var j = next(i); j >= 0 && j < rules.length; j = next(j)) {
        var b = rules[j];
        var together = a.jamo === b.jamo && a.specificity === b.specificity &&
          (!a.role || !b.role || a.role === b.role) && (!a.layout || !b.layout || a.layout === b.layout) &&
          (a.hasFinal === null || b.hasFinal === null || a.hasFinal === b.hasFinal);
        if (!together) { continue; }
        var where = "rules[" + ruleIndex[j] + "]";
        if (a.source && b.source && a.source !== b.source) {
          check.fail("DESIGN_RULE_CONFLICT", where, "rules " + a.id + " and " + b.id + " pick different sources for the same request");
        }
        if (a.bundle && b.bundle && signature(a.bundle) !== signature(b.bundle)) {
          check.fail("DESIGN_RULE_CONFLICT", where, "rules " + a.id + " and " + b.id + " pick different constructions for the same request");
        }
        if (a.fallbackSources && b.fallbackSources && signature(a.fallbackSources) !== signature(b.fallbackSources)) {
          check.fail("DESIGN_RULE_CONFLICT", where, "rules " + a.id + " and " + b.id + " pick different fallbackSources for the same request");
        }
      }
    }
    if (links && !check.collect && !check.errors.length) { RULE_CANDIDATES.set(rules, links); }
  }

  var RULE_RESOLUTION = (function () {
    function fits(rule, req) {
      return rule.jamo === req.jamo && (!rule.role || rule.role === req.rootRole) &&
        (!rule.layout || rule.layout === req.layout) && (rule.hasFinal === null || rule.hasFinal === req.hasFinal);
    }

    function winner(design, req, field) {
      var rules = design.rules;
      if (rules.length === 0) { return null; }
      var best = null;
      function consider(rule) {
        if (rule[field] && fits(rule, req) && (!best || rule.specificity > best.specificity)) {
          best = rule;
        }
      }
      /* 외부에서 건넨 목록은 다음 호출 전에 바뀔 수 있다. */
      var links = rules.length >= RULE_INDEX_MIN && RULE_CANDIDATES.get(rules);
      if (links && req) {
        for (var i = links[ruleHead(req.jamo)] - 1; i >= 0; i = links[RULE_HEADS + i] - 1) {
          consider(rules[i]);
        }
      } else {
        rules.forEach(consider);
      }
      return best;
    }

    function choice(kind, name, value, rule) {
      return { kind: kind, winner: name, value: value, rule: rule || null };
    }

    function source(design, req) {
      if (req.binding && req.binding.source) {
        return choice("binding", "binding", req.binding.source);
      }
      var rule = winner(design, req, "source");
      if (rule) { return choice("rule", rule.id, rule.source, rule); }
      if (req.inherited) { return choice("inherited", "inherited", req.inherited); }
      if (design.roleSources[req.rootRole]) {
        return choice("role", "roleSources." + req.rootRole, design.roleSources[req.rootRole]);
      }
      return choice("defaults", "defaults", design.defaults.source || null);
    }

    function bundle(design, req) {
      if (req.binding && req.binding.bundle) {
        return choice("binding", "binding", req.binding.bundle);
      }
      var rule = winner(design, req, "bundle");
      if (rule) { return choice("rule", rule.id, rule.bundle, rule); }
      return choice("defaults", "defaults", { method: design.defaults.method || "auto", recipe: null, bindings: null });
    }

    function fallbacks(design, req) {
      var rule = winner(design, req, "fallbackSources");
      return rule ? choice("rule", rule.id, rule.fallbackSources.slice(), rule) :
        choice("defaults", "fallback.sourceIds", (design.fallback.sourceIds || []).slice());
    }

    return { fits: fits, winner: winner, source: source, bundle: bundle, fallbacks: fallbacks };
  })();
  /* END SHARED RULE RESOLUTION */

  /* ── PLAN-SOURCE-001 S1 순수 혼합 디자인 검증·해석·복구·출처·의존성 엔진 ────────────────
   * 위 SHARED RULE RESOLUTION 구간은 font-kku.js 생성물(scripts/build_rule_resolution.js)과
   * 바이트 단위로 일치해야 하므로 그대로 보존하고, 아래에서 이를 재사용해 S1 순수 계약을 제공한다.
   * DOM·Canvas·FontFace·네트워크·실행 함수 호출에 닿지 않는다. */
  var planWithDependencies;
  var MIXED_ENGINE = (function () {
    /* 작업실에서 이미 그린 결과에 대조할 때만 실제 나누기와 그림 문맥을 쓴다.
     * 문서만 보고 하는 가용성 검사와 공개 계획의 기본 가정은 유지한다. */
    var OBSERVATION = typeof Symbol === "function" && Symbol.for && Symbol.for("font-kku.usage.v1");
    var LEGACY_VERSIONS = Object.freeze(["1.0", "1.1", "1.2", "2.0"]);
    var MIXED_VERSION = "draft-mixed";
    var LEGACY_MODES = Object.freeze(["primitive", "svg", "font"]);
    var MIXED_MODE = "mixed";
    var LEGACY_SOURCE_KINDS = Object.freeze(["primitive", "svg", "font"]);
    var SOURCE_KINDS = Object.freeze(["primitive", "svg", "font", "generator", "sprite"]);

    var DESIGN_FACES = { primitive: "element", svg: "svg", font: "device", mixed: "mixed" };
    var DESIGN_METHODS = { auto: true, direct: true, compose: true };
    var DESIGN_ROLES = { initial: true, medial: true, final: true, standalone: true };
    var DESIGN_LAYOUTS = { right: "right", bottom: "bottom", "split-right": "split-right", vertical: "right", horizontal: "bottom", mixed: "split-right" };
    var DESIGN_FAILURES = { error: true, direct: true, primitive: true };
    var COMPOSITION_PRESETS = {
      auto: { vowel: null, coda: null, pieces: "none" },
      syllable: { vowel: "syllable", coda: "whole", pieces: "none" },
      whole: { vowel: "whole", coda: "whole", pieces: "none" },
      jamo: { vowel: "split", coda: "split", pieces: "none" },
      pieces: { vowel: "split", coda: "split", pieces: "pieces" },
      origins: { vowel: "split", coda: "split", pieces: "origins" }
    };
    var VOWEL_DEPTHS = { split: true, whole: true, syllable: true };
    var CODA_DEPTHS = { split: true, whole: true };
    var COMPOSITION_PIECES = { none: true, pieces: true, origins: true };
    var FIXED_MODELS = { "fixed-three": true, "case-fixed": true };
    var FIXED_COMPOUND_MEDIALS = "ㅘㅙㅚㅝㅞㅟㅢ";
    var DOT_JAMO = "\u318D";
    var PLAN_MAX_DEPTH = 12;

    var DESIGN_SOURCE_ID = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;
    var JAMO_SET_NAME = /^[a-z0-9][a-z0-9-]*$/;
    var GENERATOR_ID_RE = /^[a-z0-9][a-z0-9._-]{0,63}$/;
    var PARAM_KEY_RE = /^[a-zA-Z][a-zA-Z0-9_]{0,39}$/;
    var SPRITE_SHEET_ID_RE = /^[a-z0-9][a-z0-9-]{0,63}$/;
    var SLICE_KEY_RE = /^[\u3131-\u318e](?:@(?:cho|bar|jong|solo))?$/;
    var CELL_KEY_RE = /^r\d+-[\u3131-\u318e]$/;
    var UNSAFE_STRING_RE = /<script\b|url\s*\(|data:|javascript:|@(?:import|font-face)\b|[<>]/i;
    var CONTROL_CHAR_RE = /[\u0000-\u001f\u007f-\u009f]/;
    var BAD_SURROGATE_RE = /[\ud800-\udbff](?![\udc00-\udfff])|(?:^|[^\ud800-\udbff])[\udc00-\udfff]/;

    var GENERATOR_INPUTS = { role: true, rootJamo: true, layout: true, hasFinal: true, path: true, strokes: true, seed: true };
    var GENERATOR_CAPS = { butt: true, round: true, square: true };
    var GENERATOR_JOINS = { miter: true, round: true, bevel: true };
    var SPRITE_SHEET_TYPES = { profile: true, registered: true, "package-material": true, "vector-set": true };
    var SPRITE_PAINTS = { auto: true, image: true, mask: true, vector: true };
    var SPRITE_RENDERINGS = { auto: true, "crisp-edges": true, pixelated: true };
    var SPRITE_FITS = { "preserve-aspect": true, "allow-anisotropic": true };
    var SPRITE_BOUNDS_SOURCES = { "sprite-layout": true, "auto-alpha": true, "user-confirmed": true };

    var ALLOWED_SOURCE_KEYS = {
      primitive: { kind: true, builtin: true, revision: true, parameters: true, strokeScale: true },
      svg: { kind: true, assetSet: true, revision: true, parameters: true, cells: true, strokeScale: true },
      font: { kind: true, family: true, revision: true, weight: true, style: true, stretch: true, sourceMode: true, variationSettings: true, parameters: true, glyphs: true, strokeScale: true },
      generator: { kind: true, generatorId: true, revision: true, params: true, inputs: true, cap: true, join: true, strokeScale: true },
      sprite: { kind: true, sheet: true, sheetType: true, revision: true, paint: true, rendering: true, grid: true, slices: true, strokeScale: true }
    };
    var ALLOWED_SLICE_KEYS = {
      cellKey: true, rect: true, inkBox: true, anchor: true, margin: true,
      bleedGuard: true, fit: true, rotate: true, boundsSource: true, boundsConfirmed: true
    };

    /* 디자인 스키마(spec/design.schema.json)가 아는 칸. 소스의 칸은 ALLOWED_SOURCE_KEYS, 혼합 디자인의 소스와 composition은 규칙이 직접 거절한다 */
    var DESIGN_FIELDS = {
      design: "$schema version id title mode layout composition sources defaults roleSources rules fallback editor display",
      layout: "profile revision",
      defaults: "source method",
      fallback: "sourceIds allowPrimitive onComposeFailure unverifiedFont",
      editor: "authoringTarget locks glyphPreview",
      display: "detail seed variationScope",
      rule: "id match apply",
      match: "jamo role vowelLayout hasFinal",
      apply: "source method recipe bindings fallbackSources fit",
      lock: "role part jamo"
    };

    var DEFAULT_LAYOUT_PROFILES = {
      "sebul-cases-v1": { revision: "2", accepts: ["1"], model: "case-fixed", match: ["jamo", "role"], occurrence: false, depth: { vowel: "split", coda: "whole" } },
      "sebul-fixed-v1": { revision: "4", accepts: ["1", "2", "3"], model: "fixed-three", match: ["jamo", "role"], occurrence: false, depth: { vowel: "split", coda: "whole" } },
      "square-context-v1": { revision: "1", accepts: [], model: "adaptive-square", match: ["jamo", "role", "vowelLayout", "hasFinal"], occurrence: true, depth: { vowel: "split", coda: "split" } }
    };

    var CHO = "ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ";
    var JUNG = "ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ";
    var JONG = "ㄱㄲㄳㄴㄵㄶㄷㄹㄺㄻㄼㄽㄾㄿㅀㅁㅂㅄㅅㅆㅇㅈㅊㅋㅌㅍㅎ";
    var VERTICAL_VOWELS = "ㅏㅐㅑㅒㅓㅔㅕㅖㅣ";
    var HORIZONTAL_VOWELS = "ㅗㅛㅜㅠㅡ";
    var SPLIT_JUNG = {
      "ㅘ": ["ㅗ", "ㅏ"], "ㅙ": ["ㅗ", "ㅐ"], "ㅚ": ["ㅗ", "ㅣ"],
      "ㅝ": ["ㅜ", "ㅓ"], "ㅞ": ["ㅜ", "ㅔ"], "ㅟ": ["ㅜ", "ㅣ"], "ㅢ": ["ㅡ", "ㅣ"]
    };
    var SPLIT_JONG = {
      "ㄳ": ["ㄱ", "ㅅ"], "ㄵ": ["ㄴ", "ㅈ"], "ㄶ": ["ㄴ", "ㅎ"],
      "ㄺ": ["ㄹ", "ㄱ"], "ㄻ": ["ㄹ", "ㅁ"], "ㄼ": ["ㄹ", "ㅂ"], "ㄽ": ["ㄹ", "ㅅ"],
      "ㄾ": ["ㄹ", "ㅌ"], "ㄿ": ["ㄹ", "ㅍ"], "ㅀ": ["ㄹ", "ㅎ"], "ㅄ": ["ㅂ", "ㅅ"]
    };
    var MODERN_JAMO_51 = "ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣㄳㄵㄶㄺㄻㄼㄽㄾㄿㅀㅄ";
    var PAIR_OPERATIONS = { double: true, "final-pair": true, compose: true };

    /* S2가 font-kku.js와 함께 원자적으로 반영할 spec/materials.json · spec/public-surface.json 계약 정본 */
    var SURFACE_CONTRACT = deepFreeze({
      materialsRow: {
        name: "mixed",
        label: "혼합 디자인",
        when: "표준 잉크 상자를 밝힌 글꼴에 혼합 디자인(`version: \"draft-mixed\"`, `mode: \"mixed\"`)이 걸림",
        can: { shape: "yes", face: "yes", design: "yes", splits: "yes", pieces: "yes", glyphs: "yes", strokes: "no" },
        thickness: { weight: "by-source", stroke: "by-source", dilate: "by-source" }
      },
      hostFaceValue: {
        attribute: "data-fy-face",
        value: "mixed",
        tier: "authoring",
        cssOptionValuesUnchanged: ["device", "element", "svg"],
        adr038ReviewForS7: true,
        note: "혼합 디자인이 적용된 호스트의 요약 data-fy-face 값. 페이지/글꼴 CSS 변수 --fy-face는 기존 device|element|svg를 유지한다."
      },
      nodeFaceAttribute: {
        name: "data-fy-node-face",
        tier: "internal",
        values: ["device", "element", "svg", "mixed", "sprite"],
        note: "혼합 호스트 안 자모·낱자 노드의 실제 재료(S2 device|element|svg, S4 한 자모 안 조각 공존 mixed, S6 격리 자소판 칸 sprite)"
      },
      diagnostics: [
        { match: "DYNAMIC_*", tier: "authoring", experimental: true, codes: ["DYNAMIC_GENERATOR_UNATTACHED", "DYNAMIC_VERSION_MISMATCH", "DYNAMIC_DRAW_THROWN", "DYNAMIC_CELL_INVALID", "DYNAMIC_REENTRANT"], note: "S5 동적 SVG 생성기 진단" },
        { match: "SPRITE_*", tier: "authoring", experimental: true, codes: ["SPRITE_BOUNDS_UNCONFIRMED", "SPRITE_CELL_MISSING", "SPRITE_SHEET_UNAVAILABLE", "SPRITE_GRID_MISMATCH", "SPRITE_REVISION_MISMATCH"], note: "S6 자소판 칸 빌리기 진단" },
        { match: "HEAD_SOURCE_CONFLICT", tier: "authoring", experimental: true, codes: ["HEAD_SOURCE_CONFLICT"], note: "분리 불가 머리 음절의 이종 원천 충돌 진단" },
        { match: "RECIPE_CYCLE", tier: "authoring", experimental: true, codes: ["RECIPE_CYCLE"], note: "조립식 순환 종료 진단" }
      ]
    });

    function own(obj, key) {
      return typeof key === "string" && Object.prototype.hasOwnProperty.call(obj, key);
    }

    function isRecord(value) {
      return Boolean(value) && typeof value === "object" && !Array.isArray(value);
    }

    function deepFreeze(value) {
      if (value && typeof value === "object" && !Object.isFrozen(value)) {
        Object.keys(value).forEach(function (key) { deepFreeze(value[key]); });
        Object.freeze(value);
      }
      return value;
    }

    function normalizeJamoSetName(value) {
      if (value === undefined || value === null || value === "") { return null; }
      var trimmed = String(value).trim().toLowerCase();
      return JAMO_SET_NAME.test(trimmed) ? trimmed : null;
    }

    function isModernJamo(ch) {
      return typeof ch === "string" && ch.length === 1 && MODERN_JAMO_51.indexOf(ch) >= 0;
    }

    function isVowel(ch) {
      return typeof ch === "string" && ch.length === 1 && JUNG.indexOf(ch) >= 0;
    }

    function isHangulSyllable(ch) {
      if (typeof ch !== "string" || ch.length !== 1) { return false; }
      var code = ch.charCodeAt(0);
      return code >= 0xAC00 && code <= 0xD7A3;
    }

    function defaultCatalog() {
      return (typeof module !== "undefined" && module.exports && typeof require === "function" ? require("./font-studio-recipe-catalog.js") : global.FontStudioRecipeCatalog) ||
        { recipes: [], defaults: {}, levels: { pieces: {}, origins: {} } };
    }

    function buildRecipeIndex(options) {
      var catalog = (options && options.catalog) || defaultCatalog();
      var recipesList = (options && Array.isArray(options.recipes)) ? options.recipes : (catalog.recipes || []);
      var byId = Object.create(null);
      recipesList.forEach(function (recipe) {
        if (recipe && typeof recipe.id === "string") { byId[recipe.id] = recipe; }
      });
      var defaults = (options && isRecord(options.recipeDefaults)) ? options.recipeDefaults : (catalog.defaults || {});
      var levels = (catalog && catalog.levels) || { pieces: {}, origins: {} };
      return { list: recipesList, byId: byId, defaults: defaults, levels: levels };
    }

    function nodeFaceForSource(source) {
      if (!source || !source.kind) { return null; }
      if (source.kind === "font") { return "device"; }
      if (source.kind === "primitive") { return "element"; }
      if (source.kind === "svg" || source.kind === "generator") { return "svg"; }
      if (source.kind === "sprite") {
        return (source.sheetType === "vector-set" || source.paint === "vector") ? "svg" : "sprite";
      }
      return null;
    }

    function nodeFaceForParts(faces) {
      var unique = [];
      (faces || []).forEach(function (face) {
        if (face && unique.indexOf(face) < 0) { unique.push(face); }
      });
      if (!unique.length) { return null; }
      return unique.length === 1 ? unique[0] : "mixed";
    }

    /* ── 순환 검사(조립식 정본 + 디자인 규칙) ─────────────────────────────── */
    function detectRecipeCycles(recipeIndex, customTargets) {
      var cycles = [];
      var reported = Object.create(null);
      var edgesByJamo = Object.create(null);
      recipeIndex.list.forEach(function (recipe) {
        if (!recipe || !recipe.target || !Array.isArray(recipe.parts)) { return; }
        if (!edgesByJamo[recipe.target]) { edgesByJamo[recipe.target] = []; }
        edgesByJamo[recipe.target].push(recipe);
      });

      function walk(target, stack, pathIds) {
        var recipes = customTargets ? (customTargets[target] || []) : (edgesByJamo[target] || []);
        recipes.forEach(function (recipe) {
          if (!recipe || !Array.isArray(recipe.parts)) { return; }
          recipe.parts.forEach(function (part) {
            if (!part || !part.jamo) { return; }
            var idx = stack.indexOf(part.jamo);
            if (idx >= 0) {
              var loop = stack.slice(idx).concat(part.jamo);
              var key = loop.join("->") + "@" + recipe.id;
              if (!reported[key]) {
                reported[key] = true;
                cycles.push({ recipeId: recipe.id, cycle: loop, path: pathIds.concat(recipe.id) });
              }
              return;
            }
            walk(part.jamo, stack.concat(part.jamo), pathIds.concat(recipe.id));
          });
        });
      }

      Object.keys(customTargets || edgesByJamo).forEach(function (target) {
        walk(target, [target], []);
      });
      return cycles;
    }

    function glyphTextValid(text) {
      return typeof text === "string" && text.length > 0 && !CONTROL_CHAR_RE.test(text) && !BAD_SURROGATE_RE.test(text);
    }

    function finiteNumber(v) {
      return typeof v === "number" && isFinite(v);
    }

    function checkSourceList(check, path, list, hasSource) {
      if (!Array.isArray(list)) {
        check.fail("DESIGN_FALLBACK_INVALID", path, path + " lists sources");
        return false;
      }
      var unknown = list.filter(function (id) { return !hasSource(id); });
      if (unknown.length) {
        check.fail("DESIGN_SOURCE_UNKNOWN", path, path + " lists sources (" + unknown.map(function (id) {
          return JSON.stringify(id);
        }).join(", ") + " not in sources)");
        return false;
      }
      return true;
    }

    function designApplyGiven(apply) {
      return apply.source !== undefined || apply.fallbackSources !== undefined || apply.method !== undefined ||
        apply.recipe !== undefined || apply.bindings !== undefined;
    }

    function normalizeFontGlyphs(input, check, path, version) {
      if (input === undefined) { return null; }
      if (version !== "2.0" && version !== MIXED_VERSION) {
        check.fail("DESIGN_GLYPHS_INVALID", path, "font glyph mappings require design version 2.0 or " + MIXED_VERSION);
      }
      if (!Array.isArray(input)) {
        check.fail("DESIGN_GLYPHS_INVALID", path, "glyphs is an array of jamo mappings");
        return [];
      }
      var seen = Object.create(null);
      return input.map(function (entry, index) {
        var at = path + "[" + index + "]";
        if (!isRecord(entry) || typeof entry.jamo !== "string" || !/^[\u3131-\u318e]$/.test(entry.jamo) ||
            (entry.role !== undefined && !own(DESIGN_ROLES, entry.role))) {
          check.fail("DESIGN_GLYPHS_INVALID", at, "a glyph mapping names a compatibility jamo and optional role");
          return null;
        }
        if (Object.keys(entry).some(function (key) { return ["jamo", "role", "candidates", "selected", "locked"].indexOf(key) < 0; })) {
          check.fail("DESIGN_GLYPHS_INVALID", at, "unknown glyph mapping field");
        }
        var key = entry.jamo + "|" + (entry.role || "");
        if (seen[key]) { check.fail("DESIGN_GLYPHS_INVALID", at, "duplicate jamo and role mapping"); }
        seen[key] = true;
        var ids = Object.create(null);
        var candidates = Array.isArray(entry.candidates) ? entry.candidates : [];
        if (!candidates.length) { check.fail("DESIGN_GLYPHS_INVALID", at + ".candidates", "candidates is a nonempty array"); }
        var normalized = candidates.map(function (candidate, n) {
          if (!isRecord(candidate) || typeof candidate.id !== "string" || !DESIGN_SOURCE_ID.test(candidate.id) || ids[candidate.id] ||
              !glyphTextValid(candidate.text) || Object.keys(candidate).some(function (key) { return key !== "id" && key !== "text"; })) {
            check.fail("DESIGN_GLYPHS_INVALID", at + ".candidates[" + n + "]", "candidate needs a unique id and nonempty text without controls or invalid surrogates");
            return null;
          }
          ids[candidate.id] = true;
          return { id: candidate.id, text: candidate.text };
        }).filter(Boolean);
        if (entry.selected !== undefined && (typeof entry.selected !== "string" || !ids[entry.selected])) {
          check.fail("DESIGN_GLYPHS_INVALID", at + ".selected", "selected names a candidate in this mapping");
        }
        if (entry.locked !== undefined && typeof entry.locked !== "boolean") {
          check.fail("DESIGN_GLYPHS_INVALID", at + ".locked", "locked is boolean");
        }
        if (entry.locked && !entry.selected) { check.fail("DESIGN_GLYPHS_INVALID", at + ".locked", "a locked mapping requires selected"); }
        return { jamo: entry.jamo, role: entry.role || null, candidates: normalized, selected: entry.selected || null, locked: entry.locked === true };
      }).filter(Boolean);
    }

    function normalizeGeneratorSource(id, source, where, check) {
      var badKeys = Object.keys(source).filter(function (k) { return !own(ALLOWED_SOURCE_KEYS.generator, k); });
      if (badKeys.length) {
        check.fail("DESIGN_SOURCE_INVALID", where + "." + badKeys[0], "generator source " + id + " does not allow field " + JSON.stringify(badKeys[0]));
      }
      if (typeof source.generatorId !== "string" || !GENERATOR_ID_RE.test(source.generatorId) || UNSAFE_STRING_RE.test(source.generatorId)) {
        check.fail("DESIGN_SOURCE_INVALID", where + ".generatorId", "generator source " + id + " requires a safe generatorId");
      }
      if (typeof source.revision !== "string" || source.revision.length < 1 || source.revision.length > 40 || CONTROL_CHAR_RE.test(source.revision)) {
        check.fail("DESIGN_SOURCE_INVALID", where + ".revision", "generator source " + id + " requires a revision (1..40 chars)");
      }
      var params = {};
      if (source.params !== undefined) {
        if (!isRecord(source.params)) {
          check.fail("DESIGN_SOURCE_INVALID", where + ".params", "generator source " + id + " params must be a plain object");
        } else {
          var pkeys = Object.keys(source.params);
          if (pkeys.length > 16) {
            check.fail("DESIGN_SOURCE_INVALID", where + ".params", "generator source " + id + " allows at most 16 params");
          }
          pkeys.forEach(function (k) {
            var val = source.params[k];
            if (!PARAM_KEY_RE.test(k)) {
              check.fail("DESIGN_SOURCE_INVALID", where + ".params." + k, "invalid generator param key " + JSON.stringify(k));
              return;
            }
            if (typeof val === "number") {
              if (!isFinite(val)) {
                check.fail("DESIGN_SOURCE_INVALID", where + ".params." + k, "generator param " + k + " must be a finite number");
                return;
              }
              params[k] = Object.is(val, -0) ? 0 : val;
            } else if (typeof val === "boolean") {
              params[k] = val;
            } else if (typeof val === "string") {
              if (val.length > 80 || CONTROL_CHAR_RE.test(val) || BAD_SURROGATE_RE.test(val) || UNSAFE_STRING_RE.test(val)) {
                check.fail("DESIGN_SOURCE_INVALID", where + ".params." + k, "generator param " + k + " must be a safe string (<=80 chars, no markup/URI)");
                return;
              }
              params[k] = val;
            } else {
              check.fail("DESIGN_SOURCE_INVALID", where + ".params." + k, "generator param " + k + " must be number, boolean or string");
            }
          });
        }
      }
      var inputs = ["role", "rootJamo", "layout", "hasFinal", "path", "strokes"];
      if (source.inputs !== undefined) {
        var seen = Object.create(null);
        if (!Array.isArray(source.inputs) || source.inputs.some(function (item) {
          if (typeof item !== "string" || !own(GENERATOR_INPUTS, item) || seen[item]) { return true; }
          seen[item] = true;
          return false;
        })) {
          check.fail("DESIGN_SOURCE_INVALID", where + ".inputs", "generator source " + id + " inputs lists unique valid context fields");
        } else {
          inputs = source.inputs.slice();
        }
      }
      var cap = source.cap === undefined ? "round" : source.cap;
      if (!own(GENERATOR_CAPS, cap)) {
        check.fail("DESIGN_SOURCE_INVALID", where + ".cap", "generator cap is butt, round or square");
      }
      var join = source.join === undefined ? "round" : source.join;
      if (!own(GENERATOR_JOINS, join)) {
        check.fail("DESIGN_SOURCE_INVALID", where + ".join", "generator join is miter, round or bevel");
      }
      return {
        id: id, kind: "generator", generatorId: source.generatorId || "", revision: source.revision || "",
        params: params, inputs: inputs, cap: cap, join: join, strokeScale: source.strokeScale || null
      };
    }

    function normalizeSpriteSource(id, source, where, check) {
      var badKeys = Object.keys(source).filter(function (k) { return !own(ALLOWED_SOURCE_KEYS.sprite, k); });
      if (badKeys.length) {
        check.fail("DESIGN_SOURCE_INVALID", where + "." + badKeys[0], "sprite source " + id + " does not allow field " + JSON.stringify(badKeys[0]));
      }
      if (typeof source.sheet !== "string" || !SPRITE_SHEET_ID_RE.test(source.sheet) || UNSAFE_STRING_RE.test(source.sheet)) {
        check.fail("DESIGN_SOURCE_INVALID", where + ".sheet", "sprite source " + id + " requires a safe sheet id (no url()/data:)");
      }
      var sheetType = source.sheetType === undefined ? "profile" : source.sheetType;
      if (!own(SPRITE_SHEET_TYPES, sheetType)) {
        check.fail("DESIGN_SOURCE_INVALID", where + ".sheetType", "sprite sheetType is profile, registered, package-material or vector-set");
      }
      if (source.revision !== undefined && (typeof source.revision !== "string" || source.revision.length < 1 || source.revision.length > 40 || CONTROL_CHAR_RE.test(source.revision))) {
        check.fail("DESIGN_SOURCE_INVALID", where + ".revision", "sprite revision must be 1..40 chars");
      }
      var paint = source.paint === undefined ? "auto" : source.paint;
      if (!own(SPRITE_PAINTS, paint)) {
        check.fail("DESIGN_SOURCE_INVALID", where + ".paint", "sprite paint is auto, image, mask or vector");
      }
      var rendering = source.rendering === undefined ? "auto" : source.rendering;
      if (!own(SPRITE_RENDERINGS, rendering)) {
        check.fail("DESIGN_SOURCE_INVALID", where + ".rendering", "sprite rendering is auto, crisp-edges or pixelated");
      }
      var grid = null;
      if (source.grid !== undefined) {
        if (!isRecord(source.grid) || !Number.isInteger(source.grid.cols) || source.grid.cols < 1 ||
            !Number.isInteger(source.grid.rows) || source.grid.rows < 1 ||
            Object.keys(source.grid).some(function (k) { return k !== "cols" && k !== "rows"; })) {
          check.fail("DESIGN_SOURCE_INVALID", where + ".grid", "sprite grid requires positive integer cols and rows");
        } else {
          grid = { cols: source.grid.cols, rows: source.grid.rows };
        }
      } else if (sheetType === "package-material") {
        check.fail("DESIGN_SOURCE_INVALID", where + ".grid", "sprite package-material source requires grid { cols, rows }");
      }
      var slices = Object.create(null);
      if (!isRecord(source.slices) || !Object.keys(source.slices).length) {
        check.fail("DESIGN_SOURCE_INVALID", where + ".slices", "sprite source " + id + " requires a non-empty slices map");
      } else {
        Object.keys(source.slices).forEach(function (key) {
          var slicePath = where + ".slices." + key;
          var slice = source.slices[key];
          if (!SLICE_KEY_RE.test(key) || !isRecord(slice)) {
            check.fail("DESIGN_SOURCE_INVALID", slicePath, "sprite slice key must be a compatibility jamo (optional @cho|bar|jong|solo) mapped to an object");
            return;
          }
          var badSlice = Object.keys(slice).filter(function (k) { return !own(ALLOWED_SLICE_KEYS, k); });
          if (badSlice.length) {
            check.fail("DESIGN_SOURCE_INVALID", slicePath + "." + badSlice[0], "unknown sprite slice field " + JSON.stringify(badSlice[0]));
          }
          var hasCellKey = slice.cellKey !== undefined;
          var hasRect = slice.rect !== undefined;
          if (!hasCellKey && !hasRect) {
            check.fail("DESIGN_SOURCE_INVALID", slicePath, "sprite slice requires cellKey and/or rect");
          }
          if (hasCellKey && (typeof slice.cellKey !== "string" || !CELL_KEY_RE.test(slice.cellKey))) {
            check.fail("DESIGN_SOURCE_INVALID", slicePath + ".cellKey", "cellKey must match r<row>-<jamo>");
          }
          if (hasRect && (!Array.isArray(slice.rect) || slice.rect.length !== 4 || !slice.rect.every(finiteNumber) ||
              !(slice.rect[2] > 0 && slice.rect[3] > 0))) {
            check.fail("DESIGN_SOURCE_INVALID", slicePath + ".rect", "rect must be [x, y, w, h] with positive w and h");
          }
          if (!Array.isArray(slice.inkBox) || slice.inkBox.length !== 4 || !slice.inkBox.every(finiteNumber) ||
              !(slice.inkBox[0] >= 0 && slice.inkBox[0] < slice.inkBox[2] && slice.inkBox[2] <= 100 &&
                slice.inkBox[1] >= 0 && slice.inkBox[1] < slice.inkBox[3] && slice.inkBox[3] <= 100)) {
            check.fail("DESIGN_SOURCE_INVALID", slicePath + ".inkBox", "inkBox must be [x0, y0, x1, y1] within 0..100 with x0<x1 and y0<y1");
          }
          var anchor = [0.5, 0.5];
          if (slice.anchor !== undefined) {
            if (!Array.isArray(slice.anchor) || slice.anchor.length !== 2 || !slice.anchor.every(function (v) { return finiteNumber(v) && v >= 0 && v <= 1; })) {
              check.fail("DESIGN_SOURCE_INVALID", slicePath + ".anchor", "anchor must be [ax, ay] within 0..1");
            } else {
              anchor = slice.anchor.slice();
            }
          }
          var margin = [0, 0, 0, 0];
          if (slice.margin !== undefined) {
            if (!Array.isArray(slice.margin) || slice.margin.length !== 4 || !slice.margin.every(function (v) { return finiteNumber(v) && v >= 0 && v <= 100; })) {
              check.fail("DESIGN_SOURCE_INVALID", slicePath + ".margin", "margin must be [top, right, bottom, left] within 0..100");
            } else {
              margin = slice.margin.slice();
            }
          }
          if (slice.bleedGuard !== undefined && (!finiteNumber(slice.bleedGuard) || slice.bleedGuard < 0 || slice.bleedGuard > 10)) {
            check.fail("DESIGN_SOURCE_INVALID", slicePath + ".bleedGuard", "bleedGuard must be 0..10");
          }
          var fit = slice.fit === undefined ? "preserve-aspect" : slice.fit;
          if (!own(SPRITE_FITS, fit)) {
            check.fail("DESIGN_SOURCE_INVALID", slicePath + ".fit", "slice fit is preserve-aspect or allow-anisotropic");
          }
          var rotate = slice.rotate === undefined ? 0 : slice.rotate;
          if (!finiteNumber(rotate) || rotate < -180 || rotate > 180) {
            check.fail("DESIGN_SOURCE_INVALID", slicePath + ".rotate", "rotate must be -180..180");
          }
          if (slice.boundsSource !== undefined && !own(SPRITE_BOUNDS_SOURCES, slice.boundsSource)) {
            check.fail("DESIGN_SOURCE_INVALID", slicePath + ".boundsSource", "boundsSource is sprite-layout, auto-alpha or user-confirmed");
          }
          if (typeof slice.boundsConfirmed !== "boolean") {
            check.fail("DESIGN_SOURCE_INVALID", slicePath + ".boundsConfirmed", "boundsConfirmed must be a boolean");
          } else if (slice.boundsConfirmed === false) {
            check.warn("DESIGN_SPRITE_BOUNDS_UNCONFIRMED", slicePath + ".boundsConfirmed",
              "sprite slice " + id + "." + key + " has unconfirmed bounds — it will stay gated until confirmed");
          }
          slices[key] = {
            cellKey: slice.cellKey || null,
            rect: Array.isArray(slice.rect) ? slice.rect.slice() : null,
            inkBox: Array.isArray(slice.inkBox) ? slice.inkBox.slice() : null,
            anchor: anchor,
            margin: margin,
            bleedGuard: slice.bleedGuard === undefined ? null : slice.bleedGuard,
            fit: fit,
            rotate: rotate,
            boundsSource: slice.boundsSource || null,
            boundsConfirmed: slice.boundsConfirmed === true
          };
        });
      }
      return {
        id: id, kind: "sprite", sheet: source.sheet || "", sheetType: sheetType,
        revision: source.revision || null, paint: paint, rendering: rendering,
        grid: grid, slices: slices, strokeScale: source.strokeScale || null
      };
    }

    function normalizeComposition(input, check) {
      if (input === undefined || input === null) { return null; }
      var bad = function (path, message) {
        check.fail("DESIGN_COMPOSITION_INVALID", path, message);
        return null;
      };
      var names = Object.keys(COMPOSITION_PRESETS).join(", ");
      if (typeof input === "string") {
        if (!own(COMPOSITION_PRESETS, input)) {
          return bad("composition", "composition is a preset (" + names + ") or { preset, vowel, coda, pieces }");
        }
        return input === "auto" ? null : { preset: input, vowel: null, coda: null, pieces: null };
      }
      if (!isRecord(input)) {
        return bad("composition", "composition is a preset (" + names + ") or { preset, vowel, coda, pieces }");
      }
      var out = { preset: null, vowel: null, coda: null, pieces: null };
      var ok = true;
      Object.keys(input).forEach(function (key) {
        if (["preset", "vowel", "coda", "pieces"].indexOf(key) < 0) {
          ok = false;
          bad("composition." + key, "composition has preset, vowel, coda and pieces only");
        }
      });
      if (input.preset !== undefined) {
        if (!own(COMPOSITION_PRESETS, input.preset)) {
          ok = false;
          bad("composition.preset", "composition.preset is one of " + names);
        } else if (input.preset !== "auto") {
          out.preset = input.preset;
        }
      }
      [["vowel", VOWEL_DEPTHS, "split, whole or syllable"], ["coda", CODA_DEPTHS, "split or whole"],
        ["pieces", COMPOSITION_PIECES, "none, pieces or origins"]].forEach(function (axis) {
        if (input[axis[0]] === undefined) { return; }
        if (typeof input[axis[0]] !== "string" || !own(axis[1], input[axis[0]])) {
          ok = false;
          bad("composition." + axis[0], "composition." + axis[0] + " is " + axis[2]);
        } else {
          out[axis[0]] = input[axis[0]];
        }
      });
      return ok && (out.preset || out.vowel || out.coda || out.pieces) ? out : null;
    }

    function normalizeApply(check, where, apply, jamo, hasSource, recipeIndex) {
      var out = { source: null, bundle: null, fallbackSources: null };
      if (!isRecord(apply)) {
        check.fail("DESIGN_APPLY_INVALID", where, where + " must be an object");
        return out;
      }
      if (apply.source !== undefined) {
        if (hasSource(apply.source)) {
          out.source = apply.source;
        } else {
          check.fail("DESIGN_SOURCE_UNKNOWN", where + ".source", where + ".source " + JSON.stringify(apply.source) + " is not in sources");
        }
      }
      if (apply.fallbackSources !== undefined && checkSourceList(check, where + ".fallbackSources", apply.fallbackSources, hasSource)) {
        out.fallbackSources = apply.fallbackSources.slice();
      }
      if (apply.method !== undefined || apply.recipe !== undefined || apply.bindings !== undefined) {
        var method = apply.method === undefined ? "auto" : apply.method;
        if (!own(DESIGN_METHODS, method)) {
          check.fail("DESIGN_METHOD_INVALID", where + ".method", where + ".method is auto, direct or compose");
        }
        var recipe = null;
        if (apply.recipe !== undefined) {
          recipe = own(recipeIndex.byId, apply.recipe) ? recipeIndex.byId[apply.recipe] : null;
          if (!recipe) {
            check.fail("DESIGN_RECIPE_INVALID", where + ".recipe", where + ".recipe " + JSON.stringify(apply.recipe) + " is not a jamo recipe");
          } else if (jamo !== null && recipe.target !== jamo) {
            check.fail("DESIGN_RECIPE_INVALID", where + ".recipe", where + ".recipe " + apply.recipe + " builds " + recipe.target + ", not " + jamo);
            recipe = null;
          }
        } else if (method === "compose") {
          check.fail("DESIGN_RECIPE_INVALID", where + ".recipe", where + " composes without a recipe");
        }
        var bindings = null;
        if (apply.bindings !== undefined) {
          if (!recipe) {
            if (apply.recipe === undefined) {
              check.fail("DESIGN_RECIPE_INVALID", where + ".bindings", where + ".bindings needs a recipe");
            }
          } else if (!isRecord(apply.bindings)) {
            check.fail("DESIGN_BINDING_INVALID", where + ".bindings", where + ".bindings maps parts of " + recipe.id + " to values");
          } else {
            bindings = Object.create(null);
            Object.keys(apply.bindings).forEach(function (partId) {
              var part = recipe.parts.filter(function (p) { return p.id === partId && p.jamo; })[0];
              if (!part) {
                check.fail("DESIGN_BINDING_INVALID", where + ".bindings." + partId, where + ".bindings." + partId + " is not a jamo part of " + recipe.id);
                return;
              }
              bindings[partId] = normalizeApply(check, where + ".bindings." + partId, apply.bindings[partId], part.jamo, hasSource, recipeIndex);
            });
          }
        }
        if (method === "direct" && (apply.recipe !== undefined || apply.bindings !== undefined)) {
          check.fail("DESIGN_METHOD_INVALID", where + ".method", where + " is direct but names a recipe");
        }
        out.bundle = { method: method, recipe: recipe ? recipe.id : null, bindings: bindings };
      }
      return out;
    }

    function knownSetsLookup(knownSets) {
      if (!knownSets) { return null; }
      if (knownSets instanceof Set) { return function (name) { return knownSets.has(name); }; }
      if (Array.isArray(knownSets)) {
        var map = Object.create(null);
        knownSets.forEach(function (name) { map[String(name).trim().toLowerCase()] = true; });
        return function (name) { return Boolean(map[name]); };
      }
      if (isRecord(knownSets)) {
        return function (name) { return own(knownSets, name); };
      }
      return null;
    }

    /* 받아들이지만 쓰지 않는 칸(오타나 더 새 판의 칸)을 진단으로 알린다. 등록은 알리지 않는다 — 디자인을 고치는 곳에서만 본다 */
    function warnUnknownFields(input, check) {
      function look(value, path, known) {
        Object.keys(isRecord(value) ? value : {}).forEach(function (key) {
          if (typeof known === "string" ? known.split(" ").indexOf(key) < 0 : !own(known, key)) {
            var at = path ? path + "." + key : key;
            check.warn("DESIGN_FIELD_UNKNOWN", at, at + " is not a design field — it is kept but changes nothing (a typo, or a field of a newer version)");
          }
        });
      }
      function lookApply(apply, path) {
        look(apply, path, DESIGN_FIELDS.apply);
        Object.keys(isRecord(apply) && isRecord(apply.bindings) ? apply.bindings : {}).forEach(function (part) {
          lookApply(apply.bindings[part], path + ".bindings." + part);
        });
      }
      look(input, "", DESIGN_FIELDS.design);
      ["layout", "defaults", "fallback", "editor", "display"].forEach(function (key) { look(input[key], key, DESIGN_FIELDS[key]); });
      Object.keys(isRecord(input.sources) && input.version !== MIXED_VERSION ? input.sources : {}).forEach(function (id) {
        var source = input.sources[id];
        if (isRecord(source) && own(ALLOWED_SOURCE_KEYS, source.kind)) { look(source, "sources." + id, ALLOWED_SOURCE_KEYS[source.kind]); }
      });
      (Array.isArray(input.rules) ? input.rules : []).forEach(function (rule, index) {
        var where = "rules[" + index + "]";
        look(rule, where, DESIGN_FIELDS.rule);
        look(rule && rule.match, where + ".match", DESIGN_FIELDS.match);
        lookApply(rule && rule.apply, where + ".apply");
      });
      (isRecord(input.editor) && Array.isArray(input.editor.locks) ? input.editor.locks : []).forEach(function (lock, index) {
        look(lock, "editor.locks[" + index + "]", DESIGN_FIELDS.lock);
      });
    }

    function validateDesign(input, options) {
      var opts = isRecord(options) ? options : {};
      var profiles = isRecord(opts.layoutProfiles) ? opts.layoutProfiles : DEFAULT_LAYOUT_PROFILES;
      var recipeIndex = buildRecipeIndex(opts);
      var hasKnownSet = knownSetsLookup(opts.knownSets);
      var errors = [];
      var warnings = [];
      var check = {
        errors: errors,
        warnings: warnings,
        fail: function (code, path, message) { errors.push({ code: code, path: path, message: message }); },
        warn: function (code, path, message) { warnings.push({ code: code, path: path, message: message }); }
      };

      if (!isRecord(input)) {
        check.fail("DESIGN_NOT_OBJECT", "", "must be an object");
        return { ok: false, errors: errors, warnings: warnings, normalized: null };
      }
      var data = designDataProblem(input, "", []);
      if (data) {
        check.fail("DESIGN_NOT_OBJECT", data.path, (data.path || "the design") + " " + data.message + " — a design is plain JSON data");
        return { ok: false, errors: errors, warnings: warnings, normalized: null };
      }

      warnUnknownFields(input, check);
      var version = input.version;
      var validVersion = version === undefined || LEGACY_VERSIONS.indexOf(version) >= 0 || version === MIXED_VERSION;
      var isMixedVersion = version === MIXED_VERSION;
      var isMixedMode = input.mode === MIXED_MODE;

      if (isRecord(input.editor) && own(input.editor, "glyphPreview")) {
        var preview = input.editor.glyphPreview;
        if ((version !== "2.0" && version !== MIXED_VERSION) || !isRecord(preview) || typeof preview.seed !== "string" || typeof preview.jamoSeeds !== "boolean" ||
            Object.keys(preview).some(function (key) { return key !== "seed" && key !== "jamoSeeds"; })) {
          check.fail("DESIGN_GLYPHS_INVALID", "editor.glyphPreview", "glyphPreview requires version 2.0 or " + MIXED_VERSION + " and {seed:string,jamoSeeds:boolean}");
        }
      }

      /* 명시적 혼합 형식 게이트: 구판(1.0–2.0 또는 생략)은 단일 mode만, draft-mixed만 mode: "mixed" */
      var face = null;
      var isMixed = false;
      if (!validVersion) {
        check.fail("DESIGN_VERSION_INVALID", "version", "version is 1.0, 1.1, 1.2, 2.0 or " + MIXED_VERSION);
      }
      if (isMixedMode) {
        if (!isMixedVersion) {
          if (validVersion) {
            check.fail("DESIGN_VERSION_INVALID", "version", "mode \"mixed\" requires explicit version \"" + MIXED_VERSION + "\"");
          }
        } else {
          isMixed = true;
          face = "mixed";
        }
      } else if (isMixedVersion) {
        check.fail("DESIGN_MODE_INVALID", "mode", "version \"" + MIXED_VERSION + "\" requires mode \"mixed\"");
      } else if (own(DESIGN_FACES, input.mode) && LEGACY_MODES.indexOf(input.mode) >= 0) {
        face = DESIGN_FACES[input.mode];
      } else {
        check.fail("DESIGN_MODE_INVALID", "mode", "mode is primitive, svg or font (or mixed with version \"" + MIXED_VERSION + "\")");
      }

      /* layout 검증 */
      var layout = null;
      if (input.layout === undefined) {
        if (version === "1.2") {
          check.fail("DESIGN_LAYOUT_MISSING", "layout", "a 1.2 design names its layout { profile, revision }");
        }
      } else {
        var lay = input.layout;
        var profile = isRecord(lay) && own(profiles, lay.profile) ? profiles[lay.profile] : null;
        if (!profile) {
          check.fail("DESIGN_LAYOUT_UNKNOWN", isRecord(lay) ? "layout.profile" : "layout",
            "layout.profile names a layout profile (" + Object.keys(profiles).join(", ") + ")");
        } else {
          var requestedRev = null;
          if (lay.revision !== profile.revision) {
            if (typeof lay.revision === "string" && Array.isArray(profile.accepts) && profile.accepts.indexOf(lay.revision) >= 0) {
              requestedRev = lay.revision;
              check.warn("DESIGN_LAYOUT_REVISION_ACCEPTED", "layout.revision",
                "layout " + lay.profile + " revision " + JSON.stringify(lay.revision) + " is drawn with revision " + JSON.stringify(profile.revision));
            } else if (typeof lay.revision === "string" && /^[1-9]\d{0,5}$/.test(lay.revision) && Number(lay.revision) > Number(profile.revision)) {
              requestedRev = lay.revision;
              check.warn("DESIGN_LAYOUT_REVISION_NEWER", "layout.revision",
                "layout " + lay.profile + " revision " + JSON.stringify(lay.revision) + " was saved by a newer font-kku and is drawn with revision " + JSON.stringify(profile.revision));
            } else {
              check.fail("DESIGN_LAYOUT_REVISION", "layout.revision",
                "layout " + lay.profile + " has revision " + JSON.stringify(profile.revision) + ", not " + JSON.stringify(lay.revision));
            }
          }
          if (!profile.occurrence && isRecord(input.display) && input.display.variationScope === "occurrence") {
            check.warn("DESIGN_FIXED_VARIATION", "display.variationScope",
              "layout " + lay.profile + " (" + profile.model + ") keeps one drawing per jamo — per-occurrence variation breaks it");
          }
          layout = requestedRev ? { profile: lay.profile, revision: profile.revision, requested: requestedRev } :
            { profile: lay.profile, revision: profile.revision };
        }
      }

      var composition = normalizeComposition(input.composition, check);
      var fixed = layout && FIXED_MODELS[profiles[layout.profile].model] ? layout.profile : null;
      var principle = layout && Array.isArray(profiles[layout.profile].match) ? profiles[layout.profile].match : null;

      /* sources 검증 */
      var sources = Object.create(null);
      var declared = Object.create(null);
      var hasSource = function (id) { return typeof id === "string" && declared[id] === true; };
      /* 잘못된 형식도 런타임(font-kku.js normalizeDesign)과 똑같이 읽는다 — 런타임이 그리는 디자인을 여기서만 거부하지 않는다 */
      var sourceIds = input.sources && typeof input.sources === "object" ? Object.keys(input.sources) : [];
      if (!sourceIds.length) {
        check.fail("DESIGN_SOURCES_EMPTY", "sources", "needs at least one source");
      }
      sourceIds.forEach(function (id) { declared[id] = true; });
      sourceIds.forEach(function (id) {
        var source = input.sources[id];
        var where = "sources." + id;
        if (!DESIGN_SOURCE_ID.test(id) || !isRecord(source)) {
          check.fail("DESIGN_SOURCE_INVALID", where, "source " + JSON.stringify(id) + " is an object under a letter/digit id");
          return;
        }
        if (isMixed) {
          if (SOURCE_KINDS.indexOf(source.kind) < 0) {
            check.fail("DESIGN_SOURCE_KIND", where + ".kind", "source " + id + " kind " + JSON.stringify(source.kind) + " is not one of " + SOURCE_KINDS.join(", "));
            return;
          }
        } else if (face && source.kind !== input.mode) {
          check.fail("DESIGN_SOURCE_KIND", where + ".kind", "source " + id + " is " + JSON.stringify(source.kind) + " in a " + input.mode + " design");
          return;
        } else if (!face && SOURCE_KINDS.indexOf(source.kind) < 0) {
          check.fail("DESIGN_SOURCE_KIND", where + ".kind", "source " + id + " has unknown kind " + JSON.stringify(source.kind));
          return;
        }
        if (source.strokeScale !== undefined) {
          if (!isMixed) {
            check.fail("DESIGN_SOURCE_INVALID", where + ".strokeScale", "strokeScale requires explicit mixed format (" + MIXED_VERSION + ")");
          } else if (!finiteNumber(source.strokeScale) || source.strokeScale < 0.25 || source.strokeScale > 4) {
            check.fail("DESIGN_SOURCE_INVALID", where + ".strokeScale", "strokeScale must be a finite number between 0.25 and 4");
          }
        }
        if (source.kind === "svg") {
          var badSvg = isMixed ? Object.keys(source).filter(function (k) { return !own(ALLOWED_SOURCE_KEYS.svg, k); }) : [];
          if (badSvg.length) {
            check.fail("DESIGN_SOURCE_INVALID", where + "." + badSvg[0], "svg source " + id + " does not allow field " + JSON.stringify(badSvg[0]));
          }
          var set = normalizeJamoSetName(source.assetSet);
          if (!set) {
            check.fail("DESIGN_SOURCE_INVALID", where + ".assetSet", "svg source " + id + " names a jamo set in assetSet");
          } else if (hasKnownSet && !hasKnownSet(set)) {
            check.warn("DESIGN_SET_UNKNOWN", where + ".assetSet", "svg source " + id + " references unregistered jamo set " + JSON.stringify(set));
          }
          var cells = null;
          if (source.cells !== undefined) {
            if (!Array.isArray(source.cells) || !source.cells.every(function (cell) { return isModernJamo(cell) || cell === DOT_JAMO; })) {
              check.fail("DESIGN_SOURCE_INVALID", where + ".cells", "svg source " + id + " cells lists compatibility jamo");
            } else {
              cells = source.cells.slice();
            }
          }
          sources[id] = { id: id, kind: "svg", set: set, assetSet: set, cells: cells, strokeScale: source.strokeScale || null };
        } else if (source.kind === "font") {
          var badFont = isMixed ? Object.keys(source).filter(function (k) { return !own(ALLOWED_SOURCE_KEYS.font, k); }) : [];
          if (badFont.length) {
            check.fail("DESIGN_SOURCE_INVALID", where + "." + badFont[0], "font source " + id + " does not allow field " + JSON.stringify(badFont[0]));
          }
          if (typeof source.family !== "string" || !source.family.trim()) {
            check.fail("DESIGN_SOURCE_INVALID", where + ".family", "font source " + id + " needs a family");
            return;
          }
          if (isMixed && source.weight !== undefined) {
            if (!finiteNumber(source.weight) || Math.floor(source.weight) !== source.weight || source.weight < 1 || source.weight > 1000) {
              check.fail("DESIGN_SOURCE_INVALID", where + ".weight", "font source " + id + " weight must be an integer between 1 and 1000");
            }
          }
          var fontEntry = {
            id: id, kind: "font", family: source.family.trim(), weight: source.weight || null,
            style: source.style || null, stretch: source.stretch || null, strokeScale: source.strokeScale || null
          };
          if (source.glyphs !== undefined) {
            fontEntry.glyphs = normalizeFontGlyphs(source.glyphs, check, where + ".glyphs", version);
          }
          if (source.variationSettings !== undefined) {
            if (!isRecord(source.variationSettings) || Object.keys(source.variationSettings).some(function (axis) {
              return !finiteNumber(source.variationSettings[axis]);
            })) {
              check.fail("DESIGN_SOURCE_INVALID", where + ".variationSettings", "variationSettings maps axis names to finite numbers");
            } else {
              fontEntry.variationSettings = Object.assign({}, source.variationSettings);
            }
          }
          sources[id] = fontEntry;
        } else if (source.kind === "primitive") {
          var badPrim = isMixed ? Object.keys(source).filter(function (k) { return !own(ALLOWED_SOURCE_KEYS.primitive, k); }) : [];
          if (badPrim.length) {
            check.fail("DESIGN_SOURCE_INVALID", where + "." + badPrim[0], "primitive source " + id + " does not allow field " + JSON.stringify(badPrim[0]));
          }
          sources[id] = { id: id, kind: "primitive", strokeScale: source.strokeScale || null };
        } else if (source.kind === "generator") {
          sources[id] = normalizeGeneratorSource(id, source, where, check);
        } else if (source.kind === "sprite") {
          sources[id] = normalizeSpriteSource(id, source, where, check);
        }
      });

      /* defaults 검증 */
      var defaults = isRecord(input.defaults) ? input.defaults : {};
      if (!hasSource(defaults.source)) {
        check.fail("DESIGN_SOURCE_UNKNOWN", "defaults.source", "defaults.source names a source");
      }
      var defaultMethod = defaults.method === undefined ? "auto" : defaults.method;
      if (defaultMethod !== "auto" && defaultMethod !== "direct") {
        check.fail("DESIGN_METHOD_INVALID", "defaults.method", "defaults.method is auto or direct");
      }

      /* roleSources 검증 */
      var roleSources = Object.create(null);
      var roleInput = input.roleSources || {};
      Object.keys(roleInput).forEach(function (role) {
        if (!own(DESIGN_ROLES, role) || !hasSource(roleInput[role])) {
          check.fail(own(DESIGN_ROLES, role) ? "DESIGN_SOURCE_UNKNOWN" : "DESIGN_ROLE_INVALID", "roleSources." + role,
            "roleSources." + role + " names a role (initial, medial, final, standalone) and a source");
          return;
        }
        roleSources[role] = roleInput[role];
      });

      /* rules 검증 */
      var rulesInput = input.rules || [];
      if (!Array.isArray(rulesInput)) {
        check.fail("DESIGN_RULE_INVALID", "rules", "rules is a list of rules");
        rulesInput = [];
      }
      var seen = Object.create(null);
      var rules = [];
      var ruleIndex = [];
      rulesInput.forEach(function (rule, index) {
        var where = "rules[" + index + "]";
        var before = errors.length;
        if (!isRecord(rule)) {
          check.fail("DESIGN_RULE_INVALID", where, where + " must be an object");
          return;
        }
        if (!DESIGN_SOURCE_ID.test(rule.id || "") || seen[rule.id]) {
          check.fail("DESIGN_RULE_ID", where + ".id", where + " needs a unique id");
        } else {
          seen[rule.id] = true;
        }
        var match = isRecord(rule.match) ? rule.match : {};
        var jamo = isModernJamo(match.jamo) ? match.jamo : null;
        if (!jamo) {
          check.fail("DESIGN_RULE_MATCH", where + ".match.jamo", where + ".match.jamo is a modern compatibility jamo");
        }
        if (match.role !== undefined && !own(DESIGN_ROLES, match.role)) {
          check.fail("DESIGN_ROLE_INVALID", where + ".match.role", where + ".match.role is initial, medial, final or standalone");
        }
        if (match.vowelLayout !== undefined && !own(DESIGN_LAYOUTS, match.vowelLayout)) {
          check.fail("DESIGN_RULE_MATCH", where + ".match.vowelLayout", where + ".match.vowelLayout is right, bottom or split-right");
        }
        if (match.hasFinal !== undefined && typeof match.hasFinal !== "boolean") {
          check.fail("DESIGN_RULE_MATCH", where + ".match.hasFinal", where + ".match.hasFinal is true or false");
        }
        if ((match.vowelLayout !== undefined || match.hasFinal !== undefined) && match.role === undefined) {
          check.fail("DESIGN_RULE_MATCH", where + ".match.role", where + ".match narrows by layout only with a role");
        }
        if (principle) {
          ["vowelLayout", "hasFinal"].forEach(function (field) {
            if (match[field] !== undefined && principle.indexOf(field) < 0) {
              check.warn("DESIGN_FIXED_CONTEXT", where + ".match." + field,
                where + ".match uses " + field + ", but layout " + layout.profile + " keeps one drawing per jamo and role");
            }
          });
        }
        var apply = normalizeApply(check, where + ".apply", rule.apply, jamo, hasSource, recipeIndex);
        if (isRecord(rule.apply) && !designApplyGiven(rule.apply)) {
          check.fail("DESIGN_RULE_EMPTY", where + ".apply", where + ".apply sets nothing");
        }
        if (fixed && jamo && FIXED_COMPOUND_MEDIALS.indexOf(jamo) >= 0 && (!match.role || match.role === "medial") &&
            isRecord(rule.apply) && rule.apply.method === "direct") {
          check.fail("DESIGN_FIXED_COMPOUND", where + ".apply.method",
            where + " draws " + jamo + " whole (direct), but layout " + fixed + " stamps compound vowels as fixed pieces");
        }
        if (errors.length !== before) { return; }
        var normalized = {
          id: rule.id,
          jamo: jamo,
          role: match.role || null,
          layout: match.vowelLayout === undefined ? null : DESIGN_LAYOUTS[match.vowelLayout],
          hasFinal: match.hasFinal === undefined ? null : match.hasFinal,
          source: apply.source,
          bundle: apply.bundle,
          fallbackSources: apply.fallbackSources
        };
        normalized.specificity = 1 + (normalized.role ? 1 : 0) + (normalized.layout ? 1 : 0) + (normalized.hasFinal === null ? 0 : 1);
        rules.push(normalized);
        ruleIndex.push(index);
      });

      checkRuleConflicts(rules, ruleIndex, check);

      /* 조립식 순환 검사 (정본/사용자 조립식 표와 규칙 참조 조립식) */
      var cycles = detectRecipeCycles(recipeIndex);
      cycles.forEach(function (cycle) {
        check.fail("DESIGN_RECIPE_CYCLE", "recipes." + cycle.recipeId,
          "recipe " + cycle.recipeId + " creates a cycle (" + cycle.cycle.join(" → ") + ")");
      });

      /* fallback 검증 */
      var fallback = input.fallback === undefined ? {} : input.fallback;
      if (!isRecord(fallback)) {
        check.fail("DESIGN_FALLBACK_INVALID", "fallback", "fallback must be an object");
        fallback = {};
      }
      var fallbackIds = fallback.sourceIds === undefined ? [] : fallback.sourceIds;
      checkSourceList(check, "fallback.sourceIds", fallbackIds, hasSource);
      var onFailure = fallback.onComposeFailure === undefined ? "error" : fallback.onComposeFailure;
      if (!own(DESIGN_FAILURES, onFailure)) {
        check.fail("DESIGN_FALLBACK_INVALID", "fallback.onComposeFailure", "fallback.onComposeFailure is error, direct or primitive");
      }
      if (fallback.allowPrimitive !== undefined && typeof fallback.allowPrimitive !== "boolean") {
        check.fail("DESIGN_FALLBACK_INVALID", "fallback.allowPrimitive", "fallback.allowPrimitive is boolean");
      }
      if (fallback.unverifiedFont !== undefined && fallback.unverifiedFont !== "allow-with-warning" && fallback.unverifiedFont !== "reject") {
        check.fail("DESIGN_FALLBACK_INVALID", "fallback.unverifiedFont", "fallback.unverifiedFont is allow-with-warning or reject");
      }

      var ok = errors.length === 0;
      var normalized = ok ? deepFreeze({
        version: version || "1.0",
        revision: fnv1a(stableJson(input)),
        mode: input.mode,
        isMixed: isMixed,
        face: face,
        layout: layout,
        composition: composition,
        sources: sources,
        defaults: { source: defaults.source, method: defaultMethod },
        roleSources: roleSources,
        rules: rules,
        fallback: {
          sourceIds: fallbackIds.slice(),
          allowPrimitive: fallback.allowPrimitive !== false,
          onComposeFailure: onFailure,
          unverifiedFont: fallback.unverifiedFont || "allow-with-warning"
        }
      }) : null;

      return { ok: ok, errors: errors, warnings: warnings, normalized: normalized };
    }

    function normalizeDesign(input, options) {
      if (isRecord(input) && input.isMixed !== undefined && input.face && isRecord(input.sources) && Array.isArray(input.rules)) {
        return input;
      }
      var result = validateDesign(input, options);
      if (!result.ok) {
        var first = result.errors[0];
        var error = new TypeError("font-kku: design " + first.message);
        error.code = first.code;
        error.path = first.path;
        throw error;
      }
      return result.normalized;
    }

    /* ── 순수 가용성 평가 (DOM·실행 코드 없음) ───────────────────────────── */
    function hasSetCell(setData, key) {
      if (!setData) { return false; }
      if (setData instanceof Set) { return setData.has(key); }
      if (Array.isArray(setData)) { return setData.indexOf(key) >= 0; }
      if (isRecord(setData.cells)) { return own(setData.cells, key); }
      if (Array.isArray(setData.cells)) { return setData.cells.indexOf(key) >= 0; }
      if (isRecord(setData)) { return own(setData, key); }
      return false;
    }

    function lookupSvgDrawing(setData, jamo, context, visibleCells) {
      if (!setData) { return null; }
      if (jamo.charAt(0) !== "@" && Array.isArray(visibleCells) && visibleCells.indexOf(jamo) < 0) {
        return null;
      }
      if (context && hasSetCell(setData, jamo + "@" + context)) { return jamo + "@" + context; }
      if (hasSetCell(setData, jamo)) { return jamo; }
      if (jamo === DOT_JAMO && hasSetCell(setData, "@dot")) { return "@dot"; }
      return null;
    }

    function resolveFontGlyph(source, req, env) {
      if (!source.glyphs) { return null; }
      var matches = source.glyphs.filter(function (entry) { return entry.jamo === req.jamo && (!entry.role || entry.role === req.rootRole); });
      var mapping = matches.filter(function (entry) { return entry.role; })[0] || matches[0];
      if (!mapping) { return null; }
      var selected = mapping.selected;
      var reason = selected ? "selected" : "default";
      if (mapping.locked) {
        reason = "locked";
      } else if (env.candidate && !req.path.length) {
        selected = env.candidate;
        reason = "css";
      } else if (typeof env.seedValue === "number" && isFinite(env.seedValue)) {
        selected = mapping.candidates[Math.min(mapping.candidates.length - 1, Math.floor(Math.max(0, env.seedValue) * mapping.candidates.length))].id;
        reason = "seed";
      }
      var candidate = selected ? mapping.candidates.filter(function (entry) { return entry.id === selected; })[0] : mapping.candidates[0];
      return candidate ? { text: candidate.text, candidate: candidate.id, selection: reason } : { error: "GLYPH_CANDIDATE_MISSING" };
    }

    function evaluateDirectSource(design, sourceId, req, env) {
      var source = design.sources[sourceId];
      if (!source) {
        return { ok: false, reason: "SOURCE_MISSING", diagnostic: "SOURCE_MISSING" };
      }
      if (source.kind === "primitive") {
        /* 혼합판에서는 명시적 kind: "primitive"를 direct 원본으로 취급한다(resolution.md §2).
         * 구판(mode: "primitive")의 direct 동작은 100% 보존한다(원본 없음 → SOURCE_MISSING). */
        if (design.isMixed) {
          return { ok: true, drawing: null, kind: "primitive", nodeFace: "element" };
        }
        return { ok: false, reason: "SOURCE_MISSING", diagnostic: "SOURCE_MISSING" };
      }
      if (source.kind === "svg") {
        var pending = env.pendingSets && (env.pendingSets instanceof Set ? env.pendingSets.has(source.set) :
          Array.isArray(env.pendingSets) ? env.pendingSets.indexOf(source.set) >= 0 : Boolean(env.pendingSets[source.set]));
        var setData = env.sets && own(env.sets, source.set) ? env.sets[source.set] : null;
        if (!setData) {
          return { ok: false, pending: Boolean(pending), reason: pending ? "SET_PENDING" : "SET_UNREGISTERED", diagnostic: pending ? "SET_PENDING" : "SET_UNREGISTERED" };
        }
        var key = lookupSvgDrawing(setData, req.jamo, req.context, source.cells);
        if (key) {
          return { ok: true, drawing: key, kind: "svg", nodeFace: "svg" };
        }
        return { ok: false, reason: "SOURCE_MISSING", diagnostic: "SOURCE_MISSING" };
      }
      if (source.kind === "font") {
        var status = env.fontStatus && own(env.fontStatus, sourceId) ? env.fontStatus[sourceId] : null;
        if (status && status.status === "pending") {
          return { ok: false, pending: true, reason: "FONT_PENDING", diagnostic: "FONT_PENDING", identity: "unverified" };
        }
        if (status && status.status === "failed") {
          return { ok: false, reason: "FONT_UNAVAILABLE", diagnostic: "FONT_UNAVAILABLE", identity: "unverified" };
        }
        if (status && Array.isArray(status.missingJamo) && status.missingJamo.indexOf(req.jamo) >= 0) {
          return { ok: false, reason: "SOURCE_MISSING", diagnostic: "SOURCE_MISSING", identity: status.identity || "unverified" };
        }
        var identity = (status && status.identity === "fallback-suspected") ? "fallback-suspected" : "unverified";
        var measurement = (status && status.measurement) || "unmeasured";
        var glyph = resolveFontGlyph(source, req, env);
        if (source.glyphs && !glyph) {
          if (env.candidate && !req.path.length) {
            return { ok: false, terminalError: true, reason: "GLYPH_CANDIDATE_MISSING", diagnostic: "GLYPH_CANDIDATE_MISSING", identity: identity, measurement: measurement };
          }
          return { ok: false, reason: "GLYPH_MAPPING_MISSING", diagnostic: "GLYPH_MAPPING_MISSING", identity: identity, measurement: measurement };
        }
        if (glyph && glyph.error) {
          return { ok: false, terminalError: true, reason: glyph.error, diagnostic: glyph.error, identity: identity, measurement: measurement };
        }
        return { ok: true, drawing: glyph ? glyph.text : req.jamo, kind: "font", nodeFace: "device", identity: identity, measurement: measurement, glyph: glyph };
      }
      if (source.kind === "generator") {
        var gen = env.generators && own(env.generators, source.generatorId) ? env.generators[source.generatorId] : null;
        if (!gen) {
          return { ok: false, reason: "DYNAMIC_GENERATOR_UNATTACHED", diagnostic: "DYNAMIC_GENERATOR_UNATTACHED" };
        }
        if (gen.revision !== source.revision) {
          return { ok: false, reason: "DYNAMIC_VERSION_MISMATCH", diagnostic: "DYNAMIC_VERSION_MISMATCH" };
        }
        var outcome = "ok";
        if (typeof gen.outcome === "string") {
          outcome = gen.outcome;
        } else if (isRecord(gen.outcomes)) {
          outcome = gen.outcomes[req.jamo + "@" + req.rootRole] || gen.outcomes[req.jamo] || "ok";
        } else if (Array.isArray(gen.handled) && gen.handled.indexOf(req.jamo) < 0) {
          outcome = "skip";
        }
        if (outcome === "skip" || outcome === null) {
          return { ok: false, unhandled: true, reason: "DYNAMIC_CELL_UNHANDLED", diagnostic: "DYNAMIC_CELL_UNHANDLED" };
        }
        if (outcome === "throw") { return { ok: false, reason: "DYNAMIC_DRAW_THROWN", diagnostic: "DYNAMIC_DRAW_THROWN" }; }
        if (outcome === "invalid") { return { ok: false, reason: "DYNAMIC_CELL_INVALID", diagnostic: "DYNAMIC_CELL_INVALID" }; }
        if (outcome === "reentrant") { return { ok: false, reason: "DYNAMIC_REENTRANT", diagnostic: "DYNAMIC_REENTRANT" }; }
        return { ok: true, drawing: "generator:" + source.generatorId + "@" + source.revision + ":" + req.jamo, kind: "generator", nodeFace: "svg" };
      }
      if (source.kind === "sprite") {
        var sliceKey = (req.context && own(source.slices, req.jamo + "@" + req.context)) ? req.jamo + "@" + req.context :
          own(source.slices, req.jamo) ? req.jamo : null;
        if (!sliceKey) {
          return { ok: false, reason: "SPRITE_CELL_MISSING", diagnostic: "SPRITE_CELL_MISSING" };
        }
        var slice = source.slices[sliceKey];
        if (slice.boundsConfirmed !== true) {
          return { ok: false, reason: "SPRITE_BOUNDS_UNCONFIRMED", diagnostic: "SPRITE_BOUNDS_UNCONFIRMED" };
        }
        if (env.sheets) {
          var sheet = own(env.sheets, source.sheet) ? env.sheets[source.sheet] : null;
          if (!sheet) {
            return { ok: false, reason: "SPRITE_SHEET_UNAVAILABLE", diagnostic: "SPRITE_SHEET_UNAVAILABLE" };
          }
          if (source.grid && sheet.grid && (source.grid.cols !== sheet.grid.cols || source.grid.rows !== sheet.grid.rows)) {
            return { ok: false, reason: "SPRITE_GRID_MISMATCH", diagnostic: "SPRITE_GRID_MISMATCH" };
          }
          if (source.revision && sheet.revision && source.revision !== sheet.revision) {
            return { ok: false, reason: "SPRITE_REVISION_MISMATCH", diagnostic: "SPRITE_REVISION_MISMATCH" };
          }
        }
        return { ok: true, drawing: "sprite:" + source.sheet + ":" + sliceKey, kind: "sprite", nodeFace: nodeFaceForSource(source), sliceKey: sliceKey };
      }
      return { ok: false, reason: "SOURCE_MISSING", diagnostic: "SOURCE_MISSING" };
    }

    function uniquePush(list, value) {
      if (value && list.indexOf(value) < 0) { list.push(value); }
    }

    /* ── 단일 자모 조립 계획 + 상세 출처(planJamo) ───────────────────────── */
    function resolveJamoRequest(req, design, env, items, trace) {
      var srcChoice = RULE_RESOLUTION.source(design, req);
      var bndChoice = RULE_RESOLUTION.bundle(design, req);
      var fbChoice = RULE_RESOLUTION.fallbacks(design, req);

      var sourceId = srcChoice.value;
      var reqSourceObj = sourceId ? design.sources[sourceId] : null;
      var bundle = bndChoice.value;
      /* 런타임 levelBundle과 같은 보호 조건. 지정한 조립식과 조각 지정이 먼저다. */
      var level = env.pieces;
      var levels = (level === "pieces" || level === "origins") && env.recipeIndex.levels[level];
      var leveled = levels && levels[req.jamo] && (level === "origins" || !req.level) &&
        !req.binding && bndChoice.kind === "defaults";
      if (leveled) {
        bundle = { method: "compose", recipe: levels[req.jamo], bindings: null };
      }
      var winningRules = [];
      if (srcChoice.kind === "binding" || srcChoice.kind === "rule") { winningRules.push(srcChoice.winner); }
      if (bndChoice.kind === "binding" || bndChoice.kind === "rule") { winningRules.push(bndChoice.winner); }

      var entry = {
        originalJamo: req.rootJamo,
        jamo: req.jamo,
        role: req.rootRole,
        slot: req.slot || null,
        partPath: req.path.slice(),
        path: req.path.slice(),
        requestedSource: {
          id: sourceId,
          kind: reqSourceObj ? reqSourceObj.kind : null,
          by: srcChoice.kind === "rule" ? "rule:" + srcChoice.winner : srcChoice.winner,
          byKind: srcChoice.kind
        },
        resolvedSource: {
          id: null,
          kind: null,
          nodeFace: null
        },
        fallback: {
          used: false,
          sourceId: null,
          sourceKind: null,
          by: null,
          reason: null,
          attempted: sourceId ? [sourceId] : []
        },
        method: bundle.method,
        recipe: null,
        winningRules: winningRules,
        rules: winningRules.slice(),
        result: "none",
        status: "ok",
        diagnostic: null,
        diagnostics: [],
        recoveryScope: null
      };

      if (leveled) { entry.composition = level; }
      var firstTraceIdx = trace.length;
      trace.push(entry);

      /* 순환·깊이 한도 방어 */
      if (req.ancestors.indexOf(req.jamo) >= 0) {
        entry.status = "error";
        entry.diagnostic = "RECIPE_CYCLE";
        uniquePush(entry.diagnostics, "RECIPE_CYCLE");
        if (design.fallback.allowPrimitive) {
          entry.result = "primitive";
          entry.resolvedSource = { id: null, kind: "primitive", nodeFace: "element" };
          entry.fallback.used = true;
          entry.fallback.sourceId = "primitive";
          entry.fallback.sourceKind = "primitive";
          entry.fallback.by = "fallback.allowPrimitive";
          entry.fallback.reason = "RECIPE_CYCLE";
          entry.recoveryScope = "jamo";
          items.push(makeItem(entry, null));
        }
        return;
      }
      if (req.level > PLAN_MAX_DEPTH) {
        entry.status = "error";
        entry.diagnostic = "RECIPE_DEPTH";
        uniquePush(entry.diagnostics, "RECIPE_DEPTH");
        if (design.fallback.allowPrimitive) {
          entry.result = "primitive";
          entry.resolvedSource = { id: null, kind: "primitive", nodeFace: "element" };
          entry.fallback.used = true;
          entry.fallback.sourceId = "primitive";
          entry.fallback.sourceKind = "primitive";
          entry.fallback.by = "fallback.allowPrimitive";
          entry.fallback.reason = "RECIPE_DEPTH";
          entry.recoveryScope = "jamo";
          items.push(makeItem(entry, null));
        }
        return;
      }

      function makeItem(traceEntry, drawing) {
        return {
          originalJamo: traceEntry.originalJamo,
          jamo: traceEntry.jamo,
          role: traceEntry.role,
          slot: traceEntry.slot,
          partPath: traceEntry.partPath.slice(),
          path: traceEntry.partPath.slice(),
          source: traceEntry.resolvedSource.id || traceEntry.requestedSource.id,
          requestedSource: Object.assign({}, traceEntry.requestedSource),
          resolvedSource: Object.assign({}, traceEntry.resolvedSource),
          fallback: Object.assign({}, traceEntry.fallback, { attempted: traceEntry.fallback.attempted.slice() }),
          method: traceEntry.method,
          recipe: traceEntry.recipe,
          drawing: drawing,
          status: traceEntry.status,
          diagnostic: traceEntry.diagnostic
        };
      }

      function applyDirectSuccess(res, effectiveId, viaFallback, primaryReason) {
        var effectiveObj = design.sources[effectiveId];
        entry.result = "direct";
        entry.resolvedSource = {
          id: effectiveId,
          kind: effectiveObj.kind,
          nodeFace: res.nodeFace
        };
        if (res.identity) { entry.identity = res.identity; }
        if (res.measurement) { entry.measurement = res.measurement; }
        if (res.glyph) { entry.glyph = Object.assign({}, res.glyph); }
        if (viaFallback) {
          entry.status = "degraded";
          entry.diagnostic = "SOURCE_FALLBACK";
          if (primaryReason && primaryReason !== "SOURCE_MISSING") { uniquePush(entry.diagnostics, primaryReason); }
          uniquePush(entry.diagnostics, "SOURCE_FALLBACK");
          entry.fallback.used = true;
          entry.fallback.sourceId = effectiveId;
          entry.fallback.sourceKind = effectiveObj.kind;
          entry.fallback.by = fbChoice.winner;
          entry.fallback.reason = primaryReason || "SOURCE_MISSING";
          if (fbChoice.kind === "rule") { uniquePush(entry.winningRules, fbChoice.winner); uniquePush(entry.rules, fbChoice.winner); }
        } else {
          entry.status = "ok";
        }
        items.push(makeItem(entry, res.drawing));
      }

      function tryFallbackChain(primaryRes) {
        var list = fbChoice.value || [];
        var primaryReason = (primaryRes && primaryRes.reason) || "SOURCE_MISSING";
        for (var i = 0; i < list.length; i += 1) {
          var fbId = list[i];
          if (entry.fallback.attempted.indexOf(fbId) >= 0) { continue; }
          entry.fallback.attempted.push(fbId);
          var fbRes = evaluateDirectSource(design, fbId, req, env);
          if (fbRes.ok) {
            applyDirectSuccess(fbRes, fbId, true, primaryReason);
            return true;
          }
        }
        return false;
      }

      function failWithMissing(primaryRes) {
        var primaryReason = (primaryRes && primaryRes.reason) || "SOURCE_MISSING";
        if (primaryRes && primaryRes.pending && !design.isMixed) {
          entry.status = "pending";
          entry.result = "strokes";
          entry.resolvedSource = { id: sourceId, kind: reqSourceObj ? reqSourceObj.kind : null, nodeFace: "element" };
          items.push(makeItem(entry, null));
          return;
        }
        if (primaryRes && primaryRes.pending && design.isMixed) {
          entry.status = "pending";
          entry.diagnostic = primaryReason;
          uniquePush(entry.diagnostics, primaryReason);
          if (design.fallback.allowPrimitive) {
            entry.result = "primitive";
            entry.resolvedSource = { id: null, kind: "primitive", nodeFace: "element" };
            entry.fallback.used = true;
            entry.fallback.sourceId = "primitive";
            entry.fallback.sourceKind = "primitive";
            entry.fallback.by = "fallback.allowPrimitive";
            entry.fallback.reason = primaryReason;
            entry.recoveryScope = "jamo";
            items.push(makeItem(entry, null));
          } else {
            entry.result = "none";
          }
          return;
        }
        entry.status = "error";
        if (primaryReason && primaryReason !== "SOURCE_MISSING") { uniquePush(entry.diagnostics, primaryReason); }
        entry.diagnostic = (primaryRes && primaryRes.terminalError) ? primaryRes.diagnostic : "SOURCE_MISSING";
        uniquePush(entry.diagnostics, entry.diagnostic);
        if (primaryRes && primaryRes.terminalError) {
          entry.result = "none";
          return;
        }
        if (design.fallback.allowPrimitive) {
          entry.result = "primitive";
          entry.resolvedSource = { id: null, kind: "primitive", nodeFace: "element" };
          entry.fallback.used = true;
          entry.fallback.sourceId = "primitive";
          entry.fallback.sourceKind = "primitive";
          entry.fallback.by = "fallback.allowPrimitive";
          entry.fallback.reason = primaryReason;
          entry.recoveryScope = "jamo";
          items.push(makeItem(entry, null));
        } else {
          entry.result = "none";
          entry.fallback.reason = primaryReason;
        }
      }

      /* 1. method !== "compose": 직접 원본 먼저 시도 */
      var primaryRes = null;
      if (bundle.method !== "compose") {
        primaryRes = evaluateDirectSource(design, sourceId, req, env);
        if (primaryRes.ok) {
          applyDirectSuccess(primaryRes, sourceId, false, null);
          return;
        }
        if (primaryRes.terminalError) {
          failWithMissing(primaryRes);
          return;
        }
      }

      /* 2. method === "direct": 분해하지 않고 승인된 대체 → 단일 자모 복구 */
      if (bundle.method === "direct") {
        if (req.autoProbe) {
          entry.status = (primaryRes && primaryRes.pending) ? "pending" : "error";
          entry.diagnostic = (primaryRes && primaryRes.diagnostic) || "SOURCE_MISSING";
          uniquePush(entry.diagnostics, entry.diagnostic);
          entry.result = "none";
          return;
        }
        if (tryFallbackChain(primaryRes)) { return; }
        failWithMissing(primaryRes);
        return;
      }

      /* 2.5. auto 모드에서 원천 자체가 로딩 중(pending)이면 미완성 조립 분해 전에 대체/대기로 넘긴다 */
      if (bundle.method !== "compose" && primaryRes && primaryRes.pending) {
        if (req.autoProbe) {
          entry.status = "pending";
          entry.diagnostic = primaryRes.diagnostic || "SET_PENDING";
          uniquePush(entry.diagnostics, entry.diagnostic);
          entry.result = "none";
          return;
        }
        if (tryFallbackChain(primaryRes)) { return; }
        failWithMissing(primaryRes);
        return;
      }

      /* 3. 조립식 평가 (compose 또는 auto에서 직접 원본이 없을 때) */
      var recipeId = bundle.recipe || env.recipeIndex.defaults[req.jamo] || null;
      var recipe = recipeId && own(env.recipeIndex.byId, recipeId) ? env.recipeIndex.byId[recipeId] : null;
      var hasMaterial = reqSourceObj && reqSourceObj.kind !== "primitive";
      var canUseDefaultPlace = Boolean(hasMaterial || bundle.recipe);
      var shouldCompose = Boolean(recipe) && (
        bundle.method === "compose" ||
        Boolean(bundle.recipe) ||
        (hasMaterial && (PAIR_OPERATIONS[recipe.operation] || recipe.operation === "place" || recipe.operation === "add"))
      );

      if (shouldCompose && recipe && (recipe.operation !== "place" || canUseDefaultPlace)) {
        var mark = items.length;
        var isAutoCompose = bundle.method !== "compose";
        entry.recipe = recipe.id;
        entry.result = "composed";
        var jamoParts = recipe.parts.filter(function (part) { return Boolean(part.jamo); });
        var restParts = recipe.parts.filter(function (part) { return !part.jamo && Boolean(part.strokes); });
        jamoParts.forEach(function (part) {
          var childReq = {
            jamo: part.jamo,
            rootJamo: req.rootJamo,
            rootRole: req.rootRole,
            slot: req.slot,
            context: req.context,
            layout: req.layout,
            hasFinal: req.hasFinal,
            path: req.path.concat(part.id),
            binding: bundle.bindings ? bundle.bindings[part.id] || null : null,
            inherited: sourceId,
            level: req.level + 1,
            ancestors: req.ancestors.concat(req.jamo),
            autoProbe: Boolean(req.autoProbe || isAutoCompose)
          };
          resolveJamoRequest(childReq, design, env, items, trace);
        });
        var childTraces = trace.slice(firstTraceIdx + 1);
        var childItems = items.slice(mark);
        var hardChildError = childTraces.filter(function (t) {
          return t.diagnostic === "RECIPE_CYCLE" || t.diagnostic === "RECIPE_DEPTH" || t.diagnostic === "GLYPH_CANDIDATE_MISSING";
        })[0] || null;

        if (isAutoCompose) {
          if (hardChildError) {
            entry.status = "error";
            entry.diagnostic = hardChildError.diagnostic;
            uniquePush(entry.diagnostics, hardChildError.diagnostic);
            entry.resolvedSource = { id: null, kind: null, nodeFace: nodeFaceForParts(childItems.map(function (it) { return it.resolvedSource.nodeFace; })) };
            return;
          }
          var autoChildFailed = childTraces.some(function (t) {
            return t.status === "error" || t.status === "pending" || (t.fallback && t.fallback.used);
          });
          if (autoChildFailed) {
            /* auto 조립 실패: 미완성 자식 조각·기록을 원자적으로 롤백하고 같은 자모 대체 → 기본 획 순서로 내려간다(resolution.md §4) */
            items.length = mark;
            trace.length = firstTraceIdx + 1;
            entry.recipe = null;
            entry.result = "none";
          } else {
            restParts.forEach(function (part) {
              items.push({
                originalJamo: req.rootJamo,
                jamo: req.jamo,
                role: req.rootRole,
                slot: req.slot || null,
                partPath: req.path.concat(part.id),
                path: req.path.concat(part.id),
                source: null,
                requestedSource: Object.assign({}, entry.requestedSource),
                resolvedSource: { id: null, kind: "primitive", nodeFace: "element" },
                fallback: { used: false, sourceId: null, sourceKind: null, by: null, reason: null, attempted: [] },
                method: "strokes",
                recipe: recipe.id,
                drawing: null,
                strokes: part.strokes,
                status: "ok",
                diagnostic: null
              });
            });
            var okItems = items.slice(mark);
            var okFaces = okItems.map(function (it) { return it.resolvedSource.nodeFace; });
            var okSources = [];
            okItems.forEach(function (it) { uniquePush(okSources, it.resolvedSource.id); });
            entry.resolvedSource = {
              id: okSources.length === 1 ? okSources[0] : null,
              kind: okSources.length === 1 && design.sources[okSources[0]] ? design.sources[okSources[0]].kind : null,
              nodeFace: nodeFaceForParts(okFaces)
            };
            entry.status = "ok";
            return;
          }
        } else {
          var childFailed = childTraces.some(function (t) { return t.status === "error"; });
          if (childFailed) {
            var onFailure = leveled ? "direct" : design.fallback.onComposeFailure;
            if (onFailure === "error") {
              entry.status = "error";
              entry.diagnostic = "COMPOSE_SOURCE_MISSING";
              uniquePush(entry.diagnostics, "COMPOSE_SOURCE_MISSING");
              entry.resolvedSource = { id: null, kind: null, nodeFace: nodeFaceForParts(childItems.map(function (it) { return it.resolvedSource.nodeFace; })) };
              return;
            }
            /* 지정 조립 실패 시 미완성 조각을 버리고 한 번에 대체한다(resolution.md §4) */
            items.length = mark;
            entry.status = "degraded";
            entry.diagnostic = leveled ? "COMPOSITION_UNSUPPORTED" : "COMPOSE_SOURCE_MISSING";
            uniquePush(entry.diagnostics, entry.diagnostic);
            entry.recipe = null;
            if (onFailure === "direct") {
              var directFallback = evaluateDirectSource(design, sourceId, req, env);
              if (directFallback.ok) {
                entry.result = "direct";
                entry.resolvedSource = { id: sourceId, kind: reqSourceObj.kind, nodeFace: directFallback.nodeFace };
                entry.fallback.used = true;
                entry.fallback.sourceId = sourceId;
                entry.fallback.sourceKind = reqSourceObj.kind;
                entry.fallback.by = leveled ? "composition" : "fallback.onComposeFailure";
                entry.fallback.reason = entry.diagnostic;
                items.push(makeItem(entry, directFallback.drawing));
                return;
              }
            }
            entry.result = leveled ? "strokes" : "primitive";
            entry.resolvedSource = { id: null, kind: "primitive", nodeFace: "element" };
            entry.fallback.used = true;
            entry.fallback.sourceId = "primitive";
            entry.fallback.sourceKind = "primitive";
            entry.fallback.by = leveled ? "composition" : "fallback.onComposeFailure";
            entry.fallback.reason = entry.diagnostic;
            entry.recoveryScope = "jamo";
            items.push(makeItem(entry, null));
            return;
          }
          restParts.forEach(function (part) {
            items.push({
              originalJamo: req.rootJamo,
              jamo: req.jamo,
              role: req.rootRole,
              slot: req.slot || null,
              partPath: req.path.concat(part.id),
              path: req.path.concat(part.id),
              source: null,
              requestedSource: Object.assign({}, entry.requestedSource),
              resolvedSource: { id: null, kind: "primitive", nodeFace: "element" },
              fallback: { used: false, sourceId: null, sourceKind: null, by: null, reason: null, attempted: [] },
              method: "strokes",
              recipe: recipe.id,
              drawing: null,
              strokes: part.strokes,
              status: "ok",
              diagnostic: null
            });
          });
          var composedItems = items.slice(mark);
          var partFaces = composedItems.map(function (it) { return it.resolvedSource.nodeFace; });
          var partSources = [];
          composedItems.forEach(function (it) { uniquePush(partSources, it.resolvedSource.id); });
          entry.resolvedSource = {
            id: partSources.length === 1 ? partSources[0] : null,
            kind: partSources.length === 1 && design.sources[partSources[0]] ? design.sources[partSources[0]].kind : null,
            nodeFace: nodeFaceForParts(partFaces)
          };
          if (childTraces.some(function (t) { return t.status === "degraded"; })) {
            entry.status = "degraded";
          } else if (childTraces.some(function (t) { return t.status === "pending"; })) {
            entry.status = "pending";
          }
          return;
        }
      }

      /* 4. auto: 조합 불가 시 승인된 대체 → 원소 획 */
      if (reqSourceObj && reqSourceObj.kind === "primitive") {
        entry.result = "strokes";
        entry.status = "ok";
        entry.resolvedSource = { id: sourceId, kind: "primitive", nodeFace: "element" };
        items.push(makeItem(entry, null));
        return;
      }
      if (req.autoProbe) {
        entry.status = (primaryRes && primaryRes.pending) ? "pending" : "error";
        entry.diagnostic = (primaryRes && primaryRes.diagnostic) || "SOURCE_MISSING";
        uniquePush(entry.diagnostics, entry.diagnostic);
        entry.result = "none";
        return;
      }
      if (tryFallbackChain(primaryRes)) { return; }
      if (primaryRes && primaryRes.pending) {
        failWithMissing(primaryRes);
        return;
      }
      if (design.isMixed) {
        failWithMissing(primaryRes);
        return;
      }
      /* 구판 auto(원소 획 폴백) 보존 */
      entry.result = "strokes";
      entry.status = (primaryRes && primaryRes.pending) ? "pending" : "ok";
      entry.resolvedSource = { id: sourceId, kind: reqSourceObj ? reqSourceObj.kind : null, nodeFace: "element" };
      items.push(makeItem(entry, null));
    }

    function normalizeCallerBinding(binding) {
      if (!isRecord(binding)) { return null; }
      if (binding.bundle !== undefined) { return binding; }
      var hasBundle = binding.method !== undefined || binding.recipe !== undefined || binding.bindings !== undefined;
      var normalizedBindings = null;
      if (isRecord(binding.bindings)) {
        normalizedBindings = {};
        Object.keys(binding.bindings).forEach(function (part) {
          normalizedBindings[part] = normalizeCallerBinding(binding.bindings[part]);
        });
      }
      return {
        source: typeof binding.source === "string" ? binding.source : null,
        bundle: hasBundle ? {
          method: binding.method === undefined ? "auto" : binding.method,
          recipe: typeof binding.recipe === "string" ? binding.recipe : null,
          bindings: normalizedBindings
        } : null,
        fallbackSources: Array.isArray(binding.fallbackSources) ? binding.fallbackSources.slice() : null
      };
    }

    function planJamo(jamo, designInput, options) {
      return planOneJamo(jamo, designInput, options, null);
    }

    function planOneJamo(jamo, designInput, options, index) {
      var opts = isRecord(options) ? options : {};
      var text = String(jamo === undefined || jamo === null ? "" : jamo).trim();
      if (!isModernJamo(text) && text !== DOT_JAMO) {
        throw new TypeError("font-kku: planJamo needs a modern compatibility jamo (got " + JSON.stringify(jamo) + ")");
      }
      var design = normalizeDesign(designInput, opts);
      var recipeIndex = index || buildRecipeIndex(opts);
      var vowel = isVowel(text);
      var role = opts.role || (vowel ? "medial" : "initial");
      var layout = opts.layout ? (DESIGN_LAYOUTS[opts.layout] || String(opts.layout)) : "";
      var context = opts.context !== undefined ? String(opts.context) : (vowel ? "" : role === "final" ? "jong" : role === "initial" && layout === "bottom" ? "bar" : "cho");
      var env = {
        recipeIndex: recipeIndex,
        pieces: OBSERVATION && opts[OBSERVATION] && opts[OBSERVATION].depth.pieces,
        sets: opts.sets || null,
        pendingSets: opts.pendingSets || null,
        fontStatus: opts.fontStatus || null,
        generators: opts.generators || null,
        sheets: opts.sheets || null,
        seedValue: typeof opts.seedValue === "number" ? opts.seedValue : null,
        candidate: opts.candidate || null
      };
      var items = [];
      var trace = [];
      resolveJamoRequest({
        jamo: text,
        rootJamo: opts.originalJamo || text,
        rootRole: role,
        slot: opts.slot || null,
        context: context,
        layout: layout,
        hasFinal: opts.hasFinal === true,
        path: Array.isArray(opts.path) ? opts.path.slice() : [],
        binding: normalizeCallerBinding(opts.binding),
        inherited: opts.inherited || null,
        level: 0,
        ancestors: [],
        autoProbe: false
      }, design, env, items, trace);

      var rootTrace = trace[0];
      var nodeFace = nodeFaceForParts(items.map(function (item) { return item.resolvedSource.nodeFace; })) ||
        (rootTrace ? rootTrace.resolvedSource.nodeFace : null);
      return {
        jamo: text,
        originalJamo: opts.originalJamo || text,
        role: role,
        hostFace: design.face,
        nodeFace: nodeFace,
        status: rootTrace ? rootTrace.status : "error",
        diagnostic: rootTrace ? rootTrace.diagnostic : null,
        diagnostics: rootTrace ? rootTrace.diagnostics.slice() : [],
        recoveryScope: rootTrace ? rootTrace.recoveryScope : null,
        provenance: rootTrace,
        items: items,
        trace: trace
      };
    }

    /* ── 음절 분해·짜임 및 자모 단위 vs 분리 불가 머리 음절 복구(planSyllable) ── */
    function decomposeSyllable(ch) {
      if (isHangulSyllable(ch)) {
        var code = ch.charCodeAt(0) - 0xAC00;
        var cho = CHO[Math.floor(code / 588)];
        var jung = JUNG[Math.floor((code % 588) / 28)];
        var jongIdx = code % 28;
        var jong = jongIdx ? JONG[jongIdx - 1] : null;
        var jungLayout = VERTICAL_VOWELS.indexOf(jung) >= 0 ? "right" :
          HORIZONTAL_VOWELS.indexOf(jung) >= 0 ? "bottom" : "split-right";
        var jongLayout = !jong ? "none" : own(SPLIT_JONG, jong) ? "double" : "single";
        return {
          kind: "hangul",
          syllable: ch,
          initial: cho,
          medial: jung,
          final: jong,
          topology: {
            jungLayout: jungLayout,
            jongLayout: jongLayout,
            hasFinal: Boolean(jong),
            placementKey: jungLayout + ":" + jongLayout
          }
        };
      }
      if (isModernJamo(ch)) {
        return {
          kind: "jamo",
          syllable: ch,
          jamo: ch,
          topology: { jungLayout: "", jongLayout: "none", hasFinal: false, placementKey: "standalone" }
        };
      }
      return { kind: "other", syllable: ch, topology: null };
    }

    function effectiveDepth(design, options) {
      var opts = isRecord(options) ? options : {};
      var profiles = isRecord(opts.layoutProfiles) ? opts.layoutProfiles : DEFAULT_LAYOUT_PROFILES;
      var profile = design.layout && own(profiles, design.layout.profile) ? profiles[design.layout.profile] : DEFAULT_LAYOUT_PROFILES["sebul-cases-v1"];
      var base = profile && profile.depth ? profile.depth : { vowel: "split", coda: "whole" };
      var comp = design.composition;
      var preset = comp && comp.preset && COMPOSITION_PRESETS[comp.preset] ? COMPOSITION_PRESETS[comp.preset] : null;
      return {
        vowel: opts.vowelDepth || (comp && comp.vowel) || (preset && preset.vowel) || base.vowel,
        coda: opts.codaDepth || (comp && comp.coda) || (preset && preset.coda) || base.coda
      };
    }

    function parentSplitContext(design, wholeJamo, role, layout, hasFinal, partIndex, recipeIndex, observed) {
      var wholeReq = { jamo: wholeJamo, rootJamo: wholeJamo, rootRole: role, layout: layout, hasFinal: hasFinal, binding: null, inherited: null };
      var bundle = RULE_RESOLUTION.bundle(design, wholeReq).value;
      var recipeId = bundle.recipe || recipeIndex.defaults[wholeJamo];
      var recipe = recipeId && own(recipeIndex.byId, recipeId) ? recipeIndex.byId[recipeId] : null;
      var part = recipe && recipe.parts && recipe.parts[partIndex] ? recipe.parts[partIndex] : null;
      var sourceChoice = RULE_RESOLUTION.source(design, wholeReq);
      var inherited = (observed || sourceChoice.kind === "rule" || sourceChoice.kind === "binding") ? sourceChoice.value : null;
      return {
        partId: part ? part.id : (partIndex === 0 ? "first" : "second"),
        binding: (bundle.bindings && part) ? (bundle.bindings[part.id] || null) : null,
        inherited: inherited
      };
    }

    function planSyllable(inputChar, designInput, options) {
      var opts = isRecord(options) ? options : {};
      var design = normalizeDesign(designInput, opts);
      return planOneSyllable(inputChar, design, opts, buildRecipeIndex(opts));
    }

    function planOneSyllable(inputChar, design, opts, recipeIndex) {
      var parsed = decomposeSyllable(inputChar);
      var depth = effectiveDepth(design, opts);
      var observed = OBSERVATION && opts[OBSERVATION];

      if (parsed.kind === "other") {
        return {
          syllable: inputChar, kind: "other", topology: null, depth: depth,
          hostFace: design.face, status: "ok", recoveryScope: null,
          preservedSlots: [], recoveredSlots: [], diagnostics: [], slots: [], items: [], trace: []
        };
      }
      if (parsed.kind === "jamo") {
        var soloContext = isVowel(parsed.jamo) ? "" : "ㄸㅃㅉ".indexOf(parsed.jamo) >= 0 ? "bar" : "jong";
        var solo = planOneJamo(parsed.jamo, design, Object.assign({}, opts, {
          role: "standalone", slot: "standalone", context: observed ? soloContext : "solo", layout: "", hasFinal: false
        }), recipeIndex);
        return {
          syllable: inputChar, kind: "jamo", topology: parsed.topology, depth: depth,
          hostFace: design.face, status: solo.status, recoveryScope: solo.recoveryScope,
          preservedSlots: solo.status === "ok" ? ["standalone"] : [],
          recoveredSlots: solo.status === "error" ? ["standalone"] : [],
          diagnostics: solo.diagnostics.slice(),
          slots: [{ slot: "standalone", jamo: parsed.jamo, originalJamo: parsed.jamo, role: "standalone", nodeFace: solo.nodeFace, status: solo.status, diagnostic: solo.diagnostic, diagnostics: solo.diagnostics, recoveryScope: solo.recoveryScope, provenance: solo.provenance, items: solo.items, trace: solo.trace }],
          items: solo.items,
          trace: solo.trace
        };
      }

      var topo = parsed.topology;
      var layout = topo.jungLayout;
      var hasFinal = topo.hasFinal;
      var choContext = (observed && observed.initialContext) || (layout === "right" ? "cho" : "bar");
      var slotDefs = [];

      var splitVowel = own(SPLIT_JUNG, parsed.medial) ? SPLIT_JUNG[parsed.medial] : null;
      var splitCoda = parsed.final && own(SPLIT_JONG, parsed.final) ? SPLIT_JONG[parsed.final] : null;

      if (depth.vowel === "syllable" && ((!observed && layout === "bottom") || layout === "split-right")) {
        /* 머리 음절(예: '과'/'화'의 '호', '고'의 '고'): 초성 + 앞 모음을 한 머리 노드로 묶음 */
        var headVowel = splitVowel ? splitVowel[0] : parsed.medial;
        var headVowelSplit = splitVowel ? parentSplitContext(design, parsed.medial, "medial", layout, hasFinal, 0, recipeIndex, observed) : null;
        slotDefs.push({
          slot: "head",
          indivisible: opts.indivisibleHead !== false,
          headParts: [
            { jamo: parsed.initial, originalJamo: parsed.initial, role: "initial", context: "bar", path: [], binding: null, inherited: null },
            {
              jamo: headVowel,
              originalJamo: parsed.medial,
              role: "medial",
              context: "",
              path: headVowelSplit ? [headVowelSplit.partId] : [],
              binding: headVowelSplit ? headVowelSplit.binding : null,
              inherited: headVowelSplit ? headVowelSplit.inherited : null
            }
          ]
        });
        if (splitVowel) {
          var tailCtx = parentSplitContext(design, parsed.medial, "medial", layout, hasFinal, 1, recipeIndex, observed);
          slotDefs.push({
            slot: "jung-tail",
            jamo: splitVowel[1],
            originalJamo: parsed.medial,
            role: "medial",
            context: "",
            path: [tailCtx.partId],
            binding: tailCtx.binding,
            inherited: tailCtx.inherited
          });
        }
      } else {
        slotDefs.push({
          slot: "choseong", jamo: parsed.initial, originalJamo: parsed.initial,
          role: "initial", context: choContext, path: [], binding: null, inherited: null
        });
        if (splitVowel && depth.vowel === "split") {
          var baseCtx = parentSplitContext(design, parsed.medial, "medial", layout, hasFinal, 0, recipeIndex, observed);
          var rightCtx = parentSplitContext(design, parsed.medial, "medial", layout, hasFinal, 1, recipeIndex, observed);
          slotDefs.push({
            slot: "jung-base", jamo: splitVowel[0], originalJamo: parsed.medial,
            role: "medial", context: "", path: [baseCtx.partId], binding: baseCtx.binding, inherited: baseCtx.inherited
          });
          slotDefs.push({
            slot: "jung-tail", jamo: splitVowel[1], originalJamo: parsed.medial,
            role: "medial", context: "", path: [rightCtx.partId], binding: rightCtx.binding, inherited: rightCtx.inherited
          });
        } else {
          slotDefs.push({
            slot: "jung-main", jamo: parsed.medial, originalJamo: parsed.medial,
            role: "medial", context: "", path: [], binding: null, inherited: null
          });
        }
      }

      if (parsed.final) {
        if (splitCoda && depth.coda === "split") {
          var leftCoda = parentSplitContext(design, parsed.final, "final", layout, hasFinal, 0, recipeIndex, observed);
          var rightCoda = parentSplitContext(design, parsed.final, "final", layout, hasFinal, 1, recipeIndex, observed);
          slotDefs.push({
            slot: "jong-left", jamo: splitCoda[0], originalJamo: parsed.final,
            role: "final", context: "jong", path: [leftCoda.partId], binding: leftCoda.binding, inherited: leftCoda.inherited
          });
          slotDefs.push({
            slot: "jong-right", jamo: splitCoda[1], originalJamo: parsed.final,
            role: "final", context: "jong", path: [rightCoda.partId], binding: rightCoda.binding, inherited: rightCoda.inherited
          });
        } else {
          slotDefs.push({
            slot: "jong-main", jamo: parsed.final, originalJamo: parsed.final,
            role: "final", context: "jong", path: [], binding: null, inherited: null
          });
        }
      }

      var slots = [];
      var allItems = [];
      var allTrace = [];
      var allDiagnostics = [];
      var preservedSlots = [];
      var recoveredSlots = [];
      var syllableRecoveryScope = null;

      slotDefs.forEach(function (def) {
        if (def.slot === "head") {
          var headResults = def.headParts.map(function (part) {
            return planOneJamo(part.jamo, design, Object.assign({}, opts, {
              role: part.role, slot: "head", context: part.context, layout: layout, hasFinal: hasFinal,
              originalJamo: part.originalJamo, path: part.path, binding: part.binding, inherited: part.inherited
            }), recipeIndex);
          });
          var headFaces = headResults.map(function (r) { return r.nodeFace; });
          var headSources = headResults.map(function (r) { return r.provenance.resolvedSource.id; });
          var reqSourceIds = headResults.map(function (r) { return r.provenance.requestedSource.id; });
          var reqKinds = headResults.map(function (r) { return r.provenance.requestedSource.kind; });
          var requestedConflict = def.indivisible && (reqSourceIds[0] !== reqSourceIds[1] || reqKinds[0] !== reqKinds[1]);
          var headMissing = def.indivisible && headResults.some(function (r) { return r.status === "error"; });
          var resolvedConflict = def.indivisible && !headMissing && (headFaces[0] !== headFaces[1] || headSources[0] !== headSources[1]);
          /* 실제 머리의 두 획 묶음은 서로 다른 그림도 쓴다. 혼합에서 한쪽만 서체일 때
           * buildElementNodes가 머리 전체를 원소로 바꾼다. */
          if (observed) {
            var fonts = headResults.map(function (result) {
              return result.items.some(function (item) { return item.resolvedSource.kind === "font"; });
            });
            requestedConflict = design.isMixed && fonts[0] !== fonts[1];
            headMissing = false;
            resolvedConflict = false;
          }

          if (requestedConflict || headMissing || resolvedConflict) {
            var headDiag = requestedConflict ? "HEAD_SOURCE_CONFLICT" : (headMissing ? "SOURCE_MISSING" : "HEAD_SOURCE_CONFLICT");
            var headDiags = [];
            if (headMissing && !requestedConflict) {
              headResults.forEach(function (r) {
                r.diagnostics.forEach(function (d) {
                  if (d !== "SOURCE_MISSING") { uniquePush(headDiags, d); uniquePush(allDiagnostics, d); }
                });
              });
            }
            uniquePush(headDiags, headDiag);
            uniquePush(allDiagnostics, headDiag);
            recoveredSlots.push("head");
            syllableRecoveryScope = "head-syllable";
            var headSuggestion = headDiag === "HEAD_SOURCE_CONFLICT" ? "split-jamo" : null;
            var headFallbackProv = {
              originalJamo: parsed.initial + "+" + headResults[1].originalJamo,
              jamo: parsed.syllable,
              role: "head",
              slot: "head",
              partPath: [],
              requestedSource: {
                initial: headResults[0].provenance.requestedSource,
                medial: headResults[1].provenance.requestedSource
              },
              resolvedSource: design.fallback.allowPrimitive ? { id: null, kind: "primitive", nodeFace: "element" } : { id: null, kind: null, nodeFace: null },
              fallback: {
                used: design.fallback.allowPrimitive,
                sourceId: design.fallback.allowPrimitive ? "primitive" : null,
                sourceKind: design.fallback.allowPrimitive ? "primitive" : null,
                by: design.fallback.allowPrimitive ? "fallback.allowPrimitive" : null,
                reason: headDiag,
                attempted: [headResults[0].provenance.requestedSource.id, headResults[1].provenance.requestedSource.id].filter(Boolean)
              },
              status: "error",
              diagnostic: headDiag,
              diagnostics: headDiags.slice(),
              recoveryScope: "head-syllable",
              indivisible: true,
              suggestion: headSuggestion,
              compositionPreserved: true,
              parts: headResults.map(function (r) { return r.provenance; })
            };
            slots.push({
              slot: "head",
              jamo: parsed.initial + "+" + headResults[1].jamo,
              originalJamo: parsed.initial + "+" + headResults[1].originalJamo,
              role: "head",
              nodeFace: headFallbackProv.resolvedSource.nodeFace,
              status: "error",
              diagnostic: headDiag,
              diagnostics: headDiags.slice(),
              recoveryScope: "head-syllable",
              indivisible: true,
              suggestion: headSuggestion,
              compositionPreserved: true,
              provenance: headFallbackProv,
              items: [],
              trace: headResults[0].trace.concat(headResults[1].trace)
            });
            allTrace = allTrace.concat(headResults[0].trace, headResults[1].trace);
            return;
          }
          var mergedItems = headResults[0].items.concat(headResults[1].items);
          var mergedTrace = headResults[0].trace.concat(headResults[1].trace);
          var mergedStatus = observed && headResults.some(function (r) { return r.status === "error"; }) ? "error" :
            headResults.some(function (r) { return r.status === "degraded"; }) ? "degraded" :
            headResults.some(function (r) { return r.status === "pending"; }) ? "pending" : "ok";
          var mergedDiags = [];
          headResults.forEach(function (r) { r.diagnostics.forEach(function (d) { uniquePush(mergedDiags, d); uniquePush(allDiagnostics, d); }); });
          if (mergedStatus === "ok") { preservedSlots.push("head"); }
          slots.push({
            slot: "head",
            jamo: parsed.initial + "+" + headResults[1].jamo,
            originalJamo: parsed.initial + "+" + headResults[1].originalJamo,
            role: "head",
            nodeFace: nodeFaceForParts(headFaces),
            status: mergedStatus,
            diagnostic: mergedDiags[0] || null,
            diagnostics: mergedDiags,
            recoveryScope: null,
            provenance: {
              role: "head",
              slot: "head",
              parts: headResults.map(function (r) { return r.provenance; })
            },
            items: mergedItems,
            trace: mergedTrace
          });
          allItems = allItems.concat(mergedItems);
          allTrace = allTrace.concat(mergedTrace);
          return;
        }

        var res = planOneJamo(def.jamo, design, Object.assign({}, opts, {
          role: def.role, slot: def.slot, context: def.context, layout: layout, hasFinal: hasFinal,
          originalJamo: def.originalJamo, path: def.path, binding: def.binding, inherited: def.inherited
        }), recipeIndex);
        res.diagnostics.forEach(function (d) { uniquePush(allDiagnostics, d); });
        if (res.status === "error") {
          recoveredSlots.push(def.slot);
          if (!syllableRecoveryScope) { syllableRecoveryScope = res.recoveryScope || "jamo"; }
        } else {
          preservedSlots.push(def.slot);
        }
        slots.push({
          slot: def.slot,
          jamo: def.jamo,
          originalJamo: def.originalJamo,
          role: def.role,
          partPath: def.path.slice(),
          nodeFace: res.nodeFace,
          status: res.status,
          diagnostic: res.diagnostic,
          diagnostics: res.diagnostics.slice(),
          recoveryScope: res.recoveryScope,
          provenance: res.provenance,
          items: res.items,
          trace: res.trace
        });
        allItems = allItems.concat(res.items);
        allTrace = allTrace.concat(res.trace);
      });

      var syllableStatus = slots.some(function (s) { return s.status === "error"; }) ? "error" :
        slots.some(function (s) { return s.status === "degraded"; }) ? "degraded" :
        slots.some(function (s) { return s.status === "pending"; }) ? "pending" : "ok";

      return {
        syllable: parsed.syllable,
        kind: "hangul",
        topology: topo,
        depth: depth,
        hostFace: design.face,
        status: syllableStatus,
        recoveryScope: syllableRecoveryScope,
        preservedSlots: preservedSlots,
        recoveredSlots: recoveredSlots,
        diagnostics: allDiagnostics,
        slots: slots,
        items: allItems,
        trace: allTrace
      };
    }

    function planText(text, designInput, options) {
      var opts = isRecord(options) ? options : {};
      var design = normalizeDesign(designInput, opts);
      var chars = Array.from(String(text === undefined || text === null ? "" : text));
      /* 조립식 목록은 이 호출에서만 공유한다. 다음 입력에서는 편집한 목록을 다시 읽는다. */
      var recipeIndex = chars.length && buildRecipeIndex(opts);
      var glyphs = chars.map(function (ch) { return planOneSyllable(ch, design, opts, recipeIndex); });
      var diagnostics = [];
      var usedSources = [];
      glyphs.forEach(function (g) {
        g.diagnostics.forEach(function (d) { uniquePush(diagnostics, d); });
        g.trace.forEach(function (t) {
          if (t.resolvedSource && t.resolvedSource.id) { uniquePush(usedSources, t.resolvedSource.id); }
          if (t.requestedSource && t.requestedSource.id) { uniquePush(usedSources, t.requestedSource.id); }
        });
      });
      var status = glyphs.some(function (g) { return g.status === "error"; }) ? "error" :
        glyphs.some(function (g) { return g.status === "degraded"; }) ? "degraded" :
        glyphs.some(function (g) { return g.status === "pending"; }) ? "pending" : "ok";
      return {
        text: String(text === undefined || text === null ? "" : text),
        hostFace: design.face,
        status: status,
        diagnostics: diagnostics,
        usedSources: usedSources,
        glyphs: glyphs
      };
    }

    /* ── 숨은 의존성·내보내기 가능 여부 분석('바다'→'밤' 등) ──────────────── */
    function analyzeDependencies(designInput, text, options) {
      var opts = isRecord(options) ? options : {};
      var design = normalizeDesign(designInput, opts);
      return planWithDependencies(design, text, opts).dependencies;
    }

    /* 작업실은 방금 검증한 디자인으로 계획을 한 번 만들고 같은 결과에서 의존성을 구한다. */
    planWithDependencies = function (design, text, options) {
      var opts = isRecord(options) ? options : {};
      var planned = planText(text || "", design, opts);
      return { plan: planned, dependencies: dependenciesFor(design, planned, opts) };
    };

    function dependenciesFor(design, planned, opts) {
      var visible = Object.create(null);
      planned.usedSources.forEach(function (id) { visible[id] = true; });

      var refs = Object.create(null);
      function recordRef(sourceId, location, role, viaFallback) {
        if (!sourceId || !own(design.sources, sourceId)) { return; }
        if (!refs[sourceId]) {
          refs[sourceId] = { locations: [], roles: [], active: false, fallbackOnly: true };
        }
        uniquePush(refs[sourceId].locations, location);
        if (role) { uniquePush(refs[sourceId].roles, role); }
        if (!viaFallback) {
          refs[sourceId].active = true;
          refs[sourceId].fallbackOnly = false;
        }
      }

      visitSourceReferences(design, recordRef);

      function describeSource(id) {
        var src = design.sources[id];
        var info = refs[id] || { locations: [], roles: [], active: false, fallbackOnly: false };
        var dep = { kind: src.kind, nodeFace: nodeFaceForSource(src) };
        if (src.kind === "font") { dep.family = src.family; if (src.glyphs) { dep.hasGlyphMapping = true; } }
        if (src.kind === "svg") { dep.assetSet = src.set; }
        if (src.kind === "generator") { dep.generatorId = src.generatorId; dep.revision = src.revision; }
        if (src.kind === "sprite") { dep.sheet = src.sheet; dep.sheetType = src.sheetType; if (src.revision) { dep.revision = src.revision; } }
        var exportBlocker = null;
        if (src.kind === "generator") { exportBlocker = "EXPORT_DYNAMIC_UNSUPPORTED"; }
        else if (src.kind === "font") { exportBlocker = "EXPORT_UNSUPPORTED_FACE"; }
        else if (src.kind === "sprite") { exportBlocker = "EXPORT_MIXED_UNSUPPORTED"; }
        else if (design.isMixed) { exportBlocker = "EXPORT_MIXED_UNSUPPORTED"; }
        return {
          sourceId: id,
          kind: src.kind,
          nodeFace: dep.nodeFace,
          dependency: dep,
          declaredAt: info.locations.slice(),
          roles: info.roles.slice(),
          active: info.active,
          fallbackOnly: info.fallbackOnly,
          visibleInText: Boolean(visible[id]),
          exportBlocking: Boolean(exportBlocker),
          exportBlockCode: exportBlocker
        };
      }

      var allIds = Object.keys(design.sources);
      var visibleSources = [];
      var hiddenSources = [];
      var unreferencedSources = [];
      var unknownSets = [];
      var unattachedGenerators = [];
      var unconfirmedSprites = [];

      allIds.forEach(function (id) {
        var entry = describeSource(id);
        var src = design.sources[id];
        if (!refs[id]) {
          unreferencedSources.push(entry);
        } else if (entry.visibleInText) {
          visibleSources.push(entry);
        } else {
          hiddenSources.push(entry);
        }
        if (src.kind === "svg" && opts.sets && !own(opts.sets, src.set)) {
          unknownSets.push({ sourceId: id, assetSet: src.set, hidden: !entry.visibleInText });
        }
        if (src.kind === "generator" && (!opts.generators || !own(opts.generators, src.generatorId) || opts.generators[src.generatorId].revision !== src.revision)) {
          unattachedGenerators.push({
            sourceId: id, generatorId: src.generatorId, expectedRevision: src.revision,
            reason: (!opts.generators || !own(opts.generators, src.generatorId)) ? "DYNAMIC_GENERATOR_UNATTACHED" : "DYNAMIC_VERSION_MISMATCH",
            hidden: !entry.visibleInText
          });
        }
        if (src.kind === "sprite") {
          var unconfirmed = Object.keys(src.slices).filter(function (k) { return src.slices[k].boundsConfirmed !== true; });
          if (unconfirmed.length) {
            unconfirmedSprites.push({ sourceId: id, sheet: src.sheet, slices: unconfirmed, hidden: !entry.visibleInText });
          }
        }
      });

      var reachable = visibleSources.concat(hiddenSources);
      var exportBlockers = [];
      if (design.isMixed) {
        var hasGen = reachable.some(function (s) { return s.kind === "generator"; });
        exportBlockers.push({
          code: hasGen ? "EXPORT_DYNAMIC_UNSUPPORTED" : "EXPORT_MIXED_UNSUPPORTED",
          reason: hasGen ? "dynamic generator sources cannot be exported to a static font file" : "mixed-source designs are withheld from TTF/WOFF export in PLAN-SOURCE-001 first release"
        });
      } else {
        reachable.forEach(function (s) {
          if (s.exportBlocking) {
            exportBlockers.push({ code: s.exportBlockCode, sourceId: s.sourceId, kind: s.kind, hidden: !s.visibleInText });
          }
        });
      }

      return {
        text: planned.text,
        mode: design.mode,
        version: design.version,
        visibleSources: visibleSources,
        hiddenSources: hiddenSources,
        unreferencedSources: unreferencedSources,
        unknownSets: unknownSets,
        unattachedGenerators: unattachedGenerators,
        unconfirmedSprites: unconfirmedSprites,
        exportEligibility: {
          ok: exportBlockers.length === 0,
          code: exportBlockers.length ? exportBlockers[0].code : null,
          blockers: exportBlockers,
          hasHiddenBlockers: hiddenSources.some(function (s) { return s.exportBlocking; })
        }
      };
    }

    return {
      LEGACY_VERSIONS: LEGACY_VERSIONS,
      MIXED_VERSION: MIXED_VERSION,
      LEGACY_MODES: LEGACY_MODES,
      MIXED_MODE: MIXED_MODE,
      LEGACY_SOURCE_KINDS: LEGACY_SOURCE_KINDS,
      SOURCE_KINDS: SOURCE_KINDS,
      SURFACE_CONTRACT: SURFACE_CONTRACT,
      nodeFaceForSource: nodeFaceForSource,
      nodeFaceForParts: nodeFaceForParts,
      detectRecipeCycles: detectRecipeCycles,
      validateDesign: validateDesign,
      normalizeDesign: normalizeDesign,
      planJamo: planJamo,
      planSyllable: planSyllable,
      planText: planText,
      analyzeDependencies: analyzeDependencies
    };
  })();

  var EXPORTED = Object.assign({}, RULE_RESOLUTION, MIXED_ENGINE);
  if (typeof Symbol === "function" && Symbol.for) {
    Object.defineProperty(EXPORTED, Symbol.for("font-kku.studio-plan.v1"), { value: planWithDependencies });
  }

  if (typeof module !== "undefined" && module.exports) {
    module.exports = EXPORTED;
    if (typeof require === "function" && "FontKkuRuleResolution" in global) { return; }
  }
  global.FontKkuRuleResolution = EXPORTED;
})(typeof window !== "undefined" ? window : globalThis);
