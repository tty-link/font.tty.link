/// <reference path="./authoring/dom-names.d.ts" />
/** 선택형 기기 글꼴 맞춤과 검수 도구. 제작 계약 후보. */
declare namespace FontKkuDevice {
  type Role = "choseong" | "jung-main" | "jong-main";
  type LayoutCase = "right:none" | "right:single" | "bottom:none" | "bottom:single";
  type Status = "off" | "common" | "unavailable" | "pending" | "applied" | "unchanged" | "partial";
  type Range = [number, number];
  interface Ref { id: string; revision: string }
  interface Layout { profile: string; revision: string; basis: string }
  interface Source {
    request: string;
    aliases: string[];
    local: string[];
    weight: number;
    measuredWeight: number;
    style: "normal";
    stretch: "normal";
  }
  interface Coverage {
    role: Role;
    jamo: string;
    drawn: string;
    cases?: LayoutCase[];
    /** 100px에서 왼쪽, 위, 오른쪽, 아래, 잉크 픽셀 수와 전진폭(1/100px)의 구간. */
    ranges: [Range, Range, Range, Range, Range, Range];
  }
  interface Adjustment { dx: number; dy: number; sx: number; sy: number }
  interface Rule {
    id: string;
    match: { role: Role; jamo?: string; jamos?: string[]; drawn?: string; case?: LayoutCase };
    adjust: Partial<Adjustment>;
    reason: string;
  }
  interface Entry extends Ref {
    label: string;
    layout: Layout;
    source: Source;
    depth: { vowel: "split"; coda: "whole" };
    sizes: number[];
    cases: LayoutCase[];
    baseFit: "current" | "weight";
  }
  interface Table extends Entry {
    schema: 1;
    coverage: Coverage[];
    rules: Rule[];
    evidence: { review: string; controls: string; scope: string; recheck: string; approved: true; method: "ink-100-v1" };
  }
  interface Preview {
    mode: "current" | "weight" | "adjustment" | "weight-adjustment" | "contain";
    rules?: (Omit<Rule, "reason"> & { reason?: string })[];
  }
  interface Part {
    role: string;
    jamo: string;
    drawn: string | null;
    weight: number;
    measuredWeight: number | null;
    rules: string[];
    adjust: Adjustment | null;
  }
  interface Glyph {
    index: number;
    source: string;
    case: string;
    status: Exclude<Status, "partial" | "off">;
    reason: string;
    ref: Ref | null;
    parts: Part[];
  }
  interface Report {
    status: Status;
    reason: string;
    refs: Ref[];
    preview: boolean;
    glyphs: Glyph[];
  }
  interface API {
    reference(profile: string): Layout;
    validate(table: unknown): { ok: boolean; errors: { path: string; message: string }[] };
    register(table: Table): Ref;
    unregister(id: string, revision: string): boolean;
    list(): Entry[];
    table(id: string, revision: string): Table | null;
    attach(host: HTMLElement, refs: readonly Ref[]): Report;
    /** 검수 화면에서만 시험용 규칙을 대조한다. 등록·저장되지 않는다. */
    preview(host: HTMLElement, options: Preview): Report;
    detach(host: HTMLElement): Report;
    refresh(host: HTMLElement, options?: { retry?: boolean }): Report;
    inspect(host: HTMLElement): Report;
    subscribe(host: HTMLElement, callback: (report: Report) => void): () => void;
  }
}
declare const FontKkuDevice: FontKkuDevice.API;
declare global {
  interface Window { FontKkuDevice: FontKkuDevice.API; }
}
export = FontKkuDevice;
export as namespace FontKkuDevice;
