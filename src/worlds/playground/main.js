WorldStage.define("playground", ctx => {
  const { frame, state, slot, animate } = ctx;
  const effects = ["튕기기","물결","흩뿌리기","늘이기"];
  state.effect = ctx.indexOf("effect", effects);
  let dragged = null, preview = false, all;
  function render(edited) {
    if (edited) preview = false;
    dragged = null;
    delete slot.dataset.emphasis;
    ctx.show(preview ? ctx.sample : ctx.text);
    if (preview) ctx.example();
    const final = !!slot.querySelector('[part~="jongseong"]');
    const available = !!slot.querySelector('[part~="jamo"]');
    all = state.all || !final;
    toggle.hidden = !final;
    toggle.textContent = all ? "받침만 선택" : "전체 선택";
    effect.hidden = !available || ctx.quiet;
    ctx.explain(!available ? "한글을 넣어 자모를 따로 움직여 보세요." :
      !final ? "받침이 없어 모든 자모를 골랐어요." :
      ctx.quiet ? "움직임을 줄인 화면에서는 고른 부분을 색으로 구분해요." : "글자를 당겼다 놓거나 ‘더 해보기’에서 효과를 골라 보세요.");
    const target = all ? "전체" : "받침";
    ctx.setAction(preview ? "내 문장 보기" : !available ? "한글 예시 보기" :
      target + (ctx.quiet ? " 표시" : " " + effects[state.effect]));
  }
  function bounce() {
    const role = all ? "jamo" : "jongseong";
    const items = slot.querySelectorAll('[part~="' + role + '"]');
    ctx.cancel();
    items.forEach((el, i) => {
      const frames = [
        [{translate:"0 0"}, {translate:"0 -0.65em",scale:"1.08"}, {translate:"0 0",scale:".95"},
          {translate:"0 -0.18em"}, {translate:"0 0"}],
        [{translate:"0 0"}, {translate:"0 -.24em",rotate:"15deg"}, {translate:"0 .24em",rotate:"-15deg"}, {translate:"0 0"}],
        [{translate:"0 0"}, {translate:Math.cos(i*2.4)*45+"px "+Math.sin(i*2.4)*45+"px",rotate:"80deg"}, {translate:"0 0"}],
        [{scale:"1"}, {scale:".62 1.5"}, {scale:"1.25 .7"}, {scale:"1"}]
      ];
      animate(el, frames[state.effect], {duration:780,delay:(i%14)*32,easing:"ease-in-out"});
    });
    ctx.explain(all ? "모든 자모가 차례대로 움직여요." : "받침만 움직여요. 문장을 바꿔도 같은 규칙이 적용돼요.");
    if (ctx.quiet) ctx.explain(all ? "모든 조각을 골랐어요." : "받침만 골라 칠했어요.");
    slot.dataset.emphasis = role;
  }
  const toggle = ctx.control("", () => {
    state.all = !state.all;
    render();
    bounce();
  });
  const effect = ctx.control("효과 바꾸기", () => {
    state.effect = (state.effect + 1) % effects.length;
    render();
    bounce();
  });
  ctx.listen(frame, "pointerdown", event => {
    const target = event.target.closest('[part~="jamo"]');
    if (!target || !event.isPrimary || ctx.quiet) return;
    dragged = { target, x:event.clientX, y:event.clientY };
    frame.setPointerCapture(event.pointerId);
  });
  ctx.listen(frame, "pointermove", event => {
    if (!dragged) return;
    const damp = d => Math.round(56 * Math.tanh(d / 75)) + "px";
    dragged.target.style.translate = damp(event.clientX - dragged.x) + " " + damp(event.clientY - dragged.y);
  });
  ctx.listen(frame, "lostpointercapture", () => {
    if (!dragged) return;
    const el = dragged.target;
    const translate = el.style.translate;
    el.style.removeProperty("translate");
    if (translate) animate(el,[{translate},{translate:"0 0"}],{duration:570,easing:"cubic-bezier(.25,1.9,.4,.82)"});
    dragged = null;
  });
  return {render, onMotionChange:render, action() {
    if (preview || !slot.querySelector('[part~="jamo"]')) {
      preview = !preview;
      render();
      if (!preview) return;
    }
    bounce();
  }};
});

window.WorldFilm?.define("playground", {
  title: "받침이 박자를 놓쳤다",
  duration: 18,
  example: "긴긴 밤",
  cues: [
    [0, "첫소리 ㅂ이 고개를 까딱. 하나, 둘, 셋!"],
    [2.1, "가운뎃소리 ㅏ는 옆으로 쭉 늘어나요."],
    [4.2, "받침 ㅁ은 톡, 톡… 어라, 반 박자 늦었네요."],
    [6.9, "ㅁ 한 칸을 둥글리면 세 받침이 함께 바뀌어요."],
    [10.5, "폰꾸는 손이나 AI로 그린 여덟 칸을 한글 11,172자로 조립해요."],
    [14.2, "웹에서 자모마다 색과 박자를 달리해도 원문은 그대로 복사돼요."]
  ],
  setup({root, text, cell, motion}) {
    const find = s => root.querySelector(s);
    const size = "min(27cqw, 49cqh)";
    const pop = "cubic-bezier(.15,1.38,.4,1)";
    const ink = "#211729", grape = "#6920cb", hot = "#e62a42";
    root.innerHTML = `
      <div class="pg-intro">
        <svg class="pg-lines" viewBox="0 0 960 400" preserveAspectRatio="none" fill="none" stroke="currentColor" stroke-width="2">
          <path d="M-15 107Q125 30 236 69M-15 117Q125 40 228 77M-15 127Q125 50 220 85"/>
          <path d="M778 338Q869 358 981 258M783 350Q869 368 981 268M788 362Q869 378 981 278"/>
        </svg>
        <svg class="pg-star" viewBox="0 0 160 160" fill="currentColor">
          <path fill="#ff7baa" stroke="currentColor" stroke-width="3" d="M33 39L70 50L88 4L97 47L144 31L114 70L156 90L109 100L118 144L80 118L54 156L53 108L3 117L38 83L4 59L48 65Z"/>
          <g transform="rotate(-18 82 77)">
            <ellipse cx="78" cy="69" rx="4" ry="12"/><ellipse cx="96" cy="69" rx="4" ry="12"/>
            <path d="M64 83Q82 112 105 83" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round"/>
          </g>
        </svg>
        <svg class="pg-disc" viewBox="0 0 200 200" fill="currentColor">
          <circle cx="100" cy="100" r="99"/>
          <g fill="none" stroke="#786d84" stroke-width=".7">
            ${[51,56,60,68,72,76,80,88,92].map(r => `<circle cx="100" cy="100" r="${r}"/>`).join("")}
          </g>
          <path fill="#ece4ff" opacity=".18" d="M100 100L17 147Q7 133 5 115ZM100 100L182 53Q192 67 195 85Z"/>
          <circle cx="100" cy="100" r="44" fill="#ff7147"/><circle cx="100" cy="100" r="6"/>
          <path d="M74 99A26 26 0 0 1 126 99Z"/><path d="M82 116H118M90 122H110" stroke="currentColor" stroke-width="4"/>
        </svg>
        <svg class="pg-flash" viewBox="0 0 94 76" fill="currentColor">
          <path d="M23 60L29 3L48 8L33 61ZM42 64L78 19L90 36L47 70ZM10 62L1 27L14 28L17 63Z"/>
        </svg>
        <div class="pg-beats"><i></i><i></i><i></i></div>
      </div>
      <div class="pg-score">
        <div class="pg-stave"></div>
        <svg class="pg-ties" viewBox="0 0 100 100" preserveAspectRatio="none">
          ${[22,50,78].map(x => `<path pathLength="1" d="M33.5 78C33.5 54 ${x} 68 ${x} 39"/>`).join("")}
        </svg>
        <div class="pg-pads"></div>
        <svg class="pg-pen" viewBox="0 0 100 100" stroke="currentColor" stroke-width="3">
          <path d="M2 98L11 70L78 3Q82 -1 93 10L96 14Q100 18 96 22L30 89Z" fill="#fff8dc"/>
          <path d="M11 70L30 89L86 32L67 13Z" fill="#ff7346"/><path d="M4 96L8 85L15 92Z"/>
        </svg>
      </div>
      <div class="pg-trio">${'<div class="pg-note"><i></i></div>'.repeat(3)}</div>
      <div class="pg-finale"><div class="pg-count">11,172<small>자</small></div><div class="pg-title"></div>
        <div class="pg-plain"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <path d="M7 7H21V22H7ZM3 16V2H16"/></svg>긴긴 밤</div>
      </div>`;

    motion(find(".pg-disc"), [{rotate:"0deg"}, {rotate:"360deg"}], 0, 7.2);
    motion(find(".pg-star"), Array.from({length:23}, (_, i) =>
      ({rotate:i%2 ? "-8deg" : "7deg", scale:i%2 ? "1.09" : "1"})), 0, 6.6);
    motion(find(".pg-flash"), [{scale:"1"}, {scale:"0",offset:.1}, {scale:"0",offset:.85}, {scale:"1.3"}, {scale:"1"}], 0, 6.5);
    motion(find(".pg-intro"), [{opacity:1}, {opacity:0}], 6.45, .48);
    motion(find(".pg-score"), [{translate:"0 101%"}, {translate:"0 0"}], 6.4, .75, "ease-in-out");

    // 세 글자의 받침을 떼지 않고 같은 노드를 오선 위로 옮긴다.
    const pads = find(".pg-pads");
    const sources = FontKkuWorlds.topics.build.cells.map(key => {
      const pad = document.createElement("div");
      const node = cell(key);
      pad.append(node);
      pads.append(pad);
      return node;
    });
    const square = sources[2].firstElementChild;
    const round = cell("ㅁ", "world-round").firstElementChild;
    const heads = [square];
    root.querySelectorAll(".pg-note").forEach((note, i) => {
      const word = text(note, "밤", {size, width:".127em"});
      const [first, middle, last] = word.querySelectorAll('[part~="jamo"]');
      heads.push(last.querySelector("path"));
      const color = i === 1 ? grape : ink;
      const pose = {rotate:(i-1)*10+"deg", translate:i === 1 ? "0 -10%" : "0 5%"};
      motion(note, [pose, {rotate:"0deg",translate:"0 calc(-.38em - 15cqh)"}], 6.52, .73, "ease-in-out");
      const idle = {scale:"1", rotate:"0deg", translate:"0 0", color};
      motion(first, [idle, {scale:"1.18 .7", rotate:"-16deg", translate:"0 .085em", color:hot},
        {scale:".93 1.12", rotate:"8deg"}, idle], .15+i*.6, .63, "ease-in-out");
      motion(middle, [idle, {scale:"1.38 .74", translate:".06em 0", color:hot}, {scale:".87 1.07"}, idle],
        2.22+i*.6, .72, "ease-in-out");
      for (const el of [first, middle]) motion(el, [{opacity:1},{opacity:0}], 6.45, .36);
      const beat = 4.28+i*.6+(i === 2 ? .3 : 0);
      motion(last, [idle, {translate:"0 .09em",scale:"1.16 .72",color:hot},
        {translate:"0 -.18em",scale:".86 1.16",color:hot}, {translate:"0 .02em",scale:"1.1 .87"}, idle], beat, .74);
      motion(note.firstElementChild, [{scale:"1 0"},{scale:"1 1"}], 7.04+.1*i, .38, pop);
      const bars = [.15+i*.6, 2.22+i*.6, beat];
      motion(find(".pg-beats").children[i], bars.flatMap(t => [1,1.5,1].map((scale,n) =>
        ({offset:(t+n*.25)/6.5,scale:String(scale)}))), 0, 6.5);
      motion(find(".pg-ties").children[i], [{strokeDashoffset:1}, {strokeDashoffset:0}], 7.62+.08*i, .7);
    });
    motion(find(".pg-pen"), [
      {opacity:0,translate:"15cqw -30cqh"}, {opacity:1,translate:"0 -3cqh"},
      {translate:"min(2cqw,4cqh) 0"}, {opacity:1,translate:"0 3cqh"}, {opacity:0,translate:"9cqw -12cqh"}
    ], 8.02, 1.96, "ease-in-out");
    sources.forEach((node,i) => motion(node.parentElement, [{scale:"1"},{scale:"1.24"},{scale:"1"}], 10.5+i*.14, .37));

    const title = text(find(".pg-title"), "긴긴 밤", {set:"world-round", size:"min(21cqw,46cqh)"});
    motion(find(".pg-finale"), [{clipPath:"circle(0% at 33.5% 78%)"}, {clipPath:"circle(122% at 33.5% 78%)"}],
      11.57, .91, "ease-in-out");
    motion(find(".pg-count"), [{scale:".3",opacity:0}, {scale:"1",opacity:1,offset:.25},
      {scale:"1.07",opacity:1,offset:.79}, {scale:"1.25",opacity:0}], 11.94, 2.3);
    title.querySelectorAll('[part~="jamo"]').forEach((el,i) => {
      motion(el, [{opacity:0,translate:"0 1em",rotate:"22deg"}, {opacity:1,translate:"0 0",rotate:"0deg"}],
        13.98 + i*.075, .58, pop);
    });
    title.querySelectorAll('[part~="jongseong"]').forEach((el,i) => {
      motion(el, [{scale:"1"},{scale:"1.25 .68"}, {scale:".93 1.17"}, {scale:"1"}], 15.45+i*.35, .65);
    });
    motion(find(".pg-plain"), [{opacity:0,translate:"0 1em"}, {opacity:1,translate:"0 0"}], 16, .48);

    // ㅁ 원형의 경로 하나가 세 군데에 쓰인다. 어느 방향으로 탐색해도 같은 시각에 교체한다.
    const paths = [square.getAttribute("d"), round.getAttribute("d")];
    let active = 0;
    return time => {
      const next = Number(time >= 9.1);
      if (next === active) return;
      active = next;
      for (const path of heads) path.setAttribute("d", paths[active]);
    };
  }
});
