# ADR-038: 공개 표면의 세 층 — 쓰는 계약 · 제작 계약 · 내부

## Status
Accepted (2026-11-14) — 사용자가 결정 D32를 추천대로 받아들였다("병합. 추천대로 모두 진행"). 2026-11-13 설계 검토의 문제 5("공개 표면에 층이 없다")에서 나온 안이다. §2의 칸은 옮긴 것 없이 그대로 받았다. 그 뒤 표시 작업에서 표를 실제와 맞춰 보다가 내부로 적었던 이름 열셋이 글꼴 CSS나 사용 안내서가 기대는 이름임이 드러나 약속하는 층으로 옮겼다 — 아래 '받아들인 뒤 고친 칸'. §3의 표시 작업은 브랜치 `feat/design-decisions-2026-11-14`에서 했고, 한 것과 남긴 것은 '표시 작업의 상태'에 적는다. 이름마다의 층은 이제 [공개 표면 지도](../ARCHITECTURE/public-surface.md)가 정본에서 생성해 보인다.

## Date
2026-11-14

## Context
- 지금 바깥에서 보이는 것은 CSS 변수 938개(펼친 수), 바탕 요소·노드의 `data-*` 속성 70여 종, part 이름 20여 개, API 36개, 진단 코드 60개, 사건 둘, 꾸러미에 실린 명세 JSON 17개와 `authoring/`·`studio/`다(2026-11-14, 런타임 소스와 등록부에서 셈).
- 이것들이 모두 같은 무게의 계약으로 다뤄진다. [AGENTS.md](../../AGENTS.md)는 "공개 API 의미 변경"을 사용자 결정 대상으로 두는데, 무엇이 공개 API인지의 경계가 없어 런타임과 코어 CSS 사이의 배관(`--fy-el-*` 같은 인라인 변수, 확정 상태 속성)을 고치는 일도 결정 대기에 올랐다. 2026-10-17 엔진 간결화 검토의 내부 정리 여럿이 그래서 남아 있다.
- 한편 층은 이미 반쯤 있다. 변수 등록부(`spec/css-variables.json`)는 변수마다 계층(`level`: page·font·slot·role·jamo·context·tune·runtime·dispatch)과 상태(`status`: stable·internal·reserved·deprecated)를 적고, 문서는 디자인 API를 "실험"이라고 부르며, 정적 렌더러는 npm 밖에 공개하지 않았다(결정 D26). 빠진 것은 이 표시들을 하나의 약속으로 묶는 것이다.

## Decision
공개 표면을 세 층으로 나누고, 층마다 무엇을 약속하는지와 바꿀 때의 절차를 정한다.

### 1. 세 층

| 층 | 누가 기대나 | 약속 | 바꿀 때 |
|---|---|---|---|
| **쓰는 계약** | 폰꾸를 페이지에 붙이는 사람 | 이름과 뜻이 유지된다. 기본 출력의 모양도 여기 든다 | 사용자 결정. CHANGELOG에 바뀌는 것과 예전 출력을 지키는 법을 적는다 |
| **제작 계약** | 글꼴을 만드는 사람, 작업실·린트 | 글꼴 계약 판(`--fy-contract`) 안에서 유지된다 | 사용자 결정. 판을 올리고 린트가 옛 판을 알린다 |
| **내부** | 런타임·코어 CSS·생성기 서로 | 없음. 저장소 안의 소비자(정적 렌더러·작업실·시험)는 생성물과 시험으로 함께 간다 | 결정 대기에 올리지 않는다. CHANGELOG에는 적는다 |

'실험'은 층이 아니라 덧표시다. 제작 계약 가운데 이름과 형식이 아직 바뀔 수 있는 것(디자인 API)에 붙인다.

### 2. 무엇이 어느 층인가

| 갈래 | 쓰는 계약 | 제작 계약 | 내부 |
|---|---|---|---|
| 붙이기 | `<font-kku>`, `.font-kku`, 한 줄 설치(`data-fonts`·`data-addons`·`data-jamo-sets`·`data-autoload`) | — | — |
| 속성·JS 옵션 | 속성 옵션 9개(옛 이름 `profile`까지 10개)와 `RenderOptions`(`spec/host-options.json`의 `attribute` 줄) | — | — |
| CSS 변수 | 페이지 계층(`level: page`) 변수, 런타임이 적어 주는 읽기 값(`--fy-size`·`--fy-seed`·`--fy-jamo-seed`·`--fy-glyph-index`·`--fy-jamo-index`·`--fy-line-index`·`--fy-word-index`·`--fy-space-count`·`--fy-hoek-index`·`--fy-hoek-order`·`--fy-sprite-jamo-index`·`--fy-ink-visibility`) | 글꼴·자리·역할·자모·문맥·tune 계층 변수(자리 46 × 접미사 12 포함), 레이어 이름(`font-kku.jamo`·`context`·`shape`·`tune`) | `status: internal`과 dispatch 계층, 그리고 런타임이 노드에 적는 배관 값 — `--fy-face-*`, `--fy-leaf-*`, `--fy-el-*`, `--fy-face-width`, `--fy-vector-stroke-cells`(지금 등록부에서는 stable인 31개를 internal로 옮긴다) |
| part | `glyph`·`jamo`·`choseong`·`jungseong`·`jongseong`·`head`·`word`·`line`·`space`·`content`·`sr-source`·`hoek` | `root`·`glyph-body`·`cluster`·`jungseong-cluster`·`jongseong-cluster`·`jungseong-base`·`jungseong-tail`·`jongseong-left`·`jongseong-right`·`leaf`·`vector` | `element` |
| 바탕 요소 표시 | 고른 값(`data-fy-font`·`-size`·`-spacing`·`-wrap-unit`·`-animate`·`-seed`·`-jamo-seeds`), `data-fy-upgraded`·`data-fy-host`·`data-source`, 진단 표시(`data-fy-*-status`) | 푼 값(`data-fy-layout`·`-face`·`-material`·`-design`·`-composition`·`-vowel-depth`·`-coda-depth`·`-glow`·`-element-cap`·`-sprite-kinds`·`-sprite-paint`·`-stroke-depth`·`-jamo-set`) | `data-fy-look`·`data-fy-font-pending`·`data-font-kku-loader` |
| 노드 속성 | `data-jamo`·`data-jamo-role`·`data-jamo-index`·`data-glyph-index`·`data-glyph-kind`·`data-hangul`·`data-source`·`data-line-index`·`data-word-index`·`data-space-kind`·`data-sprite-jamo`(·`-kind`·`-index`)·`data-hoek`(·`-kind`·`-from`·`-letter`·`-role`)·`data-fy-glyph-status`·`data-fy-head-part` | `data-fy-pos`·`data-fy-role`·`data-jung-layout`·`data-jong-layout`·`data-layout-key`·`data-fy-layout-bucket`·`data-fy-axis`·`data-fy-open`·`data-fy-jong-count`·`data-fy-at-*`·`data-fy-jamos`·`data-jamo-base`·`data-leaf-source`·`data-leaf-path`·`data-fy-glyph-text`·`-candidate`·`-mapped`·`data-fy-material-jamo`·`-root`·`-role`·`-path`·`-source`·`data-hoek-drawing`·`data-element-drawing`·`data-fy-root`·`data-fy-sr`·`data-empty` | `data-fy-standalone`·`data-fy-draw`·`data-fy-leaves`·`data-fy-probe`·`data-fy-material-probe`·`data-fy-glyph-slice`·`data-fy-sprite-cell`·`data-fy-vector-cell`·`data-fy-select`·`data-fy-selected`·`data-fy-copy-shadow`·`data-element`·`data-cell`·`data-fill` |
| API | `version`·`define`·`bootstrap`·`render`·`refresh`·`refreshAll`·`upgrade`·`upgradeAll`·`loadFont`·`retryFont`·`fontInfo`·`decomposeGlyph`·`createTextModel`·`isHangulSyllable`·`renderText`·`hashSeed`·`applyJamoSeeds`·`hasHangulFont`·`sourceRange` | `registerJamo`·`jamoSets`·`layoutProfiles`·`layoutStability`·`splitFit`·`placementTables`·`compositionPresets`·`resolveComposition`. 실험: `registerDesign`·`validateDesign`·`unregisterDesign`·`designs`·`planJamo`·`traceOf`·`stagePreview`·`authoringProgress` | — (`placementTable`은 폐기 예고 — 결정 D9의 C5) |
| 사건 | `font-kku:render`, `font-kku:loaderror` | — | — |
| 진단 코드 | 바탕 요소 표시와 `fontInfo`에 나오는 코드의 이름(`LAYOUT_*`·`FACE_*`·`COMPOSITION_*`·`JAMO_SET_*`·`SVG_REQUIRES_BOX_SET`·`GLYPH_*`, `DESIGN_UNSUPPORTED_FONT`·`DESIGN_NOT_REGISTERED`·`DESIGN_TOKEN_INVALID`·`DESIGN_OVERRIDDEN_BY_PAGE`) | 디자인 검사 코드(`validateDesign`의 `DESIGN_*`, 실험) | 진단의 덧붙는 세부 칸 |
| 꾸러미 파일 | 런타임·타입·코어 CSS·꾸밈·움직임·확장(ime·export·fx)·`profiles/` | `authoring/`·`studio/`, 제작 명세(`css-variables`·`fonts`·`themes`·`jamo-ink-boxes`·`jamo-skeletons`·`jamo-recipes`·`strokes`·`sprite-layout`·`design.schema`·`authoring-stages`) | 정적 렌더러·시험용 명세(`render-plan`·`tables`·`test-cases`·`html-cases`·`element-layer`·`resolver-cases`·`capabilities`) — 꾸러미에는 그대로 싣되 '내부'로 적는다 |

- 호환으로 남긴 옛 이름은 층과 따로 '폐기 예고'로 적는다: 속성 `profile`, 표시 `data-fy-profile`과 `<font-kku>`의 거울(`data-font`·`data-profile`·`data-size`·`data-wrap-unit`·`data-animate`·`data-seed`), `data-fy-expression`(결정 D9의 C1), API `placementTable`. 빼는 일은 이 ADR의 범위가 아니다.
- 표의 칸은 제안이다. 받아들일 때 줄마다 옮길 수 있다 — 특히 지금 stable로 적힌 `--fy-el-*`·`--fy-face-*`·`--fy-leaf-*`를 내부로 옮기는 것과, 푼 값 표시(`data-fy-layout` 등)를 제작 계약에 두는 것이 판단이 갈릴 자리다.

### 3. 표시하는 법(받아들인 뒤)
1. **변수**: `spec/css-variables.json`의 `status`와 `level`이 층을 정한다(페이지 계층·읽기 값 = 쓰는 계약, 글꼴 쪽 계층 = 제작 계약, `internal`·dispatch = 내부). 옮기는 31개의 `status`를 고친다. 린트는 글꼴 CSS가 내부 변수를 선언하면 알린다.
2. **고르는 것과 표시**: `spec/host-options.json`의 줄에 표시 이름마다 층을 적는다.
3. **part·노드 속성**: 정본 표가 아직 없다. `spec/host-options.json` 옆에 노드 쪽 표를 두고, 런타임 소스에서 찾은 이름이 모두 그 표에 있는지 시험이 본다(R1b의 문서 대조 시험과 같은 꼴).
4. **API**: `font-kku.d.ts`의 선언마다 층과 '실험'·'폐기 예고'를 주석 꼬리표로 적는다.
5. **문서**: 위 표들에서 '공개 표면 지도'를 만들어 [DOM 계약 문서](../../skills/font-kku/references/dom-contract.md)와 README에서 잇는다.
6. **절차**: AGENTS.md '사용자 결정이 필요한 것'에 한 줄 — "공개 API는 쓰는 계약과 제작 계약이다(ADR-038). 내부 층의 변경은 대상이 아니고 CHANGELOG에 적는다."

### 받아들인 뒤 고친 칸(2026-11-14)
표를 정본으로 옮기고 실제와 맞춰 보는 시험을 세우자, 내부로 적었던 이름 가운데 바깥에서 이미 기대는 것이 드러났다. 내부는 약속이 없는 층이라 그대로 두면 지나는 글꼴과 안내서대로 쓴 페이지가 깨질 수 있어, 약속하는 층으로 옮겼다. 약속을 늘리는 쪽으로만 고쳤다.

| 이름 | 처음 적은 층 | 고친 층 | 근거 |
|---|---|---|---|
| part `root` | 내부 | 제작 계약 | 글꼴 린트의 선택자 어휘(`WRAPPER_PART_TOKENS`) |
| `data-fy-at-*`·`data-fy-jamos` | 내부 | 제작 계약 | 기본 제공 글꼴 CSS 21개가 문맥 조건으로 쓴다(ADR-008 §9) |
| `data-fy-layout-bucket`·`data-fy-root`·`data-fy-sr`·`data-empty` | 내부 | 제작 계약 | 글꼴 린트의 선택자 어휘(`WRAPPER_ATTRIBUTES`) |
| `data-fy-material-jamo`·`-root`·`-role`·`-path`·`-source` | 내부(`data-fy-material-*`) | 제작 계약 | 글꼴 린트의 선택자 어휘(`MATERIAL_ATTRIBUTES`). 재는 동안의 `data-fy-material-probe`만 내부로 남는다 |
| `data-fy-head-part` | 내부 | 쓰는 계약 | 사용 안내서가 머리 음절의 모음 획을 고르는 선택자로 가르친다(`styling.md`·`custom-font.md`) |

- 빠져 있던 이름을 더했다: part `jongseong-cluster`(제작 계약), 글자 칸의 `data-source`(쓰는 계약).
- 사용자가 옮긴 칸과 AGENTS.md에 덧붙인 문장을 그대로 받았다(2026-11-14 "병합. 추천대로").
- 그래서 기준이 하나 더 생겼다: **글꼴 린트가 선택자로 받는 이름과 사용 안내서가 가르치는 이름은 내부일 수 없다.** 시험이 이를 지킨다. 이런 이름을 내부로 내리려면 린트 어휘나 안내서를 먼저 고쳐야 하고, 그것은 사용자 결정이다.
- 옮기는 이름 31개(배관 변수)는 Risks에 적은 대로 저장소의 공개 문서·예제와 사이트 저장소(`font.tty.link`·`tty.link`·`lol.tty.link`)의 소스에서 찾아보았다. 페이지나 글꼴 CSS가 쓰는 곳은 없었다. 사이트 문서의 변수 표가 넷을 '런타임이 적는 값'으로 싣고 사이트 시험 하나가 `--fy-el-angle`을 읽는다 — 다음 사이트 갱신 때 내부로 표시한다.

### 표시 작업의 상태
2026-11-14, 브랜치 `feat/design-decisions-2026-11-14` — 같은 날 master에 들어갔다.

| §3의 줄 | 상태 | 한 것 |
|---|---|---|
| 1 변수 | 끝 | 배관 변수 31개의 `status`를 `internal`로. 층은 `level`·`status`에서 셈한다(`scripts/build_public_surface.js`의 `tierOfVariable`). 글꼴이 내부 변수를 선언하면 린트가 이미 막는다(선언 주체 `runtime`·`core`) — 시험으로 못박았다 |
| 2 고르는 것과 표시 | 끝 | `spec/host-options.json`의 표시가 있는 줄마다 `tier`, 표시 다섯(`marks`)에도 `tier` |
| 3 part·노드 속성 | 끝 | 정본 `spec/public-surface.json`. 빠른 층 `tests/public_surface.test.js`(표의 이름이 런타임에 있는지, 린트 어휘·안내서·명세 사례와 맞는지)와 일상 층 `tests/test_public_surface.py`(브라우저에서 넓은 표본을 그려 실제로 나온 이름이 모두 표에 있는지) |
| 4 API | 끝 | `font-kku.d.ts`의 `interface API` 선언 36개에 `@contract use\|authoring`, 실험은 `@experimental`, 옛 이름은 `@deprecated`. 표와 같은지 시험이 본다 |
| 5 문서 | 끝 | [공개 표면 지도](../ARCHITECTURE/public-surface.md) — 정본 표 셋에서 생성(`scripts/build_public_surface.js`, 생성물 목록 `public-surface`). DOM 계약 문서·README·ARCHITECTURE.md에서 잇는다. 용어집에 층의 말 |
| 6 절차 | 끝 | AGENTS.md '사용자 결정이 필요한 것'에 한 줄. 이름을 약속하는 층에서 내부로 옮기는 일은 결정 대상임을 덧붙였다 |

- 남긴 것: 진단의 '덧붙는 세부 칸'(§2에서 내부로 적은 것)은 이름을 세지 않았다. 사이트 문서(용어 절, DOM·변수 표의 층 표시)는 사이트 저장소의 일이라 다음 공개 때 한다. 글꼴 린트의 선택자 어휘는 2026-11-14에 정본 표에서 생성하게 했다(`select`·`fontSelect` → 린트 생성 구간의 `DIGEST.selectors`) — 손으로 든 목록 아홉을 걷었고 어휘 집합은 전과 같다.

### 4. 하지 않는 것
- 변수·속성·part를 줄이지 않는다. `--fy-*` 계층과 DOM 고리는 일부러 둔 확장점이다([MEMORY](../../MEMORY.md) 설계 원칙 2).
- 꾸러미에서 파일을 빼지 않는다.
- 내부 층이라고 말없이 바꾸지 않는다. 저장소 안 소비자는 같은 변경에서 함께 고치고, CHANGELOG에 적는다.

## Alternatives Considered
### A. 지금처럼 층 없이
- 설명: 보이는 것은 모두 공개 계약으로 둔다.
- 장점: 규칙이 하나다. 바깥에서 무엇에 기대도 깨지지 않는다.
- 단점: 배관을 고치는 일마다 결정이 필요해 내부 정리가 밀린다. 문서도 사용자가 써야 할 것과 엔진이 쓰는 것을 같은 목록에 섞어 보인다.

### B. 두 층(공개 · 내부)
- 설명: 쓰는 계약과 제작 계약을 하나로 본다.
- 장점: 더 단순하다.
- 단점: 글꼴 변수 계층은 글꼴 계약 판(`--fy-contract`)으로 묶여 따로 움직인다. 글꼴을 만드는 사람에게 필요한 800여 개를 페이지를 쓰는 사람의 목록에 섞으면 "간단하게 시작한다"가 문서에서 보이지 않는다.

### C. 이름 규칙으로 가르기(내부는 `--fy-_*`·`data-fy-_*`)
- 설명: 내부 이름에 표식을 붙인다.
- 장점: 이름만 봐도 층을 안다.
- 단점: 지금 이름을 모두 바꿔야 해 코어 CSS·글꼴·정적 렌더러·기준선이 함께 바뀐다. 얻는 것에 비해 크다. 새로 만드는 내부 이름에만 쓰는 규칙으로는 고려할 수 있다.

## Consequences
### Positive
- 내부 정리(R4의 굵기·자리 셈 다시 짜기 같은)가 공개 결정에 묶이지 않는다.
- 문서가 "쓰려면 이것만"을 먼저 보일 수 있다 — 쓰는 계약은 속성 10개, 페이지 변수 30개 남짓, part 12개, API 19개다.
- 무엇을 지켜야 하는지가 분명해져 기본 출력·옮김 길 논의가 쓰는 계약에 모인다.

### Negative
- 지금 stable로 적힌 것 일부를 내부로 옮긴다. 그 이름에 기대는 바깥 CSS가 있으면 뒤의 변경에서 깨질 수 있다.
- 표시를 지키는 표와 시험이 는다(노드 쪽 표 하나, 대조 시험 하나).

### Risks
- 층을 잘못 나누면 쓰는 사람이 기대던 것이 내부가 된다. 옮기는 이름 목록을 받아들일 때 한 번 더 본다. 사이트 저장소와 공개된 예제의 CSS에서 그 이름을 찾아 확인한다.

## Related Documents
- 검토: [2026-11-13 설계 검토](../REVIEW/2026-11-13-design-review.md) 문제 5
- Plan: [PLAN-SIMPLIFY-001](../PLAN/design-simplification-2026-11.md) R3
- ADR: [ADR-007 변수 등록부](./ADR-007-css-variable-registry-and-editor-codegen.md), [ADR-008 글꼴 계약 v2](./ADR-008-font-contract-v2.md), [ADR-022 이름과 판](./ADR-022-npm-name-and-versioning.md)
- 정본 표: `spec/css-variables.json`, `spec/host-options.json`, `spec/materials.json`

## Change Log
- 2026-11-14: Proposed로 기록(PLAN-SIMPLIFY-001 R3, 결정 대기 D32)
- 2026-11-14: Accepted — 사용자 "병합. 추천대로 모두 진행"(D32). §2의 칸은 그대로
- 2026-11-14: 글꼴 린트의 선택자 어휘를 정본 표에서 생성(`select`·`fontSelect`). 어휘 집합은 그대로
- 2026-11-14: 표시 작업과 고친 칸을 사용자가 받아 master에 반영("병합. 추천대로")
- 2026-11-14: 표시 작업(§3의 여섯) 끝. 실제와 맞춰 보며 내부로 적었던 이름 열셋을 약속하는 층으로 옮기고 빠진 둘을 더함. 기준 하나 추가 — 린트가 선택자로 받는 이름과 안내서가 가르치는 이름은 내부일 수 없다
