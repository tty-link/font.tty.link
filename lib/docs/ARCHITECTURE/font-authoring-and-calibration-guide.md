# 글꼴 저작·교정 안내

> 상태: 현행 · 관련 결정: [ADR-008](../ADR/ADR-008-font-contract-v2.md), [ADR-024](../ADR/ADR-024-hangul-principle-rendering.md), [ADR-030](../ADR/ADR-030-one-engine-glyph-shapes.md), [ADR-032](../ADR/ADR-032-hangul-structure-and-materials.md)
> Scope: 사용자와 AI 에이전트가 `font-kku`용 글꼴을 만들고 교정할 때 따라가는 실무 절차
> 명령(`scripts/`)과 시험(`tests/`)은 소스 저장소에 있다. npm 패키지에는 들어 있지 않다.

## 목표

글꼴을 처음 만들거나 고칠 때 어느 파일에서 시작하고 어떤 글자를 비교할지 정하는 안내서다. 배포판을 쓰는 사람은 [글꼴별 쓰임과 권장 크기](../../skill/fonts.md)부터 본다.

이 안내서의 목적은 다음 세 가지다.

- 사람 사용자가 새 글꼴을 빠르게 시작할 수 있게 한다.
- AI 에이전트가 무리하게 런타임을 건드리지 않고 재현 가능한 순서로 교정하게 한다.
- `gothic` 같은 일반 글꼴 계열과 그림 자소 글꼴을 같은 검증 기준으로 다룰 수 있게 한다.

## 관련 문서

- [글꼴 모양·재료·디자인](./shape-material-design.md) — 글꼴 = 글꼴 모양 + 재료, 짓는 방식, 편집 범위
- [프레임워크 안내](./framework-guide.md)
- [스타일 글꼴 체계](./style-profile-system.md)
- [일반 글꼴 그룹 목록](./general-font-group-catalog.md)
- [그림 자소 글꼴](./image-sprite-fonts.md)
- [움직임과 변주](./animation-and-variation.md)
- [브라우저 런타임 설계](./browser-runtime-design.md)
- [용어집](../GLOSSARY.md)

## 용어 요약

이 문서가 반복해 쓰는 핵심 용어를 한 곳에 모은다. 전체 한글 용어는 [용어집](../GLOSSARY.md)을 따른다. 더 자세한 정의가 필요하면 `프레임워크 안내`의 `## 7. 실제 그리기 과정`, `## 8. 생성되는 DOM 구조`, `브라우저 런타임 설계`의 `## 그리기 전략 > DOM 모델`을 참조한다.

- **짜임(topology)** — 한 음절의 중성 배치 분류. 런타임이 노출하는 허용 값은 `right` / `bottom` / `split-right` 셋이다.
  - 현재 기본 제공 일반 글꼴 교정에서 가장 자주 보는 축은 `right` / `bottom` / `split-right`다.
  - `right` — 세로모음 짜임(중성이 오른쪽). 예: `가`, `장`, `밟`.
  - `bottom` — 가로모음 짜임(중성이 아래). 예: `오`, `울`, `흙`.
  - `split-right` — 합자모음 짜임(가로·세로 모음이 섞인 복합 중성). 예: `과`, `왕`, `괆`.
- **받침(coda)** — 한 음절의 받침 구조. 값은 `none`(민글자) / `single`(홑받침) / `double`(겹받침) 셋.
- **짜임 키(layout-key)** — 짜임과 받침의 `topology:coda` 조합. 예: `right:none`, `bottom:single`, `split-right:double`. 글자 노드에 `data-layout-key`로 노출된다.
- **자리(slot)** — 자소를 배치하는 논리 위치. `--fy-<slot>-top`, `--fy-<slot>-left`, `--fy-<slot>-size`, `--fy-<slot>-scale-*`, `--fy-<slot>-rotate`, `--fy-<slot>-weight`, `--fy-<slot>-stroke`, `--fy-<slot>-clip`, `--fy-<slot>-dilate`(그림 자소) 같은 CSS 변수로 조정한다. 배치 토큰과 이름이 같다. 모든 접미사가 자리 → 부모 자리 → 역할 순으로 대체된다.
- **레벨 / 레이어** — 글꼴이 자모 노드를 제어하는 단계(글꼴 → 자리 → 자모 → 같은 짜임 → 문맥 → 이 글자만)와 그 단계를 담는 cascade layer(`font-kku.font`, `font-kku.jamo`, `font-kku.context`). 고정 글꼴 모양(세벌식·직결식)의 손 보정은 `font-kku.tune`에 쓴다(ADR-030). 정본은 [ADR-008](../ADR/ADR-008-font-contract-v2.md), 요약은 [스타일 글꼴 체계](./style-profile-system.md)의 `글꼴 계약 v2 — 레이어와 레벨` 절.
- **배치 토큰(placement token)** — 글자 안 자소 노드의 `data-fy-pos` 값. 예: `tlo`, `tro`, `mtl`, `bbrs`. 자리 변수 이름의 중간 약어와 대응한다.
- **묶음(cluster)** — 복합 중성(`jungseong-cluster`)과 겹받침(`jongseong-cluster`)을 감싸는 요소. `--fy-jung-cluster-*`, `--fy-jong-cluster-*`로 조정한다.
- **표현 방식(expression mode)** — 글꼴 CSS가 `--fy-expression-mode`로 선언하는 값. **런타임이 인정하는 정규화 출력은 `sebeol` 과 `general` 둘뿐**이다(`font-kku.js`의 `normalizeExpressionMode`). 값을 생략하거나 다른 값을 쓰면 `sebeol`로 돌아가며, `gothic`은 입력 시 `general`로 정규화되는 옛 별칭이다. 정규화 결과는 바탕 요소의 `data-fy-expression`으로 노출된다. 표현 방식은 글꼴의 성격을 적는 값일 뿐 자리 값을 고르지 않는다. 세벌식·직결식·네모꼴은 글꼴 모양(`--fy-font-layout`, 페이지 `--fy-layout`)으로 고른다([글꼴 모양·재료·디자인](./shape-material-design.md#글꼴-모양)).

## `data-fy-*` 계약은 어디를 보나

자소의 자리와 이름을 고를 때는 DOM에 보이는 값의 용도와 [약속하는 범위](public-surface.md#제작-계약)를 함께 확인한다.

- [프레임워크 안내의 데이터 속성](framework-guide.md#자주-보게-되는-데이터-속성)에서 바탕 요소·글자·자모 단계별 표기를 본다.
- [브라우저 런타임의 DOM 모델](browser-runtime-design.md#dom-모델)에서 어느 노드에 붙는지 확인한다. 글꼴마다 나누는 방법이 달라 같은 글자에도 다른 자리가 나온다.

## 언제 이 문서를 쓰는가

다음 상황이면 이 문서가 기준 문서다.

- 새 CSS 글꼴을 만들고 싶다.
- `profiles/gothic.css` 같은 기존 글꼴을 교정하고 싶다.
- 기기 글꼴 대신 그림 자소로 글꼴을 만들고 싶다.
- AI 에이전트에게 글꼴 조정 작업을 맡기려 한다.
- 데모 페이지와 검증 명령을 어떤 순서로 써야 할지 정하고 싶다.

## 빠른 분기

### 1. 어떤 종류의 글꼴인가

- **CSS 글꼴**(`--fy-material: system`)
  - 자모를 그리는 재료를 고른다(ADR-024). 기본 제공 `sebul`·`gothic`·`malang`·`jikgyeol`은 원소(`element` — 획을 CSS 상자로)가 기본이고, 페이지 `--fy-face: device`면 기기 한글 글꼴의 낱자를 표준 잉크 상자에 맞춰 그린다(ADR-023). 칸 계약 그림 세트(`svg`)도 고를 수 있다.
  - 표준 잉크 상자(`--fy-font-ink-boxes: standard`)를 밝히지 않은 글꼴은 기기 한글 글꼴 또는 브라우저 기본 글꼴의 조합용 자모를 그대로 쓴다.
  - `profiles/sebul.css`(포스터 세벌)와 `profiles/gothic.css`(네모 고딕)에서 시작한다. 꾸러미 글꼴(`neon` 등)은 기본 재료가 기기 글자다.
  - `profiles/default.css`와 `profiles/classic.css`는 `sebul.css`를 import하는 폐기 예정 별칭, `profiles/gothic2.css`는 `gothic.css`를 import하는 폐기 예정 별칭이다. 새 작업은 별칭을 건드리지 않는다.
  - 위치, 크기, 회전, 간격, 묶음 상자를 CSS 변수로 조정한다.

- **그림 자소 글꼴**
  - 자모 그림을 자소판으로 쓴다. 기본 제공 자소판은 획으로 직접 그린 SVG다(ADR-011).
  - 자음·모음 두 행을 배우려면 `profiles/sprite-example.css`와 같은 이름의 SVG, 겹받침과 문맥별 그림까지 조정하려면 `profiles/sprite-system.css`와 그 SVG에서 시작한다.
  - SVG는 `spec/sprite-layout.json`의 자리 상자 안에 그린다(`scripts/build_jamo_svg.js`). PNG는 `scripts/build_sprite.py`로 만든다.

### 2. 어떤 표현 방식인가

표현 방식(`--fy-expression-mode`)은 글꼴의 성격을 밝히는 값이고, 자리 값은 고르지 않는다. 시작점이 될 글꼴 CSS를 고르는 기준으로 쓴다.

- **`sebeol`**
  - 세벌식처럼 자소 분리감이 드러나는 표현.
  - 시작점은 `profiles/sebul.css`.

- **`general`**
  - 일반 글꼴처럼 음절 결속이 중요하고 문장 리듬이 핵심인 표현.
  - 시작점은 `profiles/gothic.css`.
  - 가장 위험한 영역은 합자모음 짜임(`split-right`)과 문장 수준 잔차다.

글꼴 모양은 별도로 고른다([ADR-030](../ADR/ADR-030-one-engine-glyph-shapes.md)). `font="sebul"`과 `font="gothic"`은 각 글꼴의 네모꼴 자리를 쓴다. 글꼴 생략과 `font="auto"`는 `sebul`에 세벌식 모양을, `font="jikgyeol"`은 직결식 모양을 쓴다. 표준 잉크 상자를 쓰는 CSS 글꼴은 `--fy-font-layout`이나 페이지 `--fy-layout`으로 고정 모양을 고를 수 있다. 이때 손 보정은 `@layer font-kku.tune`에 둔다. 그림 자소판에서 같은 고정 모양을 요청하면 `LAYOUT_UNSUPPORTED_FONT`가 남는다.

### 3. 어느 원본을 고칠까

| 만들려는 차이 | 먼저 볼 원본 | 주의할 점 |
| --- | --- | --- |
| 칠·빛·그림자 | `spec/themes.json`의 `looks` | `from`이면 해당 꾸러미 글꼴의 손으로 쓴 칠도 본다. 기기 글자에 쓴 그림자가 원소·자소판에 그대로 보이지 않으므로 바탕과 재료를 함께 바꿔 본다. |
| 기존 자리를 살린 새 획·기울기 | `spec/fonts.json`의 `derivedFrom`과 [파생 글꼴의 생성 범위](./style-profile-system.md#파생-글꼴의-생성-범위) | 기반을 고치면 그 자리에서 시작한 글꼴도 확인한다. 특정 글꼴에서만 손으로 바꿀 값은 생성 구간 밖에 둔다. |
| 새로운 글자 폭·받침 줄·짜임 | `profiles/sebul.css`·`profiles/gothic.css`의 바탕 요소와 자리 변수 | 공백을 포함한 문장으로 먼저 살핀다. 기존 자리와 보정으로 표현하기 어려울 때 새 배치를 검토한다. |
| 그림 자소의 획 끝·기둥·질감 | `scripts/build_jamo_svg.js`의 `STYLES`·`SKELETONS`·`TEXTURES` | 원소 재료의 `spec/jamo-skeletons.json`은 별도다. SVG 원본과 파생 CSS에 쓰이는 굵기 보정 칸도 함께 확인한다. |

개인 페이지에서 쓸 CSS는 직접 불러올 수 있다. 저장소의 기본 제공 글꼴에 더할 때는 `spec/fonts.json`에 정본 이름과 깊이를 등록하고 `spec/themes.json`의 글꼴 축 또는 테마의 `shortcut`으로 분류한다. 표시 이름·검색어와 작업실에서 보일 묶음은 `lineup`에서 확인한다.

## 작업 파일 지도

- 런타임 기본 CSS: `font-kku.css`
- 런타임 JS: `font-kku.js`
- 기준 샘플 글꼴 CSS: `profiles/sebul.css`, `profiles/gothic.css`, `profiles/sprite-example.css`, `profiles/sprite-system.css`
- 폐기 예정 별칭 글꼴 CSS(수정하지 않음): `profiles/default.css`, `profiles/classic.css`, `profiles/gothic2.css`
- 아래 데모 페이지 넷은 사이트 저장소의 `src/`에 있다([ADR-029](../ADR/ADR-029-library-authoring-and-site.md)). 공개판은 `https://font.tty.link/<파일 이름>`으로 연다.
  - 글꼴 비교 / 기본 샘플 페이지(기본 글): 사이트 저장소의 `src/basic-text.html` — 탈네모·네모 기준과 `sebul` / `gothic` 두 글꼴 비교
  - 짜임 살펴보기 + 문제 글자 점검 페이지(짜임 비교): 사이트 저장소의 `src/shape-comparison.html`
  - 즉석 실험 / 평문 구조 비교 / TextModel JSON 페이지(놀이터): 사이트 저장소의 `src/api-studio.html`
  - 그림 자소 점검 페이지(그림 자소 보기): 사이트 저장소의 `src/sprite-demo.html`
- 이 저장소의 최소 시험 호스트: `tests/fixtures/runtime/`(`index.html`·`basic-text.html`·`shape-comparison.html`·`faces.html`·`animation-catalog.html` — 사이트 메뉴와 페이지 코드가 없는 회귀용 견본), 글꼴 작업실 `studio/index.html`
- [대상 스모크와 검증 층](../../TESTING.md#정본-진입점)은 아래 [검증 순서](#5-검증까지-마친다)에서 글꼴에 맞게 고른다.

### 로컬에서 데모 페이지 띄우기

이 저장소의 최소 시험 호스트와 작업실은 상대 경로로 `font-kku.js` / `font-kku.css` / `profiles/*.css`를 불러오므로 정적 서버가 필요하다. 저장소 루트에서 아래를 쓴다.

```bash
python3 -c "import http.server as h; h.ThreadingHTTPServer.request_queue_size=128; h.test(h.SimpleHTTPRequestHandler, h.ThreadingHTTPServer, port=8000, bind='127.0.0.1')"
# 이후 브라우저에서 http://127.0.0.1:8000/tests/fixtures/runtime/basic-text.html
# 작업실은 http://127.0.0.1:8000/studio/index.html
```

`python3 -m http.server`를 그대로 쓰지 않는 까닭은 연결 대기열이다. Python 3.13까지는 한꺼번에 다섯 연결까지만 기다리게 하는데(3.15는 128), 작업실은 파일을 쉰 개 넘게 한꺼번에 받는다. 넘친 연결이 끊기면 단추나 미리보기가 빠진 채 열린다(2026-12-25, macOS의 Python 3.9.6과 Chromium으로 30번 가운데 10번). 위 명령은 대기열만 128로 늘린다.

사이트의 데모 페이지를 고친 런타임으로 보려면 사이트 저장소 README의 절차대로 후보 tarball(`npm pack`)로 사이트를 빌드해 연다(`scripts/build.py --package-tarball …`).

시험 페이지는 `file://`로도 열 수 있다. 일부 브라우저에서는 자소판 그림을 읽지 못할 수 있다. [작업실](../../studio/README.md)은 서버에서 연다. 직접 실행하는 Playwright 스모크(`python tests/playwright_smoke.py`)는 기본 `--mode both`로 파일과 서버 두 경로를 확인한다. pytest 스모크는 서버가 기본이고 `FONT_KKU_SMOKE_MODES=both`면 두 경로를 돈다.

## 공통 원칙

### 0. 간단하게 시작하고, 원하면 세세하게

어떤 기능도 글꼴을 만드는 데 필수가 아니다(사용자 원칙 2026-10-18). 기반 글꼴 위 꾸밈 CSS 몇 줄, 그림 원형 8자만으로 완성된 글꼴이다. 자리 변수·문맥 보정·조립식·재료 섞기·짓는 방식은 세세하게 고치고 싶을 때 더한다. 새 변수·옵션을 더할 때는 비워 두면 지금 출력이 나오게 한다.

### 1. 구조는 런타임, 모양은 글꼴 CSS가 맡는다

새 글꼴 작업의 기본은 CSS다. 자소의 DOM 구조, 짜임 분류, `data-fy-*` 메타데이터, 배치 토큰은 런타임이 제공한다. 시각 조정 문제를 해결하려고 바로 `font-kku.js`를 바꾸지 않는다.

런타임을 건드리는 조건은 아래 둘 중 하나뿐이다.

- 글꼴 CSS가 참조할 안정 계약이 실제로 부족하다.
- 모든 글꼴이 공유해야 하는 구조적 버그가 재현된다.

### 2. 먼저 바탕 요소 블록 하나로 시작하고, 레벨을 골라 내려간다

특히 CSS 글꼴은 `profiles/gothic.css`처럼 글꼴 레이어의 바탕 요소 블록 하나에서 자리 변수와 묶음 변수만으로 시작하는 편이 좋다. 바탕 요소 블록으로 풀리지 않는 차이만 아래 레벨로 내린다.

작업 순서는 아래를 따른다.

1. 바탕 요소의 공통 폭·높이·간격과 재료별 굵기. 원소 획은 `--fy-font-element-width`, 기기 글자는 `--fy-font-weight`·`--fy-font-stroke`부터 본다.
2. 자리 변수 (`--fy-tlo-*`, `--fy-trc-*`, `--fy-bbrs-*` 등, weight/stroke 포함) — 깊이 전용 값은 `[data-fy-vowel-depth="syllable"]` 같은 바탕 요소 조건으로 건다
3. 묶음 변수 (`--fy-jung-cluster-*`, `--fy-jong-cluster-*`)
4. 자모별 차이 — `font-kku.jamo` 레이어에서 자리 변수 재선언 또는 `--fy-jamo-*` 오프셋
5. 이웃 조건 — `font-kku.context` 레이어에서 `:has()`·짜임 조건과 `--fy-ctx-*` 오프셋

서로 더할 보정은 범위별 변수에 나누어 쓴다. 같은 변수에 두 값을 쓰면 한 값만 남는다. 자모와 문맥을 각각 움직이려면 `--fy-jamo-dy`와 `--fy-ctx-dy`에 나눠 쓴다. 같은 짜임은 `--fy-case-*`, 이 글자만 고치는 값은 `--fy-syl-*`에 둔다. 레이어와 보정 범위의 대응은 [스타일 글꼴 체계](./style-profile-system.md#레벨-변수와-합성-규칙)를 따른다.

글꼴은 코어가 소유한 속성(`margin`, `inset`, `transform`, `font-size`, `font-weight`, `-webkit-text-stroke`, `clip-path`, 그림 자소 재료의 `background*`·`filter`·`inline-size`·`block-size`·`width`·`height`·`overflow` 등)과 페이지 전용 변수(`--fy-top`, `--fy-left`, `--fy-font-size`, `--fy-weight`, `--fy-stroke`, `--fy-clip`, `--fy-scale-x`, `--fy-scale-y`, `--fy-rotate`, `--fy-sprite-filter`, `--fy-optical-sprite-*`, 깊이 `--fy-jamo-depth`/`--fy-vowel-depth`/`--fy-coda-depth`, 짓는 방식 `--fy-composition`)를 선언하지 않는다. 글꼴의 기본 음절 나누기는 `--fy-font-jamo-depth`(또는 `--fy-font-vowel-depth`/`--fy-font-coda-depth`)로 선언한다. 글꼴의 기본 짓는 방식을 밝히고 싶으면 `--fy-font-composition: <프리셋>`을 쓴다(밝히지 않아도 된다. 같은 글꼴의 깊이 변수가 그 프리셋의 축을 이긴다 — [ADR-034](../ADR/ADR-034-composition-modes.md)). 자모별 잘라내기는 자모 레이어에서 자리 clip(`--fy-mt-clip` 등)을, 자모 회전은 자리 rotate나 `--fy-jamo-rotate`/`--fy-ctx-rotate`를 쓴다. `node scripts/check_css_contract.js --check`가 이를 검사한다.

### 3. 교정은 항상 고정 샘플 세트로 한다

샘플을 고정하지 않으면 매번 다른 기준으로 보정하게 된다. 한 글자, 단어, 문장 세 단계를 같이 유지한다.

### 4. 움직임과 씨앗값은 교정 중 끈다

교정 단계에서는 `animate`와 `seed`를 끈다. 움직임과 난수는 기준선 비교를 흐린다.

### 5. 실측과 시트로 비교한다

먼저 글꼴 이름, 모양과 재료, 짓는 방식, 바탕, CSS px와 화면 배율을 고정한다. 그린 뒤 `FontKku.fontInfo(host)`의 `loaded`, `layout`, `face`와 진단을 본다. `composition`은 선택이나 진단에 따라 생략될 수 있다. 현재 나누기는 바탕 요소의 `data-fy-vowel-depth`와 `data-fy-coda-depth`에서도 확인한다. `weightVariables`는 지금 그린 한글 획에 적용할 수 있는 페이지 변수다. `null`이면 재료가 정해질 때까지 기다리고, 빈 배열이면 글꼴의 원본이나 재료에서 굵기를 고친다.

- **읽힘**은 ‘국/극·과/괴·와/외·값/갑’처럼 작은 획이 갈리는 짝과 처음 보는 문장으로 확인한다. 먼저 16·24px에서 획이 붙거나 끊어진 글자를 찾고, 의도한 크기에서 다시 읽는다.
- **글꼴 구별**은 같은 바탕에서 같은 제목을 두 글꼴에 넣어 본다. ‘꽃길 산책’에선 ㅇ·ㅁ 장식이 드러나지 않고 ‘엄마 마음’에서는 반복된다. 이름을 가리고 한 색으로도 구별되는지와 실제 색·질감에서 구별되는지를 따로 적는다. 제목용은 글꼴별 권장 크기까지 키워 본다.
- **글줄**은 공백과 숫자, 영문이 섞인 문장으로 살핀다. ‘토요일 오후 3시 A동 앞’에서 글자 사이와 띄어쓰기, 숫자 굵기, 줄바꿈을 비교한다. 페이지의 `font-weight`만 바꿨을 때와 `--fy-font-weight`가 이미 지정된 경우를 구분한다.

#### 기기 글자 재료의 자리 실측

다음은 기기 글자의 상자를 완성 음절과 맞출 때의 절차다. 원소 획은 표준 잉크 상자와 획 좌표를, 그림 자소판은 칸 배율과 획 굵기를 먼저 본다.

1. **원본 실측** — `python scripts/glyph_measure.py [weight]`: 조합형 자모의 잉크
   경계 상자(bbox)를, `scripts/glyph_measure_stems.py`: 모음 세로획(stem)/가로획(bar) 위치를 잰다.
2. **목표 실측** — 같은 스크립트가 기기 글꼴 완성형(native) 음절의 잉크 좌표도 잰다 (네모꼴 목표 영역).
3. **아핀 변환 산출** — 자리별로 `소스 잉크 박스 → 목표 영역` 사상을 풀어
   top/left/size/scale을 계산한다. 이때 **DOM 세로 보정 상수**를 반영한다:
   자모 노드는 line-height:1 줄 상자에 배치되어 캔버스 `textBaseline='top'` 기준보다
   일정량 아래에 그려진다 — darwin/Apple SD Gothic Neo 스택 실측 +0.145em.
   이 상수는 글꼴 스택·플랫폼 종속이므로 스택을 바꾸면 다시 잰다.
4. **정량 비교** — `python scripts/glyph_ink_diff.py --font gothic`으로 도구의 표본 글자별 잉크 경계 상자 차이를 잰다. 같은 환경에서 교정 전후를 비교한다. `--assert-max 0.05`는 이 오차를 0.05em으로 제한하는 선택지다. 의도적으로 다른 글꼴도 있으므로 [검증 층](../../TESTING.md)의 통과 기준과 구분한다.
5. **시트 확인** — 검수 사이트에서 판을 고정해 비교한다. 별도 소스 환경에서는 `python scripts/glyph_compare.py <outdir>`로 이전 판·작업 사본·기기 완성형을 함께 볼 수 있다. 위치와 획의 뭉개짐, 오독 위험을 따로 적는다. 에이전트는 의견을 남기고 모양 채택은 사람이 결정한다.

아핀 변환 한 번으로 안 되는 자모(세로획 위치 편차, ᅮ 내림획 등)는 자모 레이어의 자모별 보정 패턴
(스킬 저작 문서 §2.6b)으로 흡수하고, 늘이는 비율이 1.4를 넘어야 하는 목표는
목표 쪽을 양보한다 — 획 굵기 불균형이 bbox 오차보다 눈에 먼저 띈다.

## 자리 변수 요약표

자리가 실제 노드에 쓰이는지는 [CSS 변수 정본](../../spec/css-variables.json)의 `slotContract.tokens`에서 `emitted`를 본다. 짜임별 자리 순서는 [표시 계획](../../spec/render-plan.json)과 런타임의 [배치표](framework-guide.md#배치표로-자리-확인하기)에서, 글꼴별 좌표와 크기는 해당 CSS에서 확인한다. [네모 고딕](../../profiles/gothic.css)은 합자모음과 겹받침을 둘 다 나누는 예다.

아래 표에서 자리는 노드의 `data-fy-pos` 값이다. **모음과 받침을 어떻게 나누는지부터 확인한다.** 예를 들어 ‘곽’의 ㅘ를 나누면 ㅗ와 ㅏ가 `mtl`과 `ttr`에, 하나로 쓰면 ㅘ가 `mtw`에 놓인다. 머리 음절로 합치면 ‘고’가 `hts`에 놓이고 ㅏ만 `ttr`에 남는다.

### 초성

| 자리 | 담당 구조 | 예시 |
| ---- | --------- | ---- |
| `t` | 가로모음·민글자 초성 | `오` / `우` / `그`의 ㅇ·ㄱ |
| `tlo` | 세로모음·민글자 초성 | `가` / `저` / `비`의 초성 |
| `tlc` | 세로모음·받침 글자 초성 | `한` / `장` / `읽`의 초성 |
| `tls` | 합자모음·민글자 초성 | `과` / `왜` / `외` / `의`의 초성 |
| `tt` | 가로모음·받침 글자 초성 | `울` / `늘` / `글`의 ㅇ·ㄴ·ㄱ |
| `ttl` | 합자모음·받침 글자 초성 | `왕` / `권` / `획`의 초성 |

### 머리 음절

모음 깊이(`--fy-vowel-depth`)가 `syllable`일 때 합자모음의 가로 부분과 초성을 한 음절로 그린다. 이때 초성과 가로 부분의 개별 자리를 쓰지 않는다.

| 자리 | 담당 구조 | 예시 |
| ---- | --------- | ---- |
| `hs` | 합자모음·민글자의 머리 | `과`의 고, `의`의 으 |
| `hts` | 합자모음·받침 글자의 머리 | `왕`의 오, `괆`의 고 |

### 중성

| 자리 | 담당 구조 | 예시 |
| ---- | --------- | ---- |
| `tro` | 세로모음·민글자 중성 | `가` / `저` / `비`의 ㅏ·ㅓ·ㅣ |
| `trc` | 세로모음·받침 글자 중성 | `한` / `장` / `읽`의 ㅏ·ㅣ |
| `trs` | 합자모음·민글자 세로 부분(tail) | `과` / `왜` / `외` / `의`의 세로 부분 |
| `ttr` | 합자모음·받침 글자 세로 부분(tail) | `왕` / `획`의 세로 부분 |
| `m` | 가로모음·민글자 중성 | `오` / `우` / `그`의 ㅗ·ㅜ·ㅡ |
| `ml` | 합자모음·민글자 가로 부분(base) | `과` / `왜` / `의`의 가로 부분 |
| `mt` | 가로모음·받침 글자 중성 | `울` / `늘` / `글`의 ㅜ·ㅡ |
| `mtl` | 합자모음·받침 글자 가로 부분(base) | `왕` / `권` / `획`의 가로 부분 |
| `mw` | 합자모음 전체·민글자 | `과`의 ㅘ, `의`의 ㅢ |
| `mtw` | 합자모음 전체·받침 글자 | `왕`의 ㅘ, `획`의 ㅚ |

### 종성

| 자리 | 담당 구조 | 예시 |
| ---- | --------- | ---- |
| `b` | 가로모음·홑받침 종성 | `울` / `늘` / `글`의 ㄹ·ㄴ |
| `brs` | 세로모음·홑받침 종성 | `장`의 ㅇ |
| `blr` | 세로모음·겹받침 왼쪽 | `밟` / `읽` / `닭`의 첫 받침 |
| `brd` | 세로모음·겹받침 오른쪽 | `밟`의 ㅂ, `닭`의 ㄱ |
| `bl` | 가로모음·겹받침 왼쪽 | `흙` / `긁`의 ㄹ |
| `br` | 가로모음·겹받침 오른쪽 | `흙` / `긁`의 ㄱ |
| `bbl` | 합자모음·겹받침 왼쪽 | `괆`의 ㄹ |
| `bbrs` | 합자모음·홑받침 종성 | `왕` / `획`의 ㅇ·ㄱ |
| `bbrd` | 합자모음·겹받침 오른쪽 | `괆`의 ㅁ |
| `brw` | 세로모음·겹받침 전체 | `읽`의 ㄺ |
| `bw` | 가로모음·겹받침 전체 | `흙`의 ㄺ |
| `bbw` | 합자모음·겹받침 전체 | `괆`의 ㄻ |

자리별로 `--fy-<token>-top`·`-left`·`-size`·`-scale-x`·`-scale-y`·`-rotate`·`-weight`·`-stroke`·`-clip`·`-dilate`를 지정한다. [문자 매핑](#문자로-자모-그리기-adr-032)에는 `-glyph-text`·`-glyph-candidate`도 있다. 자식 자리의 값이 없으면 부모 자리, 이어서 역할의 값을 쓴다. 이때 크기 비율도 대체한다. [서로 다른 범위의 보정을 합칠 때](shape-material-design.md#편집-범위-사다리)와 구분한다.

부모 자리는 자식과 역할이 같고 노드로 출력되지 않는다. 부모에서 한 번 조정하면 어떤 자식에 적용될지 정본의 `parent`·`role`로 확인한다.

| 구분 | 부모 자리와 자식 자리 |
| --- | --- |
| 초성과 머리 | `tc`(t·tt), `tl`(tlo·tlc·tls·ttl), `h`(hs·hts) |
| 중성 | `tr`(tro·trc), `mc`(m·mt), `mx`(mw·mtw), `xb`(ml·mtl), `xt`(trs·ttr) |
| 종성 | `bs`(b·brs·bbrs), `bx`(bw·brw·bbw), `xl`(bl·blr·bbl), `xr`(br·brd·bbrd) |

`blb`·`brb`는 예약, `bb`·`bbr`은 폐기 예정이므로 새 글꼴에서 선언하지 않는다. `node scripts/check_css_contract.js --check`로 검사하고 작업실의 자리 계약을 갱신할 때는 `--write`를 쓴다([ADR-007](../ADR/ADR-007-css-variable-registry-and-editor-codegen.md)).

## 추천 샘플 세트

### 최소 스모크 세트

**`가강읽 고곡흙 과왕괆`**을 같은 크기로 본다. 각 줄에서 모음 짜임을 고정하고 받침만 바꾼다.

| 모음 짜임 | 받침 없음 | 홑받침 | 겹받침 |
| --- | --- | --- | --- |
| 세로 `right` | 가 | 강 | 읽 |
| 가로 `bottom` | 고 | 곡 | 흙 |
| 합자 `split-right` | 과 | 왕 | 괆 |

이 아홉 글자에서 **모음**(`split`·`whole`·`syllable`)과 **받침**(`split`·`whole`)을 따로 선택해 여섯 조합을 보면 현재 쓰는 자리가 모두 나온다. 글꼴이 요청한 나누기를 지원하는지 `data-fy-vowel-depth`·`data-fy-coda-depth`로 확인한다. 이 표본은 자리 확인용이다. ‘밟’의 ㅂ이나 얇은 선의 뭉침처럼 자모마다 다른 문제는 아래 표본을 더 본다.

### 일반 글꼴 고위험 세트

- 낱글자: `오`, `의`, `울`, `왕`, `권`, `획`, `외`, `읽`, `없`, `닭`, `밟`, `흙`, `긁`
- 문장: `오늘의 서울은 따뜻하다`
- 문장: `왕과 권위를 획득하다`
- 문장: `외국어를 읽을 수 없다`
- 문장: `닭을 밟고 흙을 긁다`

### 그림 자소 글꼴 확인 세트

- `광화문 광장`
- `닭을 밟고 흙을 긁다`
- 자모 전 범위를 넓게 쓰는 짧은 단어 5~10개

## 작업 흐름 A. 새 CSS 글꼴 만들기

### 1. 가장 가까운 기존 글꼴을 고른다

- `sebul` 계열이면 `profiles/sebul.css`
- 일반 글꼴 계열이면 `profiles/gothic.css`

완전히 빈 파일에서 시작하지 말고, 가장 가까운 샘플을 복사해 이름만 먼저 바꾼다.

### 2. 바탕 요소 블록을 만든다

```css
@layer font-kku.font, font-kku.jamo, font-kku.context;

@layer font-kku.font {
  :where([data-fy-font="my-font"]) {
    --fy-font-id: my-font;
    --fy-contract: 2;
    --fy-material: system;
    --fy-expression-mode: general;
    --fy-glyph-width: 1em;
    --fy-glyph-height: 1.2em;
    --fy-word-gap: 0.28em;
    --fy-line-gap: 0.12em;
    --fy-space-width: 0.5em;
  }
}
```

첫 줄의 레이어 순서 선언과 메타데이터 세 값(`--fy-font-id`는 파일 이름과 같게)은 검사가 요구한다.

먼저 아래 값만 잡는다.

- `--fy-expression-mode`는 `sebeol` 또는 `general`로 쓴다. 옛 입력 `gothic`은 `general`로 정규화된다.
- `--fy-glyph-width`
- `--fy-glyph-height`
- `--fy-word-gap`
- `--fy-line-gap`
- `--fy-space-width`
- `--fy-font-weight` (기기 글자와 숫자·영문 등의 기본 굵기)
- `--fy-font-stroke` (필요할 때만, 글꼴 레벨 획 보상 기본값)

위 예제처럼 `--fy-font-ink-boxes`를 비우면 기기 글꼴의 조합용 자모가 그대로 나온다. 원소 획으로 시작하려면 `profiles/gothic.css`처럼 같은 블록에 `--fy-font-ink-boxes: standard`와 `--fy-font-face: element`를 선언하고 `--fy-font-element-width`를 정한다. 이 단계에서는 세부 자리 덮어쓰기를 넣지 않는다.

### 3. 역할 기본값을 만든다

바탕 요소 블록에 역할 변수(`--fy-choseong-*`, `--fy-jung-main-*`, `--fy-jong-main-*` 등)로 공통 기준선을 넣는다. 자리 값이 없으면 부모 자리를 거쳐 역할 값으로 대체된다. 전체 스타일 방향은 이 단계에서 정한다.

예:

- 초성을 조금 작게 할지
- 중성을 더 세워 둘지
- 종성을 더 낮고 좁게 둘지

### 4. 짜임별 자리를 맞춘다

이제 세로모음(`right`), 가로모음(`bottom`), 합자모음(`split-right`), 겹받침(`double coda`)처럼 실제로 깨지는 짜임을 순서대로 맞춘다.

권장 순서:

1. `right:none`
2. `right:single`
3. `bottom:none`
4. `bottom:single`
5. `split-right:none`
6. `split-right:single`
7. `right:double`, `bottom:double`, `split-right:double`

처음부터 겹받침(`double`)이나 문장 보정으로 들어가면 기준선이 흔들린다.

### 5. 묶음 상자를 마지막에 조정한다

복합 중성(`jungseong-cluster`)과 겹받침(`jongseong-cluster`)은 전체 결속을 바꾸므로 초반에 크게 만지지 않는다. 자리가 어느 정도 잡힌 뒤 광학 상자를 살짝 압축하거나 이동한다.

## 작업 흐름 B. 기존 글꼴 교정하기

### 1. 문제를 짜임으로 다시 적는다

막연히 "이상하다"가 아니라 아래 형태로 적는다.

- `split-right:none`에서 초성과 세로 부분(tail) 간격이 넓다
- `split-right:single`에서 종성이 떠 보인다
- `right:none`의 `ㅣ` 계열이 너무 오른쪽이다
- 문장 줄에서 `word gap`이 넓어 문장 폭이 길다

### 2. 문제를 한 단계만 고친다

한 번에 아래 항목 중 하나만 건드린다.

- 공통 폭/높이
- 특정 자리
- 특정 묶음
- 특정 자모(자모 레이어) 또는 이웃 조건(문맥 레이어)

여러 층을 한 번에 고치면 회귀 원인을 모르게 된다.

### 3. 낱글자와 문장을 같이 본다

`오`, `의`, `왕` 같은 낱글자가 좋아 보여도 문장 `오늘의 서울은 따뜻하다`에서 리듬이 깨지면 실패다. 반대로 문장만 맞추다 낱글자가 망가지면 재사용성이 떨어진다.

## 작업 흐름 C. 그림 자소 글꼴 만들기

### 1. 입력 형태를 고른다

- 기본 제공 SVG의 획과 질감을 고치려면 [그림 자소 글꼴](./image-sprite-fonts.md)에서 해당 생성기와 원본을 찾는다. `node scripts/build_jamo_svg.js --check`와 `node scripts/build_derived_fonts.js --check`로 자소판과 파생 CSS가 맞는지 확인한다.
- 자모 그림 폴더 또는 글꼴 파일에서 PNG를 만들 때는 아래 `build_sprite.py` 경로를 쓴다.

### 2. 자소판을 만든다

```bash
python3 scripts/build_sprite.py --from-dir ./glyphs --out my-sprite.png --css-out my-sprite.css --report-out my-sprite.json --font-name my-sprite --scale 1 --scale 2
python3 scripts/build_sprite.py --from-font /path/to/font.ttf --out my-sprite.png --css-out my-sprite.css --font-name my-sprite
```

### 3. 생성된 CSS를 기준선으로 삼는다

`build_sprite.py`는 `/* BEGIN GENERATED: scripts/build_sprite.py … */`와 `/* END GENERATED: scripts/build_sprite.py */` 사이만 다시 쓴다. 적합 결과나 자모·문맥 보정은 이 구간 밖의 레이어 블록에 두면 재생성 때 보존된다. 마커가 없는 기존 파일은 덮어쓰지 않고 실패한다.

생성 구간은 손으로 크게 갈아엎지 말고, 아래만 우선 점검한다.

- 메타데이터(`--fy-font-id`, `--fy-contract: 2`, `--fy-material: sprite`)
- `--fy-sprite-url` — 자소판 경로(`url(...)`, 글꼴 파일 기준 상대 경로). 다중 배율은 `--fy-sprite-url-2x`/`-3x`와 `--fy-sprite-image: image-set(...)`
- `--fy-sprite-cols`, `--fy-sprite-rows` — 자소판 격자. `--fy-sprite-cell`은 기본 `1em`이라 보통 선언하지 않는다
- `--fy-sprite-kinds` — 자소판에 칸이 있는 자모 종류. 겹받침 행이 없으면 `consonant vowel`이라 통짜 겹받침은 글꼴 문자로 대신 그린다
- 종류·자리별 `--fy-sprite-row` — 자소판은 코어의 그림 자소 재료 규칙이 칠하고, 글꼴 규칙은 행 번호만 바꾼다. 글꼴이 `background*`·`filter`·칸 크기를 직접 선언하면 검사가 거부한다
- CSS 상단 해시 주석과 `my-sprite.json` 보고서

`--from-dir` 경로는 일부만 그린 상태여도 동작한다. 빠진 PNG는 투명 칸으로 채워지고 `report-out` JSON에 누락 목록이 남는다. 마감 시점에는 `--fail-on-missing`으로 닫는다.

### 4. 그림 자소 전용 회귀를 본다

아래 현상은 그림 자소 쪽 문제일 가능성이 높다.

- 모든 자모가 한 칸씩 밀려 보임
- 초성/중성/종성 행이 뒤바뀜
- 특정 종성만 비어 보임
- PNG는 맞는데 바탕 요소 크기에 비례해 확대되지 않음

## 데모 페이지 사용 순서

아래 네 페이지는 사이트 저장소의 `src/`에 있고, 공개판은 `https://font.tty.link/<파일 이름>`이다. 이 저장소의 `tests/fixtures/runtime/basic-text.html`·`shape-comparison.html`은 같은 이름의 회귀용 최소 견본일 뿐 아래 기능을 갖추지 않는다.

### 기본 글 — `src/basic-text.html`

- 기본 비교용(기본 글). `sebul` / `gothic` 두 글꼴과 플랫폼 한글 글꼴의 완성형(native) 문장을 같은 문장에 나란히 올려 새 CSS 글꼴의 첫 인상을 확인한다.
- 구조 스트레스, 혼합 콘텐츠, 크기별 샘플까지 한 페이지에서 본다.

### 짜임 비교 — `src/shape-comparison.html`

- 일반 글꼴(`general`) 교정의 기준 페이지(짜임 비교).
- 낱글자를 짜임 계열(`right` / `bottom` / `split-right`)로 묶어 `sebul` / `gothic`과 플랫폼 완성형(native) 기준을 같이 본다.
- 문제 글자 살펴보기(외/읽/없/닭/밟/흙/긁)와 `layout bucket + layout` 카탈로그 표를 제공한다.

### 놀이터 — `src/api-studio.html`

- 글꼴(`font`), 크기(`size`), 줄바꿈 단위(`wrap-unit`), 움직임(`animate`)을 빠르게 바꿔 보는 실험 페이지(놀이터).
- DOM 미리보기, `renderText()` 2줄 평문 출력, `createTextModel()` JSON을 같은 입력으로 나란히 본다.
- 정식 회귀 기준보다는 탐색용이며, 평문 구조 검증 경로를 여기서 같이 처리한다.

### 그림 자소 보기 — `src/sprite-demo.html`

- 그림 자소 글꼴 전용 확인 페이지(그림 자소 보기).
- 기기 글꼴 기반 결과와 나란히 비교.

## AI 에이전트 작업 규칙

개발 저장소에서 검수 사이트가 떠 있으면 `skills/font-kku/references/devsite.md`에 설명한 API·CLI를 쓴다. 비교만 할 때는 `sheet`에 판을 지정한다. 글꼴을 편집할 때는 세션에서 시트를 남긴 뒤 미리 적용하고, 실제 적용 뒤 다시 감사한다. 의견과 사람 판정을 나눠 기록한다.

### 1. 먼저 기준 글꼴과 비범위를 적는다

에이전트는 작업 시작 전에 아래를 명시해야 한다.

- 대상 글꼴 이름
- `sebeol` / `general` 중 어떤 모드인지
- CSS 글꼴 / 그림 자소 중 어느 경로인지
- 이번 라운드에서 손대지 않을 범위

### 2. JS 수정은 예외로 취급한다

시각 조정 요청인데 바로 `font-kku.js`를 수정하면 안 된다. `data-fy-*` 계약이 정말 부족한 경우에만 런타임 변경을 제안한다.

### 3. 고정 샘플 세트를 먼저 확보한다

에이전트는 적어도 아래 둘 중 하나를 먼저 고정해야 한다.

- 최소 스모크 세트
- 일반 글꼴 고위험 세트

샘플 없이 조정을 시작하지 않는다.

### 4. 낮은 레벨부터 조정한다

권장 순서:

1. 바탕 요소 폭/높이/간격
2. 자리 변수
3. 묶음 변수
4. 짜임 선택자
5. 문맥·자모 선택자

### 5. 검증까지 마친다

수정할 때마다 `npm run verify:fast`와 대상 스모크를 실행한다. 아래는 글꼴 배치와 꾸밈·자소판을 함께 본 예다. 고친 경로에 맞춰 `-k`를 좁힌다.

```bash
FONT_KKU_JOBS=1 .venv/bin/python -m pytest tests/test_playwright_smoke.py -n 1 -q \
  -k 'server-basic-text or server-shape-comparison or server-look-paint or server-sprite-jamo-gaps'
```

큰 변경을 합칠 때 `npm run verify`로 일상 검증을 한 번 마친다. 공개 전에는 `npm run verify:release`로 공개 층까지 확인한다. [검증 방법](../../TESTING.md)에서 각 층의 범위와 브라우저를 확인한다.

### 6. 공개 계약이 바뀌면 문서도 함께 맞춘다

새 글꼴을 공개 샘플로 올리거나, 저작 계약을 바꾸거나, 검증 경로를 바꾸면 README 또는 관련 아키텍처 문서를 함께 갱신한다.

## 검증 점검표

### CSS 글꼴

- 새 CSS 파일이 `font-kku.css` 계약 위에서만 동작한다(런타임 JS 수정 없음).
- `node scripts/check_css_contract.js --check` 통과 — 글꼴 계약 v2 검사(`authoring/font-kku-lint.js`, 문법 정본 [ADR-008 §9](../ADR/ADR-008-font-contract-v2.md): 레이어 순서 선언과 레이어 밖 규칙·중첩·`!important`, 모든 선택자의 소문자 적용 범위(scope), 선택자로 판정한 레이어 = 레벨, 속성 허용 목록, 글꼴이 선언하면 안 되는 변수(레지스트리 `declaredBy`가 page·runtime·core)와 변수 범위(scope), 레지스트리 type과 길이 변수의 단위 없는 `0`, 상대 자산, 메타데이터(그림 자소 글꼴은 `--fy-sprite-url`·`--fy-sprite-kinds`까지))와 `profiles/*.css`·`spec/fonts.json`의 양방향 대응(목록에 없는 글꼴 파일·`@import` 외 내용이 있는 별칭 파일 거부)을 검사한다.
- `animate`와 `seed` 없이 기준선 비교가 된다.
- 고정 샘플 세트(최소 스모크 세트 또는 일반 글꼴 고위험 세트)를 **교정 전/후 같은 페이지·같은 크기로 스크린샷을 찍어 나란히 비교**한다. 낱글자 한 장 + 문장 한 장, 총 2장 이상이 기본이다.
- [검증 순서](#5-검증까지-마친다)에 따라 대상 스모크와 해당 검증 층을 통과한다.

### 그림 자소 글꼴

- 자소판 생성 스크립트의 입력 경로와 인자가 작업 로그에 재현 가능한 형태로 남아 있다.
- 그림 자소 행과 열이 해당 자소판의 계약과 맞다(코어 재료 규칙의 위치 계산식 하나 + 글꼴의 종류·자리·문맥 규칙의 `--fy-sprite-row`, 자소판과 맞는 `--fy-sprite-rows`·`--fy-sprite-kinds`).
- `sprite-example`처럼 모음을 나눠 그리는 자소판에서는 `COMPOSITION_SPLIT_UNSUPPORTED`가 뜰 수 있다. 자소판은 나누기 맞춤을 지원하지 않는다. 진단과 실제 누락을 구분하려면 ‘광·꽉·읽·값’을 열어 칸과 자모별 출력을 확인한다.
- 같은 문장을 작은 글씨와 권장 제목 크기에서 확인한다. 획 끝 장식이나 질감이 크기에 따라 바뀌는 SVG는 `detail`·`small` 경계 양쪽도 살핀다. 서버에서 칸별로 불러온 경우와 로컬 파일로 자소판 전체를 쓴 경우를 구분한다. 소스 저장소의 `skills/font-kku/references/legibility.md`에서 다루는 오독 감사는 장식이 다른 획처럼 보일 수 있는 자리를 짚는다.
- 그림 자소 보기(사이트 저장소의 `src/sprite-demo.html`, 공개판 `https://font.tty.link/sprite-demo.html`)에서 기기 글꼴 기준 결과와 나란히 비교한 스크린샷을 남긴다.

### 런타임 계약을 건드렸을 때

- `node --check font-kku.js` 통과.
- [검증 순서](#5-검증까지-마친다)에 따라 대상 스모크와 해당 검증 층을 통과한다.
- `프레임워크 안내` 또는 `브라우저 런타임 설계`의 해당 절을 같은 작업에서 갱신.

## 흔한 실패 패턴

- **문장보다 낱글자만 맞춘다**
  - 결과: 문장 리듬이 무너진다.
- **자리가 아니라 선택자부터 늘린다**
  - 결과: CSS가 빠르게 복잡해지고 회귀가 어려워진다.
- **누적을 기대하고 같은 변수를 두 레벨에서 쓴다**
  - 결과: 뒤 레이어 값이 앞 값을 대체한다. 문맥 보정은 `--fy-ctx-*`, 자모 보정은 `--fy-jamo-*`로 분리한다.
- **자모 규칙을 글꼴 레이어에 둔다**
  - 결과: 검사는 통과하지만 같은 레이어의 자리 단위 노드 규칙(`[data-fy-pos]`, 그림 자소 행 선택)과의 우선순위가 특이도·파일 순서에 다시 의존한다. `[data-jamo]`·`[data-jamo-base]` 규칙은 `font-kku.jamo`, `:has()` 규칙은 `font-kku.context`에 둔다.
- **합자모음 짜임(`split-right`)을 초반에 크게 건드린다**
  - 결과: 다른 짜임 기준선이 같이 흔들린다.
- **교정 중 움직임·씨앗값을 켠다**
  - 결과: 시각 비교가 불안정해진다.
- **그림 자소 문제를 DOM 문제로 오해한다**
  - 결과: 런타임을 잘못 수정하게 된다.

## 권장 완료 정의

새 글꼴이나 교정 라운드는 아래를 만족하면 닫는다.

- 어떤 샘플 세트를 기준으로 맞췄는지 문서나 작업 로그에 남아 있다.
- 고친 짜임이 명확히 적혀 있다.
- 회귀 확인 대상 페이지와 명령이 남아 있다.
- 다음 사람이 같은 기준으로 다시 비교할 수 있다.

### 작업 로그 양식

다음 사람이 같은 조건으로 재현할 수 있게 작업 기록에 판과 글꼴, 비교 방법, 남은 판단을 함께 적는다. 변경 이력에는 사용자에게 달라진 결과만 요약한다.

```text
대상 font: <name>          # 예: gothic
경로: <css-driven|sprite>   # 예: css-driven
모드: <sebeol|general>      # --fy-expression-mode 값
기준 샘플 세트: <name>      # 예: 일반 글꼴 고위험 세트 (단일 glyph 13개 + 문장 4개)
건드린 topology: <list>     # 예: split-right:none, split-right:single
건드린 slot/cluster: <list> # 예: ttl, ttr, mtl, --fy-jung-cluster-closed-*
건드리지 않은 범위: <list>  # 예: right:double, sprite 경로, runtime JS
비교 방식: <방법>           # 예: shape-comparison.html 교정 전/후 32px·48px 스크린샷 2장
verify: <commands>          # 예: verify:fast와 server-shape-comparison 통과
후속 이슈: <list or none>
```

## 문자로 자모 그리기 (ADR-032)

한글의 의미 구조를 유지하면서 그리는 글자만 바꾼다. 현재 구현은 브라우저 런타임 전용이며, 원문 선택·복사는 한글로 남는다. 기존 글꼴 파일의 레이어·범위 안에서 직접 쓴다.

```css
@layer font-kku.jamo {
  :where([data-fy-font="my-font"]) [data-sprite-jamo="ㅇ"] {
    --fy-jamo-glyph-text: "O";
  }
  :where([data-fy-font="my-font"]) [data-sprite-jamo="ㅣ"] {
    --fy-jamo-glyph-text: "|";
  }
}
```

`data-sprite-jamo="ㅇ"`는 초성·받침의 ㅇ을 함께 고른다. `data-jamo`는 첫가끝 문자이므로 같은 선택자가 아니다. CSS를 바꾼 뒤 `FontKku.refreshAll(host)`를 호출한다. 매핑을 끄려면 해당 선언을 지우거나 더 높은 범위에 `none`을 쓴다. `"none"`은 문자 재료로 해석된다.

직접 문자열의 우선순위는 페이지 `--fy-glyph-text` → `--fy-tune-glyph-text` → `--fy-syl-glyph-text` → `--fy-ctx-glyph-text` → `--fy-case-glyph-text` → `--fy-jamo-glyph-text` → 자리/부모 자리/역할 `--fy-<이름>-glyph-text` → `--fy-font-glyph-text`다. 후보 ID 변수는 같은 위치의 `glyph-candidate`이며 같은 단계에서는 후보가 직접 문자열보다 우선한다. `--fy-face-glyph`와 맞춤 수치는 런타임 결과이므로 저작하지 않는다.

여러 후보·잠금·조립식 재사용은 디자인 2.0의 기존 `font` 원본에 `glyphs`를 지정한다. [ADR-032 §12](../ADR/ADR-032-hangul-structure-and-materials.md#12-h3-구현-계약-2026-10-18)의 실제 JSON 예제를 따른다. 작업실 디자인 페이지의 문자 매핑 칸에서 후보를 바꾸고, 준비된 원형 8·기본 24·확장 40과 빠진 자모를 확인한다. 후보 변주는 `jamo-seeds`를 켰을 때만 동작하며 `seed="auto"`만으로 켜지지 않는다. 잠금은 변주에도 선택한 후보를 유지한다.

문자는 그대로 놓지 않고 자모 획을 닮게 고쳐 놓는다(2026-10-18). 곧은 획 하나를 맡은 글자(ㅡ·ㅣ·짧은 획·빗금)는 그 획 방향으로 돌려 길이를 획 길이에, 글자의 획 두께를 글꼴의 획 굵기에 맞춘다 — `1`의 깃처럼 획 밖으로 나온 모양은 같은 비로 남는다. 점 `·`은 짧은 획이 된다. 가로·세로 마디로 된 자모(ㄱ·ㄴ·ㄷ·ㅁ…)는 글자를 마디 줄에서 잘라 마디는 획 굵기로, 그 사이만 늘인다 — `¬`가 가로·세로 굵기가 같은 ㄱ이 된다. 동그라미(ㅇ)는 통째로 쓸 때 글자 비율을 지켜(`O`·`0`·`o`가 달라 보인다), 조립식 조각일 때는 자리에 맞춰 늘인다. 글꼴 이름에 일반 글꼴 낱말(`sans-serif`·`serif`·`monospace` 등)을 그대로 쓸 수 있다.

문자 매핑은 기존 기기 글꼴 잉크 맞춤과 글자 칠을 사용한다. 글꼴 굵기·자모 위치·크기·회전을 조정할 수 있지만 통짜 O의 획을 원소처럼 직접 편집하거나 획 단위로 그리는 움직임을 만들지는 않는다. 실제 처리와 실패 이유는 `FontKku.fontInfo(host).glyphMapping`으로 확인한다. 머리 음절·고정 배치 통짜 합자 모음·지원하지 않는 글꼴 설정은 원래 한글과 진단을 유지한다. CSS만으로 가상 조립 잎을 선택하는 확장은 후속 작업이다.

JS 없는 정적 HTML에서는 위 저작 변수를 그림으로 바꾸지 않고 원래 한글을 표시한다. 디자인 JSON·프로젝트·묶음은 후보를 보존하지만 글꼴 파일 내보내기는 문자 매핑을 아직 지원하지 않아 명시적으로 거부한다. 기존 1.x 디자인은 계속 읽으며, 매핑을 추가한 디자인만 2.0으로 저장한다.

## Change Log
- 2026-12-27에 모음과 받침을 합칠 때의 자리와 머리 음절, 아홉 짜임을 모두 넣은 교정 문구를 보완했다.
- 2026-12-26 재료·모양별 저작 경로, 같은 글에서 읽힘과 글꼴 구별을 따로 보는 방법, 대상 스모크와 검증 층을 보완했다.
- 2026-10-31: 머리말을 공통 형식으로. CSS 글꼴의 재료를 원소 기본(ADR-024)으로 고침, 표현 방식과 글꼴 모양(ADR-030)의 관계를 적음, 레벨에 같은 짜임·이 글자만과 `font-kku.tune` 추가, 문자 매핑 우선순위에 `--fy-syl-*`·`--fy-case-*` 추가(ADR-035), Change Log를 문서 끝으로 옮김(PLAN-DOCS-001)

- 2026-10-17: ADR-029 뒤 경로 정리 — 데모 페이지는 사이트 저장소 `src/`, 로컬 확인은 `tests/fixtures/runtime/`·`studio/index.html`, 스모크 경로 모드(직접 실행 `--mode both`, pytest 기본 서버)
- 2026-09-27: 계약 정규화 — 모든 자리 접미사(scale 포함)가 자리 → 부모 자리 → 역할 대체 체인, 자리 접미사에 rotate·clip·dilate 추가, 부모 자리 트리 완성(`tc`/`mc`/`mx`/`xb`/`xt`/`bs`/`bx`/`xl`/`xr`), `--fy-clip`·`--fy-sprite-filter`는 페이지 전용, 검사에 `spec/fonts.json` 역방향 대조 추가
- 2026-09-25: 그림 자소 재료 코어화(ADR-008 §5) 반영 — 생성 CSS 점검 항목을 `--fy-sprite-*` 변수로 교체, 검사의 그림 자소 재료 속성·자소판 변수 항목 추가
- 2026-09-24: 글꼴 계약 v2(ADR-008) 반영 — 레이어·레벨 작업 순서, 바탕 요소 블록 메타데이터, 자리 weight/stroke, 그림 자소 `--fy-sprite-row`와 생성 마커, v2 검사 항목
- 2026-07-10: TRK-032 CSS 변수 레지스트리, active/reserved/deprecated 자리 상태와 계약 검사 명령 반영
- 2026-04-19: 사용자와 AI 에이전트를 위한 글꼴 제작/교정 상세 안내 초안 추가
- 2026-04-19: 에이전트 활용도 보강 — 용어 요약, 자리 변수 요약표, `data-fy-*` 계약 참조 위치, 데모 로컬 서버 명령, `--fy-expression-mode` 허용 값 단언, 글꼴 별칭 분류, 검증 기준을 스크린샷 비교 절차로 구체화, 작업 로그 양식 추가
