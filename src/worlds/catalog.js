/* 같은 문장을 다른 세계에서 보기. 방문을 확정하는 곳은 무대가 준비된 뒤의 visit 한 곳이다. */
(function (root) {
  "use strict";

  const RECORD = "font-kku:worlds:v1";
  const FAILED = "font-kku:worlds:failed";
  const LIST = "font-kku:worlds:list";
  const DAY = 86400000;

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
      if (!storage) return;
      try {
        if (value === null) storage.removeItem(key);
        else storage.setItem(key, JSON.stringify(value));
      } catch (_) { unavailable(); }
    }
    function hydrate(saved) {
      const raw = saved.version === 1 ? saved : {};
      return {
        seen: setOf(raw.seen), round: setOf(raw.round), favorites: setOf(raw.favorites),
        pinned: clean(raw.pinned), last: clean(raw.last)
      };
    }
    let data = hydrate(read(store, RECORD));
    const failed = setOf(read(tab, FAILED));
    let nextRound = null;
    function snapshot() {
      return { version: 1, seen: [...data.seen], round: [...data.round], favorites: [...data.favorites],
        pinned: data.pinned, last: data.last };
    }
    function save() { write(store, RECORD, snapshot()); }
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
      save();
    }
    function pin(value) {
      const id = clean(value);
      if (!id) return;
      data.pinned = data.pinned === id ? null : id;
      save();
    }
    function clear() {
      nextRound = null;
      data = hydrate({});
      failed.clear();
      write(store, RECORD, null);
      write(tab, FAILED, null);
    }
    function search(filters) {
      const query = filters.search.trim().normalize().toLowerCase();
      return worlds.filter(w => w.name.normalize().toLowerCase().includes(query) &&
        (!filters.category || w.category.includes(filters.category)) &&
        (!filters.unseen || !data.seen.has(w.id)) &&
        (!filters.favorites || data.favorites.has(w.id)) &&
        (!filters.fresh || isNew(w)));
    }
    return { worlds, resolve, pick, visit, fail, favorite, pin, clear, search, isNew, snapshot,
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
  function destination(world) { return "./index.html?world=" + encodeURIComponent(world.id); }
  const direct = document.querySelector("[data-world-catalog]");
  let dialog = null;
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
      <p class="wc-lead">같은 한글이 어떻게 달라질까요? 마음에 드는 세계에서 폰꾸를 만나 보세요.</p>
      <div class="wc-nav">
        <button type="button" class="wc-random">무작위로 열기</button>
        <span class="wc-pinned"></span>
      </div>
      <div class="wc-filters" role="search" aria-label="세계 찾기">
        <input type="search" placeholder="세계 이름 찾기" aria-label="세계 이름 찾기" autocomplete="off">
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
      <p class="wc-storage" hidden>브라우저 저장이 꺼져 있어 새로고침하면 기록이 사라질 수 있어요.</p>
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
    const category = find("select");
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
      pinned.textContent = "첫 화면 · " + (catalog.resolve(state.pinned)?.name || "무작위");
      find(".wc-storage").hidden = !limited;
      for (const tile of grid.children) {
        const id = tile.dataset.worldId;
        tile.querySelector(".wc-favorite").setAttribute("aria-pressed", state.favorites.includes(id));
        tile.querySelector(".wc-pin").setAttribute("aria-pressed", state.pinned === id);
      }
    }
    async function share(world) {
      const url = new URL(destination(world), location.href).href;
      try {
        await navigator.clipboard.writeText(url);
        notice.textContent = world.name + " 주소를 복사했어요.";
      } catch (_) {
        const field = element("input");
        field.readOnly = true;
        field.value = url;
        field.setAttribute("aria-label", world.name + " 공유 주소");
        notice.replaceChildren("이 주소를 복사하세요. ", field);
        field.select();
      }
      notice.scrollIntoView({ block: "nearest", behavior: "instant" });
    }

    function release() {
      for (const stage of grid.querySelectorAll(".wc-preview")) root.WorldPreview?.cancel?.(stage);
    }
    function draw(stage) {
      if (!preview) { stage.textContent = text || "꿈이 피는 봄"; return; }
      const world = catalog.resolve(stage.closest("[data-world-id]").dataset.worldId);
      try { preview(stage, world, text); }
      catch (_) { stage.textContent = text || "꿈이 피는 봄"; }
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
      for (const action of [fav, pin, copy]) action.setAttribute("aria-label", world.name + " " + action.textContent);
      fav.onclick = () => {
        catalog.favorite(world.id);
        if (filters.favorites) {
          const index = [...grid.children].indexOf(tile);
          render();
          (grid.children[index]?.querySelector(".wc-favorite") ||
            grid.lastElementChild?.querySelector(".wc-favorite") || reset).focus();
        } else summary();
      };
      pin.onclick = () => { catalog.pin(world.id); summary(); };
      copy.onclick = () => share(world);
      controls.append(fav, pin, copy);
      tile.append(anchor, controls);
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
    search.oninput = event => { if (!event.isComposing) update(); };
    search.oncompositionend = update;
    category.onchange = update;
    checks.forEach(input => { input.onchange = update; });
    reset.onclick = () => {
      Object.assign(filters, { search: "", category: "", fresh: false, unseen: false, favorites: false });
      syncFields();
      update();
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
      if (!confirm("본 세계와 즐겨찾기, 첫 화면 고정을 모두 지울까요?")) return;
      catalog.clear();
      notice.textContent = "세계 기록을 지웠어요.";
      render();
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
    refresh = () => render();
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
    const state = history.state || {};
    if (location.hash === "#worlds" && !state.worldCatalog) {
      history.replaceState(state, "", location.pathname + location.search);
    }
    if (location.hash !== "#worlds") history.pushState({ ...state, worldCatalog: true }, "", "#worlds");
    dialog = element("dialog", "wc-panel wc-dialog");
    dialog.setAttribute("aria-labelledby", "wc-title");
    document.body.append(dialog);
    const panel = dialog;
    let chosen = null;
    let leaving = false;
    function back(world) {
      if (leaving) return;
      leaving = true;
      chosen = world;
      history.back();
    }
    function onBack() {
      if (location.hash === "#worlds") return;
      root.removeEventListener("popstate", onBack);
      dispose();
      panel.close();
      panel.remove();
      dialog = null;
      if (chosen) choose(chosen);
      else if (previous?.isConnected) previous.focus({ preventScroll: true });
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
  root.WorldCatalog = { ...catalog, open, isOpen: () => !!dialog };
  root.addEventListener("storage", event => {
    if (event.key !== RECORD && event.key !== null) return;
    catalog.sync(event.newValue);
    refresh?.();
  });
  if (direct && worlds.length) {
    function showPage() {
      const text = session("font-kku:world-text") || "꿈이 피는 봄";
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
