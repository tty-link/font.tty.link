/* 홈은 한 문장과 한 가지 체험을 보여 준다. 각 주제의 본문과 편집기는 about.html에서 연다. */
(function () {
  "use strict";
  const catalog = window.WorldCatalog, stage = window.WorldStage, previews = window.WorldPreview;
  if (!catalog || !stage || !previews || !catalog.worlds.length) return;
  const worlds = catalog.worlds;
  const names = stage.names;
  const mount = document.querySelector("[data-world-mount]");
  const notice = document.querySelector("[data-world-alert]");
  const urls = new Map();
  const idKey = "font-kku:world-id";
  const settingsKey = "font-kku:world-state:";
  const settings = new Map();
  const sample = "꿈이 피는 봄";
  let active = null, request = 0, timer;
  const read = (key) => { try { return sessionStorage.getItem(key); } catch (_) { return null; } };
  const write = (key, value) => { try { sessionStorage.setItem(key, value); } catch (_) {} };
  const stored = FontKkuDemo.readPhrase();
  let phrase = stored ?? sample, edited = stored !== null, unsaved = false;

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

  function address(world) {
    return new URL(catalog.destination(world), location.href);
  }

  function about(world, params = {}) {
    return "./about.html#" + new URLSearchParams({world:world.id, ...params});
  }

  // 처음 들어온 주소·자동 전환은 현재 항목만 바꾼다. 직접 고른 세계는 뒤로 돌아갈 수 있게 남긴다.
  function record(world, replace) {
    const url = new URL(location.href);
    url.searchParams.delete("world");
    url.searchParams.delete("topic");
    url.hash = address(world).hash;
    const state = { homeWorld:world.id };
    const method = replace ? "replaceState" : "pushState";
    try { history[method](state, "", url); }
    catch (_) { history[method](state, "", url.hash); }
  }

  let idleTimer, idleVersion = 0, held = false, paused = false;
  let pace = catalog.pace();
  function canRotate() {
    if (!active || active.film?.paused || worlds.length < 2 || paused || !Number(pace) || document.hidden ||
        document.querySelector("[data-demo-nav][data-open]") ||
        active.main.querySelector(".wh-options").open || catalog.isOpen() || !notice.hidden || held || window.scrollY > 4 ||
        document.getSelection()?.isCollapsed === false) return false;
    const focus = document.activeElement;
    return !focus || focus === document.body || focus === active.main.querySelector("h1") || focus === active.film?.title ||
      focus.matches(".wh-rotation") || (focus.matches(".wh-all") && !focus.matches(":focus-visible"));
  }
  function stopClock() {
    idleVersion++;
    clearTimeout(idleTimer);
    active?.main.classList.remove("wh-counting");
  }
  function restartClock() {
    stopClock();
    if (!canRotate() || mount.hasAttribute("aria-busy")) return;
    const version = idleVersion;
    const delay = Number(pace) * 1000;
    // 마지막 10초만 예고한다. 화면을 만지면 처음부터 다시 센다.
    idleTimer = setTimeout(() => {
      if (version !== idleVersion || !canRotate()) return;
      active.main.classList.add("wh-counting");
      idleTimer = setTimeout(() => {
        if (version !== idleVersion || !canRotate()) return;
        const target = catalog.pick(active.world.id);
        if (target && target !== active.world) navigate(target, "auto");
      }, 10000);
    }, delay - 10000);
  }

  function onPreference() {
    const next = catalog.pace();
    if (next !== pace) paused = false;
    pace = next;
    active?.showPace();
    restartClock();
  }
  window.addEventListener("world-preference", onPreference);
  // 스크롤·입력·선택 중에는 무대를 교체하지 않는다. 탭 복귀 시에도 온전한 대기 시간을 준다.
  // 예고를 보고 포인터를 움직이기 시작한 사람에게는 고를 시간을 다시 준다.
  document.addEventListener("pointermove", () => {
    if (active?.main.classList.contains("wh-counting")) restartClock();
  }, { passive:true });
  document.addEventListener("pointerdown", () => { held = true; stopClock(); }, true);
  for (const event of ["pointerup", "pointercancel"]) {
    document.addEventListener(event, () => { held = false; restartClock(); }, true);
  }
  for (const event of ["keydown", "input", "focusin", "focusout", "selectionchange", "visibilitychange", "scroll"]) {
    document.addEventListener(event, restartClock, {capture:true, passive:true});
  }
  window.addEventListener("blur", () => { held = false; stopClock(); });
  window.addEventListener("focus", restartClock);

  function open(trigger) {
    stopClock();
    if (!catalog.isOpen()) catalog.open({
      currentId:active?.world.id, text:phrase || sample, preview:previews.render, trigger,
      choose:world => navigate(world)
    });
  }

  function updateText(value) {
    if (value === phrase) return;
    edited = true;
    phrase = value;
    unsaved = !FontKkuDemo.savePhrase(phrase);
    if (!active) return;
    if (active.input.value !== phrase) active.input.value = phrase;
    active.setText();
    clearTimeout(timer);
    timer = setTimeout(() => active.refreshPreviews(), 120);
  }

  function link(el, target) {
    el.href = address(target);
    el.onclick = e => {
      if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey || e.button !== 0) return;
      e.preventDefault();
      navigate(target);
    };
  }

  // 주제마다 하나의 그림과 한 문장을 쓴다. 순서와 제목은 그 세계의 원고를 따른다.
  const sketches = {
    build: '<path d="M8 15h14v13M33 15v13h13M8 39h14v13H8zM32 51l7-13 8 13"/><path class="accent" d="M63 16h16v16M88 13v23m0-12h8M71 42h17v13H71z"/>',
    edit: '<path d="M7 20h25v25H7zM41 33h19l-6-6m6 6-6 6"/><rect class="accent" x="70" y="20" width="25" height="25" rx="9"/>',
    make: '<path d="M12 42l26-27 11 11-26 27-15 4zM33 21l11 11M12 42l11 11M38 56h27"/><path class="accent" d="M73 12q2 16 15 17-13 2-15 17-2-15-15-17 13-1 15-17zM90 44v12m-6-6h12"/>',
    express: '<path d="M24 14h14v13m7-13h14v13M26 36h49m-24 0v-9"/><path class="accent" d="M38 47h25v12H38zM16 45l6 6m55-26 11-8m-9 22 10 3"/>',
    use: '<rect x="9" y="9" width="84" height="50" rx="6"/><path d="M10 22h82M19 16h1m7 0h1"/><path class="accent" d="M28 32h14v15m10-17v21m0-11h9m13-10v21"/>'
  };
  function features(list, world) {
    const entries = new Map();
    for (const part of world.story) {
      for (const topic of part.covers) if (!entries.has(topic)) entries.set(topic, part);
    }
    for (const [topic, part] of entries) {
      const info = FontKkuWorlds.topics[topic];
      const a = document.createElement("a");
      a.className = "wh-feature";
      a.dataset.topic = topic;
      a.href = about(world, {topic});
      a.innerHTML = `<span class="wh-sketch" aria-hidden="true">
          <svg viewBox="0 0 104 68" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round">${sketches[topic] || sketches.build}</svg>
        </span><span class="wh-feature-text"><strong></strong><span></span></span>
        <span class="wh-pointer" aria-hidden="true">↗</span>`;
      a.querySelector("strong").textContent = part.covers.length === 1 ? part.title : names[topic];
      a.querySelector(".wh-feature-text span").textContent = info.summary || info.fact;
      list.append(a);
    }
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
          <div class="wh-current"><span class="wh-number"></span><b></b>
            <button type="button" class="wh-copy-link" aria-label="현재 세계 주소 복사" title="현재 세계 주소 복사">
              <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
                <path d="M9 15l6-6M10 6l2-2a5.65 5.65 0 018 8l-2 2M14 18l-2 2a5.65 5.65 0 01-8-8l2-2"/>
              </svg>
            </button>
          </div>
          <div class="wh-controls" ${more ? "" : "hidden"}>
            <button class="wh-rotation" type="button" hidden>
              <svg aria-hidden="true" width="14" height="14" viewBox="0 0 14 14" fill="currentColor">
                <path class="wh-pause" d="M2 2h3v10H2zm7 0h3v10H9z"/>
                <path class="wh-play" d="M3 1l10 6-10 6z"/>
              </svg><span></span>
            </button>
            <a class="wh-all" href="./worlds.html" aria-haspopup="dialog"><span class="wh-rate"></span>모든 세계<span class="wh-grid" aria-hidden="true"></span></a>
          </div>
        </div>
        <div class="wh-stage">
          <div class="wh-lead">
            <div class="wh-eyebrow"></div>
            <h1 id="world-heading" tabindex="-1"></h1>
            <p></p>
          </div>
          <div class="wh-frame"><div class="wh-letters"></div></div>
        </div>
        <div class="wh-bar">
          <label class="wh-input"><span>내 문장</span><input type="text" aria-label="내 문장" placeholder="꿈이 피는 봄" autocomplete="off"></label>
          <button type="button" class="wh-action"></button>
          <div class="wh-recommend" ${more ? "" : "hidden"}>
          <a class="wh-portal"><span class="wh-window"></span>
          <span><small>다른 세계로</small><b></b></span><i aria-hidden="true">↗</i></a>
          <button type="button" class="wh-swap" aria-label="다른 추천 보기" title="다른 추천 보기" ${worlds.length > 2 ? "" : "hidden"}>↻</button>
          </div>
        </div>
        <div class="wh-under">
          <span role="status"><span class="wh-note"></span><span class="wh-unsaved" hidden> 이 화면을 벗어나면 입력한 문장이 사라질 수 있어요.</span><span class="wh-limit" hidden> 견본은 앞 40자까지 보여요. 글꼴 코드에는 원문이 모두 담겨요.</span></span>
          <details class="wh-options">
            <summary>더 해보기</summary>
            <div class="wh-extras"><div class="wh-extra"></div>
              <button type="button" class="wh-code">글꼴 코드 복사</button>
            </div>
          </details>
        </div>
      </div>
      <section class="wh-overview" aria-labelledby="overview-title">
        <div class="k-wrap">
          <div class="wh-caption">
            <h2 id="overview-title">폰꾸로 할 수 있는 일</h2>
            <a class="wh-guide">폰꾸 알아보기 →</a>
          </div>
          <div class="wh-features"></div>
        </div>
      </section>
      <div class="wh-next k-wrap">
        <h2>내 글씨로 만들어 볼까요?</h2>
        <div><a class="wh-take wh-studio" href="./font-studio.html#draw">작업실에서 이어 그리기 ↗</a>
          <a href="./showcase.html">갤러리 구경하기 →</a></div>
        <small class="wh-problem" role="status"></small>
      </div>`;
    const find = selector => main.querySelector(selector);
    find(".wh-current b").textContent = world.name;
    find(".wh-number").textContent = [index + 1, worlds.length].map(i => String(i).padStart(2, "0")).join(" / ");
    find("h1").textContent = world.title || world.name;
    find(".wh-eyebrow").textContent = "폰꾸의 " + names[world.lead];
    find(".wh-lead p").textContent = world.intro || world.description;
    find(".wh-guide").href = about(world);
    features(find(".wh-features"), world);
    find(".wh-options").addEventListener("toggle", restartClock);
    find(".wh-copy-link").onclick = () => {
      const url = address(world).href;
      const note = find(".wh-note");
      const fallback = () => { note.textContent = "현재 세계 주소　" + url; };
      if (!navigator.clipboard?.writeText) return fallback();
      navigator.clipboard.writeText(url).then(() => {
        note.textContent = world.name + " 주소를 복사했어요. 입력한 문장은 공유되지 않아요.";
      }, fallback);
    };
    const input = find("input");
    let composing = false;
    input.oncompositionstart = () => { composing = true; };
    input.oninput = e => { if (!e.isComposing && !composing) updateText(input.value); };
    input.oncompositionend = () => { composing = false; updateText(input.value); };
    const all = find(".wh-all");
    all.onclick = e => {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      open(all);
    };
    // 일시정지는 현재 홈에서만 적용하고, 방문·새로고침 설정은 목록에서만 바꾼다.
    const rotation = find(".wh-rotation");
    rotation.onclick = () => {
      paused = !paused;
      showPace();
      restartClock();
    };
    function showPace() {
      const automatic = !!Number(pace);
      const label = automatic ? Number(pace)/60 + "분" :
        pace === "visit" ? "방문마다" : pace === "pinned" ? "고정 중" : "그대로";
      all.title = "세계 선택과 전환 설정";
      find(".wh-rate").textContent = automatic ? "" : label;
      rotation.hidden = !automatic;
      rotation.classList.toggle("is-paused", paused);
      rotation.title = "세계 자동 전환 " + (paused ? "다시 시작" : "일시정지") + " · " + label + " 간격";
      rotation.setAttribute("aria-label", rotation.title);
      rotation.querySelector("span").textContent = paused ? "재개" : "자동 " + label;
    }
    showPace();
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

    const scene = stage.mount(main, world, getState(world.id), design);
    const film = window.WorldFilm?.mount(main, world, restartClock);
    return { world, main, scene, film, input, showPace,
      refreshPreviews() { if (more) recommend(); },
      setText(value = phrase) {
        // 긴 입력도 원문을 남긴다. 견본에 그리는 분량만 제한한다.
        const short = FontKkuDemo.previewText(value);
        find(".wh-limit").hidden = value === short;
        find(".wh-unsaved").hidden = !unsaved;
        scene.setText(short, value);
      },
      dispose() {
        film?.dispose();
        scene.dispose();
        previews.cancel(find(".wh-window"));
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

  async function navigate(world, mode = "choose", list = false) {
    if (!world) return;
    stopClock();
    const started = idleVersion;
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
      if (mode === "auto" && (started !== idleVersion || !canRotate())) return;
      if (!stage.ready(world.id)) throw new Error(world.id);
      remember();
      candidate = build(world, design);
      // 실제 문서의 CSS와 너비로 준비한다. 실패하면 앞 세계와 입력값을 유지한다.
      candidate.main.classList.add("wh-measuring");
      mount.append(candidate.main);
      // 직접 쓴 문장은 세계를 바꿔도 유지한다. 그전에는 마지막 장면의 예문을 이어 쓴다.
      const value = edited ? phrase : candidate.film?.example ?? sample;
      candidate.input.value = value;
      candidate.setText(value);
      const last = was?.scene.leave();
      // #worlds에서 새로고침할 때 기존 목록을 덮어쓰고 또 한 칸 쌓지 않는다.
      const resumeList = list && history.state?.worldCatalog && history.state.homeWorld === world.id;
      if (!resumeList && (mode !== "history" || history.state?.homeWorld !== world.id)) {
        record(world, mode !== "choose");
      }
      was?.dispose();
      mount.replaceChildren(candidate.main);
      candidate.main.classList.remove("wh-measuring");
      phrase = value;
      active = candidate;
      candidate.refreshPreviews();
      write(idKey, world.id);
      if (mode !== "history") catalog.visit(world.id);
      if (mode !== "history" && !list) candidate.film?.start();
      if (!list && (mode === "choose" || mode === "hash")) {
        const focus = candidate.film?.showing ? candidate.film.title : candidate.main.querySelector("h1");
        focus.focus({ preventScroll: true });
        window.scrollTo(0, 0);
      }
      if (list) open(candidate.main.querySelector(".wh-all"));
      if (!candidate.film?.showing) candidate.scene.enter(last);
    } catch (error) {
      if (token !== request) return;
      if (candidate && candidate !== active) {
        candidate.dispose();
        candidate.main.remove();
      }
      catalog.fail(world.id);
      if (active && (mode === "history" || mode === "hash")) record(active.world, true);
      displayWarning(world.name + "을 열지 못했어요. 다른 세계를 선택하거나 다시 시도해 주세요.", world);
    } finally {
      if (token === request) {
        mount.removeAttribute("aria-busy");
        delete mount.dataset.loading;
        restartClock();
      }
    }
  }

  // 본문을 옮기기 전에 공유된 앵커를 보존한다. 예전 주소를 뒤로 가기 기록에 남기지 않는다.
  const sections = new Set([
    "maker-draw", "maker", "hero-title", "maker-line", "fix", "fix-title", "ai", "ai-title",
    "ai-panel", "ai-prompt", "ai-answers", "jamo", "jamo-title", "vary", "make-shape", "web",
    "web-title", "web-code", "more", "limits", "english", "english-title", "english-code"
  ]);
  function route(mode) {
    if (catalog.isOpen()) return;
    const anchor = location.hash.slice(1);
    const list = anchor === "worlds";
    if (mode === "history" && list && active &&
        (!history.state?.homeWorld || history.state.homeWorld === active.world.id)) {
      open(active.main.querySelector(".wh-all"));
      return;
    }
    const hash = new URLSearchParams(anchor);
    const query = new URLSearchParams(location.search);
    const explicit = hash.get("world") || query.get("world");
    const topic = hash.get("topic") || query.get("topic");
    if (sections.has(anchor) || Object.hasOwn(FontKkuWorlds.topics, topic)) {
      const source = catalog.resolve(explicit) || catalog.resolve("factory") || worlds[0];
      location.replace(about(source, sections.has(anchor) ? {anchor} : {topic}));
      return;
    }
    const previous = history.state?.homeWorld || read(idKey);
    const nav = performance.getEntriesByType("navigation")[0]?.type;
    const revisit = mode === "first" && nav === "reload" && history.state?.homeWorld && !list;
    const restore = mode === "history" || nav === "back_forward";
    // #world=<id>가 정식 주소다. 예전 ?world= 주소와 짧은 #id도 받는다.
    const id = revisit ? null : list ? history.state?.homeWorld : explicit || anchor;
    const target = catalog.resolve(id);
    const choice = target || (id && catalog.resolve("factory")) || catalog.arrival(previous);
    if (!choice) return displayWarning("지금은 열 수 있는 세계가 없어요. 폰꾸 소개에서 계속 살펴보세요.");
    const intent = restore && history.state?.homeWorld ? "history" : mode === "history" ? "hash" : "first";
    navigate(choice, intent, list).then(() => {
      if (id && !target && active?.world === choice) displayWarning("찾는 세계가 없어 " + choice.name + "으로 안내합니다.");
    });
  }

  window.addEventListener("pagehide", () => { remember(); stopClock(); });
  window.addEventListener("popstate", () => route("history"));
  window.addEventListener("pageshow", event => {
    if (event.persisted && active) {
      onPreference();
      write(idKey, active.world.id);
      const value = FontKkuDemo.readPhrase();
      if (!unsaved && value !== null && phrase !== value) updateText(value);
    }
  });
  route("first");
})();
