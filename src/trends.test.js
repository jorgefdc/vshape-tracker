import test from "node:test";
import assert from "node:assert/strict";
import { recordsOf, profile, maxLoads } from "./trends.js";
import { choices } from "./choices.js";
test("calcula o pico diário por exercício, sem converter dados ausentes em zero", () => {
  const s = {
    exercise: "Teste",
    date: "2025-01-01",
    kg: 60,
    reps: 6,
    hasLoad: true,
  };
  assert.deepEqual(
    maxLoads(
      [
        s,
        { ...s, reps: 8 },
        { ...s, kg: 67, hasLoad: false },
        { ...s, exercise: "Outro", kg: 70 },
        { ...s, date: "2025-02-10", kg: 0 },
      ],
      s.exercise,
    ),
    [
      { date: s.date, value: 60, reps: 8 },
      { date: "2025-02-10", value: 0, reps: 6 },
    ],
  );
});
test("preserva medições de uma mesma data e não inventa valores no histórico", () => {
  const first = {
    date: "2025-01-01",
    values: { armRight: 30, armLeft: 31, weight: "61,2" },
  };
  const records = recordsOf([
    { date: "2025-03-02", values: { height: 170 } },
    first,
    first,
  ]);
  assert.equal(records.length, 3);
  assert.notEqual(records[0].label, records[1].label);
  assert.equal(profile(records[0], "F").goals[0], 30.5);
  assert.equal(records[0].values.weight, 61.2);
  assert.equal(records[0].values.height, undefined);
  assert.equal(records[2].values.weight, undefined);
});
test("modelos A a N têm nome e exercícios válidos", () => {
  for (const key of "ABCDEFGHIJKLMN") {
    const d = choices[key];
    assert.ok(
      d.name && d.ex.length && d.ex.every((e) => e[0] && e[3] > 0 && e[4]),
    );
  }
});
