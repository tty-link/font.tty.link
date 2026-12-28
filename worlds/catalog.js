/* 같은 문장을 다른 세계에서 보기. 방문을 확정하는 곳은 무대가 준비된 뒤의 visit 한 곳이다. */
(function (root) {
  "use strict";

  const RECORD = "font-kku:worlds:v1";
  const FAILED = "font-kku:worlds:failed";
  const LIST = "font-kku:worlds:list";
  const DAY = 86400000;
  const speeds = { "60":"자동 1분", "180":"자동 3분", "300":"자동 5분", visit:"방문마다", keep:"그대로" };

  function parsed(raw) {
    try { return JSON.parse(raw) || {}; } catch (_) { return {}; }
  }

  function createCatalog(entries, { random = Math.random, now = Date.now, store, tab, unavailable = () => {} } = {}) {
    // 회차에는 남은 목록 대신 이미 연 ID만 적는다. 새로 등록한 세계는 바로 후보가 된다.
    const worlds = (Array.isArray(entries) ? entries : []).filter(w => w && w.id && (!w.status || w.status === "published"));
    const names = new Map();
    for (const world of worlds) {
      names.set(world.id, world);
      for (const alias of world.aliases || []) names.set(alias, world);
    }
    const resolve = id => names.get(id) || null;
    const clean = id => resolve(id)?.id || null;
    const setOf = ids => new Set((Array.isArray(ids) ? ids : []).map(clean).filter(Boolean));
    function read(storage, key) {
      if (!storage) return {};
      try { return parsed(storage.getItem(key)); } catch (_) { unavailable(); return {}; }
    }
    function write(storage, key, value) {
      // 저장소를 생략한 메모리 전용 목록과 브라우저가 접근을 차단한 경우(null)를 구분한다.
      if (!storage) return storage !== null;
      try {
        if (value === null) storage.removeItem(key);
        else storage.setItem(key, JSON.stringify(value));
        return true;
      } catch (_) { unavailable(); return false; }
    }
    function hydrate(saved) {
      const raw = saved.version === 1 ? saved : {};
      return {
        seen: setOf(raw.seen), round: setOf(raw.round), favorites: setOf(raw.favorites),
        pinned: clean(raw.pinned), last: clean(raw.last),
        pace: Object.hasOwn(speeds, raw.pace) ? String(raw.pace) : null
      };
    }
    let data = hydrate(read(store, RECORD));
    const failed = setOf(read(tab, FAILED));
    let nextRound = null;
    function snapshot() {
      return { version: 1, seen: [...data.seen], round: [...data.round], favorites: [...data.favorites],
        pinned: data.pinned, last: data.last, ...(data.pace ? { pace:data.pace } : {}) };
    }
    function save() { return write(store, RECORD, snapshot()); }
    function isNew(world) {
      const first = Date.parse(world.releasedOn);
      const age = now() - first;
      return age >= 0 && age < 14 * DAY;
    }
    function pick(previousId) {
      nextRound = null;
      if (previousId === undefined && data.pinned && !failed.has(data.pinned)) return resolve(data.pinned);
      const previous = clean(previousId) || data.last;
      const ready = worlds.filter(w => !failed.has(w.id));
      if (ready.length < 2) return ready[0] || null;
      const others = ready.filter(w => w.id !== previous);
      const remaining = others.filter(w => !data.round.has(w.id));
      let pool = remaining.length ? remaining : others;
      if (data.seen.size) {
        const unseen = pool.filter(w => !data.seen.has(w.id));
        const fresh = unseen.filter(isNew);
        if (unseen.length) pool = fresh.length ? fresh : unseen;
      }
      const picked = pool[Math.floor(random() * pool.length)];
      // 뒤로 돌아온 세계만 이번 바퀴에 남았을 수도 있다. 뽑은 곳을 실제로 열 때 새 바퀴를 시작한다.
      if (!remaining.length) nextRound = picked.id;
      return picked;
    }
    // 처음 열기·메뉴 복귀·새로고침에만 첫 화면 설정을 적용한다. 직접 고른 주소는 항상 우선한다.
    function arrival(previousId) {
      const start = data.pinned || (data.pace === "keep" && (clean(previousId) || data.last));
      if (start && !failed.has(start)) return resolve(start);
      return pick(clean(previousId) || data.last);
    }
    function setPace(value) {
      if (!Object.hasOwn(speeds, value)) return;
      data.pace = String(value);
      data.pinned = null;
      save();
    }
    function visit(value) {
      const id = clean(value);
      if (!id) return;
      if (failed.delete(id)) write(tab, FAILED, [...failed]);
      if (nextRound === id || worlds.every(w => data.round.has(w.id) || failed.has(w.id))) data.round.clear();
      nextRound = null;
      data.seen.add(id);
      data.round.add(id);
      data.last = id;
      save();
    }
    function fail(value) {
      const id = clean(value);
      if (id === nextRound) nextRound = null;
      if (id) { failed.add(id); write(tab, FAILED, [...failed]); }
    }
    function favorite(value) {
      const id = clean(value);
      if (!id) return;
      if (!data.favorites.delete(id)) data.favorites.add(id);
      return save();
    }
    function pin(value) {
      const id = clean(value);
      if (!id) return false;
      // 고정은 다음 방문에 쓰는 설정이다. 저장하지 못했다면 이전에 고정한 곳을 그대로 표시한다.
      const before = data.pinned;
      data.pinned = data.pinned === id ? null : id;
      if (save()) return true;
      data.pinned = before;
      return false;
    }
    function clear() {
      nextRound = null;
      data = hydrate({});
      failed.clear();
      const saved = write(store, RECORD, null);
      write(tab, FAILED, null);
      write(tab, LIST + ":page", null);
      write(tab, LIST + ":dialog", null);
      return saved;
    }
    function search(filters) {
      const query = filters.search.trim().normalize().toLowerCase();
      const id = query.replace(/^#(?:world=)?/, "");
      return worlds.filter(w => (w.name.normalize().toLowerCase().includes(query) ||
        (id && (w.id.includes(id) || resolve(id) === w))) &&
        (!filters.category || w.category.includes(filters.category)) &&
        (!filters.unseen || !data.seen.has(w.id)) &&
        (!filters.favorites || data.favorites.has(w.id)) &&
        (!filters.fresh || isNew(w)));
    }
    return { worlds, resolve, pick, arrival, setPace, visit, fail, favorite, pin, clear, search, isNew, snapshot,
      sync: raw => { data = hydrate(parsed(raw)); } };
  }

  if (!root) { module.exports = createCatalog; return; }

  let limited = false;
  function unavailable() { limited = true; }
  function storage(name) {
    try { return root[name]; } catch (_) { unavailable(); return null; }
  }
  const tab = storage("sessionStorage");
  const catalog = createCatalog(root.FontKkuWorlds?.worlds, { store: storage("localStorage"), tab, unavailable });
  const { worlds } = catalog;
  function session(key) {
    try { return tab?.getItem(key); } catch (_) { unavailable(); return null; }
  }
  function element(tag, className, text) {
    const el = document.createElement(tag);
    if (className) el.className = className;
    if (text) el.textContent = text;
    return el;
  }
  function button(className, label) {
    const b = element("button", className, label);
    b.type = "button";
    return b;
  }
  const motion = root.matchMedia("(prefers-reduced-motion: reduce)");
  function pace() {
    const state = catalog.snapshot();
    if (state.pinned) return "pinned";
    const selected = state.pace || "60";
    return motion.matches && Number(selected) ? "visit" : selected;
  }
  function changed() { root.dispatchEvent(new Event("world-preference")); }
  function paceControl(select, onChange) {
    if (!select.options.length) {
      select.add(new Option("고정 중", "pinned"));
      for (const [value, name] of Object.entries(speeds)) select.add(new Option(name, value));
      select.onchange = () => {
        catalog.setPace(select.value);
        if (!select.closest(".wc-panel")) select.blur();
        changed();
        onChange?.();
      };
    }
    const value = pace();
    for (const option of select.options) {
      option.hidden = option.value === "pinned" && value !== "pinned";
      option.disabled = option.value === "pinned" || !!(Number(option.value) && motion.matches);
    }
    select.value = value;
    select.title = value === "pinned" ? "첫 화면 고정 중 · 다른 방식을 선택하면 고정을 풀어요" :
      value === "keep" ? "새로고침과 메뉴 복귀 때 보던 세계를 유지해요" :
      value === "visit" ? "새로고침과 메뉴 복귀 때만 다른 세계를 열어요" :
      "새로고침하거나 첫 화면에서 " + Number(value)/60 + "분 동안 쉬면 다음 세계를 열어요";
  }
  function destination(world, topic) {
    const home = location.protocol === "file:" ? "./index.html" : "./";
    return home + "#world=" + encodeURIComponent(world.id) + (topic ? "&topic=" + encodeURIComponent(topic) : "");
  }
  const direct = document.querySelector("[data-world-catalog]");
  let dialog = null;
  // 홈의 popstate보다 먼저 등록해, 다른 주소로 이동하면 라우팅 전에 목록부터 닫는다.
  let dismissOther = null;
  root.addEventListener("popstate", () => dismissOther?.());
  let refresh = null;
  const pageSize = 9;
  function mount(container, { currentId, text, preview, choose, close }) {
    const modal = !direct;
    const sessionKey = LIST + (modal ? ":dialog" : ":page");
    const old = parsed(session(sessionKey));
    const categories = [...new Set(worlds.flatMap(w => w.category))];
    const filters = {
      search: typeof old.search === "string" ? old.search : "",
      category: categories.includes(old.category) ? old.category : "",
      fresh: !!old.fresh, unseen: !!old.unseen, favorites: !!old.favorites
    };
    let limit = Number.isSafeInteger(old.limit) && old.limit > 0 ? old.limit : pageSize;
    let remembered = catalog.resolve(old.focus)?.id;
    const scroll = modal ? container : document.scrollingElement;
    function remember() {
      try {
        tab?.setItem(sessionKey, JSON.stringify({ ...filters, limit, focus: remembered, top: scroll.scrollTop }));
      } catch (_) { unavailable(); }
    }
    const heading = modal ? "h2" : "h1";
    container.innerHTML = `
      <div class="wc-head">
        <${heading} id="wc-title">모든 세계</${heading}>
        <span class="wc-progress"></span>
        ${modal ? '<button type="button" class="wc-close" autofocus>닫기 <span aria-hidden="true">×</span></button>' : ""}
      </div>
      <p class="wc-lead">손편지부터 활자 공장까지, 서로 다른 이야기로 폰꾸의 원리를 만나 보세요.</p>
      <div class="wc-nav">
        <button type="button" class="wc-random">무작위로 열기</button>
        <span class="wc-pinned"></span>
      </div>
      <div class="wc-pace" ${worlds.length < 2 ? "hidden" : ""}>
        <label>세계 전환 <select aria-label="세계 전환 방식"></select></label>
        <p></p>
      </div>
      <div class="wc-filters" role="search" aria-label="세계 찾기">
        <input type="search" placeholder="이름·ID 찾기" aria-label="세계 이름 또는 ID 찾기" autocomplete="off">
        <select aria-label="분류"><option value="">모든 분류</option></select>
        <div class="wc-checks">
          <label><input type="checkbox" name="fresh"> 새로 나온 곳</label>
          <label><input type="checkbox" name="unseen"> 안 본 곳</label>
          <label><input type="checkbox" name="favorites"> 즐겨찾기</label>
        </div>
      </div>
      <div class="wc-results">
        <span class="wc-count" role="status"></span>
        <button type="button" class="wc-reset">전체 보기</button>
      </div>
      <div class="wc-notice" role="status"></div>
      <p class="wc-storage" hidden>브라우저에 저장하지 못한 설정은 이 화면에서만 유지돼요.</p>
      <ul class="wc-grid"></ul>
      <button type="button" class="wc-more">더 보기</button>
      <div class="wc-foot">
        <a href="./showcase.html">활용 작품 보기 ↗</a>
        <button type="button" class="wc-clear">세계 기록 지우기</button>
      </div>`;
    const find = selector => container.querySelector(selector);
    const progress = find(".wc-progress");
    const pinned = find(".wc-pinned");
    const notice = find(".wc-notice");
    const search = find("input[type=search]");
    const category = find(".wc-filters select");
    const checks = [...container.querySelectorAll(".wc-checks input")];
    const grid = find(".wc-grid");
    const reset = find(".wc-reset");
    const more = find(".wc-more");
    const random = find(".wc-random");
    if (close) find(".wc-close").onclick = close;
    function openWorld(world) {
      if (world) {
        remembered = world.id;
        remember();
        if (choose) choose(world);
        else location.assign(destination(world));
      } else notice.textContent = "자동으로 열 수 있는 세계가 없어요. 목록에서 다시 골라 주세요.";
    }
    function link(world, label, className) {
      const el = element("a", className, label);
      el.href = destination(world);
      el.onclick = event => {
        if (event.button !== 0 || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
        remembered = world.id;
        remember();
        if (choose) { event.preventDefault(); choose(world); }
      };
      return el;
    }
    if (worlds.length > 1 && currentId) {
      const i = worlds.findIndex(w => w.id === currentId);
      if (i >= 0) {
        for (const [delta, label] of [[-1, "← 이전"], [1, "다음 →"]]) {
          const world = worlds[(i + delta + worlds.length) % worlds.length];
          const a = link(world, label, "wc-step");
          a.setAttribute("aria-label", label + " 세계 " + world.name);
          random.before(a);
        }
      }
    }
    random.hidden = worlds.length < 2;
    random.onclick = () => openWorld(catalog.pick(currentId || null));

    function summary() {
      const state = catalog.snapshot();
      progress.textContent = "본 세계 " + state.seen.length + " / " + worlds.length;
      const control = find(".wc-pace select");
      paceControl(control, summary);
      pinned.classList.toggle("wc-default", !state.pinned && pace() !== "keep");
      pinned.textContent = "첫 화면 · " + (catalog.resolve(state.pinned)?.name ||
        (pace() === "keep" ? "최근 세계" : "무작위"));
      find(".wc-pace p").textContent = control.title + ". " +
        (motion.matches ? "동작 줄이기가 켜져 있어 시간에 따른 전환은 쉬어요." :
          Number(pace()) ? "입력 중이거나 아래로 내려가서 읽을 때는 바뀌지 않아요." : "주소로 들어오면 지정한 세계를 열어요.");
      find(".wc-storage").hidden = !limited;
      for (const tile of grid.children) {
        const id = tile.dataset.worldId;
        tile.querySelector(".wc-favorite").setAttribute("aria-pressed", state.favorites.includes(id));
        tile.querySelector(".wc-pin").setAttribute("aria-pressed", state.pinned === id);
      }
    }
    let sharing = 0;
    async function share(world, target) {
      const request = ++sharing;
      const url = new URL(destination(world), location.href).href;
      try {
        await navigator.clipboard.writeText(url);
        if (request !== sharing || !target.isConnected) return;
        target.textContent = world.name + " 주소를 복사했어요.";
      } catch (_) {
        if (request !== sharing || !target.isConnected) return;
        const field = element("input");
        field.readOnly = true;
        field.value = url;
        field.setAttribute("aria-label", world.name + " 공유 주소");
        target.replaceChildren("이 주소를 복사하세요. ", field);
        field.focus({ preventScroll: true });
        field.select();
      }
      target.scrollIntoView({ block: "nearest", behavior: "instant" });
    }

    function release() {
      for (const stage of grid.querySelectorAll(".wc-preview")) root.WorldPreview?.cancel?.(stage);
    }
    function draw(stage) {
      const world = catalog.resolve(stage.closest("[data-world-id]").dataset.worldId);
      const line = text || world.teaser || world.story[0].sample;
      if (!preview) { stage.textContent = line; return; }
      try { preview(stage, world, line); }
      catch (_) { stage.textContent = line; }
    }
    function tileFor(world, state) {
      const tile = element("li", "wc-card");
      tile.dataset.worldId = world.id;
      const anchor = link(world, "", "wc-choose");
      const stage = element("span", "wc-preview");
      stage.setAttribute("aria-hidden", "true");
      const label = element("span", "wc-label");
      label.append(element("strong", "", world.name));
      if (world.id === currentId) {
        anchor.setAttribute("aria-current", "page");
        label.append(element("span", "wc-here", "현재 위치"));
      } else if (state.seen.includes(world.id)) label.append(element("span", "", "✓ 봤어요"));
      if (catalog.isNew(world)) label.append(element("span", "wc-new", "새로 나왔어요"));
      anchor.append(stage, label, element("span", "wc-description", world.description));
      const controls = element("div", "wc-controls");
      const fav = button("wc-favorite", "즐겨찾기");
      const pin = button("wc-pin", "첫 화면 고정");
      const copy = button("wc-share", "공유");
      const note = element("div", "wc-notice");
      note.setAttribute("role", "status");
      for (const action of [fav, pin, copy]) action.setAttribute("aria-label", world.name + " " + action.textContent);
      fav.onclick = () => {
        const saved = catalog.favorite(world.id);
        if (filters.favorites) {
          const index = [...grid.children].indexOf(tile);
          render();
          (grid.children[index]?.querySelector(".wc-favorite") ||
            grid.lastElementChild?.querySelector(".wc-favorite") || reset).focus();
        } else {
          note.textContent = saved ? "" : "이 화면에서만 즐겨찾기를 바꿨어요.";
          summary();
        }
      };
      pin.onclick = () => {
        const saved = catalog.pin(world.id);
        note.textContent = saved ? "" : "첫 화면 설정을 저장하지 못했어요. 브라우저 저장 공간을 확인해 주세요.";
        if (saved) changed();
        summary();
        if (!saved) note.scrollIntoView({ block: "nearest", behavior: "instant" });
      };
      copy.onclick = () => share(world, note);
      controls.append(fav, pin, copy);
      tile.append(anchor, controls, note);
      return tile;
    }
    for (const name of categories) {
      const n = worlds.filter(w => w.category.includes(name)).length;
      category.add(new Option(name + " (" + n + ")", name));
    }
    function syncFields() {
      search.value = filters.search;
      category.value = filters.category;
      checks.forEach(input => { input.checked = filters[input.name]; });
    }
    function render(append = false) {
      const result = catalog.search(filters);
      if (!append) {
        release();
        grid.replaceChildren();
      }
      const state = catalog.snapshot();
      const batch = document.createDocumentFragment();
      const start = grid.children.length;
      for (const world of result.slice(start, limit)) batch.append(tileFor(world, state));
      grid.append(batch);
      for (const stage of [...grid.children].slice(start).map(tile => tile.querySelector(".wc-preview"))) {
        draw(stage);
      }
      more.hidden = result.length <= limit;
      find(".wc-count").textContent = result.length ? "세계 " + result.length + "곳" : "조건에 맞는 세계가 없어요.";
      reset.hidden = result.length === worlds.length && !Object.values(filters).some(Boolean);
      summary();
    }
    function update() {
      filters.search = search.value;
      filters.category = category.value;
      checks.forEach(input => { filters[input.name] = input.checked; });
      limit = pageSize;
      remembered = null;
      notice.replaceChildren();
      render();
      remember();
    }
    // 조합 끝에 input이 없거나 같은 값으로 한 번 더 와도 목록은 한 번만 갱신한다.
    let composing = false;
    function searchChanged(event) {
      if (!composing && !event.isComposing && search.value !== filters.search) update();
    }
    search.addEventListener("compositionstart", () => { composing = true; });
    search.addEventListener("compositionend", event => {
      composing = false;
      searchChanged(event);
    });
    search.addEventListener("input", searchChanged);
    search.onkeydown = event => {
      if (composing || event.isComposing || event.ctrlKey || event.altKey || event.metaKey || event.shiftKey) return;
      if (event.key === "Escape" && search.value) {
        event.preventDefault();
        search.value = "";
        update();
      } else if (event.key === "ArrowDown" || event.key === "Enter") {
        event.preventDefault();
        const first = grid.querySelector(".wc-choose");
        if (event.key === "Enter" && search.value.trim() && grid.children.length === 1) first.click();
        else (first || reset).focus();
      }
    };
    category.onchange = update;
    checks.forEach(input => { input.onchange = update; });
    function resetFilters() {
      Object.assign(filters, { search: "", category: "", fresh: false, unseen: false, favorites: false });
      syncFields();
      update();
    }
    reset.onclick = () => {
      resetFilters();
      search.focus();
    };
    more.onclick = () => {
      const first = grid.children.length;
      limit += pageSize;
      render(true);
      grid.children[first]?.querySelector("a").focus();
      remember();
    };
    find(".wc-clear").onclick = () => {
      if (!confirm("본 세계와 즐겨찾기, 검색 조건, 전환 설정, 첫 화면 고정을 모두 지울까요?")) return;
      const saved = catalog.clear();
      changed();
      resetFilters();
      notice.textContent = saved ? "세계 기록을 지웠어요." : "이 화면에서만 기록을 지웠어요. 브라우저 저장 공간을 확인해 주세요.";
      search.focus();
    };
    syncFields();
    render();
    const onLeave = () => remember();
    const onFocus = event => {
      const id = event.target.closest("[data-world-id]")?.dataset.worldId;
      if (id) remembered = id;
    };
    root.addEventListener("pagehide", onLeave);
    container.addEventListener("focusin", onFocus);
    refresh = () => {
      // 다른 탭에서 즐겨찾기 등을 바꿔도 키보드 사용자가 조작하던 단추에 머문다.
      const focus = document.activeElement;
      const tile = grid.contains(focus) && focus.closest("[data-world-id]");
      const index = tile ? [...grid.children].indexOf(tile) : -1;
      render();
      if (tile) {
        const next = [...grid.children].find(item => item.dataset.worldId === tile.dataset.worldId) ||
          grid.children[index] || grid.lastElementChild;
        const action = focus.matches("a,button") ? "." + focus.classList[0] : ".wc-share";
        const target = next?.querySelector(action) || reset;
        target.focus({ preventScroll: true });
        if (next?.dataset.worldId !== tile.dataset.worldId) target.scrollIntoView({ block: "nearest" });
      }
    };
    if (old.top || remembered) {
      const card = [...grid.children].find(tile => tile.dataset.worldId === remembered);
      card?.querySelector("a").focus({ preventScroll: true });
      scroll.scrollTop = old.top || 0;
    }
    return () => {
      remember();
      release();
      root.removeEventListener("pagehide", onLeave);
      container.removeEventListener("focusin", onFocus);
      refresh = null;
    };
  }

  function open({ currentId, text, preview, choose, trigger }) {
    if (dialog || direct) return;
    if (!worlds.length || !root.HTMLDialogElement) {
      location.assign("./worlds.html");
      return;
    }
    const previous = trigger || document.activeElement;
    // 주소를 직접 연 경우에도 닫기 한 번으로 현재 세계의 첫 화면이 나온다.
    const origin = "#world=" + encodeURIComponent(currentId);
    const state = { ...history.state, homeWorld: currentId, worldCatalog: true };
    const restore = history.scrollRestoration;
    if (location.hash !== "#worlds") {
      // 목록 아래의 문서는 그대로 있다. 목록을 닫을 때 브라우저가 이 위치를 한 번 더
      // 복원하면 세계를 바꾼 뒤에 이전 화면의 스크롤이 새 시연을 밀어낸다.
      if (restore === "auto") history.scrollRestoration = "manual";
      try {
        history.pushState(state, "", "#worlds");
      } finally {
        // 새 기록이 물려받은 값은 바로 돌려놓아 새로고침·앞으로 가기에도 보존한다.
        if (restore === "auto") history.scrollRestoration = restore;
      }
    } else if (!history.state?.worldCatalog) history.replaceState(state, "", "#worlds");
    dialog = element("dialog", "wc-panel wc-dialog");
    dialog.setAttribute("aria-labelledby", "wc-title");
    document.body.append(dialog);
    const panel = dialog;
    let chosen = null;
    let leaving = false;
    function back(world) {
      // 뒤로 가기를 기다리는 동안에는 마지막 선택만 반영한다. 현재 세계를 다시 열지 않는다.
      chosen = world?.id === currentId ? null : world;
      if (leaving) return;
      leaving = true;
      history.back();
    }
    function closePanel() {
      dismissOther = null;
      root.removeEventListener("popstate", onBack);
      dispose();
      panel.close();
      panel.remove();
      dialog = null;
      changed();
    }
    dismissOther = () => {
      if (location.hash !== "#worlds" && location.hash !== origin) closePanel();
    };
    function onBack() {
      if (location.hash === "#worlds") return;
      closePanel();
      if (location.hash === origin && restore === "auto") history.scrollRestoration = restore;
      if (chosen) {
        // popstate가 끝나고 브라우저가 이전 위치를 복원한 다음 새 세계의 첫 화면으로 간다.
        // 자료를 이미 읽은 세계는 같은 작업 안에서 열려 스크롤 복원과 겹칠 수 있다.
        setTimeout(() => {
          if (!dialog && location.hash === origin && previous?.isConnected) choose(chosen);
        }, 0);
      } else if (previous?.isConnected) previous.focus({ preventScroll: true });
    }
    root.addEventListener("popstate", onBack);
    panel.oncancel = event => { event.preventDefault(); back(); };
    panel.addEventListener("click", event => {
      if (event.target !== panel) return;
      const r = panel.getBoundingClientRect();
      if (event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom) back();
    });
    panel.showModal();
    const dispose = mount(panel, { currentId, text, preview, choose: back, close: () => back() });
    if (document.activeElement === panel) panel.querySelector(".wc-close").focus({ preventScroll: true });
  }
  root.WorldCatalog = { ...catalog, open, pace, paceControl, destination, isOpen: () => !!dialog };
  motion.addEventListener("change", () => { changed(); refresh?.(); });
  root.addEventListener("storage", event => {
    if (event.key !== RECORD && event.key !== null) return;
    catalog.sync(event.newValue);
    changed();
    refresh?.();
  });
  if (direct && worlds.length) {
    function showPage() {
      const text = session("font-kku:world-text") || "";
      const currentId = catalog.resolve(session("font-kku:world-id"))?.id;
      return mount(direct, { currentId, text, preview: root.WorldPreview?.render });
    }
    let dispose = showPage();
    // 뒤로 왔을 때는 이 탭에서 가장 최근에 쓴 문장을 다시 읽는다.
    root.addEventListener("pageshow", event => {
      if (event.persisted) { dispose(); dispose = showPage(); }
    });
  }
})(typeof window !== "undefined" ? window : null);
