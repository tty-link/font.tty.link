# Testing

명령과 저장소 전용 자료는 개발 환경 기준이다. npm 설치 폴더에서는 [사용법과 예제](README.md#설치판과-저장소)를 따른다. 공개 사본에는 내부 검수 도구와 작업 기록이 없다.

이 문서는 `font-kku` 검증 절차의 정본이다. 테스트 개수, HTML 케이스/노드 수, CSS
변수/자리 수처럼 구현과 함께 변하는 값은 문서에 현재값으로 복제하지 않는다. 다음
기계용 원본과 실행 결과가 권위다.

- 릴리스 단계와 순서: `scripts/verify.py`
- 생성물 목록(생성기·쓰는 명령·검사 명령·차례·층·검사 단계): `scripts/generated-outputs.json` + `scripts/regen.py`
- npm 진입점과 Node 테스트 모음: `package.json`
- 과거 원격 CI 설정: `.github/workflows/ci.yml` (현재 사용하지 않음 — 개발 저장소 검증과 릴리스 관문은 로컬에서 실행)
- 음절 내부 겹침 관문 정책: `tests/overlap-policy.json`
- 획 굵기 고르기 관문 정책: `tests/stroke-policy.json`
- HTML 계약: `spec/html-cases.json`
- 원소 획 층 정답(기본 배치의 원소 재료, ADR-027): `spec/element-layer.json`
- CSS 변수/자리 계약: `spec/css-variables.json` + `scripts/check_css_contract.js --check`
- 글꼴 메타: `spec/fonts.json`

날짜가 붙은 과거 수치는 `CHANGELOG.md`, `docs/REVIEW/`, `archive/`의 당시 기록일 뿐
현재 통과 증거가 아니다. 현재 증거가 필요하면 아래 명령을 다시 실행한다.

## 라이브러리와 사이트 시험의 경계

**매번 확인할 범위**는 바꾼 곳에 따라 정한다. 라이브러리를 고칠 때는 `npm run verify:fast`와 해당 동작의 스모크(`-k`, `-n 1`)를 실행한다. 여러 기능을 합친 뒤에는 `npm run verify`를 한 번 실행한다. npm에 새 판을 올릴 때는 최종 공개 커밋에서 `npm run verify:release`를 실행한다. [공개 절차](docs/ADR/ADR-022-npm-name-and-versioning.md)의 시트와 판정 근거를 같은 판의 사이트 배포에서도 쓴다.

**이미 공개한 패키지를 그대로 쓰고 사이트만 고칠 때**는 사이트 저장소의 고정 의존성으로 빌드하고 `npm run check`와 `npm test`, 바뀐 화면의 브라우저 시험을 실행한다. 여러 영역을 바꾸면 사이트 브라우저 시험 전체를 실행한다. 배포할 때는 등록된 패키지와 대조하고 운영 주소에서 확인한다. 같은 런타임을 쓰는 도구마다 라이브러리 공개 검사를 되풀이할 필요는 없다.

**복사한 예시를 대조할 때**는 같은 판의 JS와 CSS로 빈 페이지를 열고, 글자 크기와 문장을 맞춘다. 홈의 ‘마음’에서는 `fontInfo(host).layout`과 첫소리·받침의 위치를 함께 보고, ‘봄날’에서는 움직이는 받침 수와 `animation-iteration-count`를 비교한다. `data-fy-font`가 둘 다 `sebul`이어도 글꼴을 생략한 경우와 직접 고른 경우의 배치가 다르다. 이 대조는 수동 점검이다.

두 저장소를 함께 바꾼 경우 사이트의 고정 의존성으로 먼저 검증하고, 라이브러리의 `npm pack` 결과도 사이트의 `scripts/build.py --package-tarball`로 별도 폴더에 조립한다. 이 미리보기에서 소개 화면의 문장과 여덟 칸을 작업실로 가져오고, 글꼴 비교에서 고른 글꼴과 문장이 고치기 화면에 열리는지 확인한다. 첫 글꼴 응답을 늦추는 회귀 시험은 `tests/test_studio_s1_lifecycle.py`에 있다.

도구 모음에서 다른 작업으로 옮기는 동작을 검증할 때는 사이트에서 두 빌드의 `FONT_KKU_SITE_DIST`를 바꾸어 `FONT_KKU_JOBS=1 FONT_KKU_REQUIRE_ENGINES=1 python3 -m pytest tests/test_site_*.py -n 1 -k 'navigation or directory or multiple_families or ai_routes or detail or writing_paths or styling_paths or print_paths'`를 실행한다. 전체 시험은 `-k` 없이 `FONT_KKU_SMOKE_MODES=both`로 실행한다. 구분할 것은 다음 세 가지다.

- 링크만 복사했을 때와 사용자가 글을 담아 보내기로 했을 때의 차이를 확인한다. 원래 메모가 있는 상황에서 두 줄 입력, 일부 선택, 전광판과 제목으로 보내기, 뒤로 가기와 새로고침을 차례로 시험한다. 한도를 넘기거나 저장에 실패하면 원문이 남아야 한다.
- 글꼴 비교와 효과 견본에서 바꾼 문장과 규칙을 복사한 코드로 새 탭에서 확인한다. 시연 전용 효과는 실행 예제에서 대조한다. 공개 CDN으로 재현할 수 없는 글꼴은 해당 빌드의 파일을 사용한다.
- 갤러리 원본과 입력을 담은 사본을 따로 연다. 탭 저장을 차단하고 고쳐 쓰기가 멈춘 뒤에도 **내 글 HTML 받기**로 사본을 열 수 있는지 확인한다. 신청서와 연락처는 사본에서 제외한다. 필요한 열두 글꼴이 있는 빌드는 `python3 tests/check_sample_cards.py "$FONT_KKU_SITE_DIST/print-shop.html"`로 작은 인쇄소를 따로 시험한다. 빠진 빌드는 인쇄용 작품은 남고 편집판과 그 링크가 없어야 한다. 인쇄 미리보기와 종이 실측은 별도로 기록한다.

손글씨에서 작업실로 잇는 경로는 라이브러리의 `tests/test_studio_practical_use.py -k handwriting`로 굵기와 표시 이름, 합자 모음과 겹받침, 초안 복원을 확인한다. ‘담’과 ‘갔담’ 두 문장판에서 ‘담’의 복합 글리프를 펼쳐 좌표가 일치하는지도 대조한다. `tests/test_studio_package_export.py -k cli_package_keeps_drawings`는 ㅁ을 교체했을 때 ㅁ이 없는 글자의 좌표를 보존하는지 확인한다. 사이트의 `tests/test_site_handoff.py`는 실제로 두 칸을 채운 뒤 전달한 획과 문장을 대조한다. 작업실에 ‘내 글꼴 가져가기’가 있는 패키지로는 편집 원본을 읽고 TTF를 별도 탭에서 그려 본다. 사이트의 `tests/test_site_file_handoff.py`로 비교실에서 고른 글꼴을 파일 도구에 보내고, 메모장과 전광판은 같은 글꼴로 공유 링크를 다시 연다. 기존판과 통합 후보는 각각 빌드하고 `FONT_KKU_SITE_DIST`로 검사할 경로를 지정한다.

데모 사이트에서 홈과 ‘폰꾸란?’을 함께 점검할 때는 사이트 저장소에서 `python3 -m pytest tests/test_site_*.py -n 1 -k 'worlds or about or landing or catalog or detail or test_site_links'`를 실행한다. 홈과 세계 목록에서 주소와 화면이 함께 복원되는지, 임시 예문과 내 문장이 분리되는지, 저장소를 쓰지 못할 때 그린 칸을 유지하는지 살핀다. 입력 직후 복사와 예전 `#maker-draw` 주소도 대상이다. 전체 사이트는 `npm run test:browser`로 확인한다. 서버와 로컬 파일 양쪽을 지원하는 시험을 모두 실행할 때는 `FONT_KKU_SMOKE_MODES=both`를 사용한다.

사이트의 제품 소개와 독립 도구(저장소 전용 `docs/PLAN/product-reform.md`)는 그 저장소에서 `npm run build` 후 `npm test`와 `npm run check`로 확인한다. 바꾼 부분은 `python3 -B -m pytest tests/test_site_*.py -q -n 1 -k 'product or films or handwriting or writing or creative or text'`로 좁힌다. 통합할 때는 `FONT_KKU_SMOKE_MODES=both python3 -B -m pytest tests/test_site_*.py -q -n 1`로 실행한다. 추가 엔진이 설치돼 있는지도 확인한다.

- 홈은 `src/worlds/*/world.json`의 도입부 전체(손글씨 공책 포함)에서 무조작 시연, 동작 줄이기, 구간 이동, 목록·뒤로 가기·해시 복원, 내 문장 보존과 글꼴 파일의 실제 출력을 본다. `python3 -B scripts/measure_home.py`는 같은 기기에서 기본 상태와 받침을 움직이는 상태의 입력 처리 시간을 잰다. 브라우저가 프레임을 요청하는 시점과 디스플레이에 표시되는 시점을 구분한다.
- 두 칸 뒤의 손글씨에는 자리별 모양, 직접 쓴 글자와 받침 예외를 넣고 저장·복원, 메모장, 파일을 비교한다. 전체 글꼴은 문자표와 실제 예문을 다시 확인한다. 한글 글꼴을 쓰지 못할 때는 영문 안내에서 입력한 결과를 메모장과 전광판으로 보낸다.
- 문서 변환기는 마크다운과 HTML에서 나온 평문, 복사·TXT·새 브라우저에서 연 결과를 대조한다. 원본 포함 여부, 여러 칸을 합친 표의 열 관계, 긴 주소와 저장소 제한, 편집 중 잘못 들어온 링크를 확인한다.
- 갤러리에서 받기와 작품 안에서 직접 받기를 각각 시험한다. 빵집 메뉴의 제목·빵 이름·가격을 바꾸고, 새 문서에서 내려받은 HTML을 열어 한 번 더 저장한다. 원문·가격 이외에 실제 그린 글자의 `visibility`와 잉크도 확인한다. 글꼴을 기다리는 동안만 쓰는 `style[data-font-kku-loader]`가 파일에 누적되는지 살핀다.
- 사이트의 `tests/test_site_preserve.py`와 `tests/test_site_projects.py`는 저장본 재편집, 조건에 맞는 HTML, 한글 입력, 동작 줄이기, 새 세 작품의 전달·인쇄와 글꼴 파일을 확인한다. 설명표는 A4 100%에서 두 폭과 눈금을, 책갈피는 문장판과 전체판의 문자표 차이를, 자막은 정정문까지 키보드로 조작하는 과정을 본다. 종이에 인쇄한 실제 크기는 별도다.
- `tests/test_site_preserve.py -k 'diary or print_a4 or cluster'`에서 그림일기 제목을 띄어쓰기 없는 한글 14자로 바꾼다. 공개 꾸러미와 개발 꾸러미 각각에서 제목 칸 안의 글자 경계를 재고, 사이트에서 받은 HTML은 공개판 주소를 같은 판의 보관 파일로 응답해 그림과 제목이 남았는지 본다. 자산을 넣은 별도 검수본은 외부 요청을 막고 연다. 768px처럼 가로 스크롤 없이 글자만 넘치는 경우도 검사한다.
- 320px와 390px에서 접힌 목록까지 열고, 문서의 가로 넘침과 개별 견본의 잘림을 따로 확인한다. 포스터 마지막 글자와 ‘과각’ 비교 칸이 가림 영역 안에 들어오는지 본다. 한글 학습 예시는 같은 ‘한글’을 완성형과 분해형으로 넣어 표시, 글자 수, 자모 풀이를 함께 본다.

라이브러리 브라우저 회귀 시험은 `tests/fixtures/runtime/`의 최소 호스트와 `studio/index.html`을 사용한다. 선택형 작업실 삽입 시험은 `tests/test_studio_mount.py`에서 HTTP·로컬 파일·ESM·다른 출처·인스턴스 격리를 확인한다. 사이트 원본과 실제 페이지의 메뉴·사례·웹 앱·문서·비교 화면 시험은 사이트 저장소로 이전했다. 기존 판정과 기준선은 유지한다.

빠른 층의 `Distribution assets`는 실제 npm 파일 목록에서 선택형 제작 모듈·독립 작업실·공개 문서와 상대 참조를 확인한다. 사이트의 링크 검사와 생성 폴더 보호는 사이트 저장소의 `npm test`·`npm run test:browser`가 담당한다. 라이브러리에서 종료한 `build_pages.py`의 무쓰기 보호는 계속 시험한다. 독립 저장소 전환의 근거는 [ADR-029](docs/ADR/ADR-029-library-authoring-and-site.md)다.

CSS나 JS를 직접 축소해서 쓸 때는 원본만 사용한 쪽과 JS만 축소한 쪽, 코어 CSS도 축소한 쪽을 나눠 시험한다. 원소 획과 그림 자소판에서 같은 문구를 그리고 `@property --fy-sprite-url`과 `@starting-style`, `profiles/pixel.svg`와 `profiles/chalk.svg`의 요청 주소, 각 줄의 실제 그림을 대조한다. [그림을 받지 못했을 때](docs/ARCHITECTURE/image-sprite-fonts.md#그림을-받지-못했을-때)의 공개판 0.1.7 사례는 코어 CSS 원본을 남긴 대조군이 필요하다.

## Bootstrap

```bash
python3 -m venv .venv
. .venv/bin/activate
python -m pip install -r requirements-dev.txt
python -m playwright install chromium
```

Homebrew 업그레이드가 `.venv`의 Python을 지우면 `.venv/bin/python`이 끊겨 일상·공개 층과 대상 스모크가 돌지 않는다(2026-11-02 python@3.14). `requirements-dev.txt`는 판의 범위만 적으므로 새로 깔면 Playwright와 브라우저 빌드가 바뀔 수 있다. 끊긴 `.venv`의 `lib/python*/site-packages/*.dist-info`에 남은 판 그대로 다시 만든다(노트 2026-11-02).

판을 그대로 재현하려면 `requirements-dev.lock`으로 깐다. 2026-11-06 `.venv`의 `pip freeze`(Python 3.13, Playwright 1.61.0 등 23개)이고, 범위는 `requirements-dev.txt`, 재현은 이 파일이다(첫 줄 주석).

```bash
python3.13 -m venv .venv && .venv/bin/pip install -r requirements-dev.lock
```

Node는 `.nvmrc`의 주 판(24)을 쓴다(`nvm use` 등). 명세 Unicode 17.0과 같은 판이고, Playwright에 딸린 Node도 같은 24.x다. Homebrew Node 26.13은 Unicode 18이라 아래 `Spec Unicode tables` 단계가 Playwright에 딸린 Node로 돈다.

PATH의 Node가 쓰는 Unicode 판이 `spec/tables.json`과 다르면 `npm test`(`tests/spec_parity.test.js`)의 코드 포인트별 표 비교 두 개는 건너뛰고 진단만 남긴다. 일상·공개 층의 `Spec Unicode tables` 단계가 판이 같은 Node(PATH 먼저, 없으면 Playwright에 딸린 Node)로 이 비교를 모든 코드 포인트에 돈다(약 15초). 판이 같은 Node가 없으면 SKIPPED로 남고 공개 판정을 막는다. 그때는 판이 같은 Node를 PATH 앞에 두거나, 표를 올릴지(`--refresh-unicode`, 사이드카 출력이 바뀌는 사용자 결정) 정한다. 손으로 돌리려면 `FONT_KKU_SPEC_FULL_SCAN=1 .venv/lib/python*/site-packages/playwright/driver/node --test tests/spec_parity.test.js`(지금 판은 노트 2026-11-02).

전체 패키지 스모크 검사에는 PATH의 Ruby 2.7 이상과 Node/npm, Go, Rust/Cargo가 필요하다.

2026-12-19부터 `python scripts/verify.py --package-smoke npm`은 임시 소비자 폴더에 로컬 tarball과 TypeScript 5.9.3을 설치한다. 2026-12-25부터는 TypeScript 7.1.2도 함께 설치해 같은 예제를 한 번 더 검사하고, 꾸러미의 CSS를 불러오는 `tests/fixtures/package-css.mts`도 두 판으로 컴파일한다(실행하지는 않는다). 처음에는 npm 레지스트리나 해당 판의 캐시가 필요하다. 라이브러리의 실행 의존성은 그대로다. `tests/fixtures/package-usage.mts`와 `.cts`를 엄격 모드로 컴파일한 뒤 두 결과를 실행한다. 제작 모듈의 `package-authoring.mts`는 DOM 형식 없이(`--lib ES2022`) 컴파일하고 실행한다. 나머지 입구(런타임·상호작용·입력기·내보내기·기기 글꼴·작업실)의 선언도 `package-no-dom.mts`와 `.cts`로 두 판에서 DOM 형식 없이 컴파일만 한다. 선언에 새 DOM 이름을 쓰면 `authoring/dom-names.d.ts`에 그 이름을 더하고, 쓰는 선언의 첫 줄에서 그 파일을 읽는다(첫 줄은 `tests/asset_sync.test.js`가 본다). `package-globals.ts`는 `<script>`로 실은 쪽처럼 import 없이 `FontKkuFx` 같은 전역 이름을 쓰는 코드를 컴파일만 한다. 구판과 혼합 디자인의 정상 예제는 검사·등록까지 성공해야 하며, 잘못된 판이나 원천을 받아도 `@ts-expect-error`가 실패한다.
macOS 시스템 Ruby가 2.6이면 지원 Ruby를 먼저 활성화한다 — 저장소 루트 `.ruby-version`을
rbenv/asdf가 읽는다(예: `PATH="$HOME/.rbenv/versions/$(cat .ruby-version)/bin:$PATH"`).
`verify.py`는 `.ruby-version`의 Ruby가 rbenv·asdf에 깔려 있으면 셸 설정 없이도 그 Ruby로 Ruby·gem 단계를 돈다(사전 점검이 쓰는 Ruby를 찍는다).
`verify.py`는 실행할 단계의 도구와 Python 모듈을 사전 점검에서 검사하고, 전제가 빠지면
실제 관문 전에 빠진 목록과 해결 방법을 출력하고 exit 2로 끝난다(traceback 없음).

## 정본 진입점

```bash
npm run verify:fast       # 수정마다 — 빠른 계약(브라우저·측정 없음)
npm run verify            # 일상 — 줄인 측정 표본·측정 캐시
npm run verify:release    # 공개 전 — 전체 표본·씨앗·변주, 캐시를 읽지 않음
```

검증은 세 층이다(2026-10-12).

| 명령 | 층 | 측정 | 쓰는 때 |
|---|---|---|---|
| `npm run verify:fast` | 빠른 계약 | 없음(브라우저·렌더러 도구 없음 — 검증 표의 `fast` 단계) | 수정마다 |
| `.venv/bin/python -m pytest tests/test_playwright_smoke.py -n 1 -q -k "server-look-paint"` | (층 밖) 대상 스모크 | 고친 곳의 브라우저 검사만 | 수정마다 `verify:fast`와 함께 |
| `npm run verify` | 일상 | 모든 단계. 겹침 감사는 표본 `family`·씨앗 첫 하나, 측정 캐시를 읽는다 | 큰 변경을 마칠 때 |
| `.venv/bin/python scripts/verify.py --changed [BASE]` (또는 `--fast --changed`) | (층 안 부분집합) 바뀐 파일이 입력인 단계만 | 그 층의 단계 가운데 바뀐 경로(BASE 대비 작업 트리·인덱스·추적하지 않는 파일, 기본 `HEAD`)가 입력인 것만 돌고 나머지는 `SKIPPED (--changed)`. `scripts/verify.py`·`package.json`처럼 입력을 알 수 없는 파일이 바뀌면 모두 돈다. 공개 PASS가 아니다 | 작은 수정 뒤 일상 층을 줄여 돌 때. `--list-stages --changed`가 돌 단계를 미리 보인다 |
| `npm run verify:release` | 공개 | 모든 단계. 정책 표본(`full`)·씨앗·변주 전부, 측정 캐시를 읽지 않고 새로 쓴다. 스모크는 두 모드·세 엔진. 직전 공개판 대비 검수 시트, 헷갈리는 짝 감사·매트릭스 탐침(보고만) | npm 공개·사이트 배포 전 |

`--changed`의 단계별 입력 무늬는 `scripts/verify.py`의 `CHANGED_STAGE_PATHS`(단계 이름 정규식 → 경로 무늬, 생성물 검사 단계는 `scripts/generated-outputs.json`의 경로를 더한다)이고, 표에 없는 단계는 늘 돈다. 무늬가 빠져 건너뛰면 안 되는 단계를 건너뛰었으면 그 표를 고친다 — `--changed`는 보조이고 큰 변경을 마칠 때의 일상 `verify`와 공개 전 `verify:release`는 그대로 전체를 돈다(2026-11-07).

자모 조합실을 고칠 때는 `.venv/bin/python -m pytest -n 1 -q tests/test_font_mix*.py -k mix`로 서체 원본과 공지, 편집·다시 열기, 실제 내려받은 페이지를 확인한다. 글꼴 고르기 메뉴도 고쳤다면 `tests/test_studio_s2_header.py`를 더하고 `-k 'mix or test_studio_s2_header'`로 검색·분류·한 색 비교와 키보드 이동도 확인한다.

- 쌍자음 다섯 개는 양쪽을 다른 색으로 칠해 겹침을 잡는다. 기기 기본 서체의 ‘매’는 두 기둥을, ‘광·원·꽉·훤’은 모음의 짧은 세로획을 화소로 확인한다. 긴 원문 중간의 첫머리·높낮이도 비교한다. 1판 원본을 열고 저장하기, 2판으로 전환하고 되돌리기, 이전 웹 코드와 나란히 붙이기를 함께 시험한다.
- `.venv/bin/python scripts/audit_font_mix.py --size 40 --out tmp/mix-40.json`은 같은 음절의 실제 화면을 비교한다. `--size 20`과 `--size 80`으로 크기를 바꾸고 `--engine webkit`이나 `--engine firefox`로 다른 브라우저에서도 볼 수 있다. `--family pen`을 주면 개구체 한 벌을 쓰는 조합만 비교한다. `--text '광원 국극 눈는 값읽흙'`처럼 표본을 바꾸거나 `--seed 17`로 번호를 바꿀 수 있다.
- 결과에서 `pairs`는 각 음절의 잉크를 조금 흐려 코사인 유사도를 구한 뒤 평균이 높은 순서로 정렬한 쌍이다. `contacts`는 첫소리·모음·받침을 따로 그렸을 때 같은 위치를 덮은 경우다. 두 값은 글자 사이 간격을 고정해서 잰다.
- `--spacing --size 20 --text '꽉광괜꽥메뿔왜웨외궤꿰괘꽤과'`를 더하면 원래 자간으로 붙여 쓴 결과도 검사한다. `spacing`에 겹모음의 두 부분이 닿은 글자(`compound`)와 앞뒤 글자가 닿은 쌍(`adjacent`)이 남는다. `index`는 공백을 뺀 첫 글자를 0으로 센 위치다. 수치는 검수 순서를 정하는 자료다. 실제 문장에서 읽기와 줄바꿈을 다시 확인한다. [이름 가리기와 문구 선택](studio/README.md#자모-조합실) 및 사람이 볼 항목(저장소 전용 `docs/PLAN/font-lineup.md#6-자모-조합실`)을 참고한다.

**작은 글씨 검수판(저장소 전용 `docs/PLAN/reading-size.md`)**을 고쳤다면 아래에서 대상만 고른다. 처음 두 명령은 파일 호환, 미선택·복원, 지연 로딩, 실제 입력·복사, 구간별 배정과 읽기 기록을 확인한다. 표시기 측정의 `--before`에는 바꾸기 전 작업 트리의 경로를 넣는다. 비교본이 없을 때는 그 옵션을 뺀다.

```bash
.venv/bin/python -m pytest -n 1 -q tests/test_reading*.py tests/test_font_mix*.py -k 'reading or mix'
FONT_KKU_READING_ENGINES=chromium,firefox,webkit .venv/bin/python -m pytest -n 1 -q tests/test_reading_core.py -k reading_core
FONT_KKU_READING_ENGINES=chromium,firefox,webkit .venv/bin/python -m pytest -n 1 -q tests/test_reading_mix_audit.py -k 'reading_mix_closed or reading_mix_split'
.venv/bin/python scripts/audit_reading_core.py --suite grid --sizes 12,14,16,20,24,48 --dprs 1,2 --engines chromium,firefox,webkit --out tmp/reading/core
.venv/bin/python scripts/audit_reading_core.py --suite phase --sizes 16,24,32 --dprs 1,2 --engines chromium,firefox,webkit --out tmp/reading/core
.venv/bin/python scripts/audit_reading_core.py --suite inventory --roles --sizes 12,13 --dprs 1 --engines webkit --out tmp/reading/core
.venv/bin/python scripts/audit_font_mix.py --reading auto --size 14 --spacing --dsf 1 --out tmp/reading/mix.json --sheets tmp/reading/mix
.venv/bin/python scripts/audit_font_mix.py --reading auto --size 16 --spacing --sample-set words --out tmp/reading/words.json --sheets tmp/reading/words
.venv/bin/python scripts/audit_font_mix.py --reading auto --size 16 --spacing --sample-set finals --presets plinth,shadow,tower,lottery --out tmp/reading/finals.json --sheets tmp/reading/finals
.venv/bin/python scripts/audit_font_mix.py --reading auto --size 16 --spacing --split-finals --presets plinth --family block --text 굵굶굷 --out tmp/reading/block.json
.venv/bin/python scripts/audit_font_mix.py --reading text --presets whisper,horizon --engine firefox --size 16 --spacing --dsf 2 --out tmp/reading/focus.json
.venv/bin/python scripts/measure_reading_mix.py --before /path/to/previous-tree --repeat 9 --out tmp/reading/cost.json
node scripts/build_font_mix_studio.js --pair tmp/reading/studio
.venv/bin/python scripts/measure_reading_input.py --entry tmp/reading/studio/index.html --repeat 9 --out tmp/reading/input.json
```

- 코어의 `grid`는 같은 문장과 혼동 짝, `phase`는 가로·세로 시작점 4단계씩을 비교한다. `inventory`는 현대 한글 11,172자를 실제로 그린다. `--roles`를 더하면 빈 음절과 별도로 첫소리·모음·받침 전체가 사라진 자리도 조사한다. 범위와 배율을 명시하고, 짧은 획 하나가 살아 있거나 글자가 읽힌다는 뜻으로 해석하지 않는다.
- 조합실의 `--reading auto|text|display`는 12~120px에서 같은 2판 배정인 원형과 후보를 대조한다. 이 옵션이 없으면 종전처럼 20~120px의 1판과 2판을 비교한다. `--presets`와 화소 배율 `--dsf 1|2|3`은 검수용이다. `--seed`와 `--family`로 번호와 한 서체 조합을 바꾼다. `--sheets`는 원형·후보의 고정 칸과 역할별 그림을 남기고, `--spacing`을 함께 쓰면 실제 자간 그림을 더한다.
- `--sample-set`은 `--reading`과 함께 쓰고 `--text`와는 따로 쓴다. 생략하면 기존 65칸을 유지한다. `words`에서 ‘원·웠·쥡’의 ㅜ, ‘낮·맞’의 ㅈ, ‘몫·훑’의 겹받침을 확인한다. `crossing`·`return`·`garden`·`notice`는 문장에서 공백을 뺀 순서다. `struct-1`부터 `struct-6`까지 합치면 기존 표본과 겹치지 않는 음절 399개가 된다. 초성 19개와 중성 21개의 조합마다 받침 없는 경우를 포함해 한 가지 끝소리만 쓴다. 이 표본은 사람 판독용 새 글에서 제외한다.
- `--sample-set finals`는 일상 낱말 25칸과 모음 5가지에 겹받침 11가지를 붙인 55칸을 그린다. 자동으로 켜지는 `--split-finals`는 `--text` 등 다른 표본에도 따로 붙일 수 있다. 네모틀에서 두 낱자를 따로 그리는 겹받침 수가 `splitFinals`다. 한 덩어리로 그린 겹받침과 쌍받침은 제외한다. `finalContacts`는 양쪽 잉크가 겹친 자리, `finalMissing`은 한쪽의 가장 진한 화소도 기준을 넘지 못한 경우다. 작은 획 하나가 사라져도 남은 획이 진하면 놓칠 수 있어 `jong-left`·`jong-right` 그림도 직접 본다.
- `changes`는 같은 위치·역할·종류별 새 문제, 해소, 잔존을 분리한다. 흰 바탕에서 잉크가 255 중 75를 넘는 화소로 재고, `missing`은 그 기준에 못 미친 역할과 최대 농도, `edges`는 검사 칸 경계, `detached`는 세로 모음과 받침 사이 빈 줄이 2물리 화소와 0.15em을 모두 넘은 자리다. 모두 재확인할 곳이다. 빈 역할과 잘린 캡처, 다른 배정은 구분한다. 배정이나 칸 크기가 다르면 측정을 중단한다.
- 실행 비용은 이전·미선택·본문을 순서를 돌려 잰다. `--calibrate`와 `--before`를 같이 쓰면 같은 이전 표시기끼리의 편차를 먼저 본다. `--cases label sentence limit long`은 표지, 안내문, 편집기 한도와 그보다 긴 표시기 전용 문단이다. 실제 입력 시간은 별도로 잰다. `summary`의 중앙값과 95백분위, `raw`의 등록 해제·서체 요청과 계측한 회차를 함께 확인한다.
- 입력 측정은 네트워크를 끈 Chromium의 폭 390px에서 편집기와 견본을 모두 불러온 뒤, 입력기 이벤트로 ㄱ·구·국을 연달아 조합하고 확정한다. `maxSync`는 한 번의 조합 중 가장 오래 걸린 동기 이벤트 처리 시간이다. `afterCommit`은 확정부터 마지막 글이 미리보기에 반영돼 배치를 읽은 때, `twoFrames`는 그 뒤 두 프레임까지다. `whole`은 첫 입력부터 두 프레임까지로 조작을 보낸 시간도 포함한다. 실기기 자판에서 사람이 누르는 속도와 구분한다.
- [검수실](studio/reading.html)에서 먼저 이름을 가려 읽고 원래 크기와 확대 그림을 확인한다. 읽기 시험 절차(저장소 전용 `docs/PLAN/reading-size.md#읽기-시험의-순서`)에 따라 순서를 돌리고 중단·가림과 같은 이유로 제외한 기록을 구분한다. 시트와 자동 검사는 사람 판정이나 기준선 갱신에 쓰지 않는다.

대상 스모크는 세 층 밖의 보조 단계다(AGENTS.md: 수정마다 `verify:fast`와 대상 스모크 `-k`). 고친 곳을 보는 검사만 `-k`로 좁혀 일꾼 하나(`-n 1`)로 돈다.
검사 이름은 `tests/playwright_smoke.py`의 `SMOKE_SURFACES` 한 목록에 있고, pytest id는 `test_page_surface[<모드>-<이름>]`(예: `server-look-paint`, `server-basic-text` — file 모드는 `FILE_DIFFERS` 검사와 `FONT_KKU_SMOKE_MODES=both`에서만 생긴다)다. `pytest="custom"` 검사는 `tests/test_playwright_smoke.py`에 따로 된 시험(예: `test_runtime_lifecycle_contract`)이라 그 이름으로 고른다. worktree에는 `.venv`가 없으니 메인 트리의 `.venv/bin/python`을 쓴다.

**기본 동시 작업 수는 최대 네 개다.** 일꾼 하나도 브라우저 프로세스와 스레드를 여러 개 쓸 수 있다. 이 수는 CPU 코어 배정이나 사용률의 상한을 뜻하지 않는다. 다른 작업 중에는 `FONT_KKU_JOBS=2 npm run verify`처럼 브라우저 일꾼을 더 줄일 수 있다. 시험 수와 판정 기준은 같다.

- 겹침·획 굵기 감사는 240자 세션 하나, 조립 기준선은 설정 하나가 일 하나다. 일꾼 수는 `--jobs N`, `FONT_KKU_JOBS`, 기계 전체 슬롯 수 K 순으로 정한다.
- 측정과 브라우저 스모크는 같은 기계의 작업 사본끼리 슬롯을 나눠 쓴다(`scripts/machine_slots.py`, `~/.cache/font-kku/slots`). 기본 K는 4, 코어 수 − 2, 메모리 ÷ 1.5GB 중 작은 값으로 최소 1개다. `FONT_KKU_SLOTS`로 바꿀 수 있다. 0이면 풀을 끈다. 풀이 켜져 있으면 `--jobs`로 더 많이 요청해도 K를 넘지 않는다.
- 브라우저 스모크는 `pytest-xdist`가 있으면 기본으로 코어 수의 절반까지, 최대 네 개의 일꾼으로 돈다. 개발·검수 사이트 화면 시험은 최대 세 개다. 일꾼을 띄우기 전에 풀과 부모가 받은 몫을 확인한다. 스모크는 브라우저를 쓰는 시험 하나에 슬롯 하나를 쓴다. 한 일꾼에서 같은 조건으로 띄운 브라우저와 정적 서버는 다시 쓰고, 각 시험은 별도 탭과 저장 공간을 쓴다.
- `npm test`는 파일 네 개까지 함께 돌린다. 검증에서 Go와 Rust의 빌드·시험 병렬도도 기본 최대 4로 둔다. 해당 도구에 미리 준 환경 설정은 유지한다.

빈 슬롯이 없으면 '측정 슬롯 기다림'을 찍고 기다린다. 측정 도구는 `jobs N (slots N/K)`를 찍는다. 브라우저를 하나씩 띄우는 도구(가독성 감사·검수 시트·정적 HTML 정합·화면 회귀·글꼴 파일 내보내기·CDN 압축본 검사)는 그동안 슬롯 하나를, 매트릭스 탐침은 일꾼 수만큼 잡는다. 겹침·획 굵기 감사·조립 기준선은 캐시를 부모가 먼저 읽어 모두 캐시면 슬롯을 잡지 않는다. 누가 쥐었는지는 `python3 scripts/machine_slots.py`로 본다.
감사 도구를 손으로 돌리면 기본이 캐시 읽기(`--cache use`)다 — 공개 판정과 같은 측정은 `--cache refresh`.
측정 캐시(`scripts/measure_cache.py`)는 본 checkout의 `tmp/verify-cache/`다 — git worktree도 같은 폴더를 쓴다
(`git rev-parse --git-common-dir`, 폴더는 `FONT_KKU_CACHE_DIR`로 바꾼다). 측정 페이지 HTML·그 페이지가
읽는 그림·도구 코드(브라우저 고르기 `tests/browser_launch.py` 포함, 스모크 파일은 들지 않는다)·브라우저·운영체제·라이브러리 판의
해시를 열쇠로 측정값만 둔다. 판정(정책 임계·예외, 기준선 비교)은
늘 다시 한다. 다른 글꼴 CSS는 이름 목록만 열쇠에 넣는다(글꼴 린트가 제 범위 밖 규칙을 막는다) — 그래서 일상 PASS는
공개 PASS가 아니고, 공개 검증은 캐시를 읽지 않는다. 측정 단계는 셸에 남은 `FONT_KKU_FACE`·`FONT_KKU_LAYOUT`을 지우고 돈다.
마지막에 오래 걸린 단계 상위 8개를 찍는다(`Stage timings`).

- 브라우저·그리기 엔진 도구 없이 빠른 계약만(수 초): `npm run verify:fast` — 아래 검증 표에서 층이 `fast`인 단계.
  `.venv` 없이 `python3`로 돈다. 릴리스 PASS가 아니다
- 플랫폼 시각 기준선 비교만 생략: `npm run verify -- --skip-visual`
- darwin 실측 겹침 감사만 생략: `npm run verify -- --skip-overlap`
- Playwright가 필요한 HTML/브라우저/정적/시각/겹침 단계를 생략:
  `npm run verify -- --skip-browser`
- 결과를 기계 판독 가능한 증거로 보존(공개 증거는 공개 층):
  `npm run verify:release -- --summary-json tmp/verify-summary.json` — summary의 `tier`와 `releasePass`(공개 층이고 생략이 없을 때만 true)

`--skip-*` 결과는 생략한 범위까지 통과했다는 뜻이 아니다. 생략한 단계는 출력과
summary JSON에 사유와 함께 `SKIPPED`(`ok: null`)로 남고, 마지막 줄도 "PASS with skipped
stages"로 끝난다. 일상 층(`npm run verify`)의 마지막 줄은 "everyday verification: PASS — not a release
PASS"다. 릴리스 판정은 필요한 환경(macOS)에서 생략 없이 통과한 로컬 `npm run verify:release`다.

## 검증 표

아래 표는 `scripts/verify.py`의 단계 목록에서 만든다. 손으로 고치지 않는다.
단계를 더하거나 판정 글을 고치면 `scripts/verify.py`(`stage_catalog`·`STAGE_DOCS`)를 고치고
`python3 scripts/verify.py --write-stage-table`로 다시 쓴다. 표가 낡으면 `npm run test:docs`가 실패한다.
돌리지 않고 단계만 보려면 `python3 scripts/verify.py --list-stages [--tier fast|everyday|release] [--markdown]`.

<!-- BEGIN GENERATED: verify.py --list-stages -->
단계 수: fast 7 · everyday 50 · release 56. 번호는 공개 층 차례다 — 다른 층의 번호(`--from <번호>`)는 `--list-stages --tier <층>`.

| # | 단계 | 층 | 개별 명령 | 판정 |
| --- | --- | --- | --- | --- |
| 1 | JS syntax | fast·everyday·release | `node --check font-kku.js` | `font-kku.js`가 파싱됨 |
| 2 | CLI syntax | fast·everyday·release | `node --check bin/font-kku-text.js` | `bin/font-kku-text.js`가 파싱됨 |
| 3 | Generated outputs | fast·everyday·release | `python3 scripts/regen.py --check` | 생성물 목록 `scripts/generated-outputs.json`에서 이 단계가 맡는 항목 17개(rule-resolution·skeletons·layout-stamps·layout-profiles·ink-boxes·jamo-svg·recipes·studio-recipe-catalog·derived-fonts·looks·css-contract·host-options·materials·public-surface·sidecar-mirrors·spec-cases·asset-copies)가 정본에서 다시 만든 것과 같음 — 생성기마다 `--check`(파일을 바꾸지 않음), 실패를 모두 모아 고칠 명령과 함께 보인다. 다시 쓰기는 `python3 scripts/regen.py --write`(목록 차례, 승인 항목 `layout-stamps`·`element-layer`은 `--only`로만). 목록의 나머지는 그 단계가 본다: version-copies(`Version copies`)·element-layer(`Element layer oracle`)·html-cases(`Browser-derived HTML spec regeneration`)·stage-table(`Markdown links`) |
| 4 | Node tests | fast·everyday·release | `npm test` | 런타임/명세/패키지/자산/CSS/글꼴 작업실 모델 계약 통과. 원소 경계(`tests/element_boundary.test.js` — 원소 재료 경로가 Canvas·FontFace·SVG 준비에 닿지 않고, `scripts/element-edition.json`으로 잘라 본 원소 판이 순수 코어를 지킴, 설계 v1.2 §15.4)도 여기서 보고, 원소 판 크기(배포하지 않음)를 진단 줄로 찍는다. 브라우저 호출 수는 스모크 `element-boundary` |
| 5 | Markdown links | fast·everyday·release | `npm run test:docs` | 현행+보관 문서의 로컬 링크와 현행 문서 계약 통과 — 이 표가 `--list-stages --markdown` 출력과 같은지도 본다 |
| 6 | Distribution assets | fast·everyday·release | `python3 scripts/check_distribution.py` | npm pack 목록의 제작·작업실 자산과 독립 UI의 상대 참조가 모두 패키지에 포함되고, 비공개 기록·사이트 소스가 제외됨. 공개로 나가는 파일(npm 목록, 공개 저장소로 내보내는 파일)에 홈 폴더 경로, 사설망·tailnet 주소, 메일, 토큰이 없음(`scripts/leak_check.py` — 허용 목록과 까닭도 거기에) |
| 7 | Version copies | fast·everyday·release | `python3 scripts/bump_version.py --check` | 패키지 매니페스트 7곳과 문서·사이트·AI 설명서의 CDN 주소가 `package.json` 버전과 같음(ADR-022) |
| 8 | Spec Unicode tables | everyday·release | `FONT_KKU_SPEC_FULL_SCAN=1 node --test tests/spec_parity.test.js` | `spec/tables.json`과 Unicode 판이 같은 Node(PATH 먼저, 없으면 Playwright에 딸린 Node)를 골라 `tests/spec_parity.test.js`가 글자 분류·표시 폭 비교를 모든 코드 포인트에 돌고 통과. 돈 수까지 확인한다. `Node tests`는 Node 판이 다르면 이 비교를 건너뛰고, 글자 분류는 구간 경계와 89칸 간격만 본다. 판이 같은 Node가 없으면 사유와 함께 SKIPPED(공개 판정 아님) |
| 9 | Python renderer tests | everyday·release | `.venv/bin/python -m pytest renderers/python/tests -q` | 평문/HTML/명세/글꼴 메타데이터 정합 |
| 10 | Static parity tolerance unit tests | everyday·release | `.venv/bin/python -m pytest tests/test_static_html_parity.py -q` | 비교 허용오차 규칙 통과 |
| 11 | Tooling unit tests | everyday·release | `.venv/bin/python -m pytest tests/test_glyph_tools.py tests/test_font_export.py tests/test_verify_tools.py tests/test_confusable_audit.py tests/test_misread_audit.py tests/test_small_stroke_audit.py tests/test_matrix_probe.py tests/test_build_pages.py tests/test_probe_runner.py tests/test_playwright_smoke.py::test_smoke_registration_in_sync tests/test_playwright_smoke.py::test_missing_engine_policy -q` | 글자 측정 도구 import/`--help`/순수 도우미/겹침 정책 판정, `font-kku-export.js`가 쓴 TTF·WOFF를 fontTools가 읽는지(복합 글리프·cmap·lsb·WOFF2 재저장), verify·공개 관문의 순수 도우미(`tests/test_verify_tools.py`), 헷갈리는 짝 감사·매트릭스 탐침의 순수 도우미, 탐침 실행기의 기준 판 읽기(`tests/test_probe_runner.py` — package.json 없는 주소의 `runtimeVersion`·`runtimeSha256`), 기계 슬롯·공유 캐시, 종료한 사이트 내보내기의 소스 폴더 보호(`tests/test_build_pages.py`), 스모크 등록 어긋남 없음과 엔진 요구 정책 |
| 12 | Go vet | everyday·release | `(cd renderers/go && go vet ./...)` | vet 통과 |
| 13 | Go tests | everyday·release | `(cd renderers/go && go test -count=1 ./...)` | test 통과 (`-count=1`: 시험 캐시가 모듈 밖 `spec/*.json` 변경을 보지 않는다) |
| 14 | Devsite format | everyday·release | `(cd devsite && sh -c 'test -z "$(gofmt -l .)" \|\| { gofmt -l .; exit 1; }')` | `devsite/`가 gofmt 형식 그대로 |
| 15 | Devsite vet | everyday·release | `(cd devsite && go vet ./...)` | vet 통과 |
| 16 | Devsite tests | everyday·release | `(cd devsite && go test -count=1 ./...)` | 개발·검수 사이트 단위 시험 — 경로 허용·거절(대소문자 접기, 합자·NFD·심볼릭 링크로 비공개 문서 열기 포함), Host·Origin·CSRF, 신뢰 대역 쿠키·짝 맺기 토큰, 에이전트 토큰과 사람 전용 동작, 상태·글꼴·정적 출력·SSE, git 판 읽기(`/ref/`)·npm 판 풀기·판 고정 글꼴(`/f/`)·판정 기록과 다시 검수 |
| 17 | Devsite browser | everyday·release | `.venv/bin/python -m pytest devsite/tests -q -n <jobs> --dist loadfile` | 검수 시트(`/review`)를 실제 저장소로 띄워 두 판이 모두 그려지고, 판정이 저장되고, 차이 강조와 '이 판에 없음'이 보인다. 편집 세션·에이전트 조작 묶음·작업 대기열(`/jobs`)·세션 화면·게시 검사·master 반영 확인·공개 승인 묶음, 탭을 많이 연 화면과 서버 재시작도 본다(go가 없으면 건너뜀) |
| 18 | Rust format | everyday·release | `(cd renderers/rust && cargo fmt --check)` | `cargo fmt` 형식 그대로 |
| 19 | Rust tests | everyday·release | `(cd renderers/rust && cargo test)` | test 통과 |
| 20 | Ruby tests | everyday·release | `(cd renderers/ruby && ruby -I lib -e 'Dir["test/test_*.rb"].sort.each { \|file\| require_relative file }')` | 평문/HTML/명세·사용자 글꼴 정합 (`.ruby-version`의 Ruby로 — 아래 gem 스모크와 같은 Ruby) |
| 21 | Package smoke (npm) | everyday·release | `.venv/bin/python scripts/verify.py --package-smoke npm` | npm tarball을 격리 소비자에 설치: CommonJS/ESM, TypeScript, CSS/글꼴/명세·제작·작업실 subpath, notice, 터미널 명령 |
| 22 | Package smoke (python) | everyday·release | `.venv/bin/python scripts/verify.py --package-smoke python` | wheel을 새 venv에 격리 설치: 평문/HTML/자산, 글꼴을 밝히지 않은 기본 출력의 도장·원소 획과 `face="device"`·밝힌 글꼴의 원소 층 없음(ADR-027) |
| 23 | Package smoke (ruby) | everyday·release | `.venv/bin/python scripts/verify.py --package-smoke ruby` | gem payload와 격리 `GEM_HOME` 설치 — 호환 점검·설치·실행이 같은 cwd·env의 같은 Ruby(`.ruby-version`). 기본 출력 계약은 wheel과 같음 |
| 24 | Package smoke (rust) | everyday·release | `.venv/bin/python scripts/verify.py --package-smoke rust` | crate에 실린 자산·생성 표와 외부 오프라인 소비자. 기본 출력 계약은 wheel과 같음 |
| 25 | Browser-derived HTML spec regeneration | everyday·release | `.venv/bin/python scripts/regen.py --check --only html-cases` | 생성물 목록의 `html-cases`: 브라우저로 다시 만든 `spec/html-cases.json`이 커밋된 것과 hash 동일 — 검사는 파일을 되돌리고, 다른 결과는 `tmp/regen-check/spec/html-cases.json`에 남긴다 |
| 26 | Browser smoke | everyday·release | `[공개 층: FONT_KKU_SMOKE_MODES=both FONT_KKU_REQUIRE_ENGINES=1 FONT_KKU_DEVICE_ENGINES=chromium,firefox,webkit FONT_KKU_RUNTIME_ENGINES=chromium,firefox,webkit FONT_KKU_READING_ENGINES=chromium,firefox,webkit FONT_KKU_REAL_FRAMEWORKS=1] .venv/bin/python -m pytest tests/test_playwright_smoke.py tests/test_studio_mount.py tests/test_package_examples.py tests/test_runtime_options_review.py tests/test_fx_lifecycle.py tests/test_css_isolation.py tests/test_framework_hosts.py tests/test_framework_builds.py tests/test_page_loading.py tests/test_page_output.py tests/test_runtime_cost.py tests/test_runtime_hosts.py tests/test_selection_runtime.py tests/test_host_text.py tests/test_material_caps.py tests/test_public_surface.py tests/test_device_fit.py tests/test_device_fonts_lab.py tests/test_studio_device.py tests/test_studio_font_compare.py tests/test_font_candidates.py tests/test_font_mix.py tests/test_font_mix_faces.py tests/test_font_mix_files.py tests/test_reading_core.py tests/test_reading_mix.py tests/test_reading_mix_audit.py tests/test_reading_editor.py tests/test_reading_lab.py tests/test_studio_review.py tests/test_glyph_mapping.py tests/test_glyph_measurement_adapter.py tests/test_glyph_runtime.py tests/test_composition.py tests/test_jamo_sources_s2.py tests/test_studio_jamo_sources_s3.py tests/test_jamo_sources_s456.py tests/test_dynamic_svg.py tests/test_square_splits.py tests/test_studio_glyphs.py tests/test_studio_s0_core.py tests/test_studio_s0_design.py tests/test_studio_s0_sheet_review.py tests/test_studio_api_v1.py tests/test_studio_s1_lifecycle.py tests/test_studio_s2_history.py tests/test_studio_s2_package.py tests/test_studio_package_export.py tests/test_engine_export.py tests/test_export_matches_screen.py tests/test_studio_s2_header.py tests/test_engine_composition.py tests/test_engine_runtime.py tests/test_engine_traits.py tests/test_engine_usage.py tests/test_studio_practical_use.py tests/test_studio_save_state.py tests/test_studio_outside_fonts.py tests/test_studio_outside_source.py tests/test_studio_paper.py tests/test_studio_saved_drafts.py tests/test_studio_svg_sheet.py tests/test_studio_thickness.py tests/test_studio_reach.py tests/test_studio_s3_modes.py tests/test_studio_s3_pages.py tests/test_studio_composition.py tests/test_studio_s4_ui.py tests/test_studio_s4_ladder.py tests/test_studio_s5_draw.py tests/test_studio_s5_design.py tests/test_studio_s5_review.py tests/test_studio_s6_screen.py tests/test_studio_s6_perf.py tests/test_hangul_analysis.py tests/test_review_record_view.py tests/test_material_support_prototype.py tests/test_old_hangul_prototype.py tests/test_ink_guards.py tests/test_review_sheets.py -q --durations=15 -rs -n <jobs> --dist load` | server 런타임·혼합 제작·작업실·데모 화면 통과 — file:// 갈림이 있는 검사(`FILE_DIFFERS`)만 file 모드도 (`pytest-xdist`가 있으면 일꾼 여럿 — 일꾼마다 세션 브라우저·정적 서버). 공개 층은 모든 검사를 두 모드로, 다른 엔진이 꼭 있어야 한다(`FONT_KKU_SMOKE_MODES=both`, `FONT_KKU_REQUIRE_ENGINES=1`). 실제 프레임워크 시험(`tests/test_framework_builds.py`)은 공개 층에서만 돌고, npm 설치가 안 되면 까닭과 함께 건너뛴다(`FONT_KKU_REAL_FRAMEWORKS=1`). 느린 검사 15개를 함께 보인다(`--durations=15`) |
| 27 | Static HTML parity | everyday·release | `.venv/bin/python tests/static_html_parity.py` | 커밋된 HTML 케이스 전체의 DOM/style/geometry 정합 — 글꼴을 밝히지 않은 사례는 원소 획(`[part=hoek]`·`[part=element]`, 정체·마디 변수와 노드의 `--fy-face-width`·`--fy-el-density` 1e-4)까지 (ADR-027) |
| 28 | Element layer oracle | everyday·release | `.venv/bin/python scripts/regen.py --check --only element-layer` | 생성물 목록의 `element-layer`(`record_element_layer.py --check`): 글꼴을 밝히지 않은 바탕 요소(세벌식, 원소 재료)를 런타임이 64px로 그린 획과 노드 밀도 굵기 계수(`--fy-el-density`)가 `spec/element-layer.json`과 같음 — 같은 열쇠(짜임까지)는 어느 음절에서든 같은 값(고정 배치 불변식), 숫자는 tolerance 안. 승인된 변경만 다시 쓴다(`regen.py --write --only element-layer`) |
| 29 | Sprite cell coverage | everyday·release | `.venv/bin/python tests/sprite_cell_coverage.py` | sprite-system과 파생 그림 자소 글꼴마다 11,172자가 고르는 자소판 칸(`r<행>-<자모>`)이 SVG에 모두 있음 — 빈칸은 겹침·획 굵기 감사가 잡지 못한다 |
| 30 | Visual regression | everyday·release | `.venv/bin/python tests/visual_regression.py` | 현재 플랫폼 기준선(`tests/baselines/<환경>/`)의 픽셀 임계값 통과 |
| 31 | Studio screens | everyday·release | `.venv/bin/python tests/studio_screens.py` | 작업실 네 페이지 × 쉬운·정밀 × 1440·390 기준선(`tests/baselines/<환경>/studio/`)의 픽셀 임계값 통과 |
| 32 | Composition baseline | everyday·release | `.venv/bin/python scripts/capture_composition_baseline.py --check --cache use\|refresh` | 원소·그림·기기 글꼴 재료(sebul·gothic·malang × element·device·svg 세 세트 × 네 깊이)가 자모 노드 안에 낸 획·마디·그림 DOM과 인라인 수치 변수가 기준선(`tests/baselines/composition/<환경>.json`, 50자 묶음 해시)과 같음. HTML 정합은 원소 노드를 빼므로 해석기·조립식 정본 변경의 "출력 무변경"은 이것으로 본다(PLAN-HANGUL-001). 승인된 모양 변경만 `--write`, 차이는 `--dump DIR`로 비교 |
| 33 | Overlap audit | everyday·release | `.venv/bin/python scripts/glyph_overlap_audit.py --policy tests/overlap-policy.json --tier everyday\|release --cache use\|refresh` | 모든 글꼴의 음절 내부 잉크 겹침이 정책(`tests/overlap-policy.json`) 안 — 직결식(`jikgyeol`)도 여기서 (darwin 전용, 다른 플랫폼은 사유와 함께 SKIPPED). 일상 층은 표본 family·씨앗 하나 |
| 34 | Overlap audit (device face) | everyday·release | `.venv/bin/python scripts/glyph_overlap_audit.py --policy tests/overlap-policy.json --tier everyday\|release --face device --fonts sebul,gothic,malang --cache use\|refresh` | 기본이 원소 재료인 글꼴을 기기 글꼴 재료(페이지 `--fy-face: device`)로도 잰다(ADR-024) |
| 35 | Overlap audit (fixed layout, element) | everyday·release | `.venv/bin/python scripts/glyph_overlap_audit.py --font sebul --layout fixed --sample family\|full --face element --cache use\|refresh` | 글꼴을 밝히지 않은 바탕 요소의 기본 배치(세벌식, ADR-028)를 원소 재료로 — 정책 예외 없이 기본 임계 15%. 일상 층은 표본 family |
| 36 | Overlap audit (fixed layout, device) | everyday·release | `.venv/bin/python scripts/glyph_overlap_audit.py --font sebul --layout fixed --sample family\|full --face device --cache use\|refresh` | 같은 세벌식 겹침을 기기 글꼴 재료로 |
| 37 | Stroke audit | everyday·release | `.venv/bin/python scripts/glyph_stroke_audit.py --policy tests/stroke-policy.json --cache use\|refresh` | 자기 획을 가진 글꼴(기반·그림 자소 파생)의 자모·자리별 획 굵기가 고르다 — 가로모음 막대·세로모음 기둥·자음 획이 기준(세로모음 기둥)에서 허용 폭 안, 의도한 차이는 사유와 함께 정책(`tests/stroke-policy.json`)에 (darwin 전용). 재료는 글꼴 기본. 1em 150px에서 넘친 글꼴만 450px로 다시 재서 판정한다 |
| 38 | Stroke audit (device face) | everyday·release | `.venv/bin/python scripts/glyph_stroke_audit.py --policy tests/stroke-policy.json --face device --fonts sebul,gothic --cache use\|refresh` | 같은 획 굵기 게이트를 기기 글꼴 재료로 |
| 39 | Stroke audit (fixed layout, element) | everyday·release | `.venv/bin/python scripts/glyph_stroke_audit.py --policy tests/stroke-policy.json --layout fixed --face element --cache use\|refresh` | 기본 배치(세벌식)의 획 굵기 — 원소 재료는 굵기를 스스로 맞춘다. 판정은 정책 `fixedLayout` 절(사선 다리 예외) |
| 40 | Stroke audit (fixed layout, device) | everyday·release | `.venv/bin/python scripts/glyph_stroke_audit.py --policy tests/stroke-policy.json --layout fixed --face device --cache use\|refresh` | 세벌식 기기 글꼴 재료의 굵기 보정(`spec/layout-profiles.json` 맞춤 규칙 `deviceStroke`)이 기준 안 |
| 41 | Stroke audit (svg pilgi-box) | everyday·release | `.venv/bin/python scripts/glyph_stroke_audit.py --policy tests/stroke-policy.json --jamo-set pilgi-box --cache use\|refresh` | 칸 계약 그림 세트 `pilgi-box`를 SVG 재료로, 정책 `jamoSets` 항목의 글꼴(옛 배치)에서 — 그림 획이 화면에서 `--fy-el-w`인지, 붓 세트는 허용 폭·예외로 |
| 42 | Stroke audit (fixed layout, svg pilgi-box) | everyday·release | `.venv/bin/python scripts/glyph_stroke_audit.py --policy tests/stroke-policy.json --jamo-set pilgi-box --layout fixed --cache use\|refresh` | 칸 계약 그림 세트 `pilgi-box`를 SVG 재료로, 기본 배치(세벌식)에서 — 그림 획이 화면에서 `--fy-el-w`인지, 붓 세트는 허용 폭·예외로 |
| 43 | Stroke audit (svg dunggeun-box) | everyday·release | `.venv/bin/python scripts/glyph_stroke_audit.py --policy tests/stroke-policy.json --jamo-set dunggeun-box --cache use\|refresh` | 칸 계약 그림 세트 `dunggeun-box`를 SVG 재료로, 정책 `jamoSets` 항목의 글꼴(옛 배치)에서 — 그림 획이 화면에서 `--fy-el-w`인지, 붓 세트는 허용 폭·예외로 |
| 44 | Stroke audit (fixed layout, svg dunggeun-box) | everyday·release | `.venv/bin/python scripts/glyph_stroke_audit.py --policy tests/stroke-policy.json --jamo-set dunggeun-box --layout fixed --cache use\|refresh` | 칸 계약 그림 세트 `dunggeun-box`를 SVG 재료로, 기본 배치(세벌식)에서 — 그림 획이 화면에서 `--fy-el-w`인지, 붓 세트는 허용 폭·예외로 |
| 45 | Stroke audit (svg butgeul-box) | everyday·release | `.venv/bin/python scripts/glyph_stroke_audit.py --policy tests/stroke-policy.json --jamo-set butgeul-box --cache use\|refresh` | 칸 계약 그림 세트 `butgeul-box`를 SVG 재료로, 정책 `jamoSets` 항목의 글꼴(옛 배치)에서 — 그림 획이 화면에서 `--fy-el-w`인지, 붓 세트는 허용 폭·예외로 |
| 46 | Stroke audit (fixed layout, svg butgeul-box) | everyday·release | `.venv/bin/python scripts/glyph_stroke_audit.py --policy tests/stroke-policy.json --jamo-set butgeul-box --layout fixed --cache use\|refresh` | 칸 계약 그림 세트 `butgeul-box`를 SVG 재료로, 기본 배치(세벌식)에서 — 그림 획이 화면에서 `--fy-el-w`인지, 붓 세트는 허용 폭·예외로 |
| 47 | Legibility audit (fixed layout) | everyday·release | `.venv/bin/python scripts/glyph_legibility_audit.py` | 기본 배치(세벌식)가 읽히는 꼴인지 원소·기기 글꼴·SVG(`pilgi-box`) 세 재료로 — 칸 밖 잉크, 위아래 줄·이웃 글자 틈, 받침 틈, 낱말 안 틈 < 낱말 사이 (darwin 전용) |
| 48 | Legibility audit (jikgyeol) | everyday·release | `.venv/bin/python scripts/glyph_legibility_audit.py --font jikgyeol --face element` | 직결식(`font="jikgyeol"`, `sebul-fixed-v1`)이 같은 게이트를 넘는지 원소 재료로 (darwin 전용) |
| 49 | Sprite pipeline fixture | everyday·release | `.venv/bin/python scripts/verify.py --sprite-smoke` | PNG/report/CSS/hash 값 정합 |
| 50 | Whitespace errors | everyday·release | `git diff --check · 공개 층: git diff --check && git diff --check <latest gitHead> HEAD` | 작업 트리·인덱스의 공백 오류 없음(`git diff --check`). 공개 층은 직전 공개판(npm `latest`)의 gitHead 뒤 모든 커밋도 본다(`git diff --check <gitHead> HEAD`) — 공개 커밋을 모르면(레지스트리에 닿지 않음·이 저장소에 없음) 그 몫만 SKIPPED |
| 51 | Release review sheets | release (everyday `--sheets`) | `.venv/bin/python scripts/review_sheets.py --before tmp/release-baseline/<latest>/package --changed-fonts \| --font <(없음)·sebul·gothic·pixel> --sections hero,para,small,looks --out tmp/review-sheets/<HEAD>/<글꼴>` | 직전 공개판(npm `latest`)과 지금 트리의 검수 시트를 나란히 그린다 — 모든 글꼴을 같은 글자로 그려 화소로 견준 뒤 모양이 바뀐 글꼴과 새 글꼴을 모두 담은 쪽(목록은 summary `fontChanges`), 그리고 기본 배치·sebul·gothic·pixel × 제목·문단·작은 글씨·꾸밈. 판정하지 않는다. 시트 경로·sha256은 summary `reviewSheets`, 공개 승인 요청에 붙여 사용자가 본다. 레지스트리에 닿지 않으면 SKIPPED(공개 판정 아님) |
| 52 | Confusable pairs audit | release · 보고만 | `.venv/bin/python scripts/glyph_confusable_audit.py --fonts all --report --out tmp/confusable/release --before tmp/release-baseline/<latest>/package` | 헷갈리는 짝 36쌍(`tests/confusable-pairs.json`)을 등록 글꼴과 기본 배치 × 16·24·32px × 화면 배율 1·2로 그려 기기 글꼴 대비 구별성 `rel`과 직전 공개판 대비 변화를 낸다. 보고만 — `tmp/confusable/release/sheet.png`를 실제 크기로 보고 공개 승인 요청에 붙인다(제안 경고: `rel` < 0.2, 직전 판보다 30% 넘게 떨어짐). 1px보다 좁은 낱자 틈은 못 본다 |
| 53 | Ornament misread audit | release · 보고만 | `.venv/bin/python scripts/glyph_misread_audit.py --fonts all --sizes 96,24 --report --out tmp/misread/release` | 자소판을 가진 파생 글꼴의 장식이 다른 자모의 획으로 읽히는지(방울이 ㅜ를 ㅠ로, 둥근 ㅁ이 ㅇ으로) 장식 없는 제 글자와 견주어 잰다. 24px은 장식을 걷은 그림을 본다. 보고만 — `tmp/misread/release/sheet.png`를 눈으로 본다(제안 표시: score ≥ 0.33) |
| 54 | Double consonant gap audit | release · 보고만 | `.venv/bin/python scripts/glyph_double_gap_audit.py --fonts fixed,sebul,gothic,jikgyeol,malang --engines chromium,firefox --report --out tmp/double-gap/release` | 초성 ㄲ·ㄸ·ㅃ(까따빠·꼬또뽀)을 기본 배치·sebul·gothic·jikgyeol·malang × 14·16·24·32px × 화면 배율 1로 Chromium·Firefox에서 초성만 보이게 찍어 두 낱자 사이 골짜기 열의 잉크(gapPx·valleyInk)를 낸다 — 헷갈리는 짝 감사가 못 보는 1px 아래 틈(Firefox는 붙고 Chromium은 회색으로 흐림, collide-13·D7). 보고만 — `tmp/double-gap/release/sheet.png`를 눈으로 본다 |
| 55 | Small-size stroke audit | release · 보고만 | `.venv/bin/python scripts/glyph_small_stroke_audit.py --fonts fixed,sebul,gothic,jikgyeol,malang --engines chromium,firefox,webkit --report --out tmp/small-stroke/release` | 기둥(ㅣ·ㅏ …)과 막대(ㅡ·ㅗ …)가 한 줄 안에서 화면에서도 같은 굵기인지 기본 배치·sebul·gothic·jikgyeol·malang × 16·20·24px × 화면 배율 1·2로 세 엔진에서 잰다 — 획 굵기 감사는 150px만 재어 작은 글씨에서 1px과 2px로 갈리는 것을 못 본다. 보고만 — `tmp/small-stroke/release/sheet.png`를 눈으로 본다(제안 표시: 가장 굵은 것 ÷ 가는 것 ≥ 1.4) |
| 56 | Matrix probe | release · 보고만 | `.venv/bin/python tests/matrix_probe.py --report --require-engines --jobs 2 --out tmp/matrix-probe/release` | 세 엔진 × 등록 글꼴과 기본 배치 × 꾸밈 12 × 16·48px, 움직임 14 × 재료에서 빈칸·꾸밈 무변화·엔진 차·움직임 무변화·움직임 줄이기 위반을 찾는다. 보고만 — 모양은 판정하지 않는다. `tmp/matrix-probe/release/contact-sheet.png`와 `pages/*.png`를 눈으로 본다 |
<!-- END GENERATED -->

`npm run verify:fast`는 위 표에서 층에 `fast`가 있는 단계만 돈다(표 맨 앞).

- `--keep-going`: 실패해도 끝까지 돈다. 끝에 실패한 단계 목록을 찍고 `FAIL`로 끝난다(exit 1). 기본은 첫 실패에서 멈춘다.
- 멈춘 단계: 한 시간 동안 아무것도 찍지 않은 단계는 실패로 끝내고 `no output for 60 min`과 돌던 명령을 남긴다. 다 재고 나서야 찍는 측정
  단계(겹침·획 굵기·가독성 감사, 조립 기준선, 보고만 하는 감사)는 열두 시간이다. 걸린 시간에는 한도가 없다. 느려도 시험 하나가 끝날 때마다
  점을 찍는 단계는 멈추지 않는다. 다른 작업이 측정 슬롯을 쥐고 있어 기다리는 동안은 하루까지 둔다. 기록에서 가장 오래 걸린 것은 통째로
  브라우저 스모크 6분, 겹침 감사 38분이다. 단계는 저마다 제 프로세스 묶음에서 돈다. 한도를 넘기거나 `Ctrl-C`·`SIGTERM`으로 취소하면
  `verify.py`가 그 묶음만 끝낸다(`SIGKILL`로 끄면 돌던 단계가 남는다). 터미널을 닫아도(`SIGHUP`) 같다. `nohup`으로 떼어 돌린 실행은
  닫아도 끝까지 돈다.
- `--from <단계 이름|번호>`: 앞 단계를 `SKIPPED`(사유 `--from`)로 남기고 그 단계부터 돈다. 번호는 `--list-stages --tier <층>`의 번호다.
  묶음 안 이름(예: `Install Ruby gem in isolation`)을 주면 그 묶음 처음부터 돈다. 공개 판정이 아니다.
- `--sheets`: 일상 층에서도 `Release review sheets`를 돈다.
- summary JSON에는 `git`(HEAD·브랜치·`git status --porcelain` 줄 수), 공개 층의 `pack`(npm pack integrity·shasum·파일 수),
  `reviewSheets`(시트 경로·sha256), `reports`(보고만 하는 단계)가 실린다. 공개 층은 `--summary-json` 없이도
  `tmp/verify-summary.json`을 쓴다. 작업 트리가 깨끗하지 않거나 `--from`을 쓰면 `releasePass`는 false다(까닭은 `releaseBlockers`).
- 일상 층과 빠른 층은 마지막 결과를 그 작업 트리의 `tmp/verify-summary-everyday.json`과 `tmp/verify-summary-fast.json`에 남긴다. 어느 커밋이
  통과했는지 여기서 본다. 일부만 돈 실행(`--from`·`--changed`)은 적지 않는다. 이 기록의 `releasePass`는 늘 false이고 공개 관문은 읽지 않는다.
- `npm publish`는 `prepublishOnly`로 `python3 scripts/release_gate.py`를 먼저 부른다. 그 summary가 지금 HEAD·tarball과 맞는지 보고
  공개 승인 보고를 찍는다.

**생성물.** 정본에서 만드는 파일·구간(런타임·코어 CSS의 생성 구간, 파생 글꼴, 꾸밈, 자소판, 네 언어 미러, 렌더러 CSS 사본,
`spec/tables.json`·`spec/test-cases.json`, 도장, 브라우저로 기록하는 `spec/html-cases.json`·`spec/element-layer.json`, 위 검증 표)은
`scripts/generated-outputs.json` 한 목록에 생성기·쓰는 명령·검사 명령·차례(`after`, 고리는 `rerun`)·층·브라우저·승인·검사 단계(`gate`)와
함께 있다(엔진 간결화 검토 A5, 2026-10-17). 진입점은 `scripts/regen.py` 하나다.

```bash
python3 scripts/regen.py                 # = --check: 빠른 층 `Generated outputs` 단계가 맡는 항목(브라우저 없음, 수 초)
python3 scripts/regen.py --check --all   # 목록 전부 — 판 사본·검증 표와 브라우저 항목까지(.venv/bin/python)
python3 scripts/regen.py --write         # 목록 차례대로 다시 쓰고 검사 — 브라우저·승인 항목은 빼고
.venv/bin/python scripts/regen.py --write --browser            # html-cases까지
.venv/bin/python scripts/regen.py --write --only element-layer # 승인 항목(layout-stamps·element-layer)은 이름으로만
python3 scripts/regen.py --list          # 목록
```

검사는 추적 파일을 바꾸지 않는다. 생성기에 `--check`가 없는 항목(`html-cases`)은 다시 만든 뒤 hash를 견주고 원래 파일로 되돌리며,
다른 결과는 `tmp/regen-check/<경로>`에 남긴다. 같은 생성물 검사를 `npm test`가 다시 돌리지 않는다 — 남은 겹침(`tests/layout_cases.test.js`·
`tests/studio_f/recipe_catalog.test.js`의 `--check`)은 목록의 `note`에 적었다. 새 생성기를 더하면 목록에 항목을 더한다 —
`tests/test_verify_tools.py`가 런타임·코어 CSS·작업 모듈·글꼴 CSS·이 문서의 `BEGIN GENERATED` 구간마다 목록의 생성기인지 본다.

브라우저 단계는 기본적으로 Playwright Chromium을 쓴다.

- `FONT_KKU_CHROME_PATH`: Chrome/Chromium 실행 파일 절대경로
- `FONT_KKU_CHROME_CHANNEL`: `chrome`, `chrome-beta`, `msedge` 같은 채널

## 관문이 다루는 범위

### Node/명세/자산

- `tests/review_record_source.test.js`는 임시 Git 저장소와 그 안에 연결한 작업 트리에서 검수 기록 도구를 실행한다. 개발 저장소에서는 `python3 scripts/export_public.py --check HEAD`로 커밋을 추출해 Git 이력이 없는 사본에서도 생성물과 Node·문서 시험이 통과하는지 확인할 수 있다. 공개 저장소에는 쓰지 않는다.
- Unicode 분해, 짜임과 배치 표
- NFC/grapheme, 공백 run, 평문 모드와 터미널 명령
- 전용 태그/클래스 방식 옵션 우선순위와 정본 `data-fy-*`
- 캐시 방어적 복사와 자동 등록(bootstrap) 끄기
- 음절 나누기와 글자 캐시 식별
- 패키지 version/export/type/bin 공개 범위
- CSS 레지스트리, 글꼴 메타데이터와 그림 자소 상수 어긋남
- 글꼴 작업실 모델(`tests/font_studio_model.test.js`): CSS 파싱·왕복 변환·편집 범위, 자소판 표, 새 그림 자소 글꼴 템플릿과 v1 그림 자소 프로젝트 가져오기
- 작업실 디자인 모델(`tests/font_studio_design.test.js`): 기본 디자인(1.2 세벌식, 런타임 revision)·재료 바꾸기·배치 바꾸기가 만든 디자인을 실제 `registerDesign`으로 등록해 보고, 고정 배치 충돌(문맥 규칙·통짜 합자 모음·자리 변주)이 런타임 거부와 같은지, 확정 뒤 남는 충돌은 합치지 않는지, 내용 주소 이름, JSON 오류 줄·칸, 비교 칸 자리 세기, 스키마 맨 위 키
- 작업실 F 묶음(`tests/font_studio_f.test.js`가 `tests/studio_f/*.test.js`를 이름 차례로 싣는다 — 새 묶음은 package.json을 고치지 않는다): F0 편집 기록(되돌리기·다시·건너뛰기·한도·참가자 상태 복사본)·묶음 편집(취소하면 기록 없음, commit은 한 줄)·검사 결과 모양 맞추기·임시 등록(`studio-tmp-<n>`을 실제 런타임 `planJamo`로 풀고 `unregisterDesign`으로 지운다, 남의 번호는 건너뜀, 없으면 내용 주소 이름) · F1 조립식 목록 거울(정본 투영·런타임 생성 구간·`--check`)과 규칙 모델(모드 × 배치 × 역할 × 자모 × 방법 전수가 `registerDesign`과 같은 판정, 무작위 300단계 뒤 같은 구체성 충돌 없음, 잠금·씨앗 섞기·소스 빼기, 영향 목록이 ㄱ 칸 지우기에서 ㄱ·ㅋ·ㄲ만) · F2 출처 모델(디자인 31 × 자모 51 × 역할 4 × 짜임 3 × 받침 2의 요청 약 11만에서 Q3 = `planJamo` trace.rules) · F4 그림 문서(실제 `registerJamo`, `sanitizeSvg` 시험 그림 둘, 떼어 내기) · F7 팔레트(준비 상태·기록 셈, `pal-*`가 `withMode`에서 살아남음) · F8 묶음(왕복, 해로운 묶음의 칸마다 거부, 이름 겹침, 사전 검사, `.jamo.js`를 VM으로) · F9 영향 확인을 언제 묻는가
- 한글 입력기(`tests/font_kku_ime.test.js`): 두벌식 표준·세벌식 390·세벌식 최종의 키 표(행 단위 골든), 손으로 친 문장, 합자 모음·겹받침·두벌식 받침 넘김·세벌식 겹초성, 자모 단위 Backspace, 가짜 입력 칸으로 `attach()` 키 경로·한/영 전환·초점 없는 칸 캐럿, 패키지 `exports`/`files`
- 조합 체계(ADR-017, `tests/asset_sync.test.js`): 레이어 순서 문(`font-kku.look`, `font-kku.motion`), 정본의 깨진 참조·분류 안 된 글꼴·꾸러미 테마 규칙·없는 움직임 훅·변주 목록 불일치 거부, 꾸밈이 칠 속성만 옮기는지와 씨앗 조건 유지, 조합법의 확장 목록, 패키지 `files`/`exports`(`./fx`, 확장 CSS, `spec/themes.json`)
- 한 줄 설치 확장(`tests/font_kku.test.js`): `data-addons`가 `font-kku-looks.css`·`font-kku-motion.css`를 글꼴 뒤에 붙이고 `font-kku-fx.js`를 순서 있는 스크립트로 붙이는지, 이름 접기·중복·모르는 이름 경고, `data-addons`만 있을 때
- 상호작용(`tests/font_kku_fx.test.js`): `typingFrames`·`transitionFrames` 순수 함수, `type`의 지웠다 다시 치기·커서·한 번 도는 움직임 끄기·여러 바탕 요소 줄 나누기·멈춤·움직임 줄이기, `shuffle`의 `jamo-seeds` 켜기·누르기·주기·되돌리기, `scatter`·`magnet`·`replay`, 선언형 `bind`/`unbind`, CommonJS·ESM·타입 선언
- 글꼴 계약 v2 검사(`tests/font_lint.test.js`, `authoring/font-kku-lint.js`): 기본 제공 글꼴·별칭 shim·작업실 fixture 통과, 텍스트 검사 우회로(중첩 속 규칙, 범위 밖 선택자, 부분 문자열 레이어 판정, 속성 누수, 단위 없는 0 변형, `@import` 면제, 디스패치·런타임 변수, `!important`)가 코드별로 실패, 생성된 레지스트리 요약 최신성

- 배치 프로파일(ADR-026, `tests/layout_cases.test.js`): 설계 v1.2 사례 28개를 모두 node·browser·audit·deferred로 분류하고 node 사례를 실행 — 정본 생성기
  `--check`와 깨진 정본 거부, 디자인 1.2 `layout` 검증(누락·없는 프로파일·revision·고정 배치의 문맥 규칙·자리 변주), 도장 표(67키, 조합용 자모만,
  ㅘ = ㅗ + ㅏ 조각), 맞춤 규칙이 역할·자모로만 고르는지, 새 나누기 값(`splits` 통짜 모음 7·머리 57·겹받침 낱 11)이 다 있는지. 브라우저 사례는 스모크
  `fixed-layout`(기본 나누기에서 세 재료 × 11,172음절 불변, 머리 음절 없음, 칸 하나, sebul·네모꼴·이전 디자인·대체·크기·낱자)과
  `fixed-shape-splits`(ADR-030 §4 — 세벌식·직결식 × 통짜 모음·머리 음절·겹받침 낱의 노드 수·모양 값·고정, 나누기 차례 페이지 > tune > 모양 기본,
  합친 노드 안 ㅗ·ㅎ 획이 낱 노드 잉크와 1px 안, 기기 글꼴 통짜 모음 조각 잎)
- 소개 페이지의 AI 답 세트 시험(옛 `tests/landing_sets.test.js`, 대상 `site/landing-ai-sets.js` — 답 HTML의 등록 코드가 원형 8칸 칸 계약 세트를 내고 그 8칸만으로 현대 자모가 모두 조립되는지)은 ADR-029 뒤 소개 페이지와 함께 사이트 저장소가 맡는다. 이 저장소에는 없다
- 원소 획 표(ADR-027, `tests/element_table.test.js`): 생성기가 네 언어 미러에 굳히는 기본 배치(세벌식)의 원소 획 — 열쇠 477개(도장 짜임·조각마다
  232, 새 나누기 값마다 194 — 통짜 모음·머리 음절·겹받침 낱자, ADR-030 §4, 낱자 51, 짜임 열쇠 접미사 `|v0`·`|h` …)와 머리 음절 획 묶음
  (`data-fy-head-part`), UTF-8 바이트 차례, 값마다 런타임 서식(JS `String()` + 단위), 런타임 실측 정답
  `spec/element-layer.json`과 획·마디·값·노드 밀도 대조(숫자는 tolerance 안). 생성기는 `font-kku.js`의 굵기·자리 셈(DOM을 읽지 않는
  함수들 — 목록은 `scripts/runtime_kit.js`)을 빌려 부른다 — 갈라짐 가드: 런타임 셈을 바꾸면 지어 둔 도장 밀도와의 대조가 실패하고,
  꼭지 틈을 끄면 ㅎ·ㅊ 열쇠가 따라 바뀌며, 빌린 함수가 새 도우미나 노드 열쇠 표를 쓰면 실패한다.
  같은 파일 끝의 `stamp math` 시험 셋은 도장 짓기(`scripts/measure_layout_stamps.py`)가 부르는 런타임 셈(`scripts/stamp_math.js`)을 본다 —
  프로파일의 밀도 규칙이 런타임 상수와 같은지, 지어 둔 밀도가 런타임 값인지, 겹받침 낱자 잉크와 합친 노드의 조각 자리, 한 줄에 하나씩
  묻고 답하는 약속. 도장 값 전체가 그대로인지는 빠른 층 `Generated outputs`의 `measure_layout_stamps.py --check`가 본다

- 0.1.3 준비 런타임 감사 고침(2026-10-13, 노트): `tests/font_kku.test.js` — `data-jamo-sets`만 있는 한 줄 설치(기본 CSS·세트 모듈·필요할 때 받기), 둘째 한 줄 설치 태그 넘겨받기(중복 없음, 판이 다르면 먼저 실린 판 자리), `registerJamo` 경로 문법(깨진 꼴 10 × 그림·칸 계약, 맞는 꼴 11), 디자인 고리·BigInt(`DESIGN_NOT_OBJECT`와 path, `registerDesign`도 같은 오류), CLI EPIPE(읽는 쪽이 먼저 닫으면 종료 0·빈 stderr). `tests/font_kku_export.test.js` — 가짜 런타임으로 거절 코드 다섯과 `report.skipped`, 필요할 때 받기 기다림·loaderror에서 멈춤, 표본 바탕 요소 지우기. `tests/font_kku_ime.test.js` — 선택 없는 칸 거절과 붙인 뒤 `type` 바뀜, 초점 있는 칸의 `execCommand` 경로(명령 차례·선택 범위·키 하나에 표시된 `input` 한 번·`state()`), 초점 없음·명령 거절·페이지가 막은 `beforeinput`의 `setRangeText` 대체. `tests/asset_sync.test.js` — 꾸밈의 빛 리셋·머리 모음·그림 자소 테·테 하한, 꾸러미 글꼴의 그린 칠 구간, 질감 자소판은 칸마다 필터(영역 = 칸 하나), 도트는 `@media (min-width)` 안에서만 `crispEdges`, 움직임 확장의 재료별 shine·움직임 줄이기 `!important`·스크롤 조립 타임라인, 레지스트리 772/704. `tests/layout_cases.test.js` — revision 3, `accepts ["1","2"]`. `tests/element_table.test.js` — 초성 ㄲ 둘째 ㄱ이 첫 기둥과 떨어짐. 가독성 감사 단위 시험 `test_legibility_gate_flags_short_stems_of_o_and_u`(`tests/test_glyph_tools.py`). `generate_sidecar_tables.js`는 67 도장의 런타임 `strokeDensity`와 파이썬 사본(낱자 틈 0.4t·최소 틈 0.3t)이 어긋나면 실패한다
- 손으로 맞추는 사본(2026-12-25, `tests/shared_rules.test.js`): 생성기 없이 여러 파일에 있는 같은 규칙을 사본에서 읽어 견준다. 위험한 글을 막는 정규식 네 곳,
  런타임과 동적 모듈의 경로 문법(만든 경로 3,000개), 작업실과 감사의 겹침 한도, 받침 차례 문자열, 보정 CSS(`studio/reading-core.css`)가 베낀 코어의 획 상자다.
- 글꼴 id: `spec/font-id-cases.json`의 예시 이름을 런타임·게시 검사·검수 사이트(위 시험)와 네 렌더러(각 언어의 `font_definition` 시험)에 똑같이 넣는다.
  지금 답이 다른 이름은 `differ`에 받는 쪽을 적어 둔다. 규칙을 바꾸면 그 줄을 함께 고친다.

정확한 케이스 목록과 현재 개수는 `npm test` 출력과 테스트 소스를 본다.

### HTML/정적 동등성

`spec/html-cases.json`은 브라우저 런타임이 실제 생성한 DOM의 기계용 SSOT다. 버전,
케이스 수, 노드 수, 깊이별 포함 범위를 문서에 다시 적지 않는다. 생성기와 4개 다른 언어 구현
테스트가 다음을 고정한다.

- 바탕 요소 입력과 정본 출력 namespace
- 자손의 문서 순서, `parentIndex`와 `depth`
- 짜임 키, 배치/의미 속성, part 토큰
- 줄/단어/글자/자모/그림 자소 index 속성과 기능성 style
- 깊이별 head/composite/split 노드 구조

`tests/static_html_parity.py`는 커밋된 케이스 전체에서 Python 구현과 런타임의
계산 스타일과 geometry를 비교한다. 길이·이동·경계 geometry 허용오차는
0.5px, matrix scale/shear는 0.01이다. 글꼴을 밝히지 않은 사례(`implicitFont`)는
원소 재료(ADR-027)라 획·마디 노드도 모으고, host `data-fy-face`·낱자 `data-fy-standalone`·
노드 `--fy-face-width`·획 `data-hoek*`·마디 `data-element`를 정체에 넣으며, 마디 변수
(`--fy-el-*`)는 이름·단위가 같고 수가 1e-4 안이어야 한다. 화소는 스모크
`test_sidecar_element_face_without_js[24·64]`(JS 끈 정적 출력 = 런타임 바탕 요소, `face="device"`는 다름)와
`test_sidecar_element_face_is_device_independent`(기기 한글 글꼴을 바꿔 끼워도 원소 출력은 같고 기기 출력은 달라짐 —
다른 한글 글꼴이 없으면 건너뜀)가 본다. 네 언어 원소 출력은 각 언어 시험이 `spec/element-layer.json`(1.2, 열쇠 477개)과 대조한다.

### 정적 결과와 브라우저 선택 비교

[조립 프리셋과 실제 나누기](docs/ARCHITECTURE/renderer-contracts.md#요청한-프리셋과-실제-나누기-읽기)를 확인할 때는 먼저 네 렌더러의 HTML을 파싱해 원문·노드 순서·속성·진단을 비교한다. 브라우저에서는 같은 요청을 직접 그린 결과와 정적 HTML을 넘겨받은 결과를 구분한다. 일반 `fragment`는 정적 화면의 나누기를 넘긴다. 0.1.8의 [`handoff` 조각](docs/ARCHITECTURE/renderer-contracts.md#브라우저에서-처음-고른-방식으로-그리기)은 같은 판과 같은 CSS에서 처음부터 웹에 준 나누기와 일치해야 한다. 정적 화면과 웹에서 그린 화면은 서로 다를 수 있다.

- ‘화 흙’에 글꼴 생략·`sebul`·`gothic`을 쓰고, 프리셋과 모음·받침 낱 깊이는 각각 생략하는 경우도 넣는다. `sebul`과 `jamo`에 모음만 `syllable`로 준 경우, 받침만 `whole`로 준 경우를 서로 비교한다.
- 글꼴 CSS가 먼저 온 경우와 나중에 온 경우에 페이지 프리셋도 인계 전후로 나눠 적용한다. 원문과 `fontInfo`, 머리·자모 수, 인라인 두 축, `refresh` 뒤의 결과를 함께 기록한다. `tests/test_runtime_hosts.py`에서 `-k 'static_choices or static_custom or static_takeover or static_handoff' -n 1`로 두 경로와 잘못된 표식, 먼저 쓴 인라인 값까지 확인한다.

### 브라우저 스모크

자소판과 내보내기는 편집 중인 문서와 옮긴 파일 양쪽에서 확인한다. 다음 명령은 [ADR-042](docs/ADR/ADR-042-resolved-materials.md)와 입력 전환에 관련된 검사만 고른다. 패키지 선언은 위의 npm 설치 검사에서 확인한다.

```sh
python -m pytest -q -n 1 tests/test_engine_runtime.py tests/test_engine_usage.py \
  tests/test_engine_export.py tests/test_jamo_sources_s456.py tests/test_studio_jamo_sources_s3.py \
  tests/test_studio_practical_use.py tests/test_studio_review.py tests/test_studio_package_export.py \
  tests/test_playwright_smoke.py tests/test_studio_s2_header.py tests/test_jamo_sources_s2.py \
  -k 'borrowed or s6_registered_revision or s6_live_sprite or use_mixed or use_reports_jamo or review_mixed_environment or names_the_applied_jamo_set or export_refusal_reachable_sources or cli_design_preserves or ime_attach_engines or font-export-refusals or export_refusals or (test_studio_s2_header and test_export)'
```

`tests/test_studio_practical_use.py`는 내려받은 HTML만 새 폴더에 두고 다른 파일과 네트워크를 차단한다. ㅁ을 숨기기 전후의 실제 그림과 대체 사유를 비교한다. `tests/test_engine_export.py`는 결과 TTF와 생성 가능한 WOFF를 다시 열어 PostScript 이름, 글자 좌표와 가로 폭을 확인한다. `tests/test_export_matches_screen.py`는 몇 글자를 화면과 파일로 그려 옮기지 않고 겹쳐 보고, 글자 폭·공백 폭·위아래 한계의 차이가 적어 둔 값 그대로인지 확인한다. `tests/test_studio_package_export.py`는 CLI에 디자인과 그림 세트를 함께 줬을 때의 파일 이름과 안내를 확인한다. `tests/test_engine_usage.py`는 지연·404·손상·재시도와 대체 집계, `tests/test_engine_runtime.py`는 순서가 바뀐 응답과 해제·재연결을 확인한다.

`tests/test_playwright_smoke.py`가 런타임과 데모 화면을 실브라우저로 확인한다. 기본은 server 모드이고, file:// 길이 따로 있는 검사만
file 모드도 돈다(아래 '모드').
글꼴 작업실 흐름(`assert_font_studio`, `assert_font_studio_material`, `assert_font_studio_globals`)도 여기서 돌며,
결과 CSS를 글꼴 계약 v2 검사로 확인한다.

라이브러리 수명과 입력 회귀 시험은 브라우저 스모크에 함께 들어간다. `tests/test_runtime_options_review.py`는 재연결한 요소의 자모 경로, 재사용한 CSS 링크의 소속·주소·용도와 Promise 완료, 자소판 교체 후 실제 그림 주소의 해제를 확인한다. 엔진이 같은 CSS를 메모리에서 쓸 수 있으므로 요청 횟수 대신 교체된 링크와 적용 결과를 본다. `tests/test_fx_lifecycle.py`는 세 엔진에서 움직임 줄이기 전환, 그림자 트리 이동·제거, 확정 글자의 삭제를 검사한다. `tests/test_framework_hosts.py`는 프레임워크가 바탕 요소에 부르는 DOM 연산(글·`style`·`class` 바꾸기, 열쇠로 옮기기, 떼었다 붙이기, 화면 통째 바꾸기, 겹친 바탕 요소)을 세 엔진에서 흉내 낸다. `tests/test_page_loading.py`는 세 엔진에서 한 줄 설치가 CSS를 기다리는 동안과 받지 못했을 때의 화면, 코어 CSS를 빠뜨린 쪽의 경고, Trusted Types를 거는 쪽의 스크립트 받기를 검사한다. `tests/test_page_output.py`는 세 엔진에서 고른 글을 끌어 놓을 때 실리는 글과 Firefox 인쇄에서 필터를 떼는 규칙과 필터로만 보이던 꾸밈을 어둡게 칠하는 규칙(자모마다 흰 종이와의 대비), 인쇄에서 아직 나타나지 않은 글자가 온전한지를 검사한다(PDF 그림은 자동으로 견주지 않는다). `tests/test_runtime_cost.py`는 세 엔진에서 한 글자만 고치거나 이전 문장으로 돌아왔을 때 미리 맞춘 획을 다시 쓰지 않는지, 글을 비우거나 자모 배율을 바꾼 뒤에는 새 값을 따르는지, 고친 나무가 새로 그린 나무와 같은지, 되풀이하는 움직임(cycle·shine)이 화면 밖에서만 쉬고 박자를 지키는지, `transition: all`이 걸린 글의 획이 끝난 뒤의 굵기에 맞는지 본다. `tests/test_studio_s0_sheet_review.py`는 부분 누락 보고를 실제 글꼴 부품과 비교한다. `tests/test_studio_composition.py`는 지원표 갱신·닫기에서 렌더 횟수와 임시 디자인 정리를 검사한다. 강제 메모리 회수와 경과 시간은 관찰용으로만 쓴다.

`tests/test_ink_guards.py`는 화면 회귀의 장면과 한도(글자 그림 0.05%, 작업실 화면 0.5%)가 놓치는 글자 고장을 좁게 본다. 그림 자소판(`sprite-system`과 그 파생 글꼴)의 모든 행에서
ㅌ·ㅋ·ㅑ·ㅕ·ㅛ·ㅠ에 ㄷ·ㄱ·ㅏ·ㅓ·ㅗ·ㅜ에는 없는 획이 있는지, `sebul`·`gothic`·`jikgyeol`의 받침 없는 ㅗ·ㅛ 꼭지가 초성 밑에서 보이는지 잰다.
작은 크기에서 그림을 바꾸는 자소판(장식을 뺀 그림이 따로 있거나 굵기·질감이 달라진다)은 칸 100px과 20px의 그림을 모두 잰다.
ㅈ·ㅊ, ㅇ·ㅎ처럼 획을 더하면 상자가 함께 달라지는 짝은 재지 않는다. 그 짝은 오독 감사와 헷갈리는 짝 감사의 보고를 본다.
인쇄(배경 그래픽 끔)와 강제 색에서 글자가 남는지는 탐침 `matrix-20`·`api-39`·`matrix-21`의 판정을 그대로 불러 쓴다.

작업실 검사는 기본 제공 글꼴의 튜닝값에 묶이지 않도록 고정 fixture 글꼴(`tests/fixtures/studio/studio-fixture.css`)로
돌고, 고정 sleep 대신 `FontStudio.settled()`를 기다린다. `assert_font_studio_checks_and_save`는 작업실의
음절 안 잉크 겹침 판정(canvas 다시 그리기)을 같은 세션·같은 페이지에서 감사와 같은 스크린샷 방식으로 잰
참조값과 ±6%p 안에서 대조하고(플랫폼 상수 없음), 모의 `showSaveFilePicker`로 첫 저장만 파일을 고르고
다음 저장은 같은 핸들을 덮어쓰며 이 글꼴로 새 글꼴을 시작한(`data-studio-rename`) 뒤에는 새 파일을 고르는지 확인한다.
`assert_font_studio_lint`는 작업실이 같은 검사기(`authoring/font-kku-lint.js`)를 불러오기·편집·저장·내보내기 때 돌리는지 본다:
계약을 깨는 편집이 경고 목록에 코드·줄과 함께 뜨고, 저장·내보내기는 막지 않되 경고하며, 작업실과
`check_css_contract.js`의 판정 코드가 같다.
`assert_font_studio_material_tools`는 옛 Sprite Editor 페이지에서 옮긴 재료 탭 기능(사각형·직선, 동작 단위 되돌리기·다시하기와 자소판 작업
한 단계, 채움 현황, 래스터 품질 → `--fy-sprite-rendering`/`image-rendering`과 CSS 되돌리기 동기화, 미리보기·내보내기 칸 크기,
1x·2x·3x 세트의 이름·크기·`image-set` CSS와 blob 미리보기, 작은 글씨 사전 설정, 페이지 전용 광학 보정, CSS·광학 CSS 복사)을,
`assert_font_studio_entry`는 기기 글꼴 재료를 쓰는 글꼴에서 자소판 대신 시작 안내가 보이고 `hidden` 요소가 화면에 남지 않는지,
안내 버튼과 `#studio-material` 입구가 자소판으로 데려가는지 본다.
소개·사례·글꼴 페이지와 웹 앱(전광판·메모장)의 화면 시험은 2026-10-16에 사이트 저장소로 옮겼다([ADR-029](docs/ADR/ADR-029-library-authoring-and-site.md)).
여기에는 라이브러리와 작업실 시험만 있다.
`assert_font_studio_design`은 디자인 패널(설계 v1.2 §13)을 본다: 맨 주소의 첫 화면이 세벌식 기본 디자인이고 초안을 쓰지 않는지,
비교 칸이 초성 ㄱ·중성 ㅏ를 한 가지 자리로 재는지, 재료를 바꿔도 배치가 그대로인지, 네모꼴에서 규칙 목록(문맥 규칙 탭을 합침, S5-B)이 보이는지,
문맥 규칙이 있는 디자인을 고정 배치로 바꾸면 충돌을 보이고 고를 때까지 적용하지 않는지, 등록 실패 때 마지막 정상 디자인을 두는지,
고정 배치 도장 노드의 글꼴 CSS 편집을 받지 않는지, 디자인 JSON 저장·1.1 디자인 열기(배치를 끼워 넣지 않음)·초안 복원,
그림 자소 글꼴을 "받지 않음"으로 보이는지.
작업실 F 묶음(계획 F)의 스모크는 `tests/studio_f/smoke_*.py`에 둔다 — `studio_f_checks()`가 맨 위 `assert_*`를 찾아 `run_check`의
`assert_font_studio_f`와 pytest `test_font_studio_f_surface[<이름>]`에 올리므로 공유 파일을 고치지 않고, 등록 드리프트 검사도 그대로다.
F0의 `assert_studio_f_foundation`은 편집 창구를 본다: 붙인 칸이 없으면 탭이 없고 초안·기록을 쓰지 않는지, `edit`이 이름 붙은 기록 한 줄과
되돌리기·다시·`change` 사건을 남기는지, 검사에 걸린 `edit`이 오류를 모두 돌려주고 기록하지 않으며 마지막 정상 디자인을 두는지,
참가자 상태가 되돌리기와 프로젝트에 실리고 프로젝트를 열면 디자인보다 먼저 들어가는지, `lease`·`begin`(미리보기만 → 한 줄 / 취소),
`addBusy`가 `settled()`를 붙드는지, 탭 껍데기가 재료에 따라 칸을 가리는지, 그림 자소 글꼴의 `DESIGN_UNSUPPORTED_FONT`와 `status` 사건.
뒤 묶음의 스모크(모두 페이지 오류·`[hidden]` 새는 것 없음): `assert_studio_f_provenance`(다섯 답, 미리보기 모든 노드에서 `provenance.check()` 빈 것),
`assert_studio_f_recipes`(ㅎ 후보·고르기·되돌리기, 글꼴 두 개의 ㅃ 조각 binding 잎, 잠금이 섞기를 막음, 막힌 원본 후보, 임시 이름 돌려줌),
`assert_studio_f_draw`(실제 마우스 선 하나 = 기록 한 줄, 원형 8 단계·제안·자모 칸, SVG 가져오기 허용 목록, 칸 지우기 영향·되돌리기, 초안 복원 때 세트가 먼저),
`assert_studio_f_draw_detach`(ㅋ 떼기 전·후 잉크 IoU ≥ 0.85 — 런타임 `--fy-el-*` 꼴이 바뀌면 여기서 걸린다, 뗀 뒤 ㄱ을 고쳐도 ㅋ 그대로),
`assert_studio_f_palette`(카드 identity·측정, 매트릭스 19 × 3, 고르기·잠금·같은 씨앗 같은 JSON, 빼기 영향 확인), `assert_studio_f_bundle`(저장 파일 내용,
새 문맥에서 열면 기록이 저장 전과 같음, 해로운 묶음은 아무것도 바꾸지 않음), `assert_studio_f_history`(기록 칸·건너뛰기, 실패한 편집은 기록 없음, 영향 대화상자
취소·적용, JSON 적용의 알림). 글꼴 재료 검사는 macOS 글꼴(Apple SD Gothic Neo)에 기댄다.

`assert_face_svg_stroke`(스모크 `face-svg-stroke`)는 SVG 재료(ADR-024 §4)의 그림 획이 화면에서 바탕 요소의 `--fy-el-w` × 노드의 밀도
굵기 계수 k인지 그림마다 축별로 잰다(화면 획 / k·`--fy-el-w`가 0.97–1.03, 촘촘한 받침이 실제로 가늘어졌는지도) — 세벌식·옛 배치(`font="sebul"`)의 `pilgi-box`·`dunggeun-box` 겹받침·홑받침 대조 음절과
원소 미리보기(`@line`·`@ring`, gothic의 흐·흙·읊·훅 포함). 그림 `<svg>`가 노드 배율을 되돌리지 않으면 겹받침 1.61·받침 0.71로 실패한다.
이 비율은 그림의 화면 배율에서 계산하므로 엔진의 `non-scaling-stroke` 해석을 전제한다. 그래서 화소로도 본다(`svg_stroke_pixel_ratios`):
그림 하나만 보이게 찍은 잉크 합 ÷ 같은 그림을 변환 없는 `<svg>`에 같은 화면 상자·`--fy-el-w` 획으로 그려 찍은 잉크 합이 0.95–1.05다
(필기 세벌식·둥근 `font="sebul"`의 ㄳ·ㄺ·ㅏ·ㅣ — 되돌림을 빼면 1.52–1.60·0.81–0.89). Playwright Firefox가 설치돼 있으면
(`.venv/bin/python -m playwright install firefox`) `test_face_svg_stroke_firefox`가 같은 검사를 Firefox로 돌고, 없으면 건너뛴다 —
기본 스모크는 Chromium 하나다. 2026-10-12 Firefox 151(Playwright firefox-1532)에서 Chromium·WebKit과 같았다.
고리 그림은 화면 상자가 고리 마디 상자에서 굵기의 절반씩 안쪽(고리 중심선 상자, ±0.1px)이어야 한다 — 테두리 안쪽 상자를 기준으로 하면
기기 화소로 버린 테두리 굵기만큼(72px에서 한쪽 0.4–0.8px), 크기가 `auto`면 viewBox 비율로 커져 아래 ㅡ·ㅜ에 닿는다.

`assert_element_density`(스모크 `element-density`)는 밀도 굵기 계수(ADR-024 §3)를 그려진 DOM에서 다시 잰다. 세벌식·`font="sebul"`·
`font="gothic"`의 노드마다 마디의 인라인 자리와 노드 변환으로 같은 방향 평행 마디의 중심 간격 p를 셈해, k = 1이면 p ≥ 1.6t, k < 1이면
p < 1.6t이고 바닥(0.75)이 아니면 p ≥ 1.6·k·t(틈이 가늘어진 획의 0.6배 이상), 가로 마디의 화면 굵기가 k·t인지 본다. ㅎ·ㅊ 꼭지(점 획)는
평행 간격에서 빼고 꼭지 틈으로 세므로, 꼭지가 든 노드는 p가 넉넉해도 k < 1일 수 있다. 세벌식의 계수가 도장 값이고 받침 ㄹ·ㅀ은
가늘고 ㄷ은 1인지, ㅎ은 노드의 계수가 아니라 제 획만 가늘어(`ringPlans`) 세벌식에서 0.69배, 옛 배치에서 0.55배 아래로 내려가지 않는지, 24px와 48px에서 같은지(L21 — 옛 배치의 머리 음절은 2층 재귀가
화소로 재서 크기마다 자리가 조금 달라 뺀다), 선 그림 세트의 `stroke-width`가 k·t이고 칠 세트(붓)가 든 노드는 1인지도 본다.
계수를 끄면(바닥 1) 옛 배치 받침 ㄹ에서, 도장 값을 코어 CSS가 받지 않으면 세벌식 받침 ㄹ에서 실패한다.

`assert_element_cap_gap`(스모크 `element-cap-gap`)은 꼭지 틈(ADR-024 §3)을 그려진 화면 상자로 잰다. 세벌식·`font="sebul"`·
`font="gothic"` × 24·48px에서 하·호·화(머리)·홍·좋·낳·않·잃·차·초·최·몇·흥·항·놓·흙과 낱자 ㅎ·ㅊ의 꼭지와 가로획 사이가 0.6·k·t 이상(ㅊ의 계수가
바닥 0.75면 0.4·k·t 이상)이고, ㅎ의 가로획과 동그라미 사이가 0.3·k·t, 동그라미 속이 0.5·k·t 이상 열려 있으며, 틈 ÷ 글자 크기가 두 크기에서 같은지(L21) 본다.
ㅎ의 틈은 `ringPlans`가, ㅊ의 틈은 `dotShifts`가 연다. `dotShifts`를 끄면 세벌식 ‘차’의 ㅊ에서 틈이 0.51px라 실패한다. 바꾸기 전에는 세벌식 초성 ㅎ
−0.023em, 받침 ㅎ −0.019em, `font="sebul"` 홍 −0.032em으로 꼭지가 가로획에 붙었다.

`assert_selection_copy`(스모크 `selection-copy`, 고정 페이지 `tests/fixtures/selection/index.html`)는 고르기와 복사(ADR-003 보강
2026-10-13, ADR-025 §12)를 본다. 런타임이 그린 root마다 `data-fy-select="jamo"`·`aria-hidden`·고를 수 있음, 원문 거울은 `user-select: none`,
브라우저 자체 `::selection`은 root 안과 바탕 요소 자신 모두 투명한지(바탕 요소 쪽이 칠하면 WebKit에서 띠가 두 겹이 된다). 실제 마우스로 앞 글 첫 글자부터 글꼴 없는 바탕 요소(세벌식·원소)와 사이 글을 지나 `font="sebul"`의
괜(그 자리에 놓인 마지막 아닌 자모의 획)까지 끌면 앞 바탕 요소는 root `"all"`(안쪽 표시 없음), 뷁 `"all"`·빈칸·괜 `"part"`에 포인터 아래 자모까지만
표시되고 띠·자모 상자의 계산된 배경이 칠해지는지. 빛 칠 neon의 나의 첫 자모 위(포인터 아래 맨 위 노드가 그 자모인 곳)까지 끌면 빛 칠 노드가
숨겨져 있어도 빛 `"all"`·나 `"part"`에 첫 자모가 표시되는지(끄는 동안 런타임이 선택 끝을 포인터 아래 자모로 옮긴다). 실제 복사 단축키가 넣은 글이 `앞 글 한글 꽃밭 사이 글 뷁 괜`이고 HTML이 바탕 요소마다 고른 원문
한 줄(런타임 표면 없음), 복사 뒤 선택·root가 그대로, Chromium이면 시스템 클립보드(`navigator.clipboard.readText`)도 같은지. 이어서
\r\n·탭·NFD·\r 원문의 일부(`나\r\n다 한\t라`, `FontKku.sourceRange`의 위치까지), 빛 칠 neon의 자모 상자(`::after` 보임)와 `빛나`, SVG(pilgi-box)에서
꾸밈 방식 제목까지의 블록 줄바꿈, 그림자 트리 안 선택의 강조·복사(`림자`), 바탕 요소를 품은 선택을 둔 채 다시 그린 새 root의 강조, 끝이 바탕 요소 안인 선택을 둔 채
`refresh`해도 같은 자리가 남는지(`한글 꽃밭`, 글자 표시 `part·all·all·part`), 그림 위 두 번 누르기 = 낱말(`괜찮아`)·세 번 = 문단, 페이지가
`mousedown`을 막으면 두 번 눌러도 고르지 않는지, 조상이 `user-select: none`인 바탕 요소는 끌어도·전체 선택해도 고르지·복사하지 않는지, 전체 선택 + 복사의
깨끗한 글(`SELECTION_ALL_TEXT`), `contenteditable`에서 바탕 요소 중간부터 뒤 글까지 잘라내기(클립보드 `낼 글 남는`, 남은 원문 `잘라 `, 뒤 글 지움).
끌기는 정수 좌표로 누른다 — 소수 좌표로 누르면 헤드리스 Chromium이 고르기를 시작하지 않고 캐럿만 옮긴다. 강조는 `selectionchange` 뒤 다음 프레임이라
세 프레임 기다린다. Firefox·WebKit이 설치돼 있으면 `test_selection_copy_engines`가 같은 검사를 돈다(블록 사이 줄바꿈 수만 그 브라우저 직렬화대로 —
`same_page_text`). 범위 → 원문 대응 규칙(자모가 닿으면 음절 통째, 빈칸은 통째로 담길 때, 줄바꿈은 두 줄에 걸칠 때, CRLF·NFD·낱글자 글자 위치, root 뒤
원문 거울을 덮어도 거울 위치로 세지 않음)은 노드 시험(`tests/font_kku.test.js`의 `selection:` 셋, DOM 명세 경계점 비교를 흉내 낸 범위)이 본다.
`assert_design_selection`의 복사 사례(ㅃ 낱자·겹받침·머리 음절, 낱자 하나)는 복사 이벤트(`ClipboardEvent` + `DataTransfer`)로 원문을 본다.

0.1.3 준비 런타임 감사 스모크(2026-10-13, 모두 고치기 전 코드에서 실패하는 것을 확인했다):
`space-wrap`(`tests/fixtures/space-wrap`, `test_space_wrap_engines[firefox|webkit]`) — 7폭 × 꾸밈 5에서 줄 첫머리 들여쓰기·넘침 없음, 가운데(±0.75px)·오른쪽·양쪽 정렬, 칸 1·2개·nbsp·탭 폭, 맨 앞 빈칸 폭 유지, 고르기가 줄바꿈을 바꾸지 않음, 고른 칸의 글자 높이 띠.
`sprite-mask-seams`(`tests/fixtures/sprite-mask-seams`, DSF 1·2, `test_sprite_mask_seams_engines`) — 칸 가운데 점만 찍은 자소판을 마스크 칠·보통 칠로 그려 노드 가장자리 1px 띠의 가장 어두운 화소가 같아야 한다(옛 CSS WebKit 27–66 대 0).
`layout-readability` — 세벌식 ㅗ·ㅜ 꼭지·다리 ≥ 0.14em, 세벌식·sebul·malang 원소 ㄲ·ㄸ·ㅃ·ᆩ 낱자 틈 ≥ 0.03em(ㅃ 0.02), 기기 재료 쌍자음 획 넓힘 줄임, `--fy-element-width: 0.13em`의 '를' 틈 ≥ 0.3t와 인라인 밀도, 옛 sebul ㅞ 머리 0.82(sebul 기기·neon), `butgeul-box` 낱자 `@solo` 늘이기 0.85–1.2(하위 검사 14개 모두 0.1.2에서 실패).
`look-paint`(Chromium server — `both`면 file도, `test_look_paint_engines[firefox|webkit]`는 server) — 과의 머리 모음 = 고의 ㅗ 색, neon + 다른 꾸밈의 빛 없음, 벡터 칸 글자 획 0, 그림 자소 외곽선의 테·옅은 속(옅은 화소 ≥ 4배), 도면 비한글 선, 16·24px 테 × 노드 배율 ≥ 0.98px와 진한 잉크 비 ≥ 0.35, 꾸러미 글꼴 + 칸 계약 세트의 그린 칠.
`sprite-jamo-gaps` — 노드마다 따로 찍은 잉크로 그림 자소 9종 놓·좋·뭏·읗의 받침 ㅎ 틈 ≥ 0.01em, 꽤·꽥·꽹(그림 자소)·꽤·꿰·꽥·꿴(gothic 원소·기기·dunggeun-box)의 ㄲ → ㅐ·ㅔ 기둥 틈 ≥ 0.01em.
`sprite-sheet-engines`(`test_sprite_sheet_engines[firefox|webkit]`, WebKit file://에서는 crayon을 건너뛴다) — chalk·crayon·dojang·jasu 24/48/96/160px 잉크, pixel 16px와 64px를 ¼로 줄인 꼴의 차 ≤ 0.42.
`motion-materials`(`test_motion_materials_engines[firefox|webkit]`) — 기본·sebul·neon·pilgi·벡터 세트·pilgi-box의 shine 화소 변화 ≥ 1%, 움직임 줄이기에서 도는 움직임 0·획순 그리기 획 다 보임·칠 그대로, 문서 끝과 스크롤 없는 상자의 scroll-assemble이 끝에서 모임(animation-timeline이 없는 Firefox는 건너뜀).
`font-export-refusals`(faces.html, server는 필요할 때 받는 chalk와 NFD) — 원소·SVG·기기 재료, 오타 글꼴, 없는 세트, 빈 자소판, 한글 없는 `text`의 거절 코드, 디자인 이름 `design`(그림 세트·원소 디자인은 두 글자 글꼴, 글꼴 디자인은 기기 글꼴 거절, 등록하지 않은 이름·그림 자소 글꼴은 `EXPORT_DESIGN_UNSUPPORTED`와 `designStatus`). `test_ime_attach_engines[browser|firefox|webkit]`(set_content) — email·number 거절, 거절된 칸의 기본 입력, text → email 바뀜, `dkssud` → 안녕과 표시된 `input` 6번, 되돌리기·다시 하기.
그 밖에 `selection-copy`는 꾸밈 방식 h2를 왼끝에서 오른끝 +30px까지 끌기(Firefox 마지막 음절), `runtime-lifecycle`은 묶음당 선택 읽기 ≤ 1(바탕 요소 40개)과 그림자 트리 코어 CSS 링크·iframe 경고 한 번, `font-studio-material-tools`는 빈 자소판 내보내기 `EXPORT_NO_GLYPHS`, `element-density`는 계수 0.5–1(0.75 밑은 틈 ≥ 0.3t)을 본다.

스모크 검사 목록은 `tests/playwright_smoke.py`의 `SMOKE_SURFACES` 하나다. 명령줄(`--mode both`)과 pytest가 이 목록을 함께 쓴다.
`test_smoke_registration_in_sync`(AST, 브라우저 없음)가 최상위 `assert_*` 화면 검사가 빠짐없이 올랐는지 본다. 새
`assert_*` 검사를 추가하면 여기에 한 줄을 더한다. 다른 `assert_*`만 부르는 도우미는 예외다.

**모드.** 기본 스모크는 server 모드만 돈다. file:// 길이 따로 있는 검사만 늘 두 모드를 돈다(`FILE_DIFFERS`:
`assert_font_studio_material`, `assert_runtime_lifecycle`, `assert_font_export_refusals`). 나머지는 두 모드에서 같은 코드를 두 번 돌 뿐이었다. `FONT_KKU_SMOKE_MODES=both`면 모든 검사를
두 모드로 돈다. `npm run verify:release`가 이 값을 준다. 시험 id는 그대로다(`server-…`, 남긴 것은 `file-…`).
`verify`의 스모크 단계는 `--durations=15`로 느린 검사 15개를 함께 보인다.
`test_smoke_registration_in_sync`가 `FILE_DIFFERS`를 검사 안의 file 갈림 줄(`label == "server"`, `location.protocol`,
`url.startswith("file:")`)과 맞춰 본다. WebKit과 함께 묻는 줄은 그 엔진에서만 갈리므로 세지 않는다.

file 모드의 Chromium은 `--allow-file-access-from-files`로 뜬다. 그래서 실제 file:// 제약을 보지 못한다.
`test_real_file_url_without_flag`가 그 깃발 없이 띄워 문서가 말한 것을 본다: CSS 획 글꼴(바탕 요소·`sebul`)이 그려지고,
`font-kku.mjs`(module script)는 막힌다.
깃발 없는 Chromium은 file:// 자소판 가운데 배경 칠(chalk 등)은 그리고 마스크 칠(crayon·pilgi·dunggeun·butgeul)은 그리지 않는다 — 마스크 그림은 CORS로 받는데 file://에는 출처가 없다(WebKit도 같고 Firefox는 그린다). 엔진 제약이라 이 시험은 자소판을 단언하지 않는다.

**엔진.** Firefox·WebKit이 없으면 엔진 검사(`test_*_engines`, `test_face_svg_stroke_firefox`)는 건너뛴다.
`FONT_KKU_REQUIRE_ENGINES=1`이면 건너뛰지 않고 설치 안내와 함께 실패한다. 엔진을 제 변수로 고르는 시험
(`FONT_KKU_DEVICE_ENGINES`·`FONT_KKU_RUNTIME_ENGINES`·`FONT_KKU_READING_ENGINES`, 쉼표 목록)은 값이 없으면 Chromium만 돈다.
공개 층이 셋 모두에 세 엔진을 준다. 그런 변수를 더하면 `scripts/verify.py`의 `RELEASE_SMOKE_ENV`에도 넣는다. 엔진 검사는 `engine_params`(매개변수)와
`run_engine`(몸통)을 함께 쓴다. 모드는 다른 검사와 같다(기본 server).

**실제 프레임워크.** `tests/test_framework_builds.py`는 React·Preact·Vue·Svelte·Solid·Lit를 `tests/fixtures/frameworks/package.json`의
판으로 임시 폴더에 설치하고, 안내하는 작성법이 세 엔진에서 되는지 본다. npm을 쓰므로 공개 층에서만 돌고, 설치하지 못하면 까닭과 함께
건너뛴다. 이름에 `KNOWN`이 든 시험은 아직 받지 않는 작성법의 지금 모습이다. 떨어지면 동작이 바뀐 것이니 안내와 기대값을 함께 고친다.

```bash
FONT_KKU_REAL_FRAMEWORKS=1 .venv/bin/python -m pytest tests/test_framework_builds.py -q -n 1 -k 'documented_patterns or lifecycle_1_patterns'
```

**느린 기기 흉내.** `FONT_KKU_SMOKE_CPU_THROTTLE=N`이면 스모크가 여는 모든 Chromium 페이지에 CDP
`Emulation.setCPUThrottlingRate(N)`을 건다(새 창·새 문맥·팝업 포함, 페이지를 옮겨도 남는다). 기계에 부하를 주지 않고 부하에 약한
검사를 재현한다. 렌더러 주 스레드만 늦춘다. 정적 서버·pytest·합성기는 그대로라, 병렬 부하에서만 나는 실패는 재현되지 않을 수 있다.

```bash
FONT_KKU_JOBS=1 FONT_KKU_SMOKE_CPU_THROTTLE=4 .venv/bin/python -m pytest tests/test_playwright_smoke.py -q -k "server-look-paint"
```

**검사를 쓸 때.** 고정 sleep 뒤 한 번 읽지 않는다. 늦게 서는 상태는 `poll(page, js, ok)`로 기다린다. 조건이 설 때까지 다시 읽고,
끝내 안 서면 마지막 값으로 실패한다. `wait_for_function`도 된다. 다만 조건에 `async` 함수를 주지 않는다. 돌려준 Promise를 참으로
읽어 기다리지 않고 통과한다(2026-12-26, 시험 세 자리가 아무것도 재지 않고 있었다). 클립보드나 IndexedDB처럼 기다려 읽는 값은
`page.evaluate`를 되풀이한다. 요청이 끝나기를 기다릴 때는 `networkidle` 대신 `tests/page_requests.py`를 쓴다. '없어야 한다'는
검사(오류 없음, 움직임 없음)는 기다려서 통과시키지 않는다. `settle(page, ms)`(화면이 두 번 그려진 뒤 ms)로 기다린 뒤 한 번 읽는다.

#### 알려진 간헐 실패

실패를 '원래 있던 간헐 실패(pre-existing flaky)'로 넘기려면, 기준 커밋에서 같은 시험 id를 CPU 늦춤으로 재현하고 그 횟수(n/m)를
적는다. 재현하지 못하면 간헐 실패로 보고하지 않는다. 고칠 실패로 다루거나 '재현 못 함'으로 적고 원인을 찾는다.
재현했거나 본 간헐 실패는 아래 표에 적는다. 상태 기다리기로 고치면 '고침'과 날짜를 적는다.

| 시험 id | 증상 | 재현 조건 | 상태 |
|---|---|---|---|
| `test_a_font_stylesheet_that_waited_for_the_core_fits_each_host_once` | 기본 스타일시트가 뒤늦게 도착해 기존 바탕 요소의 자모를 세 번, 새 요소는 두 번 읽었다. | 2026-12-26 일상 검증에서 한 번. 기본 스타일시트를 3.10~3.29초 붙들어 세 번 모두 재현했다. | 고침(2026-12-26). 브라우저 시계로 3초 전과 후를 나눠 시험하고 기본 스타일시트를 받은 뒤 다시 맞췄다는 `restyle` 알림을 기다린다. |
| `tests/font_kku.test.js` 'CLI exits quietly when the reader closes the pipe early (EPIPE)' | `Error: write ENOTCONN` 스택이 stderr에 나오고 종료 코드 1 | 2026-11-14 일상 verify의 Node tests에서 1번(앞뒤 실행은 통과). 터미널 명령을 Node로 띄워 첫 조각만 읽고 닫기를 되풀이하면 유휴 0/60, 병렬 10에서 8/200, 병렬 24에서 7/300 — `bin/font-kku-text.js`는 그때 master와 같은 파일이었다 | 고침 2026-11-14. 시험이 아니라 명령의 결함이었다 — Node가 띄운 자식의 표준 출력은 소켓이라 읽는 쪽이 먼저 닫으면 `EPIPE` 대신 `ENOTCONN`(·`ECONNRESET`)이 올 수 있다. 셋 모두 조용히 끝낸다. 고친 뒤 병렬 10에서 0/300, 병렬 24에서 0/400 |
| `test_font_studio_f_surface[server-assert_studio_f_draw_detach]` | IoU 0.069 | 병렬 부하에서 기준 3번 중 1번. CPU 늦춤 4·8로 재현 못 함 | 고침(추정) 2026-10-13. 무대 코어 CSS가 4초 안에 안 와도 찍었다. 이제 안 오면 '코어 CSS 없음'으로 실패한다. 그 뒤 통합 일상 verify(`-n 4`, load 약 4)에서 IoU 0.000이 한 번 났다(뗀 뒤 사진에 잉크 없음, 혼자·CPU 늦춤 4·6으로 8/8 통과) — 뗀 뒤 사진은 IoU가 설 때까지 8초 동안 다시 찍는다 |
| `test_font_studio_f_surface[server-assert_studio_f_draw_detach]` 또는 사이트 저장소로 옮긴 fonts-themes·effects 중 하나 | `Page.wait_for_function: Timeout 30000ms exceeded` | 고친 뒤 CPU 늦춤 4 묶음 16번 중 1번(다른 에이전트 부하가 있던 때). 시험 id를 남기지 못했다 | 열림. 다시 나면 `--tb=short` 출력으로 id를 적는다 |
| 여러 시험(작업실·런타임, 일꾼마다 무작위) | 쪽 오류 `net::ERR_CONNECTION_RESET`, `FontKku is not defined`, `Page.wait_for_function: Timeout` | 2026-11-14 일상 verify(`-n 4`)에서 13개. macOS 27.2.1(2026-11-10) 뒤 파이썬 정적 서버의 연결 대기열(기본 5)을 넘친 연결이 끊긴다 — 기준 트리로도 재현 | 고침 2026-11-14. 시험·도구의 서버는 `tests/local_server.py`의 `LocalHTTPServer`(대기열 128)를 쓴다. 고친 뒤 같은 명령 680 통과. 노트 |
| `test_selection_copy_engines[server-firefox]` | `server: a host refreshed while selected should be highlighted again [True, None, 'all']` — 고른 채 다시 그린 바탕 요소의 강조가 늦게 돌아옴 | 2026-10-18 일상 verify(S3 통합 `e728d01`, `-n 10`)에서 1번. 혼자 4/4, 병렬 스모크 부하(load 약 6) 아래 8/8 통과(재현 못 함). 그 변경은 런타임 고르기·복사를 건드리지 않았다. 2026-10-20 일상 verify(`-n 10`)에서 또 1번 — 다시 그리기 전 값이 None이었다(다시 그린 뒤는 all) | 고침 2026-10-20. 다시 그리기 전 강조가 아직 서지 않았다 — Firefox의 selectionchange가 부하에서 세 프레임보다 늦게 와 거울이 돌지 않았다. 고정 세 프레임 대신 강조가 설 때까지(2초) 기다린다. 고친 뒤 브라우저 단계 `-n 10` 332/332 |
| `test_ime_attach_engines[webkit]` | `webkit: Cmd/Ctrl+Z should undo IME-typed Hangul ['ㅇ', '']` — 첫 되돌리기가 첫 키만 따로 남겼다 | 2026-10-18 일상 verify(`e936348`, `-n 10`)에서 1번. 혼자 4/4, 병렬 스모크 부하(load 약 8) 아래 8/8 통과. 같은 날 짓는 방식 통합(`c1a0735`)의 브라우저 단계 `-n 10`에서 2/2(첫 되돌리기 뒤 `['안', '']`), **기준 master `b2252d6`에서도 같은 단계 `-n 10` 2번 중 1번 재현** — 원래 있던 간헐 실패. 혼자는 늘 통과 | 고침(시험, 2026-10-20 — 병합 때 묻는 관문 완화). WebKit은 이어 친 글을 키 사이 시간으로 묶어 되돌리니 묶음 크기를 보지 않고, 되돌릴 때마다 친 차례의 앞 상태로 돌아가 끝에 빈 칸인지 본다. Chromium·Firefox는 그대로 키 하나씩 |
| `test_runtime_lifecycle_contract[file]` | `shadow root font resolution mismatch … 'loadFont': False` | 병렬 부하(load 약 20)의 묶음 실행에서 1번. 혼자·CPU 늦춤 4로 6/6 통과. 2026-10-14 `verify:release`(5fa07c7)에서 1번 — 기준 78fa3d6과 5fa07c7을 트리마다 4개씩 함께 CPU 늦춤 8(load 약 10)로 돌려 각 2/20 실패(같은 증상), 혼자 CPU 늦춤 4로 둘 다 8/8 통과 | 고침(2026-10-18). 시트 적용 뒤 load 사건 앞에 예약된 자동 다시 맞춤이 먼저 돌면 `refreshAll`이 빈 목록이었다. `loadFont`가 부른 뒤 바뀐 요소를 모두 돌려준다 — 두 모드 12번씩 통과 |

사이트 페이지 검사(`server-showcase`·`server-fonts-themes`·`server-effects`·`server-public-pages`)는 2026-10-16 사이트 원본 분리(ADR-029) 뒤 사이트 저장소로 옮겨 이 저장소 스모크에 없다. 2026-10-13에 고친 기록은 스모크 간헐 실패 노트에 있다.

### 선택한 원문과 붙여넣기

기존 `assert_selection_copy`를 실행한 뒤 아래 경계도 따로 확인한다. 2026-12-27에 재현한 사례로, `tests/test_selection_runtime.py`가 세 엔진에서 경계·서식·분절기 교체·다시 그리기와 CSS 진단을 검사한다. 실제 단축키를 쓴 뒤 붙인 결과도 아래처럼 확인한다.

1. 일반 문서와 같은 그림자 루트의 두 바탕 요소에 ‘봄여름’·‘가나다’를 넣고 사이에 평문 ‘ 사이 ’를 둔다. ‘여름 사이 가나’만 양방향으로 끌어 복사한다. 한 요소 안의 부분 선택도 대조한다.
2. 다른 문서의 빈 `textarea`와 서식 있는 `contenteditable`에 실제 붙여넣는다. 앞의 ‘봄’이 들어오거나 끝의 ‘가나’가 빠지지 않는지 본다. `copy` 때의 `text/plain`·`text/html`과 붙여넣은 뒤의 실제 글을 모두 기록한다.
3. 원문 사본을 둔 시험용 편집 칸에서, 런타임을 읽기 전부터 `Intl.Segmenter`가 있는 문서와 없는 문서를 따로 연다. `가\u1102\u1161다`의 ‘나’만 자른다. 원문상 UTF-16 범위는 [1, 3)이고 결과는 ‘가다’여야 한다. 분해된 문자가 선택 앞에만 있는 경우와 `가\u1102\u1161도\u0344라`처럼 앞뒤 길이 변화가 상쇄되는 경우도 넣는다. 범위를 확정할 수 없다면 선택 밖을 지우지 않는지 확인한다. 옛한글 `ᄒᆞᆫ`, 완성 음절과 옛받침 `가ᇫ`, 반각 가나 `ｶﾞ`는 양 끝의 한 칸만 고르면 복사만 하고 전부 고르면 잘라내야 한다.
4. 그림자 루트에서 선택한 제목 사이에 링크, 앞뒤 공백과 줄바꿈, `user-select: none`인 제목을 섞는다. 서식에서 링크가 남고 숨긴 글은 두 형식 모두에 빠지는지 확인한다. 삭제 대상에 편집할 수 없는 제목이 섞이면 중간만 지우지 않는다. 클립보드에 쓸 수 없는 경우도 검사한다.
5. `text` 속성이 있는 전용 태그의 일부를 잘라내고 다시 그린다. 속성과 원문, 낭독용 원문이 일치해야 한다. 같은 음절 안에서 조각을 고르고 짓는 방식을 바꿔 원문 범위와 방향이 유지되는지 확인한다.
6. [입력 칸과 제목](README.md#입력으로-제목-바꾸기)을 분리한 예제에서 미리 넣은 `가\u1102\u1161다`의 ‘나’를 자르고 실행 취소와 다시 실행을 차례로 누른다. 입력 칸·탭 제목·원문 속성·낭독용 원문이 맞아야 한다. `tests/test_package_examples.py`의 `test_title_input_keeps_native_history`가 세 엔진에서 검사한다. [그린 제목에서 직접 자르는 경우](docs/ARCHITECTURE/text-segmentation-model.md#편집-영역에서-주의할-경우)와 구분한다.
7. 편집 칸에 제목 하나만 둔다. 제목 전체를 잘라 빈 칸인지 보고 실행 취소와 다시 실행으로 제목과 편집 가능 여부를 대조한다. 제목 옆에 평문이나 또 다른 제목을 둔 경우, 제목 그 자체가 편집 칸인 경우도 본다. 마지막 경우에는 빈 제목 안에 커서가 남아야 한다.
8. 같은 문서의 다른 구역에 제목을 여러 개 둔다. 폼에 `contains`라는 이름의 입력 칸을 두고 두 제목의 가운데를 가로질러 거꾸로 고른다. `test_selection_ignores_unrelated_titles_but_keeps_both_ends`는 두 클립보드 형식의 글이 맞고 다른 구역에서 `comparePoint`·`intersectsNode`를 호출하지 않는지 검사한다.

`tests/test_runtime_hosts.py`의 `static_handoff`는 CSS를 먼저·나중에 연결해 `fragment`의 실제 나누기, `handoff`의 원래 인자와 페이지 CSS, 모르는 표식과 다시 그리기를 대조한다. `manual_upgrade`는 바깥 정적 제목의 자식 노드가 그대로 남는지 본다. 제작 모듈은 `tests/font_package.test.js`가 두 사본과 기존 전역을, `tests/test_page_loading.py`가 브라우저의 ESM 객체를 검사한다.

### 글자 측정 도구와 겹침 릴리스 관문

- 글꼴 파일 내보내기(ADR-015): `tests/font_kku_export.test.js`(외곽선 추적·잘림·TTF 표·체크섬·WOFF), `tests/test_font_export.py`(fontTools 읽기), 스모크(작업실 재료 탭 내보내기, 글꼴 시험대 도트 글꼴 11,223자 내려받기 — 서버 모드), 수동 전체 검증 `python scripts/export_font_file.py --font <id> --out tmp/x.ttf --woff2 tmp/x.woff2 --compare`(표본 음절 런타임 대비 잉크 IoU)
- 같은 브라우저와 같은 꾸러미로 독서 모임 책갈피의 웹 작품과 단독 사본에서 각각 문장판·전체판을 받아 비교한다. 다른 브라우저와 비교할 때는 설치 이름과 문자표의 코드 포인트, 글자별 진행 폭을 먼저 대조한 다음 실제 윤곽과 위아래 여백을 확인한다. [캔버스에서 딴 윤곽](docs/ARCHITECTURE/image-sprite-fonts.md)은 부품 수와 파일 크기가 달라질 수 있다.
- `tests/test_engine_export.py`의 `test_export_keeps_font_bytes_when_page_scrolls`는 맨 위와 세로·가로로 내린 자리, 묶음 사이에 스크롤한 경우의 TTF·WOFF와 보고서를 비교한다. `zoom`을 줄 때도 파일까지 일치해야 한다. 글꼴 시험대에서 픽셀 글꼴 전체판을 받을 때는 클릭부터 다운로드 시작까지 재고 파일 안의 문자 수도 확인한다. 페이지에 불러온 다른 글꼴의 수가 다르면 시간을 바로 비교하지 않는다. `test_page_layout_css_does_not_bend_the_file`은 `transform:scale()`을 준 뒤 내린 자리에서도 기존의 진행 폭과 윤곽 경계 허용 폭(1,000분의 1.2em)을 지킨다. `test_undisplayed_root_is_refused`는 스크롤한 뒤에도 숨은 표식을 거부하는지 본다.
- `tests/test_export_matches_screen.py`의 `vertical_overflow`는 세 브라우저에서 획을 위와 아래로 옮긴 뒤 TTF의 `glyf`, `hhea`, `usWin`을 보고서와 대조한다. 원상 복구하면 경고가 없어야 한다. `tests/test_studio_s2_header.py`에서는 내려받기를 유지하면서 두 저장 화면에서 해당 글자를 알려 주는지 확인한다.
- `tests/test_glyph_tools.py`: 모든 `scripts/glyph_*.py`의 import와 `--help`(새 도구 자동 포함),
  측정 하네스 안전장치(네트워크 글꼴 URL 금지, 고정 페이지 경로 금지, 캐시 누락·알 수 없는
  글꼴 실패, 레지스트리 기반 적합 변수), 순수 도우미, 겹침 정책 판정, 기계 슬롯(두 프로세스가 K=2를 나눠 씀, 끔·중첩·상한,
  못 쓰는 폴더), 캐시 폴더가 worktree에서 본 checkout을 가리킴, 측정 도구가 스모크 파일을 싣지 않고 스모크만 고쳐도 열쇠가 그대로임.
- `Overlap audit` 단계: `scripts/glyph_overlap_audit.py --policy tests/overlap-policy.json`이
  `spec/fonts.json`의 모든 글꼴을 그려 음절 안 노드 쌍의 잉크 교집합 / 작은 쪽 면적을 잰다.
  씨앗 반응 글꼴(ADR-016)은 정책 `seeds`의 씨앗마다(바탕 요소에 `seed` + `jamo-seeds`) 한 번씩 더 재서 쌍마다
  가장 큰 비율로 판정한다 — 6종 × 씨앗 4개라 이 단계가 수 분 늘어난다.
  정책의 `variations` 절(ADR-017)은 기하 변주 클래스(`kku-vary-tilt`·`kku-vary-bob`·`kku-vary-weight`·`kku-vary-width`, `font-kku-looks.css`)를 모두 함께 건
  채 씨앗마다 다시 잰다. 대상은 조합 체계의 글꼴(`spec/themes.json` `fonts`, starter 제외) 전부이고 판정은 그 글꼴 항목의
  임계·예외다. `scripts/glyph_overlap_audit.py`의 `_load_variations`는 `spec/themes.json`의 기하 변주 중 벡터 전용인 `materials: ["vector"]`를 제외한다. `kku-vary-hoek`의 이동·기울기는 이 감사로 확인할 수 없다. [기본 벡터 세트와 획 깊이](docs/ARCHITECTURE/animation-and-variation.md#조합)로 따로 그려 본다. 감사 대상 변주나 글꼴을 더할 때 `variations`도 고친다.
  표본은 정책의 `sample`이다: 기본 `full`(초성 19종 × 겹침이 잘 나는 모음·받침 계열 `family` 1,055자와 흔한
  완성형 2,350자의 합집합 2,844자), 출발용 뼈대 `sprite-example`만 사유와 함께 `gate`(51자). 씨앗·변주는 `family`로 잰다.
  일상 층(`npm run verify`, `--tier everyday`)은 표본을 `family`까지, 씨앗·변주 씨앗을 첫 하나로 줄이고 STALE 경고를 내지 않는다
  (재지 않은 음절의 예외는 판정할 수 없다) — 공개 층(`npm run verify:release`)이 정책 그대로 잰다.
  정책 파일은 글꼴별 `maxRatio`(기본 0.15)와 사유가 적힌 `(syllable, pair)` 예외, 예외별 상한
  `maxRatio`(더 나빠지면 실패)를 가진다. 정책에 없는 글꼴, 명세에 없는 정책 글꼴, 예외 밖의 새
  겹침, 예외 상한 초과가 실패다. 임계 아래로 내려온 예외는 `STALE`로 알려 주니 정책에서 지운다.
  측정은 darwin 실측으로 교정돼 있어(`platforms`) 다른 플랫폼에서는 verify가 사유와 함께
  SKIPPED로 기록한다.
- `Stroke audit (fixed layout, element|device)` 단계: `glyph_stroke_audit.py --font sebul --layout fixed --face …`가 세벌식의
  획 굵기를 잰다. 원소 재료는 굵기를 스스로 맞추고, 기기 글꼴 재료는 `spec/layout-profiles.json` 맞춤 규칙 `deviceStroke`의 굵기
  보정(도장마다 text-stroke, ㅡ·ㅣ는 그 방향 배율, ㅛ·ㅠ는 두 꼭지가 붙지 않는 `cap`)이 기준 안에 있는지 본다.
- `Stroke audit (svg <세트>)`·`Stroke audit (fixed layout, svg <세트>)` 단계(2026-10-12): 획 굵기 감사의 `--policy --jamo-set <세트>`가
  기기 글꼴 재료에 칸 계약 그림 세트를 걸어 SVG 재료(ADR-024)로 잰다. 기본 제공 세트 셋(`pilgi-box`·`dunggeun-box`·`butgeul-box`) × 두 배치라
  여섯 단계다. 옛 배치는 정책 `jamoSets` 항목의 글꼴로 재고(필기·둥근은 sebul·gothic, 붓은 sebul), `--layout fixed`는 세벌식(sebul)으로 잰다.
  판정은 세트 항목의 허용 폭·예외에 글꼴 항목의 `face: "svg"` 예외를 더한다. 세트 예외의 `layout`(legacy|fixed)은 그 배치에서만 쓴다.
  - 필기·둥근은 예외 없이 넘침 0이다. 그림 `<svg>`의 노드 배율 되돌림(코어 CSS)이 빠지면 여기서 걸린다(고치기 전 29·21·32·23).
  - 붓은 그림 자소 글꼴 butgeul과 같은 허용 폭 0.35다. 예외는 받침 ㅎ, 옛 배치의 가로모음 막대(ㅗ·ㅛ·ㅜ·ㅠ·ㅡ — ㅡ는 세벌 고정 revision 2의 긴 기둥 비로 누른 옛 배치 기둥이 가늘어져서)와 가로모음 위 ㄱ이다 —
    채운 붓은 한 그림이라 기본 배치에 맞춰 누른다. gothic은 재지 않는다(gothic 자리 기하를 채운 붓이 그대로 받아 0.35에서도 넘침 40).
  - 단계마다 세션 2–4개, 캐시 없이 약 6–7초다(여섯 단계 약 40초). 일상 층은 측정 캐시를 읽는다.
  - 겹침 감사의 `--jamo-set`은 개발용이다(verify 단계 아님, `--layout fixed`와 함께 쓸 수 있다, 측정 캐시 열쇠에 세트가 들어간다).
  - 그림 획 굵기 계약 자체는 스모크 `face-svg-stroke`가 본다.
- `Overlap audit (fixed layout, element|device)` 단계: `glyph_overlap_audit.py --font sebul --layout fixed --sample full`(일상 층은 `family`)이 글꼴을 밝히지 않은
  바탕 요소의 기본 배치(세벌식, ADR-028)를 원소·기기 글꼴 두 재료로 잰다. 정책 예외 없이 기본 임계 15%다 — 도장은 짜임·역할·자모마다
  하나라 특정 음절만 고칠 수 없고, 겹침은 `spec/layout-profiles.json`의 역할 상자·맞춤 규칙(프로파일 전체)으로 고친다. 도장을 다시 지을 때는
  `scripts/measure_layout_stamps.py --write`(역할 상자에서 짓는다. 브라우저는 필요 없고 Node가 있어야 한다 — 밀도 굵기 계수 같은
  런타임 셈은 `scripts/stamp_math.js`가 런타임 함수를 불러 낸다) 뒤 `node scripts/build_layout_profiles.js --write`,
  값이 바뀌면 프로파일 revision을 올린다(이전 revision 디자인을 받을지는 `accepts`). 붓 그림 세트(`butgeul-box`)는 직결식
  (`sebul-fixed-v1`) 도장 배율로 붓을 미리 누르므로 직결식 도장을 바꿨으면 `node scripts/build_jamo_svg.js --write`. 직결식(`jikgyeol`)의
  겹침은 정책 단계 `Overlap audit`가 잰다. 이어서 네 언어 미러·정적 자산·원소 획 정답·HTML 사례를 다시 낸다
  (`generate_sidecar_tables.js --write` → `sync_assets.py` → `record_element_layer.py --write` → `generate_html_cases.py`, ADR-026 §2).
  이 차례는 생성물 목록의 차례다 — `.venv/bin/python scripts/regen.py --write --only layout-stamps,layout-profiles,jamo-svg,sidecar-mirrors,asset-copies,element-layer,html-cases`
  (도장·원소 획 정답은 승인 항목이라 이름으로만). 빠진 단계는 빠른 층 `Generated outputs`(`python3 scripts/regen.py --check`)가 잡는다.

- `Legibility audit (fixed layout)` 단계(2026-10-13): `scripts/glyph_legibility_audit.py`가 기본 배치(세벌식)가 **읽히는 꼴**인지
  원소·기기 글꼴·SVG 그림(`pilgi-box`) 세 재료로 잰다 — 겹침·획 굵기 감사가 재지 않는 것이다(세벌 고정 revision 1은 두 감사를 넘고도
  받침이 떨어지고 줄이 부딪혀 읽히지 않았다, ADR-026). 표본 1,000자(11자 걸러) + 대표 음절 + 문장 음절을 100px로 하나씩 띄워 그리고
  역할마다 색(초성 빨강·중성 초록·종성 파랑)을 칠해 찍어, 음절마다 역할별 잉크 상자를 화소로 얻는다. 글자 칸·간격·빈칸 폭은 DOM에서 읽고
  40자 줄 격자·문장은 그 상자로 셈한다. 게이트: 칸 밖 잉크 ≤ 0.01em, 위아래 줄·이웃 글자 잉크 틈 ≥ 0.06em, 받침 위 틈 ≥ 0.03em,
  세로 모음 끝–받침 ≤ 0.08em, 초성 아래–받침 위 가운데값 ≤ 0.28em, 낱말 안 틈의 최대 < 낱말 사이의 최소. SVG 그림 세트는 획이 상자 밖으로
  조금 나와 틈 지표를 0.02em 덜 본다. 세 재료 약 30초, 기기 글꼴 재료를 darwin 글꼴로 재므로 획 감사와 같은 플랫폼 조건이다.
  `Legibility audit (jikgyeol)`은 직결식(`font="jikgyeol"`)을 원소 재료로 같은 게이트에 건다 — 고정 배치를 고르는 글꼴은 게이트,
  그 밖의 글꼴을 밝힌 네모꼴은 보고만 한다(2026-10-14).
  `--font sebul`처럼 글꼴을 밝히면 보고만 한다. 지표의 셈은 `tests/test_glyph_tools.py`가 브라우저 없이 본다(가짜 상자로 통과·실패).
  `--depth atomic|composite|syllable`은 고정 모양의 새 음절 나누기(ADR-030 §4)를 잰다 — 머리 노드는 두 획 묶음을 초성·중성 색으로 칠한다.
  겹침 감사(`--layout fixed` 또는 `--font jikgyeol`)와 획 굵기 감사(`--policy … --layout fixed`)도 같은 `--depth`를 받는다. 일상 단계에는 넣지 않았다 —
  새 나누기 값을 바꾸면 손으로 돈다(2026-10-17 측정은 노트).
- 검수 시트(게이트 아님): `scripts/review_sheets.py`가 첫 화면 제목(128px, 원소·글자 칸·기기·SVG·네온·스티커), 낱말(112·48px),
  문단(24·48px), 1,000자 격자, 확대 자모 칸(원소·기기), 낱자, 재료 셋, 작은 글씨(16·24px, 1x·2x), 꾸밈 여덟 가지와 음절 나누기(`splits` —
  합자 모음·겹받침 글자를 나누기 다섯 × 재료 셋, ADR-030 §4)를 그린다.
  `--before <checkout>`이면 그 checkout의 런타임으로 같은 시트를 그려 전·후를 나란히 붙인다. 배치·재료·꾸밈을 바꾸면 이 시트를 **눈으로 본다**
  (점검표 `skills/font-kku/references/legibility.md` §3.1).

### 기기 서체와 배치, 보정과 복원

기기 글꼴 비교실(저장소 전용 `scripts/device_fonts/README.md`) 하나로 같은 문장의 서체·배치를 바꿔 본 뒤, 공통 맞춤과 실험용 차이를 구분한다. [작업실](studio/README.md)의 미리보기·적용·직접 편집·저장·판을 찾지 못한 상태·이전 판에서 편집한 사본·웹용 HTML을 확인한다. 빠른 검증에는 자료 검사와 등록부, 실험 기록을 대조하는 Node 시험이 포함된다.

```sh
npm run verify:fast
.venv/bin/python -B -m pytest tests/test_playwright_smoke.py -n 1 -q -k 'server-jamo-corrections or server-fixed-layout or server-font-palette or server-font-export-refusals'
.venv/bin/python -B -m pytest tests/test_device_fonts_lab.py tests/test_studio_device.py -n 1 -q
FONT_KKU_DEVICE_ENGINES=chromium,firefox,webkit .venv/bin/python -B -m pytest tests/test_device_fit.py -n 1 -q
.venv/bin/python -B scripts/device_fonts/build.py --require-device --out tmp/device-study
.venv/bin/python -B scripts/audit_device_fit.py --fixture --engine chromium --engine firefox --engine webkit --out tmp/device-study/range.json
```

`--fixture`는 해당 기기에서 시험용으로만 구성한 입력으로 현대 한글을 검사한다. Apple SD Gothic Neo를 실제로 확인할 수 있는 환경에서 양성 시험을 한다. 로컬 요청을 거절한 환경에서 적용 수가 없으면 양성 사례로 세지 않는다. 사람이 채택한 판은 `--fixture` 대신 `--table 파일명 --size 검수크기`로 확인한다. 범위 밖 적용, 의도하지 않은 자모 변화, 미확인·대기, 원문 손실과 해제 후 남는 값을 따로 본다. 사람이 읽고 내리는 판정은 DEVICE P3(저장소 전용 `docs/PLAN/device-fonts/plan.md`)에 따른다.

```sh
.venv/bin/python -B scripts/benchmark_device_fit.py --before 이전작업트리 --engine chromium --engine firefox --engine webkit --samples 10 --rounds 2 --out tmp/device-study/timing.json
```

`--before`를 생략하면 현재 코어만 쓸 때부터 비교한다. 순서를 번갈아 짧은 문장, 반복 문장과 여러 줄을 같은 창 크기에서 그린다. 첫 프레임까지와 맞춤 완료까지의 픽셀 읽기 횟수, 추가 요청, 다시 쓰기 시간의 중앙값과 상위 95% 지점, 임시 글꼴 잔류와 바깥 상자 변화를 본다. 기기와 부하를 함께 적는다. 관찰값을 통과 임계나 읽기 품질 판정으로 쓰지 않는다.

### 글꼴을 갈아 끼우거나 다른 창에서 다시 그릴 때

```sh
FONT_KKU_DEVICE_ENGINES=chromium,firefox,webkit .venv/bin/python -m pytest -n 1 tests/test_device_fit.py tests/test_glyph_mapping.py -k 'web_face or device_web_font or dynamic_shape_inside or local_weight_change or read_all_dynamic or quiet_settle or custom_element_events_unchanged'
.venv/bin/python -m pytest -n 1 tests/test_framework_hosts.py -k 'two_window_owners or window_closes'
.venv/bin/python -m pytest -n 1 tests/test_framework_hosts.py tests/test_host_text.py -k 'another_window or line_breaks_in_one_wrapper or nested'
```

- 정상적으로 받은 면과 받지 못한 면에 각각 같은 이름으로 새 면을 넣는다. 프레임을 옮기거나 가린 본문을 보인 다음에도 제목 하나만 다시 맞추고, 같은 문서에서 처음부터 그린 대조군과 낱자의 치수를 비교한다. 치수만 달라지면 `refreshAll`이 빈 배열을 돌려줄 수 있다.
- 기기 글꼴을 섞은 디자인에서 한 자모나 조각에만 굵기와 기울임을 바꾼다. 전부 다시 맞추기 전과 후를 확인하고 그 다음에 글꼴을 교체해 비교한다. 그대로인 자모의 잎을 쓸데없이 새로 만들거나 자모마다 읽기와 쓰기를 섞지 않는지도 살핀다.
- 후보 글자를 잘못 지정하고, 없는 후보를 고르거나, 획 애니메이션을 요청한 다음 같은 값으로 다시 갱신한다. `tests/test_glyph_mapping.py`와 `tests/test_engine_runtime.py`에서 `-n 1 -k 'glyph_warning or previous_glyph_status'`를 쓴다. 같은 진단의 재기록, 앞 자모의 진단을 보는 뒤 자모와 오류를 없앨 때 남는 글꼴을 구분한다.
- 창마다 독립된 코어를 놓고 같은 제목을 번갈아 고친다. 즉시 읽은 원문, 관찰 알림 뒤의 원문, 골라 복사한 글을 비교한다. 타자 효과는 안쪽 제목, 복제한 그림과 마지막 `<br>` 뒤에 이은 글까지 확인한다.
- 같은 편집 영역에 두 창이 그린 제목을 놓고 사이에 일반 글을 끼운다. 두 제목 안쪽을 끝점으로 잡아 평문과 서식의 원문을 대조한다. 잘라낸 뒤에는 두 제목과 사이의 글이 모두 남아야 한다. 한 창이 그린 대조군에서는 양쪽에 남는 글자를 확인한다. 그림자 안의 제목 전체를 포함할 때와 편집 직후에는 [선택 조건별 기대값](docs/ARCHITECTURE/text-segmentation-model.md#편집-영역에서-주의할-경우)을 쓴다.
- 사이에 넣은 그림자 트리 안쪽의 제목을 프레임이 그린 다음 프레임을 제거하거나 다른 문서를 연다. 바깥쪽에서 고른 글의 일부만 복사·삭제하지 않아야 한다. 같은 요소를 살아 있는 창에 하나씩 넘긴 대조군과 비교한다. `pagehide`를 직접 만든 사건으로 대체하지 않는다.
- `tests/test_framework_hosts.py`에서 `-k 'another_window_stops_queueing or another_window_copy_checks'`로 부모 문서의 제목·시트를 참조한 프레임과 이름이 `childNodes`인 입력 칸이 들어 있는 양식을 확인한다. 창을 닫은 뒤 새로 넣고 뗀 노드를 관찰자가 계속 쌓는지와 선택한 범위 밖의 요소까지 찾는지를 구별한다.

### 글꼴 메뉴와 기존 출력의 검수

PLAN-FONTS-001(저장소 전용 `docs/PLAN/font-lineup.md`)에서 선을 고치거나 목록을 바꾼 뒤에는 먼저 영향을 받는 항목만 고른다.

```sh
node --test tests/asset_sync.test.js tests/element_table.test.js tests/lineup_shapes.test.js
.venv/bin/python -m pytest tests/test_playwright_smoke.py tests/test_studio_s2_header.py tests/test_font_export.py -n 1 -k 'element-cap-gap or sprite-jamo-gaps or font-export-refusals or lineup or fonttools'
```

- 작업실에서 같은 문장으로 기본 세벌식(생략·`auto`)과 포스터 세벌(`sebul`)을 번갈아 연다. 주소·이전 이름·ID로 찾았을 때 선택 표시, 실제 `data-fy-layout`, 프로젝트를 다시 열었을 때의 글꼴을 확인한다. 사이트도 후보 패키지와 기존 설치판을 각각 연결해 같은 글을 작업실과 복사한 코드에서 그린다.
- 기본 배치와 `sebul`·네모 고딕 계열은 ‘국·극, 균·근, 흥·놓·농, 늖·늟, 갆·갏’을 작은 글자와 큰 제목에서 나란히 본다. ㅎ의 꼭지·가로획·고리 사이와 고리 속, 받침 칸마다 고리의 굵기를 확인한다.
- 제목용 글꼴은 ‘구·규, 이·비, 퀄·퀼, 큉·롭·홇·왤·교·눈’에서 장식이 다른 획으로 읽히지 않는지 본다. 푸딩과 냥이는 ‘우유 푸딩 달빛 냥이’의 방울·꼬리와 받침 사이, 코드 모자이크는 ‘한글 코드 충전’의 기호 속 틈을 112px 이상에서 화면과 내려받은 글꼴 파일로 대조한다. 24px에서는 크기별 그림으로 바뀐 뒤에도 글꼴마다 특징이 남는지 본다.
- 자소판을 새로 그렸으면 색을 빼고 비슷한 글꼴과 같은 문장으로 견준다. 좁은 골목은 음절 폭과 띄어쓰기, 전각인 호환 자모를 TTF·WOFF2에서도 확인한다.
- ‘내 문장 → 꽃길 산책 → 엄마 마음 → 내 문장’ 순으로 바꾼 뒤 편집 중인 원문과 저장 상태가 같은지 확인한다. 보기 크기를 16·20·24px로 바꿔 작은 획을 확인하고 너른 마당은 48·64px에서 줄 수도 비교한다. 메뉴의 권장 크기 표시는 카드에서 그리는 실제 크기와 다를 수 있다.
- `tests/test_studio_font_compare.py`에서 목록을 좁히기 전후 같은 항목의 크기와 두 견본의 실제 크기, 이름과 칠 가리기, 닫은 뒤의 초점과 실패 복구를 확인한다. `tests/test_font_candidates.py`로 후보의 제작·문자 범위와 견본을 확인한다. 후보를 등록 글꼴로 세거나 판독을 자동으로 통과시키지 않는다.
- 두 글꼴을 비교할 때는 같은 바탕과 크기로 원래 꾸밈, 인주 한 색을 각각 본다. 글자 폭이 다르면 줄 위치 차이가 획의 차이로 잡힌다. 원래 폭과 폭을 맞춘 결과를 둘 다 남긴다. 닮은 정도와 실제 독자의 오독률을 구별한다.
- 별도 사이트의 `tests/test_site_lineup.py`는 긴 목록의 첫 묶음·검색 취소·키보드·뒤로 가기·화면 밖 글꼴의 인쇄 준비를 검사한다. `tests/test_site_reusable.py`는 사례를 내 그림으로 바꾼 사본까지 연다. 복사한 HTML이 요구한 CDN 버전과 경로를 대조하고 같은 패키지의 로컬 파일로 응답한다. 이 검증은 실제 CDN 배포 확인과 별개다.
- `tests/test_studio_device.py`에서 일반 기기 글꼴 다운로드와 구판용 사본을 비교한다. 실제 구판에서 글과 CSS를 바꿔 다시 저장한 파일까지 0.1.8에서 열어 원래 디자인 복구와 되돌리기를 본다. `tests/test_studio_outside_fonts.py`에서는 긴 글·CRLF·이모지가 걸친 앞부분 고치기와 문장 잇기를 확인한다. `tests/test_reading_lab.py`에서는 편집 원본이 늦게 열릴 때와 거절됐을 때 실제 받게 되는 파일을 다시 연다.
- 대표 여덟 종과 이전 이름으로 찾은 글꼴을 실제로 연다. 320px에서 전체 목록의 끝까지 내려가 마지막 글꼴을 고른 뒤 메뉴를 다시 열어 초점과 선택을 확인한다.
- 이전 판 비교에는 양쪽에 있는 ID만 `--fonts`에 주고 아래 감사의 `--before`에 이전 패키지 폴더를 준다. 새 글꼴은 별도로 권장 크기까지 확인한다. 전후 시트와 바뀐 자모를 확인한 뒤 작업 브랜치에만 기준선 후보를 남긴다.

### 헷갈리는 짝 감사(보고만)

- `FONT_KKU_JOBS=1 .venv/bin/python scripts/glyph_confusable_audit.py --fonts all --before tmp/release-baseline/<직전 판>/package --report`
  (`verify:release`의 `Confusable pairs audit` 단계가 같은 것을 `--out tmp/confusable/release`로 돈다).
- 짝 36쌍(`tests/confusable-pairs.json`)을 기본 배치와 등록 글꼴 × 16·24·32px × 화면 배율 1·2로 그린다. `rel` = 한쪽에만 있는 잉크
  (1 장치 화소 어긋남은 용서) ÷ 기기 글꼴의 같은 짝. 일부만: `--fonts fixed,sebul --sizes 24 --dsf 1`.
- 판정하지 않는다. `--report`는 언제나 0이다. 결과는 `tmp/confusable/<시각>/report.json`과 `sheet.png`다.
- `sheet.png`를 열어 걸린 짝(제안: `rel` < 0.2, 직전 공개판보다 30% 넘게 떨어짐)을 실제 크기로 본다. 공개 승인을 청할 때 함께 보인다.
- 1px보다 좁은 낱자 틈(ㄲ·ㄸ·ㅃ)은 못 본다. 확대 시트로 본다. 교정 경위는 confusable-audit.md(개발 기록).
- 순수 도우미 시험 `tests/test_confusable_audit.py`(브라우저 없음)는 `Tooling unit tests` 단계에 있다.

### 장식 오독 감사(보고만)

- `FONT_KKU_JOBS=2 .venv/bin/python scripts/glyph_misread_audit.py --fonts puding,nyang --sizes 96,24 --report`
  (`verify:release`의 `Ornament misread audit` 단계가 자소판을 가진 파생 글꼴 모두를 `--out tmp/misread/release`로 돈다).
- 글꼴이 그린 글자를, 같은 CSS에 장식 없는 자소판을 끼운 제 글자(X)와 헷갈릴 글자(Y)에 견준다. `added`는 X로 설명되지 않는 잉크가 Y에만
  있는 획을 채운 비율, `lost`는 X에만 있는 획을 잃은 비율이다. 자소판이 크기에 따라 바꾸는 그림도 CSS px 크기대로 잰다.
- 판정하지 않는다. `sheet.png`에서 score가 0.33을 넘은 칸을 연다. 칸마다 글꼴의 글자, 장식 없는 제 글자, 잘못 읽힐 글자가 나란하다.
- 빛·그림자로 꾸민 글꼴(neon 등)과 바탕 글꼴은 재지 않는다. 헷갈리는 짝 감사로 본다.
- 순수 도우미 시험 `tests/test_misread_audit.py`(브라우저 없음)는 `Tooling unit tests` 단계에 있다.

### 쌍자음 낱자 틈 감사(보고만, 공개 층)

`scripts/glyph_double_gap_audit.py`(2026-11-07). 헷갈리는 짝 감사가 못 보는 1px 아래 틈 — 초성 ㄲ·ㄸ·ㅃ(까따빠·꼬또뽀)을 초성만 보이게 찍어
세로 열마다 잉크를 재고 두 낱자 사이 골짜기 열의 잉크를 낸다(`gapPx` 거의 빈 열 수, `valleyInk` 가장 옅은 열의 최대 잉크). 표시 제안은
`gapPx` < 1이고 `valleyInk` ≥ 0.75면 `merged`(붙음 — Firefox가 소수 화소 위상을 기기 화소로 맞출 때), 0.5–0.75면 `gray`(회색으로 흐림 —
Chromium·WebKit). 공개 층은 기본 배치·sebul·gothic·jikgyeol·malang × 14·16·24·32px × 배율 1 × Chromium·Firefox를 본다. 단독 명령의 기본값은 기본 배치·sebul·gothic과 Chromium이다. 판정하지 않는다 —
`tmp/double-gap/release/sheet.png`(6배 확대, 빨강 merged·주황 gray)를 보고 사람이 정한다(결정 D7·collide-13). ㅆ·ㅉ은 두 낱자가 위에서
맞닿는 꼴이라 세로 열 틈으로 잴 수 없어 빼었다.

```sh
.venv/bin/python scripts/glyph_double_gap_audit.py --fonts fixed,sebul,gothic --engines chromium,firefox --out tmp/double-gap/latest
```

**두 작은 글씨 감사의 측정 확인**. 틈과 굵기는 모두 자소판을 읽을 수 있게 루프백 HTTP에서 그린다. `file:`로 연 WebKit은 글꼴 CSS를 받았어도 마스크가 비는 경우가 있다. 다음은 새 글꼴의 가로획·기둥과 쌍자음을 검사하는 예다.

```sh
for audit in double_gap small_stroke
do
  FONT_KKU_JOBS=1 .venv/bin/python "scripts/glyph_${audit}_audit.py" \
    --fonts bareun,madang,munjang --sizes 16,20,24,32,48 --dsf 1,2 \
    --engines chromium,firefox,webkit --out "tmp/reading-check/$audit"
done
```

`report.json`에서 `coverage.now`와, 해당할 때 `coverage.candidate`·`coverage.device`를 본다. `measured`·`unmeasured`는 잰 항목과 못 잰 항목 수다. `issues`에 `empty`(잉크 없음)와 `insufficient`(잉크가 있어도 측정하기 부족함)를 구분한다. 한 글꼴·엔진·배율·크기의 글자 또는 두 축이 전부 비면 `failed`가 늘어난다. 이때 단독 실행은 종료 코드 2, 보고용 `--report`는 0이므로 공개 층에서도 비어 있는 조건을 찾아야 한다. 획 모양의 경고 수가 0이어도 먼저 측정 범위를 확인한다.

### 작은 글씨 획 굵기 감사(보고만, 공개 층)

`scripts/glyph_small_stroke_audit.py`(2026-12-22). 획 굵기 감사는 150px에서만 재어, 작은 글씨에서 같은 획이 1px과 2px로 갈리는 것을 보지 못했다.
이 감사는 중성 노드만 보이게 찍어 기둥(ㅣ·ㅏ …)과 막대(ㅡ·ㅗ …)의 두께를 화면 화소로 잰다. 흐린 가장자리도 그만큼 센다.

- `ratio`는 한 줄에서 가장 굵은 획 ÷ 가장 가는 획이다. 1이면 고르다. 같은 크기의 기기 글꼴을 대조군으로 함께 잰다(1.00–1.05).
- 공개 층은 16·20·24px × 화면 배율 1·2 × 세 엔진에서 잰다. 단독 명령은 기본 배치·sebul·gothic과 Chromium으로 시작한다. Chromium의 배율 2는 실제 배율로 띄운다. 화면 흉내로 재면 실제에 없는 갈림이 나온다.
- 판정하지 않는다. `ratio` 1.4 이상에 `uneven` 표시만 제안한다. `sheet.png`를 열어 눈으로 본다.
- 자음 획과 ㅇ·ㅎ 고리, 획 사이 틈은 재지 않는다. 틈은 위의 쌍자음 낱자 틈 감사가 본다.
- 보정이 통째로 빠지는 일은 일상 층의 `tests/test_ink_guards.py`가 막는다. 기본 배치의 기둥 줄을 세 엔진 16·18px에서
  같은 셈으로 재고(비 1.25 미만. WebKit은 보정이 없어도 16px에서 고르므로 18px이 있어야 걸린다), 직결식 20px의 ㄷ 기둥 발이 아래 획 밑으로 나오지 않는지 본다.
- `--candidate-css`에 시안 CSS를 주면 같은 줄의 전후를 나란히 낸다.

```sh
.venv/bin/python scripts/glyph_small_stroke_audit.py --fonts fixed,gothic --engines chromium,firefox,webkit
.venv/bin/python scripts/glyph_small_stroke_audit.py --fonts fixed --candidate-css tmp/try.css --out tmp/small-stroke/try
```

### 매트릭스 탐침(보고만, 공개 층)

- `tests/matrix_probe.py`는 세 엔진에서 등록 글꼴과 기본 배치(`nofont`는 font 속성 생략) × 꾸밈 12 × 16·48px와 움직임 14 × 재료
  셋(원소·`jamo-set="pilgi-box"`·pixel)을 그려 "안 그려짐·안 바뀜"을 찾는다. 모양은 판정하지 않는다.
- 돌리기: `.venv/bin/python tests/matrix_probe.py --report --jobs 2`(고른 글꼴·꾸밈에 따라 페이지 수가 달라진다. 스스로 127.0.0.1 빈 포트에 저장소를 띄운다).
  일부만: `--engines webkit --fonts chalk,crayon --looks none --motions none`. 움직임만: `--fonts none --materials all`.
  `verify:release`의 `Matrix probe` 단계는 `--require-engines`로 돌아 엔진이 없으면 `engine:missing`으로 남긴다(보고만).
- 보기: `tmp/matrix-probe/<시각>/contact-sheet.png`(걸린 칸 | 견줄 칸)와 `pages/*.png`를 눈으로 본다. 수치가 깨끗해도 페이지 그림을
  본다 — 잉크를 더하는 결함(칸 테두리)은 판정으로 안 잡힌다.
- 하한은 `tests/matrix-probe-floors.json`(fb971d8에서 잰 최솟값의 절반). 다시 재기: `--calibrate` → `<out>/floors.calibrated.json`.
  걸린 칸이 눈으로 멀쩡하면 까닭과 함께 적는다: 바뀌지 않아도 되는 짝은 `expectSame`(재지 않는다), 바뀌지만 색이 가까운 짝은
  `closeColors`(그 짝만 촘촘한 문턱으로 잰다).
  경위는 matrix-probe.md(개발 기록). 순수 도우미 시험 `tests/test_matrix_probe.py`는 `Tooling unit tests` 단계에 있다.

### 공개 전 탐침과 탐색(보고만)

- `FONT_KKU_JOBS=1 .venv/bin/python tests/probes/run.py --shots` — 공개 전 탐색에서 확인된 결함을 탐침으로 다시 잰다(지금 수와 `KNOWN` 수는 `run.py --list`의 마지막 줄).
  기준 주소는 기본 `http://127.0.0.1:8470`이고 `--base`나 `FONT_KKU_PROBE_BASE`로 바꾼다. 실패해도 끝 코드 0이고, `--strict`면 1,
  주소에 닿지 않으면 2다. 결과는 `tmp/probes/<시각>/report.json`, 시트는 `shots/`에 남는다. 일꾼 1개로 약 12분이다(0.1.4-rc.4, 2026-10-22: 결과 111줄, 742초).
- 실패한 탐침은 고쳤던 결함이 돌아온 것이다. 곧 이번 판의 새 회귀다.
- 직전 공개판(npm `gitHead`) 이후 런타임 영역(배치·꾸밈·자소판·움직임·API, 0.1.4부터 authoring·studio)이 바뀌었으면 Workflow 도구에
  `scriptPath: ".claude/workflows/runtime-defect-sweep.js"`를 준다. args는 `base`·`since`·`out`, 넘겨받을 증거 `probeReport`·`verifyLog`·`siteCheck`·`evidence`,
  사이트(ADR-029 뒤 따로 된 저장소) `siteRepo`·`siteRef`·`siteBase`·`packageTarball`, 끝 조건 `round`·`maxMinutes`·`userApproved`다.
  `python3 tests/probes/merge_sweep.py <out>`로 모은다. 이번 판에서 새로 생긴 high가 0건일 때 승인을 청한다.
  절차는 runtime-sweep.md(개발 기록), 새 탐침 쓰는 법은 저장소 전용 `tests/probes/README.md`
  (결함이 있는 판에서 실패하고 고친 판에서 통과해야 한다).

### 패키지와 그림 자소 스모크

USE(저장소 전용 `docs/PLAN/practical-use.md`) 회귀 시험은 `Browser smoke`에 포함한다. 다음 명령으로 세 경로만 확인할 수 있다.

```sh
.venv/bin/python -m pytest -q -n 1 tests/test_package_examples.py tests/test_studio_practical_use.py tests/test_studio_package_export.py -k 'package or test_use_ or test_cli_'
```

- `test_package_examples.py`는 문서 코드 블록을 그대로 떼어 새 폴더에 설치한 tarball로 실행한다. CDN 주소는 같은 판의 패키지 파일로 응답한다. esbuild를 쓰는 예제는 `esbuild@0.25.12`가 npm 캐시에 있어야 한다. 캐시가 비면 설치가 필요한 시험의 건너뜀 사유를 `-rs`로 확인한다.
- 설치한 예제만 좁혀 보려면 `.venv/bin/python -m pytest tests/test_package_examples.py -q -n 1 -k 'device_check or cafe_heading or seat_table or package_seal or keyboard'`을 쓴다. [기기 글꼴 보정](docs/ARCHITECTURE/shape-material-design.md#기기-글꼴-보정-결과-읽기)은 두 CSS와 두 JS를 하나씩 빼고 열어 본다. 파일 누락 때는 원문과 경로 안내가 남는다. 정상일 때는 음절마다 `inspect`가 돌려준 상태와 사유를 표시하고, 보정을 끄면 `off / off`로 돌아간다. 실제 획의 굵기는 기기에 설치한 글꼴에 따라 다르다.
- ‘가을 신메뉴’의 원래 제목과 한 줄로 바꾼 예제는 320·390·960px에서 확인한다. 시간표는 고정폭을 쓰는 두 시각의 쌍점을 대조한다. 코어를 받지 못해도 제목과 뜻이 있는 표가 남아야 한다.
- 같은 파일의 `-k keyboard`는 영문 자판 키로 ‘가나’를 쓰고 지울 때의 원문과 초점을 확인한다. 입력기만 읽은 경우, 입력기 파일만 빠진 경우, 스타일을 읽지 못한 경우를 구분한다. 브라우저 없는 Node에서도 `createComposer`의 조합 중 글과 `typingFrames`의 중간 글, `transitionFrames`가 보존하는 앞부분의 길이를 비교한다.
- [봄날 도장](skill/compose.md#같은-글씨로-도장-두-판-비교하기)은 `-k package_seal`로 시험한다. 키보드로 자모를 흩었다 모으고 8번 판을 고른 뒤 처음 판을 마우스로 누르면 7번의 모든 자모 색이 돌아와야 한다. 꾸밈·글꼴 CSS나 효과 JS가 빠져도 ‘봄날’을 한 번 읽을 수 있어야 한다.
- `test_studio_practical_use.py`는 작업실 단추로 받은 HTML을 네트워크 없이 열고 TTF·WOFF를 새 문서에 싣는다. 같은 원본으로 만든 웹 코드 둘을 양쪽 순서로 넣어 자모 경로와 높이가 각각 유지되는지 본다. 터치로 획을 마치기, 전체 한글 범위와 문장별 제외 안내, 묶음과 CLI의 이름·윤곽, 초안 충돌과 복사 실패도 확인한다.
- `test_studio_package_export.py`는 묶음의 그림·CSS·자소판을 복원해 TTF로 만들고, 의존성이 빠지면 거절하는지 본다. 순수 디자인 JSON 입력도 함께 시험한다. 작업실에서 ‘가나’의 초성을 위로 옮겨 저장한 뒤에는 변환한 TTF와 WOFF2의 윤곽·초과 거리를 작업실 파일과 명령줄 안내에 대조한다.

그 밖의 배포 형식은 다음을 확인한다.

- npm tarball: CommonJS/ESM, TypeScript, CSS/글꼴/명세 subpath, notice, 터미널 명령
- Python wheel: 새 venv에서 격리 import와 평문/HTML/자산
- Ruby gem: 풀어 놓은 payload와 격리 `GEM_HOME` 설치
- Rust crate: 패키징된 자산과 외부 오프라인 소비자
- 그림 자소 fixture: 다중 배율 PNG 크기, 빈 칸 보고서, SHA-256와 CSS `image-set()`

Rust 정적 렌더러의 최소 지원 버전은 1.73이다(저장소 전용 `renderers/rust/Cargo.toml`의 `rust-version`). 저장소 루트에서 다음과 같이 확인한다.
`rustc --version`이 1.73.0인 환경에서 외부 개발 의존성 없이 라이브러리와 내부 시험을 실행할 수 있다.
CSS 값과 문서 제목 앞뒤의 공백 처리도 포함한다. 일상 검증의 `cargo test`와 외부 소비자 시험은 따로 돈다.

```sh
mkdir -p tmp
rustc --edition=2021 --crate-name font_kku --test renderers/rust/src/lib.rs -o tmp/font-kku-rust-173
tmp/font-kku-rust-173
```

개발 의존성이 준비돼 있으면 Cargo 1.73과 현재 버전에서 각각
`(cd renderers/rust && cargo test --locked --offline)`과 패키지 스모크 24번으로 확인한다.
개발용 잠금 파일(저장소 전용 `renderers/rust/Cargo.lock`)은 두 버전이 읽을 수 있는 형식 3이다.
의존성이 바뀌지 않았는데도 옛 Cargo에서 빌드가 시작되지 않으면 파일 맨 위의 형식 번호를 확인한다.

Go 모듈은 source manifest version 대신 git tag가 배포 버전이다. 배포 시
`renderers/go/v<version>` 태그를 별도 릴리스 절차로 만든다.

버전 번호는 `python3 scripts/bump_version.py <버전>`으로만 바꾼다. 매니페스트 7곳과 문서·사이트·AI
설명서의 CDN 주소를 함께 바꾸고, `Version copies` 단계(`--check`)가 하나라도 다르면 실패한다.
번호 규칙(0.x 동안 패치가 기본, 깨지는 변경만 마이너)과 릴리스 순서는 [ADR-022](docs/ADR/ADR-022-npm-name-and-versioning.md).

복사해 가는 설치 주소는 jsDelivr가 즉석으로 만드는 압축본 `font-kku.min.js`다(ADR-019 §2). verify는 네트워크를
쓰지 않아 그 변환을 보지 못하므로, `npm publish` 뒤 jsDelivr에 새 버전이 보이면 손으로 한 번 돌린다.

```bash
.venv/bin/python scripts/check_cdn_min.py              # 공개본 .min 길 ↔ 저장소 원본: DOM·화소·받은 이름
.venv/bin/python scripts/check_cdn_min.py --simulate   # 공개 전: 같은 판 Terser·clean-css로 로컬 흉내
```

고정 페이지(원소·기기 글꼴·그림 자소·필요할 때 받기·자소 모듈·확장)를 원본과 압축본으로 열어 바탕 요소 DOM(속성
순서 무시)과 화소를 대조하고, 압축 길이 `.min`이 아닌 CSS·JS를 받으면 실패한다. 그 버전이 아직 없으면 SKIP이다.

## 한글 엔진 개편 검증

정적 출력과 인계 뒤 동작을 구별한다. ‘화 흙’에 `pieces`나 `origins`와 받침 `whole`을 조합하면 정적 결과의 두 축은 같아도 인계할 프리셋은 다르다. 스타일이 늦게 오거나 페이지에서 이미 값을 지정한 경우, 결합 부호가 붙은 ‘화’와 함께 확인한다. 아래 범위는 숨긴 요소가 한꺼번에 들어오거나 같은 프레임에서 문서를 바꾼 뒤의 재연결과 인쇄도 다룬다.

```sh
FONT_KKU_JOBS=1 .venv/bin/python -m pytest tests/test_runtime_hosts.py -n 1 \
  -k 'static_custom_preset or static_takeover or head_diagnostic or hidden_batch or same_frame'
```

PLAN-ENGINE-001(저장소 전용 `docs/PLAN/hangul-engine.md`) 기준은 혼합 제작을 포함하는 개편 직전 판이다. 일상 검증의 Node·브라우저 목록에 새 시험과 기존 혼합 시험이 들어 있다. 전체 목록은 위 검증 표에서 확인한다. 범위를 줄여 실패를 재현할 때는 다음과 같이 한다.

```sh
npm run verify:fast
.venv/bin/python -m pytest -q -n 1 -k 'engine_usage or engine_runtime or engine_traits or engine_composition or engine_export or font_stop or completed_bytes' \
  tests/test_engine_usage.py tests/test_engine_runtime.py tests/test_engine_traits.py \
  tests/test_engine_composition.py tests/test_engine_export.py tests/test_studio_practical_use.py
.venv/bin/python -m pytest -q -n 1 tests/test_playwright_smoke.py \
  -k 'server-jamo-depth or server-font-studio-scopes or server-accessibility or server-font-export-refusals'
```

### 분리해서 비교하는 실험

아래 명령은 새 합격 기준을 만들지 않는다. 저장소 루트에서 쓴다. `BASE`에는 ENGINE E0의 비교 기준(저장소 전용 `docs/PLAN/hangul-engine.md#10-실행할-순서와-완료-조건`)에 해당하는 로컬 Git 판을 지정한다. 작업 브랜치를 시작한 뒤 기본 브랜치가 움직였다면 고정한 기준판을 쓴다. 동시에 돌리는 작업 수는 AGENTS.md(개발 기록)의 자원 예산을 따른다.

```sh
mkdir -p tmp/engine
# BASE가 개편 직전 판인지 확인한 뒤 실행한다.
.venv/bin/python scripts/engine_runtime_probe.py studio --base "${BASE:?}" --rounds 4 --samples 25 --memory --out tmp/engine/analysis.json
.venv/bin/python scripts/engine_runtime_probe.py render --base "$BASE" --pixels --out tmp/engine/render.json
.venv/bin/python scripts/engine_runtime_probe.py render --base "$BASE" --pixels --reuse --out tmp/engine/reuse.json
.venv/bin/python scripts/engine_runtime_probe.py render --base "$BASE" --compare-css --reuse-glyphs --plain-only --edit insert --lengths 90 --rounds 6 --samples 16 --pixels --out tmp/engine/reuse-glyphs.json
.venv/bin/python scripts/engine_runtime_probe.py profile --base HEAD --compare-css --reuse-glyphs --plain-only --edit last --lengths 90 --engines chromium --out tmp/engine/kept.json
.venv/bin/python scripts/engine_runtime_probe.py profile --base "$BASE" --out tmp/engine/paint.json
.venv/bin/python scripts/engine_runtime_probe.py studio --base "$BASE" --designs base many context --lengths 60 480 --rounds 4 --samples 12 --out tmp/engine/rules.json
.venv/bin/python scripts/engine_runtime_probe.py render --base "$BASE" --pixels --plain-only --font malang --composition pieces --edit restyle --lengths 120 --rounds 6 --samples 18 --out tmp/engine/restyle.json
.venv/bin/python scripts/engine_runtime_probe.py render --base "$BASE" --compare-css --plain-only --lengths 60 --rounds 4 --samples 25 --pixels --out tmp/engine/edit.json
.venv/bin/python scripts/engine_runtime_probe.py render --base "$BASE" --compare-css --plain-only --edit insert --lengths 60 --rounds 4 --samples 50 --pixels --out tmp/engine/insert.json
for edit in cycle fresh; do
  .venv/bin/python scripts/engine_runtime_probe.py render --base "$BASE" --compare-css --plain-only --font gothic --edit "$edit" --lengths 60 --rounds 6 --samples 18 --pixels --out "tmp/engine/gothic-$edit.json"
done
.venv/bin/python scripts/engine_runtime_probe.py profile --base "$BASE" --compare-css --plain-only --font gothic --edit disjoint --lengths 60 --out tmp/engine/gothic.json
.venv/bin/python scripts/probe_engine_sprite.py --base "$BASE" --font crayon --length 60 --edit middle --rounds 4 --samples 25 --pixels --out tmp/engine/crayon.json
.venv/bin/python scripts/probe_engine_sprite.py --base "$BASE" --font crayon --length 7 --edit titles --rounds 6 --samples 18 --pixels --out tmp/engine/titles.json
.venv/bin/python scripts/probe_engine_sprite.py --base "$BASE" --font gothic --length 7 --edit first-titles --rounds 6 --samples 18 --pixels --out tmp/engine/first-titles.json
.venv/bin/python scripts/probe_engine_sprite.py --base "$BASE" --font crayon --jamo-set sprite-system --stroke --edit cycle --pixels --out tmp/engine/vector.json
node --expose-gc scripts/probe_engine_text.js --base "$BASE" --full --rounds 4 --samples 25 --out tmp/engine/text.json
.venv/bin/python scripts/engine_runtime_static.py --engines chromium firefox webkit
node scripts/probe_engine_geometry.js --out tmp/engine/geometry
.venv/bin/python scripts/probe_engine_geometry.py --layout square-context-v1 --size 16 --out tmp/engine/square-16
.venv/bin/python scripts/probe_engine_export.py --browser firefox --font pixel --batches 240 96 --full
.venv/bin/python scripts/probe_engine_export.py --font sebul --compare-root "${BEFORE_TREE:?}" --sample-size 240 --repeat 10
.venv/bin/python scripts/probe_engine_export.py --browser chromium --font crayon --check-sheet-rows
.venv/bin/python scripts/probe_engine_export.py --check-layout-points
```

- `probe_engine_sprite.py`는 그림 자소판과 네모꼴에서 첫 그리기와 반복 편집을 나눠 잰다. 기준판 두 벌과 작업판을 HTTP 캐시를 허용한 별도 문서에 싣고 순서를 바꾼다. 각 판의 JS와 CSS를 함께 쓴다. 그림 글꼴은 같은 판의 SVG도 쓴다.
  - `middle`은 가운데, `last`는 마지막 한 글자를 바꾼다. `replace`는 두 문장, `cycle`은 네 문장을 번갈아 쓴다. `fresh`는 현대 한글 완성 음절을 107자 간격으로 골라 순환한다. 11,172자까지는 같은 음절이 없다.
  - `titles`는 서로 다른 제목 24개를 매번 새 바탕에 넣고 `upgradeAll`을 부른다. `--length 7`이면 각 제목의 원문을 쓴다. 짧으면 자르고 길면 반복한다. 일반 텍스트를 격자에 놓는 시간은 제외한다. 같은 제목을 두 번 그린 다음부터 반복 표본에 넣는다. 첫 그리기는 따로 남긴다. 명령 예의 `--font crayon`을 `--font gothic`, `--font sebul` 또는 `--font malang`으로 바꾸면 그림 대신 원소 획을 확인할 수 있다. `elements`가 실제 원소 획 수다.
  - `first-titles`는 같은 제목 묶음을 그릴 때마다 문서를 다시 읽고, 표본마다 새 문단과 새 런타임이 맞는지 확인한다. 준비 두 번 뒤의 `samples`와 `edits`는 모두 문서 첫 배치다. `first`는 회차마다 새 브라우저에서 처음 그린 값이다. 네트워크와 탭을 여는 시간은 포함하지 않는다.
  - 글자 크기는 페이지 CSS에서 32px로 정한다. `--inline-size`로 바탕의 `style`에도 같은 크기를 지정해 비교한다. 같은 크기도 브라우저의 스타일 재계산 비용이 다를 수 있다.
  - `--jamo-set sprite-system` 또는 `--jamo-set pixel`을 주면 각 판의 벡터 자소 모듈도 함께 싣는다. `--stroke`는 세트에 획 나누기를 요청한다. `vectors`와 `strokes`로 실제 그린 벡터와 획 수를 확인한다. 벡터가 모든 자모를 그리면 원본 자소판을 청할 필요가 없다.
  - `layoutMs`는 배치까지의 중앙값과 p95다. `first`는 매 회차 첫 그리기 하나다. `edits`는 각 문장을 한 번씩 그리고 첫 문장으로 돌아온 뒤의 표본이다. `fresh`는 세 번을 그린 뒤부터 잰다. 원자료에서 `ready`는 칸 대기 표시가 사라질 때까지, `frame2`는 그 뒤 두 번째 프레임 콜백까지 누적한 시간이다. 칸을 쓰지 않는 WebKit에서는 원본 그림이 더 늦게 도착할 수 있다.
  - `firstRequests`와 `requests`는 첫 그리기와 전체에서 브라우저가 시작한 원본 SVG 요청 수다. 취소된 요청도 포함한다. DOM과 위치·행, 글꼴 정보, 추적, 칸의 실제 SVG를 대조하고 `--pixels`를 주면 화면도 비교한다.
- `FONT_KKU_RUNTIME_ENGINES=chromium,webkit,firefox python -m pytest -n 1 tests/test_engine_runtime.py -k 'repeated_strokes or stroke_plans or glyph_reuse_builds or edited_stamp or moved_stroke or moved_preview or reuse_probe_records'`로 첫 제목 묶음과 뒤이은 편집에서 복제한 획과 각각 그린 획, 보정 횟수와 첫 사본에서 복제하는지, 편집할 때 새 칸 안에서만 복제하는지, 다른 바탕으로 옮긴 원소, 작업실의 내부 호출과 재료 실험의 출처를 대조한다. 붙인 뒤에는 자리마다 굵기가 달라지는 경우와 숨겼다 다시 맞추는 경우도 본다.
- `tests/test_runtime_cost.py -k stroke_scale_restore`는 세 브라우저에서 두 줄을 가로 또는 세로로 누른 뒤 `refreshAll`과 `render`로 복구한다. 문서·바탕·줄·낱말의 스크롤 영역과 HTML이 돌아오고 페이지 전환 효과가 시작되지 않아야 한다. 두 줄의 상자를 두 개까지만 건드리고, 다시 맞췄을 때 같은 상자에 추가로 쓰지 않는지도 본다.
- `studio`는 작업실 분석 함수, `render`는 입력 뒤 배치를 읽는 데까지, `profile`은 Chromium의 메인 스레드와 칠 이벤트를 잰다. `--reuse`는 대조군 소스에 후보를 메모리에서만 적용한다. 두 기준 실행의 흔들림과 결과·잔류 객체를 함께 본다. 화면 표시 완료 시간으로 환산하지 않는다.
- `--reuse-glyphs`는 비교할 모든 창에서 런타임을 읽기 전에 `FontKkuConfig.reuseGlyphs`를 켠다. `--reuse`와는 함께 쓸 수 없다. `profile`의 `glyphCount`는 편집 뒤의 전체 글자 칸 수, `keptGlyphs`는 편집 전과 같은 노드인 칸 수다. `madeGlyphs`는 실제로 새 칸을 만든 횟수라서, 그렸다가 버린 칸이 있으면 두 수의 차이보다 커진다. `--edit insert`는 넣기와 빼기를 나눠 보고, `--edit disjoint`는 남길 글자가 없는 경우를 잰다.
- `render`와 `profile`은 기본으로 지금 사본의 CSS를 쓴다. `--compare-css`를 주면 기준판을 재는 페이지에서 그 판의 CSS도 함께 읽는다. `profile`은 지정한 기준판 한 판만 계측하므로 변경판은 `--base HEAD`로 따로 잰다. `lateStyleNodes`는 바탕을 뺀 자손 중 문서에 붙인 뒤 동기 호출 중에 인라인 스타일을 쓴 요소 수다.
- `--designs`에서 `base`는 규칙이 없고 `many`는 자모와 역할별 67개다. `context`는 같은 원천을 고르도록 모음 배치와 받침 유무를 더 구체적으로 지정한 237개를 보태 304개로 만든다. `profile`에서 `lookups`는 선택을 요청한 횟수다. 요청마다 디자인 전체 규칙 수를 합한 `rules`와 같은 자모의 규칙 수를 합한 `sameJamo`를 실제 살핀 규칙 수 `candidates`와 구별한다.
- `--plain-only`는 혼합 디자인을 제외한다. `--font`를 생략한 기본 배치와 이름을 준 `sebul`은 다르다. `--edit phrase`는 문장 두 개를 번갈아 넣고, `last`는 끝 음절 하나를 바꾸고, `disjoint`는 겹치지 않는 두 음절 묶음을 번갈아 쓴다. `--pixels`는 준비 실행에서 바탕의 HTML·글꼴 정보·추적과 함께 두 문장의 화면까지 견준다.
- `profile`에서 원소 획을 미리 놓을 때와 붙인 뒤 맞출 때의 횟수를 합한다. 원소가 있는 자모를 처리한 횟수 `strokeTargets`, 그 아래에 그리는 원소 수의 합 `strokeElements`를 각각 실제로 배치와 굵기를 계산한 `strokePlans`, 굵기 보정값을 계산한 `strokeCorrections`와 견준다. 두 번 맞춘 자모는 두 번 센다. 인라인 스타일을 쓴 횟수와 구별한다.
- `--composition`은 글꼴 CSS가 있는 문서에서 바탕을 붙이기 전에 조립 프리셋을 지정한다. `--edit restyle`은 길이나 디자인이 바뀔 때 첫 문장을 준비 회차에 그린다. 이후 같은 문장에 `FontKku.refreshAll(host)`을 호출하고 관리 root가 그대로인지 확인한다. 입력 이벤트로 문장을 바꾸는 시간과 분리한다. 같은 말랑에서 `--composition pieces`를 빼면 기본 조립과 비교할 수 있다.
- 네모꼴에서 지난 음절의 측정값을 다시 쓰는 비용은 `--edit cycle`과 `--edit fresh`로 나눠 본다. 전자는 네 문장을 한 바퀴 그린 다음 두 번째 바퀴의 네 문장을 모두 대조한다. 후자는 현대 한글 11,172자를 한 번씩 쓸 때까지 매회 새 음절을 넣고, 끝에 이르면 같은 순서로 순환한다. 준비 실행도 음절 수에 넣어 계산한다.
- 길이가 바뀌는 시험은 방향마다 따로 읽는다. `--edit insert`는 문장 가운데에 한 글자를 끼우고(`insert`) 뺀다(`remove`). `--edit append`는 같은 길이의 다른 문장을 끝에 덧붙이고(`append`) 다시 지운다(`truncate`). 매 회차 첫 방향을 바꾼다. 양방향을 합친 수가 `--samples`이므로 네 회차에 50회씩 재면 방향마다 100회가 된다.
- `probe_engine_text.js`는 Node 프로세스 하나에서 회차마다 기준판 두 벌과 작업 사본의 런타임을 새로 만든다. `--full`은 한글 11,172자의 분해와 문장 모델을 여섯 깊이에서 대조한다. 각 작업의 처음 다섯 번을 빼고 순서를 바꿔 잰다. 분해는 한글 전체 한 바퀴와 같은 3,500글자 반복을 구별한다. 평문은 출력 배열을 줄바꿈으로 합치고 UTF-8 길이를 읽기까지다. 긴 안내문(`plainParagraph`), 한글 전체를 한 낱말로 넣은 모델(`modelLong`), 편집한 평문과 같은 글의 모델을 차례로 청한 값(`plainThenModel`)도 따로 잰다. `--expose-gc`를 주면 별도 런타임에서 짧은 글로 준비한 뒤 한글 전체를 나누고 회수를 요청해 JS 힙 증가량도 기록한다. 브라우저나 프로세스 전체의 메모리는 포함하지 않는다.
- 같은 도구에서 배치·도장·조립식 표와 글자 분해 결과, 짧은 문장 모델의 값과 키 순서를 대조한다. `init`은 이미 컴파일한 코드를 한 번 초기화하는 시간이다. `--expose-gc`를 주면 `moduleBytes`에 같은 코드를 여덟 번 더 초기화한 뒤 한 벌당 남은 JS 힙 증가량, `retainedBytes`에 한글 전체를 분해한 뒤의 증가량을 각각 바이트로 담는다.
- 글자 분해 뒤 늘어난 배열 버퍼는 `retainedBufferBytes`에 따로 담는다. `modelBytes`는 다른 사본에서 나누기를 바꿔 가며 서로 다른 256자 문장 64개를 조회한 뒤의 증가량이다. `heapUsed`와 `arrayBuffers`가 각각 JS 힙과 배열 버퍼다. 두 값의 합을 같은 Node 판에서 비교한다. 이는 회수 뒤의 변화량이며 프로세스의 최대 메모리는 별도로 잰다.
- `sliceBytes`는 긴 글 64개에서 짧은 부분만 잘라 썼을 때의 증가량이다. 글자 분해(`glyph`), 제목 모델(`title`)과 평문 출력(`plain`)을 새 사본에서 따로 잰다. 각 원문의 앞부분은 5만 자다. 원문을 공유하는 방식과 회수 시점은 엔진마다 다르므로 같은 실행 파일로 견준다.
- 정적 출력은 저장소의 Python·Go·Rust·Ruby 실행 환경을 사용한다. 원본의 분해형, 미완성 입력, 옛한글 채움 문자와 방점까지 유지하는지 본다.
- 기하 비교는 `sebul-cases-v1`·`sebul-fixed-v1`·`square-context-v1`과 16·64px를 번갈아 쓴다. 선분이 없는 재료까지 통과한 것으로 보지 않는다. 사람이 읽는 검수와 기존의 획·틈 관문을 유지한다.
- 파일은 `sebul`, `pixel`, `--font sprite-system --jamo-set sprite-system`을 세 엔진에서 비교한다. `--root`에 다른 판의 디렉터리를 주면 같은 절차로 비교할 수 있다. 파일 내부의 글리프 번호나 시간 대신 문자별 실제 점·윤곽 끝·플래그·폭·이름을 대조한다. `--full`이 없으면 짧은 표본만 본다.
- `BEFORE_TREE`는 기준판의 런타임과 프로필을 갖춘 디렉터리다. `--compare-root`로 같은 입력을 두 판에서 번갈아 내보낸다. 같은 범위와 묶음은 TTF·WOFF 바이트, 보고서와 진행 내역도 대조한다. `--sample-size`는 현대 한글에서 고르게 뽑은 글자를 더한다. 반복 측정은 `--repeat`로 지정한다. 진행 콜백 사이의 간격과 화면에 표시되는 시각은 구별한다.
- 자소판 행을 제한하는 로컬 내보내기는 `scripts/export_font_file.py`의 `CHECKED_ROWS`에서 원본을 확인한다. 확인한 SVG를 다시 만들었거나 브라우저를 바꿨으면 해당 글꼴에 `--check-sheet-rows`를 쓴다. 전체 캔버스와 마지막 행을 달리한 89가지 그리기에서 64·128·256px 칸의 알파값을 모두 대조한다. 기본 Chromium은 캔버스 높이도 줄이며 결과의 `compact`가 참이다. 크기 하나라도 확인하지 못한 원본에는 전체 그리기를 쓴다. 시험 도구는 확인 목록과 그림을 바꾸지 않는다.
- 픽셀·크레용·분필·자수·도장의 긴 입력은 로컬 명령에서만 `CHECKED_SHEET_CSS`와 `CHECKED_ROWS`로 원본을 확인하고 바로 쓸 수 있다. `python -m pytest -n 1 tests/test_engine_export.py -k 'plain_local_sheet or only_paints_through or releases_sheet'`에서 고유 한글 1,439자와 1,440자, 반복·분해 입력, 다른 CSS나 그림, 취소와 해제를 확인한다. 전 글자는 `scripts/export_font_file.py --font pixel --compare --cell-size 256 --out tmp/engine/pixel.ttf`로 두 판에서 각각 별도 파일을 만든다. TTF와 보고서를 대조한다. `--woff2`까지 썼다면 압축을 풀고 작성 시각과 그에 딸린 체크섬을 구분한다.
- 로컬 전체 글꼴에서 조합이나 자소판 열을 나눠 읽는 방법을 바꿀 때도 아래의 위치 표식 대조를 전부 다시 한다. `python -m pytest -n 1 tests/test_engine_export.py -k local_verified_points`로 같은 줄과 다음 줄에서 재사용한 마디의 좌표, 취소, 그림판 한도에 걸릴 때의 전체 그리기와 해제를 본다. WOFF2의 성분 기록을 고치면 같은 저장 시각의 파일을 일반 저장 결과와 바이트 단위로 대조하고, 버전이 다를 때와 쓰기 오류가 났을 때도 확인한다. 고정한 시각으로 비교한 결과와 실제 명령의 소요 시간을 구분한다.
- 전체 파일에서 위치 표식을 줄이는 조건을 바꿀 때는 기본 Playwright Chromium에서 `--check-layout-points`를 실행한다. 글꼴 생략과 명시 세벌식, 픽셀·크레용·분필·자수·도장을 각각 64·128·256px에서 본다. 한 조건을 조사할 때만 `--font default`(이름 생략)나 `--font sebul` 등을 붙인다. 각 쌍은 새 문서에 11,223자를 넣어 마디·칸의 세 점, 조립 결과, 칸 이름과 알파, TTF·WOFF, 보고와 진행 순서의 SHA-256을 비교한다. 두 쪽 다 개별 측정으로 돌아가면 실패한다.
- 이 탐침은 코어와 세벌식 CSS의 현재 바이트를 해당 프로세스에서만 후보로 놓는다. 자소판 CSS와 SVG는 명령에서 검증한 원본을 쓴다. 소스와 기준선을 덮어쓰지 않는다. 한 쌍이라도 실패하면 `scripts/export_font_file.py`의 `CHECKED_ELEMENT_SOURCES`를 갱신하지 않는다. 코어를 바꿀 때는 21쌍을 확인하고 바뀐 파일의 지문만 반영한다. 이어 `python -m pytest -n 1 tests/test_engine_export.py -k 'point_audit or local_element_points or local_sheet_points or local_verified_points'`로 적용 범위와 원본이 다를 때의 동작을 확인하고, 실제 명령의 파일과 비교 그림을 앞선 판과 대조한다. 계측 결과로 생성 시간을 보고하지 않는다.
- 파일 전체를 생성할 때와 긴 `--text`로 글자마다 `--compare`를 할 때를 구분한다. 전자는 기본 표본을 비교하고 후자는 원문에 있는 글자를 비교한다. `python -m pytest -n 1 tests/test_engine_export.py -k 'local_compare or local_vector or local_export_can_collect'`로 긴 시트의 원래 위치, 순환 이동 비교와 회수 요청을 확인한다. 두 판에 같은 입력을 줄 때는 960행과 1,008행 전후, 마지막 줄의 마스크도 대조한다. 반올림한 출력이 같아도 개별 점수가 다를 수 있다.
- 파일 생성 시간은 브라우저에서 돌려받기까지와 명령 전체를 따로 잰다. 한 탭에서 이어 만드는 실험은 새 창 실험과 구분한다. 각 탭에서 렌더러의 최고 상주량·사용 시간·회수 뒤의 잔량을 함께 본다. 보통 작업을 재는 중에 측정용 회수를 끼워 넣지 않는다.
- ENGINE E7 위치 시험(저장소 전용 `tests/test_engine_export.py`)은 `sprite-example`의 자소판·벡터 두 경로에서 ‘값’과 ‘곽’을 단독으로 내보내고 문장 앞뒤에 두어 비교한다. 이 예제는 겹받침을 낱자로 조립할 수 있지만 겹받침 낱글자 11자는 시트에 없다. 전체 파일에서는 개편 전후 미수록 목록도 대조한다. 누락을 거절하는 `probe_engine_export.py --full`의 조건은 그대로 둔다.
- 지연 로드 시험(저장소 전용 `tests/test_studio_s1_lifecycle.py`)은 두 편집 창에서 요청을 차단하고 다시 열어 본다. 페이지를 바꾼 뒤 늦게 온 실패 안내는 요청한 쪽에만 남아야 한다. 특징 편집 시험(저장소 전용 `tests/test_engine_traits.py`)은 이전 창의 `close` 사건이 오기 전 다시 열고, 닫은 뒤 미리보기 감시가 남지 않는지 검사한다.
- 독립 사본(저장소 전용 `tests/fixtures/studio-f-bundle/right-mieum.fkk-bundle.json`)을 작업실에서 열고 ‘맘삶밤품 젊음’을 입력한다. ㅁ 그림을 고쳐 ‘삶·젊’만 달라지는지 확인한다. 되돌리기, 다시 하기, 편집 원본 다운로드, 새 탭에서 재개봉 순으로 확인한다. 사본 시험(저장소 전용 `tests/test_engine_composition.py`)은 통짜·조립, 명시적 오른쪽, 역할 지정도 비교한다.

## Font authoring checks

일상·공개 검증에는 겹침 감사(`Overlap audit`)와 획 굵기 감사(`Stroke audit`), 조립 기준선 대조(`Composition baseline`)가 있다. 표본과 캐시 사용은 검증 층에 따라 다르다. CSS나 그림 자소를 고치면 아래에서 해당 측정을 골라 같은 플랫폼과 기준 글꼴에서 전후 값을 남긴다. 예제는 네모 고딕을 쓴다.

```bash
font=gothic
node scripts/check_css_contract.js --check
.venv/bin/python -m pytest tests/test_playwright_smoke.py -q -n 1 -k server-look-paint
.venv/bin/python scripts/glyph_ink_diff.py --font "$font" --assert-max 0.05
.venv/bin/python scripts/glyph_metrics.py --font "$font"
.venv/bin/python scripts/glyph_solve_head.py --font "$font" --check
.venv/bin/python scripts/glyph_audit_pages.py
.venv/bin/python scripts/glyph_overlap_audit.py --font "$font"
```

- `glyph_audit_pages.py`는 저장소의 `tests/fixtures/runtime/` 아래 기본 다섯 페이지에서 이웃 음절 충돌과 잘림을 찾는다. 정적 서버를 빈 포트에 직접 띄운다. 저장소 루트를 이미 제공 중이면 `--base http://127.0.0.1:8000/tests/fixtures/runtime`처럼 HTML이 있는 폴더의 주소를 준다.
  - `--json tmp/page-audit.json`으로 문서별 응답과 바탕·글자 수, 제외 이유·발견을 기록한다. `checked_hosts`와 `checked_glyphs`는 잉크를 확인한 바탕과 거기에 든 글자 칸 수다. 한 칸만 비어도 그 바탕은 성공 집계에서 빠진다. `blank`는 해당 바탕 수, `blank_glyphs`는 잉크를 확인하지 못한 칸 수다. `COLLECT_JS`는 너비와 높이가 각각 4px 이상이고 `data-fy-animate` 값이 없으며 `[part="glyph"]`가 둘 이상인 바탕을 고른다. 밝은 배경과 어두운 배경 모두 같은 명도 기준을 쓴다. 한 줄의 왼쪽 끝과 오른쪽 끝은 서로 이웃하지 않는다.
  - `overflow: hidden`이나 `clip`으로 가려진 획은 경계를 잠시 열고 원래 경계까지의 가로·세로 거리를 잰다. 경계를 여느라 글자 배치가 바뀌면 측정 오류다. 글자 바깥 0.5em까지 포함한 영역이 겹치는 제목은 서로 다른 화면에서 잰다. `tests/test_runtime_hosts.py -k page_audit`가 줄 사이를 붙인 정상 제목과 가로·세로로 잘린 제목, 한 글자만 투명한 제목과 검사 뒤의 화면 복구를 대조한다. 그림자 트리 내부와 임의의 잘라내기 경로(`clip-path`), 스크롤해 볼 수 있는 나머지 영역은 이 검사로 보장하지 않는다.
  - 발견이 없고 검사한 대상이 있으면 종료값 0, 발견이 있으면 1이다. 응답·측정 오류, 그리지 못한 글이나 빈 문서, 전체 검사 대상 0건은 2로 구분한다. 움직이는 바탕만 있는 문서는 `skipped`로 따로 센다. `--pages index,layout-modes`와 `--pages animation-catalog`를 기본 경로에서 따로 실행하면 각각 없는 문서와 전부 제외된 경우를 확인할 수 있다.
  - `animation-catalog.html`의 움직이는 예제는 이 조건에서 빠진다. `.venv/bin/python -m pytest tests/test_playwright_smoke.py -q -n 1 -k 'server-animation-catalog or server-motion-materials'`로 움직임과 재료를 확인한다. 정지한 모양에서 이웃 글자의 충돌을 보려면 움직임 속성을 뺀 표본을 따로 쓴다.
- `glyph_overlap_audit.py`: 한 음절 내부 자소 간 과도한 잉크 겹침. `--font`는 한 글꼴의
  원시 측정, `--policy tests/overlap-policy.json`은 릴리스 관문 판정. 교정으로 겹침이 바뀌면
  정책의 예외(사유·상한)를 같은 변경에서 갱신한다
- `glyph_ink_diff.py`/`glyph_metrics.py`/`glyph_solve_head.py`: bbox, 구조, head 상자. `glyph_ink_diff.py`는 전후 비교다. 손대지 않은
  `gothic`과 `sebul`도 0.05em을 넘어 1로 끝나므로 고치기 전에 한 번 돌려 값을 적어 둔다
- 시각 기준선을 바꿔야 한다면 먼저 전후 시트를 비교한다. 사용자 결정 뒤 `.venv/bin/python tests/visual_regression.py --update`로 갱신하고 이미지 차이를 다시 검토한다.
- 작업실 화면 기준선(S6): `tests/studio_screens.py`가 네 페이지 × 쉬운·정밀 × 1440·390 16장을 `tests/baselines/<환경>/studio/`와 견준다. 화면을 일부러 바꿨으면 `--out <폴더>`로 찍어 전후 시트를 보고 `--update`로 다시 쓴다(기준선이 없으면 exit 2)
- 작업실 성능은 `scripts/measure_studio_perf.py --root <판> --edit --engine chromium --fonts gothic,crayon --ways nudge,letter,check --runs 25`로 잰다. 동기 호출과 첫째·둘째 프레임, `settled()`까지를 구분한다. `--text`로 미리보기 글을 정하고, `--globals`로 전역 설정 판을 연다. `--layout`은 높이를 읽어 배치를 마치는 비용까지 잰다. Chromium에서만 쓰는 `--metrics`는 배치·스타일 재계산 횟수와 작업 시간, `--profile`은 CPU 프로필을 얻는다. `--first-js`는 페이지마다 처음 싣는 JS의 gzip 크기를 낸다. 부하가 섞이면 기준·고친 판을 번갈아 여러 번 재고 중앙값과 p95를 함께 본다.

- 원문을 바꾼 직후와 같은 원문을 다시 해석할 때를 나눠 본다. `node --test tests/font_studio_model.test.js tests/font_lint.test.js`로 반환한 문서의 수정과 선언 위치, 진단 순서가 다음 편집에 영향을 주지 않는지 확인한다.
- `python -m pytest -n 1 tests/test_studio_s6_perf.py -k two_axis_nudge`로 위치 선언의 순서와 중복, 낡은 편집 위치, 되돌리기와 다시 실행, 한 축과 두 축 이동, 방향키, 그리기와 선택 알림 중에 고친 미리보기를 확인한다. Chromium에서는 그림 자소를 고른 뒤 원문 입력창으로 포커스를 옮겼다가 방향키를 누른다. 옮기지 않은 다른 글자 칸을 찍고, 미리보기를 가렸다가 다시 보인 뒤 같은 칸의 좌표와 화면을 대조한다.
- `python -m pytest -n 1 tests/test_studio_s6_perf.py -k 'reach_shares or parts_picker or firefox_large_sheet_history or reopened_sheet'`로 범위를 세는 동안의 탐색과 위치별 일치, 자모 목록의 값과 선택, Firefox에서 칸을 읽고 원본으로 돌아오는 경우를 확인한다. Chromium에서는 같은 자소판 프로젝트를 다시 열고 주소를 비운 그림을 약한 참조로 기록한다. 다음 화면 갱신을 거쳐 수거를 두 번 요청한 뒤 판 전체와 칸 그림을 모두 놓았는지 본다.
- `python -m pytest -n 1 tests/test_studio_s6_perf.py -k 'overlap_reuses or large_webkit_grid'`는 겹침 검사의 읽기 횟수와 WebKit에서 큰 격자 그림을 바꿔야 할 때를 확인한다. 칸 선택, 직후에 그린 첫 획, 확대, 격자 크기 변경과 초안 저장은 따로 잰다.
- `python -m pytest -n 1 tests/test_studio_svg_sheet.py -k shared_noise`로 기본 크레용·분필·도장의 원문 검산값과 WebKit의 전체 자소판 화소, 저장 원문과 재열기를 확인한다. 기본 원본을 바꿀 때는 검산값을 갱신하기 전에 기존 경로와 바뀐 경로의 화소부터 대조한다.
- `python -m pytest -n 1 tests/test_studio_s6_perf.py -k 'preview_png or native_sheet_preview or retired_sheet or firefox_cell_sheet or large_webkit_sheet or firefox_large_sheet'`로 PNG를 한 번만 만들 수 있는 경우와 다시 만들어야 할 때를 나눠 확인한다. 문장을 지웠다가 다시 넣은 첫 겹침 검사, 칸 그림이 늦게 오는 경우와 비트맵 생성에 실패하는 경우도 본다.

측정 하네스(`scripts/glyph_fit_lib.py`)는 모든 글자 측정 도구가 공유한다. 요청한 기준 family가
실제로 그려지는지 폭 대조로 검증하고, 기준 family를 주지 않으면 native stack이 실제로 풀린
family를 stderr에 기록한다. 대체 글꼴로 떨어지면 측정하지 않고 exit 2로 실패한다. 페이지는 실행마다
임시 디렉터리에 써서 병렬 실행이 서로 덮어쓰지 않는다. 글꼴 목록은 `spec/fonts.json`,
적합 대상 변수는 `spec/css-variables.json`, 글자 상자는 그려진 바탕 요소의 계산 스타일에서 읽는다.

외부 기준 웹 글꼴(예: `--ref-family JSunflower`)은 `tmp/webfonts/`(git 미추적 로컬 캐시,
`FONT_KKU_WEBFONT_CACHE`로 재지정)에서만 읽는다. 측정 도구는 네트워크에서 글꼴을 받지 않고,
캐시가 없으면 어떤 파일이 없는지 말하고 실패한다. 캐시는 명시적으로 채운다:

```bash
.venv/bin/python scripts/glyph_fit_lib.py webfonts           # 캐시 상태
.venv/bin/python scripts/glyph_fit_lib.py webfonts --fetch   # 누락 파일 다운로드 (네트워크)
```

기본 제공 글꼴 검증(sebul `--ref-family "Apple SD Gothic Neo"`, gothic native stack)과 릴리스 관문인
겹침 감사는 기기 글꼴만 쓰므로 캐시가 필요 없다.

### 글꼴 계약 리팩터 동등성

글꼴 계약 구조를 바꾸는 리팩터(보정을 다른 레벨·레이어로 옮기기, 변수 체계 변경,
선언 위치 이동)는 그린 결과가 같아야 한다. `scripts/font_equivalence.py`가 전후
스냅샷으로 이를 노드 단위로 증명한다.

```bash
.venv/bin/python scripts/font_equivalence.py snapshot --out tmp/eq-before.json.gz   # 변경 전
.venv/bin/python scripts/font_equivalence.py snapshot --out tmp/eq-after.json.gz    # 변경 후
.venv/bin/python scripts/font_equivalence.py compare tmp/eq-before.json.gz tmp/eq-after.json.gz
```

- 전 한글 음절 11,172자를 기본 제공 글꼴 × 깊이(글꼴 기본, atomic, composite,
  syllable)로 실브라우저에서 그리고, 자모 노드마다 글자 기준 상자와 그리기 관련 계산
  스타일을 비교한다. `snapshot --fonts`로 대상 글꼴을 좁힐 수 있다.
- 기본 스냅샷은 한 설정의 11,172자를 한 바탕에 함께 놓는다. 각 설정을 JSON으로 읽은 뒤 다음 설정을 시작하기 전에 바탕의 노드를 비우고 메모리 회수를 요청한다. 한 번에 그리는 글자 수와 비교하는 필드는 같다.
- 전후의 설정 목록은 같아야 한다. 먼저 표본이 비었는지, 그린 글의 수와 차례가 입력과 맞는지 확인한다.
  설정이 한쪽에만 있거나 원문·속성 목록·노드의 필드 수가 다르면 비교를 통과하지 못한다.
  새 글꼴을 더한 판에서 기존 것만 비교할 때는 양쪽에 같은 `--fonts`나 `--only`를 지정한다.
- `margin`·`inset`처럼 같은 결과를 다른 경로로 낼 수 있는 속성은 비교하지 않고 그
  결과인 노드 상자를 비교한다.
- 기본 허용오차 0.035px은 Chromium LayoutUnit(1/64px) 반올림 차이분이다. exit code
  0은 동일, 1은 차이 있음.
- 교정 라운드처럼 그리기 결과를 의도적으로 바꾸는 작업에는 쓰지 않는다. 계약·리팩터 변경의
  증명 도구이며 `npm run verify` 릴리스 단계가 아니다.

런타임 구조를 바꾸는 리팩터(그리기 차례, 옵션 읽기·찍기, 재료 길)는 넓은 표본으로 본다(2026-11-14, PLAN-SIMPLIFY-001 R0).

```bash
.venv/bin/python scripts/font_equivalence.py snapshot --matrix wide --out tmp/eq-wide-before   # 변경 전(폴더)
.venv/bin/python scripts/font_equivalence.py snapshot --matrix wide --out tmp/eq-wide-after    # 변경 후
.venv/bin/python scripts/font_equivalence.py compare tmp/eq-wide-before tmp/eq-wide-after
```

- 기본 표본은 글꼴을 밝힌 네 글꼴(네모꼴)만 그린다. 넓은 표본은 글꼴을 밝히지 않은 기본 세벌식, `spec/fonts.json`에 등록된 글꼴 전부,
  기기 글꼴 재료, 짓는 방식 다섯(`--fy-composition`), 칸 계약 그림 세트(`jamo-set`), 씨앗, 문자 재료 매핑(`--fy-glyph-text`)을
  짜임 표본(겹침 감사의 `family`와 낱자 등을 합한 1,059개 표본, 1,067글자)으로 그린다. 설정은 `scripts/font_equivalence.py`의 `wide_configs()`가 등록 목록에서 만든다.
- 바탕 요소의 도장(`data-fy-*` 등 속성)과 음절 상자 아래 트리 전체(태그·속성·인라인 스타일·글자)와 요소마다의 상자를
  글자 단위로 견준다. 허용오차가 없다 — 같은 커밋을 두 번 찍으면 0이다. 칸 그림의 `blob:` 주소만 지운다.
- `--only <문자열>`로 설정을 좁힌다(예: `--only composition-whole`, `--only /gothic`). 조립 기준선
  (`capture_composition_baseline.py`)이 보지 않는 기본 세벌식·직결식·자소판·짓는 방식을 덮는다.

자동 검증 표와 수동 저작 검사를 혼동하지 않는다. 새 검사가 릴리스를 막아야 한다면
`scripts/verify.py`에 넣고, 플랫폼 종속 수동 검사라면 이 절과 스킬의 저작 안내에 둔다.

## 문서 정책

`npm run test:docs`에서 파일 링크와 현행 문서 계약을 검사한다. 새 진단도 출력하며, 새 항목을 포함해 오류가 없는지 확인하려면 `npm run test:docs:strict`를 쓴다.

- `check_markdown_links.js`는 루트와 분야별 문서, 도구·렌더러 안내와 보관 문서를 읽는다. 전달받은 설계 원안은 지정한 해시와 옛 상대 경로만 원래 위치에서 확인한다.
- `check_document_contracts.js`는 가변 수치, 기본 제공 글꼴, 자소판 행, 결정 목차·상태, 할 일의 공개 승인 절, 검증 표를 대조한다.
- `check_document_routes.js`는 절 주소와 계획 첫 제목의 중복 번호를 확인한다. 제품 계획 001은 두 경로와 상호 인용을 확인해 따로 보고한다. 개발 저장소에서는 내보내기 제외 속성과 `npm pack --dry-run --json --ignore-scripts`의 실제 목록을 대조한다. 설치판에 없는 공개 원문은 ‘저장소 전용’ 뒤에 루트 기준 경로를 인라인 코드로 적는다. 검수 화면과 공개용 사본에서 이 경로가 링크가 된다.
- 실제 산출물은 `node scripts/check_markdown_links.js --strict --root <공개용 사본>`과 `node scripts/check_markdown_links.js --strict --npm --root <압축을 푼 package 폴더>`로 검사한다. 공개 사본의 의도한 제외와 원래 없던 대상을 구분한다. 사이트는 패키지의 제작 안내를 `lib/skill/`에서 제공하므로 빌드 결과에서 상대 링크를 따라간다.
- 개발 화면은 `python -m pytest devsite/tests/test_docs_viewer.py -q -n 1 -k docs`로 검사한다. 같은 권한에서 목표·엔진 결정·신규 글꼴·도입부·제품 계획 번호·결정 대기를 찾고 화면과 API의 경로, 절과 파일 지문을 비교한다. 공개 범위와 내부 범위의 분리는 개발 사이트의 Go 시험에서 확인한다.

`brainstorming/`은 사람 전용이므로 자동 문서 검사와 에이전트 수정 대상에서 제외한다.
`docs/REVIEW/`와 `archive/`의 날짜가 붙은 수치는 당시 증거이며 현재 사실이 아니다.

- 검증 층과 명령의 정본은 이 문서다. 다른 문서(노트·상태·설명서)는 다시 적지 않고 이 문서를 가리킨다.
- 공개 순서와 승인 요청 틀의 정본은 [ADR-022 §6](docs/ADR/ADR-022-npm-name-and-versioning.md)이다.
- 사용자 결정을 기다리는 것과 공개판 알려진 문제는 저장소 전용 `TODO_LIST.md`의 '결정 대기'·'공개판 알려진 문제'에
  모은다. 노트에만 두지 않는다.
- '끝냈다'·'확인했다' 기록에는 확인한 범위(페이지·글꼴·엔진·크기)를 함께 적는다. 범위를 넘어 믿게 하지 않는다.

## CI와 릴리스 점검표

릴리스 관문은 로컬 `npm run verify:release`다. 공개 순서(번호 올리기 → 그 커밋에서 `verify:release` → 공개 전 탐색 점검 →
`release_gate` 보고 → 사용자 승인 → `npm publish` → `check_cdn_min` → 사이트 배포)와 공개 승인 요청 틀(여섯 칸)은
[ADR-022 §6](docs/ADR/ADR-022-npm-name-and-versioning.md)이 정본이다. 여기에는 판정에 쓰는 점검만 둔다.
`.github/workflows/ci.yml`은 원격 저장소를 쓸 때 push/pull request에서 코어, 다른 언어 구현 4종,
브라우저/정적/그림 자소/도구, Linux 시각 캡처를 분리 실행하는 선택적 설정이다. Linux 러너에서는 darwin 실측
겹침 감사를 사유와 함께 건너뛰고, Linux 시각 job은 캡처/업로드 실패를 막지만 픽셀 승인은 수동이다.

- 공개할 바로 그 커밋에서 `npm run verify:release`가 macOS에서 생략 없이 통과한다(`SKIPPED` 단계 없음). summary가
  git HEAD·트리 더러움·pack 무결성을 함께 적어 그 커밋에 묶인다.
- 공개 층 단계 'Release review sheets'가 직전 공개판 대비 전후 시트를 만들고 summary `reviewSheets`에 경로를 적는다.
  모양은 판정하지 않는다 — 사용자가 본다.
- `npm publish` 앞에서 package.json `prepublishOnly`의 `scripts/release_gate.py`가 summary와 HEAD를 대조하고 승인 보고를
  찍는다. 승인을 청하기 전에 `npm run prepublishOnly`로 먼저 돌려 본다. 공개 승인 요청에는 그 보고 ①–⑥과 `Release review sheets`
  시트(summary `reviewSheets`)를 붙여 사용자에게 보인다. 에이전트가 시트를 본 것으로 대신하지 않는다.
- 검증 뒤 문서(*.md)만 바뀌었으면 관문이 목록을 보이고 넘긴다. `spec/*.json`이 바뀌었으면 HEAD에서 `npm run verify:fast`를 돌린 뒤
  사용자 승인을 받아 `FONT_KKU_RELEASE_OVERRIDE=<까닭>`으로 넘기고, 그 까닭을 CHANGELOG 공개 줄에 적는다. 런타임·그 밖의 패키지
  파일(package.json 포함)이 바뀌었으면 `verify:release`를 다시 돈다.
- 공개 승인 요청 전에 탐침(`tests/probes/run.py`)을 돌린다. 런타임이 바뀌었으면 탐색 워크플로도 — 이번 판의 새 high 0건(위 '공개 전 탐침과 탐색').
  관문은 이 커밋의 바이트를 잰 전체 보고가 없거나 그 보고에 실패가 있으면 경고만 찍는다(`check_report.py --no-fetch`, 판정은 그대로).
- `npm run test:docs`와 `git diff --check`가 통과한다.
- CSS/명세 변경이면 생성물과 다른 언어 구현 4종이 함께 정합한다.
- 글꼴 시각 변경이면 겹침 정책(`tests/overlap-policy.json`)이 새 상태를 정직하게 반영한다. 새 예외는 승인 요청에 보인다.
- 의도된 시각 변경은 기준선 diff와 전후 시트를 사용자가 본다. 에이전트·LLM 판정단이 본 것으로 대신하지 않는다.
- 원격 CI를 돌렸다면 그 결과는 로컬 PASS와 별개로 기록하고 하나를 다른 하나로 표현하지 않는다.
- 실제 패키지 레지스트리 배포/tag와 외부 자산 정책은 따로 사용자 승인을 받는다. 공개한 커밋은 npm `gitHead`
  (`npm view <패키지>@<버전> gitHead`)로 안다. 로컬 git tag는 사용자가 청할 때만 만든다.

과거 실행 수치를 새 릴리스의 증거로 재사용하지 않는다 — 공개 층은 측정 캐시를 읽지 않는다. 현재 판정은 공개할 커밋에서
실행한 `npm run verify:release`가 쓴 `tmp/verify-summary.json`이다(`releasePass`, `git.head`, `pack.integrity`).

### 작업실에서 사람이 검수하기

1. 작업실의 **검수** 페이지(`?page=review`)에서 대표 낱말·짜임과 받침·헷갈리는 글자·문장을 16·24·48px로 본다. 필요한 문장도 추가한다.
2. 고치기 전에 **지금을 비교 기준으로 저장**을 눌러 기준본을 남긴다. 두 모습은 현재 실행 환경에서 그리므로 예전 런타임의 화면 보관과는 다르다.
3. 판정과 메모를 적고 **이 문장 고치기**로 이동한다. 고친 뒤 검수로 돌아와 기준본과 견주고 다시 판정한다. 변경 전 판정은 지우지 않고 다시 검수로 표시한다.
4. 환경 확인 내역을 보고 확인된 현재 환경을 기록한다. 프로젝트를 저장하고 다시 열어 판정·메모·기준본을 확인한다. 외부 재료의 내용이 미확인이면 다음에 열 때 판정을 다시 확인한다.

이 절차는 LLM 없이 끝난다. LLM 의견은 선택적인 참고이며 사람의 판정을 대체하지 않는다. 검수 기록은 프로젝트·초안에 담기며 CSS 저장에는 담기지 않는다.

### 전송 크기 측정

Node 시험의 `report shipped asset gzip sizes without enforcing a budget`은 자산별 gzip -9 바이트를 보고만 한다. 크기 상한은 검증 관문이 아니다(사용자 결정 2026-10-18, ADR-019 §5). 추후 최적화 작업이 필요할 때 대상과 목표 크기를 정한다.
