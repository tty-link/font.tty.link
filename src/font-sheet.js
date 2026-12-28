/* 내 문장으로 고른 견본 한 개. 페이지의 미리보기 DOM, 다른 견본이나 바깥 URL은 옮기지 않는다. */
(function () {
  "use strict";

  function load(src) {
    return new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = src;
      script.onload = () => { script.remove(); resolve(script.fontKkuSheet); };
      script.onerror = () => { script.remove(); reject(new Error(src)); };
      document.head.append(script);
    });
  }

  function escaped(text) {
    return text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
  }

  function styleLink(url) {
    return '<link rel="stylesheet" href="' + url + '">';
  }

  async function profile(id, assets) {
    const simple = assets["profiles/" + id + ".css"];
    if (simple) return styleLink(simple);
    const data = await load("./font-sheets/" + id + ".js");
    const packed = Uint8Array.from(atob(data), ch => ch.charCodeAt(0));
    const stream = new Blob([packed]).stream().pipeThrough(new DecompressionStream("gzip"));
    const sheet = await new Response(stream).json();
    if (sheet.id !== id || !sheet.css) throw new Error(id);
    // 큰 자소판은 CSS URL 길이 한도를 넘을 수 있다. 사본을 열 때마다 문서 안에서 만든 주소를 쓴다.
    return [
      "<script>",
      "(sheet => {",
      "  const style = document.createElement('style');",
      "  let css = sheet.css;",
      "  if (sheet.svg) {",
      "    const url = URL.createObjectURL(new Blob([sheet.svg], { type: 'image/svg+xml' }));",
      "    css = css.replaceAll('./' + sheet.id + '.svg', url);",
      "  }",
      "  style.textContent = css;",
      "  document.head.append(style);",
      "})(" + JSON.stringify(sheet).replaceAll("<", "\\u003c") + ");",
      "</script>"
    ].join("\n");
  }

  async function documentFor(sample) {
    if (!window.FontKkuTitleAssets) await load("./device-runtime.local.js");
    const assets = window.FontKkuTitleAssets;
    const credits = escaped(assets.LICENSE) + "\n\n" + escaped(assets["THIRD_PARTY_NOTICES.md"]);
    return [
      "<!doctype html>", '<html lang="ko">', '<meta charset="utf-8">',
      '<meta name="viewport" content="width=device-width, initial-scale=1">',
      "<title>" + escaped(sample.name) + " — 폰꾸 견본</title>",
      styleLink(assets["font-kku.css"]),
      await profile(sample.id, assets),
      sample.look ? styleLink(assets["font-kku-looks.css"]) : "",
      '<script data-autoload="false" src="' + assets["font-kku.js"] + '"></script>',
      "<style>body { margin: 7vw; overflow-wrap: anywhere; color: " + sample.color + "; }</style>",
      sample.content,
      '<template id="licenses"><pre>' + credits + "</pre></template>",
      "</html>"
    ].join("\n");
  }

  function bind(button, status, current) {
    if (!window.DecompressionStream) {
      button.hidden = true;
      status.textContent = "이 브라우저는 한 파일로 받기를 지원하지 않아요.";
      return;
    }
    button.addEventListener("click", async () => {
      const sample = current();
      if (!sample || button.disabled) return;
      button.disabled = true;
      status.textContent = "고른 글꼴과 문장을 담고 있어요.";
      try {
        const html = await documentFor(sample);
        if (current()?.content !== sample.content) {
          status.textContent = "견본이 바뀌었어요. 다시 눌러 주세요.";
          return;
        }
        window.FontKkuSite.download("폰꾸-견본-" + sample.id + ".html", html);
        status.textContent = "이 HTML은 인터넷 없이 열 수 있어요.";
      } catch {
        status.textContent = "글꼴을 담지 못했어요. 다시 눌러 주세요.";
      } finally {
        button.disabled = false;
      }
    });
  }

  window.FontKkuSheet = { bind };
})();
