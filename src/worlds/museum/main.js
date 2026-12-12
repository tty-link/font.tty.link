WorldStage.define("museum", ctx => {
  const { state, frame } = ctx;
  const exhibits = [
    ["", "한글을 이루는 작은 모양을 한 칸씩 펼쳐 보세요."],
    ["ㄱ ㄴ ㅁ ㅅ ㅇ ㆍ ㅡ ㅣ", "여덟 칸이 한 벌의 출발점입니다. ㆍ는 모음의 짧은 획으로도 쓰여요."],
    ["ㅣ ㆍ ㅏ　 ㅡ ㆍ ㅗ", "긴 선 곁에 짧은 획을 놓으면 ㅏ와 ㅗ가 됩니다."],
    ["가 갓 곰 꿈 봄", "첫소리와 가운뎃소리에 받침을 더해 한 칸에 모읍니다."]
  ];
  // 전시 순서는 임시 견본이다. 입력하거나 다른 세계에서 돌아오면 내 문장을 보인다.
  let index = 0;
  function render(edited) {
    if (edited) index = 0;
    ctx.show(exhibits[index][0] || ctx.text);
    if (index) ctx.example();
    frame.dataset.exhibit = String(index);
    ctx.explain(exhibits[index][1]);
    ctx.setAction(["여덟 칸 펼치기","모음 만들기","음절로 모으기","내 문장으로"][index]);
    frame.classList.toggle("upright", !!state.upright);
    // 세로쓰기를 지원하기 전 패키지에서도 글자는 바로 세운다.
    if (state.upright) {
      const text = exhibits[index][0] || ctx.text;
      const glyphs = typeof Intl.Segmenter === "function"
        ? Array.from(new Intl.Segmenter("ko").segment(text), s => s.segment) : Array.from(text);
      const side = Math.max(1, Math.ceil(Math.sqrt(glyphs.length)));
      const cols = [];
      for (let i = 0; i < glyphs.length; i += side) {
        const col = document.createElement("div");
        for (const ch of glyphs.slice(i, i + side)) {
          const host = document.createElement("span");
          host.className = "font-kku";
          host.dataset.jamoSet = "claude-brush-1";
          host.dataset.size = "min(" + Math.floor(80/side) + "cqw," + Math.floor(150/side) + "px)";
          host.textContent = ch === " " ? "　" : ch;
          col.append(host);
        }
        cols.push(col);
      }
      ctx.slot.replaceChildren(...cols);
      FontKku.upgradeAll(ctx.slot);
    }
  }
  const toggle = ctx.control("세로로 읽기", () => {
    state.upright = !state.upright;
    toggle.textContent = state.upright ? "가로로 읽기" : "세로로 읽기";
    render();
  });
  if (state.upright) toggle.textContent = "가로로 읽기";
  return {render,action() {
    index = (index + 1) % exhibits.length;
    render();
    ctx.animate(ctx.slot,[{opacity:0},{opacity:1}],{duration:700});
  }};
});
