(function (global) {
  "use strict";

  var VERSION = "0.1.9";

  /* 파일 지도 — 본문은 서른 구획(§1–§30)이다. `grep '§12'`처럼 번호로 간다(ADR-037 1단계, 2026-11-06). 구획 주석은
   * `── §N 제목 ── 설명` 꼴의 한 줄 주석이고 BEGIN/END GENERATED 구간 밖에만 있다.
   *  §1  상태·캐시·상수·표
   *  §2  한글 분해와 텍스트 모델
   *  §3  DOM 그리기
   *  §4  바탕 요소 옵션 읽기(ADR-002)
   *  §5  기기 글꼴 맞춤(ADR-023)
   *  §6  문자 재료·글자 매핑(ADR-032)
   *  §7  뼈대·고정 글꼴 모양(ADR-024·026·028·030)
   *  §8  디자인 등록·검증(ADR-025 §2)
   *  §9  해석기(ADR-025 §3–4)
   *  §10 원소 노드 짓기(ADR-024)
   *  §11 머리 음절 2층 재귀·합친 노드 조각(ADR-024 §2, ADR-030 §4)
   *  §12 네모꼴 나누기 맞춤(ADR-034 §5)
   *  §13 노드 측정 공통
   *  §14 바탕 요소 스타일 읽기
   *  §15 구조 비교·관리 root·원문
   *  §16 그리기 일감
   *  §17 관찰과 다시 해석
   *  §18 등록부·연결 감시·refit·pending
   *  §19 고르기·복사
   *  §20 공개 API
   *  §21 그림자 트리의 코어·확장 CSS
   *  §22 글꼴 CSS 받기(ADR-019·020)
   *  §23 custom element 정의·bootstrap
   *  §24 평문 모드
   *  §25 씨앗(ADR-016)
   *  §26 벡터 자소·칸 계약 그림 세트(ADR-013·024)
   *  §27 자소판 칸 문서(Firefox·Chromium)
   *  §28 모듈 대기열·한글 글꼴 탐지
   *  §29 한 줄 설치
   *  §30 공개 객체와 내보내기
   */

  /* 페이지 스크립트가 둔 전역만 읽는다. 끼워 넣은 마크업의 id·name과 프레임 이름도 window에서 읽히지만 제 속성은 아니다 — 남이 쓴 글이
   * 설정이 되지 않게 하고, 읽기만 해도 던지는 다른 출처의 프레임도 건너뛴다 */
  function pageGlobal(name) {
    return Object.prototype.hasOwnProperty.call(global, name) ? global[name] : undefined;
  }

  /* FontKkuConfig의 값 하나 — 읽지 못하면 없는 것이다 */
  function pageConfig(key) {
    try {
      var config = pageGlobal("FontKkuConfig");
      return config ? config[key] : undefined;
    } catch (error) {
      return undefined;
    }
  }

  /* 보안 정책이 nonce로만 허락하는 쪽(style-src 'nonce-…')에서 런타임이 만드는 <link>·<style>·<script>가 막히지 않게, 런타임을 실은 태그의
   * nonce를 물려준다. 태그가 없는 ESM은 FontKkuConfig.nonce로 준다. 문서에 붙은 태그의 nonce 속성은 브라우저가 비우므로 프로퍼티로 읽는다 */
  var TAG_NONCE = "";

  function takeNonce(script) {
    TAG_NONCE = TAG_NONCE || (script && (script.nonce || (typeof script.getAttribute === "function" && script.getAttribute("nonce")))) || "";
  }

  function withNonce(node) {
    var given = pageConfig("nonce");
    var nonce = typeof given === "string" && given ? given : TAG_NONCE;
    if (nonce) { node.setAttribute("nonce", nonce); }
    return node;
  }

  function isScriptTag(node) {
    return Boolean(node) && typeof node.tagName === "string" && /^script$/i.test(node.tagName);
  }

  /* 지금 실행하는 <script>. 코드를 받아 스스로 실행하는 로더(qiankun 따위)는 document에 제 currentScript를 두고, 그때 원래 getter는 null이라
   * document.currentScript를 먼저 읽는다. name="currentScript"인 그림·양식·프레임이 그 이름을 가리면(<script>는 가리지 못한다) 원래 getter로
   * 읽는다 — 가린 노드의 주소에서 스크립트를 받지 않고, 가려도 제 태그를 읽는다. 다른 출처의 프레임은 읽기만 해도 던진다 */
  function runningScript() {
    if (typeof document === "undefined") {
      return null;
    }
    try {
      var named = document.currentScript;
      if (isScriptTag(named)) { return named; }
    } catch (error) { /* 아래에서 읽는다 */ }
    try {
      var script = Object.getOwnPropertyDescriptor(Document.prototype, "currentScript").get.call(document);
      return isScriptTag(script) ? script : null;
    } catch (error) {
      return null;
    }
  }

  /* 페이지당 런타임은 하나다. classic <script>와 ESM 진입점(이 파일을 side
   * effect로 import한다)이 함께 로드되면 두 인스턴스가 host 상태·observer·
   * stylesheet 리스너를 따로 가져 서로의 host를 모른다. custom element
   * 레지스트리처럼 먼저 로드된 쪽이 이기고, 버전이 다르면 한 번 경고한다. */
  var EXISTING_RUNTIME = pageGlobal("FontKku");
  if (EXISTING_RUNTIME &&
      typeof EXISTING_RUNTIME.render === "function" &&
      typeof EXISTING_RUNTIME.renderText === "function" &&
      typeof EXISTING_RUNTIME.version === "string") {
    if (EXISTING_RUNTIME.version !== VERSION && typeof console !== "undefined" && console.warn) {
      console.warn("font-kku: runtime " + EXISTING_RUNTIME.version +
        " is already loaded; this copy (" + VERSION + ") reuses it");
    }
    /* 이 사본을 실은 한 줄 설치 태그가 부른 글꼴·확장·세트(data-fonts·data-addons·data-jamo-sets)는 이미 실린 런타임에
     * 넘긴다 — 그 고리가 없는 옛 런타임이면 무시된다고 알린다 */
    var laterTag = runningScript();
    if (laterTag && laterTag.src &&
        (laterTag.getAttribute("data-fonts") !== null || laterTag.getAttribute("data-addons") !== null ||
          laterTag.getAttribute("data-jamo-sets") !== null)) {
      var takeTag = typeof Symbol === "function" ? EXISTING_RUNTIME[Symbol.for("font-kku.scriptTag")] : null;
      if (typeof takeTag === "function") {
        takeTag(laterTag, VERSION);
      } else if (typeof console !== "undefined" && console.warn) {
        console.warn("font-kku: runtime " + EXISTING_RUNTIME.version + " is already loaded and ignores data-fonts, " +
          "data-addons and data-jamo-sets on another font-kku.js tag — put them on the first tag");
      }
    }
    if (typeof module !== "undefined" && module.exports) {
      module.exports = EXISTING_RUNTIME;
    }
    return;
  }


  /* ── §1 상태·캐시·상수·표 ── STATE·GLYPH_CACHE·MODEL_CACHE, 깊이·짓는 방식 상수, 한글 표, 생성 표 render-plan, 자리 표 공개 사본, 모델 사본·LRU */
  var STATE = new WeakMap();
  /* 작은 표와 완성 음절이 아닌 글자는 열쇠로 찾는다. */
  var GLYPH_CACHE = new Map();
  /* 0은 빈칸이다. 같은 나누기에서 서로 다른 완성 음절을 많이 쓰면 음절마다
   * 16비트 한 칸으로 같은 LRU의 항목을 찾는다. 짧은 글에는 표를 만들지 않는다. */
  var GLYPH_SLOTS = [null];
  var SYLLABLE_SLOT_THRESHOLD = 512;
  /* 캐시 키에 depth 조합이 들어가므로 조합을 섞어 쓰는 페이지에서는 실효
   * 용량이 조합 수만큼 나뉜다. LRU라 정확성에는 영향이 없고, 통상 페이지는
   * 한 조합만 쓴다 — 6조합을 동시에 섞는 극단 케이스를 위해 넉넉히 잡는다. */
  var GLYPH_CACHE_MAX = 4096;
  var MODEL_CACHE = new Map();
  /* 나누기마다 마지막으로 만든 문장 하나를 가리킨다. 문장 캐시에서 빠지면 같이 놓는다. */
  var RECENT_MODELS = new Map();
  var MODEL_CACHE_MAX = 64;
  /* 모델 한 개는 글자당 수백 바이트다. 긴 host를 키 입력마다 다시 그리는
   * 에디터가 64벌을 붙잡지 않도록 항목 수와 함께 총 글자 수로도 묶는다. 긴
   * 텍스트는 그대로 반복되는 일이 드물어 캐시하지 않는다. */
  var MODEL_CACHE_MAX_CHARS = 16384;
  var MODEL_CACHE_ENTRY_MAX_CHARS = 2048;
  var modelCacheChars = 0;
  var DEFAULT_FONT = "sebul";
  /* '고르지 않음'의 이름(spec/fonts.json unchosenFont, 결정 D34). font가 이 이름이면 글꼴을 밝히지 않은 바탕 요소와 같다 — 기본
   * 글꼴을 기본 글꼴 모양으로 그린다. 글꼴을 고르는 화면·주소가 기본을 값으로 적을 수 있게 한 이름이고, 글꼴 id로는 쓸 수 없다 */
  var UNCHOSEN_FONT = "auto";
  var DEFAULT_EXPRESSION_MODE = "sebeol";
  /* 자모 분해 깊이는 서로 독립인 두 옵션이다: 합자 모음(ㅘ ㅢ 계열)을 어떻게
   * 그릴지와 겹받침(ㄼ 계열)을 어떻게 그릴지. --fy-jamo-depth는 두 값을 한 번에
   * 정하는 shorthand이고, longhand가 선언되면 shorthand보다 우선한다. */
  var DEFAULT_VOWEL_DEPTH = "split";
  var DEFAULT_CODA_DEPTH = "split";
  var VOWEL_DEPTHS = { split: true, whole: true, syllable: true };
  var CODA_DEPTHS = { split: true, whole: true };
  var JAMO_DEPTH_SHORTHANDS = {
    atomic: { vowel: "split", coda: "split" },
    composite: { vowel: "whole", coda: "whole" },
    syllable: { vowel: "syllable", coda: "whole" }
  };
  /* 짓는 방식(ADR-034): 프리셋 하나 = 음절 나누기(모음·받침) × 조각 깊이(none 자모 그대로 · pieces 다른 자모로 한 번 ·
   * origins 원형 8·천지인까지). auto는 고르지 않음 — 아래 수준(디자인·글꼴·모양)이 정한다. 아무것도 고르지 않으면 지금 출력 그대로다 */
  var COMPOSITION_PRESETS = {
    auto: null,
    syllable: { vowel: "syllable", coda: "whole", pieces: "none" },
    whole: { vowel: "whole", coda: "whole", pieces: "none" },
    jamo: { vowel: "split", coda: "split", pieces: "none" },
    pieces: { vowel: "split", coda: "split", pieces: "pieces" },
    origins: { vowel: "split", coda: "split", pieces: "origins" }
  };
  var COMPOSITION_PIECES = { none: true, pieces: true, origins: true };
  var SUPPORTED_FONT_CONTRACT = 2;
  var CONTRACT_WARNINGS = {};
  var FONT_ALIASES = {
    "default": "sebul",
    "classic": "sebul",
    "gothic2": "gothic"
  };

  var HANGUL_BASE = 0xac00;
  var HANGUL_END = 0xd7a3;
  var HANGUL_TABLES = {
    choseong: [
      "ᄀ", "ᄁ", "ᄂ", "ᄃ", "ᄄ", "ᄅ", "ᄆ", "ᄇ", "ᄈ", "ᄉ",
      "ᄊ", "ᄋ", "ᄌ", "ᄍ", "ᄎ", "ᄏ", "ᄐ", "ᄑ", "ᄒ"
    ],
    jungseong: [
      "ᅡ", "ᅢ", "ᅣ", "ᅤ", "ᅥ", "ᅦ", "ᅧ", "ᅨ", "ᅩ", "ᅪ",
      "ᅫ", "ᅬ", "ᅭ", "ᅮ", "ᅯ", "ᅰ", "ᅱ", "ᅲ", "ᅳ", "ᅴ", "ᅵ"
    ],
    jongseong: [
      "", "ᆨ", "ᆩ", "ᆪ", "ᆫ", "ᆬ", "ᆭ", "ᆮ", "ᆯ", "ᆰ",
      "ᆱ", "ᆲ", "ᆳ", "ᆴ", "ᆵ", "ᆶ", "ᆷ", "ᆸ", "ᆹ", "ᆺ",
      "ᆻ", "ᆼ", "ᆽ", "ᆾ", "ᆿ", "ᇀ", "ᇁ", "ᇂ"
    ],
    splitJungseong: {
      "ᅪ": { parts: ["ᅩ", "ᅡ"], display: ["ᅩ", "ᅡ"], layout: "split-right" },
      "ᅫ": { parts: ["ᅩ", "ᅢ"], display: ["ᅩ", "ᅢ"], layout: "split-right" },
      "ᅬ": { parts: ["ᅩ", "ᅵ"], display: ["ᅩ", "ᅵ"], layout: "split-right" },
      "ᅯ": { parts: ["ᅮ", "ᅥ"], display: ["ᅮ", "ᅥ"], layout: "split-right" },
      "ᅰ": { parts: ["ᅮ", "ᅦ"], display: ["ᅮ", "ᅦ"], layout: "split-right" },
      "ᅱ": { parts: ["ᅮ", "ᅵ"], display: ["ᅮ", "ᅵ"], layout: "split-right" },
      "ᅴ": { parts: ["ᅳ", "ᅵ"], display: ["ᅳ", "ᅵ"], layout: "split-right" }
    },
    bottomJungseong: {
      "ᅩ": true,
      "ᅭ": true,
      "ᅮ": true,
      "ᅲ": true,
      "ᅳ": true
    },
    doubleJongseong: {
      "ᆪ": { parts: ["ᆨ", "ᆺ"], display: ["ᆨ", "ᆺ"], layout: "double" },
      "ᆬ": { parts: ["ᆫ", "ᆽ"], display: ["ᆫ", "ᆽ"], layout: "double" },
      "ᆭ": { parts: ["ᆫ", "ᇂ"], display: ["ᆫ", "ᇂ"], layout: "double" },
      "ᆰ": { parts: ["ᆯ", "ᆨ"], display: ["ᆯ", "ᆨ"], layout: "double" },
      "ᆱ": { parts: ["ᆯ", "ᆷ"], display: ["ᆯ", "ᆷ"], layout: "double" },
      "ᆲ": { parts: ["ᆯ", "ᆸ"], display: ["ᆯ", "ᆸ"], layout: "double" },
      "ᆳ": { parts: ["ᆯ", "ᆺ"], display: ["ᆯ", "ᆺ"], layout: "double" },
      "ᆴ": { parts: ["ᆯ", "ᇀ"], display: ["ᆯ", "ᇀ"], layout: "double" },
      "ᆵ": { parts: ["ᆯ", "ᇁ"], display: ["ᆯ", "ᇁ"], layout: "double" },
      "ᆶ": { parts: ["ᆯ", "ᇂ"], display: ["ᆯ", "ᇂ"], layout: "double" },
      "ᆹ": { parts: ["ᆸ", "ᆺ"], display: ["ᆸ", "ᆺ"], layout: "double" }
    }
  };
  var SPRITE_JAMO_TABLES = {
    consonant: [
      "ㄱ", "ㄲ", "ㄴ", "ㄷ", "ㄸ", "ㄹ", "ㅁ", "ㅂ", "ㅃ", "ㅅ",
      "ㅆ", "ㅇ", "ㅈ", "ㅉ", "ㅊ", "ㅋ", "ㅌ", "ㅍ", "ㅎ"
    ],
    vowel: [
      "ㅏ", "ㅐ", "ㅑ", "ㅒ", "ㅓ", "ㅔ", "ㅕ", "ㅖ", "ㅗ", "ㅘ",
      "ㅙ", "ㅚ", "ㅛ", "ㅜ", "ㅝ", "ㅞ", "ㅟ", "ㅠ", "ㅡ", "ㅢ", "ㅣ"
    ],
    // 겹받침 통짜(coda-depth: whole) 칸 — 시트 4행째(선택 확장). 종성 순서.
    codaCluster: [
      "ㄳ", "ㄵ", "ㄶ", "ㄺ", "ㄻ", "ㄼ", "ㄽ", "ㄾ", "ㄿ", "ㅀ", "ㅄ"
    ]
  };
  /* BEGIN GENERATED render-plan */
  var COMPOSED_PLACEMENT = {"split:split":{"bottom:none":{"head":[],"choseong":["t"],"jungseong":["m"],"jongseong":[]},"bottom:single":{"head":[],"choseong":["tt"],"jungseong":["mt"],"jongseong":["b"]},"bottom:double":{"head":[],"choseong":["tt"],"jungseong":["mt"],"jongseong":["bl","br"]},"right:none":{"head":[],"choseong":["tlo"],"jungseong":["tro"],"jongseong":[]},"right:single":{"head":[],"choseong":["tlc"],"jungseong":["trc"],"jongseong":["brs"]},"right:double":{"head":[],"choseong":["tlc"],"jungseong":["trc"],"jongseong":["blr","brd"]},"split-right:none":{"head":[],"choseong":["tls"],"jungseong":["ml","trs"],"jongseong":[]},"split-right:single":{"head":[],"choseong":["ttl"],"jungseong":["mtl","ttr"],"jongseong":["bbrs"]},"split-right:double":{"head":[],"choseong":["ttl"],"jungseong":["mtl","ttr"],"jongseong":["bbl","bbrd"]}},"split:whole":{"bottom:none":{"head":[],"choseong":["t"],"jungseong":["m"],"jongseong":[]},"bottom:single":{"head":[],"choseong":["tt"],"jungseong":["mt"],"jongseong":["b"]},"bottom:double":{"head":[],"choseong":["tt"],"jungseong":["mt"],"jongseong":["bw"]},"right:none":{"head":[],"choseong":["tlo"],"jungseong":["tro"],"jongseong":[]},"right:single":{"head":[],"choseong":["tlc"],"jungseong":["trc"],"jongseong":["brs"]},"right:double":{"head":[],"choseong":["tlc"],"jungseong":["trc"],"jongseong":["brw"]},"split-right:none":{"head":[],"choseong":["tls"],"jungseong":["ml","trs"],"jongseong":[]},"split-right:single":{"head":[],"choseong":["ttl"],"jungseong":["mtl","ttr"],"jongseong":["bbrs"]},"split-right:double":{"head":[],"choseong":["ttl"],"jungseong":["mtl","ttr"],"jongseong":["bbw"]}},"whole:split":{"bottom:none":{"head":[],"choseong":["t"],"jungseong":["m"],"jongseong":[]},"bottom:single":{"head":[],"choseong":["tt"],"jungseong":["mt"],"jongseong":["b"]},"bottom:double":{"head":[],"choseong":["tt"],"jungseong":["mt"],"jongseong":["bl","br"]},"right:none":{"head":[],"choseong":["tlo"],"jungseong":["tro"],"jongseong":[]},"right:single":{"head":[],"choseong":["tlc"],"jungseong":["trc"],"jongseong":["brs"]},"right:double":{"head":[],"choseong":["tlc"],"jungseong":["trc"],"jongseong":["blr","brd"]},"split-right:none":{"head":[],"choseong":["tls"],"jungseong":["mw"],"jongseong":[]},"split-right:single":{"head":[],"choseong":["ttl"],"jungseong":["mtw"],"jongseong":["bbrs"]},"split-right:double":{"head":[],"choseong":["ttl"],"jungseong":["mtw"],"jongseong":["bbl","bbrd"]}},"whole:whole":{"bottom:none":{"head":[],"choseong":["t"],"jungseong":["m"],"jongseong":[]},"bottom:single":{"head":[],"choseong":["tt"],"jungseong":["mt"],"jongseong":["b"]},"bottom:double":{"head":[],"choseong":["tt"],"jungseong":["mt"],"jongseong":["bw"]},"right:none":{"head":[],"choseong":["tlo"],"jungseong":["tro"],"jongseong":[]},"right:single":{"head":[],"choseong":["tlc"],"jungseong":["trc"],"jongseong":["brs"]},"right:double":{"head":[],"choseong":["tlc"],"jungseong":["trc"],"jongseong":["brw"]},"split-right:none":{"head":[],"choseong":["tls"],"jungseong":["mw"],"jongseong":[]},"split-right:single":{"head":[],"choseong":["ttl"],"jungseong":["mtw"],"jongseong":["bbrs"]},"split-right:double":{"head":[],"choseong":["ttl"],"jungseong":["mtw"],"jongseong":["bbw"]}},"syllable:split":{"bottom:none":{"head":[],"choseong":["t"],"jungseong":["m"],"jongseong":[]},"bottom:single":{"head":[],"choseong":["tt"],"jungseong":["mt"],"jongseong":["b"]},"bottom:double":{"head":[],"choseong":["tt"],"jungseong":["mt"],"jongseong":["bl","br"]},"right:none":{"head":[],"choseong":["tlo"],"jungseong":["tro"],"jongseong":[]},"right:single":{"head":[],"choseong":["tlc"],"jungseong":["trc"],"jongseong":["brs"]},"right:double":{"head":[],"choseong":["tlc"],"jungseong":["trc"],"jongseong":["blr","brd"]},"split-right:none":{"head":["hs"],"choseong":[],"jungseong":["trs"],"jongseong":[]},"split-right:single":{"head":["hts"],"choseong":[],"jungseong":["ttr"],"jongseong":["bbrs"]},"split-right:double":{"head":["hts"],"choseong":[],"jungseong":["ttr"],"jongseong":["bbl","bbrd"]}},"syllable:whole":{"bottom:none":{"head":[],"choseong":["t"],"jungseong":["m"],"jongseong":[]},"bottom:single":{"head":[],"choseong":["tt"],"jungseong":["mt"],"jongseong":["b"]},"bottom:double":{"head":[],"choseong":["tt"],"jungseong":["mt"],"jongseong":["bw"]},"right:none":{"head":[],"choseong":["tlo"],"jungseong":["tro"],"jongseong":[]},"right:single":{"head":[],"choseong":["tlc"],"jungseong":["trc"],"jongseong":["brs"]},"right:double":{"head":[],"choseong":["tlc"],"jungseong":["trc"],"jongseong":["brw"]},"split-right:none":{"head":["hs"],"choseong":[],"jungseong":["trs"],"jongseong":[]},"split-right:single":{"head":["hts"],"choseong":[],"jungseong":["ttr"],"jongseong":["bbrs"]},"split-right:double":{"head":["hts"],"choseong":[],"jungseong":["ttr"],"jongseong":["bbw"]}}};
  var RENDER_ROLES = {"head":"head","choseong":"choseong","jungMain":"jung-main","jungBase":"jung-base","jungTail":"jung-tail","jungCluster":"jung-cluster","jongMain":"jong-main","jongLeft":"jong-left","jongRight":"jong-right","jongCluster":"jong-cluster"};
  /* END GENERATED render-plan */

  /* 세 공개 프리셋은 그릴 때 읽는 표를 안쪽의 배열까지 얼려 함께 쓴다.
   * 다른 깊이 조합은 계속 안에서만 쓴다. */
  var PUBLIC_PLACEMENT_TABLES = deepFreeze({
    atomic: COMPOSED_PLACEMENT["split:split"],
    composite: COMPOSED_PLACEMENT["whole:whole"],
    syllable: COMPOSED_PLACEMENT["syllable:whole"]
  });

  /* 한글 자모는 보통 한 칸이고, 합자 모음과 겹받침은 두 칸까지 쓴다.
   * 원래 자모와 표시용 자모는 내용이 같아도 고칠 수 있는 사본을 따로 준다. */
  function copyParts(items) {
    if (items.length === 1) { return [items[0]]; }
    if (items.length === 2) { return [items[0], items[1]]; }
    return items.length ? items.slice() : [];
  }

  /* 내부에는 초성 순번과 조합별 모음·받침·배치를 둔다. 호출자가 고칠 수 있는
   * 원래 자모와 표시용 자모는 한글 사본마다 서로 다른 배열로 돌려준다. */
  function copyGlyph(glyph, index) {
    if (glyph.kind !== "hangul") {
      return {
        type: "glyph",
        index: index,
        source: glyph.source,
        kind: glyph.kind,
        vowelDepth: glyph.depth.vowel,
        codaDepth: glyph.depth.coda
      };
    }
    return {
      type: "glyph",
      index: index,
      source: glyph.source,
      kind: glyph.kind,
      vowelDepth: glyph.depth.vowel,
      codaDepth: glyph.depth.coda,
      sourceJamo: {
        choseong: HANGUL_TABLES.choseong[glyph.choseongIndex],
        jungseong: glyph.jung.source,
        jongseong: glyph.jong.source
      },
      jamo: {
        choseong: [HANGUL_TABLES.choseong[glyph.choseongIndex]],
        jungseong: copyParts(glyph.jung.parts),
        jongseong: copyParts(glyph.jong.parts)
      },
      display: resolveDisplay(glyph),
      topology: {
        jungLayout: glyph.topology.jungLayout,
        jongLayout: glyph.topology.jongLayout,
        placementKey: glyph.topology.placementKey,
        layoutBucket: glyph.topology.layoutBucket
      }
    };
  }

  function publicWord(children, index) {
    return { type: "word", index: index, children: children };
  }

  function copyLineChild(child, index) {
    if (child.type === "word") {
      return publicWord(child.children.map(copyGlyph), index);
    }
    return { type: child.type, index: index, raw: child.raw, count: child.count, kind: child.kind };
  }

  function copyLine(line) {
    return { type: line.type, index: line.index, children: line.children.map(copyLineChild) };
  }

  function copyModel(model) {
    return { lines: model.lines.map(copyLine) };
  }

  /* Bounded LRU access: reads refresh recency, writes evict the oldest key. */

  function cacheGet(cache, key) {
    if (!cache.has(key)) {
      return undefined;
    }
    var value = cache.get(key);
    cache.delete(key);
    cache.set(key, value);
    return value;
  }

  /* 글자 캐시는 긴 글 한 줄에도 가득 찬다. 글자마다 Map에서 지우고 다시 넣거나
   * 오래된 열쇠를 찾는 대신 두 조회 경로의 사용 순서를 함께 잇는다. 끝 표시의 next가 가장
   * 오래된 글자이고 prev가 마지막으로 쓴 글자다. */
  var GLYPH_END = {};
  GLYPH_END.prev = GLYPH_END;
  GLYPH_END.next = GLYPH_END;

  function unlinkGlyph(entry) {
    entry.prev.next = entry.next;
    entry.next.prev = entry.prev;
  }

  function appendRecentGlyph(entry) {
    entry.prev = GLYPH_END.prev;
    entry.next = GLYPH_END;
    entry.prev.next = entry;
    GLYPH_END.prev = entry;
    return entry.value;
  }

  function cachedGlyph(entry, copied) {
    if (!entry) { return null; }
    /* 한 번이라도 문장에 내준 결과는 캐시에서 빠진 뒤에도 문장이 읽을 수 있다. */
    if (!copied) { entry.copyOnly = false; }
    if (entry.next === GLYPH_END) { return entry.value; }
    unlinkGlyph(entry);
    return appendRecentGlyph(entry);
  }

  /* 표를 만들 때 Map에 있던 같은 나누기의 완성 음절만 옮긴다. 항목과 사용 순서는 유지한다. */
  function indexSyllables(depth) {
    var table = new Uint16Array(HANGUL_END - HANGUL_BASE + 1);
    GLYPH_CACHE.forEach(function (entry, key) {
      if (entry.value.kind === "hangul" && entry.value.depth === depth) {
        table[key - depth.block - HANGUL_BASE] = entry.slot;
        GLYPH_CACHE.delete(key);
      }
    });
    depth.slotBySyllable = table;
  }

  function forgetGlyph(entry) {
    var depth = entry.value.kind === "hangul" && entry.value.depth;
    if (depth && depth.slotBySyllable) {
      depth.slotBySyllable[entry.key - depth.block - HANGUL_BASE] = 0;
    } else {
      GLYPH_CACHE.delete(entry.key);
    }
    if (depth) {
      depth.syllableCount -= 1;
      if (!depth.syllableCount) { depth.slotBySyllable = null; }
    }
    unlinkGlyph(entry);
  }

  /* 사용 순서와 조회표에서 먼저 떼고 같은 번호에 새 글자를 넣는다. */
  function glyphSlot(key) {
    if (GLYPH_SLOTS.length > GLYPH_CACHE_MAX) {
      var oldest = GLYPH_END.next;
      forgetGlyph(oldest);
      oldest.key = key;
      return oldest;
    }
    var entry = { key: key, value: null, prev: null, next: null, slot: GLYPH_SLOTS.length, copyOnly: false };
    GLYPH_SLOTS.push(entry);
    return entry;
  }

  function cacheGlyph(entry, value, copied) {
    entry.value = value;
    entry.copyOnly = copied === true;
    var key = entry.key;
    var depth = value.kind === "hangul" && value.depth;
    if (depth) {
      depth.syllableCount += 1;
      if (!depth.slotBySyllable && depth.syllableCount >= SYLLABLE_SLOT_THRESHOLD) {
        indexSyllables(depth);
      }
    }
    if (depth && depth.slotBySyllable) {
      depth.slotBySyllable[key - depth.block - HANGUL_BASE] = entry.slot;
    } else {
      GLYPH_CACHE.set(key, entry);
    }
    return appendRecentGlyph(entry);
  }

  /* ── §2 한글 분해와 텍스트 모델 ── 표현 방식·나누기 정규화, 음절 → 자모(decomposeGlyph), 줄·낱말·글자·공백 분절(Intl.Segmenter), createTextModel */
  function normalizeExpressionMode(value) {
    var normalized = String(value || "").trim().toLowerCase();
    if (normalized === "general" || normalized === "gothic") {
      return "general";
    }
    return DEFAULT_EXPRESSION_MODE;
  }

  /* Jamo depth is the decomposition axis and is independent of the expression
   * mode: expression mode declares the design (sebeol vs general), depth
   * declares how many nodes a cluster jamo becomes. Neither derives the other,
   * so any font may pick any combination. */
  function normalizeKeyword(value, allowed, fallback) {
    var normalized = String(value == null ? "" : value).trim().toLowerCase();
    return own(allowed, normalized) ? normalized : fallback;
  }

  /* 모음·받침 나누기 조합마다 UTF-16 한 칸의 범위를 배정한다. 0을 비워 두어
   * U+0000도 캐시에 넣고, 빈 글자와 여러 칸짜리 글자는 문자열 열쇠를 쓴다.
   * 초성 19개와 조합별 모음 21개·받침 28개는 음절을 가리지 않고 내부에서
   * 함께 읽는다. 원래 자모와 표시용 자모는 사본을 낼 때 따로 만든다. */
  var GLYPH_DEPTHS = Object.create(null);
  Object.keys(COMPOSED_PLACEMENT).forEach(function (combo, index) {
    var parts = combo.split(":");
    if (!GLYPH_DEPTHS[parts[0]]) { GLYPH_DEPTHS[parts[0]] = Object.create(null); }
    GLYPH_DEPTHS[parts[0]][parts[1]] = {
      block: (index + 1) * 65536,
      vowel: parts[0],
      coda: parts[1],
      plans: COMPOSED_PLACEMENT[combo],
      slotBySyllable: null,
      syllableCount: 0,
      layouts: Object.create(null),
      vowels: [],
      codas: []
    };
  });

  /* 자주 쓰는 약칭은 위 표의 한 칸을 바로 가리킨다. 직접 고른 깊이는 모음부터 읽는다. */
  var DEFAULT_GLYPH_DEPTH = GLYPH_DEPTHS[DEFAULT_VOWEL_DEPTH][DEFAULT_CODA_DEPTH];
  var GLYPH_SHORTHANDS = Object.create(null);
  Object.keys(JAMO_DEPTH_SHORTHANDS).forEach(function (name) {
    var depth = JAMO_DEPTH_SHORTHANDS[name];
    GLYPH_SHORTHANDS[name] = GLYPH_DEPTHS[depth.vowel][depth.coda];
  });

  function glyphDepth(depth) {
    if (depth == null) { return DEFAULT_GLYPH_DEPTH; }
    if (typeof depth === "object") {
      var vowel = normalizeKeyword(depth.vowel, VOWEL_DEPTHS, DEFAULT_VOWEL_DEPTH);
      var coda = normalizeKeyword(depth.coda, CODA_DEPTHS, DEFAULT_CODA_DEPTH);
      return GLYPH_DEPTHS[vowel][coda];
    }
    return GLYPH_SHORTHANDS[String(depth).trim().toLowerCase()] || DEFAULT_GLYPH_DEPTH;
  }

  function isHangulSyllable(char) {
    var code = char && char.codePointAt ? char.codePointAt(0) : undefined;
    return code !== undefined && code >= HANGUL_BASE && code <= HANGUL_END;
  }

  function codeInRanges(code, ranges) {
    var low = 0;
    var high = ranges.length - 1;
    while (low <= high) {
      var mid = (low + high) >>> 1;
      if (code < ranges[mid][0]) { high = mid - 1; }
      else if (code > ranges[mid][1]) { low = mid + 1; }
      else { return true; }
    }
    return false;
  }

  /* 완성 음절에 방점·결합 부호·받침 등이 더 붙은 글자는 묶음 전체를 그대로 표시한다. */
  function plainGlyphKind(char) {
    if (/^[A-Za-z]$/u.test(char)) {
      return "latin";
    }

    /* 숫자·문장부호는 코드 포인트 하나일 때만 고른다. 긴 결합열 전체를 배열로 풀 필요가 없다. */
    var code = typeof char === "string" ? char.codePointAt(0) : undefined;
    if (code === undefined || char.length !== (code > 0xffff ? 2 : 1)) { return "symbol"; }
    if (codeInRanges(code, GLYPH_NUMBER_RANGES)) {
      return "digit";
    }

    if (codeInRanges(code, GLYPH_PUNCTUATION_RANGES)) {
      return "punctuation";
    }

    return "symbol";
  }

  function resolveJungseong(jungseong, vowelDepth) {
    var split = HANGUL_TABLES.splitJungseong[jungseong];
    if (split) {
      if (!COMPOSED_PLACEMENT[vowelDepth + ":split"]["split-right:none"].head.length &&
          COMPOSED_PLACEMENT[vowelDepth + ":split"]["split-right:none"].jungseong.length === 1) {
        /* The layout stays split-right: the cluster vowel still occupies the
         * bottom and the right band, it is simply drawn as one glyph. */
        return {
          source: jungseong,
          parts: [jungseong],
          display: [jungseong],
          layout: split.layout
        };
      }

      /* split과 syllable 모두 base/tail 분해가 필요하다 — syllable은 display
       * 단계에서 base를 초성과 합쳐 head로 만든다. */
      return {
        source: jungseong,
        parts: split.parts.slice(),
        display: split.display.slice(),
        layout: split.layout
      };
    }

    return {
      source: jungseong,
      parts: [jungseong],
      display: [jungseong],
      layout: HANGUL_TABLES.bottomJungseong[jungseong] ? "bottom" : "right"
    };
  }

  function resolveJongseong(jongseong, codaDepth) {
    if (!jongseong) {
      return {
        source: "",
        parts: [],
        display: [],
        layout: "none"
      };
    }

    if (HANGUL_TABLES.doubleJongseong[jongseong]) {
      var pair = HANGUL_TABLES.doubleJongseong[jongseong];
      if (COMPOSED_PLACEMENT["split:" + codaDepth]["right:double"].jongseong.length === 1) {
        /* The layout stays double: the coda band still carries two consonants,
         * pre-shaped by the source font into one glyph. */
        return {
          source: jongseong,
          parts: [jongseong],
          display: [jongseong],
          layout: pair.layout
        };
      }

      return {
        source: jongseong,
        parts: pair.parts.slice(),
        display: pair.display.slice(),
        layout: pair.layout
      };
    }

    return {
      source: jongseong,
      parts: [jongseong],
      display: [jongseong],
      layout: "single"
    };
  }

  function resolveLayoutBucket(jung, jong) {
    var openness = jong.layout === "none" ? "open" : "closed";

    if (jung.layout === "right") {
      return "right-" + openness;
    }

    if (jung.layout === "bottom") {
      return "bottom-" + openness;
    }

    if (jung.layout === "split-right") {
      return "split-" + openness;
    }

    return "default";
  }

  function resolveSemanticAxis(jungLayout) {
    if (jungLayout === "split-right") {
      return "split";
    }
    return jungLayout || "default";
  }

  function resolveSemanticOpenState(jongLayout) {
    return jongLayout === "none" ? "open" : "closed";
  }

  function resolveSemanticFrame(glyph) {
    var topology = glyph && glyph.topology ? glyph.topology : {};
    return {
      axis: resolveSemanticAxis(topology.jungLayout),
      open: resolveSemanticOpenState(topology.jongLayout),
      jongCount: topology.jongLayout || "none"
    };
  }

  function applySemanticFrame(node, glyph, semanticRole) {
    if (!node) {
      return node;
    }

    var frame = resolveSemanticFrame(glyph);
    node.dataset.fyAxis = frame.axis;
    node.dataset.fyOpen = frame.open;
    node.dataset.fyJongCount = frame.jongCount;
    if (semanticRole) {
      node.dataset.fyRole = semanticRole;
    }
    return node;
  }

  /* 나누기별로 모음과 받침의 모양이 같은 음절은 자리와 배치표를 공유한다. */
  function glyphLayout(depth, jung, jong) {
    var row = depth.layouts[jung.layout];
    if (!row) {
      row = Object.create(null);
      depth.layouts[jung.layout] = row;
    }
    if (!row[jong.layout]) {
      var key = jung.layout + ":" + jong.layout;
      row[jong.layout] = {
        jungLayout: jung.layout,
        jongLayout: jong.layout,
        placementKey: key,
        plan: depth.plans[key],
        layoutBucket: resolveLayoutBucket(jung, jong)
      };
    }
    return row[jong.layout];
  }

  /* split/whole render one node per (resolved) jamo. syllable folds the
   * choseong and the *base* of a split vowel into a precomposed syllable
   * ("과" → "고" + ㅏ); a syllable without a split vowel is untouched and keeps
   * its choseong node ("밟" → ㅂ + ㅏ + ㄼ). `head` lives on the display side,
   * not on the logical `jamo` triple: the source jamo are unchanged, only what
   * gets drawn differs. */
  function resolveDisplay(glyph) {
    var jung = glyph.jung;
    if (!resolvePlacementPlan(glyph).head.length) {
      return {
        choseong: [HANGUL_TABLES.choseong[glyph.choseongIndex]],
        jungseong: copyParts(jung.display),
        jongseong: copyParts(glyph.jong.display)
      };
    }
    return {
      choseong: [],
      jungseong: jung.parts.slice(1),
      jongseong: copyParts(glyph.jong.display),
      head: [composePartialSyllable(glyph.choseongIndex, HANGUL_TABLES.jungseong.indexOf(jung.parts[0]))],
      /* head는 완성형이라 자모 선택자가 없다 — base 모음을 별도 표면으로 노출해
       * CSS가 ㅜ계/ㅗ계 head를 분기할 수 있게 한다 (data-jamo-base). */
      headBase: jung.parts[0]
    };
  }

  function decomposeGlyph(char, index, depth) {
    /* 숫자로 부른 결과가 같은 글자의 캐시에 남지 않게 */
    char = String(char === undefined || char === null ? "" : char);
    return immediateGlyph(char, index || 0, glyphDepth(depth));
  }

  /* 여기에서만 copyOnly를 켠다. 공개 사본을 즉시 만들고 내부 객체를 넘기지 않는다. */
  function immediateGlyph(char, index, depth) {
    return copyGlyph(modelGlyph(char, depth, true), index);
  }

  /* 내부 모델은 순번 없는 분해 결과를 읽기만 한다. 낱말 안의 순번은 공개 사본을 만들 때
   * 붙인다(copyLineChild의 Array.map이 두 번째 인자로 준다). 화면에 찍는 순번은 바탕 요소 안에서 따로 센다. */
  function modelGlyph(char, depthOptions, copied) {
    /* 결합 부호가 이어지면 한 글자도 긴 문장만큼 커진다. 문장 한도 밖의 글자는 따로 붙잡지 않는다. */
    var code = char.length === 1 ? char.charCodeAt(0) : -1;
    var cacheKey = code >= 0 ? depthOptions.block + code :
      char.length <= MODEL_CACHE_ENTRY_MAX_CHARS && depthOptions.block + " " + char;
    var syllableIndex = typeof char === "string" ? code - HANGUL_BASE : -1;
    var hangul = syllableIndex >= 0 && syllableIndex <= HANGUL_END - HANGUL_BASE;
    var cached = cacheKey && cachedGlyph(hangul && depthOptions.slotBySyllable ?
      GLYPH_SLOTS[depthOptions.slotBySyllable[syllableIndex]] : GLYPH_CACHE.get(cacheKey), copied);
    if (cached) { return cached; }

    if (!hangul) {
      var plainGlyph = {
        /* 큰 원문에서 자른 한 글자가 원문 전체를 캐시에 붙들지 않도록 짧은 열쇠 쪽에서 꺼낸다. */
        source: cacheKey && char.length > 1 ? cacheKey.slice(-char.length) : char,
        kind: plainGlyphKind(char),
        depth: depthOptions
      };
      if (cacheKey) { cacheGlyph(glyphSlot(cacheKey), plainGlyph, false); }
      return plainGlyph;
    }

    var choseongIndex = Math.floor(syllableIndex / (21 * 28));
    var jungseongIndex = Math.floor((syllableIndex % (21 * 28)) / 28);
    var jongseongIndex = syllableIndex % 28;

    var jung = depthOptions.vowels[jungseongIndex];
    var jong = depthOptions.codas[jongseongIndex];
    if (!jung) {
      jung = resolveJungseong(HANGUL_TABLES.jungseong[jungseongIndex], depthOptions.vowel);
      depthOptions.vowels[jungseongIndex] = jung;
    }
    if (!jong) {
      jong = resolveJongseong(HANGUL_TABLES.jongseong[jongseongIndex], depthOptions.coda);
      depthOptions.codas[jongseongIndex] = jong;
    }
    var topology = glyphLayout(depthOptions, jung, jong);

    /* 이전과 지금 모두 사본만 요청한 한글일 때만 내부 객체를 다시 채운다. */
    var entry = glyphSlot(cacheKey);
    var glyph = copied && entry.copyOnly ? entry.value : {
      source: "", kind: "hangul", depth: null, choseongIndex: 0, jung: null, jong: null, topology: null
    };
    glyph.source = char;
    glyph.depth = depthOptions;
    glyph.choseongIndex = choseongIndex;
    glyph.jung = jung;
    glyph.jong = jong;
    glyph.topology = topology;
    return cacheGlyph(entry, glyph, copied);
  }

  function getSpaceKind(raw) {
    if (/^[ ]+$/u.test(raw)) {
      return "space";
    }
    if (/^\t+$/u.test(raw)) {
      return "tab";
    }
    if (/^\u00a0+$/u.test(raw)) {
      return "nbsp";
    }
    return "mixed";
  }

  function isInlineSpace(char) {
    return char === " " || char === "\t" || char === "\u00a0";
  }

  /* 공백 한 칸은 내부에서만 공유한다. 순번과 고칠 수 있는 객체는 공개할 때 새로 준다. */
  var SINGLE_SPACE = { type: "space", raw: " ", count: 1, kind: "space" };
  var SINGLE_TAB = { type: "space", raw: "\t", count: 1, kind: "tab" };
  var SINGLE_NBSP = { type: "space", raw: "\u00a0", count: 1, kind: "nbsp" };

  function createSpace(raw, index, copy) {
    if (copy) {
      return { type: "space", index: index, raw: raw, count: raw.length, kind: getSpaceKind(raw) };
    }
    if (raw === " ") { return SINGLE_SPACE; }
    if (raw === "\t") { return SINGLE_TAB; }
    if (raw === "\u00a0") { return SINGLE_NBSP; }
    return { type: "space", raw: raw, count: raw.length, kind: getSpaceKind(raw) };
  }

  var GRAPHEME_CTOR = null;
  var GRAPHEME_SEGMENTER = null;

  /* 분절기를 늦게 설치하거나 교체하면 같은 문장의 글자 수도 달라질 수 있다. 이미 그린 바탕은 다시 그릴 때까지
   * 그때 쓴 분절기로 읽고, 새 모델은 바뀐 분절기로 시작한다. */
  function currentSegmenter() {
    var ctor = typeof Intl !== "undefined" && typeof Intl.Segmenter === "function" ? Intl.Segmenter : null;
    if (GRAPHEME_CTOR !== ctor) {
      GRAPHEME_SEGMENTER = ctor && new ctor(undefined, { granularity: "grapheme" });
      GRAPHEME_CTOR = ctor;
      MODEL_CACHE.clear();
      RECENT_MODELS.clear();
      modelCacheChars = 0;
    }
    return GRAPHEME_SEGMENTER;
  }

  /* 완성형 한글·호환 자모·인쇄용 ASCII·기본 공백뿐인 줄은 UTF-16 한 칸이 글자 하나다.
   * 첫가끝 자모, 결합 부호나 방점 등이 섞이면 줄째 분절기에 맡긴다. 줄바꿈은 먼저 나눈다. */
  var COMPLEX_TEXT = /[^\t\n\x20-\x7e\u00a0\u3131-\u318e\uac00-\ud7a3]/;

  function eachGrapheme(raw, segmenter, visit) {
    if (COMPLEX_TEXT.test(raw)) {
      eachCluster(raw, segmenter, visit);
    } else {
      for (var i = 0; i < raw.length; i += 1) { visit(raw[i]); }
    }
  }

  function eachCluster(raw, segmenter, visit) {
    if (segmenter) {
      var parts = segmenter.segment(raw);
      /* 순회자 없이 길이와 번호만 제공하는 분절기도 받는다. */
      if (typeof Symbol !== "function" || !parts[Symbol.iterator]) {
        parts = Array.from(parts);
      }
      for (var part of parts) { visit(part.segment); }
    } else {
      for (var char of raw) { visit(char); }
    }
  }

  /* 긴 문장의 공개 사본과 캐시에 남길 낱말은 보관 기간이 다르다. 같은 자리에서
   * 만들면 오래 남는 내부 배열과 함께 곧 버릴 자모 사본까지 오래 붙잡을 수 있다. */
  function copyWord(raw, start, end, depth) {
    var word = new Array(end - start);
    for (var i = start; i < end; i += 1) {
      word[i - start] = immediateGlyph(raw[i], i - start, depth);
    }
    return word;
  }

  function sameWord(glyphs, raw, start) {
    for (var i = 0; i < glyphs.length; i += 1) {
      if (glyphs[i].source !== raw[start + i]) { return false; }
    }
    return true;
  }

  /* 글자 하나가 한 칸인 줄만 여기로 들어온다. 같은 나누기와 같은 순번의 낱말을
   * 처음부터 끝까지 대조한다. 원문이나 DOM은 따로 보관하지 않는다. */
  function modelWord(raw, start, end, depth, previous) {
    if (previous && previous.type === "word" && previous.children.length === end - start &&
        sameWord(previous.children, raw, start)) {
      return previous;
    }
    var word = new Array(end - start);
    for (var i = start; i < end; i += 1) { word[i - start] = modelGlyph(raw[i], depth); }
    return { type: "word", children: word };
  }

  /* 글자 수를 미리 알 수 있는 낱말은 처음부터 그 크기로 만든다. 공백은 긴 원문의
   * 일부를 잘라 보관하는 대신 공백 문자만 모아 둔다. */
  function simpleLine(raw, index, depth, copy, prior) {
    var children = [];
    var i = 0;
    while (i < raw.length) {
      if (isInlineSpace(raw[i])) {
        var spaces = "";
        while (i < raw.length && isInlineSpace(raw[i])) {
          spaces += raw[i];
          i += 1;
        }
        children.push(createSpace(spaces, children.length, copy));
      } else {
        var start = i;
        while (i < raw.length && !isInlineSpace(raw[i])) { i += 1; }
        var at = children.length;
        if (copy) {
          children.push(publicWord(copyWord(raw, start, i, depth), at));
        } else {
          children.push(modelWord(raw, start, i, depth, prior && prior.children[at]));
        }
      }
    }
    return { type: "line", index: index, children: children.slice() };
  }

  function segmentLine(raw, index, depth, segmenter, copy, prior) {
    if (!COMPLEX_TEXT.test(raw)) { return simpleLine(raw, index, depth, copy, prior); }
    var children = [];
    var word = [];
    var space = "";

    /* 낱말과 공백 중 하나만 쌓인다. push 때 넉넉히 잡은 빈자리를 짧은 낱말과
     * 한 줄짜리 배열마다 오래 붙들지 않도록 마친 배열은 채운 크기로 복사한다. */
    function flush() {
      if (word.length) {
        children.push(copy ? publicWord(word.slice(), children.length) : { type: "word", children: word.slice() });
        word = [];
      } else if (space) {
        children.push(createSpace(space, children.length, copy));
        space = "";
      }
    }

    eachCluster(raw, segmenter, function (char) {
      if (isInlineSpace(char)) {
        if (word.length) { flush(); }
        space += char;
      } else {
        if (space) { flush(); }
        word.push(copy ? immediateGlyph(char, word.length, depth) : modelGlyph(char, depth));
      }
    });
    flush();

    return {
      type: "line",
      index: index,
      children: children.slice()
    };
  }

  function removeModel(key) {
    var entry = MODEL_CACHE.get(key);
    MODEL_CACHE.delete(key);
    modelCacheChars -= entry.chars;
    if (RECENT_MODELS.get(entry.depth) === entry) { RECENT_MODELS.delete(entry.depth); }
  }

  function cacheModel(key, entry) {
    var chars = entry.chars;
    if (MODEL_CACHE.has(key)) {
      removeModel(key);
    }
    while (MODEL_CACHE.size && (MODEL_CACHE.size >= MODEL_CACHE_MAX ||
        modelCacheChars + chars > MODEL_CACHE_MAX_CHARS)) {
      removeModel(MODEL_CACHE.keys().next().value);
    }
    MODEL_CACHE.set(key, entry);
    modelCacheChars += chars;
  }

  /* Internal: returns the (possibly cached) model itself. Render paths only
   * read it, so they skip the defensive copy that public callers get. */
  function buildTextModel(text, depth) {
    return textRecord(text, depth).model;
  }

  /* 세 경로가 정규화와 문장 한도를 공유한다. 화면은 내부 모델, 공개 조회는 사본,
   * 평문은 두 줄을 읽는다. 캐시에 두지 않는 긴 글의 공개 사본은 낱말을 지을 때 바로 만든다. */
  function textRecord(text, depth, request) {
    var plain = request === "rows";
    var segmenter = currentSegmenter();
    var normalized = String(text == null ? "" : text);
    if (typeof String.prototype.normalize === "function") {
      normalized = normalized.normalize("NFC");
    }
    normalized = normalized.replace(/\r\n?/gu, "\n");

    var depthOptions = glyphDepth(depth);
    /* V8에서 +로 붙인 열쇠가 제목을 잘라 온 원문까지 가리킬 수 있다. join으로 짧은 열쇠를 만든다. */
    var cacheKey = normalized.length <= MODEL_CACHE_ENTRY_MAX_CHARS && [depthOptions.block, normalized].join(" ");
    var cached = cacheKey && cacheGet(MODEL_CACHE, cacheKey);
    if (cached && (plain || cached.model)) {
      cached.repeated = true;
      return cached;
    }
    var lines = normalized.split("\n");
    var record = cached || {
      depth: depthOptions, model: null, chars: normalized.length, rows: null, repeated: false
    };
    /* 짧은 혼합문은 다른 경로에서도 처음 분절한 결과를 그대로 써야 한다. 그 밖에는
     * 평문에 필요 없는 자모 배치와 표시용 글자 모델을 만들지 않는다. */
    if (plain && (!cacheKey || !COMPLEX_TEXT.test(normalized))) {
      record.rows = renderTextRows(lines, segmenter);
    } else {
      var prior = cacheKey && RECENT_MODELS.get(depthOptions);
      record.model = {
        lines: lines.map(function (line, index) {
          return segmentLine(line, index, depthOptions, segmenter, request === "copy" && !cacheKey,
            prior && prior.model.lines[index]);
        })
      };
    }
    if (cacheKey && !cached) { cacheModel(cacheKey, record); }
    /* 직접 설치한 분절기가 다른 글을 조회해 캐시를 비운 경우도 있다. */
    if (cacheKey && record.model && MODEL_CACHE.get(cacheKey) === record) {
      RECENT_MODELS.set(depthOptions, record);
    }
    return record;
  }

  function createTextModel(text, depth) {
    var record = textRecord(text, depth, "copy");
    return record.chars > MODEL_CACHE_ENTRY_MAX_CHARS ? record.model : copyModel(record.model);
  }


  /* ── §3 DOM 그리기 ── 자모·글자 칸·줄 노드 짓기(renderHangulGlyph·renderTextModel), 그림 자소 칸 표시, 글자 문맥 표면 */
  /* The document the current render builds nodes in (the host's own
   * document, so hosts inside iframes get nodes of their realm). */
  var renderDocument = null;

  /* Whether the host being rendered paints jamo from a sprite sheet. Only then
   * does a standalone jamo (ㅋ, a composing ㄱ — a non-Hangul glyph) get the
   * sprite surface, so system-material DOM (and the sidecar contract,
   * spec/html-cases.json) is unchanged. */
  var renderSpriteMaterial = false;

  function createSpan(part, text) {
    var node = (renderDocument || document).createElement("span");
    node.setAttribute("part", part);
    if (text !== undefined) {
      node.textContent = text;
    }
    return node;
  }

  function createClusterNode(part, glyph, role) {
    var node = createSpan("cluster " + part);
    node.dataset.jamoRole = role + "-cluster";
    if (glyph.topology) {
      node.dataset.layoutKey = glyph.topology.placementKey;
      node.dataset.fyLayoutBucket = glyph.topology.layoutBucket || "default";
    }
    return applySemanticFrame(node, glyph, role === "jungseong" ? RENDER_ROLES.jungCluster : RENDER_ROLES.jongCluster);
  }

  function createGlyphBodyNode(glyph) {
    var node = createSpan("glyph-body");
    if (glyph.topology) {
      node.dataset.jungLayout = glyph.topology.jungLayout;
      node.dataset.jongLayout = glyph.topology.jongLayout;
      node.dataset.layoutKey = glyph.topology.placementKey;
      node.dataset.fyLayoutBucket = glyph.topology.layoutBucket || "default";
    }
    return applySemanticFrame(node, glyph);
  }

  function resolveJamoIndex(value, role) {
    if (role === "choseong") return HANGUL_TABLES.choseong.indexOf(value);
    if (role === "jungseong") return HANGUL_TABLES.jungseong.indexOf(value);
    if (role === "jongseong") return HANGUL_TABLES.jongseong.indexOf(value);
    return -1;
  }

  function resolveSpriteJamo(value) {
    var compat = JAMO_TO_COMPAT[value] || value;
    var consonantIndex = SPRITE_JAMO_TABLES.consonant.indexOf(compat);
    if (consonantIndex >= 0) {
      return { value: compat, kind: "consonant", index: consonantIndex };
    }

    var vowelIndex = SPRITE_JAMO_TABLES.vowel.indexOf(compat);
    if (vowelIndex >= 0) {
      return { value: compat, kind: "vowel", index: vowelIndex };
    }

    var clusterIndex = SPRITE_JAMO_TABLES.codaCluster.indexOf(compat);
    if (clusterIndex >= 0) {
      return { value: compat, kind: "coda-cluster", index: clusterIndex };
    }

    return null;
  }

  function createJamoNode(part, value, role, pos, glyph, semanticRole) {
    var node = createSpan(part, value);
    node.dataset.jamo = value;
    node.dataset.jamoRole = role;
    node.dataset.fyPos = pos;
    var jamoIndex = resolveJamoIndex(value, role);
    if (jamoIndex >= 0) {
      node.dataset.jamoIndex = String(jamoIndex);
      node.style.setProperty("--fy-jamo-index", String(jamoIndex));
    }
    stampSpriteJamo(node, value);
    return applySemanticFrame(node, glyph, semanticRole);
  }

  function stampSpriteJamo(node, value) {
    var spriteJamo = resolveSpriteJamo(value);
    if (spriteJamo) {
      node.dataset.spriteJamo = spriteJamo.value;
      node.dataset.spriteJamoKind = spriteJamo.kind;
      node.dataset.spriteJamoIndex = String(spriteJamo.index);
      node.style.setProperty("--fy-sprite-jamo-index", String(spriteJamo.index));
    }
    return spriteJamo;
  }

  /* 같은 문장을 짓는 동안 같은 모델의 글자 칸을 한 번 만든다. 문서에 넣거나 획·씨앗을 붙이기 전의
   * 새 칸만 복제하며, 같은 글자도 문장 안의 차례와 이후의 맞춤은 따로 갖는다. */
  function renderHangulGlyph(glyph, glyphIndex, drafts) {
    var prior = drafts && drafts.nodes.get(glyph);
    var node = prior ? prior.cloneNode(true) : createSpan("glyph");
    var placements = resolvePlacementPlan(glyph);
    if (prior) {
      node.dataset.glyphIndex = String(glyphIndex);
      node.style.setProperty("--fy-glyph-index", String(glyphIndex));
      return node;
    }
    var body = createGlyphBodyNode(glyph);
    node.dataset.glyphKind = glyph.kind;
    node.dataset.hangul = "true";
    node.dataset.glyphIndex = String(glyphIndex);
    node.dataset.source = glyph.source;
    node.style.setProperty("--fy-glyph-index", String(glyphIndex));

    if (glyph.topology) {
      node.dataset.jungLayout = glyph.topology.jungLayout;
      node.dataset.jongLayout = glyph.topology.jongLayout;
      node.dataset.layoutKey = glyph.topology.placementKey;
      node.dataset.fyLayoutBucket = glyph.topology.layoutBucket || "default";
    }
    applySemanticFrame(node, glyph);

    var display = resolveDisplay(glyph);
    (display.head || []).forEach(function (value, index) {
      var child = createJamoNode(
        "jamo head",
        value,
        "head",
        placements.head[index],
        glyph,
        RENDER_ROLES.head
      );
      if (display.headBase) {
        child.dataset.jamoBase = display.headBase;
      }
      body.appendChild(child);
    });

    (display.choseong || []).forEach(function (value, index) {
      var child = createJamoNode(
        "jamo choseong",
        value,
        "choseong",
        placements.choseong[index],
        glyph,
        RENDER_ROLES.choseong
      );
      body.appendChild(child);
    });

    if ((display.jungseong || []).length > 1) {
      var jungCluster = createClusterNode(
        "jungseong-cluster",
        glyph,
        "jungseong"
      );

      (display.jungseong || []).forEach(function (value, index) {
        var part = index === 0
          ? "jamo jungseong jungseong-base"
          : "jamo jungseong jungseong-tail";
        var child = createJamoNode(
          part,
          value,
          "jungseong",
          placements.jungseong[index],
          glyph,
          index === 0 ? RENDER_ROLES.jungBase : RENDER_ROLES.jungTail
        );
        jungCluster.appendChild(child);
      });

      body.appendChild(jungCluster);
    } else {
      /* 단일 중성이라도 head 옆의 tail은 의미상 tail이다 — role-tier 폰트의
       * --fy-jung-tail-*과 [part~="jungseong-tail"] 스타일이 vowel-depth와
       * 무관하게 같은 표면을 유지해야 한다. */
      var hasHead = (display.head || []).length > 0;
      (display.jungseong || []).forEach(function (value, index) {
        var child = createJamoNode(
          hasHead ? "jamo jungseong jungseong-tail" : "jamo jungseong",
          value,
          "jungseong",
          placements.jungseong[index],
          glyph,
          hasHead ? RENDER_ROLES.jungTail : RENDER_ROLES.jungMain
        );
        body.appendChild(child);
      });
    }

    if ((display.jongseong || []).length > 1) {
      var jongCluster = createClusterNode(
        "jongseong-cluster",
        glyph,
        "jongseong"
      );

      (display.jongseong || []).forEach(function (value, index) {
        var part = index === 0
          ? "jamo jongseong jongseong-left"
          : "jamo jongseong jongseong-right";
        var child = createJamoNode(
          part,
          value,
          "jongseong",
          placements.jongseong[index],
          glyph,
          index === 0 ? RENDER_ROLES.jongLeft : RENDER_ROLES.jongRight
        );
        jongCluster.appendChild(child);
      });

      body.appendChild(jongCluster);
    } else {
      (display.jongseong || []).forEach(function (value, index) {
        var child = createJamoNode(
          "jamo jongseong",
          value,
          "jongseong",
          placements.jongseong[index],
          glyph,
          RENDER_ROLES.jongMain
        );
        body.appendChild(child);
      });
    }

    node.appendChild(body);
    stampGlyphContext(node, display, placements);
    if (drafts) {
      /* 복제하면 브라우저가 style 속성을 먼저 확정할 수 있다. 자모의 그림 문맥까지 적은 뒤 복제한다. */
      if (drafts.fixed) { markShapeDraw(node, drafts.fixed); }
      if (typeof node.cloneNode === "function") { drafts.nodes.set(glyph, node); }
    }
    return node;
  }

  /* 글자 칸의 문맥 표면 — 자리마다 그 자리 자모(data-fy-at-<자리>)와 자모 노드 차례의 자모 목록(data-fy-jamos). 글꼴 CSS는
   * 이웃 자모를 조상 자리 :has() 대신 이 속성으로 고른다: Chromium은 페이지의 모든 :has() 무효화를 하나로 합쳐, 조상 자리
   * :has()가 있으면 페이지 :has() 주체 안의 자모 노드가 그 안 class 바꿈마다 다시 계산된다. 한 글자의 자리는 겹치지 않는다 */
  function stampGlyphContext(node, display, placements) {
    var jamos = [];
    ["head", "choseong", "jungseong", "jongseong"].forEach(function (role) {
      (display[role] || []).forEach(function (value, index) {
        node.setAttribute("data-fy-at-" + placements[role][index], value);
        jamos.push(value);
      });
    });
    node.setAttribute("data-fy-jamos", jamos.join(" "));
  }

  function renderPlainGlyph(glyph, glyphIndex) {
    var node = createSpan("glyph");
    node.dataset.glyphKind = glyph.kind;
    node.dataset.hangul = "false";
    node.dataset.glyphIndex = String(glyphIndex);
    node.dataset.source = glyph.source;
    node.style.setProperty("--fy-glyph-index", String(glyphIndex));
    var content = createSpan("content", glyph.source);
    /* A lone jamo (compatibility ㄱ or a conjoining jamo by itself) has a cell
     * in the sheet: in a sprite host it carries the same data-sprite-jamo*
     * surface as a jamo node, so the core sprite rule paints the cell instead
     * of a system-font glyph (which is tofu on a device without Hangul). */
    if (renderSpriteMaterial && glyph.source.length === 1) {
      stampSpriteJamo(content, glyph.source);
    }
    node.appendChild(content);
    return node;
  }

  /* 나누기는 들어올 때 정규화되고(잘못된 값은 기본값), 생성된 표는 나누기 여섯 × 짜임 아홉을 모두 채운다 — 음절의 자모 수와
   * 표의 자리 수가 같다는 것은 tests/spec_parity.test.js "compiled display plans match every Hangul syllable at every depth"가 지킨다.
   * 그래서 대체 자리·대체 짜임을 두지 않는다(엔진 간결화 검토 C4, 2026-10-17). */
  function resolvePlacementPlan(glyph) {
    return glyph.topology.plan;
  }

  function renderGlyph(glyph, glyphIndex, drafts) {
    return glyph.kind === "hangul"
      ? renderHangulGlyph(glyph, glyphIndex, drafts)
      : renderPlainGlyph(glyph, glyphIndex);
  }

  function renderLine(line) {
    var node = createSpan("line");
    node.dataset.lineIndex = String(line.index);
    node.style.setProperty("--fy-line-index", String(line.index));
    if (!line.children.length) {
      node.dataset.empty = "true";
    }
    return node;
  }

  function renderWord(index) {
    var node = createSpan("word");
    node.dataset.wordIndex = String(index);
    node.style.setProperty("--fy-word-index", String(index));
    return node;
  }

  function renderSpace(space) {
    var node = createSpan("space");
    node.dataset.spaceKind = space.kind;
    node.style.setProperty("--fy-space-count", String(space.count));
    return node;
  }

  function renderTextModel(text, depth, fixed) {
    var root = createSpan("root");
    var model = buildTextModel(text, depth);
    var drafts = { fixed: fixed, nodes: new Map() };
    var glyphIndex = 0;

    model.lines.forEach(function (line) {
      var lineNode = renderLine(line);

      line.children.forEach(function (child, index) {
        if (child.type === "word") {
          var wordNode = renderWord(index);

          child.children.forEach(function (glyph) {
            wordNode.appendChild(renderGlyph(glyph, glyphIndex, drafts));
            glyphIndex += 1;
          });

          lineNode.appendChild(wordNode);
          return;
        }

        lineNode.appendChild(renderSpace(child));
      });

      root.appendChild(lineNode);
    });

    return root;
  }


  /* ── §4 바탕 요소 옵션 읽기(ADR-002) ── 속성이 지속 옵션·JS 옵션은 1회(normalizeOptions), 글꼴 이름·별칭(ADR-005), 깊이·짓는 방식 토큰(ADR-034) */
  function normalizeLength(value, fallback) {
    if (value === undefined || value === null) {
      return fallback;
    }
    if (typeof value === "number") {
      return Number.isFinite(value) ? value + "px" : fallback;
    }
    var str = String(value).trim();
    if (!str) {
      return fallback;
    }
    if (/^\d+(\.\d+)?$/u.test(str)) {
      return str + "px";
    }
    return str;
  }

  var WARNED_INPUTS = Object.create(null);

  /* 틀린 입력을 버리지 않고 쓰는 자리의 알림 — 같은 글은 한 번 */
  function warnOnce(message) {
    if (!WARNED_INPUTS[message] && typeof console !== "undefined" && console.warn) {
      WARNED_INPUTS[message] = true;
      console.warn(message);
    }
  }

  /* CSS가 버리는 크기(size="big", -5px)는 말없이 물려받은 크기로 그려진다 */
  var SIZE_READS = Object.create(null);
  function noteSize(size) {
    if (!/^\d*\.?\d+(?:px|r?em|%|pt|v[whib])$/.test(size) && !(size in SIZE_READS)) {
      SIZE_READS[size] = true;
      if (typeof CSS !== "undefined" && typeof CSS.supports === "function" && !CSS.supports("font-size", size)) {
        /* 쌍반점이나 닫는 괄호가 든 값은 속성 값으로도 받지 않아, 물려받지 않고 앞서 준 크기(없으면 24px)에 남는다 */
        warnOnce('font-kku: size "' + size + '" is not a CSS font-size, so ' +
          (CSS.supports("--fy-size", size) ? "the inherited size is used" : "it is ignored"));
      }
    }
    return size;
  }

  /* Node type checks instead of `instanceof HTMLElement`: hosts in a
   * same-origin iframe belong to another realm and fail instanceof. */
  function isElementNode(node) {
    return Boolean(node) && node.nodeType === 1;
  }

  function inferHostMode(target) {
    return String(target.localName || target.tagName || "").toLowerCase() === "font-kku"
      ? "custom-element"
      : "decorator";
  }

  /* 바탕 요소에서 고르는 것 — 이름은 이 표에만 적는다(정본 spec/host-options.json, PLAN-SIMPLIFY-001 R1b). 한 줄이 고르는 것 하나다.
   *   attr   속성으로 고른다(<font-kku>는 그 이름, 꾸밈은 data-<이름>, JS 옵션은 camelCase). alias는 같은 뜻의 옛 이름
   *   page   페이지 변수, font 글꼴 변수 — 페이지가 이긴다. values는 받는 낱말(spec/css-variables.json)
   *   stamp  푼 값을 적는 바탕 요소 dataset 열쇠(also는 함께 적는 옛 열쇠), status는 고르지 못한 까닭을 적는 열쇠
   *   mirror <font-kku>에만 적는 옛 data-* 거울, inline은 바탕 요소 인라인 스타일에 적는 변수
   * 값을 푸는 규칙(readHostStyle·normalizeOptions)과 찍는 조건(setHostContract)은 코드에 있다 */
  /* BEGIN GENERATED host-options: scripts/build_host_options.js from spec/host-options.json — do not edit by hand. */
  var HOST_OPTIONS = {
    "font": {"attr":true,"alias":["profile"],"stamp":"fyFont","also":["fyProfile"],"mirror":["font","profile"]},
    "size": {"attr":true,"stamp":"fySize","mirror":["size"],"inline":["--fy-size"]},
    "spacing": {"attr":true,"stamp":"fySpacing","inline":["--fy-space-width","--fy-word-gap"]},
    "wrap-unit": {"attr":true,"values":["glyph","word","line"],"stamp":"fyWrapUnit","mirror":["wrapUnit"]},
    "animate": {"attr":true,"stamp":"fyAnimate","mirror":["animate"]},
    "seed": {"attr":true,"stamp":"fySeed","mirror":["seed"],"inline":["--fy-seed"]},
    "jamo-seeds": {"attr":true,"stamp":"fyJamoSeeds"},
    "jamo-set": {"attr":true,"stamp":"fyJamoSet","status":"fyJamoSetStatus"},
    "stroke-depth": {"attr":true,"page":"--fy-stroke-depth","values":["jamo","stroke"],"stamp":"fyStrokeDepth"},
    "layout": {"page":"--fy-layout","font":"--fy-font-layout","values":["sebul-cases-v1","sebul-fixed-v1","square-context-v1"],"stamp":"fyLayout","status":"fyLayoutStatus"},
    "face": {"page":"--fy-face","font":"--fy-font-face","values":["device","element","svg"],"stamp":"fyFace","status":"fyFaceStatus"},
    "design": {"page":"--fy-design","font":"--fy-font-design","stamp":"fyDesign","status":"fyDesignStatus"},
    "composition": {"page":"--fy-composition","font":"--fy-font-composition","values":["auto","syllable","whole","jamo","pieces","origins"],"stamp":"fyComposition","status":"fyCompositionStatus"},
    "vowel-depth": {"page":"--fy-vowel-depth","font":"--fy-font-vowel-depth","values":["split","whole","syllable"],"stamp":"fyVowelDepth"},
    "coda-depth": {"page":"--fy-coda-depth","font":"--fy-font-coda-depth","values":["split","whole"],"stamp":"fyCodaDepth"},
    "jamo-depth": {"page":"--fy-jamo-depth","font":"--fy-font-jamo-depth","values":["atomic","composite","syllable"]},
    "split-fit": {"page":"--fy-split-fit","font":"--fy-font-split-fit","values":["auto","none"]},
    "glow": {"page":"--fy-glow","font":"--fy-font-glow","stamp":"fyGlow"},
    "ink-boxes": {"page":"--fy-ink-boxes","font":"--fy-font-ink-boxes","values":["none","standard"]},
    "element-cap": {"page":"--fy-element-cap","font":"--fy-font-element-cap","values":["square","round","butt"],"stamp":"fyElementCap"},
    "material": {"font":"--fy-material","stamp":"fyMaterial"},
    "sprite-kinds": {"font":"--fy-sprite-kinds","stamp":"fySpriteKinds"},
    "sprite-paint": {"font":"--fy-sprite-paint","values":["image","mask"],"stamp":"fySpritePaint"},
    "sprite-weights": {"font":"--fy-sprite-weights-url","stamp":"fySpriteWeights"},
    "expression-mode": {"font":"--fy-expression-mode","values":["sebeol","general"],"stamp":"fyExpression"}
  };
  /* END GENERATED host-options */

  function camelKey(name) {
    return name.replace(/-([a-z])/g, function (match, letter) {
      return letter.toUpperCase();
    });
  }

  /* Persistent option inputs (ADR-002): a custom element reads the plain
   * attribute, a decorator the data-* attribute of the same name. */
  var OPTION_KEYS = [];
  var DATASET_KEYS = {};
  var DATA_ATTRIBUTES = Object.create(null);

  function dataAttributeName(key) {
    if (!DATA_ATTRIBUTES[key]) {
      DATA_ATTRIBUTES[key] = "data-" + key.replace(/[A-Z]/g, function (letter) { return "-" + letter.toLowerCase(); });
    }
    return DATA_ATTRIBUTES[key];
  }

  /* 복사할 때 지우는 런타임 표면(stripRuntime): <font-kku>의 data-* 거울과 런타임이 적은 인라인 변수 */
  var OPTION_MIRROR_ATTRIBUTES = [];
  var OPTION_INLINE_VARIABLES = [];
  Object.keys(HOST_OPTIONS).forEach(function (name) {
    var row = HOST_OPTIONS[name];
    (row.attr ? [name].concat(row.alias || []) : []).forEach(function (key) {
      OPTION_KEYS.push(key);
      DATASET_KEYS[key] = camelKey(key);
    });
    (row.mirror || []).forEach(function (key) {
      OPTION_MIRROR_ATTRIBUTES.push(dataAttributeName(key));
    });
    (row.inline || []).forEach(function (variable) {
      OPTION_INLINE_VARIABLES.push(variable);
    });
  });
  var DECORATOR_OPTION_ATTRIBUTES = OPTION_KEYS.map(function (key) {
    return "data-" + key;
  });

  /* 고르는 것 하나의 한 계층(page·font) 낱말 — 소문자로. 그 계층에 변수가 없으면 빈 값 */
  function optionToken(style, name, level) {
    var variable = HOST_OPTIONS[name][level];
    return variable ? readIdent(style, variable).toLowerCase() : "";
  }

  /* 페이지가 글꼴을 이긴다 */
  function optionChoice(style, name) {
    return optionToken(style, name, "page") || optionToken(style, name, "font");
  }

  function optionAllows(name, token) {
    return HOST_OPTIONS[name].values.indexOf(token) >= 0;
  }

  function stampData(host, key, value) {
    if (value) {
      setDataIfChanged(host, key, value);
    } else {
      delete host.dataset[key];
    }
  }

  /* 푼 값을 바탕 요소 표시로 — 비면 지운다 */
  function stampOption(host, name, value) {
    stampData(host, HOST_OPTIONS[name].stamp, value);
  }

  /* 고르지 못한 까닭(진단 코드) */
  function stampStatus(host, name, code) {
    stampData(host, HOST_OPTIONS[name].status, code);
  }

  /* <font-kku>의 옛 data-* 거울 — 꾸밈 바탕 요소의 data-*는 작성자 입력이라 쓰지 않는다 */
  function mirrorOption(host, name, value) {
    HOST_OPTIONS[name].mirror.forEach(function (key) {
      stampData(host, key, value);
    });
  }

  /* 런타임이 바탕 요소 style에 적은 변수와 값 — 페이지가 style을 통째로 바꿔 함께 사라지면 여기서 되찾는다(restoreInlineOptions) */
  var HOST_INLINE = new WeakMap();

  function inlineOption(host, name, value) {
    var written = HOST_INLINE.get(host) || {};
    HOST_INLINE.set(host, written);
    HOST_OPTIONS[name].inline.forEach(function (variable) {
      if (value) {
        host.style.setProperty(variable, value);
        written[variable] = value;
      } else {
        host.style.removeProperty(variable);
        delete written[variable];
      }
    });
  }

  function readRawOption(host, mode, key) {
    if (mode === "custom-element") {
      return host.getAttribute(key);
    }
    var value = host.dataset ? host.dataset[DATASET_KEYS[key]] : undefined;
    return value === undefined ? null : value;
  }

  function readOption(host, mode, key) {
    if (key === "font" || key === "profile") {
      return readRawOption(host, mode, "font") || readRawOption(host, mode, "profile") || null;
    }
    var value = readRawOption(host, mode, key);
    /* jamo-seeds is a boolean attribute: presence (even empty) matters. */
    return key === "jamo-seeds" ? value : value || null;
  }

  /* <font-kku text="…"> — 원문을 자식이 아니라 속성으로 준다. 자식의 글 노드를 쥐고 고치는 프레임워크는 런타임이 그 노드를 치우면
   * 옛 글에 머물거나 예외를 내지만, 자식이 없으면 부딪칠 것이 없다. 있으면(빈 값도) 자식 글보다 앞선다. 꾸밈 클래스에는 두지 않는다 —
   * data-text는 겹친 글자 효과(content: attr(data-text))로 쪽들이 이미 쓰는 이름이다 */
  var TEXT_ATTRIBUTE = "text";
  var ELEMENT_OPTION_KEYS = OPTION_KEYS.concat(TEXT_ATTRIBUTE);

  /* 속성 값에는 어떤 문자든 들어올 수 있다. 구분자로 잇지 않고 그대로 비교해
   * 속성 없음(null)과 빈 글, U+0000도 구분한다. */
  function snapshotOptions(host, mode) {
    var keys = mode === "custom-element" ? ELEMENT_OPTION_KEYS : OPTION_KEYS;
    return keys.map(function (key) { return readRawOption(host, mode, key); });
  }

  function optionsChanged(host, state) {
    var keys = state.hostMode === "custom-element" ? ELEMENT_OPTION_KEYS : OPTION_KEYS;
    return keys.some(function (key, index) {
      return readRawOption(host, state.hostMode, key) !== state.snapshot[index];
    });
  }

  function attributeText(host) {
    return inferHostMode(host) === "custom-element" && typeof host.getAttribute === "function" ? host.getAttribute(TEXT_ATTRIBUTE) : null;
  }

  function resolveSeed(value) {
    if (value === undefined || value === null || value === "") {
      return null;
    }
    var str = String(value).trim();
    if (str === "auto" || str === "random") {
      return Math.random();
    }
    var num = Number(str);
    if (Number.isFinite(num)) {
      return num;
    }
    return hashSeed(str);
  }

  /* Font names and aliases are trimmed and ASCII-case-insensitive; the
   * canonical name is lowercase ("SEBUL" -> "sebul", "Gothic2" -> "gothic"),
   * unknown names included, so a [data-fy-font="x"] gate is predictable.
   * Deprecated alias names resolve to their shipped font. Author input stays
   * untouched; the resolved data-fy-* surface is normalized instead. The
   * unchosen name ("auto") resolves like an empty name: the default font. */
  function foldFontName(value) {
    return String(value == null ? "" : value).trim().replace(/[A-Z]+/g, function (letters) {
      return letters.toLowerCase();
    });
  }

  function normalizeFontName(value) {
    var name = foldFontName(value);
    if (!name || name === UNCHOSEN_FONT) {
      return DEFAULT_FONT;
    }
    return Object.prototype.hasOwnProperty.call(FONT_ALIASES, name) ? FONT_ALIASES[name] : name;
  }

  /* An empty JS option (undefined, null, "") falls back to the attribute. */
  function isBlank(value) {
    return value === undefined || value === null || value === "";
  }

  var JAMO_SEEDS_OFF = { "false": true, "off": true, "none": true, "0": true };

  /* Opt-in per-render jamo seeding. The attribute is boolean ("false",
   * "off", "none", "0" turn it off); the JS option also accepts
   * applyJamoSeeds options ({ property, salt, hash }). */
  function normalizeJamoSeeds(value) {
    if (value === undefined || value === null || value === false) {
      return null;
    }
    if (value === true) {
      return {};
    }
    if (typeof value === "object") {
      return value;
    }
    return JAMO_SEEDS_OFF[String(value).trim().toLowerCase()] ? null : {};
  }

  /* ADR-002: attributes are the persistent source, JS options apply to this
   * call only. `previous` is passed by style re-resolution: it keeps the seed
   * its unchanged attribute input resolved to, so seed="auto" does not
   * re-roll because a stylesheet arrived. A seed from a one-shot JS option is
   * not kept. */
  function normalizeOptions(host, mode, options, previous) {
    var next = options || {};
    var seedFromOption = !isBlank(next.seed);
    var seedInput = seedFromOption ? next.seed : readOption(host, mode, "seed");
    var keepSeed = previous && !seedFromOption && previous.seedFromAttribute &&
      previous.seedInput === seedInput;
    var spacing = normalizeLength(
      isBlank(next.spacing) ? readOption(host, mode, "spacing") : next.spacing, "");

    var authoredFont = next.font || next.profile || readOption(host, mode, "font");
    return {
      font: normalizeFontName(authoredFont || DEFAULT_FONT),
      /* 글꼴을 밝히지 않은 바탕 요소만 기본 배치(세벌 고정)를 쓴다 — ADR-026. auto는 밝히지 않은 것이다 */
      fontExplicit: Boolean(authoredFont) && foldFontName(authoredFont) !== UNCHOSEN_FONT,
      size: noteSize(normalizeLength(isBlank(next.size) ? readOption(host, mode, "size") : next.size, "24px")),
      spacing: spacing || undefined,
      wrapUnit: next.wrapUnit || readOption(host, mode, "wrap-unit") || "word",
      animate: next.animate || readOption(host, mode, "animate") || undefined,
      seed: keepSeed ? previous.seed : resolveSeed(seedInput),
      seedInput: seedInput === undefined ? null : seedInput,
      seedFromAttribute: !seedFromOption,
      jamoSeeds: normalizeJamoSeeds(
        isBlank(next.jamoSeeds) ? readOption(host, mode, "jamo-seeds") : next.jamoSeeds),
      jamoSet: normalizeJamoSetName(isBlank(next.jamoSet) ? readOption(host, mode, "jamo-set") : next.jamoSet),
      strokeDepth: normalizeStrokeDepth(isBlank(next.strokeDepth) ? readOption(host, mode, "stroke-depth") : next.strokeDepth),
      hostMode: mode
    };
  }

  /* 같은 값을 다시 써도 페이지의 MutationObserver에는 알림이 간다. 해당 속성만
   * 읽어 비교한다. dataset에서 읽으면 아직 직렬화하지 않은 style이 먼저 들어와
   * 정적 HTML과 속성 순서가 달라질 수 있다. */
  function setDataIfChanged(host, key, value) {
    if (host.getAttribute(dataAttributeName(key)) !== value) {
      host.dataset[key] = value;
    }
  }

  function setResolvedFontSurface(host, font, hostMode) {
    var row = HOST_OPTIONS.font;
    /* A custom element reads plain attributes (`font`/`profile`), so its
     * historical normalized data-* output remains unambiguous and compatible.
     * A decorator reads data-* as author input and must never overwrite it. */
    [row.stamp].concat(row.also, hostMode === "custom-element" ? row.mirror : []).forEach(function (key) {
      setDataIfChanged(host, key, font);
    });
  }

  /* 낱말 하나인 변수의 값. Firefox는 값 안에 적은 주석을 그대로 돌려준다 */
  function readWord(style, name) {
    var value = String(style.getPropertyValue(name) || "");
    return (value.indexOf("/*") < 0 ? value : value.replace(/\/\*[\s\S]*?\*\//g, " ")).trim();
  }

  function readIdent(style, name) {
    return readWord(style, name).replace(/^["']|["']$/g, "");
  }

  function computedStyleFor(host) {
    var view = host.ownerDocument && host.ownerDocument.defaultView;
    if (view && typeof view.getComputedStyle === "function") {
      return view.getComputedStyle(host);
    }
    return getComputedStyle(host);
  }

  /* Everything the runtime reads from font CSS, in one computed-style pass.
   * Call only after the font surface has been stamped: profile CSS gates on
   * data-fy-font, so reading earlier would resolve against the previous font.
   * - structure: --fy-expression-mode and the jamo depth — font level
   *   --fy-font-jamo-depth (shorthand) / --fy-font-vowel-depth /
   *   --fy-font-coda-depth, page level the same names without "font-"
   *   (page beats font; within a level a declared longhand wins)
   * - metadata (ADR-008): --fy-font-id tells whether the requested font's CSS
   *   has arrived, --fy-contract which contract it targets, --fy-material and
   *   --fy-sprite-kinds gate the core sprite painting. Keywords are
   *   case-insensitive like the depth keywords. */
  /* Jamo depth at one level: the plain names are the page level, the
   * --fy-font-* names the font level (like --fy-weight / --fy-font-weight).
   * Within a level a declared longhand wins over the shorthand. */
  var PAGE_DEPTH_VARIABLES = depthVariables("page");
  var FONT_DEPTH_VARIABLES = depthVariables("font");

  function depthVariables(level) {
    return { shorthand: HOST_OPTIONS["jamo-depth"][level], vowel: HOST_OPTIONS["vowel-depth"][level], coda: HOST_OPTIONS["coda-depth"][level] };
  }

  function readDepthLevel(style, names) {
    var shorthand = JAMO_DEPTH_SHORTHANDS[
      readWord(style, names.shorthand).toLowerCase()
    ];
    var longVowel = normalizeKeyword(readWord(style, names.vowel), VOWEL_DEPTHS, null);
    var longCoda = normalizeKeyword(readWord(style, names.coda), CODA_DEPTHS, null);
    /* vowel·coda는 그 계층의 깊이(낱 이름이 줄임을 이긴다). 짓는 방식은 둘을 따로 본다 — 낱 깊이 > 프리셋 > 줄임 깊이(ADR-034 §3) */
    return {
      vowel: longVowel || (shorthand ? shorthand.vowel : null),
      coda: longCoda || (shorthand ? shorthand.coda : null),
      long: { vowel: longVowel, coda: longCoda },
      shorthand: { vowel: shorthand ? shorthand.vowel : null, coda: shorthand ? shorthand.coda : null }
    };
  }

  /* 짓는 방식 낱말 하나(계층 page·font의 --fy-composition·--fy-font-composition) → { preset, invalid }. 빈 값·auto는 고르지 않음 */
  function readCompositionToken(style, level) {
    var token = readWord(style, HOST_OPTIONS.composition[level]).toLowerCase();
    if (!token || token === "auto") {
      return { preset: null, invalid: false };
    }
    return own(COMPOSITION_PRESETS, token) ? { preset: token, invalid: false } : { preset: null, invalid: true, token: token };
  }

  /* 디자인의 composition(정규화본: { preset, vowel, coda, pieces } — 셋 중 빈 것은 null) */
  function designCompositionAxes(composition) {
    if (!composition) {
      return null;
    }
    var preset = composition.preset ? COMPOSITION_PRESETS[composition.preset] : null;
    return {
      preset: composition.preset || null,
      vowel: composition.vowel || (preset ? preset.vowel : null),
      coda: composition.coda || (preset ? preset.coda : null),
      pieces: composition.pieces || (preset ? preset.pieces : null)
    };
  }

  /* 짓는 방식 풀기(ADR-034 §3) — 순수 함수(FontKku.resolveComposition). 높은 것부터: 페이지 CSS(낱 깊이 변수 > --fy-composition > 줄임
   * --fy-jamo-depth) > 디자인 composition > 글꼴 CSS(낱 깊이 변수 > --fy-font-composition > 줄임 --fy-font-jamo-depth) > 모양의 기본. 자모마다 고른 디자인 규칙은 조립 계획에서
   * 이 묶음을 다시 이긴다. 입력: { page: { preset, vowel, coda }, design: { preset, vowel, coda, pieces } | null,
   * font: { preset, vowel, coda }, shape: { vowel, coda } } → { vowel, coda, pieces, preset, source }. page·font의 vowel·coda는 낱 깊이
   * 변수 값, 줄임 깊이는 따로 shorthand: { vowel, coda }로 준다(프리셋 아래). preset은 고른 프리셋 이름(결과가 그
   * 프리셋과 같을 때), 프리셋을 골랐는데 깊이 변수가 일부를 바꾸면 "custom", 아무 수준도 고르지 않았으면 null(지금 출력 그대로) */
  function resolveComposition(input) {
    var data = input || {};
    var page = data.page || {};
    var font = data.font || {};
    var shape = data.shape || {};
    var design = data.design ? designCompositionAxes(data.design) : null;
    var pagePreset = page.preset && COMPOSITION_PRESETS[page.preset] ? COMPOSITION_PRESETS[page.preset] : null;
    var fontPreset = font.preset && COMPOSITION_PRESETS[font.preset] ? COMPOSITION_PRESETS[font.preset] : null;
    /* 한 계층 안에서는 낱 깊이(vowel·coda) > 그 계층의 프리셋 > 줄임 깊이(shorthand — 글꼴의 일반 기본). 그래서 글꼴이 줄임 깊이를
     * 밝혀도 같은 글꼴 CSS의 --fy-font-composition이 먹고, 사람이 쓴 낱 깊이는 늘 이긴다 */
    var pageShort = page.shorthand || {};
    var fontShort = font.shorthand || {};
    var pick = function (axis, fallback) {
      var levels = [
        [page[axis], "page"], [pagePreset && pagePreset[axis], "page"], [pageShort[axis], "page"],
        [design && design[axis], "design"],
        [font[axis], "font"], [fontPreset && fontPreset[axis], "font"], [fontShort[axis], "font"],
        [shape[axis], "shape"]
      ];
      for (var i = 0; i < levels.length; i += 1) {
        if (levels[i][0]) { return levels[i]; }
      }
      return [fallback, "shape"];
    };
    var vowel = pick("vowel", DEFAULT_VOWEL_DEPTH);
    var coda = pick("coda", DEFAULT_CODA_DEPTH);
    var pieces = pick("pieces", "none");
    var designChose = Boolean(design && (design.preset || design.vowel || design.coda || design.pieces));
    var source = pagePreset ? "page" : designChose ? "design" : fontPreset ? "font" : null;
    var chosen = source === "page" ? page.preset : source === "design" ? design.preset || "custom" : source === "font" ? font.preset : null;
    var preset = null;
    if (chosen) {
      var table = COMPOSITION_PRESETS[chosen];
      preset = table && table.vowel === vowel[0] && table.coda === coda[0] && table.pieces === pieces[0] ? chosen : "custom";
    }
    return { vowel: vowel[0], coda: coda[0], pieces: pieces[0], preset: preset, source: source };
  }


  /* ── §5 기기 글꼴 맞춤(ADR-023) ── 표준 잉크 상자 생성 표, 글꼴 줄 읽기, 캔버스로 글자 재기·웹 글꼴 받기 감시(watchFaceLoad), fitFaceNodes, 고정 모양 통짜 잎, 글꼴 팔레트 fontPlan */
  /* 기기 글꼴 맞춤(ADR-023). 기기 글꼴 재료(sebul·gothic과 파생)의 배치는 자모마다 정해진 표준 잉크 상자
   * (spec/jamo-ink-boxes.json, 글꼴이 --fy-font-ink-boxes: standard로 밝힌다)에 놓인 자모를 전제로 교정돼 있다.
   * 그래서 어느 기기에서나 자모마다 그 기기 글꼴의 잉크 상자를 재서 표준 상자로 옮기는 값을 노드에 적고,
   * ::before가 낱자(호환 자모)로 그린다 — 기기마다 다른 한글 글꼴(Apple SD·Noto Sans CJK·One UI Sans·맑은 고딕)이
   * 같은 자리에 조합된다. 표는 faceTexts() 차례의 [왼, 위, 오른, 아래] 1/1000em 압축 사본이다. */
  /* BEGIN GENERATED ink-boxes: scripts/build_ink_boxes.py from spec/jamo-ink-boxes.json — do not edit by hand. */
  var INK_BOXES = {
    standard: {
      advance: 0.865,
      stroke: 0.075,
      boxes: "160,210,670,660 140,210,750,660 170,210,730,660 170,200,720,670 150,200,730,670 160,190,730,680 170,200,720,670 170,190,710,670 " +
        "150,190,730,670 130,190,750,680 90,200,780,680 160,190,710,670 140,190,750,670 90,190,780,680 140,150,750,710 160,190,710,670 " +
        "170,200,720,670 140,210,740,670 150,160,730,700 380,10,660,870 290,10,580,870 340,10,620,870 290,10,580,870 270,10,550,870 " +
        "210,10,610,870 270,10,550,870 210,10,620,870 40,210,830,650 50,10,840,870 50,10,760,870 100,10,730,870 50,210,830,670 " +
        "50,410,830,850 80,10,780,870 70,10,790,870 90,10,780,870 40,400,830,850 40,590,830,660 60,30,750,840 400,10,480,880 " +
        "160,210,670,660 140,210,750,660 120,210,800,670 170,210,730,660 160,200,750,680 160,200,750,690 170,200,720,670 160,190,730,680 " +
        "150,200,750,660 150,200,750,670 150,200,750,670 150,200,800,680 150,200,750,670 150,200,750,670 140,200,770,690 170,200,720,670 " +
        "170,190,710,670 150,200,810,680 130,190,750,680 90,200,780,680 160,190,710,670 140,190,750,670 140,150,750,710 160,190,710,670 " +
        "170,200,720,670 140,210,740,670 150,160,730,700 40,80,830,740 40,60,830,870 40,90,830,740 40,80,830,740 40,50,830,870 " +
        "40,90,830,740 40,70,830,750 40,40,830,870 40,70,830,750 40,60,830,760 40,40,830,860 40,80,830,750 40,70,830,760 " +
        "40,40,830,860 40,90,830,750 40,60,830,760 40,30,830,860 40,60,830,750 40,70,830,760 40,40,830,870 40,80,830,750 " +
        "40,50,830,760 40,20,830,870 40,70,830,750 40,60,830,760 40,30,830,870 40,70,830,750 40,60,830,760 40,20,830,870 " +
        "40,60,830,750 40,60,830,760 40,30,830,870 40,70,830,750 40,50,830,750 40,30,830,870 40,70,830,750 40,80,830,760 " +
        "40,50,830,870 40,90,830,750 40,70,830,760 40,50,830,870 40,80,830,750 40,20,830,760 40,0,830,870 40,30,830,760 " +
        "40,80,830,750 40,50,830,870 40,90,830,740 40,60,830,760 40,40,830,860 40,70,830,760 40,80,830,760 40,40,830,870 " +
        "40,80,830,750 40,30,830,770 40,0,830,870 40,30,830,760 160,210,670,660 120,210,750,660 120,210,800,670 170,210,730,660 " +
        "160,200,750,680 140,180,750,690 170,200,720,670 150,200,730,670 160,190,730,680 140,200,750,660 140,200,750,670 140,200,750,670 " +
        "150,200,800,680 140,200,750,670 150,200,760,670 120,180,760,690 170,200,720,670 170,190,710,670 150,190,730,670 150,200,810,680 " +
        "130,190,750,680 90,200,780,680 160,190,710,670 140,190,750,670 90,190,780,680 140,150,750,710 160,190,710,670 170,200,720,670 " +
        "140,210,740,670 150,160,730,700 380,10,660,870 290,10,580,870 340,10,620,870 290,10,580,870 270,10,550,870 210,10,610,870 " +
        "270,10,550,870 210,10,620,870 40,210,830,650 50,10,840,870 50,10,760,870 100,10,730,870 50,210,830,670 50,410,830,850 " +
        "80,10,780,870 70,10,790,870 90,10,780,870 40,400,830,850 40,590,830,660 60,30,750,840 400,10,480,880"
    }
  };
  /* END GENERATED ink-boxes */
  var INK_DECODED = Object.create(null);

  /* 기기 글꼴 자모 노드에 들어가는 글자: 조합용 초성 19·중성 21·종성 27과, 합자 모음을 음절 깊이로 그릴 때의
   * 머리 음절(초성 × ㅗ·ㅜ·ㅡ, 받침 없음) 57. 생성기와 같은 차례다. */
  function faceTexts() {
    var texts = [];
    var i;
    for (i = 0; i < 19; i += 1) { texts.push(String.fromCharCode(0x1100 + i)); }
    for (i = 0; i < 21; i += 1) { texts.push(String.fromCharCode(0x1161 + i)); }
    for (i = 0; i < 27; i += 1) { texts.push(String.fromCharCode(0x11A8 + i)); }
    for (i = 0; i < 19; i += 1) {
      [8, 13, 18].forEach(function (vowel) {
        texts.push(String.fromCharCode(0xAC00 + (i * 21 + vowel) * 28));
      });
    }
    /* 낱자(호환 자모 ㄱ–ㅣ, ADR-025 §6) */
    for (i = 0x3131; i <= 0x3163; i += 1) { texts.push(String.fromCharCode(i)); }
    return texts;
  }

  /* 표준 상자 표 이름(지금은 standard) → { 글자: [왼쪽, 위, 오른쪽, 아래, 전진폭] }. 모르는 이름이면 null. */
  function inkBoxes(name) {
    if (!Object.prototype.hasOwnProperty.call(INK_BOXES, name)) {
      return null;
    }
    if (!INK_DECODED[name]) {
      var data = INK_BOXES[name];
      var numbers = data.boxes.split(/[ ,]/);
      var boxes = Object.create(null);
      faceTexts().forEach(function (text, index) {
        var at = index * 4;
        boxes[text] = [numbers[at] / 1000, numbers[at + 1] / 1000, numbers[at + 2] / 1000, numbers[at + 3] / 1000,
          data.advance];
      });
      INK_DECODED[name] = boxes;
    }
    return INK_DECODED[name];
  }

  var FACE_DEFAULT_FAMILY = '"Apple SD Gothic Neo", "Malgun Gothic", "Noto Sans CJK KR", sans-serif';
  /* 브라우저가 읽지 못하는 글꼴 줄(--fy-font-family 끝의 쉼표, 따옴표 없이 숫자로 시작하는 이름, 디자인의 style: "regular")에
   * fonts.check는 SyntaxError를 던져 렌더 묶음과 refit을 끊고, fonts.load는 거절하고, 캔버스는 조용히 버려 앞에 쓴 글꼴이나 처음이면
   * 10px로 잰다. 줄마다 한 번 묻고, 못 읽으면 한 번 알린다 */
  var FONT_LINES = Object.create(null);
  function fontLineReadable(doc, line) {
    if (!(line in FONT_LINES)) {
      var fonts = doc && doc.fonts;
      var readable = true;
      if (fonts && typeof fonts.check === "function") {
        try {
          fonts.check(line);
        } catch (_error) {
          readable = false;
        }
      }
      FONT_LINES[line] = readable;
      if (!readable && typeof console !== "undefined" && console.warn) {
        console.warn('font-kku: the browser cannot read the font line "' + line + '"; measuring the shape CSS draws instead');
      }
    }
    return FONT_LINES[line];
  }

  /* CSS는 못 읽는 font-style·font-weight 값만 버리고 그 글꼴을 그린다. 재는 쪽도 그 값이 없는 것처럼 잰다 — 재기를 그만두면 합친 글자의
   * 조각이 빠져 다른 글자가 된다. shapes는 원래 모양부터 버린 차례로 늘어놓고, 마지막은 늘 읽히는 모양이다 */
  function readableFaceShape(doc, family, shapes) {
    for (var index = 0; index < shapes.length - 1; index += 1) {
      if (fontLineReadable(doc, shapes[index] + " 100px " + family)) {
        return shapes[index];
      }
    }
    return shapes[shapes.length - 1];
  }

  /* 글꼴 줄과 CSS가 같이 읽는 낱말. 그 밖의 값은 글꼴 줄이 못 읽거나(var()·initial·inherit), 뜻이 다르거나(bolder), 긴 이름 속성이 버린다(weight: "italic") */
  var PLAIN_WEIGHT = /^(?:normal|bold|\d+(?:\.\d+)?)$/i;
  var PLAIN_STYLE = /^(?:normal|italic|oblique(?:\s+-?\d*\.?\d+deg)?)$/i;
  var LONGHAND_READS = Object.create(null);

  /* applyFontShape가 지나는 파서로 묻는다. 값마다 한 번 */
  function longhandReads(doc, property, value) {
    var key = property + "\u0000" + value;
    if (!(key in LONGHAND_READS)) {
      var probe = doc.createElement("span");
      probe.style[property] = value;
      LONGHAND_READS[key] = probe.style[property] !== "";
    }
    return LONGHAND_READS[key];
  }

  function plainShape(source) {
    return (!source.weight || PLAIN_WEIGHT.test(source.weight)) && (!source.style || PLAIN_STYLE.test(source.style));
  }

  /* 디자인 소스의 값 하나를 재는 값으로. 없으면 없는 대로, 낱말은 그대로(읽히는 값의 출력을 바꾸지 않는다), CSS가 버리면 없는 값으로,
   * 나머지는 그리는 요소의 계산된 값으로. 떨어진 요소의 계산된 값은 빈 문자열이라 없는 값이 되고, 붙은 뒤 다시 잰다(refitDrawnShapes) */
  function drawnShapeValue(element, property, plain, value, family) {
    if (!value || plain.test(value)) {
      return value;
    }
    fontLineReadable(element.ownerDocument, value + " 100px " + family);
    return longhandReads(element.ownerDocument, property, String(value)) ? computedStyleFor(element)[property] : null;
  }

  function shapeVariables(source) {
    return String(source.weight || "").concat(" ", String(source.style || "")).match(/--[^\s,()]+/g) || [];
  }

  /* 소스 하나가 parent 안의 잎에서 그리는 모양 { weight, style }. 낱말만 있으면 소스 그대로이고 스타일을 읽지 않는다.
   * 계산된 값을 읽으려면 산 트리에 탐침을 넣어야 하는데, 그것은 페이지의 MutationObserver와 :last-child 애니메이션에 보인다(그 관찰자가
   * refreshAll을 부르면 끝나지 않는다). 답을 정하는 것은 소스 값, 부모의 계산된 굵기·기울임, 값이 부르는 CSS 변수뿐이니 같으면 표에서 답한다 */
  var LEAF_SHAPES = Object.create(null);
  var leafShapeCount = 0;
  function leafShape(parent, source, family) {
    if (plainShape(source)) {
      return source;
    }
    var seen = computedStyleFor(parent);
    var names = shapeVariables(source);
    var key = [source.weight, source.style, family, seen.fontWeight, seen.fontStyle].concat(names.map(function (name) {
      return seen.getPropertyValue(name);
    })).join("\u0000");
    if (key in LEAF_SHAPES) {
      return LEAF_SHAPES[key];
    }
    var probe = parent.ownerDocument.createElement("span");
    applyFontShape(probe, source);
    parent.appendChild(probe);
    var shape = { weight: drawnShapeValue(probe, "fontWeight", PLAIN_WEIGHT, source.weight, family),
      style: drawnShapeValue(probe, "fontStyle", PLAIN_STYLE, source.style, family) };
    parent.removeChild(probe);
    /* 페이지가 변수를 움직여도 표가 끝없이 자라지 않게 */
    if (leafShapeCount >= 4096) {
      LEAF_SHAPES = Object.create(null);
      leafShapeCount = 0;
    }
    LEAF_SHAPES[key] = shape;
    leafShapeCount += 1;
    return shape;
  }

  /* 재는 캔버스와 잰 값은 문서마다 따로 둔다. 캔버스는 제 문서의 @font-face로 글꼴을 찾고, Chromium은 제 문서가 없어지면(iframe 제거·이동,
   * 팝업 닫기) 아무것도 그리지 않는다. 같은 글꼴 이름이 문서마다 다른 글꼴일 수 있어 잰 값도 나눈다. 약한 표라 문서가 없어지면 함께 사라진다 */
  var FACE_DOCS = new WeakMap();
  function faceMemo(doc) {
    var memo = doc ? FACE_DOCS.get(doc) : null;
    if (!memo) {
      memo = { faceCanvas: null, stemCanvas: null };
      resetFaceMeasurements(memo);
      if (doc) { FACE_DOCS.set(doc, memo); }
    }
    return memo;
  }
  var FACE_LOADS = new WeakMap();
  var MEASURED_ROOTS = new WeakMap();

  function resetFaceMeasurements(memo) {
    memo.boxes = Object.create(null);
    memo.stems = Object.create(null);
    memo.baselines = Object.create(null);
    memo.ink = Object.create(null);
    memo.noLayout = false;
    memo.generation = {};
    memo.watched = Object.create(null);
    memo.hadFaces = false;
  }

  function faceId(face) {
    var id = REFIT_FACE_IDS.get(face);
    if (!id) {
      id = refitFaceCount += 1;
      REFIT_FACE_IDS.set(face, id);
    }
    return id;
  }

  function cssUnescape(text, collapse) {
    return text.replace(/\\([0-9a-fA-F]{1,6})(?:\r\n|[ \n\r\t\f])?|\\(.)|[ \t\r\n\f]+/g, function (match, hex, escaped) {
      if (!hex) { return escaped || (collapse ? " " : match); }
      var code = parseInt(hex, 16);
      return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : "\ufffd";
    });
  }

  /* CSS 공백만 떼어 낸다. 줄 바꿈 없는 공백(U+00A0)도 따옴표 없는 이름의 일부다. */
  function familyText(text) {
    var end = text.length;
    while (end && /[ \t\r\n\f]/.test(text.charAt(end - 1))) { end -= 1; }
    return text.slice(0, end).replace(/^[ \t\r\n\f]+/, "");
  }

  /* FontFace.family는 브라우저에 따라 이미 푼 이름 또는 따옴표가 붙은 CSS 값이다. */
  function webFaceName(name) {
    var first = name.charAt(0);
    if ((first === '"' || first === "'") && first === name.charAt(name.length - 1)) {
      name = cssUnescape(name.slice(1, -1));
    }
    return name.toLowerCase();
  }

  /* 따옴표 안과 이스케이프한 쉼표는 이름에 속한다. */
  function requestedFaces(family, watched) {
    var names = Object.create(null);
    var start = 0, quote = "";
    for (var i = 0; i <= family.length; i += 1) {
      var c = family.charAt(i);
      if (c === "\\") { i += 1; }
      else if (quote) { if (c === quote) { quote = ""; } }
      else if (c === "'" || c === '"') { quote = c; }
      else if (c === "," || !c) {
        var text = familyText(family.slice(start, i));
        var name = /^["']/.test(text) ? webFaceName(text) : cssUnescape(text, true).toLowerCase();
        names[name] = name in watched ? null : [];
        start = i + 1;
      }
    }
    return names;
  }

  /* 문서 안의 순서와 면을 고르는 조건을 함께 기록한다. WebKit은 FontFace 감싸개를 수집했다가 다시
   * 만들 수 있다. 받은 면은 같은 약속(loaded)으로 식별하고, 실패한 약속은 읽지 않는다. */
  function collectFaceIds(fonts, names, matches) {
    if (typeof fonts.forEach !== "function") { return; }
    fonts.forEach(function (face) {
      var name = webFaceName(String(face.family || ""));
      if (name in names) {
        if (names[name]) {
          var id = faceId(face.status === "loaded" && face.loaded || face);
          names[name].push(id, face.weight, face.style, face.stretch, face.unicodeRange, face.featureSettings,
            face.variationSettings, face.sizeAdjust, face.ascentOverride, face.descentOverride, face.lineGapOverride);
        }
        if (matches) { matches.push(face); }
      }
    });
  }

  /* 상자 없이 잰 문서에서만 묻는다. display: contents인 본문은 제 상자가 없어도 자식은 보인다. */
  function faceLayoutReady(doc) {
    var parent = doc && (doc.body || doc.documentElement);
    if (!parent || !doc.defaultView || typeof parent.getClientRects !== "function") { return false; }
    return parent.getClientRects().length || (doc.documentElement.getClientRects().length &&
      doc.defaultView.getComputedStyle(parent).display === "contents");
  }

  /* 글꼴을 다 받은 뒤에 교체하면 기다리던 요청이 없다. 명시적으로 다시 그리거나 갱신할 때
   * 바뀐 면을 찾아 예전 대체 글꼴로 잰 상자를 버린다. 묶음마다 문서당 한 번만 확인한다. */
  function currentFaceGeneration(doc, pass) {
    var memo = faceMemo(doc);
    if (pass && !pass.faces) { pass.faces = new WeakMap(); }
    if (pass && pass.faces.has(memo.generation)) { return memo.generation; }
    var fonts = doc && doc.fonts;
    if (memo.noLayout && faceLayoutReady(doc)) {
      /* 지금은 이 묶음만 고친다. 다음 웹 글꼴 요청이 끝날 때에는 다른 바탕 요소도 다시 맞춰야 한다. */
      REFIT_NEEDED.add(doc);
      resetFaceMeasurements(memo);
    } else if (fonts && (memo.hadFaces || fonts.size !== 0)) {
      var names = Object.create(null);
      var key;
      for (key in memo.watched) { names[key] = []; }
      collectFaceIds(fonts, names);
      for (key in names) {
        var prior = memo.watched[key];
        if (prior.length !== names[key].length || prior.some(function (value, i) { return value !== names[key][i]; })) {
          resetFaceMeasurements(memo);
          break;
        }
      }
    }
    /* 같은 묶음에서만 이름별 면을 한 번씩 찾는다. 면 자체는 문서의 표에 남기지 않는다. */
    if (pass) { pass.faces.set(memo.generation, Object.create(null)); }
    return memo.generation;
  }

  function faceBaseline(doc, family) {
    var memo = faceMemo(doc);
    if (family in memo.baselines) {
      return memo.baselines[family];
    }
    var parent = doc && (doc.body || doc.documentElement);
    if (!parent || typeof doc.createElement !== "function") {
      return null;
    }
    var probe = doc.createElement("div");
    probe.setAttribute("aria-hidden", "true");
    probe.style.cssText = "position:absolute;left:-9999px;top:0;visibility:hidden;" +
      "font-size:100px;font-weight:400;font-style:normal;line-height:1;white-space:nowrap";
    probe.style.fontFamily = family;
    var mark = doc.createElement("span");
    mark.style.cssText = "display:inline-block;width:0;height:0;vertical-align:baseline";
    probe.appendChild(doc.createTextNode("ᄀ"));
    probe.appendChild(mark);
    parent.appendChild(probe);
    var baseline = mark.offsetTop / 100;
    parent.removeChild(probe);
    /* 배치가 없을 때 잰 상자는 보인 뒤에 다시 그리거나 맞출 때 고친다. */
    if (!baseline) { memo.noLayout = true; }
    /* 배치가 없는 문서(display: none인 iframe, 프레임 없는 문서)의 기준선은 0으로 나온다. 런타임이 실린 문서에서 빌리고 적어 두지 않는다 — 보이게 되면
     * 이미 잰 글자도 제 문서의 기준선으로 다시 맞춘다(currentFaceGeneration). */
    if (!baseline && typeof document !== "undefined" && doc !== document) {
      return faceBaseline(document, family);
    }
    memo.baselines[family] = baseline;
    return baseline;
  }

  /* 글자 하나의 잉크 상자 [왼쪽, 위, 오른쪽, 아래, 전진폭](em). 잴 수 없거나 잉크가 없으면 null.
   * 잉크는 캔버스에 100px로 그려 화소를 훑는다 — WebKit의 measureText는 actualBoundingBox 좌우를 잉크가
   * 아니라 전진폭으로 돌려준다. 칸은 기준점 왼쪽 0.4em·위 1.4em부터 2em × 2em, 알파 절반 이상이 잉크다. */
  function faceBox(doc, family, text, weight, style) {
    var shape = (style && style !== "normal" ? style + " " : "") + (weight || 400);
    var key = family + "\u0000" + text + (shape === "400" ? "" : "\u0000" + shape);
    var memo = faceMemo(doc);
    if (key in memo.boxes) {
      return memo.boxes[key];
    }
    if (shape !== "400") {
      shape = readableFaceShape(doc, family, [shape, String(weight || 400), (style && style !== "normal" ? style + " " : "") + "400", "400"]);
    }
    var box = null;
    if (!memo.faceCanvas && doc && typeof doc.createElement === "function") {
      var canvas = doc.createElement("canvas");
      canvas.width = 200;
      canvas.height = 200;
      memo.faceCanvas = typeof canvas.getContext === "function" ? canvas.getContext("2d", { willReadFrequently: true }) : null;
    }
    var faceCanvas = memo.faceCanvas;
    var baseline = faceCanvas ? faceBaseline(doc, family) : null;
    watchFaceLoad(doc, family, text);
    if (faceCanvas && baseline !== null) {
      faceCanvas.clearRect(0, 0, 200, 200);
      faceCanvas.font = shape + " 100px " + family;
      faceCanvas.textBaseline = "alphabetic";
      faceCanvas.fillStyle = "#000";
      faceCanvas.fillText(text, 40, 140);
      var pixels = null;
      try {
        pixels = faceCanvas.getImageData(0, 0, 200, 200).data;
      } catch (error) {
        pixels = null;
      }
      var minX = 200;
      var minY = 200;
      var maxX = -1;
      var maxY = -1;
      for (var y = 0; pixels && y < 200; y += 1) {
        for (var x = 0; x < 200; x += 1) {
          if (pixels[(y * 200 + x) * 4 + 3] >= 128) {
            if (x < minX) { minX = x; }
            if (x > maxX) { maxX = x; }
            if (y < minY) { minY = y; }
            maxY = y;
          }
        }
      }
      if (maxX > minX && maxY > minY) {
        box = [(minX - 40) / 100, baseline + (minY - 140) / 100, (maxX + 1 - 40) / 100,
          baseline + (maxY + 1 - 140) / 100, faceCanvas.measureText(text).width / 100];
      }
    }
    memo.boxes[key] = box;
    return box;
  }

  /* 재 둔 상자와 지금 잰 상자가 다른가. 재 둔 값이 없으면(줄기 표본 따위) 다르다고 본다 */
  function faceBoxMoved(doc, family, text) {
    var boxes = faceMemo(doc).boxes;
    var key = family + "\u0000" + text;
    if (!(key in boxes)) { return true; }
    var before = boxes[key];
    delete boxes[key];
    return JSON.stringify(before) !== JSON.stringify(faceBox(doc, family, text));
  }

  /* 아직 받는 중인 웹 글꼴이면 지금은 대체 글꼴로 재고, 받은 뒤 다시 잰다. 받는 중인 글꼴은 document.fonts의
   * FontFace 상태로 본다 — WebKit의 fonts.check()는 받는 중에도 true를 돌려준다(기준선 탐침이 받기를 건다). */
  function watchFaceLoad(doc, family, text, shape, groups) {
    var fonts = doc && doc.fonts;
    if (!fonts) { return; }
    var request = (shape || "100px") + " " + family;
    var key = request + "\u0000" + text;
    /* 기록은 문서를 열쇠로 둔다 — WebKit은 document.fonts 감싸개를 수집하고 새로 만들어, 그것을 열쇠로 두면 기록이
     * 통째로 사라지고 실패한 요청을 다시 건다 */
    var loads = FACE_LOADS.get(doc);
    if (!loads) { loads = Object.create(null); FACE_LOADS.set(doc, loads); }
    var faces = groups && groups[family];
    if (!faces) {
      var memo = faceMemo(doc);
      var names = requestedFaces(family, memo.watched);
      faces = [];
      if (fonts.size !== 0) { collectFaceIds(fonts, names, faces); }
      if (faces.length) { memo.hadFaces = true; }
      for (var familyName in names) {
        if (names[familyName]) { memo.watched[familyName] = names[familyName]; }
      }
      if (groups) { groups[family] = faces; }
    }
    /* Face replacement invalidates every request for that family, including requests
     * whose text is no longer displayed. Do not retain detached FontFace objects. */
    Object.keys(loads).forEach(function (loadKey) {
      var load = loads[loadKey];
      if (load.family === family && (load.faces.length !== faces.length || !load.faces.every(function (entry, index) {
        return entry.face === faces[index];
      }))) { delete loads[loadKey]; }
    });
    var previous = loads[key];
    var sameFaces = previous && previous.faces.length === faces.length && previous.faces.every(function (entry, index) {
      return entry.face === faces[index] && entry.status === faces[index].status;
    });
    if (sameFaces) { return previous.status === "ready" ? undefined : previous.status; }
    if (previous) { delete loads[key]; }
    var waits = [];
    var needsLoad = faces.some(function (face) { return face.status !== "loaded"; }) ||
      (typeof fonts.check === "function" && !fonts.check(request, text));
    if (needsLoad && typeof fonts.load === "function") {
      /* WebKit can leave a canvas-started face.loaded pending after a failed request,
       * and fonts.check can be true for an errored face. fonts.load settles for the
       * actual text/shape request, including when another request started the face. */
      waits.push(fonts.load(request, text));
    } else if (needsLoad) {
      faces.forEach(function (face) { if (face.status === "loading" && face.loaded) { waits.push(face.loaded); } });
    }
    if (waits.length && typeof Promise === "function") {
      var snapshot = function () { return faces.map(function (face) { return {face: face, status: face.status}; }); };
      var record = {family: family, status: "pending", faces: snapshot()};
      loads[key] = record;
      var settle = function (status) {
        /* A removed/replaced face can finish after its replacement started. */
        if (loads[key] !== record) { return; }
        var asked = record.faces;
        record.status = status;
        record.faces = snapshot();
        /* Loaded native faces already cache success. Keep only exceptional settled
         * requests (failure or a nonmatching face), so editing does not retain every text. */
        if (status === "ready" && record.faces.every(function (entry) { return entry.status === "loaded"; }) &&
            (typeof fonts.check !== "function" || fonts.check(request, text))) { delete loads[key]; }
        /* 글자 후보(shape)는 대기를 돌려줬으니 꼭 다시 매핑한다. 기기 글꼴 맞춤은 물을 때 이미 쟀다 — 그 사이 면 상태가
         * 움직였을 때만 다시 잰다(queueRefitFaces가 지난 refit 뒤의 움직임도 본다) */
        var moved = record.faces.some(function (entry, index) { return entry.status !== asked[index].status; });
        /* WebKit은 받는 중인 면도 error로 보여 진짜 실패가 면 상태에 드러나지 않지만 대체 글꼴 상자는 달라진다 — 그 글자를 다시 재어 본다 */
        if (!shape && !moved && status === "failed") { moved = faceBoxMoved(doc, family, text); }
        queueRefitFaces(doc, Boolean(shape) || moved);
      };
      Promise.all(waits).then(function () { settle("ready"); }, function () { settle("failed"); });
      return "pending";
    }
  }

  function faceGlyph(text) {
    return JAMO_TO_COMPAT[text] || text;
  }

  var FACE_SAME = 0.02;
  function faceClose(box, expected) {
    for (var i = 0; i < 4; i += 1) {
      if (Math.abs(box[i] - expected[i]) > FACE_SAME) {
        return false;
      }
    }
    return true;
  }

  /* x' = s·x + t가 이 글꼴의 낱자 상자를 기준 상자로 옮긴다. 고른 배율 k = √(sx·sy)는 글자 크기로 줘서
   * 외곽선·굵기가 작은 글자를 메우지 않게 하고, 남은 가로·세로 비만 scale로 준다. */
  /* 글자 하나(잉크 상자 box)를 기대 상자(em)에 맞추는 값: 고른 배율 k = √(sx·sy)는 글자 크기, 남은 가로·세로 비는 scale, 옮김은
   * k로 나눈 em(글자 크기가 k인 요소 안에서 풀린다) */
  function faceFit(box, expected) {
    var sx = (expected[2] - expected[0]) / (box[2] - box[0]);
    var sy = (expected[3] - expected[1]) / (box[3] - box[1]);
    var k = Math.sqrt(sx * sy);
    return { k: k, scaleX: sx / k, scaleY: sy / k, x: (expected[0] - sx * box[0]) / k, y: (expected[1] - sy * box[1]) / k };
  }

  /* 세벌 고정 도장(ADR-026)의 기기 글꼴 노드는 도장의 text-stroke(획 굵기 보정, 노드 em)가 잉크를 바깥으로 절반씩 넓힌다. 그
   * 넓힘까지 표준 상자에 들게 상자를 절반만큼 안으로 줄여 맞춘다 — 원소 재료와 같은 잉크 자리라 이웃 자모·글자 칸에 닿지 않는다.
   * 도장 값만 보므로 같은 도장은 어디서나 같은 맞춤이다(L01). 도장이 없거나 획이 0이면 그대로다. */
  function stampInset(node, expected, profile) {
    var stamp = profile ? shapeStampFor(node, profile) : null;
    var stroke = stamp ? stamp[7] : 0;
    var half = stroke > 0 ? stroke / 2 : 0;
    if (!half || expected[2] - expected[0] <= 2 * half || expected[3] - expected[1] <= 2 * half) {
      return expected;
    }
    return [expected[0] + half, expected[1] + half, expected[2] - half, expected[3] - half, expected[4]];
  }

  var MIXED_FONT_ITEMS = typeof WeakMap === "function" ? new WeakMap() : null;

  function measuredLeafShape(node, source, item, snapshot) {
    var path = snapshot && (item.path || []).join("/");
    var value = snapshot && snapshot.leaves[path];
    if (!value || value.id !== item.source) { return leafShape(node, source, designFamily(source)); }
    return { weight: value.weight || source.weight, style: value.style || source.style };
  }

  function fitMixedFontLeaves(node, meta, doc, reference, palette, snapshot) {
    var entry = MIXED_FONT_ITEMS ? MIXED_FONT_ITEMS.get(node) : null;
    if (!entry || !palette) {
      return;
    }
    Array.prototype.slice.call(node.querySelectorAll(':scope > [part="leaf"]:not([data-fy-glyph-text])')).forEach(function (leaf) {
      leaf.remove();
    });
    var expected = entry.expected;
    var table = INK_BOXES[meta.inkBoxes];
    if (!expected || !table) {
      return;
    }
    var axes = elementAxes(expected, table.stroke, table.stroke);
    var placedPlain = 0;
    entry.items.forEach(function (item) {
      if (!item.font || item.glyph) {
        return;
      }
      var sourceOf = palette.sources[item.source];
      if (!sourceOf || sourceOf.kind !== "font") {
        return;
      }
      var drawn = measuredLeafShape(node, sourceOf, item, snapshot);
      var box = faceBox(doc, designFamily(sourceOf), item.drawing, drawn.weight, drawn.style);
      var region = strokesRegion(item.strokes, axes, table.stroke);
      if (!box || !(box[2] > box[0] && box[3] > box[1]) || !(region[2] > region[0] && region[3] > region[1])) {
        return;
      }
      if (sourceOf.strokeScale && sourceOf.strokeScale > 1) {
        var halfExtra = round4((sourceOf.strokeScale - 1) * 0.045) / 2;
        if (region[2] - region[0] > 2 * halfExtra && region[3] - region[1] > 2 * halfExtra) {
          region = [region[0] + halfExtra, region[1] + halfExtra, region[2] - halfExtra, region[3] - halfExtra];
        }
      }
      var fit = faceFit(box, region);
      var leaf = doc.createElement("span");
      leaf.setAttribute("part", "leaf");
      leaf.setAttribute("data-leaf-source", item.source);
      leaf.setAttribute("data-leaf-path", (item.path || []).join("/"));
      leaf.textContent = item.drawing;
      applyFontShape(leaf, sourceOf);
      if (sourceOf.strokeScale && sourceOf.strokeScale !== 1) {
        var baseStroke = "(var(--fy-stroke, var(--fy-slot-stroke, var(--fy-role-stroke, var(--fy-font-stroke, 0px)))) + " +
          "var(--fy-jamo-stroke, 0px) + var(--fy-case-stroke, 0px) + var(--fy-ctx-stroke, 0px) + var(--fy-syl-stroke, 0px))";
        if (sourceOf.strokeScale < 1) {
          leaf.style.setProperty("-webkit-text-stroke-width", "calc(" + baseStroke + " * " + round4(sourceOf.strokeScale) + ")");
        } else {
          leaf.style.setProperty("-webkit-text-stroke-width", "calc(" + baseStroke + " * " + round4(sourceOf.strokeScale) + " + " + round4((sourceOf.strokeScale - 1) * 0.045) + "em)");
        }
      }
      leaf.style.setProperty("--fy-leaf-size", round4(fit.k) + "em");
      leaf.style.setProperty("--fy-leaf-scale-x", String(round4(fit.scaleX)));
      leaf.style.setProperty("--fy-leaf-scale-y", String(round4(fit.scaleY)));
      leaf.style.setProperty("--fy-leaf-x", round4(fit.x) + "em");
      leaf.style.setProperty("--fy-leaf-y", round4(fit.y) + "em");
      node.appendChild(leaf);
      placedPlain += 1;
    });
    if (placedPlain) {
      node.setAttribute("data-fy-leaves", "");
    }
    node.style.setProperty("--fy-face-width", round4(expected[4]) + "em");
  }

  function fitFaceNodes(root, meta, doc, inspection, pass, shapes) {
    var reference = inkBoxes(meta.inkBoxes);
    if (!reference || typeof root.querySelectorAll !== "function") {
      return;
    }
    var palette = appliedDesign(meta);
    var shapeProfile = fixedLayout(meta);
    if (inspection) { return inspectFaceNodes(root, meta, doc, reference, palette, shapeProfile, inspection); }
    var generation = currentFaceGeneration(doc, pass);
    if (palette) { noteMissingFamily(palette, doc); }
    var selector = meta.face === "mixed" ?
      '[part~="jamo"][data-fy-node-face="device"], [part~="jamo"][data-fy-node-face="mixed"], ' +
      '[part="content"][data-fy-standalone][data-fy-node-face="device"], [part="content"][data-fy-standalone][data-fy-node-face="mixed"]' :
      '[part~="jamo"]';
    Array.prototype.forEach.call(root.querySelectorAll(selector), function (node) {
      var snapshot = shapes && shapes.byNode.get(node);
      if (!shapes || shapes.all || snapshot) {
        fitFaceNode(node, meta, doc, reference, palette, shapeProfile, null, snapshot);
      }
    });
    MEASURED_ROOTS.set(root, generation);
  }

  /* 기기 글꼴 노드 하나(fitFaceNodes). target(노드 em의 [왼, 위, 오른, 아래])이 있으면 표준 잉크 상자 대신 그 상자에 글자를 맞춘다 —
   * 네모꼴에서 글꼴 기본이 아닌 나누기의 조각을 기본 나누기 자리로 옮길 때(fitSquareSplits, ADR-034 §5). 디자인이 없는 노드만 */
  function fitFaceNode(node, meta, doc, reference, palette, shapeProfile, target, snapshot) {
    if (meta.face === "mixed" && node.getAttribute("data-fy-node-face") === "mixed") {
      fitMixedFontLeaves(node, meta, doc, reference, palette, snapshot);
      return;
    }
    var text = node.dataset.jamo || node.dataset.fyStandalone;
    /* 페이지가 font-kku:render에서 덧댄 part="jamo" 노드에는 data-jamo가 없을 수 있다 */
    var design = text && mappedDesignNode(node, text, palette) ? null : palette;
    if (node.hasAttribute("data-fy-glyph-mapped")) { clearGlyphMapping(node); }
    var expected = text ? reference[text] : null;
    if (!expected) {
      return;
    }
    var family = meta.family;
    var shape = null;
    if (!design && shapeProfile && fixedWholeLeaves(node, text, meta, shapeProfile, reference, doc)) {
      return;
    }
    if (design) {
      /* 글꼴 팔레트(ADR-025 §9): 자모 하나가 한 글꼴의 통째 글자면 그 글꼴로 노드를 맞추고, 조각마다 다른 글꼴이거나 조립식이면
       * 조각마다 잎([part="leaf"])을 낸다 */
      shape = fontPlan(node, text, expected, meta, design, doc, snapshot);
      if (!shape) {
        return;
      }
      family = designFamily(shape);
    }
    var goal = target || stampInset(node, expected, shapeProfile);
    if (shape && shape.strokeScale && shape.strokeScale !== 1) {
      var scale = shape.strokeScale;
      var baseStroke = "(var(--fy-stroke, var(--fy-slot-stroke, var(--fy-role-stroke, var(--fy-font-stroke, 0px)))) + " +
        "var(--fy-jamo-stroke, 0px) + var(--fy-case-stroke, 0px) + var(--fy-ctx-stroke, 0px) + var(--fy-syl-stroke, 0px))";
      if (scale < 1) {
        node.style.setProperty("-webkit-text-stroke-width", "calc(" + baseStroke + " * " + round4(scale) + ")");
      } else {
        var extra = round4((scale - 1) * 0.045);
        node.style.setProperty("-webkit-text-stroke-width", "calc(" + baseStroke + " * " + round4(scale) + " + " + extra + "em)");
        var halfExtra = extra / 2;
        if (!target && goal && goal[2] - goal[0] > 2 * halfExtra && goal[3] - goal[1] > 2 * halfExtra) {
          goal = [goal[0] + halfExtra, goal[1] + halfExtra, goal[2] - halfExtra, goal[3] - halfExtra, goal[4]];
        }
      }
    } else if (meta.face === "mixed") {
      node.style.removeProperty("-webkit-text-stroke-width");
    }
    if (!goal || !(goal[2] > goal[0] && goal[3] > goal[1])) {
      return;
    }
    /* 그 글꼴의 조합용 자모가 이미 표준 상자에 있으면(±FACE_SAME em) 그 글자를 그대로 맞추고, 아니면(Noto Sans CJK
     * 같은 위치형) 낱자로 바꾼다 — 표준 상자를 낸 글꼴(Apple SD)에서는 원래 렌더와 같다. */
    var glyph = text;
    var seen = snapshot && snapshot.whole;
    var weight = shape ? (seen && seen.weight) || drawnShapeValue(node, "fontWeight", PLAIN_WEIGHT, shape.weight, family) : undefined;
    var style = shape ? (seen && seen.style) || drawnShapeValue(node, "fontStyle", PLAIN_STYLE, shape.style, family) : undefined;
    /* 고정 글꼴 모양의 머리 음절(완성형 머리 글자, ADR-030 §4)은 그리는 굵기(모양 값 font-weight)로 잰다 — 완성형 글자는 굵은 꼴의
     * 잉크 상자가 400보다 0.01–0.02em 넓어(Apple SD 고·호), 400으로 재면 받침 쪽으로 넘친다. 조합용 자모(조각)는 거의 같아 그대로다 */
    if (!design && shapeProfile && / head /.test(" " + node.getAttribute("part") + " ")) {
      var headStamp = shapeStampFor(node, shapeProfile);
      weight = headStamp && headStamp[6] !== 400 ? String(headStamp[6]) : undefined;
    }
    var box = faceBox(doc, family, text, weight, style);
    if (!box || !faceClose(box, expected)) {
      glyph = faceGlyph(text);
      box = glyph === text ? box : faceBox(doc, family, glyph, weight, style);
    }
    if (!box || !(box[2] > box[0] && box[3] > box[1])) {
      return;
    }
    var fit = faceFit(box, goal);
    node.style.setProperty("--fy-face-glyph", JSON.stringify(glyph));
    writeFaceFit(node, fit);
    node.style.setProperty("--fy-face-width", round4(expected[4]) + "em");
  }

  function writeFaceFit(node, fit) {
    node.style.setProperty("--fy-face-size", round4(fit.k) + "em");
    node.style.setProperty("--fy-face-scale-x", String(round4(fit.scaleX)));
    node.style.setProperty("--fy-face-scale-y", String(round4(fit.scaleY)));
    /* translate는 ::before의 em(= 노드 em × k)으로 풀리므로 k로 나눈다 */
    node.style.setProperty("--fy-face-x", round4(fit.x) + "em");
    node.style.setProperty("--fy-face-y", round4(fit.y) + "em");
  }

  /* 선택한 바탕 요소에만 쓰는 제작 확장과의 내부 경계. 낱자 선택과 잎·후보·나누기 맞춤이 끝난 뒤에
   * 원래 B와 T를 읽는다. 확장은 목표 상자만 바꾸며 기존 자모·너비·바깥의 직접 편집을 건드리지 않는다. */
  var DEVICE_FITS;
  function deviceFitInput(host) {
    var state = STATE.get(host);
    var root = state && getManagedRoot(host);
    if (!root) { return null; }
    var meta = state.options.fontMeta;
    if (meta.face !== "device") { return { root: root, device: false }; }
    return fitFaceNodes(root, meta, host.ownerDocument, state.options);
  }

  function inspectFaceNodes(root, meta, doc, reference, palette, profile, options) {
    var source = palette && palette.mode === "font" ? palette.sources[palette.defaults.source] : null;
    var plain = !palette || (source && palette.materials.fonts.length === 1 && !(source.glyphs || []).length);
    return {
      root: root, family: meta.family, layout: meta.layout, depth: options.depthOptions,
      device: true, standard: meta.inkBoxes === "standard", epoch: faceMemo(doc).boxes,
      plain: Boolean(plain && !meta.layoutStatus && !meta.faceStatus && !meta.compositionStatus &&
        (!meta.compositionPieces || meta.compositionPieces === "none")),
      read: function (node) {
        var text = node.dataset.jamo;
        var expected = reference && reference[text];
        if (!expected || !plain || node.hasAttribute("data-fy-leaves") || node.hasAttribute("data-fy-glyph-mapped") ||
            node.hasAttribute("data-fy-glyph-status") || node.querySelector('[part="leaf"]')) { return null; }
        var value = cssGlyphString(node.style.getPropertyValue("--fy-face-glyph"));
        var glyph = value && value.text;
        if (!glyph || (glyph !== text && glyph !== faceGlyph(text))) { return null; }
        var weight = source && drawnShapeValue(node, "fontWeight", PLAIN_WEIGHT, source.weight, meta.family);
        var style = source && drawnShapeValue(node, "fontStyle", PLAIN_STYLE, source.style, meta.family);
        var box = faceBox(doc, meta.family, glyph, weight, style);
        var target = stampInset(node, expected, profile);
        return {
          glyph: glyph, weight: weight || 400, box: box, target: target,
          measure: function (requested) { return faceBox(doc, meta.family, glyph, String(requested), style); },
          fit: function (measured, goal, contain) {
            writeFaceFit(node, (contain ? containGlyph : faceFit)(measured, goal));
          }
        };
      }
    };
  }

  /* 고정 글꼴 모양(세벌식·직결식)의 통짜 모음 노드(기기 글꼴 재료) — 합자 모음 글자 하나는 그 글꼴의 비례(ㅗ 꼭지가 높다)라 모양의
   * 초성과 겹친다. 조각 낱자 둘(ㅗ·ㅣ)을 잎으로 내어 낱 나누기의 조각 자리(fixedPartRegions)에 맞춘다 — 원소·그림 재료의
   * fitFixedParts와 같은 자리. 노드의 text-stroke 절반만큼 안으로 맞춘다(stampInset과 같다). 냈으면 true */
  function fixedWholeLeaves(node, text, meta, profile, reference, doc) {
    var part = " " + (node.getAttribute("part") || "") + " ";
    var split = HANGUL_TABLES.splitJungseong[text];
    if (!split || !/ jungseong /.test(part) || / jungseong-(?:base|tail) /.test(part) || !profile.cell) {
      return false;
    }
    var stamp = shapeStampFor(node, profile);
    var pieces = stamp ? caseStamp(profile.stamps[text], profile.model === "case-fixed" ? layoutCase(node) : "") : null;
    if (!pieces || !Array.isArray(pieces[0])) {
      return false;
    }
    /* 글자 칸 em ↔ 노드 em: 모양 값은 노드 em 상자를 글자 칸 em으로 x = left + size·scale·u로 옮긴다 */
    var origin = function (value) {
      return [value[0] * profile.cell.width / 100, value[1] * profile.cell.height / 100, value[2] * value[3], value[2] * value[4]];
    };
    var whole = origin(stamp);
    var leaves = split.parts.map(function (piece, index) {
      /* 낱 나누기의 그 조각 노드가 그리는 것과 같게 — 조각 값의 text-stroke 절반만큼 안으로 맞춘 상자(stampInset)를 그 조각 자리로 */
      var own = pieces[index];
      var inset = own[7] > 0 ? own[7] / 2 : 0;
      var box0 = reference[piece];
      var expected = [box0[0] + inset, box0[1] + inset, box0[2] - inset, box0[3] - inset];
      var at = origin(own);
      var cell = [at[0] + at[2] * expected[0], at[1] + at[3] * expected[1], at[0] + at[2] * expected[2], at[1] + at[3] * expected[3]];
      var target = [(cell[0] - whole[0]) / whole[2], (cell[1] - whole[1]) / whole[3], (cell[2] - whole[0]) / whole[2], (cell[3] - whole[1]) / whole[3]];
      var glyph = piece;
      var box = faceBox(doc, meta.family, piece);
      if (!box || !faceClose(box, box0)) {
        glyph = faceGlyph(piece);
        box = glyph === piece ? box : faceBox(doc, meta.family, glyph);
      }
      if (!box || !(expected[2] > expected[0] && expected[3] > expected[1] && target[2] > target[0] && target[3] > target[1])) {
        return null;
      }
      /* 획 넓힘: 조각 노드에서 text-stroke는 글자 배율(k)과 함께 커진다 — 잎 글자 크기 대비 같은 비(own[7] / k)로 */
      return [glyph, faceFit(box, target), own[7], faceFit(box, expected).k];
    });
    if (leaves.some(function (leaf) { return !leaf; })) {
      return false;
    }
    Array.prototype.slice.call(node.querySelectorAll(':scope > [part="leaf"]')).forEach(function (leaf) { node.removeChild(leaf); });
    leaves.forEach(function (entry) {
      var leaf = doc.createElement("span");
      leaf.setAttribute("part", "leaf");
      leaf.textContent = entry[0];
      leaf.style.setProperty("--fy-leaf-size", round4(entry[1].k) + "em");
      leaf.style.setProperty("--fy-leaf-scale-x", String(round4(entry[1].scaleX)));
      leaf.style.setProperty("--fy-leaf-scale-y", String(round4(entry[1].scaleY)));
      leaf.style.setProperty("--fy-leaf-x", round4(entry[1].x) + "em");
      leaf.style.setProperty("--fy-leaf-y", round4(entry[1].y) + "em");
      /* 조각 노드와 같은 사슬 — 페이지·꾸밈 --fy-stroke가 모양 값(조각 노드에서는 --fy-slot-stroke 단계)을 이기고 자모·짜임·문맥·
       * 음절 보정을 더한다. 조각 노드 em의 값을 잎 em으로(÷ k). 전에는 모양 값만 인라인으로 달아 --fy-stroke: 0px·neon·blueprint
       * 꾸밈에서도 ㅗ 막대가 굵은 선으로 꽉 찼다(0.1.4 탐색 round 2 records-18) */
      leaf.style.setProperty("-webkit-text-stroke-width", "calc((var(--fy-stroke, " + round4(entry[2]) + "em) + var(--fy-jamo-stroke, 0px) + " +
        "var(--fy-case-stroke, 0px) + var(--fy-ctx-stroke, 0px) + var(--fy-syl-stroke, 0px)) / " + round4(entry[3]) + ")");
      node.appendChild(leaf);
    });
    node.setAttribute("data-fy-leaves", "");
    node.style.removeProperty("--fy-face-glyph");
    node.style.setProperty("--fy-face-width", round4(reference[text][4]) + "em");
    return true;
  }

  /* 글꼴 팔레트의 자모 노드 하나. 통째 글자 하나면 그 글꼴 소스를 돌려주고(호출한 쪽이 맞춘다), 잎을 냈으면 null. 잎은
   * 조립 계획의 조각마다 그 글꼴의 낱자를 조각 자리(뼈대 획 묶음의 잉크 영역)에 맞춘다 — ADR-023 맞춤과 같은 셈이다. */
  function fontPlan(node, text, expected, meta, design, doc, snapshot) {
    Array.prototype.slice.call(node.querySelectorAll(':scope > [part="leaf"]')).forEach(function (leaf) { node.removeChild(leaf); });
    node.removeAttribute("data-fy-leaves");
    node.style.removeProperty("--fy-face-glyph");
    var skeleton = skeletonFor(node, text);
    if (!skeleton) {
      var fallbackSource = design.sources[design.defaults.source];
      if (fallbackSource && fallbackSource.kind === "font") {
        applyFontShape(node, fallbackSource);
        return fallbackSource;
      }
      return null;
    }
    var env = { design: design, set: null, sourceId: null, cells: null, geometry: true, trace: [], pieces: meta.compositionPieces || "" };
    var requests = designRequests(node, skeleton, design);
    var standalone = node.getAttribute("part") === "content";
    var code = text.charCodeAt(0);
    var context = code >= 0x11A8 && code <= 0x11FF ? "jong" : code >= 0xAC00 ? "bar" : "";
    if (code >= 0x1100 && code <= 0x1112) {
      context = overBar(node) ? "bar" : "cho";
    }
    if (standalone && code <= 0x314E) {
      context = "ㄸㅃㅉ".indexOf(text) >= 0 ? "bar" : "jong";
    }
    var items = [];
    skeleton.forEach(function (group, index) {
      var top = requests[index];
      planRequest({
        jamo: group[0], strokes: group[1], context: /[\u314F-\u3163]/.test(group[0]) ? "" : context,
        rootJamo: top.rootJamo, rootRole: top.rootRole, layout: top.layout, hasFinal: top.hasFinal,
        path: top.path, binding: top.binding, inherited: top.inherited, level: 0
      }, env, items);
    });
    if (JAMO_DRAWINGS) {
      writableStrokeInfo(node).trace = env.trace;
    }
    /* 뼈대와 같은 순서로 한 글꼴을 썼는지 첫 항목과 직접 대조한다. */
    var single = items.length > 0 && items.length === skeleton.length && items.every(function (item, index) {
      return item.font && item.source === items[0].source && item.drawing === skeleton[index][0];
    });
    if (single) {
      var source = design.sources[items[0].source];
      applyFontShape(node, source);
      noteFontIdentity(env.trace, doc, source, text);
      return source;
    }
    var table = INK_BOXES[meta.inkBoxes];
    var axes = elementAxes(expected, table.stroke, table.stroke);
    items.forEach(function (item) {
      if (!item.font) {
        return;
      }
      var sourceOf = design.sources[item.source];
      var drawn = measuredLeafShape(node, sourceOf, item, snapshot);
      var box = faceBox(doc, designFamily(sourceOf), item.drawing, drawn.weight, drawn.style);
      var region = strokesRegion(item.strokes, axes, table.stroke);
      if (!box || !(box[2] > box[0] && box[3] > box[1]) || !(region[2] > region[0] && region[3] > region[1])) {
        return;
      }
      var fit = faceFit(box, region);
      var leaf = doc.createElement("span");
      leaf.setAttribute("part", "leaf");
      leaf.setAttribute("data-leaf-source", item.source);
      leaf.setAttribute("data-leaf-path", item.path.join("/"));
      leaf.textContent = item.drawing;
      applyFontShape(leaf, sourceOf);
      leaf.style.setProperty("--fy-leaf-size", round4(fit.k) + "em");
      leaf.style.setProperty("--fy-leaf-scale-x", String(round4(fit.scaleX)));
      leaf.style.setProperty("--fy-leaf-scale-y", String(round4(fit.scaleY)));
      leaf.style.setProperty("--fy-leaf-x", round4(fit.x) + "em");
      leaf.style.setProperty("--fy-leaf-y", round4(fit.y) + "em");
      node.appendChild(leaf);
      noteFontIdentity(env.trace.filter(function (entry) { return entry.path === item.path && entry.source === item.source; }), doc, sourceOf, item.drawing);
    });
    node.setAttribute("data-fy-leaves", "");
    node.style.setProperty("--fy-face-width", round4(expected[4]) + "em");
    return null;
  }

  /* 뼈대 획 묶음(0–1)의 잉크 영역(em) — 중심선 상자를 획 굵기의 절반만큼 넓힌다 */
  function strokesRegion(strokes, axes, stroke) {
    var box = strokesExtent(strokes);
    return [axes.x(box[0]) - stroke / 2, axes.y(box[1]) - stroke / 2, axes.x(box[2]) + stroke / 2, axes.y(box[3]) + stroke / 2];
  }

  function mappedFontDesign(design) {
    return design && design.materials.mapped;
  }

  /* A mapped source that is not reached by this node must not alter its existing font palette path. */
  function mappedDesignNode(node, text, design) {
    if (!mappedFontDesign(design)) { return false; }
    var skeleton = skeletonFor(node, text);
    if (!skeleton) { return Boolean(design.sources[design.defaults.source] && design.sources[design.defaults.source].glyphs); }
    var requests = designRequests(node, skeleton, design);
    var env = {design: design, geometry: true, trace: []};
    skeleton.forEach(function (group, index) {
      planRequest(Object.assign({}, requests[index], {jamo: group[0], strokes: group[1], context: "", level: 0}), env, []);
    });
    return env.trace.some(function (entry) {
      var sid = entry.effectiveSource || entry.source;
      return Boolean(sid && design.sources[sid] && design.sources[sid].glyphs);
    });
  }


  /* ── §6 문자 재료·글자 매핑(ADR-032) ── 영문·숫자·기호를 자모 획 모양에 맞추기 — 잉크 재기(glyphInkBox), 마디에서 잘라 늘이기, applyGlyphMappings, 출처 확신 */
  var GLYPH_VARIABLES = [
    ["--fy-glyph-candidate", "--fy-glyph-text"], ["--fy-tune-glyph-candidate", "--fy-tune-glyph-text"],
    /* 범위 사다리(ADR-035): 이 글자만 > 문맥 > 같은 짜임 > 자모 — 좁은 수준이 넓은 수준을 이긴다(특이도와 상관없이) */
    ["--fy-syl-glyph-candidate", "--fy-syl-glyph-text"], ["--fy-ctx-glyph-candidate", "--fy-ctx-glyph-text"],
    ["--fy-case-glyph-candidate", "--fy-case-glyph-text"], ["--fy-jamo-glyph-candidate", "--fy-jamo-glyph-text"],
    ["--fy-slot-glyph-candidate", "--fy-slot-glyph-text"], ["--fy-font-glyph-candidate", "--fy-font-glyph-text"]
  ];
  var GLYPH_RESULTS = new WeakMap();
  var GLYPH_ORIGINALS = new WeakMap();
  /* 고정 글꼴 모양의 통짜 모음에서 매핑 잎이 나누기 조각 잎을 대신한 노드 — 매핑을 지우면 조각 잎을 다시 맞춘다 */
  var GLYPH_WHOLE_REPLACED = typeof WeakSet === "function" ? new WeakSet() : { add: function () {}, has: function () { return false; }, delete: function () {} };
  var GLYPH_RENDER_KEYS = new WeakMap();
  /* Measured by the existing head-part probe, in standard head center-line units. Never semantic nodes. */
  var GLYPH_HEAD_TARGETS = new WeakMap();
  /* Explicit CSS material snapshots. Values contain strings/selections only, never retained DOM nodes. */
  var GLYPH_MATERIAL_CSS = new WeakMap();
  /* 문자 재료 잎은 읽는 글이 아니라 그리는 재료다(읽는 글은 sr-source). 잎과 측정 탐침·캔버스를 언어 없음(zxx)으로 두어 일반 글꼴
   * 낱말과 대체 글꼴이 같은 글꼴로 풀리게 한다 — lang="ko" 페이지에서 sans-serif가 화면에서는 한글 기본 글꼴, 캔버스에서는 언어
   * 없는 기본 글꼴로 풀려 측정과 그림이 어긋났다(Chromium·WebKit·Firefox 모두). */
  var GLYPH_LANG = "zxx";

  function cssGlyphString(value) {
    var text = String(value || "").trim();
    if (!text) { return null; }
    if (text === "none") { return { disabled: true }; }
    var quote = text.charAt(0);
    if ((quote !== '"' && quote !== "'") || text.charAt(text.length - 1) !== quote) { return { error: "GLYPH_TEXT_INVALID" }; }
    for (var cursor = 1; cursor < text.length - 1; cursor += 1) {
      if (text.charAt(cursor) === quote) { return {error: "GLYPH_TEXT_INVALID"}; }
      if (text.charAt(cursor) === "\\") {
        cursor += 1;
        if (cursor >= text.length - 1) { return {error: "GLYPH_TEXT_INVALID"}; }
      }
    }
    text = cssUnescape(text.slice(1, -1));
    return glyphTextValid(text) ? { text: text } : { error: "GLYPH_TEXT_INVALID" };
  }

  function readGlyphSelection(style) {
    for (var i = 0; i < GLYPH_VARIABLES.length; i += 1) {
      var candidate = String(style.getPropertyValue(GLYPH_VARIABLES[i][0]) || "").trim();
      var text = String(style.getPropertyValue(GLYPH_VARIABLES[i][1]) || "").trim();
      if (candidate) {
        if (candidate === "none") { return { disabled: true }; }
        var id = readIdent(style, GLYPH_VARIABLES[i][0]);
        return DESIGN_SOURCE_ID.test(id) ? {candidate: id} : {error: "GLYPH_CANDIDATE_MISSING"};
      }
      if (text) { return cssGlyphString(text); }
    }
    return null;
  }

  var GLYPH_WEIGHTS = ["--fy-weight", "--fy-syl-weight", "--fy-ctx-weight", "--fy-case-weight", "--fy-jamo-weight", "--fy-slot-weight", "--fy-role-weight"];

  /* 새 문자 재료만의 측정. 기존 한글 맞춤 캐시/크기를 바꾸지 않고 다문자 폭과 실제 글꼴 설정을 잉크 화소로 잰다. */
  function glyphInkBox(doc, source, text, style, node, pass) {
    var family = source.familyCss || designFamily(source);
    var weightOverride = GLYPH_WEIGHTS.some(function (key) {
      return String(style.getPropertyValue(key) || "").trim();
    });
    var weight = weightOverride ? style.fontWeight : source.weight || style.fontWeight || "400";
    var slant = source.style || style.fontStyle || "normal";
    var baseSlant = style.fontStyle || "normal";
    var baseWeight = style.fontWeight || "400";
    var drawn = leafShape(node, source, family);
    var drawnWeight = weightOverride ? style.fontWeight : drawn.weight || style.fontWeight || "400";
    var drawnSlant = drawn.style || style.fontStyle || "normal";
    var shape = readableFaceShape(doc, family, [drawnSlant + " " + drawnWeight, baseSlant + " " + drawnWeight, drawnSlant + " " + baseWeight, baseSlant + " " + baseWeight]);
    var stretch = canvasStretch(source.stretch || style.fontStretch || "normal");
    if (!stretch) { return { error: "GLYPH_FONT_SETTINGS_UNSUPPORTED" }; }
    var variation = source.variationSettings && Object.keys(source.variationSettings).length ? source.variationSettings : style.fontVariationSettings || "normal";
    if (variation !== "normal" || (style.fontFeatureSettings && style.fontFeatureSettings !== "normal")) {
      return { error: "GLYPH_FONT_SETTINGS_UNSUPPORTED" };
    }
    var letter = style.letterSpacing || "normal";
    var word = style.wordSpacing || "normal";
    var size = parseFloat(style.fontSize) || 16;
    var spacing = function (value) { return value === "normal" ? "0px" : (parseFloat(value) || 0) / size * 100 + "px"; };
    /* 잰 값은 버린 뒤 모양(shape)에 달렸고, 남긴 결과는 잎에 줄 원래 값을 함께 든다 — 둘 다 열쇠에 넣는다 */
    var key = [family, weight, slant, shape, stretch, text, letter, word, size, style.direction, style.fontKerning].join("\u0000");
    var generation = currentFaceGeneration(doc, pass);
    var loadStatus = watchFaceLoad(doc, family, text, shape + " 100px", pass.faces.get(generation));
    if (loadStatus === "pending") { return { error: "GLYPH_FONT_PENDING" }; }
    if (loadStatus === "failed") { return { error: "GLYPH_FONT_LOAD_FAILED" }; }
    var memo = faceMemo(doc);
    if (memo.ink[key]) { return memo.ink[key]; }
    var canvas = doc.createElement("canvas");
    var ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) { return { error: "GLYPH_MEASUREMENT_UNAVAILABLE" }; }
    var setup = function () {
      if ("lang" in ctx) { ctx.lang = GLYPH_LANG; }
      ctx.font = shape + " 100px " + family;
      if ("fontStretch" in ctx) { ctx.fontStretch = stretch; }
      if ("letterSpacing" in ctx) { ctx.letterSpacing = spacing(letter); }
      if ("wordSpacing" in ctx) { ctx.wordSpacing = spacing(word); }
      if ("fontKerning" in ctx) { ctx.fontKerning = style.fontKerning || "auto"; }
      ctx.direction = style.direction || "ltr";
      ctx.textAlign = "left";
      ctx.textBaseline = "alphabetic";
    };
    if (stretch !== "normal" && !("fontStretch" in ctx)) { return { error: "GLYPH_FONT_SETTINGS_UNSUPPORTED" }; }
    if ((letter !== "normal" && parseFloat(letter) && !("letterSpacing" in ctx)) ||
        (word !== "normal" && parseFloat(word) && !("wordSpacing" in ctx))) { return {error: "GLYPH_FONT_SETTINGS_UNSUPPORTED"}; }
    setup();
    var metrics = ctx.measureText(text);
    canvas.width = Math.ceil(Math.max(metrics.width, metrics.actualBoundingBoxRight || 0) + Math.max(200, metrics.actualBoundingBoxLeft || 0) + 200);
    var baselineY = Math.max(300, (metrics.actualBoundingBoxAscent || 0) + 100);
    canvas.height = Math.ceil(baselineY + Math.max(200, (metrics.actualBoundingBoxDescent || 0) + 100));
    if (canvas.width > 16384 || canvas.height > 16384 || canvas.width * canvas.height > 16777216) { return {error: "GLYPH_MEASUREMENT_UNAVAILABLE"}; }
    setup();
    var origin = Math.max(200, metrics.actualBoundingBoxLeft || 0);
    ctx.fillText(text, origin, baselineY);
    var pixels;
    try { pixels = ctx.getImageData(0, 0, canvas.width, canvas.height).data; } catch (_error) { return { error: "GLYPH_MEASUREMENT_UNAVAILABLE" }; }
    var analysis = glyphCoverageAnalysis(pixels, canvas.width, canvas.height, 4);
    var box = analysis && analysis.bounds;
    var readBaseline = function (at) {
      var parent = at.body || at.documentElement;
      var probe = at.createElement("span");
      probe.style.cssText = "position:absolute;left:-99999px;top:0;visibility:hidden;font-size:100px;line-height:1;white-space:nowrap";
      probe.setAttribute("lang", GLYPH_LANG);
      applyFontShape(probe, {familyCss: family, weight: weight, style: slant, stretch: stretch});
      var mark = at.createElement("span");
      mark.style.cssText = "display:inline-block;width:0;height:0;vertical-align:baseline";
      probe.appendChild(at.createTextNode(text)); probe.appendChild(mark); parent.appendChild(probe);
      var value = mark.offsetTop / 100;
      parent.removeChild(probe);
      return value;
    };
    /* 배치가 없는 문서는 기준선이 0으로 나온다(faceBaseline과 같다) */
    var baseline = readBaseline(doc) || (typeof document !== "undefined" && doc !== document ? readBaseline(document) : 0);
    if (!analysis || baseline === null) { return { error: "GLYPH_MEASUREMENT_UNAVAILABLE" }; }
    var result = { box: [(box[0] - origin) / 100, baseline + (box[1] - baselineY) / 100,
      (box[2] - origin) / 100, baseline + (box[3] - baselineY) / 100, metrics.width / 100], source: Object.assign({}, source, {familyCss: family, weight: weight, style: slant, stretch: stretch, letterSpacing: (parseFloat(letter) || 0) / size + "em", wordSpacing: (parseFloat(word) || 0) / size + "em"}) };
    result.ink = analysis.ink;
    memo.ink[key] = result;
    return result;
  }

  /* 투명 바탕 coverage의 순수 분석. channels=4는 기존 Canvas RGBA, 1은 검증된 단일 alpha다.
   * bbox는 alpha>=128, 바깥 1px margin·stem 계산은 기존 glyphInkMask와 같다. 가장자리에 닿는 잉크는 잘림으로 거부한다. */
  function glyphCoverageAnalysis(pixels, width, height, channels) {
    var box = [width, height, -1, -1];
    for (var y = 0; y < height; y += 1) {
      for (var x = 0; x < width; x += 1) {
        if (pixels[(y * width + x) * channels + channels - 1] >= 128) {
          box[0] = Math.min(box[0], x); box[1] = Math.min(box[1], y);
          box[2] = Math.max(box[2], x + 1); box[3] = Math.max(box[3], y + 1);
        }
      }
    }
    if (box[0] === 0 || box[1] === 0 || box[2] === width || box[3] === height || box[2] <= box[0] || box[3] <= box[1]) { return null; }
    return { bounds: box, ink: glyphInkMask(pixels, width, box, channels) };
  }

  /* 측정한 잉크(100px, 화소 = 0.01em)의 알파와 획 굵기. stemX는 세로 획의 폭(가로로 잰 잉크 길이의 가운데값), stemY는 가로 획의
   * 두께(세로로 잰 길이의 가운데값)다. 반투명 가장자리까지 알파로 더해 화소보다 곱게 잰다. 문자를 획 자리에 맞출 때 쓴다. */
  function glyphInkMask(pixels, stride, box, channels) {
    var left = box[0] - 1, top = box[1] - 1, w = box[2] - box[0] + 2, h = box[3] - box[1] + 2;
    var alpha = new Uint8Array(w * h);
    for (var y = 0; y < h; y += 1) {
      for (var x = 0; x < w; x += 1) { alpha[y * w + x] = pixels[((top + y) * stride + left + x) * channels + channels - 1]; }
    }
    var median = function (count, length, at) {
      var runs = [];
      for (var i = 0; i < count; i += 1) {
        var sum = 0;
        for (var j = 0; j <= length; j += 1) {
          var value = j < length ? at(i, j) : 0;
          if (value >= 32) { sum += value / 255; } else if (sum) { if (sum >= 0.5) { runs.push(sum); } sum = 0; }
        }
      }
      runs.sort(function (a, b) { return a - b; });
      return runs.length ? runs[Math.floor(runs.length / 2)] / 100 : 0;
    };
    /* 화소 (col, row)는 잉크 상자 왼쪽 위에서 한 화소 바깥(-0.01em)부터다 */
    return { w: w, h: h, alpha: alpha,
      stemX: median(h, w, function (row, col) { return alpha[row * w + col]; }),
      stemY: median(w, h, function (col, row) { return alpha[row * w + col]; }) };
  }

  /* 캔버스 fontStretch는 낱말 값만 받는다. 계산된 백분율을 낱말로 바꾸고, 낱말이 없는 값은 측정할 수 없다(null). */
  var CANVAS_STRETCH = {"50%": "ultra-condensed", "62.5%": "extra-condensed", "75%": "condensed", "87.5%": "semi-condensed",
    "100%": "normal", "112.5%": "semi-expanded", "125%": "expanded", "150%": "extra-expanded", "200%": "ultra-expanded"};
  function canvasStretch(value) {
    var text = String(value).trim().toLowerCase();
    if (CANVAS_STRETCH[text]) { return CANVAS_STRETCH[text]; }
    return Object.keys(CANVAS_STRETCH).some(function (key) { return CANVAS_STRETCH[key] === text; }) ? text : null;
  }

  /* 문자 재료를 자모 자리에 맞추는 셈(ADR-032 §12) — 문자를 그대로 놓지 않고 자모 획을 닮게 고쳐 놓는다. 고친 획의 굵기는
   * 글꼴의 획 굵기(잉크 상자 표의 stroke)에 맞춘다.
   * - 곧은 획 하나(ㅡ·ㅣ·짧은 획·빗금): 획 방향으로 돌려 길이를 획 길이에 맞추고, 글자의 획 두께(stemX·stemY)를 글꼴 획 굵기로
   *   바꾼다. 1의 깃처럼 획 밖으로 나온 모양은 같은 비로 남는다(길이의 0.45배까지). 점(·)은 짧은 획이 된다.
   * - 가로·세로 마디로 된 자모(ㄱ·ㄴ·ㅁ·ㄷ…): 글자를 마디 줄에서 잘라(9분할 늘이기) 마디는 획 굵기로, 그 사이만 늘인다. ¬가
   *   가로·세로 굵기가 같은 ㄱ이 된다. 글자에서 마디를 못 찾으면 자리에 맞춰 늘인다.
   * - 동그라미와 빗금 모양: 통째 자모는 글자 비율을 지켜 넣고(O·0·o가 달라 보인다), 조각은 자리에 맞춰 늘인다.
   * 결과는 잎마다 { fit, clip } — clip은 그 잎이 그릴 글자 부분(글자 em 상자, 없으면 null)이다. */
  function containGlyph(box, target) {
    var k = Math.min((target[2] - target[0]) / (box[2] - box[0]), (target[3] - target[1]) / (box[3] - box[1]));
    return { k: k, scaleX: 1, scaleY: 1, rotate: 0,
      x: ((target[0] + target[2]) / 2 - k * (box[0] + box[2]) / 2) / k,
      y: ((target[1] + target[3]) / 2 - k * (box[1] + box[3]) / 2) / k };
  }

  function lineGlyphFit(measured, segment, axes, stroke) {
    var box = measured.box, ink = measured.ink || {};
    var x1 = axes.x(segment[0]), y1 = axes.y(segment[1]), x2 = axes.x(segment[2]), y2 = axes.y(segment[3]);
    var width = box[2] - box[0], height = box[3] - box[1];
    var length = Math.sqrt((x2 - x1) * (x2 - x1) + (y2 - y1) * (y2 - y1)) + stroke;
    var upright = height > width * 1.2;
    var own = upright ? height : width;
    var across = upright ? width : height;
    var stem = (upright ? ink.stemX : ink.stemY) || across;
    var along = length / own;
    var cross = Math.min(stroke / stem, Math.max(stroke, length * 0.45) / across);
    var sx = upright ? cross : along;
    var sy = upright ? along : cross;
    var angle = Math.atan2(y2 - y1, x2 - x1) - (upright ? Math.PI / 2 : 0);
    while (angle > Math.PI / 2 + 1e-9) { angle -= Math.PI; }
    while (angle <= -Math.PI / 2 + 1e-9) { angle += Math.PI; }
    if (Math.abs(angle) < 1e-6) { angle = 0; }
    var cos = Math.cos(angle), sin = Math.sin(angle);
    var cx = sx * (box[0] + box[2]) / 2, cy = sy * (box[1] + box[3]) / 2;
    var k = Math.sqrt(sx * sy);
    return { k: k, scaleX: sx / k, scaleY: sy / k, rotate: angle * 180 / Math.PI,
      x: ((x1 + x2) / 2 - (cos * cx - sin * cy)) / k, y: ((y1 + y2) / 2 - (sin * cx + cos * cy)) / k };
  }

  /* 뼈대 마디가 모두 가로·세로면 세로 마디의 x 자리와 가로 마디의 y 자리(0–1). 빗금·동그라미가 있거나 마디가 하나면 null */
  function axisStems(strokes) {
    var xs = [], ys = [], count = 0;
    var add = function (list, value) {
      if (!list.some(function (seen) { return Math.abs(seen - value) < 1e-6; })) { list.push(value); }
    };
    for (var i = 0; i < strokes.length; i += 1) {
      if (!Array.isArray(strokes[i])) { return null; }
      for (var j = 0; j < strokes[i].length; j += 1) {
        var piece = strokes[i][j];
        if (Math.abs(piece[0] - piece[2]) < 1e-6) { add(xs, piece[0]); } else if (Math.abs(piece[1] - piece[3]) < 1e-6) { add(ys, piece[1]); } else { return null; }
        count += 1;
      }
    }
    var order = function (a, b) { return a - b; };
    return count > 1 ? { xs: xs.sort(order), ys: ys.sort(order) } : null;
  }

  /* 한 축의 자르는 줄. 글자 잉크(화소, 바깥 한 화소 포함)에서 뼈대 마디 자리 가까이(글자 폭의 ±25%) 잉크가 가장 많은 획 띠를
   * 찾는다. 목표 쪽 띠는 그 마디 자리를 가운데로, 글자 획 두께가 글꼴 획 굵기가 되는 폭이다. 못 찾으면 null */
  function sliceAxis(profile, stem, positions, low0, high0, map, from, to, stroke) {
    var size = profile.length;
    var band = Math.max(1, Math.round(stem * 100));
    var prefix = [0];
    for (var i = 0; i < size; i += 1) { prefix.push(prefix[i] + profile[i]); }
    var glyph = [1], target = [from], last = 1;
    for (var n = 0; n < positions.length; n += 1) {
      /* 마디 자리는 이 조각 뼈대의 범위 안 비율로 — ㄲ의 왼쪽 ㄱ은 세로 마디가 ㄲ의 0.37이지만 그 ㄱ의 오른쪽 끝이다 */
      var share = high0 - low0 > 1e-6 ? (positions[n] - low0) / (high0 - low0) : 0.5;
      var expect = 1 + share * (size - 2 - band);
      var low = Math.max(last, Math.floor(expect - size * 0.25)), high = Math.min(size - 1 - band, Math.ceil(expect + size * 0.25));
      var most = 0, best = -1, at;
      for (at = low; at <= high; at += 1) { most = Math.max(most, prefix[at + band] - prefix[at]); }
      if (!most) { return null; }
      /* 잉크가 가장 많은 띠(5% 안은 같다고 보고 마디 자리에 가까운 쪽) */
      for (at = low; at <= high; at += 1) {
        if (prefix[at + band] - prefix[at] >= most * 0.95 && (best < 0 || Math.abs(at - expect) < Math.abs(best - expect))) { best = at; }
      }
      var half = band / 100 * (stroke / stem) / 2;
      glyph.push(best, best + band);
      target.push(map(positions[n]) - half, map(positions[n]) + half);
      last = best + band;
    }
    glyph.push(size - 1);
    target.push(to);
    return { glyph: glyph, target: target };
  }

  function slicedGlyphFit(measured, strokes, axes, stroke) {
    var stems = axisStems(strokes);
    var ink = measured.ink;
    if (!stems || !ink || !ink.stemX || !ink.stemY) { return null; }
    var region = strokesRegion(strokes, axes, stroke);
    if (!ink.columns) {
      /* 잉크 합은 글자마다 한 번(측정 캐시에 붙는다) */
      ink.columns = new Float64Array(ink.w); ink.rows = new Float64Array(ink.h);
      for (var y = 0; y < ink.h; y += 1) {
        for (var x = 0; x < ink.w; x += 1) { ink.columns[x] += ink.alpha[y * ink.w + x]; ink.rows[y] += ink.alpha[y * ink.w + x]; }
      }
    }
    var extent = strokesExtent(strokes);
    var cutX = sliceAxis(ink.columns, ink.stemX, stems.xs, extent[0], extent[2], axes.x, region[0], region[2], stroke);
    var cutY = sliceAxis(ink.rows, ink.stemY, stems.ys, extent[1], extent[3], axes.y, region[1], region[3], stroke);
    if (!cutX || !cutY) { return null; }
    var box = measured.box;
    var emX = function (px) { return box[0] - 0.01 + px / 100; };
    var emY = function (px) { return box[1] - 0.01 + px / 100; };
    var cells = [];
    for (var i = 0; i + 1 < cutX.glyph.length; i += 1) {
      for (var j = 0; j + 1 < cutY.glyph.length; j += 1) {
        var gx0 = cutX.glyph[i], gx1 = cutX.glyph[i + 1], gy0 = cutY.glyph[j], gy1 = cutY.glyph[j + 1];
        var tx0 = cutX.target[i], tx1 = cutX.target[i + 1], ty0 = cutY.target[j], ty1 = cutY.target[j + 1];
        if (gx1 - gx0 < 1 || gy1 - gy0 < 1 || tx1 - tx0 <= 1e-4 || ty1 - ty0 <= 1e-4) { continue; }
        var sum = 0;
        for (var row = gy0; row < gy1; row += 1) {
          for (var col = gx0; col < gx1; col += 1) { sum += ink.alpha[row * ink.w + col]; }
        }
        /* 칸 넓이의 3% 아래 잉크는 이웃 획의 번짐이다 */
        if (sum < 255 * Math.max(1, 0.03 * (gx1 - gx0) * (gy1 - gy0))) { continue; }
        var ex0 = emX(gx0), ex1 = emX(gx1), ey0 = emY(gy0), ey1 = emY(gy1);
        var sx = (tx1 - tx0) / (ex1 - ex0), sy = (ty1 - ty0) / (ey1 - ey0), k = Math.sqrt(sx * sy);
        /* 안쪽 자르는 줄은 이웃 칸과 반 화소 겹쳐 틈이 보이지 않게, 잉크 끝에 닿은 바깥쪽은 자르지 않는다(번진 가장자리를 남긴다) */
        var edge = 0.005;
        cells.push({ fit: { k: k, scaleX: sx / k, scaleY: sy / k, rotate: 0, x: (tx0 - sx * ex0) / k, y: (ty0 - sy * ey0) / k },
          clip: [gx0 > 1 ? ex0 - edge : box[0] - 1, gy0 > 1 ? ey0 - edge : box[1] - 1,
            gx1 < ink.w - 1 ? ex1 + edge : box[2] + 1, gy1 < ink.h - 1 ? ey1 + edge : box[3] + 1] });
      }
    }
    return cells.length ? cells : null;
  }

  function glyphFit(measured, target, strokes, axes, stroke, whole) {
    var segment = strokes && strokes.length === 1 && Array.isArray(strokes[0]) && strokes[0].length === 1 ? strokes[0][0] : null;
    if (segment) { return [{ fit: lineGlyphFit(measured, segment, axes, stroke), clip: null }]; }
    var sliced = strokes ? slicedGlyphFit(measured, strokes, axes, stroke) : null;
    if (sliced) { return sliced; }
    if (whole) { return [{ fit: containGlyph(measured.box, target), clip: null }]; }
    var fit = faceFit(measured.box, target);
    fit.rotate = 0;
    return [{ fit: fit, clip: null }];
  }

  function clearGlyphMapping(node) {
    Array.prototype.slice.call(node.querySelectorAll(':scope > [part="leaf"][data-fy-glyph-text]')).forEach(function (leaf) { leaf.remove(); });
    node.removeAttribute("data-fy-glyph-mapped");
    GLYPH_RENDER_KEYS.delete(node);
    var original = GLYPH_ORIGINALS.get(node);
    if (original !== undefined) {
      if (original) { node.style.setProperty("--fy-face-glyph", original); } else { node.style.removeProperty("--fy-face-glyph"); }
      GLYPH_ORIGINALS.delete(node);
    }
  }

  /* Fixed-layout member regions reuse the element/SVG contract. Keep the semantic skeleton groups and
   * stroke order; only move their geometry. A whole vowel's rows identify its horizontal member. */
  function fitGlyphParts(skeleton, targets, lead) {
    if (!targets) { return null; }
    var into = function (strokes, target) {
      return fitSkeleton(strokes, [[[target[0], target[1], target[2], target[3]]]]);
    };
    if (!lead) {
      return skeleton.length === targets.length ? skeleton.map(function (group, index) {
        return [group[0], into(group[1], targets[index])];
      }) : null;
    }
    if (skeleton.length !== 1) { return null; }
    var rows = hoekRow(skeleton[0][0]) || [];
    var indices = [[], []];
    skeleton[0][1].forEach(function (stroke, index) {
      if (rows[index]) { indices[rows[index][2] === lead ? 0 : 1].push(index); }
    });
    if (!indices[0].length || !indices[1].length || indices[0].length + indices[1].length !== skeleton[0][1].length) { return null; }
    var strokes = [];
    indices.forEach(function (part, index) {
      into(part.map(function (at) { return skeleton[0][1][at]; }), targets[index]).forEach(function (stroke, at) {
        strokes[part[at]] = stroke;
      });
    });
    return [[skeleton[0][0], strokes]];
  }

  function glyphMaterialAttributes(leaf, material) {
    ["jamo", "root", "role", "path", "source"].forEach(function (key) {
      leaf.setAttribute("data-fy-material-" + key, key === "path" ? material.path.join("/") : material[key]);
    });
  }

  function glyphMaterialSelection(node, item, snapshot, key) {
    if (!snapshot.capture) { return snapshot.entries.get(key) || null; }
    var probe = node.ownerDocument.createElement("span");
    probe.setAttribute("part", "leaf");
    probe.setAttribute("lang", GLYPH_LANG);
    probe.setAttribute("aria-hidden", "true");
    probe.setAttribute("data-fy-material-probe", "");
    glyphMaterialAttributes(probe, item.material);
    probe.style.cssText = "position:absolute!important;visibility:hidden!important;pointer-events:none!important;animation:none!important";
    node.appendChild(probe);
    var selection;
    try { selection = readGlyphSelection(computedStyleFor(probe)); }
    finally { probe.remove(); }
    snapshot.entries.set(key, selection);
    return selection;
  }

  function applyGlyphMaterialCSS(node, items, env, snapshot, nodeIndex, text) {
    var problem = null;
    items.forEach(function (item) {
      if (!item.glyph || !item.material || problem) { return; }
      var key = JSON.stringify([nodeIndex, text, item.material]);
      var selection = glyphMaterialSelection(node, item, snapshot, key);
      if (!selection) { return; }
      if (selection.disabled || selection.error) {
        problem = selection.error || "GLYPH_MATERIAL_CSS_DISABLED";
        return;
      }
      var choice = selection.text !== undefined ? {text: selection.text, candidate: null, selection: "css"} :
        fontGlyphChoice(env.design.sources[item.source], {jamo: item.material.jamo, rootRole: item.material.role, path: []},
          {candidate: selection.candidate, seedValue: env.seedValue});
      if (!choice || choice.error) { problem = choice && choice.error || "GLYPH_CANDIDATE_MISSING"; return; }
      item.drawing = choice.text;
      var trace = env.trace[item.materialTrace];
      if (!trace || trace.glyph !== item.glyph) {
        env.trace.push({path: item.material.path, jamo: item.material.jamo, role: item.material.role, source: item.source,
          method: "direct", recipe: null, rules: [], result: "direct", status: "ok", diagnostic: null, glyph: choice});
      }
      Object.keys(item.glyph).forEach(function (name) { delete item.glyph[name]; });
      Object.assign(item.glyph, choice);
    });
    return problem;
  }

  /* 잉크를 재는 데 쓴 CSS 값. 글자 후보를 재다가 진단을 남긴 노드만 기억한다.
   * 진단을 보고 페이지가 글꼴을 바꾼 경우에는 원래대로 진단을 걷고 잰다. */
  var GLYPH_STATUS_FONTS = new WeakMap();
  function glyphStatusFont(style, items, design) {
    var names = GLYPH_WEIGHTS;
    items.forEach(function (item) {
      var source = item.fontSource || design.sources[item.source];
      if (!plainShape(source)) { names = names.concat(shapeVariables(source)); }
    });
    var shape = [style.fontFamily, style.fontWeight, style.fontStyle, style.fontStretch, style.fontSize,
      style.fontFeatureSettings, style.fontVariationSettings, style.fontKerning, style.letterSpacing,
      style.wordSpacing, style.direction];
    return shape.concat(names.map(function (name) { return style.getPropertyValue(name); })).join("\u0000");
  }

  function clearGlyphStatus(node) {
    if (node.hasAttribute("data-fy-glyph-status")) {
      node.removeAttribute("data-fy-glyph-status");
      GLYPH_STATUS_FONTS.delete(node);
    }
  }

  function setGlyphStatus(node, code, measured) {
    if (measured) {
      GLYPH_STATUS_FONTS.set(node, measured);
    } else {
      GLYPH_STATUS_FONTS.delete(node);
    }
    setDataIfChanged(node, "fyGlyphStatus", code);
  }

  function applyGlyphMappings(host, pass) {
    var state = STATE.get(host);
    var root = state && host.isConnected ? getManagedRoot(host) : null;
    if (!root) { return false; }
    var meta = state.options.fontMeta;
    var material = drawnMaterial(meta, vectorSetFor(state.options));
    var design = appliedDesign(meta);
    var materialCSS = GLYPH_MATERIAL_CSS.get(host);
    var invalidatedMaterialCSS = false;
    if (materialCSS) {
      var context = JSON.stringify([state.source, meta.design || "", meta.designRevision || "", state.options.font,
        meta.layout || "", meta.layoutRevision || "", state.options.depthOptions, meta.compositionPieces || ""]);
      if (materialCSS.context && materialCSS.context !== context && !materialCSS.capture) {
        materialCSS.entries.clear();
        materialCSS.context = context;
        materialCSS.invalidated = true;
      } else if (materialCSS.context !== context) {
        materialCSS.entries.clear();
        materialCSS.context = context;
      }
      if (materialCSS.invalidated) { invalidatedMaterialCSS = true; materialCSS = null; }
    }
    var summary = { mapped: 0, diagnostics: [] };
    if (invalidatedMaterialCSS) { summary.diagnostics.push({jamo: "", code: "GLYPH_MATERIAL_CSS_INVALIDATED"}); }
    var requested = invalidatedMaterialCSS;
    var changed = false;
    var redrawSplit = false;
    /* 고정 글꼴 모양 + 기기 글꼴의 통짜 모음은 나누기 맞춤(fixedWholeLeaves)이 조각 잎 둘을 두는데, 그 노드에 CSS 글자 후보가 오면
     * 매핑 잎과 겹쳤다(2026-11-03 조사의 결함 A 곁가지). 매핑을 낼 때 그 잎을 걷고, 매핑을 지우면 다시 맞춘다 */
    var fixedProfile = !design ? fixedLayout(meta) : null;
    var dropWholeLeaves = function (node) {
      if (!fixedProfile || !node.hasAttribute("data-fy-leaves") || node.hasAttribute("data-fy-glyph-mapped")) { return; }
      Array.prototype.slice.call(node.querySelectorAll(':scope > [part="leaf"]:not([data-fy-glyph-text])')).forEach(function (leaf) { leaf.remove(); });
      GLYPH_WHOLE_REPLACED.add(node);
    };
    var restoreWholeLeaves = function (node) {
      if (!GLYPH_WHOLE_REPLACED.has(node)) { return; }
      GLYPH_WHOLE_REPLACED.delete(node);
      node.removeAttribute("data-fy-leaves");
      if (fixedProfile) { fitFaceNode(node, meta, host.ownerDocument, inkBoxes(meta.inkBoxes), null, fixedProfile, null); }
    };
    Array.prototype.forEach.call(root.querySelectorAll('[part~="jamo"], [part="content"]'), function (node, nodeIndex) {
      if (!node.dataset) { return; }
      var text = node.dataset.jamo || node.dataset.fyStandalone || standaloneJamo(node.textContent);
      if (!text) { return; }
      var style = computedStyleFor(node);
      var selection = readGlyphSelection(style);
      var mapped = mappedDesignNode(node, text, design);
      /* 나누기 맞춤이 옮긴 디자인 없는 기기 글꼴 노드(fitSquareDevice). 맞춤은 매핑을 건드리지 않고 그 잎만 옮긴다 — 매핑을 내고 지우는 일은 여기서만 한다.
       * 아직 매핑이 없으면 기기 조각과 옮긴 칠을 치운 처음 상태에서 잰다(렌더 길과 같은 상태). 그 뒤 매핑을 못 내거나 지우면 기기 글자를 다시 맞춘다 */
      var fitted = Boolean(SQUARE_FITTED) && SQUARE_FITTED.get(node) === "device";
      var redraw = fitted && node.hasAttribute("data-fy-glyph-mapped");
      /* 후보를 아직 그릴 수 없으면(기다림·실패) 맞춘 기기 글자를 그대로 둔다 — 치웠다 다시 맞추면 refreshAll마다 바탕 요소마다 배치를 다시 한다 */
      if (fitted && !redraw && squareCandidateText(node, selection) &&
          !glyphInkBox(host.ownerDocument, {familyCss: canvasFamily(host.ownerDocument, style.fontFamily) || meta.family}, selection.text, style, node, pass).error) {
        restoreSquareDevice(node, meta, inkBoxes(meta.inkBoxes), host.ownerDocument);
        redraw = true;
      }
      var fail = function (code, measured) {
        redrawSplit = redrawSplit || redraw;
        clearGlyphMapping(node);
        restoreWholeLeaves(node);
        /* 새 나무의 문자 진단은 칸 표시보다 먼저 찍는다. 칸은 뒤의 벡터·자소판 칠에서 다시 고른다. */
        if (pass.route === "fresh") {
          if (node.hasAttribute("data-fy-sprite-cell")) { clearSpriteCell(node); }
          if (node.getAttribute("data-fy-vector-cell") === "") { node.removeAttribute("data-fy-vector-cell"); }
        }
        setGlyphStatus(node, code, measured);
        summary.diagnostics.push({ jamo: text, code: code });
      };
      /* 같은 진단을 지웠다 다시 쓰면 해당 속성을 보는 페이지가 refreshAll을 끝없이 부를 수 있다.
       * 최종 상태를 확인한 뒤 바뀐 값만 쓴다. 다음 자모를 읽기 전에는 적용을 마친다. */
      if ((!selection && !mapped) || (selection && selection.disabled)) {
        clearGlyphStatus(node);
        if (node.hasAttribute("data-fy-glyph-mapped")) { clearGlyphMapping(node); restoreWholeLeaves(node); changed = true; redrawSplit = redrawSplit || redraw; }
        return;
      }
      requested = true;
      if (node.getAttribute("part") === "content") { setDataIfChanged(node, "fyStandalone", text); }
      if (selection && selection.error) { fail(selection.error); return; }
      var reference = inkBoxes(meta.inkBoxes);
      var expected = reference && reference[text];
      /* 글꼴 CSS가 닿기 전(unloaded — 칸이 wait)에는 매핑하지 않고 진단도 남기지 않는다. 닿으면 그 재료로 다시 본다 */
      if (MATERIAL_CAPS[material].glyphs === "wait") {
        clearGlyphStatus(node);
        if (node.hasAttribute("data-fy-glyph-mapped")) { clearGlyphMapping(node); restoreWholeLeaves(node); changed = true; redrawSplit = redrawSplit || redraw; }
        return;
      }
      if (!expected || !materialCan(material, "glyphs")) { fail(MATERIAL_REFUSALS.glyphs); return; }
      var head = node.getAttribute("data-fy-role") === "head";
      var profile = fixedLayout(meta);
      /* A head is two structured requests, never an implicit interpretation of one CSS string.
       * Fixed layouts define their regions; square layouts share the existing head-part probe. */
      var headRegions = head && profile ? fixedPartRegions(node, profile, reference, true) : null;
      var measuredHead = head && !profile ? GLYPH_HEAD_TARGETS.get(node) : null;
      var unmeasuredHead = head && !headRegions && !measuredHead;
      var captureUnmeasured = unmeasuredHead && materialCSS && materialCSS.capture && !selection;
      if (head && (selection || unmeasuredHead) && !captureUnmeasured) { fail("GLYPH_HEAD_UNSUPPORTED"); return; }
      var wholeVowel = profile && HANGUL_TABLES.splitJungseong[text] && !/jungseong-(base|tail)/.test(node.getAttribute("part") || "");
      var vowelRegions = wholeVowel ? fixedPartRegions(node, profile, reference, false) : null;
      /* Explicit whole text/candidate selection is one direct material, never an inferred member recipe. */
      if (wholeVowel && !vowelRegions) { fail("GLYPH_LAYOUT_UNSUPPORTED"); return; }
      var items = [];
      var mixedNode = meta.face === "mixed" && node.getAttribute("data-fy-node-face") === "mixed";
      var env = { design: design, host: host, dynamicSources: DYNAMIC_SOURCES ? DYNAMIC_SOURCES.get(host) || null : null,
        geometry: true, trace: [], seedValue: GLYPH_SEEDS.has(node) ? GLYPH_SEEDS.get(node) : null,
        candidate: selection && selection.candidate || null, pieces: meta.compositionPieces || "", materialCSS: Boolean(materialCSS && !selection) };
      var skeleton = skeletonFor(node, text);
      var originalSkeleton = skeleton;
      if ((head || wholeVowel) && skeleton && !captureUnmeasured) {
        var partStroke = INK_BOXES[meta.inkBoxes].stroke;
        var targets = measuredHead || headTargets(headRegions || vowelRegions, expected, [partStroke, partStroke]);
        var lead = wholeVowel ? JAMO_TO_COMPAT[HANGUL_TABLES.splitJungseong[text].parts[0]] : null;
        skeleton = fitGlyphParts(skeleton, targets, lead);
        if (!skeleton) { fail(head ? "GLYPH_HEAD_UNSUPPORTED" : "GLYPH_LAYOUT_UNSUPPORTED"); return; }
      }
      if (selection && (selection.text !== undefined || (wholeVowel && selection.candidate))) {
        var cssSourceId = "css";
        var cssFamily = {};
        var cssSource = cssFamily;
        if (design && (design.mode === "font" || design.mode === "mixed") && skeleton && skeleton.length) {
          var cssRequest = Object.assign({}, designRequests(node, skeleton, design)[0], {jamo: skeleton[0][0]});
          var pickedId = requestSource(design, cssRequest, []);
          var pickedSource = design.sources[pickedId];
          if (pickedSource && pickedSource.kind === "font") {
            cssSourceId = pickedId;
            cssSource = pickedSource;
          }
        }
        var cssGlyph = selection.text !== undefined ? {text: selection.text, candidate: null, selection: "css"} :
          cssRequest && fontGlyphChoice(cssSource, cssRequest, env);
        var cssProblem = !cssGlyph || cssGlyph.error;
        env.trace.push({path: [], jamo: text, role: DESIGN_NODE_ROLES[node.getAttribute("data-fy-role")] || "standalone",
          source: cssSourceId, method: "direct", recipe: null, rules: [], result: cssProblem ? "none" : "direct",
          status: cssProblem ? "error" : "ok", diagnostic: cssProblem ? cssGlyph && cssGlyph.error || "GLYPH_CANDIDATE_MISSING" : null,
          glyph: cssProblem ? undefined : cssGlyph});
        if (cssProblem) {
          if (JAMO_DRAWINGS) { writableStrokeInfo(node).trace = env.trace; }
          fail(env.trace[0].diagnostic); return;
        }
        items.push({ drawing: cssGlyph.text, source: cssSourceId, path: [], glyph: cssGlyph,
          target: expected, fontSource: cssSource });
      } else if (design && (design.mode === "font" || design.mode === "mixed") && skeleton) {
        var requests = designRequests(node, skeleton, design);
        var code = text.charCodeAt(0);
        var context = code >= 0x11A8 && code <= 0x11FF ? "jong" : overBar(node) ? "bar" : "cho";
        skeleton.forEach(function (group, index) {
          planRequest(Object.assign({}, requests[index], {jamo: group[0], strokes: group[1], context: /[ㅏ-ㅣ]/.test(group[0]) ? "" : context, level: 0}), env, items);
        });
      } else { fail("GLYPH_CANDIDATE_MISSING"); return; }
      var materialProblem = env.materialCSS ? applyGlyphMaterialCSS(node, items, env, materialCSS, nodeIndex, text) : null;
      if (JAMO_DRAWINGS && env.trace.length && !mixedNode) { writableStrokeInfo(node).trace = env.trace; }
      if (materialProblem) { fail(materialProblem); return; }
      /* Hidden heads can capture CSS without geometry. Placement still waits for the existing visible probe. */
      if (captureUnmeasured) { fail("GLYPH_HEAD_UNSUPPORTED"); return; }
      var totalItems = items.length;
      if (mixedNode && !(selection && selection.text !== undefined)) {
        items = items.filter(function (item) { return Boolean(item.font && item.glyph); });
        if (!items.length) {
          clearGlyphStatus(node);
          if (node.hasAttribute("data-fy-glyph-mapped")) { clearGlyphMapping(node); changed = true; }
          return;
        }
      }
      var problem = env.trace.filter(function (entry) {
        if (entry.status !== "error" && entry.status !== "pending") { return false; }
        if (mixedNode && entry.diagnostic !== "GLYPH_CANDIDATE_MISSING" && entry.diagnostic !== "GLYPH_MAPPING_MISSING" &&
            entry.diagnostic !== "GLYPH_TEXT_INVALID") { return false; }
        return !env.trace.some(function (ancestor) {
          return ancestor.status === "degraded" && ancestor.path.length < entry.path.length &&
            ancestor.path.every(function (part, index) { return part === entry.path[index]; });
        });
      })[0];
      if (problem || !items.length || items.some(function (item) { return !item.drawing; })) {
        fail(problem && problem.diagnostic || "GLYPH_MAPPING_MISSING"); return;
      }
      var table = INK_BOXES[meta.inkBoxes];
      var axes = elementAxes(expected, table.stroke, table.stroke);
      var whole = totalItems === 1 && !mixedNode;
      /* A selected whole-vowel asset remains one drawing, just as a direct SVG cell does. Region fitting
       * belongs to composed leaves; do not invent a member split inside a direct whole candidate. */
      if (wholeVowel && whole && !items[0].path.length) {
        skeleton = originalSkeleton;
        items[0].strokes = skeleton[0][1];
      }
      /* CSS로 직접 고른 글자의 글꼴도 진단을 걷은 다음에 읽는다. */
      if (node.hasAttribute("data-fy-glyph-status") &&
          (!GLYPH_STATUS_FONTS.has(node) || GLYPH_STATUS_FONTS.get(node) !== glyphStatusFont(style, items, design))) {
        clearGlyphStatus(node);
      }
      if (cssFamily && cssSource === cssFamily) {
        cssFamily.familyCss = canvasFamily(host.ownerDocument, style.fontFamily) || meta.family;
      }
      var ready = [];
      items.forEach(function (item) {
        var source = item.fontSource || design.sources[item.source];
        var measured = glyphInkBox(host.ownerDocument, source, item.drawing, style, node, pass);
        if (measured.error) { problem = {diagnostic: measured.error}; return; }
        var target = item.target || (whole ? expected : strokesRegion(item.strokes, axes, table.stroke));
        var strokes = item.strokes || (whole && skeleton && skeleton.length === 1 ? skeleton[0][1] : null);
        ready.push({item: item, source: measured.source, cells: glyphFit(measured, target, strokes, axes, table.stroke, whole)});
      });
      if (problem) { fail(problem.diagnostic, glyphStatusFont(style, items, design)); return; }
      summary.mapped += 1;
      if (state.options.animate === "draw" || host.getAttribute("animate") === "draw") {
        summary.diagnostics.push({jamo: text, code: "GLYPH_STROKE_ANIMATION_UNSUPPORTED"});
        setGlyphStatus(node, "GLYPH_STROKE_ANIMATION_UNSUPPORTED", glyphStatusFont(style, items, design));
      } else {
        clearGlyphStatus(node);
      }
      var renderKey = JSON.stringify(ready);
      if (GLYPH_RENDER_KEYS.get(node) === renderKey && node.hasAttribute("data-fy-glyph-mapped")) { return; }
      dropWholeLeaves(node);
      clearGlyphMapping(node);
      GLYPH_RENDER_KEYS.set(node, renderKey);
      GLYPH_ORIGINALS.set(node, node.style.getPropertyValue("--fy-face-glyph"));
      ready.forEach(function (entry) {
        entry.cells.forEach(function (cell, index) {
          var leaf = host.ownerDocument.createElement("span");
          leaf.setAttribute("part", "leaf");
          leaf.setAttribute("lang", GLYPH_LANG);
          leaf.setAttribute("data-fy-glyph-text", entry.item.drawing);
          if (entry.item.glyph && entry.item.glyph.candidate) { leaf.setAttribute("data-fy-glyph-candidate", entry.item.glyph.candidate); }
          if (entry.cells.length > 1) { leaf.setAttribute("data-fy-glyph-slice", String(index)); }
          leaf.setAttribute("data-leaf-source", entry.item.source);
          leaf.setAttribute("data-leaf-path", entry.item.path.join("/"));
          if (entry.item.material) { glyphMaterialAttributes(leaf, entry.item.material); }
          leaf.textContent = entry.item.drawing;
          applyFontShape(leaf, entry.source);
          leaf.style.letterSpacing = entry.source.letterSpacing;
          leaf.style.wordSpacing = entry.source.wordSpacing;
          leaf.style.setProperty("--fy-leaf-size", round4(cell.fit.k) + "em");
          leaf.style.setProperty("--fy-leaf-scale-x", String(round4(cell.fit.scaleX)));
          leaf.style.setProperty("--fy-leaf-scale-y", String(round4(cell.fit.scaleY)));
          leaf.style.setProperty("--fy-leaf-x", round4(cell.fit.x) + "em"); leaf.style.setProperty("--fy-leaf-y", round4(cell.fit.y) + "em");
          if (cell.fit.rotate) { leaf.style.setProperty("--fy-leaf-rotate", round4(cell.fit.rotate) + "deg"); }
          if (cell.clip) {
            var c = cell.clip.map(function (value) { return round4(value) + "em"; });
            leaf.style.clipPath = "polygon(" + c[0] + " " + c[1] + ", " + c[2] + " " + c[1] + ", " + c[2] + " " + c[3] + ", " + c[0] + " " + c[3] + ")";
          }
          node.appendChild(leaf);
        });
      });
      node.style.setProperty("--fy-face-glyph", JSON.stringify(ready.map(function (entry) { return entry.item.drawing; }).join("")));
      node.setAttribute("data-fy-glyph-mapped", "");
      /* 네모꼴 나누기 맞춤이 이 노드의 조각 자리를 정했으면 새로 낸 잎에도(ADR-034 §5 — 맞춤 뒤에 잎을 다시 낼 수 있다) */
      applySquareLeafMap(node);
      /* 맞춤 없이 처음 후보를 낸 길(applyJamoSeeds): 후보 없이 맞춰 둔 노드라 잎을 옮길 사상이 없다 — 맞춤이 만들게 한다 */
      if (fitted && SQUARE_LEAF_MAPS && !SQUARE_LEAF_MAPS.get(node)) { redrawSplit = true; }
      changed = true;
    });
    if (requested) { GLYPH_RESULTS.set(host, summary); } else { GLYPH_RESULTS.delete(host); }
    if (redrawSplit) {
      var redrawFailures = [];
      runFits("leaves", [host], redrawFailures);
      throwFailures(redrawFailures);
    }
    return changed;
  }

  /* 디자인 없는 노드에서 문자 매핑이 낼 수 있는 CSS 글자 후보인가. 머리 음절은 글자 후보를 받지 않고(GLYPH_HEAD_UNSUPPORTED), 후보 id는 디자인이 있어야 한다 */
  function squareCandidateText(node, selection) {
    return Boolean(selection) && selection.text !== undefined && node.getAttribute("data-fy-role") !== "head";
  }

  /* 글꼴 소스의 family·weight·style을 요소에 */
  function applyFontShape(element, source) {
    element.style.fontFamily = source.familyCss || designFamily(source);
    if (source.weight) {
      element.style.fontWeight = String(source.weight);
    } else {
      element.style.removeProperty("font-weight");
    }
    if (source.style) {
      element.style.fontStyle = source.style;
    } else {
      element.style.removeProperty("font-style");
    }
    if (source.familyCss && source.stretch) { element.style.fontStretch = source.stretch; }
  }

  /* 출처 확신(ADR-025 §9): 브라우저에서 글꼴의 실제 글자인지 증명할 수 없다 — 기본 대체 글꼴과 잉크가 같으면 대체 의심 */
  function noteFontIdentity(entries, doc, source, glyph) {
    var box = faceBox(doc, designFamily(source), glyph, source.weight, source.style);
    var fallback = faceBox(doc, FACE_DEFAULT_FAMILY, glyph, source.weight, source.style);
    var same = box && fallback && box.every(function (value, index) { return Math.abs(value - fallback[index]) < 0.001; });
    var isDefault = FACE_DEFAULT_FAMILY.indexOf(JSON.stringify(source.family)) >= 0;
    var suspected = same && !isDefault && !loadedWebFont(doc, source.family);
    entries.forEach(function (entry) {
      entry.measurement = box ? "pixel" : "unavailable";
      entry.identity = suspected ? "fallback-suspected" : "unverified";
    });
  }

  /* 페이지가 @font-face로 실어 받기를 마친 글꼴인가 — 그 글꼴이 기본 대체 글꼴과 윤곽이 같아도(Android에서 Noto Sans KR을 웹 글꼴로
   * 실으면 기기의 대체 글꼴도 Noto다) 대체로 의심하지 않는다. 이름만 있고 @font-face가 없는 글꼴은 잉크 비교를 그대로 쓴다. */
  function loadedWebFont(doc, family) {
    var fonts = doc && doc.fonts;
    var name = String(family).replace(/^["']|["']$/g, "").toLowerCase();
    var found = false;
    if (fonts && typeof fonts.forEach === "function") {
      fonts.forEach(function (face) {
        if (!found && face.status === "loaded" && String(face.family).replace(/^["']|["']$/g, "").toLowerCase() === name) {
          found = true;
        }
      });
    }
    return found;
  }


  /* ── §7 뼈대·고정 글꼴 모양(ADR-024·026·028·030) ── 생성 표 skeletons·recipes·layouts, 짜임 열쇠·모양 값(shapeStampFor), layoutStability, 그림 세트 칸 고르기(boxDrawing) */
  /* 원소 재료(ADR-024) — 자모 노드 안에 획마다 [part="hoek"](획순·종류·출처·역할은 획 깊이와 같은 data-hoek*),
   * 그 안에 마디마다 선분 상자나 원을 둔다. 자리는 뼈대 정본(spec/jamo-skeletons.json)의 표준 잉크 상자 좌표이고,
   * 굵기·끝·칠은 CSS다. 초성은 문맥(세로 모음 옆 cho·가로 모음 위 bar)에 따라 뼈대가 다르다. */
  /* BEGIN GENERATED skeletons: scripts/build_jamo_skeletons.js from spec/jamo-skeletons.json — do not edit by hand. */
  var SKELETONS = {"ᄀ@cho":[["ㄱ",[[[0,0,1,0,0.5,0.5],[1,0,1,0.3,0.5,0.5],[1,0.3,0.08,1,0.5,0]]]]],"ᄀ@bar":[["ㄱ",[[[0,0,1,0,0.5,0.5],[1,0,1,1,0.5,0.5]]]]],"ᄁ@cho":[["ㄲ",[[[0,0,0.462,0,0.5,0.5],[0.462,0,0.462,0.271,0.5,0.5],[0.462,0.271,0.037,0.902,0.5,0]],[[0.556,0,1,0,0.5,0.5],[1,0,1,0.3,0.5,0.5],[1,0.3,0.592,1,0.5,0]]]]],"ᄁ@bar":[["ㄲ",[[[0,0,0.373,0,0.5,0.5],[0.373,0,0.373,1,0.5,0.5]],[[0.627,0,1,0,0.5,0.5],[1,0,1,1,0.5,0.5]]]]],"ᄂ@cho":[["ㄴ",[[[0,0,0,1,0.5,0.5],[0,1,1,1,0.5,0.5]]]]],"ᄂ@bar":[["ㄴ",[[[0,0,0,1,0.5,0.5],[0,1,1,1,0.5,0.5]]]]],"ᄃ@cho":[["ㄷ",[[[0,0,0.8,0,0.5,0.5]],[[0,0,0,1,0.5,0.5],[0,1,1,1,0.5,0.5]]]]],"ᄃ@bar":[["ㄷ",[[[0,0,1,0,0.5,0.5]],[[0,0,0,1,0.5,0.5],[0,1,1,1,0.5,0.5]]]]],"ᄄ@cho":[["ㄸ",[[[0,0,0.288,0,0.5,0.5]],[[0,0,0,1,0.5,0.5],[0,1,0.36,1,0.5,0.5]],[[0.56,0,0.912,0,0.5,0.5]],[[0.56,0,0.56,1,0.5,0.5],[0.56,1,1,1,0.5,0.5]]]]],"ᄄ@bar":[["ㄸ",[[[0,0,0.394,0,0.5,0.5]],[[0,0,0,1,0.5,0.5],[0,1,0.394,1,0.5,0.5]],[[0.581,0,1,0,0.5,0.5]],[[0.581,0,0.581,0.975,0.5,0.5],[0.581,0.975,1,0.975,0.5,0.5]]]]],"ᄅ@cho":[["ㄹ",[[[0,0,0.74,0,0.5,0.5],[0.74,0,0.74,0.5,0.5,0.5]],[[0,0.5,0.74,0.5,0.5,0.5]],[[0,0.5,0,1,0.5,0.5],[0,1,1,1,0.5,0.5]]]]],"ᄅ@bar":[["ㄹ",[[[0,0,1,0,0.5,0.5],[1,0,1,0.5,0.5,0.5]],[[0,0.5,1,0.5,0.5,0.5]],[[0,0.5,0,1,0.5,0.5],[0,1,1,1,0.5,0.5]]]]],"ᄆ@cho":[["ㅁ",[[[0,0,0,1,0.5,0.5]],[[0,0,1,0,0.5,0.5],[1,0,1,1,0.5,0.5]],[[0,1,1,1,0.5,0.5]]]]],"ᄆ@bar":[["ㅁ",[[[0,0,0,1,0.5,0.5]],[[0,0,1,0,0.5,0.5],[1,0,1,1,0.5,0.5]],[[0,1,1,1,0.5,0.5]]]]],"ᄇ@cho":[["ㅂ",[[[0,0,0,1,0.5,0.5]],[[1,0,1,1,0.5,0.5]],[[0,0.46,1,0.46,0,0]],[[0,1,1,1,0.5,0.5]]]]],"ᄇ@bar":[["ㅂ",[[[0,0,0,1,0.5,0.5]],[[1,0,1,1,0.5,0.5]],[[0,0.46,1,0.46,0,0]],[[0,1,1,1,0.5,0.5]]]]],"ᄈ@cho":[["ㅃ",[[[0,0,0,1,0.5,0.5]],[[0.337,0,0.337,1,0.5,0.5]],[[0,0.46,0.337,0.46,0,0]],[[0,1,0.337,1,0.5,0.5]],[[0.647,0,0.647,1,0.5,0.5]],[[1,0,1,1,0.5,0.5]],[[0.647,0.46,1,0.46,0,0]],[[0.647,1,1,1,0.5,0.5]]]]],"ᄈ@bar":[["ㅃ",[[[0,0,0,1,0.5,0.5]],[[0.376,0,0.376,1,0.5,0.5]],[[0,0.46,0.376,0.46,0,0]],[[0,1,0.376,1,0.5,0.5]],[[0.624,0,0.624,1,0.5,0.5]],[[1,0,1,1,0.5,0.5]],[[0.624,0.46,1,0.46,0,0]],[[0.624,1,1,1,0.5,0.5]]]]],"ᄉ@cho":[["ㅅ",[[[0.5,0,0,1,0.3,0]],[[0.33,0.34,1,1,0,0]]]]],"ᄉ@bar":[["ㅅ",[[[0.5,0,0,1,0.3,0]],[[0.33,0.34,1,1,0,0]]]]],"ᄊ@cho":[["ㅆ",[[[0.219,0.014,0,0.902,0.3,0]],[[0.145,0.316,0.439,0.902,0,0]],[[0.714,0,0.427,1,0.3,0]],[[0.616,0.34,1,1,0,0]]]]],"ᄊ@bar":[["ㅆ",[[[0.215,0.021,0,1,0.3,0]],[[0.142,0.354,0.431,1,0,0]],[[0.756,0,0.512,1,0.3,0]],[[0.673,0.34,1,1,0,0]]]]],"ᄋ@cho":[["ㅇ",[{"ring":[0.5,0.5,0.5,0.5]}]]],"ᄋ@bar":[["ㅇ",[{"ring":[0.5,0.5,0.5,0.5]}]]],"ᄌ@cho":[["ㅈ",[[[0,0,1,0,0.5,0.5]],[[0.5,0,0,1,0.3,0]],[[0.33,0.34,1,1,0,0]]]]],"ᄌ@bar":[["ㅈ",[[[0,0,1,0,0.5,0.5]],[[0.5,0,0,1,0.3,0]],[[0.33,0.34,1,1,0,0]]]]],"ᄍ@cho":[["ㅉ",[[[0,0,0.439,0,0.5,0.5]],[[0.219,0,0,0.899,0.3,0]],[[0.145,0.306,0.439,0.899,0,0]],[[0.412,0,1,0,0.5,0.5]],[[0.706,0,0.412,1,0.3,0]],[[0.606,0.34,1,1,0,0]]]]],"ᄍ@bar":[["ㅉ",[[[0,0,0.445,0,0.5,0.5]],[[0.222,0,0,1,0.3,0]],[[0.147,0.34,0.445,1,0,0]],[[0.523,0,1,0,0.5,0.5]],[[0.762,0,0.523,1,0.3,0]],[[0.68,0.34,1,1,0,0]]]]],"ᄎ@cho":[["ㅊ",[[[0.28,0,0.72,0,0.5,0.5]],[[0,0.27,1,0.27,0.5,0.5]],[[0.5,0.27,0,1,0,0]],[[0.33,0.518,1,1,0,0]]]]],"ᄎ@bar":[["ㅊ",[[[0.28,0,0.72,0,0.5,0.5]],[[0,0.27,1,0.27,0.5,0.5]],[[0.5,0.27,0,1,0,0]],[[0.33,0.518,1,1,0,0]]]]],"ᄏ@cho":[["ㅋ",[[[0,0,1,0,0.5,0.5],[1,0,1,0.3,0.5,0.5],[1,0.3,0.08,1,0.5,0]],[[0,0.42,1,0.42,0.5,0]]]]],"ᄏ@bar":[["ㅋ",[[[0,0,1,0,0.5,0.5],[1,0,1,1,0.5,0.5]],[[0,0.48,1,0.48,0.5,0]]]]],"ᄐ@cho":[["ㅌ",[[[0,0,0.82,0,0.5,0.5]],[[0,0.48,0.78,0.48,0,0.5]],[[0,0,0,1,0.5,0.5],[0,1,1,1,0.5,0.5]]]]],"ᄐ@bar":[["ㅌ",[[[0,0,1,0,0.5,0.5]],[[0,0.5,0.94,0.5,0,0.5]],[[0,0,0,1,0.5,0.5],[0,1,1,1,0.5,0.5]]]]],"ᄑ@cho":[["ㅍ",[[[0.04,0,0.88,0,0.5,0.5]],[[0.27,0,0.27,1,0,0]],[[0.68,0,0.68,1,0,0]],[[0,1,1,1,0.5,0.5]]]]],"ᄑ@bar":[["ㅍ",[[[0,0,1,0,0.5,0.5]],[[0.27,0,0.27,1,0,0]],[[0.73,0,0.73,1,0,0]],[[0,1,1,1,0.5,0.5]]]]],"ᄒ@cho":[["ㅎ",[[[0.3,0,0.7,0,0.5,0.5]],[[0,0.27,1,0.27,0.5,0.5]],{"ring":[0.5,0.71,0.4,0.29]}]]],"ᄒ@bar":[["ㅎ",[[[0.3,0,0.7,0,0.5,0.5]],[[0,0.27,1,0.27,0.5,0.5]],{"ring":[0.5,0.71,0.4,0.29]}]]],"ᅡ":[["ㅏ",[[[0,0,0,1,0.5,0.5]],[[0,0.43,1,0.43,0,0.5]]]]],"ᅢ":[["ㅐ",[[[0,0,0,1,0.5,0.5]],[[0,0.46,1,0.46,0,0]],[[1,0,1,1,0.5,0.5]]]]],"ᅣ":[["ㅑ",[[[0,0,0,1,0.5,0.5]],[[0,0.29,1,0.29,0,0.5]],[[0,0.59,1,0.59,0,0.5]]]]],"ᅤ":[["ㅒ",[[[0,0,0,1,0.5,0.5]],[[0,0.3,1,0.3,0,0]],[[0,0.58,1,0.58,0,0]],[[1,0,1,1,0.5,0.5]]]]],"ᅥ":[["ㅓ",[[[0,0.42,1,0.42,0.5,0]],[[1,0,1,1,0.5,0.5]]]]],"ᅦ":[["ㅔ",[[[0,0.401,0.348,0.401,0.5,0]],[[0.348,0.01,0.348,0.941,0.5,0.5]],[[1,0,1,1,0.5,0.5]]]]],"ᅧ":[["ㅕ",[[[0,0.27,1,0.27,0.5,0]],[[0,0.58,1,0.58,0.5,0]],[[1,0,1,1,0.5,0.5]]]]],"ᅨ":[["ㅖ",[[[0.139,0.261,0.386,0.261,0.5,0]],[[0.139,0.55,0.386,0.55,0.5,0]],[[0.386,0.01,0.386,0.941,0.5,0.5]],[[1,0,1,1,0.5,0.5]]]]],"ᅩ":[["ㅗ",[[[0.44,0,0.44,1,0.5,0]],[[0,1,1,1,0.5,0.5]]]]],"ᅪ":[["ㅘ",[[[0.289,0.423,0.289,0.755,0.5,0]],[[0,0.755,0.643,0.755,0.5,0.5]],[[0.809,0,0.809,1,0.5,0.5]],[[0.809,0.43,1,0.43,0,0.5]]]]],"ᅫ":[["ㅙ",[[[0.255,0.443,0.255,0.745,0.5,0]],[[0,0.745,0.567,0.745,0.5,0.5]],[[0.729,0,0.729,1,0.5,0.5]],[[0.729,0.46,1,0.46,0,0]],[[1,0,1,1,0.5,0.5]]]]],"ᅬ":[["ㅚ",[[[0.352,0.443,0.352,0.765,0.5,0]],[[0,0.765,0.782,0.765,0.5,0.5]],[[0.995,0,0.995,1,0.5,0.5]]]]],"ᅭ":[["ㅛ",[[[0.3,0,0.3,1,0.5,0]],[[0.58,0,0.58,1,0.5,0]],[[0,1,1,1,0.5,0.5]]]]],"ᅮ":[["ㅜ",[[[0,0,1,0,0.5,0.5]],[[0.5,0,0.5,1,0,0.5]]]]],"ᅯ":[["ㅝ",[[[0,0.511,0.775,0.511,0.5,0.5]],[[0.372,0.511,0.372,0.941,0,0.5]],[[0.695,0.58,1,0.58,0.5,0]],[[1,0,1,1,0.5,0.5]]]]],"ᅰ":[["ㅞ",[[[0,0.501,0.579,0.501,0.5,0.5]],[[0.278,0.501,0.278,0.912,0,0.5]],[[0.525,0.554,0.749,0.554,0.5,0]],[[0.749,0.02,0.749,0.941,0.5,0.5]],[[0.996,0,0.996,1,0.5,0.5]]]]],"ᅱ":[["ㅟ",[[[0,0.541,0.797,0.541,0.5,0.5]],[[0.383,0.541,0.383,0.961,0,0.5]],[[0.995,0,0.995,1,0.5,0.5]]]]],"ᅲ":[["ㅠ",[[[0,0,1,0,0.5,0.5]],[[0.3,0,0.3,1,0,0.5]],[[0.69,0,0.69,1,0,0.5]]]]],"ᅳ":[["ㅡ",[[[0,0.5,1,0.5,0.5,0.5]]]]],"ᅴ":[["ㅢ",[[[0,0.721,0.782,0.721,0.5,0.5]],[[0.995,0,0.995,1,0.5,0.5]]]]],"ᅵ":[["ㅣ",[[[0.5,0,0.5,1,0.5,0.5]]]]],"ᆨ":[["ㄱ",[[[0,0,1,0,0.5,0.5],[1,0,1,1,0.5,0.5]]]]],"ᆩ":[["ㄲ",[[[0,0,0.389,0,0.5,0.5],[0.389,0,0.389,1,0.5,0.5]],[[0.611,0,1,0,0.5,0.5],[1,0,1,1,0.5,0.5]]]]],"ᆪ":[["ㄳ",[[[0,0,0.327,0,0.5,0.5],[0.327,0,0.327,1,0.5,0.5]],[[0.748,0,0.496,1,0.3,0]],[[0.662,0.34,1,1,0,0]]]]],"ᆫ":[["ㄴ",[[[0,0,0,1,0.5,0.5],[0,1,1,1,0.5,0.5]]]]],"ᆬ":[["ㄵ",[[[0,0.03,0,0.909,0.5,0.5],[0,0.909,0.346,0.909,0.5,0.5]],[[0.442,0,1,0,0.5,0.5]],[[0.721,0,0.442,1,0.3,0]],[[0.626,0.34,1,1,0,0]]]]],"ᆭ":[["ㄶ",[[[0,0.143,0,0.971,0.5,0.5],[0,0.971,0.317,0.971,0.5,0.5]],[[0.6,0,0.828,0,0.5,0.5]],[[0.428,0.27,1,0.27,0.5,0.5]],{"ring":[0.714,0.71,0.229,0.29]}]]],"ᆮ":[["ㄷ",[[[0,0,1,0,0.5,0.5]],[[0,0,0,1,0.5,0.5],[0,1,1,1,0.5,0.5]]]]],"ᆯ":[["ㄹ",[[[0,0,1,0,0.5,0.5],[1,0,1,0.5,0.5,0.5]],[[0,0.5,1,0.5,0.5,0.5]],[[0,0.5,0,1,0.5,0.5],[0,1,1,1,0.5,0.5]]]]],"ᆰ":[["ㄺ",[[[0,0,0.541,0,0.5,0.5],[0.541,0,0.541,0.486,0.5,0.5]],[[0,0.486,0.541,0.486,0.5,0.5]],[[0,0.486,0,0.971,0.5,0.5],[0,0.971,0.541,0.971,0.5,0.5]],[[0.631,0,1,0,0.5,0.5],[1,0,1,1,0.5,0.5]]]]],"ᆱ":[["ㄻ",[[[0,0,0.428,0,0.5,0.5],[0.428,0,0.428,0.5,0.5,0.5]],[[0,0.5,0.428,0.5,0.5,0.5]],[[0,0.5,0,1,0.5,0.5],[0,1,0.428,1,0.5,0.5]],[[0.631,0,0.631,1,0.5,0.5]],[[0.631,0,1,0,0.5,0.5],[1,0,1,1,0.5,0.5]],[[0.631,1,1,1,0.5,0.5]]]]],"ᆲ":[["ㄼ",[[[0,0.029,0.413,0.029,0.5,0.5],[0.413,0.029,0.413,0.514,0.5,0.5]],[[0,0.514,0.413,0.514,0.5,0.5]],[[0,0.514,0,1,0.5,0.5],[0,1,0.413,1,0.5,0.5]],[[0.617,0,0.617,1,0.5,0.5]],[[1,0,1,1,0.5,0.5]],[[0.617,0.46,1,0.46,0,0]],[[0.617,1,1,1,0.5,0.5]]]]],"ᆳ":[["ㄽ",[[[0,0,0.383,0,0.5,0.5],[0.383,0,0.383,0.486,0.5,0.5]],[[0,0.486,0.383,0.486,0.5,0.5]],[[0,0.486,0,0.971,0.5,0.5],[0,0.971,0.383,0.971,0.5,0.5]],[[0.757,0,0.515,1,0.3,0]],[[0.675,0.34,1,1,0,0]]]]],"ᆴ":[["ㄾ",[[[0,0,0.421,0,0.5,0.5],[0.421,0,0.421,0.5,0.5,0.5]],[[0,0.5,0.421,0.5,0.5,0.5]],[[0,0.5,0,1,0.5,0.5],[0,1,0.421,1,0.5,0.5]],[[0.622,0,1,0,0.5,0.5]],[[0.622,0.5,0.977,0.5,0,0.5]],[[0.622,0,0.622,1,0.5,0.5],[0.622,1,1,1,0.5,0.5]]]]],"ᆵ":[["ㄿ",[[[0,0,0.376,0,0.5,0.5],[0.376,0,0.376,0.5,0.5,0.5]],[[0,0.5,0.376,0.5,0.5,0.5]],[[0,0.5,0,1,0.5,0.5],[0,1,0.376,1,0.5,0.5]],[[0.542,0,1,0,0.5,0.5]],[[0.666,0,0.666,1,0,0]],[[0.876,0,0.876,1,0,0]],[[0.542,1,1,1,0.5,0.5]]]]],"ᆶ":[["ㅀ",[[[0,0.125,0.407,0.125,0.5,0.5],[0.407,0.125,0.407,0.537,0.5,0.5]],[[0,0.537,0.407,0.537,0.5,0.5]],[[0,0.537,0,0.949,0.5,0.5],[0,0.949,0.407,0.949,0.5,0.5]],[[0.67,0,0.859,0,0.5,0.5]],[[0.529,0.27,1,0.27,0.5,0.5]],{"ring":[0.764,0.71,0.189,0.29]}]]],"ᆷ":[["ㅁ",[[[0,0,0,1,0.5,0.5]],[[0,0,1,0,0.5,0.5],[1,0,1,1,0.5,0.5]],[[0,1,1,1,0.5,0.5]]]]],"ᆸ":[["ㅂ",[[[0,0,0,1,0.5,0.5]],[[1,0,1,1,0.5,0.5]],[[0,0.46,1,0.46,0,0]],[[0,1,1,1,0.5,0.5]]]]],"ᆹ":[["ㅄ",[[[0,0.029,0,1,0.5,0.5]],[[0.357,0.029,0.357,1,0.5,0.5]],[[0,0.475,0.357,0.475,0,0]],[[0,1,0.357,1,0.5,0.5]],[[0.751,0,0.502,1,0.3,0]],[[0.667,0.34,1,1,0,0]]]]],"ᆺ":[["ㅅ",[[[0.5,0,0,1,0.3,0]],[[0.33,0.34,1,1,0,0]]]]],"ᆻ":[["ㅆ",[[[0.223,0.033,0,0.967,0.3,0]],[[0.147,0.351,0.446,0.967,0,0]],[[0.742,0,0.483,1,0.3,0]],[[0.654,0.34,1,1,0,0]]]]],"ᆼ":[["ㅇ",[{"ring":[0.5,0.5,0.5,0.5]}]]],"ᆽ":[["ㅈ",[[[0,0,1,0,0.5,0.5]],[[0.5,0,0,1,0.3,0]],[[0.33,0.34,1,1,0,0]]]]],"ᆾ":[["ㅊ",[[[0.28,0,0.72,0,0.5,0.5]],[[0,0.27,1,0.27,0.5,0.5]],[[0.5,0.27,0,1,0,0]],[[0.33,0.518,1,1,0,0]]]]],"ᆿ":[["ㅋ",[[[0,0,1,0,0.5,0.5],[1,0,1,1,0.5,0.5]],[[0,0.48,1,0.48,0.5,0]]]]],"ᇀ":[["ㅌ",[[[0,0,1,0,0.5,0.5]],[[0,0.5,0.94,0.5,0,0.5]],[[0,0,0,1,0.5,0.5],[0,1,1,1,0.5,0.5]]]]],"ᇁ":[["ㅍ",[[[0,0,1,0,0.5,0.5]],[[0.27,0,0.27,1,0,0]],[[0.73,0,0.73,1,0,0]],[[0,1,1,1,0.5,0.5]]]]],"ᇂ":[["ㅎ",[[[0.3,0,0.7,0,0.5,0.5]],[[0,0.27,1,0.27,0.5,0.5]],{"ring":[0.5,0.71,0.4,0.29]}]]],"ᆪ@sebeol":[["ㄳ",[[[0,0,0.44,0,0.5,0.5],[0.44,0,0.44,1,0.5,0.5]],[[0.78,0,0.56,1,0.3,0]],[[0.705,0.34,1,1,0,0]]]]],"ᆬ@sebeol":[["ㄵ",[[[0,0.03,0,0.909,0.5,0.5],[0,0.909,0.44,0.909,0.5,0.5]],[[0.56,0,1,0,0.5,0.5]],[[0.78,0,0.56,1,0.3,0]],[[0.705,0.34,1,1,0,0]]]]],"ᆭ@sebeol":[["ㄶ",[[[0,0.143,0,0.971,0.5,0.5],[0,0.971,0.44,0.971,0.5,0.5]],[[0.692,0,0.868,0,0.5,0.5]],[[0.56,0.27,1,0.27,0.5,0.5]],{"ring":[0.78,0.71,0.176,0.29]}]]],"ᆰ@sebeol":[["ㄺ",[[[0,0,0.44,0,0.5,0.5],[0.44,0,0.44,0.486,0.5,0.5]],[[0,0.486,0.44,0.486,0.5,0.5]],[[0,0.486,0,0.971,0.5,0.5],[0,0.971,0.44,0.971,0.5,0.5]],[[0.56,0,1,0,0.5,0.5],[1,0,1,1,0.5,0.5]]]]],"ᆱ@sebeol":[["ㄻ",[[[0,0,0.44,0,0.5,0.5],[0.44,0,0.44,0.5,0.5,0.5]],[[0,0.5,0.44,0.5,0.5,0.5]],[[0,0.5,0,1,0.5,0.5],[0,1,0.44,1,0.5,0.5]],[[0.56,0,0.56,1,0.5,0.5]],[[0.56,0,1,0,0.5,0.5],[1,0,1,1,0.5,0.5]],[[0.56,1,1,1,0.5,0.5]]]]],"ᆲ@sebeol":[["ㄼ",[[[0,0.029,0.44,0.029,0.5,0.5],[0.44,0.029,0.44,0.514,0.5,0.5]],[[0,0.514,0.44,0.514,0.5,0.5]],[[0,0.514,0,1,0.5,0.5],[0,1,0.44,1,0.5,0.5]],[[0.56,0,0.56,1,0.5,0.5]],[[1,0,1,1,0.5,0.5]],[[0.56,0.46,1,0.46,0,0]],[[0.56,1,1,1,0.5,0.5]]]]],"ᆳ@sebeol":[["ㄽ",[[[0,0,0.44,0,0.5,0.5],[0.44,0,0.44,0.486,0.5,0.5]],[[0,0.486,0.44,0.486,0.5,0.5]],[[0,0.486,0,0.971,0.5,0.5],[0,0.971,0.44,0.971,0.5,0.5]],[[0.78,0,0.56,1,0.3,0]],[[0.705,0.34,1,1,0,0]]]]],"ᆴ@sebeol":[["ㄾ",[[[0,0,0.44,0,0.5,0.5],[0.44,0,0.44,0.5,0.5,0.5]],[[0,0.5,0.44,0.5,0.5,0.5]],[[0,0.5,0,1,0.5,0.5],[0,1,0.44,1,0.5,0.5]],[[0.56,0,1,0,0.5,0.5]],[[0.56,0.5,0.973,0.5,0,0.5]],[[0.56,0,0.56,1,0.5,0.5],[0.56,1,1,1,0.5,0.5]]]]],"ᆵ@sebeol":[["ㄿ",[[[0,0,0.44,0,0.5,0.5],[0.44,0,0.44,0.5,0.5,0.5]],[[0,0.5,0.44,0.5,0.5,0.5]],[[0,0.5,0,1,0.5,0.5],[0,1,0.44,1,0.5,0.5]],[[0.56,0,1,0,0.5,0.5]],[[0.679,0,0.679,1,0,0]],[[0.881,0,0.881,1,0,0]],[[0.56,1,1,1,0.5,0.5]]]]],"ᆶ@sebeol":[["ㅀ",[[[0,0.125,0.44,0.125,0.5,0.5],[0.44,0.125,0.44,0.537,0.5,0.5]],[[0,0.537,0.44,0.537,0.5,0.5]],[[0,0.537,0,0.949,0.5,0.5],[0,0.949,0.44,0.949,0.5,0.5]],[[0.692,0,0.868,0,0.5,0.5]],[[0.56,0.27,1,0.27,0.5,0.5]],{"ring":[0.78,0.71,0.177,0.29]}]]],"ᆹ@sebeol":[["ㅄ",[[[0,0.029,0,1,0.5,0.5]],[[0.44,0.029,0.44,1,0.5,0.5]],[[0,0.475,0.44,0.475,0,0]],[[0,1,0.44,1,0.5,0.5]],[[0.78,0,0.56,1,0.3,0]],[[0.706,0.34,1,1,0,0]]]]],"ㄱ":[["ㄱ",[[[0,0,1,0,0.5,0.5],[1,0,1,1,0.5,0.5]]]]],"ㄲ":[["ㄲ",[[[0,0,0.389,0,0.5,0.5],[0.389,0,0.389,1,0.5,0.5]],[[0.611,0,1,0,0.5,0.5],[1,0,1,1,0.5,0.5]]]]],"ㄳ":[["ㄳ",[[[0,0,0.327,0,0.5,0.5],[0.327,0,0.327,1,0.5,0.5]],[[0.748,0,0.496,1,0.3,0]],[[0.662,0.34,1,1,0,0]]]]],"ㄴ":[["ㄴ",[[[0,0,0,1,0.5,0.5],[0,1,1,1,0.5,0.5]]]]],"ㄵ":[["ㄵ",[[[0,0.03,0,0.909,0.5,0.5],[0,0.909,0.346,0.909,0.5,0.5]],[[0.442,0,1,0,0.5,0.5]],[[0.721,0,0.442,1,0.3,0]],[[0.626,0.34,1,1,0,0]]]]],"ㄶ":[["ㄶ",[[[0,0.143,0,0.971,0.5,0.5],[0,0.971,0.317,0.971,0.5,0.5]],[[0.6,0,0.828,0,0.5,0.5]],[[0.428,0.27,1,0.27,0.5,0.5]],{"ring":[0.714,0.71,0.229,0.29]}]]],"ㄷ":[["ㄷ",[[[0,0,1,0,0.5,0.5]],[[0,0,0,1,0.5,0.5],[0,1,1,1,0.5,0.5]]]]],"ㄸ":[["ㄸ",[[[0,0,0.394,0,0.5,0.5]],[[0,0,0,1,0.5,0.5],[0,1,0.394,1,0.5,0.5]],[[0.581,0,1,0,0.5,0.5]],[[0.581,0,0.581,0.975,0.5,0.5],[0.581,0.975,1,0.975,0.5,0.5]]]]],"ㄹ":[["ㄹ",[[[0,0,1,0,0.5,0.5],[1,0,1,0.5,0.5,0.5]],[[0,0.5,1,0.5,0.5,0.5]],[[0,0.5,0,1,0.5,0.5],[0,1,1,1,0.5,0.5]]]]],"ㄺ":[["ㄺ",[[[0,0,0.541,0,0.5,0.5],[0.541,0,0.541,0.486,0.5,0.5]],[[0,0.486,0.541,0.486,0.5,0.5]],[[0,0.486,0,0.971,0.5,0.5],[0,0.971,0.541,0.971,0.5,0.5]],[[0.631,0,1,0,0.5,0.5],[1,0,1,1,0.5,0.5]]]]],"ㄻ":[["ㄻ",[[[0,0,0.428,0,0.5,0.5],[0.428,0,0.428,0.5,0.5,0.5]],[[0,0.5,0.428,0.5,0.5,0.5]],[[0,0.5,0,1,0.5,0.5],[0,1,0.428,1,0.5,0.5]],[[0.631,0,0.631,1,0.5,0.5]],[[0.631,0,1,0,0.5,0.5],[1,0,1,1,0.5,0.5]],[[0.631,1,1,1,0.5,0.5]]]]],"ㄼ":[["ㄼ",[[[0,0.029,0.413,0.029,0.5,0.5],[0.413,0.029,0.413,0.514,0.5,0.5]],[[0,0.514,0.413,0.514,0.5,0.5]],[[0,0.514,0,1,0.5,0.5],[0,1,0.413,1,0.5,0.5]],[[0.617,0,0.617,1,0.5,0.5]],[[1,0,1,1,0.5,0.5]],[[0.617,0.46,1,0.46,0,0]],[[0.617,1,1,1,0.5,0.5]]]]],"ㄽ":[["ㄽ",[[[0,0,0.383,0,0.5,0.5],[0.383,0,0.383,0.486,0.5,0.5]],[[0,0.486,0.383,0.486,0.5,0.5]],[[0,0.486,0,0.971,0.5,0.5],[0,0.971,0.383,0.971,0.5,0.5]],[[0.757,0,0.515,1,0.3,0]],[[0.675,0.34,1,1,0,0]]]]],"ㄾ":[["ㄾ",[[[0,0,0.421,0,0.5,0.5],[0.421,0,0.421,0.5,0.5,0.5]],[[0,0.5,0.421,0.5,0.5,0.5]],[[0,0.5,0,1,0.5,0.5],[0,1,0.421,1,0.5,0.5]],[[0.622,0,1,0,0.5,0.5]],[[0.622,0.5,0.977,0.5,0,0.5]],[[0.622,0,0.622,1,0.5,0.5],[0.622,1,1,1,0.5,0.5]]]]],"ㄿ":[["ㄿ",[[[0,0,0.376,0,0.5,0.5],[0.376,0,0.376,0.5,0.5,0.5]],[[0,0.5,0.376,0.5,0.5,0.5]],[[0,0.5,0,1,0.5,0.5],[0,1,0.376,1,0.5,0.5]],[[0.542,0,1,0,0.5,0.5]],[[0.666,0,0.666,1,0,0]],[[0.876,0,0.876,1,0,0]],[[0.542,1,1,1,0.5,0.5]]]]],"ㅀ":[["ㅀ",[[[0,0.125,0.407,0.125,0.5,0.5],[0.407,0.125,0.407,0.537,0.5,0.5]],[[0,0.537,0.407,0.537,0.5,0.5]],[[0,0.537,0,0.949,0.5,0.5],[0,0.949,0.407,0.949,0.5,0.5]],[[0.67,0,0.859,0,0.5,0.5]],[[0.529,0.27,1,0.27,0.5,0.5]],{"ring":[0.764,0.71,0.189,0.29]}]]],"ㅁ":[["ㅁ",[[[0,0,0,1,0.5,0.5]],[[0,0,1,0,0.5,0.5],[1,0,1,1,0.5,0.5]],[[0,1,1,1,0.5,0.5]]]]],"ㅂ":[["ㅂ",[[[0,0,0,1,0.5,0.5]],[[1,0,1,1,0.5,0.5]],[[0,0.46,1,0.46,0,0]],[[0,1,1,1,0.5,0.5]]]]],"ㅃ":[["ㅃ",[[[0,0,0,1,0.5,0.5]],[[0.376,0,0.376,1,0.5,0.5]],[[0,0.46,0.376,0.46,0,0]],[[0,1,0.376,1,0.5,0.5]],[[0.624,0,0.624,1,0.5,0.5]],[[1,0,1,1,0.5,0.5]],[[0.624,0.46,1,0.46,0,0]],[[0.624,1,1,1,0.5,0.5]]]]],"ㅄ":[["ㅄ",[[[0,0.029,0,1,0.5,0.5]],[[0.357,0.029,0.357,1,0.5,0.5]],[[0,0.475,0.357,0.475,0,0]],[[0,1,0.357,1,0.5,0.5]],[[0.751,0,0.502,1,0.3,0]],[[0.667,0.34,1,1,0,0]]]]],"ㅅ":[["ㅅ",[[[0.5,0,0,1,0.3,0]],[[0.33,0.34,1,1,0,0]]]]],"ㅆ":[["ㅆ",[[[0.223,0.033,0,0.967,0.3,0]],[[0.147,0.351,0.446,0.967,0,0]],[[0.742,0,0.483,1,0.3,0]],[[0.654,0.34,1,1,0,0]]]]],"ㅇ":[["ㅇ",[{"ring":[0.5,0.5,0.5,0.5]}]]],"ㅈ":[["ㅈ",[[[0,0,1,0,0.5,0.5]],[[0.5,0,0,1,0.3,0]],[[0.33,0.34,1,1,0,0]]]]],"ㅉ":[["ㅉ",[[[0,0,0.445,0,0.5,0.5]],[[0.222,0,0,1,0.3,0]],[[0.147,0.34,0.445,1,0,0]],[[0.523,0,1,0,0.5,0.5]],[[0.762,0,0.523,1,0.3,0]],[[0.68,0.34,1,1,0,0]]]]],"ㅊ":[["ㅊ",[[[0.28,0,0.72,0,0.5,0.5]],[[0,0.27,1,0.27,0.5,0.5]],[[0.5,0.27,0,1,0,0]],[[0.33,0.518,1,1,0,0]]]]],"ㅋ":[["ㅋ",[[[0,0,1,0,0.5,0.5],[1,0,1,1,0.5,0.5]],[[0,0.48,1,0.48,0.5,0]]]]],"ㅌ":[["ㅌ",[[[0,0,1,0,0.5,0.5]],[[0,0.5,0.94,0.5,0,0.5]],[[0,0,0,1,0.5,0.5],[0,1,1,1,0.5,0.5]]]]],"ㅍ":[["ㅍ",[[[0,0,1,0,0.5,0.5]],[[0.27,0,0.27,1,0,0]],[[0.73,0,0.73,1,0,0]],[[0,1,1,1,0.5,0.5]]]]],"ㅎ":[["ㅎ",[[[0.3,0,0.7,0,0.5,0.5]],[[0,0.27,1,0.27,0.5,0.5]],{"ring":[0.5,0.71,0.4,0.29]}]]],"ㅏ":[["ㅏ",[[[0,0,0,1,0.5,0.5]],[[0,0.43,1,0.43,0,0.5]]]]],"ㅐ":[["ㅐ",[[[0,0,0,1,0.5,0.5]],[[0,0.46,1,0.46,0,0]],[[1,0,1,1,0.5,0.5]]]]],"ㅑ":[["ㅑ",[[[0,0,0,1,0.5,0.5]],[[0,0.29,1,0.29,0,0.5]],[[0,0.59,1,0.59,0,0.5]]]]],"ㅒ":[["ㅒ",[[[0,0,0,1,0.5,0.5]],[[0,0.3,1,0.3,0,0]],[[0,0.58,1,0.58,0,0]],[[1,0,1,1,0.5,0.5]]]]],"ㅓ":[["ㅓ",[[[0,0.42,1,0.42,0.5,0]],[[1,0,1,1,0.5,0.5]]]]],"ㅔ":[["ㅔ",[[[0,0.401,0.348,0.401,0.5,0]],[[0.348,0.01,0.348,0.941,0.5,0.5]],[[1,0,1,1,0.5,0.5]]]]],"ㅕ":[["ㅕ",[[[0,0.27,1,0.27,0.5,0]],[[0,0.58,1,0.58,0.5,0]],[[1,0,1,1,0.5,0.5]]]]],"ㅖ":[["ㅖ",[[[0.139,0.261,0.386,0.261,0.5,0]],[[0.139,0.55,0.386,0.55,0.5,0]],[[0.386,0.01,0.386,0.941,0.5,0.5]],[[1,0,1,1,0.5,0.5]]]]],"ㅗ":[["ㅗ",[[[0.44,0,0.44,1,0.5,0]],[[0,1,1,1,0.5,0.5]]]]],"ㅘ":[["ㅘ",[[[0.289,0.423,0.289,0.755,0.5,0]],[[0,0.755,0.643,0.755,0.5,0.5]],[[0.809,0,0.809,1,0.5,0.5]],[[0.809,0.43,1,0.43,0,0.5]]]]],"ㅙ":[["ㅙ",[[[0.255,0.443,0.255,0.745,0.5,0]],[[0,0.745,0.567,0.745,0.5,0.5]],[[0.729,0,0.729,1,0.5,0.5]],[[0.729,0.46,1,0.46,0,0]],[[1,0,1,1,0.5,0.5]]]]],"ㅚ":[["ㅚ",[[[0.352,0.443,0.352,0.765,0.5,0]],[[0,0.765,0.782,0.765,0.5,0.5]],[[0.995,0,0.995,1,0.5,0.5]]]]],"ㅛ":[["ㅛ",[[[0.3,0,0.3,1,0.5,0]],[[0.58,0,0.58,1,0.5,0]],[[0,1,1,1,0.5,0.5]]]]],"ㅜ":[["ㅜ",[[[0,0,1,0,0.5,0.5]],[[0.5,0,0.5,1,0,0.5]]]]],"ㅝ":[["ㅝ",[[[0,0.511,0.775,0.511,0.5,0.5]],[[0.372,0.511,0.372,0.941,0,0.5]],[[0.695,0.58,1,0.58,0.5,0]],[[1,0,1,1,0.5,0.5]]]]],"ㅞ":[["ㅞ",[[[0,0.501,0.579,0.501,0.5,0.5]],[[0.278,0.501,0.278,0.912,0,0.5]],[[0.525,0.554,0.749,0.554,0.5,0]],[[0.749,0.02,0.749,0.941,0.5,0.5]],[[0.996,0,0.996,1,0.5,0.5]]]]],"ㅟ":[["ㅟ",[[[0,0.541,0.797,0.541,0.5,0.5]],[[0.383,0.541,0.383,0.961,0,0.5]],[[0.995,0,0.995,1,0.5,0.5]]]]],"ㅠ":[["ㅠ",[[[0,0,1,0,0.5,0.5]],[[0.3,0,0.3,1,0,0.5]],[[0.69,0,0.69,1,0,0.5]]]]],"ㅡ":[["ㅡ",[[[0,0.5,1,0.5,0.5,0.5]]]]],"ㅢ":[["ㅢ",[[[0,0.721,0.782,0.721,0.5,0.5]],[[0.995,0,0.995,1,0.5,0.5]]]]],"ㅣ":[["ㅣ",[[[0.5,0,0.5,1,0.5,0.5]]]]],"고":[["ㄱ",[[[0.109,0,0.837,0,0.5,0.5],[0.837,0,0.837,0.497,0.5,0.5]]]],["ㅗ",[[[0.44,0.645,0.44,1,0.5,0]],[[0,1,1,1,0.5,0.5]]]]],"구":[["ㄱ",[[[0.109,0,0.837,0,0.5,0.5],[0.837,0,0.837,0.476,0.5,0.5]]]],["ㅜ",[[[0,0.618,1,0.618,0.5,0.5]],[[0.5,0.618,0.5,1,0,0.5]]]]],"그":[["ㄱ",[[[0.109,0,0.837,0,0.5,0.5],[0.837,0,0.837,0.771,0.5,0.5]]]],["ㅡ",[[[0,1,1,1,0.5,0.5]]]]],"꼬":[["ㄲ",[[[0.088,0,0.379,0,0.5,0.5],[0.379,0,0.379,0.483,0.5,0.5]],[[0.577,0,0.869,0,0.5,0.5],[0.869,0,0.869,0.483,0.5,0.5]]]],["ㅗ",[[[0.44,0.635,0.44,1,0.5,0]],[[0,1,1,1,0.5,0.5]]]]],"꾸":[["ㄲ",[[[0.088,0,0.379,0,0.5,0.5],[0.379,0,0.379,0.462,0.5,0.5]],[[0.577,0,0.869,0,0.5,0.5],[0.869,0,0.869,0.462,0.5,0.5]]]],["ㅜ",[[[0,0.607,1,0.607,0.5,0.5]],[[0.5,0.607,0.5,1,0,0.5]]]]],"끄":[["ㄲ",[[[0.088,0,0.379,0,0.5,0.5],[0.379,0,0.379,0.761,0.5,0.5]],[[0.577,0,0.869,0,0.5,0.5],[0.869,0,0.869,0.761,0.5,0.5]]]],["ㅡ",[[[0,1,1,1,0.5,0.5]]]]],"노":[["ㄴ",[[[0.142,0,0.142,0.395,0.5,0.5],[0.142,0.395,0.869,0.395,0.5,0.5]]]],["ㅗ",[[[0.44,0.573,0.44,1,0.5,0]],[[0,1,1,1,0.5,0.5]]]]],"누":[["ㄴ",[[[0.142,0,0.142,0.375,0.5,0.5],[0.142,0.375,0.869,0.375,0.5,0.5]]]],["ㅜ",[[[0,0.544,1,0.544,0.5,0.5]],[[0.5,0.544,0.5,1,0,0.5]]]]],"느":[["ㄴ",[[[0.142,0,0.142,0.69,0.5,0.5],[0.142,0.69,0.869,0.69,0.5,0.5]]]],["ㅡ",[[[0,1,1,1,0.5,0.5]]]]],"도":[["ㄷ",[[[0.142,0,0.869,0,0.5,0.5]],[[0.142,0,0.142,0.437,0.5,0.5],[0.142,0.437,0.869,0.437,0.5,0.5]]]],["ㅗ",[[[0.44,0.603,0.44,1,0.5,0]],[[0,1,1,1,0.5,0.5]]]]],"두":[["ㄷ",[[[0.142,0,0.869,0,0.5,0.5]],[[0.142,0,0.142,0.416,0.5,0.5],[0.142,0.416,0.869,0.416,0.5,0.5]]]],["ㅜ",[[[0,0.574,1,0.574,0.5,0.5]],[[0.5,0.574,0.5,1,0,0.5]]]]],"드":[["ㄷ",[[[0.142,0,0.869,0,0.5,0.5]],[[0.142,0,0.142,0.725,0.5,0.5],[0.142,0.725,0.869,0.725,0.5,0.5]]]],["ㅡ",[[[0,1,1,1,0.5,0.5]]]]],"또":[["ㄸ",[[[0.098,0,0.423,0,0.5,0.5]],[[0.098,0,0.098,0.425,0.5,0.5],[0.098,0.425,0.423,0.425,0.5,0.5]],[[0.577,0,0.923,0,0.5,0.5]],[[0.577,0,0.577,0.415,0.5,0.5],[0.577,0.415,0.923,0.415,0.5,0.5]]]],["ㅗ",[[[0.44,0.594,0.44,1,0.5,0]],[[0,1,1,1,0.5,0.5]]]]],"뚜":[["ㄸ",[[[0.098,0,0.423,0,0.5,0.5]],[[0.098,0,0.098,0.405,0.5,0.5],[0.098,0.405,0.423,0.405,0.5,0.5]],[[0.577,0,0.923,0,0.5,0.5]],[[0.577,0,0.577,0.395,0.5,0.5],[0.577,0.395,0.923,0.395,0.5,0.5]]]],["ㅜ",[[[0,0.566,1,0.566,0.5,0.5]],[[0.5,0.566,0.5,1,0,0.5]]]]],"뜨":[["ㄸ",[[[0.098,0,0.423,0,0.5,0.5]],[[0.098,0,0.098,0.716,0.5,0.5],[0.098,0.716,0.423,0.716,0.5,0.5]],[[0.577,0,0.923,0,0.5,0.5]],[[0.577,0,0.577,0.698,0.5,0.5],[0.577,0.698,0.923,0.698,0.5,0.5]]]],["ㅡ",[[[0,1,1,1,0.5,0.5]]]]],"로":[["ㄹ",[[[0.131,0,0.891,0,0.5,0.5],[0.891,0,0.891,0.237,0.5,0.5]],[[0.131,0.237,0.891,0.237,0.5,0.5]],[[0.131,0.237,0.131,0.474,0.5,0.5],[0.131,0.474,0.891,0.474,0.5,0.5]]]],["ㅗ",[[[0.44,0.629,0.44,1,0.5,0]],[[0,1,1,1,0.5,0.5]]]]],"루":[["ㄹ",[[[0.131,0,0.891,0,0.5,0.5],[0.891,0,0.891,0.226,0.5,0.5]],[[0.131,0.226,0.891,0.226,0.5,0.5]],[[0.131,0.226,0.131,0.453,0.5,0.5],[0.131,0.453,0.891,0.453,0.5,0.5]]]],["ㅜ",[[[0,0.601,1,0.601,0.5,0.5]],[[0.5,0.601,0.5,1,0,0.5]]]]],"르":[["ㄹ",[[[0.131,0,0.891,0,0.5,0.5],[0.891,0,0.891,0.377,0.5,0.5]],[[0.131,0.377,0.891,0.377,0.5,0.5]],[[0.131,0.377,0.131,0.754,0.5,0.5],[0.131,0.754,0.891,0.754,0.5,0.5]]]],["ㅡ",[[[0,1,1,1,0.5,0.5]]]]],"모":[["ㅁ",[[[0.142,0,0.142,0.431,0.5,0.5]],[[0.142,0,0.859,0,0.5,0.5],[0.859,0,0.859,0.431,0.5,0.5]],[[0.142,0.431,0.859,0.431,0.5,0.5]]]],["ㅗ",[[[0.44,0.599,0.44,1,0.5,0]],[[0,1,1,1,0.5,0.5]]]]],"무":[["ㅁ",[[[0.142,0,0.142,0.411,0.5,0.5]],[[0.142,0,0.859,0,0.5,0.5],[0.859,0,0.859,0.411,0.5,0.5]],[[0.142,0.411,0.859,0.411,0.5,0.5]]]],["ㅜ",[[[0,0.57,1,0.57,0.5,0.5]],[[0.5,0.57,0.5,1,0,0.5]]]]],"므":[["ㅁ",[[[0.142,0,0.142,0.72,0.5,0.5]],[[0.142,0,0.859,0,0.5,0.5],[0.859,0,0.859,0.72,0.5,0.5]],[[0.142,0.72,0.859,0.72,0.5,0.5]]]],["ㅡ",[[[0,1,1,1,0.5,0.5]]]]],"보":[["ㅂ",[[[0.131,0,0.131,0.454,0.5,0.5]],[[0.859,0,0.859,0.454,0.5,0.5]],[[0.131,0.209,0.859,0.209,0,0]],[[0.131,0.454,0.859,0.454,0.5,0.5]]]],["ㅗ",[[[0.44,0.614,0.44,1,0.5,0]],[[0,1,1,1,0.5,0.5]]]]],"부":[["ㅂ",[[[0.131,0,0.131,0.433,0.5,0.5]],[[0.859,0,0.859,0.433,0.5,0.5]],[[0.131,0.199,0.859,0.199,0,0]],[[0.131,0.433,0.859,0.433,0.5,0.5]]]],["ㅜ",[[[0,0.586,1,0.586,0.5,0.5]],[[0.5,0.586,0.5,1,0,0.5]]]]],"브":[["ㅂ",[[[0.131,0,0.131,0.738,0.5,0.5]],[[0.859,0,0.859,0.738,0.5,0.5]],[[0.131,0.34,0.859,0.34,0,0]],[[0.131,0.738,0.859,0.738,0.5,0.5]]]],["ㅡ",[[[0,1,1,1,0.5,0.5]]]]],"뽀":[["ㅃ",[[[0.098,0,0.098,0.448,0.5,0.5]],[[0.4,0,0.4,0.448,0.5,0.5]],[[0.098,0.206,0.4,0.206,0,0]],[[0.098,0.448,0.4,0.448,0.5,0.5]],[[0.6,0,0.6,0.448,0.5,0.5]],[[0.902,0,0.902,0.448,0.5,0.5]],[[0.6,0.206,0.902,0.206,0,0]],[[0.6,0.448,0.902,0.448,0.5,0.5]]]],["ㅗ",[[[0.44,0.611,0.44,1,0.5,0]],[[0,1,1,1,0.5,0.5]]]]],"뿌":[["ㅃ",[[[0.098,0,0.098,0.427,0.5,0.5]],[[0.4,0,0.4,0.427,0.5,0.5]],[[0.098,0.197,0.4,0.197,0,0]],[[0.098,0.427,0.4,0.427,0.5,0.5]],[[0.6,0,0.6,0.427,0.5,0.5]],[[0.902,0,0.902,0.427,0.5,0.5]],[[0.6,0.197,0.902,0.197,0,0]],[[0.6,0.427,0.902,0.427,0.5,0.5]]]],["ㅜ",[[[0,0.582,1,0.582,0.5,0.5]],[[0.5,0.582,0.5,1,0,0.5]]]]],"쁘":[["ㅃ",[[[0.098,0,0.098,0.734,0.5,0.5]],[[0.4,0,0.4,0.734,0.5,0.5]],[[0.098,0.338,0.4,0.338,0,0]],[[0.098,0.734,0.4,0.734,0.5,0.5]],[[0.6,0,0.6,0.734,0.5,0.5]],[[0.902,0,0.902,0.734,0.5,0.5]],[[0.6,0.338,0.902,0.338,0,0]],[[0.6,0.734,0.902,0.734,0.5,0.5]]]],["ㅡ",[[[0,1,1,1,0.5,0.5]]]]],"소":[["ㅅ",[[[0.5,0,0.043,0.454,0.3,0]],[[0.345,0.154,0.957,0.454,0,0]]]],["ㅗ",[[[0.44,0.614,0.44,1,0.5,0]],[[0,1,1,1,0.5,0.5]]]]],"수":[["ㅅ",[[[0.5,0,0.043,0.433,0.3,0]],[[0.345,0.147,0.957,0.433,0,0]]]],["ㅜ",[[[0,0.586,1,0.586,0.5,0.5]],[[0.5,0.586,0.5,1,0,0.5]]]]],"스":[["ㅅ",[[[0.5,0,0.043,0.738,0.3,0]],[[0.345,0.251,0.957,0.738,0,0]]]],["ㅡ",[[[0,1,1,1,0.5,0.5]]]]],"쏘":[["ㅆ",[[[0.228,0.01,0.022,0.459,0.3,0]],[[0.158,0.163,0.434,0.459,0,0]],[[0.745,0,0.512,0.459,0.3,0]],[[0.666,0.156,0.978,0.459,0,0]]]],["ㅗ",[[[0.44,0.618,0.44,1,0.5,0]],[[0,1,1,1,0.5,0.5]]]]],"쑤":[["ㅆ",[[[0.228,0.009,0.022,0.438,0.3,0]],[[0.158,0.155,0.434,0.438,0,0]],[[0.745,0,0.512,0.438,0.3,0]],[[0.666,0.149,0.978,0.438,0,0]]]],["ㅜ",[[[0,0.59,1,0.59,0.5,0.5]],[[0.5,0.59,0.5,1,0,0.5]]]]],"쓰":[["ㅆ",[[[0.228,0.016,0.022,0.743,0.3,0]],[[0.158,0.263,0.434,0.743,0,0]],[[0.745,0,0.512,0.743,0.3,0]],[[0.666,0.253,0.978,0.743,0,0]]]],["ㅡ",[[[0,1,1,1,0.5,0.5]]]]],"오":[["ㅇ",[{"ring":[0.5,0.227,0.391,0.227]}]],["ㅗ",[[[0.44,0.614,0.44,1,0.5,0]],[[0,1,1,1,0.5,0.5]]]]],"우":[["ㅇ",[{"ring":[0.5,0.216,0.391,0.216]}]],["ㅜ",[[[0,0.586,1,0.586,0.5,0.5]],[[0.5,0.586,0.5,1,0,0.5]]]]],"으":[["ㅇ",[{"ring":[0.5,0.369,0.391,0.369]}]],["ㅡ",[[[0,1,1,1,0.5,0.5]]]]],"조":[["ㅈ",[[[0.043,0,0.957,0,0.5,0.5]],[[0.5,0,0.043,0.453,0.3,0]],[[0.345,0.154,0.957,0.453,0,0]]]],["ㅗ",[[[0.44,0.614,0.44,1,0.5,0]],[[0,1,1,1,0.5,0.5]]]]],"주":[["ㅈ",[[[0.043,0,0.957,0,0.5,0.5]],[[0.5,0,0.043,0.432,0.3,0]],[[0.345,0.147,0.957,0.432,0,0]]]],["ㅜ",[[[0,0.586,1,0.586,0.5,0.5]],[[0.5,0.586,0.5,1,0,0.5]]]]],"즈":[["ㅈ",[[[0.043,0,0.957,0,0.5,0.5]],[[0.5,0,0.043,0.738,0.3,0]],[[0.345,0.251,0.957,0.738,0,0]]]],["ㅡ",[[[0,1,1,1,0.5,0.5]]]]],"쪼":[["ㅉ",[[[0,0,0.445,0,0.5,0.5]],[[0.222,0,0,0.448,0.3,0]],[[0.147,0.152,0.445,0.448,0,0]],[[0.523,0,1,0,0.5,0.5]],[[0.762,0,0.523,0.448,0.3,0]],[[0.68,0.152,1,0.448,0,0]]]],["ㅗ",[[[0.44,0.611,0.44,1,0.5,0]],[[0,1,1,1,0.5,0.5]]]]],"쭈":[["ㅉ",[[[0,0,0.445,0,0.5,0.5]],[[0.222,0,0,0.427,0.3,0]],[[0.147,0.145,0.445,0.427,0,0]],[[0.523,0,1,0,0.5,0.5]],[[0.762,0,0.523,0.427,0.3,0]],[[0.68,0.145,1,0.427,0,0]]]],["ㅜ",[[[0,0.582,1,0.582,0.5,0.5]],[[0.5,0.582,0.5,1,0,0.5]]]]],"쯔":[["ㅉ",[[[0,0,0.445,0,0.5,0.5]],[[0.222,0,0,0.734,0.3,0]],[[0.147,0.25,0.445,0.734,0,0]],[[0.523,0,1,0,0.5,0.5]],[[0.762,0,0.523,0.734,0.3,0]],[[0.68,0.25,1,0.734,0,0]]]],["ㅡ",[[[0,1,1,1,0.5,0.5]]]]],"초":[["ㅊ",[[[0.304,0,0.696,0,0.5,0.5]],[[0.054,0.137,0.946,0.137,0.5,0.5]],[[0.5,0.137,0.054,0.506,0,0]],[[0.348,0.262,0.946,0.506,0,0]]]],["ㅗ",[[[0.44,0.652,0.44,1,0.5,0]],[[0,1,1,1,0.5,0.5]]]]],"추":[["ㅊ",[[[0.304,0,0.696,0,0.5,0.5]],[[0.054,0.131,0.946,0.131,0.5,0.5]],[[0.5,0.131,0.054,0.485,0,0]],[[0.348,0.251,0.946,0.485,0,0]]]],["ㅜ",[[[0,0.624,1,0.624,0.5,0.5]],[[0.5,0.624,0.5,1,0,0.5]]]]],"츠":[["ㅊ",[[[0.304,0,0.696,0,0.5,0.5]],[[0.054,0.21,0.946,0.21,0.5,0.5]],[[0.5,0.21,0.054,0.777,0,0]],[[0.348,0.403,0.946,0.777,0,0]]]],["ㅡ",[[[0,1,1,1,0.5,0.5]]]]],"코":[["ㅋ",[[[0.098,0,0.859,0,0.5,0.5],[0.859,0,0.859,0.515,0.5,0.5]],[[0.098,0.247,0.859,0.247,0.5,0]]]],["ㅗ",[[[0.44,0.657,0.44,1,0.5,0]],[[0,1,1,1,0.5,0.5]]]]],"쿠":[["ㅋ",[[[0.098,0,0.859,0,0.5,0.5],[0.859,0,0.859,0.493,0.5,0.5]],[[0.098,0.237,0.859,0.237,0.5,0]]]],["ㅜ",[[[0,0.63,1,0.63,0.5,0.5]],[[0.5,0.63,0.5,1,0,0.5]]]]],"크":[["ㅋ",[[[0.098,0,0.859,0,0.5,0.5],[0.859,0,0.859,0.783,0.5,0.5]],[[0.098,0.376,0.859,0.376,0.5,0]]]],["ㅡ",[[[0,1,1,1,0.5,0.5]]]]],"토":[["ㅌ",[[[0.131,0,0.869,0,0.5,0.5]],[[0.131,0.232,0.825,0.232,0,0.5]],[[0.131,0,0.131,0.464,0.5,0.5],[0.131,0.464,0.869,0.464,0.5,0.5]]]],["ㅗ",[[[0.44,0.621,0.44,1,0.5,0]],[[0,1,1,1,0.5,0.5]]]]],"투":[["ㅌ",[[[0.131,0,0.869,0,0.5,0.5]],[[0.131,0.221,0.825,0.221,0,0.5]],[[0.131,0,0.131,0.443,0.5,0.5],[0.131,0.443,0.869,0.443,0.5,0.5]]]],["ㅜ",[[[0,0.593,1,0.593,0.5,0.5]],[[0.5,0.593,0.5,1,0,0.5]]]]],"트":[["ㅌ",[[[0.131,0,0.869,0,0.5,0.5]],[[0.131,0.373,0.825,0.373,0,0.5]],[[0.131,0,0.131,0.746,0.5,0.5],[0.131,0.746,0.869,0.746,0.5,0.5]]]],["ㅡ",[[[0,1,1,1,0.5,0.5]]]]],"포":[["ㅍ",[[[0.098,0,0.891,0,0.5,0.5]],[[0.312,0,0.312,0.448,0,0]],[[0.677,0,0.677,0.448,0,0]],[[0.098,0.448,0.891,0.448,0.5,0.5]]]],["ㅗ",[[[0.44,0.611,0.44,1,0.5,0]],[[0,1,1,1,0.5,0.5]]]]],"푸":[["ㅍ",[[[0.098,0,0.891,0,0.5,0.5]],[[0.312,0,0.312,0.427,0,0]],[[0.677,0,0.677,0.427,0,0]],[[0.098,0.427,0.891,0.427,0.5,0.5]]]],["ㅜ",[[[0,0.582,1,0.582,0.5,0.5]],[[0.5,0.582,0.5,1,0,0.5]]]]],"프":[["ㅍ",[[[0.098,0,0.891,0,0.5,0.5]],[[0.312,0,0.312,0.734,0,0]],[[0.677,0,0.677,0.734,0,0]],[[0.098,0.734,0.891,0.734,0.5,0.5]]]],["ㅡ",[[[0,1,1,1,0.5,0.5]]]]],"호":[["ㅎ",[[[0.323,0,0.666,0,0.5,0.5]],[[0.066,0.14,0.923,0.14,0.5,0.5]],{"ring":[0.494,0.368,0.343,0.15]}]],["ㅗ",[[[0.44,0.66,0.44,1,0.5,0]],[[0,1,1,1,0.5,0.5]]]]],"후":[["ㅎ",[[[0.323,0,0.666,0,0.5,0.5]],[[0.066,0.134,0.923,0.134,0.5,0.5]],{"ring":[0.494,0.353,0.343,0.144]}]],["ㅜ",[[[0,0.633,1,0.633,0.5,0.5]],[[0.5,0.633,0.5,1,0,0.5]]]]],"흐":[["ㅎ",[[[0.323,0,0.666,0,0.5,0.5]],[[0.066,0.212,0.923,0.212,0.5,0.5]],{"ring":[0.494,0.558,0.343,0.228]}]],["ㅡ",[[[0,1,1,1,0.5,0.5]]]]]};
  /* END GENERATED skeletons */

  /* 초성이 가로 모음 위에 앉는가 — 가로 모음(bottom)과 합자 모음(split-right, 과·워·의의 초성은 ㅗ·ㅜ·ㅡ 위)이다 */
  function overBar(node) {
    /* 세벌 고정은 초성 그림 문맥을 프로파일이 하나로 정한다(data-fy-draw) — 모음 짜임을 보지 않는다 */
    var draw = typeof node.getAttribute === "function" ? node.getAttribute("data-fy-draw") : null;
    if (draw) {
      return draw === "bar";
    }
    var glyph = typeof node.closest === "function" ? node.closest('[part~="glyph"]') : null;
    return Boolean(glyph && /^(?:bottom|split)/.test(glyph.getAttribute("data-layout-key") || ""));
  }

  function skeletonFor(node, text) {
    var code = text.charCodeAt(0);
    if (text.length === 1 && code >= 0x1100 && code <= 0x1112) {
      return SKELETONS[text + (overBar(node) ? "@bar" : "@cho")] || null;
    }
    /* 배치가 정한 그림 문맥(세벌식 겹받침 @sebeol, ADR-028 §4) — 그 뼈대가 있을 때만 */
    var draw = typeof node.getAttribute === "function" ? node.getAttribute("data-fy-draw") : null;
    return (draw && SKELETONS[text + "@" + draw]) || (own(SKELETONS, text) ? SKELETONS[text] : null);
  }

  /* BEGIN GENERATED recipes: scripts/build_jamo_recipes.js from spec/jamo-recipes.json — do not edit by hand. */
  /* 그림 제작 안내(ADR-025 §7, spec/authoring-stages.json): 원형 8 → 기본 24 → 확장 40. ㆍ는 보조 원본 */
  var AUTHORING_STAGES = {"origin8":"ㄱㄴㅁㅅㅇㆍㅡㅣ","basic24":"ㄱㄴㄷㄹㅁㅂㅅㅇㅈㅊㅋㅌㅍㅎㅏㅑㅓㅕㅗㅛㅜㅠㅡㅣ","full40":"ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ","helper":"ㆍ"};
  /* 조립식(ADR-025 §5): id → { target, operation, parts }. 조각은 다른 자모(jamo) 또는 나머지 획(strokes: "rest") */
  var JAMO_RECIPES = {"double-giyeok":{"id":"double-giyeok","target":"ㄲ","operation":"double","parts":[{"id":"left","jamo":"ㄱ"},{"id":"right","jamo":"ㄱ"}]},"double-digeut":{"id":"double-digeut","target":"ㄸ","operation":"double","parts":[{"id":"left","jamo":"ㄷ"},{"id":"right","jamo":"ㄷ"}]},"double-bieup":{"id":"double-bieup","target":"ㅃ","operation":"double","parts":[{"id":"left","jamo":"ㅂ"},{"id":"right","jamo":"ㅂ"}]},"double-siot":{"id":"double-siot","target":"ㅆ","operation":"double","parts":[{"id":"left","jamo":"ㅅ"},{"id":"right","jamo":"ㅅ"}]},"double-jieut":{"id":"double-jieut","target":"ㅉ","operation":"double","parts":[{"id":"left","jamo":"ㅈ"},{"id":"right","jamo":"ㅈ"}]},"final-giyeok-siot":{"id":"final-giyeok-siot","target":"ㄳ","operation":"final-pair","parts":[{"id":"left","jamo":"ㄱ"},{"id":"right","jamo":"ㅅ"}]},"final-nieun-jieut":{"id":"final-nieun-jieut","target":"ㄵ","operation":"final-pair","parts":[{"id":"left","jamo":"ㄴ"},{"id":"right","jamo":"ㅈ"}]},"final-nieun-hieut":{"id":"final-nieun-hieut","target":"ㄶ","operation":"final-pair","parts":[{"id":"left","jamo":"ㄴ"},{"id":"right","jamo":"ㅎ"}]},"final-rieul-giyeok":{"id":"final-rieul-giyeok","target":"ㄺ","operation":"final-pair","parts":[{"id":"left","jamo":"ㄹ"},{"id":"right","jamo":"ㄱ"}]},"final-rieul-mieum":{"id":"final-rieul-mieum","target":"ㄻ","operation":"final-pair","parts":[{"id":"left","jamo":"ㄹ"},{"id":"right","jamo":"ㅁ"}]},"final-rieul-bieup":{"id":"final-rieul-bieup","target":"ㄼ","operation":"final-pair","parts":[{"id":"left","jamo":"ㄹ"},{"id":"right","jamo":"ㅂ"}]},"final-rieul-siot":{"id":"final-rieul-siot","target":"ㄽ","operation":"final-pair","parts":[{"id":"left","jamo":"ㄹ"},{"id":"right","jamo":"ㅅ"}]},"final-rieul-tieut":{"id":"final-rieul-tieut","target":"ㄾ","operation":"final-pair","parts":[{"id":"left","jamo":"ㄹ"},{"id":"right","jamo":"ㅌ"}]},"final-rieul-pieup":{"id":"final-rieul-pieup","target":"ㄿ","operation":"final-pair","parts":[{"id":"left","jamo":"ㄹ"},{"id":"right","jamo":"ㅍ"}]},"final-rieul-hieut":{"id":"final-rieul-hieut","target":"ㅀ","operation":"final-pair","parts":[{"id":"left","jamo":"ㄹ"},{"id":"right","jamo":"ㅎ"}]},"final-bieup-siot":{"id":"final-bieup-siot","target":"ㅄ","operation":"final-pair","parts":[{"id":"left","jamo":"ㅂ"},{"id":"right","jamo":"ㅅ"}]},"vowel-ae":{"id":"vowel-ae","target":"ㅐ","operation":"compose","parts":[{"id":"left","jamo":"ㅏ"},{"id":"right","jamo":"ㅣ"}]},"vowel-yae":{"id":"vowel-yae","target":"ㅒ","operation":"compose","parts":[{"id":"left","jamo":"ㅑ"},{"id":"right","jamo":"ㅣ"}]},"vowel-e":{"id":"vowel-e","target":"ㅔ","operation":"compose","parts":[{"id":"left","jamo":"ㅓ"},{"id":"right","jamo":"ㅣ"}]},"vowel-ye":{"id":"vowel-ye","target":"ㅖ","operation":"compose","parts":[{"id":"left","jamo":"ㅕ"},{"id":"right","jamo":"ㅣ"}]},"vowel-wa":{"id":"vowel-wa","target":"ㅘ","operation":"compose","parts":[{"id":"horizontal","jamo":"ㅗ"},{"id":"vertical","jamo":"ㅏ"}]},"vowel-wae":{"id":"vowel-wae","target":"ㅙ","operation":"compose","parts":[{"id":"horizontal","jamo":"ㅗ"},{"id":"vertical","jamo":"ㅐ"}]},"vowel-oe":{"id":"vowel-oe","target":"ㅚ","operation":"compose","parts":[{"id":"horizontal","jamo":"ㅗ"},{"id":"vertical","jamo":"ㅣ"}]},"vowel-wo":{"id":"vowel-wo","target":"ㅝ","operation":"compose","parts":[{"id":"horizontal","jamo":"ㅜ"},{"id":"vertical","jamo":"ㅓ"}]},"vowel-we":{"id":"vowel-we","target":"ㅞ","operation":"compose","parts":[{"id":"horizontal","jamo":"ㅜ"},{"id":"vertical","jamo":"ㅔ"}]},"vowel-wi":{"id":"vowel-wi","target":"ㅟ","operation":"compose","parts":[{"id":"horizontal","jamo":"ㅜ"},{"id":"vertical","jamo":"ㅣ"}]},"vowel-ui":{"id":"vowel-ui","target":"ㅢ","operation":"compose","parts":[{"id":"horizontal","jamo":"ㅡ"},{"id":"vertical","jamo":"ㅣ"}]},"kieuk-added":{"id":"kieuk-added","target":"ㅋ","operation":"add","parts":[{"id":"base","jamo":"ㄱ"},{"id":"added","strokes":"rest"}]},"digeut-added":{"id":"digeut-added","target":"ㄷ","operation":"add","parts":[{"id":"base","jamo":"ㄴ"},{"id":"added","strokes":"rest"}]},"tieut-added":{"id":"tieut-added","target":"ㅌ","operation":"add","parts":[{"id":"base","jamo":"ㄷ"},{"id":"added","strokes":"rest"}]},"jieut-added":{"id":"jieut-added","target":"ㅈ","operation":"add","parts":[{"id":"base","jamo":"ㅅ"},{"id":"added","strokes":"rest"}]},"chieut-added":{"id":"chieut-added","target":"ㅊ","operation":"add","parts":[{"id":"base","jamo":"ㅈ"},{"id":"added","strokes":"rest"}]},"yeorinhieut-added":{"id":"yeorinhieut-added","target":"ㆆ","operation":"add","parts":[{"id":"base","jamo":"ㅇ"},{"id":"added","strokes":"rest"}]},"hieut-added":{"id":"hieut-added","target":"ㅎ","operation":"add","parts":[{"id":"base","jamo":"ㆆ"},{"id":"added","strokes":"rest"}]},"hieut-circle-o":{"id":"hieut-circle-o","target":"ㅎ","operation":"place","parts":[{"id":"top","jamo":"ㅗ","at":{"strokes":[0,1]}},{"id":"ring","jamo":"ㅇ","at":{"strokes":[2]}}]},"hieut-added-lines":{"id":"hieut-added-lines","target":"ㅎ","operation":"place","parts":[{"id":"cap","jamo":"ㆍ","at":{"strokes":[0]}},{"id":"bar","jamo":"ㅡ","at":{"strokes":[1]}},{"id":"ring","jamo":"ㅇ","at":{"strokes":[2]}}]},"rieul-lines":{"id":"rieul-lines","target":"ㄹ","operation":"place","parts":[{"id":"h1","jamo":"ㅡ","at":{"segments":[[0,0]]}},{"id":"v1","jamo":"ㅣ","at":{"segments":[[0,1]]}},{"id":"h2","jamo":"ㅡ","at":{"segments":[[1,0]]}},{"id":"v2","jamo":"ㅣ","at":{"segments":[[2,0]]}},{"id":"h3","jamo":"ㅡ","at":{"segments":[[2,1]]}}]},"pieup-lines":{"id":"pieup-lines","target":"ㅍ","operation":"place","parts":[{"id":"top","jamo":"ㅡ","at":{"strokes":[0]}},{"id":"left","jamo":"ㅣ","at":{"strokes":[1]}},{"id":"right","jamo":"ㅣ","at":{"strokes":[2]}},{"id":"bottom","jamo":"ㅡ","at":{"strokes":[3]}}]},"bieup-lines":{"id":"bieup-lines","target":"ㅂ","operation":"place","parts":[{"id":"left","jamo":"ㅣ","at":{"strokes":[0]}},{"id":"right","jamo":"ㅣ","at":{"strokes":[1]}},{"id":"middle","jamo":"ㅡ","at":{"strokes":[2]}},{"id":"bottom","jamo":"ㅡ","at":{"strokes":[3]}}]},"bieup-raised":{"id":"bieup-raised","target":"ㅂ","operation":"place","parts":[{"id":"lower","jamo":"ㅁ","at":{"box":[0,0.46,1,1]}},{"id":"leftExtension","jamo":"ㅣ","at":{"box":[0,0,0,0.46]}},{"id":"rightExtension","jamo":"ㅣ","at":{"box":[1,0,1,0.46]}}]},"cheonjiin-a":{"id":"cheonjiin-a","target":"ㅏ","operation":"place","parts":[{"id":"stem","jamo":"ㅣ","at":{"strokes":[0]}},{"id":"dot","jamo":"ㆍ","at":{"strokes":[1]}}]},"cheonjiin-ya":{"id":"cheonjiin-ya","target":"ㅑ","operation":"place","parts":[{"id":"stem","jamo":"ㅣ","at":{"strokes":[0]}},{"id":"dot1","jamo":"ㆍ","at":{"strokes":[1]}},{"id":"dot2","jamo":"ㆍ","at":{"strokes":[2]}}]},"cheonjiin-eo":{"id":"cheonjiin-eo","target":"ㅓ","operation":"place","parts":[{"id":"dot","jamo":"ㆍ","at":{"strokes":[0]}},{"id":"stem","jamo":"ㅣ","at":{"strokes":[1]}}]},"cheonjiin-yeo":{"id":"cheonjiin-yeo","target":"ㅕ","operation":"place","parts":[{"id":"dot1","jamo":"ㆍ","at":{"strokes":[0]}},{"id":"dot2","jamo":"ㆍ","at":{"strokes":[1]}},{"id":"stem","jamo":"ㅣ","at":{"strokes":[2]}}]},"cheonjiin-o":{"id":"cheonjiin-o","target":"ㅗ","operation":"place","parts":[{"id":"dot","jamo":"ㆍ","at":{"strokes":[0]}},{"id":"ground","jamo":"ㅡ","at":{"strokes":[1]}}]},"cheonjiin-yo":{"id":"cheonjiin-yo","target":"ㅛ","operation":"place","parts":[{"id":"dot1","jamo":"ㆍ","at":{"strokes":[0]}},{"id":"dot2","jamo":"ㆍ","at":{"strokes":[1]}},{"id":"ground","jamo":"ㅡ","at":{"strokes":[2]}}]},"cheonjiin-u":{"id":"cheonjiin-u","target":"ㅜ","operation":"place","parts":[{"id":"ground","jamo":"ㅡ","at":{"strokes":[0]}},{"id":"dot","jamo":"ㆍ","at":{"strokes":[1]}}]},"cheonjiin-yu":{"id":"cheonjiin-yu","target":"ㅠ","operation":"place","parts":[{"id":"ground","jamo":"ㅡ","at":{"strokes":[0]}},{"id":"dot1","jamo":"ㆍ","at":{"strokes":[1]}},{"id":"dot2","jamo":"ㆍ","at":{"strokes":[2]}}]}};
  /* 자모마다 기본 조립식 — 짝·가획 계통(ADR-024 §5)과 선 조립식(ㅎ = ㆍ + ㅡ + ㅇ, ㄹ·ㅂ·ㅍ = ㅡ·ㅣ). 기본 place는 그릴 재료가 있을 때만 */
  var RECIPE_DEFAULTS = {"ㄲ":"double-giyeok","ㄸ":"double-digeut","ㅃ":"double-bieup","ㅆ":"double-siot","ㅉ":"double-jieut","ㄳ":"final-giyeok-siot","ㄵ":"final-nieun-jieut","ㄶ":"final-nieun-hieut","ㄺ":"final-rieul-giyeok","ㄻ":"final-rieul-mieum","ㄼ":"final-rieul-bieup","ㄽ":"final-rieul-siot","ㄾ":"final-rieul-tieut","ㄿ":"final-rieul-pieup","ㅀ":"final-rieul-hieut","ㅄ":"final-bieup-siot","ㅐ":"vowel-ae","ㅒ":"vowel-yae","ㅔ":"vowel-e","ㅖ":"vowel-ye","ㅘ":"vowel-wa","ㅙ":"vowel-wae","ㅚ":"vowel-oe","ㅝ":"vowel-wo","ㅞ":"vowel-we","ㅟ":"vowel-wi","ㅢ":"vowel-ui","ㅋ":"kieuk-added","ㄷ":"digeut-added","ㅌ":"tieut-added","ㅈ":"jieut-added","ㅊ":"chieut-added","ㆆ":"yeorinhieut-added","ㅎ":"hieut-added-lines","ㄹ":"rieul-lines","ㅂ":"bieup-lines","ㅍ":"pieup-lines"};
  /* 짓는 방식의 조각 깊이(ADR-034 §2): 깊이 → 자모 → 조립식. pieces는 맨 위 자모만 한 번, origins는 조각 안에서도 되풀이 */
  var RECIPE_LEVELS = {"pieces":{"ㅎ":"hieut-circle-o","ㄲ":"double-giyeok","ㄸ":"double-digeut","ㅃ":"double-bieup","ㅆ":"double-siot","ㅉ":"double-jieut","ㄳ":"final-giyeok-siot","ㄵ":"final-nieun-jieut","ㄶ":"final-nieun-hieut","ㄺ":"final-rieul-giyeok","ㄻ":"final-rieul-mieum","ㄼ":"final-rieul-bieup","ㄽ":"final-rieul-siot","ㄾ":"final-rieul-tieut","ㄿ":"final-rieul-pieup","ㅀ":"final-rieul-hieut","ㅄ":"final-bieup-siot","ㅐ":"vowel-ae","ㅒ":"vowel-yae","ㅔ":"vowel-e","ㅖ":"vowel-ye","ㅘ":"vowel-wa","ㅙ":"vowel-wae","ㅚ":"vowel-oe","ㅝ":"vowel-wo","ㅞ":"vowel-we","ㅟ":"vowel-wi","ㅢ":"vowel-ui","ㅋ":"kieuk-added","ㄷ":"digeut-added","ㅌ":"tieut-added","ㅈ":"jieut-added","ㅊ":"chieut-added"},"origins":{"ㅎ":"hieut-added-lines","ㄹ":"rieul-lines","ㅂ":"bieup-lines","ㅍ":"pieup-lines","ㅋ":"kieuk-added","ㄷ":"digeut-added","ㅌ":"tieut-added","ㅈ":"jieut-added","ㅊ":"chieut-added","ㄲ":"double-giyeok","ㄸ":"double-digeut","ㅃ":"double-bieup","ㅆ":"double-siot","ㅉ":"double-jieut","ㄳ":"final-giyeok-siot","ㄵ":"final-nieun-jieut","ㄶ":"final-nieun-hieut","ㄺ":"final-rieul-giyeok","ㄻ":"final-rieul-mieum","ㄼ":"final-rieul-bieup","ㄽ":"final-rieul-siot","ㄾ":"final-rieul-tieut","ㄿ":"final-rieul-pieup","ㅀ":"final-rieul-hieut","ㅄ":"final-bieup-siot","ㅐ":"vowel-ae","ㅒ":"vowel-yae","ㅔ":"vowel-e","ㅖ":"vowel-ye","ㅘ":"vowel-wa","ㅙ":"vowel-wae","ㅚ":"vowel-oe","ㅝ":"vowel-wo","ㅞ":"vowel-we","ㅟ":"vowel-wi","ㅢ":"vowel-ui","ㅏ":"cheonjiin-a","ㅑ":"cheonjiin-ya","ㅓ":"cheonjiin-eo","ㅕ":"cheonjiin-yeo","ㅗ":"cheonjiin-o","ㅛ":"cheonjiin-yo","ㅜ":"cheonjiin-u","ㅠ":"cheonjiin-yu"}};
  /* END GENERATED recipes */

  /* BEGIN GENERATED layouts: scripts/build_layout_profiles.js from spec/layout-profiles.json — do not edit by hand. */
  /* 배치 프로파일(ADR-026·028): 세벌 고정·짜임 고정은 역할 도장(조합용 자모 → [left %, top %, 글자 크기 em, scale-x, scale-y, 역할, font-weight,
   * text-stroke em, 밀도 굵기 계수], 합자 모음은 [ㅗ·ㅜ·ㅡ 조각, 오른쪽 조각] 두 도장. 짜임 고정은 짜임마다 다르면 { 짜임: 도장 } — 짜임은
   * v·h·c(세로·가로·합자 모음) + 0·1·2(받침 없음·홑·겹)), 그림 문맥(draw), 글자 칸(em), 밀도 계수를 셈한 원소 굵기(stroke, em).
   * splits는 새 나누기(ADR-030 §4)의 값 — whole 통짜 모음 노드, head 머리 음절 노드(완성형 머리 글자), coda 겹받침 낱(왼쪽·오른쪽 낱자) */
  var LAYOUT_PROFILES = {"sebul-cases-v1":{"revision":"2","accepts":["1"],"model":"case-fixed","match":["jamo","role"],"occurrence":false,"cell":{"width":0.954,"height":1.2266,"gap":0,"space":0.32},"depth":{"vowel":"split","coda":"whole"},"draw":{"final":"sebeol"},"stroke":0.1,"stamps":{"ᄀ":{"c":[-3.2261,-5.4987,0.7113,0.9817,1.0185,"initial",700,0.0417,1],"c0":[-3.2261,-5.9729,0.7261,0.9617,1.0399,"initial",700,0.0389,1],"h":[8.9282,-5.4987,0.7414,1.0232,0.9772,"initial",700,0.0362,1],"h0":[8.9282,-5.9729,0.7569,1.0023,0.9976,"initial",700,0.0335,1],"v":[-3.7683,-6.1892,0.8472,0.8649,1.1563,"initial",700,0.0199,1]},"ᄁ":{"c":[-3.2261,-5.4987,0.7113,0.9817,1.0185,"initial",700,0,1],"c0":[-3.2261,-5.9729,0.7261,0.9617,1.0399,"initial",700,0,1],"h":[8.9282,-5.4987,0.7414,1.0232,0.9772,"initial",700,0,1],"h0":[8.9282,-5.9729,0.7569,1.0023,0.9976,"initial",700,0,1],"v":[-3.7683,-6.1892,0.8472,0.8649,1.1563,"initial",700,0,1]},"ᄂ":{"c":[-3.2261,-5.4987,0.7113,0.9817,1.0185,"initial",700,0.0417,1],"c0":[-3.2261,-5.9729,0.7261,0.9617,1.0399,"initial",700,0.0389,1],"h":[8.9282,-5.4987,0.7414,1.0232,0.9772,"initial",700,0.0362,1],"h0":[8.9282,-5.9729,0.7569,1.0023,0.9976,"initial",700,0.0335,1],"v":[-3.7683,-6.1892,0.8472,0.8649,1.1563,"initial",700,0.0199,1]},"ᄃ":{"c":[-3.2261,-5.4987,0.7113,0.9817,1.0185,"initial",700,0.0413,1],"c0":[-3.2261,-5.9729,0.7261,0.9617,1.0399,"initial",700,0.0386,1],"h":[8.9282,-5.4987,0.7414,1.0232,0.9772,"initial",700,0.0359,1],"h0":[8.9282,-5.9729,0.7569,1.0023,0.9976,"initial",700,0.0332,1],"v":[-3.7683,-6.1892,0.8472,0.8649,1.1563,"initial",700,0.0197,1]},"ᄄ":{"c":[-3.2261,-5.4987,0.7113,0.9817,1.0185,"initial",700,0,1],"c0":[-3.2261,-5.9729,0.7261,0.9617,1.0399,"initial",700,0,1],"h":[8.9282,-5.4987,0.7414,1.0232,0.9772,"initial",700,0,1],"h0":[8.9282,-5.9729,0.7569,1.0023,0.9976,"initial",700,0,1],"v":[-3.7683,-6.1892,0.8472,0.8649,1.1563,"initial",700,0,1]},"ᄅ":{"c":[-3.2261,-5.4987,0.7113,0.9817,1.0185,"initial",700,0.0138,0.7968],"c0":[-3.2261,-5.9729,0.7261,0.9617,1.0399,"initial",700,0.0116,0.8437],"h":[8.9282,-5.4987,0.7414,1.0232,0.9772,"initial",700,0.0095,0.7969],"h0":[8.9282,-5.9729,0.7569,1.0023,0.9976,"initial",700,0.0074,0.8437],"v":[-3.7683,-6.1892,0.8472,0.8649,1.1563,"initial",700,0,1]},"ᄆ":{"c":[-3.2261,-5.4987,0.7113,0.9817,1.0185,"initial",700,0.0413,1],"c0":[-3.2261,-5.9729,0.7261,0.9617,1.0399,"initial",700,0.0386,1],"h":[8.9282,-5.4987,0.7414,1.0232,0.9772,"initial",700,0.0359,1],"h0":[8.9282,-5.9729,0.7569,1.0023,0.9976,"initial",700,0.0332,1],"v":[-3.7683,-6.1892,0.8472,0.8649,1.1563,"initial",700,0.0197,1]},"ᄇ":{"c":[-3.2261,-5.4987,0.7113,0.9817,1.0185,"initial",700,0.0192,0.8361],"c0":[-3.2261,-5.9729,0.7261,0.9617,1.0399,"initial",700,0.0169,0.8857],"h":[8.9282,-5.4987,0.7414,1.0232,0.9772,"initial",700,0.0146,0.8362],"h0":[8.9282,-5.9729,0.7569,1.0023,0.9976,"initial",700,0.0124,0.8857],"v":[-3.7683,-6.1892,0.8472,0.8649,1.1563,"initial",700,0.0011,1]},"ᄈ":{"c":[-3.2261,-5.4987,0.7113,0.9817,1.0185,"initial",700,0,0.75],"c0":[-3.2261,-5.9729,0.7261,0.9617,1.0399,"initial",700,0,0.75],"h":[8.9282,-5.4987,0.7414,1.0232,0.9772,"initial",700,0,0.75],"h0":[8.9282,-5.9729,0.7569,1.0023,0.9976,"initial",700,0,0.75],"v":[-3.7683,-6.1892,0.8472,0.8649,1.1563,"initial",700,0,0.75]},"ᄉ":{"c":[-3.2261,-5.4987,0.7113,0.9817,1.0185,"initial",700,0.041,1],"c0":[-3.2261,-5.9729,0.7261,0.9617,1.0399,"initial",700,0.0383,1],"h":[8.9282,-5.4987,0.7414,1.0232,0.9772,"initial",700,0.0356,1],"h0":[8.9282,-5.9729,0.7569,1.0023,0.9976,"initial",700,0.0329,1],"v":[-3.7683,-6.1892,0.8472,0.8649,1.1563,"initial",700,0.0195,1]},"ᄊ":{"c":[-3.2261,-5.4987,0.7113,0.9817,1.0185,"initial",700,0.0412,1],"c0":[-3.2261,-5.9729,0.7261,0.9617,1.0399,"initial",700,0.0384,1],"h":[8.9282,-5.4987,0.7414,1.0232,0.9772,"initial",700,0.0357,1],"h0":[8.9282,-5.9729,0.7569,1.0023,0.9976,"initial",700,0.0331,1],"v":[-3.7683,-6.1892,0.8472,0.8649,1.1563,"initial",700,0.0196,1]},"ᄋ":{"c":[-3.2261,-5.4987,0.7113,0.9817,1.0185,"initial",700,0.0412,1],"c0":[-3.2261,-5.9729,0.7261,0.9617,1.0399,"initial",700,0.0384,1],"h":[8.9282,-5.4987,0.7414,1.0232,0.9772,"initial",700,0.0357,1],"h0":[8.9282,-5.9729,0.7569,1.0023,0.9976,"initial",700,0.0331,1],"v":[-3.7683,-6.1892,0.8472,0.8649,1.1563,"initial",700,0.0196,1]},"ᄌ":{"c":[-3.2261,-5.4987,0.7113,0.9817,1.0185,"initial",700,0.0412,1],"c0":[-3.2261,-5.9729,0.7261,0.9617,1.0399,"initial",700,0.0384,1],"h":[8.9282,-5.4987,0.7414,1.0232,0.9772,"initial",700,0.0357,1],"h0":[8.9282,-5.9729,0.7569,1.0023,0.9976,"initial",700,0.0331,1],"v":[-3.7683,-6.1892,0.8472,0.8649,1.1563,"initial",700,0.0196,1]},"ᄍ":{"c":[-3.2261,-5.4987,0.7113,0.9817,1.0185,"initial",700,0.041,1],"c0":[-3.2261,-5.9729,0.7261,0.9617,1.0399,"initial",700,0.0383,1],"h":[8.9282,-5.4987,0.7414,1.0232,0.9772,"initial",700,0.0356,1],"h0":[8.9282,-5.9729,0.7569,1.0023,0.9976,"initial",700,0.0329,1],"v":[-3.7683,-6.1892,0.8472,0.8649,1.1563,"initial",700,0.0195,1]},"ᄎ":{"c":[-3.2261,-5.4987,0.7113,0.9817,1.0185,"initial",700,0.0188,0.8372],"c0":[-3.2261,-5.9729,0.7261,0.9617,1.0399,"initial",700,0.0165,0.8725],"h":[8.9282,-5.4987,0.7414,1.0232,0.9772,"initial",700,0.0143,0.8372],"h0":[8.9282,-5.9729,0.7569,1.0023,0.9976,"initial",700,0.0122,0.8725],"v":[-3.7683,-6.1892,0.8472,0.8649,1.1563,"initial",700,0.0012,1]},"ᄏ":{"c":[-3.2261,-5.4987,0.7113,0.9817,1.0185,"initial",700,0.0076,0.75],"c0":[-3.2261,-5.9729,0.7261,0.9617,1.0399,"initial",700,0.0055,0.7873],"h":[8.9282,-5.4987,0.7414,1.0232,0.9772,"initial",700,0.0035,0.75],"h0":[8.9282,-5.9729,0.7569,1.0023,0.9976,"initial",700,0.0015,0.7873],"v":[-3.7683,-6.1892,0.8472,0.8649,1.1563,"initial",700,0,0.9718]},"ᄐ":{"c":[-3.2261,-5.4987,0.7113,0.9817,1.0185,"initial",700,0.0078,0.7515],"c0":[-3.2261,-5.9729,0.7261,0.9617,1.0399,"initial",700,0.0057,0.7965],"h":[8.9282,-5.4987,0.7414,1.0232,0.9772,"initial",700,0.0037,0.7516],"h0":[8.9282,-5.9729,0.7569,1.0023,0.9976,"initial",700,0.0017,0.7965],"v":[-3.7683,-6.1892,0.8472,0.8649,1.1563,"initial",700,0,1]},"ᄑ":{"c":[-3.2261,-5.4987,0.7113,0.9817,1.0185,"initial",700,0.024,0.917],"c0":[-3.2261,-5.9729,0.7261,0.9617,1.0399,"initial",700,0.0215,0.9171],"h":[8.9282,-5.4987,0.7414,1.0232,0.9772,"initial",700,0.0192,1],"h0":[8.9282,-5.9729,0.7569,1.0023,0.9976,"initial",700,0.0168,1],"v":[-3.7683,-6.1892,0.8472,0.8649,1.1563,"initial",700,0.005,0.8703]},"ᄒ":{"c":[-3.2261,-5.4987,0.7113,0.9817,1.0185,"initial",700,0.015,1],"c0":[-3.2261,-5.9729,0.7261,0.9617,1.0399,"initial",700,0.0128,1],"h":[8.9282,-5.4987,0.7414,1.0232,0.9772,"initial",700,0.0107,1],"h0":[8.9282,-5.9729,0.7569,1.0023,0.9976,"initial",700,0.0086,1],"v":[-3.7683,-6.1892,0.8472,0.8649,1.1563,"initial",700,0,1]},"ᅡ":{"v":[24.9748,5.9319,0.7987,1.0732,0.9317,"medial",700,0.0213,1],"v0":[24.9748,5.9082,0.8141,1.0529,0.9498,"medial",700,0.0213,1]},"ᅢ":{"v":[25.5738,5.9319,0.8919,1.1985,0.8344,"medial",700,0,1],"v0":[25.5738,5.9082,0.9092,1.1757,0.8505,"medial",700,0,1]},"ᅣ":{"v":[28.5688,5.9319,0.7987,1.0732,0.9317,"medial",700,0.0213,1],"v0":[28.5688,5.9082,0.8141,1.0529,0.9498,"medial",700,0.0213,1]},"ᅤ":{"v":[25.5738,5.9319,0.8919,1.1985,0.8344,"medial",700,0,1],"v0":[25.5738,5.9082,0.9092,1.1757,0.8505,"medial",700,0,1]},"ᅥ":{"v":[33.8101,5.9319,0.7987,1.0732,0.9317,"medial",700,0.0213,1],"v0":[33.8101,5.9082,0.8141,1.0529,0.9498,"medial",700,0.0213,1]},"ᅦ":{"v":[37.2095,5.9319,0.8184,1.0997,0.9093,"medial",700,0.0135,1],"v0":[37.2095,5.9082,0.8342,1.0789,0.9269,"medial",700,0.0135,1]},"ᅧ":{"v":[33.8101,5.9319,0.7987,1.0732,0.9317,"medial",700,0.0213,1],"v0":[33.8101,5.9082,0.8141,1.0529,0.9498,"medial",700,0.0213,1]},"ᅨ":{"v":[37.6927,5.9319,0.8084,1.0862,0.9206,"medial",700,0.0159,0.9978],"v0":[37.6927,5.9082,0.824,1.0656,0.9384,"medial",700,0.0159,0.9978]},"ᅩ":{"h":[1.8886,28.2165,0.7287,1.2333,0.8109,"medial",700,0.0698,1],"h0":[1.8886,29.4394,0.7287,1.2333,0.8109,"medial",700,0.0698,1]},"ᅪ":{"c":[[3.5339,28.2165,0.547,0.9256,1.0803,"medial",700,0.0697,1],[24.9748,5.9224,0.8049,1.0649,0.939,"medial",700,0.0213,1]],"c0":[[3.5339,29.4394,0.547,0.9256,1.0803,"medial",700,0.0697,1],[24.9748,5.9082,0.8141,1.0529,0.9498,"medial",700,0.0213,1]]},"ᅫ":{"c":[[3.5339,28.2165,0.547,0.9256,1.0803,"medial",700,0.0697,1],[25.5738,5.9224,0.8989,1.1892,0.8408,"medial",700,0,1]],"c0":[[3.5339,29.4394,0.547,0.9256,1.0803,"medial",700,0.0697,1],[25.5738,5.9082,0.9092,1.1757,0.8505,"medial",700,0,1]]},"ᅬ":{"c":[[3.5339,28.2165,0.547,0.9256,1.0803,"medial",700,0.0697,1],[24.527,5.9295,0.9664,1.0348,0.7731,"medial",700,0,1]],"c0":[[3.5339,29.4394,0.547,0.9256,1.0803,"medial",700,0.0697,1],[24.5266,5.9154,0.9775,1.023,0.782,"medial",700,0,1]]},"ᅭ":{"h":[0.8861,28.6564,0.7173,1.269,0.788,"medial",700,0.0765,1],"h0":[0.8861,29.8792,0.7173,1.269,0.788,"medial",700,0.0765,1]},"ᅮ":{"h":[0.8861,18.5819,0.7334,1.2411,0.8057,"medial",700,0.0698,1],"h0":[0.8861,19.8047,0.7334,1.2411,0.8057,"medial",700,0.0698,1]},"ᅯ":{"c":[[2.9691,18.5819,0.5505,0.9316,1.0734,"medial",700,0.0697,1],[33.8101,5.9224,0.8049,1.0649,0.939,"medial",700,0.0213,1]],"c0":[[2.9691,19.8047,0.5505,0.9316,1.0734,"medial",700,0.0697,1],[33.8101,5.9082,0.8141,1.0529,0.9498,"medial",700,0.0213,1]]},"ᅰ":{"c":[[2.9691,18.5819,0.5505,0.9316,1.0734,"medial",700,0.0697,1],[37.2095,5.9224,0.8248,1.0912,0.9164,"medial",700,0.0135,1]],"c0":[[2.9691,19.8047,0.5505,0.9316,1.0734,"medial",700,0.0697,1],[37.2095,5.9082,0.8342,1.0789,0.9269,"medial",700,0.0135,1]]},"ᅱ":{"c":[[2.9691,18.5819,0.5505,0.9316,1.0734,"medial",700,0.0697,1],[24.527,5.9295,0.9664,1.0348,0.7731,"medial",700,0,1]],"c0":[[2.9691,19.8047,0.5505,0.9316,1.0734,"medial",700,0.0697,1],[24.5266,5.9154,0.9775,1.023,0.782,"medial",700,0,1]]},"ᅲ":{"h":[1.8886,19.4918,0.7206,1.2472,0.8018,"medial",700,0.0731,1],"h0":[1.8886,20.7147,0.7206,1.2472,0.8018,"medial",700,0.0731,1]},"ᅳ":{"h":[1.8886,-9.2987,1.1331,0.7932,1.0086,"medial",700,0,1],"h0":[1.8886,-8.0759,1.1331,0.7932,1.0086,"medial",700,0,1]},"ᅴ":{"c":[[3.5339,-9.2998,0.8505,0.5953,1.3437,"medial",700,0,1],[24.527,5.9295,0.9664,1.0348,0.7731,"medial",700,0,1]],"c0":[[3.5339,-8.077,0.8505,0.5953,1.3437,"medial",700,0,1],[24.5266,5.9154,0.9775,1.023,0.782,"medial",700,0,1]]},"ᅵ":{"v":[24.5264,5.9388,0.9589,1.0429,0.7672,"medial",700,0,1],"v0":[24.5266,5.9154,0.9775,1.023,0.782,"medial",700,0,1]},"ᆨ":{"c":[11.6212,52.8575,0.8472,1.2211,0.819,"final",700,0.0199,1],"h":[-1.0844,52.8575,0.8472,1.2211,0.819,"final",700,0.0199,1],"v":[5.1148,51.7261,0.8596,1.2034,0.831,"final",700,0.0182,1]},"ᆩ":{"c":[2.946,52.8575,0.8472,1.2211,0.819,"final",700,0.0085,1],"h":[-4.3376,52.8575,0.8472,1.2211,0.819,"final",700,0.0085,1],"v":[5.1148,51.7261,0.8596,1.2034,0.831,"final",700,0.0071,1]},"ᆪ":{"c":[-8.217,51.7164,0.8968,1.2299,0.8131,"final",700,0.0135,1],"h":[-9.2653,51.7164,0.8968,1.2299,0.8131,"final",700,0.0135,1],"v":[-8.217,50.5615,0.9095,1.2127,0.8246,"final",700,0.012,1]},"ᆫ":{"c":[5.1148,52.8575,0.8472,1.2211,0.819,"final",700,0.0199,1],"h":[-4.8798,52.8575,0.8472,1.2211,0.819,"final",700,0.0199,1],"v":[5.1148,51.7261,0.8596,1.2034,0.831,"final",700,0.0182,1]},"ᆬ":{"c":[-2.4362,51.7164,0.8968,1.2299,0.8131,"final",700,0.0134,1],"h":[-8.6872,51.7164,0.8968,1.2299,0.8131,"final",700,0.0134,1],"v":[-8.217,50.5615,0.9095,1.2127,0.8246,"final",700,0.0119,1]},"ᆭ":{"c":[-2.4362,51.3005,0.9421,1.1708,0.8542,"final",700,0,1],"h":[-8.6872,51.3005,0.9421,1.1708,0.8542,"final",700,0,1],"v":[-8.217,50.1456,0.9542,1.1559,0.8651,"final",700,0,1]},"ᆮ":{"c":[6.1992,52.8575,0.8472,1.2211,0.819,"final",700,0.0197,1],"h":[-4.3376,52.8575,0.8472,1.2211,0.819,"final",700,0.0197,1],"v":[5.1148,51.7261,0.8596,1.2034,0.831,"final",700,0.0181,1]},"ᆯ":{"c":[5.1148,52.8575,0.8472,1.2211,0.819,"final",700,0,0.75],"h":[-4.3376,52.8575,0.8472,1.2211,0.819,"final",700,0,0.75],"v":[5.1148,51.7261,0.8596,1.2034,0.831,"final",700,0,0.7813]},"ᆰ":{"c":[-2.4362,51.7164,0.8968,1.2299,0.8131,"final",700,0,0.75],"h":[-8.1091,51.7164,0.8968,1.2299,0.8131,"final",700,0,0.75],"v":[-8.217,50.5615,0.9095,1.2127,0.8246,"final",700,0,0.75]},"ᆱ":{"c":[-2.4362,51.7164,0.8968,1.2299,0.8131,"final",700,0,0.7585],"h":[-8.1091,51.7164,0.8968,1.2299,0.8131,"final",700,0,0.7585],"v":[-8.217,50.5615,0.9095,1.2127,0.8246,"final",700,0,0.789]},"ᆲ":{"c":[-2.4362,51.7164,0.8968,1.2299,0.8131,"final",700,0,0.75],"h":[-8.1091,51.7164,0.8968,1.2299,0.8131,"final",700,0,0.75],"v":[-8.217,50.5615,0.9095,1.2127,0.8246,"final",700,0,0.7654]},"ᆳ":{"c":[-8.217,51.7164,0.8968,1.2299,0.8131,"final",700,0,0.7578],"h":[-10.9995,51.7164,0.8968,1.2299,0.8131,"final",700,0,0.7578],"v":[-8.217,50.5615,0.9095,1.2127,0.8246,"final",700,0,0.7881]},"ᆴ":{"c":[-2.4362,51.7164,0.8968,1.2299,0.8131,"final",700,0,0.7585],"h":[-8.1091,51.7164,0.8968,1.2299,0.8131,"final",700,0,0.7585],"v":[-8.217,50.5615,0.9095,1.2127,0.8246,"final",700,0,0.789]},"ᆵ":{"c":[-2.4362,51.7164,0.8968,1.2299,0.8131,"final",700,0,0.75],"h":[-8.1091,51.7164,0.8968,1.2299,0.8131,"final",700,0,0.75],"v":[-8.217,50.5615,0.9095,1.2127,0.8246,"final",700,0,0.75]},"ᆶ":{"c":[-4.7485,51.3005,0.9421,1.1708,0.8542,"final",700,0,0.7579],"h":[-8.6872,51.3005,0.9421,1.1708,0.8542,"final",700,0,0.7579],"v":[-8.217,50.1456,0.9542,1.1559,0.8651,"final",700,0,0.784]},"ᆷ":{"c":[6.1992,52.8575,0.8472,1.2211,0.819,"final",700,0.0197,1],"h":[-4.3376,52.8575,0.8472,1.2211,0.819,"final",700,0.0197,1],"v":[5.1148,51.7261,0.8596,1.2034,0.831,"final",700,0.0181,1]},"ᆸ":{"c":[7.2836,52.8575,0.8472,1.2211,0.819,"final",700,0,0.7865],"h":[-3.7954,52.8575,0.8472,1.2211,0.819,"final",700,0,0.7865],"v":[5.1148,51.7261,0.8596,1.2034,0.831,"final",700,0,0.8197]},"ᆹ":{"c":[-9.3732,51.7164,0.8968,1.2299,0.8131,"final",700,0,0.8203],"h":[-11.5776,51.7164,0.8968,1.2299,0.8131,"final",700,0,0.8203],"v":[-8.217,50.5615,0.9095,1.2127,0.8246,"final",700,0,0.8531]},"ᆺ":{"c":[2.946,52.8575,0.8472,1.2211,0.819,"final",700,0.0195,1],"h":[-3.7954,52.8575,0.8472,1.2211,0.819,"final",700,0.0195,1],"v":[5.1148,51.7261,0.8596,1.2034,0.831,"final",700,0.0179,1]},"ᆻ":{"c":[-0.3072,52.8575,0.8472,1.2211,0.819,"final",700,0.0196,1],"h":[-3.2532,52.8575,0.8472,1.2211,0.819,"final",700,0.0196,1],"v":[5.1148,51.7261,0.8596,1.2034,0.831,"final",700,0.018,1]},"ᆼ":{"c":[7.2836,52.8575,0.8472,1.2211,0.819,"final",700,0.0196,1],"h":[-3.2532,52.8575,0.8472,1.2211,0.819,"final",700,0.0196,1],"v":[5.1148,51.7261,0.8596,1.2034,0.831,"final",700,0.018,1]},"ᆽ":{"c":[2.946,52.8575,0.8472,1.2211,0.819,"final",700,0.0196,1],"h":[-4.3376,52.8575,0.8472,1.2211,0.819,"final",700,0.0196,1],"v":[5.1148,51.7261,0.8596,1.2034,0.831,"final",700,0.018,1]},"ᆾ":{"c":[2.946,54.8956,0.8472,1.2211,0.819,"final",700,0,0.8018],"h":[-4.3376,54.8956,0.8472,1.2211,0.819,"final",700,0,0.8018],"v":[5.1148,53.7642,0.8596,1.2034,0.831,"final",700,0,0.8254]},"ᆿ":{"c":[7.2836,52.8575,0.8472,1.2211,0.819,"final",700,0,0.75],"h":[-3.2532,52.8575,0.8472,1.2211,0.819,"final",700,0,0.75],"v":[5.1148,51.7261,0.8596,1.2034,0.831,"final",700,0,0.75]},"ᇀ":{"c":[6.1992,52.8575,0.8472,1.2211,0.819,"final",700,0,0.75],"h":[-4.3376,52.8575,0.8472,1.2211,0.819,"final",700,0,0.75],"v":[5.1148,51.7261,0.8596,1.2034,0.831,"final",700,0,0.75]},"ᇁ":{"c":[4.0304,52.8575,0.8472,1.2211,0.819,"final",700,0.0198,1],"h":[-3.7954,52.8575,0.8472,1.2211,0.819,"final",700,0.0198,1],"v":[5.1148,51.7261,0.8596,1.2034,0.831,"final",700,0.0181,1]},"ᇂ":{"c":[5.1148,54.2193,0.8783,1.1779,0.849,"final",700,0,1],"h":[-3.7954,54.2193,0.8783,1.1779,0.849,"final",700,0,1],"v":[5.1148,53.0879,0.8903,1.1619,0.8606,"final",700,0,1]}},"splits":{"whole":{"ᅪ":{"c":[0.6811,5.9224,0.8471,1.1207,0.8922,"medial",700,0.0182,1],"c0":[0.6811,5.9082,0.8568,1.108,0.9025,"medial",700,0.0171,1]},"ᅫ":{"c":[-0.3225,5.9224,0.9286,1.2286,0.8139,"medial",700,0.0092,1],"c0":[-0.3225,5.9082,0.9392,1.2147,0.8233,"medial",700,0.0081,1]},"ᅬ":{"c":[-5.3247,5.9224,0.8898,1.1774,0.8494,"medial",700,0.0136,1],"c0":[-5.3247,5.9082,0.9,1.164,0.8592,"medial",700,0.0124,1]},"ᅯ":{"c":[-3.2083,5.9224,0.8939,1.1826,0.8455,"medial",700,0.0129,1],"c0":[-3.2083,5.9082,0.9041,1.1693,0.8553,"medial",700,0.0118,1]},"ᅰ":{"c":[-3.0057,5.9224,0.9446,1.2498,0.8001,"medial",700,0,0.8522],"c0":[-3.0057,5.9082,0.9554,1.2357,0.8094,"medial",700,0,0.8522]},"ᅱ":{"c":[-3.3671,5.9224,0.8503,1.1249,0.8889,"medial",700,0.0181,1],"c0":[-3.3671,5.9082,0.86,1.1122,0.8991,"medial",700,0.0169,1]},"ᅴ":{"c":[-0.3591,4.5759,0.8761,1.0918,0.916,"medial",700,0.015,1],"c0":[-0.3591,4.5307,0.8862,1.0794,0.9264,"medial",700,0.0138,1]}},"head":{"고":{"c":[3.5339,0.5258,0.7037,0.7195,1.3899,"head",700,0.0405,1],"c0":[3.5339,0.4336,0.7115,0.7116,1.4053,"head",700,0.0391,1]},"구":{"c":[3.5339,3.0065,0.6352,0.7971,1.2546,"head",700,0.0532,1],"c0":[3.5339,2.9695,0.6423,0.7883,1.2684,"head",700,0.0517,1]},"그":{"c":[3.5339,0.634,0.6578,0.7697,1.2992,"head",700,0.0496,1],"c0":[3.5339,0.5215,0.6663,0.7599,1.3159,"head",700,0.0478,1]},"꼬":{"c":[3.3271,0.5258,0.7372,0.7537,1.3267,"head",700,0,1],"c0":[3.3271,0.4336,0.7454,0.7454,1.3414,"head",700,0,1]},"꾸":{"c":[3.3271,3.6958,0.6614,0.8401,1.1902,"head",700,0,1],"c0":[3.3271,3.6742,0.6687,0.8309,1.2035,"head",700,0,1]},"끄":{"c":[3.3271,0.634,0.6891,0.8063,1.2402,"head",700,0,1],"c0":[3.3271,0.5215,0.698,0.7961,1.2561,"head",700,0,1]},"노":{"c":[3.4012,1.4873,0.7146,0.7528,1.3284,"head",700,0.0383,1],"c0":[3.4012,1.4165,0.7225,0.7446,1.3432,"head",700,0.037,1]},"누":{"c":[3.4012,4.3685,0.6468,0.8317,1.2024,"head",700,0.0507,1],"c0":[3.4012,4.3618,0.654,0.8226,1.2157,"head",700,0.0492,1]},"느":{"c":[3.4012,2.2426,0.6629,0.8115,1.2324,"head",700,0.0482,1],"c0":[3.4012,2.1718,0.6715,0.8012,1.2481,"head",700,0.0465,1]},"도":{"c":[3.4383,1.7526,0.7024,0.7533,1.3276,"head",700,0.0404,1],"c0":[3.4383,1.6749,0.7103,0.7449,1.3424,"head",700,0.039,1]},"두":{"c":[3.4383,3.7181,0.649,0.8153,1.2266,"head",700,0.0502,1],"c0":[3.4383,3.6846,0.6563,0.8062,1.2402,"head",700,0.0487,1]},"드":{"c":[3.4383,0.836,0.6667,0.7937,1.2598,"head",700,0.0475,1],"c0":[3.4383,0.7179,0.6753,0.7836,1.2763,"head",700,0.0458,1]},"또":{"c":[3.4012,0.9153,0.7134,0.7541,1.3261,"head",700,0,1],"c0":[3.4012,0.8187,0.7214,0.7457,1.3409,"head",700,0,1]},"뚜":{"c":[3.4012,3.7181,0.6544,0.8221,1.2164,"head",700,0,1],"c0":[3.4012,3.6846,0.6617,0.813,1.2301,"head",700,0,1]},"뜨":{"c":[3.4012,0.0579,0.6773,0.7943,1.2589,"head",700,0,1],"c0":[3.4012,-0.0805,0.6861,0.7841,1.2752,"head",700,0,1]},"로":{"c":[3.4012,1.1114,0.7122,0.7554,1.3239,"head",700,0.013,0.7969],"c0":[3.4012,1.0066,0.7203,0.7469,1.3387,"head",700,0.0118,0.8437]},"루":{"c":[3.4012,3.7785,0.6541,0.8225,1.2157,"head",700,0.0214,0.7951],"c0":[3.4012,3.7343,0.6614,0.8134,1.2296,"head",700,0.0202,0.8419]},"르":{"c":[3.4012,1.6826,0.6666,0.807,1.2393,"head",700,0.0199,0.7969],"c0":[3.4012,1.5762,0.6754,0.7965,1.2553,"head",700,0.0185,0.8438]},"모":{"c":[3.4383,0.9153,0.7075,0.7479,1.3371,"head",700,0.0395,1],"c0":[3.4383,0.8187,0.7154,0.7396,1.3521,"head",700,0.0381,1]},"무":{"c":[3.4383,3.7494,0.6451,0.8202,1.2191,"head",700,0.0511,1],"c0":[3.4383,3.7166,0.6523,0.8112,1.2328,"head",700,0.0495,1]},"므":{"c":[3.4383,0.836,0.6667,0.7937,1.2598,"head",700,0.0475,1],"c0":[3.4383,0.7179,0.6753,0.7836,1.2763,"head",700,0.0458,1]},"보":{"c":[3.4754,1.9342,0.6955,0.7481,1.3366,"head",700,0.0204,0.8357],"c0":[3.4754,1.8481,0.7033,0.7398,1.3518,"head",700,0.0192,0.8852]},"부":{"c":[3.4754,4.4573,0.6356,0.8186,1.2216,"head",700,0.0303,0.8368],"c0":[3.4754,4.4285,0.6428,0.8094,1.2354,"head",700,0.029,0.8864]},"브":{"c":[3.4754,0.9398,0.6604,0.7879,1.2693,"head",700,0.0262,0.8351],"c0":[3.4754,0.8139,0.669,0.7777,1.2859,"head",700,0.0247,0.8846]},"뽀":{"c":[3.4012,1.1114,0.7122,0.7554,1.3239,"head",700,0,0.75],"c0":[3.4012,1.0066,0.7203,0.7469,1.3387,"head",700,0,0.75]},"뿌":{"c":[3.4012,3.8017,0.6501,0.8275,1.2086,"head",700,0,0.75],"c0":[3.4012,3.758,0.6575,0.8182,1.2222,"head",700,0,0.75]},"쁘":{"c":[3.4012,0.9398,0.6715,0.8012,1.2483,"head",700,0,0.75],"c0":[3.4012,0.8139,0.6803,0.7908,1.2646,"head",700,0,0.75]},"소":{"c":[3.3271,1.1114,0.7238,0.7677,1.3026,"head",700,0.0366,1],"c0":[3.3271,1.0066,0.732,0.7591,1.3173,"head",700,0.0352,1]},"수":{"c":[3.3271,4.4573,0.6568,0.846,1.1822,"head",700,0.0486,1],"c0":[3.3271,4.4285,0.6643,0.8364,1.1954,"head",700,0.0471,1]},"스":{"c":[3.3271,1.6826,0.6775,0.8202,1.2193,"head",700,0.0452,1],"c0":[3.3271,1.5762,0.6864,0.8095,1.2352,"head",700,0.0435,1]},"쏘":{"c":[0.8044,1.7526,0.7541,0.8088,1.2366,"head",700,0.0316,1],"c0":[0.8044,1.6749,0.7626,0.7997,1.2503,"head",700,0.0303,1]},"쑤":{"c":[0.8044,4.4134,0.6884,0.8859,1.1288,"head",700,0.0424,1],"c0":[0.8044,4.3956,0.6961,0.8761,1.1415,"head",700,0.041,1]},"쓰":{"c":[0.8044,1.5912,0.7104,0.8585,1.1649,"head",700,0.0391,1],"c0":[0.8044,1.4929,0.7197,0.8474,1.1799,"head",700,0.0375,1]},"오":{"c":[3.4754,1.88,0.7004,0.7429,1.3462,"head",700,0.0408,1],"c0":[3.4754,1.7927,0.7083,0.7346,1.3614,"head",700,0.0393,1]},"우":{"c":[3.4754,3.8017,0.6394,0.8137,1.2288,"head",700,0.0523,1],"c0":[3.4754,3.758,0.6466,0.8047,1.2428,"head",700,0.0507,1]},"으":{"c":[3.4754,0.9398,0.6604,0.7879,1.2693,"head",700,0.0487,1],"c0":[3.4754,0.8139,0.669,0.7777,1.2859,"head",700,0.047,1]},"조":{"c":[3.3271,-0.6068,0.7344,0.7566,1.3216,"head",700,0.0349,1],"c0":[3.3271,-0.7506,0.7427,0.7482,1.3365,"head",700,0.0336,1]},"주":{"c":[3.3271,2.4425,0.6688,0.8308,1.2035,"head",700,0.0462,1],"c0":[3.3271,2.3679,0.6763,0.8216,1.2172,"head",700,0.0447,1]},"즈":{"c":[3.3271,-0.6133,0.6927,0.8022,1.2468,"head",700,0.0425,1],"c0":[3.3271,-0.7801,0.7018,0.7918,1.263,"head",700,0.0408,1]},"쪼":{"c":[0.8044,0.2648,0.7638,0.7985,1.2523,"head",700,0.0301,1],"c0":[0.8044,0.1407,0.7724,0.7896,1.2665,"head",700,0.0288,1]},"쭈":{"c":[0.8044,2.4425,0.7006,0.8705,1.1488,"head",700,0.0402,1],"c0":[0.8044,2.3679,0.7085,0.8608,1.1619,"head",700,0.0387,1]},"쯔":{"c":[0.8044,0.1748,0.7203,0.8467,1.1811,"head",700,0.0374,1],"c0":[0.8044,0.0288,0.7297,0.8358,1.1966,"head",700,0.0358,1]},"초":{"c":[3.3271,1.8427,0.7193,0.7725,1.2944,"head",700,0.0148,0.8203],"c0":[3.3271,1.7071,0.7277,0.7636,1.3096,"head",700,0.0136,0.8601]},"추":{"c":[3.3271,3.3608,0.6634,0.8376,1.1937,"head",700,0.0231,0.8194],"c0":[3.3271,3.261,0.6711,0.828,1.2078,"head",700,0.0218,0.8591]},"츠":{"c":[3.3271,1.354,0.6752,0.8229,1.2152,"head",700,0.0219,0.8234],"c0":[3.3271,1.1998,0.6843,0.812,1.2315,"head",700,0.0204,0.8623]},"코":{"c":[3.4754,-0.7013,0.7159,0.7268,1.376,"head",700,0.0066,0.75],"c0":[3.4754,-0.8473,0.724,0.7186,1.3915,"head",700,0.0055,0.7867]},"쿠":{"c":[3.4754,2.4425,0.6471,0.804,1.2438,"head",700,0.0163,0.75],"c0":[3.4754,2.3679,0.6544,0.7951,1.2579,"head",700,0.0152,0.7885]},"크":{"c":[3.4754,-0.7108,0.6755,0.7702,1.2982,"head",700,0.0123,0.75],"c0":[3.4754,-0.8801,0.6843,0.7603,1.3152,"head",700,0.011,0.7877]},"토":{"c":[3.4383,1.7526,0.7024,0.7533,1.3276,"head",700,0.0086,0.7516],"c0":[3.4383,1.6749,0.7103,0.7449,1.3424,"head",700,0.0075,0.7966]},"투":{"c":[3.4383,3.7181,0.649,0.8153,1.2266,"head",700,0.016,0.75],"c0":[3.4383,3.6846,0.6563,0.8062,1.2402,"head",700,0.0149,0.7947]},"트":{"c":[3.4383,1.6597,0.6569,0.8055,1.2416,"head",700,0.0153,0.7516],"c0":[3.4383,1.5631,0.6655,0.7951,1.2575,"head",700,0.0139,0.7965]},"포":{"c":[3.3642,0.7135,0.7205,0.7589,1.3175,"head",700,0.027,0.9175],"c0":[3.3642,0.6254,0.7285,0.7506,1.3321,"head",700,0.0257,0.9176]},"푸":{"c":[3.3642,4.3685,0.6521,0.8385,1.1926,"head",700,0.0383,0.9175],"c0":[3.3642,4.3618,0.6594,0.8293,1.2057,"head",700,0.037,0.9176]},"프":{"c":[3.3642,1.4971,0.6733,0.8121,1.2314,"head",700,0.0351,0.9175],"c0":[3.3642,1.407,0.682,0.8018,1.2472,"head",700,0.0335,0.9176]},"호":{"c":[3.4012,1.6983,0.704,0.7642,1.3086,"head",700,0.0126,1],"c0":[3.4012,1.5708,0.7122,0.7554,1.3237,"head",700,0.0114,1]},"후":{"c":[3.4012,3.9514,0.6493,0.8285,1.2068,"head",700,0.0207,1],"c0":[3.4012,3.8765,0.6568,0.8191,1.2209,"head",700,0.0195,1]},"흐":{"c":[3.4012,1.9689,0.6604,0.8146,1.2274,"head",700,0.0197,1],"c0":[3.4012,1.8407,0.6692,0.8039,1.2439,"head",700,0.0183,1]}},"coda":{"ᆪ":{"c":[[-7.0371,51.439,0.7511,1.0077,0.9924,"final",700,0.0345,1],[36.6594,53.7686,0.6216,0.9347,1.0699,"final",700,0.0603,1]],"h":[[-8.0854,51.439,0.7511,1.0077,0.9924,"final",700,0.0345,1],[35.6111,53.7686,0.6216,0.9347,1.0699,"final",700,0.0603,1]],"v":[[-7.0372,50.2762,0.7617,0.9937,1.0065,"final",700,0.0327,1],[36.5849,52.7417,0.6307,0.9243,1.0818,"final",700,0.0581,1]]},"ᆬ":{"c":[[5.1693,52.0521,0.6591,0.9275,1.0781,"final",700,0.0525,1],[40.1577,52.7923,0.6259,0.8966,1.1154,"final",700,0.0595,1]],"h":[[-1.0817,52.0521,0.6591,0.9275,1.0781,"final",700,0.0525,1],[33.9067,52.7923,0.6259,0.8966,1.1154,"final",700,0.0595,1]],"v":[[-0.6117,50.9268,0.668,0.9151,1.0929,"final",700,0.0505,1],[34.3758,51.6771,0.6345,0.8845,1.1307,"final",700,0.0574,1]]},"ᆭ":{"c":[[6.3455,54.777,0.6454,0.845,1.1834,"final",700,0.0556,1],[43.99,54.8967,0.6201,0.8491,1.1776,"final",700,0.0315,1]],"h":[[0.0945,54.777,0.6454,0.845,1.1834,"final",700,0.0556,1],[37.739,54.8967,0.6201,0.8491,1.1776,"final",700,0.0315,1]],"v":[[0.5643,53.7585,0.6532,0.8348,1.1979,"final",700,0.0538,1],[38.2072,53.8344,0.628,0.8384,1.1927,"final",700,0.03,1]]},"ᆰ":{"c":[[5.379,53.2182,0.6172,0.9204,1.0865,"final",700,0.0228,0.75],[39.6874,50.8446,0.6879,0.923,1.0836,"final",700,0.0463,1]],"h":[[-0.2939,53.2182,0.6172,0.9204,1.0865,"final",700,0.0228,0.75],[34.0145,50.8446,0.6879,0.923,1.0836,"final",700,0.0463,1]],"v":[[-0.3337,52.1087,0.6236,0.9044,1.1058,"final",700,0.0217,0.75],[34.225,49.6648,0.6952,0.9067,1.1028,"final",700,0.0449,1]]},"ᆱ":{"c":[[5.4846,52.7719,0.6268,0.8963,1.1159,"final",700,0.0224,0.7585],[40.3372,51.7164,0.6516,0.8935,1.1191,"final",700,0.0537,1]],"h":[[-0.1883,52.7719,0.6268,0.8963,1.1159,"final",700,0.0224,0.7585],[34.6643,51.7164,0.6516,0.8935,1.1191,"final",700,0.0537,1]],"v":[[-0.2245,51.6471,0.6333,0.8803,1.1359,"final",700,0.0212,0.789],[34.8906,50.5615,0.6583,0.8776,1.1393,"final",700,0.0522,1]]},"ᆲ":{"c":[[5.4311,53.5683,0.6221,0.9082,1.1012,"final",700,0.0219,0.75],[39.8942,52.5462,0.6525,0.914,1.0942,"final",700,0.0268,0.8191]],"h":[[-0.2418,53.5683,0.6221,0.9082,1.1012,"final",700,0.0219,0.75],[34.2212,52.5462,0.6525,0.914,1.0942,"final",700,0.0268,0.8191]],"v":[[-0.2802,52.4755,0.6285,0.8923,1.1208,"final",700,0.0208,0.7661],[34.439,51.4149,0.6593,0.8979,1.1138,"final",700,0.0255,0.8521]]},"ᆳ":{"c":[[-1.8039,52.7706,0.6752,0.9651,1.036,"final",700,0.0141,0.7586],[38.306,52.9261,0.6224,0.9043,1.1059,"final",700,0.0601,1]],"h":[[-4.5864,52.7706,0.6752,0.9651,1.036,"final",700,0.0141,0.7586],[35.5235,52.9261,0.6224,0.9043,1.1059,"final",700,0.0601,1]],"v":[[-1.804,51.6483,0.6846,0.9519,1.0507,"final",700,0.0127,0.7889],[38.2408,51.8708,0.6315,0.8941,1.1185,"final",700,0.0579,1]]},"ᆴ":{"c":[[5.4846,52.7719,0.6268,0.8963,1.1159,"final",700,0.0224,0.7585],[40.3372,51.7164,0.6516,0.8935,1.1191,"final",700,0.0181,0.7585]],"h":[[-0.1883,52.7719,0.6268,0.8963,1.1159,"final",700,0.0224,0.7585],[34.6643,51.7164,0.6516,0.8935,1.1191,"final",700,0.0181,0.7585]],"v":[[-0.2245,51.6471,0.6333,0.8803,1.1359,"final",700,0.0212,0.789],[34.8906,50.5615,0.6583,0.8776,1.1393,"final",700,0.017,0.7891]]},"ᆵ":{"c":[[5.2422,52.7719,0.6348,0.9077,1.1018,"final",700,0.0209,0.7585],[41.8149,50.8506,0.6386,0.8572,1.1667,"final",700,0.0192,0.75]],"h":[[-0.4307,52.7719,0.6348,0.9077,1.1018,"final",700,0.0209,0.7585],[36.142,50.8506,0.6386,0.8572,1.1667,"final",700,0.0192,0.75]],"v":[[-0.5388,51.6471,0.6438,0.895,1.1174,"final",700,0.0193,0.7891],[36.0329,49.671,0.6477,0.8452,1.1831,"final",700,0.0176,0.75]]},"ᆶ":{"c":[[1.528,56.5934,0.6427,0.9194,1.0876,"final",700,0.0194,0.7578],[39.8435,54.8967,0.6512,0.8918,1.1214,"final",700,0.0257,1]],"h":[[-2.4106,56.5934,0.6427,0.9194,1.0876,"final",700,0.0194,0.7578],[35.9048,54.8967,0.6512,0.8918,1.1214,"final",700,0.0257,1]],"v":[[-1.8791,55.6154,0.6485,0.9055,1.1043,"final",700,0.0184,0.7841],[36.6492,53.8344,0.6575,0.8777,1.1392,"final",700,0.0246,1]]},"ᆹ":{"c":[[-4.4485,53.1359,0.7054,0.9879,1.0123,"final",700,0.0178,0.8193],[37.7192,52.8937,0.6268,0.9093,1.0996,"final",700,0.059,1]],"h":[[-6.6529,53.1359,0.7054,0.9879,1.0123,"final",700,0.0178,0.8193],[35.5148,52.8937,0.6268,0.9093,1.0996,"final",700,0.059,1]],"v":[[-3.2924,52.0309,0.7153,0.9742,1.0265,"final",700,0.0163,0.852],[38.8089,51.8381,0.6359,0.8991,1.1122,"final",700,0.0569,1]]}}}},"sebul-fixed-v1":{"revision":"4","accepts":["1","2","3"],"model":"fixed-three","match":["jamo","role"],"occurrence":false,"cell":{"width":0.9169,"height":1.2037,"gap":0,"space":0.32},"depth":{"vowel":"split","coda":"whole"},"draw":{"initial":"bar"},"stroke":0.1,"stamps":{"ᄀ":[-2.3317,-5.8325,0.6938,0.9443,1.0589,"initial",700,0.0534,1],"ᄁ":[-2.3317,-5.8325,0.6938,0.9443,1.0589,"initial",700,0,1],"ᄂ":[-2.3317,-5.8325,0.6938,0.9443,1.0589,"initial",700,0.0534,1],"ᄃ":[-2.3317,-5.8325,0.6938,0.9443,1.0589,"initial",700,0.0529,1],"ᄄ":[-2.3317,-5.8325,0.6938,0.9443,1.0589,"initial",700,0,1],"ᄅ":[-2.3317,-5.8325,0.6938,0.9443,1.0589,"initial",700,0.0252,0.8125],"ᄆ":[-2.3317,-5.8325,0.6938,0.9443,1.0589,"initial",700,0.0529,1],"ᄇ":[-2.3317,-5.8325,0.6938,0.9443,1.0589,"initial",700,0.0312,0.8527],"ᄈ":[-2.3317,-5.8325,0.6938,0.9443,1.0589,"initial",700,0,0.725],"ᄉ":[-2.3317,-5.8325,0.6938,0.9443,1.0589,"initial",700,0.0525,1],"ᄊ":[-2.3317,-5.8325,0.6938,0.9443,1.0589,"initial",700,0.0527,1],"ᄋ":[-2.3317,-5.8325,0.6938,0.9443,1.0589,"initial",700,0.0527,1],"ᄌ":[-2.3317,-5.8325,0.6938,0.9443,1.0589,"initial",700,0.0527,1],"ᄍ":[-2.3317,-5.8325,0.6938,0.9443,1.0589,"initial",700,0.0525,1],"ᄎ":[-2.3317,-5.8325,0.6938,0.9443,1.0589,"initial",700,0.0298,0.8489],"ᄏ":[-2.3317,-5.8325,0.6938,0.9443,1.0589,"initial",700,0.0174,0.7579],"ᄐ":[-2.3317,-5.8325,0.6938,0.9443,1.0589,"initial",700,0.0187,0.7665],"ᄑ":[-2.3317,-5.8325,0.6938,0.9443,1.0589,"initial",700,0.03,0.8426],"ᄒ":[-2.3317,-5.8325,0.6938,0.9443,1.0589,"initial",700,0.0257,1],"ᅡ":[21.9417,5.1223,0.8141,1.0529,0.9498,"medial",700,0.0213,1],"ᅢ":[22.5649,5.1223,0.9092,1.1757,0.8505,"medial",700,0,1],"ᅣ":[25.681,5.1223,0.8141,1.0529,0.9498,"medial",700,0.0213,1],"ᅤ":[22.5649,5.1223,0.9092,1.1757,0.8505,"medial",700,0,1],"ᅥ":[31.1342,5.1223,0.8141,1.0529,0.9498,"medial",700,0.0213,1],"ᅦ":[34.6709,5.1223,0.8342,1.0789,0.9269,"medial",700,0.0135,1],"ᅧ":[31.1342,5.1223,0.8141,1.0529,0.9498,"medial",700,0.0213,1],"ᅨ":[35.1737,5.1223,0.824,1.0656,0.9384,"medial",700,0.0159,0.9978],"ᅩ":[2.2846,29.1023,0.7287,1.2333,0.8109,"medial",700,0.0698,1],"ᅪ":[[3.9965,29.1023,0.547,0.9256,1.0803,"medial",700,0.0697,1],[21.9417,5.1223,0.8141,1.0529,0.9498,"medial",700,0.0213,1]],"ᅫ":[[3.9965,29.1023,0.547,0.9256,1.0803,"medial",700,0.0697,1],[22.5649,5.1223,0.9092,1.1757,0.8505,"medial",700,0,1]],"ᅬ":[[3.9965,29.1023,0.547,0.9256,1.0803,"medial",700,0.0697,1],[21.4753,5.1296,0.9775,1.023,0.782,"medial",700,0,1]],"ᅭ":[1.2416,29.5505,0.7173,1.269,0.788,"medial",700,0.0765,1],"ᅮ":[1.2416,19.2839,0.7334,1.2411,0.8057,"medial",700,0.0698,1],"ᅯ":[[3.4088,19.2839,0.5505,0.9316,1.0734,"medial",700,0.0697,1],[31.1342,5.1223,0.8141,1.0529,0.9498,"medial",700,0.0213,1]],"ᅰ":[[3.4088,19.2839,0.5505,0.9316,1.0734,"medial",700,0.0697,1],[34.6709,5.1223,0.8342,1.0789,0.9269,"medial",700,0.0135,1]],"ᅱ":[[3.4088,19.2839,0.5505,0.9316,1.0734,"medial",700,0.0697,1],[21.4753,5.1296,0.9775,1.023,0.782,"medial",700,0,1]],"ᅲ":[2.2846,20.2112,0.7206,1.2472,0.8018,"medial",700,0.0731,1],"ᅳ":[2.2846,-9.1285,1.1331,0.7932,1.0086,"medial",700,0,1],"ᅴ":[[3.9965,-9.1297,0.8505,0.5953,1.3437,"medial",700,0,1],[21.4753,5.1296,0.9775,1.023,0.782,"medial",700,0,1]],"ᅵ":[21.4753,5.1296,0.9775,1.023,0.782,"medial",700,0,1],"ᆨ":[-6.0361,55.0187,0.7808,1.2145,0.8233,"final",700,0.0562,1],"ᆩ":[-6.0361,55.0187,0.7808,1.2145,0.8233,"final",700,0.012,1],"ᆪ":[-5.9841,54.262,0.816,1.2435,0.8042,"final",700,0.0529,1],"ᆫ":[-6.0361,55.0187,0.7808,1.2145,0.8233,"final",700,0.0562,1],"ᆬ":[-5.9841,54.262,0.816,1.2435,0.8042,"final",700,0.0524,1],"ᆭ":[-5.9841,53.4652,0.8748,1.1599,0.8621,"final",700,0,1],"ᆮ":[-6.0361,55.0187,0.7808,1.2145,0.8233,"final",700,0.0557,1],"ᆯ":[-6.0361,55.0187,0.7808,1.2145,0.8233,"final",700,0.0182,0.75],"ᆰ":[-5.9841,54.262,0.816,1.2435,0.8042,"final",700,0,0.7308],"ᆱ":[-5.9841,54.262,0.816,1.2435,0.8042,"final",700,0.0161,0.75],"ᆲ":[-5.9841,54.262,0.816,1.2435,0.8042,"final",700,0.0161,0.75],"ᆳ":[-5.9841,54.262,0.816,1.2435,0.8042,"final",700,0.016,0.75],"ᆴ":[-5.9841,54.262,0.816,1.2435,0.8042,"final",700,0.0161,0.75],"ᆵ":[-5.9841,54.262,0.816,1.2435,0.8042,"final",700,0,0.75],"ᆶ":[-5.9841,53.4652,0.8748,1.1599,0.8621,"final",700,0,0.75],"ᆷ":[-6.0361,55.0187,0.7808,1.2145,0.8233,"final",700,0.0557,1],"ᆸ":[-6.0361,55.0187,0.7808,1.2145,0.8233,"final",700,0.0183,0.75],"ᆹ":[-5.9841,54.262,0.816,1.2435,0.8042,"final",700,0.016,0.75],"ᆺ":[-6.0361,55.0187,0.7808,1.2145,0.8233,"final",700,0.0552,1],"ᆻ":[-6.0361,55.0187,0.7808,1.2145,0.8233,"final",700,0.0555,1],"ᆼ":[-6.0361,55.0187,0.7808,1.2145,0.8233,"final",700,0.0555,1],"ᆽ":[-6.0361,55.0187,0.7808,1.2145,0.8233,"final",700,0.0555,1],"ᆾ":[-6.0361,57.0956,0.7808,1.2145,0.8233,"final",700,0.0178,0.75],"ᆿ":[-6.0361,55.0187,0.7808,1.2145,0.8233,"final",700,0.0183,0.75],"ᇀ":[-6.0361,55.0187,0.7808,1.2145,0.8233,"final",700,0.0184,0.75],"ᇁ":[-6.0361,55.0187,0.7808,1.2145,0.8233,"final",700,0.0559,1],"ᇂ":[-6.0361,56.2341,0.8192,1.1576,0.8638,"final",700,0.013,1]},"splits":{"whole":{"ᅪ":[1.3044,5.1223,0.8336,1.0781,0.9276,"medial",700,0.0282,1],"ᅫ":[0.2913,5.1223,0.9158,1.1842,0.8444,"medial",700,0.0286,1],"ᅬ":[-4.5279,5.1223,0.8723,1.1282,0.8865,"medial",700,0.0291,1],"ᅯ":[-2.5197,5.1223,0.8793,1.1373,0.8794,"medial",700,0.0287,1],"ᅰ":[-2.3834,5.1223,0.9327,1.2062,0.8291,"medial",700,0.0114,0.8522],"ᅱ":[-2.6146,5.1223,0.8336,1.0779,0.9276,"medial",700,0.0287,1],"ᅴ":[0.3254,3.7185,0.8589,1.0462,0.9559,"medial",700,0.0219,1]},"head":{"고":[3.9965,0.4367,0.7063,0.7169,1.395,"head",700,0.04,1],"구":[3.9965,2.9834,0.6376,0.7941,1.2592,"head",700,0.0527,1],"그":[3.9965,0.5401,0.6607,0.7664,1.3047,"head",700,0.049,1],"꼬":[3.9241,0.4367,0.7178,0.7285,1.3727,"head",700,0,1],"꾸":[3.9241,3.6911,0.644,0.812,1.2315,"head",700,0,1],"끄":[3.9241,0.5401,0.6714,0.7788,1.2839,"head",700,0,1],"노":[3.9965,1.4238,0.6959,0.7276,1.3742,"head",700,0.0418,1],"누":[3.9965,4.3817,0.6298,0.804,1.244,"head",700,0.0544,1],"느":[3.9965,2.1935,0.6459,0.7839,1.2757,"head",700,0.0518,1],"도":[3.9965,1.6919,0.6897,0.7341,1.3622,"head",700,0.0428,1],"두":[3.9965,3.7098,0.6372,0.7946,1.2587,"head",700,0.0527,1],"드":[3.9965,0.744,0.655,0.773,1.2935,"head",700,0.05,1],"또":[3.9965,0.8321,0.6947,0.7288,1.372,"head",700,0,1],"뚜":[3.9965,3.7098,0.6372,0.7946,1.2587,"head",700,0,1],"뜨":[3.9965,-0.0559,0.6599,0.7673,1.3033,"head",700,0,1],"로":[3.9965,1.0292,0.6936,0.73,1.3697,"head",700,0.0177,0.8125],"루":[3.9965,3.7678,0.6369,0.795,1.258,"head",700,0.0264,0.8107],"르":[3.9965,1.6107,0.6496,0.7794,1.2828,"head",700,0.0249,0.8125],"모":[3.9965,0.8321,0.6947,0.7288,1.372,"head",700,0.0419,1],"무":[3.9965,3.7419,0.6334,0.7994,1.251,"head",700,0.0536,1],"므":[3.9965,0.744,0.655,0.773,1.2935,"head",700,0.05,1],"보":[3.9965,1.874,0.6886,0.7353,1.3602,"head",700,0.0236,0.8522],"부":[3.9965,4.4647,0.6294,0.8045,1.243,"head",700,0.0338,0.8533],"브":[3.9965,0.8471,0.6543,0.7738,1.2924,"head",700,0.0295,0.8516],"뽀":[3.9965,1.0292,0.6936,0.73,1.3697,"head",700,0,0.7203],"뿌":[3.9965,3.7915,0.6331,0.7998,1.2505,"head",700,0,0.7204],"쁘":[3.9965,0.8471,0.6543,0.7738,1.2924,"head",700,0,0.7203],"소":[3.9241,1.0292,0.7048,0.7419,1.3479,"head",700,0.04,1],"수":[3.9241,4.4647,0.6396,0.8176,1.2232,"head",700,0.0522,1],"스":[3.9241,1.6107,0.6601,0.7922,1.2624,"head",700,0.0487,1],"쏘":[1.6029,1.6919,0.7332,0.7805,1.2814,"head",700,0.035,1],"쑤":[1.6029,4.4237,0.6693,0.855,1.1698,"head",700,0.0461,1],"쓰":[1.6029,1.5203,0.6912,0.8279,1.2077,"head",700,0.0426,1],"오":[3.9965,1.8184,0.6936,0.73,1.3697,"head",700,0.042,1],"우":[3.9965,3.7915,0.6331,0.7998,1.2505,"head",700,0.0536,1],"으":[3.9965,0.8471,0.6543,0.7738,1.2924,"head",700,0.05,1],"조":[3.9241,-0.735,0.7151,0.7312,1.3676,"head",700,0.0383,1],"주":[3.9241,2.3959,0.6512,0.803,1.2454,"head",700,0.0498,1],"즈":[3.9241,-0.7495,0.675,0.7747,1.2907,"head",700,0.046,1],"쪼":[1.6029,0.1598,0.7426,0.7706,1.2978,"head",700,0.0335,1],"쭈":[1.6029,2.3959,0.6812,0.84,1.1905,"head",700,0.0438,1],"쯔":[1.6029,0.0607,0.7008,0.8166,1.2246,"head",700,0.0409,1],"초":[3.9241,1.764,0.7005,0.7465,1.3396,"head",700,0.0192,0.8336],"추":[3.9241,3.3232,0.646,0.8095,1.2355,"head",700,0.0279,0.8327],"츠":[3.9241,1.2597,0.658,0.7947,1.2582,"head",700,0.0265,0.8364],"코":[3.9965,-0.8321,0.7089,0.7142,1.4001,"head",700,0.0084,0.7573],"쿠":[3.9965,2.3959,0.6408,0.7902,1.2656,"head",700,0.0186,0.7591],"크":[3.9965,-0.8497,0.6693,0.7565,1.3217,"head",700,0.0144,0.7583],"토":[3.9965,1.6919,0.6897,0.7341,1.3622,"head",700,0.0123,0.7666],"투":[3.9965,3.7098,0.6372,0.7946,1.2587,"head",700,0.02,0.7649],"트":[3.9965,1.5907,0.6454,0.7845,1.2747,"head",700,0.0192,0.7666],"포":[3.9603,0.6293,0.7015,0.7336,1.3633,"head",700,0.0205,0.8432],"푸":[3.9603,4.3817,0.635,0.8104,1.2339,"head",700,0.0313,0.8431],"프":[3.9603,1.4273,0.656,0.7845,1.2748,"head",700,0.0281,0.8432],"호":[3.9965,1.6195,0.6856,0.7385,1.3542,"head",700,0.0169,1],"후":[3.9965,3.9335,0.6323,0.8008,1.2489,"head",700,0.0254,1],"흐":[3.9965,1.8951,0.6435,0.7868,1.271,"head",700,0.0243,1]},"coda":{"ᆪ":[[-2.727,54.0076,0.6207,0.9254,1.0807,"final",700,0.0741,1],[31.9184,55.8191,0.5979,0.9857,1.0146,"final",700,0.0687,1]],"ᆬ":[[2.6991,54.498,0.559,0.8706,1.1488,"final",700,0.1045,1],[26.2933,54.8702,0.6299,0.9844,1.0158,"final",700,0.0609,1]],"ᆭ":[[4.579,56.6687,0.526,0.7325,1.3654,"final",700,0.1568,1],[29.9432,56.8996,0.6361,0.9295,1.0758,"final",700,0.0294,1]],"ᆰ":[[-0.0751,55.63,0.6084,1.007,0.9929,"final",700,0.0254,0.75],[39.5196,53.4624,0.5867,0.8746,1.1434,"final",700,0.0942,1]],"ᆱ":[[0.9015,55.23,0.5919,0.9405,1.0634,"final",700,0.0354,0.75],[35.9978,54.262,0.5855,0.8921,1.1208,"final",700,0.0901,1]],"ᆲ":[[1.1211,55.9269,0.5795,0.9389,1.0649,"final",700,0.0384,0.75],[34.7307,55.023,0.5924,0.9218,1.0847,"final",700,0.0381,0.75]],"ᆳ":[[0.9935,55.2195,0.5895,0.9354,1.0689,"final",700,0.0366,0.75],[35.0067,55.1252,0.5894,0.9426,1.0611,"final",700,0.0785,1]],"ᆴ":[[1.0262,55.23,0.5881,0.9344,1.0703,"final",700,0.0371,0.75],[35.4166,54.262,0.5896,0.8985,1.113,"final",700,0.0423,0.75]],"ᆵ":[[1.9762,55.23,0.5582,0.887,1.1276,"final",700,0.0514,0.75],[33.443,53.468,0.6017,0.8973,1.1143,"final",700,0.0399,0.75]],"ᆶ":[[0.4213,58.4191,0.5851,0.8901,1.1235,"final",700,0.0443,0.75],[33.7427,56.8996,0.6253,0.9136,1.0944,"final",700,0.0336,1]],"ᆹ":[[0.1992,55.5302,0.6012,0.9345,1.0699,"final",700,0.0344,0.75],[34.5812,55.0423,0.5999,0.9555,1.0465,"final",700,0.0732,1]]}}},"square-context-v1":{"revision":"1","accepts":[],"model":"adaptive-square","match":["jamo","role","vowelLayout","hasFinal"],"occurrence":true}};
  var LAYOUT_DEFAULT = "sebul-cases-v1";
  /* END GENERATED layouts */

  /* 배치 프로파일(ADR-026·028, 설계 v1.2 §10) — 세벌 고정(fixed-three, 직결식)은 같은 역할의 같은 자모를 어느 음절에서든 같은
   * 도장(자리·크기·그림 문맥)으로 찍는다. 짜임 고정(case-fixed, 세벌식)은 짜임(모음 모양 × 받침)마다 한 도장이다. 둘 다 받침 자리는
   * 늘 비워 두고, 합자 모음은 고정 조각 둘(ㅘ = ㅗ 조각 + ㅏ 조각), 겹받침은 통짜로 그린다(머리 음절 없음). 네모 문맥
   * (adaptive-square)은 글꼴 CSS의 짜임별 slot 배치를 그대로 쓴다. 배치는 디자인이 고르거나 글꼴 CSS가 밝힌다(--fy-font-layout,
   * 페이지 변수는 두지 않는다). 둘 다 없으면 글꼴을 밝히지 않은 바탕 요소만 기본 배치(세벌식)를 쓴다. 글꼴을 밝힌 바탕 요소, 배치를
   * 적지 않은 이전 디자인, --fy-design: legacy는 지금 배치를 지킨다 — 이름이 sebul이라고 다시 분류하지 않는다(설계 v1.2 L16·L25). */
  function fixedLayout(meta) {
    var profile = meta && meta.layout ? LAYOUT_PROFILES[meta.layout] : null;
    return profile && STAMPED_MODELS[profile.model] ? profile : null;
  }

  /* 도장 표를 갖는 배치 — 세벌 고정(fixed-three, 직결식)과 짜임 고정(case-fixed, 세벌식 — ADR-028: 짜임마다 한 도장) */
  var STAMPED_MODELS = { "fixed-three": true, "case-fixed": true };
  var CASE_VOWELS = { right: "v", bottom: "h", "split-right": "c" };
  var CASE_FINALS = { none: "0", single: "1", double: "2" };

  /* 자모 노드가 든 음절의 짜임 열쇠 — 모음 모양(v 세로·h 가로·c 합자) + 받침(0·1·2). 글자 칸의 data-jung-layout·data-jong-layout */
  function layoutCase(node) {
    var frame = typeof node.closest === "function" ? node.closest("[data-jung-layout]") : null;
    return frame ? caseKey(frame.getAttribute("data-jung-layout"), frame.getAttribute("data-jong-layout")) : "";
  }

  /* 짜임 열쇠 — 모음 모양(data-jung-layout → v·h·c)과 받침 수(data-jong-layout → 0·1·2) */
  function caseKey(jung, jong) {
    return (CASE_VOWELS[jung] || "") + (CASE_FINALS[jong] || "0");
  }

  /* 도장 표의 값 — 세벌 고정은 도장(합자 모음은 조각 둘) 그대로, 짜임 고정은 { 짜임: 도장 }에서 짜임 열쇠, 없으면 모음 모양 열쇠 */
  function caseStamp(entry, key) {
    if (!entry || Array.isArray(entry)) {
      return entry || null;
    }
    return entry[key] || entry[key.charAt(0)] || null;
  }

  /* 역할은 앞뒤에 공백을 덧붙이지 않고 part의 양 끝과 띄어 쓴 자리를 검사한다. */
  var STAMP_HEAD = /(?:^| )head(?: |$)/;
  var STAMP_CLUSTER = /(?:^| )cluster(?: |$)/;
  var STAMP_MEDIAL_TAIL = /(?:^| )jungseong-tail(?: |$)/;
  var STAMP_CODA = /(?:^| )jongseong(?: |$)/;
  var STAMP_CODA_RIGHT = /(?:^| )jongseong-right(?: |$)/;

  /* 자모 노드의 모양 값(도장) — 고정 글꼴 모양(세벌식·직결식)의 표에서 찾는다. 값은 조합용 자모(역할이 들어 있다) 하나와 글자
   * 칸의 짜임으로 정해지고 이웃 자모를 보지 않는다. 합자 모음의 조각은 그 합자 모음의 조각 값(ㅘ면 ㅗ 조각·ㅏ 조각)이다 — 조각
   * 글자만 보면 홑모음 ㅗ와 구별되지 않는다. 노드에 적지 않는다 — 그리는 값은 코어 CSS의 모양 값 규칙(@layer font-kku.shape,
   * 같은 정본에서 생성)이 주고(ADR-030 §2), 런타임은 그림 문맥·기기 글꼴 맞춤·밀도 굵기 계수의 셈에만 이 표를 읽는다. */
  function shapeStampFor(node, profile) {
    var key = profile.model === "case-fixed" ? layoutCase(node) : "";
    var part = node.getAttribute("part") || "";
    var splits = profile.splits || {};
    /* 새 나누기(ADR-030 §4): 머리 음절 노드는 완성형 머리 글자의 값, 머리 옆 모음은 그 합자 모음의 오른쪽 조각, 겹받침 낱자는
     * 그 겹받침의 왼쪽·오른쪽 낱자 값, 통짜 모음 노드는 합자 모음 하나의 값 */
    if (STAMP_HEAD.test(part)) {
      return caseStamp(splits.head && splits.head[node.getAttribute("data-jamo")], key);
    }
    var parent = node.parentNode;
    var inCluster = Boolean(parent) && STAMP_CLUSTER.test(parent.getAttribute("part") || "");
    if (inCluster || STAMP_MEDIAL_TAIL.test(part)) {
      var glyph = node.closest('[part~="glyph"]');
      var code = glyph ? glyph.getAttribute("data-source").charCodeAt(0) - HANGUL_BASE : -1;
      if (code < 0) {
        return null;
      }
      if (STAMP_CODA.test(part)) {
        var pair = caseStamp(splits.coda && splits.coda[HANGUL_TABLES.jongseong[code % 28]], key);
        return pair ? pair[STAMP_CODA_RIGHT.test(part) ? 1 : 0] || null : null;
      }
      var pieces = caseStamp(profile.stamps[HANGUL_TABLES.jungseong[Math.floor((code % 588) / 28)]], key);
      if (!pieces || !Array.isArray(pieces[0])) {
        return null;
      }
      return inCluster ? pieces[Array.prototype.indexOf.call(parent.children, node)] || null : pieces[1];
    }
    var jamo = node.getAttribute("data-jamo");
    var stamp = caseStamp(profile.stamps[jamo], key);
    return stamp && Array.isArray(stamp[0]) ? caseStamp(splits.whole && splits.whole[jamo], key) : stamp;
  }

  var SHAPE_NODES = '[part~="choseong"], [part~="jungseong"], [part~="jongseong"], [part~="head"]';

  /* 고정 글꼴 모양이 정한 그림 문맥(직결식 초성 bar, 세벌식 받침 sebeol)을 자모 노드에 적는다 — 뼈대 고르기(skeletonFor)가 읽는다 */
  function markShapeDraw(root, profile) {
    Array.prototype.forEach.call(root.querySelectorAll(SHAPE_NODES), function (node) {
      var stamp = shapeStampFor(node, profile);
      if (stamp && profile.draw[stamp[5]]) {
        node.setAttribute("data-fy-draw", profile.draw[stamp[5]]);
      }
    });
  }

  /* 배치 도장은 읽기 전용이다. 공개할 때도 그릴 때도 같은 표를 읽는다. */
  deepFreeze(LAYOUT_PROFILES);

  /* FontKku.layoutStability(host) — 세벌 고정이 그려진 결과에서도 지켜지는가(설계 v1.2 L22). 런타임은 역할·자모마다 도장 하나를
   * 적지만, 페이지 CSS가 문맥 선택자(예: [data-layout-key^="bottom"] …)나 !important로 자모 노드를 옮기면 같은 역할·자모가 음절마다
   * 다른 자리에 그려진다. 바탕 요소 안의 도장 노드를 역할·자모(합자 모음 조각은 그 합자 모음과 조각 차례)로 묶어 계산된 자리·크기·
   * 변환이 모두 같은지 본다 — 다르면 stable false와 어긋난 열쇠를 돌려준다. 세벌 고정이 아니면 stable은 null(검사할 약속이 없다). */
  function layoutStability(host) {
    var state = STATE.get(host);
    var meta = state && state.options.fontMeta;
    var profile = fixedLayout(meta);
    if (!profile) {
      return { layout: meta && meta.layout ? meta.layout : null, stable: null, keys: 0, nodes: 0, drifted: [] };
    }
    var view = host.ownerDocument && host.ownerDocument.defaultView;
    var seen = Object.create(null);
    var drifted = [];
    var nodes = 0;
    Array.prototype.forEach.call(host.querySelectorAll(SHAPE_NODES), function (node) {
      var stamp = shapeStampFor(node, profile);
      if (!stamp) {
        return;
      }
      var parent = node.parentNode;
      /* 짜임 고정은 짜임마다 한 도장 — 열쇠에 짜임을 더한다 */
      var key = stamp[5] + " " + node.getAttribute("data-jamo") +
        (profile.model === "case-fixed" ? " " + layoutCase(node) : "");
      var part = " " + (node.getAttribute("part") || "") + " ";
      var inCluster = Boolean(parent) && / cluster /.test(" " + (parent.getAttribute("part") || "") + " ");
      /* 합자 모음 조각·머리 옆 모음은 그 합자 모음, 겹받침 낱자는 그 겹받침까지 열쇠에 넣는다(ㄺ의 ㄹ과 ㄼ의 ㄹ은 자리가 다르다) */
      if (inCluster || / jungseong-tail /.test(part)) {
        var glyph = node.closest('[part~="glyph"]');
        var code = glyph ? glyph.getAttribute("data-source").charCodeAt(0) - HANGUL_BASE : -1;
        var jong = / jongseong /.test(part);
        key += "#" + (inCluster ? Array.prototype.indexOf.call(parent.children, node) : 1) +
          (code < 0 ? "" : jong ? HANGUL_TABLES.jongseong[code % 28] : HANGUL_TABLES.jungseong[Math.floor((code % 588) / 28)]);
      }
      var cs = view ? view.getComputedStyle(node) : null;
      /* 개별 변환 속성(translate·scale·rotate)과 margin도 자리를 옮긴다(0.1.4 탐색 api-34 — transform만 보면 놓쳤다) */
      var value = cs ? [cs.top, cs.left, cs.fontSize, cs.transform, cs.translate, cs.scale, cs.rotate,
        cs.marginTop, cs.marginRight, cs.marginBottom, cs.marginLeft].join("|") : "";
      nodes += 1;
      if (!(key in seen)) {
        seen[key] = value;
      } else if (seen[key] !== value && drifted.indexOf(key) < 0) {
        drifted.push(key);
      }
    });
    return { layout: meta.layout, stable: drifted.length === 0, keys: Object.keys(seen).length, nodes: nodes, drifted: drifted };
  }

  function strokeCount(jamo) {
    var row = hoekRow(jamo);
    return row ? row.length : 0;
  }

  /* 세트에서 쓸 수 있는 그림 키(문맥 변형이 먼저). allowed는 보이는 자모 칸(null이면 모두) — 원소 그림(@…)은 늘 보인다.
   * 없으면 null. */
  function boxDrawing(set, jamo, context, allowed) {
    if (!set) {
      return null;
    }
    if (jamo.charAt(0) !== "@" && allowed !== null && allowed !== undefined && allowed.indexOf(jamo) < 0) {
      return null;
    }
    var key = context && set.cells[jamo + "@" + context] ? jamo + "@" + context : jamo;
    return set.cells[key] ? key : null;
  }


  /* ── §8 디자인 등록·검증(ADR-025 §2) ── normalizeDesign(규칙 한 벌)·validateDesign·registerDesign·unregisterDesign·designs, 제작 안내 stagePreview·authoringProgress, planJamo·traceOf */
  /* 디자인(ADR-025 §2) — 팔레트·규칙·조립식 선택을 담은 구조 설정. JSON으로 등록하고(FontKku.registerDesign) CSS가 이름만
   * 고른다(글꼴 --fy-font-design, 페이지 --fy-design). 등록본은 검증한 뒤 고정한다 — 원래 객체를 바꿔도 따라가지 않는다. */
  var DESIGNS = Object.create(null);
  var DESIGN_FACES = { primitive: "element", svg: "svg", font: "device", mixed: "mixed" };
  var MIXED_VERSION = "draft-mixed";
  var MIXED_SOURCE_KINDS = { primitive: true, svg: true, font: true, generator: true, sprite: true };
  var DESIGN_GENERATOR_ID = /^[a-z0-9][a-z0-9._-]{0,63}$/;
  var DESIGN_PARAM_KEY = /^[a-zA-Z][a-zA-Z0-9_]{0,39}$/;
  var DESIGN_SPRITE_SHEET_ID = /^[a-z0-9][a-z0-9-]{0,63}$/;
  var DESIGN_SLICE_KEY = /^[\u3131-\u318e](?:@(?:cho|bar|jong|solo))?$/;
  var DESIGN_CELL_KEY = /^r\d+-[\u3131-\u318e]$/;
  var DESIGN_UNSAFE_STRING = /<script\b|url\s*\(|data:|javascript:|@(?:import|font-face)\b|[<>]/i;
  var DESIGN_CONTROL_CHAR = /[\u0000-\u001f\u007f-\u009f]/;
  var DESIGN_BAD_SURROGATE = /[\ud800-\udbff](?![\udc00-\udfff])|(?:^|[^\ud800-\udbff])[\udc00-\udfff]/;
  var DESIGN_GENERATOR_INPUTS = { role: true, rootJamo: true, layout: true, hasFinal: true, path: true, strokes: true, seed: true };
  var DESIGN_GENERATOR_CAPS = { butt: true, round: true, square: true };
  var DESIGN_GENERATOR_JOINS = { miter: true, round: true, bevel: true };
  var DESIGN_SPRITE_SHEET_TYPES = { profile: true, registered: true, "package-material": true, "vector-set": true };
  var DESIGN_SPRITE_PAINTS = { auto: true, image: true, mask: true, vector: true };
  var DESIGN_SPRITE_RENDERINGS = { auto: true, "crisp-edges": true, pixelated: true };
  var DESIGN_SPRITE_FITS = { "preserve-aspect": true, "allow-anisotropic": true };
  var DESIGN_SPRITE_BOUNDS_SOURCES = { "sprite-layout": true, "auto-alpha": true, "user-confirmed": true };
  var DESIGN_SOURCE_KEYS = {
    primitive: { kind: true, builtin: true, revision: true, parameters: true, strokeScale: true },
    svg: { kind: true, assetSet: true, revision: true, parameters: true, cells: true, strokeScale: true },
    font: { kind: true, family: true, revision: true, weight: true, style: true, stretch: true, sourceMode: true, variationSettings: true, parameters: true, glyphs: true, strokeScale: true },
    generator: { kind: true, generatorId: true, revision: true, params: true, inputs: true, cap: true, join: true, strokeScale: true },
    sprite: { kind: true, sheet: true, sheetType: true, revision: true, paint: true, rendering: true, grid: true, slices: true, strokeScale: true }
  };
  var DESIGN_SLICE_KEYS = {
    cellKey: true, rect: true, inkBox: true, anchor: true, margin: true,
    bleedGuard: true, fit: true, rotate: true, boundsSource: true, boundsConfirmed: true
  };
  /* 디자인 스키마(spec/design.schema.json)가 아는 칸. 소스의 칸은 DESIGN_SOURCE_KEYS, 혼합 디자인의 소스와 composition은 규칙이 직접 거절한다 */
  var DESIGN_FIELDS = {
    design: "$schema version id title mode layout composition sources defaults roleSources rules fallback editor display",
    layout: "profile revision",
    defaults: "source method",
    fallback: "sourceIds allowPrimitive onComposeFailure unverifiedFont",
    editor: "authoringTarget locks glyphPreview",
    display: "detail seed variationScope",
    rule: "id match apply",
    match: "jamo role vowelLayout hasFinal",
    apply: "source method recipe bindings fallbackSources fit",
    lock: "role part jamo" // "jamo …"로 시작하면 CSS 계약 검사가 part 이름으로 읽는다
  };
  var DESIGN_METHODS = { auto: true, direct: true, compose: true };
  var DESIGN_ROLES = { initial: true, medial: true, final: true, standalone: true };
  /* 짜임은 지금 이름(right·bottom·split-right). 설계 v1.0의 vertical·horizontal·mixed는 받아서 바꾼다 */
  var DESIGN_LAYOUTS = { right: "right", bottom: "bottom", "split-right": "split-right", vertical: "right", horizontal: "bottom", mixed: "split-right" };
  var DESIGN_FAILURES = { error: true, direct: true, primitive: true };
  /* CSS 전역 키워드와 legacy(디자인 선택을 끊는 예약값)는 디자인 이름이 될 수 없다 */
  var DESIGN_RESERVED = { legacy: true, inherit: true, initial: true, unset: true, revert: true, "revert-layer": true, none: true };
  var DESIGN_SOURCE_ID = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;
  /* 표 찾기는 자기 키만 — 디자인 JSON의 값("constructor" 같은)이 Object.prototype을 집지 않게 */
  function own(table, key) {
    return typeof key === "string" && Object.prototype.hasOwnProperty.call(table, key);
  }

  function isRecord(value) {
    return Boolean(value) && typeof value === "object" && !Array.isArray(value);
  }

  function designFail(name, message) {
    return new TypeError("font-kku: design \"" + name + "\" " + message);
  }

  function codedError(error, code, path) {
    error.code = code;
    error.path = path;
    return error;
  }

  /* 검증 규칙은 한 벌이다(normalizeDesign). 규칙이 어긴 곳을 check.fail(code, path, message)로 알리면 registerDesign의
   * 검사(collect 아님)는 바로 던지고 — 첫 오류, TypeError에 code·path — validateDesign의 검사(collect)는 모아 두고 다음 규칙으로
   * 간다. 모으는 쪽에서 오류 하나가 다른 규칙을 잇달아 넘어뜨리지 않게, 틀린 소스도 선언된 이름으로 보고(가리키는 규칙을 다시
   * 탓하지 않는다) 오류가 난 규칙은 충돌 비교에서 뺀다. 던지는 쪽의 첫 오류는 모으는 쪽의 errors[0]과 같다. */
  function designCheck(name, collect) {
    var errors = [];
    var warnings = [];
    return {
      collect: collect,
      errors: errors,
      warnings: warnings,
      fail: function (code, path, message) {
        if (!collect) {
          throw codedError(designFail(name, message), code, path);
        }
        errors.push({ code: code, path: path, message: message });
      },
      /* 받아들이지만 알릴 것(진단) — 던지지 않는다 */
      warn: function (code, path, message) {
        warnings.push({ code: code, path: path, message: message });
      }
    };
  }

  /* 규칙의 apply가 무엇이든 고르는가 — 소스·대체·조립 묶음 가운데 하나라도 */
  function designApplyGiven(apply) {
    return apply.source !== undefined || apply.fallbackSources !== undefined || apply.method !== undefined ||
      apply.recipe !== undefined || apply.bindings !== undefined;
  }

  /* 대체 소스 목록(fallbackSources·fallback.sourceIds) — 배열이고 소스 이름만 */
  function checkSourceList(check, path, list, hasSource) {
    if (!Array.isArray(list)) {
      check.fail("DESIGN_FALLBACK_INVALID", path, path + " lists sources");
      return false;
    }
    var unknown = list.filter(function (id) { return !hasSource(id); });
    if (unknown.length) {
      check.fail("DESIGN_SOURCE_UNKNOWN", path, path + " lists sources (" + unknown.map(function (id) {
        return JSON.stringify(id);
      }).join(", ") + " not in sources)");
      return false;
    }
    return true;
  }

  /* 조각 binding·규칙 적용값 하나: { source, method, recipe, bindings } — 조립식(method/recipe/bindings)은 한 묶음이다.
   * jamo는 이 적용값이 그리는 자모(모르면 null — 조립식 대상 대조를 건너뛴다) */
  function normalizeDesignApply(check, where, apply, jamo, hasSource) {
    var out = { source: null, bundle: null, fallbackSources: null };
    if (!isRecord(apply)) {
      check.fail("DESIGN_APPLY_INVALID", where, where + " must be an object");
      return out;
    }
    if (apply.source !== undefined) {
      if (hasSource(apply.source)) {
        out.source = apply.source;
      } else {
        check.fail("DESIGN_SOURCE_UNKNOWN", where + ".source", where + ".source " + JSON.stringify(apply.source) + " is not in sources");
      }
    }
    if (apply.fallbackSources !== undefined && checkSourceList(check, where + ".fallbackSources", apply.fallbackSources, hasSource)) {
      out.fallbackSources = apply.fallbackSources.slice();
    }
    if (apply.method !== undefined || apply.recipe !== undefined || apply.bindings !== undefined) {
      var method = apply.method === undefined ? "auto" : apply.method;
      if (!own(DESIGN_METHODS, method)) {
        check.fail("DESIGN_METHOD_INVALID", where + ".method", where + ".method is auto, direct or compose");
      }
      var recipe = null;
      if (apply.recipe !== undefined) {
        recipe = own(JAMO_RECIPES, apply.recipe) ? JAMO_RECIPES[apply.recipe] : null;
        if (!recipe) {
          check.fail("DESIGN_RECIPE_INVALID", where + ".recipe", where + ".recipe " + JSON.stringify(apply.recipe) + " is not a jamo recipe");
        } else if (jamo !== null && recipe.target !== jamo) {
          check.fail("DESIGN_RECIPE_INVALID", where + ".recipe", where + ".recipe " + apply.recipe + " builds " + recipe.target + ", not " + jamo);
          recipe = null;
        }
      } else if (method === "compose") {
        check.fail("DESIGN_RECIPE_INVALID", where + ".recipe", where + " composes without a recipe");
      }
      var bindings = null;
      if (apply.bindings !== undefined) {
        if (!recipe) {
          if (apply.recipe === undefined) {
            check.fail("DESIGN_RECIPE_INVALID", where + ".bindings", where + ".bindings needs a recipe");
          }
        } else if (!isRecord(apply.bindings)) {
          check.fail("DESIGN_BINDING_INVALID", where + ".bindings", where + ".bindings maps parts of " + recipe.id + " to values");
        } else {
          bindings = Object.create(null);
          Object.keys(apply.bindings).forEach(function (partId) {
            var part = recipe.parts.filter(function (p) { return p.id === partId && p.jamo; })[0];
            if (!part) {
              check.fail("DESIGN_BINDING_INVALID", where + ".bindings." + partId, where + ".bindings." + partId + " is not a jamo part of " + recipe.id);
              return;
            }
            bindings[partId] = normalizeDesignApply(check, where + ".bindings." + partId, apply.bindings[partId], part.jamo, hasSource);
          });
        }
      }
      if (method === "direct" && (apply.recipe !== undefined || apply.bindings !== undefined)) {
        check.fail("DESIGN_METHOD_INVALID", where + ".method", where + " is direct but names a recipe");
      }
      out.bundle = { method: method, recipe: recipe ? recipe.id : null, bindings: bindings };
    }
    return out;
  }

  function glyphTextValid(text) {
    return typeof text === "string" && text.length > 0 && !/[\u0000-\u001f\u007f-\u009f]/.test(text) &&
      !/[\ud800-\udbff](?![\udc00-\udfff])|(?:^|[^\ud800-\udbff])[\udc00-\udfff]/.test(text);
  }

  function normalizeFontGlyphs(input, check, path, version) {
    if (input === undefined) { return null; }
    if (version !== "2.0" && version !== MIXED_VERSION) {
      check.fail("DESIGN_GLYPHS_INVALID", path, "font glyph mappings require design version 2.0 or " + MIXED_VERSION);
    }
    if (!Array.isArray(input)) {
      check.fail("DESIGN_GLYPHS_INVALID", path, "glyphs is an array of jamo mappings");
      return [];
    }
    var seen = Object.create(null);
    return input.map(function (entry, index) {
      var at = path + "[" + index + "]";
      if (!isRecord(entry) || typeof entry.jamo !== "string" || !/^[\u3131-\u318e]$/.test(entry.jamo) ||
          (entry.role !== undefined && !own(DESIGN_ROLES, entry.role))) {
        check.fail("DESIGN_GLYPHS_INVALID", at, "a glyph mapping names a compatibility jamo and optional role");
        return null;
      }
      if (Object.keys(entry).some(function (key) { return ["jamo", "role", "candidates", "selected", "locked"].indexOf(key) < 0; })) {
        check.fail("DESIGN_GLYPHS_INVALID", at, "unknown glyph mapping field");
      }
      var key = entry.jamo + "|" + (entry.role || "");
      if (seen[key]) { check.fail("DESIGN_GLYPHS_INVALID", at, "duplicate jamo and role mapping"); }
      seen[key] = true;
      var ids = Object.create(null);
      var candidates = Array.isArray(entry.candidates) ? entry.candidates : [];
      if (!candidates.length) { check.fail("DESIGN_GLYPHS_INVALID", at + ".candidates", "candidates is a nonempty array"); }
      var normalized = candidates.map(function (candidate, n) {
        if (!isRecord(candidate) || typeof candidate.id !== "string" || !DESIGN_SOURCE_ID.test(candidate.id) || ids[candidate.id] ||
            !glyphTextValid(candidate.text) || Object.keys(candidate).some(function (key) { return key !== "id" && key !== "text"; })) {
          check.fail("DESIGN_GLYPHS_INVALID", at + ".candidates[" + n + "]", "candidate needs a unique id and nonempty text without controls or invalid surrogates");
          return null;
        }
        ids[candidate.id] = true;
        return { id: candidate.id, text: candidate.text };
      }).filter(Boolean);
      if (entry.selected !== undefined && (typeof entry.selected !== "string" || !ids[entry.selected])) {
        check.fail("DESIGN_GLYPHS_INVALID", at + ".selected", "selected names a candidate in this mapping");
      }
      if (entry.locked !== undefined && typeof entry.locked !== "boolean") {
        check.fail("DESIGN_GLYPHS_INVALID", at + ".locked", "locked is boolean");
      }
      if (entry.locked && !entry.selected) { check.fail("DESIGN_GLYPHS_INVALID", at + ".locked", "a locked mapping requires selected"); }
      return { jamo: entry.jamo, role: entry.role || null, candidates: normalized, selected: entry.selected || null, locked: entry.locked === true };
    }).filter(Boolean);
  }

  function isFiniteNum(value) {
    return typeof value === "number" && isFinite(value);
  }

  function normalizeGeneratorSource(id, source, where, check) {
    var badKeys = Object.keys(source).filter(function (k) { return !own(DESIGN_SOURCE_KEYS.generator, k); });
    if (badKeys.length) {
      check.fail("DESIGN_SOURCE_INVALID", where + "." + badKeys[0], "generator source " + id + " does not allow field " + JSON.stringify(badKeys[0]));
    }
    if (typeof source.generatorId !== "string" || !DESIGN_GENERATOR_ID.test(source.generatorId) || DESIGN_UNSAFE_STRING.test(source.generatorId)) {
      check.fail("DESIGN_SOURCE_INVALID", where + ".generatorId", "generator source " + id + " requires a safe generatorId");
    }
    if (typeof source.revision !== "string" || source.revision.length < 1 || source.revision.length > 40 || DESIGN_CONTROL_CHAR.test(source.revision)) {
      check.fail("DESIGN_SOURCE_INVALID", where + ".revision", "generator source " + id + " requires a revision (1..40 chars)");
    }
    var params = {};
    if (source.params !== undefined) {
      if (!isRecord(source.params)) {
        check.fail("DESIGN_SOURCE_INVALID", where + ".params", "generator source " + id + " params must be a plain object");
      } else {
        var pkeys = Object.keys(source.params);
        if (pkeys.length > 16) {
          check.fail("DESIGN_SOURCE_INVALID", where + ".params", "generator source " + id + " allows at most 16 params");
        }
        pkeys.forEach(function (k) {
          var val = source.params[k];
          if (!DESIGN_PARAM_KEY.test(k)) {
            check.fail("DESIGN_SOURCE_INVALID", where + ".params." + k, "invalid generator param key " + JSON.stringify(k));
            return;
          }
          if (typeof val === "number") {
            if (!isFinite(val)) {
              check.fail("DESIGN_SOURCE_INVALID", where + ".params." + k, "generator param " + k + " must be a finite number");
              return;
            }
            params[k] = val === 0 ? 0 : val;
          } else if (typeof val === "boolean") {
            params[k] = val;
          } else if (typeof val === "string") {
            if (val.length > 80 || DESIGN_CONTROL_CHAR.test(val) || DESIGN_BAD_SURROGATE.test(val) || DESIGN_UNSAFE_STRING.test(val)) {
              check.fail("DESIGN_SOURCE_INVALID", where + ".params." + k, "generator param " + k + " must be a safe string (<=80 chars, no markup/URI)");
              return;
            }
            params[k] = val;
          } else {
            check.fail("DESIGN_SOURCE_INVALID", where + ".params." + k, "generator param " + k + " must be number, boolean or string");
          }
        });
      }
    }
    var inputs = ["role", "rootJamo", "layout", "hasFinal", "path", "strokes"];
    if (source.inputs !== undefined) {
      var seenInputs = Object.create(null);
      if (!Array.isArray(source.inputs) || source.inputs.some(function (item) {
        if (typeof item !== "string" || !own(DESIGN_GENERATOR_INPUTS, item) || seenInputs[item]) { return true; }
        seenInputs[item] = true;
        return false;
      })) {
        check.fail("DESIGN_SOURCE_INVALID", where + ".inputs", "generator source " + id + " inputs lists unique valid context fields");
      } else {
        inputs = source.inputs.slice();
      }
    }
    var cap = source.cap === undefined ? "round" : source.cap;
    if (!own(DESIGN_GENERATOR_CAPS, cap)) {
      check.fail("DESIGN_SOURCE_INVALID", where + ".cap", "generator cap is butt, round or square");
    }
    var join = source.join === undefined ? "round" : source.join;
    if (!own(DESIGN_GENERATOR_JOINS, join)) {
      check.fail("DESIGN_SOURCE_INVALID", where + ".join", "generator join is miter, round or bevel");
    }
    return {
      id: id, kind: "generator", generatorId: source.generatorId || "", revision: source.revision || "",
      params: params, inputs: inputs, cap: cap, join: join, strokeScale: source.strokeScale || null
    };
  }

  function normalizeSpriteSource(id, source, where, check) {
    var badKeys = Object.keys(source).filter(function (k) { return !own(DESIGN_SOURCE_KEYS.sprite, k); });
    if (badKeys.length) {
      check.fail("DESIGN_SOURCE_INVALID", where + "." + badKeys[0], "sprite source " + id + " does not allow field " + JSON.stringify(badKeys[0]));
    }
    if (typeof source.sheet !== "string" || !DESIGN_SPRITE_SHEET_ID.test(source.sheet) || DESIGN_UNSAFE_STRING.test(source.sheet)) {
      check.fail("DESIGN_SOURCE_INVALID", where + ".sheet", "sprite source " + id + " requires a safe sheet id (no url()/data:)");
    }
    var sheetType = source.sheetType === undefined ? "profile" : source.sheetType;
    if (!own(DESIGN_SPRITE_SHEET_TYPES, sheetType)) {
      check.fail("DESIGN_SOURCE_INVALID", where + ".sheetType", "sprite sheetType is profile, registered, package-material or vector-set");
    }
    if (source.revision !== undefined && (typeof source.revision !== "string" || source.revision.length < 1 || source.revision.length > 40 || DESIGN_CONTROL_CHAR.test(source.revision))) {
      check.fail("DESIGN_SOURCE_INVALID", where + ".revision", "sprite revision must be 1..40 chars");
    }
    var paint = source.paint === undefined ? "auto" : source.paint;
    if (!own(DESIGN_SPRITE_PAINTS, paint)) {
      check.fail("DESIGN_SOURCE_INVALID", where + ".paint", "sprite paint is auto, image, mask or vector");
    }
    var rendering = source.rendering === undefined ? "auto" : source.rendering;
    if (!own(DESIGN_SPRITE_RENDERINGS, rendering)) {
      check.fail("DESIGN_SOURCE_INVALID", where + ".rendering", "sprite rendering is auto, crisp-edges or pixelated");
    }
    var grid = null;
    if (source.grid !== undefined) {
      if (!isRecord(source.grid) || !isFiniteNum(source.grid.cols) || Math.floor(source.grid.cols) !== source.grid.cols || source.grid.cols < 1 ||
          !isFiniteNum(source.grid.rows) || Math.floor(source.grid.rows) !== source.grid.rows || source.grid.rows < 1 ||
          Object.keys(source.grid).some(function (k) { return k !== "cols" && k !== "rows"; })) {
        check.fail("DESIGN_SOURCE_INVALID", where + ".grid", "sprite grid requires positive integer cols and rows");
      } else {
        grid = { cols: source.grid.cols, rows: source.grid.rows };
      }
    } else if (sheetType === "package-material") {
      check.fail("DESIGN_SOURCE_INVALID", where + ".grid", "sprite package-material source requires grid { cols, rows }");
    }
    var slices = Object.create(null);
    if (!isRecord(source.slices) || !Object.keys(source.slices).length) {
      check.fail("DESIGN_SOURCE_INVALID", where + ".slices", "sprite source " + id + " requires a non-empty slices map");
    } else {
      Object.keys(source.slices).forEach(function (key) {
        var slicePath = where + ".slices." + key;
        var slice = source.slices[key];
        if (!DESIGN_SLICE_KEY.test(key) || !isRecord(slice)) {
          check.fail("DESIGN_SOURCE_INVALID", slicePath, "sprite slice key must be a compatibility jamo (optional @cho|bar|jong|solo) mapped to an object");
          return;
        }
        var badSlice = Object.keys(slice).filter(function (k) { return !own(DESIGN_SLICE_KEYS, k); });
        if (badSlice.length) {
          check.fail("DESIGN_SOURCE_INVALID", slicePath + "." + badSlice[0], "unknown sprite slice field " + JSON.stringify(badSlice[0]));
        }
        var hasCellKey = slice.cellKey !== undefined;
        var hasRect = slice.rect !== undefined;
        if (!hasCellKey && !hasRect) {
          check.fail("DESIGN_SOURCE_INVALID", slicePath, "sprite slice requires cellKey and/or rect");
        }
        if (hasCellKey && (typeof slice.cellKey !== "string" || !DESIGN_CELL_KEY.test(slice.cellKey))) {
          check.fail("DESIGN_SOURCE_INVALID", slicePath + ".cellKey", "cellKey must match r<row>-<jamo>");
        }
        if (hasRect && (!Array.isArray(slice.rect) || slice.rect.length !== 4 || !slice.rect.every(isFiniteNum) ||
            !(slice.rect[2] > 0 && slice.rect[3] > 0))) {
          check.fail("DESIGN_SOURCE_INVALID", slicePath + ".rect", "rect must be [x, y, w, h] with positive w and h");
        }
        if (!Array.isArray(slice.inkBox) || slice.inkBox.length !== 4 || !slice.inkBox.every(isFiniteNum) ||
            !(slice.inkBox[0] >= 0 && slice.inkBox[0] < slice.inkBox[2] && slice.inkBox[2] <= 100 &&
              slice.inkBox[1] >= 0 && slice.inkBox[1] < slice.inkBox[3] && slice.inkBox[3] <= 100)) {
          check.fail("DESIGN_SOURCE_INVALID", slicePath + ".inkBox", "inkBox must be [x0, y0, x1, y1] within 0..100 with x0<x1 and y0<y1");
        }
        var anchor = [0.5, 0.5];
        if (slice.anchor !== undefined) {
          if (!Array.isArray(slice.anchor) || slice.anchor.length !== 2 || !slice.anchor.every(function (v) { return isFiniteNum(v) && v >= 0 && v <= 1; })) {
            check.fail("DESIGN_SOURCE_INVALID", slicePath + ".anchor", "anchor must be [ax, ay] within 0..1");
          } else {
            anchor = slice.anchor.slice();
          }
        }
        var margin = [0, 0, 0, 0];
        if (slice.margin !== undefined) {
          if (!Array.isArray(slice.margin) || slice.margin.length !== 4 || !slice.margin.every(function (v) { return isFiniteNum(v) && v >= 0 && v <= 100; })) {
            check.fail("DESIGN_SOURCE_INVALID", slicePath + ".margin", "margin must be [top, right, bottom, left] within 0..100");
          } else {
            margin = slice.margin.slice();
          }
        }
        if (slice.bleedGuard !== undefined && (!isFiniteNum(slice.bleedGuard) || slice.bleedGuard < 0 || slice.bleedGuard > 10)) {
          check.fail("DESIGN_SOURCE_INVALID", slicePath + ".bleedGuard", "bleedGuard must be 0..10");
        }
        var fit = slice.fit === undefined ? "preserve-aspect" : slice.fit;
        if (!own(DESIGN_SPRITE_FITS, fit)) {
          check.fail("DESIGN_SOURCE_INVALID", slicePath + ".fit", "slice fit is preserve-aspect or allow-anisotropic");
        }
        var rotate = slice.rotate === undefined ? 0 : slice.rotate;
        if (!isFiniteNum(rotate) || rotate < -180 || rotate > 180) {
          check.fail("DESIGN_SOURCE_INVALID", slicePath + ".rotate", "rotate must be -180..180");
        }
        if (slice.boundsSource !== undefined && !own(DESIGN_SPRITE_BOUNDS_SOURCES, slice.boundsSource)) {
          check.fail("DESIGN_SOURCE_INVALID", slicePath + ".boundsSource", "boundsSource is sprite-layout, auto-alpha or user-confirmed");
        }
        if (typeof slice.boundsConfirmed !== "boolean") {
          check.fail("DESIGN_SOURCE_INVALID", slicePath + ".boundsConfirmed", "boundsConfirmed must be a boolean");
        } else if (slice.boundsConfirmed === false) {
          check.warn("DESIGN_SPRITE_BOUNDS_UNCONFIRMED", slicePath + ".boundsConfirmed",
            "sprite slice " + id + "." + key + " has unconfirmed bounds — it will stay gated until confirmed");
        }
        slices[key] = {
          cellKey: slice.cellKey || null,
          rect: Array.isArray(slice.rect) ? slice.rect.slice() : null,
          inkBox: Array.isArray(slice.inkBox) ? slice.inkBox.slice() : null,
          anchor: anchor,
          margin: margin,
          bleedGuard: slice.bleedGuard === undefined ? null : slice.bleedGuard,
          fit: fit,
          rotate: rotate,
          boundsSource: slice.boundsSource || null,
          boundsConfirmed: slice.boundsConfirmed === true
        };
      });
    }
    return {
      id: id, kind: "sprite", sheet: source.sheet || "", sheetType: sheetType,
      revision: source.revision || null, paint: paint, rendering: rendering,
      grid: grid, slices: slices, strokeScale: source.strokeScale || null
    };
  }

  /* 등록할 때 확정되는 것만 나눈다. 자모마다 도달한 문자 매핑, CSS에서 읽는 굵기와
   * 뒤에 교체될 자소판의 벡터 세트는 그릴 때 해당 재료를 보고 고른다. */
  function designMaterials(sources, ids) {
    var fonts = [];
    var drawings = [];
    ids.forEach(function (id) {
      var source = sources[id];
      if (source.kind === "font") { fonts.push(source); }
      if (source.kind === "svg" || source.kind === "sprite") { drawings.push(source); }
    });
    return {
      fonts: fonts,
      drawings: drawings,
      mapped: fonts.some(function (source) { return Boolean(source.glyphs); }),
      pinned: fonts.length > 0 && fonts.every(function (source) { return Boolean(source.weight); })
    };
  }

  /* 디자인 검증·정규화. check가 던지면(registerDesign) 고정한 정규화본, 모으면(validateDesign) null을 돌려준다. */
  function normalizeDesign(name, input, check) {
    if (!isRecord(input)) {
      check.fail("DESIGN_NOT_OBJECT", "", "must be an object");
      return null;
    }
    if (isRecord(input.editor) && own(input.editor, "glyphPreview")) {
      var preview = input.editor.glyphPreview;
      if ((input.version !== "2.0" && input.version !== MIXED_VERSION) || !isRecord(preview) || typeof preview.seed !== "string" || typeof preview.jamoSeeds !== "boolean" ||
          Object.keys(preview).some(function (key) { return key !== "seed" && key !== "jamoSeeds"; })) {
        check.fail("DESIGN_GLYPHS_INVALID", "editor.glyphPreview", "glyphPreview requires version 2.0 or " + MIXED_VERSION + " and {seed:string,jamoSeeds:boolean}");
      }
    }
    var data = designDataProblem(input, "", []);
    if (data) {
      check.fail("DESIGN_NOT_OBJECT", data.path, (data.path || "the design") + " " + data.message + " — a design is plain JSON data");
      return null;
    }
    if (check.collect) { warnUnknownFields(input, check); }
    var isMixedVersion = input.version === MIXED_VERSION;
    var isMixedMode = input.mode === "mixed";
    var validVersion = input.version === undefined || own(DESIGN_VERSIONS, input.version);
    var isMixed = false;
    var face = null;
    if (isMixedMode) {
      if (!isMixedVersion) {
        if (validVersion) {
          check.fail("DESIGN_VERSION_INVALID", "version", "mode \"mixed\" requires explicit version \"" + MIXED_VERSION + "\"");
        }
      } else {
        isMixed = true;
        face = "mixed";
      }
    } else if (isMixedVersion) {
      check.fail("DESIGN_MODE_INVALID", "mode", "version \"" + MIXED_VERSION + "\" requires mode \"mixed\"");
    } else if (own(DESIGN_FACES, input.mode)) {
      face = DESIGN_FACES[input.mode];
    } else {
      check.fail("DESIGN_MODE_INVALID", "mode", "mode is primitive, svg or font (or mixed with version \"" + MIXED_VERSION + "\")");
    }
    var layout = normalizeDesignLayout(input, check);
    var composition = normalizeDesignComposition(input.composition, check);
    var fixed = layout && STAMPED_MODELS[LAYOUT_PROFILES[layout.profile].model] ? layout.profile : null;
    /* 모양이 밝힌 원칙(layoutProfiles[id].match — 규칙이 고를 수 있는 필드). 그 밖의 조건은 받아 그대로 지키되 알린다(ADR-030 §5) */
    var principle = layout ? LAYOUT_PROFILES[layout.profile].match : null;
    var sources = Object.create(null);
    /* 선언된 소스 이름 — 틀린 소스도 이름은 선언된 것이라, 가리키는 쪽을 다시 탓하지 않는다 */
    var declared = Object.create(null);
    var hasSource = function (id) { return typeof id === "string" && declared[id] === true; };
    var sourceIds = input.sources && typeof input.sources === "object" ? Object.keys(input.sources) : [];
    if (!sourceIds.length) {
      check.fail("DESIGN_SOURCES_EMPTY", "sources", "needs at least one source");
    }
    sourceIds.forEach(function (id) {
      declared[id] = true;
    });
    sourceIds.forEach(function (id) {
      var source = input.sources[id];
      var where = "sources." + id;
      if (!DESIGN_SOURCE_ID.test(id) || !source || typeof source !== "object" || Array.isArray(source)) {
        check.fail("DESIGN_SOURCE_INVALID", where, "source " + JSON.stringify(id) + " is an object under a letter/digit id");
        return;
      }
      if (isMixed) {
        if (!own(MIXED_SOURCE_KINDS, source.kind)) {
          check.fail("DESIGN_SOURCE_KIND", where + ".kind", "source " + id + " kind " + JSON.stringify(source.kind) + " is not one of primitive, svg, font, generator, sprite");
          return;
        }
      } else if (face && source.kind !== input.mode) {
        check.fail("DESIGN_SOURCE_KIND", where + ".kind", "source " + id + " is " + JSON.stringify(source.kind) + " in a " + input.mode + " design");
        return;
      } else if (!face && !own(MIXED_SOURCE_KINDS, source.kind)) {
        check.fail("DESIGN_SOURCE_KIND", where + ".kind", "source " + id + " has unknown kind " + JSON.stringify(source.kind));
        return;
      }
      if (source.strokeScale !== undefined) {
        if (!isMixed) {
          check.fail("DESIGN_SOURCE_INVALID", where + ".strokeScale", "strokeScale requires explicit mixed format (" + MIXED_VERSION + ")");
        } else if (!isFiniteNum(source.strokeScale) || source.strokeScale < 0.25 || source.strokeScale > 4) {
          check.fail("DESIGN_SOURCE_INVALID", where + ".strokeScale", "strokeScale must be a finite number between 0.25 and 4");
        }
      }
      if (source.kind === "svg") {
        if (isMixed) {
          var badSvg = Object.keys(source).filter(function (k) { return !own(DESIGN_SOURCE_KEYS.svg, k); });
          if (badSvg.length) {
            check.fail("DESIGN_SOURCE_INVALID", where + "." + badSvg[0], "svg source " + id + " does not allow field " + JSON.stringify(badSvg[0]));
          }
        }
        var set = normalizeJamoSetName(source.assetSet);
        if (!set) {
          check.fail("DESIGN_SOURCE_INVALID", where + ".assetSet", "svg source " + id + " names a jamo set in assetSet");
        }
        /* cells: 보이는 자모 칸(미리보기 — 원형 8만 그린 셈 치기 같은). 원소 그림(@…)은 늘 보인다 */
        var cells = null;
        if (source.cells !== undefined) {
          if (!Array.isArray(source.cells) || !source.cells.every(function (cell) { return own(HOEK_TABLE, cell) || cell === DOT_JAMO; })) {
            check.fail("DESIGN_SOURCE_INVALID", where + ".cells", "svg source " + id + " cells lists compatibility jamo");
          } else {
            cells = source.cells.slice();
          }
        }
        sources[id] = { id: id, kind: "svg", set: set, cells: cells, strokeScale: source.strokeScale || null };
      } else if (source.kind === "font") {
        if (isMixed) {
          var badFont = Object.keys(source).filter(function (k) { return !own(DESIGN_SOURCE_KEYS.font, k); });
          if (badFont.length) {
            check.fail("DESIGN_SOURCE_INVALID", where + "." + badFont[0], "font source " + id + " does not allow field " + JSON.stringify(badFont[0]));
          }
        }
        if (typeof source.family !== "string" || !source.family.trim()) {
          check.fail("DESIGN_SOURCE_INVALID", where + ".family", "font source " + id + " needs a family");
          return;
        }
        if (isMixed && source.weight !== undefined) {
          if (!isFiniteNum(source.weight) || Math.floor(source.weight) !== source.weight || source.weight < 1 || source.weight > 1000) {
            check.fail("DESIGN_SOURCE_INVALID", where + ".weight", "font source " + id + " weight must be an integer between 1 and 1000");
          }
        }
        /* weight·style을 주지 않으면 글꼴 CSS(자리마다 굵기 보정)를 그대로 따른다 */
        sources[id] = { id: id, kind: "font", family: source.family.trim(), weight: source.weight || null,
          style: source.style || null, stretch: source.stretch || null, strokeScale: source.strokeScale || null };
        if (source.glyphs !== undefined) {
          sources[id].glyphs = normalizeFontGlyphs(source.glyphs, check, where + ".glyphs", input.version);
        }
        if (source.variationSettings !== undefined) {
          if (!isRecord(source.variationSettings) || Object.keys(source.variationSettings).some(function (axis) {
            return typeof source.variationSettings[axis] !== "number" || !isFinite(source.variationSettings[axis]);
          })) { check.fail("DESIGN_SOURCE_INVALID", where + ".variationSettings", "variationSettings maps axis names to finite numbers"); }
          else { sources[id].variationSettings = Object.assign({}, source.variationSettings); }
        }
      } else if (source.kind === "generator") {
        sources[id] = normalizeGeneratorSource(id, source, where, check);
      } else if (source.kind === "sprite") {
        sources[id] = normalizeSpriteSource(id, source, where, check);
      } else {
        if (isMixed) {
          var badPrim = Object.keys(source).filter(function (k) { return !own(DESIGN_SOURCE_KEYS.primitive, k); });
          if (badPrim.length) {
            check.fail("DESIGN_SOURCE_INVALID", where + "." + badPrim[0], "primitive source " + id + " does not allow field " + JSON.stringify(badPrim[0]));
          }
        }
        sources[id] = { id: id, kind: "primitive", strokeScale: source.strokeScale || null };
      }
    });
    var defaults = input.defaults || {};
    if (!hasSource(defaults.source)) {
      check.fail("DESIGN_SOURCE_UNKNOWN", "defaults.source", "defaults.source names a source");
    }
    var defaultMethod = defaults.method === undefined ? "auto" : defaults.method;
    if (defaultMethod !== "auto" && defaultMethod !== "direct") {
      check.fail("DESIGN_METHOD_INVALID", "defaults.method", "defaults.method is auto or direct");
    }
    var roleSources = Object.create(null);
    var roleInput = input.roleSources || {};
    Object.keys(roleInput).forEach(function (role) {
      if (!own(DESIGN_ROLES, role) || !hasSource(roleInput[role])) {
        check.fail(own(DESIGN_ROLES, role) ? "DESIGN_SOURCE_UNKNOWN" : "DESIGN_ROLE_INVALID", "roleSources." + role,
          "roleSources." + role + " names a role (initial, medial, final, standalone) and a source");
        return;
      }
      roleSources[role] = roleInput[role];
    });
    var rulesInput = input.rules || [];
    if (!Array.isArray(rulesInput)) {
      check.fail("DESIGN_RULE_INVALID", "rules", "rules is a list of rules");
      rulesInput = [];
    }
    var seen = Object.create(null);
    var rules = [];
    var ruleIndex = [];
    rulesInput.forEach(function (rule, index) {
      var where = "rules[" + index + "]";
      var before = check.errors.length;
      if (!isRecord(rule)) {
        check.fail("DESIGN_RULE_INVALID", where, where + " must be an object");
        return;
      }
      if (!DESIGN_SOURCE_ID.test(rule.id || "") || seen[rule.id]) {
        check.fail("DESIGN_RULE_ID", where + ".id", where + " needs a unique id");
      } else {
        seen[rule.id] = true;
      }
      var match = rule.match || {};
      var jamo = own(HOEK_TABLE, match.jamo) ? match.jamo : null;
      if (!jamo) {
        check.fail("DESIGN_RULE_MATCH", where + ".match.jamo", where + ".match.jamo is a modern compatibility jamo");
      }
      if (match.role !== undefined && !own(DESIGN_ROLES, match.role)) {
        check.fail("DESIGN_ROLE_INVALID", where + ".match.role", where + ".match.role is initial, medial, final or standalone");
      }
      if (match.vowelLayout !== undefined && !own(DESIGN_LAYOUTS, match.vowelLayout)) {
        check.fail("DESIGN_RULE_MATCH", where + ".match.vowelLayout", where + ".match.vowelLayout is right, bottom or split-right");
      }
      if (match.hasFinal !== undefined && typeof match.hasFinal !== "boolean") {
        check.fail("DESIGN_RULE_MATCH", where + ".match.hasFinal", where + ".match.hasFinal is true or false");
      }
      if ((match.vowelLayout !== undefined || match.hasFinal !== undefined) && match.role === undefined) {
        check.fail("DESIGN_RULE_MATCH", where + ".match.role", where + ".match narrows by layout only with a role");
      }
      /* 모양의 원칙(ADR-030 §5, D5): 세벌식·직결식은 역할·자모로만 고른다고 밝혔다 — 이웃 모음·받침으로 고르는 규칙은 거부하지 않고
       * 받아 그대로 지키되(몰래 지우지 않는다) 원칙을 깬다고 알린다. 같은 역할·자모가 짜임에 따라 다른 원본으로 그려진다.
       * 설계 v1.2 L08의 거부를 대신한다 */
      if (principle) {
        ["vowelLayout", "hasFinal"].forEach(function (field) {
          if (match[field] !== undefined && principle.indexOf(field) < 0) {
            check.warn("DESIGN_FIXED_CONTEXT", where + ".match." + field, where + ".match uses " + field + ", but layout " + layout.profile +
              " (" + LAYOUT_PROFILES[layout.profile].model + ") keeps one drawing per jamo and role — the rule applies, so " + (jamo || "the jamo") +
              " is drawn differently by " + field);
          }
        });
      }
      var apply = normalizeDesignApply(check, where + ".apply", rule.apply, jamo, hasSource);
      if (isRecord(rule.apply) && !designApplyGiven(rule.apply)) {
        check.fail("DESIGN_RULE_EMPTY", where + ".apply", where + ".apply sets nothing");
      }
      /* 세벌 고정은 합자 모음을 고정 조각 둘(ㅘ = ㅗ 조각 + ㅏ 조각)로 찍는다 — 통짜로 그리라는 규칙은 지킬 수 없어 몰래 조각으로
       * 바꾸지 않고 등록을 거부한다(설계 v1.2 L13). 조각마다 원본을 고르는 조립식 규칙은 그대로 받는다. */
      if (fixed && jamo && FIXED_COMPOUND_MEDIALS.indexOf(jamo) >= 0 && (!match.role || match.role === "medial") &&
          isRecord(rule.apply) && rule.apply.method === "direct") {
        check.fail("DESIGN_FIXED_COMPOUND", where + ".apply.method", where + " draws " + jamo + " whole (direct), but layout " + fixed +
          " stamps compound vowels as fixed pieces — choose sources per piece with its compose recipe, or use square-context-v1");
      }
      if (check.errors.length !== before) {
        return;
      }
      var normalized = {
        id: rule.id,
        jamo: jamo,
        role: match.role || null,
        layout: match.vowelLayout === undefined ? null : DESIGN_LAYOUTS[match.vowelLayout],
        hasFinal: match.hasFinal === undefined ? null : match.hasFinal,
        source: apply.source,
        bundle: apply.bundle,
        fallbackSources: apply.fallbackSources
      };
      normalized.specificity = 1 + (normalized.role ? 1 : 0) + (normalized.layout ? 1 : 0) + (normalized.hasFinal === null ? 0 : 1);
      rules.push(normalized);
      ruleIndex.push(index);
    });
    checkRuleConflicts(rules, ruleIndex, check);
    var fallback = input.fallback === undefined ? {} : input.fallback;
    if (!isRecord(fallback)) {
      check.fail("DESIGN_FALLBACK_INVALID", "fallback", "fallback must be an object");
      fallback = {};
    }
    var fallbackIds = fallback.sourceIds === undefined ? [] : fallback.sourceIds;
    checkSourceList(check, "fallback.sourceIds", fallbackIds, hasSource);
    var onFailure = fallback.onComposeFailure === undefined ? "error" : fallback.onComposeFailure;
    if (!own(DESIGN_FAILURES, onFailure)) {
      check.fail("DESIGN_FALLBACK_INVALID", "fallback.onComposeFailure", "fallback.onComposeFailure is error, direct or primitive");
    }
    if (fallback.allowPrimitive !== undefined && typeof fallback.allowPrimitive !== "boolean") {
      check.fail("DESIGN_FALLBACK_INVALID", "fallback.allowPrimitive", "fallback.allowPrimitive is boolean");
    }
    if (fallback.unverifiedFont !== undefined && fallback.unverifiedFont !== "allow-with-warning" && fallback.unverifiedFont !== "reject") {
      check.fail("DESIGN_FALLBACK_INVALID", "fallback.unverifiedFont", "fallback.unverifiedFont is allow-with-warning or reject");
    }
    if (check.collect) {
      return null;
    }
    var json = stableJson(input);
    return deepFreeze({
      name: name,
      version: input.version || "1.0",
      revision: fnv1a(json),
      mode: input.mode,
      isMixed: isMixed,
      face: face,
      layout: layout,
      composition: composition,
      sources: sources,
      materials: designMaterials(sources, sourceIds),
      defaults: { source: defaults.source, method: defaultMethod },
      roleSources: roleSources,
      rules: rules,
      fallback: {
        sourceIds: fallbackIds.slice(),
        allowPrimitive: fallback.allowPrimitive !== false,
        onComposeFailure: onFailure,
        unverifiedFont: fallback.unverifiedFont || "allow-with-warning"
      }
    });
  }

  /* 배치(ADR-026) — 1.2 디자인은 등록된 프로파일과 revision을 적어야 한다. 적지 않은 1.0·1.1 디자인은 배치를 선택하지 않고 바탕 요소의 다음 설정을 물려받는다(null, ADR-031).
   * revision이 다르면 거부한다 — 다만 프로파일이 받는다고 적은 이전 revision(accepts)은 받아 지금 도장으로 그리고 진단
   * DESIGN_LAYOUT_REVISION_ACCEPTED를 남긴다(validateDesign의 warnings, 등록 때 콘솔 경고 한 번, fontInfo(host).layout.requested).
   * 더 새 판이 저장한 revision(지금보다 큰 정수)도 같은 까닭으로 받고 DESIGN_LAYOUT_REVISION_NEWER를 남긴다. 거부하면 직접 그린 자모가 모두 빠진다.
   * 세벌 고정 revision 1의 도장은 받침이 떨어지고 줄끼리 부딪혀 읽히지 않았다(2026-10-13) — 그 좌표를 지키는 것보다 이미 저장된
   * 디자인이 새 판에서 등록되는 것이 낫다. 자리마다 달라지는 변주(display.variationScope: occurrence)는 그것을 막는다고 밝힌 모양
   * (세벌식·직결식)에서 원칙을 깬다고 알린다(ADR-030 §5 — 설계 v1.2 L09의 거부를 대신한다).
   * 모으는 검사에서 revision만 틀렸으면 그 프로파일로 규칙을 마저 본다. */
  var DESIGN_VERSIONS = { "1.0": true, "1.1": true, "1.2": true, "2.0": true, "draft-mixed": true };
  var FIXED_COMPOUND_MEDIALS = "ㅘㅙㅚㅝㅞㅟㅢ";

  /* 짓는 방식(ADR-034 §3): "프리셋" 또는 { preset?, vowel?, coda?, pieces? }. 고르지 않아도 된다(없으면 null — 아래 수준을 물려받는다).
   * auto는 고르지 않은 것과 같다. 어느 판의 디자인에도 더할 수 있다(더하기만 하는 칸) */
  function normalizeDesignComposition(input, check) {
    if (input === undefined || input === null) {
      return null;
    }
    var bad = function (path, message) {
      check.fail("DESIGN_COMPOSITION_INVALID", path, message);
      return null;
    };
    var names = Object.keys(COMPOSITION_PRESETS).join(", ");
    if (typeof input === "string") {
      if (!own(COMPOSITION_PRESETS, input)) {
        return bad("composition", "composition is a preset (" + names + ") or { preset, vowel, coda, pieces }");
      }
      return input === "auto" ? null : { preset: input, vowel: null, coda: null, pieces: null };
    }
    if (!isRecord(input)) {
      return bad("composition", "composition is a preset (" + names + ") or { preset, vowel, coda, pieces }");
    }
    var out = { preset: null, vowel: null, coda: null, pieces: null };
    var ok = true;
    Object.keys(input).forEach(function (key) {
      if (["preset", "vowel", "coda", "pieces"].indexOf(key) < 0) {
        ok = false;
        bad("composition." + key, "composition has preset, vowel, coda and pieces only");
      }
    });
    if (input.preset !== undefined) {
      if (!own(COMPOSITION_PRESETS, input.preset)) {
        ok = false;
        bad("composition.preset", "composition.preset is one of " + names);
      } else if (input.preset !== "auto") {
        out.preset = input.preset;
      }
    }
    [["vowel", VOWEL_DEPTHS, "split, whole or syllable"], ["coda", CODA_DEPTHS, "split or whole"],
      ["pieces", COMPOSITION_PIECES, "none, pieces or origins"]].forEach(function (axis) {
      if (input[axis[0]] === undefined) {
        return;
      }
      if (typeof input[axis[0]] !== "string" || !own(axis[1], input[axis[0]])) {
        ok = false;
        bad("composition." + axis[0], "composition." + axis[0] + " is " + axis[2]);
      } else {
        out[axis[0]] = input[axis[0]];
      }
    });
    return ok && (out.preset || out.vowel || out.coda || out.pieces) ? out : null;
  }

  /* revision은 1부터 하나씩 오르는 정수 글자다 */
  function newerRevision(asked, mine) {
    return typeof asked === "string" && /^[1-9]\d{0,5}$/.test(asked) && Number(asked) > Number(mine);
  }

  function normalizeDesignLayout(input, check) {
    if (input.version !== undefined && !own(DESIGN_VERSIONS, input.version)) {
      check.fail("DESIGN_VERSION_INVALID", "version", "version is 1.0, 1.1, 1.2 or 2.0 (or " + MIXED_VERSION + " with mode \"mixed\")");
    }
    if (input.layout === undefined) {
      if (input.version === "1.2") {
        check.fail("DESIGN_LAYOUT_MISSING", "layout", "a 1.2 design names its layout { profile, revision }");
      }
      return null;
    }
    var layout = input.layout;
    var profile = isRecord(layout) && own(LAYOUT_PROFILES, layout.profile) ? LAYOUT_PROFILES[layout.profile] : null;
    if (!profile) {
      check.fail("DESIGN_LAYOUT_UNKNOWN", isRecord(layout) ? "layout.profile" : "layout",
        "layout.profile names a layout profile (" + Object.keys(LAYOUT_PROFILES).join(", ") + ")");
      return null;
    }
    var requested = null;
    if (layout.revision !== profile.revision) {
      if (typeof layout.revision === "string" && profile.accepts.indexOf(layout.revision) >= 0) {
        requested = layout.revision;
        check.warn("DESIGN_LAYOUT_REVISION_ACCEPTED", "layout.revision", "layout " + layout.profile + " revision " +
          JSON.stringify(layout.revision) + " is drawn with revision " + JSON.stringify(profile.revision) + " stamps — save the design with revision " +
          JSON.stringify(profile.revision) + ", or keep " + JSON.stringify(layout.revision) +
          " while pages on an older font-kku still use it (they refuse " + JSON.stringify(profile.revision) + ")");
      } else if (newerRevision(layout.revision, profile.revision)) {
        requested = layout.revision;
        check.warn("DESIGN_LAYOUT_REVISION_NEWER", "layout.revision", "layout " + layout.profile + " revision " +
          JSON.stringify(layout.revision) + " was saved by a newer font-kku and is drawn with revision " + JSON.stringify(profile.revision) +
          " stamps — shapes can differ from where it was made; update font-kku to match them");
      } else {
        check.fail("DESIGN_LAYOUT_REVISION", "layout.revision", "layout " + layout.profile + " has revision " + JSON.stringify(profile.revision) +
          ", not " + JSON.stringify(layout.revision));
      }
    }
    if (!profile.occurrence && isRecord(input.display) && input.display.variationScope === "occurrence") {
      check.warn("DESIGN_FIXED_VARIATION", "display.variationScope", "layout " + layout.profile +
        " (" + profile.model + ") keeps one drawing per jamo — per-occurrence variation (display.variationScope) breaks it");
    }
    return requested ? { profile: layout.profile, revision: profile.revision, requested: requested } :
      { profile: layout.profile, revision: profile.revision };
  }

  function deepFreeze(value) {
    if (value && typeof value === "object" && !Object.isFrozen(value)) {
      Object.keys(value).forEach(function (key) { deepFreeze(value[key]); });
      Object.freeze(value);
    }
    return value;
  }

  function designName(name) {
    var normalized = normalizeJamoSetName(name);
    if (!normalized || own(DESIGN_RESERVED, normalized)) {
      throw codedError(new TypeError("font-kku: a design name is lowercase letters, digits and '-', not legacy or a CSS keyword (got " +
        JSON.stringify(name) + ")"), "DESIGN_NAME_INVALID", "");
    }
    return normalized;
  }

  /* 받아들이지만 쓰지 않는 칸(오타나 더 새 판의 칸)을 진단으로 알린다. 등록은 알리지 않는다 — 디자인을 고치는 곳에서만 본다 */
  function warnUnknownFields(input, check) {
    function look(value, path, known) {
      Object.keys(isRecord(value) ? value : {}).forEach(function (key) {
        if (typeof known === "string" ? known.split(" ").indexOf(key) < 0 : !own(known, key)) {
          var at = path ? path + "." + key : key;
          check.warn("DESIGN_FIELD_UNKNOWN", at, at + " is not a design field — it is kept but changes nothing (a typo, or a field of a newer version)");
        }
      });
    }
    function lookApply(apply, path) {
      look(apply, path, DESIGN_FIELDS.apply);
      Object.keys(isRecord(apply) && isRecord(apply.bindings) ? apply.bindings : {}).forEach(function (part) {
        lookApply(apply.bindings[part], path + ".bindings." + part);
      });
    }
    look(input, "", DESIGN_FIELDS.design);
    ["layout", "defaults", "fallback", "editor", "display"].forEach(function (key) { look(input[key], key, DESIGN_FIELDS[key]); });
    Object.keys(isRecord(input.sources) && input.version !== MIXED_VERSION ? input.sources : {}).forEach(function (id) {
      var source = input.sources[id];
      if (isRecord(source) && own(DESIGN_SOURCE_KEYS, source.kind)) { look(source, "sources." + id, DESIGN_SOURCE_KEYS[source.kind]); }
    });
    (Array.isArray(input.rules) ? input.rules : []).forEach(function (rule, index) {
      var where = "rules[" + index + "]";
      look(rule, where, DESIGN_FIELDS.rule);
      look(rule && rule.match, where + ".match", DESIGN_FIELDS.match);
      lookApply(rule && rule.apply, where + ".apply");
    });
    (isRecord(input.editor) && Array.isArray(input.editor.locks) ? input.editor.locks : []).forEach(function (lock, index) {
      look(lock, "editor.locks[" + index + "]", DESIGN_FIELDS.lock);
    });
  }

  /* FontKku.validateDesign(design) — registerDesign과 같은 규칙으로 디자인 JSON을 검사해 오류를 모두 돌려준다(던지지 않고, 등록하지
   * 않는다): { ok, errors: [{ code, path, message }] }. 차례는 registerDesign이 보는 차례 — errors[0]이 registerDesign이 던질 오류다.
   * 이름 문법·같은 이름 충돌은 등록의 일이라 보지 않는다. */
  function validateDesign(design) {
    var check = designCheck("", true);
    normalizeDesign("", design, check);
    return { ok: check.errors.length === 0, errors: check.errors.slice(), warnings: check.warnings.slice() };
  }

  /* FontKku.registerDesign(name, design, options) — 이름은 자모 세트 이름과 같은 문법. 검증에 걸리면 첫 오류를 던진다(TypeError에
   * code·path — validateDesign의 errors[0]). 같은 이름·같은 내용은 그대로 통과하고, 다른 내용은 덮어쓰지 않는다(DESIGN_NAME_TAKEN) —
   * 이름을 맡은 쪽만 options.replace: true로 바꾼다. 등록·교체하면 그 이름을 고른 바탕 요소가 다시 그린다. { name, revision }. */
  function registerDesign(name, design, options) {
    outsideJamoProgram();
    var registered = designName(name);
    var check = designCheck(registered, false);
    var normalized = normalizeDesign(registered, design, check);
    var result = { name: registered, revision: normalized.revision };
    if (check.warnings.length) {
      result.warnings = check.warnings.slice();
    }
    var existing = DESIGNS[registered];
    if (existing) {
      if (existing.revision === normalized.revision) {
        return result;
      }
      if (!(options && options.replace === true)) {
        throw codedError(designFail(registered, "is already registered with other content — register it with { replace: true } to replace it"),
          "DESIGN_NAME_TAKEN", "");
      }
    }
    DESIGNS[registered] = normalized;
    check.warnings.forEach(function (warning) {
      if (typeof console !== "undefined" && console.warn) {
        console.warn(designFail(registered, warning.message).message);
      }
    });
    rerenderDesignHosts(registered);
    return result;
  }

  /* FontKku.unregisterDesign(name) — 등록을 지운다. 그 이름을 고른 바탕 요소는 다시 그려 미등록(DESIGN_NOT_REGISTERED)이 되고,
   * 같은 이름을 다시 등록하면 다시 그린다. 지운 것이 있으면 true, 없던 이름이면 false. */
  function unregisterDesign(name) {
    outsideJamoProgram();
    var registered = designName(name);
    if (!DESIGNS[registered]) {
      return false;
    }
    delete DESIGNS[registered];
    rerenderDesignHosts(registered);
    return true;
  }

  /* FontKku.designs() — 등록된 디자인 이름(등록한 차례, jamoSets처럼 새 배열). 지운 이름은 빠진다 */
  function designs() {
    return Object.keys(DESIGNS);
  }

  /* 그 이름을 고른 바탕 요소(등록됐든 미등록 진단이든)를 다시 그린다. 디자인을 받지 않는 바탕 요소는 이름을 들고 있지 않다. */
  function rerenderDesignHosts(name) {
    var hosts = [];
    forEachRegistered(function (host) {
      var state = STATE.get(host);
      if (state && host.isConnected && state.options.fontMeta &&
          (state.options.fontMeta.design === name || state.options.fontMeta.layoutDesign === name)) {
        hosts.push(host);
      }
    });
    renderEach(hosts, "restyle", { keepSeed: true });
  }

  /* 그림 제작 안내(ADR-025 §7) — 원형 8 → 기본 24 → 확장 40은 렌더러나 깊이가 아니라 작업실의 제작 목표다. 두 도우미:
   * stagePreview는 같은 세트를 덜 그린 셈 치는 디자인 JSON(등록하지 않는다), authoringProgress는 세트가 단계마다 무엇을 그렸는지. */
  var PREVIEW_STAGES = { full40: true, basic24: true, origin8: true, elements: true };

  /* FontKku.stagePreview(set, stage) — stage: full40(모두) · basic24 · origin8 · elements(원소 그림 @…만). 보이는 칸(cells)만 줄인다 —
   * 그림이 없는 ㅎ·ㄹ·ㅂ·ㅍ은 기본 조립식(ㆍ + ㅡ + ㅇ, ㅡ·ㅣ 선)이 만들어 그 단계까지 그린 실제 세트와 같다. */
  function stagePreview(setName, stage) {
    var name = normalizeJamoSetName(setName);
    if (!name) {
      throw new TypeError("font-kku: stagePreview needs a jamo set name (got " + JSON.stringify(setName) + ")");
    }
    if (!PREVIEW_STAGES[stage]) {
      throw new TypeError("font-kku: stage is full40, basic24, origin8 or elements (got " + JSON.stringify(stage) + ")");
    }
    var source = { kind: "svg", assetSet: name };
    if (stage !== "full40") {
      source.cells = stage === "elements" ? [] : AUTHORING_STAGES[stage].split("");
    }
    return { mode: "svg", sources: { s: source }, defaults: { source: "s", method: "auto" } };
  }

  /* FontKku.authoringProgress(set | cellKeys) — 단계마다 그린 자모(have)·남은 자모(missing)·그 단계 밖에 그린 것(extra). 원형 8에서
   * 빠진 ㄹ을 그렸으면 지우지 않고 extra로 센다. ㆍ는 보조 원본이라 따로(helper) — 원소 그림 @dot은 직접 그린 ㆍ로 세지 않는다. */
  function authoringProgress(target) {
    var keys;
    if (Array.isArray(target)) {
      keys = target.map(String);
    } else {
      var set = JAMO_SETS[normalizeJamoSetName(target)];
      if (!set) {
        throw new TypeError("font-kku: authoringProgress needs a registered jamo set or a list of cell keys (got " + JSON.stringify(target) + ")");
      }
      keys = Object.keys(set.cells);
    }
    var drawn = Object.create(null);
    keys.forEach(function (key) {
      if (key.charAt(0) !== "@") {
        drawn[key.split("@")[0]] = true;
      }
    });
    var helper = AUTHORING_STAGES.helper;
    var stages = ["origin8", "basic24", "full40"].map(function (stage) {
      var list = AUTHORING_STAGES[stage].split("");
      return {
        stage: stage,
        total: list.filter(function (jamo) { return helper.indexOf(jamo) < 0; }).length,
        have: list.filter(function (jamo) { return drawn[jamo] && helper.indexOf(jamo) < 0; }),
        missing: list.filter(function (jamo) { return !drawn[jamo] && helper.indexOf(jamo) < 0; }),
        extra: Object.keys(drawn).filter(function (jamo) { return list.indexOf(jamo) < 0 && helper.indexOf(jamo) < 0; })
      };
    });
    var next = stages.filter(function (stage) { return stage.missing.length; })[0];
    return {
      stages: stages,
      helper: { jamo: helper, drawn: Boolean(drawn[helper]) },
      next: next ? next.stage : null
    };
  }

  function copyTraceEntry(entry) {
    var copy = {
      path: entry.path.slice(), jamo: entry.jamo, role: entry.role, source: entry.source, method: entry.method,
      recipe: entry.recipe, rules: entry.rules.slice(), result: entry.result, status: entry.status, diagnostic: entry.diagnostic
    };
    if (entry.effectiveSource) {
      copy.effectiveSource = entry.effectiveSource;
    }
    if (entry.identity) {
      copy.identity = entry.identity;
      copy.measurement = entry.measurement;
    }
    if (entry.glyph) { copy.glyph = Object.assign({}, entry.glyph); }
    /* 짓는 방식의 조각 깊이로 고른 조립식이면 그 깊이(ADR-034) */
    if (entry.composition) { copy.composition = entry.composition; }
    if (entry.reason) { copy.reason = entry.reason; }
    return copy;
  }

  /* FontKku.planJamo(jamo, options) — 자모 하나의 조립 계획과 출처 기록(ADR-025, 실험). 화면에 그리지 않는다. options:
   * design(등록 이름), set(디자인 없을 때의 칸 계약 그림 세트), role(initial|medial|final — 기본은 자음 initial·모음 medial),
   * context(cho|bar|jong — 기본은 역할에서), layout(right|bottom|split-right), hasFinal, cells(디자인 없을 때 보이는 자모 칸).
   * 획은 자모 획순의 번호(0부터)로 돌려준다. 그림이 맡지 않은 획은 alias가 그 획을 긋는 그림(원소 그림 @…·원형 그림 ㅡ·ㆍ·ㅇ, 없으면 null). */
  function planJamo(jamo, options) {
    var opts = options || {};
    var text = String(jamo === undefined || jamo === null ? "" : jamo).trim();
    var rows = hoekRow(text) || (text === DOT_JAMO ? [["dot", DOT_JAMO]] : null);
    if (!rows) {
      throw new TypeError("font-kku: planJamo needs a modern compatibility jamo (got " + JSON.stringify(jamo) + ")");
    }
    var design = null;
    if (opts.design !== undefined && opts.design !== null) {
      design = DESIGNS[normalizeJamoSetName(opts.design)] || null;
      if (!design) {
        throw new TypeError("font-kku: design " + JSON.stringify(opts.design) + " is not registered");
      }
    }
    var set = null;
    if (!design && opts.set !== undefined && opts.set !== null) {
      set = JAMO_SETS[normalizeJamoSetName(opts.set)] || null;
      if (!set || set.frame !== "box") {
        throw new TypeError("font-kku: planJamo set is a registered box-frame jamo set (got " + JSON.stringify(opts.set) + ")");
      }
    }
    var vowel = /[ㅏ-ㅣ]/.test(text);
    var role = opts.role || (vowel ? "medial" : "initial");
    if (!own(DESIGN_ROLES, role)) {
      warnOnce("font-kku: planJamo role " + JSON.stringify(role) + " is not one of initial, medial, final, standalone; rules for a role do not match");
    }
    var env = {
      design: design,
      set: set,
      host: opts.host || null,
      dynamicSources: opts.host && DYNAMIC_SOURCES ? DYNAMIC_SOURCES.get(opts.host) || null : null,
      generators: opts.generators || null,
      sheets: opts.sheets || null,
      sourceId: design ? null : set ? set.name : "primitive",
      cells: !design && Array.isArray(opts.cells) ? opts.cells.map(String) : null,
      seedValue: typeof opts.seedValue === "number" ? opts.seedValue : null,
      candidate: opts.candidate || null,
      trace: [],
      pieces: planPieces(opts, design)
    };
    var out = [];
    planRequest({
      jamo: text,
      rows: rows,
      strokes: rows.map(function (row, index) { return index; }),
      context: opts.context !== undefined ? String(opts.context) : vowel ? "" : role === "final" ? "jong" : "cho",
      rootJamo: text,
      rootRole: role,
      layout: opts.layout ? DESIGN_LAYOUTS[opts.layout] || String(opts.layout) : "",
      hasFinal: opts.hasFinal === true,
      seed: env.seedValue,
      path: [],
      binding: null,
      inherited: null,
      level: 0
    }, env, out);
    return {
      jamo: text,
      design: design ? design.name : null,
      items: out.map(function (item) {
        var result = {
          path: item.path.slice(), source: item.source, method: item.method, recipe: item.recipe,
          drawing: item.drawing || null, strokes: item.drawing ? item.strokes.slice() : [item.stroke], kind: item.kind || null,
          alias: item.drawing ? null : item.alias || null
        };
        if (item.glyph) { result.glyph = Object.assign({}, item.glyph); }
        if (item.borrow) { result.nodeFace = item.borrow.nodeFace; }
        return result;
      }),
      trace: env.trace.map(copyTraceEntry)
    };
  }

  /* FontKku.traceOf(host) — 그린 바탕 요소의 자모 노드마다 조립 기록(ADR-025 §10, 실험). 원소·그림 재료만 기록이 있다. */
  function traceOf(host) {
    var state = host ? STATE.get(host) : null;
    if (!state) {
      return null;
    }
    var meta = state.options.fontMeta || {};
    var root = getManagedRoot(host);
    var nodes = [];
    if (root && JAMO_DRAWINGS) {
      Array.prototype.forEach.call(root.querySelectorAll(DRAWN_NODES), function (node) {
        var entries = nodeTrace(node);
        if (entries) {
          var row = {
            jamo: node.getAttribute("data-jamo") || node.getAttribute("data-fy-standalone"),
            role: node.getAttribute("data-fy-role") || (node.hasAttribute("data-fy-standalone") ? "standalone" : null),
            pos: node.getAttribute("data-fy-pos"),
            requests: entries.map(copyTraceEntry)
          };
          var nodeFace = node.getAttribute("data-fy-node-face");
          if (nodeFace) {
            row.nodeFace = nodeFace;
          }
          nodes.push(row);
        }
      });
    }
    return { face: meta.face || null, design: meta.designRevision ? meta.design : null, designStatus: meta.designStatus || null, nodes: nodes };
  }

  /* 작업실이 그리기 전에 요청한 바탕 요소만 실제로 쓴 그림과 경로를 기억한다.
   * 요청 기록에는 대체 전 원천과 그리지 않은 조각도 있다. 조립을 재실행하지 않고
   * 최종 획에 연결한다. 획이나 바탕 요소를 버리면 함께 사라진다. */
  var USAGE_PARTS = null;
  function observeUsage(host, enabled) {
    if (!host || typeof WeakMap !== "function") { return; }
    if (enabled) {
      if (!USAGE_PARTS) { USAGE_PARTS = new WeakMap(); }
      if (!USAGE_PARTS.has(host)) { USAGE_PARTS.set(host, new WeakMap()); }
    } else if (USAGE_PARTS) {
      USAGE_PARTS.delete(host);
    }
  }

  function usagePart(host, hoek) {
    var parts = USAGE_PARTS && USAGE_PARTS.get(host);
    var part = parts && parts.get(hoek);
    if (!part || !host.contains(hoek)) { return null; }
    return Object.assign({}, part, { path: part.path.slice() });
  }

  function usageMeta(host) {
    var state = host && STATE.get(host);
    if (!state) { return null; }
    var options = state.options;
    var meta = options.fontMeta || {};
    var fixed = fixedLayout(meta);
    return {
      source: state.source,
      units: usageUnits(state),
      depth: Object.assign({}, options.depthOptions, { pieces: meta.compositionPieces || "none" }),
      initialContext: fixed && fixed.draw.initial || null,
      designRevision: meta.designRevision,
      setRevision: options.setRevision
    };
  }


  /* ── §9 해석기(ADR-025 §3–4) ── 생성 표 rule-resolution, 조립 계획 planRequest(소스·조립식·조각·대체), 디자인 요청 designRequests */
  /* ── 해석기(ADR-025 §3–4) ─────────────────────────────────────
   * DOM 없이 자모 하나의 조립 계획을 낸다. 요청은 { jamo, strokes(뼈대 획 — 계획은 개수와 차례만 본다), context(cho·bar·jong),
   * rootJamo·rootRole·layout·hasFinal(규칙 맞추기), path(조각 경로), binding(위 조립식이 이 조각에 준 값), inherited(위 요청의
   * 소스), level }. 환경은 { design(없으면 지금 설정 그대로), set·sourceId·depth(디자인 없을 때의 그림 세트와 그리는 깊이), trace }.
   * 결과 항목은 원소 출력이 받는 { drawing, strokes } · { stroke, kind, index, alias }에 그림 세트(set)와 출처(path·source·method·recipe)를
   * 더한 것이다. 디자인이 없으면 ADR-024 §5 차례 그대로다 — 그림 → 짝 → 가획 조상 → 천지인 → 원소 그림 → 원형 그림 → CSS 상자. */
  var PLAN_LEVELS = 12;
  var AUTO_BUNDLE = { method: "auto", recipe: null, bindings: null };
  var PAIR_OPERATIONS = { double: true, "final-pair": true, compose: true };
  var JAMO_DRAWINGS = typeof WeakMap === "function" ? new WeakMap() : null;
  function nodeTrace(node) {
    var info = JAMO_DRAWINGS && JAMO_DRAWINGS.get(node);
    return info && info.trace;
  }

  /* BEGIN GENERATED: scripts/build_rule_resolution.js — rule-resolution */
  /* BEGIN SHARED SOURCE REFERENCES */
  /* 목록에만 둔 원천은 제외하고 문장 밖의 받침과 조각의 대체 경로까지 찾는다.
   * 작업실·코어는 정규화한 규칙을, 등록 전 JSON을 거절하는 내보내기는 원문을 읽는다. */
  function visitSourceReferences(design, record, raw) {
    var seen = raw ? new Set() : null;
    function fallbacks(list, path, role) {
      if (!Array.isArray(list)) { return; }
      list.forEach(function (id, i) { record(id, path + "[" + i + "]", role, true); });
    }
    function visitApply(apply, path, role) {
      if (!apply || typeof apply !== "object") { return; }
      if (seen) {
        if (seen.has(apply)) { return; }
        seen.add(apply);
      }
      if (apply.source) { record(apply.source, path + ".source", role, false); }
      fallbacks(apply.fallbackSources, path + ".fallbackSources", role);
      var bindings = raw ? apply.bindings : apply.bundle && apply.bundle.bindings;
      if (!bindings || typeof bindings !== "object") { return; }
      Object.keys(bindings).forEach(function (part) {
        visitApply(bindings[part], path + ".bindings." + part, role);
      });
    }
    if (design.defaults) { record(design.defaults.source, "defaults.source", null, false); }
    Object.keys(design.roleSources || {}).forEach(function (role) {
      record(design.roleSources[role], "roleSources." + role, role, false);
    });
    if (Array.isArray(design.rules)) {
      design.rules.forEach(function (rule, i) {
        if (!rule) { return; }
        visitApply(raw ? rule.apply : rule, "rules[" + i + "](" + rule.id + ").apply",
          raw ? rule.match && rule.match.role : rule.role);
      });
    }
    fallbacks(design.fallback && design.fallback.sourceIds, "fallback.sourceIds", null);
  }
  /* END SHARED SOURCE REFERENCES */

  /* 키 차례가 정해진 직렬화 — 같은 내용이면 같은 revision */
  function stableJson(value) {
    if (Array.isArray(value)) {
      return "[" + value.map(stableJson).join(",") + "]";
    }
    if (value && typeof value === "object") {
      var keys = Object.keys(value).sort();
      var out = "{";
      for (var i = 0; i < keys.length; i += 1) {
        var key = keys[i];
        out += (i ? "," : "") + JSON.stringify(key) + ":" + stableJson(value[key]);
      }
      return out + "}";
    }
    return JSON.stringify(value === undefined ? null : value);
  }

  function fnv1a(text) {
    var hash = 0x811c9dc5;
    for (var i = 0; i < text.length; i += 1) {
      hash ^= text.charCodeAt(i);
      hash = Math.imul ? Math.imul(hash, 0x01000193) >>> 0 : (hash * 0x01000193) >>> 0;
    }
    return ("0000000" + hash.toString(16)).slice(-8);
  }

  /* 디자인은 JSON 데이터다 — 자기를 가리키는 고리(작업실 상태 객체를 그대로 넘긴 경우 등)나 BigInt가 있으면 그 자리를 돌려준다.
   * revision은 입력 전체의 직렬화(stableJson)라 고리를 만나면 스택이 넘친다. 같은 객체를 여러 곳에서 가리키는 것(고리 아님)은 괜찮다 */
  function designDataProblem(value, path, ancestors) {
    if (typeof value === "bigint") {
      return { path: path, message: "is a BigInt" };
    }
    if (!value || typeof value !== "object") {
      return null;
    }
    if (ancestors.indexOf(value) >= 0) {
      return { path: path, message: "refers back to itself" };
    }
    ancestors.push(value);
    var list = Array.isArray(value);
    var keys = list ? value.map(function (item, index) { return index; }) : Object.keys(value);
    var found = null;
    for (var i = 0; i < keys.length && !found; i += 1) {
      var key = keys[i];
      var child = value[key];
      if (typeof child === "bigint" || (child && typeof child === "object")) {
        found = designDataProblem(child, list ? path + "[" + key + "]" : (path ? path + "." : "") + key, ancestors);
      }
    }
    ancestors.pop();
    return found;
  }

  /* 검사를 통과해 동결할 규칙만 배열의 수명 동안 찾는다. 작은 목록은 표 없이 읽는다. */
  var RULE_CANDIDATES = new WeakMap();
  var RULE_INDEX_MIN = 8;
  var RULE_HEADS = 52;

  /* ㄱ부터 ㅣ까지 51칸과 나머지 한 칸. 실제 일치는 원래 자모 값으로 판단한다. */
  function ruleHead(jamo) {
    var n = typeof jamo === "string" ? jamo.charCodeAt(0) - 0x3131 : -1;
    return n >= 0 && n < RULE_HEADS - 1 ? n : RULE_HEADS - 1;
  }

  /* 앞에는 자모별 첫 규칙, 뒤에는 각 규칙 다음에 오는 같은 자모의 순번을 둔다.
   * 순번에 1을 더해 두므로 0은 끝이다. 뒤에서부터 이으면 앞에서부터 읽는다. */
  function ruleLinks(rules) {
    if (rules.length < RULE_INDEX_MIN) { return null; }
    var Links = rules.length <= 0xffff ? Uint16Array : Uint32Array;
    var links = new Links(RULE_HEADS + rules.length);
    for (var i = rules.length - 1; i >= 0; i -= 1) {
      var head = ruleHead(rules[i].jamo);
      links[RULE_HEADS + i] = links[head];
      links[head] = i + 1;
    }
    return links;
  }

  /* 바깥쪽과 안쪽 모두 입력 차례를 지켜 첫 오류와 모은 오류의 순서를 보존한다.
   * 유효하지 않은 규칙을 걸러 낸 뒤에도 오류 경로는 원본의 순번을 가리킨다. */
  function checkRuleConflicts(rules, ruleIndex, check) {
    if (rules.length < 2) { return; }
    var links = ruleLinks(rules);
    var signatures;
    function next(i) {
      return links ? links[RULE_HEADS + i] - 1 : i + 1;
    }
    function signature(value) {
      if (!signatures) { signatures = new Map(); }
      if (!signatures.has(value)) { signatures.set(value, stableJson(value)); }
      return signatures.get(value);
    }
    for (var i = 0; i < rules.length; i += 1) {
      var a = rules[i];
      for (var j = next(i); j >= 0 && j < rules.length; j = next(j)) {
        var b = rules[j];
        var together = a.jamo === b.jamo && a.specificity === b.specificity &&
          (!a.role || !b.role || a.role === b.role) && (!a.layout || !b.layout || a.layout === b.layout) &&
          (a.hasFinal === null || b.hasFinal === null || a.hasFinal === b.hasFinal);
        if (!together) { continue; }
        var where = "rules[" + ruleIndex[j] + "]";
        if (a.source && b.source && a.source !== b.source) {
          check.fail("DESIGN_RULE_CONFLICT", where, "rules " + a.id + " and " + b.id + " pick different sources for the same request");
        }
        if (a.bundle && b.bundle && signature(a.bundle) !== signature(b.bundle)) {
          check.fail("DESIGN_RULE_CONFLICT", where, "rules " + a.id + " and " + b.id + " pick different constructions for the same request");
        }
        if (a.fallbackSources && b.fallbackSources && signature(a.fallbackSources) !== signature(b.fallbackSources)) {
          check.fail("DESIGN_RULE_CONFLICT", where, "rules " + a.id + " and " + b.id + " pick different fallbackSources for the same request");
        }
      }
    }
    if (links && !check.collect && !check.errors.length) { RULE_CANDIDATES.set(rules, links); }
  }

  var RULE_RESOLUTION = (function () {
    function fits(rule, req) {
      return rule.jamo === req.jamo && (!rule.role || rule.role === req.rootRole) &&
        (!rule.layout || rule.layout === req.layout) && (rule.hasFinal === null || rule.hasFinal === req.hasFinal);
    }

    function winner(design, req, field) {
      var rules = design.rules;
      if (rules.length === 0) { return null; }
      var best = null;
      function consider(rule) {
        if (rule[field] && fits(rule, req) && (!best || rule.specificity > best.specificity)) {
          best = rule;
        }
      }
      /* 외부에서 건넨 목록은 다음 호출 전에 바뀔 수 있다. */
      var links = rules.length >= RULE_INDEX_MIN && RULE_CANDIDATES.get(rules);
      if (links && req) {
        for (var i = links[ruleHead(req.jamo)] - 1; i >= 0; i = links[RULE_HEADS + i] - 1) {
          consider(rules[i]);
        }
      } else {
        rules.forEach(consider);
      }
      return best;
    }

    function choice(kind, name, value, rule) {
      return { kind: kind, winner: name, value: value, rule: rule || null };
    }

    function source(design, req) {
      if (req.binding && req.binding.source) {
        return choice("binding", "binding", req.binding.source);
      }
      var rule = winner(design, req, "source");
      if (rule) { return choice("rule", rule.id, rule.source, rule); }
      if (req.inherited) { return choice("inherited", "inherited", req.inherited); }
      if (design.roleSources[req.rootRole]) {
        return choice("role", "roleSources." + req.rootRole, design.roleSources[req.rootRole]);
      }
      return choice("defaults", "defaults", design.defaults.source || null);
    }

    function bundle(design, req) {
      if (req.binding && req.binding.bundle) {
        return choice("binding", "binding", req.binding.bundle);
      }
      var rule = winner(design, req, "bundle");
      if (rule) { return choice("rule", rule.id, rule.bundle, rule); }
      return choice("defaults", "defaults", { method: design.defaults.method || "auto", recipe: null, bindings: null });
    }

    function fallbacks(design, req) {
      var rule = winner(design, req, "fallbackSources");
      return rule ? choice("rule", rule.id, rule.fallbackSources.slice(), rule) :
        choice("defaults", "fallback.sourceIds", (design.fallback.sourceIds || []).slice());
    }

    return { fits: fits, winner: winner, source: source, bundle: bundle, fallbacks: fallbacks };
  })();
  /* END GENERATED: scripts/build_rule_resolution.js — rule-resolution */

  function winningRule(design, req, field) {
    return RULE_RESOLUTION.winner(design, req, field);
  }

  function requestSource(design, req, why) {
    var choice = RULE_RESOLUTION.source(design, req);
    if (choice.kind === "binding" || choice.kind === "rule") { why.push(choice.winner); }
    return choice.value;
  }

  function requestBundle(design, req, why) {
    var choice = RULE_RESOLUTION.bundle(design, req);
    if (choice.kind === "binding" || choice.kind === "rule") { why.push(choice.winner); }
    return choice.value;
  }

  function sourceSet(design, sourceId) {
    var source = design.sources[sourceId];
    return source && source.kind === "svg" ? JAMO_SETS[source.set] || null : null;
  }

  /* 가획 조립식의 base(그 위 계통은 자모마다 기본 조립식을 따라 올라간다) */
  function addBase(recipeId) {
    var recipe = recipeId ? JAMO_RECIPES[recipeId] : null;
    return recipe && recipe.operation === "add" ? recipe.parts[0].jamo : null;
  }

  var DOT_JAMO = "\u318D";

  /* 호환 자모 → 조합용 자모(초성·중성·종성) — 상자 조각이 제 뼈대를 찾을 때 */
  var CONJOINING_OF = null;
  function conjoiningOf(compat, kind) {
    if (!CONJOINING_OF) {
      CONJOINING_OF = { initial: {}, medial: {}, final: {} };
      [["initial", 0x1100, 0x1112], ["medial", 0x1161, 0x1175], ["final", 0x11A8, 0x11C2]].forEach(function (range) {
        for (var code = range[1]; code <= range[2]; code += 1) {
          var conj = String.fromCharCode(code);
          if (JAMO_TO_COMPAT[conj]) {
            CONJOINING_OF[range[0]][JAMO_TO_COMPAT[conj]] = conj;
          }
        }
      });
    }
    return CONJOINING_OF[kind][compat] || null;
  }

  /* 조각 자모의 제 뼈대(한 묶음) — 모음은 중성, 받침 문맥이면 종성, 아니면 초성(@cho·@bar) */
  function ownSkeleton(compat, context) {
    var vowel = /[\u314F-\u3163]/.test(compat);
    var key = vowel ? conjoiningOf(compat, "medial") :
      context === "jong" ? conjoiningOf(compat, "final") : (conjoiningOf(compat, "initial") || "") + (context === "bar" ? "@bar" : "@cho");
    var groups = key ? SKELETONS[key] : null;
    return groups && groups.length === 1 ? groups[0][1] : null;
  }

  /* 획 묶음의 중심선 범위 [x0, y0, x1, y1](뼈대 0–1 좌표, 원은 중심 ± 반지름) */
  function strokesExtent(strokes) {
    var box = [Infinity, Infinity, -Infinity, -Infinity];
    strokes.forEach(function (stroke) {
      (stroke.ring ? [[stroke.ring[0] - stroke.ring[2], stroke.ring[1] - stroke.ring[3], stroke.ring[0] + stroke.ring[2], stroke.ring[1] + stroke.ring[3]]] : stroke)
        .forEach(function (piece) {
          box[0] = Math.min(box[0], piece[0], piece[2]);
          box[1] = Math.min(box[1], piece[1], piece[3]);
          box[2] = Math.max(box[2], piece[0], piece[2]);
          box[3] = Math.max(box[3], piece[1], piece[3]);
        });
    });
    return box;
  }

  /* 조각 자모의 제 뼈대를 대상 획 묶음의 중심선 범위에 맞춘다(원소 재료의 조립식, ADR-034 §4). 한 축이 0(곧은 획 하나)이면 그 축은
   * 대상의 가운데로, 원은 범위 비로 늘인다 */
  function fitSkeleton(own, target) {
    var from = strokesExtent(own);
    var to = strokesExtent(target);
    var axis = function (a0, a1, b0, b1) {
      var span = a1 - a0;
      return span > 1e-9 ? function (v) { return b0 + (v - a0) / span * (b1 - b0); } : function () { return (b0 + b1) / 2; };
    };
    var sx = from[2] - from[0] > 1e-9 ? (to[2] - to[0]) / (from[2] - from[0]) : 1;
    var sy = from[3] - from[1] > 1e-9 ? (to[3] - to[1]) / (from[3] - from[1]) : 1;
    var mx = axis(from[0], from[2], to[0], to[2]);
    var my = axis(from[1], from[3], to[1], to[3]);
    return own.map(function (stroke) {
      if (stroke.ring) {
        return { ring: [mx(stroke.ring[0]), my(stroke.ring[1]), stroke.ring[2] * sx, stroke.ring[3] * sy] };
      }
      return stroke.map(function (piece) { return [mx(piece[0]), my(piece[1]), mx(piece[2]), my(piece[3]), piece[4], piece[5]]; });
    });
  }

  /* 짓는 방식의 조각 깊이(ADR-034 §2): 그 깊이 표가 이 자모에 조립식을 두고, 자모마다 고른 디자인 규칙·조각 binding이 없을 때만 —
   * pieces는 맨 위 요청만 한 번, origins는 조각 안에서도. 지정한 조합처럼 원본 그림이 있어도 조각으로 짓는다 */
  function levelBundle(env, req, design) {
    var depth = env.pieces;
    if (!depth || !RECIPE_LEVELS[depth] || (depth === "pieces" && req.level > 0) || req.binding) {
      return null;
    }
    var recipe = RECIPE_LEVELS[depth][req.jamo];
    if (!recipe) {
      return null;
    }
    if (design && RULE_RESOLUTION.bundle(design, req).kind !== "defaults") {
      return null;
    }
    return { method: "compose", recipe: recipe, bindings: null, level: depth };
  }

  function strokeIntoBox(stroke, box) {
    var x = function (u) { return box[0] + u * (box[2] - box[0]); };
    var y = function (v) { return box[1] + v * (box[3] - box[1]); };
    if (stroke.ring) {
      return { ring: [x(stroke.ring[0]), y(stroke.ring[1]), stroke.ring[2] * (box[2] - box[0]), stroke.ring[3] * (box[3] - box[1])] };
    }
    return stroke.map(function (piece) { return [x(piece[0]), y(piece[1]), x(piece[2]), y(piece[3]), piece[4], piece[5]]; });
  }

  /* place 조각의 자리(ADR-025 §5): strokes는 대상 획 묶음, segments는 획 안 마디, box는 대상 뼈대 좌표의 상자에 조각 자모의 제
   * 뼈대를 맞춘다. 획 묶음은 놓을 자리의 참조다 — 원본의 획을 잘라 쓰라는 뜻이 아니다. 계획만 낼 때(geometry 없음)는 번호만.
   * box의 0–1은 노드가 아니라 요청 획의 범위다 — 맨 위 ㅂ은 노드 그대로, ㅃ·ㄼ·ㅄ 안의 ㅂ·머리 음절의 ㅂ은 제 자리 */
  function placedStrokes(req, rows, part, geometry, ownFit) {
    var at = part.at;
    var orders = req.orders || req.strokes.map(function (stroke, index) { return index; });
    var picked = { strokes: [], rows: [], orders: [] };
    if (at.strokes || at.segments) {
      (at.strokes || at.segments).forEach(function (ref) {
        var index = at.strokes ? ref : ref[0];
        var stroke = req.strokes[index];
        picked.strokes.push(at.segments && geometry && Array.isArray(stroke) ? [stroke[ref[1]]] : stroke);
        picked.rows.push(rows[index]);
        picked.orders.push(orders[index]);
      });
      /* 원소 재료가 고른 조립식을 따른다(ADR-034 §4 — ADR-025 §5의 "재료 없이도 따른다"): 조각 자모의 제 뼈대 획을 그 획 묶음의
       * 자리(중심선 범위)에 맞춰 긋는다 — ㅎ = ㅗ + ㅇ이면 위는 ㅗ의 점·가로획, 아래는 ㅇ. 그림·글꼴 재료는 지금처럼 그 자리에 그림을
       * 맞춘다. 제 뼈대가 없는 조각(점 ㆍ)은 대상 획 그대로다 */
      if (ownFit && geometry) {
        var mine = ownSkeleton(part.jamo, req.context);
        var mineRows = hoekRow(part.jamo);
        if (mine && mineRows && mine.length === mineRows.length && picked.strokes.length) {
          return { strokes: fitSkeleton(mine, picked.strokes), rows: mineRows.slice(), orders: mineRows.map(function () { return null; }) };
        }
      }
      return picked;
    }
    var own = geometry ? ownSkeleton(part.jamo, req.context) : null;
    var box = at.box;
    if (own) {
      var range = strokesExtent(req.strokes);
      var x = function (u) { return range[0] + u * (range[2] - range[0]); };
      var y = function (v) { return range[1] + v * (range[3] - range[1]); };
      box = [x(at.box[0]), y(at.box[1]), x(at.box[2]), y(at.box[3])];
    }
    picked.rows = hoekRow(part.jamo) || [];
    picked.strokes = picked.rows.map(function (row, index) {
      return own ? strokeIntoBox(own[index], box) : index;
    }).filter(function (stroke) { return stroke !== undefined; });
    picked.orders = picked.rows.map(function () { return null; });
    return picked;
  }

  /* planJamo의 조각 깊이: opts.pieces(none·pieces·origins) > opts.composition(프리셋) > 디자인 composition. 모르는 값은 TypeError */
  function planPieces(opts, design) {
    if (opts.pieces !== undefined && opts.pieces !== null) {
      if (!own(COMPOSITION_PIECES, opts.pieces)) {
        throw new TypeError("font-kku: planJamo pieces is none, pieces or origins (got " + JSON.stringify(opts.pieces) + ")");
      }
      return opts.pieces === "none" ? "" : opts.pieces;
    }
    if (opts.composition !== undefined && opts.composition !== null) {
      if (!own(COMPOSITION_PRESETS, opts.composition)) {
        throw new TypeError("font-kku: planJamo composition is a preset (" + Object.keys(COMPOSITION_PRESETS).join(", ") + ")");
      }
      var preset = COMPOSITION_PRESETS[opts.composition];
      return preset && preset.pieces !== "none" ? preset.pieces : "";
    }
    var axes = design ? designCompositionAxes(design.composition) : null;
    return axes && axes.pieces && axes.pieces !== "none" ? axes.pieces : "";
  }

  function fontGlyphChoice(source, req, env) {
    if (!source.glyphs) { return null; }
    var matches = source.glyphs.filter(function (entry) { return entry.jamo === req.jamo && (!entry.role || entry.role === req.rootRole); });
    var mapping = matches.filter(function (entry) { return entry.role; })[0] || matches[0];
    if (!mapping) { return null; }
    var selected = mapping.selected;
    var reason = selected ? "selected" : "default";
    if (mapping.locked) {
      reason = "locked";
    } else if (env.candidate && !req.path.length) {
      selected = env.candidate;
      reason = "css";
    } else if (typeof env.seedValue === "number" && isFinite(env.seedValue)) {
      selected = mapping.candidates[Math.min(mapping.candidates.length - 1, Math.floor(Math.max(0, env.seedValue) * mapping.candidates.length))].id;
      reason = "seed";
    }
    var candidate = selected ? mapping.candidates.filter(function (entry) { return entry.id === selected; })[0] : mapping.candidates[0];
    return candidate ? { text: candidate.text, candidate: candidate.id, selection: reason } : { error: "GLYPH_CANDIDATE_MISSING" };
  }

  /* 그림 세트에서 원형 8이나 기본 24처럼 일부 칸만 열어 보일 수 있다(ADR-025 §7). */
  function visibleCells(env, id) {
    var source = env.design && env.design.sources[id];
    return (env.design ? source && source.cells : env.cells) || null;
  }

  /* 그림이 맡지 않은 획의 그림 열쇠(ADR-025 §7): 세트의 원소 그림(@line·@dot·@ring)이 먼저, 그 종류가 없으면 보이는 원형
   * 그림 — 선은 ㅡ(마디마다 돌려 놓는다), 점은 ㆍ(없으면 ㅡ), 동그라미는 ㅇ. 원형 8만 그린 세트의 가획·짧은 모음 획도 그 세트의
   * 손으로 그린다. 없으면 null(CSS 상자) */
  function strokeAlias(req, rows, index, itemSet, depth) {
    var kind = rows[index] && rows[index][0];
    if (!itemSet) {
      return null;
    }
    if (kind === "ring" || (req.strokes[index] && req.strokes[index].ring)) {
      return boxDrawing(itemSet, "@ring", "", null) || boxDrawing(itemSet, "ㅇ", req.context, depth);
    }
    return (kind === "dot" ? boxDrawing(itemSet, "@dot", "", null) : null) || boxDrawing(itemSet, "@line", "", null) ||
      (kind === "dot" ? boxDrawing(itemSet, DOT_JAMO, "", depth) : null) || boxDrawing(itemSet, "ㅡ", "", depth);
  }

  function strokeItem(req, rows, index, itemSet, depth) {
    return { stroke: req.strokes[index], kind: rows[index] && rows[index][0], index: index,
      order: req.orders ? req.orders[index] : index, row: rows[index] || null, alias: strokeAlias(req, rows, index, itemSet, depth) };
  }

  /* 획별 글자 후보도 원래 요청의 원천에서 고른다. 대체 재료를 찾은 뒤의 원천은 effectiveSource에 따로 있다. */
  function mappedStroke(req, env, entry, rows, index) {
    var source = env.design && env.design.sources[entry.source];
    if (!source || !source.glyphs) { return null; }
    var row = rows[index] || [];
    var compat = row[1] === "ㅣ" || row[1] === "ㅡ" ? row[1] : row[0] === "ring" ? "ㅇ" : row[0] === "dot" ? DOT_JAMO : row[0] === "v" ? "ㅣ" : "ㅡ";
    var choice = fontGlyphChoice(source, Object.assign({}, req, { jamo: compat, path: req.path.concat("stroke-" + index) }), env);
    if (!choice || choice.error) {
      entry.status = "error";
      entry.diagnostic = "GLYPH_MAPPING_MISSING";
      return null;
    }
    var item = { drawing: choice.text, strokes: [req.strokes[index]], font: true, glyph: choice };
    if (env.materialCSS) { item.materialJamo = compat; item.materialPath = req.path.concat("stroke-" + index); }
    return item;
  }

  function planRequest(req, env, out) {
    var design = env.design;
    var why = [];
    var sourceId = design ? requestSource(design, req, why) : env.sourceId;
    var set = design ? sourceSet(design, sourceId) : env.set;
    var bundle = design ? requestBundle(design, req, why) : AUTO_BUNDLE;
    var leveled = levelBundle(env, req, design);
    if (leveled) {
      bundle = leveled;
    }
    var depth = visibleCells(env, sourceId);
    var entry = {
      path: req.path, jamo: req.jamo, role: req.rootRole || null, source: sourceId, method: bundle.method,
      recipe: null, rules: why, result: "strokes", status: "ok", diagnostic: null
    };
    if (leveled) {
      entry.composition = leveled.level;
    }
    if (design && design.sources[sourceId].kind === "svg" && !set) {
      entry.status = "pending";
    }
    /* 조립할 재료가 있는가 — 그림 세트, 또는 글꼴(조각마다 낱자) */
    var material = set || (design && design.sources[sourceId].kind === "font");
    var first = env.trace.length;
    env.trace.push(entry);
    var push = function (item, itemSet, itemSource) {
      item.set = itemSet;
      item.path = req.path;
      item.source = itemSource || sourceId;
      item.method = bundle.method;
      item.recipe = entry.recipe;
      if (env.materialCSS && item.glyph) {
        item.material = {jamo: item.materialJamo || req.jamo, root: req.rootJamo, role: req.rootRole,
          path: item.materialPath || req.path.slice(), source: item.source};
        item.materialTrace = env.trace.indexOf(entry);
        delete item.materialJamo;
        delete item.materialPath;
      }
      out.push(item);
    };
    var rows = req.rows || hoekRow(req.jamo) || [];
    var oneByOne = function (itemSet, itemSource) {
      req.strokes.forEach(function (stroke, index) {
        var from = rows[index] ? rows[index][1] : "";
        /* 천지인 — ㅣ·ㅡ에서 온 획은 그 그림. 그 획이 속한 자모(letter)를 싣는다 — 그림 열쇠는 ㅡ·ㅣ라, 없으면 통짜 합자 모음
         * 맞춤(fitFixedParts·squareSpanGroups)이 ㅗ·ㅜ 가로획을 뒤 조각으로 갈라 과가 거 꼴이 됐다(records-16) */
        var base = from === "ㅣ" || from === "ㅡ" ? boxDrawing(itemSet, from, "", depth) : null;
        var mapped = mappedStroke(req, env, entry, rows, index);
        if (mapped) {
          push(mapped, null, itemSource);
        } else if (base) {
          push({ drawing: base, strokes: [stroke], letter: rows[index] ? rows[index][2] : null }, itemSet, itemSource);
        } else {
          push(strokeItem(req, rows, index, itemSet, depth), itemSet, itemSource);
        }
      });
    };
    var lastFailure = null;
    var direct = function (fromSet, fromSource) {
      var effectiveId = fromSource || sourceId;
      var source = design && design.sources[effectiveId];
      if (design && design.isMixed && source && source.kind === "primitive") {
        entry.result = "direct";
        oneByOne(null, effectiveId);
        return true;
      }
      if (source && source.kind === "generator") {
        var attached = env.dynamicSources && typeof env.dynamicSources.get === "function"
          ? env.dynamicSources.get(source.generatorId)
          : (env.generators && env.generators[source.generatorId]);
        if (!attached) {
          lastFailure = "DYNAMIC_GENERATOR_UNATTACHED";
          return false;
        }
        if (attached.revision !== source.revision) {
          lastFailure = "DYNAMIC_VERSION_MISMATCH";
          return false;
        }
        if (typeof attached.resolve !== "function") {
          lastFailure = "DYNAMIC_GENERATOR_UNATTACHED";
          return false;
        }
        var genRes = attached.resolve(req, source);
        if (!genRes || !genRes.ok) {
          lastFailure = (genRes && genRes.diagnostic) || "DYNAMIC_CELL_INVALID";
          return false;
        }
        entry.result = "direct";
        push({ drawing: genRes.key, strokes: req.strokes }, genRes.set, fromSource);
        return true;
      }
      if (source && source.kind === "sprite") {
        var sheetMeta = resolveSpriteSheetMeta(source, env);
        var borrowRes = resolveSpriteBorrow(source, req, sheetMeta, null);
        if (!borrowRes || !borrowRes.ok) {
          lastFailure = (borrowRes && borrowRes.diagnostic) || "SPRITE_SHEET_UNAVAILABLE";
          return false;
        }
        if (borrowRes.nodeFace === "svg") {
          var vecSetName = spriteVectorSet(source, sheetMeta);
          var vecSet = vecSetName ? JAMO_SETS[vecSetName] : null;
          var cellKey = borrowRes.provenance && borrowRes.provenance.cellKey;
          if (!vecSet || !cellKey || !vecSet.cells[cellKey]) {
            lastFailure = "SPRITE_CELL_MISSING";
            return false;
          }
          entry.result = "direct";
          push({ drawing: cellKey, strokes: req.strokes, borrow: borrowRes }, vecSet, fromSource);
          return true;
        }
        var sheetUrl = sheetMeta && sheetMeta.url ? sheetMeta.url : null;
        if (!sheetUrl) {
          lastFailure = "SPRITE_SHEET_UNAVAILABLE";
          return false;
        }
        var dims = borrowRes.cellRect && sheetMeta ? {
          cols: (sheetMeta.grid && sheetMeta.grid.cols) || sheetMeta.cols || 21,
          rows: (sheetMeta.grid && sheetMeta.grid.rows) || sheetMeta.rows || 6,
          width: sheetMeta.width || (((sheetMeta.grid && sheetMeta.grid.cols) || sheetMeta.cols || 21) * (sheetMeta.cellPx || 100)),
          height: sheetMeta.height || (((sheetMeta.grid && sheetMeta.grid.rows) || sheetMeta.rows || 6) * (sheetMeta.cellPx || 100))
        } : { cols: 21, rows: 6, width: 2100, height: 600 };
        var parsedCell = borrowRes.provenance && borrowRes.provenance.cellKey ? parseSpriteCellCoords(borrowRes.provenance.cellKey, dims) : null;
        entry.result = "direct";
        push({
          drawing: (borrowRes.provenance && borrowRes.provenance.cellKey) || borrowRes.sliceKey,
          strokes: req.strokes,
          sprite: true,
          borrow: {
            nodeFace: "sprite",
            paint: borrowRes.paint || "image",
            paintAuto: !source.paint || source.paint === "auto",
            rendering: borrowRes.rendering || "auto",
            slice: source.slices[borrowRes.sliceKey],
            sliceKey: borrowRes.sliceKey,
            cellRect: borrowRes.cellRect,
            placement: borrowRes.placement,
            sheetUrl: sheetUrl,
            sheetRevision: sheetMeta.revision || source.revision || null,
            sheetSerial: sheetMeta.serial || 0,
            sheetDims: dims,
            cellRow: parsedCell ? parsedCell.row : null,
            cellCol: parsedCell ? parsedCell.col : null,
            isRaster: Boolean(borrowRes.capabilities && borrowRes.capabilities.isRaster)
          }
        }, null, fromSource);
        return true;
      }
      var font = source && source.kind === "font";
      if (font) {
        var glyph = fontGlyphChoice(source, req, env);
        if (source.glyphs && !glyph) {
          if (env.candidate && !req.path.length) {
            entry.status = "error"; entry.result = "none"; entry.diagnostic = "GLYPH_CANDIDATE_MISSING";
            return true;
          }
          return false;
        }
        if (glyph && glyph.error) {
          entry.status = "error";
          entry.result = "none";
          entry.diagnostic = glyph.error;
          return true;
        }
        /* 글꼴 글자 재료(ADR-025 §9): 글꼴에 그 자모가 있다고 보고 낱자를 쓴다 — 실제 글자인지는 측정 뒤 identity로 알린다 */
        entry.result = "direct";
        if (glyph) { entry.glyph = glyph; }
        push({ drawing: glyph ? glyph.text : req.jamo, strokes: req.strokes, font: true, glyph: glyph }, null, fromSource);
        return true;
      }
      /* 점(ㆍ)은 세트에 칸이 없으면 원소 그림 @dot을 쓴다(ADR-025 §7) */
      var cells = fromSource ? visibleCells(env, fromSource) : depth;
      var key = boxDrawing(fromSet, req.jamo, req.context, cells) ||
        (req.jamo === DOT_JAMO ? boxDrawing(fromSet, "@dot", "", cells) : null);
      if (key) {
        entry.result = "direct";
        push({ drawing: key, strokes: req.strokes }, fromSet, fromSource);
      }
      return Boolean(key);
    };
    if (req.ancestors && req.ancestors.indexOf(req.jamo) >= 0) {
      entry.status = "error";
      entry.diagnostic = "RECIPE_CYCLE";
      oneByOne(null);
      return;
    }
    if (req.level > PLAN_LEVELS) {
      entry.status = "error";
      entry.diagnostic = "RECIPE_DEPTH";
      oneByOne(null);
      return;
    }

    /* 연결한 함수에는 화면에 놓이는 자모마다 한 번 묻는다. 고정 모양과 네모꼴 글꼴(sebul·gothic)의 통짜 합자 모음은 조각(ㅗ + ㅏ)으로
     * 묻는다 — 한 그림이면 조각 자리로 옮길 수 없다. attachSource는 이때 ㅘ를 한 번 묻는다. 함수가 맡지 않거나(null) 실패하면 그 자모만 기본 획으로 잇고, 실패한 까닭은 기록에 남긴다 */
    if (env.program && req.ask && !req.compose) {
      var made = env.program(req);
      if (made && made.key && made.set) {
        entry.source = "generated";
        entry.result = "direct";
        push({ drawing: made.key, strokes: req.strokes }, made.set, entry.source);
        return;
      }
      if (made && made.diagnostic) {
        entry.status = "degraded";
        entry.diagnostic = made.diagnostic;
      }
    }
    if (bundle.method !== "compose" && !req.compose && direct(set)) {
      return;
    }
    var tryFallbackOrMissing = function () {
      if (req.autoProbe) {
        entry.status = "error";
        entry.diagnostic = lastFailure || "SOURCE_MISSING";
        if (lastFailure) { entry.reason = lastFailure; }
        entry.result = "none";
        return;
      }
      var rule = winningRule(design, req, "fallbackSources");
      var fallbacks = (rule && rule.fallbackSources) || design.fallback.sourceIds;
      for (var f = 0; f < fallbacks.length; f += 1) {
        if (fallbacks[f] !== sourceId && direct(sourceSet(design, fallbacks[f]), fallbacks[f])) {
          if (rule && why.indexOf(rule.id) < 0) { why.push(rule.id); }
          entry.status = "degraded";
          entry.diagnostic = "SOURCE_FALLBACK";
          entry.effectiveSource = fallbacks[f];
          if (lastFailure) { entry.reason = lastFailure; }
          return;
        }
      }
      entry.status = "error";
      entry.diagnostic = "SOURCE_MISSING";
      if (lastFailure) { entry.reason = lastFailure; }
      entry.result = "none";
      if (design.fallback.allowPrimitive) {
        entry.result = "primitive";
        oneByOne(null);
      }
    };
    if (bundle.method === "direct") {
      /* 직접: 승인된 대체 소스의 같은 자모까지만 — 분해하지 않는다 */
      tryFallbackOrMissing();
      return;
    }

    var recipe = JAMO_RECIPES[bundle.recipe || RECIPE_DEFAULTS[req.jamo]] || null;
    var isAutoCompose = Boolean(design && design.isMixed && bundle.method !== "compose");
    var child = function (part, picked) {
      return {
        jamo: part.jamo,
        strokes: picked.strokes,
        rows: picked.rows,
        orders: picked.orders,
        context: req.context,
        rootJamo: req.rootJamo,
        rootRole: req.rootRole,
        layout: req.layout,
        hasFinal: req.hasFinal,
        path: req.path.concat(part.id),
        binding: bundle.bindings ? bundle.bindings[part.id] || null : null,
        inherited: design ? sourceId : null,
        ancestors: (req.ancestors || []).concat(req.jamo),
        autoProbe: Boolean(req.autoProbe || isAutoCompose),
        level: req.level + 1,
        ask: Boolean(req.ask && req.compose)
      };
    };
    var finishComposition = function (mark) {
      var childTraces = env.trace.slice(first + 1);
      var childFailed = childTraces.some(function (traced) {
        return traced.status === "error";
      });
      if (isAutoCompose) {
        var hardChildError = childTraces.filter(function (traced) {
          return traced.diagnostic === "RECIPE_CYCLE" || traced.diagnostic === "RECIPE_DEPTH" || traced.diagnostic === "GLYPH_CANDIDATE_MISSING";
        })[0] || null;
        if (hardChildError) {
          entry.status = "error";
          entry.diagnostic = hardChildError.diagnostic;
          return;
        }
        var autoChildFailed = childTraces.some(function (traced) {
          return traced.status === "error" || traced.status === "degraded";
        });
        if (autoChildFailed) {
          out.length = mark;
          env.trace.length = first + 1;
          entry.recipe = null;
          entry.result = "none";
          tryFallbackOrMissing();
          return;
        }
        return;
      }
      var failed = bundle.method === "compose" && childFailed;
      if (failed && bundle.level) {
        /* 짓는 방식의 조각 깊이로 지을 재료가 없다 — 그 자모는 한 단계 위(자모 그대로)로 두고 까닭을 남긴다(ADR-034 §2·§4, 몰래 바꾸지 않는다) */
        out.length = mark;
        entry.status = "degraded";
        entry.diagnostic = "COMPOSITION_UNSUPPORTED";
        entry.recipe = null;
        if (!direct(set)) {
          entry.result = "strokes";
          oneByOne(set);
        }
        return;
      }
      if (failed) {
        /* 지정한 조합의 재료가 없다 — 실패 정책(v1.1 §7.3): error는 그대로 알리고, direct·primitive는 명시했을 때만 */
        entry.status = "error";
        entry.diagnostic = "COMPOSE_SOURCE_MISSING";
        var onFailure = design.fallback.onComposeFailure;
        if (onFailure !== "error") {
          out.length = mark;
          entry.status = "degraded";
          entry.recipe = null;
          if (!(onFailure === "direct" && direct(set))) {
            entry.result = "primitive";
            oneByOne(null);
          }
        }
      }
    };
    var composeParts = function (picks) {
      var mark = out.length;
      entry.recipe = recipe.id;
      entry.result = "composed";
      recipe.parts.forEach(function (part, index) { planRequest(child(part, picks[index]), env, out); });
      finishComposition(mark);
    };
    if ((material || bundle.recipe || (req.ask && req.compose)) && recipe && PAIR_OPERATIONS[recipe.operation]) {
      var count = strokeCount(recipe.parts[0].jamo);
      if (count && count < req.strokes.length) {
        composeParts([0, 1].map(function (index) {
          var from = index ? count : 0;
          var to = index ? req.strokes.length : count;
          return {
            strokes: req.strokes.slice(from, to),
            rows: rows.slice(from, to),
            orders: (req.orders || req.strokes.map(function (stroke, i) { return i; })).slice(from, to)
          };
        }));
        return;
      }
    }
    /* 기본 place(ㅎ·ㄹ·ㅂ·ㅍ의 선 조립식)는 짝·가획처럼 그릴 재료가 있을 때만 — 원소 재료·원소 디자인은 획 그대로다.
     * 규칙·binding이 고른 조립식은 재료 없이도 따른다 */
    if (recipe && recipe.operation === "place" && (material || bundle.recipe)) {
      var ownFit = !material && !/[\u314F-\u3163]/.test(req.jamo);
      composeParts(recipe.parts.map(function (part) { return placedStrokes(req, rows, part, env.geometry, ownFit); }));
      return;
    }
    if (recipe && recipe.operation === "add" && ((!material && bundle.recipe) || bundle.bindings ||
        (design && design.sources[sourceId].glyphs))) {
      var basePart = recipe.parts[0];
      var lineage = [basePart.jamo];
      for (var ancestor = addBase(RECIPE_DEFAULTS[basePart.jamo]); ancestor; ancestor = addBase(RECIPE_DEFAULTS[ancestor])) {
        lineage.push(ancestor);
      }
      var basePick = { strokes: [], rows: [], orders: [] };
      var added = [];
      req.strokes.forEach(function (stroke, index) {
        if (rows[index] && lineage.indexOf(rows[index][1]) >= 0) {
          basePick.strokes.push(stroke);
          basePick.rows.push(rows[index]);
          basePick.orders.push(req.orders ? req.orders[index] : index);
        } else {
          added.push(index);
        }
      });
      if (basePick.strokes.length) {
        var addMark = out.length;
        entry.recipe = recipe.id;
        entry.result = "composed";
        planRequest(child(basePart, basePick), env, out);
        added.forEach(function (index) { push(mappedStroke(req, env, entry, rows, index) || strokeItem(req, rows, index, set, depth), set); });
        finishComposition(addMark);
        return;
      }
    }
    if (material && recipe && recipe.operation === "add") {
      /* 가장 가까운 그린 가획 조상: 그 조상과 그 위 계통에서 온 획은 조상 그림 하나로, 나머지는 하나씩 */
      for (var parent = addBase(recipe.id); parent; parent = addBase(RECIPE_DEFAULTS[parent])) {
        var lineage = [parent];
        for (var up = addBase(RECIPE_DEFAULTS[parent]); up; up = addBase(RECIPE_DEFAULTS[up])) {
          lineage.push(up);
        }
        var parentKey = set ? boxDrawing(set, parent, req.context, depth) : parent;
        if (parentKey) {
          var mine = [];
          var rest = [];
          req.strokes.forEach(function (stroke, index) {
            (rows[index] && lineage.indexOf(rows[index][1]) >= 0 ? mine : rest).push(index);
          });
          if (mine.length) {
            entry.recipe = recipe.id;
            entry.result = "composed";
            push({ drawing: parentKey, strokes: mine.map(function (index) { return req.strokes[index]; }), font: !set }, set);
            rest.forEach(function (index) {
              push(strokeItem(req, rows, index, set, depth), set);
            });
            return;
          }
        }
      }
    }
    if (design && design.isMixed && design.sources[sourceId] && design.sources[sourceId].kind !== "primitive") {
      tryFallbackOrMissing();
      return;
    }
    oneByOne(set);
  }

  /* 디자인이 걸린 바탕 요소에서 자모 노드의 묶음(뼈대 그룹)마다 규칙을 맞출 맨 위 요청(ADR-025 §6). 역할은 노드의 data-fy-role,
   * 짜임·받침은 음절 상자의 data-layout-key다. 자모 깊이가 slot으로 나눈 노드(jung-base·jung-tail·jong-left·jong-right)와 머리 음절의
   * 모음은 그 겹모음·겹받침 조립식의 조각으로 본다 — 통짜 노드 안에서 나뉠 때와 같은 조각 binding이 닿는다. */
  var DESIGN_NODE_ROLES = {
    choseong: "initial", head: "initial", "jung-main": "medial", "jung-base": "medial", "jung-tail": "medial",
    "jong-main": "final", "jong-left": "final", "jong-right": "final"
  };

  function syllableCompat(glyph) {
    var text = glyph ? glyph.getAttribute("data-source") || "" : "";
    var code = text.length === 1 ? text.charCodeAt(0) - 0xAC00 : -1;
    if (code < 0 || code > 11171) {
      return null;
    }
    var jong = code % 28;
    return {
      medial: faceGlyph(String.fromCharCode(0x1161 + Math.floor(code / 28) % 21)),
      final: jong ? faceGlyph(String.fromCharCode(0x11A7 + jong)) : ""
    };
  }

  function designRequests(node, skeleton, design) {
    var role = node.getAttribute("data-fy-role") || "";
    var glyph = typeof node.closest === "function" ? node.closest('[part~="glyph"]') : null;
    var key = (glyph && glyph.getAttribute("data-layout-key") || "").split(":");
    var layout = key[0] || "";
    var hasFinal = Boolean(key[1]) && key[1] !== "none";
    var parts = syllableCompat(glyph);
    return skeleton.map(function (group, index) {
      var rootRole = role === "head" && index > 0 ? "medial" : DESIGN_NODE_ROLES[role] || "standalone";
      var req = { rootJamo: group[0], rootRole: rootRole, layout: layout, hasFinal: hasFinal, path: [], binding: null, inherited: null };
      var whole = parts && (rootRole === "medial" ? parts.medial : rootRole === "final" ? parts.final : "");
      var at = role === "jung-tail" || role === "jong-right" ? 1 :
        role === "jung-base" || role === "jong-left" || (role === "head" && index > 0) ? 0 : -1;
      if (whole && whole !== group[0] && at >= 0) {
        var wholeReq = { jamo: whole, rootJamo: whole, rootRole: rootRole, layout: layout, hasFinal: hasFinal, binding: null, inherited: null };
        var bundle = design ? requestBundle(design, wholeReq, []) : AUTO_BUNDLE;
        var recipe = JAMO_RECIPES[bundle.recipe || RECIPE_DEFAULTS[whole]];
        var part = recipe && recipe.parts[at];
        if (part && part.jamo === group[0]) {
          req.rootJamo = whole;
          req.path = [part.id];
          req.binding = bundle.bindings ? bundle.bindings[part.id] || null : null;
          req.inherited = design ? requestSource(design, wholeReq, []) : null;
        }
      }
      return req;
    });
  }


  /* ── §10 원소 노드 짓기(ADR-024) ── buildElementNodes — 획·마디 상자, 칸 계약 그림 세트 svg(boxCell), 밀도 굵기 계수·꼭지 틈·낱자 틈, 굵기 역보정(balanceElementStrokes)
   * 셈과 DOM을 가른다: 굵기·자리 셈은 DOM도 노드 열쇠 표도 읽지 않는 함수다(elementStrokePlan과 그 아래 strokeDensity·letterFits·dotShifts·
   * elementPlacement, §11의 partMove·fixedRegions). DOM을 읽고 적는 쪽(buildElementNodes·balanceElementNode·fitPartTargets)은 표에서 모델을
   * 모아 그 함수에 넘기고 결과를 적기만 한다. 정적 렌더러의 원소 획 표와 도장 짓기가 같은 함수를 빌려 부른다(scripts/runtime_kit.js) */
  /* 낱자로 그릴 글자: 호환 자모 하나(ㄱ–ㅣ) */
  function standaloneJamo(text) {
    var code = text && text.length === 1 ? text.charCodeAt(0) : 0;
    return code >= 0x3131 && code <= 0x3163 ? text : "";
  }

  var DRAWN_NODES = '[part~="jamo"], [part="content"][data-fy-standalone]';

  function appliedDesign(meta) {
    var design = meta && meta.design ? DESIGNS[meta.design] : null;
    return design && design.revision === meta.designRevision ? design : null;
  }

  /* 네모꼴에서 글꼴 기본이 아닌 통짜 모음을 고르면 그림 세트도 통짜 모음을 조각 그림으로 짓는다 — 합자 모음 칸 그림은 제 비례(ㅗ 꼭지가
   * 높다)라 그 글꼴의 기본 나누기 자리에 놓으면 초성과 겹친다(sebul ㅎ 동그라미가 메워졌다). 고정 모양과 같고, 조각을 기본 나누기의 조각
   * 자리로 옮기는 것은 fitSquareSplits(ADR-034 §5). 기본 나누기가 통짜면 그대로(칸 그림) */
  function squareWholeVowels(host, options) {
    var meta = options.fontMeta;
    if (!meta || fixedLayout(meta) || !options.depthOptions || options.depthOptions.vowel !== "whole") {
      return false;
    }
    var style = computedStyleFor(host);
    return squareFitOn(style) && squareBaseDepth(style).vowel !== "whole";
  }

  /* 지금 짓는 바탕 요소가 squareWholeVowels인지 — 짓는 동안만(renderDocument와 같은 짓기 문맥) */
  var renderSquareWhole = false;
  var renderHost = null;

  function buildElementNodes(root, meta, doc, set, copies) {
    var reference = inkBoxes(meta.inkBoxes);
    var table = INK_BOXES[meta.inkBoxes];
    if (!reference || !doc || typeof root.querySelectorAll !== "function") {
      return;
    }
    var design = appliedDesign(meta);
    var host = renderHost;
    var borrowed = null;
    var usageParts = USAGE_PARTS && USAGE_PARTS.get(host);
    var env = {
      design: design,
      set: design ? null : set,
      host: host,
      /* 페이지가 연결한 그리기 함수(FontKkuDynamic.attach) — 디자인·그림 세트·기기 글꼴의 선택이 먼저다 */
      program: !design && !set && meta.face === "element" && host && DYNAMIC_PROGRAMS ? DYNAMIC_PROGRAMS.get(host) || null : null,
      dynamicSources: design && design.isMixed && host && DYNAMIC_SOURCES ? DYNAMIC_SOURCES.get(host) || null : null,
      sourceId: design ? null : set ? set.name : "primitive",
      cells: null,
      geometry: true,
      trace: null,
      seedValue: null,
      pieces: meta.compositionPieces || ""
    };
    /* 고정 글꼴 모양(세벌식·직결식)의 통짜 모음 노드는 디자인이 없으면 조각(ㅗ + ㅣ)으로 짓는다 — 그림 세트의 합자 모음 칸은 표준 잉크
     * 상자 비례(ㅗ 꼭지가 높다)라 모양의 초성과 겹친다. 조각 획·그림을 낱 나누기의 조각 자리로 옮기는 것은 fitFixedParts(ADR-030 §4) */
    var fixedWhole = !design && (fixedLayout(meta) || renderSquareWhole) ? function (node, text) {
      return Boolean(HANGUL_TABLES.splitJungseong[text]) && / jungseong /.test(" " + node.getAttribute("part") + " ") &&
        !/ jungseong-(?:base|tail) /.test(" " + node.getAttribute("part") + " ");
    } : null;
    var mixed = meta.face === "mixed" && Boolean(design && design.isMixed);
    /* 원소 획의 틀은 한 나무에서만 쓴다. 혼합 디자인에서는 자모마다 재료와 조립식을 먼저 풀고,
     * 동적 생성기가 없을 때 기본 뼈대에 남은 선과 원만 복제한다. */
    var plain = !design && !set && !env.program && meta.face === "element";
    var strokeTemplates = plain || (mixed && !env.dynamicSources) ? new Map() : null;
    /* 한 나무 안에서 같은 뼈대의 기본 획 조립 계획과 출처를 함께 쓴다. 사용처를 조사하거나
     * 씨앗·조립식·그림 재료를 쓰면 자모마다 다시 푼다. traceOf는 항상 자모별 사본을 내준다. */
    var plainPlans = plain && !env.pieces && !usageParts ? new Map() : null;
    var baseAxes = new Map();
    Array.prototype.forEach.call(root.querySelectorAll('[part~="jamo"], [part="content"]'), function (node) {
      /* 낱자(ADR-025 §6): 음절이 아닌 호환 자모 글자도 자모 노드처럼 그린다 — data-fy-standalone이 표시다 */
      var standalone = node.getAttribute("part") === "content";
      var text = standalone ? standaloneJamo(node.textContent) : node.dataset.jamo;
      var box = text ? reference[text] : null;
      var skeleton = box ? skeletonFor(node, text) : null;
      if (!skeleton) {
        return;
      }
      if (standalone) {
        node.setAttribute("data-fy-standalone", text);
      }
      /* 그림의 문맥 변형: 초성은 세로 모음 옆(cho)·가로 모음 위(bar), 종성은 받침(jong), 머리 음절의 초성은 bar */
      var code = text.charCodeAt(0);
      var context = code >= 0x11A8 && code <= 0x11FF ? "jong" : code >= 0xAC00 ? "bar" : "";
      if (code >= 0x1100 && code <= 0x1112) {
        context = overBar(node) ? "bar" : "cho";
      }
      /* 낱자 자음은 뼈대와 같이 곧은 꼴 — 받침 칸(@jong), 받침이 될 수 없는 ㄸ·ㅃ·ㅉ는 가로 모음 위 칸(@bar). 세트가 낱자 칸(@solo —
       * 같은 꼴을 낱자 상자의 비로 그린 칸, 칠 세트의 붓이 세로로 늘어 뭉치지 않게)을 밝혔으면 그 칸이 먼저다 */
      if (standalone && code <= 0x314E) {
        context = set && set.cells && set.cells[text + "@solo"] ? "solo" : "ㄸㅃㅉ".indexOf(text) >= 0 ? "bar" : "jong";
      }
      var requests = design || env.program ? designRequests(node, skeleton, design) : null;
      /* 머리 음절(과의 고)은 획 묶음 둘 — 어느 묶음(초성·모음)의 획인지 data-fy-head-part로 적는다. 2층 재귀(fitHeadSyllables)가
       * 묶음마다 옮긴다 */
      var head = !standalone && node.getAttribute("data-fy-role") === "head";
      env.trace = [];
      env.seedValue = GLYPH_SEEDS.has(node) ? GLYPH_SEEDS.get(node) : null;
      var preplanned = null;
      var prefirsts = null;
      if (mixed) {
        preplanned = [];
        prefirsts = [];
        skeleton.forEach(function (group, index) {
          var plan = [];
          var top = requests ? requests[index] : null;
          prefirsts.push(env.trace.length);
          planRequest({
            jamo: group[0],
            strokes: group[1],
            context: /[\u314F-\u3163]/.test(group[0]) ? "" : context,
            rootJamo: top ? top.rootJamo : group[0],
            rootRole: top ? top.rootRole : "",
            layout: top ? top.layout : "",
            hasFinal: top ? top.hasFinal : false,
            seed: env.seedValue,
            path: top ? top.path : [],
            binding: top ? top.binding : null,
            inherited: top ? top.inherited : null,
            compose: Boolean(fixedWhole && !standalone && fixedWhole(node, text)),
            level: 0
          }, env, plan);
          preplanned.push(plan);
        });
        /* 선택을 마친 모든 조각의 재료를 한 번에 본다. 한 묶음이면 그 목록을 그대로 쓴다.
         * 글꼴 잎은 따로 맞추므로 남은 획 가운데 처음 지정한 굵기 배율을 쓴다. */
        var allItems = preplanned.length === 1 ? preplanned[0] : Array.prototype.concat.apply([], preplanned);
        var hasFont = false;
        var hasDrawn = false;
        var hasSprite = false;
        var hasSvg = false;
        var hasPrimitive = false;
        var strokeScale = null;
        for (var p = 0; p < allItems.length; p += 1) {
          var part = allItems[p];
          if (part.sprite) { hasSprite = true; }
          if (part.font) { hasFont = true; continue; }
          hasDrawn = true;
          if (!part.sprite) {
            if ((part.drawing || part.alias) && part.set) { hasSvg = true; }
            else { hasPrimitive = true; }
          }
          if (strokeScale === null && part.source) {
            var src = design.sources[part.source];
            if (src && src.strokeScale) { strokeScale = src.strokeScale; }
          }
        }
        var headConflict = head && preplanned.length > 1 &&
          (preplanned[0].some(function (item) { return Boolean(item.font); }) !==
            preplanned[1].some(function (item) { return Boolean(item.font); }));
        if (hasFont && !hasDrawn && !headConflict) {
          node.setAttribute("data-fy-node-face", "device");
          if (MIXED_FONT_ITEMS) { MIXED_FONT_ITEMS.delete(node); }
          if (JAMO_DRAWINGS) { writableStrokeInfo(node).trace = env.trace; }
          return;
        }
        var nodeFace = hasSprite && !hasSvg && !hasPrimitive && !hasFont ? "sprite" : hasSvg ? "svg" : "element";
        if (headConflict) {
          nodeFace = "element";
          if (MIXED_FONT_ITEMS) { MIXED_FONT_ITEMS.delete(node); }
          env.trace.push({
            path: [], jamo: text, role: "head", source: null, method: "direct",
            recipe: null, rules: [], result: "primitive", status: "degraded", diagnostic: "HEAD_SOURCE_CONFLICT"
          });
          preplanned = skeleton.map(function (group) {
            var rows = hoekRow(group[0]) || [];
            return group[1].map(function (stroke, sIdx) {
              return { stroke: stroke, kind: rows[sIdx] && rows[sIdx][0], index: sIdx, order: sIdx,
                row: rows[sIdx] || null, alias: null, set: null, path: [], source: null, method: "direct", recipe: null };
            });
          });
          strokeScale = null;
        } else if (hasFont && hasDrawn) {
          /* S4 intra-jamo part mixing: font/symbol parts render as [part="leaf"] while drawn parts render as [part="hoek"] */
          nodeFace = "mixed";
          var fontItems = allItems.filter(function (item) { return Boolean(item.font); });
          if (MIXED_FONT_ITEMS) {
            MIXED_FONT_ITEMS.set(node, { expected: box, items: fontItems, totalItems: allItems.length });
          }
          preplanned = preplanned.map(function (plan) {
            return plan.filter(function (item) { return !item.font; });
          });
        } else if (hasSprite && (hasSvg || hasPrimitive)) {
          nodeFace = "mixed";
          if (MIXED_FONT_ITEMS) { MIXED_FONT_ITEMS.delete(node); }
        } else if (MIXED_FONT_ITEMS) {
          MIXED_FONT_ITEMS.delete(node);
        }
        node.setAttribute("data-fy-node-face", nodeFace);
      }
      /* 처음에는 기준 획 굵기로 놓는다 — 굵기 보정(balanceElementStrokes)이 실제 굵기로 다시 놓는다 */
      var info;
      if (JAMO_DRAWINGS) {
        /* 같은 뼈대의 마디는 모든 글자가 함께 읽는다. 그림의 낱자 범위를 적용하는 곳에서는 아래에서 사본을 쓴다. */
        var original = SKELETON_LINES.get(skeleton);
        if (!original) {
          original = densityLines(skeleton);
          SKELETON_LINES.set(skeleton, original);
        }
        var scale = mixed && nodeFace !== "sprite" && strokeScale && strokeScale !== 1 ? strokeScale : undefined;
        info = writableStrokeInfo(node);
        info.lines = original;
        info.box = box;
        info.scale = scale;
      }
      /* 이 나무에 획을 놓는 기준 굵기는 같다. 실제 자모 굵기는 보정에서 따로 읽는다. */
      var axes = baseAxes.get(box);
      if (!axes) {
        axes = elementAxes(box, table.stroke, table.stroke);
        baseAxes.set(box, axes);
      }
      node.style.setProperty("--fy-face-width", round4(box[4]) + "em");
      var dotGroups = [];
      var letterGroups = [];
      var drawnLetters = [];
      skeleton.forEach(function (group, index) {
        var plan = preplanned ? preplanned[index] : [];
        var top = requests ? requests[index] : null;
        var first = prefirsts ? prefirsts[index] : env.trace.length;
        var compose = Boolean(fixedWhole && !standalone && fixedWhole(node, text));
        var reusable = plainPlans && !head && !standalone && !compose && env.seedValue === null && skeleton.length === 1;
        var known = reusable && plainPlans.get(group);
        if (known && known.context === context) {
          plan = known.plan;
          env.trace = known.trace;
          /* 한 묶음짜리 기본 자모다. 같은 자리 상자에서 지은 첫 자모만 먼저 그리고, 굵기를 짐작한 뒤
           * 같은 보정을 받는 자모끼리 획을 복제한다. 자모마다 원소 상자와 출처는 지금처럼 기록한다. */
          if (known.node && known.box === box && !node.firstElementChild) {
            var others = copies.get(known.node);
            if (!others) {
              others = [];
              copies.set(known.node, others);
            }
            others.push(node);
            copies.set(node, null);
            return;
          }
        } else if (!preplanned) {
          planRequest({
            jamo: group[0],
            strokes: group[1],
            context: /[\u314F-\u3163]/.test(group[0]) ? "" : context,
            rootJamo: top ? top.rootJamo : group[0],
            rootRole: top ? top.rootRole : "",
            layout: top ? top.layout : "",
            hasFinal: top ? top.hasFinal : false,
            seed: env.seedValue,
            path: top ? top.path : [],
            binding: top ? top.binding : null,
            inherited: top ? top.inherited : null,
            compose: compose,
            level: 0,
            ask: Boolean(env.program)
          }, env, plan);
          if (reusable) {
            plainPlans.set(group, {
              context: context, plan: plan, trace: env.trace, box: box,
              node: copies && typeof node.cloneNode === "function" && !node.firstElementChild ? node : null
            });
          }
        }
        var whole = plan.length === 1 ? drawnLetterSplit(plan[0], group) : 0;
        /* 점과 나머지 획, 병서·겹받침의 두 낱자를 따로 맞출 때만 마디를 모은다. */
        var strokes = !whole && letterSplit(group[0]) ? [] : null;
        var dots = plan.length > 1 && plan.some(isDotStroke) ? [] : null;
        var rest = dots ? [] : null;
        plan.forEach(function (item) {
          var headPart = head ? (index ? "medial" : "initial") : "";
          var hoek;
          if (item.drawing) {
            hoek = createHoek(doc, headPart);
            hoek.setAttribute("data-hoek-drawing", item.drawing);
            if (item.letter) {
              hoek.setAttribute("data-hoek-letter", item.letter);
            }
            if (!borrowed && item.borrow && item.borrow.nodeFace === "sprite" && host) {
              borrowed = new Map();
            }
            appendDrawing(hoek, item.set, item.drawing, item.strokes, axes, doc, whole, item.borrow || null,
              meta.spritePaint === "mask", borrowed && host.isConnected ? borrowed : null);
            if (whole) {
              letterGroups.push([index, [hoek.children[0]], [hoek.children[1]]]);
              drawnLetters.push([index, item]);
            }
          } else {
            /* 조립식이 옮겨 놓은 일회성 획은 표에 넣지 않는다. */
            var original = !mixed || group[1][item.order] === item.stroke;
            hoek = strokeHoek(doc, headPart, axes, item, original ? strokeTemplates : null);
          }
          if (dots) { collectHoekSpans(hoek, isDotStroke(item) ? dots : rest); }
          if (strokes) { strokes.push([item.drawing ? -1 : item.index, collectHoekSpans(hoek, []), item.path]); }
          if (usageParts) {
            usageParts.set(hoek, {
              source: item.source, path: item.path, key: item.drawing || item.alias || null,
              set: item.set && item.set.name, serial: item.set && item.set.serial, sprite: Boolean(item.borrow)
            });
          }
          node.appendChild(hoek);
        });
        if (dots && dots.length && rest.length) {
          dotGroups.push([dots, rest]);
        }
        if (!strokes) { return; }
        /* 짝 조립식(병서·겹받침)으로 지은 묶음 — 그린 낱자·조각의 획은 짝 단계 조각 id(path의 맨 위 요청 다음 칸)로 낱자를 가른다 */
        var traced = env.trace[first];
        var recipe = traced && traced.recipe ? JAMO_RECIPES[traced.recipe] : null;
        /* 채운 도형(붓 칠 세트)은 범위와 함께 늘어나 굵기가 그림에 들어 있다 — 낱자 상자를 좁히면 붓 기둥이 가늘어진다(drawnLetterSplit과 같은 조건).
         * 그린 낱자(drawing)도, 원소 그림으로 그은 획(alias — @line 등)도 */
        var filled = plan.some(function (item) {
          var key = item.drawing || item.alias;
          var cell = key && item.set && item.set.cells ? item.set.cells[key] : null;
          return Boolean(cell && cell.some(function (shape) { return shape.fill; }));
        });
        var pair = !filled && recipe && (recipe.operation === "double" || recipe.operation === "final-pair") ?
          { at: top ? top.path.length : 0, ids: recipe.parts.map(function (part) { return part.id; }) } : null;
        var letters = letterMembers(group[0], group[1].length, strokes, pair);
        if (letters) {
          letterGroups.push([index, letters[0], letters[1]]);
        }
      });
      if (info && dotGroups.length) { info.dots = dotGroups; }
      if (info && letterGroups.length) { info.letters = letterGroups; }
      /* 낱자로 가른 그림의 마디: 뼈대의 낱자 범위를 세트가 밝힌 낱자 범위(parts, 칸 좌표 → 단위 좌표)로 옮긴다 — 낱자 틈 맞춤과
       * 밀도 굵기 계수가 그림의 낱자 자리를 잰다 */
      if (info && drawnLetters.length) {
        var lines = info.lines.slice();
        drawnLetters.forEach(function (drawn) {
          /* 쐐기 낱자(ㅆ·ㅉ)는 낱자 틈 맞춤이 건너뛰므로(letterFits) 마디도 옮기지 않는다 — 밀도 굵기 계수가 그대로다 */
          if (!slantedLetters(lines[drawn[0]])) {
            lines[drawn[0]] = drawnLetterLines(lines[drawn[0]], drawn[1]);
          }
        });
        info.lines = lines;
      }
      if (info) { info.trace = env.trace; }
    });
    return borrowed;
  }

  /* 원소 자리(ADR-024): 마디·원·그림 상자는 단위 좌표(표준 잉크 상자를 획 굵기의 절반만큼 줄인 상자의 0–1)로 기억하고,
   * 놓을 때 그 굵기를 정한다 — 처음에는 기준 굵기, 굵기 보정 뒤에는 노드에서 실제로 보이는 굵기. 그래서 굵기(페이지
   * --fy-element-width)나 slot 배율이 어떻든 잉크가 표준 상자 안에 머문다. */
  /* 원소를 다른 자모로 옮기더라도 단위 좌표는 원소를 키로 찾아야 한다. */
  var ELEMENT_UNITS = typeof WeakMap === "function" ? new WeakMap() : null;

  function elementAxes(box, tx, ty) {
    var wide = box[2] - box[0] > tx;
    var tall = box[3] - box[1] > ty;
    var x = wide ? box[0] + tx / 2 : (box[0] + box[2]) / 2;
    var y = tall ? box[1] + ty / 2 : (box[1] + box[3]) / 2;
    var width = wide ? box[2] - tx / 2 - x : 0;
    var height = tall ? box[3] - ty / 2 - y : 0;
    return {
      box: box,
      tx: tx,
      ty: ty,
      x: function (u) { return x + u * width; },
      y: function (v) { return y + v * height; }
    };
  }

  /* 밀도 굵기 계수(ADR-024 §3): 마주 보는 평행 마디의 중심 간격 p가 획 굵기 t의 (1 + r)배보다 좁으면 노드의 획을
   * k = clamp(p / ((1 + r)·t), 0.75, 1)배로 한다(r 0.6 — 틈이 굵기의 0.6배는 남는다). 세벌 고정 받침 ㄹ의 틈 0.031em이 작은
   * 글씨에서 메워졌다. p는 뼈대 마디(묶음마다, 점·동그라미 획 빼고)에 노드 변환을 건 em이라 글자 크기와 무관하다(L21).
   * 0.75는 획 굵기 감사의 허용 폭(25%)이다. 세벌 고정 도장은 같은 셈을 미리 해 둔다(scripts/measure_layout_stamps.py).
   * 꼭지 틈: ㅎ·ㅊ 꼭지(점 획)와 가로획의 중심 간격은 뼈대 상자의 27%라 획이 상자의 1/4.7보다 굵으면 붙는다(세벌 고정 ㅎ은
   * 1/3.8–1/4.0). 너머 획을 너머 높이의 0.8배까지 눌러 1.6t로 열고(dotShifts), 모자라면 가늘게 한다(dotOpening).
   * ㅎ은 꼭지·가로획·고리 위아래의 네 가로획이 쌓여 노드의 계수로는 고리 위나 속이 막히고, 계수를 더 낮추면 함께 그린 ㄶ의 ㄴ·
   * 머리 음절 호의 ㅗ까지 가늘어진다. ㅎ의 획만 제 굵기로 그린다(ringPlans).
   * 낱자 틈(병서·겹받침): ㄲ·ㄸ·ㅃ·ㅆ·ㅉ와 겹받침은 낱자 둘이 나란하다. 뼈대의 낱자 사이(ㄲ은 상자 폭의 0.254)는 획 굵기를 모르는
   * 비율이라, 세벌 고정 초성(상자 0.3em, 굵기 0.1em)에서 둘째 ㄱ의 가로획 시작이 첫 ㄱ 기둥에 붙어 ㄲ이 ㅠ처럼 읽혔다. 놓을 굵기로
   * 두 낱자 잉크 사이를 재서 0.4t(LETTER_GAP — 더 넓히면 ㄸ의 ㄷ 속이 메워진다)보다 좁으면 두 낱자를 바깥쪽 끝을 둔 채 안쪽에서 좁힌다(letterFits) —
   * 낱자 속 틈(ㅃ의 ㅂ 기둥 사이)보다 넓히지는 않고(ㅃ은 기둥 넷이 고르게 선다), 낱자는 제 폭의 0.6배까지만 좁힌다. 그래도 0.3t보다
   * 좁으면 아래 최소 틈이 그만큼 가늘게 한다.
   * 최소 틈: 0.75 하한에 걸려도 획 사이가 굵기의 0.3배(DENSITY_MIN_GAP)보다 좁으면 그 틈이 날 때까지 더 가늘게 한다(0.5까지) —
   * 페이지가 굵기를 올리면(--fy-element-width: 0.13em) ㄹ·ㅌ 가로획 사이가 막혔다. 읽히는 것이 굵기 고름보다 먼저다. */
  var DENSITY_GAP = 0.6;
  var DENSITY_FLOOR = 0.75;
  var DENSITY_MIN_GAP = 0.3;
  var DENSITY_HARD_FLOOR = 0.5;
  var DOT_SQUEEZE = 0.8;
  /* ㅎ의 가로획–고리 윗선, 고리 윗선–아랫선의 중심 간격(굵기의 배수, dotOpening)과 자리마다 굵기를 고르게 하는 기준 배수.
   * RING_LEAST는 자리가 모자랄 때 두 중심 간격의 하한이다(틈 0.3t·0.5t에 화소 맞춤 몫을 조금 더한 값).
   * RING_KEEP은 옆 획에 견준 굵기의 하한이다 — 받침 ㅎ이 옆 획의 절반이면 다른 글꼴의 글자를 끼운 듯해, 세 틈의 합을 RING_TIGHT배
   * 굵기까지 좁혀서라도 지킨다 */
  var RING_FACE = 1.42;
  var RING_HOLE = 1.82;
  var RING_LEAST = [1.31, 1.53];
  var RING_EVEN = 0.83;
  var RING_KEEP = 0.7;
  var RING_TIGHT = 1.46;
  var LETTER_KEEP = 0.6;
  var LETTER_GAP = 0.4;
  var SKELETON_LINES = typeof WeakMap === "function" ? new WeakMap() : null;

  /* 자모 노드에 붙이는 상자와 획 정보. 조립 과정은 원소 없이 글자 재료로만 그린 노드도 기록한다.
   * lines는 같은 뼈대끼리 공유한다. fits는 조각마다 [옮기기 전 범위, 옮긴 범위]다.
   * dots는 [점 획, 나머지 획], letters는 [묶음 차례, 첫 낱자의 원소, 둘째 낱자의 원소] 목록이다. */
  function newStrokeInfo() {
    return { box: null, lines: null, scale: undefined, fits: null, dots: null, letters: null, last: null, trace: null };
  }

  /* 페이지에서 그린 뒤 보탠 자모에는 처음 지을 때의 기록이 없다. */
  function writableStrokeInfo(node) {
    var info = JAMO_DRAWINGS.get(node);
    if (!info) {
      info = newStrokeInfo();
      JAMO_DRAWINGS.set(node, info);
    }
    return info;
  }

  function hasMovedParts(node) {
    var info = JAMO_DRAWINGS && JAMO_DRAWINGS.get(node);
    return info && info.fits;
  }

  function previousStroke(node) {
    var info = JAMO_DRAWINGS.get(node);
    return info && info.last;
  }

  var ringBox = function (r) { return [r[0] - r[2], r[1] - r[3], r[0] + r[2], r[1] + r[3]]; };

  /* 자식 요소를 별도 목록으로 복사하지 않고 맞출 묶음에 바로 넣는다. */
  function collectHoekSpans(hoek, group) {
    for (var span = hoek.firstElementChild; span; span = span.nextElementSibling) {
      group.push(span);
    }
    return group;
  }

  function isDotStroke(item) {
    return !item.drawing && item.row && item.row[0] === "dot";
  }

  /* 병서·겹받침은 낱자 둘이 나란하다 — 첫 낱자의 획 수(아니면 0). 획표의 속한 자모가 바뀌는 곳(겹받침 ㄳ = ㄱ | ㅅ), 아니면 같은
   * 획이 두 번 되풀이되는 절반(병서 ㄲ = ㄱ | ㄱ)이다. 자음만 본다 — 합자 모음의 조각은 세벌 고정에서 노드가 따로다 */
  function letterSplit(jamo) {
    var code = String(jamo).charCodeAt(0);
    var rows = code >= 0x3131 && code <= 0x314E ? hoekRow(jamo) : null;
    if (!rows || rows.length < 2) {
      return 0;
    }
    for (var i = 1; i < rows.length; i += 1) {
      if (rows[i][2] !== rows[0][2]) {
        return i;
      }
    }
    if (rows.length % 2) { return 0; }
    var half = rows.length / 2;
    for (var first = 0; first < half; first += 1) {
      var a = rows[first];
      var b = rows[first + half];
      if (a.length !== b.length) { return 0; }
      for (var part = 0; part < a.length; part += 1) {
        if (a[part] !== b[part]) { return 0; }
      }
    }
    return half;
  }

  /* 낱자 둘의 마디 — strokes는 묶음의 그린 것마다 [획 차례(그림이면 −1), 마디들, 요청 path]. 획이 모두 제 차례로 하나씩 그려졌으면
   * 획 차례로 가른다(그림 한 장이 두 낱자를 함께 그리면 나눌 수 없다). 묶음이 짝 조립식(병서·겹받침)으로 지어졌으면(pair — { at: 짝
   * 조각 id의 path 차례, ids: [첫 조각 id, 둘째 조각 id] }) 그린 낱자·조각을 그 짝 단계 조각 id로 가른다 — path의 다른 칸은 보지
   * 않는다(ㅂ 조립식의 left·right 기둥). 가를 수 없는 것이 하나라도 있으면 null. [첫 낱자 마디들, 둘째 낱자 마디들] */
  function letterMembers(jamo, count, strokes, pair) {
    var split = letterSplit(jamo);
    if (!split) {
      return null;
    }
    var out = [[], []];
    if (strokes.length === count && strokes.every(function (item, at) { return item[0] === at; })) {
      strokes.forEach(function (item) {
        Array.prototype.push.apply(out[item[0] < split ? 0 : 1], item[1]);
      });
      return out;
    }
    if (!pair || !strokes.every(function (item) {
      var side = item[2] && item[2].length > pair.at ? pair.ids.indexOf(item[2][pair.at]) : -1;
      if (side !== 0 && side !== 1) {
        return false;
      }
      Array.prototype.push.apply(out[side], item[1]);
      return true;
    }) || !out[0].length || !out[1].length) {
      return null;
    }
    return out;
  }

  /* 뼈대의 획 묶음마다 마디 [x1, y1, x2, y2, 종류, 시작 늘이기, 끝 늘이기, 낱자](단위 좌표) — 종류 0 선분, 1 점 획, 2 동그라미
   * (범위 상자), 낱자는 병서·겹받침의 0(첫)·1(둘째), 아니면 −1 */
  function densityLines(skeleton) {
    return skeleton.map(function (group) {
      var rows = hoekRow(group[0]) || [];
      var split = letterSplit(group[0]);
      var lines = [];
      group[1].forEach(function (stroke, index) {
        var kind = rows[index] && rows[index][0];
        var letter = split ? (index < split ? 0 : 1) : -1;
        if (stroke.ring) {
          lines.push(ringBox(stroke.ring).concat([2, 0, 0, letter]));
          return;
        }
        stroke.forEach(function (piece) {
          lines.push([piece[0], piece[1], piece[2], piece[3], kind === "dot" ? 1 : kind === "ring" ? 2 : 0, piece[4] || 0, piece[5] || 0, letter]);
        });
      });
      return lines;
    });
  }

  /* 마주 보는 평행 마디(선분만)의 최소 중심 간격 — 굵기 w보다 길게 마주 보는 쌍만, 한 줄 위의 마디는 빼고. axes는 놓을 자리,
   * m은 노드 변환. 없으면 Infinity */
  function facingPitch(lines, axes, m, w, placed) {
    var best = Infinity;
    if (lines.length < 2) { return best; }
    /* 한 마디가 여러 쌍에 든다. 두 끝의 위치와 길이는 마디마다 한 번만 구한다. */
    /* 같은 간격을 찾는 동안에는 앞선 시도에서 쓴 표에 좌표를 덮어쓴다. 이번 선분 수까지만 읽는다. */
    if (!placed) { placed = []; }
    var count = 0;
    for (var at = 0; at < lines.length; at += 1) {
      var line = lines[at];
      if (line[4]) { continue; }
      var x = axes.x(line[0]);
      var y = axes.y(line[1]);
      var u = axes.x(line[2]);
      var v = axes.y(line[3]);
      var x0 = m[0] * x + m[2] * y;
      var y0 = m[1] * x + m[3] * y;
      var x1 = m[0] * u + m[2] * v;
      var y1 = m[1] * u + m[3] * v;
      var dx = x1 - x0;
      var dy = y1 - y0;
      var length = Math.sqrt(dx * dx + dy * dy);
      var segment = placed[count++];
      if (!segment) {
        placed.push({ x0: x0, y0: y0, x1: x1, y1: y1, dx: dx, dy: dy, length: length });
      } else {
        segment.x0 = x0;
        segment.y0 = y0;
        segment.x1 = x1;
        segment.y1 = y1;
        segment.dx = dx;
        segment.dy = dy;
        segment.length = length;
      }
    }
    for (var i = 0; i + 1 < count; i += 1) {
      var a = placed[i];
      if (a.length < 1e-6) { continue; }
      var ux = a.dx / a.length;
      var uy = a.dy / a.length;
      for (var j = i + 1; j < count; j += 1) {
        var b = placed[j];
        if (b.length < 1e-6 || Math.abs(a.dx * b.dy - a.dy * b.dx) / (a.length * b.length) > 0.05) {
          continue;
        }
        var gap = Math.abs(ux * ((b.y0 + b.y1) / 2 - a.y0) - uy * ((b.x0 + b.x1) / 2 - a.x0));
        var s0 = ux * (b.x0 - a.x0) + uy * (b.y0 - a.y0);
        var s1 = ux * (b.x1 - a.x0) + uy * (b.y1 - a.y0);
        var facing = Math.min(a.length, Math.max(s0, s1)) - Math.max(0, Math.min(s0, s1));
        if (gap > 1e-4 && facing > w) {
          best = Math.min(best, gap);
        }
      }
    }
    return best;
  }

  /* 마디 하나의 잉크 범위(노드 em, 변환 뒤) — axis 0은 가로, 1은 세로. 굵기 t(노드에서 보이는 굵기)와 끝 늘이기를 넣는다.
   * 런타임은 가로만 잰다(낱자 틈). 세로는 도장 짓기가 겹받침 낱자의 잉크 상자를 잴 때 쓴다(scripts/stamp_math.js) */
  function inkSpan(line, axes, m, t, axis, span) {
    if (!span) { span = []; }
    var x = axes.x(line[0]);
    var y = axes.y(line[1]);
    var u = axes.x(line[2]);
    var v = axes.y(line[3]);
    if (line[4] === 2) {
      /* 고리는 네 모서리 중 이번에 재는 축의 성분만 쓴다. */
      var left = m[axis] * x;
      var right = m[axis] * u;
      var top = m[axis + 2] * y;
      var bottom = m[axis + 2] * v;
      span[0] = Math.min(left + top, right + top, left + bottom, right + bottom) - t / 2;
      span[1] = Math.max(left + top, right + top, left + bottom, right + bottom) + t / 2;
      return span;
    }
    var x0 = m[0] * x + m[2] * y;
    var y0 = m[1] * x + m[3] * y;
    var x1 = m[0] * u + m[2] * v;
    var y1 = m[1] * u + m[3] * v;
    var dx = x1 - x0;
    var dy = y1 - y0;
    var length = Math.sqrt(dx * dx + dy * dy);
    var ux = length > 1e-9 ? dx / length : 1;
    var uy = length > 1e-9 ? dy / length : 0;
    /* 마디 방향 가운데 이 축의 몫(끝 늘이기가 그만큼 는다)과 가로지르는 몫(굵기가 그만큼 는다) */
    var along = axis ? uy : ux;
    var across = axis ? ux : uy;
    var a = (axis ? y0 : x0) - along * line[5] * t;
    var b = (axis ? y1 : x1) + along * line[6] * t;
    var side = Math.abs(across) * t / 2;
    span[0] = Math.min(a, b) - side;
    span[1] = Math.max(a, b) + side;
    return span;
  }

  /* 낱자 맞춤 하나로 묶음의 마디를 옮긴다 — 첫 낱자는 왼쪽 끝을, 둘째 낱자는 오른쪽 끝을 둔 채 가로로 좁힌다 */
  function fitLetterLines(lines, fit, moved) {
    var move = function (x, from, to) {
      var span = from[1] - from[0];
      return span > 1e-6 ? to[0] + (x - from[0]) * (to[1] - to[0]) / span : (to[0] + to[1]) / 2;
    };
    /* 낱자 틈을 찾는 한 번의 이분 탐색에서만 사본을 다시 쓴다. 좌표는 늘 원본에서 읽는다. */
    moved = moved || [];
    for (var i = 0; i < lines.length; i += 1) {
      var line = lines[i];
      var side = line[7];
      if (side !== 0 && side !== 1) {
        moved[i] = line;
        continue;
      }
      var copy = moved[i] || line.slice();
      copy[0] = move(line[0], fit.from[side], fit.to[side]);
      copy[2] = move(line[2], fit.from[side], fit.to[side]);
      moved[i] = copy;
    }
    return moved;
  }

  /* 두 낱자 잉크 사이 — 첫 낱자 오른쪽 끝에서 둘째 낱자 왼쪽 끝까지(노드 em) */
  function letterGap(lines, axes, m, t, span) {
    var right = -Infinity;
    var left = Infinity;
    for (var i = 0; i < lines.length; i += 1) {
      var line = lines[i];
      if (line[7] === 0 || line[7] === 1) {
        span = inkSpan(line, axes, m, t, 0, span);
        if (line[7] === 0) { right = Math.max(right, span[1]); }
        else { left = Math.min(left, span[0]); }
      }
    }
    return left - right;
  }

  /* 낱자 틈 맞춤 — 묶음마다 { group, from: [[첫 낱자 왼, 오른], [둘째 …]], to } (단위 가로 범위). 굵기 t로 놓은 두 낱자 잉크 사이가
   * min(0.4t, 낱자 속 틈)보다 좁으면 안쪽에서 좁힌다(낱자 폭의 keep배까지 — 밝히지 않으면 LETTER_KEEP 0.6). 첫 낱자가 왼쪽인 묶음만.
   * keep은 도장 짓기만 준다: 기기 글꼴 글자는 낱자를 옮길 수 없어 1(좁히지 않음)로 센다(scripts/stamp_math.js) */
  /* 쐐기 낱자(한 낱자에 빗금 마디가 둘 — ㅅ·ㅈ의 두 다리: ㅆ·ㅉ·ㄳ·ㄵ·ㄽ·ㅄ)는 좁히면 두 다리가 모여 쐐기로 뭉친다 — 발끝이 닿는 것이
   * 보통 꼴이라 낱자 틈 맞춤이 둔다. 빗금 다리가 하나인 세로 모음 옆 ㄱ(까·꺼·끼)은 좁혀도 뭉치지 않아 맞춘다 — 원소 획·그린 낱자
   * (쪼갠 병서 칸, 짝으로 놓은 그린 낱자) 모두 같은 규칙이다. 예전에는 원소 획이 빗금 하나에도 건너뛰어 두 ㄱ이 0.13em 겹쳤다 */
  function slantedLetters(lines) {
    var count = [0, 0];
    return lines.some(function (line) {
      var slanted = (line[7] === 0 || line[7] === 1) && line[4] !== 2 && Math.abs(line[0] - line[2]) > 1e-6 && Math.abs(line[1] - line[3]) > 1e-6;
      return slanted && (count[line[7]] += 1) > 1;
    });
  }

  function letterFits(groups, axes, m, t, keep) {
    var out = [];
    groups.forEach(function (lines, index) {
      var a;
      var b;
      for (var i = 0; i < lines.length; i += 1) {
        var line = lines[i];
        if (line[7] !== 0 && line[7] !== 1) { continue; }
        var extent = line[7] === 0 ? a : b;
        if (!extent) {
          extent = [Infinity, -Infinity];
          if (line[7] === 0) { a = extent; } else { b = extent; }
        }
        extent[0] = Math.min(extent[0], line[0], line[2]);
        extent[1] = Math.max(extent[1], line[0], line[2]);
      }
      if (!a || !b || slantedLetters(lines) || !(a[0] + a[1] < b[0] + b[1])) {
        return;
      }
      var fit = { group: index, from: [a, b], to: [a.slice(), b.slice()] };
      var narrow = function (d) {
        fit.to[0][1] = a[1] - d;
        fit.to[1][0] = b[0] + d;
      };
      var moved;
      var left;
      var right;
      var measured = [];
      /* 다음 마디를 재기 전에 양 끝을 다 읽으므로 한 번의 틈 맞춤에서는 같은 배열을 계속 쓴다. */
      var span = [];
      var enough = function (d) {
        narrow(d);
        moved = fitLetterLines(lines, fit, moved);
        if (!left) {
          left = moved.filter(function (line) { return line[7] === 0; });
          right = moved.filter(function (line) { return line[7] === 1; });
        }
        var inner = Math.min(facingPitch(left, axes, m, t, measured), facingPitch(right, axes, m, t, measured)) - t;
        return letterGap(moved, axes, m, t, span) >= Math.min(LETTER_GAP * t, inner) - 1e-9;
      };
      if (enough(0)) {
        return;
      }
      var most = (1 - (keep === undefined ? LETTER_KEEP : keep)) * Math.min(a[1] - a[0], b[1] - b[0]);
      var low = 0;
      var high = most;
      if (enough(most)) {
        for (var step = 0; step < 24; step += 1) {
          var middle = (low + high) / 2;
          if (enough(middle)) {
            high = middle;
          } else {
            low = middle;
          }
        }
      }
      narrow(high);
      out.push(fit);
    });
    return out;
  }

  /* 꼭지 틈의 자리 — dot은 점 마디, items는 묶음의 마디(densityLines 꼴). 가로(세로) 점 마디와 마주 보는 평행 선분이 있고
   * 그 선분 폭 아래의 획(겹받침 ㄶ·ㅀ의 옆 자모는 빼고)이 모두 그 너머면 { axis, dot, face, far, moved: items 차례, ring }. ring은 너머가
   * 가로획 하나와 고리 하나인 ㅎ에서 고리의 차례다 — 가로획과 고리를 따로 옮길 수 없는 기기 글꼴(device)은 두지 않는다 */
  function dotSpan(dot, items, device) {
    var axis = Math.abs(dot[1] - dot[3]) < 1e-6 ? 1 : Math.abs(dot[0] - dot[2]) < 1e-6 ? 0 : -1;
    var across = 1 - axis;
    var range = function (item) { return [Math.min(item[across], item[across + 2]), Math.max(item[across], item[across + 2])]; };
    var overlap = function (a, b) { return Math.min(a[1], b[1]) - Math.max(a[0], b[0]); };
    var at = dot[axis];
    var face = null;
    items.forEach(function (item) {
      if (axis >= 0 && !item[4] && Math.abs(item[axis] - item[axis + 2]) < 1e-6 && overlap(range(dot), range(item)) > 1e-6 &&
          Math.abs(item[axis] - at) > 1e-6 && (!face || Math.abs(item[axis] - at) < Math.abs(face[axis] - at))) {
        face = item;
      }
    });
    if (!face) {
      return null;
    }
    var line = face[axis];
    var down = line > at;
    var far = line;
    var moved = [];
    var beyond = items.every(function (item, index) {
      if (item[4] === 1 || overlap(range(face), range(item)) < -1e-6) {
        return true;
      }
      var a = Math.min(item[axis], item[axis + 2]);
      var b = Math.max(item[axis], item[axis + 2]);
      far = down ? Math.max(far, b) : Math.min(far, a);
      moved.push(index);
      return down ? a >= line - 1e-6 : b <= line + 1e-6;
    });
    if (!beyond || Math.abs(far - line) <= 1e-6) {
      return null;
    }
    /* ㅎ의 꼭지 아래는 가로획과 고리 하나다. 겹받침의 이웃과 ㅊ의 다리는 움직이지 않는다. */
    var ring = !device && axis === 1 && down && moved.length === 2 ? moved.filter(function (i) { return items[i][4] === 2; })[0] : undefined;
    return { axis: axis, dot: at, face: line, far: far, moved: moved, ring: ring };
  }

  /* 꼭지 틈을 열 간격(단위)과 그 굵기 배율 — 너머를 0.8배까지 눌러 닿는 간격 reach에서 reach·(H − t') ≥ 1.6t'. axes는 놓을 자리.
   * ㅎ(span.ring)은 고리 윗선이 갈 자리(ring, 단위)도 낸다 */
  function dotOpening(span, axes) {
    var t = span.axis ? axes.ty : axes.tx;
    var inner = span.axis ? axes.y(1) - axes.y(0) : axes.x(1) - axes.x(0);
    if (span.ring !== undefined && inner > 0 && t > 0) {
      /* ㅎ — 꼭지와 가로획, 가로획과 고리, 고리 속을 따로 센다. 세 틈에 0.6t, 0.42t, 0.82t를 남기려면 꼭지와 고리 아랫선의 중심
       * 사이가 (1.6 + 1.42 + 1.82)t다. 맨 위와 아래는 그대로 두고, 틈이 넉넉한 자리(네모 고딕의 하)는 굵기도 자리도 그대로다. */
      var height = span.far - span.dot;
      var pitch = 1 + DENSITY_GAP;
      var need = pitch + RING_FACE + RING_HOLE;
      /* 자리가 넉넉한 초성(하)과 좁은 자리(호·흥)의 ㅎ이 굵기로 갈리지 않게 RING_EVEN을 넘는 몫은 반만 되돌린다 */
      var even = function (pitches) { return height * (inner + t) / ((height + pitches) * t); };
      var k = even(need);
      k = Math.max(Math.min(k, (k + RING_EVEN) / 2), Math.min(RING_KEEP, even(3 + RING_TIGHT)));
      var unit = Math.min(t / inner, height / need);
      var face = Math.min(span.far - (need - pitch) * unit, Math.max(span.face, span.dot + pitch * unit));
      var ring = face + RING_FACE * unit;
      /* 굵기 하한에 걸린 자리(홍의 초성)는 k로 가늘게 해도 세 틈이 다 들어가지 않는다. 꼭지 틈은 그 굵기의 0.6배로 지키고, 고리 위와
       * 속은 가장 좁은 틈(RING_LEAST)을 채운 뒤 남는 자리를 나눈다 */
      var drawn = Math.min(t / inner, height / (pitch + RING_LEAST[0] + RING_LEAST[1]));
      if (drawn > unit + 1e-6) {
        face = span.dot + pitch * drawn;
        ring = face + RING_LEAST[0] * drawn + (span.far - face - (RING_LEAST[0] + RING_LEAST[1]) * drawn) *
          (RING_FACE - RING_LEAST[0]) / (RING_FACE + RING_HOLE - RING_LEAST[0] - RING_LEAST[1]);
      }
      return { open: face - span.dot, ring: ring, k: k };
    }
    var reach = Math.abs(span.face - span.dot) + (1 - DOT_SQUEEZE) * Math.abs(span.far - span.face);
    return { open: inner > 0 ? Math.min((1 + DENSITY_GAP) * t / inner, reach) : 0,
      k: t > 0 ? reach * (inner + t) / ((1 + DENSITY_GAP + reach) * t) : 1 };
  }

  /* 노드 하나의 밀도 굵기 계수 — groups는 묶음마다 마디, axes는 굵기 w 그대로 놓은 자리, m은 노드 변환 [a, b, c, d], w는 노드에서
   * 보이는 획 굵기(노드 em). 마주 보는 길이가 굵기보다 짧은 쌍(모서리에서 스치는 마디)과 한 줄 위의 마디는 세지 않는다.
   * 점 획은 꼭지 틈(dotOpening)으로 센다. 병서·겹받침은 낱자 틈을 맞춘(letterFits) 자리에서 잰다. 마지막으로 가장 좁은 획
   * 사이(평행 마디·두 낱자 사이·꼭지 틈)가 최소 틈(굵기의 0.3배)이 날 때까지 0.5까지 더 가늘게 한다. keep은 letterFits의 것.
   * ㅎ의 세 틈은 노드가 아니라 ㅎ의 획만 가늘게 해 연다(ringPlans) — ㄶ의 ㄴ, 머리 음절 호의 ㅗ가 함께 가늘어지지 않는다. device(기기
   * 글꼴 재료의 굵기 셈)는 한 글자를 그리므로 예전 꼭지 틈을 센다 */
  function strokeDensity(groups, axes, m, w, keep, device, letters) {
    /* 원소의 자리를 놓을 때 이미 잰 낱자 틈이 있으면 같은 이분 탐색을 되풀이하지 않는다. */
    var fits = letters || letterFits(groups, axes, m, w, keep);
    var placed = !fits.length ? groups : groups.map(function (lines, index) {
      var fit = fits.filter(function (item) { return item.group === index; })[0];
      return fit ? fitLetterLines(lines, fit) : lines;
    });
    var best = Infinity;
    var limit = 1;
    var spans = [];
    var measured = [];
    placed.forEach(function (lines) {
      best = Math.min(best, facingPitch(lines, axes, m, w, measured));
      lines.forEach(function (line) {
        var span = line[4] === 1 ? dotSpan(line, lines, device) : null;
        if (span && span.ring === undefined) {
          spans.push(span);
          limit = Math.min(limit, dotOpening(span, axes).k);
        }
      });
    });
    var k = Math.max(DENSITY_FLOOR, Math.min(1, limit, best === Infinity ? 1 : best / ((1 + DENSITY_GAP) * w)));
    if ((best === Infinity && !spans.length && !fits.length) || !axes.box) {
      return k;
    }
    /* 최소 틈 — 굵기 k·w로 다시 놓은 자리에서 가장 좁은 획 사이(꼭지 틈은 dotShifts가 열 수 있는 만큼 연 자리) */
    var narrowest = function (scale) {
      var at = elementAxes(axes.box, scale * axes.tx, scale * axes.ty);
      var gap = Infinity;
      placed.forEach(function (lines) {
        gap = Math.min(gap, facingPitch(lines, at, m, w, measured) - scale * w);
      });
      fits.forEach(function (fit) {
        gap = Math.min(gap, letterGap(placed[fit.group], at, m, scale * w));
      });
      spans.forEach(function (span) {
        var t = span.axis ? at.ty : at.tx;
        var inner = span.axis ? at.y(1) - at.y(0) : at.x(1) - at.x(0);
        gap = Math.min(gap, (dotOpening(span, at).open * inner - t) * w / (span.axis ? axes.ty : axes.tx));
      });
      return gap;
    };
    var floor = DENSITY_MIN_GAP * w;
    if (narrowest(k) >= floor) {
      return k;
    }
    if (narrowest(DENSITY_HARD_FLOOR) < floor) {
      return DENSITY_HARD_FLOOR;
    }
    var low = DENSITY_HARD_FLOOR;
    var high = k;
    for (var step = 0; step < 24; step += 1) {
      var middle = (low + high) / 2;
      if (narrowest(middle) >= floor) {
        low = middle;
      } else {
        high = middle;
      }
    }
    return low;
  }

  /* 점 획이 있는 묶음의 [원소 차례들, 마디들(densityLines 꼴)] — units는 원소마다 놓인 단위. 놓을 수 없는 원소가 있으면 마디는 null */
  function dotItems(units, group) {
    var spans = group[0].concat(group[1]);
    var items = spans.map(function (at, index) {
      var unit = units[at];
      return !unit ? null : unit.ring ? ringBox(unit.ring).concat([2]) : unit.box ? unit.box.concat([3]) :
        unit.line.slice(0, 4).concat([index < group[0].length ? 1 : 0]);
    });
    return [spans, items.indexOf(null) < 0 ? items : null];
  }

  /* 꼭지 틈을 연다 — 놓인 단위 좌표(머리 음절이면 2층 재귀가 옮긴 자리)에서 마주 보는 마디가 놓을 굵기의 1.6배보다 가까우면
   * 너머 획을 너머 끝을 둔 채 눌러 옮긴다. units는 원소마다 놓인 단위, dots는 점 획이 있는 묶음마다 [점 원소 차례들, 나머지 원소
   * 차례들](units의 차례). [{ spans: 옮길 원소 차례들, from, to }](remapUnit 범위). ㅎ은 ringPlans가 따로 연다 */
  function dotShifts(units, dots, axes) {
    var out = [];
    dots.forEach(function (group) {
      var found = dotItems(units, group);
      var spans = found[0];
      var items = found[1];
      group[0].forEach(function (dot, index) {
        var span = items && items[index][4] === 1 ? dotSpan(items[index], items) : null;
        var open = span && span.ring === undefined ? dotOpening(span, axes).open : 0;
        if (!span || !(open > Math.abs(span.face - span.dot) + 1e-6)) {
          return;
        }
        var from = [0, 0, 1, 1];
        var to = [0, 0, 1, 1];
        var face = span.dot + (span.face > span.dot ? open : -open);
        from[span.axis] = Math.min(span.face, span.far);
        from[span.axis + 2] = Math.max(span.face, span.far);
        to[span.axis] = Math.min(face, span.far);
        to[span.axis + 2] = Math.max(face, span.far);
        out.push({ spans: span.moved.map(function (at) { return spans[at]; }), from: from, to: to });
      });
    });
    return out;
  }

  /* ㅎ마다 제 굵기와 자리 — 꼭지·가로획·고리 위아래의 네 가로획이 한 상자에 쌓여 0.75 하한으로는 틈이 막힌다. ㅎ의 획만 k배(노드의
   * 밀도 계수 density 이하, 0.5까지)로 가늘게 하고 가로획과 고리 윗선을 내려 세 틈을 고르게 연다. full은 요청 굵기 그대로 놓은 자리다.
   * 가늘어진 만큼 꼭지 윗변과 고리 아랫변이 안으로 들어오면 머리 음절(호·희)의 ㅎ만 홀로 선 ㅎ보다 짧아진다 — 노드 굵기로 놓은 바깥
   * 끝을 지킨다(홀로 선 ㅎ은 그 끝이 상자 끝이라 그대로다).
   * [{ at: 원소 차례들(점, 가로획, 고리), k, axes: k로 놓을 자리, dot·bar: [옛 줄, 새 줄], ring: [[옛 윗선, 아랫선], [새 윗선, 아랫선]] }] */
  function ringPlans(units, dots, full, density) {
    var out = [];
    dots.forEach(function (group) {
      var found = dotItems(units, group);
      var spans = found[0];
      var items = found[1];
      group[0].forEach(function (dot, index) {
        var span = items && items[index][4] === 1 ? dotSpan(items[index], items) : null;
        if (!span || span.ring === undefined) {
          return;
        }
        var k = round4(Math.max(DENSITY_HARD_FLOOR, Math.min(density, dotOpening(span, full).k)));
        var axes = elementAxes(full.box, k * full.tx, k * full.ty);
        var base = elementAxes(full.box, density * full.tx, density * full.ty);
        var inner = axes.y(1) - axes.y(0);
        var edge = function (v, side) {
          return inner > 0 ? (base.y(v) + side * (base.ty - axes.ty) / 2 - axes.y(0)) / inner : v;
        };
        var top = edge(span.dot, -1);
        var far = edge(span.far, 1);
        var placed = function (v) { return top + (v - span.dot) * (far - top) / (span.far - span.dot); };
        var opening = dotOpening({ axis: span.axis, dot: top, face: placed(span.face), far: far, ring: span.ring }, axes);
        out.push({
          at: [dot, spans[span.moved[0] === span.ring ? span.moved[1] : span.moved[0]], spans[span.ring]],
          k: k,
          axes: axes,
          dot: [span.dot, top],
          bar: [span.face, top + opening.open],
          ring: [[items[span.ring][1], span.far], [Math.max(placed(items[span.ring][1]), opening.ring), far]]
        });
      });
    });
    return out;
  }

  /* 밀도 마디를 합친 노드의 조각 자리로 — fits는 묶음마다 [옮기기 전 범위, 옮긴 범위](머리 음절은 2층 재귀가 묶음마다 옮긴다),
   * 또는 { split, parts }(고정 모양의 통짜 모음 — 묶음 하나를 앞 조각 마디 수 split에서 갈라 앞·뒤 조각을 따로 옮긴다).
   * 맞춤이 없는 묶음은 그대로 */
  function movedLines(groups, fits) {
    if (!fits) { return groups; }
    var move = function (line, fit) {
      if (!fit) { return line; }
      var moved = remapUnit({ box: line }, fit[0], fit[1]).box;
      for (var i = 4; i < line.length; i += 1) { moved.push(line[i]); }
      return moved;
    };
    return groups.map(function (lines, index) {
      var fit = fits[index];
      if (fit && fit.parts) {
        return lines.map(function (line, at) { return move(line, fit.parts[at < fit.split ? 0 : 1]); });
      }
      return lines.map(function (line) { return move(line, fit); });
    });
  }

  /* 뼈대 단위 → 노드 em의 CSS 값. DOM과 원소 표를 읽지 않고 선언 차례와 숫자 서식을 보존한다.
   * 미리 만드는 표와 도구는 [이름, 값] 쌍의 목록을 받는다. DOM에 적을 때는 한 배열에서 둘씩 읽는다. */
  function elementPlacement(unit, axes, packed) {
    var values;
    var x = axes.x;
    var y = axes.y;
    if (unit.ring) {
      values = ["--fy-el-cx", round4(x(unit.ring[0])) + "em",
        "--fy-el-cy", round4(y(unit.ring[1])) + "em",
        "--fy-el-rx", round4(unit.ring[2] * (x(1) - x(0))) + "em",
        "--fy-el-ry", round4(unit.ring[3] * (y(1) - y(0))) + "em"];
    } else if (unit.box) {
      /* 한 축이 선 하나라 두께가 없으면 그 굵기만큼 넓힌다 */
      var left = x(unit.box[0]);
      var top = y(unit.box[1]);
      var width = x(unit.box[2]) - left;
      var height = y(unit.box[3]) - top;
      if (width < axes.tx) { left -= (axes.tx - width) / 2; width = axes.tx; }
      if (height < axes.ty) { top -= (axes.ty - height) / 2; height = axes.ty; }
      values = ["--fy-el-x", round4(left) + "em", "--fy-el-y", round4(top) + "em",
        "--fy-el-bw", round4(width) + "em", "--fy-el-bh", round4(height) + "em"];
    } else {
      var x1 = x(unit.line[0]);
      var y1 = y(unit.line[1]);
      var dx = x(unit.line[2]) - x1;
      var dy = y(unit.line[3]) - y1;
      values = ["--fy-el-x", round4(x1) + "em", "--fy-el-y", round4(y1) + "em",
        "--fy-el-len", round4(Math.sqrt(dx * dx + dy * dy)) + "em",
        "--fy-el-angle", round4(Math.atan2(dy, dx) * 180 / Math.PI) + "deg"];
    }
    if (packed) { return values; }
    return [[values[0], values[1]], [values[2], values[3]], [values[4], values[5]], [values[6], values[7]]];
  }

  /* base: ELEMENT_UNITS에 남길 단위(꼭지 틈은 옮기기 전 것) */
  function placeElement(span, unit, axes, base) {
    var values = elementPlacement(unit, axes, true);
    for (var i = 0; i < values.length; i += 2) {
      span.style.setProperty(values[i], values[i + 1]);
    }
    if (ELEMENT_UNITS) {
      ELEMENT_UNITS.set(span, base || unit);
    }
  }

  var BORROWED_SPRITE_SPANS = typeof WeakMap === "function" ? new WeakMap() : null;

  function paintBorrowedSpriteSpan(span, info, hostMask) {
    if (!span || !info) { return; }
    var useMask = info.paint === "mask" || (info.paintAuto && hostMask);
    if (useMask) {
      span.style.backgroundImage = "";
      span.style.backgroundSize = "";
      span.style.backgroundPosition = "";
      span.style.backgroundRepeat = "";
      span.style.background = "var(--fy-sprite-fill, currentColor)";
      span.style.webkitMaskImage = info.url;
      span.style.maskImage = info.url;
      span.style.webkitMaskSize = info.size;
      span.style.maskSize = info.size;
      span.style.webkitMaskPosition = info.pos;
      span.style.maskPosition = info.pos;
      span.style.webkitMaskRepeat = "no-repeat";
      span.style.maskRepeat = "no-repeat";
    } else {
      span.style.background = "";
      span.style.webkitMaskImage = "";
      span.style.maskImage = "";
      span.style.webkitMaskSize = "";
      span.style.maskSize = "";
      span.style.webkitMaskPosition = "";
      span.style.maskPosition = "";
      span.style.webkitMaskRepeat = "";
      span.style.maskRepeat = "";
      span.style.backgroundImage = info.url;
      span.style.backgroundSize = info.size;
      span.style.backgroundPosition = info.pos;
      span.style.backgroundRepeat = "no-repeat";
    }
  }

  /* 그림 하나를 획들의 상자(뼈대 좌표 → 노드 em)에 맞춰 놓는다. split(첫 낱자의 도형 수)이면 낱자마다 원소 하나 — 둘 다 같은
   * 상자·viewBox에 제 낱자의 도형만 담아, 낱자 틈 맞춤(balanceElementNode)이 낱자를 따로 옮길 수 있다 */
  function appendDrawing(hoek, set, key, strokes, axes, doc, split, borrow, hostMask, borrowed) {
    if (borrow && borrow.nodeFace === "sprite") {
      var targetEm = strokesRegion(strokes, axes, axes.tx);
      var placed = computeBorrowedPlacement(borrow.slice, targetEm);
      var pb = placed ? placed.placedBox : targetEm;
      var span = doc.createElement("span");
      span.setAttribute("part", "element");
      span.setAttribute("data-element", "box");
      span.style.setProperty("--fy-el-x", round4(pb[0]) + "em");
      span.style.setProperty("--fy-el-y", round4(pb[1]) + "em");
      span.style.setProperty("--fy-el-bw", round4(pb[2] - pb[0]) + "em");
      span.style.setProperty("--fy-el-bh", round4(pb[3] - pb[1]) + "em");
      span.style.overflow = "hidden";
      if (placed && placed.rotate) {
        span.style.transform = "rotate(" + round4(placed.rotate) + "deg)";
        span.style.transformOrigin = round4(placed.transformOrigin[0]) + "% " + round4(placed.transformOrigin[1]) + "%";
      }
      if (borrow.rendering === "pixelated" || borrow.rendering === "crisp-edges") {
        span.style.imageRendering = borrow.rendering;
      }
      var cellView = doc && doc.defaultView;
      var isoUrl = borrowed && borrow.cellRow !== null && borrow.cellCol !== null && cellView && placed
        ? borrowedSvgCellUrl(borrow, placed.cropViewBox, cellView, borrowed)
        : null;
      var paintInfo;
      if (isoUrl) {
        paintInfo = {
          paint: borrow.paint || "image",
          paintAuto: Boolean(borrow.paintAuto),
          url: 'url("' + isoUrl + '")',
          size: "100% 100%",
          pos: "0% 0%"
        };
      } else {
        var rect = borrow.cellRect;
        var uv = (placed && placed.cellUvClip) || [0, 0, 1, 1];
        var cx = rect[0] + uv[0] * rect[2];
        var cy = rect[1] + uv[1] * rect[3];
        var cw = Math.max(1e-6, (uv[2] - uv[0]) * rect[2]);
        var ch = Math.max(1e-6, (uv[3] - uv[1]) * rect[3]);
        var sw = borrow.sheetDims.width;
        var sh = borrow.sheetDims.height;
        var bgSize = round4((sw / cw) * 100) + "% " + round4((sh / ch) * 100) + "%";
        var px = sw > cw + 1e-6 ? round4((cx / (sw - cw)) * 100) : 0;
        var py = sh > ch + 1e-6 ? round4((cy / (sh - ch)) * 100) : 0;
        paintInfo = {
          paint: borrow.paint || "image",
          paintAuto: Boolean(borrow.paintAuto),
          url: 'url("' + String(borrow.sheetUrl).replace(/["\\]/g, "\\$&") + '")',
          size: bgSize,
          pos: px + "% " + py + "%"
        };
      }
      paintBorrowedSpriteSpan(span, paintInfo, Boolean(hostMask));
      if (BORROWED_SPRITE_SPANS) { BORROWED_SPRITE_SPANS.set(span, paintInfo); }
      hoek.appendChild(span);
      return;
    }
    (split ? [0, 1] : [-1]).forEach(function (letter) {
      var span = doc.createElement("span");
      span.setAttribute("part", "element");
      span.setAttribute("data-element", "box");
      placeElement(span, { box: strokesExtent(strokes) }, axes);
      var svg = boxCell(set, key, doc, letter < 0 ? null : [letter, split]);
      if (borrow && borrow.nodeFace === "svg" && borrow.placement) {
        svg.setAttribute("viewBox", borrow.placement.cropViewBox.join(" "));
        svg.setAttribute("preserveAspectRatio", borrow.placement.preserveAspectRatio || "xMidYMid meet");
        if (borrow.placement.rotate) {
          svg.style.transform = "rotate(" + round4(borrow.placement.rotate) + "deg)";
          svg.style.transformOrigin = round4(borrow.placement.transformOrigin[0]) + "% " + round4(borrow.placement.transformOrigin[1]) + "%";
        }
      }
      span.appendChild(svg);
      hoek.appendChild(span);
    });
  }

  /* 낱자로 가르는 병서(세트 칸의 parts가 듣는 자모) — 겹받침 칸의 parts는 쓰지 않는다(문서 계약: 병서 칸만) */
  var DRAWN_DOUBLES = "ㄲㄸㅃㅆㅉ";

  /* 칸 계약 세트의 병서 그림(ㄲ·ㄸ·ㅃ·ㅆ·ㅉ 칸 하나가 두 낱자를 함께 그렸다)을 낱자로 가를 수 있으면 첫 낱자의 도형 수, 아니면 0.
   * 묶음 전체를 그 그림 하나가 맡고, 세트가 칸의 낱자 범위(parts)를 밝혔고, 도형이 획마다 하나(획순)이고 채운 도형이 없을 때만 —
   * 그림 한 장은 굵기가 그대로(non-scaling-stroke)인 채 늘어나 좁은 자리(세벌)에서 두 낱자가 붙었다 */
  function drawnLetterSplit(item, group) {
    if (DRAWN_DOUBLES.indexOf(String(group[0]).charAt(0)) < 0) {
      return 0;
    }
    var set = item.drawing && !item.font ? item.set : null;
    var shapes = set && set.frame === "box" && set.cellParts && set.cellParts[item.drawing] ? set.cells[item.drawing] : null;
    var split = shapes && item.strokes === group[1] ? letterSplit(group[0]) : 0;
    if (!split || shapes.length !== strokeCount(group[0]) || shapes.some(function (shape) { return shape.fill; })) {
      return 0;
    }
    return split;
  }

  /* 낱자로 가른 그림 item의 묶음 마디: 낱자마다 마디의 가로 범위를 세트의 낱자 범위(parts — 칸 좌표, 그림 상자 = 획들의 상자)로 옮긴다 */
  function drawnLetterLines(lines, item) {
    var parts = item.set.cellParts[item.drawing];
    var cell = item.set.cellBoxes[item.drawing] || item.set.box;
    var unit = strokesExtent(item.strokes);
    var x = function (v) { return unit[0] + (v - cell[0]) / (cell[2] - cell[0]) * (unit[2] - unit[0]); };
    var extent = function (letter) {
      var xs = [];
      lines.forEach(function (line) {
        if (line[7] === letter) {
          xs.push(line[0], line[2]);
        }
      });
      return xs.length ? [Math.min.apply(null, xs), Math.max.apply(null, xs)] : null;
    };
    var from = [extent(0), extent(1)];
    if (!from[0] || !from[1]) {
      return lines;
    }
    return fitLetterLines(lines, { from: from, to: parts.map(function (part) { return [x(part[0]), x(part[2])]; }) });
  }

  function createHoek(doc, headPart) {
    var node = doc.createElement("span");
    node.setAttribute("part", "hoek");
    if (headPart) { node.setAttribute("data-fy-head-part", headPart); }
    return node;
  }

  function cloneStroke(node, links) {
    var copy = node.cloneNode(true);
    if (ELEMENT_UNITS) {
      /* 직접 만든 선·원만 있으므로 두 형제 목록을 나란히 따라간다. */
      var from = node.firstElementChild;
      for (var span = copy.firstElementChild; span; span = span.nextElementSibling) {
        ELEMENT_UNITS.set(span, ELEMENT_UNITS.get(from));
        if (links) { links.set(from, span); }
        from = from.nextElementSibling;
      }
    }
    return copy;
  }

  /* 같은 획이라도 자리 상자와 머리 조각, 획 차례와 역할이 다르면 따로 짓는다. 같은 표준 굵기로 놓은
   * 원소의 원래 좌표만 공유한다. 노드를 옮길 때는 placeElement가 새 좌표로 해당 원소의 항목만 바꾼다. */
  function strokeHoek(doc, headPart, axes, item, templates) {
    var number = (item.order === null || item.order === undefined ? item.index : item.order) + 1;
    var role = item.row;
    if (item.set || item.alias) { templates = null; }
    var prior = templates && templates.get(item.stroke);
    if (prior && prior.box === axes.box && prior.head === headPart && prior.number === number && prior.role === role) {
      return cloneStroke(prior.node);
    }
    var node = createHoek(doc, headPart);
    node.setAttribute("data-hoek", String(number));
    if (role) {
      node.setAttribute("data-hoek-kind", role[0]);
      node.setAttribute("data-hoek-from", role[1]);
      node.setAttribute("data-hoek-letter", role[2]);
      node.setAttribute("data-hoek-role", role[3]);
    }
    appendStroke(node, item.set, item.stroke, item.alias, axes, doc);
    if (templates && typeof node.cloneNode === "function") {
      templates.set(item.stroke, { node: node, box: axes.box, head: headPart, number: number, role: role });
    }
    return node;
  }

  /* 획 하나: 마디마다 그림 열쇠(alias — 원소 그림 @line·@dot·@ring 또는 원형 그림 ㅡ·ㆍ·ㅇ, 해석기가 보이는 칸으로 고른다)를
   * 마디 길이 × 획 굵기 상자에 돌려 놓는다(동그라미는 고리 상자). 열쇠가 없으면 CSS 상자 */
  function appendStroke(hoek, set, stroke, alias, axes, doc) {
    (stroke.ring ? [stroke] : stroke).forEach(function (piece) {
      var span = doc.createElement("span");
      span.setAttribute("part", "element");
      if (piece.ring) {
        span.setAttribute("data-element", "ring");
        placeElement(span, { ring: piece.ring }, axes);
      } else {
        span.setAttribute("data-element", "line");
        placeElement(span, { line: piece }, axes);
        span.style.setProperty("--fy-el-s", String(piece[4]));
        span.style.setProperty("--fy-el-e", String(piece[5]));
      }
      if (set && alias) {
        span.setAttribute("data-element-drawing", alias);
        span.appendChild(boxCell(set, alias, doc));
      }
      hoek.appendChild(span);
    });
  }

  /* 칸 계약 그림 하나의 <svg>. viewBox는 세트가 밝힌 그림 범위(box)라 그 범위가 놓일 상자를 채운다. letter([낱자 0|1, 첫 낱자의
   * 도형 수])면 그 낱자의 도형만 */
  function boxCell(set, key, doc, letter) {
    var cache = set.templates ? set.templates.get(doc) : null;
    if (!cache) {
      cache = Object.create(null);
      if (set.templates) {
        set.templates.set(doc, cache);
      }
    }
    var id = letter ? key + "#" + letter[0] : key;
    if (!cache[id]) {
      var svg = doc.createElementNS(SVG_NS, "svg");
      var b = set.cellBoxes[key] || set.box;
      svg.setAttribute("part", "vector");
      svg.setAttribute("viewBox", b[0] + " " + b[1] + " " + (b[2] - b[0]) + " " + (b[3] - b[1]));
      svg.setAttribute("preserveAspectRatio", "none");
      svg.setAttribute("aria-hidden", "true");
      svg.setAttribute("focusable", "false");
      svg.setAttribute("data-cell", key);
      svg.setAttribute("stroke-linecap", set.cap);
      svg.setAttribute("stroke-linejoin", set.join);
      set.cells[key].forEach(function (shape, index) {
        var element;
        if (letter && (index < letter[1] ? 0 : 1) !== letter[0]) {
          return;
        }
        if (shape.type === "path") {
          element = doc.createElementNS(SVG_NS, "path");
          element.setAttribute("d", shape.d);
        } else {
          element = doc.createElementNS(SVG_NS, "ellipse");
          ["cx", "cy", "rx", "ry"].forEach(function (attribute, index) {
            element.setAttribute(attribute, String(shape.values[index]));
          });
        }
        if (shape.fill) {
          element.setAttribute("data-fill", "");
        }
        svg.appendChild(element);
      });
      cache[id] = svg;
    }
    return cache[id].cloneNode(true);
  }

  /* 같은 도장도 브라우저가 자모 크기를 px로 적어 주는 자릿수가 다르다. 편집한 바탕에서
   * 도장 짐작과 달랐던 굵기만 조금 기억한다. 같은 크기에 다른 굵기가 보이면 그 칸은 비운다. */
  var STAMP_WIDTH_LIMIT = 32;

  function recordStampWidth(widths, scale, actual, guessed) {
    var seen = widths ? widths.get(scale) : undefined;
    if (seen !== undefined) {
      if (seen !== null && seen !== actual) { widths.set(scale, null); }
    } else if (actual !== guessed && (!widths || widths.size < STAMP_WIDTH_LIMIT)) {
      if (!widths) { widths = new Map(); }
      widths.set(scale, actual);
    }
    return widths;
  }

  /* slot이 자모를 가로·세로로 다르게 늘여도 획 굵기가 고르게: 노드의 실제 변환에서 획의 굵기 방향(법선)과
   * 길이 방향이 늘어난 배율을 재서 그만큼 되돌린다(--fy-el-k 굵기, --fy-el-kd 끝 늘이기). SVG 재료의 그림 <svg>도
   * 같은 값으로 되돌린다(font-kku.css) — non-scaling-stroke가 노드 변환을 빼지 않아서다. 획이 촘촘한 노드는 밀도 굵기
   * 계수(--fy-el-density)로 가늘게 한다(strokeDensity). 노드마다 계산된 스타일을 한 번씩 읽으므로 일괄 렌더가 끝난 뒤
   * 한꺼번에 한다. 적을 값은 되도록 넣기 전에 짐작해 둔다(굵기 보정 미리 적기) */
  function balanceElementStrokes(hosts) {
    var deferred = { swept: false };
    var work = [];
    var fitted = [];
    var transforms = new Map();
    hosts.forEach(function (host) {
      var state = STATE.get(host);
      var face = state && state.options.fontMeta.face;
      if (!state || (face !== "element" && face !== "svg" && face !== "mixed") || !host.isConnected) {
        return;
      }
      /* 그려지지 않은 바탕 요소(display: none 안 — 닫힌 탭·접힌 칸)는 변환이 none이라 배율 1로 굳는다. 보일 때 다시 맞춘다 */
      if (unrenderedHost(host)) {
        deferHost(host, deferred);
        return;
      }
      var root = getManagedRoot(host);
      /* 세벌 고정 도장의 밀도 계수는 프로파일 굵기(stroke, 바탕 em)로 셈했다 — 바탕 요소의 실제 굵기가 다르면 노드마다 다시 셈한다 */
      var profile = fixedLayout(state.options.fontMeta);
      var hostStyle = profile ? computedStyleFor(host) : null;
      var width = hostStyle ? parseFloat(hostStyle.getPropertyValue("--fy-el-w")) : 0;
      var size = hostStyle ? parseFloat(hostStyle.fontSize) : 0;
      var follow = Boolean(hostStyle) && typeof profile.stroke === "number" && Math.abs(width / (size || 1) - profile.stroke) > 1e-4;
      var score = 0;
      var prior = state.priorStrokeHint || state.strokeHint;
      var widths = prior && prior.size === size && prior.width === width ? prior.widths : null;
      var titles = state.titlePositions;
      if (root) {
        Array.prototype.forEach.call(root.querySelectorAll(DRAWN_NODES), function (node) {
          var nodeFace = node.getAttribute("data-fy-node-face");
          if (nodeFace === "sprite") {
            return;
          }
          if (node.querySelector('[part="element"]')) {
            var stamp = profile ? shapeStampFor(node, profile) : null;
            var read = readStrokes(node, follow, stamp ? String(stamp[8]) : "", transforms);
            /* 편집 때 새 글자에도 도장을 쓸 만한지, 이미 읽은 값으로 가늠한다. 맞고 틀림은 넣은 뒤에 따로 확인한다. */
            if (stamp) {
              var nominal = size * stamp[2];
              var matches = read.follow === follow && read.m[0] === stamp[3] && read.m[1] === 0 && read.m[2] === 0 && read.m[3] === stamp[4] &&
                Math.abs(read.w - width / nominal) < 1e-6;
              score += matches ? 1 : -1;
              if (state.priorStrokeHint && matches && read.w > 0) {
                widths = recordStampWidth(widths, stamp[2], read.w, width / round4(nominal));
              }
            }
            if (titles && read.w > 0 && !hasMovedParts(node)) {
              recordTitlePosition(titles, node, read);
            }
            work.push([node, read, face !== "mixed" || nodeFace === "element"]);
          }
        });
        state.strokeHint = score >= 0 && width > 0 && size > 0 ? { width: width, size: size } : null;
        if (widths && state.strokeHint) { state.strokeHint.widths = widths; }
        if (state.priorStrokeHint) { state.priorStrokeHint = null; }
        fitted.push(host);
      }
    });
    var plans = new Map();
    work.forEach(function (item) {
      var read = item[1];
      if (SETTLE_STROKE_SCALE) { settleStrokeScale(item[0], read); }
      if (item[2]) { rememberStrokes(item[0], read); }
      if (sameKeptFit(item[0], "strokes", read) || takePrefit(item[0], read)) {
        return;
      }
      balanceElementNode(item[0], read.m, read.w, read.follow, read.stamp, false, plans);
    });
    noteStrokeFits(fitted);
  }

  /* 획의 늘임·기울임만 읽는다. 옮기는 두 값은 굵기 셈에 들지 않는다. */
  function strokeMatrix(value) {
    var match = /matrix\(([^)]+)\)/.exec(value);
    return match ? match[1].split(",", 4).map(Number) : [1, 0, 0, 1];
  }

  function readStrokes(node, follow, stamp, transforms) {
    var style = computedStyleFor(node);
    var transform = style ? style.transform || "" : "";
    var plus = elementPlus(style);
    /* 획 굵기(바탕 요소에서 굳힌 길이 + 자모 보정의 획 두께 --fy-el-plus, ADR-030 §7)를 노드 em으로 */
    var w = style ? (parseFloat(style.getPropertyValue("--fy-el-w")) + plus) / (parseFloat(style.fontSize) || 1) : NaN;
    /* 획 두께 보정이 있으면 모양 값의 밀도 굵기 계수를 실제 굵기로 다시 셈한다. */
    follow = follow || plus !== 0;
    /* 이번 맞춤 묶음에서 같은 변환 문자열은 한 번만 푼다. 굵기와 밀도 조건도 같은 노드는 읽은 값 전체를 함께 쓴다. */
    var previous = transforms && transforms.get(transform);
    if (previous && previous.w === w && previous.follow === follow && previous.stamp === stamp) {
      return previous;
    }
    var read = { m: previous ? previous.m : strokeMatrix(transform), w: w, follow: follow, stamp: stamp };
    if (transforms) { transforms.set(transform, read); }
    return read;
  }

  /* ── 굵기 보정 미리 적기 ──
   * 보정에 드는 값(노드 변환, 굵기)은 노드를 넣은 뒤에야 읽힌다. 읽고 나서 적으면 방금 계산한 획의 스타일을 한 번 더 계산하게 된다. 그래서
   * 글을 다시 그릴 때 지난 나무의 같은 글자에서 읽었던 값으로 새 노드를 넣기 전에 먼저 보정하고(prefitStrokes), 넣은 뒤 읽은 값이 같은
   * 노드는 다시 적지 않는다(takePrefit). 고정 모양에서는 도장, 네모꼴에서는 지난 자리의 값을 짐작에 쓴다. 셋이 결과를 지킨다.
   *   1. 보정이 받는 값이 모두 같을 때만 그대로 둔다(sameStrokeRead). 다르면 읽은 값으로 다시 적는다
   *   2. 획의 자리를 옮기는 맞춤(fitPartTargets)은 옮기기 전에 되돌린다. 보정은 옮긴 자리로 셈해야 한다
   *   3. 보정이 돌지 않은 노드(보이지 않는 바탕 요소)는 묶음 끝에 되돌린다(runRenderJobs)
   * PREFITS는 지금 묶음이 짐작한 노드만 든다. 되돌리기는 지은 그대로로 돌아가는 일이다 — 짓는 쪽은 기준 굵기로 놓고 굵기 값은 적지 않는다 */
  var STROKE_VALUES = ["--fy-el-density", "--fy-el-k", "--fy-el-kd", "--fy-el-kx", "--fy-el-ky"];
  var PREFITS = null;

  /* 떼어 둔 나무 안에서 기본 획만 옮긴다. 꼭지와 나머지 획, 병서와 겹받침의 두 낱자는
   * 맞춤 때 자기 원소를 찾아야 한다. 원래 좌표를 공유해도 마디를 가리키는 목록은 새로 잇는다. */
  function copyStrokes(origin, node, fitted) {
    var initial = JAMO_DRAWINGS.get(origin);
    var target = JAMO_DRAWINGS.get(node);
    var dots = initial.dots;
    var letters = initial.letters;
    var links = dots || letters ? new Map() : null;
    for (var part = origin.firstElementChild; part; part = part.nextElementSibling) {
      node.appendChild(cloneStroke(part, links));
    }
    if (links) {
      var peer = function (span) { return links.get(span); };
      if (dots) {
        target.dots = dots.map(function (pair) { return [pair[0].map(peer), pair[1].map(peer)]; });
      }
      if (letters) {
        target.letters = letters.map(function (group) { return [group[0], group[1].map(peer), group[2].map(peer)]; });
      }
    }
    if (fitted) {
      var density = origin.style.getPropertyValue("--fy-el-density");
      if (density) { node.style.setProperty("--fy-el-density", density); }
    }
  }

  /* 보정 계획은 이 나무 하나의 짐작에만 쓴다. copies에는 첫 자모 → 나머지 자모들, 나머지 자모 → null을
   * 적어 두므로 어느 자모의 쓰기를 미룰지 바로 확인할 수 있다. */
  function prefitPlans(copies) {
    return { strokes: new Map(), copies: copies };
  }

  /* 짐작이 다르면 아직 기준 굵기인 첫 자모에서 복제한다. 같은 자모마다 서로 다른 짐작 네 가지까지만
   * 모은다. 붙인 뒤 각 자모의 실제 값을 읽고, 어긋난 자리만 되돌리는 일은 takePrefit이 그대로 한다. */
  function finishStrokeCopies(plans) {
    function fit(node, read) {
      if (read) { balanceElementNode(node, read.m, read.w, read.follow, read.stamp, true, plans.strokes); }
    }
    function prediction(node) {
      var request = PREFITS && PREFITS.get(node);
      return request && request.read;
    }
    plans.copies.forEach(function (others, origin) {
      if (!others) { return; }
      var choices = [{ node: origin, read: prediction(origin), peers: [] }];
      others.forEach(function (node) {
        var read = prediction(node);
        for (var i = 0; i < choices.length; i += 1) {
          var prior = choices[i].read;
          if (prior === read || (prior && read && prior.w === read.w && sameStrokeRead(prior, read))) {
            choices[i].peers.push(node);
            return;
          }
        }
        copyStrokes(origin, node, false);
        if (choices.length < 4) {
          choices.push({ node: node, read: read, peers: [] });
        } else {
          fit(node, read);
        }
      });
      choices.forEach(function (choice) {
        fit(choice.node, choice.read);
        /* 첫 사본의 획은 style을 직접 고치지 않았다. 다음부터 그 사본을 틀로 쓰면 WebKit에서
         * 같은 모양을 반복해서 만들 때 메모리가 덜 든다. 모든 노드는 아직 문서 밖에 있다. */
        choice.peers.forEach(function (node, index) {
          copyStrokes(index ? choice.peers[0] : choice.node, node, Boolean(choice.read));
        });
      });
    });
  }

  /* 옮긴 노드(합친 노드, 네모꼴 나누기)는 넣은 뒤의 자리로 셈하므로 다음에 짐작하지 않는다 */
  function rememberStrokes(node, read) {
    if (!JAMO_DRAWINGS) { return; }
    var info = writableStrokeInfo(node);
    info.last = info.fits ? null : read;
  }

  /* 혼합 디자인은 한 글자의 자모마다 재료가 다를 수 있다. 원소 획만 그린 노드에서 읽은 값만 기억하고,
   * 새 나무에서도 원소 획으로만 그린 노드에 쓴다. 한 자모 안에서 재료를 섞은 경우는 붙인 뒤 맞춘다. */
  function prefitBox(node, mixed) {
    if (mixed && node.getAttribute("data-fy-node-face") !== "element") { return null; }
    var info = JAMO_DRAWINGS.get(node);
    return info && info.box;
  }

  /* 아직 넣지 않은 나무 root의 노드마다, 지난 나무 before의 같은 글자(같은 차례면 그것, 아니면 처음 나온 것)에서 읽은 값으로 보정해 둔다 */
  function prefitStrokes(root, previous, meta, plans) {
    var hint = previous.strokeHint;
    var table = INK_BOXES[meta.inkBoxes];
    var mixed = meta.face === "mixed";
    if (!JAMO_DRAWINGS || !table || (!mixed && meta.face !== "element" && meta.face !== "svg")) {
      return;
    }
    var glyphs = previous.root.querySelectorAll('[part="glyph"]');
    var current = root.querySelectorAll('[part="glyph"]');
    if (!current.length) { return; }
    plans = plans || prefitPlans();
    var first = new Map();
    var missing = [];
    var changed;
    Array.prototype.forEach.call(glyphs, function (glyph) {
      var source = glyph.getAttribute("data-source");
      if (!first.has(source)) { first.set(source, glyph); }
    });
    Array.prototype.forEach.call(current, function (glyph, order) {
      var source = glyph.getAttribute("data-source");
      var twin = glyphs[order] && glyphs[order].getAttribute("data-source") === source ? glyphs[order] : first.get(source);
      if (!twin) {
        missing.push(glyph);
        changed = order;
        return;
      }
      var known = twin.querySelectorAll(DRAWN_NODES);
      Array.prototype.forEach.call(glyph.querySelectorAll(DRAWN_NODES), function (node, index) {
        var read = known[index] ? previousStroke(known[index]) : null;
        var box = prefitBox(node, mixed);
        if (!read || !box) { return; }
        prefitNode(node, read, box, table, mixed, plans);
      });
    });
    /* 고정 모양은 한 글자만 바뀌어도 지난 바탕의 굵기와 크기로 먼저 놓는다. 자모마다 크기나 변환을 바꾸어
     * 도장이 절반 넘게 틀렸던 바탕에는 hint가 없다. 혼합 디자인의 한 글자 교체는 재료를 확인한 뒤에 맞춘다. */
    if (!missing.length || (mixed && missing.length === 1)) { return previous.strokeSamples; }
    if (hint) {
      missing.forEach(function (glyph) { prefitFromStamps(glyph, meta, hint.width / hint.size, hint, plans); });
    } else if (!fixedLayout(meta)) {
      var sample = missing.length === 1 && glyphs[changed] ? [glyphs[changed]] : glyphs;
      return prefitFromPositions(missing, sample, table, mixed, previous.strokeSamples, plans);
    }
  }

  /* 획과 그림 칸을 다시 찾을 때는 한글 음절 번호만 쓴다. 지난 글자 노드나 원문을 붙잡지 않는다. */
  function glyphSyllableIndex(glyph) {
    var source = glyph && glyph.getAttribute("data-source");
    return source && source.length === 1 && isHangulSyllable(source) ? source.charCodeAt(0) - HANGUL_BASE : -1;
  }

  /* 이번에 확인한 값이 먼저다. 빈 자리만 최근 순으로 채우며 서로 다른 값이 나온 그림 칸(null)은 옮기지 않는다. */
  function keepMeasuredSlots(table, previous, limit) {
    for (var pair of previous) {
      if (table.size >= limit) { break; }
      if (pair[1] && !table.has(pair[0])) { table.set(pair[0], pair[1]); }
    }
  }

  var TITLE_POSITIONS = typeof WeakMap === "function" ? new WeakMap() : null;
  var TITLE_POSITION_LIMIT = 256;

  /* 새 바탕을 여럿 함께 놓는데 직전에 확인한 자리가 없으면, 쓰기 전에 각 바탕의 CSS에서 자모 크기와 배율을 읽는다.
   * 바탕마다 굵기가 다를 수 있다. 자모에 직접 걸린 보정은 넣은 뒤에만 보이므로 도장과 같이 첫 바탕에서 먼저 확인한다. */
  function firstTitlePositions(job) {
    var host = job.host;
    var meta = job.style.fontMeta;
    if (!TITLE_POSITIONS || !HAS_WEAKREF || !meta || meta.face !== "element" || !INK_BOXES[meta.inkBoxes] ||
        fixedLayout(meta) || typeof host.getRootNode !== "function" || typeof document === "undefined" || host.ownerDocument !== document) { return; }
    var ref = TITLE_POSITIONS.get(host.getRootNode());
    var known = ref && ref.deref();
    if (known && known.font === job.options.font) { return; }
    var weight = firstStroke(host);
    if (!(weight > 0)) { return; }
    var style = computedStyleFor(host);
    var size = parseFloat(style.fontSize);
    var width = round4(size * weight);
    if (!(size > 0 && width > 0)) { return; }
    var slots = new Map();
    Object.keys(SLOT_CLASSES).forEach(function (pos) {
      var prefix = "--fy-" + pos + "-";
      var em = /^([.0-9]+)em$/.exec(readWord(style, prefix + "size"));
      var pixels = em && round4(size * +em[1]);
      if (!(pixels > 0)) { return; }
      var x = Number(readWord(style, prefix + "scale-x"));
      var y = Number(readWord(style, prefix + "scale-y"));
      if (x && y && isFinite(x) && isFinite(y)) {
        slots.set(pos, { m: [x, 0, 0, y], w: width / pixels, follow: false, stamp: "" });
      }
    });
    return slots.size ? slots : null;
  }

  /* 새 바탕에는 이전 나무가 없다. 같은 문서나 그림자 트리에서 마지막으로 그린 네모꼴 글꼴의
   * 자리·자모별 변환과 굵기를 빌린다. 이 표는 바탕이 들고 트리는 약하게만 가리킨다.
   * 원문, 음절, 노드를 넣지 않는다. 붙인 뒤에는 다른 짐작과 같이 실제 값으로 확인한다. */
  function prefitTitle(host, root, options, initial, plans) {
    var meta = options.fontMeta;
    var table = meta && INK_BOXES[meta.inkBoxes];
    if (!TITLE_POSITIONS || !JAMO_DRAWINGS || !table || meta.face !== "element" ||
        fixedLayout(meta) || typeof host.getRootNode !== "function") { return; }
    var scope = host.getRootNode();
    var ref = TITLE_POSITIONS.get(scope);
    var titles = ref && ref.deref();
    if (!titles || titles.font !== options.font) {
      titles = { font: options.font, slots: new Map(), known: 0 };
      TITLE_POSITIONS.set(scope, makeRef(titles));
    }
    if (titles.known || initial) {
      plans = plans || prefitPlans();
      Array.prototype.forEach.call(root.querySelectorAll('[part~="jamo"]'), function (node) {
        var shape = JAMO_DRAWINGS.get(node);
        var box = shape && shape.box;
        var key = box && titlePosition(node);
        var read = key && titles.slots.get(key);
        if (initial && key && read === undefined) { read = initial.get(node.getAttribute("data-fy-pos")); }
        if (read) { prefitNode(node, read, box, table, true, plans); }
      });
    }
    return titles;
  }

  function titlePosition(node) {
    var pos = node.getAttribute("data-fy-pos");
    var jamo = node.getAttribute("data-jamo");
    return pos && own(SLOT_CLASSES, pos) && jamo && jamo.length === 1 ? pos + ":" + jamo.charCodeAt(0) : null;
  }

  function recordTitlePosition(titles, node, read) {
    var key = titlePosition(node);
    var slots = titles.slots;
    if (!key || (slots.size >= TITLE_POSITION_LIMIT && !slots.has(key))) { return; }
    var previous = slots.get(key);
    if (previous === undefined) {
      slots.set(key, read);
      titles.known += 1;
    } else if (previous && (previous.w !== read.w || !sameStrokeRead(previous, read))) {
      /* 문맥이나 CSS에 따라 다른 값을 쓰는 자리다. 이 표에서는 다시 짐작하지 않는다. */
      slots.set(key, null);
      titles.known -= 1;
    }
  }

  var STROKE_SAMPLE_LIMIT = 128;

  /* 네모꼴은 새 글자 수만큼만 직전 글에서 고르게 뽑는다. 같은 음절의 자모별 측정값을 다음 편집까지 남겨
   * 문장을 되돌리면 다시 쓴다. 혼합 디자인은 같은 음절의 자모마다 재료가 달라질 수 있어 이 표를 만들지 않는다.
   * 처음 보는 음절은 같은 자리(data-fy-pos)의 같은 자모를 먼저 고르고, 없으면 그 자리에서 서로 다른 값을 하나씩
   * 짝지어 지우고 남은 값을 쓴다. 어느 쪽이든 넣은 뒤 자모별 CSS를 실제로 읽어 확인한다. */
  function prefitFromPositions(missing, glyphs, table, mixed, recent, plans) {
    var next = mixed ? null : new Map();
    var reads;
    var positions = new Map();
    var collect = function (node) {
      var read = previousStroke(node);
      if (reads) { reads.push(read && read.w > 0 ? read : null); }
      var pos = node.getAttribute("data-fy-pos");
      if (!pos || !read || !(read.w > 0)) { return; }
      var slot = positions.get(pos);
      if (!slot) {
        slot = { jamo: new Map(), count: 0 };
        positions.set(pos, slot);
      }
      slot.jamo.set(node.getAttribute("data-jamo"), read);
      if (!slot.count) {
        slot.read = read;
        slot.count = 1;
      } else {
        slot.count += slot.read.w === read.w && sameStrokeRead(slot.read, read) ? 1 : -1;
      }
    };
    var count = Math.min(missing.length, glyphs.length);
    for (var i = 0; i < count; i += 1) {
      var prior = glyphs[Math.floor(i * glyphs.length / count)];
      var jamos = prior.querySelectorAll('[part~="jamo"]');
      /* 페이지가 자모를 더 붙인 경우에도 한 음절에 여섯 값까지만 보관한다. */
      var code = next && next.size < STROKE_SAMPLE_LIMIT && jamos.length <= 6 ? glyphSyllableIndex(prior) : -1;
      reads = code >= 0 && !next.has(code) ? [] : null;
      Array.prototype.forEach.call(jamos, collect);
      if (reads && reads.length) { next.set(code, reads); }
    }
    if (!positions.size) { return; }
    missing.forEach(function (glyph) {
      var known = recent && recent.get(glyphSyllableIndex(glyph));
      Array.prototype.forEach.call(glyph.querySelectorAll('[part~="jamo"]'), function (node, index) {
        var read = known && known[index];
        if (!read) {
          var slot = positions.get(node.getAttribute("data-fy-pos"));
          read = slot && (slot.jamo.get(node.getAttribute("data-jamo")) || (slot.count && slot.read));
        }
        var box = prefitBox(node, mixed);
        if (read && box) { prefitNode(node, read, box, table, true, plans); }
      });
    });
    if (!next || !next.size) { return; }
    if (recent) { keepMeasuredSlots(next, recent, STROKE_SAMPLE_LIMIT); }
    return next;
  }

  function prefitNode(node, read, box, table, exact, plans) {
    PREFITS = PREFITS || new Map();
    /* 짐작이 빗나가 되돌리는 노드에서만 기준 좌표를 계산한다. */
    PREFITS.set(node, { read: read, box: box, stroke: table.stroke, exact: exact });
    if (plans.copies && plans.copies.has(node)) { return; }
    balanceElementNode(node, read.m, read.w, read.follow, read.stamp, true, plans.strokes);
  }

  /* 고정 글꼴 모양은 노드의 변환과 굵기를 도장에서 짐작할 수 있다(코어 CSS의 모양 값도 같은 정본이다). 페이지가 자모의 자리나
   * 크기를 바꿨으면 넣은 뒤 읽은 값과 달라 되돌린다. weight는 바탕의 굵기(em), hint는 편집 전 읽은 굵기와 크기(px) */
  function prefitFromStamps(root, meta, weight, hint, plans) {
    var profile = fixedLayout(meta);
    var table = INK_BOXES[meta.inkBoxes];
    var mixed = meta.face === "mixed";
    if (!JAMO_DRAWINGS || !table || !profile || typeof profile.stroke !== "number" ||
        (mixed ? !hint : meta.face !== "element" && meta.face !== "svg")) {
      return;
    }
    plans = plans || prefitPlans();
    var follow = Math.abs(weight - profile.stroke) > 1e-4;
    Array.prototype.forEach.call(root.querySelectorAll('[part~="jamo"]'), function (node) {
      var box = prefitBox(node, mixed);
      var stamp = box ? shapeStampFor(node, profile) : null;
      if (stamp) {
        /* 도장의 크기는 소수점 넷째 자리까지다. 지난 바탕의 px 값을 알면 노드 크기를 먼저 px로 바꿔 실제 읽기와 같은 순서로 나눈다. */
        var size = hint ? round4(hint.size * stamp[2]) : 0;
        var measured = hint && hint.widths && hint.widths.get(stamp[2]);
        var w = measured || (size > 0 ? hint.width / size : weight / stamp[2]);
        prefitNode(node, { m: [stamp[3], 0, 0, stamp[4]], w: w, follow: follow, stamp: String(stamp[8]) }, box, table, Boolean(hint), plans);
      }
    });
  }

  /* 페이지가 자모마다 크기나 굵기를 바꾸면 도장 짐작이 모두 틀려 적고 되돌리는 값만 든다. 그래서 문서의 글꼴마다 바탕 요소 하나를 넣은 바로 뒤
   * 재 보고(checkGuess), 절반 넘게 틀렸으면 다음 요소들은 짐작하지 않는다. 마흔하나에 하나씩 다시 잰다 — 소수라서 요소 넷짜리 카드가 되풀이되는
   * 페이지에서도 늘 같은 자리만 재지 않는다 */
  var GUESS_EVERY = 41;
  var GUESSES = typeof WeakMap === "function" ? new WeakMap() : null;

  function strokeGuess(doc, font) {
    if (!GUESSES) { return null; }
    if (!GUESSES.has(doc)) { GUESSES.set(doc, new Map()); }
    var fonts = GUESSES.get(doc);
    var guess = fonts.get(font) || { count: 0, right: true };
    fonts.set(font, guess);
    guess.check = guess.count % GUESS_EVERY === 0;
    guess.count += 1;
    return guess.check || guess.right ? guess : null;
  }

  function checkGuess(guess, root) {
    var guessed = Array.prototype.filter.call(root.querySelectorAll('[part~="jamo"]'), function (node) { return PREFITS && PREFITS.has(node); });
    var wrong = guessed.filter(function (node) {
      var read = PREFITS.get(node).read;
      return !sameStrokeRead(read, readStrokes(node, read.follow, read.stamp));
    });
    if (guessed.length) { guess.right = wrong.length * 2 <= guessed.length; }
  }

  /* 처음 그릴 바탕 요소의 획 굵기(em). 쓰기 전에 읽는다. 셈(calc)으로 적었거나 보이지 않는 요소(굵기 보정이 미뤄진다)는 짐작하지 않는다(0) */
  function firstStroke(host) {
    if (!host.isConnected || (typeof host.checkVisibility === "function" && !host.checkVisibility())) { return 0; }
    var style = computedStyleFor(host);
    var width = style ? /^([\d.]+)(em|px)$/.exec(readIdent(style, "--fy-element-width") || readIdent(style, "--fy-font-element-width") || "0.1em") : null;
    return width ? parseFloat(width[1]) / (width[2] === "px" ? parseFloat(style.fontSize) || 1 : 1) : 0;
  }

  function sameStrokeMatrix(a, b) {
    return a[0] === b[0] && a[1] === b[1] && a[2] === b[2] && a[3] === b[3];
  }

  /* 두 읽기의 셈 결과가 같은가. 굵기의 끝자리는 엔진이 길이를 줄여 적는 만큼 흔들린다 */
  function sameStrokeRead(left, right) {
    return sameStrokeMatrix(left.m, right.m) && left.follow === right.follow && left.stamp === right.stamp &&
      Math.abs(left.w - right.w) < 1e-6;
  }

  /* 짐작이 맞았으면 참. 틀렸으면 되돌린다 */
  function takePrefit(node, read) {
    var prefit = PREFITS ? PREFITS.get(node) : null;
    if (prefit && sameStrokeRead(prefit.read, read) && (!prefit.exact || read.w > 0)) {
      PREFITS.delete(node);
      /* 편집으로 들어온 새 글자는 굵기 끝자리도 실제 값으로 마무리한다. 같은 변환과 양수 굵기면 같은 획의 자리를 모두
       * 덮어쓰므로 기준 자리로 되돌릴 필요가 없다. */
      return !prefit.exact || prefit.read.w === read.w;
    }
    undoPrefit(node);
    return false;
  }

  function undoPrefit(node) {
    var prefit = PREFITS ? PREFITS.get(node) : null;
    if (!prefit) {
      return;
    }
    PREFITS.delete(node);
    restorePrefit(node, prefit);
  }

  function restorePrefit(node, prefit) {
    var axes = elementAxes(prefit.box, prefit.stroke, prefit.stroke);
    node.style.removeProperty("--fy-el-density");
    Array.prototype.forEach.call(node.querySelectorAll('[part="element"]'), function (span) {
      STROKE_VALUES.forEach(function (name) { span.style.removeProperty(name); });
      if (ELEMENT_UNITS.get(span)) { placeElement(span, ELEMENT_UNITS.get(span), axes); }
    });
  }

  /* 맞춤 도중 실패한 자모의 보정도 끝까지 돌려놓는다. 먼저 표를 떼어 두어 정리 중 같은 예외가 다시
   * 나도 다음 묶음으로 넘기지 않는다. 이웃 바탕의 알림까지 보낸 뒤 원래의 예외를 보고한다. */
  function undoPrefits(failures) {
    var pending = PREFITS;
    PREFITS = null;
    if (!pending || !pending.size) { return; }
    var reported;
    pending.forEach(function (prefit, node) {
      try {
        restorePrefit(node, prefit);
      } catch (error) {
        reported = reported || new Set(failures);
        if (!reported.has(error)) {
          reported.add(error);
          failures.push(error);
        }
      }
    });
  }

  /* 자모 보정의 획 두께(--fy-jamo-stroke + --fy-case-stroke + --fy-ctx-stroke + --fy-syl-stroke, 코어가 노드에서 길이로 굳힌 --fy-el-plus, px) —
   * 없거나 읽을 수 없으면 0 */
  function elementPlus(style) {
    var plus = style ? parseFloat(style.getPropertyValue("--fy-el-plus")) : NaN;
    return plus > 0 || plus < 0 ? plus : 0;
  }

  /* DOM을 읽지 않는 노드별 획 계산. 입력은 이미 읽은 표준 상자·행렬·굵기이며, 밀도/낱자/꼭지 정책은 호출자가 정한다. */
  function elementStrokeMetrics(box, m, w) {
    var stretch = function (ux, uy) {
      var vx = m[0] * ux + m[2] * uy;
      var vy = m[1] * ux + m[3] * uy;
      return Math.sqrt(vx * vx + vy * vy) || 1;
    };
    return { axes: box && w > 0 ? elementAxes(box, w / stretch(1, 0), w / stretch(0, 1)) : null, stretch: stretch };
  }

  /* 굵기 역보정의 순서 있는 CSS 값. 상자는 돌리지 않은 마디, 고리는 두 축을 따로 되돌린다. angle은 읽은 CSS 값이다. weight는 이 원소의
   * 굵기가 노드 굵기의 몇 배인가 [굵기, 고리 옆선의 굵기](ㅎ만 — elementStrokePlan의 weights, 없으면 1) */
  function elementStrokeCorrection(type, angle, stretch, weight) {
    var times = weight || [1, 1];
    if (type === "ring") {
      return [["--fy-el-kx", String(round4(times[1] / stretch(1, 0)))], ["--fy-el-ky", String(round4(times[0] / stretch(0, 1)))]];
    }
    var radians = type === "line" ? (parseFloat(angle) * Math.PI / 180 || 0) : 0;
    return [["--fy-el-k", String(round4(times[0] / stretch(-Math.sin(radians), Math.cos(radians))))],
      ["--fy-el-kd", String(round4(times[0] / stretch(Math.cos(radians), Math.sin(radians))))]];
  }

  /* ㅎ 고리 옆선의 굵기(요청 굵기의 배수) — 가로획을 쌓느라 k배로 가늘어진 ㅎ이 작은 글씨에서 이웃보다 옅어 보이지 않게, 쌓이지 않는
   * 옆선은 √k배까지만 가늘게 한다. 고리 속 너비가 옆선의 0.8배는 남게 멈춘다. */
  function ringSide(unit, plan) {
    var across = 2 * unit.ring[2] * (plan.axes.x(1) - plan.axes.x(0));
    return Math.max(plan.k, Math.min(Math.sqrt(plan.k), across * plan.k / (1.8 * plan.axes.tx)));
  }

  /* 노드 하나의 획 계획 — DOM도 노드 열쇠 표도 읽지 않는다. 런타임(balanceElementNode)과 정적 렌더러의 원소 획 표
   * (scripts/generate_sidecar_tables.js, ADR-027)가 이 함수를 부르고, 도장 짓기(scripts/stamp_math.js)는 이 함수가 쓰는 밀도 셈
   * (strokeDensity·letterFits)을 부른다. 빌려 가는 선언의 목록은 scripts/runtime_kit.js — 여기 셈이 DOM이나 표를 읽으면 그쪽이 실패한다.
   * model: { box: 단위 틀(표준 잉크 상자, 네모꼴 나누기 맞춤이면 squareFrame), units: 원소마다 놓인 단위({ line }·{ ring }·{ box }),
   * lines: 묶음마다 밀도 마디(densityLines), fits: 옮길 조각의 범위(있으면 movedLines로 옮긴다),
   * letters: 낱자 둘이 나란한 묶음마다 [묶음 차례,
   * 첫 낱자 원소 차례들, 둘째 낱자 원소 차례들], dots: 점 획이 있는 묶음마다 [점 원소 차례들, 나머지 원소 차례들], filled: 칠 그림
   * (붓 세트)이 있는가 }. 원소 차례는 units의 차례다. m은 노드의 계산된 변환 [a, b, c, d], w는 노드에서 보이는 획 굵기(노드 em),
   * shapeDensity는 고정 글꼴 모양의 밀도 굵기 계수 문자열(코어 CSS가 --fy-shape-density로 같은 값을 준다, 아니면 "").
   * 밀도 굵기 계수를 정하고(모양 값, 아니면 strokeDensity) 그 굵기로 마디·원·그림 상자를 다시 놓는다(낱자 틈은 letterFits, 꼭지 틈은
   * dotShifts). 돌려주는 것: { density: 노드에 적을 --fy-el-density(없앨 때 null), placements: 원소마다 다시 놓는 선언
   * (elementPlacement — 놓을 수 없으면 null), weights: 원소마다 노드 굵기에 곱할 [굵기, 고리 옆선의 굵기](ㅎ의 획만 — ringPlans·
   * ringSide, 다른 원소는 null), stretch: 굵기 되돌림(elementStrokeCorrection)이 쓰는 배율 } */
  function elementStrokePlan(model, m, w, follow, shapeDensity) {
    var metrics = elementStrokeMetrics(model.box, m, w);
    var stretch = metrics.stretch;
    var axes = metrics.axes;
    /* 낱자 틈(병서·겹받침) — 요청 굵기 w로 놓은 자리에서 정한다(밀도 계수의 셈과 같은 자리). 그림 한 장이 두 낱자를 함께 그린
     * 묶음(칸 계약 세트의 ㄲ@bar)은 옮길 수 없어 낱자로 나누지 않는다 */
    var members = model.letters;
    var stamped = shapeDensity || "";
    var needDensity = axes && !model.filled && (!stamped || follow);
    var groups = (needDensity || (axes && members.length)) ? movedLines(model.lines, model.fits).map(function (lines, index) {
      return members.some(function (member) { return member[0] === index; }) ? lines :
        lines.map(function (line) { return line[7] === 0 || line[7] === 1 ? line.slice(0, 7).concat([-1]) : line; });
    }) : [];
    var letters = axes && members.length ? letterFits(groups, axes, m, w) : [];
    /* 밀도 굵기 계수(--fy-el-density): 모양 값(코어 CSS가 --fy-shape-density에서 받는다), 아니면 뼈대로 셈한다. 모양 값은 그 값을 지은 굵기
     * (프로파일 stroke, sebul 원소 굵기 0.1em)의 셈이라, 페이지가 굵기를 바꾸면(follow) 그 굵기로 다시 셈해 노드에 적는다 —
     * 같은 바탕 요소의 같은 도장은 같은 굵기라 고정성(L01)은 그대로다. 칠 그림(붓 세트)은 굵기가 그림에 있어 1이다.
     * 그 굵기로 다시 놓는다 */
    var density = 1;
    var written = null;
    if (model.filled) {
      written = stamped ? "1" : null;
    } else if (needDensity) {
      density = round4(strokeDensity(groups, axes, m, w, undefined, false, letters));
      written = density < 1 || stamped ? String(density) : null;
    } else if (stamped) {
      density = parseFloat(stamped) || 1;
    }
    var rings = axes && model.dots.length && !model.filled ? ringPlans(model.units, model.dots, axes, density) : [];
    if (axes && density < 1) {
      axes = elementAxes(model.box, density * w / stretch(1, 0), density * w / stretch(0, 1));
    }
    var shifts = axes && model.dots.length ? dotShifts(model.units, model.dots, axes) : [];
    var ringOf = function (at) {
      for (var i = 0; i < rings.length; i += 1) {
        if (rings[i].at.indexOf(at) >= 0) { return rings[i]; }
      }
    };
    return {
      density: written,
      stretch: stretch,
      weights: model.units.map(function (unit, at) {
        var plan = ringOf(at);
        return plan ? [plan.k / density, (at === plan.at[2] ? ringSide(unit, plan) : plan.k) / density] : null;
      }),
      placements: model.units.map(function (unit, at) {
        if (!axes || !unit) {
          return null;
        }
        var moved = unit;
        letters.forEach(function (fit) {
          members.forEach(function (member) {
            var side = member[0] !== fit.group ? -1 : member[1].indexOf(at) >= 0 ? 0 : member[2].indexOf(at) >= 0 ? 1 : -1;
            if (side >= 0) {
              moved = remapUnit(moved, [fit.from[side][0], 0, fit.from[side][1], 1], [fit.to[side][0], 0, fit.to[side][1], 1]);
            }
          });
        });
        shifts.forEach(function (shift) {
          if (shift.spans.indexOf(at) >= 0) {
            moved = remapUnit(moved, shift.from, shift.to);
          }
        });
        var plan = ringOf(at);
        if (plan && at === plan.at[2]) {
          moved = remapUnit(moved, [0, plan.ring[0][0], 1, plan.ring[0][1]], [0, plan.ring[1][0], 1, plan.ring[1][1]]);
        } else if (plan) {
          var line = at === plan.at[0] ? plan.dot : plan.bar;
          moved = remapUnit(moved, [0, line[0], 1, line[0]], [0, line[1], 1, line[1]]);
        }
        return elementPlacement(moved, plan ? plan.axes : axes, model.packed);
      })
    };
  }

  /* 선의 각도는 자리를 적은 뒤 인라인에서 읽는다. 원소 종류·각도·그림의 굵기 적용이 같을 때만
   * 같은 계획 안의 굵기 보정을 쓴다. 실제 노드에 값을 쓰거나 우선순위를 바로잡는 일은 매번 한다. */
  function correctedStroke(plan, at, type, angle, weight) {
    var list = plan.corrections;
    var old = list && list[at];
    if (old && old.type === type && old.angle === angle && old.weight === weight) { return old.result; }
    var result = elementStrokeCorrection(type, angle, plan.stretch, weight);
    if (list) { list[at] = { type: type, angle: angle, weight: weight, result: result }; }
    return result;
  }

  /* 원소 차례와 조각의 범위를 담은 배열 안까지 본다. 좌표의 0은 부호를 남긴다. */
  function sameStrokeParts(a, b) {
    if (a.length !== b.length) { return false; }
    for (var i = 0; i < a.length; i += 1) {
      if (!Object.is(a[i], b[i]) && !(Array.isArray(a[i]) && Array.isArray(b[i]) && sameStrokeParts(a[i], b[i]))) {
        return false;
      }
    }
    return true;
  }

  /* 조각은 맞출 때마다 새 단위가 생긴다. 옮긴 원소의 종류와 순서, 좌표와 마디 끝을 모두 확인한다. */
  function sameMovedUnits(a, b) {
    if (a.length !== b.length) { return false; }
    for (var i = 0; i < a.length; i += 1) {
      var left = a[i], right = b[i];
      if (left === right) { continue; }
      if (!left || !right) { return false; }
      var kind = left.ring ? "ring" : left.box ? "box" : "line";
      if (!right[kind] || !sameStrokeParts(left[kind], right[kind])) { return false; }
    }
    return true;
  }

  /* 통짜 모음·받침은 한 묶음을 둘로 가르는 지점도 맞아야 한다. */
  function samePartFits(a, b) {
    if (a === b) { return true; }
    if (!a || !b) { return false; }
    if (a[0] && a[0].parts) {
      return a.length === 1 && b.length === 1 && b[0] && b[0].parts &&
        a[0].split === b[0].split && sameStrokeParts(a[0].parts, b[0].parts);
    }
    return sameStrokeParts(a, b);
  }

  /* 미리 놓는 나무 하나 또는 붙인 뒤 한 번의 맞춤 안에서만 공유한다. 조각을 옮겼으면 처음 마디 묶음으로,
   * 그대로면 첫 원소로 후보만 찾는다. 같은 뼈대도 자리마다 굵기와 변환이 달라 96종에 각 4가지까지만 기억한다. 옮긴 마디,
   * 빠지거나 순서가 바뀐 원소, 칠 그림과 실제 굵기를 모두 확인한다. 여기서는 반올림이나 허용차를 쓰지 않는다. */
  function strokePlanFor(plans, model, m, w, follow, shapeDensity) {
    var key = model.fits ? model.lines : model.units[0];
    var list = key && plans.get(key);
    if (list) {
      for (var i = 0; i < list.length; i += 1) {
        var old = list[i];
        var data = old.data;
        if (old.w === w && old.follow === follow && old.density === shapeDensity &&
            old.m[0] === m[0] && old.m[1] === m[1] && old.m[2] === m[2] && old.m[3] === m[3] &&
            data.lines === model.lines && data.filled === model.filled &&
            (data.box === model.box || model.fits && data.box && model.box && sameStrokeParts(data.box, model.box)) &&
            samePartFits(data.fits, model.fits) &&
            (model.fits ? sameMovedUnits(data.units, model.units) : sameStrokeParts(data.units, model.units)) &&
            sameStrokeParts(data.letters, model.letters) &&
            sameStrokeParts(data.dots, model.dots)) {
          return old.plan;
        }
      }
    }
    var plan = elementStrokePlan(model, m, w, follow, shapeDensity);
    if (key && (list ? list.length < 4 : plans.size < 96)) {
      if (!list) {
        list = [];
        plans.set(key, list);
      }
      plan.corrections = [];
      list.push({ data: model, w: w, follow: follow, density: shapeDensity, m: m, plan: plan });
    }
    return plan;
  }

  /* 넣기 전에는 바로 쓰고, 다시 맞출 때는 인라인 값과 우선순위를 읽는다. 계산 스타일을 요청하지 않는다.
   * 페이지가 값을 고쳤거나 !important를 붙였다면 전과 같이 setProperty를 부른다. */
  function writeStrokeValue(style, name, value, prefit) {
    if (prefit || style.getPropertyValue(name) !== value || (style.getPropertyPriority && style.getPropertyPriority(name))) {
      style.setProperty(name, value);
    }
  }

  /* 노드 하나의 굵기 보정 — 노드 열쇠 표와 DOM에서 획 모델을 모아 elementStrokePlan에 넘기고, 그 결과(밀도 굵기 계수, 다시 놓을
   * 자리)와 굵기 되돌림을 적는다. 셈은 모두 elementStrokePlan에 있다 — 여기는 읽기(노드의 [part="element"]·칠 그림, 표)와 쓰기뿐이다.
   * 표가 기억하는 원소가 노드 밖으로 나갔어도(페이지가 고친 노드) 셈에는 그대로 넣고 적지만 않는다 */
  function balanceElementNode(node, m, w, follow, shapeDensity, prefit, plans) {
    var found = node.querySelectorAll('[part="element"]');
    var spans = [];
    for (var i = 0; i < found.length; i += 1) {
      var child = found[i];
      if (!(BORROWED_SPRITE_SPANS && BORROWED_SPRITE_SPANS.has(child))) { spans.push(child); }
    }
    if (!spans.length) { return; }
    var drawn = spans.length;
    var order = function (list) {
      return list.map(function (span) {
        var at = spans.indexOf(span);
        return at < 0 ? spans.push(span) - 1 : at;
      });
    };
    var info = JAMO_DRAWINGS && JAMO_DRAWINGS.get(node);
    var letterGroups = info && info.letters;
    var letters = letterGroups ? letterGroups.map(function (member) {
      return [member[0], order(member[1]), order(member[2])];
    }) : [];
    var dotGroups = info && info.dots;
    var dots = dotGroups ? dotGroups.map(function (group) {
      return [order(group[0]), order(group[1])];
    }) : [];
    var scale = info && info.scale || 1;
    var effectiveW = scale !== 1 && w > 0 ? w * scale : w;
    var plan = strokePlanFor(plans, {
      packed: true,
      box: info && info.box,
      units: spans.map(function (span) { return ELEMENT_UNITS ? ELEMENT_UNITS.get(span) : null; }),
      lines: info && info.lines || [],
      fits: info && info.fits,
      letters: letters,
      dots: dots,
      filled: Boolean(node.querySelector('[part="vector"] > [data-fill]'))
    }, m, effectiveW, follow || scale !== 1, scale !== 1 ? "" : shapeDensity);
    if (scale !== 1) {
      var baseDensity = plan.density !== null ? parseFloat(plan.density) : 1;
      writeStrokeValue(node.style, "--fy-el-density", String(round4(baseDensity * scale)), prefit);
    } else if (plan.density === null) {
      node.style.removeProperty("--fy-el-density");
    } else {
      writeStrokeValue(node.style, "--fy-el-density", plan.density, prefit);
    }
    for (var at = 0; at < drawn; at += 1) {
      var span = spans[at];
      var style = span.style;
      var placement = plan.placements[at];
      if (placement) {
        for (var p = 0; p < placement.length; p += 2) { writeStrokeValue(style, placement[p], placement[p + 1], prefit); }
      }
      var type = span.getAttribute("data-element");
      var angle = type === "line" ? style.getPropertyValue("--fy-el-angle") : "";
      /* 그림 원소는 되돌림이 그림 <svg>의 배율이라(font-kku.css) 제 굵기를 밀도 계수로 적는다 */
      var weight = plan.weights[at];
      var drawing = span.hasAttribute("data-element-drawing");
      var values = correctedStroke(plan, at, type, angle, drawing ? null : weight);
      for (var v = 0; v < values.length; v += 1) { writeStrokeValue(style, values[v][0], values[v][1], prefit); }
      if (drawing && weight) {
        var factor = plan.density === null ? parseFloat(shapeDensity) || 1 : parseFloat(plan.density);
        writeStrokeValue(style, "--fy-el-density", String(round4(weight[0] * scale * factor)), prefit);
      } else if (drawing) {
        style.removeProperty("--fy-el-density");
      }
    }
  }


  /* ── §11 머리 음절 2층 재귀·합친 노드 조각(ADR-024 §2, ADR-030 §4) ── fitHeadParts, 고정 모양의 합자 모음·겹받침 조각 자리(fitFixedParts) */
  /* 머리 음절의 2층 재귀(한글 원리 렌더링 §10, ADR-024 §2). 음절 깊이의 합자 모음(과 = 고 + ㅏ)은 머리 음절 노드 하나에 초성·모음
   * 두 획 묶음(data-fy-head-part initial·medial)을 그린다. 뼈대의 머리는 글꼴과 무관한 쌓기 근사라, 그려진 뒤 그 글꼴이 받침 없는
   * 음절("고")을 짜는 모양 — 초성 t·중성 m 자리, 자모·문맥 규칙, 자르기 — 을 숨은 시험 음절로 재서 두 묶음을 머리 상자 안에서 그
   * 비례로 옮긴다. 글꼴 CSS가 바뀌면(restyle) 다시 재므로 머리도 따라온다. 옮기는 것은 자리뿐이다 — 디자인 규칙은 바깥 음절의
   * 문맥으로 이미 골랐다(ADR-025 §6, 설계 v1.1 §10.6 범위 배치: 맨 위 문자열을 다시 풀지 않는다). 원소·SVG 획을 옮기며 구조화
   * 문자 매핑도 같은 측정 비례를 쓴다. 일반 기기 글꼴(완성형 머리 글자)·글꼴 팔레트 잎은 그대로다. 원소·SVG는 잴 수 없으면 뼈대
   * 쌓기가 남고 문자 매핑은 미지원 진단을 유지한다. 고정 글꼴 모양(세벌식·직결식, ADR-030 §4)은
   * 시험 음절을 재지 않는다 — 머리를 풀어 그렸을 때의 초성과 ㅗ·ㅜ·ㅡ 조각 자리가 모양 값 표에 있으니 그 두 잉크 자리로 옮긴다
   * (fixedHeadRegions — 머리의 모양 값이 그 두 잉크의 합 상자다). */
  var HEAD_BASE_UNITS = typeof WeakMap === "function" ? new WeakMap() : null;
  var HEAD_PARTS = ["initial", "medial"];

  /* 자리 맞추기 한 번: 고정 모양의 합친 노드 → 네모꼴 머리 음절(2층 재귀) → 네모꼴의 기본이 아닌 나누기(ADR-034 §5, 머리 음절도
   * 기본 나누기가 아니면 그 자리로 다시 옮긴다) */
  function fitHeadSyllables(hosts) {
    fitHeadParts(hosts);
    fitSquareSplits(hosts);
  }

  function fitHeadParts(hosts) {
    if (!ELEMENT_UNITS || !HEAD_BASE_UNITS) {
      return;
    }
    fitFixedParts(hosts);
    var deferred = { swept: false };
    var work = [];
    hosts.forEach(function (host) {
      var state = STATE.get(host);
      var meta = state && state.options.fontMeta;
      var mapped = mappedFontDesign(appliedDesign(meta));
      if (!meta || (meta.face !== "element" && meta.face !== "svg" && meta.face !== "mixed" && !mapped) || fixedLayout(meta) || !host.isConnected) {
        return;
      }
      var root = getManagedRoot(host);
      var reference = inkBoxes(meta.inkBoxes);
      if (!root || !reference || typeof root.querySelectorAll !== "function") {
        return;
      }
      var texts = Object.create(null);
      Array.prototype.forEach.call(root.querySelectorAll('[data-fy-role="head"]'), function (node) {
        var text = node.getAttribute("data-jamo");
        /* 시험 음절을 그릴 수 있는 것은 음절뿐이다 — 페이지가 고친 머리 노드(data-jamo가 낱자)에서 던지지 않는다 */
        if (isHangulSyllable(text) && reference[text] && (node.querySelector(':scope > [part="hoek"][data-fy-head-part]') ||
            (mapped && mappedDesignNode(node, text, appliedDesign(meta))))) {
          (texts[text] = texts[text] || []).push(node);
        }
      });
      if (!Object.keys(texts).length || typeof root.getBoundingClientRect !== "function") {
        return;
      }
      if (unrenderedHost(host)) {
        deferHost(host, deferred);
        return;
      }
      work.push({ host: host, state: state, root: root, meta: meta, reference: reference, stroke: INK_BOXES[meta.inkBoxes].stroke,
        texts: texts, probes: Object.create(null), pending: [], mapped: mapped });
    });
    if (!work.length) {
      return;
    }
    /* 쓰기: 바탕 요소마다 머리 글자마다 받침 없는 음절 하나를 관리 root 안에 숨겨 둔다 — 그 바탕 요소의 글꼴·페이지 값이 그대로
     * 닿는다. 움직임·변주는 끈다. 노드 안 빈 획 하나가 자리 자르기(--fy-slot-clip)를 푼다 */
    work.forEach(function (item) {
      item.pending = takeHostChanges(item.state);
      insertFitProbes(item, Object.keys(item.texts), function (text) {
        item.probes[text] = { glyph: appendFitProbe(item, text, item.state.options.depthOptions, null), regions: null };
      });
    });
    /* 읽기: 한 번의 배치 계산으로 시험 음절마다 초성·중성의 잉크 영역(표준 잉크 상자 ∩ 자르기, 화면 좌표) */
    work.forEach(function (item) {
      Object.keys(item.probes).forEach(function (text) {
        var glyph = item.probes[text].glyph;
        var regions = [glyph.querySelector('[part~="choseong"]'), glyph.querySelector('[part~="jungseong"]')].map(function (node) {
          return node ? probeRegion(node, item.reference) : null;
        });
        item.probes[text].regions = regions[0] && regions[1] ? regions : null;
      });
      /* 머리 노드마다 실제 획 굵기(노드 em, 가로·세로) — 굵기 보정(balanceElementStrokes)과 같은 셈이라 그 단위 상자에 맞춘다 */
      Object.keys(item.texts).forEach(function (text) {
        item.texts[text] = item.texts[text].map(function (node) {
          return { node: node, stroke: nodeStroke(computedStyleFor(node), item.stroke) };
        });
      });
    });
    work.forEach(removeFitProbes);
    work.forEach(function (item) {
      var observer = item.state.observer;
      if (observer) {
        /* 시험 음절을 넣고 뺀 기록은 버리고, 그 앞에 쌓여 있던 기록은 원래대로 넘긴다 */
        observer.takeRecords();
        if (item.pending.length) {
          later(function () { handleHostMutations(item.host, item.pending, observer); });
        }
      }
    });
    /* 맞추기: 두 영역의 합집합을 머리의 표준 잉크 상자로 옮긴 영역에 묶음마다 획을 옮긴다 */
    work.forEach(function (item) {
      Object.keys(item.texts).forEach(function (text) {
        var box = item.reference[text];
        var regions = item.probes[text].regions;
        item.texts[text].forEach(function (entry) {
          var node = entry.node;
          if (item.mapped) {
            var targets = regions ? headTargets(regions, box, [item.stroke, item.stroke]) : null;
            if (targets) { GLYPH_HEAD_TARGETS.set(node, targets); } else { GLYPH_HEAD_TARGETS.delete(node); }
          }
          if (node.querySelector(':scope > [part="hoek"][data-fy-head-part]')) {
            fitPartSpans(node, box, entry.stroke, regions, HEAD_PARTS.map(function (part) {
              return node.querySelectorAll(':scope > [part="hoek"][data-fy-head-part="' + part + '"] [part="element"]');
            }), null);
          }
        });
      });
    });
    /* Probes contain empty strokes only: applying materials happens after their removal, once per host.
     * This also completes deferred hidden heads before their visible render notification. */
    var measurePass = {};
    work.forEach(function (item) { if (item.mapped) { applyGlyphMappings(item.host, measurePass); } });
  }

  /* 노드 하나의 두 묶음(머리 음절의 초성·모음, 고정 모양 통짜 모음의 앞·뒤 조각)을 regions 비례로 옮긴다 — partSpans는 묶음마다
   * [part="element"] 목록. regions가 없으면(잴 수 없었다) 처음 자리 그대로. lineSplit은 뼈대 묶음 하나를 앞 조각 마디 수에서 가를 때
   * (통짜 모음), 아니면 null(머리 음절 — 뼈대 묶음이 곧 두 묶음). 밀도 굵기 계수는 옮긴 자리의 간격으로 셈한다(newStrokeInfo의 fits) */
  function fitPartSpans(node, box, stroke, regions, partSpans, lineSplit) {
    fitPartTargets(node, box, stroke, regions ? headTargets(regions, box, stroke) : null, partSpans, lineSplit);
  }

  /* 묶음 하나의 단위들(bases)을 단위 자리 target([x0, y0, x1, y1], elementAxes의 0–1)으로 옮긴다 — DOM을 읽지 않는다.
   * { units: 옮긴 단위들, fit: [옮기기 전 범위, 옮긴 범위] }. 밀도 마디도 같은 fit으로 옮긴다(movedLines). target이 없거나 범위를
   * 잴 수 없으면 그대로다(fit null) */
  function partMove(bases, target) {
    var extent = target ? unitsExtent(bases) : null;
    return {
      units: bases.map(function (base) { return base && extent ? remapUnit(base, extent, target) : base; }),
      fit: extent ? [extent, target] : null
    };
  }

  /* fitPartSpans와 같은 맞추기를 단위 자리 targets(묶음마다 [x0, y0, x1, y1])로 바로 — 네모꼴 나누기 맞춤(fitSquareSplits)은 노드 상자
   * 밖일 수도 있는 자리를 준다. 옮기는 셈은 partMove다 — 여기는 원소의 처음 단위를 기억하고(HEAD_BASE_UNITS) 옮긴 자리를 적는다 */
  function fitPartTargets(node, box, stroke, targets, partSpans, lineSplit) {
    undoPrefit(node);
    var axes = elementAxes(box, stroke[0], stroke[1]);
    var fits = partSpans.map(function (spans, index) {
      var move = partMove(Array.prototype.map.call(spans, function (span) {
        var base = HEAD_BASE_UNITS.get(span) || ELEMENT_UNITS.get(span);
        HEAD_BASE_UNITS.set(span, base);
        return base;
      }), targets ? targets[index] : null);
      Array.prototype.forEach.call(spans, function (span, at) {
        if (move.units[at]) {
          placeElement(span, move.units[at], axes);
        }
      });
      return move.fit;
    });
    if (JAMO_DRAWINGS) {
      writableStrokeInfo(node).fits = lineSplit === null ? fits : [{ split: lineSplit, parts: fits }];
    }
  }

  /* 고정 글꼴 모양(세벌식·직결식)의 합친 노드 안 자모(ADR-030 §4 — 직결식은 합친 덩어리 안 자모도 다른 곳과 같은 자리). 머리 음절
   * 노드(호)의 초성·모음 두 획 묶음과 통짜 모음 노드(ㅚ)의 앞·뒤 조각 획을, 그 음절을 풀어 그렸을 때(모음 낱)의 노드 자리 — 모양 값 표의
   * 초성·조각 값을 표준 잉크 상자에 건 잉크 — 로 옮긴다. 노드의 모양 값이 그 두 잉크의 합 상자라 시험 음절을 재지 않는다. 획을 조각으로
   * 가르는 것은 획의 속한 자모(data-hoek-letter = ㅗ·ㅜ·ㅡ면 앞 조각) — 그림 한 장으로 그린 자모(칸 계약 세트의 ㅚ 칸)는 가를 수
   * 없어 그대로다. 원소·SVG 재료만(기기 글꼴은 완성 글자 하나) */
  function fitFixedParts(hosts) {
    if (!ELEMENT_UNITS || !HEAD_BASE_UNITS) {
      return;
    }
    var deferred = { swept: false };
    var work = [];
    hosts.forEach(function (host) {
      var state = STATE.get(host);
      var meta = state && state.options.fontMeta;
      var profile = fixedLayout(meta);
      if (!profile || (meta.face !== "element" && meta.face !== "svg" && meta.face !== "mixed") || !host.isConnected || !profile.cell) {
        return;
      }
      var root = getManagedRoot(host);
      var reference = inkBoxes(meta.inkBoxes);
      if (!root || !reference || typeof root.querySelectorAll !== "function") {
        return;
      }
      var nodes = Array.prototype.filter.call(root.querySelectorAll('[part~="head"], [part~="jungseong"]:not([part~="jungseong-base"]):not([part~="jungseong-tail"])'),
        function (node) {
          return reference[node.getAttribute("data-jamo")] && node.querySelector(':scope > [part="hoek"]') &&
            (/ head /.test(" " + node.getAttribute("part") + " ") || Array.isArray((caseStamp(profile.stamps[node.getAttribute("data-jamo")], "c") || [])[0]));
        });
      if (!nodes.length) {
        return;
      }
      if (unrenderedHost(host)) {
        deferHost(host, deferred);
        return;
      }
      nodes.forEach(function (node) {
        work.push({ node: node, profile: profile, reference: reference, stroke: INK_BOXES[meta.inkBoxes].stroke });
      });
    });
    /* 읽기 한 번(노드에서 보이는 획 굵기), 쓰기 한 번 */
    work.forEach(function (item) {
      item.seen = nodeStroke(computedStyleFor(item.node), item.stroke);
    });
    work.forEach(function (item) {
      var node = item.node;
      if (sameKeptFit(node, "parts", item.seen)) {
        return;
      }
      var text = node.getAttribute("data-jamo");
      var head = / head /.test(" " + node.getAttribute("part") + " ");
      var regions = fixedPartRegions(node, item.profile, item.reference, head);
      if (head) {
        fitPartSpans(node, item.reference[text], item.seen, regions, HEAD_PARTS.map(function (part) {
          return node.querySelectorAll(':scope > [part="hoek"][data-fy-head-part="' + part + '"] [part="element"]');
        }), null);
        return;
      }
      /* 획의 속한 자모 — 원소 획은 data-hoek-letter, 조각 그림은 그 그림의 자모(data-hoek-drawing). 앞 조각은 합자 모음의 ㅗ·ㅜ·ㅡ */
      var split = HANGUL_TABLES.splitJungseong[text];
      var base = split ? JAMO_TO_COMPAT[split.parts[0]] : null;
      var hoeks = node.querySelectorAll(':scope > [part="hoek"]');
      var letterOf = function (hoek) {
        return hoek.getAttribute("data-hoek-letter") || (hoek.getAttribute("data-hoek-drawing") || "").charAt(0);
      };
      var parts = [[], []];
      Array.prototype.forEach.call(hoeks, function (hoek) {
        Array.prototype.push.apply(parts[letterOf(hoek) === base ? 0 : 1], hoek.querySelectorAll('[part="element"]'));
      });
      /* 두 조각으로 갈려야 옮긴다 — 그림 한 장으로 그린 합자 모음(디자인이 고른 ㅚ 칸)은 그대로 */
      if (!base || !parts[0].length || !parts[1].length) {
        return;
      }
      fitPartSpans(node, item.reference[text], item.seen, regions, parts, wholeLineSplit(node, text, base));
    });
  }

  /* 통짜 노드(합자 모음·겹받침) 뼈대의 밀도 마디에서 앞 조각(획의 자모가 lead) 획의 마디 수 — 앞 조각 획이 먼저다 */
  function wholeLineSplit(node, text, lead) {
    return leadLines(skeletonFor(node, text), lead);
  }

  function leadLines(skeleton, lead) {
    var rows = skeleton && skeleton.length === 1 ? hoekRow(skeleton[0][0]) || [] : [];
    var lineSplit = 0;
    (skeleton && skeleton.length === 1 ? skeleton[0][1] : []).forEach(function (stroke, index) {
      if (rows[index] && rows[index][2] === lead) {
        lineSplit += stroke.ring ? 1 : stroke.length;
      }
    });
    return lineSplit;
  }

  /* 합친 노드 안 두 묶음이 갈 잉크 자리(글자 칸 em) — 머리 음절은 [초성, ㅗ·ㅜ·ㅡ 조각], 통짜 모음은 [앞 조각, 뒤 조각]. 모양 값 표에
   * 없으면 null(처음 자리 그대로). 노드에서 읽는 것은 음절(글자 칸의 data-source)과 짜임뿐이고 셈은 fixedRegions다 */
  function fixedPartRegions(node, profile, reference, head) {
    var glyph = typeof node.closest === "function" ? node.closest('[part~="glyph"]') : null;
    var code = glyph ? glyph.getAttribute("data-source").charCodeAt(0) - HANGUL_BASE : -1;
    if (code < 0 || code >= 11172) {
      return null;
    }
    return fixedRegions(profile, reference, code, profile.model === "case-fixed" ? layoutCase(node) : "", head);
  }

  /* code는 음절 차례(0–11171), key는 짜임 열쇠(짜임 고정만, 아니면 "") — DOM을 읽지 않는다 */
  function fixedRegions(profile, reference, code, key, head) {
    var lead = HANGUL_TABLES.choseong[Math.floor(code / 588)];
    var vowel = HANGUL_TABLES.jungseong[Math.floor((code % 588) / 28)];
    var pieces = caseStamp(profile.stamps[vowel], key);
    if (!pieces || !Array.isArray(pieces[0])) {
      return null;
    }
    var split = HANGUL_TABLES.splitJungseong[vowel].parts;
    var first = head ? caseStamp(profile.stamps[lead], key) : pieces[0];
    var second = head ? pieces[0] : pieces[1];
    var boxes = head ? [reference[lead], reference[split[0]]] : [reference[split[0]], reference[split[1]]];
    if (!first || !second || !boxes[0] || !boxes[1]) {
      return null;
    }
    var region = function (stamp, box) {
      var x = stamp[0] * profile.cell.width / 100;
      var y = stamp[1] * profile.cell.height / 100;
      var ax = stamp[2] * stamp[3];
      var ay = stamp[2] * stamp[4];
      return [x + ax * box[0], y + ay * box[1], x + ax * box[2], y + ay * box[3]];
    };
    return [region(first, boxes[0]), region(second, boxes[1])];
  }


  /* ── §12 네모꼴 나누기 맞춤(ADR-034 §5) ── 글꼴 기본이 아닌 나누기를 기본 나누기의 조각 잉크 자리에(fitSquareSplits), 기기 글꼴 잎 둘·디자인 노드 사상, splitFit */
  /* 네모꼴에서 글꼴 기본이 아닌 음절 나누기 — 나누기 맞춤(ADR-034 §5, ADR-030 §4 "합친 노드 안 자모는 낱 자리와 같다"를 네모꼴에도).
   * 네모꼴 글꼴 CSS는 그 글꼴의 기본 나누기(gothic 모음·받침 낱, sebul 계열 머리 음절 + 받침 통짜)의 자리를 다듬어 두었다. 페이지가 다른
   * 나누기를 고르면 그 나누기에만 쓰는 자리(통짜 모음 mw·mtw, 통짜 받침 bw·brw·bbw, 머리 hs·hts …)는 글꼴이 밝히지 않은 한 코어
   * 기본값이라 통짜 모음이 찌그러지고 겹받침이 작았다(0.1.4-rc.2 알려진 문제). 맞춤은 **기본값**이다(설계 원칙 5 — 간단하게, 원하면
   * 세세하게): 같은 음절을 그 글꼴의 기본 나누기로 그렸을 때의 조각 잉크 자리를 숨은 시험 음절로 재어, 글꼴이 밝히지 않은 자리의
   * 자모를 그 자리에 그린다. 파생 글꼴은 아무것도 고치지 않아도 따라온다. 노드는 그대로다(구조·고르기·꾸밈 선택자, 노드 상자는 고른
   * 나누기의 CSS) — 그리는 것(원소·그림 획, 기기 글꼴 글자·잎)만 옮긴다.
   * - 밝힌 값이 이긴다: 노드의 자리(slot·부모·역할 단계의 top·left·size·scale-x·scale-y)를 글꼴 CSS·다듬기(font-kku.tune)·작업실·페이지
   *   어디서든 밝혔으면 그 노드는 CSS 자리 그대로다(합친 노드는 조각만 제 상자 안에서 기본 나누기 비례로). 자모·짜임·문맥·음절 보정(--fy-jamo-*·
   *   --fy-case-*·--fy-ctx-*·--fy-syl-* — 작업실의 기본 범위 편집)과 페이지 자리 값은 맞춘 자리 위에 걸린다(기준 틀을 그 값 없이 잰다). 기기 글꼴의 굵기·획도
   *   그 자리가 밝히지 않았을 때만 기본 조각의 것을 옮긴다.
   * - 끄기: 페이지 --fy-split-fit: none(글꼴 --fy-font-split-fit) — 맞춤이 아무것도 하지 않는다(글꼴 CSS의 자리 그대로).
   * - 기본 나누기에서도 같은 자리(slot)에 그린 조각, 기본 나누기와 같은 나누기, 합자 모음·겹받침이 없는 음절은 건드리지 않는다(기본
   *   출력 그대로). 고정 글꼴 모양(세벌식·직결식)은 모양 값 표가 맡는다(fitFixedParts). 디자인이 기기 글꼴 노드를 맡으면 그대로.
   * - 조각: 초성 L, 모음 V(홑) 또는 V1·V2(합자 모음 앞·뒤), 받침 T(홑) 또는 T1·T2(겹받침 왼·오른). 기본 나누기에서 조각이 합친 노드
   *   안에 있으면(머리 음절의 L·V1, 통짜 모음의 V1·V2, 통짜 받침의 T1·T2) 그 노드의 잉크 영역을 비례로 나눈다 — 머리는 머리 글자를
   *   받침 없는 음절로 그린 비례를 자르지 않은 상자에(fitHeadSyllables와 같은 셈), 통짜는 모두 낱으로 그린 비례, 겹받침 두 조각은 가로로
   *   뗀다(sideBySide).
   * - 자리는 노드 자기 변환의 돌림·기울임을 뺀 틀에서 잰다(nodeScreen straight — 말랑의 자모 기울기는 CSS가 다시 건다). 원소·그림은
   *   노드 단위 상자를 옮길 자리까지 넓힌다(squareFrame). 글꼴 기본이 아닌 통짜 모음은 그림 세트도 조각 그림으로 짓는다(squareWholeVowels).
   *   기기 글꼴 재기는 fitSquareDevice 길에만 있다(원소 판은 끊는다).
   * - 글꼴의 나누기 조건 규칙(바탕 요소의 [data-fy-vowel-depth="syllable"] 같은)이 닿도록, 기본 나누기 시험 음절을 재는 동안 바탕
   *   요소의 나누기 표시를 기본 나누기로 잠시 바꾼다(같은 일 안에서 되돌린다 — 그려지지 않는다).
   * - 잴 수 없는 조각은 처음 자리 그대로 둔다(다른 나누기로 몰래 바꾸지 않는다). */
  var SQUARE_FITTED = typeof WeakMap === "function" ? new WeakMap() : null;
  var SQUARE_HOSTS = typeof WeakSet === "function" ? new WeakSet() : null;
  /* 맞춘 노드(자리를 밝히지 않아 기준 틀에서 옮긴 노드)의 두 잉크 상자(노드 em) — from: CSS 자리 그대로 그릴 상자, to: 맞춤이 그린 상자.
   * 작업실이 그 노드의 자리를 처음 적을 때 지금 보이는 자리에서 시작하려고 읽는다(FontKku.splitFit, ADR-035 — 자리를 밝히면 맞춤이
   * 꺼져 CSS 자리로 튀던 것) */
  var SQUARE_FIT_BOXES = typeof WeakMap === "function" ? new WeakMap() : null;
  var ATOMIC_DEPTH = { vowel: "split", coda: "split" };

  /* 그 글꼴의 기본 나누기 — 글꼴 CSS의 자리 값을 다듬은 나누기(글꼴 깊이 변수: 낱 이름 > 줄임 이름), 없으면 런타임 기본. 글꼴 CSS의
   * --fy-font-composition은 넣지 않는다 — 그것은 고른 짓는 방식이지(작업실도 사람의 고름을 거기에 적는다) 자리 값을 다듬은 바탕이
   * 아니다. 넣으면 고른 나누기가 '기본'이 되어 맞춤을 건너뛴다(C3 통합에서 정함) */
  function squareBaseDepth(style) {
    var font = readDepthLevel(style, FONT_DEPTH_VARIABLES);
    return { vowel: font.vowel || DEFAULT_VOWEL_DEPTH, coda: font.coda || DEFAULT_CODA_DEPTH };
  }

  /* 나누기 맞춤 켜기(ADR-034 §5) — 페이지 --fy-split-fit > 글꼴 --fy-font-split-fit, 값은 auto(기본)·none. none이면 맞춤이 아무것도
   * 하지 않는다(글꼴 CSS가 주는 자리 그대로). 모르는 값은 그 수준을 고르지 않은 것으로 본다 */
  function squareFitOn(style) {
    var pick = function (level) {
      var token = style ? readWord(style, HOST_OPTIONS["split-fit"][level]).toLowerCase() : "";
      return optionAllows("split-fit", token) ? token : "";
    };
    return (pick("page") || pick("font") || "auto") !== "none";
  }

  /* 완성형 음절 하나의 조각 — 합자 모음·겹받침이면 두 조각(조합용 자모) */
  function syllablePieces(text) {
    var code = text && text.length === 1 ? text.charCodeAt(0) - HANGUL_BASE : -1;
    if (code < 0 || code >= 11172) {
      return null;
    }
    var lead = Math.floor(code / 588);
    var vowel = HANGUL_TABLES.jungseong[Math.floor((code % 588) / 28)];
    var tail = HANGUL_TABLES.jongseong[code % 28];
    var vs = HANGUL_TABLES.splitJungseong[vowel];
    var ts = tail ? HANGUL_TABLES.doubleJongseong[tail] : null;
    return {
      lead: lead,
      vowel: vowel,
      vowelParts: vs ? vs.parts : null,
      tail: tail,
      tailParts: ts ? ts.parts : null,
      /* 머리 글자 — 초성 + 합자 모음의 앞 조각(받침 없음, 머리 음절 노드의 data-jamo) */
      head: vs ? String.fromCharCode(HANGUL_BASE + (lead * 21 + HANGUL_TABLES.jungseong.indexOf(vs.parts[0])) * 28) : ""
    };
  }

  /* 노드 하나가 그리는 조각 이름 — 합친 노드는 둘, 홑 노드는 하나, 묶음(cluster) 노드는 없음 */
  function nodePieces(node, pieces) {
    var role = node.getAttribute("data-fy-role");
    return role === "head" ? ["L", "V1"] : role === "choseong" ? ["L"] :
      role === "jung-main" ? (pieces.vowelParts ? ["V1", "V2"] : ["V"]) : role === "jung-base" ? ["V1"] : role === "jung-tail" ? ["V2"] :
      role === "jong-main" ? (pieces.tailParts ? ["T1", "T2"] : ["T"]) : role === "jong-left" ? ["T1"] : role === "jong-right" ? ["T2"] : [];
  }

  /* 노드 상자를 화면에 놓는 변환(probeRegion과 같은 셈, 돌림·기울임 뺌)의 거꾸로 — 화면 영역을 노드 em 상자로. 잴 수 없으면 null */
  function nodeFrame(node) {
    var style = computedStyleFor(node);
    var width = node.offsetWidth;
    var height = node.offsetHeight;
    var size = style ? parseFloat(style.fontSize) : NaN;
    var rect = typeof node.getBoundingClientRect === "function" ? node.getBoundingClientRect() : null;
    if (!rect || !(width > 0 && height > 0 && size > 0 && rect.width > 0 && rect.height > 0)) {
      return null;
    }
    var screen = nodeScreen(style, width, height, rect, true);
    return function (region) {
      var local = screen.from(region);
      return local ? [local[0] / size, local[1] / size, local[2] / size, local[3] / size] : null;
    };
  }

  /* 노드 em 잉크 상자를 원소 단위 좌표로(headTargets와 같은 약속 — 단위 0–1의 잉크가 그 상자를 채운다) */
  function emUnits(em, box, stroke) {
    var width = box[2] - box[0] - stroke[0];
    var height = box[3] - box[1] - stroke[1];
    if (!(width > 0 && height > 0 && em[2] > em[0] && em[3] > em[1])) {
      return null;
    }
    var unit = [(em[0] - box[0]) / width, (em[1] - box[1]) / height, (em[2] - box[0] - stroke[0]) / width, (em[3] - box[1] - stroke[1]) / height];
    if (unit[2] < unit[0]) { unit[0] = unit[2] = (unit[0] + unit[2]) / 2; }
    if (unit[3] < unit[1]) { unit[1] = unit[3] = (unit[1] + unit[3]) / 2; }
    return unit;
  }

  function glyphBodyRect(glyph) {
    var body = glyph.querySelector('[part~="glyph-body"]') || glyph;
    var rect = body.getBoundingClientRect();
    return rect.width > 0 && rect.height > 0 ? rect : null;
  }

  /* 화면 영역 ↔ 글자 몸통 비(0–1) */
  function toBody(region, body) {
    return [(region[0] - body.left) / body.width, (region[1] - body.top) / body.height,
      (region[2] - body.left) / body.width, (region[3] - body.top) / body.height];
  }

  function fromBody(fraction, body) {
    return [body.left + fraction[0] * body.width, body.top + fraction[1] * body.height,
      body.left + fraction[2] * body.width, body.top + fraction[3] * body.height];
  }

  /* 합친 노드의 영역 whole을 조각 영역들(parts, 같은 좌표)의 비례로 나눈다 */
  function splitRegion(whole, parts) {
    if (!whole || parts.some(function (part) { return !part; })) {
      return null;
    }
    var union = [Math.min.apply(null, parts.map(function (p) { return p[0]; })), Math.min.apply(null, parts.map(function (p) { return p[1]; })),
      Math.max.apply(null, parts.map(function (p) { return p[2]; })), Math.max.apply(null, parts.map(function (p) { return p[3]; }))];
    var w = union[2] - union[0];
    var h = union[3] - union[1];
    if (!(w > 0 && h > 0)) {
      return null;
    }
    var x = function (v) { return whole[0] + (v - union[0]) / w * (whole[2] - whole[0]); };
    var y = function (v) { return whole[1] + (v - union[1]) / h * (whole[3] - whole[1]); };
    return parts.map(function (p) { return [x(p[0]), y(p[1]), x(p[2]), y(p[3])]; });
  }

  /* 겹받침 두 조각(왼·오른)을 가로로 떼어 놓는다 — 통짜 받침 글자(ㄺ)는 두 낱자를 나란히 그린 한 글자인데, 낱 받침 자리의 비례는 두
   * 낱자 상자가 가로로 겹친다(sebul 흙·괆 bl×br 15–36%). 겹치거나 통짜 폭의 4%보다 가까우면 두 상자 사이를 그 가운데에서 4%로 연다 */
  var SIDE_GAP = 0.04;
  function sideBySide(split, whole) {
    var width = whole[2] - whole[0];
    var gap = split[1][0] - split[0][2];
    if (!(width > 0) || gap >= SIDE_GAP * width) {
      return split;
    }
    var middle = (split[0][2] + split[1][0]) / 2;
    var left = split[0].slice();
    var right = split[1].slice();
    left[2] = Math.max(left[0] + 0.25 * (left[2] - left[0]), middle - SIDE_GAP * width / 2);
    right[0] = Math.min(right[2] - 0.25 * (right[2] - right[0]), middle + SIDE_GAP * width / 2);
    return [left, right];
  }

  /* 숨은 시험 음절 하나(fitHeadSyllables와 같은 꾸밈 끄기) — 관리 root 안이라 그 바탕 요소의 글꼴·페이지 값이 그대로 닿는다 */
  /* 시험 음절에서 끄는 값 — 페이지 수준 자리 값(--fy-top …)은 기본 나누기의 자리에도, 고른 나누기의 기준 틀에도 넣지 않는다(실제
   * 노드에 그대로 걸린다). 고른 나누기의 기준 틀은 자모·짜임·문맥·음절 보정도 끈다 — 그 보정(작업실의 기본 범위 편집이 쓰는 --fy-case-*도)은
   * 맞춘 자리 위에 실제 노드의 CSS가 다시 건다 */
  var SQUARE_PAGE_VALUES = ["--fy-top", "--fy-left", "--fy-font-size", "--fy-scale-x", "--fy-scale-y", "--fy-rotate"];
  var SQUARE_CORRECTIONS = ["jamo", "case", "ctx", "syl"].reduce(function (list, level) {
    return list.concat(["dx", "dy", "size", "scale-x", "scale-y", "rotate"].map(function (suffix) { return "--fy-" + level + "-" + suffix; }));
  }, []);

  function squareProbe(item, text, depth, tag) {
    var key = text + "|" + depth.vowel + ":" + depth.coda + (tag ? "|" + tag : "");
    if (item.probes[key]) {
      return;
    }
    var neutral = tag === "frame" ? SQUARE_PAGE_VALUES.concat(SQUARE_CORRECTIONS) : SQUARE_PAGE_VALUES;
    var glyph = appendFitProbe(item, text, depth, neutral);
    item.probes[key] = { glyph: glyph, text: text, nodes: [], body: null, frames: null };
  }

  function squareProbeOf(item, text, depth, tag) {
    return item.probes[text + "|" + depth.vowel + ":" + depth.coda + (tag ? "|" + tag : "")] || null;
  }

  /* 자리 값 단계 — slot → 그 slot의 부모 → 역할(코어 CSS의 차례, spec/css-variables.json slot parent 표와 같다 —
   * tests/test_square_splits.py가 맞춰 본다) */
  var SLOT_CLASSES = {
    t: "tc", tt: "tc", tlo: "tl", tlc: "tl", tls: "tl", ttl: "tl", hs: "h", hts: "h", tro: "tr", trc: "tr", m: "mc", mt: "mc",
    mw: "mx", mtw: "mx", ml: "xb", mtl: "xb", trs: "xt", ttr: "xt", b: "bs", brs: "bs", bbrs: "bs", bw: "bx", brw: "bx", bbw: "bx",
    bl: "xl", blr: "xl", bbl: "xl", br: "xr", brd: "xr", bbrd: "xr"
  };
  var PLACE_PROPERTIES = ["top", "left", "size", "scale-x", "scale-y"];

  /* 나누기 맞춤 한 번 동안 같은 자리와 역할에서 읽을 변수 이름만 공유한다. 실제 값은 노드마다 읽는다. */
  function slotVariables(node, positions) {
    var pos = node.getAttribute("data-fy-pos") || "";
    var role = node.getAttribute("data-fy-role") || "";
    var slot = positions[pos];
    if (slot && slot.role === role) { return slot; }
    var names = function (properties) {
      var list = [];
      for (var i = 0; i < properties.length; i += 1) {
        var suffix = "-" + properties[i];
        list.push("--fy-" + pos + suffix);
        if (SLOT_CLASSES[pos]) { list.push("--fy-" + SLOT_CLASSES[pos] + suffix); }
        if (role) { list.push("--fy-" + role + suffix); }
      }
      return list;
    };
    slot = { role: role, place: names(PLACE_PROPERTIES), weight: names(["weight"]), stroke: names(["stroke"]) };
    positions[pos] = slot;
    return slot;
  }

  /* 노드의 slot 단계에서 밝힌 값(slot·부모·역할 변수 가운데 처음 것) — 글꼴·다듬기(tune)·작업실·페이지 CSS 어디서든. 없으면 "" */
  function slotDeclared(style, names) {
    for (var i = 0; style && i < names.length; i += 1) {
      var value = String(style.getPropertyValue(names[i]) || "").trim();
      if (value) { return value; }
    }
    return "";
  }

  /* 합친 노드 안 조각 자리를 그 노드의 표준 잉크 상자(em)에 비례로 — 조각 영역들의 합 상자가 그 상자를 채운다(fitHeadSyllables와
   * 같은 셈). 글꼴이 그 노드의 자리를 밝혔을 때 */
  function relativeEms(regions, box) {
    if (regions.some(function (region) { return !region; })) {
      return null;
    }
    var union = [Math.min.apply(null, regions.map(function (r) { return r[0]; })), Math.min.apply(null, regions.map(function (r) { return r[1]; })),
      Math.max.apply(null, regions.map(function (r) { return r[2]; })), Math.max.apply(null, regions.map(function (r) { return r[3]; }))];
    var w = union[2] - union[0];
    var h = union[3] - union[1];
    if (!(w > 0 && h > 0)) {
      return null;
    }
    var x = function (v) { return box[0] + (v - union[0]) / w * (box[2] - box[0]); };
    var y = function (v) { return box[1] + (v - union[1]) / h * (box[3] - box[1]); };
    return regions.map(function (r) { return [x(r[0]), y(r[1]), x(r[2]), y(r[3])]; });
  }

  /* 기본 나누기로 그린 음절의 조각 잉크 자리(글자 몸통 비) — { L, V | V1·V2, T | T1·T2 }, 그리고 paint(조각마다 그 조각을 그린 노드의
   * 기기 글꼴 칠, 원소·그림은 null) */
  function squareReference(item, entry) {
    var probe = squareProbeOf(item, entry.text, item.base);
    var out = { paint: {}, pos: {} };
    if (!probe || !probe.body) {
      return out;
    }
    var regionsOf = function (source, names) {
      if (!source || !source.body) {
        return null;
      }
      return names.map(function (name) {
        var hit = source.nodes.filter(function (node) { return node.names.length === 1 && node.names[0] === name && node.region; })[0];
        return hit ? toBody(hit.region, source.body) : null;
      });
    };
    probe.nodes.forEach(function (node) {
      if (!node.region) {
        return;
      }
      node.names.forEach(function (name) {
        out.paint[name] = node.paint;
      });
      var whole = toBody(node.role === "head" && node.open ? node.open : node.region, probe.body);
      if (node.names.length === 1) {
        out[node.names[0]] = whole;
        out.pos[node.names[0]] = node.pos;
        return;
      }
      /* 합친 노드 — 머리는 머리 글자를 받침 없는 음절로 그린 비례(L·V)를 자르지 않은 상자에(fitHeadSyllables와 같은 셈), 통짜는 모두
       * 낱으로 그린 비례를 보이는 잉크 영역에 */
      var parts = node.role === "head" ? regionsOf(squareProbeOf(item, entry.pieces.head, item.base), ["L", "V"]) :
        regionsOf(squareProbeOf(item, entry.text, ATOMIC_DEPTH), node.names);
      var split = parts ? splitRegion(whole, parts) : null;
      if (split && node.names[0] === "T1") {
        split = sideBySide(split, whole);
      }
      if (split) {
        out[node.names[0]] = split[0];
        out[node.names[1]] = split[1];
      }
    });
    return out;
  }

  /* 원소·그림 노드의 획 묶음 — 이름마다 [part="element"] 목록. 묶음이 비면 null(가를 수 없다 — 그림 한 장으로 그린 합자 모음 같은) */
  function squareSpanGroups(node, names, pieces) {
    if (names.length === 1) {
      var all = node.querySelectorAll('[part="element"]');
      return all.length ? [all] : null;
    }
    if (node.getAttribute("data-fy-role") === "head") {
      var head = HEAD_PARTS.map(function (part) {
        return node.querySelectorAll(':scope > [part="hoek"][data-fy-head-part="' + part + '"] [part="element"]');
      });
      return head[0].length && head[1].length ? head : null;
    }
    var lead = JAMO_TO_COMPAT[names[0] === "V1" ? pieces.vowelParts[0] : pieces.tailParts[0]];
    var groups = [[], []];
    Array.prototype.forEach.call(node.querySelectorAll(':scope > [part="hoek"]'), function (hoek) {
      var letter = hoek.getAttribute("data-hoek-letter") || (hoek.getAttribute("data-hoek-drawing") || "").charAt(0);
      Array.prototype.push.apply(groups[letter === lead ? 0 : 1], hoek.querySelectorAll('[part="element"]'));
    });
    return groups[0].length && groups[1].length ? groups : null;
  }

  /* 원소 노드를 옮길 단위 틀 — 표준 잉크 상자와 옮길 자리(노드 em)의 합 상자를 획 굵기의 두 배씩 넓힌다. 한 획 두께의 상자(ㅡ의 높이,
   * ㅣ의 폭)는 그 축의 단위 좌표가 한 점으로 접혀(elementAxes) 그 축으로 옮길 수 없다. 노드의 단위 상자(JAMO_DRAWINGS)를 이 틀로 바꿔
   * 굵기 보정(balanceElementStrokes)도 같은 틀로 다시 놓는다 — 되돌릴 때 표준 상자로(restoreSquareNode) */
  function squareFrame(box, ems, stroke) {
    var pad = 2 * Math.max(stroke[0], stroke[1], 0.05);
    var frame = [box[0], box[1], box[2], box[3]];
    ems.forEach(function (em) {
      frame[0] = Math.min(frame[0], em[0]);
      frame[1] = Math.min(frame[1], em[1]);
      frame[2] = Math.max(frame[2], em[2]);
      frame[3] = Math.max(frame[3], em[3]);
    });
    return [frame[0] - pad, frame[1] - pad, frame[2] + pad, frame[3] + pad].concat(box.slice(4));
  }

  /* 기기 글꼴 통짜 노드(합자 모음·겹받침)를 조각 낱자 잎 둘로 — 잎마다 그 조각의 기본 나누기 자리(노드 em)에 맞춘다(fixedWholeLeaves와
   * 같은 잎). 냈으면 잎마다 { glyph, k }, 못 냈으면 false */
  function squareLeaves(node, parts, targets, meta, reference, doc) {
    var leaves = parts.map(function (piece, index) {
      var target = targets[index];
      var box0 = reference[piece];
      var glyph = piece;
      var box = faceBox(doc, meta.family, piece);
      if (!box || !box0 || !faceClose(box, box0)) {
        glyph = faceGlyph(piece);
        box = glyph === piece ? box : faceBox(doc, meta.family, glyph);
      }
      return box && target && target[2] > target[0] && target[3] > target[1] ? [glyph, faceFit(box, target)] : null;
    });
    if (leaves.some(function (leaf) { return !leaf; })) {
      return false;
    }
    Array.prototype.slice.call(node.querySelectorAll(':scope > [part="leaf"]')).forEach(function (leaf) { node.removeChild(leaf); });
    leaves.forEach(function (entry) {
      var leaf = doc.createElement("span");
      leaf.setAttribute("part", "leaf");
      leaf.textContent = entry[0];
      leaf.style.setProperty("--fy-leaf-size", round4(entry[1].k) + "em");
      leaf.style.setProperty("--fy-leaf-scale-x", String(round4(entry[1].scaleX)));
      leaf.style.setProperty("--fy-leaf-scale-y", String(round4(entry[1].scaleY)));
      leaf.style.setProperty("--fy-leaf-x", round4(entry[1].x) + "em");
      leaf.style.setProperty("--fy-leaf-y", round4(entry[1].y) + "em");
      node.appendChild(leaf);
    });
    node.setAttribute("data-fy-leaves", "");
    node.style.removeProperty("--fy-face-glyph");
    node.style.setProperty("--fy-face-width", round4(reference[node.getAttribute("data-jamo")][4]) + "em");
    return leaves.map(function (entry) { return { glyph: entry[0], k: entry[1].k }; });
  }

  /* 기기 글꼴 노드가 ::before로 그리는 글자(--fy-face-glyph, 없으면 data-jamo) */
  function faceGlyphOf(node) {
    var raw = node.style.getPropertyValue("--fy-face-glyph");
    try {
      return raw ? JSON.parse(raw) : node.getAttribute("data-jamo");
    } catch (error) {
      return node.getAttribute("data-jamo");
    }
  }

  /* 기본 나누기로 그린 기기 글꼴 노드의 칠 — 굵기(계산된 font-weight)와 화면에 보이는 획 두께(노드 자기 변환 틀의 px): 글자 줄기
   * (faceStem) × 글자 크기(맞춤 배율 k × 노드 글자 크기, fitFaceNode와 같은 셈) + text-stroke, 그리고 노드 배율. 네모꼴 글꼴은 자리마다
   * 굵기를 보정해 두었다(gothic 받침 낱 800·통짜 400, sebul 머리 음절은 크게 그린 굵은 완성형) — 조각만 옮기면 조각 글자가 기본보다
   * 가볍다. 잴 수 없으면 null */
  function squarePaint(node, meta, reference, doc) {
    var style = computedStyleFor(node);
    var text = node.getAttribute("data-jamo");
    var expected = text ? reference[text] : null;
    var size = style ? parseFloat(style.fontSize) : NaN;
    if (!expected || !(size > 0)) {
      return null;
    }
    var glyph = text;
    var box = faceBox(doc, meta.family, text);
    if (!box || !faceClose(box, expected)) {
      glyph = faceGlyph(text);
      box = glyph === text ? box : faceBox(doc, meta.family, glyph);
    }
    var stem = box ? faceStem(doc, meta.family, style.fontWeight, glyph) : null;
    if (!stem) {
      return null;
    }
    var k = faceFit(box, expected).k;
    var outline = parseFloat(style.webkitTextStrokeWidth) || 0;
    return { weight: style.fontWeight, visual: (stem * k * size + outline) * nodeScale(style), outline: outline * nodeScale(style) };
  }

  /* 노드 자기 변환의 고른 배율(돌림·기울임 뺀 두 축 배율의 기하 평균) */
  function nodeScale(style) {
    var m = /matrix\(([^)]+)\)/.exec(style.transform || "");
    m = m ? m[1].split(",").map(Number) : [1, 0, 0, 1];
    return Math.sqrt(Math.sqrt(m[0] * m[0] + m[1] * m[1]) * Math.sqrt(m[2] * m[2] + m[3] * m[3])) || 1;
  }

  /* 기기 글꼴의 줄기 굵기(em) — 그 굵기로 그린 세로 줄기의 두께(가로로 끊은 잉크 구간의 아래 사분위). 글자 갈래마다 다르다: 굵은
   * 꼴에서 완성형 음절의 줄기가 조합용·호환 자모보다 굵다(Apple SD 700에서 이 0.117em, ᅵ 0.087em, ㅣ 0.097em). 그래서 그 갈래의
   * ㅣ(완성형은 이)로 잰다. 웹 글꼴을 받으면 다시 잰다(refitFaces). 잴 수 없으면 null */
  function faceStem(doc, family, weight, glyph) {
    var code = glyph ? glyph.charCodeAt(0) : 0;
    var sample = code >= 0xAC00 && code <= 0xD7A3 ? "\uC774" : code >= 0x1100 && code <= 0x11FF ? "\u1175" : "\u3163";
    var shape = String(weight || 400);
    var key = family + "\u0000" + shape + "\u0000" + sample;
    var memo = faceMemo(doc);
    if (key in memo.stems) {
      return memo.stems[key];
    }
    if (!memo.stemCanvas && doc && typeof doc.createElement === "function") {
      var canvas = doc.createElement("canvas");
      canvas.width = 360;
      canvas.height = 360;
      memo.stemCanvas = typeof canvas.getContext === "function" ? canvas.getContext("2d", { willReadFrequently: true }) : null;
    }
    var stemCanvas = memo.stemCanvas;
    faceBox(doc, family, sample);
    var stem = null;
    if (stemCanvas) {
      stemCanvas.clearRect(0, 0, 360, 360);
      stemCanvas.font = shape + " 300px " + family;
      stemCanvas.textBaseline = "alphabetic";
      stemCanvas.fillStyle = "#000";
      stemCanvas.fillText(sample, 30, 300);
      var pixels = null;
      try {
        pixels = stemCanvas.getImageData(0, 0, 360, 360).data;
      } catch (error) {
        pixels = null;
      }
      var runs = [];
      for (var y = 0; pixels && y < 360; y += 2) {
        var run = 0;
        for (var x = 0; x <= 360; x += 1) {
          if (x < 360 && pixels[(y * 360 + x) * 4 + 3] >= 128) {
            run += 1;
          } else if (run) {
            runs.push(run);
            run = 0;
          }
        }
      }
      runs.sort(function (a, b) { return a - b; });
      stem = runs.length ? runs[Math.floor(runs.length / 4)] / 300 : null;
    }
    memo.stems[key] = stem;
    return stem;
  }

  /* 외곽선을 면과 다른 색으로 칠하는가(retro 남색 테·neon 관·blueprint 선, keep.outline) — 그러면 획 두께 보정으로 외곽선을 늘리지 않고
   * 기본 나누기 조각의 외곽선 폭(화면)만 옮긴다. 보정은 외곽선이 면과 같은 색이라고 보고 text-stroke 폭을 늘리는데, 다른 색이면 그
   * 폭이 면을 덮어 retro 통짜 ᅪ가 남색 선이 됐다(api-35). 외곽선을 아예 빼면 선이 곧 글자인 blueprint·neon의 옮긴 노드가 글꼴 단계
   * 0.014em 머리카락 선으로 흐려졌다(matrix-22) */
  function outlineColored(style) {
    if (!style || typeof style.getPropertyValue !== "function") {
      return false;
    }
    var stroke = style.getPropertyValue("-webkit-text-stroke-color");
    var fill = style.getPropertyValue("-webkit-text-fill-color") || style.color;
    return Boolean(stroke && fill && stroke !== fill);
  }

  /* 옮긴 기기 글꼴 노드에 기본 나누기 조각의 칠을 slot 단계로 준다(--fy-slot-weight·--fy-slot-stroke) — 글꼴이 그 자리의 굵기·획을
   * 밝혔으면(keep.weight·keep.stroke) 그 값이 이긴다(옮기지 않는다). 페이지·문맥·자모 단계(--fy-weight·--fy-stroke …)는 늘 이긴다.
   * 굵기는 첫 조각의 것, 획 두께는 화면 두께가 기본과 같게 text-stroke로 채운다(잎·조각이 여럿이면 그 평균, 모자라지 않으면 0).
   * 외곽선 색이 면과 다르면(keep.outline) 채우지 않고 기본 조각의 화면 외곽선 폭만 준다.
   * drawn은 조각마다 그리는 글자 { glyph, k(맞춤 배율) }, frame은 이 노드의 { scale, size } */
  function squareDevicePaint(node, paints, drawn, frame, doc, family, keep) {
    var own = keep || {};
    var ready = paints.length && paints.every(function (paint) { return paint; }) && frame && frame.scale > 0 && frame.size > 0;
    var weight = own.weight || (ready ? paints[0].weight : "");
    /* 글꼴이 밝힌 굵기를 CSS가 못 읽으면 노드는 상속 굵기로 그려진다 — 줄기도 그 굵기로 잰다 */
    var stemWeight = own.weight && !fontLineReadable(doc, own.weight + " 100px " + family) ? computedStyleFor(node).fontWeight : weight;
    var strokes = ready && !own.stroke ? paints.map(function (paint, index) {
      if (own.outline) {
        return paint.outline / frame.scale;
      }
      var stem = drawn[index] && drawn[index].k > 0 ? faceStem(doc, family, stemWeight, drawn[index].glyph) : null;
      return stem ? Math.max(0, paint.visual / frame.scale - stem * drawn[index].k * frame.size) : null;
    }) : null;
    if (ready && !own.weight) {
      node.style.setProperty("--fy-slot-weight", weight);
    } else {
      node.style.removeProperty("--fy-slot-weight");
    }
    if (strokes && strokes.every(function (stroke) { return stroke !== null; })) {
      node.style.setProperty("--fy-slot-stroke", round4(strokes.reduce(function (sum, stroke) { return sum + stroke; }, 0) / strokes.length / frame.size) + "em");
    } else {
      node.style.removeProperty("--fy-slot-stroke");
    }
  }

  /* 기기 글꼴 노드 하나를 기본 나누기 자리 ems(조각마다 노드 em)로 — 홑 노드·머리 음절(완성형 머리 글자 하나)은 조각 자리의 합 상자에
   * 글자를, 통짜 노드(합자 모음·겹받침)는 조각 잎 둘을 맞추고 기본 조각의 칠을 옮긴다. 옮겼으면 true. 기기 글꼴 재기(그림판·글꼴
   * 받기)는 이 길에만 있다 — 원소 판(scripts/element-edition.json)은 이 함수와 squarePaint·restoreSquareDevice를 끊는다 */
  function fitSquareDevice(node, target, entry, ems, reference, meta, boxes, doc) {
    /* CSS 글자 후보는 잎 하나의 직접 재료(applyGlyphMappings)이고 표준 잉크 상자에 맞춘다 — 그 상자를 조각 자리의 합 상자로 옮긴다 */
    var leafMap = target.candidate ? boxMap(target.box.slice(0, 4), unionBox(ems)) : null;
    if (leafMap) {
      SQUARE_LEAF_MAPS.set(node, { byPath: null, maps: null, all: leafMap });
    } else {
      SQUARE_LEAF_MAPS.delete(node);
    }
    if (node.hasAttribute("data-fy-glyph-mapped")) {
      applySquareLeafMap(node);
      return true;
    }
    var paints = target.names.map(function (name) { return reference.paint[name]; });
    if (target.names.length === 1 || node.getAttribute("data-fy-role") === "head") {
      var em = [Math.min(ems[0][0], (ems[1] || ems[0])[0]), Math.min(ems[0][1], (ems[1] || ems[0])[1]),
        Math.max(ems[0][2], (ems[1] || ems[0])[2]), Math.max(ems[0][3], (ems[1] || ems[0])[3])];
      fitFaceNode(node, meta, doc, boxes, null, null, em);
      var face = { glyph: faceGlyphOf(node), k: parseFloat(node.style.getPropertyValue("--fy-face-size")) };
      squareDevicePaint(node, paints, target.names.map(function () { return face; }), target.frame, doc, meta.family, target.keep);
      return true;
    }
    var drawn = squareLeaves(node, target.names[0] === "V1" ? entry.pieces.vowelParts : entry.pieces.tailParts, ems, meta, boxes, doc);
    if (!drawn) {
      return false;
    }
    squareDevicePaint(node, paints, drawn, target.frame, doc, meta.family, target.keep);
    return true;
  }

  /* 전에 옮긴 기기 글꼴 노드를 표준 맞춤으로(잎·옮긴 칠을 지운다) */
  function restoreSquareDevice(node, meta, reference, doc) {
    Array.prototype.slice.call(node.querySelectorAll(':scope > [part="leaf"]')).forEach(function (leaf) { node.removeChild(leaf); });
    node.removeAttribute("data-fy-leaves");
    node.style.removeProperty("--fy-slot-weight");
    node.style.removeProperty("--fy-slot-stroke");
    fitFaceNode(node, meta, doc, reference, null, null, null);
  }

  /* 디자인이 그리는 기기 글꼴 노드(ADR-034 §5 — 디자인 없는 같은 글꼴·나누기와 같은 자리). 글꼴 팔레트·문자 매핑이 낸 잎은 지우지
   * 않고 조각마다 그 조각의 잉크 영역(디자인 계획의 획 묶음 자리)을 기본 나누기 자리로 옮기는 사상을 잎에 건다(squareLeafMap —
   * 잎을 다시 내도 applySquareLeafMap이 다시 건다). 통째 글자 하나를 그리는 디자인 노드는 그 글꼴로 조각 자리의 합 상자에 맞춘다.
   * 옮겼으면 맞춤 갈래("design-leaves"·"design-face"), 못 했으면 "". 기기 글꼴 길이라 원소 판은 끊는다 */
  var SQUARE_LEAF_MAPS = typeof WeakMap === "function" ? new WeakMap() : null;

  function fitSquareDesign(node, target, ems, meta, boxes, doc) {
    var design = appliedDesign(meta);
    var text = node.getAttribute("data-jamo");
    if (!design || !text || !SQUARE_LEAF_MAPS) {
      return "";
    }
    if (node.hasAttribute("data-fy-glyph-mapped") || node.hasAttribute("data-fy-leaves") || mappedDesignNode(node, text, design)) {
      var map = squareLeafMap(node, text, design, meta, boxes, target.names, ems);
      if (!map) {
        return "";
      }
      if (node.getAttribute("data-fy-role") === "head" && !fixedLayout(meta)) {
        map.head = { text: text, design: design, meta: meta, boxes: boxes, names: target.names, ems: ems };
      }
      SQUARE_LEAF_MAPS.set(node, map);
      applySquareLeafMap(node);
      if (!node.hasAttribute("data-fy-glyph-mapped") && !node.hasAttribute("data-fy-leaves")) {
        /* 문자 매핑을 아직 내지 않았거나(웹 글꼴을 받아 다시 맞추는 중 — 매핑은 맞춤 뒤에 다시 난다) 못 낸 노드는 기기 글자(::before)로
         * 그린다 — 그 글자도 조각 자리의 합 상자에(매핑이 나면 ::before는 그리지 않는다) */
        fitFaceNode(node, meta, doc, boxes, design, null, unionBox(ems));
      }
      return "design-leaves";
    }
    fitFaceNode(node, meta, doc, boxes, design, null, unionBox(ems));
    return node.hasAttribute("data-fy-leaves") ? "" : "design-face";
  }

  /* 디자인 노드를 처음 자리로. fitFaceNode는 문자 매핑을 지우므로 매핑이 있는 노드에는 부르지 않는다(그 노드의 ::before는 그리지 않고,
   * 다음 표준 맞춤이 고친다) */
  function restoreSquareDesign(node, kind, meta, reference, doc) {
    if (kind === "design-leaves") {
      if (SQUARE_LEAF_MAPS) {
        SQUARE_LEAF_MAPS.delete(node);
      }
      applySquareLeafMap(node);
      if (node.hasAttribute("data-fy-glyph-mapped") || node.hasAttribute("data-fy-leaves")) {
        return;
      }
    }
    fitFaceNode(node, meta, doc, reference, appliedDesign(meta), null, null);
  }

  function unionBox(boxes) {
    return [Math.min.apply(null, boxes.map(function (b) { return b[0]; })), Math.min.apply(null, boxes.map(function (b) { return b[1]; })),
      Math.max.apply(null, boxes.map(function (b) { return b[2]; })), Math.max.apply(null, boxes.map(function (b) { return b[3]; }))];
  }

  /* 상자 from(노드 em)을 상자 to로 옮기는 사상 p' = s·p + t, 넓이가 없으면 null */
  function boxMap(from, to) {
    var w = from[2] - from[0];
    var h = from[3] - from[1];
    if (!(w > 0 && h > 0 && to[2] > to[0] && to[3] > to[1])) {
      return null;
    }
    var sx = (to[2] - to[0]) / w;
    var sy = (to[3] - to[1]) / h;
    return { sx: sx, sy: sy, tx: to[0] - sx * from[0], ty: to[1] - sy * from[1] };
  }

  /* 디자인 노드의 조각 사상 — 그 노드를 디자인으로 다시 계획해(문자 매핑·글꼴 팔레트와 같은 계획) 계획 항목마다 잉크 영역(획 묶음
   * 자리, 통째 하나면 표준 잉크 상자)을 내고 조각(이름 names: L·V·V1·V2·T·T1·T2)으로 묶는다. 조각마다 그 영역의 합 상자 → 기본 나누기
   * 자리 ems. 묶을 수 없으면(조각 수가 다른 조립식 따위) 노드 전체를 한 사상으로(모든 영역의 합 → 모든 자리의 합). 잎은 data-leaf-path로
   * 조각을 찾는다 — { byPath: { 경로: 조각 }, maps: [조각마다 사상], all: 한 사상 } */
  function squareLeafMap(node, text, design, meta, boxes, names, ems) {
    var expected = boxes[text];
    var skeleton = expected ? skeletonFor(node, text) : null;
    if (skeleton && node.hasAttribute("data-fy-glyph-mapped") && !fixedLayout(meta) && GLYPH_HEAD_TARGETS.has(node)) {
      skeleton = fitGlyphParts(skeleton, GLYPH_HEAD_TARGETS.get(node), null);
    }
    if (!skeleton || !skeleton.length || ems.length !== names.length) {
      return null;
    }
    var table = INK_BOXES[meta.inkBoxes];
    var axes = elementAxes(expected, table.stroke, table.stroke);
    var requests = designRequests(node, skeleton, design);
    var code = text.charCodeAt(0);
    var context = code >= 0x11A8 && code <= 0x11FF ? "jong" : overBar(node) ? "bar" : "cho";
    var items = [];
    var groupOf = [];
    skeleton.forEach(function (group, index) {
      var before = items.length;
      planRequest(Object.assign({}, requests[index], { jamo: group[0], strokes: group[1], context: /[ㅏ-ㅣ]/.test(group[0]) ? "" : context,
        level: 0 }), { design: design, set: null, sourceId: null, cells: null, geometry: true, trace: [], pieces: meta.compositionPieces || "" }, items);
      for (var i = before; i < items.length; i += 1) {
        groupOf.push(index);
      }
    });
    if (!items.length) {
      return null;
    }
    var regions = items.map(function (item) {
      return items.length === 1 || !item.strokes ? expected : strokesRegion(item.strokes, axes, table.stroke);
    });
    var segments = [];
    items.forEach(function (item) {
      var first = item.path && item.path.length ? item.path[0] : "";
      if (segments.indexOf(first) < 0) {
        segments.push(first);
      }
    });
    var pieceOf = names.length === 1 ? function () { return 0; } :
      skeleton.length === names.length ? function (index) { return groupOf[index]; } :
      skeleton.length === 1 && segments.length === names.length ? function (index) {
        return segments.indexOf(items[index].path && items[index].path.length ? items[index].path[0] : "");
      } : null;
    var all = boxMap(unionBox(regions), unionBox(ems));
    if (!all) {
      return null;
    }
    var out = { byPath: null, maps: null, all: all };
    if (!pieceOf || names.length === 1) {
      return out;
    }
    var grouped = names.map(function () { return []; });
    var byPath = Object.create(null);
    var ambiguous = false;
    items.forEach(function (item, index) {
      var piece = pieceOf(index);
      grouped[piece].push(regions[index]);
      var key = (item.path || []).join("/");
      if (key in byPath && byPath[key] !== piece) {
        ambiguous = true;
      }
      byPath[key] = piece;
    });
    var maps = grouped.map(function (list, piece) { return list.length ? boxMap(unionBox(list), ems[piece]) : null; });
    if (ambiguous || maps.some(function (map) { return !map; })) {
      return out;
    }
    out.byPath = byPath;
    out.maps = maps;
    return out;
  }

  /* 노드의 잎에 조각 사상을 건다(없으면 지운다). 잎의 transform-origin은 잎 상자 왼쪽 위 = 노드 왼쪽 위라, 따로 선 translate·scale은
   * 노드 좌표에서 잎 transform 앞에 걸린다(p' = s·p + t). translate는 잎 글자 크기(노드 em × --fy-leaf-size)로 풀리므로 그 배율로 나눈다 */
  function applySquareLeafMap(node) {
    var map = SQUARE_LEAF_MAPS ? SQUARE_LEAF_MAPS.get(node) : null;
    /* A pending font may become mapped after split fitting. Use the geometry of the current leaves,
     * rather than the earlier native-font fallback; the measured target regions remain the same. */
    if (map && map.head && node.hasAttribute("data-fy-glyph-mapped")) {
      var head = map.head;
      map = squareLeafMap(node, head.text, head.design, head.meta, head.boxes, head.names, head.ems);
    }
    Array.prototype.forEach.call(node.querySelectorAll(':scope > [part="leaf"]'), function (leaf) {
      if (!map) {
        leaf.style.removeProperty("translate");
        leaf.style.removeProperty("scale");
        return;
      }
      var path = leaf.getAttribute("data-leaf-path") || "";
      var piece = map.byPath && path in map.byPath ? map.byPath[path] : -1;
      var a = piece >= 0 ? map.maps[piece] : map.all;
      var k = parseFloat(leaf.style.getPropertyValue("--fy-leaf-size")) || 1;
      leaf.style.setProperty("translate", round4(a.tx / k) + "em " + round4(a.ty / k) + "em");
      leaf.style.setProperty("scale", round4(a.sx) + " " + round4(a.sy));
    });
  }

  /* 전에 옮긴 노드를 처음 자리로 — 원소·그림은 처음 단위로(머리 음절은 fitHeadSyllables가 이번에 다시 맞췄다), 기기 글꼴은 표준 맞춤으로 */
  function restoreSquareNode(node, meta, reference, doc) {
    var kind = SQUARE_FITTED.get(node);
    SQUARE_FITTED.delete(node);
    if (SQUARE_FIT_BOXES) {
      SQUARE_FIT_BOXES.delete(node);
    }
    var box = reference[node.getAttribute("data-jamo")];
    if (!box) {
      return;
    }
    if (kind === "device") {
      if (SQUARE_LEAF_MAPS) { SQUARE_LEAF_MAPS.delete(node); }
      restoreSquareDevice(node, meta, reference, doc);
      return;
    }
    if (kind === "design-leaves" || kind === "design-face") {
      restoreSquareDesign(node, kind, meta, reference, doc);
      return;
    }
    writableStrokeInfo(node).box = box;
    if (node.getAttribute("data-fy-role") === "head") {
      return;
    }
    var stroke = INK_BOXES[meta.inkBoxes].stroke;
    var axes = elementAxes(box, stroke, stroke);
    Array.prototype.forEach.call(node.querySelectorAll('[part="element"]'), function (span) {
      var base = HEAD_BASE_UNITS.get(span);
      if (base) {
        placeElement(span, base, axes);
      }
    });
    var info = JAMO_DRAWINGS && JAMO_DRAWINGS.get(node);
    if (info) { info.fits = null; }
  }

  function restoreSquareHost(host, root, meta, reference) {
    SQUARE_HOSTS.delete(host);
    if (!root || !reference) {
      return;
    }
    Array.prototype.forEach.call(root.querySelectorAll("[data-fy-role]"), function (node) {
      if (SQUARE_FITTED.has(node)) {
        restoreSquareNode(node, meta, reference, host.ownerDocument);
      }
    });
  }

  /* 네모꼴 나누기 맞춤이 지금 이 노드를 옮겼으면 { kind, from, to }(노드 em [x0, y0, x1, y1] — from: CSS 자리 그대로의 잉크 상자,
   * to: 맞춤이 그린 잉크 상자), 아니면 null. 자리를 밝힌 노드(맞춤이 조각 비례만 맞춘 노드)도 null — CSS 자리가 그대로 보인다 */
  function splitFit(node) {
    var boxes = node && SQUARE_FIT_BOXES && SQUARE_FITTED && SQUARE_FITTED.has(node) ? SQUARE_FIT_BOXES.get(node) : null;
    return boxes ? { kind: SQUARE_FITTED.get(node), from: boxes.from.slice(), to: boxes.to.slice() } : null;
  }

  function fitSquareSplits(hosts) {
    if (!ELEMENT_UNITS || !HEAD_BASE_UNITS || !SQUARE_FITTED || !SQUARE_HOSTS) {
      return;
    }
    var deferred = { swept: false };
    var work = [];
    hosts.forEach(function (host) {
      var state = STATE.get(host);
      var meta = state && state.options.fontMeta;
      var depth = state && state.options.depthOptions;
      if (!meta || !depth || !host.isConnected) {
        return;
      }
      var root = getManagedRoot(host);
      var reference = inkBoxes(meta.inkBoxes);
      var usable = root && reference && typeof root.querySelectorAll === "function" && !fixedLayout(meta) &&
        (meta.face === "element" || meta.face === "svg" || meta.face === "device" || meta.face === "mixed");
      var hostStyle = usable ? computedStyleFor(host) : null;
      var base = usable && squareFitOn(hostStyle) ? squareBaseDepth(hostStyle) : null;
      var glyphs = [];
      if (base && (base.vowel !== depth.vowel || base.coda !== depth.coda)) {
        Array.prototype.forEach.call(root.querySelectorAll('[part~="glyph"]'), function (glyph) {
          var text = glyph.getAttribute("data-source") || "";
          var pieces = syllablePieces(text);
          if (pieces && ((pieces.vowelParts && base.vowel !== depth.vowel) || (pieces.tailParts && base.coda !== depth.coda))) {
            glyphs.push({ glyph: glyph, text: text, pieces: pieces, nodes: [] });
          }
        });
      }
      if (!glyphs.length) {
        if (SQUARE_HOSTS.has(host)) {
          restoreSquareHost(host, root, meta, reference);
        }
        return;
      }
      if (unrenderedHost(host)) {
        deferHost(host, deferred);
        return;
      }
      work.push({ host: host, state: state, root: root, meta: meta, reference: reference, base: base, depth: depth, glyphs: glyphs,
        hasDeviceTarget: false, stroke: INK_BOXES[meta.inkBoxes].stroke, probes: Object.create(null), frames: null, pending: [] });
    });
    if (!work.length) {
      return;
    }
    /* 쓰기 0: 고른 나누기의 기준 틀 — 같은 음절을 고른 나누기로, 페이지 값·자모·문맥 보정을 끄고 그린 시험 음절 */
    work.forEach(function (item) {
      item.pending = takeHostChanges(item.state);
      insertFitProbes(item, item.glyphs, function (entry) {
        squareProbe(item, entry.text, item.depth, "frame");
      });
    });
    /* 읽기 1(고른 나누기 그대로): 노드마다 밝힌 자리·칠, 획 굵기·배율, 기준 틀 시험 음절의 노드 틀 */
    var positions = Object.create(null);
    work.forEach(function (item) {
      var hostDevice = item.meta.face === "device";
      var hostMixed = item.meta.face === "mixed";
      item.glyphs.forEach(function (entry) {
        Array.prototype.forEach.call(entry.glyph.querySelectorAll("[data-fy-role]"), function (node) {
          var names = nodePieces(node, entry.pieces);
          var box = names.length ? item.reference[node.getAttribute("data-jamo")] : null;
          if (!box) {
            return;
          }
          var device = hostDevice || (hostMixed && node.getAttribute("data-fy-node-face") === "device");
          if (device) {
            item.hasDeviceTarget = true;
          }
          var style = computedStyleFor(node);
          var slot = slotVariables(node, positions);
          entry.nodes.push({ node: node, names: names, box: box, device: device,
            declared: slotDeclared(style, slot.place) !== "",
            keep: device ? { weight: slotDeclared(style, slot.weight), stroke: slotDeclared(style, slot.stroke) !== "", outline: outlineColored(style) } : null,
            candidate: device ? squareCandidateText(node, readGlyphSelection(style)) : false,
            seen: device ? null : nodeStroke(style, item.stroke),
            frame: device ? { scale: nodeScale(style), size: parseFloat(style ? style.fontSize : "") } : null });
        });
        var probe = squareProbeOf(item, entry.text, item.depth, "frame");
        if (probe && !probe.frames) {
          probe.body = glyphBodyRect(probe.glyph);
          probe.frames = {};
          Array.prototype.forEach.call(probe.glyph.querySelectorAll("[data-fy-role]"), function (node) {
            probe.frames[node.getAttribute("data-fy-role")] = nodeFrame(node);
          });
        }
      });
    });
    /* 쓰기 1: 기준 틀 시험 음절을 빼고, 바탕 요소의 나누기 표시를 기본 나누기로 잠시 바꿔 시험 음절을 넣는다 — 기본 나누기(그 음절),
     * 합친 노드가 있으면 그 비례를 줄 음절(모두 낱, 머리 글자) */
    work.forEach(function (item) {
      removeFitProbes(item);
      item.frames = item.probes;
      item.probes = Object.create(null);
      item.saved = [item.host.getAttribute("data-fy-vowel-depth"), item.host.getAttribute("data-fy-coda-depth")];
      item.host.setAttribute("data-fy-vowel-depth", item.base.vowel);
      item.host.setAttribute("data-fy-coda-depth", item.base.coda);
      insertFitProbes(item, item.glyphs, function (entry) {
        squareProbe(item, entry.text, item.base);
        if ((entry.pieces.vowelParts && item.base.vowel === "whole") || (entry.pieces.tailParts && item.base.coda === "whole")) {
          squareProbe(item, entry.text, ATOMIC_DEPTH);
        }
        if (entry.pieces.vowelParts && item.base.vowel === "syllable") {
          squareProbe(item, entry.pieces.head, item.base);
        }
      });
    });
    /* 읽기 2(한 번의 배치 계산): 시험 음절마다 몸통 상자와 노드마다 잉크 영역 */
    work.forEach(function (item) {
      Object.keys(item.probes).forEach(function (key) {
        var probe = item.probes[key];
        var pieces = syllablePieces(probe.text);
        probe.body = glyphBodyRect(probe.glyph);
        Array.prototype.forEach.call(probe.glyph.querySelectorAll("[data-fy-role]"), function (node) {
          var names = pieces ? nodePieces(node, pieces) : [];
          if (names.length) {
            var role = node.getAttribute("data-fy-role");
            /* 머리 음절은 자르지 않은 표준 잉크 상자도 — 기본 머리 맞춤(fitHeadSyllables)이 두 묶음을 그 상자로 옮긴다 */
            var paintNode = item.meta.face === "device" || (item.meta.face === "mixed" && item.hasDeviceTarget);
            probe.nodes.push({ role: role, names: names, pos: node.getAttribute("data-fy-pos"),
              region: probeRegion(node, item.reference, item.meta.face === "device", false, true),
              open: role === "head" ? probeRegion(node, item.reference, item.meta.face === "device", true, true) : null,
              paint: paintNode ? squarePaint(node, item.meta, item.reference, item.host.ownerDocument) : null });
          }
        });
      });
    });
    /* 시험 음절을 빼고 나누기 표시를 되돌린다 */
    work.forEach(function (item) {
      removeFitProbes(item);
      ["data-fy-vowel-depth", "data-fy-coda-depth"].forEach(function (name, index) {
        if (item.saved[index] === null) {
          item.host.removeAttribute(name);
        } else {
          item.host.setAttribute(name, item.saved[index]);
        }
      });
      var observer = item.state.observer;
      if (observer) {
        observer.takeRecords();
        if (item.pending.length) {
          later(function () { handleHostMutations(item.host, item.pending, observer); });
        }
      }
    });
    /* 맞추기: 노드마다 — 기본 나누기에서도 같은 자리(slot)에 그린 조각은 그 자리의 CSS가 이미 기본이라(나누기 조건 규칙 포함) 그대로.
     * 글꼴 CSS·다듬기·작업실·페이지가 그 노드의 자리(slot·부모·역할 단계의 top·left·size·scale)를 밝히지 않았으면 기준 틀에서 기본
     * 나누기 자리로 — 실제 노드의 자모·문맥 보정은 그 위에 걸린다. 밝혔으면 그 자리 그대로(CSS가 이긴다), 합친 노드는 조각만 제 상자
     * 안에서 기본 나누기 비례로 */
    work.forEach(function (item) {
      var doc = item.host.ownerDocument;
      var fitted = [];
      item.glyphs.forEach(function (entry) {
        var reference = squareReference(item, entry);
        var frame = item.frames ? squareProbeOf({ probes: item.frames }, entry.text, item.depth, "frame") : null;
        entry.nodes.forEach(function (target) {
          var node = target.node;
          var single = target.names.length === 1;
          var head = node.getAttribute("data-fy-role") === "head";
          if (single && reference.pos[target.names[0]] === node.getAttribute("data-fy-pos")) {
            return;
          }
          var ems = null;
          if (!target.declared) {
            var toEm = frame && frame.frames && frame.body ? frame.frames[node.getAttribute("data-fy-role")] : null;
            ems = toEm ? target.names.map(function (name) { return reference[name] ? toEm(fromBody(reference[name], frame.body)) : null; }) : null;
          } else if (!single && !head) {
            ems = relativeEms(target.names.map(function (name) { return reference[name]; }), target.box);
          }
          if (!ems || ems.some(function (em) { return !em; })) {
            return;
          }
          var fitBoxes = !target.declared && SQUARE_FIT_BOXES ? { from: target.box.slice(0, 4), to: unionBox(ems) } : null;
          var remember = function () {
            if (fitBoxes) {
              SQUARE_FIT_BOXES.set(node, fitBoxes);
            } else if (SQUARE_FIT_BOXES) {
              SQUARE_FIT_BOXES.delete(node);
            }
          };
          if (target.device) {
            var kind = appliedDesign(item.meta) ? fitSquareDesign(node, target, ems, item.meta, item.reference, doc) :
              fitSquareDevice(node, target, entry, ems, reference, item.meta, item.reference, doc) ? "device" : "";
            if (kind) {
              SQUARE_FITTED.set(node, kind);
              remember();
              fitted.push(node);
            }
            return;
          }
          var groups = squareSpanGroups(node, target.names, entry.pieces);
          var whole = target.names.length === 2 && !head;
          if (!groups && whole) {
            /* 그림 한 장으로 그린 통짜(그림 세트의 ㅘ·ㄺ 칸 — 통짜를 고른 뜻이 그 그림이다)는 가르지 않고 두 조각 자리의 합 상자에 맞춘다 */
            var all = node.querySelectorAll('[part="element"]');
            groups = all.length ? [all] : null;
            ems = [[Math.min(ems[0][0], ems[1][0]), Math.min(ems[0][1], ems[1][1]), Math.max(ems[0][2], ems[1][2]), Math.max(ems[0][3], ems[1][3])]];
            whole = false;
          }
          var units = squareFrame(target.box, ems, target.seen);
          var placed = ems.map(function (value) { return emUnits(value, units, target.seen); });
          if (!groups || placed.some(function (unit) { return !unit; })) {
            return;
          }
          var lead = whole ? JAMO_TO_COMPAT[target.names[0] === "V1" ? entry.pieces.vowelParts[0] : entry.pieces.tailParts[0]] : null;
          writableStrokeInfo(node).box = units;
          fitPartTargets(node, units, target.seen, placed, groups, whole ? wholeLineSplit(node, node.getAttribute("data-jamo"), lead) : null);
          if (item.meta.face === "mixed" && node.getAttribute("data-fy-node-face") === "mixed" && node.querySelector(':scope > [part="leaf"]')) {
            var leafDesign = appliedDesign(item.meta);
            var leafMap = leafDesign ? squareLeafMap(node, node.getAttribute("data-jamo"), leafDesign, item.meta, item.reference, target.names, ems) : null;
            if (leafMap && SQUARE_LEAF_MAPS) {
              SQUARE_LEAF_MAPS.set(node, leafMap);
              applySquareLeafMap(node);
            }
          }
          SQUARE_FITTED.set(node, "element");
          remember();
          fitted.push(node);
        });
      });
      /* 이번에 옮기지 않은, 전에 옮긴 노드는 처음 자리로 */
      Array.prototype.forEach.call(item.root.querySelectorAll("[data-fy-role]"), function (node) {
        if (SQUARE_FITTED.has(node) && fitted.indexOf(node) < 0) {
          restoreSquareNode(node, item.meta, item.reference, doc);
        }
      });
      if (fitted.length) {
        SQUARE_HOSTS.add(item.host);
      } else {
        SQUARE_HOSTS.delete(item.host);
      }
    });
  }


  /* ── §13 노드 측정 공통 ── 시험 음절 고요하게(quietProbe), 화면 영역(probeRegion·nodeScreen·insetClip), 단위 범위 옮기기, 그려지지 않은 바탕 요소의 미룬 맞춤(deferHost) */
  /* 머리 음절과 네모꼴 나누기의 시험 음절은 같은 문서와 관리 root에서 잰다. 원래 그리던 문맥은 예외가 나도 돌려놓는다. */
  function insertFitProbes(item, entries, add) {
    var outerDocument = renderDocument;
    var outerSprite = renderSpriteMaterial;
    renderDocument = item.host.ownerDocument;
    renderSpriteMaterial = false;
    try {
      entries.forEach(add);
    } finally {
      renderDocument = outerDocument;
      renderSpriteMaterial = outerSprite;
    }
  }

  function appendFitProbe(item, text, depth, neutral) {
    var glyph = renderHangulGlyph(modelGlyph(text, glyphDepth(depth)), 0);
    glyph.setAttribute("data-fy-probe", "");
    quietProbe(glyph);
    glyph.style.setProperty("position", "absolute", "important");
    glyph.style.setProperty("inset-inline-start", "0");
    glyph.style.setProperty("inset-block-start", "0");
    glyph.style.setProperty("visibility", "hidden", "important");
    glyph.style.setProperty("pointer-events", "none");
    Array.prototype.forEach.call(glyph.querySelectorAll('[part~="glyph-body"], [part~="jamo"]'), function (node) {
      quietProbe(node);
      var box = node.getAttribute("part") === "glyph-body" ? null : item.reference[node.getAttribute("data-jamo")];
      if (box) {
        if (item.meta.face === "mixed") {
          node.setAttribute("data-fy-node-face", "element");
        }
        if (neutral) { neutral.forEach(function (name) { node.style.setProperty(name, "initial"); }); }
        node.style.setProperty("--fy-face-width", round4(box[4]) + "em");
        var hoek = renderDocument.createElement("span");
        hoek.setAttribute("part", "hoek");
        node.appendChild(hoek);
      }
    });
    item.root.appendChild(glyph);
    return glyph;
  }

  /* 열쇠는 한글 음절이나 그 음절로 시작하는 문자열이라 붙인 차례대로 나온다. 뒤에서부터 빼야 남은 형제의 순번이
   * 바뀌지 않는다. :nth-child()로 글자 안을 꾸미는 규칙이 있으면 앞에서 뺄 때 본문까지 스타일을 다시 계산할 수 있다. */
  function removeFitProbes(item) {
    Object.keys(item.probes).reverse().forEach(function (key) {
      var probe = item.probes[key];
      if (probe.glyph.parentNode) { probe.glyph.parentNode.removeChild(probe.glyph); }
      probe.glyph = null;
    });
  }

  /* 시험 음절 노드의 움직임·변주(페이지 레벨 translate·rotate·scale)와 음절·몸통 변환을 끈다 — 자모 노드의 자리(slot 변환)만 잰다 */
  function quietProbe(node) {
    ["animation", "transition", "translate", "rotate", "scale"].forEach(function (name) {
      node.style.setProperty(name, "none", "important");
    });
    if (!/(^| )jamo( |$)/.test(node.getAttribute("part") || "")) {
      node.style.setProperty("transform", "none", "important");
    }
  }

  /* 자모 노드 하나의 잉크 영역(화면 좌표): 표준 잉크 상자(em)를 획 묶음 자리 자르기(inset)로 자르고 노드 상자에서 화면으로 옮긴다 */
  function probeRegion(node, reference, device, open, straight) {
    var box = reference[node.getAttribute("data-jamo")];
    var hoek = node.querySelector(':scope > [part="hoek"]');
    var style = box && hoek ? computedStyleFor(node) : null;
    var width = node.offsetWidth;
    var height = node.offsetHeight;
    var size = style ? parseFloat(style.fontSize) : NaN;
    var rect = style ? node.getBoundingClientRect() : null;
    if (!rect || !(width > 0 && height > 0 && size > 0 && rect.width > 0 && rect.height > 0)) {
      return null;
    }
    /* 자리 자르기: 원소·그림 재료는 획 묶음(hoek)이, 기기 글꼴은 노드가(빛 칠이면 ::before가) 받는다 */
    var clip = open ? [-Infinity, -Infinity, Infinity, Infinity] :
      insetClip(device ? deviceClipStyle(node, style) : computedStyleFor(hoek), width, height);
    var local = [Math.max(box[0] * size, clip[0]), Math.max(box[1] * size, clip[1]),
      Math.min(box[2] * size, clip[2]), Math.min(box[3] * size, clip[3])];
    if (!(local[2] > local[0] && local[3] > local[1])) {
      return null;
    }
    return nodeScreen(style, width, height, rect, straight).to(local);
  }

  /* 노드 상자(px)를 화면에 놓는 변환 — 노드 변환(slot 배율·기울기, 원점 transform-origin)으로 영역의 네 모서리를 옮긴 상자를, 노드
   * 상자를 같은 변환으로 옮긴 상자가 화면 상자(rect)에 오도록 맞춘다(조상의 배율도 여기서 들어간다). straight면 노드 변환의 돌림·기울임을
   * 빼고 축 배율만 쓴다(네모꼴 나누기 맞춤 — 말랑의 자모 기울기 --fy-jamo-rotate는 그 노드에 CSS가 다시 건다. 기울인 상자의 화면 상자를
   * 거쳐 재면 자리가 부푼다). to: 노드 px 영역 → 화면, from: 화면 영역 → 노드 px */
  function nodeScreen(style, width, height, rect, straight) {
    var m = /matrix\(([^)]+)\)/.exec(style.transform || "");
    m = m ? m[1].split(",").map(Number) : [1, 0, 0, 1, 0, 0];
    var origin = String(style.transformOrigin || "").split(/\s+/).map(parseFloat);
    var ox = origin[0] || 0;
    var oy = origin[1] || 0;
    var linear = straight ? [(m[0] < 0 ? -1 : 1) * Math.sqrt(m[0] * m[0] + m[1] * m[1]), 0, 0,
      (m[3] < 0 ? -1 : 1) * Math.sqrt(m[2] * m[2] + m[3] * m[3])] : m;
    /* 네 꼭짓점의 최소·최대를 바로 모은다. 기울기와 반전이 있어도 모서리의 순서를 가정하지 않는다. */
    var span = function (t, l, top, r, b) {
      var left = Infinity, right = -Infinity, high = Infinity, low = -Infinity;
      for (var i = 0; i < 4; i += 1) {
        var x = (i % 2 ? r : l) - ox;
        var y = (i < 2 ? top : b) - oy;
        var u = t[0] * x + t[2] * y;
        var v = t[1] * x + t[3] * y;
        left = Math.min(left, u);
        right = Math.max(right, u);
        high = Math.min(high, v);
        low = Math.max(low, v);
      }
      return [left, high, right, low];
    };
    var frame = span(m, 0, 0, width, height);
    var sx = rect.width / (frame[2] - frame[0] || 1);
    var sy = rect.height / (frame[3] - frame[1] || 1);
    var det = linear[0] * linear[3] - linear[1] * linear[2];
    return {
      to: function (local) {
        var ink = span(linear, local[0], local[1], local[2], local[3]);
        return [rect.left + (ink[0] - frame[0]) * sx, rect.top + (ink[1] - frame[1]) * sy,
          rect.left + (ink[2] - frame[0]) * sx, rect.top + (ink[3] - frame[1]) * sy];
      },
      from: function (region) {
        if (!(Math.abs(det) > 1e-9)) {
          return null;
        }
        var left = Infinity, right = -Infinity, high = Infinity, low = -Infinity;
        for (var i = 0; i < 4; i += 1) {
          var tx = (region[i % 2 ? 2 : 0] - rect.left) / sx + frame[0];
          var ty = (region[i < 2 ? 1 : 3] - rect.top) / sy + frame[1];
          var x = (linear[3] * tx - linear[2] * ty) / det + ox;
          var y = (-linear[1] * tx + linear[0] * ty) / det + oy;
          left = Math.min(left, x);
          right = Math.max(right, x);
          high = Math.min(high, y);
          low = Math.max(low, y);
        }
        return [left, high, right, low];
      }
    };
  }

  function deviceClipStyle(node, style) {
    var own = String(style.clipPath || style.webkitClipPath || "none").trim();
    if (own !== "none" || typeof getComputedStyle !== "function") {
      return style;
    }
    var view = node.ownerDocument && node.ownerDocument.defaultView;
    return (view && view.getComputedStyle ? view.getComputedStyle(node, "::before") : getComputedStyle(node, "::before")) || style;
  }

  /* 계산된 clip-path가 inset(위 오른 아래 왼 [round …])이면 노드 상자(px) 안의 [왼, 위, 오른, 아래], 아니면 자르지 않음 —
   * 다른 모양(polygon 같은)은 자르지 않은 영역으로 잰다 */
  function insetClip(style, width, height) {
    var open = [-Infinity, -Infinity, Infinity, Infinity];
    var match = style ? /^inset\(([^()]*)\)$/.exec(String(style.clipPath || style.webkitClipPath || "").trim()) : null;
    var values = match ? match[1].split(/\s+round\s+/)[0].trim().split(/\s+/) : [];
    if (!values.length || values.length > 4) {
      return open;
    }
    var side = [values[0], values[1] || values[0], values[2] || values[0], values[3] || values[1] || values[0]];
    var length = function (token, size) {
      return /^-?[\d.]+(?:e-?\d+)?(?:px)?$/i.test(token) ? parseFloat(token) :
        /^-?[\d.]+(?:e-?\d+)?%$/i.test(token) ? parseFloat(token) / 100 * size : NaN;
    };
    var top = length(side[0], height);
    var right = length(side[1], width);
    var bottom = length(side[2], height);
    var left = length(side[3], width);
    return [top, right, bottom, left].some(isNaN) ? open : [left, top, width - right, height - bottom];
  }

  /* 두 영역(화면)의 합집합을 머리 상자 box(em)로 옮긴 영역을 획 중심선의 단위 좌표(elementAxes의 0–1, 실제 획 굵기 stroke =
   * [가로, 세로] em로 줄인 상자)로 — 묶음마다 [x0, y0, x1, y1]. 단위 0–1의 잉크가 그 영역을 채운다. 획 굵기보다 얇은 축은 가운데 한 줄 */
  function headTargets(regions, box, stroke) {
    var union = [Math.min(regions[0][0], regions[1][0]), Math.min(regions[0][1], regions[1][1]),
      Math.max(regions[0][2], regions[1][2]), Math.max(regions[0][3], regions[1][3])];
    var width = box[2] - box[0] - stroke[0];
    var height = box[3] - box[1] - stroke[1];
    if (!(union[2] > union[0] && union[3] > union[1] && width > 0 && height > 0)) {
      return null;
    }
    var x = function (v) { return (v - union[0]) / (union[2] - union[0]) * (box[2] - box[0]); };
    var y = function (v) { return (v - union[1]) / (union[3] - union[1]) * (box[3] - box[1]); };
    return regions.map(function (region) {
      var unit = [x(region[0]) / width, y(region[1]) / height, (x(region[2]) - stroke[0]) / width, (y(region[3]) - stroke[1]) / height];
      if (unit[2] < unit[0]) { unit[0] = unit[2] = (unit[0] + unit[2]) / 2; }
      if (unit[3] < unit[1]) { unit[1] = unit[3] = (unit[1] + unit[3]) / 2; }
      return unit;
    });
  }

  /* 노드에서 보이는 획 굵기(노드 em, [가로, 세로]) — 굵기 보정과 같다: 바탕 요소에서 굳힌 --fy-el-w를 노드 변환이 그 방향으로
   * 늘인 배율로 나눈다. 읽을 수 없으면 기준 굵기 */
  function nodeStroke(style, fallback) {
    var m = strokeMatrix(style ? style.transform || "" : "");
    var w = style ? (parseFloat(style.getPropertyValue("--fy-el-w")) + elementPlus(style)) / (parseFloat(style.fontSize) || 1) : NaN;
    var sx = Math.sqrt(m[0] * m[0] + m[1] * m[1]) || 1;
    var sy = Math.sqrt(m[2] * m[2] + m[3] * m[3]) || 1;
    return w > 0 ? [w / sx, w / sy] : [fallback, fallback];
  }

  /* 단위 좌표 묶음(마디·원·그림 상자)의 범위 [x0, y0, x1, y1] */
  function unitsExtent(units) {
    var extent = [Infinity, Infinity, -Infinity, -Infinity];
    for (var i = 0; i < units.length; i += 1) {
      var unit = units[i];
      if (!unit) { continue; }
      var a = unit.ring || unit.box || unit.line;
      var x = unit.ring ? a[0] - a[2] : a[0];
      var y = unit.ring ? a[1] - a[3] : a[1];
      var x2 = unit.ring ? a[0] + a[2] : a[2];
      var y2 = unit.ring ? a[1] + a[3] : a[3];
      extent[0] = Math.min(extent[0], x, x2);
      extent[1] = Math.min(extent[1], y, y2);
      extent[2] = Math.max(extent[2], x, x2);
      extent[3] = Math.max(extent[3], y, y2);
    }
    return extent[2] >= extent[0] ? extent : null;
  }

  /* 단위 하나를 범위 from에서 to로 축마다 옮긴다(범위가 한 줄이면 to의 가운데) — 원의 반지름은 축 배율만큼, 마디 끝 늘이기는 그대로 */
  function remapUnit(unit, from, to) {
    var width = from[2] - from[0], height = from[3] - from[1];
    var sx = width > 1e-6 ? (to[2] - to[0]) / width : 0;
    var sy = height > 1e-6 ? (to[3] - to[1]) / height : 0;
    var a = unit.ring || unit.box || unit.line;
    var x = width > 1e-6 ? to[0] + (a[0] - from[0]) * sx : (to[0] + to[2]) / 2;
    var y = height > 1e-6 ? to[1] + (a[1] - from[1]) * sy : (to[1] + to[3]) / 2;
    if (unit.ring) { return { ring: [x, y, a[2] * sx, a[3] * sy] }; }
    var x2 = width > 1e-6 ? to[0] + (a[2] - from[0]) * sx : x;
    var y2 = height > 1e-6 ? to[1] + (a[3] - from[1]) * sy : y;
    return unit.box ? { box: [x, y, x2, y2] } : { line: [x, y, x2, y2, a[4], a[5]] };
  }

  /* 그려지지 않은 바탕 요소(첫 음절 상자에 화면 상자가 없다 — display: none 안). 상자를 잴 수 없는 환경이면 그려졌다고 본다 */
  function unrenderedHost(host) {
    var root = getManagedRoot(host);
    var glyph = root && typeof root.querySelector === "function" ? root.querySelector('[part~="glyph"]') : null;
    return Boolean(glyph) && typeof glyph.getClientRects === "function" && glyph.getClientRects().length === 0;
  }

  /* 미룬 맞춤: 그려지지 않은 바탕 요소는 첫 음절 상자를 ResizeObserver로 지켜보다가 상자가 생기면 머리 재귀·굵기 보정을 다시 하고
   * font-kku:render(restyle)를 낸다. ResizeObserver가 없으면 예전처럼(굵기 배율 1, 머리는 뼈대 쌓기) 남는다. */
  var DEFERRED_TARGETS = typeof WeakMap === "function" ? new WeakMap() : null;
  /* 위 상자의 약한 참조 — 버린 마지막 묶음을 이 목록이 붙들지 않는다 */
  var DEFERRED_REFS = new Set();
  var DEFERRED_BY_HOST = typeof WeakMap === "function" ? new WeakMap() : null;
  var DEFER_OBSERVERS = typeof WeakMap === "function" ? new WeakMap() : null;
  /* 바탕 요소째 떨어진 미룬 상자. 다시 붙어 보이면 맞추고, 버리면 함께 수집된다(parkDeferred) */
  var DEFERRED_PARKED = typeof WeakMap === "function" ? new WeakMap() : null;

  function sweepDeferred() {
    /* 다시 그려졌거나 문서에서 빠진 바탕 요소의 옛 음절 상자는 놓는다. 꾸밈 바탕 요소째 떨어진 상자는 다시 붙을 수 있어 옮겨 지켜본다 */
    DEFERRED_REFS.forEach(function (ref) {
      var node = ref.deref();
      var entry = node && DEFERRED_TARGETS.get(node);
      if (!entry) {
        DEFERRED_REFS.delete(ref);
      } else if (!node.isConnected) {
        DEFERRED_REFS.delete(ref);
        entry.observer.unobserve(node);
        DEFERRED_TARGETS.delete(node);
        parkDeferred(node, entry.host);
      }
    });
  }

  function deferHost(host, batch) {
    var doc = host.ownerDocument;
    var view = doc && doc.defaultView;
    var Observer = view && view.ResizeObserver;
    var root = getManagedRoot(host);
    var target = root ? root.querySelector('[part~="glyph"]') : null;
    if (typeof Observer !== "function" || !DEFERRED_TARGETS || !DEFERRED_BY_HOST || !DEFER_OBSERVERS || !DEFERRED_PARKED || !target) {
      return;
    }
    /* 첫 보류 때만 이전 목록을 정리한다. 숨긴 바탕 요소 N개를 맞출 때 같은 목록을 N번 읽지 않는다.
     * 맞춤 단계·예외 뒤 재시도마다 새 묶음이므로 다시 들어온 호출이나 다른 문서의 일을 건너뛰지 않는다. */
    if (!batch.swept) {
      sweepDeferred();
      batch.swept = true;
    }
    /* 같은 iframe이 새 문서를 열어도 defaultView(WindowProxy)는 그대로다.
     * 이전 문서의 관찰자는 새 글자의 크기를 받지 못하므로 문서별로 둔다. */
    var observer = DEFER_OBSERVERS.get(doc);
    var active = DEFERRED_TARGETS.get(target);
    var parked = DEFERRED_PARKED.get(target);
    if ((active && active.observer !== observer) || (parked && parked.doc !== doc)) {
      clearDeferredHost(host);
    } else if (DEFERRED_BY_HOST.get(host) === target && (active || parked)) {
      return;
    }
    if (!observer) {
      observer = new Observer(resumeDeferred);
      DEFER_OBSERVERS.set(doc, observer);
    }
    /* 관찰을 시작하지 못하면 tryFit에서 다시 시도할 수 있게 등록도 미룬다. */
    observer.observe(target);
    var ref = makeRef(target);
    DEFERRED_BY_HOST.set(host, target);
    DEFERRED_TARGETS.set(target, { host: host, observer: observer, ref: ref });
    DEFERRED_REFS.add(ref);
  }

  /* 떨어진 상자를 문서마다 하나인 관찰자에 두면 Firefox에서 버린 바탕 요소가 끝까지 남는다(관찰자가 대상을 강하게 잡는다). 상자마다 제 관찰자를
   * 두면 그 관찰자는 상자를 열쇠로 한 WeakMap에서만 닿으므로 상자와 함께 수집된다.
   * 꾸밈만 — <font-kku>는 connectedCallback → 연결 확인이 다시 맞추거나 다시 건다 */
  function parkDeferred(target, host) {
    var state = STATE.get(host);
    var doc = target.ownerDocument;
    var view = doc && doc.defaultView;
    if (state && state.hostMode === "decorator" && DEFERRED_BY_HOST.get(host) === target && host.contains(target) &&
        view && typeof view.ResizeObserver === "function") {
      var observer = new view.ResizeObserver(resumeParked);
      observer.observe(target);
      DEFERRED_PARKED.set(target, { host: host, observer: observer, doc: doc });
    } else if (DEFERRED_BY_HOST.get(host) === target) {
      /* 전용 태그는 다시 붙을 때 스스로 맞춘다. 해제한 관찰에서 뒤늦게 크기 알림을 만들지 않는다. */
      DEFERRED_BY_HOST.delete(host);
    }
  }

  /* 관찰자가 상자마다라 알림도 따로 온다. 첫 알림에서 지금 상자가 생긴 떨어졌던 상자를 모두 모아 한 묶음으로 맞춘다 — 따로 맞추면 맞추기마다
   * 배치를 다시 해 Firefox에서 바탕 요소 40개에 약 2초가 걸렸다. 뒤따르는 알림의 상자는 이미 맞췄다 */
  function resumeParked(entries) {
    if (!DEFERRED_PARKED.has(entries[0].target)) {
      return;
    }
    var boxes = [];
    forEachRegistered(function (host) {
      var target = DEFERRED_BY_HOST.get(host);
      var rect = target && DEFERRED_PARKED.has(target) && target.isConnected ? target.getBoundingClientRect() : null;
      if (rect && (rect.width || rect.height)) {
        boxes.push({ target: target, contentRect: rect });
      }
    });
    resumeDeferred(boxes.length ? boxes : entries);
  }

  function resumeDeferred(entries) {
    var ready = new Set();
    entries.forEach(function (entry) {
      var target = entry.target;
      var deferred = DEFERRED_TARGETS.get(target) || DEFERRED_PARKED.get(target);
      var rect = entry.contentRect;
      if (!deferred || !rect || (!rect.width && !rect.height)) {
        return;
      }
      deferred.observer.unobserve(target);
      if (deferred.ref) { DEFERRED_REFS.delete(deferred.ref); }
      DEFERRED_TARGETS.delete(target);
      DEFERRED_PARKED.delete(target);
      var host = deferred.host;
      if (DEFERRED_BY_HOST.get(host) === target) {
        DEFERRED_BY_HOST.delete(host);
      }
      if (STATE.get(host) && host.isConnected && host.contains(target)) {
        ready.add(host);
      }
    });
    if (ready.size) {
      var failures = [];
      var hosts = Array.from(ready);
      runFits("resume", hosts, failures);
      tryEach(hosts, function (host) {
        dispatchRender(host, "restyle");
      }, failures);
      throwFailures(failures);
    }
  }

  /* 코어 CSS를 받거나 페이지가 숨긴 글을 보여 주고 바로 refreshAll을 부르면 크기 알림보다 먼저 같은
   * 머리와 획을 맞춘다. 쓰기 전에 이미 보이는 대상을 모아 둔다. 아직 숨긴 글과 빈 상자는 계속 기다린다. */
  function visibleDeferred(hosts, failures) {
    var ready = [];
    if (!DEFERRED_BY_HOST) { return ready; }
    hosts.forEach(function (host) {
      var target = DEFERRED_BY_HOST.get(host);
      if (!target || !host.contains(target)) { return; }
      var rect = tryStep(function () { return target.getBoundingClientRect(); }, failures);
      if (rect && (rect.width || rect.height)) { ready.push([host, target]); }
    });
    return ready;
  }

  /* 새 렌더나 미룬 맞춤이 끝난 경우 이전 트리의 관찰을 즉시 취소한다. */
  function clearDeferredHost(host) {
    if (!DEFERRED_BY_HOST || !DEFERRED_TARGETS || !DEFERRED_PARKED) {
      return;
    }
    var target = DEFERRED_BY_HOST.get(host);
    if (!target) {
      return;
    }
    DEFERRED_BY_HOST.delete(host);
    var active = DEFERRED_TARGETS.get(target);
    if (active) {
      active.observer.unobserve(target);
      DEFERRED_REFS.delete(active.ref);
      DEFERRED_TARGETS.delete(target);
    }
    var parked = DEFERRED_PARKED.get(target);
    if (parked) {
      parked.observer.unobserve(target);
      DEFERRED_PARKED.delete(target);
    }
  }

  /* 지금 하던 일을 마친 뒤(마이크로태스크) */
  function later(callback) {
    if (typeof queueMicrotask === "function") {
      queueMicrotask(callback);
    } else if (typeof Promise === "function") {
      Promise.resolve().then(callback);
    } else {
      setTimeout(callback, 0);
    }
  }

  function round4(value) {
    return Math.round(value * 10000) / 10000;
  }


  /* ── §14 바탕 요소 스타일 읽기 ── 디자인·재료·배치·짓는 방식 토큰과 진단(readHostDesign·readHostStyle) — 페이지 > 글꼴 > 기본값 */
  /* 페이지 > 글꼴 > 기본값, 같은 수준에서는 디자인이 낱 설정을 이긴다. 배치는 재료와 독립으로 고르고, 디자인에서 생략하면
   * 낮은 수준의 배치를 물려받는다. legacy는 디자인만 끊는다 — 문맥 배치는 --fy-layout: square-context-v1로 고른다. */
  function readDesignToken(style) {
    return optionChoice(style, "design");
  }

  /* 재료(그리는 길)마다 받는 것 — 정본 spec/materials.json(PLAN-SIMPLIFY-001 R1c). 칸은 yes(받는다) · no(못 받는다 — 진단
   * MATERIAL_REFUSALS나 되돌린 값을 남긴다) · silent(못 받는데 진단이 없다) · font-design(글꼴 글자 디자인일 때만) · base-only(글꼴의
   * 기본 나누기일 때만) · wait(아직 모른다 — 적용하지 않고 진단도 없다). 못 받는 것을 고르면 지금 설정으로 그리고 까닭을 남긴다 */
  /* BEGIN GENERATED materials: scripts/build_materials.js from spec/materials.json — do not edit by hand. */
  var MATERIAL_CAPS = {
    "element": {"shape":"yes","face":"yes","design":"yes","splits":"yes","pieces":"yes","glyphs":"yes","strokes":"no"},
    "svg": {"shape":"yes","face":"yes","design":"yes","splits":"yes","pieces":"yes","glyphs":"yes","strokes":"no"},
    "device": {"shape":"yes","face":"yes","design":"yes","splits":"yes","pieces":"font-design","glyphs":"yes","strokes":"no"},
    "mixed": {"shape":"yes","face":"yes","design":"yes","splits":"yes","pieces":"yes","glyphs":"yes","strokes":"no"},
    "plain": {"shape":"no","face":"no","design":"no","splits":"base-only","pieces":"no","glyphs":"no","strokes":"no"},
    "sprite": {"shape":"no","face":"no","design":"no","splits":"no","pieces":"no","glyphs":"no","strokes":"no"},
    "vector": {"shape":"no","face":"no","design":"no","splits":"no","pieces":"no","glyphs":"no","strokes":"yes"},
    "unloaded": {"shape":"wait","face":"wait","design":"wait","splits":"wait","pieces":"wait","glyphs":"wait","strokes":"no"}
  };
  var MATERIAL_REFUSALS = {"shape":"LAYOUT_UNSUPPORTED_FONT","face":"FACE_UNSUPPORTED_FONT","design":"DESIGN_UNSUPPORTED_FONT","splits":"COMPOSITION_SPLIT_UNSUPPORTED","pieces":"COMPOSITION_UNSUPPORTED","glyphs":"GLYPH_UNSUPPORTED_FONT"};
  var MATERIAL_WEIGHTS = {"element":["--fy-element-width","--fy-element-weight"],"svg":["--fy-element-width","--fy-element-weight"],"device":["--fy-weight","--fy-stroke"],"mixed":["--fy-element-width","--fy-element-weight","--fy-weight","--fy-stroke"],"plain":["--fy-weight","--fy-stroke"],"sprite":[],"vector":["--fy-vector-stroke"],"unloaded":null};
  /* END GENERATED materials */

  /* 이 바탕 요소를 그리는 길. vectorSet은 걸린 벡터 자소 세트(vectorSetFor) — 없으면 null. 글꼴 CSS가 닿기 전(--fy-font-id 없음)에는
   * 재료를 모른다(unloaded) — 맞춤 없이 그리되 능력표의 칸은 wait라 진단을 남기지 않는다. 받는 동안 "이 글꼴은 못 받는다"가 잠깐
   * 붙었다 떨어지던 것을 없앤다(받지 못한 글꼴은 font-kku:loaderror와 fontInfo().loaded가 알린다) */
  function drawnMaterial(meta, vectorSet) {
    if (vectorSet) {
      return "vector";
    }
    if (meta.material === "sprite") {
      return "sprite";
    }
    if (meta.material === "system" && meta.inkBoxes && meta.face) {
      return meta.face;
    }
    return meta.id ? "plain" : "unloaded";
  }

  /* 지금 그린 획에 듣는 페이지 굵기 변수(정본 spec/materials.json의 weights). 표는 재료가 받는 것이라, 표의 변수도 듣지 않는 두 경우를
   * 뺀다 — 채워 그린 그림(data-fill, 획이 없다)과 디자인이 굵기를 정한 글꼴 글자. 혼합 디자인은 자모마다 재료가 달라 그린 것으로 가른다.
   * 자모가 없는 글(영문)은 가를 것이 없어 재료의 표 그대로다. 재료를 모르는 동안은 null */
  function weightVariables(host, meta, vectorSet) {
    var material = drawnMaterial(meta, vectorSet);
    var names = MATERIAL_WEIGHTS[material];
    if (!names) {
      return null;
    }
    if (!names.length) { return []; }
    function drawn(selector) {
      return typeof host.querySelector === "function" && Boolean(host.querySelector(selector));
    }
    var mixed = material === "mixed" && drawn("[data-fy-node-face]");
    /* 글꼴의 굵기·테두리만 받는 재료에서 없는 원소 획과 벡터를 찾으면 매번 글 전체를 두 번 훑는다. */
    var needStrokes = names.some(function (key) { return key !== "--fy-weight" && key !== "--fy-stroke"; });
    var strokes = needStrokes && (drawn('[part="element"]:empty, [part="vector"] > :not([data-fill])') ||
      !mixed && !drawn('[part="vector"] > [data-fill]'));
    var glyphs = !mixed || drawn('[data-fy-node-face="device"], [part="leaf"]');
    var design = names.indexOf("--fy-weight") >= 0 && appliedDesign(meta);
    var pinned = design && design.materials.pinned;
    return names.filter(function (name) {
      return name === "--fy-weight" ? glyphs && !pinned : name === "--fy-stroke" ? glyphs : strokes;
    });
  }

  function materialCan(material, capability) {
    return MATERIAL_CAPS[material][capability] === "yes";
  }

  /* 못 받는 것을 골랐을 때 남길 진단 코드 — 칸이 no일 때만이다(wait·silent는 진단이 없다) */
  function materialRefusal(material, capability) {
    return MATERIAL_CAPS[material][capability] === "no" ? MATERIAL_REFUSALS[capability] : "";
  }

  function designTokenValid(token) {
    var name = normalizeJamoSetName(token);
    return name && !own(DESIGN_RESERVED, name) ? name : null;
  }

  function validFaceToken(token) {
    return optionAllows("face", token);
  }

  function readHostDesign(style, meta, implicitFont, jamoSet) {
    var token = readDesignToken(style);
    var pageToken = optionToken(style, "design", "page");
    var fontToken = optionToken(style, "design", "font");
    var pageLayout = optionToken(style, "layout", "page");
    var fontLayout = optionToken(style, "layout", "font");
    var fontDesign = designTokenValid(fontToken) ? DESIGNS[fontToken] : null;
    meta.layoutDesign = token !== "legacy" ? designTokenValid(fontToken) || "" : "";
    meta.layout = own(LAYOUT_PROFILES, fontLayout) ? fontLayout : implicitFont ? LAYOUT_DEFAULT : "";
    if (token !== "legacy" && fontDesign && fontDesign.layout) {
      meta.layout = fontDesign.layout.profile;
      meta.layoutRequested = fontDesign.layout.requested || "";
    }
    if (pageLayout) {
      if (own(LAYOUT_PROFILES, pageLayout)) {
        meta.layout = pageLayout;
        meta.layoutRequested = "";
        meta.layoutDesign = "";
      } else {
        meta.layoutStatus = "LAYOUT_NOT_REGISTERED";
      }
    } else if (fontLayout && !own(LAYOUT_PROFILES, fontLayout) && !(meta.layoutDesign && fontDesign && fontDesign.layout)) {
      meta.layoutStatus = "LAYOUT_NOT_REGISTERED";
    }
    if (token === "legacy") {
      return;
    }
    if (!token) {
      return;
    }
    var name = designTokenValid(token);
    if (!name) {
      meta.designStatus = "DESIGN_TOKEN_INVALID";
      return;
    }
    meta.design = name;
    var design = DESIGNS[name];
    if (!design) {
      meta.designStatus = "DESIGN_NOT_REGISTERED";
      return;
    }
    if (pageToken && design.layout) {
      meta.layout = design.layout.profile;
      meta.layoutRequested = design.layout.requested || "";
      meta.layoutDesign = name;
      meta.layoutStatus = "";
    }
    var pageFace = optionToken(style, "face", "page");
    if (!pageToken && (validFaceToken(pageFace) || jamoSet)) {
      /* 낮은 수준 디자인의 조립식·원본도 끊는다. face만 바꾸면 뒤의 appliedDesign이 다시 디자인으로 그린다. */
      meta.designStatus = "DESIGN_OVERRIDDEN_BY_PAGE";
      return;
    }
    meta.designRevision = design.revision;
    meta.face = design.face;
    meta.faceRequested = "";
    if (pageToken || !pageFace) {
      meta.faceStatus = "";
    }
    if (design.mode === "font") {
      meta.family = designFamily(design.sources[design.defaults.source]);
    }
  }

  /* 디자인을 받지 않는 바탕 요소 — 그림 자소 재료(sprite·vector)이거나 표준 잉크 상자를 밝히지 않은(페이지 --fy-ink-boxes: none으로
   * 끈) 글꼴. 디자인을 고르면 지금 설정으로 그리고 까닭을 DESIGN_UNSUPPORTED_FONT로 남긴다(전에는 말없이 무시했다). 이름 문법이
   * 틀렸으면 그 진단이 먼저고, legacy는 고른 것이 아니다. 이름은 들고 있지 않는다 — 등록·교체가 이 바탕 요소를 바꾸지 못한다. */
  function refuseHostDesign(style, meta, drawn) {
    var token = readDesignToken(style);
    if (token && token !== "legacy") {
      meta.designStatus = designTokenValid(token) ? materialRefusal(drawn, "design") : "DESIGN_TOKEN_INVALID";
    }
  }

  /* 글꼴 소스를 CSS font-family 값으로 — 이름은 따옴표로 감싸고, 기기에 없으면 기본 한글 글꼴로 */
  /* 디자인 소스의 family는 글꼴 이름이다. CSS 일반 글꼴 낱말(sans-serif 등)은 따옴표로 싸면 그 이름의 글꼴을 찾다 기본 글꼴로
   * 떨어지므로 그대로 둔다. */
  var GENERIC_FAMILY = /^(?:serif|sans-serif|monospace|cursive|fantasy|system-ui|ui-serif|ui-sans-serif|ui-monospace|ui-rounded|math|emoji|fangsong)$/;
  function designFamily(source) {
    var family = String(source.family);
    return (GENERIC_FAMILY.test(family) ? family : JSON.stringify(source.family)) + ", " + FACE_DEFAULT_FAMILY;
  }

  /* 그림 자소 칠(ADR-014): "mask"면 자소판을 마스크로, 아니면 그림 그대로("") */
  function spritePaintOf(style) {
    return optionToken(style, "sprite-paint", "font") === "mask" ? "mask" : "";
  }

  /* 굵기 보정 칸을 구운 자소판(--fy-sprite-weights-url)을 바탕 요소와 자모 노드가 그대로 쓰는가. 글꼴 CSS는 이 표시(data-fy-sprite-weights)가 있을
   * 때만 굵은 칸의 행을 고르고, 코어 CSS는 그동안 필터 보정(--fy-*-dilate)을 끈다. 페이지나 작업실이 자소판을 바꿔 끼우면(--fy-sprite-url·--fy-sprite-image)
   * 표시가 없어 6행 자소판 계약과 필터 보정이 그대로다. 그린 뒤의 바꿈은 원문 거울의 transition으로 알아채므로(watchSpriteCells),
   * 그것을 모르는 엔진(Firefox 128, Safari 17까지)에서는 표시하지 않는다. */
  function spriteWeightsOf(style, host) {
    if (host && spritePrinting(host.ownerDocument)) { return ""; }
    var weights = String(style.getPropertyValue("--fy-sprite-weights-url") || "").trim();
    return weights && weights !== "none" && weights === String(style.getPropertyValue("--fy-sprite-url") || "").trim() &&
      !readIdent(style, "--fy-sprite-image") && typeof CSS !== "undefined" && typeof CSS.supports === "function" &&
      CSS.supports("transition-behavior", "allow-discrete") && spriteSheetKept(host, weights) ? "true" : "";
  }

  /* 그려 둔 노드까지 모두 그 자소판을 쓰고, 뒤의 바꿈을 들을 수 있는가. 6행 그림을 노드에만 끼우거나(--fy-sprite-url은 자모 노드에도
   * 걸 수 있다) 페이지가 감시 transition을 끄면(font-kku보다 먼저 밝힌 층의 !important) 굵은 칸의 행이 그림 밖을 가리켜 글자가 빈다.
   * 아직 그리지 않았으면 그린 뒤 칸을 칠할 때 다시 본다(paintSpriteCells). WebKit의 노드 감시는 표시가 있을 때만 걸리므로(코어 CSS)
   * 거울만 본다 */
  function spriteSheetKept(host, sheet) {
    var root = host && getManagedRoot(host);
    if (!root || typeof root.querySelectorAll !== "function") { return true; }
    var view = host.ownerDocument && host.ownerDocument.defaultView;
    var mirror = getSrSourceNode(host);
    var nodes = root.querySelectorAll("[data-sprite-jamo-kind]");
    if (!mirror || !spriteWatched(computedStyleFor(mirror)) ||
      (nodes.length && spriteCellEngine(view) && !spriteWatched((view || window).getComputedStyle(nodes[0], "::after")))) { return false; }
    return Array.prototype.every.call(nodes, function (node) {
      var style = computedStyleFor(node);
      return String(style.getPropertyValue("--fy-sprite-url") || "").trim() === sheet && !readIdent(style, "--fy-sprite-image");
    });
  }

  /* WebKit의 캔버스는 글꼴 줄의 빈 이름("")을 버리고, 남는 이름이 없으면 줄을 거절한다. fonts.check는 지나가므로 앞에 쓴 글꼴이나 처음이면
   * 10px로 재어 맞춤이 10배로 부푼다. CSS는 빈 이름을 없는 글꼴처럼 그리니 캔버스가 받는 없는 이름으로 잰다. 따옴표·쉼표·공백뿐인 값만 묻고,
   * 받는 엔진(Chromium·Firefox)은 그대로다 */
  var CANVAS_FAMILIES = Object.create(null);
  function canvasFamily(doc, family) {
    if (!/^[\s,"']+$/.test(family)) {
      return family;
    }
    if (!(family in CANVAS_FAMILIES)) {
      var canvas = doc.createElement("canvas");
      var context = typeof canvas.getContext === "function" ? canvas.getContext("2d") : null;
      if (!context) {
        return family;
      }
      context.font = "1px serif";
      var mark = context.font;
      context.font = "100px " + family;
      CANVAS_FAMILIES[family] = context.font === mark ? '" "' : family;
    }
    return CANVAS_FAMILIES[family];
  }

  /* 기기 글꼴의 --fy-font-family를 못 읽으면 var()가 계산 때 무효가 되어 font-family는 상속 값이 된다 — 재는 쪽도 그려지는 그 글꼴로. 코어
   * CSS의 그 규칙은 표지 뒤에 걸리므로 표지를 먼저 달고 읽는다. 일반 글꼴로 끝나지 않는 목록(글꼴 규칙이 없는 쪽의 Times)은 CSS가 lang으로
   * 기기 글꼴을 고르지만 lang 없는 캔버스는 다른 글꼴을 고르니 기본 글꼴 목록을 뒤에 잇는다 */
  function readableDeviceFamily(host, style, family) {
    if (fontLineReadable(host.ownerDocument, "100px " + family) && longhandReads(host.ownerDocument, "fontFamily", family)) {
      return canvasFamily(host.ownerDocument, family);
    }
    setDataIfChanged(host, "fyUpgraded", "true");
    var inherited = String(style.fontFamily || "");
    var taken = canvasFamily(host.ownerDocument, inherited);
    return !inherited ? FACE_DEFAULT_FAMILY : taken !== inherited ||
      GENERIC_FAMILY.test(inherited.split(",").pop().trim()) ? taken : inherited + ", " + FACE_DEFAULT_FAMILY;
  }

  function readHostStyle(host, font, implicitFont, jamoSet) {
    var style = computedStyleFor(host);
    ensureShadowProperties(host, style);
    /* page longhand ?? page shorthand ?? font longhand ?? font shorthand ?? 기본값
     * — 페이지가 폰트의 depth를 항상 이긴다(ADR-008 §1 page 레벨). */
    var pageDepth = readDepthLevel(style, PAGE_DEPTH_VARIABLES);
    var fontDepth = readDepthLevel(style, FONT_DEPTH_VARIABLES);
    var contract = parseInt(readIdent(style, "--fy-contract"), 10);
    var meta = {
      id: readIdent(style, "--fy-font-id"),
      contract: isNaN(contract) ? null : contract,
      material: optionToken(style, "material", "font") || "system",
      spriteKinds: "",
      spritePaint: "",
      spriteWeights: "",
      glow: "",
      face: "",
      faceRequested: "",
      faceStatus: "",
      inkBoxes: "",
      family: "",
      cap: "",
      design: "",
      designRevision: "",
      designStatus: "",
      layout: "",
      layoutDesign: "",
      layoutStatus: "",
      layoutRequested: ""
    };
    if (meta.material === "sprite") {
      /* 시트에 칸이 있는 자모 종류. 코어 sprite 재료 규칙이 이 목록으로 게이트해,
       * 칸이 없는 종류(예: 2행 시트의 겹받침)는 원본 글자로 폴백된다. */
      meta.spriteKinds = optionToken(style, "sprite-kinds", "font").split(/\s+/).filter(function (kind) {
        return kind === "consonant" || kind === "vowel" || kind === "coda-cluster";
      }).join(" ");
      /* 마스크 칠: 자소판을 마스크로 쓰고 칠은 CSS(--fy-sprite-fill, 기본 글자 색)로. */
      meta.spritePaint = spritePaintOf(style);
      meta.spriteWeights = spriteWeightsOf(style, host);
    }
    if (meta.material === "system") {
      /* 빛 칠(ADR-021): 기기 글꼴이 빛번짐을 filter로 주면 글자는 ::before가 그리고 slot clip을
       * 받아, 자른 선에서 빛이 끊기지 않는다. 페이지 --fy-glow가 글꼴 값을 이기고 none이면 끈다. */
      var glow = optionChoice(style, "glow");
      meta.glow = glow && glow !== "none" ? "filter" : "";
      /* 기기 글꼴 맞춤(ADR-023): 글꼴이 표준 잉크 상자를 밝히면 어느 기기에서나 맞춘다. 페이지
       * --fy-ink-boxes가 글꼴 값을 이기고 none이면 끈다(기기 글꼴의 조합용 자모를 그대로 그린다). */
      var boxTable = optionChoice(style, "ink-boxes");
      if (inkBoxes(boxTable) && host.isConnected) {
        /* 재료(ADR-024): device — 기기 글꼴의 낱자를 맞춘다, element — 원소(획)를 CSS 상자로 그린다.
         * 페이지 --fy-face가 글꼴 값을 이긴다. */
        var pageFace = optionToken(style, "face", "page");
        var fontFace = optionToken(style, "face", "font");
        var face = validFaceToken(pageFace) ? pageFace : validFaceToken(fontFace) ? fontFace : "device";
        if (pageFace ? !validFaceToken(pageFace) : fontFace && !validFaceToken(fontFace)) {
          meta.faceStatus = "FACE_TOKEN_INVALID";
        }
        meta.face = face === "element" || face === "svg" ? "element" : "device";
        meta.faceRequested = face;
        meta.inkBoxes = boxTable;
        var pageFamily = familyText(String(style.getPropertyValue("--fy-font-family") || ""));
        meta.family = !pageFamily ? FACE_DEFAULT_FAMILY : meta.face === "device" ? readableDeviceFamily(host, style, pageFamily) : pageFamily;
        var cap = optionChoice(style, "element-cap");
        meta.cap = cap === "round" || cap === "butt" ? cap : "square";
        readHostDesign(style, meta, implicitFont, jamoSet);
        /* 빛 칠은 기기 글꼴의 글자를 ::before로 옮기는 장치다. 원소·SVG 재료는 slot clip을 이미 획 묶음이 받고, 꾸밈은
         * 그린 칠(글자 단위 filter)을 쓴다 — 처음 읽을 때는 data-fy-face가 없어 글자 칠 규칙의 빛 변수가 보여도 끈다.
         * 혼합 호스트(mixed)는 기기 글꼴 노드를 포함할 수 있으므로 빛 칠을 유지한다. */
        if (meta.face !== "device" && meta.face !== "mixed") {
          meta.glow = "";
        }
        if (meta.face === "mixed") {
          meta.spritePaint = spritePaintOf(style);
        }
      }
    }
    /* 표준 잉크 상자가 없는 재료(자소판, 맞춤 없는 글자)는 디자인·모양·맞춘 재료를 받지 않는다(MATERIAL_CAPS). 명시한 선택을 말없이
     * 버리지 않는다 */
    var drawn = host.isConnected ? drawnMaterial(meta, null) : "";
    if (drawn && !materialCan(drawn, "design")) {
      refuseHostDesign(style, meta, drawn);
    }
    var unsupportedLayout = drawn && !materialCan(drawn, "shape") ? optionChoice(style, "layout") : "";
    if (unsupportedLayout) {
      meta.layoutStatus = own(LAYOUT_PROFILES, unsupportedLayout) ? materialRefusal(drawn, "shape") : "LAYOUT_NOT_REGISTERED";
    }
    var unsupportedFace = drawn && !materialCan(drawn, "face") ? optionToken(style, "face", "page") : "";
    if (unsupportedFace) {
      meta.faceStatus = validFaceToken(unsupportedFace) ? materialRefusal(drawn, "face") : "FACE_TOKEN_INVALID";
    }
    if (meta.contract !== null && meta.contract > SUPPORTED_FONT_CONTRACT && !CONTRACT_WARNINGS[font]) {
      CONTRACT_WARNINGS[font] = true;
      if (typeof console !== "undefined" && console.warn) {
        console.warn("font-kku: font \"" + font + "\" targets contract " + meta.contract +
          " but this runtime supports " + SUPPORTED_FONT_CONTRACT);
      }
    }
    /* 고정 글꼴 모양(세벌식·직결식)의 음절 나누기(ADR-030 §4): 페이지 깊이 변수 > 고른 모양 위의 보정(글꼴 CSS font-kku.tune 계층의
     * --fy-font-*-depth) > 모양의 기본(프로파일 depth — 모음 낱 + 겹받침 통짜). 바탕 글꼴(sebul)의 기본 나누기는 닿지 않는다 — 코어 CSS가
     * font-kku.shape 계층에서 고정 모양 바탕 요소의 글꼴 깊이 변수를 비운다. 그 규칙이 [data-fy-layout]으로 고르므로, 바탕 요소의 글꼴
     * 모양 표면이 바뀔 때는 먼저 찍고 글꼴 깊이를 다시 읽는다(글꼴 표면 data-fy-font를 찍은 뒤 읽는 것과 같다 — 처음 그릴 때 한 번) */
    var fixed = fixedLayout(meta);
    var shapeSurface = meta.layout && LAYOUT_PROFILES[meta.layout] ? meta.layout : "";
    var stampedSurface = typeof host.getAttribute === "function" ? host.getAttribute("data-fy-layout") || "" : shapeSurface;
    if (stampedSurface !== shapeSurface && (fixed || fixedLayout({ layout: stampedSurface }))) {
      if (shapeSurface) {
        host.setAttribute("data-fy-layout", shapeSurface);
      } else {
        host.removeAttribute("data-fy-layout");
      }
      fontDepth = readDepthLevel(style, FONT_DEPTH_VARIABLES);
    }
    /* 짓는 방식(ADR-034 §3): 페이지(깊이 변수 > --fy-composition) > 디자인 composition > 글꼴(깊이 변수 > --fy-font-composition) >
     * 모양의 기본. 아무 수준도 고르지 않으면 지금의 깊이 차례 그대로다 */
    var pageComposition = readCompositionToken(style, "page");
    var fontComposition = readCompositionToken(style, "font");
    var drawnDesign = meta.design && meta.designRevision && DESIGNS[meta.design] && DESIGNS[meta.design].revision === meta.designRevision ?
      DESIGNS[meta.design] : null;
    var composed = resolveComposition({
      page: { preset: pageComposition.preset, vowel: pageDepth.long.vowel, coda: pageDepth.long.coda, shorthand: pageDepth.shorthand },
      design: drawnDesign ? drawnDesign.composition : null,
      font: { preset: fontComposition.preset, vowel: fontDepth.long.vowel, coda: fontDepth.long.coda, shorthand: fontDepth.shorthand },
      shape: fixed ? fixed.depth : { vowel: DEFAULT_VOWEL_DEPTH, coda: DEFAULT_CODA_DEPTH }
    });
    meta.composition = composed.preset || "";
    meta.compositionPieces = composed.pieces === "none" ? "" : composed.pieces;
    meta.compositionStatus = pageComposition.invalid || fontComposition.invalid ? "COMPOSITION_INVALID" : "";
    /* 표준 잉크 상자가 없는 글자는 나누기 맞춤(fitSquareSplits)이 돌지 않는다. 글꼴의 기본 나누기가 아닌 나누기를 고르면 그 나누기에만
     * 쓰는 자리가 글꼴이 밝히지 않은 한 코어 기본값이므로 까닭을 남긴다(MATERIAL_CAPS의 base-only, 결정 D36). 맞춤을 끈 쪽
     * (--fy-split-fit: none)은 청한 대로라 남기지 않는다 — 제 자리를 다 밝힌 글꼴은 --fy-font-split-fit: none으로 그렇게 말한다. 글꼴 CSS가
     * 아직 닿지 않은 바탕 요소는 견줄 기본 나누기를 모른다 — 그때의 재료는 unloaded라 칸이 wait다 */
    var splitBase = drawn && MATERIAL_CAPS[drawn].splits === "base-only" && squareFitOn(style) ? squareBaseDepth(style) : null;
    /* 자소판·벡터 자소에서 고른 머리 음절 나누기(compositionStatusFor가 글을 보고 남긴다) */
    var headless = drawn && MATERIAL_CAPS[drawn].splits === "no" && !fixed && composed.vowel === "syllable" && squareBaseDepth(style).vowel !== "syllable";
    meta.splitStatus = headless || (splitBase && (splitBase.vowel !== composed.vowel || splitBase.coda !== composed.coda)) ? MATERIAL_REFUSALS.splits : "";
    return {
      expressionMode: normalizeExpressionMode(readWord(style, HOST_OPTIONS["expression-mode"].font)),
      depthOptions: { vowel: composed.vowel, coda: composed.coda },
      fontMeta: meta,
      /* 나무마다 넣기 직전에 읽으면 앞 나무의 배치가 강제된다. 이 값은 첫 배치에만 쓰고 붙인 뒤 다시 읽는다. */
      spriteSource: meta.material === "sprite" && !jamoSet && host.isConnected && typeof document !== "undefined" &&
        host.ownerDocument === document && spriteCellEngine(host.ownerDocument.defaultView) ? spriteSource(style) : null,
      strokeDepth: normalizeStrokeDepth(readWord(style, HOST_OPTIONS["stroke-depth"].page)),
      resolved: host.isConnected === true
    };
  }


  /* ── §15 구조 비교·관리 root·원문 ── sameStructure, getManagedRoot·sr-source, readLiveSource, 옛한글·짓는 방식 진단, WebKit 움직임 settle(nudgeBoxes) */
  /* Values that change the generated DOM. Font id/contract only feed
   * fontInfo(), so a change there updates state without a rebuild. */
  /* 칸 계약 그림 세트(jamo-set)가 걸린 기기 글꼴 재료는 SVG 그림으로 그린다(ADR-024). 빛 칠은 기기 글꼴 재료만 쓴다. */
  function boxJamoSet(meta, jamoSet) {
    return meta && meta.face && !meta.designRevision && jamoSet && JAMO_SETS[jamoSet] && JAMO_SETS[jamoSet].frame === "box" ? JAMO_SETS[jamoSet] : null;
  }

  function drawnFaceMeta(meta, jamoSet) {
    if (boxJamoSet(meta, jamoSet)) {
      return Object.assign({}, meta, { face: "svg", glow: "", faceStatus: meta.faceStatus === "FACE_TOKEN_INVALID" ? meta.faceStatus : "" });
    }
    return meta.faceRequested === "svg" && !meta.designRevision ?
      Object.assign({}, meta, { face: "element", glow: "", faceStatus: meta.faceStatus || "SVG_REQUIRES_BOX_SET" }) : meta;
  }

  /* anyPaint: 그림 자소 칠(spritePaint)과 굵기 보정 칸(spriteWeights)은 견주지 않는다 — 둘은 바탕 요소 도장(data-fy-sprite-paint·
   * data-fy-sprite-weights)과 칸만 바꾸고 관리 DOM은 같다(스타일 재해석이 그 자리에서 고친다, reconcileHostStyle) */
  /* fontMeta에서 만든 DOM을 바꾸는 칸. STRUCTURE_DRAWN은 그림 세트·svg 요청을 반영한 값(drawnFaceMeta)으로 견준다 */
  var STRUCTURE_META = ["material", "spriteKinds", "cap", "family", "design", "designRevision", "designStatus", "layout", "layoutDesign",
    "layoutStatus", "layoutRequested", "composition", "compositionPieces", "compositionStatus", "splitStatus"];
  var STRUCTURE_DRAWN = ["glow", "face", "faceStatus"];

  function sameStructure(style, options, anyPaint) {
    var drawn = drawnFaceMeta(style.fontMeta, options.jamoSet);
    var same = function (meta) {
      return function (key) {
        return (meta[key] || "") === (options.fontMeta[key] || "");
      };
    };
    return style.expressionMode === options.expressionMode &&
      style.depthOptions.vowel === options.depthOptions.vowel &&
      style.depthOptions.coda === options.depthOptions.coda &&
      !options.borrowedExpired && options.setRevision === jamoSetRevision(options) &&
      STRUCTURE_META.every(same(style.fontMeta)) &&
      STRUCTURE_DRAWN.every(same(drawn)) &&
      (anyPaint || (same(style.fontMeta)("spritePaint") && same(style.fontMeta)("spriteWeights"))) &&
      (style.strokeDepth || null) === (options.styleStrokeDepth || null);
  }

  function getManagedRoot(host) {
    var children = host.children || [];
    for (var i = 0; i < children.length; i += 1) {
      var child = children[i];
      if (isElementNode(child) && child.dataset && child.dataset.fyRoot === "true") {
        return child;
      }
    }
    return null;
  }

  function getSrSourceNode(host) {
    var children = host.children || [];
    for (var i = 0; i < children.length; i += 1) {
      var child = children[i];
      if (isElementNode(child) && child.dataset && child.dataset.fySr === "true") {
        return child;
      }
    }
    return null;
  }

  function intactMirror(node, source) {
    return node && node.textContent === source;
  }

  /* 긴 빈칸 뒤에 글자가 오면 끝에 고정한 정규식은 같은 빈칸을 여러 번 훑는다.
   * 뒷자리부터 읽어 들여쓰기와 <br> 바로 앞 빈칸만 걷는다. U+00A0 등은 글이다. */
  function spaceStart(text, end, spaces) {
    while (end && spaces.indexOf(text[end - 1]) !== -1) { end -= 1; }
    return end;
  }

  function trimClosingLine(text) {
    var end = spaceStart(text, text.length, " \t");
    if (text[end - 1] !== "\n") { return text; }
    end -= text[end - 2] === "\r" ? 2 : 1;
    return text.slice(0, spaceStart(text, end, " \t"));
  }

  /* The source text the host's children currently stand for.
   * - no managed root: the children were replaced wholesale → textContent
   * - managed root: the recorded source (runtime state, else data-source,
   *   else the sr-source mirror for a clone or SSR tree without state) —
   *   never the decomposed jamo text. Text or element children added beside
   *   the root and sr-source nodes (host.append("…"), text the HTML parser
   *   delivers after an early upgrade) are new input and join the source in
   *   document order.
   * changesOnly returns null only if the source and both managed nodes are
   * intact. Reassigning identical textContent still removes both nodes. An
   * added <br> is never null: it has to leave the host even when it ends it.
   * A text attribute is the source whatever the children are.
   * peek leaves pending breaks and warnings to the next real render. */
  function readLiveSource(host, state, changesOnly, peek, notice) {
    var root = getManagedRoot(host);
    var given = attributeText(host);
    if (given !== null) {
      /* 속성으로 다시 준 글에는 이전 자식의 끝 <br>이 딸려 오지 않는다. */
      if (!peek) { OPEN_LINES.delete(host); }
      /* 그 호출만의 원문(refresh(host, { text }))은 다음에 다시 그릴 때까지 둔다. 끼어든 글은 치운다 */
      var mirror = changesOnly && root && getSrSourceNode(host);
      return mirror && intactMirror(mirror, state.source) && Array.prototype.every.call(host.childNodes, function (node) {
        return node === root || node === mirror || (node.nodeType !== 1 && node.nodeType !== 3);
      }) ? null : given;
    }
    var read = { host: host, text: "", breaks: 0, hidden: false, blank: "", br: false, peek: peek };
    if (!root) {
      if (!peek) {
        OPEN_LINES.delete(host);
        read.notice = noteLostChild(host, host, notice);
      }
      /* 코드 정리 도구(Prettier 등)가 태그를 여러 줄로 나누며 넣은 맨 앞과 맨 뒤의 줄바꿈 하나와 그 옆 들여쓰기는 글이 아니다 */
      read.first = true;
      gatherText(host, read);
      if (!read.breaks) { read.text = trimClosingLine(read.text); }
      return endText(host, read);
    }
    var srNode = getSrSourceNode(host);
    /* 같은 바탕과 그림을 다른 창이 관리 중이면 그쪽 원문을 쓴다.
     * 복제본과 정적 출력은 계속 DOM에서 찾는다. */
    var prior = state || otherOwner(host, root);
    var base;
    if (prior && typeof prior.source === "string") {
      base = prior.source;
    } else if (host.dataset && host.dataset.source !== undefined) {
      base = host.dataset.source;
    } else {
      base = srNode ? srNode.textContent || "" : "";
    }

    var nodes = host.childNodes || host.children || [];
    var seenManaged = false;
    for (var i = 0; i < nodes.length; i += 1) {
      var node = nodes[i];
      if (node === root || node === srNode) {
        if (!seenManaged) {
          addText(read, base);
          var line = !state && prior ? prior.line : OPEN_LINES.get(host);
          if (line === base) { read.breaks = 1; }
        }
        seenManaged = true;
        continue;
      }
      if (node.nodeType === 1 || node.nodeType === 3) {
        if (!peek) { read.notice = noteLostChild(host, node, notice); }
        gatherText(node, read);
      }
    }
    var source = endText(host, read);
    return changesOnly && !read.br && source === state.source && intactMirror(srNode, source) ? null : source;
  }

  /* 바탕 요소는 글만 남긴다 — 글이 아닌 것(링크·단추·그림·목록)이 들어 있으면 사라진다고 알린다 */
  var LOST_CHILDREN = "a[href], button, input, select, textarea, img, picture, svg, canvas, video, audio, iframe, object, math, li, td, th";

  function authoredChild(node) {
    return !node.closest('[data-fy-root="true"]');
  }

  /* 이미 그린 바탕이 겹치면 각 바탕의 관리 트리 옆에서도 경고할 자식을 찾는다.
   * 같은 자손을 다시 훑어야 할 때만 앞서 찾은 목록으로 조상별 첫 대상을 만든다.
   * 문서 순서로 보므로 첫 대상이 정해진 조상부터는 더 올라가지 않아도 된다. */
  function firstLostByParent(notice) {
    var first = new WeakMap();
    Array.prototype.forEach.call(notice.nodes, function (node) {
      if (!authoredChild(node)) { return; }
      for (var parent = node.parentElement; parent && parent !== notice.root && !first.has(parent); parent = parent.parentElement) {
        first.set(parent, node);
      }
    });
    return first;
  }

  /* notice는 이 가지를 아직 보지 않았으면 undefined, 경고할 자식이 없으면 null이다. */
  function noteLostChild(host, from, notice) {
    if (from.nodeType !== 1 || typeof from.matches !== "function" || (from === host && !host.firstElementChild)) {
      return notice;
    }
    var lost;
    if (from !== host && from.matches(LOST_CHILDREN)) {
      lost = from;
    } else if (notice === undefined) {
      var nodes = from.querySelectorAll(LOST_CHILDREN);
      lost = Array.prototype.find.call(nodes, authoredChild);
      notice = lost ? { root: from, nodes: nodes } : null;
    } else if (notice) {
      if (!notice.parents) { notice.parents = firstLostByParent(notice); }
      lost = notice.parents.get(from);
    }
    if (lost) {
      warnOnce("font-kku: <" + lost.localName + "> inside <" + host.localName + (inferHostMode(host) === "decorator" ? " class=\"font-kku\"" : "") +
        "> is gone — lettering keeps only the text. Keep both elements and wrap just the text in <font-kku>");
    }
    return notice;
  }

  /* 바탕 요소 → 끝의 <br>을 뗀 원문. 글을 조금씩 덧붙이는 페이지가 <br>만 먼저 넣어도 뒤에 오는 글이 새 줄에서 시작한다. 페이지가 글을
   * 새로 주면(render·refresh의 text) 잊는다 */
  var OPEN_LINES = new WeakMap();

  /* 줄바꿈·이미 그린 글·안쪽 전용 태그로 이어지는 가지만 펼친다. 다른 가지는
   * textContent 한 덩어리로 읽어 들여쓰기와 앞뒤 빈칸을 다루는 경계를 지킨다. */
  function sourceBranch(node, path) {
    if (!node.firstElementChild) { return false; }
    /* 문서 순서로 가장 먼저 만날 표식까지의 길이다. 그보다 앞선 형제에는 표식이 없다. */
    if (path.length) {
      if (path[path.length - 1] !== node) { return false; }
      path.pop();
      return true;
    }
    var mark = node.querySelector('br, [data-fy-root="true"], font-kku[text]');
    if (!mark) { return false; }
    for (var parent = mark.parentElement; parent && parent !== node; parent = parent.parentElement) {
      path.push(parent);
    }
    return true;
  }

  /* 원문을 read에 잇는다. textContent와 두 가지가 다르다 — <br>은 줄바꿈이고, 안에 이미 그려진 바탕 요소는 그 원문으로 센다(관리 root의
   * 자모와 sr-source를 함께 읽으면 같은 낱말이 두 번 들어간다). <br> 옆의 빈칸과 소스 줄바꿈은 브라우저도 그리지 않으므로 글이 아니다
   * (U+00A0은 글이다). 감춘 <br>의 양옆은 이어져 빈칸 하나가 된다. breaks는 아직 적지 않은 <br>의 수, hidden은 감춘 <br>만 지났는지,
   * blank는 그 옆에서 뗀 빈칸 */
  function gatherText(root, read) {
    /* 자식부터 읽고 다음 형제를 이어 간다. 요소 수만큼 호출 스택을 쌓지 않는다. */
    var path = root.firstElementChild ? [] : null;
    var pending = path && [];
    for (var node = root; node; node = pending && pending.pop()) {
      if (node !== root) {
        if (node.nextSibling) { pending.push(node.nextSibling); }
        if (node.nodeType !== 1 && node.nodeType !== 3) { continue; }
      }
      /* 안쪽 전용 태그를 그리기 전에도 text 속성이 자식 글보다 앞선다. */
      var given = node !== read.host && node.nodeType === 1 ? attributeText(node) : null;
      if (given !== null) {
        if (path) { path.length = 0; }
        addText(read, given);
      } else if (node.nodeType === 1 && node.localName === "br") {
        read.br = true;
        if (!read.breaks) {
          var bare = read.text.slice(0, spaceStart(read.text, read.text.length, " \t\r\n\f"));
          if (bare !== read.text) { read.blank = " "; }
          read.text = bare;
        }
        if (hiddenBreak(node, read.host, read)) {
          read.hidden = !read.breaks;
        } else {
          read.breaks += 1;
          read.first = false;
        }
      } else if (!path || !sourceBranch(node, path)) {
        addText(read, node.textContent || "");
      } else if (getManagedRoot(node)) {
        path.length = 0;  /* 이 안쪽은 따로 읽는다. */
        addText(read, readLiveSource(node, currentDrawing(node), false, read.peek, read.notice));
      } else {
        pending.push(node.firstChild);
      }
    }
  }

  /* 페이지가 감춘 <br>(넓은 화면에서만 줄을 나누는 <br class="pc">)은 줄이 아니다. <br>만 감싼 태그가 감춰져도 같다. 바탕 요소째 감춘 글은
   * 나중에 보일 때 줄이 그대로 있어야 하므로 host부터는 보지 않는다 */
  function hiddenBreak(line, host, read) {
    /* 줄바꿈마다 같은 조상의 글 전체를 다시 읽으면 줄 수의 제곱만큼 일이 는다.
     * 한 번 원문을 모으는 동안 여러 자식이 공유하는 가지의 판정만 기억한다. */
    var groups = read.breakGroups;
    var visited = null;
    var hidden = false;
    for (var node = line; node && node !== host; node = node.parentElement) {
      var shared = node !== line && node.firstChild !== node.lastChild;
      if (shared) {
        if (!groups) { groups = read.breakGroups = new Map(); }
        if (groups.has(node)) { hidden = groups.get(node); break; }
        if (!visited) { visited = []; }
        visited.push(node);
      }
      if ((node === line || shared) && node.textContent.trim()) { break; }
      if (computedStyleFor(node).display === "none") { hidden = true; break; }
    }
    if (visited) {
      for (var i = 0; i < visited.length; i += 1) { groups.set(visited[i], hidden); }
    }
    return hidden;
  }

  function addText(read, text) {
    if (read.first) {
      text = text.replace(/^[ \t]*\r?\n[ \t]*/, "");
      read.first = !text;
    }
    if (read.breaks || read.hidden) {
      var bare = text.replace(/^[ \t\r\n\f]+/, "");
      if (bare !== text) { read.blank = " "; }
      if (!bare) { return; }
      text = (read.breaks ? "\n".repeat(read.breaks) : read.text && read.blank) + bare;
      read.breaks = 0;
      read.hidden = false;
      read.blank = "";
    }
    read.text += text;
  }

  /* 맨 끝의 <br> 하나는 보통 글처럼 빈 줄을 만들지 않는다 */
  function endText(host, read) {
    if (!read.breaks) {
      return read.text;
    }
    var source = read.text + "\n".repeat(read.breaks - 1);
    if (!read.peek) { OPEN_LINES.set(host, source); }
    return source;
  }

  /* 옛한글(ADR-032 §2.3, ADR-034 §7): 옛 첫가끝 자모·확장 자모·채움 문자·방점·옛 호환 자모. 짓는 방식은 H6 전까지 옛한글 묶음에 걸지
   * 않는다(지금 출력 그대로) — 그런 글이 있으면 진단만 남긴다 */
  var OLD_HANGUL = /[ᄓ-ᅟᅠᅶ-ᆧᇃ-ᇿꥠ-꥿ힰ-퟿〮〯ㅥ-ㆎ]/;

  /* 짓는 방식의 바탕 요소 진단(공백으로 나눈 코드): COMPOSITION_INVALID 모르는 낱말, COMPOSITION_UNSUPPORTED 조각 깊이를 이 재료로
   * 지을 수 없음(기기 글꼴 낱자·자소판 — 글꼴 디자인이나 원소·그림 재료로), COMPOSITION_SPLIT_UNSUPPORTED 고른 나누기를 자리에 맞추지
   * 못함(그리기는 한다 — 자소판·벡터 자소의 네모꼴에서 나눈 모음이나 머리 음절, 표준 잉크 상자가 없는 글꼴에서 글꼴 기본이 아닌 나누기),
   * COMPOSITION_OLD_HANGUL 옛한글은 그대로 그림. 고르지 않으면 없다 */
  function compositionStatusFor(meta, source, vectorSet, depth, root) {
    var codes = [];
    if (meta.compositionStatus) {
      codes.push(meta.compositionStatus);
    }
    var caps = MATERIAL_CAPS[drawnMaterial(meta, vectorSet)];
    if (meta.compositionPieces) {
      var design = meta.designRevision && DESIGNS[meta.design] ? DESIGNS[meta.design] : null;
      /* 글꼴 글자는 글꼴 글자 디자인이 조각마다 글꼴을 줄 때만 조각으로 짓는다 */
      if (caps.pieces === "no" || (caps.pieces === "font-design" && !(design && design.mode === "font"))) {
        codes.push(MATERIAL_REFUSALS.pieces);
      }
    }
    /* 네모꼴의 자소판·벡터 자소 재료는 나눈 모음 조각을 기본 나누기 자리로 맞추지 못한다(fitSquareSplits는 원소·그림·기기 글꼴만) —
     * 앞 조각이 초성과 겹친다. 모음을 나눴으면(--fy-vowel-depth: split, --fy-composition: jamo·pieces·origins — 기본 제공 자소판 글꼴은
     * 모두 composite·syllable을 정해 두어 고른 때만이다) 진단만 남긴다(0.1.4 탐색 records-17 = matrix-18·api-32). 조각 깊이의
     * COMPOSITION_UNSUPPORTED와 다른 코드다 — 나누기는 따르고 그린다(작업실은 막지 않고 까닭만 보인다). 고치면 뗀다 */
    if (depth && depth.vowel === "split" && caps.splits === "no" && !fixedLayout(meta)) {
      codes.push(MATERIAL_REFUSALS.splits);
    } else if (meta.splitStatus && (caps.splits !== "no" || root.querySelector('[data-fy-role="head"]'))) {
      /* ‘화’에 결합 부호가 붙으면 분절에 따라 기호 한 글자다. 머리 그림은 실제로 만든 머리에서만 찾는다. */
      /* 글꼴 기본이 아닌 나누기 — readHostStyle이 글꼴의 기본 나누기와 견줘 정했다. 표준 잉크 상자가 없는 글자는 맞춤이 돌지 않고, 자소판·
       * 벡터 자소의 머리 음절은 칸이 없어 기기 글꼴 글자로 나온다(그런 음절이 글에 있을 때만) */
      codes.push(meta.splitStatus);
    }
    if (meta.composition && typeof source === "string" && OLD_HANGUL.test(source)) {
      codes.push("COMPOSITION_OLD_HANGUL");
    }
    return codes.join(" ");
  }

  /* WebKit은 자모의 개별 translate·rotate가 0으로 돌아와도 움직임 때 넓어진 스크롤 영역을 줄이지 않는다 — 조립(assemble) 뒤 문서
   * 끝에 빈 스크롤이 남는다(docs/NOTES/motion-addon.md). 그 노드나 이미 transform이 있는 조상(glyph-body)의 transform을 바꿔도
   * 소용없고, transform이 없는 조상(음절 상자 part="glyph")의 transform을 바꾸면 그 바탕 요소 전체를 다시 잰다. 그래서 WebKit 엔진
   * (Safari, iOS의 모든 브라우저)에서만, 음절 상자 안 노드의 움직임(animation — 끝나거나 취소되면, translate·rotate·transform
   * transition — 끝나면)이 끝난 프레임에 줄 덩이(part="line", 줄바꿈마다 하나 — 없으면 바탕 요소)마다 음절 상자 하나의 transform을
   * 한 번 바꿨다 같은 작업 안(칠하기 전)에 되돌린다. 상자 하나로 그 줄 덩이만 다시 잰다. transition 취소(transitioncancel)는 듣지
   * 않는다 — WebKit은 transition이 걸린 자모를 animation이 움직이면 프레임마다 취소 사건을 낸다(wave + 흩어지기 뒤 초당 1,600번). 페이지
   * 칠을 건드리지 않게: transform 하나만 CSSOM으로 바꾸고 값·우선순위째 되돌린다(transition은 그대로 — 끄면 그 상자에서 도는 페이지
   * transition이 끝값으로 뛴다. style 속성 글을 setAttribute로 되돌리면 CSP style-src가 막는다). 이미 transform이 있거나 transform을
   * transition하는 상자는 건너뛰고 그 바탕 요소의 다음 상자를 본다. 다른 엔진은 스스로 줄여 아무것도 하지 않는다(강제 배치 비용). */
  var SETTLE_WATCHED = typeof WeakSet === "function" ? new WeakSet() : null;
  var SETTLE_STATE = typeof WeakMap === "function" ? new WeakMap() : null;
  var SETTLE_PROPERTIES = { translate: true, rotate: true, transform: true };

  /* WebKit 엔진인지 — 넓어진 스크롤 영역을 줄이지 않는 엔진. 사용자 에이전트의 AppleWebKit 표지에서 Chromium 계열(Chrome·Edg·OPR·
   * SamsungBrowser — HeadlessChrome 포함)을 뺀다. iOS의 Chrome(CriOS)·Firefox(FxiOS)·Edge(EdgiOS)는 WebKit이라 남는다. */
  function webkitEngine(view) {
    var ua = (view && view.navigator && view.navigator.userAgent) || "";
    return /AppleWebKit\//.test(ua) && !/(?:Chrome|Chromium|Edg|OPR|SamsungBrowser)\//.test(ua);
  }

  /* transform을 transition하는지 — all·transform·-webkit-transform, 시간이나 늦춤이 0보다 크면(시간 0 + 늦춤도 transition이 선다) */
  function transitionsTransform(style) {
    var names = String(style.transitionProperty || "").split(",");
    var times = String(style.transitionDuration || "0s").split(",");
    var delays = String(style.transitionDelay || "0s").split(",");
    return names.some(function (name, i) {
      var trimmed = name.trim();
      return (trimmed === "all" || trimmed === "transform" || trimmed === "-webkit-transform") &&
        (parseFloat(times[i % times.length]) > 0 || parseFloat(delays[i % delays.length]) > 0);
    });
  }

  /* 페이지가 바꾸는 상자는 건드리지 않는다. 배율 복구로 줄 전체가 대상이 되면
   * 줄 상자를 먼저 보고, 쓸 수 없는 경우에만 그 안의 낱말과 음절 상자를 찾는다. */
  function nudgeBoxes(groups, view) {
    var ready = [];
    function pick(box) {
      if (!box.isConnected || !box.style) { return false; }
      var style = view.getComputedStyle(box);
      if (style.transform !== "none" || transitionsTransform(style)) { return false; }
      ready.push(box);
      return true;
    }
    groups.forEach(function (boxes, group) {
      if (boxes.some(pick)) { return; }
      if (group.isConnected && boxes.indexOf(group) >= 0) {
        Array.prototype.some.call(group.querySelectorAll('[part="word"], [part="glyph"]'), pick);
      }
    });
    if (!ready.length) {
      return;
    }
    var saved = ready.map(function (box) {
      return [box.hasAttribute("style"), box.style.getPropertyValue("transform"), box.style.getPropertyPriority("transform")];
    });
    ready.forEach(function (box) {
      box.style.setProperty("transform", "translateZ(0)", "important");
    });
    void ready[0].offsetWidth;
    ready.forEach(function (box, i) {
      if (saved[i][1]) {
        box.style.setProperty("transform", saved[i][1], saved[i][2]);
      } else {
        box.style.removeProperty("transform");
      }
      if (!saved[i][0] && box.getAttribute("style") === "") {
        box.removeAttribute("style");
      }
    });
  }

  /* WebKit은 배율을 줄여도 직전 자모의 스크롤 범위를 남긴다. 반대로 납작했던 자모는
   * 굵기를 보정하느라 변환 전 획 상자가 커진다. 새 노드는 지난 변환으로 그린 적이
   * 없으므로, 미리 보정한 획이 자모의 반 em을 넘을 때만 살핀다. */
  var SETTLE_STROKE_SCALE = false;

  function settleStrokeScale(node, read) {
    var guess = PREFITS && PREFITS.get(node);
    var old = guess ? guess.read : previousStroke(node);
    if (!old || sameStrokeMatrix(old.m, read.m)) { return; }
    var a = old.m;
    var b = read.m;
    var x = a[0] * a[0] + a[1] * a[1];
    var y = a[2] * a[2] + a[3] * a[3];
    var shrank = !guess && (x > b[0] * b[0] + b[1] * b[1] || y > b[2] * b[2] + b[3] * b[3]);
    if (shrank || Math.min(x, y) < 4 * old.w * old.w) {
      var line = node.closest('[part="line"]');
      if (line) { enqueueSettle(line, line); }
    }
  }

  function enqueueSettle(group, box) {
    var doc = group.ownerDocument;
    var view = doc && doc.defaultView;
    if (!SETTLE_STATE || !view || typeof view.requestAnimationFrame !== "function" || typeof Map !== "function") {
      return;
    }
    var state = SETTLE_STATE.get(doc);
    if (!state) {
      state = { hosts: new Map(), frame: false };
      SETTLE_STATE.set(doc, state);
    }
    var boxes = state.hosts.get(group);
    if (!boxes) {
      state.hosts.set(group, [box]);
    } else if (boxes.indexOf(box) < 0) {
      boxes.push(box);
    }
    if (!state.frame) {
      state.frame = true;
      view.requestAnimationFrame(function () {
        state.frame = false;
        var groups = state.hosts;
        state.hosts = new Map();
        if (typeof view.getComputedStyle === "function") {
          nudgeBoxes(groups, view);
        }
      });
    }
  }

  function queueSettle(host, event) {
    if (event.type === "transitionend" && !SETTLE_PROPERTIES[event.propertyName]) {
      return;
    }
    var target = event.target;
    var glyph = target && target !== host && typeof target.closest === "function" ? target.closest('[part~="glyph"]') : null;
    if (!glyph || glyph === target || !host.contains(glyph)) {
      return;
    }
    enqueueSettle(glyph.closest('[part="line"]') || host, glyph);
  }

  /* ── transition 도중에 맞춘 획 다시 맞추기 ──
   * transition: all이 걸린 글은 굵기 보정(balanceElementStrokes)이 읽는 굵기와 글자 크기도 천천히 바뀐다. WebKit은 등록한 길이 --fy-el-w를
   * 처음 그릴 때부터 그렇게 하고, *에 걸면 Chromium도 자모 노드의 글자 크기를 그렇게 한다. 바탕 요소의 글자 크기에만 걸어도 굵기는 같은 비로
   * 따라오지 않는다 — px로 준 굵기는 그대로이고, WebKit은 em 굵기가 먼저 끝 값이 된다. 그동안 맞춘 획은 중간 값에 맞춘 것이라, 두 값이
   * 모두 멈춘 뒤 한 번 더 맞춘다. 맞추기는 두 값을 쓰지 않으므로 저를 다시 부르지 않는다. 쉬지 않고 바뀌는 글은 그칠 때까지 기다린다.
   * 맞춘 지 오래된 글이 마우스를 올려 커지는 것처럼 도중에 맞추지 않은 움직임에는 손대지 않는다 */
  var STROKE_LENGTHS = { "--fy-el-w": true, "--fy-el-plus": true, "font-size": true };
  /* 두 값이 바뀌는 중인 바탕 요소 → 그동안(또는 시작하는 프레임에) 맞췄는가 */
  var STROKE_MOVES = typeof WeakMap === "function" ? new WeakMap() : null;
  var STROKE_CHECKS = typeof WeakSet === "function" ? new WeakSet() : null;
  /* 맞춘 때를 프레임으로 센다. 시작 알림(transitionrun)은 맞춘 다음 프레임에 온다. 숨은 탭에서는 프레임도 알림도 멈춘다 */
  var FIT_FRAMES = typeof WeakMap === "function" ? new WeakMap() : null;
  var FIT_CLOCK = { frame: 0, until: 0, ticking: false };

  function tickFits() {
    FIT_CLOCK.frame += 1;
    FIT_CLOCK.ticking = FIT_CLOCK.frame < FIT_CLOCK.until;
    if (FIT_CLOCK.ticking) { requestAnimationFrame(tickFits); }
  }

  function strokesMoving(host) {
    return host.getAnimations({ subtree: true }).some(function (motion) {
      return STROKE_LENGTHS[motion.transitionProperty] === true && motion.playState === "running";
    });
  }

  function noteStrokeFits(hosts) {
    if (!STROKE_MOVES || !hosts.length || typeof requestAnimationFrame !== "function") {
      return;
    }
    FIT_CLOCK.until = FIT_CLOCK.frame + 2;
    hosts.forEach(function (host) {
      FIT_FRAMES.set(host, FIT_CLOCK.until);
      if (!STROKE_MOVES.has(host)) {
        return;
      }
      /* 다시 그려 떼어 낸 글자의 transition은 그쳤다고 알려 오지 않는다. 남은 것이 없으면 방금 끝 값에 맞춘 것이다 */
      if (strokesMoving(host)) { STROKE_MOVES.set(host, true); } else { STROKE_MOVES.delete(host); }
    });
    if (!FIT_CLOCK.ticking) {
      FIT_CLOCK.ticking = true;
      requestAnimationFrame(tickFits);
    }
  }

  function watchStrokeMove(event) {
    var host = event.currentTarget;
    var view = host.ownerDocument && host.ownerDocument.defaultView;
    if (!STROKE_LENGTHS[event.propertyName] || !view) {
      return;
    }
    if (event.type === "transitionrun") {
      if (!STROKE_MOVES.has(host)) { STROKE_MOVES.set(host, FIT_FRAMES.get(host) > FIT_CLOCK.frame); }
      return;
    }
    if (!STROKE_MOVES.has(host) || STROKE_CHECKS.has(host)) {
      return;
    }
    STROKE_CHECKS.add(host);
    view.requestAnimationFrame(function () {
      STROKE_CHECKS.delete(host);
      if (!STROKE_MOVES.has(host) || strokesMoving(host)) {
        return;
      }
      var stale = STROKE_MOVES.get(host);
      STROKE_MOVES.delete(host);
      if (stale && host.isConnected) {
        var failures = [];
        runFits("resume", [host], failures);
        throwFailures(failures);
      } else if (stale) {
        /* 떨어진 동안에는 잴 수 없다 — 다시 붙으면 스타일을 다시 풀며 맞춘다(checkHosts) */
        trackPending(host);
      }
    });
  }

  function settleAfterMotion(event) {
    queueSettle(event.currentTarget, event);
  }

  function watchMotionSettle(host) {
    var view = host.ownerDocument && host.ownerDocument.defaultView;
    /* 창이 없는 문서(떼어 낸 문서·template)에서 그린 바탕 요소는 아직 표시하지 않는다 — 페이지에 옮겨 다시 그릴 때 본다 */
    if (!SETTLE_WATCHED || !view || SETTLE_WATCHED.has(host) || typeof host.addEventListener !== "function") {
      return;
    }
    SETTLE_WATCHED.add(host);
    if (STROKE_MOVES && STROKE_CHECKS && typeof host.getAnimations === "function") {
      ["transitionrun", "transitionend", "transitioncancel"].forEach(function (type) {
        host.addEventListener(type, watchStrokeMove);
      });
    }
    if (!webkitEngine(view)) {
      return;
    }
    SETTLE_STROKE_SCALE = Boolean(SETTLE_STATE && JAMO_DRAWINGS);
    ["animationend", "animationcancel", "transitionend"].forEach(function (type) {
      host.addEventListener(type, settleAfterMotion);
    });
  }


  /* ── §16 그리기 일감 ── setHostContract(바탕 요소 계약 쓰기), render job 묶음(runRenderJobs·commitRenderJob·tryFit), 마무리·refit, font-kku:render 사건 */
  /* 바탕 요소의 class에 꾸밈(kku-look-*)이 있으면 data-fy-look을 찍는다 — 움직임 CSS가 class 부분 일치 대신 이것으로 고른다
   * (class 속성 선택자 뒤의 자손 결합자는 Chromium에서 페이지의 모든 class 바꿈이 그 아래 자모를 다시 계산하게 한다). class
   * 바꿈은 observeHost가 본다 */
  function markLook(host) {
    var look = String(host.getAttribute("class") || "").indexOf("kku-look-") >= 0;
    if (look !== host.hasAttribute("data-fy-look")) {
      if (look) { host.setAttribute("data-fy-look", ""); } else { host.removeAttribute("data-fy-look"); }
    }
  }

  /* 바탕 요소 계약 쓰기 — 푼 값을 표시로 찍는다. 이름은 HOST_OPTIONS의 stamp·status·mirror·inline이고 여기에는 조건만 있다. 찍는 차례가
   * DOM 속성 차례이므로(정적 HTML 정합이 견준다) 줄을 옮기지 않는다. 빈 값은 표시를 지운다 */
  function setHostContract(host, source, options, root) {
    watchMotionSettle(host);
    markLook(host);
    setDataIfChanged(host, "fyUpgraded", "true");
    setDataIfChanged(host, "fyHost", options.hostMode);
    stampOption(host, "expression-mode", options.expressionMode);
    var depthOptions = options.depthOptions ||
      { vowel: DEFAULT_VOWEL_DEPTH, coda: DEFAULT_CODA_DEPTH };
    stampOption(host, "vowel-depth", depthOptions.vowel);
    stampOption(host, "coda-depth", depthOptions.coda);
    setResolvedFontSurface(host, options.font, options.hostMode);
    var fontMeta = options.fontMeta || { material: "system", spriteKinds: "" };
    /* 벡터 자소(ADR-013): 등록된 자모 세트가 있으면 그림 자소 배치 폰트를 자소판 대신
     * 자모별 SVG로 그린다. 누락 칸은 코어 sprite 규칙으로 폴백한다. */
    var vectorSet = vectorSetFor(options);
    /* 재료 표면은 system이 아닐 때만 찍는다 — system 폰트(사이드카가 렌더하는
     * sebul/gothic)의 DOM 계약은 그대로다. */
    stampOption(host, "material", vectorSet ? "vector" : fontMeta.material !== "system" ? fontMeta.material : "");
    stampOption(host, "jamo-set", vectorSet ? vectorSet.name : "");
    stampStatus(host, "jamo-set", jamoSetStatus(options));
    /* 획 깊이(ADR-018): 요청이 있을 때만 찍는다 — 벡터 자소면 stroke, 획으로 쪼갤 수 없는
     * 재료(기기 글꼴·자소판)면 jamo로 되돌린 것을 알린다. */
    stampOption(host, "stroke-depth", (options.strokeDepth || options.styleStrokeDepth) !== "stroke" ? "" :
      materialCan(drawnMaterial(fontMeta, vectorSet), "strokes") ? "stroke" : "jamo");
    stampOption(host, "sprite-paint", fontMeta.material === "sprite" && fontMeta.spritePaint === "mask" ? "mask" : "");
    /* 벡터 자소는 자소판의 행 이름(r0–r5)으로 칸을 찾으므로 굵은 칸의 행을 고르지 않는다 */
    stampOption(host, "sprite-weights", vectorSet ? "" : fontMeta.spriteWeights);
    stampOption(host, "glow", fontMeta.glow);
    stampOption(host, "face", fontMeta.face);
    stampStatus(host, "face", fontMeta.faceStatus);
    /* 디자인(ADR-025): 적용된 이름은 data-fy-design, 고르지 못한 까닭은 data-fy-design-status */
    stampOption(host, "design", fontMeta.designRevision ? fontMeta.design : "");
    stampStatus(host, "design", fontMeta.designStatus);
    /* 글꼴 모양(ADR-026·030): 프로파일을 쓸 때만 찍는다 — 지금 배치(legacy)는 속성이 없다. 모양의 모델은 바탕 요소에 적지 않는다
     * (ADR-030 D6) — 코어 CSS의 모양 값 규칙이 프로파일 이름으로 고르고, 원칙은 FontKku.layoutProfiles[이름]에서 읽는다 */
    stampOption(host, "layout", fontMeta.layout && LAYOUT_PROFILES[fontMeta.layout] ? fontMeta.layout : "");
    stampStatus(host, "layout", fontMeta.layoutStatus);
    /* 짓는 방식(ADR-034): 고른 프리셋(축을 바꿨으면 custom)일 때만 찍는다 — 고르지 않으면 DOM이 지금 그대로다 */
    stampOption(host, "composition", fontMeta.composition);
    stampStatus(host, "composition", compositionStatusFor(fontMeta, source, vectorSet, depthOptions, root));
    stampOption(host, "element-cap",
      (fontMeta.face === "element" || fontMeta.face === "svg" || fontMeta.face === "mixed") && fontMeta.cap && fontMeta.cap !== "square" ? fontMeta.cap : "");
    stampOption(host, "sprite-kinds", fontMeta.spriteKinds);
    stampOption(host, "size", options.size);
    stampOption(host, "wrap-unit", options.wrapUnit);
    stampOption(host, "spacing", options.spacing);
    stampOption(host, "animate", options.animate);
    /* Opt-in browser-only surface: absent unless jamo seeding is enabled, so
     * the default DOM contract (spec/html-cases.json) is unchanged. */
    stampOption(host, "jamo-seeds", options.jamoSeeds ? "true" : "");
    var element = options.hostMode === "custom-element";
    if (element) {
      mirrorOption(host, "size", options.size);
      mirrorOption(host, "wrap-unit", options.wrapUnit);
      mirrorOption(host, "animate", options.animate);
    }
    inlineOption(host, "size", options.size);
    inlineOption(host, "spacing", options.spacing);
    var seed = options.seed !== null && options.seed !== undefined ? String(options.seed) : "";
    inlineOption(host, "seed", seed);
    stampOption(host, "seed", seed);
    if (element) {
      mirrorOption(host, "seed", seed);
    }

    setDataIfChanged(host, "source", source);
    /* 접근성(ADR-003 보강, 2026-10-12): 읽히는 글자는 화면에 숨긴 [part="sr-source"] 하나다 — 런타임은 aria-label도 role도 쓰지
     * 않는다. 이름을 금지하는 역할(<font-kku>·span·div의 generic, p의 paragraph)에 aria-label을 붙이면 ARIA 위반이고 화면 낭독기에
     * 따라 두 번 읽히며, 작성자가 붙인 라벨(aria-label="대화 상자 닫기")을 덮어썼다. 작성자의 aria-label·role은 건드리지 않는다.
     * data-source는 원문 기록(보조 기술이 읽지 않는다)으로 남는다. */
  }

  /* 정적 렌더러·예전 런타임이 그려 둔 트리를 처음 넘겨받을 때, 그때 붙였던 호환 라벨(aria-label = data-source, role 없음)을
   * 지운다 — 남겨 두면 글을 바꾼 뒤에도 옛 글이 읽힌다. 작성자가 role을 붙였거나 라벨이 원문과 다르면 작성자 것이라 둔다. */
  function releaseLegacyLabel(host) {
    if (host.hasAttribute("role") || host.dataset.source === undefined) {
      return;
    }
    if (host.getAttribute("aria-label") === host.dataset.source) {
      host.removeAttribute("aria-label");
    }
  }

  /* 클래스 없이 부른(render·refresh·upgrade) 요소에 런타임이 class="font-kku"를 붙였다 — 코어 CSS는 그 클래스로 바탕 요소를 고르므로, 없으면 숨은
   * 원문과 자모가 이어 적힌다. 프레임워크가 className을 통째로 바꿔 지우면 다시 붙인다(handleHostMutations). 작성자가 적은 클래스가 빠진 것은
   * 그 요소를 다시 부를 때만 붙인다 */
  var CLASSED = new WeakSet();

  function claimHost(host) {
    if (inferHostMode(host) === "decorator" && host.classList && !host.classList.contains("font-kku")) {
      CLASSED.add(host);
      host.classList.add("font-kku");
    }
  }

  /* 이미 있는 클래스를 add해도 속성을 다시 적어 관찰자가 끝없이 돈다 — 없을 때만 */
  function nameHost(host) {
    if (CLASSED.has(host) && !host.classList.contains("font-kku") && mayRestore(host)) { host.classList.add("font-kku"); }
  }

  // ── Render pipeline ────────────────────────────────────────

  /* ── 정적 렌더러의 바탕 요소 넘겨받기 ──
   * 서버에서 고른 값은 표시(data-fy-*)와 인라인 --fy-size에만 있고, 런타임이 읽는 속성과 페이지 변수에는 없다. 그대로 그리면 크기·줄바꿈
   * 단위·나누기·재료가 기본값으로 돌아간다. 처음 넘겨받을 때 작성자가 적었을 자리로 옮긴다 — 크기와 줄바꿈 단위는 속성으로, CSS가 푼 값과
   * 다른 나누기와 재료는 바탕 요소의 페이지 변수로. 같으면 적지 않아, 쪽이 나중에 바꾸는 변수가 그대로 듣는다 */
  function takeStaticOptions(host, mode) {
    [["size", "24px"], ["wrap-unit", "word"]].forEach(function (entry) {
      var stamped = host.getAttribute("data-fy-" + entry[0]);
      if (stamped && stamped !== entry[1] && readOption(host, mode, entry[0]) === null) {
        host.setAttribute(mode === "custom-element" ? entry[0] : "data-" + entry[0], stamped);
      }
    });
    /* 나누기 축을 따로 고르면 custom만으로는 조각 깊이(pieces·origins)를 알 수 없다.
     * 정적 출력에 남겨 둔 프리셋을 읽는다. 구판은 그린 두 축만 넘긴다. */
    var composition = host.getAttribute("data-fy-composition");
    if (composition === "custom") {
      composition = host.getAttribute("data-fy-composition-preset") || "custom";
    }
    return {
      composition: composition,
      axes: host.getAttribute("data-fy-composition-axes"),
      shorthand: host.getAttribute("data-fy-jamo-depth"),
      vowel: host.getAttribute("data-fy-vowel-depth"),
      coda: host.getAttribute("data-fy-coda-depth"),
      device: host.hasAttribute("data-fy-layout") && !host.hasAttribute("data-fy-face")
    };
  }

  /* 적은 것이 있으면 참 — 스타일을 다시 읽어야 한다 */
  function writeStaticChoices(job) {
    var chosen = job.chosen;
    var meta = job.style.fontMeta;
    var depth = job.style.depthOptions;
    /* 글꼴 CSS가 아직이면 글꼴의 기본을 몰라 견줄 수 없다 */
    var known = job.style.resolved && meta.id && foldFontName(meta.id) === job.options.font;
    var preset = own(COMPOSITION_PRESETS, chosen.composition) && COMPOSITION_PRESETS[chosen.composition] ? chosen.composition : "";
    var values = {};
    // handoff 조각은 호출자가 직접 고른 낱 깊이·프리셋·줄임만 페이지에 넘긴다.
    // 나머지 축은 CSS가 늦게 올 때도 웹의 기본값을 따른다.
    // 예전 조각이나 모르는 표식에서는 원래 선택을 추측하지 않는다.
    if ((preset || chosen.composition === null) && /^(none|vowel|coda|both)$/.test(chosen.axes) &&
        (chosen.shorthand === null || own(JAMO_DEPTH_SHORTHANDS, chosen.shorthand)) &&
        own(VOWEL_DEPTHS, chosen.vowel) && own(CODA_DEPTHS, chosen.coda)) {
      if (preset) { values["--fy-composition"] = preset; }
      if (chosen.shorthand) { values["--fy-jamo-depth"] = chosen.shorthand; }
      if (chosen.axes === "vowel" || chosen.axes === "both") { values["--fy-vowel-depth"] = chosen.vowel; }
      if (chosen.axes === "coda" || chosen.axes === "both") { values["--fy-coda-depth"] = chosen.coda; }
    } else if (!known || depth.vowel !== chosen.vowel || depth.coda !== chosen.coda || (preset && meta.composition !== preset)) {
      if (preset) { values["--fy-composition"] = preset; }
      if (own(VOWEL_DEPTHS, chosen.vowel)) { values["--fy-vowel-depth"] = chosen.vowel; }
      if (own(CODA_DEPTHS, chosen.coda)) { values["--fy-coda-depth"] = chosen.coda; }
    }
    if (chosen.device && (!known || meta.face !== "device")) {
      values["--fy-face"] = "device";
    }
    var written = HOST_INLINE.get(job.host) || {};
    HOST_INLINE.set(job.host, written);
    return Object.keys(values).filter(function (variable) {
      if (job.host.style.getPropertyValue(variable)) { return false; }
      job.host.style.setProperty(variable, values[variable]);
      written[variable] = values[variable];
      return true;
    }).length > 0;
  }

  /* Every render — explicit or automatic — is a job:
   *   reason   why it runs; reported by the `font-kku:render` event
   *   options  normalized options (ADR-002)
   *   source   the text to render
   *   style    font style resolution (readHostStyle); null until resolved */
  function createRenderJob(host, options, reason, extra) {
    var state = activeState(host);
    var text = options ? options.text : undefined;
    var handoff = !state && host.firstElementChild && otherOwner(host);
    if (handoff) {
      /* 원문 맨 끝의 <br>은 다음에 이어 쓰기 전까지 화면·거울에 나타나지 않는다. */
      if (handoff.line !== undefined && (text === undefined || text === null)) { OPEN_LINES.set(host, handoff.line); }
      if (handoff.classed) { CLASSED.add(host); }
      /* 선택을 모을 때 아직 이 창에 등록하지 않은 그림자 트리일 수 있다. */
      var scope = typeof host.getRootNode === "function" && host.getRootNode();
      if (scope && scope.nodeType === 11 && scope.host) { rememberShadowRoot(scope); }
    }
    var mode = inferHostMode(host);
    if (!state || reason === "render" || reason === "refresh") { claimHost(host); }
    var chosen = !state && host.dataset && host.dataset.fyHost === "static" ? takeStaticOptions(host, mode) : null;
    var job = {
      host: host,
      reason: reason,
      options: normalizeOptions(host, mode, options,
        extra && extra.keepSeed && state ? state.options : null),
      source: text === undefined || text === null ? readLiveSource(host, state || handoff) : String(text),
      style: null,
      chosen: chosen,
      handoff: handoff
    };
    /* 읽어 둔 스타일은 그때의 움직임 도장(data-fy-animate)으로 읽었다 — 다시 읽은 속성의 움직임이 다르면(JS 옵션 animate를
     * 놓은 restyle) 칠이 달라질 수 있어 다시 읽는다 */
    if (extra && extra.style && state && job.options.font === state.options.font &&
        job.options.fontExplicit === state.options.fontExplicit && job.options.jamoSet === state.options.jamoSet &&
        (job.options.animate || "") === (state.options.animate || "")) {
      job.style = extra.style;
    }
    return job;
  }

  /* 움직임 도장을 스타일을 읽기 전에 찍는다(글꼴 표면 data-fy-font와 같은 까닭) — 움직임 확장의 그림 자소 cycle·shine 마스크 칠은
   * data-fy-animate로도 고르는데(JS 옵션 animate), 읽은 뒤에 찍으면 JS로만 준 움직임은 첫 그리기에 칠이 빠지고, 움직임을 바꾸거나
   * 지운 다시 그리기는 지난번 도장으로 읽었다. setHostContract가 같은 값을 다시 찍는다 */
  function stampAnimateSurface(host, animate) {
    if (!host.dataset) { return; }
    var stamped = host.dataset[HOST_OPTIONS.animate.stamp];
    if (animate ? stamped !== animate : stamped !== undefined) {
      stampOption(host, "animate", animate);
    }
  }

  /* 관리 root마다 그 안에서 도는 움직임. 여럿이면 나무마다 한 번 읽어 나눈다 — Chromium은 요소 하나에 물어도 문서의 움직임을 모두 훑어,
   * 바탕 요소마다 물으면 움직이는 글 150개 묶음에 1초가 든다 */
  function motionsByRoot(roots) {
    var found = new Map();
    roots.forEach(function (root) { found.set(root, []); });
    if (roots.length === 1) {
      found.set(roots[0], roots[0].getAnimations({ subtree: true }));
      return found;
    }
    new Set(roots.map(function (root) { return root.getRootNode(); })).forEach(function (tree) {
      (typeof tree.getAnimations === "function" ? tree.getAnimations() : []).forEach(function (motion) {
        var target = motion.effect && motion.effect.target;
        var list = target && found.get(target.closest('[part="root"]'));
        if (list) { list.push(motion); }
      });
    });
    return found;
  }

  /* ── 박자 잇기 ──
   * 글을 바꿔 그리면 자모가 새 노드라 되풀이하는 움직임이 처음부터 다시 돈다. 1초마다 바뀌는 시계에서 shine의 띠는 글자에 닿지 못하고 wave는
   * 한 프레임에 튀었다. 움직임을 처음 건 때를 적어 두고 새 노드의 움직임을 그때 시작한 것으로 맞춘다. 앞 노드의 움직임은 페이지가 글을
   * 바꾸며 지운 뒤라 읽지 못한다. 한 번 도는 움직임은 다시 돌고, 세워 둔 움직임은 그대로 둔다(시작한 때를 적으면 세운 것이 풀린다).
   * 맞추는 일은 화면에 그리기 전의 마이크로태스크로 미룬다 — 페이지가 글 여러 개를 한꺼번에 바꾸면 묶음이 바탕 요소마다 따로 돈다 */
  var BEATS = typeof WeakMap === "function" ? new WeakMap() : null;
  /* 이번에 새로 선 관리 root → 움직임을 처음 건 때 */
  var REDRAWN = null;

  /* 그린 바탕 요소마다 부른다(runRenderJobs). 움직임이 없는 바탕 요소와 처음 그린 것은 움직임을 찾지 않는다 */
  function keepBeat(host) {
    var state = STATE.get(host);
    var animate = state && state.options.animate;
    var beat = BEATS && BEATS.get(host);
    var timeline = host.ownerDocument && host.ownerDocument.timeline;
    if (!animate || !BEATS || !timeline || timeline.currentTime === null || typeof host.getAnimations !== "function") {
      if (beat) { BEATS.delete(host); }
      return;
    }
    if (!beat || beat.animate !== animate) {
      BEATS.set(host, { animate: animate, root: state.root, start: timeline.currentTime });
      noteMotion(host, animate);
      return;
    }
    if (beat.root === state.root) {
      return;
    }
    beat.root = state.root;
    if (!REDRAWN) {
      REDRAWN = new Map();
      Promise.resolve().then(alignBeats);
    }
    REDRAWN.set(state.root, beat.start);
  }

  /* 모두 읽고 나서 쓴다 — Chromium은 시작한 때를 적을 때마다 스타일이 더러워지고, 다음 playState가 그것을 다시 계산한다 */
  function alignBeats() {
    var redrawn = REDRAWN;
    var steps = [];
    REDRAWN = null;
    motionsByRoot(Array.from(redrawn.keys())).forEach(function (motions, root) {
      motions.forEach(function (motion) {
        if (motion.animationName && motion.timeline === root.ownerDocument.timeline && motion.playState === "running"
          && motion.effect.getTiming().iterations === Infinity) {
          steps.push(function () { motion.startTime = redrawn.get(root); });
        }
      });
    });
    steps.forEach(function (step) { step(); });
  }

  /* ── 모르는 움직임 이름 ──
   * animate에는 페이지 CSS가 더한 이름도 쓸 수 있어 이름만 보고는 틀렸다고 할 수 없다. 이름마다 한 번, 페이지를 다 받은 뒤에 움직이는 것이
   * 하나도 없고 그 이름을 고르는 CSS도 없을 때만 알린다. 움직임 확장의 이름은 그 CSS가 왔는지(--kku-step)로 안다 — 받침이 없는 drop처럼 움직일 자모가 없을 수 있다 */
  var GLYPH_MOTIONS = ["rise", "fade", "stagger", "bounce", "wiggle", "drift"];
  var JAMO_MOTIONS = ["assemble", "drop", "wave", "flicker", "cycle", "shine", "scroll-assemble", "draw"];
  var MOTION_NOTE_DELAY = 3000;
  var NOTED_MOTIONS = Object.create(null);

  /* hover나 나중에 붙는 클래스를 기다리는 움직임은 지금 보이지 않으므로 규칙에서 찾는다. 다른 출처의 스타일시트는 읽지 못한다 */
  function styledByName(host) {
    function names(sheet) {
      try {
        return Array.from(sheet.cssRules).some(function (rule) {
          return rule.styleSheet ? names(rule.styleSheet)
            : (rule.cssText.match(/\[[\w-]*animate\s*[~|^$*]?=[^\]]*\]/g) || []).some(function (selector) { return host.matches(selector); });
        });
      } catch (error) {
        return false;
      }
    }
    var tree = host.getRootNode();
    return Array.from(tree.styleSheets || []).concat(Array.from(tree.adoptedStyleSheets || [])).some(names);
  }

  function noteMotion(host, animate) {
    var doc = host.ownerDocument;
    var view = doc && doc.defaultView;
    if (NOTED_MOTIONS[animate] || animate === "none" || GLYPH_MOTIONS.indexOf(animate) >= 0 || !view || typeof view.setTimeout !== "function") {
      return;
    }
    NOTED_MOTIONS[animate] = true;
    view.setTimeout(function () {
      var state = STATE.get(host);
      var ours = JAMO_MOTIONS.indexOf(animate) >= 0;
      /* 확장 CSS는 움직이는 글의 자모마다 --kku-step을 준다. 글자에 자모가 없으면(2027) 같은 나무의 다른 글에서 본다 */
      var jamo = ours && host.isConnected ? host.getRootNode().querySelector('[data-fy-animate] [part~="jamo"]') : null;
      if (!host.isConnected || !state || state.options.animate !== animate || (ours && !jamo)) {
        /* 이 바탕 요소로는 알 수 없다. 같은 이름을 쓰는 다음 바탕 요소에서 본다 */
        NOTED_MOTIONS[animate] = false;
        return;
      }
      if (doc.readyState !== "complete") {
        NOTED_MOTIONS[animate] = false;
        noteMotion(host, animate);
        return;
      }
      if (ours) {
        if (!view.getComputedStyle(jamo).getPropertyValue("--kku-step").trim()) {
          warnOnce('font-kku: animate "' + animate + '" needs the motion add-on — add data-addons="motion" to the font-kku.js script tag, ' +
            "or link font-kku-motion.css");
        }
        return;
      }
      if (!view.matchMedia("(prefers-reduced-motion: reduce)").matches && !host.getAnimations({ subtree: true }).length &&
          !Array.from(host.querySelectorAll("[part]")).some(function (node) { return view.getComputedStyle(node).animationName !== "none"; }) &&
          !styledByName(host)) {
        warnOnce("font-kku: animate " + JSON.stringify(animate) + " moves nothing yet — it is not one of " +
          GLYPH_MOTIONS.concat(JAMO_MOTIONS).join(", ") + ", and no stylesheet the page can read names it");
      }
    }, MOTION_NOTE_DELAY);
  }

  /* ── 화면 밖 움직임 쉬기 ──
   * 움직임 확장의 cycle·shine은 글자 색과 등록한 수를 끝없이 바꿔, Chromium과 WebKit이 화면 밖에서도 프레임마다 자모 스타일을 다시 계산한다.
   * 관리 root가 화면(여유 200px) 밖이면 그 움직임의 빠르기(playbackRate)를 0으로 하고, 들어오면 되돌리며 쉰 만큼 앞으로 옮긴다 — 쉬지 않은
   * 바탕 요소와 박자가 맞는다.
   * - DOM에 표시하지 않는다. 표시로 세우면 그때 복제하거나 직렬화한 바탕 요소가 멈춘 채 남는다. animation-play-state도 건드리지 않아 작성자의
   *   data-kku-paused가 그대로 이긴다
   * - 바탕 요소가 아니라 root를 지켜본다. display: contents인 바탕 요소는 상자가 없어 화면에 들어와도 알림이 오지 않는다. root도 상자가 없으면
   *   (닫힌 details, display: none) 쉬지 않는다 */
  var REST_ANIMATE = { cycle: true, shine: true };
  var REST_KEYFRAMES = /^kku-(?:cycle|shine)/;
  var REST_OBSERVERS = typeof WeakMap === "function" ? new WeakMap() : null;
  /* 바탕 요소 → { root, observer, held: 쉬는 동안만 Map(움직임 → { rate, since }), boxless: 마지막으로 잴 때 root에 상자가 없었다 } */
  var REST_WATCHED = typeof WeakMap === "function" ? new WeakMap() : null;

  /* 그린 바탕 요소마다 부른다(runRenderJobs). root를 그대로 다른 문서로 옮겼다면
   * refreshAll이 불러 준다. 이때도 새 문서의 관찰자로 넘어간다. */
  function watchRest(host) {
    var state = STATE.get(host);
    var doc = host.ownerDocument;
    var view = doc && doc.defaultView;
    if (!state || !REST_WATCHED || !view || typeof view.IntersectionObserver !== "function" || typeof host.getAnimations !== "function") {
      return;
    }
    var watched = REST_WATCHED.get(host);
    var root = REST_ANIMATE[state.options.animate] ? state.root : null;
    if (watched ? watched.root === root && watched.observer === REST_OBSERVERS.get(doc) : !root) {
      return;
    }
    if (watched) {
      watched.observer.unobserve(watched.root);
      if (watched.root === root && watched.held) {
        /* 이전 문서에서 멈춘 채 건너온 움직임은 새 문서 기준으로 다시 판단한다. */
        watched.held.forEach(function (was, motion) {
          if (motion.playbackRate === 0) { motion.playbackRate = was.rate; }
        });
      }
      REST_WATCHED.delete(host);
      host.removeEventListener("animationstart", restStarted);
    }
    if (root) {
      var observer = REST_OBSERVERS.get(doc);
      if (!observer) {
        observer = new view.IntersectionObserver(restHosts, { rootMargin: "200px", scrollMargin: "200px" });
        REST_OBSERVERS.set(doc, observer);
      }
      REST_WATCHED.set(host, { root: root, observer: observer, held: null });
      host.addEventListener("animationstart", restStarted);
      observer.observe(root);
    }
  }

  function holdMotions(watched, motions, now) {
    motions.forEach(function (motion) {
      if (REST_KEYFRAMES.test(motion.animationName) && !watched.held.has(motion)) {
        watched.held.set(motion, { rate: motion.playbackRate, since: now });
        motion.playbackRate = 0;
      }
    });
  }

  /* 읽기를 모두 마치고 쓴다 — 번갈아 하면 바탕 요소마다 스타일을 다시 계산한다 */
  function restHosts(entries, observer) {
    var steps = [];
    var resting = [];
    entries.forEach(function (entry) {
      var host = entry.target.parentNode;
      var watched = host ? REST_WATCHED.get(host) : null;
      var box = entry.boundingClientRect;
      var boxless = !box.width && !box.height;
      var rest = !entry.isIntersecting && !boxless;
      if (!watched || watched.root !== entry.target || watched.observer !== observer) {
        return;
      }
      watched.boxless = boxless;
      if (rest === Boolean(watched.held)) {
        return;
      }
      var now = host.ownerDocument.timeline.currentTime;
      if (rest) {
        watched.held = new Map();
        resting.push([watched, now]);
        return;
      }
      watched.held.forEach(function (was, motion) {
        /* 작성자가 세운 움직임과 없어진 움직임은 옮기지 않는다 */
        var at = motion.playState === "running" && motion.currentTime !== null ? motion.currentTime + (now - was.since) * was.rate : null;
        steps.push(function () {
          motion.playbackRate = was.rate;
          if (at !== null) { motion.currentTime = at; }
        });
      });
      watched.held = null;
    });
    if (resting.length) {
      var motions = motionsByRoot(resting.map(function (entry) { return entry[0].root; }));
      resting.forEach(function (entry) {
        steps.push(function () { holdMotions(entry[0], motions.get(entry[0].root), entry[1]); });
      });
    }
    steps.forEach(function (step) { step(); });
  }

  /* 쉬는 동안 새로 시작한 움직임 — 늦게 받은 움직임 확장 CSS, 바꾼 꾸밈, 다시 보인 상자. 상자가 없던 root가 화면 밖에서 상자를 얻으면
   * (숨겼다 보인 글, 그림자 트리에 코어 CSS가 온 때) 관찰자는 알리지 않는다 — 여전히 겹치지 않아서다. 다시 지켜보게 해 새로 잰다 */
  function restStarted(event) {
    var watched = REST_WATCHED.get(event.currentTarget);
    if (!watched || !REST_KEYFRAMES.test(event.animationName)) {
      return;
    }
    if (watched.held) {
      holdMotions(watched, event.target.getAnimations(), event.currentTarget.ownerDocument.timeline.currentTime);
    } else if (watched.boxless) {
      watched.boxless = false;
      watched.observer.unobserve(watched.root);
      watched.observer.observe(watched.root);
    }
  }

  /* A detached host has no computed style: every font variable reads empty,
   * which would freeze the default structure. Keep what the host already
   * resolved for the same font (a recycled row keeps its shape) and mark the
   * render unresolved; it is verified when the host is connected. */
  function resolveJobStyle(job) {
    var previous = STATE.get(job.host);
    if (!job.host.isConnected && previous && previous.options.font === job.options.font &&
        previous.options.fontExplicit === job.options.fontExplicit && previous.options.jamoSet === job.options.jamoSet) {
      return {
        expressionMode: previous.options.expressionMode,
        depthOptions: previous.options.depthOptions,
        fontMeta: previous.options.fontMeta,
        strokeDepth: previous.options.styleStrokeDepth,
        resolved: false
      };
    }
    return readHostStyle(job.host, job.options.font, !job.options.fontExplicit, job.options.jamoSet);
  }

  /* 묶음 고리의 예외(refitFaces와 같은 규칙): 한 바탕 요소·문서의 예외가 나머지의 일을 막지 않게 끝까지 돌고, 첫 예외를 던진다(부른 쪽이나
   * 창 error로 간다). 나머지는 경고로 남긴다. 같은 입력은 또 던지므로 다시 돌지 않는다. tryEach는 던지지 않은 것만 돌려준다 */
  function tryEach(list, visit, failures) {
    return list.filter(function (item) {
      try {
        visit(item);
        return true;
      } catch (error) {
        failures.push(error);
        return false;
      }
    });
  }

  function tryStep(step, failures) {
    try {
      return step();
    } catch (error) {
      failures.push(error);
      return undefined;
    }
  }

  function throwFailures(failures) {
    if (failures.length > 1 && typeof console !== "undefined" && console.warn) {
      failures.slice(1).forEach(function (error) { console.warn(error); });
    }
    if (failures.length) { throw failures[0]; }
  }

  /* 묶음 맞춤 한 단계. 묶음 맞춤은 바탕 요소마다 시험 음절을 넣고 나누기 표시를 잠시 바꾼 뒤 한꺼번에 읽으므로, 한 바탕 요소에서 던지면 묶음
   * 모두에 그것이 남는다 — 치우고 되돌린 뒤 반씩 나눠 다시 맞춘다(맞춤은 다시 돌아도 값이 같다). 바탕 요소마다 다시 맞추면 그때마다 배치를 다시 해
   * 많으면 몇십 초가 걸린다(Firefox 300개 39초, 반씩 4초). 다시 돌다 같은 까닭으로 또 던진 것은 알리지 않는다.
   * 칠 단계는 다시 칠한 바탕 요소 목록을 돌려주는데, 던진 뒤에는 앞서 칠한 것을 알 수 없으니 묶음 모두를 돌려준다(사건을 잃느니 하나 더 낸다).
   * thrown(Set)을 주면 반씩 나눈 끝에 혼자서도 던진 바탕 요소를 거기 담는다 */
  function tryFit(fit, hosts, failures, thrown) {
    var marks = new Map();
    tryEach(hosts, function (host) {
      marks.set(host, [host.getAttribute("data-fy-vowel-depth"), host.getAttribute("data-fy-coda-depth")]);
    }, failures);
    var failed = failures.length;
    var result = tryStep(function () { return fit(hosts); }, failures);
    if (failures.length === failed) {
      return result;
    }
    var first = failures[failed];
    tryEach(hosts, function (host) { undoFit(host, marks.get(host)); }, failures);
    if (hosts.length > 1) {
      var half = Math.ceil(hosts.length / 2);
      var retried = [];
      tryFit(fit, hosts.slice(0, half), retried, thrown);
      tryFit(fit, hosts.slice(half), retried, thrown);
      retried.forEach(function (error) {
        if (String(error && error.message) !== String(first && first.message)) { failures.push(error); }
      });
    } else if (thrown) {
      hosts.forEach(function (host) { thrown.add(host); });
    }
    return hosts;
  }

  function undoFit(host, marks) {
    ["data-fy-vowel-depth", "data-fy-coda-depth"].forEach(function (name, index) {
      if (marks && marks[index] === null) {
        host.removeAttribute(name);
      } else if (marks) {
        host.setAttribute(name, marks[index]);
      }
    });
    var root = getManagedRoot(host);
    Array.prototype.forEach.call(root ? root.querySelectorAll("[data-fy-probe]") : [], function (probe) {
      probe.parentNode.removeChild(probe);
    });
  }

  /* 그린 뒤 맞춤 — 단계와 차례를 여기 한 곳에서 정한다(PLAN-SIMPLIFY-001 R1a). 진입점은 길 이름으로 runFits를 부른다.
   * 단계는 아래 차례대로만 돈다. 길은 그 가운데 제가 도는 단계를 고른다(차례는 고르지 않는다).
   *   each  바탕 요소마다 한 번(tryEach). 참을 돌려주면 다시 칠한 것이다
   *   batch 묶음으로 한 번(tryFit — 던지면 되돌리고 반씩 다시). paints면 다시 칠한 바탕 요소 목록을 돌려준다
   *   only  이 단계가 맡는 바탕 요소만 */
  var FIT_STEPS = [
    /* 받은 글꼴로 기기 글꼴 노드를 다시 잰다(웹 글꼴 도착) */
    { name: "face", only: deviceRootOf, each: function (host, pass) {
      refitDrawnShapes(host, STATE.get(host), pass);
    } },
    /* 디자인의 var()·inherit 글꼴 모양은 붙은 뒤에야 읽힌다 — 달라졌으면 다시 잰다 */
    { name: "shapes", each: function (host, pass) {
      var state = STATE.get(host);
      if (state) { refitDrawnShapes(host, state, pass); }
    } },
    /* 문자 재료 맞춤(ADR-032) — 새 나무에서만 여기(길 fresh). 자리 맞춤 앞이라 나누기 맞춤이 방금 낸 잎을 보고 옮긴다(잎 없이 기기
     * 글자를 맞춘 뒤 잎을 내면 디자인 길과 자리가 달라진다). 감시를 걸기 앞이기도 하다. 이미 선 나무는 맨 끝의 remap */
    { name: "glyphs", each: applyGlyphMappings },
    /* 자리: 고정 모양의 합친 노드 → 네모꼴 머리 음절(2층 재귀) → 네모꼴의 기본이 아닌 나누기 */
    { name: "head", batch: fitHeadSyllables },
    /* 네모꼴 나누기만 — 기기 글꼴 바탕 요소(표준 맞춤이 덮었거나 잎을 새로 냈을 때) */
    { name: "splits", only: deviceRootOf, batch: fitSquareSplits },
    /* 굵기: 원소 획 역보정 */
    { name: "strokes", batch: balanceElementStrokes },
    /* 칠: 벡터 자소, 자소판 칸 */
    { name: "vector", batch: paintVectorJamo, paints: true },
    { name: "cells", batch: paintSpriteCells, paints: true },
    /* 문자 재료 맞춤 — 이미 선 나무는 자리 맞춤 뒤다. 나누기 맞춤이 낡은 잎 사상을 먼저 걷거나 고친 다음에 후보를 다시 읽는다(앞에
     * 두면 맞춤을 끈 바탕 요소의 잎이 옛 사상대로 남는다). 두 자리는 뜻이 다르다 — 하나로 모으는 시험판은 어느 쪽으로 모아도 기존
     * 시험이 떨어졌다(2026-11-14, docs/NOTES/design-review-followup-2026-11.md) */
    { name: "remap", each: applyGlyphMappings, paints: true }
  ];
  var FIT_ROUTES = {
    /* 새 나무 하나의 마무리(finishRenderJob) — 감시를 걸기 앞 */
    fresh: ["shapes", "glyphs"],
    /* 묶음의 모든 나무를 넣은 뒤(runRenderJobs) */
    render: ["head", "strokes", "vector", "cells"],
    /* 구조가 같아 다시 그리지 않은 바탕 요소(checkHosts) */
    restyle: ["shapes", "head", "strokes", "vector", "cells", "remap"],
    /* 웹 글꼴 도착(refitFaces — 글자 후보가 없는 문서는 한 묶음으로, 있으면 바탕 요소마다) */
    refit: ["face", "splits", "remap"],
    /* 웹 글꼴 refit 때 떨어져 있다가 다시 붙음(flushRefitWait) */
    reattach: ["shapes", "splits", "remap"],
    /* display: none 안이라 미뤄 둔 상자가 보임(resumeDeferred) */
    resume: ["head", "strokes"],
    /* 문자 재료 맞춤이 잎을 새로 낸 뒤(applyGlyphMappings) */
    leaves: ["splits"],
    /* 씨앗을 다시 적은 뒤(applyJamoSeeds) */
    seeds: ["remap"],
    /* 자소판·칸 도착, 움직임 줄이기 바뀜(§27) */
    cells: ["cells"]
  };

  function deviceRootOf(host) {
    var state = STATE.get(host);
    var face = state && state.options.fontMeta.face;
    return face === "device" || face === "mixed" ? getManagedRoot(host) : null;
  }

  /* 길 하나를 돈다. 다시 칠한 바탕 요소를 돌려준다(restyle 알림에 쓴다). each 단계에서 던진 바탕 요소는 이번 회차의 남은 단계를
   * 건너뛴다. 예외는 failures에 모은다 — 던지는 것은 부른 쪽이 한다(throwFailures). thrown(Set)을 주면 어느 단계에서든 던진
   * 바탕 요소를 거기 담는다(묶음 단계는 혼자서도 던진 것만) */
  function runFits(route, hosts, failures, thrown) {
    var wanted = FIT_ROUTES[route];
    var pass = { route: route };
    var repainted = [];
    var seen = new Set();
    var painted = function (host) {
      if (!seen.has(host)) {
        seen.add(host);
        repainted.push(host);
      }
    };
    FIT_STEPS.forEach(function (step) {
      if (wanted.indexOf(step.name) < 0) {
        return;
      }
      var targets = step.only ? hosts.filter(step.only) : hosts;
      if (step.batch) {
        var result = tryFit(step.batch, targets, failures, thrown);
        if (step.paints) { (result || []).forEach(painted); }
        return;
      }
      var done = tryEach(targets, function (host) {
        if (step.each(host, pass) && step.paints) { painted(host); }
      }, failures);
      if (done.length !== targets.length) {
        var dropped = new Set(targets);
        done.forEach(function (host) { dropped.delete(host); });
        hosts = hosts.filter(function (host) { return !dropped.has(host); });
        if (thrown) { dropped.forEach(function (host) { thrown.add(host); }); }
      }
    });
    if (DEVICE_FITS && /^(render|restyle|refit|resume|reattach|seeds)$/.test(route)) {
      tryEach(hosts, function (host) {
        var update = DEVICE_FITS.get(host);
        if (update) { update(); }
      }, failures);
    }
    return repainted;
  }

  /* 일감 모으기도 한 바탕 요소에서 끊지 않는다 */
  function renderEach(hosts, reason, extra) {
    var failures = [];
    var jobs = [];
    tryEach(hosts, function (host) { jobs.push(createRenderJob(host, undefined, reason, extra)); }, failures);
    tryStep(function () { runRenderJobs(jobs); }, failures);
    throwFailures(failures);
  }

  /* Batched: stamp every host's font surface, then read every host's style,
   * then build and write. Reading between writes would force one style
   * recalculation per host (each including the previous host's new jamo
   * tree); this order needs one. Render events fire after all writes so a
   * listener never sees a half-applied batch. */
  function runRenderJobs(jobs) {
    var failures = [];
    var live = tryEach(jobs, function (job) {
      if (!job.style) {
        setResolvedFontSurface(job.host, job.options.font, job.options.hostMode);
        stampAnimateSurface(job.host, job.options.animate);
      }
    }, failures);
    live = tryEach(live, function (job) {
      if (!job.style) {
        job.style = resolveJobStyle(job);
      }
    }, failures);
    /* 넘겨받은 정적 요소: 모두 적은 뒤 다시 읽는다 */
    tryEach(live.filter(function (job) { return job.chosen && writeStaticChoices(job); }), function (job) {
      job.style = resolveJobStyle(job);
    }, failures);
    /* 선택도 쓰기 전에 문서마다 한 번 읽는다 — Chromium은 선택이 없을 때(새로 연 페이지) rangeCount를 읽을 때마다 앞 바탕 요소가
     * 더럽힌 배치를 다시 계산해, 바탕 요소마다 읽으면 묶음 하나가 배치를 N번 강제한다. 같은 원문을 다시 그리는 바탕 요소가 있을 때만 */
    var selections = new Map();
    tryEach(live, function (job) {
      var previous = STATE.get(job.host);
      job.stroke = !previous && job.style.resolved && fixedLayout(job.style.fontMeta) ? firstStroke(job.host) : 0;
      if (live.length > 1 && !previous && !job.chosen && !job.handoff && job.style.resolved && !job.options.jamoSet) {
        job.firstPositions = firstTitlePositions(job);
      }
      var doc = job.host.ownerDocument;
      var prior = previous || job.handoff;
      if (doc && !selections.has(doc) && prior && (prior.source === job.source || (previous && reuseGlyphsOn())) && getManagedRoot(job.host)) {
        selections.set(doc, selectionSnapshot(doc));
      }
    }, failures);
    /* 글자 후보 변수(--fy-*-glyph-candidate·-text)는 넣은 자모 노드의 계산 값이라 읽으면 스타일 계산을 강제한다. 바탕 요소마다
     * 넣은 바로 뒤에 읽으면 다음 바탕 요소가 또 더럽혀 묶음 하나가 강제 계산을 N번 한다(Chrome 155, 바탕 요소 60개 묶음 중앙 98 → 78ms) —
     * 모두 넣은 뒤 한 번에 읽는다. 바탕 요소마다의 차례(문자 재료 맞춤 → 감시 → 등록 → 대기)는 그대로다 */
    var fresh = [];
    var measurePass = {};
    /* 바깥 바탕 요소를 그리면 그 안의 바탕 요소는 문서에서 빠진다. 버려진 것은 그리지 않는다. 문서에 있던 것만 가린다 — 처음부터 떨어져
     * 있던 나무에서는 버린 것인지 알 수 없어 둘 다 그린다 */
    var attached = new Set(live.filter(function (job) { return job.host.isConnected; }));
    var dropped = function (job) { return attached.has(job) && !job.host.isConnected; };
    live = tryEach(live, function (job) {
      if (dropped(job)) { return; }
      var before = STATE.get(job.host);
      var state = commitRenderJob(job, selections.get(job.host.ownerDocument) || null, measurePass);
      if (state !== before) {
        fresh.push([job.host, state]);
      }
    }, failures).filter(function (job) { return !dropped(job); });
    tryEach(fresh, function (entry) {
      /* 같은 묶음에서 다시 그려 새 state가 섰으면 앞 것은 건너뛴다(감시가 남지 않게) */
      if (STATE.get(entry[0]) === entry[1]) {
        finishRenderJob(entry[0], entry[1]);
      }
    }, failures);
    /* 넣은 뒤 한꺼번에: 자리 → 굵기 → 칠(FIT_ROUTES.render) → 알림 */
    var hosts = live.map(function (job) {
      return job.host;
    });
    runFits("render", hosts, failures);
    KEPT_GLYPHS = null;
    undoPrefits(failures);
    hosts.forEach(markFitted);
    tryEach(hosts, keepBeat, failures);
    tryEach(hosts, watchRest, failures);
    tryEach(live, function (job) {
      /* 작업실은 알림을 받은 쪽이 고친 나무도 다음 이동에 쓰지 않는다. */
      if (job.preview) { job.preview.watch(); }
      dispatchRender(job.host, job.reason);
    }, failures);
    tryEach(hosts, autoload, failures);
    /* 고른 채 다시 그린 바탕 요소(새 root)에 강조를 다시 비춘다 */
    tryEach(hosts, function (host) {
      refreshSelectionMarks(host.ownerDocument);
    }, failures);
    throwFailures(failures);
    return hosts;
  }

  function sameJamoSeedOptions(left, right) {
    if (left === right) { return true; }
    if (!left || !right) { return false; }
    var keys = Object.keys(left);
    return keys.length === Object.keys(right).length && keys.every(function (key) { return left[key] === right[key]; });
  }

  /* ── 글자 재사용(FontKkuConfig.reuseGlyphs, 실험 — 기본 꺼짐) ──
   * 원문이 바뀌면 관리 나무를 통째로 새로 만든다. 300자의 끝 글자 하나를 바꿔도 모든 노드의 스타일을 다시 계산한다. 이 설정을 켜면 앞
   * 원문과 같은 자리에 같은 글자가 있는 칸은 그대로 두고 달라진 칸만 새로 지어 바꿔 끼운다. 맞춤은 줄이지 않는다 — 여느 다시 그리기처럼
   * 모든 노드를 읽고, 남긴 노드에서 읽은 값이 지난번과 같을 때만 쓰기를 건너뛴다(sameKeptFit). 그래서 페이지 CSS가 글자 차례로 값을
   * 바꿔도 새로 지은 나무와 같다. 글자 하나의 모양이 다른 글자에 기대는 길(네모꼴의 자리 맞춤, 디자인, 씨앗, 문자 후보)과 처음부터 다시
   * 돌아야 하는 움직임은 맡지 않는다. 반례는 PLAN-ENGINE-001 E6 */
  var KEPT_GLYPHS = null;
  var KEPT_FITS = typeof WeakMap === "function" ? new WeakMap() : null;

  function reuseGlyphsOn() {
    return Boolean(KEPT_FITS) && pageConfig("reuseGlyphs") === true;
  }

  /* 이번 묶음에서 남긴 글자의 노드이고 맞춤에 쓰는 수가 지난번과 모두 같으면 참 */
  function sameKeptFit(node, step, read) {
    if (!reuseGlyphsOn()) {
      return false;
    }
    var fits = KEPT_FITS.get(node);
    if (!fits) {
      fits = {};
      KEPT_FITS.set(node, fits);
    }
    /* 문자열을 만들지 않고 이미 읽은 값을 쓴다. 획은 굵기 끝자리까지, 합친 노드는 가로와 세로를 모두 본다. */
    var old = fits[step];
    var same = old && (step === "strokes" ? old.w === read.w && sameStrokeRead(old, read) :
      old[0] === read[0] && old[1] === read[1]);
    fits[step] = read;
    var glyph = same && KEPT_GLYPHS ? node.closest('[part="glyph"]') : null;
    return Boolean(glyph) && KEPT_GLYPHS.has(glyph);
  }

  /* 자모와 바깥 칸이 그대로여도 그 안에서 획이 빠지거나 공백에 글이 끼어들 수 있다.
   * 기존 관찰자가 본 구조·글 편집만 기억한다. 바탕 요소에 직접 덧붙인 원문과 스타일 변경은 제외한다. */
  function noteTreeEdits(state, records) {
    if (state.treeEdited) { return; }
    for (var i = 0; i < records.length; i += 1) {
      var change = records[i];
      if (change.type !== "attributes" && (!state.root.contains || state.root.contains(change.target))) {
        state.treeEdited = true;
        return;
      }
    }
  }

  /* 시험 음절을 넣을 때나 같은 작업에서 곧바로 다시 그릴 때는 아직 관찰자가 받지 못한 변경도 있다. */
  function takeHostChanges(state) {
    var observer = state.observer;
    var pending = observer && observer.takeRecords ? observer.takeRecords() : [];
    noteTreeEdits(state, pending);
    return pending;
  }

  function canReuseGlyphs(host, job, previous, options, selection) {
    var style = job.style;
    var meta = options.fontMeta;
    var before = previous && previous.options;
    return Boolean(previous) && reuseGlyphsOn() && !previous.treeEdited && previous.source !== job.source && host.isConnected &&
      style.resolved && !previous.unresolved && !unrenderedHost(host) &&
      before.font === options.font && before.fontExplicit === options.fontExplicit && before.hostMode === options.hostMode &&
      before.jamoSet === options.jamoSet && before.strokeDepth === options.strokeDepth && sameStructure(style, before) &&
      meta.face === "element" && drawnFaceMeta(meta, options.jamoSet) === meta && Boolean(fixedLayout(meta)) && !meta.design &&
      !options.jamoSeeds && !before.jamoSeeds && before.seed === options.seed && !options.animate && !before.animate &&
      !(DYNAMIC_PROGRAMS && DYNAMIC_PROGRAMS.has(host)) && !(USAGE_PARTS && USAGE_PARTS.has(host)) &&
      !(DYNAMIC_SOURCES && DYNAMIC_SOURCES.has(host)) && !GLYPH_MATERIAL_CSS.has(host) &&
      /* 나무를 바꾸면 그 안의 선택은 접힌다. 남긴 노드에서는 접히지 않으니 선택이 든 바탕 요소는 새로 짓는다 */
      !(selection && (selection.multiple || host.contains(selection.anchorNode) || host.contains(selection.focusNode))) &&
      intactMirror(getSrSourceNode(host), previous.source);
  }

  /* 바깥 글자 칸이 남았어도 그 안의 자모가 빠졌거나 바뀌면 처음부터 짓는다. */
  function intactGlyph(drawn, glyph) {
    if (drawn.nodeType !== 1 || drawn.getAttribute("part") !== "glyph" || drawn.dataset.source !== glyph.source ||
        drawn.childNodes.length !== 1) {
      return false;
    }
    if (glyph.kind !== "hangul") {
      return drawn.firstChild.nodeType === 1 && hasPart(drawn.firstChild, "content") && drawn.firstChild.textContent === glyph.source;
    }
    if (drawn.firstChild.nodeType !== 1 || !hasPart(drawn.firstChild, "glyph-body")) { return false; }
    var display = resolveDisplay(glyph);
    var letters = drawn.querySelectorAll('[part~="jamo"]');
    var at = 0;
    return ["head", "choseong", "jungseong", "jongseong"].every(function (role) {
      return (display[role] || []).every(function (value) {
        var letter = letters[at++];
        return letter && hasPart(letter, role) && letter.dataset.jamoRole === role && letter.dataset.jamo === value &&
          letter.firstChild && letter.firstChild.nodeType === 3 && letter.firstChild.data === value;
      });
    }) && at === letters.length;
  }

  /* 선 나무가 지난 원문의 모델 그대로인가 — 페이지가 노드를 빼거나 더했으면 재사용하지 않는다. 줄마다 [줄 노드, 자식 노드들] */
  function drawnLines(root, model) {
    if (root.childNodes.length !== model.lines.length || root.querySelector("[data-fy-glyph-mapped], [data-fy-glyph-status], [data-fy-probe]")) {
      return null;
    }
    var same = model.lines.every(function (line, at) {
      var lineNode = root.childNodes[at];
      return lineNode.nodeType === 1 && lineNode.getAttribute("part") === "line" && lineNode.childNodes.length === line.children.length &&
        line.children.every(function (child, index) {
          var node = lineNode.childNodes[index];
          if (node.nodeType !== 1 || node.getAttribute("part") !== child.type) {
            return false;
          }
          return child.type !== "word" || (node.childNodes.length === child.children.length &&
            child.children.every(function (glyph, order) {
              return intactGlyph(node.childNodes[order], glyph);
            }));
        });
    });
    return same ? root : null;
  }

  function wordGlyphs(child) {
    return child && child.type === "word" ? child.children.length : 0;
  }

  function sameGlyphAt(previous, glyph) {
    return previous.source === glyph.source && previous.kind === glyph.kind;
  }

  /* 줄·낱말·낱말 안의 차례와 공백을 뺀 전체 차례가 모두 같은 글자만 남길 수 있다.
   * 하나도 없으면 지난 나무를 훑거나 버릴 글자 칸을 먼저 짓지 않는다. */
  function hasGlyphCandidate(before, after) {
    var previous = 0;
    var next = 0;
    for (var i = 0; i < before.lines.length && i < after.lines.length; i += 1) {
      var old = before.lines[i].children;
      var line = after.lines[i].children;
      for (var j = 0; j < old.length || j < line.length; j += 1) {
        var left = wordGlyphs(old[j]);
        var right = wordGlyphs(line[j]);
        if (previous === next) {
          for (var k = 0; k < left && k < right; k += 1) {
            if (sameGlyphAt(old[j].children[k], line[j].children[k])) { return true; }
          }
        }
        previous += left;
        next += right;
      }
    }
    return false;
  }

  /* 달라진 칸만 바꿔 끼운다. 새 나무를 통째로 짓지 않고, 바꿀 글자만 든 나무(draft)를 짓는다. 남긴 글자가 없으면 null(여느 길로).
   * 돌려주는 것: 남긴 글자 칸들 */
  function patchGlyphs(host, root, before, after, options, hint) {
    var kept = [];
    var draft = createSpan("root");
    var drafts = { fixed: fixedLayout(options.fontMeta), nodes: new Map() };
    var steps = [];
    var order = [0, 0];
    /* 실제 교체는 아래에서 한꺼번에 한다. 그때까지 자식 목록을 직접 읽고 지울 노드만 남긴다. */
    var remove = function (parent, node) {
      steps.push(function () { parent.removeChild(node); });
    };
    var fresh = function (glyph, index) {
      var node = renderGlyph(glyph, index, drafts);
      draft.appendChild(node);
      return node;
    };
    var build = function (child, at) {
      if (child.type !== "word") {
        return renderSpace(child);
      }
      var word = renderWord(at);
      child.children.forEach(function (glyph, index) { word.appendChild(renderGlyph(glyph, order[1] + index, drafts)); });
      draft.appendChild(word);
      return word;
    };
    after.lines.forEach(function (line, at) {
      var old = before.lines[at];
      var lineNode = old ? root.childNodes[at] : null;
      var nodes = lineNode ? lineNode.childNodes : [];
      if (!lineNode) {
        lineNode = renderLine(line);
        steps.push(function () { root.appendChild(lineNode); });
      } else if (Boolean(line.children.length) !== Boolean(old.children.length)) {
        steps.push(function () {
          if (line.children.length) { lineNode.removeAttribute("data-empty"); } else { lineNode.setAttribute("data-empty", "true"); }
        });
      }
      line.children.forEach(function (child, index) {
        var was = old ? old.children[index] : null;
        var node = nodes[index];
        if (was && was.type === child.type && child.type !== "word" && was.kind === child.kind && was.count === child.count) {
          return;
        }
        if (was && was.type === "word" && child.type === "word") {
          var glyphs = node.childNodes;
          child.children.forEach(function (glyph, offset) {
            var drawn = glyphs[offset];
            if (drawn && order[0] === order[1] && sameGlyphAt(was.children[offset], glyph)) {
              kept.push(drawn);
              return;
            }
            var next = fresh(glyph, order[1] + offset);
            steps.push(function () { if (drawn) { node.replaceChild(next, drawn); } else { node.appendChild(next); } });
          });
          for (var g = child.children.length; g < glyphs.length; g += 1) {
            remove(node, glyphs[g]);
          }
        } else {
          var made = build(child, index);
          steps.push(function () { if (node) { lineNode.replaceChild(made, node); } else { lineNode.appendChild(made); } });
        }
        order[0] += wordGlyphs(was);
        order[1] += wordGlyphs(child);
      });
      for (var n = line.children.length; n < nodes.length; n += 1) {
        order[0] += wordGlyphs(old.children[n]);
        remove(lineNode, nodes[n]);
      }
    });
    for (var i = after.lines.length; i < root.childNodes.length; i += 1) {
      remove(root, root.childNodes[i]);
    }
    if (!kept.length) {
      return null;
    }
    /* 새 칸이 여럿일 때만 그 안에서 같은 획을 모은다. 남겨 둘 칸은 틀로 쓰지 않는다. */
    var copies = hint && order[1] > kept.length + 1 && ELEMENT_UNITS ? new Map() : null;
    buildElementNodes(draft, options.fontMeta, host.ownerDocument, null, copies);
    /* 새 칸만 붙이기 전에 먼저 맞춘다. 붙인 뒤에는 남긴 칸과 함께 실제 굵기를 다시 확인한다. */
    if (hint) {
      var plans = copies && copies.size ? prefitPlans(copies) : null;
      prefitFromStamps(draft, options.fontMeta, hint.width / hint.size, hint, plans);
      if (plans) { finishStrokeCopies(plans); }
    }
    steps.forEach(function (step) { step(); });
    return kept;
  }

  function reuseGlyphs(host, job, previous, options, selection) {
    if (!canReuseGlyphs(host, job, previous, options, selection)) {
      return null;
    }
    var root = getManagedRoot(host);
    if (!root || root !== previous.root) { return null; }
    var before = buildTextModel(previous.source, options.depthOptions);
    var after = buildTextModel(job.source, options.depthOptions);
    if (!hasGlyphCandidate(before, after) || !drawnLines(root, before)) {
      return null;
    }
    var outerDocument = renderDocument;
    var outerSprite = renderSpriteMaterial;
    renderDocument = host.ownerDocument;
    renderSpriteMaterial = false;
    var kept;
    try {
      renderHost = host;
      kept = patchGlyphs(host, root, before, after, options, previous.strokeHint);
    } finally {
      renderHost = null;
      renderDocument = outerDocument;
      renderSpriteMaterial = outerSprite;
    }
    if (!kept) {
      return null;
    }
    var mirror = getSrSourceNode(host);
    mirror.textContent = job.source;
    /* 여느 길의 replaceChildren(root, srNode)과 같은 자식만 남긴다 — 덧붙인 글(host.append)은 이미 원문에 들어갔다. root는 옮기지
     * 않는다(옮기면 남긴 노드의 스타일을 모두 다시 계산한다) */
    Array.prototype.slice.call(host.childNodes).forEach(function (node) {
      if (node !== root && node !== mirror) { host.removeChild(node); }
    });
    if (host.firstChild !== root) { host.appendChild(mirror); }
    KEPT_GLYPHS = KEPT_GLYPHS || new WeakSet();
    kept.forEach(function (glyph) { KEPT_GLYPHS.add(glyph); });
    return root;
  }

  /* 속성 변경을 먼저 처리하면 같은 차례에 끼운 자식의 변경 알림은 관찰자를 끌 때 사라진다.
   * text가 덮은 글과 이미 읽은 줄바꿈만 치운다. 관리 트리와 프레임워크의 주석은 옮기지 않는다. */
  function consumePendingChildren(host, root, mirror) {
    if (!host.childNodes || host.childNodes.length <= 2) { return; }
    var extra = Array.prototype.filter.call(host.childNodes, function (node) {
      return node !== root && node !== mirror && (node.nodeType === 1 || node.nodeType === 3);
    });
    if (attributeText(host) !== null || extra.some(function (node) {
      return node.localName === "br" || (node.querySelector && node.querySelector("br"));
    })) {
      extra.forEach(function (node) {
        if (node.parentNode === host) { host.removeChild(node); }
      });
    }
  }

  /* 작업실이 출처를 관찰하며 같은 자모의 위치만 거듭 바꾼 경우다.
   * 새 글자를 그리거나 선택을 옮길 수 있는 조건에서는 나무를 다시 만든다. */
  function canKeepPreview(host, previous, options, style, selection) {
    if (!USAGE_PARTS || !USAGE_PARTS.has(host) || previous.treeEdited || previous.unresolved || !style.resolved ||
        !host.isConnected || previous.borrowed || previous.root !== getManagedRoot(host) ||
        previous.options.fontMeta.inkBoxes !== style.fontMeta.inkBoxes ||
        options.jamoSeeds || options.seed || options.animate || previous.options.animate || options.jamoSet ||
        GLYPH_MATERIAL_CSS.has(host) || (DYNAMIC_PROGRAMS && DYNAMIC_PROGRAMS.has(host)) ||
        (DYNAMIC_SOURCES && DYNAMIC_SOURCES.has(host))) { return false; }
    if (selection && (selection.multiple || host.contains(selection.anchorNode) || host.contains(selection.focusNode))) {
      return false;
    }
    return !unrenderedHost(host) && typeof host.getAnimations === "function" &&
      !host.getAnimations({ subtree: true }).length;
  }

  function commitRenderJob(job, selection, measurePass) {
    var host = job.host;
    var previous = STATE.get(host);
    var segmenter = currentSegmenter();
    var sameSegmentation = previous && previous.segmenter === segmenter;
    if (!previous && !job.handoff && getManagedRoot(host)) {
      releaseLegacyLabel(host);
    }
    var observer = previous && previous.observer;
    if (previous && (!observer || !observer.takeRecords)) { previous.treeEdited = true; }
    if (observer) {
      takeHostChanges(previous);
      observer.disconnect();
      previous.observer = undefined;
    }

    var style = job.style;
    var options = Object.assign({}, job.options, {
      expressionMode: style.expressionMode,
      depthOptions: style.depthOptions,
      fontMeta: style.fontMeta,
      styleStrokeDepth: style.strokeDepth || null
    });

    options.setRevision = jamoSetRevision(options);

    /* Presentation-only attribute edits retain the managed tree and its event
     * listeners. Explicit render/refresh still rebuild as their contract promises.
     * A sprite paint change alone (animate cycle·shine added or removed) is
     * presentation too: setHostContract restamps it and the cells repaint below. */
    /* 떨어져 있는 동안 함수가 바뀐 바탕 요소는 이전 그림을 물려받지 않는다. 표시는 여기서 지운다 — 어느 길로 다시 그렸든 새 함수로 그린
     * 것이라, 남겨 두면 다음 스타일 검사가 한 번 더 그리며 JS 옵션(render(host, { font, seed }))을 잃는다 */
    var rebound = Boolean(DYNAMIC_STALE && DYNAMIC_STALE.delete(host));
    var moved = job.preview && job.preview.reuse && sameSegmentation &&
      canKeepPreview(host, previous, options, style, selection);
    var retainedRoot = !rebound && sameSegmentation && (moved || job.reason === "attribute") && previous.source === job.source &&
      previous.options.font === options.font && previous.options.fontExplicit === options.fontExplicit &&
      previous.options.jamoSet === options.jamoSet && previous.options.strokeDepth === options.strokeDepth &&
      sameStructure(style, previous.options, !moved) &&
      sameJamoSeedOptions(previous.options.jamoSeeds, options.jamoSeeds) && previous.options.seed === options.seed &&
      getManagedRoot(host);
    var retainedMirror = retainedRoot && getSrSourceNode(host);
    if (retainedRoot && intactMirror(retainedMirror, job.source)) {
      consumePendingChildren(host, retainedRoot, retainedMirror);
      /* 칸 계약 그림 세트가 걸린 트리는 SVG 재료로 지었다 — 움직임(animate) 같은 속성만 바꿔도 data-fy-face를 그대로 둔다.
       * 날것의 글꼴 값(element)을 다시 찍으면 SVG 획 규칙이 풀려 경로가 검게 채워진다. */
      options.fontMeta = drawnFaceMeta(options.fontMeta, options.jamoSet);
      setHostContract(host, job.source, options, retainedRoot);
      previous.options = options;
      previous.snapshot = snapshotOptions(host, options.hostMode);
      previous.unresolved = !style.resolved;
      observeHost(host, previous, observer);
      rememberRoot(host, previous);
      return previous;
    }

    var patchedRoot = !rebound && sameSegmentation && reuseGlyphs(host, job, previous, options, selection);
    if (patchedRoot) {
      clearDeferredHost(host);
      setHostContract(host, job.source, options, patchedRoot);
      var patched = {
        source: job.source,
        segmenter: segmenter,
        options: options,
        hostMode: options.hostMode,
        snapshot: snapshotOptions(host, options.hostMode),
        unresolved: false,
        observer: undefined,
        root: patchedRoot
      };
      if (previous.strokeHint) { patched.priorStrokeHint = previous.strokeHint; }
      STATE.set(host, patched);
      rememberRoot(host, patched);
      SELECT_UNITS.delete(host);
      return patched;
    }

    /* The tree is built detached and swapped in with one replaceChildren. */
    var outerDocument = renderDocument;
    var outerSprite = renderSpriteMaterial;
    renderDocument = host.ownerDocument || null;
    renderSpriteMaterial = Boolean(options.fontMeta) && options.fontMeta.material === "sprite";
    var root;
    var srNode;
    try {
      root = renderTextModel(job.source, options.depthOptions, fixedLayout(options.fontMeta));
      srNode = createSpan("sr-source", job.source);
    } finally {
      renderDocument = outerDocument;
      renderSpriteMaterial = outerSprite;
    }
    root.dataset.fyRoot = "true";
    root.setAttribute("aria-hidden", "true");
    /* 런타임이 그린 root만 자모 단위로 고른다 — 정적 HTML(런타임 없음)은 코어 CSS의 user-select: none 그대로다(선택·복사 절) */
    root.dataset.fySelect = "jamo";
    srNode.dataset.fySr = "true";
    /* 브라우저의 페이지 번역이 원문 거울을 바꾸면 런타임이 원문으로 다시 그리고, 번역기가 그것을 또 번역해 끝나지 않는다. 런타임이
     * 만든 두 노드만 뺀다 — 되돌릴 런타임이 없는 정적 HTML에는 두지 않는다 */
    root.setAttribute("translate", "no");
    srNode.setAttribute("translate", "no");
    var boxSet = boxJamoSet(options.fontMeta, options.jamoSet);
    var borrowed = null;
    var copies;
    if (options.borrowedExpired) { delete options.borrowedExpired; }
    options.fontMeta = drawnFaceMeta(options.fontMeta, options.jamoSet);
    if (options.jamoSeeds) {
      prepareJamoSeeds(root, options.jamoSeeds, options.seed === undefined || options.seed === null ? "" : String(options.seed));
    }
    if (options.fontMeta && options.fontMeta.face === "device") {
      fitFaceNodes(root, options.fontMeta, host.ownerDocument, null, measurePass);
    } else if (options.fontMeta && options.fontMeta.face === "mixed") {
      renderSquareWhole = squareWholeVowels(host, options);
      renderHost = host;
      try {
        borrowed = buildElementNodes(root, options.fontMeta, host.ownerDocument, boxSet);
        if (borrowed && !host.isConnected) { options.borrowedExpired = true; }
      } finally {
        renderHost = null;
        renderSquareWhole = false;
      }
      fitFaceNodes(root, options.fontMeta, host.ownerDocument, null, measurePass);
    } else if (options.fontMeta && (options.fontMeta.face === "element" || options.fontMeta.face === "svg")) {
      renderSquareWhole = squareWholeVowels(host, options);
      renderHost = host;
      try {
        if ((previous || job.source.length > 1) && host.isConnected && ELEMENT_UNITS && options.fontMeta.face === "element") { copies = new Map(); }
        buildElementNodes(root, options.fontMeta, host.ownerDocument, boxSet, copies);
      } finally {
        renderHost = null;
        renderSquareWhole = false;
      }
    }

    var guess = null;
    var cellSource;
    var titles;
    var newTitle = !previous && !job.handoff && !options.jamoSet && host.isConnected && HAS_WEAKREF &&
      typeof document !== "undefined" && host.ownerDocument === document;
    var strokeSamples;
    var comparable = previous && previous.root && host.isConnected && previous.options.font === options.font &&
      sameStructure(style, previous.options, true);
    var deferredStrokes = copies && copies.size ? prefitPlans(copies) : null;
    if (host.isConnected && vectorSetFor(options)) {
      eachVectorJamo(root, options.fontMeta, prepareVectorCell);
    } else if (style.spriteSource) {
      cellSource = style.spriteSource;
    } else if (comparable) {
      strokeSamples = prefitStrokes(root, previous, options.fontMeta, deferredStrokes);
    } else if (job.stroke && (guess = strokeGuess(host.ownerDocument, options.font))) {
      prefitFromStamps(root, options.fontMeta, job.stroke, null, deferredStrokes);
    } else if (newTitle && !job.chosen && style.resolved) {
      if (job.firstPositions) { guess = strokeGuess(host.ownerDocument, options.font); }
      titles = prefitTitle(host, root, options, guess && job.firstPositions, deferredStrokes);
    }
    if (deferredStrokes) { finishStrokeCopies(deferredStrokes); }
    clearDeferredHost(host);
    setHostContract(host, job.source, options, root);
    var priorCells;
    if (cellSource) {
      if (newTitle && options.fontMeta.spriteWeights && SPRITE_CELL_SHEETS.size && spriteCellEngine(document.defaultView) === "blink") {
        /* 굵기 보정 도장을 찍은 뒤에야 실제 자소판의 행 수가 정해진다. */
        cellSource = spriteSource(computedStyleFor(host)) || cellSource;
      }
      priorCells = prefillSpriteCells(root, cellSource, comparable ? previous : null, options.fontMeta, newTitle);
    }
    if (job.chosen) {
      host.removeAttribute("data-fy-composition-preset");
      host.removeAttribute("data-fy-composition-axes");
      host.removeAttribute("data-fy-jamo-depth");
    }
    var prior = previous || job.handoff;
    var kept = prior && prior.source === job.source ? keepSelectionPoints(host, selection, segmenter, job.source) : null;
    host.replaceChildren(root, srNode);
    if (kept) {
      restoreSelectionPoints(kept, root);
    }

    var state = {
      source: job.source,
      segmenter: segmenter,
      options: options,
      hostMode: options.hostMode,
      snapshot: snapshotOptions(host, options.hostMode),
      unresolved: !style.resolved,
      observer: undefined,
      root: root
    };
    if (titles) { state.titlePositions = titles; }
    if (strokeSamples) { state.strokeSamples = strokeSamples; }
    /* 새 나무를 실제로 잴 때까지만 직전 편집의 값을 넘긴다. 숨긴 바탕의 측정값으로 쓰지 않는다. */
    if (comparable && previous.strokeHint && (previous.source !== job.source || previous.strokeHint.widths)) {
      state.priorStrokeHint = previous.strokeHint;
    }
    if (priorCells) {
      state.spriteSheet = previous.spriteSheet;
      state.spriteHint = priorCells;
      state.spriteImages = previous.spriteImages;
    }
    STATE.set(host, state);
    if (job.handoff) { markRetiredTitle(host, false); }
    if (OWNER_KEY) { Object.defineProperty(root, OWNER_KEY, { value: OWN_ROOTS }); }
    rememberRoot(host, state);
    if (!previous) {
      HANDED_OFF.delete(host);
      if (typeof host.addEventListener === "function") { host.addEventListener(RENDER_EVENT, followRoot, true); }
    }
    if (previous && (!sameSegmentation || previous.source !== job.source)) { SELECT_UNITS.delete(host); }
    /* 새 트리가 같은 칸을 쓸 수 있어 먼저 연결하고 지난 트리의 몫을 놓는다. */
    if (borrowed && borrowed.size) { state.borrowed = retainBorrowedSheets(host, borrowed); }
    if (previous && previous.borrowed) { releaseBorrowedSheets(previous.borrowed); }
    if (guess && guess.check) { checkGuess(guess, root); }
    /* 문자 재료 맞춤·감시·등록은 묶음의 모든 바탕 요소를 넣은 뒤 finishRenderJob이(runRenderJobs) */
    return state;
  }

  /* 새로 그린 바탕 요소의 마무리: 문자 재료 맞춤(계산 값 읽기) → 감시 → 등록 → 대기. 맞춤이 잎을 더하는 것은 감시 앞이라 감시가 보지 않는다 */
  function finishRenderJob(host, state) {
    untrackRefitWait(host);
    var failures = [];
    runFits("fresh", [host], failures);
    throwFailures(failures);
    observeHost(host, state);
    registerHost(host);
    if (state.unresolved) {
      trackPending(host);
    } else {
      untrackPending(host);
    }
  }

  /* 글꼴 소스의 var()·inherit·상대 굵기는 글자 안에서도 달라질 수 있다. 소스를 실제로 받는 노드만 읽는다.
   * 글자 후보로 바꾼 잎은 applyGlyphMappings가 따로 확인한다. */
  function drawnFontShapes(root) {
    var values = new Map();
    var selector = '[part~="jamo"], [part="content"][data-fy-standalone], [part="leaf"]:not([data-fy-glyph-text])';
    Array.prototype.forEach.call(root.querySelectorAll(selector), function (node) {
      var weight = node.style.fontWeight;
      var style = node.style.fontStyle;
      var readWeight = weight && !PLAIN_WEIGHT.test(weight);
      var readStyle = style && !PLAIN_STYLE.test(style);
      if (readWeight || readStyle) {
        var drawn = computedStyleFor(node);
        var owner = node.getAttribute("part") === "leaf" ? node.parentNode : node;
        var entry = values.get(owner);
        if (!entry) {
          entry = { key: "", whole: null, leaves: Object.create(null) };
          values.set(owner, entry);
        }
        var value = { weight: readWeight ? drawn.fontWeight : "", style: readStyle ? drawn.fontStyle : "" };
        entry.key += "," + value.weight + " " + value.style;
        if (owner === node) {
          entry.whole = value;
        } else {
          value.id = node.getAttribute("data-leaf-source");
          entry.leaves[node.getAttribute("data-leaf-path")] = value;
        }
      }
    });
    return values;
  }

  /* 새 나무는 떼어 둔 채 지어 맞추므로(commitRenderJob) var()·inherit는 붙은 뒤에야 읽힌다.
   * 먼저 실제 값을 한꺼번에 읽는다. 자모마다 쓰고 나서 다음 굵기를 읽으면 매번 스타일을 다시 계산한다. */
  function refitDrawnShapes(host, state, pass) {
    var meta = state.options.fontMeta;
    var refit = pass.route === "refit";
    var root = (refit || host.isConnected) && deviceRootOf(host);
    var design = root && appliedDesign(meta);
    if (!root) {
      return;
    }
    var changed = refit || (pass.route !== "fresh" && MEASURED_ROOTS.get(root) !== currentFaceGeneration(host.ownerDocument, pass));
    var dynamic = design && host.isConnected && design.materials.fonts.some(function (source) {
      return !plainShape(source);
    });
    var drawn = dynamic && drawnFontShapes(root);
    if (drawn && state.drawnShapes && !changed) {
      drawn.forEach(function (value, node) {
        if (state.drawnShapes.get(node) === value.key) { drawn.delete(node); }
      });
    }
    if (changed || (drawn && drawn.size)) {
      /* 문서나 면이 바뀌면 전부 맞춘다. 변수만 바뀌면 그 자모와 그 잎만 다시 맞춘다. */
      fitFaceNodes(root, meta, host.ownerDocument, null, pass, drawn && { byNode: drawn, all: changed });
      if (drawn && drawn.size) {
        if (!state.drawnShapes) { state.drawnShapes = new WeakMap(); }
        drawn.forEach(function (value, node) { state.drawnShapes.set(node, value.key); });
      }
    }
  }

  var RENDER_EVENT = "font-kku:render";
  var dispatchingRender = null;

  /* Render notifications also cover presentation-only attribute updates and
   * vector repaints that preserve the managed root. This event (bubbles, composed) tells the page every time,
   * with the reason: render | refresh | upgrade | connect | attribute |
   * mutation | restyle. */
  function dispatchRender(host, reason) {
    var state = STATE.get(host);
    if (!state || typeof host.dispatchEvent !== "function") {
      return;
    }
    var view = host.ownerDocument && host.ownerDocument.defaultView;
    var EventCtor = (view && view.CustomEvent) ||
      (typeof CustomEvent === "function" ? CustomEvent : null);
    if (!EventCtor) {
      return;
    }
    var event = new EventCtor(RENDER_EVENT, {
      bubbles: true,
      composed: true,
      detail: {
        reason: reason,
        font: state.options.font,
        source: state.source,
        resolved: !state.unresolved
      }
    });
    /* 전달 중 다른 창이 그릴 수도 있어 이 코어가 보내는 사건 자체만 구별한다. */
    var previous = dispatchingRender;
    dispatchingRender = event;
    try { host.dispatchEvent(event); }
    finally { dispatchingRender = previous; }
  }

  function rerender(host, reason, text) {
    return runRenderJobs([
      createRenderJob(host, text === undefined ? undefined : { text: text }, reason)
    ])[0];
  }

  // ── Change detection ───────────────────────────────────────


  /* ── §17 관찰과 다시 해석 ── MutationObserver(원문·옵션 속성), 스타일 비교(reconcileHostStyle), 묶음 다시 해석(checkHosts) */
  var CUSTOM_ELEMENT_CLASS = null;

  function isOwnCustomElement(host) {
    return CUSTOM_ELEMENT_CLASS !== null && host instanceof CUSTOM_ELEMENT_CLASS;
  }

  /* childList/characterData catch source edits. Option attributes are
   * watched here for decorators (and for <font-kku> hosts this runtime did
   * not upgrade, e.g. inside an iframe); the custom element class handles its
   * own through attributeChangedCallback. Only the host's own attributes
   * count — page code writing data-* onto generated jamo nodes is not an
   * option change. The host's class is watched on every host: a class can
   * carry render-time font metadata (a kku-look-* class switches sprite mask
   * paint through --fy-sprite-paint, ADR-017), so a class change re-resolves
   * the host's style and re-renders only when that metadata changed (a paint
   * change alone is restamped in place, reconcileHostStyle). */
  function observeHost(host, state, kept) {
    if (typeof MutationObserver !== "function") {
      return;
    }
    if (state.observer) {
      state.observer.disconnect();
    }
    var config = { childList: true, subtree: true, characterData: true, attributes: true };
    if (state.hostMode === "decorator") {
      config.attributeFilter = DECORATOR_OPTION_ATTRIBUTES.concat("class");
    } else if (!isOwnCustomElement(host)) {
      config.attributeFilter = OPTION_KEYS.concat(TEXT_ATTRIBUTE, "class");
    } else {
      config.attributeFilter = ["class"];
    }
    /* 표시만 바뀌어 같은 상태와 관리 트리를 쓰면 아까 끊어 둔 관찰자를 다시 단다. */
    var observer = kept || new MutationObserver(function (mutations) {
      handleHostMutations(host, mutations, observer);
    });
    observer.observe(host, config);
    state.observer = observer;
    watchHostStyle(host);
  }

  /* setAttribute("style", …)·cssText·removeAttribute와 프레임워크의 문자열 style은 런타임이 적은 --fy-size 같은 변수까지 지운다. 다시
   * 그리지 않고, 사라진 변수만 다시 적는다(남아 있으면 작성자가 적은 값이라도 둔다). 위 관찰자의 attributeFilter에 넣지 않는 까닭:
   * subtree라 움직임이 프레임마다 쓰는 자모 노드의 style까지 듣는다. 관찰자 하나를 모든 바탕 요소가 함께 쓰고, 떨어져 있는 동안에도 듣는다 */
  var STYLE_WATCHED = new WeakSet();
  var styleObserver = null;

  function watchHostStyle(host) {
    if (STYLE_WATCHED.has(host)) {
      return;
    }
    STYLE_WATCHED.add(host);
    styleObserver = styleObserver || new MutationObserver(function (records) {
      new Set(records.map(function (record) { return record.target; })).forEach(restoreInlineOptions);
    });
    styleObserver.observe(host, { attributes: true, attributeFilter: ["style"] });
  }

  /* 제 관찰자로 style이나 class를 지키는 페이지와 서로 되돌리면 마이크로태스크가 끝나지 않아 화면이 멈춘다 — 한 작업(task) 안에서 바탕 요소마다
   * 이 횟수까지만 다시 적고 물러선다. 넘으면 뒤의 작업에서 style이나 글·옵션이 바뀔 때까지 되찾지 않는다 */
  var RESTORE_LIMIT = 100;
  var restoreCounts = null;

  function mayRestore(host) {
    if (!restoreCounts) {
      restoreCounts = new Map();
      setTimeout(function () { restoreCounts = null; }, 0);
    }
    var count = (restoreCounts.get(host) || 0) + 1;
    restoreCounts.set(host, count);
    return count <= RESTORE_LIMIT;
  }

  function restoreInlineOptions(host) {
    /* style 관찰자 하나가 여러 바탕을 함께 듣는다. 다른 창에 넘긴 바탕은 손대지 않는다. */
    if (!activeState(host)) { return; }
    var written = HOST_INLINE.get(host);
    var missing = Object.keys(written).filter(function (variable) {
      return !host.style.getPropertyValue(variable);
    });
    if (!missing.length || !mayRestore(host)) {
      return;
    }
    missing.forEach(function (variable) {
      host.style.setProperty(variable, written[variable]);
    });
  }

  /* 두 창에서 같은 바탕을 그리면 양쪽이 제 원문을 번갈아 복구하며 화면이 멈춘다.
   * 코어마다 지금 그리는 바탕과 관리 root를 약하게 짝짓고 그 표를 자기가 만든
   * root에만 기록한다. 복제한 노드와 정적 HTML, 바탕 요소에는 이 기록이 없다. */
  var OWNER_KEY = typeof Symbol === "function" && Symbol.for && Symbol.for("font-kku.managed-root.v1");
  var OWN_ROOTS = new WeakMap();
  var HANDED_OFF = new WeakSet();
  var UNMARKED_ROOTS = new WeakMap();
  var COMPETING_TREES = "font-kku: competing managed trees on one element — keep a single runtime for this heading";

  function rememberRoot(host, state) {
    OWN_ROOTS.set(host, {
      root: state.root,
      source: state.source,
      line: OPEN_LINES.get(host) === state.source ? state.source : undefined,
      classed: CLASSED.has(host)
    });
  }

  function otherOwner(host, node) {
    var root = node || getManagedRoot(host);
    var tag = root && OWNER_KEY && Object.getOwnPropertyDescriptor(root, OWNER_KEY);
    if (!tag || tag.value === OWN_ROOTS) { return null; }
    /* 다른 바탕의 자식을 옮겼거나 예전 그림을 끼운 것은 이 바탕을 넘긴 일이 아니다. */
    try {
      var mark = WeakMap.prototype.get.call(tag.value, host);
      return mark && mark.root === root ? mark : null;
    } catch (ignore) { return null; }
  }

  /* 표식 없는 구판이 그렸고 페이지가 그리기 사건까지 막은 경우. 한 번 복제하거나
   * 고친 거울은 그대로 복구한다. 한 작업 안에서 새로 만든 관리 트리가 같은 글로
   * 다시 통째로 바뀌고 원문과 거울까지 맞을 때만 반복을 끊는다. */
  function competingReplacement(host, state, changes) {
    var root = getManagedRoot(host);
    if (!root || !host.dataset || root.dataset.fySelect !== "jamo" ||
        (OWNER_KEY && Object.getOwnPropertyDescriptor(root, OWNER_KEY)) ||
        host.dataset.source === state.source || !intactMirror(getSrSourceNode(host), host.dataset.source)) { return false; }
    var replaced = changes.some(function (change) {
      return change.target === host && change.type === "childList" && change.removedNodes && change.addedNodes &&
        Array.prototype.indexOf.call(change.removedNodes, state.root) >= 0 &&
        Array.prototype.indexOf.call(change.addedNodes, root) >= 0;
    });
    if (!replaced) { return false; }
    var last = UNMARKED_ROOTS.get(host);
    if (last && last.root !== root && last.source === host.dataset.source && last.own === state.source) {
      warnOnce(COMPETING_TREES);
      return true;
    }
    UNMARKED_ROOTS.set(host, { root: root, source: host.dataset.source, own: state.source });
    setTimeout(function () { UNMARKED_ROOTS.delete(host); }, 0);
    return false;
  }

  /* 페이지가 공용 사건을 막고 곧바로 textContent를 적어도 교체 순서는 남는다. */
  function anotherTreeWasInstalled(host, changes) {
    return changes.some(function (change) {
      return change.target === host && change.type === "childList" && change.addedNodes &&
        Array.prototype.some.call(change.addedNodes, function (node) {
          return node.nodeType === 1 && node.dataset && node.dataset.fyRoot === "true" && otherOwner(host, node);
        });
    });
  }

  function activeState(host, changes) {
    var state = STATE.get(host);
    if (!state) { return state; }
    if (!changes || !anotherTreeWasInstalled(host, changes)) {
      if (state.root.parentNode === host) { return state; }
      if (!otherOwner(host)) {
        /* 구판이라는 추정만으로 감시를 영영 끊지 않는다. 이번 반복만 멈춘다. */
        return changes && competingReplacement(host, state, changes) ? null : state;
      }
    }
    releaseHost(host, state);
    return null;
  }

  /* 창이 닫히면 그 창의 관찰자가 멎는다. 보관한 API로 읽을 때도 새 그림을 구별한다. */
  function currentDrawing(host) {
    var state = STATE.get(host);
    return state && state.root.parentNode !== host && otherOwner(host) ? null : state;
  }

  function releaseHostListeners(host) {
    if (SETTLE_WATCHED && SETTLE_WATCHED.delete(host)) {
      ["transitionrun", "transitionend", "transitioncancel"].forEach(function (type) {
        host.removeEventListener(type, watchStrokeMove);
      });
      ["animationend", "animationcancel", "transitionend"].forEach(function (type) {
        host.removeEventListener(type, settleAfterMotion);
      });
      if (STROKE_MOVES) { STROKE_MOVES.delete(host); }
    }
    var rest = REST_WATCHED && REST_WATCHED.get(host);
    if (rest) {
      rest.observer.unobserve(rest.root);
      REST_WATCHED.delete(host);
      host.removeEventListener("animationstart", restStarted);
    }
    if (SPRITE_CELL_WATCHED.delete(host)) {
      host.removeEventListener("transitionend", spriteCellTransition, true);
      ["transitionrun", "transitionstart", "transitioncancel"].forEach(function (type) {
        host.removeEventListener(type, spriteCellQuiet, true);
      });
    }
    var waiting = AUTOLOAD_OBSERVERS && AUTOLOAD_OBSERVERS.get(host.ownerDocument);
    if (waiting) { waiting.unobserve(host); }
  }

  function releaseHost(host, state) {
    if (typeof host.removeEventListener === "function") {
      host.removeEventListener(RENDER_EVENT, followRoot, true);
    }
    if (state.observer) { state.observer.disconnect(); }
    STATE.delete(host);
    OWN_ROOTS.delete(host);
    if (isOwnCustomElement(host)) { HANDED_OFF.add(host); }
    releaseHostListeners(host);
    var ref = REGISTERED.get(host);
    if (ref) {
      REGISTRY.delete(ref);
      REGISTERED.delete(host);
    }
    SELECT_UNITS.delete(host);
    CLASSED.delete(host);
    OPEN_LINES.delete(host);
    HOST_INLINE.delete(host);
    if (state.borrowed) { releaseBorrowedSheets(state.borrowed); }
    clearDeferredHost(host);
    untrackPending(host);
    untrackRefitWait(host);
  }

  /* 속성·원문을 바로 이어서 고쳐도 두 쪽에서 듣지 않게 그리기가 끝날 때 넘겨준다. */
  function followRoot(event) {
    if (event === dispatchingRender) { return; }
    var host = event.currentTarget;
    if (event.target !== host) { return; }
    var state = STATE.get(host);
    if (!state || state.root.parentNode === host) { return; }
    var root = getManagedRoot(host);
    if (!root || !host.dataset || root.dataset.fySelect !== "jamo" || !event.detail ||
        typeof event.detail.resolved !== "boolean" || event.detail.source !== host.dataset.source ||
        !intactMirror(getSrSourceNode(host), event.detail.source)) { return; }
    if (OWNER_KEY && Object.getOwnPropertyDescriptor(root, OWNER_KEY)) {
      if (!otherOwner(host, root)) { return; }
    } else {
      warnOnce(COMPETING_TREES);
    }
    releaseHost(host, state);
  }

  function handleHostMutations(host, mutations, observer) {
    var state = activeState(host, mutations);
    if (!state || state.observer !== observer) {
      return;
    }
    noteTreeEdits(state, mutations);
    var optionTouched = false;
    var classTouched = false;
    mutations.forEach(function (mutation) {
      if (mutation.type === "attributes" && mutation.target === host) {
        if (mutation.attributeName === "class") {
          classTouched = true;
        } else {
          optionTouched = true;
        }
      }
    });
    /* 글이나 옵션도 같이 바뀌면 아래에서 바로 다시 그리므로 그 전에 클래스를 되찾는다. */
    if (classTouched) { nameHost(host); }
    if (optionTouched && optionsChanged(host, state)) {
      rerender(host, "attribute");
      return;
    }
    var liveSource = readLiveSource(host, state, true);
    if (liveSource !== null) {
      rerender(host, "mutation", liveSource);
      return;
    }
    if (classTouched) {
      markLook(host);
      checkHosts([host], "restyle");
    }
  }

  /* 여러 바탕 요소를 한꺼번에 붙이면 연결 확인이나 refreshAll이 글·속성 관찰자보다 먼저 올 수 있다.
   * 분리했을 때 쓴 JS 옵션과 원문을 다시 쓰기 전에 그 사이에 받은 새 입력부터 확인한다. */
  function pendingHostEdit(host, state) {
    if (optionsChanged(host, state)) {
      return createRenderJob(host, undefined, "attribute");
    }
    var source = readLiveSource(host, state, true);
    return source === null ? null : createRenderJob(host, { text: source }, "mutation");
  }

  /* Compare a fresh style resolution with the last render.
   * Returns false (unchanged), true (only fontInfo metadata changed; state
   * updated in place, no rebuild), "paint" (only the sprite paint changed;
   * restamped in place, the caller repaints the cells and reports it) or a
   * render job to run. */
  function reconcileHostStyle(host, state, style, reason) {
    var wasUnresolved = state.unresolved;
    state.unresolved = false;
    untrackPending(host);
    untrackRefitWait(host);
    registerHost(host);
    var options = state.options;
    if (state.borrowed && state.borrowed.base !== host.ownerDocument.baseURI) {
      options.borrowedExpired = true;
    }
    var rebound = state.segmenter !== currentSegmenter() || Boolean(DYNAMIC_STALE && DYNAMIC_STALE.has(host));
    if (!rebound && sameStructure(style, options)) {
      if (style.fontMeta.id !== options.fontMeta.id ||
          style.fontMeta.contract !== options.fontMeta.contract) {
        options.fontMeta = drawnFaceMeta(style.fontMeta, options.jamoSet);
        return true;
      }
      return false;
    }
    if (wasUnresolved) {
      /* 전용 태그는 connectedCallback에서 이미 확인했다. */
      var edit = !isOwnCustomElement(host) && pendingHostEdit(host, state);
      if (edit) { return edit; }
      /* The last render ran detached, so its style was never resolved:
       * finish that same call, JS options included. */
      return {
        host: host,
        reason: reason,
        options: options,
        source: state.source,
        style: style
      };
    }
    /* 그림 자소 칠만 바뀌었다(움직임 줄이기 설정 바꿈 — cycle·shine 마스크 칠, kku-look-* 클래스, 페이지 --fy-sprite-paint·--fy-sprite-url):
     * 칠은 바탕 요소 도장과 칸만 가르고 관리 DOM은 같으니 그 자리에서 고친다 — 다시 그리면 속성을 다시 읽어 JS 옵션
     * (render(host, { font, animate, seed }))을 잃는다 */
    if (!rebound && sameStructure(style, options, true)) {
      options.fontMeta = drawnFaceMeta(style.fontMeta, options.jamoSet);
      var hostMask = options.fontMeta.spritePaint === "mask";
      stampOption(host, "sprite-paint", options.fontMeta.material === "sprite" && hostMask ? "mask" : "");
      stampOption(host, "sprite-weights", vectorSetFor(options) ? "" : options.fontMeta.spriteWeights);
      if (options.fontMeta.face === "mixed" && BORROWED_SPRITE_SPANS) {
        var bRoot = getManagedRoot(host);
        if (bRoot && typeof bRoot.querySelectorAll === "function") {
          Array.prototype.forEach.call(bRoot.querySelectorAll('[part="element"][data-element="box"]'), function (bSpan) {
            var bInfo = BORROWED_SPRITE_SPANS.get(bSpan);
            if (bInfo) { paintBorrowedSpriteSpan(bSpan, bInfo, hostMask); }
          });
        }
      }
      return "paint";
    }
    /* A style change is an automatic re-render like any other: attributes
     * are re-read and one-shot JS options are not carried over (ADR-002);
     * the seed its unchanged attribute resolved to is kept. */
    return createRenderJob(host, undefined, reason, { keepSeed: true, style: style });
  }

  /* Batched style check: read every host first, then re-render. */
  /* 다시 해석으로 바뀐 바탕 요소의 차례 번호 — loadFont가 자기 stylesheet 때문에 바뀐 요소를, 자동 다시 맞춤(load 사건 앞의
   * 예약된 restyle)이 먼저 처리했어도 돌려주게 한다 */
  var RESTYLE_SERIAL = 0;
  var HOST_CHANGED_AT = new WeakMap();
  /* 스타일시트 세대(PLAN-SIMPLIFY-001 R4): 바탕 요소에 닿을 수 있는 스타일시트가 도착할 때마다(load, stylesheetMatters) 오른다. 같은
   * 세대에서 이미 맞춘 바탕 요소는 load 감시가 예약한 자동 회차(scheduleRestyle — automatic)에서 맞춤을 다시 돌지 않는다. 런타임이 받은 스타일시트 하나의 load는 받기 쪽 다시
   * 맞춤(loadStylesheet의 finish)과 예약된 다시 맞춤을 둘 다 부르는데, 뒤에 도는 예약 회차는 바뀐 것 없이 모든 노드의 계산된
   * 스타일을 다시 읽었다(바탕 요소 150개에 85–500ms). 구조 비교·다시 그리기 판정은 회차마다 그대로 한다. 페이지가 청한 것(공개
   * refreshAll·loadFont, 속성·class 바뀜, 연결)과 받기 쪽 회차는 세대와 상관없이 늘 맞춘다 — load 없이 바뀐 스타일(인라인 스타일,
   * adoptedStyleSheets, CSSOM)은 전처럼 refreshAll()로 알린다 */
  var STYLE_EPOCH = 0;
  var FITTED_EPOCH = new WeakMap();
  /* root마다 마지막으로 통째로 다시 맞춘 회차(refreshAll(root))의 차례 번호(RESTYLE_SERIAL). 코어 CSS를 기다리느라 미뤄 둔 글꼴
   * 스타일시트의 다시 맞춤이 헛도는지 가리는 데 쓴다(loadStylesheet의 finish) */
  var REFRESHED_AT = new WeakMap();

  function markFitted(host) {
    FITTED_EPOCH.set(host, STYLE_EPOCH);
  }

  /* load 감시가 예약한 다시 맞춤 */
  function restyleAfterStylesheet(root) {
    return checkHosts(collectHosts(root), "restyle", true);
  }

  function checkHosts(hosts, reason, automatic) {
    var entries = [];
    hosts.forEach(function (host) {
      var state = activeState(host);
      if (state && host.isConnected) {
        entries.push({ host: host, state: state, style: null });
      }
    });
    var failures = [];
    entries = tryEach(entries, function (entry) {
      entry.style = readHostStyle(entry.host, entry.state.options.font, !entry.state.options.fontExplicit, entry.state.options.jamoSet);
    }, failures);
    var changed = [];
    var jobs = [];
    var painted = [];
    entries = tryEach(entries, function (entry) {
      var outcome = reconcileHostStyle(entry.host, entry.state, entry.style, reason);
      if (outcome) {
        changed.push(entry.host);
        if (outcome === "paint") {
          painted.push(entry.host);
        } else if (outcome !== true) {
          jobs.push(outcome);
        }
      }
    }, failures);
    tryStep(function () { runRenderJobs(jobs); }, failures);
    /* Row selection changes SVG content without changing the jamo tree. */
    var rebuilt = new Set(jobs.map(function (job) { return job.host; }));
    var keptEntries = entries.filter(function (entry) { return !rebuilt.has(entry.host); });
    var kept = keptEntries.map(function (entry) { return entry.host; });
    /* slot 값이 바뀌어도 자모 구조가 같으면 다시 만들지 않으므로 머리 음절 자리와 원소 굵기만 다시 맞춘다 — 글꼴 CSS를 고치면
     * 머리도 따라온다(FIT_ROUTES.restyle) */
    /* 글꼴 이름만 달라진 바탕 요소(changed)는 세대가 같아도 slot 값이 다른 글꼴의 것이다 */
    var due = automatic ? kept.filter(function (host) {
      return FITTED_EPOCH.get(host) !== STYLE_EPOCH || changed.indexOf(host) >= 0;
    }) : kept;
    var ready = visibleDeferred(due, failures);
    var beforeFit = failures.length;
    var repainted = runFits("restyle", due, failures);
    due.forEach(markFitted);
    /* 칠만 고친 바탕 요소는 칸이 그대로여도(칸을 쓰지 않는 WebKit) 그림이 바뀌었다 */
    if (painted.length) {
      var seen = new Set(repainted);
      painted.forEach(function (host) {
        if (!seen.has(host)) { repainted.push(host); }
      });
    }
    /* 맞춤만 끝낸 바탕 요소도 알림은 한 번 보낸다. refreshAll의 반환값은 종전대로 해석과 칠이 바뀐 것만이다. */
    if (ready.length && failures.length === beforeFit) {
      var notified = new Set(repainted);
      tryEach(ready, function (entry) {
        var host = entry[0];
        if (DEFERRED_BY_HOST.get(host) !== entry[1]) { return; }
        clearDeferredHost(host);
        if (!notified.has(host)) { dispatchRender(host, "restyle"); }
      }, failures);
    }
    tryEach(repainted, function (host) {
      if (changed.indexOf(host) < 0) { changed.push(host); }
      dispatchRender(host, reason);
    }, failures);
    /* A font CSS whose structure matches the default is only metadata here
     * (no rebuild), so the autoload veil is settled for every checked host. */
    tryEach(entries, function (entry) {
      autoload(entry.host);
      if (REST_ANIMATE[entry.state.options.animate] && !rebuilt.has(entry.host)) { watchRest(entry.host); }
    }, failures);
    RESTYLE_SERIAL += 1;
    changed.forEach(function (host) { HOST_CHANGED_AT.set(host, RESTYLE_SERIAL); });
    throwFailures(failures);
    return changed;
  }

  // ── Host registry and stylesheet watching ──────────────────


  /* ── §18 등록부·연결 감시·refit·pending ── 그린 바탕 요소 약한 등록, 그림자 root 기억, stylesheet load, 웹 글꼴 refit(refitFaces·queueRefitFaces), 떨어진 바탕 요소(PENDING·REFIT_WAIT·모르는 root 관찰) */
  var HAS_WEAKREF = typeof WeakRef === "function";

  function makeRef(node) {
    return HAS_WEAKREF ? new WeakRef(node) : { deref: function () { return node; } };
  }

  /* Rendered hosts, weakly held. refreshAll() walks this instead of
   * querySelectorAll, which cannot see into shadow roots. */
  var REGISTRY = new Set();
  var REGISTERED = new WeakMap();
  var registryPruneAt = 1024;

  function forEachRegistered(visit) {
    REGISTRY.forEach(function (ref) {
      var host = ref.deref();
      if (!host) {
        REGISTRY.delete(ref);
        return;
      }
      visit(host);
    });
  }

  var WATCHED_ROOTS = new WeakSet();
  var KNOWN_SHADOW_ROOTS = new Set();
  var KNOWN_SHADOW_ROOT_SET = new WeakSet();

  function registerHost(host) {
    if (host.ownerDocument) {
      watchStylesheets(host.ownerDocument);
      watchSelection(host.ownerDocument);
    }
    var rootNode = typeof host.getRootNode === "function" ? host.getRootNode() : null;
    if (rootNode && rootNode.nodeType === 11 && rootNode.host) {
      /* link `load` is not composed: a shadow root's stylesheets are only
       * seen by a listener on that root. */
      watchStylesheets(rootNode);
      rememberShadowRoot(rootNode);
    }
    watchMoves(host);
    if (!HAS_WEAKREF || REGISTERED.has(host)) {
      return;
    }
    var ref = makeRef(host);
    REGISTERED.set(host, ref);
    REGISTRY.add(ref);
    if (REGISTRY.size > registryPruneAt) {
      forEachRegistered(function () {});
      registryPruneAt = Math.max(1024, REGISTRY.size * 2);
    }
  }

  var shadowRootPruneAt = 256;

  function rememberShadowRoot(root) {
    if (KNOWN_SHADOW_ROOT_SET.has(root)) {
      return;
    }
    KNOWN_SHADOW_ROOT_SET.add(root);
    KNOWN_SHADOW_ROOTS.add(makeRef(root));
    if (KNOWN_SHADOW_ROOTS.size > shadowRootPruneAt) {
      KNOWN_SHADOW_ROOTS.forEach(function (ref) {
        if (!ref.deref()) {
          KNOWN_SHADOW_ROOTS.delete(ref);
        }
      });
      shadowRootPruneAt = Math.max(256, KNOWN_SHADOW_ROOTS.size * 2);
    }
    if (connectObserver) {
      observeConnections(root);
    }
    /* selectstart도 composed가 아니어서 그림자 트리 안 누르기는 이 root에서만 들린다 */
    root.addEventListener("selectstart", noteSelectStart, { capture: true, passive: true });
  }

  /* Shadow-including containment: hosts inside shadow roots count as
   * descendants of the shadow host and of the document. */
  function composedContains(scope, node, dom) {
    if (scope.nodeType === 9) {
      return node.ownerDocument === scope && node.isConnected === true;
    }
    var current = node;
    while (current) {
      if (dom && current.getRootNode === dom.getRootNode) {
        /* 일반 조상은 한 번에 확인하고, 그림자 트리 바깥으로만 건너간다. */
        if (scope.contains(current)) { return true; }
        var root = current.getRootNode();
        current = root.nodeType === 11 ? root.host : null;
      } else {
        if (current === scope) { return true; }
        current = current.parentNode || (current.nodeType === 11 ? current.host : null);
      }
    }
    return false;
  }

  function collectHosts(scope) {
    /* 등록부에는 한 번씩만 들어가고 querySelectorAll은 범위 자신을 뺀다.
     * 이미 그린 범위 자신을 맨 앞에 한 번만 둔다. */
    var hosts = isElementNode(scope) && STATE.has(scope) ? [scope] : [];
    if (HAS_WEAKREF) {
      /* 페이지가 메서드에 다른 뜻을 주었거나 다른 창의 요소라면 전처럼 부모를 따라간다. */
      var dom = typeof Node === "function" && Node.prototype;
      if (dom && (!dom.contains || !dom.getRootNode || scope.contains !== dom.contains)) { dom = null; }
      forEachRegistered(function (host) {
        if (host !== scope && composedContains(scope, host, dom)) {
          hosts.push(host);
        }
      });
    } else if (typeof scope.querySelectorAll === "function") {
      Array.prototype.forEach.call(scope.querySelectorAll('[data-fy-upgraded="true"]'), function (host) {
        hosts.push(host);
      });
    }
    return hosts;
  }

  var restyleScheduled = false;
  var RESTYLE_DOCUMENTS = [];

  function scheduleRestyle(doc) {
    if (doc && RESTYLE_DOCUMENTS.indexOf(doc) < 0) {
      RESTYLE_DOCUMENTS.push(doc);
    }
    if (restyleScheduled) {
      return;
    }
    restyleScheduled = true;
    var run = function () {
      restyleScheduled = false;
      sheetRulesLeft = SHEET_RULE_LIMIT;
      sheetMatchesLeft = SHEET_MATCH_LIMIT;
      var failures = [];
      tryEach(RESTYLE_DOCUMENTS.splice(0), function (target) {
        /* 코어 CSS를 받는 중인 문서는 코어가 끝난 뒤로 미룬다(xbrowser-31) */
        var core = pendingCore(target);
        if (core) {
          /* 미룬 뒤에는 다시 묻지 않고 맞춘다 — 코어가 멈춰 있어도 3초마다 미루기만 되풀이하지 않게 */
          afterCore(core, function () { restyleAfterStylesheet(target); });
        } else {
          restyleAfterStylesheet(target);
        }
      }, failures);
      throwFailures(failures);
    };
    if (typeof requestAnimationFrame === "function") {
      requestAnimationFrame(run);
    } else {
      setTimeout(run, 0);
    }
  }

  function isStylesheetNode(node) {
    var tag = node && node.tagName;
    return tag === "STYLE" || (tag === "LINK" && /(^|\s)stylesheet(\s|$)/i.test(node.rel || ""));
  }

  /* 새로 온 스타일시트가 바탕 요소의 계산된 스타일을 바꿀 수 있는가 — 바탕 요소 150개를 다시 맞추면 한 번에 50ms가 넘는데, 쪽이 나중에
   * 싣는 CSS는 대개 다른 자리의 것이다. 규칙이 고르는 요소가 바탕 요소도, 그 조상도, 그 안도 아니면 바꾸지 못한다. 확실할 때만 거짓이다:
   * 읽을 수 없는 시트, 규칙이 많은 시트, 요소를 고르는 규칙과 @media가 아닌 것이 있으면 참. 처음 온 노드가 아니면(내용이나 주소를
   * 바꿨다) 앞의 규칙이 빠진 것일 수 있고, 아는 스타일시트가 그사이 떨어졌으면(글 조각째 바꾼 <style>) 그 몫도 이번에 맞춰야 해서 참 */
  var KNOWN_SHEETS = new WeakSet();
  var KNOWN_SHEET_REFS = [];
  var SHEET_RULE_LIMIT = 200;
  var SHEET_MATCH_LIMIT = 1000;
  /* 다시 맞추기는 한 프레임에 한 번이므로 그 앞에 온 시트들이 한도를 나눠 쓴다 — 시트마다 새로 주면 <style> 200개를 한꺼번에 넣는 쪽에서
   * 아끼려던 일보다 오래 걸린다 */
  var sheetRulesLeft = SHEET_RULE_LIMIT;
  var sheetMatchesLeft = SHEET_MATCH_LIMIT;
  /* 가상 요소는 그것을 낸 요소로 본다(::first-line은 안의 글이 물려받는다). 앞이 역사선이면 클래스 이름 안의 쌍점이다 */
  var SHEET_PSEUDO = /(^|[^\\])(?:::[\w-]+(?:\([^)]*\))?|:(?:before|after|first-line|first-letter)(?![\w-]))/g;
  var SHEET_BEYOND = /:host|::slotted|::part|::[\w-]+(?:\([^)]*\))?:/;

  function rememberSheet(node) {
    if (!KNOWN_SHEETS.has(node)) {
      KNOWN_SHEETS.add(node);
      KNOWN_SHEET_REFS.push(makeRef(node));
    }
  }

  /* 떨어진 스타일시트를 목록에서 빼고, 뺀 것이 있으면 참 */
  function dropRemovedSheets() {
    var before = KNOWN_SHEET_REFS.length;
    KNOWN_SHEET_REFS = KNOWN_SHEET_REFS.filter(function (ref) {
      var node = ref.deref();
      if (node && !node.isConnected) { KNOWN_SHEETS.delete(node); }
      return node && node.isConnected;
    });
    return KNOWN_SHEET_REFS.length < before;
  }

  function stylesheetMatters(node) {
    var removed = dropRemovedSheets();
    var known = KNOWN_SHEETS.has(node);
    var root = typeof node.getRootNode === "function" ? node.getRootNode() : null;
    rememberSheet(node);
    if (removed || known || !root || typeof root.querySelectorAll !== "function") { return true; }
    var touches = function (rule) {
      sheetRulesLeft -= 1;
      if (sheetRulesLeft < 0) { return true; }
      if (rule.media && rule.cssRules) { return Array.prototype.some.call(rule.cssRules, touches); }
      var selector = rule.selectorText;
      if (typeof selector !== "string" || (rule.cssRules && rule.cssRules.length) || SHEET_BEYOND.test(selector)) { return true; }
      var found = root.querySelectorAll(selector.replace(SHEET_PSEUDO, "$1"));
      sheetMatchesLeft -= found.length;
      return sheetMatchesLeft < 0 || (found.length > 0 && KNOWN_SHADOW_ROOTS.size > 0) || Array.prototype.some.call(found, function (each) {
        return each.closest('[data-fy-upgraded="true"]') || each.querySelector('[data-fy-upgraded="true"]');
      });
    };
    try {
      return Array.prototype.some.call(node.sheet.cssRules, touches);
    } catch (error) {
      return true;
    }
  }

  /* load와 error를 함께 듣는다. error는 시트를 받지 못했거나(빈 시트가 된다 — 주소를 바꾼 것이면 앞의 규칙이 빠졌다) 시트 안의 @import를
   * 못 받은 것이다 */
  function handleStylesheetLoad(event) {
    var target = event.target;
    if (isStylesheetNode(target)) {
      if (stylesheetMatters(target)) { STYLE_EPOCH += 1; }
      scheduleRestyle(target.ownerDocument);
    }
  }

  /* 아직 시트가 올 <link>인가. 주소가 없거나 type이 CSS가 아닌 링크에는 오지 않는다 */
  function sheetOnTheWay(link) {
    return !link.sheet && !link.disabled && Boolean(link.getAttribute("href")) && /^\s*(?:text\/css\s*(?:;.*)?)?$/i.test(link.type);
  }

  /* 다른 문서에 남긴 시트 관찰자는 그 문서가 사라져도 붙들지 않는다. */
  var FOREIGN_SHEETS = new Set();
  var sheetPruneAt = 256;

  function rememberForeignSheetObserver(doc, observer) {
    if (!HAS_WEAKREF || !doc || !doc.defaultView || doc.defaultView === global) { return; }
    FOREIGN_SHEETS.add(makeRef(observer));
    if (FOREIGN_SHEETS.size > sheetPruneAt) {
      FOREIGN_SHEETS.forEach(function (ref) {
        if (!ref.deref()) { FOREIGN_SHEETS.delete(ref); }
      });
      sheetPruneAt = Math.max(256, FOREIGN_SHEETS.size * 2);
    }
    /* loadFont로 시트만 넣은 문서에서는 watchSelection을 부르지 않는다. */
    if (typeof global.addEventListener === "function") { global.addEventListener("pagehide", retireForeignHosts, true); }
  }

  /* 스타일시트를 지우면 load가 오지 않는다 — 글꼴 <link>를 지운 바탕 요소는 자소판 없는 자모만 남아 비어 보였다. 지운 것이
   * 있으면 다시 해석한다. 세대는 올리지 않는다: 지운 것과 관계없는 바탕 요소는 다시 맞추지 않는다. 같은 root에 아직 받는 중인
   * <link>가 있으면(글꼴 CSS를 새 판으로 바꿔 끼우기) 그 load나 error가 다시 해석하므로 그 사이의 모습을 그리지 않는다. 보안 정책이나
   * integrity로 막힌 링크도 시트가 없어 받는 중인 것과 가릴 수 없으므로 기다리는 시간에 끝을 둔다 */
  function watchStylesheetRemoval(root) {
    var holder = root.nodeType === 9 ? root.head : root;
    if (!holder || typeof MutationObserver !== "function" || typeof holder.querySelectorAll !== "function") { return; }
    var observer = new MutationObserver(function (records) {
      var removed = records.some(function (record) {
        return Array.prototype.some.call(record.removedNodes, function (node) { return isStylesheetNode(node) && !node.isConnected; });
      });
      if (!removed) { return; }
      var redraw = function () { scheduleRestyle(holder.ownerDocument); };
      if (Array.prototype.some.call(holder.querySelectorAll('link[rel~="stylesheet"]'), sheetOnTheWay)) {
        setTimeout(redraw, CORE_WAIT_MS);
      } else {
        redraw();
      }
    });
    observer.observe(holder, { childList: true });
    rememberForeignSheetObserver(holder.ownerDocument, observer);
  }

  /* `load` and `error` do not bubble, so listen in the capture phase — once per
   * document and per shadow root a host was rendered in (installed lazily on
   * render, so bootstrap:false pages are covered too). Removed ones are seen
   * in the head and directly in a shadow root. Other changes without a load
   * event (adoptedStyleSheets, edited <style> text) need an explicit
   * FontKku.refreshAll(). */
  function watchStylesheets(root) {
    if (!root || typeof root.addEventListener !== "function" || WATCHED_ROOTS.has(root)) {
      return;
    }
    WATCHED_ROOTS.add(root);
    root.addEventListener("load", handleStylesheetLoad, true);
    root.addEventListener("error", handleStylesheetLoad, true);
    if (typeof root.querySelectorAll === "function") {
      Array.prototype.forEach.call(root.querySelectorAll('link[rel~="stylesheet"], style'), rememberSheet);
    }
    watchStylesheetRemoval(root);
  }

  /* 웹 글꼴이 다 받아지기 전에 잰 잉크 상자는 대체 글꼴의 것이다(ADR-023). 글꼴을 받으면(watchFaceLoad가
   * 기다린 글꼴) 다시 재서 맞춘 노드의 값을 고친다. loadingdone 이벤트는 WebKit이 보내지 않아 쓰지 않는다. */
  function refitFaces(doc) {
    var memo = faceMemo(doc);
    resetFaceMeasurements(memo);
    /* 기기 글꼴을 다시 재면 표준 맞춤이 네모꼴 나누기 맞춤을 덮는다 — 받은 글꼴로 나누기도 다시 잰다(FIT_ROUTES.refit).
     * 한 바탕 요소의 예외가 나머지의 맞춤을 막지 않게 끝까지 돌고, 첫 예외를 던진다(창 error로 간다). 나머지 예외는 경고로 남긴다.
     *
     * 글자 후보가 걸린 바탕 요소가 없는 문서는 한 묶음으로 돈다. 바탕 요소마다 따로 돌면 나누기 맞춤이 바탕 요소 수만큼 시험 음절을
     * 넣고 재어 배치를 그만큼 다시 계산한다 — 네모꼴 글꼴에 기본이 아닌 나누기를 고른 기기 글꼴 바탕 요소 150개에서 한 번에 Firefox
     * 29.6초, WebKit 1.9초, Chromium 0.64초였다(묶음은 0.8·0.9·0.55초, 2026-11-15).
     *
     * 글자 후보가 하나라도 있는 문서는 전처럼 바탕 요소마다 돈다(맞춤 → 나누기 → 후보). 묶으면 모든 바탕 요소의 기기 글자 맞춤이
     * 글자 후보 표시(data-fy-glyph-mapped·data-fy-glyph-status)를 먼저 지워, 다른 바탕 요소의 그 표시를 :has()나 형제 결합자로 보는
     * 페이지 CSS가 중간 상태를 읽는다(2026-11-01 견줌 — docs/NOTES/style-invalidation.md §5). 후보가 없으면 지울 표시도 없다 */
    var hosts = [];
    var candidates = false;
    forEachRegistered(function (host) {
      if (STATE.get(host) && host.ownerDocument === doc) {
        hosts.push(host);
        candidates = candidates || GLYPH_RESULTS.has(host);
      }
    });
    /* 떨어진 바탕 요소의 판정(refitSkipped)은 맞춤 앞의 기기 글꼴 root로 한다 */
    var roots = new Map();
    hosts.forEach(function (host) { roots.set(host, deviceRootOf(host)); });
    var failures = [];
    if (candidates) {
      hosts.forEach(function (host) {
        try {
          var own = [];
          runFits("refit", [host], own);
          throwFailures(own);
          settleRefit(host, roots.get(host));
        } catch (error) {
          failures.push(error);
        }
      });
    } else {
      var thrown = new Set();
      runFits("refit", hosts, failures, thrown);
      hosts.forEach(function (host) {
        /* 던진 바탕 요소는 기다림 표시를 그대로 둔다 */
        if (!thrown.has(host)) {
          settleRefit(host, roots.get(host));
        }
      });
    }
    throwFailures(failures);
  }

  /* refit을 마친 바탕 요소 하나의 기다림 표시 */
  function settleRefit(host, root) {
    var state = STATE.get(host);
    if (!state) {
      return;
    }
    if (host.isConnected) {
      untrackRefitWait(host);
    } else {
      /* 떨어진 동안에는 계산된 값이 비어 refit이 var()·inherit를 없는 값으로 쟀다 — 붙으면 다시 잰다 */
      var drawnShapes = Boolean(state.drawnShapes);
      state.drawnShapes = undefined;
      if (state.hostMode === "decorator" && (drawnShapes || refitSkipped(host, root))) {
        trackRefitWait(host);
      }
    }
  }

  /* 떨어져 있어 refit이 건너뛴 일이 남은 바탕 요소인가. 나누기도 후보도 없는 바탕 요소(그림 자소, 픽셀, 나누지 않은
   * 기기 글꼴)는 다시 붙어도 할 일이 없다.
   * - 기기 글꼴의 네모꼴 나누기 맞춤(표준 맞춤이 방금 덮었다)이나, display: none 안이라 미뤄 둔 맞춤(deferHost) — refit이
   *   떨어진 상자의 맞춤을 덮었으므로 다시 붙을 때 다시 맞추거나 다시 건다.
   * - 마지막으로 붙어 있을 때 고른 글자 후보(GLYPH_RESULTS) — fitFaceNodes가 떨어진 기기 글꼴 바탕 요소의 매핑 표지를
   *   이미 지웠으므로 DOM 표지(data-fy-glyph-mapped·status)로는 알 수 없다. */
  function refitSkipped(host, deviceRoot) {
    if (deviceRoot && SQUARE_HOSTS && (SQUARE_HOSTS.has(host) || (DEFERRED_BY_HOST && DEFERRED_BY_HOST.has(host)))) { return true; }
    return GLYPH_RESULTS.has(host);
  }

  /* 글꼴 요청의 settle은 제 기록만 고치고 refit은 마이크로태스크로 미뤄 문서마다 한 번 한다. 한 글꼴의 요청들은 한
   * 과업에서 함께 정착하는데, settle마다 곧바로 refit하면 요청 수만큼 돈다. 아직 settle하지 않은 기록도 낡았다고
   * 지우고 다시 걸어(watchFaceLoad) 다시 건 요청마다 또 돈다. */
  var REFIT_QUEUED = new WeakSet();
  var REFIT_NEEDED = new WeakSet();
  var REFIT_STATUSES = new WeakMap();
  var REFIT_FACE_IDS = new WeakMap();
  var refitFaceCount = 0;
  function queueRefitFaces(doc, needed) {
    if (needed) { REFIT_NEEDED.add(doc); }
    if (REFIT_QUEUED.has(doc)) { return; }
    REFIT_QUEUED.add(doc);
    later(function () {
      REFIT_QUEUED.delete(doc);
      /* 기다리는 글자 후보가 없고 면과 면 상태가 지난 refit과 같으면 다시 재도 같은 값이다 — 쪽 전체를 다시 맞추지 않는다.
       * 같은 상태 낱말이어도 면이 바뀌었으면(테마 바꾸기) 재고, 배치 없이 잰 상자가 있으면 재서 고친다 */
      var statuses = null;
      if (doc.fonts && typeof doc.fonts.forEach === "function") {
        statuses = [];
        doc.fonts.forEach(function (face) {
          statuses.push(faceId(face) + ":" + face.status);
        });
        statuses = statuses.join();
      }
      var needed = REFIT_NEEDED.delete(doc) || statuses === null || REFIT_STATUSES.get(doc) !== statuses || faceMemo(doc).noLayout;
      /* 글자 후보 상태(data-fy-glyph-*)를 보는 쪽 CSS는 refit 수에 기댄다(뒤 바탕 요소를 보는 :has) — 그런 바탕 요소가 있으면 전처럼 돈다 */
      if (!needed) {
        forEachRegistered(function (host) { needed = needed || (host.ownerDocument === doc && GLYPH_RESULTS.has(host)); });
      }
      if (!needed) { return; }
      REFIT_STATUSES.set(doc, statuses);
      refitFaces(doc);
    });
  }

  // ── Pending resolution (hosts rendered while detached) ─────

  /* A render done while the host was detached cannot resolve font style.
   * Such hosts wait here until they are connected:
   * - custom elements resolve in connectedCallback;
   * - decorators have no lifecycle hook, so while anything is pending one
   *   MutationObserver watches the documents (and known shadow roots) for
   *   insertions, and an animation frame check covers the common
   *   "render, then append" sequence.
   * Hosts are weakly held; the observer disconnects when nothing is pending
   * here or in REFIT_WAIT below. */
  var PENDING = new Set();
  var PENDING_REFS = new WeakMap();
  var connectObserver = null;
  var connectObserved = null;
  var pendingFrame = false;

  function trackPending(host) {
    schedulePendingCheck();
    if (PENDING_REFS.has(host)) {
      return;
    }
    var ref = makeRef(host);
    PENDING_REFS.set(host, ref);
    PENDING.add(ref);
    startWatchingConnections(host.ownerDocument);
    watchUnseenRoot(host);
  }

  function untrackPending(host) {
    var ref = PENDING_REFS.get(host);
    if (!ref) {
      return;
    }
    PENDING_REFS.delete(host);
    PENDING.delete(ref);
    unwatchUnseenRoot(host);
    stopWatchingIfIdle();
  }

  /* 웹 글꼴 refit 때 떨어져 있어 할 일을 건너뛴 꾸밈 바탕 요소(refitFaces·refitSkipped). 다시 붙으면 건너뛴 기기 글꼴
   * 나누기 맞춤과 글자 후보만 다시 한다 — 붙어 있던 바탕 요소가 refit에서 받는 것과 같고, 스타일 다시 해석·다시
   * 그리기·이벤트는 없다. <font-kku>는 connectedCallback이 다시 확인하니 넣지 않는다. 연결 감시 관찰자를 함께 쓰되
   * 콜백은 프레임 확인만 걸고 목록은 그 프레임(그리기 앞)에 한 번 훑는다 — 떼어 둔 채 남은 바탕 요소가 있어도 관계없는
   * DOM 변화마다 목록을 훑지 않는다. 약하게 잡는다. */
  var REFIT_WAIT = new Set();
  var REFIT_WAIT_REFS = new WeakMap();

  function trackRefitWait(host) {
    if (REFIT_WAIT_REFS.has(host)) {
      return;
    }
    var ref = makeRef(host);
    REFIT_WAIT_REFS.set(host, ref);
    REFIT_WAIT.add(ref);
    startWatchingConnections(host.ownerDocument);
    watchUnseenRoot(host);
  }

  function untrackRefitWait(host) {
    var ref = REFIT_WAIT_REFS.get(host);
    if (!ref) {
      return;
    }
    REFIT_WAIT_REFS.delete(host);
    REFIT_WAIT.delete(ref);
    unwatchUnseenRoot(host);
    stopWatchingIfIdle();
  }

  function flushRefitWait() {
    var hosts = [];
    REFIT_WAIT.forEach(function (ref) {
      var host = ref.deref();
      if (!host) {
        REFIT_WAIT.delete(ref);
      } else if (host.isConnected) {
        REFIT_WAIT.delete(ref);
        REFIT_WAIT_REFS.delete(host);
        unwatchUnseenRoot(host);
        hosts.push(host);
      }
    });
    if (hosts.length) {
      var failures = [];
      /* 모르는 root로 옮겼을 수 있다 — 앞으로 그 root도 관찰하고, 코어 CSS가 없으면 넣는다(넣으면 load가 refreshAll을 부른다) */
      hosts = tryEach(hosts, function (host) {
        registerHost(host);
        ensureCoreCss(host);
      }, failures);
      runFits("reattach", hosts, failures);
      throwFailures(failures);
    }
  }

  /* 연결 감시 MutationObserver는 그림자 경계를 넘지 못해, 런타임이 모르고 이미 붙어 있는 shadow root로 옮긴 꾸밈을 보지 못한다.
   * 기다리는 꾸밈(떨어진 PENDING·REFIT_WAIT)만 IntersectionObserver로 함께 지켜본다 — 어느 트리든 붙어 상자가 생기면 부른다.
   * 떨어져 있는 동안의 콜백은 지켜보기 시작할 때의 한 번뿐이고 아무 일도 하지 않는다. display: none·먼 화면 밖은 보일 때 부른다. ResizeObserver는 코어 CSS가 없는 root의 인라인
   * 꾸밈(가장 깨지는 경우)에서 부르지 않고, 자식 custom element는 떨어진 바탕 요소의 DOM을 바꾼다. <font-kku>는
   * connectedCallback이 있어 넣지 않는다. 콜백이 그린 뒤에 오므로 한 프레임은 고치기 전 모습이 보일 수 있다 */
  var UNSEEN_ROOT_OBSERVERS = typeof WeakMap === "function" ? new WeakMap() : null;
  var UNSEEN_ROOT_WATCHED = typeof WeakMap === "function" ? new WeakMap() : null;
  var UNSEEN_ROOT_MARGIN = "100000px";

  function watchUnseenRoot(host) {
    var doc = host.ownerDocument;
    var view = doc && doc.defaultView;
    var Observer = view && view.IntersectionObserver;
    if (typeof Observer !== "function" || !UNSEEN_ROOT_OBSERVERS || host.isConnected !== false || isOwnCustomElement(host)) {
      return;
    }
    var observer = UNSEEN_ROOT_OBSERVERS.get(doc);
    if (!observer) {
      observer = new Observer(noticeUnseenRoots, { rootMargin: UNSEEN_ROOT_MARGIN });
      UNSEEN_ROOT_OBSERVERS.set(doc, observer);
    }
    UNSEEN_ROOT_WATCHED.set(host, observer);
    observer.observe(host);
  }

  function unwatchUnseenRoot(host) {
    var observer = UNSEEN_ROOT_WATCHED && UNSEEN_ROOT_WATCHED.get(host);
    if (observer && !PENDING_REFS.has(host) && !REFIT_WAIT_REFS.has(host)) {
      UNSEEN_ROOT_WATCHED.delete(host);
      observer.unobserve(host);
    }
  }

  function noticeUnseenRoots(entries) {
    if (entries.some(function (entry) { return entry.target.isConnected; })) {
      flushWaiting();
    }
  }

  function stopWatchingIfIdle() {
    if (!PENDING.size && !REFIT_WAIT.size && !BORROWED_DECORATORS.size) {
      stopWatchingConnections();
    }
  }

  function noticeConnections(records) {
    if (BORROWED_DECORATORS.size && records.some(function (record) { return record.removedNodes.length; })) {
      BORROWED_DECORATORS.forEach(function (owner) {
        var host = owner.host.deref();
        if (!host) { releaseBorrowedSheets(owner); }
        else if (!host.isConnected) { expireBorrowedSheets(host, STATE.get(host)); }
      });
    }
    if (REFIT_WAIT.size) {
      if (typeof requestAnimationFrame === "function") {
        schedulePendingCheck();
      } else {
        /* 화면 프레임이 없는 환경(rAF 없음)은 관찰자 부름에서 곧바로 — 기다림이 남은 채 관찰자가 끝내 켜져 있지 않게 */
        flushRefitWait();
      }
    }
    flushPending();
  }

  function observeConnections(root) {
    if (!connectObserver || !root || connectObserved.has(root)) {
      return;
    }
    connectObserved.add(root);
    connectObserver.observe(root, { childList: true, subtree: true });
  }

  function startWatchingConnections(doc) {
    if (typeof MutationObserver !== "function") {
      return;
    }
    if (!connectObserver) {
      connectObserver = new MutationObserver(noticeConnections);
      connectObserved = new WeakSet();
      KNOWN_SHADOW_ROOTS.forEach(function (ref) {
        var root = ref.deref();
        if (!root) {
          KNOWN_SHADOW_ROOTS.delete(ref);
          return;
        }
        observeConnections(root);
      });
    }
    if (doc && doc.nodeType === 9) {
      observeConnections(doc);
    }
  }

  function stopWatchingConnections() {
    if (connectObserver) {
      connectObserver.disconnect();
      connectObserver = null;
      connectObserved = null;
    }
  }

  function schedulePendingCheck() {
    if (pendingFrame || typeof requestAnimationFrame !== "function") {
      return;
    }
    pendingFrame = true;
    requestAnimationFrame(function () {
      pendingFrame = false;
      flushWaiting();
    });
  }

  /* 그린 꾸밈을 구조 값(--fy-composition 따위)이 다른 상자로 옮기면 다시 해석한다 — <font-kku>는 connectedCallback이 한다. 문서
   * 전체가 아니라 꾸밈의 조상마다 자식 목록만 듣고, 조상이 정말 달라진 꾸밈만 다음 프레임에 확인한다(같은 목록 안의 차례 바꾸기는
   * 할 일이 없다). 조상은 번호로 적는다 — 꾸밈이 떨어진 뒤에도 옛 조상을 붙들지 않게. 떼어 둔 꾸밈을 나중에, 바탕 요소를 한 번도 품지
   * 않은 상자에 붙이면 듣지 못한다(refreshAll()) */
  var MOVE_NODES = new WeakMap();
  var HOST_PLACES = new WeakMap();
  var moveNodeCount = 0;
  var moveObserver = null;

  function placeOf(host) {
    var place = "";
    for (var node = host.parentNode; node; node = node.parentNode || (node.nodeType === 11 ? node.host : null)) {
      var id = MOVE_NODES.get(node);
      if (!id) {
        id = moveNodeCount += 1;
        MOVE_NODES.set(node, id);
        moveObserver.observe(node, { childList: true });
      }
      place += id + " ";
    }
    return place;
  }

  function watchMoves(host) {
    if (typeof MutationObserver !== "function" || host.isConnected !== true || isOwnCustomElement(host)) { return; }
    moveObserver = moveObserver || new MutationObserver(noticeMoves);
    HOST_PLACES.set(host, placeOf(host));
  }

  function noticeMoves(records) {
    var seen = new Set();
    records.forEach(function (record) {
      [record.addedNodes, record.removedNodes].forEach(function (nodes) {
        Array.prototype.forEach.call(nodes, function (node) {
          if (node.nodeType !== 1 || !node.isConnected || seen.has(node)) { return; }
          seen.add(node);
          var hosts = Array.prototype.slice.call(node.querySelectorAll('[data-fy-upgraded="true"]'));
          hosts.concat([node]).forEach(function (host) {
            if (STATE.has(host) && HOST_PLACES.has(host) && HOST_PLACES.get(host) !== placeOf(host)) { trackPending(host); }
          });
        });
      });
    });
  }

  function flushWaiting() {
    var failures = [];
    tryStep(flushPending, failures);
    tryStep(flushRefitWait, failures);
    stopWatchingIfIdle();
    throwFailures(failures);
  }

  function flushPending() {
    var hosts = [];
    PENDING.forEach(function (ref) {
      var host = ref.deref();
      if (!host) {
        PENDING.delete(ref);
      } else if (host.isConnected) {
        hosts.push(host);
      }
    });
    if (hosts.length) {
      checkHosts(hosts, "connect");
    }
    stopWatchingIfIdle();
  }

  // ── Selection and copy (ADR-003 보강, ADR-025 §12) ─────────


  /* ── §19 고르기·복사 ── 자모 단위 선택(sourceUnits·drawnUnits·pickDrawn), 그림자 경계 범위, 끌기 조정(steerDrag), 원문 거울, 클립보드 복사·잘라내기, sourceRange */
  /* 그린 글자는 자모 단위로 고른다. 런타임이 그린 관리 root(data-fy-select="jamo")만 고를 수 있고 — 런타임 없는 정적 HTML은
   * 코어 CSS의 user-select: none 그대로라 복사하면 원문 거울(sr-source)이 나온다 — 원문 거울은 선택 밖이다. 브라우저 자체
   * 강조는 화면 밖으로 민 노드 글자(원소·그림·기기 글꼴 맞춤)에 칠해져 보이지 않거나 겹치므로 코어 CSS가 지우고, 문서마다
   * selectionchange 하나가 프레임에 한 번 고른 자모를 data-fy-selected로 비춘다 — 바탕 요소 통째는 root 하나("all"),
   * 음절 통째는 글자 칸 띠("all"), 일부는 고른 자모 상자("part" 글자 안 자모마다 ""). 자모 노드에 선택 끝이 닿으면 그 자모를
   * 고른 것으로 친다(노드 글자는 화면 밖이라 브라우저의 글자 위치는 늘 노드 글자 뒤다).
   * 복사·잘라내기(편집 가능한 곳)는 같은 대응으로 원문을 넣는다: 자모 일부만 고른 음절은 음절 통째, 빈칸·줄바꿈(\r\n·\r도)은
   * 원문 그대로, 음절은 NFC. 바탕 요소 밖 글은 브라우저 직렬화를 그대로 쓴다 — 범위 끝을 원문 거울 안으로 옮기고 관리 root를
   * 잠깐 display: none(data-fy-select="copy")으로 둔 채 selection.toString()을 읽은 뒤 선택을 되돌린다. */
  var SELECT_LINE_BREAK = /\r\n|\r|\n/g;
  var SELECT_UNITS = new WeakMap();
  var SELECT_WATCHED = new WeakSet();
  var SELECT_MARKS = new WeakMap();
  var SELECT_FRAMES = [];
  var SELECT_POINTERS = new WeakMap();
  var SELECT_HOST_STYLES = OPTION_INLINE_VARIABLES;
  var SELECT_ELEMENT_MIRRORS = OPTION_MIRROR_ATTRIBUTES;

  function nfc(text) {
    return typeof text.normalize === "function" ? text.normalize("NFC") : text;
  }

  /* 원문을 그린 차례의 단위로 — 글자(glyph, 자소 글자 하나), 빈칸 묶음(space), 줄바꿈(break). 단위마다 원문 안 [start, end).
   * 그린 DOM은 NFC·\n으로 고친 글로 만들므로(buildTextModel) 원문 쪽 자리를 따로 센다. */
  function sourceUnits(source, segmenter) {
    var units = [];
    var lines = [];
    var from = 0;
    var match;
    SELECT_LINE_BREAK.lastIndex = 0;
    while ((match = SELECT_LINE_BREAK.exec(source))) {
      lines.push([from, match.index, match.index + match[0].length]);
      from = match.index + match[0].length;
    }
    lines.push([from, source.length, source.length]);
    lines.forEach(function (line, index) {
      var at = line[0];
      var space = -1;
      eachGrapheme(source.slice(line[0], line[1]), segmenter, function (grapheme) {
        if (isInlineSpace(grapheme)) {
          if (space < 0) {
            space = at;
          }
        } else {
          if (space >= 0) {
            units.push({ kind: "space", start: space, end: at });
            space = -1;
          }
          units.push({ kind: "glyph", start: at, end: at + grapheme.length });
        }
        at += grapheme.length;
      });
      if (space >= 0) {
        units.push({ kind: "space", start: space, end: at });
      }
      if (index < lines.length - 1) {
        units.push({ kind: "break", start: line[1], end: line[2] });
      }
    });
    return units;
  }

  function elementChildren(node) {
    return Array.prototype.filter.call(node.childNodes || [], function (child) {
      return child.nodeType === 1;
    });
  }

  /* form 안에서 이름이 childNodes인 입력 칸도 자식 목록을 가릴 수 있다. */
  var SELECT_CHILDREN = typeof Node === "function" && Node.prototype && Object.getOwnPropertyDescriptor(Node.prototype, "childNodes");

  function selectionChildren(node) {
    return SELECT_CHILDREN && SELECT_CHILDREN.get ? SELECT_CHILDREN.get.call(node) : node.childNodes;
  }

  function nodeIndex(node) {
    var parent = node.parentNode;
    return parent ? Array.prototype.indexOf.call(selectionChildren(parent), node) : 0;
  }

  function hasPart(node, token) {
    return (" " + (node.getAttribute("part") || "") + " ").indexOf(" " + token + " ") >= 0;
  }

  /* 관리 root의 그린 노드를 원문과 같은 차례로. 실제 자식 순번에는 텍스트와 주석도 들어간다.
   * 선택 중에만 이 목록을 갖고, 다음 번에는 바뀐 DOM을 다시 본다. */
  function drawnUnits(root) {
    var units = [];
    var lines = 0;
    Array.prototype.forEach.call(root.childNodes, function (line, lineIndex) {
      if (line.nodeType !== 1 || !hasPart(line, "line")) { return; }
      if (lines++) {
        units.push({ kind: "break", node: root, offset: lineIndex });
      }
      Array.prototype.forEach.call(line.childNodes, function (child, childIndex) {
        if (child.nodeType !== 1) { return; }
        if (hasPart(child, "space")) {
          units.push({ kind: "space", node: child, offset: childIndex });
        } else if (hasPart(child, "word")) {
          Array.prototype.forEach.call(child.childNodes, function (glyph, glyphIndex) {
            if (glyph.nodeType === 1 && hasPart(glyph, "glyph") && !glyph.hasAttribute("data-fy-probe")) {
              units.push({ kind: "glyph", node: glyph, offset: glyphIndex });
            }
          });
        }
      });
    });
    return units;
  }

  /* 분절기가 없어도 결합 부호·이어 붙인 그림을 앞 글자에서 떼어 잘라내지 않는다. */
  function joinedAt(text, at) {
    return at > 0 && at < text.length && !/[\r\n]/.test(text.charAt(at - 1)) && (text.charAt(at - 1) === "\u200d" ||
      /^[\p{M}\u200d\u{1f3fb}-\u{1f3ff}\u{e0020}-\u{e007f}]/u.test(text.slice(at, at + 2)));
  }

  /* 분절기 없이 그려 각 코드 포인트가 한 칸이어도 글자소 안을 자르지 않는다. 그리기·복사는 그대로 둔다.
   * 범위는 spec/tables.json의 unicode.graphemeClusterBreak와 indicConjunctBreak를 따른다. */
  function precedingPoint(text, at) {
    return Array.from(text.slice(Math.max(0, at - 2), at)).pop();
  }

  function joinsHangul(prev, next) {
    if (CUT_L.test(prev)) { return CUT_L.test(next) || CUT_V.test(next) || isHangulSyllable(next); }
    /* 완성 음절은 끝의 첫가끝 낱자로 다음 글자와 이어지는지 본다(예: 가ᇫ). */
    var last = isHangulSyllable(prev) ? prev.normalize("NFD").slice(-1) : prev;
    return CUT_V.test(last) ? CUT_V.test(next) || CUT_T.test(next) : CUT_T.test(last) && CUT_T.test(next);
  }

  function splitsCluster(text, at) {
    if (at <= 0 || at >= text.length) { return false; }
    if (joinedAt(text, at)) { return true; }
    var prev = precedingPoint(text, at);
    var next = String.fromCodePoint(text.codePointAt(at));
    if (joinsHangul(prev, next)) { return true; }
    /* GB9–9b 중 결합 부호 외의 붙임 글자와, 이 엔진의 유니코드 표로는 판정할 수 없는 글자. */
    if (CUT_PREPEND.test(prev) || /[\u200c\uff9e\uff9f\u0e33\u0eb3]/.test(next) || /\p{Cn}/u.test(prev + next)) { return true; }
    /* GB9c. 연결 부호가 두 자음을 이을 때만 막는다. 연결 부호 뒤에 한글이 올 수도 있다. */
    if (CUT_CONSONANT.test(next)) {
      var linked = false;
      while (/[\p{M}\u200d\uff9e\uff9f\u{1f3fb}-\u{1f3ff}\u{e0020}-\u{e007f}]/u.test(prev)) {
        if (CUT_LINKER.test(prev)) { linked = true; }
        at -= prev.length;
        if (!at) { return false; }
        prev = precedingPoint(text, at);
      }
      return linked && CUT_CONSONANT.test(prev);
    }
    /* 국기는 앞에서 두 개씩 묶었을 때 짝이 갈리는 경계만 막는다. */
    function regional(i) {
      var code = text.codePointAt(i);
      return code >= 0x1f1e6 && code <= 0x1f1ff;
    }
    if (!regional(at)) { return false; }
    var odd = false;
    for (var i = at - 2; i >= 0 && regional(i); i -= 2) { odd = !odd; }
    return odd;
  }

  /* NFC에서 합쳐진 글자와 풀린 글자가 같은 줄에 있으면 글자 수가 같아도 위치가 어긋난다. 양쪽을 한 번씩
   * 걷고 NFD 길이가 만나는 곳마다 실제 글도 대조한다. 재정렬될 수 있는 부호는 한꺼번에 보고, 원문 한 글자가
   * 여러 글자로 갈라진 곳의 중간 위치는 비워 둔다. 개행은 양쪽 모두 원문 그대로다. */
  function originalOffsets(source, text) {
    var offsets = [0];
    var from = 0, rawFrom = 0, raw = 0, delta = 0;
    for (var at = 0; at < text.length;) {
      var glyph = String.fromCodePoint(text.codePointAt(at));
      at += glyph.length;
      delta += glyph.normalize("NFD").length;
      while (delta > 0 && raw < source.length) {
        var part = String.fromCodePoint(source.codePointAt(raw));
        raw += part.length;
        delta -= part.normalize("NFD").length;
      }
      if (!delta && !joinedAt(text, at) && !joinedAt(source, raw)) {
        if (nfc(source.slice(rawFrom, raw)) !== text.slice(from, at)) { break; }
        offsets[at] = raw;
        from = at;
        rawFrom = raw;
      }
    }
    return offsets;
  }

  function rawOffset(table, at) {
    return table.offsets ? table.offsets[at] : at;
  }

  function sourceTable(state) {
    var text = nfc(state.source);
    return { text: text, units: sourceUnits(text, state.segmenter),
      offsets: text === state.source ? null : originalOffsets(state.source, text) };
  }

  /* 작업실에 주는 표도 그린 차례를 따른다. 원문 한 글자가 여러 칸으로 갈라지면
   * 그 틈을 짐작하지 않고 원문 표로 돌려보내 작업실이 표시와 맞는지 확인하게 한다.
   * 호출자가 고쳐도 선택에 영향이 없게 매번 별도 표를 만든다. */
  function usageUnits(state) {
    var table = sourceTable(state);
    if (!table.offsets) { return table.units; }
    for (var i = 0; i < table.units.length; i += 1) {
      var unit = table.units[i];
      unit.start = table.offsets[unit.start];
      unit.end = table.offsets[unit.end];
      if (unit.start === undefined || unit.end === undefined) {
        return sourceUnits(state.source, state.segmenter);
      }
    }
    return table.units;
  }

  function unitTable(host, state, drawn) {
    var table = SELECT_UNITS.get(host);
    if (!table) {
      table = sourceTable(state);
      SELECT_UNITS.set(host, table);
    }
    return table.units.length === drawn.length && table.units.every(function (unit, index) {
      var shown = drawn[index];
      return unit.kind === shown.kind && (unit.kind !== "glyph" ||
        shown.node.dataset.source === table.text.slice(unit.start, unit.end));
    }) ? table : null;
  }

  /* 범위가 노드를 통째로 담는가(노드 앞뒤 위치가 모두 범위 안) */
  function containsNode(range, node, offset) {
    var parent = node.parentNode;
    if (!parent) {
      return false;
    }
    var index = offset === undefined ? nodeIndex(node) : offset;
    return range.comparePoint(parent, index) === 0 && range.comparePoint(parent, index + 1) === 0;
  }

  function samePoint(range, end, node, offset) {
    return end
      ? range.endContainer === node && range.endOffset === offset
      : range.startContainer === node && range.startOffset === offset;
  }

  /* 노드 안 글자를 한 자라도 고르는가 — 화면에 보이는 글자(기기 글꼴 낱글자)에만 쓴다 */
  function textCovered(range, node) {
    var texts = [];
    (function walk(current) {
      Array.prototype.forEach.call(current.childNodes || [], function (child) {
        if (child.nodeType === 3) {
          texts.push(child);
        } else if (child.nodeType === 1) {
          walk(child);
        }
      });
    })(node);
    if (!texts.length) {
      return range.intersectsNode(node);
    }
    return texts.some(function (text) {
      var length = (text.data || "").length;
      var after = range.comparePoint(text, length);
      var before = range.comparePoint(text, 0);
      return length > 0 && after >= 0 && !(after === 0 && samePoint(range, false, text, length)) &&
        before <= 0 && !(before === 0 && samePoint(range, true, text, 0));
    });
  }

  function partNodes(node, token) {
    var found = [];
    (function walk(current) {
      elementChildren(current).forEach(function (child) {
        if (hasPart(child, token)) {
          found.push(child);
        } else {
          walk(child);
        }
      });
    })(node);
    return found;
  }

  /* 시작점이 선택 시작 이상인 첫 단위와 선택 끝을 지난 첫 단위를 찾는다. 줄바꿈은 다음 줄 앞 위치다. */
  function selectionBoundary(range, drawn, end) {
    var lo = 0, hi = drawn.length;
    while (lo < hi) {
      var mid = (lo + hi) >>> 1;
      var unit = drawn[mid];
      var position = range.comparePoint(unit.node, unit.kind === "break" ? unit.offset : 0);
      if (position < 0 || (end && position === 0)) { lo = mid + 1; }
      else { hi = mid; }
    }
    return lo;
  }

  /* 안쪽은 통째로 담긴다. 시작이 자모 한가운데라면 첫 경계 바로 앞 단위도 닿을 수 있다.
   * 양 끝에서만 자모·낱글자·빈칸·줄바꿈의 포함 조건을 확인한다. */
  function pickDrawn(range, drawn) {
    var picked = [];
    var first = selectionBoundary(range, drawn, false);
    var after = selectionBoundary(range, drawn, true);
    for (var index = Math.max(0, first - 1); index < after; index += 1) {
      var unit = drawn[index];
      var node = unit.node;
      var inside = index > first && index + 1 < after;
      if (unit.kind === "break") {
        if (inside || (range.comparePoint(node, unit.offset) === 0 && !samePoint(range, false, node, unit.offset) &&
            !samePoint(range, true, node, unit.offset))) {
          picked.push({ index: index, kind: "break" });
        }
        continue;
      }
      if (!inside && !range.intersectsNode(node)) { continue; }
      if (inside || containsNode(range, node, unit.offset)) {
        picked.push({ index: index, kind: unit.kind, node: node, state: "all" });
        continue;
      }
      if (unit.kind === "space") {
        continue;
      }
      var jamo = partNodes(node, "jamo");
      if (jamo.length) {
        var touched = jamo.filter(function (each) {
          return range.intersectsNode(each);
        });
        if (touched.length) {
          picked.push({ index: index, kind: "glyph", node: node, state: touched.length === jamo.length ? "all" : "part", jamo: touched });
        }
        continue;
      }
      var content = partNodes(node, "content")[0];
      if (content && (content.hasAttribute("data-fy-standalone") ? range.intersectsNode(content) : textCovered(range, content))) {
        picked.push({ index: index, kind: "glyph", node: node, state: "all" });
      }
    }
    return picked;
  }

  /* 원문 거울 글자 안에서만 고른 범위(코드가 고른 범위)는 원문 위치 그대로다. 그린 root를 지나 거울을 덮는 범위는 그린 쪽으로
   * 센다 — 거울은 root 뒤에 있어 root 안에서 시작해 바탕 요소 밖으로 나가는 범위가 늘 덮는다 */
  function pickMirror(range, host) {
    var text = mirrorText(host);
    return text && range.startContainer === text && range.endContainer === text && range.endOffset > range.startOffset
      ? [range.startOffset, range.endOffset] : null;
  }

  function wholeSelection(host, other) {
    var state = other || currentDrawing(host);
    var root = getManagedRoot(host);
    if (!state || !root || !state.source) {
      return null;
    }
    return {
      host: host, root: root, state: state, exact: true, whole: true,
      start: 0, end: state.source.length, text: nfc(state.source), marks: [[root, "all"]]
    };
  }

  /* 바탕 요소 하나에서 범위가 고른 원문: start·end는 원문 위치, text는 NFC, marks는 강조할 노드 */
  function hostSelection(host, range, other) {
    var state = other || currentDrawing(host);
    var root = getManagedRoot(host);
    if (!state || !root || !state.source || range.collapsed) {
      return null;
    }
    if (containsNode(range, root)) {
      return wholeSelection(host, other);
    }
    var inRoot = range.intersectsNode(root);
    var mirror = pickMirror(range, host);
    if (!inRoot && !mirror) {
      return null;
    }
    var drawn = drawnUnits(root);
    var table = other ? transferredUnits(state.source, drawn) : unitTable(host, state, drawn);
    if (other && table && table.text !== state.source) { table.offsets = originalOffsets(state.source, table.text); }
    if (!table) {
      /* 일부를 골랐는데 표시와 원문이 맞지 않으면 전체를 골랐다고 짐작하지 않는다. */
      return { host: host, root: root, state: state, invalid: true, exact: false, marks: [] };
    }
    var first = -1, last = -1;
    var marks = [];
    function mark(pick) {
      if (first < 0) { first = pick.index; }
      last = pick.index;
      if (pick.node) {
        marks.push([pick.node, pick.kind === "space" ? "" : pick.state]);
      }
      (pick.state === "part" ? pick.jamo : []).forEach(function (node) {
        marks.push([node, ""]);
      });
    }
    if (inRoot) {
      pickDrawn(range, drawn).forEach(mark);
    }
    if (mirror) {
      var group = 0;
      table.units.forEach(function (unit, index) {
        var end = rawOffset(table, unit.end);
        if (end === undefined) { return; }
        if (rawOffset(table, table.units[group].start) < mirror[1] && end > mirror[0]) {
          for (var i = group; i <= index; i += 1) {
            var each = drawn[i];
            mark({ index: i, kind: each.kind, node: each.kind === "break" ? null : each.node, state: "all" });
          }
        }
        group = index + 1;
      });
    }
    if (first < 0) {
      return null;
    }
    var from = table.units[first].start;
    var to = table.units[last].end;
    var start = rawOffset(table, from);
    var end = rawOffset(table, to);
    var exact = start !== undefined && end !== undefined;
    return {
      host: host, root: root, state: state, exact: exact, whole: false,
      start: exact ? start : 0, end: exact ? end : state.source.length,
      text: table.text.slice(from, to), marks: marks
    };
  }

  /* 공개: 범위(Range·StaticRange)가 바탕 요소에서 고른 원문 — 복사가 쓰는 대응. 고른 것이 없으면 null */
  function sourceRange(host, range) {
    if (!isElementNode(host) || !range) {
      return null;
    }
    var live = range;
    if (typeof range.comparePoint !== "function") {
      var doc = host.ownerDocument;
      if (!doc || typeof doc.createRange !== "function") {
        return null;
      }
      live = doc.createRange();
      try {
        live.setStart(range.startContainer, range.startOffset);
        live.setEnd(range.endContainer, range.endOffset);
      } catch (error) {
        return null;
      }
    }
    var picked;
    try {
      picked = hostSelection(host, live);
    } catch (error) {
      return null;
    }
    return picked && !picked.invalid ? { start: picked.start, end: picked.end, text: picked.text } : null;
  }

  // ── 선택 범위와 그림자 트리

  function treeOf(node) {
    return typeof node.getRootNode === "function" ? node.getRootNode() : node.ownerDocument;
  }

  function hostOfTree(tree) {
    return tree && tree.nodeType === 11 && tree.host ? tree.host : null;
  }

  function treeChain(node) {
    var chain = [];
    var tree = treeOf(node);
    while (tree) {
      chain.push(tree);
      var host = hostOfTree(tree);
      tree = host ? treeOf(host) : null;
    }
    return chain;
  }

  /* 노드를 담은 그 트리의 노드 — 바탕 요소 자신이거나, 그것을 그림자 안에 품은 그림자 호스트 */
  function anchorIn(tree, node) {
    var current = node;
    while (current) {
      var own = treeOf(current);
      if (own === tree) {
        return current;
      }
      current = hostOfTree(own);
    }
    return null;
  }

  function knownShadowRoots(doc) {
    var roots = [];
    KNOWN_SHADOW_ROOTS.forEach(function (ref) {
      var root = ref.deref();
      if (root && root.host && root.host.ownerDocument === doc) {
        roots.push(root);
      }
    });
    return roots;
  }

  /* 선택 범위를 그림자 경계까지 본다(getComposedRanges) — 없으면 문서 범위 */
  function composedRanges(doc, selection, count, copying) {
    var ranges = [];
    if (count === undefined) { count = selection.rangeCount; }
    for (var index = 0; index < count; index += 1) {
      ranges.push(selection.getRangeAt(index));
    }
    if (typeof selection.getComposedRanges === "function") {
      var roots = knownShadowRoots(doc);
      /* 두 창이 한 문서에서 복사할 때, 자기가 그린 그림자의 조상도 알려 준다.
       * WebKit은 이 경계를 빼면 안쪽 그림자째 고른 범위를 돌려주지 않는다. */
      if (copying && roots.length) {
        var known = new Set(roots);
        roots.forEach(function (root) {
          for (var tree = treeOf(root.host); hostOfTree(tree) && !known.has(tree); tree = treeOf(tree.host)) {
            known.add(tree);
            roots.push(tree);
          }
        });
      }
      var composed = null;
      try {
        composed = Array.prototype.slice.call(selection.getComposedRanges({ shadowRoots: roots }));
      } catch (error) {
        try {
          composed = Array.prototype.slice.call(selection.getComposedRanges.apply(selection, roots));
        } catch (ignored) { /* 아래 */ }
      }
      /* 그림자 트리에 닿지 않는 선택이면 getRangeAt 그대로 — Firefox의 getComposedRanges는 extend·setBaseAndExtent로 옮긴 끝을
       * 따라오지 않는다(끌기 맞춤이 옮긴 끝이 복사에서 빠졌다, 0.1.3 탐색 matrix-11) */
      if (composed && !(composed.length === ranges.length && ranges.concat(composed).every(function (range) {
        return inDocumentTree(doc, range.startContainer) && inDocumentTree(doc, range.endContainer);
      }))) {
        return composed;
      }
    }
    return ranges;
  }

  function inDocumentTree(doc, node) {
    return typeof node.getRootNode === "function" ? node.getRootNode() === doc : true;
  }

  function liveSegment(doc, startNode, startOffset, endNode, endOffset) {
    var range = doc.createRange();
    try {
      range.setStart(startNode, startOffset);
      range.setEnd(endNode, endOffset);
    } catch (error) {
      return null;
    }
    return range.collapsed ? null : { tree: treeOf(startNode), range: range };
  }

  /* 그림자 경계를 넘는 범위를 트리 하나씩의 살아 있는 범위로 나눈다(문서 차례) — 시작 쪽 트리의 끝까지, 공통 트리의 가운데,
   * 끝 쪽 트리의 처음부터 */
  function treeSegments(doc, range) {
    var startChain = treeChain(range.startContainer);
    var endChain = treeChain(range.endContainer);
    var common = null;
    for (var index = 0; index < startChain.length && !common; index += 1) {
      if (endChain.indexOf(startChain[index]) >= 0) {
        common = startChain[index];
      }
    }
    if (!common) {
      return [];
    }
    var head = [];
    var tail = [];
    var start = [range.startContainer, range.startOffset];
    while (treeOf(start[0]) !== common) {
      var tree = treeOf(start[0]);
      head.push(liveSegment(doc, start[0], start[1], tree, tree.childNodes.length));
      var host = hostOfTree(tree);
      start = [host.parentNode, nodeIndex(host) + 1];
    }
    var end = [range.endContainer, range.endOffset];
    while (treeOf(end[0]) !== common) {
      var endTree = treeOf(end[0]);
      tail.unshift(liveSegment(doc, endTree, 0, end[0], end[1]));
      var endHost = hostOfTree(endTree);
      end = [endHost.parentNode, nodeIndex(endHost)];
    }
    return head.concat([liveSegment(doc, start[0], start[1], end[0], end[1])], tail).filter(Boolean);
  }

  function selectionHosts(doc, copying) {
    var hosts = [];
    function add(host) {
      // registerHost는 같은 요소를 한 번만 넣으며 querySelectorAll도 중복이 없다.
      if (host.ownerDocument === doc && host.isConnected && STATE.has(host)) {
        hosts.push(host);
      }
    }
    if (HAS_WEAKREF) {
      forEachRegistered(add);
    } else if (typeof doc.querySelectorAll === "function") {
      Array.prototype.forEach.call(doc.querySelectorAll('[data-fy-upgraded="true"]'), add);
      if (copying) {
        knownShadowRoots(doc).forEach(function (tree) {
          Array.prototype.forEach.call(tree.querySelectorAll('[data-fy-upgraded="true"]'), add);
        });
      }
    }
    return hosts;
  }

  /* 지금 선택이 고른 바탕 요소들 — 트리 조각마다, 그 트리의 바탕 요소는 자모 단위로, 조각이 통째로 품은 그림자 안의 것은 통째로 */
  function selectionPlan(doc, copying, retired) {
    var selection = typeof doc.getSelection === "function" ? doc.getSelection() : null;
    if (!selection || !selection.rangeCount) {
      return null;
    }
    var segments = [];
    composedRanges(doc, selection, undefined, copying).forEach(function (range) {
      segments = segments.concat(treeSegments(doc, range));
    });
    var hosts = segments.length ? selectionHosts(doc, copying) : [];
    /* 바깥 양 끝이 일반 글이어도 닫힌 창의 그림자 제목을 통째로 고를 수 있다. */
    if (!hosts.length && !retired) {
      return null;
    }
    var picks = [];
    var excluded = false;
    var pending = false;
    var memo = new Map();
    segments.forEach(function (segment) {
      segment.skipped = [];
      var common = segment.range.commonAncestorContainer;
      var contains = doc.contains;
      hosts.forEach(function (host) {
        var anchor = anchorIn(segment.tree, host);
        // 범위의 공통 조상과 서로 포함하지 않는 가지는 경계를 잴 필요가 없다.
        // 그림자 안의 글은 이 트리에 속한 호스트로 판단한다. form의 이름 있는 칸이 contains를 가릴 수도 있다.
        if (!anchor || (common && typeof contains === "function" &&
            !contains.call(common, anchor) && !contains.call(anchor, common))) {
          return;
        }
        var pick = null;
        try {
          if (anchor === host) {
            pick = hostSelection(host, segment.range);
          } else if (containsNode(segment.range, anchor)) {
            pick = wholeSelection(host);
          }
        } catch (error) {
          pick = null;
        }
        /* 다른 창에서 지운 root가 아직 관찰자에게 닿지 않았다면 일반 글로
         * 오인해 가운데만 삭제할 수 있다. 대기 중인 입력을 건드리지 않고 확인한다. */
        if (copying && (pick || segment.range.intersectsNode(anchor))) {
          var state = currentDrawing(host);
          if (state && (state.root !== getManagedRoot(host) || readLiveSource(host, state, true, true) !== null)) {
            pending = true;
          }
        }
        /* 고르지 못하는 바탕이 섞였으면 그린 트리와 원문 거울 모두 복제에서 제외한다. */
        if (pick && !selectableChain(pick.root, memo)) {
          excluded = true;
          segment.skipped.push(host);
        } else if (pick) {
          pick.segment = segment;
          pick.nested = anchor !== host;
          picks.push(pick);
        }
      });
    });
    return { selection: selection, segments: segments, picks: picks, hosts: hosts, excluded: excluded, pending: pending };
  }

  // ── 강조 거울

  function watchSelection(doc) {
    if (!doc || doc.nodeType !== 9 || SELECT_WATCHED.has(doc) || typeof doc.addEventListener !== "function") {
      return;
    }
    SELECT_WATCHED.add(doc);
    /* 표는 문서의 창에서 만들어 먼저 참여한 다른 창을 붙들지 않는다. */
    if (CLIPBOARD_KEY && doc.defaultView && doc.defaultView !== global) {
      if (!Object.getOwnPropertyDescriptor(doc, CLIPBOARD_KEY) && Object.isExtensible(doc)) {
        try {
          Object.defineProperty(doc, CLIPBOARD_KEY, { value: new doc.defaultView.WeakMap() });
        } catch (ignore) { /* 문서가 표를 허용하지 않는다. */ }
      }
      if (typeof global.addEventListener === "function") { global.addEventListener("pagehide", retireForeignHosts, true); }
    }
    doc.addEventListener("selectionchange", function () {
      scheduleSelectionMirror(doc);
    });
    doc.addEventListener("copy", nominateClipboard, true);
    doc.addEventListener("cut", nominateClipboard, true);
    doc.addEventListener("copy", handleClipboardEvent);
    doc.addEventListener("cut", handleClipboardEvent);
    var view = doc.defaultView;
    (view && typeof view.addEventListener === "function" ? view : doc).addEventListener("dragstart", function (event) {
      handleSelectionDrag(doc, event);
    }, true);
    /* 마우스로 끄는 동안 포인터 자리를 기억한다 — 빛 칠 노드처럼 숨긴(visibility) 자모 안에는 브라우저가 선택 끝을 두지 못해 다음 빈칸으로
     * 건너뛰므로, 끌기를 런타임이 맡는다(steerDrag). 페이지가 누르기를 막으면(pointerdown·mousedown preventDefault — 브라우저도
     * 고르지 않는다) 끝을 옮기지도, 두세 번 누르기로 고르지도 않는다 — 막혔는지는 페이지 듣개가 다 돈 뒤(문서 거품) 본다 */
    var listen = { capture: true, passive: true };
    doc.addEventListener("pointerdown", function (event) {
      var path = typeof event.composedPath === "function" ? event.composedPath() : [];
      var target = path[0] || event.target;
      var jamo = pressedJamo(event);
      var mouse = event.button === 0 && event.pointerType !== "touch";
      SELECT_POINTERS.set(doc, { x: event.clientX, y: event.clientY, from: [event.clientX, event.clientY], down: true,
        armed: false, moved: false, mouse: mouse, jamo: jamo, anchor: mouse ? pressAnchor(doc, event, target) : null,
        quiet: quietPress(jamo, target), inert: inertPress(target), shift: event.shiftKey, start: null });
    }, listen);
    doc.addEventListener("selectstart", noteSelectStart, listen);
    doc.addEventListener("mousedown", function (event) {
      var pointer = SELECT_POINTERS.get(doc);
      if (pointer) {
        pointer.armed = pointer.mouse && !event.defaultPrevented;
      }
    }, { passive: true });
    doc.addEventListener("pointermove", function (event) {
      var pointer = SELECT_POINTERS.get(doc);
      if (pointer && pointer.down) {
        pointer.x = event.clientX;
        pointer.y = event.clientY;
        pointer.moved = pointer.moved || Math.abs(pointer.x - pointer.from[0]) + Math.abs(pointer.y - pointer.from[1]) > 3;
        /* 끄는 동안 프레임마다 맞춘다 — 숨긴 자모를 누르면 Firefox는 범위를 만들지 않아 selectionchange가 오지 않고, 한 번 맞춘 뒤에는
         * 브라우저가 끝을 다시 옮겨도 접히지 않는다(0.1.3 탐색 api-22) */
        if (pointer.armed && pointer.moved) {
          scheduleSelectionMirror(doc);
        }
      }
    }, listen);
    ["pointerup", "pointercancel"].forEach(function (type) {
      doc.addEventListener(type, function (event) {
        var pointer = SELECT_POINTERS.get(doc);
        /* 끌지 않은 Shift+누르기도 선택 끝을 옮기고(낱말 사이 칸을 누르면 브라우저가 끝을 다음 음절에 둔다, 0.1.3 탐색 api-23), 바탕 요소
         * 안을 누르기만 했으면 캐럿을 누른 자리에 둔다 — 빛 칠·그림 세트에서는 브라우저 캐럿이 다음 보이는 글로 가서 이어지는
         * Shift+누르기가 거기서 늘었다 */
        var steer = pointer && pointer.armed && (pointer.moved || pointer.shift || pointer.anchor);
        if (pointer && pointer.down && steer && type === "pointerup") {
          steerDrag(doc, event.clientX, event.clientY);
        }
        if (pointer) {
          pointer.down = false;
          pointer.armed = pointer.armed && type === "pointerup";
          /* 브라우저가 놓기(mouseup 기본 동작)에서 선택을 다시 정할 수 있어 다음 프레임에 한 번 더 옮긴다(두세 번 누르기 고르기는
           * click에서 이 맞춤을 거둔다) */
          pointer.release = Boolean(pointer.armed && steer);
          if (pointer.release) {
            scheduleSelectionMirror(doc);
          }
        }
      }, listen);
    });
    doc.addEventListener("click", function (event) {
      var pointer = SELECT_POINTERS.get(doc);
      if (pointer && pointer.armed) {
        if (event.detail >= 2) {
          pointer.release = false;
        }
        try {
          selectByClicks(doc, event);
        } catch (error) { /* 브라우저가 그 범위를 받지 않으면 브라우저 선택 그대로 */ }
      }
    }, { passive: true });
  }

  /* 누른 자리 — 그린 관리 root 안의 자모·낱말 사이 칸·글자 칸(그 글자의 첫 자모)을 눌렀으면 그 노드(quietPress가 본다).
   * 빛 칠의 숨긴 자모는 맞힘 영역이 좁아 글자 가장자리를 누르면 낱말·줄 노드가 잡힌다 — 그때는 누른 자리를 품은 글자·칸 */
  function pressedJamo(event) {
    var path = typeof event.composedPath === "function" ? event.composedPath() : [];
    var target = path[0] || event.target;
    var element = target && (target.nodeType === 1 ? target : target.parentNode);
    var under = element ? pointerTarget(element, event.clientX, event.clientY) : null;
    return under ? under.node : null;
  }

  /* Firefox가 selectstart 없이 아무것도 고르지 않는 누르기인가 — 빛 칠 자모(matrix-11 — 기기 글꼴 맞춤의 빛 칠 자모는 숨기지 않아도
   * Firefox가 캐럿을 두지 않는다, api-25), 숨긴(visibility) 자모, 그림 세트 자모 안의 SVG 그림(0.1.3 탐색 xbrowser-17). pressSelects가
   * 그때는 이 누르기를 고르기 시작으로 본다 */
  function quietPress(jamo, target) {
    var view = jamo && jamo.ownerDocument ? jamo.ownerDocument.defaultView : null;
    if (!view) {
      return false;
    }
    return (hasPart(jamo, "jamo") && !!jamo.closest("[data-fy-glow]:not([data-fy-material])")) ||
      view.getComputedStyle(jamo).visibility === "hidden" || !!(target && target.namespaceURI === "http://www.w3.org/2000/svg");
  }

  /* 누른 자리가 단추·링크·끌 수 있는 요소 안인가(그림자 경계 너머까지) — 브라우저는 거기서 끌면 글을 고르지 않는다. WebKit은
   * draggable 안을 눌러도 selectstart를 보낸다(0.1.3 탐색 api-27) */
  function inertPress(target) {
    for (var current = target && target.nodeType === 1 ? target : target && target.parentNode; current && current.nodeType === 1;
      current = composedParent(current)) {
      if (current.localName === "button" || (current.localName === "a" && current.hasAttribute("href")) ||
          current.getAttribute("draggable") === "true") {
        return true;
      }
    }
    return false;
  }

  function noteSelectStart(event) {
    var node = event.target;
    var doc = node && (node.nodeType === 9 ? node : node.ownerDocument);
    var pointer = doc ? SELECT_POINTERS.get(doc) : null;
    if (pointer && pointer.down) {
      pointer.start = event;
    }
  }

  /* 이 누르기로 브라우저가 고르기를 시작했나 — selectstart가 왔고 막히지 않았으면. 단추·링크·draggable 안처럼 브라우저가 고르지 않는
   * 곳, 페이지가 selectstart를 막은 곳(jQuery UI disableSelection)에서는 끌어도 런타임이 고르지 않는다(0.1.3 탐색 api-19·27). 막혔는지는
   * 끄는 동안 본다(페이지 듣개가 다 돈 뒤). selectstart 없이 바탕 요소 자모를 눌렀으면 quietPress일 때만. 바탕 요소 밖을 누르고 끌어
   * 들어오는 고르기는 그대로 맞춘다 */
  function pressSelects(pointer) {
    if (pointer.inert) {
      return false;
    }
    return pointer.start ? !pointer.start.defaultPrevented : !pointer.jamo || pointer.quiet;
  }

  /* 선택의 닻과 끝 [노드, 자리] — 그림자 트리 안 선택이면 Chromium·WebKit은 anchorNode·focusNode를 호스트 자리(문서 트리)로 접어
   * 돌려준다(0.1.3 탐색 api-18). 그때는 getComposedRanges와 direction으로 읽고, 읽을 수 없으면 null */
  function selectionEnds(doc, selection, tree) {
    var anchor = [selection.anchorNode, selection.anchorOffset];
    var focus = [selection.focusNode, selection.focusOffset];
    if (tree === doc || (anchor[0] && anchor[0].getRootNode() === tree)) {
      return { anchor: anchor, focus: focus };
    }
    var range = typeof selection.getComposedRanges === "function" ? composedRanges(doc, selection)[0] : null;
    if (!range || (inDocumentTree(doc, range.startContainer) && inDocumentTree(doc, range.endContainer))) {
      return null;
    }
    var start = [range.startContainer, range.startOffset];
    var end = [range.endContainer, range.endOffset];
    return selection.direction === "backward" ? { anchor: end, focus: start } : { anchor: start, focus: end };
  }

  /* root 안에서 (x, y)를 품은 글자·낱말 사이 칸 */
  function unitAt(root, x, y) {
    if (!root || typeof root.querySelectorAll !== "function") {
      return null;
    }
    var units = root.querySelectorAll('[part~="glyph"], [part~="space"]');
    for (var index = 0; index < units.length; index += 1) {
      var box = units[index].getBoundingClientRect();
      if (x >= box.left && x <= box.right && y >= box.top && y <= box.bottom) {
        return units[index];
      }
    }
    return null;
  }

  /* 포인터 아래 선택 대상 — 그린 관리 root 안의 자모, 낱말 사이 칸, 또는 글자 칸(빛 칠의 숨긴 자모 위에서 Firefox는 자모 대신 글자
   * 칸을 돌려준다 — 그 글자의 첫 자모). 고를 수 없는 곳이면 null */
  function pointerTarget(hit, x, y) {
    var node = hit && typeof hit.closest === "function" ? hit.closest('[part~="jamo"], [part~="space"], [part~="glyph"]') : null;
    if (!node && typeof x === "number" && hit && typeof hit.closest === "function") {
      node = unitAt(hit.closest('[part="root"]'), x, y);
    }
    var root = node ? node.closest('[part="root"]') : null;
    if (!root || root.getAttribute("data-fy-select") !== "jamo" || !selectableChain(root)) {
      return null;
    }
    if (hasPart(node, "glyph")) {
      node = partNodes(node, "jamo")[0] || null;
    }
    return node ? { node: node, root: root, space: hasPart(node, "space") } : null;
  }

  // ── 끌어 고르기: 누른 자리와 끝을 한 곳에서(ADR-003 보강, 2026-10-19 다시 설계)
  /* 브라우저가 정한 선택 자리를 고쳐 쓰던 길(누른 자리 되돌리기·끝 옮기기·줄 끝 너머 맞춤)은 재료마다 브라우저 캐럿이 달라(빛 칠의
   * 숨긴 자모, 그림 세트의 SVG, gothic의 겹친 자모 상자, 그림자 트리) 덧댈 때마다 다른 꼴이 깨졌다(0.1.3 탐색 넷, api-21·22·24·25·28,
   * matrix-13·14, xbrowser-18·19). 이제 끌기를 런타임이 맡는다 — 누를 때 그 자리를, 끄는 동안과 놓을 때 포인터 자리를 같은 셈
   * (dragPoint)으로 선택 자리 [노드, 자리]로 바꿔 setBaseAndExtent로 둔다. 그린 관리 root 안이면 그림 상자(자모·글자·빈칸·화면 줄)로,
   * 밖이면 브라우저 캐럿 자리. 누른 자리와 포인터가 둘 다 바탕 요소 밖이면 브라우저 선택 그대로다. */

  /* 포인터 아래 가장 깊은 요소 — 열린 그림자 트리 안까지(문서의 elementFromPoint는 그림자 호스트에서 멈춘다) */
  function deepElementFromPoint(doc, x, y) {
    var hit = typeof doc.elementFromPoint === "function" ? doc.elementFromPoint(x, y) : null;
    for (var depth = 0; hit && hit.shadowRoot && typeof hit.shadowRoot.elementFromPoint === "function" && depth < 16; depth += 1) {
      var inner = hit.shadowRoot.elementFromPoint(x, y);
      if (!inner || inner === hit) {
        break;
      }
      hit = inner;
    }
    return hit;
  }

  /* 노드를 품은 자모 단위로 고르는 관리 root — 원문 거울이나 바탕 요소 자신이면 그 바탕 요소의 root */
  function selectRootOf(node) {
    var element = node && (node.nodeType === 1 ? node : node.parentNode);
    if (!element || element.nodeType !== 1 || typeof element.closest !== "function") {
      return null;
    }
    var root = element.closest('[part="root"]');
    if (!root) {
      var mirror = element.closest('[part="sr-source"]');
      var host = mirror ? mirror.parentNode : STATE.has(element) ? element : null;
      root = host && STATE.has(host) ? getManagedRoot(host) : null;
    }
    return root && root.getAttribute("data-fy-select") === "jamo" ? root : null;
  }

  /* 브라우저 캐럿 자리 — 바탕 요소 밖 글 */
  function caretPointAt(doc, x, y) {
    try {
      if (typeof doc.caretPositionFromPoint === "function") {
        var position = doc.caretPositionFromPoint(x, y, { shadowRoots: knownShadowRoots(doc) });
        if (position && position.offsetNode) {
          return [position.offsetNode, position.offset];
        }
      }
      if (typeof doc.caretRangeFromPoint === "function") {
        var range = doc.caretRangeFromPoint(x, y);
        if (range) {
          return [range.startContainer, range.startOffset];
        }
      }
    } catch (error) { /* 아래 */ }
    return null;
  }

  /* 글자 안 (x, y)를 품은 자모 — 상자가 겹치면(gothic 받침 칸) 작은 쪽 */
  function jamoAt(glyph, x, y) {
    var found = null;
    var area = Infinity;
    partNodes(glyph, "jamo").forEach(function (jamo) {
      var box = jamo.getBoundingClientRect();
      if (x >= box.left && x <= box.right && y >= box.top && y <= box.bottom && box.width * box.height < area) {
        area = box.width * box.height;
        found = jamo;
      }
    });
    return found;
  }

  /* root 안 (x, y)의 선택 자리 — 자모 위면 그 자모의 맨 앞(범위가 그 자모에 닿아 그 자모를 고른다), 글자·빈칸의 빈 곳이면 그 가운데를
   * 기준으로 앞·뒤(브라우저 캐럿처럼), 아무것도 품지 않으면(줄 끝 너머·줄 사이·글자 위아래) 그 화면 줄에서 포인터 앞의 마지막 글자·빈칸
   * 뒤 — 줄 앞이면 첫 글자 앞 */
  function pointInRoot(root, x, y, hit) {
    var direct = hit && hit.nodeType === 1 && typeof hit.closest === "function" ? hit.closest('[part~="jamo"]') : null;
    if (direct && root.contains(direct)) {
      return [direct, 0];
    }
    var units = Array.prototype.slice.call(root.querySelectorAll('[part~="glyph"], [part~="space"]'));
    if (!units.length) {
      return [root, 0];
    }
    var boxes = units.map(function (unit) { return unit.getBoundingClientRect(); });
    for (var index = 0; index < units.length; index += 1) {
      var box = boxes[index];
      if (x >= box.left && x <= box.right && y >= box.top && y <= box.bottom) {
        var jamo = hasPart(units[index], "glyph") ? jamoAt(units[index], x, y) : null;
        if (jamo) {
          return [jamo, 0];
        }
        return x < box.left + box.width / 2 ? [units[index].parentNode, nodeIndex(units[index])]
          : [units[index].parentNode, nodeIndex(units[index]) + 1];
      }
    }
    /* 화면 줄: 포인터 높이를 품은 단위들, 없으면 가장 가까운 단위와 가운데 높이가 같은 단위들 */
    var row = [];
    boxes.forEach(function (box, i) {
      if (y >= box.top && y <= box.bottom) {
        row.push(i);
      }
    });
    if (!row.length) {
      var nearest = 0;
      var gap = Infinity;
      boxes.forEach(function (box, i) {
        var distance = y < box.top ? box.top - y : y - box.bottom;
        if (distance < gap) {
          gap = distance;
          nearest = i;
        }
      });
      var middle = (boxes[nearest].top + boxes[nearest].bottom) / 2;
      var half = (boxes[nearest].bottom - boxes[nearest].top) / 2;
      boxes.forEach(function (box, i) {
        if (Math.abs((box.top + box.bottom) / 2 - middle) <= half) {
          row.push(i);
        }
      });
    }
    var before = -1;
    row.forEach(function (i) {
      if (boxes[i].right <= x) {
        before = i;
      }
    });
    var unit = units[before >= 0 ? before : row[0]];
    return [unit.parentNode, nodeIndex(unit) + (before >= 0 ? 1 : 0)];
  }

  /* 포인터 (x, y)의 선택 자리. 고를 수 없는 바탕 요소(user-select: none 조상) 위면 null */
  function dragPoint(doc, x, y) {
    var hit = deepElementFromPoint(doc, x, y);
    var root = selectRootOf(hit);
    var caret = null;
    if (!root) {
      caret = caretPointAt(doc, x, y);
      root = caret ? selectRootOf(caret[0]) : null;
    }
    if (root) {
      return selectableChain(root) ? pointInRoot(root, x, y, hit) : null;
    }
    return caret;
  }

  /* 누를 때 정하는 닻 — 바탕 요소 안을 누르면 그 자리, Shift+누르기면 있던 선택의 닻(브라우저가 누르기로 바꾸기 전), 그 밖은 null
   * (브라우저 닻을 쓴다) */
  function pressAnchor(doc, event, target) {
    if (event.shiftKey) {
      var selection = typeof doc.getSelection === "function" ? doc.getSelection() : null;
      if (!selection || !selection.rangeCount) {
        return null;
      }
      var saved = saveSelection(doc, selection);
      var range = saved.ranges.length === 1 ? saved.ranges[0] : null;
      return range ? (saved.backward ? [range.endContainer, range.endOffset] : [range.startContainer, range.startOffset]) : null;
    }
    var root = selectRootOf(target);
    return root && selectableChain(root) ? pointInRoot(root, event.clientX, event.clientY, target) : null;
  }

  /* 끄는 선택을 닻 → 포인터 자리로. 닻도 포인터도 바탕 요소 밖이면 브라우저 선택 그대로, 그림자 경계를 넘으면(트리가 다르면) 그대로 */
  function steerDrag(doc, x, y) {
    var selection = typeof doc.getSelection === "function" ? doc.getSelection() : null;
    var pointer = SELECT_POINTERS.get(doc);
    if (!selection || !pointer || !pressSelects(pointer) || typeof selection.setBaseAndExtent !== "function") {
      return;
    }
    var focus = dragPoint(doc, x, y);
    var anchor = pointer.anchor && pointer.anchor[0].isConnected !== false ? pointer.anchor : null;
    if (!focus || (!(anchor && selectRootOf(anchor[0])) && !selectRootOf(focus[0]))) {
      return;
    }
    if (!anchor) {
      if (!selection.rangeCount) {
        return;
      }
      var ends = selectionEnds(doc, selection, treeOf(focus[0]));
      anchor = ends ? ends.anchor : null;
    }
    if (!anchor || !anchor[0] || treeOf(anchor[0]) !== treeOf(focus[0])) {
      return;
    }
    if (selection.anchorNode === anchor[0] && selection.anchorOffset === anchor[1] &&
        selection.focusNode === focus[0] && selection.focusOffset === focus[1]) {
      return;
    }
    try {
      selection.setBaseAndExtent(anchor[0], anchor[1], focus[0], focus[1]);
    } catch (error) { /* 브라우저가 받지 않으면 그대로 */ }
  }

  function scheduleSelectionMirror(doc) {
    if (SELECT_FRAMES.indexOf(doc) >= 0) {
      return;
    }
    SELECT_FRAMES.push(doc);
    var view = doc.defaultView;
    var run = function () {
      SELECT_FRAMES.splice(SELECT_FRAMES.indexOf(doc), 1);
      mirrorSelection(doc);
    };
    if (view && typeof view.requestAnimationFrame === "function") {
      view.requestAnimationFrame(run);
    } else if (typeof requestAnimationFrame === "function") {
      requestAnimationFrame(run);
    } else {
      setTimeout(run, 16);
    }
  }

  function refreshSelectionMarks(doc) {
    var marks = doc && SELECT_MARKS.get(doc);
    if (marks && marks.size) {
      scheduleSelectionMirror(doc);
    }
  }

  /* 구조가 그대로일 때는 자식 차례로 옮긴다. 짓는 방식을 바꾸면 자모가 다른 묶음으로 들어가거나 합쳐지므로
   * 자모 안과 바로 앞뒤에서 잡은 끝은 그 글자 안의 자모와 역할도 기억한다. */
  function pointPath(root, node, offset, end) {
    if (!node || (node !== root && !root.contains(node))) {
      return null;
    }
    var path = [];
    var edge = node.childNodes[offset - (end ? 1 : 0)];
    var letter = edge && edge.nodeType === 1 && hasPart(edge, "jamo") ? edge : null;
    var inner = -1;
    var glyph = edge && edge.nodeType === 1 && (hasPart(edge, "glyph") || hasPart(edge, "space")) ? edge : null;
    for (var current = node; current !== root; current = current.parentNode) {
      if (current.nodeType === 1) {
        if (hasPart(current, "glyph") || hasPart(current, "space")) { glyph = current; }
        if (hasPart(current, "jamo")) {
          letter = current;
          inner = path.length;
        }
      }
      path.unshift(nodeIndex(current));
    }
    return { path: path, offset: offset, end: end, glyph: glyph, letter: letter, inner: inner };
  }

  /* 다시 그리기 묶음이 쓰기 전에 한 번 읽은 선택(runRenderJobs). 여러 범위일 때는 글자를 재사용하지 않는다. */
  function selectionSnapshot(doc) {
    var selection = typeof doc.getSelection === "function" ? doc.getSelection() : null;
    var count = selection && selection.rangeCount;
    if (!count || typeof selection.setBaseAndExtent !== "function") { return null; }
    if (count > 1) { return { multiple: true }; }
    var range = composedRanges(doc, selection, count)[0];
    if (!range) { return null; }
    var backward = backwardSelection(selection, range);
    return {
      selection: selection,
      backward: backward,
      collapsed: range.collapsed,
      anchorNode: backward ? range.endContainer : range.startContainer,
      anchorOffset: backward ? range.endOffset : range.startOffset,
      focusNode: backward ? range.startContainer : range.endContainer,
      focusOffset: backward ? range.startOffset : range.endOffset
    };
  }

  /* 다른 창의 분절기를 가져오거나 실행하지 않는다. 같은 원문이라도 한쪽에서만
   * 그림 문자나 공백 뒤 결합 부호가 한 글자일 수 있다. 실제 글자·공백 수·줄바꿈을
   * 원문과 끝까지 대조해 맞을 때만 이 표로 선택을 옮긴다. */
  function transferredUnits(source, drawn) {
    var text = nfc(source);
    var units = [];
    var at = 0;
    for (var i = 0; i < drawn.length; i += 1) {
      var part = drawn[i];
      var value;
      if (part.kind === "glyph") {
        value = part.node.dataset.source;
        if (!value || /[\r\n]/.test(value) || isInlineSpace(value)) { return null; }
      } else if (part.kind === "space") {
        var count = Number(part.node.style.getPropertyValue("--fy-space-count"));
        value = text.slice(at, at + count);
        if (value.length !== count || !/^[ \t\u00a0]+$/.test(value) || getSpaceKind(value) !== part.node.dataset.spaceKind) { return null; }
      } else {
        value = text.slice(at, at + 2) === "\r\n" ? "\r\n" : text.charAt(at);
        if (!/[\r\n]/.test(value)) { return null; }
      }
      if (text.slice(at, at + value.length) !== value) { return null; }
      units.push({ kind: part.kind, start: at, end: at + value.length });
      at += value.length;
    }
    return at === text.length ? { text: text, units: units } : null;
  }

  function keepSelectionPoints(host, snapshot, segmenter, source) {
    var old = getManagedRoot(host);
    if (!old || !snapshot || snapshot.multiple) {
      return null;
    }
    var anchor = pointPath(old, snapshot.anchorNode, snapshot.anchorOffset, snapshot.backward);
    var focus = pointPath(old, snapshot.focusNode, snapshot.focusOffset, !snapshot.backward && !snapshot.collapsed);
    var state = STATE.get(host);
    /* 분절기가 바뀌면 글자 순번도 바뀐다. 이때만 표시 문자열의 같은 위치를 담은 새 글자를 찾는다. */
    if ((anchor || focus) && (!state || state.segmenter !== segmenter)) {
      var before = drawnUnits(old);
      var table = state ? unitTable(host, state, before) : transferredUnits(source, before);
      if (!table) { return null; }
      var after = sourceUnits(table.text, segmenter);
      [anchor, focus].forEach(function (point) {
        if (!point || !point.glyph) { return; }
        var index = before.findIndex(function (entry) { return entry.node === point.glyph; });
        var unit = table.units[index];
        /* 같은 글자가 같은 자리에 있으면 그 안에서 고른 자모도 그대로 옮긴다. */
        if (!unit || (!state && after[index] && after[index].kind === unit.kind &&
            after[index].start === unit.start && after[index].end === unit.end)) { return; }
        var at = point.end ? unit.end - 1 : unit.start;
        point.unit = after.findIndex(function (entry) { return entry.start <= at && entry.end > at; });
      });
    }
    return anchor || focus ? { snapshot: snapshot, anchor: anchor, focus: focus } : null;
  }

  /* 이 바탕 요소 밖의 끝 — 묶음 앞에서 읽은 자리. 앞서 다시 그린 바탕 요소가 그 노드를 떼어 냈으면(원문이 바뀌어 옮기지 못한 끝)
   * 브라우저가 접은 지금 자리를 읽는다 */
  function outsidePoint(snapshot, end) {
    var node = snapshot[end + "Node"];
    if (node && node.isConnected === false) {
      return [snapshot.selection[end + "Node"], snapshot.selection[end + "Offset"]];
    }
    return [node, snapshot[end + "Offset"]];
  }

  function pointIn(root, point) {
    function edge(node) {
      return [node, point.end ? node.childNodes.length : 0];
    }
    if (point.unit >= 0) {
      var unit = drawnUnits(root)[point.unit];
      if (unit) { return [unit.node.parentNode, unit.offset + (point.end ? 1 : 0)]; }
    }
    var node = root;
    for (var index = 0; index < point.path.length; index += 1) {
      if (point.letter && node.nodeType === 1 && hasPart(node, "glyph")) {
        var saved = point.letter.dataset;
        var letter = partNodes(node, "jamo").find(function (each) {
          return each.dataset.jamo === saved.jamo && each.dataset.jamoRole === saved.jamoRole;
        });
        /* 합쳐져 따로 가리킬 수 없는 자모는 같은 음절로 넓힌다. 거꾸로 고른 방향은 그대로 둔다. */
        if (!letter) { return edge(node); }
        if (point.inner < 0) {
          return [letter.parentNode, nodeIndex(letter) + (point.end ? 1 : 0)];
        }
        node = letter;
        index = point.path.length - point.inner;
        if (!point.inner) { break; }
      }
      var child = node.childNodes[point.path[index]];
      if (!child) {
        return edge(node);
      }
      node = child;
    }
    return [node, Math.min(point.offset, node.nodeType === 3 ? node.data.length : node.childNodes.length)];
  }

  function restoreSelectionPoints(kept, root) {
    var snapshot = kept.snapshot;
    var anchor = kept.anchor ? pointIn(root, kept.anchor) : outsidePoint(snapshot, "anchor");
    var focus = kept.focus ? pointIn(root, kept.focus) : outsidePoint(snapshot, "focus");
    try {
      snapshot.selection.setBaseAndExtent(anchor[0], anchor[1], focus[0], focus[1]);
      /* 같은 묶음의 다음 바탕 요소는 옮긴 끝을 본다(선택을 다시 읽지 않는다) */
      snapshot.anchorNode = anchor[0];
      snapshot.anchorOffset = anchor[1];
      snapshot.focusNode = focus[0];
      snapshot.focusOffset = focus[1];
    } catch (error) { /* 끝 노드가 사라졌으면 브라우저가 접은 대로 둔다 */ }
  }

  /* 두 번 누르면 낱말, 세 번 누르면 문단 — 자모 노드마다 글자가 따로라 브라우저는 자모 하나만(WebKit은 아무것도) 고른다. 고를 수 없는 곳
   * (단추 안, user-select: none 조상)은 그대로 둔다 */
  function selectByClicks(doc, event) {
    var target = typeof event.composedPath === "function" ? event.composedPath()[0] : event.target;
    var root = event.detail >= 2 && event.button === 0 && target && typeof target.closest === "function"
      ? target.closest('[part="root"]') : null;
    var selection = root && root.getAttribute("data-fy-select") === "jamo" && typeof doc.getSelection === "function"
      ? doc.getSelection() : null;
    if (!selection || root.closest("button") || !selectableChain(root)) {
      return;
    }
    if (event.detail === 2) {
      var word = target.closest('[part="word"]');
      if (word && root.contains(word)) {
        selection.setBaseAndExtent(word, 0, word, word.childNodes.length);
      }
      return;
    }
    /* 꾸밈 방식은 바탕 요소가 제 글(제목·문단)을 가진다. <font-kku>는 글 속 조각이라(코어 CSS가 inline-block) 그것을 담은 블록 */
    var host = root.parentNode;
    var view = doc.defaultView;
    var block = host.localName === "font-kku" ? composedParent(host) : host;
    while (block && block.nodeType === 1 && view && /^(inline|contents)$/.test(view.getComputedStyle(block).display)) {
      block = composedParent(block);
    }
    if (block === host) {
      selection.setBaseAndExtent(host, 0, host, host.childNodes.length);
    } else if (!block || block.nodeType !== 1 || block === doc.body || block === doc.documentElement) {
      selection.setBaseAndExtent(root, 0, root, root.childNodes.length);
    } else {
      selection.selectAllChildren(block);
    }
  }

  function composedParent(node) {
    var parent = node.parentNode;
    return parent && parent.nodeType === 11 ? parent.host : parent;
  }

  /* 노드와 조상(그림자 경계 너머까지) 어디에도 user-select: none이 없는가 — Firefox는 계산값이 이어받지 않아 조상까지 본다. memo는 한 번 셈에서 조상을 나눠 쓴다 */
  function selectableChain(node, memo) {
    var view = node && node.nodeType === 1 && node.ownerDocument ? node.ownerDocument.defaultView : null;
    if (!view) {
      return true;
    }
    if (memo && memo.has(node)) {
      return memo.get(node);
    }
    var style = view.getComputedStyle(node);
    var parent = composedParent(node);
    var result = style.display !== "none" && (style.userSelect || style.webkitUserSelect) !== "none" &&
      (!parent || selectableChain(parent, memo));
    if (memo) {
      memo.set(node, result);
    }
    return result;
  }

  function mirrorSelection(doc) {
    var pointer = SELECT_POINTERS.get(doc);
    if (pointer && pointer.armed && ((pointer.moved && pointer.down) || pointer.release)) {
      pointer.release = false;
      steerDrag(doc, pointer.x, pointer.y);
    }
    var plan = selectionPlan(doc);
    var next = new Map();
    (plan ? plan.picks : []).forEach(function (pick) {
      pick.marks.forEach(function (entry) {
        next.set(entry[0], entry[1]);
      });
    });
    var previous = SELECT_MARKS.get(doc) || new Map();
    previous.forEach(function (value, node) {
      if (!next.has(node)) {
        node.removeAttribute("data-fy-selected");
      }
    });
    next.forEach(function (value, node) {
      if (node.getAttribute("data-fy-selected") !== value) {
        node.setAttribute("data-fy-selected", value);
      }
    });
    SELECT_MARKS.set(doc, next);
  }

  // ── 복사·잘라내기

  function inTextField(event) {
    var origin = typeof event.composedPath === "function" ? event.composedPath()[0] : event.target;
    return Boolean(origin) && /^(INPUT|TEXTAREA)$/.test(origin.tagName || "");
  }

  /* 사건마다 참여 수와 어느 창이 그림자째 선택된 제목을 맡았는지만 센다.
   * 창이 닫힌 뒤에는 그림자의 바깥 경계와 제목의 소속만 약하게 표시한다. */
  var CLIPBOARD_KEY = OWNER_KEY && Symbol.for("font-kku.clipboard-owner.v1");
  var CLIPBOARD_OWNER = {};

  /* 창이 닫히면 다른 문서에 남긴 그림자 제목은 포착에 참여하지 못할 수 있다.
   * 한 경계 안의 여러 제목을 따로 넘겨받아도 해당 제목의 표시만 푼다. */
  function markRetiredTitle(host, retired) {
    var doc = host.ownerDocument;
    var carrier = hostOfTree(treeOf(host));
    var field = carrier && doc && Object.getOwnPropertyDescriptor(doc, CLIPBOARD_KEY);
    if (!field || !field.value) { return; }
    try {
      var table = field.value;
      var total = WeakMap.prototype.get.call(table, doc) || 0;
      if (!retired && !total) { return; }
      for (; carrier; carrier = hostOfTree(treeOf(carrier))) {
        var members = WeakMap.prototype.get.call(table, carrier);
        if (retired) {
          if (!members) {
            members = new doc.defaultView.WeakSet();
            members.count = 0;
            WeakMap.prototype.set.call(table, carrier, members);
          }
          if (!WeakSet.prototype.has.call(members, host)) {
            WeakSet.prototype.add.call(members, host);
            members.count += 1;
            total += 1;
          }
        } else if (members && WeakSet.prototype.delete.call(members, host)) {
          members.count -= 1;
          total -= 1;
          if (!members.count) { WeakMap.prototype.delete.call(table, carrier); }
        }
      }
      WeakMap.prototype.set.call(table, doc, total);
    } catch (ignore) { /* 문서가 먼저 쓴 속성 */ }
  }

  /* 창이 닫혀 통지가 멎어도 살아 있는 문서의 변경 기록은 계속 쌓일 수 있다.
   * 이 창의 관찰만 끊고 복사 듣개와 저장된 원문은 그대로 둔다. */
  function retireForeignHosts(event) {
    if (event.persisted || !event.isTrusted) { return; }
    if (moveObserver) { moveObserver.disconnect(); }
    if (styleObserver) { styleObserver.disconnect(); }
    stopWatchingConnections();
    FOREIGN_SHEETS.forEach(function (ref) {
      var observer = ref.deref();
      if (observer) { observer.disconnect(); }
    });
    FOREIGN_SHEETS.clear();
    function signOff(host) {
      var state = STATE.get(host);
      if (!state || !host.ownerDocument || host.ownerDocument.defaultView === global) { return; }
      if (state.observer) {
        state.observer.disconnect();
        state.treeEdited = true;
      }
      if (CLIPBOARD_KEY && currentDrawing(host)) { markRetiredTitle(host, true); }
    }
    if (HAS_WEAKREF) {
      forEachRegistered(signOff);
    } else {
      KNOWN_SHADOW_ROOTS.forEach(function (ref) {
        var tree = ref.deref();
        if (tree) { Array.prototype.forEach.call(tree.querySelectorAll('[data-fy-upgraded="true"]'), signOff); }
      });
    }
  }

  function voteForEvent(field, event) {
    if (!field || !field.value) { return null; }
    try {
      var vote = WeakMap.prototype.get.call(field.value, event);
      if (!vote) {
        vote = { owners: 0, titles: 0 };
        WeakMap.prototype.set.call(field.value, event, vote);
      }
      return vote;
    } catch (ignore) { return null; }
  }

  function clipboardVote(doc, event) {
    if (!CLIPBOARD_KEY) { return null; }
    var field = Object.getOwnPropertyDescriptor(doc, CLIPBOARD_KEY);
    if (!field && Object.isExtensible(doc)) { return null; }
    var vote = voteForEvent(field, event);
    if (vote) {
      if (WeakMap.prototype.get.call(field.value, doc) > 0) { vote.retired = field.value; }
      return vote;
    }
    field = Object.getOwnPropertyDescriptor(event, CLIPBOARD_KEY);
    return voteForEvent(field, event) || { owners: 0, titles: 0, local: true };
  }

  /* 문서에 표를 둘 수 없으면 실제 제목을 고른 사건에서만 합의한다.
   * 페이지의 기존 속성과 일반 글·입력 칸의 사건은 건드리지 않는다. */
  function shareVote(vote, event) {
    if (!vote.local || Object.getOwnPropertyDescriptor(event, CLIPBOARD_KEY) || !Object.isExtensible(event)) { return; }
    Object.defineProperty(event, CLIPBOARD_KEY, { value: new WeakMap([[event, vote]]) });
    vote.local = false;
  }

  function titleCount(plan) {
    return plan.segments.reduce(function (n, segment) {
      return n + segment.skipped.length;
    }, plan.picks.length);
  }

  /* 그림자를 통째로 고른 때와 그림자에서 문서로 이어지는 선택 모두
   * 해당 그림자 안에서 직접 그린 창이 맡는다. */
  function picksInShadow(plan) {
    return plan.picks.some(function (pick) {
      return pick.nested || (!pick.other && plan.segments.length > 1 && pick.segment.tree.nodeType === 11);
    }) || plan.segments.some(function (segment) {
      return segment.skipped.some(function (host) { return treeOf(host) !== segment.tree; });
    });
  }

  /* 포착 때 각자 고른 제목을 확인한다. 닫힌 그림자를 바깥에서 열지 않고,
   * 안쪽 제목을 맡은 창이 일반 문서의 선택과 함께 읽는다. */
  function nominateClipboard(event) {
    var vote = clipboardVote(this, event);
    if (!vote || event.defaultPrevented || inTextField(event)) { return; }
    /* 문서의 한 글자 줄에서 양 끝을 골랐다면 담당 창을 따로 정할 이유가 없다.
     * 실제 복사할 때는 페이지의 듣개가 고른 범위를 바꿨을 수도 있어 다시 읽는다. */
    var selection = typeof this.getSelection === "function" && this.getSelection();
    var anchor = selection && selection.anchorNode;
    if (anchor && selection.rangeCount === 1 && !selection.isCollapsed && anchor === selection.focusNode &&
        treeOf(anchor) === this && typeof anchor.closest === "function" && anchor.closest('[data-fy-root="true"]')) { return; }
    var plan = selectionPlan(this, true);
    if (!plan || (!plan.picks.length && !plan.excluded && !plan.pending)) { return; }
    shareVote(vote, event);
    /* 표를 둘 곳이 전혀 없을 때는 안쪽 그림자에 있는 창이 직접 중단한다.
     * 같은 트리에서 보이는 제목은 거품 단계에서 계속 대조할 수 있다. */
    if (vote.local) {
      if (plan.pending || picksInShadow(plan)) { event.preventDefault(); }
      return;
    }
    if (plan.pending) { vote.pending = true; }
    if (!vote.first) { vote.first = CLIPBOARD_OWNER; }
    vote.owners += 1;
    vote.titles += titleCount(plan);
    if (picksInShadow(plan)) {
      if (vote.owner && vote.owner !== CLIPBOARD_OWNER) { vote.blocked = true; }
      vote.owner = CLIPBOARD_OWNER;
    }
  }

  /* 경계점 직후부터 다음 경계점까지만 문서 순서로 본다. 공통 조상이 body여도
   * 고르지 않은 앞뒤 문단을 훑지 않는다. 양 끝의 일부는 포함 여부를 따로 본다. */
  function someSelectedElement(range, visit) {
    var top = range.commonAncestorContainer;
    var doc = top.nodeType === 9 ? top : top.ownerDocument;
    if (!doc || typeof doc.createTreeWalker !== "function") { return false; }
    var walker = doc.createTreeWalker(top);
    function after(node, offset) {
      var child = selectionChildren(node)[offset];
      if (child) { return child; }
      walker.currentNode = node;
      while (walker.currentNode !== top) {
        var next = walker.nextSibling();
        if (next) { return next; }
        if (!walker.parentNode()) { break; }
      }
      return null;
    }
    var end = after(range.endContainer, range.endOffset);
    var first = after(range.startContainer, range.startOffset);
    if (!first) { return false; }
    walker.currentNode = first;
    for (var node = first; node && node !== end; node = walker.nextNode()) {
      if (node.nodeType === 1 && visit(node)) { return true; }
    }
    return false;
  }

  /* 살아 있는 관리자가 실제로 확인한 제목만 센다. 밖에서 그림자를 열어 보지 않는다. */
  function missingShadowOwner(segment, plan, table) {
    return someSelectedElement(segment.range, function (carrier) {
      var members = WeakMap.prototype.get.call(table, carrier);
      if (!members || !containsNode(segment.range, carrier)) { return false; }
      var count = members.count;
      plan.picks.forEach(function (pick) {
        if (pick.segment === segment && pick.nested && anchorIn(segment.tree, pick.host) === carrier &&
            WeakSet.prototype.has.call(members, pick.host)) { count -= 1; }
      });
      return count > 0;
    });
  }

  /* 다른 창의 제목은 선택과 같은 트리에서 실제로 걸친 것만 원문과 대조한다.
   * 같은 제목 안의 선택과 선택 강조에는 이 조회가 필요 없다. */
  function clipboardPlan(doc, vote) {
    var plan = selectionPlan(doc, Boolean(vote), vote && vote.retired);
    if (!vote || !plan) { return plan; }
    var local = plan.picks.length || plan.excluded;
    if (!local && !vote.retired) { return plan; }
    plan.mixed = vote.owners > 1;
    var memo = new Map();
    plan.segments.forEach(function (segment) {
      var range = segment.range;
      var top = range.commonAncestorContainer;
      if (!top || typeof top.querySelectorAll !== "function" || plan.picks.some(function (pick) {
        return typeof doc.contains === "function" && doc.contains.call(pick.host, top);
      })) { return; }
      if (vote.retired && missingShadowOwner(segment, plan, vote.retired)) { vote.blocked = true; return; }
      if (!local) { return; }
      Array.prototype.forEach.call(top.querySelectorAll('[data-fy-root="true"]'), function (root) {
        var host = root.parentElement;
        var other = host && otherOwner(host, root);
        if (!other || !range.intersectsNode(host)) { return; }
        plan.mixed = true;
        var changed = typeof other.source !== "string" || readLiveSource(host, other, true, true) !== null;
        var pick = changed ? { host: host, root: root, invalid: true } : hostSelection(host, range, other);
        if (!pick) { return; }
        if (!selectableChain(root, memo)) {
          plan.excluded = true;
          segment.skipped.push(host);
        } else {
          pick.segment = segment;
          pick.other = true;
          plan.hosts.push(host);
          plan.picks.push(pick);
        }
      });
    });
    return plan;
  }

  function handleClipboardEvent(event) {
    var doc = this && this.nodeType === 9 ? this : null;
    var cut = event.type === "cut";
    if (!doc || event.defaultPrevented || (!cut && !event.clipboardData)) {
      return;
    }
    if (inTextField(event)) {
      return;
    }
    var vote = clipboardVote(doc, event);
    var writer = vote && (vote.owner || vote.first);
    if (writer && writer !== CLIPBOARD_OWNER) { return; }
    var plan = clipboardPlan(doc, vote);
    /* 서로 다른 창의 그림자 영역을 함께 골랐거나 포착 직후 바뀌었다.
     * 보이는 한쪽만 클립보드에 넣거나 지우지 않는다. */
    if (vote && (vote.blocked || (vote.owners > 1 &&
        (vote.pending || !plan || plan.pending || titleCount(plan) < vote.titles)))) {
      event.preventDefault();
      return;
    }
    if (!plan || (!plan.picks.length && !plan.excluded)) {
      return;
    }
    if (cut && !planEditable(plan)) {
      if (plan.picks.some(function (pick) { return pick.host.isContentEditable; })) { event.preventDefault(); }
      return;
    }
    /* 대응이 깨진 표시 노드나 직전에 바뀐 원문은 브라우저 기본 삭제로도 넘기지 않는다. */
    if (plan.picks.some(stalePick)) {
      event.preventDefault();
      return;
    }
    if (cut) {
      event.preventDefault();
      if (!event.defaultPrevented || !event.clipboardData) { return; }
    }
    var copied;
    try {
      copied = copyFromPlan(doc, plan);
      event.clipboardData.setData("text/plain", copied.text);
      if (copied.html) {
        event.clipboardData.setData("text/html", copied.html);
      }
    } catch (error) {
      return;
    }
    event.preventDefault();
    if (cut) {
      try {
        cutFromPlan(doc, plan);
      } catch (error) { /* 복사는 끝났다 — 지우지 못하면 둔다 */ }
    }
  }

  /* 고른 글을 끌기 시작하면 복사와 같은 원문을 싣는다. 브라우저는 고른 글을 끌 때만 주소 목록 없이 글을 미리 채운다 — 링크·그림에는
   * text/uri-list가 있고 draggable 요소는 비어 있다. 창의 포착 단계에서 가장 먼저 채워, 페이지가 문서나 요소의 dragstart에서 넣거나 지운
   * 값이 이긴다 */
  function handleSelectionDrag(doc, event) {
    var data = event.dataTransfer;
    var types = data && data.types ? Array.prototype.slice.call(data.types) : [];
    if (event.defaultPrevented || types.indexOf("text/plain") < 0 || types.indexOf("text/uri-list") >= 0 || inTextField(event)) {
      return;
    }
    var vote = clipboardVote(doc, event);
    var plan = clipboardPlan(doc, vote);
    if (vote && vote.blocked) { event.preventDefault(); return; }
    if (!plan || (!plan.picks.length && !plan.excluded)) {
      return;
    }
    if (vote) {
      shareVote(vote, event);
      var nested = picksInShadow(plan);
      if (vote.local && (nested || plan.pending)) { event.preventDefault(); return; }
      if (vote.owner && vote.owner !== CLIPBOARD_OWNER) {
        if (nested) { event.preventDefault(); }
        return;
      }
      if (nested) { vote.owner = CLIPBOARD_OWNER; }
    }
    if (plan.picks.some(stalePick)) {
      event.preventDefault();
      return;
    }
    try {
      var copied = copyFromPlan(doc, plan);
      /* 브라우저가 채운 갈래(자모로 나뉜 HTML, Firefox의 붙이기 문맥)만 지운다 — 페이지가 먼저 실은 제 갈래는 둔다. Firefox 편집 칸은 먼저
       * 실은 갈래를 넣는다 — HTML부터 */
      types.forEach(function (type) {
        if (/^text\/(?:html|plain|_moz_)/.test(type)) { data.clearData(type); }
      });
      if (copied.html) {
        data.setData("text/html", copied.html);
      }
      data.setData("text/plain", copied.text);
    } catch (error) { /* 브라우저가 채운 값 그대로 */ }
  }

  function planEditable(plan) {
    var segment = plan.segments[0];
    var node = segment && segment.range.commonAncestorContainer;
    if (node && node.nodeType !== 1) {
      node = node.parentNode;
    }
    return Boolean(node && node.isContentEditable);
  }

  function stalePick(pick) {
    return pick.invalid || (pick.other ? otherOwner(pick.host, pick.root) : STATE.get(pick.host)) !== pick.state ||
      getManagedRoot(pick.host) !== pick.state.root ||
      !intactMirror(getSrSourceNode(pick.host), pick.state.source);
  }

  function backwardSelection(selection, range) {
    return selection.direction === "backward" || (selection.direction === undefined && !range.collapsed &&
      selection.anchorNode === range.endContainer && selection.anchorOffset === range.endOffset);
  }

  function saveSelection(doc, selection) {
    var ranges = composedRanges(doc, selection);
    var live = [];
    for (var index = 0; index < selection.rangeCount; index += 1) {
      live.push(selection.getRangeAt(index).cloneRange());
    }
    var backward = ranges.length === 1 && backwardSelection(selection, ranges[0]);
    return { ranges: ranges, live: live, backward: backward, changed: false };
  }

  function restoreSelection(selection, saved) {
    try {
      if (saved.ranges.length === 1 && typeof selection.setBaseAndExtent === "function") {
        var range = saved.ranges[0];
        if (saved.backward) {
          selection.setBaseAndExtent(range.endContainer, range.endOffset, range.startContainer, range.startOffset);
        } else {
          selection.setBaseAndExtent(range.startContainer, range.startOffset, range.endContainer, range.endOffset);
        }
        return;
      }
    } catch (error) { /* 아래 */ }
    selection.removeAllRanges();
    saved.live.forEach(function (range) {
      selection.addRange(range);
    });
  }

  /* 브라우저 직렬화 — 고른 범위를 잠깐 바꿔 읽는다(되돌리는 것은 copyFromPlan) */
  function nativeText(selection, range, saved) {
    saved.changed = true;
    if (typeof selection.setBaseAndExtent === "function") {
      selection.setBaseAndExtent(range.startContainer, range.startOffset, range.endContainer, range.endOffset);
    } else {
      selection.removeAllRanges();
      selection.addRange(range);
    }
    return selection.toString();
  }

  function mirrorText(host) {
    var mirror = getSrSourceNode(host);
    return mirror && mirror.firstChild && mirror.firstChild.nodeType === 3 ? mirror.firstChild : null;
  }

  function boundaryHost(node, hosts, tree) {
    for (var index = 0; index < hosts.length; index += 1) {
      var host = hosts[index];
      if (treeOf(host) === tree && (host === node || host.contains(node))) {
        return host;
      }
    }
    return null;
  }

  function pickOf(picks, host) {
    for (var index = 0; index < picks.length; index += 1) {
      if (picks[index].host === host) {
        return picks[index];
      }
    }
    return null;
  }

  /* 범위 끝을 원문 거울의 원문 위치로 옮긴다 */
  function moveIntoMirror(range, end, host, offset) {
    var text = mirrorText(host);
    if (text) {
      var at = Math.max(0, Math.min(offset, text.data.length));
      if (end) {
        range.setEnd(text, at);
      } else {
        range.setStart(text, at);
      }
    } else if (end) {
      range.setEndBefore(host);
    } else {
      range.setStartAfter(host);
    }
  }

  function looseText(text) {
    return text.replace(/ /g, " ").replace(/\r/g, "\n");
  }

  /* 브라우저 직렬화 안의 원문 조각을 NFC 원문으로 바꾼다 — 원문이 NFC가 아니거나 브라우저가 고쳐 쓰는 글자(NBSP·\r, Firefox)가
   * 있을 때만. 분해형 음절 중간은 브라우저가 한 글자 앞이나 뒤로 옮길 수 있어 조각의 끝까지 읽는다. */
  function fixMirrorPieces(selection, mapped, text, picks, saved) {
    var edits = [];
    picks.forEach(function (pick) {
      var piece = pick.state.source.slice(pick.start, pick.end);
      var mirror = mirrorText(pick.host);
      if (!piece || !mirror || (pick.exact && piece === pick.text && !/[ \r]/.test(piece))) {
        return;
      }
      var at = 0;
      if (mapped.startContainer !== mirror) {
        var prefix = mapped.cloneRange();
        prefix.setEnd(mirror, pick.end);
        at = nativeText(selection, prefix, saved).length - piece.length;
      }
      if (at >= 0 && looseText(text.slice(at, at + piece.length)) === looseText(piece)) {
        edits.push([at, piece.length, pick.text]);
      }
    });
    edits.sort(function (left, right) {
      return right[0] - left[0];
    }).forEach(function (edit) {
      text = text.slice(0, edit[0]) + edit[2] + text.slice(edit[0] + edit[1]);
    });
    return text;
  }

  /* 복사한 HTML에서 런타임 표면(data-fy-*·data-source, <font-kku>의 data-* 거울, 런타임 인라인 변수)을 지운다. 빈칸·줄바꿈은
   * pre-wrap으로 지킨다 — 붙여 넣은 곳에 런타임이 있으면 그 <font-kku>가 같은 글꼴로 다시 그린다 */
  function stripRuntime(element, text) {
    /* text 속성은 고른 조각이 아니라 원문 전체라, 붙이면 그 글로 다시 그린다 */
    var mirrors = element.localName === "font-kku" ? SELECT_ELEMENT_MIRRORS.concat(TEXT_ATTRIBUTE) : [];
    Array.prototype.slice.call(element.attributes || []).forEach(function (attribute) {
      if (/^data-fy-/.test(attribute.name) || attribute.name === "data-source" || mirrors.indexOf(attribute.name) >= 0) {
        element.removeAttribute(attribute.name);
      }
    });
    if (element.style) {
      SELECT_HOST_STYLES.forEach(function (name) {
        element.style.removeProperty(name);
      });
      if (/[\n\r\t]| {2}|^ | $/.test(text)) {
        element.style.setProperty("white-space", "pre-wrap");
      }
      if (!element.getAttribute("style")) {
        element.removeAttribute("style");
      }
    }
  }

  function isHostClone(element) {
    return elementChildren(element).some(function (child) {
      return child.hasAttribute("data-fy-root") || child.hasAttribute("data-fy-sr");
    });
  }

  /* 범위의 HTML — 바탕 요소마다 그린 트리 대신 고른 원문(원문 거울 조각, NFC) 한 줄. 스크립트·스타일 요소는 뺀다 */
  function rangeHtml(doc, range, shadowTexts, startPick, endPick) {
    var box = doc.createElement("div");
    box.appendChild(range.cloneContents());
    var clones = [];
    (function walk(node) {
      elementChildren(node).forEach(function (child) {
        var shadow = child.getAttribute(COPY_SHADOW_MARK);
        if (shadow === "skip") {
          node.removeChild(child);
        } else if (shadow !== null) {
          /* 그림자 호스트의 복제는 그림자 트리를 담지 않는다 — 그 트리의 글을 넣는다 */
          child.removeAttribute(COPY_SHADOW_MARK);
          var inner = (shadowTexts || [])[Number(shadow)] || "";
          child.textContent = inner;
          if (/[\n\r\t]| {2}/.test(inner)) {
            child.style.setProperty("white-space", "pre-wrap");
          }
        } else if (/^(script|style|link|template|noscript)$/i.test(child.localName || "")) {
          node.removeChild(child);
        } else if (isHostClone(child)) {
          clones.push(child);
        } else {
          walk(child);
        }
      });
    })(box);
    clones.forEach(function (clone, index) {
      var mirror = elementChildren(clone).filter(function (child) {
        return child.hasAttribute("data-fy-sr");
      })[0];
      /* 원문 한 글자 안에서 나뉜 끝은 거울 안 위치로 옮길 수 없다. 그때도 고른 표시 글자만 넣는다. */
      var edge = index === 0 && startPick || index === clones.length - 1 && endPick;
      var text = edge ? edge.text : nfc(mirror ? mirror.textContent || "" : "");
      if (!text) {
        clone.parentNode.removeChild(clone);
        return;
      }
      clone.textContent = text;
      stripRuntime(clone, text);
    });
    return box.innerHTML;
  }

  function shellHtml(doc, pick) {
    var shell = pick.host.cloneNode(false);
    shell.textContent = pick.text;
    stripRuntime(shell, pick.text);
    var box = doc.createElement("div");
    box.appendChild(shell);
    return box.innerHTML;
  }

  function copySegment(doc, selection, segment, plan, saved) {
    var range = segment.range;
    var picks = plan.picks.filter(function (pick) { return pick.segment === segment; });
    var own = picks.filter(function (pick) { return !pick.nested; });
    var startHost = boundaryHost(range.startContainer, plan.hosts, segment.tree);
    var endHost = boundaryHost(range.endContainer, plan.hosts, segment.tree);
    var startPick = startHost ? pickOf(own, startHost) : null;
    var endPick = endHost ? pickOf(own, endHost) : null;
    if (startHost && startHost === endHost) {
      return { text: startPick ? startPick.text : "", html: startPick ? shellHtml(doc, startPick) : "" };
    }
    var mapped = range.cloneRange();
    if (startHost) {
      moveIntoMirror(mapped, false, startHost, startPick ? startPick.start : STATE.get(startHost).source.length);
    }
    if (endHost) {
      moveIntoMirror(mapped, true, endHost, endPick ? endPick.end : 0);
    }
    var roots = picks.map(function (pick) { return pick.root; });
    [startHost, endHost].forEach(function (host) {
      var root = host ? getManagedRoot(host) : null;
      if (root && roots.indexOf(root) < 0) {
        roots.push(root);
      }
    });
    var text;
    /* 닫힌 그림자도 이 조각에서 실제 고른 바탕을 품은 곳까지만 읽는다. */
    var nested = new Map();
    picks.forEach(function (pick) {
      if (!pick.nested) { return; }
      for (var tree = treeOf(pick.host); tree !== segment.tree && tree.host; tree = treeOf(tree.host)) {
        nested.set(tree.host, { root: tree });
      }
    });
    var shadows = shadowHostsWithin(mapped, segment.tree, nested);
    var shadowTexts = shadows.map(function (shadowHost) {
      return shadowCopyText(doc, shadowHost, picks, nested);
    });
    /* 그림자 안에서도 HTML은 거울로 옮긴 범위로 복제한다. 원문 위치가 없는 경계는 평문도 고른 글로 잇는다. */
    if (segment.tree.nodeType === 11 || segment.skipped.length || own.some(function (pick) { return !pick.exact; })) {
      text = treeRangeText(doc, range, picks, nested);
    } else {
      text = documentRangeText(selection, mapped, own, saved, roots, shadows, shadowTexts);
    }
    var marked = shadows.concat(segment.skipped);
    var previous = marked.map(function (node) { return node.getAttribute(COPY_SHADOW_MARK); });
    try {
      marked.forEach(function (node, index) {
        node.setAttribute(COPY_SHADOW_MARK, index < shadows.length ? String(index) : "skip");
      });
      return { text: text, html: rangeHtml(doc, mapped, shadowTexts, startPick, endPick) };
    } finally {
      marked.forEach(function (node, index) {
        if (previous[index] === null) { node.removeAttribute(COPY_SHADOW_MARK); }
        else { node.setAttribute(COPY_SHADOW_MARK, previous[index]); }
      });
    }
  }

  function documentRangeText(selection, mapped, own, saved, roots, shadows, shadowTexts) {
    roots.forEach(function (root) {
      root.setAttribute("data-fy-select", "copy");
    });
    try {
      if (!shadows.length) {
        return fixMirrorPieces(selection, mapped, nativeText(selection, mapped, saved), own, saved);
      } else {
        /* 브라우저 직렬화(selection.toString)는 그림자 트리 글을 담지 않는다(세 엔진, 0.1.3 탐색 api-26 — 브라우저 자체 복사는 담는다).
         * 범위를 그림자 호스트에서 나눠 사이마다 직렬화하고 호스트 자리에 그 트리의 글을 끼운다 */
        var pieces = [];
        var cursor = mapped.cloneRange();
        shadows.forEach(function (shadowHost, index) {
          var part = cursor.cloneRange();
          part.setEndBefore(shadowHost);
          pieces.push(partCopyText(selection, part, own, saved));
          pieces.push(shadowTexts[index]);
          cursor.setStartAfter(shadowHost);
        });
        pieces.push(partCopyText(selection, cursor, own, saved));
        return joinCopyPieces(pieces, shadows);
      }
    } finally {
      roots.forEach(function (root) {
        root.setAttribute("data-fy-select", "jamo");
      });
    }
  }

  var COPY_SHADOW_MARK = "data-fy-copy-shadow";

  /* 범위가 통째로 품은 그림자 호스트 — 그 트리의 것만, 바깥 것만, 문서 차례 */
  function shadowHostsWithin(range, tree, nested) {
    var found = [];
    someSelectedElement(range, function (node) {
      if ((node.shadowRoot || nested.has(node)) && treeOf(node) === tree && containsNode(range, node) &&
          !found.some(function (outer) { return outer.contains(node); })) {
        found.push(node);
      }
    });
    return found;
  }

  /* 그림자 호스트 안 글 — 그 트리 전체를 treeRangeText로 */
  function shadowCopyText(doc, shadowHost, picks, nested) {
    /* HTML과 평문이 같은 조각을 읽는다. 이번 복사가 끝나면 표도 버린다. */
    var entry = nested.get(shadowHost);
    if (entry && entry.text !== undefined) { return entry.text; }
    var shadow = shadowHost.shadowRoot || entry.root;
    var range = doc.createRange();
    range.setStart(shadow, 0);
    range.setEnd(shadow, shadow.childNodes.length);
    var text = treeRangeText(doc, range, picks, nested);
    nested.set(shadowHost, { root: shadow, text: text });
    return text;
  }

  /* 그림자 트리 안 범위의 글 — 브라우저 직렬화(selection.toString)는 그림자 트리 안 선택을 읽지 못한다(Chromium·WebKit ''). 범위 안 글
   * 노드는 그린 대로(공백 묶음은 하나 — white-space: pre 계열은 그대로), 바탕 요소는 고른 원문, 블록 사이는 줄바꿈 하나. 그 트리 안의
   * 그림자 호스트는 그 트리의 글을 끼운다 */
  function treeRangeText(doc, range, picks, nested) {
    var view = doc.defaultView;
    var style = function (node) {
      return view && typeof view.getComputedStyle === "function" ? view.getComputedStyle(node) : null;
    };
    var out = "";
    /* 블록 사이 줄바꿈만 다음 글까지 미룬다. 원문 양 끝 공백과 명시적인 빈 줄은 지우지 않는다. */
    var pendingBreak = false;
    var append = function (piece) {
      if (!piece) { return; }
      if (pendingBreak && out && !/\n$/.test(out)) {
        out += "\n";
      }
      pendingBreak = false;
      out += piece;
    };
    var top = range.commonAncestorContainer;
    (function walk(node, pre) {
      for (var child = node.firstChild; child; child = child.nextSibling) {
        if (!range.intersectsNode(child)) {
          continue;
        }
        if (child.nodeType === 3) {
          var data = child.data;
          var from = child === range.startContainer ? range.startOffset : 0;
          var to = child === range.endContainer ? range.endOffset : data.length;
          var piece = data.slice(from, to);
          append(pre ? piece : piece.replace(/[ \t\n\r\f]+/g, " "));
          continue;
        }
        if (child.nodeType !== 1 || /^(script|style|link|template|noscript)$/i.test(child.localName || "")) {
          continue;
        }
        var computed = style(child);
        var display = computed ? computed.display : "inline";
        if (display === "none" || (computed && (computed.userSelect || computed.webkitUserSelect) === "none")) {
          continue;
        }
        if (child.localName === "br") {
          append("\n");
          continue;
        }
        var block = !/^inline/.test(display) && display !== "contents";
        if (block) { pendingBreak = true; }
        var pick = pickOf(picks, child);
        if (pick) {
          append(pick.text);
        } else if ((child.shadowRoot || nested.has(child)) && containsNode(range, child)) {
          append(shadowCopyText(doc, child, picks, nested));
        } else if (!STATE.has(child)) {
          walk(child, pre || (computed ? /^pre/.test(computed.whiteSpace) : false));
        }
        if (block) { pendingBreak = true; }
      }
    })(top.nodeType === 3 ? top.parentNode : top, false);
    return out;
  }

  /* 범위 한 조각의 브라우저 직렬화 — 그 조각 안의 바탕 요소 원문을 NFC로 */
  function partCopyText(selection, part, own, saved) {
    if (part.collapsed) {
      return "";
    }
    var inside = own.filter(function (pick) {
      return part.intersectsNode(pick.host);
    });
    return fixMirrorPieces(selection, part, nativeText(selection, part, saved), inside, saved);
  }

  /* 조각을 잇는다 — 그림자 호스트가 블록이면 앞뒤 글과 빈 줄로(브라우저 자체 복사처럼 문단 사이) */
  function joinCopyPieces(pieces, shadows) {
    var view = shadows[0] && shadows[0].ownerDocument ? shadows[0].ownerDocument.defaultView : null;
    var text = pieces[0];
    shadows.forEach(function (shadowHost, index) {
      var display = view && typeof view.getComputedStyle === "function" ? view.getComputedStyle(shadowHost).display : "block";
      var block = !/^inline/.test(display) && display !== "contents";
      [pieces[1 + index * 2], pieces[2 + index * 2]].forEach(function (next) {
        /* 호스트 앞뒤의 공백뿐인 조각(문서 끝의 줄바꿈·들여쓰기 글 노드)은 브라우저 자체 복사처럼 버린다 */
        if (!next || !/\S/.test(next)) {
          return;
        }
        if (block && text && !/\n\n$/.test(text)) {
          text = text.replace(/\n?$/, "\n\n");
        }
        text += block ? next.replace(/^\n+/, "") : next;
      });
    });
    return text;
  }

  function copyFromPlan(doc, plan) {
    var selection = plan.selection;
    var saved = saveSelection(doc, selection);
    var texts = [];
    var htmls = [];
    try {
      plan.segments.forEach(function (segment) {
        var piece = copySegment(doc, selection, segment, plan, saved);
        texts.push(piece.text);
        htmls.push(piece.html);
      });
    } finally {
      if (saved.changed) {
        restoreSelection(selection, saved);
      }
    }
    return { text: texts.join(""), html: htmls.join("") };
  }

  function collapseBeside(selection, host, after) {
    if (!host.isContentEditable) { return; }
    if (!host.parentElement || !host.parentElement.isContentEditable) {
      /* 바탕 요소가 직접 편집 칸을 맡으면 커서를 칸 밖으로 내보내지 않는다. */
      selection.collapse(host, after ? host.childNodes.length : 0);
    } else {
      selection.collapse(host.parentNode, nodeIndex(host) + (after ? 1 : 0));
    }
  }

  /* 편집 칸 양 끝에 있는 제목은 브라우저가 자모만 지우거나 성공을 돌려주고 제목을 남기기도 한다.
   * 통째로 자를 제목을 한 덩이로 만든 다음 선택해야 WebKit의 실행 취소에도 제목이 돌아온다. */
  function deleteMiddle(doc, selection, middle, own) {
    var locked = [];
    function changed() {
      return own.some(function (pick) {
        var given = attributeText(pick.host);
        return !pick.host.isConnected || stalePick(pick) || (given !== null && given !== pick.state.source);
      }) || locked.some(function (item) {
        return item.host.getAttribute("contenteditable") !== "false" || !middle.intersectsNode(item.host);
      });
    }
    try {
      own.forEach(function (pick) {
        if (pick.start !== 0 || pick.end !== pick.state.source.length || !middle.intersectsNode(pick.host)) { return; }
        locked.push({ host: pick.host, previous: pick.host.getAttribute("contenteditable") });
        pick.host.setAttribute("contenteditable", "false");
      });
      /* 페이지가 속성이나 초점에 반응해 원문을 바꿨다면 그 입력을 지우지 않는다. */
      if (changed()) { return false; }
      selection.setBaseAndExtent(middle.startContainer, middle.startOffset, middle.endContainer, middle.endOffset);
      if (changed()) { return false; }
      var deleted = false;
      try {
        deleted = doc.execCommand("delete", false);
      } catch (error) {
        deleted = false;
      }
      if (!deleted) {
        if (changed()) { return false; }
        middle.deleteContents();
      }
      return true;
    } finally {
      locked.forEach(function (item) {
        if (item.host.getAttribute("contenteditable") !== "false") { return; }
        if (item.previous === null) { item.host.removeAttribute("contenteditable"); }
        else { item.host.setAttribute("contenteditable", item.previous); }
      });
    }
  }

  /* 잘라내기(편집 가능한 곳): 복사한 뒤 고른 것을 지운다 — 일부만 고른 바탕 요소는 남은 원문으로 다시 그리고(남는 글이 없으면
   * 바탕 요소째), 나머지는 브라우저 지우기(execCommand delete — 되돌리기 기록)로 */
  function cutFromPlan(doc, plan) {
    /* 모든 조각의 원문 위치를 먼저 확정한다. 다른 창의 원문이 섞였거나 어느 한쪽이라도
     * 모호하면 가운데만 지우지도 않는다. text 속성과 호출 한 번의 원문이 달라도 덮어쓸 수 없다. */
    if (plan.mixed || plan.excluded || plan.segments.length !== 1 || plan.picks.some(function (pick) {
      var source = pick.state.source;
      var given = attributeText(pick.host);
      return !pick.exact || stalePick(pick) || !pick.host.isContentEditable || (given !== null && given !== source) ||
        (!pick.state.segmenter && (splitsCluster(source, pick.start) || splitsCluster(source, pick.end))) ||
        nfc(source.slice(pick.start, pick.end)) !== pick.text;
    })) {
      return;
    }
    var selection = plan.selection;
    var segment = plan.segments[0];
    var range = segment.range;
    var own = plan.picks.filter(function (pick) {
      return !pick.nested;
    });
    var startHost = boundaryHost(range.startContainer, plan.hosts, segment.tree);
    var endHost = boundaryHost(range.endContainer, plan.hosts, segment.tree);
    var middle = range.cloneRange();
    var redraw = [];
    [[startHost, true], [endHost, false]].forEach(function (entry) {
      var host = entry[0];
      var pick = host ? pickOf(own, host) : null;
      if (!host) {
        return;
      }
      var source = STATE.get(host).source;
      var rest = !pick ? source : startHost === endHost ? source.slice(0, pick.start) + source.slice(pick.end)
        : entry[1] ? source.slice(0, pick.start) : source.slice(pick.end);
      if (!rest && host.parentElement && host.parentElement.isContentEditable) {
        if (entry[1]) {
          middle.setStartBefore(host);
        } else {
          middle.setEndAfter(host);
        }
        return;
      }
      if (entry[1]) {
        middle.setStartAfter(host);
      } else {
        middle.setEndBefore(host);
      }
      if (rest !== source && !redraw.some(function (item) { return item.pick === pick; })) {
        redraw.push({ pick: pick, rest: rest, given: attributeText(host) });
      }
    });
    if (!middle.collapsed && !deleteMiddle(doc, selection, middle, own)) { return; }
    redraw.forEach(function (item) {
      var host = item.pick.host;
      /* 가운데 삭제나 앞쪽 다시 그리기의 이벤트에서 페이지가 바꾼 입력을 덮지 않는다.
       * 자체 태그는 속성만 써도 동기로 다시 그린다. 그때도 페이지의 뒤이은 입력이 이긴다. */
      if (stalePick(item.pick) || !host.isContentEditable || attributeText(host) !== item.given) { return; }
      if (item.given !== null) {
        host.setAttribute(TEXT_ATTRIBUTE, item.rest);
      }
      if (STATE.get(host) === item.pick.state) { rerender(host, "mutation", item.rest); }
    });
    if (redraw.length && redraw[0].pick.host.parentNode) {
      collapseBeside(selection, redraw[0].pick.host, redraw[0].pick.host === startHost);
    }
  }

  // ── Public render surface ──────────────────────────────────


  /* ── §20 공개 API ── render·refresh·upgrade·upgradeAll·refreshAll·fontInfo(ADR-002 계약) */
  /* 안에 span을 담지 못하는 요소. 그리면 글상자는 적어 둔 글을, 고르기 상자는 항목을, SVG 글자는 글자를 잃는다 */
  var UNDRAWABLE = /^(?:textarea|input|select|optgroup|option|datalist|progress|meter|title|script|style|iframe|canvas|video|audio|object|img)$/;

  function undrawable(target) {
    var foreign = Boolean(target.namespaceURI) && target.namespaceURI !== "http://www.w3.org/1999/xhtml";
    return !foreign && !UNDRAWABLE.test(target.localName || "") ? "" : "font-kku: <" + target.localName +
      "> cannot hold lettering and is left as it is — " + (foreign ? "put the lettering in HTML beside the drawing" :
      "put class=\"font-kku\" on an element beside it");
  }

  /* 클래스로 고른 요소는 건너뛰고 한 번 알린다. 직접 부른 render·refresh는 던진다 */
  function canUpgrade(target) {
    var reason = undrawable(target);
    if (reason) { warnOnce(reason); }
    return !reason;
  }

  function renderWithReason(target, options, reason, preview) {
    if (!isElementNode(target)) {
      throw new TypeError("font-kku: render target must be an element");
    }
    var refusal = undrawable(target);
    if (refusal) {
      throw new TypeError(refusal);
    }
    if (options && options.text !== undefined && options.text !== null) {
      OPEN_LINES.delete(target);
    }
    var job = createRenderJob(target, options || {}, reason);
    if (preview) { job.preview = preview; }
    return runRenderJobs([job])[0];
  }

  /* Contract (ADR-002): attributes are the persistent option source. JS
   * options apply to this call only — previously resolved options are never
   * merged back in, so attribute/data-* changes are re-read on every render
   * and seed="auto" re-resolves to a fresh value per render. Every automatic
   * re-render (attribute, text mutation, style re-resolution) re-reads the
   * attributes the same way. `refresh` is the same operation under the name
   * used for already-rendered hosts. */
  function render(target, options) {
    outsideJamoProgram();
    return renderWithReason(target, options, "render");
  }

  function refresh(target, options) {
    outsideJamoProgram();
    return renderWithReason(target, options, "refresh");
  }

  /* Upgrade decisions use this runtime's state, not DOM markers: a clone or
   * an SSR tree carries data-fy-upgraded without being managed. */
  function upgrade(target) {
    outsideJamoProgram();
    if (!isElementNode(target)) {
      return null;
    }
    if (activeState(target)) {
      claimHost(target);
      return target;
    }
    if (!canUpgrade(target)) {
      return null;
    }
    return runRenderJobs([createRenderJob(target, undefined, "upgrade")])[0];
  }

  function upgradeAll(root) {
    outsideJamoProgram();
    var scope = root || (typeof document !== "undefined" ? document : null);
    if (!scope || typeof scope.querySelectorAll !== "function") {
      return [];
    }
    var hosts = Array.prototype.filter.call(scope.querySelectorAll("font-kku, .font-kku"), canUpgrade);
    renderEach(hosts.filter(function (host) {
      return !activeState(host);
    }), "upgrade");
    return hosts;
  }

  /* Font CSS declares structure-changing metadata (--fy-jamo-depth,
   * --fy-expression-mode, --fy-material) that is read at render time. A
   * stylesheet that arrives after the first render (async <link>, framework
   * injection) would otherwise leave the host in the default structure.
   * Re-resolve against the current styles; hosts whose structure changed are
   * re-rendered (attributes re-read, resolved seed kept), hosts whose font
   * id/contract changed get updated fontInfo() without a rebuild, and hosts
   * rendered while detached are finished with their original call options.
   * Covers hosts inside shadow roots; `root` narrows the scope
   * (shadow-including). Returns the hosts whose resolution changed. */
  function refreshAll(root, options) {
    outsideJamoProgram();
    var scope = root || (typeof document !== "undefined" ? document : null);
    if (!scope || typeof scope !== "object") {
      return [];
    }
    var hosts = collectHosts(scope);
    var explicit = options && own(options, "materialCSS");
    if (explicit && typeof options.materialCSS !== "boolean") { throw new TypeError("font-kku: materialCSS is boolean"); }
    if (explicit) {
      hosts.forEach(function (host) {
        if (options.materialCSS) { GLYPH_MATERIAL_CSS.set(host, {entries: new Map(), context: null, capture: true}); }
        else { GLYPH_MATERIAL_CSS.delete(host); }
      });
    }
    try { return checkHosts(hosts, "restyle"); }
    finally {
      REFRESHED_AT.set(scope, RESTYLE_SERIAL);
      if (explicit) { hosts.forEach(function (host) { var snapshot = GLYPH_MATERIAL_CSS.get(host); if (snapshot) { snapshot.capture = false; } }); }
    }
  }

  /* 배치 — 디자인이 받아들인 이전 revision을 적었으면 requested로 알린다(그리는 도장은 revision) */
  function fontInfoLayout(meta) {
    var profile = LAYOUT_PROFILES[meta.layout];
    var out = { profile: meta.layout, revision: profile.revision, model: profile.model };
    if (meta.layoutRequested) {
      out.requested = meta.layoutRequested;
    }
    return out;
  }

  /* Font metadata as resolved at the last render. `loaded` is false while the
   * requested font's CSS (its --fy-font-id) has not reached the host. */
  function fontInfo(host) {
    var state = currentDrawing(host);
    if (!state) {
      return null;
    }
    var meta = state.options.fontMeta;
    var info = {
      font: state.options.font,
      id: meta.id || null,
      contract: meta.contract,
      material: meta.material,
      face: meta.face || null,
      faceStatus: meta.faceStatus || null,
      design: meta.designRevision ? meta.design : null,
      designStatus: meta.designStatus || null,
      jamoSetStatus: jamoSetStatus(state.options) || null,
      layout: meta.layout ? fontInfoLayout(meta) : null,
      layoutStatus: meta.layoutStatus || null,
      weightVariables: weightVariables(host, meta, vectorSetFor(state.options)),
      loaded: Boolean(meta.id) && foldFontName(meta.id) === state.options.font && coreApplies(host, true)
    };
    /* 짓는 방식(ADR-034): 고른 것이 있을 때만 — 고르지 않은 바탕 요소의 fontInfo는 그대로다 */
    if (meta.composition || meta.compositionStatus || meta.splitStatus) {
      info.composition = { preset: meta.composition || null, vowel: state.options.depthOptions.vowel, coda: state.options.depthOptions.coda,
        pieces: meta.compositionPieces || "none", status: host.dataset && host.dataset.fyCompositionStatus || null };
    }
    var glyphs = GLYPH_RESULTS.get(host);
    if (glyphs) { info.glyphMapping = {mapped: glyphs.mapped, diagnostics: glyphs.diagnostics.map(function (entry) { return Object.assign({}, entry); })}; }
    return info;
  }

  // ── 코어 CSS가 바탕 요소의 root에 닿는가(그림자 트리·다른 문서) ──


  /* ── §21 그림자 트리의 코어·확장 CSS ── coreApplies·ensureCoreCss·ensureAddonCss — 문서 stylesheet는 그림자 트리를 스타일하지 않는다 */
  /* 문서 stylesheet는 그림자 트리를 스타일하지 않는다. 코어 CSS(font-kku.css — 원문 거울 숨김, inline-block, 자모 배치)가 없는
   * root에서는 원문 거울과 자모 글자가 겹친 평문으로 깨진다. 원문 거울의 position: absolute(코어 규칙)로 본다 — 한 번 닿은 root는
   * 자동 로딩에서만 기억한다. fontInfo를 부르면 이미 받은 시트의 비활성화도 보도록 지금 값을 읽는다.
   * 스타일을 읽을 수 없는 곳(분리된 바탕 요소, Node 흉내 DOM)은 닿는 것으로 친다. */
  var CORE_SEEN = new WeakSet();
  var CORE_CHECKED = new WeakSet();
  var CORE_CSS_FILE = /\/font-kku(?:\.min)?\.css(?:[?#].*)?$/;
  /* 코어 CSS가 닿기 전에만 관리 root를 상자째 뺀다(코어의 display: inline이 특이도로 이긴다). 자리를 남기면(visibility만) 코어가
   * 숨기지 않은 원문이 그 옆이나 다음 줄로 밀린다. 문서에서는 페이지가 코어 CSS를 cascade layer에 넣었어도 비켜야 한다(레이어 밖 규칙이
   * 레이어 안의 display: inline을 이긴다) — 코어 CSS가 등록하는 길이(--fy-el-up)가 있으면 none 대신 그 길이가 와서 무효가 되고
   * 처음 값 inline이 된다. 그림자 트리에는 문서의 등록이 비쳐 이 길을 쓰지 못한다 */
  function corelessRule(display) {
    return ':where(font-kku, .font-kku) [part="root"] { display: ' + display + "; }";
  }
  var CORELESS_RULE = corelessRule("var(--fy-el-up, none)");

  // BEGIN GENERATED CSS CONTRACT: shadow-properties
  var SHADOW_PROPERTIES = "@layer{" +
    "@property --fy-sprite-em{syntax:\"<length>\";inherits:false;initial-value:0px}" +
    "@property --fy-sprite-cells{syntax:\"<integer>\";inherits:false;initial-value:0}" +
    "@property --fy-sprite-url{syntax:\"<url> | none\";inherits:true;initial-value:none}" +
    "@property --fy-sprite-url-2x{syntax:\"<url> | none\";inherits:true;initial-value:none}" +
    "@property --fy-sprite-url-3x{syntax:\"<url> | none\";inherits:true;initial-value:none}" +
    "@property --fy-sprite-weights-url{syntax:\"<url> | none\";inherits:true;initial-value:none}" +
    "@property --fy-el-w{syntax:\"<length>\";inherits:true;initial-value:0px}" +
    "@property --fy-el-plus{syntax:\"<length>\";inherits:true;initial-value:0px}" +
    "@property --fy-el-o{syntax:\"<length>\";inherits:true;initial-value:0px}" +
    "@property --fy-el-pen{syntax:\"<length>\";inherits:true;initial-value:0px}" +
    "@property --fy-el-pen-plus{syntax:\"<length>\";inherits:true;initial-value:0px}" +
    "@property --fy-el-pen-o{syntax:\"<length>\";inherits:true;initial-value:0px}" +
    "@property --fy-el-px{syntax:\"<length>\";inherits:true;initial-value:1px}" +
    "@property --fy-el-zoom{syntax:\"<number>\";inherits:true;initial-value:1}" +
    "@property --fy-el-keep{syntax:\"<number>\";inherits:true;initial-value:1}" +
    "@property --fy-el-up{syntax:\"<length>\";inherits:false;initial-value:0px}" +
    "}";
  // END GENERATED CSS CONTRACT: shadow-properties

  /* 그림자 트리 안의 @property만으로는 자소판의 상대 주소가 코어 CSS 기준이 되고, 원소 획의 em이 자모 크기마다
   * 다시 풀린다. 문서에 등록이 없으면 선택자 없이 등록만 보탠다. 한 줄 설치의 가리개는 --fy-el-up으로 코어 CSS
   * 도착을 판별하므로 그 문서는 스스로 등록할 때까지 기다린다. */
  var PROPERTY_SHEETS = new WeakMap();
  function ensureShadowProperties(host, style) {
    var doc = host.ownerDocument;
    if (!doc || !host.isConnected || (CORE_CSS_HREF && doc === global.document) || rootFor(host) === doc ||
        (style.getPropertyValue("--fy-el-up") && style.getPropertyValue("--fy-sprite-cells"))) {
      return;
    }
    var view = doc.defaultView;
    if (!view || !view.CSS || typeof view.CSS.registerProperty !== "function" || !doc.adoptedStyleSheets) { return; }
    // 등록을 읽지 못하는 창에서도 시트가 바탕 요소마다 늘어나지 않게 한다.
    var sheet = PROPERTY_SHEETS.get(doc);
    if (!sheet || doc.adoptedStyleSheets.indexOf(sheet) < 0) {
      sheet = adoptSheet(doc, SHADOW_PROPERTIES);
      if (sheet) { PROPERTY_SHEETS.set(doc, sheet); }
    }
  }

  function coreApplies(host, current) {
    var root = rootFor(host);
    if (!current && root && CORE_SEEN.has(root)) {
      return true;
    }
    var mirror = getSrSourceNode(host);
    var view = host.ownerDocument && host.ownerDocument.defaultView;
    if (!mirror || host.isConnected === false || !view || typeof view.getComputedStyle !== "function") {
      return true;
    }
    var position = view.getComputedStyle(mirror).getPropertyValue("position");
    if (!position || position === "absolute") {
      if (position && root) {
        CORE_SEEN.add(root);
      }
      return true;
    }
    return false;
  }

  function coreLinkIn(root) {
    if (!root || typeof root.querySelectorAll !== "function") {
      return null;
    }
    return Array.prototype.find.call(root.querySelectorAll('link[rel~="stylesheet"]'), function (link) {
      return CORE_CSS_FILE.test(link.href || "");
    }) || null;
  }

  /* 넣을 코어 CSS 주소 — 한 줄 설치가 붙인 것, 문서에 페이지가 붙인 것, fontBase 차례 */
  function coreCssHref() {
    if (CORE_CSS_HREF) {
      return CORE_CSS_HREF;
    }
    var link = typeof document !== "undefined" ? coreLinkIn(document) : null;
    if (link) {
      return link.href;
    }
    var base = autoloadBase();
    return base ? base + (AUTOLOAD.min ? "font-kku.min.css" : "font-kku.css") : null;
  }

  /* 확장 CSS(꾸밈·움직임) — 문서에 있으면(한 줄 설치의 data-addons나 페이지 링크) 그림자 트리에도 같은 것을 넣는다 */
  var ADDON_CSS_FILE = /\/(font-kku-(?:looks|motion))(?:\.min)?\.css(?:[?#].*)?$/;

  function addonCssName(link) {
    var match = ADDON_CSS_FILE.exec(link.href || "");
    return match ? match[1] : null;
  }

  /* 문서의 확장 CSS 가운데 그 그림자 트리에 없는 것을 트리 끝에 넣는다 — 코어 CSS(트리 맨 앞)보다 뒤라 레이어 차례(꾸밈·움직임이
   * 글꼴·코어 뒤)가 문서와 같다. 문서 stylesheet는 그림자 트리에 닿지 않아 꾸밈 클래스와 animate가 듣지 않았다(records-10) */
  function ensureAddonCss(root) {
    if (typeof document === "undefined" || typeof document.querySelectorAll !== "function" || typeof root.querySelectorAll !== "function") {
      return;
    }
    var have = Array.prototype.map.call(root.querySelectorAll('link[rel~="stylesheet"]'), addonCssName);
    Array.prototype.forEach.call(document.querySelectorAll('link[rel~="stylesheet"]'), function (link) {
      var name = addonCssName(link);
      if (name && have.indexOf(name) === -1) {
        have.push(name);
        loadStylesheet(link.href, root, false).then(null, function (error) {
          if (typeof console !== "undefined" && console.warn) {
            console.warn(error.message);
          }
        });
      }
    });
  }

  /* 코어 CSS를 받는 동안 그 그림자 트리에서 원문만 보인다(한 줄 설치의 가리개와 같은 규칙) — 떼는 함수를 돌려준다. 못 받으면 떼지 않는다.
   * 만든 스타일시트라 페이지가 다루는 트리의 노드를 늘리지 않는다 */
  function showSourceOnly(root) {
    return adoptRules(root, corelessRule("none"));
  }

  /* 규칙을 만든 스타일시트로 트리에 붙인다. 붙일 수 없으면 null */
  function adoptSheet(root, rules) {
    var view = (root.ownerDocument || root).defaultView;
    try {
      var sheet = new view.CSSStyleSheet();
      sheet.replaceSync(rules);
      root.adoptedStyleSheets = root.adoptedStyleSheets.concat([sheet]);
      return sheet;
    } catch (error) {
      return null;
    }
  }

  /* 받는 동안만 쓸 규칙은 떼는 함수를 돌려준다. */
  function adoptRules(root, rules) {
    var sheet = adoptSheet(root, rules);
    return sheet && function () {
      root.adoptedStyleSheets = root.adoptedStyleSheets.filter(function (other) { return other !== sheet; });
    };
  }

  /* 바탕 요소가 그림자 트리 안이고 그 트리에 코어 CSS가 없으면 그 트리 맨 앞에 코어 CSS 링크를 한 번 넣는다(그 트리의 페이지
   * CSS가 뒤에 와서 이긴다). 문서의 확장 CSS도 넣는다. 다른 문서(iframe)에는 넣지 않는다 — 문서마다 제 스크립트 태그로 런타임과
   * CSS를 싣는다. 넣을 수 없으면 root마다 한 번 알린다. 그 root의 첫 그리기 뒤(autoload) 한 번만 본다 — 문서에 붙지 않은 바탕
   * 요소는 스타일을 읽을 수 없어 붙은 뒤(연결·다시 그리기) 본다. 떨어진 채 먼저 기억하면 그 root를 다시 보지 않아 붙인 뒤에도
   * 코어 CSS가 없었다(records-11) */
  function ensureCoreCss(host) {
    var root = rootFor(host);
    if (!root || CORE_CHECKED.has(root)) {
      return;
    }
    if (typeof document !== "undefined" && root === document) {
      noteMissingCore(root);
      return;
    }
    if (host.isConnected === false) {
      return;
    }
    CORE_CHECKED.add(root);
    if (root.nodeType === 11) {
      ensureAddonCss(root);
    }
    if (coreLinkIn(root) || coreApplies(host)) {
      return;
    }
    var warn = function (message) {
      if (typeof console !== "undefined" && console.warn) {
        console.warn(message);
      }
    };
    if (root.nodeType === 11) {
      var href = coreCssHref();
      if (href) {
        loadStylesheet(href, root, true).then(showSourceOnly(root), function (error) {
          warn(error.message);
        });
        return;
      }
      warn("font-kku: a host inside a shadow root has no font-kku.css — add <link rel=\"stylesheet\" href=\".../font-kku.css\"> " +
        "to that shadow root, or load font-kku.js with data-fonts so the runtime can add it");
      return;
    }
    warn("font-kku: a host in another document (an iframe) has no font-kku.css — load font-kku.js with its own script tag " +
      "(data-fonts) in that document");
  }

  /* 본문 문서에 코어 CSS가 없으면 한 번 알린다 — 자모와 원문이 이어 적혀 제목이 두 번 보인다. load 뒤 가리개를 걷는 시간(3초)까지
   * 기다렸다 본다(CSS를 늦게 붙이는 페이지). 한 줄 설치는 못 받은 CSS를 스스로 알리고, 붙어 있는 <link>의 실패는 브라우저가 알린다 */
  function noteMissingCore(doc) {
    var view = doc.defaultView;
    if (!view || typeof view.setTimeout !== "function") {
      return;
    }
    CORE_CHECKED.add(doc);
    function check() {
      view.setTimeout(function () {
        var host = null;
        forEachRegistered(function (other) {
          if (!host && other.isConnected && rootFor(other) === doc) { host = other; }
        });
        if (!host) {
          /* 그사이 모두 떼였다 — 다음 바탕 요소에서 다시 본다 */
          CORE_CHECKED.delete(doc);
        } else if (!CORE_CSS_HREF && !coreLinkIn(doc) && !coreApplies(host) && typeof console !== "undefined" && console.warn) {
          console.warn("font-kku: this page has no font-kku.css — add data-fonts to the font-kku.js script tag, " +
            "or load font-kku.css with <link> or import");
        }
      }, AUTOLOAD_REVEAL_MS);
    }
    if (doc.readyState === "complete") {
      check();
    } else {
      view.addEventListener("load", check, { once: true });
    }
  }

  // ── loadFont ───────────────────────────────────────────────


  /* ── §22 글꼴 CSS 받기(ADR-019·020) ── loadFont·loadStylesheet(URL·root마다 Promise 하나), 필요할 때 받기 autoload, 실패 격리 failAutoload·retryFont·font-kku:loaderror, pending 가림 */
  var FONT_LOADS = new WeakMap();

  function findStylesheetLink(root, absolute) {
    if (typeof root.querySelectorAll !== "function") {
      return null;
    }
    return Array.prototype.find.call(
      root.querySelectorAll('link[rel~="stylesheet"]'),
      /* 꺼 둔 링크는 load가 오지 않고, 대체 스타일시트는 받아도 쓰이지 않는다 */
      function (link) { return link.href === absolute && !link.disabled && !/(?:^|\s)alternate(?:\s|$)/i.test(link.rel); }
    ) || null;
  }

  /* A link whose load already settled has a sheet — but Chromium also gives
   * a failed link an empty sheet, so only a readable sheet with rules counts
   * as loaded. Anything else (failed, empty, or cross-origin and therefore
   * unreadable) is requested again through a fresh link; a successful
   * cross-origin sheet then comes from the HTTP cache. */
  function linkLooksLoaded(link) {
    if (!link.sheet) {
      return false;
    }
    try {
      return link.sheet.cssRules.length > 0;
    } catch (error) {
      return false;
    }
  }

  /* 주소가 틀려도 200과 index.html을 주는 서버(SPA)가 있다. Firefox와 WebKit은 CSS가 아닌 답에 error를 내지만 Chromium은 load를 내고 빈
   * 스타일시트를 남긴다 — 받은 기록의 종류로 가린다. 비워 둔 CSS는 받은 것이다 */
  function answeredWithoutCss(link) {
    try {
      if (link.sheet && link.sheet.cssRules.length) { return false; }
      var records = performance.getEntriesByName(link.href, "resource");
      var type = records.length ? records[records.length - 1].contentType : "";
      return Boolean(type) && !/^text\/css\b/i.test(type);
    } catch (error) {
      return false;
    }
  }

  /* 코어 CSS나 지운 자리에 새로 온 스타일시트를 기다리는 최대 시간 — 링크가 끝나지 않고 빠지거나 멈춰도 다시 맞춤을 잃지 않는다(받기 가림막과
   * 같은 3초) */
  var CORE_WAIT_MS = 3000;

  /* fn을 코어 받기가 끝날 때(성공·실패) 또는 CORE_WAIT_MS 뒤 한 번만 부른다. 예외는 약속 거절이 아니라 창 error로 보낸다 */
  function afterCore(core, fn) {
    var done = false;
    var go = function () {
      if (!done) {
        done = true;
        try {
          fn();
        } catch (error) {
          later(function () { throw error; });
        }
      }
    };
    core.promise.then(go, go);
    setTimeout(go, CORE_WAIT_MS);
  }

  /* 이 root에서 아직 끝나지 않은(load·error 전) 코어 CSS(font-kku.css) 받기 — 없으면 null */
  function pendingCore(root) {
    var loads = root ? FONT_LOADS.get(root) : null;
    var found = null;
    if (loads) {
      loads.forEach(function (entry, url) {
        if (!found && !entry.settled && CORE_CSS_FILE.test(url) && currentStylesheet(root, url) === entry) {
          found = entry;
        }
      });
    }
    return found;
  }

  /* 이 root에서 받고 있는 스타일시트의 약속들. 내보내기는 이것이 끝난 뒤에 배치를 읽는다 */
  function pendingStylesheets(root) {
    var pending = [];
    (FONT_LOADS.get(root) || []).forEach(function (entry, url) {
      if (!entry.settled && currentStylesheet(root, url) === entry) { pending.push(entry.promise); }
    });
    return pending;
  }

  /* Share a Promise per URL/root while its link remains connected. Links go
   * into the document head or ShadowRoot; load refreshes that root, error
   * removes the owned link and rejects so the next call can retry. */
  function loadFont(href, options) {
    outsideJamoProgram();
    var root = (options && options.root) || (typeof document !== "undefined" ? document : null);
    if (!root || (root.nodeType !== 9 && root.nodeType !== 11)) {
      return Promise.reject(new Error("font-kku: loadFont needs a Document or ShadowRoot"));
    }
    try {
      return loadStylesheet(href, root, false);
    } catch (error) {
      return Promise.reject(error);
    }
  }

  /* A connected link can change owners, URL or purpose. Check before reuse as well as in the
   * observer, since loadFont can run in the same task as the change. */
  function currentStylesheet(root, absolute) {
    var loads = FONT_LOADS.get(root);
    var entry = loads && loads.get(absolute);
    if (!entry) { return null; }
    var link = entry.link;
    var owner = typeof link.getRootNode === "function" ? link.getRootNode() : link.isConnected && link.ownerDocument;
    if (owner === root && link.href === absolute && /(?:^|\s)stylesheet(?:\s|$)/i.test(link.rel)) {
      return entry;
    }
    dropStylesheet(root, absolute, entry, true);
    return null;
  }

  function dropStylesheet(root, absolute, entry, cancelled) {
    var loads = FONT_LOADS.get(root);
    if (loads.get(absolute) !== entry) { return; }
    loads.delete(absolute);
    if (entry.observer) { entry.observer.disconnect(); }
    if (cancelled) {
      /* A pending auto request for the old node must not mark its replacement as failed. */
      var requests = AUTOLOAD_REQUESTS.get(root);
      if (requests) { delete requests[absolute]; }
      if (entry.abort) { entry.abort(); }
    }
  }

  /* Watch just the path to the link, never the whole document subtree. Moving a wrapper
   * inside the same root keeps the current request and changes the path we watch. */
  function watchStylesheetLink(root, absolute, entry) {
    if (typeof MutationObserver !== "function") { return; }
    function watchPath() {
      observer.disconnect();
      observer.observe(entry.link, { attributes: true, attributeFilter: ["href", "rel"] });
      for (var node = entry.link.parentNode; node; node = node.parentNode) {
        observer.observe(node, { childList: true });
      }
    }
    var observer = new MutationObserver(function (records) {
      if (!records.some(function (record) { return record.type === "attributes" || record.removedNodes.length; })) { return; }
      if (currentStylesheet(root, absolute) === entry) { watchPath(); }
    });
    entry.observer = observer;
    watchPath();
    rememberForeignSheetObserver(entry.link.ownerDocument, observer);
  }

  /* A fulfilled Promise keeps its result array alive. Retain neither detached elements nor
   * their trees through the document's cache. If the caller still has the Promise, return
   * that very object. Otherwise reconstruct its result from the surviving elements. */
  function stylesheetPromise(entry) {
    if (entry.promise) { return entry.promise; }
    var promise = entry.result.deref();
    if (!promise) {
      promise = Promise.resolve(entry.hosts.map(function (ref) { return ref.deref(); }).filter(Boolean));
      entry.result = makeRef(promise);
    }
    return promise;
  }

  function completeStylesheet(entry, changed) {
    entry.abort = null;
    if (HAS_WEAKREF) {
      entry.hosts = changed.map(makeRef);
      entry.result = makeRef(entry.promise);
      entry.promise = null;
    }
  }

  /* first: 그림자 트리 맨 앞에 넣는다(코어 CSS — 그 트리의 페이지·글꼴 CSS가 뒤에 온다) */
  function loadStylesheet(href, root, first) {
    var doc = root.nodeType === 9 ? root : root.ownerDocument;
    var absolute = new URL(href, doc.baseURI).href;
    var loads = FONT_LOADS.get(root);
    if (!loads) {
      loads = new Map();
      FONT_LOADS.set(root, loads);
    }
    var cached = currentStylesheet(root, absolute);
    if (cached) { return stylesheetPromise(cached); }

    var link = findStylesheetLink(root, absolute);
    var loaded = link && linkLooksLoaded(link);
    /* A still-loading author link is awaited. A failed, empty or unreadable sheet
     * gets a fresh request without taking ownership of the author's node. */
    var owned = !link || (!loaded && Boolean(link.sheet));
    if (owned) {
      link = withNonce(doc.createElement("link"));
      link.rel = "stylesheet";
      link.href = absolute;
    }
    var since = RESTYLE_SERIAL;
    var entry = { link: link, settled: false };
    var promise = new Promise(function (resolve, reject) {
      function cleanup() {
        link.removeEventListener("load", onLoad);
        link.removeEventListener("error", onError);
      }
      entry.abort = function () {
        cleanup();
        var error = new Error("font-kku: stylesheet link changed or was removed " + absolute);
        error.name = "AbortError";
        reject(error);
      };
      /* loadedAt: 이 시트의 load 때의 차례 번호(코어를 기다리느라 미룬 때만) */
      function finish(loadedAt) {
        if (currentStylesheet(root, absolute) !== entry) { return; }
        var changed = [];
        try {
          /* 코어를 기다리던 사이에 root 전체를 다시 맞췄으면 같은 일을 두 번 하지 않는다. */
          if (loadedAt === undefined || !((REFRESHED_AT.get(root) || 0) > loadedAt)) {
            changed = refreshAll(root);
          }
        } catch (error) {
          later(function () { throw error; });
        }
        if (currentStylesheet(root, absolute) !== entry) { return; }
        /* load 직전에 자동으로 다시 맞춘 요소도 요청 결과에 포함한다. */
        if (!loaded) {
          changed = collectHosts(root).filter(function (host) { return (HOST_CHANGED_AT.get(host) || 0) > since; });
        }
        completeStylesheet(entry, changed);
        resolve(changed);
      }
      function onLoad() {
        cleanup();
        if (currentStylesheet(root, absolute) !== entry) { return; }
        if (!loaded && answeredWithoutCss(link)) { onError(); return; }
        entry.settled = true;
        /* 코어 CSS가 늦게 오는 경우 글꼴만 먼저 그렸다가 다시 그리지 않는다. */
        var core = loaded || CORE_CSS_FILE.test(absolute) ? null : pendingCore(root);
        if (core) {
          var loadedAt = RESTYLE_SERIAL;
          afterCore(core, function () { finish(loadedAt); });
          return;
        }
        finish();
      }
      function onError() {
        cleanup();
        if (currentStylesheet(root, absolute) !== entry) { return; }
        dropStylesheet(root, absolute, entry, false);
        if (owned && link.parentNode) { link.parentNode.removeChild(link); }
        reject(new Error("font-kku: failed to load font stylesheet " + absolute));
      }
      if (loaded) {
        entry.start = onLoad;
      } else {
        link.addEventListener("load", onLoad);
        link.addEventListener("error", onError);
      }
    });
    entry.promise = promise;
    loads.set(absolute, entry);
    if (owned) {
      if (root.nodeType === 9) {
        (doc.head || doc.documentElement).appendChild(link);
      } else if (first) {
        root.insertBefore(link, root.firstChild);
      } else {
        root.appendChild(link);
      }
    }
    watchStylesheetLink(root, absolute, entry);
    if (loaded) {
      entry.start();
      entry.start = null;
    }
    return promise;
  }

  // ── Autoload (fonts and vector jamo sets on demand) ────────

  /* ADR-019/020: fetch missing font CSS and jamo modules near the viewport.
   * fontBase overrides the script URL; autoload:false disables fetching.
   * data-fy-font-pending hides incomplete jamo until success, error or timeout.
   * CSS requests are scoped by root/URL; modules by document/URL. */
  /* off: 첫 한 줄 설치 태그가 data-autoload="false"로 껐다 — 뒤 태그가 다시 켜지 않는다(0.1.3 탐색 api-3) */
  var AUTOLOAD = { base: null, min: false, off: false };
  var AUTOLOAD_MARGIN = "800px 0px";
  var AUTOLOAD_REVEAL_MS = 3000;
  var AUTOLOAD_REQUESTS = new WeakMap();
  var AUTOLOAD_TIMERS = typeof WeakMap === "function" ? new WeakMap() : null;
  /* 문서 → 화면 밖 바탕 요소를 기다리는 관찰자. 같은 iframe에서도 문서가 바뀌면 새로 만든다(deferHost). */
  var AUTOLOAD_OBSERVERS = typeof WeakMap === "function" ? new WeakMap() : null;

  function isAddress(value) {
    return typeof value === "string" ? value !== "" : Object.prototype.toString.call(value) === "[object URL]";
  }

  function autoloadBase() {
    if (pageConfig("autoload") === false) {
      return null;
    }
    /* 글자나 URL만 받는다. 스크립트를 받을 주소라, 페이지 스크립트가 받아 둔(이름 = 이름 || {}) 요소의 글(toString)을 쓰지 않는다 */
    var fontBase = pageConfig("fontBase");
    if (isAddress(fontBase) && typeof document !== "undefined") {
      try {
        return new URL(String(fontBase), document.baseURI).href.replace(/\/?$/, "/");
      } catch (error) {
        return null;
      }
    }
    return AUTOLOAD.base;
  }

  /* 상대 주소로 적은 fontBase를 <base>가 다른 출처로 돌렸는가 — <base>도 끼워 넣을 수 있어 정책으로 보증하지 않는다(setScriptUrl) */
  function baseMovedAway(base) {
    var fontBase = pageConfig("fontBase");
    try {
      return isAddress(fontBase) && new URL(String(fontBase), document.URL).origin !== new URL(base).origin;
    } catch (error) {
      return true;
    }
  }

  function autoloadRequests(root) {
    var requests = AUTOLOAD_REQUESTS.get(root);
    if (!requests) { requests = Object.create(null); AUTOLOAD_REQUESTS.set(root, requests); }
    return requests;
  }

  function autoloadUrl(base, name, isSet) {
    return base + "profiles/" + name + (isSet ?
      (AUTOLOAD.min ? ".jamo.min.js" : ".jamo.js") : (AUTOLOAD.min ? ".min.css" : ".css"));
  }

  /* 빌린 벡터도 등록·교체를 지켜본다. 자소판 이름을 모듈 경로로 바꾸지는 않는다.
   * 받기와 재시도에는 직접 지정한 그림 세트만 넣는다. */
  function jamoDependencies(options, watchBorrowed) {
    var design = appliedDesign(options.fontMeta || {});
    if (!design) { return options.jamoSet ? [options.jamoSet] : []; }
    if (!design.materials.drawings.length) { return []; }
    var sets = new Set();
    design.materials.drawings.forEach(function (source) {
      if (source.kind === "svg") {
        sets.add(source.set);
      } else if (watchBorrowed) {
        var sheet = SPRITE_SHEETS[source.sheet] || (source.sheetType === "profile" && BUILTIN_SPRITE_SHEETS[source.sheet]);
        var set = spritePaint(source, sheet) === "vector" && spriteVectorSet(source, sheet);
        if (set) { sets.add(set); }
      }
    });
    return Array.from(sets);
  }

  function autoloadNeeds(host) {
    var state = STATE.get(host);
    if (!state || state.unresolved || host.isConnected === false) {
      return null;
    }
    var options = state.options;
    var meta = options.fontMeta || {};
    var font = options.font;
    var base = autoloadBase();
    if (!base) { return null; }
    var root = rootFor(host);
    var fontUrl = autoloadUrl(base, font, false);
    var requests = autoloadRequests(root);
    var fontRequest = requests[fontUrl];
    if (fontRequest && (fontRequest.status === "ready" || fontRequest.status === "loading")) {
      if (!currentStylesheet(root, fontUrl)) {
        delete requests[fontUrl];
        fontRequest = null;
      }
    }
    var needFont = font && !(meta.id && foldFontName(meta.id) === font) &&
      SCRIPT_LOADER_FONT_NAME.test(font) && (!fontRequest || fontRequest.status === "loading") ? font : null;
    var scripts = autoloadRequests(host.ownerDocument);
    /* 한 번에 하나. 실패한 소스가 뒤의 다른 소스를 가로막지 않는다. */
    var needSet = jamoDependencies(options).find(function (set) {
      if (JAMO_SETS[set] || !SCRIPT_LOADER_FONT_NAME.test(set)) { return false; }
      var setUrl = autoloadUrl(base, set, true);
      var setRequest = scripts[setUrl];
      if (setRequest && setRequest.status === "loading" && setRequest.node && !setRequest.node.isConnected) {
        delete scripts[setUrl];
        setRequest = null;
      }
      return !setRequest || setRequest.status === "loading";
    }) || null;
    return needFont || needSet ? { font: needFont, set: needSet } : null;
  }

  function settleAutoload(host) {
    if (AUTOLOAD_TIMERS && AUTOLOAD_TIMERS.has(host)) {
      clearTimeout(AUTOLOAD_TIMERS.get(host));
      AUTOLOAD_TIMERS.delete(host);
    }
    if (typeof host.hasAttribute === "function" && host.hasAttribute("data-fy-font-pending")) {
      host.removeAttribute("data-fy-font-pending");
    }
  }

  function nearViewport(host) {
    var view = host.ownerDocument && host.ownerDocument.defaultView;
    if (typeof host.getBoundingClientRect !== "function" || !view || !view.innerHeight) {
      return true;
    }
    var rect = host.getBoundingClientRect();
    if (!rect.width && !rect.height) {
      /* Not rendered (display: none — a closed tab, a collapsed panel): wait
       * for the IntersectionObserver to see it appear. */
      return false;
    }
    return rect.bottom > -800 && rect.top < view.innerHeight + 800;
  }

  function autoload(host) {
    if (!host || typeof host.setAttribute !== "function") {
      return;
    }
    ensureCoreCss(host);
    var base = autoloadBase();
    var needs = base ? autoloadNeeds(host) : null;
    if (!needs) {
      settleAutoload(host);
      if (!base) {
        noteMissingFont(host);
        noteMissingJamoSet(host);
      }
      return;
    }
    var doc = host.ownerDocument;
    var view = doc && doc.defaultView;
    var IO = view && view.IntersectionObserver;
    if (typeof IO !== "function" || !AUTOLOAD_OBSERVERS || nearViewport(host)) {
      fetchFor(host, needs, base);
      return;
    }
    var waiting = AUTOLOAD_OBSERVERS.get(doc);
    if (!waiting) {
      waiting = new IO(function (entries, observer) {
        entries.forEach(function (entry) {
          if (!entry.isIntersecting) {
            return;
          }
          observer.unobserve(entry.target);
          var later = autoloadBase() && autoloadNeeds(entry.target);
          if (later) {
            fetchFor(entry.target, later, autoloadBase());
          } else {
            settleAutoload(entry.target);
          }
        });
      }, { rootMargin: AUTOLOAD_MARGIN });
      AUTOLOAD_OBSERVERS.set(doc, waiting);
    }
    waiting.observe(host);
  }

  /* load 뒤 가리개를 걷는 시간(AUTOLOAD_REVEAL_MS)이 지난 다음 본다. load 직후에 보면 CSS나 세트를 조금 늦게 싣는 쪽에도 틀린
   * 경고를 낸다(0.1.3 탐색 api-4) */
  function afterReveal(doc, check) {
    var view = doc.defaultView;
    function wait() { view.setTimeout(check, AUTOLOAD_REVEAL_MS); }
    if (doc.readyState === "complete") {
      wait();
    } else {
      view.addEventListener("load", wait, { once: true });
    }
  }

  /* 받을 곳이 없는데(필요할 때 받기 기준 주소 없음 — 속성 없는 <script>, 번들, autoload:false) 글꼴 CSS도 없으면 자모가 흩어진 채
   * 그려진다. 글꼴마다 한 번 알린다. 코어 CSS까지 없으면 그 말(noteMissingCore)만 한다. 숨긴 탭이나 아직 빈 칸에는 쓸 때 CSS를
   * 싣기도 하므로 글자가 보이는 요소만 센다 */
  var MISSING_FONT_NOTED = Object.create(null);

  function noteMissingFont(host) {
    var state = STATE.get(host);
    var font = state && state.options.font;
    var doc = host.ownerDocument;
    var view = doc && doc.defaultView;
    if (!font || MISSING_FONT_NOTED[font] || foldFontName((state.options.fontMeta || {}).id) === font ||
        !view || typeof view.setTimeout !== "function" || typeof view.getComputedStyle !== "function") {
      return;
    }
    MISSING_FONT_NOTED[font] = true;
    afterReveal(doc, function () {
      var bare = null;
      forEachRegistered(function (other) {
        var now = STATE.get(other);
        /* 문서 것을 먼저 고른다. 그림자 트리는 싣는 법이 달라 문서에도 빠졌을 때 그 말을 가린다 */
        if ((bare && rootFor(bare) === doc) || !now || now.options.font !== font || !now.source.trim() || !other.isConnected ||
            other.ownerDocument !== doc || !other.getClientRects().length) { return; }
        var style = view.getComputedStyle(other);
        if (style.visibility === "visible" && foldFontName(readIdent(style, "--fy-font-id")) !== font) { bare = other; }
      });
      if (!bare) {
        delete MISSING_FONT_NOTED[font];
      } else if (coreApplies(bare) && typeof console !== "undefined" && console.warn) {
        var what = " has no CSS for " + (font === DEFAULT_FONT ? "the default font" : 'font "' + font + '"') + " — ";
        console.warn(rootFor(bare) === doc
          ? "font-kku: this page" + what + "import or <link> profiles/" + font + '.css, or add data-fonts="' + font +
            '" to the font-kku.js script tag. If your own CSS for it is already there, add --fy-font-id: ' + font + " to that CSS"
          : "font-kku: a shadow tree" + what + "styles of the page do not reach it; call FontKku.loadFont(\"…/profiles/" + font +
            '.css", { root: shadowRoot })');
      }
    });
  }

  /* 디자인이 적은 글꼴이 기기에도 페이지(@font-face)에도 없으면 기본 한글 글꼴로 조용히 그려진다. 이름마다 한 번 알린다(CSS처럼
   * 대소문자를 가리지 않는다). 기본 한글 글꼴 목록의 이름은 기기마다 하나만 있는 것이 보통이라 알리지 않는다 */
  var MISSING_FAMILY_NOTED = Object.create(null);
  var FAMILY_CHECKED = new WeakSet();

  function noteMissingFamily(design, doc) {
    if (FAMILY_CHECKED.has(design) || !doc || !doc.defaultView || typeof doc.defaultView.setTimeout !== "function") { return; }
    FAMILY_CHECKED.add(design);
    visitSourceReferences(design, function (id) {
      var source = design.sources[id];
      var family = source && source.kind === "font" ? String(source.family) : "";
      var name = family.toLowerCase();
      if (!family || MISSING_FAMILY_NOTED[name] || GENERIC_FAMILY.test(family) || FACE_DEFAULT_FAMILY.toLowerCase().indexOf('"' + name + '"') >= 0) { return; }
      MISSING_FAMILY_NOTED[name] = true;
      afterReveal(doc, function () {
        if (familyMissing(doc, family) && typeof console !== "undefined" && console.warn) {
          console.warn('font-kku: this device has no font "' + family + '" named by design "' + design.name +
            '", so its letters are drawn with the default Korean font — give the page an @font-face for it');
        }
      });
    });
  }

  /* 없는 이름은 뒤에 적은 글꼴 그대로 그려진다. 서로 다른 두 글꼴을 뒤에 적어 보아 둘 다 그대로면 없는 것이다 */
  function familyMissing(doc, family) {
    var declared = false;
    if (doc.fonts && typeof doc.fonts.forEach === "function") {
      doc.fonts.forEach(function (face) {
        if (String(face.family || "").replace(/^["']|["']$/g, "").toLowerCase() === family.toLowerCase()) { declared = true; }
      });
    }
    var canvas = declared ? null : doc.createElement("canvas");
    var context = canvas && typeof canvas.getContext === "function" ? canvas.getContext("2d") : null;
    if (!context) { return false; }
    function drawn(line) {
      context.clearRect(0, 0, canvas.width, canvas.height);
      context.font = "40px " + line;
      context.fillText("흙각Wi1", 4, 60);
      return canvas.toDataURL();
    }
    return ["monospace", "serif"].every(function (other) {
      return drawn(JSON.stringify(family) + ", " + other) === drawn(other);
    });
  }

  /* 등록되지 않은 jamo-set도 같다 — 원소·기기 글꼴로 조용히 그려진다. 세트 이름마다 한 번 알린다 */
  var MISSING_SET_NOTED = Object.create(null);

  function noteMissingJamoSet(host) {
    var state = STATE.get(host);
    var set = state && state.options.jamoSet;
    var doc = host.ownerDocument;
    var view = doc && doc.defaultView;
    if (!set || JAMO_SETS[set] || MISSING_SET_NOTED[set] || !view || typeof view.setTimeout !== "function") {
      return;
    }
    MISSING_SET_NOTED[set] = true;
    afterReveal(doc, function () {
      if (!JAMO_SETS[set] && typeof console !== "undefined" && console.warn) {
        console.warn('font-kku: jamo set "' + set + '" is not registered — add data-jamo-sets="' + set +
          '" to the font-kku.js script tag, load profiles/' + set + ".jamo.js, or call FontKku.registerJamo(\"" + set + "\", …)");
      }
    });
  }

  function rootFor(host) {
    var root = typeof host.getRootNode === "function" ? host.getRootNode() : null;
    return root && (root.nodeType === 9 || root.nodeType === 11) ? root : host.ownerDocument;
  }

  /* Failure is scoped to the actual request. A different base/root is a new
   * request; retryFont explicitly retries the same address without a busy loop. */
  function failAutoload(root, url, name, kind, error) {
    autoloadRequests(root)[url] = { status: "error", error: error };
    if (typeof console !== "undefined" && console.warn) {
      var prefix = kind === "font" ? 'font-kku: font "' : 'font-kku: jamo set "';
      console.warn(error.name === "SecurityError" ? error.message : prefix + name + '" was not found at ' + url);
    }
    forEachRegistered(function (other) {
      var state = STATE.get(other);
      if (!state || (kind === "font" ? rootFor(other) !== root || state.options.font !== name :
          other.ownerDocument !== root || jamoDependencies(state.options).indexOf(name) === -1)) { return; }
      if (autoloadUrl(autoloadBase(), name, kind === "jamo-set") !== url) { return; }
      settleAutoload(other);
      var view = other.ownerDocument && other.ownerDocument.defaultView;
      var EventCtor = (view && view.CustomEvent) || (typeof CustomEvent === "function" ? CustomEvent : null);
      if (EventCtor) {
        other.dispatchEvent(new EventCtor("font-kku:loaderror", { bubbles: true, composed: true,
          detail: { kind: kind, name: name, url: url, error: error } }));
      }
      /* 다른 소스는 계속 받되 이 주소의 error는 retryFont 전까지 그대로 둔다. */
      autoload(other);
    });
  }

  function retryFont(host) {
    outsideJamoProgram();
    var state = host && STATE.get(host);
    var base = autoloadBase();
    if (!state || !base) { return null; }
    if (state.borrowed && host.isConnected) {
      state.borrowed.sheets.forEach(function (_, entry) {
        if (entry.state === "failed") { loadBorrowedSheet(entry); }
      });
    }
    var dependencies = [[rootFor(host), state.options.font, false]].concat(jamoDependencies(state.options).map(function (set) {
      return [host.ownerDocument, set, true];
    }));
    dependencies.forEach(function (item) {
      var requests = autoloadRequests(item[0]);
      var url = autoloadUrl(base, item[1], item[2]);
      if (requests[url] && requests[url].status !== "loading") { delete requests[url]; }
    });
    /* 받지 못한 자소판(잠깐의 5xx·네트워크)도 다시 받는다 — 칸 문서 기억을 지우고 그림 자소 바탕 요소를 다시 그린다. 새 자모 노드라
     * 엔진이 실패한 CSS 그림도 다시 청한다(칸을 쓰지 않는 WebKit도, 0.1.4 탐색 api-36) */
    SPRITE_CELL_SHEETS.forEach(function (entry, key) {
      if (entry && entry.failed) { SPRITE_CELL_SHEETS.delete(key); }
    });
    autoload(host);
    if (state.options.fontMeta && state.options.fontMeta.material === "sprite" && host.isConnected) {
      refresh(host);
    }
    return host;
  }

  /* Hide the host while its request is on the way (offscreen hosts are only
   * hidden once they come near and their request starts). */
  function markPending(host) {
    if (host.hasAttribute("data-fy-font-pending")) {
      return;
    }
    host.setAttribute("data-fy-font-pending", "");
    if (AUTOLOAD_TIMERS) {
      AUTOLOAD_TIMERS.set(host, setTimeout(function () {
        settleAutoload(host);
      }, AUTOLOAD_REVEAL_MS));
    }
  }

  function fetchFor(host, needs, base) {
    markPending(host);
    var root = rootFor(host);
    if (needs.font) {
      var href = autoloadUrl(base, needs.font, false);
      var requests = autoloadRequests(root);
      if (!requests[href]) {
        var request = requests[href] = { status: "loading" };
        loadFont(href, { root: root }).then(function () {
          if (requests[href] !== request) { return; }
          request.status = "ready";
          forEachRegistered(function (other) { if (rootFor(other) === root) { autoload(other); } });
        }, function (error) {
          if (requests[href] !== request) { return; }
          failAutoload(root, href, needs.font, "font", error);
        });
      }
    }
    if (needs.set) {
      var doc = host.ownerDocument;
      var src = autoloadUrl(base, needs.set, true);
      var scripts = autoloadRequests(doc);
      if (!scripts[src]) {
        var tag = withNonce(doc.createElement("script"));
        var scriptRequest = scripts[src] = { status: "loading", node: tag };
        var refuse = function (error) {
          if (scripts[src] !== scriptRequest) { return; }
          if (tag.parentNode) { tag.parentNode.removeChild(tag); }
          failAutoload(doc, src, needs.set, "jamo-set", error);
        };
        var blocked = setScriptUrl(tag, src, baseMovedAway(base));
        tag.async = false;
        tag.addEventListener("error", function () {
          refuse(new Error("font-kku: failed to load jamo set " + src));
        });
        tag.addEventListener("load", function () {
          if (scripts[src] !== scriptRequest) { return; }
          if (!JAMO_SETS[needs.set]) {
            if (tag.parentNode) { tag.parentNode.removeChild(tag); }
            failAutoload(doc, src, needs.set, "jamo-set", new Error("font-kku: module did not register " + needs.set));
            return;
          }
          scriptRequest.status = "ready";
          forEachRegistered(function (other) { if (other.ownerDocument === doc) { autoload(other); } });
        });
        if (blocked) { later(function () { refuse(blocked); }); } else { (doc.head || doc.documentElement).appendChild(tag); }
      }
    }
  }

  // ── Custom element and bootstrap ───────────────────────────


  /* ── §23 custom element 정의·bootstrap ── 파서가 만든 <font-kku>의 연결 시점, define, bootstrap, 자동 bootstrap 끄기(FontKkuConfig) */
  var DEFINE_BATCH = null;
  var PARSE_DEFERRED = [];
  var PARSE_LISTENING = new WeakSet();

  /* A parser-created <font-kku> is connected when its start tag is parsed,
   * before its text. Rendering then would record an empty source. */
  function awaitingParse(host) {
    var doc = host.ownerDocument;
    return Boolean(doc) && doc.readyState === "loading" && !host.firstChild && attributeText(host) === null;
  }

  function flushParseDeferred() {
    var ready = [];
    PARSE_DEFERRED = PARSE_DEFERRED.filter(function (host) {
      if (host.ownerDocument && host.ownerDocument.readyState === "loading") {
        return true;
      }
      if (ready.indexOf(host) < 0) {
        ready.push(host);
      }
      return false;
    });
    renderEach(ready.filter(function (host) {
      return host.isConnected && !STATE.has(host);
    }), "connect");
  }

  function deferUntilParsed(host) {
    PARSE_DEFERRED.push(host);
    var doc = host.ownerDocument;
    if (!PARSE_LISTENING.has(doc)) {
      PARSE_LISTENING.add(doc);
      doc.addEventListener("DOMContentLoaded", function () {
        PARSE_LISTENING.delete(doc);
        flushParseDeferred();
      }, { once: true });
    }
  }

  function connectCustomElement(host) {
    var state = activeState(host);
    if (!state) {
      /* 창을 옮겨도 처음 정의한 클래스의 connectedCallback이 불린다. */
      if (HANDED_OFF.has(host) || (host.firstElementChild && otherOwner(host))) { return; }
      if (awaitingParse(host)) {
        deferUntilParsed(host);
      } else if (DEFINE_BATCH) {
        DEFINE_BATCH.push(host);
      } else {
        runRenderJobs([createRenderJob(host, undefined, "connect")]);
      }
      return;
    }
    /* Reconnected: catch up on what changed while the observer was off. */
    var edit = pendingHostEdit(host, state);
    if (edit) {
      runRenderJobs([edit]);
      return;
    }
    if (!state.observer) {
      observeHost(host, state);
    }
    /* 떨어져 있는 동안의 class 바꿈은 감시가 듣지 못했다 */
    markLook(host);
    if (state.unresolved) {
      /* Rendered while detached: resolve now, synchronously. */
      checkHosts([host], "connect");
    } else {
      /* Moved: the new place may style it differently. Checked in a batch
       * with every other host connected in this frame. */
      trackPending(host);
    }
  }

  function define() {
    outsideJamoProgram();
    if (typeof customElements === "undefined" || typeof HTMLElement === "undefined" ||
        customElements.get("font-kku")) {
      return;
    }

    var FontKkuElement = class FontKkuElement extends HTMLElement {
      static get observedAttributes() {
        return OPTION_KEYS.concat(TEXT_ATTRIBUTE);
      }

      connectedCallback() {
        connectCustomElement(this);
      }

      disconnectedCallback() {
        var state = STATE.get(this);
        if (state && state.observer) {
          /* 넘겨받은 창이 그린 직후 떼면 아직 도착하지 않은 교체 기록을 여기서 본다. */
          if (state.observer.takeRecords && !activeState(this, state.observer.takeRecords())) { return; }
          // 감시를 끈 동안에 바뀐 획은 다음 편집에서 재사용하지 않는다.
          state.treeEdited = true;
          state.observer.disconnect();
          state.observer = undefined;
        }
        if (state && state.borrowed && !this.isConnected) { expireBorrowedSheets(this, state); }
      }

      /* The first render reads every attribute, so callbacks before it (the
       * upgrade replays one per attribute) are skipped, as are writes that
       * leave the option inputs as they were. A change while disconnected is
       * picked up on reconnect. */
      attributeChangedCallback(name, oldValue, newValue) {
        if (oldValue === newValue) {
          return;
        }
        var state = activeState(this);
        if (!state || !this.isConnected) {
          return;
        }
        if (optionsChanged(this, state)) {
          rerender(this, "attribute");
        }
      }
    };

    CUSTOM_ELEMENT_CLASS = FontKkuElement;
    /* define() upgrades every <font-kku> already in the document; batch
     * their first renders (see runRenderJobs). */
    DEFINE_BATCH = [];
    try {
      customElements.define("font-kku", FontKkuElement);
    } finally {
      var batch = DEFINE_BATCH;
      DEFINE_BATCH = null;
      renderEach(batch.filter(function (host) {
        return !STATE.has(host);
      }), "connect");
    }
  }

  function bootstrap(root) {
    outsideJamoProgram();
    if (typeof document === "undefined") {
      return [];
    }
    var failures = [];
    tryStep(define, failures);
    watchStylesheets(document);
    var hosts = tryStep(function () { return upgradeAll(root || document); }, failures);
    throwFailures(failures);
    return hosts;
  }

  function shouldAutoBootstrap() {
    return pageConfig("bootstrap") !== false;
  }

  // ── Text Mode Renderer ──────────────────────────────────────


  /* ── §24 평문 모드 ── 터미널 두 줄 격자(renderText) — 생성 표 display-width, 전각 폭, 호환 자모 */
  var JAMO_TO_COMPAT = {
    "\u1100": "\u3131", "\u1101": "\u3132", "\u1102": "\u3134", "\u1103": "\u3137", "\u1104": "\u3138",
    "\u1105": "\u3139", "\u1106": "\u3141", "\u1107": "\u3142", "\u1108": "\u3143", "\u1109": "\u3145",
    "\u110A": "\u3146", "\u110B": "\u3147", "\u110C": "\u3148", "\u110D": "\u3149", "\u110E": "\u314A",
    "\u110F": "\u314B", "\u1110": "\u314C", "\u1111": "\u314D", "\u1112": "\u314E",
    "\u1161": "\u314F", "\u1162": "\u3150", "\u1163": "\u3151", "\u1164": "\u3152", "\u1165": "\u3153",
    "\u1166": "\u3154", "\u1167": "\u3155", "\u1168": "\u3156", "\u1169": "\u3157", "\u116A": "\u3158",
    "\u116B": "\u3159", "\u116C": "\u315A", "\u116D": "\u315B", "\u116E": "\u315C", "\u116F": "\u315D",
    "\u1170": "\u315E", "\u1171": "\u315F", "\u1172": "\u3160", "\u1173": "\u3161", "\u1174": "\u3162",
    "\u1175": "\u3163",
    "\u11A8": "\u3131", "\u11A9": "\u3132", "\u11AA": "\u3133", "\u11AB": "\u3134", "\u11AC": "\u3135",
    "\u11AD": "\u3136", "\u11AE": "\u3137", "\u11AF": "\u3139", "\u11B0": "\u313A", "\u11B1": "\u313B",
    "\u11B2": "\u313C", "\u11B3": "\u313D", "\u11B4": "\u313E", "\u11B5": "\u313F", "\u11B6": "\u3140",
    "\u11B7": "\u3141", "\u11B8": "\u3142", "\u11B9": "\u3144", "\u11BA": "\u3145", "\u11BB": "\u3146",
    "\u11BC": "\u3147", "\u11BD": "\u3148", "\u11BE": "\u314A", "\u11BF": "\u314B", "\u11C0": "\u314C",
    "\u11C1": "\u314D", "\u11C2": "\u314E"
  };

  var FW_SP = "\u3000";

  /* BEGIN GENERATED display-width: scripts/generate_sidecar_tables.js mirrors
   * spec/tables.json width, classification and cut ranges here. Do not edit by hand. */
  var DISPLAY_WIDE_RANGES = [
    "1100-115F 231A-231B 2329-232A 23E9-23EC 23F0 23F3 25FD-25FE 2614-2615",
    "2630-2637 2648-2653 267F 268A-268F 2693 26A1 26AA-26AB 26BD-26BE",
    "26C4-26C5 26CE 26D4 26EA 26F2-26F3 26F5 26FA 26FD",
    "2705 270A-270B 2728 274C 274E 2753-2755 2757 2795-2797",
    "27B0 27BF 2B1B-2B1C 2B50 2B55 2E80-2E99 2E9B-2EF3 2F00-2FD5",
    "2FF0-3029 302E-303E 3041-3096 309B-30FF 3105-312F 3131-318E 3190-31E5 31EF-321E",
    "3220-3247 3250-A48C A490-A4C6 A960-A97C AC00-D7A3 F900-FAFF FE10-FE19 FE30-FE52",
    "FE54-FE66 FE68-FE6B FF01-FF60 FFE0-FFE6 16FE0-16FE3 16FF0-16FF6 17000-18CD5 18CFF-18D1E",
    "18D80-18DF2 1AFF0-1AFF3 1AFF5-1AFFB 1AFFD-1AFFE 1B000-1B122 1B132 1B150-1B152 1B155",
    "1B164-1B167 1B170-1B2FB 1D300-1D356 1D360-1D376 1F004 1F0CF 1F18E 1F191-1F19A",
    "1F200-1F202 1F210-1F23B 1F240-1F248 1F250-1F251 1F260-1F265 1F300-1F320 1F32D-1F335 1F337-1F37C",
    "1F37E-1F393 1F3A0-1F3CA 1F3CF-1F3D3 1F3E0-1F3F0 1F3F4 1F3F8-1F43E 1F440 1F442-1F4FC",
    "1F4FF-1F53D 1F54B-1F54E 1F550-1F567 1F57A 1F595-1F596 1F5A4 1F5FB-1F64F 1F680-1F6C5",
    "1F6CC 1F6D0-1F6D2 1F6D5-1F6D8 1F6DC-1F6DF 1F6EB-1F6EC 1F6F4-1F6FC 1F7E0-1F7EB 1F7F0",
    "1F90C-1F93A 1F93C-1F945 1F947-1F9FF 1FA70-1FA7C 1FA80-1FA8A 1FA8E-1FAC6 1FAC8 1FACD-1FADC",
    "1FADF-1FAEA 1FAEF-1FAF8 20000-2FFFD 30000-3FFFD"
  ].join(" ");
  var GLYPH_NUMBER_RANGES = [[48,57],[178,179],[185,185],[188,190],[1632,1641],[1776,1785],[1984,1993],[2406,2415],[2534,2543],[2548,2553],[2662,2671],[2790,2799],[2918,2927],[2930,2935],[3046,3058],[3174,3183],[3192,3198],[3302,3311],[3416,3422],[3430,3448],[3558,3567],[3664,3673],[3792,3801],[3872,3891],[4160,4169],[4240,4249],[4969,4988],[5870,5872],[6112,6121],[6128,6137],[6160,6169],[6470,6479],[6608,6618],[6784,6793],[6800,6809],[6992,7001],[7088,7097],[7232,7241],[7248,7257],[8304,8304],[8308,8313],[8320,8329],[8528,8578],[8581,8585],[9312,9371],[9450,9471],[10102,10131],[11517,11517],[12295,12295],[12321,12329],[12344,12346],[12690,12693],[12832,12841],[12872,12879],[12881,12895],[12928,12937],[12977,12991],[42528,42537],[42726,42735],[43056,43061],[43216,43225],[43264,43273],[43472,43481],[43504,43513],[43600,43609],[44016,44025],[65296,65305],[65799,65843],[65856,65912],[65930,65931],[66273,66299],[66336,66339],[66369,66369],[66378,66378],[66513,66517],[66720,66729],[67672,67679],[67705,67711],[67751,67759],[67835,67839],[67862,67867],[68028,68029],[68032,68047],[68050,68095],[68160,68168],[68221,68222],[68253,68255],[68331,68335],[68440,68447],[68472,68479],[68521,68527],[68858,68863],[68912,68921],[68928,68937],[69216,69246],[69405,69414],[69457,69460],[69573,69579],[69714,69743],[69872,69881],[69942,69951],[70096,70105],[70113,70132],[70384,70393],[70736,70745],[70864,70873],[71248,71257],[71360,71369],[71376,71395],[71472,71483],[71904,71922],[72016,72025],[72688,72697],[72784,72812],[73040,73049],[73120,73129],[73184,73193],[73552,73561],[73664,73684],[74752,74862],[90416,90425],[92768,92777],[92864,92873],[93008,93017],[93019,93025],[93552,93561],[93824,93846],[94196,94198],[118000,118009],[119488,119507],[119520,119539],[119648,119672],[120782,120831],[123200,123209],[123632,123641],[124144,124153],[124401,124410],[125127,125135],[125264,125273],[126065,126123],[126125,126127],[126129,126132],[126209,126253],[126255,126269],[127232,127244],[130032,130041]];
  var GLYPH_PUNCTUATION_RANGES = [[33,35],[37,42],[44,47],[58,59],[63,64],[91,93],[95,95],[123,123],[125,125],[161,161],[167,167],[171,171],[182,183],[187,187],[191,191],[894,894],[903,903],[1370,1375],[1417,1418],[1470,1470],[1472,1472],[1475,1475],[1478,1478],[1523,1524],[1545,1546],[1548,1549],[1563,1563],[1565,1567],[1642,1645],[1748,1748],[1792,1805],[2039,2041],[2096,2110],[2142,2142],[2404,2405],[2416,2416],[2557,2557],[2678,2678],[2800,2800],[3191,3191],[3204,3204],[3572,3572],[3663,3663],[3674,3675],[3844,3858],[3860,3860],[3898,3901],[3973,3973],[4048,4052],[4057,4058],[4170,4175],[4347,4347],[4960,4968],[5120,5120],[5742,5742],[5787,5788],[5867,5869],[5941,5942],[6100,6102],[6104,6106],[6144,6154],[6468,6469],[6686,6687],[6816,6822],[6824,6829],[6990,6991],[7002,7008],[7037,7039],[7164,7167],[7227,7231],[7294,7295],[7360,7367],[7379,7379],[8208,8231],[8240,8259],[8261,8273],[8275,8286],[8317,8318],[8333,8334],[8968,8971],[9001,9002],[10088,10101],[10181,10182],[10214,10223],[10627,10648],[10712,10715],[10748,10749],[11513,11516],[11518,11519],[11632,11632],[11776,11822],[11824,11855],[11858,11869],[12289,12291],[12296,12305],[12308,12319],[12336,12336],[12349,12349],[12448,12448],[12539,12539],[42238,42239],[42509,42511],[42611,42611],[42622,42622],[42738,42743],[43124,43127],[43214,43215],[43256,43258],[43260,43260],[43310,43311],[43359,43359],[43457,43469],[43486,43487],[43612,43615],[43742,43743],[43760,43761],[44011,44011],[64830,64831],[65040,65049],[65072,65106],[65108,65121],[65123,65123],[65128,65128],[65130,65131],[65281,65283],[65285,65290],[65292,65295],[65306,65307],[65311,65312],[65339,65341],[65343,65343],[65371,65371],[65373,65373],[65375,65381],[65792,65794],[66463,66463],[66512,66512],[66927,66927],[67671,67671],[67871,67871],[67903,67903],[68176,68184],[68223,68223],[68336,68342],[68409,68415],[68505,68508],[68974,68974],[69293,69293],[69328,69328],[69461,69465],[69510,69513],[69703,69709],[69819,69820],[69822,69825],[69952,69955],[70004,70005],[70085,70088],[70093,70093],[70107,70107],[70109,70111],[70200,70205],[70313,70313],[70612,70613],[70615,70616],[70731,70735],[70746,70747],[70749,70749],[70854,70854],[71105,71127],[71233,71235],[71264,71276],[71353,71353],[71484,71486],[71739,71739],[72004,72006],[72162,72162],[72255,72262],[72346,72348],[72350,72354],[72448,72457],[72673,72673],[72769,72773],[72816,72817],[73463,73464],[73539,73551],[73727,73727],[74864,74868],[77809,77810],[92782,92783],[92917,92917],[92983,92987],[92996,92996],[93549,93551],[93847,93850],[94178,94178],[113823,113823],[121479,121483],[124415,124415],[125278,125279]];
  var CUT_L = /[\u{1100}-\u{115f}\u{a960}-\u{a97c}]/u;
  var CUT_V = /[\u{1160}-\u{11a7}\u{d7b0}-\u{d7c6}\u{16d63}\u{16d67}-\u{16d6a}]/u;
  var CUT_T = /[\u{11a8}-\u{11ff}\u{d7cb}-\u{d7fb}]/u;
  var CUT_PREPEND = /[\u{600}-\u{605}\u{6dd}\u{70f}\u{890}-\u{891}\u{8e2}\u{d4e}\u{110bd}\u{110cd}\u{111c2}-\u{111c3}\u{113d1}\u{1193f}\u{11941}\u{11a84}-\u{11a89}\u{11d46}\u{11f02}]/u;
  var CUT_LINKER = /[\u{94d}\u{9cd}\u{acd}\u{b4d}\u{c4d}\u{d4d}\u{1039}\u{17d2}\u{1a60}\u{1b44}\u{1bab}\u{a9c0}\u{aaf6}\u{10a3f}\u{11133}\u{113d0}\u{1193e}\u{11a47}\u{11a99}\u{11f42}]/u;
  var CUT_CONSONANT = /[\u{915}-\u{939}\u{958}-\u{95f}\u{978}-\u{97f}\u{995}-\u{9a8}\u{9aa}-\u{9b0}\u{9b2}\u{9b6}-\u{9b9}\u{9dc}-\u{9dd}\u{9df}\u{9f0}-\u{9f1}\u{a95}-\u{aa8}\u{aaa}-\u{ab0}\u{ab2}-\u{ab3}\u{ab5}-\u{ab9}\u{af9}\u{b15}-\u{b28}\u{b2a}-\u{b30}\u{b32}-\u{b33}\u{b35}-\u{b39}\u{b5c}-\u{b5d}\u{b5f}\u{b71}\u{c15}-\u{c28}\u{c2a}-\u{c39}\u{c58}-\u{c5a}\u{d15}-\u{d3a}\u{1000}-\u{102a}\u{103f}\u{1050}-\u{1055}\u{105a}-\u{105d}\u{1061}\u{1065}-\u{1066}\u{106e}-\u{1070}\u{1075}-\u{1081}\u{108e}\u{1780}-\u{17b3}\u{1a20}-\u{1a54}\u{1b0b}-\u{1b0c}\u{1b13}-\u{1b33}\u{1b45}-\u{1b4c}\u{1b83}-\u{1ba0}\u{1bae}-\u{1baf}\u{1bbb}-\u{1bbd}\u{a989}-\u{a98b}\u{a98f}-\u{a9b2}\u{a9e0}-\u{a9e4}\u{a9e7}-\u{a9ef}\u{a9fa}-\u{a9fe}\u{aa60}-\u{aa6f}\u{aa71}-\u{aa73}\u{aa7a}\u{aa7e}-\u{aa7f}\u{aae0}-\u{aaea}\u{abc0}-\u{abda}\u{10a00}\u{10a10}-\u{10a13}\u{10a15}-\u{10a17}\u{10a19}-\u{10a35}\u{11103}-\u{11126}\u{11144}\u{11147}\u{11380}-\u{11389}\u{1138b}\u{1138e}\u{11390}-\u{113b5}\u{11900}-\u{11906}\u{11909}\u{1190c}-\u{11913}\u{11915}-\u{11916}\u{11918}-\u{1192f}\u{11a00}\u{11a0b}-\u{11a32}\u{11a50}\u{11a5c}-\u{11a83}\u{11f04}-\u{11f10}\u{11f12}-\u{11f33}]/u;
  /* END GENERATED display-width */

  /* Terminal column width (wcwidth convention, spec/tables.json
   * unicode.displayWidth): combining/format/control code points and the
   * conjoining Hangul jungseong/jongseong take no column, the wide table takes
   * two, everything else one. The zero-width classes come from the engine's
   * RegExp like the rest of the runtime's Unicode classification; East Asian
   * Width has no RegExp property, so the wide table is a generated mirror. */
  var ZERO_WIDTH_CHAR = /^[\p{Mn}\p{Me}\p{Cf}\p{Cc}]$/u;
  var emojiClusterBase;
  var displayWideRanges = null;

  /* Compiled on first use: a \p{Extended_Pictographic} literal would be a
   * parse error for the whole runtime on engines older than the property.
   * Those engines have no Intl.Segmenter either, so they never produce a
   * multi-code-point cluster and the emoji rule has nothing to decide. */
  function startsEmojiCluster(char) {
    if (emojiClusterBase === undefined) {
      try {
        emojiClusterBase = new RegExp("^[\\p{Extended_Pictographic}\\u{1F1E6}-\\u{1F1FF}]$", "u");
      } catch (error) {
        emojiClusterBase = null;
      }
    }
    return emojiClusterBase !== null && emojiClusterBase.test(char);
  }

  function isDisplayWide(code) {
    if (!displayWideRanges) {
      displayWideRanges = DISPLAY_WIDE_RANGES ? DISPLAY_WIDE_RANGES.split(" ").map(function (token) {
        var bounds = token.split("-");
        var first = parseInt(bounds[0], 16);
        return [first, bounds.length > 1 ? parseInt(bounds[1], 16) : first];
      }) : [];
    }
    var low = 0;
    var high = displayWideRanges.length - 1;
    while (low <= high) {
      var mid = (low + high) >> 1;
      if (code < displayWideRanges[mid][0]) {
        high = mid - 1;
      } else if (code > displayWideRanges[mid][1]) {
        low = mid + 1;
      } else {
        return true;
      }
    }
    return false;
  }

  function codePointColumns(char) {
    var code = char.codePointAt(0);
    if ((code !== 0xAD && ZERO_WIDTH_CHAR.test(char)) ||
        (code >= 0x1160 && code <= 0x11FF) || (code >= 0xD7B0 && code <= 0xD7FF)) {
      return 0;
    }
    return isDisplayWide(code) ? 2 : 1;
  }

  /* Columns one grapheme occupies: the sum of its code points, except that a
   * multi-code-point cluster led by an Extended_Pictographic or a Regional
   * Indicator (ZWJ sequence, modifier, flag, VS16, tag sequence) is one emoji
   * (two columns) unless U+FE0E asks for text presentation. */
  function graphemeColumns(text) {
    if (text.length === 1) { return codePointColumns(text); }
    var columns = 0;
    var first = true;
    for (var char of text) {
      if (first && char.length < text.length && startsEmojiCluster(char) && text.indexOf("\uFE0E") < 0) {
        return 2;
      }
      columns += codePointColumns(char);
      first = false;
    }
    return columns;
  }

  function toCompat(jamo) {
    return JAMO_TO_COMPAT[jamo] || jamo;
  }

  function toFullWidth(ch) {
    var code = ch.charCodeAt(0);
    if (code >= 0x21 && code <= 0x7E) {
      return String.fromCharCode(code + 0xFEE0) + ch.slice(1);
    }
    return ch;
  }

  function composePartialSyllable(choIndex, jungIndex) {
    return String.fromCharCode(HANGUL_BASE + choIndex * 21 * 28 + jungIndex * 28);
  }

  /* A non-Hangul cell spans as many fullwidth (two-column) cells as its
   * grapheme needs, at least one. An odd width is padded with ASCII spaces on
   * the top row, so both rows of every cell have the same column width. */
  function renderPlainGlyphTextMode(source) {
    var top = toFullWidth(source);
    /* ASCII 한 글자를 전각으로 바꾸면 두 열이다. 결합 부호가 이어지면 묶음 전체를 잰다. */
    if (top !== source && top.length === 1) {
      return { top: top, bottom: FW_SP };
    }
    var columns = graphemeColumns(top);
    var cells = Math.max(1, Math.ceil(columns / 2));
    return {
      top: top + " ".repeat(cells * 2 - columns),
      bottom: FW_SP.repeat(cells)
    };
  }

  /* 장식과 획이 없는 평문에서 첫소리와 가운뎃소리의 조합은 399개, 받침은 없음까지 28개다.
   * 한글 표에서 쓴 것만 만든다. 윗줄은 가로모음에 받침이 붙을 때만 합친 글자로 바뀐다. */
  var TEXT_ROW_BLOCK = 2048;
  var TEXT_HEADS = [];
  var TEXT_CODAS = [];

  function textHead(index) {
    var first = Math.floor(index / 21);
    var vowel = index % 21;
    var cho = toCompat(HANGUL_TABLES.choseong[first]);
    var jung = HANGUL_TABLES.jungseong[vowel];
    var split = HANGUL_TABLES.splitJungseong[jung];
    var top = cho;
    var bottom = "";
    var joined = "";
    if (split) {
      var base = HANGUL_TABLES.jungseong.indexOf(split.parts[0]);
      top = composePartialSyllable(first, base) + toCompat(split.parts[1]);
    } else if (HANGUL_TABLES.bottomJungseong[jung]) {
      bottom = toCompat(jung);
      joined = composePartialSyllable(first, vowel);
    } else {
      top += toCompat(jung);
    }
    return { top: top, bottom: bottom, joined: joined };
  }

  function textCoda(index) {
    var jong = HANGUL_TABLES.jongseong[index];
    var pair = HANGUL_TABLES.doubleJongseong[jong];
    var value = pair ? toCompat(pair.parts[0]) + toCompat(pair.parts[1]) : index ? toCompat(jong) : FW_SP;
    return { value: value, wide: pair ? value : FW_SP + value, pair: !!pair };
  }

  function appendTextGlyph(top, bottom, source) {
    var syllable = source.length === 1 ? source.charCodeAt(0) - HANGUL_BASE : -1;
    if (syllable < 0 || syllable > HANGUL_END - HANGUL_BASE) {
      var plain = renderPlainGlyphTextMode(source);
      top.push(plain.top);
      bottom.push(plain.bottom);
      return;
    }
    var index = Math.floor(syllable / 28);
    var coda = syllable % 28;
    var head = TEXT_HEADS[index] || (TEXT_HEADS[index] = textHead(index));
    var tail = TEXT_CODAS[coda] || (TEXT_CODAS[coda] = textCoda(coda));
    if (head.joined && coda) {
      top.push(tail.pair ? head.joined + FW_SP : head.joined);
      bottom.push(tail.value);
    } else {
      top.push(head.top);
      bottom.push(head.bottom || tail.wide);
    }
  }

  function renderTextRows(lines, segmenter) {
    var rows = [];
    lines.forEach(function (line) {
      var top = [];
      var bottom = [];
      var topBlocks, bottomBlocks;
      var spaces = 0;
      var hasGlyph = false;
      function gap(count) {
        var blank = FW_SP.repeat(count);
        top.push(blank);
        bottom.push(blank);
      }
      function add(source) {
        if (isInlineSpace(source)) { spaces += 1; return; }
        if (spaces) { gap(spaces); spaces = 0; }
        else if (hasGlyph) { top.push(FW_SP); bottom.push(FW_SP); }
        appendTextGlyph(top, bottom, source);
        hasGlyph = true;
        /* 긴 한 줄의 글자와 간격을 모두 별도 항목으로 붙들지 않도록 중간에 합친다.
         * 다음 묶음과의 간격과 분절기 상태는 그대로 이어 간다. */
        if (top.length >= TEXT_ROW_BLOCK) {
          if (!topBlocks) { topBlocks = []; bottomBlocks = []; }
          topBlocks.push(top.join(""));
          bottomBlocks.push(bottom.join(""));
          top.length = bottom.length = 0;
        }
      }
      if (typeof line === "string") {
        eachGrapheme(line, segmenter, add);
      } else {
        line.children.forEach(function (child) {
          if (child.type === "space") { spaces += child.count; }
          else { child.children.forEach(function (glyph) { add(glyph.source); }); }
        });
      }
      if (spaces) { gap(spaces); }
      if (topBlocks) {
        topBlocks.push(top.join(""));
        bottomBlocks.push(bottom.join(""));
        rows.push(topBlocks.join(""), bottomBlocks.join(""));
      } else {
        rows.push(top.join(""), bottom.join(""));
      }
    });
    return rows;
  }

  function renderText(text) {
    var record = textRecord(text, undefined, "rows");
    /* 캐시에 남는 두 줄은 호출자가 고칠 수 있는 배열과 분리한다. */
    if (record.rows) {
      return record.chars > MODEL_CACHE_ENTRY_MAX_CHARS ? record.rows : record.rows.slice();
    }
    var output = renderTextRows(record.model.lines);
    if (record.repeated) { record.rows = output.slice(); }
    return output;
  }

  // ── Seed helpers ───────────────────────────────────────────


  /* ── §25 씨앗(ADR-016) ── hashSeed, 자모 씨앗(applyJamoSeeds·prepareJamoSeeds) */
  function hashSeed(value) {
    var str = String(value == null ? "" : value);
    var h = 2166136261;
    for (var i = 0; i < str.length; i += 1) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return ((h >>> 0) % 1000000) / 1000000;
  }

  var GLYPH_SEEDS = new WeakMap();

  function jamoSeedValue(jamo, role, index, salt, seed, hash) {
    return hash(jamo + "|" + role + "|" + index + "|" + salt + (seed ? "|" + seed : ""));
  }

  function prepareJamoSeeds(root, options, seed) {
    var opts = options || {};
    var hash = typeof opts.hash === "function" ? opts.hash : hashSeed;
    var salt = opts.salt == null ? "" : String(opts.salt);
    Array.prototype.forEach.call(root.querySelectorAll("[data-jamo]"), function (node, index) {
      var value = jamoSeedValue(node.dataset.jamo, node.dataset.jamoRole || "", index, salt, seed, hash);
      GLYPH_SEEDS.set(node, value);
      node.style.setProperty(opts.property || "--fy-jamo-seed", String(value));
    });
  }

  /* The resolved seed of the host a jamo node belongs to ("" without one). */
  function hostSeedOf(node, target) {
    var host = typeof node.closest === "function" ? node.closest('[data-fy-upgraded="true"]') : null;
    if (!host && isElementNode(target) && target.dataset && target.dataset.fyUpgraded === "true") {
      host = target;
    }
    return host && host.dataset.fySeed !== undefined ? host.dataset.fySeed : "";
  }

  /* Per-jamo seed: hash of jamo | role | index | salt, plus "| host seed"
   * when the host has a resolved seed. Hosts with different seeds therefore
   * get different jamo seeds; a host without a seed keeps the historical
   * key, so its values are unchanged. */
  function applyJamoSeeds(target, options) {
    outsideJamoProgram();
    var type = target && target.nodeType;
    if (!(type === 1 || type === 9 || type === 11) || typeof target.querySelectorAll !== "function") {
      return 0;
    }
    var opts = options || {};
    var property = opts.property || "--fy-jamo-seed";
    var hashFn = typeof opts.hash === "function" ? opts.hash : hashSeed;
    var saltRaw = opts.salt == null ? "" : String(opts.salt);
    var nodes = target.querySelectorAll("[data-jamo]");
    Array.prototype.forEach.call(nodes, function (node, index) {
      var seed = hostSeedOf(node, target);
      var value = jamoSeedValue(node.dataset.jamo, node.dataset.jamoRole || "", index, saltRaw, seed, hashFn);
      GLYPH_SEEDS.set(node, value);
      node.style.setProperty(property, String(value));
    });
    var hosts = [];
    Array.prototype.forEach.call(nodes, function (node) {
      var host = typeof node.closest === "function" ? node.closest('[data-fy-upgraded="true"]') : null;
      if (host && hosts.indexOf(host) < 0) { hosts.push(host); }
    });
    var failures = [];
    runFits("seeds", hosts, failures);
    throwFailures(failures);
    return nodes.length;
  }

  // ── Vector jamo (ADR-013) ──────────────────────────────────


  /* ── §26 벡터 자소·칸 계약 그림 세트(ADR-013·024) ── 생성 표 hoek, 획 깊이(ADR-018), registerJamo(경로 문법 검사), vectorCell, paintVectorJamo */
  /* A jamo set draws each jamo as an inline SVG instead of a sheet cell. It is
   * registered in code (FontKku.registerJamo, or a module pushed onto
   * globalThis.FontKkuJamo before the runtime loads) and picked per host with
   * jamo-set="<name>" (data-jamo-set on a decorator). It works on fonts with a
   * sprite layout: the font's CSS still places every node and chooses its
   * --fy-sprite-row; the set supplies the drawing of each cell "r<row>-<jamo>"
   * in a 0–100 cell. Shapes are path data or ellipses, built with
   * createElementNS — a set never injects markup. */
  /* BEGIN GENERATED hoek: scripts/build_jamo_svg.js --write from spec/strokes.json (ADR-018).
   * 자모마다 획순대로 "종류 들여온-글자 속한-자모 역할"을 쉼표로 잇는다. */
  var HOEK_TABLE = {
    "ㄱ": "hv ㄱ ㄱ base",
    "ㄲ": "hv ㄱ ㄱ base,hv ㄱ ㄱ base",
    "ㄳ": "hv ㄱ ㄱ base,lf ㅅ ㅅ base,rf ㅅ ㅅ base",
    "ㄴ": "vh ㄴ ㄴ base",
    "ㄵ": "vh ㄴ ㄴ base,h ㅈ ㅈ added,lf ㅅ ㅈ base,rf ㅅ ㅈ base",
    "ㄶ": "vh ㄴ ㄴ base,dot ㅎ ㅎ added,h ㆆ ㅎ added,ring ㅇ ㅎ base",
    "ㄷ": "h ㄷ ㄷ added,vh ㄴ ㄷ base",
    "ㄸ": "h ㄷ ㄷ added,vh ㄴ ㄷ base,h ㄷ ㄷ added,vh ㄴ ㄷ base",
    "ㄹ": "hv ㄹ ㄹ variant,h ㄹ ㄹ variant,vh ㄹ ㄹ variant",
    "ㄺ": "hv ㄹ ㄹ variant,h ㄹ ㄹ variant,vh ㄹ ㄹ variant,hv ㄱ ㄱ base",
    "ㄻ": "hv ㄹ ㄹ variant,h ㄹ ㄹ variant,vh ㄹ ㄹ variant,v ㅁ ㅁ base,hv ㅁ ㅁ base,h ㅁ ㅁ base",
    "ㄼ": "hv ㄹ ㄹ variant,h ㄹ ㄹ variant,vh ㄹ ㄹ variant,v ㅂ ㅂ added,v ㅂ ㅂ added,h ㅂ ㅂ added,h ㅂ ㅂ added",
    "ㄽ": "hv ㄹ ㄹ variant,h ㄹ ㄹ variant,vh ㄹ ㄹ variant,lf ㅅ ㅅ base,rf ㅅ ㅅ base",
    "ㄾ": "hv ㄹ ㄹ variant,h ㄹ ㄹ variant,vh ㄹ ㄹ variant,h ㄷ ㅌ added,h ㅌ ㅌ added,vh ㄴ ㅌ base",
    "ㄿ": "hv ㄹ ㄹ variant,h ㄹ ㄹ variant,vh ㄹ ㄹ variant,h ㅍ ㅍ added,v ㅍ ㅍ added,v ㅍ ㅍ added,h ㅍ ㅍ added",
    "ㅀ": "hv ㄹ ㄹ variant,h ㄹ ㄹ variant,vh ㄹ ㄹ variant,dot ㅎ ㅎ added,h ㆆ ㅎ added,ring ㅇ ㅎ base",
    "ㅁ": "v ㅁ ㅁ base,hv ㅁ ㅁ base,h ㅁ ㅁ base",
    "ㅂ": "v ㅂ ㅂ added,v ㅂ ㅂ added,h ㅂ ㅂ added,h ㅂ ㅂ added",
    "ㅃ": "v ㅂ ㅂ added,v ㅂ ㅂ added,h ㅂ ㅂ added,h ㅂ ㅂ added,v ㅂ ㅂ added,v ㅂ ㅂ added,h ㅂ ㅂ added,h ㅂ ㅂ added",
    "ㅄ": "v ㅂ ㅂ added,v ㅂ ㅂ added,h ㅂ ㅂ added,h ㅂ ㅂ added,lf ㅅ ㅅ base,rf ㅅ ㅅ base",
    "ㅅ": "lf ㅅ ㅅ base,rf ㅅ ㅅ base",
    "ㅆ": "lf ㅅ ㅅ base,rf ㅅ ㅅ base,lf ㅅ ㅅ base,rf ㅅ ㅅ base",
    "ㅇ": "ring ㅇ ㅇ base",
    "ㅈ": "h ㅈ ㅈ added,lf ㅅ ㅈ base,rf ㅅ ㅈ base",
    "ㅉ": "h ㅈ ㅈ added,lf ㅅ ㅈ base,rf ㅅ ㅈ base,h ㅈ ㅈ added,lf ㅅ ㅈ base,rf ㅅ ㅈ base",
    "ㅊ": "dot ㅊ ㅊ added,h ㅈ ㅊ added,lf ㅅ ㅊ base,rf ㅅ ㅊ base",
    "ㅋ": "hv ㄱ ㅋ base,h ㅋ ㅋ added",
    "ㅌ": "h ㄷ ㅌ added,h ㅌ ㅌ added,vh ㄴ ㅌ base",
    "ㅍ": "h ㅍ ㅍ added,v ㅍ ㅍ added,v ㅍ ㅍ added,h ㅍ ㅍ added",
    "ㅎ": "dot ㅎ ㅎ added,h ㆆ ㅎ added,ring ㅇ ㅎ base",
    "ㅏ": "v ㅣ ㅏ person,dot · ㅏ heaven",
    "ㅐ": "v ㅣ ㅏ person,dot · ㅏ heaven,v ㅣ ㅣ person",
    "ㅑ": "v ㅣ ㅑ person,dot · ㅑ heaven,dot · ㅑ heaven",
    "ㅒ": "v ㅣ ㅑ person,dot · ㅑ heaven,dot · ㅑ heaven,v ㅣ ㅣ person",
    "ㅓ": "dot · ㅓ heaven,v ㅣ ㅓ person",
    "ㅔ": "dot · ㅓ heaven,v ㅣ ㅓ person,v ㅣ ㅣ person",
    "ㅕ": "dot · ㅕ heaven,dot · ㅕ heaven,v ㅣ ㅕ person",
    "ㅖ": "dot · ㅕ heaven,dot · ㅕ heaven,v ㅣ ㅕ person,v ㅣ ㅣ person",
    "ㅗ": "dot · ㅗ heaven,h ㅡ ㅗ earth",
    "ㅘ": "dot · ㅗ heaven,h ㅡ ㅗ earth,v ㅣ ㅏ person,dot · ㅏ heaven",
    "ㅙ": "dot · ㅗ heaven,h ㅡ ㅗ earth,v ㅣ ㅏ person,dot · ㅏ heaven,v ㅣ ㅣ person",
    "ㅚ": "dot · ㅗ heaven,h ㅡ ㅗ earth,v ㅣ ㅣ person",
    "ㅛ": "dot · ㅛ heaven,dot · ㅛ heaven,h ㅡ ㅛ earth",
    "ㅜ": "h ㅡ ㅜ earth,dot · ㅜ heaven",
    "ㅝ": "h ㅡ ㅜ earth,dot · ㅜ heaven,dot · ㅓ heaven,v ㅣ ㅓ person",
    "ㅞ": "h ㅡ ㅜ earth,dot · ㅜ heaven,dot · ㅓ heaven,v ㅣ ㅓ person,v ㅣ ㅣ person",
    "ㅟ": "h ㅡ ㅜ earth,dot · ㅜ heaven,v ㅣ ㅣ person",
    "ㅠ": "h ㅡ ㅠ earth,dot · ㅠ heaven,dot · ㅠ heaven",
    "ㅡ": "h ㅡ ㅡ earth",
    "ㅢ": "h ㅡ ㅡ earth,v ㅣ ㅣ person",
    "ㅣ": "v ㅣ ㅣ person"
  };
  /* END GENERATED hoek */

  /* Stroke depth (ADR-018): "jamo" (default) keeps a jamo whole; "stroke"
   * names every stroke of a vector jamo — part="hoek" with its order
   * (data-hoek, --fy-hoek-index within the jamo, --fy-hoek-order across the
   * host in reading order) and, for sets drawn in the stroke order of
   * spec/strokes.json (option hoek: true), its kind, source letter, owning
   * jamo and role. Device fonts and sheets cannot split a jamo, so they keep
   * "jamo" and report it. */
  var STROKE_DEPTHS = { jamo: true, stroke: true };
  var HOEK_ROWS = Object.create(null);

  function normalizeStrokeDepth(value) {
    if (isBlank(value)) {
      return null;
    }
    var depth = String(value).trim().toLowerCase();
    return STROKE_DEPTHS[depth] ? depth : null;
  }

  function hoekRow(jamo) {
    if (!HOEK_ROWS[jamo] && HOEK_TABLE[jamo]) {
      HOEK_ROWS[jamo] = HOEK_TABLE[jamo].split(",").map(function (stroke) {
        return stroke.split(" ");
      });
    }
    return HOEK_ROWS[jamo] || null;
  }

  var JAMO_SETS = Object.create(null);
  var jamoSetSerial = 0;

  /* 등록 차례는 모든 세트에서 함께 오른다. 참조한 세트 중 어느 하나를 바꿔도 최댓값이 달라져
   * 재연결 때 알아볼 수 있다. 이전 그림이나 SVG 틀을 바탕 요소마다 보관할 필요가 없다. */
  function jamoSetRevision(options) {
    if (!options.fontMeta || !options.fontMeta.designRevision) {
      var direct = options.jamoSet && JAMO_SETS[options.jamoSet];
      return direct ? direct.serial : 0;
    }
    return jamoDependencies(options, true).reduce(function (latest, name) {
      var set = JAMO_SETS[name];
      return set ? Math.max(latest, set.serial) : latest;
    }, 0);
  }
  var JAMO_SET_NAME = /^[a-z0-9][a-z0-9-]*$/;
  var JAMO_CELL_KEY = /^r([0-9])-([\u3131-\u318e])$/;
  /* 칸 계약(ADR-024): 호환 자모(문맥 변형 @cho·@bar·@jong·@solo — @solo는 낱자) 또는 원소 그림 @line·@dot·@ring */
  var JAMO_BOX_KEY = /^(?:[\u3131-\u318e](?:@(?:cho|bar|jong|solo))?|@(?:line|dot|ring))$/;
  var JAMO_PATH_DATA = /^[MmLlHhVvCcSsQqTtAaZz0-9eE.,\s+-]+$/;
  var VECTOR_CAPS = { butt: true, round: true, square: true };
  var VECTOR_JOINS = { miter: true, round: true, bevel: true };
  var SVG_NS = "http://www.w3.org/2000/svg";
  var DEFAULT_VECTOR_STROKE = 7.2;

  function normalizeJamoSetName(value) {
    if (isBlank(value)) {
      return null;
    }
    var name = String(value).trim().toLowerCase();
    return JAMO_SET_NAME.test(name) ? name : null;
  }

  /* 경로 문법 — 브라우저가 <path d>를 읽는 규칙(SVG 2 경로 문법, Chromium 파서의 쉼표 처리): M/m으로 시작하고, 명령마다 인자 수
   * (M·L·T 2, H·V 1, S·Q 4, C 6, A 7 — 호 깃발 둘은 0/1 한 글자, Z 0)의 묶음이 하나 이상 온다. 명령 없이 이어진 묶음은 앞 명령을
   * 되풀이한다(M 뒤는 L). 숫자 뒤에만 쉼표 하나. 틀린 경로를 등록하면 그릴 때 콘솔 오류가 나고 그 자모가 빈다 — 등록에서 막는다 */
  var PATH_ARITY = { m: 2, l: 2, t: 2, h: 1, v: 1, s: 4, q: 4, c: 6, a: 7, z: 0 };
  var PATH_NUMBER = /^[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?/;
  var PATH_SPACE = /[ \t\n\r\f]/;

  function pathDataProblem(d) {
    var at = 0;
    var command = "";
    function spaces() {
      while (at < d.length && PATH_SPACE.test(d.charAt(at))) {
        at += 1;
      }
    }
    function separator() {
      spaces();
      if (d.charAt(at) === ",") {
        at += 1;
        spaces();
      }
    }
    function group(name) {
      for (var index = 0; index < PATH_ARITY[name]; index += 1) {
        if (name === "a" && (index === 3 || index === 4)) {
          if (d.charAt(at) !== "0" && d.charAt(at) !== "1") {
            return false;
          }
          at += 1;
        } else {
          var match = PATH_NUMBER.exec(d.slice(at));
          if (!match) {
            return false;
          }
          at += match[0].length;
        }
        separator();
      }
      return true;
    }
    spaces();
    if (!/^[Mm]$/.test(d.charAt(at))) {
      return "it must start with M or m";
    }
    while (at < d.length) {
      var char = d.charAt(at);
      var name = char.toLowerCase();
      if (/[A-Za-z]/.test(char)) {
        if (!Object.prototype.hasOwnProperty.call(PATH_ARITY, name)) {
          return "\"" + char + "\" is not a path command at " + at;
        }
        command = char;
        at += 1;
        spaces();
        if (name !== "z" && !group(name)) {
          return "\"" + char + "\" needs " + PATH_ARITY[name] + (name === "a" ? " values (flags 0 or 1)" : " numbers") +
            " at " + at;
        }
      } else {
        var repeat = command.toLowerCase();
        if (!repeat || repeat === "z") {
          return "a number without a command at " + at;
        }
        if (!group(repeat === "m" ? "l" : repeat)) {
          return "an incomplete \"" + command + "\" at " + at;
        }
      }
    }
    return null;
  }

  function normalizeJamoShape(shape, where) {
    var item = typeof shape === "string" ? { d: shape } : shape;
    if (!item || typeof item !== "object") {
      throw new TypeError("font-kku: " + where + " must be path data or { d } / { ellipse }");
    }
    var fill = item.fill === true;
    if (typeof item.d === "string") {
      var d = item.d.trim();
      if (!d || !JAMO_PATH_DATA.test(d)) {
        throw new TypeError("font-kku: " + where + " path data may only hold SVG path commands and numbers");
      }
      var problem = pathDataProblem(d);
      if (problem) {
        throw new TypeError("font-kku: " + where + " path data is not valid SVG path syntax — " + problem +
          " (" + JSON.stringify(d.length > 40 ? d.slice(0, 40) + "…" : d) + ")");
      }
      return { type: "path", d: d, fill: fill };
    }
    if (Array.isArray(item.ellipse) && item.ellipse.length === 4) {
      var values = item.ellipse.map(Number);
      if (!values.every(function (value) { return isFinite(value); }) || values[2] < 0 || values[3] < 0) {
        throw new TypeError("font-kku: " + where + " ellipse is [cx, cy, rx, ry] with finite numbers");
      }
      return { type: "ellipse", values: values, fill: fill };
    }
    throw new TypeError("font-kku: " + where + " must be path data or { d } / { ellipse: [cx, cy, rx, ry] }");
  }

  /* ── S5 동적 SVG 생성기 브리지 & 재진입 가드 ── */
  var drawingJamo = false;
  var DYNAMIC_PROGRAMS = typeof WeakMap === "function" ? new WeakMap() : null;
  var DYNAMIC_SOURCES = typeof WeakMap === "function" ? new WeakMap() : null;
  /* 떨어져 있는 동안 연결(함수·매개변수)이 바뀐 바탕 요소 */
  var DYNAMIC_STALE = typeof WeakSet === "function" ? new WeakSet() : null;

  function outsideJamoProgram() {
    if (drawingJamo) {
      var err = new Error("font-kku: cannot mutate runtime state while a dynamic jamo generator is running");
      err.code = "DYNAMIC_REENTRANT";
      throw err;
    }
  }

  function dynamicHostStatus(host) {
    if (!host || host.isConnected === false) {
      return "disconnected";
    }
    var state = STATE.get(host);
    if (!state) {
      return "active";
    }
    var meta = state.options.fontMeta;
    if (!meta) {
      return "unsupported";
    }
    if (meta.design && appliedDesign(meta)) {
      return "design";
    }
    if (state.options.jamoSet) {
      return "jamo-set";
    }
    if (meta.face === "device") {
      return "device";
    }
    return meta.face === "element" && meta.material === "system" && meta.inkBoxes === "standard" ? "active" : "unsupported";
  }

  function dynamicSourceStatus(host, generatorId, revision) {
    if (!host || host.isConnected === false) {
      return "disconnected";
    }
    var state = STATE.get(host);
    var meta = state && state.options ? state.options.fontMeta : null;
    var design = meta ? appliedDesign(meta) : null;
    if (!design || !design.isMixed) {
      return "unused";
    }
    var matched = Object.keys(design.sources).filter(function (key) {
      var src = design.sources[key];
      return src && src.kind === "generator" && src.generatorId === generatorId;
    });
    if (!matched.length) {
      return "unused";
    }
    return matched.some(function (key) { return design.sources[key].revision === revision; }) ? "active" : "version-mismatch";
  }

  /* 연결을 바꾼 바탕 요소를 다시 그린다. 떨어져 있으면 표시만 해 두고 다시 붙을 때 그린다(reconcileHostStyle) — 스타일이 그대로라
   * 표시가 없으면 이전 그림이 남는다. 아직 그린 적 없는 꾸밈(class="font-kku")은 연결할 때 처음 그린다: <font-kku>와 달리
   * 붙는 때를 알려 주는 것이 없다 */
  function redrawBoundHost(host, bound) {
    var drawn = STATE.has(host);
    var own = isOwnCustomElement(host);
    var decorator = !own && Boolean(host.classList) && host.classList.contains("font-kku");
    if (drawn && host.isConnected === false) {
      DYNAMIC_STALE.add(host);
      if (!own) { trackPending(host); }
    } else if (drawn || (bound && decorator)) {
      renderEach([host], "restyle", { keepSeed: true });
    }
  }

  function bindDynamicProgram(host, programOrNull) {
    outsideJamoProgram();
    if (!DYNAMIC_PROGRAMS || !host) {
      return;
    }
    if (typeof programOrNull === "function") {
      DYNAMIC_PROGRAMS.set(host, programOrNull);
    } else {
      DYNAMIC_PROGRAMS.delete(host);
    }
    redrawBoundHost(host, typeof programOrNull === "function");
  }

  function bindDynamicSource(host, generatorId, entryOrNull) {
    outsideJamoProgram();
    if (!DYNAMIC_SOURCES || !host || typeof generatorId !== "string") {
      return;
    }
    var map = DYNAMIC_SOURCES.get(host);
    if (entryOrNull) {
      if (!map) {
        map = new Map();
        DYNAMIC_SOURCES.set(host, map);
      }
      map.set(generatorId, entryOrNull);
    } else if (map) {
      map.delete(generatorId);
      if (!map.size) {
        DYNAMIC_SOURCES.delete(host);
      }
    }
    redrawBoundHost(host, Boolean(entryOrNull));
  }

  /* ── S6 자소판 칸 빌리기 시트 등록부 · 좌표 정규화 · 격리 셀 Blob ── */
  var SPRITE_SHEETS = Object.create(null);
  var spriteSheetSerial = 0;
  var SPRITE_SHEET_ID_RE = /^[a-z0-9][a-z0-9-]{0,63}$/;
  var BUILTIN_SPRITE_SHEETS = {
    dojang: { cols: 21, rows: 90, cellPx: 100, paint: "image", rendering: "auto", hasTexture: true },
    crayon: { cols: 21, rows: 90, cellPx: 100, paint: "mask", rendering: "auto", hasTexture: true },
    pixel: { cols: 21, rows: 90, cellPx: 100, paint: "image", rendering: "pixelated", hasTexture: false, vectorSet: "pixel" },
    chalk: { cols: 21, rows: 90, cellPx: 100, paint: "image", rendering: "auto", hasTexture: true },
    jasu: { cols: 21, rows: 90, cellPx: 100, paint: "image", rendering: "auto", hasTexture: true },
    pilgi: { cols: 21, rows: 90, cellPx: 100, paint: "mask", rendering: "auto", hasTexture: false },
    dunggeun: { cols: 21, rows: 90, cellPx: 100, paint: "mask", rendering: "auto", hasTexture: false },
    butgeul: { cols: 21, rows: 90, cellPx: 100, paint: "mask", rendering: "auto", hasTexture: false },
    "sprite-system": { cols: 21, rows: 6, cellPx: 100, paint: "image", rendering: "auto", hasTexture: false, vectorSet: "sprite-system" },
    "sprite-example": { cols: 21, rows: 2, cellPx: 100, paint: "image", rendering: "auto", hasTexture: false, vectorSet: "sprite-example" }
  };
  var BORROWED_SVG_SHEETS = new Map();
  var BORROWED_DECORATORS = new Set();

  function parseSpriteCellCoords(cellKey, dims) {
    var m = /^r(\d+)-([\u3131-\u318e])$/.exec(String(cellKey || ""));
    if (!m) { return null; }
    var row = parseInt(m[1], 10);
    var jamo = m[2];
    var rows = dims && dims.rows ? dims.rows : 6;
    var cols = dims && dims.cols ? dims.cols : 21;
    if (row < 0 || row >= rows) { return null; }
    var base = rows > 6 ? row % 6 : row;
    var resolved = resolveSpriteJamo(jamo);
    if (!resolved) { return null; }
    var col = -1;
    if ((base === 0 || base === 2 || base === 4) && resolved.kind === "consonant") { col = resolved.index; }
    else if ((base === 1 || base === 5) && resolved.kind === "vowel") { col = resolved.index; }
    else if (base === 3 && resolved.kind === "coda-cluster") { col = resolved.index; }
    return col >= 0 && col < cols ? { row: row, col: col } : null;
  }

  /* 칸을 놓고 고르는 규칙은 이 둘뿐이다. 제작 모듈(authoring/font-kku-sprite-borrow.js)이 실려 있어도 부르지 않는다 —
   * 작업실의 미리보기와 공개한 페이지가 같은 그림이어야 한다. */
  function computeBorrowedPlacement(slice, targetBox) {
    if (!slice || slice.boundsConfirmed !== true || !Array.isArray(slice.inkBox) || slice.inkBox.length !== 4) {
      return null;
    }
    var clamp100 = function (v) { return v < 0 ? 0 : v > 100 ? 100 : v; };
    var ink = slice.inkBox;
    var anchor = Array.isArray(slice.anchor) ? slice.anchor : [0.5, 0.5];
    var margin = Array.isArray(slice.margin) ? slice.margin : [0, 0, 0, 0];
    var fit = slice.fit || "preserve-aspect";
    var rotate = typeof slice.rotate === "number" && isFinite(slice.rotate) ? slice.rotate : 0;
    var sx0 = clamp100(ink[0] - margin[3]);
    var sy0 = clamp100(ink[1] - margin[0]);
    var sx1 = clamp100(ink[2] + margin[1]);
    var sy1 = clamp100(ink[3] + margin[2]);
    var sw = sx1 - sx0;
    var sh = sy1 - sy0;
    if (!(sw > 0 && sh > 0)) { return null; }
    var target = targetBox || [0, 0, 1, 1];
    var tw = target[2] - target[0];
    var th = target[3] - target[1];
    var ax = anchor[0];
    var ay = anchor[1];
    var px0, py0, pw, ph, par;
    if (fit === "allow-anisotropic") {
      px0 = target[0]; py0 = target[1]; pw = tw; ph = th; par = "none";
    } else {
      var u = Math.min(tw / sw, th / sh);
      pw = sw * u; ph = sh * u;
      px0 = target[0] + ax * (tw - pw);
      py0 = target[1] + ay * (th - ph);
      var xTok = ax <= 0.25 ? "xMin" : ax >= 0.75 ? "xMax" : "xMid";
      var yTok = ay <= 0.25 ? "YMin" : ay >= 0.75 ? "YMax" : "YMid";
      par = xTok + yTok + " meet";
    }
    return {
      fit: fit, rotate: rotate, anchor: [ax, ay], margin: margin.slice(),
      cropViewBox: [round4(sx0), round4(sy0), round4(sw), round4(sh)],
      cellUvClip: [round4(sx0 / 100), round4(sy0 / 100), round4(sx1 / 100), round4(sy1 / 100)],
      placedBox: [round4(px0), round4(py0), round4(px0 + pw), round4(py0 + ph)],
      transformOrigin: [round4(ax * 100), round4(ay * 100)],
      preserveAspectRatio: par
    };
  }

  function resolveProfileSpriteUrl(id, doc) {
    if (doc && typeof doc.querySelectorAll === "function") {
      var links = doc.querySelectorAll('link[rel="stylesheet"][href]');
      var suffix = "/profiles/" + id + ".css";
      for (var i = 0; i < links.length; i += 1) {
        var href = links[i].href || "";
        if (href.indexOf(suffix) >= 0) {
          try { return new URL("./" + id + ".svg", href).href; } catch (_e) {}
        }
      }
    }
    var base = AUTOLOAD.base || OWN_SCRIPT_SRC || coreCssHref();
    if (base) {
      try { return new URL("profiles/" + id + ".svg", base).href; } catch (_e2) {}
    }
    return "profiles/" + id + ".svg";
  }

  function resolveSpriteSheetMeta(source, env) {
    var id = source && source.sheet;
    if (!id) { return null; }
    if (env && env.sheets && own(env.sheets, id)) {
      return env.sheets[id];
    }
    if (own(SPRITE_SHEETS, id)) {
      return SPRITE_SHEETS[id];
    }
    if (source.sheetType === "vector-set" && JAMO_SETS[id]) {
      return {
        id: id,
        sheetType: "vector-set",
        grid: { cols: 21, rows: 6 },
        cols: 21,
        rows: 6,
        cellPx: 100,
        paint: "vector",
        rendering: "auto",
        vectorSet: id
      };
    }
    if ((source.sheetType === "profile" || !source.sheetType) && own(BUILTIN_SPRITE_SHEETS, id)) {
      var spec = BUILTIN_SPRITE_SHEETS[id];
      var doc = env && env.host ? env.host.ownerDocument : (typeof document !== "undefined" ? document : null);
      return {
        id: id,
        sheetType: "profile",
        url: resolveProfileSpriteUrl(id, doc),
        grid: { cols: spec.cols, rows: spec.rows },
        cols: spec.cols,
        rows: spec.rows,
        cellPx: spec.cellPx,
        paint: spec.paint,
        rendering: spec.rendering,
        hasTexture: spec.hasTexture,
        vectorSet: spec.vectorSet || null
      };
    }
    return null;
  }

  function spritePaint(source, sheet) {
    if (source.paint && source.paint !== "auto") { return source.paint; }
    return source.sheetType === "vector-set" ? "vector" : ((sheet && sheet.paint) || "image");
  }

  function spriteVectorSet(source, sheet) {
    return (sheet && sheet.vectorSet) || source.sheet;
  }

  /* 작업실에서 재료를 꾸리거나 확인할 때도 실제 조립과 같은 등록부를 본다.
   * 같은 이름으로 등록한 판이 기본 제공 자소판을 가릴 수 있다. */
  function usageSheet(source, host) {
    var sheet = source && source.kind === "sprite" && resolveSpriteSheetMeta(source, { host: host });
    if (!sheet) { return null; }
    var registered = own(SPRITE_SHEETS, source.sheet);
    return {
      id: sheet.id,
      registered: registered,
      builtin: !registered && sheet.sheetType === "profile",
      serial: sheet.serial || 0,
      url: sheet.url || null,
      grid: { cols: sheet.cols, rows: sheet.rows },
      paint: sheet.paint,
      rendering: sheet.rendering,
      revision: sheet.revision || null,
      vectorSet: sheet.vectorSet || null,
      hasTexture: Boolean(sheet.hasTexture),
      isRaster: Boolean(sheet.isRaster)
    };
  }

  function usageJamo(name) {
    var key = normalizeJamoSetName(name);
    var set = key && JAMO_SETS[key];
    if (!set) { return null; }
    return { url: set.scriptUrl, cells: Object.keys(set.cells), frame: set.frame, serial: set.serial };
  }

  function resolveSpriteBorrow(source, req, sheetMeta, targetBox) {
    var jamo = req && req.jamo ? String(req.jamo) : "";
    var context = req && req.context ? String(req.context) : "";
    var sliceKey = context && own(source.slices, jamo + "@" + context) ? jamo + "@" + context : (own(source.slices, jamo) ? jamo : null);
    if (!sliceKey) { return { ok: false, diagnostic: "SPRITE_CELL_MISSING" }; }
    var slice = source.slices[sliceKey];
    if (!slice || slice.boundsConfirmed !== true) {
      return { ok: false, gated: true, keepOnOriginalSprite: true, diagnostic: "SPRITE_BOUNDS_UNCONFIRMED" };
    }
    if (!sheetMeta) { return { ok: false, diagnostic: "SPRITE_SHEET_UNAVAILABLE" }; }
    var sheetGrid = sheetMeta.grid || { cols: sheetMeta.cols || 21, rows: sheetMeta.rows || 6 };
    if (source.grid && (source.grid.cols !== sheetGrid.cols || source.grid.rows !== sheetGrid.rows)) {
      return { ok: false, diagnostic: "SPRITE_GRID_MISMATCH" };
    }
    if (source.revision && sheetMeta.revision && source.revision !== sheetMeta.revision) {
      return { ok: false, diagnostic: "SPRITE_REVISION_MISMATCH" };
    }
    var cellW = sheetMeta.cellPx || (sheetMeta.width ? sheetMeta.width / sheetGrid.cols : 100);
    var cellH = sheetMeta.cellPx || (sheetMeta.height ? sheetMeta.height / sheetGrid.rows : 100);
    var cellRect = null;
    if (Array.isArray(slice.rect) && slice.rect.length === 4) {
      cellRect = slice.rect.slice();
    } else if (slice.cellKey) {
      var parsed = parseSpriteCellCoords(slice.cellKey, sheetGrid);
      if (!parsed) { return { ok: false, diagnostic: "SPRITE_CELL_MISSING" }; }
      cellRect = [round4(parsed.col * cellW), round4(parsed.row * cellH), round4(cellW), round4(cellH)];
    } else {
      return { ok: false, diagnostic: "SPRITE_CELL_MISSING" };
    }
    var paint = spritePaint(source, sheetMeta);
    var isRaster = Boolean(sheetMeta.isRaster) || source.sheetType === "package-material";
    var placement = computeBorrowedPlacement(slice, targetBox || [0, 0, 1, 1]);
    if (!placement) { return { ok: false, diagnostic: "SPRITE_SLICE_INVALID" }; }
    var rendering = source.rendering && source.rendering !== "auto" ? source.rendering : (sheetMeta.rendering || "auto");
    return {
      ok: true,
      gated: false,
      diagnostic: null,
      sliceKey: sliceKey,
      nodeFace: paint === "vector" ? "svg" : "sprite",
      paint: paint,
      rendering: rendering,
      cellRect: cellRect,
      placement: placement,
      capabilities: { isRaster: isRaster, balanceStrokes: paint === "vector" },
      provenance: { sheet: source.sheet, sliceKey: sliceKey, cellKey: slice.cellKey || null, boundsConfirmed: true }
    };
  }

  /* 바탕 요소마다 실제로 그린 판과 칸을 한 번씩 센다. 판을 지켜보는 동안에도
   * 잘라 쓰는 범위는 계속 바뀌므로 칸 주소는 각각 마지막 사용자가 떠날 때 놓는다. */
  function retainBorrowedSheets(host, sheets) {
    var owner = { host: makeRef(host), sheets: sheets, base: host.ownerDocument.baseURI };
    sheets.forEach(function (keys, entry) {
      entry.owners.add(owner);
      keys.forEach(function (key) { entry.cells[key].users += 1; });
    });
    /* 꾸밈 바탕 요소에는 disconnectedCallback이 없다. 연결 감시를 함께 쓴다. */
    if (!isOwnCustomElement(host)) {
      BORROWED_DECORATORS.add(owner);
      startWatchingConnections(host.ownerDocument);
      treeChain(host).forEach(observeConnections);
    }
    return owner;
  }

  function releaseBorrowedSheets(owner) {
    if (BORROWED_DECORATORS.delete(owner)) { stopWatchingIfIdle(); }
    owner.sheets.forEach(function (keys, entry) {
      if (!entry.owners.delete(owner)) { return; }
      keys.forEach(function (key) {
        var cell = entry.cells[key];
        if (--cell.users === 0) {
          URL.revokeObjectURL(cell.url);
          delete entry.cells[key];
        }
      });
      if (!entry.owners.size) {
        BORROWED_SVG_SHEETS.delete(entry.key);
        if (entry.controller) { entry.controller.abort(); }
      }
    });
  }

  function expireBorrowedSheets(host, state) {
    if (!isOwnCustomElement(host)) { trackPending(host); }
    if (state.borrowed) {
      releaseBorrowedSheets(state.borrowed);
      state.borrowed = null;
    }
    /* 다시 붙으면 해제한 Blob을 가리키던 그림도 새 판과 함께 다시 짓는다. */
    state.options.borrowedExpired = true;
  }

  function loadBorrowedSheet(entry) {
    var options = {};
    if (entry.revision || entry.state === "failed") { options.cache = "reload"; }
    entry.state = "loading";
    if (typeof AbortController === "function") {
      entry.controller = new AbortController();
      options.signal = entry.controller.signal;
    }
    fetch(entry.url, options).then(function (response) {
      if (!response.ok) { throw new Error("borrowed sprite " + response.status); }
      return response.text();
    }).then(function (text) {
      if (BORROWED_SVG_SHEETS.get(entry.key) !== entry) { return; }
      var engine = entry.engine === "gecko" && /<filter\b/i.test(text) ? "gecko" : "blink";
      var parsed = splitSpriteSheet(text, entry.cols, entry.rows, engine);
      if (!parsed || !parsed.cells || !Object.keys(parsed.cells).length) {
        throw new Error("borrowed sprite split empty");
      }
      parsed.head = withoutWidthQueries(parsed.head);
      entry.split = parsed;
      entry.state = "ready";
    }).catch(function () {
      entry.state = "failed";
    }).then(function () {
      entry.controller = null;
      /* 같은 주소·판을 다시 요청했더라도 끝난 요청이 아직 맡고 있는 글자만 그린다. */
      if (entry.state !== "ready" || BORROWED_SVG_SHEETS.get(entry.key) !== entry) { return; }
      var hosts = [];
      entry.owners.forEach(function (owner) {
        var host = owner.host.deref();
        if (!host) { releaseBorrowedSheets(owner); }
        else if (host.isConnected) { hosts.push(host); }
        else { expireBorrowedSheets(host, STATE.get(host)); }
      });
      if (hosts.length) { renderEach(hosts, "restyle", { keepSeed: true }); }
    });
  }

  /* 빌린 칸은 잉크 상자만 잘라 자리에 맞춰 늘이므로 그림의 너비가 글자 크기를 뜻하지 않는다. 너비로 큰 그림과 작은 그림을 가르는
   * 자소판(장식 걷기)에서는 같은 음절의 낱자가 서로 다른 쪽을 골랐다 — 너비 질의를 걷어 언제나 큰 글씨의 그림을 쓴다 */
  function withoutWidthQueries(css) {
    var query = /@media[^{}]*\b(?:min-|max-)?width\b[^{}]*\{/;
    for (var match = query.exec(css); match; match = query.exec(css)) {
      var end = match.index + match[0].length;
      for (var depth = 1; depth && end < css.length; end += 1) {
        if (css[end] === "{") { depth += 1; } else if (css[end] === "}") { depth -= 1; }
      }
      css = css.slice(0, match.index) + css.slice(end);
    }
    return css;
  }

  function borrowedSvgCellUrl(borrow, cropViewBox, view, borrowed) {
    if (borrow.isRaster || typeof fetch !== "function" || typeof URL === "undefined" || !URL.createObjectURL) {
      return null;
    }
    var url;
    try { url = new URL(borrow.sheetUrl, view.document.baseURI).href; } catch (_error) { return null; }
    if (/^file:/i.test(url) || (spriteSheetKind(url) !== "svg" && !/^blob:/i.test(url))) {
      return null;
    }
    var cols = borrow.sheetDims.cols, rows = borrow.sheetDims.rows;
    var sheetKey = JSON.stringify([url, cols, rows, borrow.sheetRevision]);
    var entry = BORROWED_SVG_SHEETS.get(sheetKey);
    if (!entry) {
      entry = {
        key: sheetKey, url: url, cols: cols, rows: rows, revision: borrow.sheetRevision,
        serial: 0, engine: spriteCellEngine(view), owners: new Set(), cells: Object.create(null)
      };
      BORROWED_SVG_SHEETS.set(sheetKey, entry);
    }
    if (!entry.state || (entry.state === "failed" && borrow.sheetSerial > entry.serial)) {
      loadBorrowedSheet(entry);
    }
    entry.serial = Math.max(entry.serial, borrow.sheetSerial);
    if (!borrowed.has(entry)) { borrowed.set(entry, new Set()); }
    if (entry.state !== "ready") { return null; }
    var row = borrow.cellRow, col = borrow.cellCol;
    var cell = entry.split.cells[row + ":" + col];
    if (!cell) {
      return null;
    }
    var cropKey = row + ":" + col + "@" + cropViewBox.join(",");
    if (!entry.cells[cropKey]) {
      var vbMatch = /viewBox="([^"]+)"/.exec(cell[0]);
      if (!vbMatch) { return null; }
      var vb = vbMatch[1].trim().split(/[\s,]+/).map(Number);
      if (vb.length !== 4 || vb.some(isNaN)) { return null; }
      var cx = round4(vb[0] + (cropViewBox[0] / 100) * vb[2]);
      var cy = round4(vb[1] + (cropViewBox[1] / 100) * vb[3]);
      var cw = round4((cropViewBox[2] / 100) * vb[2]);
      var ch = round4((cropViewBox[3] / 100) * vb[3]);
      var header = ' width="100" height="100" viewBox="' + cx + " " + cy + " " + cw + " " + ch + '" preserveAspectRatio="none">';
      var blob = new Blob([SVG_OPEN, header, entry.split.head, cell[1], "</svg>"], { type: "image/svg+xml" });
      entry.cells[cropKey] = { url: URL.createObjectURL(blob), users: 0 };
    }
    borrowed.get(entry).add(cropKey);
    return entry.cells[cropKey].url;
  }

  function rerenderSpriteSheetHosts(sheetId) {
    var hosts = [];
    forEachRegistered(function (host) {
      var state = STATE.get(host);
      var meta = state && state.options ? state.options.fontMeta : null;
      var design = meta ? appliedDesign(meta) : null;
      if (!design || !design.isMixed) { return; }
      var uses = design.materials.drawings.some(function (src) {
        return src.kind === "sprite" && src.sheet === sheetId;
      });
      if (!uses) { return; }
      if (host.isConnected) { hosts.push(host); }
      else { expireBorrowedSheets(host, state); }
    });
    renderEach(hosts, "restyle", { keepSeed: true });
  }

  function registerSpriteSheet(id, meta) {
    outsideJamoProgram();
    if (typeof id !== "string" || !SPRITE_SHEET_ID_RE.test(id)) {
      throw new TypeError("font-kku: registerSpriteSheet id must match /^[a-z0-9][a-z0-9-]{0,63}$/ (got " + JSON.stringify(id) + ")");
    }
    if (meta === null) {
      var had = own(SPRITE_SHEETS, id);
      delete SPRITE_SHEETS[id];
      if (had) { rerenderSpriteSheetHosts(id); }
      return null;
    }
    if (!meta || typeof meta !== "object" || Array.isArray(meta)) {
      throw new TypeError("font-kku: registerSpriteSheet(\"" + id + "\") requires a metadata object or null");
    }
    var cols = meta.grid && Number.isInteger(meta.grid.cols) ? meta.grid.cols : (Number.isInteger(meta.cols) ? meta.cols : 21);
    var rows = meta.grid && Number.isInteger(meta.grid.rows) ? meta.grid.rows : (Number.isInteger(meta.rows) ? meta.rows : 6);
    if (!(cols >= 1 && cols <= 64 && rows >= 1 && rows <= 200)) {
      throw new TypeError("font-kku: registerSpriteSheet grid must be cols 1..64 and rows 1..200");
    }
    var paint = meta.paint === undefined ? "image" : String(meta.paint);
    if (paint !== "image" && paint !== "mask" && paint !== "vector") {
      throw new TypeError("font-kku: registerSpriteSheet paint is image, mask or vector");
    }
    var rendering = meta.rendering === undefined ? "auto" : String(meta.rendering);
    if (rendering !== "auto" && rendering !== "crisp-edges" && rendering !== "pixelated") {
      throw new TypeError("font-kku: registerSpriteSheet rendering is auto, crisp-edges or pixelated");
    }
    var rawUrl = typeof meta.url === "string" ? meta.url.trim() : "";
    if (rawUrl) {
      if (DESIGN_CONTROL_CHAR.test(rawUrl) || /^(?:javascript|vbscript|file):/i.test(rawUrl) ||
          (/^data:/i.test(rawUrl) && !/^data:image\/(?:png|webp|jpeg|gif|avif);base64,[A-Za-z0-9+/=]+$/i.test(rawUrl)) ||
          /<script\b|@(?:import|font-face)\b|[<>]/i.test(rawUrl)) {
        throw new TypeError("font-kku: registerSpriteSheet(\"" + id + "\") url is unsafe");
      }
    }
    var cellPx = typeof meta.cellPx === "number" && isFinite(meta.cellPx) && meta.cellPx > 0 ? meta.cellPx : null;
    var width = typeof meta.width === "number" && isFinite(meta.width) && meta.width > 0 ? meta.width : (cellPx ? cols * cellPx : cols * 100);
    var height = typeof meta.height === "number" && isFinite(meta.height) && meta.height > 0 ? meta.height : (cellPx ? rows * cellPx : rows * 100);
    var record = {
      id: id,
      serial: ++spriteSheetSerial,
      url: rawUrl || null,
      grid: { cols: cols, rows: rows },
      cols: cols,
      rows: rows,
      cellPx: cellPx, /* 없으면 읽는 쪽이 폭/열·높이/행으로 잰다 — 칸이 정사각이 아닐 수 있다 */
      width: width,
      height: height,
      paint: paint,
      rendering: rendering,
      revision: meta.revision === undefined || meta.revision === null ? null : String(meta.revision),
      sheetType: meta.sheetType || "registered",
      hasTexture: meta.hasTexture === true,
      isRaster: meta.isRaster === true || (typeof meta.url === "string" && /\.(png|apng|jpe?g|gif|webp|avif)(?:[?#]|$)/i.test(meta.url)),
      vectorSet: typeof meta.vectorSet === "string" && meta.vectorSet ? meta.vectorSet : null
    };
    SPRITE_SHEETS[id] = record;
    rerenderSpriteSheetHosts(id);
    return {
      id: record.id,
      grid: { cols: cols, rows: rows },
      paint: record.paint,
      rendering: record.rendering,
      revision: record.revision,
      url: record.url,
      vectorSet: record.vectorSet
    };
  }

  function normalizeJamoSetData(setName, cells, options) {
    if (!cells || typeof cells !== "object" || Array.isArray(cells)) {
      throw new TypeError("font-kku: registerJamo(\"" + setName + "\") needs a cell map like { \"r0-ㄱ\": \"M5 12 H45 V28\" }");
    }
    var opts = options || {};
    var stroke = opts.stroke === undefined || opts.stroke === null ? DEFAULT_VECTOR_STROKE : Number(opts.stroke);
    if (!isFinite(stroke) || stroke < 0) {
      throw new TypeError("font-kku: jamo set stroke is a width in cell units (0–100)");
    }
    var cap = opts.cap === undefined ? "butt" : String(opts.cap);
    var join = opts.join === undefined ? "miter" : String(opts.join);
    if (!VECTOR_CAPS[cap] || !VECTOR_JOINS[join]) {
      throw new TypeError("font-kku: jamo set cap is butt|round|square and join is miter|round|bevel");
    }
    var frame = opts.frame === "box" ? "box" : "sprite";
    if (opts.frame !== undefined && opts.frame !== null && opts.frame !== frame) {
      warnOnce('font-kku: jamo set "' + setName + '" frame ' + JSON.stringify(opts.frame) + " is not sprite or box; it is read as sprite");
    }
    var box = Array.isArray(opts.box) && opts.box.length === 4 ? opts.box.map(Number) : [0, 0, 100, 100];
    if (!box.every(function (value) { return isFinite(value); }) || box[2] <= box[0] || box[3] <= box[1]) {
      throw new TypeError("font-kku: jamo set box is [x0, y0, x1, y1] with x1 > x0 and y1 > y0");
    }
    var map = Object.create(null);
    var cellBoxes = Object.create(null);
    var cellParts = Object.create(null);
    var count = 0;
    var cellBox = function (value) {
      var out = Array.isArray(value) && value.length === 4 ? value.map(Number) : null;
      return out && out.every(function (n) { return isFinite(n); }) && out[2] > out[0] && out[3] > out[1] ? out : null;
    };
    Object.keys(cells).forEach(function (key) {
      if (frame === "box") {
        if (!JAMO_BOX_KEY.test(key)) {
          throw new TypeError("font-kku: box jamo cell \"" + key + "\" must be a compatibility jamo (ㄱ, ㄱ@cho, ㄱ@bar, ㄱ@jong) or @line, @dot, @ring");
        }
      } else {
        var match = JAMO_CELL_KEY.exec(key);
        if (!match || !resolveSpriteJamo(match[2])) {
          throw new TypeError("font-kku: jamo cell \"" + key + "\" must be r<row>-<compatibility jamo>, e.g. r0-ㄱ");
        }
      }
      var value = cells[key];
      if (frame === "box" && value && !Array.isArray(value) && Array.isArray(value.shapes)) {
        var ownBox = cellBox(value.box);
        if (!ownBox) {
          throw new TypeError("font-kku: box jamo cell " + key + " box is [x0, y0, x1, y1] with x1 > x0 and y1 > y0");
        }
        cellBoxes[key] = ownBox;
        if (value.parts !== undefined && value.parts !== null) {
          var parts = Array.isArray(value.parts) && value.parts.length === 2 ? value.parts.map(cellBox) : null;
          if (!parts || !parts[0] || !parts[1]) {
            throw new TypeError("font-kku: box jamo cell " + key + " parts is two boxes [[x0, y0, x1, y1], [x0, y0, x1, y1]] with x1 > x0 and y1 > y0");
          }
          cellParts[key] = parts;
        }
        value = value.shapes;
      }
      map[key] = (Array.isArray(value) ? value : [value]).map(function (shape, index) {
        return normalizeJamoShape(shape, key + "[" + index + "]");
      });
      if (!map[key].length) {
        throw new TypeError("font-kku: jamo cell " + key + " needs at least one shape");
      }
      count += 1;
    });
    if (!count) {
      throw new TypeError("font-kku: a jamo set needs at least one cell");
    }
    return {
      count: count,
      data: {
        serial: 0,
        name: setName,
        frame: frame,
        box: box,
        cellBoxes: cellBoxes,
        cellParts: cellParts,
        stroke: stroke,
        cap: cap,
        join: join,
        hoek: opts.hoek === true,
        cells: map,
        templates: typeof WeakMap === "function" ? new WeakMap() : null
      }
    };
  }

  /* registerJamo(name, cells, options) — cells maps "r<row>-<호환 자모>" (e.g.
   * "r0-ㄱ") to one shape or a list: "M5 12 H45 V28" (a stroked centerline),
   * { d, fill: true } (a filled outline) or { ellipse: [cx, cy, rx, ry] }.
   * options: stroke (width in cell units, default 7.2; 0 for fill-only sets),
   * cap (butt|round|square), join (miter|round|bevel), hoek (true when every
   * cell lists its strokes in the order of spec/strokes.json — stroke depth
   * then names each stroke). Re-registering a name
   * replaces it; hosts using it re-render. Returns { name, cells }. */
  function registerJamo(name, cells, options) {
    outsideJamoProgram();
    var setName = normalizeJamoSetName(name);
    if (!setName) {
      throw new TypeError("font-kku: a jamo set name is lowercase letters, digits and '-' (got " + JSON.stringify(name) + ")");
    }
    var normalized = normalizeJamoSetData(setName, cells, options);
    normalized.data.serial = ++jamoSetSerial;
    /* 런타임보다 먼저 대기열에 들어온 세트와 직접 등록한 그림에는 원본 파일을 추정하지 않는다. */
    var script = runningScript();
    var src = script && script.src;
    normalized.data.scriptUrl = src && /^(?:https?|file):[^?#]*\.jamo(?:\.min)?\.js(?:[?#]|$)/i.test(src) ? src : null;
    JAMO_SETS[setName] = normalized.data;
    rerenderJamoSetHosts(setName);
    return { name: setName, cells: normalized.count };
  }

  function jamoSets() {
    return Object.keys(JAMO_SETS);
  }

  /* 그림 자소 재료는 자소판 칸 계약(frame sprite) 세트만 벡터로 그린다. 칸 계약(frame box) 세트는 칸 키가 달라 그릴 칸이 없다 —
   * 전에는 벡터로 찍고 자소판으로 그렸다. 쓰지 못한 세트는 jamoSetStatus가 까닭을 남긴다. */
  function vectorSetFor(options) {
    if (!options || !options.jamoSet || !options.fontMeta || options.fontMeta.material !== "sprite") {
      return null;
    }
    var set = JAMO_SETS[options.jamoSet];
    return set && set.frame !== "box" ? set : null;
  }

  /* 걸린 그림 세트(jamo-set)를 이 재료가 쓰지 못한 까닭. 세트는 칸 계약이 재료 계열과 맞을 때만 쓴다 — 그림 자소 재료는 frame
   * sprite 세트를 벡터로, 표준 잉크 상자 글꼴은 frame box 세트를 그림 재료로. 디자인이 걸리면 디자인이 그림을 정하므로 묻지
   * 않고, 아직 등록되지 않은 세트는 등록되는 순간 다시 그리므로 까닭이 없다. 전에는 말없이 무시하거나(기기 글꼴 + sprite 세트)
   * 벡터로 찍고 자소판으로 그렸다(그림 자소 + box 세트) — 엔진 간결화 검토 B5(2026-10-17). */
  function jamoSetStatus(options) {
    var meta = options && options.fontMeta;
    if (!meta || meta.designRevision || !options.jamoSet || !JAMO_SETS[options.jamoSet]) {
      return "";
    }
    /* 글꼴 CSS가 닿기 전에는 재료 계열을 모른다 — 세트의 칸 계약이 맞는지는 닿은 뒤에 본다 */
    if (drawnMaterial(meta, null) === "unloaded") {
      return "";
    }
    return vectorSetFor(options) || boxJamoSet(meta, options.jamoSet) ? "" : "JAMO_SET_FRAME_MISMATCH";
  }

  /* A set registered after its hosts rendered (a module that loads later)
   * re-renders them like a style change: attributes re-read, seed kept. */
  function rerenderJamoSetHosts(setName) {
    var hosts = [];
    forEachRegistered(function (host) {
      var state = STATE.get(host);
      if (!state || jamoDependencies(state.options, true).indexOf(setName) < 0) { return; }
      if (host.isConnected) {
        hosts.push(host);
      } else if (!isOwnCustomElement(host)) {
        /* 꾸밈 클래스에는 connectedCallback이 없다. 연결 감시를 같이 쓴다. */
        trackPending(host);
      }
    });
    renderEach(hosts, "restyle", { keepSeed: true });
  }

  function vectorCell(set, key, doc, hoek) {
    var shapes = set.cells[key];
    if (!shapes || !doc || typeof doc.createElementNS !== "function") {
      return null;
    }
    var cache = set.templates ? set.templates.get(doc) : null;
    if (!cache) {
      cache = Object.create(null);
      if (set.templates) {
        set.templates.set(doc, cache);
      }
    }
    var cacheKey = hoek ? key + "|hoek" : key;
    /* The stroke table names a cell's strokes only when the set follows the
     * stroke order and the cell has exactly that many shapes. */
    var strokes = hoek && set.hoek ? hoekRow(key.slice(key.indexOf("-") + 1)) : null;
    if (strokes && strokes.length !== shapes.length) {
      strokes = null;
    }
    if (!cache[cacheKey]) {
      var svg = doc.createElementNS(SVG_NS, "svg");
      svg.setAttribute("part", "vector");
      svg.setAttribute("viewBox", "0 0 100 100");
      svg.setAttribute("preserveAspectRatio", "none");
      svg.setAttribute("aria-hidden", "true");
      svg.setAttribute("focusable", "false");
      svg.setAttribute("data-cell", key);
      /* Presentation attributes: page CSS (stroke-linecap …) still wins. */
      svg.setAttribute("stroke-linecap", set.cap);
      svg.setAttribute("stroke-linejoin", set.join);
      if (svg.style && typeof svg.style.setProperty === "function") {
        svg.style.setProperty("--fy-vector-stroke-cells", String(set.stroke));
      }
      shapes.forEach(function (shape, index) {
        var element;
        if (shape.type === "path") {
          element = doc.createElementNS(SVG_NS, "path");
          element.setAttribute("d", shape.d);
        } else {
          element = doc.createElementNS(SVG_NS, "ellipse");
          ["cx", "cy", "rx", "ry"].forEach(function (attribute, index) {
            element.setAttribute(attribute, String(shape.values[index]));
          });
        }
        if (shape.fill) {
          element.setAttribute("data-fill", "");
        }
        if (hoek) {
          /* pathLength 1: a dash of 1 is the whole stroke (draw motion). */
          element.setAttribute("part", "hoek");
          element.setAttribute("data-hoek", String(index + 1));
          element.setAttribute("pathLength", "1");
          if (strokes) {
            element.setAttribute("data-hoek-kind", strokes[index][0]);
            element.setAttribute("data-hoek-from", strokes[index][1]);
            element.setAttribute("data-hoek-letter", strokes[index][2]);
            element.setAttribute("data-hoek-role", strokes[index][3]);
          }
          if (element.style && typeof element.style.setProperty === "function") {
            element.style.setProperty("--fy-hoek-index", String(index));
          }
        }
        svg.appendChild(element);
      });
      cache[cacheKey] = svg;
    }
    return cache[cacheKey].cloneNode(true);
  }

  function eachVectorJamo(root, meta, visit) {
    var kinds = String(meta.spriteKinds || "").split(/\s+/);
    var nodes = root.querySelectorAll("[data-sprite-jamo-kind]");
    for (var i = 0; i < nodes.length; i += 1) {
      if (nodes[i].dataset && kinds.indexOf(nodes[i].dataset.spriteJamoKind) >= 0) { visit(nodes[i]); }
    }
  }

  /* 벡터를 그릴 자리에 자소판 전체를 먼저 싣지 않는다. 칸 번호와 [part=vector]는 붙인 뒤에만 정한다.
   * 페이지가 그 자식의 유무로 행을 바꿀 수 있다. 세트에 그림이 없으면 아래에서 표시를 지워 자소판을 쓴다. */
  function prepareVectorCell(node) {
    node.getAttribute("style");  // Blink가 늦게 기록하는 속성의 차례를 지킨다.
    node.setAttribute("data-fy-vector-cell", "");
  }

  /* After a batch is committed: read every vector node's row (one style
   * recalculation for the batch), then append the cell drawings. The row is
   * the font's --fy-sprite-row, so contexts that switch rows (bottom-vowel
   * initials, codas, clusters) draw the same cell the sheet would. */
  function paintVectorJamo(hosts) {
    var work = [];
    var changed = [];
    var hoekHosts = [];
    hosts.forEach(function (host) {
      var state = STATE.get(host);
      var set = state ? vectorSetFor(state.options) : null;
      if (!set || !host.isConnected) {
        return;
      }
      var root = getManagedRoot(host);
      if (!root || typeof root.querySelectorAll !== "function") {
        return;
      }
      var hoek = host.dataset.fyStrokeDepth === "stroke";
      eachVectorJamo(root, state.options.fontMeta, function (node) {
        work.push({ node: node, host: host, set: set, doc: host.ownerDocument, key: null, hoek: hoek });
      });
      if (hoek) {
        hoekHosts.push(root);
      }
    });
    work.forEach(function (item) {
      var style = computedStyleFor(item.node);
      var row = style ? parseInt(style.getPropertyValue("--fy-sprite-row"), 10) : 0;
      item.key = "r" + (isNaN(row) ? 0 : row) + "-" + item.node.dataset.spriteJamo;
    });
    work.forEach(function (item) {
      var previous = item.node.querySelector('[part="vector"]');
      if (previous && previous.getAttribute("data-cell") === item.key) {
        return;
      }
      var svg = vectorCell(item.set, item.key, item.doc, item.hoek);
      if (previous) { item.node.removeChild(previous); }
      if (svg) {
        item.node.appendChild(svg);
        item.node.dataset.fyVectorCell = item.key;
      } else {
        delete item.node.dataset.fyVectorCell;
      }
      if ((previous || svg) && changed.indexOf(item.host) < 0) { changed.push(item.host); }
    });
    /* Reading order across the host: glyphs in order, and in a glyph the
     * jamo nodes as built (initial → vowel → coda), each in stroke order.
     * A glyph without strokes (digit, Latin, punctuation) counts as one. */
    hoekHosts.forEach(function (root) {
      var strokes = root.querySelectorAll('[part="hoek"], [part="content"]:not([data-fy-vector-cell])');
      for (var i = 0; i < strokes.length; i += 1) {
        if (strokes[i].style && typeof strokes[i].style.setProperty === "function") {
          strokes[i].style.setProperty("--fy-hoek-order", String(i));
        }
      }
    });
    return changed;
  }


  /* ── §27 자소판 칸 문서(Firefox·Chromium) ── 질감 자소판을 칸마다 Blob 그림으로(splitSpriteSheet·spriteCellSheet), 칠 바뀜 감시, paintSpriteCells */
  /* Firefox(Gecko) 질감 자소판 칸 문서. Gecko는 CSS 그림으로 쓴 SVG 문서를 통째로 다룬다 — 바탕 그림은 그려지는 기기 크기
   * (바탕 크기 × 조상 transform 배율)마다 문서 전체를 메인 스레드에서 래스터하고, 마스크 그림은 노드마다 문서 전체를 기록한다.
   * 질감 자소판은 칸마다 필터(<g filter>)가 있어 칸 493개를 매번 다 걸러, 크기가 여럿인 페이지나 긴 글이 몇 초–몇십 초 멈췄다.
   * 같은 문서의 #svgView 조각도 주소마다 문서를 따로 만들어 같다. 그래서 Gecko에서만, 필터가 있는 SVG 자소판을 한 번 받아
   * 칸마다 그 칸만 든 작은 SVG(같은 <style>·<defs>, viewBox = 칸)를 Blob 주소로 만들어 노드에 --fy-sprite-cell-image로 준다
   * (칠하는 규칙은 런타임이 만든 스타일시트 — SPRITE_CELL_RULES). 칸은 생성기 규약 <g id="r<행>-…" transform="translate(x y)">로 찾는다. 필터가
   * 없는 .svg 자소판은 받은 글 그대로 Blob 그림 하나로 준다(data-fy-sprite-cell="sheet" — spriteCellSheet). 받지 못하거나
   * (CORS 없는 교차 출처, connect-src, 흔히 file://), 규약이 아니거나, Blob 그림을 싣지 못하면(img-src) 자소판 그대로다 — 이때
   * Firefox 콘솔에 오류가 남는다: CORS는 자소판마다(받기), CSP는 img-src면 문서마다 한 줄(.svg 자소판이 있을 때만),
   * connect-src면 .svg 자소판마다 한 줄(필터는 받아야 안다)이고 보고 주소가 있으면 보고. Blob은 칸을 처음 쓸 때 만든다.
   * 칸 그림은 노드에 박히므로, 칠한 뒤 페이지 CSS가 자소판을 바꾸면 코어 CSS가 원문 거울·칸 노드 ::after에 건 짧은 transition의
   * transitionend로 알아채 다시 칠한다(watchSpriteCells). 그 transition(transition-behavior: allow-discrete, Firefox 129–)이 돌지
   * 않으면 칸을 쓰지 않는다. 인쇄는 칠 규칙(@media not print)이 칸을 끄고 자소판 그대로 그린다(인쇄 매체에서는 transition이 돌지 않는다).
   *
   * Chromium(Blink)도 칸 문서를 쓴다(2026-10-22). Blink는 CSS 그림으로 쓴 SVG를 노드마다 칠할 때 문서 전체를 다시 기록한다 — 칸마다
   * 필터가 있는 dojang은 자모 하나에 5–7ms(필터 없는 pilgi 0.6ms)라, 다시 칠할 일(iframe을 transform으로 줄이기)마다 도장 22자가
   * 한 프레임을 0.2초 멈췄다. 칸 하나만 든 문서는 0.03–0.2ms다. 첫 그리기도 같다 — 자모 노드 3,720개 페이지가 PaintImage 11.5초.
   * Gecko와 다른 셋: (1) 필터가 없는 6행 자소판도 칸으로 나눈다(Blink는 필터 없이도 문서 전체를 기록한다 — 통째 Blob은 Gecko만),
   * (2) 칸 그림을 다 실을 때까지 노드를 비워 둔다(wait — 실리기 전에 칸으로 바꾸면 그 프레임에 글자가 빈다, spriteCellLoad).
   * 싣지 못한 칸은 자소판 그대로, (3) 칠 규칙은 런타임 스타일시트가 아니라 코어 CSS에 있다(SPRITE_CELL_RULES 설명). */
  var SPRITE_CELL_SHEETS = new Map();
  /* 기본 자소판 전체와 편집 중 바꿔 보는 최근 판을 담는다. 아직 쓰는 판은 상한보다 많아도 보존한다. */
  var SPRITE_SHEET_LIMIT = 16;

  /* Blink에서 해독한 Image는 칸마다 SVG 문서를 붙든다. 같은 판으로 글을 그린 바탕 요소들이 한 벌을 나눠
   * 가진다. 떼어 둔 글도 포함한다. 마지막 글이 사라지면 판 자체는 Image를 약하게만 가리킨다. */
  var RECENT_CELL_LOADS = new Map();
  var RECENT_CELL_LIMIT = 128;
  var CELL_BATCH_LIMIT = 256;

  function activeSpriteImages(entry) {
    if (!entry || entry.state !== "ready" || entry.engine !== "blink") { return null; }
    var images = entry.activeImages && entry.activeImages.deref();
    if (!images) {
      images = Object.create(null);
      entry.activeImages = makeRef(images);
    }
    return images;
  }

  /* 글꼴을 바꾸거나 글을 지웠다 다시 넣을 때 쓸 몫이다. 읽는 중에 오래된 칸부터 밀어내면 나중에 읽을 칸까지
   * 사라진다. 묶음을 다 읽고 교체하고, 긴 글은 마지막 한 묶음까지 여유를 준다. */
  function rememberSpriteLoads(batch) {
    if (!batch.size) { return; }
    batch.forEach(function (load, key) {
      RECENT_CELL_LOADS.delete(key);
      RECENT_CELL_LOADS.set(key, load);
    });
    var limit = Math.max(RECENT_CELL_LIMIT, Math.min(CELL_BATCH_LIMIT, batch.size));
    var keys = RECENT_CELL_LOADS.keys();
    while (RECENT_CELL_LOADS.size > limit) { RECENT_CELL_LOADS.delete(keys.next().value); }
  }

  function releaseSheetImages(entry) {
    if (entry.whole) { URL.revokeObjectURL(entry.whole); }
    entry.whole = null;
    Object.keys(entry.urls).forEach(function (cell) {
      var url = entry.urls[cell];
      RECENT_CELL_LOADS.delete(url);
      RECENT_CELL_LOADS.delete("cors " + url);
      URL.revokeObjectURL(url);
    });
    entry.urls = {};
  }

  function trimSpriteSheets() {
    if (!HAS_WEAKREF || SPRITE_CELL_SHEETS.size <= SPRITE_SHEET_LIMIT) { return; }
    /* 다시 붙일 요소도 포함한다. 받기와 칸 그림 해독이 끝나야 주소를 해제할 수 있다. */
    var inUse = new Set();
    forEachRegistered(function (host) {
      var state = STATE.get(host);
      if (state && state.spriteSheet) { inUse.add(state.spriteSheet); }
    });
    SPRITE_CELL_SHEETS.forEach(function (entry, key) {
      if (SPRITE_CELL_SHEETS.size <= SPRITE_SHEET_LIMIT || inUse.has(entry) || entry.state === "loading") { return; }
      if (Object.keys(entry.loads).some(function (url) { return entry.loads[url].state === "loading"; })) { return; }
      SPRITE_CELL_SHEETS.delete(key);
      releaseSheetImages(entry);
    });
  }

  var SPRITE_CELL_WATCHED = new WeakSet();
  var SPRITE_CELL_DIRTY = new Set();
  /* 칠만 바뀌어 칸을 그대로 둔 채 다른 방식 그림을 기다리는 바탕 요소 — 다 실리면 렌더 알림을 한 번 더 낸다(wait로 비웠다 채울 때처럼) */
  var SPRITE_CELL_HELD = new WeakSet();
  var SPRITE_CELL_EVENTS = /^--fy-sprite-(?:url|image|cols|rows|row|cells)$/;
  var SPRITE_BLOB_IMAGES = new WeakMap();
  var SPRITE_WAIT_IMAGE = "linear-gradient(transparent, transparent)";
  var spriteCellScheduled = false;
  var SPRITE_CELL_ENGINE = null;
  var SVG_OPEN = '<svg xmlns="http://www.w3.org/2000/svg"';

  /* 칸 문서를 쓰는 엔진 — "gecko"(Firefox), "blink"(Chromium), 아니면 "". 코어 CSS의 감시 transition과 같은 문(-moz-·
   * -webkit-app-region은 그 엔진만 받는다)으로 판정한다 */
  function spriteCellEngine(view) {
    if (SPRITE_CELL_ENGINE === null) {
      try {
        var css = (view && view.CSS) || (typeof CSS !== "undefined" ? CSS : null);
        var able = !!(css && typeof css.supports === "function" &&
          css.supports("transition-behavior", "allow-discrete") &&
          typeof Blob === "function" && typeof URL !== "undefined" && typeof URL.createObjectURL === "function" &&
          typeof fetch === "function" && typeof DOMParser === "function" && typeof XMLSerializer === "function");
        SPRITE_CELL_ENGINE = !able ? "" :
          css.supports("-moz-appearance", "none") || css.supports("-moz-orient", "inline") ? "gecko" :
            css.supports("-webkit-app-region", "drag") ? "blink" : "";
      } catch (error) {
        SPRITE_CELL_ENGINE = "";
      }
    }
    return SPRITE_CELL_ENGINE;
  }

  /* Trusted Types(require-trusted-types-for 'script')를 거는 페이지에서 DOMParser는 문자열을 받지 않는다 — 자소판마다 위반
   * 보고와 오류가 남았다. 자소판 글은 그림으로만 쓰는 비활성 문서라 런타임만 쥐는 정책 하나(font-kku)로 넘긴다. 정책을 못
   * 만들면(trusted-types 허용 목록에 이름이 없다 — 문서마다 위반 한 번) 칸을 쓰지 않는다. 확장·세트 스크립트의 주소(setScriptUrl)도
   * 같은 정책을 쓴다 — 주소는 런타임을 받은 스크립트 태그나 페이지 스크립트가 적은 FontKkuConfig.fontBase 아래로만 만든다. 끼워 넣은
   * 마크업(id·name, <base>)이 바꿀 수 있는 값을 넣지 않는다 */
  var OWN_POLICY;
  function ownPolicy() {
    if (OWN_POLICY === undefined) {
      var keep = function (value) { return value; };
      var rules = { createHTML: keep, createScriptURL: keep };
      var types = typeof trustedTypes !== "undefined" ? trustedTypes : null;
      try {
        OWN_POLICY = types && typeof types.createPolicy === "function" ? types.createPolicy("font-kku", rules) : rules;
      } catch (error) {
        OWN_POLICY = null;
      }
    }
    return OWN_POLICY;
  }

  function spriteSvgSource(text) {
    var policy = ownPolicy();
    return policy ? policy.createHTML(text) : null;
  }

  /* 정책이 없거나 보증하지 않을 주소(moved)면 문자열로 넣어 본다(이름만 막고 문자열은 허용하는 페이지). 페이지가 그것도 막으면 그 오류를
   * 돌려준다 — 부른 쪽이 받기 실패로 다룬다 */
  function setScriptUrl(tag, src, moved) {
    var policy = moved ? null : ownPolicy();
    try {
      tag.src = policy ? policy.createScriptURL(src) : src;
      return null;
    } catch (error) {
      var blocked = new Error("font-kku: this page's Trusted Types blocked " + src + " — " +
        (moved ? "write FontKkuConfig.fontBase as an absolute address" : "allow the policy name font-kku"));
      blocked.name = "SecurityError";
      return blocked;
    }
  }

  /* gecko는 필터가 있거나 6행보다 긴 자소판을 칸으로 나누고(나머지는 whole — 통째 Blob), blink는 모두 나눈다 */
  var GECKO_WHOLE_ROWS = 6;
  function splitSpriteSheet(text, cols, rows, engine) {
    /* 인라인 스타일을 막는 쪽(CSP style-src)에서는 읽기만 해도 자소판의 <style>마다 위반이 남는다 — 다른 이름으로 읽고 칸 글로 쓸 때 되돌린다 */
    var source = spriteSvgSource(text.replace(/<(\/?)style(?=[\s>])/g, "<$1fy-style"));
    if (source === null) { return null; }
    var doc = new DOMParser().parseFromString(source, "image/svg+xml");
    var svg = doc.documentElement;
    if (!svg || svg.localName !== "svg") { return null; }
    /* Gecko는 글자 크기가 바뀔 때마다 자소판 전체를 래스터한다 — 굵기 보정 칸을 더한 90행은 필터가 없어도 크기를 다섯 번 바꾸는 데
     * 300음절 pilgi가 10.8초, ascii가 13초였다. 칸으로 나누면 둘 다 0.33초다(2026-12-23, Firefox 151) */
    if (engine === "gecko" && rows <= GECKO_WHOLE_ROWS && !svg.getElementsByTagName("filter").length) { return { head: "", cells: {}, whole: true }; }
    var box = String(svg.getAttribute("viewBox") || "").trim().split(/[\s,]+/).map(Number);
    if (box.length !== 4 || box.some(isNaN) || !(box[2] > 0) || !(box[3] > 0)) { return null; }
    /* 칸 문서의 뿌리는 크기·viewBox만 새로 쓴다 — 뿌리 <svg>에 칠(fill·stroke·style·class…)을 둔 자소판은 칸만 떼면 칠을 잃는다.
     * 자소판 그대로. preserveAspectRatio는 옮긴다. */
    var fit = "";
    for (var a = 0; a < svg.attributes.length; a += 1) {
      var attr = svg.attributes[a];
      if (attr.name === "preserveAspectRatio") {
        fit = ' preserveAspectRatio="' + attr.value.replace(/[&"<]/g, "") + '"';
      } else if (!/^(?:xmlns(?::.*)?|width|height|viewBox|x|y|version|baseProfile)$/.test(attr.name)) {
        return null;
      }
    }
    var cw = box[2] / cols;
    var ch = box[3] / rows;
    var width = (parseFloat(svg.getAttribute("width")) || box[2]) / cols;
    var height = (parseFloat(svg.getAttribute("height")) || box[3]) / rows;
    /* 굵기 보정 칸을 viewBox 아래에 둔 자소판(scripts/build_jamo_svg.js openWeights): 칸이 정사각형이고 viewBox의 행이 글꼴 CSS가 쓰는 행보다
     * 적다. 폭에 맞춰 위로 붙이는 그림이라 칸 높이는 폭과 같다 */
    if (/^\s*xMinYMin\b/.test(svg.getAttribute("preserveAspectRatio") || "") && ch < cw && box[3] / cw === Math.round(box[3] / cw)) {
      ch = cw;
      height = width;
    }
    var serializer = new XMLSerializer();
    var written = function (node) {
      return serializer.serializeToString(node).replace(/<(\/?)fy-style(?=[\s>])/g, "<$1style");
    };
    var groups = Array.prototype.filter.call(svg.querySelectorAll("g[id]"), function (group) {
      return /^r\d+-/.test(group.getAttribute("id"));
    });
    /* 칸을 담은 바깥 그룹이 속성(transform·filter·clip-path…)을 가지거나 칸이 아닌 그림을 함께 담으면 칸만 떼어 그릴 수
     * 없다 — 자소판 그대로 */
    var holders = [];
    /* 낱개 칸과 칸을 싼 그룹을 함께 색인한다. 위에서 만난 그룹의 바깥은 이미 확인했다. */
    var included = new Set(groups);
    for (var g = 0; g < groups.length; g += 1) {
      for (var up = groups[g].parentNode; up && up !== svg; up = up.parentNode) {
        if (up.localName !== "g" || up.attributes.length) { return null; }
        if (included.has(up)) { break; }
        included.add(up);
        holders.push(up);
      }
    }
    for (var h = 0; h < holders.length; h += 1) {
      for (var kid = holders[h].firstElementChild; kid; kid = kid.nextElementSibling) {
        if (!included.has(kid)) { return null; }
      }
    }
    /* 칸이 아닌 맨 위 요소(<style>·<defs>·그 밖의 공유 요소)는 칸 문서마다 그대로 싣는다 — 자소판 전체에 깔린 것도 칸에 그대로 보인다 */
    var head = "";
    Array.prototype.forEach.call(svg.childNodes, function (child) {
      if (child.nodeType !== 1 || included.has(child)) { return; }
      var source = written(child);
      if (child.localName === "fy-style") {
        /* 그림 안 미디어 질의는 그림이 그려지는 크기로 판정한다 — 칸 문서는 칸 하나라 너비 조건을 칸 수로 나눈다. 칸 크기
         * 사각형(.kku-small)은 Gecko가 가는 필터 그룹 결과를 버리지 않게 하는 것인데, 자소판 전체를 래스터할 때 큰 글자 첫
         * 그리기를 2–3배로 늘려 작은 칸에서만 켰다(xbrowser-13). 칸 문서는 칸 하나만 거르므로 Gecko에서는 늘 켠다 — transform으로
         * 줄인 글자도 기둥이 빠지지 않는다(xbrowser-16). 다른 엔진에서는 자소판처럼 끈 채 둔다 */
        source = source.replace(/(min|max)-width\s*:\s*([\d.]+)px/g, function (all, edge, px) {
          return edge + "-width:" + (parseFloat(px) / cols) + "px";
        });
        if (engine === "gecko") { source = source.replace(/<\/style>$/, ".kku-small{display:inline}</style>"); }
      }
      head += source;
    });
    var shared = {};
    (head.match(/\sid="[^"]+"/g) || []).forEach(function (attr) { shared[attr.slice(5, -1)] = true; });
    var cells = {};
    var found = 0;
    for (var i = 0; i < groups.length; i += 1) {
      var move = /^\s*translate\(\s*([-\d.]+)[\s,]+([-\d.]+)\s*\)\s*$/.exec(groups[i].getAttribute("transform") || "");
      if (!move) { continue; }
      var col = Math.round((parseFloat(move[1]) - box[0]) / cw);
      var row = Math.round((parseFloat(move[2]) - box[1]) / ch);
      if (col < 0 || col >= cols || row < 0 || row >= rows) { continue; }
      var body = written(groups[i]);
      var own = null;
      /* 칸이 다른 칸 안의 요소를 가리키면(url(#…)·href="#…") 칸만 떼면 빈다 — 자소판 그대로 */
      var refs = body.match(/(?:url\(\s*["']?#|href="#)[^"')\s]+/g) || [];
      for (var r = 0; r < refs.length; r += 1) {
        var ref = refs[r].replace(/^(?:url\(\s*["']?#|href="#)/, "");
        if (shared[ref]) { continue; }
        /* 칸 안의 id는 공유 요소에 없는 참조가 나올 때만 찾는다. */
        if (!own) {
          own = {};
          (body.match(/\sid="[^"]+"/g) || []).forEach(function (attr) { own[attr.slice(5, -1)] = true; });
        }
        if (!own[ref]) { return null; }
      }
      /* 공유 머리(head)는 한 벌만 두고 Blob을 만들 때 잇는다 — 칸마다 붙여 두면 자소판 하나에 수 MB다 */
      cells[row + ":" + col] = [' width="' + width + '" height="' + height + '" viewBox="' + (box[0] + col * cw) + " " +
        (box[1] + row * ch) + " " + cw + " " + ch + '"' + fit + '>', body];
      found += 1;
    }
    return found ? { head: head, cells: cells } : null;
  }

  function spriteCellUrl(entry, key) {
    var cell = entry.split && entry.split.cells[key];
    if (!cell) { return null; }
    if (!entry.urls[key]) {
      entry.urls[key] = URL.createObjectURL(new Blob([SVG_OPEN, cell[0], entry.split.head, cell[1], "</svg>"], { type: "image/svg+xml" }));
    }
    return entry.urls[key];
  }

  /* 경로가 .svg인 자소판만 나누는 동안 비워 둔다(wait). 래스터 그림(.png 등)은 받지 않는다. 그 밖(blob:, 확장자 없음 —
   * 작업실이 고친 PNG 자소판 등)은 받아 보되 그동안 자소판 그대로 그린다(편집할 때마다 글자가 깜빡이지 않게). */
  function spriteSheetKind(url, engine) {
    /* Chromium은 file 주소를 fetch로 받지 않고 콘솔 오류를 남긴다. Firefox는 설정에 따라 받는다. */
    if (engine === "blink" && /^file:/i.test(url)) { return ""; }
    var path = String(url).replace(/[?#][\s\S]*$/, "");
    if (/\.svgz?$/i.test(path)) { return "svg"; }
    return /\.(png|apng|jpe?g|gif|webp|avif|bmp|ico)$/i.test(path) ? "" : "unknown";
  }

  /* 이 창의 문서가 Blob 그림을 싣는가(CSP img-src) — 창마다 한 번 아주 작은 SVG로 본다 */
  function spriteBlobImages(view) {
    var key = view || window;
    if (!SPRITE_BLOB_IMAGES.has(key)) {
      var url = URL.createObjectURL(new Blob([SVG_OPEN + ' width="1" height="1"/>'], { type: "image/svg+xml" }));
      var image = new ((view && view.Image) || Image)();
      image.src = url;
      SPRITE_BLOB_IMAGES.set(key, Promise.resolve(typeof image.decode === "function" ? image.decode() : null).then(function () {
        return true;
      }, function () {
        return false;
      }).then(function (ok) {
        URL.revokeObjectURL(url);
        return ok;
      }));
    }
    return SPRITE_BLOB_IMAGES.get(key);
  }

  function spriteCellSheet(source, view) {
    var key = source.key;
    if (SPRITE_CELL_SHEETS.has(key)) { return cacheGet(SPRITE_CELL_SHEETS, key); }
    var engine = spriteCellEngine(view);
    var url = source.url;
    var kind = spriteSheetKind(url, engine);
    if (!kind) { return null; }
    var entry = {
      state: "loading", engine: engine, wait: kind === "svg", split: null, urls: {}, loads: {}, hosts: new Set(), whole: null
    };
    SPRITE_CELL_SHEETS.set(key, entry);
    /* 받기 자체가 실패했는가(HTTP 오류·네트워크) — 그런 칸 문서는 retryFont가 지우고 다시 받는다(0.1.4 탐색 api-36). 받은 뒤의
     * 실패(칸 없음, CSP가 Blob을 막음)는 다시 받아도 같아 남긴다 */
    var fetched = false;
    fetch(url).then(function (response) {
      var type = (response.headers && response.headers.get("content-type")) || "";
      if (!response.ok || (type && !/svg/i.test(type))) {
        if (!response.ok && typeof console !== "undefined" && console.warn) {
          console.warn("font-kku: sprite sheet " + url + " answered " + response.status +
            " — once it is reachable, FontKku.retryFont(host) draws the host again");
        }
        throw new Error("sprite sheet " + response.status + " " + type);
      }
      fetched = true;
      return response.text();
    }).then(function (text) {
      entry.split = splitSpriteSheet(text, source.cols, source.rows, entry.engine);
      var first = entry.split && Object.keys(entry.split.cells)[0];
      /* 필터 없는 6행 이하 .svg 자소판(페이지가 끼운 그림)은 받은 글 그대로 Blob 그림 하나로 칠한다(data-fy-sprite-cell="sheet", 자리·크기는 자소판
       * 그대로). 자소판 주소로 되돌리면 비우는 동안 거둔 CSS 그림을 다시 청해 no-cache 서버·CORS CDN 첫 방문에서 한 왕복 늦고, 그
       * 주소의 그림을 미리 실어 두면 Gecko가 다 받은 그림을 처음 마스크로 칠할 때 자소판 전체를 두 프레임 잇달아 기록해 큰 페이지가
       * 그만큼 더 멈췄다. 새 Blob 그림은 칠한 뒤에 다 실려 한 번 그린다. 문서 밖을 가리키는 자소판(href·url())은 Blob에서 길을 잃어
       * 자소판 그대로 */
      var whole = !first && entry.wait && entry.split && entry.split.whole && !/(?:href\s*=\s*["'](?!#|data:)|url\(\s*(?!["']?\s*(?:#|data:)))/i.test(text);
      if (!first && !whole) { throw new Error("sprite sheet has no cells"); }
      /* 페이지 CSP(img-src)가 blob:을 막으면 칸 그림이 빈칸이 된다 — 창마다 한 번 보고(.svg 자소판을 받았을 때만), 한 칸을
       * 실제로 실어 보고 쓴다. 통째 그림은 미리 싣지 않는다(위) */
      return spriteBlobImages(view).then(function (ok) {
        if (!ok) { throw new Error("blob images blocked"); }
        if (whole) {
          entry.whole = URL.createObjectURL(new Blob([text], { type: "image/svg+xml" }));
          return null;
        }
        var image = new ((view && view.Image) || Image)();
        image.src = spriteCellUrl(entry, first);
        return typeof image.decode === "function" ? image.decode() : null;
      });
    }).then(function () {
      entry.state = entry.whole ? "sheet" : "ready";
    }, function () {
      entry.state = "none";
      entry.failed = !fetched;
      entry.split = null;
      releaseSheetImages(entry);
    }).then(function () {
      var hosts = Array.from(entry.hosts);
      entry.hosts.clear();
      /* 비워 두었던(wait) 노드가 칸이나 자소판을 받았다 — 렌더 알림(font-kku:render)을 다시 내 잰 쪽이 새 그림을 보게 한다 */
      refreshSpriteCells(hosts);
      trimSpriteSheets();
    });
    return entry;
  }

  /* 코어 CSS가 원문 거울(바탕 요소의 직계 [part="sr-source"])에 자소판 변수의 짧은 transition을, 칸을 쓰는 엔진에서는 칸 노드의 ::after에
   * 자소판·행 변수의 transition도 건다(노드 자신의 transition은 페이지·fx·움직임 줄이기 몫으로 둔다). 바탕 요소마다 한 번
   * transitionend를 붙잡아(캡처 — 다른 문서로 옮겨져도 따라간다) 그 칸을 다음 프레임에 다시 맞춘다. 거울 사건(자소판·칸 수,
   * 처음 그려질 때)도 노드까지 다시 본다 — 조상이 display: none인 동안에는 노드 ::after도 transition이 돌지 않아, 그동안
   * 노드에 건 자소판·행 바꿈은 보일 때 거울의 @starting-style로만 알 수 있다. 이 transition 사건은 런타임 몫이라 페이지로
   * 올려 보내지 않는다(조상에서 transitionend를 듣는 페이지 처리기가 제 transition보다 먼저 불렸다). */
  function watchSpriteCells(host) {
    if (typeof host.addEventListener !== "function" || SPRITE_CELL_WATCHED.has(host)) { return; }
    SPRITE_CELL_WATCHED.add(host);
    host.addEventListener("transitionend", spriteCellTransition, true);
    ["transitionrun", "transitionstart", "transitioncancel"].forEach(function (type) {
      host.addEventListener(type, spriteCellQuiet, true);
    });
  }

  /* font-kku보다 먼저 밝힌 페이지 층의 !important 재설정은 코어 CSS의 감시 transition을 이긴다 — 움직임 줄이기 설정이 칠한 뒤
   * 켜지면 감시가 꺼진 채 칸이 남아 그 뒤 자소판 바꿈을 놓쳤다. 설정이 바뀌면 그 문서의 바탕 요소를 다시 칠한다(감시가 꺼졌으면
   * 칸을 거두고 자소판 그대로). 문서마다 한 번, 바탕 요소는 약하게 쥔 REGISTRY에서 찾는다. 클래스로 거는 재설정은 알 수 없다.
   * 움직임 확장의 cycle·shine 마스크 칠(--fy-sprite-paint)도 이 설정을 따라(줄이기에서는 그림 칠) 그릴 때 읽는 값이라, 칸을 쓰지
   * 않는 엔진(WebKit)까지 그림 자소 바탕 요소의 칠을 다시 읽어 바뀐 것만 checkHosts에 넘긴다 — 칠만 바뀌면 관리 DOM·JS 옵션은
   * 그대로 도장과 칸만 고친다(reconcileHostStyle). 나머지는 칸만 다시 칠한다 */
  var SPRITE_CELL_MOTION = new WeakSet();

  function watchSpriteMotion(doc, view) {
    if (!view || typeof view.matchMedia !== "function" || SPRITE_CELL_MOTION.has(doc)) { return; }
    SPRITE_CELL_MOTION.add(doc);
    try {
      view.matchMedia("(prefers-reduced-motion: reduce)").addEventListener("change", function () {
        var hosts = [];
        forEachRegistered(function (each) {
          var state = STATE.get(each);
          if (each.isConnected && each.ownerDocument === doc && state &&
            state.options.fontMeta && state.options.fontMeta.material === "sprite") { hosts.push(each); }
        });
        /* 모두 읽은 뒤 쓴다(스타일 계산 한 번) */
        var repaint = hosts.filter(function (each) {
          return spritePaintOf(computedStyleFor(each)) !== (STATE.get(each).options.fontMeta.spritePaint || "");
        });
        var moved = new Set(repaint);
        var rest = hosts.filter(function (each) { return !moved.has(each); });
        if (repaint.length) { checkHosts(repaint, "restyle"); }
        refreshSpriteCells(rest);
      });
    } catch (error) {
      /* matchMedia 사건 없음 */
    }
  }

  /* 인쇄 매체에서만 자소판을 바꾸는 페이지(@media print)가 있다. 매체가 바뀐 뒤 배치까지 스크립트가 돌지 않으므로, 배치 전에 오는
   * beforeprint에서 굵기 보정 칸의 표시를 떼어 6행 자소판 계약과 필터 보정으로 인쇄하고 끝나면 되돌린다. 인쇄 매체를 흉내 내는
   * 화면(개발자 도구)은 matchMedia로 안다. 문서마다 { printing, media } */
  var SPRITE_PRINT = new WeakMap();

  /* macOS의 Firefox는 CSS 마스크를 종이·PDF에 그리지 못해 마스크로 칠한 글자가 빈칸이나 네모로 나온다. 거기서만 인쇄하는 동안 마스크 칠의
   * 표시를 떼어 자소판 그림을 그대로 찍는다 — 글자 색은 자소판의 색이 된다(filter도 지워지는 엔진이라 색을 입힐 길이 없다). 다른
   * 운영체제의 Firefox는 확인하지 못해 그대로 둔다. Safari는 font-kku.css의 인쇄 규칙이 페이지 색 그대로 찍게 한다 */
  function printsWithoutMasks(view) {
    return /Macintosh.*Firefox\//.test((view.navigator && view.navigator.userAgent) || "");
  }

  function spritePrinting(doc) {
    var print = doc && SPRITE_PRINT.get(doc);
    return Boolean(print && (print.printing || (print.media && print.media.matches)));
  }

  function watchSpritePrint(doc, view) {
    if (!view || typeof view.addEventListener !== "function" || SPRITE_PRINT.has(doc)) { return; }
    var print = { printing: false, media: null };
    SPRITE_PRINT.set(doc, print);
    var each = function (visit) {
      forEachRegistered(function (host) {
        var state = STATE.get(host);
        if (host.isConnected && host.ownerDocument === doc && state &&
          state.options.fontMeta && state.options.fontMeta.material === "sprite") { visit(host, state.options.fontMeta); }
      });
    };
    view.addEventListener("beforeprint", function () {
      print.printing = true;
      var unmask = printsWithoutMasks(view);
      each(function (host, meta) {
        if (unmask) { stampOption(host, "sprite-paint", ""); }
        if (!meta.spriteWeights) { return; }
        meta.spriteWeights = "";
        stampOption(host, "sprite-weights", "");
      });
    });
    view.addEventListener("afterprint", function () {
      print.printing = false;
      each(function (host, meta) {
        if (meta.spritePaint === "mask") { stampOption(host, "sprite-paint", "mask"); }
        scheduleSpriteCells(host);
      });
    });
    try {
      print.media = view.matchMedia("print");
      print.media.addEventListener("change", function () { each(scheduleSpriteCells); });
    } catch (error) {
      /* matchMedia 사건 없음 */
    }
  }

  /* 바탕 요소(사건을 듣는 곳)의 원문 거울이 낸 사건이면 1, 관리 root 안 자모 노드(::after)가 낸 사건이면 2, 아니면 0 */
  function spriteCellEvent(event) {
    var host = event.currentTarget;
    var target = event.target;
    if (!SPRITE_CELL_EVENTS.test(event.propertyName || "") || !target || target === host || !STATE.has(host)) { return 0; }
    if (target === getSrSourceNode(host)) { return 1; }
    var root = getManagedRoot(host);
    return root && root.contains(target) ? 2 : 0;
  }

  function spriteCellQuiet(event) {
    if (spriteCellEvent(event)) { event.stopPropagation(); }
  }

  function spriteCellTransition(event) {
    var kind = spriteCellEvent(event);
    if (!kind) { return; }
    event.stopPropagation();
    scheduleSpriteCells(event.currentTarget);
  }

  /* 바탕 요소의 칸을 다음 프레임에 다시 맞춘다(여럿을 한 번에) */
  function scheduleSpriteCells(host) {
    SPRITE_CELL_DIRTY.add(host);
    if (spriteCellScheduled) { return; }
    spriteCellScheduled = true;
    var run = function () {
      spriteCellScheduled = false;
      var hosts = [];
      SPRITE_CELL_DIRTY.forEach(function (each) {
        if (each.isConnected) { hosts.push(each); }
      });
      SPRITE_CELL_DIRTY.clear();
      refreshSpriteCells(hosts);
    };
    if (typeof requestAnimationFrame === "function") {
      requestAnimationFrame(run);
    } else {
      setTimeout(run, 0);
    }
  }

  /* Blink: 칸 그림을 실었는가 — "ready"·"loading"·"none"(싣지 못함). 처음 물으면 싣기 시작하고, 다 실리면 기다린 바탕 요소를
   * 다시 칠한다. 실은 Image를 쥐고 있어 CSS가 같은 주소를 곧바로 그린다. 마스크 칠은 CSS가 CORS로 청하므로 같은 방식으로
   * 싣는다(방식이 다르면 다시 받는다) */
  function spriteCellLoad(item, url, batch) {
    var entry = item.entry;
    var key = (item.mask ? "cors " : "") + url;
    var load = item.images[key] || entry.loads[key] || RECENT_CELL_LOADS.get(key);
    if (!load) {
      var image = new ((item.view && item.view.Image) || Image)();
      if (item.mask) { image.crossOrigin = "anonymous"; }
      image.src = url;
      load = entry.loads[key] = { state: "loading", image: image, hosts: new Set() };
      Promise.resolve(typeof image.decode === "function" ? image.decode() : null).then(function () {
        load.state = "ready";
      }, function () {
        load.state = "none";
      }).then(function () {
        load.hosts.forEach(function (each) {
          if (each.isConnected) { scheduleSpriteCells(each); }
        });
        load.hosts.clear();
        /* 판에는 해독 중인 요청과 실패 기록만 남긴다. 성공한 Image는 쓰는 글과 최근 묶음이 가지고 있다. */
        if (load.state === "ready") {
          delete entry.loads[key];
        } else {
          RECENT_CELL_LOADS.delete(key);
          load.image = null;
        }
      });
    }
    item.images[key] = load;
    if (HAS_WEAKREF && load.state !== "none") { batch.set(key, load); }
    if (load.state === "loading") { load.hosts.add(item.host); }
    return load.state;
  }

  /* 원문 거울·칸 노드 ::after의 --fy-sprite-url transition이 실제로 도는가 — 페이지가 덮거나, 이름만 남기고 시간을 0으로 덮거나
   * (층 안 !important 재설정), 숨기면(display: none) 바꿈을 알 수 없다. 목록 값은 이름 수만큼 되풀이된다 */
  function spriteWatched(style) {
    var names = String(style.transitionProperty || "").split(",").map(function (name) { return name.trim(); });
    var at = names.indexOf("--fy-sprite-url");
    if (at < 0 || style.display === "none") { return false; }
    var pick = function (value) {
      var list = String(value || "").split(",");
      return String(list[at % list.length] || "").trim();
    };
    var seconds = function (value) {
      var number = parseFloat(value);
      return isNaN(number) ? 0 : /ms$/.test(value) ? number / 1000 : number;
    };
    return Math.max(seconds(pick(style.transitionDuration)), 0) + seconds(pick(style.transitionDelay)) > 0 &&
      pick(style.transitionBehavior) === "allow-discrete";
  }

  /* 칸 그림(Blob)을 칠하는 규칙은 코어 CSS가 아니라 런타임이 만든 스타일시트(CSSStyleSheet)에 둔다 — Gecko는
   * var(--fy-sprite-cell-image)의 그림을 그 var()를 쓴 스타일시트의 출처로 싣는다. 코어 CSS가 다른 출처(README의 jsDelivr
   * 설치)거나 문서 출처가 불투명하면(sandbox iframe) 이 문서가 만든 blob:을 싣지 못해 글자가 비었다. 만든 스타일시트는
   * 문서 출처라 싣는다. 문서마다 하나를 런타임이 시작할 때 문서에, 칸을 칠할 때 바탕 요소의 트리(그림자 루트)에 붙인다
   * (adoptedStyleSheets — 첫 칠 때 문서에 붙이면 이미 계산한 페이지 스타일을 다시 셌다). 이 스타일시트가 없는 트리의 칸 노드는
   * 코어 CSS가 비워 둔다(자소판 전체를 그리면 몇 초 멈춘다). 원문 거울의 --fy-sprite-cells 1도 여기서 주어, 페이지가
   * adoptedStyleSheets를 바꿔 떼거나 바탕 요소가 다른 트리로 옮겨지면 거울 transition(코어 CSS 0)이 다시 칠하고 다시 붙이게
   * 한다. 인쇄는 자소판 그대로(인쇄 매체에서는 감시 transition이 돌지 않는다). Blink는 이 스타일시트를 쓰지 않는다 — var()의 그림을
   * 문서 출처로 실어 코어 CSS(같은 값, Blink 문)가 칠한다. */
  var SPRITE_CELL_RULES = (function () {
    var size = "calc(var(--fy-sprite-cell, 1em) * var(--fy-optical-sprite-zoom, var(--fy-sprite-zoom, 1)))";
    var crop = "var(--fy-optical-sprite-crop-x, var(--fy-sprite-crop-x, 0em)) var(--fy-optical-sprite-crop-y, var(--fy-sprite-crop-y, 0em))";
    var nodes = function (paint, mark) {
      return ["consonant", "vowel", "coda-cluster"].map(function (kind) {
        return ':where(font-kku, .font-kku):is([data-fy-material="sprite"], [data-fy-material="vector"])' + paint +
          '[data-fy-sprite-kinds~="' + kind + '"] [data-sprite-jamo-kind="' + kind + '"]' + mark + ':not([data-fy-vector-cell])';
      }).join(", ");
    };
    var background = ':not([data-fy-sprite-paint="mask"])';
    var mask = '[data-fy-sprite-paint="mask"]';
    var cell = '[data-fy-sprite-cell]:not([data-fy-sprite-cell="sheet"])';
    return ':where(font-kku, .font-kku)[data-fy-material="sprite"][data-fy-upgraded="true"] > [part="sr-source"] { --fy-sprite-cells: 1; } ' +
      "@media not print { " +
      nodes(background, cell) + " { background-image: var(--fy-sprite-cell-image); background-size: " +
      size + " " + size + "; background-position: " + crop + "; } " +
      nodes(mask, cell) + " { mask-image: var(--fy-sprite-cell-image); mask-size: " + size + " " + size + "; mask-position: " + crop + "; } " +
      nodes(background, '[data-fy-sprite-cell="sheet"]') + " { background-image: var(--fy-sprite-cell-image); } " +
      nodes(mask, '[data-fy-sprite-cell="sheet"]') + " { mask-image: var(--fy-sprite-cell-image); } }";
  }());
  var SPRITE_CELL_STYLES = new WeakMap();

  /* 내보내기는 런타임이 만들어 붙인 시트를 페이지가 바꾼 것으로 세지 않는다 */
  function madeStylesheet(doc) {
    return SPRITE_CELL_STYLES.get(doc) || null;
  }

  /* pending이 있으면 붙일 트리만 모은다 — 읽는 동안 붙이면 그 트리 스타일이 무효가 되어 다음 바탕 요소를 읽을 때 스타일을
   * 다시 센다(그림자 루트 200개면 200번) */
  function spriteCellStyles(host, pending) {
    var doc = host.ownerDocument;
    var view = doc && doc.defaultView;
    var root = typeof host.getRootNode === "function" ? host.getRootNode() : doc;
    if (!view || !root || typeof view.CSSStyleSheet !== "function" || !root.adoptedStyleSheets ||
      typeof root.adoptedStyleSheets.indexOf !== "function") { return false; }
    try {
      var sheet = SPRITE_CELL_STYLES.get(doc);
      if (!sheet) {
        sheet = new view.CSSStyleSheet();
        sheet.replaceSync(SPRITE_CELL_RULES);
        SPRITE_CELL_STYLES.set(doc, sheet);
      }
      if (root.adoptedStyleSheets.indexOf(sheet) < 0) {
        if (pending) { pending.set(root, sheet); } else { root.adoptedStyleSheets = root.adoptedStyleSheets.concat([sheet]); }
      }
      return true;
    } catch (error) {
      return false;
    }
  }

  /* 칸만 다시 칠하고(자소판·칸 도착, 움직임 줄이기 바뀜, 예약한 칠) 칸이 바뀐 바탕 요소에 restyle을 알린다 */
  function refreshSpriteCells(hosts) {
    var failures = [];
    runFits("cells", hosts, failures).forEach(function (host) { dispatchRender(host, "restyle"); });
    throwFailures(failures);
  }

  function spriteSource(style) {
    var sheet = String(style.getPropertyValue("--fy-sprite-url") || "").trim();
    /* 절대 주소만 받는다 — @property가 등록되기 전(코어 CSS보다 글꼴 CSS가 먼저 온 자동 불러오기)에는 계산값이 글꼴 CSS의 상대
     * 주소 그대로라 페이지 기준으로 잘못 받는다. 코어 CSS가 오면 다시 칠한다(스타일시트 load). */
    // 계산된 주소의 따옴표를 짝지어 읽는다. 설치 폴더에 괄호나 작은따옴표가 올 수 있다.
    var match = /^url\(\s*(?:"([^"]+)"|'([^']+)'|([^()"'\s]+))\s*\)$/i.exec(sheet);
    var url = match && (match[1] || match[2] || match[3]);
    var cols = parseInt(readIdent(style, "--fy-sprite-cols"), 10);
    var rows = parseInt(readIdent(style, "--fy-sprite-rows"), 10);
    if (!url || !/^[a-z][a-z\d+.-]*:./i.test(url) || /^data:/i.test(url) ||
        readIdent(style, "--fy-sprite-image") || !(cols > 0 && rows > 0)) { return null; }
    return { sheet: sheet, url: url, cols: cols, rows: rows, key: url + "|" + cols + "|" + rows };
  }

  var SPRITE_HINT_LIMIT = 256;

  function spriteCellSlot(node) {
    return (node.dataset.fyPos || "-") + ":" + node.dataset.spriteJamoKind + ":" + node.dataset.spriteJamoIndex;
  }

  /* 옆 자모에 따라 같은 자리의 같은 자모도 다른 행을 쓴다. 한글 음절 번호와 그 안의 자리만
   * 구별한다. 원문이나 노드, URL을 이 표에 남기지 않는다. */
  function spriteGlyphSlot(node) {
    var glyph = node.closest && node.closest('[part="glyph"]');
    var index = glyphSyllableIndex(glyph);
    return index < 0 ? null : index + ":" + node.dataset.fyPos;
  }

  function noteSpriteSlot(table, slot, key) {
    var old = table.get(slot);
    if (old === undefined) { table.set(slot, key); }
    else if (old !== key && old !== null) { table.set(slot, null); }
  }

  /* 같은 음절에서 확인한 칸을 먼저 찾고 처음 보는 음절은 자리·종류·자모로 찾는다.
   * 아직 모르는 칸은 SVG 판 전체를 다시 청하지 않게 비워 둔다. 같은 음절에서도 행이
   * 갈렸거나 그림을 쓸 수 없었으면(null) 짐작하지 않는다. 붙인 뒤에는 모두 다시 확인한다. */
  function prefillSpriteCells(root, source, previous, meta, newTitle) {
    var entry = SPRITE_CELL_SHEETS.get(source.key);
    var wait = entry ? entry.wait && (entry.state === "loading" || entry.state === "ready") :
      spriteSheetKind(source.url, spriteCellEngine(root.ownerDocument.defaultView)) === "svg";
    var hint = entry && entry.state === "ready" && previous && previous.spriteSheet === entry &&
      previous.options.fontMeta.spritePaint === meta.spritePaint && previous.options.fontMeta.spriteWeights === meta.spriteWeights &&
      previous.spriteHint;
    /* 새 바탕은 같은 문서에서 아직 해독한 칸이 살아 있는 동안 자리별 행만 빌린다.
     * 다른 바탕의 음절이나 칸 그림 자체를 따로 잡지 않는다. */
    var active = newTitle && entry && entry.state === "ready" && entry.activeImages && entry.activeImages.deref();
    var images = previous ? previous.spriteImages : active;
    var shared = active && active.slots;
    if (!wait && !hint && !shared) { return; }
    var nodes = root.querySelectorAll("[data-sprite-jamo-kind]");
    for (var i = 0; i < nodes.length; i += 1) {
      var exact = hint ? hint.glyphs.get(spriteGlyphSlot(nodes[i])) : undefined;
      var key = hint && exact === undefined ? hint.slots.get(spriteCellSlot(nodes[i])) : exact;
      if (shared) { key = shared.get(spriteCellSlot(nodes[i])); }
      var cell = key && entry.urls[key];
      if (cell && entry.engine === "blink") {
        var load = images && images[(meta.spritePaint === "mask" ? "cors " : "") + cell];
        if (!load || load.state !== "ready") { cell = null; }
      }
      if (cell || (wait && exact !== null)) {
        nodes[i].style.setProperty("--fy-sprite-cell-image", cell ? 'url("' + cell + '")' : SPRITE_WAIT_IMAGE);
        /* Blink가 나중에 적는 style을 먼저 확정해 칸 표시와의 속성 차례를 지킨다. */
        nodes[i].getAttribute("style");
        nodes[i].setAttribute("data-fy-sprite-cell", cell ? "" : "wait");
      }
    }
    return hint;
  }

  function clearSpriteCell(node) {
    node.style.removeProperty("--fy-sprite-cell-image");
    node.removeAttribute("data-fy-sprite-cell");
  }

  /* 칸을 바꾼(붙이거나 비우거나 뗀) 바탕 요소를 돌려준다 */
  function paintSpriteCells(hosts) {
    var work = [];
    var adopt = new Map();
    var changed = [];
    var recent = [];
    hosts.forEach(function (host) {
      var state = STATE.get(host);
      var doc = host.ownerDocument;
      var view = doc && doc.defaultView;
      if (!state || !host.isConnected || !state.options.fontMeta || state.options.fontMeta.material !== "sprite") { return; }
      watchSpriteMotion(doc, view);
      watchSpritePrint(doc, view);
      /* 칸을 쓰지 않는 엔진(WebKit)도 원문 거울과 표시한 노드의 transition으로 자소판 바꿈을 듣는다(spriteWeightsOf) */
      watchSpriteCells(host);
      var style = computedStyleFor(host);
      /* 페이지가 자소판을 바꿔 끼웠거나 되돌렸으면 굵기 보정 칸의 표시(data-fy-sprite-weights)부터 고친다 — 아래에서 읽는 행이 달라진다 */
      var weights = vectorSetFor(state.options) ? "" : spriteWeightsOf(style, host);
      if (weights !== (state.options.fontMeta.spriteWeights || "")) {
        state.options.fontMeta.spriteWeights = weights;
        state.spriteHint = null;
        stampOption(host, "sprite-weights", weights);
        changed.push(host);
      }
      if (!spriteCellEngine(view)) { return; }
      var root = getManagedRoot(host);
      if (!root || typeof root.querySelectorAll !== "function") { return; }
      var source = spriteSource(style);
      var nodes = root.querySelectorAll("[data-sprite-jamo-kind]");
      /* 바꿈을 알릴 transition이 원문 거울이나 칸 노드 ::after에서 돌지 않으면(페이지가 덮음, 옛 코어 CSS) 칸을 쓰지 않는다 —
       * 자소판 그대로 따라간다. 노드는 첫 노드로 본다 */
      var mirror = getSrSourceNode(host);
      var watched = mirror && spriteWatched(computedStyleFor(mirror)) &&
        (!nodes.length || spriteWatched((view || window).getComputedStyle(nodes[0], "::after")));
      var entry = watched && source ? spriteCellSheet(source, view) : null;
      /* 칠 규칙은 칸(Blob)을 칠할 트리에만 붙인다 — 나누는 동안(wait)은 붙이지 않는다. Blink는 코어 CSS가 칠한다(var()의 그림을
       * 문서 출처로 싣는다 — 스타일시트를 붙이지 않으니 페이지가 adoptedStyleSheets를 바꿔도 칸이 그대로다) */
      if (entry && entry.engine === "gecko" && (entry.state === "ready" || entry.state === "sheet") && !spriteCellStyles(host, adopt)) { entry = null; }
      var previous = state.spriteSheet === entry && state.spriteHint;
      state.spriteSheet = entry;
      var images = state.spriteImages = activeSpriteImages(nodes.length && entry);
      if (entry && entry.state === "loading") { entry.hosts.add(host); }
      var mask = host.getAttribute("data-fy-sprite-paint") === "mask";
      var hint = entry && entry.state === "ready" && nodes.length && !state.options.jamoSet &&
        typeof document !== "undefined" && doc === document ? { slots: new Map(), glyphs: new Map() } : null;
      state.spriteHint = hint;
      if (hint && previous) {
        recent.push({ hint: hint, previous: previous, limit: Math.min(SPRITE_HINT_LIMIT, nodes.length * 2) });
      }
      for (var i = 0; i < nodes.length; i += 1) {
        if (nodes[i].dataset) {
          work.push({ host: host, view: view, mask: mask, node: nodes[i], sheet: source && source.sheet, hint: hint, images: images,
            entry: entry && entry.state !== "none" ? entry : null });
        }
      }
    });
    var refused = [];
    adopt.forEach(function (sheet, root) {
      try {
        root.adoptedStyleSheets = root.adoptedStyleSheets.concat([sheet]);
      } catch (error) {
        refused.push(root);
      }
    });
    /* 읽기를 모은 뒤 쓴다(스타일 계산 한 번). 노드에서 자소판을 바꾼 페이지 CSS(--fy-sprite-url·--fy-sprite-image)는 그대로 둔다 */
    work.forEach(function (item) {
      if (item.entry && refused.length && refused.indexOf(item.host.getRootNode()) >= 0) { item.entry = null; }
      if (!item.entry) { return; }
      var style = computedStyleFor(item.node);
      if (String(style.getPropertyValue("--fy-sprite-url") || "").trim() !== item.sheet || readIdent(style, "--fy-sprite-image")) {
        item.entry = null;
        return;
      }
      var row = parseInt(style.getPropertyValue("--fy-sprite-row"), 10);
      item.row = isNaN(row) ? 0 : row;
    });
    var holding = new Set();
    var batch = new Map();
    work.forEach(function (item) {
      var index = parseInt(item.node.dataset.spriteJamoIndex, 10);
      var whole = item.entry && item.entry.state === "sheet";
      var key = item.entry && item.entry.state === "ready" && !isNaN(index) ? item.row + ":" + index : null;
      var cell = whole ? item.entry.whole : key ? spriteCellUrl(item.entry, key) : null;
      /* Blink는 칸 그림이 다 실린 뒤에 바꾼다 — 그때까지 비워 두고(wait), 싣지 못하면 자소판 그대로 */
      var load = cell && !whole && item.entry.engine === "blink" ? spriteCellLoad(item, cell, batch) : "ready";
      var image = item.node.style.getPropertyValue("--fy-sprite-cell-image");
      var mark = item.node.getAttribute("data-fy-sprite-cell");
      if (item.hint) {
        /* 새 음절이 계속 와도 음절별 표는 상한 안에서만 채우고, 이미 넣은 칸의 충돌은 끝까지 본다. */
        var ready = cell && load === "ready" ? key : null;
        var slot = spriteCellSlot(item.node);
        noteSpriteSlot(item.hint.slots, slot, ready);
        if (ready && item.images && HAS_WEAKREF && slot.length <= 64) {
          /* 같은 자리에 다른 행이 보이면 이 묶음에서는 더 이상 짐작하지 않는다. */
          var slots = item.images.slots || (item.images.slots = new Map());
          if (slots.size < SPRITE_HINT_LIMIT || slots.has(slot)) { noteSpriteSlot(slots, slot, ready); }
        }
        var glyphs = item.hint.glyphs;
        var exact = spriteGlyphSlot(item.node);
        if (exact !== null && (glyphs.size < SPRITE_HINT_LIMIT || glyphs.has(exact))) {
          noteSpriteSlot(glyphs, exact, ready);
        }
      }
      /* 칠만 바뀌어(마스크 ↔ 그림, 움직임 줄이기 설정·꾸밈 클래스) 같은 칸을 다른 방식으로 싣는 중이면 칸을 그대로 둔다 — 비우면(wait)
       * 노드마다 스타일을 한 번 더 셈하고(jasu 6,000노드 0.5초) 비는 동안은 같다. 다 실리면 같은 주소라 쓸 것이 없다 */
      if (load === "loading" && mark === "" && image === 'url("' + cell + '")') {
        holding.add(item.host);
        return;
      }
      if (load !== "ready") { cell = null; }
      if (cell) {
        if (image !== 'url("' + cell + '")') { item.node.style.setProperty("--fy-sprite-cell-image", 'url("' + cell + '")'); }
        if (mark !== (whole ? "sheet" : "")) { item.node.setAttribute("data-fy-sprite-cell", whole ? "sheet" : ""); }
      } else if (item.entry && item.entry.wait && (item.entry.state === "loading" || load === "loading")) {
        /* 칸 문서를 만드는 동안(받기 + 나누기, 수십 ms — Blink는 칸 그림을 싣는 동안까지) 자소판 전체를 그리지 않게 비워 둔다 —
         * 그리면 Gecko가 그 사이 크기마다 문서 전체를 래스터해 몇 초 멈추고, Blink는 노드마다 문서 전체를 기록한다. 투명 그림이라
         * 마스크 칠도 칠이 새지 않는다. 받지 못하면 아래 갈래가 지운다. */
        if (image !== SPRITE_WAIT_IMAGE || item.node.style.getPropertyPriority("--fy-sprite-cell-image")) {
          item.node.style.setProperty("--fy-sprite-cell-image", SPRITE_WAIT_IMAGE);
        }
        if (mark !== "wait") { item.node.setAttribute("data-fy-sprite-cell", "wait"); }
      } else if (mark !== null) {
        clearSpriteCell(item.node);
      } else {
        return;
      }
      if (item.node.getAttribute("data-fy-sprite-cell") !== mark ||
        item.node.style.getPropertyValue("--fy-sprite-cell-image") !== image) {
        if (changed.indexOf(item.host) < 0) { changed.push(item.host); }
      }
    });
    rememberSpriteLoads(batch);
    /* 지금 확인한 칸과 충돌 표시는 덮지 않는다. 남는 자리에는 최근의 칸 번호만 앞에서부터 보탠다. 한두 문장을
     * 오갈 때마다 같은 칸의 스타일을 다시 세지 않게 하되, 글이 짧아지면 옛 칸도 줄인다. */
    recent.forEach(function (item) {
      keepMeasuredSlots(item.hint.slots, item.previous.slots, item.limit);
      keepMeasuredSlots(item.hint.glyphs, item.previous.glyphs, item.limit);
    });
    /* 칸을 그대로 둔 채 기다리던 바탕 요소가 이번에 다 실렸으면 알린다 */
    work.forEach(function (item) {
      if (holding.has(item.host)) {
        SPRITE_CELL_HELD.add(item.host);
      } else if (SPRITE_CELL_HELD.has(item.host)) {
        SPRITE_CELL_HELD.delete(item.host);
        if (changed.indexOf(item.host) < 0) { changed.push(item.host); }
      }
    });
    return changed;
  }


  /* ── §28 모듈 대기열·한글 글꼴 탐지 ── FontKkuJamo 대기열(drainJamoQueue), hasHangulFont(ADR-012) */
  /* Modules may load before the runtime: they push [name, cells, options]
   * onto globalThis.FontKkuJamo. Drain the queue, then make later pushes
   * register directly. */
  function drainJamoQueue(scope) {
    var queue = scope.FontKkuJamo;
    var pending = Array.isArray(queue) ? queue.slice() : [];
    scope.FontKkuJamo = {
      push: function () {
        Array.prototype.forEach.call(arguments, function (entry) {
          registerQueuedJamo(scope, entry);
        });
        return 0;
      }
    };
    pending.forEach(function (entry) {
      registerQueuedJamo(scope, entry);
    });
  }

  /* The global runtime is the canonical one (a second copy reuses it), so a
   * queued set goes to whichever instance window.FontKku is now. */
  function registerQueuedJamo(scope, entry) {
    var api = scope.FontKku && typeof scope.FontKku.registerJamo === "function" ? scope.FontKku : FontKku;
    try {
      api.registerJamo(entry[0], entry[1], entry[2]);
    } catch (error) {
      if (typeof console !== "undefined" && console.warn) {
        console.warn(error.message);
      }
    }
  }

  // ── Device Hangul font probe ───────────────────────────────

  /* Can this browser draw Hangul with a device font? System-material fonts
   * (sebul, gothic and their derived fonts) draw every jamo node with the
   * device's Hangul font, so on a device without one they show tofu; sprite
   * fonts paint their sheet and keep working. The probe compares the glyph
   * box (canvas measureText) of a syllable and of a conjoining jamo with the
   * box of an unassigned code point nearby: a missing glyph is drawn as the
   * same notdef/tofu box (or a same-sized hex box) as the unassigned one, a
   * real glyph is not. Text metrics only — no pixel readback. Returns true or
   * false, or null when it cannot tell (no DOM/canvas, e.g. Node, or an engine
   * without actualBoundingBox metrics). Never runs on its own; the answer is
   * cached per font-family string. */
  var HANGUL_FONT_PROBES = [["가", "힤"], ["ᄀ", "͸"]];
  var DEFAULT_PROBE_FAMILY = '"Apple SD Gothic Neo", "Malgun Gothic", "Noto Sans CJK KR", sans-serif';
  var HANGUL_FONT_CACHE = {};

  function measureGlyphBox(context, char) {
    var metrics = context.measureText(char);
    if (!metrics || typeof metrics.actualBoundingBoxAscent !== "number") {
      return null;
    }
    return [
      metrics.width,
      metrics.actualBoundingBoxLeft,
      metrics.actualBoundingBoxRight,
      metrics.actualBoundingBoxAscent,
      metrics.actualBoundingBoxDescent
    ].map(function (value) {
      return Math.round(value * 10);
    }).join(",");
  }

  function probeHangulFont(family, doc) {
    var context = null;
    try {
      var canvas = doc.createElement("canvas");
      context = canvas && typeof canvas.getContext === "function" ? canvas.getContext("2d") : null;
    } catch (error) {
      context = null;
    }
    if (!context || typeof context.measureText !== "function") {
      return null;
    }
    context.font = "64px " + family;
    for (var i = 0; i < HANGUL_FONT_PROBES.length; i += 1) {
      var glyph = measureGlyphBox(context, HANGUL_FONT_PROBES[i][0]);
      var missing = measureGlyphBox(context, HANGUL_FONT_PROBES[i][1]);
      if (glyph === null || missing === null) {
        return null;
      }
      if (glyph === missing) {
        return false;
      }
    }
    return true;
  }

  function hasHangulFont(options) {
    var opts = options || {};
    var family = opts.fontFamily ? String(opts.fontFamily) : DEFAULT_PROBE_FAMILY;
    var doc = opts.document || (typeof document !== "undefined" ? document : null);
    if (!doc || typeof doc.createElement !== "function") {
      return null;
    }
    if (Object.prototype.hasOwnProperty.call(HANGUL_FONT_CACHE, family) && !opts.document) {
      return HANGUL_FONT_CACHE[family];
    }
    var result = probeHangulFont(family, doc);
    if (result !== null && !opts.document) {
      HANGUL_FONT_CACHE[family] = result;
    }
    return result;
  }

  // ── Public API ─────────────────────────────────────────────

  var FontKku = {
    version: VERSION,
    placementTable: PUBLIC_PLACEMENT_TABLES.atomic,
    placementTables: PUBLIC_PLACEMENT_TABLES,
    layoutProfiles: LAYOUT_PROFILES,
    layoutStability: layoutStability,
    splitFit: splitFit,
    define: define,
    bootstrap: bootstrap,
    render: render,
    refresh: refresh,
    refreshAll: refreshAll,
    retryFont: retryFont,
    loadFont: loadFont,
    fontInfo: fontInfo,
    upgrade: upgrade,
    upgradeAll: upgradeAll,
    decomposeGlyph: decomposeGlyph,
    createTextModel: createTextModel,
    isHangulSyllable: isHangulSyllable,
    renderText: renderText,
    hashSeed: hashSeed,
    applyJamoSeeds: applyJamoSeeds,
    hasHangulFont: hasHangulFont,
    registerJamo: registerJamo,
    registerDesign: registerDesign,
    validateDesign: validateDesign,
    unregisterDesign: unregisterDesign,
    designs: designs,
    planJamo: planJamo,
    /* 짓는 방식(ADR-034): 프리셋 표(모음·받침 나누기 × 조각 깊이)와 조각 깊이 조립식, 차례를 푸는 순수 함수 */
    compositionPresets: deepFreeze({ presets: COMPOSITION_PRESETS, levels: RECIPE_LEVELS }),
    resolveComposition: resolveComposition,
    traceOf: traceOf,
    stagePreview: stagePreview,
    authoringProgress: authoringProgress,
    registerSpriteSheet: registerSpriteSheet,
    jamoSets: jamoSets,
    sourceRange: sourceRange
  };

  /* 내보내기 확장(font-kku-export.js)과의 내부 경계: 호스트에 적용된 디자인의 원천 종류를 요약한다(appliedDesign 경유로 원소 판 경계 보존) */
  function designInspect(host) {
    var state = host ? currentDrawing(host) : null;
    var meta = state && state.options ? state.options.fontMeta : null;
    var design = meta ? appliedDesign(meta) : null;
    if (!design) { return null; }
    var kinds = [];
    visitSourceReferences(design, function (id) {
      var source = design.sources[id];
      if (source && kinds.indexOf(source.kind) < 0) { kinds.push(source.kind); }
    });
    return {
      name: design.name,
      version: design.version || "1.0",
      mode: design.mode,
      isMixed: Boolean(design.isMixed),
      hasGenerator: kinds.indexOf("generator") >= 0,
      hasSprite: kinds.indexOf("sprite") >= 0,
      sourceKinds: kinds
    };
  }

  if (typeof Symbol === "function" && Symbol.for) {
    Object.defineProperty(FontKku, Symbol.for("font-kku.device-fit.v1"), { value: {
      observe: function (host, update) {
        if (!DEVICE_FITS) { DEVICE_FITS = new WeakMap(); }
        if (update) { DEVICE_FITS.set(host, update); } else { DEVICE_FITS.delete(host); }
      },
      reference: function (profile) { return JSON.stringify([LAYOUT_PROFILES[profile], INK_BOXES.standard]); },
      input: deviceFitInput
    } });
    /* fx가 첫 문장을 고르기 전에 원문을 확인한다. 이미 관리하는 바탕에서는 관찰자가
     * 아직 받지 않은 입력만 돌려준다. 안쪽 제목이나 복제한 그림에 덧붙인 글도 읽되
     * 한 번만 준 글과 줄바꿈을 지우거나 이 자리에서 화면을 고치지 않는다. */
    Object.defineProperty(FontKku, Symbol.for("font-kku.fx-source.v1"), { value: function (host) {
      var state = currentDrawing(host);
      if (!state) {
        var drawn = host.dataset && host.dataset.fyUpgraded === "true";
        var nested = !drawn && host.firstElementChild && typeof host.querySelector === "function" && host.querySelector('[data-fy-root="true"]');
        return drawn || nested ? readLiveSource(host, null, false, true) : null;
      }
      /* 다른 창의 전용 태그는 속성을 바꿔도 관찰자가 올 때까지 도장이 그대로다. */
      var changesOnly = state.hostMode !== "custom-element" || isOwnCustomElement(host) || !optionsChanged(host, state);
      return readLiveSource(host, state, changesOnly, true);
    } });
    Object.defineProperty(FontKku, Symbol.for("font-kku.design-inspect.v1"), { value: designInspect });
    Object.defineProperty(FontKku, Symbol.for("font-kku.styles.v1"), { value: { pending: pendingStylesheets, made: madeStylesheet } });
    Object.defineProperty(FontKku, Symbol.for("font-kku.usage.v1"), { value: {
      observe: observeUsage,
      renderAfterMove: function (host, text, preview) {
        outsideJamoProgram();
        return renderWithReason(host, { text: text }, "render", preview);
      },
      has: function (node) { return Boolean(nodeTrace(node)); },
      meta: usageMeta,
      sheet: usageSheet,
      jamo: usageJamo,
      part: usagePart
    } });
    Object.defineProperty(FontKku, Symbol.for("font-kku.dynamic-svg.v2"), { value: {
      bind: bindDynamicProgram,
      status: dynamicHostStatus,
      bindSource: bindDynamicSource,
      sourceStatus: dynamicSourceStatus,
      cell: function (key, cellValue, options) {
        var cells = Object.create(null);
        cells[key] = cellValue;
        return normalizeJamoSetData("generated", cells, Object.assign({ frame: "box" }, options || {})).data;
      },
      setDrawingFlag: function (active) { drawingJamo = Boolean(active); },
      isDrawing: function () { return drawingJamo; }
    } });
  }
  global.FontKku = FontKku;
  drainJamoQueue(global);
  /* Firefox 칸 칠 규칙(SPRITE_CELL_RULES)은 첫 렌더 전에 문서에 붙인다 — 첫 칠 때 붙이면 바탕 요소가 많은 페이지의 스타일을
   * 통째로 다시 세어 첫 그리기가 0.5초쯤 더 멈췄다 */
  try {
    if (typeof document !== "undefined" && document.documentElement && spriteCellEngine(global) === "gecko") {
      spriteCellStyles(document.documentElement);
    }
  } catch (error) {
    /* 첫 칠 때 붙인다 */
  }

  if (typeof module !== "undefined" && module.exports) {
    module.exports = FontKku;
  }

  // ── Script-tag loader ──────────────────────────────────────


  /* ── §29 한 줄 설치 ── data-fonts·data-addons·data-jamo-sets(loadFromScriptTag), 둘째 태그 넘기기, CDN 주소 기준 */
  /* 한 줄 설치: `<script src=".../font-kku.js" data-fonts="sebul neon">`.
   * data-fonts 속성이 있는 classic script로 로드되면 스크립트 URL 기준으로 base CSS
   * (font-kku.css)와 나열한 폰트(profiles/<name>.css)를 loadFont로 붙인다. 이름은
   * 공백·쉼표로 나누고 host의 font 속성과 같은 규칙으로 정규화한다(alias →
   * canonical). 빈 값이면 base CSS만 붙인다. 같은 URL의 link가 이미 있으면 loadFont가
   * 재사용한다. CSS가 모두 도착(또는 실패)할 때까지 관리 root를 가려 조립 전 자모가
   * 보이지 않게 하고(코어 CSS가 오기 전에는 원문만 제자리에 보인다), 늦어도
   * SCRIPT_LOADER_REVEAL_MS 뒤에는 드러낸다. 코어 CSS를 못 받으면 원문만 남는다.
   * ESM import에는 currentScript가 없어 동작하지 않는다 — 번들러는 CSS를 import한다.
   * data-addons="looks motion fx"는 같은 자리의 확장(ADR-017)을 함께 붙인다 — 꾸밈·변주
   * 클래스(font-kku-looks.css), 자모 움직임(font-kku-motion.css), 상호작용(font-kku-fx.js).
   * data-fonts 없이 data-addons나 data-jamo-sets만 있어도 base CSS와 확장·세트 모듈을 붙이고 필요할 때 받기를 켠다
   * (<link>로 CSS를 붙인 페이지도 data-jamo-sets로 세트를 받는다). */
  var SCRIPT_LOADER_REVEAL_MS = 3000;
  var SCRIPT_LOADER_ADDONS = {
    looks: { css: "font-kku-looks.css" },
    motion: { css: "font-kku-motion.css" },
    fx: { js: "font-kku-fx.js" }
  };
  var SCRIPT_LOADER_FONT_NAME = /^[a-z0-9][a-z0-9-]*$/;

  function scriptLoaderFonts(value) {
    var names = [];
    String(value).split(/[\s,]+/).forEach(function (raw) {
      if (!foldFontName(raw)) {
        return;
      }
      var name = normalizeFontName(raw);
      if (SCRIPT_LOADER_FONT_NAME.test(name) && names.indexOf(name) === -1) {
        names.push(name);
      }
    });
    return names;
  }

  /* data-addons 이름 → 붙일 확장. 대소문자를 접고 중복·모르는 이름은 버린다(모르는 이름은 경고). */
  function scriptLoaderAddons(value) {
    var names = [];
    String(value).split(/[\s,]+/).forEach(function (raw) {
      var name = raw.trim().toLowerCase();
      if (!name || names.indexOf(name) !== -1) {
        return;
      }
      if (!Object.prototype.hasOwnProperty.call(SCRIPT_LOADER_ADDONS, name)) {
        if (typeof console !== "undefined" && console.warn) {
          console.warn("font-kku: unknown addon \"" + name + "\" (looks, motion, fx)");
        }
        return;
      }
      names.push(name);
    });
    return names;
  }

  /* defer·async 태그의 src를 실행할 때 다시 읽으면 태그 뒤에 온 <base>로 풀린다 — 브라우저가 태그를 읽을 때 푼 주소로 받은 기록이 있으면
   * 그 주소다 */
  function scriptAddress(script) {
    try {
      var asked = new URL(script.getAttribute("src"), script.ownerDocument.URL).href;
      if (asked !== script.src && performance.getEntriesByName(asked).length) { return asked; }
    } catch (error) { /* 기록이나 문서 주소가 없으면 src 그대로 */ }
    return script.src;
  }

  /* 한 줄 설치 속성 — 셋 가운데 하나라도 있으면 로더가 돈다(data-jamo-sets만 있어도 기본 CSS와 세트 모듈) */
  function scriptLoaderRequested(script) {
    return isScriptTag(script) && typeof script.getAttribute === "function" && Boolean(script.src) &&
      (script.getAttribute("data-fonts") !== null || script.getAttribute("data-addons") !== null ||
        script.getAttribute("data-jamo-sets") !== null);
  }

  /* CDN 짧은 주소(`/npm/@tty.link/font-kku@0.1.9`, `unpkg.com/@tty.link/font-kku`)는 파일 이름이 없다 —
   * 패키지 디렉터리로 보고 그 아래에서 푼다. */
  function scriptLoaderBase(src) {
    var base = new URL(src);
    if (!/\.[cm]?js$/i.test(base.pathname)) {
      base.pathname = base.pathname.replace(/\/?$/, "/");
    }
    return base;
  }

  /* 이 런타임을 실은 스크립트 주소 — 둘째 한 줄 설치 태그의 판이 다르면 그 태그가 부른 글꼴·확장을 이 판 자리에서 받는다 */
  var OWN_SCRIPT = runningScript();
  takeNonce(OWN_SCRIPT);
  var OWN_SCRIPT_SRC = OWN_SCRIPT && OWN_SCRIPT.src ? scriptAddress(OWN_SCRIPT) : null;
  /* 코어 CSS 주소 — 한 줄 설치가 붙인 것. 그림자 트리에 코어를 넣을 때 쓴다(ensureCoreCss) */
  var CORE_CSS_HREF = null;

  /* later: 런타임이 이미 실린 페이지의 둘째 태그(아래 SCRIPT_TAG_HOOK). 문서 전체 가리개를 씌우지 않고(이미 그린 글자가
   * 숨는다 — 새 글꼴을 기다리는 바탕 요소는 필요할 때 받기가 저마다 가린다), 필요할 때 받기 기준 주소가 없을 때만 정한다.
   * from: 태그 대신 이 주소 기준으로 받는다(판이 다른 둘째 태그) */
  function loadFromScriptTag(script, later, from) {
    /* 첫 태그가 끈 받기는 그 태그에 data-fonts 등이 없어도 기억한다 — 뒤 태그가 다시 켜지 않게(0.1.3 탐색 api-3·api-17) */
    if (!later && script && typeof script.getAttribute === "function" && script.getAttribute("data-autoload") === "false") {
      AUTOLOAD.off = true;
    }
    if (!scriptLoaderRequested(script)) {
      return [];
    }
    takeNonce(script);
    var doc = script.ownerDocument || document;
    var base = scriptLoaderBase(from || scriptAddress(script));
    /* font-kku.min.js(jsDelivr는 .min을 붙이면 압축본을 만들어 보낸다)로 실렸으면 CSS·확장·
     * 모듈도 .min 이름으로 받는다. */
    var min = /\.min\.js$/i.test(base.pathname);
    function named(file) {
      return min ? file.replace(/(\.jamo)?\.(css|js)$/, "$1.min.$2") : file;
    }
    if (script.getAttribute("data-autoload") !== "false" && !(later && (AUTOLOAD.base || AUTOLOAD.off))) {
      AUTOLOAD.base = new URL(".", base).href;
      AUTOLOAD.min = min;
    }
    var addons = scriptLoaderAddons(script.getAttribute("data-addons") || "");
    var coreHref = new URL(named("font-kku.css"), base).href;
    if (!CORE_CSS_HREF) {
      CORE_CSS_HREF = coreHref;
    }
    var hrefs = [coreHref].concat(
      scriptLoaderFonts(script.getAttribute("data-fonts") || "").map(function (name) {
        return new URL(named("profiles/" + name + ".css"), base).href;
      }),
      addons.filter(function (name) { return SCRIPT_LOADER_ADDONS[name].css; }).map(function (name) {
        return new URL(named(SCRIPT_LOADER_ADDONS[name].css), base).href;
      })
    );
    /* data-jamo-sets="sprite-system": 벡터 자소 모듈(profiles/<name>.jamo.js)도 붙인다. */
    var jamoSrcs = scriptLoaderFonts(script.getAttribute("data-jamo-sets") || "").filter(function (name) {
      return !JAMO_SETS[name];
    }).map(function (name) {
      return new URL(named("profiles/" + name + ".jamo.js"), base).href;
    }).concat(addons.filter(function (name) { return SCRIPT_LOADER_ADDONS[name].js; }).map(function (name) {
      return new URL(named(SCRIPT_LOADER_ADDONS[name].js), base).href;
    })).filter(function (src) {
      /* 이미 받는 중이거나 받은 모듈(앞 태그·필요할 때 받기)은 다시 붙이지 않는다 */
      var known = autoloadRequests(doc)[src];
      return !known || known.status === "error";
    });
    jamoSrcs.forEach(function (src) {
      autoloadRequests(doc)[src] = { status: "loading" };
    });
    var veil = null;
    if (!later) {
      veil = withNonce(doc.createElement("style"));
      veil.setAttribute("data-font-kku-loader", "");
      veil.textContent = CORELESS_RULE +
        ' :where(font-kku, .font-kku) [part="root"] { visibility: hidden; --fy-ink-visibility: hidden; }';
      (doc.head || doc.documentElement).appendChild(veil);
    }
    /* 인라인 <style>을 막는 쪽(style-src 'self')에서는 <style>의 sheet가 null이다 — 같은 규칙을 만든 스타일시트로 건다 */
    var unveil = veil && veil.sheet === null ? adoptRules(doc, veil.textContent) : null;
    var pending = hrefs.length + jamoSrcs.length;
    var coreLoaded = false;
    var revealed = false;
    var timer = setTimeout(reveal, SCRIPT_LOADER_REVEAL_MS);
    /* 코어 CSS가 아직이거나 실패했으면 원문만 보이는 규칙을 남긴다 — 늦게라도 오면 그때 마저 뗀다 */
    function reveal() {
      clearTimeout(timer);
      revealed = true;
      if (!veil) {
        return;
      }
      if (unveil) {
        unveil();
        unveil = coreLoaded ? null : adoptRules(doc, CORELESS_RULE);
      }
      if (coreLoaded) {
        if (veil.parentNode) { veil.parentNode.removeChild(veil); }
      } else {
        veil.removeAttribute("data-font-kku-loader");
        veil.textContent = CORELESS_RULE;
      }
    }
    function settle() {
      pending -= 1;
      if (pending === 0) {
        reveal();
      }
    }
    hrefs.forEach(function (href) {
      loadFont(href, { root: doc }).then(function () {
        if (href === coreHref) {
          coreLoaded = true;
          if (revealed) { reveal(); }
        }
        settle();
      }, function (error) {
        if (typeof console !== "undefined" && console.warn) {
          console.warn(error.message);
        }
        settle();
      });
    });
    jamoSrcs.forEach(function (src) {
      var tag = withNonce(doc.createElement("script"));
      var blocked = setScriptUrl(tag, src);
      tag.async = false;
      var request = autoloadRequests(doc)[src];
      request.node = tag;
      var setMatch = /\/([^/]+)\.jamo(?:\.min)?\.js$/.exec(new URL(src).pathname);
      function failed(error) {
        if (autoloadRequests(doc)[src] !== request) { settle(); return; }
        if (tag.parentNode) { tag.parentNode.removeChild(tag); }
        if (setMatch) {
          failAutoload(doc, src, setMatch[1], "jamo-set", error);
        } else {
          autoloadRequests(doc)[src] = { status: "error", error: error };
          if (typeof console !== "undefined" && console.warn) {
            console.warn(error.message);
          }
        }
        settle();
      }
      tag.addEventListener("load", function () {
        if (autoloadRequests(doc)[src] !== request) { settle(); return; }
        if (setMatch && !JAMO_SETS[setMatch[1]]) {
          failed(new Error("font-kku: module did not register " + setMatch[1]));
          return;
        }
        request.status = "ready";
        settle();
      });
      tag.addEventListener("error", function () {
        failed(new Error("font-kku: script " + src + " failed to load"));
      });
      if (blocked) { failed(blocked); } else { (doc.head || doc.documentElement).appendChild(tag); }
    });
    return hrefs.concat(jamoSrcs);
  }

  /* 둘째 한 줄 설치 태그(블로그 글·위젯마다 붙인 태그) — 그 사본은 맨 위에서 이 런타임을 넘겨받고 끝나므로, 자기 태그를
   * 이 고리로 넘긴다. 같은 판이면 그 태그 주소로, 판이 다르면 이 런타임을 실은 주소로 글꼴·확장·세트를 받는다(다른 판 CSS를
   * 섞지 않는다). 심볼은 Symbol.for라 사본끼리 같다 */
  if (typeof Symbol === "function") {
    Object.defineProperty(FontKku, Symbol.for("font-kku.scriptTag"), {
      value: function (script, version) {
        return loadFromScriptTag(script, true, version !== VERSION && OWN_SCRIPT_SRC ? OWN_SCRIPT_SRC : null);
      }
    });
  }

  if (typeof document !== "undefined") {
    loadFromScriptTag(OWN_SCRIPT);
  }


  /* ── §30 공개 객체와 내보내기 ── FontKku 객체, window·module.exports, 자동 bootstrap */
  /* Consumers that only need the pure text/model APIs can set
   * `globalThis.FontKkuConfig = { bootstrap: false }` before loading the
   * runtime, then call `FontKku.bootstrap(root)` explicitly if needed. */
  if (typeof document !== "undefined" && shouldAutoBootstrap()) {
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", function () {
        bootstrap(document);
      }, { once: true });
    } else {
      bootstrap(document);
    }
  }
})(typeof window !== "undefined" ? window : globalThis);
