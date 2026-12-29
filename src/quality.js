import { ex, names, routine } from "./natural.js";
import { choices } from "./choices.js";

const sum = (values) => values.reduce((a, b) => a + b, 0);
const score = (value) => Math.round(100 * value) / 10;

function totals(sessions, labels) {
  const rows = labels.map(() => ({ sets: 0, days: [] }));
  sessions.forEach((session, day) => {
    for (const [index, count] of session?.rows || []) {
      const row =
        rows[
          session.items
            ? labels.indexOf(groupName(session.items[index]))
            : ex[index]?.[1]
        ];
      if (!row || !(count > 0)) continue;
      row.sets += Number(count);
      if (!row.days.includes(day)) row.days.push(day);
    }
  });
  return rows;
}

// Compare each muscle with its own baseline. Extra volume cannot pay off
// a deficit in another group. Weights are product heuristics.
function groupName(item) {
  const label = item?.[1]?.trim() || "Geral";
  const same = names.find((name) => name.toLowerCase() === label.toLowerCase());
  return same || label;
}
export function planQuality(orig, future, priority = []) {
  const labels = [
    ...new Set([
      ...names,
      ...orig.flatMap((d) => (d.items || []).map(groupName)),
    ]),
  ];
  const baseline = totals(orig, labels),
    schedule = totals(future, labels);
  const groups = baseline
    .map((goal, i) => {
      const { sets, days } = schedule[i];
      return {
        name: labels[i],
        weight: priority.includes(i) ? 2 : 1,
        sets,
        goal: goal.sets,
        volume: goal.sets ? Math.min(sets / goal.sets, 1) : 0,
        frequency: goal.days.length
          ? Math.min(days.length / goal.days.length, 1)
          : 0,
        repeated: days.filter((d, j) => j > 0 && d - days[j - 1] === 1).length,
        days: days.length,
      };
    })
    .filter((g) => g.goal);
  if (!groups.length || !groups.some((g) => g.sets)) return null;
  const avg = (k) =>
    sum(groups.map((g) => g[k] * g.weight)) / sum(groups.map((g) => g.weight));
  const volume = avg("volume"),
    frequency = avg("frequency");
  const intervals = sum(groups.map((g) => Math.max(0, g.days - 1)));
  const spacing = intervals
    ? 1 - sum(groups.map((g) => g.repeated)) / intervals
    : null;
  const value =
    (volume * 6 + frequency * 2 + (spacing ?? 0) * 2) /
    (spacing === null ? 8 : 10);
  const gap = groups
    .filter((g) => g.volume < 1)
    .sort((a, b) => (1 - b.volume) * b.weight - (1 - a.volume) * a.weight)[0];
  const adjacent = groups.find((g) => g.repeated);
  let tip =
    "A semana preserva o volume e a frequência habituais dos grupos previstos.";
  if (adjacent)
    tip =
      adjacent.name +
      " em dias seguidos. Se ainda houver fadiga, tente espaçar essas sessões.";
  else if (gap)
    tip =
      gap.name +
      " ficou com " +
      gap.sets +
      " de " +
      gap.goal +
      " séries. Se for prioridade, redistribua as séries nos dias disponíveis.";
  else if (frequency < 1)
    tip =
      "O volume foi mantido em menos sessões. Observe se as últimas séries continuam com boa técnica.";
  return { value: score(value), volume, frequency, spacing, tip, groups };
}

export function execution(history, custom = {}) {
  let planned = 0,
    done = 0,
    estimated = 0,
    excluded = 0,
    used = 0;
  for (const h of history) {
    let rows = h.ex;
    let estimate = false;
    if (!rows?.length && h.planned?.rows) rows = routine(h.planned).ex;
    if (!rows?.length) {
      const source = custom[h.day] || choices[h.day];
      if (
        source &&
        h.exerciseNames?.length === source.ex.length &&
        source.ex.every((row, i) => row[0] === h.exerciseNames[i])
      ) {
        rows = source.ex;
        estimate = true;
      }
    }
    if (
      !Array.isArray(rows) ||
      !rows.length ||
      !h.sets ||
      rows.some(
        (row) => !Number.isInteger(+row?.[3]) || +row[3] < 1 || +row[3] > 100,
      )
    ) {
      excluded++;
      continue;
    }
    used++;
    if (estimate) estimated++;
    rows.forEach((row, i) => {
      planned += +row[3];
      for (let j = 0; j < +row[3]; j++) if (h.sets[i + "-" + j]?.done) done++;
    });
  }
  return {
    value: planned ? score(done / planned) : null,
    planned,
    done,
    estimated,
    excluded,
    used,
  };
}
