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

사이트와 글꼴 작업실은 `src/demo.js`와 `src/navigation.css`로 같은 메뉴를 그린다. 좁은 화면에서도 도구 모음, 갤러리, 글꼴 작업실은 한 번에 연다.

| 메뉴 | 이동하는 곳 |
| --- | --- |
| 폰꾸 로고 | `index.html`에서 제품의 원리와 쓰임을 설명한다. |
| 폰꾸 소개 | 폰꾸란?, 모든 세계, 글꼴 견본, 내 글꼴 만들기(`font-studio.html#draw`), 움직임과 효과 |
| 도구 모음 | `apps.html`에서 도구를 고르거나 주소를 복사한다. |
| 갤러리 | `showcase.html`에서 작품만 검색하고 크게 본다. |
| 개발 문서 | 사용 설명서, 내 페이지에 적용하기, 작품 고쳐 쓰기, 터미널과 봇, AI 설명서 |
| 글꼴 작업실 | `font-studio.html`에서 패키지의 제작 화면을 연다. |

갤러리의 기존 작품 주소 `#case-작품명`은 그대로 쓴다. 이전의 `#remix`, `#new`, `#apps`, `#bot` 링크는 차례로 `remix.html`, `create.html`, `apps.html`, `terminal.html`로 이어진다. 개발 도구와 작업실의 ‘경계 보기’는 개발 문서 메뉴에서 켠다.

## 목적별 독립 도구

`apps.html#make`, `#write`, `#share`로 모아 본다. 각각의 HTML 주소로 바로 열어도 같은 도구가 열린다. 손글씨 카드에서 두 칸으로 시작하는 도구와 자모별로 그리는 작업실(`font-studio.html#draw`) 중 하나를 고를 수 있다. 이전 키보드 견본은 `apps.html#ime-title`에 남겨 두었다.

| 주소 | 역할 |
| --- | --- |
| `handwriting.html` | ㅡ와 ㅇ으로 시작한다. 여덟 칸, 공통 자모, 초·중·종성, 개별 음절을 자유롭게 오간다. 직접 그린 음절이 최우선이다. 받침을 붙여 쓰려면 받침 없는 글자마다 적용 범위를 선택한다. |
| `type.html` | 영문 자판·화면 자판, 두벌식·세벌식, 복사, 메모장과 전광판으로 보내기. `?hangul-font=none`으로 영문 안내와 그림 자소를 확인한다. |
| `memo.html` | 기기 메모와 받은 초안을 나눈다. 한글 5,000자까지 편집한다. 손글씨는 원본을 담거나 그림으로 저장할 수 있다. |
| `sign.html` | 한 줄 200자까지 받는다. 일반 전광판은 종전의 `#t=` 주소가 갱신된다. 전달받은 글과 그림은 결과 공유를 선택할 때만 주소에 담는다. |
| `text.html` | 마크다운·HTML 또는 UTF-8 파일을 구조화된 평문으로 변환한다. 기본 링크에는 결과만 담으며, 원문과 설정은 선택해야 담긴다. 고정폭 글꼴에서는 한글·영문 두 줄 제목을, 검색과 낭독에는 한 줄 모드를 권한다. |
| `mix.html` | 자모 또는 음절별 글꼴과 고정·무작위 조합을 비교한다. 음절별 섞기는 웹용이며 글꼴 파일은 지원하는 자모 조합에서 만든다. |
| `device-font.html` | 기기 글꼴의 자모로 제목을 만든다. 바탕 서체와 배치를 비교하고 첫소리·모음·받침의 너비를 골라 바꾼다. 원문, 작업 파일, 웹 코드, 한 파일로 여는 HTML을 따로 받는다. |
| `title.html` | 첫소리·모음·받침에 조건, 색, 크기, 움직임을 설정한다. 원문과 웹 코드를 따로 복사한다. |
| `ai-font.html` | 요청문을 만들어 직접 AI에게 전달한다. 받은 SVG 중심선이나 JSON을 검토한 뒤 원하는 칸만 적용한다. |
| `font-file.html` | 지원 재료와 한글 범위, 이름을 정하고 TTF와 WOFF를 받는다. 문장판은 입력한 현대 한글과 지원 자모만 담는다. 색과 애니메이션은 웹 코드에서 적용한다. |

글꼴 견본(`fonts.html?font=chalk`)에서 **글꼴 받기**를 누르면 같은 탭에서 고른 글꼴과 입력한 문구 전체를 글꼴 파일 도구로 옮긴다. 주소를 복사하거나 새 탭에서 열면 글꼴만 지정한다(`font-file.html?font=chalk`). 기기 글꼴에 꾸밈을 입힌 꾸러미와 제작용 두 줄 견본은 제외한다. 표시 이름은 패키지의 최신 이름을 쓰고 설치한 글꼴과 호환되도록 파일에는 기존 이름을 쓴다.

### 저장과 전달

- 기기 글꼴 도구는 사용자가 결과 주소를 만들 때만 `#d1=`에 제목과 설정을 넣는다. 같은 탭의 작업실에는 지원하는 패키지에서만 세션에 저장한 값을 한 번 전달한다. 2분이 지나면 전달이 만료된다. 파일을 직접 연 경우에는 브라우저별 접근 제한이 있어 작업 파일을 안내한다. 웹에서 도구를 다시 열어 그 파일을 불러오면 이어갈 수 있다.
- **인터넷 없이 여는 HTML**은 내려받기를 요청할 때만 빌드한 패키지의 코어·배치 CSS·사용 허가문을 읽는다. `device-runtime.local.js`는 빌드할 때 만들고 편집한 제목이나 기기 글꼴 파일은 포함하지 않는다. 만들어진 HTML에는 사용자가 쓴 문장과 고른 배치 한 개가 들어간다. 짧은 웹 코드는 판을 고정한 CDN을 쓴다. 같은 버전으로 시험 중인 후보판과 공개판의 배치가 다를 때는 HTML 한 파일을 권한다.

- `tool-kit.js`는 같은 탭에서 `#from=` 표와 `sessionStorage`를 사용한다. 같은 링크를 새 브라우저에서 열어도 문서는 넘어가지 않는다. 작업실로 보낼 때는 기존 작업실의 일회용 그림 전달 방식을 쓴다. 직접 그린 완성 음절은 작업실로 넘기기 전에 알리며 `.pen.json`으로 보관할 수 있다.
- 결과를 보내는 주소는 버전이 붙은 해시에 선택한 데이터를 담는다. 압축은 브라우저가 gzip을 지원할 때 사용한다. 한도는 UTF-8 원문 300,000바이트, 해시 8,192자로, 초과하면 자르지 않고 파일이나 복사를 안내한다. 주소를 가진 사람은 그 내용을 읽고 다시 보낼 수 있다. 읽기 화면은 복제를 막는 기능이 아니다.
- `pen-kit.js`가 필기 원본을 확인하고 조립 원형과 자리별 자모를 등록한다. `font-kku:render`에서 개별 음절 그림을 적용하고, 선택한 받침은 보존한다. 글꼴 생성 과정도 같은 그림을 쓰고 직접 쓴 음절이 포함되지 않으면 내보내기를 중단한다. 새 글씨는 같은 모양과 획을 재조합하므로 필체를 똑같이 복제하지는 않는다.
- 문서 변환기는 `text/reader.js`에서 분리된 문서의 구조를 읽고 `letters.js`와 `render.js`에서 일반 문자열을 만든다. `share.js`가 주소, `view.js`가 화면을 다룬다. 외부 문서 서버 없이 사용할 수 있다. PDF는 지원하지 않는다.
- 마크다운 해석에 [Marked](https://github.com/markedjs/marked)를 쓴다. 고정한 배포 파일과 라이선스는 `src/text/vendor/`에 있다. 직접 그릴 순서를 제안하는 자료는 [UD Korean GSD r2.15](https://github.com/UniversalDependencies/UD_Korean-GSD/tree/r2.15)에서 현대 한글 음절별 빈도만 집계한 `handwriting-frequencies.js`다. 원작자와 이용 조건은 파일 머리말에 적었고 이 빈도표에는 [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)이 적용된다.

## 홈의 세계와 활용 갤러리

**한글을 프로그래밍하다. 한글에 담긴 지혜로, 아름답게. 자유롭게. 가볍게.** 모든 세계에서 같은 제품을 소개한다. 별자리, 손편지, 활자 공장, 배치 도면, 박자, 자판기, 잡지 표지와 손글씨 공책이 각기 다른 질문을 던진다. 도입은 10~20초 동안 한 번 재생되고 마지막 화면이 남는다. 시연을 보면서도 바로 공통 본문, 도구와 체험을 열 수 있다. 스크롤로 화면을 벗어나거나 대본·메뉴를 읽을 때는 멈춘다. 동작 줄이기와 뒤로·앞으로 돌아온 경우는 결론부터 보여 준다.

`#world=notebook`은 손글씨 공책을 연다. 가로선과 동그라미로 ‘고마운 사람’을 조립하고 세로선부터 ㅁ까지 한 칸씩 더해 두 칸과 나란히 비교한다. `world.json`의 `handwriting`을 켜면 그 세계를 열 때만 손글씨 도구와 같은 `HandwritingPad`를 불러온다. 체험에서 고른 단계로 글꼴 파일을 받거나, 문장만 손글씨 도구로 보내 빈 두 칸부터 직접 그릴 수 있다.

`#world=factory`로 특정 세계의 홈을 연다. 짧은 `#factory`, 예전 `?world=factory`와 `#maker-draw`도 지원한다. `worlds.html`에서 목록을 바로 연다. 방문자가 문장을 쓰기 전에는 세계마다 다른 시연 예문과 작은 견본을 사용한다. 직접 입력한 뒤에는 다른 세계에서도 그 문장을 쓴다. 공유 주소에는 세계 ID와 선택한 주제만 담는다.

`about.html#world=museum&topic=edit`는 박물관의 설명과 함께 수정 실습을 연다. 상세 소개에는 여덟 칸 제작기와 조립, 수정, AI 제작, 자모별 표현, 웹에 쓰는 법, 글꼴 파일을 모았다. 긴 원문과 코드 예제는 펼쳐 본다. 홈에서 쓰던 같은 주제 링크와 본문 앵커도 이곳으로 이어진다. 설명을 읽는 중에 세계가 자동으로 바뀌지 않는다.

입력한 문장은 현재 탭의 홈과 상세 소개, 글꼴 비교, 움직임에서 이어 쓴다. 견본은 앞 40자까지만 그린다. 작업실은 직접 받은 문장이나 기존 작업을 우선하고 새로 시작할 때 견본을 이어받는다. 저장소를 사용할 수 없는 경우에는 페이지 간 전달을 생략한다.

새로고침하거나 로고를 눌러 홈으로 돌아올 때는 직전 세계를 피하면서 아직 안 본 세계를 먼저 고른다. 모두 본 뒤에는 다시 한 바퀴를 시작한다. 첫 화면을 조작하지 않으면 기본 1분 뒤 다음 세계를 열고 주소를 갱신한다. 간격이 표시된 단추로 현재 홈의 자동 전환을 잠시 멈추거나 다시 시작한다. ‘모든 세계’에서 1·3·5분, 방문마다, 그대로를 고를 수 있다. 첫 화면을 고정하면 자동 전환이 멈추고, 다른 방식을 선택하면 고정이 풀린다. 동작 줄이기 설정, 본문 읽기, 입력, 목록 열기, 탭 숨김 중에는 시간이 지나도 넘어가지 않는다. 뒤로·앞으로는 수동 선택 기록을 복원한다. 자동 전환은 현재 주소만 바꾼다.

### 새 소개 방식 추가

1. `src/worlds/`에 기존 세계 폴더를 복사하고 고유한 소문자 ID로 이름을 바꾼다. `world.json`의 `id`, `main.js`의 `WorldStage.define`, `preview.js`의 `WorldPreview.define`, `style.css`의 `.wh-<id>`를 일치시킨다. 작업 중이면 `status`를 `draft`로 둔다. 공개 목록과 빌드 결과에서 폴더 전체가 빠진다.
2. `world.json`에 이름, 설명, 첫 문장, 대표 동작, 표시 순서, 분류와 색을 정한다. 색 순서는 바탕, 본문, 강조 글자, 장식, 보조 바탕이다. `story.json`에 장면을 쓰고 각 장면이 무엇을 설명하는지 `covers`에 넣는다. `topics.json`의 조립·수정·제작·표현·웹 활용·글꼴 파일을 모두 설명하면 순서와 문구는 자유롭다. 여러 주제를 한 장면에서 다룰 때는 대표 주제를 먼저 쓴다.
3. 무대는 `ctx.show`로 실제 글자를 그리고 `render`와 `action`을 제공한다. 새 입력을 받을 때는 `render(true)`를 호출한다. 임시 예문 표시는 이때 해제하고, `ctx.state`에는 문장이나 DOM을 담지 않는다. `ctx.listen`과 `ctx.animate`는 세계를 닫을 때 정리된다. 추가로 만든 자원은 `dispose`에서 정리한다. 작은 견본은 본편을 불러오지 않고도 그릴 수 있게 한다. 작은 창의 예문은 `teaser`로, 별도 그림과 색은 `WorldPreview.define`의 마지막 인자로 제공한다.
4. `main.js`에 `window.WorldFilm?.define`으로 같은 ID와 제목, 초 단위 길이, 시점별 자막, 장면을 그리는 `setup`을 등록한다. 마지막 예문이 기본 문장과 다르면 `example`에 넣는다. `text`와 `cell`은 실제 글자와 도장을 그리고 `motion`은 구간 이동이 가능한 동작을 만든다. 직접 그리는 장면은 `setup`에서 초 단위 시점을 받는 함수를 반환한다. 플레이어가 시계와 정리를 맡는다.
5. `published`와 첫 공개일 `releasedOn`을 설정하고 빌드한다. `worlds/registry.js`와 목록의 정적 링크는 자동 생성된다. 주소가 바뀐 경우 이전 ID를 `aliases`에 남긴다. 아래 시험을 실행하고 데스크톱과 모바일에서 도입, 여섯 주제, 작업실 전달, 돌아오기를 확인한다.

### 표지 자료와 반응 확인

- `npm run build`로 로컬 출력을 준비하고 `python3 scripts/build_tool_covers.py`로 도구 모음과 개별 도구의 링크 미리보기를 만든다. 도구 모음의 기본 예문과 저장된 적 없는 새 브라우저 화면만 사용한다. 그림을 바꾼 뒤 `npm run build`로 다시 조립한다. 각 도구의 제목·설명은 HTML과 Open Graph에 일치하게 적는다. 공유 주소의 문장이나 그림은 미리보기에 쓰지 않는다.
- 패키지를 설치한 뒤 `python3 scripts/build_magazine_sample.py`로 잡지의 ‘가을’ 두 글자가 든 TTF 견본을 다시 만든다. 전체 한글 파일은 사용자가 요청할 때 생성한다.
- 빌드한 뒤 `python3 scripts/build_product_cover.py`를 실행하면 홈의 실제 ‘별밤’ 장면을 링크 표지로 저장한다. 바뀐 원본을 반영하려면 다시 빌드한다. 두 도구 모두 로컬 Chromium과 Playwright를 사용한다.
- `python3 scripts/measure_home.py`는 세 브라우저에서 같은 두 문장으로 기본 글씨와 받침 효과를 비교한다. 첫 문서와 직접 연결한 스크립트·스타일의 압축 전 크기, 입력 처리 시간, 다음 애니메이션 프레임까지의 간격, 예문의 DOM 요소와 동작 수를 보고한다. 화면의 ‘반응 비교하기’는 배치 계산까지 포함한 별도 실측이다. 어느 쪽도 화면에 최종 표시되기까지의 지연시간이나 모든 기기의 성능을 보장하지 않는다.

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
