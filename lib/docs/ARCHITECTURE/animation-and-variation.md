# 움직임과 런타임 변주

> 상태: 현행 · 관련 결정: [ADR-016](../ADR/ADR-016-seed-aware-fonts.md)·[ADR-017](../ADR/ADR-017-composition-axes-and-themes.md)·[ADR-018](../ADR/ADR-018-stroke-depth.md)·[ADR-020](../ADR/ADR-020-rendering-boundaries-and-recovery.md)
>
> 요약: 자소 단위 움직임, 순번 변수, 씨앗값(`seed`), 도우미 함수, 바탕 요소 상태 기반 변주의 공개 계약과 조합 확장(자모 움직임 `font-kku-motion.css`, 상호작용 `font-kku-fx.js`, 변주 클래스 `kku-vary-*`)

## 목표

`font-kku`의 DOM 계약은 각 자소를 독립 요소로 노출한다. 이 구조 덕분에 다음 세 가지를 현재 공개 범위로 지원한다.

1. **자소 단위 움직임** — 초성·중성·종성 또는 글자 전체에 서로 다른 움직임을 준다.
2. **순번 기반 변주** — 줄/단어/글자/자모 순번을 CSS `calc()`에 바로 쓴다.
3. **결정적 / 비결정적 변형** — 고정 씨앗값(`seed`)과 도우미 함수로 재현 가능한 결과를 만들거나, `auto`/`random`으로 그릴 때마다 다른 결과를 만든다.

이 문서는 현재 저장소가 실제로 제공하는 변주 계약을 정의한다. 핵심은 별도 규칙 DSL이 아니라, 바탕 요소 상태(class/`data-*`), 세그먼트 순번 변수, 씨앗값(`seed`), 공개 도우미 함수를 조합하는 것이다.

## Related Documents
- Architecture: [브라우저 런타임 설계](./browser-runtime-design.md)
- Architecture: [스타일 글꼴 체계](./style-profile-system.md)
- Architecture: [프레임워크 안내](./framework-guide.md)
- Architecture: [조합 체계 — 여섯 축과 테마](./composition-axes.md), ADR: [ADR-017](../ADR/ADR-017-composition-axes-and-themes.md)
- Demo: [움직임](https://font.tty.link/effects.html) (공개 메뉴 — 자모 움직임·상호작용 카드), [움직임 카탈로그](https://font.tty.link/animation-catalog.html) (개발 도구)

## 공개 계약 요약

| 항목 | 형태 | 역할 | 결정성 |
| --- | --- | --- | --- |
| `animate` / `data-animate` | 바탕 요소 옵션 / 속성 | 코어 글자 훅 6종, `motion` 확장의 자모 훅 7종과 획 훅 1종(`draw`), 또는 직접 만든 선택자 선택 | 선택자에 따라 고정 |
| `kku-vary-tilt` · `bob` · `weight` · `width` · `hue` · `ink` · `hoek` | 바탕 요소 class (`looks` 확장) | 자모의 기울기·들썩임·굵기·너비·색조·농담, 벡터 자소의 획별 기울기와 이동 | 씨앗값과 같은 결정성 |
| `FontKkuFx` / `data-kku-fx` | JS 확장 (`fx`) / 선언형 속성 | 타자·흩기·자석·씨앗 섞기 상호작용 | 입력에 따름 |
| `data-kku-paused` | 바탕 요소나 조상 속성 | 자모 움직임과 타자를 그 자리에 세움 | — |
| `--fy-line-index`, `--fy-word-index`, `--fy-glyph-index`, `--fy-jamo-index` | 인라인 CSS 변수 | 줄·단어·글자 순번으로 지연과 파동을 주고 자모 표 번호로 조건을 고름 | 결정적 |
| `data-line-index`, `data-word-index`, `data-glyph-index`, `data-jamo-index` | data 속성 | 줄·단어·글자 순번과 역할별 자모 표의 번호 | 결정적 |
| `seed` / `data-seed` / `--fy-seed` | 바탕 요소 옵션 / 속성 / CSS 변수 | 바탕 요소 전체 변주의 기준 씨앗값 | 고정 숫자/문자열이면 결정적, `auto`/`random`이면 비결정적 |
| `FontKku.hashSeed(value)` | JS 도우미 함수 | 문자열을 0~1 범위 씨앗값으로 해시 | 결정적 |
| `FontKku.applyJamoSeeds(host, options)` | JS 도우미 함수 | 각 `[data-jamo]`에 씨앗값 CSS 변수 주입. 바탕 요소 씨앗값이 있으면 키에 들어간다 | 기본은 결정적, `salt`를 주면 새 씨앗값으로 다시 뿌릴 수 있음 |
| `jamo-seeds` / `data-jamo-seeds` / `jamoSeeds` | 바탕 요소 옵션 (켜야 동작) | 그릴 때마다 `applyJamoSeeds`를 자동 적용해 다시 그린 뒤에도 자모 씨앗값 유지 | 바탕 요소 씨앗값과 같은 결정성. 브라우저 전용 |
| `font-kku:render` | 바탕 요소 이벤트 | 그리기(자동 다시 그리기 포함) 뒤 발생, `detail.reason`으로 이유 전달 | — |
| 바탕 요소 class / `data-*` 상태 | DOM 상태 | 입력 상태, hover, 토글, UI 상태에 따른 변주 | 상태 전이에 따름 |

### 중요한 경계

- **현재 공개 계약은 CSS + 바탕 요소 상태 + 도우미 함수다.**
- **별도 규칙 엔진 / DSL은 없다.**
- "조건 기반 변형"은 바탕 요소의 class/`data-*`, 미디어 쿼리, 가상 클래스, 세그먼트 data 속성/CSS 변수를 조합해 구현한다.
- 자모/묶음의 기본 transform은 런타임 CSS가 직접 계산한다. 현재 런타임은 이를 `--fy-base-transform` 같은 합성 변수로 노출하지 않는다.
- 자모 단위의 정적 변주는 `--fy-rotate` / `--fy-scale-*` 같은 공개 변수를 우선 쓰고, transform 기반 움직임은 `[part="glyph"]` 또는 묶음을 감싸는 요소에 우선 준다.

## 현재 지원 범위

### `animate` 옵션

바탕 요소에 `animate="rise"` 속성(또는 클래스 방식의 `data-animate="rise"`)을 주면 런타임이 정본 `data-fy-animate="rise"`를 노출하고, `font-kku.css`의 움직임 훅이 각 글자에 움직임을 적용한다.

```html
<font-kku font="sebul" animate="rise">안녕하세요</font-kku>
```

`font-kku.css`에 포함된 내장 훅은 다음과 같다. 모두 `prefers-reduced-motion: reduce`에서 자동으로 꺼진다.

| 값 | 성격 | 타이밍 |
| --- | --- | --- |
| `rise` | 아래서 위로 + 서서히 나타남, 글자 순차 | 360ms × 글자 × 20ms 지연 |
| `fade` | 단순히 서서히 나타남 | 400ms (순차 지연 없음) |
| `stagger` | 서서히 나타남 + 순차 등장 | 400ms × 글자 × 40ms 지연 |
| `bounce` | 상하 반복 | 1.2s 무한 반복 × 글자 × 80ms 지연 |
| `wiggle` | 좌우 회전 반복 | 1.6s 무한 반복 × 글자 × 60ms 지연 |
| `drift` | 미세한 불규칙 움직임 | 4s 무한 반복 × 글자 순번만큼 시작 시점 이동 |

훅 이름과 기본 타이밍은 공개 계약이다. 글꼴 CSS는 명시도(specificity)를 높여 덮어쓰거나, 새 이름을 `data-fy-animate="<name>"` 선택자로 추가할 수 있다.

`rise`·`fade`·`stagger`는 끝나면 글자 칸을 놓는다(`animation-fill-mode: backwards`). 그 뒤로는 움직인 적 없는 글자와 같고, 페이지가 글자 칸에 준 `:hover`의 `transform`·`opacity`가 듣는다. 새 훅도 `both`나 `forwards`로 끝을 잡아 두지 않는다.

### 자모 움직임 확장 — `font-kku-motion.css` (ADR-017)

`data-addons="motion"`(또는 `<link>`)으로 붙이면 같은 `animate` 속성으로 자모 단위 움직임 일곱 가지와 획 단위 `draw`를 고른다. 모든 규칙은 `@layer font-kku.motion`(꾸밈 `font-kku.look` 뒤) 안에 있어 레이어 밖 페이지 CSS가 이긴다.

| 값 | 이름 | 재생 | 하는 일 |
| --- | --- | --- | --- |
| `assemble` | 자모 조립 | 한 번 | 초성은 왼쪽 위, 중성은 오른쪽, 받침은 아래에서 날아와 맞물린다 |
| `drop` | 받침 톡 | 한 번 | 받침만 위에서 떨어져 두 번 튀고 자리 잡는다 |
| `wave` | 물결 | 반복 | 글자마다, 같은 글자 안에서도 역할마다 다른 박자로 출렁인다 |
| `flicker` | 깜빡임 | 반복 | 단어 둘째 글자(뒤로 세 글자마다, 한 글자 단어는 그 글자)의 받침(없으면 중성)이 끊어질 듯 깜빡인다 |
| `cycle` | 색 순환 | 반복 | 오방색이 초성 → 중성 → 받침으로 시차를 두고 돈다(`--kku-cycle-1`…`4`) |
| `shine` | 반짝 | 반복 | 자모마다 글자 색 위로 빛 띠가 지나간다(`--kku-shine-color`). 원소 재료는 획 상자마다 자모 기준의 띠를 이어 칠하고, 그림 획(그림 세트·벡터 자소)은 띠가 지날 때 자모가 빛 색 쪽으로 번쩍이며, 빛 칠·꾸밈은 밝기가 번쩍인다 |
| `scroll-assemble` | 스크롤 조립 | 스크롤 | 화면을 내릴수록 흩어진 자모가 모인다(`animation-timeline: view()`, 미지원이면 조립된 채). 스크롤 상자의 끝에 가까우면 화면에 다 들어올 때 모이는 진행도로 옮겨 가 문서 끝에서도 다 모인다 |
| `draw` | 획순 그리기 | 한 번 | 획 깊이(ADR-018)를 켜고 벡터 자소의 획(`[part="hoek"]`, `pathLength="1"`)을 `--fy-hoek-order` 차례로 긋는다. 대시는 키프레임 안에만 있어 다 그은 뒤에는 원래 획이다. 쪼갤 수 없는 재료는 자모가 같은 차례로 나타난다 |

- 자모 노드는 개별 속성 `translate`·`rotate`와 `opacity`·`color`로만 움직인다. `transform`은 코어가 자모 자리에 쓰므로 키프레임에 쓰지 않는다.
- 시차는 `--fy-glyph-index`와 역할 단계 `--kku-step`(초성·head 0, 중성 1, 받침 2)으로 준다. `--fy-jamo-index`는 자모 표 번호라 순서로 쓰지 않는다.
- 그림 자소에서 색을 바꾸는 `cycle`·`shine`은 바탕 요소에 마스크 칠을 켜서 자소판 모양에 글자 색을 칠한다. 움직임 줄이기에서는 켜지 않아 정지 렌더와 같은 그림이다(자소판 고유의 색·투명도) — 설정이 바뀌면 런타임이 칠과 칸만 그 자리에서 고친다(관리 DOM·JS 옵션 그대로, `font-kku:render` `restyle`). JS 옵션으로만 준 움직임(`render(host, { animate: "cycle" })`)도 같다. 이동·투명도 움직임은 재료와 무관하다.
- 한 번 도는 움직임은 다시 그리면 다시 돈다 — `FontKku.refresh(host)` 또는 `FontKkuFx.replay(host)`.
- 되풀이하는 움직임은 글을 바꿔 다시 그려도 박자를 잇는다(코어 `bounce`·`wiggle`·`drift`와 페이지가 더한 끝없는 움직임도). 다시 그리면 자모가 새 노드라 CSS 움직임은 처음부터 도는데, 런타임이 움직임을 처음 건 때를 바탕 요소마다 적어 두고 새 노드의 `startTime`을 그때로 맞춘다. 맞추는 일은 화면에 그리기 전의 마이크로태스크에서 한 번에 한다. `animate` 값을 바꾸면 새로 시작하고, `data-kku-paused`로 세워 둔 움직임은 건드리지 않는다. 움직임이 없는 바탕 요소에는 비용이 없다. 적어 두는 때는 처음 그린 때다. 숨겼다 보이거나 세웠다 풀거나 옮겨 붙여 움직임이 그보다 늦게 돌기 시작한 글은 그 뒤 처음 바뀔 때 박자가 한 번 튀고, 그다음부터 이어진다.
- 조절 손잡이: `--kku-motion-duration`(한 바퀴 길이)은 `assemble`·`drop`·`wave`·`flicker`·`cycle`·`shine`에, `--kku-motion-stagger`(글자 사이 시차)는 `assemble`·`drop`·`shine`에 듣는다. `draw`는 `--kku-draw-stroke`·`--kku-draw-gap`을 쓴다. 코어 움직임에는 손잡이가 없어 페이지 CSS로 `animation-duration`을 적는다. 코어 규칙은 레이어 밖이고 명시도가 속성 둘이라, 페이지는 움직임 이름까지 적어야 이긴다: `.font-kku[data-animate="rise"] [part="glyph"] { animation-duration: 1s; }`, 사용자 정의 요소는 `font-kku[animate="rise"] [part="glyph"]`.
- 숫자·영문·문장 부호·이모지와 `ㅋㅋㅋ` 같은 낱자는 자모 노드가 없어 글자 노드(`[part="content"]`)가 초성 단계(`--kku-step: 0`)로 함께 움직인다. 받침만 움직이는 `drop`은 그대로다. `flicker`는 낱말의 둘째 글자부터 세 글자마다, 한 글자 낱말은 그 글자를 고른다. `draw`의 획 깊이에서는 획이 없는 글자가 획 하나로 세어져 제 차례에 나타난다(`--fy-hoek-order`).
- `shine`은 글자로 그리는 숫자·영문·부호에 띠를 칠하지 않고 글자 색을 빛 색 쪽으로 번쩍인다. `background-clip: text`는 한 줄 높이 상자까지만 칠해 `g`의 꼬리가 사라진다. 색은 키프레임이 아니라 레이어 안의 `color`로 바꿔 페이지가 준 글자 색이 그대로 이긴다. 꾸밈·빛 칠에서는 자모와 같은 밝기 번쩍임이다.
- 그림 자소 글꼴에서 `assemble`·`drop`·`draw`는 자소판이 올 때까지 시작하지 않는다(`data-fy-sprite-cell="wait"`인 자모를 세운다). 받지 못하면 런타임이 표시를 지워 그대로 돈다. 칸으로 나누지 않는 WebKit에는 이 표시가 없어 받는 동안에도 돈다.
- 움직이는 것이 하나도 없는 `animate` 값(틀린 이름, 움직임 확장을 붙이지 않은 자모 움직임)은 페이지를 다 받은 뒤 이름마다 한 번 콘솔에 알린다. `none`과, 페이지 CSS가 고르는 이름(`[data-animate="pop"]:hover …`처럼 지금 움직이지 않는 것도)은 알리지 않는다. 다른 출처의 스타일시트와 페이지 스크립트는 읽지 못하므로, 거기서만 움직이는 이름은 알릴 수 있다.
- `data-kku-paused`(바탕 요소나 조상)는 스크롤 조립을 뺀 움직임을 그 자리에 세우고, `prefers-reduced-motion: reduce`는 모두 끈다(레이어 안 `!important` — 획순 그리기의 획까지).
- 인쇄와 PDF에는 나타나는 움직임(코어 `rise`·`fade`·`stagger`까지)·`flicker`·스크롤 조립이 다 나타난 글자로, `shine`이 띠 없는 글자로 찍힌다. 화면으로 돌아오면 하던 움직임을 잇는다. `animation: none`은 돌아올 때 처음부터 다시 돌게 하므로 도는 횟수와 채움만 없앤다. `wave`·`cycle`과 나머지 코어 움직임은 그때 모습대로 찍힌다.
- `cycle`·`shine`은 화면(여유 200px) 밖에서 쉬고, 들어오면 쉬지 않은 것과 같은 박자로 이어 간다(쉬는 동안 `data-kku-paused`로 세우거나 푼 글은 박자가 어긋날 수 있다). 런타임이 관리 root를 `IntersectionObserver`로 지켜보며 움직임의 `playbackRate`만 바꾼다 — DOM 표시와 `animation-play-state`는 건드리지 않으므로 `data-kku-paused`가 그대로 이긴다. 런타임 없는 정적 HTML은 화면 밖에서도 돈다.

### 상호작용 확장 — `font-kku-fx.js` (`FontKkuFx`, ADR-017)

`data-addons="fx"`(또는 `<script>`, npm `@tty.link/font-kku/fx`)로 붙인다. `type`·`scatter`·`magnet`·`shuffle`은 `stop()`이 있는 조종기를 돌려준다. `replay`·`bind`·`unbind`의 반환값은 요소 배열이다. `typingFrames`와 `transitionFrames`는 브라우저 없이도 화면 순서를 계산한다.

| API | 하는 일 |
| --- | --- |
| `type(target, phrases, options)` | 완성된 문장을 자모 단위로 지웠다 다시 친다. 재생할 때는 다음 화면 하나씩 만들고, `typingFrames`·`transitionFrames`를 직접 부르면 모든 중간 화면을 돌려준다. 숨은 탭·화면 밖·`data-kku-paused`에서 쉬고, 시작할 때 한 번 도는 `animate`를 뗀다. 첫 문장을 쳐 넣는 타자는 화면 밖에서 글을 비우지 않고 보일 때 시작한다. 같은 바탕 요소에 다시 부르면 먼저 부른 타자를 멈춘다 |
| `scatter(target, { on })` | 올리기·누르기에 자모가 역할 쪽으로 흩어졌다 모인다 |
| `magnet(target, { area, reach, strength })` | 커서 가까운 자모를 끌어당긴다 |
| `shuffle(target, { on, every })` | 누르기·올리기·주기마다 씨앗을 새로 뽑아 다시 그린다(`jamo-seeds`가 없으면 켠다) |
| `replay` · `bind` · `unbind` | 한 번 도는 움직임 다시 · 선언형 `data-kku-fx` 연결·해제 |

[봄날 도장](../../skill/compose.md#같은-글씨로-도장-두-판-비교하기)은 `scatter`와 `shuffle`을 같은 단추에 건다. `scatter`는 `set(false)`로 흩어진 자모를 모은다. `shuffle`은 `on: null`로 자동 섞기를 끄고 `reseed("8")`로 판을 정하거나 `reset()`으로 처음 씨앗을 복원한다. 조종기의 `stop()`은 연결을 정리할 때 쓴다.

`typingFrames("가나")`는 `["ㄱ", "가", "가ㄴ", "가나"]`를 돌려준다. 실제 키가 들어올 때는 ‘간’을 거칠 수 있다. [키를 받을 때와 효과를 재생할 때](../../skill/no-hangul-device.md#입력과-타자-효과가-달라지는-순간)를 구별한다.

`transitionFrames(from, to)`의 `keep`은 그대로 두는 앞부분의 **코드 포인트 수**다. 문자열의 UTF-16 길이로 자르지 않는다. 아래 예제에서 🌱와 ‘봄’은 코드 포인트 두 개, UTF-16 세 단위다. `Intl.Segmenter`가 있으면 이어진 이모지와 결합 문자는 한 번에 보여 주지만 `keep`은 여전히 코드 포인트로 센다.

완성 음절·호환 자모·인쇄 가능한 ASCII와 탭·줄바꿈(LF)만 든 글에서는 문자열의 한 자리가 한 글자다. 두 문장의 끝만 바뀌면 마지막 글자 앞까지 한 번에 비교한다. 전체 목록을 만들 때도 모든 음절의 중간 단계를 별개 배열에 넣었다 옮기지 않고 결과에 바로 붙인다. 긴 글은 처음 64자를 바꾼 뒤부터 완성된 글자까지의 앞부분을 여러 화면이 함께 쓴다. 이때 짧은 화면 하나가 긴 원문 전체를 붙들지 않게 이미 처리한 길이만큼씩 넓힌다. 이 범위 밖의 문자는 원래의 글자 경계로 나눈다. 타자 재생은 이 전체 목록을 보관하지 않는다.

<!-- example: fx-transition -->
```js
const FontKkuFx = require("@tty.link/font-kku/fx");
const from = "🌱봄밤";
const { keep, erase, write } = FontKkuFx.transitionFrames(from, "🌱봄날");
console.log(keep, Array.from(from).slice(0, keep).join("")); // 2 🌱봄
console.log(erase.join(" → ")); // 🌱봄바 → 🌱봄ㅂ → 🌱봄
console.log(write.join(" → ")); // 🌱봄ㄴ → 🌱봄나 → 🌱봄날
```

선언형 `data-kku-fx="type scatter magnet shuffle"`(보조 속성 `data-kku-phrases`·`data-kku-caret`·`data-kku-scatter`·`data-kku-shuffle`)은 `DOMContentLoaded`와 바탕 요소의 첫 `font-kku:render`에 자동으로 묶인다(`FontKkuFxConfig = { autoBind: false }`로 끔). 묶은 뒤에 이 속성들을 바꾸거나 지우면 그 효과만 떼고 다시 단다(문서 감시 — 묶인 바탕 요소만). 묶인 적 없는 바탕 요소에 나중에 적은 `data-kku-fx`는 다음 그리기나 `bind()`에서 붙는다. 페이지에서 떼면 효과가 멈추고, 탭이나 모달처럼 보관했다가 다시 붙이면 효과도 다시 묶인다. 문장(`data-kku-phrases`)을 지정하지 않은 `type`은 치다 만 글이 남으므로 다시 묶지 않는다. 그 밖의 효과도 돌아오지 않게 하려면 떼어 둔 동안 `FontKkuFx.unbind(요소)`나 `FontKkuFx.unbind(document)`를 부른다. 타입은 `font-kku-fx.d.ts`.

0.1.9는 한 요소에서 진행 중인 타자와 캐럿을 한 쌍으로 관리한다. `onPhrase`에서 다음 타자를 시작하거나 이전 조종기의 `stop()`을 불러도 새 문장과 캐럿은 유지한다. 선언형 타자는 페이지가 새로 쓴 공백이나 빈 `text` 속성도 보존한다. 입력이나 명시적 그리기와 CSS에 따른 `restyle`을 구분한다. 효과만 붙인 일반 요소가 이미 비었을 때 같은 빈 문자열을 다시 쓰면 브라우저에서 변경을 알리지 않을 수 있다.

이미 그린 ‘신청’에 ‘ 마감’을 덧붙이고 곧바로 문장을 지정하지 않은 타자 효과를 연결할 수 있다. 이때 관찰자가 아직 새 글을 받지 않아 낭독용 원문에는 ‘신청’만 남아 있을 수 있다. 0.1.9의 코어와 효과 모듈을 함께 쓰면 지금 요소에 있는 ‘신청 마감’을 읽는다. 이 확인을 위해 먼저 그리면 앞서 한 번만 건넨 `text`를 잃고 그리기 알림도 더 생긴다. 코어 내부의 `Symbol.for("font-kku.fx-source.v1")`는 자신이 그린 요소에서 대기 중인 원문만 읽으며 공개 호출 목록에 들지 않는다. 구판과 함께 쓸 때는 효과를 시작할 문장을 직접 지정한다.

선언형 연결은 요소마다 하나다. `unbind`는 해제할 연결을 먼저 분리하므로 그 과정에서 다른 요소가 새로 연결돼도 그 연결을 잃지 않는다. 효과를 교체하는 도중 페이지가 해당 요소를 명시적으로 해제하면 진행 중인 교체도 멈춘다.

`WeakRef`로 연결을 보관하는 브라우저에서 문장을 지정하지 않은 `type`과 `shuffle`을 함께 쓰는 경우를 보자. 첫 글자를 친 뒤 탭을 떼었다 붙이면 그 글자는 남고 눌러서 섞기도 다시 된다. 타자는 그 자리에서 멈춘다. `data-kku-phrases`에 새 문장을 주면 다시 친다. `scatter`와 `magnet`도 같은 원칙으로 따로 복원한다. `WeakRef`가 없는 환경에서는 떼어 둔 연결을 자동으로 복원하지 않는다.

`type`·`shuffle`·`replay`는 바탕 요소를 스스로 다시 그린다. JS 옵션은 부른 그 한 번에만 들지만(ADR-002) 이 셋은 페이지가 준 값을 바꾸려는
것이 아니므로, 속성에 없고 런타임의 도장(`data-fy-*`)에만 있는 값(글꼴·크기·자간·줄바꿈 단위·움직임·씨앗·자모 세트·획 깊이)을 다시 넘긴다.
속성으로만 고른 바탕 요소는 넘길 것이 없다. `type`은 시작할 때 빼는 움직임을 JS 옵션으로 준 것에서도 뺀다.

0.1.8의 전용 태그에서는 `text` 속성이 다시 그릴 때의 원문이다. `<font-kku text="원래">원래</font-kku>`에 `type`으로 ‘약속’을 보여 준 다음 `replay`하면 ‘원래’로 돌아간다. `refresh(host, { text: "새 문장" })` 역시 그 호출에서만 속성보다 앞선다. 효과가 끝난 뒤에도 새 문장이 남아야 하면 타자를 멈춘 뒤 `host.setAttribute("text", "약속")`으로 원문도 바꾼다. 페이지가 글을 따로 관리하지 않으면 처음부터 자식 글을 쓴다.

이동 속성의 소유권은 controller별로 관리한다. 같은 자모에서 자석이 실제로 이동시키는 동안은
`magnet`이 `scatter`보다 우선하고, 같은 효과를 여러 번 연결하면 나중에 만든 활성 controller가
우선한다. 이동값을 합산하지 않으므로 효과 순서나 매 프레임의 이벤트 순서에 따라 결과가 달라지지
않는다. 자석이 돌아오거나 `stop()`하면 여전히 열린 scatter가 즉시 다시 드러난다. 영향 범위 밖의
자석과 아직 움직이지 않은 자석은 다른 효과의 이동값을 차지하지 않는다.

한 자모에서 이동값을 정하는 효과를 우선순위대로 이어 놓는다. 속성마다 그 값을 정한 첫 효과를 찾아 쓰며, 기존 효과의 값만 바꿀 때는 차례를 바꾸지 않는다. 포인터가 없는 동안 새로 그렸다는 알림을 받으면 이동시켰던 자모를 돌려놓고 새 자모 목록은 찾지 않는다.

- 자석은 이동값과 전환이 그대로면 같은 속성을 다시 쓰지 않는다. 흩어진 글에서 커서가 멀어지면 자석이 움직였던 자모만 돌려놓는다.
- 여러 자모를 함께 돌려놓을 때는 같은 글의 관리 루트 안에서 움직임을 한 번 읽고 돌려준 자모에 직접 걸린 것만 고른다. 가상 요소의 움직임과 구분이 어려울 때는 자모에 다시 묻는다.
- `translate`·`rotate`·`animation-name`과 transition longhand는 소유권을 함께 해제한다.
  자석은 활성 동안 transition을 끄고, scatter는 자신의 복귀 transition을 유지한다. 되풀이하는 움직임은 자모가 다 돌아온 뒤에 다시 돈다.
  돌아오는 중에 다시 돌리면 움직임이 복귀 transition을 덮어 자모가 한 프레임에 제자리로 튄다.
- 한 자모의 속성을 빌릴 때 값과 우선순위가 모두 비어 있던 속성들은 원래 상태를 하나로 기록한다. 마지막으로 쓴 값은 속성 이름마다 따로 둔다. 값이나 우선순위가 있던 속성은 각각 보관한다. 효과를 멈추고 다시 연결하면 이전 기록을 쓰지 않는다.
- 마지막 소유자가 반환하면 작성자가 원래 지정한 인라인 값과 `!important`를 복원한다.
  인라인 값이 없던 속성은 제거되므로 CSS 변주와 움직임이 다시 적용된다. 코어 `transform`은 유지한다.
  끝이 있는 움직임(`assemble`·`drop`·`draw`)은 돌려받은 자모에서 다시 돌지 않고 끝난 모습으로 선다. 나타나는 중에 커서가 옮긴 자모도
  돌아올 때 끝난 모습이다. 되풀이하는 움직임은 다시 돈다.
  효과 활성 중의 외부 인라인 재작성은 지원하지 않는다. 값을 바꾸려면 controller를 멈춘 뒤 다시 연결한다.
- 여러 scatter가 공유하는 `kku-fx-open` 클래스, scatter·shuffle이 공유하는 자동 `tabindex="0"`는
  마지막 소유자가 해제할 때 반환한다. 기존 작성자의 클래스·tabindex는 보존한다.
- 단추·`summary`·`a[href]`에 효과를 걸거나 그 안에 바탕 요소를 두면 누르는 일은 브라우저가 맡는다. Enter·Space(링크는 Enter)를
  막지 않아 제출·펼침·이동이 일어나고, 효과는 뒤따르는 click에 한 번 따라온다. 감싼 단추는 안의 아이콘이나 다른 글자를 눌러도
  눌리므로 그 안의 효과가 모두 따라온다. 안쪽의 다른 단추나 링크를 누른 click은 세지 않는다. 감싼 단추가 초점을 받으므로 안쪽
  바탕 요소에는 `tabindex`를 주지 않는다. 열린 그림자 트리의 단추에 slot으로 넣은 글자도 같다. 닫힌 트리의 단추는 보이지 않는다. shuffle은 click이 끝난 다음 작업에서 다시 그린다. 누른 노드가 click 도중 사라지면 WebKit이 제출과
  펼침을 건너뛰기 때문이다. `role="button"`처럼 브라우저가 키를 바꿔 주지 않는 요소에서는 효과만 일어난다.
- 재렌더 시 이전 자모의 소유권을 해제하고 활성 효과를 새 자모에 적용한다. 자석은 커서를 다시
  움직이지 않아도 새 자모를 측정한다. `stop()`은 반복 호출해도 안전하며 멈춘 scatter는 `set()`으로
  다시 활성화되지 않는다. 새 controller로 다시 연결한다.


### 노출된 순번 속성 + 인라인 CSS 변수

줄·단어·글자에는 순번을, 자모에는 그 역할의 표에서 찾은 번호를 적는다.

| DOM 노드 | data 속성 | CSS 변수 |
| --- | --- | --- |
| `[part="line"]` | `data-line-index` | `--fy-line-index` |
| `[part="word"]` | `data-word-index` | `--fy-word-index` |
| `[part="glyph"]` | `data-glyph-index` | `--fy-glyph-index` |
| 초성·중성·종성 표에 있는 `[part~="jamo"]` | `data-jamo-index` | `--fy-jamo-index` |

‘각각’은 두 글자 모두 초성 ㄱ이 0, 중성 ㅏ가 0, 종성 ㄱ이 1이다. 종성 표의 0은 받침 없음이다. ‘화’를 호+ㅏ로 그리는 `head` 노드에는 자모 번호가 없다. [표](../../spec/tables.json)의 `choseong`·`jungseong`·`jongseong`을 참조한다.

글이 나오는 차례로 늦추려면 `--fy-glyph-index`를 `calc()`에 넣는다.

```css
[part="glyph"] {
  animation-delay: calc(var(--fy-glyph-index, 0) * 60ms);
}
```

### 씨앗값(`seed`) 옵션

바탕 요소에 `seed` 속성(또는 `data-seed`)을 주면 그릴 때 `--fy-seed`가 바탕 요소에 주입된다.

- `seed="auto"` 또는 `seed="random"` — 그릴 때마다 새 `Math.random()` 값
- `seed="0.42"` — 고정 숫자 씨앗값
- `seed="poster-v1"` — 고정 문자열 씨앗값. 런타임이 결정적인 숫자로 해시한다.
- 생략 — `--fy-seed` 제거

```html
<font-kku font="sebul" seed="poster-v1">안녕</font-kku>
<font-kku font="sebul" seed="auto">안녕</font-kku>
```

```js
FontKku.render(host, { text: "안녕", seed: "poster-v1" });
FontKku.render(host, { text: "안녕", seed: "auto" });
```

### 공개 도우미 함수

두 도우미 함수는 결정적 결과를 더 세밀하게 제어할 때 쓴다.

`applyJamoSeeds`는 자모 노드마다 `hash("jamo|role|index|salt")`를 쓰고, 노드가 속한 바탕 요소에 해석된 씨앗값(`data-fy-seed`)이 있으면 키 끝에 `|<seed>`를 붙인다. 그래서 `seed="poster-v1"`과 `seed="other"` 바탕 요소는 같은 텍스트라도 서로 다른 자모 씨앗값을 받고, 씨앗값이 없는 바탕 요소는 예전 키 그대로라 값이 바뀌지 않는다. `hash`를 직접 주면 이 키를 받는다.

```js
FontKku.hashSeed("ᄀ");                       // 0 ~ 1 범위 결정론적 해시
FontKku.applyJamoSeeds(host);                // 각 [data-jamo]에 --fy-jamo-seed 주입
FontKku.applyJamoSeeds(host, { salt: 2026 }); // 같은 자소도 reseed
FontKku.applyJamoSeeds(host, {
  property: "--my-seed",
  hash: function (key) { return FontKku.hashSeed("custom|" + key); }
});
```

## 결정적 vs 비결정적

| 경로 | 입력 | 결과 |
| --- | --- | --- |
| 결정적 바탕 요소 씨앗값 | `seed="0.42"`, `seed="poster-v1"` | 같은 입력/같은 씨앗값이면 같은 `--fy-seed` |
| 결정적 자모 씨앗값 | `FontKku.applyJamoSeeds(host)` | 같은 텍스트/같은 DOM 순서/같은 바탕 요소 씨앗값이면 같은 `--fy-jamo-seed` |
| 그릴 때마다 주입하는 자모 씨앗값 | `jamo-seeds` + 고정 `seed` | 다시 그릴 때(속성·원문 변경, 늦게 도착한 글꼴 CSS)마다 같은 값으로 다시 주입 |
| 새로 뿌린 자모 씨앗값 | `FontKku.applyJamoSeeds(host, { salt: Date.now() })` | 호출할 때마다 새 `--fy-jamo-seed` |
| 비결정적 바탕 요소 씨앗값 | `seed="auto"` / `seed="random"` | 그릴 때마다 새 `Math.random()` |

이 차이를 가장 직접적으로 보는 데모는 [움직임 훅](https://font.tty.link/animation-catalog.html)(사이트 저장소의 `src/animation-catalog.html`)이다. 같은 문자열을 "같은 씨앗값으로 다시 그리기"와 "씨앗값 다시 뽑기"(reseed)로 나란히 보여준다.

## 조건/상태 기반 변주

현재 저장소는 "조건/상태 변화"를 별도 DSL이 아니라 바탕 요소 상태와 CSS 선택자로 처리한다.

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

즉,

- "조건"은 CSS 선택자와 바탕 요소 `data-*`/class
- "상태 변화"는 DOM 상태 변경 + `FontKku.refresh()`
- "생성형"은 고정/`auto` 씨앗값(`seed`)과 도우미 함수

로 풀어쓴다.

## 자소 단위 움직임 예시

각 자모 노드는 독립된 절대 위치(absolute) 요소지만, `transform`에 직접 움직임을 주면 런타임이 계산한 자모 크기/회전(scale/rotate)을 덮어쓴다. 안전한 기본 예시는 `opacity`처럼 transform과 무관한 속성을 쓰고, 이동/회전 기반 움직임은 글자 또는 묶음 단위에서 주는 쪽이 낫다.

네모 고딕을 읽은 페이지에서 `<font-kku font="gothic" class="play">봄바람</font-kku>`에 아래 효과를 하나씩 건다. `play`는 페이지에서 정한 클래스다. 직접 쓰는 움직임은 사용자가 동작 줄이기를 선택했을 때 시작하지 않도록 한다.

### 초성만 차례로 나타나기

```css
@keyframes fy-fade-in-soft {
  from { opacity: 0; }
  to   { opacity: 1; }
}

@media (prefers-reduced-motion: no-preference) {
  .play [part~="choseong"] {
    animation: fy-fade-in-soft 0.5s ease both;
    animation-delay: calc(var(--fy-glyph-index, 0) * 40ms);
  }
}
```

### 종성만 서서히 나타나기

```css
@keyframes fy-fade-in {
  from { opacity: 0; }
  to   { opacity: 1; }
}

@media (prefers-reduced-motion: no-preference) {
  .play [part~="jongseong"] {
    animation: fy-fade-in 0.6s ease-out both;
  }
}
```

### 중성만 맥동

```css
@keyframes fy-pulse {
  0%, 100% { opacity: 1; }
  50%      { opacity: 0.55; }
}

@media (prefers-reduced-motion: no-preference) {
  .play [part~="jungseong"] {
    animation: fy-pulse 1.1s ease-in-out infinite;
  }
}
```

## 출력마다 다른 얼굴

### 1. 바탕 요소 씨앗값 기반

페이지 CSS(클래스)에서 쓴다. `--fy-rotate`는 페이지 전용 변수라 글꼴 CSS에는 쓰지 않는다(ADR-008).

```css
.drift [part~="jamo"] {
  --fy-rotate: calc((var(--fy-seed, 0.5) - 0.5) * 10deg);
}
```

고정 씨앗값을 쓰면 재현 가능하고, `auto`를 쓰면 그릴 때마다 전체 표정이 달라진다.

### 2. 자모별 씨앗값 기반

```js
FontKku.applyJamoSeeds(host);
```

```css
.seeded [part~="jamo"] {
  --fy-rotate: calc((var(--fy-jamo-seed, 0.5) - 0.5) * 8deg);
}
```

### 3. 새 씨앗값 뿌리기 (reseed)

```js
FontKku.applyJamoSeeds(host, { salt: Date.now() });
```

같은 텍스트라도 매 호출마다 새 표정을 만들고 싶을 때 쓴다.

### 4. 다시 그린 뒤에도 유지 — `jamo-seeds`

`applyJamoSeeds()`가 쓴 값은 생성된 자모 노드에 있어서, 속성·원문 변경이나 늦게 도착한 글꼴 CSS로 바탕 요소가 다시 그려지면 사라진다. 두 가지 방법이 있다.

```html
<!-- 앞의 .seeded 규칙을 페이지에 넣고 그릴 때마다 자모마다 값을 매긴다 -->
<font-kku font="gothic" class="seeded" seed="poster-v1" jamo-seeds>한글</font-kku>
<span class="font-kku seeded" data-font="gothic" data-seed="poster-v1" data-jamo-seeds>한글</span>
```

```js
// 직접 다시 적용: 모든 렌더 뒤에 font-kku:render가 발생한다 (bubbles, composed)
document.addEventListener("font-kku:render", (event) => {
  FontKku.applyJamoSeeds(event.target, { salt: "v2" });
});
```

- `jamo-seeds`는 boolean 속성이다. 값 없이 쓰거나 `"true"`/`"on"`이면 켜지고 `"false"`/`"off"`/`"none"`/`"0"`이면 꺼진다. JS 옵션 `jamoSeeds`는 `true`/`false` 또는 `applyJamoSeeds` 옵션 객체(`{ property, salt, hash }`)를 받고, 다른 JS 옵션처럼 그 호출 1회에만 적용된다([ADR-002](../ADR/ADR-002-option-priority-contract.md)).
- 켰을 때만 바탕 요소에 `data-fy-jamo-seeds="true"`가 찍힌다. 기본 DOM 계약(`spec/html-cases.json`)은 바뀌지 않는다.
- `seed`를 생략해도 `jamo-seeds`를 켜면 자모·역할·순번·`salt`로 재현 가능한 값이 나온다. 같은 글이라도 앞에 다른 글을 넣거나 나누는 방식을 바꿔 순번이 달라지면 값이 바뀔 수 있다. 반대로 `seed`만 주면 자모별 변수는 생기지 않는다.
- **브라우저 전용이다.** 다른 언어 구현(`render_html`)은 `--fy-jamo-seed`와 `data-fy-jamo-seeds`를 내보내지 않는다. `seed="auto"`처럼 런타임이 그릴 때만 생기는 값이므로, 정적 HTML에 자모별 변형이 필요하면 브라우저 런타임으로 그린다.
- `event.detail.reason`은 `render` · `refresh` · `upgrade` · `connect` · `attribute` · `mutation` · `restyle` 중 하나다. 자세한 뜻은 [브라우저 런타임 설계](./browser-runtime-design.md) §그리기 이벤트.

### 5. 씨앗 반응 글꼴 — 글꼴이 씨앗을 읽는다

글꼴 CSS도 `--fy-jamo-seed`를 읽어 변주할 수 있다([ADR-016](../ADR/ADR-016-seed-aware-fonts.md)). 페이지는 속성 둘만 준다.

```html
<font-kku font="crayon" seed="auto" jamo-seeds>하하하하</font-kku>   <!-- 그릴 때마다 새로 -->
<font-kku font="crayon" seed="민지" jamo-seeds>하하하하</font-kku>   <!-- 이름마다 다르고 언제나 같게 -->
```

글꼴 쪽 규칙은 계약 v2 안에서만 쓴다.

```css
@layer font-kku.jamo {
  /* jamo-seeds를 켠 바탕 요소에만 닿는다 — 켜지 않은 페이지의 모양은 그대로 */
  :where([data-fy-font="crayon"][data-fy-jamo-seeds="true"]) [data-jamo] {
    --fy-jamo-rotate: calc((var(--fy-jamo-seed, 0.5) - 0.5) * 5deg);   /* 씨앗 없으면 0 */
    --fy-jamo-dy: calc((0.5 - var(--fy-jamo-seed, 0.5)) * 0.03em);
  }
}
@layer font-kku.font {
  :where([data-fy-font="crayon"][data-fy-jamo-seeds="true"]) [part~="jungseong"] {
    color: hsl(calc(217deg + (var(--fy-jamo-seed, 0.5) - 0.5) * 60deg) 69% 51%);
  }
}
```

- 기하는 기반 글꼴이 쓰지 않는 자모·문맥 레벨 변수로만, 칠은 린트가 허용하는 속성(`color`, `text-shadow` 등)으로만.
- 폭은 겹침 감사의 **씨앗 표본**이 정한다 — 정책 `seeds`의 씨앗마다 다시 재서 어떤 씨앗에서도 임계를 넘지 않아야 한다. 기하 변주는 은은하게, 눈에 띄는 변주는 겹침과 무관한 칠(색조)로.
- 기본 제공 씨앗 반응 글꼴: `malang`, `crayon`, `chalk`, `jasu`, `sticker`, `glitch`.

### 6. 공용 변주 클래스 — `kku-vary-*` (ADR-017)

`looks` 확장(`font-kku-looks.css`)의 공용 변주는 `jamo-seeds`를 켠 바탕 요소(`[data-fy-jamo-seeds="true"]`)에서 자모 씨앗값을 읽는다. 변주별로 효과가 보이는 재료와 자리가 다르다.

| 클래스 | 하는 일 | 쓰는 것 |
| --- | --- | --- |
| `kku-vary-tilt` | 세로 모음 옆 초성이 기운다(받침 없으면 시계 방향 0–6°, 있으면 ±1.5°, 기우뚱 제외) | `--fy-rotate` |
| `kku-vary-bob` | 초성·head는 위로, 받침은 아래로, 세로 모음은 위아래로 — 자모가 서로 멀어지는 쪽으로만 | `translate` |
| `kku-vary-weight` | 자모마다 획 굵기가 다르다(그림 자소 글꼴을 뺀 글꼴 — 그림 자소는 자소판이 획을 정한다) | 기기 글꼴은 `--fy-stroke`(글꼴 획 폭에 더한 값), 원소 획과 그림 세트는 `--fy-element-weight`(배수) |
| `kku-vary-width` | 초성·받침(겹받침 왼쪽 조각)이 좁아진다 | `--fy-scale-x` |
| `kku-vary-hue` | 자모마다 색조가 돈다 | `filter: hue-rotate()`, 그림 자소는 `--fy-sprite-filter` |
| `kku-vary-ink` | 자모마다 진하기가 다르다 | `opacity` |
| `kku-vary-hoek` | 획이 있는 벡터 자소를 나눠 획마다 기울이고 옮긴다 | `--fy-stroke-depth`, `--fy-hoek-rotate`, `--fy-hoek-dx`·`--fy-hoek-dy` |

- `kku-vary-hoek`을 보려면 기본 벡터 세트 `profiles/sprite-system.jamo.js`를 읽고 `font="sprite-system" jamo-set="sprite-system" class="kku-vary-hoek" seed="7" jamo-seeds`로 ‘봄’을 그린다. 클래스는 획 깊이를 켠다. 씨앗을 켜야 각 획의 기울기와 이동이 달라진다. 같은 글꼴의 원래 자소판 그림만 쓰면 나눠 움직일 벡터 획이 없다.
- `tests/overlap-policy.json`의 `variations`는 기하 변주 네 가지(`tilt`·`bob`·`weight`·`width`)를 함께 걸고 대상 글꼴을 씨앗마다 잰다. [벡터 전용 획 흔들림과 시작용 글꼴](../../TESTING.md#font-authoring-checks)은 이 대조에서 빠진다. 대칭 들썩임은 가로 모음 막대와 받침을 포갰고(세벌 홍·옹 16.8%), 세로 모음까지 기울이면 합자 자리가 닿았다(고딕 꽤 20.4%). 그래서 지금의 방향·자리 제한이 생겼다. 크기 변주는 기준점이 상자 왼쪽 위라 잉크가 이웃 쪽으로 끌려 두지 않는다.
- 값의 정본은 `font-kku-looks.css`(생성기 `scripts/build_looks.js`)다.

### 7. 페이지에서 만드는 변주 — 꾸미기·글꼴 뽑기

글꼴 페이지(사이트 저장소의 `src/fonts.html`)의 시험대 '변주'는 모든 견본에 `seed`·`jamo-seeds`를 걸고(씨앗 반응 글꼴만 모양이 바뀐다), 꾸미기 창의 '변주' 묶음은 기울기·크기·굵기·미세 위치·색조 흔들림을 `var(--fy-jamo-seed, 0.5)`로 쓰는 페이지 CSS를 만든다. '글꼴 뽑기'는 뽑기 씨앗 하나로 기반 글꼴과 꾸미기 설정을 결정론적으로 고른다 — 같은 뽑기 번호(`#kku=` 링크)는 같은 결과다.

## 조합

**같은 자모의 같은 속성을 바꾸는지 먼저 본다.** `font="gothic" seed="7" jamo-seeds`로 ‘봄’을 그려 받침 ㅁ을 살피면 두 효과가 보일 때와 한쪽만 보일 때를 구별하기 쉽다.

| 함께 건 값 | 움직이는 동안 확인할 곳 |
| --- | --- |
| `kku-vary-bob` + `wave` | 자모의 `translate`를 물결이 정한다. 동작 줄이기를 켜면 물결이 꺼져 씨앗별 위치가 보인다. 자모 위치를 지키며 글자 단위로 움직이려면 `rise`를 시험한다. |
| `kku-vary-bob` + `drop` | 0.1.7에서는 떨어지는 동안 키프레임이 이동량을 정한다. 0.1.8은 `animation-composition: add`가 지원되면 자모의 원래 이동량에 낙하 거리를 더한다. |
| `kku-look-inju` + `cycle` | 색 순환이 자모의 `color`를 정한다. 동작 줄이기를 켜면 인주색이 보인다. |
| `kku-vary-ink` + `flicker` | 깜빡이는 자모의 `opacity`는 키프레임을 따른다. 한 글자짜리 ‘봄’은 0.1.7에서는 깜빡이지 않고 0.1.8에서는 받침이 깜빡인다. |

겹치는 동작을 점검할 때는 변주만 준 경우, 움직임만 준 경우, 둘을 함께 준 경우의 같은 자모를 같은 시점에 비교한다. 잠시 멈추면 해당 프레임의 값이 남을 수 있다. 움직임을 뺀 결과와 동작 줄이기에서도 다시 확인한다.

다른 조합의 예는 아래와 같다.

- 자소 단위 움직임 + 글자 순차 지연 → 자소가 차례로 튕기는 파도 효과
- 결정적 바탕 요소 씨앗값 + 결정적 자모 씨앗값 → 매번 같은 결과를 재현해야 하는 포스터/배너
- `seed="auto"` + `salt`를 준 `applyJamoSeeds()` → 상호작용마다 표정이 달라지는 실시간 데모
- [그림 자소 글꼴](./image-sprite-fonts.md) + 자모 움직임 → 움직이는 픽셀/스티커 한글
- 글꼴 + 꾸밈 + 변주 + 움직임 + 상호작용 → 이름 붙은 조합(테마). 정본 `spec/themes.json`, 구조는 [조합 체계](./composition-axes.md)

## 접근성

- **`prefers-reduced-motion: reduce` 대응은 필수.** 내장 훅은 모두 이 미디어 쿼리에서 꺼진다.
  ```css
  @media (prefers-reduced-motion: reduce) {
    :where(font-kku, .font-kku) [part~="jamo"] {
      animation: none !important;
      transition: none !important;
    }
  }
  ```
- **원문 보존.** 변주는 바탕 요소의 sr-source / `data-source`를 바꾸지 않는다.
- **타자는 원문을 바꾼다.** 치는 동안 낭독용 원문도 화면과 같이 조각 글이 된다. 화면 밖에서는 글을 그대로 두지만, 문장을 되풀이하는 제목과 단추에는 고정된 `aria-label`을 준다.
- **깜빡임 방지.** 내장 훅은 초당 3회 이상의 강한 밝기 점멸을 피한다.

## 구현된 런타임 범위

| ID | 항목 | 반영 위치 |
| --- | --- | --- |
| V-1 | `--fy-line-index` / `--fy-word-index` / `--fy-glyph-index` / `--fy-jamo-index` 인라인 주입 | `font-kku.js` 그리기 파이프라인 |
| V-2 | `seed` 옵션 (`auto` / `random` / 고정 숫자 / 고정 문자열) → `--fy-seed` 주입 | `resolveSeed` + `setHostContract` |
| V-3 | `data-jamo-index` + `--fy-jamo-index` | `createJamoNode` + `resolveJamoIndex` |
| V-4 | 내장 훅 `rise` / `fade` / `stagger` / `bounce` / `wiggle` / `drift` | `font-kku.css` |
| V-5 | `FontKku.hashSeed`, `FontKku.applyJamoSeeds` 공개 도우미 함수 (바탕 요소 씨앗값을 키에 포함) | `font-kku.js` |
| V-6 | 켜야 동작하는 `jamo-seeds`로 그릴 때마다 자모 씨앗값 주입, `font-kku:render` 이벤트 | `font-kku.js` |
| V-7 | 자모 움직임 `assemble` / `drop` / `wave` / `flicker` / `cycle` / `shine` / `scroll-assemble`, 획 움직임 `draw` | `font-kku-motion.css` |
| V-8 | 상호작용 `FontKkuFx` (`type` / `scatter` / `magnet` / `shuffle` / `replay` / `bind`), 선언형 `data-kku-fx` | `font-kku-fx.js` |
| V-9 | 공용 변주는 `spec/themes.json`의 `variations`, 함께 겹침을 재는 기하 변주는 `tests/overlap-policy.json`의 `variations.classes`를 따른다 | `font-kku-looks.css`, `tests/overlap-policy.json` |

## 범위 밖

현재 계약 밖에 있는 항목:

- 별도 규칙 DSL / 규칙 엔진
- GIF/스크린샷 기반 정적 훅 목록
- 씨앗값을 넣은 난수 생성기(RNG) 상태를 별도 런타임 객체로 보존하는 API

## Change Log
- 2026-12-30에 흩어짐과 자석 효과가 자모마다 원래 값을 보관하고 돌려놓는 방식을 적었다.
- 2026-12-29에 타자 재생과 화면 목록의 차이, 이동값 쓰기와 움직임 조회의 범위를 적었다.
- 2026-12-27에 상호작용을 멈추고 다시 걸 때의 조건, 벡터 획의 변주, 반복 움직임과 충돌하는 위치·색·농담을 보완했다.
- 2026-12-25: 단추·summary·링크에서 scatter·shuffle이 누르기를 막지 않음, 감싼 단추의 초점과 섞는 때
- 2026-10-31: 머리말을 문서 표준(상태·마지막 갱신·관련 결정·요약)으로
- 2026-10-17: 데모 페이지 경로를 사이트 저장소 `src/`로(ADR-029), 움직임 훅 페이지의 단추 이름을 실제 문구로
- 2026-10-11: scatter·magnet 이동 속성의 controller별 소유권, 명시적 우선순위, 작성자 인라인 복원 및 공유 포커스·클래스 수명 계약 추가
- 2026-10-10: 조합 확장(ADR-017) — 자모 움직임 7종(`font-kku-motion.css`), 상호작용 `FontKkuFx`(`font-kku-fx.js`), 공용 변주 클래스 `kku-vary-*`와 변주 겹침 감사 절 추가. "역할별 내장 움직임 라이브러리"를 범위 밖에서 뺌
- 2026-10-10: 씨앗 반응 글꼴(ADR-016)과 글꼴 페이지의 변주·꾸미기·글꼴 뽑기 절 추가, 예시 1·2를 계약 v2에 맞는 페이지 CSS로 정정
- 2026-09-27: `applyJamoSeeds` 키에 바탕 요소 씨앗값 포함(씨앗값 없는 바탕 요소는 값 불변), 켜야 동작하는 `jamo-seeds`/`data-jamo-seeds`/`jamoSeeds`와 `font-kku:render` 이벤트 추가, 브라우저 전용 경계 명시
- 2026-04-19: 결정적/비결정적 계약, 바탕 요소 상태 기반 변주, 고정 문자열 씨앗값 경로 반영
- 2026-04-18: 초안 + 움직임/씨앗값/도우미 함수 범위 정리 시작
