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
  title: "이 글씨로 쓴 적 없는 말",
  duration: 19,
  example: "내일의 꿈",
  cues: [
    [0, "‘꿈’ 한 자가 걸려 있습니다. 이 글씨로 ‘내일’도 쓸 수 있을까요?"],
    [3.4, "현판 곁의 여덟 칸은 직접 그려도, AI에게 맡겨도 됩니다."],
    [6.6, "닳은 ㅇ 한 칸을 잇자 ‘일’과 ‘의’의 획이 함께 돌아옵니다."],
    [10.6, "폰꾸는 이 여덟 칸으로 한글 11,172자를 조립합니다."],
    [13.6, "웹 전시 제목에서 ㅇ만 붉게 물들여 띄워 봅니다."],
    [16.5, "움직이는 글을 복사해도 ‘내일의 꿈’은 그대로 남습니다."]
  ],
  setup({root, text, cell, motion}) {
    const set = "claude-brush-1";
    const find = s => root.querySelector(s);
    const silk = "cubic-bezier(.57,0,.22,1)";
    const repeat = (n,fn) => Array.from({length:n},(_,i) => fn(i)).join("");
    root.innerHTML = `
      <div class="mu-gallery">
        <div class="mu-wood">
          <svg class="mu-inlay" viewBox="0 0 320 268" fill="none" stroke="#d7ab61">
            <path d="M28 8H292L312 28V240L292 260H28L8 240V28Z" stroke-width="3"/>
            <path d="M32 17H288L303 32V236L288 251H32L17 236V32Z" stroke-width="7" stroke="#9e4832"/>
            <path d="M38 25H282L295 38V230L282 243H38L25 230V38Z" stroke-width="2"/>
            ${repeat(4,i => `<g transform="translate(${i%2?320:0} ${i>1?268:0}) scale(${i%2?-1:1} ${i>1?-1:1})">
              <path d="M25 88H37V63H63V37H89M25 78H53V53H78V25M33 45H45V33H33Z" stroke-width="3"/>
              <circle cx="17" cy="17" r="3" fill="#e3b867"/>
            </g>`)}
          </svg>
          <div class="mu-gilt"></div>
        </div>
        <div class="mu-tray"><div class="mu-caption">원형 여덟 칸</div><div class="mu-blocks"></div></div>
        <div class="mu-dust">${repeat(30,i => `<i style="left:${i*37%100}%;top:${i*i*3%97}%"></i>`)}</div>
      </div>

      <div class="mu-desk">
        <div class="mu-dial">
          <svg viewBox="-100 -100 200 200" stroke="#cfb079" fill="none" stroke-width=".6">
            <circle r="98"/><circle r="84"/><circle r="68" stroke-dasharray="1 4"/>
            ${repeat(72,i => `<path transform="rotate(${i*5})" d="M0 -96V-${i%6 ? 92 : 86}"/>`)}
            <path d="M0 -83V83M-83 0H83" opacity=".27"/>
          </svg>
          <div class="mu-sample"></div>
        </div>
        <div class="mu-proof"></div>
        <div class="mu-hand"><svg viewBox="0 0 240 22">
          <path fill="#ae6328" d="M51 3L225 6Q237 11 225 16L51 19Z"/>
          <path fill="#f0c183" d="M51 5L225 8L224 10L51 9Z"/>
          <path fill="#131512" d="M0 11C17 13 17 -6 50 4V18C24 29 21 13 0 11ZM40 2H76V20H40Z"/>
          <path d="M43 3V19M49 3V19M69 3V19M73 3V19" stroke="#e6bc77" stroke-width="2"/>
        </svg></div>
      </div>

      <div class="mu-print">
        <div class="mu-sun"></div>
        <svg class="mu-ridges" viewBox="0 0 1000 200" preserveAspectRatio="none">
          <path fill="#b8b7a4" d="M0 0L95 53L126 45L194 79L216 74L282 115L361 92L460 127L559 104L599 115L755 56L797 68L875 34L912 52L1000 9V200H0Z"/>
          <path fill="#748987" d="M0 33L42 50L110 105L208 92L319 125L397 116L536 146L650 94L696 102L748 79L813 94L898 66L927 69L1000 37V200H0Z"/>
          <path fill="#f5ead0" d="M0 129Q208 100 396 146T1000 98V200H0Z"/>
          <path fill="#314f52" d="M0 82L139 135L203 130L319 157L381 150L462 172H0ZM712 163L812 128L874 144L922 118L950 124L1000 82V163Z"/>
          <g stroke="#657970" stroke-width="1.1" fill="none">
            ${repeat(10,i => `<path d="M0 ${163+i*6}Q130 ${172+i*4} 305 ${174+i*3}T653 ${157+i*5}T1000 ${154+i*6}"/>`)}
          </g>
        </svg>
        <svg class="mu-flock" viewBox="0 0 112 55" fill="#384845">
          <path d="M1 12Q14 10 19 18Q28 14 39 20Q25 18 19 23Q11 14 1 12M40 7Q50 6 54 12Q61 4 73 6Q63 7 54 15Q46 9 40 7M66 32Q78 30 84 37Q94 30 106 31Q96 33 84 41Q76 33 66 32"/>
        </svg>
        <div class="mu-title"></div>
        <div class="mu-seal">폰<br>꾸</div>
      </div>`;

    // 현판에 쓴 그림과 오른쪽에 전시한 여덟 칸은 같은 원본이다.
    text(find(".mu-gilt"), "꿈", {set, size:"min(28cqw, 37cqh)"});
    const blocks = find(".mu-blocks");
    FontKkuWorlds.topics.build.cells.forEach((key, i) => {
      const tile = document.createElement("div");
      const source = cell(key, set);
      if (key === "ㅇ") source.append(source.firstElementChild.cloneNode());
      tile.append(source);
      blocks.append(tile);
      motion(tile, [{translate:"0 0"}, {translate:"0 -12%", color:"#971c14"}, {translate:"0 0"}],
        3.4+i*.21, .92, "ease-in-out");
    });
    motion(find(".mu-wood"), [{rotate:"-2deg"}, {rotate:"1.5deg"}, {rotate:"-.5deg"}, {rotate:"0deg"}], 0, 6);
    motion(find(".mu-gallery"), [{scale:"1"}, {scale:"1.06"}, {scale:"1"}], 0, 6.4, "ease-in-out");
    motion(find(".mu-dust"), [{translate:"0 15%"},{translate:"5% -16%"}], 0, 7);

    // 원형의 실제 경로에서 붓끝의 위치를 한 번만 읽어 둔다.
    const master = cell("ㅇ",set);
    find(".mu-sample").append(master);
    const path = master.firstElementChild;
    const length = path.getTotalLength();
    const box = master.viewBox.baseVal;
    const trace = Array.from({length:31}, (_, i) => {
      const point = path.getPointAtLength(length*(.58+.42*i/30));
      return {translate:`${(point.x-box.x)/box.width*100}% ${(point.y-box.y)/box.height*100}%`};
    });
    motion(find(".mu-desk"), [{opacity:0,scale:"1.14"}, {opacity:1,scale:"1"}], 5.88, .86, silk);
    const hand = find(".mu-hand");
    motion(hand, trace, 7.14, 1.95, "ease-in-out");
    motion(hand.firstElementChild, [{opacity:0,translate:"35% -96%"}, {opacity:1,translate:"0 -50%",offset:.24},
      {opacity:1,translate:"0 -50%",offset:.78}, {opacity:0,translate:"24% -150%"}], 6.38, 3.57);
    const proof = text(find(".mu-proof"), "일의", {set, size:"min(21cqw,44cqh)"});
    for (const p of [path, ...proof.querySelectorAll('[data-cell="ㅇ"] path')]) {
      p.setAttribute("pathLength", "1");
      p.style.strokeDasharray = "1 1.1";
      motion(p, [{strokeDashoffset:.42}, {strokeDashoffset:0}], 7.14, 1.95, "ease-in-out");
    }

    // 복원된 획이 ‘내일의 꿈’에서도 같은 자모에 나타난다.
    const title = text(find(".mu-title"), "내일의 꿈", {set, size:"min(17cqw,32cqh)"});
    motion(find(".mu-print"), [{clipPath:"inset(0 100% 0 0)"}, {clipPath:"inset(0)"}], 10.25, 1.12, silk);
    motion(find(".mu-flock"), [{translate:"0 10%"},{translate:"65% -20%"}], 10.5, 8.5);
    motion(find(".mu-ridges"), [{translate:"0 18%"},{translate:"0 0"}], 10.25, 6.2, "ease-out");
    title.querySelectorAll('[part~="jamo"]').forEach((el,i) => {
      motion(el,[{opacity:0,translate:"0 -.22em"}, {opacity:1,translate:"0 0"}], 11+i*.15, .72, "ease-out");
    });
    title.querySelectorAll('[data-cell="ㅇ"]').forEach((el,i) => {
      motion(el, [{color:"#28241e",translate:"0 0"}, {color:"#ab2c17",translate:"0 -27%"},
        {color:"#ab2c17",translate:"0 0"}],13.5+i*.42,2.13,"ease-in-out");
    });
    motion(find(".mu-seal"), [{opacity:0,scale:"1.9"}, {opacity:1,scale:"1"}], 16.42, .44, silk);
  }
});
