WorldStage.define("magazine", ctx => {
  const { state, frame } = ctx;
  const headlines = ["봄날의 기록", "우리는 글을 짓는다", "나의 작은 활자"];
  let example = "";
  function render(edited) {
    if (edited) example = "";
    ctx.show(example || ctx.text, {width:"0.165em"});
    if (example) ctx.example();
    ctx.setAction(example ? "내 문장 보기" : null);
    copy.textContent = example ? "예시 제목 복사" : "제목 복사";
    ctx.explain(example ? "예시 제목이에요. 입력한 문장은 그대로 남아 있어요." :
      "‘더 해보기’에서 제목을 기울이거나 글자로 복사해 보세요.");
    frame.classList.toggle("oblique", !!state.oblique);
  }
  const copy = ctx.control("제목 복사", () => FontKkuSite.copyText(example || ctx.original, copy));
  const tilt = ctx.control(state.oblique ? "바로 세우기" : "기울여 보기", () => {
    state.oblique = !state.oblique;
    frame.classList.toggle("oblique", state.oblique);
    tilt.textContent = state.oblique ? "바로 세우기" : "기울여 보기";
  });
  return {render,action() {
    if (example) example = "";
    else {
      state.index = (ctx.indexOf("index", headlines, -1) + 1) % headlines.length;
      if (headlines[state.index] === ctx.text) state.index = (state.index + 1) % headlines.length;
      example = headlines[state.index];
    }
    render();
  }};
});
