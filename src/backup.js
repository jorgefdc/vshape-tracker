const key = "vshape_tracker_v1";
const prefs = ["ns-rest", "ns-replies", "personal-gorila-avatar-v05"];
const object = (value) =>
  value && typeof value === "object" && !Array.isArray(value);
export function backup(data, storage = localStorage) {
  const settings = {};
  for (const name of prefs) {
    const value = storage.getItem(name);
    if (value !== null) settings[name] = value;
  }
  return JSON.stringify({ ...data, nsPreferences: settings });
}

export function parseBackup(json) {
  const { nsPreferences = {}, ...data } = JSON.parse(json);
  if (
    !object(data.sessions) ||
    !Array.isArray(data.history) ||
    !data.history.every(object) ||
    !Object.values(data.sessions).every(object) ||
    !object(nsPreferences)
  )
    throw Error();
  for (const field of ["bodyMeasurements", "measurements", "photos"])
    if (data[field] != null && !Array.isArray(data[field])) throw Error();
  if (
    data.checkins != null &&
    (!object(data.checkins) ||
      !Object.values(data.checkins).every(
        (v) =>
          Array.isArray(v) &&
          v.length === 5 &&
          v.every((x) => [0, 1, 2].includes(x)),
      ))
  )
    throw Error();
  if (
    data.planArchive != null &&
    (!Array.isArray(data.planArchive) ||
      !data.planArchive.every(
        (a) =>
          object(a) &&
          Number.isInteger(a.done) &&
          Number.isInteger(a.total) &&
          a.total > 0 &&
          a.done >= 0 &&
          a.done <= a.total &&
          (a.grade == null || Number.isFinite(a.grade)) &&
          Number.isFinite(Date.parse(a.date)),
      ))
  )
    throw Error();
  if (
    data.scheduledWeeks != null &&
    (!object(data.scheduledWeeks) ||
      !Object.entries(data.scheduledWeeks).every(
        ([date, week]) =>
          /^\d{4}-\d{2}-\d{2}$/.test(date) &&
          new Date(date).getUTCDay() === 1 &&
          Array.isArray(week) &&
          week.length === 7 &&
          week.every(
            (r) =>
              r === null ||
              (object(r) &&
                typeof r.id === "string" &&
                typeof r.title === "string" &&
                Number.isInteger(r.sets) &&
                r.sets > 0),
          ),
      ))
  )
    throw Error();
  if (data.bodyMeasurements && !data.bodyMeasurements.every(object))
    throw Error();
  if (
    data.customRoutines &&
    (!object(data.customRoutines) ||
      !Object.values(data.customRoutines).every((r) => Array.isArray(r?.ex)))
  )
    throw Error();
  if (
    data.sessions.Natural &&
    (!data.sessions.Natural.planned || !Array.isArray(data.sessions.Natural.ex))
  )
    throw Error();
  if (
    data.weeklyEdits != null &&
    (!object(data.weeklyEdits) ||
      !Object.values(data.weeklyEdits).every(
        (r) =>
          typeof r?.name === "string" &&
          typeof r.focus === "string" &&
          Array.isArray(r.ex) &&
          r.ex.length &&
          r.ex.every(
            (row) =>
              Array.isArray(row) &&
              row.slice(0, 3).every((x) => typeof x === "string") &&
              Number.isInteger(row[3]) &&
              row[3] > 0 &&
              typeof row[4] === "string" &&
              Number.isFinite(row[5]),
          ),
      ))
  )
    throw Error();
  if (data.sheetPlan != null) {
    const { active, links, week } = data.sheetPlan;
    const seven = (a) => Array.isArray(a) && a.length === 7;
    const valid = (id) =>
      typeof id === "string" && data.customRoutines?.[id]?.ex?.length;
    if (
      typeof active !== "boolean" ||
      !seven(links) ||
      !seven(week) ||
      !links.every((id) => id === null || valid(id)) ||
      !week.every(
        (d) =>
          d === null ||
          d === true ||
          (Array.isArray(d?.items) &&
            Array.isArray(d.rows) &&
            Array.isArray(d.sources) &&
            d.sources.length &&
            d.sources.every(
              (s) =>
                valid(s?.id) &&
                links[s.slot] === s.id &&
                Array.isArray(s.items),
            )),
      )
    )
      throw Error();
  }
  const settings = {};
  for (const name of prefs) {
    const value = nsPreferences[name];
    if (value === undefined) continue;
    if (typeof value !== "string") throw Error();
    if (name === "ns-replies") {
      const list = JSON.parse(value);
      if (
        !Array.isArray(list) ||
        !list.length ||
        !list.every((s) => typeof s === "string")
      )
        throw Error();
    }
    if (name === "personal-gorila-avatar-v05" && !object(JSON.parse(value)))
      throw Error();
    settings[name] = value;
  }
  return { data, settings };
}

export function restore({ data, settings }, storage = localStorage) {
  const entries = Object.entries({ ...settings, [key]: JSON.stringify(data) });
  const previous = entries.map(([name]) => [name, storage.getItem(name)]);
  try {
    for (const [name, value] of entries) {
      storage.setItem(name, value);
      if (storage.getItem(name) !== value) throw Error();
    }
  } catch (error) {
    for (const [name, value] of previous.reverse()) {
      if (storage.getItem(name) === value) continue;
      if (value === null) storage.removeItem(name);
      else storage.setItem(name, value);
    }
    throw error;
  }
}
