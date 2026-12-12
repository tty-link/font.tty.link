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
  example: "하하하",
  cues: [
    [0, "‘하’를 세 번 썼는데 글자마다 기울기가 조금씩 달라요."],
    [2.7, "숫자를 042에서 183으로 바꾸면 새로운 조합이 나옵니다."],
    [5.4, "처음 숫자 042를 다시 고르면 어떻게 될까요?"],
    [7.7, "같은 숫자를 쓰면 마음에 들었던 변주가 그대로 돌아와요."]
  ],
  setup({root, text, motion}) {
    root.innerHTML = "";
    const ease = "cubic-bezier(.2,.87,.37,1)";
    for (const [i, seed] of [42, 183, 42].entries()) {
      const item = document.createElement("div");
      item.className = "ticket";
      item.innerHTML = `<b>표본　${String(seed).padStart(3, "0")}<i>✳</i></b>
        <div></div><span>${["처음 뽑은 글씨","한 번 더 뽑은 글씨","다시 꺼낸 글씨"][i]}</span>`;
      root.append(item);
      text(item.querySelector("div"), "하하하", {set:"product-three", size:"15cqw", seed});
      if (i) motion(item, [
        {opacity:0, translate:"0 -16%",scale:".9"},
        {opacity:1, translate:"0 4%",scale:"1"},
        {opacity:1, translate:"0 0",scale:"1"}
      ], i===1 ? 2.7 : 6.4, .9, ease);
      if (i < 2) motion(item, [
        {rotate:"-4deg",left:"16%"},
        {rotate:i ? "16deg" : "-16deg",left:i ? "28%" : "3%"}
      ], i ? 6.2 : 2.48, .84, ease);
    }
  }
});
