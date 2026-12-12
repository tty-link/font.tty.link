WorldStage.define("anatomy", ctx => {
  const { state, frame } = ctx;
  const roles = [["ㅁ","mieum"],["첫소리","choseong"],["가운뎃소리","jungseong"],["받침","jongseong"]];
  state.role = ctx.indexOf("role", roles);
  let preview = false;
  function render(edited) {
    if (edited) preview = false;
    const [label, part] = roles[state.role];
    ctx.show(preview ? ctx.sample : ctx.text, {set:state.round ? "world-round" : "world-square", width:".086em"});
    frame.dataset.part = part;
    const missing = !ctx.word.querySelector('[data-cell="ㅁ"]');
    if (preview) {
      ctx.example();
      ctx.explain("예문에서 ‘꿈’과 ‘봄’의 ㅁ만 둥글게 그렸어요.");
    } else if (state.role) {
      ctx.explain(ctx.word.querySelector('[part~="' + part + '"]') ?
        label + " 자리에 오는 조각을 표시했어요." : "견본에서 " + label + " 자리에 오는 조각을 찾지 못했어요.");
    } else {
      ctx.explain(missing ? "견본에 ㅁ이 없어요. ‘마음’처럼 ㅁ이 든 말을 적어 보세요." :
        "같은 ㅁ을 쓰는 곳을 붉게 표시했어요.");
    }
    role.textContent = roles[(state.role + 1) % roles.length][0] + " 찾기";
    ctx.setAction(preview ? "내 문장 보기" : missing ? "ㅁ 예시 보기" : state.round ? "원래 ㅁ 보기" : null);
  }
  const role = ctx.control("첫소리 찾기", () => {
    state.role = (state.role + 1) % roles.length;
    preview = false;
    render();
  });
  return {render,action() {
    preview = !ctx.word.querySelector('[data-cell="ㅁ"]');
    state.round = preview || !state.round;
    state.role = 0;
    render();
  }};
});

window.WorldFilm?.define("anatomy", {
  title: "사라진 네모",
  duration: 18,
  cues: [
    [0, "‘마음에 봄’에서 네모 세 개가 사라졌어요."],
    [2.9, "‘마’의 첫소리와 ‘음’, ‘봄’의 받침을 따라가 볼까요?"],
    [6.1, "손이나 AI로 그린 여덟 칸 중 한 곳에서 만나요."],
    [9.1, "ㅁ 한 칸만 다시 그리면 세 곳이 함께 바뀌어요."],
    [12, "폰꾸는 이 여덟 칸으로 한글 11,172자를 조립해요."],
    [14.9, "웹에서 자모마다 색을 입혀 움직여도 원문이 복사돼요."]
  ],
  setup({root, text, cell, motion}) {
    root.innerHTML = `
      <div class="ta-desk">
        <div class="ta-folder"></div>
        <div class="ta-note">
          <div class="ta-clip"></div>
          <div class="ta-word"></div>
          <svg class="ta-trace" viewBox="-250 -120 500 240">
            <path d="M-208 -11C-212 -64 -143 -62 -148 -15S-216 19 -208 -25" />
            <path d="M-85 19C-25 6 -19 59 -68 63S-128 20 -72 18" />
            <path d="M121 43C120 11 198 8 189 43S112 67 122 33" />
          </svg>
          <span class="ta-number">메모　03</span><span class="ta-question">?</span>
          <div class="ta-glass"><div></div></div>
        </div>
        <svg class="ta-thread" viewBox="-250 -150 500 300">
          <path d="M-148 -58Q-152 9 -90 67"/>
          <path d="M-58 -14Q-58 34 -90 67"/>
          <path d="M127 -14Q120 43 -90 67"/>
        </svg>
        <div class="ta-kit"></div>
        <div class="ta-total">8<em>→</em>11,172</div>
        <svg class="ta-pen" viewBox="0 0 270 26">
          <path fill="#f2c185" d="M0 13 37 0H242V26H37Z"/>
          <path fill="#222f48" d="M0 13 12 8V18Z"/>
          <path fill="#d33637" d="M37 0H225V26H37Z"/>
          <path fill="#ff7b58" d="M37 0H225V6H37Z"/>
          <path fill="#98232d" d="M37 19H225V26H37Z"/>
          <path fill="#ec9695" d="M240 0H260Q270 0 270 10V16Q270 26 260 26H240Z"/>
          <path fill="#23354b" d="M225 0H246V26H225Z"/>
          <path stroke="#ffe1ad" stroke-width="2" d="M229 0V26M242 0V26"/>
        </svg>
        <div class="ta-web">
          <div class="ta-browser"><i></i>font.tty.link</div>
          <div class="ta-web-title"></div>
          <div class="ta-copy"><i></i>꿈이 피는 봄</div>
        </div>
      </div>`;
    const get = key => root.querySelector(".ta-" + key);
    const easing = "cubic-bezier(.36,0,.22,1)";
    const travel = (node, points) => {
      const start = points[0][0], span = points.at(-1)[0] - start;
      motion(node, points.map(([t, transform, opacity = 1]) => ({
        offset:(t-start)/span, transform, opacity, easing
      })), start, span);
    };
    const note = get("note");
    const word = set => text(get("word"), "마음에 봄", {set, size:"1em", width:".087em"});
    const original = word("world-square"), rounded = word("world-round");
    motion(rounded, [{opacity:0}, {offset:.04,opacity:1}, {offset:.97,opacity:1}, {opacity:0}], 1, 9);
    // 크기와 가로세로 비율이 다른 ㅁ도 펜이 모서리에 닿는 시각은 같다.
    const corners = ["-50% -50%","150% -50%","150% 150%","-50% 150%","-50% -50%"];
    const draw = corners.map((_,i) => {
      const edge = corners.map((point,j) => j <= i ? point : corners[i]);
      return {easing, clipPath:"polygon(50% 50%," + edge.join(",") + ")"};
    });
    for (const shape of original.querySelectorAll('[data-cell="ㅁ"] path')) {
      motion(shape, [{...draw[4],opacity:1}, {...draw[4],offset:.04,opacity:0}, {...draw[0],offset:.8,opacity:0},
        ...draw.map((mask,i) => ({...mask,offset:(8.95+i*1.18/4)/10.13,opacity:1}))], 1, 10.13);
    }
    for (const line of get("trace").children) {
      line.setAttribute("pathLength","1");
      motion(line, [{strokeDashoffset:0}, {strokeDashoffset:-1}], 1.8, .9);
    }
    const lens = get("glass");
    lens.firstChild.append(cell("ㅁ", "world-round"));
    motion(lens.firstChild, [{opacity:0}, {offset:.1,opacity:1}, {opacity:1}], 2.5, 3.1);
    travel(lens, [
      [0,"translate(2.31em,-.82em) rotate(35deg)"], [1.8,"translate(2.3em,-.76em) rotate(42deg)"],
      [2.82,"translate(-1.78em,-.2em) rotate(15deg)"], [3.4,"translate(-1.78em,-.2em) rotate(21deg)"],
      [3.94,"translate(-.69em,.4em) rotate(-3deg)"], [4.48,"translate(-.69em,.4em) rotate(5deg)"],
      [5.15,"translate(1.53em,.4em) rotate(18deg)"], [5.8,"translate(1.53em,.4em) rotate(12deg)"],
      [6.6,"translate(2.8em,1.68em) rotate(32deg)",0]
    ]);
    travel(note, [[0,"rotate(-3deg)"], [5.8,"rotate(-1deg)"], [6.85,"translateY(-.62em) scale(.83)"],
      [11.8,"translateY(-.62em) scale(.83)"], [12.68,"translateY(-2em) rotate(7deg) scale(.68)",0]]);
    for (const [index, key] of [..."ㄱㄴㅁㅅㅇㆍㅡㅣ"].entries()) {
      const tile = document.createElement("div");
      tile.append(cell(key));
      get("kit").append(tile);
      const start = 6.36 + index * .09;
      travel(tile, [[start,"translateY(.52em) rotate(-8deg)",0], [start+.55,"none"]]);
      if (key === "ㅁ") {
        const round = cell(key,"world-round");
        tile.append(round);
        motion(round, [{opacity:1},{opacity:0}], 9.73, .22);
        motion(tile.querySelector("path"), draw, 9.95, 1.18);
      }
    }
    [...get("thread").children].forEach((line,i) => {
      line.setAttribute("pathLength","1");
      motion(line, [{strokeDashoffset:1},{strokeDashoffset:0}], 6.95 + i*.26, .84);
    });
    travel(get("pen"), [
      [0,"translate(-1.95em,1.11em) rotate(4deg)"], [5.7,"translate(-1.95em,1.11em) rotate(4deg)"],
      [6.65,"translate(-1.65em,2em) rotate(6deg)",0], [8.6,"translate(1.7em,1.5em) rotate(-16deg)",0],
      [9.55,"translate(-1.05em,.75em) rotate(-22deg)"], [9.95,"translate(-1.05em,.75em) rotate(-26deg)"],
      [10.25,"translate(-.75em,.75em) rotate(-26deg)"], [10.54,"translate(-.75em,1.05em) rotate(-26deg)"],
      [10.83,"translate(-1.05em,1.05em) rotate(-26deg)"], [11.13,"translate(-1.05em,.75em) rotate(-26deg)"],
      [11.96,"translate(3.1em,1.4em) rotate(-10deg)",0]
    ]);
    motion(get("thread"), [{opacity:1},{opacity:0}], 11.65,.43);
    travel(get("kit"), [[11.91,"none"], [12.6,"translateY(-1.46em)"], [14.26,"translateY(-1.46em)"],
      [14.9,"translateY(-2.5em)",0]]);
    travel(get("total"), [[12.3,"scale(1.4) rotate(-9deg)",0], [12.7,"scale(.97) rotate(-4deg)"],
      [14.24,"scale(1) rotate(-2deg)"], [14.91,"translateY(1.6em)",0]]);

    const headline = text(get("web-title"),"꿈이 피는 봄",{size:".79em", width:".086em"});
    travel(get("web"), [[14.4,"scale(.72) rotate(5deg)",0], [15.16,"none"]]);
    for (const [i,jamo] of [...headline.querySelectorAll('[data-sprite-jamo="ㅁ"]')].entries()) {
      motion(jamo,[{translate:"0 0"}, {translate:"0 .14em",color:"#ea4432"}, {translate:"0 0"}], 15.22 + i*.26,.68);
    }
    travel(get("copy"), [[16.08,"translateY(-.7em)",0],[16.68,"none"]]);
  }
});
