import test from "node:test";
import assert from "node:assert/strict";
import { adherence, capture, closeWeek } from "./adherence.js";
import { comparePeriod, projectedPlan } from "./coach.js";
import { assignSheet, saveWeekly, weeklySheets } from "./sheetPlan.js";
import { parseBackup } from "./backup.js";
import { fresh, initial } from "./natural.js";
function setup(slots = [0, 1, 2, 3]) {
  const d = { sessions: {}, history: [], customRoutines: {} };
  for (const i of slots) {
    d.customRoutines["s" + i] = {
      name: "Ficha " + i,
      focus: "Força",
      ex: [["Teste", "Costas", "Leve", i === 0 ? 4 : 2, "8", 90]],
    };
    assignSheet(d, i, "s" + i);
  }
  return d;
}
const dataAt = (d, date) => capture(d, projectedPlan(d), date);
function log(d, i, date, n = 2) {
  const id = "s" + i;
  d.history.push({
    date,
    day: id,
    ex: d.customRoutines[id].ex,
    sets: Object.fromEntries(
      Array.from({ length: n }, (_, j) => ["0-" + j, { done: true }]),
    ),
  });
}
const grade = (d, date, period = "week", id) =>
  comparePeriod(d, () => [], date, period, id).grade;
test("três treinos completos e uma falta, sem penalizar o dia aberto", () => {
  const d = setup();
  log(d, 0, "2026-05-04", 4);
  log(d, 1, "2026-05-05");
  log(d, 2, "2026-05-06");
  assert.equal(grade(d, "2026-05-07").value, 10);
  for (const period of ["week", "month", "year"]) {
    const r = grade(d, "2026-05-08", period);
    assert.equal(r.value, 7.5);
    assert.equal(r.missed, 1);
  }
  log(d, 0, "2026-05-08", 4);
  assert.equal(grade(d, "2026-05-08").value, 7.5);
  log(d, 3, "2026-05-09");
  assert.equal(grade(d, "2026-05-09").value, 10);
});
test("ficha repetida conta uma vez por sessão, faltas totais valem zero", () => {
  const d = setup([0]);
  assignSheet(d, 2, "s0");
  assert.equal(grade(d, "2026-05-04").value, null);
  assert.equal(grade(d, "2026-05-07").value, 0);
  log(d, 0, "2026-05-06", 2);
  const r = grade(d, "2026-05-07", "month", "s0");
  assert.equal(r.value, 2.5);
  assert.equal(r.used, 1);
  assert.equal(r.missed, 1);
});
test("mês e ano respeitam datas, semanas anteriores, lacunas e restauração", () => {
  let d = setup([0]);
  log(d, 0, "2025-12-22", 4);
  d = dataAt(d, "2025-12-22");
  d = dataAt(d, "2026-01-05");
  log(d, 0, "2026-01-05", 4);
  d = dataAt(d, "2026-02-02");
  log(d, 0, "2026-02-02", 4);
  assert.equal(grade(d, "2026-02-03", "year").value, 4);
  assert.equal(grade(d, "2026-02-03", "month").value, 10);
  assert.equal(grade(d, "2026-02-03", "year").missed, 3);
  assert.deepEqual(parseBackup(JSON.stringify(d)).data, d);
});
test("adiamento não duplica a falta e uma semana encerrada mantém seu plano", () => {
  let d = dataAt(setup([0]), "2026-05-05");
  d.sheetPlan.week[0] = null;
  d.sheetPlan.week[4] = true;
  assert.equal(grade(d, "2026-05-05").value, null);
  d = dataAt(d, "2026-05-09");
  closeWeek(d, "2026-05-09");
  d.sheetPlan.week[4] = null;
  assert.equal(grade(d, "2026-05-09").missed, 1);
});
test("marcação sem séries não inventa execução e ficha avulsa mantém a nota", () => {
  const d = setup([0]);
  d.sheetPlan.week[0] = projectedPlan(d).future[0];
  assert.equal(grade(d, "2026-05-05").manual, 1);
  assert.equal(grade(d, "2026-05-05").value, null);
  d.sheetPlan.active = false;
  log(d, 0, "2026-05-05", 2);
  assert.equal(grade(d, "2026-05-05").value, 5);
});
test("agenda automática também registra faltas e respeita parciais", () => {
  const d = {
    sessions: {},
    history: [],
    natural: { p: initial, week: fresh(initial) },
  };
  const sheet = weeklySheets(d)[0];
  saveWeekly(d, sheet.editKey, {
    name: "Treino",
    focus: "",
    ex: [["Ex", "Grupo", "", 2, "8", 60]],
  });
  const planned = projectedPlan(d).future[0];
  d.history.push({
    date: "2026-05-04",
    planned,
    ex: planned.items,
    slot: 0,
    day: "Natural",
    sets: { "0-0": { done: true } },
  });
  assert.equal(grade(d, "2026-05-06").value, 2.5);
  assert.equal(grade(d, "2026-05-06", "week", sheet.editKey).value, 5);
});
