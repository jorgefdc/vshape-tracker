import { test } from "node:test";
import assert from "node:assert/strict";
import {
  currentProfile,
  fitUpperBody,
  progress,
  delta,
} from "./avatarProfile.js";
test("importa medidas de versões anteriores sem perder ombros e antebraços", () => {
  const legacy = { shape: { sex: "F", m0: "30", m4: "74", weight: "64" } };
  const records = [{ values: { forearmLeft: 25, shoulders: 104 } }];
  const result = currentProfile(legacy, records, null);
  assert.equal(result.sex, "F");
  assert.deepEqual(result.values, {
    armLeft: 30,
    armRight: 30,
    waist: 74,
    weight: 64,
    forearmLeft: 25,
    shoulders: 104,
  });
  assert.equal(records[0].values.waist, undefined);
});
test("progresso de metas de aumento e redução e medidas desconhecidas", () => {
  assert.equal(progress(90, 85, 80), 50);
  assert.equal(progress(28, 31, 34), 50);
  assert.equal(progress(undefined, 31, 34), null);
  assert.equal(delta(15, 17, "fat"), "-2 p.p.");
});
test("os antebraços são independentes e o ajuste preserva as articulações", () => {
  const base = [
    4140, 3500, 890, -4140, 3500, 890, 3540, 3930, 430, 1900, 5600, 0,
  ];
  const left = base.slice();
  fitUpperBody(left, base, false, [0, 0, 0, 0, 0, 0, 0, 0, 34, 0], 0.01);
  assert.notDeepEqual(left.slice(0, 3), base.slice(0, 3));
  assert.deepEqual(left.slice(3), base.slice(3));
  const shoulder = base.slice();
  fitUpperBody(shoulder, base, false, [0, 0, 0, 0, 0, 0, 0, 120], 0.01);
  assert.deepEqual(shoulder.slice(0, 9), base.slice(0, 9));
  assert.ok(shoulder[9] > base[9]);
});
