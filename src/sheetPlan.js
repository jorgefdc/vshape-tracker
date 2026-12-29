import { days, fresh, initial, program, routine } from "./natural.js";

export function emptyPlan() {
  return {
    active: false,
    links: days.map(() => null),
    week: days.map(() => null),
  };
}

export function lockedSlots(plan) {
  const locked = new Set();
  plan.week.forEach((entry, i) => {
    if (!entry?.sources) return;
    locked.add(i);
    entry.sources.forEach((source) => locked.add(source.slot));
  });
  return locked;
}

export function assignSheet(data, slot, id) {
  const plan = (data.sheetPlan ??= emptyPlan());
  if (data.sessions.Natural || lockedSlots(plan).has(slot)) return;
  if (id && !data.customRoutines[id]?.ex?.length) return;
  plan.active = true;
  plan.links[slot] = id || null;
  plan.week[slot] = id ? true : null;
}

const volume = (rows) => rows.reduce((total, row) => total + Number(row[3]), 0);
function makeDay(sources, minutes) {
  let items = sources[0].items;
  if (sources.length > 1) {
    // Keep the saved prescriptions intact. Mix the first exercises of each
    // sheet before adding secondary work, then allocate sets in rounds.
    const limit = Math.max(
      7,
      Math.min(18, Math.floor((parseInt(minutes) - 6) / 3)),
    );
    const pool = [];
    const seen = new Set();
    for (let i = 0; i < Math.max(...sources.map((s) => s.items.length)); i++) {
      for (const source of sources) {
        const row = source.items[i];
        if (!row) continue;
        const key = row[0].trim().toLowerCase();
        if (!seen.has(key)) {
          pool.push(row);
          seen.add(key);
        }
      }
    }
    const selected = pool.slice(0, Math.min(7, Math.floor(limit / 2)));
    items = selected.map((row) => row.map((value, i) => (i === 3 ? 1 : value)));
    for (let n = 2; n <= 4 && volume(items) < limit; n++) {
      for (let i = 0; i < items.length && volume(items) < limit; i++)
        if (selected[i][3] >= n) items[i][3] = n;
    }
  }
  return {
    title:
      sources.map((s) => s.title).join(" + ") +
      (sources.length > 1 ? " · ajustado" : ""),
    eff:
      sources.length > 1
        ? "Sessão combinada"
        : sources[0].focus || "Minha ficha",
    sources,
    items,
    rows: items.map((row, i) => [i, +row[3]]),
  };
}

export function sheetSchedule(data) {
  const { links, week } = data.sheetPlan || emptyPlan();
  const p = data.natural?.p || initial;
  const completed = week.filter((entry) => entry?.sources);
  const live = data.sessions.Natural;
  if (live?.planned?.sources) completed.push(live.planned);
  const finished = new Map(
    completed.flatMap((entry) => entry.sources.map((s) => [s.slot, s])),
  );
  const pending = [],
    orig = [];
  const future = week.map((entry) => (entry?.sources ? entry : null));
  const buckets = week.map((value) => (value === true ? [] : null));
  if (live?.planned?.sources) {
    future[live.slot] = live.planned;
    buckets[live.slot] = null;
  }
  const waiting = [];
  links.forEach((id, slot) => {
    const sheet = data.customRoutines[id];
    if (!finished.has(slot) && !sheet?.ex?.length) return;
    const source = finished.get(slot) || {
      id,
      slot,
      title: sheet.name,
      focus: sheet.focus,
      items: sheet.ex,
    };
    orig.push(makeDay([source], p.time));
    if (finished.has(slot)) return;
    if (buckets[slot]) buckets[slot].push(source);
    else waiting.push(source);
  });
  for (const source of waiting) {
    const available = buckets
      .map((items, i) => ({ items, i }))
      .filter((b) => b.items);
    // Prefer unused replacement days, then the lightest remaining session.
    const load = (b) => b.items.reduce((sum, s) => sum + volume(s.items), 0);
    available.sort(
      (a, b) =>
        load(a) - load(b) ||
        Math.abs(a.i - source.slot) - Math.abs(b.i - source.slot),
    );
    if (available.length) available[0].items.push(source);
    else pending.push(source);
  }
  buckets.forEach((items, i) => {
    if (items?.length) future[i] = makeDay(items, p.time);
  });
  return { p, week, orig, future, pending };
}

export function activePlan(data) {
  if (data.sheetPlan?.active) return sheetSchedule(data);
  const n = data.natural;
  return n ? { ...n, ...program(n.p, n.week) } : null;
}

export function nextSheet(data, id) {
  if (!data.sheetPlan?.active) return -1;
  const { week, future } = sheetSchedule(data);
  return future.findIndex(
    (d, i) => week[i] === true && d?.sources.some((s) => s.id === id),
  );
}

function visiblePlan(data) {
  return (
    activePlan(data) ??
    activePlan({ ...data, natural: { p: initial, week: fresh(initial) } })
  );
}

export function weeklySheets(data) {
  const { future, week } = visiblePlan(data);
  const live = data.sessions.Natural;
  return future.flatMap((day, slot) => {
    if (!day) return [];
    const current = live?.slot === slot;
    const done = !!week[slot]?.rows;
    const sheet = routine(current ? live.planned : day);
    if (current) sheet.ex = live.ex;
    return [
      {
        slot,
        sheet,
        current,
        done,
        sources: day.sources || [],
        label:
          days[slot] +
          " · " +
          (done ? "Concluído" : current ? "Em andamento" : "Programado"),
      },
    ];
  });
}

export function startWeekly(data, slot) {
  if (data.sessions.Natural) return;
  const { future, week, p } = visiblePlan(data);
  const planned = future[slot];
  if (!planned || week[slot] !== true) return;
  if (!data.sheetPlan?.active && !data.natural) data.natural = { p, week };
  data.sessions.Natural = {
    started: new Date().toISOString(),
    sets: {},
    notes: {},
    focus: true,
    planned: structuredClone(planned),
    slot,
    ex: structuredClone(routine(planned).ex),
  };
}

export function completedSheet(session) {
  const items = session.ex.flatMap((row, i) => {
    const n = Object.entries(session.sets).filter(
      ([k, v]) => k.startsWith(i + "-") && v.done,
    ).length;
    if (!n) return [];
    const copy = [...row];
    copy[3] = n;
    return [copy];
  });
  return {
    ...session.planned,
    items,
    rows: items.map((r, i) => [i, r[3]]),
    tracked: true,
  };
}
