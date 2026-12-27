(function () {
  "use strict";
  const { el, html, check, action, say, string, copy, documentCode, codePanel, start } = KkuCreative;
  const { roles, faces, keys, jamo, normalize, source, design, register } = KkuMix;
  const text = el("cr-text");
  const example = () => ({
    unit:"jamo", method:"fixed", seed:"봄비", pool:keys.slice(),
    roles:{ initial:"butgeul", medial:"pilgi", final:"dunggeun" },
    pins:{ jamo:{}, syllable:{} }
  });
  let mix = example();
  let previous = null;
  const perJamo = () => mix.unit === "jamo";
  const shuffle = () => mix.method === "shuffle";
  const letters = () => [...new Set(text.value.normalize("NFC").match(/[가-힣]/gu))];
  const pins = () => mix.pins[mix.unit];

  function runs() {
    const value = text.value.normalize("NFC");
    if (perJamo()) return [{ value, style:"my-mix" }];
    const result = [];
    for (const ch of value) {
      const face = /[가-힣]/u.test(ch) ? source(mix, ch) : mix.roles.initial;
      const last = result.at(-1);
      if (last?.face === face) last.value += ch;
      else result.push({ face, value:ch });
    }
    return result;
  }

  function pageCode() {
    let script = "";
    if (perJamo()) {
      // 새 HTML은 미리보기와 다른 판을 불러올 수 있다. 그 파일에서 배치할 때의 개정 번호를 쓴다.
      const { layout, ...settings } = design(mix);
      script = [
        `const mix = ${JSON.stringify(settings, null, 2)};`,
        `const profile = ${JSON.stringify(layout.profile)};`,
        "mix.layout = { profile, revision: FontKku.layoutProfiles[profile].revision };",
        'FontKku.registerDesign("my-mix", mix);'
      ].join("\n");
    }
    const content = runs().map(({ style, face, value }) => {
      const attr = style ? `style="--fy-design: ${style}"` : `jamo-set="${face}-box"`;
      return `<font-kku ${attr} size="clamp(38px, 8vw, 96px)" wrap-unit="glyph">${html(value)}</font-kku>`;
    }).join("");
    return documentCode({ title:text.value, assets:keys.map(key => key + "-box"), script, content });
  }
  const updateCode = codePanel(pageCode, "font-kku-mix.html");

  function roleButtons(role, label) {
    const field = document.createElement("div");
    field.className = "mix-role";
    field.dataset.role = role;
    const name = document.createElement("span");
    name.className = "cr-label";
    name.textContent = label;
    const choices = document.createElement("div");
    choices.className = "cr-choices";
    choices.setAttribute("role", "group");
    choices.setAttribute("aria-label", label);
    for (const key of keys) {
      const button = document.createElement("button");
      button.type = "button";
      button.dataset.face = key;
      const sample = document.createElement("font-kku");
      sample.setAttribute("aria-hidden", "true");
      sample.setAttribute("jamo-set", key + "-box");
      sample.setAttribute("size", "32");
      sample.textContent = "봄";
      button.append(sample, faces[key]);
      button.addEventListener("click", () => {
        mix.roles[role] = key;
        render();
      });
      choices.append(button);
    }
    field.append(name, choices);
    el("mix-roles").append(field);
  }

  function preview() {
    const pane = el("mix-preview");
    if (perJamo()) register(mix);
    const line = document.createElement("div");
    for (const item of runs()) {
      const host = document.createElement("font-kku");
      host.textContent = item.value;
      if (item.style) host.style.setProperty("--fy-design", item.style);
      else host.setAttribute("jamo-set", item.face + "-box");
      host.setAttribute("size", text.value.length > 9 ? "clamp(34px, 5.2vw, 58px)" : "clamp(40px, 7.2vw, 82px)");
      host.setAttribute("wrap-unit", "glyph");
      line.append(host);
    }
    pane.replaceChildren(line);
    el("mix-caption").textContent = perJamo() ? "자모별로 섞은 글씨" : "한 글자씩 섞은 글씨";
    el("mix-seed-label").textContent = shuffle() ? "씨앗 · " + (mix.seed || "빈칸") : "직접 선택";
    el("mix-description").textContent = !perJamo() ? letters().slice(0, 6).map(ch => ch + " " + faces[source(mix, ch)]).join("  ·  ")
      : shuffle() ? "같은 자모는 같은 글꼴로 그려요." : Object.keys(roles).map(key => roles[key] + " " + faces[mix.roles[key]]).join("  ·  ");
    el("mix-export").hidden = !perJamo();
    el("mix-use").textContent = perJamo() ? "이 규칙을 한글 전체에 적용한 글꼴 파일을 받을 수 있어요."
      : "글자마다 골라 쓴 모양은 아래 웹 코드에 담겨요. 글꼴 파일은 자모별로 섞을 때 만들 수 있어요.";
    updateCode();
  }

  function visibleLetters() {
    const visible = new Set();
    const ends = " ㄱㄲㄳㄴㄵㄶㄷㄹㄺㄻㄼㄽㄾㄿㅀㅁㅂㅄㅅㅆㅇㅈㅊㅋㅌㅍㅎ";
    const compatibility = new Map(jamo.map(ch => [ch.normalize("NFKD"), ch]));
    for (const ch of text.value.normalize("NFC")) {
      const parts = FontKku.decomposeGlyph(ch).sourceJamo;
      if (!parts) { if (jamo.includes(ch)) visible.add(ch); continue; }
      visible.add(compatibility.get(parts.choseong));
      visible.add(compatibility.get(parts.jungseong));
      if (parts.jongseong) visible.add(ends[parts.jongseong.charCodeAt(0) - 0x11a7]);
    }
    return visible;
  }

  function pinOptions() {
    const picker = el("mix-letter");
    const previous = picker.value;
    picker.replaceChildren();
    if (perJamo()) {
      const visible = visibleLetters();
      const sorted = jamo.slice().sort((a, b) => Number(visible.has(b)) - Number(visible.has(a)));
      for (const ch of sorted) picker.add(new Option(ch + (visible.has(ch) ? " · 문구" : ""), ch));
    } else {
      for (const ch of letters()) picker.add(new Option(ch, ch));
    }
    if (Array.from(picker.options).some(o => o.value === previous && (!perJamo() || o.text.includes("문구")))) picker.value = previous;
    const none = !picker.options.length;
    picker.disabled = el("mix-face").disabled = el("mix-pin").disabled = none;
    el("mix-lock-title").textContent = perJamo() ? "이 자모만 따로 고정하기" : "이 글자만 따로 고정하기";
    el("mix-pin-note").textContent = none ? "한글 음절이 담긴 문구를 먼저 입력해 주세요."
      : perJamo() ? "같은 자모가 쓰인 첫소리와 받침에도 적용돼요. 고정한 항목을 누르면 풀려요."
      : "같은 글자는 어디서든 같은 모양으로 나와요. 고정한 항목을 누르면 풀려요.";
    el("mix-pins").replaceChildren();
    for (const [ch, key] of Object.entries(pins())) {
      const remove = document.createElement("button");
      remove.type = "button";
      remove.textContent = ch + " · " + faces[key] + " ×";
      remove.setAttribute("aria-label", ch + " " + faces[key] + " 고정 풀기");
      remove.addEventListener("click", () => {
        delete pins()[ch];
        render();
        picker.focus();
      });
      el("mix-pins").append(remove);
    }
    el("mix-pins").hidden = !Object.keys(pins()).length;
  }

  function render() {
    document.querySelectorAll("[data-unit]").forEach(button =>
      button.setAttribute("aria-pressed", String(button.dataset.unit === mix.unit)));
    document.querySelectorAll('[name="mix-method"]').forEach(input => { input.checked = input.value === mix.method; });
    el("mix-roles").hidden = shuffle();
    el("mix-random").hidden = !shuffle();
    el("mix-previous").hidden = previous === null;
    document.querySelectorAll('[name="mix-pool"]').forEach(input => { input.checked = mix.pool.includes(input.value); });
    if (el("mix-seed").value !== mix.seed) el("mix-seed").value = mix.seed;
    document.querySelectorAll(".mix-role").forEach(row => {
      const role = row.dataset.role;
      row.hidden = role !== "initial" && !perJamo();
      const label = perJamo() ? roles[role] : "기본";
      row.querySelector(".cr-label").textContent = label;
      row.querySelector(".cr-choices").setAttribute("aria-label", label);
      row.querySelectorAll("button").forEach(button =>
        button.setAttribute("aria-pressed", String(button.dataset.face === mix.roles[role])));
    });
    preview();
    pinOptions();
  }

  for (const [key, name] of Object.entries(roles)) roleButtons(key, name);
  for (const key of keys) el("mix-face").add(new Option(faces[key], key));
  document.querySelectorAll("[data-unit]").forEach(button => button.addEventListener("click", () => {
    mix.unit = button.dataset.unit;
    render();
  }));
  document.querySelectorAll('[name="mix-method"]').forEach(input => input.addEventListener("change", () => {
    mix.method = input.value;
    render();
  }));
  document.querySelectorAll('[name="mix-pool"]').forEach(input => input.addEventListener("change", () => {
    const next = Array.from(document.querySelectorAll('[name="mix-pool"]:checked'), item => item.value);
    if (next.length) mix.pool = next;
    else { input.checked = true; say("한 가지 이상 선택해 주세요."); }
    render();
  }));
  el("mix-seed").addEventListener("input", event => {
    mix.seed = event.target.value;
    preview();
  });
  text.addEventListener("input", () => { preview(); pinOptions(); });
  action("mix-shuffle", () => {
    previous = mix.seed;
    mix.seed = crypto.getRandomValues(new Uint32Array(1))[0].toString(36);
    render();
  });
  action("mix-previous", () => {
    [previous, mix.seed] = [mix.seed, previous];
    render();
  });
  action("mix-reset", () => { previous = null; mix = example(); render(); });
  action("mix-pin", () => {
    const ch = el("mix-letter").value;
    check(ch);
    check(pins()[ch] || Object.keys(pins()).length < 80, "다른 고정을 하나 풀고 다시 시도해 주세요.");
    pins()[ch] = el("mix-face").value;
    render();
    say(ch + " 모양을 " + faces[pins()[ch]] + " 글꼴로 고정했어요.");
  });
  const read = () => ({ text:text.value, mix:normalize(mix) });
  action("mix-copy", () => copy(text.value, "원문을"));
  action("mix-export", () => KkuTools.send("font-file.html", read()));
  function restore(data) {
    const value = string(data.text, 80);
    mix = normalize(data.mix);
    previous = null;
    text.value = value;
    render();
  }
  action("mix-settings", () => KkuCreative.jsonDownload(read(), "폰꾸-섞기"));
  action("mix-open", () => el("mix-input").click());
  el("mix-input").addEventListener("change", async event => {
    const file = event.target.files[0];
    event.target.value = "";
    if (!file) return;
    try {
      check(file.size <= 300000);
      const data = JSON.parse(await file.text());
      restore(data);
      say("문구와 섞기 규칙을 열었어요.");
    } catch (_) { say("섞기 도구에서 저장한 JSON을 선택해 주세요.", true); }
  });

  render();
  start({
    prefix:"x1", read, restore,
    receive: data => restore({ text:data.text, mix:data.mix || example() }),
    scope: () => "문구와 자모·글자별 선택, 고정 규칙과 씨앗을 함께 보냅니다."
  });
})();
