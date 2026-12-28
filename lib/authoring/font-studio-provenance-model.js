/* font-studio-provenance-model.js — 출처 다섯 질문 순수 모델 (설계 v1.2 §13.5, PLAN-HANGUL-001 F2)
 *
 * 고른 자모 노드 하나의 조립 기록(FontKku.traceOf의 requests)과 디자인 JSON으로 살펴보기의 다섯 질문에 답한다.
 * - Q1 kind: 직접 그린 것인가, 조합한 것인가, 대체된 것인가(원본·조합·획·원소 대체·대체 경로·실패·받는 중)
 * - Q2 origin: 어느 원소·SVG 세트·글꼴에서 왔나, 출처가 확인됐나(글꼴은 증명할 수 없어 unverified, 대체 글꼴 의심)
 * - Q3 rule: 어느 규칙이 이겼고 왜 다른 것을 무시했나(binding > 규칙(구체적인 것) > 물려받음 > 역할 기본 > 디자인 기본)
 * - Q4 follow: 상위 원본(ㅋ의 ㄱ)을 따라가나, 독립 원본인가(떼어 낸 SVG는 독립 — 예전 조립식만 적는다)
 * - Q5 capability: 그 조각에서 획 편집·필기 애니메이션·독립 벡터가 되나(원소 획 예, SVG 조각 부분, 글꼴 낱자 아니오)
 * Q3의 규칙 선택은 font-kku-rule-resolution.js를 쓴다. 같은 본문을 런타임에 생성해 그리는 판단과 설명을 맞춘다.
 * 기록의 rules(이긴 규칙 id·"binding")와 같은지 tests/studio_f/provenance_model.test.js가 planJamo로, 스모크가 미리보기의 모든
 * 노드로 대 본다 — 해석기를 바꾸고 여기를 두면 깨진다. DOM 없이 돈다. 브라우저(window.FontStudioProvenanceModel)와 Node 공용.
 */
(function (global) {
  "use strict";

  var Util = typeof module !== "undefined" && module.exports && typeof require === "function" ? require("./font-studio-util.js") : global.FontStudioUtil;
  if (!Util) {
    throw new Error("font-studio-provenance-model: load font-studio-util.js first");
  }

  var Resolution = typeof module !== "undefined" && module.exports && typeof require === "function" ? require("./font-kku-rule-resolution.js") : global.FontKkuRuleResolution;
  var Catalog = typeof module !== "undefined" && module.exports && typeof require === "function" ? require("./font-studio-recipe-catalog.js") : global.FontStudioRecipeCatalog;
  var Rules = typeof module !== "undefined" && module.exports && typeof require === "function" ? require("./font-studio-design-rules.js") : global.FontStudioDesignRules;

  /* 작업실이 싣는 내장 칸 계약 그림 세트(font-studio-design-model.js SVG_SETS) */
  var BUILTIN_SETS = ["dunggeun-box", "pilgi-box", "butgeul-box"];
  /* font-kku.js DESIGN_LAYOUTS — 규칙 match.vowelLayout의 별칭 */
  var LAYOUTS = { right: "right", bottom: "bottom", "split-right": "split-right", vertical: "right", horizontal: "bottom", mixed: "split-right" };
  /* font-kku.js DESIGN_NODE_ROLES — 자모 노드 역할(data-fy-role) → 규칙 역할 */
  var NODE_ROLES = { choseong: "initial", head: "initial", "jung-main": "medial", "jung-base": "medial", "jung-tail": "medial",
    "jong-main": "final", "jong-left": "final", "jong-right": "final" };
  /* 완성형 음절의 중성 21·종성 27 → 호환 자모(나뉜 노드의 통짜 자모를 찾을 때 — font-kku.js syllableCompat) */
  var MEDIALS = Util.JUNG;
  var FINALS = Util.JONG;
  var ROLE_LABELS = Util.ROLE_LABELS;
  var LAYOUT_LABELS = { right: "세로 모음", bottom: "가로 모음", "split-right": "섞인 모음" };
  var DIAGNOSTICS = {
    SOURCE_MISSING: "소스에 그 자모 원본이 없음",
    SOURCE_FALLBACK: "승인된 대체 소스의 같은 자모를 씀",
    COMPOSE_SOURCE_MISSING: "조립식의 재료가 없음",
    RECIPE_DEPTH: "조립식이 너무 깊음",
    RECIPE_CYCLE: "조립식이 순환함",
    SET_UNREGISTERED: "그림 세트가 등록되지 않음",
    SET_PENDING: "그림 세트를 불러오는 중",
    FONT_PENDING: "글꼴을 불러오는 중",
    FONT_UNAVAILABLE: "글꼴을 쓸 수 없음",
    GLYPH_CANDIDATE_MISSING: "지정한 문자 후보가 없음",
    GLYPH_MAPPING_MISSING: "자모 문자 매핑이 없음",
    HEAD_SOURCE_CONFLICT: "머리 음절의 초성과 모음 원천이 다름",
    DYNAMIC_GENERATOR_UNATTACHED: "동적 생성기가 연결되지 않음",
    DYNAMIC_VERSION_MISMATCH: "동적 생성기 판이 다름",
    DYNAMIC_CELL_UNHANDLED: "동적 생성기가 그 자모를 다루지 않음",
    DYNAMIC_DRAW_THROWN: "동적 생성기 실행 중 오류",
    DYNAMIC_CELL_INVALID: "동적 생성기 반환값이 올바르지 않음",
    DYNAMIC_REENTRANT: "동적 생성기 재진입 호출 거부",
    SPRITE_CELL_MISSING: "자소판에 그 자모 칸이 없음",
    SPRITE_BOUNDS_UNCONFIRMED: "자소판 칸 경계가 확정되지 않음",
    SPRITE_SHEET_UNAVAILABLE: "자소판 그림을 불러올 수 없음",
    SPRITE_GRID_MISMATCH: "자소판 격자 크기가 다름",
    SPRITE_REVISION_MISMATCH: "자소판 판이 다름"
  };
  /* 맨 위 요청이 둘 이상(머리 음절 노드)이면 문제부터 앞세운다 */
  var KIND_RANK = ["pending", "error", "primitive", "degraded", "none", "composed", "strokes", "direct", "unknown"];
  var ORIGIN_RANK = ["font-fallback-suspected", "font-unverified", "generator", "sprite-borrow", "svg-detached", "svg-authored", "svg-builtin", "svg-set",
    "primitive", "none", "unknown"];
  var LEVELS = { yes: "예", partial: "부분", no: "아니오" };

  function isRecord(value) {
    return Boolean(value) && typeof value === "object" && !Array.isArray(value);
  }

  function unique(list) {
    return list.filter(function (value, index) { return value !== null && value !== undefined && value !== "" && list.indexOf(value) === index; });
  }

  function rank(order, code) {
    var index = order.indexOf(code);
    return index < 0 ? order.length : index;
  }

  function roleLabel(role) {
    return ROLE_LABELS[role] || role || "-";
  }

  // ── Q3: 규칙 고르기(런타임 해석기 그대로) ─────────────────────────────

  /* 규칙의 apply·조각 binding 하나 → { source, bundle(method·recipe·bindings 한 묶음), fallbackSources } (font-kku.js normalizeDesignApply) */
  function normalizeApply(apply) {
    var out = { source: null, bundle: null, fallbackSources: null };
    if (!isRecord(apply)) {
      return out;
    }
    if (typeof apply.source === "string") {
      out.source = apply.source;
    }
    if (Array.isArray(apply.fallbackSources)) {
      out.fallbackSources = apply.fallbackSources.slice();
    }
    if (apply.method !== undefined || apply.recipe !== undefined || apply.bindings !== undefined) {
      var bindings = null;
      if (typeof apply.recipe === "string" && isRecord(apply.bindings)) {
        bindings = {};
        Object.keys(apply.bindings).forEach(function (part) {
          bindings[part] = normalizeApply(apply.bindings[part]);
        });
      }
      out.bundle = { method: apply.method === undefined ? "auto" : apply.method, recipe: typeof apply.recipe === "string" ? apply.recipe : null,
        bindings: bindings };
    }
    return out;
  }

  /* 디자인 JSON의 규칙 → 런타임 정규화본과 같은 { id, jamo, role, layout, hasFinal, source, bundle, fallbackSources, specificity } */
  function normalizeRules(design) {
    var rules = isRecord(design) && Array.isArray(design.rules) ? design.rules : [];
    return rules.filter(isRecord).map(function (rule) {
      var match = isRecord(rule.match) ? rule.match : {};
      var apply = normalizeApply(rule.apply);
      var out = {
        id: String(rule.id),
        jamo: match.jamo,
        role: match.role || null,
        layout: match.vowelLayout === undefined ? null : LAYOUTS[match.vowelLayout] || String(match.vowelLayout),
        hasFinal: match.hasFinal === undefined ? null : match.hasFinal,
        source: apply.source,
        bundle: apply.bundle,
        fallbackSources: apply.fallbackSources
      };
      out.specificity = 1 + (out.role ? 1 : 0) + (out.layout ? 1 : 0) + (out.hasFinal === null ? 0 : 1);
      return out;
    });
  }

  /* 같은 자모 규칙이 이 요청에 맞지 않는 까닭(맞으면 null) — font-kku.js ruleFits */
  function misfit(rule, req) {
    if (rule.role && rule.role !== req.rootRole) {
      return roleLabel(rule.role) + "에만 — 지금 " + roleLabel(req.rootRole);
    }
    if (rule.layout && rule.layout !== req.layout) {
      return (LAYOUT_LABELS[rule.layout] || rule.layout) + " 짜임에만 — 지금 " + (LAYOUT_LABELS[req.layout] || req.layout || "-");
    }
    if (rule.hasFinal !== null && rule.hasFinal !== req.hasFinal) {
      return rule.hasFinal ? "받침 있는 글자에만" : "받침 없는 글자에만";
    }
    return null;
  }

  function request(input) {
    var req = isRecord(input) ? input : {};
    return {
      jamo: req.jamo,
      rootRole: req.rootRole || req.role || "",
      layout: req.layout ? LAYOUTS[req.layout] || String(req.layout) : "",
      hasFinal: req.hasFinal === true,
      binding: isRecord(req.binding) ? req.binding : null,
      inherited: req.inherited || null
    };
  }

  function lose(rule, winner) {
    if (winner.kind === "binding") {
      return { id: rule.id, why: "binding wins", text: "조각 소스에 밀림" };
    }
    if (rule.specificity < winner.rule.specificity) {
      return { id: rule.id, why: "lower specificity than " + winner.rule.id,
        text: "구체성 " + rule.specificity + " < " + winner.rule.specificity + " — 규칙 " + winner.rule.id + "에 밀림" };
    }
    return { id: rule.id, why: "same specificity as " + winner.rule.id + ", listed later",
      text: "구체성 같음 — 앞에 적힌 규칙 " + winner.rule.id + "에 밀림" };
  }

  /* ruleWinners(design, request) — 요청 하나의 필드 묶음(source·bundle·fallbackSources)마다 이긴 쪽과 진 쪽.
   * request: { jamo, rootRole, layout, hasFinal, binding(정규화한 조각 값 | null), inherited(위 요청의 소스 | null) }.
   * rules는 기록(trace.rules)이 적는 차례 — 소스를 고른 규칙·binding, 조립을 고른 규칙·binding(기본에서 왔으면 없음). */
  function ruleWinners(design, input) {
    var req = request(input);
    var rules = normalizeRules(design);
    var roleSources = isRecord(design) && isRecord(design.roleSources) ? design.roleSources : {};
    var defaults = isRecord(design) && isRecord(design.defaults) ? design.defaults : {};
    var fallback = isRecord(design) && isRecord(design.fallback) ? design.fallback : {};
    var normalized = { rules: rules, roleSources: roleSources, defaults: defaults, fallback: fallback };
    var same = rules.filter(function (rule) { return rule.jamo === req.jamo; });
    var fits = same.filter(function (rule) { return Resolution.fits(rule, req); });
    var unmatched = same.filter(function (rule) { return misfit(rule, req); }).map(function (rule) {
      return { id: rule.id, why: misfit(rule, req) };
    });
    var ignored = [];
    var losers = function (field, winner) {
      fits.forEach(function (rule) {
        if (rule[field] !== null && rule[field] !== undefined && rule !== winner.rule) {
          var lost = lose(rule, winner);
          lost.field = field;
          ignored.push(lost);
        }
      });
    };

    /* 소스: 조각 binding > 규칙 > 위 요청에서 물려받음 > 역할 기본 > 디자인 기본 */
    var source = Resolution.source(normalized, req);
    if (source.kind === "binding" || source.kind === "rule") {
      losers("source", source);
    }
    var by = source.kind === "rule" ? "rule " + source.winner : source.kind === "binding" ? "binding" : source.kind === "inherited" ?
      "inherited source" : source.winner;
    var byText = source.kind === "rule" ? "규칙 " + source.winner : source.kind === "binding" ? "조각 binding" :
      source.kind === "inherited" ? "위 요청에서 물려받은 소스" : "역할 기본(" + source.winner + ")";
    var below = ["binding", "rule", "inherited", "role", "defaults"].indexOf(source.kind);
    if (below < 2 && req.inherited) {
      ignored.push({ id: "inherited", field: "source", why: "inherited source overridden by " + by, text: "물려받은 소스 " + req.inherited + " — " + byText + "에 밀림" });
    }
    if (below < 3 && typeof roleSources[req.rootRole] === "string") {
      ignored.push({ id: "roleSources." + req.rootRole, field: "source", why: "role default overridden by " + by,
        text: "역할 기본 " + roleSources[req.rootRole] + " — " + byText + "에 밀림" });
    }
    if (below < 4 && defaults.source) {
      ignored.push({ id: "defaults", field: "source", why: "default overridden by " + by, text: "디자인 기본 " + defaults.source + " — " + byText + "에 밀림" });
    }

    /* 조립(method·recipe·bindings 한 묶음): 조각 binding > 규칙 > 디자인 기본 — 위 요청에서 물려받지 않는다 */
    var bundle = Resolution.bundle(normalized, req);
    if (bundle.kind !== "defaults") {
      losers("bundle", bundle);
    }

    /* 대체 소스(직접일 때만 쓴다): 규칙 > fallback.sourceIds — 조각 binding의 fallbackSources는 런타임이 보지 않는다 */
    var fallbacks = Resolution.fallbacks(normalized, req);
    if (fallbacks.kind === "rule") {
      losers("fallbackSources", fallbacks);
    }

    var traced = [];
    if (source.kind === "binding" || source.kind === "rule") {
      traced.push(source.winner);
    }
    if (bundle.kind !== "defaults") {
      traced.push(bundle.winner);
    }
    var primary = source.kind === "binding" || source.kind === "rule" || bundle.kind === "defaults" ? source : bundle;
    var strip = function (entry) {
      return { kind: entry.kind, winner: entry.winner, value: entry.value };
    };
    return {
      source: strip(source),
      bundle: strip(bundle),
      fallbackSources: strip(fallbacks),
      primary: strip(primary),
      rules: traced,
      ignored: ignored,
      unmatched: unmatched
    };
  }

  // ── 기록 → 요청 되짚기 ───────────────────────────────────────────────

  /* 완성형 음절의 통짜 중성·종성(호환 자모) — 나뉜 노드(jung-base·jung-tail·jong-left·jong-right) 요청의 조립식 주인 */
  function wholeJamo(syllable, role) {
    var text = String(syllable || "");
    var code = text.length === 1 ? text.charCodeAt(0) - 0xAC00 : -1;
    if (code < 0 || code > 11171) {
      return "";
    }
    if (role === "medial") {
      return MEDIALS.charAt(Math.floor(code / 28) % 21);
    }
    var jong = code % 28;
    return role === "final" && jong ? FINALS.charAt(jong - 1) : "";
  }

  function layoutOf(node) {
    var key = String(node.layoutKey || "").split(":");
    return {
      layout: node.layout !== undefined ? node.layout : key[0] || "",
      hasFinal: node.hasFinal !== undefined ? node.hasFinal === true : Boolean(key[1]) && key[1] !== "none"
    };
  }

  function isChild(parent, entry) {
    var path = parent.entry.path || [];
    var mine = entry.path || [];
    return mine.length === path.length + 1 && entry.role === parent.entry.role &&
      path.every(function (step, index) { return step === mine[index]; });
  }

  /* requestsFor(node, entries, design) — 기록 요청마다 런타임이 규칙을 맞춘 요청을 되짚는다. 조각 요청은 위 요청의 조립 묶음에서
   * binding을, 위 요청의 소스를 물려받는다(font-kku.js planRequest child). 맨 위 요청이 조각 경로를 들고 있으면(나뉜 노드) 음절의
   * 통짜 중성·종성 요청에서 binding·소스를 가져온다(designRequests). 머리 음절 노드는 맨 위 요청이 역할마다 하나씩이다.
   * node: { roleAttr, layoutKey, syllable } 또는 { layout, hasFinal }(planJamo). → [{ index, entry, req, winners, parent, children, top }] */
  function requestsFor(node, entries, design) {
    var where = layoutOf(isRecord(node) ? node : {});
    var list = Array.isArray(entries) ? entries : [];
    var stack = [];
    var items = [];
    list.forEach(function (entry, index) {
      while (stack.length && !isChild(stack[stack.length - 1], entry)) {
        stack.pop();
      }
      var parent = stack.length ? stack[stack.length - 1] : null;
      var path = (entry.path || []).slice();
      var req = { jamo: entry.jamo, rootRole: entry.role || (node && NODE_ROLES[node.roleAttr]) || "standalone", layout: where.layout,
        hasFinal: where.hasFinal, path: path, binding: null, inherited: null };
      if (parent) {
        var parentBundle = parent.winners ? parent.winners.bundle.value : null;
        req.binding = parentBundle && parentBundle.bindings ? parentBundle.bindings[path[path.length - 1]] || null : null;
        req.inherited = design ? parent.entry.source : null;
      } else if (design && path.length) {
        var whole = wholeJamo(node && node.syllable, req.rootRole);
        if (whole) {
          var top = ruleWinners(design, { jamo: whole, rootRole: req.rootRole, layout: where.layout, hasFinal: where.hasFinal });
          req.whole = whole;
          req.binding = top.bundle.value.bindings ? top.bundle.value.bindings[path[0]] || null : null;
          req.inherited = top.source.value;
        }
      }
      var item = { index: index, entry: entry, req: req, winners: design ? ruleWinners(design, req) : null, parent: parent ? parent.index : null,
        children: [], top: !parent };
      if (parent) {
        parent.children.push(index);
      }
      stack.push(item);
      items.push(item);
    });
    return items;
  }

  /* 되짚은 이긴 규칙이 기록과 다른 요청 — 비면 이 모델이 런타임과 같다 */
  function mismatches(node, entries, design) {
    return requestsFor(node, entries, design).filter(function (item) {
      return item.winners && item.winners.rules.join(" ") !== (item.entry.rules || []).join(" ");
    }).map(function (item) {
      return { path: item.entry.path, jamo: item.entry.jamo, role: item.entry.role, traced: (item.entry.rules || []).slice(), explained: item.winners.rules };
    });
  }

  // ── Q1: 무엇인가 ─────────────────────────────────────────────────────

  function entryKind(entry) {
    if (entry.status === "pending") {
      return "pending";
    }
    if (entry.result === "primitive") {
      return "primitive";
    }
    if (entry.status === "error") {
      return "error";
    }
    if (entry.status === "degraded") {
      return "degraded";
    }
    return ["direct", "composed", "strokes", "none"].indexOf(entry.result) >= 0 ? entry.result : "none";
  }

  function diagnosticText(entry) {
    return entry.diagnostic ? entry.diagnostic + (DIAGNOSTICS[entry.diagnostic] ? "(" + DIAGNOSTICS[entry.diagnostic] + ")" : "") : "";
  }

  function entryText(entry, code) {
    var diagnostic = entry.diagnostic || "";
    switch (code) {
      case "direct":
        return "원본 그대로";
      case "composed":
        return "조합: " + (entry.recipe || "-");
      case "strokes":
        return "획(원소)";
      case "primitive":
        return "원소로 대체" + (diagnostic ? " — " + diagnostic : "");
      case "pending":
        return "그림 세트 받는 중";
      case "degraded":
        return "대체 경로 — " + (diagnostic || "-") + (entry.effectiveSource ? " → " + entry.effectiveSource : "") +
          (entry.result === "direct" ? "의 원본" : entry.result === "composed" ? " 조합" : "");
      case "error":
        return "실패 — " + (diagnostic || "-") + (entry.result === "none" ? " · 그리지 않음" : "");
      default:
        return "그리지 않음";
    }
  }

  function kindAnswer(items, ctx) {
    if (!items.length) {
      return { code: "unknown", text: "출처 확인 불가 — 글꼴 CSS 그림(조립 기록 없음)",
        detail: ctx.designStatus ? "디자인 진단 " + ctx.designStatus : "그림 자소판·기기 글꼴 낱자는 조립하지 않아 기록이 없습니다" };
    }
    var tops = items.filter(function (item) { return item.top; });
    var answers = tops.map(function (item) {
      var code = entryKind(item.entry);
      return { code: code, text: entryText(item.entry, code), item: item };
    });
    var main = answers.slice().sort(function (a, b) { return rank(KIND_RANK, a.code) - rank(KIND_RANK, b.code); })[0];
    var text = answers.length > 1 ? answers.map(function (answer) {
      return answer.item.entry.jamo + " " + answer.text;
    }).join(" · ") : main.text;
    /* 조합 안의 조각 문제(일부만 원소로 대체 — §14.2)는 반드시 알린다 */
    var pieces = items.filter(function (item) { return !item.top && ["pending", "error", "primitive", "degraded"].indexOf(entryKind(item.entry)) >= 0; });
    if (pieces.length) {
      text += " · 조각 " + pieces.map(function (item) {
        return item.entry.path.join("/") + " " + entryText(item.entry, entryKind(item.entry));
      }).join(", ");
    }
    var detail = tops.map(function (item) {
      var entry = item.entry;
      return roleLabel(entry.role) + " " + entry.jamo + " · " + (entry.method || "-") + (entry.recipe ? " " + entry.recipe : "") +
        " → " + (entry.result || "-") + "(" + (entry.status || "-") + ")" + (entry.diagnostic ? " · " + diagnosticText(entry) : "");
    }).join(" / ");
    return { code: main.code, text: text, detail: detail, recipe: main.item.entry.recipe || "" };
  }

  // ── Q2: 어디서 왔나 ──────────────────────────────────────────────────

  function baseKey(key) {
    return String(key || "").split("@")[0];
  }

  function drawingCell(drawings, key) {
    var cells = drawings && isRecord(drawings.cells) ? drawings.cells : null;
    if (!cells) {
      return null;
    }
    return isRecord(cells[key]) ? cells[key] : isRecord(cells[baseKey(key)]) ? cells[baseKey(key)] : null;
  }

  function drawingOrigin(drawings, key) {
    var cell = drawingCell(drawings, key);
    return cell && isRecord(cell.provenance) ? cell.provenance : null;
  }

  /* 그림 세트 하나의 출처: 작업실에서 그린 세트(그림 문서 참가자) → 그린 것·떼어 낸 것, 내장 세트, 그 밖에 등록된 세트 */
  function setOrigin(set, ctx, keys) {
    var shown = keys.length ? " · 그림 " + keys.join(", ") : "";
    if (ctx.drawings && ctx.drawings.set === set) {
      var detached = keys.filter(function (key) {
        var provenance = drawingOrigin(ctx.drawings, key);
        return provenance && provenance.origin === "detached";
      });
      var imported = keys.filter(function (key) {
        var provenance = drawingOrigin(ctx.drawings, key);
        return provenance && provenance.origin === "imported";
      });
      if (detached.length) {
        var from = drawingOrigin(ctx.drawings, detached[0]).from;
        return { code: "svg-detached", set: set, text: "작업실 그림 세트 " + set + " — 떼어 낸 독립 SVG " + detached.join(", ") +
          (isRecord(from) && from.recipe ? "(예전 " + from.recipe + ")" : "") };
      }
      return { code: "svg-authored", set: set, text: "작업실 그림 세트 " + set + " — 직접 그림" + (imported.length ? "(가져온 SVG " + imported.join(", ") + ")" : "") + shown };
    }
    if (ctx.builtinSets.indexOf(set) >= 0) {
      return { code: "svg-builtin", set: set, text: "내장 그림 세트 " + set + shown };
    }
    return { code: "svg-set", set: set, text: "등록된 그림 세트 " + (set || "-") + "(작업실 밖에서 등록)" + shown };
  }

  /* 기록의 요청을 조립 나무의 잎(조각이 없는 요청)으로 — 실제로 그린 쪽이다. 가획 조합(ㅋ = ㄱ 그림 + 획)은 조각 요청 없이 그 요청이 그린다 */
  function leaves(items) {
    return items.filter(function (item) { return !item.children.length; });
  }

  function originOfSource(sourceId, group, ctx) {
    var design = ctx.design;
    var source = design && isRecord(design.sources) ? design.sources[sourceId] : null;
    if (!design) {
      return sourceId === "primitive" ? { code: "primitive", text: "원소(선·점·원) — 글꼴 CSS의 원소 재료" } : setOrigin(sourceId, ctx, ctx.keys);
    }
    if (!isRecord(source)) {
      return { code: "unknown", text: "소스 " + sourceId + " — 디자인에 없음" };
    }
    if (source.kind === "primitive") {
      return { code: "primitive", source: sourceId, text: "원소(선·점·원) 소스 " + sourceId };
    }
    if (source.kind === "svg") {
      var origin = setOrigin(source.assetSet, ctx, ctx.keys);
      origin.source = sourceId;
      return origin;
    }
    if (source.kind === "font") {
      var entries = group.map(function (item) { return item.entry; });
      var suspected = entries.some(function (entry) { return entry.identity === "fallback-suspected"; });
      var unmeasured = entries.some(function (entry) { return entry.measurement === "unavailable"; });
      var name = source.family + (source.weight ? " " + source.weight : "") + (source.style ? " " + source.style : "");
      var origin = {
        code: suspected ? "font-fallback-suspected" : "font-unverified",
        source: sourceId,
        family: source.family,
        weight: source.weight || null,
        measurement: unmeasured ? "unavailable" : entries.some(function (entry) { return entry.measurement === "pixel"; }) ? "pixel" : "",
        text: "글꼴 " + name + " (소스 " + sourceId + ") — " + (suspected ? "⚠ 대체 글꼴 의심(이 기기에 그 글꼴이 없을 수 있음)" :
          "출처 미확인(글꼴 이름만으로 실제 글꼴인지 증명할 수 없음)") + (unmeasured ? " · 잴 수 없음" : "")
      };
      var glyphs = entries.filter(function (entry) { return isRecord(entry.glyph); }).map(function (entry) {
        return { jamo: entry.jamo, role: entry.role, text: entry.glyph.text, candidate: entry.glyph.candidate, selection: entry.glyph.selection };
      });
      if (glyphs.length) {
        origin.glyphs = glyphs;
        origin.text += " · " + glyphs.map(function (glyph) {
          return glyph.jamo + " → " + glyph.text + " (후보 " + glyph.candidate +
            (glyph.selection === "locked" ? ", 잠금" : glyph.selection === "seed" ? ", 씨앗 선택" : glyph.selection === "css" ? ", CSS 선택" : ", 기본 선택") + ")";
        }).join(" · ");
      }
      return origin;
    }
    if (source.kind === "generator") {
      var genId = source.generatorId || "";
      var rev = source.revision || "";
      var live = ctx.generatorStatus && isRecord(ctx.generatorStatus[genId]) ? ctx.generatorStatus[genId] : null;
      var stateTag = !live ? "미연결" : (live.revision && rev && live.revision !== rev ? "판 불일치(" + live.revision + ")" : "연결됨");
      var paramKeys = isRecord(source.params) ? Object.keys(source.params).sort() : [];
      var paramText = paramKeys.length ? " · params " + JSON.stringify(source.params) : "";
      return {
        code: "generator",
        source: sourceId,
        generatorId: genId,
        revision: rev,
        params: isRecord(source.params) ? Object.assign({}, source.params) : {},
        attachedStatus: !live ? "unattached" : (live.revision && rev && live.revision !== rev ? "version-mismatch" : "attached"),
        text: "동적 생성기 " + (genId || "-") + "@" + (rev || "-") + " [" + stateTag + "] (소스 " + sourceId + ")" + paramText + " — 웹 런타임 전용(정적 글꼴 내보내기 불가)"
      };
    }
    if (source.kind === "sprite") {
      var sliceJamo = group && group[0] && group[0].entry ? group[0].entry.jamo : "";
      var slice = isRecord(source.slices) && sliceJamo ? source.slices[sliceJamo] : null;
      var confirmed = slice ? slice.boundsConfirmed === true : null;
      var boxNote = slice && Array.isArray(slice.inkBox) ? " · inkBox [" + slice.inkBox.join(",") + "]" : "";
      var gateNote = confirmed === false ? " · 경계 미확정(SPRITE_BOUNDS_UNCONFIRMED)" : confirmed === true ? " · 경계 확인됨" : "";
      return {
        code: "sprite-borrow",
        source: sourceId,
        sheet: source.sheet || "",
        sheetType: source.sheetType || "registered",
        boundsConfirmed: confirmed,
        text: "자소판 칸 " + (source.sheet || "-") + " (소스 " + sourceId + ")" + gateNote + boxNote
      };
    }
    return { code: "unknown", source: sourceId, text: "소스 " + sourceId + " — 알 수 없는 종류" };
  }

  function originAnswer(items, ctx) {
    if (!items.length) {
      var face = ctx.node.sprite ? { code: "sprite-cell", text: "그림 자소판 칸(글꼴 CSS)" } :
        ctx.face === "device" ? { code: "device-glyph", text: "기기 글꼴 낱자(글꼴 CSS)" } : { code: "font-css", text: "글꼴 CSS" };
      face.text += " — 출처 확인 불가";
      face.detail = ctx.designStatus ? "이 글꼴은 디자인을 받지 않음(" + ctx.designStatus + ")" : "디자인이 그리지 않은 글자는 조립 기록이 없습니다";
      return face;
    }
    var groups = {};
    var order = [];
    var notes = [];
    leaves(items).forEach(function (item) {
      var entry = item.entry;
      if (entry.result === "primitive") {
        notes.push({ code: "primitive", text: entry.jamo + " 원소로 대체(요청 소스 " + entry.source + "에 원본 없음)" });
        return;
      }
      if (entry.result === "none") {
        notes.push({ code: "none", text: entry.jamo + " 그리지 않음(" + (entry.diagnostic || "-") + ")" });
        return;
      }
      var resolvedId = entry.effectiveSource || (isRecord(entry.resolvedSource) && entry.resolvedSource.id) || entry.source || (isRecord(entry.requestedSource) && entry.requestedSource.id);
      if (!resolvedId) {
        notes.push({ code: "none", text: entry.jamo + " 원천 없음" });
        return;
      }
      if (!groups[resolvedId]) {
        groups[resolvedId] = [];
        order.push(resolvedId);
      }
      groups[resolvedId].push(item);
    });
    var origins = order.map(function (id) {
      var origin = originOfSource(id, groups[id], ctx);
      var swapped = groups[id].filter(function (item) {
        var reqId = (isRecord(item.entry.requestedSource) && item.entry.requestedSource.id) || item.entry.source;
        var effId = item.entry.effectiveSource || (isRecord(item.entry.resolvedSource) && item.entry.resolvedSource.id);
        return Boolean(effId && reqId && effId !== reqId);
      })[0];
      if (swapped) {
        var requestedId = (isRecord(swapped.entry.requestedSource) && swapped.entry.requestedSource.id) || swapped.entry.source;
        origin.requested = requestedId;
        origin.text = "요청 소스 " + requestedId + " 대신 " + origin.text;
      }
      return origin;
    }).concat(notes);
    var main = origins.slice().sort(function (a, b) { return rank(ORIGIN_RANK, a.code) - rank(ORIGIN_RANK, b.code); })[0] ||
      { code: "none", text: "그린 것 없음" };
    return {
      code: main.code,
      text: origins.map(function (origin) { return origin.text; }).filter(function (text, index, all) { return all.indexOf(text) === index; }).join(" + "),
      source: main.source || "",
      sources: unique(order),
      effectiveSource: origins.filter(function (origin) { return origin.requested; }).length ? main.source || "" : "",
      drawing: ctx.keys.join(" "),
      detail: origins.length > 1 ? "조각마다 다른 출처 " + origins.length + "곳" : ""
    };
  }

  // ── Q3: 어느 규칙인가 ────────────────────────────────────────────────

  function winnerText(part, field) {
    var value = field === "bundle" ? (part.value.method || "auto") + (part.value.recipe ? " " + part.value.recipe : "") :
      Array.isArray(part.value) ? "[" + part.value.join(", ") + "]" : part.value || "-";
    var by = part.kind === "rule" ? "규칙 " + part.winner : part.kind === "binding" ? "조각 binding" : part.kind === "inherited" ?
      "위 요청에서 물려받음" : part.kind === "role" ? "역할 기본 " + part.winner : field === "fallbackSources" ? "디자인 fallback.sourceIds" : "디자인 기본";
    return by + " → " + value;
  }

  function ruleAnswer(items, ctx) {
    var tops = items.filter(function (item) { return item.top; });
    if (!ctx.design || !tops.length || !tops[0].winners) {
      return { code: items.length ? "font-css" : "none", winner: "", ignored: [], text: ctx.designNote ||
        (items.length ? "디자인 없음 — 글꼴 CSS 설정(원소 재료)을 따름" : "디자인 없음 — 글꼴 CSS가 그림(규칙 없음)"), detail: "" };
    }
    var main = tops[0];
    var winners = main.winners;
    var text = "소스: " + winnerText(winners.source, "source") + " · 조립: " + winnerText(winners.bundle, "bundle");
    if (main.entry.method === "direct" || winners.bundle.value.method === "direct") {
      text += " · 대체: " + winnerText(winners.fallbackSources, "fallbackSources");
    }
    var ignored = winners.ignored;
    if (ignored.length) {
      text += " · 무시: " + ignored.map(function (lost) { return lost.id + "(" + lost.text + ")"; }).join(", ");
    }
    if (winners.unmatched.length) {
      text += " · 맞지 않음: " + winners.unmatched.map(function (rule) { return rule.id + "(" + rule.why + ")"; }).join(", ");
    }
    if (main.req.whole) {
      text += " · " + main.req.whole + " 조립식의 조각 " + main.req.path.join("/");
    }
    var pieces = items.filter(function (item) { return item !== main && item.winners; }).map(function (item) {
      return (item.entry.path.join("/") || item.entry.jamo) + " " + item.entry.jamo + ": 소스 " + winnerText(item.winners.source, "source") +
        (item.winners.ignored.length ? " (무시 " + item.winners.ignored.map(function (lost) { return lost.id; }).join(", ") + ")" : "");
    });
    return {
      code: winners.primary.kind,
      winner: winners.primary.winner,
      winners: { source: winners.source.winner, bundle: winners.bundle.winner, fallbackSources: winners.fallbackSources.winner },
      ignored: unique(ignored.map(function (lost) { return lost.id; })),
      unmatched: winners.unmatched.map(function (rule) { return rule.id; }),
      text: text,
      detail: pieces.join(" / "),
      explained: winners
    };
  }

  // ── Q4: 상위 원본을 따라가나 ─────────────────────────────────────────

  function followAnswer(items, ctx) {
    if (!items.length) {
      return { code: "independent", upstream: [], text: "글꼴 CSS 그림 — 따라갈 상위 원본 없음", detail: "" };
    }
    var top = items.filter(function (item) { return item.top; })[0];
    var own = top.entry.jamo;
    var ownKeys = ctx.keys.filter(function (key) { return baseKey(key) === own; });
    /* 떼어 낸 독립 SVG — 예전 조립식만 적고 따라가지 않는다(§5.5 detached-artwork) */
    var detached = ctx.drawings ? ownKeys.map(function (key) { return drawingOrigin(ctx.drawings, key); }).filter(function (provenance) {
      return provenance && provenance.origin === "detached";
    })[0] : null;
    if (detached && top.entry.result === "direct") {
      var from = isRecord(detached.from) ? detached.from : {};
      return { code: "independent", upstream: [], formerly: from.recipe || "", text: "독립 SVG" + (from.recipe ? " — 예전 " + from.recipe : "") +
        " · 상위 원본을 고쳐도 바뀌지 않음", detail: "떼어 낸 그림(detached-artwork)은 조각마다 따로 고칩니다" };
    }
    var upstream = [];
    items.forEach(function (item) {
      if (!item.top && !item.children.length && item.entry.result === "direct") {
        upstream.push(item.entry.jamo);
      }
    });
    ctx.keys.concat(ctx.aliases).forEach(function (key) {
      if (baseKey(key) !== own) {
        upstream.push(key.charAt(0) === "@" ? key : baseKey(key));
      }
    });
    ctx.leaves.forEach(function (leaf) {
      if (leaf.glyph && leaf.glyph !== own) {
        upstream.push(leaf.glyph);
      }
    });
    upstream = unique(upstream);
    if (upstream.length) {
      return { code: "follows", upstream: upstream, text: "상위 원본(" + upstream.join(", ") + ")을 따라감 — 그것을 고치면 이 자모도 함께 바뀜",
        detail: top.entry.recipe ? "조립식 " + top.entry.recipe : "그림이 맡지 않은 획은 세트의 그림으로 긋습니다" };
    }
    var source = ctx.design && isRecord(ctx.design.sources) ? ctx.design.sources[top.entry.effectiveSource || top.entry.source] : null;
    if (top.entry.result === "direct") {
      var authored = isRecord(source) && source.kind === "svg" && ctx.drawings && ctx.drawings.set === source.assetSet;
      return { code: "independent", upstream: [], text: (isRecord(source) && source.kind === "font" ? "글꼴 원본 낱자" : authored ? "직접 그린 원본" :
        "그림 세트의 원본") + " — 따라갈 상위 원본 없음", detail: "" };
    }
    if (top.entry.result === "strokes" || top.entry.result === "primitive") {
      return { code: "independent", upstream: [], text: "뼈대 획 — 따라갈 상위 원본 없음", detail: "획은 뼈대 정본(spec/jamo-skeletons.json)에서 옵니다" };
    }
    return { code: "independent", upstream: [], text: "따라갈 상위 원본 없음", detail: "" };
  }

  // ── Q5: 무엇을 할 수 있나 ────────────────────────────────────────────

  function combine(values) {
    var list = unique(values);
    return list.length === 1 ? list[0] : list.length ? "partial" : "no";
  }

  function capabilityAnswer(items, ctx) {
    var pieces = [];
    var fontSource = function (id) {
      var source = ctx.design && isRecord(ctx.design.sources) ? ctx.design.sources[id] : null;
      return isRecord(source) && source.kind === "font";
    };
    var sourceById = function (id) {
      return ctx.design && isRecord(ctx.design.sources) ? ctx.design.sources[id] : null;
    };
    if (!items.length) {
      return { code: "no", stroke: "no", animation: ctx.node.sprite || ctx.face === "device" ? "partial" : "no", vector: "no",
        text: "획 편집 아니오 · 필기 애니메이션 부분(자모 단위) · 독립 벡터 아니오 — 글꼴 CSS 그림에는 획 구조가 없음", detail: "" };
    }
    var builtin = function (key) {
      var top = items[0];
      var source = ctx.design && isRecord(ctx.design.sources) ? ctx.design.sources[top.entry.effectiveSource || top.entry.source] : null;
      var set = isRecord(source) && source.kind === "svg" ? source.assetSet : ctx.design ? null : top.entry.source;
      return Boolean(set) && ctx.builtinSets.indexOf(set) >= 0 && !(ctx.drawings && ctx.drawings.set === set) && key;
    };
    ctx.hoeks.forEach(function (hoek) {
      if (hoek.drawing) {
        pieces.push({ type: "svg", key: hoek.drawing, builtin: Boolean(builtin(hoek.drawing)), stroke: "partial", animation: "partial", vector: "yes" });
      } else {
        pieces.push({ type: "stroke", stroke: "yes", animation: "yes", vector: "yes" });
      }
    });
    ctx.leaves.forEach(function (leaf) {
      pieces.push({ type: "font", key: leaf.glyph, stroke: "no", animation: "no", vector: "no" });
    });
    if (!pieces.length && items.some(function (item) { return item.entry.result === "direct" && fontSource(item.entry.effectiveSource || item.entry.source); })) {
      pieces.push({ type: "font", key: items[0].entry.jamo, stroke: "no", animation: "no", vector: "no" });
    }
    if (!pieces.length) {
      items.forEach(function (item) {
        var sid = item.entry.effectiveSource || (isRecord(item.entry.resolvedSource) && item.entry.resolvedSource.id) || item.entry.source;
        var src = sourceById(sid);
        if (src && src.kind === "generator") {
          pieces.push({ type: "generator", key: src.generatorId || sid, stroke: "no", animation: "partial", vector: "partial" });
        } else if (src && src.kind === "sprite") {
          pieces.push({ type: "sprite", key: src.sheet || sid, stroke: "no", animation: "partial", vector: src.paint === "vector" ? "yes" : "no" });
        }
      });
    }
    if (!pieces.length) {
      return { code: "no", stroke: "no", animation: "no", vector: "no", text: "획 편집 아니오 · 필기 애니메이션 아니오 · 독립 벡터 아니오 — 그린 것 없음",
        detail: "" };
    }
    var out = {
      stroke: combine(pieces.map(function (piece) { return piece.stroke; })),
      animation: combine(pieces.map(function (piece) { return piece.animation; })),
      vector: combine(pieces.map(function (piece) { return piece.vector; }))
    };
    var count = function (type) { return pieces.filter(function (piece) { return piece.type === type; }); };
    var reasons = [];
    if (count("stroke").length) {
      reasons.push("뼈대 획 " + count("stroke").length + "개 — 획마다");
    }
    var svg = count("svg");
    if (svg.length) {
      var keys = unique(svg.map(function (piece) { return piece.key; }));
      reasons.push("그림 " + keys.join(", ") + " — 조각 단위" + (svg.some(function (piece) { return piece.builtin; }) ?
        " — 내장 세트라 독립 SVG로 떼어 내야 고칠 수 있음(detach to edit)" : ""));
    }
    if (count("font").length) {
      reasons.push("글꼴 낱자 " + unique(count("font").map(function (piece) { return piece.key; })).join(", ") +
        " — 획 구조 없음(§6.6), 글꼴에 기대 독립 벡터 아님(§17.3)");
    }
    if (count("generator").length) {
      reasons.push("동적 생성기 " + unique(count("generator").map(function (piece) { return piece.key; })).join(", ") +
        " — 실행 시 그림 생성(정적 내보내기 불가)");
    }
    if (count("sprite").length) {
      reasons.push("자소판 칸 " + unique(count("sprite").map(function (piece) { return piece.key; })).join(", ") +
        " — 칸 단위(획 구조 없음)");
    }
    out.code = out.stroke === "yes" && out.animation === "yes" && out.vector === "yes" ? "yes" :
      out.stroke === "no" && out.animation === "no" && out.vector === "no" ? "no" : "partial";
    out.text = "획 편집 " + LEVELS[out.stroke] + " · 필기 애니메이션 " + LEVELS[out.animation] + " · 독립 벡터 " + LEVELS[out.vector] +
      " — " + reasons.join(" · ");
    out.detail = "";
    out.pieces = pieces.map(function (piece) { return piece.type + (piece.key ? ":" + piece.key : ""); });
    return out;
  }

  // ── 다섯 답 ──────────────────────────────────────────────────────────

  /* answer({ node, entries, design, drawings, hoeks, leaves, applied, face, designStatus, designNote, builtinSets })
   * node: { jamo, roleAttr, pos, stamp, layoutKey, syllable, sprite } — entries: traceOf 노드의 requests — design: 그 기록을 낸 디자인 JSON
   * (없으면 null) — drawings: 참가자 'drawings'의 그림 문서(font-kku-drawing v1, 없으면 null) — hoeks: [{ drawing, strokeIndex, element,
   * alias }] — leaves: 글꼴 조각 잎 [{ path, source, glyph }]. → { kind, origin, rule, follow, capability, requests } 각 { code, text, detail, … } */
  function answer(input) {
    var opts = isRecord(input) ? input : {};
    var node = isRecord(opts.node) ? opts.node : {};
    var design = isRecord(opts.design) ? opts.design : null;
    var entries = Array.isArray(opts.entries) ? opts.entries : [];
    var hoeks = Array.isArray(opts.hoeks) ? opts.hoeks.filter(isRecord) : [];
    var ctx = {
      node: node,
      design: design,
      drawings: isRecord(opts.drawings) ? opts.drawings : null,
      hoeks: hoeks,
      leaves: Array.isArray(opts.leaves) ? opts.leaves.filter(isRecord) : [],
      keys: unique(hoeks.map(function (hoek) { return hoek.drawing; })),
      aliases: unique(hoeks.map(function (hoek) { return hoek.alias; })),
      face: opts.face || "",
      designStatus: opts.designStatus || "",
      designNote: opts.designNote || "",
      builtinSets: Array.isArray(opts.builtinSets) ? opts.builtinSets : BUILTIN_SETS,
      generatorStatus: isRecord(opts.generatorStatus) ? opts.generatorStatus : null
    };
    var items = requestsFor(node, entries, design);
    return {
      kind: kindAnswer(items, ctx),
      origin: originAnswer(items, ctx),
      rule: ruleAnswer(items, ctx),
      follow: followAnswer(items, ctx),
      capability: capabilityAnswer(items, ctx),
      requests: items.map(function (item) {
        var request = { path: item.entry.path, jamo: item.entry.jamo, role: item.entry.role, source: item.entry.source, result: item.entry.result,
          status: item.entry.status, rules: (item.entry.rules || []).slice(), explained: item.winners ? item.winners.rules : null, top: item.top };
        if (isRecord(item.entry.glyph)) { request.glyph = Object.assign({}, item.entry.glyph); }
        return request;
      })
    };
  }

  function observedOptions(options) {
    var opts = isRecord(options) ? options : {};
    if (opts.usage && opts.usage.depth && typeof Symbol === "function" && Symbol.for) {
      var depth = opts.usage.depth;
      opts = Object.assign({}, opts, { vowelDepth: depth.vowel, codaDepth: depth.coda });
      opts[Symbol.for("font-kku.usage.v1")] = opts.usage;
    }
    return opts;
  }

  /* S1 planText·analyzeDependencies 기반 문장 단위 자모 출처·대체 이유·숨은 의존성 설명 */
  function explainPlan(design, text, options) {
    if (!Resolution || typeof Resolution.planText !== "function" || !isRecord(design)) {
      return { ok: false, syllables: [], fallbacks: [], hiddenDependencies: [] };
    }
    var opts = observedOptions(options);
    var check = Resolution.validateDesign(design, opts);
    if (!check.ok) {
      return { ok: false, errors: check.errors, syllables: [], fallbacks: [], hiddenDependencies: [] };
    }
    var together = typeof Symbol === "function" && Symbol.for && Resolution[Symbol.for("font-kku.studio-plan.v1")];
    var analysis = together && together(check.normalized, text, opts);
    var planned = analysis ? analysis.plan : Resolution.planText(text || "", design, opts);
    var deps = analysis ? analysis.dependencies : Resolution.analyzeDependencies(design, text || "", opts);
    var fallbacks = [];
    var headConflicts = [];
    var syllables = planned.glyphs.map(function (glyph, index) {
      var slots = (glyph.slots || []).map(function (slot) {
        var prov = slot.provenance || {};
        var fb = prov.fallback || {};
        if (slot.slot === "head" && slot.diagnostic === "HEAD_SOURCE_CONFLICT") {
          headConflicts.push({
            syllable: glyph.syllable,
            index: index,
            jamo: slot.jamo,
            diagnostic: "HEAD_SOURCE_CONFLICT",
            suggestion: slot.suggestion || "split-jamo",
            compositionPreserved: true
          });
        }
        var reqId = prov.requestedSource && prov.requestedSource.id ? prov.requestedSource.id : null;
        var resId = prov.resolvedSource && prov.resolvedSource.id ? prov.resolvedSource.id : (fb.sourceId || null);
        var reason = fb.reason || slot.diagnostic || null;
        var diagDesc = reason && DIAGNOSTICS[reason] ? DIAGNOSTICS[reason] : (reason || "");
        var usedFallback = Boolean(fb.used) || slot.status === "degraded" || slot.status === "error";
        var item = {
          syllable: glyph.syllable,
          index: index,
          slot: slot.slot,
          jamo: slot.jamo,
          role: slot.role,
          roleLabel: roleLabel(slot.role),
          nodeFace: slot.nodeFace,
          requestedSource: reqId,
          resolvedSource: resId,
          fallbackUsed: usedFallback,
          reason: reason,
          status: slot.status,
          easy: usedFallback
            ? glyph.syllable + "의 " + roleLabel(slot.role) + " " + slot.jamo + " — " + (diagDesc || "원천 없음") + " → 대체 원천 사용"
            : glyph.syllable + "의 " + roleLabel(slot.role) + " " + slot.jamo + " — 요청 원천 그대로 사용",
          precise: glyph.syllable + " " + slot.role + " " + slot.jamo + ": requested=" + (reqId || "-") +
            " resolved=" + (resId || "-") + (reason ? " reason=" + reason : "")
        };
        /* ENGINE E2에서만 조각별 계획을 남긴다. 출처를 읽을 때 같은 문장의 계획을 다시 만들지 않는다. */
        if (opts.usage) { item.trace = slot.trace || []; }
        if (usedFallback) {
          fallbacks.push(item);
        }
        return item;
      });
      return { syllable: glyph.syllable, index: index, status: glyph.status, slots: slots };
    });
    return {
      ok: true,
      text: planned.text,
      status: planned.status,
      syllables: syllables,
      fallbacks: fallbacks,
      headConflicts: headConflicts,
      hiddenDependencies: deps.hiddenSources,
      exportEligibility: deps.exportEligibility
    };
  }

  // ── ENGINE E1: 문자 구성과 제자 계통, 뼈대의 필기 순서 ───────────────

  /* build_jamo_recipes가 획 정본과 대조한 짝·병서·합용만 문자 구성이다. place의 ㅎ 위 ㅗ는 그림을 빌린다.
   * 이체와 가획은 정본의 계통에서만 읽는다. 그래서 ㅂ·ㅍ을 선으로 짓거나 ㅎ을 통째 써도 설명은 같다. */
  var recipes = new Map((Catalog && Catalog.recipes || []).map(function (recipe) { return [recipe.id, recipe]; }));
  var PAIR_LABEL = { double: "병서", "final-pair": "겹받침", compose: "합용" };
  /* 제자해의 상형 설명(PLAN-ENGINE-001 §2). 현대의 발음이나 그림 좌표를 정하지 않는다. */
  var IMITATED = {
    "ㄱ": "혀뿌리로 목구멍을 막은 모습", "ㄴ": "혀끝을 윗잇몸에 댄 모습",
    "ㅁ": "입술 모양", "ㅅ": "이의 모양", "ㅇ": "목구멍 모양"
  };

  function lineageOf(jamo) {
    var unknown = { jamo: jamo, kind: "unknown", text: "", members: [], relatives: [], strokes: [] };
    if (!Catalog || !Catalog.origins || !jamo) { return unknown; }
    var origins = Catalog.origins;
    var recipe = recipes.get(Catalog.defaults[jamo] || Catalog.levels.origins[jamo]);
    var chain = [jamo];
    var strokes = (Catalog.strokeOrder[jamo] || []).slice();
    var members = [];
    var relatives = [];
    var kind = "";
    var text = "";
    if (recipe && PAIR_LABEL[recipe.operation]) {
      kind = recipe.operation;
      recipe.parts.forEach(function (part) {
        var child = lineageOf(part.jamo);
        members.push(part.jamo);
        strokes.push.apply(strokes, child.strokes);
        relatives.push.apply(relatives, [part.jamo].concat(child.relatives));
      });
      text = PAIR_LABEL[kind] + " · " + members.join(" + ") + " → " + jamo;
    } else if (origins.added[jamo]) {
      kind = "added";
      while (origins.added[chain[0]] && chain.indexOf(origins.added[chain[0]]) < 0) {
        chain.unshift(origins.added[chain[0]]);
      }
      relatives = chain.slice(0, -1);
      text = "가획 · " + chain.join(" → ");
    } else if (origins.variant.indexOf(jamo) >= 0) {
      kind = "variant";
      text = "이체 · " + jamo;
    } else if (origins.base.indexOf(jamo) >= 0) {
      kind = "base";
      text = "초성 기본자 · " + jamo + " · " + IMITATED[jamo];
    } else if (jamo === Catalog.dot || (Catalog.roles.medial.indexOf(jamo) >= 0 && origins.vowelBase[jamo])) {
      kind = "vowel-base";
      text = jamo === Catalog.dot ? "ㆍ · " + origins.vowelBase["·"] + " · 조립용 점 · 원문에 아래아를 더하지 않음" :
        "중성 기본자 · " + jamo + " · " + origins.vowelBase[jamo];
    } else if (Catalog.roles.medial.indexOf(jamo) >= 0 && recipe) {
      var parts = recipe.parts.map(function (part) { return part.jamo; });
      var dots = parts.filter(function (part) { return part === Catalog.dot; }).length;
      kind = dots === 1 ? "first" : dots === 2 ? "second" : "";
      if (kind) {
        relatives = parts;
        text = (kind === "first" ? "초출" : "재출") + " · " + parts.join(" + ") + " → " + jamo;
      }
    }
    return kind ? { jamo: jamo, kind: kind, text: text, chain: chain, members: members,
      relatives: unique(relatives), strokes: strokes } : unknown;
  }

  // ── ENGINE E2: 그린 칸에서 원문으로 ────────────────────────────────

  function samePath(left, right) {
    return left.length === right.length && left.every(function (step, index) { return step === right[index]; });
  }

  /* 문장 계획과 실제 요청을 역할·조각 경로로 대조한다. 계획은 예측이다. ㅎ을 그릴 때 본 ㅗ, 머리 음절 충돌,
   * 뒤늦게 도착한 원천처럼 결과가 달라질 수 있어 실제 사용 수에는 그리기에서 확인한 것만 넣는다. */
  function comparePlan(slot, item, planned) {
    if (!planned) { return null; }
    var matches = planned.slots.filter(function (entry) { return entry.slot === slot.node.roleAttr; });
    var trace = matches.length === 1 ? matches[0].trace || [] : [];
    var entry = item.entry;
    var found = trace.filter(function (part) {
      return part.jamo === entry.jamo && part.role === item.req.rootRole && samePath(part.path, item.req.path);
    });
    if (found.length !== 1) { return { same: false }; }
    var part = found[0];
    var requested = part.requestedSource && part.requestedSource.id;
    var resolved = part.resolvedSource && part.resolvedSource.id;
    return {
      requested: requested, resolved: resolved, diagnostic: part.diagnostic,
      same: requested === entry.source && (!resolved || resolved === (entry.effectiveSource || entry.source)) &&
        entry.recipe === part.recipe && entry.status === part.status && entry.method === part.method &&
        entry.result === part.result && entry.diagnostic === part.diagnostic &&
        samePath(entry.rules || [], part.rules || [])
    };
  }

  function sourceOf(design, id) {
    return design && design.sources && Object.prototype.hasOwnProperty.call(design.sources, id) ? design.sources[id] : null;
  }

  /* 같은 별명이라도 세트의 판·문맥 칸이 다르면 구별한다. 같은 세트의 같은 칸은 별명이 달라도 하나다.
   * 생성 결과는 한 요청의 그림이다. 이름과 판이 같은 생성기라도 다음 호출이 같은 그림이라는 보장은 없다. */
  function cellOf(part, source, entry, record) {
    if (!part.key || !part.painted || !part.source) { return null; }
    var kind = source ? source.kind : "svg";
    var set = part.set;
    var revision = part.serial;
    var key = part.key;
    var jamo = baseKey(key) || key;
    if (kind === "generator") {
      set = source.generatorId;
      revision = source.revision;
      jamo = entry.jamo;
    } else if (kind === "sprite") {
      if (!part.sprite) { return null; }
      /* 벡터 자소판은 실제 SVG 세트·칸이 남는다. 이미지 자소판은 확인된 칸 또는 자른 영역만 찾는다. */
      if (!part.set) {
        set = source.sheet;
        revision = part.sheetRevision || source.revision || null;
        var slices = Object.keys(source.slices || {}).filter(function (name) {
          var slice = source.slices[name];
          return slice.boundsConfirmed && (slice.cellKey || name) === key && baseKey(name) === entry.jamo;
        });
        if (!slices.length) { return null; }
        var slice = source.slices[slices[0]];
        if (slice.rect) {
          if (slices.length !== 1) { return null; }
          key = JSON.stringify(slice.rect);
        }
      } else {
        kind = "svg";
      }
      jamo = entry.jamo;
    } else if (kind !== "svg" || !set || !revision || (source && source.assetSet.toLowerCase() !== set)) {
      return null;
    }
    var id = JSON.stringify([kind, set, revision, key, kind === "generator" ? [record.slot, record.index] : null]);
    return { id: id, kind: kind, set: set, revision: revision, key: key, jamo: jamo };
  }

  /* 입력은 그린 노드 차례의 자료다. 하나의 머리 음절에 뿌리가 둘일 수 있고, 조립한 자모는 한 요청 안에서도
   * 그림·원소·잎이 함께 쓰인다. 획이나 잘라 그린 잎의 개수로 요청을 세지 않는다. */
  function inspectSlot(slot, index, design, planned, selected) {
    var node = slot.node;
    var original = Util.decompose(node.syllable);
    /* 이미 고른 자리의 조각 보관 여부만 규칙까지 되짚는다. 문장의 나머지는 그리기 기록으로 충분하다. */
    var items = requestsFor(node, slot.entries, selected ? design : null);
    var conflict = items.some(function (item) { return item.entry.diagnostic === "HEAD_SOURCE_CONFLICT"; });
    var records = [];
    items.forEach(function (item) {
      var entry = item.entry;
      var parent = item.top ? null : records[item.parent];
      var role = item.req.rootRole;
      if (!entry.role && node.roleAttr === "head") {
        role = parent ? parent.role : records.length ? "medial" : "initial";
      }
      var root = original && original[role] || (parent ? parent.root : entry.jamo);
      var effective = entry.effectiveSource || entry.source;
      var source = sourceOf(design, effective);
      var requested = sourceOf(design, entry.source);
      var recipe = parent && recipes.get(parent.recipe);
      var member = !parent || (parent.member && recipe && Boolean(PAIR_LABEL[recipe.operation]));
      records.push({
        slot: index, index: item.index, parent: item.parent, top: item.top, role: role, root: root,
        display: parent ? parent.display : entry.jamo, jamo: entry.jamo, member: Boolean(member),
        path: item.req.path, recipe: entry.recipe, recipes: (parent ? parent.recipes : []).concat(entry.recipe || []),
        requested: entry.source, source: conflict || entry.result === "primitive" ? null : effective,
        requestedSet: requested && requested.assetSet ? requested.assetSet.toLowerCase() : null, kind: source && source.kind || "",
        rules: entry.rules || [], method: entry.method, result: entry.result, status: entry.status,
        diagnostic: conflict ? "HEAD_SOURCE_CONFLICT" : entry.diagnostic, reason: entry.reason || null,
        replaced: conflict || Boolean(entry.effectiveSource) || entry.result === "primitive" || entry.result === "none" ||
          entry.status === "pending" || entry.status === "degraded",
        plan: comparePlan(slot, item, planned), cells: [], leaves: [], strokes: 0, unknown: ""
      });
    });
    var unresolved = !records.length;
    function match(part) {
      if (!part || !part.path) { return null; }
      var matches = records.filter(function (row) {
        return (!part.role || row.role === part.role) && part.source === (row.source || row.requested) && samePath(part.path, row.path);
      });
      return matches.length === 1 ? matches[0] : null;
    }
    if (!conflict) {
      slot.hoeks.forEach(function (part, at) {
        var row = match(part);
        if (!row) { unresolved = true; return; }
        if (!part.key && part.painted) { row.strokes += 1; return; }
        if (part.sprite && !part.set) {
          row.imageState = part.imageState || "unknown";
          if (row.imageState !== "ready") {
            var failure = part.imageFailure === "decode" ? "자소판 그림을 해석하지 못함" : "자소판 그림을 읽지 못함";
            row.unknown = row.imageState === "loading" ? "자소판 그림 확인 중" :
              row.imageState === "failed" ? failure + " · " +
                (row.replaced ? "대체 그림도 확인되지 않음" : "대체 그림 없음") : "자소판 그림을 확인할 수 없음";
            return;
          }
        }
        var cell = cellOf(part, sourceOf(design, row.source), items[row.index].entry, row);
        if (!cell || row.result === "none" || row.result === "primitive") {
          row.unknown = "그림 칸과 기록을 연결할 수 없음";
          return;
        }
        var hit = row.cells.find(function (piece) { return piece.cell.id === cell.id; });
        if (!hit) {
          hit = { cell: cell, parts: [], borrowed: !row.member || cell.jamo !== row.jamo };
          row.cells.push(hit);
        }
        hit.parts.push(at);
      });
      slot.leaves.forEach(function (leaf) {
        var row = match(leaf);
        if (row) { row.leaves.push(leaf.glyph); }
        else { unresolved = true; }
      });
      records.forEach(function (row) {
        /* 첫 원천의 실패 사유는 대체된 요청에 남긴다. 확인된 대체 그림까지 미확인으로 표시하지 않는다. */
        if (row.imageState || row.cells.length) { return; }
        if (row.status === "pending" || /^(?:DYNAMIC|SPRITE|FONT)_/.test(row.reason || row.diagnostic)) {
          row.unknown = DIAGNOSTICS[row.reason || row.diagnostic] || "원천을 확인할 수 없음";
        } else if (row.kind === "font" || row.leaves.length) {
          row.unknown = row.leaves.length ? "그린 문자 확인 · 실제 서체 미확인" : "실제 서체 미확인";
        } else if (row.result === "direct" && !row.cells.length && !row.strokes && !row.unknown) {
          row.unknown = "실제 칸을 확인할 수 없음";
        }
      });
    }
    var inactive = [];
    if (selected && design && !conflict && !unresolved) {
      items.forEach(function (item) {
        var row = records[item.index];
        var winner = item.winners.bundle;
        var bundle = winner.value;
        if (row.method !== "auto" || row.result !== "direct" || row.recipe || item.children.length ||
            !bundle.bindings || !row.rules.includes(winner.winner) || (!row.cells.length && !row.strokes && !row.leaves.length)) {
          return;
        }
        var recipe = recipes.get(bundle.recipe);
        if (!recipe || recipe.target !== row.jamo) { return; }
        recipe.parts.forEach(function (part) {
          if (bundle.bindings[part.id]) {
            inactive.push({ jamo: row.jamo, part: part.jamo, role: row.role, path: row.path.concat(part.id),
              recipe: recipe.id, source: bundle.bindings[part.id].source });
          }
        });
      });
    }
    var roots = records.filter(function (row) { return row.top && row.role !== "head"; });
    return { node: node, records: records, roots: roots, unresolved: unresolved, conflict: conflict, inactive: inactive };
  }

  function inspectPreview(input) {
    var slots = input.slots.map(function (slot, index) {
      var p = input.plan && input.plan.syllables[slot.node.planIndex];
      return inspectSlot(slot, index, input.design, p && p.syllable === slot.node.syllable ? p : null, input.selected === index);
    });
    var cells = new Map();
    var records = [];
    slots.forEach(function (slot) {
      slot.records.forEach(function (row) {
        records.push(row);
        row.cells.forEach(function (piece) { cells.set(piece.cell.id, piece.cell); });
      });
    });
    return { revision: input.revision, slots: slots, records: records, cells: Array.from(cells.values()) };
  }

  /* 칸 하나를 실제로 쓴 요청과 그 칸을 청했으나 대체된 요청은 따로 센다. 같은 음절 안의 여러 조각은
   * 음절 하나다. 원문에서 반복되는 글자는 각각 세며, 이번 미리보기에서만 유효한 위치를 저장하지 않는다. */
  function usageOf(preview, target) {
    var matches = { displayed: [], used: [], replaced: [], related: [], unknown: [], glyphs: 0, distinct: 0 };
    var positions = new Set();
    var types = new Set();
    var targetJamo = target.jamo;
    preview.slots.forEach(function (slot) {
      var explained = new Set();
      var uncertain = slot.unresolved;
      var uncertainRole = new Set();
      var displayed = slot.roots.find(function (row) { return row.display === targetJamo; });
      if (displayed && slot.node.roleAttr !== "head") { matches.displayed.push(displayed); }
      slot.records.forEach(function (row) {
        var piece = row.cells.find(function (drawn) { return drawn.cell.id === target.id; });
        if (piece) {
          explained.add(row.role);
          matches.used.push({ row: row, piece: piece });
          positions.add(slot.node.glyph);
          types.add(slot.node.syllable);
        }
        var requested = target.requested ? target.requested === row.requested : target.set === row.requestedSet;
        /* 별명이 바뀌어도 실제 칸이 같으면 ‘대체로 사용’ 한 번이다. 요청을 고르면 별명별 대체 이유를 본다. */
        if (!piece && row.jamo === targetJamo && row.replaced && requested) {
          explained.add(row.role);
          matches.replaced.push(row);
        }
        if (row.unknown && (piece || (row.jamo === targetJamo && (requested || !target.requested)))) {
          matches.unknown.push(row);
          uncertainRole.add(row.role);
        }
        if (row.unknown) { uncertain = true; }
      });
      slot.roots.forEach(function (root) {
        if (explained.has(root.role)) { return; }
        if (lineageOf(root.display).relatives.indexOf(targetJamo) >= 0) {
          if (uncertain) {
            if (!uncertainRole.has(root.role)) { matches.unknown.push(root); }
          }
          else { matches.related.push(root); }
        }
      });
    });
    matches.glyphs = positions.size;
    matches.distinct = types.size;
    return matches;
  }

  // ── 지금 문장에서 빈칸 한 개를 채우면 무엇이 달라질까 ──────────────

  /* 현대 음절 전체에서 원형 조립이 이 자모를 요청할 수 있는 범위. 역할별 뿌리만 계획하고
   * 해당 자모를 한 번도 요청하지 않는 조합을 뺀다. 받침이 비는 경우를 포함한다. */
  function originCoverage(runtime) {
    var counts = new Map();
    var roles = ["initial", "medial", "final"];
    var sizes = roles.map(function (role, index) {
      var roots = Catalog.roles[role];
      roots.forEach(function (jamo) {
        var trace = runtime.planJamo(jamo, { role: role, pieces: "origins" }).trace;
        new Set(trace.map(function (entry) { return entry.jamo; })).forEach(function (part) {
          if (!counts.has(part)) { counts.set(part, [0, 0, 0]); }
          counts.get(part)[index] += 1;
        });
      });
      return roots.length + (role === "final" ? 1 : 0);
    });
    var total = sizes[0] * sizes[1] * sizes[2];
    var requests = new Map();
    counts.forEach(function (byRole, jamo) {
      var absent = byRole.reduce(function (product, n, index) { return product * (sizes[index] - n); }, 1);
      requests.set(jamo, total - absent);
    });
    return { total: total, requests: requests };
  }

  /* 자모를 잠근 자리, 조각을 잠근 조립식에서 같은 원본을 바꿀 수 있다. 공유 칸은 한 곳이라도 걸리면 건너뛴다. */
  function lockedRequest(slot, row, locks) {
    return locks.some(function (lock) {
      if (lock.role && lock.role !== row.role) { return false; }
      if (lock.jamo === row.jamo) { return true; }
      /* 자동 조립 중인 ㅎ을 통째로 그리면 지금의 ㅇ 고리가 사라진다. 고리에 걸린 ㅇ 잠금도 지킨다. */
      if (slot.records.some(function (part) {
        return part.role === row.role && part.jamo === lock.jamo && part.path.length > row.path.length &&
          samePath(part.path.slice(0, row.path.length), row.path);
      })) { return true; }
      var child = row;
      while (child.parent !== null) {
        var parent = slot.records[child.parent];
        if (lock.jamo === parent.jamo && (!lock.part || lock.part === child.path[child.path.length - 1])) { return true; }
        child = parent;
      }
      return lock.jamo === row.root && (!lock.part || lock.part === row.path[0]);
    });
  }

  /* 제작 단계 제안(Draw.proposals)과 CSS 범위(reach)는 그대로 둔다. 실제 요청이 있는 그림 세트에만
   * 가상의 칸을 더해 같은 규칙 선택기로 다시 계획한다. 원본 등록·DOM·생성기 실행·서체 측정은 없다. */
  function suggestCells(input) {
    var preview = input.preview;
    var opts = observedOptions(input.options);
    var out = { candidates: [], skipped: [] };
    if (!input.design || !opts.sets || !Rules || !Resolution) { return out; }
    var check = Resolution.validateDesign(input.design, opts);
    if (!check.ok) { return out; }
    var locks = Rules.locks(input.design);
    var groups = new Map();
    var painted = new Set();
    preview.records.forEach(function (row) {
      var slot = preview.slots[row.slot];
      row.cells.forEach(function (piece) {
        if (piece.cell.kind === "svg") { painted.add(piece.cell.set + "/" + slot.node.syllable); }
      });
      if (!row.requestedSet || row.role === "head") { return; }
      var id = row.requestedSet + "/" + row.jamo;
      if (!groups.has(id)) { groups.set(id, { set: row.requestedSet, jamo: row.jamo, rows: [] }); }
      groups.get(id).rows.push(row);
    });
    groups.forEach(function (group) {
      var set = group.set;
      var jamo = group.jamo;
      var available = opts.sets[set];
      function skip(reason) { out.skipped.push({ set: set, jamo: jamo, reason: reason }); }
      if (!Array.isArray(available)) { return skip("그림 세트 미확인"); }
      if (available.some(function (key) { return baseKey(key) === jamo; })) { return skip("이미 그린 칸"); }
      var trial = Object.assign({}, opts, { sets: Object.assign({}, opts.sets) });
      trial.sets[set] = available.concat(jamo);
      var plans = new Map();
      var roles = new Set(), layouts = new Set(), affected = new Set(), relieved = new Set();
      var syllables = new Set(), uncovered = new Set();
      var selected = false;
      var locked = false;
      var uncertain = false;
      group.rows.forEach(function (row) {
        var slot = preview.slots[row.slot];
        var node = slot.node;
        var text = node.syllable;
        if (!plans.has(text)) { plans.set(text, Resolution.planSyllable(text, check.normalized, trial)); }
        var projected = plans.get(text).slots.find(function (s) { return s.slot === node.roleAttr; });
        if (!projected || slot.unresolved || slot.conflict || row.unknown || !row.plan || !row.plan.same) {
          uncertain = true;
          return;
        }
        if (!projected.items.some(function (item) {
          return item.source === row.requested && item.role === row.role && item.drawing === jamo &&
            item.jamo === jamo && samePath(item.path, row.path);
        })) { return; }
        if (lockedRequest(slot, row, locks)) { locked = true; return; }
        if (row.slot === input.selected) { selected = true; }
        affected.add(row.slot);
        if (row.replaced && projected.status === "ok") { relieved.add(row.slot); }
        syllables.add(text);
        if (!painted.has(set + "/" + text)) { uncovered.add(text); }
        roles.add(row.role);
        if (node.layoutKey) { layouts.add(node.layoutKey); }
      });
      if (locked) { return skip("잠긴 자리에서 함께 쓰는 칸"); }
      if (uncertain) { return skip("현재 그리기와 계획을 대조할 수 없음"); }
      if (!affected.size) { return skip("지금 지정으로는 채워도 선택되지 않음"); }
      out.candidates.push({
        set: set, jamo: jamo, selected: selected, slots: affected.size, replaced: relieved.size,
        syllables: Array.from(syllables), uncovered: uncovered.size, roles: Array.from(roles), layouts: Array.from(layouts)
      });
    });
    out.candidates.sort(function (a, b) {
      return Number(b.selected) - Number(a.selected) || b.replaced - a.replaced || b.uncovered - a.uncovered ||
        b.roles.length - a.roles.length || b.layouts.length - a.layouts.length;
    });
    return out;
  }

  var FontStudioProvenanceModel = {
    BUILTIN_SETS: BUILTIN_SETS,
    DIAGNOSTICS: DIAGNOSTICS,
    QUESTIONS: ["kind", "origin", "rule", "follow", "capability"],
    normalizeRules: normalizeRules,
    ruleWinners: ruleWinners,
    requestsFor: requestsFor,
    mismatches: mismatches,
    wholeJamo: wholeJamo,
    entryKind: entryKind,
    lineageOf: lineageOf,
    inspectPreview: inspectPreview,
    usageOf: usageOf,
    originCoverage: originCoverage,
    suggestCells: suggestCells,
    answer: answer,
    explainPlan: explainPlan
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = FontStudioProvenanceModel;
    if (typeof require === "function" && "FontStudioProvenanceModel" in global) { return; }
  }
  global.FontStudioProvenanceModel = FontStudioProvenanceModel;
})(typeof window !== "undefined" ? window : globalThis);
