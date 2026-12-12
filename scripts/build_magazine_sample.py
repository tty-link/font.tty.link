"""Regenerate the two-glyph TTF shown in the magazine intro from the installed package."""
from base64 import b64decode
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
LIB = ROOT / "node_modules/@tty.link/font-kku"
WORLDS = ROOT / "src/worlds"


def build():
    with sync_playwright() as browser:
        instance = browser.chromium.launch()
        page = instance.new_page()
        page.set_content('<!doctype html><html lang="ko"><body></body></html>')
        for css in ("font-kku.css", "profiles/sebul.css"):
            page.add_style_tag(path=LIB / css)
        for js in ("font-kku.js", "font-kku-export.js"):
            page.add_script_tag(path=LIB / js)
        page.add_script_tag(path=WORLDS / "stage.js")
        data = page.evaluate("""async () => {
          const id = 'product-three';
          const set = WorldStage.setOf(id);
          document.body.style.setProperty('--fy-element-width', set.width);
          const {ttf, report} = await FontKkuExport.exportFont({
            font:'sebul', jamoSet:id, familyName:'FontKku Magazine Sample',
            postscriptName:'FontKku-Magazine-Sample', text:'가을', date:new Date('2026-12-12T00:00:00Z')
          });
          if (report.glyphs !== 2 || report.partial.length || report.missing.length) throw Error('Bad magazine sample');
          return btoa(String.fromCharCode(...ttf));
        }""")
        instance.close()
    return b64decode(data)


if __name__ == "__main__":
    (WORLDS / "magazine/autumn.ttf").write_bytes(build())
