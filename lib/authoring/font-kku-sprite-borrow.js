/* authoring/font-kku-sprite-borrow.js — PLAN-SOURCE-001 S6 자소판 칸 빌리기 순수 모델·안전 관문·좌표 정규화.
 *
 * 자소판(sprite sheet: 음절 1em 프리포지션 좌표)의 개별 칸을 표준 잉크 상자(sebul·gothic·jikgyeol·malang)
 * 혼합 디자인(draft-mixed)에 안전하게 빌려 오기 위한 순수 모듈이다.
 *
 * 핵심 불변식 (PLAN-SOURCE-001 materials.md §5, plan.md §2 S6, 계약 #9):
 *   1. 명시적 범위 확인 관문(hard gate): slice.boundsConfirmed !== true 이면 표준 상자 배치로
 *      렌더하지 않고 SPRITE_BOUNDS_UNCONFIRMED 로 거절 → 디자인 fallbackSources → SOURCE_MISSING.
 *      기준점·여백이 불분명한 그림은 사용자가 범위를 확인하기 전까지 원래 자소판 경로에 둔다.
 *   2. 격리된 [0, 0, 100, 100] 칸 잘라내기(아틀라스 번짐 0):
 *      - 이웃 칸 픽셀이 절대 새지 않도록 해당 칸 경계 [0, 0, 100, 100] 으로 엄격히 클립한다.
 *      - spec/sprite-layout.json 의 세로 모음(ㅏ·ㅣ 등)은 y0 = 0 이므로 bleedGuard 로 유효 잉크를
 *        잘라 내지 않고 경고로만 알린다.
 *   3. 표준 상자 정규화:
 *      - inkBox [x0, y0, x1, y1] 로 음절 프리포지션 여백을 제거하고, 의도적 여백 margin [t, r, b, l]
 *        (칸 경계 [0, 100] 안에서 클램프)과 기준점 anchor [ax, ay] (0..1), 맞춤 fit
 *        (preserve-aspect 기본 vs allow-anisotropic), 회전 rotate (-180..180) 를 목표 상자에 사상한다.
 *   4. 비파괴 되돌리기·다시 열기·드리프트 진단:
 *      - 원본 자소판 이미지·CSS·package.material 바이트를 바꾸지 않고 별도 design.json 소스로 참조한다.
 *      - 시트 누락(SPRITE_SHEET_UNAVAILABLE), 격자 불일치(SPRITE_GRID_MISMATCH),
 *        판 불일치(SPRITE_REVISION_MISMATCH) 시 저장된 slice 선언을 덮어쓰지 않고 보존한다.
 *
 * ── font-kku.js 통합용 최소 훅 계약 (S2/S4 통합 뒤 연결) ───────────────────────
 *   1) font-kku.js 에 시트 메타 등록부 추가:
 *      FontKku.registerSpriteSheet(id, { url?, cols, rows, cellPx?, width?, height?,
 *                                        paint?: "image"|"mask"|"vector", rendering?, revision?,
 *                                        hasTexture?, vectorSet? })
 *   2) planRequest 에서 source.kind === "sprite" 를 만나면:
 *      var res = FontKkuSpriteBorrow.resolveBorrowedCell(source, req, runtimeSheetRegistry, targetBox);
 *      - !res.ok → res.diagnostic 기록 후 fallbackSources → SOURCE_MISSING.
 *      - res.ok && res.nodeFace === "svg" (vector-set) → box = res.placement.cropViewBox 로 boxCell 렌더
 *        (preserveAspectRatio = res.placement.preserveAspectRatio).
 *      - res.ok && res.nodeFace === "sprite" (image|mask) → data-fy-node-face="sprite" 로 격리 칸 렌더
 *        (SVG 시트는 splitSpriteSheet 의 단일 칸 문서를 cropViewBox 로 출력, PNG 는 cellUvClip 으로 크롭,
 *         balanceElementStrokes 제외, mask 칠은 --fy-sprite-fill / currentColor 상속).
 *
 * 브라우저(window.FontKkuSpriteBorrow)와 Node(require) 공용. DOM·네트워크 의존성 없음.
 */
(function (global) {
  "use strict";

  var CONSONANTS = "ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ".split("");
  var VOWELS = "ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ".split("");
  var CODA_CLUSTERS = ["ㄳ", "ㄵ", "ㄶ", "ㄺ", "ㄻ", "ㄼ", "ㄽ", "ㄾ", "ㄿ", "ㅀ", "ㅄ"];
  var DEFAULT_COLS = 21;
  var BASE_ROWS = 6;

  var SHEET_ID_RE = /^[a-z0-9][a-z0-9-]{0,63}$/;
  var SLICE_KEY_RE = /^[\u3131-\u318e](?:@(?:cho|bar|jong|solo))?$/;
  var CELL_KEY_RE = /^r(\d+)-([\u3131-\u318e])$/;
  var UNSAFE_STRING_RE = /<script\b|url\s*\(|data:|javascript:|@(?:import|font-face)\b|[<>]/i;

  var SHEET_TYPES = Object.freeze({ profile: true, registered: true, "package-material": true, "vector-set": true });
  var PAINTS = Object.freeze({ auto: true, image: true, mask: true, vector: true });
  var RENDERINGS = Object.freeze({ auto: true, "crisp-edges": true, pixelated: true });
  var FITS = Object.freeze({ "preserve-aspect": true, "allow-anisotropic": true });
  var BOUNDS_SOURCES = Object.freeze({ "sprite-layout": true, "auto-alpha": true, "user-confirmed": true });
  var DEFAULT_BLEED_GUARD = Object.freeze({ svg: 2, vector: 2, raster: 1 });

  /* 등록된 자소판 CSS 변수 이름(spec/css-variables.json 정본) — font-kku.js / 작업실 연동용 */
  var REGISTERED_SPRITE_VARS = Object.freeze({
    url: "--fy-sprite-url",
    image: "--fy-sprite-image",
    cols: "--fy-sprite-cols",
    rows: "--fy-sprite-rows",
    paint: "--fy-sprite-paint",
    fill: "--fy-sprite-fill",
    rendering: "--fy-sprite-rendering"
  });

  var DIAGNOSTICS = Object.freeze({
    BOUNDS_UNCONFIRMED: "SPRITE_BOUNDS_UNCONFIRMED",
    CELL_MISSING: "SPRITE_CELL_MISSING",
    SHEET_UNAVAILABLE: "SPRITE_SHEET_UNAVAILABLE",
    GRID_MISMATCH: "SPRITE_GRID_MISMATCH",
    REVISION_MISMATCH: "SPRITE_REVISION_MISMATCH",
    SLICE_INVALID: "SPRITE_SLICE_INVALID",
    WARN_UNCONFIRMED: "DESIGN_SPRITE_BOUNDS_UNCONFIRMED"
  });

  function own(obj, key) {
    return Boolean(obj) && Object.prototype.hasOwnProperty.call(obj, key);
  }

  function finiteNumber(value) {
    return typeof value === "number" && Number.isFinite(value);
  }

  function round4(n) {
    return Math.round(n * 10000) / 10000;
  }

  function clamp(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
  }

  function deepClone(value) {
    return value === undefined ? undefined : JSON.parse(JSON.stringify(value));
  }

  function validBox(box, minBound, maxBound) {
    if (!Array.isArray(box) || box.length !== 4 || !box.every(finiteNumber)) {
      return false;
    }
    if (!(box[0] < box[2] && box[1] < box[3])) {
      return false;
    }
    if (minBound !== undefined && (box[0] < minBound || box[1] < minBound)) {
      return false;
    }
    if (maxBound !== undefined && (box[2] > maxBound || box[3] > maxBound)) {
      return false;
    }
    return true;
  }

  function validRect(rect) {
    return Array.isArray(rect) && rect.length === 4 && rect.every(finiteNumber) &&
      rect[0] >= 0 && rect[1] >= 0 && rect[2] > 0 && rect[3] > 0;
  }

  /* 행 번호에 해당하는 자모 표(2행 starter: 0=자음, 1=모음 / 6행·90행 system: mod 6) */
  function rowKindFor(row, totalRows) {
    var base = totalRows > BASE_ROWS ? row % BASE_ROWS : row;
    if (base === 0 || base === 2 || base === 4) { return "consonant"; }
    if (base === 1 || base === 5) { return "vowel"; }
    if (base === 3) { return "coda-cluster"; }
    return null;
  }

  function colIndexFor(kind, jamo) {
    if (kind === "consonant") { return CONSONANTS.indexOf(jamo); }
    if (kind === "vowel") { return VOWELS.indexOf(jamo); }
    if (kind === "coda-cluster") { return CODA_CLUSTERS.indexOf(jamo); }
    return -1;
  }

  /* ── 1. 칸 주소 해석 & [0, 0, 100, 100] 격리 ─────────────────────────────── */
  function parseCellKey(cellKey, grid) {
    if (typeof cellKey !== "string") { return null; }
    var match = CELL_KEY_RE.exec(cellKey);
    if (!match) { return null; }
    var row = parseInt(match[1], 10);
    var jamo = match[2];
    var cols = (grid && Number.isInteger(grid.cols) && grid.cols >= 1) ? grid.cols : DEFAULT_COLS;
    var rows = (grid && Number.isInteger(grid.rows) && grid.rows >= 1) ? grid.rows : BASE_ROWS;
    if (row < 0 || row >= rows) { return null; }
    var kind = rowKindFor(row, rows);
    if (!kind) { return null; }
    var col = colIndexFor(kind, jamo);
    if (col < 0 || col >= cols) { return null; }
    return {
      cellKey: cellKey,
      row: row,
      baseRow: rows > BASE_ROWS ? row % BASE_ROWS : row,
      col: col,
      kind: kind,
      jamo: jamo
    };
  }

  function sheetDimensions(sheetMeta) {
    var grid = (sheetMeta && sheetMeta.grid) || {
      cols: (sheetMeta && Number.isInteger(sheetMeta.cols) && sheetMeta.cols >= 1) ? sheetMeta.cols : DEFAULT_COLS,
      rows: (sheetMeta && Number.isInteger(sheetMeta.rows) && sheetMeta.rows >= 1) ? sheetMeta.rows : BASE_ROWS
    };
    var cellW = (sheetMeta && finiteNumber(sheetMeta.cellPx) && sheetMeta.cellPx > 0)
      ? sheetMeta.cellPx
      : (sheetMeta && finiteNumber(sheetMeta.width) && sheetMeta.width > 0 ? sheetMeta.width / grid.cols : 100);
    var cellH = (sheetMeta && finiteNumber(sheetMeta.cellPx) && sheetMeta.cellPx > 0)
      ? sheetMeta.cellPx
      : (sheetMeta && finiteNumber(sheetMeta.height) && sheetMeta.height > 0 ? sheetMeta.height / grid.rows : 100);
    return {
      grid: { cols: grid.cols, rows: grid.rows },
      cellW: cellW,
      cellH: cellH,
      width: round4(cellW * grid.cols),
      height: round4(cellH * grid.rows)
    };
  }

  function resolveCellRect(slice, sheetMeta) {
    if (!slice || typeof slice !== "object") { return null; }
    var dims = sheetDimensions(sheetMeta);
    var parsed = slice.cellKey ? parseCellKey(slice.cellKey, dims.grid) : null;
    if (slice.cellKey && !parsed) {
      return null;
    }
    var rect = null;
    if (slice.rect) {
      if (!validRect(slice.rect)) { return null; }
      if (slice.rect[0] + slice.rect[2] > dims.width + 1e-6 || slice.rect[1] + slice.rect[3] > dims.height + 1e-6) {
        return null;
      }
      rect = slice.rect.slice();
    } else if (parsed) {
      rect = [
        round4(parsed.col * dims.cellW),
        round4(parsed.row * dims.cellH),
        round4(dims.cellW),
        round4(dims.cellH)
      ];
    } else {
      return null;
    }
    return {
      parsed: parsed,
      rect: rect,
      sheetDimensions: dims,
      isolation: {
        clipRect: rect.slice(),
        unitBox: [0, 0, 100, 100],
        neighborSafe: true
      }
    };
  }

  function aspectAlignToken(ax, ay) {
    var xTok = ax <= 0.25 ? "xMin" : ax >= 0.75 ? "xMax" : "xMid";
    var yTok = ay <= 0.25 ? "YMin" : ay >= 0.75 ? "YMax" : "YMid";
    return xTok + yTok;
  }

  /* ── 2. 안전 관문 + 표준 상자 좌표 정규화 ──────────────────────────────── */
  function validateSliceData(slice) {
    var errors = [];
    if (!slice || typeof slice !== "object" || Array.isArray(slice)) {
      return { ok: false, errors: ["slice must be an object"] };
    }
    if (!slice.cellKey && !slice.rect) {
      errors.push("slice requires cellKey and/or rect");
    }
    if (slice.cellKey !== undefined && slice.cellKey !== null && (typeof slice.cellKey !== "string" || !CELL_KEY_RE.test(slice.cellKey))) {
      errors.push("invalid cellKey");
    }
    if (slice.rect !== undefined && slice.rect !== null && !validRect(slice.rect)) {
      errors.push("invalid rect");
    }
    if (!validBox(slice.inkBox, 0, 100)) {
      errors.push("inkBox must be [x0, y0, x1, y1] within 0..100 with positive area");
    }
    if (slice.anchor !== undefined && slice.anchor !== null) {
      if (!Array.isArray(slice.anchor) || slice.anchor.length !== 2 ||
          !slice.anchor.every(function (v) { return finiteNumber(v) && v >= 0 && v <= 1; })) {
        errors.push("anchor must be [ax, ay] within 0..1");
      }
    }
    if (slice.margin !== undefined && slice.margin !== null) {
      if (!Array.isArray(slice.margin) || slice.margin.length !== 4 ||
          !slice.margin.every(function (v) { return finiteNumber(v) && v >= 0 && v <= 100; })) {
        errors.push("margin must be [top, right, bottom, left] within 0..100");
      }
    }
    if (slice.bleedGuard !== undefined && slice.bleedGuard !== null &&
        (!finiteNumber(slice.bleedGuard) || slice.bleedGuard < 0 || slice.bleedGuard > 10)) {
      errors.push("bleedGuard must be 0..10");
    }
    if (slice.fit !== undefined && !own(FITS, slice.fit)) {
      errors.push("fit must be preserve-aspect or allow-anisotropic");
    }
    if (slice.rotate !== undefined && (!finiteNumber(slice.rotate) || slice.rotate < -180 || slice.rotate > 180)) {
      errors.push("rotate must be -180..180");
    }
    if (slice.boundsSource !== undefined && slice.boundsSource !== null && !own(BOUNDS_SOURCES, slice.boundsSource)) {
      errors.push("unknown boundsSource");
    }
    if (typeof slice.boundsConfirmed !== "boolean") {
      errors.push("boundsConfirmed must be boolean");
    }
    return { ok: errors.length === 0, errors: errors };
  }

  function normalizeSliceToBox(slice, targetBox, options) {
    var check = validateSliceData(slice);
    if (!check.ok) {
      return {
        ok: false,
        gated: false,
        diagnostic: DIAGNOSTICS.SLICE_INVALID,
        errors: check.errors,
        plan: null
      };
    }
    /* HARD RENDER GATE: 범위가 명시적으로 확인되기 전에는 절대 표준 상자에 올리지 않는다 */
    if (slice.boundsConfirmed !== true) {
      return {
        ok: false,
        gated: true,
        keepOnOriginalSprite: true,
        diagnostic: DIAGNOSTICS.BOUNDS_UNCONFIRMED,
        plan: null
      };
    }
    var target = targetBox || [0, 0, 1, 1];
    if (!validBox(target)) {
      return {
        ok: false,
        gated: false,
        diagnostic: DIAGNOSTICS.SLICE_INVALID,
        errors: ["targetBox must be [x0, y0, x1, y1] with positive area"],
        plan: null
      };
    }

    var opts = options || {};
    var ink = slice.inkBox;
    var anchor = Array.isArray(slice.anchor) ? slice.anchor : [0.5, 0.5];
    var margin = Array.isArray(slice.margin) ? slice.margin : [0, 0, 0, 0]; // [top, right, bottom, left]
    var fit = slice.fit || "preserve-aspect";
    var rotate = finiteNumber(slice.rotate) ? slice.rotate : 0;
    var isRaster = opts.isRaster === true;
    var guard = finiteNumber(slice.bleedGuard) ? slice.bleedGuard : (isRaster ? DEFAULT_BLEED_GUARD.raster : DEFAULT_BLEED_GUARD.svg);

    /* 칸 경계 [0, 100] 밖으로 절대 나가지 않도록 클램프하여 아틀라스 이웃 칸 번짐을 원천 차단.
     * 유효한 inkBox(예: ㅏ의 y0 = 0) 자체는 bleedGuard 로 깎지 않고 경고로만 남긴다. */
    var sx0 = clamp(ink[0] - margin[3], 0, 100);
    var sy0 = clamp(ink[1] - margin[0], 0, 100);
    var sx1 = clamp(ink[2] + margin[1], 0, 100);
    var sy1 = clamp(ink[3] + margin[2], 0, 100);
    var sw = sx1 - sx0;
    var sh = sy1 - sy0;
    if (!(sw > 0 && sh > 0)) {
      return {
        ok: false,
        gated: false,
        diagnostic: DIAGNOSTICS.SLICE_INVALID,
        errors: ["effective source crop has zero area"],
        plan: null
      };
    }

    var bleedWarnings = [];
    if (guard > 0) {
      if (sx0 < guard) { bleedWarnings.push({ edge: "left", value: round4(sx0), guard: guard }); }
      if (sy0 < guard) { bleedWarnings.push({ edge: "top", value: round4(sy0), guard: guard }); }
      if (100 - sx1 < guard) { bleedWarnings.push({ edge: "right", value: round4(100 - sx1), guard: guard }); }
      if (100 - sy1 < guard) { bleedWarnings.push({ edge: "bottom", value: round4(100 - sy1), guard: guard }); }
    }

    var tx0 = target[0], ty0 = target[1], tx1 = target[2], ty1 = target[3];
    var tw = tx1 - tx0;
    var th = ty1 - ty0;
    var ax = anchor[0], ay = anchor[1];

    var scaleX, scaleY, px0, py0, pw, ph, par;
    if (fit === "allow-anisotropic") {
      scaleX = tw / sw;
      scaleY = th / sh;
      px0 = tx0;
      py0 = ty0;
      pw = tw;
      ph = th;
      par = "none";
    } else {
      var uniform = Math.min(tw / sw, th / sh);
      scaleX = uniform;
      scaleY = uniform;
      pw = sw * uniform;
      ph = sh * uniform;
      /* 기준점 (ax, ay) 을 목표 상자의 같은 비율 기준점에 정렬 */
      px0 = tx0 + ax * (tw - pw);
      py0 = ty0 + ay * (th - ph);
      par = aspectAlignToken(ax, ay) + " meet";
    }

    var placedBox = [round4(px0), round4(py0), round4(px0 + pw), round4(py0 + ph)];
    var cropViewBox = [round4(sx0), round4(sy0), round4(sw), round4(sh)];
    var cellUvClip = [round4(sx0 / 100), round4(sy0 / 100), round4(sx1 / 100), round4(sy1 / 100)];
    var strippedMargins = {
      top: round4(ink[1]),
      right: round4(100 - ink[2]),
      bottom: round4(100 - ink[3]),
      left: round4(ink[0])
    };

    return {
      ok: true,
      gated: false,
      diagnostic: null,
      plan: {
        fit: fit,
        rotate: rotate,
        anchor: [ax, ay],
        margin: margin.slice(),
        cropViewBox: cropViewBox,
        cellUvClip: cellUvClip,
        placedBox: placedBox,
        targetBox: target.slice(),
        scale: [round4(scaleX), round4(scaleY)],
        transformOrigin: [round4(ax * 100), round4(ay * 100)],
        preserveAspectRatio: par,
        strippedMargins: strippedMargins,
        bleedWarnings: bleedWarnings
      }
    };
  }

  /* ── 3. 범위 자동 제안(spec/sprite-layout.json · 알파 픽셀 측정) & 사용자 확인 ── */
  function proposeSliceFromLayout(layoutSpec, layoutName, cellKey, options) {
    var opts = options || {};
    var layouts = layoutSpec && layoutSpec.layouts;
    var layout = layouts && layouts[layoutName || "system"];
    if (!layout || !Array.isArray(layout.rows)) {
      return null;
    }
    var parsed = parseCellKey(cellKey, { cols: DEFAULT_COLS, rows: layout.rows.length });
    if (!parsed) {
      return null;
    }
    var rowSpec = layout.rows[parsed.baseRow];
    var entry = rowSpec && rowSpec.jamo && rowSpec.jamo[parsed.jamo];
    if (!entry || !validBox(entry.box, 0, 100)) {
      return null;
    }
    return {
      cellKey: cellKey,
      inkBox: entry.box.slice(),
      anchor: Array.isArray(opts.anchor) ? opts.anchor.slice() : [0.5, 0.5],
      margin: Array.isArray(opts.margin) ? opts.margin.slice() : [0, 0, 0, 0],
      bleedGuard: finiteNumber(opts.bleedGuard) ? opts.bleedGuard : DEFAULT_BLEED_GUARD.svg,
      fit: opts.fit || "preserve-aspect",
      rotate: finiteNumber(opts.rotate) ? opts.rotate : 0,
      boundsSource: "sprite-layout",
      /* 기본값은 false — 사용자가 범위를 확인한 뒤에만 true */
      boundsConfirmed: opts.confirm === true
    };
  }

  /* 래스터 RGBA 버퍼의 cellRect 내부만 스캔(이웃 칸 미접근)하여 잉크 경계 제안.
   * 투명 영역이 여백인지 그림 일부인지 불분명할 수 있으므로 항상 boundsConfirmed: false 로 반환한다. */
  function proposeSliceFromAlpha(rgba, sheetWidth, sheetHeight, cellRect, options) {
    var opts = options || {};
    var threshold = Number.isInteger(opts.alphaThreshold) ? opts.alphaThreshold : 16;
    if (!rgba || !Number.isInteger(sheetWidth) || !Number.isInteger(sheetHeight) ||
        !validRect(cellRect) || cellRect[0] + cellRect[2] > sheetWidth || cellRect[1] + cellRect[3] > sheetHeight) {
      return { ok: false, ambiguous: true, reason: "invalid-buffer-or-rect", slice: null };
    }
    var xStart = Math.floor(cellRect[0]);
    var yStart = Math.floor(cellRect[1]);
    var w = Math.floor(cellRect[2]);
    var h = Math.floor(cellRect[3]);
    var minX = w, minY = h, maxX = -1, maxY = -1;
    var inkPixels = 0;

    for (var py = 0; py < h; py += 1) {
      var rowOffset = (yStart + py) * sheetWidth;
      for (var px = 0; px < w; px += 1) {
        var alpha = rgba[(rowOffset + xStart + px) * 4 + 3];
        if (alpha >= threshold) {
          inkPixels += 1;
          if (px < minX) { minX = px; }
          if (px > maxX) { maxX = px; }
          if (py < minY) { minY = py; }
          if (py > maxY) { maxY = py; }
        }
      }
    }
    if (inkPixels === 0 || maxX < minX || maxY < minY) {
      return { ok: false, ambiguous: true, reason: "empty-cell", slice: null };
    }

    var x0 = round4((minX / w) * 100);
    var y0 = round4((minY / h) * 100);
    var x1 = round4(((maxX + 1) / w) * 100);
    var y1 = round4(((maxY + 1) / h) * 100);
    var touchesEdge = minX === 0 || minY === 0 || maxX === w - 1 || maxY === h - 1;
    var largeMargin = x0 > 35 || y0 > 35 || (100 - x1) > 35 || (100 - y1) > 35;
    var coverage = inkPixels / (w * h);
    var reasons = [];
    if (touchesEdge) { reasons.push("touches-cell-edge"); }
    if (largeMargin) { reasons.push("large-transparent-margin"); }
    if (coverage < 0.01) { reasons.push("sparse-ink"); }

    var slice = {
      inkBox: [x0, y0, x1, y1],
      anchor: [0.5, 0.5],
      margin: [0, 0, 0, 0],
      bleedGuard: DEFAULT_BLEED_GUARD.raster,
      fit: opts.fit || "preserve-aspect",
      rotate: 0,
      boundsSource: "auto-alpha",
      boundsConfirmed: false
    };
    if (opts.cellKey) { slice.cellKey = opts.cellKey; }
    else { slice.rect = cellRect.slice(); }

    return {
      ok: true,
      ambiguous: true, // 자동 알파 측정은 사용자 확인 전까지 항상 불확실·관문 보류
      ambiguityReasons: reasons,
      coverage: round4(coverage),
      slice: slice
    };
  }

  function confirmSliceBounds(slice, overrides) {
    var next = deepClone(slice || {});
    if (overrides && typeof overrides === "object") {
      ["cellKey", "rect", "inkBox", "anchor", "margin", "bleedGuard", "fit", "rotate"].forEach(function (field) {
        if (own(overrides, field) && overrides[field] !== undefined) {
          next[field] = deepClone(overrides[field]);
        }
      });
    }
    var modifiedGeometry = Boolean(overrides && (overrides.inkBox || overrides.anchor || overrides.margin || overrides.rect));
    next.boundsSource = modifiedGeometry || next.boundsSource !== "sprite-layout" ? "user-confirmed" : "sprite-layout";
    next.boundsConfirmed = true;
    var check = validateSliceData(next);
    if (!check.ok) {
      throw new TypeError("font-kku-sprite-borrow: cannot confirm invalid slice (" + check.errors.join("; ") + ")");
    }
    return next;
  }

  /* ── 4. 시트 등록부 · 능력 판정 · 셀 해석(resolveBorrowedCell) ───────────── */
  function createSheetRegistry(initialEntries) {
    var sheets = new Map();

    function normalizeEntry(id, meta) {
      if (typeof id !== "string" || !SHEET_ID_RE.test(id) || UNSAFE_STRING_RE.test(id)) {
        throw new TypeError("font-kku-sprite-borrow: invalid sheet id " + JSON.stringify(id));
      }
      if (!meta || typeof meta !== "object") {
        throw new TypeError("font-kku-sprite-borrow: sheet metadata must be an object");
      }
      var cols = meta.grid ? meta.grid.cols : (meta.cols !== undefined ? meta.cols : DEFAULT_COLS);
      var rows = meta.grid ? meta.grid.rows : (meta.rows !== undefined ? meta.rows : BASE_ROWS);
      if (!Number.isInteger(cols) || cols < 1 || !Number.isInteger(rows) || rows < 1) {
        throw new TypeError("font-kku-sprite-borrow: sheet grid requires positive integer cols and rows");
      }
      var paint = meta.paint || (meta.sheetType === "vector-set" ? "vector" : "image");
      if (!own(PAINTS, paint) || paint === "auto") {
        throw new TypeError("font-kku-sprite-borrow: sheet native paint must be image, mask or vector");
      }
      var rendering = meta.rendering || "auto";
      if (!own(RENDERINGS, rendering)) {
        throw new TypeError("font-kku-sprite-borrow: invalid rendering " + JSON.stringify(rendering));
      }
      return Object.freeze({
        id: id,
        sheetType: meta.sheetType && own(SHEET_TYPES, meta.sheetType) ? meta.sheetType : "registered",
        revision: meta.revision !== undefined && meta.revision !== null ? String(meta.revision) : null,
        grid: Object.freeze({ cols: cols, rows: rows }),
        cellPx: finiteNumber(meta.cellPx) && meta.cellPx > 0 ? meta.cellPx : null,
        width: finiteNumber(meta.width) && meta.width > 0 ? meta.width : null,
        height: finiteNumber(meta.height) && meta.height > 0 ? meta.height : null,
        paint: paint,
        rendering: rendering,
        isRaster: meta.isRaster === true || meta.sheetType === "package-material",
        hasTexture: meta.hasTexture === true,
        vectorSet: meta.vectorSet || null,
        url: typeof meta.url === "string" ? meta.url : null
      });
    }

    var registry = {
      register: function (id, meta) {
        var entry = normalizeEntry(id, meta);
        sheets.set(id, entry);
        return entry;
      },
      unregister: function (id) {
        return sheets.delete(id);
      },
      get: function (id) {
        return sheets.get(id) || null;
      },
      has: function (id) {
        return sheets.has(id);
      },
      list: function () {
        return Array.from(sheets.keys()).sort();
      },
      toAvailability: function () {
        var out = Object.create(null);
        sheets.forEach(function (entry, id) {
          out[id] = {
            revision: entry.revision,
            grid: { cols: entry.grid.cols, rows: entry.grid.rows },
            paint: entry.paint,
            sheetType: entry.sheetType
          };
        });
        return out;
      }
    };

    if (initialEntries && typeof initialEntries === "object") {
      Object.keys(initialEntries).forEach(function (id) {
        registry.register(id, initialEntries[id]);
      });
    }
    return registry;
  }

  function effectivePaintFor(sourceSpec, sheetMeta) {
    if (sourceSpec && sourceSpec.paint && sourceSpec.paint !== "auto") {
      return sourceSpec.paint;
    }
    if (sourceSpec && sourceSpec.sheetType === "vector-set") {
      return "vector";
    }
    return (sheetMeta && sheetMeta.paint) || "image";
  }

  function capabilitiesForBorrow(sourceSpec, sheetMeta) {
    var paint = effectivePaintFor(sourceSpec, sheetMeta);
    var isVector = paint === "vector";
    var isMask = paint === "mask";
    var isRaster = Boolean(sheetMeta && sheetMeta.isRaster) ||
      (sourceSpec && sourceSpec.sheetType === "package-material");
    return Object.freeze({
      paint: paint,
      nodeFace: isVector ? "svg" : "sprite",
      strokeEdit: false, // PNG·자소판 빌림은 개별 획이 저절로 생기지 않는다 (materials.md §5 #4)
      recolorable: isMask || isVector,
      preservesTexture: paint === "image" || (isMask && Boolean(sheetMeta && sheetMeta.hasTexture)),
      balanceStrokes: isVector,
      motionTransform: true,
      corsMaskCaveat: isMask,
      isRaster: isRaster,
      exportable: false // 혼합/자소판 빌림 TTF·WOFF 내보내기는 첫 단계 보류 (studio.md §4)
    });
  }

  function lookupSliceKey(slices, jamo, context) {
    if (!slices || typeof slices !== "object") { return null; }
    if (context && own(slices, jamo + "@" + context)) { return jamo + "@" + context; }
    if (own(slices, jamo)) { return jamo; }
    return null;
  }

  function resolveBorrowedCell(sourceSpec, req, sheetRegistry, targetBox) {
    if (!sourceSpec || sourceSpec.kind !== "sprite") {
      return { ok: false, diagnostic: DIAGNOSTICS.SLICE_INVALID };
    }
    var jamo = req && req.jamo ? String(req.jamo) : "";
    var context = req && (req.context || (req.rootRole === "standalone" ? "solo" :
      req.rootRole === "final" ? "jong" : req.rootRole === "initial" ? (/^(?:bottom|split)/.test(String(req.layout || "")) ? "bar" : "cho") : ""));
    var sliceKey = lookupSliceKey(sourceSpec.slices, jamo, context);
    if (!sliceKey) {
      return {
        ok: false,
        diagnostic: DIAGNOSTICS.CELL_MISSING,
        provenance: { sheet: sourceSpec.sheet, jamo: jamo, context: context }
      };
    }
    var slice = sourceSpec.slices[sliceKey];
    var sliceCheck = validateSliceData(slice);
    if (!sliceCheck.ok) {
      return {
        ok: false,
        diagnostic: DIAGNOSTICS.SLICE_INVALID,
        errors: sliceCheck.errors,
        provenance: { sheet: sourceSpec.sheet, sliceKey: sliceKey }
      };
    }
    /* HARD GATE: 확인되지 않은 범위는 시트 조회보다 먼저 차단하여 원래 자소판에 둔다 */
    if (slice.boundsConfirmed !== true) {
      return {
        ok: false,
        gated: true,
        keepOnOriginalSprite: true,
        diagnostic: DIAGNOSTICS.BOUNDS_UNCONFIRMED,
        provenance: {
          sheet: sourceSpec.sheet,
          sliceKey: sliceKey,
          boundsSource: slice.boundsSource || null
        }
      };
    }

    var sheet = sheetRegistry
      ? (typeof sheetRegistry.get === "function" ? sheetRegistry.get(sourceSpec.sheet) : (own(sheetRegistry, sourceSpec.sheet) ? sheetRegistry[sourceSpec.sheet] : null))
      : null;
    if (!sheet) {
      return {
        ok: false,
        diagnostic: DIAGNOSTICS.SHEET_UNAVAILABLE,
        provenance: { sheet: sourceSpec.sheet, sliceKey: sliceKey }
      };
    }

    /* 격자 드리프트 검사 */
    if (sourceSpec.grid && sheet.grid &&
        (sourceSpec.grid.cols !== sheet.grid.cols || sourceSpec.grid.rows !== sheet.grid.rows)) {
      return {
        ok: false,
        diagnostic: DIAGNOSTICS.GRID_MISMATCH,
        expectedGrid: { cols: sourceSpec.grid.cols, rows: sourceSpec.grid.rows },
        actualGrid: { cols: sheet.grid.cols, rows: sheet.grid.rows },
        provenance: { sheet: sourceSpec.sheet, sliceKey: sliceKey }
      };
    }

    /* 판(revision) 드리프트 검사 */
    if (sourceSpec.revision && sheet.revision && sourceSpec.revision !== sheet.revision) {
      return {
        ok: false,
        diagnostic: DIAGNOSTICS.REVISION_MISMATCH,
        expectedRevision: sourceSpec.revision,
        actualRevision: sheet.revision,
        provenance: { sheet: sourceSpec.sheet, sliceKey: sliceKey }
      };
    }

    /* 칸 좌표 및 [0, 0, 100, 100] 격리 범위 계산 */
    var cellInfo = resolveCellRect(slice, sheet);
    if (!cellInfo) {
      return {
        ok: false,
        diagnostic: DIAGNOSTICS.CELL_MISSING,
        provenance: { sheet: sourceSpec.sheet, sliceKey: sliceKey, cellKey: slice.cellKey || null }
      };
    }

    var caps = capabilitiesForBorrow(sourceSpec, sheet);
    var norm = normalizeSliceToBox(slice, targetBox || [0, 0, 1, 1], { isRaster: caps.isRaster });
    if (!norm.ok) {
      return norm;
    }

    var rendering = sourceSpec.rendering && sourceSpec.rendering !== "auto"
      ? sourceSpec.rendering
      : (sheet.rendering || "auto");

    return {
      ok: true,
      gated: false,
      diagnostic: null,
      sliceKey: sliceKey,
      nodeFace: caps.nodeFace,
      paint: caps.paint,
      rendering: rendering,
      cellRect: cellInfo.rect,
      isolation: cellInfo.isolation,
      placement: norm.plan,
      capabilities: caps,
      provenance: {
        sheet: sourceSpec.sheet,
        sheetType: sourceSpec.sheetType || sheet.sheetType || "profile",
        revision: sheet.revision || sourceSpec.revision || null,
        sliceKey: sliceKey,
        cellKey: slice.cellKey || null,
        boundsSource: slice.boundsSource || null,
        boundsConfirmed: true
      }
    };
  }

  /* ── 5. 비파괴 빌리기 · 되돌리기 · 다시 열기 복구 도우미 ──────────────────── */
  function borrowIntoDesign(design, options) {
    if (!design || typeof design !== "object") {
      throw new TypeError("font-kku-sprite-borrow: design must be an object");
    }
    var opts = options || {};
    var sourceId = opts.sourceId;
    if (typeof sourceId !== "string" || !/^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(sourceId)) {
      throw new TypeError("font-kku-sprite-borrow: sourceId is required");
    }
    if (!opts.spriteSource || opts.spriteSource.kind !== "sprite") {
      throw new TypeError("font-kku-sprite-borrow: spriteSource must have kind: 'sprite'");
    }
    var snapshot = Object.freeze({
      originalDesign: deepClone(design),
      sourceId: sourceId,
      originalSheetRef: {
        sheet: opts.spriteSource.sheet,
        revision: opts.spriteSource.revision || null
      }
    });

    var next = deepClone(design);
    next.sources = next.sources || {};
    next.sources[sourceId] = deepClone(opts.spriteSource);
    if (opts.assignRole) {
      next.roleSources = next.roleSources || {};
      next.roleSources[opts.assignRole] = sourceId;
    }
    if (opts.rule) {
      next.rules = Array.isArray(next.rules) ? next.rules.slice() : [];
      next.rules.push(deepClone(opts.rule));
    }
    return { design: next, revertSnapshot: snapshot };
  }

  function revertBorrow(revertSnapshot) {
    if (!revertSnapshot || !revertSnapshot.originalDesign) {
      throw new TypeError("font-kku-sprite-borrow: invalid revertSnapshot");
    }
    return deepClone(revertSnapshot.originalDesign);
  }

  /* 다시 열기(reload) 시 모든 kind: "sprite" 소스·칸을 비파괴 점검(원본 design.json 선언 보존) */
  function prepareReload(design, sheetRegistry) {
    var report = {
      ok: true,
      preservedOriginal: true,
      sources: {},
      summary: { ready: 0, gatedUnconfirmed: 0, missingSheet: 0, gridDrift: 0, revisionDrift: 0, invalidCell: 0 }
    };
    if (!design || !design.sources || typeof design.sources !== "object") {
      return report;
    }
    Object.keys(design.sources).sort().forEach(function (srcId) {
      var src = design.sources[srcId];
      if (!src || src.kind !== "sprite") { return; }
      var sheet = sheetRegistry
        ? (typeof sheetRegistry.get === "function" ? sheetRegistry.get(src.sheet) : (own(sheetRegistry, src.sheet) ? sheetRegistry[src.sheet] : null))
        : null;
      var srcEntry = {
        sheet: src.sheet,
        sheetType: src.sheetType || "profile",
        revision: src.revision || null,
        slices: {}
      };
      var slices = src.slices || {};
      Object.keys(slices).sort().forEach(function (sliceKey) {
        var slice = slices[sliceKey];
        var status, diagnostic = null, action = null;
        if (!validateSliceData(slice).ok) {
          status = "invalid-cell";
          diagnostic = DIAGNOSTICS.SLICE_INVALID;
          action = "fix-slice";
          report.summary.invalidCell += 1;
          report.ok = false;
        } else if (slice.boundsConfirmed !== true) {
          status = "gated-unconfirmed";
          diagnostic = DIAGNOSTICS.BOUNDS_UNCONFIRMED;
          action = "confirm-bounds";
          report.summary.gatedUnconfirmed += 1;
          report.ok = false;
        } else if (!sheet) {
          status = "missing-sheet";
          diagnostic = DIAGNOSTICS.SHEET_UNAVAILABLE;
          action = "register-sheet";
          report.summary.missingSheet += 1;
          report.ok = false;
        } else if (src.grid && sheet.grid &&
            (src.grid.cols !== sheet.grid.cols || src.grid.rows !== sheet.grid.rows)) {
          status = "grid-drift";
          diagnostic = DIAGNOSTICS.GRID_MISMATCH;
          action = "reconfirm-after-drift";
          report.summary.gridDrift += 1;
          report.ok = false;
        } else if (src.revision && sheet.revision && src.revision !== sheet.revision) {
          status = "revision-drift";
          diagnostic = DIAGNOSTICS.REVISION_MISMATCH;
          action = "reconfirm-after-drift";
          report.summary.revisionDrift += 1;
          report.ok = false;
        } else if (!resolveCellRect(slice, sheet)) {
          status = "invalid-cell";
          diagnostic = DIAGNOSTICS.CELL_MISSING;
          action = "fix-slice";
          report.summary.invalidCell += 1;
          report.ok = false;
        } else {
          status = "ready";
          report.summary.ready += 1;
        }
        srcEntry.slices[sliceKey] = { status: status, diagnostic: diagnostic, action: action };
      });
      report.sources[srcId] = srcEntry;
    });
    return report;
  }

  /* ── 6. S6/S7 나란히 비교 검증 계획 표본 생성기 ─────────────────────────── */
  function buildComparisonMatrix(options) {
    var opts = options || {};
    var sizes = Array.isArray(opts.sizes) ? opts.sizes.slice() : [16, 24, 48, 120];
    var engines = Array.isArray(opts.engines) ? opts.engines.slice() : ["chromium", "firefox", "webkit"];
    var dpr = Array.isArray(opts.dpr) ? opts.dpr.slice() : [1, 2];
    var samples = Array.isArray(opts.samples) ? opts.samples.slice() : ["봄밤", "봉선화 밭", "도장 찍은 편지"];
    return Object.freeze({
      sizes: sizes,
      engines: engines,
      dpr: dpr,
      samples: samples,
      columns: [
        { id: "original-sprite", label: "원본 자소판(--fy-material: sprite)", sheets: ["dojang", "crayon", "pixel", "sprite-system", "sprite-partial"] },
        { id: "borrowed-preserve-aspect", label: "빌린 칸(preserve-aspect · 표준 상자)", fit: "preserve-aspect" },
        { id: "borrowed-anisotropic", label: "빌린 칸(allow-anisotropic · 두 축 맞춤)", fit: "allow-anisotropic" },
        { id: "native-box-svg", label: "같은 자리 칸 계약 SVG(pilgi-box / butgeul-box)", frame: "box" }
      ],
      checkpoints: [
        "no-double-margin",
        "zero-atlas-neighbor-bleed",
        "anchor-alignment",
        "mask-vs-texture-vs-vector-fidelity",
        "small-and-zoom-crispness",
        "unconfirmed-bounds-hard-gate"
      ]
    });
  }

  var api = Object.freeze({
    CONSONANTS: CONSONANTS,
    VOWELS: VOWELS,
    CODA_CLUSTERS: CODA_CLUSTERS,
    DEFAULT_COLS: DEFAULT_COLS,
    DEFAULT_BLEED_GUARD: DEFAULT_BLEED_GUARD,
    REGISTERED_SPRITE_VARS: REGISTERED_SPRITE_VARS,
    DIAGNOSTICS: DIAGNOSTICS,
    parseCellKey: parseCellKey,
    resolveCellRect: resolveCellRect,
    validateSliceData: validateSliceData,
    normalizeSliceToBox: normalizeSliceToBox,
    proposeSliceFromLayout: proposeSliceFromLayout,
    proposeSliceFromAlpha: proposeSliceFromAlpha,
    confirmSliceBounds: confirmSliceBounds,
    createSheetRegistry: createSheetRegistry,
    effectivePaintFor: effectivePaintFor,
    capabilitiesForBorrow: capabilitiesForBorrow,
    resolveBorrowedCell: resolveBorrowedCell,
    borrowIntoDesign: borrowIntoDesign,
    revertBorrow: revertBorrow,
    prepareReload: prepareReload,
    buildComparisonMatrix: buildComparisonMatrix
  });

  global.FontKkuSpriteBorrow = api;
  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
})(typeof window !== "undefined" ? window : globalThis);
