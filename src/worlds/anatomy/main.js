WorldStage.define("anatomy", ctx => {
  const { state, frame } = ctx;
  const roles = [["ㅁ","mieum"],["첫소리","choseong"],["가운뎃소리","jungseong"],["받침","jongseong"]];
  function render() {
    const index = state.role || 0;
    ctx.show(ctx.text, {set:state.round ? "world-round" : "world-square",width:".086em"});
    frame.dataset.part = roles[index][1];
    if (index === 0 && !ctx.word.querySelector('[data-sprite-jamo="ㅁ"]')) {
      if (state.round) {
        ctx.show("꿈이 피는 봄", {set:"world-round", width:".086em"});
        ctx.example();
        ctx.explain("입력한 문장에 ㅁ이 없어 예문의 두 받침을 둥글게 그렸어요.");
      } else {
        ctx.explain("이 문장에는 단독 ㅁ이 없어요. ㅁ을 바꾸면 예문으로 볼 수 있어요.");
      }
    } else {
      ctx.explain(index === 0 ? "같은 ㅁ 원형을 쓰는 자모만 붉게 표시했어요." :
        roles[index][0] + " 자리에 오는 조각만 표시해요. 글자마다 놓이는 자리를 비교해 보세요.");
    }
    ctx.setAction(state.round ? "원래 ㅁ 보기" : null);
  }
  const role = ctx.control("첫소리 찾기", () => {
    state.role = ((state.role || 0)+1)%roles.length;
    role.textContent = roles[(state.role+1)%roles.length][0] + " 찾기";
    render();
  });
  role.textContent = roles[((state.role || 0)+1)%roles.length][0]+" 찾기";
  return {render,action() {
    state.round = !state.round;
    state.role = 0;
    role.textContent = "첫소리 찾기";
    render();
  }};
});
