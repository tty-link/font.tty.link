# font-kku

`font-kku`(폰꾸)는 한글 음절을 초성·중성·종성으로 분해해 다시 조립하고, CSS·그림·씨앗값(`seed`)·상태로 자소마다 모양과 움직임을 제어하는 한글 조형 도구입니다. 브라우저 DOM에 그리는 것이 주 경로이고, 같은 명세를 따르는 2줄 평문 모드와 Python/Go/Rust/Ruby 보조 렌더러도 제공합니다.

**사이트** [font.tty.link](https://font.tty.link/) · **npm** [`@tty.link/font-kku`](https://www.npmjs.com/package/@tty.link/font-kku) · **AI 설명서** [SKILL.md](https://font.tty.link/lib/skill/SKILL.md)

이 안내의 예제는 **0.1.9**를 씁니다. [설치한 판과 달라진 점](#설치판과-저장소)을 확인하세요. 기존 모양을 유지하려면 스크립트·확장·CSS·자소판을 기존 판에 함께 고정하세요.

## 무엇을 찾으세요?

| 질문 | 바로 가기 |
|---|---|
| 내 페이지에 어떻게 붙이나요? | [스크립트 한 줄](#한-줄-설치) · [입력으로 바뀌는 제목](#입력으로-제목-바꾸기) · [npm과 번들러](#npm--번들러) |
| React·Vue·Svelte에서는요? | [프레임워크별 쓰는 법](skill/setup.md#reactvuesvelte에서-쓰기) |
| 어떤 글꼴이 있나요? | [글꼴마다 분위기와 어울리는 바탕](skill/fonts.md) · [눈으로 보며 고르기](https://font.tty.link/fonts.html) |
| 크기와 간격은 어떻게 바꾸나요? | [속성 표](#두-가지-바탕-요소) |
| 초성·중성·받침 색을 따로 칠할 수 있나요? | [색 바꾸는 CSS](skill/styling.md#자소-고르기--part) |
| 글자를 움직이려면요? | [움직임](#움직임-변주-접근성) · [네온 깜빡임 같은 조합](skill/compose.md) |
| 내 글꼴을 만들 수 있나요? | [브라우저에서 그리기](https://font.tty.link/font-studio.html#draw) · [자모 그리는 법](skill/draw-jamo.md) · [작업실 안내](studio/README.md) · [내 앱에 작업실 붙이기](#내-앱에-작업실-붙이기) |
| 글꼴 파일(TTF)로 받을 수 있나요? | [글꼴 파일로 내보내기](#글꼴-파일로-내보내기) |
| 글자가 이상하게 보이거나 인쇄가 다르면요? | [증상별 해결](skill/troubleshooting.md) · [쓰지 말아야 할 곳](skill/SKILL.md#꼭-지킬-것) |
| 라이선스는 무엇인가요? | [MIT](#license) |

폰꾸의 목표, 이렇게 만든 까닭, 다음에 할 일은 [목적별 문서 지도](#목적별-문서-지도)에 있습니다.

![글꼴 모음 — 네온·스티커·레트로·색동·말랑·도트·도장·분필과 기본 제공 글꼴 4종](https://font.tty.link/lib/docs/images/font-library.png)

포스터, 제목, 배너, 짧은 강조 문구처럼 조형성과 상호작용이 중요한 글에 잘 맞습니다. 글자마다 관리 DOM을 만들기 때문에 일반 웹 글꼴이나 장문 본문 렌더러를 대신하지는 않습니다.

<!-- example: title-minimal -->
```html
<meta charset="utf-8">
<script src="https://cdn.jsdelivr.net/npm/@tty.link/font-kku@0.1.9/font-kku.min.js" data-fonts="sebul"></script>
<h1 class="font-kku" data-size="56">봄날</h1>
```

스크립트 한 줄이 런타임 옆의 `font-kku.css`와 `profiles/<글꼴>.css`를 함께 붙입니다([한 줄 설치](#한-줄-설치)). 주소의 `font-kku.min.js`는 jsDelivr가 즉석으로 만든 압축본이고, 소스를 읽을 때는 `.min`을 뺀 `font-kku.js`입니다.

글꼴 하나에 꾸밈·변주·움직임·상호작용을 클래스와 속성으로 얹어 **조합**할 수도 있습니다. 네온 칠은 세벌에도, 고딕에도, 도트 그림 자소에도 같은 클래스로 걸립니다([조합 — 여섯 축과 테마](#조합--여섯-축과-테마)).

```html
<!doctype html>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>을지로 네온</title>
<script src="https://cdn.jsdelivr.net/npm/@tty.link/font-kku@0.1.9/font-kku.min.js" data-fonts="gothic" data-addons="looks motion"></script>
<div style="background: #16172e; padding: 1.5rem">
  <font-kku font="gothic" class="kku-look-neon" animate="flicker" size="clamp(32px, 10vw, 64px)">을지로 네온</font-kku>
</div>
```

### 이럴 때 폰꾸

폰꾸는 **한글 글꼴을 직접 만드는 도구**입니다. ㄱ ㄴ ㅁ ㅅ ㅇ ㆍ ㅡ ㅣ 여덟 칸만 그리면 — 직접 그리든 AI에게 맡기든 — 나머지 자모와 한글 11,172자를 한글 원리대로 조립합니다. 보통 한글 글꼴은 2,350~11,172자를 한 자씩 그리고, 조합형도 자모 변형 약 344벌을 그립니다.

| 이런 문제가 있다면 | 폰꾸는 |
|---|---|
| 우리 가게만의 한글 글꼴을 갖고 싶은데 한글은 수천 자를 그려야 한다 · 꾸밈이 강한 무료 글꼴은 뷁·쳌 같은 글자가 빠진다 | 원형 8칸을 그리면 11,172자를 조립합니다(더 다듬으려면 24칸·40칸). 브라우저 작업실에서 그리고, 디자인 JSON·묶음 파일로 저장해 스크립트 한 줄과 `jamo-set`으로 씁니다 |
| AI에게 '우리만의 한글 글꼴'을 부탁하면 있는 글꼴을 골라 준다 | [설명서](https://font.tty.link/lib/skill/SKILL.md) 링크와 느낌만 주면 AI가 8칸을 SVG 경로(칸 자료 1KB 안팎)로 그려 HTML 한 장으로 돌려줍니다 — 그 답이 그대로 11,172자 글꼴입니다 |
| 'ㄱ만 좀 더 둥글게'라는 말에 글꼴을 다시 뽑아 올려야 한다 | 칸 하나를 다시 그으면 그 자모가 든 글자(ㄱ이면 3,444자)가 그 자리에서 함께 바뀝니다 |
| 손글씨 느낌인데 '하하하하'가 도장 찍은 듯 똑같다 | 자모마다 씨앗값으로 기울기·잉크·색이 따로 흔들립니다. `seed="auto"`면 매번 새로, `seed="민지"`면 그 이름만의 모양을 언제나 똑같이([씨앗 반응 글꼴](docs/ADR/ADR-016-seed-aware-fonts.md)) |
| 사용자가 입력한 문장의 받침만 떨어뜨리고 싶은데 고정 문구 애니메이션밖에 안 된다 | 어떤 문장이든 초성·중성·받침이 각자 노드라 따로 칠하고 따로 움직입니다(`animate="drop"`, `part` 선택자). 화면 읽기와 복사에는 원문이 남습니다 |

고정 문구에는 웹폰트 부분 집합이 더 가볍습니다. 폰꾸는 브라우저에서 JS로 짧은 제목을 조립합니다. 직접 그린 획과 그림은 [TTF로 내보낼 수 있습니다](#글꼴-파일로-내보내기). 기기 글꼴과 웹 효과는 HTML에서 사용하세요. [소개 페이지](https://font.tty.link/about.html)에서 쓰임과 한계를 확인하세요.

### 자소를 무엇으로 그리는가 — 재료

조립 구조는 하나이고 **재료만 다릅니다**. 기본은 원소 획이고, 나머지는 원소 획으로 안 되는 것이 있을 때 고릅니다.

| | **기본 · 원소 획** | **기기 글꼴** | **그림 — 그림 세트·자소판** |
|---|---|---|---|
| 자소 출처 | 한글의 원리대로 CSS로 긋는 획(ㅡ ㅣ ㆍ ○) | 방문자 기기의 한글 글꼴(같은 자리에 맞춰 잼) | 직접 그린 자모 그림 — 자모별 SVG 그림 세트, 또는 40칸 자소판(SVG·PNG) |
| 추가 로딩 | **없음** | **없음** | 세트 모듈 하나, 또는 자소판 1장(기본 제공 SVG는 글꼴에 따라 gzip 약 18~160KB) |
| 기기마다 | 한글 글꼴이 없는 기기에서도 같은 모양 | 자리는 같고 획 모양은 기기 글꼴을 따름 | 같은 모양 |
| 쓰는 곳 | 글꼴을 밝히지 않은 글(세벌식), `jikgyeol`·`sebul`·`gothic`·`malang` | 칠만 다른 꾸러미 글꼴(`neon`·`sticker` …), 또는 페이지 CSS `--fy-face: device` | `jamo-set="pilgi-box"`처럼 세벌·고딕에 거는 그림 세트, 또는 그림 자소 글꼴(`pixel`·`chalk`·`sprite-system` …) |
| 꾸미는 법 | 색·굵기(`--fy-element-width`)·속 빈 획·`drop-shadow` | 글자 칠(외곽선·`text-shadow`·`--fy-weight`) | 색(마스크 칠)·그림 다시 그리기 |

어느 재료든 글꼴은 CSS 파일 하나(+ 상대 경로 자산)입니다. 글꼴 CSS는 `@layer font-kku.font, font-kku.jamo, font-kku.context` 레이어 안에서 자리 → 자모 → 문맥 순으로 값을 좁혀 가며, 레이어 밖에 쓴 페이지 CSS가 언제나 마지막에 이깁니다. 계약은 [ADR-008](docs/ADR/ADR-008-font-contract-v2.md)을 따릅니다.

그림 자소 경로의 핵심은 **만들 부담이 자모 40칸뿐**이라는 점입니다. 11,172자를 쓰지 않고 자음·모음만 그리면 한글 전체가 만들어지므로, 글꼴 제작 도구 없이 웹·앱 캔버스에서 바로 자기 손글씨를 글꼴처럼 쓸 수 있습니다. AI로 생성한 자모 그림도 같은 방식으로 얹습니다.

재료가 다른 글도 한 페이지에서 섞어 쓸 수 있습니다 — 글자마다 `font`(나 `jamo-set`)만 다르게 주면 됩니다.

세벌·고딕 계열의 배치는 자모마다 정해진 표준 잉크 상자를 전제로 하고, 자모는 그 상자에 **한글의 원리대로 그립니다**([ADR-024](docs/ADR/ADR-024-hangul-principle-rendering.md)). 원소 획은 음절이 아닌 낱자 `ㅋㅋ`·`ㅘ`도 획으로 그리고, 획이 촘촘한 자모(ㄹ·ㅌ·겹받침)는 작은 글씨에서 틈이 열리게 조금 가늘게 긋습니다. 기기 글꼴 재료는 기기의 한글 글꼴(macOS의 Apple SD Gothic Neo, Android의 Noto Sans CJK·One UI Sans, Windows의 맑은 고딕)을 자모마다 재서 같은 자리에 맞춥니다([ADR-023](docs/ADR/ADR-023-device-face-fit.md)). 그림 세트는 원소 3개·원형 8자·자모 24자·40자 가운데 그린 만큼만 쓰고 나머지는 짝·가획·천지인과 선 조립(ㅎ = ㆍ + ㅡ + ㅇ)으로 만듭니다. 무엇으로 그리고 어떻게 조립할지는 디자인 JSON으로도 정합니다([디자인 API](#디자인-api-실험)).

### 한 서체에서 여러 글꼴 만들기

[자모 조합실](studio/font-mix.html)에서 ‘봄밤의 빵집’을 바꿔 보세요. **한 서체로**에서 Noto Sans KR이나 기기 기본 서체를 고르면 같은 자모로 만든 열두 가지를 비교할 수 있습니다. ‘수평선’은 낮고 넓게 펼치고 ‘질주’는 앞으로 기울입니다. **규칙으로**의 ‘짝꿍’은 ‘빵’의 ㅃ을 검은고딕과 개구체로 나눕니다. ‘첫머리’는 한글이 시작되는 자리를 강조합니다. **무작위로**에서는 ‘징검다리’의 자음과 모음을 따로 뽑아 보세요. 같은 번호와 설정으로 다시 열면 같은 조합이 나옵니다.

작업실의 글꼴 고르기에서도 열 수 있습니다. 마음에 드는 부분은 고정하고 나머지만 다시 뽑으세요. 편집 원본과 웹페이지를 받을 수 있습니다. [조합과 저장 방법](studio/README.md#자모-조합실)에 설명한 선택형 도구입니다. 기존 페이지의 기본 모양과 `font` 이름은 그대로입니다.

작은 글씨는 [가독성 검수실](studio/reading.html)에서 원래 모양과 비교해 보세요. [보정을 켜면](studio/README.md#작은-글씨를-비교하고-편집하기) 3판 사본을 만들 수 있습니다. 조합실과 검수실은 0.1.7부터 선택형 작업실 도구로 포함됐으며, 기존 1·2판 원본과 일반 페이지의 기본 출력은 그대로입니다.

기기 글꼴이 특정 크기에서 잘 맞는지 확인하려면 [선택 모듈로 보정 결과 읽기](docs/ARCHITECTURE/shape-material-design.md#기기-글꼴-보정-결과-읽기)를 보세요. `@tty.link/font-kku/device`는 음절별로 보정한 곳과 기존 맞춤을 유지한 곳을 알려 줍니다.

## 결과 미리보기

`sebul` — 포스터 제목용 세벌 글꼴. 글꼴 이름을 비웠을 때 나오는 기본 세벌식과는 다른 모양(네모꼴)입니다

![sebul로 그린 오늘의 서울은 따뜻하다](https://font.tty.link/lib/tests/baselines/darwin-chromium/sebul-sentence-1.png)

`gothic` — 음절 높이를 묶는 네모꼴 조합

![gothic으로 그린 오늘의 서울은 따뜻하다](https://font.tty.link/lib/tests/baselines/darwin-chromium/gothic-sentence-1.png)

## 빠른 시작

### 입력으로 제목 바꾸기

아래를 UTF-8로 `index.html`에 저장해 인터넷이 연결된 브라우저에서 여세요. ‘마음과 값’을 입력하면 화면과 탭 제목이 같이 바뀝니다. 입력을 지우면 ‘봄날’로 돌아옵니다.

<!-- example: title-cdn -->
```html
<!doctype html>
<html lang="ko">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>봄날</title>
<style>
  body { display: grid; justify-items: center; margin: 12vh 1rem; color: #245343; background: #fffbf2; }
  h1, label, input { min-width: 0; max-width: 100%; box-sizing: border-box; }
  input { font: inherit; padding: .5em; }
</style>
<script src="https://cdn.jsdelivr.net/npm/@tty.link/font-kku@0.1.9/font-kku.min.js" data-fonts="sebul"></script>
<h1 class="font-kku" data-size="56" data-wrap-unit="glyph">봄날</h1>
<label>제목 입력 <input placeholder="예) 마음과 값"></label>
<script>
  const title = document.querySelector("h1");
  const input = document.querySelector("input");
  const initial = document.title;
  title.addEventListener("font-kku:loaderror", event => console.warn(event.detail.url));
  window.addEventListener("load", () => {
    const ready = window.FontKku?.fontInfo(title)?.loaded;
    const plain = ready ? null : document.createElement("h1");
    if (plain) title.replaceWith(plain);
    function update() {
      const text = input.value.trim() || initial;
      document.title = text;
      if (plain) plain.textContent = text;
      else if (text !== title.dataset.source) FontKku.refresh(title, { text });
    }
    if (!ready || input.value) update();
    input.addEventListener("input", update);
  });
</script>
</html>
```

`data-fonts="sebul"`은 CSS를 미리 받습니다. 제목의 글꼴은 따로 고릅니다. 위처럼 생략하거나 `data-font="auto"`를 쓰면 기본 세벌식이고, `data-font="sebul"`을 쓰면 네모꼴입니다. 전용 태그에서는 `font="auto"`와 `font="sebul"`입니다.

### npm / 번들러

Node.js 18 이상과 npm을 씁니다. 빈 폴더에서 사용할 판을 고정해 설치합니다. 예제에서는 esbuild로 브라우저용 JS와 CSS를 만듭니다.

<!-- example: title-install -->
```sh
npm init -y
npm install --save-exact @tty.link/font-kku@0.1.9
npm install --save-dev --save-exact esbuild@0.25.12
mkdir public
```

**`public/index.html`**에 제목과 입력창을 놓습니다. JS에서 가져온 CSS는 별도 파일로 나오므로 `<link>`를 꼭 넣으세요.

<!-- example: title-html -->
```html
<!doctype html>
<html lang="ko">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>봄날</title>
<style>
  body { display: grid; justify-items: center; margin: 12vh 1rem; color: #245343; background: #fffbf2; }
  h1, label, input { min-width: 0; max-width: 100%; box-sizing: border-box; }
  input { font: inherit; padding: .5em; }
</style>
<link rel="stylesheet" href="./main.css">
<script type="module" src="./main.js"></script>
<h1 class="font-kku" data-size="56" data-wrap-unit="glyph">봄날</h1>
<label>제목 입력 <input placeholder="예) 마음과 값"></label>
</html>
```

**`main.js`**는 `package.json` 옆에 둡니다. 모듈이 문서 준비 후 실행되면 폰꾸가 제목을 찾아 그립니다.

<!-- example: title-js -->
```js
import FontKku from "@tty.link/font-kku";
import "@tty.link/font-kku/font-kku.css";
import "@tty.link/font-kku/profiles/sebul.css";

const title = document.querySelector("h1");
const input = document.querySelector("input");
const initial = document.title;
input.addEventListener("input", () => {
  const text = input.value.trim() || initial;
  document.title = text;
  if (text !== title.dataset.source) FontKku.refresh(title, { text });
});
```

아래 명령을 실행하고 [제목 페이지](http://127.0.0.1:8000/)를 엽니다. 코드를 바꾸면 Ctrl+C로 서버를 끄고 두 명령을 다시 실행합니다. AI 에이전트나 백그라운드 작업에서 서버가 바로 꺼지면 [켜 두는 법](skill/setup.md#npm--번들러)을 봅니다.

<!-- example: title-run -->
```sh
npx esbuild main.js --bundle --format=esm --loader:.svg=file --outdir=public
npx esbuild --servedir=public --serve=127.0.0.1:8000
```

**React·Vue·Svelte에서는** 바뀌는 글을 넘기는 방법이 프레임워크마다 다릅니다. React와 Vue는 문자열 하나로 만들어 넣고, Svelte는 `{#key text}`로 감쌉니다. 그러지 않으면 화면이 옛 글에 머물거나 앱이 멈출 수 있습니다. 감싸는 컴포넌트와 TypeScript 선언, Next.js에서 부르는 때, 다른 프레임워크는 [프레임워크별 쓰는 법](skill/setup.md#reactvuesvelte에서-쓰기)에 있습니다.

**나중에 문구를 추가하려면** 위 `main.js` 끝에 아래를 붙입니다. `<font-kku>`는 연결될 때 자동으로 그려집니다. 나중에 만든 `.font-kku`에는 `upgrade`를 호출합니다. 그림 자소 글꼴은 CSS가 참조하는 그림까지 필요합니다. 위 `--loader:.svg=file`이 자소판을 복사하고 CSS의 상대 주소를 맞춥니다. 배포할 때는 `public/` 안의 그림도 함께 옮기세요.

<!-- example: title-late -->
```js
import "@tty.link/font-kku/profiles/pixel.css";

const note = document.createElement("p");
note.className = "font-kku";
note.dataset.font = "pixel";
note.textContent = "오늘의 문장";
document.body.append(note);
FontKku.upgrade(note);
```

**문제가 생기면** 먼저 개발자 도구에서 JS와 두 CSS의 경로를 확인합니다. npm 예제에서는 두 CSS가 `main.css`로 합쳐집니다. 원문은 `title.dataset.source`, 실제 글꼴과 재료는 `FontKku.fontInfo(title)`로 봅니다. `loaded`가 `false`이면 같은 문서에 기본 CSS와 요청한 글꼴 CSS가 모두 적용됐는지 확인하세요. 그린 뒤 `textContent`에는 자모까지 섞입니다. 일반 스크립트 예제는 런타임이나 CSS를 받지 못하면 일반 제목으로 원문을 표시합니다. 자동으로 받는 글꼴의 오류는 해당 요소의 `font-kku:loaderror` 이벤트에서 `event.detail.url`로 확인할 수 있습니다.

### 내 앱에 작업실 붙이기

작업실은 별도 문서를 여는 선택 기능입니다. **JS만 묶으면 작업실의 `index.html`과 CSS가 빠집니다.** 아래는 빈 폴더에서 시작해 `/editor/`에 붙이는 예입니다. 서버에는 `public/`만 올립니다.

<!-- example: studio-install -->
```sh
npm init -y
npm install --save-exact @tty.link/font-kku@0.1.9
npm install --save-dev --save-exact esbuild@0.25.12
mkdir -p public/editor
```

**`copy-studio.mjs`**를 `package.json` 옆에 둡니다. 작업실이 나중에 여는 자소판, 검수와 내보내기 도구도 같은 상대 경로를 씁니다.

<!-- example: studio-copy -->
```js
import { cpSync } from "node:fs";
import { basename } from "node:path";

const skip = new Set(["README.md", "index.js", "mount.js", "font-kku-publish-check.js"]);
const src = "node_modules/@tty.link/font-kku";
for (const file of [
  "studio", "authoring", "profiles", "spec/fonts.json",
  "font-kku.js", "font-kku.css", "font-kku-looks.css", "font-kku-export.js", "font-kku-device.js",
  "LICENSE", "THIRD_PARTY_NOTICES.md"
]) {
  cpSync(src + "/" + file, "public/editor/kku/" + file, {
    recursive: true,
    filter: path => !skip.has(basename(path)) && !/\.(mjs|ts|mts)$/.test(path)
  });
}
```

**`public/editor/index.html`**에 작업실을 넣을 자리와 두 버튼을 둡니다.

<!-- example: studio-html -->
```html
<!doctype html>
<html lang="ko">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>내 글꼴 작업실</title>
<button id="save" disabled>편집 원본 저장</button>
<button id="close" disabled>작업실 닫기</button>
<div id="editor"></div>
<script type="module" src="./editor.js"></script>
</html>
```

**`editor.js`**를 `package.json` 옆에 둡니다. `studioUrl`은 사용자가 열 HTML 기준입니다. 서로 다른 작업에는 서로 다른 `draftKey`를 주어 브라우저 초안을 분리하세요. 이 예제는 새 작업용입니다. 원본을 다시 열 때는 `setText` 대신 `await studio.loadProject(pkg)`로 읽어 온 묶음을 넘기세요.

<!-- example: studio-js -->
```js
import { mount } from "@tty.link/font-kku/studio";

export const studio = mount(document.querySelector("#editor"), {
  studioUrl: "./kku/studio/index.html",
  draftKey: "my-app:spring"
});
await studio.ready;
await studio.setText("마음과 값");

const save = document.querySelector("#save");
const close = document.querySelector("#close");
save.disabled = close.disabled = false;
save.onclick = async () => {
  const pkg = await studio.exportPackage();
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([JSON.stringify(pkg)], { type: "application/json" }));
  link.download = pkg.manifest.id + ".font-kku.json";
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
};
close.onclick = () => {
  studio.destroy();
  save.disabled = close.disabled = true;
};
```

아래 명령을 실행하고 [삽입한 작업실](http://127.0.0.1:8000/editor/)을 엽니다. ‘마음과 값’이 보이면 **편집 원본 저장**을 누릅니다. 파일을 확인한 뒤 **작업실 닫기**를 누르면 프레임과 연결이 해제됩니다.

<!-- example: studio-run -->
```sh
node copy-studio.mjs
npx esbuild editor.js --bundle --format=esm --outdir=public/editor
npx esbuild --servedir=public --serve=127.0.0.1:8000
```

`--format=esm`은 삽입 모듈이 쓰는 `import.meta.url`과 최상위 `await`를 유지합니다. 문서가 열리지 않으면 먼저 `/editor/kku/studio/index.html`과 `/editor/kku/spec/fonts.json`을 확인합니다. `exportPackage()`는 편집용 묶음을 돌려줍니다. TTF는 작업실에서 별도로 받습니다.

복사한 `kku/` 폴더는 약 20MB입니다(0.1.7은 약 7MB). 대부분은 그림 자소 글꼴의 자소판입니다. 작업실을 여는 사람이 처음 받는 파일은 압축하지 않아도 4MB보다 작고, 자소판은 그 글꼴을 고를 때 받습니다.

## 설치와 확장 옵션

### 한 줄 설치

`data-fonts` 속성을 단 classic `<script>`로 런타임을 불러오면, 스크립트 주소를 기준으로 `font-kku.css`와 나열한 글꼴의 `profiles/<이름>.css`를 처음부터 붙입니다(미리 받기). 나열하지 않은 글꼴은 **필요할 때 받습니다** — 그 글꼴을 쓰는 요소가 화면 가까이 오면 런타임이 CSS 한 장(그림 자소면 자소판도)을 그때 받습니다([ADR-019](docs/ADR/ADR-019-load-on-demand.md)). 그래서 `data-fonts`에는 첫 화면에 보이는 글꼴만 적으면 됩니다. 이름은 공백이나 쉼표로 나누고, 비워 두면 base CSS만 붙입니다. CSS가 도착할 때까지(최대 3초) 조립 전 자소가 보이지 않게 가려 둡니다. 필요할 때 받기를 끄려면 `data-autoload="false"`, 번들러·ESM에서는 `globalThis.FontKkuConfig = { fontBase: "https://cdn.jsdelivr.net/npm/@tty.link/font-kku@0.1.9/" }`로 자리를 알려 줍니다.

공개 페이지에는 jsDelivr의 `font-kku.min.js`를 씁니다. jsDelivr는 `.min`을 붙인 주소에 원본에서 즉석으로 만든 압축본(소스 맵 포함)을 보내고, 런타임은 그 이름을 보고 CSS·글꼴·확장·자소 모듈도 `.min` 압축본으로 받습니다([ADR-019](docs/ADR/ADR-019-load-on-demand.md) §2). 소스를 읽거나 오류를 따라갈 때는 `.min`을 뺀 `font-kku.js`를 씁니다(CSS·확장도 원본으로 받습니다). unpkg는 압축본을 만들지 않으므로 unpkg에서는 `font-kku.js`를 씁니다. 즉석 압축본에는 SRI(`integrity`)를 걸지 않습니다.

```html
<!-- 저장소나 배포 파일을 같은 폴더 구조로 둔 경우 -->
<script src="./font-kku.js" data-fonts="sebul neon"></script>

<!-- jsDelivr의 npm 패키지 주소 — .min이면 CSS·글꼴·확장도 .min으로 (unpkg는 .min 없이 font-kku.js) -->
<script src="https://cdn.jsdelivr.net/npm/@tty.link/font-kku@0.1.9/font-kku.min.js" data-fonts="sebul neon"></script>
```

**첫 화면을 더 빨리 보이려면** CSS를 `<link>`로 먼저 겁니다. 한 줄 설치는 런타임을 받은 뒤에야 CSS를 청합니다. 아래처럼 쓰면 셋을 함께 청하므로 느린 휴대전화 망에서 제목이 0.1~0.6초 먼저 나옵니다.

```html
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/@tty.link/font-kku@0.1.9/font-kku.min.css">
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/@tty.link/font-kku@0.1.9/profiles/sebul.min.css">
<script src="https://cdn.jsdelivr.net/npm/@tty.link/font-kku@0.1.9/font-kku.min.js" data-fonts="sebul" defer></script>
```

`data-fonts`에도 같은 이름을 적습니다. CSS를 두 번 받지 않고, 다른 글꼴은 전처럼 필요할 때 받습니다. 판 번호는 세 줄에 똑같이 적어야 합니다. `defer`를 쓰면 바로 뒤의 인라인 코드는 `FontKku`를 아직 부를 수 없으므로 `load` 사건 뒤에 부르세요.

직접 CSS를 축소할 때는 [그림 경로](docs/ARCHITECTURE/image-sprite-fonts.md#그림을-받지-못했을-때)도 확인하세요. 0.1.7의 `font-kku.css`를 `clean-css` 5.3.3으로 줄이면 자소판 주소를 해석하는 규칙이 사라질 수 있습니다. 이 경우 코어 CSS는 원본을 쓰고 `profiles/` 폴더 구조를 유지하세요.

`data-addons`를 더하면 같은 자리의 확장도 함께 붙습니다([조합](#조합--여섯-축과-테마)). `data-fonts` 없이 `data-addons`만 써도 됩니다.

| 이름 | 붙는 파일 | 하는 일 |
| --- | --- | --- |
| `looks` | `font-kku-looks.css` | 꾸밈 `kku-look-*`·변주 `kku-vary-*` 클래스 |
| `motion` | `font-kku-motion.css` | 자모 단위 움직임(`animate="wave"` 등) |
| `fx` | `font-kku-fx.js` | 상호작용 `FontKkuFx`, 선언형 `data-kku-fx` |

```html
<script src="./font-kku.js" data-fonts="sebul chalk" data-addons="looks motion fx"></script>
```

확장 스크립트(`fx`)는 파서를 막지 않고 런타임 뒤에 순서대로 실행됩니다. 인라인 코드에서 `FontKkuFx`를 바로 부르려면 `load` 뒤에 부르거나 `font-kku-fx.js`를 직접 `<script>`로 싣습니다.

ES module(`font-kku.mjs`)과 번들러 경로에는 스크립트 태그가 없으므로 [npm 예제](#npm--번들러)처럼 CSS를 직접 import합니다.

루트 패키지는 CommonJS `require()`, ESM 기본·이름 내보내기, TypeScript 선언, CSS·글꼴·명세 하위 경로를 제공합니다. 조합 확장은 서브패스로 가져옵니다.

```js
import "@tty.link/font-kku/font-kku-looks.css";   // 꾸밈 kku-look-* · 변주 kku-vary-*
import "@tty.link/font-kku/font-kku-motion.css";  // 자모 움직임
import FontKkuFx from "@tty.link/font-kku/fx";     // 상호작용
import themes from "@tty.link/font-kku/spec/themes.json" with { type: "json" }; // 축 목록과 테마 (Node ESM은 with가 필요, 번들러는 대개 없어도 된다)
```

TypeScript는 별도 `@types` 패키지 없이 `font-kku.d.ts`를 읽습니다. 0.1.8부터는 `@tty.link/font-kku/authoring`과
CSS 항목에도 선언이 있습니다. CSS를 값으로 받으면 형식은 `any`입니다. TypeScript 7은 선언이 없는 CSS import를 오류(TS2882)로
거절하므로, 내 프로젝트의 CSS에는 `declare module "*.css";`를 따로 두세요. 글꼴 저자는
`@tty.link/font-kku/spec/css-variables.json`, 렌더러 저자는 `tables.json`,
`test-cases.json`, `html-cases.json`을 패키지 서브패스로 가져올 수 있습니다.

### 0.1.0에서 올릴 때

판마다 바뀐 점과 판을 고정하는 법은 [사이트의 버전 안내](https://font.tty.link/docs.html#start-version)에도 있습니다.

0.1.1은 기존 페이지의 출력이 바뀌는 패치입니다. npm `^0.1.0`으로 받는 곳은 저절로 받고, CDN 주소에 판을 박은 페이지(`@0.1.0`)는 주소를 바꿀 때만 바뀝니다. 전체 변경은 저장소 전용 `CHANGELOG.md#011`에 있습니다.

- **기본 배치:** 글꼴을 밝히지 않은 `<font-kku>`·`class="font-kku"`는 0.1.1–0.1.3에서 직결식(`font="jikgyeol"`), 0.1.4부터 세벌식으로 그립니다([글꼴 목록](#기본-제공-글꼴과-꾸러미-글꼴)). 0.1.0의 네모꼴은 `font="sebul"`을 적습니다.
- **재료:** `sebul`·`gothic`·`malang`과 글꼴을 밝히지 않은 글이 자모를 기기 한글 글꼴 대신 CSS 획(원소 획)으로 긋습니다([재료](#자소를-무엇으로-그리는가--재료)). 원소 획에는 `text-shadow`·`-webkit-text-stroke`·`--fy-weight`가 듣지 않으므로 그림자·테두리는 `[part="glyph"]`의 `filter: drop-shadow(…)`, 굵기는 `--fy-element-width`로 옮깁니다. 0.1.0과 같은 모양은 `font="sebul"`에 페이지 CSS `--fy-face: device`를 더합니다. 꾸러미 글꼴(`neon`·`sticker` …)은 전처럼 기기 글꼴로 그립니다.
- **정적 렌더러:** 글꼴을 밝히지 않은 `render_html(text)`가 세벌 고정(0.1.4부터 세벌식)과 원소 획을 냅니다. 예전 출력은 `font="sebul"`, 배치는 두고 기기 글꼴 글자만 원하면 `face="device"`([보조 렌더러](#보조-렌더러)).
- **접근성:** 런타임과 정적 렌더러가 바탕 요소에 `aria-label`을 쓰지 않습니다. 원문은 sr-source 하나로 읽히고, 직접 단 `aria-label`·`role`은 그대로 둡니다([접근성](#움직임-변주-접근성)). 원문을 코드에서 읽으려면 `data-source`.
- **새로:** 그림 세트(`jamo-set="pilgi-box"`·`dunggeun-box`·`butgeul-box`), 디자인 API(실험), `FontKku.layoutStability`·`layoutProfiles`, 복사 주소 기본값 `font-kku.min.js`.

### 0.1.1에서 올릴 때

0.1.2도 기존 페이지의 출력이 바뀌는 패치입니다. 전체 변경은 저장소 전용 `CHANGELOG.md#012`에 있습니다.

- **기본 배치:** 세벌 고정(지금 직결식) 배치를 다시 지었습니다(revision 2). 받침이 초성·모음 바로 밑에 붙고 세로 모음이 길어지며, 잉크가 글자 칸 안에 들어 줄끼리 겹치지 않습니다. 되돌리는 옵션은 없고, 0.1.1 모양이 꼭 필요하면 CDN 주소를 `@0.1.1`에 둡니다. 저장한 디자인의 `layout.revision: "1"`은 그대로 받아 새 도장으로 그리고 경고 `DESIGN_LAYOUT_REVISION_ACCEPTED`를 남깁니다.
- **꾸밈:** 원소 획 위의 네온·외곽선·도면·스티커가 획마다 상자 대신 글자 윤곽 하나로 그려집니다. 기기 글꼴 글자 위의 꾸밈은 페이지 CSS `--fy-face: device`.
- **고르기·복사:** 그린 글자를 끌면 자모 단위로 골라지고(`--fy-selection`), 복사하면 고른 범위의 원문이 완성형 한글로 들어갑니다. `FontKku.sourceRange(host, range)?.text`로 읽을 수 있습니다. 원문 위치가 모호하면 `start`와 `end`가 글 전체를 가리킬 수 있으므로 이 값만으로 지우지 마세요. [입력 칸에서 원문을 고치는 방법](#입력으로-제목-바꾸기)을 참고하세요.

### 0.1.3에서 올릴 때

0.1.4도 기존 페이지의 출력이 바뀌는 패치입니다. 전체 변경은 저장소 전용 `CHANGELOG.md#014`에 있습니다.

- **기본 배치:** 글꼴을 밝히지 않은 `<font-kku>`·`class="font-kku"`가 세벌식으로 그립니다([ADR-028](docs/ADR/ADR-028-sebeol-cases-and-jikgyeol.md)). 짜임(모음 모양·받침)마다 다듬은 자리라, 가로 모음 글자의 초성이 막대 가운데에 서고 받침 없는 글자는 아래를 비웁니다. 0.1.3까지의 모양(같은 자모가 어느 글자에서나 같은 자리)은 새 글꼴 `font="jikgyeol"`(직결식)입니다. 저장한 디자인의 `layout.profile: "sebul-fixed-v1"`은 그대로 직결식으로 그립니다.
- **정적 렌더러**도 글꼴을 밝히지 않은 `render_html(text)`의 기본 배치를 세벌식으로 바꿨습니다. 0.1.3 당시의 획까지 맞추려면 당시 렌더러와 CSS를 함께 씁니다. 0.1.9에서 직결식의 자리를 쓰려면 [`FontDefinition`에 `jikgyeol.css`를 건네세요](docs/ARCHITECTURE/renderer-contracts.md#호출별-사용자-글꼴). 이때는 기기 글꼴로 그립니다.

### 0.1.4에서 올릴 때

0.1.5부터 글꼴 이름을 비우거나 `font="auto"`로 두면 기본 세벌식을 씁니다. 네모꼴로 내보내려면 `font: "sebul"`을 지정하세요. 배치와 내보내기 변경은 저장소 전용 `CHANGELOG.md#015`에 있습니다.

### 0.1.5에서 올릴 때

0.1.6은 기존 웹 글꼴과 배치를 유지합니다. 손글씨나 일부 그림 글꼴을 TTF·WOFF로 다시 만들면 윤곽 좌표가 달라질 수 있습니다. 같은 결과를 다시 쓰려면 받은 파일과 편집 원본을 보관하세요. [내보내기 결정](docs/ADR/ADR-041-hangul-engine.md#status) · 저장소 전용 `CHANGELOG.md#016`

### 0.1.6에서 올릴 때

0.1.7은 기존 웹 글꼴과 배치 판, 일반 페이지의 기본 출력을 유지합니다. 작업실에 자모 조합실 27종과 가독성 검수실(선택형 크기별 보정·3판 사본)이 추가됐습니다. 자동 갱신 때 다른 자모의 씨앗을 보존하고, TTF·WOFF 기본 PostScript 이름에는 실제 적용한 그림 세트만 붙이며 `report.jamoSet`으로 적용 결과를 보고합니다. TypeScript에서 `Design`을 확장하던 코드는 교차 타입으로 바꿉니다. 이전 출력이나 타입이 필요하면 0.1.6에 고정하세요. [호환성 결정](docs/ADR/ADR-042-resolved-materials.md#호환과-비용) · 저장소 전용 `CHANGELOG.md#017`

### 0.1.7에서 올릴 때

0.1.9는 문장 편집과 작업실의 자모 이동, 글꼴 파일 생성을 가볍게 했습니다. 등록 글꼴 43종과 기본 배치는 유지합니다. 같은 이름으로 교체한 [기기 글꼴을 다시 맞출 때](#기기-글꼴을-바꾸거나-제목을-다른-창으로-옮길-때)와 [소개에서 그린 글을 이어받을 때](studio/README.md#소개에서-그린-글-이어서-만들기) 결과가 달라질 수 있습니다. 이전 결과가 필요하면 0.1.8과 당시에 쓴 글꼴 파일, 펜 설정을 보관하세요.

0.1.8은 작은 글씨의 획, 숫자와 영문의 굵기, 긴 낱말의 줄바꿈과 글꼴 파일의 간격이 달라집니다. 등록 글꼴은 22종에서 43종으로 늘었습니다. 세벌식은 배치 2판, 직결식은 4판입니다. 0.1.7로 보낼 때는 [이전 작업실용 사본](studio/README.md#기기-글꼴-원본을-이전-작업실로-보낼-때)을 쓰세요. 이미 만든 문서의 조판을 지키려면 그 문서에 쓴 글꼴 파일도 보관하세요. 저장소 전용 `CHANGELOG.md#018`

### 빌드 없는 정적 사용

CDN 없이 파일을 직접 제공하려면 npm 패키지의 파일을 프로젝트에 복사합니다. 설치했다면
`node_modules/@tty.link/font-kku/`에, 설치하지 않았다면 받은 묶음의 `package/` 폴더에 그대로 들어 있습니다.

```bash
npm pack @tty.link/font-kku@0.1.9
tar -xzf tty.link-font-kku-0.1.9.tgz   # package/ 아래 font-kku.js, font-kku.css, profiles/ …
```

한 줄 설치 대신 CSS를 직접 연결하려면 `font-kku.js`, base CSS, 사용할 글꼴 CSS를 같은 폴더 구조로 둡니다.

```html
<!doctype html>
<html lang="ko">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>광화문</title>
    <link rel="stylesheet" href="./font-kku.css" />
    <link rel="stylesheet" href="./profiles/sebul.css" />
    <script src="./font-kku.js" defer></script>
  </head>
  <body>
    <font-kku font="sebul" size="40">광화문</font-kku>
    <h1 class="font-kku" data-font="sebul" data-size="32">안녕하세요</h1>
  </body>
</html>
```

로드 순서는 base CSS → 글꼴 CSS → JavaScript를 권장합니다. 런타임은 문서가 준비되면 전용 태그를 등록하고 `<font-kku>`와 `.font-kku` 바탕 요소를 자동으로 업그레이드합니다. 글꼴 CSS가 첫 그리기 뒤에 도착해도(비동기 `<link>`, 프레임워크의 동적 주입) stylesheet `load` 이벤트에서 글꼴 메타데이터를 다시 해석해 구조를 맞춥니다.

ES module로 쓰려면 classic script 대신 `font-kku.mjs`를 import합니다. module script는 `file://`에서 막히므로 정적 서버로 제공합니다.

```html
<script type="module">
  import FontKku, { renderText } from "./font-kku.mjs";
</script>
```

패키지의 독립 작업실도 HTTP 서버에서 엽니다. 설치한 프로젝트에서 `npx esbuild --servedir=node_modules/@tty.link/font-kku --serve=127.0.0.1:8000`을 실행하고 `http://127.0.0.1:8000/studio/index.html`을 엽니다. [작업실 붙이기](#내-앱에-작업실-붙이기)와 같은 파일 배치라면 `/editor/kku/studio/index.html`을 바로 열 수 있습니다.

## 두 가지 바탕 요소

새 마크업에는 전용 태그를, 기존 의미 태그를 유지해야 할 때는 클래스 방식을 씁니다. 글꼴을 미리 받는 `data-fonts="sebul"`과 글꼴을 고르는 `font="sebul"`은 결과가 다릅니다. 글꼴을 생략하면 기본 세벌식, 이름을 적으면 포스터용 네모꼴입니다.

```html
<!-- 전용 태그: 일반 attribute -->
<font-kku font="sebul" size="48" wrap-unit="line">도시의 밤</font-kku>

<!-- 클래스 방식: class="font-kku" + data-* -->
<h2 class="font-kku" data-font="sebul" data-size="36">서울</h2>
```

| 옵션 | 전용 태그 | 클래스 방식 | 기본값 |
| --- | --- | --- | --- |
| 원문(0.1.8부터) | `text` | 해당 없음 | 자식의 글 |
| 글꼴 | `font` | `data-font` | 없음 — `sebul`을 세벌식 모양으로 |
| 크기(`48` 같은 px 숫자나 `3rem` 같은 CSS 길이) | `size` | `data-size` | `24px` |
| 간격 | `spacing` | `data-spacing` | 없음 |
| 줄바꿈 단위 | `wrap-unit` | `data-wrap-unit` | `word` |
| 움직임 | `animate` | `data-animate` | 없음 |
| 변주 씨앗값 | `seed` | `data-seed` | 없음 |
| 자모별 씨앗값 (켜야 동작) | `jamo-seeds` | `data-jamo-seeds` | 꺼짐 |
| 그림 세트 | `jamo-set` | `data-jamo-set` | 없음 |
| 획 깊이 | `stroke-depth` | `data-stroke-depth` | 없음(`jamo`) |

**문장이 바뀌는 화면**에서 0.1.7은 `FontKku.refresh(host, { text: "새 글" })`를 씁니다. 0.1.8의 전용 태그에서는 `<font-kku text="새 글">새 글</font-kku>`처럼 줄 수 있습니다. 속성이 있으면 빈 값도 자식 글보다 우선합니다. 같은 글을 자식으로도 두면 스크립트를 받기 전에도 보입니다. 속성을 지우면 마지막으로 그린 글이 남습니다. 클래스 방식의 `data-text`는 원문으로 읽지 않습니다. [프레임워크별 예](skill/setup.md)를 참고하세요.

**좁은 칸**에서는 기본 `word`가 낱말을 다음 줄로 넘깁니다. 0.1.7에서는 한 줄보다 긴 낱말이 넘치며, 0.1.8에서는 낱말 안에서도 나뉩니다. 기본 폭 상한이 `4em`보다 작아지지 않거나 표·flex 항목이 낱말 폭 아래로 줄지 않으면 `glyph`를 써 보세요. 0.1.8에서 두 방식 모두 `white-space: nowrap`을 물려받으면 줄이 나뉘지 않습니다. `line`은 원문 줄을 유지합니다.

attribute와 `data-*`는 지속 옵션입니다. `FontKku.render()`나 `refresh()`에 넘긴 옵션은 그 호출에만 적용되므로 계속 유지할 값은 바탕 요소의 attribute로 기록합니다. `profile`/`data-profile`은 하위 호환 별칭이며 새 코드는 `font`를 씁니다.

**긴 문장을 자주 고칠 때**는 `.font-kku` 문단의 글자 크기를 `data-size="32"`처럼 속성으로 지정하거나 CSS 규칙에 적어 보세요. Chromium에서 크레용 180자의 마지막 글자를 바꾸는 [반복 편집 실험](TESTING.md#분리해서-비교하는-실험)에서는 `element.style.fontSize`로 같은 크기를 지정했을 때 스타일 계산이 더 오래 걸렸습니다.

### 웹 컴포넌트 안에서 쓰기

도착 안내판의 그림 자소판을 미리 받고, 문서가 준비되면 원래 제목을 그림자 트리로 옮깁니다. 원문을 복사하면 접근성 검사에서 제목이 두 번 잡힐 수 있습니다. 이 예제는 런타임을 못 받아도 원문 제목이 남습니다.

<!-- example: title-shadow -->
```html
<!doctype html>
<meta charset="utf-8">
<link rel="preload" as="image" href="https://cdn.jsdelivr.net/npm/@tty.link/font-kku@0.1.9/profiles/pixel.svg">
<script src="https://cdn.jsdelivr.net/npm/@tty.link/font-kku@0.1.9/font-kku.min.js" data-fonts="pixel" defer></script>
<h2 id="platform">부산행 첫차</h2>
<script>
  window.addEventListener("load", () => {
    const heading = document.getElementById("platform");
    if (globalThis.FontKku && heading.attachShadow) {
      const sign = document.createElement("font-kku");
      sign.setAttribute("font", "pixel");
      const root = heading.attachShadow({ mode: "open" });
      sign.append(...heading.childNodes);
      root.append(sign);
    }
  }, { once: true });
</script>
```

문서의 글꼴 선택자는 그림자 트리(Shadow DOM) 안에 닿지 않습니다. 위 한 줄 설치는 런타임이 그 트리에도 필요한 CSS를 붙입니다. 직접 연결할 때는 **문서와 그림자 트리에 `font-kku.css`**를 넣고, 그림자 트리에 `profiles/pixel.css`도 넣습니다. 공개판 0.1.7에서 코어를 트리에만 넣으면 그림 주소와 획 굵기를 잘못 계산할 수 있습니다. [0.1.9의 처리](docs/ARCHITECTURE/browser-runtime-design.md#그림자-트리와-css-속성-등록)도 확인하세요.

## 조합 — 여섯 축과 테마

글자 모양을 여섯 축으로 나눠 따로 고르고, 고른 조합에 이름을 붙인 것이 **테마**입니다([ADR-017](docs/ADR/ADR-017-composition-axes-and-themes.md), 정본 `spec/themes.json`).

| 축 | 정하는 것 | 쓰는 법 | 고를 수 있는 것 |
| --- | --- | --- | --- |
| 글꼴 | 뼈대 — 짜임(자모 배치) × 획 | `font="sebul"` | 세벌·고딕 계열 — 비움(세벌식)·`jikgyeol`(직결식)·`sebul`·`gothic`·`malang`, 그림 자소 `sprite-system`·`pilgi`·`dunggeun`·`butgeul`, 획 표현 `pixel`·`dojang`·`chalk`·`crayon`·`jasu` |
| 꾸밈 | 칠 — 색·외곽선·그림자, 자모 역할별 | `class="kku-look-neon"` | `neon` `sticker` `geumbak` `glitch` `retro` `saekdong` `riso` `blueprint` `outline` `pastel` `shadow` `inju` |
| 변주 | 씨앗 — 자모마다, 그릴 때마다 조금씩 | `seed="auto" jamo-seeds class="kku-vary-tilt"` | `tilt` 기울기 · `bob` 들썩임 · `weight` 굵기(그림 자소 글꼴은 빼고) · `width` 너비 · `hue` 색조 · `ink` 농담 · `hoek` 획마다(획 깊이) |
| 움직임 | 애니메이션 — 글자 또는 자모 단위 | `animate="wave"` | 글자: `rise` `fade` `stagger` `bounce` `wiggle` `drift` · 자모(확장): `assemble` `drop` `wave` `flicker` `cycle` `shine` `scroll-assemble` · 획(확장): `draw` |
| 상호작용 | 입력에 반응 | `data-kku-fx="magnet"` | `type` 타자 · `scatter` 흩어졌다 모이기 · `magnet` 커서 자석 · `shuffle` 씨앗 섞기 |
| 바탕 | 꾸밈이 사는 배경 | 페이지 배경 | 밝은·어두운·분홍·종이·칠판·도면·천 |

```html
<!doctype html>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>네온과 칠판, 크레용</title>
<script src="font-kku.js" data-fonts="sebul chalk crayon" data-addons="looks motion fx"></script>

<!-- 테마 '고장 난 네온' = 세벌 + 네온 꾸밈 + 깜빡임 + 어두운 바탕 -->
<div style="background: #16172e; padding: 1.5rem">
  <font-kku font="sebul" class="kku-look-neon" animate="flicker">을지로 네온</font-kku>
</div>

<!-- 테마 '칠판 손글씨' = 분필 + 기울기·들썩임 변주(그릴 때마다 새로) + 칠판 바탕 -->
<div style="background: #2b4a3b; padding: 1em">
  <font-kku font="chalk" seed="auto" jamo-seeds class="kku-vary-tilt kku-vary-bob kku-vary-width" size="48">가나다 시간표</font-kku>
</div>

<!-- 테마 '크레용 일기'에 섞기 — 누를 때마다 씨앗을 새로 뽑는다 -->
<font-kku font="crayon" seed="auto" jamo-seeds class="kku-vary-tilt kku-vary-hue" data-kku-fx="shuffle">참 잘했어요</font-kku>
```

- **꾸밈**은 글꼴의 칠을 섞지 않고 바꿉니다. 기기 글꼴에는 색·외곽선·그림자를 모두 글자 칠로 칠합니다. 원소 획에는 색과 속 빈 획(`--fy-element-outline`·`--fy-element-fill`)으로, 그림자·테두리는 글자 단위 `drop-shadow`로 칠합니다. 그림 자소에는 마스크 칠([ADR-014](docs/ADR/ADR-014-sprite-mask-paint.md))로 색만 칠하고, 그림자와 외곽선 꾸밈의 테두리는 글자 단위로 칠합니다. 자소판의 획 질감은 남습니다. 꾸러미 글꼴(`neon`·`retro`·`blueprint`…)에 그림 세트(`jamo-set`)를 걸어도 같은 꾸밈의 그린 칠을 받습니다.
- **변주**는 `seed`와 `jamo-seeds`를 켠 요소에서만 움직입니다. 기울기·들썩임 폭은 모든 조합 글꼴에서 겹침 감사를 통과한 범위이고, 들썩임은 자모가 서로 멀어지는 쪽으로만 움직입니다.
- **움직임**은 글자 단위 여섯 가지가 코어에 있고, 자모 단위 일곱 가지가 `motion` 확장에 있습니다. 둘 다 같은 `animate` 속성으로 고르며, 사용자가 움직임 줄이기를 켜면 멈춥니다.
- **상호작용**은 `fx` 확장의 `FontKkuFx.type(host, ["첫 문장", "둘째 문장"])`처럼 JS로 걸거나, `data-kku-fx`로 선언합니다.
- 레이어 순서는 글꼴(`font-kku.font` → `jamo` → `context`) → 꾸밈(`font-kku.look`) → 움직임(`font-kku.motion`) → 레이어 밖 페이지 CSS입니다. 페이지가 언제나 마지막에 이깁니다.

테마 목록의 정본은 `spec/themes.json`입니다. 축을 섞은 조합(`neon-sign` 고장 난 네온, `sticker-pack` 스티커 한 장, `blueprint-assemble` 도면 조립, `crayon-diary` 크레용 일기 …)과, 아래 꾸러미 글꼴·획 표현 글꼴을 그대로 쓰는 테마가 있습니다. 글꼴 페이지의 테마 갤러리와 조합기에서 고르고 코드를 가져갑니다.

## 기본 제공 글꼴과 꾸러미 글꼴

**기본 글꼴 모양은 세벌식입니다**([ADR-028](docs/ADR/ADR-028-sebeol-cases-and-jikgyeol.md)). 글꼴을 밝히지 않은 `<font-kku>`는 초성·중성·종성을
짜임(세로·가로·합자 모음 × 받침 없음·홑·겹)마다 정해진 자리와 크기로 찍습니다. 받침 없는 글자는 아래를 비워 두고 받침 있는 글자는 칸 높이를 다 씁니다.
가로 모음 글자는 초성을 막대 가운데에, 받침을 초성과 한 축에 둡니다. ㅘ는 ㅗ 조각과 ㅏ 조각으로 찍습니다.
**직결식**(`font="jikgyeol"`, [ADR-026](docs/ADR/ADR-026-sebul-fixed-layout.md))은 세벌 타자기처럼 같은 초성 ㄱ을 가·고·과·각·곽 어디서나 같은 도장으로
찍습니다. 받침이 없어도 아래 자리를 남겨 둡니다(0.1.1–0.1.3의 기본 모양). `font="sebul"`처럼 그 밖의 글꼴을 밝히면 그 글꼴의 네모꼴(글꼴 CSS가 가진 자기 자리 — 모음·받침에 따라 자리가 바뀝니다)로 그립니다.
기본을 값으로 적어야 하면 `font="auto"`를 씁니다 — '고르지 않음'의 이름이라 글꼴을 밝히지 않은 것과 같습니다(0.1.5부터. `font="sebul"`·`"default"`는 네모꼴입니다).
글꼴 모양은 디자인으로도 고릅니다. `registerDesign`에 `version: "1.2"`와 `layout: { profile: "sebul-cases-v1", revision: "2" }`(세벌식),
`{ profile: "sebul-fixed-v1", revision: "4" }`(직결식) 또는 `{ profile: "square-context-v1", revision: "1" }`(네모꼴)을 줍니다. 예전 revision을 적은 디자인도 받아 지금 revision으로 그리고 진단을 남깁니다 —
직결식은 `"1"`(0.1.1까지)·`"2"`(0.1.2)·`"3"`(0.1.3–0.1.7), 세벌식은 `"1"`(0.1.4–0.1.7)입니다.

| 이름 | 재료 | 용도 |
| --- | --- | --- |
| `sebul` 포스터 세벌 | CSS 획(원소 재료) — 기기 글꼴·그림 세트로 바꿀 수 있음 | 포스터 제목용 세벌 글꼴 — 이름을 비웠을 때의 기본 세벌식과는 다른 모양 |
| `gothic` 네모 고딕 | CSS 획(원소 재료) — 기기 글꼴·그림 세트로 바꿀 수 있음 | 네모꼴 일반 글꼴 조합 |
| `sprite-example` 두 줄 자소판 견본 | 그림 자소 (2행 자소판) | 그림 자소 경로의 실행 가능한 출발용 견본 |
| `sprite-system` 곧은 획 자소판 | 그림 자소 (6행 자소판) | 기본 자소와 종성·겹받침·문맥별 변형 행을 직접 그린 SVG 자소판에 실측 적합한 배치를 얹은 도달점 예시 |
| `pilgi` 기운 손글씨 | 그림 자소 (`sprite-system` 짜임) | 획마다 정해진 흔들림·살짝 휜 획·오른쪽으로 기운 손글씨 |
| `dunggeun` 둥근 펜 | 그림 자소 (`sprite-system` 짜임) | 굵고 둥근 끝, 둥글린 모서리 |
| `butgeul` 붓펜 | 그림 자소 (`sprite-system` 짜임) | 누르며 들어가 빼며 나가는 붓 굵기 변화 |

[기운 손글씨·둥근 펜·붓펜과 0.1.8의 새 글꼴 스물한 종](skill/fonts.md)은 `color`나 꾸밈으로 먹색을 바꿉니다.

**제목용 열여덟 종**은 0.1.8에 추가했습니다. ‘우리 같이 코딩할래’를 `font="ascii"`로 크게 쓰면 작은 기호가 모여 한글이 됩니다. `font="sigil"`은 ㅇ 하나가 골뱅이로 바뀝니다. ‘고양이의 마음’을 `font="nyang"`과 `font="kongkong"`으로 써 보면 ㅇ에 귀가 돋거나 고리가 하트가 됩니다. 글꼴마다 어울리는 크기가 다르니 [고르는 법](skill/fonts.md)을 함께 봅니다.

**작은 글씨와 가로 간판**도 0.1.8에서 비교할 수 있습니다. 짧은 안내에는 `font="bareun"`(바른 고딕, 20px), 시 한 구절에는 `font="munjang"`(문장 부리, 24px), 가로 간판에는 `font="madang"`(너른 마당, 64px)으로 시작해 보세요. 너른 마당은 한글 한 칸이 1.19em여서 좁은 화면에서는 이름이 두 줄이 될 수 있습니다. 위 크기는 견본을 비교할 때의 제안입니다. 글꼴을 고르더라도 본문에 설정한 크기는 유지합니다.

[작업실의 글꼴 메뉴](studio/README.md#내-문장과-비교-문구)에서 ‘꽃길 산책’과 ‘엄마 마음’을 번갈아 보면 ㅇ과 ㅁ이 있을 때만 달라지는 모양을 찾기 쉽습니다. ‘내 문장’으로 돌아오면 편집하던 글이 보입니다. ‘말랑’으로 검색하면 ‘기우뚱’을 찾을 수 있습니다. 예전 코드의 `font="malang"`도 그대로 쓸 수 있습니다.

0.1.8에서는 **글꼴 고르기 → 두 글꼴 비교**를 엽니다. 단말기와 냥이 꼬리를 같은 크기로 맞추고 ‘바다 축제’와 ‘우유 마을’을 번갈아 보세요. **이름 가리고 섞기**로 먼저 고른 다음 이름과 원래 칠을 확인해도 됩니다. 견본의 글과 크기는 작업 중인 문서에 저장되지 않습니다.

안내문을 만들 때는 **다른 문구 → 버스 안내문 · 줄바꿈**을 고르고 **쓰기 → 가로 · 같은 폭**에서 실제 들어갈 폭을 적어 보세요. 줄 수와 처음으로 줄 끝이 달라지는 곳을 볼 수 있습니다. **A 찾기**나 **B 찾기**를 누르면 [글꼴 목록](studio/README.md#내-문장과-비교-문구)에서 그 글꼴로 이동합니다. 목록의 글꼴을 누르기 전까지 작업은 그대로입니다.

**파생 글꼴**은 기반 글꼴의 자모 배치에서 출발해 글꼴마다 모양·재료·간격을 달리합니다. `jikgyeol`은 고정 배치를 쓰고 `golmok`은 글자 폭과 간격을 바꿉니다. 그중 꾸밈을 글꼴 이름으로도 고를 수 있는 여덟(`neon`·`sticker`·`geumbak`·`glitch`·`retro`·`saekdong`·`riso`·`blueprint`)은 **꾸러미 글꼴**입니다. `font="neon"`은 `font="sebul" class="kku-look-neon"`과 같은 꾸밈을 쓰고(꾸밈이 그 글꼴의 꾸밈 구간에서 생성됩니다), 확장 없이 CSS 한 장으로 끝납니다. 다만 꾸러미 글꼴은 기기 한글 글꼴로 그리고, `sebul`에 건 꾸밈은 원소 획에 칠합니다(한글 글꼴이 없는 기기에서도 보입니다). `malang`과 `pilgi`·`dunggeun`·`butgeul`, 그림 자소로 만든 제목용 글꼴 등은 글꼴 축에서 고릅니다. `spec/fonts.json`의 `derivedFrom`이 기반 글꼴을 가리키고, `node scripts/build_derived_fonts.js --write`가 기반 글꼴의 배치를 각 파일의 GENERATED 구간에 복사합니다. 꾸밈은 그 아래에 손으로 씁니다. 기반 글꼴이 다시 교정되면 같은 명령으로 따라가며, `npm run verify:fast`가 어긋난 파생 글꼴을 거부합니다.

| 이름 | 기반 | 꾸밈 | 바탕 |
| --- | --- | --- | --- |
| `neon` 네온사인 | `sebul` | 속을 비운 획 + 겹 그림자 빛번짐 (= 꾸밈 `neon`) | 어두운 바탕 |
| `sticker` 흰 테 스티커 | `sebul` | 역할별 색 + 흰 테두리 + 뜬 그림자 | 색 바탕 |
| `malang` 기우뚱 | `sebul` | 자리·자모마다 다른 기울기 | 아무 바탕 |
| `jikgyeol` 직결식 타자기 | `sebul` | 꾸밈 없음 — 직결식 배치(`--fy-font-layout: sebul-fixed-v1`) | 아무 바탕 |
| `retro` 입체 레트로 | `gothic` | 노란 면 + 남색 외곽선 + 두 단 입체 그림자 | 밝은 바탕 |
| `saekdong` 색동 | `gothic` | 초성·중성·받침마다 색동 색 | 밝은 바탕 |
| `geumbak` 금박 | `sebul` | 역할마다 다른 금빛 + 짙은 테두리 + 빛·눌림 그림자 겹 | 어두운 바탕 권장 |
| `glitch` 두 색 글리치 | `sebul` | 초성·중성·받침이 저마다 다른 방향으로 청록·자홍 채널이 어긋남 | 어두운 바탕 |
| `riso` 두 판 리소 | `gothic` | 분홍·파랑 반투명 잉크 두 판 + 판 어긋남 자국 | 종이색 밝은 바탕 |
| `blueprint` 청사진 | `gothic` | 속 빈 선 글자, 역할마다 선 색(흰색·하늘색·노랑)으로 조립 구조가 보임 | 파란 도면 바탕 |
| `pixel` 모눈 도트 | `sprite-system` | 획 표현 `dot` — 같은 획을 칸당 20×20 도트로 찍은 자소판, 어느 크기에서나 모서리가 날카롭다 | 밝은 바탕 |
| `dojang` 붉은 도장 | `sprite-system` | 획 표현 `stamp` — 붉은 인주 필터로 그린 자소판 | 종이 바탕 |
| `chalk` 칠판 분필 | `sprite-system` | 획 표현 `chalk` — 흔들린 가장자리와 가루 결 필터로 그린 흰 자소판 | 칠판 바탕 |
| `crayon` 색색 크레용 | `sprite-system` | 획 표현 `crayon` — 밀랍 질감 자소판을 마스크로 써서 자모마다 다른 크레용 색 | 밝은 바탕 |
| `jasu` 한 땀 자수 | `sprite-system` | 획 표현 `stitch` — 같은 획을 둥근 실땀(점선)으로 뜨고 실 빛·그림자를 넣은 자소판 | 천(리넨) 바탕 |

그림 자소 글꼴은 자소판 대신 **자모마다 SVG**로도 그립니다(벡터 자소, [ADR-013](docs/ADR/ADR-013-vector-jamo.md)). `jamo-set="sprite-system"`처럼 자모 세트를 고르면 자모 노드마다 인라인 SVG가 들어가, 획이 글자 색(`color`)을 따르고 자리가 눌려도 굵기가 그대로이며 자모마다 색·굵기·끝 모양을 CSS로 바꿉니다. 자모 세트는 코드로 등록합니다 — 기본 세트 `profiles/sprite-system.jamo.js`·`sprite-example.jamo.js`·`pixel.jamo.js`, 또는 `FontKku.registerJamo("brush", { "r0-ㄱ": "M5 12 H45 V28 Q45 54 11 65", … })`.

기본 제공 자소판은 `scripts/build_jamo_svg.js`가 같은 획 정의를 `spec/sprite-layout.json`의 자리 상자에 놓고 그린 SVG입니다([ADR-011](docs/ADR/ADR-011-svg-jamo-sheets.md)). 자소판 하나는 **획 뼈대**(곧은 `plain`·필기 `pilgi`·둥근 `dunggeun`·붓 `butgeul` — 획을 어떻게 긋는가)와 **획 표현**(민획 `plain`·도트 `dot`·인주 `stamp`·분필 `chalk`·크레용 `crayon`·실땀 `stitch` — 그은 획에 입히는 재료)의 조합이며, 어느 뼈대에나 어느 표현이든 `STYLES` 한 줄로 붙습니다. 벡터라 크게 띄워도 계단이 지지 않습니다. 획 정의를 고친 뒤 `node scripts/build_jamo_svg.js --write`로 다시 그리지 않으면 `npm run verify:fast`가 실패합니다. 같은 자리 상자 안에 그리면 사람이든 AI 에이전트든 새 자소판이 sprite-system의 보정된 배치를 그대로 씁니다.

`default`와 `classic`은 `sebul`, `gothic2`는 `gothic`의 사용 중단된 별칭입니다. 런타임이 별칭을 canonical `data-fy-font` 값으로 정규화하므로 새 CSS와 예제에서는 canonical 이름만 씁니다.

### 글꼴 파일로 내보내기

웹에서 색과 움직임을 유지하려면 HTML을, 나중에 이어 그리려면 글꼴 묶음(`.font-kku.json`)을, 폰꾸 없이 쓰려면 TTF를 받습니다. [직접 그려 TTF 받는 예제](skill/draw-jamo.md#글꼴-파일로-내보내기)는 HTML 한 장에 ㅁ 등록과 미리보기, 내려받기까지 들어 있습니다.

| 그릴 때 쓴 재료 | TTF로 가져갈 수 있는 것 |
|---|---|
| 자소판(PNG·SVG)과 벡터 자소 | 자소판 칸이나 등록한 벡터의 외곽선 |
| 원소 획과 그림 세트(`frame: "box"`) | 조립된 획과 그림의 외곽선. 0.1.5부터 등록한 원소·그림 디자인도 지원합니다. |
| 기기 글꼴과 글꼴 디자인(`mode: "font"`) | 파일을 만들 수 없습니다. 기기 글꼴이 있는 환경에서 웹 결과를 사용하세요. |

브라우저에서 `@tty.link/font-kku/export` 또는 `font-kku-export.js`의 `exportFont`를 씁니다. 화면에 등록한 그림 세트 이름을 `jamoSet`에, 디자인 이름을 `design`에 전달하세요. 디자인 JSON은 먼저 `FontKku.registerDesign`으로 등록합니다. `font`를 생략하거나 `"auto"`로 주면 기본 세벌식이고, `"sebul"`은 네모꼴입니다.

- `text: "마음과 값"`은 이 문장에 쓰인 글자만 담습니다. 입력은 NFC로 합친 뒤 현대 한글 음절과 호환 자모를 고릅니다. 예를 들어 ᄀ과 ᅡ를 이어 쓴 `"가"`는 `"가"` 한 글자로 들어갑니다. `text`를 빼면 현대 한글 음절 11,172자와 호환 자모 51자를 만듭니다. 공백은 별도입니다. 전체 파일은 수십 초 걸릴 수 있습니다.
- 입문용 `sprite-example`은 ‘값’처럼 겹받침이 든 음절을 조립하지만, ‘ㅄ’처럼 단독으로 쓰는 겹받침 11자는 자소판에 없어 `report.missing`에 남습니다. 이 낱자까지 쓰려면 `sprite-system`처럼 해당 칸을 갖춘 글꼴을 고르세요.
- 영문·숫자·기호, 색·빛·움직임·매번 달라지는 변주는 파일에 담지 않습니다. 속 빈 획은 찬 획으로 나옵니다. `ttf`는 바이트 배열이고 `woff`는 압축을 지원하지 않는 환경에서 `null`입니다.
- 0.1.8부터 화면에서 잰 글자 폭과 띄어쓰기를 파일에 반영합니다. 0.1.7에서 받은 파일을 새 파일로 바꾸면 글이 좁아져 줄이 다시 나뉠 수 있습니다. 기존 문서의 조판을 유지하려면 그 문서에 쓴 파일도 보관하세요.
- 0.1.7에서 받은 기본 세벌식·직결식은 좁은 칸에서 받침이 잘리지 않도록 줄 높이를 1.6 이상으로 주세요. 0.1.8부터 두 글꼴은 받침이 내려가는 만큼 파일의 줄 간격을 넓혔습니다. 파일의 위아래 범위는 글자 크기의 1.43배, 다른 글꼴은 1.28배입니다. 0.1.8에서 넘침을 숨긴 상자는 줄 높이 1.5 이상을 권합니다. 1.2로 줄이면 ‘값’의 맨 아랫획이 일부 잘립니다.
- [내보내기 보고서](font-kku-export.d.ts)의 `missing`은 빠진 글자, `partial`은 일부 자모가 빠진 글자, `skipped`는 범위 밖 문자, `unclipped`는 반영하지 못한 잘림 수입니다. 실패하면 `error.code`를 확인하세요. 예를 들어 기기 글꼴은 `EXPORT_UNSUPPORTED_FACE`, 등록하지 않은 디자인은 `EXPORT_DESIGN_UNSUPPORTED`입니다.
- 0.1.8에서 `report.verticalOverflow`가 있으면 파일에 적힌 세로 범위를 넘는 글자가 있습니다. `count`는 글자 수, `examples`는 처음 다섯 자까지, `above`와 `below`는 위와 아래로 가장 멀리 벗어난 거리입니다(1em은 1,000). 예를 들어 `below: 17`이면 글자 크기의 1.7%만큼 내려갑니다. 획이 잘리는지는 입력 칸이나 문서 앱에서 예시 글자를 써 보세요. 필요하면 줄 간격을 늘리거나 자모를 칸 안으로 옮깁니다.
- 문서를 여럿이 고칠 때는 한 번 받은 글꼴 파일을 함께 쓰세요. 같은 이름으로 받아도 브라우저에 따라 획의 윤곽이 조금씩 다릅니다. 0.1.8은 페이지를 내린 위치에 따른 부품 배율 차이를 줄였습니다. `transform: scale()`로 확대한 페이지에서는 반올림 차이가 남을 수 있습니다.
- 내보내는 동안 페이지에 CSS 규칙이 더해지면 `EXPORT_SOURCE_CHANGED`로 멈춥니다. 다시 해도 멈추면 코어와 글꼴 CSS를 실은 그림자 트리를 `root`로 주세요. 이때 문서의 `font-kku.css`도 그대로 둡니다. 없으면 자소판 그림의 주소를 찾지 못합니다. 그린 자모를 이미지로 열지 못하면 `EXPORT_IMAGE_FAILED`입니다. [보안 정책(CSP)](skill/setup.md#보안-정책csp이-있는-페이지)을 확인하세요.
- `pixel`이나 `pilgi`처럼 자소판을 쓰는 글꼴은 `http://`나 `https://`로 연 페이지에서 내보내세요. jsDelivr나 unpkg에서 받은 폰꾸로도 됩니다. 폰꾸 파일을 직접 다른 서버에 두었다면 그 서버가 `Access-Control-Allow-Origin` 헤더를 보내야 합니다. 헤더가 없으면 `EXPORT_IMAGE_FAILED`입니다. 0.1.7까지는 페이지와 같은 서버에 둔 자소판만 내보냅니다.
- `styleName: "Bold"`는 파일에 적는 굵기 표시만 700으로 바꿉니다. 글자 모양은 굵어지지 않습니다. 보통체와 함께 설치하려면 `postscriptName`도 다르게 주세요.
- [내보내기 설계](docs/ADR/ADR-015-font-file-export.md)와 [디자인 형식](docs/ADR/ADR-025-hangul-composition-design.md)을 참고하세요. Python 변환 도구(`scripts/export_font_file.py`, WOFF2 선택 출력)는 개발 저장소에만 있습니다.

## JavaScript API

대부분의 정적 페이지는 API 호출 없이 동작합니다. 동적 텍스트나 삽입된 DOM을 다룰 때는 `window.FontKku`를 씁니다.

```js
const host = document.querySelector("font-kku");

FontKku.render(host, {
  text: "광화문",
  font: "sebul",
  size: 64,
  animate: "rise"
});

FontKku.refresh(host, { text: "새 문장" });
```

| 하려는 일 | 호출과 주의할 점 |
|---|---|
| 새로 넣은 요소 그리기 | `upgrade(root)`는 바탕 요소 하나, `upgradeAll(root)`는 그 아래의 자손을 맡습니다. |
| CSS를 바꾼 뒤 맞추기 | `refreshAll(root)`은 글꼴 정보를 다시 읽습니다. 구조가 달라지면 다시 그리고 그림 세트의 행만 바뀌면 해당 SVG를 갱신합니다. `adoptedStyleSheets`나 `<style>` 내용 교체처럼 `load`가 없는 변경 뒤에 씁니다. 바뀐 범위가 분명할 때만 `root`를 좁히세요. |
| 문자 재료 바꾸기 | `refreshAll(root, { materialCSS: true })`로 페이지 CSS의 문자 선택을 읽습니다. `false`는 그 선택을 풀고, 생략하면 마지막 선택을 유지합니다. |
| 글꼴 CSS 요청하기 | `loadFont(href, { root })`는 링크를 추가하고 글꼴을 다시 해석합니다. 같은 루트와 URL에서 링크가 유효하면 진행 중이거나 호출자가 보관한 성공 Promise를 공유합니다. 실패·취소 뒤 다시 호출할 수 있습니다. |
| 그린 결과 확인하기 | `fontInfo(host)`는 그리기 전이면 `null`입니다. `font`는 요청한 이름, `id`는 실제 CSS의 `--fy-font-id`입니다. `loaded`는 글꼴 이름과 기본 CSS의 적용 여부를 검사한 결과입니다. 같은 루트에서 기본 CSS를 뺀 뒤에도 이전 성공을 기억할 수 있습니다. 자소판 이미지와 웹 글꼴의 로드 여부는 별도로 확인하세요. |
| 재료와 배치 확인하기 | `face`, `layout`, `design`과 각 `…Status`를 함께 봅니다. `layout`은 고정 배치에서 `{ profile, revision, model }`을 담고 네모꼴에서는 `null`입니다. `layoutStability(host)`로 같은 조건의 자모가 같은 자리에 있는지 확인합니다. |
| 원문·자모 다루기 | `sourceRange(host, range)`로 선택한 원문을 찾고 `createTextModel`·`decomposeGlyph`로 구조를 봅니다. `jamo-seeds`를 주면 그릴 때마다 바탕 요소의 씨앗을 반영한 `--fy-jamo-seed`를 자모에 겁니다. |

전체 이름은 [공개 표면 지도](docs/ARCHITECTURE/public-surface.md), 호출 규칙은 [프레임워크 안내](docs/ARCHITECTURE/framework-guide.md)와 [브라우저 동작](docs/ARCHITECTURE/browser-runtime-design.md)을 참고하세요. 그린 뒤의 처리는 `font-kku:render` 이벤트(`detail.reason`)에 겁니다.

글꼴을 받지 못했을 때 다시 받는 법과 `font-kku:loaderror` 이벤트는 [다시 받을 때](skill/setup.md#동적으로-바꾸거나-다시-받을-때)에 있습니다. 실패는 CSS의 root·URL별로 격리되고, `FontKkuConfig.fontBase`를 바꾸면 새 주소를 씁니다.

크기 조절 같은 반복 갱신은 `host.setAttribute("size", "48")`처럼 지속 속성을 바꾸면 됩니다. 원문·글꼴·깊이·해석된 씨앗값 등이 그대로일 때 기존 노드를 재사용합니다. 이어서 `refresh()`를 부르면 전체를 다시 만들므로 보통 추가 호출은 필요 없습니다. 재사용해도 브라우저의 스타일 계산·레이아웃·그리기 비용은 남습니다. `font-kku:render` 이벤트는 DOM을 유지한 갱신에서도 발생하므로 후처리는 같은 노드에 여러 번 적용해도 안전하게 작성합니다. 예외는 웹 글꼴을 받은 뒤의 다시 맞추기(refit)와 떼었다 붙인 바탕 요소의 따라잡기로, 기기 글꼴 맞춤 값·글자 후보·진단 속성만 바꾸고 이벤트는 내지 않습니다. 그 변화까지 받아야 하면 글꼴이 정착한 뒤 `FontKku.refreshAll(root)`을 부릅니다.

| 바꾸는 것 | 갱신 방식 |
|---|---|
| 크기·간격·움직임 속성, 구조와 씨앗은 동일 | 기존 DOM에 새 표시 옵션 반영 |
| 본문·글꼴·자모 구조 | 필요한 전체 트리 생성 |
| CSS의 벡터 행 선택 | `refreshAll(host)`로 해당 SVG 갱신 |
| 명시적 `render()`·`refresh()` | 관리 DOM 전체 재생성 |

위 표는 기본 설정 기준입니다. 0.1.8의 실험 설정 `FontKkuConfig.reuseGlyphs`는 기본으로 꺼져 있습니다. 켜면 원문이 달라졌을 때 원소 획을 쓰는 고정 배치에서 같은 자리의 같은 글자를 재사용할 수 있습니다. 디자인·움직임·자모별 씨앗을 쓰거나 한 범위의 선택이 걸리면 다시 그립니다. 재사용한 노드에는 페이지가 직접 붙인 클래스나 속성도 남습니다. 0.1.8의 [TypeScript `Config` 선언](font-kku.d.ts)에도 `reuseGlyphs?: boolean`이 있습니다. 0.1.7에는 이 설정이 없습니다.

갱신 조건은 [브라우저 동작](docs/ARCHITECTURE/browser-runtime-design.md)에 있습니다. 부분 벡터 세트는 등록된 칸만 SVG로 바꾸고 나머지는 기반 자소판으로 표시합니다. CSS로 `--fy-sprite-row`를 바꾼 뒤에는 `refreshAll(host)`으로 칸을 다시 선택합니다. 상세 결정은 [ADR-020](docs/ADR/ADR-020-rendering-boundaries-and-recovery.md)을 참고하세요.

#### 기기 글꼴을 바꾸거나 제목을 다른 창으로 옮길 때

- **0.1.9**에서 페이지가 같은 이름으로 다른 웹 글꼴을 등록했다면 새 `FontFace`를 읽고 등록을 마친 뒤 `FontKku.refreshAll(제목)`을 부르세요. 본문을 보이거나 제목을 다른 문서로 옮긴 뒤에도 쓸 수 있습니다. 여러 제목이 같은 글꼴을 쓰면 해당 구역을 넘기세요. [치수만 다시 맞춘 경우](docs/ARCHITECTURE/browser-runtime-design.md#기기-글꼴을-다시-재는-조건)에는 빈 배열이 돌아올 수 있습니다.
- 자모나 조각에만 적용한 CSS를 바꿨다면 0.1.9에서는 같은 호출로 그 자모를 다시 맞출 수 있습니다. 페이지가 속성 변화를 직접 관찰한다면 [직접 쓴 설정만 관찰](docs/ARCHITECTURE/browser-runtime-design.md#문자-후보의-진단과-페이지의-관찰자)하세요. 진단 표시가 바뀔 때마다 갱신하면 반복될 수 있습니다.
- **공개판 0.1.7**에서 이전 글자 위치가 남으면 새 글꼴에 다른 이름을 쓰세요. 해당 문서에서 본문을 보인 다음, 새 이름으로 `--fy-font-family`를 바꾸고 `FontKku.refreshAll(제목)`을 부르세요.
- **서로 다른 판을 읽은 창**으로는 앱이 가진 원문을 보내세요. 받는 문서에서 `document.createElement("span")`으로 새 요소를 만들고 `class="font-kku"`와 글꼴 속성을 지정합니다. 새 요소의 `textContent`에 원문을 넣고 붙인 다음 받는 쪽의 `FontKku.render(요소)`를 부르세요. 이미 그린 요소의 `textContent`에는 낱자와 낭독용 원문이 함께 들어갑니다. 원문을 따로 두지 않았다면 그리기를 마친 뒤 `getAttribute("data-source")`로 읽을 수 있습니다.

#### 자동 시작을 직접 정할 때

모듈을 모델/평문 API 용도로만 가져오거나 초기 DOM 변경 시점을 직접 제어하려면
런타임을 불러오기 전에 자동 시작을 끕니다. 한 구역만 그릴 때는 `upgradeAll`에 그 구역을 넘깁니다. 아래 예에서는 글꼴 CSS를 미리 연결해 둡니다.

```js
globalThis.FontKkuConfig = { bootstrap: false };
const { default: FontKku } = await import("@tty.link/font-kku");
const poster = document.querySelector("#poster");
if (poster) FontKku.upgradeAll(poster);
```

`upgradeAll(poster)`는 자손을 찾습니다. `poster` 자체가 바탕 요소일 때는 `upgrade(poster)`를 씁니다. 이후에 넣는 요소도 직접 시작하세요. `bootstrap(poster)`를 부르면 전용 태그가 문서에 등록됩니다. 이때 **구역 밖의 `<font-kku>`도 정적 HTML까지 다시 그립니다**. 인자로 좁혀지는 것은 자손 검색과 반환 목록입니다. [시작 범위와 시점](docs/ARCHITECTURE/framework-guide.md#시작-범위와-시점)을 참고하세요.

브라우저 배포물은 별도 빌드가 필요 없는 IIFE script와 이를 감싼 ESM 진입점(`font-kku.mjs`)이고, Node 진입점은 CommonJS `require()`와 ESM `import`를 모두 제공합니다. 자동 브라우저 시험은 Playwright Chromium을 기준으로 하고, 엔진마다 다를 수 있는 기능은 Firefox와 WebKit에서도 봅니다. 공개 전 검증은 세 엔진이 모두 있어야 통과합니다.

### 디자인 API (실험)

자모마다 무엇으로 그리고(원소 획·그림 세트·글꼴), 그림이 있어도 조립할지, 어떤 글꼴 모양으로 찍을지를 **디자인** JSON으로 정합니다([ADR-025](docs/ADR/ADR-025-hangul-composition-design.md), 형식 `spec/design.schema.json`). 0.1.1부터 있는 실험 API라 이름과 형식이 바뀔 수 있습니다. 구조는 JSON으로 등록하고 CSS는 이름만 고릅니다.

```html
<!doctype html>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>두 가지 그림 세트 섞기</title>
<script src="https://cdn.jsdelivr.net/npm/@tty.link/font-kku@0.1.9/font-kku.min.js" data-fonts="sebul" data-jamo-sets="pilgi-box dunggeun-box"></script>
<script>
  FontKku.registerDesign("mix", {
    version: "1.2",
    // 세벌식 — 직결식은 sebul-fixed-v1, 네모꼴은 square-context-v1
    layout: { profile: "sebul-cases-v1", revision: FontKku.layoutProfiles["sebul-cases-v1"].revision },
    mode: "svg",
    sources: { hand: { kind: "svg", assetSet: "pilgi-box" }, round: { kind: "svg", assetSet: "dunggeun-box" } },
    defaults: { source: "hand", method: "auto" },
    roleSources: { final: "round" },
    rules: [{ id: "ppa", match: { jamo: "ㅃ" },
              apply: { method: "compose", recipe: "double-bieup", bindings: { right: { source: "round" } } } }]
  });
</script>
<font-kku style="--fy-design: mix" size="64">뿌리 깊은 나무</font-kku>
```

| API | 하는 일 |
| --- | --- |
| `registerDesign(name, design, { replace? })` | 검사해 등록합니다. 첫 오류를 던집니다(`error.code`·`error.path`). 같은 이름에 다른 내용은 `DESIGN_NAME_TAKEN` — `{ replace: true }`면 바꾸고 그 이름을 고른 글자를 다시 그립니다 |
| `validateDesign(design)` | 같은 규칙으로 검사만 합니다 — `{ ok, errors: [{ code, path, message }] }`, 오류를 모두 돌려주고 던지지 않습니다 |
| `unregisterDesign(name)` · `designs()` | 등록 지우기(그 이름을 쓰던 글자는 `DESIGN_NOT_REGISTERED`) · 등록된 이름 목록 |
| `planJamo(jamo, opts)` · `traceOf(host)` | 자모 하나의 조립 계획 · 그린 바탕 요소의 조각마다 소스·조립식·이긴 규칙·상태 |
| `stagePreview(set, stage)` · `authoringProgress(set)` | 그림 세트를 원형 8·기본 24·확장 40까지만 그린 셈 치는 미리보기 디자인 · 단계마다 그린 자모 |

- `mode`는 `primitive`(원소 획)·`svg`(그림 세트)·`font`(글꼴 팔레트 — 페이지가 실어 둔 글꼴을 역할·자모·조각마다)입니다. 조립식(`double-bieup`, ㅎ = ㆍ + ㅡ + ㅇ의 `hieut-added-lines` …)은 `spec/jamo-recipes.json`에 있습니다.
- 고정 글꼴 모양(세벌식·직결식)은 같은 역할·자모를 한 가지로 그린다는 원칙을 밝힙니다(`FontKku.layoutProfiles[프로파일].match`·`occurrence`). 짜임별 규칙(`DESIGN_FIXED_CONTEXT`)과 자리마다 변주(`DESIGN_FIXED_VARIATION`)는 받아서 그대로 지키되 원칙을 깬다고 알립니다(`warnings`, 등록 때 콘솔 경고). 그릴 수 없는 합자 모음 통째 그리기(`DESIGN_FIXED_COMPOUND`)만 거부합니다. `layout`을 적지 않은 디자인은 네모꼴로 그립니다.
- 고르지 못하면 지금 설정으로 그리고 바탕 요소의 `data-fy-design-status`로 알립니다: `DESIGN_NOT_REGISTERED`(미등록 이름 — 등록하면 다시 그림), `DESIGN_TOKEN_INVALID`(이름 문법), `DESIGN_UNSUPPORTED_FONT`(그림 자소 글꼴처럼 디자인을 받지 않는 글꼴).
- 브라우저에서 만들려면 [글꼴 작업실](https://font.tty.link/font-studio.html)의 디자인 칸을 씁니다 — 선·원/직접 그린 그림/기존 글꼴 세 가지로 시작하고, 원형 8 → 24 → 40 그리기, 조립식 비교, 출처, 글꼴 팔레트를 거쳐 디자인 JSON·페이지용 코드·묶음 파일로 가져갑니다([글꼴 작업실 설계](docs/ARCHITECTURE/font-studio.md)).

## 평문 모드와 터미널 명령

브라우저 CSS 없이 한글을 2줄 평문으로 분해할 수 있습니다. 이 모드에는 `font`, `size`, 움직임이 적용되지 않습니다.

```js
const FontKku = require("@tty.link/font-kku");

FontKku.renderText("안녕하세요").forEach((line) => console.log(line));
```

패키지를 설치한 프로젝트에서 실행합니다.

```bash
npx font-kku-text "안녕하세요 반갑습니다"
printf "한글\n테스트\n" | npx font-kku-text
npx font-kku-text --version
```

[행사 시간표 예제](skill/terminal.md#두-줄에-맞춘-행사-시간표)처럼 앞에 시각을 붙일 때는 아랫줄의 빈칸도 그대로 두세요. 명령은 인자와 표준 입력(파이프 또는 `-`)을 받습니다. 받는 파일의 글자 부호화와 긴 줄을 나누는 법은 [봇·터미널 안내](skill/terminal.md#요령), 상세 출력 규칙과 `--` 옵션 경계는 [Text Mode Design](docs/ARCHITECTURE/text-mode-design.md)을 참고하세요.

## 한글 글꼴·입력기 없는 기기

한글 글꼴도 한글 입력기도 없는 기기(키오스크, 최소 설치 리눅스, 외국에서 빌린 컴퓨터)에서도 한글을 보이고 쓰게 할 수 있습니다([ADR-012](docs/ADR/ADR-012-hangul-ime-and-fontless-devices.md)).

- **보이기** — 기본 원소 획(글꼴을 밝히지 않은 글, `jikgyeol`·`sebul`·`gothic`·`malang`)은 자소와 낱자(`ㅋㅋ`, 조합 중인 `ㄱ`)를 CSS 획으로, 그림 자소 글꼴(`sprite-system`·`pilgi`·`dunggeun`·`butgeul`·`pixel`·`dojang`·`chalk`·`crayon`·`jasu`와 0.1.8의 새 글꼴 스물한 종)은 자소판 그림으로 칠해 기기 글꼴이 필요 없습니다. 기기 글꼴로 그리는 꾸러미 글꼴(`neon`·`sticker` …)과 `--fy-face: device`만 한글 글꼴이 있어야 합니다 — `FontKku.hasHangulFont()`가 `false`면 꾸러미 글꼴 대신 같은 꾸밈 클래스(`kku-look-*`)를 원소 획에 거세요.
- **쓰기** — 선택 모듈 `font-kku-ime.js`(npm `@tty.link/font-kku/ime`)가 영문 자판의 키를 두벌식 표준·세벌식 390·세벌식 최종 배열대로 받아 유니코드 한글을 조합합니다. `<input>`·`<textarea>`에 `attach()`로 붙이거나, `convert()`로 키 문자열을 한 번에 바꿉니다. `attach()`로 친 한글은 Cmd/Ctrl+Z로 되돌리고, 선택이 없는 칸(`type="email"`·`number` 등)에는 붙지 않습니다(`TypeError`).

```html
<!doctype html>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>한글 입력</title>
<textarea rows="3" aria-label="한글 입력"></textarea>
<script src="font-kku-ime.js"></script>
<script>
  FontKkuIme.convert("dkssudgktpdy");                 // "안녕하세요"
  const ime = FontKkuIme.attach(document.querySelector("textarea"), { layout: "sebeol-final" });
  // ime.detach(); — 칸은 두고 입력기만 끕니다
</script>
```

완성된 예는 사례의 웹 앱 [전광판](https://font.tty.link/sign.html)과 [메모장](https://font.tty.link/memo.html)입니다. 주소에 `?hangul-font=none`을 붙이면 글꼴 없는 기기처럼 보입니다.

## 움직임, 변주, 접근성

코어의 글자 단위 움직임은 `rise`, `fade`, `stagger`, `bounce`, `wiggle`, `drift` 여섯 가지입니다. `motion` 확장(`font-kku-motion.css`)은 자모 단위 움직임 일곱 가지를 더합니다: `assemble` 자모 조립, `drop` 받침 톡, `wave` 물결, `flicker` 깜빡임, `cycle` 색 순환, `shine` 반짝, `scroll-assemble` 스크롤 조립. 그리고 벡터 자소를 획으로 쪼개 획순대로 긋는 `draw` 획순 그리기가 있습니다(획 깊이 `stroke-depth="stroke"`, ADR-018). 한 번 도는 움직임은 다시 그리면(`FontKku.refresh`, `FontKkuFx.replay`) 다시 돌고, 조상에 `data-kku-paused`를 두면 그 자리에 섭니다. `cycle`과 `shine`은 짧은 제목에만 거세요([까닭](skill/compose.md#조합-요령)). 상호작용은 `fx` 확장(`font-kku-fx.js`, npm `@tty.link/font-kku/fx`)의 `FontKkuFx.type`·`scatter`·`magnet`·`shuffle`이 맡습니다.

`data-kku-fx`로 붙인 효과는 0.1.8부터 탭이나 모달을 문서에서 떼어 냈다가 다시 붙여도 돌아옵니다. 문장을 지정하지 않은 `type`은 멈춘 채로 남습니다. 효과를 정리할 때는 떼어 둔 동안 `FontKkuFx.unbind(요소)`를 부릅니다. [효과의 수명](docs/ARCHITECTURE/animation-and-variation.md)을 참고하세요.

고정 씨앗값은 재현 가능한 변주를, `auto`/`random`은 그릴 때마다 다른 값을 만듭니다. 자소별 변주는 `jamo-seeds`(또는 `FontKku.applyJamoSeeds()`)와 공개 CSS 변수를 조합하고, 겹침 감사를 통과한 공용 변주 클래스 `kku-vary-tilt`·`bob`·`width`·`hue`·`ink`(`looks` 확장)가 어느 글꼴에나 걸립니다(`weight`는 그림 자소 글꼴을 뺀 글꼴에서, `hoek`은 획 깊이에서).

**씨앗 반응 글꼴**(`malang`·`crayon`·`chalk`·`jasu`·`sticker`·`glitch`)은 글꼴이 직접 씨앗을 읽어 자모마다 기울기·위치·색조를 흔듭니다([ADR-016](docs/ADR/ADR-016-seed-aware-fonts.md)). 켜지 않으면 모양이 그대로이고, 흔들림 폭은 겹침 감사의 씨앗 표본을 통과한 범위입니다.

```html
<font-kku font="crayon" seed="auto" jamo-seeds>하하하하</font-kku>  <!-- 그릴 때마다 새로 -->
<font-kku font="crayon" seed="민지" jamo-seeds>하하하하</font-kku>  <!-- 언제나 같은 모양 -->
```

런타임은 분해된 관리 root를 `aria-hidden="true"`로 숨기고, 형제 `part="sr-source"`에 원문을 보존합니다([ADR-003](docs/ADR/ADR-003-accessibility-contract.md)). 읽히는 글자는 이 노드 하나라 바탕 요소에 `aria-label`을 쓰지 않으며(0.1.1부터 — 정적 렌더러도 같습니다), 직접 붙인 `aria-label`·`role`은 그대로 둡니다. 그래서 `<button class="font-kku">확인</button>`의 이름은 "확인"이고, 바탕 요소를 골라 복사하면 원문만 복사됩니다. 원문을 코드에서 읽을 때는 `data-source`를 씁니다. 다만 바탕 요소 안의 원래 텍스트 DOM은 관리 DOM으로 교체되므로 SEO나 hydration 보장을 과장해서는 안 됩니다. 의미 태그를 유지해야 하면 클래스 방식을 쓰세요. 직접 만든 움직임에는 `prefers-reduced-motion` 가드를 직접 추가해야 합니다.

**편집할 때는 [입력 칸과 미리보기](#입력으로-제목-바꾸기)를 분리하세요.** 0.1.7에서 `Intl.Segmenter`가 없으면 `contenteditable` 안의 ‘가나다’ 중 ‘나’만 잘라도 앞뒤가 함께 사라질 수 있습니다. 0.1.8에서는 두 자모를 원문의 ‘나’에 대응시켜 ‘가다’를 남깁니다. 지울 범위가 분명하지 않으면 삭제를 멈춥니다.

그린 제목에서 일부를 바로 잘라내면 브라우저의 **실행 취소**로 그 부분이 돌아오지 않을 수 있습니다. 원문을 `input`이나 `textarea`에 두고, 입력할 때는 제목만 다시 그리세요. 이렇게 하면 입력 칸의 편집 기록과 선택 위치를 브라우저가 관리합니다.

한 섀도 DOM 안의 두 제목에 걸쳐 일부씩 고르면 0.1.8은 같은 원문 범위로 평문과 서식을 함께 복사합니다. 0.1.7에서는 서식이 있는 칸에 선택하지 않은 글자가 들어갈 수 있어 원문에서 복사하세요. [선택과 복사](docs/ARCHITECTURE/text-segmentation-model.md#선택과-복사)에 예와 제한을 정리했습니다.

**여러 창에서 편집할 때**는 편집 칸 하나를 한 창에서 관리하세요. 같은 출처의 두 창이 한 편집 칸에 제목을 따로 그렸다면, 양쪽이 모두 0.1.9면 같은 트리 안에서 선택한 두 제목과 사이의 글을 함께 복사합니다. 잘라내기를 눌러도 원문은 모두 남깁니다. 한쪽이 0.1.7이나 0.1.8이면 한쪽만 지워질 수 있습니다. 판을 섞을 때는 받는 창에서 새 요소에 원문을 넣고, [선택 범위를 확인할 수 없는 경우](docs/ARCHITECTURE/text-segmentation-model.md#편집-영역에서-주의할-경우)에는 입력 칸을 사용하세요.

편집 프레임을 닫기 전에 그 안에서 그린 제목을 확인하세요. 본문 쪽 그림자 트리에 남길 제목은 본문 창에서 **같은 요소**를 모두 다시 그립니다. 닫은 뒤 안쪽 제목만 새 요소로 바꾸면 그 영역을 가로지르는 복사와 잘라내기가 계속 멈출 수 있습니다.

서버에서 정적 HTML만 필요하면 아래 보조 렌더러의 `render_html`과 CSS를 씁니다. 브라우저 런타임도 함께 실으면 정적 바탕 요소의 원문과 설정을 넘겨받아 관리 DOM을 새로 그립니다. 서버가 만든 자식 노드나 그 노드에 붙인 사건 처리기를 유지하는 하이드레이션 API는 없습니다.

## 보조 렌더러

Python, Go, Rust, Ruby 구현은 JavaScript 코어를 감싼 것이 아니라 `spec/` 계약을 독립적으로 구현한 보조 렌더러입니다. 모두 2줄 평문과 정적 HTML 출력을 제공합니다. 기본 번들에는 `sebul`·`gothic`이 들어 있고, 호출별 `FontDefinition`으로 사용자 system 글꼴 CSS와 기본 깊이를 전달할 수 있습니다. sprite/vector 재료와 그림 세트, 디자인(`registerDesign`), 자동 URL 로딩, 상호작용은 정적 렌더러에서 지원하지 않습니다.

글꼴을 밝히지 않은 호출(`render_html(text)`, 빈 이름, 0.1.5부터 `"auto"`)은 브라우저의 `<font-kku>`처럼 기본 글꼴 모양 세벌식(`sebul-cases-v1`, [ADR-028](docs/ADR/ADR-028-sebeol-cases-and-jikgyeol.md))으로 그립니다. 자모 자리는 런타임처럼 함께 싣는 코어 CSS의 모양 값 규칙이 고릅니다([ADR-030](docs/ADR/ADR-030-one-engine-glyph-shapes.md)). 자모는 런타임 기본처럼 원소 획으로 그려([ADR-027](docs/ADR/ADR-027-static-element-face.md)) 브라우저·JS 없이도, 읽는 기기에 어떤 한글 글꼴이 있든 같은 모양입니다. 세벌식 모양은 두고 기기 글꼴 글자로 그리려면 `face="device"`(Ruby `face: "device"`, Go `WithFace("device")`, Rust `face: "device"`), 0.1.0의 기본값처럼 글꼴의 네모꼴로 그리려면 `font="sebul"`을 넘기세요. 짓는 방식([ADR-034](docs/ADR/ADR-034-composition-modes.md))은 고르지 않아도 되고, 고르려면 `composition="syllable"`(Ruby `composition:`, Go `WithComposition`, Rust `HtmlOptions.composition`)을 넘깁니다 — 나누기 부분을 그리고, 조각 깊이(`pieces`·`origins`)는 `COMPOSITION_UNSUPPORTED` 진단만 남깁니다.

서버에서 만든 제목을 **브라우저에서도 처음 고른 방식으로** 그리려면 0.1.8의 [`mode="handoff"`](docs/ARCHITECTURE/renderer-contracts.md#브라우저에서-처음-고른-방식으로-그리기)로 요소를 만들고 같은 판의 CSS와 `font-kku.js`를 붙이세요. 예를 들어 `font="sebul"`, `composition="jamo"`, `coda_depth="whole"`이면 웹에서 모음만 나눕니다. 스크립트가 시작될 때 모양이 바뀔 수 있습니다. 정적 문서는 기본 `static`, 그린 나누기를 넘길 때는 `fragment`를 쓰세요. 구판의 HTML에서 원래 선택을 알아내야 한다면 호출 인자가 필요합니다.

Unicode 정책·지원 범위는 [capabilities.json](spec/capabilities.json), API 예제와 생성 절차는 [언어 공통 렌더 계약](docs/ARCHITECTURE/renderer-contracts.md)을 참고하세요. 줄바꿈 단위, 인라인 스타일을 막는 보안 정책, 런타임과 함께 실을 때의 차이는 [서버 정적 HTML 안내](skill/terminal.md#서버에서-js-없는-정적-html--render_html)에 있습니다.

| 언어 | 평문 API | HTML API |
| --- | --- | --- |
| Python | `font_kku.render_text(text)` | `font_kku.render_html(text, ...)` |
| Go | `fontkku.RenderText(text)` | `fontkku.RenderHTML(...)` |
| Rust | `font_kku::render_text(text)` | `font_kku::render_html(...)` |
| Ruby | `FontKku.render_text(text)` | `FontKku.render_html(...)` |

레지스트리에는 npm 패키지만 공개했습니다. Python·Go·Rust·Ruby 렌더러는 아직 PyPI·Go 모듈 프록시·crates.io·RubyGems에 없고 npm 패키지에도 들어 있지 않아, 지금은 npm만으로 설치할 수 없습니다. 원본 저장소를 가진 곳에서만 로컬 package와 path dependency로 씁니다. JavaScript/Python/Rust/Ruby package는 `package.json`의 버전 하나를 함께 쓰고, Go 모듈 버전은 release tag로 부여합니다. 번호 규칙은 [ADR-022](docs/ADR/ADR-022-npm-name-and-versioning.md)를 따릅니다. 설치·패키징과 언어별 한계는 [Multi-language Renderers](docs/PLAN/multi-language-renderers.md)와 [TESTING.md](TESTING.md)를 확인하세요.

## 선택형 제작 도구

제작 모델은 `@tty.link/font-kku/authoring`에서 불러옵니다. CSS 편집·글꼴 검사·디자인·그림 문서 모델은 DOM이나 런타임을 초기화하지 않습니다. 런타임이 필요한 제작 연산에만 `FontKku`를 전달합니다.

앱에 브라우저 편집기를 붙일 때는 [작업실 삽입 예제](#내-앱에-작업실-붙이기)를 사용하세요. `exportProject()`는 프로젝트 v2, `exportPackage()`는 편집 원본인 글꼴 묶음을 돌려줍니다. [작업실 구조](docs/ARCHITECTURE/font-studio.md)에 정적 스크립트 사용법과 자동화 계약이 있습니다.

## 설치판과 저장소

설치한 폴더의 [package.json](package.json)에서 `version`을 확인하세요. 개발 사본이 같은 번호로 뒤의 변경을 담기도 합니다. 아래 표에는 이전 두 판에서 옮길 때 확인할 점을 모았습니다.

| 0.1.9에서 확인할 것 | 0.1.8에서 옮길 때 |
|---|---|
| 글자 모양 | 새 웹 글꼴이 같은 이름을 쓴다면 등록 뒤 [해당 구역을 다시 맞추세요](#기기-글꼴을-바꾸거나-제목을-다른-창으로-옮길-때). |
| 편집 | 두 창이 그린 제목을 같은 영역에서 함께 잘라내면 원문을 남깁니다. 두 창에 같은 판을 사용하고 창을 옮길 때는 원문을 보내세요. |
| 글꼴 제작 | [자소판 주소를 읽는 함수](authoring/README.md#css에서-자소판-경로-읽기)를 제공합니다. 빈 작업실에서만 소개 화면의 펜 설정을 이어받습니다. |
| 그리기와 성능 | 기본 글꼴과 간격은 유지합니다. `FontKkuConfig.reuseGlyphs`는 계속 기본으로 꺼져 있습니다. |

**0.1.7에서 0.1.8로 옮길 때** 아래 변경도 확인하세요.

| 확인할 것 | 0.1.7 | 0.1.8 |
|---|---|---|
| 글꼴 | 등록 글꼴 22종 | [제목용 열여덟 종과 작은 글씨·가로 간판 세 종](skill/fonts.md)을 더한 43종 |
| 바뀌는 문장 | 자식 글이나 `refresh`의 `text` 옵션 | 전용 태그의 `text` 속성도 지원 |
| 기기 글꼴을 다시 받을 때 | 이름을 그대로 두면 앞서 잰 치수가 남을 수 있음 | [새 면을 등록하고 해당 범위를 갱신](#기기-글꼴을-바꾸거나-제목을-다른-창으로-옮길-때) |
| 글꼴을 고를 때 | 글꼴별 견본과 비교 문구 | [두 글꼴을 같은 폭에 놓고 줄 끝과 칠을 비교](studio/README.md#내-문장과-비교-문구)하고 기기 글자에 한글도 곁들일 수 있음 |
| TypeScript | 런타임·선택 모듈·작업실 선언 | 제작 모듈과 CSS 가져오기, 선택 실험 `FontKkuConfig.reuseGlyphs`(기본 꺼짐)에도 선언 제공 |
| 시험 자료 | `spec/element-layer.json`과 `spec/resolver-cases.json`을 npm에서 가져올 수 있음 | 두 경로는 소스 저장소에서만 제공. 해당 자료에 의존하면 0.1.7을 고정하거나 같은 판의 소스에서 읽기 |
| 글꼴 작업실 | 저장 공간이 부족하면 초안에서 자소판이 빠질 수 있음 | [자소판 복원과 경고별 조치](studio/README.md#작업을-닫기-전에), 잘린 문장 잇기, 비교 문구와 16px부터의 미리보기 지원 |
| 서버에서 만든 제목 | `static` 문서와 `fragment` 요소 | [`handoff` 요소](docs/ARCHITECTURE/renderer-contracts.md#브라우저에서-처음-고른-방식으로-그리기)로 웹에서 고른 나누기와 조각 복원 |
| 제작 모델 두 사본 | Node에서 불러오는 순서에 따라 다른 글꼴 표를 읽을 수 있음 | [`require`와 `import` 모두 해당 사본의 모델 사용](authoring/README.md) |
| 기기 글꼴 원본 | 새 세벌식·직결식 배치의 디자인은 열지 못할 수 있음 | 구판에 보낼 때 [이전 작업실용 사본](studio/README.md#기기-글꼴-원본을-이전-작업실로-보낼-때) 사용. 새 배치의 일반 원본 파일에도 복구 정보 포함 |

[제작 안내](skill/SKILL.md)와 같은 폴더의 [설치 예제](skill/setup.md)와 [자모 그리기](skill/draw-jamo.md)는 그 판에서 함께 쓸 수 있습니다. [공개 계약](docs/ARCHITECTURE/public-surface.md)에서 사용·제작·내부 이름을 구분합니다. [혼합 제작](docs/ADR/ADR-040-jamo-sources-and-mixed-composition.md)은 직접 켜는 실험입니다. 동적 생성기 모듈은 설치판에 없고 혼합 디자인은 TTF로 내보낼 수 없습니다.

저장소 경로는 루트부터 읽습니다. npm 설치판에 제품 요구서, 구현 현황, 변경 이력, 사이트 도입부 목록과 사람의 판독 기록은 포함하지 않습니다. [결정 기록](docs/ADR/ADR-041-hangul-engine.md)만으로 모든 실험이 제공된다고 판단할 수 없습니다. 저장소에서도 같은 판 번호의 개발 사본과 실제 배포 파일을 구분하세요.

공개용 저장소에서는 개별 계획의 첫 문단에서 완료 범위와 후속 경로를 찾습니다. 제품 계획 001은 두 편입니다. 이전 마무리는 저장소 전용 `docs/PLAN/product-closure-roadmap.md`, 소개와 도구 개편은 저장소 전용 `docs/PLAN/product-reform.md`입니다. 개발용 상위 계획 목차와 내부 검토·운영 기록은 공개 사본에서 빠집니다.

## 데모 사이트

사이트는 패키지와 별도로 배포합니다. [사이트 문서](https://font.tty.link/docs.html)에서 사용한 패키지 판을, [전체 도입부](https://font.tty.link/worlds.html)에서 화면 목록을 확인하세요. 첫 방문에 보이는 한 편으로 전체를 셀 수 없습니다.

- [홈](https://font.tty.link/)에서 내 문장을 바꿔 보고 [폰꾸란?](https://font.tty.link/about.html)에서 자모 규칙을 살펴봅니다.
- [손글씨](https://font.tty.link/handwriting.html)는 두 칸부터 시작합니다. [내 기기 글꼴](https://font.tty.link/device-font.html)은 한 서체의 자모를 재배치합니다. [그림 글꼴 섞기](https://font.tty.link/mix.html)는 자모나 음절에 서로 다른 그림을 씁니다. 여러 서체를 섞으려면 [자모 조합실](https://font.tty.link/lib/studio/font-mix.html)을 여세요.
- [도구 모음](https://font.tty.link/apps.html)에서 [한글 입력기](https://font.tty.link/type.html), [메모장](https://font.tty.link/memo.html), [전광판](https://font.tty.link/sign.html)을 엽니다. 마크다운·HTML을 글로 옮길 때는 [평문 변환기](https://font.tty.link/text.html)를 씁니다.
- [AI 밑그림](https://font.tty.link/ai-font.html)에서 받은 자모를 확인하고 손글씨로 다듬습니다. [글꼴 파일 받기](https://font.tty.link/font-file.html)에서 지원하는 원본을 열어 설치용 TTF나 웹용 WOFF로 받습니다.
- [글꼴과 테마](https://font.tty.link/fonts.html)에서 같은 문장으로 모양과 꾸밈을 비교합니다. [효과 견본](https://font.tty.link/effects.html)에서는 자모 조립·물결·획순 그리기와 커서 자석 등 상호작용에 필요한 코드를 봅니다. [움직이는 제목](https://font.tty.link/title.html)에서는 첫소리·모음·받침에 규칙을 줍니다.
- [갤러리](https://font.tty.link/showcase.html)에서 작품을 골라 그대로 쓰거나 [글꼴을 바꿉니다](https://font.tty.link/remix.html). 빈 문서에서 출발하려면 [새 페이지 만들기](https://font.tty.link/create.html)를 엽니다.
- [문서](https://font.tty.link/docs.html): 설치, 바탕 요소와 속성, 줄바꿈, 꾸미기(CSS), 움직임·변주, 평문·봇, AI와 쓰기, 글꼴 만들기, API·CSS 레퍼런스
- [글꼴 작업실의 그리기](https://font.tty.link/font-studio.html#draw)에서 ㅁ 한 칸부터 그려 볼 수 있습니다. **내 글꼴 가져가기**를 누르고 **글꼴 이름**을 넣은 다음 **전체 한글** 또는 **현재 문장만**을 고른 뒤 **TTF 받기**를 누릅니다. **HTML 받기**와 **편집 원본 받기**는 따로 쓸 수 있습니다. 이전 판 0.1.5에서는 **내보내기 → 글꼴 파일(TTF)**로 전체 파일을 바로 받고 **글꼴 묶음 파일**로 편집 원본을 보관합니다. [SVG 입력부터 파일 확인까지](skill/draw-jamo.md).

[개발 도구](https://font.tty.link/docs.html#dev-tools)에서는 [API 놀이터](https://font.tty.link/api-studio.html)로 같은 문장을 화면·평문·구조 모델로 살펴봅니다. [기본 글](https://font.tty.link/basic-text.html), [줄바꿈](https://font.tty.link/layout-modes.html), [짜임 비교](https://font.tty.link/shape-comparison.html), [그림 자소 보기](https://font.tty.link/sprite-demo.html), [움직임 훅](https://font.tty.link/animation-catalog.html), [재료와 그릴 범위](https://font.tty.link/faces.html)도 실험할 수 있습니다. 두 줄 문자가 필요하면 [터미널 배너와 봇](https://font.tty.link/terminal.html)을 여세요.

## 목적별 문서 지도

**‘저장소 전용’으로 표시한 경로는 npm 패키지에 없습니다.** 설치 폴더에서는 [패키지 판](package.json)과 함께 받은 문서·예제를 기준으로 읽으세요.

| 목적 | 먼저 볼 문서 |
| --- | --- |
| 폰꾸의 목표 | ‘받침만 움직이기’처럼 한글의 짜임을 규칙으로 정해 새 문장에도 씁니다. 저장소 전용 `docs/PRD/core-product-scope.md#goal` · 저장소 전용 `docs/PRD/problems-and-use-cases.md#확정한-핵심-메시지` |
| 이렇게 동작하는 까닭, 글꼴 모양·재료·디자인·짓는 방식을 한 그림으로 | [모양·재료·디자인](docs/ARCHITECTURE/shape-material-design.md), [한글 엔진 결정](docs/ADR/ADR-041-hangul-engine.md#status) |
| 처음 쓰거나 페이지에 적용 | [빠른 시작](#빠른-시작), [붙이기](skill/setup.md), 설계 근거는 [Framework Guide](docs/ARCHITECTURE/framework-guide.md) |
| 이 판에서 쓸 수 있는 기능과 글꼴 | [설치판과 저장소](#설치판과-저장소), [글꼴 목록 자료](spec/fonts.json), 저장소 전용 `IMPL_STATUS.md#지금-상태` |
| 런타임 수명주기, API, DOM 이해 | [Browser Runtime Design](docs/ARCHITECTURE/browser-runtime-design.md), [Text Segmentation Model](docs/ARCHITECTURE/text-segmentation-model.md) |
| CSS 글꼴 제작·교정 | [Font Authoring and Calibration Guide](docs/ARCHITECTURE/font-authoring-and-calibration-guide.md), [Style Font System](docs/ARCHITECTURE/style-profile-system.md), [글꼴 작업실](docs/ARCHITECTURE/font-studio.md) |
| 그림 자소 글꼴 제작 | [Image Sprite Fonts](docs/ARCHITECTURE/image-sprite-fonts.md), [글꼴 작업실 재료 탭](docs/ARCHITECTURE/font-studio.md) |
| 파생 글꼴과 한 줄 설치 | [ADR-010](docs/ADR/ADR-010-derived-fonts-and-script-loader.md) |
| 글꼴·꾸밈·변주·움직임·상호작용 조합과 테마 | [조합 체계](docs/ARCHITECTURE/composition-axes.md), [ADR-017](docs/ADR/ADR-017-composition-axes-and-themes.md) |
| 어떤 이름이 약속인가 — 쓰는 계약·제작 계약·내부 | [공개 표면 지도](docs/ARCHITECTURE/public-surface.md), [ADR-038](docs/ADR/ADR-038-public-surface-tiers.md) |
| 기본 글꼴 모양 세벌식·직결식, 원소 획, 디자인(실험) | [ADR-028](docs/ADR/ADR-028-sebeol-cases-and-jikgyeol.md), [ADR-026](docs/ADR/ADR-026-sebul-fixed-layout.md), [ADR-024](docs/ADR/ADR-024-hangul-principle-rendering.md), [ADR-025](docs/ADR/ADR-025-hangul-composition-design.md), [글꼴 작업실](docs/ARCHITECTURE/font-studio.md) |
| 접근성(낭독·복사) | [ADR-003](docs/ADR/ADR-003-accessibility-contract.md) |
| 한글 글꼴·입력기 없는 기기, 영문 자판 한글 입력 | [ADR-012](docs/ADR/ADR-012-hangul-ime-and-fontless-devices.md), [문서 · 글꼴·입력기 없는 기기](https://font.tty.link/docs.html#nofont) |
| 움직임과 씨앗값 변주 | [Animation and Variation](docs/ARCHITECTURE/animation-and-variation.md) |
| 터미널 명령과 서버 정적 HTML | [Text Mode Design](docs/ARCHITECTURE/text-mode-design.md), [언어 공통 렌더 계약](docs/ARCHITECTURE/renderer-contracts.md), [ADR-027](docs/ADR/ADR-027-static-element-face.md) |
| 용어 | [용어집](docs/GLOSSARY.md) |
| 전체 구조와 의사결정 | 저장소 전용 `ARCHITECTURE.md`, 저장소 전용 `ADR.md` |
| 개발·릴리스 검증 | [TESTING.md](TESTING.md) |
| 2026-12-28에 확인한 문제와 0.1.9에서 바뀐 점 | 저장소 전용 `CHANGELOG.md#2026-12-28-개발판` · 저장소 전용 `TODO_LIST.md#결정-대기` |
| 다음 일과 사람의 판단 | 저장소 전용 `TODO_LIST.md#now`, 저장소 전용 `TODO_LIST.md#결정-대기` |
| 바뀐 것 | 저장소 전용 `CHANGELOG.md` |
| AI 에이전트의 font-kku 작업 | [사용과 제작](skill/SKILL.md) · 저장소 전용 `skills/font-kku/SKILL.md` |

### 저장소 지도

| 자리 | 무엇인가 | 시험 |
| --- | --- | --- |
| `font-kku.js`·`font-kku.css` | 브라우저 런타임 정본(빌드 없음) | `npm test`, 브라우저 스모크 |
| `font-kku-fx.js`·`font-kku-ime.js`·`font-kku-device.js`·`font-kku-export.js`, `font-kku-looks.css`·`font-kku-motion.css` | 선택 확장 — 상호작용·입력기·기기 글꼴 보정·글꼴 파일 내보내기, 꾸밈·움직임 | `npm test`, 브라우저 스모크 |
| `profiles/` | 글꼴 CSS·자소판·그림 세트 | 글꼴 린트(`npm run verify:fast`), 감사(`npm run verify`) |
| `spec/` | 언어 공통 명세 정본(표·사례·변수·글꼴 목록) | `npm test`(어긋남 검사), 생성물 검사 |
| `authoring/` | 제작·검사 모듈(`@tty.link/font-kku/authoring`, [ADR-029](docs/ADR/ADR-029-library-authoring-and-site.md)) — DOM 없이 쓰는 글꼴 CSS·디자인·그림·검수 모델. [안내](authoring/README.md) | `npm test` |
| `studio/` | 선택형 글꼴 작업실 UI(`@tty.link/font-kku/studio`, `studio/index.html`) — [안내](studio/README.md), [작업실 구조](docs/ARCHITECTURE/font-studio.md) | `tests/test_studio_*.py`(브라우저 스모크 단계) |
| `renderers/python`·`go`·`rust`·`ruby` | 정적 HTML·평문 보조 렌더러 — 폴더마다 README, [언어 공통 렌더 계약](docs/ARCHITECTURE/renderer-contracts.md) | 언어별 시험, 패키지 스모크([TESTING.md](TESTING.md)) |
| `bin/` | 터미널 명령 `font-kku-text` | `npm test`, npm 패키지 스모크 |
| `scripts/` | 생성기·감사 도구·`verify.py`·공개 도구 | 생성물 검사(`verify:fast`), 도구 단위 시험(`npm run verify`) |
| `tests/` | 시험·기준선·탐침 | — |
| `skills/` | AI 에이전트 안내서(`font-kku-use`는 npm 패키지에 실린다) | 문서 계약(`npm run test:docs`) |
| `docs/` | ADR·ARCHITECTURE·PLAN·PRD·용어집 | `npm run test:docs` |

## 개발과 검증

이 절의 명령은 도구와 시험이 있는 소스 저장소 기준입니다. npm 설치 폴더에서는 [사용 예제](#빠른-시작)를 실행하세요.

문서와 Node 계약의 빠른 검증:

```bash
npm test
npm run test:docs
```

전체 release matrix는 Python 가상환경과 Playwright browser, Go, Rust, Ruby 2.7+ 등의 도구가 필요합니다. 정확한 bootstrap과 개별 명령은 [TESTING.md](TESTING.md)를 기준으로 합니다.

```bash
python3 -m venv .venv
. .venv/bin/activate
python -m pip install -r requirements-dev.txt
python -m playwright install chromium
npm run verify            # 일상 검증 — 줄인 측정 표본, 측정 캐시
python -m playwright install firefox webkit   # 공개 전 검증은 세 엔진을 모두 쓴다
npm run verify:release    # 공개 전 — 전체 표본, 캐시 읽지 않음
```

## 외부 자산과 개인정보

배포 CSS는 원격 웹 글꼴을 불러오지 않습니다. 기본 원소 획(`sebul`·`gothic`·`malang`)은 CSS로
긋고, 꾸러미 글꼴과 `--fy-face: device`는 방문자 기기에 설치된 한글 글꼴을 쓰며, 그림 자소
글꼴과 그림 세트는 패키지에 포함된 상대 경로 자소판(SVG)·자모 모듈만 읽습니다. 따라서 font-kku 자체를 쓸 때 글꼴 CDN으로 방문자 요청이 전달되지
않습니다. 역사적 J해바라기 비교 도구, 자소판의 출처와 배포 자산의 경계는
[Third-party notices](THIRD_PARTY_NOTICES.md)에 기록했습니다.

## License

코드(JavaScript, CSS, 도구, 보조 렌더러)와 기본 제공 자소판(`profiles/*.svg`, 직접 그린 그림)은 모두 [MIT](LICENSE)입니다. 개발 도구가 명시적으로 받는 외부 글꼴의 경계는 [Third-party notices](THIRD_PARTY_NOTICES.md)를 보세요.
