# studio — 글꼴 작업실

브라우저에서 글꼴을 고르고, 그리고, 고치고, 검수하는 선택형 화면이다. 제작·검사 계산은 [`authoring/`](../authoring/README.md)에 있고, 이 폴더는 그 위의 화면이다. 런타임만 쓰는 페이지는 이 폴더가 필요 없다([ADR-029](../docs/ADR/ADR-029-library-authoring-and-site.md)).

## 여는 법
- 바로 열기: `studio/index.html`. 빌드 없이 classic script로 돈다. 처음 열 페이지는 주소의 `?page=`로 고른다 — 디자인(`design`, 맨 주소), 고치기(`edit`), 자소판(`sheet`), 검수(`review`). 페이지 나누기 결정은 [ADR-036](../docs/ADR/ADR-036-studio-page-split.md)이다.
- 내 페이지에 넣기: `mount.js`(전역 `FontKkuStudio`) 또는 ESM `import { mount } from "@tty.link/font-kku/studio"`. 작업실은 iframe 안에서 돌아 호스트 페이지의 CSS·전역과 섞이지 않는다.

```html
<div id="editor"></div>
<script src="./node_modules/@tty.link/font-kku/studio/mount.js"></script>
<script>
  const editor = FontKkuStudio.mount(document.querySelector("#editor"), { font: "gothic", page: "edit" });
  editor.ready.then(() => editor.setText("내 글꼴 만들기"));
</script>
```

설정(`font`·`text`·`project`·`page`·`draftKey`·`studioUrl`·저장 창구 등)과 돌려받는 핸들은 `mount.d.ts`에 있다.

## 기기 한글 글꼴로 만들기

`studio/index.html#device`에서 시작하거나 디자인에서 **기존 글꼴로 만들기**를 고른다. 기본 글꼴이나 우선 요청할 서체를 고른 뒤 자모 배치를 바꾼다. 브라우저가 대신 쓴 글꼴은 기기마다 다를 수 있다. **원래 글자와 비교**로 공통 맞춤을 보고 **‘각’의 받침 고치기**로 한 자모만 옮겨 본다. 미리보기의 자모를 누르면 원래 자모·역할·표시 문자와 배치, 서체 보정, 직접 편집한 값을 따로 확인할 수 있다.

- 제목 만들기에서 같은 탭으로 건네는 문장과 선택은 `sessionStorage`의 `font-kku:device-handoff`로 한 번 받는다. 2분이 지나거나 형식이 맞지 않으면 ‘봄밤’으로 시작한다. 주소에 제목이나 서체 정보를 붙이지 않는다. 작업실에서 고친 내용은 기존 초안 저장 규칙을 따른다.
- 검수판은 기본으로 선택하지 않는다. 정밀 모드에서 **기기 글꼴 비교 → 보정판 파일 열기**로 JSON에 적힌 검수 근거와 범위를 확인해 등록한다. 형식 검사는 검수자의 신원을 보증하지 않는다. 등록은 현재 작업실에서만 유효하다. 개발자가 미리 등록한 판은 여기서 지울 수 없다.
- 맞는 서체와 배치에서 **서체에 맞춰 다듬기**를 연다. 미리보기와 **공통 맞춤과 비교**는 저장하지 않는다. 적용하면 디자인의 `participants.device`에 판의 ID와 버전만 남는다. 등록을 해제하거나 다른 기기에서 판을 찾지 못해도 선택과 직접 편집한 CSS는 보관한다. 선택까지 지우려면 **서체 보정 끄기**를 누른다.
- 검수에서는 저장할 판으로 크기마다 다시 맞춘다. 보정판을 고른 작업만 판정 기록의 `reference.device`에 적용된 역할·규칙과 크기별 결과를 남긴다. 직접 편집하거나 판을 바꿨다면 **다시 검수** 표시를 확인한다.
- **웹에서 쓰기 · 원본 받기**에서 내 문장을 웹 코드나 인터넷 없이 열 수 있는 HTML로 받는다. 웹용 사본에는 현재 폰꾸와 사용 가능한 선택판을 담는다. 기기 서체의 글꼴 파일은 포함하지 않는다. 받은 사람의 기기에서도 검수 조건이 맞는 글자만 다듬는다.
- **편집 원본 받기**로 보관한 파일과 선택한 보정판 파일을 함께 챙긴다. 공개판 0.1.5에서는 새 자모 배치를 읽지 못해 디자인이 바뀔 수 있다. **이전 작업실용 사본 받기**로 이름이 다른 사본을 만들어 구판에서 그 사본만 고친다. 이 사본만 `extra.deviceStudioOriginal`에 원래 디자인을 둔다. 여기서 사본을 다시 열면 **원래 디자인으로 복구**로 CSS와 문장은 고친 채로 바탕 서체·배치·디자인 규칙을 되살릴 수 있다. 복구 자료 없이 구판에서 이미 덮어쓴 파일은 원본이나 초안이 필요하다.

## 파일
- `index.html` — 작업실 문서. 페이지 넷이 한 문서 안에 있고 `?page=`만 바꾼다.
- `mount.js`·`mount.mjs`·`mount.d.ts`·`mount.d.mts` — 삽입 API와 타입.
- `font-studio*.js`·`font-studio*.css` — 화면 갈래(디자인·그리기·조립식·묶음·검수 등), `bridge.js`·`base.css` — 공통.
- 작업실 자동화 창구(`FontStudio.api`)는 사람 화면과 같은 편집 경로를 에이전트·개발·검수 사이트에 연다 — 계약은 [글꼴 작업실](../docs/ARCHITECTURE/font-studio.md) '자동화 계약 v1'.

## 시험
- Node: `npm test`에 든 `tests/studio_mount.test.js`·`tests/studio_api.test.js` 등.
- 기기 서체는 `tests/test_studio_device.py`에서 제목 전달·모바일·보정판·검수 기록·이전판 사본·웹 출력을 함께 살핀다. 시험 보정판은 시험 창 안에서 만든 뒤 버린다.
- 브라우저: `tests/test_studio_*.py`(Playwright). 저장소의 `.venv`로 대상만 좁혀 돈다 — 예: `.venv/bin/python -m pytest tests/test_studio_mount.py -n 1`. 검증 층은 [TESTING.md](../TESTING.md).

화면 구성·데이터 흐름·저장 계약은 [글꼴 작업실](../docs/ARCHITECTURE/font-studio.md), 용어는 [용어집](../docs/GLOSSARY.md).
