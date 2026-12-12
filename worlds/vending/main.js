WorldStage.define("vending", ctx => {
  const { state } = ctx;
  const fonts = [
    ["world-square", "도형 여덟 칸"], ["claude-marker-1","AI 마커"],
    ["claude-balloon-2","AI 풍선"], ["claude-pen-1","AI 가는 펜"], ["claude-brush-1","AI 붓펜"]
  ];
  const colors = ["#c8ffb1", "#ffbecc", "#ffe395", "#b6edff"];
  state.font = ctx.indexOf("font", fonts);
  state.color = ctx.indexOf("color", colors);
  if (!Number.isSafeInteger(state.seed) || state.seed < 1) state.seed = 1;
  const rand = (seed, length) => Math.floor(seed / 31) % length;
  function render() {
    const [set, name] = fonts[state.font];
    const seed = state.seed;
    ctx.show(ctx.text, {set, seed, color:colors[state.color]});
    ctx.explain(name + " · 씨앗 " + seed + (state.lock ? "　같은 여덟 칸으로 기울기와 위치를 달리해요." : "　필체와 변주를 코드에 함께 담아 드려요."));
    ctx.setAction(state.lock ? "변주 뽑기" : null);
  }
  const lock = ctx.control("필체 고정", () => {
    state.lock = !state.lock;
    lock.setAttribute("aria-pressed", String(state.lock));
    lock.textContent = state.lock ? "고정 풀기" : "필체 고정";
    render();
  });
  lock.setAttribute("aria-pressed", String(!!state.lock));
  if (state.lock) lock.textContent = "고정 풀기";
  return {render, action() {
    state.seed = Math.floor(100000*Math.random())+1;
    if (!state.lock) state.font = (state.font+1+rand(state.seed,fonts.length-1))%fonts.length;
    state.color = (state.color+1+state.seed%(colors.length-1))%colors.length;
    render();
    ctx.animate(ctx.word,[{translate:"0 -1em",opacity:0},{translate:"0 0",opacity:1}],{duration:320});
  }};
});

window.WorldFilm?.define("vending", {
  title: "두 장의 영수증",
  duration: 18,
  example: "오늘도 맑음",
  cues: [
    [0, "직접 그리거나 AI에게 부탁한 여덟 칸을 넣어 볼까요?"],
    [3.2, "여덟 칸으로 한글 11,172자를 조립했어요."],
    [5, "ㅁ 한 칸을 바꾸니 ‘맑’과 ‘음’이 함께 달라져요."],
    [8, "같은 문장을 원문과 코드로 한 장씩 뽑아 볼게요."],
    [10.7, "원문을 메모장에 붙이면 ‘오늘도 맑음’이 남아요."],
    [13.6, "웹에 코드를 붙이면 자모의 색과 받침의 움직임까지!"]
  ],
  setup({root, text, cell, motion}) {
    const get = s => root.querySelector(s);
    const phrase = "오늘도 맑음";
    const slip = (kind, label, format, body) => `
      <div class="vf-roll vf-${kind}">
        <div class="vf-paper">
          <div class="vf-order"><b>${label}</b>${format}</div>
          ${body}
          <div class="vf-barcode"></div>
        </div>
      </div>`;
    root.innerHTML = `
      <div class="vf-machine">
        <div class="vf-screen">
          <div class="vf-lcd"><b>글꼴 자판기</b><span></span></div>
          <div class="vf-display"></div>
          <svg class="vf-sun" viewBox="-50 -50 100 100" fill="currentColor">
            <circle r="27"/><circle r="43" fill="none" stroke="currentColor" stroke-width="12" stroke-dasharray="7 20"/>
          </svg>
        </div>
        <div class="vf-mouth"><div class="vf-cartridge"></div><div class="vf-swap"></div></div>
        <div class="vf-grille"></div><div class="vf-coin"></div>
      </div>
      <div class="vf-printer">
        ${slip("plain","원문","TXT",`<div class="vf-note"><b>메모장</b><span>${phrase}</span></div>`)}
        ${slip("code","코드","HTML",`<div class="vf-source"><small>글꼴·효과 등록 후</small>
          &lt;font-kku <div><span>jamo-set=</span><span>"my-font"&gt;</span></div>
          <b>${phrase}</b>&lt;/font-kku&gt;</div><div class="vf-browser"><b>웹페이지</b><div></div></div>`)}
      </div>`;

    const ease = "cubic-bezier(.2,.8,.3,1)";
    const display = get(".vf-display");
    const before = text(display, phrase, {size:"min(12cqw,28cqh)"});
    const after = text(display, phrase, {set:"world-round",size:"min(12cqw,28cqh)"});
    const web = text(get(".vf-browser div"), phrase, {set:"world-round",size:"min(6cqw,14cqh)"});
    const cartridge = get(".vf-cartridge");
    for (const key of "ㄱㄴㅁㅅㅇㆍㅡㅣ") cartridge.append(cell(key));
    motion(get(".vf-sun"), [{rotate:"0deg"},{rotate:"100deg"}], 0, 8);
    motion(cartridge, [{translate:"0 0"},{translate:"0 15%"},{translate:"0 -110%"}], 1.1, 1.3, "ease-in-out");
    before.querySelectorAll('[part~="jamo"]').forEach((piece,i) =>
      motion(piece, [{translate:"0 0"}, {translate:"0 -.15em"}, {translate:"0 0"}], 2.25+i*.08, .56));

    // 같은 세트에서 ㅁ 한 칸만 바꾼다. ‘맑’은 초성, ‘음’은 종성이 바뀐다.
    const swap = get(".vf-swap");
    swap.append(cell("ㅁ"), cell("ㅁ", "world-round"));
    motion(swap, [{translate:"0 -110%"},{translate:"0 0",offset:.2},{translate:"0 0",offset:.8},
      {translate:"0 -110%"}], 4.6, 3.1);
    motion(swap.firstChild, [{opacity:1},{opacity:0}], 5.65, .18);
    motion(swap.lastChild, [{opacity:0},{opacity:1}], 5.65, .18);
    motion(before, [{opacity:1},{opacity:0}], 5.65, .18);
    motion(after, [{opacity:0},{opacity:1}], 5.65, .18);
    after.querySelectorAll('[data-cell="ㅁ"]').forEach(el =>
      motion(el.closest('[part~="jamo"]'), [{scale:"1"},{scale:"1.22",color:"#ffdf56"},{scale:"1"}], 5.8, 1.6));

    // 인쇄구 아래에서 종이만 움직인다. 웹판은 화면에 쓰인 바로 그 자모를 다시 그린다.
    motion(get(".vf-machine"), [{translate:"0 0"},{translate:"0 -100%"}], 7.95, .8, ease);
    motion(get(".vf-printer"), [{translate:"0 100%"},{translate:"0 0"}], 7.95, .8, ease);
    root.querySelectorAll(".vf-paper").forEach((paper,i) =>
      motion(paper, [{translate:"0 -100%"},{translate:"0 -52%"},{translate:"0 -48%"},{translate:"0 0"}],
        8.58+i*.35, 1.45, ease));
    motion(get(".vf-note span"), [{clipPath:"inset(0 100% 0 0)"},{clipPath:"inset(0)"}], 10.65, 1.05, "steps(6)");
    motion(get(".vf-source"), [{opacity:1},{opacity:0}], 13.45, .3);
    motion(get(".vf-browser"), [{clipPath:"inset(0 0 100% 0)"},{clipPath:"inset(0)"}], 13.6, .7, ease);
    web.querySelectorAll('[part~="jongseong"]').forEach((piece,i) =>
      motion(piece, [{translate:"0 0"},{translate:"0 .24em"},{translate:"0 0"},
        {translate:"0 .13em"},{translate:"0 0"}], 14.75+i*.35, 1.74));

    const counter = get(".vf-lcd span");
    let previous;
    return seconds => {
      const count = Math.round(Math.max(0, Math.min(1, seconds-2.2))*11172);
      if (previous === count) return;
      counter.textContent = count ? "한글 " + count.toLocaleString("ko-KR") + "자" : "원형 8칸";
      previous = count;
    };
  }
});
