// Artistic interpolation for the two neutral MakeHuman meshes, not a body fat estimator.
const smooth = (start, end, value) => {
  const t = Math.max(0, Math.min(1, (value - start) / (end - start)));
  return t * t * (3 - 2 * t);
};
const bell = (x) => Math.exp(-x * x);

export function composition(female, leanIndex, fatPercent) {
  const muscle = smooth(female ? 13 : 16, female ? 20 : 24, leanIndex);
  const cover = smooth(female ? 15 : 7, female ? 35 : 26, fatPercent);
  return {
    relief: (0.23 + 0.77 * muscle) * (1 - cover),
    fullness: smooth(female ? 20 : 12, female ? 46 : 40, fatPercent),
  };
}

// Define contours in rest space so that they follow rotation and tape adjustments.
// Cache the two displacement fields to keep touch rotation responsive.
const fields = new WeakMap();
function buildFields(base, female) {
  const relief = new Float32Array(base.length);
  const fullness = new Float32Array(base.length);
  for (let i = 0; i < base.length; i += 3) {
    const x = Math.abs(base[i]),
      side = Math.sign(base[i]);
    const y = base[i + 1],
      z = base[i + 2];
    if (y > (female ? 5200 : 6600) || y < -6900 || x > 3980) continue;
    // Common landmarks at the navel and lower edge of the chest.
    const h = female ? (y - 1490) * 1.22 + 2440 : y;
    const front = smooth(520, 1250, z);
    const back = smooth(120, -450, z);
    const torso = 1 - smooth(1190, 1620, x);
    const belly = bell((h - 2250) / 1250);
    if (x < 1650 && h > 0) {
      const abs =
        bell((x - 285) / 255) *
        (bell((h - 3750) / 221) +
          bell((h - 3190) / 218) +
          0.88 * bell((h - 2650) / 218) +
          0.51 * bell((h - 2010) / 440));
      const oblique =
        bell((x - 735 - 0.16 * (h - 2900)) / 225) * bell((h - 2910) / 900);
      const pec = female
        ? 0
        : bell((x - 720) / 590) *
          (bell((h - 4870) / 520) - 0.42 * bell((h - 4250 - x * 0.055) / 145));
      const spine = bell((x - 275) / 235) * bell((h - 3740) / 1370);
      const lat =
        bell((x - 840 - 0.23 * (h - 4250)) / 415) * bell((h - 4380) / 950);
      relief[i + 2] =
        torso *
        (front * ((female ? 70 : 109) * abs + 51 * oblique + 107 * pec) -
          back * (57 * spine + 84 * lat));
      relief[i] = side * 85 * lat * smooth(600, 1260, x) * torso;
      fullness[i + 2] =
        torso * belly * (front * (female ? 195 : 290) - back * 65);
      fullness[i] = side * torso * smooth(400, 1050, x) * 118 * belly;
    }
    // Deltoid cap, upper arm and calf. Taper away from elbows and ankles.
    const dx = x - (female ? 1760 : 2040),
      dy = y - (female ? 4250 : 5620);
    const cap = bell(dx / 565) * bell(dy / 555);
    const arm = bell((dx + dy * 0.89) / 530) * bell((dy + 850) / 520);
    relief[i] += side * cap * dx * 0.21;
    relief[i + 1] = cap * dy * 0.19;
    relief[i + 2] += cap * (z - 170) * 0.14 + arm * (z - 270) * 0.22;
    const calf = bell((y + 4850) / 820) * bell((x - 1360) / 540);
    relief[i + 2] += calf * (z - 100) * 0.13;
  }
  return { relief, fullness };
}

export function applyComposition(
  vertices,
  base,
  female,
  leanIndex,
  fatPercent,
) {
  if (!fields.has(base)) fields.set(base, buildFields(base, female));
  const field = fields.get(base);
  const { relief, fullness } = composition(female, leanIndex, fatPercent);
  for (let i = 0; i < vertices.length; i++)
    vertices[i] += relief * field.relief[i] + fullness * field.fullness[i];
}

// Split shared edges once, including on triangles crossing the edge of the
// detail region. Original vertex indices stay valid for the tape paths.
const refined = new WeakMap();
export function refineTorso(mesh) {
  if (refined.has(mesh)) return refined.get(mesh);
  const [models, faces, targets] = mesh;
  const buffers = models.map((model) => model.map((values) => values.slice()));
  const base = models[0][0],
    count = base.length / 3;
  const edges = new Map(),
    triangles = [];
  function midpoint(a, b) {
    if (a >= count || b >= count) return -1;
    const key = Math.min(a, b) * count + Math.max(a, b);
    if (edges.has(key)) return edges.get(key);
    const y = (base[3 * a + 1] + base[3 * b + 1]) / 2;
    const x = Math.abs(base[3 * a] + base[3 * b]) / 2;
    if (y < 850 || y > 6200 || x > 2650) return -1;
    const index = buffers[0][0].length / 3;
    for (const model of buffers)
      for (const values of model)
        for (let k = 0; k < 3; k++)
          values.push((values[3 * a + k] + values[3 * b + k]) / 2);
    edges.set(key, index);
    return index;
  }
  function split(a, b, c) {
    const ab = midpoint(a, b),
      bc = midpoint(b, c),
      ca = midpoint(c, a);
    if (ab >= 0 && bc >= 0 && ca >= 0)
      triangles.push(a, ab, ca, ab, b, bc, ca, bc, c, ab, bc, ca);
    else if (ab >= 0) {
      split(a, ab, c);
      split(ab, b, c);
    } else if (bc >= 0) split(b, c, a);
    else if (ca >= 0) split(c, a, b);
    else triangles.push(a, b, c);
  }
  for (let j = 0; j < faces.length; j += 3)
    split(faces[j], faces[j + 1], faces[j + 2]);
  const adjusted = targets.map(([path, step, offsets]) => {
    const byVertex = new Map(offsets.map((row) => [row[0], row]));
    const rows = offsets.slice();
    for (const [key, index] of edges) {
      const a = byVertex.get(Math.floor(key / count)),
        b = byVertex.get(key % count);
      if (a || b)
        rows.push([
          index,
          ...[1, 2, 3].map((k) => ((a?.[k] || 0) + (b?.[k] || 0)) / 2),
        ]);
    }
    return [path, step, rows];
  });
  const result = [buffers, triangles, adjusted];
  refined.set(mesh, result);
  return result;
}
