import test from "node:test";
import assert from "node:assert/strict";
import {
  assignSheet,
  activePlan,
  weeklySheets,
  nextSheet,
  startWeekly,
  completedSheet,
} from "./sheetPlan.js";
import { planQuality } from "./quality.js";
import { parseBackup } from "./backup.js";
import { initial, fresh } from "./natural.js";
function setup() {
  const data = { sessions: {}, history: [], customRoutines: {} };
  for (const i of [0, 1, 3, 4]) {
    const id = "custom_" + i;
    data.customRoutines[id] = {
      name: "Ficha " + i,
      focus: "Teste",
      ex: [["Teste " + i, "Grupo " + i, "2 leves", 3, "8–10", 120]],
    };
    assignSheet(data, i, id);
  }
  return data;
}
test("mesma ficha em dias distintos e troca de plano", () => {
  const d = setup();
  d.natural = { p: initial, week: fresh(initial) };
  const auto = structuredClone(d.natural);
  assignSheet(d, 4, "custom_0");
  startWeekly(d, 0);
  assert.deepEqual(d.sessions.Natural.ex, d.customRoutines.custom_0.ex);
  d.sheetPlan.week[0] = d.sessions.Natural.planned;
  delete d.sessions.Natural;
  assert.equal(nextSheet(d, "custom_0"), 4);
  d.sheetPlan.active = false;
  assert.deepEqual(activePlan(d).week, auto.week);
  assert.equal(nextSheet(d, "custom_0"), -1);
});
test("4 para 3 preserva séries feitas, edição e cancelamento", () => {
  const d = setup();
  startWeekly(d, 0);
  d.sessions.Natural.sets["0-0"] = { done: true };
  d.sheetPlan.week[0] = completedSheet(d.sessions.Natural);
  delete d.sessions.Natural;
  d.sheetPlan.week[4] = null;
  const { orig, future } = structuredClone(activePlan(d));
  assert.equal(future.filter(Boolean).length, 3);
  assert.equal(future[3].sources.length, 2);
  assert.equal(
    planQuality(orig, future).groups.find((g) => g.name === "Grupo 0").sets,
    1,
  );
  startWeekly(d, 3);
  d.customRoutines.custom_3.ex[0][3] = 6;
  d.customRoutines.custom_0.ex[0][3] = 8;
  assert.deepEqual(activePlan(d).future, future);
  assert.equal(activePlan(d).orig[0].items[0][3], 3);
  delete d.sessions.Natural;
  assert.equal(nextSheet(d, "custom_4"), 1);
  assert.equal(activePlan(d).future[3].items[0][3], 6);
  assert.deepEqual(parseBackup(JSON.stringify(d)).data, d);
  d.sheetPlan.links[4] = "missing";
  assert.throws(() => parseBackup(JSON.stringify(d)));
});
test("dia extra recebe a ficha inteira e nenhum dia deixa fichas pendentes", () => {
  const d = setup();
  d.sheetPlan.week[1] = null;
  d.sheetPlan.week[6] = true;
  assert.deepEqual(activePlan(d).future[6].items, d.customRoutines.custom_1.ex);
  d.sheetPlan.week.fill(null);
  assert.equal(activePlan(d).pending.length, 4);
});

test("fichas automáticas seguem a agenda e iniciam no dia escolhido", () => {
  const d = { sessions: {}, customRoutines: {} };
  const suggested = weeklySheets(d);
  assert.ok(suggested.length > 1);
  assert.equal(d.natural, undefined);
  const card = suggested[1];
  startWeekly(d, card.slot);
  assert.deepEqual(d.sessions.Natural.ex, card.sheet.ex);
  assert.equal(weeklySheets(d)[1].current, true);
  d.natural.week[card.slot] = d.sessions.Natural.planned;
  delete d.sessions.Natural;
  assert.equal(weeklySheets(d)[1].done, true);
  startWeekly(d, card.slot);
  assert.equal(d.sessions.Natural, undefined);
  assert.deepEqual(d.customRoutines, {});
});
test("uma ficha combinada acompanha a disponibilidade sem criar cópias", () => {
  const d = setup();
  d.sheetPlan.week[4] = null;
  assert.equal(weeklySheets(d).filter((d) => d.sources.length > 1).length, 1);
  d.sheetPlan.week[6] = true;
  assert.equal(weeklySheets(d).filter((d) => d.sources.length > 1).length, 0);
  assert.equal(weeklySheets(d).at(-1).slot, 6);
});
