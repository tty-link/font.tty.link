/* 한 칸을 100×100 좌표로 보관한다. 펜을 떼야 현재 획을 확정하므로
 * 포인터 취소, 모드 전환, 안내선 전환으로는 이전 결과가 바뀌지 않는다. */
(function () {
  "use strict";
  const ns = "http://www.w3.org/2000/svg";
  const sample = {
    "ㅡ": { box: [8, 44, 92, 57], shapes: ["M8 52 Q51 54 92 48"] },
    "ㅇ": { box: [6, 6, 94, 94], shapes: ["M62 16 C18 -1 -8 71 30 83 C77 105 116 26 58 9"] },
    "ㅣ": { box: [44, 8, 56, 92], shapes: ["M53 8 Q54 51 47 92"] },
    "ㆍ": { box: [26, 41, 74, 58], shapes: ["M28 53 Q43 49 73 46"] },
    "ㄴ": { box: [6, 6, 94, 94], shapes: ["M15 9 Q17 49 12 76 Q12 90 41 84 L90 74"] },
    "ㅅ": { box: [6, 6, 94, 94], shapes: ["M57 7 Q46 63 9 90", "M43 46 Q63 79 93 85"] },
    "ㄱ": { box: [6, 6, 94, 94], shapes: ["M10 18 Q30 19 83 12 Q99 10 88 27 L77 89"] },
    "ㅁ": { box: [6, 6, 94, 94], shapes: ["M20 10 Q17 46 12 84 Q47 78 80 82", "M14 17 Q51 14 84 10 Q94 10 86 35 L78 89"] },
  };

  function path(d) {
    const item = document.createElementNS(ns, "path");
    item.setAttribute("d", d);
    return item;
  }

  function frame(cell, full, stroke) {
    const [x, y, right, bottom] = cell.box;
    const gap = 2 + stroke / 2;
    return full && x >= 0 && y >= 0 && right <= 100 && bottom <= 100
      ? "0 0 100 100" : [x - gap, y - gap, right - x + 2 * gap, bottom - y + 2 * gap].join(" ");
  }

  function drawing(cell, stroke = 10, full = false) {
    const svg = document.createElementNS(ns, "svg");
    svg.setAttribute("aria-hidden", "true");
    svg.setAttribute("viewBox", frame(cell, full, stroke));
    svg.setAttribute("fill", "none");
    svg.setAttribute("stroke", "currentColor");
    svg.setAttribute("stroke-width", stroke);
    svg.setAttribute("stroke-linecap", "round");
    svg.setAttribute("stroke-linejoin", "round");
    svg.append(...cell.shapes.map(path));
    return svg;
  }

  const round = n => Math.round(n * 10) / 10;
  const clamp = n => round(Math.max(4, Math.min(96, n)));
  const pair = point => point.join(" ");

  // 인접한 점의 중간을 지나도록 부드럽게 잇되 처음과 끝은 남긴다.
  function smooth(points) {
    let d = "M" + pair(points[0]);
    for (let i = 1; i < points.length - 1; i++) {
      const [x, y] = points[i];
      const [u, v] = points[i + 1];
      d += "Q" + pair(points[i]) + " " + round((x + u) / 2) + " " + round((y + v) / 2);
    }
    return d + "L" + pair(points.at(-1));
  }

  function attach(svg, { commit, notify, undo }) {
    let value;
    let pending = null;
    let cursor = [50, 50];
    const ghost = svg.parentElement.querySelector("[data-hw-ghost]");
    const pencil = document.createElementNS(ns, "circle");
    pencil.setAttribute("r", 3);
    pencil.setAttribute("class", "hw-pencil");

    function position() {
      pencil.setAttribute("cx", cursor[0]);
      pencil.setAttribute("cy", cursor[1]);
      svg.append(pencil);
    }
    function restore() {
      const { cell, replace, guide, key, stroke, showPrevious } = value;
      const original = cell && !replace;
      svg.replaceChildren(...(original ? cell.shapes.map(path) : []));
      svg.setAttribute("stroke-width", stroke);
      ghost.hidden = !!original || !guide;
      ghost.replaceChildren();
      if (!ghost.hidden) {
        const shape = cell && showPrevious ? cell : sample[key.at(-1)];
        ghost.append(shape ? drawing(shape, stroke, true) : key.at(-1));
      }
      if (svg.matches(":focus-visible")) position();
    }
    function show(state) {
      pending = null;
      cursor = [50, 50];
      value = state;
      restore();
    }
    function begin(id, point) {
      const preview = path("M" + pair(point));
      pending = { id, points: [point], preview };
      ghost.hidden = true;
      svg.append(preview);
    }
    function extend(point) {
      const points = pending.points;
      const last = points.at(-1);
      if (Math.hypot(point[0] - last[0], point[1] - last[1]) < 0.9) return;
      if (points.length >= 512) points.splice(1, points.length - 2, ...points.slice(1, -1).filter((_, i) => i % 2));
      points.push(point);
      pending.preview.setAttribute("d", smooth(points));
    }
    function finish() {
      const { points, preview } = pending;
      pending = null;
      if (points.length < 2) {
        if (value.key !== "ㆍ") {
          restore();
          notify("누른 채 선을 그려 주세요.");
          return;
        }
        const [x, y] = points[0];
        points.push([x + 0.5, y]);
        preview.setAttribute("d", smooth(points));
      }
      const previous = value.replace ? null : value.cell;
      const shapes = [...(previous?.shapes || []), preview.getAttribute("d")];
      const segments = shapes.reduce((n, shape) => n + (shape.match(/[MmLlHhVvCcSsQqTtAaZz]/g)?.length || 0), 0);
      if (shapes.length > 128 || segments > 2000 || shapes.reduce((length, shape) => length + shape.length, 0) > 160000) {
        restore();
        notify("한 칸에 담을 수 있는 획 수나 길이를 넘었어요. 이 칸을 다시 그려 보세요.");
        return;
      }
      pencil.remove();
      // 획의 끝뿐 아니라 곡선의 실제 범위를 잰다. 가는 선도 0으로 나누지 않게 한다.
      const { x, y, width, height } = svg.getBBox();
      const w = Math.max(12, width);
      const h = Math.max(12, height);
      const left = x + (width - w) / 2;
      const top = y + (height - h) / 2;
      const box = [left, top, left + w, top + h].map(round);
      commit({ box, shapes });
    }
    function point(event) {
      const { x, y } = new DOMPoint(event.clientX, event.clientY).matrixTransform(svg.getScreenCTM().inverse());
      return [clamp(x), clamp(y)];
    }
    function cancel() {
      pending = null;
      restore();
    }
    svg.addEventListener("pointerdown", event => {
      if (!value || pending || event.button !== 0 || !event.isPrimary) return;
      event.preventDefault();
      svg.setPointerCapture(event.pointerId);
      begin(event.pointerId, point(event));
    });
    svg.addEventListener("pointermove", event => {
      if (event.pointerId === pending?.id) extend(point(event));
    });
    svg.addEventListener("pointerup", event => {
      if (event.pointerId !== pending?.id) return;
      extend(point(event));
      finish();
    });
    for (const type of ["pointercancel", "lostpointercapture"]) {
      svg.addEventListener(type, event => {
        if (event.pointerId === pending?.id) cancel();
      });
    }

    // 포인터를 쓰지 않는 사람도 칸을 직접 그릴 수 있다.
    svg.addEventListener("focus", position);
    svg.addEventListener("blur", () => {
      if (pending?.id === "keys") cancel();
      pencil.remove();
    });
    svg.addEventListener("keydown", event => {
      if (pending && pending.id !== "keys") return;
      const step = event.shiftKey ? 1 : 5;
      const delta = { ArrowDown: [0, step], ArrowUp: [0, -step], ArrowLeft: [-step, 0], ArrowRight: [step, 0] }[event.key];
      if (delta) {
        cursor = cursor.map((n, i) => clamp(n + delta[i]));
        if (pending) extend(cursor);
        position();
      } else if (event.key === " " || event.key === "Enter") {
        if (!event.repeat) {
          if (pending) finish();
          else begin("keys", cursor);
        }
      } else if (event.key === "Escape" && pending) {
        cancel();
      } else if (event.key === "Backspace") {
        if (pending) cancel();
        else undo();
      } else {
        return;
      }
      event.preventDefault();
    });
    return show;
  }

  // 첫 두 칸, 추가 순서, 그림은 홈 시연과 손글씨 도구 양쪽에서 같다.
  const simple = Object.freeze(Object.keys(sample));
  function sampleCells(count) {
    return Object.fromEntries(simple.slice(0, count).map(key => [key, sample[key]]));
  }
  window.HandwritingPad = { attach, drawing, sample, simple, sampleCells };
})();
