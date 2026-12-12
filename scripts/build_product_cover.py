"""Take a 1200 × 630 link preview from the built site. Uses only the local universe intro."""

from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
CSS = """
.k-header, .wh-header, .wh-bottom { display: none !important }
.wh-cover, .wh-cover .wh-hero { height: 630px }
.wh-cover .wh-hero { position: relative; padding: 0; gap: 0 }
.wh-home .wh-hero .wh-visual { width: 100%; margin-left: 1.1rem }
.wh-lead h1 { font-size: 76px; line-height: 1.12 }
.wh-lead p { font-size: 30px; margin-top: 33px }
.wh-lead p strong { color: #edff8f }
.wh-hero .k-brand { position:absolute; top:44px; left:0; scale:1.3; transform-origin:0 0; color:#fff }
.wh-hero .k-brand-name span { color:#cdd6ff }
.orbit-label { font-size:20px }
"""


if __name__ == "__main__":
    with sync_playwright() as tools:
        browser = tools.chromium.launch()
        page = browser.new_page(viewport={"width":1200, "height":630}, reduced_motion="reduce")
        page.goto((ROOT / "dist/index.html").as_uri() + "#world=universe")
        page.wait_for_selector('.wf-player[data-ended="true"] .orbit-word [part~=jongseong]')
        page.evaluate("""document.querySelector(".wh-hero").append(document.querySelector(".k-brand"))""")
        page.add_style_tag(content=CSS)
        page.evaluate("document.fonts.ready")
        page.locator(".wh-cover").screenshot(path=ROOT / "src/product-cover.png")
        browser.close()
