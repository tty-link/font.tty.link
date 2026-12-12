/* 한 세계가 그림과 자막을 등록한다. 같은 시계로 자막·자모·그림을 움직여
 * 정지, 화면 가림, 구간 이동, 재생을 거쳐도 장면이 어긋나지 않게 한다. */
(function () {
  "use strict";
  const films = new Map();
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");

  function mount(main, world, onChange) {
    const film = films.get(world.id);
    if (!film) return null;
    const events = new AbortController();
    const listen = (node, type, callback) => node.addEventListener(type, callback, {signal:events.signal});
    const player = document.createElement("section");
    player.className = "wf-player";
    player.hidden = true;
    player.setAttribute("aria-label", world.name + " 자동 시연");
    player.innerHTML = `
      <div class="wf-canvas" aria-hidden="true"></div>
      <div class="wf-story">
        <div class="wf-title" role="heading" aria-level="1" tabindex="-1"></div>
        <p class="wf-line"></p>
      </div>
      <div class="wf-controls">
        <button class="wf-play" type="button"><svg aria-hidden="true" viewBox="0 0 16 16" width="16" height="16" fill="currentColor">
          <path class="wf-pause-icon" d="M3 2h3v12H3zm7 0h3v12h-3z"/><path class="wf-play-icon" d="M4 1l10 7-10 7z"/></svg></button>
        <input class="wf-timeline" type="range" min="0" step="0.1" aria-label="시연 재생 위치">
        <span class="wf-time" aria-hidden="true"></span>
        <button class="wf-skip" type="button">직접 해보기 <span aria-hidden="true">→</span></button>
      </div>`;
    const get = s => player.querySelector(s);
    const title = get(".wf-title"), line = get(".wf-line"), timeline = get(".wf-timeline");
    const play = get(".wf-play"), time = get(".wf-time"), root = get(".wf-canvas");
    root.dataset.film = world.id;
    title.textContent = film.title;
    timeline.max = film.duration;
    main.querySelector(".wh-stage").before(player);
    const again = document.createElement("button");
    again.type = "button";
    again.className = "wf-replay";
    again.textContent = "↻  시연 다시 보기";
    const transcript = document.createElement("details");
    transcript.className = "wf-transcript";
    const summary = document.createElement("summary");
    summary.textContent = "시연 대본";
    transcript.append(summary);
    for (const [,caption] of film.cues) {
      const p = document.createElement("p");
      p.textContent = caption;
      transcript.append(p);
    }
    const after = document.createElement("div");
    after.className = "wf-after";
    after.append(again, transcript);
    main.querySelector(".wh-under").after(after);
    let playing = false, current = 0, last = null, raf = 0, captionIndex, seek, scrub = false;
    const tracks = [];
    const duration = film.duration;
    let displayed;

    // 도입용 글자와 방문자가 고친 글자는 별개다. 시연 중에는 입력·저장·복사에 손대지 않는다.
    function text(parent, value, { set = "world-square", size = "10cqw", width } = {}) {
      const design = WorldStage.setOf(set);
      const host = document.createElement("span");
      host.className = "font-kku";
      host.dataset.size = size;
      host.dataset.jamoSet = set;
      host.style.setProperty("--fy-element-width", width || design.width);
      host.textContent = value;
      parent.append(host);
      FontKku.upgrade(host);
      return host;
    }
    function cell(key, id = "world-square") {
      const set = WorldStage.setOf(id);
      return FontKkuLandingSets.cellSvg(set.cells[key], set.width);
    }
    function motion(el, frames, start, span, easing = "linear") {
      const item = el.animate(frames, {duration:span*1000, fill:"both", easing});
      item.pause();
      tracks.push({item, start, span});
    }
    function paint(seconds) {
      current = Math.max(0, Math.min(seconds, duration));
      for (const track of tracks) {
        const t = Math.max(0, Math.min(track.span, current - track.start));
        if (track.previous !== t) track.item.currentTime = t*1000;
        track.previous = t;
      }
      if (seek) seek(current);
      let i = 0;
      while (i+1 < film.cues.length && current >= film.cues[i+1][0]) i++;
      if (i !== captionIndex) {
        captionIndex = i;
        line.textContent = film.cues[i][1];
        player.dataset.cue = i;
      }
      const pos = Math.floor(current*10)/10;
      if (displayed !== pos || Number(timeline.value) !== pos) {
        displayed = pos;
        timeline.value = pos;
        timeline.style.setProperty("--played", 100*pos/duration + "%");
        time.textContent = Math.floor(pos) + " / " + duration + "초";
        timeline.setAttribute("aria-valuetext", duration + "초 중 " + Math.floor(pos) + "초");
      }
    }
    function stop() {
      cancelAnimationFrame(raf);
      raf = 0;
      last = null;
    }
    function tick(now) {
      raf = 0;
      if (!playing || document.hidden || player.hidden) return;
      if (WorldCatalog.isOpen() || document.querySelector("[data-demo-nav][data-open]")) {
        last = null;
      } else {
        if (last !== null) paint(current + Math.max(0, now-last)/1000);
        last = now;
        if (current >= duration) return finish(true);
      }
      raf = requestAnimationFrame(tick);
    }
    function run(value) {
      stop();
      playing = value;
      player.dataset.playing = String(value);
      play.setAttribute("aria-label", value ? "시연 일시정지" : "시연 재생");
      play.title = play.getAttribute("aria-label");
      if (playing && !document.hidden) raf = requestAnimationFrame(tick);
      onChange();
    }
    function clear() {
      stop();
      for (const {item} of tracks) item.cancel();
      tracks.length = 0;
      root.replaceChildren();
      seek = null;
      captionIndex = undefined;
    }
    function finish(automatic = false) {
      if (player.hidden) return;
      const focus = player.contains(document.activeElement);
      playing = false;
      scrub = false;
      player.hidden = true;
      delete main.dataset.showing;
      main.setAttribute("aria-labelledby", "world-heading");
      clear();
      if (automatic && !reduced.matches) {
        main.querySelector(".wh-stage").animate(
          [{opacity:0, translate:"0 8px"}, {opacity:1, translate:"0 0"}],
          {duration:320, easing:"ease-out"}
        );
      }
      if (focus) main.querySelector("h1").focus({preventScroll:true});
      // 손대지 않은 채 끝까지 본 시간도 첫 화면의 자동 전환 간격에 포함한다.
      if (!automatic || focus) onChange();
    }
    function start(replay = false) {
      if (reduced.matches && !replay) {
        again.textContent = "▷  시연 보기";
        return;
      }
      transcript.open = false;
      again.textContent = "↻  시연 다시 보기";
      main.dataset.showing = "film";
      title.id = "film-heading";
      main.setAttribute("aria-labelledby", title.id);
      player.hidden = false;
      try {
        seek = film.setup({ root, text, cell, motion });
        paint(0);
        run(true);
        if (replay) {
          title.focus({preventScroll:true});
          main.scrollIntoView({block:"start",behavior:"instant"});
        }
      } catch (err) {
        finish();
        after.hidden = true;
        console.warn("시연을 열 수 없어 체험으로 이동했어요.", err);
      }
    }
    listen(again, "click", () => start(true));
    listen(play, "click", () => {
      if (current >= duration) paint(0);
      run(!playing);
    });
    listen(get(".wf-skip"), "click", () => finish());
    listen(timeline, "pointerdown", () => { scrub = playing; run(false); });
    listen(timeline, "input", () => paint(Number(timeline.value)));
    function release() {
      if (!scrub) return;
      scrub = false;
      run(true);
    }
    listen(window, "pointerup", release);
    listen(window, "pointercancel", release);
    listen(document, "visibilitychange", () => {
      stop();
      if (!document.hidden && playing) raf = requestAnimationFrame(tick);
    });
    listen(reduced, "change", () => { if (reduced.matches) finish(); });
    return {
      start, title, example:film.example,
      get showing() { return !player.hidden; },
      get paused() { return !player.hidden && !playing; },
      dispose() { events.abort(); clear(); }
    };
  }
  window.WorldFilm = { define(id, film) { films.set(id, film); }, mount };
})();
