import routines from "./routines.js";
import { program, initial, fresh, routine } from "./natural.js";

export const groups = [
  ["Originais", "ABC"],
  ["Corpo inteiro", "DEF"],
  ["Superiores e inferiores", "GHIJ"],
  ["Empurrar e puxar", "KLMN"],
];
const original = (base) => {
  const p = { ...initial, base };
  return program(p, fresh(p)).orig;
};
const six = original(6);
const more = [...original(3), ...original(4), six[0], six[1], six[3], six[4]];
export const choices = {
  ...routines,
  ...Object.fromEntries(
    more.map((d, i) => {
      const item = routine(d);
      if (i === 7 || i === 8) item.name += " A";
      item.focus =
        item.ex
          .map((e) => e[1])
          .filter((x, i, a) => a.indexOf(x) === i)
          .join(" · ") + " · 2 RIR";
      return [String.fromCharCode(68 + i), item];
    }),
  ),
};
