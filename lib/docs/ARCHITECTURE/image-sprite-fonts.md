# 그림 자소 글꼴

> 상태: 현행 · 관련 결정: [ADR-011](../ADR/ADR-011-svg-jamo-sheets.md), [ADR-013](../ADR/ADR-013-vector-jamo.md), [ADR-014](../ADR/ADR-014-sprite-mask-paint.md), [ADR-015](../ADR/ADR-015-font-file-export.md)
> Scope: 그림 자소를 활용한 글꼴 저작 경로

## 목표

`font-kku`의 글꼴 저작 경로는 두 갈래다.

1. **CSS 글꼴**(`--fy-material: system`) — 위치·크기·변형을 `--fy-*` 변수로 주고, 자모는 재료로 그린다. 기본 제공 `sebul`·`gothic`·`malang`·`jikgyeol`은 원소 재료(획을 CSS 상자로)가 기본이고, 기기 한글 글꼴의 낱자(`device`)나 칸 계약 그림 세트(`svg`)로도 그린다([ADR-024](../ADR/ADR-024-hangul-principle-rendering.md), [글꼴 모양·재료·디자인](./shape-material-design.md#재료)).
2. **그림 자소 글꼴** — 자음·모음 그림을 한 장(자소판, SVG 또는 PNG)에 늘어놓고, 코어 CSS가 각 자소 노드에 해당 칸을 배경 그림이나 마스크로 칠한다. 글꼴은 `--fy-sprite-*`로 판과 행, 칠을 고르고 자리·배율·간격 변수로 칸을 배치한다.

이 문서는 두 번째 경로의 설계 계약을 정의한다. 그림 자소판 재료는 표준 잉크 상자·글꼴 모양·디자인을 받지 않는다 — 자소판 칸은 음절 1em 상자라 좌표 틀이 다르다([ADR-030](../ADR/ADR-030-one-engine-glyph-shapes.md) §1). 칸 계약 그림 세트(`svg` 재료)는 CSS 글꼴 쪽 재료이고, 아래 '벡터 자소' 절이 둘의 관계를 다룬다.

## Related Documents
- Architecture: [브라우저 런타임 설계](./browser-runtime-design.md)
- Architecture: [스타일 글꼴 체계](./style-profile-system.md)
- Architecture: [움직임과 변주](./animation-and-variation.md)

## 왜 별도 경로가 필요한가

- **한글 글꼴이 없는 환경 대응.** 임베디드 기기, 독자 OS, 한글 기본 글꼴이 빠진 브라우저에서도 필요한 낱자가 모두 든 자소판과 그에 맞는 나누기·배치를 쓰면 현대 한글 음절을 그릴 수 있다. 칸이 없는 낱자, 머리 음절과 비한글은 기기 글꼴에 의존할 수 있다.
- **칸을 다시 쓰는 구성.** 두 줄 자소판 견본은 자음 19개와 모음 21개를 그리고 겹받침을 나눈다. 같은 자음은 초성과 종성에 같은 칸을 쓴다. 곧은 획 자소판은 종성·겹받침과 이웃 글자 모양에 맞는 별도 칸을 더 둔다.
- **벡터 바깥의 표현.** 픽셀 아트, 손글씨 스캔, 스티커, 사진 콜라주 등 **자소 형태를 벗어난 디자인**까지 허용한다. 자소 자리를 그림·아이콘·사물로 자유롭게 바꿀 수 있다.

## 런타임 계약

아래는 [쓰는 계약과 제작 계약](./public-surface.md)을 함께 본 것이다. 자모 노드(`[part~="jamo"]`)의 역할과 자소판의 열은 서로 다른 표에서 찾는다.

| 속성 | 값 예시 | 용도 |
| --- | --- | --- |
| `data-jamo` | `ᄀ`, `ᅡ`, `ᆼ` 또는 `고` | 조합형 자모 또는 `syllable` 깊이의 머리 음절 |
| `data-jamo-role` | `choseong` / `jungseong` / `jongseong` / `head` | 초성·중성·종성·머리 음절 |
| `data-jamo-index` | `0` ~ `18` / `0` ~ `20` / `1` ~ `27` | 초성·중성·종성 표 안의 정수 인덱스. 머리 음절에는 없다. |
| `--fy-jamo-index` | (동일 값의 CSS 변수) | 기존 역할 기반 CSS 계산용 |
| `data-sprite-jamo` | `ㄱ`, `ㅏ`, `ㅇ` | 자소판에서 찾을 호환 자모 |
| `data-sprite-jamo-kind` | `consonant` / `vowel` / `coda-cluster` | 자소판 행 분기 (`coda-cluster` = `coda-depth: whole`의 통짜 겹받침 11종) |
| `data-sprite-jamo-index` | 자음 `0` ~ `18`, 모음 `0` ~ `20`, 겹받침 `0` ~ `10` | 종류(kind)별 행 안의 열 인덱스 |
| `--fy-sprite-jamo-index` | (동일 값의 CSS 변수) | 코어 그림 자소 재료 규칙의 열 계산용 |
| `data-fy-role` | `head`, `choseong`, `jung-main`, `jung-base`, `jung-tail`, `jong-main`, `jong-left`, `jong-right` | 세분화된 그리기 역할 |
| `data-fy-pos` | `tlo`, `tlc`, `ml`, `bbrs` 등 | 배치 자리 토큰 |

글꼴의 `--fy-material: sprite`가 적용되면 바탕 요소에 `data-fy-material="sprite"`와 `data-fy-sprite-kinds`가 붙는다. [벡터 자소](#벡터-자소--자모마다-svg-하나-jamo-set)를 쓰면 재료 표시가 `vector`로 바뀌며, 세트에 없는 칸은 원래 자소판에서 찾는다. 자소 노드의 `data-sprite-jamo*`만으로는 어느 재료로 그렸는지 알 수 없다.

### 같은 글자를 몇 칸으로 그리나

페이지에서 나누기를 덮어쓰지 않은 경우다. 바탕 요소의 `data-fy-vowel-depth`와 `data-fy-coda-depth`를 먼저 확인한다.

| 글꼴 | 모음 / 받침 | ‘광’에 쓰는 칸 | ‘값’에 쓰는 칸 |
| --- | --- | --- | --- |
| [두 줄 자소판 견본](../../profiles/sprite-example.css) | `split` / `split` | ㄱ · ㅗ · ㅏ · ㅇ | ㄱ · ㅏ · ㅂ · ㅅ |
| [곧은 획 자소판](../../profiles/sprite-system.css)과 그 파생 글꼴 | `whole` / `whole` (`--fy-font-jamo-depth: composite`) | ㄱ · ㅘ · ㅇ | ㄱ · ㅏ · ㅄ |

‘광’의 마지막 `ᆼ`은 종성 표에서 `data-jamo-index="21"`이고 자소판에서는 자음 ㅇ의 `data-sprite-jamo-index="11"`이다. ‘값’의 통짜 `ᆹ`은 종성 표의 18번, 자소판의 `coda-cluster` 10번이다. 코어 CSS는 `--fy-sprite-jamo-index`로 열을 찾고 글꼴 CSS가 고른 `--fy-sprite-row`로 행을 찾는다.

네모꼴 자소판에서 모음을 나누면 런타임은 나눈 대로 그리고 `data-fy-composition-status`에 `COMPOSITION_SPLIT_UNSUPPORTED`를 남긴다. 조각을 통짜 모음 자리에 맞추는 보정이 없어 앞 조각이 초성과 겹칠 수 있다. 두 줄 견본은 기본 모음 깊이가 `split`이므로 합자모음이 없는 문구에도 이 표시가 붙는다. `--fy-composition: syllable`로 ‘광’을 그리면 머리 ‘고’에 자소판 칸이 없어 그 부분은 기기 글자로 나온다. 이 경우 실제 머리 음절이 생겼을 때 같은 진단이 붙는다. [짓는 방식](../ADR/ADR-034-composition-modes.md)과 [브라우저 런타임 설계](./browser-runtime-design.md)를 참고한다.

## 저작 계약

### 자소판 배치

권장 구조:

1. **단일 이미지.** 자음 19개, 모음 21개를 일정한 격자에 정렬. SVG를 권장한다 — 어느 크기에서나 다시 그려 선명하고, 굵기·색·질감이 SVG 안의 스타일이다(아래 "SVG로 그리는 자소판"). PNG도 된다.
2. **투명 배경.** 자소 외 영역은 alpha 0.
3. **고정 경계 상자.** 실제 잉크 크기는 달라도 칸 크기는 통일한다. 코어는 `--fy-sprite-cell` × 열·행 번호로 칸을 찾는다.

예시 배치 (칸 크기 64px 가정):

```
row 0: 자음  ㄱ ㄲ ㄴ ㄷ ... ㅎ      (19 cells)
row 1: 모음  ㅏ ㅐ ㅑ ㅒ ... ㅣ      (21 cells)
```

선택 확장 행 — 행 2: 종성 전용 형태(자음 순서, `[part~="jongseong"]` 분기), 행 3: 통짜 겹받침 ㄳ~ㅄ(종류 `coda-cluster`), 행 4: 가로모음 문맥 초성, 행 5: 키 큰 초성 문맥의 합자 모음. 확장 행이 없는 자소판에서는 종성이 자음 행을 공유하고, 통짜 겹받침은 `--fy-sprite-kinds`에서 `coda-cluster`를 빼 원래 글꼴로 되돌린다. 문맥 행은 완성 음절에서 추출한 형태 차이를 자리의 아핀 변형만으로 복원할 수 없을 때 고른다. 실제 6행 계약은 `profiles/sprite-system.css`, 추출 규칙은 `scripts/extract_sprite_from_syllables.py` 참고.

### 기본 CSS 계약 (글꼴 계약 v2)

그림 자소 글꼴도 CSS 글꼴과 같은 글꼴 계약 v2([ADR-008](../ADR/ADR-008-font-contract-v2.md))를 따른다. 첫 규칙은 레이어 순서 선언이고, 바탕 요소 규칙에 `--fy-material: sprite`를 포함한 메타데이터를 둔다.

**자소판은 코어가 칠한다.** `font-kku.css`의 그림 자소 재료 규칙이 칸 크기(`inline-size`/`block-size`), `overflow`, `background-*`, `filter`, 투명 글자색을 맡고, 글꼴은 변수만 선언한다(ADR-008 §5).

| 변수 | 선언 위치 | 기본값 | 뜻 |
| --- | --- | --- | --- |
| `--fy-sprite-url` | 바탕 요소 (필수) | `none` | 자소판 이미지 `url(...)`. 코어가 `@property`로 `<url> \| none` 등록 — 상대 경로는 **선언한 CSS 파일 기준**으로 풀린다 |
| `--fy-sprite-url-2x` / `--fy-sprite-url-3x` | 바탕 요소 | `none` | 다중 배율 자소판의 배율별 `url(...)`(등록 `<url>`). `--fy-sprite-image`에서만 쓴다 |
| `--fy-sprite-image` | 바탕 요소 | 없음 | 선언하면 `--fy-sprite-url` 대신 칠한다. 다중 배율용 `image-set(var(--fy-sprite-url) 1x, var(--fy-sprite-url-2x) 2x)` |
| `--fy-sprite-weights-url` | 바탕 요소 | `none` | 굵기 보정 칸까지 구운 자소판 `url(...)`(등록 `<url>`). 바탕 요소와 모든 자모 노드의 `--fy-sprite-url`이 이 자소판일 때만 런타임이 `data-fy-sprite-weights`를 찍는다 |
| `--fy-sprite-kinds` | 바탕 요소 (필수) | 없음 | 자소판에 칸이 있는 자모 종류. `consonant vowel` 또는 `consonant vowel coda-cluster` |
| `--fy-sprite-cell` | 바탕 요소 | `1em` | 칸 한 변. `em` 기반이라 바탕 요소 크기에 비례 |
| `--fy-sprite-cols` | 바탕 요소 | `21` | 자소판 열 수(가장 긴 행 = 모음) |
| `--fy-sprite-rows` | 바탕 요소 | `2` | 자소판 행 수 |
| `--fy-sprite-row` | 자모 노드 | `0` | 노드가 쓸 행(종류·자리·문맥 규칙이 고른다) |
| `--fy-<slot>-dilate` | 바탕 요소(자리 값), 자모·문맥 노드 재선언 | 없음 | 자리별 획 보정 `drop-shadow` 목록. 다른 자리 값과 같은 대체 순서(자리 → 부모 자리 → 역할)이고 `scripts/glyph_sprite_stroke.py`가 생성한다 |
| `--fy-sprite-dilate` | 바탕 요소 | `none` | 글꼴 수준 획 보정. 자리 대체 순서가 비어 있을 때 쓰인다(`--fy-font-stroke`에 대응) |
| `--fy-sprite-rendering` | 바탕 요소 | `auto` | 자소판을 확대·축소할 때의 보간(코어가 `image-rendering`으로 읽는다). 픽셀 아트 자소판은 `pixelated`(또는 `crisp-edges`) |

**URL 해석.** 등록되지 않은 CSS 사용자 지정 속성 안의 상대 `url()`은 `var()`를 *쓰는* 스타일시트(코어 `font-kku.css`) 기준으로 풀린다 — a00d624에서 자소판이 루트 경로로 풀려 404가 난 원인이다. 코어가 `--fy-sprite-url`(과 `-2x`/`-3x`)을 `<url> | none`으로 등록해 두었으므로 값은 선언한 파일 기준 절대 URL로 계산된다. 글꼴은 `./my-sprite.png`처럼 자기 파일 기준으로 쓰고, 페이지 스타일시트나 인라인 style의 덮어쓰기는 그 페이지 기준으로 풀린다(http·`file://` 모두). `image-set()`은 `<url>` 문법에 맞지 않으므로 `--fy-sprite-image`에 두고, 그 안의 URL은 등록된 배율 변수로만 참조한다(비등록 변수 안의 상대 URL은 다시 코어 기준으로 풀린다).

**굵기 보정 칸.** 파생 글꼴의 자소판은 6행 아래에 굵게 그린 칸 묶음을 더 품고(90행), 글꼴 CSS가 눌린 자리마다 굵은 칸을 고른다. 필터가 아니라 그림이라 작은 글씨에서도 획이 번지지 않는다. `sprite-system`은 페이지와 작업실이 자소판을 바꿔 끼우는 바탕이라 6행이 계약이다. 그래서 자소판의 `viewBox`는 6행으로 두고 묶음을 그 아래에 그렸다(`preserveAspectRatio="xMinYMin meet"`). 바탕 요소와 자모 노드가 모두 제 자소판을 쓸 때(`data-fy-sprite-weights`)만 글꼴 CSS가 90행으로 깔아 굵은 칸을 고른다. 노드 하나라도 자소판을 바꿔 끼웠거나 인쇄하는 동안에는 6행과 아래의 필터 보정을 쓴다. 글꼴 파일 내보내기도 바탕 6행을 쓰고, 모양이 다른 11행의 ㅝ·ㅟ(초성 ㅎ 아래)만 그대로 읽는다([ADR-015](../ADR/ADR-015-font-file-export.md) §3). 제 자소판을 쓰면서 `--fy-sprite-rows`만 따로 적으면 굵은 칸이 그 행 밖에 놓이므로, 행 수는 자소판을 바꿀 때만 함께 적는다. 굽는 보정량의 원천은 `sprite-system.css`의 필터 보정 구간 하나다(`glyph_sprite_stroke.py` → `build_jamo_svg.js`·`build_derived_fonts.js`).

**획 보정.** 필터 값은 `--fy-sprite-filter`(페이지 전용) → `--fy-optical-sprite-filter`(페이지 전용 사전 설정) → 자리 대체 순서 `--fy-<slot>-dilate` → 부모 자리 → 역할 → 글꼴 수준 `--fy-sprite-dilate` 순으로 대체된다. 글꼴은 `--fy-sprite-filter`를 선언하지 않는다(검사가 거부) — 선언하면 자기 자리 보정과 페이지의 덮어쓰기를 모두 가린다. 작은 글씨용 사전 설정 `--fy-optical-sprite-zoom/crop-x/crop-y`도 페이지 전용이라 글꼴의 `--fy-sprite-zoom/crop-*`를 이긴다.

열은 런타임이 주는 `--fy-sprite-jamo-index`, 행은 글꼴이 고르는 `--fy-sprite-row`다. 위치 계산식은 코어 규칙 하나에만 있고 종류·자리·문맥 규칙은 행 번호만 바꾼다. 그래서 v1처럼 "기본 규칙의 `background-position`이 특이도로 종류 규칙을 이겨 전부 첫 칸(ㄱ)이 칠해지는" 함정이 구조적으로 생기지 않는다.

**적용 조건.** 코어는 바탕 요소의 `data-fy-material`이 `sprite`나 `vector`이고, `data-fy-sprite-kinds`에 노드의 `data-sprite-jamo-kind`가 있으며, 그 노드에 벡터 칸이 없을 때 자소판을 칠한다. 목록에 없는 종류(예: 2행 자소판의 통짜 겹받침)와 자소판 칸이 없는 노드(`syllable` 깊이의 완성형 머리 노드)는 규칙 밖이라 글꼴 글자로 되돌아간다. `system` 재료 글꼴에는 두 속성이 붙지 않으므로 다른 언어 구현의 DOM 계약은 그대로다.

**낱자.** 그림 자소 재료 바탕 요소에서는 한 코드포인트짜리 낱자(호환 자모 `ㅋ`, 조합 중인 `ㄱ`, 단독 첫가끝 자모)도 자소판 표에 있으면 `[part="content"]` 노드에 같은 `data-sprite-jamo*` 표면이 붙어 칸으로 칠해진다. 이 노드에는 초성·중성·종성 역할이나 `data-jamo-index`가 없다. 해당 종류가 판의 `--fy-sprite-kinds`에 있어야 칸이 칠해진다. 예를 들어 단독 ㅄ은 두 줄 견본에서 기기 글자, 곧은 획 자소판에서 겹받침 칸으로 보인다. 한글 글꼴이 없는 기기에서도 낱자가 두부로 보이지 않게 하려는 것이다([ADR-012](../ADR/ADR-012-hangul-ime-and-fontless-devices.md)). 기기 글꼴 재료에는 붙지 않는다.

아래 `classroom-demo`는 두 줄 PNG를 설명하기 위한 예시 이름이다. 통짜 모음 한 칸을 쓰도록 정하고, 겹받침은 두 자음 칸으로 나눈다. 실제 글꼴에는 자기 그림에 맞는 자리 변수도 함께 둔다.

```css
@layer font-kku.font, font-kku.jamo, font-kku.context;

@layer font-kku.font {
  :where([data-fy-font="classroom-demo"]) {
    --fy-font-id: classroom-demo;
    --fy-contract: 2;
    --fy-material: sprite;
    --fy-expression-mode: general;
    --fy-glyph-width: 1em;
    --fy-glyph-height: 1.2em;
    --fy-font-vowel-depth: whole;
    --fy-font-coda-depth: split;
    --fy-sprite-url: url("./sprites/classroom-demo.png");
    --fy-sprite-cols: 21;                 /* 가장 긴 row(모음) 기준 */
    --fy-sprite-rows: 2;
    --fy-sprite-kinds: consonant vowel;   /* 통짜 겹받침을 요청하면 기기 글자로 표시 */
    --fy-sprite-dilate: none;             /* optional: 폰트 레벨 drop-shadow(...) 획 보정 */
  }

  /* 행 선택 — kind별로 행 번호만 준다(자음은 기본값 0행) */
  :where([data-fy-font="classroom-demo"]) [data-sprite-jamo-kind="vowel"] { --fy-sprite-row: 1; }
}
```

종류·자리 단위 행 선택(`[data-fy-pos]`, `[part~="jongseong"]`)과 자리 획 보정 값(`--fy-<slot>-dilate`)은 `font-kku.font` 레이어, 자모별 규칙은 `font-kku.jamo` 레이어, `:has()` 문맥 전환(예: `sprite-system`의 6행째)은 `font-kku.context` 레이어에 둔다. 글꼴은 `background*`, `filter`, `inline-size`, `block-size`, `width`, `height`, `overflow`를 직접 선언하지 않는다 — 레이어 밖 코어 규칙에 지므로 v2 검사(`scripts/check_css_contract.js`)가 거부한다. 위치·크기·굵기도 CSS 글꼴과 같이 자리·자모·문맥 수준 변수로만 준다. v1의 글꼴 전용 변수(`--sprite-url`, `--sprite-cell`, `--sprite-cols`, `--sprite-render-cell`, `--sprite-crop-*`)는 쓰지 않는다.

바로 동작하는 템플릿은 [`profiles/sprite-example.css`](../../profiles/sprite-example.css)에 있다.

`data-fy-font`는 런타임이 별칭과 바탕 요소 모드를 해석한 정본 출력이다. 클래스 방식에서 작성자가 쓴 `data-font`는 입력으로 보존되므로, 그림 자소 CSS가 이를 직접 적용 조건으로 쓰면 JS 1회성 글꼴 덮어쓰기와 충돌할 수 있다.

`--fy-sprite-zoom`과 `--fy-sprite-crop-x/y`는 칸 내부 여백 보정용이다. 글꼴 파일에서 추출한 그림 자소는 실제 획이 64px 칸보다 작게 들어가는 경우가 많아 작은 본문 크기에서 약하게 보인다. 이때 `--fy-sprite-zoom: 1.2`부터 `1.5` 정도로 키우고 crop 값을 `-(zoom - 1) / 2em` 근처로 두면 칸 중심을 유지하면서 실제 획을 더 크게 표시할 수 있다. `--fy-sprite-dilate: drop-shadow(0 0 0 #17130d)`(글꼴 수준)는 안티에일리어싱 가장자리를 조금 더 진하게 만드는 저위험 보정이다. 칸을 꽉 채워 직접 그린 그림 자소는 기본값 `1` / `0em` / `none`을 유지한다.

### 빌드 도우미 계약

`scripts/build_sprite.py`로 PNG 자소판과 글꼴 CSS를 만든다.

- `--from-dir <dir>` — `consonants/`, `vowels/` 하위 PNG를 읽는다.
- `--report-out <file>` — missing-jamo, 생성된 파일, SHA-256 해시를 JSON으로 남긴다.
- `--css-out <file>` — 생성 CSS를 `/* BEGIN GENERATED: scripts/build_sprite.py … */`와 `/* END GENERATED: scripts/build_sprite.py */` 마커 사이에 쓴다. 대상 파일에 마커가 있으면 그 구간만 교체하고 구간 밖(자모·문맥 레이어 블록, 적합 결과)은 그대로 둔다. 마커 없는 기존 파일은 작성자가 쓴 CSS로 보고 덮어쓰지 않는다. `scripts/extract_sprite_from_syllables.py`도 같은 쓰기 경로를 쓴다.
- `--fail-on-missing` — 빠진 PNG가 하나라도 있으면 0이 아닌 코드로 종료한다.
- `--scale 1 --scale 2 --scale 3` — 다중 배율 PNG 세트를 만들고 CSS에는 배율별 `--fy-sprite-url`/`--fy-sprite-url-2x`/`--fy-sprite-url-3x`와 그것을 묶는 `--fy-sprite-image: image-set(...)`을 기록한다(1x 필수, 2x·3x까지).

저장소 안에서 재현할 수 있는 검증 입력은 저장소 전용 `tests/fixtures/sprite-partial`이다.

```bash
python3 scripts/build_sprite.py \
  --from-dir tests/fixtures/sprite-partial \
  --out tmp/sprite-partial.png \
  --css-out tmp/sprite-partial.css \
  --report-out tmp/sprite-partial.json \
  --font-name sprite-partial \
  --scale 1 --scale 2
```

이 검증용 입력(fixture)은 자음 `ㄱ`과 모음 `ㅏ` PNG만 포함하므로, 보고서에 missing-jamo가 명시적으로 기록된다. 즉 "부분 저작 중에도 투명한 대체 칸으로 미리 자소판을 만들고, 필요하면 엄격한 검증으로 마무리한다"는 흐름을 저장소만으로 재현할 수 있다.

### 역할별 분기

기본 자소판은 초성과 종성의 같은 자음을 공유한다. 종성 전용 형태가 필요하면 자소판에 확장 행을 두고 행 번호만 바꾼다. 열은 런타임 인덱스 그대로다.

```css
@layer font-kku.font {
  /* 종성 row(3행째) — part 토큰으로 고르는 slot 단위 규칙 */
  :where([data-fy-font="classroom-demo"]) [part~="jongseong"][data-sprite-jamo-kind="consonant"] { --fy-sprite-row: 2; }
}

@layer font-kku.jamo {
  /* 특정 자모만 다른 시트를 쓴다 — 시트 URL과 행 번호만 바꾸고 위치식은 코어 규칙이 계산한다 */
  :where([data-fy-font="classroom-demo"]) [data-sprite-jamo="ㅇ"][data-jamo-role="choseong"] {
    --fy-sprite-url: url("./sprites/classroom-demo-cho.png");
    --fy-sprite-row: 0;
  }
}
```

자모별 규칙은 `font-kku.jamo` 레이어에 있으므로 특이도와 무관하게 `font-kku.font` 레이어의 종류 규칙을 이긴다. 확장 행을 쓰면 바탕 요소의 `--fy-sprite-rows`를 자소판과 맞춘다. 통짜 겹받침 행을 두면 `--fy-sprite-kinds`에 `coda-cluster`를 넣는다. 다른 자소판도 같은 격자(`--fy-sprite-cols`/`--fy-sprite-rows`)여야 한다.

## 혼합 글꼴

그림 자소 경로와 CSS 변수 경로는 **같은 DOM 계약** 위에서 동작하므로 부분 혼용이 가능하다.

- 자음만 그림 자소, 모음은 기기 글꼴
- 특정 자소 몇 개만 그림/아이콘으로 교체 (예: `ㅇ`만 동그란 일러스트)
- 짜임 분류(`data-fy-layout-bucket`)별로 다른 자소판 (예: `split-closed`만 별도 자소판)

혼합 구성은 레이어로 층을 나눈다. 종류·자리 단위 행 선택은 `font-kku.font`, 자모별 교체는 `font-kku.jamo`, 이웃 조건 교체는 `font-kku.context`에 둔다. 뒤 레이어가 특이도와 무관하게 이기므로 선언 순서에 기대지 않는다. 종류 단위 혼용(예: 자음만 그림 자소)은 `--fy-sprite-kinds`에서 그 종류만 남기면 된다. 코어 규칙은 목록에 있는 종류의 `[data-sprite-jamo-kind]` 노드만 칠하므로 나머지는 원래 글꼴 글자로 되돌아간다.

### 혼합 디자인에서 다른 판의 칸 빌리기

한 글꼴 안에서 CSS로 행과 종류를 고르는 방법 외에도, [혼합 디자인](../ADR/ADR-040-jamo-sources-and-mixed-composition.md)에서 자소판의 칸을 원천으로 참조할 수 있다. `FontKku.registerSpriteSheet(id, meta)`는 이때 읽을 이름과 격자를 등록하는 실험용 제작 API다. 새 글꼴 ID를 추가하거나 `profiles/`에 파일을 만들지는 않는다.

- `meta.grid`의 `cols`와 `rows`를 원본에 맞춘다. 기본값은 21열 6행이다. `cellPx`가 없으면 `width`·`height`를 열·행 수로 나눠 칸 크기를 구한다. 가로세로가 다른 칸은 배치할 때 정사각형에 맞춰진다.
- `paint`는 `image`·`mask`·`vector` 중 하나다. 자모별 SVG 경로를 `registerJamo`로 등록하는 경우와 구별한다. 같은 ID의 판을 바꾸거나 `registerSpriteSheet(id, null)`로 지우면 해당 ID를 참조하는 바탕 요소를 다시 그린다.
- 작업실의 편집 원본이나 웹페이지로 보관한다. 혼합 디자인을 글꼴 파일로 만들면 아래 `EXPORT_MIXED_UNSUPPORTED` 또는 `EXPORT_DYNAMIC_UNSUPPORTED`로 거절된다.

## SVG로 그리는 자소판 — 자리 상자와 획 정의

기본 제공 자소판은 직접 그린 SVG다([ADR-011](../ADR/ADR-011-svg-jamo-sheets.md)). 같은 방식으로 사람이나 AI 에이전트가 새 그림 자소 글꼴을 그릴 수 있다.

- **칸 형식.** 칸 하나는 한 변 100인 정사각형이고, 시트는 21열 × 행 수다(`viewBox="0 0 2100 600"`이면 6행). 칸은 `<g id="r<행>-<자모>" transform="translate(<열×100> <행×100>)">`이고 그 안의 좌표는 칸 기준 0–100이다. 칸은 음절 1em 상자를 그대로 줄인 것이라 자모를 **음절 안 제자리에** 그린다(가운데 정렬이 아니다).
- **자리 상자.** `spec/sprite-layout.json`이 칸마다 자모 잉크가 차지할 상자 `[x0, y0, x1, y1]`과 짝 상자(`parts` — 두 짝 자음·겹받침·합자 모음)를 준다. `system` 배치(6행)는 `sprite-system`의 보정된 자리 배치가 전제하는 위치라, 같은 상자 안에 그린 자소판은 `sprite-system.css`의 배치에서 시작할 수 있다. 파생 글꼴은 뼈대에 따라 자리와 간격을 더 보정한다. `starter` 배치(2행)는 낱자를 칸 가운데 둔 입문용이다. `node scripts/build_jamo_svg.js --guide system out.svg`가 상자를 그린 안내 SVG를 낸다.
- **가장자리 여백.** 칸 경계에서 2단위 안쪽에만 그린다. 브라우저는 늘린 자소판을 다시 래스터화하며 이웃 칸을 한두 픽셀 섞어 읽어, 경계에 닿은 잉크는 옆 글자 밑에 가는 줄로 비친다.
- **획 정의와 생성기.** `scripts/build_jamo_svg.js`의 `SHAPES`가 자모별 획 중심선을 자리 상자(획 두께 절반만큼 줄인 상자)의 0–1 좌표로 정의한다(`"M0 0 H1 V1"`, 끝 늘이기 `s`·`e`, 타원). 문맥별 모양(세로 모음 옆 초성 `cho`, 가로 모음 위 초성 `bar`, 받침 `jong`, 낱자 `solo`)을 둘 수 있다. `STYLES`가 글꼴별 굵기·색·끝 모양과 두 차원을 고른다. **획 뼈대**(`SKELETONS` — 예를 들어 `plain` 곧은 획, `pilgi` 획마다 정해진 흔들림·살짝 휜 획·오른쪽 기울기, `dunggeun` 굵고 둥근 끝·둥글린 모서리, `butgeul` 누르며 들어가 빼며 나가는 굵기 변화의 채운 윤곽)와 **획 표현**(`TEXTURES` — 그은 획에 입히는 재료: `plain`, `dot` 도트 격자, `stamp` 인주, `chalk` 분필, `crayon` 밀랍, `stitch` 실땀)이다. `STYLES`에서 뼈대와 표현을 조합한다. 흔들림은 뼈대·행·자모·획 번호에서 정해지는 의사난수라 같은 뼈대는 언제나 같은 그림이다. `dot`·`stitch`는 중심선을 다시 긋는 재료라 붓 뼈대에는 붓 윤곽 대신 중심선을 쓴다. `--write`로 다시 그리고, `npm run verify:fast`가 `--check`로 자소판이 획 정의와 같은지 본다.
- **크기에 따른 그림.** 자소판 하나가 글자 크기마다 다른 그림을 낸다. `STYLES` 항목의 `detail`은 장식한 획(`.kku-deco`)과 뼈대(`.kku-bare`)를 한 칸에 함께 담고, 재료의 `small`은 획 굵기·밑실·필터 세기를 바꾼다. 고르는 것은 SVG 안의 미디어 질의다. 페이지 CSS나 런타임은 관여하지 않으므로 마스크 칠과 배경 그림 모두에서 같다. SVG 안에서는 판의 너비로 크기를 가른다. 예를 들어 `bracket`의 `detail: 23.5`는 21열 판의 `max-width: 493.5px`가 된다. 소수점 경계에서는 브라우저가 그림 너비를 반올림할 수 있다. 그림 자소 글꼴은 모든 자리의 `--fy-<slot>-size`를 1em으로 두고 크기는 `scale-x`·`scale-y`로만 바꾼다. 그래서 칸 크기가 곧 글자 크기이고, 한 글자의 자모가 같은 크기에서 함께 바뀐다(`tests/asset_sync.test.js`가 지킨다). 벡터 자소 모듈(`*.jamo.js`)에는 이 갈림이 없다.
- **획순 표.** 벡터 자소 모듈은 `HOEK_SHAPES`로 그려 칸의 도형 하나가 정본 `spec/strokes.json`의 획 하나다(획 깊이, ADR-018). 자소판 SVG는 `SHAPES` 그대로다. 생성기 `--check`가 모듈 칸마다 획 수를 정본과 대조하고 런타임 획순 표도 함께 확인한다.
- **확인.** 새 자소판은 겹침 감사(`scripts/glyph_overlap_audit.py --font <id> --sample full` — 흔한 2,350자 포함)로 이웃 자모와 닿지 않는지 본다. 자리 상자 안의 내부 비례(ㄹ 윗부분 폭, ㅖ 곁가지 길이 등)가 상자를 꽉 채우면 받침 문맥에서 닿을 수 있다.

### 그림을 먼저 놓고 다시 확인하는 순서

1. Chromium과 Firefox에서 SVG 자소판을 처음 나눌 때 새 자모에 투명한 대기 그림을 넣는다. 이미 나눈 판에서 처음 보는 자모도 이렇게 기다린다. 그래야 새 나무의 첫 스타일 계산에서 원본 판을 이미지로 한 번 더 요청하는 일을 줄일 수 있다. WebKit에서는 원본 판을 쓴다.
2. 같은 문서의 바탕 요소에서 글을 바꾸면 직전에 확인한 칸을 먼저 찾는다. 자소판과 굵기, 칠 방식이 같아야 한다. 예를 들어 ‘고’와 ‘구’의 ㄱ은 자리가 같아도 모음에 따라 다른 행을 쓸 수 있다. 음절 번호와 자리로 찾고, 이 기록이 없으면 자리·종류·자모 인덱스로 찾는다. 같은 음절의 같은 자리에서조차 행이 갈리거나 그림을 읽지 못했으면 미리 넣지 않는다.
3. 음절별 표는 현재 글에서 먼저 만난 256개 조합까지만 채운다. 이미 기록한 조합이 뒤에서 다른 행을 쓰는지는 끝까지 살핀다. 두 표에서 각각 이번에 확인한 항목을 우선하고, 자모 수의 두 배와 256 중 작은 값에 이를 때까지만 이전 칸 번호를 보탠다. 글이 비면 두 표를 놓는다. 표에 이전 노드나 원문을 담지 않는다.
4. Chromium에서 새 제목을 만들면 같은 문서의 같은 판에 해독한 그림이 남아 있을 때 자리·종류·자모 인덱스로 행을 찾는다. 이 표에는 음절을 넣지 않고, 행이 갈린 항목은 더 쓰지 않는다. 최대 256개다. 굵기 보정이 있는 판은 도장을 찍은 뒤 실제 행 수로 구분한다. 그림 칠과 마스크 칠은 그림의 준비 여부를 따로 확인한다. `WeakRef`가 없거나 다른 문서, 별도 자모 세트, 기존 바탕을 다시 쓰는 경우에는 이 표를 빌리지 않는다.
5. 붙인 뒤에는 모든 자모의 CSS와 변경 감시 여부를 확인해 최종 칸을 고른다. 페이지가 별도 그림을 쓰거나 판을 나누지 못한 곳은 원래의 CSS로 그린다. 이 경우에는 원본 이미지 요청이 생길 수 있다. 내부 표시 `data-fy-sprite-cell`과 `--fy-sprite-cell-image`가 붙는 시점으로 그림이 준비됐는지 판단하지 않는다.

Chromium은 칸 그림을 해독한 다음에 바꾼다. 같은 판을 쓰는 바탕 요소가 해독한 그림 한 벌을 공유한다. 떼어 둔 글도 포함한다. 마지막 글이 사라지면 `WeakRef`가 있는 환경에서 그 묶음을 회수할 수 있다. 다시 그리기 위해 최근의 128칸까지 보관하며, 한 번에 그린 묶음이 크면 256칸까지 늘린다. 칸 그림이 회수되고 주소가 남아 있으면 기존 Blob에서 다시 해독한다. 이때 기다림이 끝나면 `restyle`이 한 번 더 올 수 있다.

## 벡터 자소 — 자모마다 SVG 하나 (`jamo-set`)

자소판을 칸마다 배경으로 자르는 대신, 자모 노드마다 인라인 SVG를 넣어 그릴 수 있다([ADR-013](../ADR/ADR-013-vector-jamo.md)). 배치는 그림 자소 글꼴의 것을 그대로 쓰고, 그림은 코드로 등록한 **자모 세트**가 준다.

```html
<script src=".../font-kku.js" data-fonts="sprite-system" data-jamo-sets="sprite-system"></script>
<font-kku font="sprite-system" jamo-set="sprite-system">한글</font-kku>

<script>
  FontKku.registerJamo("brush", {
    "r0-ㄱ": "M8 12 H44 V30 Q44 54 12 65",        // 칸 키 r<행>-<호환 자모>, 칸 0–100의 획 중심선
    "r1-ㅏ": ["M67 2 V86", "M67 39 H85"],
    "r2-ㅇ": [{ ellipse: [43, 70, 27, 12] }],     // 타원, { d, fill: true }는 채운 외곽선
  }, { stroke: 8, cap: "round" });               // 굵기(칸 단위)·끝 모양·꺾임
</script>
<font-kku font="sprite-system" jamo-set="brush">붓글씨</font-kku>
```

- 바탕 요소는 `data-fy-material="vector"`, `data-fy-jamo-set`을 받는다. 새 나무에서는 벡터를 넣을 자모에 빈 `data-fy-vector-cell`을 먼저 표시해 기반 자소판 요청을 줄인다. 글꼴이 고른 `--fy-sprite-row`를 읽은 뒤 `<svg part="vector" data-cell="r0-ㄱ">`을 붙이고 칸 번호를 적는다. 세트에 없는 칸은 표시를 지우고 기반 자소판으로 그린다(마스크 칠 포함). 기반 자소판에도 없는 칸까지 새로 만들어 주지는 않는다. 빈 세트·빈 도형 배열은 등록 오류다.
- CSS의 `--fy-sprite-row`를 바꾼 뒤 `FontKku.refreshAll(host)`을 호출하면 바뀐 칸의 SVG만 갱신한다. 같은 칸은 유지하고, 누락된 행으로 바뀌면 자소판 표시로 돌아간다. 전체 초기화가 필요하면 `FontKku.refresh(host)`를 쓴다.
- 획은 글자 색(`color`)을 따르고 `non-scaling-stroke`라 자리가 눌려도 굵기가 그대로다. 굵기는 페이지의 `--fy-vector-stroke`(길이)가 바꾸고, 끝 모양·꺾임·대시는 `[part="vector"]`에 일반 SVG CSS(`stroke-linecap`, `stroke-dasharray` …)로 준다.
- 런타임보다 먼저 실린 모듈은 `globalThis.FontKkuJamo`에 `[name, cells, options]`를 push한다. 늦게 등록된 세트는 그 세트를 쓰는 바탕 요소를 다시 그린다.
- 기본 제공 세트는 `profiles/sprite-system.jamo.js`, `sprite-example.jamo.js`, `pixel.jamo.js`(`scripts/build_jamo_svg.js`가 자소판과 같은 획으로 낸다). 도장·분필은 질감 필터 때문에 자소판으로만 쓴다.
- 자모마다 SVG가 생기므로 제목·짧은 글에 쓴다. 긴 본문은 자소판이 가볍다.
- 칸 계약이 둘이다. 이 절의 세트는 자소판 칸 좌표(`frame: "sprite"`, 기본)이고 그림 자소 재료 바탕 요소에만 걸린다. 표준 잉크 상자를 밝힌 CSS 글꼴은 칸 계약 세트(`frame: "box"`)만 그림 재료(`--fy-face: svg`)로 쓴다(ADR-024). 맞지 않는 세트는 `JAMO_SET_FRAME_MISMATCH`로 알린다.

## 마스크 칠 — 자소판에 CSS 색 입히기

`--fy-sprite-paint: mask`(글꼴이나 페이지, 바탕 요소)를 주면 자소판을 그림이 아니라 마스크로 쓰고, 칠은 `--fy-sprite-fill`(`<image>`, 기본 `linear-gradient(currentColor, currentColor)` — 글자 색)이 한다([ADR-014](../ADR/ADR-014-sprite-mask-paint.md)). 런타임이 바탕 요소에 `data-fy-sprite-paint="mask"`를 찍고 코어 규칙이 `mask-image`·`mask-size`·`mask-position`을 배경 칸과 같은 식으로 준다.

```css
.mask-tint { --fy-sprite-paint: mask; }
.mask-tint [part~="choseong"] { color: #e63946; }
.mask-tint [part~="jungseong"] { --fy-sprite-fill: linear-gradient(#2563eb, #22d3ee); }
```

- 손으로 그린 PNG 손글씨에도 자모마다 색·그라데이션·무늬를 준다. 알파의 질감(도장의 인주 빠짐)은 남고 색만 바뀐다.
- 필터는 마스크 전에 적용되므로 획 보정(`--fy-*-dilate`)은 효과가 없다. 굵기까지 바꾸려면 벡터 자소를 쓴다.
- **인쇄.** Chromium은 마스크를 화면처럼 찍는다. WebKit(Safari)은 마스크를 벡터로 적으면서 칠을 자르지 못해 색 네모를 냈다 — 코어 CSS의 인쇄 규칙이 `[part="glyph"]`에 `filter: opacity(0.999)`를 걸어 글자를 그림 한 장으로 찍는다(페이지 색 그대로, 가장 낮은 레이어라 꾸밈과 페이지의 `filter`가 이긴다). macOS의 Firefox는 마스크도 필터도 찍지 못하므로 런타임이 `beforeprint`부터 `afterprint`까지 `data-fy-sprite-paint`를 떼어 자소판 그림을 제 색으로 찍는다. 자소판 SVG 안에 필터가 있는 `crayon`·`chalk`·`dojang`은 거기서 여전히 빈칸이다.
- 화면에 작은 자소 칸을 그렸어도 인쇄할 때 쓰는 자소판 전체 그림은 아직 받아 두지 않았을 수 있다. `beforeprint`에서 요청을 시작하면 첫 쪽에 늦을 수 있다. [사이트의 시험대](../../skill/examples.md#글꼴-시험대를-인쇄할-때)는 인쇄 전에 그림을 읽고 해독한다. 코어 CSS는 글자 잉크를 유지한다. 밝은 획의 뒤에 놓는 칠판색 같은 바탕은 그 견본을 만든 페이지가 따로 지정한다.
- 질감 SVG 필터를 쓴 자소판을 마스크로 크게 늘리면 가로 줄무늬가 보일 수 있다(크레용은 밀랍 결로 읽혀 남겼고, 먹 질감 시도는 이 때문에 거뒀다).
- 질감 필터는 칸마다 건다(칸 `<g>` 안쪽 `<g filter>`, 필터 영역 = 칸 하나). 자소판 전체에 걸면 필터 영역이 자소판 크기(글자 크기 × 21열 × 행 수)라 WebKit이 버퍼 한계(약 4096²)를 넘는 크기에서 그룹을 통째로 그리지 않았고(분필·크레용 33px 이상 빈칸), 넘지 않아도 크기마다 자소판 전체를 다시 걸러 첫 그리기에 수십 초 멈췄다(2026-10-13). 도트 자소판의 화소 맞춤(`crispEdges`)은 SVG 안 미디어 쿼리로 칸 40px 이상일 때만 켠다 — 작은 글자에서 한 화소보다 작은 도트 줄이 빠졌다.
- **꾸밈**(`kku-look-*` 클래스, [조합 체계](./composition-axes.md))은 그림 자소 바탕 요소에 마스크 칠을 켜고 역할별 `color`만 칠한다. 속 빈 꾸밈(네온·도면)은 외곽선 색으로 채우고, 그림자는 글자(`[part="glyph"]`)의 `drop-shadow`로 옮긴다(자모 노드의 filter는 마스크 전에 적용돼 잘린다). 런타임은 그릴 때 `--fy-sprite-paint`를 읽으므로, 그린 뒤 클래스 방식을 바꾸면 `FontKku.refresh(host)`가 필요하다.

## 글꼴 파일로 내보내기

그림 자소 글꼴과 벡터 자소는 보통 글꼴 파일(TTF·WOFF)로 내보낼 수 있다([ADR-015](../ADR/ADR-015-font-file-export.md)). 런타임 없이 워드·디자인 도구·다른 사이트에서 쓴다. 원소 획 글꼴(sebul·gothic·jikgyeol·malang), 칸 계약 그림 세트(`jamoSet`, `frame: "box"`)를 건 글꼴과 이 재료를 쓰는 단일 디자인도 지원한다. 기기 글꼴 재료와 혼합·동적 디자인은 아래와 같이 거절한다.

`jamoSet`을 요청했다면 [ADR-042 D56](../ADR/ADR-042-resolved-materials.md)에 따라 `report.jamoSet`의 `requested`에는 입력한 이름을 그대로 둔다. 파일에 해당 세트의 윤곽이 하나라도 들어가면 `applied`는 정규화한 이름이고 `status`는 `null`이다. 디자인이 같은 세트를 골랐을 때도 같다. 기본 PostScript 이름에 실제로 쓴 세트만 넣고 `postscriptName`을 직접 지정하면 그 이름을 따른다. 세트를 요청하지 않으면 보고서에 이 항목이 없다.

요청한 세트가 적용되지 않으면 `applied`는 `null`이다. 아래 경우에도 완성할 수 있는 글자는 내보낸다. 등록하지 않은 세트는 종전대로 오류다.

| `status` | 예 |
| --- | --- |
| `JAMO_SET_FRAME_MISMATCH` | 원소 획 글꼴 `sebul`에 자소판용 `sprite-system`을 요청했다. |
| `JAMO_SET_OVERRIDDEN_BY_DESIGN` | 적용한 디자인의 다른 재료로 이번 파일의 모든 글자를 그렸다. |
| `JAMO_SET_UNUSED` | ㅁ만 들어 있는 세트를 요청하고 ‘가’만 받았거나, ‘마’를 받았어도 문맥에 맞춰 자른 결과 ㅁ의 윤곽이 하나도 남지 않았다. |

```html
<script src=".../font-kku.js" data-fonts="sprite-system"></script>
<script src=".../font-kku-export.js"></script>
<script type="module">
  const { ttf, woff, report } = await FontKkuExport.exportFont({ font: "sprite-system", familyName: "내 손글씨" });
  FontKkuExport.download(ttf, "my-hangul.ttf");          // 전체 음절과 호환 자모를 요청한다. 빠진 글자는 report에서 확인한다.
</script>
```

- 0.1.9에서는 자소판의 `url("오늘's (2)/그림.svg")`처럼 따옴표 안에 들어 있는 작은따옴표나 괄호도 주소의 일부로 읽는다. 글꼴 CSS 기준으로 찾은 그림을 화면과 윤곽 계산에 함께 쓴다. [작업실에서 읽는 CSS 값](../../authoring/README.md#css에서-자소판-경로-읽기)도 같은 파일을 가리킨다.
- `exportFont`의 `batch` 기본값은 240자다. 작업실의 [다운로드 동작](../../studio/font-studio-use.js)은 96자씩 보낸다. 글자마다 모서리 표식을 다시 놓기 때문에 한 묶음의 마지막 글자가 다음 묶음의 첫 글자로 옮겨도 그 좌표가 같아야 한다.
- 자소판과 벡터 자소는 `positionCell`로 조립 전에 측정 자리를 지정한다. 조립한 뒤에는 위치를 다시 확인한다. 처음부터 같은 자리에 놓였으면 옮기는 데 드는 배치를 덜 수 있다. 원소 획과 다른 재료는 측정 원점이 달라 기존처럼 조립한 다음에 놓는다.
- **자리 변환**: 런타임이 조립한 결과에서 읽는다(숨긴 바탕 요소, 자모 노드마다 칸 모서리 표식 셋). 문맥 잘림 노드는 따로 글리프가 된다. 원소·그림 세트 재료는 마디(`[part="element"]`)마다 표식 셋을 넣고, 원점은 글자 칸이 아니라 바탕 요소 상자다(그 재료의 글자 칸은 바탕 요소 안에서 0.15em 내려앉아 있다).
- 표식을 넣기 전과 좌표를 읽기 직전에 측정 상자가 화면 배치에 참여하는지 확인한다. 페이지의 `:has()` 선택자가 표식에 반응하면 두 시점의 결과가 다를 수 있다. 바깥 상자가 있어도 원점이나 표식만 `display: none`이면 위치가 (0, 0)으로 나온다. 이때 배치 상자가 있는지 확인해 실제 원점과 구분한다. `visibility: hidden`은 자리를 잴 수 있다.
- 스크롤한 페이지에서는 멀어진 표식의 화면 좌표를 빼는 동안 작은 반올림 오차가 생길 수 있다. 묶음마다 글자 요소를 바꾸기 전에 위치를 읽는다. 조립한 다음 위치를 읽으면 브라우저가 글자를 배치한 뒤 측정 위치에 옮기면서 또 배치한다. WebKit이 문서 좌표 변환을 제공하면 표식과 원점을 그 좌표로 읽고, 화면에 고정된 측정용 글자는 문서의 처음 자리로 옮긴다. 숨긴 표식을 걸러내는 데는 여전히 화면 상자가 필요하다. 다른 브라우저는 원소와 SVG도 화면을 기준으로 고정한다. 페이지의 `zoom`은 측정 상자에서 상쇄한다. 조상에 `transform: scale()`이 있으면 화면과 함께 움직여 파일 끝자리에 차이가 남을 수 있다.
- **칸 외곽선**: 칸을 256px로 그려 알파에서 딴다(보간 마칭 스퀘어 + RDP). 자소판 PNG·SVG, 벡터 칸 모두 같은 길이다. 다른 출처의 자소판은 그 서버가 `Access-Control-Allow-Origin`을 보내야 읽는다. `file://`의 자소판은 Firefox만 읽는다. 원소 재료의 CSS 선·고리는 캔버스에 그리고, 그림 세트의 그림(`<svg part="vector">`)은 viewBox를 내용 상자와 획 굵기만큼 넓혀 화면 비례로 그린다(`overflow: visible`로 나간 획이 잘리지 않게).
- 0.1.9는 RGBA 그림에서 위아래 두 줄의 알파만 실수 배열로 옮기고, 한 줄을 처리할 때마다 배열을 맞바꾼다. 좌우 끝과 첫 줄·마지막 줄 바깥은 투명한 한 칸으로 두고 네 모서리 값이 모두 같으면 건너뛴다. 화면에 보이는 캔버스, `getImageData`의 반환값과 만들어진 윤곽선은 별도로 남는다.
- 브라우저마다 캔버스에 그리는 법이 달라서 같은 그림의 윤곽점이나 부품 개수가 달라질 수 있다. 예를 들어 [독서 모임 책갈피](../../skill/examples.md#간격과-출력-범위를-비교하는-새-작품-세-편)를 Chromium과 Firefox에서 받으면 설치 이름과 문자가 같아도 TTF의 내용이 다르다. 같은 파일이 필요한 팀은 한 번 받은 파일을 공유한다. 브라우저 사이의 출력은 문자표·진행 폭과 최종 윤곽을 비교한다.
- 자소판 전체를 그린 임시 캔버스는 마지막 칸의 윤곽을 얻으면 크기를 0으로 돌린다. 페이지가 진행 콜백에서 취소하거나 오류로 중단해도 비운다. 브라우저 한도 때문에 통째로 그리지 못하면 그 캔버스를 먼저 비우고 칸마다 그린다. 원본 자소판과 작업실의 편집 캔버스는 건드리지 않는다.
- **음절**은 부품과 그 변환을 담은 복합 글리프로 기록한다. 0.1.8부터 `glyphAdvance`는 글자 칸의 폭과 진행 방향 끝 여백을 더해 글꼴 단위로 환산한다. `spaceAdvances`는 `--fy-space-width`와 `--fy-word-gap`을 적용해 공백과 줄바꿈 없는 공백의 폭을 구한다. 전각 공백은 1em이다. 기본 세벌식과 직결식은 받침이 잘리지 않도록 기준선 아래를 430단위로 둔다. 이전 파일과 줄 폭·높이가 다를 수 있다.
- **파일 형식**은 TTF와 WOFF를 지원한다. `exportFont`의 `woff` 값은 압축을 지원하지 않는 환경에서 `null`일 수 있다. WOFF2가 필요하면 소스 저장소의 `scripts/export_font_file.py --woff2`를 쓴다. 파일 크기는 글자 범위와 윤곽에 따라 달라진다.
- **입구**는 글꼴 작업실 자소판 페이지 "글꼴 파일(TTF)로 내보내기"(편집 중인 자소판)와 머리 막대 내보내기 ▾의 '글꼴 파일(TTF)'(원소 획·그림 세트 글꼴과 미리보기 디자인), 글꼴 시험대의 "글꼴 파일 받기"(그림 자소 글꼴), 저장소 CLI `python scripts/export_font_file.py --font pixel --out tmp/pixel.ttf --woff2 tmp/pixel.woff2 --compare`(원소 획은 `--font sebul`, 그림 세트는 `--font sebul --jamo-set pilgi-box`)다. 작업실은 시작할 때의 파일명·글꼴 CSS·자소판을 고정해 별도 그림자 트리에서 측정한다.
- **한계**: 글꼴 파일은 단색이다. 획 보정과 벡터 자소의 `non-scaling-stroke`는 들어가지 않고, 영문·숫자는 넣지 않는다. 원소·그림 세트 재료의 획 묶음 문맥 잘림(`clip-path: inset`)은 2026-11-07부터 마디의 칸 좌표로 옮겨 볼록 사각형으로 자른다(잘린 칸은 `report.clipped`, inset이 아닌 모양만 `report.unclipped`). 속 빈 획(꾸밈의 outline)은 속이 찬 획으로 나간다. 글꼴 전체를 만드는 시간은 기기와 재료에 따라 몇 초에서 수십 초다.
- **거절**: 내보낼 글자가 없으면 빈 TTF를 돌려주지 않고 `error.code`가 달린 오류(`error.name` `"FontKkuExportError"`, `error.font`·`error.jamoSet`)를 던진다. 화면에는 코드를 보고 까닭을 쓴다(작업실·글꼴 시험대가 그렇다). CLI `scripts/export_font_file.py`는 거절이면 종료 코드 2다.

  | 코드 | 까닭 | 더 실린 값 |
  |---|---|---|
  | `EXPORT_UNSUPPORTED_FACE` | 재료가 글꼴 파일이 되지 않는다 — 기기 글꼴(`device`·`system`). 0.1.4-rc.4까지는 원소 획(`element`)과 세벌·고딕에 건 8칸 그림 세트(`svg`, `frame: "box"`)도 이 코드였다 | `error.face` |
  | `EXPORT_FONT_NOT_LOADED` | 그 글꼴 CSS가 문서(`root`)에 없다 — 필요할 때 받기가 실패했거나 꺼졌거나 글꼴 id 오타 | |
  | `EXPORT_JAMO_SET_NOT_LOADED` | `jamoSet`이 등록되지 않았다(`profiles/<세트>.jamo.js`·`FontKku.registerJamo`) | |
  | `EXPORT_DYNAMIC_UNSUPPORTED` | 기본·역할·규칙·조각 지정이나 대체 목록에서 생성기를 가리킨다. 현재 문장에 없는 받침에만 있어도 해당한다. | |
  | `EXPORT_MIXED_UNSUPPORTED` | 혼합 디자인이고 위에서 가리키는 생성기가 없다. 원천 목록에만 생성기를 둔 경우도 포함한다. | |
  | `EXPORT_NO_HANGUL` | `text`에 한글 음절(U+AC00–D7A3)·호환 자모가 없다(NFC로 맞춘 뒤, 빈 문자열 포함) | `error.skipped` |
  | `EXPORT_SOURCE_CHANGED` | 묶음 사이에 측정 트리의 시트나 글꼴 변수, 표본의 디자인·그림 세트가 바뀌었다. 글꼴과 무관한 `<style>`을 더해도 멈춘다. 측정 트리와 등록 내용을 그대로 두고 다시 시도하거나 코어와 글꼴 CSS를 따로 실은 그림자 트리를 `root`로 준다. 문서에도 코어 CSS가 있어야 한다 — 그림자 트리에만 있으면 자소판의 주소가 상대 주소로 남아 `EXPORT_IMAGE_FAILED`가 된다. 페이지가 `body`를 다시 그리며 측정 상자를 지우거나, 그 상자를 담은 `root`를 `display: none`으로 숨겨도 이 코드다 | |
  | `EXPORT_NO_GLYPHS` | 쓰는 칸 그림에 잉크가 없다(빈 자소판, 읽지 못한 자소판). 첫 묶음의 자리를 잴 때 측정 상자, 원점이나 표식이 `display: none`으로 사라져도 이 코드로 거절한다 | `error.missing` |
  | `EXPORT_IMAGE_FAILED` | 칸 그림이나 자소판을 열거나 읽지 못했다. 직접 그린 자모와 그림 세트는 CSP `img-src`에 `data:`가 있어야 읽는다. 원소 획과 자소판은 `data:` 없이 된다. 다른 출처의 자소판은 서버가 `Access-Control-Allow-Origin`을 보내지 않으면, `file://`의 자소판은 엔진에 따라(Chromium·WebKit) 이 코드다 | |
  | `EXPORT_DESIGN_UNSUPPORTED` | `design`에 디자인 JSON(객체)을 넘겼거나, `design` 이름을 줬는데 표본 바탕 요소에 그 디자인이 걸리지 않았다(등록되지 않음·이름 문법·그림 자소 글꼴·페이지가 덮음). 0.1.4까지는 디자인으로 그린 원소·그림 세트 바탕 요소도 이 코드였다 — 0.1.5부터 `design: "<이름>"`으로 내보낸다 | `error.design`(넘긴 이름)·`error.designStatus`(`DESIGN_NOT_REGISTERED` 등) |
  | `EXPORT_GLYPH_MAPPING_UNSUPPORTED` | 단일 디자인에 문자 매핑(구조화 후보·잠금)이 있거나 그린 바탕 요소에 매핑이 보인다. 혼합 디자인은 동적·혼합 거절 사유를 우선한다. | |

  그림자 트리에서만 자소판의 상대 주소가 틀리거나 획 굵기가 다르면 [CSS 속성 등록](browser-runtime-design.md#그림자-트리와-css-속성-등록)을 확인한다. 공개판 0.1.7에서는 트리와 문서 양쪽에 코어 CSS를 연결한다.

  성공해도 `report.skipped`(`text`에서 한글이 아니라 넣지 않은 글자, 공백 빼고)와 `report.missing`(칸이 없거나 비어 넣지 못한 글자 — 다른 글꼴로 대체된다)을 본다. 원소·그림 세트 재료는 `report.unclipped`(inset이 아니라 적용하지 못한 문맥 잘림 수)도 본다. 타입은 `font-kku-export.d.ts`의 `ExportErrorCode`·`ExportReport`.

입문용 `sprite-example`에서 음절 ‘값’의 받침은 ㅂ과 ㅅ의 칸을 조립한다. 호환 자모 ‘ㅄ’을 단독으로 넣으려면 그 낱자 한 칸이 필요하다. 이 자소판에는 ㄳ·ㄵ·ㄶ·ㄺ·ㄻ·ㄼ·ㄽ·ㄾ·ㄿ·ㅀ·ㅄ 낱자 칸이 없어 전체 파일의 `missing`에 이 열한 자가 남는다. [위치 시험](../../TESTING.md)에서도 음절과 낱자를 나누어 본다.

### 글꼴 파일에 정한 위아래 범위

`hhea`와 `OS/2`의 `usWin`은 위로 1,000, 아래로 280을 둔다. 0.1.8에서는 받침이 깊은 기본 세벌식과 직결식의 아래만 430으로 정했다. 이 두 배치는 `sTypo`도 같은 위아래 값에 줄 틈이 0이다. 나머지는 `sTypo`에 880, −120과 줄 틈 280을 쓴다. 글자를 골라 내보낼 때마다 줄 높이가 달라지지 않도록 배치에 따라 고정한다.

손으로 그린 획은 이 범위를 벗어날 수 있다. 실제 파일에 넣은 글자마다 `glyf`에 적은 경계와 `hhea`를 비교한다. 사용하지 않은 칸을 포함하는 `head`나 앱이 실제로 자르는 위치를 재는 검사가 아니다. 문맥 잘림을 적용하지 못한 `unclipped`와도 따로 센다.

0.1.8의 `report.verticalOverflow`는 한 글자라도 범위를 넘을 때만 있다. 위아래를 모두 넘은 글자도 `count`에 한 번만 더한다. `examples`는 내보내는 순서로 최대 다섯 자다. `above`와 `below`는 각 방향으로 가장 멀리 벗어난 거리다(1em은 1,000). 경고가 있어도 원래 좌표와 줄 간격으로 파일을 내려받는다.

## 파생 그림 자소 글꼴

[등록 목록](../../spec/fonts.json)에서 `derivedFrom: "sprite-system"`인 글꼴이 이 경로를 쓴다. `sprite-example`은 별도 두 줄 견본이다. [글꼴 고르는 법](../../skill/fonts.md)에서 판마다 쓸 수 있는 이름과 쓰임을 확인한다.

| 무엇을 바꾸나 | 예 | 확인할 곳 |
| --- | --- | --- |
| 곧은 획에 입히는 질감 | `pixel`·`dojang`·`chalk`·`crayon`·`jasu` | `TEXTURES`와 칠 방식. 도트는 칸마다 격자를 맞춰 위치를 한 번 더 보정한다. 크레용은 밀랍의 투명도를 남기고 CSS로 역할별 색을 칠한다. |
| 획의 경로와 굵기 | `pilgi`·`dunggeun`·`butgeul` | 필기의 기울기와 휨, 둥근 펜의 끝과 모서리, 붓펜의 채운 윤곽을 `SKELETONS`에서 그린다. 세 글꼴은 마스크로 칠한다. |
| 제목용 획과 간격 | `chaekgalpi`·`golmok`·`bracket`·`nyang` 등 | 뼈대별 여백과 획 보정, 작은 크기에서 장식을 걷는 `detail`, 몸통의 배율과 글자 사이를 함께 확인한다. |
| 본문과 간판의 비례 | `bareun`·`madang`·`munjang` | `scripts/jamo_reading.js`의 획과 속공간, 글꼴 CSS 끝의 몸통 배율·글자 사이·공백·비한글 글꼴 설정을 함께 본다. |

소스 저장소의 `scripts/build_jamo_svg.js`는 `STYLES`가 고른 뼈대와 표현으로 칸을 그리고 `scripts/build_derived_fonts.js`는 바탕의 자리와 보정에서 시작한다. 파생 CSS에서는 주소를 해당 판으로 바꾸고 검정 그림자를 더하는 `--fy-*-dilate`를 뺀다. 대신 `compensate`인 판은 눌린 자리에서 굵게 그린 칸을 고른다. 뼈대의 `fit`이 켜지면 `scripts/jamo_title_spacing.css`의 간격과 굵기 보정이 들어가고 `displayFit`도 켜지면 문맥별 자리 보정을 더한다. 개별 글꼴의 손 보정은 생성 구간 밖에 있다. [파생 글꼴의 생성 범위](./style-profile-system.md#파생-글꼴의-생성-범위)를 함께 본다.

## 접근성

- 시각용 `part="root"`는 `aria-hidden="true"`다. 그 형제인 `part="sr-source"`에 화면에서만 숨긴 원문을 둔다. `data-source`는 원문을 다시 찾기 위한 값이다. 읽기 순서와 중복 낭독은 실제 보조 기술로 확인한다.
- 코어는 `forced-colors: active`에서 마스크가 비지 않도록 시스템 색으로 칠한다. 배경을 직접 정한 페이지는 `--fy-forced-ink`로 그 배경에 맞는 색을 지정할 수 있다. 배경 그림 칠과 마스크 칠은 따로 확인한다.

### 그림을 받지 못했을 때

[`FontKku.fontInfo(host).loaded`](./browser-runtime-design.md#글꼴-모델)는 코어와 글꼴 CSS의 적용 여부를 알려 준다. 자소판을 받았는지는 브라우저의 네트워크 기록과 실제 그림에서 따로 확인한다. `font-kku:loaderror`는 자동으로 받는 글꼴 CSS와 자모 세트 모듈 등의 실패를 알린다. CSS가 가리키는 배경·마스크 그림이 실패하면 이 사건 없이 빈칸이 남을 수 있다. 코어가 그림으로 칠하는 노드의 자체 글자를 투명하게 하고 `::first-letter` 크기를 0으로 두기 때문이다.

**자소판 경로가 달라졌다면** `@property --fy-sprite-url`이 최종 코어 CSS에 있는지 본다. 형식을 등록하면 글꼴 CSS가 있는 폴더를 기준으로 상대 주소를 푼다. 공개판 0.1.7의 코어 CSS를 `clean-css` 5.3.3으로 직접 줄이면 경고와 함께 이 등록과 `@starting-style`이 빠진다. 이때 `profiles/pixel.svg`를 해당 글꼴 CSS의 상위 폴더에서 찾게 된다. 이 조합에서는 코어 CSS 원본을 쓰고 위치를 유지한다. 축소한 파일이 만들어져도 실제로 요청한 그림 주소와 표시를 검사한다.

일시적인 오류 뒤에는 서버가 돌아왔는지 확인하고, 자동 받기 기준 주소가 있는 문서의 연결된 바탕 요소에 `FontKku.retryFont(host)`를 호출한다. 이 함수가 바탕 요소를 돌려준 뒤에도 그림을 다시 확인한다. WebKit에서는 같은 문서가 실패한 그림 주소를 기억해 페이지를 다시 열어야 할 수 있다(소스 저장소 `TODO_LIST.md`의 공개판 알려진 문제 api-36). 반드시 읽어야 하는 안내는 그림을 받지 못한 상태에서도 원문을 볼 수 있는 경로를 마련한다.

## 크기와 고해상도

- `--fy-sprite-cell`(기본 `1em`)을 `em` 기반으로 두면 바탕 요소의 `--fy-size` 변화에 자동으로 비례한다.
- 코어 그림 자소 재료 규칙은 `inline-size` / `block-size`를 `--fy-sprite-cell`로 고정해 투명 텍스트의 글자 메트릭이 PNG 표시 영역을 자르지 않게 한다.
- `scripts/build_sprite.py --scale 1 --scale 2 --scale 3`는 `out.png`, `out@2x.png`, `out@3x.png`를 만들고 CSS에는 등록 URL 변수 세 개와 `--fy-sprite-image: image-set(var(--fy-sprite-url) 1x, …)`를 기록한다.
- 글꼴 작업실 자소판 페이지(`studio/index.html`, 메뉴 "자소판 그리기")은 불러온 자소판을 그 해상도 그대로 원본 캔버스로 편집한다. 내보내기는 PNG 칸 크기(원본·64·128·192·256px)를 고르거나 1x·2x·3x 배율 세트(`build_sprite.py --scale 1 --scale 2 --scale 3`과 같은 `@2x`/`@3x` 이름)를 내려받고 글꼴에 `--fy-sprite-url-2x/-3x`·`--fy-sprite-image: image-set(...)`을 연결한다. 래스터 품질은 `--fy-sprite-rendering`과 다시 샘플링 방식을 함께 정한다. 작은 글씨 보정은 글꼴 수준 사전 설정(`--fy-sprite-zoom/crop-*/dilate`)과 페이지 전용 `--fy-optical-sprite-*`(미리보기에만 덧씌움, 페이지 CSS 복사)로 나뉜다. 구조는 [글꼴 작업실](./font-studio.md)의 재료 탭 절을 본다.
- 작은 글씨 가독성 보정은 글꼴 수준 그림 자소 표시 변수(`--fy-sprite-zoom`, `--fy-sprite-crop-x/y`, `--fy-sprite-dilate`)로 글꼴 CSS에 선언하고, 글꼴 작업실 전역 변수 패널의 그림 자소 항목에서 편집한다. 페이지 전용 `--fy-optical-sprite-*` 사전 설정과 `--fy-sprite-filter`는 글꼴 값을 항상 이긴다.
- SVG 자소판은 배율 세트가 필요 없다 — 브라우저가 표시 크기에 맞춰 다시 그린다. 래스터 품질(`--fy-sprite-rendering`)은 PNG에만 뜻이 있다.
- 고해상도 PNG(2× / 3×)를 쓰더라도 `background-size`는 논리 칸 크기(`em`)와 선택적 crop/zoom 변수로 계산하므로 자연스러운 배율이 보장된다.
- 대안으로 WebP / AVIF 자소판을 써서 파일 크기를 줄일 수 있다. 런타임은 파일 형식을 가리지 않는다.

## 제한 사항

- 자소판은 호환 자모 표에 있는 칸만 찾는다. 머리 음절과 겹받침 처리는 [나누기와 칸의 관계](#같은-글자를-몇-칸으로-그리나)를 따른다.
- 평문 모드(`renderText()`)는 그림 자소 경로를 쓰지 않는다. 순수 자소 평문 출력 전용이다.
- 스타일시트의 `load` 사건으로 그림을 받았다고 판단할 수 없다. [그림을 받지 못했을 때](#그림을-받지-못했을-때)를 본다.
- 로컬 한글 글꼴 자동 탐색은 아직 없다. `--from-font`는 명시적 경로를 넘겨야 한다.

## 구현된 런타임 공개 범위

- **`data-sprite-jamo-*` + `--fy-sprite-jamo-index` 노출** — 완료. 자음·모음·통짜 겹받침의 종류별 행 안 인덱스를 노출한다.
- **코어 그림 자소 재료 규칙** — `font-kku.css`의 "Sprite material (ADR-008 §5)" 규칙과 런타임이 바탕 요소에 찍는 `data-fy-material`/`data-fy-sprite-kinds`(`system`이 아닌 글꼴만). 그림 칠과 칸 선택은 `--fy-sprite-*` 변수로 정한다.
- **시작용 그림 자소 템플릿** — [`profiles/sprite-example.css`](../../profiles/sprite-example.css) + [`profiles/sprite-example.svg`](../../profiles/sprite-example.svg) (가는 둥근 획의 낱자, 2행).
- **실사용 수준 그림 자소 예제** — [`profiles/sprite-system.css`](../../profiles/sprite-system.css) + [`profiles/sprite-system.svg`](../../profiles/sprite-system.svg). 종성·겹받침·두 문맥 행을 포함하는 6행 자소판에 실측 적합한 배치를 얹었다.
- **SVG 자소판 생성기** — 저장소 전용 `scripts/build_jamo_svg.js` + 자리 상자 [`spec/sprite-layout.json`](../../spec/sprite-layout.json). 기본 제공 자소판(획 뼈대 × 획 표현)을 그리고 `--guide`로 안내 SVG를 낸다.
- **PNG 빌드 도우미** — 저장소 전용 `scripts/build_sprite.py`. 칸별 PNG 그림이나 글꼴 파일에서 래스터 자소판을 만든다. 두 가지 입력 모드 + 검증/보고서/다중 배율(글꼴 파일은 재배포가 허용된 것만 쓴다):
  ```bash
  # 자모 이미지 디렉토리(consonants/vowels)에서 생성 + report + multi-scale
  python3 scripts/build_sprite.py --from-dir ./glyphs --out my-sprite.png --css-out my-sprite.css --report-out my-sprite.json --font-name my-sprite --scale 1 --scale 2

  # 폰트 파일에서 렌더링(starter 샘플 재생성용)
  python3 scripts/build_sprite.py --from-font /path/to/font.ttf --out my-sprite.png --css-out my-sprite.css --font-name my-sprite

  # missing-jamo를 에러로 취급
  python3 scripts/build_sprite.py --from-dir ./glyphs --out my-sprite.png --fail-on-missing
  ```
- **그림 자소 보기** — [공개판](https://font.tty.link/sprite-demo.html)(사이트 저장소의 `src/sprite-demo.html`): 기기 글꼴과 `sprite-example`/`sprite-system` 그림 자소 경로를 비교한다.
- **브라우저 저작 도구** — [글꼴 작업실](./font-studio.md) 자소판 페이지([`studio/index.html`](https://font.tty.link/font-studio.html)): 자소판을 원본 캔버스로 편집(펜·지우개·채우기·직선, 칸 복사·붙여넣기, 기기 글꼴로 칸 채우기), 미리보기 자소 클릭으로 칸 선택, blob 덮어쓰기로 즉시 미리보기, 행별 사용 칸 기준 빈 칸 진단, PNG·CSS·프로젝트 JSON v2 내보내기, ADR-006 v1 프로젝트 가져오기.

## 향후 개선안

- **로컬 글꼴 자동 탐색.** 실행 환경에서 쓸 수 있는 한글 글꼴을 자동으로 찾아 `--from-font` 기본값으로 쓴다.

## Change Log
- 2026-12-29 음절별로 자소판의 칸을 다시 찾는 차례와 처음 보는 칸을 기다리는 조건을 정리했다.
- 2026-12-29에 자소판과 벡터를 준비하는 순서, 칸 번호와 해독한 그림의 보관 범위를 명시했다.
- 2026-12-28에 자소판 주소 해석, 내보내기 묶음 크기와 윤곽을 읽는 두 줄의 수명을 적었다.
- 2026-12-27에 [나누기에 따른 칸 선택](#같은-글자를-몇-칸으로-그리나), [파생 글꼴의 보정](#파생-그림-자소-글꼴), [그림 받기 실패와 복구](#그림을-받지-못했을-때)를 현행에 맞췄다.
- 2026-12-27에 [파일 내보내기](#글꼴-파일로-내보내기)에서 표식을 넣는 앞뒤의 검사와 임시 캔버스의 수명을 적었다.
- 2026-12-26에 [혼합 디자인에서 칸을 참조하는 방법](#혼합-디자인에서-다른-판의-칸-빌리기)과 [내보낸 글꼴의 폭과 줄 높이](#글꼴-파일로-내보내기)를 보완했다.
- 2026-12-23: 자소판이 글자 크기에 따라 그림을 바꾸는 방식(`detail`·`small`)과 자리의 `size`를 1em으로 두는 규칙을 적음
- 2026-11-08: 글꼴 파일로 내보내기 — `design` 이름 옵션(디자인으로 그린 원소·그림 세트 바탕 요소를 작업실 미리보기와 같은 글꼴로), `EXPORT_DESIGN_UNSUPPORTED`의 뜻을 '디자인 JSON 또는 걸리지 않은 디자인 이름'으로(`error.designStatus`)
- 2026-11-06: 글꼴 파일로 내보내기 — 원소 획·칸 계약 그림 세트 재료(ADR-015 §7)의 입구·원점·한계, `EXPORT_UNSUPPORTED_FACE`는 기기 글꼴 재료만, `EXPORT_DESIGN_UNSUPPORTED`의 `error.design`, `report.unclipped`
- 2026-10-31: 머리말을 공통 형식으로. CSS 글꼴의 재료를 원소 기본(ADR-024)으로 고치고, 자소판 재료가 모양·디자인을 받지 않는다는 경계(ADR-030 §1)를 적음(PLAN-DOCS-001)
- 2026-10-17: 그림 자소 보기 페이지 경로를 사이트 저장소 `src/`로(ADR-029)
- 2026-10-10: 획 뼈대 × 획 표현(`SKELETONS` × `TEXTURES`) 생성기 절, 새 그림 자소 글꼴 `pilgi`·`dunggeun`·`butgeul`, 그림 자소에 거는 꾸밈 `kku-look-*`(ADR-017) 추가
- 2026-10-10: 글꼴 파일로 내보내기(ADR-015) 절 추가
- 2026-10-10: 마스크 칠(ADR-014) — `--fy-sprite-paint: mask`, `--fy-sprite-fill` 절 추가
- 2026-10-10: 벡터 자소(ADR-013) — `jamo-set`, `FontKku.registerJamo`, 재료 표면 `vector`, 기본 제공 자모 세트 모듈 절 추가
- 2026-10-09: 기본 제공 자소판을 직접 그린 SVG로 교체(ADR-011) — "SVG로 그리는 자소판"(칸 형식·자리 상자·가장자리 여백·획 정의) 절 추가, 파생 자소판을 SVG 생성기 기준으로 갱신, `build_material_sheets.py` 제거
- 2026-10-09: `--fy-sprite-rendering`(자소판 보간) 계약 추가, 글꼴 작업실 재료 탭의 칸 크기·배율 세트 내보내기·래스터 품질·작은 글씨 보정 설명 갱신
- 2026-09-27: 계약 정규화 — 코어가 `--fy-sprite-url`(+`-2x`/`-3x`)을 `<url>`로 등록해 자소판이 글꼴 파일 기준으로 풀린다(a00d624 404 수정), 다중 배율은 `--fy-sprite-image`. 획 보정은 자리 대체 순서 `--fy-<slot>-dilate`(글꼴 수준 기본 `--fy-sprite-dilate`), `--fy-sprite-filter`·`--fy-optical-sprite-*`는 페이지 전용. `sprite-system` 보정 블록을 기본 깊이의 자리 기하로 재생성
- 2026-09-25: 그림 자소 재료 코어화(ADR-008 §5) 반영 — 코어 규칙이 자소판을 칠하고 글꼴은 `--fy-sprite-url/kinds/cell/cols/rows/row/dilate`만 선언, 바탕 요소 `data-fy-material`·`data-fy-sprite-kinds` 적용 조건, v1 `--sprite-*` 예시 제거
- 2026-09-25: 옛 PoC 페이지 Sprite Editor 제거 — 저작 도구 항목과 편집기 배율·광학 설명을 글꼴 작업실 재료 탭 기준으로 교체
- 2026-09-24: 글꼴 계약 v2(ADR-008) 반영 — 레이어·메타데이터, `--fy-sprite-row` 행 선택과 단일 위치식, `build_sprite.py` 생성 마커 보존 규칙
- 2026-08-13: 기본 제공 `sprite-system`의 6행(기본·종성·겹받침·문맥) 계약과 런타임/데모 공개 범위 반영
- 2026-07-10: TRK-032 Sprite Studio 스키마 v1 저장/가져오기, 기록·도구·터치·진단과 검증 경로 반영
- 2026-07-10: 그림 자소 CSS의 바탕 요소 적용 조건을 정본 `data-fy-font`로 전환
- 2026-04-24: 기본 제공 CSS 글꼴 목록을 `sebul`/`gothic` 기준으로 정정하고 그림 자소 편집기의 현재 구현/남은 항목을 추가
- 2026-04-21: 자소판 계약을 초/중/종 3행에서 자음/모음 2행으로 바꾸고 `data-sprite-jamo-*` 조회 속성을 추가
- 2026-04-19: 빌드 도우미에 missing-jamo 보고, `--fail-on-missing`, 다중 배율 출력, CSS 해시 주석/image-set 경로를 반영
- 2026-04-18: 초안
