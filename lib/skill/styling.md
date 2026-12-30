# 페이지 CSS로 더 꾸미기 · 씨앗 · 고르기와 복사

목차: [SKILL.md](https://font.tty.link/lib/skill/SKILL.md)

## 자소 고르기 — `part`

색을 덮어쓸 때는 글꼴의 레이어보다 우선하는 페이지 규칙을 쓴다. 아래 CSS는 레이어 밖에 둔다. 런타임이 만든 자소 노드는 `part` 속성으로 고른다.

| 선택자 | 고르는 것 |
|---|---|
| `[part~="jamo"]` | 모든 자소 |
| `[part~="choseong"]` | 초성 |
| `[part~="head"]` | ‘과’를 ‘고’와 ㅏ로 나눌 때의 머리 ‘고’. `sebul`·`malang`에서는 이 방식이 기본이다. 세벌식·직결식도 `--fy-vowel-depth: syllable`이면 생긴다 |
| `[data-fy-head-part="medial"]` | 머리 안의 모음 획 묶음(원소 획·그림 세트) — 중성 색을 바꿀 때 함께 고르면 과의 ㅗ가 고의 ㅗ와 같은 색이다(기기 글꼴 재료의 머리는 완성형 글자 하나라 초성 색) |
| `[part="glyph"]` | 글자 하나(자모를 모두 담는다) — 그림자·테두리를 `filter: drop-shadow()`로 줄 때 |
| `[part~="jungseong"]` | 중성(모음) |
| `[part~="jongseong"]` | 받침 |

예를 들어 같은 ‘화’도 나누기에 따라 ‘ㅎ’과 ‘ㅗ’가 별도 자소이거나 ‘호’ 안의 두 획 묶음이다. 아래에서 `.title`에 준 규칙은 두 경우 모두 ㅎ을 빨강, ㅗ와 ㅏ를 파랑으로 칠한다. 기기 글꼴로 그린 ‘호’는 한 글자이므로 통째로 빨강이다.

<!-- example: styling-title -->
```html
<font-kku class="title" size="48">광화문</font-kku>
<font-kku class="title" size="48" style="--fy-vowel-depth: syllable">광화문</font-kku>
```

<!-- example: styling-paint -->
```css
/* 초성·중성·받침 색 바꾸기 */
.title :is([part~="choseong"], [part~="head"]) { color: #e63946; }
.title :is([part~="jungseong"], [data-fy-head-part="medial"]) { color: #1d4ed8; }
.title [part~="jongseong"] { color: #f59e0b; }

/* 네온 색 바꾸기 — 관은 color(기기 글꼴 neon은 외곽선 색도), 빛은 글자의 drop-shadow */
.neon-title [part~="jamo"] { color: #3dffc0; -webkit-text-stroke-color: #7cf7d4; }
.neon-title [part="glyph"] { filter: drop-shadow(0 0 0.05em #3dffc0) drop-shadow(0 0 0.16em #3dffc0); }

/* 크레용 색 바꾸기 — 크레용은 자소판을 마스크로 써서 color가 그대로 크레용 색이 된다 */
.crayon-title [part~="jungseong"] { color: #8e44ad; }

/* 자모마다 그라데이션 칠하기 — 기기 글꼴 재료에서. 획 색도 투명하게 둔다(아래 설명) */
.gradient-title { --fy-face: device; }
.gradient-title [part~="jamo"] {
  background-image: linear-gradient(180deg, #ff8a00, #e52e71);
  -webkit-background-clip: text; background-clip: text;
  -webkit-text-fill-color: transparent; -webkit-text-stroke-color: transparent;
  text-shadow: none;
}

/* 자모마다 그라데이션 — color를 따르는 그림 자소 글꼴(pilgi·dunggeun·butgeul과 0.1.8의 새 글꼴 21종) */
.pen-title { --fy-sprite-fill: linear-gradient(180deg, #ff8a00, #e52e71); }
```

- 예시마다 다른 클래스를 쓴다. 네온은 `class="neon-title" font="neon"`, 크레용은 `class="crayon-title" font="crayon"`, 기기 글꼴 그라데이션은 `class="gradient-title"`, 그림 자소는 `class="pen-title" font="pilgi"`를 바탕 요소에 준다.
- 선택자는 바탕 요소의 클래스(`.title`)에서 시작한다. `span { … }`처럼 요소 이름만 쓰지 않는다.
- 자모 위치(`--fy-top`, `--fy-left`)와 크기는 바꾸지 않는다 — 조립이 무너진다.
- 네온 빛번짐은 둘이다. 꾸러미 `font="neon"`(기기 글꼴)은 자모를 자른 뒤에 그리는 빛 칠 `--fy-glow`(drop-shadow 목록, 빛 색은 자모 `color`)이고, 원소 획에 건 `kku-look-neon`(글꼴을 비우거나 `sebul`·`gothic`)은 `[part="glyph"]`의 `filter`다. 위 예처럼 둘 다 적으면 어느 쪽이든 바뀐다. 빛을 끄려면 바탕 요소에 `--fy-glow: none`과 `[part="glyph"] { filter: none; }`.
- 자모 `text-shadow`는 글자와 함께 잘리므로 넓은 빛에 쓰지 않는다(원소 획에는 아예 듣지 않는다). 네온 자모 하나를 숨길 때는 `visibility` 대신 `opacity: 0`을 쓴다.
- 그라데이션 칠(`background-clip: text`)에는 `-webkit-text-stroke-color: transparent`를 함께 준다. 글꼴은 납작해진 가로획을 글자 획(`-webkit-text-stroke`)으로 굵히는데, 그 획은 글자색으로 그려져 그라데이션 위에 검은 테로 선다(ㅗ·ㅜ 막대는 통째로 검다). 투명하게 두면 그라데이션이 그 폭까지 칠한다. 원소 획(글꼴을 비우거나 `sebul`·`gothic`)에는 글자 칠이 없으니 바탕 요소에 `--fy-face: device`를 준다.
- 글자를 페이지 바탕과 섞을 때(`mix-blend-mode`)는 바탕 요소에 건다. 글자 칸(`[part="glyph"]`)에 따로 걸려면 바탕 요소에 `will-change: auto`를 함께 준다.
- 바탕 요소의 `::before`·`::after`는 바탕 요소를 기준으로 선다(0.1.7까지는 바깥 상자). 카드 모서리에 붙인 배지처럼 바깥 상자에 맞추거나, `z-index: -1`로 버튼 배경 뒤에 깔 때는 바탕 요소에 `will-change: auto`를 준다. 층(`@layer`)에 든 규칙은 폰꾸 CSS에 지니, Tailwind 4에서는 `will-change-auto!`처럼 중요 표시를 붙인다.
- `::after`를 늘여 카드 전체를 누르게 할 때는 링크에 붙인다. 링크(`<a class="font-kku">`)와 `stretched-link` 클래스는 전처럼 바깥 상자가 기준이다. 링크 안에 넣은 바탕 요소(`<a><font-kku>…</font-kku></a>`)의 `::after`와, 버튼·`<label>`에 `stretched-link`가 아닌 클래스로 붙인 `::after`는 글자만큼만 덮는다. `::after`를 바깥 링크로 옮기거나 바탕 요소에 `will-change: auto`를 준다.
- 바탕 요소의 `opacity`를 바꿔 흐리게 하거나 서서히 드러낼 때는 `translate: 0`을 함께 준다. 그림 자소 글꼴과 한 페이지에 있으면 Safari가 높이 솟은 획의 위 1–2px을 빠뜨리는데, 이것으로 막는다.
- 색·외곽선·그림자·굵기 같은 재료 전체 표(원소 획과 기기 글꼴에서 각각 듣는 것)는 [custom-font.md](https://font.tty.link/lib/skill/custom-font.md).

## 본문 한 단어와 색 상자에 맞추기

폰꾸 글자는 줄의 위쪽에 붙는다. 그래서 본문 문장 안에 한 단어만 넣으면 줄 간격이 넓을수록 옆 글자보다 위로 뜬다. 클래스를 하나 주고 가운데로 맞춘다. `font-kku { … }`처럼 태그 이름만 쓰면 기본 CSS를 이기지 못한다.

```html
<p>오늘은 <font-kku class="word" font="sebul" size="32">봄날</font-kku> 같은 하루입니다</p>
<style>
  font-kku.word { vertical-align: middle; }
</style>
```

이렇게 하면 줄 간격과 상관없이 옆 글자와 0.05em 안에서 맞는다. 세 글꼴은 조금 더 옮긴다. 글꼴을 비운 글과 `jikgyeol`은 `position: relative; top: -0.17em`, `gothic`은 `position: relative; top: 0.14em`을 더한다.

폰꾸 글자 바로 뒤의 조사나 마침표는 혼자 다음 줄로 내려갈 수 있다. 둘을 한 덩어리로 묶는다.

```html
<span style="white-space: nowrap"><font-kku class="word" font="sebul" size="32">봄날</font-kku>을</span>
```

색을 깐 상자에서는 글꼴에 따라 글자가 위로 치우쳐 보인다. 위 여백을 늘리고 아래 여백을 그만큼 줄인다. `gothic`은 0.2em, `sebul`·`malang`과 그림 자소 글꼴은 0.1em 안팎이다. 글꼴을 비운 글은 그대로 두면 된다.

```css
/* gothic 배지 — 위아래 0.4em에서 0.2em 내린다 */
.badge { padding: 0.6em 0.6em 0.2em; background: #ffd54a; }
/* sebul·malang·pixel 배지 — 0.1em 내린다 */
.badge-sebul { padding: 0.5em 0.6em 0.3em; background: #ffd54a; }
```

## 고대비 화면(강제 색)

Windows 대비 테마처럼 기기가 색을 정하는 화면에서 폰꾸 글자는 옆의 보통 글자와 같은 색으로 그린다. 링크·버튼·쓸 수 없는 버튼·`<mark>`은 저절로 맞는다. 직접 칠한 바탕 위의 글자는 `--fy-forced-ink`로 알려 준다. 바탕 요소나 그 조상에 준다.

```css
/* 고른 탭 — 바탕을 Highlight로 칠했으면 글자도 그 짝 색으로 */
@media (forced-colors: active) {
  .tab[aria-selected="true"] {
    forced-color-adjust: none; background: Highlight; color: HighlightText;
    --fy-forced-ink: HighlightText;
  }
}
```

## 밑줄과 취소선

`<s>`·`<del>`·`<strike>` 안의 폰꾸 글자에는 가운데 줄이 그어진다(`<s><font-kku size="40">19,900원</font-kku></s>`). 줄은 글자색이고 낱말 사이에서 끊긴다. 0.1.7까지는 그어지지 않는다.

CSS로 준 취소선과 밑줄(`text-decoration`, Tailwind의 `line-through`, `<a>`·`<u>`의 밑줄)은 폰꾸 글자에 닿지 않는다. 취소선은 태그로 감싸고, 밑줄은 직접 긋는다.

```css
/* 한 줄짜리 링크의 밑줄 */
.link { border-bottom: 0.07em solid; }
/* <del> 안에서도 줄을 긋지 않을 때 */
.no-strike [part="glyph"]::after { content: none; }
```

## 자소마다 흔들기

자소마다 무작위로 살짝 기울이기:

```html
<font-kku font="sebul" size="56" seed="poster" jamo-seeds class="wobble">말랑 젤리</font-kku>
<style>
  .wobble [part~="jamo"] { --fy-rotate: calc((var(--fy-jamo-seed, 0.5) - 0.5) * 6deg); }
</style>
```

직접 기울일 때는 ±3° 이하로 둔다 — 자모가 이웃 자모에 쉽게 닿는다. 더 흔들려면 겹침을 검사한 변주 클래스(`kku-vary-tilt` 등, [compose.md](https://font.tty.link/lib/skill/compose.md))를 쓴다.

## 자간과 문단에서 물려받는 것

`letter-spacing`은 폰꾸 안의 영문·숫자만 벌리고, `--fy-glyph-gap`은 한글 음절만 벌린다. 섞인 글은 둘을 함께 준다. 기본 `--fy-glyph-gap`은 글꼴마다 다르므로 값도 글꼴마다 정한다. 글꼴을 비운 글은 0에서, `sebul`은 -0.095em에서, `gothic`은 -0.115em에서 시작한다.

```css
.wide { letter-spacing: 0.1em; --fy-glyph-gap: 0.1em; }          /* 글꼴을 비운 글 */
.wide-gothic { letter-spacing: 0.1em; --fy-glyph-gap: -0.015em; } /* gothic */
```

문단의 색·굵기·`letter-spacing`·`text-transform`·`paint-order`는 물려받는다. `direction`·`text-indent`·`text-emphasis`·`font-size-adjust`·`shape-rendering`은 자모와 획에 닿지 않는다. 일부러 바꾸려면 바탕 요소 안의 `[part="root"]`에 준다. 음절은 늘 왼쪽부터 서고 줄은 문단 방향대로 맞춘다. 그래서 히브리어·아랍어는 글자 차례가 뒤집히니 폰꾸 요소 밖에 쓴다.

## 매번 다르게 · 언제나 같게 (씨앗)

**씨앗 반응 글꼴**인 기우뚱(`malang`), 색색 크레용(`crayon`), 칠판 분필(`chalk`), 한 땀 자수(`jasu`), 스티커(`sticker`), 글리치(`glitch`)는 `jamo-seeds`를 켜면 자모마다 기울기·위치·색조 등이 조금씩 달라진다. `seed`를 생략하면 자모와 역할, 순서가 같을 때 같은 값이 나온다. `seed`만 주면 자모별 값은 생기지 않는다.

```html
<!-- 그릴 때마다 새 표정 -->
<font-kku font="crayon" seed="auto" jamo-seeds>오늘의 일기</font-kku>
<!-- 같은 씨앗은 언제나 같은 모양 — 문서를 다시 만들어도 똑같다 -->
<font-kku font="sticker" seed="가을축제" jamo-seeds>가을 축제</font-kku>
<!-- 사람마다 다르게: 씨앗에 이름 -->
<font-kku font="malang" seed="민지" jamo-seeds>민지</font-kku>
```

- 사용자가 "매번 다르게", "손글씨처럼 들쭉날쭉", "살아 있는 느낌"을 원하면 `seed="auto"`, "다시 만들어도 같게", "통일감"을 원하면 의미 있는 고정 씨앗(문서 이름·행사 이름)을 쓴다.
- 다른 글꼴은 [변주 클래스](https://font.tty.link/lib/skill/compose.md)를 더한다. `tilt`·`bob`·`width`·`hue`·`ink`로 기울기·들썩임·너비·색조·농담을 바꾼다. `weight`로 굵기를 바꾸려면 그림 자소 글꼴을 피한다. `hoek`은 획을 나눌 수 있는 벡터 자소에 쓴다.
- 자모의 씨앗값은 CSS에서 `var(--fy-jamo-seed)`(0~1)로 읽는다.

## 고르기와 복사

폰꾸로 그린 글자도 마우스로 끌어 자모 단위로 고를 수 있다. 문장을 편집하려면 일반 입력 칸에서 고치고 폰꾸로 미리보기를 만든다.

**0.1.7에서 주의할 경우가 두 가지 있다.**

- `Intl.Segmenter`가 없는 환경에서 분해한 한글이나 결합 부호가 섞이면 선택과 원문 위치가 어긋날 수 있다. `contenteditable` 안에서 ‘가나다’ 중 ‘나’만 잘라도 앞뒤가 함께 지워질 수 있다. 원문 입력 칸에서 잘라낸다.
- 한 섀도 DOM 안에서 두 제목에 걸쳐 일부씩 복사하면 서식 있는 칸에 고르지 않은 글이 들어갈 수 있다. 원문에서 복사하거나 제목별로 나눠 복사한다.

0.1.8은 조합 전 원문의 위치를 대조하고 서식 복사에서도 같은 글을 넣는다. ‘가나다’의 ‘나’를 잘라내면 ‘가다’가 남는다. 원문 위치가 모호하거나 여러 트리에 걸치면 삭제를 멈출 수 있다. 전용 태그의 `text`와 그린 글이 같으면 일부를 자른 뒤 속성도 갱신한다.

일반 문서에서 글자와 원문이 대응할 때는 다음과 같이 동작한다.

- 끄는 동안 고른 자모가 강조된다 — 음절을 다 고르면 글자 칸이 띠로, 일부만 고르면 고른 자모만 상자로 칠해진다. 앞뒤 보통 글과 이어 골라도 띠가 이어진다.
- 복사하면 자모 일부만 고른 음절도 그 음절 통째로 들어간다(`한`의 ㅎ만 골라도 `한`). 빈칸·줄바꿈은 원문 그대로다. 페이지 전체 선택 + 복사도 깨끗한 글이 된다.
- 그린 글자 위를 두 번 누르면 낱말, 세 번 누르면 문단이 골라진다.
- 고른 글을 끌어 입력 칸이나 편집 칸에 놓아도 복사한 것과 같은 원문이 들어간다. Safari에서 편집 칸의 글을 다른 편집 칸으로 끌 때는 예외다. 페이지가 `dragstart`에서 직접 값을 실으면 그 값이 쓰인다.
- 강조 색은 `--fy-selection`으로 바꾼다. 기본은 기기의 선택 색이다.

```css
/* 어두운 바탕의 네온 제목 — 강조를 보라색 반투명으로 */
.night-title { --fy-selection: rgb(180 120 255 / 0.45); }
```

- 버튼을 누르기 전에 `getSelection()`의 `rangeCount`가 양수인지 확인한다. 한 요소 안에서 고른 글은 `FontKku.sourceRange(요소, getSelection().getRangeAt(0))?.text`로 읽는다. 선택 결과만 보고 원문을 지우지 않는다.
- 스크립트 없이 저장한 정적 HTML(정적 렌더러 출력)은 그림을 고를 수 없고, 골라 복사하면 원문만 나온다.
