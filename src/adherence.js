import { day, stamp } from "./trends.js";
import { execution } from "./quality.js";

const ms = 86400000;
const iso = (t) => new Date(t).toISOString().slice(0, 10);
const monday = (t) => t - ((new Date(t).getUTCDay() + 6) % 7) * ms;

export function sheetId(h) {
  const p = h.planned;
  if (p?.sources?.length === 1) return p.sources[0].id;
  return p?.editKey || (p ? "week:" + p.title : h.day);
}

// Each calendar week keeps its own prescription, independent of subsequent edits.
export function capture(data, plan, today) {
  const base = monday(stamp(today)),
    week = iso(base);
  const snapshots = data.scheduledWeeks || {};
  if (!plan && !snapshots[week]) return data;
  const previous = snapshots[week] || [];
  const rows = Array.from({ length: 7 }, (_, i) => {
    const d = plan?.future[i];
    if (previous[i]?.closed) return previous[i];
    if (!d) return null;
    const sets = d.rows.reduce((s, row) => s + Number(row[1]), 0);
    if (!sets) return null;
    const entry = { id: sheetId({ planned: d }), title: d.title, sets };
    const marked = plan.week[i]?.rows && !plan.week[i]?.tracked;
    if (marked) {
      // A checkbox carried from last week is not a check-in for this week.
      const prior = snapshots[iso(base - 7 * ms)]?.[i];
      if (
        previous[i]?.stale ||
        (!snapshots[week] &&
          prior?.id === entry.id &&
          (prior.manual || prior.stale))
      )
        entry.stale = true;
      else entry.manual = true;
    }
    return entry;
  });
  if (JSON.stringify(previous) === JSON.stringify(rows)) return data;
  const updated = { ...snapshots, [week]: rows };
  // Carry a saved recurring agenda over weeks when the app was not opened.
  const last = Object.keys(snapshots)
    .filter((k) => k < week)
    .sort()
    .at(-1);
  if (last && !snapshots[week] && base - stamp(last) <= 3660 * ms) {
    for (let t = stamp(last) + 7 * ms; t < base; t += 7 * ms) {
      updated[iso(t)] = snapshots[last].map((r) =>
        r ? { id: r.id, sets: r.sets, title: r.title, recurring: true } : null,
      );
    }
  }
  return { ...data, scheduledWeeks: updated };
}

export function closeWeek(data, today) {
  const base = monday(stamp(today)),
    rows = data.scheduledWeeks?.[iso(base)];
  if (!rows) return;
  for (const [i, r] of rows.entries())
    if (r && base + i * ms < stamp(today)) r.closed = true;
}

// Match within the week before filtering dates, including make-up sessions.
// A repeated sheet can fulfill only one occurrence per completed session.
export function adherence(data, today, within, id = "") {
  const entries = [],
    now = stamp(today);
  const history = data.history.filter(
    (h) => day(h.date) && day(h.date) <= today,
  );
  const used = new Set();
  for (const [week, rows] of Object.entries(data.scheduledWeeks || {})) {
    const base = stamp(week);
    const logs = history.filter((h) => monday(stamp(day(h.date))) === base);
    const matches = new Map();
    for (const exact of [true, false]) {
      for (const h of logs) {
        if (used.has(h)) continue;
        const slot = Number.isInteger(h.slot)
          ? h.slot
          : Math.round((stamp(day(h.date)) - base) / ms);
        const i = rows.findIndex(
          (r, i) =>
            r &&
            !matches.has(i) &&
            (!exact || i === slot) &&
            r.id === sheetId(h) &&
            (!r.manual || exact),
        );
        if (i < 0) continue;
        matches.set(i, h);
        used.add(h);
      }
    }
    rows.forEach((r, i) => {
      if (!r || (id && id !== "Natural" && id !== r.id)) return;
      const h = matches.get(i),
        t = base + i * ms;
      // An early finish is counted on its actual date until its planned date.
      const date = iso(h ? Math.min(t, stamp(day(h.date))) : t);
      if (!within(date)) return;
      if (h) {
        const x = execution([h], data.customRoutines);
        const done = Math.min(x.done, r.sets);
        entries.push({
          ...r,
          date,
          done,
          credit: done / r.sets,
          status: "logged",
        });
      } else if (r.manual && t <= now)
        entries.push({ ...r, date, status: "manual" });
      else if (t < now)
        entries.push({ ...r, date, done: 0, credit: 0, status: "missed" });
    });
  }
  const scored = entries.filter((e) => e.status !== "manual");
  const manual = entries.length - scored.length;
  const missed = scored.filter((e) => e.status === "missed").length;
  const selected = history.filter(
    (h) =>
      within(day(h.date)) &&
      (!id || (id === "Natural" ? !!h.planned : sheetId(h) === id)),
  );
  const since = Object.keys(data.scheduledWeeks || {})
    .filter((k) => data.scheduledWeeks[k].some(Boolean))
    .sort()[0];
  const extra = selected.filter((h) => !used.has(h)).length;
  if (!scored.length) {
    const standalone = execution(
      selected.filter((h) => !used.has(h)),
      data.customRoutines,
    );
    return {
      ...standalone,
      entries,
      manual,
      missed,
      extra,
      since,
      fallback: true,
      total: 0,
    };
  }
  const credit = scored.reduce((s, e) => s + e.credit, 0);
  return {
    entries,
    manual,
    missed,
    extra,
    since,
    total: scored.length,
    used: scored.length - missed,
    planned: scored.reduce((s, e) => s + e.sets, 0),
    done: scored.reduce((s, e) => s + e.done, 0),
    value: Math.round((100 * credit) / scored.length) / 10,
  };
}
