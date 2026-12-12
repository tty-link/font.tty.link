WorldStage.define("factory", ctx => {
  const { state, frame } = ctx;
  let preview = false;
  function render(edited) {
    if (edited) preview = false;
    ctx.show(preview ? ctx.sample : ctx.text, {set:state.round ? "world-round" : "world-square"});
    if (preview) ctx.example();
    frame.classList.toggle("printed", !!state.round);
    const missing = !ctx.word.querySelector('[data-cell="ㅁ"]');
    ctx.setAction(preview ? "내 문장 보기" : missing ? "ㅁ 예시 보기" : state.round ? "네모로 돌리기" : null);
    ctx.explain(preview ? "예문에서 ‘꿈’과 ‘봄’의 ㅁ만 둥글게 바꿨어요." :
      missing ? "견본에 ㅁ이 없어요. ‘마음’처럼 ㅁ이 든 말을 적어 보세요." :
      state.round ? "일곱 칸은 그대로 두고 ㅁ 한 칸만 둥글게 바꿨어요." : "‘더 해보기’에서 나만의 ㅁ 도장을 그려 보세요.");
  }
  ctx.control("직접 ㅁ 그리기", () => {
    location.href = "./about.html#world=factory&anchor=maker-draw&cell=" + encodeURIComponent("ㅁ");
  });
  return { render, action() {
    preview = !ctx.word.querySelector('[data-cell="ㅁ"]');
    state.round = preview || !state.round;
    render();
    ctx.animate(ctx.word, [{translate:"0 -24px",opacity:0},{translate:"0 3px",opacity:1},{translate:"0 0"}],{ duration:400 });
  }};
});

window.WorldFilm?.define("factory", {
  title: "받침 한 칸의 교대 근무",
  duration: 18,
  example: "감 강 값",
  cues: [
    [0, "한글 공장의 도장 여덟 개. 손으로 그리거나 AI에게 맡겨요."],
    [2.7, "폰꾸는 이 도장으로 한글 11,172자를 조립해요."],
    [4.75, "‘감’에서 받침만 갈아 끼우면 ‘강’, 다시 ‘값’!"],
    [8.3, "자모마다 색을 입히고 붉은 받침만 튕겨 볼까요?"],
    [10.95, "ㄱ 도장만 바꿔도 세 글자의 ㄱ이 함께 바뀌어요."],
    [14.85, "웹 주문서에도 같은 글씨로 찍고, 원문 그대로 복사해요."]
  ],
  setup({root, text, cell, motion}) {
    const cog = `<svg class="tf-cog" viewBox="-100 -100 200 200" fill="none" stroke="currentColor">
      <circle r="82" stroke-width="27" stroke-dasharray="19 17.8"/><circle r="66" stroke-width="19"/>
      <path d="M0 -64V64M-64 0H64M-46 -46 46 46M-46 46 46 -46" stroke-width="14"/>
      <circle r="25" stroke-width="10" fill="#f5a639"/><circle r="9" fill="currentColor" stroke="none"/>
    </svg>`;
    root.innerHTML = `
      <div class="tf-shop">
        <div class="tf-wheels">${cog}${cog}${cog}${cog}</div>
        <div class="tf-track"><i></i></div>
        <div class="tf-press"><div class="tf-dies"></div></div>
        <div class="tf-belt"><div class="tf-tread"></div><div class="tf-rollers"></div></div>
        <div class="tf-blocks"></div>
        <div class="tf-block tf-core"></div>
        <div class="tf-carton"><div class="tf-tape"></div><div class="tf-seal">11,172</div></div>
        <div class="tf-order">
          <div class="tf-cap">웹 주문서<i></i></div>
          <div class="tf-receipt"><i></i>감 강 값</div>
        </div>
        <div class="tf-output"></div>
      </div>`;
    const get = name => root.querySelector(".tf-" + name);
    const add = (parent, name) => {
      const node = document.createElement("div");
      node.className = "tf-" + name;
      parent.append(node);
      return node;
    };
    // 같은 시각에 멈추는 벨트와 축. 도장을 갈아 끼울 때는 완성품도 제자리에 선다.
    const drive = (node, transform) => motion(node, [0, .57, .72, 1].map((offset,i) =>
      ({offset, transform:transform([0, .7, .7, 1][i])})), 0, 18);
    drive(get("tread"), x => "translateX(" + 4.2*x + "em)");
    for (const backdrop of [get("wheels"),get("track").firstChild]) {
      drive(backdrop, x => "translateX(" + (.38-.76*x) + "em)");
    }
    for (const [i,gear] of [...get("wheels").children].entries()) {
      drive(gear, x => "rotate(" + (i%2 ? -278 : 170)*x + "deg)");
    }
    const travel = (node, points, property = "transform") => {
      const start = points[0][0], span = points.at(-1)[0] - start;
      motion(node, points.map(([t,value,opacity=1]) => ({
        offset:(t-start)/span, [property]:value, opacity, easing:"cubic-bezier(.4,0,.2,1)"
      })),start,span);
    };
    const exchange = (square, brush, start) => {
      motion(square, [{opacity:1},{opacity:0}], start,.18);
      motion(brush, [{opacity:0},{opacity:1}], start,.18);
    };

    const ink = "claude-marker-2";
    [..."ㄱㄴㅁㅅㅇㆍㅡㅣ"].forEach((key,i) => {
      const stamp = add(get("dies"),"die");
      stamp.append(cell(key));
      const start = .15 + .15*i;
      const y = "translateY(.14em)";
      const hits = [[start,"none"],[start+.21,y],[start+.52,"none"]];
      if (i === 0) {
        stamp.append(cell(key,ink));
        exchange(stamp.firstChild,stamp.lastChild,11.45);
        hits.push([10.66,"none"],[11.26,"translateY(.19em) scale(1.24)"],
          [11.87,"translateY(.19em) scale(1.24)"],[12.15,"none"]);
        motion(stamp,[{backgroundColor:"#ce421f"},{backgroundColor:"#006a73"}],11.45,.18);
      } else {
        const hit = [0,0,4.18,6.98,5.6,0,6.98,6.98][i];
        if (hit) hits.push([hit,"none"],[hit+.22,y],[hit+.48,"none"]);
      }
      travel(stamp,hits);
    });
    travel(get("press"), [[0,"translateX(-.26em)"],[2.52,"none"],[2.84,"translateY(.24em)"],[3.19,"none"],
      [12.6,"none"],[13.35,"translateY(-2em)"]]);

    const blocks = get("blocks");
    for (const [i,key] of [..."ㄱㅏㅁ"].entries()) {
      const block = add(blocks,"block");
      text(block,key,{size:"1.08em"});
      const pose = "rotate(" + [-5,1,5][i] + "deg)";
      travel(block, [[0,pose],[1.82,"none"],[2.25,"none"],
        [2.9,i===2 ? "translateY(1.2em) scale(.6)" : "translateX(" + (1-i)*1.12 + "em) scale(.58)",0]]);
    }
    travel(blocks, [[0,"translateX(-.34em)"],[2.22,"none"]]);

    // ‘감’의 윗부분을 고정하고 받침만 교대한다. ‘값’의 ㅄ도 실제 조립된 받침이다.
    const core = get("core");
    travel(core, [[2.54,"scale(.52)",0],[3.06,"scale(1.12)"],[7.8,"scale(1.12)"],
      [8.48,"translateX(1.35em)"],[8.64,"translateX(1.35em)",0]]);
    for (const [i,key] of [..."감강값"].entries()) {
      const host = text(core,key,{size:".94em",width:".099em"});
      const t = 3.86 + i*1.38;
      for (const coda of host.querySelectorAll('[part~="jongseong"]')) {
        const phases = [[t,"0 .42em",0],[t+.52,"0 -.06em"],[t+.72,"0 0"]];
        if (i < 2) phases.push([t+1.24,"0 0"],[t+1.61,"-.73em 0",0]);
        travel(coda,phases,"translate");
      }
    }

    const output = get("output");
    for (const [i,key] of [..."감강값"].entries()) {
      const tile = add(output,"block");
      const square = text(tile,key,{size:".94em",width:".099em"});
      const brush = text(tile,key,{size:".94em",set:ink});
      exchange(square.querySelector('[part~="choseong"]'),brush,11.52);
      for (const coda of square.querySelectorAll('[part~="jongseong"]')) {
        motion(coda,[{translate:"0 0"},{translate:"0 -.09em"},{translate:"0 .085em"},{translate:"0 0"}],
          8.85+i*.44,.7,"ease-in-out");
      }
      if (i===2) motion(tile,[{opacity:0},{opacity:1}],8.35,.14);
      else travel(tile, [[7.74,"translateX(-3em)",0],[8.5,"none"]]);
    }
    travel(output, [[12.6,"none"],[13.42,"translateY(-.15em) scale(.8)"],[14.77,"translateY(-.15em) scale(.8)"],
      [15.61,"translateY(-.04em) scale(.85)"]]);
    travel(get("carton"), [[12.47,"translateY(1.7em)",0],[13.35,"none"],[14.71,"none"],[15.55,"translateX(-6em)",0]]);
    travel(get("seal"), [[13.44,"rotate(-13deg) scale(2)",0],[13.79,"rotate(-13deg) scale(.95)"],[13.95,"rotate(-13deg)"]]);
    travel(get("order"), [[14.8,"translateX(5em)",0],[15.55,"none"]]);
    travel(get("receipt"), [[15.96,"translateY(-1em)",0],[16.67,"none"]]);
  }
});
