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
