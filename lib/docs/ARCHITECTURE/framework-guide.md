# 프레임워크 안내

> 상태: 현행 · 관련 결정: [ADR-002](../ADR/ADR-002-option-priority-contract.md)·[ADR-003](../ADR/ADR-003-accessibility-contract.md)·[ADR-008](../ADR/ADR-008-font-contract-v2.md)·[ADR-019](../ADR/ADR-019-load-on-demand.md)·[ADR-028](../ADR/ADR-028-sebeol-cases-and-jikgyeol.md)·[ADR-030](../ADR/ADR-030-one-engine-glyph-shapes.md)
>
> 요약: 처음 쓰는 사람을 위한 입문 안내 — 설치, 바탕 요소 두 방식, 옵션과 기본값, JS API 사용법, 생성 DOM, 새 글꼴 만들기. 공개 API 전체 목록은 [브라우저 런타임 설계](./browser-runtime-design.md) '명령형 API'와 `font-kku.d.ts`가 정본이다.

`font-kku`(폰꾸)는 한글 완성형 음절을 초성·중성·종성으로 나누어 다시 조립하고, CSS·이미지·씨앗값(`seed`)/상태 기반 변형으로 한글 스타일을 코드처럼 만들고 제어할 수 있게 한 런타임이다. 브라우저에서는 DOM + CSS + 그림 자소로, 필요하면 2줄 평문 모드(`text`)로도 같은 분해 구조를 출력할 수 있다. 핵심 구조는 단순하다. `font-kku.js`가 텍스트를 분해하고, 브라우저 모드에서는 DOM을 만들며, `font-kku.css`가 그 DOM을 배치하고, 글꼴 CSS가 실제 모양을 정한다.

이 문서는 세 가지를 한 번에 설명한다.

1. 프레임워크가 무엇을 하는지
2. 브라우저 모드와 평문 모드(`text`)를 실제 페이지에서 어떻게 쓰는지
3. 글꼴을 만들거나 디버깅할 때 어떤 계약을 봐야 하는지

더 세부적인 설계 문서는 아래를 함께 본다.

- [브라우저 런타임 설계](./browser-runtime-design.md)
- [텍스트 분절 모델](./text-segmentation-model.md)
- [스타일 글꼴 체계](./style-profile-system.md)
- [일반 글꼴 그룹 목록](./general-font-group-catalog.md)
- [평문 모드 설계](./text-mode-design.md)
- [글꼴 모양·재료·디자인](./shape-material-design.md) — 세벌식·직결식·네모꼴과 원소·기기 글꼴·그림 재료를 어떻게 고르는지

## 1. 어떤 프레임워크인가

`font-kku`는 한글 음절을 자모로 나누고 다시 조립해 그린다. 원소 획이나 그림 세트를 쓰면 브라우저에 한글 글꼴 파일을 설치하지 않아도 된다. 기기 글꼴을 재료로 쓰는 경우에는 그 글꼴이 필요하다. 다음 상황에 특히 잘 맞는다.

- 한글을 독특하고 개성 있게 표현하고 싶은 경우
- 생성형·인터랙티브 한글 표현이 필요한 경우
- 손글씨나 직접 만든 스타일을 한글 전반으로 빠르게 확장하고 싶은 경우
- 방문자가 직접 문구와 효과를 바꾸는 짧은 제목이나 간판
- 한글 글꼴이 없거나 웹 글꼴을 쓰기 어려운 환경
- 터미널 같은 일반 텍스트 환경까지 같은 조합 구조를 확장하고 싶은 경우

이 안내는 브라우저의 DOM과 두 줄 평문을 다룬다. 글자마다 자모와 획 노드가 생기므로 긴 본문에 도입할 때는 실제 분량으로 성능과 읽힘을 확인한다. 정적 HTML을 미리 만들려면 [보조 렌더러](./renderer-contracts.md)를, 문서에 설치할 글꼴 파일이 필요하면 [글꼴 파일 받기](https://font.tty.link/font-file.html)를 본다.

## 2. 런타임을 구성하는 파일

런타임을 이루는 파일은 세 종류다.

| 파일 | 역할 | 필수 여부 |
| --- | --- | --- |
| [`font-kku.js`](../../font-kku.js) | 한글 분해, 텍스트 모델 생성, DOM 그리기, `renderText()` 평문 모드, 전용 태그/전역 API 제공 | 필수 |
| [`font-kku.css`](../../font-kku.css) | 생성된 DOM을 실제 글자처럼 보이게 배치하는 공통 런타임 기본 CSS | 필수 |
| [`profiles/*.css`](../../profiles/sebul.css) | 글꼴별 위치/크기/간격 값 제공 | 최소 1개 필요 |

이 세 파일은 역할이 다르다.

- 일반 바탕 요소는 `font-kku.js`가 없으면 자식 글만 보인다. [정적 HTML 조각](renderer-contracts.md#정적-출력을-싣는-페이지)은 보조 렌더러가 이미 자모 노드를 만들었으므로 CSS만으로도 그려진다.
- `font-kku.css` 없이 글꼴 CSS만 있으면 DOM은 만들어져도 자소가 정상 배치되지 않는다.
- 글꼴 CSS 없이 `font-kku.css`만 있으면 구조는 생기지만 원하는 스타일 값이 없다.

브라우저에서 자모를 직접 조립할 때도 페이지가 세 파일을 모두 직접 실을 필요는 없다. 한 줄 설치(`<script src=".../font-kku.js" data-fonts="…">`)로 실으면 런타임이 스크립트 주소를 기준으로 `font-kku.css`와 적은 글꼴 CSS를 붙이고, 적지 않은 글꼴도 그 글꼴을 쓰는 바탕 요소가 화면 가까이 오면 `profiles/<글꼴>.css`를 스스로 받는다(필요할 때 받기, [ADR-019](../ADR/ADR-019-load-on-demand.md)). 번들러·ESM에서는 `FontKkuConfig.fontBase`로 그 주소를 알려 준다. 끄려면 `data-autoload="false"` 또는 `FontKkuConfig.autoload = false`를 쓰고, 아래 3.1의 `<link>`처럼 직접 싣는다.

단, `renderText()`로 2줄 평문만 출력할 때는 `font-kku.js`만 있으면 된다. 이 경로는 글꼴 CSS나 브라우저 DOM을 사용하지 않는다.

## 3. 가장 단순한 시작 방법

아래 상대 경로는 HTML 파일과 같은 폴더에 `font-kku.js`, `font-kku.css`와 `profiles/`가 있는 경우다. 설치부터 시작하려면 [README](../../README.md)를, HTML 한 장을 복사해 실행하려면 [본보기](https://font.tty.link/lib/skill/examples.md)를 본다. 공개 사이트의 예시는 그 사이트가 설치한 패키지 판을 쓴다. 이 문서의 `text` 속성과 긴 낱말을 나누는 기본 동작은 0.1.8부터 쓴다.

### 3.1 브라우저 모드

빈 문서에서 시작하려면 아래를 UTF-8로 저장한다. 기존 문서에 붙일 때는 문자 인코딩과 화면 폭 설정을 문서의 `head`에 한 번만 둔다.

```html
<!doctype html>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>광화문</title>
<script src="./font-kku.js" data-fonts="sebul"></script>

<font-kku size="32">광화문</font-kku>
<span class="font-kku" data-font="gothic" data-size="24">안녕하세요</span>
```

`data-fonts`에는 첫 화면에 보이는 글꼴만 적는다(미리 받기). 위의 `gothic`처럼 적지 않은 글꼴은 필요할 때 받는다. 글꼴을 비운 바탕 요소도 기본 글꼴 `sebul`의 CSS를 쓰므로 `sebul`을 적어 두면 첫 화면이 빨리 그려진다.

필요할 때 받기를 끄거나 파일을 직접 고르고 싶으면 셋을 직접 싣는다. 순서는 보통 `font-kku.css` → 쓸 글꼴 CSS → `font-kku.js`다.

```html
<link rel="stylesheet" href="./font-kku.css" />
<link rel="stylesheet" href="./profiles/sebul.css" />
<link rel="stylesheet" href="./profiles/gothic.css" />
<script src="./font-kku.js"></script>
```

위처럼 자동 로드 설정이 없으면 `font` 이름을 바꿀 때 새 글꼴 CSS도 직접 싣는다. 일반 `<script>`에 `data-fonts`·`data-addons`·`data-jamo-sets` 중 하나를 쓰거나 `FontKkuConfig.fontBase`를 지정하면 필요한 파일을 받을 위치를 알 수 있다.

`font-kku.js`는 로드되면 DOMContentLoaded 시점에 자동으로 `bootstrap(document)`를 호출한다. 즉 대부분의 경우 아래를 직접 쓸 필요가 없다.

```js
window.FontKku.define();
window.FontKku.bootstrap(document);
```

이 두 API는 테스트 환경, 수동 초기화, 동적으로 만든 문서에서만 직접 호출하면 된다.

### 3.2 평문 모드

같은 런타임은 2줄 평문 모드(`text`)도 제공한다. 이 모드는 글꼴 CSS 없이도 구조를 빠르게 확인할 수 있다.

```js
const FontKku = require("./font-kku.js");

FontKku.renderText("안녕하세요 반갑습니다").forEach(function (line) {
  console.log(line);
});
```

정리하면 다음과 같다.

- 브라우저 모드: 실제 DOM/CSS 그리기
- 평문 모드: 구조 확인용 2줄 문자열 출력
- 두 모드 모두 같은 `createTextModel()` 분해 결과를 공유한다.

## 4. 기본 사용 방식

바탕 요소를 만드는 방식은 두 가지다.

### 4.1 전용 태그 방식

`<font-kku>`를 직접 쓰는 방식이다.

```html
<font-kku font="sebul" size="32">서울</font-kku>
<font-kku font="gothic" size="48" wrap-unit="line">광화문 광장</font-kku>
```

이 방식에서는 원문과 옵션을 일반 속성으로 줄 수 있다.

- `text` (전용 태그의 원문)
- `font`
- `profile` (호환 별칭)
- `size`
- `spacing`
- `wrap-unit`
- `animate`
- `seed`
- `jamo-seeds`
- `jamo-set`
- `stroke-depth`

`<font-kku>`는 이 속성들의 변경을 자동 감지해서 다시 그린다. 값이 그대로인 쓰기는 무시하고, 업그레이드(연결) 때는 한 번만 그린다.

### 4.2 클래스 방식

제목이나 문단처럼 자식 요소를 담을 수 있는 HTML 태그에 `class="font-kku"`를 붙이는 방식이다. 입력 칸은 그대로 두고 옆에 결과를 그릴 요소를 둔다. 0.1.8은 `input`·`textarea`·`select`나 SVG 요소를 자동으로 업그레이드할 때 건너뛴다. 이 요소에 직접 `render()`나 `refresh()`를 호출하면 `TypeError`가 난다.

```html
<span class="font-kku" data-font="sebul" data-size="28">안녕하세요</span>
<div class="font-kku" data-font="gothic" data-wrap-unit="word">도시의 밤과 서점</div>
```

이 방식에서는 옵션을 `data-*` 속성으로 준다.

- `data-font`
- `data-profile` (호환 별칭)
- `data-size`
- `data-spacing`
- `data-wrap-unit`
- `data-animate`
- `data-seed`
- `data-jamo-seeds`
- `data-jamo-set`
- `data-stroke-depth`

런타임은 클래스 방식 바탕 요소의 텍스트와 위 속성들을 `MutationObserver`로 감시하고, 값이 바뀌면 다시 그린다. 바탕 요소 자신의 속성만 본다 — 생성된 자모 노드에 페이지가 `data-*`를 써도 다시 그리지 않는다. 이 `data-*`는 작성자가 쓴 지속 입력이라 런타임이 덮어쓰지 않는다. 바탕 요소의 `style`을 통째로 바꿔도(`cssText`, 문자열 `style` 묶기) 크기·간격·씨앗은 남는다. 확정된 상태는 별도 `data-fy-font`/`data-fy-profile`/`data-fy-size`/`data-fy-spacing`/`data-fy-wrap-unit`/`data-fy-animate`/`data-fy-seed`에 기록한다.

## 5. 옵션과 기본값

현재 런타임이 읽는 옵션은 아래다.

| 의미 | 전용 태그 | 클래스 방식 | 기본값 |
| --- | --- | --- | --- |
| 원문 | `text` | 요소 안의 글 | 요소 안의 글 |
| 글꼴 | `font` | `data-font` | 없음 — 글꼴 `sebul`을 세벌식 모양으로 |
| 크기 | `size` | `data-size` | `24px` |
| 간격 | `spacing` | `data-spacing` | 없음 |
| 줄바꿈 단위 | `wrap-unit` | `data-wrap-unit` | `word` |
| 움직임 | `animate` | `data-animate` | 없음 |
| 씨앗값 | `seed` | `data-seed` | 없음 |
| 자모별 씨앗값 (켜야 동작) | `jamo-seeds` | `data-jamo-seeds` | 꺼짐 |
| 그림 세트 | `jamo-set` | `data-jamo-set` | 없음 |
| 획 깊이 | `stroke-depth` | `data-stroke-depth` | 없음(`stroke`면 벡터 자소를 획 노드로) |

공통 옵션의 정본은 개발 저장소의 `spec/host-options.json`이다. 이 표에서 런타임의 `HOST_OPTIONS`를 만들고 속성으로 받는 이름과 별칭을 `OPTION_KEYS`에 모은다. 전용 태그의 원문 속성은 `TEXT_ATTRIBUTE`로 따로 읽는다. 설치판에서는 [브라우저 런타임 설계](./browser-runtime-design.md)와 [타입 선언](../../font-kku.d.ts)의 `RenderOptions`를 본다.

### `text`와 요소 안의 글

원문은 그리기 호출의 `options.text`, 전용 태그의 `text` 속성, 요소 안의 글 순으로 읽는다. `undefined`·`null`은 다음 순서로 넘어가고 빈 문자열은 글을 지운다. 클래스 방식의 `data-text`는 원문으로 읽지 않는다([ADR-002](../ADR/ADR-002-option-priority-contract.md)).

프레임워크가 자식 텍스트 노드를 쥐고 갱신한다면 빈 전용 태그의 `text` 속성에 묶는다. 그리면서 바뀌는 자식 노드와 프레임워크가 관리하는 노드가 겹치지 않는다. 이 예시는 `text` 속성을 지원하는 0.1.8에서 실행한다.

```html
<!doctype html>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>입력한 제목 표시</title>
<script src="./font-kku.js" data-fonts="sebul"></script>
<label>제목 <input id="entry" value="봄날"></label>
<font-kku id="sample" size="40" text="봄날"></font-kku>
<script>
  const entry = document.querySelector("#entry");
  const sample = document.querySelector("#sample");
  entry.addEventListener("input", () => sample.setAttribute("text", entry.value));
</script>
```

글을 고정할 때는 `<font-kku>봄날</font-kku>`처럼 안에 쓴다. 0.1.8에서 보이는 `<br>`은 줄바꿈이 된다. 여는 태그 바로 뒤와 닫는 태그 바로 앞의 줄바꿈 하나는 옆의 들여쓰기와 함께 뺀다. 그린 뒤 원문은 `host.dataset.source`에서 읽는다. `host.textContent`에는 생성된 자모도 들어 있다.

### `font`

글꼴을 **비우는 것과 `sebul`을 밝히는 것은 출력이 다르다**([ADR-028](../ADR/ADR-028-sebeol-cases-and-jikgyeol.md), [ADR-030](../ADR/ADR-030-one-engine-glyph-shapes.md)).

| 쓰는 법 | 글꼴 | 글꼴 모양 | 바탕 요소 |
| --- | --- | --- | --- |
| `font` 생략·빈 문자열·`font="auto"` | `sebul`([`profiles/sebul.css`](../../profiles/sebul.css)) | 세벌식 `sebul-cases-v1` — 받침 없는 글자는 아래를 비우고, 받침 있는 글자는 칸을 다 쓴다 | `data-fy-font="sebul"`, `data-fy-layout="sebul-cases-v1"` |
| `font="sebul"` | `sebul` | 글꼴 CSS가 정한 네모꼴(문맥) 배치 | `data-fy-font="sebul"`, `data-fy-layout` 없음 |
| `font="jikgyeol"` | `jikgyeol` | 직결식 `sebul-fixed-v1` — 같은 역할의 같은 자모는 어디서나 같은 자리·크기 | `data-fy-layout="sebul-fixed-v1"` |

- 기본 출력(세벌식)을 원하면 `font`를 쓰지 않는다. 글꼴을 밝히면서 세벌식 모양을 원하면 페이지 CSS에 `--fy-layout: sebul-cases-v1`을 준다. 네모꼴을 밝히려면 `--fy-layout: square-context-v1`이다. 고른 결과와 진단은 `FontKku.fontInfo(host).layout`·`layoutStatus`로 본다.
- `<script data-fonts="sebul">`은 CSS를 미리 받는다. 모양은 바탕 요소에서 고른다. 미리보기와 복사한 코드가 다르게 보이면 양쪽의 `font` 지정 여부와 `fontInfo(host).layout`을 함께 대조한다. `data-fy-font`는 위 표의 첫 두 경우 모두 `sebul`이다.
- sebul·gothic·malang은 기본으로 원소 재료(획을 CSS 상자로 그림 — 기기 한글 글꼴과 무관)를 쓴다. 기기 글꼴 글자로 그리려면 페이지 `--fy-face: device`를 준다. 재료와 모양을 고르는 법은 [글꼴 모양·재료·디자인](./shape-material-design.md)을 본다.
- `default`·`classic`은 `sebul`의, `gothic2`는 `gothic`의 하위 호환 별칭이다. 별칭도 글꼴을 밝힌 것이라 네모꼴 배치다.
- 기본 제공 글꼴 목록과 기본 깊이의 정본은 [`spec/fonts.json`](../../spec/fonts.json)이다. 갈래는 아래 '10. 기본 제공 글꼴을 어떻게 이해하면 되나'를 본다.

별칭은 런타임(JS)이 정규화한다. `font="default"`나 클래스 방식의 `data-font="default"`로 써도 바탕 요소의 정본 `data-fy-font`/`data-fy-profile`에는 `sebul`이 기록되므로, 글꼴 CSS는 `[data-fy-font="sebul"]` 하나로만 적용 범위를 걸면 된다.

표현 방식(`sebeol|general`)은 JS 옵션이 아니라 글꼴 CSS의 `--fy-expression-mode`에서 결정된다. 이것은 자모 노드를 어떤 갈래로 짓는지 정하는 값이고, 위의 글꼴 모양(세벌식·직결식·네모꼴)과는 다른 축이다. 런타임은 그 결과를 바탕 요소의 `data-fy-expression="sebeol|general"`로 정규화한다. `profile` / `data-profile` / `profile` 옵션도 호환 별칭으로 계속 읽는다.

### `size`

- 숫자나 숫자 문자열이면 `px`로 해석된다.
- 예: `24` -> `24px`
- 길이 문자열이면 그대로 사용된다.
- 예: `1.8rem`, `48px`

정규화된 값은 바탕 요소의 `--fy-size`와 `data-fy-size`에 반영된다.

### `spacing`

`spacing`은 현재 두 군데에 같이 들어간다.

- `--fy-space-width`
- `--fy-word-gap`

즉 공백 폭과 단어 간격을 함께 넓히고 싶을 때 쓰는 간단 옵션이다. 더 세밀한 제어가 필요하면 CSS에서 직접 `--fy-space-width`, `--fy-word-gap`, `--fy-glyph-gap`을 따로 잡는다.

### `wrap-unit`

0.1.8의 [기본 CSS](../../font-kku.css)에서 `word`와 `glyph`는 모두 낱말 단위로 줄을 옮기고 한 줄보다 긴 낱말은 글자 사이에서 나눌 수 있다. `white-space: nowrap`을 물려받으면 나뉘지 않는다.

- **`word`**가 기본이다. 낱말의 원래 폭을 기준으로 칸을 잡는다. 좁은 배지가 눌리지 않도록 바탕 요소의 폭 상한은 `max(100% + 0.05px, 4em)`이다. 따라서 4em보다 좁은 칸에서는 글이 칸 밖으로 나갈 수 있다.
- **`glyph`**는 낱말 폭을 내용에 맞춰 고정하지 않는다. 좁은 칸에 긴 제목을 넣을 때 써 본다. 숫자가 갈라지거나 문장 부호가 줄 맨 앞에 올 수 있다.
- **`line`**은 원문에 있는 줄을 유지한다. 한 줄 안에서는 자동으로 나누지 않는다.

### `animate`

내장 움직임은 `rise`, `fade`, `stagger`, `bounce`, `wiggle`, `drift`다.

```html
<font-kku font="sebul" animate="rise">안녕하세요</font-kku>
<font-kku font="sebul" animate="bounce">안녕하세요</font-kku>
```

이 값의 확정 출력 `data-fy-animate="<name>"`을 [`font-kku.css`](../../font-kku.css)의 움직임 선택자가 읽어 글자 단위 움직임을 적용한다. 모두 `prefers-reduced-motion: reduce`에서 자동으로 꺼진다. 계약과 움직임을 직접 추가하는 법은 [움직임과 변주](./animation-and-variation.md)를 본다.

### `seed`

바탕 요소마다 그리는 시점에 `--fy-seed`를 주입해 글꼴 CSS가 난수 기반 변형을 쓸 수 있게 한다.

- `seed="auto"` 또는 `seed="random"` — 그릴 때마다 새 `Math.random()` 값
- `seed="0.42"` 또는 `seed="poster-v1"` — 고정값 (재현 가능)
- 생략 — `--fy-seed` 없음

```html
<font-kku font="crayon" seed="auto" jamo-seeds>흔들리는 글자</font-kku>
```

씨앗값에 반응하는 기본 제공 글꼴(씨앗 반응 글꼴, [ADR-016](../ADR/ADR-016-seed-aware-fonts.md))은 `crayon`·`chalk`·`malang`처럼 글꼴 CSS가 `--fy-seed`·`--fy-jamo-seed`를 읽는 글꼴이다. 다른 글꼴에는 변주 클래스(`kku-vary-*`)로 더한다. 문자열 씨앗값은 런타임이 결정적인 0~1 값으로 해시해 CSS `calc()`에서 바로 쓸 수 있게 한다.

### `jamo-seeds`

켜면(`<font-kku seed="poster-v1" jamo-seeds>`) 그릴 때마다 `FontKku.applyJamoSeeds(host)`를 자동 적용해 자모 노드별 `--fy-jamo-seed`가 다시 그린 뒤에도 유지된다. 바탕 요소의 씨앗값이 키에 들어가므로 씨앗값이 다른 바탕 요소는 다른 자모 씨앗값을 받는다. 브라우저 전용 기능이라 다른 언어 구현의 `render_html`은 이 값을 내보내지 않는다. 자세한 계약은 [움직임과 변주](./animation-and-variation.md)를 본다.

### 조건/상태 기반 변주

별도 규칙 DSL은 없다. 현재 공개 계약은 바탕 요소의 상태와 런타임이 노출하는 데이터 속성/CSS 변수다.

```html
<font-kku font="sebul" size="48" seed="poster-v1" data-state="idle">한글</font-kku>
```

```css
:where(font-kku, .font-kku)[data-state="active"] [part="glyph"] {
  animation-delay: calc(var(--fy-glyph-index, 0) * 60ms);
}

:where(font-kku, .font-kku)[data-state="active"] [part~="jamo"] {
  --fy-rotate: calc((var(--fy-seed, 0.5) - 0.5) * 8deg);
}
```

```js
host.dataset.state = "active";
FontKku.refresh(host, { seed: "poster-v1" });
FontKku.applyJamoSeeds(host);
```

즉 "조건"은 CSS 선택자와 바탕 요소 상태로, "재현 가능한 난수"는 고정 씨앗값(`seed`)과 도우미 함수로 표현한다. 자세한 계약은 [움직임과 변주](./animation-and-variation.md)를 본다.

## 6. JS API 사용법

스크립트를 로드하면 `window.FontKku`가 생긴다.

```js
window.FontKku.define();
window.FontKku.bootstrap(document);
window.FontKku.render(target, options);
window.FontKku.refresh(target, options);
window.FontKku.refreshAll(root);
window.FontKku.loadFont(href, { root });
window.FontKku.fontInfo(host);
window.FontKku.upgrade(target);
window.FontKku.upgradeAll(root);
window.FontKku.decomposeGlyph("왕");
window.FontKku.createTextModel("안녕하세요");
window.FontKku.renderText("안녕하세요");
window.FontKku.isHangulSyllable("가");
window.FontKku.hashSeed("poster-v1");
window.FontKku.applyJamoSeeds(host);
window.FontKku.sourceRange(host, range);
window.FontKku.placementTable;
window.FontKku.version;
```

자주 쓰는 것만 적었다. 그 밖의 공개 API — 그림 세트 등록 `registerJamo`, 디자인 등록 `registerDesign`·`validateDesign`, 기기 한글 글꼴 확인 `hasHangulFont`, 고정 글꼴 모양 점검 `layoutStability`, 짓는 방식 `resolveComposition` 등 — 는 [브라우저 런타임 설계](./browser-runtime-design.md) '명령형 API'에 모아 두었다. 정본은 `font-kku.d.ts`다.

### 배치표로 자리 확인하기

`FontKku.placementTable`은 `FontKku.placementTables.atomic`과 같은 객체다. 세 표는 동결된 조회용 사본이다. [아홉 짜임](font-authoring-and-calibration-guide.md#최소-스모크-세트)별로 머리·초성·중성·종성이 놓이는 자리를 확인할 수 있다.

| 조회할 표 | 모음 / 받침 | 예를 들어 ‘괆’(`split-right:double`)이 쓰는 자리 |
| --- | --- | --- |
| `atomic` | `split / split` | `ttl` · `mtl` `ttr` · `bbl` `bbrd` |
| `composite` | `whole / whole` | `ttl` · `mtw` · `bbw` |
| `syllable` | `syllable / whole` | `hts` · `ttr` · `bbw` |

두 축을 섞었을 때는 머리·초성·중성은 모음 쪽 표, 종성은 받침 쪽 표에서 읽는다. 예를 들어 아래의 ‘괆’은 머리 ‘고’와 ㅏ, ㄹ과 ㅁ으로 나뉜다.

```js
const glyph = FontKku.decomposeGlyph("괆", 0, { vowel: "syllable", coda: "split" });
const key = glyph.topology.placementKey;
const { head, choseong, jungseong } = FontKku.placementTables.syllable[key];
const { jongseong } = FontKku.placementTables.atomic[key];
console.log([...head, ...choseong, ...jungseong, ...jongseong]);
// ["hts", "ttr", "bbl", "bbrd"]
```

배치표는 표시 순서와 자리를 읽는 데 쓴다. 페이지에 실제로 적용된 나누기는 그린 뒤 바탕 요소의 `data-fy-vowel-depth`·`data-fy-coda-depth`에서, 각 자리는 자모의 `data-fy-pos`에서 확인한다. 글꼴별 좌표와 크기는 CSS에서 정한다.

### `render(target, options)`

대상 노드를 즉시 `font-kku` 바탕 요소로 그린다.

```js
const hero = document.querySelector("#hero");

window.FontKku.render(hero, {
  text: "광화문",
  font: "gothic",
  size: 64,
  wrapUnit: "line",
  animate: "rise"
});
```

특징은 다음과 같다.

- `target`이 `<font-kku>`면 전용 태그 방식으로 처리한다.
- 일반 요소면 클래스 방식처럼 처리한다.
- 내부 자식 노드는 관리용 루트 DOM으로 교체된다.
- 원문은 시각적으로 숨긴 `part="sr-source"` 노드(스크린리더·복사용)와 `data-source`로 유지되고(바탕 요소에 `aria-label`은 쓰지 않는다), 관리 루트에는 `aria-hidden="true"`가 붙는다.

### `refresh(target, options)`

이미 그린 바탕 요소를 다시 그린다.

```js
window.FontKku.refresh(host, { text: "작은 광장" });
```

`refresh()`는 호출할 때마다 속성을 다시 읽는다. JS로 준 글꼴·크기 등은 해당 호출에서만 우선한다. 이 값에 `undefined`·`null`·빈 문자열을 주면 속성 값을 쓴다. 속성의 글꼴을 잠시 제쳐 두고 기본 세벌식으로 그리려면 `{ font: "auto" }`를 쓴다. 원문은 빈 문자열로 지울 수 있다. 전용 태그에 `text`가 있으면 다음 그리기에서 그 원문으로 돌아간다.

글꼴을 계속 유지하려면 전용 태그에는 `host.setAttribute("font", "gothic")`, 클래스 방식에는 `host.dataset.font = "gothic"`을 쓴다. 원문·속성 변경이나 늦게 도착한 글꼴 CSS로 다시 그릴 때도 속성을 읽는다. `seed="auto"`는 그릴 때마다 새 값으로 해석하되 글꼴 CSS를 다시 해석할 때 속성이 그대로면 씨앗값을 유지한다.

분리된(detached) 요소에 `render()`하면 글꼴 스타일을 읽을 수 없어 기본 구조로 그린 뒤, 문서에 연결될 때 같은 호출의 옵션으로 해석을 마친다(구조가 다르면 한 번 더 그린다).

### 크기 조절과 스타일 재해석

전용 태그는 `host.setAttribute("size", "48")`, 클래스 방식은 `host.dataset.size = "48"`로
지속 크기를 바꾼다. 자동 갱신되므로 뒤이어 `refresh()`를 부를 필요가 없다. 원문·글꼴·깊이·
자모 세트·해석된 씨앗값 등이 같으면 기존 자모 DOM을 유지한다. `seed="auto"`처럼 씨앗값이
달라지거나 명시적 `render`/`refresh`를 부르면 전체 다시 그리기 경로를 쓴다. 이 설명은 기본 설정 기준이다. 0.1.8의 [글자 재사용 실험](browser-runtime-design.md#글자-재사용-실험)을 켜면 명시적으로 그릴 때도 같은 자리의 같은 글자 노드가 남을 수 있다.

`FontKku.refreshAll(root)`은 CSS 메타데이터를 재해석한다. 구조가 바뀌면 전체를 다시 그리고,
벡터 행만 바뀌면 그 SVG만 교체하며 같은 칸은 유지한다. `<style>` 내용이나
`adoptedStyleSheets` 변경처럼 stylesheet load 이벤트가 없는 변경 후에 호출한다.

자동 로딩 실패를 다시 시도할 때는 `FontKku.retryFont(host)`를 쓴다. 대상 요소 또는 `null`을
돌려주는 요청 API이며 성공을 기다리는 Promise는 아니다. 런타임이 받는 파일의 실패는 `font-kku:loaderror`의
`detail: { kind, name, url, error }`로 관찰한다. 글꼴 CSS 안에서 참조한 자소판 이미지의 실패는 이 이벤트가 없을 수 있다. `fontInfo(host).loaded`가 참이어도 필요한 SVG·PNG가 실제로 표시되는지 확인한다. 직접 CSS URL을 지정하고 완료를 기다릴 때는
`await FontKku.loadFont(url, { root })`를 쓴다. 자세한 범위는 [브라우저 런타임 설계](browser-runtime-design.md)를 따른다.

### `font-kku:render` 이벤트

매번 그리기를 마치면 바탕 요소에서 `font-kku:render`가 발생한다(`bubbles`, `composed`). `event.detail`은 `{ reason, font, source, resolved }`이고 `reason`은 `render` · `refresh` · `upgrade` · `connect` · `attribute` · `mutation` · `restyle` 중 하나다. 새로 만든 노드에 적용할 후처리는 이 이벤트에서 한다. 크기·간격 등 비구조 속성 갱신은 기존 DOM을 유지한 채 이벤트를 보낼 수 있다. 따라서 이벤트를 노드 교체 신호로 가정하지 않고, 후처리는 같은 노드에 반복해도 중복되지 않게 작성한다.

```js
document.addEventListener("font-kku:render", (event) => {
  console.log(event.target, event.detail.reason);
});
```

### `upgrade(target)`

단일 노드를 안전하게 업그레이드한다.

```js
const el = document.querySelector(".font-kku");
window.FontKku.upgrade(el);
```

이 런타임이 이미 관리하는 노드는 중복해서 그리지 않는다. 판단은 런타임 상태로 하므로 `cloneNode(true)`한 바탕 요소나 다른 언어 구현이 만든 정적 HTML처럼 표식(`data-fy-upgraded`)만 있는 바탕 요소는 업그레이드된다.

### `upgradeAll(root)`

컨테이너 아래의 `font-kku, .font-kku`를 한꺼번에 업그레이드한다.

```js
const modal = document.querySelector("#modal");
window.FontKku.upgradeAll(modal);
```

동적으로 HTML 조각을 삽입한 뒤 가장 자주 쓰는 API다.

### `define()` / `bootstrap(root)`

대부분의 페이지에서는 자동 초기화(bootstrap)가 실행되므로 직접 쓸 일이 거의 없다.

- `define()`: `customElements.define("font-kku", ...)`. 문서가 아직 파싱 중일 때(`<head>`에서) 부르면, 파서가 만드는 `<font-kku>`는 텍스트가 들어온 뒤(`DOMContentLoaded`) 그려진다.
- `bootstrap(root)`: `define()` 후 `upgradeAll(root || document)`

일반 `<script src="font-kku.js">`와 ESM `import "@tty.link/font-kku"`를 한 페이지에서 함께 써도 런타임 인스턴스는 하나다(나중에 로드된 쪽이 기존 `window.FontKku`를 쓴다). 이 때문에 두 판을 섞어도 나중에 읽은 판으로 교체되지 않는다.

### 시작 범위와 시점

정적 제목 옆에 편집기 하나만 켜려면 코어를 처음 불러오기 **전**에 `globalThis.FontKkuConfig = { bootstrap: false }`를 설정한다. ESM에서는 설정한 다음 `await import("@tty.link/font-kku")`로 읽는다. 정적 `import`는 그 줄 앞에 쓴 대입보다 먼저 실행된다.

| 전용 태그를 등록하지 않은 문서에서 부르는 함수 | 곧바로 그리는 대상 | 이후 새로 연결한 전용 태그 |
| --- | --- | --- |
| `upgrade(host)` | 그 바탕 요소 하나 | 따로 호출 |
| `upgradeAll(root)` | 그 아래의 전용 태그와 클래스 방식 요소. `root` 자신과 다른 shadow root 안은 제외 | 따로 호출 |
| `bootstrap(root)` | 등록할 때 문서에 연결된 전용 태그 전부와 `root` 아래의 클래스 방식 요소 | 자동으로 그림 |

`bootstrap(root)`의 반환 목록은 `upgradeAll(root)`가 찾은 자손이다. 목록 밖의 정적 `<font-kku>`도 첫 등록 때 관리 DOM으로 바뀐다. 이미 등록한 뒤에는 자동 시작 설정으로 등록을 되돌릴 수 없다. 반대로 수동으로 그린 요소의 CSS가 바뀌면 `refreshAll(root)`로 해석을 갱신한다. 인자가 `null`이면 문서 전체로 넓어지므로 선택자로 구한 구역이 있는지 먼저 검사한다.

### `refreshAll(root)` / `loadFont(href, { root })` / `fontInfo(host)`

- `refreshAll(root?)`: 현재 스타일로 글꼴 메타데이터를 다시 해석해 구조가 바뀐 바탕 요소만 다시 그린다(속성을 다시 읽음). 스타일시트 `load`는 자동 처리되므로 `adoptedStyleSheets`·`<style>` 텍스트 교체 뒤에만 부른다. shadow root 안의 바탕 요소도 포함한다.
- `loadFont(href, { root }?)`: 글꼴 CSS를 `<link>`로 불러온 뒤 바탕 요소를 다시 해석하는 정적 도우미 함수. 같은 루트·URL의 스타일시트 링크가 유효하면 진행 중이거나 보관 중인 성공 Promise를 공유한다. 완료된 Promise가 회수된 뒤에는 살아 있는 요소로 결과를 복원한다. 잘못된 주소는 `TypeError`, 대기 중 링크 제거·용도 변경·주소 변경·다른 루트로 이동은 `AbortError`로 거절한다. 실패 후 다시 호출할 수 있다. shadow root 안의 바탕 요소에 쓸 글꼴은 `{ root: shadowRoot }`로 그 root에 넣는다.
- `fontInfo(host)`: 직전에 그린 결과의 글꼴 정보 — `{ font, id, contract, material, face, layout, design, weightVariables, composition?, loaded }`와 진단(`faceStatus`·`layoutStatus`·`designStatus`·`jamoSetStatus`). 필드 뜻은 `font-kku.d.ts`의 `FontInfo`가 정본이다.

### `decomposeGlyph(char)`

한글 한 글자가 어떤 구조로 분해되는지 확인할 때 쓴다.

```js
window.FontKku.decomposeGlyph("왕");
```

반환 객체에는 다음 정보가 들어 있다.

- `source`
- `kind`
- `sourceJamo`
- `jamo`
- `display`
- `topology.jungLayout`
- `topology.jongLayout`
- `topology.placementKey`
- `topology.layoutBucket`

CSS 조정이나 디버깅에서 가장 유용한 API 중 하나다.

### `createTextModel(text)`

문장을 줄·단어·공백·글자 세그먼트 트리로 어떻게 정규화하는지 보여준다.

```js
window.FontKku.createTextModel("안녕하세요 반갑습니다");
```

이 API는 줄·단어·공백·글자 세그먼트 구조를 직접 보고 싶을 때 유용하다. `renderText()`와 브라우저 DOM 그리기도 모두 이 모델을 기반으로 한다.

### `renderText(text)`

`renderText(text)`는 평문 모드 API다. 입력 한 줄마다 위·아래 두 줄씩 문자열 배열에 담아 반환한다. 한 문자열로 보려면 `.join("\n")`으로 잇는다.

```js
window.FontKku.renderText("안녕하세요 반갑습니다");
```

출력 특성은 다음과 같다.

- 글꼴 CSS를 읽지 않는다.
- `font`, `size`, `wrap-unit` 옵션을 사용하지 않는다.
- 브라우저 콘솔과 Node.js 둘 다에서 호출할 수 있다.
- 내부적으로는 `createTextModel()` 결과를 사용하지만, 별도 `renderTextMode(model)` 공개 API는 아직 없다.

## 7. 실제 그리기 과정

런타임은 아래 순서로 동작한다.

1. 입력 텍스트를 줄 단위로 분리한다.
2. 각 줄을 단어와 공백 세그먼트로 정규화한다.
3. 문자마다 글자를 만들고, 한글이면 초/중/종성으로 분해한다.
4. 중성 구조에 따라 세로모음(`right`)·가로모음(`bottom`)·합자모음(`split-right`) 짜임으로 분류한다.
5. 종성 구조에 따라 민글자(`none`)·홑받침(`single`)·겹받침(`double`)으로 분류한다.
6. 조합 결과로 `placementKey`와 `layoutBucket`를 계산한다.
7. 그 정보를 담은 DOM을 만들고, CSS 변수 분기(dispatch)로 자소를 배치한다.

핵심 분류 결과는 보통 아래처럼 읽으면 된다.

| 짜임 | 예시 | 의미 |
| --- | --- | --- |
| `right:none` | `가` | 세로모음, 민글자 |
| `right:single` | `장` | 세로모음, 홑받침 |
| `right:double` | `밟` | 세로모음, 겹받침 |
| `bottom:none` | `오` | 가로모음, 민글자 |
| `bottom:single` | `울` | 가로모음, 홑받침 |
| `bottom:double` | `흙` | 가로모음, 겹받침 |
| `split-right:none` | `과` | 합자모음, 민글자 |
| `split-right:single` | `왕` | 합자모음, 홑받침 |
| `split-right:double` | `괆` | 합자모음, 겹받침 |

## 8. 생성되는 DOM 구조

`<font-kku font="gothic" style="--fy-face: device">왕</font-kku>`를 그린 결과다. 아래는 기기 글꼴의 자모가 보이도록 일부 속성과 스타일을 생략한 DOM이다.

```html
<font-kku font="gothic" style="--fy-face: device" data-fy-upgraded="true" data-fy-host="custom-element" data-fy-font="gothic" data-fy-profile="gothic" data-fy-face="device" data-fy-size="24px" data-fy-wrap-unit="word" data-fy-expression="general" data-source="왕">
  <span part="root" data-fy-root="true" aria-hidden="true">
    <span part="line">
      <span part="word">
        <span
          part="glyph"
          data-source="왕"
          data-hangul="true"
          data-glyph-kind="hangul"
          data-jung-layout="split-right"
          data-jong-layout="single"
          data-layout-key="split-right:single"
          data-fy-layout-bucket="split-closed"
          data-fy-axis="split"
          data-fy-open="closed"
          data-fy-jong-count="single"
        >
          <span part="glyph-body">
            <span part="jamo choseong" data-fy-role="choseong" data-fy-pos="ttl">ᄋ</span>
            <span part="cluster jungseong-cluster" data-fy-role="jung-cluster">
              <span part="jamo jungseong jungseong-base" data-fy-role="jung-base" data-fy-pos="mtl">ᅩ</span>
              <span part="jamo jungseong jungseong-tail" data-fy-role="jung-tail" data-fy-pos="ttr">ᅡ</span>
            </span>
            <span part="jamo jongseong" data-fy-role="jong-main" data-fy-pos="bbrs">ᆼ</span>
          </span>
        </span>
      </span>
    </span>
  </span>
  <span part="sr-source" data-fy-sr="true">왕</span>
</font-kku>
```

관리 루트는 `aria-hidden="true"`로 숨겨지고, 형제 `part="sr-source"` 노드(시각적으로 숨김)가 원문을 담는다. 바탕 요소에는 `aria-label`·`role`을 쓰지 않는다([ADR-003](../ADR/ADR-003-accessibility-contract.md)).

위에서 `--fy-face: device`를 지우면 `gothic`은 기본 재료인 원소 획을 쓴다. `data-fy-face="element"`가 찍히고 첫소리 ㅇ 안에 `[part="hoek"]`와 그 자식 `[part="element"]`가 생긴다. `font`까지 지우면 기본 세벌식이므로 `data-fy-layout="sebul-cases-v1"`이 붙는다. [`spec/html-cases.json`](../../spec/html-cases.json)에서 입력별 DOM을 비교할 수 있다.

비한글 글자는 단순하다.

```html
<span part="glyph" data-hangul="false" data-glyph-kind="latin">
  <span part="content">A</span>
</span>
```

### 자주 보게 되는 데이터 속성

| 위치 | 속성 | 의미 |
| --- | --- | --- |
| 바탕 요소 | `data-fy-upgraded` | 런타임이 관리 중인 바탕 요소인지 |
| 바탕 요소 | `data-fy-host` | `custom-element` 또는 `decorator` |
| 바탕 요소 | `data-fy-expression` | 글꼴 CSS가 계산한 표현 방식 |
| 바탕 요소 | `data-fy-font`, `data-fy-profile`, `data-fy-size`, `data-fy-spacing`, `data-fy-wrap-unit`, `data-fy-animate`, `data-fy-seed` | 정본으로 정규화한 옵션 상태 |
| 클래스 방식 바탕 요소 | `data-font`, `data-profile`, `data-size`, `data-spacing`, `data-wrap-unit`, `data-animate`, `data-seed`, `data-jamo-seeds`, `data-jamo-set`, `data-stroke-depth` | 작성자가 쓴 지속 입력 |
| 바탕 요소 | `data-source` | 원문 호환용 속성 |
| 바탕 요소 | `data-fy-layout`, `data-fy-face`, `data-fy-design`, `data-fy-composition`과 각 `-status` | 고른 글꼴 모양·재료·디자인·짓는 방식과 진단(고른 것이 있을 때만) |
| 글자 | `data-jung-layout`, `data-jong-layout` | 중성/종성 구조 |
| 글자 | `data-layout-key` | 최종 짜임 키 |
| 글자 | `data-fy-layout-bucket` | `right-open`, `split-closed` 같은 큰 그룹 |
| 글자/본체/묶음/자모 | `data-fy-axis`, `data-fy-open`, `data-fy-jong-count` | 의미 구조 틀 |
| 자모 | `data-jamo`, `data-jamo-role`, `data-fy-role`, `data-fy-pos` | 자소 종류와 위치 토큰 |

## 9. `font-kku.css`와 글꼴 CSS의 역할 분리

이 구분을 정확히 이해해야 글꼴 저작이 쉬워진다.

### `font-kku.css`

공통 엔진 CSS다. 다음을 담당한다.

- 바탕 요소, 줄, 단어, 공백, 글자의 기본 display/layout
- `glyph-body`, 묶음, 자모, content의 절대 위치 지정
- `data-fy-pos` -> `--fy-slot-*` 분기
- `data-fy-role` -> 역할 변수 분기
- 묶음을 감싼 요소의 변형
- `data-fy-wrap-unit`별 줄바꿈 기본 정책
- `data-fy-animate="rise"` 움직임 훅

즉 "이 DOM이 어떻게 글자처럼 작동하는가"를 정의한다.

### 글꼴 CSS

글꼴 CSS는 주로 값을 준다.

- `--fy-expression-mode`
- `--fy-glyph-width`, `--fy-glyph-height`
- `--fy-body-*`
- `--fy-content-*`
- `--fy-tlo-*`, `--fy-trc-*`, `--fy-bbrs-*` 같은 자리 변수
- `--fy-jung-cluster-*`, `--fy-jong-cluster-*` 같은 묶음 변수

즉 "이 글자가 어떤 표정과 비율을 갖는가"를 정의한다.

## 10. 기본 제공 글꼴을 어떻게 이해하면 되나

기본 제공 글꼴의 목록은 [`spec/fonts.json`](../../spec/fonts.json)이 정본이다. 여기서는 갈래만 설명한다.

- **바탕 글꼴** `sebul`·`gothic`·`malang`: 자리 변수로 뼈대를 잡은 CSS 글꼴이다. 기본 재료는 원소(획을 CSS 상자로)다. `sebul`은 글꼴을 비운 바탕 요소가 쓰는 기본 글꼴이고, 밝히면 네모꼴 배치다(위 `font`). `gothic`은 한 블록 저작(one-block)을 기준으로, 더 잘게 나뉜 자리 변수와 묶음 변수로 짜임 차이를 흡수한다.
- **직결식** `jikgyeol`: 같은 역할의 같은 자모를 어디서나 같은 자리·크기로 그리는 고정 글꼴 모양의 글꼴이다(0.1.1–0.1.3의 기본 배치).
- **꾸러미 글꼴**(`neon`·`chalk`·`pixel` 등): 바탕 글꼴 위에 칠·획 표현을 더한 파생 글꼴이다. 칠만 다른 표현은 꾸밈(`kku-look-*`)으로도 고를 수 있다([조합 체계](./composition-axes.md)).
- **그림 자소 글꼴**(`sprite-system`·`pilgi`·`dunggeun`·`butgeul` 등): 자소판 그림으로 그린다([그림 자소 글꼴](./image-sprite-fonts.md)).
- 별칭 `default`·`classic`(→ `sebul`)·`gothic2`(→ `gothic`)는 하위 호환용이다. 새 코드는 정본 이름을 쓴다.

## 11. 새 글꼴을 만드는 방법

가장 쉬운 방법은 글꼴 작업실에서 기존 글꼴을 열어 '이 글꼴로 새 글꼴'로 저장하는 것이다([글꼴 작업실](./font-studio.md)). 손으로 쓸 때는 기존 글꼴 하나를 복사해서 이름만 바꾼다. 글꼴 CSS는 글꼴 계약 v2([ADR-008](../ADR/ADR-008-font-contract-v2.md))를 따른다 — 레이어 선언, 글꼴 레이어 안의 `:where([data-fy-font="<이름>"])` 블록, 메타데이터 `--fy-font-id`(이름과 같게)·`--fy-contract: 2`.

```css
@layer font-kku.font, font-kku.jamo, font-kku.context;

@layer font-kku.font {
  :where([data-fy-font="poster"]) {
    --fy-font-id: poster;
    --fy-contract: 2;
    --fy-material: system;
    --fy-expression-mode: general;
    --fy-glyph-width: 1em;
    --fy-glyph-height: 1.24em;
    --fy-body-x: -0.01em;
    --fy-body-y: -0.01em;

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

`node scripts/check_css_contract.js --check`와 작업실이 같은 검사(`authoring/font-kku-lint.js`)로 계약을 본다. 레이어마다 쓸 수 있는 변수와 전체 예시는 [스타일 글꼴 체계](./style-profile-system.md)를 따른다.

권장 순서는 다음과 같다.

1. 바탕 요소 블록에서 공통 폭, 높이, 본체(body) 값을 먼저 잡는다.
2. 자리 변수로 세로모음(`right`)·가로모음(`bottom`)·합자모음(`split-right`) 짜임의 큰 차이를 맞춘다.
3. 묶음 변수가 필요할 때만 `jung-cluster`, `jong-cluster`를 조정한다.
4. 정말 필요할 때만 `data-fy-role`, `data-layout-key`, `data-fy-layout-bucket` 선택자를 추가한다.

현재 일반 글꼴 계열의 짜임 분류표는 [일반 글꼴 그룹 목록](./general-font-group-catalog.md)에 정리돼 있다.

## 12. 자주 하는 작업별 사용 패턴

### 정적 HTML 페이지

가장 단순한 경우다.

```html
<!doctype html>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>도시의 밤과 서점</title>
<link rel="stylesheet" href="./font-kku.css" />
<link rel="stylesheet" href="./profiles/gothic.css" />
<script src="./font-kku.js"></script>

<font-kku font="gothic" size="40">도시의 밤과 서점</font-kku>
```

### 기존 DOM에 점진적으로 붙이기

```html
<h1 id="title" class="font-kku" data-font="sebul" data-size="48">광화문</h1>
```

§3.1의 한 줄 설치로 `sebul`을 미리 받거나 공통 CSS와 `profiles/sebul.css`를 직접 싣는다. 문서를 처음 읽을 때 들어 있던 제목은 자동으로 업그레이드된다.

### 동적으로 삽입한 노드 업그레이드

```js
container.innerHTML = `
  <span class="font-kku" data-font="sebul" data-size="32">새 문장</span>
`;

window.FontKku.upgradeAll(container);
```

### JS로 텍스트를 직접 바꾸기

원문 속성이 없는 바탕 요소의 글은 `textContent`를 바꾸면 자동으로 갱신된다.

```js
host.textContent = "새로운 제목";
```

원문과 옵션을 한 번에 지정해 즉시 그릴 수도 있다.

```js
window.FontKku.refresh(host, {
  text: "새로운 제목",
  font: "gothic",
  size: 52
});
```

## 13. 흔한 오해와 주의점

### 글꼴 CSS만 로드하면 된다고 생각하는 경우

안 된다. `font-kku.css`가 없으면 런타임 DOM은 만들어져도 자소 배치가 성립하지 않는다. 한 줄 설치(`data-fonts`)로 실으면 런타임이 `font-kku.css`를 붙여 준다.

### 바탕 요소 내부 DOM을 직접 붙잡고 수정하는 경우

원문이나 구조가 바뀌면 런타임이 관리용 루트를 교체한다. 계속 유지할 설정은 바탕 요소의 속성으로 쓴다. 자모별 씨앗값은 `jamo-seeds`로 지정한다. 생성된 노드에 값을 따로 적어야 한다면 `font-kku:render`가 올 때마다 적용하되 같은 노드에 중복해 더하지 않도록 한다.

### `font`이 곧 표현 방식이라고 생각하는 경우

실제 표현 방식은 글꼴 CSS의 `--fy-expression-mode`가 결정한다. `font`는 글꼴 이름이고, 런타임은 계산 결과를 `data-fy-expression`으로 노출한다.

### `upgradeAll(root)`가 root 자신도 처리한다고 생각하는 경우

`upgradeAll(root)`는 컨테이너 내부의 `font-kku, .font-kku`를 찾는다. root 하나만 업그레이드하려면 `upgrade(root)`를 쓴다.

### 글꼴을 비우는 것과 `font="sebul"`이 같다고 생각하는 경우

다르다. 글꼴을 비우면 글꼴 `sebul`을 **세벌식 모양**(`sebul-cases-v1`)으로 그리고, `font="sebul"`(별칭 `default`·`classic` 포함)을 밝히면 그 글꼴 CSS의 **네모꼴(문맥) 배치**로 그린다. 기본 출력을 원하면 `font`를 쓰지 않는다. 글꼴을 밝히면서 세벌식을 원하면 페이지 CSS에 `--fy-layout: sebul-cases-v1`을 준다. 0.1.0의 네모꼴 출력을 지키려면 `font="sebul"`을 밝힌다.

## 14. 디버깅 방법

### 브라우저에서 구조를 직접 보기

[개발 도구 목록](https://font.tty.link/docs.html#dev-tools)은 별도 사이트 저장소의 `src/`에서 만든다([ADR-029](../ADR/ADR-029-library-authoring-and-site.md)). 사이트는 [빌드 기록](https://font.tty.link/lib/build.json)에 적힌 패키지를 쓴다. 설치판이나 개발판과 대조할 때는 사용한 JS와 CSS도 확인한다.

| 확인할 것 | 열어 볼 예 |
|---|---|
| 글꼴·혼합 콘텐츠, 줄바꿈 | [기본 글](https://font.tty.link/basic-text.html)에서 `sebul`과 `gothic`을, [줄바꿈](https://font.tty.link/layout-modes.html)에서 `wrap-unit` 세 값을 비교한다. |
| 배치와 재료의 차이 | [짜임 비교](https://font.tty.link/shape-comparison.html)에서 모음과 받침을 따라간다. [재료와 그릴 범위](https://font.tty.link/faces.html)에서 배치를 고정하고 원소 획·기기 글꼴·그림 세트를 바꿔 본다. |
| 그림 자소와 움직임 | [그림 자소 보기](https://font.tty.link/sprite-demo.html)에서 자소판과 작은 글자를 대조한다. [움직임](https://font.tty.link/animation-catalog.html)에서 글자·자모별 움직임과 씨앗값을 확인한다. |
| 한 문장의 세 가지 출력 | [놀이터](https://font.tty.link/api-studio.html)에 같은 글을 넣고 DOM, `renderText()` 평문과 `createTextModel()` JSON을 비교한다. |

패키지에는 [글꼴 작업실](../../studio/index.html)과 [역할별 원천 섞기 예제](../../studio/mixed-example.html)가 있다. 작업실에서는 자모를 눌러 값의 출처와 자리를 보고, 섞기 예제에서는 새 문장을 넣어 첫소리·모음·받침이 어디에서 왔는지 확인한다.

### 콘솔에서 분해 결과 확인하기

```js
FontKku.decomposeGlyph("괆");
FontKku.createTextModel("닭을 밟고 흙을 긁다");
FontKku.renderText("외국어를 읽고 왕과 획을 본다");
```

### 개발자 도구에서 확인할 것

- 바탕 요소의 `data-fy-font`, `data-fy-expression`, `data-fy-layout`, `data-fy-face`(그리고 `FontKku.fontInfo(host)`)
- 글자의 `data-layout-key`, `data-fy-layout-bucket`
- 자모의 `data-fy-pos`, `data-fy-role`
- 적용된 CSS 변수 값

## 15. 검증 방법

빠른 확인은 아래다.

```bash
node -e "const FontKku=require('./font-kku.js'); console.log(FontKku.renderText('안녕하세요 반갑습니다').join('\n'))"
npm run verify:fast      # 빠른 계약 층 — 단위 시험·문서·생성물 어긋남
```

검증은 세 층(`verify:fast` · 일상 `verify` · 공개 전 `verify:release`)이다. 브라우저 스모크를 좁혀 도는 법(`-k`)과 `.venv` 준비는 [`TESTING.md`](../../TESTING.md)를 본다.

## 16. 한 문장으로 정리하면

`font-kku`는 "JS가 한글을 구조로 분해하고, 브라우저에서는 `font-kku.css`가 그 구조를 배치하고, 필요하면 같은 구조를 2줄 평문 모드(`text`)로도 보여주는" 한글 조형 프레임워크다.

## Change Log
- 2026-12-27에 전용 태그의 등록 범위와 수동 시작 경로, 모음과 받침을 따로 고른 글자의 자리 조회 예를 보완했다.
- 2026-12-26 — 공개판과 개발판의 원문 입력·긴 낱말 처리 차이, 옵션 정본, 한 줄 설치와 글꼴 모양의 관계를 정리했다. 사이트 개발 도구와 패키지 예제로 가는 길을 보완했다.
- 2026-10-31: 기본 글꼴 안내 바로잡기 — 글꼴을 비우면 세벌식 모양, `font="sebul"`을 밝히면 네모꼴(ADR-028·030). '`font="sebul"`을 명시하라'는 권고 삭제. 한 줄 설치·필요할 때 받기(ADR-019)를 기본 시작으로, 옵션 표에 `jamo-set`·`stroke-depth`, DOM 예시의 바탕 요소 `aria-label` 삭제(ADR-003), 새 글꼴 예시를 글꼴 계약 v2 꼴로(레이어·`--fy-font-id`·`--fy-contract`), 기본 제공 글꼴 절을 갈래 설명과 `spec/fonts.json` 안내로, 씨앗 예시의 없는 글꼴 `drift`를 씨앗 반응 글꼴 `crayon`으로, 검증 절을 세 층 안내로, 머리말과 이 Change Log 추가
