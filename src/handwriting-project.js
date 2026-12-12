/* 손글씨 편집 기록. 폰꾸가 읽는 글꼴은 pen이고, 처음 두 칸과 견본 표시 등은
 * 편집 파일에만 더 붙인다. 저장한 그림은 덮어 그리지 않고 칸 단위로 교체한다. */
(function (G, Pad, Kit) {
  "use strict";
  const { sample } = Pad;
  const base = G.simple.slice(0, 2);
  const maxPathLength = 32 * 1024 * 1024;
  const sizeOf = cell => cell ? cell.shapes.reduce((n, path) => n + path.length, 0) : 0;
  const missing = pen => base.filter(key => !pen.cells[key]);
  const ready = pen => !missing(pen).length;
  const empty = (text = "엄마 고마워") => ({
    v: 1, name: "나의 손글씨", text, cells: {}, reuse: [], stroke: 10,
  });

  function samplePen(n, text = "고마운 사람") {
    const cells = Object.fromEntries(G.simple.slice(0, n).map(key => [key, sample[key]]));
    return { ...empty(text), name: "고마운 손글씨", cells };
  }
  function foundation(pen) {
    return { ...pen, cells: { "ㅡ": pen.cells["ㅡ"], "ㅇ": pen.cells["ㅇ"] }, reuse: [] };
  }

  function parse(file, source = "draft") {
    // 첫 칸을 그리고 저장한 편집 파일도 허용하되, 검사에만 쓴 보조 칸은 결과에 넣지 않는다.
    if (!file || !file.cells || typeof file.cells !== "object" || Array.isArray(file.cells)) {
      throw new TypeError("손글씨 편집 파일을 골라 주세요.");
    }
    const placeholders = base.filter(key => !Object.hasOwn(file.cells, key));
    const pen = Kit.normalize({
      ...file,
      cells: { ...samplePen(2).cells, ...file.cells },
    });
    for (const key of placeholders) delete pen.cells[key];
    const keys = Object.keys(pen.cells);
    if (!ready(pen) && keys.some(key => !base.includes(key))) {
      throw new TypeError("이 파일에는 가로선과 동그라미가 모두 필요해요.");
    }
    const meta = file.handwriting || {};
    const sampleList = new Set(Array.isArray(meta.samples) ? meta.samples : []);
    const importedList = new Set(Array.isArray(meta.imported) ? meta.imported : []);
    const sampleKeys = keys.filter(key => sampleList.has(key) && G.simple.includes(key));
    const imported = keys.filter(key => !sampleKeys.includes(key) && (
      source === "received" || (source === "file" && !file.handwriting)
      || importedList.has(key)
    ));
    let first = null;
    if (ready(pen)) {
      first = meta.first ? Kit.normalize({ ...pen, cells: meta.first, reuse: [] }) : foundation(pen);
      first = foundation(first);
    }
    return { pen, first, sampleKeys, imported };
  }

  function create(file = {}, source = "draft") {
    const project = file.v == null && source === "new" ? { pen: empty(file.text) } : parse(file, source);
    let { pen, first = null } = project;
    let used = Object.values(pen.cells).reduce((n, cell) => n + sizeOf(cell), 0);
    let previous = null;
    const samples = new Set(project.sampleKeys);
    const imported = new Set(project.imported);
    const past = [];
    const future = [];
    const origin = key => !pen.cells[key] ? "" : samples.has(key) ? "견본" : imported.has(key) ? "가져옴" : "직접 그림";

    function snapshot(key) {
      return { key, cell: pen.cells[key], origin: origin(key), reuse: pen.reuse.includes(key), first };
    }
    function restore(state) {
      const { key, cell, reuse } = state;
      const next = used + sizeOf(cell) - sizeOf(pen.cells[key]);
      if (next > maxPathLength) return false;
      used = next;
      previous = ready(pen) ? pen : null;
      const cells = { ...pen.cells };
      if (cell) cells[key] = cell;
      else delete cells[key];
      samples.delete(key);
      imported.delete(key);
      if (state.origin === "견본") samples.add(key);
      if (state.origin === "가져옴") imported.add(key);
      const apply = pen.reuse.filter(k => k !== key);
      if (cell && reuse) apply.push(key);
      pen = { ...pen, cells, reuse: apply };
      first = ready(pen) ? state.first || foundation(pen) : null;
      return true;
    }
    function edit(key, cell, origin = "직접 그림", reuse = pen.reuse.includes(key)) {
      const before = snapshot(key);
      if (!restore({ key, cell, origin, reuse, first })) return false;
      past.push({ key, before, after: snapshot(key) });
      if (past.length > 100) past.shift();
      future.length = 0;
      return true;
    }
    function historyIndex(key, redo) {
      const list = redo ? future : past;
      for (let i = list.length - 1; i >= 0; i--) {
        if (list[i].key !== key) continue;
        // 밑바탕을 없애서 뒤에 그린 모양까지 못 쓰게 만들지 않는다.
        if (!redo && base.includes(key) && !list[i].before.cell && Object.keys(pen.cells).length > 2) return -1;
        return i;
      }
      return -1;
    }
    function history(key, redo) {
      const index = historyIndex(key, redo);
      if (index < 0) return;
      const list = redo ? future : past;
      const step = list[index];
      if (!restore({ ...(redo ? step.after : step.before), first })) return false;
      list.splice(index, 1);
      (redo ? past : future).push(step);
      return true;
    }
    function serialize() {
      return { ...pen, handwriting: { first: first?.cells, samples: [...samples], imported: [...imported] } };
    }

    return {
      get pen() { return pen; },
      get first() { return first; },
      get previous() { return previous; },
      get counts() {
        const drawn = Object.keys(pen.cells).length - samples.size - imported.size;
        return { drawn, samples: samples.size, imported: imported.size };
      },
      origin, edit, history, serialize,
      update(values) { pen = { ...pen, ...values }; },
      canUndo(key) { return historyIndex(key, false) >= 0; },
      canRedo(key) { return historyIndex(key, true) >= 0; },
    };
  }

  // 11,172자까지 편집할 수 있으므로 모든 획을 동기식 웹 저장소에 직렬화하지 않는다.
  // 공유한 글씨와 도구 간 이동 데이터는 이 저장소를 열지 않는다.
  let database;
  function connect() {
    if (!database) {
      database = new Promise((resolve, reject) => {
        const request = indexedDB.open("font-kku:handwriting", 1);
        request.onupgradeneeded = () => request.result.createObjectStore("projects");
        request.onsuccess = () => resolve(request.result);
        request.onblocked = request.onerror = () => reject(new Error("이 브라우저에서 초안을 열 수 없어요."));
      });
    }
    return database;
  }
  async function draft(data) {
    const db = await connect();
    return new Promise((resolve, reject) => {
      const tx = db.transaction("projects", data === undefined ? "readonly" : "readwrite");
      const projects = tx.objectStore("projects");
      const request = data === undefined ? projects.get("draft") : projects.put(data, "draft");
      tx.oncomplete = () => resolve(request.result);
      tx.onabort = tx.onerror = () => reject(tx.error);
    });
  }

  window.HandwritingProject = { create, draft, samplePen, ready, missing };
})(window.HandwritingGuide, window.HandwritingPad, window.PenKit);
