import test from "node:test";
import assert from "node:assert/strict";
import { planQuality, execution } from "./quality.js";
import { program, initial, fresh } from "./natural.js";

test("semanas vazias não recebem nota e dias adjacentes mudam o intervalo", () => {
  const a = { rows: [[0, 3]] },
    b = { rows: [[1, 3]] };
  assert.equal(planQuality([a], [null]), null);
  assert.equal(planQuality([a, b], [a, null, b]).value, 10);
  assert.equal(planQuality([a, b], [a, b]).value, 8);
  assert.equal(planQuality([a], [a]).spacing, null);
});
test("séries extras não compensam outro músculo e prioridades pesam mais", () => {
  const base = [
      {
        rows: [
          [0, 2],
          [2, 2],
        ],
      },
    ],
    next = [{ rows: [[0, 4]] }];
  assert.equal(planQuality(base, next).value, 5);
  assert.equal(planQuality(base, next, [1]).value, 3.3);
});
test("a nota acompanha o plano quando a semana muda de 4 para 3 dias", () => {
  const week = fresh(initial);
  const before = program(initial, week);
  week[4] = null;
  const after = program(initial, week);
  assert.equal(planQuality(before.orig, before.future).value, 10);
  assert.ok(planQuality(after.orig, after.future).value < 10);
});
test("execução respeita ficha da data e ignora registros sem referência", () => {
  const older = {
    day: "custom_2",
    exerciseNames: ["Remada"],
    sets: {
      "0-0": { done: true },
      "0-1": { done: false },
      "2-0": { done: true },
    },
  };
  const saved = { ...older, ex: [["Remada", "Costas", "", 2]] };
  const current = { custom_2: { ex: [["Remada", "Costas", "", 4]] } };
  assert.equal(execution([saved], current).value, 5);
  assert.equal(execution([older], current).value, 2.5);
  assert.equal(execution([older], current).estimated, 1);
  assert.equal(execution([older]).value, null);
  assert.equal(execution([older, saved]).excluded, 1);
});
