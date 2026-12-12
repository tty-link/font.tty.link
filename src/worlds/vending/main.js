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
