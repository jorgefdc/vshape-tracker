import { sheetId, adherence, capture, closeWeek } from "./adherence.js";
export { sheetId } from "./adherence.js";
import { day, stamp } from "./trends.js";
import { activePlan } from "./sheetPlan.js";
import { planQuality } from "./quality.js";

const ms = 86400000;
export function readiness(v) {
  if (!Array.isArray(v) || v.length !== 5) return "";
  if (v[4] > 0)
    return "Dor articular relatada. Evite movimentos dolorosos e não aumente a carga. Se a dor for intensa ou persistir, procure avaliação profissional.";
  if (v.includes(2) || v.filter((x) => x === 1).length >= 2)
    return "Recuperação abaixo do habitual. Considere reduzir uma série por exercício, usar carga mais leve ou descansar. Reavalie após o aquecimento.";
  return "Faça o aquecimento e confira como se sente antes de definir a carga. Mantenha a reserva de repetições planejada.";
}
export function warning(v) {
  return Array.isArray(v) &&
    (v[4] > 0 || v.includes(2) || v.filter((x) => x === 1).length >= 2)
    ? readiness(v)
    : "";
}
export function progression(history, rows, allSets) {
  const tips = [];
  const ordered = history
    .slice()
    .sort((a, b) => Date.parse(b.date) - Date.parse(a.date))
    .map(allSets);
  for (const [name, , , n, target] of rows) {
    const sessions = ordered
      .map((s) => s.filter((x) => x.exercise === name))
      .filter((s) => s.length)
      .slice(0, 3);
    const last = sessions[0];
    if (!last || last.length !== +n || last.some((x) => !x.hasLoad || !x.reps))
      continue;
    const range = String(target).match(/^\s*(\d+)(?:\s*[–—-]\s*(\d+))?\s*$/);
    if (range && last.every((x) => x.reps >= Number(range[2] || range[1]))) {
      tips.push(
        name +
          " · Você alcançou a meta em todas as " +
          n +
          " séries da última sessão. Se manteve a técnica e a reserva previstas, experimente o menor aumento disponível.",
      );
      continue;
    }
    if (
      sessions.length !== 3 ||
      !sessions.every(
        (s) =>
          s.length === +n &&
          s.every((x, i) => x.hasLoad && x.reps > 0 && x.kg === last[i].kg),
      )
    )
      continue;
    const [a, b, c] = sessions.map((s) => s.reduce((v, x) => v + x.reps, 0));
    if (a < b && b < c)
      tips.push(
        name +
          " · As repetições caíram em três sessões com as mesmas cargas. Revise descanso e fadiga antes de progredir.",
      );
    if (a === b && b === c)
      tips.push(
        name +
          " · Três sessões com o mesmo total de repetições e cargas. Se a execução estiver estável, tente uma repetição a mais dentro da meta.",
      );
  }
  return tips;
}
export function projectedPlan(data) {
  const plan = activePlan(data);
  if (!plan) return null;
  const future = plan.future.map((d, i) => {
    if (!d?.tracked) return d;
    return (
      d.prescription ||
      data.history.find(
        (h) => h.planned && h.slot === i && h.planned.title === d.title,
      )?.planned ||
      plan.orig.find((x) => d.id != null && x.id === d.id) ||
      d
    );
  });
  return { ...plan, future };
}
export function planSummary(data) {
  const plan = projectedPlan(data);
  if (!plan) return null;
  const total =
    plan.future.filter(Boolean).length + (plan.pending?.length || 0);
  if (!total) return null;
  return {
    total,
    done: plan.week.filter((d) => d?.rows).length,
    grade: planQuality(plan.orig, plan.future, plan.p.priority)?.value ?? null,
  };
}
export function archiveWeek(data) {
  const entry = planSummary(data);
  closeWeek(data, day(new Date()));
  if (entry)
    (data.planArchive ??= []).unshift({
      ...entry,
      date: new Date().toISOString(),
    });
}
export function weeklyStats(history, allSets, today, period) {
  const end = stamp(today),
    span =
      period ||
      Math.max(
        7,
        ...history
          .map((h) => 1 + (end - stamp(day(h.date))) / ms)
          .filter(Number.isFinite),
      );
  const buckets = new Map(),
    groups = new Map();
  for (const h of history) {
    const date = day(h.date),
      age = (end - stamp(date)) / ms;
    if (!Number.isFinite(age) || age < 0 || age >= span) continue;
    const i = Math.floor(age / 7);
    if (!buckets.has(i)) buckets.set(i, { sessions: 0, groups: new Map() });
    const bucket = buckets.get(i);
    bucket.sessions++;
    for (const set of allSets(h)) {
      const name = h.ex?.[parseInt(set.key)]?.[1]?.trim() || "Sem grupo";
      const label = name.charAt(0).toUpperCase() + name.slice(1).toLowerCase();
      if (!bucket.groups.has(label))
        bucket.groups.set(label, { sets: 0, dates: new Set() });
      const group = bucket.groups.get(label);
      group.sets++;
      group.dates.add(date);
      groups.set(label, (groups.get(label) || 0) + 1);
    }
  }
  const weeks = Array.from(
    { length: Math.min(260, Math.ceil(span / 7)) },
    (_, i) => ({
      label: new Date(end - Math.min(span - 1, i * 7 + 6) * ms)
        .toISOString()
        .slice(5, 10)
        .split("-")
        .reverse()
        .join("/"),
      sessions: buckets.get(i)?.sessions || 0,
      groups: buckets.get(i)?.groups || new Map(),
    }),
  ).reverse();
  const tips = [];
  for (const label of groups.keys()) {
    if (label === "Sem grupo") continue;
    const now = buckets.get(0)?.groups.get(label),
      prev = buckets.get(1)?.groups.get(label);
    if (now?.sets >= 18)
      tips.push(
        label +
          " · " +
          now.sets +
          " séries diretas nos últimos 7 dias. Revise a distribuição se a fadiga estiver atrapalhando a execução.",
      );
    if (
      span >= 14 &&
      prev?.dates.size >= 2 &&
      (now?.dates.size || 0) < prev.dates.size
    )
      tips.push(
        label +
          " · A frequência passou de " +
          prev.dates.size +
          " para " +
          (now?.dates.size || 0) +
          " dias nos últimos dois blocos de 7 dias. Se perdeu um treino, ajuste a agenda.",
      );
  }
  return {
    weeks,
    tips,
    groups: [...groups].sort((a, b) => b[1] - a[1]).map((x) => x[0]),
  };
}
export function recordCount(history, allSets, within) {
  const best = new Map(),
    records = new Set();
  for (const h of history
    .slice()
    .sort((a, b) => Date.parse(a.date) - Date.parse(b.date))) {
    for (const s of allSets(h)) {
      if (!s.hasLoad || !s.kg || !s.reps) continue;
      const key = s.exercise + " · " + s.reps + " reps",
        prev = best.get(key);
      if (prev != null && s.kg > prev && within(day(h.date))) records.add(key);
      best.set(key, Math.max(prev || 0, s.kg));
    }
  }
  return records.size;
}

export function sheetAdvice(sheet, history, allSets) {
  const rows = sheet.ex;
  const tips = progression(history, rows, allSets);
  const groups = new Map();
  for (const row of rows) {
    const group = row[1]?.trim() || "Geral";
    groups.set(group, (groups.get(group) || 0) + Number(row[3]));
  }
  if (groups.has("Geral"))
    tips.push(
      "Informe o grupo muscular de cada exercício para acompanhar o volume por músculo.",
    );
  for (const [name, sets] of groups)
    if (sets > 10)
      tips.push(
        name +
          " · " +
          sets +
          " séries na mesma sessão. Se perder qualidade nas últimas séries, considere distribuir o volume em outro dia.",
      );
  if (!tips.length && rows.length)
    tips.push(
      rows[0][0] +
        " · Faça " +
        rows[0][3] +
        " séries de " +
        rows[0][4] +
        " com técnica estável. Registre carga e repetições para comparar as sessões.",
    );
  return tips;
}

export function comparePeriod(data, allSets, today, mode, id) {
  const now = new Date(stamp(today)),
    year = now.getUTCFullYear(),
    month = now.getUTCMonth();
  const monday = +now - ((now.getUTCDay() + 6) % 7) * ms;
  const start =
    mode === "week" ? monday : Date.UTC(year, mode === "month" ? month : 0, 1);
  const end =
    mode === "week"
      ? monday + 7 * ms
      : mode === "month"
        ? Date.UTC(year, month + 1, 1)
        : Date.UTC(year + 1, 0, 1);
  const plan = projectedPlan(data);
  const history = data.history.filter((h) => {
    const d = stamp(day(h.date));
    return (!id || sheetId(h) === id) && d >= start && d <= +now;
  });
  const actual = history.flatMap(allSets);
  const schedule = plan?.future.map((d) =>
    d && (!id || sheetId({ planned: d }) === id) ? d : null,
  );
  const projected = { sessions: 0, sets: 0, due: 0 };
  if (schedule)
    for (let t = start; t < end; t += ms) {
      const slot = (new Date(t).getUTCDay() + 6) % 7,
        session = schedule[slot];
      if (!session) continue;
      projected.sessions++;
      const count = session.rows.reduce((s, r) => s + Number(r[1]), 0);
      projected.sets += count;
      if (t <= +now) projected.due += count;
    }
  const score =
    plan && planQuality(plan.orig, plan.future, plan.p.priority)?.value;
  return {
    start: new Date(start).toISOString().slice(0, 10),
    end: new Date(end - ms).toISOString().slice(0, 10),
    grade: adherence(
      capture(data, plan, today),
      today,
      (d) => stamp(d) >= start && stamp(d) < end,
      id,
    ),
    projected: projected.sessions ? { ...projected, score } : null,
    history,
    actual,
  };
}
