(() => {
  "use strict";
  // Capture before drawing. A saved copy must contain neither the generated DOM
  // and its object URLs nor drafts from the other three cards.
  const original = "<!doctype html>\n" + document.documentElement.outerHTML;
  const get = id => document.getElementById(id);
  const {cards, fonts} = JSON.parse(get("bank").textContent);
  const saved = JSON.parse(get("saved").textContent);
  const first = Object.keys(cards)[0];
  const segmenter = globalThis.Intl?.Segmenter && new Intl.Segmenter("ko", {granularity: "grapheme"});
  const count = text => segmenter ? Array.from(segmenter.segment(text)).length : Array.from(text).length;
  const snapshots = new Map();
  const loading = new Map();
  const limits = {title: 8, line: 24};
  let active, revision = 0, composing = false;

  function defaults(key) {
    const {title, line, fonts} = cards[key];
    return {title, line, font: Object.keys(fonts)[0], seed: 0};
  }
  if (saved && Object.hasOwn(cards, saved.card) && Object.hasOwn(cards[saved.card].fonts, saved.font)) {
    snapshots.set(saved.card, {title: saved.title, line: saved.line, font: saved.font, seed: saved.seed});
  }
  function setStatus(message, ready = false) {
    get("message").textContent = message;
    get("paper").setAttribute("aria-busy", String(!ready));
    document.body.toggleAttribute("data-ready", ready);
    get("save").disabled = get("print").disabled = !ready || window.top !== window;
    get("zoom").disabled = !ready && get("detail").hidden;
  }
  function loadFont(id) {
    if (loading.has(id)) return loading.get(id);
    const promise = (async () => {
      const {svg, css} = fonts[id];
      // Some sprites exceed browser CSS token limits as a data URL.
      const packed = Uint8Array.from(atob(svg), ch => ch.charCodeAt(0));
      const stream = new Blob([packed]).stream().pipeThrough(new DecompressionStream("gzip"));
      const bytes = await new Response(stream).arrayBuffer();
      const url = URL.createObjectURL(new Blob([bytes], {type: "image/svg+xml"}));
      try {
        const img = new Image();
        img.src = url;
        await img.decode();
        const style = document.createElement("style");
        style.textContent = css.replaceAll('"./' + id + '.svg"', '"' + url + '"');
        document.head.append(style);
      } catch (error) {
        URL.revokeObjectURL(url);
        throw error;
      }
    })().catch(error => {
      loading.delete(id);
      throw error;
    });
    loading.set(id, promise);
    return promise;
  }
  function host(parent, value, size) {
    const node = document.createElement("font-kku");
    node.setAttribute("font", value.font);
    node.setAttribute("size", size);
    if (value.seed) {
      node.setAttribute("jamo-seeds", "");
      node.setAttribute("seed", "card-" + value.seed);
    }
    node.textContent = value.title;
    parent.replaceChildren(node);
    FontKku.upgrade(node);
    if (!FontKku.fontInfo(node)?.loaded) throw new Error("missing profile");
    return node;
  }
  function proof(value) {
    if (!get("detail").hidden) host(get("detail"), value, "144");
  }
  // Measure at a fixed scale. Rounding the initial viewport's pixel width
  // into the fitted size makes a resized card differ from a reopened copy.
  function draw(value) {
    get("ink").classList.remove("plain");
    const style = getComputedStyle(get("paper"));
    const boxWidth = parseFloat(style.getPropertyValue("--w"));
    const boxHeight = parseFloat(style.getPropertyValue("--h")) * 600 / 888;
    const title = host(get("ink"), value, "100");
    const rect = title.getBoundingClientRect();
    const scale = Math.min(boxWidth / rect.width, boxHeight / rect.height);
    title.setAttribute("size", (96 * scale) + "cqw");
    FontKku.refresh(title);
    const line = get("caption");
    line.textContent = value.line;
    line.style.fontSize = "100px";
    const maxWidth = boxWidth * (active === "snack" ? .8 : .96);
    const range = document.createRange();
    range.selectNodeContents(line);
    const width = range.getBoundingClientRect().width;
    line.style.fontSize = Math.min(3.4, 100 * maxWidth / (width || 1)) + "cqw";
    proof(value);
  }
  async function update() {
    const current = ++revision;
    const value = snapshots.get(active);
    let error = "";
    for (const [name, max] of Object.entries(limits)) {
      const field = get(name);
      value[name] = field.value;
      const length = count(value[name].normalize("NFC"));
      get("limit-" + name).textContent = length + " / " + max + "자";
      const invalid = length > max || (name === "title" && !value.title.trim());
      field.setAttribute("aria-invalid", String(invalid));
      if (invalid && !error) error = length > max
        ? "입력한 글이 길어요. " + max + "자 안으로 고쳐 주세요." : "제목에 한 글자 이상 써 주세요.";
    }
    value.font = get("font").value;
    const spec = cards[active];
    get("hint").textContent = spec.fonts[value.font];
    get("face").textContent = fonts[value.font].name + " · " + value.font;
    get("seed").textContent = value.seed ? "씨앗 " + value.seed : "기본 기울기";
    if (error) {
      get("ink").replaceChildren();
      get("caption").textContent = "";
      get("detail").replaceChildren();
      setStatus(error);
      return;
    }
    setStatus(loading.has(value.font) ? "" : "글꼴을 준비하고 있어요.");
    try {
      await loadFont(value.font);
      if (current !== revision) return;
      draw(value);
      setStatus(/[가-힣ㄱ-ㅎㅏ-ㅣ]/.test(value.title.normalize("NFC")) ? "" : "한글을 넣으면 제목 글꼴의 차이를 볼 수 있어요.", true);
    } catch {
      if (current !== revision) return;
      get("ink").classList.add("plain");
      get("ink").textContent = value.title;
      get("caption").textContent = "";
      get("detail").replaceChildren();
      setStatus("글꼴을 읽지 못했어요. 다른 글꼴을 고르거나 최신 브라우저에서 다시 열어 주세요.");
    }
  }
  function open(key) {
    active = key;
    const card = cards[key];
    if (!snapshots.has(key)) snapshots.set(key, defaults(key));
    const current = snapshots.get(key);
    const title = card.label;
    get("art-name").textContent = title;
    get("paper").dataset.card = get("detail").dataset.card = key;
    get("art").replaceChildren(get("art-" + key).content.cloneNode(true));
    for (const btn of get("types").children) btn.setAttribute("aria-pressed", String(btn.value === key));
    get("primary").textContent = card.fields[0];
    get("secondary").textContent = card.fields[1];
    get("title").value = current.title;
    get("line").value = current.line;
    get("font").replaceChildren(...Object.keys(card.fonts).map(id => new Option(fonts[id].name, id)));
    get("font").value = current.font;
    update();
  }
  function save() {
    if (get("save").disabled) return;
    const data = JSON.stringify({card: active, ...snapshots.get(active)}).replaceAll("<", "\\u003c");
    const page = original.replace(/(<script type="application\/json" id="saved">)[^<]*/, (_, start) => start + data);
    const url = URL.createObjectURL(new Blob([page], {type: "text/html;charset=utf-8"}));
    const link = document.createElement("a");
    link.href = url;
    link.download = "font-kku-" + active + ".html";
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
  }
  for (const [key, card] of Object.entries(cards)) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.value = key;
    const index = document.createElement("span");
    index.setAttribute("aria-hidden", "true");
    index.textContent = String(get("types").children.length + 1).padStart(2, "0");
    btn.append(index, card.label);
    btn.onclick = () => open(key);
    get("types").append(btn);
  }
  for (const input of [get("title"), get("line")]) {
    input.addEventListener("compositionstart", () => {
      composing = true;
      revision++;
      setStatus("한글 조합을 마치면 미리보기가 바뀌어요.");
    });
    input.addEventListener("compositionend", () => { composing = false; update(); });
    input.addEventListener("input", e => {
      if (!composing && !e.isComposing && input.value !== snapshots.get(active)[input.id]) update();
    });
  }
  get("font").onchange = update;
  get("shuffle").onclick = () => { snapshots.get(active).seed++; update(); };
  get("reset").onclick = () => { snapshots.delete(active); open(active); };
  get("zoom").onclick = () => {
    const detail = get("detail");
    detail.hidden = !detail.hidden;
    get("zoom").setAttribute("aria-pressed", String(!detail.hidden));
    get("zoom").textContent = detail.hidden ? "획 크게 보기" : "큰 견본 닫기";
    get("zoom").disabled = !document.body.hasAttribute("data-ready");
    proof(snapshots.get(active));
  };
  get("save").onclick = save;
  get("show").onclick = () => {
    get("art-name").focus({preventScroll: true});
    get("art-name").scrollIntoView({block: "start"});
  };
  get("print").onclick = () => window.print();
  if (window.top !== window) get("help").textContent = "인쇄하고 사본을 받으려면 ZIP을 풀고 index.html을 브라우저에서 직접 여세요.";
  open(saved && snapshots.has(saved.card) ? saved.card : first);
})();
