/// <reference path="./authoring/dom-names.d.ts" />
/* Types for font-kku-export.js (ADR-015): 폰꾸가 조립한 한글을 글꼴 파일로 내보낸다. */
declare namespace FontKkuExport {
  /** 픽셀 좌표(y 아래) 또는 칸 단위(0–100) 점 */
  type Point = [number, number];
  type Contour = Point[];

  interface ExportOptions {
    /** 글꼴 id(sprite-system, pixel, sebul, gothic, …). 그 글꼴 CSS가 문서에 실려 있어야 한다 —
     * 런타임이 필요할 때 받는 중이면 도착을 기다린다. 그림 자소판·벡터 자소 세트·원소 획(sebul·gothic·malang·jikgyeol)·
     * 칸 계약 그림 세트(jamoSet pilgi-box 등, 재료 svg)가 글꼴 파일이 된다(2026-11-06). 기기 글꼴(device) 재료는
     * `EXPORT_UNSUPPORTED_FACE`로 거절한다. 디자인으로 그린 원소·그림 세트 바탕 요소는 0.1.4 다음 판부터 내보낸다(0.1.4는
     * `EXPORT_DESIGN_UNSUPPORTED`).
     * 비우면(주지 않음·null·빈 문자열) 그 문서에서 글꼴을 밝히지 않은 `<font-kku>`가 그리는 대로 내보낸다 — 기본 세벌식
     * (sebul-cases-v1)이고 페이지 `--fy-layout`을 따른다(0.1.4 다음 판부터, 0.1.4는 `font`가 꼭 있어야 한다). `font: "sebul"`은
     * 글꼴을 밝힌 sebul(네모꼴)이다. 글꼴 이름 기본값은 `font-kku`, PostScript 이름은 `FontKku-Default`. `font: "auto"`는 비운 것과
     * 같다. 글꼴 이름 기본값도 같으며 ExportReport에는 글꼴 id를 넣지 않는다. */
    font?: string | null;
    /** 등록된 디자인 이름(`FontKku.registerDesign`, ADR-025) — 측정 바탕 요소마다 페이지 수준 `--fy-design`으로 걸어 그 디자인이 조립한
     * 대로 내보낸다(작업실 미리보기와 같은 글꼴, 0.1.4 다음 판부터). 표본에 그 디자인이 걸리지 않으면(등록되지 않음·이름 문법·그림 자소
     * 재료·페이지가 덮음) `EXPORT_DESIGN_UNSUPPORTED`(error.design·error.designStatus). 글꼴 디자인(mode "font")은 기기 글꼴 재료라
     * `EXPORT_UNSUPPORTED_FACE`다. 혼합 디자인은 `EXPORT_MIXED_UNSUPPORTED`, 생성기를 참조하면
     * `EXPORT_DYNAMIC_UNSUPPORTED`다. 그 밖의 디자인 JSON(객체)을 넘기면 `EXPORT_DESIGN_UNSUPPORTED`(문자 매핑이 들었으면
     * `EXPORT_GLYPH_MAPPING_UNSUPPORTED`)로 거절한다 — 먼저 등록하고 이름을 넘긴다. 비우면(주지 않음·null·빈 문자열) 글꼴 CSS·root가
     * 정하는 디자인 그대로다. PostScript 이름 기본값에 `-<design>`이 붙는다. */
    design?: string | null | object;
    /** 자모 세트 이름(jamo-set). 자소판 계약 세트면 자모별 SVG 칸을, 칸 계약 세트(frame "box")면 원소 재료 자리의 그림을 그린다.
     * 등록되지 않았으면 `EXPORT_JAMO_SET_NOT_LOADED`. 등록한 세트의 적용 여부는 report.jamoSet에 담는다. */
    jamoSet?: string;
    /** 이 글자만 내보낸다(NFC로 맞춘 뒤 한글 음절·호환 자모만 — 나머지는 report.skipped). 주지 않으면
     * (undefined·null) 한글 음절 11,172자와 호환 자모 51자. 빈 문자열처럼 한글이 없으면 `EXPORT_NO_HANGUL`. */
    text?: string | null;
    familyName?: string;
    /** ASCII PostScript 이름. 기본 이름 FontKku-<font>에는 실제로 적용한 그림 세트와 요청한 디자인 이름만 붙인다. */
    postscriptName?: string;
    /** 모양 이름(기본 "Regular"). "Bold"·"Italic"·"Bold Italic"이면 파일의 모양 표시(fsSelection·macStyle)도 맞춘다. 같은 글꼴의
     * 보통체와 함께 설치하려면 postscriptName도 따로 준다 — 기본 이름은 모양 이름을 따르지 않는다. */
    styleName?: string;
    version?: string;
    copyright?: string;
    /** 굵기(OS/2 usWeightClass). 기본 400, styleName이 Bold면 700. */
    weightClass?: number;
    /** 칸 래스터 크기(px, 정수, 기본 256). 클수록 외곽선이 정밀하고 느리다. */
    cellSize?: number;
    /** 벡터 자소 획 굵기(칸 단위). 기본은 세트 굵기. */
    stroke?: number;
    /** 자소판 주소를 바꿔 쓴다(작업실에서 고친 자소판의 blob 주소 등). */
    sheet?: string;
    /** 버릴 작은 조각의 넓이(칸 단위², 기본 0.6, 내장 ascii는 0.12). 질감 자소판은 키운다. */
    minArea?: number;
    /** 외곽선 단순화 허용 오차(글자 단위 1/1000 em, 기본 4, 내장 ascii는 1.3). */
    tolerance?: number;
    /** 측정용 바탕 요소를 붙일 곳(작업실 미리보기의 shadow root 등). `transform`으로 가로세로를 다르게 늘이거나 돌린 요소의 안은 피한다.
     * 글자가 그만큼 휜다. */
    root?: Node;
    document?: Document;
    date?: Date;
    onProgress?(fraction: number, stage: "layout" | "outline" | "done"): void;
  }

  interface ExportReport {
    /** jamoSet을 요청한 경우만 반환한다. applied는 파일에 실제로 윤곽이 들어간 세트의 정규화된 이름이다.
     * 칸 계약이 다르거나 디자인이 다른 재료를 썼거나 선택한 글자에 쓴 그림이 없으면 null이고 사유를 status에 담는다. */
    jamoSet?: { requested: string } & (
      | { applied: string; status: null }
      | { applied: null; status: "JAMO_SET_FRAME_MISMATCH" | "JAMO_SET_OVERRIDDEN_BY_DESIGN" | "JAMO_SET_UNUSED" }
    );
    /** 글꼴에 든(그려진) 글자 수 — 공백 셋은 세지 않는다. 0이면 exportFont가 `EXPORT_NO_GLYPHS`로 거절한다. */
    glyphs: number;
    cells: number;
    clipped: number;
    /** 원소·그림 세트 재료에서 문맥 잘림(clip-path)을 적용하지 못한 획 묶음 수 — 0.1.4 다음 판부터 `inset(…)`은 마디의 칸 좌표로 옮겨
     * 볼록 사각형으로 자르므로(잘린 칸은 report.clipped에 든다) inset이 아닌 모양만 센다. 자소판·벡터 세트에서는 0 */
    unclipped: number;
    /** 파일에 든 글자의 경계가 hhea·usWin 한계를 넘을 때만 반환한다. count는 해당 글자 수, examples는 처음 다섯 자까지,
     * above·below는 위·아래로 각각 가장 많이 벗어난 거리(1em = 1000)다. 실제로 잘리는지는 쓰는 앱과 줄 간격에 달려 있다. */
    verticalOverflow?: { count: number; examples: string[]; above: number; below: number };
    /** 칸이 없거나 칸 그림이 비어 내보내지 못한 글자(글꼴에 매핑하지 않아 다른 글꼴로 대체된다) */
    missing: string[];
    /** 파일에 들어갔지만 일부 자모 칸이 빠진 글자. key는 자소판·벡터 세트의 행과 자모(예: "r1-ㅏ") 또는 그림 세트의 칸 이름.
     * empty는 문맥 잘림 전에 추적한 외곽선이 없음, unavailable은 칸을 읽을 자소판 주소가 없음. 개별 마디와 문맥 잘림은 제외한다. */
    partial: { char: string; cells: { key: string; reason: "empty" | "unavailable" }[] }[];
    /** text에서 한글 음절·호환 자모가 아니라 넣지 않은 글자(영문·숫자·기호, 공백 제외) */
    skipped: string[];
  }

  /** exportFont가 파일을 만들 수 없을 때 던지는 오류의 code. */
  type ExportErrorCode =
    /** text에 한글 음절(U+AC00–D7A3)·호환 자모가 없다(빈 문자열 포함, NFC로 맞춘 뒤) */
    | "EXPORT_NO_HANGUL"
    /** 묶음 사이에 측정한 시트·글꼴 변수나 디자인·그림 세트가 바뀌었다. 글꼴과 무관한 `<style>`을 더해도 멈춘다. 작업이 끝날 때까지
     * 같은 상태를 유지하고 다시 내보내거나, 코어와 글꼴 CSS를 따로 실은 그림자 트리를 `root`로 준다. 측정 상자를 페이지가
     * 지우거나(`body` 다시 그리기 등) 그 상자를 담은 요소를 `display: none`으로 숨겨도(탭 바꾸기 등) 이 코드다 — 페이지가 비우거나
     * 숨기지 않는 요소를 `root`로 준다. */
    | "EXPORT_SOURCE_CHANGED"
    /** 구조화 문자 후보·잠금을 글꼴 파일로 출력할 수 없다. */
    | "EXPORT_GLYPH_MAPPING_UNSUPPORTED"
    /** 정적 글꼴 파일로 보낼 수 없는 혼합 디자인. */
    | "EXPORT_MIXED_UNSUPPORTED"
    /** 문장에 나타나지 않는 역할이나 대체 경로를 포함해 동적 생성기를 참조하는 디자인. */
    | "EXPORT_DYNAMIC_UNSUPPORTED"
    /** options.design이 디자인 JSON(객체)이거나, design 이름을 줬는데 표본 바탕 요소에 그 디자인이 걸리지 않았다(error.design·
     * error.designStatus). 0.1.4까지는 디자인으로 그린 원소·그림 세트 바탕 요소도 이 코드였다 — 0.1.4 다음 판부터 내보낸다 */
    | "EXPORT_DESIGN_UNSUPPORTED"
    /** 그 글꼴 CSS가 문서(root)에 없다 — 필요할 때 받기가 실패했거나 꺼졌거나, 글꼴 id 오타 */
    | "EXPORT_FONT_NOT_LOADED"
    /** jamoSet이 등록되지 않았다(profiles/<set>.jamo.js·FontKku.registerJamo) */
    | "EXPORT_JAMO_SET_NOT_LOADED"
    /** 재료가 글꼴 파일이 되지 않는다 — error.face: "device"(기기 글꼴 글자) · "system". 원소 획(element)·칸 계약 그림 세트(svg)는
     * 2026-11-06부터 내보낸다 */
    | "EXPORT_UNSUPPORTED_FACE"
    /** 쓰는 칸 그림에 잉크가 없다(빈 자소판, 읽지 못한 자소판). 처음부터 `display: none`인 `root`도 자리를 잴 수 없어 이 코드다 */
    | "EXPORT_NO_GLYPHS"
    /** 칸 그림이나 자소판을 열거나 읽지 못했다. 직접 그린 자모와 그림 세트는 `data:` 그림으로 읽으므로 CSP `img-src`에
     * `data:`가 있어야 한다. 다른 출처의 자소판은 그 서버가 `Access-Control-Allow-Origin`을 보내야 한다(jsDelivr·unpkg는 보낸다).
     * `file://`로 연 페이지에서는 읽지 못할 수 있다. 까닭은 message에 있다. */
    | "EXPORT_IMAGE_FAILED";

  interface ExportError extends Error {
    name: "FontKkuExportError";
    code: ExportErrorCode;
    /** 넘긴 글꼴 id — font를 비웠으면 null */
    font: string | null;
    jamoSet: string | null;
    /** EXPORT_UNSUPPORTED_FACE: 그 글꼴이 그리는 재료 */
    face?: string | null;
    /** EXPORT_DESIGN_UNSUPPORTED(design 이름을 준 경우): 넘긴 디자인 이름 */
    design?: string | null;
    /** EXPORT_DESIGN_UNSUPPORTED(design 이름을 준 경우): 표본 바탕 요소의 `fontInfo().designStatus`(DESIGN_NOT_REGISTERED 등). 걸리지
     * 않았는데 까닭이 없으면(다른 디자인이 걸림) null */
    designStatus?: string | null;
    /** EXPORT_NO_HANGUL: 넣지 않은 글자 */
    skipped?: string[];
    /** EXPORT_NO_GLYPHS: 그리지 못한 글자 */
    missing?: string[];
  }

  /** 내보낸 바이트. 그대로 Blob·File·Response·FontFace에 넣는다(TypeScript 5.7부터 `Uint8Array<ArrayBuffer>`). */
  type Bytes = ReturnType<Uint8ArrayConstructor["from"]>;

  interface ExportResult {
    ttf: Bytes;
    /** CompressionStream이 없으면 null */
    woff: Bytes | null;
    report: ExportReport;
  }

  interface Component {
    cell: string;
    a: number;
    b: number;
    c: number;
    d: number;
    e: number;
    f: number;
  }

  interface FontSpec {
    familyName?: string;
    postscriptName?: string;
    styleName?: string;
    version?: string;
    copyright?: string;
    /** 기본 400, styleName이 Bold면 700 */
    weightClass?: number;
    date?: Date;
    /** 기준선 아래로 내려가는 한계(글자 단위의 양수). 비우면 280. 주면 hhea·OS/2 win·typo가 모두 위 1000, 아래 이 값, 줄 사이 0이 된다 */
    descent?: number;
    /** codepoint → advance(글자 단위). 비우면 공백 500, 전각 공백 1000. exportFont는 화면의 띄어쓰기 폭을 넣는다 */
    spaces?: Record<number, number>;
    cells: { name: string; contours: Contour[] }[];
    /** advance는 글자 폭(글자 단위, 비우면 1000) */
    glyphs: { codepoint: number; advance?: number; components: Component[] }[];
  }

  interface API {
    /** 브라우저 전용. 그릴 글자가 하나도 없으면 {@link ExportError}(code)로 거절한다. */
    exportFont(options?: ExportOptions): Promise<ExportResult>;
    /** 브라우저 전용 */
    download(bytes: Uint8Array, filename: string, document?: Document): void;
    traceAlpha(alpha: ArrayLike<number>, width: number, height: number, options?: { threshold?: number }): Contour[];
    simplify(points: Contour, epsilon: number): Contour;
    clipToRect(points: Contour, rect: [number, number, number, number]): Contour;
    /** 볼록 다각형(점 차례 아무 쪽)으로 자르기 — 획 묶음의 문맥 잘림을 돌아간 마디의 칸 좌표로 옮긴 사각형(2026-11-07) */
    clipToConvex(points: Contour, quad: Contour): Contour;
    outlineFromAlpha(alpha: ArrayLike<number>, size: number, options?: { threshold?: number; minArea?: number; tolerance?: number }): Contour[];
    buildTrueType(spec: FontSpec): Bytes;
    /** TTF·OTF 바이트 하나를 WOFF 1.0으로. 글꼴이 아니면 TypeError, CompressionStream이 없으면 null */
    toWoff(ttf: Uint8Array): Promise<Bytes | null>;
    /** 칸 위 = y 880, 아래 = y −120 (글자 단위) */
    readonly CELL_TOP: number;
  }
}

declare const FontKkuExport: FontKkuExport.API;

declare global {
  interface Window {
    FontKkuExport: FontKkuExport.API;
  }
}

export = FontKkuExport;
export as namespace FontKkuExport;
