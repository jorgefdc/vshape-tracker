import test from "node:test";
import assert from "node:assert/strict";
import {
  progression,
  comparePeriod,
  weeklyStats,
  archiveWeek,
  recordCount,
  sheetId,
  warning,
  sheetAdvice,
} from "./coach.js";
import {
  assignSheet,
  startWeekly,
  completedSheet,
  weeklySheets,
  saveWeekly,
} from "./sheetPlan.js";
import { execution } from "./quality.js";
import { initial, fresh } from "./natural.js";
import { parseBackup } from "./backup.js";

const sheet = {
  name: "Peito",
  focus: "Técnica",
  ex: [["Supino", "Peito", "Leve", 4, "8–10", 90]],
};
const all = (h) =>
  Object.entries(h.sets)
    .filter(([, s]) => s.done)
    .map(([key, s]) => ({ ...s, exercise: "Supino", hasLoad: true, key }));
const make = (date, reps, kg = 40) => ({
  date,
  day: "personal",
  ex: sheet.ex,
  sets: Object.fromEntries(
    Array.from({ length: 4 }, (_, i) => ["0-" + i, { done: true, kg, reps }]),
  ),
});
function setup() {
  const d = { customRoutines: { personal: sheet }, history: [], sessions: {} };
  assignSheet(d, 0, "personal");
  return d;
}
test("projeção de calendário conta segundas em ano bissexto, mês e semana", () => {
  const d = setup();
  d.history = [
    make("2024-02-29", 9),
    make("2024-02-01", 8),
    make("2024-01-15", 9),
    make("2024-03-01", 10),
  ];
  for (const [mode, n, h] of [
    ["week", 1, 1],
    ["month", 4, 2],
    ["year", 53, 3],
  ]) {
    const r = comparePeriod(d, all, "2024-02-29", mode);
    assert.equal(r.projected.sessions, n);
    assert.equal(r.projected.sets, n * 4);
    assert.equal(r.actual.length, h * 4);
  }
});
test("mesma nota e dicas em ficha manual e automática, mesmo em treino parcial", () => {
  for (const auto of [false, true]) {
    const d = setup();
    if (auto) {
      d.sheetPlan.active = false;
      d.natural = { p: initial, week: fresh(initial) };
      saveWeekly(d, weeklySheets(d)[0].editKey, sheet);
    }
    startWeekly(d, 0);
    const s = d.sessions.Natural;
    s.sets = { "0-0": { done: true, kg: 40, reps: 8 } };
    d.history = [{ ...s, date: "2026-05-04", day: "Natural" }];
    const id = sheetId(d.history[0]);
    delete d.sessions.Natural;
    const week = auto ? d.natural.week : d.sheetPlan.week;
    week[0] = { ...completedSheet(s), prescription: s.planned };
    const r = comparePeriod(d, all, "2026-05-06", "week", id);
    assert.equal(r.projected.sets, 4);
    assert.equal(r.actual.length, 1);
    assert.equal(execution(r.history).value, 2.5);
    assert.match(sheetAdvice(sheet, d.history, all)[0], /técnica/);
    assert.equal(
      comparePeriod(d, all, "2026-05-06", "week", "other").actual.length,
      0,
    );
  }
});
test("marcação manual não cria execução, arquivo de semanas e check-in voltam no backup", () => {
  const d = setup();
  startWeekly(d, 0);
  d.sheetPlan.week[0] = d.sessions.Natural.planned;
  delete d.sessions.Natural;
  assert.equal(comparePeriod(d, all, "2026-05-06", "week").actual.length, 0);
  archiveWeek(d);
  assert.equal(d.planArchive[0].done, 1);
  d.checkins = { "2026-05-06": [0, 1, 0, 0, 2] };
  assert.match(warning(d.checkins["2026-05-06"]), /Dor articular/);
  assert.deepEqual(parseBackup(JSON.stringify(d)).data, d);
});
test("regras de progressão e análise por grupo", () => {
  const series = [
    make("2026-05-02", 7),
    make("2026-05-03", 7),
    make("2026-05-04", 7),
  ];
  assert.match(progression(series, sheet.ex, all)[0], /mesmo total/);
  series[0] = make("2026-05-02", 9);
  series[1] = make("2026-05-03", 8);
  assert.match(progression(series, sheet.ex, all)[0], /caíram/);
  series.unshift(make("2026-05-04", 10, 42));
  assert.match(progression(series, sheet.ex, all)[0], /aumento/);
  const { weeks } = weeklyStats(series, all, "2026-05-06", 30);
  assert.equal(weeks.at(-1).groups.get("Peito").dates.size, 3);
  assert.equal(weeks.at(-1).groups.get("Peito").sets, 16);
  assert.equal(
    recordCount(series, all, () => true),
    0,
  );
  assert.equal(
    recordCount([...series, make("2026-05-06", 10, 43)], all, () => true),
    1,
  );
});
