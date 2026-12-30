# 브라우저 런타임 설계

> 상태: 현행 · 관련 결정: [ADR-002](../ADR/ADR-002-option-priority-contract.md)·[ADR-003](../ADR/ADR-003-accessibility-contract.md)·[ADR-005](../ADR/ADR-005-font-alias-normalization-and-gating.md)·[ADR-008](../ADR/ADR-008-font-contract-v2.md)·[ADR-019](../ADR/ADR-019-load-on-demand.md)·[ADR-020](../ADR/ADR-020-rendering-boundaries-and-recovery.md)·[ADR-024](../ADR/ADR-024-hangul-principle-rendering.md)·[ADR-025](../ADR/ADR-025-hangul-composition-design.md)·[ADR-030](../ADR/ADR-030-one-engine-glyph-shapes.md)·[ADR-034](../ADR/ADR-034-composition-modes.md)
>
> 요약: 브라우저 런타임(`font-kku.js`·`font-kku.css`)의 공개 계약 — 설치와 자동 시작, 옵션 정규화, 명령형 API, 그리기 이벤트, 갱신 경계, 로딩 실패 복구, 글꼴 모양·재료·디자인 고르기, 짓는 방식. 타입 정본은 `font-kku.d.ts`, 확정 DOM 정본은 `spec/html-cases.json`이다.

## 목표

사용자는 별도 프레임워크 설정 없이 브라우저에서 스크립트를 불러오고 `<font-kku>` 태그 또는 `class="font-kku"`가 있는 일반 태그만 작성하면 자동으로 한글 자소 그리기를 쓸 수 있어야 한다.

## 기본 사용 형태

가장 단순한 사용 형태는 한 줄 설치다. 런타임이 스크립트 주소를 기준으로 `font-kku.css`와 `data-fonts`에 적은 글꼴 CSS를 붙이고, 적지 않은 글꼴은 필요할 때 받는다(아래 '자동 시작'과 [ADR-019](../ADR/ADR-019-load-on-demand.md)). `<link>`로 CSS를 직접 실어도 된다.

```html
<script src="./font-kku.js" data-fonts="sebul"></script>

<font-kku>안녕하세요</font-kku>                       <!-- 글꼴을 비움: sebul을 세벌식 모양으로 -->
<font-kku font="sebul" size="24">광화문</font-kku>    <!-- sebul을 밝힘: 네모꼴(문맥) 배치 -->

<span class="font-kku" data-font="sebul">안녕하세요</span>
<div class="font-kku" data-font="sebul" data-wrap-unit="word">광화문 광장</div>
```

로딩 후 런타임은 전용 태그 `font-kku`를 등록하고, `.font-kku` 선택자에 걸리는 일반 태그도 업그레이드한다.

## 공개 범위

### 1. 선언형 API (Declarative API)

- 바탕 요소 형태:
  - `<font-kku>`
  - `.font-kku` 클래스가 지정된 일반 태그
- 기본은 자식의 글을 읽어 그린다. 전용 태그에는 원문을 `text` 속성으로 줄 수도 있다. `.font-kku`에는 `data-text` 입력이 없다.
- 현재 지원 속성:
  - `font`
  - `profile` (호환 별칭)
  - `size`
  - `spacing`
  - `wrap-unit`
  - `animate`
  - `seed`
  - `jamo-seeds` (켜야 동작하는 boolean, 브라우저 전용 — 아래 옵션 정규화)
  - `jamo-set` (등록된 벡터 자모 세트 선택)
  - `stroke-depth` (`jamo | stroke`, 벡터 자모의 획 단위 표시)

일반 태그 모드에서는 옵션을 `data-*` 속성으로 받는다.

- `data-font`
- `data-profile`
- `data-size`
- `data-spacing`
- `data-wrap-unit`
- `data-animate`
- `data-seed`
- `data-jamo-seeds`
- `data-jamo-set`
- `data-stroke-depth`

클래스 방식의 위 `data-*`는 작성자가 쓴 입력이며 런타임이 정규화 결과로 덮어쓰거나 삭제하지 않는다. 모든 바탕 요소 모드의 확정 출력은 별도 정본 네임스페이스를 쓴다.

- `data-fy-font`, `data-fy-profile`
- `data-fy-size`, `data-fy-spacing` (spacing 설정 시)
- `data-fy-wrap-unit`
- `data-fy-animate` (animate 설정 시)
- `data-fy-seed` (seed 설정 시, 해석된 숫자)
- `data-fy-expression="sebeol|general"`
- `data-fy-material`, `data-fy-sprite-kinds` (글꼴의 `--fy-material`이 `system`이 아닐 때만)
- `data-fy-jamo-seeds="true"` (`jamo-seeds`를 켰을 때만 — 기본 DOM 계약 `spec/html-cases.json`에는 나타나지 않는다)
- `data-fy-vowel-depth`, `data-fy-coda-depth` (고른 음절 나누기)
- `data-fy-layout`, `data-fy-face`, `data-fy-design`, `data-fy-composition`과 각 `-status`, `data-fy-jamo-set`·`data-fy-jamo-set-status`, `data-fy-stroke-depth` (고른 것이 있을 때만 — 아래 '글꼴 모양·재료·디자인'과 '짓는 방식')

`data-fy-expression`은 입력 옵션이 아니라 글꼴 CSS의 `--fy-expression-mode`를 런타임이 정규화해 노출하는 출력 속성이다. 전용 태그는 입력이 일반 속성이라 충돌하지 않으므로, 정규화한 값을 되비추는 기존 `data-font`/`data-profile`/`data-size`/`data-wrap-unit`/`data-animate`/`data-seed` 사본도 호환용으로 유지한다. CSS 적용 조건(게이팅)과 진단의 정본은 `data-fy-*`다.

### 옵션 정규화

런타임은 바탕 요소 속성을 내부 옵션으로 정규화할 때 아래 계약을 따른다.

- 우선순위: **속성(또는 `data-*`)이 지속되는 옵션의 출처다.** `refresh()`와 모든 자동 다시 그리기(속성 변경, 원문 변경, 늦게 도착한 글꼴 CSS의 재해석)는 매번 속성을 다시 읽고, JS 옵션(`render`/`refresh`의 `options`)은 해당 호출 1회에만 적용된다. 같은 호출 안에서는 JS 옵션 > 속성 > 기본값. 그리기 옵션에서 `undefined`·`null`·빈 문자열은 속성 값으로 돌아간다. 원문 `text`는 빈 문자열도 입력이다. ([ADR-002](../ADR/ADR-002-option-priority-contract.md))
- 예외 하나: 바탕 요소가 분리(detached)된 상태에서 한 그리기는 글꼴 스타일을 해석하지 못한 채 끝난다. 연결될 때 그 해석을 마치는 다시 그리기는 **같은 호출의 완료**라 그 호출의 JS 옵션을 그대로 쓴다(아래 요소 생애 주기).
- `font`: 별칭을 정규화한 뒤(`default`/`classic`→`sebul`, `gothic2`→`gothic`) 바탕 요소의 `data-fy-font`/`data-fy-profile`에 기록하고, 정본 `data-fy-font`로 CSS 적용 범위를 건다. 사용자가 쓴 원본 속성/`data-*`는 건드리지 않는다. ([ADR-005](../ADR/ADR-005-font-alias-normalization-and-gating.md))
  - 글꼴을 밝히지 않으면(속성·JS 옵션 모두 없거나 빈 문자열) 기본 글꼴 `sebul`을 쓰고 글꼴 모양은 세벌식 `sebul-cases-v1`이다. 이름을 밝히면(별칭 포함) 그 글꼴 CSS가 정한 모양이다 — `sebul`은 네모꼴(문맥) 배치다. '고르지 않음'의 이름 `auto`(`spec/fonts.json` `unchosenFont`, 결정 D34)를 쓴 것도 밝히지 않은 것이다 — 쓴 속성은 그대로 두고, JS 옵션의 `font: "auto"`는 속성의 글꼴을 그 호출 동안 제쳐 둔다. 판정은 `fontExplicit`(쓴 글꼴이 있고 `auto`가 아님)이다([ADR-028](../ADR/ADR-028-sebeol-cases-and-jikgyeol.md), 아래 '글꼴 모양·재료·디자인').
- `profile`: `font`의 하위 호환 별칭. 입력으로 읽지만 바탕 요소 계약은 `font` 기준으로 정규화한다.
- `expression mode`: 글꼴 CSS가 `--fy-expression-mode`로 선언하며, 런타임은 이를 `data-fy-expression="sebeol|general"`으로 정규화한다.
- `size` / `data-size`:
  - 앞뒤 공백은 무시한다. 예: `" 24"` -> `24px`
  - 숫자만 들어오면 `px`로 해석한다. 예: `24` -> `24px`
  - 유효한 CSS 길이 문자열이면 그대로 사용한다. 예: `1.5rem`, `32px`
  - 정규화 결과를 바탕 요소의 `--fy-size`와 `data-fy-size`에 반영한다.
  - CSS가 글자 크기로 읽지 못하는 값(`big`, `-5px`)은 그대로 두되 콘솔에 한 번 알린다. 그 글은 물려받은 크기로 그려진다.
  - 바탕 요소 기본 스타일은 `font-size: var(--fy-size)`를 사용하고, 글자/자모 배치는 `em` 기반 변수로 따라가게 한다.
  - 레거시처럼 `.ptext_15`, `.ptext_20` 같은 미리 정한 CSS 클래스를 고르지 않는다.
- `spacing`: `data-fy-spacing`과 바탕 요소의 `--fy-space-width`/`--fy-word-gap`으로 정규화
- `wrap-unit`의 기본값은 `word`다. 코어 CSS가 `data-fy-wrap-unit`을 읽는다. `word`와 `glyph`는 한 줄보다 긴 낱말 안에서도 줄을 바꿀 수 있고, 두 방식은 최소 너비가 다르다. [줄바꿈 모델](./text-segmentation-model.md#줄바꿈-모델)을 본다.
- `animate`: 글꼴 또는 런타임 움직임 훅 선택값. 확정 값은 `data-fy-animate`에 기록하고 움직임 CSS도 이 출력을 조건으로 건다. 자세한 계약과 자모별 움직임·실시간 변형은 [움직임과 런타임 변주](./animation-and-variation.md) 참조.
- `seed`(씨앗값): `auto` / `random` / 고정 숫자 / 고정 문자열을 받아 바탕 요소의 `--fy-seed`와 `data-fy-seed`로 정규화한다. `auto`/`random` 입력 원문은 그대로 두고 그릴 때마다 새 숫자로 재해석한다. 단 글꼴 스타일 재해석(restyle)은 새 입력이 아니라 구조 보정이라, 속성 원문이 그대로면 직전에 해석된 씨앗값을 유지한다(JS 옵션으로 준 씨앗값은 1회성이라 유지하지 않는다). 분리 상태의 그리기를 연결 시 마치는 다시 그리기도 같은 호출이라 같은 씨앗값을 쓴다.
- `jamo-seeds` / `data-jamo-seeds`: 켜면 그릴 때마다(자동 다시 그리기 포함) `FontKku.applyJamoSeeds(host)`를 적용해 각 자모 노드의 `--fy-jamo-seed`가 다시 그린 뒤에도 유지된다. boolean 속성이라 값 없이 쓰거나 `"true"`/`"on"`이면 켜지고 `"false"`/`"off"`/`"none"`/`"0"`이면 꺼진다. JS 옵션 `jamoSeeds`는 `true`/`false` 또는 `applyJamoSeeds` 옵션 객체(`{ property, salt, hash }`)를 받는다(이 호출 1회). 켰을 때만 바탕 요소에 `data-fy-jamo-seeds="true"`를 찍으므로 기본 DOM 계약은 그대로다. 다른 언어 구현(`render_html`)은 이 속성과 `--fy-jamo-seed`를 내보내지 않는다 — `seed="auto"`처럼 브라우저 전용 값이다.

### 2. 명령형 API (Imperative API)

일반 스크립트로 읽으면 `window.FontKku`에 아래 이름이 생긴다. 물음표는 생략할 수 있는 인자를 나타낸다. 예를 들어 `upgradeAll(root?)`는 `FontKku.upgradeAll()`이나 `FontKku.upgradeAll(root)`로 호출한다.

```text
window.FontKku.define()
window.FontKku.bootstrap(root?)
window.FontKku.render(target, options?)
window.FontKku.refresh(target, options?)
window.FontKku.refreshAll(root?, options?)  // options.materialCSS로 구조화된 글꼴 잎의 CSS 선택을 읽거나 해제
window.FontKku.loadFont(href, { root }?)  // Promise<HTMLElement[]>
window.FontKku.retryFont(host)     // HTMLElement | null, 현재 주소의 자동 로딩 재시도
window.FontKku.fontInfo(host)      // FontInfo | null — 아래 '글꼴 모델'
window.FontKku.upgrade(target)
window.FontKku.upgradeAll(root?)
window.FontKku.decomposeGlyph(char, index?, depth?)
window.FontKku.createTextModel(text, depth?)
window.FontKku.isHangulSyllable(char)
window.FontKku.renderText(text)
window.FontKku.hashSeed(value)
window.FontKku.applyJamoSeeds(target, options?)
window.FontKku.sourceRange(host, range)  // { start, end, text } | null — 고른 범위의 원문(ADR-003)
window.FontKku.hasHangulFont(options?)   // boolean | null — 기기 글꼴로 한글을 그릴 수 있는지(ADR-012)

// 그림 세트(ADR-013)
window.FontKku.registerJamo(name, cells, options?)
window.FontKku.jamoSets()
window.FontKku.registerSpriteSheet(id, meta)  // 혼합 디자인에 쓸 자소판 등록, null로 해제(ADR-040, 실험)

// 디자인(ADR-025, 실험)
window.FontKku.registerDesign(name, design, { replace }?)  // 첫 검사 오류를 code·path와 함께 던진다
window.FontKku.validateDesign(design)                      // { ok, errors: [{ code, path, message }], warnings } — 던지지 않고 등록하지 않는다. 스키마에 없는 칸은 warnings로
window.FontKku.unregisterDesign(name)                      // boolean — 그 이름을 고른 바탕 요소는 DESIGN_NOT_REGISTERED로 다시 그린다
window.FontKku.designs()                                   // 등록된 디자인 이름
window.FontKku.planJamo(jamo, options?)                    // 자모 하나의 조립 계획과 출처 기록(그리지 않음)
window.FontKku.traceOf(host)                               // 그린 자모 노드마다 조립 기록 | null
window.FontKku.stagePreview(set, stage)                    // 원형 8·기본 24·확장 40 단계 미리보기 디자인 JSON(등록하지 않음)
window.FontKku.authoringProgress(target)                   // 그림 세트의 단계별 그린 자모·남은 자모

// 글꼴 모양과 짓는 방식(ADR-026·028·030·034·035)
window.FontKku.layoutProfiles          // 글꼴 모양 표(spec/layout-profiles.json에서 생성, 얼린 사본)
window.FontKku.layoutStability(host)   // 고정 글꼴 모양이 그린 결과에서도 지켜지는지 { stable, drifted, … }
window.FontKku.compositionPresets      // 짓는 방식 프리셋 표와 조각 깊이별 조립식(얼린 사본)
window.FontKku.resolveComposition(input)  // 짓는 방식 차례 풀기(순수 함수)
window.FontKku.splitFit(node)          // 네모꼴 나누기 맞춤이 옮긴 노드의 두 잉크 상자 | null

// 배치 표
window.FontKku.placementTable          // atomic 표(기존 이름 호환)
window.FontKku.placementTables         // 깊이별 표
window.FontKku.version
```

목록의 정본은 `font-kku.d.ts`의 `API`다. 확장 모듈은 따로다 — 상호작용 `font-kku-fx.js`([움직임과 런타임 변주](./animation-and-variation.md)), 입력기 `font-kku-ime.js`(아래 '확장 모듈'), 글꼴 파일 내보내기 `font-kku-export.js`([ADR-015](../ADR/ADR-015-font-file-export.md)).

`hashSeed`/`applyJamoSeeds`의 옵션 상세(`{ property, salt, hash }`)와 세그먼트 순번 인라인 변수 계약은 [움직임과 런타임 변주](./animation-and-variation.md)가 정본이다.

### 3. 그리기 이벤트

모든 그리기(명시적 호출과 자동 다시 그리기) 뒤에 바탕 요소에서 `font-kku:render` `CustomEvent`가 발생한다(`bubbles: true`, `composed: true`). 예외는 웹 글꼴을 받은 뒤의 다시 맞추기(refit, [ADR-023](../ADR/ADR-023-device-face-fit.md) §5)와 떼었다 붙인 바탕 요소의 따라잡기다 — 기기 글꼴 맞춤 값·나누기 맞춤 잎·글자 후보와 진단 속성만 바꾸고 사건은 내지 않는다(결정 D22, 2026-11-06: 글꼴이 정착할 때마다 바탕 요소 수만큼 사건이 느는 비용을 받지 않는다. 그 변화가 필요한 페이지는 글꼴이 정착한 뒤 `refreshAll`을 부른다). 원문·구조 변경과 명시적 `render`/`refresh`는 관리 DOM을 다시 만든다. 크기·간격·움직임 등 비구조 속성만 바뀌는 자동 갱신은 기존 노드를 유지한다. 벡터 행 변경의 재료 갱신은 SVG만 바꾼다. 후처리는 이 이벤트에서 멱등하게 적용하며, 모든 이벤트가 전체 노드 교체라는 가정은 하지 않는다.

```js
document.addEventListener("font-kku:render", (event) => {
  // event.target: host
  // event.detail: { reason, font, source, resolved }
});
```

- `reason`: `render`(`FontKku.render`) · `refresh`(`FontKku.refresh`) · `upgrade`(`upgrade`/`upgradeAll`/`bootstrap`의 첫 그리기) · `connect`(전용 태그 연결, 분리 상태 그리기의 연결 시 해석, 이동 뒤 재확인) · `attribute`(옵션 속성 변경) · `mutation`(원문 변경) · `restyle`(늦게 도착한 글꼴 CSS, `refreshAll`, `loadFont`, display: none 안에서 그려진 원소·SVG 바탕 요소가 보여 굵기·머리 음절을 다시 맞춤, OS 움직임 줄이기 설정이 바뀌어 그림 자소 바탕 요소의 칠·칸을 다시 맞춤)
- `font`: 그리기에 쓰인 정규화된 글꼴 이름, `source`: 원문
- `resolved`: `false`면 바탕 요소가 분리된 상태에서 그려져 글꼴 스타일을 아직 해석하지 못했다(연결 시 해석되고, 결과가 다르면 `connect` 그리기가 한 번 더 온다).
- 글꼴 id/contract처럼 DOM을 바꾸지 않는 메타데이터만 바뀐 재해석은 그리기가 아니므로 이벤트가 없다(`fontInfo()`만 갱신). 그림 자소 칠(`--fy-sprite-paint`)만 바뀐 재해석은 관리 DOM을 그대로 두고 표시(`data-fy-sprite-paint`)와 칸만 고치지만 그림이 바뀌므로 `restyle`을 낸다.
- 여러 바탕 요소를 한 번에 그리면 일괄 처리(batch)의 모든 쓰기가 끝난 뒤 바탕 요소 순서대로 발생한다. 리스너에서 바탕 요소 속성을 바꾸면 그 변경은 다음 자동 다시 그리기가 된다.
- 획 보정을 미리 한 자모 가운데 맞춤을 마치지 못한 것은 마지막에 원상 복구를 시도한다. 0.1.9는 복구할 표를 먼저 떼어 두고 자모마다 오류를 받는다. 정리에 실패해도 이웃한 바탕 요소에는 그리기 이벤트를 보낸 뒤 처음 받은 예외를 던진다. 정리 도중 같은 예외 객체를 다시 받아도 중복해서 알리지 않는다.
- 글자와 자모를 모두 넣은 뒤 [맞춤과 칠](#맞춤과-칠)을 마치고 사건을 낸다. 머리 음절과 네모꼴 나누기를 재려고 관리 root에 넣은 시험 음절(`data-fy-probe`)은 같은 동기 구간에 빼고 런타임의 관찰 기록에서 걷어 낸다. 그 전에 들어온 변경은 마이크로태스크로 넘긴다.
- 첫 음절 상자에 화면 상자가 없으면(예를 들어 조상이 `display: none`일 때) 굵기 보정과 머리 재귀를 미룬다. `ResizeObserver`가 첫 음절을 지켜보다가 화면에 나타나면 보정하고 `restyle`을 알린다. 관찰이 불가능한 곳에서는 기준 굵기와 뼈대 쌓기 머리로 시작한다.
- 0.1.9에서는 보인 직후의 `refreshAll`이나 뒤늦은 CSS 적용이 먼저 맞춤을 마칠 수 있다. 이때 관찰을 거두고 `restyle`을 한 번만 알린다. `refreshAll`이 돌아오기 전에 알림이 올 수 있으므로 호출 전에 듣개를 단다. 미뤘던 맞춤만 끝낸 요소는 `refreshAll`이 반환하는 해석·칠 변경 목록에 들지 않는다.

목적은 다음과 같다.

- 전용 태그를 쓰기 어려운 환경 지원
- 기존 HTML 태그에 점진적 도입 지원
- 동적 콘텐츠 삽입 후 수동 업그레이드 지원
- 테스트와 디버깅 단순화
- 평문 모드 / 씨앗값 도우미 함수 / 분해 결과를 살펴보는 경로 제공
- 런타임이 실제 쓰는 배치 항목을 동결된 방어적 복사본으로 살펴보고 `spec/tables.json`과 대조할 수 있는 경로 제공

## 런타임 계약

### 자동 시작 (bootstrap)

- IIFE 스타일 브라우저 런타임을 제공한다. 빌드 없이 동작하고, CommonJS 환경에는 `module.exports`로 같은 API를 노출한다 (루트 `package.json`은 npm 메타데이터 용도).
- 페이지당 런타임은 하나다. 일반 `<script>`와 ESM 진입점 `font-kku.mjs`(내부에서 `font-kku.js`를 side effect로 import)를 함께 로드하거나 스크립트를 두 번 로드하면, 뒤에 로드된 쪽이 이미 있는 `globalThis.FontKku`를 그대로 쓴다(바탕 요소 상태·observer·stylesheet 리스너가 하나). 버전이 다르면 console 경고를 한 번 남기고 먼저 로드된 런타임을 쓴다.
- 스크립트 로드 시 `customElements.define("font-kku", ...)`를 자동 수행한다.
- DOM 준비 후 기본 선택자 `.font-kku`를 대상으로 자동 업그레이드를 수행한다.
- 이미 등록된 경우 중복 정의를 피한다.

- **한 줄 설치**: `data-fonts` 속성이 있는 일반 `<script>`로 로드되면 스크립트 주소 기준으로 `font-kku.css`와 나열한 글꼴의 `profiles/<이름>.css`를 `loadFont`로 붙인다. 이름은 `font` 속성과 같은 규칙으로 정규화하고, 파일 이름 없는 CDN 짧은 주소는 패키지 폴더로 본다. CSS가 도착(또는 실패)할 때까지 `style[data-font-kku-loader]`가 관리 root를 가리고 늦어도 3초 뒤 걷는다. 코어 CSS가 오기 전의 root는 상자도 두지 않아(`display: none`, 코어 CSS가 특이도로 이긴다) 원문이 제자리에 보이고, 코어 CSS를 받지 못하면 그 규칙만 남겨 원문만 보인다. 규칙은 `display: var(--fy-el-up, none)`이라, 페이지가 cascade layer에 넣은 코어 CSS라도 닿으면(그 길이를 등록한다) 비킨다. `document.currentScript`가 없는 ESM에서는 동작하지 않는다([ADR-010](../ADR/ADR-010-derived-fonts-and-script-loader.md)). `data-addons="looks motion fx"`는 같은 자리의 확장을, `data-jamo-sets`는 그림 세트 모듈을 함께 붙인다.
- **필요할 때 받기**([ADR-019](../ADR/ADR-019-load-on-demand.md)): 한 줄 설치(`data-fonts`·`data-addons`·`data-jamo-sets` 중 하나가 있는 태그)로 실렸거나 `FontKkuConfig.fontBase`가 있으면, 아직 받지 않은 글꼴을 쓰는 바탕 요소가 화면 가까이(위아래 800px) 올 때 `profiles/<글꼴>.css`를, 등록되지 않은 그림 세트는 `profiles/<세트>.jamo.js`를 받는다. 받는 동안 바탕 요소에 `data-fy-font-pending`을 단다. 끄려면 `data-autoload="false"` 또는 `FontKkuConfig.autoload = false`다. 실패와 다시 받기는 아래 '로딩 실패의 격리와 복구'. `data-fonts` 없는 일반 `<script>`는 받을 자리를 모르므로 받지 않는다.

자동 등록/문서 스캔이 필요 없는 사용처는 런타임을 불러오기 전에
`globalThis.FontKkuConfig = { bootstrap: false }`를 설정한다. 이 끄기 설정은
`FontKku` API 생성을 막지 않으며, 이후 `FontKku.bootstrap(root)`를 호출하면 같은
등록·업그레이드 과정을 명시적으로 실행한다. 기본값은 자동 시작이다.

`bootstrap(root)`의 첫 `define()`은 문서에 연결된 전용 태그 모두에 적용된다. 구역 밖의 정적 `<font-kku>`도 이때 다시 그린다. `root`는 이후 자손을 찾고 목록을 돌려줄 범위를 제한한다. [특정 구역만 시작하려면](framework-guide.md#시작-범위와-시점) 전용 태그를 등록하기 전에 `upgradeAll(root)`를 쓴다.

`FontKkuConfig`는 페이지 스크립트가 만든 전역(`window`의 제 속성)만 읽는다. 끼워 넣은 마크업의 `id`·`name`과 프레임 이름도 `window.FontKkuConfig`로 읽히지만 설정이 아니다 — 남이 쓴 글이 글꼴과 세트 스크립트를 받을 주소를 바꾸지 못한다. 제 `<script>`는 `document.currentScript`에서 읽되 `<script>`일 때만 받는다. `name="currentScript"`인 그림·양식·프레임이 가렸으면 `Document.prototype`의 원래 getter로 다시 읽는다. 원래 getter만 읽지 않는 까닭은 코드를 받아 스스로 실행하는 로더(qiankun 같은 마이크로 프런트엔드)가 `document`에 제 `currentScript`를 두기 때문이다. 확장 파일(상호작용·기기 글꼴·동적 생성기·내보내기)이 `FontKku`와 제 이름을 찾을 때도 제 속성만 읽는다 — `id="FontKkuDevice"`인 요소를 이미 실린 확장으로 보지 않는다.

### 변경 종류별 갱신

아래 표는 기본 동작이다. [글자 재사용 실험](#글자-재사용-실험)은 처음부터 켜져 있지 않다.

런타임은 **표시할 노드 자체가 달라지는 변경**, **기존 노드에 적용할 값만 달라지는 변경**, **노드 안의 벡터 그림만 달라지는 변경**을 구분한다. 예를 들어 크기 24px를 32px로 바꿀 때는 이미 있는 `한`의 초성·중성·종성 노드를 그대로 두고 바탕 요소의 크기 값을 고친다. 원문을 `한`에서 `글`로 바꾸면 새 글자 구조를 만든다.

| 입력 또는 계기 | 실제 처리 | 기존 관리 root·자모 노드 |
|---|---|---|
| 첫 업그레이드·첫 연결·첫 `render()` | 원문을 읽고 글자·자모 트리를 생성 | 새로 생성 |
| 원문 텍스트 변경 | 변경된 원문 전체를 모델로 만들고 관리 트리를 교체 | 다시 생성 |
| 정규화된 `font`·`jamo-set`·획 깊이 변경 | 새 옵션과 CSS로 트리를 구성 | 다시 생성 |
| CSS 표현 모드·음절 나누기·재료·지원 자모 종류·획 깊이 등 구조 변경 | 스타일을 다시 해석하고 구조 갱신 | 다시 생성 |
| 스타일 재해석 중 자소판 칠이나 굵기 칸만 변경 | `reconcileHostStyle`이 `data-fy-sprite-paint`·`data-fy-sprite-weights`와 칸을 고치고 `restyle`을 알림 | 유지, 직전 호출의 JS 옵션도 유지 |
| `size`·`spacing`·`wrap-unit`·`animate`의 자동 속성 갱신 | 아래 보존 조건이 맞으면 바탕 요소의 확정 속성·CSS 변수 갱신 | 유지 |
| `refreshAll()`에서 `--fy-sprite-row` 변경 발견 | 선택된 벡터 칸이 달라진 자모의 SVG만 교체·추가·제거 | 자모까지 유지, 해당 SVG는 바뀔 수 있음 |
| `refreshAll()`에서 글꼴 id/contract만 변경 | `fontInfo()`에 쓰는 상태 갱신 | 유지, 렌더 이벤트 없음 |
| 페이지가 바탕 요소의 `style`을 통째로 바꿈(`setAttribute("style", …)`·`cssText`·`removeAttribute("style")`, 프레임워크의 문자열 `style`) | 함께 사라진 옵션 변수(`--fy-size`·`--fy-space-width`·`--fy-word-gap`·`--fy-seed`)만 다시 적음. 페이지가 같은 변수를 직접 적었으면 다음에 글이나 옵션이 바뀔 때까지 그 값을 둠 | 유지, 렌더 이벤트 없음 |
| 색·위치 등 CSS가 직접 처리하는 값만 변경 | 브라우저가 기존 노드의 스타일을 적용 | 런타임 트리 재생성 없음 |
| 명시적 `render(host, options)`·`refresh(host, options)` | 크기만 전달해도 전체 그리기 파이프라인 실행 | 다시 생성 |

속성 갱신의 보존 조건은 원문·정규화 글꼴·자모 세트·명시/계산된 획 깊이·표현 모드·음절 나누기·재료 메타데이터·씨앗값·자모 씨앗 옵션이 직전과 같고 관리 root가 남아 있는 것이다. 단순히 속성 이름이 `size`라는 이유만으로 항상 재사용하지는 않는다. `seed="auto"`/`"random"`이 다시 해석되거나, 직전 호출의 일회성 JS 옵션에서 속성 값으로 돌아가거나, 움직임에 따른 CSS가 획 구조를 바꾸면 전체 갱신이 필요할 수 있다.

전용 태그의 속성 변경은 기존처럼 동기로 반영한다. 클래스 방식의 `data-*` 변경은 `MutationObserver`가 전달할 때 반영한다. 여러 `setAttribute`를 하나의 새 비동기 배치로 합치는 기능은 추가하지 않았다. 기존 `render(host, { size, spacing, animate })`는 세 옵션을 한 호출에 적용하지만 **전체 그리기 한 번**이며, 값은 그 호출에만 적용된다. 지속 설정은 속성에 쓴다.

`font-kku:render`는 갱신 알림이다. 이벤트가 왔다고 자모 노드가 모두 바뀌었다고 가정하지 않는다. 바탕 요소만 갱신되면 노드에 붙인 리스너와 DOM 참조가 유지되고, SVG만 바뀌면 그 SVG 안에 붙인 후처리는 다시 적용해야 한다. 명시적 `refresh()`는 페이지의 DOM 후처리를 초기화하고 다시 그릴 수 있는 경로로 유지한다.

### 로딩 실패의 격리와 복구

자동 로딩의 CSS 상태는 `(Document 또는 ShadowRoot, 실제 URL)`, 자모 스크립트 상태는 `(Document, 실제 URL)`에 연결된다. 같은 이름이어도 문서·shadow root 또는 기준 주소가 다르면 별도 CSS 요청이다. 자모 세트 등록은 런타임이 공유하므로 모듈 요청은 shadow root별로 중복하지 않는다. 명시적인 `FontKkuConfig.fontBase`가 스크립트 주소에서 추론한 base보다 우선한다.

| 상태·상황 | 처리 |
|---|---|
| 미요청, 필요한 재료가 없음 | 화면 가까운 바탕 요소부터 요청 |
| 같은 URL이 로딩 중이고 링크·스크립트가 연결돼 있음 | 기존 요청을 공유 |
| 해당 URL 실패 | 오류를 기록하고 가림막을 해제; 무한 자동 재시도는 하지 않음 |
| `retryFont(host)` | 현재 주소의 실패 상태를 지우고 자동 로딩 경로로 재진입 |
| 기준 주소 변경 | 바뀐 URL은 새 요청으로 취급; `refresh()`·`refreshAll()` 등으로 다시 확인 |
| 성공한 CSS 링크 또는 로딩 중인 링크·스크립트 제거 | 다음 로딩 확인에서 오래된 상태를 버리고 필요한 요청을 다시 생성 |
| 제거·교체한 요청의 늦은 load/error 이벤트 | 현재 요청 객체와 일치하지 않으면 새 요청 상태를 변경하지 않음 |

`font-kku:loaderror`는 호스트에서 발생하는 bubbling/composed 이벤트이고 `detail`은 `{ kind: 'font' | 'jamo-set', name, url, error }`다. 자모 스크립트를 받았지만 요청한 세트를 등록하지 않은 경우도 실패다. 폰트 CSS와 자모 모듈이 모두 필요하면 독립적으로 요청하며, 하나가 진행 중이어도 다른 요청의 시작을 막지 않는다.

`retryFont`는 대상 요소 또는 `null`을 즉시 반환하며 성공을 기다리는 Promise가 아니다. 관리 중인 바탕 요소와 유효한 자동 로딩 기준 주소가 있어야 하고, 자동 로딩을 껐으면 재시도하지 않는다. 화면 밖 요소는 기존 지연 로딩 정책을 따른다. CSS 도착을 직접 기다리려면 `loadFont(href, { root })`의 Promise를 사용한다. 그 API의 직접 실패는 Promise rejection으로 받는다. 자동 로딩의 오류 이벤트와 혼동하지 않는다.

가림막은 성공·실패 또는 제한 시간 뒤 해제된다. 이는 텍스트를 무기한 가리지 않기 위한 동작이며, 제한 시간 자체가 네트워크 요청의 실패 판정이나 재시도를 뜻하지 않는다. 글꼴 CSS나 자소판 파일이 잘못된 경우의 완전한 시각적 복구까지 보장하지 않으며, 페이지는 오류 이벤트에서 다른 글꼴 선택이나 재시도 표시를 제공할 수 있다.

### 부분 벡터 세트와 재료 갱신

벡터 세트는 `sprite` 재료 글꼴 위에서 적용한다. 호스트의 `data-fy-material="vector"`는 세트를 선택했다는 표시이고, 모든 자모에 SVG가 있다는 뜻은 아니다. 실제 SVG가 생긴 자모에만 `data-fy-vector-cell="r<행>-<자모>"`가 붙는다.

예를 들어 `가나`에 `r0-ㄱ`만 등록하면 `ㄱ`은 그 벡터를 쓰고 `ㄴ`·`ㅏ`는 기반 자소판을 계속 쓴다. 기반 글꼴이 마스크 칠을 쓰면 누락 칸도 같은 마스크 방식으로 표시한다. 기반 글꼴의 지원 자모 종류에 포함되지 않는 노드는 원래 기기 글꼴 대체 표시를 따른다. 대체할 자소판 자체가 없거나 고장 난 경우까지 새 그림을 만들어 주는 기능은 아니다. 빈 세트와 도형이 하나도 없는 칸은 `registerJamo()`에서 오류로 거부한다. 일부 칸만 있는 유효한 세트는 허용한다.

`refreshAll`은 벡터 자모의 계산된 `--fy-sprite-row`를 다시 읽는다. 등록된 새 칸으로 바뀌면 SVG를 바꾸고, 새 칸이 없으면 이전 SVG와 표식을 제거해 자소판 표시로 돌아간다. 같은 칸의 SVG는 유지한다. 색·위치처럼 CSS로 즉시 반영되는 변경까지 모두 DOM 변경으로 보고하지는 않는다. 임의의 CSSOM 변경을 자동으로 감지하는 기능은 아니므로 `<style>` 내용·`adoptedStyleSheets`·직접 지정한 행 변수를 바꾼 뒤에는 필요에 따라 `refreshAll(root)`을 호출한다. 상세 결정은 [ADR-020](../ADR/ADR-020-rendering-boundaries-and-recovery.md)을 따른다.

### 바탕 요소 모드

런타임은 두 가지 바탕 요소 모드를 동일한 내부 파이프라인으로 처리한다.

- 전용 태그 모드: `<font-kku>`
- 클래스 방식: `.font-kku`

클래스 방식에서는 다음 규칙을 따른다.

- 바탕 요소 안의 글과 `<br>`을 [원문 규칙](./text-segmentation-model.md#정규화-규칙)에 따라 읽는다. 이미 그린 안쪽 바탕 요소는 원문으로 한 번만 센다. 바깥을 그리면 안쪽은 글만 남는다.
- 0.1.9는 안쪽 `<font-kku text="완료">대기</font-kku>`가 아직 그려지기 전에도 ‘완료’를 읽는다. 빈 `text=""`도 명시한 원문이다. 일반 요소의 `text`와 `data-text`는 이 규칙에 들지 않는다. 먼저 속성이나 연결 상태가 달라져도 같은 차례에 들어온 자식 글을 확인한다. 문서에서 떼어 두었다가 붙인 꾸밈 요소의 새 글과 옵션도 지난번 일회용 옵션보다 앞선다.
- 안쪽에 줄바꿈, 관리 루트 또는 원문 속성이 있는 전용 태그가 있을 때만 그 경로를 따라 내려간다. 첫 표식까지의 경로와 아직 읽지 않은 형제를 기억한다. 같은 가지에서 표식을 다시 찾거나 요소 깊이만큼 함수를 호출하지 않는다. 표식이 없는 가지는 `textContent`로 한꺼번에 읽어 빈칸 경계를 유지한다.
- 옵션은 작성자가 쓴 `data-*` 속성에서 읽으며, 그리는 중 이 입력을 정규화 출력으로 덮어쓰거나 삭제하지 않는다.
- 확정 상태는 `data-fy-font`, `data-fy-profile`, `data-fy-size`, `data-fy-spacing`, `data-fy-wrap-unit`, `data-fy-animate`, `data-fy-seed`에 기록한다. CSS는 이 네임스페이스를 기준으로 동작한다.
- 중복 처리 방지는 DOM 표식이 아니라 런타임 상태로 판단한다. `upgrade()`/`upgradeAll()`은 이 런타임이 아직 관리하지 않는 바탕 요소만 그린다. `cloneNode(true)`한 바탕 요소나 다른 언어 구현이 만든 정적 HTML처럼 `data-fy-upgraded="true"`와 관리 DOM은 있지만 상태가 없는 바탕 요소도 업그레이드되고, 원문은 `data-source` → `sr-source` 순으로 복구한다. 정적 렌더러가 낸 요소(`data-fy-host="static"`)는 서버에서 고른 크기·줄바꿈 단위를 속성으로, 쪽의 CSS와 다른 나누기·짓는 방식·재료를 인라인 페이지 변수로 옮긴 뒤 그린다([정적 출력을 싣는 페이지](./renderer-contracts.md#정적-출력을-싣는-페이지)). 0.1.8의 [`handoff` 조각](./renderer-contracts.md#브라우저에서-처음-고른-방식으로-그리기)은 나누기를 옮길 때 처음 직접 고른 낱 깊이·프리셋·줄임만 쓴다. 페이지가 먼저 지정한 인라인 변수는 보존한다.
- 바탕 요소 자신의 `data-font`, `data-profile`, `data-size`, `data-wrap-unit`, `data-spacing`, `data-animate`, `data-seed`, `data-jamo-seeds`, `data-jamo-set`, `data-stroke-depth` 변경만 다시 그리기 계기로 본다. 값이 그대로인 쓰기와 생성된 자모 노드에 페이지가 쓴 `data-*`는 무시한다.

### 요소 생애 주기

- 전용 태그는 `connectedCallback`에서 처음 그린다. 업그레이드 때 속성마다 호출되는 `attributeChangedCallback`은 첫 그리기 전이라 무시하므로 바탕 요소 하나당 그리기는 한 번이다. `define()`이 문서에 이미 있는 `<font-kku>`를 업그레이드할 때는 그 첫 그리기들을 한 번의 일괄 처리로 모은다(성능 전략).
- 문서가 파싱 중(`document.readyState === "loading"`)이고 자식도 `text` 속성도 없는 전용 태그는 시작 태그만 읽은 상태일 수 있다. 이때 `DOMContentLoaded`까지 기다린다.
- 원문 텍스트나 트리를 결정하는 옵션이 바뀌면 관리 DOM 전체를 다시 생성한다. 비구조 옵션만 바뀌고 위 보존 조건이 맞으면 기존 관리 DOM에 바탕 요소 설정만 반영한다. 관리 root·`sr-source` 옆에 새로 들어온 텍스트/요소 자식(`host.append("추가")`, 파서가 늦게 넣은 텍스트)은 새 입력이라 문서 순서대로 원문에 합쳐진다. 관리 root 안쪽(생성된 자모 노드)의 변경은 원문 변경이 아니다.
- 연결이 끊긴 전용 태그는 observer를 끄고, 다시 연결될 때 그동안 바뀐 속성·원문·`class`를 비교해 반영한다. 바뀐 게 없으면(단순 이동) 새 위치의 스타일을 다음 프레임에 다른 바탕 요소와 함께 한 번에 확인하고, 구조가 달라졌을 때만 다시 그린다.
- **같은 프레임에서 문서 바꾸기.** 부모 쪽 런타임이 `iframe` 안의 글을 그릴 때, 문서를 바꿔도 `defaultView`가 가리키는 `WindowProxy`는 그대로일 수 있다. 이전 문서의 관찰자와 사건 수신기는 새 문서의 변경을 받지 못한다. 숨긴 글의 맞춤과 떨어진 꾸밈의 연결, 화면 밖 글꼴 받기와 움직임 쉬기, 그림 자소의 인쇄와 움직임 줄이기 처리는 문서별로 등록한다. 꾸밈 바탕 요소를 다른 문서로 옮기면 새 위치에서 `refreshAll`을 부른다. 관리 트리를 그대로 쓸 때도 화면 밖에서 쉬던 움직임을 새 문서의 위치에 맞춘다.
- **각 창이 코어를 읽었을 때.** 같은 출처의 다른 창으로 옮기더라도 전용 태그를 만든 클래스는 처음 창에 남을 수 있다. 0.1.9는 그린 트리와 바탕 요소의 짝을 확인한다. 다른 코어가 그 바탕 요소에 새 트리를 그리면 예전 코어는 감시와 예약한 갱신을 거둔다. 페이지가 그리기 사건을 막는 경우도 있고, 같은 코어가 방금 그린 트리의 사건이 겹쳐 올 때도 있다. 사건 이름만으로 소속을 정하면 이전 원문을 덮어쓰거나 자기 감시를 멈춘다.
- **다른 문서를 관찰하는 창이 닫힐 때.** 프레임에서 부모 문서의 제목을 그리거나 그 문서에 CSS를 읽어 올 수 있다. 프레임이 사라진 뒤에도 관찰자가 살아 있으면 처리할 수 없는 변경 기록이 계속 쌓인다. 0.1.9는 브라우저가 보낸 `pagehide`에서 페이지가 캐시에 남지 않을 때 이동과 연결, 스타일 변경, 다른 문서에 남긴 제목과 시트의 관찰을 끝낸다. 제목을 넘겨받는 쪽이 원문을 다시 확인하도록 표시한다. `WeakRef`가 없으면 개별 시트와 제목의 관찰을 모두 찾을 수 없다. [복사할 때의 원문 확인](./text-segmentation-model.md#편집-영역에서-주의할-경우)은 계속 필요하므로 복사 수신기를 일괄 해제하지 않는다.
- **이전 판과 함께 쓸 때.** 같은 요소를 두 판이 번갈아 그리면 구판의 감시가 원문을 되돌릴 수 있다. 목적지 문서에서 새 요소를 만들고 [앱이 보관한 원문을 전달](../../README.md#기기-글꼴을-바꾸거나-제목을-다른-창으로-옮길-때)한다. 관리 트리를 복제하면 전용 태그의 클래스와 이전 그리기 결과도 따라올 수 있다.
- **분리 상태 그리기.** 분리된(detached) 요소는 computed style이 비어 깊이(depth)·expression mode·재료를 읽을 수 없다. 이런 그리기는 "미해석"으로 표시되고, 같은 글꼴로 이미 해석한 적이 있으면 그 구조를 그대로 쓴다(가상 리스트가 분리한 행의 텍스트를 바꿔 재사용해도 모양이 유지된다). 바탕 요소가 연결되면 해석을 마치고, 결과가 다르면 같은 호출의 옵션으로 한 번 더 그린다(`font-kku:render` reason `connect`). 전용 태그는 `connectedCallback`에서 동기로 처리한다. 클래스 방식은 생애 주기 콜백이 없어, 미해석 바탕 요소(와 아래의 따라잡을 바탕 요소)가 있는 동안만 문서(와 바탕 요소가 그려진 적 있는 shadow root)의 삽입을 보는 `MutationObserver` 하나와 다음 화면 프레임 확인으로 처리한다. 미해석 바탕 요소는 약하게(WeakRef) 잡고, 남은 게 없으면 observer를 끊는다. `refreshAll()`도 연결된 미해석 바탕 요소를 해석한다.
- **떼어 둔 채 받은 웹 글꼴.** 웹 글꼴을 받아 다시 잴 때([ADR-023](../ADR/ADR-023-device-face-fit.md) §5) 떨어져 있던 바탕 요소는 기기 글꼴 나누기 맞춤과 글자 후보를 다시 하지 못한다(computed style이 비어 있다). 전용 태그는 연결 확인이 고친다. 클래스 방식은 그런 일이 남은 것(기기 글꼴 나누기 맞춤·미룬 맞춤, 글자 후보 결과가 있는 것)만 약하게 잡아 같은 observer로 다시 붙기를 기다린다. 이때 observer 콜백은 다음 화면 프레임 확인만 걸고, 그 프레임(그리기 앞)에 건너뛴 두 맞춤만 다시 한다. 붙어 있던 바탕 요소가 다시 잴 때 받는 일과 같아서, 스타일 다시 해석·다시 그리기·`font-kku:render`는 없다. 떼어 둔 채 살아 있는 동안 DOM이 바뀌면 프레임마다 목록을 한 번 훑는다.
- **옮긴 꾸밈.** 그린 `class="font-kku"`를 구조 값(`--fy-composition`, 나누기)이 다른 상자로 옮기면 다음 프레임에 다시 해석한다(`<font-kku>`는 `connectedCallback`이 한다). 꾸밈의 조상마다 자식 목록만 듣는 `MutationObserver` 하나로 알고, 조상이 달라진 꾸밈만 확인하므로 같은 목록 안의 차례 바꾸기는 일을 만들지 않는다. 구조가 달라져 다시 그릴 때는 `<font-kku>`처럼 속성을 다시 읽으므로 직전 호출의 JS 옵션(`size`·`font`·`spacing`·`animate`)은 남지 않는다(ADR-002). 옮긴 뒤에도 지킬 값은 `data-*` 속성으로 적는다. 떼어 두었다가 나중에, 바탕 요소를 품은 적이 없는 상자에 붙인 꾸밈은 듣지 못한다 — `refreshAll()`을 부른다.
- **떨어진 채 옮겨 가는 꾸밈.** 위 observer는 그림자 경계를 넘지 못한다. 그래서 기다리는 꾸밈(미해석·따라잡을 바탕 요소)이 떨어져 있는 동안만 문서마다 하나인 `IntersectionObserver`로 함께 지켜본다. 처음 보는 shadow root에 붙어 상자가 생기면 부르고, 콜백은 그린 뒤에 오므로 한 프레임은 고치기 전 모습일 수 있다. display: none 안에서 맞춤을 미룬 꾸밈이 떨어지면 미룬 상자를 놓지 않고 상자마다 제 `ResizeObserver`로 옮겨, 돌아와 보이면 맞춘다(`restyle`). 이미 붙어서 그린 꾸밈을 처음 보는 root로 옮기는 경우는 지켜보지 않으므로 `refreshAll`이 필요하다.
- 명시적 갱신이 필요하면 `refresh()`로 같은 전체 그리기 파이프라인 실행
- **글꼴 CSS 재해석(restyle).** 글꼴 CSS가 첫 그리기 뒤에 도착하면 stylesheet `load` 이벤트(capture 단계)에서 깊이·expression mode·글꼴 메타데이터(`--fy-font-id`, `--fy-contract`, `--fy-material`, `--fy-sprite-kinds`)를 직전 그리기의 글꼴로 다시 해석한다. DOM 구조를 바꾸는 값(expression mode, 깊이, 재료)이 달라진 바탕 요소만 다시 그리고, 이 다시 그리기는 다른 자동 경로와 같이 속성을 다시 읽는다 — 직전 호출의 JS 옵션은 승계되지 않고(ADR-002), 속성 원문이 그대로인 씨앗값만 해석값을 유지한다. 글꼴 id/contract만 달라졌으면 DOM을 다시 만들지 않고 `fontInfo()` 상태만 갱신한다. 그림 자소 칠(`--fy-sprite-paint` — 꾸밈 `kku-look-*` 클래스, 페이지 값, 움직임 확장의 cycle·shine 마스크 칠)만 달라졌으면 다시 그리지 않고 그 자리에서 `data-fy-sprite-paint`와 칸을 고친 뒤 `restyle`을 낸다 — 관리 DOM과 직전 호출의 JS 옵션이 그대로다. 상관없는 stylesheet가 로드돼도 구조가 그대로인 바탕 요소는 건드리지 않는다. 구조가 그대로면 획 굵기와 자리 맞춤만 다시 하는데, 새로 온 스타일시트의 규칙이 바탕 요소·그 조상·그 안을 하나도 고르지 않으면 맞춤도 건너뛴다. 읽을 수 없는 시트(다른 출처), 규칙이 200개를 넘는 시트, `@layer`·`@supports`·`@keyframes`처럼 요소를 고르는 규칙과 `@media`가 아닌 것이 있는 시트, 내용을 바꾼 `<style>`, 스타일시트가 떨어진 뒤(`<body>` 안에서 글 조각째 바꾼 `<style>`도) 처음 온 것은 전처럼 모두 다시 맞춘다.
- **움직임 줄이기 설정 바꿈.** 움직임 확장의 cycle·shine 마스크 칠은 `prefers-reduced-motion: no-preference`에서만 걸린다. 문서마다 하나인 `matchMedia` 수신기가 설정이 바뀌면 그림 자소 바탕 요소의 칠을 다시 읽어, 칠이 바뀐 것만 위 재해석에 넘기고(칠만 고친다) 나머지는 칸만 다시 칠한다. 칠을 읽을 때 쓰는 움직임 표시 `data-fy-animate`는 스타일을 읽기 전에 찍는다(글꼴 표면 `data-fy-font`와 같은 까닭) — JS 옵션으로만 준 움직임도 첫 그리기부터 마스크 칠이다.
- load 리스너는 자동 시작 때와 첫 그리기 때 문서마다 한 번, 그리고 바탕 요소가 그려진 shadow root마다 한 번 설치된다(`load`는 composed가 아니라 문서 리스너가 shadow root 안 link를 보지 못한다). 그래서 `FontKkuConfig = { bootstrap: false }` 페이지의 `render()`도 늦은 CSS를 받는다. 스타일시트를 지우면 load가 오지 않으므로 `<head>`와 shadow root의 자식에서 `<link>`·`<style>`이 빠지는 것도 듣는다. 이때는 달라진 바탕 요소만 다시 맞추고, 같은 자리에 아직 받는 중인 `<link>`가 있으면(글꼴 CSS를 새 판으로 바꿔 끼우기) 그 load나 error를 3초까지 기다린다. `href`가 없거나 `type`이 CSS가 아닌 링크는 기다리지 않는다. 그 밖에 load 이벤트가 없는 스타일 변경(`adoptedStyleSheets`, `<style>` 텍스트 교체, `<body>` 안 `<link>` 지우기)은 `refreshAll(root?)`로 같은 경로를 수동 실행한다. ([ADR-008](../ADR/ADR-008-font-contract-v2.md) §4)
- `refreshAll(root?, options?)`는 연결된 관리 요소의 스타일을 다시 읽는다. `root` 자신이 관리 요소면 포함하고, `WeakRef`가 있는 환경에서는 등록부를 훑어 그림자 트리 안의 자손도 포함한다. 없으면 선택자로 자손을 찾으므로 그림자 경계를 넘지 못한다. `upgradeAll(root)`은 `root`의 자손 중 처음 그릴 요소를 찾으므로 대상이 다르다.
- `refreshAll`은 구조·메타데이터·그림 자소 칠이 달라졌거나 다시 칠한 요소를 돌려준다. 굵기와 자리만 다시 맞춘 경우에는 그림이 달라져도 빈 배열이 올 수 있다. 이 반환값이나 `font-kku:render` 횟수만으로 그리기 비용이나 화소 변화를 알 수 없다.
- 구조화한 글꼴 잎의 CSS 선택은 연결 뒤 `refreshAll(root, { materialCSS: true })`로 읽는다. 생략하면 앞선 선택을 유지하고, `false`를 주면 해제한다. 원문·디자인 판·글꼴·배치·나누기·조각 깊이가 바뀌면 앞선 선택을 버린다(`GLYPH_MATERIAL_CSS_INVALIDATED`). 연결 전에 불렀으면 연결 뒤 다시 읽는다.
- JS로만 준 글꼴은 1회성이다: `render(el, { font: "x" })` 뒤 `x`의 CSS가 늦게 도착해 구조가 다시 해석되면 속성 기준으로 돌아간다. 늦게 로드할 글꼴은 속성으로 지정하거나 `await FontKku.loadFont(href)` 뒤에 그린다.

클래스 방식에서는 구현된 `MutationObserver`가 작성자가 쓴 `data-*`와 외부 텍스트 변경을 감지한다. 동적으로 삽입된 바탕 요소는 `upgrade()`/`upgradeAll()`로 최초 업그레이드한다. 클래스 없는 요소를 `render()`·`refresh()`·`upgrade()`에 넘기면 런타임이 `class="font-kku"`를 붙인다. 코어 CSS가 이 클래스로 바탕 요소를 고르므로 없으면 숨은 원문과 자모가 이어 적힌다. 이미 그린 요소라도 클래스가 빠져 있으면 이 세 호출이 붙인다. 런타임이 붙인 클래스를 프레임워크가 `className`으로 지우면 바로 다시 붙이고, 작성자가 적은 클래스를 지운 것은 저절로 되돌리지 않는다.

`<font-kku text="…">`는 그 호출의 `text` 옵션, `text` 속성, 자식 글 순으로 원문을 정한다. `text=""`도 글을 비우는 입력이다. 속성이 있으면 뒤에 끼워 넣은 자식 글을 치운다. 속성을 떼면 마지막 원문이 남는다. 처음에 덮었던 자식 글을 복구하려면 페이지가 그 글을 다시 넣는다. 복사한 HTML에는 고른 조각만 남도록 `text` 속성을 뺀다.

권장 기본값은 다음과 같다.

- 초기 로드 시 `upgradeAll(document)`
- 바탕 요소 텍스트 변경: `refresh(target)` 또는 observer 기반 자동 감지
- `data-*` 옵션 변경: observer가 감지해 변경 종류에 맞춰 바탕 요소 설정 갱신 또는 전체 다시 그리기

### 원문 보존과 접근성

- 원문 텍스트는 보존한다. ([ADR-003](../ADR/ADR-003-accessibility-contract.md))
- 관리 root(`part="root"`, `data-fy-root="true"`)에는 `aria-hidden="true"`를 부여해 분해 자소 DOM을 보조기기에서 숨긴다.
- root의 형제 `part="sr-source"`(`data-fy-sr="true"`)는 시각적으로만 숨긴 낭독용 원문이다. 스크립트 없이 쓰는 정적 HTML에서는 이 노드에서 복사한다. 런타임이 그린 root에는 `data-fy-select="jamo"`가 붙는다. 여기서는 런타임이 선택한 자모를 원문 음절에 대응시켜 복사하고 잘라낸다. 문서의 복사·잘라내기 처리기는 선택과 겹치는 바탕 요소를 함께 살핀다.
- 편집 영역에서 잘라내면 클립보드에 기록하고 모든 부분을 확인한 뒤 남은 원문으로 다시 그리거나 바탕 요소를 지운다. 범위를 확정할 수 없으면 삭제를 멈춘다. [원문 경계와 서식 복사](text-segmentation-model.md#선택과-복사)에서 `text` 속성, 여러 요소와 그림자 루트, 0.1.7의 예외를 확인한다.
- `data-source`는 원문 기록으로 남는다. 바탕 요소에 `aria-label`·`role`은 쓰지 않는다(ADR-003 보강, 2026-10-12) — 작성자가 붙인 것은 그대로 두고, 정적 렌더러 0.1.0이 붙인 호환 라벨은 넘겨받을 때 지운다.
- 상태 없는 복제본이나 외부 HTML에 관리 root가 있으면 `text` 옵션과 전용 태그의 `text` 속성을 먼저 살핀다. 둘 다 없으면 `data-source` → `sr-source` → 빈 문자열 순으로 기존 원문을 찾고, 관리 노드 옆에 새로 들어온 글을 문서 순서대로 합친다. 관리 root가 없을 때는 자식의 글을 읽는다.
- 클래스 방식에서도 바탕 요소 원문 의미를 유지해야 한다.

## 그리기 전략

### 유니코드 분해

- 한글 완성형은 유니코드 산술 분해를 사용한다.
- `johab`, `iconv`, 서버 인코딩 변환은 사용하지 않는다.
- 초성/중성/종성 기본 테이블만 유지하고, 복합 모음/복합 받침은 소형 규칙 집합으로 관리한다.

### DOM 모델

- 전체 트리를 새로 만들 때는 문자열 기반 `innerHTML` 조립 대신 DOM API로 노드를 생성한다. 관리 root(`span[part="root"]`) 트리를 문서 밖에서 다 만든 뒤 `sr-source`와 함께 `host.replaceChildren(root, srNode)` 한 번으로 교체한다. 별도 `DocumentFragment`는 쓰지 않는다 — 분리된 span 트리가 같은 역할을 한다. 노드는 바탕 요소의 `ownerDocument`에서 만들어 iframe 안 바탕 요소도 자기 realm의 노드를 받는다.
- 줄/단어/공백/글자(line/word/space/glyph) 세그먼트 트리를 먼저 만들고 그 결과를 DOM으로 그린다.
- 글자를 감싸는 요소와 자소 단위 노드를 분리한다.
- 글꼴 CSS가 제어할 수 있도록 안정적인 `part`, `data-*`, CSS 변수 계약을 제공한다.
- 전용 태그와 클래스 방식이 같은 내부 DOM 계약을 공유해야 한다.
- 일반 글꼴은 현재 `gothic.css`의 한 단계 저작을 기준으로 한다. 바탕 요소 한 블록에서 자리 변수와 묶음 변수를 설정하는 방식이 기본이고, 런타임은 필요할 때 쓸 구조 정보로 글자의 `data-fy-layout-bucket`, `data-layout-key`, `data-fy-axis`, `data-fy-open`, `data-fy-jong-count`, `data-fy-role`을 제공한다. `gothic2.css`는 별도 전략이 아니라 `gothic.css`를 불러오는 하위 호환 별칭이다.
- 한글 글자는 `[part="glyph"] > [part~="glyph-body"] > ...` 계층을 쓰고, 복합 중성은 필요할 때 `jungseong-cluster` 묶음 요소 안에 `jungseong-base` / `jungseong-tail` 자모를 넣는다.
- 겹받침은 필요할 때 `jongseong-cluster` 묶음 요소 안에 `jongseong-left` / `jongseong-right` 자모를 넣는다.
- 비한글 글자는 `[part="glyph"]` 아래 단일 `[part="content"]` 노드를 두고 `data-glyph-kind`로 스타일을 분기한다.

### 분절과 줄바꿈 제어

- 명시적 줄바꿈은 `line` 세그먼트로 유지한다.
- 공백 기반 `word` 세그먼트를 도입해 단어 단위 제어를 가능하게 한다.
- 연속 공백과 NBSP는 별도 `space` 세그먼트로 보존한다.
- 한글 음절과 일반 문자는 `glyph` 세그먼트로 정규화한다.
- 줄바꿈 정책은 `wrap-unit="glyph" | "word" | "line"` 형태로 제공한다.
- 텍스트 정규화·분절과 자모 모델을 만든 뒤 DOM으로 출력한다. 모델의 표시 자모 선택과 DOM의 자리·역할 부여는 공통 생성 계획(`spec/render-plan.json`)을 사용한다. 별도의 공개 렌더 계획 API나 범용 DOM diff를 추가한 것은 아니다.

### 기기 글꼴을 다시 재는 조건

0.1.9에서 `--fy-face: device`와 기기 글꼴을 섞은 디자인은 [표준 상자에 맞추기](../ADR/ADR-023-device-face-fit.md) 전에 문서와 글꼴을 함께 확인한다.

- **글꼴을 받는 중**이면 요청한 문자와 굵기별로 결과를 기다린다. 웹 글꼴을 받고 다시 재는 `refit`은 그리기 사건을 내지 않는다. 글자 후보가 준비되지 않았거나 실패했다면 다른 굵기와 글자까지 성공한 것으로 처리하지 않는다.
- **같은 이름으로 다시 등록**하면 `document.fonts`의 크기나 `loaded`라는 상태만으로는 변화를 알 수 없다. `render`·`refresh`·`refreshAll`로 다시 맞출 때 측정에 쓴 이름별 면의 순서, 같은 면인지와 굵기·기울임·문자 범위 등 선택 조건을 살핀다. 바뀌면 그 문서에서 잰 상자·기준선·줄기와 글자 후보의 치수를 버린다. 이름 목록에서는 따옴표 안의 쉼표, CSS 이스케이프, 공백이 들어간 이름을 구분한다.
- **문서를 옮기거나 본문을 보인 뒤**라면 원문과 글꼴 이름이 같아도 기준선이 다를 수 있다. 트리마다 마지막으로 맞출 때의 표식을 두고 문서의 표식과 비교한다. 보이지 않을 때 빌린 기준선은 상자가 생긴 뒤 처음 맞출 때 다시 잰다. `refreshAll(제목)`은 그 제목만 고친다. 남은 제목은 자기 차례까지 새 표식을 받지 않는다.
- **같은 문서를 한 번에 갱신**할 때만 이름별 면 목록을 함께 쓴다. 글자마다 문서의 모든 글꼴을 되짚는 비용을 줄인다. 글자별 요청과 실패 기록은 구분한다. 이후에 호출하면 그 사이에 추가하거나 뺀 면도 확인할 수 있다.
- **디자인의 굵기나 기울임이 CSS로 정해질 때**는 제목 안에서도 값이 다르다. 예를 들어 `var(--w)`·`inherit`·`bolder`를 썼다면 `drawnFontShapes`가 연결된 자모와 조각별 잎에서 그 값을 먼저 읽는다. 붙이기 전에는 부모의 값이 없고 제목 전체에서 한 번만 읽으면 특정 낱자에 적용한 값을 놓친다. `refitDrawnShapes`는 지난번과 다른 자모를 골라 맞춘다. 문서나 글꼴이 바뀌었을 때는 모두 맞춘다.

굵기와 기울임을 읽는 동안에는 조각을 다시 만들지 않는다. 읽기와 쓰기를 한 자모씩 섞으면 다음 자모에서 브라우저가 스타일을 다시 계산해야 한다. 잎을 교체할 때는 같은 조각 경로와 소스에서 읽은 값만 쓰고, 호출이 끝나면 측정값 묶음을 놓는다. 자모마다 마지막으로 맞춘 값만 약한 참조로 기억한다. 값이 그대로여도 비교하려면 해당 요소를 읽는 비용이 든다. 상수만 쓰는 디자인에는 이 순회를 더하지 않는다. 문자 후보의 치수는 별도로 잰다.

완전히 받은 글꼴을 교체했을 때 브라우저가 별도 알림을 주리라는 보장은 없다. 페이지가 새 면을 등록한 뒤 해당 범위에 `refreshAll`을 부른다. 같은 `FontFace`의 속성만 고치면 브라우저의 캔버스가 앞서 쓰던 면을 유지하기도 한다. 글꼴을 바꿀 때에는 **새 면을 만들어** 등록한다. 준비 여부는 해당 면을 읽은 결과로 판단한다. `fontInfo(host).loaded`는 폰꾸 글꼴 CSS가 적용되었는지 확인하는 값이다.

### 그림자 트리와 CSS 속성 등록

**선택자와 등록은 쓰이는 곳이 다르다.** 페이지에 연결한 코어의 글자 배치 규칙은 그림자 트리 안의 글자에 닿지 않는다. 이 트리에만 코어를 넣었을 때는 브라우저가 `@property`를 문서에 등록하지 않는 경우가 있다. `pixel.css`가 적은 `./pixel.svg`를 `font-kku.css` 옆에서 찾게 되고, 바탕 요소의 크기로 정한 획 두께도 자모마다 달리 풀린다. 그 상태에서 글꼴 파일을 만들면 자소판을 못 열거나, 파일은 생겨도 획이 다를 수 있다.

- 한 줄 설치는 문서에 코어를 받는다. 처음 받는 동안과 실패했을 때 `--fy-el-up` 등록 여부로 가리개가 원문만 남길지 결정한다. 이 경로에서는 0.1.9도 등록을 앞당기지 않는다.
- CSS를 직접 넣는 웹 컴포넌트에서 0.1.9의 `readHostStyle`은 연결된 그림자 트리의 첫 해석 때 `--fy-el-up`과 `--fy-sprite-cells`를 읽는다. 문서에서 등록 값을 확인할 수 없으면 `ensureShadowProperties`가 해당 문서의 `adoptedStyleSheets`에 등록 규칙만 담은 시트 한 장을 보탠다. 선택자와 그림은 넣지 않는다. 규칙은 익명 레이어에 두므로 레이어 밖에서 등록한 값이 먼저다. 기존 시트와 순서는 유지한다.
- 보완할 등록은 [변수 사양](../../spec/css-variables.json)의 `registered`에서 만든다. `node scripts/check_css_contract.js --write`로 `shadow-properties` 구간을 만들고 `--check`로 코어의 선언과 대조한다. 시트를 직접 바꿨으면 해당 범위에 `FontKku.refreshAll(root)`을 부른다.
- 공개판 0.1.7에서는 [문서와 그림자 트리에 코어를 함께 싣는다](../../README.md#웹-컴포넌트-안에서-쓰기). `@property` 등록을 지원하지 않는 브라우저의 상대 경로 처리는 보장하지 않는다.

### 글꼴 모델

- 글꼴 CSS는 바탕 요소 범위에 메타데이터 `--fy-font-id: <name>`, `--fy-contract: 2`, `--fy-material: system | sprite | bundled`를 선언한다([ADR-008](../ADR/ADR-008-font-contract-v2.md) §4). 런타임은 그릴 때 `getComputedStyle(host)`로 깊이·expression mode와 함께 이 값을 읽는다.
- `FontKku.fontInfo(host)`는 그린 적 없는 요소에 `null`을 돌려준다. `font`는 정규화한 요청 이름이고 `id`·`contract`·`material`은 마지막 해석 때의 CSS 값이다. 값을 읽지 못한 경우 앞의 둘은 `null`, 재료는 `"system"`이다. `loaded`가 참이려면 `id`가 있고 정규화한 이름이 `font`와 같으며 `coreApplies(host, true)`를 통과해야 한다.
  - `coreApplies`는 원문 노드의 계산된 `position`이 `absolute`이면 소속 문서나 그림자 루트를 `CORE_SEEN`에 기억한다. 분리된 요소처럼 확인할 수 없는 경우도 통과시키지만 그 결과를 새로 기억하지는 않는다.
  - 자동으로 CSS를 찾고 경고할 때는 이미 확인한 루트를 다시 검사하지 않는다. 0.1.8에서 `fontInfo(host)`를 명시적으로 부르면 같은 루트에서도 해당 원문 노드의 `position`을 다시 읽는다. 코어 CSS만 뺐다가 되돌렸을 때도 이 값으로 진단한다. 자동으로 CSS를 다시 받거나 외부 서체·자소판 그림이 준비됐다는 뜻은 아니다. 0.1.7에서는 이전 확인 결과가 남을 수 있다.
- 재료 노출: 글꼴의 `--fy-material`이 `system`이 아니면 바탕 요소에 `data-fy-material="<material>"`을 찍는다. `sprite`이면 `--fy-sprite-kinds`에서 `consonant`/`vowel`/`coda-cluster`만 골라 `data-fy-sprite-kinds`로 찍는다. 코어의 그림 자소(`sprite`) 재료 규칙이 이 두 속성과 노드의 `data-sprite-jamo-kind`로 칠할 노드를 고른다([그림 자소 글꼴](./image-sprite-fonts.md)). `system` 재료의 글꼴(sebul, gothic 등)에서는 두 속성을 지우므로 다른 언어 구현의 DOM 계약(html-cases)은 그대로다. `system` 글꼴이 자모를 무엇으로 그리는지(원소·기기 글꼴·그림 세트)는 따로 고른다 — 아래 '글꼴 모양·재료·디자인'의 재료(`face`). 두 값도 재해석 비교 대상이라 늦게 도착한 그림 자소 글꼴 CSS가 바탕 요소를 다시 그린다.
- `FontKku.loadFont(href, { root }?)`는 정적 stylesheet 로더다. 서버 동작은 없다.
  - `root`는 Document(기본: 현재 document, link는 `<head>`) 또는 ShadowRoot(link는 shadow root 안 — document stylesheet는 shadow tree를 스타일하지 않는다)다.
  - 같은 URL의 `<link rel="stylesheet">`가 `root`에 있고 규칙을 읽을 수 있는 sheet로 이미 로드돼 있으면 재사용하고 곧바로 `refreshAll(root)` 결과로 resolve한다. 아직 로드 중이면 그 load를 기다린다. 로드가 끝났는데 규칙을 읽을 수 없는 링크(실패했거나 — Chromium은 실패한 링크에도 빈 sheet를 준다 — 비어 있거나 cross-origin)는 믿지 않고 새 link로 다시 요청한다.
  - 꺼 둔 링크(`disabled`)와 대체 스타일시트(`rel="alternate stylesheet"`)는 같은 주소여도 재사용하지 않는다. 쪽에 쓰이지 않는 CSS라 새 link로 받는다.
  - 새로 받는 스타일시트의 성공 여부는 링크의 load/error 이벤트로 판단한다. 없는 주소에 200과 `index.html`을 주는 서버의 답은 Chromium이 load로 알리므로, 규칙이 없고 받은 기록의 종류가 `text/css`가 아니면 실패로 다룬다. 비워 둔 CSS는 성공이다. 요청 뒤 해석 결과가 바뀐 바탕 요소 목록을 돌려주며, load 직전에 자동으로 다시 해석된 요소도 포함한다.
  - 같은 URL·`root`에 같은 스타일시트 링크가 유지되면 대기 중이거나 호출자가 보관한 성공 Promise를 공유한다. `WeakRef` 지원 환경에서 완료된 Promise가 회수되면 당시 목록에서 아직 살아 있는 요소로 결과를 복원한다.
  - 해석할 수 없는 주소는 `TypeError`, 대기 중 링크 제거·교체는 `AbortError`로 거절한다. 링크의 루트·주소·스타일시트 관계를 확인하며 이전 요청의 실패가 새 요청을 지우지 않는다. 요청 실패 때는 직접 삽입한 링크만 지우며 다시 호출할 수 있다. 문서가 없는 환경(Node)에서도 거절된 Promise를 돌려준다.
- `--fy-contract`가 런타임이 지원하는 값(2)보다 크면 글꼴별로 한 번 console 경고만 하고 그리기는 계속한다.
- 기본 시각 설정은 CSS 글꼴(`font`)로 제공한다.
- `font`는 글꼴 이름이다. 노드 갈래(`sebeol|general`)는 글꼴 CSS가 선언하는 `--fy-expression-mode`가, 글꼴 모양(세벌식·직결식·네모꼴)과 재료는 아래 '글꼴 모양·재료·디자인'이 맡는다.
- 글꼴은 초성/중성/종성 위치, 크기, 각도, 줄/단어/공백/글자 간격을 정의한다.
- size는 글꼴 이름 선택이 아니라 바탕 요소 배율 입력값이다. 기본은 `font-size`와 `em` 기반 변수로 흡수한다.
- 기본 제공 글꼴(바탕 글꼴, 직결식, 꾸러미 글꼴, 그림 자소 글꼴)과 별칭 `default`/`classic`/`gothic2`, 기본 깊이(depth)의 기계 정본은 `spec/fonts.json`이다.
- `fontInfo(host)`의 필드: `font`·`id`·`contract`·`material`·`loaded`(위), 재료 `face`·`faceStatus`, 디자인 `design`·`designStatus`, 그림 세트 진단 `jamoSetStatus`, 글꼴 모양 `layout`(`{ profile, revision, model, requested? }` 또는 프로파일을 쓰지 않으면 `null`)·`layoutStatus`, 지금 그린 획에 듣는 굵기 변수 `weightVariables`(재료의 표는 `spec/materials.json`의 `weights`, 채워 그린 그림과 디자인이 굵기를 정한 글꼴 글자는 뺀다. 재료를 모르는 동안은 `null`), 짓는 방식 `composition`(선택이나 진단에 따라), 문자 매핑 진단 `glyphMapping`(요청했을 때만). 정본은 `font-kku.d.ts`의 `FontInfo`다.
- 정규화된 글꼴이 바뀌는 전환은 관리 DOM 전체를 다시 생성하고 정본 바탕 요소 속성과 CSS 적용을 갱신한다. 크기·간격 같은 표시 옵션만 바뀌는 경로와 구분한다.
- 메타데이터 키워드(`--fy-material`, `--fy-sprite-kinds`)는 깊이·expression mode 키워드처럼 대소문자를 구분하지 않는다(`Sprite` → `sprite`).

### 글꼴 모양·재료·디자인 (ADR-024·025·030)

한 바탕 요소의 모양은 서로 따로 고르는 셋으로 정해진다. 개념과 고르는 법은 [글꼴 모양·재료·디자인](./shape-material-design.md)이 정본이고, 여기는 런타임이 읽고 찍는 계약이다.

| 축 | 고르는 CSS(이기는 차례) | 바탕 요소 출력 | `fontInfo` |
|---|---|---|---|
| 글꼴 모양 — 세벌식 `sebul-cases-v1`·직결식 `sebul-fixed-v1`·네모꼴 | 페이지 디자인의 `layout` > 페이지 `--fy-layout` > 글꼴 디자인의 `layout` > 글꼴 `--fy-font-layout` > 기본(글꼴을 밝히지 않았으면 세벌식, 밝혔으면 네모꼴) | `data-fy-layout`(프로파일을 쓸 때만), `data-fy-layout-status` | `layout`, `layoutStatus` |
| 재료 — 원소 `element`·기기 글꼴 `device`·그림 세트 `svg` | 페이지 디자인의 재료 > 페이지 `--fy-face` > 글꼴 디자인의 재료 > 글꼴 `--fy-font-face` > `device`. 표준 잉크 상자(`--fy-ink-boxes` > `--fy-font-ink-boxes`)를 밝힌 글꼴만 받는다 | `data-fy-face`, `data-fy-face-status` | `face`, `faceStatus` |
| 디자인 — `registerDesign`으로 등록한 JSON | 페이지 `--fy-design` > 글꼴 `--fy-font-design`. `legacy`는 디자인만 끊는다 | `data-fy-design`, `data-fy-design-status` | `design`, `designStatus` |

- **모양 값.** 고정 글꼴 모양(세벌식·직결식)의 자리·크기·굵기·밀도는 코어 CSS의 모양 값 규칙(`@layer font-kku.shape`, `--fy-shape-*`)이 `data-fy-layout`과 짜임·역할·자모로 고른다. 런타임은 자모 노드에 값을 적지 않는다([ADR-030](../ADR/ADR-030-one-engine-glyph-shapes.md) — 2026-10-17까지는 노드마다 `data-fy-stamp`와 인라인 `--fy-stamp-*`를 적었다). 손 보정은 글꼴 CSS의 `@layer font-kku.tune`에 쓴다. 코어의 레이어 차례는 `font-kku.font, font-kku.jamo, font-kku.context` 다음 `font-kku.shape, font-kku.tune`이다.
- **재료.** 바탕 글꼴(sebul·gothic·malang)과 직결식은 `--fy-font-face: element`(원소 — 획을 CSS 상자로, 기기 한글 글꼴과 무관)를, 칠만 다른 꾸러미 글꼴 8종(neon·sticker·retro·saekdong·geumbak·glitch·riso·blueprint)은 `device`를 밝힌다. 표준 잉크 상자를 밝힌 글꼴이 `--fy-font-face`를 비우면 런타임은 `device`로 본다. `device`는 기기 글꼴 글자를 표준 잉크 상자(`spec/jamo-ink-boxes.json`)로 옮겨 그린다([ADR-023](../ADR/ADR-023-device-face-fit.md)). `svg`는 칸 계약 그림 세트(`jamo-set`, `frame: "box"`)로 그리고, 세트가 없으면 `element`로 그리며 `SVG_REQUIRES_BOX_SET`을 남긴다.
- **디자인.** 디자인을 받지 않는 바탕 요소(그림 자소 재료, 잉크 상자를 끈 글꼴)에 디자인을 고르면 지금 설정으로 그리고 `DESIGN_UNSUPPORTED_FONT`를 남긴다. 페이지가 `--fy-face`나 `jamo-set`을 직접 고르면 글꼴 수준 디자인은 끊긴다(`DESIGN_OVERRIDDEN_BY_PAGE`).
- **진단.** 모르는 이름은 아래 수준의 유효한 선택으로 그리고 진단만 남긴다(`LAYOUT_NOT_REGISTERED`·`FACE_TOKEN_INVALID`·`DESIGN_NOT_REGISTERED` 등) — 몰래 다른 방식으로 바꾸지 않는다. 고정 모양이 그린 결과에서도 지켜지는지는 `layoutStability(host)`로 본다.

### 짓는 방식 (ADR-034)

글자를 어떤 덩어리로 지을지 고르는 선택이다. 고르지 않아도 된다. 고르지 않거나 `auto`면 지금 출력 그대로다(DOM·그림·모양 값 같음 — [ADR-034](../ADR/ADR-034-composition-modes.md) §0). '화'를 예로 든다.

| 프리셋 | 모음 나누기 | 받침 나누기 | 조각 깊이 | 화 |
|---|---|---|---|---|
| `auto` | 모양대로 | 모양대로 | 없음 | 글꼴을 비우거나 `gothic`이면 ㅎ + ㅗ + ㅏ, `sebul`을 밝히면 호 + ㅏ |
| `syllable` | `syllable` | `whole` | 없음 | 호 + ㅏ |
| `whole` | `whole` | `whole` | 없음 | ㅎ + ㅘ |
| `jamo` | `split` | `split` | 없음 | ㅎ + ㅗ + ㅏ |
| `pieces` | `split` | `split` | `pieces` | (ㅗ + ㅇ) + ㅗ + ㅏ |
| `origins` | `split` | `split` | `origins` | (ㆍ + ㅡ + ㅇ) + (ㆍ + ㅡ) + (ㅣ + ㆍ) |

- 프리셋은 세 축의 묶음이다: 모음 나누기(`--fy-vowel-depth`와 같은 값), 받침 나누기(`--fy-coda-depth`와 같은 값), 조각 깊이(`none | pieces | origins`). 조각 깊이의 자모별 조립식은 `spec/jamo-recipes.json`의 `levels`가 정한다. `pieces`는 자모를 한 번 나눈다(ㅎ = ㅗ + ㅇ, 쌍자음·겹받침·겹모음은 조각 둘, ㅋ·ㄷ·ㅌ·ㅈ·ㅊ = 바탕 + 더한 획). `origins`는 원형까지 내려간다(ㅎ = ㆍ + ㅡ + ㅇ, ㄹ·ㅂ·ㅍ = 선, 모음 = 천지인 ㅣ·ㅡ·ㆍ, 가획은 바탕까지 되풀이). `pieces`는 맨 위 요청에만 걸고, `origins`는 조각 안에서도 건다. `scripts/build_jamo_recipes.js`가 표의 낱말·조립식 id·대상 자모를 검사하고 `RECIPE_LEVELS`로 런타임에 옮긴다.
- 고르는 곳과 이기는 차례(높은 것부터): 자모마다 고른 디자인 규칙(`rules`·조각 binding) > 페이지 CSS(낱 깊이 변수 > `--fy-composition` > 줄임 `--fy-jamo-depth`) > 디자인 `composition` > 글꼴 CSS(낱 깊이 변수 > `--fy-font-composition` > 줄임 `--fy-font-jamo-depth`) > 모양의 기본. 순수 함수 `FontKku.resolveComposition({ page, design, font, shape })`가 차례를 풀고 `{ vowel, coda, pieces, preset, source }`를 돌려준다. 프리셋을 골랐는데 깊이 변수가 일부를 바꾸면 `preset`은 `"custom"`이다. 깊이 변수만 쓰고 프리셋을 고르지 않으면 짓는 방식을 고른 것이 아니다(`preset: null`, 지금 동작).
- CSS: `--fy-composition`(페이지 전용, 레지스트리 `level: page`)과 `--fy-font-composition`(글꼴 레벨, 모양 레이어가 `initial`로 지우고 tune이 다시 선언) 둘이다. 값은 프리셋 이름 하나다. 대소문자를 구분하지 않는다. 모르는 낱말이면 고르지 않은 것으로 그리고 진단만 남긴다.
- 디자인: 최상위 `composition`에 프리셋 이름 하나나 `{ preset?, vowel?, coda?, pieces? }`를 쓴다(빠진 축은 프리셋 값). 어느 판의 디자인에도 더할 수 있다. 모르는 값은 `DESIGN_COMPOSITION_INVALID`(경로 `composition`·`composition.<축>`)로 등록을 막는다.
- `data-fy-composition`은 고른 프리셋 이름이나 `custom`이다. 진단이 있으면 `data-fy-composition-status`에 공백으로 나눈 코드를 찍는다. 프리셋이 없어도 나누기만으로 진단이 붙을 수 있다. `fontInfo(host).composition`은 프리셋 또는 해석 중인 진단(`compositionStatus`·`splitStatus`)이 있을 때 `{ preset, vowel, coda, pieces, status }`를 돌려준다. 예를 들어 머리 음절을 지원하지 않는 재료에서 `syllable`을 골라도 문장에 해당 음절이 없으면 `status`는 `null`일 수 있다.
- 진단(몰래 다른 방식으로 바꾸지 않는다 — ADR-032 §6.1):
  - `COMPOSITION_INVALID`: 모르는 낱말이다. 고르지 않은 것으로 그린다.
  - `COMPOSITION_UNSUPPORTED`: 조각 깊이를 이 재료로 지을 수 없다. 기기 글꼴은 낱자를 통째로 그리고, 자소판도 같다. 나누기 두 축은 따르고 조각은 자모 그대로 둔다. 조각 계획이 재료 없이 실패하면 그 자모의 trace에도 같은 코드를 남긴다. 조각으로 지으려면 글꼴 디자인이나 원소·그림 재료를 쓴다.
  - `COMPOSITION_SPLIT_UNSUPPORTED`: 고른 나누기를 자리에 맞추지 못한다. 나누기대로 그리기는 한다. 세 경우다 — 자소판·벡터 자소의 네모꼴에서 모음을 나눴을 때(앞 조각이 초성과 겹친다), 같은 재료에서 머리 음절로 나눴고 그런 글자(화·의·뷁)가 글에 있을 때(그 음절의 그림이 없어 기기 글꼴로 나온다), 표준 잉크 상자를 밝히지 않은 글꼴에서 글꼴의 기본 나누기가 아닌 나누기를 골랐을 때(나누기 맞춤이 돌지 않아 그 나누기의 자리가 글꼴이 밝히지 않은 한 코어 기본값이다). 뒤의 것은 맞춤을 끈 쪽(`--fy-split-fit: none`, 글꼴 `--fy-font-split-fit: none`)에는 남기지 않는다. 재료에 달린 진단(이 코드와 `COMPOSITION_UNSUPPORTED`, `LAYOUT_`·`FACE_`·`DESIGN_UNSUPPORTED_FONT`, `GLYPH_UNSUPPORTED_FONT`, `JAMO_SET_FRAME_MISMATCH`)은 모두 글꼴 CSS가 바탕 요소에 닿은 뒤에만 남긴다 — 닿기 전에는 재료를 모른다(능력표의 '글꼴 CSS 없음' 줄). 능력표는 [모양·재료·디자인](./shape-material-design.md)에 있다.
    - 머리 그림이 없는 경우의 진단은 실제로 만든 머리 노드가 있을 때 붙는다. 예를 들어 `화\u0301`이 [결합 부호까지 한 글자](./text-segmentation-model.md#글자-glyph)로 묶여 기호가 되면 이 진단은 없다. 옛한글 방점이 있는 경우의 `COMPOSITION_OLD_HANGUL`은 별도로 남는다.
  - `COMPOSITION_OLD_HANGUL`: 옛한글은 H6 전까지 짓는 방식을 걸지 않고 그대로 그린다(ADR-034 §7).
- 재료마다:
  - 그림 세트·글꼴 디자인은 조각 자모를 그 자리에 맞춰 그린다.
  - 원소 재료도 고른 조립식을 따른다(ADR-025 §5 '재료 없이도 따른다'). 조각 자모의 제 뼈대 획을 놓을 자리의 중심선 범위에 맞춰 긋는다. pieces의 ㅎ은 ㅗ의 꼭지·가로획과 ㅇ이다. `data-hoek-letter`가 조각 자모를 밝힌다. 제 뼈대가 없는 조각(ㆍ)과 모음 대상(겹모음·천지인)은 대상 획 그대로라 꼴이 같다.
  - 자모마다 디자인 규칙이 고른 place 조립식도 원소 재료에서 이렇게 긋는다. 프리셋을 고르지 않아도 그렇다. 이전에는 대상 획을 그대로 나눠 썼다.
- 조립 계획: `FontKku.planJamo(jamo, { pieces?, composition? })`가 조각 깊이로 계획을 낸다. 모르는 값이면 TypeError다. 조각 깊이로 고른 조립식은 trace 항목의 `composition`에 그 깊이를 적는다. `FontKku.compositionPresets`는 `{ presets, levels }`(얼린 사본)다. 작업실·검사기가 같은 표를 읽는다.
- **네모꼴 나누기 맞춤**(ADR-034 §5): 네모꼴 글꼴에서 그 글꼴 기본이 아닌 나누기(통짜 모음·머리 음절·통짜 받침)를 고르면, 글꼴이 그 자리를 밝히지 않은 자모를 같은 음절을 기본 나누기로 그렸을 때의 잉크 자리에 옮겨 그린다. 노드 구조와 선택자는 그대로이고 그리는 것만 옮긴다. 자리를 밝힌 노드는 CSS 자리 그대로다. 끄려면 페이지 `--fy-split-fit: none`(글꼴 `--fy-font-split-fit`)이다. 옮긴 상자는 `FontKku.splitFit(node)`로 읽는다(작업실이 처음 자리를 적을 때, ADR-035). 고정 글꼴 모양(세벌식·직결식)은 모양 값 표가 모든 나누기의 자리를 갖고 있어 맞춤이 필요 없다.

## 성능 전략

### 구현된 안전장치

- 혼합 재료는 `[data-fy-node-face]`, 자모와 낱자는 `:where([part])`로 먼저 후보를 한정한다. 원소·SVG가 같은 값을 쓰는 규칙은 한데 모았다. 페이지에서 같은 명시도의 규칙을 앞이나 뒤에 둔 경우도 원래 순서가 유지된다.
- 전체를 선택할 때 글자 칸은 `data-hangul`, 빈칸은 `data-space-kind`로 먼저 찾는다. 화면과 인쇄 모두 속성 조건을 `:where()`로 감싸 기존 명시도를 지킨다. Chromium은 이 첫 속성으로 다시 검사할 대상을 좁힌다. 같은 `part`를 가진 개별 획까지 찾을 필요가 없다.
- 꾸밈 CSS도 전체 선택에서 글자 칸을 먼저 찾는다. `if(style())`와 `revert-rule`을 함께 지원하는 환경에서는 그 칸의 `--kku-look-selected`를 안쪽 상자에서 읽는다. 문서 전체에 등록하지 않는다. 선택하지 않은 곳은 같은 레이어의 앞 규칙으로 돌아가고, 조건식을 지원하지 않는 브라우저에서는 선택 속성으로 찾던 규칙을 쓴다.
- 고정 모양의 머리 규칙은 앞 모음을 표시하는 `data-jamo-base`가 있는 노드에서만 찾는다. 같은 모양을 받는 자모를 묶은 규칙은 `data-jamo`가 있는 곳에 한정한다. 두 조건을 `:where()`에 넣어 선택자의 명시도를 유지한다. 직접 HTML을 만드는 경우에도 머리의 앞 모음을 표시한다.
- `fontInfo`가 굵기 변수를 고를 때는 재료 표부터 읽는다. 원소와 벡터의 굵기를 받지 않는 글은 그 획을 찾으려고 트리를 훑지 않는다. 혼합하거나 채워 그린 경우에는 실제 그린 요소를 확인하며, 돌려주는 변수 목록은 호출자가 고칠 수 있는 사본이다.
- 정본에서 만든 배치·도장·조립식 표는 안쪽 배열까지 읽기 전용이다. 엔진과 공개 조회 API가 한 사본을 읽는다. 글자 분해와 문장 모델에서 호출자가 고칠 수 있는 배열은 돌려줄 때마다 복사한다.
- [글자와 문장의 캐시](./text-segmentation-model.md#성능-전략)는 분해와 분절 결과를 담는다. 전체를 그릴 때에는 문서 밖에서 관리 root를 짓고 원문 노드와 함께 한 번에 교체한다.
- 새 관리 트리 한 벌 안에서는 같은 음절 모델의 글자 칸을 복제하고 문장 전체의 차례를 다시 적는다. 기본 선·원 재료는 같은 뼈대 획이라도 자리 상자·머리 조각·획 차례·역할이 모두 같을 때만 복제한다. 이전에 표시한 노드를 보존하는 선택 사항인 `reuseGlyphs`와는 별개다.
- 혼합 디자인도 자모별로 조립식과 재료를 고른 뒤 같은 조건의 선·원을 복제할 수 있다. 동적 생성기가 있는 바탕이나 다른 위치로 옮긴 획, 다른 이름의 그림을 고른 획은 빼고, 자모마다 고른 출처와 굵기를 따로 둔다. 한 자모 안에 글꼴 잎과 획이 함께 있으면 글꼴 잎을 제외하고 가장 앞선 획의 굵기 배율을 쓴다. 모든 부품을 같은 글꼴로 그릴 때만 글꼴 하나로 맞춘다.
- 등록한 디자인의 글꼴과 그림 재료는 등록본 안에 나누어 둔다. 문자 매핑이 없으면 자모마다 전체 재료를 찾는 일을 건너뛴다. 매핑이 하나라도 있으면 해당 자모에서 실제로 고른 재료를 본다. 그림 세트는 선언 순서에서 처음 나온 이름만 남긴다. 감시하는 자소판의 벡터 세트와 CSS에서 결정되는 글꼴의 굵기와 기울기는 사용할 때 다시 읽는다.
- 기본 획만 한 묶음으로 쓰는 자모는 뼈대와 문맥이 같으면 그 트리에서 조립 계획과 재료 출처를 공유한다. 디자인·씨앗·머리·낱자·조립 조각·사용 조사 등 개별 입력이 있으면 따로 푼다. 굵기는 각자 맞추며 `traceOf`에는 사본을 돌려준다. 한글 자모가 없는 일반 글자에서는 문자 후보의 CSS 변수를 읽지 않는다.
- 문서에 붙인 바탕에서 위 조건을 만족하는 원소 자모는 자리 상자까지 같으면 획을 한 번만 짓는다. 글을 고칠 때와 처음 그릴 때 모두 적용한다. 처음 그리는 한 글자(UTF-16 단위 하나)는 이 묶음에서 뺀다. 붙이기 전에 짐작한 굵기·변환·밀도 계수와 이 계수를 다시 셀 조건이 같을 때만 그 보정을 함께 복제한다. 같은 자모에서 보정 네 가지까지 기록하고 나머지는 따로 맞춘다. 같은 보정으로 세 번째 자모를 지을 때부터는 첫 사본을 틀로 삼는다. 이 사본의 획은 인라인 선언을 직접 바꾸지 않았다. 겹받침 두 낱자와 점 획은 새 원소를 가리키게 연결한다. 이전 입력의 사본을 보관하지 않는다. 붙인 뒤에는 자모마다 CSS를 읽고 짐작이 빗나간 자리만 다시 맞춘다.
- 자모마다 획의 기준 상자, 위치와 굵기, 낱자·점 묶음, 조립 출처를 한 기록에 둔다. 출처만 있는 자모와 맞춤 기록만 있는 자모를 구분한다. 원소 좌표는 별도로 원소 자신에 연결한다. 페이지에서 원소를 다른 자모나 바탕으로 옮겨도 원래 단위로 다시 맞출 수 있다.
- [그림 자소판의 칸](./image-sprite-fonts.md#그림을-먼저-놓고-다시-확인하는-순서)은 새 트리를 붙이기 전에 준비해 첫 스타일 계산에서 같은 판 전체를 다시 요청할 일을 줄인다. 어떤 행을 칠할지는 연결한 뒤의 CSS로 정한다.
- `runRenderJobs`는 바탕 요소마다 글꼴과 움직임 표시를 먼저 쓰고, 스타일과 선택을 모아 읽은 뒤 관리 트리를 넣는다. 여러 요소를 한 번에 넘겨야 이 순서를 함께 쓸 수 있다. `render()`를 여러 번 부르면 호출마다 따로 마친다.
- 스타일시트 `load`로 예약한 자동 확인은 같은 세대에서 이미 맞춘 바탕 요소의 구조를 다시 비교하되, 바뀌지 않은 요소의 맞춤은 건너뛴다. 코어 CSS를 기다리던 동안 해당 root 전체의 재해석이 끝났다면 그 작업도 반복하지 않는다. 페이지가 직접 부른 `refreshAll()`은 같은 세대에서도 맞춘다.

특정 견본 안에서만 굵기를 바꿀 때는 `refreshAll(견본)`으로 다시 맞출 범위를 줄일 수 있다. `collectHosts`가 등록부를 살피는 비용은 남는다. 조상의 CSS 변수나 `:has()` 선택자로 형제의 모양도 바뀔 수 있으면 영향받는 곳을 모두 포함하는 조상까지 범위를 넓힌다.

### 맞춤과 칠

기본 CSS에는 고정 배치를 쓰는 바탕 요소와 그림 자소판의 셀에만 맞는 규칙이 있다. 이 규칙들은 바탕의 배치 속성이나 셀의 자모 분류 속성이 있는지 먼저 확인한다. 속성값까지 맞아야 적용하며 추가 조건은 `:where()`로 감싸 명시도를 유지한다. 배치에서 자동으로 만드는 규칙과 손으로 쓰는 규칙에 같은 원리를 적용한다.

[런타임](../../font-kku.js)의 `FIT_STEPS`가 공통 순서를, `FIT_ROUTES`가 계기마다 실행할 단계를 정한다. 사용하는 재료와 측정 가능한 상자에 따라 실제로 도는 단계가 다르다.

| 계기 | 실제 순서와 이유 |
|---|---|
| 새 관리 트리가 붙음(`fresh`) | 붙인 뒤에야 아는 서체 값을 다시 재고 문자 후보를 그린다. 뒤의 나누기 맞춤에서 새 잎을 옮길 수 있다. |
| 그리기 묶음 마무리(`render`) | 머리·합친 노드·네모꼴 나누기 맞춤 → 원소 굵기 보정 → 벡터 자소 → 자소판 칸. 앞에서 지은 노드를 보존한 속성 갱신도 이 길을 탄다. |
| 스타일만 다시 해석해 트리를 유지함(`restyle`) | 서체 값을 확인하고 `render`와 같은 순서로 맞추고 칠한 뒤 문자 후보를 다시 읽는다. 나누기 맞춤을 끄면 이전 잎에 적용한 이동을 먼저 걷어야 한다. |
| 웹 글꼴이 도착함(`refit`) | 기기 글꼴 노드 측정 → 기기 글꼴·혼합의 네모꼴 나누기 맞춤 → 문자 후보 확인. 문자 후보 결과가 있는 문서는 요소별로, 나머지는 묶어서 처리한다. |
| 가려져 있던 상자가 생김(`resume`) | 머리·합친 노드·네모꼴 나누기 맞춤과 굵기 보정을 마치고 `restyle`을 알린다. |

머리 음절과 네모꼴 나누기의 맞춤은 바탕마다 본문 뒤에 숨긴 시험 음절을 붙여 자리를 잰다. 시험 음절의 순서와 CSS가 적용되는 부모를 유지해야 `:nth-child()`나 나누기 표시를 조건으로 하는 규칙이 같은 자모에 닿는다. 측정을 마치면 맨 뒤 음절부터 뺀다. 이때 남은 형제의 순번이 그대로여서 순번을 조건으로 하는 규칙 때문에 본문 안쪽까지 다시 계산할 일이 줄어든다. 외부의 `MutationObserver`에서는 이 임시 노드가 빠지는 순서가 보인다.

원소와 SVG 재료의 획 굵기는 새 트리를 붙이기 전에 미리 계산할 수 있다. 먼저 맞춰 둔 획은 붙인 뒤 같은 스타일을 두 번 계산할 일이 줄어든다.

- 처음 그릴 때 `prefitFromStamps`는 고정 모양의 도장과 바탕 요소의 굵기를 쓴다. 자모별 CSS 때문에 자주 빗나가면 `checkGuess`가 그 문서의 해당 글꼴에서 추정을 쉬고 주기적으로 다시 살핀다.
- 네모꼴 제목을 여러 바탕에 처음 함께 그리면 `firstTitlePositions`가 쓰기 전에 바탕마다 CSS의 em·px 굵기와 자리별 em 크기·가로세로 배율을 읽는다. 자모를 붙이기 전이라 자모에만 걸리는 보정은 보이지 않는다. 미리 넣을 값이 있는 바탕 하나를 먼저 검사하고 절반 넘게 빗나가면 고정 도장과 같은 주기로 건너뛴다. 숨김이나 복잡한 계산식처럼 예상하기 어려운 값은 쓰지 않는다. 이 표는 처음 그릴 묶음에서만 쓴다.
- 새 바탕에 네모꼴 원소 획을 놓을 때 `prefitTitle`은 같은 문서나 그림자 트리에서 마지막으로 그린 네모꼴 글꼴의 측정값을 찾는다. 각 자리와 자모 번호에 변환과 굵기를 한 벌만 둔다. 둘 이상의 값이 나오는 조합은 그 표에서 더 이상 추정하지 않는다. 표는 256개 조합까지만 채운다. 각 바탕이 표를 보유하고 문서나 그림자 트리에서는 약하게만 가리킨다. 글자, 음절 순서, 노드는 담지 않는다. `WeakRef`가 없거나 분리된 바탕, 다른 문서와 다른 재료에는 적용하지 않는다.
- 같은 글꼴과 구조로 다시 그릴 때 `prefitStrokes`는 직전 트리의 같은 글자에서 읽은 값을 쓴다. 자리가 바뀐 글자도 찾는다.
- 혼합 디자인을 편집할 때는 원소 획만 쓰는 자모(`data-fy-node-face="element"`)끼리만 측정값을 주고받는다. 기기 글꼴·SVG·그림이나 여러 재료를 한 자모 안에서 섞은 경우는 붙인 뒤에 맞춘다. 혼합 디자인의 첫 표시에서는 굵기를 추정하지 않는다.
- 고정 모양은 한 글자만 바뀌어도 도장과 직전 바탕의 크기·굵기로 새 글자를 미리 맞춘다. 혼합 디자인에서 새 글자가 하나이면 붙인 뒤에 맞춘다. 직전 측정에서 도장과 다른 자모가 절반을 넘으면 해당 바탕에서만 이 계산을 쉰다. 다시 측정할 때마다 조건을 갱신한다.
- 편집 중인 고정 모양은 브라우저가 돌려준 자모 크기의 소수 자릿수에 맞춰 굵기를 추정한다. 도장의 크기로 나눈 값과 조금 달랐던 굵기는 바탕마다 자모 배율 32개까지 기억한다. 바탕의 크기나 굵기가 달라지면 이전 표를 놓는다. 같은 배율에서 두 굵기가 관측되면 그 칸 대신 도장으로 추정한다. 이 표에는 수치와 빈칸만 담는다.
- 네모꼴은 다른 문장을 썼다가 돌아올 때를 위해, 같은 바탕에서 최근에 측정한 한글 음절의 자모별 변환과 굵기를 기억한다. 음절 번호로 최대 128개, 한 음절에 여섯 값까지 남긴다. 노드와 원문은 보관하지 않는다. 글자 칸을 비우거나 다른 글꼴·구조로 바꾸면 이 기록을 쓰지 않는다. 혼합 디자인에서는 자모별 재료가 달라질 수 있어 이 표를 두지 않는다.
- 처음 보는 음절은 `prefitFromPositions`가 직전 트리의 같은 자리(`data-fy-pos`)에서 측정값을 찾는다. 한 글자를 바꾸면 그 차례를 먼저 보고, 여러 글자가 새로 들어오면 그 수만큼만 고르게 뽑는다. 같은 자모의 값을 우선하고, 없으면 서로 다른 값을 하나씩 짝지어 지우고 남은 값을 쓴다. 남은 값이 없으면 붙인 뒤에 맞춘다. 이 자리별 표는 한 바탕을 그릴 때만 쓴다.

어느 경우든 붙인 뒤에 모든 대상의 변환·굵기·밀도 조건을 확인한다. 편집으로 새로 들어온 글자와 다른 제목의 측정값을 빌린 글자는 브라우저가 돌려준 굵기의 끝자리만 달라도 그 값으로 다시 맞춘다. 맞춤 도중 자리가 바뀌면 미리 쓴 값을 걷고 다시 맞춘다. 맞춤이 미뤄진 노드도 묶음 끝에 되돌린다. 바탕 요소나 자손의 굵기·글자 크기 전환 도중에 맞췄다면 `watchStrokeMove`가 전환이 끝날 때 한 번 더 맞춘다. 조상에서 시작한 전환은 이 감시가 받지 못한다.

WebKit에서는 획을 맞춘 뒤에도 이전 배율의 스크롤 영역이 남을 수 있다. 이전에 측정한 두 축 중 하나가 짧아졌거나, 납작한 자모를 보정하면서 변환 전 획 굵기가 0.5em을 넘었다가 배율이 바뀌면 다음 프레임에 해당 줄만 다시 잰다. 새 노드는 붙이기 전의 획 보정만 확인한다. 움직임이 끝난 뒤의 처리와 같은 문서에서 한데 모아, 줄마다 쓸 수 있는 상자 하나만 잠깐 변형한 뒤 칠하기 전에 인라인 값과 우선순위를 되돌린다. 페이지에 변형이나 그 전환이 걸려 있으면 그 상자를 건너뛴다. 줄·낱말·글자 상자 모두에 걸려 있으면 스크롤 영역이 남을 수 있다.

여러 자모가 같은 뼈대를 쓰면 마디의 기본 좌표도 함께 읽는다. 한 나무의 같은 잉크 상자에서는 기준 굵기로 놓을 가로·세로 좌표를 한 번만 구한다. 미리 맞춘 획을 되돌릴 때는 그 상자와 기준 굵기에서 원래 좌표를 복원한다. 같은 원소 획을 복제할 때 원본과 사본의 자식 요소를 나란히 따라가며 각 마디의 좌표를 연결한다. 점과 나머지 획, 병서·겹받침의 양쪽 낱자처럼 따로 맞출 마디만 묶어서 모은다. 그림 세트에서 낱자 범위를 바꿀 때는 별도 사본을 만든다. 브라우저가 돌려준 변환 문자열은 굵기를 맞추는 한 묶음에서 한 번씩만 푼다. 변환이 같아도 자모마다 굵기와 글자 크기를 읽고 밀도 조건까지 대조한다. 다음 묶음에서는 새로 읽는다.

한 나무를 미리 놓거나 붙인 뒤 한 묶음을 맞추는 동안, 원소가 같은 자모의 배치와 굵기 보정을 함께 계산한다. 조각을 옮기지 않았다면 첫 원소로 후보를 찾고 원소가 같은 객체인지 확인한다. 조각을 옮기면 새 단위가 생긴다. 이때는 옮기기 전 뼈대의 마디로 후보를 찾고, 실제로 옮긴 범위와 마디를 가른 위치, 원소의 종류·순서·좌표·끝 늘이기를 대조한다. 두 경우 모두 변환의 네 성분과 굵기, 도장의 밀도와 굵기 변경 여부, 상자와 뼈대, 칠 그림, 낱자와 꼭지 묶음도 같아야 한다. 수치에 허용차를 두지 않는다. 처음 본 96종에 각각 네 조건까지만 보관한다. 그 밖의 조합은 그때마다 계산한다. 이 표는 다음 맞춤까지 남지 않는다.

각 원소에 위치를 쓴 뒤에는 실제 종류와 각도, 적용할 굵기를 다시 읽어 같은 보정값을 쓸 수 있는지 확인한다. 페이지가 원소를 옮기거나 값과 우선순위를 직접 고친 경우에도 노드별 쓰기와 복원 순서를 지킨다.

네모꼴 나누기 맞춤은 한 차례에 같은 자리·역할로 읽을 변수 이름만 함께 쓴다. 위치를 정하는 속성마다 자리, 부모 자리, 역할 순으로 해당 노드의 CSS 값을 다시 읽는다. 조각 위치를 옮길 때 선·고리·그림 상자의 가로와 세로 배율을 각각 한 번 구한다. 폭이 한 줄로 좁아진 축은 새 영역 가운데에 놓는다.

마주 보는 획의 틈을 구할 때는 마디마다 양 끝과 길이를 먼저 구한 뒤 각 쌍을 한 번씩 비교한다. 한 번의 낱자 맞춤이나 밀도 계산에서 썼던 좌표와 길이의 표를 다음 시도에 덮어쓴다. 직선 수가 줄거나 점과 고리가 섞여도 이번에 채운 자리까지만 읽는다. 병서와 겹받침은 낱자 사이를 얼마나 벌릴지 한 번만 구한다. 같은 낱자 쌍의 틈을 찾는 이분 탐색은 마디 사본 한 벌을 쓴다. 시도할 때마다 원본 좌표에서 다시 옮겨 앞서 좁힌 폭이 누적되지 않는다. 요청한 굵기에서 구한 이 값을 밀도 계산과 원소 배치에 함께 쓴다. 그림 한 장에 든 두 낱자는 따로 움직이지 않는다.

조각의 범위를 화면에 옮기거나 다시 노드 안으로 가져올 때는 네 꼭짓점을 순서대로 변환하며 각 축의 최솟값과 최댓값을 구한다. 회전이나 반전 때문에 양 끝의 순서가 바뀔 수 있다. 역변환을 구할 수 없으면 해당 좌표 변환을 건너뛴다.

처음 넣기 전에 맞추는 획은 바로 쓴다. 다시 맞출 때는 계산한 획의 자리와 굵기 보정값을 현재 인라인 선언과 비교한다. 값이 같고 우선순위가 보통이면 그대로 둔다. 페이지가 지우거나 다른 값을 적거나 `!important`를 붙였으면 이전처럼 `setProperty`를 호출한다. 비교할 때는 해당 원소의 `style`만 읽는다.

획에 쓰는 [내부 값](./public-surface.md#내부)이 노드를 붙이기 전에도 보일 수 있다. `[style*="--fy-el-k:"]`나 `--fy-el-density`를 조건으로 자모의 배율·굵기를 다시 정하면 맞춤 결과가 다음 맞춤의 입력이 되어 그리는 순서에 따라 달라진다. 페이지에서는 글자의 순서나 `data-source`, 자모의 역할처럼 보정 전에 정해지는 값을 조건으로 쓴다.

### 문자 후보의 진단과 페이지의 관찰자

글자 후보를 결정하는 순서는 CSS가 이용할 수 있다. 앞 자모에 `data-fy-glyph-status`가 붙으면 뒤 자모의 선택자가 달라질 수 있으므로 한 자모의 결과를 반영한 뒤 다음 자모를 읽는다. [조각의 굵기를 한꺼번에 읽는 과정](#기기-글꼴을-다시-재는-조건)과 다르다.

- 같은 낱자나 진단을 반복해서 쓰면 값이 그대로여도 `MutationObserver`가 알림을 받는다. 관찰자가 매번 `refreshAll`을 부르면 작업이 끝나지 않는다. 0.1.9는 판단이 끝났을 때 낱자와 진단이 바뀐 경우만 쓴다.
- 잉크를 잴 때 생긴 진단은 그 직전의 글꼴 조건을 기억한다. 진단 표시 뒤에 페이지가 글꼴이나 자간, 그리는 데 쓴 변수를 바꿨다면 표시를 걷고 잰다. 잘못된 글자 대신 올바른 글자를 골랐을 때도 이전 경고에 걸린 글꼴로 재지 않는다.
- **페이지가 관찰할 범위**는 직접 쓴 글과 설정으로 좁힌다. 예를 들어 `data-fy-glyph-status`가 있는 동안만 후보를 끄는 CSS를 두면, 다시 맞출 때마다 오류와 해제가 번갈아 일어날 수 있다. 진단이 다시 측정할 값까지 바꾸는 경우에도 속성 알림은 남는다. 페이지가 쓴 설정이 달라졌을 때만 갱신한다.

### 숨겼던 바탕 요소를 다시 맞추기

첫 글자의 상자를 잴 수 없는 바탕 요소는 `ResizeObserver`로 그 글자를 지켜본다. `deferHost`는 맞춤 단계별로 처음 보류할 때 `sweepDeferred`를 한 번 실행한다. 새 묶음이나 실패 뒤 나눠 재시도한 묶음도 첫 보류 때 정리한다. 따라서 숨긴 N개를 다시 맞출 때 그 단계에서 N개의 보류 목록을 한 번 훑는다.

- 다시 그리면 지난 글자의 관찰을 즉시 끝낸다. 상자가 생기면 같은 바탕 요소를 한 번만 모아 알림 순서대로 맞추고 `restyle`을 보낸다.
- 0.1.9에서 CSS가 도착하거나 페이지가 `refreshAll`을 불러 크기 알림에 앞서 머리와 획을 맞춘 경우, 이미 크기가 있는 글자는 이 회차에서 관찰을 끝내고 `restyle`을 보낸다. 이때 알림이 `refreshAll`에서 돌아오기 전에 올 수 있다. 자리와 굵기만 맞춘 요소를 반환 목록에 넣지 않는다. 여전히 숨긴 글과 크기가 0인 상자는 계속 기다린다.
- 연결이 끊긴 꾸밈 바탕 요소는 정리할 때 글자별 관찰자로 옮긴다. 다시 붙을 때의 맞춤은 남기고 문서가 버린 글자를 붙들지 않게 한다. 전용 태그는 다시 연결할 때 확인한다.
- 전용 태그의 관찰을 정리할 때는 바탕 요소에 남은 보류 기록도 지운다. 그 뒤 다시 연결하면 자체 확인으로 맞춘다. 이미 끝낸 관찰 때문에 `restyle`을 한 번 더 보내지 않는다.
- 숨긴 꾸밈 바탕 요소를 다른 문서로 옮긴 뒤 새 위치에서 `refreshAll`을 부르면 새 문서의 관찰자로 바뀐다. 함께 쓰는 관찰자와 떨어진 글자의 전용 관찰자 모두 `ownerDocument`로 소속을 구별한다.

### 글자 재사용 실험

`FontKkuConfig.reuseGlyphs`는 0.1.8의 실험 설정이다. [타입 선언](../../font-kku.d.ts)의 `Config`에서 선택적인 불리언이며 `WeakMap`을 쓸 수 있고 명시한 값이 `true`일 때만 켜진다. 같은 원문으로 부르는 `render`·`refresh`는 실험을 켜도 새 트리를 짓는다.

- `canReuseGlyphs`는 원문이 바뀌고, 연결된 바탕 요소의 앞뒤 스타일이 모두 해석됐으며, 글꼴·명시 여부·바탕 요소 방식·자모 세트·획 깊이와 구조가 같은지 등을 살핀다. 고정 배치의 원소 획이 대상이다. 글꼴을 생략한 기본 세벌식과 직결식이 여기에 들 수 있다. 디자인·자모별 씨앗·움직임·사용처 추적·동적 생성기·글자별 재료 선택이 있거나 해석한 씨앗이 바뀌면 새로 짓는다.
- 첫 글자의 `getClientRects()`가 비면 건너뛴다. `display: none` 안에서는 상자가 없지만 `visibility: hidden`이거나 화면 밖에 있어도 상자가 있으면 재사용할 수 있다.
- `selectionSnapshot`이 문서에서 한 범위의 양 끝을 읽으면 둘 중 하나라도 바탕 요소 안에 있을 때 커서만 있어도 새로 짓는다. 여러 범위를 확인했을 때도 재사용을 건너뛴다.
- 원문 노드가 온전해야 한다. `drawnLines`와 `intactGlyph`가 줄·낱말·공백·글자 칸, 낱글자 내용, 한글 자모의 수와 순서·역할·표시 글자를 대조한다. 모든 획과 스타일을 대조하는 검사는 아니다.
- 0.1.9의 `noteTreeEdits`는 기존 관찰자가 관리 트리 안에서 본 자식 교체와 텍스트 수정을 기억한다. 페이지가 자모 안쪽의 획 하나만 뺐거나 빈칸 안에 글을 끼웠을 때도 다음 그리기에서 트리를 다시 짓는다. 관찰자 호출 전에 그리거나 시험용 음절을 넣을 때는 `takeHostChanges`가 아직 전달되지 않은 변경도 읽는다. 바탕 요소에 직접 덧붙인 글과 스타일 변경만으로는 이 표시를 남기지 않는다.

원문 두 개를 같은 나누기로 푼 뒤 줄과 낱말, 그 안의 위치, 공백을 뺀 문장 전체 순번까지 같은 자리에 같은 종류의 같은 글자가 있는지 본다. 하나도 없으면 바로 새로 짓는다. 있으면 앞의 트리를 확인한 뒤 `patchGlyphs`가 같은 조건을 만족하는 노드만 남긴다. 지울 노드는 미리 정해 둔다. 바꿀 글자를 모두 지은 뒤에야 실제 교체를 시작하므로 기존 줄과 낱말의 자식 목록을 복사할 필요가 없다.

한 번에 여러 칸을 고칠 때는 문서 밖에 둔 새 칸끼리 같은 한글의 틀을 복제한다. 지난 굵기를 알면 도장으로 먼저 놓고, 같은 보정을 받는 자모끼리 맞춘 획도 함께 쓴다. 남길 칸은 틀로 쓰지 않는다. 붙인 뒤에는 새 칸의 실제 값을 확인한다. 남긴 노드도 전부 다시 읽는다. 변환과 굵기의 끝자리, 밀도 조건을 수치와 원래 값으로 대조한다. 합친 노드는 두 축의 굵기를 모두 확인한다. 페이지가 그 노드에 붙인 스타일과 리스너가 함께 남을 수 있다. 자모가 빠진 글자 칸을 발견하면 전체를 다시 짓는다. 관리 노드 안을 수정했다면 같은 원문으로 `refresh`를 호출해 다시 짓는다.

### DOM 재사용 측정의 의미

2026-10-11 측정은 첫 렌더를 마친 `한글` 100회 반복(200음절)에 대해 `size` 속성을 20회 바꾸는 동안 `document.createElement`가 몇 번 호출되는지 센 것이다. 이전 구현은 매번 관리 트리를 새로 만들어 총 **20,080회**, 개선 후 같은 조건에서는 **0회**였다. 이 문자열의 기존 트리는 한 번에 1,004개 요소를 만들었으므로 `1,004 × 20 = 20,080`이다. 개선 후에는 처음 만든 요소의 크기 설정만 바뀌었다. 첫 렌더에 필요한 노드 생성은 측정에서 제외돼 있다.

여기서 0은 **그 20회 속성 갱신 동안 새 HTML 요소를 만들지 않았음**을 뜻한다. 화면을 그리는 일이 없어졌거나 메모리·CPU 비용이 0이라는 뜻은 아니다. 옵션 해석, 바탕 요소 속성·스타일 쓰기, 이벤트 전달, 브라우저의 스타일 계산·배치·칠하기는 남는다. 원문·글꼴·구조를 바꾸거나 `refresh()`를 명시적으로 호출하면 노드는 다시 만들어진다. SVG 생성이나 모든 자바스크립트 객체 할당량을 센 측정도 아니다.

같은 단일 실행의 시간은 58.2ms에서 12.2ms로 줄었지만, **CSS를 싣지 않은 빈 Chromium 페이지의 특정 조건**에서 얻은 참고값이다. 실제 글꼴·움직임·긴 문장·기기별 프레임 속도가 같은 비율로 개선된다는 보장은 없다. 이 측정이 직접 확인한 성과는 불필요한 노드 생성 제거와 기존 root 보존이다. 실행 조건과 검증 증거는 설계 검토 기록에 둔다.

### 개선 후보

- 긴 문서에 대한 지연 업그레이드
- 필요 시 `IntersectionObserver` 기반 화면 영역(viewport) 지연 그리기

## 접근성과 안전

- 스크립트 문자열 주입 방식 금지
- 사용자 입력을 HTML로 재해석하지 않는다
- 스크린리더용 원문 텍스트를 유지한다
- 자소 장식 출력이 실패해도 원문 텍스트로 대체할 수 있어야 한다

## 배포 방향

- 배포물(저장소 루트에 그대로 호스팅하고 npm 패키지에도 싣는다 — 목록 정본은 `package.json`의 `files`·`exports`):
  - 코어: `font-kku.js`·`font-kku.mjs`, `font-kku.css`, 타입 `font-kku.d.ts`·`.d.mts`, CSS 불러오기의 선언 `font-kku.css.d.ts`(값의 형식은 `any`. 번들러마다 글·시트·클래스 표로 다르다)
  - 확장: `font-kku-looks.css`(꾸밈·변주), `font-kku-motion.css`(자모 움직임), `font-kku-fx.js`(상호작용), `font-kku-ime.js`(입력기), `font-kku-device.js`(기기 글꼴 맞춤), `font-kku-export.js`(글꼴 파일 내보내기) — 각 `.mjs`·타입 포함
  - 글꼴: `profiles/<글꼴>.css`, 그림 자소판 `profiles/*.svg`, 그림 세트 모듈 `profiles/*.jamo.js`, 별칭 파일(`default`·`classic`·`gothic2`)
  - 저작 도구(선택): `authoring/`, `studio/`([글꼴 작업실](./font-studio.md))
  - 기계가 읽는 명세 일부(`spec/`), 평문 명령 `bin/font-kku-text.js`
- 루트 `package.json`(`@tty.link/font-kku`, 버전 규칙은 ADR-022, `bin/font-kku-text.js`, 조건부
  package export, TypeScript 선언, CSS/글꼴(profiles)/spec subpath 등록)과
  `LICENSE`(MIT)가 있다. CommonJS `require()`와 빌드 없는 ESM 진입점
  `font-kku.mjs`(default + named export)를 실제 tarball 사용처에서 검증한다. 저장소 파일을 직접 로드하는 빌드 없는 배포도 계속
  유지한다. npm에는 `@tty.link/font-kku`로 게시한다(ADR-022).
- 기계가 읽는 계약 가운데 패키지에 싣는 것은 `package.json` `files`의 `spec/` 항목이고, subpath로 여는 것은 `exports`의 `./spec/*` 항목이다. 내부 자산
  복제용 `spec/asset-mappings.json`은 배포 계약이 아니다.
- 배포 CSS는 원격 글꼴을 참조하지 않는다. 기기 글꼴 재료는 플랫폼 한글 글꼴
  목록(font stack)을 쓰고 그림 자소 글꼴의 SVG 자소판(직접 그린 그림, ADR-011)은 패키지에 포함한다. 역사적 J해바라기
  비교 스크립트와 라이선스 경계는 `THIRD_PARTY_NOTICES.md`를 따른다.
- 기기 글꼴 재료의 배치는 자모마다 정해진 표준 잉크 상자(`spec/jamo-ink-boxes.json`)를 전제로 한다. 자모는 그
  상자에 재료(ADR-024)로 그린다 — `element`(sebul·gothic·malang 기본): 원소(획)를 CSS 상자로, 기기 글꼴과 무관하게
  같은 모양. `device`(칠만 다른 꾸러미 기본, 페이지 `--fy-face: device`): 자모마다 캔버스 화소로 그 기기 글꼴의 잉크
  상자를 재서 표준 상자로 옮기고 글자를 `::before`로 그린다(ADR-023). `svg`: 칸 계약 그림 세트(`jamo-set`)와 렌더링 깊이.
- 프레임워크 전용 어댑터는 패키지에 없다. 프레임워크가 원문을 관리할 때에는 전용 태그의 `text` 속성으로 넘긴다.

## 브라우저 런타임 범위 밖

- 브라우저 런타임 자체의 서버 DOM 그리기·hydration API. 서버 정적 HTML은 다른 언어 구현의 `render_html`이 공식 경로다.
- Canvas/WebGL 그리기 엔진
- 브라우저 저작 도구인 글꼴 작업실(`studio/index.html`)은 별도 진입점(`@tty.link/font-kku/studio`의 `mount()`)을 제공한다. 코어가 작업실을 불러오지 않는다. 작업실이 선택한 미리보기에서만 쓰는 사용처 기록 등은 [내부 층](./public-surface.md)이다.
- 별도 변주 규칙 엔진/DSL

## 확장 모듈

한 줄 설치의 `data-addons`는 `looks`·`motion`·`fx`를 받는다. 입력기와 기기 글꼴 맞춤, 파일 내보내기는 필요한 페이지가 따로 불러온다.

- **입력기** `font-kku-ime.js`(npm `@tty.link/font-kku/ime`, 전역 `FontKkuIme`, [ADR-012](../ADR/ADR-012-hangul-ime-and-fontless-devices.md)): 영문 자판 키를 두벌식 표준·세벌식 390·세벌식 최종 배열대로 받아 유니코드 한글을 조합한다. `attach(field, options?)`로 `<input>`·`<textarea>`에 붙이고(선택이 없는 칸은 `TypeError`), `convert(keys, layout?)`로 키 문자열을 한 번에 바꾼다. 조합기 `createComposer`, 화면 자판 행 `keyMap`, `keyFromEvent`·`lookup`·`normalizeLayout`·`layouts`·`defaultLayout`도 공개한다. [입력기 타입](../../font-kku-ime.d.ts)과 [조합 과정과 자판 표시 예제](../../skill/no-hangul-device.md#입력과-타자-효과가-달라지는-순간)를 참고한다.
- **상호작용** `font-kku-fx.js`(`data-kku-fx`): [움직임과 런타임 변주](./animation-and-variation.md).
- **꾸밈·자모 움직임** `font-kku-looks.css`·`font-kku-motion.css`: [조합 체계](./composition-axes.md), [움직임과 런타임 변주](./animation-and-variation.md).
- **기기 글꼴 맞춤** `font-kku-device.js`(npm `@tty.link/font-kku/device`)는 단일 서체용 실험 모듈이다. [ADR-039](../ADR/ADR-039-device-font-fit.md)의 공통 자동 맞춤과 적용 범위를 구분한다.
- **동적 생성기** `font-kku-dynamic.js`는 개발 소스에서 시험한다. [혼합 디자인](./shape-material-design.md#디자인)의 `generator`에 연결하며 npm 진입점은 없다.
- **글꼴 파일 내보내기** `font-kku-export.js`: 조립 결과를 TTF·WOFF로([ADR-015](../ADR/ADR-015-font-file-export.md)).

### 입력기에서 조합하고 지울 때

두벌식과 두 세벌식 자판은 공백부터 `~`까지의 문자 코드 순서로 표를 둔다. 표에 없는 키는 조합을 끝내고 그대로 확정한다. `createComposer`는 현재 음절을 만든 키 순서를 기억해 `backspace` 때 마지막 키를 빼고 다시 조합한다. 한 키를 처리할 때는 확정한 글과 조합 중인 글을 함께 돌려준다. `convert`도 같은 조합기를 쓰되, 문자열 전체를 처리하는 동안은 확정한 글만 모으고 끝에서 남은 음절을 붙인다.

선택 구간 없이 확정한 글을 지울 때는 입력 칸의 원문과 UTF-16 위치를 그대로 쓴다. 지울 칸과 그 양옆에 있는 칸이 모두 인쇄할 수 있는 ASCII, 완성형 한글 음절, 호환 자모 `ㄱ`부터 `ㅣ`까지 중 하나라면 한 칸을 지운다. 양옆에서 원문의 시작과 끝은 경계로 센다. 다른 조합에서는 `Intl.Segmenter`의 `containing`으로 원문의 글자 경계를 찾는다. 첫가끝 자모가 음절에 붙거나 숫자에 결합 부호가 붙을 수 있기 때문이다. 이 기능을 쓸 수 없으면 예전처럼 코드 포인트 하나를 지운다. `convert`가 확정한 글을 연속으로 지우는 동안은 같은 원문의 분절 결과를 쓰고, 뒤에 글이 붙으면 다시 찾는다.

### 글꼴 파일을 만드는 동안

한 묶음의 마디 위치를 모두 읽은 뒤 같은 모서리의 표식을 복제한다. 표식 원본은 최대 256개이며 문서에 붙이기 전에 표를 비운다. 붙인 표식은 페이지 CSS의 영향을 받을 수 있어 좌표를 읽기 직전에 측정 상자를 다시 확인한다. 자소판과 벡터의 칸은 조립하기 전에 위치를 정한다.

일반 페이지에서는 칸 크기와 바깥 사각형이 같아도 회전이나 반사, 조상의 변환, 표식을 가리키는 선택자에 따라 세 점이 달라진다. 그래서 보이는 칸의 위치도 낱낱이 잰다. 자소판과 벡터는 첫 치수 읽기를 미룰 수 있다. `checkVisibility()`로 임시 상자를 확인할 수 있을 때만 표식을 먼저 붙이고, 좌표를 읽기 직전에 상자와 각 표식이 남아 있는지 본다. 이 확인을 지원하지 않거나 상자가 보이지 않으면 기존 치수 검사부터 한다.

저장소의 로컬 명령은 다음 조건에서만 한 파일 안의 세 점을 다시 쓴다.

- 기본 Playwright Chromium의 빈 문서에서 글꼴 이름을 생략하거나 세벌식·픽셀·크레용·분필·자수·도장 중 하나를 고른다. 추가 입력, 디자인, 작업실 묶음과 자모 세트가 없고 파일 전체를 240자씩, 칸 크기 64·128·256px로 만든다.
- [위치 표식 전수 대조](../../TESTING.md#분리해서-비교하는-실험)를 마친 코어 JS·CSS와 세벌식 CSS 또는 해당 자소판 CSS·SVG의 바이트를 확인해 그 사본을 읽힌다. 다르면 마디와 칸을 하나씩 잰다.
- 굵기를 맞춘 뒤의 화면 위치와 크기가 같고 선·고리의 종류, 상자와 각도까지 같아야 한다. 자소판은 자모 종류와 변환, 잘라내는 양, 칸과 확대 값도 본다. 처음 잰 세 점만 보관한다. 한 파일에서 4,096가지가 차면 새로운 위치는 개별 측정한다. 글꼴 이름을 생략한 경우에만 원소 글자를 조립하기 전에 같은 원점으로 옮긴다. 명시 세벌식은 이 순서를 바꾸면 일부 사선 위치가 달라진다.

전체 글꼴의 호환 자모와 받침 없는 음절은 그대로 잰다. 받침이 있으면 초성·중성 쪽과 중성·종성에 따라 놓이는 받침 쪽을 나눠 처음 나오는 조합의 마디와 칸을 잰다. 같은 묶음 안에서 뒤에 나오는 음절도 두 목록을 이어서 만든다. 세벌식을 명시하면 원래 줄의 첫 칸에서는 사선 보정 좌표가 다를 수 있다. 건너뛴 칸의 공간을 남기고 줄이 바뀔 때 앞부분을 새로 잰다. 자소판 다섯 종은 받침에 따라 앞 칸이 달라지고 초성에 따라 마지막 칸도 달라진다. 검산한 문맥끼리만 한 조합으로 친다.

원소 획은 반복되는 받침을 처음 잰 세 묶음이 지나면 처음으로 회수를 요청한다. 조립의 3분의 2와 끝에서 한 번씩 더 요청한다. 자소판에서는 256px일 때 세 구간, 배경에 그림을 남기는 64·128px일 때 일곱 구간의 끝에서 요청한다. 다음 진행 신호보다 파일 반환이나 오류가 먼저 도착하면 그 결과를 받는다. 회수가 끝난 시각이나 최고 메모리는 보장하지 않는다.

코어 CSS는 측정 상자(`data-fy-export-layout`) 바로 아래의 글에서 모서리 표식을 넣을 때마다 선택 강조 규칙의 자손 조건을 다시 확인하지 않는다. 보이는 글자와 정적 HTML은 계속 원문을 고를 수 있는지 확인한다.

자소판 주소가 긴 데이터 URL이면 그 주소를 그대로 키로 삼고, 그 안에서 크기와 묶음을 구분한다. 윤곽은 이웃한 두 줄에서 문턱값을 기준으로 안팎이 달라지는 칸을 32개씩 찾는다. 위와 왼쪽에서 이어지는 교점을 받아 왼쪽부터 처리한다. 대각선 방향의 두 모서리만 찬 칸은 네 알파값의 평균으로 연결 방향을 정한다. 내보낼 문자를 고를 때는 NFC 원문에서 처음 만난 코드 포인트만 순서대로 넣는다. 글꼴 파일의 표와 글리프는 길이와 정렬을 반영한 바이트 배열에 바로 담는다. TTF 전체의 체크섬은 표마다 구한 값을 합쳐 만든다. WOFF 압축에는 따로 떼어 둔 표를 넘긴다. 원본과 같은 메모리를 보는 배열은 복사해 둔다. 끝났거나 취소했거나 예외가 나도 큰 캔버스의 크기를 비운다.

저장소의 `scripts/export_font_file.py`는 자체 페이지에서 읽는 SVG의 바이트를 대조한다. [행 경계마다 확인한 원본](../../TESTING.md#분리해서-비교하는-실험)과 칸 크기에서만, 배율을 유지하고 마지막으로 읽을 행의 한 화소 아래까지 그린다. 기본 Chromium에서는 캔버스 높이도 줄인다. 높이가 16,384px 이상이면 그보다 작아지지 않게 한다. 이 경계를 지날 때 같은 그림의 가장자리 알파가 달랐다. 일반 페이지, 작업실 묶음, 직접 지정한 자소판과 바이트가 다른 원본은 전체를 그린다.

그 밖의 경우에도 같은 명령이 SVG 자소판이 있는 글꼴로 긴 파일을 만들면 작업이 끝나지 않은 동안 전용 페이지에 메모리 회수를 요청한다. 한 번 시작한 내보내기의 결과나 예외를 기다리며, 회수 시점은 브라우저가 정한다. 웹 페이지에서 쓰는 API와 글자 묶음의 크기는 그대로다.

로컬 명령은 픽셀·크레용·분필·자수·도장의 전체 글꼴이나 서로 다른 한글 1,440자 이상을 내보낼 때 숨긴 상자에서 원본 판을 바로 쓸 수 있다. NFC로 정규화하고 지원하는 완성 음절과 호환 자모의 중복을 뺀 수다. 기본 Chromium에서 명령이 직접 만든 문서에 한한다. 별도 디자인과 자모 세트가 없고 원본 CSS와 SVG의 바이트가 모두 확인한 것과 같으며 64·128·256px 칸을 쓸 때만 적용한다. 확인한 바이트로 응답한다. 조건이 다르면 칸 그림을 준비한다.

64·128px에서 숨긴 상자의 배경은 원본 판을 가리킨다. 256px에서는 배경을 비우고 윤곽을 읽을 때 원본을 불러온다. 이때도 명령이 문서에 남긴 내부 표시와 바탕의 원본 주소가 일치해야 한다. 화면에 보이는 비교 그림과 일반 웹 문서, 작업실은 이 규칙의 대상에서 빠진다.

256px 칸으로 위의 자소판 전체를 만들면 21열 90행의 높이와 배율을 유지하고 일곱 열씩 그린다. 필요한 칸과 바깥 한 화소를 남긴다. 세로를 나누거나 가로를 더 좁히면 일부 자소의 알파가 바뀐다. 캔버스 한도 때문에 나눠 그릴 수 없으면 한 장으로 처리한다.

로컬 명령이 검산한 원소 글꼴 전체를 WOFF2로 만들 때는 fontTools 4.63.0의 글리프 성분을 한 버퍼에 이어 쓴다. 바이트를 부호화하고 정렬·압축하는 절차는 fontTools에 맡긴다. 이 명령의 저장 객체에서만 적용한다. 다른 판과 직접 만든 글꼴에는 일반 저장 함수를 쓴다.

자모 세트 이름과 글꼴 이름이 같은 벡터 글꼴 전체를 별도 디자인 없이 만들 때는 SVG 자소판이 있으면 3초 뒤에도 작업이 남아 있을 때 한 번만 회수를 요청한다. 최고 상주량을 줄일 수 있고 생성 시간은 늘 수 있다.

`--compare`는 조립한 그림과 파일에서 그린 그림을 같은 위치에서 비교한다. 긴 시트를 한꺼번에 찍으면 잘린 그림을 빈칸으로 읽을 수 있어 원래 문서의 좌표를 유지하고 나눠 찍는다. 시트가 정해진 크기이고 경계가 화소에 맞으면 960행까지 한 장으로 읽는다. 더 길면 1,008행 단위로 기준 위치를 잡아 앞 960행과 나머지를 따로 읽는다. 파일을 그린 그림은 같아도 왼쪽 조립 그림은 일부 획의 가장자리가 달라질 수 있다.

두 그림의 행별 잉크 수 중 작은 수를 모두 더하면 두 그림을 가로로 아무리 옮겨도 겹치는 화소 수가 그 합을 넘을 수 없다. 열에서도 같은 상한을 구한다. 현재까지 가장 많이 겹친 것보다 나을 수 없는 이동을 빼고 나머지는 화소를 비트로 묶어 비교한다. 순환 이동 범위와 교집합을 합집합으로 나눈 점수 계산은 같다.

## Change Log
- 2026-12-30에 혼합 재료의 조립과 보정 계산, 반복된 자모에 맞춘 획을 복제하는 조건, 글자 재사용 실험의 새 칸 맞춤, 배율 복원과 로컬 명령에서 조합을 함께 쓰는 범위를 적었다.
- 2026-12-29에 기본 획의 조립 계획과 자소판을 준비하는 조건, 모양·굵기 조회 범위, 글꼴 파일을 만드는 순서와 위치 표식의 적용 조건을 적었다.
- 2026-12-28 글자와 획을 다시 쓸 수 있는 범위, 편집 중 굵기와 자리 확인, 글꼴 파일 생성의 임시 저장 공간을 명시했다.
- 2026-12-27 머리 노드와 진단, 미룬 맞춤의 정리와 창 이동, 글자 재사용의 타입과 조건, 복사와 잘라내기의 차이, `loaded`의 확인 범위를 반영했다.
- 2026-12-26 원문 우선순위와 복구, 갱신 범위와 이벤트, 계기별 맞춤 순서, 굵기 사전 계산, 글자 재사용 실험, 모양·확장 모듈 계약을 현행 구현에 맞췄다.
- 2026-10-31: 머리말을 문서 표준으로. 기본 사용 형태를 한 줄 설치로, 글꼴을 비우면 세벌식·밝히면 네모꼴(ADR-028). 필요할 때 받기(ADR-019) 절, 명령형 API 목록을 `font-kku.d.ts`에 맞춤(`sourceRange`·`hasHangulFont`·`designs`·`planJamo`·`traceOf`·`stagePreview`·`authoringProgress`·`layoutProfiles`·`layoutStability`·`compositionPresets`·`resolveComposition`·`splitFit`·`placementTables`), `fontInfo` 필드, '글꼴 모양·재료·디자인'(ADR-024·025·030) 절, 네모꼴 나누기 맞춤(낡은 'C2가 맡는다' 대신), 글꼴 목록을 `spec/fonts.json` 안내로, 배포물 목록을 `package.json` 기준으로, 확장 모듈(입력기 등) 절 추가
