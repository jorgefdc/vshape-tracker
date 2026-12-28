import { number, unit } from "./trends.js";
export const limits = {
  height: [120, 230],
  weight: [25, 300],
  fat: [1, 75],
  chest: [55, 170],
  waist: [45, 180],
  hips: [60, 180],
  neck: [20, 65],
  arm: [15, 65],
  thigh: [30, 100],
  calf: [20, 70],
  forearm: [10, 65],
  shoulders: [60, 200],
  abdomen: [40, 200],
};
export const range = (k) => limits[k.replace(/Left$|Right$/, "")];
export const keys = [
  "height",
  "weight",
  "fat",
  "chest",
  "waist",
  "hips",
  "neck",
  "armLeft",
  "armRight",
  "thighLeft",
  "thighRight",
  "calfLeft",
  "calfRight",
  "shoulders",
  "abdomen",
  "forearmLeft",
  "forearmRight",
];
export function numeric(raw) {
  const result = {};
  for (const k of keys) {
    const value = Number(String(raw?.[k] ?? "").replace(",", "."));
    if (Number.isFinite(value) && value > 0) result[k] = value;
  }
  return result;
}
export function currentProfile(data, records, legacy) {
  const saved = data.shape;
  const recent = records.at(-1);
  const sex = ["F", "female"].includes(
    saved?.sex || recent?.sex || legacy?.sex || data.bodySex,
  )
    ? "F"
    : "M";
  if (saved?.values) return { sex, values: numeric(saved.values) };
  if (!saved) return { sex, values: numeric(recent?.values || legacy?.values) };
  const values = numeric({
    shoulders: recent?.values?.shoulders ?? legacy?.values?.shoulders,
    forearmLeft: recent?.values?.forearmLeft,
    forearmRight: recent?.values?.forearmRight,
    abdomen: recent?.values?.abdomen,
    ...saved,
    chest: saved.m3,
    waist: saved.m4,
    hips: saved.m5,
    neck: saved.m6,
    armLeft: saved.m0,
    armRight: saved.m0,
    thighLeft: saved.m1,
    thighRight: saved.m1,
    calfLeft: saved.m2,
    calfRight: saved.m2,
  });
  return { sex, values };
}
export const format = (v, k) => (v ? number(v) + " " + unit(k) : "—");
export function delta(value, base, key) {
  if (!value || !base) return "—";
  const d = +(value - base).toFixed(2);
  return (
    (d > 0 ? "+" : "") + number(d) + " " + (key === "fat" ? "p.p." : unit(key))
  );
}
export function progress(start, now, goal) {
  if (!now || !start || !goal) return null;
  if (start === goal) return now === goal ? 100 : null;
  return Math.max(
    0,
    Math.min(100, Math.round(((now - start) / (goal - start)) * 100)),
  );
}

// Local axes in the neutral MakeHuman meshes. Forearm radii taper to zero displacement at both joints.
export function fitUpperBody(v, base, female, goals, unit) {
  const [shoulders, left, right] = goals.slice(7);
  if (!shoulders && !left && !right) return;
  const clamp = (x, l, h) => Math.max(l, Math.min(h, x));
  const [ex, ey, ez, len] = female
    ? [3150, 2810, 380, 1940]
    : [3540, 3930, 430, 2220];
  const sx = female ? 1650 : 1940,
    sy = female ? 4210 : 5570;
  const shoulderChange = shoulders
    ? clamp((shoulders / unit - (female ? 9800 : 11000)) / 5, -330, 390)
    : 0;
  for (let i = 0; i < v.length; i += 3) {
    const side = Math.sign(base[i]),
      x = Math.abs(base[i]),
      y = base[i + 1],
      z = base[i + 2];
    if (shoulderChange && x > 800 && y > sy - 1450) {
      const radius =
        ((x - sx) / 1040) ** 2 +
        ((y - sy) / 1450) ** 2 +
        ((z - 160) / 1440) ** 2;
      const w = clamp(1 - radius, 0, 1);
      const amount = shoulderChange * w * w * (3 - 2 * w);
      v[i] += side * amount * clamp((x - 990) / 870, 0, 1);
      v[i + 1] += (amount * (y - sy)) / 1400;
      v[i + 2] += (amount * (z - 160)) / 940;
    }
    const target = side > 0 ? left : right;
    if (!target || x < ex - 550 || y < 0) continue;
    const dx = x - ex,
      dy = y - ey,
      dz = z - ez;
    const distance = dx * 0.54 - dy * 0.54 + dz * 0.645;
    const t = distance / len;
    if (t <= 0 || t >= 1) continue;
    const rx = dx - 0.54 * distance,
      ry = dy + 0.54 * distance,
      rz = dz - 0.645 * distance;
    if (rx * rx + ry * ry + rz * rz > 850 ** 2) continue;
    const w = clamp(t / 0.32, 0, 1) * clamp((1 - t) / 0.68, 0, 1);
    const amount =
      clamp(target / (unit * (female ? 2100 : 2540)) - 1, -0.32, 0.55) *
      w *
      w *
      (3 - 2 * w);
    v[i] += side * rx * amount;
    v[i + 1] += ry * amount;
    v[i + 2] += rz * amount;
  }
}
