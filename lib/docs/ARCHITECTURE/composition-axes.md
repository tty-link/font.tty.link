# 조합 체계 — 여섯 축과 테마

> 상태: 현행 · 관련 결정: [ADR-017](../ADR/ADR-017-composition-axes-and-themes.md), [ADR-030](../ADR/ADR-030-one-engine-glyph-shapes.md)
> Scope: 글꼴·꾸밈·변주·움직임·상호작용·바탕 여섯 축, 테마, 정본 `spec/themes.json`과 생성물, 확장 세 파일(`font-kku-looks.css`·`font-kku-motion.css`·`font-kku-fx.js`)의 구조와 경계

## 목표

한글 한 줄의 모양을 서로 독립인 여섯 가지 선택으로 나눈다. 그래서 축마다 하나씩 고르면 조합이 되고, 자주 쓰는 조합에는 이름(테마)을 붙인다. 결정과 대안은 [ADR-017](../ADR/ADR-017-composition-axes-and-themes.md)에 있다. 이 문서는 구조와 쓰는 법이다.

이전에는 글꼴 18종이 한 목록이었다. 그중 대부분이 기반 글꼴에 칠을 얹은 파생 글꼴이었고, 칠을 다른 뼈대에 쓰려면 글꼴을 하나 더 만들어야 했다.

## Related Documents
- ADR: [ADR-017 조합 체계](../ADR/ADR-017-composition-axes-and-themes.md), [ADR-010 파생 글꼴](../ADR/ADR-010-derived-fonts-and-script-loader.md), [ADR-014 마스크 칠](../ADR/ADR-014-sprite-mask-paint.md), [ADR-016 씨앗 반응 글꼴](../ADR/ADR-016-seed-aware-fonts.md)
- Architecture: [글꼴 모양·재료·디자인](./shape-material-design.md)(글꼴 축의 안쪽), [스타일 글꼴 체계](./style-profile-system.md), [움직임과 변주](./animation-and-variation.md), [그림 자소 글꼴](./image-sprite-fonts.md)
- Demo: [글꼴 — 테마 갤러리와 조합기](https://font.tty.link/fonts.html), [움직임](https://font.tty.link/effects.html)

## 여섯 축

| 축 | 정하는 것 | 쓰는 법 | 원천 | 목록 |
| --- | --- | --- | --- | --- |
| 글꼴 | 글꼴 모양(자모를 놓는 자리·크기) + 재료·획 표현 | `font="gothic"` | `profiles/*.css` | `spec/themes.json` `fonts` |
| 꾸밈 | 칠 — 색·외곽선·그림자, 자모 역할별 | `class="kku-look-neon"` | `font-kku-looks.css` | `looks` |
| 변주 | 씨앗만큼 자모마다 조금씩 | `seed="auto" jamo-seeds class="kku-vary-tilt"` | `font-kku-looks.css` | `variations` |
| 움직임 | 애니메이션 — 글자 또는 자모 단위 | `animate="wave"` | `font-kku.css`(글자) · `font-kku-motion.css`(자모) | `motions` |
| 상호작용 | 입력 반응 | `data-kku-fx="magnet"` · `FontKkuFx.magnet(host)` | `font-kku-fx.js` | `interactions` |
| 바탕 | 꾸밈이 사는 배경 | 페이지 배경 | — | `tones` |

축은 따로 고를 수 있다. 같은 자모에서 여러 축이 `translate`·`color`·`opacity`를 지정하면 화면에 보이는 값은 달라진다. 예를 들어 `wave`가 도는 동안에는 `bob`의 들썩임이 가려진다. [함께 쓸 때의 확인 순서](animation-and-variation.md#조합)를 본다.

| 축 | 손대는 것 |
| --- | --- |
| 글꼴 | 자리·크기·회전(레벨 변수), 자소판 |
| 꾸밈 | 칠 속성(`color`, `-webkit-text-*`, `text-shadow`, `paint-order`), 그림 자소의 마스크 칠과 글자 `filter` |
| 변주 | 페이지 레벨 보정 `--fy-rotate`, 개별 속성 `translate`, `filter`, `opacity` |
| 움직임 | `animation` — 글자 노드의 transform, 자모 노드의 `translate`·`rotate`·`opacity`·`color` |
| 상호작용 | 자모 노드의 인라인 `translate`·`rotate`, 바탕 요소의 `seed`, 다시 그리기 |

### 글꼴 — 글꼴 모양 × 재료·획 표현

글꼴 축의 안쪽(모양·재료·디자인·짓는 방식)은 [글꼴 모양·재료·디자인](./shape-material-design.md)이 다룬다. 이 절은 기본 제공 글꼴을 무리로 나눠 보인다. 이름과 검색어는 `spec/themes.json`의 `fonts`와 `lineup`에서 확인한다. `spec/fonts.json`에는 꾸밈 바로가기도 글꼴 ID로 들어간다. 예전 이름 '짜임 × 획'의 '짜임'은 지금 '글꼴 모양'이다(ADR-030 §1).

| 무리 | 글꼴 | 글꼴 모양 | 재료·획 |
| --- | --- | --- | --- |
| 세벌·고딕 계열 | `sebul` 포스터 세벌, `gothic` 네모 고딕, `malang` 기우뚱 (글꼴을 밝히지 않으면 `sebul`을 세벌식 모양 `sebul-cases-v1`으로, `jikgyeol`은 직결식 모양 `sebul-fixed-v1`) | `sebul` 자기 모양(탈네모 세벌꼴, 네모꼴 모델) / `gothic` 네모꼴 / `sebul` 모양 + 자리별 기울기 | 원소 — CSS 선·원(ADR-024). 페이지 `--fy-face: device`면 기기 한글 글꼴 |
| 그림 자소 | `sprite-system` 곧은 획 자소판, `pilgi` 기운 손글씨, `dunggeun` 둥근 펜, `butgeul` 붓펜 | 그림 자소 실측(6행 93칸) | 곧은 · 필기 · 둥근 · 붓 (획 뼈대) |
| 획 표현 | `pixel` 모눈 도트, `dojang` 붉은 도장, `chalk` 칠판 분필, `crayon` 색색 크레용, `jasu` 한 땀 자수 | 그림 자소 실측 | 곧은 획 + `dot`·`stamp`·`chalk`·`crayon`·`stitch` |
| 제목용 | `chaekgalpi` 책갈피부터 `dujul` 두 줄 레코드까지 열여덟 종([명단과 크기](../../skill/fonts.md)). 0.1.7 뒤에 더했다 | 그림 자소 실측 | 마스크가 `color`를 받아 획 안을 채운다. 글꼴별로 뼈대와 장식을 대조한다 |
| 작은 글씨와 간판 | `bareun` 바른 고딕, `madang` 너른 마당, `munjang` 문장 부리 | 그림 자소 실측 | 한 색으로 칠하는 자소판. 너른 마당은 1.19em 폭을 쓴다 |
| 출발용 | `sprite-example` | 배치 기본값 | 곧은 획 |

0.1.8의 글꼴 ID는 꾸러미 여덟을 포함해 43개다. 글꼴 생략을 뜻하는 `auto`는 별도 글꼴로 등록하지 않는다. ‘모두 보기’에 기본 세벌식까지 함께 나오면 44칸이다. 새 글꼴 21종의 `spec/themes.json` 안 `fonts.<id>.sampleSize`는 16~112 사이의 짝수 px다. 항목이 없어도 된다. 작업실은 이 값을 안내에 쓰고 사이트는 선택한 글꼴의 크기를 두 견본에 함께 적용할 때 쓴다. 일반 페이지의 기본 크기나 글꼴 파일의 치수를 바꾸지 않는다.

**세는 기준**은 화면에 따라 다르다. `spec/fonts.json`의 `fonts`는 등록한 ID를 센다. 사이트 [시험대의 인쇄 준비](../../skill/examples.md#글꼴-시험대를-인쇄할-때)는 `spec/themes.json`의 `fonts`에 있는 줄을 센다. 기존 글꼴에 칠을 더한 꾸러미 여덟과 기본 세벌식, 그림 세트가 여기에서는 빠진다.

| 설치한 꾸러미 | 등록한 ID | 기본 세벌식까지 비교할 때 | 시험대에서 준비할 글꼴 |
| --- | ---: | ---: | ---: |
| 0.1.7 | 22 | 23 | 14 |
| 0.1.8·0.1.9 | 43 | 44 | 35 |

그림 자소의 획은 `scripts/build_jamo_svg.js`에서 **획 뼈대**(`SKELETONS`)와 **획 표현**(`TEXTURES`)의 두 차원이다. 어느 뼈대에나 어느 표현이든 `STYLES` 한 줄로 붙고, 배포하는 조합만 글꼴이 된다.

명조(`myeongjo`)는 기기 명조 글꼴을 재료로 고딕 짜임에 얹는 안을 검토했으나 배포하지 않았다. AppleMyungjo에서 겹침 감사 15% 초과 쌍이 206개 나왔고(최대 혹·촉 ㅗ×받침 53.5%), 다른 기기의 명조 글꼴은 치수가 달라 한 배치로 맞출 수 없다. 명조는 명조 기준 글꼴 하나에 자리별로 다시 교정해야 한다.

### 꾸밈 — `kku-look-*`

꾸밈 12종:
- 꾸러미 글꼴 여덟에서 옮긴 것(`from`): `neon` `sticker` `geumbak` `glitch` `retro` `saekdong` `riso` `blueprint`
- 정본에 적은 칠(`paint`): `outline` 외곽선, `pastel` 파스텔, `shadow` 입체, `inju` 인주
- 속 빈 꾸밈(`"hollow": true` — `neon`·`blueprint`·`outline`)은 기기 글꼴에서 글자 외곽선으로 속이 빈다. 그림 자소 글꼴에서는 외곽선 색으로 꽉 채운다(자소판 모양 안에서 색만 바뀐다) — 다만 `outline`은 정본 `sprite.rim`·`sprite.core`로 옅은 속 칠에 글자 단위 테두리(반투명 질감은 먼저 속 색으로 채운 뒤 테 그림자 넷, 화면 1.1px 이상)를 두른다(2026-10-13). 원소·SVG 재료에서는 꾸밈의 `element` 구간대로 옅은 속 칠(`core`)에 자모 하나의 바깥 윤곽(`rim` — 자모 노드 그림자 넷)을 두른다. `outline`은 고른 선 폭 `--kku-look-stroke`(0.04em)와 옅은 채움을 쓴다.
- 원소·SVG 재료의 빛·그림자는 자모마다(`element.glow`, 역할별 가능 — 자모 노드 `--fy-font-glow`)이고 한글 글자의 글자 단위 filter는 `element.glyphFilter`로 바꾼다. 역할 칠은 `element.paint`(불투명 잉크 + 자모 투명도).
- Firefox로 인쇄하면 코어가 필터를 뗀다. macOS의 Firefox는 필터가 걸린 글자를 종이에 그리지 않기 때문이다. 테두리와 빛으로 보이던 `neon`·`glitch`·`outline`은 거의 흰 글자만 남으므로, 정본에 `print`를 적은 이 세 꾸밈은 Firefox 인쇄에서만 속까지 글자 색으로 칠한다. 꾸밈이 밝은 색을 주는 `neon`·`glitch`는 그린 글자를 `print.ink`(#616161)로 찍는다. 흰 종이에서 6:1, 배경 그래픽까지 찍은 어두운 바탕에서 3:1이 남는 회색이다. 기기 글꼴 글자는 배경 그래픽을 끈 인쇄에서 Firefox가 채움을 스스로 어둡게 하지만 외곽선 색은 그대로 두므로, 외곽선 색이 따로인 속 빈 꾸밈(`neon`·`blueprint`)은 `print`가 없어도 채운 글자로 찍고 외곽선은 채움 뒤에 둔다. 배경 그래픽을 켜고 흰 바탕에 찍으면 이 글자는 화면에서처럼 옅다. 꾸러미 글꼴 `neon`·`glitch`·`blueprint`도 같다. 페이지가 바탕 요소나 자모에 준 색은 그대로 이긴다. 꾸밈을 건 자소판 글꼴은 마스크 칠이라 이 규칙을 쓰지 않는다. Mac의 Firefox 인쇄에서는 꾸밈의 색 없이 자소판의 색으로 찍힌다([인쇄](image-sprite-fonts.md)).

이 절의 '기기 글꼴'은 글꼴 글자 재료(`device`) 또는 표준 잉크 상자를 밝히지 않은 CSS 글꼴, 곧 기기·웹 글꼴의 글자를 그대로 그리는 바탕 요소를 말한다. 아래 선택자는 줄여 적었다(정본 `font-kku-looks.css`).

```text
:where(.kku-look-X)                         초기화 — 글자색 상속, 그림자 끔, 채움·외곽선 = currentColor,
                                            --fy-sprite-paint: mask, hostVars(--fy-font-stroke)
:where(.kku-look-X) [part~="jamo"]          자모 칠을 상속으로 되돌림(글꼴의 역할 색을 지운다)
:where(.kku-look-X:not([data-fy-material], [data-fy-face="element"], [data-fy-face="svg"])) …   기기 글꼴: 칠 전부
:where(.kku-look-X[data-fy-material]) …         그림·벡터 자소: color만(속 빈 꾸밈은 외곽선 색으로)
:where(.kku-look-X[data-fy-material]) [part="glyph"]   그림자 → drop-shadow (sprite.glyphFilter)
:where(.kku-look-X:is([data-fy-face="element"], [data-fy-face="svg"])) …   element 구간: 속 칠·테두리(rim)·자모 빛(--fy-font-glow)·한글 글자 filter
:where(.kku-look-X:is([data-fy-layout="sebul-cases-v1"], …)) :is([part~="choseong"], …)   속 빈 꾸밈의 선 폭(고정 글꼴 모양의 기기 글꼴, 모양 값 획 보정 대신)
:where(:is(…looks…):is([data-fy-font=…]))   외곽선 폭 되돌리기 — 글꼴이 선언한 --fy-font-stroke
@supports (-moz-appearance: none) … @media print   print를 적은 꾸밈: 속 칠 = currentColor, 그린 글자 색 = print.ink. 외곽선 색이 따로인 속 빈 꾸밈: 글자 채움 = currentColor, 외곽선은 그 뒤
```

- 씨앗 조건(`[data-fy-jamo-seeds="true"]`)이 있는 칠(스티커·글리치의 씨앗 색)은 그 조건을 그대로 단다.
- 그림 자소의 마스크 칠은 런타임이 그릴 때 바탕 요소의 `--fy-sprite-paint`를 읽어 켠다. 그래서 그린 뒤에 `kku-look-*` 클래스를 붙이거나 떼면 `FontKku.refresh(host)`로 다시 그린다. 기기 글꼴은 다시 그리지 않아도 된다.
- 꾸러미 글꼴과 조합의 칠을 대조할 때는 **재료도 맞춘다**. `font="neon"`은 기기 글자에 칠한다. `font="sebul" class="kku-look-neon"`은 원소 획에 칠하므로 속 칠과 빛을 내는 방법이 다르다. 같은 기기 글자에 칠하려면 두 번째 쪽에 `style="--fy-face: device"`를 추가하고 꾸밈 CSS도 읽는다. 기기에 한글 글꼴이 없을 때는 원소 획에 칠하는 조합을 쓴다.

### 변주 — `kku-vary-*`

| 클래스 | 하는 일 | 식 |
| --- | --- | --- |
| `kku-vary-tilt` | 세로 모음 옆 초성이 기운다. 받침 없는 `tlo`는 시계 방향 0–6°, `tlc`는 ±1.5°. 기우뚱(`malang`)은 이미 기울어 제외 | `--fy-rotate: seed × 6deg` / `(seed − 0.5) × 3deg` |
| `kku-vary-bob` | 초성·head는 위로, 받침은 아래로, 세로 모음은 위아래 | `translate` 초성 0–0.05em, 받침 0–0.04em, 세로 모음 ±0.012em |
| `kku-vary-weight` | 자모마다 획 굵기가 다르다(그림 자소 글꼴을 뺀 글꼴. 원소 획과 그림 세트에는 `--fy-element-weight`로 준다) | `--fy-stroke: max(0, 획 폭 + (seed − 0.3) × 0.03em)` — 기우뚱의 좁은 자리(셊 15.4%) 때문에 0.04em에서 낮췄다. 획 폭은 외곽선 꾸밈의 `--kku-look-stroke`, 없으면 글꼴의 slot·역할·폰트 레벨 획 폭 |
| `kku-vary-width` | 초성·받침(겹받침 왼쪽 조각)이 좁아진다 | `--fy-scale-x: 1 − seed × 0.1` |
| `kku-vary-hue` | 자모마다 색조가 돈다 | `filter: hue-rotate(±45°)`, 그림 자소는 `--fy-sprite-filter` |
| `kku-vary-ink` | 자모마다 진하기가 다르다 | `opacity: 0.6 + seed × 0.4` |
| `kku-vary-hoek` | 개별 획이 있는 벡터 자소에서 획마다 기울기와 위치가 바뀐다 | `--fy-stroke-depth: stroke`를 켜고 `--fy-hoek-rotate`와 `--fy-hoek-dx`·`-dy`를 자모 씨앗값과 획 순번으로 계산 |

- 자모 씨앗값이 있어야 변주가 보인다. `kku-vary-hoek`은 씨앗이 없어도 벡터 자소를 획으로 나눌 수 있다. 이때는 기울기와 이동이 원래 값이다. [획을 고르는 법](animation-and-variation.md#조합)과 `font-kku-looks.css`를 함께 본다.
- 기하 변주(tilt·bob·weight·width)는 `tests/overlap-policy.json` `variations`가 조합 체계 글꼴 전부(starter 제외)에 함께 걸고 씨앗마다 잰다.
- 크기 변주는 두지 않는다. 자모 변형의 기준점이 상자 왼쪽 위라서, 줄여도 잉크가 이웃 쪽으로 끌린다.

### 움직임 — `animate`

| 단위 | 이름 | 원천 |
| --- | --- | --- |
| 글자 | `rise` `fade` `stagger` `bounce` `wiggle` `drift` | `font-kku.css` |
| 자모 | `assemble` `drop` `wave` `flicker` `cycle` `shine` `scroll-assemble` | `font-kku-motion.css` (`@layer font-kku.motion`) |
| 획 | `draw` — 획 깊이(ADR-018)로 벡터 자소를 쪼개 획순대로 긋는다 | `font-kku-motion.css` |

자세한 계약은 [움직임과 변주](./animation-and-variation.md)에 있다.

### 상호작용 — `FontKkuFx`

`type`(두벌식 타자) · `scatter`(흩어졌다 모이기) · `magnet`(커서 자석) · `shuffle`(씨앗 섞기) · `replay` · `bind`/`unbind`. 선언형은 `data-kku-fx="…"`이다. 타입은 `font-kku-fx.d.ts`에 있다.

## 레이어 순서

```text
font-kku.font < font-kku.jamo < font-kku.context < font-kku.shape < font-kku.tune < font-kku.look < font-kku.motion < (레이어 밖) 페이지 CSS
코어 font-kku.css의 소비 규칙은 레이어 밖이지만 변수로만 자모 자리를 정하므로 칠과 다투지 않는다
```

- `font-kku.shape`·`font-kku.tune`은 코어 `font-kku.css`가 둘째 순서 문으로 더하는 글꼴 모양 계층이다(ADR-030 §2). 고정 글꼴 모양의 모양 값과 손 보정이 산다. 위 차례는 코어를 먼저 불러오는 보통의 경우다.
- `font-kku-looks.css`와 `font-kku-motion.css`는 글꼴 세 계층에 자기 계층을 붙인 순서 문을 되풀이한다. 이 계층의 일반 선언은 글꼴, 꾸밈, 움직임, 레이어 밖 페이지 CSS 순으로 뒤의 값이 앞선다. 애니메이션이 진행되는 속성이나 효과가 관리하는 인라인 값은 따로 확인한다.
- `wave`를 유지하면서 자모별 기울기도 보이게 하려면 이동량을 바꾸는 `bob` 대신 기울기를 주는 `tilt`를 시험한다. 고른 글꼴과 문구에 기울기를 받는 자리가 있어야 한다.

## 정본과 생성물

```text
spec/themes.json ──scripts/build_looks.js──┬─> font-kku-looks.css   (꾸밈 `kku-look-*`·변주 `kku-vary-*`)
profiles/<꾸러미>.css 꾸밈 구간 ──────────┘└─> authoring/themes-data.js  (window.FontKkuThemes, recipes)
```

`scripts/build_looks.js`는 꾸밈의 재료별 규칙에서 같은 선언을 바로 이어서 내는 경우에만 선택자를 쉼표로 잇는다. 명시도는 각 선택자가 본래 가진 값을 쓴다. 예를 들어 ‘스티커’가 혼합 재료의 자모에 추가하는 그림자는 다른 선언이므로 따로 남긴다. 적용할 규칙을 찾을 때 CSSOM의 규칙 번호나 규칙 수에 의존하지 않는다.

`npm run verify:fast`가 `build_looks.js --check`로 다음 항목을 대조한다.
- 생성물이 최신인가.
- `spec/fonts.json`의 모든 글꼴이 글꼴 축(`fonts`)이나 테마의 `shortcut`에 있는가.
- 테마가 가리키는 축 값이 모두 있는가.
- 꾸러미 테마가 글꼴 하나만으로 된 조합인가.
- 움직임 이름이 `font-kku.css`나 `font-kku-motion.css`에 훅으로 있는가.
- 변주 목록이 생성기의 클래스와 같은가.

`authoring/themes-data.js`의 `recipes`에는 테마마다 글꼴, 클래스, 씨앗(`seed`·`jamoSeeds`), `animate`, `fx`, 필요한 확장(`addons`), 바탕이 있다. 획 단위 조작이 필요한 ‘획순 공책’(`hoek-note`)은 글꼴 표의 `jamoSet`도 받는다. `data-jamo-sets="sprite-system"`을 스크립트에, `jamo-set="sprite-system"`을 바탕 요소에 지정한다. 사이트의 테마 갤러리·조합기·코드 복사는 이 조합법을 쓴다.

## 쓰는 법

```html
<script src="font-kku.js" data-fonts="sebul crayon" data-addons="looks motion fx"></script>

<!-- 테마 neon-sign -->
<font-kku font="sebul" class="kku-look-neon" animate="flicker">을지로 네온</font-kku>

<!-- 테마 crayon-diary + 섞기 -->
<font-kku font="crayon" seed="auto" jamo-seeds class="kku-vary-tilt kku-vary-bob kku-vary-hue"
          data-kku-fx="shuffle">참 잘했어요</font-kku>
```

- `data-addons`의 `looks`·`motion`은 CSS를 `loadFont`로 붙이고, `fx`는 순서 있는 스크립트로 붙인다. 파서를 막지 않으므로 인라인 코드는 `load` 뒤에 `FontKkuFx`를 부른다.
- 번들러: `@tty.link/font-kku/font-kku-looks.css`, `@tty.link/font-kku/font-kku-motion.css`, `@tty.link/font-kku/fx`, `@tty.link/font-kku/spec/themes.json`.

## 새 축 값을 더할 때

| 더할 것 | 하는 일 |
| --- | --- |
| 새 칠 | `looks`에 `paint`를 더하고 `node scripts/build_looks.js --write` |
| 새 기하·자소판 | 파생 글꼴([ADR-010](../ADR/ADR-010-derived-fonts-and-script-loader.md))을 만든 뒤 `fonts`와 `tests/overlap-policy.json`(`fonts`, `variations.fonts`)에 넣는다 |
| 새 자모 움직임 | `font-kku-motion.css`에 `[data-fy-animate="<이름>"]` 훅(개별 transform 속성, reduced-motion 가드)을 더하고 `motions`에 `source: "motion"`으로 등록한다 |
| 새 테마 | `themes`에 축 값을 적는다. 꾸러미 글꼴과 같은 모양이면 `shortcut`을 단다 |

## 한계

- 그림 자소에서는 마스크의 색과 글자 단위 그림자를 본다. `outline`은 글자 단위 테두리도 쓴다. 속 빈 관을 그리는 기기 글자와 같은 테두리가 나오리라 기대하지 않는다.
- 기울기·들썩임·굵기·너비는 [겹침 감사](../../TESTING.md#font-authoring-checks)에서 함께 잰다. 벡터 전용 획 흔들림은 이 감사에서 빠진다. 눈에 띄는 무작위는 칠(색조·농담)과 씨앗 반응 글꼴이 낸다.
- 조합 확장은 첫 공개판에 포함됐다. 이후 추가한 글꼴과 테마는 사용하는 꾸러미의 `spec/themes.json`에서 확인한다.

## Change Log
- 2026-12-29에 꾸밈 CSS에서 재료별 선택자를 묶는 조건을 적었다.
- 2026-12-27에 꾸러미와 조합에서 같은 칠을 비교하는 재료 조건, 벡터 획 변주와 움직임이 가리는 속성을 보완했다.
- 2026-12-26에 글꼴 묶음과 화면의 표시 이름을 `spec/themes.json`에 맞췄다.
- 2026-10-31: 머리말을 공통 형식으로. 글꼴 축을 '짜임 × 획'에서 '글꼴 모양 + 재료·획 표현'으로(ADR-030 §1, 용어집), 레이어 차례에 `font-kku.shape`·`font-kku.tune` 추가, 꾸밈 선택자를 재료 축(`data-fy-face`) 기준으로 고침(PLAN-DOCS-001)
