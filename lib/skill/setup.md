# 붙이기 — 스크립트 한 줄과 속성

[목차](https://font.tty.link/lib/skill/SKILL.md) · [입력으로 제목 바꾸기](#입력으로-제목-바꾸기) · [npm 프로젝트](#npm--번들러) · [React·Vue·Svelte](#reactvuesvelte에서-쓰기) · [작업실 삽입](#내-앱에-작업실-붙이기)

## 스크립트 한 줄

`<head>`나 `<body>` 끝에 넣는다. `data-fonts`에 첫 화면에 보이는 글꼴 이름을 공백으로 나열하면 런타임이 기본 CSS와 그 글꼴 CSS를 처음부터 불러온다. 나열하지 않은 글꼴은 그 글꼴을 쓰는 요소가 화면 가까이 올 때 런타임이 CSS 한 장씩 받는다(필요할 때 받기).

<!-- example: title-minimal -->
```html
<meta charset="utf-8">
<script src="https://cdn.jsdelivr.net/npm/@tty.link/font-kku@0.1.9/font-kku.min.js" data-fonts="sebul"></script>
<h1 class="font-kku" data-size="56">봄날</h1>
```

## 입력으로 제목 바꾸기

아래를 `index.html`로 저장해 인터넷이 연결된 브라우저에서 연다. ‘마음과 값’을 입력하면 화면과 탭 제목이 같이 바뀐다. 입력을 지우면 ‘봄날’로 돌아온다.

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

`data-fonts="sebul"`은 CSS를 미리 받는다. 제목의 글꼴은 따로 고른다. 위처럼 생략하거나 `data-font="auto"`를 쓰면 기본 세벌식이고, `data-font="sebul"`을 쓰면 네모꼴이다. 전용 태그에서는 `font="auto"`와 `font="sebul"`이다.

## npm / 번들러

Node.js 18 이상과 npm을 쓴다. 빈 폴더에서 사용할 판을 고정해 설치한다. 예제에서는 esbuild로 브라우저용 JS와 CSS를 만든다.

<!-- example: title-install -->
```sh
npm init -y
npm install --save-exact @tty.link/font-kku@0.1.9
npm install --save-dev --save-exact esbuild@0.25.12
mkdir public
```

**`public/index.html`**에 제목과 입력창을 놓는다. JS에서 가져온 CSS는 별도 파일로 나오므로 `<link>`를 꼭 넣는다.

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

**`main.js`**는 `package.json` 옆에 둔다. 모듈이 문서 준비 후 실행되면 폰꾸가 제목을 찾아 그린다.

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

아래 명령을 실행하고 [제목 페이지](http://127.0.0.1:8000/)를 연다. 코드를 바꾸면 Ctrl+C로 서버를 끄고 두 명령을 다시 실행한다.

<!-- example: title-run -->
```sh
npx esbuild main.js --bundle --format=esm --loader:.svg=file --outdir=public
npx esbuild --servedir=public --serve=127.0.0.1:8000
```

두 번째 명령은 표준 입력이 닫히면 바로 끝난다. 백그라운드나 에이전트 셸에서는 표준 입력을 열어 둔다: `tail -f /dev/null | npx esbuild --servedir=public --serve=127.0.0.1:8000`.

**나중에 문구를 추가하려면** 위 `main.js` 끝에 아래를 붙인다. `<font-kku>`는 연결될 때 자동으로 그려진다. 나중에 만든 `.font-kku`에는 `upgrade`를 호출한다. 그림 자소 글꼴은 CSS가 참조하는 그림까지 필요하다. 위 `--loader:.svg=file`이 자소판을 복사하고 CSS의 상대 주소를 맞춘다. 배포할 때는 `public/` 안의 그림도 함께 옮긴다.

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

**문제가 생기면** 먼저 개발자 도구에서 JS와 두 CSS의 경로를 확인한다. npm 예제에서는 두 CSS가 `main.css`로 합쳐진다. 원문은 `title.dataset.source`, 실제 글꼴과 재료는 `FontKku.fontInfo(title)`로 본다. `loaded`가 `false`이면 기본 CSS와 요청한 글꼴 CSS가 모두 같은 문서에 적용됐는지 확인한다. 그린 뒤 `textContent`에는 자모까지 섞인다. 일반 스크립트 예제는 런타임이나 CSS를 받지 못하면 일반 제목으로 원문을 표시한다. 자동으로 받는 글꼴의 오류는 해당 요소의 `font-kku:loaderror` 이벤트에서 `event.detail.url`로 확인할 수 있다.

## React·Vue·Svelte에서 쓰기

폰꾸는 바탕 요소 안의 글을 자모 노드로 바꾼다. 크기·색·글꼴은 속성만 바꾸면 되지만, **바뀌는 글은 아래에서 쓰는 프레임워크의 방법대로 넘긴다.** 프레임워크가 그 안의 글 조각을 따로 고치면 화면이 옛 글에 머물거나 오류가 난다. React와 Vue는 글을 문자열 하나로 만들어 넣으면 된다. Svelte·Preact·Solid·Lit는 문자열 하나로 만들어도 옛 글에 머물므로 [아래 표](#그-밖의-프레임워크)대로 쓴다.

**React** — 컴포넌트 하나로 감싸 어디서나 그것을 쓴다. 폰꾸와 CSS는 위 npm 예제처럼 앱의 첫 파일에서 가져온다. 자식에는 글과 숫자만 넣는다.

```jsx
import { Children } from "react";

export function Kku({ children, ...rest }) {
  return (
    <font-kku suppressHydrationWarning {...rest}>
      {Children.toArray(children).join("")}
    </font-kku>
  );
}
```

이제 `<Kku size="48">조회 {n}회</Kku>`도, 낱말을 넣고 빼는 `<Kku size="48">{isNew && "새 "}소식</Kku>`도 바뀐 글로 다시 그려진다. 제목은 `<h1><Kku size="48">가을 신메뉴</Kku></h1>`처럼 제목 태그 안에 둔다. 0.1.7에서 감싸지 않고 쓰면 앞의 것은 오류 없이 첫 값에 머물고, 뒤의 것은 오류로 화면이 빈다. `` {`조회 ${n}회`} ``처럼 문자열 하나면 감싸지 않아도 된다.

React가 만드는 `className="font-kku"` 제목은 저절로 그려지지 않는다. 위처럼 `<h1><Kku>…</Kku></h1>`를 쓴다. 글이 바뀌지 않는 제목이면 그 제목에 `ref={el => { if (el) FontKku.upgrade(el); }}`를 달아도 된다.

React 18에서는 `Kku`에 `className` 대신 `class`를 준다. React 18은 전용 태그의 `className`을 `classname`이라는 속성으로 적어 페이지 CSS가 걸리지 않는다. React 19에서는 둘 다 된다.

**TypeScript**에서는 두 가지를 더한다. 위 `Kku`는 속성의 형을 적은 이 파일(`Kku.tsx`)로 쓴다.

```tsx
import { Children, type HTMLAttributes } from "react";

export function Kku({ children, ...rest }: HTMLAttributes<HTMLElement> & { [attribute: string]: unknown }) {
  return (
    <font-kku suppressHydrationWarning {...rest}>
      {Children.toArray(children).join("")}
    </font-kku>
  );
}
```

그리고 TypeScript가 모르는 `<font-kku>` 태그를 이 선언으로 알린다. `src/font-kku-jsx.d.ts`에 둔다. `class="font-kku"`만 쓰는 앱에는 필요 없다.

```ts
import type { HTMLAttributes, Ref } from "react";

declare module "react" {
  namespace JSX {
    interface IntrinsicElements {
      "font-kku": HTMLAttributes<HTMLElement> & { ref?: Ref<HTMLElement>; [attribute: string]: unknown };
    }
  }
}
```

**Next.js처럼 서버가 HTML을 먼저 보내는 앱** — 폰꾸가 React보다 먼저 그리면 React가 hydration 오류(#418)를 내고 그 요소를 새로 만든다. 이때 `class="font-kku"` 제목은 꾸밈 없이 남는다. 다음 가운데 하나를 쓴다.

- 위 `Kku`를 쓴다. `suppressHydrationWarning`과 문자열 하나가 함께 있어야 한다. 글과 값을 섞은 자식은 이 속성을 줘도 실패한다.
- 폰꾸를 React 뒤에 부른다: 기본 설정의 `next/script`, 또는 `useEffect(() => { import("@tty.link/font-kku"); }, [])`. 한 줄 설치를 `<head>`에 두거나 `beforeInteractive`로 부르면 먼저 그려진다.

**Vue** — `vite.config.js`에서 `font-kku`가 Vue 컴포넌트가 아니라고 알린다. 빠뜨리면 글이 바뀌지 않고, 같은 파일에서 `import FontKku`를 하면 그 컴포넌트가 비거나 앱이 뜨지 않는다.

```js
import { defineConfig } from "vite";
import vue from "@vitejs/plugin-vue";

export default defineConfig({
  plugins: [vue({ template: { compilerOptions: { isCustomElement: tag => tag === "font-kku" } } })]
});
```

글은 `<font-kku size="48">{{ isNew ? "새 소식" : "소식" }}</font-kku>`처럼 쓴다. 태그 안에 `v-if`를 두지 않는다.

### 그 밖의 프레임워크

바뀌는 글은 아래처럼 넘긴다. 태그 사이에 `{text}`만 두면 옛 글에 머문다.

| 프레임워크 | 바뀌는 글 |
|---|---|
| Svelte 5 | `{#key text}<font-kku size="48">{text}</font-kku>{/key}` |
| Preact | ``<font-kku size="48" textContent={`조회 ${n}회`} />`` |
| Solid 1 | `<font-kku ref={host} size="48" />`과 ``createEffect(() => FontKku.refresh(host, { text: `조회 ${n()}회` }))``. 바뀌는 속성은 `attr:size={…}`처럼 쓴다 |
| Solid 2 | `<font-kku ref={host} size="48" />`과 ``createEffect(() => `조회 ${n()}회`, text => { FontKku.refresh(host, { text }); })``. 바뀌는 속성은 `size={…}`처럼 그대로 쓴다. Solid 1의 식을 쓰면 앱이 뜨지 않는다 |
| Lit | `` html`<font-kku size="48" .textContent=${text}></font-kku>` `` |

**0.1.8부터는 글을 속성으로 준다.** 어느 프레임워크에서나 태그를 비워 두고 `text` 속성에 글을 넣으면, 글과 값을 섞거나 낱말을 넣고 빼도 바뀐 글로 다시 그려진다. 위 래퍼나 표의 방법은 필요 없다. 속성 이름을 쓰는 법은 프레임워크를 따른다.

| 프레임워크 | `text` 속성 |
|---|---|
| React 18·19, Preact | ``<font-kku size="48" text={`조회 ${n}회`} />`` |
| Vue | `<font-kku size="48" :text="'조회 ' + n + '회'" />` |
| Svelte 5 | ``<font-kku size="48" text={`조회 ${n}회`}></font-kku>`` |
| Solid 1 | ``<font-kku size="48" attr:text={`조회 ${n()}회`} />`` |
| Lit | `` html`<font-kku size="48" text="조회 ${n}회"></font-kku>` `` |

빈 값도 포함해 `text` 속성에 준 글은 자식 글보다 앞서고, 화면 낭독기와 복사도 그 글을 쓴다. 0.1.7과 그 앞 판, 스크립트를 끈 브라우저에서는 속성의 글이 보이지 않는다. 서버가 HTML을 먼저 보내면 같은 글을 자식으로도 넣는다: ``<font-kku suppressHydrationWarning text={title}>{title}</font-kku>``. 자식 없이 속성만 두면 React가 이어받을 때 오류(#418)를 낸다. `class="font-kku"`에는 이 속성이 없다. `data-text`도 원문으로 쓰지 않는다.

어느 프레임워크에서나 태그를 비워 두고 글이 바뀔 때마다 `FontKku.refresh(요소, { text })`를 불러도 된다. React·Preact·Vue에서는 글이 바뀔 때 `key`를 바꿔 요소를 새로 만들어도 된다.

`style`은 객체와 문자열 어느 쪽으로 묶어도 된다(0.1.7까지는 문자열로 통째로 바꾸면 크기가 24px로 돌아간다). 크기·간격·씨앗은 `style`의 `--fy-*` 변수로 적지 않고 `size`·`spacing`·`seed` 속성으로 정한다. 변수로 적은 값은 글이나 옵션이 바뀌면 속성 값으로 돌아간다.

## 내 앱에 작업실 붙이기

작업실은 별도 문서를 여는 선택 기능이다. **JS만 묶으면 작업실의 `index.html`과 CSS가 빠진다.** 아래는 빈 폴더에서 시작해 `/editor/`에 붙이는 예이다. 서버에는 `public/`만 올린다.

<!-- example: studio-install -->
```sh
npm init -y
npm install --save-exact @tty.link/font-kku@0.1.9
npm install --save-dev --save-exact esbuild@0.25.12
mkdir -p public/editor
```

**`copy-studio.mjs`**를 `package.json` 옆에 둔다. 작업실이 나중에 여는 자소판, 검수와 내보내기 도구도 같은 상대 경로를 쓴다.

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

**`public/editor/index.html`**에 작업실을 넣을 자리와 두 버튼을 둔다.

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

**`editor.js`**를 `package.json` 옆에 둔다. `studioUrl`은 사용자가 열 HTML 기준이다. 서로 다른 작업에는 서로 다른 `draftKey`를 주어 브라우저 초안을 분리한다. 이 예제는 새 작업용이다. 원본을 다시 열 때는 `setText` 대신 `await studio.loadProject(pkg)`로 읽어 온 묶음을 넘긴다.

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

아래 명령을 실행하고 [삽입한 작업실](http://127.0.0.1:8000/editor/)을 연다. ‘마음과 값’이 보이면 **편집 원본 저장**을 누른다. 파일을 확인한 뒤 **작업실 닫기**를 누르면 프레임과 연결이 해제된다.

<!-- example: studio-run -->
```sh
node copy-studio.mjs
npx esbuild editor.js --bundle --format=esm --outdir=public/editor
npx esbuild --servedir=public --serve=127.0.0.1:8000
```

`--format=esm`은 삽입 모듈이 쓰는 `import.meta.url`과 최상위 `await`를 유지한다. 문서가 열리지 않으면 먼저 `/editor/kku/studio/index.html`과 `/editor/kku/spec/fonts.json`을 확인한다. `exportPackage()`는 편집용 묶음을 돌려준다. TTF는 작업실에서 별도로 받는다.

복사한 `kku/` 폴더는 약 20MB다(0.1.7은 약 7MB). 대부분은 그림 자소 글꼴의 자소판이다. 작업실을 여는 사람이 처음 받는 파일은 압축하지 않아도 4MB보다 작고, 자소판은 그 글꼴을 고를 때 받는다.

작업실에서 그림을 넣고 파일을 받는 법은 [draw-jamo.md](https://font.tty.link/lib/skill/draw-jamo.md)를 본다.

## 스크립트 옵션

| 스크립트 속성 | 하는 일 |
|---|---|
| `data-fonts` | 처음부터 받을 글꼴(공백·쉼표로 나눔). 첫 화면 제목 글꼴은 여기에 적는다 — 받는 동안 잠깐(최대 3초) 가려진다. 글꼴을 밝히지 않은 글(세벌식)은 `sebul`로 적는다. 비우면 기본 CSS만 붙인다 |
| `data-addons` | 확장: `looks`(꾸밈 `kku-look-*`·변주 `kku-vary-*`), `motion`(자모 움직임), `fx`(타자·흩어지기·자석·섞기). 예: `data-addons="looks motion fx"` |
| `data-jamo-sets` | 벡터 자소 세트를 처음부터 받는다(예: `sprite-system`) — [draw-jamo.md](https://font.tty.link/lib/skill/draw-jamo.md). 이것만 적어도 기본 CSS를 붙이고 필요할 때 받기를 켠다(`<link>`로 CSS를 붙인 페이지도) |
| `data-autoload="false"` | 필요할 때 받기를 끈다. 이때는 쓰는 글꼴을 모두 `data-fonts`에 적는다 |

- `data-fonts`에 없는 글꼴도 쓸 수 있다 — 화면에 나올 때 받는다.
- 인쇄하거나 PDF로 만들 긴 페이지는 쓰는 글꼴을 모두 `data-fonts`에 적는다. 적지 않은 글꼴은 화면 가까이 와야 받으므로, 끝까지 내려 보지 않고 바로 인쇄하면 아래쪽 제목이 다른 모양으로 찍힌다.
- 몇 줄을 넘는 긴 글을 인쇄하거나 다단(`columns`)에 넣을 때는 바탕 요소에 `style="display: block"`을 준다(첫 줄을 들여 쓴 문단 안이면 `text-indent: inherit`도 함께 준다). 주지 않으면 글 전체가 한 덩어리라 다음 쪽이나 한 단에 몰린다.
- 첫 화면을 더 빨리 보이려면 CSS를 `<link>`로 먼저 건다. 한 줄 설치는 런타임을 받은 뒤에야 CSS를 청한다. 아래처럼 쓰면 셋을 함께 청한다. `data-fonts`에도 같은 이름을 적으면 두 번 받지 않고, 다른 글꼴은 전처럼 필요할 때 받는다. 판 번호는 세 줄에 똑같이 적는다. `defer`라서 바로 뒤의 인라인 코드는 `FontKku`를 아직 부를 수 없다 — `load` 사건 뒤에 부른다.

  ```html
  <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/@tty.link/font-kku@0.1.9/font-kku.min.css">
  <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/@tty.link/font-kku@0.1.9/profiles/sebul.min.css">
  <script src="https://cdn.jsdelivr.net/npm/@tty.link/font-kku@0.1.9/font-kku.min.js" data-fonts="sebul" defer></script>
  ```

- 글·위젯마다 한 줄 설치를 붙여 한 페이지에 태그가 여럿이어도 런타임은 하나다. 뒤 태그의 `data-fonts`·`data-addons`·`data-jamo-sets`도 먼저 실린 런타임이 받는다(이미 받은 것은 다시 받지 않는다).
- [웹 컴포넌트](#웹-컴포넌트-안에서-쓰기)와 달리 iframe은 문서마다 한 줄 설치를 따로 넣는다.
- 꾸러미 글꼴(`neon` 등) 여러 개 대신 `font="sebul" class="kku-look-neon"`처럼 꾸밈 클래스를 쓰면 CSS를 덜 받는다([compose.md](https://font.tty.link/lib/skill/compose.md)).
- 런타임은 스크립트 주소를 기준으로 CSS와 글꼴 파일을 받는다. 스크립트 주소를 고치거나 런타임 내용을 페이지에 복사해 넣지 않는다.
- 주소의 `font-kku.min.js`는 jsDelivr가 즉석으로 만든 압축본이다 — 런타임이 CSS·글꼴·확장도 `.min` 압축본으로 받는다. 소스를 읽거나 오류를 따라갈 때만 `.min`을 뺀 `font-kku.js`를 쓴다.

## 웹 컴포넌트 안에서 쓰기

도착 안내판의 제목을 한 줄 설치로 그릴 때는 런타임이 그림자 트리(Shadow DOM)에도 코어와 글꼴 CSS를 붙인다. 런타임을 못 받으면 원문 제목이 남는다.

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

여기서 `preload`는 안내판에서 바로 쓸 자소판 한 장만 미리 받는다. `heading`에는 글만 둔다. 원래 글을 복사하면 접근성 검사에서 제목이 두 번 잡힐 수 있으므로 본래 노드를 옮긴다.

이미 그림자 트리가 있는 컴포넌트에서는 `attachShadow`를 다시 부르지 않고 그 안에 `sign`을 넣는다. 문서에 쓴 CSS 선택자는 그 안의 글자에 닿지 않는다.

- **직접 연결할 때**는 문서와 그림자 트리에 `font-kku.css`를 넣고, 그림자 트리에 `profiles/pixel.css`를 넣는다. 글꼴 CSS와 자소판 SVG는 함께 둔다.
- **공개판 0.1.7**에서 그림자 트리에만 코어가 있으면 자소판을 엉뚱한 경로에서 찾거나 획이 어긋날 수 있다. 0.1.9는 문서에 빠진 CSS 속성 등록을 지원하는 브라우저에서 보완한다. 글꼴 CSS와 시각 규칙은 여전히 그 트리에 필요하다.

## 두 가지 쓰는 법

```html
<!-- 의미 있는 제목은 태그를 그대로 두고 class="font-kku"를 붙인다 — 클래스 방식 (검색·스크린리더에 좋다) -->
<h1 class="font-kku" data-font="neon" data-size="64">가을 신메뉴</h1>

<!-- 장식용 문구는 전용 태그 -->
<font-kku font="sticker" size="40">오늘만 1+1</font-kku>
```

- 클래스 방식은 `class="font-kku"`가 **반드시** 있어야 런타임이 알아본다. 속성은 `data-` 이름(`data-font`, `data-size` …)으로 준다.
- 런타임이 바탕 요소 안의 글자를 자소 노드로 바꾸므로, 꾸밀 요소 안에는 **글자만** 넣는다(다른 태그·아이콘을 섞지 않는다). 줄바꿈 `<br>`은 넣어도 된다(0.1.7까지는 사라져 앞뒤 낱말이 붙는다).
- 좁은 화면에서 감추는 `<br class="pc">`(`.pc { display: none }`)은 그 화면에서 줄을 나누지 않는다. 글을 읽을 때 한 번 정하므로 창의 너비가 나중에 바뀌어도 줄은 그대로다. 페이지의 CSS는 런타임 `<script>`보다 먼저 적는다 — 런타임이 먼저 읽으면 감추기 전의 `<br>`을 줄로 센다.
- 첫 줄을 들여 쓴 문단(`text-indent`) 안의 바탕 요소에 `display: block`이나 `float`를 줄 때는 `text-indent: inherit`를 함께 준다. 주지 않으면 그 글의 첫 줄이 들어가지 않는다.
- 링크·단추 메뉴와 로고 제목처럼 글이 아닌 것이 든 요소에는 클래스를 붙이지 않는다 — 안의 링크·아이콘·그림이 사라진다(콘솔에 한 번 알린다). 요소는 그대로 두고 글만 `<font-kku>`로 감싼다(`<a href="/menu"><font-kku>차림표</font-kku></a>`).
- 입력칸(`<textarea>`·`<input>`·`<select>`·`<option>`)과 SVG `<text>`는 꾸미지 못한다. 클래스를 붙이면 그대로 두고 콘솔에 한 번 알린다(0.1.7까지는 적어 둔 글과 항목이 지워진다). 입력한 글을 폰꾸로 보이려면 [입력으로 제목 바꾸기](#입력으로-제목-바꾸기)처럼 옆의 바탕 요소에 그린다.
- `<li>`와 `<summary>`에는 클래스를 붙이지 않고 그 안에 `<font-kku>`를 넣는다. 바탕 요소는 기본이 `inline-block` 상자라 글머리 기호와 여닫는 세모가 사라진다. 표 칸(`<td>`·`<th>`·`<caption>`)에는 붙여도 된다(0.1.7까지는 열이 어긋난다).
- 바탕 요소의 `display`는 내 CSS가 이긴다(`h1 { display: block }`, `.gone { display: none }`). `<summary>`만 예외라 태그 이름으로 적은 `summary { display: flex }`는 진다 — 클래스를 하나 더해 `summary.more { display: flex }`처럼 적는다. 감출 때는 `hidden` 속성도 듣는다(둘 다 0.1.7까지는 듣지 않는 때가 있다). 층(`@layer`)에 든 규칙은 폰꾸 CSS에 진다 — Tailwind 4의 `hidden`·`flex`는 감싼 요소에 걸거나 `hidden!`처럼 중요 표시를 붙인다.
- 스크롤 상자 안에 링크(`<a class="font-kku">`)를 넣었더니 페이지 아래나 옆에 빈 스크롤이 생기면 스크롤 상자에 `position: relative`를 준다. 바탕 요소에 `will-change`를 직접 적었거나 `display: inline`으로 바꾼 때(Safari)도 같다. 0.1.7까지는 모든 바탕 요소가 그렇다.
- 단보다 넓은 낱말은 단 끝에서 나뉘고 바탕 요소의 폭도 단에 맞춘다. 한 줄로 흐르는 띠처럼 단보다 넓게 둘 글은 바탕 요소에 `max-width: none`을 준다. Tailwind 4에서는 `max-w-none!`처럼 중요 표시를 붙인다. 나머지 `max-w-*`는 감싼 요소에 준다.
- 글 가운데의 줄바꿈과 앞뒤 공백은 그대로 그린다. 여는 태그 바로 뒤와 닫는 태그 바로 앞의 줄바꿈 하나는 그 옆의 들여쓰기와 함께 글로 세지 않으므로, 코드 정리 도구가 태그를 여러 줄로 나눠도 제목은 그대로다(0.1.7까지는 위아래에 빈 줄이 생긴다 — 태그에 붙여 쓴다). 맨 앞이나 뒤에 빈 줄을 일부러 넣으려면 줄바꿈을 하나 더 쓴다. 코드에서 넣는 글의 앞뒤 줄바꿈까지 지키려면 `FontKku.render(요소, { text })`로 준다. 가운데서 줄을 나눌 때는 `<br>`이 낫다 — 정리 도구가 줄바꿈을 빈칸으로 바꾸기도 한다.
- 글자 위에 읽는 법을 달 때는 `<ruby>`의 글자 크기를 바탕 요소와 같게 준다 — `<ruby style="font-size: 40px"><font-kku size="40">漢字</font-kku><rt>한자</rt></ruby>`. 크기가 다르면 Safari와 Firefox에서 덧말이 글자에 겹친다(0.1.7까지는 같아도 겹친다).
- 세로쓰기(`writing-mode: vertical-rl`·`vertical-lr`) 안에 두면 음절이 바로 선 채 위에서 아래로 쌓이고, 줄은 옆으로 넘어간다. 영문·숫자는 보통 글처럼 누워 흐른다(0.1.4까지는 세로쓰기에서 자모가 흩어진다).
- 내 CSS가 `::before`·`::after`로 번호·별표·아이콘을 붙이는 제목은 클래스를 붙이지 않고 그 안에 `<font-kku>`를 넣는다(`<h2 class="num"><font-kku>시작하기</font-kku></h2>`). 클래스를 붙이면 번호와 별표가 다른 줄에 선다.
- 바탕 요소를 겹치지 않는다. 겹치면 글은 한 번만 나오지만 안쪽에 정한 글꼴과 크기는 사라진다.

## 읽기·복사 (접근성)

**편집 가능한 곳에서는 원문과 미리보기를 분리한다.** 0.1.7에서 `Intl.Segmenter`가 없으면 일부만 선택해도 `contenteditable` 안에서 잘라내기가 원문을 더 지울 수 있다. 예를 들어 `가\u1102\u1161다`에서 가운데 ‘나’만 잘라도 ‘가다’가 남지 않는다. 분해한 한글과 결합 부호가 선택 밖에 있어도 생긴다. 이때는 `sourceRange`로 원문 삭제 범위를 정하지 않는다. [입력 칸](#입력으로-제목-바꾸기)을 편집하고 별도 바탕 요소에 결과를 그린다.

0.1.7은 한 섀도 DOM의 두 제목에 걸친 서식 복사에 선택 밖 글이 들어갈 수 있어 원문에서 복사한다. 0.1.8은 같은 원문 경계로 두 형식을 만든다. 삭제할 원문 위치가 모호하면 잘라내기에서 복사만 되고 글이 남을 수 있다.

**편집 영역마다 한 창이 모든 제목을 그리게 한다.** 두 창이 같은 문서에서 서로 다른 제목을 그리면 0.1.7과 0.1.8은 한쪽만 복사하거나 지울 수 있다. 두 창이 모두 0.1.9면 같은 트리의 두 제목과 중간 글을 함께 복사하지만 원문은 지우지 않는다. 다른 판의 화면을 이어받을 때는 새 요소에 앱이 저장한 원문을 넣는다.

두 판 모두 그린 제목 일부를 직접 잘라내면 실행 취소로 되살릴 수 없는 부분이 있다. `input`이나 `textarea`의 `input` 이벤트에서 `value`를 읽어 제목만 바꾼다. 조합 중인 입력 칸에 표시용으로 정리한 문장을 덮어쓰지 않는다.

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
| `wrap-unit` | `data-wrap-unit` | `word` | 줄바꿈 단위: `word` 낱말(단보다 넓은 낱말만 안에서 나뉜다. 0.1.7까지는 넘친다) · `glyph` 글자 · `line` 줄 |
| `animate` | `data-animate` | 없음 | 움직임 이름 — [compose.md](https://font.tty.link/lib/skill/compose.md) |
| `seed` | `data-seed` | 없음 | 씨앗: `auto`(그릴 때마다 새로) 또는 고정 글(`"가을축제"`) — [styling.md](https://font.tty.link/lib/skill/styling.md) |
| `jamo-seeds` | `data-jamo-seeds` | 꺼짐 | 붙이면 자모마다 씨앗을 나눠 준다(값 없이 `jamo-seeds`) |
| `jamo-set` | `data-jamo-set` | 없음 | 자모를 그림 세트로 그린다 — 글꼴을 비운 글·`sebul`·`gothic`에는 `pilgi-box`·`dunggeun-box`·`butgeul-box`나 직접 그린 세트, 그림 자소 글꼴에는 벡터 자소(`sprite-system` 등) — [draw-jamo.md](https://font.tty.link/lib/skill/draw-jamo.md) |
| `stroke-depth` | `data-stroke-depth` | 없음 | `stroke`면 벡터 자소를 획 단위로 쪼갠다 — draw-jamo.md |

상호작용은 속성 `data-kku-fx`(두 방식 모두 같은 이름)로 건다 — compose.md.

`wrap-unit="glyph"`도 낱말을 먼저 다음 줄로 넘긴다. 표나 유연 상자(flex)에서 낱말 폭 때문에 칸이 줄지 않을 때 쓴다. 0.1.8에서 `word`는 바탕 요소의 기본 폭 상한을 최소 `4em`으로 둬, 그보다 좁은 곳에서는 넘칠 수 있다. 두 방식 모두 긴 낱말 안에서는 `2026`이 나뉘거나 줄이 닫는 괄호로 시작할 수 있다. `white-space: nowrap`을 물려받으면 이 줄바꿈이 막힌다.

## 동적으로 바꾸거나 다시 받을 때

- `<font-kku>`는 `host.setAttribute("size", "48")`, 클래스 방식은 `host.dataset.size = "48"`로 크기를 바꾼다. 자동으로 반영되므로 바로 뒤에 `refresh()`를 추가하지 않는다. 원문·글꼴·깊이·해석된 씨앗값이 같으면 기존 자모 요소를 재사용한다.
- `text` 속성이 있으면 `host.setAttribute("text", "새 글")`로 고친다. `refresh`의 `text` 옵션은 그 호출에서만 속성을 이기고, 다음에 원문을 읽으면 속성 값으로 돌아간다. 속성을 지우면 마지막으로 그린 글이 남는다. 속성이 없으면 `FontKku.refresh(host, { text: "새 글" })`로 바로 그리거나, 바탕 요소의 `textContent`에 새 글을 넣어 자동으로 갱신한다. 그린 뒤의 `textContent`에는 자모가 섞여 있으므로, 지금 글을 읽을 때는 런타임이 적어 둔 `data-source` 속성을 읽는다.
- 사용자가 고른 부분의 원문은 `FontKku.sourceRange(요소, 범위)?.text`로 읽는다(복사 단축키는 런타임이 알아서 원문을 넣는다 — styling.md "고르기와 복사").
- 기본 설정에서 `FontKku.render()`·`refresh()`를 직접 호출하면 관리 DOM 전체를 새로 만든다. 0.1.8의 실험 설정 `FontKkuConfig.reuseGlyphs`를 `true`로 켜면 원문을 바꿀 때 고정 배치의 원소 획에서 같은 자리에 남은 글자와 그 노드의 스타일·이벤트 리스너를 재사용할 수 있다. 그림 자소 글꼴에는 적용되지 않는다. 어느 쪽이든 브라우저의 스타일 계산·배치·그리기 비용은 남는다.
- 글 편집기처럼 편집할 수 있는 영역(`contenteditable`) 안에 넣을 때는 바탕 요소에 `contenteditable="false"`를 준다. 주지 않으면 Chrome과 Safari에서 Backspace가 바탕 요소에 닿을 때 같은 문단의 뒤 글까지 지워진다.
- 계속 유지할 값은 속성으로 적는다. `render`/`refresh`에 넘긴 옵션은 그 호출 한 번에만 적용된다.
- 자동 글꼴·자모 모듈 로딩에 실패하면 `FontKku.retryFont(host)`로 재시도한다. 실패는 `font-kku:loaderror` 이벤트의 `detail: { kind, name, url, error }`로 확인한다. `retryFont`는 성공을 기다리는 Promise가 아니다. 직접 CSS URL의 완료를 기다리려면 `await FontKku.loadFont(url)`을 쓴다.
- `<style>` 내용·CSS 행 선택처럼 load 이벤트가 없는 변경 뒤에는 `FontKku.refreshAll(host)`로 스타일을 다시 해석한다.
- 0.1.9에서 글꼴 소스에 `var(--w)`·`inherit`·`bolder` 등을 쓰고 자모나 조각의 CSS를 바꿨다면 `FontKku.refreshAll(host)`를 부른다. 글꼴을 새로 등록한 뒤에도 이 호출로 치수를 다시 맞춘다. 공개판 0.1.7에서는 웹 글꼴에 새 이름을 준다. 다른 판을 쓰는 창에는 원문을 보내서 새 바탕을 만든다. [판과 조건에 따른 절차](../README.md#기기-글꼴을-바꾸거나-제목을-다른-창으로-옮길-때)를 참고한다.
- `font-kku:render`는 기존 DOM을 유지한 갱신에서도 발생한다. 이벤트에서 하는 후처리는 같은 노드에 반복해도 안전하게 작성한다.
- 바탕 요소가 지금 어떻게 그려졌는지는 `FontKku.fontInfo(host)`로 본다 — 주요 값은 `{ font, face, layout, design, designStatus, loaded }`. `face`는 재료(`"element"` 원소 획 · `"device"` 기기 글꼴 · `"svg"` 그림 세트, 그림 자소 글꼴은 `null`), `layout`은 세벌식이면 `{ profile: "sebul-cases-v1", … }`, 직결식이면 `{ profile: "sebul-fixed-v1", … }`이고 네모꼴이면 `null`이다.

## 번들러·ESM에서 확장 추가하기

스크립트 태그가 없는 npm 경로에서는 `data-fonts`·`data-addons` 대신 필요한 CSS와 확장만 가져온다. 글꼴을 처음부터 묶을 때는 위 npm 예제대로 한다.

```js
import "@tty.link/font-kku/font-kku-looks.css";   // 꾸밈·변주 클래스를 쓸 때
import "@tty.link/font-kku/font-kku-motion.css";  // 자모 움직임을 쓸 때
import FontKkuFx from "@tty.link/font-kku/fx";     // 상호작용을 쓸 때
```

`<font-kku>` 전용 태그는 언제 넣어도 저절로 그려진다. 프레임워크가 `class="font-kku"` 요소를 나중에 넣으면 `FontKku.upgrade(요소)`로 그린다.

한 번에 수십 개 이상 넣을 때는 `class="font-kku"` 요소로 만들어 붙이고 `FontKku.upgradeAll(감싼 요소)`를 한 번 부른다. 전용 태그는 붙는 순간 하나씩 그려져, 200개를 넣으면 1.5~3배 걸린다. `upgradeAll`은 감싼 요소 안쪽만 그린다. 처음 HTML에 있는 태그는 묶어 그리므로 바꿀 필요가 없다.

import하지 않은 글꼴을 필요할 때 받게 하려면 런타임에 글꼴 파일의 자리를 알려 준다.

```js
globalThis.FontKkuConfig = { fontBase: "https://cdn.jsdelivr.net/npm/@tty.link/font-kku@0.1.9/" };
```

## 인터넷이 막힌 곳

런타임 주소 대신 파일(`font-kku.js`, `font-kku.css`, `profiles/`, 쓰는 확장 파일)을 같은 폴더 구조로 복사해 `src="./font-kku.js"`로 쓴다. 파일은 npm 패키지에 그대로 들어 있다 — `npm pack @tty.link/font-kku@0.1.9`로 받은 묶음의 `package/` 폴더나 `node_modules/@tty.link/font-kku/`에서 복사한다.

0.1.8에서 추가한 [새 글꼴 21종](fonts.md)은 0.1.7에 없다. 이 글꼴을 쓰려면 0.1.8에서 위 파일과 `profiles/`를 함께 복사한다. 글꼴 CSS는 같은 폴더의 자소판 SVG를 읽는다.

`crayon`·`pilgi`·`dunggeun`·`butgeul`과 0.1.8의 새 글꼴은 CSS 마스크로 자소판을 칠한다. `--fy-sprite-paint: mask`를 건 `jasu`도 같다. 그림과 페이지의 출처(프로토콜·도메인·포트)가 다르면 그림을 주는 서버가 `Access-Control-Allow-Origin` 헤더로 페이지의 출처를 허용해야 한다. Chrome·Safari에서는 파일로 연 페이지(`file://`)에서 마스크가 보이지 않으므로 정적 서버로 연다.

## 보안 정책(CSP)이 있는 페이지

폰꾸를 받는 주소를 `script-src`·`style-src`·`img-src`에 허용한다. `unsafe-inline`은 필요 없다. jsDelivr에서 받는 페이지라면 폰꾸에 필요한 몫은 아래와 같다. 내 파일의 주소(`'self'` 등)는 따로 더한다.

```text
Content-Security-Policy: script-src https://cdn.jsdelivr.net; style-src https://cdn.jsdelivr.net; img-src https://cdn.jsdelivr.net
```

- 그림 자소 글꼴을 Chrome과 Firefox에서 더 빨리 그리려면 `img-src`에 `blob:`을 더한다(더하지 않아도 글자는 그린다). 페이지에 `connect-src`나 `default-src`가 있으면 `connect-src`에도 폰꾸를 받는 주소를 더한다. `connect-src`를 새로 만들 때는 `default-src`에 있던 주소도 옮겨 적는다. 빠뜨리면 내 페이지가 보내는 요청이 막힌다.
- 직접 그린 자모나 그림 세트를 글꼴 파일로 내보내려면 `img-src`에 `data:`를 더한다.
- 콘솔에 인라인 스타일이나 `blob:` 그림을 막았다는 알림이 남을 수 있다. 글자가 보이면 고칠 것이 없다.
- Trusted Types를 거는 페이지(`require-trusted-types-for 'script'`)는 정책 이름 `font-kku`를 허락한다: `trusted-types font-kku`. 허락하지 않으면 확장과 자모 세트를 받지 못하고 콘솔에 경고가 남는다. 글자는 그린다. 이런 페이지에서 `FontKkuConfig.fontBase`를 쓰면 절대 주소로 적고, 정책에 `base-uri`도 함께 건다.
- nonce로만 허락하는 페이지(`script-src 'nonce-…'; style-src 'nonce-…'`)는 한 줄 설치 태그에 그 nonce를 단다. 런타임이 만드는 `<link>`·`<style>`·`<script>`가 물려받는다. 스크립트 태그가 없는 번들러·ESM에서는 `FontKkuConfig`에 `nonce: "…"`를 적는다. 그림 자소 글꼴의 그림에는 nonce를 달 수 없으니 `img-src`에 폰꾸를 받는 주소를 허용한다. 0.1.7까지는 nonce를 물려받지 않으므로 `style-src`에도 그 주소를 허용한다. `data-addons="fx"`나 자소 세트(`data-jamo-sets`, `jamo-set`)를 쓰면 `script-src`에도 허용한다.
