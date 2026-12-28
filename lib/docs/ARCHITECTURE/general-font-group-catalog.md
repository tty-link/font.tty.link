# 일반 글꼴 그룹 목록

> 상태: 현행 · 관련 결정: [ADR-008](../ADR/ADR-008-font-contract-v2.md)
> Scope: 현재 일반 글꼴의 짜임 분류를 판단할 때 쓰는 그룹과 범주

네모꼴 글꼴의 자소를 고칠 때 같은 구조의 글자를 모아 보고, 어느 자리를 조정할지 찾는다. 세벌식 모양의 짜임 열쇠(`v`·`h`·`c` × 받침 `0`·`1`·`2`)는 코어가 모양 값을 고를 때 쓰는 다른 분류다([글꼴 모양](shape-material-design.md#글꼴-모양), [용어집](../GLOSSARY.md)).

## 현재 쓰는 선택자 축

먼저 [그린 DOM](framework-guide.md#자주-보게-되는-데이터-속성)에서 큰 짜임과 받침을 확인한다. **같은 짜임도 모음과 받침을 어떻게 나누느냐에 따라 다른 자리를 쓴다.**

1. 바탕 요소에서 `data-fy-font`로 해석한 글꼴, `data-fy-layout`으로 모양을 확인한다. 이름을 생략한 기본 세벌식도 `data-fy-font="sebul"`일 수 있다. 네모꼴의 포스터 세벌과 구분해야 한다.
2. 한글 글자에서 `data-fy-layout-bucket`으로 큰 짜임을, `data-layout-key`로 홑받침과 겹받침을 구별한다. `data-jung-layout`과 `data-jong-layout`은 이 키의 앞뒤 값이다.
3. 바탕 요소의 `data-fy-vowel-depth`와 `data-fy-coda-depth`를 보고, 자모에서 `data-fy-pos`와 `data-fy-role`을 확인한다. 선택자에서 고를 수 있는 값은 [제작 계약](public-surface.md#제작-계약)에 있다.

아래의 자리와 묶음 예시는 [네모 고딕](../../profiles/gothic.css)처럼 모음과 받침을 모두 `split`으로 그렸을 때다. 이 글꼴에서 큰 짜임과 짜임 키는 구조를 찾는 데 유용하다. 모든 조합에 선택자를 따로 작성할 필요는 없다. 합친 모음과 받침, [포스터 세벌](../../profiles/sebul.css)의 기본 나누기는 [다른 나누기에서 찾는 법](#다른-나누기에서-찾는-법)을 본다.

## 1단계. 큰 짜임(layout bucket)

이 단계가 가장 큰 그룹이다.
현재 일반 글꼴은 글자를 아래 6개 bucket으로만 본다.

| bucket | 뜻 | 대표 예시 | 첫소리·모음의 자리와 묶음 |
| --- | --- | --- | --- |
| `right-open` | 세로모음 · 민글자 | `가`, `저`, `비` | `tlo`, `tro` |
| `right-closed` | 세로모음 · 받침 있음 | `한`, `길`, `장`, `밟`, `읽`, `닭` | `tlc`, `trc` |
| `bottom-open` | 가로모음 · 민글자 | `오`, `우`, `그` | `t`, `m` |
| `bottom-closed` | 가로모음 · 받침 있음 | `울`, `늘`, `글`, `은`, `웅`, `뜻`, `흙` | `tt`, `mt` |
| `split-open` | 합자모음 · 민글자 | `과`, `왜`, `외`, `의` | `tls`, `ml`, `trs`, `jung-cluster` |
| `split-closed` | 합자모음 · 받침 있음 | `왕`, `권`, `획`, `원`, `월`, `횔`, `괅`, `괆` | `ttl`, `mtl`, `ttr`, `jung-cluster` |

- `울`·`늘`·`글`은 모두 `bottom-closed`에 속한다.
- `장`은 `right-closed` 계열이다.
- `닭`, `밟`, `읽`, `없`도 초중성 기준으로는 같은 `right-closed` 계열이다.

## 2단계. 짜임 키(layout key)

이 단계는 받침 구조로 범위를 더 좁힌다.
같은 닫힌 짜임이라도 홑받침과 겹받침은 다른 키를 쓴다.

| 짜임 키 | 뜻 | 대표 예시 | 추가로 봐야 하는 자리 | 메모 |
| --- | --- | --- | --- | --- |
| `right:none` | 세로모음 · 민글자 | `가`, `저`, `비` | 없음 | `right-open`만 보면 된다 |
| `right:single` | 세로모음 · 홑받침 | `한`, `길`, `장` | `brs` | 종성 자리 하나 |
| `right:double` | 세로모음 · 겹받침 | `닭`, `밟`, `읽`, `없` | `blr`, `brd`, `jong-cluster` | 받침 두 부분 |
| `bottom:none` | 가로모음 · 민글자 | `오`, `우`, `그` | 없음 | `bottom-open`만 보면 된다 |
| `bottom:single` | 가로모음 · 홑받침 | `울`, `늘`, `글`, `은`, `웅`, `뜻`, `곡`, `독` | `b` | `울/늘/글`은 같은 짜임 |
| `bottom:double` | 가로모음 · 겹받침 | `흙`, `긁`, `훑` | `bl`, `br`, `jong-cluster` | 하단 겹받침 |
| `split-right:none` | 합자모음 · 민글자 | `과`, `왜`, `외`, `의` | 없음 | `split-open`만 보면 된다 |
| `split-right:single` | 합자모음 · 홑받침 | `왕`, `권`, `획`, `원`, `월`, `횔` | `bbrs` | 하단 오른쪽 받침 |
| `split-right:double` | 합자모음 · 겹받침 | `괅`, `괆` | `bbl`, `bbrd`, `jong-cluster` | 가장 복잡한 짜임 |

실무적으로는 아래처럼 보면 된다.

- `가`를 고치려면 `right-open`
- `장`을 고치려면 `right-closed` + 필요하면 `right:single`
- `닭`을 고치려면 `right-closed` + `right:double`
- `울`을 고치려면 `bottom-closed` + `bottom:single`
- `흙`을 고치려면 `bottom-closed` + `bottom:double`
- `왕`을 고치려면 `split-closed` + `split-right:single`

## 선택적 묶음 요소

한 역할에서 자모를 둘로 나눠 그릴 때 두 노드를 감싸는 묶음이 생긴다. 표에서 `jung-cluster`·`jong-cluster`는 묶음의 `data-fy-role`이다. 자모의 `data-fy-pos`와 구별한다.

| 묶음의 `part` | 생기는 조건 | 역할 |
| --- | --- | --- |
| `jungseong-cluster` | 합자모음의 가로·세로 부분을 따로 그릴 때 | 두 부분을 한꺼번에 움직이거나 크기 조절 |
| `jongseong-cluster` | 겹받침을 둘로 나눠 그릴 때 | 두 받침을 한꺼번에 움직이거나 크기 조절 |

## 다른 나누기에서 찾는 법

예를 들어 ‘괆’의 큰 짜임은 `split-closed`이고 짜임 키는 `split-right:double`이다. 아래의 여섯 경우에 이 두 값은 같다. `split-right`는 모음의 **짜임**을 가리킨다. 중성 노드 수는 별도로 고른 모음 깊이를 따른다.

| 모음 / 받침 | ‘괆’에서 보이는 자리 | 묶음 |
| --- | --- | --- |
| `split / split` | `ttl` · `mtl` `ttr` · `bbl` `bbrd` | 모음과 받침 |
| `split / whole` | `ttl` · `mtl` `ttr` · `bbw` | 모음 |
| `whole / split` | `ttl` · `mtw` · `bbl` `bbrd` | 받침 |
| `whole / whole` | `ttl` · `mtw` · `bbw` | 없음 |
| `syllable / split` | `hts` · `ttr` · `bbl` `bbrd` | 받침 |
| `syllable / whole` | `hts` · `ttr` · `bbw` | 없음 |

`syllable`에서는 ‘고’를 머리 음절로 그리고 남은 모음 ㅏ를 오른쪽에 놓는다. 머리와 ㅏ를 함께 옮기려면 두 자리를 각각 확인한다. 다른 글자는 [배치표로 조회](framework-guide.md#배치표로-자리-확인하기)하거나 [자리별 교정 문구](font-authoring-and-calibration-guide.md#최소-스모크-세트)로 대조한다.

## 빠른 조회

사이트 저장소의 `src/shape-comparison.html`에서 쓰는 [짜임 비교](https://font.tty.link/shape-comparison.html) 문구를 위와 같은 조건으로 그린 뒤 `data-fy-layout-bucket`과 `data-layout-key`로 찾는다.

| 글자 | bucket | 짜임 키 | 먼저 볼 곳 | 그다음 볼 곳 | 메모 |
| --- | --- | --- | --- | --- | --- |
| `가 / 저 / 비` | `right-open` | `right:none` | `right-open` | 없음 | 초성 `tlo`, 중성 `tro`를 본다 |
| `한 / 길 / 장` | `right-closed` | `right:single` | `right-closed` | `right:single` | 초중성은 `tlc/trc`, 홑받침은 `brs` |
| `밟 / 읽 / 없 / 닭` | `right-closed` | `right:double` | `right-closed` | `right:double` | 겹받침은 `blr`, `brd`, `jong-cluster`를 같이 본다 |
| `오 / 우 / 그` | `bottom-open` | `bottom:none` | `bottom-open` | 없음 | 초성 `t`, 중성 `m`만 본다 |
| `늘 / 은 / 웅 / 뜻 / 글 / 울` | `bottom-closed` | `bottom:single` | `bottom-closed` | `bottom:single` | 같은 구조면 같은 그룹으로 본다 |
| `긁 / 흙 / 훑` | `bottom-closed` | `bottom:double` | `bottom-closed` | `bottom:double` | 하단 겹받침 묶음을 함께 본다 |
| `과 / 왜 / 의 / 워 / 위 / 외` | `split-open` | `split-right:none` | `split-open` | 필요하면 복합 모음 묶음 | 초성 `tls`, tail `trs`, base `ml`을 본다 |
| `왕 / 획 / 원 / 월 / 권 / 횔` | `split-closed` | `split-right:single` | `split-closed` | `split-right:single` | 복합 모음 묶음 + 홑받침 `bbrs` |
| `괅 / 괆` | `split-closed` | `split-right:double` | `split-closed` | `split-right:double` | 복합 모음 묶음 + 겹받침 `bbl/bbrd` |

## 일부러 더 나누지 않은 것

현재 일반 글꼴은 아래 방향을 의도적으로 버렸다.

- `family`별 세분화
- `strategy`별 세분화
- 글자별 정확한 변형(exact-variant) 표

즉 지금 기준으로는:

- `울/늘/글`은 같은 그룹
- `장/한/길`은 같은 큰 그룹
- `닭/밟/읽/없`은 같은 큰 그룹
- `과/왜/외/의`는 같은 큰 그룹
- `왕/권/획/원/월/횔`은 같은 큰 그룹

정말 모양 차이가 커서 공통값으로 해결이 안 될 때만,
그 다음 단계로 특정 글자만 고르는 선택자를 추가하는 것이 현재 방향이다.

## Change Log
- 2026-12-27에 큰 짜임과 실제 나누기의 차이, 같은 겹받침 글자에 생기는 자리와 묶음의 여섯 경우를 보완했다.
- 2026-10-31: 머리말을 공통 형식으로, 네모꼴 글꼴 CSS의 조회 기준이라는 범위와 세벌식 짜임 열쇠와의 구별을 적음(PLAN-DOCS-001)
