"use strict";

const { test } = require("node:test");
const assert = require("node:assert/strict");
const createCatalog = require("../src/worlds/catalog.js");

function storage() {
  const db = new Map();
  return {
    getItem: key => db.get(key) ?? null,
    setItem: (key, value) => db.set(key, value),
    removeItem: key => db.delete(key)
  };
}
function worlds(count) {
  return Array.from({ length: count }, (_, i) => ({
    id: "w" + i, name: "한글 " + i, status: "published", aliases: [], category: ["글자", "분류" + i % 2],
    releasedOn: "2026-10-20"
  }));
}
const now = () => Date.parse("2026-12-12T00:00:00Z");
const first = { now, random: () => 0 };

test("첫 방문은 새 표시와 무관하게 고르게 고른다. 견본·선택은 방문을 기록하지 않는다", () => {
  const list = worlds(7);
  list[4].releasedOn = "2026-12-12";
  for (let i = 0; i < list.length; i++) {
    const db = createCatalog(list, { now, random: () => (i + .5) / list.length });
    assert.equal(db.pick().id, "w" + i);
    assert.deepEqual(db.snapshot().seen, []);
  }
  assert.equal(createCatalog().pick(), null);
  assert.equal(createCatalog([]).pick(), null);
  assert.equal(createCatalog([{ ...list[0], status: "draft" }]).resolve("w0"), null);
});

for (const count of [1, 2, 7, 8, 50]) {
  test(count + "개 세계의 세 바퀴에서 바퀴별 중복이 없고 직전 세계를 피한다", () => {
    const db = createCatalog(worlds(count), first);
    let last = null;
    for (let cycle = 0; cycle < 3; cycle++) {
      const round = new Set();
      for (let i = 0; i < count; i++) {
        const world = db.pick(last);
        if (count > 1) assert.notEqual(world.id, last);
        round.add(world.id);
        db.visit(world.id);
        last = world.id;
      }
      assert.equal(round.size, count);
      assert.equal(db.snapshot().seen.length, count);
    }
  });
}

test("뒤로 돌아온 곳 하나만 남으면 선택에 성공할 때 새 바퀴를 시작한다", () => {
  const db = createCatalog(worlds(3), first);
  db.visit("w0"); db.visit("w1"); db.visit("w2");
  db.visit("w0"); db.visit("w1");
  const next = db.pick("w2");
  assert.equal(next.id, "w0");
  assert.deepEqual(db.snapshot().round, ["w0", "w1"]);
  db.visit(next.id);
  assert.deepEqual(db.snapshot().round, ["w0"]);
});

test("미방문 신규 → 미방문 → 새 바퀴. 공개일 포함 14일이며 미래는 제외한다", () => {
  const list = worlds(5);
  list[1].releasedOn = "2026-11-28";
  list[2].releasedOn = "2026-12-13";
  list[3].releasedOn = "2026-11-29";
  const db = createCatalog(list, first);
  assert.deepEqual(list.map(db.isNew), [false, false, false, true, false]);
  db.visit("w0");
  assert.equal(db.pick().id, "w3");
  db.visit("w3");
  assert.equal(db.pick().id, "w1");
  db.visit("w4");
  db.visit("w3");
  assert.equal(db.pick().id, "w1");
});

test("진행 중인 바퀴에 새 세계를 더하고 고정은 직접 고른 무작위에서만 건너뛴다", () => {
  const store = storage();
  const a = createCatalog(worlds(7), { ...first, store });
  a.visit("w0");
  a.pin("w0");
  a.favorite("w1");
  assert.equal(a.pick().id, "w0");
  assert.equal(a.pick("w0").id, "w1");
  a.pin("w2");
  const list = worlds(8);
  list[7].releasedOn = "2026-12-11";
  const b = createCatalog(list.reverse(), { ...first, store });
  assert.equal(b.pick().id, "w2");
  assert.equal(b.pick("w0").id, "w7");
  b.pin("w2");
  assert.equal(b.pick().id, "w7");
  assert.deepEqual(b.snapshot().favorites, ["w1"]);
});

test("방문 순환은 고정과 유지 설정을 따르고, 전환 방식을 바꾸면 고정을 푼다", () => {
  const store = storage();
  const load = () => createCatalog(worlds(3), { ...first, store });
  const db = load();
  db.visit("w0");
  assert.equal(load().arrival().id, "w1");
  db.setPace("keep");
  assert.equal(load().arrival().id, "w0");
  assert.equal(load().arrival("w2").id, "w2");
  db.pin("w1");
  assert.equal(load().arrival("w2").id, "w1");
  db.setPace("bogus");
  assert.equal(load().snapshot().pinned, "w1");
  for (const value of ["visit", "60", "180", "300"]) {
    db.setPace(value);
    assert.equal(load().snapshot().pinned, null);
    assert.equal(load().snapshot().pace, value);
    assert.equal(load().arrival("w0").id, "w1");
  }
});

test("삭제한 고정과 비공개 ID는 버리고 옛 이름으로 연 곳은 지금 ID로 이어 간다", () => {
  const store = storage();
  const a = createCatalog(worlds(5), { ...first, store });
  a.visit("w0"); a.visit("w2"); a.visit("w1");
  a.favorite("w1"); a.favorite("w2"); a.pin("w2");
  const list = worlds(3);
  list[1] = { ...list[1], id: "museum", aliases: ["w1"] };
  list[2].status = "draft";
  const b = createCatalog(list.reverse(), { ...first, store });
  assert.equal(b.resolve("w1").id, "museum");
  assert.equal(b.resolve("w2"), null);
  assert.equal(b.resolve("w4"), null);
  assert.equal(b.resolve("toString"), null);
  assert.deepEqual(b.snapshot(), { version: 1, seen: ["w0", "museum"], round: ["w0", "museum"],
    favorites: ["museum"], pinned: null, last: "museum" });
  assert.equal(b.pick().id, "w0");
});

test("불러오기 실패는 이 탭의 추천에서만 빼고 성공한 재시도는 바로 반영한다", () => {
  const store = storage(), tab = storage();
  const a = createCatalog(worlds(3), { ...first, store, tab });
  a.visit("w0"); a.pin("w1"); a.fail("w1");
  assert.equal(a.pick().id, "w2");
  const b = createCatalog(worlds(3), { ...first, store, tab });
  assert.equal(b.pick().id, "w2");
  assert.equal(createCatalog(worlds(3), { ...first, store, tab: storage() }).pick().id, "w1");
  b.visit("w1");
  assert.equal(b.pick().id, "w1");
  assert.deepEqual(b.snapshot().seen, ["w0", "w1"]);
});

test("이름·분류·신규·즐겨찾기·미방문을 함께 거른다. 기록을 지워도 작업실과 원문을 보존한다", () => {
  const store = storage(), tab = storage();
  store.setItem("font-kku-font-studio-v2", "draft");
  tab.setItem("font-kku:world-text", "안녕 🌸");
  const list = worlds(8);
  list[3].releasedOn = "2026-12-10";
  const db = createCatalog(list, { ...first, store, tab });
  db.visit("w1"); db.favorite("w3"); db.favorite("w5"); db.pin("w3");
  const filters = { search: "한글".normalize("NFD"), category: "분류1", fresh: true, favorites: true, unseen: true };
  assert.deepEqual(db.search(filters).map(w => w.id), ["w3"]);
  db.visit("w3");
  assert.deepEqual(db.search(filters), []);
  db.clear();
  assert.equal(db.snapshot().pinned, null);
  assert.deepEqual(db.snapshot().favorites, []);
  assert.equal(store.getItem("font-kku-font-studio-v2"), "draft");
  assert.equal(tab.getItem("font-kku:world-text"), "안녕 🌸");
});

test("깨진 자료와 저장 차단은 현재 화면의 조작을 막지 않는다", () => {
  const blocked = () => { throw new Error("blocked"); };
  const store = { getItem: blocked, setItem: blocked, removeItem: blocked };
  const db = createCatalog(worlds(2), { ...first, store, tab: store });
  db.visit("w0");
  db.favorite("w1");
  assert.equal(db.pick().id, "w1");
  assert.deepEqual(db.snapshot().favorites, ["w1"]);
  db.clear();
  db.sync("{");
  db.sync('{"version":1,"favorites":"w1","round":[null,1,0]}');
  assert.deepEqual(db.snapshot().favorites, []);
  assert.equal(db.pick().id, "w0");
});

test("고정 저장 실패 시 다음 방문과 같은 고정 상태를 유지한다", () => {
  const store = storage();
  const db = createCatalog(worlds(3), { ...first, store });
  assert.equal(db.pin("w1"), true);
  store.setItem = () => { throw new Error("full"); };
  assert.equal(db.pin("w2"), false);
  assert.equal(db.pin("w1"), false);
  assert.equal(db.snapshot().pinned, "w1");
  assert.equal(createCatalog(worlds(3), { ...first, store }).arrival().id, "w1");
  assert.equal(createCatalog(worlds(3), { ...first, store: null }).pin("w2"), false);
});

test("이름·공유 ID·별칭 검색과 독립 목록·창의 검색 기록 지우기", () => {
  const tab = storage();
  const list = worlds(2);
  list[1] = { ...list[1], id: "museum", name: "한글 박물관", aliases: ["old-hall"] };
  const db = createCatalog(list, { ...first, tab });
  for (const search of ["박물관", "#world=museum", "MUSEUM", "#old-hall"]) {
    assert.deepEqual(db.search({ search }), [list[1]]);
  }
  const keys = ["page", "dialog"].map(mode => "font-kku:worlds:list:" + mode);
  keys.forEach(key => tab.setItem(key, JSON.stringify({ search: "우주" })));
  db.clear();
  keys.forEach(key => assert.equal(tab.getItem(key), null));
});
