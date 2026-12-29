import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
const code = ["bank.js", "simulation.js"]
  .map((name) =>
    readFileSync(new URL("../public/" + name, import.meta.url), "utf8"),
  )
  .join("\n");
const { simulation, score } = runInNewContext(code + ";({simulation,score})");
test("Simulasi 110 soal, tiga materi, dan pembahasan unik", () => {
  const items = simulation();
  assert.equal(items.length, 110);
  assert.equal(new Set(items.map((x) => x.q)).size, 110);
  for (const [type, n] of Object.entries({ TWK: 30, TIU: 35, TKP: 45 }))
    assert.equal(items.filter((x) => x.type === type).length, n);
  for (const item of items) {
    assert.equal(item.options.length, 5);
    assert.equal(new Set(item.options).size, 5);
    assert(item.q && item.why && item.options.every((o) => o.trim()));
    assert.equal(
      item.points.slice().sort().join(),
      item.type === "TKP" ? "1,2,3,4,5" : "0,0,0,0,5",
    );
  }
});
test("Pengacakan mempertahankan bobot tiap opsi dan rentang skor 0–550", () => {
  const reference = simulation();
  for (let i = 0; i < 10; i++) {
    const items = simulation();
    for (const [index, item] of items.entries()) {
      const comparable = (x) =>
        x.options
          .map((choice, k) => choice + "=" + x.points[k])
          .sort()
          .join();
      assert.equal(comparable(item), comparable(reference[index]));
    }
    const total = (answers) =>
      score(items, answers).reduce((n, x) => n + x.value, 0);
    assert.equal(total([]), 0);
    assert.equal(total(items.map((x) => x.points.indexOf(5))), 550);
    assert.equal(
      total(items.map((x) => x.points.indexOf(Math.min(...x.points)))),
      45,
    );
  }
});

test("Paket gratis 2 sampai 5 berisi 110 soal yang sah dan tidak kembar", () => {
  const seen = new Set(simulation().map((x) => x.q));
  for (const n of [2, 3, 4, 5]) {
    const { items } = JSON.parse(
      readFileSync(
        new URL(`../public/paket-${n}.json`, import.meta.url),
        "utf8",
      ),
    );
    assert.equal(items.length, 110);
    for (const [type, count] of Object.entries({ TWK: 30, TIU: 35, TKP: 45 }))
      assert.equal(items.filter((x) => x.type === type).length, count);
    for (const item of items) {
      assert(!seen.has(item.q));
      seen.add(item.q);
      assert.equal(new Set(item.options).size, 5);
      assert.equal(
        item.points.slice().sort().join(),
        item.type === "TKP" ? "1,2,3,4,5" : "0,0,0,0,5",
      );
    }
  }
});
test("Soal HOTS berisi tepat 5 soal sah dari setiap paket berbayar", () => {
  const sets = JSON.parse(
    readFileSync(new URL("../public/hot.json", import.meta.url), "utf8"),
  );
  assert.deepEqual(
    sets.map((x) => x.length),
    Array(15).fill(5),
  );
  assert.equal(new Set(sets.flat().map((x) => x.q)).size, 75);
  for (const x of sets.flat()) {
    assert.equal(new Set(x.options).size, 5);
    assert.deepEqual([...x.points].sort(), [0, 0, 0, 0, 5]);
    assert.ok(x.q && x.why);
  }
});
