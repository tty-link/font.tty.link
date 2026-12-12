/* 홈의 문장과 이동을 관리한다. 공통 제작기는 페이지에 한 번만 붙이고 세계마다 무대와 원고만 바꾼다. */
(function () {
  "use strict";
  const catalog = window.WorldCatalog, stage = window.WorldStage, previews = window.WorldPreview;
  if (!catalog || !stage || !previews || !catalog.worlds.length) return;
  // 공통 편집기를 초기화하는 동안 선택한 세계의 그림·스타일·동작을 함께 받는다.
  let maker;
  const parsed = document.readyState === "loading" ?
    new Promise(resolve => document.addEventListener("DOMContentLoaded", resolve, {once:true})) :
    Promise.resolve();
  const worlds = catalog.worlds;
  const names = stage.names;
  const mount = document.querySelector("[data-world-mount]");
  const story = document.querySelector("[data-world-story]");
  const notice = document.querySelector("[data-world-alert]");
  const page = document.querySelector("[data-maker]");
  const actions = page.querySelector(".k-land-actions");
  const end = page.querySelector("[data-world-end]");
  const oldTitle = page.querySelector("#hero-title");
  const urls = new Map();
  const textKey = "font-kku:world-text";
  const idKey = "font-kku:world-id";
  const settingsKey = "font-kku:world-state:";
  const settings = new Map();
  const sample = "꿈이 피는 봄";
  let active = null, request = 0, timer;
  const read = (key) => { try { return sessionStorage.getItem(key); } catch (_) { return null; } };
  const write = (key, value) => { try { sessionStorage.setItem(key, value); } catch (_) {} };
  let phrase = read(textKey) ?? sample;
  // 긴 입력도 원문을 남긴다. 제작기와 견본에 그리는 분량만 제한한다.
  function snippet() { return Array.from(phrase.slice(0, 80)).slice(0, 40).join(""); }

  function getState(id) {
    if (settings.has(id)) return settings.get(id);
    try { return JSON.parse(read(settingsKey + id)) || {}; } catch (_) { return {}; }
  }

  function remember() {
    if (!active) return;
    const value = active.scene.snapshot();
    settings.set(active.world.id, value);
    write(settingsKey + active.world.id, JSON.stringify(value));
  }

  function asset(world, file) {
    const path = "./worlds/" + world.id + "/" + file;
    if (urls.has(path)) return urls.get(path);
    const css = file.endsWith(".css");
    const promise = new Promise((resolve, reject) => {
      const el = document.createElement(css ? "link" : "script");
      if (css) { el.rel = "stylesheet"; el.href = path; }
      else el.src = path;
      el.onload = () => resolve();
      el.onerror = () => { el.remove(); reject(new Error(path)); };
      document.head.append(el);
    });
    urls.set(path, promise);
    promise.catch(() => urls.delete(path));
    return promise;
  }

  function address(world, topic) {
    const url = new URL("./index.html", location.href);
    url.searchParams.set("world", world.id);
    if (topic) url.searchParams.set("topic", topic);
    return url;
  }

  // file://의 일부 브라우저는 query를 바꾸는 pushState를 거절한다.
  function record(world, topic, replace, anchor = "") {
    const url = address(world, topic);
    const method = replace ? "replaceState" : "pushState";
    url.hash = anchor;
    const state = { homeWorld: world.id, topic: topic || "" };
    try { history[method](state, "", url); }
    catch (_) { history[method](state, "", anchor || "#" + url.search.slice(1)); }
  }

  function open(trigger) {
    if (!catalog.isOpen()) catalog.open({
      currentId:active?.world.id, text:phrase || sample, preview:previews.render, trigger,
      choose:world => navigate(world)
    });
  }

  function updateText(value, origin) {
    if (value === phrase) return;
    phrase = value;
    write(textKey, phrase);
    if (origin !== "maker") maker?.setText(snippet());
    if (!active) return;
    if (active.input.value !== phrase) active.input.value = phrase;
    active.setText();
    clearTimeout(timer);
    timer = setTimeout(() => {
      active.refreshPreviews();
      active.renderProof();
    }, 120);
  }

  page.addEventListener("maker-text", e => {
    if (phrase !== e.detail) updateText(e.detail, "maker");
  });

  function link(el, target, topic) {
    el.href = address(target, topic);
    el.onclick = e => {
      if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey || e.button !== 0) return;
      e.preventDefault();
      navigate(target, topic);
    };
  }

  function build(world, design) {
    const main = document.createElement("section");
    const index = worlds.indexOf(world);
    const more = worlds.length > 1;
    const turn = step => worlds[(index + step + worlds.length) % worlds.length];
    main.className = "wh-home wh-" + world.id;
    main.dataset.world = world.id;
    main.setAttribute("aria-labelledby", "world-heading");
    previews.style(main, world);
    main.innerHTML = `
      <div class="k-wrap">
        <div class="wh-header">
          <div class="wh-current"><span class="wh-number"></span><b></b></div>
          <div class="wh-tools" ${more ? "" : "hidden"}>
            <a class="wh-arrow" aria-label="이전 세계">←</a>
            <a class="wh-arrow" aria-label="다음 세계">→</a>
            <button class="wh-random" type="button">무작위</button>
            <a class="wh-all" href="./worlds.html">모든 세계 ${worlds.length} <span class="wh-grid" aria-hidden="true"></span></a>
          </div>
        </div>
        <div class="wh-stage">
          <div class="wh-lead">
            <div class="wh-eyebrow"></div>
            <h1 id="world-heading" tabindex="-1"></h1>
            <p></p>
            <div class="wh-links"></div>
          </div>
          <div class="wh-frame"><div class="wh-letters"></div></div>
        </div>
        <div class="wh-bar">
          <label class="wh-input"><span>내 문장</span><input type="text" aria-label="내 문장" placeholder="꿈이 피는 봄" autocomplete="off"></label>
          <button type="button" class="wh-action"></button>
          <div class="wh-extra"></div>
          <div class="wh-recommend" ${more ? "" : "hidden"}>
          <a class="wh-portal"><span class="wh-window"></span>
          <span><small>다른 세계로</small><b></b></span><i aria-hidden="true">↗</i></a>
          <button type="button" class="wh-swap" aria-label="다른 추천 보기" title="다른 추천 보기" ${worlds.length > 2 ? "" : "hidden"}>↻</button>
          </div>
        </div>
        <div class="wh-under">
          <span role="status"><span class="wh-note"></span><span class="wh-limit" hidden> 견본은 앞 40자까지 보여요. 글꼴 코드에는 원문이 모두 담겨요.</span></span>
          <div><button type="button" class="wh-code">글꼴 코드 복사</button>
            <a class="wh-take" href="./font-studio.html#draw">여덟 칸 이어 그리기 ↗</a></div>
        </div>
      </div>`;
    const find = selector => main.querySelector(selector);
    find(".wh-current b").textContent = world.name;
    find(".wh-number").textContent = [index + 1, worlds.length].map(i => String(i).padStart(2, "0")).join(" / ");
    find("h1").textContent = world.title || world.name;
    find(".wh-eyebrow").textContent = "폰꾸의 " + names[world.lead];
    find(".wh-lead p").textContent = world.intro || world.description;
    const input = find("input");
    input.value = phrase;
    input.oninput = e => { if (!e.isComposing) updateText(input.value); };
    input.oncompositionend = () => updateText(input.value);
    const all = find(".wh-all");
    all.onclick = e => {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      open(all);
    };
    main.querySelectorAll(".wh-arrow").forEach((a,i) => link(a, turn(i ? 1 : -1)));
    find(".wh-random").onclick = () => {
      const target = catalog.pick(world.id);
      if (target) navigate(target);
    };
    let offset = 1;
    function recommend() {
      const next = turn(offset);
      link(find(".wh-portal"), next);
      find(".wh-portal b").textContent = next.name;
      previews.render(find(".wh-window"), next, phrase);
    }
    find(".wh-swap").onclick = () => {
      offset = offset % (worlds.length - 1) + 1;
      recommend();
    };

    // 각 장면은 여러 주제를 설명할 수 있다. 순번 대신 내용 ID로 다른 세계에 이어 준다.
    const article = document.createElement("section");
    article.className = "wh-story k-wrap";
    previews.style(article, world);
    article.dataset.appearance = world.appearance;
    article.setAttribute("aria-label", "폰꾸의 특징");
    article.innerHTML = `
      <div class="wh-story-head">
        <h2>폰꾸는 어떻게 작동할까요?</h2>
        <button type="button" class="wh-more">다음 설명 →</button>
      </div>
      <div class="wh-tabs" role="group" aria-label="설명 고르기"></div>
      <div class="wh-detail" aria-live="polite">
        <div><h3></h3><p></p><a></a></div>
        <div class="wh-proof"></div>
      </div>
      <details class="wh-read"><summary>전체 설명을 순서대로 읽기</summary></details>
      <div class="wh-again" ${more ? "" : "hidden"}>
        <h2>같은 문장, 다른 세계</h2>
        <p>지금 읽은 내용을 다른 방식으로 살펴보세요.</p>
        <div class="wh-cards"></div>
      </div>
      <a class="wh-gallery" href="./showcase.html">폰꾸로 만든 작품은 활용 갤러리에서 <span>사례 보러 가기 ↗</span></a>`;
    const inStory = selector => article.querySelector(selector);
    const jumps = {build:["#maker","여덟 칸 살펴보기"], edit:["#fix","ㅅ의 변화를 직접 보기"],
      make:["#ai","AI 요청과 답 원문 보기"], express:["#jamo","자모마다 효과 주기"], use:["#web","코드와 사용법 보기"]};
    const tabs = [];
    inStory(".wh-detail h3").tabIndex = -1;
    const cards = [];
    for (let i = 0; i < Math.min(3, worlds.length - 1); i++) {
      const target = turn(1 + (i + 1) % (worlds.length - 1));
      const a = document.createElement("a");
      a.innerHTML = '<span class="wh-window"></span><b></b>';
      a.querySelector("b").textContent = target.name + " ↗";
      cards.push({a, target});
      inStory(".wh-cards").append(a);
    }
    let current = 0;
    const renderProof = () => {
      const key = world.story[current].covers[0];
      const proof = inStory(".wh-proof");
      if (key === "build" || key === "edit") {
        proof.innerHTML = key === "build" ?
          '<strong>ㄱ ㄴ ㅁ ㅅ ㅇ ㆍ ㅡ ㅣ</strong><span>여덟 칸 → 자모 40개 → 한글 11,172자</span>' :
          '<strong>ㅁ → 꿈 · 봄</strong><span>두 받침이 공유하는 원형은 하나예요.</span>';
      } else {
        const text = document.createElement("span");
        text.className = "font-kku";
        text.dataset.size = "clamp(20px, 5vw, 44px)";
        text.dataset.wrapUnit = "glyph";
        text.dataset.jamoSet = key === "make" ? "claude-pen-1" : "claude-marker-1";
        text.textContent = snippet() || world.story[current].sample;
        proof.dataset.ink = key;
        proof.replaceChildren(text);
        FontKku.upgrade(text);
      }
    };
    function show(index, save = false) {
      current = index;
      const part = world.story[index], key = part.covers[0];
      if (save) record(world, key, true);
      tabs.forEach((button,i) => button.setAttribute("aria-pressed", String(i === index)));
      inStory(".wh-detail h3").textContent = part.title;
      inStory(".wh-detail p").textContent = part.body;
      const ref = inStory(".wh-detail a");
      ref.href = jumps[key][0];
      ref.textContent = jumps[key][1] + " →";
      cards.forEach(({a, target}) => link(a, target, key));
      renderProof();
    }
    world.story.forEach((part,i) => {
      const b = document.createElement("button");
      b.type = "button";
      b.textContent = part.covers.map(key => names[key]).join(" · ");
      b.onclick = () => show(i, true);
      tabs.push(b);
      inStory(".wh-tabs").append(b);
      const block = document.createElement("div");
      const title = document.createElement("strong"), paragraph = document.createElement("p");
      title.textContent = part.title;
      paragraph.textContent = part.body;
      block.append(title, paragraph);
      inStory(".wh-read").append(block);
    });
    inStory(".wh-more").onclick = () => show((current + 1) % tabs.length, true);
    const scene = stage.mount(main, world, getState(world.id), design, updateText);
    function refreshPreviews() {
      if (more) recommend();
      cards.forEach(({a,target}) => previews.render(a.querySelector(".wh-window"), target, phrase));
    }
    return { world, main, renderProof, article, scene, input, refreshPreviews,
      setText() {
        const short = snippet();
        find(".wh-limit").hidden = phrase === short;
        scene.setText(short, phrase);
      },
      select: topic => show(Math.max(0, world.story.findIndex(p => p.covers.includes(topic)))),
      dispose() {
        scene.dispose();
        [main, article].forEach(root => root.querySelectorAll(".wh-window").forEach(previews.cancel));
      }
    };
  }
  function displayWarning(message, world) {
    notice.textContent = message + " ";
    if (world) {
      const retry = document.createElement("button");
      retry.type = "button";
      retry.textContent = "다시 시도";
      retry.onclick = () => navigate(world);
      notice.append(retry);
    }
    const list = document.createElement("a");
    list.href = "./worlds.html";
    list.textContent = "모든 세계 보기";
    notice.append("　",list);
    notice.hidden = false;
  }

  async function navigate(world, topic, mode = "choose", anchor = "") {
    if (!world) return;
    const token = ++request;
    const was = active;
    let candidate;
    notice.hidden = true;
    mount.setAttribute("aria-busy", "true");
    if (!was) {
      previews.style(mount, world);
      mount.dataset.loading = world.name;
    }
    try {
      const [design] = await Promise.all([
        previews.load(world), asset(world, "style.css"), asset(world, "main.js")
      ]);
      if (token !== request) return;
      if (!maker) {
        if (!window.FontKkuLanding) await parsed;
        if (token !== request) return;
        maker = window.FontKkuLanding;
        if (!maker) throw new Error("landing-maker");
        if (read(textKey) !== null) maker.setText(snippet());
      }
      if (!stage.ready(world.id)) throw new Error(world.id);
      remember();
      candidate = build(world, design);
      // 실제 문서의 CSS와 너비로 준비한다. 실패하면 앞 세계와 원래 편집기를 유지한다.
      candidate.main.classList.add("wh-measuring");
      mount.append(candidate.main);
      candidate.setText();
      const last = was?.scene.leave();
      const chosen = topic && world.story.some(item => item.covers.includes(topic)) ? topic : "";
      if (mode !== "history") record(world, chosen, mode === "first", anchor);
      was?.dispose();
      mount.replaceChildren(candidate.main);
      candidate.main.classList.remove("wh-measuring");
      candidate.main.querySelector(".wh-links").append(actions);
      story.replaceChildren(candidate.article);
      active = candidate;
      page.classList.add("wh-ready");
      oldTitle.setAttribute("aria-level", "2");
      candidate.refreshPreviews();
      candidate.select(chosen);
      write(idKey, world.id);
      if (mode !== "history" && !(mode === "first" && performance.getEntriesByType("navigation")[0]?.type === "reload")) {
        catalog.visit(world.id);
      }
      end.hidden = worlds.length < 2;
      if (!end.hidden) {
        const links = end.querySelectorAll("a");
        links[1].onclick = e => {
          if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
          e.preventDefault();
          open(links[1]);
        };
        const {seen} = catalog.snapshot();
        const other = worlds.find(w => w !== world && !seen.includes(w.id)) ||
          worlds[(worlds.indexOf(world) + 1) % worlds.length];
        links[2].textContent = other.name + "으로 가기 →";
        link(links[2], other);
      }
      if (mode === "choose" && !chosen) {
        candidate.main.querySelector("h1").focus({ preventScroll: true });
        window.scrollTo(0, 0);
      }
      if (chosen) {
        if (mode === "choose") candidate.article.querySelector("h3").focus({preventScroll:true});
        candidate.article.scrollIntoView({block:"start"});
      }
      if (anchor === "#worlds") open(candidate.main.querySelector(".wh-all"));
      else if (mode === "first" && anchor && anchor !== "#maker-draw") {
        document.getElementById(anchor.slice(1))?.scrollIntoView({block:"start"});
      }
      candidate.scene.enter(last);
    } catch (error) {
      if (token !== request) return;
      if (candidate && candidate !== active) {
        candidate.dispose();
        candidate.main.remove();
      }
      catalog.fail(world.id);
      if (active && mode === "history") record(active.world, "", true);
      displayWarning(world.name + "을 열지 못했습니다. 아래에서 글꼴을 계속 만들 수 있어요.", world);
    } finally {
      if (token === request) {
        mount.removeAttribute("aria-busy");
        delete mount.dataset.loading;
      }
    }
  }

  function route(mode) {
    if (mode === "history" && catalog.isOpen()) return;
    const anchor = location.hash;
    if (mode === "history" && anchor === "#worlds") {
      open(active?.main.querySelector(".wh-all"));
      return;
    }
    const fileHash = anchor.startsWith("#world=");
    const params = new URLSearchParams(fileHash ? anchor.slice(1) : location.search);
    const legacy = mode === "first" && anchor && !fileHash && anchor !== "#worlds" &&
      (anchor === "#maker-draw" || document.getElementById(anchor.slice(1)));
    const id = legacy ? "factory" : params.get("world") || history.state?.homeWorld;
    const target = catalog.resolve(id);
    const choice = target || (id && catalog.resolve("factory")) || catalog.pick();
    if (!choice) return displayWarning("준비된 세계가 없어 여덟 칸 체험으로 연결했습니다.");
    if (active?.world.id === choice.id && !fileHash && anchor) return;
    navigate(choice, legacy ? null : params.get("topic"), mode, fileHash ? "" : anchor).then(() => {
      if (id && !target && active?.world === choice) displayWarning("찾는 세계가 없어 " + choice.name + "으로 안내합니다.");
    });
  }

  window.addEventListener("pagehide", remember);
  window.addEventListener("popstate", () => route("history"));
  window.addEventListener("pageshow", event => {
    if (event.persisted && active) {
      write(idKey, active.world.id);
      const value = read(textKey);
      if (value !== null && phrase !== value) updateText(value);
    }
  });
  route("first");
})();
