/* 세계별 무대. 한 번 등록한 원형을 공유하고, 닫을 때는 무대가 만든 자원만 정리한다. */
(function () {
  "use strict";
  const sets = new Map();
  const scenes = new Map();
  const FK = window.FontKku;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  const origins = {
    "ㄱ": [[10,10,90,90], "M10 10H90V90"],
    "ㄴ": [[10,10,90,90], "M10 10V90H90"],
    "ㅁ": [[10,10,90,90], "M10 10H90V90H10Z"],
    "ㅅ": [[10,10,90,90], "M50 10L10 90M50 10L90 90"],
    "ㅇ": [[10,10,90,90], "M50 10C103 10 103 90 50 90C-3 90 -3 10 50 10Z"],
    "ㆍ": [[38,42,62,58], "M38 50H62"],
    "ㅡ": [[10,44,90,56], "M10 50H90"],
    "ㅣ": [[44,10,56,90], "M50 10V90"]
  };
  const square = Object.fromEntries(Object.entries(origins).map(([j, [box, path]]) => [j, { box, shapes:[path] }]));
  const rounded = { ...square, "ㅁ": { box: [10,10,90,90],
    shapes: ["M10 29Q10 10 29 10H71Q90 10 90 29V71Q90 90 71 90H29Q10 90 10 71Z"] } };
  const minimal = {
    "ㅡ": {box: [6,44,94,56], shapes:["M6 56Q37 45 94 44"]},
    "ㅇ": {box: [9,7,92,92], shapes:["M61 9C13 0 -15 91 45 91C96 91 109 22 59 9"]}
  };
  const tilted = {...minimal, "ㅁ":{box:[8,10,90,86], shapes:["M29 14L90 10L72 86L8 80Z"]}};
  const originals = new Map([["world-square", square], ["world-round", rounded], ["product-two", minimal], ["product-three", tilted]]);
  const boxOptions = { frame:"box", cap:"butt", join:"miter" };

  function register(id, cells, options, width, {replace = false} = {}) {
    if (!replace && sets.has(id)) return;
    FK.registerJamo(id, cells, options);
    sets.set(id, { cells, options, width });
  }
  function setOf(id) {
    if (!sets.has(id)) {
      if (originals.has(id)) {
        const cells = originals.get(id);
        const hand = id.startsWith("product-");
        const options = hand ? {frame:"box", cap:"round", join:"round"} : boxOptions;
        register(id, cells, options, hand ? "0.091em" : "0.116em");
      } else {
        sets.set(id, FontKkuLandingSets.register(id));
      }
    }
    return sets.get(id);
  }

  function codeFor({ set, width, seed, color, original }) {
    // 글자만 내보낸다. 사용자의 문장은 마크업으로 해석하지 않는다.
    const escaped = String(original || "").replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
    const style = "white-space:pre-wrap;--fy-element-width:" + width + (color ? ";color:" + color + ";background:#122b29" : "");
    const flags = seed ? ' seed="' + seed + '" jamo-seeds class="kku-vary-tilt kku-vary-bob"' : "";
    const addons = seed ? ' data-addons="looks"' : "";
    return '<meta charset="utf-8">\n<script src="' + FontKkuSite.RUNTIME + '" data-fonts="sebul"' + addons + '></script>\n' +
      '<script>\nFontKku.registerJamo("my-font", ' + JSON.stringify(set.cells, null, 2) +
      ', ' + JSON.stringify(set.options) + ');\n</script>\n' +
      '<font-kku jamo-set="my-font" size="48" wrap-unit="glyph"' + flags + ' style="' + style + '">' + escaped + '</font-kku>';
  }

  function mount(root, world, settings, drawing, onInk) {
    const find = selector => root.querySelector(selector);
    const frame = find(".wh-frame"), slot = find(".wh-letters"), act = find(".wh-action");
    const note = find(".wh-note"), extra = find(".wh-extra");
    const pending = new AbortController();
    const state = { ...settings };
    // 예전 세션에서 선택한 색·글꼴·효과가 현재 목록에 없으면 첫 항목부터 보여 준다.
    function indexOf(key, items, initial = 0) {
      const index = state[key];
      return Number.isInteger(index) && index >= 0 && index < items.length ? index : initial;
    }
    let word, phrase, original, rawText, ink, usingSample, visible = false, entered = false;
    const animations = new Set();

    function listen(el, event, fn, options = {}) {
      el.addEventListener(event, fn, { ...options, signal: pending.signal });
    }
    function animate(el, frames, options) {
      if (!el || reduce.matches || !el.animate || pending.signal.aborted) return;
      const item = el.animate(frames, options);
      animations.add(item);
      item.onfinish = item.oncancel = () => animations.delete(item);
      return item;
    }
    function cancel() {
      for (const item of animations) item.cancel();
      animations.clear();
    }
    function control(label, fn) {
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = label;
      extra.append(button);
      listen(button, "click", fn);
      return button;
    }
    function show(value, options = {}) {
      cancel();
      if (usingSample) ctx.example();
      else frame.removeAttribute("data-example");
      const id = options.set || drawing.set || "world-square";
      const set = setOf(id);
      const width = options.width || set.width;
      const text = value || world.story[0].sample;
      const units = Array.from(text).reduce((sum, c) => sum + (c === " " ? .47 : 1), 0);
      frame.classList.toggle("wh-long", units > 12);
      const size = "clamp(18px, " + (84 / Math.min(12, units)).toFixed(2) + "cqw, 106px)";
      // 색·동작·고른 자모만 바뀔 때 원래 자모를 그대로 쓴다. 원문만 다르면 이 한 곳만 다시 그린다.
      if (word?.parentElement === slot && word.dataset.jamoSet === id && word.dataset.size === size &&
          ink?.set === set && ink.width === width && ink.seed === options.seed) {
        if (word.dataset.source !== text) FK.refresh(word, {text});
      } else {
        word = document.createElement("span");
        word.className = "font-kku";
        word.dataset.size = size;
        word.dataset.wrapUnit = "glyph";
        word.dataset.jamoSet = id;
        if (options.seed) {
          word.dataset.seed = String(options.seed);
          word.dataset.jamoSeeds = "";
          word.classList.add("kku-vary-tilt", "kku-vary-bob");
        }
        word.style.setProperty("--fy-element-width", width);
        word.textContent = text;
        slot.replaceChildren(word);
        FK.upgrade(word);
      }
      word.style.color = options.color || "";
      const next = {jamoSet:id, width, text:rawText, original, set, color:options.color, seed:options.seed, label:options.label};
      if (!ink || Object.keys(next).some(key => next[key] !== ink[key])) {
        ink = next;
        onInk(next);
      }
      return word;
    }

    const ctx = {
      root, state, frame, slot, act, show, control, animate, cancel, listen, indexOf,
      get word() { return word; },
      get text() { return phrase; },
      get original() { return original; },
      get sample() { return "꿈이 피는 봄"; },
      get quiet() { return reduce.matches; },
      explain(message) { note.textContent = message; },
      example() { frame.dataset.example = "예문"; },
      // 완성한 글자 대신 그 글꼴을 만든 실제 칸을 보여 줄 때도 내보낼 원문과 글꼴은 보존한다.
      exhibit(node) {
        cancel();
        word = node;
        slot.replaceChildren(node);
        ctx.example();
      },
      cell(key) { return FontKkuLandingSets.cellSvg(ink.set.cells[key], ink.width); },
      setAction(name) { act.textContent = name || world.action; }
    };
    frame.prepend(drawing.template.content.cloneNode(true));
    ctx.setAction();
    const scene = scenes.get(world.id)(ctx);
    listen(act, "click", () => scene.action());
    function syncStage() {
      const active = visible && !document.hidden;
      frame.toggleAttribute("data-stage-visible", active);
      if (!active) return cancel();
      if (!entered) {
        entered = true;
        scene.enter?.();
      }
    }
    const view = "IntersectionObserver" in window && new IntersectionObserver(([entry]) => {
      if (pending.signal.aborted) return;
      visible = entry.isIntersecting;
      syncStage();
    });
    if (view) view.observe(frame);
    else {
      visible = true;
      queueMicrotask(syncStage);
    }
    listen(document, "visibilitychange", syncStage);
    listen(reduce, "change", () => {
      cancel();
      // 운영체제 설정을 연 채로 바꿔도 동작 단추와 실제 효과가 일치해야 한다.
      if (scene.onMotionChange) scene.onMotionChange();
    });

    function setText(text, raw) {
      usingSample = !text.trim();
      phrase = usingSample ? ctx.sample : text;
      rawText = raw;
      original = raw || phrase;
      // 예문을 살펴보는 중에도 새 입력이 항상 우선한다.
      scene.render(true);
    }
    return {
      setText,
      snapshot: () => ({ ...state }),
      dispose() {
        if (pending.signal.aborted) return;
        pending.abort();
        view?.disconnect();
        cancel();
        scene.dispose?.();
      }
    };
  }
  window.WorldStage = { mount, setOf, register, codeFor, define(id, setup) { scenes.set(id, setup); }, ready:id => scenes.has(id) };
})();
