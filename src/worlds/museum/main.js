WorldStage.define("museum", ctx => {
  const { state, frame } = ctx;
  const exhibits = [
    ["", "한글을 이루는 작은 모양을 한 칸씩 펼쳐 보세요."],
    [FontKkuWorlds.topics.build.cells.join(" "), "여덟 칸이 한 벌의 출발점입니다. ㆍ는 모음의 짧은 획으로도 쓰여요."],
    ["", "긴 선 곁에 짧은 획을 놓으면 ㅏ와 ㅗ가 됩니다."],
    ["가 갓 곰 꿈 봄", "첫소리와 가운뎃소리에 받침을 더해 한 칸에 모읍니다."]
  ];
  // 전시 순서는 임시 견본이다. 입력하거나 다른 세계에서 돌아오면 내 문장을 보인다.
  let index = 0;
  // ㆍ를 텍스트로 쓰면 시스템 글꼴의 점이 된다. 편집기에 쓰는 여덟 칸을 그대로 꺼내 놓는다.
  function displayCells() {
    const row = document.createElement("div");
    row.className = "wh-exhibit";
    row.setAttribute("role", "img");
    row.setAttribute("aria-label", index === 1 ? "한글의 여덟 칸 " + exhibits[1][0] :
      "ㅣ에 짧은 획을 더해 ㅏ, ㅡ에 짧은 획을 더해 ㅗ");
    function cell(key) {
      const svg = ctx.cell(key);
      svg.dataset.originCell = key;
      return svg;
    }
    if (index === 1) {
      for (const key of FontKkuWorlds.topics.build.cells) row.append(cell(key));
    } else {
      for (const [stem, vowel] of [["ㅣ","ㅏ"],["ㅡ","ㅗ"]]) {
        const formula = document.createElement("span");
        const result = document.createElement("span");
        result.className = "font-kku";
        result.dataset.jamoSet = "claude-brush-1";
        result.dataset.size = "1.3em";
        result.textContent = vowel;
        formula.append(cell(stem), "+", cell("ㆍ"), "→", result);
        row.append(formula);
      }
    }
    ctx.exhibit(row);
    if (index === 2) FontKku.upgradeAll(row);
  }
  function render(edited) {
    if (edited) index = 0;
    frame.dataset.exhibit = String(index);
    ctx.explain(exhibits[index][1]);
    ctx.setAction(["여덟 칸 펼치기","모음 만들기","음절로 모으기","내 문장으로"][index]);
    frame.classList.toggle("upright", !!state.upright);
    if (index === 1 || index === 2) return displayCells();
    ctx.show(exhibits[index][0] || ctx.text);
    if (index) ctx.example();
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

window.WorldFilm?.define("museum", {
  example: "엄마 고마워",
  cues: [
    [0, "내가 그린 모양 몇 개로 ‘엄마 고마워’를 써 볼게요."],
    [2.4, "가로선과 동그라미 두 모양을 돌리고 늘려 한글을 조립해요."],
    [5, "기울여 쓴 ㅁ을 한 칸 더 보태면,"],
    [7.6, "내가 쓴 ㅁ 하나가 ‘엄마 고마워’ 세 곳에 남아요."]
  ],
  setup({root, text, cell, motion}) {
    root.innerHTML = `
      <div class="letter-paper">
        <span>사월의 어느 날</span>
        <div class="letter-first"></div><div class="letter-now"></div>
        <span class="letter-seal"></span>
      </div>
      <div class="letter-guide"><i></i><i></i><i></i></div>`;
    root.querySelector(".letter-seal").append(cell("ㅁ", "product-three"));
    const parts = root.querySelectorAll(".letter-guide i");
    ["ㅡ", "ㅇ", "ㅁ"].forEach((key, i) => parts[i].append(cell(key, "product-three")));
    // 두 줄을 따로 놓아 ‘엄’의 받침과 ‘마’의 첫소리를 동시에 볼 수 있게 한다.
    for (const [selector, set] of [[".letter-first", "product-two"], [".letter-now", "product-three"]]) {
      const target = root.querySelector(selector);
      for (const phrase of ["엄마", "고마워"]) {
        const host = text(target, phrase, {set, size:"16cqw"});
        host.style.display = "block";
      }
    }
    const ease = "cubic-bezier(.22,1,.32,1)";
    motion(root.querySelector(".letter-paper"), [{rotate:"-12deg", translate:"0 12%"}, {rotate:"-6deg",translate:"0 0"}], 0, 1.3, ease);
    const old = root.querySelector(".letter-first");
    const next = root.querySelector(".letter-now");
    motion(old, [{opacity:.17}, {opacity:1,offset:.3}, {opacity:1,offset:.92}, {opacity:0}], 0, 6.6);
    motion(next, [{opacity:0}, {opacity:1}], 6.15, .46);
    const path = parts[2].querySelector("path");
    path.setAttribute("pathLength", "1");
    path.style.strokeDasharray = "1";
    motion(path, [{strokeDashoffset:"1"}, {strokeDashoffset:"0"}], 4.65, 1.2);
    motion(root.querySelector(".letter-seal"), [{opacity:0,scale:"1.9"}, {opacity:1,scale:"1"}], 7.8, .45, ease);
    next.querySelectorAll('[data-cell="ㅁ"]').forEach((svg, i) => {
      motion(svg, [{color:"#392a20"}, {color:"#b5331c"}], 6.28 + i*.42, .6);
    });
  }
});
