/* 조립식 목록. 원천은 spec/jamo-recipes.json과 spec/authoring-stages.json이다. */
declare namespace FontStudioRecipeCatalog {
  /** `jamo`를 놓거나, `jamo` 없이 남은 획(`strokes`)을 가리킨다. */
  interface Part { id: string; jamo?: string; strokes?: string; [detail: string]: unknown; }
  interface Recipe { id: string; target: string; operation: string; parts: Part[]; [detail: string]: unknown; }
  type Stage = "origin8" | "basic24" | "full40";

  const versions: { recipes: string; stages: string };
  const operations: Record<string, string>;
  const recipes: Recipe[];
  /** 자모마다 기본으로 쓰는 조립식 id */
  const defaults: Record<string, string>;
  const history: Record<string, string>;
  const derivationOnly: Record<string, string>;
  const origins: { base: string[]; added: Record<string, string>; [detail: string]: any };
  const strokeOrder: Record<string, string[]>;
  const levels: { pieces: Record<string, string>; [level: string]: any };
  const dot: string;
  const stages: Record<Stage | "helperOnly", string[]>;
  const roles: Record<string, string[]>;
  const modernShapes51: string[];
}
export = FontStudioRecipeCatalog;
export as namespace FontStudioRecipeCatalog;
