export const metrics = {
  weight: "Peso",
  fat: "Gordura corporal",
  waist: "Cintura",
  chest: "Tórax / busto",
  hips: "Quadril",
  armLeft: "Braço esquerdo",
  armRight: "Braço direito",
  thighLeft: "Coxa esquerda",
  thighRight: "Coxa direita",
  calfLeft: "Panturrilha esquerda",
  calfRight: "Panturrilha direita",
  neck: "Pescoço",
  shoulders: "Ombros",
  abdomen: "Abdômen",
  forearmLeft: "Antebraço esquerdo",
  forearmRight: "Antebraço direito",
  height: "Altura",
};
export const unit = (k) => (k === "weight" ? "kg" : k === "fat" ? "%" : "cm");
export const number = (x) => Number(x.toFixed(2)).toLocaleString("pt-BR");
export const fmt = (s) => s.split("-").reverse().join("/");
export const stamp = (date) => Date.parse(date + "T00:00:00Z");
export function day(s) {
  if (typeof s === "string" && /^\d{4}-\d\d-\d\d$/.test(s))
    return Number.isFinite(stamp(s)) ? s : "";
  const d = new Date(s);
  return s && Number.isFinite(+d) ? d.toLocaleDateString("sv-SE") : "";
}
export function maxLoads(sets, exercise) {
  const points = new Map();
  for (const s of sets) {
    if (s.exercise !== exercise || !s.hasLoad || !s.date) continue;
    const prev = points.get(s.date);
    if (
      !prev ||
      prev.value < s.kg ||
      (prev.value === s.kg && prev.reps < s.reps)
    )
      points.set(s.date, { date: s.date, value: s.kg, reps: s.reps });
  }
  return [...points.values()].sort((a, b) => a.date.localeCompare(b.date));
}
export function recordsOf(records) {
  const out = records
    .map((r) => {
      const values = {};
      for (const key of Object.keys(metrics)) {
        const n = Number(String(r?.values?.[key]).replace(",", "."));
        if (Number.isFinite(n) && n > 0) values[key] = n;
      }
      return { ...r, date: day(r?.date), values };
    })
    .filter((r) => r.date && Object.keys(r.values).length)
    .sort((a, b) => a.date.localeCompare(b.date));
  const total = {},
    count = {};
  for (const r of out) total[r.date] = (total[r.date] || 0) + 1;
  for (const r of out) {
    count[r.date] = (count[r.date] || 0) + 1;
    r.label = fmt(r.date) + (total[r.date] > 1 ? " · " + count[r.date] : "");
  }
  return out;
}
export function profile(r, fallback) {
  const v = r.values,
    female = ["female", "F"].includes(r.sex || fallback);
  const mean = (k) => {
    const pair = [v[k + "Left"], v[k + "Right"]].filter(Boolean);
    return pair.length ? pair.reduce((x, y) => x + y, 0) / pair.length : 0;
  };
  const values = [v.height, v.weight, v.fat].map(
    (x, i) => x || (female ? [165, 61, 25] : [175, 75, 16])[i],
  );
  const goals = [
    mean("arm"),
    mean("thigh"),
    mean("calf"),
    v.chest,
    v.waist,
    v.hips,
    v.neck,
    v.shoulders,
    v.forearmLeft,
    v.forearmRight,
  ].map((x) => x || 0);
  return {
    values,
    goals,
    female,
    missing: ["height", "weight", "fat"]
      .filter((k) => !v[k])
      .map((k) => metrics[k]),
  };
}
