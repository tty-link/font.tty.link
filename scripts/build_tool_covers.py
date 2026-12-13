"""Regenerate static 1200 × 630 link cards using only the examples in the built tool directory."""

from pathlib import Path

from playwright.sync_api import sync_playwright


ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "src/tool-covers"
CSS = """
body {margin:0; padding:0; width:1200px; height:630px; background:#faf8f2; overflow:hidden}
.k-header, footer, #apps > :not(.k-apps, svg), .dir-share, .dir-studio, .dir-item h2, .dir-item p {display:none !important}
.k-brand {position:absolute; top:57px; left:64px; scale:1.55; transform-origin:left top}
#apps {margin:0; padding:0; max-width:none}
#apps .k-apps {position:absolute; inset:0 0 0 auto; margin:0; padding:0; display:grid; gap:0; width:600px;
  grid-template: 100% / 100%; align-items:stretch}
#apps .k-app-card {display:block; height:100%; background:none; margin:0; padding:0; border:none; box-shadow:none; transform:none}
#apps .k-app-preview {height:100%; aspect-ratio:auto; border:none; border-radius:0}
#apps .dir-ai-font {align-items:center}
#apps .dir-ai-font > span {margin-top:30%}
#apps .dir-ai-font i {margin-bottom:28%}
#apps .dir-sign {background-size:9px 9px}
#apps .dir-type {gap:3.3cqw}
#apps .dir-type kbd {font-size:6cqw}
body.all #apps .k-apps {grid-template:repeat(5,minmax(0,1fr)) / repeat(2,minmax(0,1fr))}
body.all #apps .dir-ai-font > span {margin-top:8%}
body.all #apps .dir-ai-font i {margin-bottom:7%}
body.all #apps .dir-sign {background-size:5px 5px}
article[hidden] {display:none !important}
.copy {position:absolute; left:64px; top:125px; width:490px; height:380px; display:flex;
  flex-direction:column; justify-content:center; gap:25px; word-break:keep-all; text-wrap:balance; color:#1a2b24}
.copy h1 {font:800 83px/1.1 var(--k-sans); letter-spacing:-.065em; margin:0}
.copy h1::after {content:"."; color:#c13b21}
.copy p {margin:0; font:550 31px/1.46 var(--k-sans); letter-spacing:-.04em; color:#43574c; width:468px}
.web {position:absolute; left:64px; bottom:50px; font:540 23px/1.4 var(--k-mono); color:#496050}
"""
PREPARE = """() => {
  document.body.append(document.querySelector('.k-brand'));
  const box = document.createElement("section");
  box.className = "copy";
  box.append(document.createElement("h1"),document.createElement("p"));
  const web = document.createElement("span");
  web.className = "web";
  web.textContent = 'font.tty.link';
  document.body.append(box, web);
  return Array.from(document.querySelectorAll('.dir-item [data-app]'), el=>el.dataset.app);
}"""
RENDER = """async id => {
  const directory = id === 'apps';
  document.body.classList.toggle('all', directory);
  for(const el of document.querySelectorAll('.dir-item')) {
    el.hidden = !(directory || el.querySelector('[data-app]').dataset.app === id);
  }
  const text = part => document.getElementById(part + '-' + id).textContent;
  document.querySelector('.copy h1').textContent = directory ? '폰꾸 도구 모음' : text("open");
  document.querySelector('.copy p').textContent = directory
    ? '나만의 한글 글꼴을 만들고, 글을 쓰고, 마음을 나눠요.' : text("info");
  await document.fonts.ready;
  await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
  const box=document.querySelector('.copy');
  if (box.scrollHeight > box.clientHeight || box.scrollWidth > box.clientWidth ||
      !document.querySelector('.dir-item:not([hidden]) .k-app-preview')?.offsetHeight) {
    throw Error("Preview does not fit: " + id);
  }
}"""


def main():
    OUT.mkdir(exist_ok=True)
    with sync_playwright() as tools:
        browser = tools.chromium.launch()
        page = browser.new_page(viewport={"width": 1200, "height": 630}, reduced_motion="reduce", locale="ko-KR")
        page.goto((ROOT / "dist/apps.html").as_uri())
        page.wait_for_selector(".k-app-preview font-kku [part~=jamo]")
        page.add_style_tag(content=CSS)
        ids = page.evaluate(PREPARE)
        for name in ["apps", *ids]:
            page.evaluate(RENDER, name)
            page.screenshot(path=OUT / (name + ".png"))
        browser.close()


if __name__ == "__main__":
    main()
