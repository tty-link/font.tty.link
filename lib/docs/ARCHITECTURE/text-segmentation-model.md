# 텍스트 분절 모델

> 상태: 현행 · 관련 결정: [ADR-003](../ADR/ADR-003-accessibility-contract.md), [ADR-020](../ADR/ADR-020-rendering-boundaries-and-recovery.md)
>
> 원문을 나누는 차례와 화면에서 줄을 바꾸는 조건을 0.1.8 기준으로 설명한다. 0.1.7에는 긴 낱말을 나누는 `word` 동작이 없다.

## 세그먼트 트리

[런타임](../../font-kku.js)의 `buildTextModel`은 원문을 정규화하고 줄을 나눈 뒤, 각 줄에 낱말과 공백 묶음을 둔다. 낱말 안의 글자 하나가 `glyph`다. 예를 들어 `"가 나\n다"`에서 모델과 화면의 순번은 다음과 같다.

| 줄 | 줄 안의 자식 | 모델의 글자 `index` | 화면의 `data-glyph-index` |
|---|---|---|---|
| 0 | 0번 낱말 ‘가’ | 0 | 0 |
| 0 | 1번 공백 | 없음 | 없음 |
| 0 | 2번 낱말 ‘나’ | 0 | 1 |
| 1 | 0번 낱말 ‘다’ | 0 | 2 |

`data-word-index`는 줄 안에서 공백 묶음도 세므로 위의 세 낱말은 0, 2, 0이다. 글자 `index`는 낱말마다 처음부터 센다. 반면 `renderTextModel`의 `data-glyph-index`와 `--fy-glyph-index`는 바탕 요소 안에서 공백과 줄바꿈을 빼고 이어서 센다. 움직임을 걸 때 이 순번을 쓴다.

### 한글 글자의 세 가지 값

`FontKku.createTextModel("화", "syllable")`의 첫 글자는 다음 정보를 함께 갖는다. 형식의 정본은 [타입 선언](../../font-kku.d.ts)의 `TextModel`과 `Glyph`다.

| 칸 | ‘화’에서 읽는 값 | 쓰는 곳 |
|---|---|---|
| `sourceJamo` | 초성 `ᄒ`, 중성 `ᅪ`, 종성 `""` | 음절을 이룬 원래 초·중·종성 |
| `jamo` | 초성 `["ᄒ"]`, 중성 `["ᅩ", "ᅡ"]`, 종성 `[]` | 자모의 논리 구성 |
| `display` | `head: ["호"]`, `headBase: "ᅩ"`, 초성 `[]`, 중성 `["ᅡ"]`, 종성 `[]` | 화면에 놓을 머리 음절과 그 옆 자모 |

한글은 `topology`에 모음 모양과 받침 구성, 자리표를 찾는 `placementKey`와 짜임 묶음 `layoutBucket`도 담는다. 비한글 글자는 이 네 칸이 없다. 어느 글자나 `source`·`kind`·`index`와 두 나누기 값(`vowelDepth`·`codaDepth`)은 있다.

`createTextModel(text, depth?)`은 바탕 요소의 CSS를 읽지 않는다. 인자를 생략하면 모음과 겹받침 모두 `split`이다. 글꼴을 밝히지 않은 브라우저의 기본 세벌식은 모음 `split`, 겹받침 `whole`이므로 모델로 그 결과를 확인할 때에는 `{ vowel: "split", coda: "whole" }`을 넘긴다.

## 정규화 규칙

### 줄 (`line`)

- 먼저 [원문을 고른다](./browser-runtime-design.md#요소-생애-주기). `text` 옵션이나 전용 태그의 `text` 속성으로 준 문자열에서는 `<br>`도 그대로 글이다. 모델을 만들 때에는 NFC로 정규화하고 `\r\n`과 `\r`을 `\n`으로 통일한 뒤 `\n`마다 줄을 만든다. 빈 줄도 남긴다.
- 바탕 요소 안의 `<br>`은 원문의 줄바꿈 하나로 읽는다. 옆에 붙은 빈칸·소스 줄바꿈·들여쓰기는 보통 글처럼 글로 세지 않고(U+00A0은 센다), 맨 끝의 `<br>` 하나는 줄을 더하지 않는다. `innerText`에 줄바꿈이 든 글을 넣거나 `<br>`과 글을 따로 덧붙여도 같다. 페이지가 `display: none`으로 감춘 `<br>`(좁은 화면의 `<br class="pc">`)은 줄이 아니고, 양옆의 빈칸과 소스 줄바꿈은 빈칸 하나로 이어진다. 글을 읽을 때 한 번 정하고 창의 너비를 따라 다시 정하지 않는다. 바탕 요소째 감춘 글의 `<br>`은 줄로 남는다. `<wbr>`은 글자도 나눌 자리도 되지 않는다.
- 바탕 요소에 든 글을 읽을 때 맨 앞과 맨 뒤의 줄바꿈 하나는 그 옆의 들여쓰기와 함께 뺀다. 코드 정리 도구가 태그를 여러 줄로 나누며 넣은 것이다. 가운데의 줄바꿈과 줄바꿈 없는 앞뒤 공백은 원문이다. API로 준 글(`render(host, { text })`)과 정적 렌더러의 인자는 그대로 쓴다.
- 각 줄은 독립된 그리기 컨테이너가 된다.

### 단어 (`word`)

- `isInlineSpace`가 가르는 세 문자(일반 공백 U+0020, 탭 U+0009, NBSP U+00A0)가 각각 글자 한 단위일 때만 낱말이 갈린다. 예를 들어 전각 공백 U+3000은 낱말 안의 `symbol`이다.
- 단어 뒤 공백 정보는 불리언으로 줄이지 않고 별도 `space` 세그먼트로 보존한다.

### 글자 (`glyph`)

- 글자는 NFC 정규화 뒤 `Intl.Segmenter`가 가른 글자소 묶음(extended grapheme cluster) 하나다. 이 기능이 없으면 코드포인트마다 나눈다. 아래의 여러 코드포인트 예시는 묶음을 지원하는 환경 기준이다.
- 한 코드포인트짜리 한글 완성형 음절은 글자 1개로 처리한 뒤 내부에서 자소를 분해한다. NFC가 음절로 합성하는 조합형 자모열(NFD 한글, `가`+U+11A8 → `각`)도 같다.
- 음절로 시작하지만 코드포인트가 더 붙은 grapheme(`가`+U+0301, 중세 국어 방점 `한`+U+302E, `각`+U+11A8, `가`+U+11F0)은 분해하지 않는다. grapheme 전체를 담는 비한글 글자(`kind: "symbol"`, `data-hangul="false"`, `[part="content"]`)가 되어 뒤 문자가 화면과 평문 모드에서 사라지지 않는다.
- 이 분류는 자소판의 머리 그림 진단에도 적용된다. `--fy-composition: syllable`에서 `화`와 `화`는 머리 ‘호’가 있어 그림이 없다는 진단이 붙는다. `화\u0301`이 기호 한 글자면 머리가 없어 붙지 않는다. `Intl.Segmenter`가 없어 두 글자로 갈리면 첫 글자에 머리가 생겨 진단이 붙는다.
- `latin`은 `A`–`Z`와 `a`–`z` 한 글자에만 붙는다. `e\u0301`을 NFC로 합친 `é`는 한 코드포인트여도 `symbol`이다. `digit`·`punctuation`도 한 코드포인트 글자에만 붙고, 여러 코드포인트로 된 grapheme(이모지 ZWJ 시퀀스, 합쳐지지 않은 결합 악센트 등)은 `symbol`이다.
- 숫자·문장부호의 범위는 실행 언어의 Unicode 판 대신 `spec/tables.json`의 고정된 number/punctuation 표에서 생성한다. 이 분류를 JS와 네 보조 렌더러가 공유한다. NFC·grapheme 분절은 환경별 한계가 남으므로 [언어 공통 렌더 계약](renderer-contracts.md)의 지원 범위를 따른다.

낱글자용 API를 직접 부르면 분절을 거치지 않는다. `isHangulSyllable`은 첫 코드포인트만 검사하고, `decomposeGlyph`는 받은 문자열 전체를 한 칸으로 분류한다. `createTextModel`은 문자열을 정규화하고 나눈다. `Intl.Segmenter`가 있을 때 세 결과를 비교하면 다음과 같다.

| 인자 | `isHangulSyllable` | `decomposeGlyph`의 `kind` | `createTextModel`의 글자 |
|---|---|---|---|
| `화` (U+1112, U+116A) | `false` | `symbol` | `화` 한 음절 |
| `화\u0301` | `true` | `symbol` | 결합 부호를 포함한 기호 한 칸 |
| `화산` | `true` | `symbol` | `화`와 `산` 두 음절 |

### 공백 (`space`)

- 연속 공백, 탭, NBSP는 `space` 세그먼트로 보존한다.
- `raw`에는 원문 공백 시퀀스를 그대로 저장한다.
- `count`는 시각 폭 계산과 CSS 연결에 쓴다.
- `kind`는 일반 공백·탭·NBSP·혼합(`mixed`)을 구별한다. 코어 CSS는 탭도 한 칸으로 세고, 두 낱말 사이의 NBSP도 일반 공백과 같은 방식으로 줄을 바꾼다. 원문을 복사하면 탭과 NBSP가 보존된다.

## 줄바꿈 모델

`wrap-unit` 속성(클래스 방식은 `data-wrap-unit`)이나 `wrapUnit` 옵션으로 고른다. 어떤 값을 골라도 모델의 낱말과 공백은 같다. 실제 폭과 줄바꿈은 [코어 CSS](../../font-kku.css)가 정한다.

```html
<font-kku wrap-unit="glyph">안녕하세요 반갑습니다</font-kku>
<font-kku wrap-unit="word">안녕하세요 반갑습니다</font-kku>
<font-kku wrap-unit="line">안녕하세요
반갑습니다</font-kku>
```

`word`와 `glyph`는 모두 낱말을 통째로 다음 줄로 보낸다. 한 줄보다 긴 낱말만 글자 사이에서 나뉠 수 있다. 페이지의 `white-space: nowrap`을 물려받으면 긴 낱말도 나뉘지 않는다. 두 방식은 폭이 줄어드는 flex 항목이나 표의 칸에서 차이가 난다.

### `wrap-unit="glyph"`

- 낱말 크기는 남은 공간을 따라 줄어들 수 있다. 다음 줄에 온전히 들어가는 낱말 앞에서는 줄이 짧게 남을 수 있다.
- 나뉜 줄도 문단의 맞춤(가운데·오른쪽·오른쪽부터 쓰는 문단)을 따른다.
- 최소 너비(`min-content`)는 글자 한 칸이다. 좁은 flex 항목이나 표에서는 글자가 세로로 쌓일 수 있고, 한 칸보다 좁으면 넘칠 수 있다.
- 숫자와 문장부호도 글자 하나로 나뉜다. 나뉜 줄이 `.`이나 `)`로 시작할 수 있다.

### `wrap-unit="word"`

- 기본값이다. 낱말의 최소 너비(`min-content`)는 낱말 폭을 지켜 좁아진 flex 항목이나 표의 칸에서 한 글자씩 세로로 쌓이지 않게 한다.
- 낱말에는 `inline-size: max-content`와 `max-inline-size: 100%`를 함께 준다. 바탕 요소의 폭 상한은 `max(100% + 0.05px, 4em)`이다. Firefox에서 백분율 계산이 조금 작아지는 몫을 보태고, 작은 아이콘의 배지처럼 단이 좁으면 상한을 최소 4em으로 잡는다. 단이 4em보다 좁으면 글이 넘칠 수 있다. 짧은 글의 폭을 4em으로 늘리는 규칙은 아니다.
- 단보다 넓게 흐르는 띠처럼 쓰려면 바탕 요소의 폭 제한을 `max-width: none`으로 풀 수 있다. 페이지의 폭 제한이 필요하면 감싼 요소에 주거나 코어 규칙보다 우선하게 둔다.

### `wrap-unit="line"`

- 명시적 줄 단위만 유지한다.
- 줄과 낱말에 `white-space: nowrap`을 준다. 긴 한 줄은 화면 밖으로 나갈 수 있다.
- 포스터/제목형 레이아웃에 적합하다.

## DOM 구조

글꼴을 따로 고르지 않고 `과A `를 그린 예다. 한글 자모에는 조합형 문자(`ᄀ/ᅩ/ᅡ`)가 들어간다. `data-source`와 `sr-source`는 후행 공백까지 보존하며 런타임이 `aria-label`을 만들지 않는다. 그림을 만드는 획 자손과 일부 속성은 생략했다. 정적 HTML과 맞춰 보는 항목은 [공통 렌더 계약](./renderer-contracts.md#정본과-경계)과 [직렬화 사례](../../spec/html-cases.json)에 있다.

```html
<font-kku data-fy-upgraded="true" data-fy-font="sebul" data-source="과A ">
  <span part="root" data-fy-root="true" aria-hidden="true" data-fy-select="jamo" translate="no">
    <span part="line" data-line-index="0" style="--fy-line-index: 0">
      <span part="word" data-word-index="0" style="--fy-word-index: 0">
        <span part="glyph" data-source="과" data-hangul="true" data-glyph-kind="hangul"
              data-jung-layout="split-right" data-jong-layout="none"
              data-layout-key="split-right:none" data-glyph-index="0" style="--fy-glyph-index: 0">
          <span part="glyph-body" data-layout-key="split-right:none">
            <span part="jamo choseong" data-jamo="ᄀ" data-fy-pos="tls">ᄀ</span>
            <span part="cluster jungseong-cluster" data-fy-role="jung-cluster">
              <span part="jamo jungseong jungseong-base" data-jamo="ᅩ" data-fy-pos="ml">ᅩ</span>
              <span part="jamo jungseong jungseong-tail" data-jamo="ᅡ" data-fy-pos="trs">ᅡ</span>
            </span>
          </span>
        </span>
        <span part="glyph" data-source="A" data-hangul="false" data-glyph-kind="latin"
              data-glyph-index="1" style="--fy-glyph-index: 1">
          <span part="content">A</span>
        </span>
      </span>
      <span part="space" data-space-kind="space" style="--fy-space-count: 1"></span>
    </span>
  </span>
  <span part="sr-source" data-fy-sr="true" translate="no">과A </span>
</font-kku>
```

브라우저는 관리 root의 `aria-hidden="true"`로 분해한 자모를 보조기기에서 숨긴다. `sr-source`가 읽을 원문을 담는다. 브라우저가 만든 두 노드는 `translate="no"`로 페이지 번역에서 뺀다. 스크립트 없이 쓰는 정적 HTML에는 `translate="no"`와 `data-fy-select`가 없다.

바탕 요소의 상자는 코어 CSS가 이렇게 둔다.

- 기본은 `inline-block`, `wrap-unit="line"`은 `block`이다. 특이도가 0이라 층 밖의 페이지 규칙은 어느 것이든 이긴다. `<summary>`만 예외다 — 초기화 CSS의 `list-item`이 이기면 여닫는 세모가 글 위에 따로 선다. 표의 칸과 제목(`td`·`th`·`caption`)에는 `display`를 주지 않는다. `hidden` 속성이 있어도 주지 않아 브라우저가 감춘다. `hidden="until-found"`는 상자를 두고 속만 감춘다(`content-visibility: hidden`).
- 숨은 원문(`sr-source`)은 바탕 요소를 기준으로 절대 위치에 선다(`will-change: position`, 특이도 0). 기준이 바깥이면 스크롤 상자를 벗어나 페이지에 빈 스크롤을 만든다. `position`은 페이지의 몫으로 남긴다.
  - 그래서 바탕 요소는 제 `::before`·`::after`의 기준 상자이자 쌓임 맥락이다. 바깥 상자에 맞춰 놓은 `::after`는 바탕 요소로 옮겨 서고, `z-index: -1`인 것은 바탕 요소의 배경 위에 그려지고, 글자 칸에 건 `mix-blend-mode`는 바탕 요소 안에서만 섞인다. `will-change: auto`가 되돌린다.
  - 링크(`a`)와 `stretched-link` 클래스는 뺀다. `::after`를 카드에 맞춰 늘려 누르는 자리를 넓히는 일이 많아서다. 링크에는 빈 스크롤이 남는다. 스크롤 상자에 `position: relative`를 주면 없어진다. 링크 안에 넣은 바탕 요소는 빼지 않는다. 링크 목록을 담은 스크롤 상자가 흔하고, 카드를 덮는 `::after`는 대개 링크에 붙는다.
  - 원문을 흐름 안의 띄운 상자(`float`)로 두면 기준 상자가 필요 없지만 쓰지 않는다. 페이지가 `flex`로 둔 바탕 요소에서 칸이 하나 늘어 `gap`이 한 번 더 든다.
- `<ruby>` 안에서는 기준선에 맞춘다. 덧말 자리를 브라우저가 `<ruby>`의 글자 크기와 기준선으로 정하기 때문이다. 다른 곳에서는 위를 맞춘다. 두 규칙은 세기가 같아, 폰꾸 CSS보다 뒤에 온 페이지의 클래스가 둘 다 이긴다.
- `<font-kku>`와 줄 안 태그(`<span>`·`<a>` 등)에 붙인 클래스는 문단의 `text-indent`를 다시 받지 않는다. 문단에 붙인 클래스와 `wrap-unit="line"`은 제 첫 줄을 들여 쓴다. 페이지가 `display: block`·`float`를 주거나 flex 항목이 된 바탕 요소는 CSS로 가려낼 수 없어 들여 쓰지 않는다. 그런 요소에는 페이지가 `text-indent: inherit`를 준다.
- 낱말 사이의 실제 공백은 `visibility: hidden`이다. 밑줄·취소선은 글자 칸을 건너뛰므로 공백 밑에만 남지 않게 한다.
- `<s>`·`<del>`·`<strike>` 안에서는 코어 CSS가 글자 칸의 `::after`로 줄을 긋는다. 칸마다 다음 칸까지 이어서 낱말 안에서 줄이 바뀌어도 맞는다. 페이지는 같은 의사 요소에 `content: none`을 주어 지운다. CSS로 준 `text-decoration`은 칸에 물려오지 않아 알 수 없다.

### 자모 노드 계약

- 한글 글자는 `part="glyph"` 아래 `part~="glyph-body"`를 두고, 그 자손으로 `part~="jamo"` 노드를 만든다.
- 복합 모음/겹받침은 필요할 때 묶음 요소(`jungseong-cluster` / `jongseong-cluster`)를 먼저 만든다.
- 초성·중성·종성은 각각 `choseong`·`jungseong`·`jongseong` 토큰을 쓴다. 합자 모음을 머리 음절로 그리면 초성 대신 `head`가 생기고 그 옆에 중성 뒷부분이 선다.
- 복합 중성이 두 부분으로 나뉘면 `jungseong-base`, `jungseong-tail` 토큰으로 구분한다.
- 겹받침이 두 부분으로 나뉘면 `jongseong-left`, `jongseong-right` 토큰으로 구분한다.
- 자리 이름은 `data-fy-pos`로 읽는다. 위 ‘과’의 `ᅩ`는 `ml`, `ᅡ`는 `trs`다. 같은 중성이라도 나누기와 짜임에 따라 자리가 다르므로 [표시 계획](./renderer-contracts.md#표시-계획이-공유하는-것)을 따른다.

### 비한글 계약

- 비한글 글자도 똑같이 `[part="glyph"]` 요소로 감싼다.
- 글자 하나를 `[part="content"]`로 감싸고 `data-source`에 그 글자를 남긴다. 한글 음절에 결합 문자가 붙은 경우도 한 묶음을 담는다. `ㅋ` 같은 낱자는 `content` 안에서도 재료에 따라 원소 획이나 자소판 칸을 쓸 수 있다.
- 구분은 `.asc`, `.etc` 같은 위치 클래스 대신 글자의 `data-glyph-kind`로 한다.
- 기본 종류(kind)는 `latin`, `digit`, `punctuation`, `symbol`이며, 공백은 글자가 아니라 `[part="space"]` 세그먼트로 처리한다.

## CSS 계약

코어 CSS의 기본 규칙은 아래와 같다.

- `[part="root"]`: 전체 흐름 컨테이너. 페이지에서 물려받으면 자모·획마다 따로 걸려 글자가 흩어지는 속성(`direction`·`text-emphasis`·`font-size-adjust`·SVG `fill`/`stroke` 세부와 `shape-rendering`)을 여기서 끊는다. 음절은 늘 왼쪽부터 서고, 줄은 바탕 요소의 방향대로 맞춘다. 한계가 둘 있다 — `dir="rtl"` 문단에서 양쪽 맞춤의 마지막 줄은 왼쪽에 붙고, 폰꾸 요소 안에 섞어 쓴 히브리어·아랍어는 글자 차례가 뒤집힌다(왼쪽부터 쓰는 문단에서는 전부터 그랬다). 전역 `* { max-width: 100% }`는 안의 모든 칸에서 끊는다. 색·굵기·`letter-spacing`·`text-transform`처럼 제작자의 뜻일 수 있는 것은 물려준다. 끊는 것과 물려주는 것의 목록은 `tests/test_css_isolation.py`가 지킨다. 명시도가 낮아 페이지가 `[part="root"]`에 직접 준 값은 이긴다
- `[part="line"]`은 `block`이다. 빈 줄은 `data-empty="true"`로 표시하고 한 줄 높이를 둔다.
- `[part="word"]`는 `wrap-unit`이 `line`이면 `inline-flex`, `word` 또는 `glyph`이면 `inline-block`이다.
- `[part="space"]`: 줄 처음·끝(원문의 들여쓰기·꼬리 빈칸)은 `inline-block`(폭을 지킨다). 앞뒤가 낱말인 칸은 `inline` + 생성 내용 `" "`(글자 크기 0, 폭은 `word-spacing`)인 접히는 공백 — 보통 글처럼 칸 뒤에서만 줄을 바꾸고 줄 끝에서 폭을 차지하지 않는다(2026-10-13, 옛 `inline-block` 칸은 다음 줄 첫머리에 남아 한 칸 들여 썼다). DOM은 어느 쪽이든 빈 span
- `[part="glyph"]`는 `inline-block`이다. 칸마다 `text-indent: 0`과 `line-height: 1`로 문단 설정을 끊는다.
- `[part~="glyph-body"]`: 절대 위치 광학 상자
- `[part~="jamo"]`: 절대 위치 한글 자손 노드
- `[part="content"]`: 비한글 글자 내용 노드

## 선택과 복사

`FontKku.sourceRange(host, range)`는 `Range`나 `StaticRange`가 고른 글의 시작 위치 `start`, 끝 다음 위치 `end`, NFC로 정규화한 `text`를 돌려준다. 고른 글이 없으면 `null`이다. 위치는 바탕 요소 원문(`data-source`)의 UTF-16 단위로 센다. 한글 자모 하나만 골라도 음절을 돌려준다. 공백 묶음은 통째로 담을 때, 줄바꿈은 그 앞뒤에 걸칠 때 고른다.

`sourceTable`은 그릴 때 쓴 분절기로 NFC 글자·공백 묶음·줄바꿈을 세고 `drawnUnits`는 화면의 단위와 실제 자식 순번을 읽는다. `unitTable`은 개수와 종류, 글자 칸마다 `data-source`와 해당 글이 일치하는지 대조한다. 예를 들어 `가나\r\n다라`에서 ‘나’부터 ‘다’까지 고르면 `start`는 1, `end`는 6, `text`는 `나\r\n다`다. 그릴 때 줄을 나눈 뒤에도 원문에 있던 CRLF는 보존한다.

문서에서 선택한 부분을 강조하거나 복사할 때 `selectionPlan`은 범위를 트리별로 나눈다. 각 범위의 양 끝을 품은 가장 가까운 공통 조상을 찾는다. 바탕 요소가 그 조상 안에 있거나 그 조상을 포함할 때만 경계를 잰다. 다른 그림자 트리의 글은 현재 트리에서 보이는 그림자 호스트로 먼저 판단한다. 한 문서의 모든 등록 요소를 훑지만, 관계없는 제목의 글자와 위치까지 대조하지는 않는다.

원문이 NFC와 다르면 `originalOffsets`가 양쪽을 차례로 읽는다. NFD로 풀었을 때의 UTF-16 길이가 만나고 결합 부호 등이 남지 않은 자리에서 실제 글도 대조해 원문 위치를 기록한다. 원문 한 글자가 여러 칸으로 풀린 중간처럼 대응을 확정할 수 없는 자리는 비워 둔다. 화면에 쓴 표를 다른 원문의 위치표로 돌려 쓰지 않는다.

### 서식 있는 칸에 붙여넣을 때

0.1.8은 일반 문서와 그림자 트리에서 같은 원문 경계를 써서 `text/plain`과 `text/html`을 만든다. ‘봄여름’과 ‘가나다’ 사이에 링크 ‘ 사이 ’가 있을 때 앞 제목의 ‘여’부터 뒤 제목의 ‘나’까지 고르면 두 형식에 모두 ‘여름 사이 가나’가 들어간다. 서식 있는 칸에는 사이의 링크와 강조도 남는다. 복사할 수 없는 글을 섞지 않도록 선택 제외나 숨김 상태인 바탕 요소를 걸러낸다.

한 요소 안이면 `copySegment`가 선택한 글로 두 형식을 만든다. 여러 요소에 걸치면 표시용 자모 대신 각 바탕 요소의 원문을 범위에 넣고 일반 텍스트, 공백과 줄바꿈을 함께 처리한다. 그림자 루트를 넘는 선택은 브라우저가 돌려주는 범위 안에서만 복원한다. 0.1.7에서 한 그림자 루트 안의 두 제목을 일부씩 고르면 HTML에 첫 제목 전체가 들어가고 마지막 제목이 빠질 수 있다. 이 판에서는 원문에서 복사한다.

### 편집 영역에서 주의할 경우

**0.1.8은 지울 범위를 먼저 확인한다.** `Intl.Segmenter`가 없어도 `가나다`에서 ‘나’를 자르면 원문에서 두 자모에 해당하는 `[1, 3)`을 지우고 ‘가다’를 남긴다. 0.1.7에서는 같은 선택으로 ‘가’와 ‘다’도 지워질 수 있다. [입력 칸과 미리보기](../../README.md#입력으로-제목-바꾸기)를 분리한다.

- 원문 양 끝을 하나로 정할 수 없으면 `sourceRange`가 고른 글과 원문 전체 위치를 돌려주는 경우가 남아 있다. `start`·`end`만 보고 직접 지우면 안 된다. 실제 단위와 표시가 맞지 않을 때는 선택을 돌려주지 않을 수도 있다.
- `cutFromPlan`은 모든 선택의 대응과 편집 가능 여부, 바탕 요소의 최신 원문을 함께 확인한다. 서로 다른 트리나 여러 범위, 선택 제외 요소가 섞인 경우, 분절기가 없을 때 옛한글·결합 부호·이어진 이모지·한 쌍의 국기를 가르는 경우에는 일부만 지우지도 않는다. 클립보드에 쓸 수 없어도 삭제하지 않는다. 복사는 됐는데 지워지지 않았다면 원문 입력 칸에서 고친다.
- [전용 태그의 `text` 속성](./browser-runtime-design.md#요소-생애-주기)과 실제 원문이 같을 때 일부를 잘라내면 남은 글을 속성에도 반영한다. 일회성 `text` 옵션 때문에 두 값이 달라졌다면 삭제를 멈춘다. 다시 그린다는 알림을 받은 페이지가 그사이 넣은 값도 덮지 않는다.

`Intl.Segmenter`가 없으면 표시할 때 코드 포인트로 나눈다. 이때 `ᄒᆞᆫ`의 첫 칸 ‘ᄒ’만 고르면 그 자모만 복사하고 원문은 남긴다. 세 칸을 모두 고르면 한꺼번에 자를 수 있다. `splitsCluster`는 자를 두 곳에서만 이웃 자모를 확인한다. 완성 음절 뒤에 옛받침이 오는 ‘가ᇫ’처럼 NFC가 합치지 않는 경우도 살핀다. 첫가끝 자모의 범위, 다음 글자에 붙는 기호(Prepend), 인도계 문자에서 연결 부호로 잇는 자음의 범위는 [공통 표](../../spec/tables.json)의 `unicode`에서 생성한다. 이 확인은 전체 분절기를 대신하지 않는다. 엔진의 유니코드 표로 알 수 없는 문자 옆처럼 모호한 경계에서도 삭제를 멈춘다.

편집 칸의 첫 제목이나 마지막 제목을 통째로 고르면 브라우저가 삭제에 성공했다고 알려도 자모나 제목이 남을 수 있다. `deleteMiddle`은 제목 전체를 하나의 항목으로 지우기 위해 그 바탕 요소에만 잠깐 `contenteditable="false"`를 쓴다. 속성 변화를 듣는 페이지에서는 이 변경을 볼 수 있다. 지운 뒤 원래 속성을 복구하되 페이지에서 새로 쓴 값은 유지한다. 바탕 요소 자체가 편집 칸이면 그 요소는 남기고 빈 원문으로 다시 그린다.

브라우저의 **실행 취소**는 원문 편집 전체를 기록하지 못한다. 바탕 요소 사이를 브라우저가 지우면 그 동작은 기록할 수 있지만 양 끝에 남은 원문으로 다시 그리는 일은 기록 밖에 있다. 예를 들어 ‘가나다 사이 라마바’에서 첫 제목 ‘가나다’의 ‘나’부터 둘째 제목 ‘라마바’의 ‘마’까지 자르면 ‘가바’다. 실행 취소로 ‘가 사이 바’까지만 돌아올 수 있다. 한 제목의 일부만 잘랐을 때는 브라우저에 새 기록이 아예 없을 수 있다. 이 한계는 0.1.7과 0.1.8에 공통이다. 원문은 별도 입력 칸에서 고치고 그 칸의 `input` 이벤트에 맞춰 미리보기를 바꾼다.

같은 원문을 새 트리로 다시 그릴 때 문서에 범위가 하나이고 `setBaseAndExtent`를 쓸 수 있으면 관리 root 안의 선택 양 끝을 옮긴다. 짓는 방식이 바뀌어 선택한 조각이 사라진 경우 그 음절의 경계를 찾는다. 분절기가 바뀌면 표시 문자열의 같은 위치를 담은 새 글자를 찾는다. 원문 자체가 바뀐 경우까지 같은 위치를 보장하지 않는다.

## 성능 전략

| 보관하는 값 | 구별 기준 | 한도와 교체 시점 |
|---|---|---|
| `GLYPH_CACHE` 글자 분해 결과 | 받은 문자열과 모음·받침 나누기 | 최근 4,096개. 한 항목이 UTF-16 2,048칸을 넘으면 분해 결과를 남기지 않는다. |
| `MODEL_CACHE` 문장 모델 | NFC·개행 정규화 뒤의 문자열과 모음·받침 나누기 | 최근 64개 이내, 길이 합계 16,384 이내. 한 항목이 2,048을 넘으면 그리되 문장 모델은 남기지 않는다. 길이는 정규화 뒤의 UTF-16 단위다. |
| `SELECT_UNITS` 선택용 원문 단위표 | 바탕 요소의 원문과 그릴 때 쓴 분절기 | `WeakMap`에 둔다. 원문이나 분절기가 달라진 채 다시 그리면 비우고 다음 선택 때 만든다. |

글자·문장 캐시는 런타임 하나에서 나누기 조합을 통틀어 한도를 적용한다. 둘 다 DOM을 보관하지 않는다. 내부 그리기 경로는 모델을 읽기만 하며 공개 `createTextModel`과 `decomposeGlyph`는 사본을 돌려준다. `Intl.Segmenter` 생성자가 바뀌면 다음 모델을 만들기 전에 문장 캐시를 비운다. 이미 그린 바탕 요소는 다시 그리기 전까지 그때 쓴 분절기로 읽는다.

표시 쪽 단위 목록은 범위를 대조할 때마다 DOM에서 다시 읽는다. 이때 자식 순번도 모아 두고, 긴 선택은 이진 탐색으로 양 끝을 좁혀 경계의 글자만 자모까지 살핀다. 목록 수집과 선택 강조에는 여전히 글자 수에 따른 비용이 든다. 원문 편집 때 일부 노드를 남기는 [글자 재사용 실험](./browser-runtime-design.md#글자-재사용-실험)은 별도 설정이다.

## Change Log
- 2026-12-27 결합 부호의 분절과 머리 그림 진단, 낱글자 API의 차이, 선택·잘라내기의 한계와 캐시별 보관 범위를 더했다.
- 2026-12-26 모델과 표시 순번의 차이, 공백 분류, 낱말·글자 기준의 실제 줄바꿈과 예외, 선택 원문과 캐시의 범위를 명시했다.
- 2026-10-31: 머리말을 공통 형식으로, 구현 지침의 원문 보존을 `sr-source` 노드 계약(ADR-003)에 맞춤(PLAN-DOCS-001)
