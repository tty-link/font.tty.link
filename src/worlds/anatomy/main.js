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
  cues: [
    [0, "‘봄’과 ‘밤’은 모두 ㅂ으로 시작해요."],
    [2.3, "‘봄’은 ㅗ가 아래에 있어서 ㅂ이 위로 넓게 펼쳐져요."],
    [5, "‘밤’은 ㅏ가 옆에 있어서 ㅂ이 왼쪽으로 좁아져요."],
    [7.6, "모음의 자리에 맞게 같은 자음도 너비와 위치가 달라집니다."]
  ],
  setup({root, text, motion}) {
    root.innerHTML = `
      <div class="draft-side"><b>ㅗ　아래로</b><div class="draft-page"></div><span>ㅂ　위쪽에 넓게</span></div>
      <div class="draft-side"><b>ㅏ　옆으로</b><div class="draft-page"></div><span>ㅂ　왼쪽에 좁게</span></div>`;
    const pages = [...root.querySelectorAll(".draft-page")];
    const items = pages.map((page, i) => {
      const host = text(page, "봄밤"[i], {size:"36cqw",width:".106em"});
      return {
        page, host,
        lead:host.querySelector('[part~="choseong"]'),
        vowel:host.querySelector('[part~="jungseong"]')
      };
    });
    // ㅂ의 외곽선에 그린 안내선이 실제 자모 배치에서 따라오도록 글자 상자의 상대 위치로 잰다.
    const bounds = items.map(({page, lead}) => {
      const frame = page.getBoundingClientRect();
      const rects = Array.from(lead.querySelectorAll("path"), node => node.getBoundingClientRect());
      const inset = parseFloat(getComputedStyle(lead.querySelector("svg")).strokeWidth) / 2;
      return ["top", "right", "bottom", "left"].map((side, i) => {
        const offsets = rects.map(rect => Math.abs(rect[side] - frame[side]));
        return (100 * (Math.min(...offsets) - inset) / (i%2 ? frame.width : frame.height)) + "%";
      }).join(" ");
    });
    items.forEach(({page, lead, vowel}, i) => {
      const outline = document.createElement("span");
      outline.className = "draft-measure";
      outline.style.inset = bounds[i];
      page.append(outline);
      const when = 1.6 + 2.7*i;
      motion(vowel, [{color:"#f0faff"}, {color:"#ffe081"}, {color:"#f0faff"}], when, 2.3);
      motion(lead, [{color:"#f0faff"}, {color:"#9bffe1"}], when+.68, .77);
      motion(outline, [{clipPath:"inset(0 100% 0 0)"}, {clipPath:"inset(0 0% 0 0)"}], when+.5, .85);
      motion(page.nextElementSibling, [{opacity:0,translate:"0 8px"}, {opacity:1,translate:"0 0"}], when+1, .75);
    });
  }
});
