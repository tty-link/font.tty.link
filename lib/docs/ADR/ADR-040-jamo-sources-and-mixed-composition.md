# ADR-040 자모 원천 선택과 혼합 디자인 조립

## Status
Accepted (2026-12-15) — 결정 D47–D53을 채택해 혼합 디자인(`draft-mixed`), 호스트 표시 `data-fy-face="mixed"`, 자소판 등록 API `FontKku.registerSpriteSheet`, 선택 모듈 `font-kku-dynamic.js`를 실험 단계의 제작 계약·선택 모듈로 로컬 `master`에 반영했다. 보류 범위(D52)와 정식 판 승격(`3.0`·npm `exports`)은 별도 결정으로 남긴다.

## Date
2026-12-15

## Context

‘봄밤’에서 세벌식 배치와 자모 비례를 정한 뒤 다음 제목 ‘봉선화 밭’으로 문장을 바꿀 때, 초성은 기기·웹 글꼴로, 모음은 직접 그린 칸 계약 SVG로, 받침은 기본 획으로 각각 고르고 싶다. 한 음절이나 한 자모 안의 조각마다 서로 다른 원천을 쓰더라도 배치 규칙, 직접 편집, 원문 복사, 접근성(`sr-source`), 출처 설명은 하나의 제작 흐름으로 이어져야 한다.

기존 체계에는 세 가지 경계가 있었다.

- [ADR-025](ADR-025-hangul-composition-design.md)의 디자인 `1.0`–`2.0`은 한 디자인의 `mode`가 단일 재료를 정한다는 전제로 서로 다른 `sources[].kind`를 `DESIGN_SOURCE_KIND`로 거절했다.
- [ADR-032](ADR-032-hangul-structure-and-materials.md)의 문자 매핑은 부분 문자 교체와 빈칸 대체를 제공하지만, 역할·자모·조각별로 임의의 여러 원천을 명시적으로 배정하고 출처와 대체 이유를 일관되게 기록하는 계약은 포함하지 않았다.
- [ADR-038](ADR-038-public-surface-tiers.md)의 공개 표면 세 층과 [ADR-039](ADR-039-device-font-fit.md)의 단일 서체 전용 보정, [ADR-015](ADR-015-font-file-export.md)의 글꼴 파일 내보내기 정책을 깨지 않으면서 기존 단일 재료 페이지와 원소 전용 페이지의 출력·비용을 그대로 지켜야 했다.

## Decision

### 1. 혼합 디자인 형식과 명시적 opt-in (D47)
- `version: "draft-mixed"`와 `mode: "mixed"`를 함께 명시한 디자인에서만 한 디자인의 `sources[]`에 서로 다른 `kind`(`font`·`svg`·`primitive`·`generator`·`sprite`)를 허용한다.
- 구판 `1.0`–`2.0`의 단일 `mode` 검증(`DESIGN_SOURCE_KIND`), 열기, 저장, 렌더링 동작은 바꾸지 않는다.
- `draft-mixed`는 실험 형식 표시로 유지하며, 정식 판 번호(`3.0`) 승격은 별도 결정으로 둔다.

### 2. 호스트·노드 face 계약과 꾸밈·움직임 분기 (D48)
- 페이지 CSS `--fy-face`와 글꼴 CSS `--fy-font-face`는 기존 세 값(`device`·`element`·`svg`)을 유지한다.
- 혼합 디자인을 켠 바탕 요소에만 호스트 속성 `data-fy-face="mixed"`([ADR-038](ADR-038-public-surface-tiers.md) 실험 제작 계약)와 자모 노드 속성 `data-fy-node-face="device|element|svg|mixed|sprite"`(내부 층 `tier: internal`)를 부착한다.
- 단일 재료 바탕 요소의 DOM 구조와 속성 수는 바꾸지 않는다.
- 한 자모 노드 안에서 `[part="leaf"]`(글자·기호)와 `[part="hoek"]`(선·SVG)가 공존할 때는 `data-fy-node-face="mixed"`를 부여해 코어 CSS, 꾸밈(`font-kku-looks.css`), 움직임(`font-kku-motion.css`의 `shine`)이 노드·조각 재료에 맞는 칠을 각각 적용하도록 한다.

### 3. `direct` 정책에서 명시적 `primitive` 원본 허용 (D49)
- `draft-mixed`에서는 `method: "direct"` 규칙이 명시적 `kind: "primitive"` 원본을 가리킬 때 이를 정상 직접 선택으로 인정한다.
- 이로써 제작자가 의도해 고른 기본 획과 원본이 비어 대체된 기본 획(`SOURCE_MISSING`)을 조립 계획과 출처 기록에서 구별한다.
- 구판 `mode: "primitive"`에서 `method: "direct"`가 `SOURCE_MISSING`을 내던 기존 동작은 그대로 보존한다.

### 4. 자소판 칸 빌리기 등록과 경계 확인 관문 (D50)
- `FontKku.registerSpriteSheet(id, meta)`를 실험 제작 계약(`authoring`)으로 추가한다.
- 자소판에서 필요한 칸만 가져올 때는 기준 경계 확인(`boundsConfirmed`)을 거친다. 경계가 확인되지 않은 참조는 `DESIGN_SPRITE_BOUNDS_UNCONFIRMED` 검증 경고를 내고(`font-kku.js`·`font-kku.d.ts`·`authoring/font-studio-design-model.js` 정렬) 작업실 확인 전까지 원본 자소판 경로에 둔다.
- 경계를 확인한 칸만 단일 칸 단위로 분리해 이웃 칸 번짐 없이 표준 잉크 상자에 맞추고, 언제든 원본으로 되돌릴 수 있게 한다.

### 5. 선택형 동적 생성기 모듈 `font-kku-dynamic.js` (D51)

개발 소스에서 시험하는 모듈이다. npm 설치판에 이 파일은 없으며 혼합 디자인만 열어서는 생성기 코드를 실행할 수 없다.

- 선택 모듈 `font-kku-dynamic.js`를 실험 모듈로 채택한다. 문서를 여는 것만으로 외부 코드를 실행하지 않으며, 페이지가 명시적으로 연결한 바탕 요소에서만 Path A(`attach`)와 혼합 원천 Path B(`attachSource`)로 작동한다.
- 코어 런타임과는 공개 이름을 늘리지 않고 내부 심볼(`Symbol.for("font-kku.dynamic-svg.v2")`)로만 연결한다. 생성기 콜백 중 14개 코어 변경 API로의 재진입은 `DYNAMIC_REENTRANT`로 차단하며, 예외·미담당 칸·판 불일치 시 정한 대체 경로로 안전하게 복구한다.
- 이 모듈을 쓰지 않는 페이지와 원소 전용 페이지에는 추가 요청이나 실행 비용이 생기지 않는다. npm 패키지 `exports` 승격은 별도 판정으로 둔다.

### 6. 첫 채택 보류 범위 확정 (D52)
- **ADR-039 혼합 보정 보류:** 혼합 디자인을 편집·표시하는 동안에는 단일 서체 전용 보정([ADR-039](ADR-039-device-font-fit.md))을 적용하지 않는다. 단일 서체 디자인으로 돌아올 때 요청한 보정판의 판과 조건을 다시 평가한다.
- **혼합·동적 글꼴 파일 내보내기 보류:** 혼합 디자인과 동적 생성기가 걸린 디자인은 TTF·WOFF로 내보내지 않는다. 작업실과 `FontKkuExport.exportFont` 모두 같은 코드(`EXPORT_MIXED_UNSUPPORTED`·`EXPORT_DYNAMIC_UNSUPPORTED`)로 거절한다. 기존 지원 글꼴·단일 디자인의 내보내기는 유지한다.
- **정적 렌더러·옛한글 보류:** Python·Go·Rust·Ruby 4개 언어 정적 렌더러의 혼합 이식과 옛한글 조립 확장은 보류한다. Windows 실서체 `맑은 고딕` 측정과 읽기 비교는 PLAN-DEVICE-001(저장소 전용 `docs/PLAN/device-fonts/plan.md`)에서 별도로 이어 간다.

### 7. 로컬 `master` 반영과 공개 경계 (D53)
- PLAN-SOURCE-001(저장소 전용 `docs/PLAN/jamo-sources/plan.md`)의 SOURCE S0–S6 전체 구현(해석기·런타임·4페이지 작업실 연동·글꼴 묶음 v1 왕복·독립 웹 예제·동적 생성기·자소판 칸 빌리기)과 채택 문서를 로컬 `master`에 반영한다.
- 2026-12-15 D53을 결정할 당시의 기본 출력, 구판 디자인 호환, 시험 기준선(`tests/baselines/`), 패키지 버전(`0.1.5`)은 변경하지 않는다. npm 공개, 원격 push, 사이트 배포는 이 결정에 포함하지 않는다.

## Alternatives Considered

### 구판 `1.0`–`2.0` 디자인의 `mode` 제한을 바로 해제하기
형식 버전을 늘리지 않고 바로 혼합할 수 있지만, 구판 편집기나 기존 검증에 기대는 문서가 의도치 않게 혼합 원본을 받아들이거나 저장 시 손실될 위험이 크다. 명시적 opt-in(`draft-mixed`)으로 경계를 분리했다.

### `data-fy-node-face`를 제작 계약(`authoring`)으로 바로 공개하기
글꼴 CSS가 노드별 재료를 직접 선택할 수 있지만, 혼합 내부 표현이 안정되기 전에 영구 선택자 계약을 묶게 된다. 호스트의 `data-fy-face="mixed"`만 실험 제작 계약으로 두고, 노드별 속성은 내부 층(`internal`)에 남겨 저장소 안 소비자만 함께 갱신한다.

### 동적 생성기 코드를 디자인 JSON에 직렬화해 저장하기
파일 하나로 동적 효과를 옮길 수 있지만, 문서를 열기만 해도 임의 코드가 실행되는 보안 위험이 생긴다. 문서에는 참조 ID·판·매개변수만 저장하고 실행 함수는 페이지가 명시적으로 연결하도록 분리했다.

### 혼합·동적 디자인을 래스터 추적해 TTF·WOFF로 내보내기
기기 서체 윤곽 재배포 제약([ADR-015](ADR-015-font-file-export.md), [ADR-039](ADR-039-device-font-fit.md))과 실행 시점마다 달라지는 동적 도형의 비결정성이 충돌한다. 웹 제목과 편집 원본으로 범위를 한정하고 내보내기 API·작업실 모두 명시적으로 거절한다.

## Consequences

### Positive
- 기존 단일 재료 페이지와 원소 전용 페이지의 출력, DOM 노드 수, 네트워크 요청, 측정 비용에 회귀가 없다.
- 제작자는 한 번 정한 배치와 직접 편집을 유지한 채 역할·자모·조각별로 글꼴·그림·기본 획·동적 생성기·자소판 칸을 섞고, 누락 대체와 출처를 확인하며 새 문장에 재사용할 수 있다.
- 구판 문서와 혼합 문서, 웹 전용 범위와 글꼴 파일 내보내기 범위가 오류·진단 코드 수준에서 명확히 갈린다.

### Negative
- 런타임과 꾸밈·움직임 CSS에 혼합 노드 분기 경로가 추가되어 전체 번들 크기가 늘어난다(원소 전용 판 절단 경계는 `scripts/element_edition.js --check`로 유지한다).
- 기기 서체와 SVG·기본 획이 섞인 작은 크기(16–24px)나 조밀한 기호 매핑(`$` 등)은 서체 환경에 따라 획 무게와 판독 차이가 생길 수 있어 작업실 검수가 필요하다.

### Risks
- 실험 형식(`draft-mixed`)으로 저장한 문서는 향후 정식 판(`3.0`) 승격 시 이행 안내가 필요할 수 있다.
- 구버전 편집기가 `draft-mixed` 문서를 덮어쓰면 혼합 설정을 잃을 수 있으므로 글꼴 묶음 저장 시 원본·사본과 의존성(`environment`)을 분리해 안내한다.

## Related Documents

- PLAN-SOURCE-001 개요(저장소 전용 `docs/PLAN/jamo-sources/README.md`) · 실행 계획(저장소 전용 `docs/PLAN/jamo-sources/plan.md`)
- [글꼴 모양·재료·디자인](../ARCHITECTURE/shape-material-design.md) · [공개 표면 지도](../ARCHITECTURE/public-surface.md) · [용어집](../GLOSSARY.md)
- [ADR-015 글꼴 파일 내보내기](ADR-015-font-file-export.md) · [ADR-025 한글 조립 디자인](ADR-025-hangul-composition-design.md) · [ADR-032 한글 구조·조립 설계](ADR-032-hangul-structure-and-materials.md) · [ADR-038 공개 표면의 세 층](ADR-038-public-surface-tiers.md) · [ADR-039 기기 글꼴의 배치와 선택형 맞춤](ADR-039-device-font-fit.md)
- [검증 방법](../../TESTING.md)

## Change Log
- 2026-12-15: 사용자 승인("추천안으로 모두 적용", D47–D53)에 따라 PLAN-SOURCE-001(SOURCE S0–S6)의 실험 opt-in 범위와 보류 경계(D52)를 확정해 로컬 `master`에 반영했다.
