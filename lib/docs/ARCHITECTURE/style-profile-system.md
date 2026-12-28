# 스타일 글꼴 체계

> 상태: 현행 · 관련 결정: [ADR-008](../ADR/ADR-008-font-contract-v2.md), [ADR-030](../ADR/ADR-030-one-engine-glyph-shapes.md), [ADR-035](../ADR/ADR-035-scope-ladder.md)
> Scope: CSS로 저작하는 글꼴형 스타일 모델 — 글꼴 CSS의 DOM 계약·변수·레이어·레벨. 글꼴 모양·재료·디자인을 한 장으로 본 모델은 [글꼴 모양·재료·디자인](./shape-material-design.md)

## 목표

현재 사람이 보는 용어는 `font`다. 런타임은 전용 태그의 `font`, 클래스 방식에 작성자가 쓴 `data-font`, JS `font` 옵션을 우선으로 읽고, 기존 `profile` / `data-profile` / `profile`은 하위 호환 별칭으로만 유지한다. 확정된 글꼴은 두 바탕 요소 모드 모두 정본 `data-fy-font`로 노출한다.

사용자가 런타임 코드를 수정하지 않고도 CSS 파일만으로 자소의 위치, 크기, 각도, 간격을 조절해 서로 다른 "글꼴 파일 같은" 스타일을 만들 수 있어야 한다.

핵심 원칙은 다음이다.

- 구조는 런타임이 책임진다.
- 시각 형태는 글꼴 CSS가 책임진다.
- 색·위치처럼 CSS만으로 표현할 수 있는 변화에는 기존 노드를 쓴다. 정규화한 글꼴 이름이나 자모 구조가 바뀌면 트리를 다시 만든다.

## 개념

런타임은 원문을 분해하고 글자와 자모 노드를 만든다. 스타일 글꼴 CSS는 재료와 각 자리의 위치·배율·회전·간격을 정한다. 같은 글꼴도 페이지에서 글꼴 모양이나 재료를 따로 고르면 결과가 달라진다.

스타일 글꼴은 두 가지 저작 경로로 나뉜다.

- **CSS 글꼴**(`--fy-material: system`): 자리·크기·굵기를 `--fy-*` 변수로 주고, 자모는 재료(`--fy-font-face`)로 그린다. 기본 제공 `sebul`·`gothic`·`malang`·`jikgyeol`은 원소 재료(`element`, 획을 CSS 상자로)가 기본이다. 페이지 `--fy-face: device`면 기기 한글 글꼴의 낱자를 표준 잉크 상자에 맞춰 그린다([ADR-023](../ADR/ADR-023-device-face-fit.md)·[ADR-024](../ADR/ADR-024-hangul-principle-rendering.md)). 표준 잉크 상자를 밝히지 않은 글꼴은 기기 글꼴의 조합용 자모를 그대로 그린다. 이 문서의 기본 대상이다.
- **그림 자소 글꼴**: 자소 그림을 자소판(SVG·PNG)에 올리고, 코어 CSS가 자소 칸을 배경으로 그린다. `--fy-sprite-*`는 판·행·칠을 고르고, 자리와 간격은 글꼴의 배치 변수를 쓴다. 상세는 [그림 자소 글꼴](./image-sprite-fonts.md).

두 경로는 자모의 자리를 가리키는 DOM 계약을 공유한다. 쓸 수 있는 기능은 [재료별 지원표](./shape-material-design.md)에서 확인한다. 자소판 칸은 음절 상자를 쓰고, 표준 잉크 상자가 있는 CSS 글꼴은 낱자 상자를 쓴다. 고정 모양이나 재료 바꾸기를 지원하는지도 이 구분을 따른다.

## 글꼴 이름과 모양을 구분하는 법

| 확인할 것 | 원문 | 읽는 법 |
| --- | --- | --- |
| 이름과 계보 | `spec/fonts.json`의 `fonts`·`aliases`·`unchosenFont` | `derivedFrom`은 어느 글꼴의 자리에서 시작했는지 밝힌다. 별칭은 정본 이름으로 풀고 `auto`는 글꼴 선택을 비운다. |
| 실제 모양 | `profiles/<id>.css`와 `spec/layout-profiles.json` | 글꼴 자신의 자리로 그릴지, 정해진 도장으로 찍을지 고른다. `--fy-expression-mode`만으로는 배치를 알 수 없다. |
| 한글을 그리는 재료 | 글꼴 CSS와 `spec/materials.json` | `--fy-material`로 계열을 확인한다. `system` 계열도 표준 잉크 상자를 쓰면 원소 획·기기 글자·칸 계약 그림을 고를 수 있다. |
| 사용자에게 보일 선택지 | `spec/themes.json`의 `fonts`·`themes.*.shortcut`·`lineup` | [조합 체계](./composition-axes.md)의 글꼴 축, 꾸밈을 담은 꾸러미 글꼴, 작업실의 대표 목록과 검색 묶음을 따로 읽는다. |

작업실 글꼴 메뉴는 편집 중인 원문과 견본 문구를 따로 둔다. 견본을 ‘꽃길 산책’이나 ‘엄마 마음’으로 바꿔도 원문은 그대로다. `spec/themes.json`의 `fonts.<id>.sampleSize`는 해당 글꼴을 비교하기 좋은 시작 크기(CSS px)다. 글꼴을 고를 때 적용하는 크기나 사용 하한을 정하지 않는다.

메뉴 안의 실제 크기는 [문구 길이](../../studio/font-studio-font-menu.js)와 [견본 칸 너비](../../studio/font-studio-header.css)로 정한다. 직접 입력한 문구는 앞뒤 공백을 덜고 NFC로 맞춰 앞 여섯 코드 포인트를 쓴다. 공백은 반 칸으로 센다. `cqi`를 지원하면 칸 안쪽 너비의 92%를 문구 길이와 글자당 진행 폭으로 나누고 최대 34px로 제한한다. 목록에 너른 마당이 있으면 1.19, 없으면 1로 나눈다. 그래서 검색으로 목록을 좁히면 같은 글꼴과 문구도 크기가 달라질 수 있다. 그림 자소의 [작은 크기 표현](./image-sprite-fonts.md#svg로-그리는-자소판--자리-상자와-획-정의)을 비교할 때는 실제 크기도 고정한다.

예를 들어 글꼴 생략과 `font="auto"`는 `sebul`을 기본 세벌식(`sebul-cases-v1`)으로 쓴다. `font="sebul"`, `font="default"`, `font="classic"`은 포스터 세벌의 자기 자리(`square-context-v1`)로 그린다. `font="jikgyeol"`은 같은 계보에서 출발하지만 `--fy-font-layout`으로 직결식(`sebul-fixed-v1`)을 지정한다. 세 경우 모두 페이지가 따로 모양을 고르지 않은 때의 동작이다.

`font="neon"`은 기기 글자에, `font="sebul" class="kku-look-neon"`은 기본적으로 원소 획에 네온을 칠한다. 뒤의 방식에는 `font-kku-looks.css`가 필요하다. 둘의 외곽선이나 빛번짐을 비교할 때는 재료도 함께 기록한다. [글꼴 고르는 법](../../skill/fonts.md)에 글꼴별 바탕과 쓰임이 있다.

전용 태그와 클래스 방식은 같은 글꼴 CSS를 쓴다. 다음 예제는 두 줄 모두 네모 고딕이다.

```html
<script src="./font-kku.js" data-fonts="gothic"></script>
<font-kku font="gothic">안녕하세요</font-kku>
<span class="font-kku" data-font="gothic">안녕하세요</span>
```

## 왜 CSS 글꼴이어야 하는가

- 시각 조정만으로 바뀌는 경우 JS를 다시 실행할 필요가 없다.
- 사용자가 CSS만 편집해도 새 스타일을 만들 수 있다.
- 같은 글꼴 안의 칠·위치를 바꿀 때 자모를 다시 분해하는 비용을 아낀다.
- 브라우저 개발자 도구로 즉시 조정할 수 있다.

## 런타임 계약

글꼴 CSS가 쓰는 노드와 페이지에서 고를 수 있는 노드는 [공개 표면 지도](./public-surface.md)의 쓰는 계약과 제작 계약에 나뉜다. 아래는 글꼴을 만들 때 함께 보는 항목이다.

### 안정 part 토큰

| 범위 | 쓰는 계약 | 제작 계약 |
| --- | --- | --- |
| 줄과 글자 | `line` · `word` · `space` · `glyph` · `content` | `root` · `glyph-body` |
| 음절 구조 | `jamo` · `choseong` · `jungseong` · `jongseong` · `head` | `cluster` · `jungseong-cluster` · `jungseong-base` · `jungseong-tail` · `jongseong-cluster` · `jongseong-left` · `jongseong-right` |
| 그리는 재료 | `hoek` | `leaf` · `vector` |
| 접근성 | `sr-source` | |

`sr-source`는 시각용 `root`의 형제이고 화면에서만 숨긴다. `part` 값에 토큰이 여럿이면 `[part~="jamo"]`처럼 한 토큰을 고른다. 예를 들어 ‘과’를 `split`으로 나눈 구조는 다음과 같다. 자모는 조합형 문자로 적었다. 재료에 따라 생기는 자모 내부 노드와 나머지 속성은 생략했다.

```html
<span part="glyph" data-jung-layout="split-right" data-jong-layout="none">
  <span part="glyph-body">
    <span part="jamo choseong">ᄀ</span>
    <span part="cluster jungseong-cluster">
      <span part="jamo jungseong jungseong-base">ᅩ</span>
      <span part="jamo jungseong jungseong-tail">ᅡ</span>
    </span>
  </span>
</span>
```

### 안정 data 속성

바탕 요소에 표시된 결과와 작성자의 입력을 나눠 본다.

- 그린 결과는 `data-fy-font`, `data-fy-size`, `data-fy-wrap-unit`과 설정한 `data-fy-spacing`, `data-fy-animate`, `data-fy-seed`, `data-fy-jamo-seeds` 등으로 확인한다. 브라우저가 관리하는 `data-fy-host`는 전용 태그에서 `custom-element`, 클래스 방식에서 `decorator`다. 정적 출력은 업그레이드 전 `static`일 수 있다.
- 클래스 방식의 `data-font`, `data-size` 등은 작성자의 입력으로 남는다. 전용 태그에서만 만드는 `data-font`·`data-profile`·`data-size`·`data-wrap-unit`·`data-animate`·`data-seed` 사본과 `data-fy-profile`·`data-fy-expression`은 [폐기 예고](./public-surface.md#폐기-예고)한 호환 표시다.
- 실제 나누기는 `data-fy-vowel-depth`와 `data-fy-coda-depth`로, 맞추기 어려운 조합은 `data-fy-composition-status`로 확인한다. 재료와 디자인에 따른 표시는 [재료별 지원표](./shape-material-design.md)에 있다.

| 글자·구성 노드 | 의미 |
| --- | --- |
| `data-hangul` · `data-glyph-kind` | 음절 분해 여부와 `hangul` · `latin` · `digit` · `punctuation` · `symbol` 갈래 |
| `data-jung-layout` · `data-jong-layout` | `right` · `bottom` · `split-right`와 `none` · `single` · `double`의 조합 |
| `data-fy-layout-bucket` · `data-fy-axis` · `data-fy-open` · `data-fy-jong-count` | `right` · `bottom` · `split` 축과 `open` · `closed` 여부를 묶은 값(예를 들어 `split-closed`), 축, 열림 여부, 받침 수 |
| `data-jamo` · `data-jamo-role` | 조합형 자모와 초성·중성·종성 역할, 또는 머리 음절과 `head` 역할 |
| `data-fy-role` | `head` · `choseong` · `jung-main` · `jung-base` · `jung-tail` · `jong-main` · `jong-left` · `jong-right` · `jung-cluster` · `jong-cluster` |

[브라우저의 DOM 그리기](../../font-kku.js)에서 다음 번호를 부여한다. CSS에서는 대응하는 `--fy-…-index`를 읽는다.

| 속성 | 기준 | 예 |
| --- | --- | --- |
| `data-line-index` | 원문의 줄바꿈으로 나눈 줄 번호. 0부터 센다. | 폭이 좁아 같은 줄에서 꺾여도 줄 번호는 유지한다. |
| `data-word-index` | 줄 안에서 낱말과 공백 묶음을 함께 센 자식 번호. 각 줄에서 0부터 시작한다. | ‘가’와 ‘나’ 사이를 두 칸 띄워도 두 낱말은 0과 2다. |
| `data-glyph-index` | 바탕 요소 전체의 글자 번호. 공백 묶음과 줄바꿈을 빼고 0부터 센다. | ‘가 나’ 다음 줄 ‘다’의 글자 번호는 2다. |
| `data-jamo-index` | 초성·중성·종성 표 안의 번호. 같은 자모와 역할은 위치가 바뀌어도 같은 값이다. | ‘광’의 받침 ㅇ은 21이다. `head`에는 이 번호가 없다. |
| `data-sprite-jamo-index` | 호환 자모를 [자소판 종류별 표](./image-sprite-fonts.md#런타임-계약)에서 찾은 열 번호 | 같은 ㅇ은 자음 행의 11번이다. |

시차를 줄 때는 글자 번호와 역할을 함께 쓴다. 바탕 요소에 지정한 씨앗값은 `--fy-seed`로 읽는다. [움직임과 변주](./animation-and-variation.md)를 참고한다.

현재 기본 제공 일반 글꼴은 `gothic.css`의 한 단계 저작을 기준으로 한다. `sebul.css`와 같이 글꼴 레이어의 바탕 요소 블록에서 자리 변수로 뼈대를 잡고(자모 레이어·문맥 레이어는 자리로 풀리지 않는 자모별·이웃 조건별 보정만 더한다), 직접 내보내지지 않는 부모 자리(`--fy-tc-*`, `--fy-tl-*`, `--fy-tr-*`, `--fy-mc-*`, `--fy-bs-*`, `--fy-xl-*`, `--fy-xr-*` …)로 형제 자리의 배치를 한 번에 잡을 수 있다. 부모 자리는 내보내지지 않고 자식과 역할이 같다 — `br`은 `bottom:double`에서 실제로 내보내는 자리라 누구의 부모도 아니다(전에는 `--fy-br-*`가 세로모음 짜임의 홑받침 자리 `brs`로 새어 들어갔다). `--fy-tlo-*`, `--fy-tlc-*`, `--fy-tls-*`, `--fy-tro-*`, `--fy-trc-*`, `--fy-trs-*`, `--fy-brs-*`, `--fy-brd-*`, `--fy-bbrs-*`처럼 더 잘게 나뉜 자리와 `--fy-jung-cluster-open-*`, `--fy-jung-cluster-closed-*`, `--fy-jong-cluster-right-*`, `--fy-jong-cluster-bottom-*`, `--fy-jong-cluster-split-*` 같은 묶음 변수도 같은 한 블록 안에서 바로 쓸 수 있다. 런타임이 노출하는 `data-fy-layout-bucket`, `data-layout-key`, `data-fy-axis`, `data-fy-open`, `data-fy-jong-count`, `data-fy-role`은 구조 기반 선택자가 정말 필요할 때만 쓰는 보조 계약으로 남긴다. `gothic2.css`는 현재 `gothic.css`를 불러오는 하위 호환 별칭이다.

## CSS 변수 계약

글꼴은 CSS 변수를 사용해 변형 값을 주입한다. 현재 구현의 기본 저작 수단은 `data-fy-pos` 배치 토큰에 대응하는 자리 변수다.

바탕 요소를 고르는 조건은 `:where([data-fy-font="이름"])` 한 가지 관례만 쓴다. 런타임이 업그레이드할 때 정본 확정 글꼴 이름을 찍으므로(폐기 예정 별칭 `default`/`classic`/`gothic2`도 `sebul`/`gothic`으로 정규화 — [ADR-005](../ADR/ADR-005-font-alias-normalization-and-gating.md)), 글꼴 CSS는 작성자가 쓴 `data-font`/`data-profile`, 별칭 계열, `font-kku[font=...]` 속성 선택자를 나열할 필요가 없다. 특히 클래스 방식 입력과 `data-fy-font`를 OR 조건으로 함께 쓰면 JS 1회 글꼴 덮어쓰기에서 두 글꼴이 동시에 맞을 수 있으므로 금지한다.

아래 `rounded`는 새 CSS 파일을 설명하기 위한 예시 이름이다.

```css
@layer font-kku.font, font-kku.jamo, font-kku.context;

@layer font-kku.font {
  :where([data-fy-font="rounded"]) {
    --fy-font-id: rounded;
    --fy-contract: 2;
    --fy-material: system;
    --fy-expression-mode: general;
    --fy-glyph-width: 1em;
    --fy-glyph-height: 1.25em;
    --fy-word-gap: 0.32em;
    --fy-line-gap: 0.2em;
    --fy-space-width: 0.5em;

    --fy-tlo-top: -2%;
    --fy-tlo-left: -2%;
    --fy-tlo-size: 0.88em;

    --fy-tro-top: 5%;
    --fy-tro-left: 35%;
    --fy-tro-size: 0.92em;

    --fy-brs-top: 40%;
    --fy-brs-left: 5%;
    --fy-brs-size: 0.72em;
  }
}
```

## 글꼴 계약 v2 — 레이어와 레벨

정본 결정은 [ADR-008](../ADR/ADR-008-font-contract-v2.md)이다. 이 절은 글꼴 CSS가 지켜야 할 구조만 요약한다.

### Cascade layer

모든 글꼴 CSS는 첫 규칙으로 같은 순서 선언을 두고, 나머지 규칙을 전부 세 레이어 안에 둔다. 고정 글꼴 모양(세벌식·직결식)의 손 보정을 쓰는 글꼴만 `font-kku.tune` 블록을 더하고, 그때 첫 문장은 다섯 계층이다. 순서 선언은 멱등이라 글꼴마다 반복해도 불러오는 순서와 무관하게 순서가 고정된다.

```css
@layer font-kku.font, font-kku.jamo, font-kku.context;
```

| 레이어 | 담는 규칙 | 선택자 모양 |
| --- | --- | --- |
| `font-kku.font` | 바탕 요소 규칙(글꼴 변수, 역할·부모 자리·자리 변수, `[data-fy-vowel-depth="syllable"]` 같은 바탕 요소 조건)과 자리 단위 노드 규칙(`[data-fy-pos]`만 쓰는 규칙, 그림 자소 종류별 행 선택) | `:where([data-fy-font="X"])`, `… [data-fy-pos="t"]` |
| `font-kku.jamo` | 자모 정체성으로 고르는 규칙 | `[data-jamo]`, `[data-jamo-base]`, 선택적으로 `[data-fy-pos][data-jamo]` |
| `font-kku.context` | 이웃 조건으로 고르는 규칙 | 글자 칸의 자리 자모(`[data-fy-at-<자리>]`)·자모 목록(`[data-fy-jamos~=]`), 짜임 조건 |
| `font-kku.shape` | 코어 `font-kku.css`의 생성 구간만 쓴다 — 고른 고정 글꼴 모양의 모양 값(`--fy-shape-*`)을 내고 바탕 글꼴의 자모·짜임·문맥·음절 보정을 비운다(ADR-030 §2). 글꼴 CSS는 쓰지 않는다 | `:where(font-kku, .font-kku)[data-fy-layout="sebul-cases-v1"] …` |
| `font-kku.tune` | 고정 글꼴 모양(세벌식·직결식)의 손 보정 — 코어가 생성한 모양 값(`font-kku.shape`) 위 위치·크기(`--fy-shape-left·top·size·scale-x·scale-y`). 이 블록을 쓰면 첫 문장을 다섯 계층 `@layer font-kku.font, font-kku.jamo, font-kku.context, font-kku.shape, font-kku.tune;`으로 쓴다(ADR-030) | `:where([data-fy-font="X"][data-fy-layout="sebul-cases-v1"]) [data-jung-layout][data-jong-layout] [part~="choseong"][data-jamo]` |

- 뒤 레이어는 특이도와 무관하게 앞 레이어를 이긴다. 같은 레이어 안에서는 특이도가 정한다(`[data-fy-pos][data-jamo]`가 `[data-jamo]`를 이긴다).
- 레이어 밖에 있는 페이지 CSS는 모든 글꼴을 이긴다. 페이지는 `@layer reset, font-kku, app;`처럼 font-kku 전체를 자기 레이어 체계 안에 배치할 수도 있다.
- `font-kku.css`가 변수를 실제 속성(`inset`·`transform`·`font-size`·`clip-path` …)으로 바꾸는 소비 규칙은 레이어 밖에 둔다. 코어를 레이어에 넣으면 페이지의 요소 리셋에 자모 배치가 깨지기 때문이다. 코어가 생성한 모양 값만 `@layer font-kku.shape`에 있다(코어의 둘째 순서 문 `@layer font-kku.shape, font-kku.tune;`).
- 조합 확장은 글꼴 레이어 뒤에 붙는다: `font-kku.look`(꾸밈·변주, `font-kku-looks.css`) → `font-kku.motion`(자모 움직임, `font-kku-motion.css`). 두 파일도 전체 순서 문(`@layer font-kku.font, font-kku.jamo, font-kku.context, font-kku.look[, font-kku.motion];`)을 되풀이하므로 불러온 순서와 무관하다. 코어를 먼저 불러오는 보통의 차례에서 순서는 글꼴 세 계층 < `shape` < `tune` < 꾸밈 < 움직임 < 레이어 밖 페이지다.
- 꾸밈은 글꼴 린트를 받는 글꼴 CSS가 아니라 확장이다. 그래도 칠 속성과 `--fy-font-stroke`(폰트 레벨 획 폭이 없는 글꼴의 외곽선 — 스스로 선언한 글꼴은 제 값을 되찾는다)만 쓴다. 예외는 그림 자소의 마스크 칠 스위치(`--fy-sprite-paint: mask`)와 글자(`[part="glyph"]`)의 `drop-shadow`다. 자모 자리는 건드리지 않는다.

### 레벨 변수와 합성 규칙

코어 규칙이 레이어 밖에 있으므로 글꼴은 코어가 소유한 속성(`margin`, `inset`, `transform`, `font-size`, `font-weight`, `-webkit-text-stroke`, `clip-path`, 그리고 그림 자소 재료의 `background*`, `filter`, `inline-size`, `block-size`, `width`, `height`, `overflow`)을 선언해도 효과가 없다. 글꼴은 **변수로만** 자모 노드에 닿는다. 자소판도 `--fy-sprite-url`/`--fy-sprite-cell`/`--fy-sprite-cols`/`--fy-sprite-rows`/`--fy-sprite-kinds`(바탕 요소), `--fy-sprite-row`(노드), 자리 획 보정 `--fy-<slot>-dilate`(글꼴 레벨 기본 `--fy-sprite-dilate`)로 선언하고 코어가 칠한다([그림 자소 글꼴](./image-sprite-fonts.md)). 글꼴이 직접 선언하는 속성은 잉크의 칠(`color`, `text-shadow`, `-webkit-text-stroke-color` …)과 바탕 요소의 글꼴 기능(`font-feature-settings` …)뿐이다(허용 목록, 아래 "검사").

| 레벨 | 선언 위치 | 변수 | 합성 |
| --- | --- | --- | --- |
| 글꼴(`font`) | 바탕 요소 | `--fy-glyph-*`, `--fy-font-family`, `--fy-font-weight`, `--fy-font-stroke` … | 기본값 |
| 자리(`slot`) | 바탕 요소, 바탕 요소 조건 | 자리 → 부모 자리 → 역할: `--fy-<slot>-top/left/size/scale-x/scale-y/rotate/weight/stroke/clip/dilate`와 문자 매핑 | 상위(구체)가 대체 |
| 자모(`jamo`) | 자모 노드(`font-kku.jamo`) | 자리 변수의 노드 재선언 + `--fy-jamo-dx/dy/scale-x/scale-y/rotate/size/weight/stroke/clip`와 문자 매핑 | 대체 또는 누적(굵기·자르기는 대체) |
| 같은 짜임(`case`) | 자모 노드(`font-kku.context`) | `--fy-case-*`(자모와 같은 접미사) | 누적(굵기·자르기는 대체) |
| 문맥(`context`) | 자모 노드(`font-kku.context`) | 자리 변수의 노드 재선언 + `--fy-ctx-*`(자모와 같은 접미사) | 대체 또는 누적(굵기·자르기는 대체) |
| 이 글자만(`syl`) | 자모 노드(`font-kku.context`) | `--fy-syl-*`(자모와 같은 접미사) | 누적(굵기·자르기는 대체) |
| 손 보정(`tune`) | 고정 글꼴 모양 노드(`font-kku.tune`) | `--fy-shape-left/top/size/scale-x/scale-y`, 자모 보정 `--fy-jamo-*`와 문자 매핑 | 모양 값을 대체(위치·크기), 자모 보정은 누적 |
| 페이지(`page`) | 페이지 CSS·인라인 스타일 | `--fy-top/left/font-size/weight/stroke/clip`(대체), `--fy-scale-x/scale-y/rotate`(누적 보정), `--fy-sprite-filter`, `--fy-optical-sprite-*` | 최종 |

- 규칙은 하나다. **같은 변수는 대체되고, 누적이 필요한 보정은 레벨 전용 오프셋 변수로 쓴다.** 자모 규칙이 노드에 `--fy-t-left`를 다시 선언하면 자리 값을 대체한다. 바탕 요소 값은 상속으로 내려오므로 노드에 선언한 값을 이길 수 없다.
- 보정 수준(자모·같은 짜임·문맥·이 글자만)은 선택자 특이도와 상관없이 서로 다투지 않고 합쳐진다. 좁은 범위가 늘 이긴다는 [편집 범위 사다리](../ADR/ADR-035-scope-ladder.md)의 뜻이다. 예전 작업실이 같은 짜임·이 글자만 틀에 쓴 `--fy-ctx-*`는 그대로 문맥 보정으로 읽는다.
- 위치는 `(page 값 ?? slot 값) + jamo + case + ctx + syl 오프셋`이다. 오프셋의 `%`는 자리 top/left와 같은 글자 상자 기준이고 `em`은 노드 글꼴 크기 기준이다. `calc()`로 합산하므로 위치 계열에 단위 없는 `0`은 쓸 수 없다(`0%`로 쓴다).
- **대체값**이 있는 속성은 페이지 → 자리 → 부모 자리 → 역할 → 글꼴 → 내장값 순으로 해당 속성에 선언할 수 있는 첫 값을 찾는다. 역할의 배율은 자리 배율이 없을 때 쓰는 값이다. 이후 보정은 속성에 따라 더하거나 곱한다.
- 배율 = 자리 체인 배율 × 자모 × 같은 짜임 × 문맥 × 이 글자만 × 페이지(`--fy-scale-*`). 크기 = (페이지 `--fy-font-size` ?? 자리 체인 크기) × 자모 × 같은 짜임 × 문맥 × 이 글자만. 회전 = 자리 체인 회전 + 자모 + 같은 짜임 + 문맥 + 이 글자만 + 페이지(`--fy-rotate`). 굵기는 `--fy-weight`(페이지) → syl → ctx → case → jamo → 자리 체인 weight → `--fy-font-weight`, 잘라내기는 `--fy-clip`(페이지) → syl → ctx → case → jamo → 자리 체인 clip → `none` 순으로 좁은 것이 대체한다. 획 보상은 (`--fy-stroke`(페이지) ?? 자리 체인 stroke ?? `--fy-font-stroke`) + jamo + case + ctx + syl이다. 원소 획과 그림 세트에서는 괄호 안이 듣지 않고 뒤의 네 단계만 듣는다. 굵기는 두 재료 모두 듣지 않는다([재료마다 받는 것](shape-material-design.md)). `--fy-font-weight`는 노드별 덮어쓰기가 아니라 글꼴 레벨 기본값이다.
- 그릴 글자는 각 단계의 `glyph-text`와 `glyph-candidate`로 정한다. 페이지 → tune → syl → ctx → case → jamo → 자리·부모 자리·역할 → 글꼴 순이며 같은 단계에서는 후보가 앞선다. [문자로 자모 그리기](./font-authoring-and-calibration-guide.md#문자로-자모-그리기-adr-032)에서 직접 문자열과 후보의 차이를 확인한다.
- 자모별 잘라내기는 자모 레이어에서 자리 clip(`--fy-mt-clip: inset(0 0 31% 0)` 등)을 재선언한다.
- `--fy-top`, `--fy-left`, `--fy-font-size`, `--fy-weight`, `--fy-stroke`, `--fy-clip`, `--fy-scale-x`, `--fy-scale-y`, `--fy-rotate`, `--fy-sprite-filter`, `--fy-optical-sprite-*`, 깊이 변수 `--fy-jamo-depth`/`--fy-vowel-depth`/`--fy-coda-depth`, 짓는 방식 `--fy-composition`은 페이지 작성자 전용이다(글꼴의 깊이는 `--fy-font-*-depth`, 짓는 방식은 `--fy-font-composition` — [ADR-034](../ADR/ADR-034-composition-modes.md), 고르지 않아도 된다)(레지스트리 `declaredBy: page`). 글꼴이 쓰지 않으므로 글꼴을 가져다 쓴 페이지가 항상 마지막 말을 한다.
- 같은 레이어 안에서는 특이도가, 같으면 파일 순서가 정한다. 한 노드에 같은 특이도의 두 규칙이 겹쳐 속성별로 값을 나눠 갖지 않게 조건을 서로 배타적으로 쓴다(gothic의 ㅇ/ㅎ 초성 × mtl ㅗ 규칙이 예).

### 메타데이터

글꼴 CSS는 바탕 요소 규칙에 아래 세 값을 선언한다.

- `--fy-font-id: <name>` — 파일 이름과 같다. 런타임은 이 값으로 요청한 글꼴의 CSS가 바탕 요소에 도착했는지 판정한다.
- `--fy-contract: 2` — 글꼴이 따르는 계약 버전. 런타임이 지원하는 값보다 크면 글꼴별로 한 번 경고하고 그리기는 계속한다.
- `--fy-material: system | sprite | bundled` — 재료. 기본 제공 글꼴은 `system`(`sebul`, `gothic`과 그 파생 글꼴)과 `sprite`(`sprite-example`, `sprite-system`과 그 파생 글꼴)만 쓴다. `system`이 아니면 런타임이 바탕 요소에 `data-fy-material`을 찍고, `sprite`이면 `--fy-sprite-kinds`를 `data-fy-sprite-kinds`로 찍어 코어 그림 자소 재료 규칙의 조건으로 쓴다.

계열 `system` 글꼴이 무엇으로 자모를 그릴지(재료 축 `--fy-font-face`: `element`·`device`·`svg`)와 표준 잉크 상자(`--fy-font-ink-boxes: standard`), 글꼴 모양(`--fy-font-layout`)은 메타데이터와 따로 밝히는 글꼴 변수다. 고르는 차례와 결과는 [글꼴 모양·재료·디자인](./shape-material-design.md)에 있다.

런타임은 그릴 때 깊이·표현 모드와 함께 이 값을 읽고, `FontKku.fontInfo(host)`로 돌려준다. CSS가 닿았는지는 `loaded`, 실제 모양과 재료는 `layout`·`material`·`face` 및 각 진단으로 확인한다. 굵기를 조절하려면 `weightVariables`를 본다. 값이 `null`이면 재료를 아직 모르고, 빈 배열이면 지금 그린 한글 획에 듣는 페이지 굵기 변수가 없다. 스타일시트 `load`나 `FontKku.refreshAll()`, `FontKku.loadFont(href)` 뒤에 다시 해석한다. 자세한 동작은 [브라우저 런타임 설계](./browser-runtime-design.md)를 본다.

### 검사

글꼴 CSS 문법의 정본은 [ADR-008 §9](../ADR/ADR-008-font-contract-v2.md)다. 검사 모듈 `authoring/font-kku-lint.js`(`FontKkuLint.lint(css, { fileName })`)가 글꼴 작업실 파서 위에서 규칙 트리와 선택자를 문법대로 읽고, `node scripts/check_css_contract.js --check`(모든 `profiles/*.css`와 별칭 shim), `tests/font_lint.test.js`, 글꼴 작업실이 같은 모듈을 쓴다. 강제하는 것:

- 구조: 첫 문장이 레이어 순서 선언, 모든 규칙이 세 레이어 블록 안(최상위에는 그 밖에 `@font-face`만, 고정 글꼴 모양의 손 보정은 `font-kku.tune` 블록 — 그때 첫 문장은 다섯 계층), 레이어 안 조건부 그룹은 `@media`·`@supports`만, 중첩·익명 레이어·CSS nesting·`!important` 금지, `@import`는 별칭 shim의 대상 한 줄만
- 범위: 모든 선택자가 `:where([data-fy-font="<id>"])`로 시작(바탕 요소 조건은 그 `:where` 안, `<id>`는 소문자 — 런타임이 `data-fy-font`를 소문자로 찍는다), 런타임 DOM 계약의 속성과 `:is`/`:where`/`:not`/`:has`만
- 레이어 = 레벨: 파싱한 대상 복합 선택자와 조건으로 판정 — 바탕 요소·자리/역할/종류 조건은 `font`, 자모 조건은 `jamo`, 문맥 조건(글자 칸의 자리 자모·자모 목록, `:has()`, 조상·형제, 짜임)은 `context` — 조상 자리 `:has()`는 Chromium 무효화 비용 때문에 경고(`has-context`). 대상은 바탕 요소나 자모 노드(조상 글자를 대상으로 한 문맥 규칙은 오류)
- 변수: 레지스트리 `declaredBy: font`만, 범위(바탕 요소/노드)가 대상과 맞게, `--fy-jamo-*`·`--fy-ctx-*`·손 보정 `--fy-shape-*`(level tune)는 자기 레이어에서만. 미등록·폐기 예정·예약 자리 변수 금지
- 속성: 허용 목록(칠하기 — `color`, `text-shadow`, `-webkit-text-stroke-color`, `opacity`, `text-decoration*` …; 바탕 요소만 글꼴 기능). 위치·크기·변형·잘라내기·획 폭·배경·필터 등은 코어 소유
- 값: 레지스트리 `type` 검사, 길이 변수의 단위 없는 0(`0`, `0.0`, `-0`, `+0`, `calc()` 합의 `0`) 금지, 자산 `url()`은 상대 경로나 `data:`
- 메타데이터 세 값(`--fy-font-id`는 파일 이름과 일치)을 조건 없는 바탕 요소 규칙에. `--fy-material: sprite`이면 `--fy-sprite-url`과 `--fy-sprite-kinds`(`consonant`·`vowel`·`coda-cluster` 목록)도 있다

## 코어 규칙

실제 선택자와 계산식의 정본은 [코어 CSS](../../font-kku.css)다. 글자 폭이나 간격을 바꿀 때는 어느 상자가 영향을 받는지 먼저 확인한다.

| 대상 | 배치와 변수 |
| --- | --- |
| `line` | 최소 블록 크기는 `--fy-glyph-height`(기본 1.2em)다. `--fy-line-gap`은 줄 앞쪽 여백이다. |
| `word` | 기본 `inline-flex`에 진행 방향 끝 여백 `--fy-word-gap`을 준다. `wrap-unit`이 `word`나 `glyph`면 `inline-block`으로 바꾼다. `word`는 낱말 크기를 `max-content`로 두고 최대 크기를 100%로 제한해 단보다 긴 낱말은 안에서 꺾는다. `line`은 줄과 낱말 모두 `white-space: nowrap`이다. |
| `space` | 줄 처음·끝은 `--fy-space-count` × `--fy-space-width`(기본 0.5em)의 상자다. 낱말 사이에서는 보이지 않는 `::after` 공백과 `word-spacing`으로 같은 폭을 내서 줄을 바꾸는 자리에 온 공백이 접힌다. |
| 한글 `glyph` | 물리 폭 `--fy-glyph-width`(기본 1em)와 높이 `--fy-glyph-height`를 쓰고, 끝 여백 `--fy-glyph-gap`은 진행 방향에 더한다. 세로쓰기에서는 높이와 이 여백만큼 아래로 나아간다. |
| `glyph-body` · `cluster` | 상자 안에서 절대 위치로 겹친다. `glyph-body`는 세로쓰기에서도 `horizontal-tb`로 두어 음절 내부 좌표를 유지한다. 몸통의 이동·배율·회전은 진행 폭을 바꾸지 않는다. 묶음은 모음·받침과 짜임별 변수에서 공통 `--fy-cluster-*`로 대체한다. |
| `jamo` | `data-fy-pos`에 따른 자리 → 부모 자리 → 역할 선택에 [레벨별 보정](#레벨-변수와-합성-규칙)을 더한다. 예를 들어 `tlo`의 위쪽 위치는 `--fy-tlo-top`, `--fy-tl-top`, 역할의 위치 순으로 찾는다. |
| 비한글 `glyph` · `content` | 글자 상자의 진행 축 크기는 `--fy-content-advance`(기본 `auto`), 진행 방향 끝 여백은 0이다. `content`는 줄 높이 1로 자기 글꼴의 폭을 쓴다. [비한글 스타일 계약](#비한글-스타일-계약)을 함께 본다. |

예를 들어 가로쓰기에서 몸통만 0.72배로 줄이면 그 다음 글자는 여전히 원래 위치에서 시작한다. `golmok`은 1em 칸에 `--fy-glyph-gap: -0.26em`을 더해 다음 한글을 0.74em 뒤에 둔다. 세로쓰기에서는 같은 값이 1.2em 높이에 더해져 0.94em이 된다. 가로 간판과 세로 간판은 같은 문구로 따로 확인한다.

### 기계 판독용 CSS 계약

`spec/css-variables.json`은 공개 `--fy-*` 목록과 type/kind/surface/default, 레벨 메타데이터(`level`·`scope`·`declaredBy` — 글꼴이 선언해도 되는지, 페이지 전용인지, 런타임·코어 전용인지), role/family, 자리 트리(`parent`·`role`)와 자리 생애주기 메타데이터를 기록한다. 현재 변수·자리 규모는 `node scripts/check_css_contract.js --check` 출력으로 확인한다. `font-kku.css`는 실제 선택자와 대체값을 실행하는 정본 구현으로 유지하되 자리·역할 블록(`slotContract`)과 묶음 블록(`clusterContract`)은 레지스트리에서 생성한다. 검사기가 레지스트리와 이름·마지막 대체값을 대조하고, 글꼴 CSS에는 위의 v2 검사를 적용한다.

자리는 `active`/`fallback`/`reserved`/`deprecated`로 나뉜다. 정확한 생애주기와 내보내는 자리 집합은 레지스트리와 배치 spec이 정본이며, 새 글꼴은 deprecated/reserved 토큰을 사용하지 않는다. 글꼴 편집기의 자리 계약과 `font-kku.css` 디스패치 블록은 레지스트리에서 `node scripts/check_css_contract.js --write`로 생성한다(`font-kku.css`를 바꿨으면 `python scripts/sync_assets.py`로 사본도 갱신한다). 자세한 정본 방향은 [ADR-007](../ADR/ADR-007-css-variable-registry-and-editor-codegen.md)을 따른다.

## 레거시 이전 대응표

레거시 위치 클래스는 새 시스템에서 "클래스 이름 1개"로 직접 치환되지 않는다. 새 계약에서는 다음 조합으로 표현한다.

- `part` 토큰: 자소의 역할
- 글자 `data-*`: 음절 짜임
- CSS 변수: 실제 좌표와 배율

즉, 레거시의 `tl`, `tr`, `ml`, `mtl`은 새 시스템에서 선택자 + 변수 조합으로 대응되고, 필요하면 `tlo/tlc/tls`, `tro/trc/trs`, `blr/brs/brd`, `bl/br`, `bbrs/bbrd` 같은 active 상태의 더 잘게 나뉜 자리로 세분할 수 있다.

| 레거시 | 레거시 의미 | 새 선택자 모양 | 비고 |
| --- | --- | --- | --- |
| `tl`, `tlo`, `tlc`, `tls` | 세로모음/합자모음 짜임의 초성 | `[part~="choseong"]` | `tlo=right-open`, `tlc=right-closed`, `tls=split-open` |
| `tr`, `tro`, `trc`, `trs` | 세로모음 중성 또는 합자모음 중성의 오른쪽 부분 | `[part~="jungseong"]` 또는 `[part~="jungseong-tail"]` | `tro=right-open`, `trc=right-closed`, `trs=split-open tail` |
| `ml` | 합자모음 중성의 기본 부분 | `[data-jung-layout="split-right"] [part~="jungseong-base"]` | `ㅘ`, `ㅢ` 같은 경우 |
| `mtl` | 받침이 있을 때 위로 당겨진 합자모음 중성의 기본 부분 | `[data-fy-pos="mtl"]` 또는 `[data-jung-layout="split-right"][data-jong-layout="single"] [part~="jungseong-base"]` | 위치 이동은 `--fy-mtl-top`(자리) 또는 자모 레이어의 `--fy-jamo-dy`로 조정 |
| `tt/ttl` | 받침 때문에 위로 이동한 초성 | `[data-fy-pos="tt"]`, `[data-fy-pos="ttl"]` 또는 `[data-jong-layout="single"] [part~="choseong"]` | 왼쪽 미세 이동은 `--fy-tt-left` / `--fy-ttl-left`(자리) 또는 `--fy-jamo-dx`로 조정 |
| `blr/brs/brd`, `bl/br`, `bbl/bbrs/bbrd` | 받침 노드 | `[part~="jongseong"]`, 겹받침이면 `[part~="jongseong-left"]`·`[part~="jongseong-right"]` | `brs=right:single`, `blr/brd=right:double`, `bl/br=bottom:double`, `bbrs=split-right:single`, `bbl/bbrd=split-right:double`. 옛 `bbr`은 은퇴한 자리라 노드에 찍히지 않고 검사기가 거부한다 |

‘과’를 모음 깊이 `split`으로 나누면 [위의 DOM 예](#안정-part-토큰)처럼 두 중성 노드가 생긴다. 이때 글꼴 CSS는 `[part="glyph"]`를 기준으로 삼고, 필요하면 `glyph-body` 또는 `jungseong-cluster`에 광학 상자 변형을 준 뒤 `jungseong-base`와 `jungseong-tail` 각각의 자리 변수(`--fy-ml-*`, `--fy-trs-*` 등)를 조정하면 된다. 자모별 차이는 자모 레이어의 자리 변수 재선언이나 `--fy-jamo-*` 오프셋으로 준다. `--fy-top` / `--fy-left`는 페이지 전용이라 글꼴이 쓰지 않는다. 한글 자모 노드는 자손 관계만 보장되고 직계 자식 관계는 보장하지 않는다.

## 짜임별 스타일

모든 한글 음절이 같은 구조는 아니므로, CSS 글꼴은 음절 짜임에 따라 다르게 적용되어야 한다.

예:

- 세로모음 짜임인지(중성이 오른쪽)
- 가로모음 짜임인지(중성이 아래)
- 합자모음 짜임인지(복합 모음)
- 민글자인지, 홑받침인지, 겹받침인지

짜임과 나누기 방식은 배치 토큰에서 함께 확인한다. 예를 들어 모음과 받침을 각각 `split`으로 나눈 경우 세로모음 중성은 `tro`/`trc`, 합자모음 중성은 `ml`+`trs`/`mtl`+`ttr`, 겹받침은 `blr`+`brd`/`bl`+`br`/`bbl`+`bbrd`로 내보내지므로 먼저 해당 자리 변수를 바탕 요소에 선언한다. 자리로 표현되지 않는 이웃 조건만 문맥 레이어에서 노드 변수로 준다.

예시:

```css
@layer font-kku.font {
  :where([data-fy-font="rounded"]) {
    --fy-tro-left: 52%;   --fy-tro-top: 14%;    /* 오른쪽형 중성 */
    --fy-ml-left: 14%;    --fy-ml-top: 38%;     /* 분리 중성 base */
    --fy-trs-left: 50%;   --fy-trs-top: 10%;    /* 분리 중성 tail */
    --fy-blr-top: 58%;    --fy-brd-top: 58%;    /* right:double 겹받침 */
    --fy-brd-scale-x: 0.82;
  }
}

@layer font-kku.context {
  /* 초성이 ㅇ일 때만 아래 ㅗ를 내린다 — 같은 slot 값에 누적 */
  :where([data-fy-font="rounded"]) [part="glyph"][data-fy-jamos~="ᄋ"] [data-fy-pos="m"][data-jamo="ᅩ"] {
    --fy-ctx-dy: 3%;
  }
}
```

## 복합 모음 그리기 (합자모음 짜임)

`data-jung-layout="split-right"`는 합자모음 짜임을 가리킨다. 실제로 생기는 노드는 모음 깊이에 따라 달라진다. ‘과’를 예로 들면 아래와 같다.

| 모음 깊이 | 표시 단위 | 자모 역할(`data-fy-role`) |
| --- | --- | --- |
| `split` | ᄀ · ᅩ · ᅡ | `choseong` · `jung-base` · `jung-tail` |
| `whole` | ᄀ · ᅪ | `choseong` · `jung-main` |
| `syllable` | 고 · ᅡ | `head` · `jung-tail` |

아래는 `split`으로 나눈 가로 부분과 세로 부분을 시각적으로 잇는 기법이다. [그림 자소에서의 제약](./image-sprite-fonts.md#같은-글자를-몇-칸으로-그리나)도 함께 본다.

### 세 가지 기법

| 기법 | CSS 수단 | 효과 |
| --- | --- | --- |
| **겹침 배치** | 가로 부분 `left`↑ + 세로 부분 `left`↓ | 경계 상자 겹침으로 간격 해소 |
| **scaleX 확장** | 가로 부분 자리 `--fy-ml-scale-x: 1.2` | 오른쪽으로 시각 확장 (기준점: 왼쪽 위) |
| **크기 균형** | 가로 부분 작게, 세로 부분 크게 | 실제 고딕체의 비율 모사 |

세 기법을 조합하면 분리된 자모가 하나의 복합 모음처럼 인식된다.

### 예시: 과 (ㄱ + ㅗ + ㅏ, 합자모음 짜임·민글자)

```
┌─────────────────┐ 1em × 1.2em glyph box
│ ㄱ(tl)          │ top:0%, left:0%, size:0.66em
│   0.66em        │
│                 │
│  ㅗ(ml)←──scaleX:1.2──→  ← left:6%, 오른쪽으로 밀기
│   0.54em×1.2              ← 시각적 오른쪽 끝 ≈ 71%
│        ㅏ(tr)   │ top:2%, left:34%, size:0.66em
│        0.66em   │           ← 세로 파트 왼쪽으로 당기기
│                 │
└─────────────────┘
       ↑ ㅗ 우측 끝(~71%)이 ㅏ 좌측(34%)을 넘어서 겹침 발생
```

### 주의사항

- 위의 수치는 설명용 예이다. 위치를 먼저 맞추고 배율을 조절한 뒤 획의 굵기와 속공간을 확인한다.
- 받침을 넣으면 중성에 남는 공간이 달라진다. 같은 초성으로 ‘과·곽·괆’을 나란히 그려 초성과 중성이 닿거나 받침을 가리지 않는지 확인한다.
- 음수 `left` 값도 CSS에서 유효하나, 글자 상자 밖으로 나가므로 주의.

## 비한글 스타일 계약

런타임은 NFC 정규화 후 한 글자 단위가 현대 한글 완성형 음절 하나일 때만 음절을 분해한다. 나머지는 공통 글자 요소 아래에 `content` 하나를 두고 `data-glyph-kind`로 구분한다. `latin`은 ASCII 영문자, `digit`과 `punctuation`은 숫자와 문장 부호 표에 있는 문자다. 독립 낱자, ‘가’에 결합 부호가 붙어 한 덩이로 남는 경우도 `symbol`이 될 수 있다. 독립 낱자는 [그림 자소판](./image-sprite-fonts.md#기본-css-계약-글꼴-계약-v2)에 칸이 있으면 그 칸을 쓴다.

```html
<span part="glyph" data-hangul="false" data-glyph-kind="latin">
  <span part="content">A</span>
</span>

<span part="glyph" data-hangul="false" data-glyph-kind="symbol">
  <span part="content">◎</span>
</span>
```

- `.asc` -> `[part="glyph"][data-glyph-kind="latin"] [part="content"]`
- `.etc` -> `[part="glyph"][data-glyph-kind="symbol"] [part="content"]`

숫자와 영문의 `[part="content"]`는 `--fy-weight` → `--fy-font-weight` → 상속한 `font-weight` 순서로 굵기를 정한다. 제목에 `font-weight`만 지정해도 글꼴 CSS가 준 굵기가 남을 수 있다. 원소로 그린 한글 획은 `--fy-element-width`·`--fy-element-weight`로 조정하므로, 한글과 숫자가 섞인 제목을 바꿀 때는 양쪽을 함께 본다.

한글 획을 바꿔도 숫자와 영문의 윤곽은 그대로일 수 있다. `--fy-font-family`는 바탕 요소에 적용되고 `content`가 물려받는다. 예를 들어 [문장 부리](../../profiles/munjang.css)는 Georgia를 맨 앞에 둔다. `--fy-content-advance`는 글자 상자의 진행 폭을 정한다. 폭을 좁히면 실제 잉크가 이웃 칸에 닿을 수 있다. `--fy-content-size`, 이동·배율과 기기에서 실제로 쓰는 글꼴을 함께 확인한다. [글꼴 파일로 내보내기](./image-sprite-fonts.md#글꼴-파일로-내보내기)에서는 영문과 숫자가 빠지므로 `report.skipped`도 확인한다.

## 그룹 레벨 스타일

글꼴은 자소뿐 아니라 그룹 레벨도 조절할 수 있어야 한다.

- 줄(line): 줄 간격, 정렬, 등장 움직임
- 단어(word): 단어 간격, nowrap 정책
- 공백(space): 공백 폭, 연속 공백 표현
- 글자(glyph): 글자 폭, 높이, 기울기, 호버 효과

이 구조가 있으면 "글꼴"뿐 아니라 "글자 움직임 스타일"도 꾸러미로 묶을 수 있다.

## 성능 측면

색이나 자리만 바꾸면 브라우저가 기존 노드의 스타일을 다시 계산한다. 정규화한 `font`·`jamo-set`, 나누기, 재료 계열이나 획 깊이를 바꾸면 자모 트리가 달라질 수 있어 다시 만든다. 크기만 조정하는 미리보기에서는 바탕 요소의 `size` 속성을 바꿔 비교한다. 명시적으로 `render(host, options)`나 `refresh(host, options)`를 호출하면 전체 그리기 과정을 거친다. 보존 조건과 예외는 [변경 종류별 갱신](./browser-runtime-design.md#변경-종류별-갱신)을 따른다.

## 저작 모델

글꼴 전체의 폭과 높이부터 잡고, 역할·부모 자리·자리 순으로 좁힌다. 자리만으로 표현하기 어려운 차이는 자모·같은 짜임·문맥·이 글자만 보정으로 나눈다. 고정 모양을 고른 경우에는 코어가 `font-kku.shape`에서 적용한 도장을 확인하고 `font-kku.tune`에서 손 보정한다.

바탕 요소 조건은 정본 `data-fy-font` 하나로 전용 태그와 클래스 방식을 함께 덮는다.

### 파생 글꼴의 생성 범위

`scripts/build_derived_fonts.js`가 기반 글꼴의 자리와 보정을 읽어 선택자와 `--fy-font-id`를 바꾸고, 파생 글꼴 CSS의 자기 이름이 붙은 `GENERATED` 구간에 쓴다([ADR-010](../ADR/ADR-010-derived-fonts-and-script-loader.md)). 기반은 직접 교정한 글꼴에서 고른다. 생성기는 파생 글꼴을 다시 기반으로 삼는 경우, 기반과 `expressionMode`·`vowelDepth`·`codaDepth`가 다른 경우, `sidecar`가 `false`가 아닌 경우를 거부한다.

- **글꼴별 보정**은 생성 구간 밖에서 확인한다. `malang`은 기울기와 문맥 보정을 더하고, `jikgyeol`은 고정 모양을 고른다. `golmok`은 글자 몸통의 가로 배율과 글자 사이·공백 폭을 줄인다.
- **그림 자소**는 `sprite-system`의 자리를 바탕으로 해당 글꼴의 자소판을 연결한다. `scripts/build_jamo_svg.js`에서 획 뼈대(`skeleton`)와 질감(`texture`)을 고른다. 파생 CSS를 만들 때 `fit`이 있는 뼈대에는 간격과 획 굵기 보정이 들어가며, `displayFit`도 있으면 문맥별 자리 보정을 더한다. [그림 자소 글꼴](./image-sprite-fonts.md)에 칸과 행의 계약이 있다.
- **꾸밈**만 새로 만들 때는 `spec/themes.json`의 `looks`에 더한다. `from`이 지정된 꾸밈은 꾸러미 글꼴의 손으로 쓴 칠에서 클래스를 만든다. `scripts/build_looks.js`는 클래스와 함께 꾸러미 글꼴 CSS 안의 원소·SVG 칠 구간도 생성한다. 같은 파일 안에서도 생성기 이름으로 소유 구간을 가른다.

본문과 간판용 `bareun`·`madang`·`munjang`은 `scripts/jamo_reading.js`에서 `displaySkeleton`의 문맥별 여백을 이어받는다. 굵기를 보정하면 쌍자음 안의 두 낱자가 붙기 쉬워진다. 그래서 가로로 누르는 칸에서는 두 낱자의 안쪽을 더 비우고, ㅃ의 기둥 두께는 ㅂ 하나의 안쪽 폭에 맞춰 제한한다. 자소판 시험(`tests/lineup_shapes.test.js`)이 보정 칸에서 실제로 늘어난 윤곽까지 따라가 틈과 잘림을 살핀다.

세 글꼴의 `--fy-sprite-paint: mask`는 한글을 현재 글자색으로 칠한다. 획의 비율을 바꿀 때는 한글 몸통 배율과 한 글자가 차지할 폭을 따로 맞춘다. 예를 들어 너른 마당은 원본에서 세로획을 얇게 그린 다음 CSS에서 몸통을 가로 1.19배, 세로 0.86배로 편다. 가로쓰기에서 `--fy-glyph-width` 1em에 `--fy-glyph-gap` 0.19em을 더해 다음 글자도 그만큼 뒤에 놓는다. 이 간격과 공백 너비는 글꼴 파일 시험(`tests/test_export_matches_screen.py`)에서 화면과 견준다. 한글 몸통 밖의 영문과 숫자는 기기 글꼴로 그리며 굵기는 `--fy-font-weight`로 정한다.

파생 글꼴의 꾸밈은 씨앗을 읽을 수 있다(**씨앗 반응 글꼴**, [ADR-016](../ADR/ADR-016-seed-aware-fonts.md)). 씨앗 규칙은 `:where([data-fy-font="<id>"][data-fy-jamo-seeds="true"])` 조건으로 `jamo-seeds`를 켠 바탕 요소에만 닿고, `(var(--fy-jamo-seed, 0.5) - 0.5)` 꼴이라 값이 없으면 0이다. 기하는 기반이 쓰지 않는 자모 레벨 변수로, 칠은 허용 속성으로만 쓰며, 폭은 겹침 감사의 씨앗 표본(`tests/overlap-policy.json` `seeds`)이 정한다. 기본 제공: `malang`·`crayon`·`chalk`·`jasu`·`sticker`·`glitch`.

실제 저작 순서와 교정할 때 볼 표본은 [글꼴 저작·교정 안내](./font-authoring-and-calibration-guide.md)에 있다.

## 용어

문서 용어는 아래처럼 정리한다.

- `theme`(테마): 여섯 축을 고른 조합에 붙인 이름이다(`spec/themes.json`, [ADR-017](../ADR/ADR-017-composition-axes-and-themes.md)). 색감만 뜻하지 않는다. 칠만 다른 표현은 꾸밈(`kku-look-*`)이다
- `style font`: 자소 기하와 배치를 정의하는 글꼴 유사 단위
- `font pack`: 여러 글꼴 CSS 모음

실제 제품에서는 `font`를 공식 용어로 쓰는 편이 명확하다.

## 결론

어느 글꼴에서 출발했는지 확인한 뒤, 실제로 적용한 자리와 재료, 그 위의 꾸밈을 따로 읽는다. 새 글꼴을 만들 때도 어느 값이 바뀌어야 하는지에 따라 [저작 경로](./font-authoring-and-calibration-guide.md#3-어느-원본을-고칠까)를 고른다.

## Change Log
- 2026-12-27에 [노드와 번호](#런타임-계약), [진행 폭과 줄바꿈](#코어-규칙), [모음 깊이에 따른 역할](#복합-모음-그리기-합자모음-짜임), [비한글 글꼴과 폭](#비한글-스타일-계약)을 현행에 맞췄다.
- 2026-12-26 글꼴 선택·배치·재료·꾸밈의 관계, 파생 CSS의 생성 범위와 한글·숫자 굵기 확인법을 보완했다.
- 2026-10-31: 머리말을 공통 형식으로. CSS 글꼴의 재료를 원소 기본(ADR-024)으로 고침, 레이어 표에 `font-kku.shape` 추가와 코어 소비 규칙만 레이어 밖이라고 바로잡음, 레벨 표·합성 규칙·코어 발췌에 같은 짜임(`--fy-case-*`)·이 글자만(`--fy-syl-*`) 보정(ADR-035)과 손 보정(`tune`) 추가, 용어 `theme`을 ADR-017 테마로 맞춤(PLAN-DOCS-001)
