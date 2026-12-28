/* 기기 글꼴의 선택형 검수·보정. font-kku.js와 함께 필요한 작업에만 쓴다.
 * 보정판은 명시적으로 등록하고 버전을 고정한다. 설치한 글꼴을 열람하지 않는다.
 * 실제로 그릴 자모를 확인할 수 없는 음절은 원래 맞춤을 보존한다. */
(function (scope) {
  "use strict";

  var cjs = typeof module === "object" && module && module.exports;
  /* 페이지 스크립트가 둔 전역만 읽는다. 같은 이름의 id·프레임도 window에서 읽히지만 제 속성은 아니고, 다른 출처의 프레임은 읽기만 해도
   * 던진다(font-kku.js pageGlobal) */
  function pageGlobal(name) {
    return Object.prototype.hasOwnProperty.call(scope, name) ? scope[name] : undefined;
  }

  if (pageGlobal("FontKkuDevice")) {
    if (cjs) { module.exports = scope.FontKkuDevice; }
    return;
  }
  var runtime, bridge;
  /* 코어는 부를 때 찾는다. 이 파일을 먼저 실어도 된다. */
  function link(path) {
    if (!bridge) {
      runtime = pageGlobal("FontKku") || (cjs ? require("./font-kku.js") : null);
      bridge = runtime && typeof Symbol === "function" && Symbol.for && runtime[Symbol.for("font-kku.device-fit.v1")];
    }
    if (path) {
      check(bridge, path, runtime ? "이 판의 font-kku.js는 기기 글꼴 맞춤을 지원하지 않습니다" : "font-kku.js가 없습니다. 함께 실으세요");
    }
  }
  link();
  var own = function (object, key) { return Object.prototype.hasOwnProperty.call(object, key); };
  var CASES = ["bottom:none", "bottom:single", "right:none", "right:single"];
  var ROLES = ["choseong", "jung-main", "jong-main"];
  var JAMO = ["ᄀᄁᄂᄃᄄᄅᄆᄇᄈᄉᄊᄋᄌᄍᄎᄏᄐᄑᄒ", "ᅡᅢᅣᅤᅥᅦᅧᅨᅩᅭᅮᅲᅳᅵ", "ᆨᆩᆫᆮᆯᆷᆸᆺᆻᆼᆽᆾᆿᇀᇁᇂ"];
  var COMPAT = ["ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ", "ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅛㅜㅠㅡㅣ", "ㄱㄲㄴㄷㄹㅁㅂㅅㅆㅇㅈㅊㅋㅌㅍㅎ"];
  var NEUTRAL = { dx: 0, dy: 0, sx: 1, sy: 1 };
  var FIELDS = Object.keys(NEUTRAL);
  var GENERIC = /^(?:serif|sans-serif|monospace|system-ui|ui-\w+|fantasy|cursive|math|emoji|fangsong|initial|unset|inherit|revert|default)$/i;
  var IDENTIFIER = /^[a-z0-9][a-z0-9.-]{0,63}$/;
  var PLATES = new Map();
  var REVISIONS = new Map();
  var ATTACHED = new WeakMap();
  var LISTENERS = new WeakMap();
  var DOCUMENTS = new WeakMap();
  var CLIENTS = new Set();

  function fail(path, detail) {
    var error = new TypeError("font-kku-device " + path + " — " + detail);
    error.path = path;
    error.code = "DEVICE_FIT_INVALID";
    throw error;
  }
  function check(ok, path, detail) {
    if (!ok) { fail(path, detail || "허용한 값이 아닙니다"); }
  }
  function object(value, keys, path, required) {
    check(value && typeof value === "object" && !Array.isArray(value), path, "객체가 필요합니다");
    Object.keys(value).forEach(function (key) { check(keys.indexOf(key) >= 0, path + "." + key, "알 수 없는 항목입니다"); });
    (required || keys).forEach(function (key) { check(own(value, key), path + "." + key, "항목이 없습니다"); });
  }
  function array(value, min, max, path) {
    check(Array.isArray(value) && value.length >= min && value.length <= max, path, "목록의 길이를 확인하세요");
    for (var i = 0; i < value.length; i++) { check(own(value, i), path, "빈 항목이 있습니다"); }
  }
  function identifier(value, path) {
    check(typeof value === "string" && IDENTIFIER.test(value), path, "이름이나 판을 확인하세요");
  }
  function label(value, path) {
    check(typeof value === "string" && value.trim() && value.length <= 128 && !/[\x00-\x1f<>]/.test(value), path);
  }
  function family(value, path) {
    check(typeof value === "string" && value.length <= 96 && value.trim() === value &&
      /^[a-zA-Z0-9가-힣][a-zA-Z0-9가-힣 ._-]*$/.test(value) && !GENERIC.test(value), path, "한 서체의 이름이 필요합니다");
  }
  function unique(values, path) {
    check(new Set(values).size === values.length, path, "같은 값이 두 번 들어 있습니다");
  }
  function stable(value) {
    if (Array.isArray(value)) { return "[" + value.map(stable).join(",") + "]"; }
    if (value && typeof value === "object") {
      return "{" + Object.keys(value).sort().map(function (key) {
        return JSON.stringify(key) + ":" + stable(value[key]);
      }).join(",") + "}";
    }
    return JSON.stringify(value);
  }
  function copy(value) { return JSON.parse(JSON.stringify(value)); }
  // 원본 표의 변경을 알아채는 표식. 같은 ID·판의 교체는 표식과 별도로 내용 전체를 비교한다.
  function marker(str) {
    var hash = 2166136261;
    for (var i = 0; i < str.length; i++) { hash = Math.imul(hash ^ str.charCodeAt(i), 16777619); }
    return "fit-1-" + ("0000000" + (hash >>> 0).toString(16)).slice(-8);
  }
  function reference(profile) {
    link("layout.profile");
    check(typeof profile === "string" && own(runtime.layoutProfiles, profile), "layout.profile", "코어에 없는 배치판입니다");
    return { profile: profile, revision: runtime.layoutProfiles[profile].revision,
      basis: marker(stable(JSON.parse(bridge.reference(profile)))) };
  }
  function ref(value) { return { id: value.id, revision: value.revision }; }
  function key(value) { return value.id + "@" + value.revision; }
  function uniqueRefs(refs) {
    array(refs, 0, 4, "refs");
    var ids = refs.map(function (entry) {
      object(entry, ["id", "revision"], "refs");
      identifier(entry.id, "id");
      identifier(entry.revision, "revision");
      return entry.id;
    });
    unique(ids, "refs");
    return refs.map(ref);
  }
  function matches(match, part, layoutCase) {
    return match.role === part.role && (!match.jamo || match.jamo === part.jamo) &&
      (!match.drawn || match.drawn === part.drawn) && (!match.case || match.case === layoutCase) &&
      (!match.jamos || match.jamos.indexOf(part.jamo) >= 0);
  }
  function validMatch(match, path) {
    var index = ROLES.indexOf(match.role);
    check(index >= 0, path + ".role");
    if (own(match, "jamo")) {
      check(typeof match.jamo === "string" && match.jamo.length === 1 && JAMO[index].indexOf(match.jamo) >= 0, path + ".jamo");
    }
    if (own(match, "jamos")) {
      check(!own(match, "jamo"), path + ".jamos");
      array(match.jamos, 2, JAMO[index].length, path + ".jamos");
      unique(match.jamos, path + ".jamos");
      match.jamos.forEach(function (j) { validMatch({ role: match.role, jamo: j }, path + ".jamos"); });
    }
    if (own(match, "drawn")) {
      check(match.jamo && (match.drawn === match.jamo || match.drawn === COMPAT[index][JAMO[index].indexOf(match.jamo)]), path + ".drawn");
    }
    if (own(match, "case")) { check(CASES.indexOf(match.case) >= 0, path + ".case"); }
  }
  function ruleSet(rules, experiment) {
    array(rules, 0, 512, "rules");
    rules.forEach(function (rule, index) {
      var path = "rules[" + index + "]";
      object(rule, ["id", "match", "adjust", "reason"], path, experiment ? ["id", "match", "adjust"] : undefined);
      identifier(rule.id, path + ".id");
      if (!experiment || own(rule, "reason")) { label(rule.reason, path + ".reason"); }
      object(rule.match, ["role", "jamo", "jamos", "drawn", "case"], path + ".match", ["role"]);
      validMatch(rule.match, path + ".match");
      object(rule.adjust, FIELDS, path + ".adjust", []);
      check(Object.keys(rule.adjust).length, path + ".adjust");
      Object.keys(rule.adjust).forEach(function (name) {
        var x = rule.adjust[name], scale = NEUTRAL[name] === 1;
        check(Number.isFinite(x) && (scale ? x >= 0.8 && x <= 1.2 : Math.abs(x) <= 0.1), path + ".adjust." + name);
      });
    });
    unique(rules.map(function (r) { return r.id; }), "rules");
    return rules;
  }
  function rank(rule) {
    return (rule.match.case ? 4 : 0) + (rule.match.jamo ? 2 : rule.match.jamos ? 1 : 0) + (rule.match.drawn ? 1 : 0);
  }
  function adjustment(rules, part, layoutCase, used) {
    var values = Object.assign({}, NEUTRAL);
    var owner = {};
    rules.filter(function (rule) { return matches(rule.match, part, layoutCase); })
      .sort(function (a, b) { return rank(a) - rank(b); })
      .forEach(function (rule) {
        if (used) { used.add(rule.id); }
        Object.keys(rule.adjust).forEach(function (property) {
          var previous = owner[property];
          if (previous && rank(previous) === rank(rule) && values[property] !== rule.adjust[property]) {
            fail("rules", previous.id + " · " + rule.id + " — " + property + " 값이 충돌합니다");
          }
          owner[property] = rule;
          values[property] = rule.adjust[property];
        });
      });
    var ids = new Set(Object.keys(owner).map(function (k) { return owner[k].id; }));
    return { rules: Array.from(ids), adjust: FIELDS.some(function (k) { return values[k] !== NEUTRAL[k]; }) ? values : null };
  }
  function target(box, delta) {
    if (!delta) { return box; }
    var cx = (box[0] + box[2]) / 2 + delta.dx, cy = (box[1] + box[3]) / 2 + delta.dy;
    var halfW = (box[2] - box[0]) * delta.sx / 2, halfH = (box[3] - box[1]) * delta.sy / 2;
    var next = [cx - halfW, cy - halfH, cx + halfW, cy + halfH];
    return next.every(Number.isFinite) && next[0] >= 0 && next[1] >= 0 && next[2] <= 1 && next[3] <= 1 &&
      next[2] > next[0] && next[3] > next[1] ? next : null;
  }
  function coverageKey(part) { return [part.role, part.jamo, part.drawn].join("/"); }
  function inCase(entry, layoutCase) {
    if (entry.role === "jong-main") { return /:single$/.test(layoutCase); }
    if (entry.role === "jung-main") { return /^bottom/.test(layoutCase) === /[ᅩᅭᅮᅲᅳ]/.test(entry.jamo); }
    return true;
  }
  // 100px 기준 잉크의 좌·상·우·하, 픽셀 수와 전진폭(1/100 px). 빈 상자나 전부 허용하는 구간은 거절한다.
  function ranges(value, path) {
    array(value, 6, 6, path);
    var limits = [[-40, 159, 12], [-140, 59, 12], [-39, 160, 12], [-139, 60, 12], [1, 40000, 1400], [0, 20000, 600]];
    value.forEach(function (pair, index) {
      array(pair, 2, 2, path);
      var range = limits[index];
      check(pair.every(Number.isInteger) && pair[0] >= range[0] && pair[1] <= range[1] &&
        pair[1] >= pair[0] && pair[1] - pair[0] <= range[2], path);
    });
    check(value[0][1] < value[2][0] && value[1][1] < value[3][0], path, "빈 잉크 영역입니다");
  }
  function compile(input) {
    object(input, ["schema", "id", "revision", "label", "source", "layout", "baseFit", "depth", "sizes",
      "cases", "coverage", "rules", "evidence"], "table");
    check(input.schema === 1, "schema");
    identifier(input.id, "id");
    identifier(input.revision, "revision");
    label(input.label, "label");
    check(input.baseFit === "current" || input.baseFit === "weight", "baseFit");
    var source = input.source;
    object(source, ["request", "aliases", "local", "weight", "measuredWeight", "style", "stretch"], "source");
    family(source.request, "source.request");
    array(source.aliases, 0, 3, "source.aliases");
    array(source.local, 1, 4, "source.local");
    source.aliases.concat(source.local).forEach(function (name) { family(name, "source.local"); });
    unique([source.request].concat(source.aliases).map(lower), "source.aliases");
    unique(source.local.map(lower), "source.local");
    check(Number.isInteger(source.weight) && source.weight >= 100 && source.weight <= 900 &&
      Number.isInteger(source.measuredWeight) && source.measuredWeight >= 100 && source.measuredWeight <= 900 &&
      source.style === "normal" && source.stretch === "normal", "source");
    object(input.layout, ["profile", "revision", "basis"], "layout");
    var layout = reference(input.layout.profile);
    check(layout.profile === "sebul-cases-v1" && stable(input.layout) === stable(layout), "layout", "배치판이나 표준 상자가 다릅니다");
    object(input.depth, ["vowel", "coda"], "depth");
    check(input.depth.vowel === "split" && input.depth.coda === "whole", "depth");
    array(input.sizes, 1, 64, "sizes");
    unique(input.sizes, "sizes");
    input.sizes.forEach(function (size) { check(Number.isFinite(size) && size >= 1 && size <= 1024, "sizes"); });
    array(input.cases, 1, 4, "cases");
    unique(input.cases, "cases");
    input.cases.forEach(function (item) { check(CASES.indexOf(item) >= 0, "cases"); });
    var evidence = input.evidence;
    object(evidence, ["review", "controls", "scope", "recheck", "approved", "method"], "evidence");
    identifier(evidence.review, "evidence.review");
    ["controls", "scope", "recheck"].forEach(function (k) { label(evidence[k], "evidence." + k); });
    check(evidence.approved === true && evidence.method === "ink-100-v1", "evidence", "검수와 측정 방법을 확인하세요");
    array(input.coverage, 2, 98, "coverage");
    var rules = ruleSet(input.rules, false);
    var used = new Set(), coverage = new Map();
    input.coverage.forEach(function (part, index) {
      var path = "coverage[" + index + "]";
      object(part, ["role", "jamo", "drawn", "ranges", "cases"], path, ["role", "jamo", "drawn", "ranges"]);
      validMatch(part, path);
      if (own(part, "cases")) {
        array(part.cases, 1, input.cases.length, path + ".cases");
        unique(part.cases, path + ".cases");
        part.cases.forEach(function (c) { check(input.cases.indexOf(c) >= 0 && inCase(part, c), path + ".cases"); });
      }
      ranges(part.ranges, path + ".ranges");
      var code = coverageKey(part);
      check(!coverage.has(code), path, "중복된 표시 문자와 역할입니다");
      var row = { ranges: part.ranges, choices: {} };
      (part.cases || input.cases).forEach(function (layoutCase) {
        if (inCase(part, layoutCase)) { row.choices[layoutCase] = adjustment(rules, part, layoutCase, used); }
      });
      check(Object.keys(row.choices).length, path, "검수한 짜임에서 쓸 수 없습니다");
      coverage.set(code, row);
    });
    input.cases.forEach(function (layoutCase) {
      ROLES.slice(0, /:single$/.test(layoutCase) ? 3 : 2).forEach(function (role) {
        check(input.coverage.some(function (part) { return part.role === role && coverage.get(coverageKey(part)).choices[layoutCase]; }),
          "coverage", layoutCase + "의 " + role + " 검수 범위가 없습니다");
      });
    });
    rules.forEach(function (rule) { check(used.has(rule.id), "rules", rule.id + "에 맞는 검수 대상이 없습니다"); });
    return { table: input, coverage: coverage, names: [source.request].concat(source.aliases).map(lower) };
  }
  function validate(table) {
    try { compile(table); return { ok: true, errors: [] }; }
    catch (error) { return { ok: false, errors: [{ path: error.path || "table", message: error.message }] }; }
  }


  // 같은 판을 지우고 다시 쓸 때에도 이름만 남기고 다른 규칙을 넣을 수 없다.
  function notify(refKey) {
    CLIENTS.forEach(function (handle) {
      var job = handle.deref();
      if (!job) { CLIENTS.delete(handle); }
      else if (job.refs.some(function (r) { return key(r) === refKey; })) { update(job); }
    });
  }
  function register(table) {
    var checked = compile(table);
    var id = key(checked.table);
    check(!PLATES.has(id), "id", "이미 등록된 보정판입니다");
    var exact = stable(table);
    check(!REVISIONS.has(id) || REVISIONS.get(id) === exact, "revision", "이미 사용한 판입니다. 새 판을 정하세요");
    var saved = compile(JSON.parse(exact));
    REVISIONS.set(id, exact);
    PLATES.set(id, saved);
    notify(id);
    return ref(saved.table);
  }
  function unregister(id, revision) {
    identifier(id, "id");
    identifier(revision, "revision");
    var name = key({ id: id, revision: revision });
    if (!PLATES.delete(name)) { return false; }
    notify(name);
    return true;
  }
  function table(id, revision) {
    var found = PLATES.get(key({ id: id, revision: revision }));
    return found ? copy(found.table) : null;
  }
  function list() {
    return Array.from(PLATES.values(), function (entry) {
      var t = entry.table;
      return copy({ id: t.id, revision: t.revision, label: t.label, source: t.source, layout: t.layout,
        depth: t.depth, sizes: t.sizes, cases: t.cases, baseFit: t.baseFit });
    });
  }

  function lower(name) { return name.trim().replace(/^(['"])(.*)\1$/, "$2").toLowerCase(); }
  function names(familyName) { return String(familyName || "").split(",").map(lower); }
  function weight(value) { return value === "bold" ? 700 : value === "normal" ? 400 : Number(value) || 0; }
  function same(a, b) { return Boolean(a && b && a.length === b.length && a.every(function (v, i) { return v === b[i]; })); }
  function supports(row, point) {
    return Boolean(point && row && row.ranges.every(function (pair, i) { return point[i] >= pair[0] && point[i] <= pair[1]; }));
  }
  function context(doc, epoch) {
    var cache = DOCUMENTS.get(doc);
    if (!cache || cache.epoch !== epoch) {
      cache = { doc: doc, epoch: epoch, faces: new Map(), samples: new Map() };
      DOCUMENTS.set(doc, cache);
    }
    return cache;
  }
  function save(map, id, value, limit) {
    if (map.size >= limit) { map.delete(map.keys().next().value); }
    map.set(id, value);
    return value;
  }
  // 측정값은 현재 문서에서만 쓴다. 조합용과 호환 낱자 중 이미 화면에 고른 문자만 다시 그린다.
  function ink(ctx, familyName, w, glyph) {
    ctx.clearRect(0, 0, 200, 200);
    ctx.font = w + " 100px " + familyName;
    ctx.textBaseline = "alphabetic";
    ctx.fillText(glyph, 40, 140);
    var pixels = ctx.getImageData(0, 0, 200, 200).data;
    var l = 200, t = 200, r = 0, b = 0, count = 0;
    for (var y = 0; y < 200; y++) {
      for (var x = 0; x < 200; x++) {
        if (pixels[(y * 200 + x) * 4 + 3] >= 128) {
          l = Math.min(l, x);
          t = Math.min(t, y);
          r = Math.max(r, x + 1);
          b = y + 1;
          count++;
        }
      }
    }
    if (!count || l <= 0 || t <= 0 || r >= 200 || b >= 200 || r - l <= 1 || b - t <= 1) { return null; }
    return [l - 40, t - 140, r - 40, b - 140, count, Math.round(ctx.measureText(glyph).width * 100)];
  }
  function sampleKey(familyName, w, glyph) { return [familyName, w, glyph].join("\u0000"); }
  function sample(cache, familyName, w, glyph, face) {
    var id = sampleKey(familyName, w, glyph);
    if (cache.samples.has(id)) { return cache.samples.get(id); }
    var result = null;
    var attached = false;
    try {
      if (!cache.ctx) {
        var canvas = cache.doc.createElement("canvas");
        canvas.width = canvas.height = 200;
        cache.ctx = canvas.getContext("2d", { willReadFrequently: true });
      }
      if (face) {
        cache.doc.fonts.add(face);
        attached = true;
      }
      if (cache.ctx) {
        var first = ink(cache.ctx, familyName, w, glyph);
        if (first && same(first, ink(cache.ctx, familyName, w, glyph))) { result = first; }
      }
    } catch (_error) {
      result = null;
    } finally {
      if (attached) { cache.doc.fonts.delete(face); }
    }
    return save(cache.samples, id, result, 768);
  }
  var localIndex = 0;
  function localCheck(cache, sources, request) {
    var aliases = [];
    sources.forEach(function (plate) {
      plate.table.source.local.forEach(function (n) { aliases.push("local(" + JSON.stringify(n) + ")"); });
    });
    var src = aliases.join(", ");
    var id = request.weight + ":" + src;
    if (cache.faces.has(id)) { return cache.faces.get(id); }
    var record = { status: "pending", family: "FkkReviewOnly" + (++localIndex) };
    save(cache.faces, id, record, 32);
    var doc = cache.doc, view = doc.defaultView;
    try {
      var face = new view.FontFace(record.family, src, { weight: String(request.weight), style: "normal", stretch: "normal" });
      // 먼저 문서 밖에서 로드한다. 실패·접근 거절·시간 초과를 다음 후보를 쓸 근거로 삼지 않는다.
      record.promise = new Promise(function (resolve) {
        var finished = false;
        function settle(ok) {
          if (finished) { return; }
          finished = true;
          view.clearTimeout(timer);
          record.status = ok ? "ready" : "local";
          if (ok) { record.face = face; }
          resolve();
        }
        var timer = view.setTimeout(function () { settle(false); }, 4000);
        try { face.load().then(function () { settle(face.status === "loaded"); }, function () { settle(false); }); }
        catch (_error) { settle(false); }
      });
    } catch (_error) { record.status = "local"; }
    return record;
  }
  function awaitFace(run, record) {
    if (record.status === "pending") { run.pending.add(record.promise); }
    return record.status;
  }
  function orderedSources(plates, familyName) {
    var stack = names(familyName), i = 0, seen = new Set();
    return plates.every(function (plate) {
      if (plate.names.indexOf(stack[i]) < 0 || plate.names.some(function (name) { return seen.has(name); })) { return false; }
      plate.names.forEach(function (name) { seen.add(name); });
      do { i++; } while (plate.names.indexOf(stack[i]) >= 0);
      return true;
    });
  }
  function sameNameFace(doc, plates) {
    if (!doc.fonts || typeof doc.fonts.forEach !== "function" || !doc.fonts.add || !doc.fonts.delete) { return "local"; }
    var issue = "";
    doc.fonts.forEach(function (face) {
      if (plates.some(function (plate) { return plate.names.indexOf(lower(face.family)) >= 0; })) {
        issue = face.status === "loading" ? "pending" : "ambiguous";
      }
    });
    return issue;
  }
  function condition(run, glyph, plate) {
    var t = plate.table;
    if (run.input.layout !== t.layout.profile) { return "layout"; }
    if (run.input.depth.vowel !== t.depth.vowel || run.input.depth.coda !== t.depth.coda) { return "depth"; }
    if (t.sizes.indexOf(run.size) < 0) { return "size"; }
    if (t.cases.indexOf(glyph.case) < 0) { return "unsupported"; }
    if (glyph.parts.some(function (p) { return p.weight !== t.source.weight || p.measuredWeight !== t.source.measuredWeight; })) {
      return "weight";
    }
    return "";
  }
  function verifyPlate(run, glyph, parts) {
    var plates = run.plates, rows = [], stop;
    for (var i = 0; i < plates.length; i++) {
      stop = condition(run, glyph, plates[i]);
      if (stop) { break; }
      var map = plates[i].coverage;
      var row = glyph.parts.map(function (p) { return map.get(coverageKey(p)); });
      if (row.some(function (r) { return !r || !r.choices[glyph.case]; })) { stop = "unsupported"; break; }
      rows.push(row);
    }
    if (!rows.length) { return { reason: stop }; }
    // 새 자모는 공통 결과를 먼저 내보낸 뒤 잰다. 같은 글자를 다시 쓸 때는 추가 프레임을 기다리지 않는다.
    if (!run.measure && glyph.parts.some(function (p) {
      return !run.cache.samples.has(sampleKey(run.input.family, p.weight, p.drawn));
    })) {
      run.cold = true;
      return { reason: "pending" };
    }
    var points = glyph.parts.map(function (p) { return sample(run.cache, run.input.family, p.weight, p.drawn); });
    if (points.indexOf(null) >= 0) { return { reason: "unmeasured" }; }
    // 같은 음절에서 여러 서체가 겹치거나, 일부만 범위에 들어오면 어느 쪽도 적용하지 않는다.
    var pick = -1;
    for (var n = 0; n < rows.length; n++) {
      var count = rows[n].filter(function (v, j) { return supports(v, points[j]); }).length;
      if (count && (count !== parts.length || pick !== -1)) { return { reason: "ambiguous" }; }
      if (count) { pick = n; }
    }
    if (pick < 0) { return { reason: stop || "outside" }; }
    var chosen = plates[pick], request = chosen.table.source;
    // 앞에서부터 고른 로컬 한 벌과 후보 자체의 결과가 모두 화면과 일치해야 한다.
    // 앞선 자료가 불분명하면 여기까지 오지 않는다. 첫 후보가 맞으면 뒤의 이름을 불러오지 않는다.
    var ordered = localCheck(run.cache, plates.slice(0, pick + 1), request);
    var status = awaitFace(run, ordered);
    if (status !== "ready") { return { reason: status }; }
    for (var pass = 0; pass < (pick ? 2 : 1); pass++) {
      var local = pass ? localCheck(run.cache, [chosen], request) : ordered;
      status = awaitFace(run, local);
      if (status !== "ready") { return { reason: status }; }
      for (var k = 0; k < parts.length; k++) {
        var observed = sample(run.cache, local.family, request.weight, glyph.parts[k].drawn, local.face);
        if (!observed) { return { reason: "unmeasured" }; }
        if (!same(observed, points[k])) { return { reason: "ambiguous" }; }
      }
    }
    return { plate: chosen, choices: rows[pick].map(function (r) { return r.choices[glyph.case]; }) };
  }


  function readPart(run, node) {
    var input = run.input.read(node);
    var style = run.view.getComputedStyle(node, "::before");
    var content = (style.content || "").replace(/^(['"])(.*)\1$/, "$2");
    var record = { role: node.dataset.fyRole, jamo: node.dataset.jamo, drawn: content.length === 1 ? content : null,
      weight: weight(style.fontWeight), measuredWeight: input ? weight(input.weight) : null, adjust: null, rules: [] };
    var reason = "";
    if (!run.input.plain || node.hasAttribute("data-fy-leaves") || node.hasAttribute("data-fy-glyph-mapped") ||
        node.hasAttribute("data-fy-glyph-status") || node.querySelector('[part="leaf"]')) { reason = "unsupported"; }
    else if (!input || !input.box || !record.drawn) { reason = "unmeasured"; }
    else if (input.glyph !== content || !same(names(style.fontFamily), run.stack)) { reason = "source"; }
    else if (style.fontStyle !== "normal" || ["normal", "100%"].indexOf(style.fontStretch) < 0 ||
      [style.fontVariationSettings, style.fontFeatureSettings, style.fontVariantCaps].some(function (v) { return v && v !== "normal"; })) {
      reason = "style";
    }
    return { node: node, input: input, record: record, reason: reason };
  }
  function result(glyph, reason) {
    glyph.status = reason === "unmeasured" ? "unavailable" : reason === "pending" ? "pending" : "common";
    glyph.reason = reason;
    return glyph;
  }
  function planGlyph(run, cell) {
    var parts = Array.from(cell.querySelectorAll('[part~="jamo"]'), function (node) { return readPart(run, node); });
    var glyph = { index: Number(cell.dataset.glyphIndex), source: cell.dataset.source, case: cell.dataset.layoutKey,
      status: "common", reason: "ready", ref: null, parts: parts.map(function (p) { return p.record; }) };
    if (CASES.indexOf(glyph.case) < 0 || !/^[가-힣]$/.test(glyph.source)) { return result(glyph, "unsupported"); }
    var expected = runtime.decomposeGlyph(glyph.source);
    if (!expected.topology || expected.topology.placementKey !== glyph.case ||
        parts.length !== (/:single$/.test(glyph.case) ? 3 : 2)) { return result(glyph, "unsupported"); }
    var jamo = expected.sourceJamo;
    var chars = [jamo.choseong, jamo.jungseong, jamo.jongseong];
    for (var p = 0; p < parts.length; p++) {
      if (parts[p].record.role !== ROLES[p] || parts[p].record.jamo !== chars[p]) { return result(glyph, "unsupported"); }
      if (parts[p].reason) { return result(glyph, parts[p].reason); }
    }
    if (run.reason) { return result(glyph, run.reason); }
    var trial = run.job.trial, picked;
    if (trial && trial.mode === "current") { return result(glyph, "ready"); }
    if (!trial) {
      if (!run.plates.length) { return result(glyph, "ready"); }
      picked = verifyPlate(run, glyph, parts);
      if (picked.reason) { return result(glyph, picked.reason); }
    }
    var mode = trial ? trial.mode : picked.plate.table.baseFit;
    var byWeight = mode === "weight" || mode === "weight-adjustment";
    var changes = [], resolved = [];
    for (var i = 0; i < parts.length; i++) {
      var part = parts[i], info = part.input;
      var correction = trial ? adjustment(trial.rules, part.record, glyph.case) : picked.choices[i];
      var goal = target(info.target, correction.adjust);
      if (!goal) { return result(glyph, "bounds"); }
      var box = byWeight ? info.measure(part.record.weight) : info.box;
      if (!box) { return result(glyph, "unmeasured"); }
      resolved.push(correction);
      if (correction.adjust || box !== info.box || mode === "contain") {
        changes.push({ part: part, box: box, goal: goal, contain: mode === "contain" });
      }
    }
    // 자모 하나라도 실패하면 위에서 끝나므로, 여기에는 온전한 한 음절의 일감만 들어간다.
    changes.forEach(function (change) { run.changes.push(change); });
    parts.forEach(function (entry, index) {
      entry.record.rules = resolved[index].rules;
      entry.record.adjust = resolved[index].adjust;
      if (byWeight) { entry.record.measuredWeight = entry.record.weight; }
    });
    glyph.ref = trial ? null : ref(picked.plate.table);
    glyph.status = changes.length ? "applied" : "unchanged";
    glyph.reason = trial ? "preview" : "ready";
    return glyph;
  }
  var FIT_VARS = ["--fy-face-size", "--fy-face-scale-x", "--fy-face-scale-y", "--fy-face-x", "--fy-face-y"];
  function values(node) { return FIT_VARS.map(function (v) { return node.style.getPropertyValue(v); }); }
  function undo(node, change) {
    if (!same(change.after, values(node))) { return; }
    FIT_VARS.forEach(function (name, i) { node.style.setProperty(name, change.before[i]); });
  }
  function commit(job, changes) {
    var next = new Map();
    changes.forEach(function (change) {
      var node = change.part.node;
      var prev = job.writes.get(node);
      var observed = values(node);
      var intact = prev && same(observed, prev.after);
      var signature = [change.box, change.goal, change.contain].join("/");
      if (intact && signature === prev.signature) {
        next.set(node, prev);
      } else {
        var before = intact ? prev.before : observed;
        change.part.input.fit(change.box, change.goal, change.contain);
        next.set(node, { before: before, after: values(node), signature: signature });
      }
    });
    job.writes.forEach(function (entry, node) { if (!next.has(node)) { undo(node, entry); } });
    job.writes = next;
  }
  function blank(refs, status, reason, trial) {
    return { status: status, reason: reason, refs: refs, preview: Boolean(trial), glyphs: [] };
  }
  function process(job, measure) {
    var host = job.host, input = bridge.input(host), doc = host.ownerDocument;
    var report = blank(job.refs, "common", "material", job.trial);
    var run = { job: job, input: input, report: report, measure: measure, changes: [], pending: new Set(), reason: "", view: doc.defaultView };
    if (!host.isConnected || !run.view || !input || !host.getClientRects().length) {
      report.status = "pending"; report.reason = "hidden";
      return run;
    }
    if (!input.device || !input.standard) { return run; }
    run.size = parseFloat(run.view.getComputedStyle(host).fontSize);
    if (!(run.size > 0)) { report.status = "pending"; report.reason = "hidden"; return run; }
    run.stack = names(input.family);
    run.plates = job.refs.map(function (r) { return PLATES.get(key(r)); });
    if (run.plates.length) {
      if (run.plates.indexOf(undefined) >= 0) { run.reason = "missing-table"; }
      else if (!orderedSources(run.plates, input.family)) { run.reason = "source"; }
      else { run.reason = sameNameFace(doc, run.plates); }
      if (run.reason === "pending" && doc.fonts.ready) { run.pending.add(doc.fonts.ready); }
      if (!run.reason) { run.cache = context(doc, input.epoch); }
    }
    report.glyphs = Array.from(input.root.querySelectorAll('[part~="glyph"][data-hangul="true"]'), function (cell) {
      return planGlyph(run, cell);
    });
    if (!report.glyphs.length) { report.reason = "unsupported"; }
    else {
      var current = report.glyphs[0];
      report.status = report.glyphs.every(function (g) { return g.status === current.status; }) ? current.status : "partial";
      report.reason = report.glyphs.every(function (g) { return g.reason === current.reason; }) ? current.reason : "mixed";
    }
    return run;
  }
  function schedule(job) {
    if (job.queued || ATTACHED.get(job.host) !== job) { return; }
    job.queued = true;
    Promise.resolve().then(function () {
      job.queued = false;
      if (ATTACHED.get(job.host) === job) { update(job); }
    });
  }
  function publish(job, next) {
    var listeners = LISTENERS.get(job.host);
    if (listeners && listeners.size && JSON.stringify(job.report) === JSON.stringify(next)) { return; }
    job.report = next;
    if (!listeners || !listeners.size) { return; }
    Promise.resolve().then(function () {
      if (ATTACHED.get(job.host) !== job || next !== job.report) { return; }
      listeners.forEach(function (fn) { fn(copy(next)); });
    });
  }
  function afterPaint(job, view) {
    if (job.paint || job.task) { return; }
    job.paint = view.requestAnimationFrame(function () {
      job.paint = null;
      job.task = view.setTimeout(function () {
        job.task = null;
        if (ATTACHED.get(job.host) === job) { update(job, true); }
      }, 0);
    });
  }
  function disconnect(job) {
    if (job.doc && job.doc.defaultView) {
      if (job.paint) { job.doc.defaultView.cancelAnimationFrame(job.paint); }
      if (job.task) { job.doc.defaultView.clearTimeout(job.task); }
    }
    job.paint = job.task = null;
    if (job.frame && job.doc && job.doc.defaultView) {
      job.doc.defaultView.cancelAnimationFrame(job.frame);
      job.frame = null;
    }
    if (job.resize) { job.resize.disconnect(); job.resize = null; }
    if (job.mutations) { job.mutations.disconnect(); job.mutations = null; }
    job.observed = null;
    job.parents = null;
  }
  function ancestors(host) {
    var parents = [];
    for (var p = host.parentNode || host.host; p; p = p.parentNode || p.host) { parents.push(p); }
    return parents;
  }
  function observe(job, input) {
    var host = job.host;
    var first = input && input.root.querySelector('[part~="glyph"]');
    var node = first || host;
    var view = host.ownerDocument.defaultView;
    if (job.observed === node && job.doc === host.ownerDocument && same(job.parents, ancestors(host)) &&
        job.connected === host.isConnected) { return; }
    disconnect(job);
    if (!view) { return; }
    job.observed = node;
    job.doc = host.ownerDocument;
    job.parents = ancestors(host);
    job.connected = host.isConnected;
    if (view.ResizeObserver) {
      // 관찰한 프레임 안에서 상자를 다시 쓰면 WebKit의 크기 관찰 고리가 생긴다.
      job.resize = new view.ResizeObserver(function () {
        if (job.frame || job.observed !== node) { return; }
        job.frame = view.requestAnimationFrame(function () { job.frame = null; schedule(job); });
      });
      job.resize.observe(node);
    }
    if (view.MutationObserver && host.isConnected) {
      // 숨긴 요소를 통째로 떼면 크기 알림이 없을 수 있다. 조상이 바뀔 때만 연결을
      // 다시 확인해 이전 문서에서 이 요소를 잡고 있던 관찰자도 바로 정리한다.
      job.mutations = new view.MutationObserver(function (records) {
        if (records.some(function (r) { return r.type === "attributes"; }) ||
            host.isConnected !== job.connected || !same(job.parents, ancestors(host))) { schedule(job); }
      });
      if (input) {
        job.mutations.observe(input.root, { subtree: true, attributes: true,
          attributeFilter: ["class", "style", "hidden", "data-fy-glyph-status", "data-fy-glyph-mapped"] });
      }
      job.mutations.observe(host, { attributes: true, attributeFilter: ["class", "style", "hidden"] });
      job.parents.forEach(function (parent) {
        job.mutations.observe(parent, parent.nodeType !== 1 ? { childList: true } :
          { childList: true, attributes: true, attributeFilter: ["class", "style", "hidden"] });
      });
    }
  }
  function update(job, measure) {
    if (ATTACHED.get(job.host) !== job || job.busy) { return; }
    job.busy = true;
    var turn = ++job.turn;
    try {
      var run = process(job, measure);
      commit(job, run.changes);
      // 위에서 이미 읽은 상태와 방금 쓴 맞춤값은 같은 회차에 다시 읽지 않는다.
      if (job.mutations) { job.mutations.takeRecords(); }
      observe(job, run.input);
      publish(job, run.report);
      if (run.cold) { afterPaint(job, run.view); }
      if (run.pending.size) {
        Promise.all(Array.from(run.pending)).then(function () {
          if (turn === job.turn) { schedule(job); }
        }, function () {
          if (turn === job.turn) { schedule(job); }
        });
      }
    } catch (_error) {
      commit(job, []);
      publish(job, blank(job.refs, "unavailable", "unmeasured", job.trial));
    } finally {
      job.busy = false;
    }
  }
  function inspect(host) {
    var job = ATTACHED.get(host);
    return job ? copy(job.report) : blank([], "off", "off");
  }
  function refresh(host, options) {
    var job = ATTACHED.get(host);
    if (job) {
      if (options && options.retry === true) { DOCUMENTS.delete(host.ownerDocument); }
      update(job);
    }
    return inspect(host);
  }
  function subscribe(host, fn) {
    check(host && host.nodeType === 1 && typeof fn === "function", "subscribe");
    var listeners = LISTENERS.get(host);
    if (!listeners) { listeners = new Set(); LISTENERS.set(host, listeners); }
    listeners.add(fn);
    return function () { listeners.delete(fn); };
  }
  function detach(host) {
    var job = ATTACHED.get(host);
    if (job) {
      ATTACHED.delete(host);
      bridge.observe(host, null);
      CLIENTS.delete(job.handle);
      disconnect(job);
      commit(job, []);
    }
    return inspect(host);
  }
  function bind(host, refs, trial) {
    link("host");
    check(host && host.nodeType === 1 && host.ownerDocument, "host", "문서의 요소가 필요합니다");
    var job = ATTACHED.get(host);
    if (job && stable(job.refs) === stable(refs) && stable(job.trial) === stable(trial)) { return refresh(host); }
    if (job) { detach(host); }
    job = { host: host, refs: refs, trial: trial, writes: new Map(), turn: 0, report: blank(refs, "off", "off", trial) };
    ATTACHED.set(host, job);
    if (refs.length) {
      job.handle = typeof WeakRef === "function" ? new WeakRef(job) : { deref: function () { return job; } };
      CLIENTS.add(job.handle);
      if (CLIENTS.size % 128 === 0) {
        CLIENTS.forEach(function (handle) { if (!handle.deref()) { CLIENTS.delete(handle); } });
      }
    }
    bridge.observe(host, function () { update(job); });
    return refresh(host);
  }
  function attach(host, refs) {
    var valid;
    try { valid = uniqueRefs(refs); } catch (error) { detach(host); throw error; }
    return bind(host, valid, null);
  }
  // 검수자 전용 비교. 표 등록과 분리하며 자동 선택·저장·웹 묶음에 들어가지 않는다.
  function preview(host, options) {
    object(options, ["mode", "rules"], "preview", ["mode"]);
    check(["current", "weight", "adjustment", "weight-adjustment", "contain"].indexOf(options.mode) >= 0, "mode");
    var corrections = /adjustment$/.test(options.mode);
    var rules = ruleSet(own(options, "rules") ? options.rules : [], true);
    check(corrections || !rules.length, "rules", "보정 대조군에만 규칙을 지정하세요");
    // 실험도 모순된 규칙을 화면 측정 실패로 숨기지 않는다.
    if (rules.length > 1) {
      ROLES.forEach(function (role, index) {
        Array.from(JAMO[index]).forEach(function (jamo, j) {
          [jamo, COMPAT[index][j]].forEach(function (drawn) {
            var part = { role: role, jamo: jamo, drawn: drawn };
            CASES.forEach(function (c) { if (inCase(part, c)) { adjustment(rules, part, c); } });
          });
        });
      });
    }
    return bind(host, [], { mode: options.mode, rules: copy(rules) });
  }
  var api = { reference: reference, validate: validate, register: register, unregister: unregister,
    list: list, table: table, attach: attach, preview: preview, detach: detach,
    refresh: refresh, inspect: inspect, subscribe: subscribe };
  scope.FontKkuDevice = api;
  if (cjs) { module.exports = api; }
})(typeof globalThis !== "undefined" ? globalThis : this);
