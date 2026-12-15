/* 작은 창은 등록 정보와 작은 그림만 받는다. file://에서도 같은 정적 파일을 사용한다. */
(function () {
  "use strict";
  const designs = new Map();
  const pending = new Map();
  const paths = {
    cells: FontKkuWorlds.topics.build.cells,
    line: (d, width = 1, color = "var(--world-accent)") =>
      '<path fill="none" stroke="' + color + '" stroke-width="' + width + '" d="' + d + '"/>',
    dot: (x, y, r, color) =>
      '<circle fill="' + color + '" cx="' + x + '" cy="' + y + '" r="' + r + '"/>'
  };

  function art(paint) {
    const template = document.createElement("template");
    template.innerHTML = '<div class="world-art" aria-hidden="true"><svg viewBox="0 0 680 350">' +
      paint(paths) + '</svg></div>';
    return template;
  }
  // 체험 배경과 축소 표지는 크기와 역할이 다르다. 표지는 세계 스크립트 없이 그린다.
  function define(id, set, paint, cover = {}) {
    const template = art(paint);
    const miniature = cover.paint ? art(cover.paint) : template;
    designs.set(id, { set, template, miniature, cover });
  }

  // 동적으로 여는 무대와 배경에도 같은 캐시 구분자를 붙인다.
  function scriptPath(world, name) {
    const query = world.scriptRevision ? "?v=" + encodeURIComponent(world.scriptRevision) : "";
    return "./worlds/" + world.id + "/" + name + ".js" + query;
  }

  function load(world) {
    const id = world.id;
    if (designs.has(id)) return Promise.resolve(designs.get(id));
    if (pending.has(id)) return pending.get(id);
    const promise = new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = scriptPath(world, "preview");
      script.onload = () => designs.has(id) ? resolve(designs.get(id)) : reject(new Error(id));
      script.onerror = () => reject(new Error(id));
      document.head.append(script);
    }).finally(() => pending.delete(id));
    pending.set(id, promise);
    return promise;
  }

  function style(el, world) {
    const colors = world.colors || ["#f6efe0", "#201f1d", "#ad102c", "#d62340", "#f6e5cd"];
    ["paper", "ink", "hi", "accent", "soft"].forEach((key, i) =>
      el.style.setProperty("--world-" + key, colors[i]));
  }

  function draw(el, world, text) {
    const card = document.createElement("span");
    card.className = "world-thumb";
    card.setAttribute("aria-hidden", "true");
    style(card, world);
    const phrase = text.trim() || world.teaser || world.story[0].sample;
    const excerpt = FontKkuDemo.previewText(phrase, 9);
    const sample = excerpt === phrase ? phrase : FontKkuDemo.previewText(excerpt, 8) + "…";
    const letters = document.createElement("span");
    letters.textContent = sample;
    card.append(letters);
    el.replaceChildren(card);
    load(world).then(design => {
      if (!card.isConnected) return;
      const {cover} = design;
      card.dataset.story = world.id;
      if (cover.paper) card.style.background = cover.paper;
      if (cover.ink) card.style.color = cover.ink;
      if (cover.turn) letters.style.rotate = cover.turn;
      card.prepend(design.miniature.content.cloneNode(true));
      if (!window.FontKku) return;
      if (design.set) {
        FontKkuLandingSets.register(design.set);
        letters.dataset.jamoSet = design.set;
      }
      letters.dataset.wrapUnit = "glyph";
      const width = Math.max(1, Math.min(9, Array.from(sample).length));
      letters.dataset.size = "min(80px, " + Math.min(cover.size || 21, Math.floor((cover.room || 79) / width)) + "cqw, 57cqh)";
      letters.className = "font-kku";
      FontKku.upgrade(letters);
    }).catch(() => { /* 그림이 늦어도 원문과 이동 링크를 남긴다. */ });
  }

  // 목록이 길어져도 화면에 다가온 견본만 조립한다.
  const targets = new WeakMap();
  const observer = "IntersectionObserver" in window && new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      const el = entry.target;
      observer.unobserve(el);
      const request = targets.get(el);
      if (request) draw(el, request.world, request.text);
      targets.delete(el);
    }
  }, {rootMargin: "180px"});

  function render(el, world, text) {
    if (!observer) return draw(el, world, text || "");
    targets.set(el, {world, text: text || ""});
    observer.observe(el);
  }

  function cancel(el) {
    if (observer) observer.unobserve(el);
    targets.delete(el);
  }
  window.WorldPreview = { define, load, style, render, cancel, scriptPath };
})();
