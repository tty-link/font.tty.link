/* 테마별 도입, 공통 제품 소개, 직접 체험과 글꼴 받기를 하나의 주소로 관리한다. */
(function () {
  "use strict";
  const catalog = window.WorldCatalog, stage = window.WorldStage, previews = window.WorldPreview;
  if (!catalog || !stage || !previews || !catalog.worlds.length) return;
  const worlds = catalog.worlds;
  const mount = document.querySelector("[data-world-mount]");
  const notice = document.querySelector("[data-world-alert]");
  const urls = new Map();
  const idKey = "font-kku:world-id";
  const settingsKey = "font-kku:world-state:";
  const settings = new Map();
  const sample = "꿈이 피는 봄";
  let active = null, request = 0;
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

  function asset(path) {
    if (urls.has(path)) return urls.get(path);
    const css = path.endsWith(".css");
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
    if (!active || active.product.busy || active.film?.paused || worlds.length < 2 || paused || !Number(pace) || document.hidden ||
        document.querySelector("[data-demo-nav][data-open]") ||
        active.main.querySelector(".wh-options").open || catalog.isOpen() || !notice.hidden || held || window.scrollY > 4 ||
        document.getSelection()?.isCollapsed === false) return false;
    const focus = document.activeElement;
    return !focus || focus === document.body || focus === active.main.querySelector("h1") ||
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
      currentId:active?.world.id, text:edited ? phrase : "", preview:previews.render, trigger,
      choose:world => navigate(world)
    });
  }

  function updateText(value) {
    if (value !== phrase) {
      edited = true;
      phrase = value;
      unsaved = !FontKkuDemo.savePhrase(phrase);
    }
    if (!active) return;
    if (active.input.value !== phrase) active.input.value = phrase;
    active.setText();
  }

  function link(el, target) {
    el.href = address(target);
    el.onclick = e => {
      if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey || e.button !== 0) return;
      e.preventDefault();
      navigate(target);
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
    main.append(document.getElementById("home-template").content.cloneNode(true));
    const find = selector => main.querySelector(selector);
    find(".wh-controls").hidden = find(".wh-recommend").hidden = !more;
    find(".wh-swap").hidden = worlds.length < 3;
    find(".wh-current b").textContent = world.name;
    find(".wh-number").textContent = [index + 1, worlds.length].map(i => String(i).padStart(2, "0")).join(" / ");
    find("[data-try-label]").textContent = world.name + "에서 직접 해 보기";
    find(".wh-story").textContent = world.intro || world.description;
    find(".wh-guide").href = about(world);
    for (const a of main.querySelectorAll(".wh-feature")) a.href = about(world, {topic:a.dataset.topic});
    for (const a of main.querySelectorAll("[data-anchor]")) a.href = about(world, {anchor:a.dataset.anchor});
    for (const button of main.querySelectorAll("[data-go]")) {
      button.onclick = () => {
        const heading = find("#" + button.dataset.go);
        heading.focus({preventScroll:true});
        heading.scrollIntoView({block:"start", behavior:"instant"});
      };
    }
    find(".wh-options").addEventListener("toggle", restartClock);
    let copyTimer;
    find(".wh-copy-link").onclick = () => {
      clearTimeout(copyTimer);
      const url = address(world).href;
      const note = find(".wh-copy-status");
      const fallback = () => { note.textContent = "현재 세계 주소　" + url; };
      if (!navigator.clipboard?.writeText) return fallback();
      navigator.clipboard.writeText(url).then(() => {
        note.textContent = world.name + " 주소를 복사했어요. 입력한 문장은 공유되지 않아요.";
        copyTimer = setTimeout(() => { note.textContent = ""; }, 4200);
      }, fallback);
    };
    const input = find(".wh-input input");
    find(".wh-plain").onclick = e => FontKkuSite.copyText(input.value, e.currentTarget);
    let composing = false, displayed;
    // 조합 중에는 입력 칸과 저장한 원문을 건드리지 않고 견본만 따라 그린다.
    input.addEventListener("compositionstart", () => { composing = true; });
    input.oninput = e => {
      if (active?.input !== input) return;
      if (e.isComposing || composing) active.setText(input.value);
      else updateText(input.value);
    };
    input.addEventListener("compositionend", () => {
      composing = false;
      if (active?.input === input) updateText(input.value);
    });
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
      previews.render(find(".wh-window"), next, next.teaser || next.story[0].sample);
    }
    find(".wh-swap").onclick = () => {
      offset = offset % (worlds.length - 1) + 1;
      recommend();
    };

    const product = WorldProduct.mount(main, restartClock);
    const scene = stage.mount(main, world, getState(world.id), design, product.onInk);
    const film = window.WorldFilm?.mount(main, world, restartClock);
    if (!film) {
      find(".wh-visual").textContent = world.title || world.name;
      find(".wh-cover").classList.add("wh-static");
    }
    return { world, main, scene, product, film, input, showPace,
      refreshPreviews() { if (more) recommend(); },
      setText(value = phrase) {
        find(".wh-unsaved").hidden = !unsaved;
        // 취소하면 이전 문장으로 돌아가고, 확정 뒤 같은 input이 와도 한 번만 그린다.
        if (value === displayed) return;
        displayed = value;
        // 긴 입력도 원문을 남긴다. 견본에 그리는 분량만 제한한다.
        const short = FontKkuDemo.previewText(value);
        find(".wh-limit").hidden = value === short;
        scene.setText(short, value);
      },
      dispose() {
        clearTimeout(copyTimer);
        film?.dispose();
        product.dispose();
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
      const folder = "./worlds/" + world.id + "/";
      const [design] = await Promise.all([
        previews.load(world), asset(folder + "style.css"), asset(previews.scriptPath(world, "main")),
        world.handwriting && asset("./handwriting-pad.js"),
        world.handwriting && asset("./handwriting-principles.js")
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
      candidate.film?.start(mode !== "history" && !list);
      if (!list && (mode === "choose" || mode === "hash")) {
        candidate.main.querySelector("h1").focus({ preventScroll: true });
        window.scrollTo({top:0, behavior:"instant"});
      }
      if (list) open(candidate.main.querySelector(".wh-all"));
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
    "web-title", "web-code", "font-files", "more", "limits", "english", "english-title", "english-code"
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
