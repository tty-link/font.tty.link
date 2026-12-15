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
  example: "봄밤",
  editLabel: "ㅁ 편집하기 ↓",
  cues: [
    [0, "이번 호 제목 ‘봄밤’. 지금 쓰는 글꼴로 시작해요."],
    [2, "모음이 ㅗ면 ㅂ을 위에 넓게, ㅏ면 옆에 길게 놓아요."],
    [5, "다음 호 ‘봉선화 밭’에서도 두 ㅂ이 제자리를 찾아요."],
    [8, "같은 규칙으로 다음 제목도 써 보세요."]
  ],
  setup({root, motion}) {
    root.innerHTML = `
      <div class="draft-original">
        <b>첫 번째 표지　/　원문</b>
        <span>봄밤</span>
      </div>
      <div class="draft-tabs">
        <div class="draft-side"><b>①　ㅗ 위로</b><div class="draft-page"><span></span></div><em>첫소리 ㅂ을 넓게</em></div>
        <div class="draft-side"><b>②　ㅏ 옆으로</b><div class="draft-page"><span></span></div><em>첫소리 ㅂ을 길게</em></div>
      </div>
      <div class="draft-issues">
        <strong>① ㅗ 위로 넓게　　② ㅏ 옆으로 길게</strong>
        <div class="draft-cover"><b>이번 호</b><span></span></div>
        <div class="draft-cover"><b>다음 호</b><span></span></div>
      </div>`;
    const select = selector => root.querySelector(selector);
    const original = select(".draft-original"), tabs = select(".draft-tabs");
    original.querySelector("span").style.fontFamily = DeviceLetters.stack("system");
    const pages = root.querySelectorAll(".draft-side");
    pages.forEach((page, i) => {
      DeviceLetters.paint(page.querySelector(".draft-page span"), DeviceLetters.create("봄밤"[i]));
      const guide = page.querySelector("em");
      motion(guide, [{opacity:0,translate:"0 5px"},{opacity:1,translate:"0 0"}], 2.35 + i, .34);
    });
    motion(select(".draft-issues > strong"), [{opacity:0},{opacity:1}], 5.42, .32);
    const issues = root.querySelectorAll(".draft-cover");
    issues.forEach((issue, i) => {
      const title = i ? "봉선화 밭" : "봄밤";
      DeviceLetters.paint(issue.querySelector("span"), DeviceLetters.create(title));
      motion(issue, [
        {opacity:0,translate:"0 7%",rotate:i ? "4deg" : "-3deg"},
        {opacity:1,translate:"0 0",rotate:"0deg"}
      ], 4.78 + .27*i, .52, "ease-out");
    });
    motion(original, [{opacity:1,scale:"1"},{opacity:1,scale:"1.04",offset:.87},{opacity:0,scale:"1.04",offset:1}], 0, 2.06);
    motion(tabs, [
      {opacity:0,translate:"0 4%"}, {opacity:1,translate:"0 0", offset:.11},
      {opacity:1,translate:"0 0", offset:.89}, {opacity:0,translate:"0 -4%"}
    ], 1.85, 3.16);

    // 시연의 두 제목은 다시 보기에도 그대로 둔다. 입력칸은 aria-hidden 그림 밖에 놓는다.
    const form = document.createElement("form");
    form.className = "draft-new";
    form.innerHTML = '<input type="text" maxlength="80" required aria-label="새 표지 제목" ' +
      'placeholder="내 제목 쓰기" autocomplete="off"><button type="submit">표지 보기 ↓</button>';
    form.onsubmit = event => {
      event.preventDefault();
      const title = form.querySelector("input");
      if (!title.value.trim()) return title.focus();
      const journal = root.closest(".wh-home").querySelector(".pk-journal");
      const input = journal.querySelector("input");
      input.focus({preventScroll:true});
      input.value = title.value;
      input.dispatchEvent(new Event("input", {bubbles:true}));
      journal.scrollIntoView({block:"center", behavior:"instant"});
    };
    root.after(form);
  }
});
