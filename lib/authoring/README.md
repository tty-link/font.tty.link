# authoring — 글꼴 제작 모델

글꼴 작업실과 사이트, 검사 도구가 함께 쓰는 제작·검사 모듈이다. 문서(DOM)를 만들지 않고 데이터를 읽고 고치며, 렌더러가 필요한 동작에만 런타임을 넘겨받는다. 화면은 [`studio/`](../studio/README.md)가 이 모듈 위에 올린다. 나눈 까닭은 [ADR-029](../docs/ADR/ADR-029-library-authoring-and-site.md)다.

```js
const Authoring = require("@tty.link/font-kku/authoring");
// import * as Authoring from "@tty.link/font-kku/authoring";
const css = require("node:fs").readFileSync(
  require.resolve("@tty.link/font-kku/profiles/pixel.css"), "utf8"
);
const findings = Authoring.Lint.lint(css);
console.log(Authoring.Lint.format(findings, "pixel.css"));
```

`index.js`(CommonJS)와 `index.mjs`(ESM)가 같은 19개 모델을 내보낸다. **Node에서 두 사본을 비교할 때는 각 사본에서 가져온 객체를 쓴다.** 0.1.8은 `import`에서도 해당 파일의 `module.exports`를 읽는다. `require`는 먼저 있던 전역을 덮지 않는다. 그래서 0.1.7을 먼저 `require`한 뒤 이 판을 불러도, 0.1.7을 처음 `import`할 때 그 판의 모델이 남는다. 판 번호가 같아도 사본별로 글꼴 표가 다를 수 있다.

브라우저는 고전 스크립트의 전역 이름을 쓴다. 브라우저에서 두 판을 비교하려면 문서나 프레임을 나눈다. 렌더러와 효과 모듈은 Node에서도 한 프로세스에서 먼저 읽은 사본을 쓸 수 있으므로 판별로 프로세스를 나눈다. 제작 모델을 한 프로세스에서 비교할 때도 각 동작에 넘길 런타임은 따로 확인한다.

제작 모듈의 TypeScript 선언은 0.1.8부터 제공한다. 위에서 불러온 모듈마다 같은 이름의 `.d.ts`에 있고 `index.d.ts`·`index.d.mts`가 모은다. `Authoring.Lint.Finding`처럼 모듈 이름 아래에서 형식을 꺼내 쓴다. 형식이 정해지지 않은 안쪽 값은 `any`로 적었다. 선언은 손으로 쓰므로 함수를 더하거나 인자를 바꾸면 함께 고친다. 이름이나 인자 수가 갈리면 `tests/asset_sync.test.js`가 실패하고, 실제 호출의 형식은 꾸러미 시험이 `tests/fixtures/package-authoring.mts`로 본다. 문서를 쓰지 않는 프로젝트(`lib`에 DOM이 없음)에서도 읽힌다. 디자인 형식을 빌리는 `font-kku.d.ts`가 문서 형식의 이름을 적으므로, 그 이름을 `dom-names.d.ts`가 빈 형식으로 채운다.

| 이름 | 파일 | 맡은 일 |
|---|---|---|
| `Model` | `font-studio-model.js` | 글꼴 CSS의 자리·변수 모델 |
| `Lint` | `font-kku-lint.js` | 글꼴 CSS 검사(글꼴 계약 v2, [ADR-008](../docs/ADR/ADR-008-font-contract-v2.md)) |
| `Sheet` | `font-studio-sheet.js` | 자소판(그림 자소) 칸 |
| `Design`·`DesignRules` | `font-studio-design-model.js`·`font-studio-design-rules.js` | 디자인 JSON과 그 규칙 |
| `Glyphs`·`RecipeCatalog` | `font-studio-glyphs.js`·`font-studio-recipe-catalog.js` | 자모 목록과 조립식 후보 |
| `Draw` | `font-studio-draw-model.js` | 원형 8 → 24 → 40 그리기 |
| `Bundle` | `font-studio-bundle-model.js` | 디자인 묶음(디자인 JSON + 그림, `.fkk-bundle.json`) |
| `Package` | `font-studio-package.js` | 글꼴 묶음(`font-kku-font-package` v1 — 작업실이 저장하는 단위, `<id>.font-kku.json`) |
| `Palette` | `font-studio-palette-model.js` | 글꼴 팔레트 |
| `RuleResolution` | `font-kku-rule-resolution.js` | 걸린 규칙·편집 범위 풀이 |
| `Review`·`Provenance`·`Reproducibility` | `font-studio-review-model.js`·`font-studio-provenance-model.js`·`font-studio-reproducibility-model.js` | 검수 기록·출처·다시 만들기 |
| `Transactions`·`Refusals` | `font-studio-transactions.js`·`font-studio-refusals.js` | 하나의 편집 기록·거절 사유 |
| `Derive` | `font-derive.js` | 파생 글꼴 |
| `Themes` | `themes-data.js` | 테마 표 |

## CSS에서 자소판 경로 읽기

0.1.9의 `Model.readUrlValue`는 공백을 제외하고 `url(…)` 하나만 담은 값에서 따옴표와 이스케이프를 푼 주소를 읽는다. 빈 주소는 `""`, 해석할 수 없는 값이나 여러 주소가 있으면 `null`을 돌려준다. 상대 주소를 절대 주소로 바꾸거나 그림을 읽지는 않는다. 미리보기의 기준 경로는 [작업실의 CSS 모델](../docs/ARCHITECTURE/font-studio.md)을 따른다.

```js
const { Model, Sheet } = require("@tty.link/font-kku/authoring");
const path = "./가을 (2)/그림.svg";
const value = Sheet.urlValue(path);
console.log(Model.readUrlValue(value)); // ./가을 (2)/그림.svg
console.log(Model.readUrlValue(value + ", none")); // null
```

## 별도로 읽는 파일

아래 파일은 묶음 안에 있지만 위 `Authoring` 객체의 필드는 아니다. 브라우저 전역에 의존하는 파일은 해당 화면의 스크립트 순서를 따른다.

| 쓰는 곳 | 파일과 역할 |
| --- | --- |
| [작업실](../studio/index.html) | `font-studio-util.js`는 공통 도우미, `font-lineup.js`는 대표 글꼴과 이름 표, `font-kku-sprite-borrow.js`는 자소판 칸의 범위를 확인하고 좌표를 바꾸는 모델이다. |
| 게시 전 미리 검사 | `font-kku-publish-check.js`(`FontKkuPublishCheck`)는 글꼴 계약 린트 위에 다른 페이지에 실을 때의 규칙을 더한다. 검사 결과가 저장을 막지는 않는다. |
| [자모 조합실](../studio/font-mix.html) | `font-mix.js`는 조합·고정·다시 뽑기 모델이다. `font-mix-renderer.js`가 먼저 읽은 `FontKku`와 `FontKkuMix`를 써서 미리보기를 그린다. |
| [작은 글씨 검수실](../studio/reading.html) | `reading-size.js`는 크기별 보정, `reading-core.js`는 화면에 보정을 적용하고 풀기, `reading-handoff.js`는 조합실과 검수실 사이의 문장 전달을 맡는다. |

화면 없이 조합 모델과 크기별 계산만 쓸 때는 파일 확장자까지 적는다. 그림을 그리는 부분과 문장 전달은 브라우저에서 실행한다.

```js
const mix = require("@tty.link/font-kku/authoring/font-mix.js");
const reading = require("@tty.link/font-kku/authoring/reading-size.js");
console.log(mix.presets.length, reading.defaults);
```

## 고치고 검증하기

- 손으로 고치지 않는 구간: `font-studio-model.js`의 자리 계약과 `font-kku-lint.js`의 변수 등록부는 `spec/css-variables.json`에서 만든다 — `node scripts/check_css_contract.js --write`([ADR-007](../docs/ADR/ADR-007-css-variable-registry-and-editor-codegen.md)).
- 시험: 저장소에서 `npm test`(Node 시험 — `tests/font_lint.test.js`, `tests/font_studio_*.test.js`, `tests/font_package.test.js` 등)와 `npm run verify:fast`. 검증 층은 [TESTING.md](../TESTING.md).
- 화면과 저장 계약은 [글꼴 작업실](../docs/ARCHITECTURE/font-studio.md), 용어는 [용어집](../docs/GLOSSARY.md).
