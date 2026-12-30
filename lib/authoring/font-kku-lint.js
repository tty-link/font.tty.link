/* font-kku-lint.js — 폰트 CSS 계약 v2 린트 (ADR-008 §9, skills/font-kku/references/authoring.md §2.1a)
 *
 * 폰트 CSS 한 파일을 Font Studio 파서(FontStudioModel.parse)로 읽어 계약 위반을
 * 줄 번호와 함께 돌려준다. 판정은 브라우저 캐스케이드와 같은 파서·셀렉터 해석
 * 위에서 한다 — 중첩(@media/@supports/CSS nesting/@layer), 속성 이름 대소문자,
 * 연산자·공백 변형, :is()/:where()/:not()/:has()를 문법으로 읽고 부분 문자열로
 * 추측하지 않는다.
 *
 * Node(scripts/check_css_contract.js, tests)와 file://로 연 Font Studio가 같은
 * 코드를 쓴다. classic script라 JSON을 읽지 않고, 레지스트리 요약(DIGEST)은
 * `node scripts/check_css_contract.js --write`가 아래 생성 블록에 쓴다(--check가
 * stale을 거부한다).
 *
 *   FontKkuLint.lint(cssText, { fileName, digest }) →
 *     [{ severity: "error" | "warning", code, message, line, column }]
 *
 * fileName(예: "sebul.css")을 주면 폰트 id가 파일 이름과 같아야 하고, 그 이름이
 * spec/fonts.json의 alias면 alias shim 문법으로 검사한다. digest는 테스트용
 * 대체 레지스트리다(기본값은 생성 블록).
 */
(function (global) {
  "use strict";

  var Model = typeof module !== "undefined" && module.exports && typeof require === "function" ? require("./font-studio-model.js") : global.FontStudioModel;

  // BEGIN GENERATED CSS CONTRACT: lint-registry
  // Source: spec/css-variables.json, spec/fonts.json, spec/public-surface.json, spec/host-options.json. Regenerate with:
  // node scripts/check_css_contract.js --write
  var DIGEST = {
    registryVersion: "2.1",
    contract: "2",
    layers: ["font-kku.font", "font-kku.jamo", "font-kku.context"],
    shapeLayers: ["font-kku.shape", "font-kku.tune"],
    aliases: { "classic": "sebul", "default": "sebul", "gothic2": "gothic" },
    unchosenFont: "auto",
    /* 글꼴 CSS가 선택자에 쓸 수 있는 DOM 어휘 — spec/public-surface.json의 select, spec/host-options.json의 fontSelect */
    selectors: {
      host: ["data-fy-upgraded", "data-fy-host", "data-fy-size", "data-fy-spacing", "data-fy-wrap-unit", "data-fy-animate", "data-fy-seed", "data-fy-jamo-seeds", "data-fy-layout", "data-fy-face", "data-fy-vowel-depth", "data-fy-coda-depth", "data-fy-material", "data-fy-sprite-kinds", "data-fy-sprite-weights", "data-fy-expression"],
      slot: ["data-jamo-role", "data-sprite-jamo-kind", "data-fy-pos", "data-fy-role"],
      identity: ["data-jamo", "data-jamo-index", "data-sprite-jamo", "data-sprite-jamo-index", "data-jamo-base"],
      frame: ["data-fy-axis", "data-fy-open", "data-fy-jong-count"],
      wrapper: ["data-glyph-index", "data-glyph-kind", "data-hangul", "data-source", "data-line-index", "data-word-index", "data-space-kind", "data-jung-layout", "data-jong-layout", "data-layout-key", "data-fy-layout-bucket", "data-fy-jamos", "data-fy-root", "data-fy-sr", "data-empty"],
      material: ["data-fy-material-jamo", "data-fy-material-root", "data-fy-material-role", "data-fy-material-path", "data-fy-material-source"],
      jamoParts: ["jamo", "choseong", "jungseong", "jongseong", "head", "jungseong-base", "jungseong-tail", "jongseong-left", "jongseong-right"],
      wrapperParts: ["glyph", "word", "line", "space", "content", "sr-source", "root", "glyph-body", "cluster", "jungseong-cluster", "jongseong-cluster"],
      glyphAtPrefix: "data-fy-at-"
    },
    slotSuffixes: [
      { suffix: "glyph-text", dispatch: "glyph-text", type: "string", roleFallback: true },
      { suffix: "glyph-candidate", dispatch: "glyph-candidate", type: "string", roleFallback: true },
      { suffix: "top", dispatch: "top", type: "length-percentage", roleFallback: true },
      { suffix: "left", dispatch: "left", type: "length-percentage", roleFallback: true },
      { suffix: "size", dispatch: "font-size", type: "length-percentage", roleFallback: true },
      { suffix: "scale-x", dispatch: "scale-x", type: "number", roleFallback: true },
      { suffix: "scale-y", dispatch: "scale-y", type: "number", roleFallback: true },
      { suffix: "rotate", dispatch: "rotate", type: "angle", roleFallback: true },
      { suffix: "weight", dispatch: "weight", type: "font-weight", roleFallback: true },
      { suffix: "stroke", dispatch: "stroke", type: "length", roleFallback: true },
      { suffix: "clip", dispatch: "clip", type: "clip-path", roleFallback: true },
      { suffix: "dilate", dispatch: "dilate", type: "filter", roleFallback: true }
    ],
    pageOnly: [
      "--fy-jamo-depth",
      "--fy-vowel-depth",
      "--fy-coda-depth",
      "--fy-composition",
      "--fy-split-fit",
      "--fy-sprite-filter",
      "--fy-vector-stroke",
      "--fy-stroke-depth",
      "--fy-hoek-dx",
      "--fy-hoek-dy",
      "--fy-hoek-rotate",
      "--fy-hoek-scale-x",
      "--fy-hoek-scale-y",
      "--fy-glow",
      "--fy-ink-boxes",
      "--fy-face",
      "--fy-layout",
      "--fy-design",
      "--fy-element-width",
      "--fy-element-cap",
      "--fy-element-fill",
      "--fy-selection",
      "--fy-forced-ink",
      "--fy-element-outline",
      "--fy-element-weight",
      "--fy-optical-sprite-zoom",
      "--fy-optical-sprite-crop-x",
      "--fy-optical-sprite-crop-y",
      "--fy-optical-sprite-filter",
      "--fy-glyph-text",
      "--fy-glyph-candidate",
      "--fy-top",
      "--fy-left",
      "--fy-font-size",
      "--fy-weight",
      "--fy-stroke",
      "--fy-clip",
      "--fy-scale-x",
      "--fy-scale-y",
      "--fy-rotate"
    ],
    /* font-kku.tune의 바탕 요소 규칙에서도 선언하는 글꼴 변수(고른 글꼴 모양 위의 음절 나누기, ADR-030 §4) */
    tuneHost: ["--fy-font-jamo-depth", "--fy-font-vowel-depth", "--fy-font-coda-depth", "--fy-font-composition", "--fy-font-split-fit"],
    /* font-kku.tune의 자모 노드 규칙에서도 선언하는 자모 보정(고정 글꼴 모양 노드의 손 보정, ADR-030 §7) */
    tuneNode: ["--fy-jamo-glyph-text", "--fy-jamo-glyph-candidate", "--fy-jamo-dx", "--fy-jamo-dy", "--fy-jamo-scale-x", "--fy-jamo-scale-y", "--fy-jamo-rotate", "--fy-jamo-size", "--fy-jamo-weight", "--fy-jamo-stroke", "--fy-jamo-clip"],
    /* name: [level, scope, declaredBy, type, status, values?] */
    variables: {
      "--fy-size": ["runtime", "host", "runtime", "length", "stable"],
      "--fy-font-family": ["font", "host", "font", "font-family", "stable"],
      "--fy-font-weight": ["font", "host", "font", "font-weight", "stable"],
      "--fy-font-stroke": ["font", "host", "font", "length", "stable"],
      "--fy-glyph-width": ["font", "host", "font", "length-percentage", "stable"],
      "--fy-glyph-height": ["font", "host", "font", "length-percentage", "stable"],
      "--fy-glyph-gap": ["font", "host", "font", "length-percentage", "stable"],
      "--fy-line-gap": ["font", "host", "font", "length-percentage", "stable"],
      "--fy-word-gap": ["font", "host", "font", "length-percentage", "stable"],
      "--fy-space-width": ["font", "host", "font", "length-percentage", "stable"],
      "--fy-space-count": ["runtime", "node", "runtime", "number", "stable"],
      "--fy-glyph-index": ["runtime", "node", "runtime", "integer", "stable"],
      "--fy-expression-mode": ["font", "host", "font", "keyword", "stable", ["sebeol", "general"]],
      "--fy-font-jamo-depth": ["font", "host", "font", "keyword", "stable", ["atomic", "composite", "syllable"]],
      "--fy-jamo-depth": ["page", "page", "page", "keyword", "stable", ["atomic", "composite", "syllable"]],
      "--fy-font-vowel-depth": ["font", "host", "font", "keyword", "stable", ["split", "whole", "syllable"]],
      "--fy-vowel-depth": ["page", "page", "page", "keyword", "stable", ["split", "whole", "syllable"]],
      "--fy-font-coda-depth": ["font", "host", "font", "keyword", "stable", ["split", "whole"]],
      "--fy-coda-depth": ["page", "page", "page", "keyword", "stable", ["split", "whole"]],
      "--fy-font-composition": ["font", "host", "font", "keyword", "stable", ["auto", "syllable", "whole", "jamo", "pieces", "origins"]],
      "--fy-composition": ["page", "page", "page", "keyword", "stable", ["auto", "syllable", "whole", "jamo", "pieces", "origins"]],
      "--fy-font-split-fit": ["font", "host", "font", "keyword", "stable", ["auto", "none"]],
      "--fy-split-fit": ["page", "page", "page", "keyword", "stable", ["auto", "none"]],
      "--fy-font-id": ["font", "host", "font", "keyword", "stable"],
      "--fy-contract": ["font", "host", "font", "integer", "stable"],
      "--fy-material": ["font", "host", "font", "keyword", "stable"],
      "--fy-seed": ["runtime", "host", "runtime", "number", "stable"],
      "--fy-line-index": ["runtime", "node", "runtime", "integer", "stable"],
      "--fy-word-index": ["runtime", "node", "runtime", "integer", "stable"],
      "--fy-jamo-index": ["runtime", "node", "runtime", "integer", "stable"],
      "--fy-jamo-seed": ["runtime", "node", "runtime", "number", "stable"],
      "--fy-sprite-jamo-index": ["runtime", "node", "runtime", "integer", "stable"],
      "--fy-sprite-cell-image": ["runtime", "node", "runtime", "image", "internal"],
      "--fy-sprite-em": ["dispatch", "node", "core", "length", "internal"],
      "--fy-sprite-cells": ["runtime", "node", "runtime", "integer", "internal"],
      "--fy-sprite-zoom": ["font", "host", "font", "number", "stable"],
      "--fy-sprite-crop-x": ["font", "host", "font", "length-percentage", "stable"],
      "--fy-sprite-crop-y": ["font", "host", "font", "length-percentage", "stable"],
      "--fy-sprite-filter": ["page", "page", "page", "filter", "stable"],
      "--fy-sprite-row": ["font", "node", "font", "integer", "stable"],
      "--fy-sprite-url": ["font", "host", "font", "url", "stable"],
      "--fy-sprite-url-2x": ["font", "host", "font", "url", "stable"],
      "--fy-sprite-url-3x": ["font", "host", "font", "url", "stable"],
      "--fy-sprite-weights-url": ["font", "host", "font", "url", "stable"],
      "--fy-sprite-thicken": ["dispatch", "node", "core", "keyword", "internal"],
      "--fy-sprite-image": ["font", "host", "font", "image", "stable"],
      "--fy-sprite-cell": ["font", "host", "font", "length", "stable"],
      "--fy-sprite-cols": ["font", "host", "font", "integer", "stable"],
      "--fy-sprite-rows": ["font", "host", "font", "integer", "stable"],
      "--fy-sprite-dilate": ["font", "host", "font", "filter", "stable"],
      "--fy-vector-stroke": ["page", "page", "page", "length", "stable"],
      "--fy-vector-stroke-cells": ["runtime", "node", "runtime", "number", "internal"],
      "--fy-stroke-depth": ["page", "page", "page", "keyword", "stable", ["jamo", "stroke"]],
      "--fy-hoek-dx": ["page", "page", "page", "number", "stable"],
      "--fy-hoek-dy": ["page", "page", "page", "number", "stable"],
      "--fy-hoek-rotate": ["page", "page", "page", "angle", "stable"],
      "--fy-hoek-scale-x": ["page", "page", "page", "number", "stable"],
      "--fy-hoek-scale-y": ["page", "page", "page", "number", "stable"],
      "--fy-hoek-index": ["runtime", "node", "runtime", "integer", "stable"],
      "--fy-hoek-order": ["runtime", "node", "runtime", "integer", "stable"],
      "--fy-sprite-paint": ["font", "host", "font", "keyword", "stable", ["image", "mask"]],
      "--fy-font-glow": ["font", "host", "font", "filter", "stable"],
      "--fy-ink-visibility": ["runtime", "node", "runtime", "keyword", "stable", ["visible", "hidden"]],
      "--fy-glow": ["page", "page", "page", "filter", "stable"],
      "--fy-font-ink-boxes": ["font", "host", "font", "keyword", "stable", ["none", "standard"]],
      "--fy-ink-boxes": ["page", "page", "page", "keyword", "stable", ["none", "standard"]],
      "--fy-face-glyph": ["runtime", "node", "runtime", "string", "internal"],
      "--fy-face-size": ["runtime", "node", "runtime", "length", "internal"],
      "--fy-face-x": ["runtime", "node", "runtime", "length", "internal"],
      "--fy-face-y": ["runtime", "node", "runtime", "length", "internal"],
      "--fy-face-scale-x": ["runtime", "node", "runtime", "number", "internal"],
      "--fy-face-scale-y": ["runtime", "node", "runtime", "number", "internal"],
      "--fy-leaf-size": ["runtime", "node", "runtime", "length", "internal"],
      "--fy-leaf-x": ["runtime", "node", "runtime", "length", "internal"],
      "--fy-leaf-y": ["runtime", "node", "runtime", "length", "internal"],
      "--fy-leaf-scale-x": ["runtime", "node", "runtime", "number", "internal"],
      "--fy-leaf-scale-y": ["runtime", "node", "runtime", "number", "internal"],
      "--fy-leaf-rotate": ["runtime", "node", "runtime", "angle", "internal"],
      "--fy-face-width": ["runtime", "node", "runtime", "length", "internal"],
      "--fy-shape-density": ["dispatch", "node", "core", "number", "internal"],
      "--fy-shape-left": ["tune", "node", "font", "length-percentage", "stable"],
      "--fy-shape-scale-x": ["tune", "node", "font", "number", "stable"],
      "--fy-shape-scale-y": ["tune", "node", "font", "number", "stable"],
      "--fy-shape-size": ["tune", "node", "font", "length", "stable"],
      "--fy-shape-stroke": ["dispatch", "node", "core", "length", "internal"],
      "--fy-shape-top": ["tune", "node", "font", "length-percentage", "stable"],
      "--fy-shape-weight": ["dispatch", "node", "core", "font-weight", "internal"],
      "--fy-font-face": ["font", "host", "font", "keyword", "stable", ["device", "element", "svg"]],
      "--fy-face": ["page", "page", "page", "keyword", "stable", ["device", "element", "svg"]],
      "--fy-font-design": ["font", "host", "font", "keyword", "stable"],
      "--fy-layout": ["page", "page", "page", "keyword", "stable", ["sebul-cases-v1", "sebul-fixed-v1", "square-context-v1"]],
      "--fy-font-layout": ["font", "host", "font", "keyword", "stable"],
      "--fy-design": ["page", "page", "page", "keyword", "stable"],
      "--fy-font-element-width": ["font", "host", "font", "length", "stable"],
      "--fy-element-width": ["page", "page", "page", "length", "stable"],
      "--fy-font-element-cap": ["font", "host", "font", "keyword", "stable", ["square", "round", "butt"]],
      "--fy-element-cap": ["page", "page", "page", "keyword", "stable", ["square", "round", "butt"]],
      "--fy-font-element-fill": ["font", "host", "font", "color", "stable"],
      "--fy-element-fill": ["page", "page", "page", "color", "stable"],
      "--fy-selection": ["page", "page", "page", "color", "stable"],
      "--fy-forced-ink": ["page", "page", "page", "color", "stable"],
      "--fy-forced-paint": ["dispatch", "node", "core", "color", "internal"],
      "--fy-font-element-outline": ["font", "host", "font", "length", "stable"],
      "--fy-element-outline": ["page", "page", "page", "length", "stable"],
      "--fy-element-weight": ["page", "page", "page", "number", "stable"],
      "--fy-el-x": ["runtime", "node", "runtime", "length", "internal"],
      "--fy-el-y": ["runtime", "node", "runtime", "length", "internal"],
      "--fy-el-len": ["runtime", "node", "runtime", "length", "internal"],
      "--fy-el-angle": ["runtime", "node", "runtime", "angle", "internal"],
      "--fy-el-s": ["runtime", "node", "runtime", "number", "internal"],
      "--fy-el-e": ["runtime", "node", "runtime", "number", "internal"],
      "--fy-el-k": ["runtime", "node", "runtime", "number", "internal"],
      "--fy-el-kd": ["runtime", "node", "runtime", "number", "internal"],
      "--fy-el-cx": ["runtime", "node", "runtime", "length", "internal"],
      "--fy-el-cy": ["runtime", "node", "runtime", "length", "internal"],
      "--fy-el-rx": ["runtime", "node", "runtime", "length", "internal"],
      "--fy-el-ry": ["runtime", "node", "runtime", "length", "internal"],
      "--fy-el-kx": ["runtime", "node", "runtime", "number", "internal"],
      "--fy-el-ky": ["runtime", "node", "runtime", "number", "internal"],
      "--fy-el-density": ["runtime", "node", "runtime", "number", "internal"],
      "--fy-el-w": ["dispatch", "node", "core", "length", "internal"],
      "--fy-el-plus": ["dispatch", "node", "core", "length", "internal"],
      "--fy-el-o": ["dispatch", "node", "core", "length", "internal"],
      "--fy-el-pen": ["dispatch", "node", "core", "length", "internal"],
      "--fy-el-pen-plus": ["dispatch", "node", "core", "length", "internal"],
      "--fy-el-pen-o": ["dispatch", "node", "core", "length", "internal"],
      "--fy-el-px": ["dispatch", "node", "core", "length", "internal"],
      "--fy-el-zoom": ["dispatch", "node", "core", "number", "internal"],
      "--fy-el-t": ["dispatch", "node", "core", "length", "internal"],
      "--fy-el-keep": ["dispatch", "node", "core", "number", "internal"],
      "--fy-el-d": ["dispatch", "node", "core", "length", "internal"],
      "--fy-el-tx": ["dispatch", "node", "core", "length", "internal"],
      "--fy-el-ty": ["dispatch", "node", "core", "length", "internal"],
      "--fy-el-nx": ["dispatch", "node", "core", "length", "internal"],
      "--fy-el-ny": ["dispatch", "node", "core", "length", "internal"],
      "--fy-el-up": ["dispatch", "node", "core", "length", "internal"],
      "--fy-el-dpx": ["dispatch", "node", "core", "length", "internal"],
      "--fy-el-bw": ["runtime", "node", "runtime", "length", "internal"],
      "--fy-el-bh": ["runtime", "node", "runtime", "length", "internal"],
      "--fy-sprite-fill": ["font", "host", "font", "image", "stable"],
      "--fy-sprite-rendering": ["font", "host", "font", "keyword", "stable"],
      "--fy-sprite-kinds": ["font", "host", "font", "keyword", "stable"],
      "--fy-optical-sprite-zoom": ["page", "page", "page", "number", "stable"],
      "--fy-optical-sprite-crop-x": ["page", "page", "page", "length-percentage", "stable"],
      "--fy-optical-sprite-crop-y": ["page", "page", "page", "length-percentage", "stable"],
      "--fy-optical-sprite-filter": ["page", "page", "page", "filter", "stable"],
      "--fy-glyph-text": ["page", "page", "page", "string", "stable"],
      "--fy-glyph-candidate": ["page", "page", "page", "string", "stable"],
      "--fy-font-glyph-text": ["font", "host", "font", "string", "stable"],
      "--fy-font-glyph-candidate": ["font", "host", "font", "string", "stable"],
      "--fy-jamo-glyph-text": ["jamo", "node", "font", "string", "stable"],
      "--fy-jamo-glyph-candidate": ["jamo", "node", "font", "string", "stable"],
      "--fy-ctx-glyph-text": ["context", "node", "font", "string", "stable"],
      "--fy-ctx-glyph-candidate": ["context", "node", "font", "string", "stable"],
      "--fy-case-glyph-text": ["context", "node", "font", "string", "stable"],
      "--fy-case-glyph-candidate": ["context", "node", "font", "string", "stable"],
      "--fy-syl-glyph-text": ["context", "node", "font", "string", "stable"],
      "--fy-syl-glyph-candidate": ["context", "node", "font", "string", "stable"],
      "--fy-tune-glyph-text": ["tune", "node", "font", "string", "stable"],
      "--fy-tune-glyph-candidate": ["tune", "node", "font", "string", "stable"],
      "--fy-body-x": ["font", "host", "font", "length-percentage", "stable"],
      "--fy-body-y": ["font", "host", "font", "length-percentage", "stable"],
      "--fy-body-scale-x": ["font", "host", "font", "number", "stable"],
      "--fy-body-scale-y": ["font", "host", "font", "number", "stable"],
      "--fy-body-rotate": ["font", "host", "font", "angle", "stable"],
      "--fy-body-origin-x": ["font", "host", "font", "length-percentage", "stable"],
      "--fy-body-origin-y": ["font", "host", "font", "length-percentage", "stable"],
      "--fy-top": ["page", "page", "page", "length-percentage", "stable"],
      "--fy-left": ["page", "page", "page", "length-percentage", "stable"],
      "--fy-font-size": ["page", "page", "page", "length-percentage", "stable"],
      "--fy-weight": ["page", "page", "page", "font-weight", "stable"],
      "--fy-stroke": ["page", "page", "page", "length", "stable"],
      "--fy-clip": ["page", "page", "page", "clip-path", "stable"],
      "--fy-scale-x": ["page", "page", "page", "number", "stable"],
      "--fy-scale-y": ["page", "page", "page", "number", "stable"],
      "--fy-rotate": ["page", "page", "page", "angle", "stable"],
      "--fy-jamo-dx": ["jamo", "node", "font", "length-percentage", "stable"],
      "--fy-jamo-dy": ["jamo", "node", "font", "length-percentage", "stable"],
      "--fy-jamo-scale-x": ["jamo", "node", "font", "number", "stable"],
      "--fy-jamo-scale-y": ["jamo", "node", "font", "number", "stable"],
      "--fy-jamo-rotate": ["jamo", "node", "font", "angle", "stable"],
      "--fy-jamo-size": ["jamo", "node", "font", "number", "stable"],
      "--fy-jamo-weight": ["jamo", "node", "font", "font-weight", "stable"],
      "--fy-jamo-stroke": ["jamo", "node", "font", "length", "stable"],
      "--fy-jamo-clip": ["jamo", "node", "font", "clip-path", "stable"],
      "--fy-ctx-dx": ["context", "node", "font", "length-percentage", "stable"],
      "--fy-ctx-dy": ["context", "node", "font", "length-percentage", "stable"],
      "--fy-ctx-scale-x": ["context", "node", "font", "number", "stable"],
      "--fy-ctx-scale-y": ["context", "node", "font", "number", "stable"],
      "--fy-ctx-rotate": ["context", "node", "font", "angle", "stable"],
      "--fy-ctx-size": ["context", "node", "font", "number", "stable"],
      "--fy-ctx-weight": ["context", "node", "font", "font-weight", "stable"],
      "--fy-ctx-stroke": ["context", "node", "font", "length", "stable"],
      "--fy-ctx-clip": ["context", "node", "font", "clip-path", "stable"],
      "--fy-case-dx": ["context", "node", "font", "length-percentage", "stable"],
      "--fy-case-dy": ["context", "node", "font", "length-percentage", "stable"],
      "--fy-case-scale-x": ["context", "node", "font", "number", "stable"],
      "--fy-case-scale-y": ["context", "node", "font", "number", "stable"],
      "--fy-case-rotate": ["context", "node", "font", "angle", "stable"],
      "--fy-case-size": ["context", "node", "font", "number", "stable"],
      "--fy-case-weight": ["context", "node", "font", "font-weight", "stable"],
      "--fy-case-stroke": ["context", "node", "font", "length", "stable"],
      "--fy-case-clip": ["context", "node", "font", "clip-path", "stable"],
      "--fy-syl-dx": ["context", "node", "font", "length-percentage", "stable"],
      "--fy-syl-dy": ["context", "node", "font", "length-percentage", "stable"],
      "--fy-syl-scale-x": ["context", "node", "font", "number", "stable"],
      "--fy-syl-scale-y": ["context", "node", "font", "number", "stable"],
      "--fy-syl-rotate": ["context", "node", "font", "angle", "stable"],
      "--fy-syl-size": ["context", "node", "font", "number", "stable"],
      "--fy-syl-weight": ["context", "node", "font", "font-weight", "stable"],
      "--fy-syl-stroke": ["context", "node", "font", "length", "stable"],
      "--fy-syl-clip": ["context", "node", "font", "clip-path", "stable"],
      "--fy-content-x": ["font", "host", "font", "length-percentage", "stable"],
      "--fy-content-y": ["font", "host", "font", "length-percentage", "stable"],
      "--fy-content-scale-x": ["font", "host", "font", "number", "stable"],
      "--fy-content-scale-y": ["font", "host", "font", "number", "stable"],
      "--fy-content-rotate": ["font", "host", "font", "angle", "stable"],
      "--fy-content-size": ["font", "host", "font", "length-percentage", "stable"],
      "--fy-content-side-bearing": ["font", "host", "font", "length-percentage", "stable"],
      "--fy-content-advance": ["font", "host", "font", "keyword", "stable"],
      "--fy-content-stroke": ["font", "host", "font", "length", "stable"],
      "--fy-cluster-x": ["font", "host", "font", "length-percentage", "stable"],
      "--fy-cluster-y": ["font", "host", "font", "length-percentage", "stable"],
      "--fy-cluster-scale-x": ["font", "host", "font", "number", "stable"],
      "--fy-cluster-scale-y": ["font", "host", "font", "number", "stable"],
      "--fy-cluster-rotate": ["font", "host", "font", "angle", "stable"],
      "--fy-cluster-origin-x": ["font", "host", "font", "length-percentage", "stable"],
      "--fy-cluster-origin-y": ["font", "host", "font", "length-percentage", "stable"],
      "--fy-jung-cluster-x": ["font", "host", "font", "length-percentage", "stable"],
      "--fy-jung-cluster-y": ["font", "host", "font", "length-percentage", "stable"],
      "--fy-jung-cluster-scale-x": ["font", "host", "font", "number", "stable"],
      "--fy-jung-cluster-scale-y": ["font", "host", "font", "number", "stable"],
      "--fy-jung-cluster-rotate": ["font", "host", "font", "angle", "stable"],
      "--fy-jung-cluster-origin-x": ["font", "host", "font", "length-percentage", "stable"],
      "--fy-jung-cluster-origin-y": ["font", "host", "font", "length-percentage", "stable"],
      "--fy-jung-cluster-open-x": ["font", "host", "font", "length-percentage", "stable"],
      "--fy-jung-cluster-open-y": ["font", "host", "font", "length-percentage", "stable"],
      "--fy-jung-cluster-open-scale-x": ["font", "host", "font", "number", "stable"],
      "--fy-jung-cluster-open-scale-y": ["font", "host", "font", "number", "stable"],
      "--fy-jung-cluster-open-rotate": ["font", "host", "font", "angle", "stable"],
      "--fy-jung-cluster-open-origin-x": ["font", "host", "font", "length-percentage", "stable"],
      "--fy-jung-cluster-open-origin-y": ["font", "host", "font", "length-percentage", "stable"],
      "--fy-jung-cluster-closed-x": ["font", "host", "font", "length-percentage", "stable"],
      "--fy-jung-cluster-closed-y": ["font", "host", "font", "length-percentage", "stable"],
      "--fy-jung-cluster-closed-scale-x": ["font", "host", "font", "number", "stable"],
      "--fy-jung-cluster-closed-scale-y": ["font", "host", "font", "number", "stable"],
      "--fy-jung-cluster-closed-rotate": ["font", "host", "font", "angle", "stable"],
      "--fy-jung-cluster-closed-origin-x": ["font", "host", "font", "length-percentage", "stable"],
      "--fy-jung-cluster-closed-origin-y": ["font", "host", "font", "length-percentage", "stable"],
      "--fy-jong-cluster-x": ["font", "host", "font", "length-percentage", "stable"],
      "--fy-jong-cluster-y": ["font", "host", "font", "length-percentage", "stable"],
      "--fy-jong-cluster-scale-x": ["font", "host", "font", "number", "stable"],
      "--fy-jong-cluster-scale-y": ["font", "host", "font", "number", "stable"],
      "--fy-jong-cluster-rotate": ["font", "host", "font", "angle", "stable"],
      "--fy-jong-cluster-origin-x": ["font", "host", "font", "length-percentage", "stable"],
      "--fy-jong-cluster-origin-y": ["font", "host", "font", "length-percentage", "stable"],
      "--fy-jong-cluster-right-x": ["font", "host", "font", "length-percentage", "stable"],
      "--fy-jong-cluster-right-y": ["font", "host", "font", "length-percentage", "stable"],
      "--fy-jong-cluster-right-scale-x": ["font", "host", "font", "number", "stable"],
      "--fy-jong-cluster-right-scale-y": ["font", "host", "font", "number", "stable"],
      "--fy-jong-cluster-right-rotate": ["font", "host", "font", "angle", "stable"],
      "--fy-jong-cluster-right-origin-x": ["font", "host", "font", "length-percentage", "stable"],
      "--fy-jong-cluster-right-origin-y": ["font", "host", "font", "length-percentage", "stable"],
      "--fy-jong-cluster-bottom-x": ["font", "host", "font", "length-percentage", "stable"],
      "--fy-jong-cluster-bottom-y": ["font", "host", "font", "length-percentage", "stable"],
      "--fy-jong-cluster-bottom-scale-x": ["font", "host", "font", "number", "stable"],
      "--fy-jong-cluster-bottom-scale-y": ["font", "host", "font", "number", "stable"],
      "--fy-jong-cluster-bottom-rotate": ["font", "host", "font", "angle", "stable"],
      "--fy-jong-cluster-bottom-origin-x": ["font", "host", "font", "length-percentage", "stable"],
      "--fy-jong-cluster-bottom-origin-y": ["font", "host", "font", "length-percentage", "stable"],
      "--fy-jong-cluster-split-x": ["font", "host", "font", "length-percentage", "stable"],
      "--fy-jong-cluster-split-y": ["font", "host", "font", "length-percentage", "stable"],
      "--fy-jong-cluster-split-scale-x": ["font", "host", "font", "number", "stable"],
      "--fy-jong-cluster-split-scale-y": ["font", "host", "font", "number", "stable"],
      "--fy-jong-cluster-split-rotate": ["font", "host", "font", "angle", "stable"],
      "--fy-jong-cluster-split-origin-x": ["font", "host", "font", "length-percentage", "stable"],
      "--fy-jong-cluster-split-origin-y": ["font", "host", "font", "length-percentage", "stable"],
      "--fy-slot-glyph-text": ["dispatch", "node", "core", "string", "internal"],
      "--fy-role-glyph-text": ["dispatch", "node", "core", "string", "internal"],
      "--fy-slot-glyph-candidate": ["dispatch", "node", "core", "string", "internal"],
      "--fy-role-glyph-candidate": ["dispatch", "node", "core", "string", "internal"],
      "--fy-slot-top": ["dispatch", "node", "core", "length-percentage", "internal"],
      "--fy-role-top": ["dispatch", "node", "core", "length-percentage", "internal"],
      "--fy-slot-left": ["dispatch", "node", "core", "length-percentage", "internal"],
      "--fy-role-left": ["dispatch", "node", "core", "length-percentage", "internal"],
      "--fy-slot-font-size": ["dispatch", "node", "core", "length-percentage", "internal"],
      "--fy-role-font-size": ["dispatch", "node", "core", "length-percentage", "internal"],
      "--fy-slot-scale-x": ["dispatch", "node", "core", "number", "internal"],
      "--fy-role-scale-x": ["dispatch", "node", "core", "number", "internal"],
      "--fy-slot-scale-y": ["dispatch", "node", "core", "number", "internal"],
      "--fy-role-scale-y": ["dispatch", "node", "core", "number", "internal"],
      "--fy-slot-rotate": ["dispatch", "node", "core", "angle", "internal"],
      "--fy-role-rotate": ["dispatch", "node", "core", "angle", "internal"],
      "--fy-slot-weight": ["dispatch", "node", "core", "font-weight", "internal"],
      "--fy-role-weight": ["dispatch", "node", "core", "font-weight", "internal"],
      "--fy-slot-stroke": ["dispatch", "node", "core", "length", "internal"],
      "--fy-role-stroke": ["dispatch", "node", "core", "length", "internal"],
      "--fy-slot-clip": ["dispatch", "node", "core", "clip-path", "internal"],
      "--fy-role-clip": ["dispatch", "node", "core", "clip-path", "internal"],
      "--fy-slot-dilate": ["dispatch", "node", "core", "filter", "internal"],
      "--fy-role-dilate": ["dispatch", "node", "core", "filter", "internal"],
      "--fy-head-glyph-text": ["role", "host", "font", "string", "stable"],
      "--fy-head-glyph-candidate": ["role", "host", "font", "string", "stable"],
      "--fy-head-top": ["role", "host", "font", "length-percentage", "stable"],
      "--fy-head-left": ["role", "host", "font", "length-percentage", "stable"],
      "--fy-head-size": ["role", "host", "font", "length-percentage", "stable"],
      "--fy-head-scale-x": ["role", "host", "font", "number", "stable"],
      "--fy-head-scale-y": ["role", "host", "font", "number", "stable"],
      "--fy-head-rotate": ["role", "host", "font", "angle", "stable"],
      "--fy-head-weight": ["role", "host", "font", "font-weight", "stable"],
      "--fy-head-stroke": ["role", "host", "font", "length", "stable"],
      "--fy-head-clip": ["role", "host", "font", "clip-path", "stable"],
      "--fy-head-dilate": ["role", "host", "font", "filter", "stable"],
      "--fy-choseong-glyph-text": ["role", "host", "font", "string", "stable"],
      "--fy-choseong-glyph-candidate": ["role", "host", "font", "string", "stable"],
      "--fy-choseong-top": ["role", "host", "font", "length-percentage", "stable"],
      "--fy-choseong-left": ["role", "host", "font", "length-percentage", "stable"],
      "--fy-choseong-size": ["role", "host", "font", "length-percentage", "stable"],
      "--fy-choseong-scale-x": ["role", "host", "font", "number", "stable"],
      "--fy-choseong-scale-y": ["role", "host", "font", "number", "stable"],
      "--fy-choseong-rotate": ["role", "host", "font", "angle", "stable"],
      "--fy-choseong-weight": ["role", "host", "font", "font-weight", "stable"],
      "--fy-choseong-stroke": ["role", "host", "font", "length", "stable"],
      "--fy-choseong-clip": ["role", "host", "font", "clip-path", "stable"],
      "--fy-choseong-dilate": ["role", "host", "font", "filter", "stable"],
      "--fy-jung-main-glyph-text": ["role", "host", "font", "string", "stable"],
      "--fy-jung-main-glyph-candidate": ["role", "host", "font", "string", "stable"],
      "--fy-jung-main-top": ["role", "host", "font", "length-percentage", "stable"],
      "--fy-jung-main-left": ["role", "host", "font", "length-percentage", "stable"],
      "--fy-jung-main-size": ["role", "host", "font", "length-percentage", "stable"],
      "--fy-jung-main-scale-x": ["role", "host", "font", "number", "stable"],
      "--fy-jung-main-scale-y": ["role", "host", "font", "number", "stable"],
      "--fy-jung-main-rotate": ["role", "host", "font", "angle", "stable"],
      "--fy-jung-main-weight": ["role", "host", "font", "font-weight", "stable"],
      "--fy-jung-main-stroke": ["role", "host", "font", "length", "stable"],
      "--fy-jung-main-clip": ["role", "host", "font", "clip-path", "stable"],
      "--fy-jung-main-dilate": ["role", "host", "font", "filter", "stable"],
      "--fy-jung-base-glyph-text": ["role", "host", "font", "string", "stable"],
      "--fy-jung-base-glyph-candidate": ["role", "host", "font", "string", "stable"],
      "--fy-jung-base-top": ["role", "host", "font", "length-percentage", "stable"],
      "--fy-jung-base-left": ["role", "host", "font", "length-percentage", "stable"],
      "--fy-jung-base-size": ["role", "host", "font", "length-percentage", "stable"],
      "--fy-jung-base-scale-x": ["role", "host", "font", "number", "stable"],
      "--fy-jung-base-scale-y": ["role", "host", "font", "number", "stable"],
      "--fy-jung-base-rotate": ["role", "host", "font", "angle", "stable"],
      "--fy-jung-base-weight": ["role", "host", "font", "font-weight", "stable"],
      "--fy-jung-base-stroke": ["role", "host", "font", "length", "stable"],
      "--fy-jung-base-clip": ["role", "host", "font", "clip-path", "stable"],
      "--fy-jung-base-dilate": ["role", "host", "font", "filter", "stable"],
      "--fy-jung-tail-glyph-text": ["role", "host", "font", "string", "stable"],
      "--fy-jung-tail-glyph-candidate": ["role", "host", "font", "string", "stable"],
      "--fy-jung-tail-top": ["role", "host", "font", "length-percentage", "stable"],
      "--fy-jung-tail-left": ["role", "host", "font", "length-percentage", "stable"],
      "--fy-jung-tail-size": ["role", "host", "font", "length-percentage", "stable"],
      "--fy-jung-tail-scale-x": ["role", "host", "font", "number", "stable"],
      "--fy-jung-tail-scale-y": ["role", "host", "font", "number", "stable"],
      "--fy-jung-tail-rotate": ["role", "host", "font", "angle", "stable"],
      "--fy-jung-tail-weight": ["role", "host", "font", "font-weight", "stable"],
      "--fy-jung-tail-stroke": ["role", "host", "font", "length", "stable"],
      "--fy-jung-tail-clip": ["role", "host", "font", "clip-path", "stable"],
      "--fy-jung-tail-dilate": ["role", "host", "font", "filter", "stable"],
      "--fy-jong-main-glyph-text": ["role", "host", "font", "string", "stable"],
      "--fy-jong-main-glyph-candidate": ["role", "host", "font", "string", "stable"],
      "--fy-jong-main-top": ["role", "host", "font", "length-percentage", "stable"],
      "--fy-jong-main-left": ["role", "host", "font", "length-percentage", "stable"],
      "--fy-jong-main-size": ["role", "host", "font", "length-percentage", "stable"],
      "--fy-jong-main-scale-x": ["role", "host", "font", "number", "stable"],
      "--fy-jong-main-scale-y": ["role", "host", "font", "number", "stable"],
      "--fy-jong-main-rotate": ["role", "host", "font", "angle", "stable"],
      "--fy-jong-main-weight": ["role", "host", "font", "font-weight", "stable"],
      "--fy-jong-main-stroke": ["role", "host", "font", "length", "stable"],
      "--fy-jong-main-clip": ["role", "host", "font", "clip-path", "stable"],
      "--fy-jong-main-dilate": ["role", "host", "font", "filter", "stable"],
      "--fy-jong-left-glyph-text": ["role", "host", "font", "string", "stable"],
      "--fy-jong-left-glyph-candidate": ["role", "host", "font", "string", "stable"],
      "--fy-jong-left-top": ["role", "host", "font", "length-percentage", "stable"],
      "--fy-jong-left-left": ["role", "host", "font", "length-percentage", "stable"],
      "--fy-jong-left-size": ["role", "host", "font", "length-percentage", "stable"],
      "--fy-jong-left-scale-x": ["role", "host", "font", "number", "stable"],
      "--fy-jong-left-scale-y": ["role", "host", "font", "number", "stable"],
      "--fy-jong-left-rotate": ["role", "host", "font", "angle", "stable"],
      "--fy-jong-left-weight": ["role", "host", "font", "font-weight", "stable"],
      "--fy-jong-left-stroke": ["role", "host", "font", "length", "stable"],
      "--fy-jong-left-clip": ["role", "host", "font", "clip-path", "stable"],
      "--fy-jong-left-dilate": ["role", "host", "font", "filter", "stable"],
      "--fy-jong-right-glyph-text": ["role", "host", "font", "string", "stable"],
      "--fy-jong-right-glyph-candidate": ["role", "host", "font", "string", "stable"],
      "--fy-jong-right-top": ["role", "host", "font", "length-percentage", "stable"],
      "--fy-jong-right-left": ["role", "host", "font", "length-percentage", "stable"],
      "--fy-jong-right-size": ["role", "host", "font", "length-percentage", "stable"],
      "--fy-jong-right-scale-x": ["role", "host", "font", "number", "stable"],
      "--fy-jong-right-scale-y": ["role", "host", "font", "number", "stable"],
      "--fy-jong-right-rotate": ["role", "host", "font", "angle", "stable"],
      "--fy-jong-right-weight": ["role", "host", "font", "font-weight", "stable"],
      "--fy-jong-right-stroke": ["role", "host", "font", "length", "stable"],
      "--fy-jong-right-clip": ["role", "host", "font", "clip-path", "stable"],
      "--fy-jong-right-dilate": ["role", "host", "font", "filter", "stable"],
      "--fy-tc-glyph-text": ["slot", "host", "font", "string", "stable"],
      "--fy-tc-glyph-candidate": ["slot", "host", "font", "string", "stable"],
      "--fy-tc-top": ["slot", "host", "font", "length-percentage", "stable"],
      "--fy-tc-left": ["slot", "host", "font", "length-percentage", "stable"],
      "--fy-tc-size": ["slot", "host", "font", "length-percentage", "stable"],
      "--fy-tc-scale-x": ["slot", "host", "font", "number", "stable"],
      "--fy-tc-scale-y": ["slot", "host", "font", "number", "stable"],
      "--fy-tc-rotate": ["slot", "host", "font", "angle", "stable"],
      "--fy-tc-weight": ["slot", "host", "font", "font-weight", "stable"],
      "--fy-tc-stroke": ["slot", "host", "font", "length", "stable"],
      "--fy-tc-clip": ["slot", "host", "font", "clip-path", "stable"],
      "--fy-tc-dilate": ["slot", "host", "font", "filter", "stable"],
      "--fy-t-glyph-text": ["slot", "host", "font", "string", "stable"],
      "--fy-t-glyph-candidate": ["slot", "host", "font", "string", "stable"],
      "--fy-t-top": ["slot", "host", "font", "length-percentage", "stable"],
      "--fy-t-left": ["slot", "host", "font", "length-percentage", "stable"],
      "--fy-t-size": ["slot", "host", "font", "length-percentage", "stable"],
      "--fy-t-scale-x": ["slot", "host", "font", "number", "stable"],
      "--fy-t-scale-y": ["slot", "host", "font", "number", "stable"],
      "--fy-t-rotate": ["slot", "host", "font", "angle", "stable"],
      "--fy-t-weight": ["slot", "host", "font", "font-weight", "stable"],
      "--fy-t-stroke": ["slot", "host", "font", "length", "stable"],
      "--fy-t-clip": ["slot", "host", "font", "clip-path", "stable"],
      "--fy-t-dilate": ["slot", "host", "font", "filter", "stable"],
      "--fy-tt-glyph-text": ["slot", "host", "font", "string", "stable"],
      "--fy-tt-glyph-candidate": ["slot", "host", "font", "string", "stable"],
      "--fy-tt-top": ["slot", "host", "font", "length-percentage", "stable"],
      "--fy-tt-left": ["slot", "host", "font", "length-percentage", "stable"],
      "--fy-tt-size": ["slot", "host", "font", "length-percentage", "stable"],
      "--fy-tt-scale-x": ["slot", "host", "font", "number", "stable"],
      "--fy-tt-scale-y": ["slot", "host", "font", "number", "stable"],
      "--fy-tt-rotate": ["slot", "host", "font", "angle", "stable"],
      "--fy-tt-weight": ["slot", "host", "font", "font-weight", "stable"],
      "--fy-tt-stroke": ["slot", "host", "font", "length", "stable"],
      "--fy-tt-clip": ["slot", "host", "font", "clip-path", "stable"],
      "--fy-tt-dilate": ["slot", "host", "font", "filter", "stable"],
      "--fy-tl-glyph-text": ["slot", "host", "font", "string", "stable"],
      "--fy-tl-glyph-candidate": ["slot", "host", "font", "string", "stable"],
      "--fy-tl-top": ["slot", "host", "font", "length-percentage", "stable"],
      "--fy-tl-left": ["slot", "host", "font", "length-percentage", "stable"],
      "--fy-tl-size": ["slot", "host", "font", "length-percentage", "stable"],
      "--fy-tl-scale-x": ["slot", "host", "font", "number", "stable"],
      "--fy-tl-scale-y": ["slot", "host", "font", "number", "stable"],
      "--fy-tl-rotate": ["slot", "host", "font", "angle", "stable"],
      "--fy-tl-weight": ["slot", "host", "font", "font-weight", "stable"],
      "--fy-tl-stroke": ["slot", "host", "font", "length", "stable"],
      "--fy-tl-clip": ["slot", "host", "font", "clip-path", "stable"],
      "--fy-tl-dilate": ["slot", "host", "font", "filter", "stable"],
      "--fy-tlo-glyph-text": ["slot", "host", "font", "string", "stable"],
      "--fy-tlo-glyph-candidate": ["slot", "host", "font", "string", "stable"],
      "--fy-tlo-top": ["slot", "host", "font", "length-percentage", "stable"],
      "--fy-tlo-left": ["slot", "host", "font", "length-percentage", "stable"],
      "--fy-tlo-size": ["slot", "host", "font", "length-percentage", "stable"],
      "--fy-tlo-scale-x": ["slot", "host", "font", "number", "stable"],
      "--fy-tlo-scale-y": ["slot", "host", "font", "number", "stable"],
      "--fy-tlo-rotate": ["slot", "host", "font", "angle", "stable"],
      "--fy-tlo-weight": ["slot", "host", "font", "font-weight", "stable"],
      "--fy-tlo-stroke": ["slot", "host", "font", "length", "stable"],
      "--fy-tlo-clip": ["slot", "host", "font", "clip-path", "stable"],
      "--fy-tlo-dilate": ["slot", "host", "font", "filter", "stable"],
      "--fy-tlc-glyph-text": ["slot", "host", "font", "string", "stable"],
      "--fy-tlc-glyph-candidate": ["slot", "host", "font", "string", "stable"],
      "--fy-tlc-top": ["slot", "host", "font", "length-percentage", "stable"],
      "--fy-tlc-left": ["slot", "host", "font", "length-percentage", "stable"],
      "--fy-tlc-size": ["slot", "host", "font", "length-percentage", "stable"],
      "--fy-tlc-scale-x": ["slot", "host", "font", "number", "stable"],
      "--fy-tlc-scale-y": ["slot", "host", "font", "number", "stable"],
      "--fy-tlc-rotate": ["slot", "host", "font", "angle", "stable"],
      "--fy-tlc-weight": ["slot", "host", "font", "font-weight", "stable"],
      "--fy-tlc-stroke": ["slot", "host", "font", "length", "stable"],
      "--fy-tlc-clip": ["slot", "host", "font", "clip-path", "stable"],
      "--fy-tlc-dilate": ["slot", "host", "font", "filter", "stable"],
      "--fy-tls-glyph-text": ["slot", "host", "font", "string", "stable"],
      "--fy-tls-glyph-candidate": ["slot", "host", "font", "string", "stable"],
      "--fy-tls-top": ["slot", "host", "font", "length-percentage", "stable"],
      "--fy-tls-left": ["slot", "host", "font", "length-percentage", "stable"],
      "--fy-tls-size": ["slot", "host", "font", "length-percentage", "stable"],
      "--fy-tls-scale-x": ["slot", "host", "font", "number", "stable"],
      "--fy-tls-scale-y": ["slot", "host", "font", "number", "stable"],
      "--fy-tls-rotate": ["slot", "host", "font", "angle", "stable"],
      "--fy-tls-weight": ["slot", "host", "font", "font-weight", "stable"],
      "--fy-tls-stroke": ["slot", "host", "font", "length", "stable"],
      "--fy-tls-clip": ["slot", "host", "font", "clip-path", "stable"],
      "--fy-tls-dilate": ["slot", "host", "font", "filter", "stable"],
      "--fy-ttl-glyph-text": ["slot", "host", "font", "string", "stable"],
      "--fy-ttl-glyph-candidate": ["slot", "host", "font", "string", "stable"],
      "--fy-ttl-top": ["slot", "host", "font", "length-percentage", "stable"],
      "--fy-ttl-left": ["slot", "host", "font", "length-percentage", "stable"],
      "--fy-ttl-size": ["slot", "host", "font", "length-percentage", "stable"],
      "--fy-ttl-scale-x": ["slot", "host", "font", "number", "stable"],
      "--fy-ttl-scale-y": ["slot", "host", "font", "number", "stable"],
      "--fy-ttl-rotate": ["slot", "host", "font", "angle", "stable"],
      "--fy-ttl-weight": ["slot", "host", "font", "font-weight", "stable"],
      "--fy-ttl-stroke": ["slot", "host", "font", "length", "stable"],
      "--fy-ttl-clip": ["slot", "host", "font", "clip-path", "stable"],
      "--fy-ttl-dilate": ["slot", "host", "font", "filter", "stable"],
      "--fy-h-glyph-text": ["slot", "host", "font", "string", "stable"],
      "--fy-h-glyph-candidate": ["slot", "host", "font", "string", "stable"],
      "--fy-h-top": ["slot", "host", "font", "length-percentage", "stable"],
      "--fy-h-left": ["slot", "host", "font", "length-percentage", "stable"],
      "--fy-h-size": ["slot", "host", "font", "length-percentage", "stable"],
      "--fy-h-scale-x": ["slot", "host", "font", "number", "stable"],
      "--fy-h-scale-y": ["slot", "host", "font", "number", "stable"],
      "--fy-h-rotate": ["slot", "host", "font", "angle", "stable"],
      "--fy-h-weight": ["slot", "host", "font", "font-weight", "stable"],
      "--fy-h-stroke": ["slot", "host", "font", "length", "stable"],
      "--fy-h-clip": ["slot", "host", "font", "clip-path", "stable"],
      "--fy-h-dilate": ["slot", "host", "font", "filter", "stable"],
      "--fy-hs-glyph-text": ["slot", "host", "font", "string", "stable"],
      "--fy-hs-glyph-candidate": ["slot", "host", "font", "string", "stable"],
      "--fy-hs-top": ["slot", "host", "font", "length-percentage", "stable"],
      "--fy-hs-left": ["slot", "host", "font", "length-percentage", "stable"],
      "--fy-hs-size": ["slot", "host", "font", "length-percentage", "stable"],
      "--fy-hs-scale-x": ["slot", "host", "font", "number", "stable"],
      "--fy-hs-scale-y": ["slot", "host", "font", "number", "stable"],
      "--fy-hs-rotate": ["slot", "host", "font", "angle", "stable"],
      "--fy-hs-weight": ["slot", "host", "font", "font-weight", "stable"],
      "--fy-hs-stroke": ["slot", "host", "font", "length", "stable"],
      "--fy-hs-clip": ["slot", "host", "font", "clip-path", "stable"],
      "--fy-hs-dilate": ["slot", "host", "font", "filter", "stable"],
      "--fy-hts-glyph-text": ["slot", "host", "font", "string", "stable"],
      "--fy-hts-glyph-candidate": ["slot", "host", "font", "string", "stable"],
      "--fy-hts-top": ["slot", "host", "font", "length-percentage", "stable"],
      "--fy-hts-left": ["slot", "host", "font", "length-percentage", "stable"],
      "--fy-hts-size": ["slot", "host", "font", "length-percentage", "stable"],
      "--fy-hts-scale-x": ["slot", "host", "font", "number", "stable"],
      "--fy-hts-scale-y": ["slot", "host", "font", "number", "stable"],
      "--fy-hts-rotate": ["slot", "host", "font", "angle", "stable"],
      "--fy-hts-weight": ["slot", "host", "font", "font-weight", "stable"],
      "--fy-hts-stroke": ["slot", "host", "font", "length", "stable"],
      "--fy-hts-clip": ["slot", "host", "font", "clip-path", "stable"],
      "--fy-hts-dilate": ["slot", "host", "font", "filter", "stable"],
      "--fy-tr-glyph-text": ["slot", "host", "font", "string", "stable"],
      "--fy-tr-glyph-candidate": ["slot", "host", "font", "string", "stable"],
      "--fy-tr-top": ["slot", "host", "font", "length-percentage", "stable"],
      "--fy-tr-left": ["slot", "host", "font", "length-percentage", "stable"],
      "--fy-tr-size": ["slot", "host", "font", "length-percentage", "stable"],
      "--fy-tr-scale-x": ["slot", "host", "font", "number", "stable"],
      "--fy-tr-scale-y": ["slot", "host", "font", "number", "stable"],
      "--fy-tr-rotate": ["slot", "host", "font", "angle", "stable"],
      "--fy-tr-weight": ["slot", "host", "font", "font-weight", "stable"],
      "--fy-tr-stroke": ["slot", "host", "font", "length", "stable"],
      "--fy-tr-clip": ["slot", "host", "font", "clip-path", "stable"],
      "--fy-tr-dilate": ["slot", "host", "font", "filter", "stable"],
      "--fy-tro-glyph-text": ["slot", "host", "font", "string", "stable"],
      "--fy-tro-glyph-candidate": ["slot", "host", "font", "string", "stable"],
      "--fy-tro-top": ["slot", "host", "font", "length-percentage", "stable"],
      "--fy-tro-left": ["slot", "host", "font", "length-percentage", "stable"],
      "--fy-tro-size": ["slot", "host", "font", "length-percentage", "stable"],
      "--fy-tro-scale-x": ["slot", "host", "font", "number", "stable"],
      "--fy-tro-scale-y": ["slot", "host", "font", "number", "stable"],
      "--fy-tro-rotate": ["slot", "host", "font", "angle", "stable"],
      "--fy-tro-weight": ["slot", "host", "font", "font-weight", "stable"],
      "--fy-tro-stroke": ["slot", "host", "font", "length", "stable"],
      "--fy-tro-clip": ["slot", "host", "font", "clip-path", "stable"],
      "--fy-tro-dilate": ["slot", "host", "font", "filter", "stable"],
      "--fy-trc-glyph-text": ["slot", "host", "font", "string", "stable"],
      "--fy-trc-glyph-candidate": ["slot", "host", "font", "string", "stable"],
      "--fy-trc-top": ["slot", "host", "font", "length-percentage", "stable"],
      "--fy-trc-left": ["slot", "host", "font", "length-percentage", "stable"],
      "--fy-trc-size": ["slot", "host", "font", "length-percentage", "stable"],
      "--fy-trc-scale-x": ["slot", "host", "font", "number", "stable"],
      "--fy-trc-scale-y": ["slot", "host", "font", "number", "stable"],
      "--fy-trc-rotate": ["slot", "host", "font", "angle", "stable"],
      "--fy-trc-weight": ["slot", "host", "font", "font-weight", "stable"],
      "--fy-trc-stroke": ["slot", "host", "font", "length", "stable"],
      "--fy-trc-clip": ["slot", "host", "font", "clip-path", "stable"],
      "--fy-trc-dilate": ["slot", "host", "font", "filter", "stable"],
      "--fy-mc-glyph-text": ["slot", "host", "font", "string", "stable"],
      "--fy-mc-glyph-candidate": ["slot", "host", "font", "string", "stable"],
      "--fy-mc-top": ["slot", "host", "font", "length-percentage", "stable"],
      "--fy-mc-left": ["slot", "host", "font", "length-percentage", "stable"],
      "--fy-mc-size": ["slot", "host", "font", "length-percentage", "stable"],
      "--fy-mc-scale-x": ["slot", "host", "font", "number", "stable"],
      "--fy-mc-scale-y": ["slot", "host", "font", "number", "stable"],
      "--fy-mc-rotate": ["slot", "host", "font", "angle", "stable"],
      "--fy-mc-weight": ["slot", "host", "font", "font-weight", "stable"],
      "--fy-mc-stroke": ["slot", "host", "font", "length", "stable"],
      "--fy-mc-clip": ["slot", "host", "font", "clip-path", "stable"],
      "--fy-mc-dilate": ["slot", "host", "font", "filter", "stable"],
      "--fy-m-glyph-text": ["slot", "host", "font", "string", "stable"],
      "--fy-m-glyph-candidate": ["slot", "host", "font", "string", "stable"],
      "--fy-m-top": ["slot", "host", "font", "length-percentage", "stable"],
      "--fy-m-left": ["slot", "host", "font", "length-percentage", "stable"],
      "--fy-m-size": ["slot", "host", "font", "length-percentage", "stable"],
      "--fy-m-scale-x": ["slot", "host", "font", "number", "stable"],
      "--fy-m-scale-y": ["slot", "host", "font", "number", "stable"],
      "--fy-m-rotate": ["slot", "host", "font", "angle", "stable"],
      "--fy-m-weight": ["slot", "host", "font", "font-weight", "stable"],
      "--fy-m-stroke": ["slot", "host", "font", "length", "stable"],
      "--fy-m-clip": ["slot", "host", "font", "clip-path", "stable"],
      "--fy-m-dilate": ["slot", "host", "font", "filter", "stable"],
      "--fy-mt-glyph-text": ["slot", "host", "font", "string", "stable"],
      "--fy-mt-glyph-candidate": ["slot", "host", "font", "string", "stable"],
      "--fy-mt-top": ["slot", "host", "font", "length-percentage", "stable"],
      "--fy-mt-left": ["slot", "host", "font", "length-percentage", "stable"],
      "--fy-mt-size": ["slot", "host", "font", "length-percentage", "stable"],
      "--fy-mt-scale-x": ["slot", "host", "font", "number", "stable"],
      "--fy-mt-scale-y": ["slot", "host", "font", "number", "stable"],
      "--fy-mt-rotate": ["slot", "host", "font", "angle", "stable"],
      "--fy-mt-weight": ["slot", "host", "font", "font-weight", "stable"],
      "--fy-mt-stroke": ["slot", "host", "font", "length", "stable"],
      "--fy-mt-clip": ["slot", "host", "font", "clip-path", "stable"],
      "--fy-mt-dilate": ["slot", "host", "font", "filter", "stable"],
      "--fy-mx-glyph-text": ["slot", "host", "font", "string", "stable"],
      "--fy-mx-glyph-candidate": ["slot", "host", "font", "string", "stable"],
      "--fy-mx-top": ["slot", "host", "font", "length-percentage", "stable"],
      "--fy-mx-left": ["slot", "host", "font", "length-percentage", "stable"],
      "--fy-mx-size": ["slot", "host", "font", "length-percentage", "stable"],
      "--fy-mx-scale-x": ["slot", "host", "font", "number", "stable"],
      "--fy-mx-scale-y": ["slot", "host", "font", "number", "stable"],
      "--fy-mx-rotate": ["slot", "host", "font", "angle", "stable"],
      "--fy-mx-weight": ["slot", "host", "font", "font-weight", "stable"],
      "--fy-mx-stroke": ["slot", "host", "font", "length", "stable"],
      "--fy-mx-clip": ["slot", "host", "font", "clip-path", "stable"],
      "--fy-mx-dilate": ["slot", "host", "font", "filter", "stable"],
      "--fy-mw-glyph-text": ["slot", "host", "font", "string", "stable"],
      "--fy-mw-glyph-candidate": ["slot", "host", "font", "string", "stable"],
      "--fy-mw-top": ["slot", "host", "font", "length-percentage", "stable"],
      "--fy-mw-left": ["slot", "host", "font", "length-percentage", "stable"],
      "--fy-mw-size": ["slot", "host", "font", "length-percentage", "stable"],
      "--fy-mw-scale-x": ["slot", "host", "font", "number", "stable"],
      "--fy-mw-scale-y": ["slot", "host", "font", "number", "stable"],
      "--fy-mw-rotate": ["slot", "host", "font", "angle", "stable"],
      "--fy-mw-weight": ["slot", "host", "font", "font-weight", "stable"],
      "--fy-mw-stroke": ["slot", "host", "font", "length", "stable"],
      "--fy-mw-clip": ["slot", "host", "font", "clip-path", "stable"],
      "--fy-mw-dilate": ["slot", "host", "font", "filter", "stable"],
      "--fy-mtw-glyph-text": ["slot", "host", "font", "string", "stable"],
      "--fy-mtw-glyph-candidate": ["slot", "host", "font", "string", "stable"],
      "--fy-mtw-top": ["slot", "host", "font", "length-percentage", "stable"],
      "--fy-mtw-left": ["slot", "host", "font", "length-percentage", "stable"],
      "--fy-mtw-size": ["slot", "host", "font", "length-percentage", "stable"],
      "--fy-mtw-scale-x": ["slot", "host", "font", "number", "stable"],
      "--fy-mtw-scale-y": ["slot", "host", "font", "number", "stable"],
      "--fy-mtw-rotate": ["slot", "host", "font", "angle", "stable"],
      "--fy-mtw-weight": ["slot", "host", "font", "font-weight", "stable"],
      "--fy-mtw-stroke": ["slot", "host", "font", "length", "stable"],
      "--fy-mtw-clip": ["slot", "host", "font", "clip-path", "stable"],
      "--fy-mtw-dilate": ["slot", "host", "font", "filter", "stable"],
      "--fy-xb-glyph-text": ["slot", "host", "font", "string", "stable"],
      "--fy-xb-glyph-candidate": ["slot", "host", "font", "string", "stable"],
      "--fy-xb-top": ["slot", "host", "font", "length-percentage", "stable"],
      "--fy-xb-left": ["slot", "host", "font", "length-percentage", "stable"],
      "--fy-xb-size": ["slot", "host", "font", "length-percentage", "stable"],
      "--fy-xb-scale-x": ["slot", "host", "font", "number", "stable"],
      "--fy-xb-scale-y": ["slot", "host", "font", "number", "stable"],
      "--fy-xb-rotate": ["slot", "host", "font", "angle", "stable"],
      "--fy-xb-weight": ["slot", "host", "font", "font-weight", "stable"],
      "--fy-xb-stroke": ["slot", "host", "font", "length", "stable"],
      "--fy-xb-clip": ["slot", "host", "font", "clip-path", "stable"],
      "--fy-xb-dilate": ["slot", "host", "font", "filter", "stable"],
      "--fy-ml-glyph-text": ["slot", "host", "font", "string", "stable"],
      "--fy-ml-glyph-candidate": ["slot", "host", "font", "string", "stable"],
      "--fy-ml-top": ["slot", "host", "font", "length-percentage", "stable"],
      "--fy-ml-left": ["slot", "host", "font", "length-percentage", "stable"],
      "--fy-ml-size": ["slot", "host", "font", "length-percentage", "stable"],
      "--fy-ml-scale-x": ["slot", "host", "font", "number", "stable"],
      "--fy-ml-scale-y": ["slot", "host", "font", "number", "stable"],
      "--fy-ml-rotate": ["slot", "host", "font", "angle", "stable"],
      "--fy-ml-weight": ["slot", "host", "font", "font-weight", "stable"],
      "--fy-ml-stroke": ["slot", "host", "font", "length", "stable"],
      "--fy-ml-clip": ["slot", "host", "font", "clip-path", "stable"],
      "--fy-ml-dilate": ["slot", "host", "font", "filter", "stable"],
      "--fy-mtl-glyph-text": ["slot", "host", "font", "string", "stable"],
      "--fy-mtl-glyph-candidate": ["slot", "host", "font", "string", "stable"],
      "--fy-mtl-top": ["slot", "host", "font", "length-percentage", "stable"],
      "--fy-mtl-left": ["slot", "host", "font", "length-percentage", "stable"],
      "--fy-mtl-size": ["slot", "host", "font", "length-percentage", "stable"],
      "--fy-mtl-scale-x": ["slot", "host", "font", "number", "stable"],
      "--fy-mtl-scale-y": ["slot", "host", "font", "number", "stable"],
      "--fy-mtl-rotate": ["slot", "host", "font", "angle", "stable"],
      "--fy-mtl-weight": ["slot", "host", "font", "font-weight", "stable"],
      "--fy-mtl-stroke": ["slot", "host", "font", "length", "stable"],
      "--fy-mtl-clip": ["slot", "host", "font", "clip-path", "stable"],
      "--fy-mtl-dilate": ["slot", "host", "font", "filter", "stable"],
      "--fy-xt-glyph-text": ["slot", "host", "font", "string", "stable"],
      "--fy-xt-glyph-candidate": ["slot", "host", "font", "string", "stable"],
      "--fy-xt-top": ["slot", "host", "font", "length-percentage", "stable"],
      "--fy-xt-left": ["slot", "host", "font", "length-percentage", "stable"],
      "--fy-xt-size": ["slot", "host", "font", "length-percentage", "stable"],
      "--fy-xt-scale-x": ["slot", "host", "font", "number", "stable"],
      "--fy-xt-scale-y": ["slot", "host", "font", "number", "stable"],
      "--fy-xt-rotate": ["slot", "host", "font", "angle", "stable"],
      "--fy-xt-weight": ["slot", "host", "font", "font-weight", "stable"],
      "--fy-xt-stroke": ["slot", "host", "font", "length", "stable"],
      "--fy-xt-clip": ["slot", "host", "font", "clip-path", "stable"],
      "--fy-xt-dilate": ["slot", "host", "font", "filter", "stable"],
      "--fy-trs-glyph-text": ["slot", "host", "font", "string", "stable"],
      "--fy-trs-glyph-candidate": ["slot", "host", "font", "string", "stable"],
      "--fy-trs-top": ["slot", "host", "font", "length-percentage", "stable"],
      "--fy-trs-left": ["slot", "host", "font", "length-percentage", "stable"],
      "--fy-trs-size": ["slot", "host", "font", "length-percentage", "stable"],
      "--fy-trs-scale-x": ["slot", "host", "font", "number", "stable"],
      "--fy-trs-scale-y": ["slot", "host", "font", "number", "stable"],
      "--fy-trs-rotate": ["slot", "host", "font", "angle", "stable"],
      "--fy-trs-weight": ["slot", "host", "font", "font-weight", "stable"],
      "--fy-trs-stroke": ["slot", "host", "font", "length", "stable"],
      "--fy-trs-clip": ["slot", "host", "font", "clip-path", "stable"],
      "--fy-trs-dilate": ["slot", "host", "font", "filter", "stable"],
      "--fy-ttr-glyph-text": ["slot", "host", "font", "string", "stable"],
      "--fy-ttr-glyph-candidate": ["slot", "host", "font", "string", "stable"],
      "--fy-ttr-top": ["slot", "host", "font", "length-percentage", "stable"],
      "--fy-ttr-left": ["slot", "host", "font", "length-percentage", "stable"],
      "--fy-ttr-size": ["slot", "host", "font", "length-percentage", "stable"],
      "--fy-ttr-scale-x": ["slot", "host", "font", "number", "stable"],
      "--fy-ttr-scale-y": ["slot", "host", "font", "number", "stable"],
      "--fy-ttr-rotate": ["slot", "host", "font", "angle", "stable"],
      "--fy-ttr-weight": ["slot", "host", "font", "font-weight", "stable"],
      "--fy-ttr-stroke": ["slot", "host", "font", "length", "stable"],
      "--fy-ttr-clip": ["slot", "host", "font", "clip-path", "stable"],
      "--fy-ttr-dilate": ["slot", "host", "font", "filter", "stable"],
      "--fy-bs-glyph-text": ["slot", "host", "font", "string", "stable"],
      "--fy-bs-glyph-candidate": ["slot", "host", "font", "string", "stable"],
      "--fy-bs-top": ["slot", "host", "font", "length-percentage", "stable"],
      "--fy-bs-left": ["slot", "host", "font", "length-percentage", "stable"],
      "--fy-bs-size": ["slot", "host", "font", "length-percentage", "stable"],
      "--fy-bs-scale-x": ["slot", "host", "font", "number", "stable"],
      "--fy-bs-scale-y": ["slot", "host", "font", "number", "stable"],
      "--fy-bs-rotate": ["slot", "host", "font", "angle", "stable"],
      "--fy-bs-weight": ["slot", "host", "font", "font-weight", "stable"],
      "--fy-bs-stroke": ["slot", "host", "font", "length", "stable"],
      "--fy-bs-clip": ["slot", "host", "font", "clip-path", "stable"],
      "--fy-bs-dilate": ["slot", "host", "font", "filter", "stable"],
      "--fy-b-glyph-text": ["slot", "host", "font", "string", "stable"],
      "--fy-b-glyph-candidate": ["slot", "host", "font", "string", "stable"],
      "--fy-b-top": ["slot", "host", "font", "length-percentage", "stable"],
      "--fy-b-left": ["slot", "host", "font", "length-percentage", "stable"],
      "--fy-b-size": ["slot", "host", "font", "length-percentage", "stable"],
      "--fy-b-scale-x": ["slot", "host", "font", "number", "stable"],
      "--fy-b-scale-y": ["slot", "host", "font", "number", "stable"],
      "--fy-b-rotate": ["slot", "host", "font", "angle", "stable"],
      "--fy-b-weight": ["slot", "host", "font", "font-weight", "stable"],
      "--fy-b-stroke": ["slot", "host", "font", "length", "stable"],
      "--fy-b-clip": ["slot", "host", "font", "clip-path", "stable"],
      "--fy-b-dilate": ["slot", "host", "font", "filter", "stable"],
      "--fy-brs-glyph-text": ["slot", "host", "font", "string", "stable"],
      "--fy-brs-glyph-candidate": ["slot", "host", "font", "string", "stable"],
      "--fy-brs-top": ["slot", "host", "font", "length-percentage", "stable"],
      "--fy-brs-left": ["slot", "host", "font", "length-percentage", "stable"],
      "--fy-brs-size": ["slot", "host", "font", "length-percentage", "stable"],
      "--fy-brs-scale-x": ["slot", "host", "font", "number", "stable"],
      "--fy-brs-scale-y": ["slot", "host", "font", "number", "stable"],
      "--fy-brs-rotate": ["slot", "host", "font", "angle", "stable"],
      "--fy-brs-weight": ["slot", "host", "font", "font-weight", "stable"],
      "--fy-brs-stroke": ["slot", "host", "font", "length", "stable"],
      "--fy-brs-clip": ["slot", "host", "font", "clip-path", "stable"],
      "--fy-brs-dilate": ["slot", "host", "font", "filter", "stable"],
      "--fy-bbrs-glyph-text": ["slot", "host", "font", "string", "stable"],
      "--fy-bbrs-glyph-candidate": ["slot", "host", "font", "string", "stable"],
      "--fy-bbrs-top": ["slot", "host", "font", "length-percentage", "stable"],
      "--fy-bbrs-left": ["slot", "host", "font", "length-percentage", "stable"],
      "--fy-bbrs-size": ["slot", "host", "font", "length-percentage", "stable"],
      "--fy-bbrs-scale-x": ["slot", "host", "font", "number", "stable"],
      "--fy-bbrs-scale-y": ["slot", "host", "font", "number", "stable"],
      "--fy-bbrs-rotate": ["slot", "host", "font", "angle", "stable"],
      "--fy-bbrs-weight": ["slot", "host", "font", "font-weight", "stable"],
      "--fy-bbrs-stroke": ["slot", "host", "font", "length", "stable"],
      "--fy-bbrs-clip": ["slot", "host", "font", "clip-path", "stable"],
      "--fy-bbrs-dilate": ["slot", "host", "font", "filter", "stable"],
      "--fy-bx-glyph-text": ["slot", "host", "font", "string", "stable"],
      "--fy-bx-glyph-candidate": ["slot", "host", "font", "string", "stable"],
      "--fy-bx-top": ["slot", "host", "font", "length-percentage", "stable"],
      "--fy-bx-left": ["slot", "host", "font", "length-percentage", "stable"],
      "--fy-bx-size": ["slot", "host", "font", "length-percentage", "stable"],
      "--fy-bx-scale-x": ["slot", "host", "font", "number", "stable"],
      "--fy-bx-scale-y": ["slot", "host", "font", "number", "stable"],
      "--fy-bx-rotate": ["slot", "host", "font", "angle", "stable"],
      "--fy-bx-weight": ["slot", "host", "font", "font-weight", "stable"],
      "--fy-bx-stroke": ["slot", "host", "font", "length", "stable"],
      "--fy-bx-clip": ["slot", "host", "font", "clip-path", "stable"],
      "--fy-bx-dilate": ["slot", "host", "font", "filter", "stable"],
      "--fy-bw-glyph-text": ["slot", "host", "font", "string", "stable"],
      "--fy-bw-glyph-candidate": ["slot", "host", "font", "string", "stable"],
      "--fy-bw-top": ["slot", "host", "font", "length-percentage", "stable"],
      "--fy-bw-left": ["slot", "host", "font", "length-percentage", "stable"],
      "--fy-bw-size": ["slot", "host", "font", "length-percentage", "stable"],
      "--fy-bw-scale-x": ["slot", "host", "font", "number", "stable"],
      "--fy-bw-scale-y": ["slot", "host", "font", "number", "stable"],
      "--fy-bw-rotate": ["slot", "host", "font", "angle", "stable"],
      "--fy-bw-weight": ["slot", "host", "font", "font-weight", "stable"],
      "--fy-bw-stroke": ["slot", "host", "font", "length", "stable"],
      "--fy-bw-clip": ["slot", "host", "font", "clip-path", "stable"],
      "--fy-bw-dilate": ["slot", "host", "font", "filter", "stable"],
      "--fy-brw-glyph-text": ["slot", "host", "font", "string", "stable"],
      "--fy-brw-glyph-candidate": ["slot", "host", "font", "string", "stable"],
      "--fy-brw-top": ["slot", "host", "font", "length-percentage", "stable"],
      "--fy-brw-left": ["slot", "host", "font", "length-percentage", "stable"],
      "--fy-brw-size": ["slot", "host", "font", "length-percentage", "stable"],
      "--fy-brw-scale-x": ["slot", "host", "font", "number", "stable"],
      "--fy-brw-scale-y": ["slot", "host", "font", "number", "stable"],
      "--fy-brw-rotate": ["slot", "host", "font", "angle", "stable"],
      "--fy-brw-weight": ["slot", "host", "font", "font-weight", "stable"],
      "--fy-brw-stroke": ["slot", "host", "font", "length", "stable"],
      "--fy-brw-clip": ["slot", "host", "font", "clip-path", "stable"],
      "--fy-brw-dilate": ["slot", "host", "font", "filter", "stable"],
      "--fy-bbw-glyph-text": ["slot", "host", "font", "string", "stable"],
      "--fy-bbw-glyph-candidate": ["slot", "host", "font", "string", "stable"],
      "--fy-bbw-top": ["slot", "host", "font", "length-percentage", "stable"],
      "--fy-bbw-left": ["slot", "host", "font", "length-percentage", "stable"],
      "--fy-bbw-size": ["slot", "host", "font", "length-percentage", "stable"],
      "--fy-bbw-scale-x": ["slot", "host", "font", "number", "stable"],
      "--fy-bbw-scale-y": ["slot", "host", "font", "number", "stable"],
      "--fy-bbw-rotate": ["slot", "host", "font", "angle", "stable"],
      "--fy-bbw-weight": ["slot", "host", "font", "font-weight", "stable"],
      "--fy-bbw-stroke": ["slot", "host", "font", "length", "stable"],
      "--fy-bbw-clip": ["slot", "host", "font", "clip-path", "stable"],
      "--fy-bbw-dilate": ["slot", "host", "font", "filter", "stable"],
      "--fy-xl-glyph-text": ["slot", "host", "font", "string", "stable"],
      "--fy-xl-glyph-candidate": ["slot", "host", "font", "string", "stable"],
      "--fy-xl-top": ["slot", "host", "font", "length-percentage", "stable"],
      "--fy-xl-left": ["slot", "host", "font", "length-percentage", "stable"],
      "--fy-xl-size": ["slot", "host", "font", "length-percentage", "stable"],
      "--fy-xl-scale-x": ["slot", "host", "font", "number", "stable"],
      "--fy-xl-scale-y": ["slot", "host", "font", "number", "stable"],
      "--fy-xl-rotate": ["slot", "host", "font", "angle", "stable"],
      "--fy-xl-weight": ["slot", "host", "font", "font-weight", "stable"],
      "--fy-xl-stroke": ["slot", "host", "font", "length", "stable"],
      "--fy-xl-clip": ["slot", "host", "font", "clip-path", "stable"],
      "--fy-xl-dilate": ["slot", "host", "font", "filter", "stable"],
      "--fy-bl-glyph-text": ["slot", "host", "font", "string", "stable"],
      "--fy-bl-glyph-candidate": ["slot", "host", "font", "string", "stable"],
      "--fy-bl-top": ["slot", "host", "font", "length-percentage", "stable"],
      "--fy-bl-left": ["slot", "host", "font", "length-percentage", "stable"],
      "--fy-bl-size": ["slot", "host", "font", "length-percentage", "stable"],
      "--fy-bl-scale-x": ["slot", "host", "font", "number", "stable"],
      "--fy-bl-scale-y": ["slot", "host", "font", "number", "stable"],
      "--fy-bl-rotate": ["slot", "host", "font", "angle", "stable"],
      "--fy-bl-weight": ["slot", "host", "font", "font-weight", "stable"],
      "--fy-bl-stroke": ["slot", "host", "font", "length", "stable"],
      "--fy-bl-clip": ["slot", "host", "font", "clip-path", "stable"],
      "--fy-bl-dilate": ["slot", "host", "font", "filter", "stable"],
      "--fy-blr-glyph-text": ["slot", "host", "font", "string", "stable"],
      "--fy-blr-glyph-candidate": ["slot", "host", "font", "string", "stable"],
      "--fy-blr-top": ["slot", "host", "font", "length-percentage", "stable"],
      "--fy-blr-left": ["slot", "host", "font", "length-percentage", "stable"],
      "--fy-blr-size": ["slot", "host", "font", "length-percentage", "stable"],
      "--fy-blr-scale-x": ["slot", "host", "font", "number", "stable"],
      "--fy-blr-scale-y": ["slot", "host", "font", "number", "stable"],
      "--fy-blr-rotate": ["slot", "host", "font", "angle", "stable"],
      "--fy-blr-weight": ["slot", "host", "font", "font-weight", "stable"],
      "--fy-blr-stroke": ["slot", "host", "font", "length", "stable"],
      "--fy-blr-clip": ["slot", "host", "font", "clip-path", "stable"],
      "--fy-blr-dilate": ["slot", "host", "font", "filter", "stable"],
      "--fy-bbl-glyph-text": ["slot", "host", "font", "string", "stable"],
      "--fy-bbl-glyph-candidate": ["slot", "host", "font", "string", "stable"],
      "--fy-bbl-top": ["slot", "host", "font", "length-percentage", "stable"],
      "--fy-bbl-left": ["slot", "host", "font", "length-percentage", "stable"],
      "--fy-bbl-size": ["slot", "host", "font", "length-percentage", "stable"],
      "--fy-bbl-scale-x": ["slot", "host", "font", "number", "stable"],
      "--fy-bbl-scale-y": ["slot", "host", "font", "number", "stable"],
      "--fy-bbl-rotate": ["slot", "host", "font", "angle", "stable"],
      "--fy-bbl-weight": ["slot", "host", "font", "font-weight", "stable"],
      "--fy-bbl-stroke": ["slot", "host", "font", "length", "stable"],
      "--fy-bbl-clip": ["slot", "host", "font", "clip-path", "stable"],
      "--fy-bbl-dilate": ["slot", "host", "font", "filter", "stable"],
      "--fy-xr-glyph-text": ["slot", "host", "font", "string", "stable"],
      "--fy-xr-glyph-candidate": ["slot", "host", "font", "string", "stable"],
      "--fy-xr-top": ["slot", "host", "font", "length-percentage", "stable"],
      "--fy-xr-left": ["slot", "host", "font", "length-percentage", "stable"],
      "--fy-xr-size": ["slot", "host", "font", "length-percentage", "stable"],
      "--fy-xr-scale-x": ["slot", "host", "font", "number", "stable"],
      "--fy-xr-scale-y": ["slot", "host", "font", "number", "stable"],
      "--fy-xr-rotate": ["slot", "host", "font", "angle", "stable"],
      "--fy-xr-weight": ["slot", "host", "font", "font-weight", "stable"],
      "--fy-xr-stroke": ["slot", "host", "font", "length", "stable"],
      "--fy-xr-clip": ["slot", "host", "font", "clip-path", "stable"],
      "--fy-xr-dilate": ["slot", "host", "font", "filter", "stable"],
      "--fy-br-glyph-text": ["slot", "host", "font", "string", "stable"],
      "--fy-br-glyph-candidate": ["slot", "host", "font", "string", "stable"],
      "--fy-br-top": ["slot", "host", "font", "length-percentage", "stable"],
      "--fy-br-left": ["slot", "host", "font", "length-percentage", "stable"],
      "--fy-br-size": ["slot", "host", "font", "length-percentage", "stable"],
      "--fy-br-scale-x": ["slot", "host", "font", "number", "stable"],
      "--fy-br-scale-y": ["slot", "host", "font", "number", "stable"],
      "--fy-br-rotate": ["slot", "host", "font", "angle", "stable"],
      "--fy-br-weight": ["slot", "host", "font", "font-weight", "stable"],
      "--fy-br-stroke": ["slot", "host", "font", "length", "stable"],
      "--fy-br-clip": ["slot", "host", "font", "clip-path", "stable"],
      "--fy-br-dilate": ["slot", "host", "font", "filter", "stable"],
      "--fy-brd-glyph-text": ["slot", "host", "font", "string", "stable"],
      "--fy-brd-glyph-candidate": ["slot", "host", "font", "string", "stable"],
      "--fy-brd-top": ["slot", "host", "font", "length-percentage", "stable"],
      "--fy-brd-left": ["slot", "host", "font", "length-percentage", "stable"],
      "--fy-brd-size": ["slot", "host", "font", "length-percentage", "stable"],
      "--fy-brd-scale-x": ["slot", "host", "font", "number", "stable"],
      "--fy-brd-scale-y": ["slot", "host", "font", "number", "stable"],
      "--fy-brd-rotate": ["slot", "host", "font", "angle", "stable"],
      "--fy-brd-weight": ["slot", "host", "font", "font-weight", "stable"],
      "--fy-brd-stroke": ["slot", "host", "font", "length", "stable"],
      "--fy-brd-clip": ["slot", "host", "font", "clip-path", "stable"],
      "--fy-brd-dilate": ["slot", "host", "font", "filter", "stable"],
      "--fy-bbrd-glyph-text": ["slot", "host", "font", "string", "stable"],
      "--fy-bbrd-glyph-candidate": ["slot", "host", "font", "string", "stable"],
      "--fy-bbrd-top": ["slot", "host", "font", "length-percentage", "stable"],
      "--fy-bbrd-left": ["slot", "host", "font", "length-percentage", "stable"],
      "--fy-bbrd-size": ["slot", "host", "font", "length-percentage", "stable"],
      "--fy-bbrd-scale-x": ["slot", "host", "font", "number", "stable"],
      "--fy-bbrd-scale-y": ["slot", "host", "font", "number", "stable"],
      "--fy-bbrd-rotate": ["slot", "host", "font", "angle", "stable"],
      "--fy-bbrd-weight": ["slot", "host", "font", "font-weight", "stable"],
      "--fy-bbrd-stroke": ["slot", "host", "font", "length", "stable"],
      "--fy-bbrd-clip": ["slot", "host", "font", "clip-path", "stable"],
      "--fy-bbrd-dilate": ["slot", "host", "font", "filter", "stable"],
      "--fy-blb-glyph-text": ["slot", "host", "font", "string", "reserved"],
      "--fy-blb-glyph-candidate": ["slot", "host", "font", "string", "reserved"],
      "--fy-blb-top": ["slot", "host", "font", "length-percentage", "reserved"],
      "--fy-blb-left": ["slot", "host", "font", "length-percentage", "reserved"],
      "--fy-blb-size": ["slot", "host", "font", "length-percentage", "reserved"],
      "--fy-blb-scale-x": ["slot", "host", "font", "number", "reserved"],
      "--fy-blb-scale-y": ["slot", "host", "font", "number", "reserved"],
      "--fy-blb-rotate": ["slot", "host", "font", "angle", "reserved"],
      "--fy-blb-weight": ["slot", "host", "font", "font-weight", "reserved"],
      "--fy-blb-stroke": ["slot", "host", "font", "length", "reserved"],
      "--fy-blb-clip": ["slot", "host", "font", "clip-path", "reserved"],
      "--fy-blb-dilate": ["slot", "host", "font", "filter", "reserved"],
      "--fy-brb-glyph-text": ["slot", "host", "font", "string", "reserved"],
      "--fy-brb-glyph-candidate": ["slot", "host", "font", "string", "reserved"],
      "--fy-brb-top": ["slot", "host", "font", "length-percentage", "reserved"],
      "--fy-brb-left": ["slot", "host", "font", "length-percentage", "reserved"],
      "--fy-brb-size": ["slot", "host", "font", "length-percentage", "reserved"],
      "--fy-brb-scale-x": ["slot", "host", "font", "number", "reserved"],
      "--fy-brb-scale-y": ["slot", "host", "font", "number", "reserved"],
      "--fy-brb-rotate": ["slot", "host", "font", "angle", "reserved"],
      "--fy-brb-weight": ["slot", "host", "font", "font-weight", "reserved"],
      "--fy-brb-stroke": ["slot", "host", "font", "length", "reserved"],
      "--fy-brb-clip": ["slot", "host", "font", "clip-path", "reserved"],
      "--fy-brb-dilate": ["slot", "host", "font", "filter", "reserved"],
      "--fy-bb-glyph-text": ["slot", "host", "font", "string", "deprecated"],
      "--fy-bb-glyph-candidate": ["slot", "host", "font", "string", "deprecated"],
      "--fy-bb-top": ["slot", "host", "font", "length-percentage", "deprecated"],
      "--fy-bb-left": ["slot", "host", "font", "length-percentage", "deprecated"],
      "--fy-bb-size": ["slot", "host", "font", "length-percentage", "deprecated"],
      "--fy-bb-scale-x": ["slot", "host", "font", "number", "deprecated"],
      "--fy-bb-scale-y": ["slot", "host", "font", "number", "deprecated"],
      "--fy-bb-rotate": ["slot", "host", "font", "angle", "deprecated"],
      "--fy-bb-weight": ["slot", "host", "font", "font-weight", "deprecated"],
      "--fy-bb-stroke": ["slot", "host", "font", "length", "deprecated"],
      "--fy-bb-clip": ["slot", "host", "font", "clip-path", "deprecated"],
      "--fy-bb-dilate": ["slot", "host", "font", "filter", "deprecated"],
      "--fy-bbr-glyph-text": ["slot", "host", "font", "string", "deprecated"],
      "--fy-bbr-glyph-candidate": ["slot", "host", "font", "string", "deprecated"],
      "--fy-bbr-top": ["slot", "host", "font", "length-percentage", "deprecated"],
      "--fy-bbr-left": ["slot", "host", "font", "length-percentage", "deprecated"],
      "--fy-bbr-size": ["slot", "host", "font", "length-percentage", "deprecated"],
      "--fy-bbr-scale-x": ["slot", "host", "font", "number", "deprecated"],
      "--fy-bbr-scale-y": ["slot", "host", "font", "number", "deprecated"],
      "--fy-bbr-rotate": ["slot", "host", "font", "angle", "deprecated"],
      "--fy-bbr-weight": ["slot", "host", "font", "font-weight", "deprecated"],
      "--fy-bbr-stroke": ["slot", "host", "font", "length", "deprecated"],
      "--fy-bbr-clip": ["slot", "host", "font", "clip-path", "deprecated"],
      "--fy-bbr-dilate": ["slot", "host", "font", "filter", "deprecated"]
    }
  };
  // END GENERATED CSS CONTRACT: lint-registry

  var LAYERS = DIGEST.layers.slice(); // 생성 요약(spec/css-variables.json) — 작업실 공용 표 font-studio-util.js LAYERS와 시험이 대조한다
  var FONT_LAYER = LAYERS[0];
  var JAMO_LAYER = LAYERS[1];
  var CONTEXT_LAYER = LAYERS[2];
  /* 고정 글꼴 모양(ADR-030 §2): 코어가 생성하는 모양 값(font-kku.shape) 위의 손 보정 계층. 글꼴은 font-kku.tune 블록에 모양 보정
   * 변수(level tune)만 선언한다. 그 블록을 가진 글꼴은 첫 문장에 다섯 계층을 밝힌다 — 코어보다 먼저 실리면 tune이 shape 앞에 놓인다. */
  var SHAPE_LAYERS = DIGEST.shapeLayers;
  var TUNE_LAYER = SHAPE_LAYERS[1];
  var TUNE_STATEMENT_LAYERS = LAYERS.concat(SHAPE_LAYERS);

  /* Every finding code. The message says what to do; the code is stable
   * (tests, Studio data-code, docs). */
  var CODES = {
    syntax: "CSS 구문 오류 — 브라우저가 복구하거나 버리는 부분",
    "layer-statement": "첫 문장은 @layer font-kku.font, font-kku.jamo, font-kku.context; 이다(font-kku.tune 블록이 있으면 font-kku.shape, font-kku.tune까지 다섯)",
    "top-level": "최상위에는 세 레이어 블록과 @font-face만 둔다",
    import: "폰트는 @import를 쓰지 않는다(alias shim만 예외)",
    "alias-shim": "alias shim은 대상 폰트의 @import \"./<대상>.css\"; 한 줄뿐이다",
    "layer-name": "레이어 블록은 font-kku.font / font-kku.jamo / font-kku.context와 고정 글꼴 모양의 손 보정 font-kku.tune뿐이다",
    "anonymous-layer": "이름 없는 @layer 블록은 쓸 수 없다",
    "nested-layer": "레이어 안에 @layer를 다시 두지 않는다",
    condition: "레이어 안 조건부 그룹은 @media·@supports뿐이다(Studio가 평가할 수 없는 조건 금지)",
    "at-rule": "레이어 안에는 스타일 규칙과 @media·@supports만 둔다",
    nesting: "CSS nesting(중첩 규칙, &)은 쓸 수 없다",
    important: "!important는 쓸 수 없다(레이어 순서가 뒤집혀 페이지 CSS를 이긴다)",
    scope: "모든 셀렉터는 :where([data-fy-font=\"<id>\"])로 시작한다",
    "jamo-selector-compat": "data-jamo의 호환 자모 선택자는 첫가끝 자모 노드와 맞지 않을 수 있다",
    "glyph-runtime-only": "문자 매핑은 브라우저 런타임에서 측정한 뒤 적용한다",
    "has-context": "이웃 자모는 조상 자리 :has() 대신 글자 칸 속성(data-fy-at-<자리>·data-fy-jamos)으로 고른다 — Chromium에서 페이지 :has() 무효화에 묶인다",
    selector: "폰트 셀렉터는 런타임 DOM 계약의 속성과 :is/:where/:not/:has만 쓴다",
    subject: "규칙의 대상은 host이거나 자모 노드다",
    "context-subject": "문맥 규칙의 대상은 조상이 아니라 자모 노드다",
    "layer-mismatch": "규칙은 셀렉터가 정하는 레벨의 레이어에 둔다",
    "custom-property": "폰트가 선언하는 사용자 정의 속성은 등록된 --fy-* 변수뿐이다",
    "unknown-variable": "레지스트리에 없는 --fy-* 변수",
    "page-variable": "페이지 전용 변수는 폰트가 선언하지 않는다",
    "runtime-variable": "런타임이 쓰는 변수는 폰트가 선언하지 않는다",
    "core-variable": "코어 디스패치 변수는 폰트가 선언하지 않는다",
    "retired-slot": "deprecated·reserved slot 변수는 어느 체인에도 없다",
    "variable-scope": "변수의 scope(host/node)와 규칙 대상이 맞아야 한다",
    "variable-layer": "누적 보정 변수는 자기 레벨 레이어에서만 선언한다",
    property: "폰트가 직접 선언하는 속성은 칠하기·글꼴 기능 허용 목록뿐이다",
    "value-type": "값이 레지스트리 type과 맞지 않는다",
    "unitless-zero": "길이 변수에 단위 없는 0을 쓰지 않는다",
    url: "폰트 자산 url()은 폰트 파일 기준 상대 경로(또는 data:)다",
    "font-face": "@font-face에는 font-family와 상대 경로 src가 있어야 한다",
    "font-id": "--fy-font-id와 scope id, 파일 이름이 같아야 한다",
    "font-id-case": "폰트 id(scope·--fy-font-id·파일 이름)는 소문자다 — 런타임이 data-fy-font를 소문자로 찍는다",
    "font-id-reserved": "'고르지 않음'의 이름(auto)은 폰트 id로 쓸 수 없다 — font=\"auto\"는 글꼴을 밝히지 않은 것으로 그린다",
    contract: "--fy-contract: 2를 선언한다",
    material: "--fy-material: system | sprite | bundled를 선언한다",
    "sprite-sheet": "sprite 재료는 --fy-sprite-url(또는 --fy-sprite-image)을 선언한다",
    "sprite-kinds": "sprite 재료는 --fy-sprite-kinds를 선언한다"
  };

  // ── DOM contract (skills/font-kku/references/dom-contract.md §2.3·§4·§5) ──

  /* 글꼴 CSS가 선택자에 쓸 수 있는 DOM 어휘. 정본은 공개 표면의 표 둘이고(spec/public-surface.json의 select,
   * spec/host-options.json의 fontSelect) 위 생성 구간 DIGEST.selectors로 들어온다 — 여기 있는 이름은 글꼴이 기대므로 내부 층일
   * 수 없다(ADR-038). 어휘를 넓히거나 줄이려면 그 표를 고치고 `node scripts/check_css_contract.js --write`를 돈다. */
  var SELECTORS = DIGEST.selectors;
  /* Host output surface a font may add as a condition inside its scope :where. data-fy-face (ADR-024)
   * lets a font paint the element / svg faces apart from its glyph paint — text-shadow and text-stroke
   * do not reach drawn strokes, so a paint-only font gives them colour and --fy-font-* paint there. */
  var HOST_ATTRIBUTES = SELECTORS.host;
  /* Jamo node attributes. Slot/role/kind conditions belong to the font layer,
   * identity conditions to the jamo layer. */
  var NODE_SLOT_ATTRIBUTES = SELECTORS.slot;
  var NODE_IDENTITY_ATTRIBUTES = SELECTORS.identity;
  /* Semantic frame of the whole syllable, stamped on the glyph, cluster
   * wrappers and jamo nodes alike: always a context condition. */
  var FRAME_ATTRIBUTES = SELECTORS.frame;
  /* Attributes that exist only on wrappers (glyph topology, line/word/space). */
  var WRAPPER_ATTRIBUTES = SELECTORS.wrapper;
  var MATERIAL_ATTRIBUTES = SELECTORS.material;
  /* 글자 칸의 자리 자모 data-fy-at-<자리> — 런타임이 그리는(emitted) 자리만 찍는다 */
  var GLYPH_AT_PREFIX = SELECTORS.glyphAtPrefix;
  function glyphAtSlot(name, used) {
    var slot = name.indexOf(GLYPH_AT_PREFIX) === 0 ? name.slice(GLYPH_AT_PREFIX.length) : null;
    if (!slot || !Model.SLOT_CONTRACT[slot] || Model.SLOT_CONTRACT[slot].emitted === false) { return null; }
    if (used) { used.add(glyphAttributes.indexOf(name)); }
    return slot;
  }
  var JAMO_PART_TOKENS = SELECTORS.jamoParts;
  var WRAPPER_PART_TOKENS = SELECTORS.wrapperParts;
  /* Sibling-position pseudo-classes: conditions on the neighbourhood. */
  var STRUCTURAL_PSEUDO = [
    "first-child", "last-child", "only-child", "nth-child", "nth-last-child", "first-of-type",
    "last-of-type", "only-of-type", "nth-of-type", "nth-last-of-type", "empty"
  ];
  var SUPPORTED_CONDITIONS = ["media", "supports"];

  // ── Property allowlist ──────────────────────────────────────────────────
  /* The core rules are unlayered, so a font cannot win on any property the
   * core declares, and anything that moves, sizes, transforms, clips, strokes
   * or paints the box of a jamo node (position, inset, margin, padding, size,
   * transform and the individual translate/rotate/scale, zoom, offset-*,
   * writing-mode, direction, spacing, font-size/weight/family, line-height,
   * -webkit-text-stroke(-width), clip-path, mask, background, filter …)
   * belongs to the core and is reached through level variables only. What a
   * font may declare directly is the paint of the glyph ink and, on the host,
   * font features the jamo nodes inherit (the core gives nodes `font: inherit`). */
  var PAINT_PROPERTIES = [
    "color", "-webkit-text-fill-color", "-webkit-text-stroke-color", "text-shadow", "paint-order", "opacity",
    "text-decoration", "text-decoration-line", "text-decoration-color", "text-decoration-style",
    "text-decoration-thickness", "text-decoration-skip-ink", "text-underline-offset", "text-underline-position"
  ];
  var HOST_TEXT_PROPERTIES = [
    "font-feature-settings", "font-variation-settings", "font-kerning", "font-variant", "font-variant-ligatures",
    "font-variant-caps", "font-variant-numeric", "font-variant-east-asian", "font-variant-alternates",
    "font-variant-position", "font-variant-emoji", "font-optical-sizing", "font-synthesis", "font-synthesis-weight",
    "font-synthesis-style", "font-synthesis-small-caps", "font-synthesis-position", "font-palette",
    "font-language-override", "font-style", "font-stretch", "font-width", "text-rendering",
    "-webkit-font-smoothing", "-moz-osx-font-smoothing", "font-smooth"
  ];
  var CORE_GEOMETRY = /^(?:-webkit-)?(?:margin|padding|inset|top|left|right|bottom|position|transform|translate|rotate|scale|zoom|offset|font|font-size|font-weight|font-family|line-height|text-stroke|clip|clip-path|mask|background|filter|backdrop-filter|inline-size|block-size|width|height|min-|max-|overflow|display|writing-mode|direction|letter-spacing|word-spacing|white-space|vertical-align|perspective|contain|content|float|all)/;
  var CORE_OWNED_HINT = "레벨 변수로 코어와 통신합니다 — 위치 --fy-<slot>-top/left·--fy-jamo-dx/dy·--fy-case-dx/dy·--fy-ctx-dx/dy·--fy-syl-dx/dy, 크기 --fy-<slot>-size, 변형 --fy-<slot>-scale-x/y·rotate, 굵기·획 --fy-<slot>-weight/stroke·--fy-font-weight/stroke, 잘라내기 --fy-<slot>-clip, sprite 획 --fy-<slot>-dilate";

  // ── Small helpers ──────────────────────────────────────────────────────

  function has(list, value) {
    return list.indexOf(value) >= 0;
  }

  function own(object, key) {
    return Object.prototype.hasOwnProperty.call(object, key);
  }

  function fontIdFromFile(fileName) {
    if (!fileName) {
      return null;
    }
    var base = String(fileName).split(/[\\/]/).pop();
    return base.replace(/\.css$/i, "");
  }

  /* Font names are trimmed and ASCII-case-insensitive; the runtime stamps
   * the lowercase name in data-fy-font (font-kku.js foldFontName). */
  function foldCase(value) {
    return String(value == null ? "" : value).replace(/[A-Z]+/g, function (letters) { return letters.toLowerCase(); });
  }

  function caseMessage(id, where) {
    return where + " \"" + id + "\"에 대문자가 있습니다 — 런타임은 폰트 이름을 ASCII 소문자로 정규화해 host에 data-fy-font=\"" + foldCase(id) +
      "\"로 찍으므로 대문자 id의 scope는 어떤 host에도 맞지 않습니다. scope·--fy-font-id·파일 이름을 \"" + foldCase(id) + "\"로 씁니다";
  }

  function shorten(text, limit) {
    var value = String(text).replace(/\s+/g, " ").trim();
    var max = limit || 90;
    return value.length > max ? value.slice(0, max - 1) + "…" : value;
  }

  /* Comments removed, strings kept intact. */
  function stripComments(value) {
    return Model.withoutComments(value).trim();
  }

  function unquote(value) {
    var text = String(value).trim();
    if (text.length >= 2 && (text[0] === '"' || text[0] === "'") && text[text.length - 1] === text[0]) {
      return text.slice(1, -1);
    }
    return text;
  }

  // ── Value tokens ───────────────────────────────────────────────────────
  /* A small CSS component-value tokenizer: enough to type-check registry
   * values and to find url() and var() anywhere in a value. */

  var NUMBER = /^[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?/;

  function isNameStart(char) {
    return /[A-Za-z_\u0080-￿\\]/.test(char || "");
  }

  /* 이름 속 이스케이프 하나의 길이 — 16진 여섯 자리까지와 뒤 빈칸 하나(\\75 rl → url), 아니면 글자 하나 */
  var ESCAPE = /^\\(?:[0-9a-f]{1,6}(?:\r\n|[ \t\r\n\f])?|[\s\S]|$)/i;

  /* 브라우저가 읽는 주소: 이스케이프를 풀고, 문자열 안에서 줄을 잇는 \\+줄바꿈은 없앤다 */
  function urlText(value) {
    return Model.unescapeIdent(String(value).replace(/\\(?:\r\n|[\r\n\f])/g, ""));
  }

  function readName(text, index) {
    var cursor = index;
    while (cursor < text.length) {
      if (text[cursor] === "\\") {
        cursor += ESCAPE.exec(text.slice(cursor, cursor + 9))[0].length;
      } else if (/[\w\u0080-￿-]/.test(text[cursor])) {
        cursor += 1;
      } else {
        break;
      }
    }
    return cursor;
  }

  function closingParen(text, open) {
    var depth = 0;
    for (var index = open; index < text.length; index += 1) {
      var char = text[index];
      if (char === "\\") {
        index += 1;
      } else if (char === '"' || char === "'") {
        var end = index + 1;
        while (end < text.length && text[end] !== char) {
          end += text[end] === "\\" ? 2 : 1;
        }
        index = end;
      } else if (char === "(") {
        depth += 1;
      } else if (char === ")") {
        depth -= 1;
        if (depth === 0) {
          return index;
        }
      }
    }
    return text.length;
  }

  function tokenize(value, words) {
    var text = String(value);
    var tokens = [];
    var index = 0;
    while (index < text.length) {
      var char = text[index];
      if (/\s/.test(char)) {
        index += 1;
        continue;
      }
      if (char === '"' || char === "'") {
        var end = index + 1;
        while (end < text.length && text[end] !== char) {
          end += text[end] === "\\" ? 2 : 1;
        }
        tokens.push({ type: "string", value: text.slice(index + 1, end) });
        index = end + 1;
        continue;
      }
      var number = NUMBER.exec(text.slice(index));
      if (number && (/[\d.]/.test(char) || ((char === "+" || char === "-") && /[\d.]/.test(text[index + 1] || "")))) {
        var after = index + number[0].length;
        if (text[after] === "%") {
          tokens.push({ type: "percentage", value: parseFloat(number[0]), raw: number[0] });
          index = after + 1;
        } else if (isNameStart(text[after]) || (text[after] === "-" && isNameStart(text[after + 1]))) {
          var unitEnd = readName(text, after);
          tokens.push({ type: "dimension", value: parseFloat(number[0]), raw: number[0], unit: text.slice(after, unitEnd).toLowerCase() });
          index = unitEnd;
        } else {
          tokens.push({ type: "number", value: parseFloat(number[0]), raw: number[0] });
          index = after;
        }
        continue;
      }
      if (isNameStart(char) || (char === "-" && (isNameStart(text[index + 1]) || text[index + 1] === "-"))) {
        var nameEnd = readName(text, index);
        var name = Model.unescapeIdent(text.slice(index, nameEnd));
        if (text[nameEnd] === "(") {
          var close = closingParen(text, nameEnd);
          var args = text.slice(nameEnd + 1, close);
          var lower = name.toLowerCase();
          if (lower === "url" || lower === "src") {
            tokens.push({ type: "url", value: urlText(unquote(args)) });
          } else {
            // drop-shadow()처럼 같은 인자가 반복되면 짧은 토큰 목록만 이번 검사 안에서 함께 쓴다.
            var share = words && args.length >= 12 && args.length <= 512;
            var parts = share && words.get(args);
            if (!parts) {
              parts = tokenize(args, words);
              if (share && words.size < 192) { words.set(args, parts); }
            }
            tokens.push({ type: "function", name: lower, args: args, tokens: parts });
          }
          index = close + 1;
        } else {
          tokens.push({ type: "ident", value: name });
          index = nameEnd;
        }
        continue;
      }
      if (char === "#") {
        var hashEnd = readName(text, index + 1);
        tokens.push({ type: "hash", value: text.slice(index + 1, hashEnd) });
        index = Math.max(hashEnd, index + 1);
        continue;
      }
      if (char === ",") {
        tokens.push({ type: "comma" });
      } else if (char === "+" || char === "-" || char === "*" || char === "/") {
        tokens.push({ type: "op", value: char });
      } else {
        tokens.push({ type: "delim", value: char });
      }
      index += 1;
    }
    return tokens;
  }

  function walkTokens(tokens, visit) {
    tokens.forEach(function (token) {
      visit(token);
      if (token.tokens) {
        walkTokens(token.tokens, visit);
      }
    });
  }

  var MATH_FUNCTIONS = [
    "calc", "-webkit-calc", "min", "max", "clamp", "round", "mod", "rem", "abs", "sign", "sin", "cos", "tan",
    "asin", "acos", "atan", "atan2", "pow", "sqrt", "hypot", "log", "exp"
  ];
  var LENGTH_UNITS = [
    "px", "em", "rem", "ex", "rex", "ch", "rch", "cap", "rcap", "ic", "ric", "lh", "rlh", "vw", "vh", "vi", "vb",
    "vmin", "vmax", "svw", "svh", "svi", "svb", "svmin", "svmax", "lvw", "lvh", "lvi", "lvb", "lvmin", "lvmax",
    "dvw", "dvh", "dvi", "dvb", "dvmin", "dvmax", "cqw", "cqh", "cqi", "cqb", "cqmin", "cqmax", "cm", "mm", "q",
    "in", "pt", "pc"
  ];
  var ANGLE_UNITS = ["deg", "rad", "grad", "turn"];
  var CSS_WIDE = ["initial", "inherit", "unset", "revert", "revert-layer"];
  var BASIC_SHAPES = ["inset", "circle", "ellipse", "polygon", "path", "rect", "xywh", "shape"];
  var GEOMETRY_BOXES = ["margin-box", "border-box", "padding-box", "content-box", "fill-box", "stroke-box", "view-box"];
  var FILTER_FUNCTIONS = [
    "blur", "brightness", "contrast", "drop-shadow", "grayscale", "hue-rotate", "invert", "opacity", "saturate", "sepia"
  ];
  var IMAGE_FUNCTIONS = [
    "image-set", "-webkit-image-set", "linear-gradient", "radial-gradient", "conic-gradient",
    "repeating-linear-gradient", "repeating-radial-gradient", "repeating-conic-gradient", "cross-fade", "image"
  ];

  function isMath(token) {
    return token.type === "function" && has(MATH_FUNCTIONS, token.name);
  }

  function isVar(token) {
    return token.type === "function" && token.name === "var";
  }

  function isZero(token) {
    return token.type === "number" && token.value === 0;
  }

  /* Bare zeros summed inside math functions (`calc(x + 0)`): a <number> in a
   * sum with a length makes the whole value invalid at computed time. */
  function zeroSumOperands(tokens) {
    var found = [];
    walkTokens(tokens, function (token) {
      if (!isMath(token)) {
        return;
      }
      var list = token.tokens;
      list.forEach(function (item, index) {
        if (!isZero(item)) {
          return;
        }
        var before = list[index - 1];
        var after = list[index + 1];
        var multiplied = (before && before.type === "op" && (before.value === "*" || before.value === "/")) ||
          (after && after.type === "op" && (after.value === "*" || after.value === "/"));
        if (!multiplied) {
          found.push(item.raw);
        }
      });
    });
    return found;
  }

  /* Relative to the font file (or self-contained data:, or a same-document
   * #fragment). Anything that reaches outside the font package is refused. */
  function urlProblem(url) {
    /* 브라우저의 주소 읽기도 이렇게 본다 — 앞의 제어 문자와 빈칸을 떼고, 탭과 줄바꿈을 없애고, 역빗금을 /로 본다 */
    var value = String(url).replace(/^[\u0000-\u0020]+/, "").replace(/[\t\r\n]/g, "").trim().replace(/\\/g, "/");
    if (!value) {
      return "빈 url()";
    }
    if (/^data:/i.test(value) || value[0] === "#") {
      return null;
    }
    if (/^[a-z][a-z0-9+.-]*:/i.test(value) || value.slice(0, 2) === "//") {
      return "원격·절대 URL " + shorten(value, 60);
    }
    if (value[0] === "/") {
      return "사이트 루트 경로 " + shorten(value, 60);
    }
    return null;
  }

  // ── Findings ───────────────────────────────────────────────────────────

  function createReport() {
    var list = [];
    var seen = {};
    function add(severity, code, message, at) {
      var line = at && at.line ? at.line : 1;
      var column = at && at.column ? at.column : 1;
      var key = code + "@" + line + ":" + column + ":" + message;
      if (seen[key]) {
        return;
      }
      seen[key] = true;
      list.push({ severity: severity, code: code, message: message, line: line, column: column });
    }
    return {
      list: list,
      error: function (code, message, at) { add("error", code, message, at); },
      warning: function (code, message, at) { add("warning", code, message, at); },
      parser: function (entry) {
        list.push({ severity: entry.severity, code: "syntax", detail: entry.code, message: entry.message, line: entry.line, column: entry.column });
      }
    };
  }

  // ── Selector classification ────────────────────────────────────────────

  function scopeText(id) {
    return ':where([data-fy-font="' + (id || "<id>") + '"])';
  }

  /* The first compound of every complex selector: exactly
   * :where([data-fy-font="<id>"] <host attribute conditions>). */
  function readScope(compound, fontId, previous) {
    var expect = scopeText(fontId);
    if (!compound || compound.combinator !== null) {
      return { problem: "셀렉터가 폰트 scope " + expect + "로 시작하지 않습니다" };
    }
    var simples = compound.simples;
    var bare = simples.filter(function (simple) { return simple.kind === "attribute" && simple.name === "data-fy-font"; });
    var startsWithWhere = simples[0] && simples[0].kind === "pseudo-class" && simples[0].name === "where" && simples[0].args !== null;
    if (startsWithWhere && simples.length > 1) {
      return { problem: "scope " + expect + " 뒤에 붙인 조건은 host 조건입니다 — host 조건은 scope :where() 안에 씁니다(특이도 0 유지, 예: :where([data-fy-font=\"…\"][data-fy-vowel-depth=\"syllable\"]))" };
    }
    if (simples.length !== 1 || !startsWithWhere) {
      return {
        problem: bare.length
          ? "scope는 " + expect + "처럼 :where()로 감쌉니다(특이도 0) — 다른 조건을 scope compound에 붙이지 않습니다"
          : "셀렉터가 폰트 scope " + expect + "로 시작하지 않습니다 — 폰트 밖 요소까지 스타일합니다"
      };
    }
    var shapeProblem = "scope :where()에는 [data-fy-font=\"<id>\"]와 host 속성 조건(:not(host 속성) 포함) compound 하나만 씁니다";
    var text = simples[0].args;
    if (previous && previous.scope && previous.text === text) { return previous.scope; }
    var args = Model.splitSelectorList(text);
    var inner = args.length === 1 ? Model.selectorCompounds(args[0]) : [];
    if (inner.length !== 1 || inner[0].combinator !== null) {
      return { problem: shapeProblem };
    }
    /* Host conditions: host attributes, positive or inside :not(). */
    var conditions = [];
    for (var at = 0; at < inner[0].simples.length; at += 1) {
      var simple = inner[0].simples[at];
      if (simple.kind === "attribute") {
        if (simple.name !== "data-fy-font") {
          conditions.push(simple);
        }
        continue;
      }
      if (simple.kind !== "pseudo-class" || simple.name !== "not" || !simple.args) {
        return { problem: shapeProblem };
      }
      var negated = Model.splitSelectorList(simple.args);
      for (var item = 0; item < negated.length; item += 1) {
        var parts = Model.selectorCompounds(negated[item]);
        if (parts.length !== 1 || parts[0].combinator !== null ||
            parts[0].simples.some(function (part) { return part.kind !== "attribute" || part.name === "data-fy-font"; })) {
          return { problem: shapeProblem };
        }
        conditions = conditions.concat(parts[0].simples);
      }
    }
    var fonts = inner[0].simples.filter(function (entry) { return entry.kind === "attribute" && entry.name === "data-fy-font"; });
    if (fonts.length !== 1 || fonts[0].op !== "=" || fonts[0].flag === "i") {
      return { problem: "scope에는 [data-fy-font=\"<id>\"] 조건이 정확히 하나 있어야 합니다(연산자 =, i 플래그 없음)" };
    }
    var id = fonts[0].value;
    if (fontId && foldCase(id) !== foldCase(fontId)) {
      return { id: id, problem: "다른 폰트의 scope [data-fy-font=\"" + id + "\"] — 이 폰트의 scope는 " + expect + "입니다" };
    }
    var caseProblem = /[A-Z]/.test(id) ? caseMessage(id, "scope id") : null;
    for (var index = 0; index < conditions.length; index += 1) {
      if (!has(HOST_ATTRIBUTES, conditions[index].name)) {
        return { id: id, problem: "scope의 host 조건 [" + conditions[index].name + "]는 런타임이 host에 찍는 속성이 아닙니다(허용: " + HOST_ATTRIBUTES.join(", ") + ")" };
      }
    }
    var scope = { id: id, hostConditions: conditions.length, caseProblem: caseProblem };
    if (previous) { previous.text = text; previous.scope = scope; }
    return scope;
  }

  function newInfo() {
    return { node: false, material: false, wrapper: null, identity: false, slot: false, context: false, problems: [] };
  }

  function describeAttribute(simple) {
    return "[" + simple.name + (simple.op ? simple.op + '"' + simple.value + '"' : "") + "]";
  }

  /* position: "subject" (the element the rule styles), "ancestor" (compounds
   * before it), "has" (inside :has()). negated: inside :not(). */
  function analyzeAttribute(simple, info, position, negated) {
    var name = simple.name;
    var subject = position === "subject" && !negated;
    if (name === "data-fy-font") {
      info.problems.push("[data-fy-font]는 셀렉터 맨 앞 scope :where() 안에만 씁니다");
    } else if (has(HOST_ATTRIBUTES, name)) {
      info.problems.push("host 조건 " + describeAttribute(simple) + "는 scope 안에 씁니다: :where([data-fy-font=\"<id>\"]" + describeAttribute(simple) + ")");
    } else if (name === "part") {
      if (simple.op !== "~=" && simple.op !== "=") {
        info.problems.push("part는 토큰으로 고릅니다: [part~=\"<토큰>\"] (지금 " + describeAttribute(simple) + ")");
        return;
      }
      String(simple.value).split(/\s+/).filter(Boolean).forEach(function (token) {
        if (has(JAMO_PART_TOKENS, token)) {
          if (subject) {
            info.node = true;
          }
          if (token !== "jamo" && position === "subject") {
            info.slot = true;
          }
        } else if (has(WRAPPER_PART_TOKENS, token)) {
          if (subject) {
            info.wrapper = info.wrapper || describeAttribute(simple);
          }
        } else {
          info.problems.push("part 토큰 \"" + token + "\"은 런타임이 쓰지 않습니다");
        }
      });
    } else if (has(NODE_SLOT_ATTRIBUTES, name)) {
      if (subject) {
        info.node = true;
      }
      if (position === "subject") {
        info.slot = true;
      }
    } else if (has(NODE_IDENTITY_ATTRIBUTES, name)) {
      if (subject) {
        info.node = true;
      }
      if (position === "subject") {
        info.identity = true;
      }
    } else if (has(MATERIAL_ATTRIBUTES, name)) {
      if (subject) { info.material = true; info.identity = true; }
    } else if (has(FRAME_ATTRIBUTES, name)) {
      info.context = true;
    } else if (has(WRAPPER_ATTRIBUTES, name) || glyphAtSlot(name, info.slots)) {
      if (subject) {
        info.wrapper = info.wrapper || describeAttribute(simple);
      }
      info.context = true;
    } else if (name.indexOf(GLYPH_AT_PREFIX) === 0) {
      info.problems.push("속성 " + describeAttribute(simple) + " — 글자 칸의 자리 자모는 그리는 자리(data-fy-pos 값)만 있습니다");
    } else {
      info.problems.push("속성 " + describeAttribute(simple) + "는 런타임이 폰트 DOM에 찍지 않습니다");
    }
  }

  function analyzeSelectorArgument(args, info, position, negated, relative) {
    Model.splitSelectorList(args || "").forEach(function (complex) {
      var compounds = Model.selectorCompounds(complex);
      if (!compounds.length) {
        info.problems.push("빈 셀렉터 인자");
        return;
      }
      if (!relative && compounds[0].combinator !== null) {
        info.problems.push("상대 셀렉터는 :has() 안에서만 씁니다: " + shorten(complex, 40));
      }
      compounds.forEach(function (compound, index) {
        var last = index === compounds.length - 1;
        if (relative) {
          analyzeCompound(compound, info, "has", negated);
        } else if (last) {
          analyzeCompound(compound, info, position, negated);
        } else {
          info.context = true;
          analyzeCompound(compound, info, "ancestor", negated);
        }
      });
      if (!relative && compounds.length > 1) {
        info.context = true;
      }
    });
  }

  function analyzeCompound(compound, info, position, negated) {
    compound.simples.forEach(function (simple) {
      if (simple.kind === "attribute") {
        analyzeAttribute(simple, info, position, negated);
      } else if (simple.kind === "pseudo-class") {
        if (simple.name === "is" || simple.name === "where" || simple.name === "matches") {
          analyzeSelectorArgument(simple.args, info, position, negated, false);
        } else if (simple.name === "not") {
          analyzeSelectorArgument(simple.args, info, position, true, false);
        } else if (simple.name === "has") {
          info.context = true;
          analyzeSelectorArgument(simple.args, info, position, negated, true);
        } else if (has(STRUCTURAL_PSEUDO, simple.name)) {
          info.context = true;
        } else {
          info.problems.push(":" + simple.name + " — 폰트 규칙이 쓸 수 없는 조건입니다(상태·문서 조건은 Studio가 평가하지 못하고 렌더를 폰트 밖에 묶습니다)");
        }
      } else if (simple.kind === "pseudo-element") {
        info.problems.push("::" + simple.name + " — 의사 요소는 자모 노드가 아닙니다");
      } else if (simple.kind === "type" || simple.kind === "class" || simple.kind === "id") {
        var label = simple.kind === "type" ? simple.name : (simple.kind === "class" ? "." : "#") + simple.name;
        info.problems.push(label + " — 폰트는 요소 이름·class·id가 아니라 런타임 DOM 계약의 속성으로 고릅니다");
      } else if (simple.kind === "nesting") {
        info.problems.push("& — CSS nesting은 쓸 수 없습니다");
      } else if (simple.kind === "invalid") {
        info.problems.push("해석할 수 없는 셀렉터 조각 " + shorten(simple.text, 30));
      }
    });
  }

  /* Classify one complex selector against the font grammar. */
  function classifyComplex(complex, fontId, compounds, previousScope) {
    var result = { selector: complex, kind: null, context: false, identity: false, expected: null, problems: [] };
    var scope = readScope(compounds[0], fontId, previousScope);
    result.scopeId = scope.id || null;
    /* What the declarations are checked against when the selector itself is
     * rejected: a lone compound behaves like a host rule, anything longer
     * like a node rule (the stricter property allowlist). */
    result.guess = compounds.length <= 1 ? "host" : "node";
    if (scope.problem) {
      result.problems.push({ code: "scope", message: scope.problem });
      return result;
    }
    if (scope.caseProblem) {
      result.problems.push({ code: "font-id-case", message: scope.caseProblem });
    }
    if (compounds.length === 1) {
      result.kind = "host";
      result.expected = FONT_LAYER;
      return result;
    }
    if (compounds[1].combinator !== " " && compounds[1].combinator !== ">") {
      result.problems.push({ code: "scope", message: "scope 뒤 결합자 '" + compounds[1].combinator + "' — host의 형제 요소는 폰트 밖입니다" });
      return result;
    }
    var info = newInfo();
    info.slots = previousScope && previousScope.slots;
    compounds.slice(1, -1).forEach(function (compound) {
      info.context = true;
      analyzeCompound(compound, info, "ancestor", false);
    });
    analyzeCompound(compounds[compounds.length - 1], info, "subject", false);
    info.problems.forEach(function (problem) {
      result.problems.push({ code: "selector", message: problem });
    });
    result.context = info.context;
    result.identity = info.identity;
    if (info.wrapper) {
      result.kind = "wrapper";
      result.problems.push(info.context
        ? {
          code: "context-subject",
          message: "문맥 규칙의 대상이 자모 노드가 아니라 조상 " + info.wrapper + "입니다 — 조상에 선언한 값은 상속으로만 자모에 닿아, " +
            "자모 노드에 직접 선언하는 jamo 레이어 규칙에 레이어와 무관하게 집니다. 셀렉터 끝에 자모 노드([data-fy-pos]·[data-jamo] 등)를 두세요"
        }
        : {
          code: "subject",
          message: "규칙의 대상 " + info.wrapper + "은 wrapper입니다 — 폰트 규칙은 host 또는 자모 노드만 대상으로 합니다(wrapper 배치는 코어 소유)"
        });
      return result;
    }
    if (info.material) {
      result.kind = "material";
      result.expected = info.context ? CONTEXT_LAYER : JAMO_LAYER;
      return result;
    }
    if (!info.node) {
      result.kind = "unknown";
      result.problems.push({
        code: "subject",
        message: "셀렉터 끝 compound가 자모 노드를 가리키지 않습니다 — [part~=\"jamo\"]·[data-fy-pos]·[data-fy-role]·[data-jamo]·[data-sprite-jamo-kind] 같은 노드 조건을 두세요"
      });
      return result;
    }
    result.kind = "node";
    result.expected = info.context ? CONTEXT_LAYER : info.identity ? JAMO_LAYER : FONT_LAYER;
    return result;
  }

  function levelReason(classified) {
    if (classified.kind === "host") {
      return "host 규칙";
    }
    if (classified.context) {
      return "문맥 조건(글자 칸의 자리 자모·:has()·조상·형제·topology)을 쓴 자모 노드 규칙";
    }
    if (classified.identity) {
      return "자모 조건([data-jamo]·[data-jamo-base]·[data-sprite-jamo] 등)을 쓴 자모 노드 규칙";
    }
    return "slot·role·종류 조건만 쓴 자모 노드 규칙";
  }

  // ── Values ─────────────────────────────────────────────────────────────

  function variableEntry(digest, name) {
    var row = own(digest.variables, name) ? digest.variables[name] : null;
    if (!row) {
      return null;
    }
    return { name: name, level: row[0], scope: row[1], declaredBy: row[2], type: row[3], status: row[4], values: row[5] || null };
  }

  function isLengthType(type) {
    return type === "length" || type === "length-percentage";
  }

  /* Problems of the comment-free value and its tokens for a registry entry. */
  function checkTypedValue(entry, text, tokens) {
    var problems = [];
    var name = entry.name;
    if (!text) {
      problems.push({ code: "value-type", message: name + " 값이 비었습니다" });
      return problems;
    }
    if (has(CSS_WIDE, text.toLowerCase())) {
      return problems;
    }
    var zeroNote = " — 코어가 calc()로 더하는 자리에서 단위 없는 0은 숫자라 선언 전체가 무효가 되고, 그렇지 않은 자리에서도 길이 변수의 값은 단위를 붙여 씁니다(0%, 0em, 0px)";
    if (isLengthType(entry.type) || entry.type === "angle") {
      zeroSumOperands(tokens).forEach(function (raw) {
        problems.push({ code: "unitless-zero", message: name + "의 calc() 안에서 단위 없는 " + raw + "을 더합니다" + zeroNote });
      });
    }
    var single = tokens.length === 1 ? tokens[0] : null;
    var dynamic = single && (isMath(single) || isVar(single));
    function typeError(expected) {
      problems.push({ code: "value-type", message: name + ": " + shorten(text, 50) + "는 " + entry.type + " 값이 아닙니다 — " + expected });
    }
    switch (entry.type) {
      case "string":
        if (/glyph-(?:text|candidate)$/.test(name) && !(single && (single.type === "string" || isVar(single) ||
            (single.type === "ident" && (single.value === "none" || /glyph-candidate$/.test(name)))))) {
          typeError('따옴표로 감싼 문자열, var() 또는 none');
        }
        break;
      case "length":
      case "length-percentage":
        if (dynamic) {
          break;
        }
        if (single && single.type === "number") {
          if (single.value === 0) {
            problems.push({ code: "unitless-zero", message: name + ": 단위 없는 " + single.raw + zeroNote });
          } else {
            typeError("단위가 없습니다(예: " + single.raw + "em)");
          }
        } else if (single && single.type === "dimension" && has(LENGTH_UNITS, single.unit)) {
          break;
        } else if (single && single.type === "percentage" && entry.type === "length-percentage") {
          break;
        } else {
          typeError(entry.type === "length" ? "길이 하나(예: 0.02em)" : "길이나 백분율 하나(예: -3%, 0.1em)");
        }
        break;
      case "number":
        if (!(dynamic || (single && single.type === "number"))) {
          typeError("단위 없는 수 하나");
        }
        break;
      case "integer":
        if (!(dynamic || (single && single.type === "number" && /^[+-]?\d+$/.test(single.raw)))) {
          typeError("정수 하나");
        }
        break;
      case "angle":
        if (!(dynamic || (single && single.type === "dimension" && has(ANGLE_UNITS, single.unit)))) {
          typeError("각도 하나(예: 0deg, -2deg)");
        }
        break;
      case "keyword":
        if (entry.values) {
          if (!(single && single.type === "ident" && has(entry.values, single.value))) {
            typeError("허용 값: " + entry.values.join(" | "));
          }
        } else if (!tokens.every(function (token) { return token.type === "ident" || token.type === "string"; })) {
          typeError("키워드");
        }
        break;
      case "font-weight":
        if (!(dynamic || (single && ((single.type === "number" && single.value >= 1 && single.value <= 1000) ||
            (single.type === "ident" && has(["normal", "bold", "bolder", "lighter"], single.value.toLowerCase())))))) {
          typeError("1–1000 수 또는 normal | bold | bolder | lighter");
        }
        break;
      case "font-family":
        if (!tokens.every(function (token) { return token.type === "ident" || token.type === "string" || token.type === "comma" || isVar(token); })) {
          typeError("글꼴 이름 목록");
        }
        break;
      case "clip-path":
        if (!(tokens.length && (
          (single && single.type === "ident" && single.value.toLowerCase() === "none") ||
          tokens.every(function (token) {
            return token.type === "url" || isVar(token) ||
              (token.type === "function" && has(BASIC_SHAPES, token.name)) ||
              (token.type === "ident" && has(GEOMETRY_BOXES, token.value.toLowerCase()));
          })))) {
          typeError("none, 기본 도형(inset() 등) 또는 url()");
        }
        break;
      case "filter":
        if (!(tokens.length && (
          (single && single.type === "ident" && single.value.toLowerCase() === "none") ||
          tokens.every(function (token) {
            return token.type === "url" || isVar(token) || (token.type === "function" && has(FILTER_FUNCTIONS, token.name));
          })))) {
          typeError("none 또는 filter 함수 목록(drop-shadow() 등)");
        }
        break;
      case "image":
        if (!(single && ((single.type === "ident" && single.value.toLowerCase() === "none") || single.type === "url" || isVar(single) ||
            (single.type === "function" && has(IMAGE_FUNCTIONS, single.name))))) {
          typeError("none, url() 또는 image-set() 같은 이미지 하나");
        }
        break;
      case "url":
        if (!(single && ((single.type === "ident" && single.value.toLowerCase() === "none") || single.type === "url" || isVar(single)))) {
          typeError("none 또는 url(\"./자소판.svg\") — 코어가 <url> | none으로 등록해 문자열·그 밖의 값은 무효가 됩니다");
        }
        break;
      default:
        break;
    }
    return problems;
  }

  // ── Lint ───────────────────────────────────────────────────────────────

  function lintAliasShim(doc, fileName, target, report) {
    var expected = '@import "./' + target + '.css";';
    var items = doc.items.filter(function (item) { return item.type !== "garbage" || String(item.text).trim(); });
    var ok = items.length === 1 && items[0].type === "statement" && items[0].atRule === "import" &&
      items[0].prelude === '"./' + target + '.css"' && doc.errors.length === 0;
    if (!ok) {
      report.error("alias-shim", fileName + "은 " + target + "의 alias shim입니다 — 주석 말고는 " + expected + " 한 줄만 둡니다",
        items[0] || { line: 1, column: 1 });
    }
  }

  function lintTopLevel(doc, report) {
    var items = doc.items;
    var cursor = 0;
    if (items[cursor] && items[cursor].type === "statement" && items[cursor].atRule === "charset") {
      cursor += 1;
    }
    var first = items[cursor];
    var declared = first && first.type === "statement" && first.atRule === "layer" && first.layers ? first.layers.join(",") : null;
    var statementOk = declared === LAYERS.join(",") || declared === TUNE_STATEMENT_LAYERS.join(",");
    var tuneBlock = items.filter(function (item) { return item.kind === "group" && item.atRule === "layer" && item.layer === TUNE_LAYER; })[0];
    if (!statementOk) {
      report.error("layer-statement", "첫 문장은 @layer " + LAYERS.join(", ") + "; 입니다 — 레이어 순서가 로드 순서에 의존하지 않도록 모든 폰트가 같은 선언을 반복합니다",
        first || { line: 1, column: 1 });
    } else if (tuneBlock && declared !== TUNE_STATEMENT_LAYERS.join(",")) {
      report.error("layer-statement", "@layer " + TUNE_LAYER + " 블록이 있으면 첫 문장은 @layer " + TUNE_STATEMENT_LAYERS.join(", ") + "; 입니다 — " +
        "글꼴 CSS가 코어보다 먼저 실리면 " + TUNE_LAYER + "가 코어의 " + SHAPE_LAYERS[0] + "보다 앞에 놓여 손 보정이 모양 값에 집니다", first);
    }
    items.forEach(function (item, index) {
      if (item === first && statementOk) {
        return;
      }
      if (item.type === "garbage") {
        return; // the parser already reported it
      }
      if (item.type === "statement") {
        if (item.atRule === "charset" && index === 0) {
          return;
        }
        if (item.atRule === "import") {
          report.error("import", "@import " + shorten(item.prelude, 50) + " — 폰트는 다른 CSS를 가져오지 않습니다(레이어 밖·원격·다른 폰트 CSS가 폰트 계약을 비껴갑니다). alias shim은 spec/fonts.json의 alias 이름 파일만 가능합니다", item);
        } else {
          report.error("top-level", "최상위 @" + item.atRule + " 문장 — 최상위에는 레이어 순서 선언 하나, 세 레이어 블록, @font-face만 둡니다", item);
        }
        return;
      }
      if (item.kind === "group" && item.atRule === "layer") {
        if (!item.layer || /\(anonymous \d+\)/.test(item.layer)) {
          report.error("anonymous-layer", "이름 없는 @layer 블록 — 규칙은 " + LAYERS.join(" / ") + " 블록에 둡니다", item);
        } else if (item.layer === SHAPE_LAYERS[0]) {
          report.error("layer-name", "@layer " + item.layer + " — 모양 값은 코어 CSS가 생성합니다. 글꼴은 그 위 손 보정을 @layer " + TUNE_LAYER + "에 둡니다", item);
        } else if (!has(LAYERS, item.layer) && item.layer !== TUNE_LAYER) {
          report.error("layer-name", "@layer " + item.layer + " — 폰트 레이어는 " + LAYERS.join(" / ") + " 셋과 고정 글꼴 모양의 손 보정 " + TUNE_LAYER + "뿐입니다", item);
        }
        lintLayerChildren(item.children || [], report);
        return;
      }
      if (item.kind === "group") {
        report.error("top-level", "최상위 @" + item.atRule + " — 조건부 규칙은 레이어 블록 안에 둡니다(@layer font-kku.… { @" + item.atRule + " … })", item);
        return;
      }
      if (item.kind === "rule") {
        report.error("top-level", "레이어 밖 규칙 " + shorten(item.selector, 60) + " — 레이어 밖 규칙은 모든 폰트 레이어를 이기고 페이지 CSS와 겨룹니다. " + LAYERS.join(" / ") + " 안에 두세요", item);
        return;
      }
      if (item.kind === "at-rule" && item.atRule === "font-face") {
        lintFontFace(item, report);
        return;
      }
      report.error("top-level", "최상위 @" + item.atRule + " — 최상위에는 세 레이어 블록과 @font-face만 둡니다", item);
    });
  }

  function lintLayerChildren(children, report) {
    children.forEach(function (child) {
      if (child.type === "garbage") {
        return;
      }
      if (child.type === "statement") {
        report.error(child.atRule === "layer" ? "nested-layer" : "at-rule",
          "레이어 안 @" + child.atRule + " 문장 — 레이어 안에는 스타일 규칙과 @media·@supports만 둡니다", child);
        return;
      }
      if (child.kind === "group") {
        if (child.atRule === "layer") {
          report.error(child.layer && !/\(anonymous \d+\)$/.test(child.layer) ? "nested-layer" : "anonymous-layer",
            "레이어 안의 @layer 블록 — 중첩 레이어는 폰트 레벨 순서(font < jamo < context) 밖에서 순위가 정해집니다", child);
        } else if (!has(SUPPORTED_CONDITIONS, child.atRule)) {
          report.error("condition", "@" + child.atRule + " — Studio가 평가할 수 없는 조건입니다. 폰트의 조건부 그룹은 @media·@supports만 씁니다", child);
        }
        lintLayerChildren(child.children || [], report);
        return;
      }
      if (child.kind === "at-rule") {
        report.error("at-rule", "레이어 안 @" + child.atRule + " — 레이어 안에는 스타일 규칙과 @media·@supports만 둡니다" +
          (child.atRule === "font-face" ? "(@font-face는 최상위에 둡니다)" : ""), child);
      }
    });
  }

  function lintFontFace(block, report) {
    var declarations = block.declarations || [];
    var family = declarations.filter(function (declaration) { return declaration.name.toLowerCase() === "font-family"; })[0];
    var src = declarations.filter(function (declaration) { return declaration.name.toLowerCase() === "src"; })[0];
    if (!family || !src) {
      report.error("font-face", "@font-face에 " + (!family ? "font-family" : "src") + "가 없습니다", block);
    }
    declarations.forEach(function (declaration) {
      if (declaration.important) {
        report.error("important", "@font-face " + declaration.name + "에 !important", declaration);
      }
      lintUrls(declaration, tokenize(stripComments(declaration.value)), report);
    });
  }

  /* 값이 가리키는 주소 — url()·src()와 image-set()의 문자열. 이스케이프를 푼 글로 돌려준다(게시 검사도 쓴다) */
  function readUrls(value) {
    return tokenUrls(tokenize(stripComments(value)));
  }

  function tokenUrls(tokens) {
    var urls = [];
    walkTokens(tokens, function (token) {
      if (token.type === "url") {
        urls.push(token.value);
      } else if (token.type === "function" && /^(-webkit-)?image-set$/.test(token.name)) {
        token.tokens.forEach(function (item) {
          if (item.type === "string") { urls.push(urlText(item.value)); }
        });
      }
    });
    return urls;
  }

  function lintUrls(declaration, tokens, report) {
    tokenUrls(tokens).forEach(function (url) {
      var problem = urlProblem(url);
      if (problem) {
        report.error("url", declaration.name + ": " + problem + " — 폰트 자산은 폰트 파일 기준 상대 경로(./이름.png)나 data:로 씁니다", declaration);
      }
    });
  }

  function lintReferences(declaration, tokens, digest, report) {
    walkTokens(tokens, function (token) {
      if (!isVar(token)) {
        return;
      }
      var name = String(token.args).split(",")[0].trim();
      if (name.slice(0, 5) !== "--fy-") {
        return;
      }
      var entry = variableEntry(digest, name);
      if (!entry) {
        report.error("unknown-variable", declaration.name + "가 등록되지 않은 " + name + "를 읽습니다(오타?)", declaration);
      } else if (entry.status === "deprecated" || entry.status === "reserved") {
        report.error("retired-slot", declaration.name + "가 " + entry.status + " 변수 " + name + "를 읽습니다 — 어느 체인에도 없습니다", declaration);
      }
    });
  }

  function tuneVariables(digest) {
    return Object.keys(digest.variables).filter(function (name) { return digest.variables[name][0] === "tune"; });
  }

  var DECLARER_CODES = { page: "page-variable", runtime: "runtime-variable", core: "core-variable" };
  var DECLARER_REASONS = {
    page: "페이지 작성자 전용 변수입니다 — 폰트가 선언하면 폰트를 import한 페이지가 마지막 말을 하지 못합니다(폰트 레벨 이름: --fy-font-*-depth, --fy-font-weight, --fy-<slot>-clip, --fy-sprite-dilate …)",
    runtime: "런타임(font-kku.js)이 쓰는 값입니다 — 폰트 선언은 런타임 값을 덮어 자모 인덱스·시드가 어긋납니다",
    core: "코어 디스패치 변수입니다 — slot·role 체인(--fy-<slot>-*, --fy-<role>-*)에 쓰세요. 노드에서 직접 쓰면 체인을 끊습니다"
  };

  function lintDeclaration(declaration, rule, subjects, digest, report, words) {
    if (declaration.important) {
      report.error("important", declaration.name + "에 !important — 중요 선언은 레이어 순서를 뒤집어 레이어 밖 페이지 CSS까지 이깁니다(\"페이지가 항상 이긴다\"가 깨짐)", declaration);
    }
    // 주소·변수 참조·자료형 검사가 한 선언의 토큰을 함께 읽는다.
    var value = stripComments(declaration.value);
    var tokens = tokenize(value, words);
    lintUrls(declaration, tokens, report);
    lintReferences(declaration, tokens, digest, report);
    var name = declaration.name;
    if (/^--fy-(?:.*-)?glyph-(?:text|candidate)$/.test(name)) {
      report.warning("glyph-runtime-only", name + "는 JS 런타임이 측정한 뒤 적용합니다. JS 없는 정적 HTML은 원래 한글로 표시하며 외부 CSS 전체를 검사할 수는 없습니다", declaration);
      if (subjects.material) {
        report.warning("glyph-material-explicit-refresh", "시각 재료 CSS는 제안 opt-in refreshAll(root, {materialCSS:true})에서만 다시 읽습니다. semantic direct/none가 우선하며 기본 호출은 마지막 선택을 유지합니다", declaration);
      }
    }
    if (subjects.material && !/^--fy-(?:.*-)?glyph-(?:text|candidate)$/.test(name) && !has(PAINT_PROPERTIES, name.toLowerCase())) {
      report.error("material-property", name + "는 시각 재료 잎의 저작 값이 아닙니다 — glyph-text/candidate 또는 칠만 선언하고 자모 배치는 의미 노드에서 고치세요", declaration);
      return;
    }
    if (!rule.nested && rule.layer === TUNE_LAYER) {
      var tuned = declaration.custom ? variableEntry(digest, name) : null;
      /* 바탕 요소 규칙의 음절 나누기(--fy-font-*-depth)는 고른 글꼴 모양 위의 보정이다(ADR-030 §4) — 노드에 쓰면 아래 scope 검사가 막는다 */
      var tunedHost = Boolean(tuned) && (digest.tuneHost || []).indexOf(name) >= 0;
      /* 자모 노드의 자모 보정(--fy-jamo-*)도 고정 글꼴 모양 노드의 손 보정이다(ADR-030 §7 — 코어가 shape 계층에서 글꼴의 보정을 비우고
       * tune이 다시 쓴다). 바탕 요소에 쓰면 아래 scope 검사가 막는다 */
      var tunedNode = Boolean(tuned) && (digest.tuneNode || []).indexOf(name) >= 0;
      if (!tuned || (tuned.level !== "tune" && !tunedHost && !tunedNode)) {
        report.error("variable-layer", name + " — @layer " + TUNE_LAYER + "에는 고정 글꼴 모양의 손 보정 변수(" + tuneVariables(digest).join("·") +
          "), 자모 보정(--fy-jamo-*)과 바탕 요소의 음절 나누기(" + (digest.tuneHost || []).join("·") + ")만 선언합니다. 다른 값은 " +
          LAYERS.join(" / ") + "에 둡니다", declaration);
        return;
      }
    }
    if (declaration.custom) {
      if (name.slice(0, 5) !== "--fy-") {
        report.error("custom-property", name + " — 폰트는 등록된 --fy-* 변수만 선언합니다", declaration);
        return;
      }
      var entry = variableEntry(digest, name);
      if (!entry) {
        report.error("unknown-variable", name + "는 spec/css-variables.json에 없는 변수입니다(오타?)", declaration);
        return;
      }
      if (entry.declaredBy !== "font") {
        report.error(DECLARER_CODES[entry.declaredBy] || "core-variable", name + " — " + (DECLARER_REASONS[entry.declaredBy] || "폰트가 선언하지 않는 변수입니다"), declaration);
        return;
      }
      if (entry.status === "deprecated" || entry.status === "reserved") {
        report.error("retired-slot", name + " — " + entry.status + " slot이라 노드에 찍히지도, 어느 체인에 들지도 않습니다. placement가 내보내는 slot이나 그 부모 slot을 쓰세요", declaration);
        return;
      }
      if (subjects.host && entry.scope !== "host") {
        report.error("variable-scope", name + "는 자모 노드 변수(scope: node)입니다 — host에 선언하면 모든 자모에 상속되고, 노드 규칙의 같은 변수가 누적이 아니라 대체합니다. 자모 노드 규칙에 선언하세요", declaration);
      }
      if (subjects.node && entry.scope === "host" && entry.level !== "slot" && entry.level !== "role") {
        report.error("variable-scope", name + "는 host 변수(scope: host)입니다 — 자모 노드에서 다시 선언할 수 있는 host 변수는 slot·role 체인 변수(L2)뿐입니다. host 규칙에 선언하세요", declaration);
      }
      if (!rule.nested && entry.level === "jamo" && rule.layer !== JAMO_LAYER && has(LAYERS, rule.layer)) {
        report.error("variable-layer", name + "는 jamo 레벨 누적 보정입니다 — @layer " + JAMO_LAYER + " 규칙에서만 선언합니다(다른 레이어의 선언은 jamo 규칙과 누적되지 않고 대체됩니다; 같은 짜임·문맥·이 글자만 보정은 --fy-case-*·--fy-ctx-*·--fy-syl-*)", declaration);
      }
      if (!rule.nested && entry.level === "tune" && rule.layer !== TUNE_LAYER) {
        report.error("variable-layer", name + "는 고정 글꼴 모양(세벌식·직결식)의 손 보정입니다 — @layer " + TUNE_LAYER +
          " 규칙에서만 선언합니다(다른 계층의 선언은 코어의 모양 값 " + SHAPE_LAYERS[0] + "에 집니다)", declaration);
      }
      if (!rule.nested && entry.level === "context" && rule.layer !== CONTEXT_LAYER && has(LAYERS, rule.layer)) {
        report.error("variable-layer", name + "는 context 레벨 누적 보정입니다(같은 짜임 --fy-case-*·문맥 --fy-ctx-*·이 글자만 --fy-syl-*, 범위 사다리 ADR-035) — @layer " + CONTEXT_LAYER + " 규칙에서만 선언합니다(자모 보정은 --fy-jamo-*)", declaration);
      }
      checkTypedValue(entry, value, tokens).forEach(function (problem) {
        report.error(problem.code, problem.message, declaration);
      });
      return;
    }
    var property = name.toLowerCase();
    var paint = has(PAINT_PROPERTIES, property);
    var text = has(HOST_TEXT_PROPERTIES, property);
    if (paint && (subjects.host || subjects.node || subjects.material)) {
      return;
    }
    if (text && subjects.host && !subjects.node) {
      return;
    }
    if (text) {
      report.error("property", name + "는 host 규칙에만 선언합니다 — 코어가 자모 노드에 font: inherit를 주므로 글꼴 기능은 host에서 상속됩니다", declaration);
    } else if (CORE_GEOMETRY.test(property)) {
      report.error("property", name + "는 코어 소유 속성입니다(자모 배치·크기·변형·잘라내기·획·배경·필터) — 레이어 밖 코어 규칙에 지거나, 지지 않는 속성이면 코어 배치를 몰래 바꿉니다. " + CORE_OWNED_HINT, declaration);
    } else {
      report.error("property", name + "는 폰트가 직접 선언할 수 있는 속성이 아닙니다 — 허용: " + PAINT_PROPERTIES.join(", ") + " (host는 글꼴 기능 " + HOST_TEXT_PROPERTIES.slice(0, 3).join(", ") + " 등도)", declaration);
    }
  }

  /* Declarations the runtime reads as metadata: the unconditional host rules
   * of the font layer (last declaration wins, like the cascade). */
  function readMetadataDeclarations(doc, fontId) {
    var meta = {};
    var conditional = {};
    doc.rules.forEach(function (rule) {
      if (rule.invalid || rule.nested || rule.layer !== FONT_LAYER) {
        return;
      }
      var plainHost = Model.splitSelectorList(rule.effectiveSelector).some(function (complex) {
        var compounds = Model.selectorCompounds(complex);
        var scope = compounds.length === 1 ? readScope(compounds[0], fontId) : null;
        return scope && !scope.problem && !scope.hostConditions;
      });
      rule.declarations.forEach(function (declaration) {
        if (plainHost && !rule.conditions.length) {
          meta[declaration.name] = declaration;
        } else {
          conditional[declaration.name] = declaration;
        }
      });
    });
    return { meta: meta, conditional: conditional };
  }

  function lintMetadata(doc, fileId, fontId, digest, report) {
    var found = readMetadataDeclarations(doc, fontId);
    function value(name) {
      return found.meta[name] ? stripComments(found.meta[name].value) : null;
    }
    function where(name) {
      return found.meta[name] || found.conditional[name] || { line: 1, column: 1 };
    }
    function missing(name) {
      return found.conditional[name]
        ? name + "가 조건부 규칙에만 있습니다 — 조건 없는 font 레이어 host 규칙(" + scopeText(fontId) + ")에 선언합니다"
        : name + " 선언이 없습니다 — font 레이어 host 규칙(" + scopeText(fontId) + ")에 선언합니다";
    }
    var id = value("--fy-font-id");
    /* '고르지 않음'의 이름(digest.unchosenFont, "auto")은 폰트 id가 될 수 없다 — 런타임과 정적 렌더러가 font="auto"를 글꼴을
     * 밝히지 않은 것으로 그려, 그 이름의 글꼴은 고를 길이 없다 */
    var unchosen = digest.unchosenFont || "";
    if (unchosen && foldCase(fileId || (id !== null ? unquote(id) : fontId) || "") === unchosen) {
      report.error("font-id-reserved", "폰트 id \"" + unchosen + "\"는 쓸 수 없습니다 — '고르지 않음'의 이름이라 font=\"" + unchosen +
        "\"는 글꼴을 밝히지 않은 것(기본 글꼴)으로 그립니다. 다른 이름을 씁니다", id !== null ? where("--fy-font-id") : { line: 1, column: 1 });
    }
    if (fileId && /[A-Z]/.test(fileId)) {
      report.error("font-id-case", caseMessage(fileId, "파일 이름"), { line: 1, column: 1 });
    }
    if (id === null) {
      report.error("font-id", missing("--fy-font-id"), where("--fy-font-id"));
    } else {
      if (/[A-Z]/.test(unquote(id))) {
        report.error("font-id-case", caseMessage(unquote(id), "--fy-font-id"), where("--fy-font-id"));
      }
      if (fileId && foldCase(unquote(id)) !== foldCase(fileId)) {
        report.error("font-id", "--fy-font-id: " + id + " — 파일 이름과 같아야 합니다(--fy-font-id: " + foldCase(fileId) + ")", where("--fy-font-id"));
      }
    }
    var contract = value("--fy-contract");
    if (contract === null) {
      report.error("contract", missing("--fy-contract"), where("--fy-contract"));
    } else if (contract !== digest.contract) {
      report.error("contract", "--fy-contract: " + contract + " — 이 린트는 계약 " + digest.contract + "를 검사합니다(--fy-contract: " + digest.contract + ")", where("--fy-contract"));
    }
    var material = value("--fy-material");
    if (material === null) {
      report.error("material", missing("--fy-material"), where("--fy-material"));
    } else if (!has(["system", "sprite", "bundled"], material)) {
      report.error("material", "--fy-material: " + material + " — system | sprite | bundled 중 하나입니다", where("--fy-material"));
    }
    if (material === "sprite") {
      if (value("--fy-sprite-url") === null && value("--fy-sprite-image") === null) {
        report.error("sprite-sheet", "sprite 재료는 host에 --fy-sprite-url: url(\"./자소판.svg\")(PNG 다중 배율이면 --fy-sprite-image)을 선언합니다", where("--fy-sprite-url"));
      }
      var kinds = value("--fy-sprite-kinds");
      if (!/^(consonant|vowel|coda-cluster)( (consonant|vowel|coda-cluster))*$/.test((kinds || "").replace(/\s+/g, " "))) {
        report.error("sprite-kinds", "sprite 재료는 --fy-sprite-kinds: consonant vowel [coda-cluster]를 선언합니다(시트에 칸이 있는 종류)", where("--fy-sprite-kinds"));
      }
    }
  }

  /* Use the selector parser so escapes and nested :is/:where are handled alike. */
  function lintJamoSelectors(selector, rule, report) {
    // 호환 자모가 직접 쓰였거나 CSS 이스케이프로 들어올 수 있는 경우만 더 읽는다.
    if (!/[\\\u3131-\u318e]/.test(selector)) { return; }
    Model.splitSelectorList(selector).forEach(function (complex) {
      Model.selectorCompounds(complex).forEach(function (compound) {
        compound.simples.forEach(function (simple) {
          if (simple.kind === "attribute" && simple.name === "data-jamo" && simple.op === "=" &&
              /^[\u3131-\u318e]$/.test(simple.value)) {
            report.warning("jamo-selector-compat", "[data-jamo=\"" + simple.value + "\"]는 음절 안 첫가끝 자모와 맞지 않을 수 있습니다. 초성·종성을 함께 고르려면 [data-sprite-jamo=\"" + simple.value + "\"]를 쓰세요", rule);
          }
          if (simple.kind === "pseudo-class" && simple.args && has(["is", "where", "not", "has"], simple.name)) {
            lintJamoSelectors(simple.args, rule, report);
          }
        });
      });
    });
  }

  /* 대상(마지막) compound 앞 compound에 :has()가 있는가 — 대상 compound의 :has()는 그 노드만 다시 계산한다 */
  function ancestorHas(compounds) {
    return compounds.slice(0, -1).some(function (compound) {
      return compound.simples.some(function (simple) {
        return simple.kind === "pseudo-class" && (simple.name === "has" || /:has\(/.test(simple.args || ""));
      });
    });
  }

  // 직전 문서 한 벌에서 경고도 오류도 없던 선택자의 대상만 기억한다.
  // 공개한 사전과 자리 계약이 달라졌으면 다시 판별한다. 선언과 진단 위치는 매번 새로 읽는다.
  var lastSelectors = null;
  var selectorLists = [LAYERS, HOST_ATTRIBUTES, NODE_SLOT_ATTRIBUTES, NODE_IDENTITY_ATTRIBUTES, FRAME_ATTRIBUTES,
    WRAPPER_ATTRIBUTES, MATERIAL_ATTRIBUTES, JAMO_PART_TOKENS, WRAPPER_PART_TOKENS];
  var vocabulary = selectorLists.map(function (list) { return list.slice(); });
  var splitSelectors = Model && Model.splitSelectorList;
  var readCompounds = Model && Model.selectorCompounds;

  // 원문에서 자른 속성 이름을 쌓지 않도록 모형의 자리 표에서 찾은 차례만 둔다.
  // 표에 없던 자리를 쓰면 그 검사는 보관하지 않는다.
  var glyphAttributes = Object.keys((Model && Model.SLOT_CONTRACT) || {}).map(function (slot) {
    return GLYPH_AT_PREFIX + slot;
  });

  function lintRules(doc, fontId, digest, report) {
    var words = new Map();
    // 지금 읽은 원문에서만 토큰을 공유한다. 다음 검사로 넘기는 것은 범위 안의 선택자 분류뿐이다.
    var reusable = !doc.errors.length && !doc.nesting.length && doc.text.length <= 256 * 1024 &&
      doc.rules.length <= 2048 && (!fontId || fontId.length <= 256) &&
      Model.splitSelectorList === splitSelectors && Model.selectorCompounds === readCompounds &&
      selectorLists.every(function (list, i) {
        var before = vocabulary[i];
        return list.length === before.length && before.every(function (value, j) { return value === list[j]; });
      });
    var known = reusable && lastSelectors && lastSelectors.fontId === fontId &&
      lastSelectors.slots.every(function (index) { return glyphAtSlot(glyphAttributes[index]); }) ? lastSelectors : null;
    var rules = reusable ? [] : null;
    var previousScope = { slots: rules && new Set(known && known.slots) };

    function inspectSelector(rule) {
      lintJamoSelectors(rule.effectiveSelector, rule, report);
      var subjects = { host: false, node: false, material: false };
      if (rule.nested) {
        subjects.node = true; // nesting is an error already; check declarations strictly
      } else {
        var seen = {};
        Model.splitSelectorList(rule.effectiveSelector).forEach(function (complex) {
          var compounds = Model.selectorCompounds(complex);
          var classified = classifyComplex(complex, fontId, compounds, previousScope);
          classified.problems.forEach(function (problem) {
            var key = problem.code + problem.message;
            if (!seen[key]) {
              seen[key] = true;
              report.error(problem.code, problem.message + " · " + shorten(complex, 70), rule);
            }
          });
          if (ancestorHas(compounds)) {
            report.warning("has-context", "조상 자리 :has()는 Chromium에서 페이지의 :has() 무효화에 묶여, 페이지 :has() 주체 안의 자모 노드를 그 안 " +
              "바뀜마다 모두 다시 계산합니다 — 이웃 자모는 글자 칸 속성으로 고르세요: [part=\"glyph\"][data-fy-at-<자리>][data-fy-at-<자리>=\"<자모>\"], " +
              "[data-fy-jamos~=\"<자모>\"] · " + shorten(complex, 70), rule);
          }
          var kind = classified.kind === "host" || classified.kind === "node" || classified.kind === "material" ? classified.kind : classified.guess;
          subjects[kind] = true;
          if (classified.expected && has(LAYERS, rule.layer) && classified.expected !== rule.layer) {
            report.error("layer-mismatch", shorten(complex, 70) + " — " + levelReason(classified) + "은 @layer " + classified.expected +
              "에 둡니다(지금 " + rule.layer + "). 레이어가 레벨이라 뒤 레이어가 특이도와 무관하게 이깁니다", rule);
          }
        });
      }
      return subjects;
    }

    doc.nesting.forEach(function (rule) {
      report.error("nesting", "중첩 규칙(CSS nesting) — 폰트 계약은 평평한 규칙만 씁니다. 부모 셀렉터를 풀어 쓴 규칙으로 옮기세요", rule);
    });
    doc.rules.forEach(function (rule, index) {
      if (rule.invalid) {
        rules = null;
        return; // dropped by the browser; the parser reported why
      }
      var subjects;
      // 한 규칙을 고쳐도 같은 차례에 남은 선택자는 그대로다. 원문과 레이어가 모두 같을 때만 쓴다.
      var checked = known && known.rules[index];
      if (checked && !rule.nested && checked.selector === rule.effectiveSelector && checked.layer === rule.layer) {
        subjects = checked.subjects;
      } else {
        var start = report.list.length;
        subjects = inspectSelector(rule);
        if (start !== report.list.length) { rules = null; }
      }
      if (rules) { rules.push({ selector: rule.effectiveSelector, layer: rule.layer, subjects: subjects }); }
      rule.declarations.forEach(function (declaration) {
        if (!declaration.invalid) {
          lintDeclaration(declaration, rule, subjects, digest, report, words);
        }
      });
    });
    lastSelectors = rules && !previousScope.slots.has(-1)
      ? { fontId: fontId, rules: rules, slots: Array.from(previousScope.slots) } : null;
  }

  function lint(cssText, options) {
    var opts = options || {};
    var digest = opts.digest || DIGEST;
    var report = createReport();
    if (!Model || !digest) {
      report.error("syntax", "린트를 준비하지 못했습니다(FontStudioModel 또는 생성 블록 없음)", null);
      return report.list;
    }
    var doc = Model.parse(String(cssText == null ? "" : cssText));
    var fileId = fontIdFromFile(opts.fileName);
    doc.errors.forEach(report.parser);
    if (fileId && own(digest.aliases || {}, fileId)) {
      lastSelectors = null;
      lintAliasShim(doc, fileId + ".css", digest.aliases[fileId], report);
      return sorted(report.list);
    }
    var declaredId = null;
    doc.rules.forEach(function (rule) {
      rule.declarations.forEach(function (declaration) {
        if (declaration.name === "--fy-font-id" && !declaredId) {
          declaredId = unquote(stripComments(declaration.value));
        }
      });
    });
    var fontId = fileId || declaredId || Model.scopeFontIds(doc)[0] || null;
    lintTopLevel(doc, report);
    lintRules(doc, fontId, digest, report);
    lintMetadata(doc, fileId, fontId, digest, report);
    return sorted(report.list);
  }

  function sorted(list) {
    return list.slice().sort(function (a, b) {
      return a.line - b.line || a.column - b.column;
    });
  }

  /* "file:line:column code message" — one line per finding (CLI, errors). */
  function format(findings, fileName) {
    return findings.map(function (entry) {
      return (fileName ? fileName + ":" : "") + entry.line + ":" + entry.column + " " + entry.severity + " " + entry.code + " " + entry.message;
    }).join("\n");
  }

  var FontKkuLint = {
    LAYERS: LAYERS,
    CODES: CODES,
    DIGEST: DIGEST,
    PAINT_PROPERTIES: PAINT_PROPERTIES,
    HOST_TEXT_PROPERTIES: HOST_TEXT_PROPERTIES,
    /* 글꼴 CSS가 선택자에 쓸 수 있는 DOM 어휘(읽기 전용 사본). 공개 표면의 층 대조가 쓴다 — 여기 있는 이름은 린트를 지난 글꼴이
     * 기대므로 내부 층일 수 없다(ADR-038, tests/public_surface.test.js) */
    SELECTORS: {
      host: HOST_ATTRIBUTES.slice(), slot: NODE_SLOT_ATTRIBUTES.slice(), identity: NODE_IDENTITY_ATTRIBUTES.slice(),
      frame: FRAME_ATTRIBUTES.slice(), wrapper: WRAPPER_ATTRIBUTES.slice(), material: MATERIAL_ATTRIBUTES.slice(),
      glyphAtPrefix: GLYPH_AT_PREFIX, jamoParts: JAMO_PART_TOKENS.slice(), wrapperParts: WRAPPER_PART_TOKENS.slice()
    },
    lint: lint,
    format: format,
    readUrls: readUrls,
    classifySelector: function (complex, fontId) { return classifyComplex(complex, fontId, Model.selectorCompounds(complex)); },
    checkValue: function (name, value, digest) {
      var entry = variableEntry(digest || DIGEST, name);
      if (!entry) { return null; }
      var text = stripComments(value);
      return checkTypedValue(entry, text, tokenize(text));
    }
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = FontKkuLint;
    if (typeof require === "function" && "FontKkuLint" in global) { return; }
  }
  global.FontKkuLint = FontKkuLint;
})(typeof window !== "undefined" ? window : globalThis);
