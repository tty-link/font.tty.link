# 붙이기 — 스크립트 한 줄과 속성

목차: [SKILL.md](https://font.tty.link/lib/skill/SKILL.md)

## 스크립트 한 줄

`<head>`나 `<body>` 끝에 넣는다. `data-fonts`에 첫 화면에 보이는 글꼴 이름을 공백으로 나열하면 런타임이 기본 CSS와 그 글꼴 CSS를 처음부터 불러온다. 나열하지 않은 글꼴은 그 글꼴을 쓰는 요소가 화면 가까이 올 때 런타임이 CSS 한 장씩 받는다(필요할 때 받기).

```html
<script src="https://cdn.jsdelivr.net/npm/@tty.link/font-kku@0.1.5/font-kku.min.js" data-fonts="neon sticker"></script>
```

| 스크립트 속성 | 하는 일 |
|---|---|
| `data-fonts` | 처음부터 받을 글꼴(공백·쉼표로 나눔). 첫 화면 제목 글꼴은 여기에 적는다 — 받는 동안 잠깐(최대 3초) 가려진다. 글꼴을 밝히지 않은 글(세벌식)은 `sebul`로 적는다. 비우면 기본 CSS만 붙인다 |
| `data-addons` | 확장: `looks`(꾸밈 `kku-look-*`·변주 `kku-vary-*`), `motion`(자모 움직임), `fx`(타자·흩어지기·자석·섞기). 예: `data-addons="looks motion fx"` |
| `data-jamo-sets` | 벡터 자소 세트를 처음부터 받는다(예: `sprite-system`) — [draw-jamo.md](https://font.tty.link/lib/skill/draw-jamo.md). 이것만 적어도 기본 CSS를 붙이고 필요할 때 받기를 켠다(`<link>`로 CSS를 붙인 페이지도) |
| `data-autoload="false"` | 필요할 때 받기를 끈다. 이때는 쓰는 글꼴을 모두 `data-fonts`에 적는다 |

- `data-fonts`에 없는 글꼴도 쓸 수 있다 — 화면에 나올 때 받는다.
- 글·위젯마다 한 줄 설치를 붙여 한 페이지에 태그가 여럿이어도 런타임은 하나다. 뒤 태그의 `data-fonts`·`data-addons`·`data-jamo-sets`도 먼저 실린 런타임이 받는다(이미 받은 것은 다시 받지 않는다).
- 웹 컴포넌트(shadow root) 안의 바탕 요소는 문서 CSS가 닿지 않는다 — 런타임이 그 shadow root에 기본 CSS를 한 번 넣는다. iframe은 다른 문서라 iframe 문서마다 한 줄 설치를 따로 넣는다.
- 꾸러미 글꼴(`neon` 등) 여러 개 대신 `font="sebul" class="kku-look-neon"`처럼 꾸밈 클래스를 쓰면 CSS를 덜 받는다([compose.md](https://font.tty.link/lib/skill/compose.md)).
- 런타임은 스크립트 주소를 기준으로 CSS와 글꼴 파일을 받는다. 스크립트 주소를 고치거나 런타임 내용을 페이지에 복사해 넣지 않는다.
- 주소의 `font-kku.min.js`는 jsDelivr가 즉석으로 만든 압축본이다 — 런타임이 CSS·글꼴·확장도 `.min` 압축본으로 받는다. 소스를 읽거나 오류를 따라갈 때만 `.min`을 뺀 `font-kku.js`를 쓴다.

## 두 가지 쓰는 법

```html
<!-- 의미 있는 제목은 태그를 그대로 두고 class="font-kku"를 붙인다 — 클래스 방식 (검색·스크린리더에 좋다) -->
<h1 class="font-kku" data-font="neon" data-size="64">가을 신메뉴</h1>

<!-- 장식용 문구는 전용 태그 -->
<font-kku font="sticker" size="40">오늘만 1+1</font-kku>
```

- 클래스 방식은 `class="font-kku"`가 **반드시** 있어야 런타임이 알아본다. 속성은 `data-` 이름(`data-font`, `data-size` …)으로 준다.
- 런타임이 바탕 요소 안의 글자를 자소 노드로 바꾸므로, 꾸밀 요소 안에는 **글자만** 넣는다(다른 태그·아이콘을 섞지 않는다).
- 바탕 요소의 글은 태그에 **붙여서** 쓴다(`<h1 …>가을 신메뉴</h1>`). 태그 안의 줄바꿈·앞뒤 공백은 그대로 줄바꿈이 된다.
- 세로쓰기(`writing-mode: vertical-rl`·`vertical-lr`) 안에 두면 음절이 바로 선 채 위에서 아래로 쌓이고, 줄은 옆으로 넘어간다. 영문·숫자는 보통 글처럼 누워 흐른다(0.1.4까지는 세로쓰기에서 자모가 흩어진다).

## 읽기·복사 (접근성)

- 런타임은 그린 자모를 화면 낭독기에서 숨기고(`aria-hidden`), 원문을 보이지 않는 글자 하나(`[part="sr-source"]`)로 남긴다. 낭독기는 원문을 한 번 읽고, 바탕 요소를 골라 복사하면 원문만 복사된다.
- 런타임은 바탕 요소에 `aria-label`·`role`을 쓰지 않는다. 버튼·링크·제목의 이름도 원문에서 정해진다(`<button class="font-kku">확인</button>`은 "확인").
- 같은 글을 `aria-label`로 또 달지 않는다. 다르게 읽혀야 할 때만 직접 단다(`<button class="font-kku" aria-label="대화 상자 닫기">닫기</button>`) — 런타임이 직접 단 값을 덮지 않는다.
- 원문을 코드에서 읽을 때는 바탕 요소의 `data-source`를 읽는다.

## 속성

전용 태그는 왼쪽 이름, 클래스 방식은 `data-` 이름을 쓴다.

| 전용 태그 | 클래스 방식 | 기본값 | 값 |
|---|---|---|---|
| `font` | `data-font` | 없음 = 세벌식 | 글꼴 이름. 비우면 기본 글꼴 모양 세벌식, `jikgyeol`은 직결식, `sebul`을 밝히면 세벌 글꼴 CSS 자리(네모꼴) — [fonts.md](https://font.tty.link/lib/skill/fonts.md) |
| `size` | `data-size` | `24px` | px 숫자(`48`) 또는 CSS 길이(`3rem`, `clamp(36px, 8vw, 72px)`) |
| `spacing` | `data-spacing` | 없음 | 띄어쓰기 폭과 낱말 사이 간격(CSS 길이) |
| `wrap-unit` | `data-wrap-unit` | `word` | 줄바꿈 단위: `word` 낱말 · `glyph` 글자 · `line` 줄 |
| `animate` | `data-animate` | 없음 | 움직임 이름 — [compose.md](https://font.tty.link/lib/skill/compose.md) |
| `seed` | `data-seed` | 없음 | 씨앗: `auto`(그릴 때마다 새로) 또는 고정 글(`"가을축제"`) — [styling.md](https://font.tty.link/lib/skill/styling.md) |
| `jamo-seeds` | `data-jamo-seeds` | 꺼짐 | 붙이면 자모마다 씨앗을 나눠 준다(값 없이 `jamo-seeds`) |
| `jamo-set` | `data-jamo-set` | 없음 | 자모를 그림 세트로 그린다 — 글꼴을 비운 글·`sebul`·`gothic`에는 `pilgi-box`·`dunggeun-box`·`butgeul-box`나 직접 그린 세트, 그림 자소 글꼴에는 벡터 자소(`sprite-system` 등) — [draw-jamo.md](https://font.tty.link/lib/skill/draw-jamo.md) |
| `stroke-depth` | `data-stroke-depth` | 없음 | `stroke`면 벡터 자소를 획 단위로 쪼갠다 — draw-jamo.md |

상호작용은 속성 `data-kku-fx`(두 방식 모두 같은 이름)로 건다 — compose.md.

## 동적으로 바꾸거나 다시 받을 때

- `<font-kku>`는 `host.setAttribute("size", "48")`, 클래스 방식은 `host.dataset.size = "48"`로 크기를 바꾼다. 자동으로 반영되므로 바로 뒤에 `refresh()`를 추가하지 않는다. 원문·글꼴·깊이·해석된 씨앗값이 같으면 기존 자모 요소를 재사용한다.
- 글을 바꿀 때는 바탕 요소의 `textContent`에 새 글을 넣으면 다시 그린다. 그린 뒤의 `textContent`에는 자모가 섞여 있으므로, 지금 글을 읽을 때는 런타임이 적어 둔 `data-source` 속성을 읽는다.
- 사용자가 고른 부분의 원문은 `FontKku.sourceRange(요소, 범위)?.text`로 읽는다(복사 단축키는 런타임이 알아서 원문을 넣는다 — styling.md "고르기와 복사").
- `FontKku.render()`·`refresh()`를 직접 호출하면 관리 DOM 전체를 새로 만든다. 처음 표시와 본문·구조 변경에도 요소 생성이 필요하다. 요소 재사용은 브라우저의 스타일 계산·배치·그리기 비용까지 없애는 뜻은 아니다.
- 계속 유지할 값은 속성으로 적는다. `render`/`refresh`에 넘긴 옵션은 그 호출 한 번에만 적용된다.
- 자동 글꼴·자모 모듈 로딩에 실패하면 `FontKku.retryFont(host)`로 재시도한다. 실패는 `font-kku:loaderror` 이벤트의 `detail: { kind, name, url, error }`로 확인한다. `retryFont`는 성공을 기다리는 Promise가 아니다. 직접 CSS URL의 완료를 기다리려면 `await FontKku.loadFont(url)`을 쓴다.
- `<style>` 내용·CSS 행 선택처럼 load 이벤트가 없는 변경 뒤에는 `FontKku.refreshAll(host)`로 스타일을 다시 해석한다.
- `font-kku:render`는 기존 DOM을 유지한 갱신에서도 발생한다. 이벤트에서 하는 후처리는 같은 노드에 반복해도 안전하게 작성한다.
- 바탕 요소가 지금 어떻게 그려졌는지는 `FontKku.fontInfo(host)`로 본다 — 주요 값은 `{ font, face, layout, design, designStatus, loaded }`. `face`는 재료(`"element"` 원소 획 · `"device"` 기기 글꼴 · `"svg"` 그림 세트, 그림 자소 글꼴은 `null`), `layout`은 세벌식이면 `{ profile: "sebul-cases-v1", … }`, 직결식이면 `{ profile: "sebul-fixed-v1", … }`이고 네모꼴이면 `null`이다.

## 번들러·ESM에서

npm 프로젝트에서는 패키지를 설치하고 바탕 CSS와 쓰는 글꼴 CSS를 직접 import한다. 스크립트 태그가 없으므로 `data-fonts`·`data-addons`는 쓰지 않는다.

```bash
npm install @tty.link/font-kku
```

```js
import FontKku from "@tty.link/font-kku";
import "@tty.link/font-kku/font-kku.css";
import "@tty.link/font-kku/profiles/neon.css";
import "@tty.link/font-kku/font-kku-looks.css";   // 꾸밈·변주 클래스를 쓸 때
import "@tty.link/font-kku/font-kku-motion.css";  // 자모 움직임을 쓸 때
import FontKkuFx from "@tty.link/font-kku/fx";     // 상호작용을 쓸 때
```

`<font-kku>` 전용 태그는 언제 넣어도 저절로 그려진다. 프레임워크가 `class="font-kku"` 요소를 나중에 넣으면 `FontKku.upgrade(요소)`로 그린다.

import하지 않은 글꼴을 필요할 때 받게 하려면 런타임에 글꼴 파일의 자리를 알려 준다.

```js
globalThis.FontKkuConfig = { fontBase: "https://cdn.jsdelivr.net/npm/@tty.link/font-kku@0.1.5/" };
```

## 인터넷이 막힌 곳

런타임 주소 대신 파일(`font-kku.js`, `font-kku.css`, `profiles/`, 쓰는 확장 파일)을 같은 폴더 구조로 복사해 `src="./font-kku.js"`로 쓴다. 파일은 npm 패키지에 그대로 들어 있다 — `npm pack @tty.link/font-kku`로 받은 묶음의 `package/` 폴더나 `node_modules/@tty.link/font-kku/`에서 복사한다.

파일을 페이지와 다른 주소(도메인·포트)에 올려 쓰면 그 서버가 `Access-Control-Allow-Origin` 헤더를 보내야 한다. `crayon`·`pilgi`·`dunggeun`·`butgeul`(그리고 페이지가 `--fy-sprite-paint: mask`를 건 `jasu`)은 자소판 그림을 CSS 마스크로 칠하는데, 브라우저는 다른 주소의 마스크 그림을 이 헤더 없이는 쓰지 않는다. 같은 까닭으로 내 컴퓨터에서 파일로 연 페이지(`file://`)에서는 Chrome·Safari가 이 글꼴들을 그리지 않는다 — 정적 서버로 연다.
