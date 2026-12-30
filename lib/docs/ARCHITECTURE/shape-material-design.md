# 글꼴 모양·재료·디자인 — 지금의 개념 모델

> 상태: 현행 · 관련 결정: [ADR-023](../ADR/ADR-023-device-face-fit.md), [ADR-024](../ADR/ADR-024-hangul-principle-rendering.md), [ADR-025](../ADR/ADR-025-hangul-composition-design.md), [ADR-030](../ADR/ADR-030-one-engine-glyph-shapes.md), [ADR-034](../ADR/ADR-034-composition-modes.md), [ADR-035](../ADR/ADR-035-scope-ladder.md), [ADR-039](../ADR/ADR-039-device-font-fit.md)(실험), [ADR-040](../ADR/ADR-040-jamo-sources-and-mixed-composition.md)(실험), [ADR-032](../ADR/ADR-032-hangul-structure-and-materials.md)(일부 수용), [ADR-041](../ADR/ADR-041-hangul-engine.md)
>
> 요약: 한 글자가 어떤 값으로 그려지는지 한 장에 모은다. 글꼴 = 글꼴 모양 + 재료이고, 그 위에 디자인과 짓는 방식을 원할 때 더한다. 모두 고르지 않아도 되고, 고르지 않으면 지금 출력 그대로다.

## 이 문서가 다루는 것

한 글자의 나누기, 표시 자리, 실제로 쓰인 그림을 구별한다. 예를 들어 ‘화’의 중성 ㅗ와 초성 ㅎ을 조립할 때 빌려 온 ㅗ는 같은 그림을 써도 역할이 다르다.

- 결정의 근거와 대안은 각 ADR에 있다. 이 문서는 결과만 적는다.
- 변수의 전체 목록은 `spec/css-variables.json`이 정본이다. 말뜻은 [용어집](../GLOSSARY.md#글꼴을-짓는-체계)을 따른다.
- 이웃 문서: 글꼴 CSS 문법(레이어·레벨)은 [스타일 글꼴 체계](./style-profile-system.md), 꾸밈·변주·움직임 축은 [조합 체계](./composition-axes.md), 자소판은 [그림 자소 글꼴](./image-sprite-fonts.md), 편집 화면은 [글꼴 작업실](./font-studio.md), 정적 렌더러는 [언어 공통 렌더 계약](./renderer-contracts.md)이다.

## 한 줄 모델

```text
글꼴 = 글꼴 모양(어디에·얼마나 크게·굵게) + 재료(무엇으로 그리나)
       + (선택) 디자인(원본·조립식·모양을 담은 JSON)
       + (선택) 짓는 방식(음절을 몇 조각으로, 자모를 무엇으로)
그 밖의 축 — 꾸밈·변주·움직임·상호작용·바탕 — 은 조합 체계(ADR-017)가 맡는다.
```

<!-- BEGIN GENERATED host-options: scripts/build_host_options.js from spec/host-options.json — 손으로 고치지 않는다 -->
| 고르는 것 | 페이지 CSS | 글꼴 CSS | 디자인 JSON | 바탕 요소 표시 | 고르지 않으면 |
| --- | --- | --- | --- | --- | --- |
| 글꼴 모양 | `--fy-layout` | `--fy-font-layout` | `layout` | `data-fy-layout`, `data-fy-layout-status`(못 고른 까닭) | 글꼴을 밝히지 않으면 세벌식(`sebul-cases-v1`), 밝히면 그 글꼴 CSS 자신의 모양 |
| 재료 | `--fy-face` | `--fy-font-face` | `sources` | `data-fy-face`, `data-fy-face-status`(못 고른 까닭) | 글꼴이 밝힌 재료. 기본 제공 `sebul`·`gothic`·`malang`·`jikgyeol`은 원소(`element`) |
| 디자인 | `--fy-design` | `--fy-font-design` | — | `data-fy-design`, `data-fy-design-status`(못 고른 까닭) | 디자인 없음 |
| 짓는 방식 | `--fy-composition` | `--fy-font-composition` | `composition` | `data-fy-composition`, `data-fy-composition-status`(못 고른 까닭) | `auto`(모양대로) |
| 모음 나누기(세세하게) | `--fy-vowel-depth` | `--fy-font-vowel-depth` | `composition.vowel` | `data-fy-vowel-depth` | 글꼴·모양의 기본 |
| 겹받침 나누기(세세하게) | `--fy-coda-depth` | `--fy-font-coda-depth` | `composition.coda` | `data-fy-coda-depth` | 글꼴·모양의 기본 |
| 나누기 줄임(모음·겹받침을 한 번에) | `--fy-jamo-depth` | `--fy-font-jamo-depth` | — | — | 낱 나누기 변수나 짓는 방식이 정한다 |
| 나누기 맞춤(네모꼴) | `--fy-split-fit` | `--fy-font-split-fit` | — | — | `auto` — 글꼴의 기본이 아닌 나누기를 기본 나누기의 조각 자리에 맞춘다. `none`이면 글꼴 CSS의 자리 그대로 |
<!-- END GENERATED host-options -->

- 페이지 값이 글꼴 값을 이긴다(ADR-031 페이지 우선). 페이지 전용 변수는 글꼴이 쓰지 않는다.
- `FontKku.fontInfo(host)`에서 `layout`·`face`·`design`은 각 값과 `layoutStatus`·`faceStatus`·`designStatus`를 함께 읽는다. 짓는 방식은 `composition`이 있을 때 그 안의 `status`를 읽는다.
- 스크립트 한 줄과 태그 하나로 시작해 각 선택을 하나씩 더할 수 있다([ADR-034](../ADR/ADR-034-composition-modes.md)).

## 그리는 차례 — 엔진의 길은 하나

모양을 달리해도 같은 엔진을 쓴다. 아래는 값을 이해할 때 구분할 단계다. 브라우저가 실제로 읽고 쓰는 차례는 [맞춤과 칠](./browser-runtime-design.md#맞춤과-칠)을 본다.

1. [음절을 나눈다](./text-segmentation-model.md#세그먼트-트리). 선택한 모음·받침 나누기와 짜임별 자리표가 표시 자모를 정한다. `jamo`와 `pieces`는 ‘화’의 표시 자모 수가 같다.
2. 자모가 설 자리를 찾는다. 네모꼴은 글꼴 CSS, 고정 모양은 코어 CSS의 모양 값과 손 보정을 따른다. 자모·짜임·문맥·음절의 여러 보정은 값마다 [합치는 법](#편집-범위-사다리)이 다르다.
3. 원천과 조립식을 골라 그린다. 표시 자리 하나에 여러 조각을 둘 수 있다. 혼합 디자인에서는 그 조각에 서로 다른 원천을 쓸 수도 있다.

2026-10-17까지 세벌식·직결식은 런타임이 노드마다 인라인으로 적는 **역할 도장**(`data-fy-stamp`, `--fy-stamp-*`)으로 그렸다. 지금은 그 길이 없다. ADR-026·028 본문의 도장 설명은 당시 기록이다.

## 글꼴 모양

| 모양 | id | 모델 | 쓰는 곳 |
| --- | --- | --- | --- |
| 세벌식 | `sebul-cases-v1` | `case-fixed` — 짜임(모음 모양 × 받침)마다 정한 자리·크기 | 글꼴을 밝히지 않은 바탕 요소의 기본 |
| 직결식 | `sebul-fixed-v1` | `fixed-three` — 같은 역할의 같은 자모는 어디서나 같은 자리·크기 | 글꼴 `jikgyeol`(`--fy-font-layout: sebul-fixed-v1`) |
| 네모꼴 | `square-context-v1` | `adaptive-square` — 글꼴 CSS 자신의 자리 값 | `font="sebul"`·`font="gothic"`처럼 글꼴을 밝힌 바탕 요소 |

- 정본은 `spec/layout-profiles.json`이고 공개 사본은 `FontKku.layoutProfiles`다. 고르는 차례는 페이지 디자인 `layout` > `--fy-layout` > 글꼴 디자인 `layout` > `--fy-font-layout` > 기본이다.
- 글꼴을 밝히지 않은 것과 `font="sebul"`을 밝힌 것은 출력이 다르다. 앞은 세벌식 모양, 뒤는 `sebul` 글꼴 CSS의 네모꼴이다. 글꼴을 밝히면서 세벌식을 원하면 `--fy-layout: sebul-cases-v1`을 쓴다.
- 고정 모양(세벌식·직결식)의 값은 코어 `font-kku.css`의 생성 구간이 `@layer font-kku.shape`에 `--fy-shape-*`로 낸다(계산 칸). 사람과 작업실의 보정은 글꼴 CSS의 `@layer font-kku.tune`에 쓴다(손 보정 칸). 계산 칸을 다시 만들어도 손 보정은 남는다(ADR-030 §3).
- 보통 네모꼴 글꼴은 프로파일을 고르지 않아 `fontInfo(host).layout`이 `null`이다. `--fy-layout: square-context-v1`을 명시하면 프로파일 이름이 남는다. 두 경우 모두 글꼴 CSS의 자리를 쓰며, 기본과 다른 나누기는 [나누기 맞춤](#짓는-방식)을 거칠 수 있다. 실측 맞춤은 [글꼴 저작·교정 안내](./font-authoring-and-calibration-guide.md)를 따른다.
- 그림 자소판 재료(`--fy-material: sprite`)는 모양을 받지 않는다. 자소판 칸은 음절 1em 상자라 좌표 틀이 다르다. 명시하면 `layoutStatus`가 `LAYOUT_UNSUPPORTED_FONT`다.
- 고정 모양이 원칙(같은 자리)을 지키는지는 엔진이 강제하지 않고 감사와 작업실 안내가 본다(ADR-030 §5, `FontKku.layoutStability(host)`).

### 표현 방식(`--fy-expression-mode`)은 모양을 고르지 않는다

글꼴 CSS가 밝히는 `--fy-expression-mode: sebeol | general`은 글꼴의 표현 성격을 적는 값이다. 런타임은 정규화한 값을 `data-fy-expression`으로 찍고, 다시 그릴지 판단할 때 비교한다. 자리 값은 고르지 않는다. 세벌식 모양은 위 글꼴 모양 값(`--fy-layout`·`--fy-font-layout`)으로 고른다.

## 레이어 차례

```text
@layer font-kku.font, font-kku.jamo, font-kku.context;   ← 글꼴 CSS 세 계층(ADR-008)
@layer font-kku.shape, font-kku.tune;                     ← 코어 font-kku.css가 더하는 모양 계층(ADR-030 §2)
@layer …, font-kku.look;                                  ← font-kku-looks.css(꾸밈·변주)
@layer …, font-kku.motion;                                ← font-kku-motion.css(자모 움직임)
```

코어를 먼저 불러오는 보통의 차례에서 결과는 `font < jamo < context < shape < tune < look < motion < 레이어 밖 페이지 CSS`다.

- 뒤 계층은 특이도와 상관없이 앞 계층을 이긴다. 같은 계층 안에서는 특이도와 파일 순서가 정한다.
- `font-kku.shape`는 고른 고정 모양의 값을 내고, 바탕 글꼴의 자모·문맥·짜임·이 글자만 보정을 비운다. 그 위 `font-kku.tune`의 손 보정만 다시 더해진다.
- 코어가 변수를 실제 속성(`inset`·`transform`·`font-size`·`clip-path` …)으로 바꾸는 소비 규칙은 레이어 밖에 있다. 페이지의 요소 리셋이 자모 자리를 깨지 않게 하려는 것이다. 그래서 글꼴은 변수로만 자모 노드에 닿는다.
- 고정 모양의 손 보정을 쓰는 글꼴 CSS는 첫 문장을 다섯 계층(`font-kku.font, font-kku.jamo, font-kku.context, font-kku.shape, font-kku.tune`)으로 쓴다. 문법 검사는 `authoring/font-kku-lint.js`(ADR-008 §9)다.

## 재료

글꼴의 재료 계열, 바탕 요소에서 선택한 그리기 방식, 디자인에서 실제로 참조한 원천을 구분한다.

| 층 | 변수 | 값 | 뜻 |
| --- | --- | --- | --- |
| 재료 계열 | `--fy-material` | `system` · `sprite` · `bundled` | 글꼴이 어떤 길로 그려지는지. `sprite`면 자소판 칸으로 칠한다 |
| 재료(축) | `--fy-face`(페이지) · `--fy-font-face`(글꼴) | `element` · `device` · `svg` | 계열 `system` 글꼴의 자모를 무엇으로 그리나(ADR-024) |
| 디자인 원천 | `sources`에서 이름으로 찾은 항목의 `kind` | `primitive` · `font` · `svg` · `generator` · `sprite` | 표시할 자모나 조각에 어떤 원본을 쓸지 정한다. 지원 범위는 디자인 판과 모드에 따른다. |

- **원소(`element`)**: 획을 CSS 상자(가로선·세로선·원, 점·사선은 파생)로 그린다. 기기 글꼴과 상관없이 어디서나 같은 모양이다.
- **글꼴 글자(`device`)**: 기기·웹 한글 글꼴의 낱자를 표준 잉크 상자에 맞춰 그린다(ADR-023). 칠이 글자 외곽선에 묶인 꾸러미 글꼴(`neon` 등)의 기본이다.
- **그림 세트(`svg`)**: 칸 계약(`frame: "box"`)으로 등록한 자모 세트(`FontKku.registerJamo`, `jamo-set`)를 자모 노드마다 인라인 SVG로 그린다. 그런 세트가 없으면 원소로 그리고 `SVG_REQUIRES_BOX_SET`를 남긴다.
- 재료(축)는 표준 잉크 상자(`--fy-ink-boxes` 또는 `--fy-font-ink-boxes`가 `standard`)를 쓰는 `system` 글꼴에서 정해진다. 유효한 선택은 페이지 디자인 > 페이지 `--fy-face` > 글꼴 디자인 > 글꼴 `--fy-font-face` > `device` 차례다. 페이지가 재료나 `jamo-set`을 정하면 글꼴 디자인의 원천·조립식은 끊기고 `DESIGN_OVERRIDDEN_BY_PAGE`가 남는다. 디자인의 배치는 [글꼴 모양](#글꼴-모양)의 차례로 따로 고른다.
- 등록한 칸 계약 세트(`frame: "box"`)를 골랐고 그 위에 적용된 디자인이 없으면 `drawnFaceMeta`가 `svg`로 확정한다. 입력한 `--fy-face`만 보고 실제 그린 재료를 판단할 수 없다. 알 수 없는 재료 이름은 `FACE_TOKEN_INVALID`, 표준 잉크 상자가 없는 글꼴의 미지원 선택은 `FACE_UNSUPPORTED_FONT`로 알린다.
- 세 재료가 같은 자리에 그리도록 맞추는 정본은 표준 잉크 상자 `spec/jamo-ink-boxes.json`, 원소의 뼈대는 `spec/jamo-skeletons.json`이다. 정적 렌더러는 원소 획을 `spec/element-layer.json` 표로 받는다(ADR-027).
- 자소판 재료는 [그림 자소 글꼴](./image-sprite-fonts.md)이 다룬다. 표준 잉크 상자·모양·디자인을 받지 않는다.
- **혼합 디자인(`mixed`, 실험 opt-in — [ADR-040](../ADR/ADR-040-jamo-sources-and-mixed-composition.md))**: CSS `--fy-face` 값은 기존 셋(`element`·`device`·`svg`) 그대로다. 표준 잉크 상자를 밝힌 글꼴에 `version: "draft-mixed"` ⇔ `mode: "mixed"` 디자인을 걸면 바탕 요소에 `data-fy-face="mixed"`(실험 제작 계약), 자모 노드에 내부 속성 `data-fy-node-face`가 붙어 역할·자모·조각별로 서로 다른 원천을 병행 렌더링한다. 단일 재료 바탕 요소의 DOM은 변하지 않는다.

재료(그리는 길)마다 받는 것과 획 굵기를 바꾸는 페이지 변수는 아래 표와 같다(정본 `spec/materials.json`). 지금 그린 글에 듣는 굵기 변수는 `FontKku.fontInfo(host).weightVariables`가 돌려준다. 못 받는 것을 고르면 지금 설정으로 그리고 표의 진단을 바탕 요소 표시(`data-fy-*-status`)와 `FontKku.fontInfo(host)`에 남긴다. 말없이 다른 것으로 바꾸지 않는다. 글꼴 CSS가 아직 닿지 않은 바탕 요소(맨 아랫줄)는 재료를 모르는 때라 진단을 남기지 않는다 — 닿으면 그 재료의 줄로 다시 본다. 값 자체가 틀린 것(`LAYOUT_NOT_REGISTERED`·`FACE_TOKEN_INVALID`·`DESIGN_TOKEN_INVALID`·`COMPOSITION_INVALID`)은 글꼴과 상관없이 알린다.

<!-- BEGIN GENERATED materials: scripts/build_materials.js from spec/materials.json — 손으로 고치지 않는다 -->
| 재료(그리는 길) | 언제 | 글꼴 모양 | 재료 고르기 | 디자인 | 나누기 맞춤(네모꼴에서 글꼴 기본이 아닌 나누기) | 조각 깊이(`pieces`·`origins`) | 문자 재료 매핑(`--fy-glyph-text`) | 획 깊이(`stroke`) | 굵기 변수 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 원소 획(`element`) | 표준 잉크 상자를 밝힌 글꼴의 재료가 `element` | 받음 | 받음 | 받음 | 받음 | 받음 | 받음 | `jamo`로 되돌림 | `--fy-element-width` · `--fy-element-weight` |
| 칸 계약 그림 세트(`svg`) | 표준 잉크 상자를 밝힌 글꼴에 칸 계약 세트(`jamo-set`, `frame: "box"`)나 그림 원본 디자인이 걸림 | 받음 | 받음 | 받음 | 받음 | 받음 | 받음 | `jamo`로 되돌림 | `--fy-element-width` · `--fy-element-weight` |
| 글꼴 글자(`device`) | 표준 잉크 상자를 밝힌 글꼴의 재료가 `device` | 받음 | 받음 | 받음 | 받음 | 글꼴 글자 디자인일 때만(아니면 `COMPOSITION_UNSUPPORTED`) | 받음 | `jamo`로 되돌림 | `--fy-weight` · `--fy-stroke` |
| 혼합 디자인(`mixed`) | 표준 잉크 상자를 밝힌 글꼴에 혼합 디자인(`version: "draft-mixed"`, `mode: "mixed"`)이 걸림 | 받음 | 받음 | 받음 | 받음 | 받음 | 받음 | `jamo`로 되돌림 | `--fy-element-width` · `--fy-element-weight` · `--fy-weight` · `--fy-stroke` |
| 맞춤 없는 글자(`plain`) | 표준 잉크 상자를 밝히지 않은 글꼴(페이지 `--fy-ink-boxes: none` 포함) | `LAYOUT_UNSUPPORTED_FONT` | `FACE_UNSUPPORTED_FONT` | `DESIGN_UNSUPPORTED_FONT` | 글꼴의 기본 나누기일 때만(다른 나누기는 맞춤 없이 그리고 `COMPOSITION_SPLIT_UNSUPPORTED`) | `COMPOSITION_UNSUPPORTED` | `GLYPH_UNSUPPORTED_FONT` | `jamo`로 되돌림 | `--fy-weight` · `--fy-stroke` |
| 자소판(`sprite`) | 재료 계열 `--fy-material: sprite` | `LAYOUT_UNSUPPORTED_FONT` | `FACE_UNSUPPORTED_FONT` | `DESIGN_UNSUPPORTED_FONT` | `COMPOSITION_SPLIT_UNSUPPORTED` | `COMPOSITION_UNSUPPORTED` | `GLYPH_UNSUPPORTED_FONT` | `jamo`로 되돌림 | 없음 |
| 벡터 자소(`vector`) | 자소판 글꼴에 자소판 칸 계약 세트(`jamo-set`, `frame: "sprite"`)가 걸림 | `LAYOUT_UNSUPPORTED_FONT` | `FACE_UNSUPPORTED_FONT` | `DESIGN_UNSUPPORTED_FONT` | `COMPOSITION_SPLIT_UNSUPPORTED` | `COMPOSITION_UNSUPPORTED` | `GLYPH_UNSUPPORTED_FONT` | 받음 | `--fy-vector-stroke` |
| 글꼴 CSS 없음(`unloaded`) | 글꼴 CSS가 바탕 요소에 닿지 않음(받는 중이거나 받지 못함 — `--fy-font-id`가 없다). 글자는 맞춤 없이 그린다 | 기다림(진단 없음) | 기다림(진단 없음) | 기다림(진단 없음) | 기다림(진단 없음) | 기다림(진단 없음) | 기다림(진단 없음) | `jamo`로 되돌림 | 아직 모름 |

굵기를 바꾸는 값도 재료마다 다르다. 듣지 않는 값은 글꼴 CSS에 남기만 하고 런타임은 알리지 않는다. 작업실은 그 칸을 잠그고 까닭을 말한다.

| 재료(그리는 길) | 굵기(`--fy-*-weight`) | 획 두께(`--fy-*-stroke`) | 획 넓힘(`--fy-*-dilate`) |
| --- | --- | --- | --- |
| 원소 획(`element`) | 듣지 않음 | 자모·짜임·문맥·글자 보정만 | 듣지 않음 |
| 칸 계약 그림 세트(`svg`) | 듣지 않음 | 자모·짜임·문맥·글자 보정만 | 듣지 않음 |
| 글꼴 글자(`device`) | 들음 | 들음 | 듣지 않음 |
| 혼합 디자인(`mixed`) | 자모를 그린 원천을 따름 | 자모를 그린 원천을 따름 | 자모를 그린 원천을 따름 |
| 맞춤 없는 글자(`plain`) | 들음 | 들음 | 듣지 않음 |
| 자소판(`sprite`) | 듣지 않음 | 듣지 않음 | 마스크로 칠하지 않을 때만 |
| 벡터 자소(`vector`) | 듣지 않음 | 듣지 않음 | 듣지 않음 |
| 글꼴 CSS 없음(`unloaded`) | 기다림 | 기다림 | 기다림 |
<!-- END GENERATED materials -->

`weightVariables`는 위의 지원표를 현재 그림에 맞춰 좁힌다. 채운 그림뿐이면 획 변수를 빼고, 디자인의 모든 글꼴 원천에 굵기를 지정했으면 `--fy-weight`를 뺀다. 혼합에서는 원소 획·글꼴 잎의 유무도 본다. 재료를 아직 모르는 `null`과, 자소판처럼 적용할 변수가 없는 빈 배열 `[]`을 구별한다. 자모 없는 문자열에서는 재료 정보만으로 판단할 수 있어 변수 이름이 나와도 그 문자열의 모든 글자가 바뀐다는 뜻은 아니다.

2026-11-14에 음절 약 2,100개를 그려 봤을 때 자소판이 첫 그리기가 가장 빨랐다. DOM 요소가 칸 계약 세트나 원소 획의 3분의 1이 안 됐다. 한 번 그리고 두는 제목에 유리한 조건이다. 파일을 받는 시간과 이후 추가한 글꼴까지 비교한 결과는 아니다.

움직이거나 색을 자주 바꾸는 글에서는 칸 계약 세트(`jamo-set="pilgi-box"` 등)나 원소 획도 비교한다. Firefox에서 마스크를 쓰거나 WebKit에서 질감 자소판을 쓸 때 다시 칠하는 시간이 길어졌다. 모양·디자인·짓는 방식을 모두 고르려면 표준 잉크 상자를 밝힌 글꼴(원소 획·그림 세트·글꼴 글자)을 쓴다.

### 기기 글꼴 보정 결과 읽기

기본 맞춤은 코어가 한다. 선택 모듈 `font-kku-device.js`(npm `@tty.link/font-kku/device`)를 더하면 **각 음절에 어떤 보정이 적용됐는지** 확인할 수 있다. [ADR-039](../ADR/ADR-039-device-font-fit.md)의 실험 단계 제작 기능이다. 보정판을 등록하지 않고 지금 그리는 문장에서 굵기를 대조하려면 아래 예를 쓴다.

네 파일을 같은 판에서 가져온다. HTML, 두 JS와 `font-kku.css`는 같은 폴더에 둔다. 그 아래 `profiles/` 폴더에 `sebul.css`를 넣는다. 예를 열면 바로 비교할 수 있다. **보정 끄기**를 누르면 원래 맞춤으로 돌아간다.

<!-- example: device-check -->
```html
<!doctype html>
<html lang="ko">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>기기 글꼴 보정 비교</title>
<link rel="stylesheet" href="font-kku.css">
<link rel="stylesheet" href="profiles/sebul.css">
<script src="font-kku.js"></script>
<script src="font-kku-device.js"></script>
<h1>기기 글꼴 보정 비교</h1>
<font-kku id="trial" style="--fy-face: device">봄밤 값</font-kku>
<button id="restore" type="button" disabled>보정 끄기</button>
<pre id="result" role="status" style="white-space:pre-wrap;overflow-wrap:anywhere">보정 결과를 기다립니다.</pre>
<noscript>결과를 확인하려면 자바스크립트를 켜세요.</noscript>
<script>
  window.addEventListener("load", () => {
    const host = document.querySelector("#trial");
    const report = document.querySelector("#result");
    const restore = document.querySelector("#restore");
    const device = window.FontKkuDevice;
    const loaded = window.FontKku?.fontInfo(host)?.loaded;
    if (!loaded || !device) {
      const plain = document.createElement("span");
      plain.id = host.id;
      plain.textContent = host.dataset.source ?? host.textContent;
      host.replaceWith(plain);
      report.textContent = !window.FontKku || !device
        ? "font-kku.js와 font-kku-device.js를 확인하세요."
        : "font-kku.css와 profiles/sebul.css를 확인하세요.";
      return;
    }
    function show({ status, reason, glyphs }) {
      report.textContent = [status + " / " + reason,
        ...glyphs.map(g => [g.source, g.status, g.reason].join(" "))
      ].join("\n");
    }
    const unsubscribe = device.subscribe(host, show);
    show(device.preview(host, { mode: "weight" }));
    restore.disabled = false;
    restore.addEventListener("click", () => {
      unsubscribe();
      show(device.detach(host));
      restore.disabled = true;
    }, { once: true });
  });
</script>
</html>
```

- 위 페이지는 두 CSS와 두 JS가 모두 있어야 보정을 켠다. 파일 확인 안내가 뜨면 먼저 경로를 살핀다. `unavailable / unmeasured`는 화면에서 치수를 얻지 못한 경우다. 측정 조건을 바꾼 뒤 다시 시도한다. `off / off`는 선택한 보정이 없는 상태다.
- `subscribe`는 바뀐 결과를 알려 준다. 첫 화면에는 `preview`·`attach`가 돌려준 보고서나 `inspect(host)`를 쓴다. 전체가 `partial / mixed`라면 `glyphs`에서 음절마다 `status`와 `reason`을 함께 본다. ‘봄’과 ‘밤’에는 시험값이 적용되고 ‘값’은 지원하지 않아 `common / unsupported`로 남을 수 있다. 원소 획에 시도하면 `common / material`이다.
- `preview`는 이 요소에 이미 붙인 선택을 교체한다. 비교용 요소를 따로 둔다. 시험값은 저장·등록되지 않는다. 구독을 그만두는 함수와 보정을 푸는 `detach`는 따로 부른다. 다시 측정해야 하면 `refresh(host, { retry: true })`가 그 문서의 확인 결과를 비우고 다시 시도한다.
- 보정판은 처음부터 들어 있지 않다. `reference(profile)`로 기준을 읽고 검수한 [보정판 형식](../../font-kku-device.d.ts)을 `validate`로 검사한 뒤 `register`가 준 `{ id, revision }`을 사용한다. `attach(host, refs)`는 서로 다른 이름으로 최대 네 개를 순서대로 받는다. 빈 배열은 기본 맞춤이다. 등록하지 않은 판을 가리키면 해당 음절에 `missing-table`이 나올 수 있다. 형식이 잘못된 목록은 기존 연결을 풀고 오류를 낸다.
- `list()`는 등록 목록을, `table(id, revision)`은 해당 판의 사본을 돌려준다. `unregister`로 내려도 같은 런타임에서 이미 쓴 이름과 판 번호로 내용을 바꿔 등록할 수 없다. 내용을 고치면 판을 올린다.

## 디자인

디자인은 무엇으로 그릴지(원본), 자모를 어떻게 지을지(조립식), 어떤 모양을 입힐지를 담은 JSON이다. 글꼴 CSS와 따로 저장한다(ADR-025).

- 형식: `spec/design.schema.json`. 주요 칸은 `sources`(원본 — 직접 그린 그림·글꼴 글자·원소), `rules`(자모별 `method`: `auto`·`direct`·`compose`, `recipe`), `layout`, `composition`, `editor`다.
- 등록과 검사: `FontKku.registerDesign(name, design)`, `validateDesign`, `unregisterDesign`, `designs()`. 고르기는 페이지 `--fy-design` > 글꼴 `--fy-font-design`이다. `--fy-design: legacy`는 디자인만 끊는다.
- 풀어 보기: `FontKku.planJamo(jamo)`는 자모 하나의 원본·조립식·조각을, `FontKku.traceOf(host)`는 바탕 요소의 출처 기록을 준다.
- 조립식의 정본은 `spec/jamo-recipes.json`이다. 연산은 병서·겹받침·합용·가획·자리 밝힘이다([용어집](../GLOSSARY.md#글꼴을-짓는-체계) '조립식').
- 디자인을 받지 않는 글꼴(자소판 재료, 표준 잉크 상자 없음)에는 `data-fy-design-status="DESIGN_UNSUPPORTED_FONT"`가 붙는다.
- ADR-025는 2026-10-31에 구현된 절(§1–§13)을 수용했다. 남은 제안(조각 보정, 디자인을 아는 정적 렌더러 이식, 글꼴 팔레트의 WebKit·Android 확인 등)은 그 ADR의 Status를 본다.
- **혼합 디자인과 추가 원천(실험 opt-in — [ADR-040](../ADR/ADR-040-jamo-sources-and-mixed-composition.md))**: `version: "draft-mixed"`와 `mode: "mixed"`를 함께 명시하면 한 디자인의 `sources` 객체에 글꼴(`font`)·그림 세트(`svg`)·기본 획(`primitive`, `direct` 직접 선택 허용)·동적 생성기(`generator`, 선택 모듈 `font-kku-dynamic.js` 명시 연결)·자소판 칸 가져오기(`sprite`, `FontKku.registerSpriteSheet`와 `boundsConfirmed` 경계 확인)를 섞을 수 있다. 구판 `1.0`–`2.0`은 단일 `mode` 계약을 그대로 지킨다.
- 자소판 칸을 고르고 놓는 규칙은 런타임 안의 것 하나다. `authoring/font-kku-sprite-borrow.js`는 작업실의 재료 확인에만 쓰고, 실려 있어도 그림을 바꾸지 않는다. 칸에 범위(`rect`)와 이름(`cellKey`)이 함께 있으면 범위가 칸이다. `cellPx` 없이 등록한 자소판의 칸은 가로와 세로를 따로 잰다.

### 저장한 배치 판과 그리는 판

`version`은 디자인 형식의 판이고 `layout.revision`은 선택한 모양의 판이다. [런타임](../../font-kku.js)의 `normalizeDesignLayout`은 이미 아는 `profile`에 한해 저장한 `revision`을 대조한다. 디자인 `1.2`에는 `layout`이 필요하다.

| 저장한 `revision` | 검사와 그리기 |
|---|---|
| 지금 판과 같은 문자열 | 지금 판의 모양 값을 쓴다. |
| 프로파일의 `accepts`에 든 옛 판 | `DESIGN_LAYOUT_REVISION_ACCEPTED`로 알리고 지금 판의 값으로 그린다. |
| 지금 판보다 큰 1~6자리 양의 정수 문자열(앞자리 0 없음) | `DESIGN_LAYOUT_REVISION_NEWER` 경고와 함께 지금 판으로 그린다. 만든 곳과 자리가 달라질 수 있다. |
| 그 밖의 값 | `DESIGN_LAYOUT_REVISION` 오류로 등록을 거절한다. |

경고를 받아들인 배치가 실제로 선택되면 `fontInfo(host).layout.revision`은 그리는 판, `requested`는 원본에 적힌 판이다. 새 판을 경고와 함께 읽는 동작은 0.1.8에 있다. 0.1.7은 모르는 새 판을 거절할 수 있으므로 공유할 때에는 읽는 쪽의 버전도 확인한다.

### 실제로 그린 곳과 바뀔 수 있는 곳

[ADR-041](../ADR/ADR-041-hangul-engine.md)에 따라 작업실은 선택한 미리보기에서만 사용처를 읽는다. ‘맘삶밤품’의 ㅁ을 같은 칸에서 가져오고 ‘삶’의 ㄻ을 한 자리에 놓았다고 하자. ㄻ 자체를 그리면 ㅁ 칸을 쓴 곳은 ‘맘’ 두 곳과 ‘밤’·‘품’ 한 곳씩이다. ㄻ 안에서 ㄹ과 ㅁ을 조립하면 표시 자리 수는 같아도 실제 ㅁ 칸 사용이 하나 늘어난다.

- `planJamo`는 요청한 자모를 어떻게 만들지 설명한다. 작업실은 문장 계획과 `traceOf`를 실제 그린 조각에 대조해 요청한 칸, 대체한 칸, 미확인을 구별한다.
- 사용처를 그대로 갱신 대상 목록으로 쓰지 않는다. 새 후보를 추가하면 기존 선택이 바뀔 수 있고, 화면에 없는 기준 음절 ‘호’의 자리도 네모꼴 ‘황’의 맞춤에 영향을 줄 수 있다.
- 특징을 함께 고쳐도 파일에는 기존 보정과 원본 지정이 남는다. 별도 사본을 저장한 뒤 원본을 바꿔도 사본은 그대로다. [작업실의 조각 편집](./font-studio.md#한글-원리와-조각-편집)에서 적용 범위와 다시 열 때의 동작을 확인한다.

## 짓는 방식

짓는 방식은 두 축의 묶음이다(ADR-034).

- **나누기**(음절 → 노드): 모음 `split`·`whole`·`syllable`, 받침 `split`·`whole`.
- **조각 깊이**(노드 → 조각): `none`(자모 그대로)·`pieces`(다른 자모로 — ㅎ = ㅗ + ㅇ)·`origins`(원형 8과 천지인까지).

| 프리셋 | 화면 이름 | '화' | 나누기(모음·받침) | 조각 깊이 |
| --- | --- | --- | --- | --- |
| `auto`(기본) | 모양대로 | 모양의 기본 | 모양·글꼴의 기본 | `none` |
| `syllable` | 음절로 | 호 + ㅏ | `syllable` · `whole` | `none` |
| `whole` | 겹모음 통째로 | ㅎ + ㅘ | `whole` · `whole` | `none` |
| `jamo` | 자모로 | ㅎ + ㅗ + ㅏ | `split` · `split` | `none` |
| `pieces` | 조각으로 | (ㅗ + ㅇ) + ㅗ + ㅏ | `split` · `split` | `pieces` |
| `origins` | 원형으로 | (ㆍ + ㅡ + ㅇ) + (ㆍ + ㅡ) + (ㅣ + ㆍ) | `split` · `split` | `origins` |

- 차례(높은 것부터): 자모별 디자인 규칙 > 페이지(낱 깊이 > `--fy-composition` > 줄임 깊이) > 디자인 `composition` > 글꼴(낱 깊이 > `--fy-font-composition` > 줄임 깊이) > 모양의 기본.
- 목록과 풀이는 `FontKku.compositionPresets`, `FontKku.resolveComposition(input)`이다. 조각 깊이별 조립식은 `spec/jamo-recipes.json`의 `levels`가 정한다.
- 못 짓는 칸은 `COMPOSITION_UNSUPPORTED`로 남기고 다른 방식으로 몰래 바꾸지 않는다.
- 세벌식·직결식·네모꼴 모두 같은 나누기를 받는다(ADR-030 §4). 고정 모양은 모양 값 표가 모든 나누기의 자리를 갖는다.
- 나누기 맞춤(네모꼴): 네모꼴 글꼴 CSS는 그 글꼴의 기본 나누기 자리만 다듬어 두었다. 다른 나누기를 고르면 같은 음절을 기본 나누기로 그렸을 때의 조각 잉크 자리에 자모를 그린다. 글꼴·작업실·페이지가 그 노드의 자리를 밝혔으면 맞추지 않는다. 페이지 `--fy-split-fit`(글꼴 `--fy-font-split-fit`) 값 `auto`(기본)·`none`으로 켜고 끈다. 맞춤 전후 잉크 상자는 `FontKku.splitFit(node)`로 읽는다.

## 편집 범위 사다리

작업실의 편집 범위는 넓은 쪽부터 아래 차례로 좁아진다([ADR-035](../ADR/ADR-035-scope-ladder.md)). 좁은 값이 넓은 값을 가리는지, 둘을 함께 적용하는지는 보정의 종류에 달려 있다.

```text
자리 가족 < 이 자리 모두 < 이 자리의 이 자모 < 이 자모 어디서나 < 같은 짜임 모두 < 문맥 < 이 글자만
family      slot          slotJamo           jamo               case             context  glyph
```

| 수준 | 보정 변수 | 계층 |
| --- | --- | --- |
| 이 자모 어디서나 | `--fy-jamo-*` | `font-kku.jamo` |
| 같은 짜임 모두 | `--fy-case-*` | `font-kku.context` |
| 문맥 | `--fy-ctx-*` | `font-kku.context` |
| 이 글자만 | `--fy-syl-*` | `font-kku.context` |

- 접미사는 모두 같다: `dx`·`dy`, `scale-x`·`scale-y`, `rotate`, `size`, `weight`, `stroke`, `clip`, 문자 매핑 `glyph-text`·`glyph-candidate`.
- 합치는 법(코어 `font-kku.css`): 위치·회전·획 두께는 jamo + case + ctx + syl을 더한다. 크기·비율은 곱한다. 굵기·자르기는 좁은 것이 대체한다(page ?? syl ?? ctx ?? case ?? jamo ?? slot).
- 자리 가족·이 자리 모두·이 자리의 이 자모는 자리 변수를 대체하는 절대 범위다. 더 좁은 규칙이 같은 자리 변수를 다시 적으면 가려진다.
- 고정 모양에서는 원칙 범위 < (직결식) 같은 짜임 모두 < 이 글자만이고, 손 보정은 `font-kku.tune`에 쓴다.
- 레벨 표와 합성 규칙의 자세한 내용은 [스타일 글꼴 체계](./style-profile-system.md#레벨-변수와-합성-규칙), 작업실의 범위 고르기는 [글꼴 작업실](./font-studio.md)을 본다.

## 아직 제안이거나 진행 중인 것

- **ADR-025**(디자인): 해석기·디자인 등록·원형 8 조립·기본 정적 원소 출력은 구현되었다. 조각 보정과 디자인을 아는 정적 렌더러 이식이 남았다. 자세한 범위는 ADR Status와 PLAN-HANGUL-001(저장소 전용 `docs/PLAN/hangul-composition-refactor.md`)을 본다.
- **ADR-032**(옛한글과 표현 재료): 문자 매핑의 첫 범위가 구현되었다. 한글 원문을 그대로 두고 그릴 글자만 바꾸며(`--fy-glyph-text`, 디자인 원본의 글자 후보 `sources[id].glyphs`), 결과는 `fontInfo(host).glyphMapping`으로 읽는다. 옛한글 문자 구조·관계 자료·의미 ID는 계획이다([용어집](../GLOSSARY.md#한글-구조와-문자-매핑-확장-계획)).
- **ADR-040**(혼합 디자인·동적 생성기·자소판 칸 가져오기, 실험 opt-in): 웹 제목에서 선택한 원천을 작업실과 글꼴 묶음 v1에 보존한다. 동적 생성기 모듈은 개발 소스에서만 시험한다. 보류 범위(D52: 혼합 편집 중 ADR-039 단일 서체 보정, 혼합·동적 TTF/WOFF 글꼴 파일 내보내기, 4개 언어 정적 렌더러 혼합 이식, 옛한글 확장)와 정식 판(`3.0`)·npm `exports` 승격은 별도 결정으로 남겼다.
- 그림 자소판 재료에 모양·디자인을 입히는 일은 아직 정하지 않았다(ADR-030 §1). 다만 필요한 칸만 경계 확인을 거쳐 표준 잉크 상자로 빌려 오는 경로는 ADR-040(실험)으로 분리해 제공한다.

## 어디에 무엇이

| 무엇 | 정본 |
| --- | --- |
| 글꼴 모양 | `spec/layout-profiles.json` → 코어 `font-kku.css` 생성 구간(`font-kku.shape`) |
| 표준 잉크 상자 · 뼈대 | `spec/jamo-ink-boxes.json`, `spec/jamo-skeletons.json` |
| 정적 렌더러 원소 획 | `spec/element-layer.json` |
| 디자인 형식 · 해석 시험 | `spec/design.schema.json`, `spec/design-bundle.schema.json`, `spec/resolver-cases.json` |
| 조립식 · 조각 깊이 | `spec/jamo-recipes.json` |
| 그릴 범위 | `spec/authoring-stages.json` |
| 변수 목록 | `spec/css-variables.json`(검사 `scripts/check_css_contract.js`) |
| 글꼴 목록 · 기본 나누기 | `spec/fonts.json` |

## Change Log
- 2026-12-28 선택 모듈 예제에서 필요한 파일의 위치와 측정 실패·지원 범위·보정 해제를 구분했다.
- 2026-12-26 디자인 형식과 배치 판, 원천과 그린 재료, 사용처와 편집 범위, 굵기 변수의 실제 적용 조건을 구분했다.
- 2026-12-15: [ADR-040](../ADR/ADR-040-jamo-sources-and-mixed-composition.md)(D47–D53) 채택에 따라 실험 opt-in 혼합 디자인(`draft-mixed`), 호스트 `data-fy-face="mixed"`와 내부 `data-fy-node-face`, 동적 생성기, 자소판 칸 가져오기와 D52 보류 범위를 반영했다.
- 2026-10-31: 새로 씀 — ADR-024·025·030·034·035에 흩어진 지금의 개념 모델(모양 + 재료 + 디자인 + 짓는 방식, 레이어 차례, 범위 사다리)을 한 문서로 묶음(PLAN-DOCS-001)
