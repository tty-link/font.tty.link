/* 폰꾸란? — 각 장의 실습은 공통이고, 시작한 세계의 원고와 문장을 따라간다. */
(function () {
  "use strict";
  const main = document.querySelector("[data-maker]");
  const worldKey = "font-kku:world-id";
  const topics = [...main.querySelectorAll("[data-about-topics] a")].map(link => ({
    link, key: link.dataset.topic, node: document.getElementById(link.hash.slice(1))
  }));
  const catalog = window.WorldCatalog;
  const preview = window.WorldPreview;
  const bar = main.querySelector(".k-fontbar");
  let current;

  // 작은 화면에서 목차와 글꼴 선택이 두 줄이 되어도 장 제목을 가리지 않는다.
  function measureBar() {
    const edge = parseFloat(getComputedStyle(bar).top) + bar.offsetHeight;
    main.style.setProperty("--ab-stuck", Math.ceil(edge) + "px");
  }
  measureBar();
  new ResizeObserver(measureBar).observe(bar);

  function get(key) {
    try { return sessionStorage.getItem(key); } catch (_) { return null; }
  }
  function put(key, value) {
    try { sessionStorage.setItem(key, value); } catch (_) { /* 이 화면에서는 계속 편집할 수 있다. */ }
  }
  // 그림은 작은 창과 같은 벡터 한 벌만 쓴다. 무대나 시간 전환은 불러오지 않는다.
  function setWorld(id) {
    if (!catalog) return;
    const world = catalog.resolve(id) || catalog.resolve("factory") || catalog.worlds[0];
    if (!world || world === current) return;
    current = world;
    main.dataset.world = world.id;
    put(worldKey, world.id);
    const home = main.querySelector("[data-about-home]");
    home.href = catalog.destination(world);
    home.textContent = "← " + world.name;
    for (const {link, key} of topics) {
      link.hash = new URLSearchParams({world:world.id, topic:key}).toString();
      const part = world.story.find(item => item.covers.includes(key));
      if (!part) continue;
      main.querySelector('[data-story="' + key + '"]').textContent = part.title;
      main.querySelector('[data-story-body="' + key + '"]').textContent = part.body;
    }
    if (!preview) return;
    preview.style(main, world);
    const art = main.querySelector("[data-about-art]");
    art.replaceChildren();
    preview.load(world).then(design => {
      if (world === current) art.append(design.template.content.cloneNode(true));
    }).catch(() => { /* 장식이 늦어도 원고와 실습은 남긴다. */ });
  }

  // 스크롤할 때는 목차만 표시한다. 공유 주소는 주제를 선택했을 때만 바꾼다.
  let marked;
  function markCurrent() {
    const edge = bar.getBoundingClientRect().bottom + 24;
    let active = topics[0];
    for (const topic of topics) {
      if (topic.node.getBoundingClientRect().top <= edge) active = topic;
    }
    if (marked === active) return;
    marked = active;
    for (const {link} of topics) {
      if (link === active.link) link.setAttribute("aria-current", "location");
      else link.removeAttribute("aria-current");
    }
  }
  document.addEventListener("scroll", markCurrent, {passive:true});
  window.addEventListener("resize", markCurrent);

  // 직접 연 주제 앞쪽의 폰꾸 글자가 늦게 조립되면 문단 높이가 바뀐다.
  // 처음에만 위치를 맞추고, 사용자가 화면을 만지는 즉시 보정을 끝낸다.
  let stopAlign;
  function show(node) {
    stopAlign?.();
    if (!node) return;
    const fold = node.closest("details");
    if (fold) fold.open = true;
    const focus = node.id === "maker" ? document.getElementById("hero-title") :
      node.querySelector("h2, summary") || node;
    if (!focus.matches("a,button,input,summary")) focus.tabIndex = -1;
    focus.focus({preventScroll:true});
    function align() {
      node.scrollIntoView({block:"start", behavior:"instant"});
      markCurrent();
    }
    align();
    const observer = new ResizeObserver(align);
    observer.observe(main);
    const events = ["wheel", "touchstart", "keydown", "pointerdown", "resize"];
    stopAlign = () => {
      observer.disconnect();
      clearTimeout(timer);
      for (const name of events) window.removeEventListener(name, stopAlign);
      window.removeEventListener("load", align);
      stopAlign = null;
    };
    const timer = setTimeout(stopAlign, 2400);
    for (const name of events) window.addEventListener(name, stopAlign, {passive:true});
    window.addEventListener("load", align, {once:true});
  }

  function follow() {
    const hash = location.hash.slice(1);
    const fields = new URLSearchParams(hash);
    setWorld(fields.get("world") || current?.id || get(worldKey));
    const anchor = fields.get("anchor") || (!hash.includes("=") && hash);
    // 원문·편집 링크를 연 뒤 주소를 공유해도 같은 세계와 위치에서 읽도록 한다.
    if (anchor && !hash.includes("=") && (anchor === "maker-draw" || document.getElementById(anchor))) {
      setLocation({anchor});
    }
    // 그리기 칸 열기와 스크롤 조정은 landing-maker.js에서 함께 처리한다.
    if (anchor === "maker-draw") {
      stopAlign?.();
      return;
    }
    if (anchor) show(document.getElementById(anchor));
    else show(topics.find(item => item.key === fields.get("topic"))?.node);
  }
  function setLocation(fields) {
    if (current) history.replaceState(history.state, "", "#" + new URLSearchParams({world:current.id, ...fields}));
  }

  main.addEventListener("click", event => {
    if (event.target.closest("[data-answer-file]")) {
      measureBar();
      setLocation({topic:"export"});
      show(document.getElementById("font-files"));
      return;
    }
    if (!event.target.closest("[data-maker-set], [data-maker-cell], [data-maker-done]")) return;
    const cell = main.querySelector('[data-maker-cell][aria-pressed="true"]');
    if (cell) {
      stopAlign?.();
      setLocation({anchor:"maker-draw", cell:cell.dataset.makerCell});
    } else if (new URLSearchParams(location.hash.slice(1)).get("anchor") === "maker-draw") {
      setLocation({topic:marked?.key || "build"});
    }
  });
  for (const {link, node} of topics) {
    link.addEventListener("click", event => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      history.replaceState(history.state, "", link.hash);
      show(node);
    });
  }
  window.addEventListener("hashchange", follow);
  window.addEventListener("pageshow", event => {
    if (!event.persisted) return;
    if (current) put(worldKey, current.id);
    markCurrent();
  });
  follow();
})();
