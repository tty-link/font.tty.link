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
    const player = main.querySelector(".wh-cover");
    const story = player.querySelector(".wh-story");
    player.classList.add("wf-player");
    player.querySelector(".wh-visual").innerHTML = '<div class="wf-canvas" aria-hidden="true"></div>';
    story.innerHTML = `
      <div class="wf-story">
        <strong class="wf-title"></strong>
        <p class="wf-line"></p>
      </div>
      <div class="wf-controls">
        <button class="wf-play" type="button"><svg aria-hidden="true" viewBox="0 0 16 16" width="16" height="16" fill="currentColor">
          <path class="wf-pause-icon" d="M3 2h3v12H3zm7 0h3v12h-3z"/><path class="wf-play-icon" d="M4 1l10 7-10 7z"/></svg></button>
        <input class="wf-timeline" type="range" min="0" step="0.1" aria-label="시연 재생 위치">
        <span class="wf-time" aria-hidden="true"></span>
        <button class="wf-replay" type="button" aria-label="시연 처음부터 다시 보기" title="처음부터 다시 보기">↻</button>
      </div>`;
    const get = s => player.querySelector(s);
    const title = get(".wf-title"), line = get(".wf-line"), timeline = get(".wf-timeline");
    const play = get(".wf-play"), time = get(".wf-time"), root = get(".wf-canvas");
    root.dataset.film = world.id;
    title.textContent = film.title || world.title || world.name;
    timeline.max = film.duration || 10;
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
    story.append(transcript);
    const jump = document.createElement("button");
    jump.className = "wf-skip";
    jump.type = "button";
    jump.textContent = film.editLabel || "내 문장으로 ↓";
    jump.onclick = () => {
      const target = main.querySelector("#try-font");
      target.focus({preventScroll:true});
      target.scrollIntoView({block:"start", behavior:"instant"});
    };
    story.append(jump);
    let playing = false, current = 0, last = null, raf = 0, captionIndex, seek, scrub = false;
    const tracks = [];
    const duration = film.duration || 10;
    let displayed, visible = true;
    // 프레임을 보지 않는 동안에는 화면 밖에서 재생 시간을 소모하지 않는다.
    const observer = "IntersectionObserver" in window && new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      schedule();
    });
    if (observer) observer.observe(root);

    // 도입용 글자와 방문자가 고친 글자는 별개다. 시연 중에는 입력·저장·복사에 손대지 않는다.
    function text(parent, value, { set = "world-square", size = "10cqw", width, seed } = {}) {
      const design = WorldStage.setOf(set);
      const host = document.createElement("span");
      host.className = "font-kku";
      host.dataset.size = size;
      host.dataset.jamoSet = set;
      if (seed != null) {
        host.dataset.seed = String(seed);
        host.dataset.jamoSeeds = "";
        host.classList.add("kku-vary-tilt", "kku-vary-bob");
      }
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
    function flower(count = 12) {
      const petals = Array.from({length:count}, (_, i) =>
        '<ellipse cx="0" cy="-49" rx="17" ry="49" fill="currentColor" transform="rotate(' + (360*i/count) + ')"/>');
      return '<svg viewBox="-101 -101 202 202">' + petals.join("") + '<circle r="23" fill="#ffca46"/></svg>';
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
        root.dataset.beat = i;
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
      if (!playing || document.hidden || !visible) return;
      if (transcript.open || WorldCatalog.isOpen() || document.querySelector("[data-demo-nav][data-open]")) {
        last = null;
      } else {
        if (last !== null) paint(current + Math.max(0, now-last)/1000);
        last = now;
        if (current >= duration) return run(false, true);
      }
      raf = requestAnimationFrame(tick);
    }
    function schedule() {
      stop();
      if (playing && visible && !document.hidden) raf = requestAnimationFrame(tick);
    }
    function run(value, ended = false) {
      playing = value;
      player.dataset.playing = String(value);
      player.dataset.ended = String(ended);
      play.setAttribute("aria-label", value ? "시연 일시정지" : ended ? "시연 다시 보기" : "시연 재생");
      play.title = play.getAttribute("aria-label");
      schedule();
      // 영화가 끝나도 화면을 바꾸거나 스크롤을 옮기지 않는다. 세계 전환 시간도 그대로 둔다.
      if (!ended) onChange();
    }
    function clear() {
      stop();
      if (observer) observer.disconnect();
      for (const {item} of tracks) item.cancel();
      tracks.length = 0;
      root.replaceChildren();
      seek = null;
    }
    function start(autoplay = true) {
      try {
        seek = film.setup({root, text, cell, motion, flower});
        const playNow = autoplay && !reduced.matches;
        paint(playNow ? 0 : duration);
        run(playNow, !playNow);
      } catch (err) {
        clear();
        events.abort();
        player.classList.remove("wf-player");
        player.classList.add("wh-static");
        root.textContent = world.title || world.name;
        story.textContent = world.intro || world.description;
        console.warn("시연을 열 수 없어 제품 소개와 체험만 표시해요.", err);
      }
    }
    listen(get(".wf-replay"), "click", () => {
      transcript.open = false;
      paint(0);
      run(true);
    });
    listen(play, "click", () => {
      transcript.open = false;
      if (current >= duration) { paint(0); run(true); }
      else run(!playing);
    });
    listen(timeline, "pointerdown", () => { scrub = playing; run(false); });
    listen(timeline, "input", () => {
      paint(Number(timeline.value));
      if (!playing) run(false, current >= duration);
    });
    function release() {
      if (!scrub) return;
      scrub = false;
      run(true);
    }
    listen(window, "pointerup", release);
    listen(window, "pointercancel", release);
    listen(document, "visibilitychange", schedule);
    listen(transcript, "toggle", onChange);
    listen(reduced, "change", () => {
      if (reduced.matches) { paint(duration); run(false, true); }
    });
    return {
      start, example:film.example,
      get paused() {
        return player.isConnected && (transcript.open || (!playing && player.dataset.ended === "false"));
      },
      dispose() { events.abort(); clear(); }
    };
  }
  window.WorldFilm = { define(id, film) { films.set(id, film); }, mount };
})();
