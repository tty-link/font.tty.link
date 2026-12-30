# 언어 공통 렌더 계약과 사용자 글꼴

> 상태: 현행 · 관련 결정: [ADR-004](../ADR/ADR-004-sidecar-contract-canonicalization.md)·[ADR-020](../ADR/ADR-020-rendering-boundaries-and-recovery.md)·[ADR-027](../ADR/ADR-027-static-element-face.md)·[ADR-028](../ADR/ADR-028-sebeol-cases-and-jikgyeol.md)·[ADR-030](../ADR/ADR-030-one-engine-glyph-shapes.md)·[ADR-034](../ADR/ADR-034-composition-modes.md)
>
> 요약: 브라우저 런타임과 네 언어 정적 렌더러(Python·Go·Rust·Ruby)가 함께 지키는 렌더 계약 — 정본 명세, Unicode 정책, 글꼴을 밝히지 않은 호출의 세벌식과 원소 획, 짓는 방식, 호출별 사용자 글꼴, 검증.

## 정본과 경계

- [capabilities.json](../../spec/capabilities.json): 구현별 정규화·분절·출력·사용자 글꼴 지원 범위.
- [render-plan.json](../../spec/render-plan.json): 음절 나누기와 topology를 최종 표시 자리로 합성하는 정책.
- [tables.json](../../spec/tables.json): 한글·배치·Unicode 범위 표.
- [html-cases.json](../../spec/html-cases.json): 브라우저 DOM 구조와 정적 HTML의 검증 표본.
- layout-profiles.json(저장소 전용 `spec/layout-profiles.json`): 글꼴 모양(배치 프로파일) 표. 글꼴을 밝히지 않은 호출의 기본 모양과 짜임별 모양 값(`stamps` — 이름은 예전 '역할 도장'에서 왔다, [아래](#기본-배치세벌식)).
- `spec/element-layer.json`(저장소에만 있고 npm 꾸러미에는 싣지 않는다): 기본 배치의 원소 획 층 런타임 정답(ADR-027). 생성기 원소 획 표와 네 언어 원소 출력이 대조한다.

렌더 파이프라인은 텍스트 정규화/분절 → TextModel → 깊이·topology별 표시 계획 → DOM/HTML 출력이다.
생성기가 기본 placement와 두 깊이축의 override를 합성한다. JS와 네 언어 출력기는 생성된 최종
slot 배열을 읽어 head 합성, 모음 분리, 겹받침 분리 여부를 판단한다. 원문과 논리 자모는 유지한다.
HTML escaping과 실제 DOM/문자열 출력은 각 구현의 책임이며 평문 모드는 고유한 2줄 격자를 쓴다.

### 표시 계획이 공유하는 것

계획의 키는 `vowelDepth:codaDepth`이고 각 키 아래 topology 9종의 `head`·`choseong`·`jungseong`·`jongseong` 자리 배열이 있다. 3개 모음 깊이 × 2개 받침 깊이로 총 54개 행을 생성한다. 예를 들어 합자모음에서 `syllable` 깊이는 head 자리를 만들고 초성 자리를 비우며 중성 tail 한 자리를 남긴다. `split`은 초성과 두 중성 자리를 사용한다. 겹받침의 `split`/`whole`도 최종 종성 자리 수 2/1로 결정된다.

| 책임 | 구현 위치 |
|---|---|
| 기본 placement와 깊이축 override의 합성 | `spec/render-plan.json` + 생성기 한 곳 |
| 자모·cluster의 `data-fy-role` 값 | 명세의 `emission`에서 생성한 `RENDER_ROLES` 상당의 언어별 상수 |
| head/분리/통짜 선택 | 각 출력기가 생성된 자리 배열의 유무·개수를 읽음 |
| 원문 정규화·분절과 텍스트 모델 | 각 언어 구현, 아래 Unicode 지원 범위 적용 |
| 선택한 자모 텍스트와 합자의 실제 생성 | 각 언어 구현의 표 조회·유니코드 수식 |
| HTML escaping, DOM/문자열 직렬화, CSS 읽기 | 각 언어 출력기 |
| 평문의 2줄 격자·간격·열 폭 | 별도 평문 출력기, [평문 모드 설계](./text-mode-design.md) |

`emission`의 source/condition은 출력기들이 지원하는 제한된 선택 어휘다. 생성기는 이 어휘와 역할 값을 검증하므로 지원하지 않는 선택식을 명세에 넣으면 생성을 거부한다. 역할 값과 배치 변경은 공통 생성 경로를 따르고, 새로운 자모 선택 연산은 명세와 네 언어·JS 구현을 함께 확장한다. 범용 식 인터프리터나 모든 출력 코드의 자동 생성까지 제공하는 구조는 아니다.

정본을 바꾸면 생성물 목록(`scripts/generated-outputs.json`)의 차례대로 다시 쓰고 검사한다. 생성기와 차례(미러 → spec 사례 → 미러 다시)는 목록 한 곳에 있다.

```sh
python3 scripts/regen.py --write                 # 목록 차례대로 다시 쓰기(브라우저·승인 항목 빼고)
python3 scripts/regen.py --check                 # 빠른 층 'Generated outputs' 단계와 같다
python3 scripts/regen.py --write --only html-cases   # 브라우저가 드는 항목은 이름을 주어 따로
```

배치 프로파일(`spec/layout-profiles.json`)을 바꾸면 목록의 `layout-profiles` 뒤 항목(미러·spec 사례)과 `html-cases`(글꼴을 밝히지 않은 사례)를 함께 다시 쓴다.

`--check`는 생성물 어긋남을 실패로 처리한다. 생성 블록을 손으로 수정하지 않는다. `generate_spec_cases.js`는 authored placement를 기존 명세에서 보존하여, 아직 생성하지 않은 명세 편집을 이전 런타임 값으로 덮어쓰지 않는다. Unicode 판을 바꿀 때는 `generate_spec_cases.js --refresh-unicode`로 표를 명시적으로 갱신하고 capability의 Unicode 판도 맞춘 뒤 위 생성·검증을 수행한다.

## 지원 옵션의 기계 계약

[명세](../../spec/capabilities.json)의 `implementations.<언어>.htmlOptions.modes`에는 네 정적 렌더러가 받는 `static`·`fragment`·`handoff`가 있다. `static`은 CSS가 든 문서다. 나머지 둘은 페이지가 따로 CSS를 싣는 요소다. [웹에서 이어 그리는 선택](#브라우저에서-처음-고른-방식으로-그리기)이 다르다.

`spec/capabilities.json`의 `implementations.<언어>.htmlOptions`는 지원하는 모음·받침 나누기, 기본/이름 있는 글꼴의 재료를 구조화한다. 네 언어의 spec 시험이 명세의 모든 나누기 × 재료 조합을 호출하고 실제 바탕 요소와 획 출력, 지원하지 않는 조합의 오류를 확인한다. 0.1.8의 `composition.handoff`에는 웹에서 직접 고른 나누기를 복원하는 출력 방식과 내부 전달용 이름이 있다. 지원 여부는 시각 교정 완료를 뜻하지 않는다(`quality: font-and-size-dependent`).

## Unicode 정책

숫자(`N*`)·문장부호(`P*`) 분류는 `tables.json`의 고정된 Unicode 범위를 사용한다. 따라서
기기의 Unicode 버전이 달라도 같은 단일 코드포인트는 같은 `data-glyph-kind`를 받는다.
명세에 없는 미래 문자는 명세를 갱신하기 전까지 symbol이다. ASCII latin과 완성형 한글의
분류는 기존대로 유지하며, 여러 코드포인트로 이뤄진 grapheme은 단일 문자로 분해하지 않는다.

정규화와 분절 전체가 모든 환경에서 같다는 의미는 아니다.

| 구현 | 정규화 | 분절 |
|---|---|---|
| JS | 엔진 NFC | Intl.Segmenter, 없으면 코드포인트 |
| Python | Python Unicode 데이터의 NFC | 공통 명세 UAX #29 표 |
| Go·Rust | 한글 NFC 합성, 그 밖의 정준 조합은 보존 | 공통 명세 UAX #29 표 |
| Ruby | 엔진 NFC | 엔진 grapheme 분절, 구형 Unicode의 GB9c 제한 |

지원 Unicode 판과 정규화·분절이 일치하는 입력 범위에서 언어 간 출력 동등성을 검증한다. 예를 들어 Go/Rust의 `e` + U+0301은 일반 NFC를 적용하지 않아 평문에서 `ｅ́`가 되고, 전체 NFC를 적용한 JS/Python은 `é`로 출력한다. 구형 Ruby의 Indic conjunct 분절 차이도 테스트에서 known gap으로 고정한다. glyph 분류가 고정됐다는 사실만으로 임의 Unicode 문자열의 전체 출력이 같다고 가정하면 안 된다. 남은 정규화/분절 차이는
후속 큐(저장소 전용 `TODO_LIST.md`)와 capability 명세에 명시한다.

## 기본 배치(세벌식)

브라우저 런타임처럼 네 언어 정적 렌더러도 글꼴을 밝히지 않은 호출을 기본 글꼴 모양 `sebul-cases-v1`(세벌식, 짜임 고정 `case-fixed`,
[ADR-028](../ADR/ADR-028-sebeol-cases-and-jikgyeol.md))로 그린다. 그리는 값은 함께 싣는 코어 CSS의 모양 값 규칙이 정한다([ADR-030](../ADR/ADR-030-one-engine-glyph-shapes.md) — 원소 출력의 틀은 [ADR-026](../ADR/ADR-026-sebul-fixed-layout.md)·[ADR-027](../ADR/ADR-027-static-element-face.md)에서 왔다).
이름만 주어 고를 수 있는 내장 글꼴은 `sebul`과 `gothic`이다. 직결식은 [사용자 글꼴](#호출별-사용자-글꼴)에 `jikgyeol.css`를 넘기면 `sebul-fixed-v1`의 자리로 그릴 수 있다. 이때는 기기 글꼴 글자를 쓴다. `generate_sidecar_tables.js`가 정본의 모양 값 표(`stamps`)를 런타임이 쓰는
문자열 그대로(JS `String()` + 단위) 네 언어 미러에 싣는다 — 렌더러는 이 표를 원소 획 열쇠와 그림 문맥을 고르는 데 쓴다. 언어마다 수를 다시 서식하지 않으므로 값이 바이트 단위로 같다.

| 언어 | 글꼴을 밝히지 않은 호출 | 그림 옵션(face, [ADR-027](../ADR/ADR-027-static-element-face.md)) |
|---|---|---|
| Python | `render_html(text)`, `font=None`, `font=""` | `face=None`·`""`(자동)·`"element"`·`"device"` |
| Ruby | `FontKku.render_html(text)`, `font: nil`, `font: ""` | `face: nil`·`""`(자동)·`"element"`·`"device"` (문자열만) |
| Go | `WithFont` 없음, `WithFont("")` | `WithFace("")`(자동, 기본)·`WithFace("element")`·`WithFace("device")` |
| Rust | `font: ""` — `HtmlOptions::default()`, `render_html(text, "", ..)` | `HtmlOptions.face`: `""`(자동, 기본)·`"element"`·`"device"` |

- **글꼴을 밝히지 않은 호출**은 `FontDefinition`이 없고 이름을 생략하거나 빈 문자열 또는 `auto`를 준 경우다. `auto`는 앞뒤 공백과 ASCII 대소문자를 무시한다. 이때 `font` 속성은 사용자가 적은 대로 남긴다. 공백만 있는 이름과 별칭 `default`·`classic`은 `sebul`을 밝힌 것으로 취급하므로 네모꼴이다. `FontDefinition`은 항상 이름을 밝힌 호출이다.
- **글꼴은 기본 글꼴 `sebul`이다.** `data-fy-font`·`data-fy-profile`·`data-font`·`data-profile`이 `sebul`이고, static
  문서는 지금처럼 `font-kku.css` + `sebul.css`를 싣는다.
- **나누기는 깊이 인자(`jamo_depth`·`vowel_depth`·`coda_depth`, longhand가 이긴다)를 따르고, 없으면 프로파일 깊이(합자 모음
  `split`, 겹받침 `whole`)다**([ADR-030](../ADR/ADR-030-one-engine-glyph-shapes.md) §4, 2026-10-17 — 그 전에는 인자를 검사만 하고
  무시했다). 런타임이 페이지 깊이 변수를 따르는 것과 같다. 정적 출력에는 글꼴 CSS의 tune 계층 나누기가 없다(기본 글꼴 sebul은 고정
  모양의 나누기를 정하지 않는다). 기본은 합자 모음 두 조각의 `jungseong-cluster`, 겹받침 통짜 `jongseong` 하나다. 새 나누기의
  노드도 모양 값을 받는다 — 통짜 모음(`whole`, 노드 하나), 머리 음절(`syllable`, 완성형 머리 글자 `[part~="head"]`와 머리 옆
  모음 — 그 합자 모음의 오른쪽 조각 값), 겹받침 낱(`coda: split`, `jongseong-cluster` 안 낱자 둘). 값은 코어 CSS의 둘째
  `@layer font-kku.shape` 블록이 주고, 렌더러는 미러의 `splits`(whole·head·coda — `stamps`와 같은 꼴·같은 찾는 차례)로 그림 문맥과
  원소 획 열쇠를 고른다.
- **바탕 요소:** 이름을 생략하거나 빈 문자열을 주면 `font` 속성을 쓰지 않는다. `data-fy-coda-depth` 바로 뒤에
  `data-fy-layout="sebul-cases-v1"`을 쓴다(2026-10-17까지 쓰던 `data-fy-layout-model`은 없앴다, ADR-030 D6).
- **자모 노드:** 자리·크기·굵기는 함께 싣는 코어 CSS의 모양 값 규칙(`@layer font-kku.shape`, `--fy-shape-*` 여덟)이 정한다
  ([ADR-030](../ADR/ADR-030-one-engine-glyph-shapes.md) — 2026-10-17까지는 노드마다 `data-fy-stamp`와 인라인 `--fy-stamp-*`를 썼다).
  렌더러는 값을 쓰지 않고, 프로파일이 그 역할의 그림 문맥을 정했으면 다른 속성 뒤에 `data-fy-draw`만 쓴다(세벌식은 받침의
  `sebeol`). 모양 값은 음절의 짜임으로 고른다 — 미러의 자모 하나는 `(짜임 열쇠, 조각들)` 목록이고(세벌 고정은 열쇠 `""` 하나),
  짜임 열쇠는 모음 모양(글자 칸 `data-jung-layout` right·bottom·split-right → `v`·`h`·`c`) + 받침(`data-jong-layout`
  none·single·double → `0`·`1`·`2`)이다. 짜임 열쇠, 모양 열쇠(첫 글자), `""` 차례로 찾는다(런타임 `caseStamp`) — 렌더러는 이 차례를
  원소 획 열쇠를 고르는 데에만 쓰고, 그리는 값은 CSS 선택자의 구체성이 같은 차례로 고른다. 합자 모음 조각은 그 음절 합자 모음의 조각
  값이다(0 = ㅗ·ㅜ·ㅡ 조각, 1 = 오른쪽 조각). cluster 묶음, 비한글 glyph, 낱자(`ㅋ`)는 모양 값을 받지 않는다.
- **그림(원소 재료, [ADR-027](../ADR/ADR-027-static-element-face.md)):** 런타임 기본처럼 기기 글꼴과 무관한 원소 획을 그린다.
  고정 글꼴 모양에서는 자모 노드의 변환이 모양 값의 배율 하나라 굵기 되돌림이 모양 값 표만으로 정해진다 — `generate_sidecar_tables.js`가 획을
  런타임 문자열 그대로 굽고(`ELEMENT_NODES` 열쇠 477개: 모양 값(짜임·조각)마다 하나 232, 새 나누기 값마다 하나 194 — 통짜 모음 14·
  머리 음절 114·겹받침 낱자 66, 낱자 51), 렌더러는 붙이기만 한다. 머리 음절·통짜 모음 노드 안 두 묶음(초성·모음, 앞·뒤 조각)은
  런타임 `fitFixedParts`처럼 낱으로 나눴을 때의 잉크 자리로 옮긴 획이다(생성기가 런타임의 `fixedRegions`·`headTargets`·`partMove`를 부른다). 세벌식 초성은
  짜임의 모음 모양이 그림 문맥이고(세로 `@cho`, 가로·합자 `@bar`), 받침은 `@sebeol` 뼈대가 있으면 그것이다.
  생성기는 셈을 옮겨 적지 않고 `font-kku.js`의 굵기·자리 셈(`elementStrokePlan`·`strokeDensity`·`dotShifts` 등 — DOM도 노드 열쇠 표도
  읽지 않는 함수, 목록은 `scripts/runtime_kit.js`)을 이름으로 꺼내 그대로 부른다. DOM은 흉내 내지 않는다 — 획 자리는 밀도 굵기 계수(모양 값,
  낱자는 런타임 셈)의 굵기로 놓고 ㅎ·ㅊ 꼭지 틈을 연 자리다. 빌린 함수가 목록 밖 도우미를 부르거나, 모양 값의 밀도가 런타임
  `strokeDensity`와 다르면 생성기가 실패한다(도장 짓기 `measure_layout_stamps.py`도 같은 런타임 셈을 부른다 — 다르다면 도장을 다시 짓지 않은 것이다).
  1. host: `data-fy-layout` 바로 뒤에 `data-fy-face="element"`(한글이 없어도). `data-fy-element-cap`은 없다.
  2. 모양 값을 받는 노드: 인라인 style 끝에 `--fy-face-width:0.865em`(`ELEMENT_DENSITY`에 열쇠가 있으면 그 뒤 `--fy-el-density` — 지금은
     없다, 그 노드는 `--fy-shape-density`를 코어 CSS가 받는다), 글자 바로 뒤에 `[part="hoek"]`(`data-hoek`·`-kind`·`-from`·
     `-letter`·`-role`) > 빈 `[part="element"]`(`data-element="line|ring"`, 변수는 `ELEMENT_LINE_PROPS`·`ELEMENT_RING_PROPS` 차례).
     열쇠는 역할:자모, 합자 모음 조각은 `medial:<합자 모음>#<조각>`, 그 뒤에 고른 짜임 열쇠가 `""`가 아니면 `|<짜임 열쇠>`
     (`initial:ᄀ|v`, `medial:ᅡ|v1`, `final:ᆨ|h`). 새 나누기: 통짜 모음 `medial:<합자 모음>`, 머리 음절 `head:<머리 글자>`(머리 옆
     모음은 `medial:<합자 모음>#1`), 겹받침 낱자 `final:<겹받침>#<0 왼쪽|1 오른쪽>`(`head:호|c0`, `medial:ᅬ|c`, `final:ᆰ#0|v`).
     머리 음절 획은 `part` 바로 뒤에 `data-fy-head-part` — 앞 n획(`ELEMENT_HEAD_INITIAL`)이 `initial`, 나머지가 `medial`이고
     `data-hoek`는 묶음마다 1부터 센다.
  3. 낱자(원문이 호환 자모 U+3131–U+3163 한 코드 포인트인 비음절 글자): content에 `data-fy-standalone`·`style="--fy-face-width:0.865em"`·획.
     런타임 굵기 보정이 밀도 굵기 계수를 노드에 적는 낱자(ㄻ·ㄼ·ㄾ·ㄿ·ㅃ 0.75, ㅞ 0.9571 — `ELEMENT_DENSITY`)는 style이
     `--fy-face-width:0.865em;--fy-el-density:<k>`다. glyph 겉 요소는 그대로다.

  고르지 않음을 나타내는 이름은 `spec/fonts.json`의 `unchosenFont`다. 미러의 이름은 Python·Rust·Ruby `UNCHOSEN_FONT`, Go `UnchosenFont`다. 사용자 글꼴 이름으로는 쓸 수 없다.

  `face="device"`는 원소 층(위 셋)만 뺀 출력이다. 글꼴을 밝힌 호출·`FontDefinition`은 언제나 기기
  글꼴 글자이고 `"element"`를 주면 오류다(조용히 내리지 않는다). 그 밖의 값도 오류이고, 오류 차례는 mode → 글꼴 이름·정의 → face → 깊이다.
  CSS·자산은 바뀌지 않았다(코어 CSS에 원소 재료 규칙이 이미 있다). 한계: 페이지가 `--fy-element-width`·`--fy-scale-x/y`·`--fy-rotate`를
  덮어쓰면 런타임은 굵기를 다시 맞추지만 정적 출력은 표 값 그대로다. 기기 글꼴 잉크 맞춤(ADR-023)은 브라우저가 필요하고, 글꼴을 밝힌
  네모꼴을 JS 없이 원소 획으로 내려면 `scripts/build_static_primitive.py`를 쓴다.
- **패리티:**
  1. DOM 계약: `spec/html-cases.json`(1.14)의 `implicitFont` 사례 19건이 짜임별 모양 값 열쇠 232개(자모마다 그 자모의 짜임 열쇠·모양 열쇠 —
     `spec/layout-profiles.json` `measured`), 새 나누기 값 열쇠 전부(`splits` — 깊이 composite·atomic·syllable 사례)와 밀도·꼭지 틈
     낱자(ㄻ ㅃ ㅞ ㅎ ㅊ)를 그린다. 바탕 요소의 `data-fy-vowel-depth`·`data-fy-coda-depth`는 고른 나누기다. 네 언어 시험이 바탕 요소·노드 속성과 기능성 style을 부재까지 대조한다.
     1.14의 `sizeInput`·`wrapUnit`·`composition`은 크기·줄바꿈 단위·짓는 방식의 입력이고, 그 사례가 버리는 크기와 진단 코드도 기록한다.
  2. 좌표: `tests/static_html_parity.py`가 같은 사례를 런타임과 계산 위치·변환·경계 상자로 비교한다. `data-fy-layout`·
     `data-fy-draw`는 노드 정체에 넣는다(모양 값이 같은지는 이 좌표 비교가 본다). 글꼴을 밝히지 않은 사례는 `[part="hoek"]`·`[part="element"]`도 노드로 모으고
     host `data-fy-face`·`data-fy-standalone`·`--fy-face-width`·획 `data-hoek*`·`data-element`를 정체에, 마디 변수(`--fy-el-*`)와
     노드의 `--fy-face-width`부터 끝(`--fy-el-density`)까지는 차례·이름·단위가 같고 수가 1e-4 안인지 비교한다.
  3. 원소 층: `spec/element-layer.json`(1.2, 런타임 64px 정답 — 획과 노드 밀도 굵기 계수 `density`, 머리 음절 획 묶음 `headInitial`,
     수 허용 차 1e-4. 새 나누기는 페이지 깊이 변수를 준 바탕 요소 둘로 잰다)을 생성기 표
     (`tests/element_table.test.js`)와 네 언어 시험(열쇠 477/477, 노드 style 끝, 원소 − 층 = `"device"`)이 대조한다. 화소: 스모크 `test_sidecar_element_face_without_js`(JS 끈 정적 출력 =
     런타임, 24·64px)와 `test_sidecar_element_face_is_device_independent`(기기 글꼴을 바꿔도 같다).

  html-cases(1.9부터)는 원소 층을 기록하지 않는다 — 화이트리스트에 `data-fy-face`·`--fy-face-width`·`data-fy-standalone`이 없고, 파서는
  `[part="hoek"]` 하위 트리를 건너뛴다(획 span이 비어 textContent는 그대로). 설계 v1.2 §12.6대로 일차 parity는 논리 계획·좌표이고,
  원소 층은 위 3이 따로 본다. 기기 글꼴(`"device"`)의 픽셀 동일성은 약속하지 않는다.
- **이전 기본값을 쓰는 문서**에서 `sebul`의 네모꼴이 필요하면 `font="sebul"`을 밝힌다. 0.1.1–0.1.3의 기본이었던 직결식 자리를 쓰려면 위의 `FontDefinition` 경로를 쓴다. 이전 파일의 획까지 재현해야 할 때에는 그때 쓰던 렌더러와 CSS가 필요하다. 지금 세벌식 자리에 기기 글꼴 글자를 두려면 `face="device"`(Ruby `face: "device"`, Go `WithFace("device")`, Rust `face: "device"`)를 준다.

## 짓는 방식(ADR-034)

프리셋을 생략하거나 `auto`를 주면 글꼴·모양과 깊이 인자가 나누기를 정한다. 프리셋을 지정하는 방법은
Python `render_html(..., composition="syllable")`, Ruby `composition: "syllable"`, Go `WithComposition("syllable")`,
Rust `HtmlOptions { composition: Some("syllable"), .. }`이다.

| 프리셋 | ‘화’에서 요청하는 조립 | 기본 세벌식의 정적 출력 |
|---|---|---|
| `auto` | 모양대로 | 지금 그대로(바탕 요소에 아무것도 찍지 않음) |
| `syllable` | 호 + ㅏ | 모음 `syllable`·받침 `whole`로 그린다 |
| `whole` | ㅎ + ㅘ | 모음 `whole`·받침 `whole` |
| `jamo` | ㅎ + ㅗ + ㅏ | 모음 `split`·받침 `split` |
| `pieces` | (ㅗ+ㅇ) + ㅗ + ㅏ | 나누기만 `split`·`split`, 조각은 그리지 못함 → 진단 |
| `origins` | (ㆍ+ㅡ+ㅇ) + … | 나누기만 `split`·`split`, 조각은 그리지 못함 → 진단 |

- **차례**는 런타임 페이지 수준과 같다: 낱 깊이 인자(`vowel_depth`·`coda_depth`) > `composition` > 줄임 `jamo_depth` > 글꼴·모양
  기본. 프리셋 표는 `spec/tables.json`의 `jamoDepth.compositions`(런타임 `FontKku.compositionPresets`에서 나온다)이고, 생성기가 네
  언어 미러(`COMPOSITIONS`·`compositionPresets`)에 굽는다.
- **바탕 요소에는** 고른 프리셋을 `data-fy-composition`에 적는다. 낱 깊이가 한 축이라도 바뀌면 그 값은 `custom`이 되고, 원래 선택은 정적 HTML의 인계용 표식 `data-fy-composition-preset`에 남긴다.
- 조각 깊이(`pieces`·`origins`)를 고르면 `data-fy-composition-status="COMPOSITION_UNSUPPORTED"`를 쓰고 기본 획으로 그린다(ADR-032 §6.1).
- **옛한글:** 짓는 방식을 고른 글에 옛한글(`spec/tables.json` `oldHangul` — 런타임이 쓰는 범위)이 있으면 런타임처럼 같은 속성에
  `COMPOSITION_OLD_HANGUL`을 남긴다. 코드가 여럿이면 공백으로 나눈다. 옛한글은 짓는 방식을 걸지 않고 전처럼 그린다.
- **네모꼴의 나누기 맞춤은 브라우저에서 한다.** 정적 렌더러에서 내장 글꼴 이름을 밝히고 그 글꼴 기본과 다른 나누기의 프리셋을 고르면 글꼴의 기본 나누기로 그리고 `COMPOSITION_SPLIT_UNSUPPORTED`를 남긴다. 기본에 없는 자리를 그대로 그리면 ‘화’의 초성과 모음이 겹치거나 ‘값’의 받침이 떨어질 수 있어서다. 이 코드는 `COMPOSITION_UNSUPPORTED` 뒤, `COMPOSITION_OLD_HANGUL` 앞에 온다.
- **각 축을 직접 밝힌 경우**에는 그 값을 쓴다. 프리셋이 있으면 직접 지정하지 않은 축만 글꼴의 기본으로 돌아간다. 프리셋 없이 깊이 인자만 준 경우나 `FontDefinition`을 넘긴 경우도 고른 나누기를 쓴다. 여기서는 CSS가 그 자리를 제공해야 한다.
- 모르는 값은 오류다(Python `ValueError`, Ruby `ArgumentError`, Go `error`, Rust `FontKkuError::UnknownOption`). 오류 차례는 mode →
  글꼴 → face → 깊이 → composition이다. `FontDefinition`에는 짓는 방식 칸이 없다(호출 인자로만 고른다).
- 기계 계약: `spec/capabilities.json`의 `htmlOptions.compositions`·`composition`(`customPresetAttribute`·`unsupported`·`diagnostic`·`squareSplitFit`)과
  `depthPrecedence`(`longhand`·`composition`·`shorthand`·`default`). 네 언어 시험이 프리셋마다 "낱 깊이 인자로 그린 출력 + 표시"와
  같은지, `auto`가 인자 없음과 같은지, 차례와 오류를 본다.

### 요청한 프리셋과 실제 나누기 읽기

`auto` 외의 프리셋을 고르면 정적 HTML의 `data-fy-composition`에는 요청한 프리셋이나 `custom`이 남는다. 실제 그린 구조는 `data-fy-vowel-depth`와 `data-fy-coda-depth`에서 함께 확인한다.

| ‘화 흙’에 준 인자(Python) | 표시된 프리셋과 인계용 표식 | 실제 모음·받침 | 진단 |
|---|---|---|---|
| `font="gothic", composition="syllable"` | `syllable` | `split` · `split` | `COMPOSITION_SPLIT_UNSUPPORTED` |
| `font="sebul", composition="jamo"` | `jamo` | `syllable` · `whole` | `COMPOSITION_SPLIT_UNSUPPORTED` |
| `font="sebul", composition="jamo", vowel_depth="whole"` | `custom` · `jamo` | `whole` · `whole` | `COMPOSITION_SPLIT_UNSUPPORTED` |
| `composition="pieces", coda_depth="whole"` | `custom` · `pieces` | `split` · `whole` | `COMPOSITION_UNSUPPORTED` |
| `composition="origins", coda_depth="whole"` | `custom` · `origins` | `split` · `whole` | `COMPOSITION_UNSUPPORTED` |

## 크기와 줄바꿈

- **크기** — 수는 px, 수만 있는 문자열도 px, 그 밖의 CSS 길이는 그대로다. 앞뒤 공백은 떼고 비어 있으면 24px이다(런타임 `normalizeLength`).
  `;`나 `!`가 든 값은 인라인 `--fy-size`로 쓰지 않는다. `style` 속성에서는 다른 선언이나 `!important`로 읽혀, 방문자가 고른 크기를 그대로
  넘긴 페이지의 모양을 바꿀 수 있어서다. 런타임도 그런 값을 CSS 변수로 쓰지 못한다(`setProperty`). 두 경로 모두 24px로 그리고, 받은 값은
  `data-fy-size`·`data-size`에 남긴다. 그 밖의 값이 올바른 길이인지는 검사하지 않는다.
- **줄바꿈 단위** — Python `wrap_unit="glyph"`, Ruby `wrap_unit: "glyph"`, Go `WithWrapUnit("glyph")`, Rust `HtmlOptions { wrap_unit:
  Some("glyph"), .. }`. 바탕 요소의 `data-fy-wrap-unit`·`data-wrap-unit` 두 값만 바뀌고, 줄은 함께 싣는 코어 CSS가 나눈다.

  | 값 | 줄이 바뀌는 곳 |
  |---|---|
  | `word`(기본, 빈 값) | 낱말을 통째로 옮긴다. 한 줄보다 긴 낱말 안에서는 줄을 바꿀 수 있다. 최소 너비는 낱말 폭이다. |
  | `glyph` | 낱말을 통째로 옮기고 한 줄보다 길면 글자 사이에서 나눈다. 최소 너비는 글자 한 칸이다. |
  | `line` | 원문의 줄바꿈에서만 |

  두 방식 모두 페이지에서 `white-space: nowrap`을 물려받으면 긴 낱말을 나누지 않는다. `word`에서는 바탕 요소의 폭 상한을 `max(100% + 0.05px, 4em)`으로 잡아 4em보다 좁은 단에서는 글이 넘칠 수 있다. [줄바꿈 모델](./text-segmentation-model.md#줄바꿈-모델)과 같은 코어 CSS가 필요하다.

  모르는 값은 오류이고 오류 차례의 맨 끝(짓는 방식 다음)이다. 기계 계약은 `spec/capabilities.json`의 `htmlOptions.wrapUnits`다.

## 정적 출력에서 같은 음절을 그릴 때

문서 한 건을 만드는 동안 배치, 재료, 나누기는 같다. 네 언어에서 한 글자짜리 완성형 음절이 다시 나오면 처음에 만든 문맥 속성과 자모·획을 다시 쓴다. 글자 순서인 `data-glyph-index`와 `--fy-glyph-index`는 같은 음절도 자리마다 새로 쓴다. 낱말과 줄의 번호도 그대로다.

- **범위**는 한 번의 호출에서 처음 만난 서로 다른 현대 한글 음절 128종까지다. 그 뒤에도 처음 보는 음절은 항상 그린다. 정규화 뒤 `가`와 `가`는 같은 음절이지만, `가`에 결합 부호를 더한 글자 묶음은 통째로 일반 글자다. 원문과 읽기용 텍스트는 정규화 전의 값을 유지한다.
- **호출 사이**에는 글꼴 선택이나 원문을 공유하지 않는다. 정본에서 만든 원소 획 표의 고정 마크업과 평문의 글자 배치에 쓰는 표는 여러 호출에서 다시 쓸 수 있다. 이 방식은 조립 비용을 줄인다. HTML의 크기, 웹에서 만드는 노드 수, [브라우저 글자 재사용 설정](browser-runtime-design.md#글자-재사용-실험)은 그대로다.
- **네 언어의 정적 HTML**은 글자 칸과 안에 놓는 자모가 같은 정보를 쓴다. 모음과 받침의 짜임이 같은 음절끼리 초성 또는 머리, 모음, 받침의 HTML과 자리 속성을 공유한다. 머리는 초성과 모음 바탕을 함께 보고, 합자 모음과 겹받침은 나누기 전 번호로 구분한다. 두 조각 중 한쪽이 같아도 원래 자모에 따라 서로 다른 도장을 쓸 수 있기 때문이다. 이 정보는 문서 한 건을 만드는 동안만 쓴다.
- **문서를 합칠 때** Python은 조각을 모아 마지막에 합치고 Ruby는 한 버퍼에 차례로 붙인다. Go는 출력할 조각을 묶어 길이를 더한다. Rust는 낱말과 줄 사이에 글자를 넣을 자리를 기록하고 같은 속성·본문을 한 번은 길이로 세고 한 번은 결과에 쓴다. 두 언어 모두 결과 크기를 먼저 안다. 결합 부호가 긴 입력도 코드포인트 수만큼 글자 칸을 미리 예약하지 않는다.
- **네 언어의 줄 나누기**는 정규화한 줄에 완성형 음절, 현대 호환 자모, 화면에 보이는 ASCII 문자, 공백, 탭, 줄바꿈 없는 공백만 있으면 한 코드포인트씩 읽는다. 그 밖의 문자가 하나라도 있으면 줄 전체에 기존 글자 묶음 규칙을 적용한다. 두 줄 평문에서 Python과 Ruby는 한 코드포인트짜리 글자의 윗칸과 아랫칸을 함께 다시 쓴다. 완성형 음절은 겹모음의 바탕과 꼬리, 받침의 아랫칸을 정본 표에서 읽어 직접 조립한다. 아래 모음은 받침이 있을 때만 초성과 합치고, 겹받침일 때만 두 칸을 쓴다. Go와 Rust는 글자 묶음을 읽을 때 두 줄에 바로 쓰고, 그 줄에서 필요한 공간을 헤아리는 일과 글자 경계를 정하는 일을 분리한다.
- **Python과 Ruby**는 글을 문자열로 바꾸는 객체를 받아도 한 번 얻은 원문으로 조립 진단, 본문, 읽기용 텍스트와 제목을 만든다. Python은 긴 결합열의 경계를 찾은 다음 묶음마다 한 번만 잘라 쓴다. 사용자 글꼴 클래스 `FontDefinition`은 이름을 처음 찾거나 사용자 글꼴 인자를 검사할 때 읽는다. `dir(font_kku)`와 `__all__`에는 처음부터 보이고, 모듈 내부 사전에는 처음 가져올 때 들어간다. Ruby는 정규화로 바뀌지 않는 문자만 든 일반 UTF-8 문자열이면 정규화 표를 읽지 않는다. 문자열이 따로 정한 정규화 함수는 그대로 부른다.

## 정적 출력을 싣는 페이지

- **스타일 정책(CSP)** — 자리·굵기·획이 요소의 `style` 속성에 있고 `static` 문서는 CSS도 `<style>`로 싣는다. `Content-Security-Policy`가
  인라인 스타일을 막는 페이지에서는 글자가 거의 보이지 않는다. 정적 출력에는 `style-src 'unsafe-inline'`이 있어야 하고, 그럴 수 없으면
  브라우저 런타임을 쓴다(같은 정책에서도 그린다).
- **`font-kku.js`를 함께 싣는 페이지**에서는 스크립트가 `data-fy-host="static"`인 요소를 처음 만날 때 다시 그린다. `takeStaticOptions`가 기본값과 다른 크기·줄바꿈 단위를 `size`·`wrap-unit` 속성으로 옮긴다. 일반 `static` 문서와 `fragment` 조각에서 `writeStaticChoices`는 글꼴 CSS가 아직 없거나 나누기나 프리셋이 다르면 해당 페이지 변수(`--fy-vowel-depth`, `--fy-coda-depth`, `--fy-composition`)에 값을 옮긴다. 먼저 쓴 속성과 인라인 변수는 덮지 않는다.
- **재료도 확인한다.** 고정 배치에서 기기 글꼴로 그렸던 선택은 필요한 경우 `--fy-face: device`로 남긴다. 내장 글꼴 `sebul`·`gothic`을 밝힌 네모꼴은 브라우저에서 원소 획이 될 수 있다. 브라우저의 관리 root와 원문 노드에는 `translate="no"`가 추가된다. 스크립트 없이 쓰는 정적 HTML에는 이 속성이 없다.
- **`custom`을 넘겨받을 때** 0.1.8 런타임은 인계용 표식에서 아는 프리셋만 골라 정적 출력의 실제 모음·받침 나누기와 함께 읽고 그 표식을 지운다. 위 표의 마지막 두 줄은 받침을 모두 통째로 두면서 ㅎ의 조각을 각 선택대로 그린다. 조각을 지원하는 재료가 필요하다. 인계 뒤에는 `fontInfo(host).composition`의 `pieces`와 `status`를 확인한다.
- **서로 다른 판을 함께 쓰는 경우** 표식을 넣지 않은 구판 HTML이나 표식을 읽지 않는 런타임은 `custom`에서 조각 선택을 복원할 수 없다. 두 나누기 축은 남는다. 브라우저에서 원래 선택을 쓰려면 아래처럼 프리셋과 두 축을 함께 준다.
- **크기** — 한글 음절 하나가 요소 여러 개다. 띄어쓰기를 포함한 15자가 `fragment`에서 약 43 KB, CSS를 함께 싣는 `static` 문서에서 약 400 KB다.
  원소 획이 절반쯤이라 `face="device"`는 같은 글이 약 20 KB다. 긴 글을 여러 번 넣는 페이지는 `fragment`에 CSS 파일을 따로 연결한다.
- **문서 제목** — `static` 문서의 `<title>`은 글에서 빈 줄이 아닌 첫 줄이다(앞뒤 공백은 뗀다). 글이 비었으면 빈 제목이다. 다른 제목이
  필요하면 `fragment`를 제 문서에 넣는다.
- **빈 깊이 값** — Go는 빈 문자열이 '주지 않음'이라 `WithJamoDepth("")`를 무시한다. Python·Ruby·Rust는 `None`·`nil`이 '주지 않음'이고
  빈 깊이 문자열은 오류다.

### 브라우저에서 처음 고른 방식으로 그리기

**정적 결과를 이어 쓸 때**는 런타임에 그대로 맡긴다. 정적 HTML은 그린 모음과 받침 값을 보관한다. 서체·재료와 조각 지원은 브라우저에서 다시 결정한다.

**브라우저에서 처음 선택을 되살릴 때**는 0.1.8의 `handoff`로 요소를 만든다. Python은 `mode="handoff"`, Ruby는 `mode: "handoff"`, Go는 `WithMode("handoff")`, Rust는 `HtmlOptions { mode: Some("handoff"), ..Default::default() }`로 요청한다. 이 모드는 0.1.8의 렌더러와 런타임을 한 쌍으로 쓴다. 0.1.7은 이 방식을 지원하지 않는다.

```python
from font_kku import render_html

title = render_html("화 흙", mode="handoff", font="sebul",
                    composition="jamo", coda_depth="whole")
```

`fragment`와 같은 모양의 요소가 생긴다. 페이지에 코어와 글꼴 CSS를 붙이고, 이 요소를 시작하면 웹에서 겹모음만 나눈다. 시작 전후로 자모 수와 모양이 달라질 수 있다. 아래 두 호출은 `fragment`에서 한 글자도 다르지 않은 HTML이지만 `handoff`는 둘을 구별한다.

| `font="sebul", composition="jamo"`에 더한 인자 | 정적 모음·받침 | 처음부터 브라우저에서 지정한 모음·받침 |
| --- | --- | --- |
| `coda_depth="whole"` | `syllable` · `whole` | `split` · `whole` |
| `vowel_depth="syllable"` | `syllable` · `whole` | `syllable` · `split` |

`handoff`는 나누기만 원래 인자로 되돌린다. 글꼴 파일·페이지 스타일·디자인을 보관하지 않는다. 글꼴을 정의할 때 서버에만 준 기본값도 웹 CSS에 적어야 한다.

1. 인계할 때 모음과 받침 중 직접 고른 축만 해당 페이지 변수에 옮긴다. 프리셋과 줄임도 직접 고른 경우에만 옮긴다. 같은 수준에서 낱 깊이, 프리셋, 줄임 순으로 우선한다. 예컨대 `jamo_depth="atomic"`만 주면 나중에 CSS로 고른 프리셋이 이를 바꿀 수 있다.
2. 이미 있는 인라인 변수는 그대로 둔다. 비어 있어 옮긴 변수도 인라인이 되므로 나중에 다른 값을 쓰려면 같은 인라인 변수를 고친다. 고르지 않은 축은 글꼴 CSS가 늦게 와도 페이지·디자인·글꼴 순으로 해석한다.
3. 정적 요소에서 `data-fy-composition-axes`가 직접 고른 축(`none`·`vowel`·`coda`·`both`), `data-fy-jamo-depth`가 줄임을 전한다. `custom`이면 `data-fy-composition-preset`이 프리셋을 전한다. 세 표식은 시작할 때 지우는 내부 정보다. 표식이 없거나 모르는 값이면 기존 조각처럼 처리한다. 표식 자체에 의존해 페이지 CSS나 저장 형식을 만들지 않는다.

**이전 조각에서 처음 고른 방식이 필요하면** 호출자가 보관한 인자를 쓴다. 아래는 첫 행의 예다. 같은 판의 코어와 `sebul` CSS를 읽고 런타임이 해당 바탕 요소를 넘겨받은 다음, 실제로 사용할 두 축을 한 번에 정한다. `host`는 바탕 요소다.

```js
const page = { preset: "jamo", coda: "whole" };
const depth = FontKku.resolveComposition({ page });
host.style.setProperty("--fy-composition", page.preset);
host.style.setProperty("--fy-vowel-depth", depth.vowel);
host.style.setProperty("--fy-coda-depth", depth.coda);
FontKku.refreshAll(host);
```

프리셋만 바꾸면 인계 때 생긴 인라인 낱 깊이가 계속 우선할 수 있다. 특히 글꼴 CSS가 나중에 오거나 인계 당시 페이지의 값이 정적 출력과 다를 때 그렇다. 위 예는 페이지에서 `auto` 외의 프리셋을 직접 고른 경우다. `auto`나 생략은 글꼴과 모양의 기본도 알아야 하므로 `page`만으로 두 축을 계산하지 않는다.

## 호출별 사용자 글꼴

기본 포함 글꼴 외의 CSS를 서버 정적 HTML에 적용하려면 `FontDefinition`을 전달한다. 전역
레지스트리를 변경하지 않으므로 서로 다른 요청에서 같은 이름의 다른 글꼴도 격리된다.

| 필드 | 계약 |
|---|---|
| name | trim + ASCII 소문자화, `[a-z0-9][a-z0-9-]*`(숫자로 시작해도 된다); 기본 포함 글꼴과 alias 이름은 예약. 구현마다 답이 다른 이름은 `spec/font-id-cases.json`에 있다 |
| css | 직접 제공하는 CSS 문자열. 정적 문서에 삽입한다. `fragment`·`handoff`에는 페이지가 같은 CSS를 따로 붙인다 |
| expression_mode | `sebeol` 또는 `general`. 주지 않으면 CSS의 `--fy-expression-mode`, 그것도 없으면 `sebeol` |
| vowel_depth | `split`, `whole`, `syllable`. 주지 않으면 CSS가 밝힌 나누기, 그것도 없으면 `split` |
| coda_depth | `split`, `whole`. 주지 않으면 CSS가 밝힌 나누기, 그것도 없으면 `split` |
| material | `system`만 지원. sprite/vector 요청과 `--fy-material: sprite`를 밝힌 CSS는 오류 |

정의가 있으면 같은 호출의 `font`보다 우선하고, 정의는 언제나 글꼴을 밝힌 것이라 기본 배치를 쓰지 않는다. 대신 CSS가 밝힌 배치를 따른다(아래). 호출의 낱 깊이 인자 > `composition` > 줄임 깊이 인자 > 정의의 기본 나누기 순으로 해석한다. '주지 않음'은 Python `None`·Ruby `nil`·Go와 Rust(`Default::default()`)의 빈 문자열이고, Python·Ruby는 만들 때, Go·Rust는 그릴 때 값을 정한다. 이름 예약은 현재 기본 포함 글꼴(`sebul`, `gothic`)과 alias에 적용한다.

주지 않은 메타데이터는 CSS에서 읽는다. 나누기의 차례는 런타임 글꼴 계층과 같다: `--fy-font-vowel-depth`·`--fy-font-coda-depth` >
`--fy-font-composition` > `--fy-font-jamo-depth`. 주석을 빼고 변수마다 마지막 선언을 쓴다. 값은 통째로 견주고 따옴표 한 겹은 벗긴다. 선택자와 `@media`는 보지 않으므로 글꼴 하나의
CSS를 넘기고, 조건마다 나누기가 다른 CSS면 값을 직접 준다.

CSS의 `--fy-font-layout`이 고정 배치(`sebul-cases-v1`, `sebul-fixed-v1`)면 런타임처럼 그 배치로 그린다 — host에 `data-fy-layout`이 붙고, 자모 노드는 그 배치의
자리와 그림 문맥(`data-fy-draw`)을 받는다. 네모 문맥 배치와 모르는 이름은 글꼴 CSS의 자리 그대로다. 잉크 상자(`--fy-ink-boxes`가 있으면 우선하고 그다음은 `--fy-font-ink-boxes`)가 `standard`이고 재료(`--fy-material`, 생략 시 `system`)가 `system`이어야 고정 배치를 받는다. 고정 배치에서 주지 않은 나누기는 그 배치의 것(`split`·`whole`)이고 CSS가 밝힌 나누기는 닿지 않는다. 글자는 언제나 기기 글꼴이라, 원소 획으로 그리는 런타임의 직결식(`jikgyeol`)과
자리는 같고 획은 다르다. 브라우저
CSS 파서나 계산 스타일은 서버에 없으며, 이 API는 CSS 정제기가 아니다. HTML style 경계를
깨는 `</style`이 포함되면 거부한다. CSS의 상대 URL은 결과 문서의 위치를 기준으로 해석된다.

Python:

```python
from pathlib import Path
from font_kku import FontDefinition, render_html

font = FontDefinition("poster", Path("poster.css").read_text(),
                      expression_mode="general", vowel_depth="whole")
html = render_html("광화문", font_definition=font)
```

Ruby:

```ruby
require "font_kku"

font = FontKku::FontDefinition.new(name: "poster", css: File.read("poster.css"),
                                    expression_mode: "general", vowel_depth: "whole")
html = FontKku.render_html("광화문", font_definition: font)
```

Go:

```go
font := fontkku.FontDefinition{Name: "poster", CSS: cssText,
    ExpressionMode: "general", VowelDepth: "whole"}
html, err := fontkku.RenderHTML("광화문", fontkku.WithFontDefinition(font))
```

Rust:

```rust
let font = font_kku::FontDefinition {
    name: "poster", css: css_text, expression_mode: "general",
    vowel_depth: "whole", ..Default::default()
};
let html = font_kku::render_html_with_options("광화문", &font_kku::HtmlOptions {
    font_definition: Some(&font), ..Default::default()
})?;
```

브라우저 벡터 세트 등록, 자동 URL 로딩, 상호작용 효과를 정적 renderer로 옮기는 API는 아니다.
이 기능들은 capability 명세에 브라우저 전용으로 표시한다. 모르는 글꼴 이름의 오류 동작은 유지된다.

## 검증

공유 Unicode 표본, 한글 전수·깊이 조합, DOM/정적 HTML 패리티(글꼴을 밝히지 않은 기본 배치와 원소 획 포함), 원소 획 층 정답, 사용자 정의의 validation·
depth override·호출 격리, wheel/gem/crate의 실제 소비자 호출(기본 배치의 모양 값 열쇠·원소 획, `face="device"`)을 검증한다. 한글 전수 검사는 11,172음절 × 6깊이의 실제 표시 개수와 생성 계획을 대조한다. Ruby의 사용자 글꼴 검사는 별도 파일이므로 전체 테스트를 읽는 명령을 사용한다.

```sh
(cd renderers/ruby && ruby -I lib -e 'Dir["test/test_*.rb"].sort.each { |file| require_relative file }')
```

정본 명령은
[TESTING.md](../../TESTING.md)의 `npm run verify:release`다.

## Change Log

- 2026-12-29 네 언어의 짜임별 자모 재사용, 줄별 조립과 평문을 두 줄에 쓰는 방식을 적었다.

- 2026-12-27 정적 HTML의 원문 변환, 음절 재사용 범위와 모드 목록을 명세·시험에 맞췄다.

- 2026-12-27 개발판의 `handoff`와 일반 HTML을 구별하고 직접 고른 축, CSS 적용 순서와 구판 호환 범위를 적었다.
- 2026-12-27 낱 깊이를 바꾼 짓는 방식을 정적 HTML에서 브라우저로 넘길 때 원래 프리셋을 보존하는 방법과 이전 판의 한계를 적었다.
- 2026-12-26 직결식 사용자 글꼴과 기본 세벌식의 차이, 요청한 프리셋과 실제 나누기, 긴 낱말 줄바꿈, 브라우저가 넘겨받을 때의 한계를 보완했다.
- 2026-12-25: 크기·줄바꿈 단위, 옛한글 진단, 정적 출력을 싣는 페이지(CSP·크기·빈 깊이 값). html-cases 1.14
- 2026-10-31: 머리말을 문서 표준으로. ADR-030 뒤 낡은 '짜임별 도장'·'html-cases가 기록한 도장'·'도장 배율' 표현을 모양 값(`layout-profiles.json`의 `stamps` 표, 코어 CSS 모양 값 규칙)으로 정리. 수치(열쇠 477·232, html-cases 1.12)는 그대로
