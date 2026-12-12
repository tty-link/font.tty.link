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
    const missing = !ctx.word.querySelector('[data-sprite-jamo="ㅁ"]');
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
    preview = !ctx.word.querySelector('[data-sprite-jamo="ㅁ"]');
    state.round = preview || !state.round;
    state.role = 0;
    render();
  }};
});
