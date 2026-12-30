# 확인과 문제 해결

목차: [SKILL.md](https://font.tty.link/lib/skill/SKILL.md)

| 보이는 것 | 까닭과 할 일 |
|---|---|
| 안드로이드·윈도우에서만 자모 자리가 어긋나 보인다 | `sebul`·`gothic`은 기본으로 자모를 CSS 획(원소 재료)으로 그려 기기와 무관하다 — `FontKku.fontInfo(요소).face`가 `"element"`인지 본다. 기기 글꼴로 그리는 글(꾸러미 글꼴, `--fy-face: device`)은 런타임이 그 기기의 한글 글꼴을 재서 맞춘다: 페이지 CSS가 `--fy-ink-boxes: none`을 주지 않았는지, `face`가 `"device"`인지 본다. 캔버스 읽기를 막는 브라우저(지문 방지)에서는 맞추지 못한다 |
| 원소 재료의 획이 너무 가늘거나 굵다 | 페이지 CSS `--fy-element-width`(바탕 요소 글자 크기 기준, sebul 기본 0.1em·gothic 0.072em). 굵기를 바꿔도 잉크는 같은 자리 안에 머문다. 끝은 `--fy-element-cap: round`·`butt` |
| 원소 재료의 속 빈 꾸밈(네온·도면·외곽선)에 획이 겹친 안쪽 선이 보인다 | 원소 재료는 획마다 그려 겹친 자리의 테두리가 보인다(도면의 작도선처럼). 매끈한 속 빈 글자가 필요하면 그 글에 `--fy-face: device` |
| `text-shadow`·`-webkit-text-stroke`·`--fy-weight`가 안 먹는다 | 글꼴을 비운 글과 `sebul`·`gothic`·`malang`은 자모를 CSS 획(원소 재료)으로 그려 글자 칠이 듣지 않는다. 그림자·테두리는 `[part="glyph"] { filter: drop-shadow(…) }`, 굵기는 `--fy-element-width`(재료마다 듣는 변수는 custom-font.md의 표), 속 빈 획은 `--fy-element-outline` + `--fy-element-fill: transparent` — [custom-font.md](https://font.tty.link/lib/skill/custom-font.md). 글자 칠을 꼭 써야 하면 `--fy-face: device` |
| 제목에 그라데이션(`background-clip: text`와 `color: transparent`)을 걸었더니 글자가 사라진다 | 투명한 글자색을 자모 획까지 물려받아 획도 투명해진다. 바탕 요소에 [styling.md](https://font.tty.link/lib/skill/styling.md)의 "자모마다 그라데이션 칠하기"를 넣는다 — 그런 제목 안에서도 글자가 다시 보인다. `color`를 따르는 그림 자소 글꼴(`pilgi`·`dunggeun`·`butgeul`과 0.1.8의 새 글꼴 21종)은 `--fy-sprite-fill: linear-gradient(180deg, #ff8a00, #e52e71)` 한 줄이면 된다 |
| 0.1.0으로 만든 페이지에서 제목 모양이 바뀌었다(같은 자모가 늘 같은 자리, 받침 자리가 빈다, 획 모양이 다르다, 그림자·굵기가 사라졌다) | 0.1.1부터 글꼴을 밝히지 않은 `<font-kku>`·`class="font-kku"`가 세벌 고정(0.1.4부터 세벌식, 그 모양은 `font="jikgyeol"`)이고, `sebul`·`gothic`·`malang`은 자모를 기기 한글 글꼴 대신 CSS 획(원소 재료)으로 긋는다. 예전 배치는 `font="sebul"`(`data-font="sebul"`), 예전 모양까지는 거기에 `--fy-face: device` — 그러면 `text-shadow`·`--fy-weight`도 다시 듣는다([fonts.md](https://font.tty.link/lib/skill/fonts.md)「글꼴 모양」). CDN 주소에 판을 박아 두었으면(`@0.1.0`) 직접 올리기 전까지 바뀌지 않는다 |
| 0.1.3에서 0.1.4로 올리니 글꼴을 밝히지 않은 글 모양이 바뀌었다(가로 모음 글자의 초성이 가운데로, 받침 없는 글자는 아래가 빈다) | 정상. 기본 글꼴 모양이 세벌식(짜임마다 다듬은 자리)으로 바뀌었다. 예전 모양(같은 자모가 어느 글자에서나 같은 자리)은 `font="jikgyeol"`(직결식). 저장한 디자인의 `layout.profile: "sebul-fixed-v1"`은 그대로 직결식으로 그린다 |
| 0.1.1에서 0.1.2로 올리니 글꼴을 밝히지 않은 제목 모양이 바뀌었다(받침이 붙고 세로 모음이 길다) | 정상. 세벌 고정(지금 직결식) 배치를 다시 지었다(revision 2) — 받침이 음절에 붙고 줄끼리 겹치지 않는다. 되돌리는 옵션은 없다. 저장한 디자인의 `layout.revision: "1"`은 그대로 받고 경고 `DESIGN_LAYOUT_REVISION_ACCEPTED`를 남긴다 |
| 바탕 요소의 `aria-label`이 없어졌다 | 정상(0.1.1부터). 낭독기는 원문을 sr-source 하나로 한 번 읽고, 버튼·링크 이름도 원문에서 정해진다. 직접 단 `aria-label`·`role`은 그대로 둔다 — [setup.md](https://font.tty.link/lib/skill/setup.md)「읽기·복사」. 원문을 코드에서 읽으려면 `data-source` |
| `--fy-design`을 걸었는데 그대로다 | 바탕 요소의 `data-fy-design-status`(= `FontKku.fontInfo(host).designStatus`)를 본다. `DESIGN_NOT_REGISTERED` — 그 이름을 아직 `registerDesign`하지 않았다(등록하면 바로 다시 그린다). `DESIGN_TOKEN_INVALID` — 이름 문법(소문자·숫자·`-`). `DESIGN_UNSUPPORTED_FONT` — 그림 자소 글꼴(`pixel`·`butgeul`·`sprite-system` …)이나 표준 잉크 상자가 없는 글꼴이라 디자인을 받지 않는다. 글꼴을 비우거나 `sebul`·`gothic`에 건다 — [draw-jamo.md](https://font.tty.link/lib/skill/draw-jamo.md)「디자인」 |
| 디자인에 적은 값이 듣지 않는다 | `FontKku.validateDesign(json).warnings`를 본다. `DESIGN_FIELD_UNKNOWN`은 디자인에 없는 칸이다(`wieght` 같은 오타). 등록은 되고 그 칸만 쓰지 않는다 |
| 작업실에서 파일을 열었는데 기기 서체가 원소 획으로 바뀌었다 | 0.1.7 작업실의 디자인 칸에 `DESIGN_LAYOUT_REVISION`이 뜨면 덮어쓰지 않는다. 0.1.8에서 **이전 작업실용 사본 받기**를 눌러 그 사본을 옮긴다. 사본에서 문장·CSS를 고친 다음 0.1.8에서 **원래 디자인으로 복구**를 누른다. |
| `registerDesign`이 오류를 던진다 | `error.code`·`error.path`를 본다. 모두 보려면 `FontKku.validateDesign(json).errors`. `DESIGN_NAME_TAKEN` — 같은 이름에 다른 내용(`{ replace: true }`로 바꾼다). `DESIGN_FIXED_COMPOUND` — 고정 글꼴 모양(세벌식·직결식) 디자인에 합자 모음 통째 그리기(짜임별 규칙 `DESIGN_FIXED_CONTEXT`·자리마다 변주 `DESIGN_FIXED_VARIATION`은 오류가 아니라 `warnings` — 받아 그리되 원칙을 깬다고 알린다). `DESIGN_LAYOUT_MISSING` — `version: "1.2"`에 `layout`이 없다. `DESIGN_LAYOUT_REVISION` — `layout.revision`이 `FontKku.layoutProfiles[프로파일].revision`과 다르다. `DESIGN_RULE_MATCH` — `match.vowelLayout`·`hasFinal`에 `role`이 없다. `DESIGN_NAME_INVALID` — 이름에 `_`·빈칸·한글이 있거나 `-`로 시작하거나, `legacy`·`none`·CSS 전역 키워드다 |
| 세벌식·직결식인데 같은 짜임의 같은 자모가 글자마다 다르게 놓인다 | 페이지 CSS가 이웃 자모나 짜임을 보고 자모를 옮겼다. `FontKku.layoutStability(host)`의 `drifted`가 어긋난 자모를 알려 준다 |
| 제목이 자모가 흩어진 채(ㄱㅏ ㅇ…)로 보인다 | CSS가 붙지 않았다. 콘솔에 `this page has no CSS for …`가 있으면 번들이나 속성 없는 `<script>`에서 그 글꼴 CSS를 빠뜨렸다 — 적힌 `profiles/….css`를 import하거나 `<link>`로 붙인다(기본 글꼴도 `profiles/sebul.css`가 있어야 한다). `a shadow tree has no CSS for …`이면 문서의 CSS가 닿지 않는 웹 컴포넌트 안이다 — `FontKku.loadFont("…/profiles/….css", { root: shadowRoot })`로 그 안에 싣는다. 아니면 글꼴 이름이 맞는지(콘솔에 "was not found" 경고), 스크립트 주소가 맞는지, `data-fonts`·`data-addons`·`data-jamo-sets` 가운데 하나가 있는 한 줄 설치로 불렀는지 본다 — [setup.md](https://font.tty.link/lib/skill/setup.md) |
| iframe 안에서만 원문과 자모가 겹친 작은 글(`한글한글`처럼)로 보인다 | iframe은 다른 문서라 부모 페이지의 CSS·런타임이 꾸미지 않는다(콘솔 "another document" 경고, `fontInfo(요소).loaded`가 false). iframe 문서에 한 줄 설치를 따로 넣는다. 웹 컴포넌트(shadow root) 안은 런타임이 기본 CSS를 넣으므로 그대로 된다 |
| 웹 컴포넌트에서만 `pixel.svg`를 찾지 못하거나 획이 어긋난다 | 코어 CSS를 그림자 트리에만 넣었는지 확인한다. 공개판 0.1.7에서는 문서에도 `font-kku.css`를 넣는다. [수정 예제](setup.md#웹-컴포넌트-안에서-쓰기)에서 두 곳의 차이를 본다. |
| 콘솔에 `this page has no font-kku.css` | 기본 CSS가 페이지에 없다. 스크립트 태그에 `data-fonts`를 더하거나 `font-kku.css`를 `<link>`로 싣는다 |
| 모양·재료·디자인을 골랐는데 적용되지 않고 `data-fy-*-status`도 없다 | `FontKku.fontInfo(host)`가 `null`이면 먼저 그렸는지 본다. `loaded`가 `false`이면 요청한 `font`와 실제 `id`를 대조하고 `font-kku:loaderror`의 주소를 본다. 둘이 일치해도 같은 문서나 그림자 트리에 기본 `font-kku.css`가 빠지면 `false`가 될 수 있다. 재료에 달린 진단은 글꼴 CSS가 닿은 뒤에만 붙는다(0.1.5부터 — 0.1.4는 받는 동안에도 `…_UNSUPPORTED_FONT`를 잠깐 붙였다) |
| 바탕 요소에 `data-fy-jamo-set-status="JAMO_SET_FRAME_MISMATCH"` | 세트의 칸 계약이 글꼴 재료와 맞지 않아 쓰지 않았다. 그림 자소 글꼴(`sprite-system` 등)에는 자소판 칸 세트(`registerJamo(이름, 칸, { frame: "sprite" })` — 기본, 칸 키 `r<행>-<자모>`), 세벌·고딕 계열에는 칸 계약 세트(`{ frame: "box" }`, 칸 키 `ㄱ`·`ㄱ@bar`)를 건다 |
| 콘솔에 `jamo set "…" is not registered` | `jamo-set`에 적은 세트를 받을 곳이 없다(속성 없는 `<script>`, `data-autoload="false"`). 스크립트에 `data-jamo-sets="그 이름"`을 더하거나, `profiles/그이름.jamo.js`를 싣거나, `FontKku.registerJamo`로 등록한다 |
| `registerJamo`가 `path data is not valid SVG path syntax`를 던진다 | 그 칸(`ㄱ[0]` 같은 열쇠)의 경로가 브라우저가 읽지 못하는 문법이다 — M/m으로 시작하는지, 명령마다 숫자 수(M·L·T 2, H·V 1, S·Q 4, C 6, A 7)가 맞는지, Z 뒤에 명령 없는 숫자가 없는지 본다 |
| 글자가 전혀 안 그려지고 원래 글만 보인다 | 런타임 스크립트를 받지 못했다. 주소 오타, 또는 외부 스크립트를 막는 화면(아래 "미리보기 화면") |
| `fontInfo(host).loaded`가 참인데 글씨가 비어 있다 | 그림 자소 글꼴이면 네트워크에서 CSS가 참조한 SVG·PNG도 확인한다. 그 파일이 실패해도 `font-kku:loaderror` 알림이 없을 수 있다. 같은 문서에서 기본 CSS를 뺐다면 파일을 다시 연결하고 새 문서에서도 확인한다. |
| 정적 HTML에서 `--fy-composition`을 바꿔도 모음이 갈라지지 않는다 | 일반 조각이 넘긴 모음·받침 깊이가 프리셋보다 앞설 수 있다. 같은 판에서 `mode="handoff"`로 만들면 직접 고른 축만 프리셋보다 앞선다. 원래 고른 프리셋과 두 깊이를 함께 정한 뒤 `FontKku.refreshAll(host)`를 부른다. [정적 결과를 넘기는 예](terminal.md#서버에서-js-없는-정적-html--render_html)를 참고한다. |
| 글꼴 CSS를 받다 실패한다 | `font-kku:loaderror` 이벤트의 `detail: { kind, name, url, error }`로 원인을 보고 `FontKku.retryFont(host)`로 다시 받는다 |
| `kku-look-*`·`kku-vary-*`가 안 먹는다 | 스크립트에 `data-addons="looks"`가 없다 |
| 자모 움직임(`assemble`·`wave`·`flicker`…)이 안 움직인다 | `data-addons="motion"`이 없다. 또는 사용자의 '동작 줄이기' 설정이 켜져 있다(정상) |
| `data-kku-fx`·`FontKkuFx`가 안 된다 | `data-addons="fx"`가 없거나, JS로 건 호출이 `load` 전에 돌았다 — [compose.md](https://font.tty.link/lib/skill/compose.md) |
| 자모가 어긋나거나 겹친다 | 페이지 CSS의 `span { … }` 같은 요소 이름 선택자, 바탕 요소에 직접 준 `font-size`·`line-height`, 자모 `--fy-top`·`--fy-left` 변경을 지운다 |
| 글자가 네모(두부)로 보인다 | 기기에 한글 글꼴이 없는데 기기 글꼴로 그리는 글(꾸러미 글꼴 `neon`·`sticker` …, `--fy-face: device`)이다 — 글꼴을 비우거나 `sebul`에 같은 꾸밈 클래스(`kku-look-*`)를 걸거나 그림 자소 글꼴로 바꾼다([no-hangul-device.md](https://font.tty.link/lib/skill/no-hangul-device.md)) |
| 네온·분필·글리치가 거의 안 보인다 | 바탕이 밝다. 어두운 바탕(또는 어두운 띠) 위에 둔다 — [fonts.md](https://font.tty.link/lib/skill/fonts.md) |
| 그림 자소 글꼴에서 일부 자모가 빈칸이다 | 그 칸을 그리지 않았다 — [draw-jamo.md](https://font.tty.link/lib/skill/draw-jamo.md)의 확인 문장으로 본다 |
| 작업실에서 고른 `bareun`·`madang`·`munjang`이 내 페이지에는 안 보인다 | 0.1.7은 이 글꼴을 포함하지 않는다. [글꼴 표](fonts.md)와 대조해 `profiles/`에 CSS와 SVG가 모두 있는지, 페이지와 작업실이 같은 판의 파일을 쓰는지 확인한다. `data-fonts`는 지정한 판에서 미리 받을 글꼴을 고르는 속성이다 |
| CSS를 직접 줄였더니 픽셀·분필 그림이 안 보인다 | 0.1.7의 코어 CSS를 `clean-css` 5.3.3으로 축소하면 `@property --fy-sprite-url`이 빠진다. `profiles/pixel.svg` 대신 `pixel.svg`를 요청하는지 확인한다. 같은 판의 `font-kku.css` 원본을 쓰고 글꼴 CSS와 SVG를 `profiles/` 안에 둔다. |
| 그림을 다른 출처에서 받으면 `crayon`·`pilgi`·`dunggeun`·`butgeul`과 0.1.8의 새 글꼴 21종이 안 보인다(`jasu`는 마스크 칠을 걸었을 때) | 자소판 서버가 `Access-Control-Allow-Origin` 헤더로 페이지의 출처를 허용하는지 확인한다. [setup.md](setup.md)의 ‘인터넷이 막힌 곳’을 본다 |
| 내 컴퓨터에서 파일로 연 페이지(`file://`)에서 `crayon`·`pilgi`·`dunggeun`·`butgeul`과 0.1.8의 새 글꼴 21종만 안 보인다(Chrome·Safari — `jasu`는 페이지가 마스크 칠을 걸었을 때) | 마스크 그림은 출처가 있어야 쓰는데 `file://`에는 출처가 없다. 정적 서버로 연다(`npx serve`, `python3 -m http.server`). 파일로 꼭 열어야 하면 바탕 요소에 `style="--fy-sprite-paint: image"`(자소판 그림 그대로 칠한다 — 글자 색은 바뀌지 않는다). Firefox는 그린다 |
| Mac의 Firefox에서 인쇄하거나 PDF로 저장하니 글자 색이 거의 검은색으로 바뀌거나 `crayon`·`chalk`·`dojang` 글자가 빈칸이다 | Mac의 Firefox는 CSS 마스크와 필터를 종이에 그리지 못한다. 마스크로 칠하는 글꼴(`pilgi`·`dunggeun`·`butgeul`과 0.1.8의 새 글꼴 21종)은 인쇄할 때만 자소판의 색으로 찍히고, 그림 안에 필터가 있는 세 글꼴은 빈칸이다. 색이 중요하면 Chrome이나 Safari에서 인쇄한다 |
| 0.1.7까지의 판에서, Mac의 Safari·Firefox로 인쇄하니 `crayon`·`pilgi`·`dunggeun`·`butgeul` 글자가 색칠된 네모나 빈칸이다 | 그 뒤의 판에서 고쳤다. 판을 올리거나, Chrome에서 인쇄하거나, 인쇄할 페이지의 바탕 요소에 `style="--fy-sprite-paint: image"`를 준다(글자 색 대신 자소판의 색으로 나온다) |
| Firefox에서 인쇄하니 네온·글리치·외곽선 꾸밈(`kku-look-*`와 같은 이름의 글꼴)의 한글이 빛과 테두리 없이 짙은 색으로 꽉 차 있다. 기기 글꼴로 그린 네온·도면 글자도 속이 차 있다 | 정상. Mac의 Firefox는 빛과 테두리를 그리는 CSS 필터를 종이에 찍지 못하고 옅은 외곽선은 흰 종이에서 보이지 않아, 이 브라우저의 인쇄에서만 읽히는 어두운 글자로 바꾼다. 기기 글꼴로 그린 외곽선·글리치 글자는 화면의 선과 색 어긋남이 남고, 획으로 그린 도면 글자는 파랗게 찍힌다. 다른 색으로 찍으려면 페이지 CSS에 `@media print { .kku-look-neon { color: #b0007a } }`처럼 적는다. 화면처럼 찍으려면 Chrome에서 인쇄한다 |
| 일부만 잘라도 앞뒤 글이 사라지거나 붙여넣은 내용이 다르다 | 0.1.7에서 `Intl.Segmenter`가 없으면 분해한 글을 잘라낼 때 범위가 어긋날 수 있다. 그림자 루트의 두 요소에 걸친 서식 복사는 분절 기능이 있어도 주의한다. [원문 입력 칸과 미리보기](setup.md#읽기복사-접근성)를 나누고 원문에서 복사한다. |
| 두 제목을 복사했더니 한쪽만 붙는다 | 본문과 안쪽 창이 각각 제목을 그렸는지 본다. 새 요소에 원문을 넣어 한 창에서 모두 그린다. 서로 다른 그림자 트리에 걸친 부분 선택은 실제로 선택된 범위를 확인하고 [원문에서 편집](setup.md#입력으로-제목-바꾸기)한다. |
| 잘라내기 뒤에도 글이 남는다 | 0.1.9는 지울 경계가 분명하지 않거나 `text` 속성과 실제 원문이 다를 때 삭제를 멈춘다. 선택 제외 요소가 섞였는지도 본다. 원문 입력 칸에서 고친다. |
| 그린 글자를 끌어도 골라지지 않는다 | 런타임이 그 페이지에서 돌지 않았다 — 스크립트 없이 저장한 정적 HTML이면 정상이다(골라 복사하면 원문만 나온다). 아니면 페이지 CSS가 바탕 요소나 그 조상에 `user-select: none`을 주지 않았는지 본다 |
| 복사하면 자모 조각(`ᄒ`·`ᅡ`·`ᆫ`)이 줄바꿈과 섞여 나온다 | 페이지의 다른 복사 처리기가 먼저 `getSelection().toString()`으로 클립보드를 채웠다. 그 처리기를 지우거나, 원문은 `FontKku.sourceRange(요소, 범위)`로 읽는다 — [styling.md](https://font.tty.link/lib/skill/styling.md)의 "고르기와 복사" |
| 첫 화면 제목이 보통 글씨로 보이거나 잠깐 비었다가 바뀐다 | 정상. 기본 CSS가 오기 전에는 원문이 제자리에 보이고, 온 뒤에는 `data-fonts`의 글꼴을 받는 동안(최대 3초) 가려 둔다. 보통 글씨로 계속 남으면 `font-kku.css`를 받지 못한 것이다. 콘솔을 본다 |
| 긴 제목을 자르려는데 `line-clamp`가 듣지 않거나, 잘린 자리에 `…`이 없거나 글자 위에 겹친다 | 폰꾸 제목은 `line-clamp`나 `text-overflow`로 자르지 않는다. 잘리더라도 `…`이 글자 위에 겹치거나 다음 줄의 윗부분이 남을 때가 많다. 제목을 줄이거나 줄을 바꾸게 둔다. 목록처럼 꼭 잘라야 하는 곳은 폰꾸를 쓰지 않고 보통 글로 둔다 |

## 미리보기 화면에서 안 보일 때

대화형 AI의 미리보기(캔버스·아티팩트)나 온라인 편집기는 바깥 주소의 스크립트·스타일시트를 막기도 한다. 폰꾸 런타임은 스크립트를 받은 뒤 같은 주소에서 CSS(`<link rel="stylesheet">`)와 글꼴 파일을 더 받으므로, 스크립트만 열려 있고 스타일시트가 막혀 있으면 자모가 흩어진 채 보인다.

- HTML 파일로 저장해 브라우저에서 직접 열면 대개 해결된다.
- 결과를 낼 때 "미리보기에서 안 보이면 파일로 저장해 브라우저에서 여세요"를 덧붙인다.

## 확인 순서

1. 콘솔 경고("was not found", "failed to load font stylesheet")를 본다.
2. 바탕 요소에 `data-fy-font`가 붙었는지 본다 — 붙었으면 런타임은 돌았다. 배치·재료·디자인은 `data-fy-layout`(세벌식이면 `sebul-cases-v1`, 직결식이면 `sebul-fixed-v1`)·`data-fy-face`·`data-fy-design-status`, 한 번에 보려면 `FontKku.fontInfo(host)`.
3. 모바일 폭 360px에서 제목이 넘치지 않는지 본다.
