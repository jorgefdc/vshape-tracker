import {
  combineItems,
  applyEdit,
  days,
  fresh,
  initial,
  program,
  routine,
} from "./natural.js";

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
  const items = combineItems(sources, minutes);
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
    if (!items?.length) return;
    const day = makeDay(items, p.time);
    const key =
      "combined:" + JSON.stringify(items.map((s) => [s.slot, s.id]).sort());
    future[i] =
      items.length === 1 ? day : applyEdit(day, data.weeklyEdits, key);
  });
  return { p, week, orig, future, pending };
}

export function activePlan(data) {
  if (data.sheetPlan?.active) return sheetSchedule(data);
  const n = data.natural;
  return n ? { ...n, ...program(n.p, n.week, data.weeklyEdits) } : null;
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
        editKey: day.editKey,
        edited: day.edited,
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

export function saveWeekly(data, key, sheet) {
  const { future, week, p } = visiblePlan(data);
  const slot = future.findIndex(
    (day, i) => day?.editKey === key && week[i] === true,
  );
  if (!key || slot < 0 || data.sessions.Natural?.slot === slot) return false;
  if (!data.sheetPlan?.active && !data.natural) data.natural = { p, week };
  data.weeklyEdits ??= {};
  data.weeklyEdits[key] = structuredClone(sheet);
  return true;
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

export { recordItems as completedSheet } from "./natural.js";
