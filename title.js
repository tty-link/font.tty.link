(function () {
  "use strict";
  const { el, check, oneOf, string, html, copy, say, action, codePanel, documentCode, start } = KkuCreative;
  const { choices, setCode, english } = KkuTitleEffects;
  const names = english ? { choseong:"Initial", jungseong:"Vowel", jongseong:"Final" }
    : { choseong:"첫소리", jungseong:"모음", jongseong:"받침" };
  const effectName = item => english ? item.en : item.name;
  const order = Object.keys(names);
  const letters = {
    choseong:"ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ",
    jungseong:"ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ",
    jongseong:"ㄱㄲㄳㄴㄵㄶㄷㄹㄺㄻㄼㄽㄾㄿㅀㅁㅂㅄㅅㅆㅇㅈㅊㅋㅌㅍㅎ"
  };
  const speeds = { slow:2.9, medium:1.85, fast:1.04 };
  const frames = {
    beat:"50% { translate: 0 .09em; }",
    hop:"0%, 48%, 100% { translate: 0 0; } 24% { translate: 0 -.11em; } 36% { translate: 0 .025em; }",
    slide:"0%, 100% { translate: -.05em 0; } 50% { translate: .05em 0; }",
    tilt:"0%, 100% { rotate: -5deg; } 50% { rotate: 5deg; }",
    pulse:"0%, 50%, 100% { opacity: 1; } 18%, 38% { opacity: .45; } 27% { opacity: .86; }"
  };
  const sample = () => ({
    face:"auto", speed:"medium", active:"jongseong",
    parts:Object.fromEntries(order.map(role => [role, {
      color:role === "jongseong" ? "#c74328" : "#18362f",
      scale:100, motion:role === "jongseong" ? "hop" : "still",
      when:"all", letter:role === "jungseong" ? "ㅏ" : "ㄹ"
    }]))
  });
  // 예전 도구가 글만 보내면 직접 연 것과 같은 초기값을 쓴다.
  function fromRule(rule) {
    const out = sample();
    if (rule === "hop-tail") {
      Object.assign(out.parts.jongseong, { when:"only", letter:"ㅁ" });
      return out;
    }
    if (!["all", "tail", "move"].includes(rule)) return out;
    const final = out.parts.jongseong;
    final.color = "#bd311d";
    final.motion = rule === "move" ? "beat" : "still";
    if (rule !== "move") {
      final.when = "only";
      final.letter = "ㅁ";
      if (rule === "all") out.parts.choseong = { ...final };
    }
    return out;
  }
  const text = el("cr-text");
  const host = el("title-host");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const style = document.createElement("style");
  document.head.append(style);
  let design = sample();
  let effect = "";
  let paused = false;
  const current = () => design.parts[design.active];
  const moving = () => Boolean(effect) || order.some(role => design.parts[role].motion !== "still");
  const replayable = () => effect ? choices[effect].once : order.some(role => design.parts[role].motion === "beat");

  // 제목에서는 동작 이름과 빠르기만 편집한다. 글꼴·칠·조립 방식은 원래 견본에 맞춘다.
  function attributes() {
    const item = choices[effect];
    const look = item?.look ? " kku-look-" + item.look : "";
    return {
      class:"kku-title" + look,
      "jamo-set":item ? item.set : design.face === "auto" ? null : design.face + "-box",
      font:item?.font,
      animate:item && (item.animate || effect)
    };
  }

  function effectStyle() {
    const item = choices[effect];
    const factor = { slow:1.6, medium:1, fast:.6 }[design.speed];
    const rules = item.look ? [] : [".kku-title { color: #192c25; }"];
    if (item.style) rules.push(`.kku-title { ${item.style}; }`);
    if (item.card === "compose") rules.push(
      '.kku-title :is([part~="choseong"], [part~="head"]) { color: #d62839; }',
      '.kku-title [part~="jungseong"] { color: #1d4ed8; }',
      '.kku-title [part~="jongseong"] { color: #2a9d8f; }');
    // 한 번 도는 효과도 애니메이션이 끝난 뒤 다시 재생할 수 있도록 한다.
    if (item.once) rules.push('.kku-title :is([part="glyph"], [part~="jamo"], [part="hoek"]) { animation-fill-mode: both; }');
    if (factor !== 1) {
      const time = n => Math.round(n * factor) + "ms";
      if (item.card === "basic") rules.push(`.kku-title[animate] [part="glyph"] { animation-duration: ${time(item.duration)}; }`);
      else if (effect === "draw") rules.push(`.kku-title { --kku-draw-stroke: ${time(item.duration)}; --kku-draw-gap: ${time(110)}; }`);
      else {
        rules.push(`.kku-title { --kku-motion-duration: ${time(item.duration)}; }`);
        if (item.stagger) rules.push(`.kku-title { --kku-motion-stagger: ${time(item.stagger)}; }`);
      }
    }
    return rules.join("\n");
  }

  function normalize(data) {
    check(data?.parts);
    const out = {
      face:oneOf(data.face, ["auto", "pilgi", "dunggeun", "butgeul"]),
      speed:oneOf(data.speed, Object.keys(speeds)),
      active:oneOf(data.active, order),
      parts:{}
    };
    for (const role of order) {
      const item = data.parts[role];
      check(item && /^#[\da-f]{6}$/i.test(string(item.color, 7)));
      check(Number.isInteger(item.scale) && item.scale >= 82 && item.scale <= 116);
      out.parts[role] = {
        color:item.color, scale:item.scale,
        motion:oneOf(item.motion, ["still", ...Object.keys(frames)]),
        when:oneOf(item.when, role === "jongseong" ? ["all", "only"] : ["all", "open", "closed", "only"]),
        letter:oneOf(item.letter, [...letters[role]])
      };
    }
    return out;
  }

  function selector(role) {
    const part = design.parts[role];
    const cell = `[part~="${role}"]`;
    if (part.when === "only") return `${cell}[data-sprite-jamo="${part.letter}"]`;
    if (part.when === "all") return cell;
    return `[part~="glyph"][data-fy-open="${part.when}"] ${cell}`;
  }

  function stylesheet() {
    if (effect) return effectStyle();
    const rules = [".kku-title { --fy-composition: whole; color: #18362f; }"];
    const keyframes = new Set();
    const motions = [];
    for (const role of order) {
      const { color, scale, motion } = design.parts[role];
      const target = ".kku-title " + selector(role);
      // 자리를 잡는 transform은 폰꾸에 맡긴다. 개별 속성만 바꿔야 글자가 흐트러지지 않는다.
      rules.push(`${target} { color: ${color}; scale: ${scale / 100}; }`);
      if (motion === "still") continue;
      const beat = motion === "beat";
      const seconds = beat ? { slow:1.1, medium:.68, fast:.4 }[design.speed] : speeds[design.speed];
      keyframes.add(`  @keyframes title-${motion} { ${frames[motion]} }`);
      motions.push(`  ${target} {
    animation: title-${motion} ${seconds}s ease-in-out ${beat ? 5 : "infinite"};
    animation-delay: ${beat ? "0s" : "calc(var(--fy-glyph-index, 0) * -0.13s)"};
    ${beat ? "animation-fill-mode: both;\n    " : ""}animation-play-state: var(--title-play, running);
  }`);
    }
    if (motions.length) {
      rules.push('.kku-title[data-paused] { --title-play: paused; }',
        "@media (prefers-reduced-motion: no-preference) {", ...keyframes, ...motions, "}");
    }
    return rules.join("\n");
  }

  function pageCode() {
    const item = choices[effect];
    const attrs = attributes();
    const attr = Object.entries(attrs).filter(([, value]) => value).map(([key, value]) => `${key}="${value}"`).join(" ");
    const assets = attrs["jamo-set"] && effect !== "mine" ? [attrs["jamo-set"]] : [];
    const replay = replayable() ? `
  const title = document.querySelector(".kku-title");
  const finished = () => {
    const list = title.getAnimations({ subtree:true });
    return list.length && list.every(item => item.playState === "finished") ? list : null;
  };
  title.addEventListener("animationend", () => {
    if (button.textContent !== "다시 재생" && finished()) button.textContent = "다시 재생";
  });` : "";
    const restart = replayable() ? `
    const list = finished();
    if (list) {
      list.forEach(item => item.play());
      button.textContent = "움직임 멈춤";
      return;
    }` : "";
    const tail = moving() ? `<button id="toggle" type="button" hidden>움직임 멈춤</button>
<script>
  const button = document.getElementById("toggle");${replay}
  const prefer = matchMedia("(prefers-reduced-motion: reduce)");
  button.hidden = prefer.matches;
  prefer.addEventListener("change", () => { button.hidden = prefer.matches; });
  button.addEventListener("click", () => {${restart}
    const stopped = document.querySelector(".kku-title").toggleAttribute("${effect ? "data-kku-paused" : "data-paused"}");
    button.textContent = stopped ? "다시 움직이기" : "움직임 멈춤";
  });
</script>` : "";
    return documentCode({
      title:text.value, assets, tail,
      fonts:item?.font, addons:effect ? (item.look ? "looks motion" : "motion") : "",
      script:effect === "mine" ? setCode(item.set) : "",
      css:stylesheet() + (item?.dark ? "\nbody { background: #101525; color: #fff; }" : "") + (moving() ? `
#toggle {
  position: relative;
  z-index: 1;
  margin-top: 2rem;
  border: 0;
  border-radius: 2rem;
  background: #18362f;
  color: #fff;
  padding: .7rem 1.1rem;
  font: 600 1rem system-ui, sans-serif;
  cursor: pointer;
}` : ""),
      content:`<font-kku ${attr} size="clamp(42px, 9vw, 108px)" wrap-unit="glyph">${html(text.value)}</font-kku>`
    });
  }
  const updateCode = codePanel(pageCode, "font-kku-title.html");

  function finished() {
    if (!replayable()) return null;
    const list = host.getAnimations({subtree:true});
    return list.length && list.every(item => item.playState === "finished") ? list : null;
  }

  function motionStatus() {
    const stop = el("title-pause");
    const hasTarget = effect ? host.getAnimations({subtree:true}).length > 0
      : order.some(role => design.parts[role].motion !== "still" && host.querySelector(selector(role)));
    const ended = hasTarget && finished();
    stop.disabled = reduced.matches || !hasTarget;
    stop.textContent = ended ? "다시 재생" : paused ? "다시 움직이기" : "움직임 멈춤";
    host.toggleAttribute("data-paused", !effect && paused);
    host.toggleAttribute("data-kku-paused", Boolean(effect) && paused);
    el("title-motion-status").textContent = reduced.matches ? "기기 설정으로 움직임을 줄였어요."
      : !hasTarget ? "정지한 제목" : ended ? "재생 끝" : paused ? "미리보기 일시 정지" : "재생 중";
    if (english) {
      stop.textContent = ended ? "Replay" : paused ? "Resume" : "Pause";
      el("title-motion-status").textContent = reduced.matches ? "Reduced motion"
        : !hasTarget ? "Still" : ended ? "Finished" : paused ? "Paused" : "Playing";
    }
  }

  function count() {
    if (effect) {
      const noFinal = effect === "drop" && !host.querySelector('[part~="jongseong"]');
      el("title-count").textContent = noFinal ? "받침이 있는 한글을 입력해 보세요." : choices[effect].once ? "한 번 재생" : "반복 재생";
      if (english) el("title-count").textContent = noFinal ? "Needs a final consonant" : choices[effect].once ? "Once" : "Loop";
      return;
    }
    const role = design.active;
    if (english) {
      el("title-count").textContent = "Matches: " + host.querySelectorAll(selector(role)).length;
      return;
    }
    const {choseong, jongseong} = design.parts;
    if (role !== "jungseong" && choseong.when === "only" && jongseong.when === "only" &&
        ["letter", "color", "motion", "scale"].every(key => choseong[key] === jongseong[key])) {
      const total = host.querySelectorAll(selector("choseong") + ", " + selector("jongseong")).length;
      el("title-count").textContent = total ? "첫소리·받침 " + choseong.letter + " " + total + "곳에 적용" : "이 조건에 맞는 자모가 없어요.";
      return;
    }
    const matches = host.querySelectorAll(selector(role)).length;
    el("title-count").textContent = matches ? `${names[role]} ${matches}곳에 적용`
      : role === "jongseong" && current().when === "all" ? "받침이 있는 한글을 입력해 보세요." : "이 조건에 맞는 자모가 없어요.";
  }

  function preview() {
    const nextStyle = stylesheet();
    if (style.textContent !== nextStyle) style.textContent = nextStyle;
    const changed = host.dataset.effect !== effect;
    host.dataset.effect = effect;
    host.parentElement.toggleAttribute("data-dark", Boolean(choices[effect]?.dark));
    if (effect === "mine") FontKkuLandingSets.register(choices[effect].set);
    for (const [key, value] of Object.entries(attributes())) {
      if (value && value !== host.getAttribute(key)) host.setAttribute(key, value);
      if (!value && host.hasAttribute(key)) host.removeAttribute(key);
    }
    if (changed || host.dataset.source !== text.value) FontKku.refresh(host, { text:text.value });
    el("title-percent").value = current().scale + "%";
    el("title-hex").value = current().color.toUpperCase();
    document.querySelectorAll("[data-color]").forEach(button =>
      button.setAttribute("aria-pressed", String(button.dataset.color === current().color)));
    motionStatus();
    count();
    updateCode();
  }

  function controls() {
    el("title-effect").value = effect;
    el("title-parts").hidden = el("title-face-label").hidden = Boolean(effect);
    const part = current();
    document.querySelectorAll("[data-target]").forEach(button => {
      button.setAttribute("aria-pressed", String(button.dataset.target === design.active));
      button.style.setProperty("--part-color", design.parts[button.dataset.target].color);
    });
    const final = design.active === "jongseong";
    const when = el("title-when");
    for (const option of when.options) {
      option.disabled = option.hidden = final && ["open", "closed"].includes(option.value);
    }
    when.options[0].textContent = english ? "All" : names[design.active] + " 모두";
    when.value = part.when;
    const letter = el("title-letter");
    letter.replaceChildren(...[...letters[design.active]].map(ch => new Option(ch, ch)));
    letter.value = part.letter;
    letter.hidden = part.when !== "only";
    for (const key of ["scale", "color", "motion"]) el("title-" + key).value = part[key];
    el("title-face").value = design.face;
    el("title-speed").value = design.speed;
    el("title-focus").textContent = effect ? effectName(choices[effect]) : names[design.active] + (english ? "" : " 꾸미는 중");
    preview();
  }

  for (const [key, item] of Object.entries(choices)) el("title-effect").add(new Option(effectName(item), key));
  el("title-effect").addEventListener("change", event => {
    effect = event.target.value;
    paused = false;
    controls();
  });
  for (const button of document.querySelectorAll("[data-target]")) {
    button.addEventListener("click", () => { design.active = button.dataset.target; controls(); });
  }
  for (const button of document.querySelectorAll("[data-color]")) {
    button.style.setProperty("--color", button.dataset.color);
    button.addEventListener("click", () => { current().color = button.dataset.color; controls(); });
  }
  for (const key of ["motion", "letter", "when", "speed", "face"]) {
    el("title-" + key).addEventListener("change", event => {
      const target = key === "face" || key === "speed" ? design : current();
      target[key] = event.target.value;
      controls();
    });
  }
  el("title-scale").addEventListener("input", e => { current().scale = Number(e.target.value); preview(); });
  el("title-color").addEventListener("input", e => { current().color = e.target.value; controls(); });
  KkuLetters.bind(text, preview);
  host.addEventListener("font-kku:render", () => { count(); motionStatus(); });
  reduced.addEventListener("change", motionStatus);
  let beatFrame = 0;
  host.addEventListener("animationend", event => {
    if (!replayable() || paused || beatFrame) return;
    beatFrame = requestAnimationFrame(() => { beatFrame = 0; motionStatus(); });
  });
  action("title-pause", () => {
    const list = finished();
    if (list) list.forEach(item => item.play());
    paused = !list && !paused;
    motionStatus();
  });
  action("title-plain", () => copy(text.value, "제목 원문을"));
  action("title-web", () => {
    check(text.value.trim(), "제목을 입력해 주세요.");
    return copy(pageCode(), "웹 코드를");
  });
  action("title-reset", () => { paused = false; effect = ""; design = sample(); controls(); });
  const remember = () => KkuTools.remember({
    text:text.value, effect, design, paused, start:text.selectionStart, end:text.selectionEnd
  });
  function send(page, value) {
    check(value.trim(), english ? "Enter some text first." : "보낼 글을 먼저 입력해 주세요.");
    const data = page === "type.html" ? { text:value, layout:"dubeol" } : { text:value };
    KkuTools.sendText(page, data, message => say(message, true), english, remember);
  }
  action("title-sign", () => {
    const phrase = KkuLetters.selected(text.value, text);
    check(phrase !== null, english ? "Select whole characters, including every part of an emoji." : "한 글자가 나뉘었어요. 글자 전체를 선택해 주세요.");
    send("sign.html", phrase);
  });
  action("title-effects", () => send("effects.html", text.value));

  function restore(data, key) {
    const value = data.text;
    check(typeof value === "string" && !/[\r\n]/.test(value) && KkuLetters.prefix(value, KkuTools.textLimits["title.html"]) === value);
    const mode = key === "r2" ? oneOf(data.effect, Object.keys(choices))
      : key === "return" ? oneOf(data.effect, ["", ...Object.keys(choices)]) : "";
    const next = key === "r2" ? { ...sample(), speed:oneOf(data.speed, Object.keys(speeds)) } : normalize(data.design);
    design = next;
    effect = mode;
    text.value = value;
    if (key === "return") text.setSelectionRange(data.start, data.end);
    paused = key === "return" && data.paused === true;
    controls();
  }
  controls();
  start({
    // 자모별 꾸미기 주소는 예전 판에서 그대로 연다. 견본 전용 주소는 숨겨 둔 자모 설정을 내보내지 않는다.
    prefix:"r1", alternate:{ prefix:"r2", active:() => Boolean(effect) }, english,
    read:() => effect ? { text:text.value, effect, speed:design.speed } : { text:text.value, design:normalize(design) },
    restore, resume:data => restore(data, "return"),
    receive:data => data.effect ? restore({ text:data.text, effect:data.effect, speed:"medium" }, "r2")
      : restore({ text:data.text, design:fromRule(data.rule) }, "r1"),
    scope:() => english ? "The result link includes the entire title and motion settings."
      : effect ? "제목 전체와 고른 효과, 빠르기를 보냅니다. 견본 효과를 지원하는 새 버전에서 열어 주세요."
      : "제목 전체와 글꼴, 각 자모의 색과 움직임을 보냅니다. 미리보기의 일시 정지 상태는 포함하지 않아요."
  });
  if (english) {
    document.documentElement.lang = "en";
    document.documentElement.dataset.hangulFont = "none";
    document.title = "Animated title — font-kku";
    document.querySelectorAll("[data-en]").forEach(node => { node.textContent = node.dataset.en; });
    text.placeholder = "Enter a title (up to 80 characters)";
    el("title-browse").hidden = true;
    el("title-no-font").hidden = false;
    el("title-type").addEventListener("click", event => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || !text.value.trim()) return;
      event.preventDefault();
      send("type.html", text.value);
    });
  }
})();
