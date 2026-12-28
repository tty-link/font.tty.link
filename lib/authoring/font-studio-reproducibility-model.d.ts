/* 다시 만들 때 견줄 재료 목록. 구현은 font-studio-reproducibility-model.js. */
declare namespace FontStudioReproducibilityModel {
  interface Resource { kind: string; id: string; fingerprint: string | null; revision: string | null; }
  interface ResourceInput { kind: string; id: string; text?: string | null; fingerprint?: string | null; revision?: string | null; }
  interface Manifest {
    format: string; version: number; runtime: { version: string | null; layouts: Record<string, string> }; resources: Resource[];
  }
  interface Item { kind: string; id: string; status: string; saved: unknown; current: unknown; [detail: string]: unknown; }

  const FORMAT: string;
  const VERSION: number;
  const MAX_RESOURCES: number;
  function fingerprint(text: string): string;
  function capture(options?: { runtime?: any; resources?: ResourceInput[] }): Manifest;
  function normalize(input: unknown): { ok: boolean; manifest: Manifest | null; errors: Array<{ code: string; path: string; message: string }> };
  function compare(saved: unknown, current: unknown, deviceVariants?: any): { status: string; items: Item[]; sameDependencies: boolean };
}
export = FontStudioReproducibilityModel;
export as namespace FontStudioReproducibilityModel;
