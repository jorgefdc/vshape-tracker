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

import { composition, refineTorso, applyComposition } from "./composition.js";
import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";

test("relevo varia com massa magra e gordura nos dois modelos", () => {
  for (const female of [false, true]) {
    const lean = female ? 19 : 23;
    const fat = female ? 16 : 9;
    const a = composition(female, lean, fat);
    const b = composition(female, lean, fat + 10);
    const c = composition(female, lean, fat + 22);
    assert.ok(a.relief > b.relief && b.relief > c.relief);
    assert.ok(a.fullness < b.fullness && b.fullness < c.fullness);
    assert.ok(a.relief > composition(female, lean - 5, fat).relief);
  }
});

test("refino mantém índices das medidas e não modifica a malha original", () => {
  const mesh = JSON.parse(gunzipSync(readFileSync("public/shape.bin")));
  const [models, faces, targets] = refineTorso(mesh);
  assert.ok(faces.length > mesh[1].length);
  assert.ok(faces.every((i) => i >= 0 && i * 3 < models[0][0].length));
  for (const [i, target] of targets.entries())
    assert.deepEqual(target[0], mesh[2][i][0]);
  for (const [i, [base]] of models.entries()) {
    const a = Float32Array.from(base),
      b = a.slice();
    applyComposition(a, base, !!i, 21, 13);
    applyComposition(b, base, !!i, 21, 34);
    assert.ok(a.every(Number.isFinite) && b.every(Number.isFinite));
    assert.ok(a.some((x, j) => Math.abs(x - b[j]) > 30));
    assert.deepEqual(base.slice(0, mesh[0][i][0].length), mesh[0][i][0]);
  }
});
