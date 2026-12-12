WorldStage.define("magazine", ctx => {
  const { state, frame } = ctx;
  const headlines = ["봄날의 기록", "우리는 글을 짓는다", "나의 작은 활자"];
  function render() {
    ctx.show(ctx.text,{width:"0.165em"});
    ctx.explain("어떤 제목도 같은 여덟 칸으로 조립해요. 제목을 복사하면 한글 원문을 가져갈 수 있어요.");
    frame.classList.toggle("oblique", !!state.oblique);
  }
  const copy = ctx.control("제목 복사", () => FontKkuSite.copyText(ctx.original, copy));
  const tilt = ctx.control(state.oblique ? "바로 세우기" : "기울여 보기", () => {
    state.oblique = !state.oblique;
    frame.classList.toggle("oblique", state.oblique);
    tilt.textContent = state.oblique ? "바로 세우기" : "기울여 보기";
  });
  return {render,action() {
    const next = ((state.index ?? -1) + 1) % headlines.length;
    state.index = next;
    ctx.onInput(headlines[next]);
  }};
});
