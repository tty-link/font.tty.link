# 봇·터미널에서 한글 풀어 쓰기 · 서버 정적 HTML

목차: [SKILL.md](https://font.tty.link/lib/skill/SKILL.md)

브라우저 없이 한글을 2줄 평문으로 풀어 쓴다. figlet 같은 배너 도구에는 한글 글꼴이 없어 그 대신 메신저 알림, 배포 로그, 터미널 배너에 넣는다. 글자가 커지는 것이 아니라 풀어 쓰는 것이니 결과를 설명할 때 "크게"라고 하지 않는다. 글꼴·크기·색은 적용되지 않는다.

<!-- example: terminal-message -->
```text
ㅂㅐ　ㅍ　오ㅏ　ㄹ
　　　ㅗ　　ㄴ　ㅛ
```

(위는 "배포 완료"를 푼 결과다.)

## 여러 안내 중 한 문구 보내기

[봇·터미널 예제](https://font.tty.link/terminal.html)에서 **책 장터 안내 3개**를 고르거나 한 줄에 한 문구씩 쓴다. 목록에서 고르거나 배너에 초점을 두고 ↑ ↓로 문구를 바꾼다.

- 검색하거나 소리 내어 읽을 때는 **원문 복사**, 고정폭 화면에서는 **평문 복사**를 고른다.
- 메신저에서 위아래가 어긋나면 **코드 블록 복사**로 보낸다. 세 단추 모두 지금 고른 문구 하나만 복사한다.
- **전체 TXT 받기**는 모든 원문과 그 아래의 두 줄 배너를 순서대로 저장한다. 안내 사이에 빈 줄이 들어간다.

## Node — 런타임 파일 하나로

설치 없이 런타임 파일 하나를 받아 쓴다. 같은 파일이 브라우저와 Node 둘 다에서 돈다.

```bash
curl -sO https://cdn.jsdelivr.net/npm/@tty.link/font-kku@0.1.9/font-kku.js
node -e 'console.log(require("./font-kku.js").renderText("배포 완료").join("\n"))'
```

봇이 보내기 전에 메시지를 콘솔에서 확인한다. `message.cjs`로 저장해 런타임 파일과 같은 폴더에서 `node message.cjs`를 실행한다. 대화창에서는 코드 블록 안의 공백을 고정폭으로 표시하는지 확인한다.

<!-- example: terminal-bot -->
```js
const { renderText } = require("./font-kku.js");

function message(text) {
  return ["```", ...renderText(text), "```"].join("\n");
}

console.log(message("배포 완료"));
```

npm 패키지 `@tty.link/font-kku`로 설치한 곳에서는 `require("@tty.link/font-kku")`로 부르고, 명령줄에서 `npx font-kku-text "배포 완료"`로 쓴다. 설치하지 않은 곳(CI 등)에서는 `npx -p @tty.link/font-kku font-kku-text "배포 완료"`처럼 패키지를 밝힌다 — `npx font-kku-text`만 쓰면 npm이 이름이 같은 다른 패키지를 찾는다.

## 두 줄에 맞춘 행사 시간표

시간은 평소 글자로 두고 프로그램 이름만 풀어 쓴다. 패키지를 설치한 폴더에 `board.cjs`로 저장한 뒤 `node board.cjs`를 실행한다. 각 이름은 한 줄로 입력한다.

<!-- example: terminal-board -->
```js
const { renderText } = require("@tty.link/font-kku");
const schedule = [["09:30", "한글 교실"], ["11:00", "숲길 산책"]];

for (const [time, title] of schedule) {
  const prefix = time + "  ";
  const [top, bottom] = renderText(title);
  console.log(prefix + top);
  console.log(" ".repeat(prefix.length) + bottom);
}
```

<!-- example: terminal-board-text -->
```text
09:30  ㅎㅏ　그　ㄱ　ㅅㅣ
       　ㄴ　ㄹ　ㅛ　　ㄹ
11:00  수　ㄱㅣ　ㅅㅏ　ㅊㅐ
       ㅍ　　ㄹ　　ㄴ　　ㄱ
```

위아래 줄의 시작을 맞출 때는 앞에 붙인 **시각과 공백**만 센다. 이 예에서 `prefix`는 모두 한 칸을 쓰는 숫자와 기호다. 한글이나 이모지가 든 칸의 너비를 `.length`로 재면 어긋난다. 특히 아랫줄에 `trim()`을 쓰면 첫 글자의 받침 위치가 달라진다.

## Python

Python 패키지 `font_kku`는 아직 PyPI에 올리지 않았다 — `pip install`로 받지 않는다(같은 이름의 다른 패키지를 받을 수 있다). 폰꾸 저장소의 `renderers/python`을 설치한 곳에서만 쓰고, 그 밖에서는 위 Node 방법을 쓴다.

```python
from font_kku import render_text
message = "```\n" + "\n".join(render_text("배포 완료")) + "\n```"
```

## 요령

- 현대 한글을 두 줄로 나눈다. `고`는 윗줄 `ㄱ`과 아랫줄 `ㅗ`, `공`은 `고`와 `ㅇ`으로 2열을 쓴다. `몫`은 아랫줄에 `ㄱㅅ`이 필요해 4열이다. 고정폭 글꼴(코드 블록, 터미널)에서 줄이 가장 잘 맞는다.
- 한 줄에 10~15자 안쪽이 읽기 좋다.
- 0.1.7의 파이프 입력은 UTF-8로 보낸다. 0.1.8은 BOM이 있는 UTF-16과 CP949(EUC-KR)도 읽는다. 손상된 글에서 읽지 못한 자리에는 `�`를 쓴다. 부호화를 판별할 수 없는 손상된 입력은 오류로 끝날 수 있다.
- 0.1.8부터 터미널보다 긴 줄은 낱말이나 음절 사이에서 나누어 다음 두 줄에 이어 그린다. 기기 폭보다 글자 한 칸이 크면 그 칸을 쪼개지 않고 한 쌍으로 둔다. 파일이나 파이프로 보내는 출력과 `renderText()`가 돌려주는 줄은 나누지 않는다.

## 서버에서 JS 없는 정적 HTML — `render_html`

같은 보조 렌더러(Python·Go·Rust·Ruby, 저장소 `renderers/`에서 설치 — 레지스트리에는 아직 없다)는 브라우저 없이 바탕 요소 HTML을 만든다. 받는 쪽은 JS가 없어도 되고 CSS만 있으면 된다. 브라우저 런타임은 서버 렌더를 하지 않는다 — 웹 페이지에는 보통 런타임 `<script>`를 쓴다.

```python
from font_kku import render_html
page = render_html("한글 제목", size=64)                        # CSS를 넣은 문서 한 장
part = render_html("한글 제목", size=64, mode="fragment")       # 요소만
```

- 글꼴을 밝히지 않으면 브라우저의 `<font-kku>`처럼 **세벌식 + 원소 획**이다 — 읽는 기기의 한글 글꼴과 무관하게 같은 모양. `font="auto"`('고르지 않음'의 이름, 0.1.5부터)도 같다 — 출력의 `<font-kku>`에 `font="auto"`가 쓴 그대로 남을 뿐이다.
- `face="device"`(Ruby `face: "device"`, Go `WithFace("device")`, Rust `HtmlOptions.face`)는 같은 자리에 기기 한글 글꼴 글자를 놓는다(출력이 가볍다). `font="sebul"`·`"gothic"`을 밝히면 그 글꼴의 네모꼴(글꼴 CSS 자리)이고 기기 글꼴 글자다 — `font="sebul"`이 0.1.0의 기본 출력과 같다. 정적 출력의 `font="sebul"`은 기기 글꼴 글자라 브라우저 `<font-kku font="sebul">`(원소 획)과 획 모양이 다르다.
- 짓는 방식(선택): `composition="syllable"`(Ruby `composition: "syllable"`, Go `WithComposition("syllable")`, Rust `HtmlOptions.composition`) — `fonts.md`「짓는 방식」의 프리셋과 같은 이름이다. 나누기는 깊이 인자와 같은 길로 그리고(`vowel_depth`·`coda_depth`가 이긴다), `pieces`·`origins`는 정적 출력에서 조각을 그리지 못해 기본 획 그대로 `data-fy-composition-status="COMPOSITION_UNSUPPORTED"`를 남긴다. `gothic`·`sebul`에 프리셋을 주어 글꼴 기본과 다른 나누기가 나오면 `COMPOSITION_SPLIT_UNSUPPORTED`를 남긴다. 이때 **따로 정한 축은 유지**하고 나머지만 글꼴 기본(`gothic`은 `jamo`, `sebul`은 `syllable`)으로 돌린다. 예를 들어 `font="sebul", composition="jamo", vowel_depth="whole"`은 모음과 받침을 모두 통째로 그린다. 두 축을 자유롭게 고르려면 글꼴을 밝히지 않은 세벌식에서 시작한다.
- 정적 HTML의 줄을 나누는 일은 함께 읽힌 `font-kku.css`가 맡는다. 기본 `"word"`는 0.1.7까지 긴 낱말이 칸을 넘는다. 0.1.8부터는 한 줄보다 길 때 안에서 나뉜다. 낱말 폭 때문에 표나 유연 상자(flex)가 줄지 않으면 `wrap_unit="glyph"`(Ruby `wrap_unit: "glyph"`, Go `WithWrapUnit("glyph")`, Rust `HtmlOptions.wrap_unit`)를 쓴다. `"line"`은 원문의 줄바꿈만 따른다. 평문 출력에는 이 설정이 없다.
- 정적 출력은 인라인 스타일로 그린다. 페이지의 CSP가 인라인 스타일을 막으면 글자가 보이지 않으므로 `style-src 'unsafe-inline'`을 두거나 브라우저 런타임을 쓴다.
- `fragment`와 0.1.8의 `handoff`를 넣는 페이지에는 정적 렌더러와 같은 판의 `font-kku.css`와 `profiles/sebul.css`(`gothic`이면 `profiles/gothic.css`)를 붙인다. 0.1.8의 압축 파일은 `https://cdn.jsdelivr.net/npm/@tty.link/font-kku@0.1.9/font-kku.min.css`와 `…/profiles/sebul.min.css` 등이다.
- 정적 출력에는 그림 자소 글꼴·그림 세트·디자인·움직임·상호작용이 없다. 같은 쪽에 `font-kku.js`를 실으면 런타임이 정적 요소를 넘겨받아 크기·줄바꿈 단위를 옮기고 다시 그린다. 모음과 받침은 아래와 같이 조각의 종류에 따라 달라진다. 정적 그림만 필요하면 스크립트를 생략한다.
- 0.1.8에서 `pieces`나 `origins`에 깊이도 따로 줘 `data-fy-composition="custom"`이 되면 `data-fy-composition-preset`에 원래 선택을 남긴다. 같은 판의 `font-kku.js`는 이 값을 읽고 표식을 지운다. 표식이 없는 구판의 `custom`만으로는 두 선택을 구별할 수 없다. 원문과 처음 준 옵션으로 HTML을 다시 만들고 CSS와 런타임도 같은 판으로 맞춘다. 일반 조각에서는 어느 축을 직접 골랐는지는 알 수 없다.
- 0.1.8의 `render_html("화 흙", font="sebul", mode="handoff", composition="jamo", coda_depth="whole")`은 웹에서 겹모음만 나누는 조각을 만든다. 같은 판의 런타임에서 직접 고른 낱 깊이·프리셋·줄임을 복원하므로 정적 화면과 달라질 수 있다. 구판과 쓸 때는 처음 준 인자를 보관하고 실제 모음과 받침 깊이를 함께 정한다.
