# font.tty.link

폰꾸 홈·상세 소개·갤러리·글꼴·움직임·문서·작업실·비교 페이지의 원본 저장소다. 한글 런타임과 글꼴 제작·검사 모델, 선택형 작업실 UI는 `@tty.link/font-kku` 패키지가 제공한다. 사이트는 font-kku 개발 저장소의 checkout 없이 빌드하고 시험한다.

| 위치 | 역할 |
|---|---|
| `src/` | 사이트 페이지·탐색·사례·페이지 전용 코드 |
| `scripts/` | 오프라인 빌드·링크 검사·배포 미리보기 |
| `tests/` | 사이트 콘텐츠와 브라우저 통합 시험 |
| `dist/` | 배포할 생성물. git에서 제외 |
| `dist/lib/` | 선택한 패키지의 공개 배포 파일 |

## 빌드

Python 3.10 이상, Node.js 18 이상이 필요하다. 의존 버전은 `package.json`에 정확히 고정한다. 공개 패키지를 사용할 때는 `npm install --ignore-scripts`로 설치한 뒤 `npm run build`를 실행한다. 빌드 자체는 네트워크와 npm 명령을 사용하지 않는다.

아직 공개하지 않은 후보는 로컬 tarball 또는 추출한 패키지를 그대로 넣는다. 새 기능이 포함되지 않은 과거 공개본이면 필요한 배포 파일이 없다는 오류로 멈춘다.

```sh
python3 scripts/build.py --package-tarball /path/to/font-kku-candidate.tgz
python3 scripts/build.py --package-dir /path/to/extracted/package --check
python3 -m http.server 8494 --bind 127.0.0.1 --directory dist
```

`--check`는 결과를 메모리에 만들어 모든 페이지의 실제 상대 링크, 사이트 절대 링크와 복사 코드의 jsDelivr 이름·버전·파일을 확인한다. 샘플 코드 속 HTML은 실제 페이지가 불러오는 링크로 취급하지 않는다. 기본 출력은 `dist/`이며 `--out`으로 별도 생성물 폴더를 고를 수 있다. 저장소 루트·상위 폴더·`.git`이 든 폴더·원본 경로는 덮어쓰지 않는다. 재빌드 때 기존 생성물의 추가·수정·삭제를 SHA-256 목록으로 감지하며, `--force`도 확인된 생성물 폴더에만 적용된다.

기존 공개 페이지 주소와 `/lib/` 주소를 유지한다. AI 설명서는 패키지의 `skills/font-kku-use/`를 `/lib/skill/`로 제공한다. 글꼴 작업실 페이지는 사이트 메뉴를 만들고 `FontKkuStudio.mount()`로 패키지의 독립 작업실을 연다. `font`, `src`, `text`와 기존 진입 hash를 전달한다. 기존 프로젝트·초안의 처리는 패키지가 맡는다.

## 공통 메뉴

공개 페이지와 글꼴 작업실은 `src/demo.js`의 메뉴와 `src/navigation.css`를 함께 쓴다. 좁은 화면에서는 갤러리와 글꼴 작업실로 바로 갈 수 있고, 메뉴를 한 번 열면 나머지 링크가 모두 보인다.

| 메뉴 | 이동하는 곳 |
| --- | --- |
| 폰꾸 소개 | 폰꾸란?, 모든 세계 |
| 갤러리 | 작품을 검색하고 크게 보는 `showcase.html` |
| 글꼴과 효과 | 글꼴, 움직임 |
| 만들기 | 내 글꼴 만들기(`font-studio.html#draw`), 작품 고쳐 쓰기, 새 페이지 만들기, 한글 도구, 전광판, 메모장 |
| 문서 | 사용 설명서, 터미널과 봇, AI 설명서 |
| 글꼴 작업실 | 패키지 작업실을 여는 `font-studio.html` |

갤러리의 기존 작품 주소 `#case-작품명`은 그대로 쓴다. 이전의 `#remix`, `#new`, `#apps`, `#bot` 링크는 차례로 `remix.html`, `create.html`, `apps.html`, `terminal.html`로 이어진다. 개발 도구와 작업실의 ‘경계 보기’는 문서 메뉴에서 켠다.

## 홈의 세계와 활용 갤러리

같은 폰꾸를 여러 방식으로 소개한다. 첫 방문의 세계는 무작위로 고른다. 공유 주소 `#world=factory`는 해당 세계의 홈을 연다. 처음 18~19초 동안 각 세계의 이야기가 자막과 함께 재생된다. 시연이 끝나거나 ‘직접 해보기’를 누르면 대표 체험과 다섯 특징, 작업실과 갤러리로 가는 길이 나온다. ‘더 해보기’에서 보조 조작과 코드 복사를 찾을 수 있다. 짧은 `#factory`, 예전 `?world=factory`와 `#maker-draw`도 지원한다. `worlds.html`에서 목록을 바로 열 수 있다. 세계 사이에는 탭 안에서 입력한 문장을 이어 주고, 공유 링크에는 세계 ID와 선택한 주제만 담는다. 상단 로고는 홈으로, ‘폰꾸란?’은 `about.html`로 이동한다.

시연은 멈추거나 원하는 시점부터 볼 수 있다. 메뉴나 모든 세계를 열거나 탭을 숨기면 멈춘다. 동작 줄이기를 켠 경우와 뒤로·앞으로 돌아온 경우에는 바로 체험이 열린다. 체험 아래에서 다시 보거나 대본을 읽는다. 시연의 예문은 저장하지 않는다. 직접 쓴 문장이 있으면 그 문장으로 체험을 시작한다.

`about.html#world=museum&topic=edit`는 박물관의 설명과 함께 수정 실습을 연다. 상세 소개에는 여덟 칸 제작기, 조립과 수정, AI 제작, 자모별 표현, 웹에서 쓰는 법을 모았다. 긴 원문과 코드 예제는 펼쳐 본다. 홈에서 쓰던 같은 주제 링크와 본문 앵커도 이곳으로 이어진다. 설명을 읽는 중에 세계가 자동으로 바뀌지 않는다.

입력한 문장은 현재 탭의 홈과 상세 소개, 글꼴 비교, 움직임에서 이어 쓴다. 견본은 앞 40자까지만 그린다. 작업실은 직접 받은 문장이나 기존 작업을 우선하고 새로 시작할 때 견본을 이어받는다. 저장소를 사용할 수 없는 경우에는 페이지 간 전달을 생략한다.

새로고침하거나 로고를 눌러 홈으로 돌아올 때는 직전 세계를 피하면서 아직 안 본 세계를 먼저 고른다. 모두 본 뒤에는 다시 한 바퀴를 시작한다. 첫 화면을 조작하지 않으면 기본 1분 뒤 다음 세계를 열고 주소를 갱신한다. 간격이 표시된 단추로 현재 홈의 자동 전환을 잠시 멈추거나 다시 시작한다. ‘모든 세계’에서 1·3·5분, 방문마다, 그대로를 고를 수 있다. 첫 화면을 고정하면 자동 전환이 멈추고, 다른 방식을 선택하면 고정이 풀린다. 동작 줄이기 설정, 본문 읽기, 입력, 목록 열기, 탭 숨김 중에는 시간이 지나도 넘어가지 않는다. 뒤로·앞으로는 수동 선택 기록을 복원한다. 자동 전환은 현재 주소만 바꾼다.

### 새 소개 방식 추가

1. `src/worlds/`에 기존 세계 폴더를 복사하고 고유한 소문자 ID로 이름을 바꾼다. `world.json`의 `id`, `main.js`의 `WorldStage.define`, `preview.js`의 `WorldPreview.define`, `style.css`의 `.wh-<id>`를 일치시킨다. 작업 중이면 `status`를 `draft`로 둔다. 공개 목록과 빌드 결과에서 폴더 전체가 빠진다.
2. `world.json`에 이름, 설명, 첫 문장, 대표 동작, 표시 순서, 분류와 색을 정한다. 색 순서는 바탕, 본문, 강조 글자, 장식, 보조 바탕이다. `story.json`에 장면을 쓰고 각 장면이 무엇을 설명하는지 `covers`에 넣는다. `topics.json`의 조립·수정·제작·표현·웹 활용을 모두 설명하면 순서와 문구는 자유롭다. 여러 주제를 한 장면에서 다룰 때는 대표 주제를 먼저 쓴다.
3. 무대는 `ctx.show`로 실제 글자를 그리고 `render`와 `action`을 제공한다. 새 입력을 받을 때는 `render(true)`를 호출한다. 임시 예문 표시는 이때 해제하고, `ctx.state`에는 문장이나 DOM을 담지 않는다. `ctx.listen`과 `ctx.animate`는 세계를 닫을 때 정리된다. 추가로 만든 자원은 `dispose`에서 정리한다. 작은 견본은 본편을 불러오지 않고도 그릴 수 있게 한다.
4. `main.js`에 `window.WorldFilm?.define`으로 같은 ID와 제목, 초 단위 길이, 시점별 자막, 장면을 그리는 `setup`을 등록한다. 마지막 예문이 기본 문장과 다르면 `example`에 넣는다. `text`와 `cell`은 실제 글자와 도장을 그리고 `motion`은 구간 이동이 가능한 동작을 만든다. 직접 그리는 장면은 `setup`에서 초 단위 시점을 받는 함수를 반환한다. 플레이어가 시계와 정리를 맡는다.
5. `published`와 첫 공개일 `releasedOn`을 설정하고 빌드한다. `worlds/registry.js`와 목록의 정적 링크는 자동 생성된다. 주소가 바뀐 경우 이전 ID를 `aliases`에 남긴다. 아래 시험을 실행하고 데스크톱과 모바일에서 도입, 다섯 특징, 작업실 전달, 돌아오기를 확인한다.

### 새 활용 작품 추가

`src/examples/`에 단독으로 열리는 HTML을 넣고 `index.json`의 `examples`에 제목, 분류, 소개, 글꼴, 기능, 제작 요청문을 등록한다. `src/sitemap.xml`에 작품 주소를 추가한다. `showcase.html`에서 검색, 크게 보기, 크기 전환과 작품 정보의 복사를 확인하고, `remix.html`에서 글꼴을 바꿔 본다. 작품을 늘려도 홈의 무작위 목록은 그대로다.

웹에서는 작품 목록과 선택한 HTML을 각 주소에서 읽는다. 파일을 직접 열 때는 빌드가 생성한 `examples/index.local.js`를 쓰고, 고쳐 보거나 HTML을 가져갈 때만 `examples/sources.local.js`를 추가로 읽는다. 브라우저가 로컬 파일 사이의 접근을 제한하면 그림 글꼴 등 일부 자산이 보이지 않을 수 있다. 그때는 위의 로컬 서버에서 확인한다.

## 검증

```sh
python3 -m venv .venv
.venv/bin/python -m pip install -r requirements-dev.txt
.venv/bin/python -m playwright install chromium
npm test
npm run check
FONT_KKU_JOBS=1 .venv/bin/python -m pytest tests/test_site_*.py -q -n 1
```

먼저 패키지로 `dist/`를 빌드한다. Node 콘텐츠 시험도 기본적으로 `dist/lib/`의 런타임을 쓰며 `FONT_KKU_PACKAGE_DIR`로 설치·추출 패키지 위치를 지정할 수 있다. 빌드 보호 시험은 Python 표준 라이브러리만으로 `python3 -m unittest discover -s tests -p 'test_build.py'`를 실행할 수 있다. 문구 시험(`test_copy.py`)은 용어집이 바꾼 옛 이름이 '예전 이름' 줄 밖에 다시 나오지 않는지, 머리 도장과 페이지 제목이 글꼴을 비워 기본 세벌식으로 그리는지 본다. 특정 화면은 pytest `-k`로 좁혀 실행한다. `FONT_KKU_SITE_DIST`로 빌드 위치를 바꿀 수 있다.

전후 화면 검수는 `scripts/site_preview_check.py`가 맡는다. 공개 사이트에 접속하는 선택형 점검이므로 오프라인 시험과 별도로 실행한다. Chromium·WebKit·Firefox와 Pillow가 필요하다. 덜 그려진 바탕 요소를 셀 때 원문(`data-source`)이 빈 것(원고지 빈칸 등)은 그릴 글자가 없으므로 세지 않는다. 훑어 내리는 동안 열리지 않은 지연 iframe(사례·소개의 미리보기)은 하나씩 화면에 데려와 열고, 끝내 열리지 않으면 실패로 본다. 이 두 판정식은 `tests/preview_check.test.js`가 지킨다.

기본 범위는 폰꾸의 모든 페이지, `tty.link` 홈, `lol.tty.link` 홈과 공개 카탈로그의 전체 페이지다. 외부 사이트는 런타임 요청(`/lib/`와 jsDelivr 판 고정 주소 `@tty.link/font-kku@<판>/…`)만 후보 패키지로 바꿔 비교한다 — 홈·LOL은 2026-10-31부터 판 고정 주소를 쓴다. `--only tty`는 tty.link 홈과 이전된 LOL 페이지를 모두 고른다. 공개 카탈로그도 실제 브라우저로 읽는다.

```sh
FONT_KKU_JOBS=2 .venv/bin/python scripts/site_preview_check.py \
  --package-tarball /path/to/font-kku-candidate.tgz --only font --match font-studio
```

공개 전에 이 미리보기를 한 번 보고 승인받는다. npm 공개와 사이트 배포 사이에는 같은 미리보기를 다시 돌리지 않는다.

## 패키지 갱신과 배포

패키지 판을 바꿀 때는 `python3 scripts/update_package.py 0.1.5-rc.1`을 실행한다. 이 도구는 `package.json`의 정확한 의존 버전과 `src/`에 있는 CDN 주소·tarball 이름·`data-fk-version`을 함께 고친다. 과거 변경을 설명하는 일반 본문과 저장소 기록은 바꾸지 않는다. `python3 scripts/update_package.py --check`는 불일치를 찾으며, 기존 주소가 이미 섞여 있으면 갱신 전에 멈춘다. 바꾼 버전의 패키지를 설치하거나 로컬 tarball로 전달한 뒤 사이트를 다시 빌드하고 시험한다. npm 레지스트리에 접속하거나 라이브러리 checkout을 읽지 않는다.

후보 tarball 빌드는 로컬 미리보기다. 후보를 시험했다고 npm 공개본과 같아지는 것은 아니다. 외부로 복사하는 예제는 `package.json`의 정확한 의존 버전에 고정된 jsDelivr 주소를 사용하므로, 실제 배포는 그 버전이 npm에 공개된 다음 진행한다.

배포할 때는 npm 레지스트리에서 별도로 받은 동일 버전 tarball을 보관하고 다음처럼 바이트를 대조한다. `--require-published`는 별도 공개본이 없으면 멈추며, 런타임·CSS·글꼴·선택 모듈(작업실 HTML 포함)의 파일 추가·삭제·수정이 하나라도 다르면 실패한다. 문서만 바뀐 패키지 디렉터리를 넣는 것은 허용해 npm 공개 없이 설명서를 갱신하는 기존 흐름을 유지한다.

```sh
python3 scripts/build.py --package-tarball /path/to/font-kku-candidate.tgz \
  --published-tarball /path/to/registry/font-kku-published.tgz --require-published
```

사이트 소스와 배포 결과는 별도 git 브랜치·checkout으로 관리한다. 소스 `main`은 이 트리를 유지하고, GitHub Pages는 생성물 전용 `gh-pages` 브랜치의 루트를 제공한다. 최초 Pages 브랜치 변경은 사용자 승인 뒤 한 번 수행한다. 생성물 `gh-pages`를 먼저 push하고 Pages 제공 브랜치를 전환해 새 생성물을 확인한 다음 소스 `main`을 push한다. `src/`를 포함한 소스 checkout을 빌드 출력 대상으로 사용하지 않는다. 원격 CI는 사용하지 않는다.

승인받은 배포 때만 `dist/` 내용을 생성물 전용 checkout에 동기화하고, 변경 내용을 검토해 커밋·push한다. 예를 들어 별도로 만든 배포 checkout에 `rsync -a --delete --exclude .git --exclude .cloudflare --exclude .claude dist/ /path/to/deploy-checkout/`를 쓴다. **배포 checkout이 생성물 전용인지 먼저 확인한다.** 이 단계는 소스와 다른 위치에서 수행하며 빌드 스크립트는 git 작업이나 배포를 자동 실행하지 않는다.
