/* 테마 표. 원천은 spec/themes.json이다. */
declare namespace FontKkuThemes {
  interface Entry { name: string; summary?: string; [detail: string]: any; }
  interface Theme { name: string; font: string; look?: string; motion?: string; tone?: string; use?: string; [detail: string]: any; }
  interface Recipe { font: string; classes: string[]; seed: string | number | null; [detail: string]: any; }

  const axes: Array<Entry & { id: string }>;
  const lineup: { featured: string[]; groups: Record<string, string[]>; [detail: string]: any };
  const fonts: Record<string, Entry & { sampleSize?: number }>;
  const textures: Record<string, Entry>;
  const looks: Record<string, Entry>;
  const variations: Record<string, Entry>;
  const motions: Record<string, Entry>;
  const interactions: Record<string, Entry>;
  const tones: Record<string, { name: string; background: string; ink: string; [detail: string]: any }>;
  const themes: Record<string, Theme>;
  const recipes: Record<string, Recipe>;
}
export = FontKkuThemes;
export as namespace FontKkuThemes;
