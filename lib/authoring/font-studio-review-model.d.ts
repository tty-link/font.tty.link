/* 사람의 검수 기록. 구현은 font-studio-review-model.js. */
declare namespace FontStudioReviewModel {
  type Verdict = "pass" | "needs-fix" | "hold";
  type Status = Verdict | "unreviewed" | "stale";
  interface Sample { id: string; title?: string; text: string; }
  interface Actor { kind: string; id: string | null; }
  interface Current { fingerprint: string; render?: string | null; [detail: string]: unknown; }
  interface Entry {
    /** 판정을 지우고 메모만 남긴 기록이면 null */
    status: Verdict | null; fingerprint: string; render: string | null; text: string; note: string; at: string | null;
    reference: unknown; previous: unknown; actor?: Actor; [detail: string]: unknown;
  }
  interface State { version: number; selected: string; customText: string; records: Record<string, Entry>; [detail: string]: unknown; }
  /** 작업실 프로젝트(font-kku-font-project). */
  interface Project { font: Record<string, any>; design?: unknown; material?: unknown; [detail: string]: unknown; }

  const VERSION: number;
  const SAMPLES: Array<Required<Sample>>;
  const VERDICTS: Verdict[];
  const LABELS: Record<Status, string>;

  function verdict(value: unknown): Verdict | undefined;
  function normalize(value?: unknown): State;
  /** 이 판이 읽지 못하는 더 새 판의 검수 기록인가 */
  function newer(value: unknown): boolean;
  /** 저장할 기록. 연 기록이 더 새 판이고 아무것도 적지 않았으면 연 것 그대로 돌려준다. */
  function toSave(value: State, opened?: unknown): State;
  function fingerprint(project: Project, runtime?: any): string;
  function legacyFingerprint(project: Project, environment?: any): string;
  function renderSignature(lines: any): string;
  function samples(value: State): Sample[];
  function needsRender(record: Entry | null | undefined, current: Current, text: string): boolean;
  function status(record: Entry | null | undefined, current: Current, text: string): Status;
  function mark(value: State, sample: Sample, current: Current, verdictValue: Verdict | null, note?: string, at?: string, actor?: Actor): State;
  function adopt(record: Entry, current: Current): Entry;
  function actorOf(value: unknown): Actor | null;
}
export = FontStudioReviewModel;
export as namespace FontStudioReviewModel;
