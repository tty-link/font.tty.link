# 공개 표면 지도 — 쓰는 계약 · 제작 계약 · 내부

> 상태: 현행 · 관련 결정: [ADR-038](../ADR/ADR-038-public-surface-tiers.md), [ADR-007](../ADR/ADR-007-css-variable-registry-and-editor-codegen.md), [ADR-008](../ADR/ADR-008-font-contract-v2.md), [ADR-022](../ADR/ADR-022-npm-name-and-versioning.md)
>
> 요약: 바깥에서 보이는 이름(변수, 속성, part, API, 진단 코드, 꾸러미 파일)이 세 층 가운데 어디에 드는지 한 장에 모은다. 페이지에 붙여 쓰려면 '쓰는 계약'만 보면 된다. 이름마다의 뜻과 값은 [DOM 계약 문서](../../skills/font-kku/references/dom-contract.md)와 변수 등록부가 다룬다.

## 이 문서가 다루는 것

폰꾸는 CSS로 고쳐 쓰라고 만든 것이라 보이는 이름이 많다. 그 이름들이 모두 같은 무게의 약속은 아니다. 이 문서는 이름마다 **무엇을 약속하는지**를 세 층으로 나눠 보인다([ADR-038](../ADR/ADR-038-public-surface-tiers.md), 2026-11-14 받아들임).

- 층은 이름을 줄이지 않는다. 변수 계층과 DOM 고리는 일부러 둔 확장점이고, 꾸러미에서 파일을 빼지도 않는다.
- 아래 표는 정본 표 셋에서 생성한다. 손으로 고치지 않는다.

| 정본 | 무엇을 정하나 |
| --- | --- |
| `spec/css-variables.json` | 변수 — 계층(`level`)과 상태(`status`)가 층을 정한다 |
| `spec/host-options.json` | 바탕 요소에서 고르는 것과 그 표시 — 줄의 `tier` |
| `spec/public-surface.json` | 층의 뜻, part, 노드 속성, API, 사건, 진단 코드, 꾸러미 파일 |

## 층을 가르는 기준

- **쓰는 계약**: 페이지를 쓰는 사람이 기대는 것이다. 사용 안내서가 가르치는 이름은 여기 든다.
- **제작 계약**: 글꼴을 만드는 사람이 기대는 것이다. 글꼴 린트가 글꼴 CSS의 선택자와 선언으로 받는 이름은 적어도 여기 든다 — 린트를 지난 글꼴이 깨지지 않게 하려는 것이다. 린트의 선택자 어휘는 이 표들에서 생성된다(`spec/public-surface.json`의 `select`, `spec/host-options.json`의 `fontSelect`). 글꼴이 고를 수 있는 이름을 늘리거나 줄이려면 그 칸을 고친다.
- **내부**: 런타임과 코어 CSS, 생성기가 서로 주고받는 것이다. 꾸밈·움직임 확장, 정적 렌더러, 작업실처럼 저장소 안에서 이 이름을 쓰는 곳은 같은 변경에서 함께 고친다.
- '실험'은 층이 아니라 덧표시다. 제작 계약 가운데 이름과 형식이 아직 바뀔 수 있는 것(디자인 API)에 붙는다.

## 층마다의 이름

<!-- BEGIN GENERATED public-surface: scripts/build_public_surface.js — 손으로 고치지 않는다 -->
| 층 | 누가 기대나 | 약속 | 바꿀 때 |
| --- | --- | --- | --- |
| **쓰는 계약** | 폰꾸를 페이지에 붙이는 사람 | 이름과 뜻이 유지된다. 기본 출력의 모양도 여기 든다 | 사용자 결정. CHANGELOG에 바뀌는 것과 예전 출력을 지키는 법을 적는다 |
| **제작 계약** | 글꼴을 만드는 사람, 작업실·린트 | 글꼴 계약 판(`--fy-contract`) 안에서 유지된다 | 사용자 결정. 판을 올리고 린트가 옛 판을 알린다 |
| **내부** | 런타임·코어 CSS·생성기 서로 | 없음. 저장소 안의 소비자(꾸밈·움직임 확장, 정적 렌더러, 작업실, 시험)는 생성물과 시험으로 함께 간다 | 결정 대기에 올리지 않는다. CHANGELOG에는 적는다 |

### 쓰는 계약

| 갈래 | 이름 |
| --- | --- |
| 붙이기 | `<font-kku>` · `.font-kku` · 한 줄 설치 `data-fonts` · `data-addons` · `data-jamo-sets` · `data-autoload` |
| 속성·JS 옵션 9개 | `font` · `size` · `spacing` · `wrap-unit` · `animate` · `seed` · `jamo-seeds` · `jamo-set` · `stroke-depth` |
| 페이지 변수 29개(펼치면 40) | `--fy-jamo-depth` · `--fy-vowel-depth` · `--fy-coda-depth` · `--fy-composition` · `--fy-split-fit` · `--fy-sprite-filter` · `--fy-vector-stroke` · `--fy-stroke-depth` · `--fy-hoek-dx` · `--fy-hoek-dy` · `--fy-hoek-rotate` · `--fy-hoek-scale-x` · `--fy-hoek-scale-y` · `--fy-glow` · `--fy-ink-boxes` · `--fy-face` · `--fy-layout` · `--fy-design` · `--fy-element-width` · `--fy-element-cap` · `--fy-element-fill` · `--fy-selection` · `--fy-forced-ink` · `--fy-element-outline` · `--fy-element-weight` · `--fy-optical-sprite-zoom` · `--fy-optical-sprite-crop-x` · `--fy-optical-sprite-crop-y` · `--fy-optical-sprite-filter` |
| 런타임이 적어 주는 읽기 값 12개 | `--fy-size` · `--fy-space-count` · `--fy-glyph-index` · `--fy-seed` · `--fy-line-index` · `--fy-word-index` · `--fy-jamo-index` · `--fy-jamo-seed` · `--fy-sprite-jamo-index` · `--fy-hoek-index` · `--fy-hoek-order` · `--fy-ink-visibility` |
| part 12개 | `glyph` · `jamo` · `choseong` · `jungseong` · `jongseong` · `head` · `word` · `line` · `space` · `content` · `sr-source` · `hoek` |
| 바탕 요소 표시 | 고른 값 `data-fy-font` · `data-fy-size` · `data-fy-spacing` · `data-fy-wrap-unit` · `data-fy-animate` · `data-fy-seed` · `data-fy-jamo-seeds`, `data-fy-upgraded` · `data-fy-host` · `data-source`, 진단 `data-fy-jamo-set-status` · `data-fy-layout-status` · `data-fy-face-status` · `data-fy-design-status` · `data-fy-composition-status` |
| 노드 속성 20개 | `data-jamo` · `data-jamo-role` · `data-jamo-index` · `data-glyph-index` · `data-glyph-kind` · `data-hangul` · `data-source` · `data-line-index` · `data-word-index` · `data-space-kind` · `data-sprite-jamo` · `data-sprite-jamo-kind` · `data-sprite-jamo-index` · `data-hoek` · `data-hoek-kind` · `data-hoek-from` · `data-hoek-letter` · `data-hoek-role` · `data-fy-glyph-status` · `data-fy-head-part` |
| API 19개 | `version` · `define` · `bootstrap` · `render` · `refresh` · `refreshAll` · `upgrade` · `upgradeAll` · `loadFont` · `retryFont` · `fontInfo` · `decomposeGlyph` · `createTextModel` · `isHangulSyllable` · `renderText` · `hashSeed` · `applyJamoSeeds` · `hasHangulFont` · `sourceRange` |
| 사건 | `font-kku:render` · `font-kku:loaderror` |
| 진단 코드 | `DESIGN_UNSUPPORTED_FONT` · `DESIGN_NOT_REGISTERED` · `DESIGN_TOKEN_INVALID` · `DESIGN_OVERRIDDEN_BY_PAGE` · `LAYOUT_*` · `FACE_*` · `COMPOSITION_*` · `JAMO_SET_*` · `SVG_REQUIRES_BOX_SET` · `GLYPH_*` |
| 꾸러미 파일 | `font-kku.*`(런타임과 타입, 코어 CSS) · `font-kku-looks.css`(꾸밈) · `font-kku-motion.css`(움직임) · `font-kku-ime.*`(입력기 확장) · `font-kku-export.*`(글꼴 파일 내보내기 확장) · `font-kku-fx.*`(상호작용 확장) · `profiles/`(기본 제공 글꼴) · `bin/`(평문 명령) |

### 제작 계약

| 갈래 | 이름 |
| --- | --- |
| 글꼴 쪽 변수(펼치면 817) | 계층마다 font 118 · slot 552 · role 96 · jamo 11 · context 33 · tune 7 — 낱말은 `spec/css-variables.json` |
| 레이어 | `font-kku.font` · `font-kku.jamo` · `font-kku.context` · `font-kku.shape` · `font-kku.tune` |
| part 11개 | `root` · `glyph-body` · `cluster` · `jungseong-cluster` · `jongseong-cluster` · `jungseong-base` · `jungseong-tail` · `jongseong-left` · `jongseong-right` · `leaf` · `vector` |
| 바탕 요소 표시(푼 값) | `data-fy-jamo-set` · `data-fy-stroke-depth` · `data-fy-layout` · `data-fy-face` · `data-fy-design` · `data-fy-composition` · `data-fy-vowel-depth` · `data-fy-coda-depth` · `data-fy-glow` · `data-fy-element-cap` · `data-fy-material` · `data-fy-sprite-kinds` · `data-fy-sprite-paint` · `data-fy-sprite-weights` |
| 노드 속성 27개 | `data-fy-pos` · `data-fy-role` · `data-jung-layout` · `data-jong-layout` · `data-layout-key` · `data-fy-layout-bucket` · `data-fy-axis` · `data-fy-open` · `data-fy-jong-count` · `data-fy-at-*` · `data-fy-jamos` · `data-jamo-base` · `data-leaf-source` · `data-leaf-path` · `data-fy-glyph-text` · `data-fy-glyph-candidate` · `data-fy-glyph-mapped` · `data-fy-material-jamo` · `data-fy-material-root` · `data-fy-material-role` · `data-fy-material-path` · `data-fy-material-source` · `data-hoek-drawing` · `data-element-drawing` · `data-fy-root` · `data-fy-sr` · `data-empty` |
| API 17개 | `registerJamo` · `jamoSets` · `layoutProfiles` · `layoutStability` · `splitFit` · `placementTables` · `compositionPresets` · `resolveComposition` · `registerDesign`(실험) · `validateDesign`(실험) · `unregisterDesign`(실험) · `designs`(실험) · `planJamo`(실험) · `traceOf`(실험) · `stagePreview`(실험) · `authoringProgress`(실험) · `registerSpriteSheet`(실험) |
| 진단 코드 | `DESIGN_*`(실험) · `COMPOSE_SOURCE_MISSING`(실험) · `RECIPE_DEPTH`(실험) · `SOURCE_FALLBACK`(실험) · `SOURCE_MISSING`(실험) · `DYNAMIC_*`(실험) · `SPRITE_*`(실험) · `HEAD_SOURCE_CONFLICT`(실험) · `RECIPE_CYCLE`(실험) |
| 꾸러미 파일 | `font-kku-device.*` · `authoring/` · `studio/` · `spec/css-variables.json` · `spec/fonts.json` · `spec/themes.json` · `spec/jamo-ink-boxes.json` · `spec/jamo-skeletons.json` · `spec/jamo-recipes.json` · `spec/strokes.json` · `spec/sprite-layout.json` · `spec/design.schema.json` · `spec/authoring-stages.json` |

### 내부

| 갈래 | 이름 |
| --- | --- |
| 런타임이 노드에 적는 배관 값 33개 | `--fy-sprite-cell-image` · `--fy-sprite-cells` · `--fy-vector-stroke-cells` · `--fy-face-glyph` · `--fy-face-size` · `--fy-face-x` · `--fy-face-y` · `--fy-face-scale-x` · `--fy-face-scale-y` · `--fy-leaf-size` · `--fy-leaf-x` · `--fy-leaf-y` · `--fy-leaf-scale-x` · `--fy-leaf-scale-y` · `--fy-leaf-rotate` · `--fy-face-width` · `--fy-el-x` · `--fy-el-y` · `--fy-el-len` · `--fy-el-angle` · `--fy-el-s` · `--fy-el-e` · `--fy-el-k` · `--fy-el-kd` · `--fy-el-cx` · `--fy-el-cy` · `--fy-el-rx` · `--fy-el-ry` · `--fy-el-kx` · `--fy-el-ky` · `--fy-el-density` · `--fy-el-bw` · `--fy-el-bh` |
| 코어 CSS가 셈하는 값(dispatch) 23개(펼치면 47) | `--fy-sprite-em` · `--fy-sprite-thicken` · `--fy-shape-density` · `--fy-shape-stroke` · `--fy-shape-weight` · `--fy-forced-paint` · `--fy-el-w` · `--fy-el-plus` · `--fy-el-o` · `--fy-el-pen` · `--fy-el-pen-plus` · `--fy-el-pen-o` · `--fy-el-px` · `--fy-el-zoom` · `--fy-el-t` · `--fy-el-keep` · `--fy-el-d` · `--fy-el-tx` · `--fy-el-ty` · `--fy-el-nx` · `--fy-el-ny` · `--fy-el-up` · `--fy-el-dpx` |
| part | `element` |
| 바탕 요소 표시 | `data-fy-composition-preset` · `data-fy-composition-axes` · `data-fy-jamo-depth` · `data-fy-look` · `data-fy-font-pending` · `data-font-kku-loader`(받는 동안의 가리개 `<style>` 표시) |
| 노드 속성 15개 | `data-fy-standalone` · `data-fy-draw` · `data-fy-leaves` · `data-fy-probe` · `data-fy-material-probe` · `data-fy-glyph-slice` · `data-fy-sprite-cell` · `data-fy-vector-cell` · `data-fy-select` · `data-fy-selected` · `data-fy-copy-shadow` · `data-element` · `data-cell` · `data-fill` · `data-fy-node-face` |
| 꾸러미 파일 | `spec/render-plan.json` · `spec/tables.json` · `spec/test-cases.json` · `spec/html-cases.json` · `spec/capabilities.json` — 꾸러미에는 그대로 싣는다 |

### 폐기 예고

호환으로 남긴 옛 이름이다. 층과 따로 적고, 빼는 일은 따로 정한다.

- 속성 `profile`
- 표시 `data-fy-profile`
- 표시 `data-fy-expression`
- `<font-kku>`의 거울 `data-font`
- `<font-kku>`의 거울 `data-profile`
- `<font-kku>`의 거울 `data-size`
- `<font-kku>`의 거울 `data-wrap-unit`
- `<font-kku>`의 거울 `data-animate`
- `<font-kku>`의 거울 `data-seed`
- API `placementTable` — `placementTables`를 쓴다(결정 D9의 C5)
<!-- END GENERATED public-surface -->

### 제작 모듈 안에서 공개하는 이름

위 표의 API 개수는 코어에 붙은 이름을 센다. `authoring/` 안에서 따로 내보내는 함수도 제작 계약에 속한다. 0.1.9는 CSS에 적은 자소판의 주소 하나를 읽는 [`Model.readUrlValue`](../../authoring/README.md#css에서-자소판-경로-읽기)를 제작 모듈과 그 타입 선언에 추가했다. 코어에는 같은 이름을 넣지 않았다.

## 바꾸는 절차

- 쓰는 계약과 제작 계약의 이름·뜻을 바꾸는 일은 사용자 결정이다(AGENTS.md(개발 기록) '사용자 결정이 필요한 것'). 기본 출력의 모양도 쓰는 계약이다.
- 내부 층의 변경은 결정 대기에 올리지 않는다. 저장소 안의 소비자를 같은 변경에서 고치고 CHANGELOG에 적는다.
- 이름의 층을 옮기는 일(내부 → 약속하는 층, 또는 그 반대)은 정본 표를 고치는 것이고, 약속을 줄이는 쪽이면 사용자 결정이다.

## 지키는 장치

- `scripts/build_public_surface.js --check`(빠른 층 'Generated outputs')가 이 문서의 표가 정본과 같은지 본다.
- `scripts/check_css_contract.js`(빠른 층 'Generated outputs')가 글꼴 린트의 선택자 어휘를 표에서 생성하고, 글꼴이 고를 수 있다고 적은 이름이 내부 층이면 실패한다.
- `tests/public_surface.test.js`(빠른 층): API 이름이 런타임과 같은지, 타입 선언의 꼬리표가 표와 같은지, 진단 코드와 꾸러미 파일이 모두 어느 층에 드는지, 사용 안내서가 가르치는 이름이 모두 약속하는 층인지, 명세 사례의 이름이 표에 있는지를 본다.
- `tests/test_public_surface.py`(일상 층, 브라우저): 넓은 표본을 그려 런타임이 실제로 내는 part와 `data-*` 속성이 모두 표에 있는지 본다. 표에 없는 이름을 내는 변경은 여기서 걸린다.

## 관련 문서

- 결정: [ADR-038 공개 표면의 세 층](../ADR/ADR-038-public-surface-tiers.md)
- 이름마다의 뜻: [DOM 계약](../../skills/font-kku/references/dom-contract.md), [브라우저 런타임 설계](./browser-runtime-design.md)
- 고르는 것과 재료: [글꼴 모양·재료·디자인](./shape-material-design.md)
