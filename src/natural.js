export const names = [
  "Peito",
  "Costas",
  "Quadríceps",
  "Posteriores de coxa",
  "Glúteos",
  "Ombros",
  "Bíceps",
  "Tríceps",
  "Panturrilhas",
  "Abdômen",
];
export const ex = [
  ["Supino reto", 0, "6–10"],
  ["Supino inclinado com halteres", 0, "8–12"],
  ["Remada apoiada", 1, "8–12"],
  ["Puxada alta", 1, "8–12"],
  ["Agachamento", 2, "6–10"],
  ["Leg press", 2, "10–15"],
  ["Terra romeno", 3, "8–10"],
  ["Mesa flexora", 3, "10–15"],
  ["Elevação pélvica", 4, "8–12"],
  ["Elevação lateral", 5, "12–20"],
  ["Rosca direta", 6, "10–15"],
  ["Tríceps na polia", 7, "10–15"],
  ["Panturrilha em pé", 8, "10–20"],
  ["Abdominal na polia", 9, "10–15"],
  ["Desenvolvimento na máquina", 5, "8–12"],
  ["Crucifixo na máquina", 0, "10–15"],
  ["Cadeira extensora", 2, "10–15"],
  ["Crucifixo inverso", 5, "12–20"],
];
const U = ["Superiores A", 0, 2, 3, 9, 10, 11],
  V = ["Superiores B", 1, 3, 2, 14, 10, 11],
  L = ["Inferiores A", 4, 6, 16, 12, 13],
  M = ["Inferiores B", 5, 8, 7, 12, 13],
  P = ["Empurrar", 0, 14, 15, 9, 11],
  Q = ["Puxar", 3, 2, 17, 10],
  A = ["Corpo inteiro A", 4, 0, 2, 7, 9, 12, 10],
  B = ["Corpo inteiro B", 6, 1, 3, 5, 8, 11, 13],
  C = ["Corpo inteiro C", 5, 0, 2, 7, 9, 10, 11];
const plans = {
  2: [A, B],
  3: [A, B, C],
  4: [U, L, V, M],
  5: [U, L, P, Q, M],
  6: [P, Q, L, ["Empurrar B", 1, 14, 15, 9, 11], ["Puxar B", 2, 3, 17, 10], M],
};
export const days = [
  "Segunda",
  "Terça",
  "Quarta",
  "Quinta",
  "Sexta",
  "Sábado",
  "Domingo",
];
export const defaults = {
  2: [0, 3],
  3: [0, 2, 4],
  4: [0, 1, 3, 4],
  5: [0, 1, 3, 4, 5],
  6: [0, 1, 2, 4, 5, 6],
};

export const fresh = (p) =>
  days.map((_, i) => (defaults[p.base].includes(i) ? true : null));
export const initial = {
  base: "4",
  time: "60 min",
  eff: "Moderado · 2 RIR",
  level: "Intermediário",
  goal: "Recomposição corporal",
  priority: [],
  avoid: [],
  prefer: [],
};
export function program(p, week) {
  const group = (i) => ex[i][1],
    priority = (g) => p.priority.includes(g),
    preferred = (i) => p.prefer.includes(i),
    cap = () => Math.floor((parseInt(p.time) - 6) / 3);
  function build() {
    return plans[p.base].map(([title, ...ids], id) => {
      let rows = [],
        budget = cap(),
        pool = ex.map((_, i) => i).filter((i) => !p.avoid.includes(i));
      for (let g of p.priority)
        if (
          !ids.some((i) => group(i) === g) &&
          pool.some((i) => group(i) === g) &&
          !plans[p.base].some((d) => d.slice(1).some((i) => group(i) === g))
        )
          ids.push(pool.find((i) => group(i) === g));
      ids = ids
        .map((i, j) => ({ i, j }))
        .sort(
          (a, b) => Number(priority(group(b.i))) - Number(priority(group(a.i))),
        );
      for (let { i, j } of ids) {
        let g = group(i),
          choices = pool.filter(
            (x) => group(x) === g && !rows.some((r) => r[0] === x),
          );
        let x =
          choices.find(preferred) ?? (choices.includes(i) ? i : choices[0]);
        if (x === undefined || budget < 2) continue;
        let m =
          p.level === "Iniciante" ? 2 : j < 3 || i === 7 || i === 5 ? 3 : 2;
        if (priority(g) && p.level !== "Iniciante") m++;
        if (p.level === "Avançado" && j === 0 && p.goal === "Bulking") m++;
        if (p.goal === "Cutting" && m > 2) m--;
        m = Math.min(m, budget, 4);
        rows.push([x, m]);
        budget -= m;
      }
      return {
        title,
        id,
        rows,
        eff:
          p.level === "Iniciante" && p.eff.startsWith("Alto")
            ? "Moderado · 2 RIR"
            : p.eff,
      };
    });
  }
  function count(list) {
    let c = names.map(() => 0);
    for (let d of list) for (let [i, n] of d.rows) c[ex[i][1]] += n;
    return c;
  }
  const completed = (x) => x && x !== true;
  function schedule() {
    let past = week.filter(completed),
      target = count(orig),
      have = count(past),
      remaining = orig.filter(
        (d) => !past.some((x) => x.id === d.id) && d.rows.length,
      ),
      slots = days.map((_, i) => i).filter((i) => week[i] === true),
      result = week.map((x) => (completed(x) ? x : null));
    let n = Math.min(
      slots.length,
      remaining.length,
      Math.max(0, +p.base - past.length),
    );
    while (slots.length > n) {
      let scores = slots.map(
        (i) =>
          slots.reduce(
            (s, j) => s + (i === j ? 0 : 1 / Math.abs(i - j) ** 2),
            0,
          ) +
          result.reduce((s, d, j) => s + (d ? 1 / Math.abs(i - j) ** 2 : 0), 0),
      );
      slots.splice(scores.lastIndexOf(Math.max(...scores)), 1);
    }
    for (let [k, day] of slots.entries()) {
      let nearby = count([result[day - 1], result[day + 1]].filter(Boolean)),
        left = n - k;
      let deficit = (g) => Math.max(0, target[g] - have[g]);
      let rank = (g) =>
        deficit(g) / Math.max(1, target[g]) +
        Number(priority(g)) * 1.5 +
        (g < 4 ? 0.7 : 0) -
        (nearby[g] ? 2 : 0);
      let score = (d) =>
        d.rows.reduce((s, [i]) => s + rank(group(i)), 0) / d.rows.length;
      let pick = remaining.reduce((a, b) =>
        score(b) > score(a) + 0.45 ? b : a,
      );
      if (!past.length && !k && n === orig.length) pick = remaining[0];
      let d = { ...pick, rows: [] },
        limit = cap();
      if (
        left === 1 &&
        (remaining.length > 1 || past.some((x) => x.id === null))
      ) {
        let pool = orig.flatMap((x) => x.rows.map((r) => r[0]));
        let groups = [...new Set(pool.map(group))]
          .filter(deficit)
          .sort((a, b) => rank(b) - rank(a));
        let max = Math.min(18, limit),
          used = 0;
        for (let g of groups) {
          if (max - used < 2 || d.rows.length >= 7) break;
          let i =
            remaining
              .flatMap((x) => x.rows)
              .find(([i]) => group(i) === g)?.[0] ??
            pool.find((i) => group(i) === g);
          let m = Math.min(deficit(g), 2);
          d.rows.push([i, m]);
          used += m;
        }
        for (let r of d.rows)
          if (
            used < max &&
            p.level !== "Iniciante" &&
            r[1] < deficit(group(r[0]))
          ) {
            r[1]++;
            used++;
          }
        d.title = "Treino ajustado";
        d.id = null;
      } else {
        for (let [i, m] of pick.rows) {
          let g = group(i),
            amount = Math.min(
              m,
              deficit(g) -
                d.rows.reduce((s, [x, v]) => s + (group(x) === g ? v : 0), 0),
            );
          if (amount > 0) d.rows.push([i, amount]);
        }
        if (
          d.rows.length !== pick.rows.length ||
          d.rows.some((r, j) => r[1] !== pick.rows[j][1])
        )
          d.title += " · adaptado";
      }
      remaining.splice(remaining.indexOf(pick), 1);
      if (d.rows.length) {
        result[day] = d;
        have = count(result.filter(Boolean));
      }
    }
    return result;
  }

  const orig = build(),
    future = schedule();
  return {
    orig,
    future,
    target: count(orig),
    actual: count(future.filter(Boolean)),
  };
}
export function routine(d) {
  if(d.items)return {name:d.title,focus:d.eff,ex:structuredClone(d.items)};
  return {
    name: d.title,
    focus: d.eff + " • Hipertrofia natural",
    ex: d.rows.map(([i, n]) => [
      ex[i][0],
      names[ex[i][1]],
      i < 7 ? "Aquecimento progressivo" : "—",
      n,
      ex[i][2],
      i < 7 || i === 8 || i === 14 ? 150 : 90,
    ]),
  };
}
export function record(session) {
  let rows = [];
  session.ex.forEach(([name], i) => {
    let id = ex.findIndex((e) => e[0] === name);
    let n = Object.entries(session.sets).filter(
      ([key, v]) => key.startsWith(i + "-") && v.done,
    ).length;
    if (n && id >= 0) rows.push([id, n]);
  });
  return { ...session.planned, rows, tracked: true };
}
