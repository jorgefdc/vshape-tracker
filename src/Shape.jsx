import React, { useEffect, useRef, useState } from "react";
import SkeletonAvatar from "./components/SkeletonAvatar";
import "./natural.css";
function previous(data) {
  if (data.shape) return data.shape;
  try {
    let saved = JSON.parse(localStorage.getItem("personal-gorila-avatar-v05"));
    let a = saved?.values || data.bodyMeasurements?.at(-1)?.values;
    if (!a) return null;
    const mean = (k) =>
      a[k + "Left"] && a[k + "Right"]
        ? (Number(a[k + "Left"]) + Number(a[k + "Right"])) / 2
        : "";
    return {
      sex: saved?.sex === "female" ? "F" : "M",
      height: a.height,
      m0: mean("arm"),
      m1: mean("thigh"),
      m2: mean("calf"),
      m3: a.chest,
      m4: a.waist,
      m5: a.hips,
    };
  } catch {
    return null;
  }
}
export default function Shape({ data, update }) {
  const root = useRef(null),
    [legacy, setLegacy] = useState(false);
  const [status, setStatus] = useState("Carregando avatar…");
  const [date, setDate] = useState(new Date().toLocaleDateString("sv-SE"));
  useEffect(() => {
    let disposed = false,
      cleanup;
    async function start() {
      try {
        const mesh = await loadMesh();
        if (disposed) return;
        root.current.innerHTML = `<section id="bodyPanel"><h2>Perfil do atleta</h2>
<div id="shape"><figure><canvas id="model" width="640" height="920" aria-label="Modelo corporal tridimensional com medidas ajustáveis"></canvas><div style="color:white;text-align:center;font-size:14px" id="stat"></div><nav><button type="button" data-angle="0">Frente</button><button type="button" data-angle="90">Perfil</button><button type="button" data-angle="180">Costas</button></nav></figure>
<div><label>Avatar<select style="width:155px" id="sex"><option value="M">Masculino</option><option value="F">Feminino</option></select></label>
<label>Altura (cm)<input type="number" id="height" min="120" max="230" step="any"></label>
<label>Peso (kg)<input type="number" id="weight" min="25" max="300" step="any"></label>
<label>Gordura corporal (%)<input type="number" id="fat" min="1" max="75" step="any"></label>
<h3>Circunferências</h3><p>Os números em cinza são referências ou estimativas. Preencha o que mediu ou use os controles. Apague um valor para voltar à estimativa.</p>
<div id="sizes"></div>
<label><input type="checkbox" id="before"> Mostrar modelo de referência</label><button type="button" id="restore">Usar circunferências estimadas</button><p id="warning" style="color:#ffbc85"></p><p><output id="savedShape"></output></p></div></div>
<details><summary>Como interpretar o avatar</summary>Arraste para girar. A altura define a escala do corpo. O peso e o percentual de gordura orientam a distribuição aproximada de volume e relevo muscular. As circunferências preenchidas têm prioridade e valem para os dois lados. O modelo limita alterações extremas para evitar distorções. A fita métrica não distingue músculo de gordura. O avatar não prevê ganhos nem indica um limite natural. Malha e ajustes anatômicos de <a href="https://github.com/makehumancommunity/makehuman/tree/master/makehuman/data">MakeHuman (CC0)</a>.</details></section>
`;
        cleanup = mount(root.current, mesh, previous(data), (shape) =>
          update((d) => {
            d.shape = shape;
          }),
        );
        setStatus("");
      } catch {
        if (!disposed)
          setStatus(
            "Não foi possível abrir o modelo. Recarregue ou use o avatar anterior.",
          );
      }
    }
    start();
    return () => {
      disposed = true;
      cleanup?.();
    };
  }, []);
  function save() {
    const inputs = [...root.current.querySelectorAll("input[type=number]")];
    if (
      !date ||
      !inputs.some((i) => i.value) ||
      inputs.some((i) => !i.reportValidity())
    )
      return setStatus(
        "Confira a data e informe pelo menos uma medida válida.",
      );
    const values = {};
    inputs.forEach((input, i) => {
      if (!input.value) return;
      let k = [
        "height",
        "weight",
        "fat",
        "arm",
        "thigh",
        "calf",
        "chest",
        "waist",
        "hips",
        "neck",
      ][i];
      if (["arm", "thigh", "calf"].includes(k))
        values[k + "Left"] = values[k + "Right"] = Number(input.value);
      else values[k] = Number(input.value);
    });
    update((d) => {
      d.bodyMeasurements.push({
        id: "shape-" + Date.now(),
        date,
        values,
        sex: root.current.querySelector("#sex").value,
      });
    });
    setStatus("Medição registrada.");
  }
  return (
    <>
      <section className="card natural">
        <div ref={root} />
        <p>{status}</p>
        <label>
          Data da medição
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
          />
        </label>
        <button className="primary" onClick={save}>
          Registrar medidas
        </button>
        <details>
          <summary>Medições ({data.bodyMeasurements.length})</summary>
          {data.bodyMeasurements
            .slice()
            .reverse()
            .map((r, i) => (
              <p key={i}>
                {r.date} ·{" "}
                {Object.entries(r.values || {})
                  .map(
                    ([k, v]) =>
                      (({
                        armLeft: "Braço E",
                        armRight: "Braço D",
                        calfLeft: "Panturrilha E",
                        calfRight: "Panturrilha D",
                        thighLeft: "Coxa E",
                        thighRight: "Coxa D",
                        waist: "Cintura",
                        hips: "Quadril",
                        chest: "Tórax",
                        fat: "Gordura %",
                        weight: "Peso",
                        height: "Altura",
                        neck: "Pescoço",
                        shoulders: "Ombros",
                      })[k] || k) +
                      " " +
                      v,
                  )
                  .join(" · ")}
              </p>
            ))}
        </details>
      </section>
      <button className="outline" onClick={() => setLegacy(!legacy)}>
        Avatar anterior e medidas por lado
      </button>
      {legacy && (
        <SkeletonAvatar
          records={data.bodyMeasurements.filter(
            (r) => !r.id?.startsWith("shape-"),
          )}
          onSave={(record) =>
            update((d) => {
              d.bodyMeasurements.push(record);
            })
          }
        />
      )}
    </>
  );
}
const labels = [
    "Braço",
    "Coxa",
    "Panturrilha",
    "Tórax / busto",
    "Cintura",
    "Quadril",
    "Pescoço",
  ],
  mins = [15, 30, 20, 55, 45, 60, 20],
  maxs = [65, 100, 70, 170, 180, 180, 65];
export async function loadMesh() {
  const res = await fetch("/shape.bin");
  if (!res.ok) throw Error();
  const mesh = await new Response(
    res.body.pipeThrough(new DecompressionStream("gzip")),
  ).json();
  return mesh;
}
function mount(root, mesh, stored, onChange) {
  const canvas = root.querySelector("#model"),
    draw = createRenderer(canvas, mesh);
  let angle = 0,
    frame = 0;
  const by = (id) => root.querySelector("#" + id),
    key = "natural-shape-body-v3",
    ids = ["sex", "height", "weight", "fat", ...labels.map((_, i) => "m" + i)];

  function refresh() {
    if (!frame) frame = requestAnimationFrame(render);
  }
  labels.forEach((name, i) => {
    let attr = ' min="' + mins[i] + '" max="' + maxs[i] + '" step="0.1"';
    by("sizes").insertAdjacentHTML(
      "beforeend",
      "<label>" +
        name +
        ' (cm)<input type="number" id="m' +
        i +
        '"' +
        attr +
        '></label><input type="range" aria-label="' +
        name +
        '" id="r' +
        i +
        '"' +
        attr +
        ">",
    );
    by("r" + i).oninput = (e) => {
      by("m" + i).value = e.target.value;
      update();
    };
  });

  if (stored) for (let id of ids) by(id).value = stored[id] ?? "";
  function update(save = true) {
    by("before").checked = false;
    let bad = ids.find((id) => !by(id).validity.valid);
    if (bad) {
      by("savedShape").textContent =
        "Confira o campo destacado antes de continuar.";
      return;
    }
    if (save)
      try {
        onChange(Object.fromEntries(ids.map((id) => [id, by(id).value])));
        by("savedShape").textContent = "Perfil corporal salvo neste navegador.";
      } catch {
        by("savedShape").textContent = "Medidas disponíveis só nesta sessão.";
      }
    refresh();
  }
  for (let id of ids) by(id).addEventListener("input", update);
  by("restore").onclick = () => {
    for (let i = 0; i < 7; i++) by("m" + i).value = "";
    update();
  };
  by("before").onchange = refresh;
  root.querySelectorAll("[data-angle]").forEach(
    (b) =>
      (b.onclick = () => {
        angle = (b.dataset.angle * Math.PI) / 180;
        refresh();
      }),
  );
  let last;
  canvas.onpointerdown = (e) => {
    canvas.setPointerCapture(e.pointerId);
    last = e.clientX;
  };
  canvas.onpointermove = (e) => {
    if (canvas.hasPointerCapture(e.pointerId)) {
      angle += (e.clientX - last) * 0.016;
      last = e.clientX;
      refresh();
    }
  };
  function render() {
    frame = 0;
    const female = by("sex").value === "F",
      reference = by("before").checked;
    const ref = female ? [165, 61, 25] : [175, 75, 16];
    const values = ["height", "weight", "fat"].map((id, i) => {
      by(id).placeholder = ref[i];
      return reference || !by(id).validity.valid
        ? ref[i]
        : +by(id).value || ref[i];
    });
    const goals = labels.map((_, i) => {
      let input = by("m" + i);
      return !reference && input.validity.valid ? +input.value : 0;
    });
    const { approx, limited } = draw(female, values, goals, angle);
    if (!reference)
      approx.forEach((value, i) => {
        let input = by("m" + i);
        input.placeholder = value.toFixed(1);
        by("r" + i).value = input.value || value;
      });
    const [ht, wt, bf] = values;
    by("stat").textContent =
      (reference ? "Referência · " : "") +
      ht +
      " cm · " +
      wt +
      " kg · " +
      bf +
      "% de gordura";
    by("warning").textContent = limited.length
      ? "Limite visual da malha — " + limited.join(", ")
      : "";
  }
  update(false);
  return () => cancelAnimationFrame(frame);
}

export function createRenderer(canvas, [models, faces, targets]) {
  const clamp = (x, l, h) => Math.min(h, Math.max(l, x));
  const ctx = canvas.getContext("2d"),
    W = canvas.width,
    H = canvas.height,
    buf = ctx.createImageData(W, H),
    depth = new Float32Array(W * H);
  const v = new Float32Array(models[0][0].length),
    normal = new Float32Array(models[0][0].length),
    light = new Float32Array(models[0][0].length);
  return function render(female, [ht, wt, bf], goals, angle, maxHeight = ht) {
    normal.fill(0);
    depth.fill(-Infinity);
    buf.data.fill(0);
    const [base, muscle, bulk] = models[+female];
    let index = wt / (ht / 100) ** 2,
      lean = index * (1 - bf / 100),
      fat = (index * bf) / 100;
    let strength = clamp((lean - (female ? 14 : 17)) / 6, -0.35, 1.2),
      volume = clamp((fat - (female ? 5 : 3)) / 10, -0.28, 1.2);
    let low = Infinity,
      high = -Infinity;
    for (let j = 0; j < v.length; j++) {
      v[j] = base[j] + strength * muscle[j] + volume * bulk[j];
      if (j % 3 === 1) {
        low = Math.min(low, v[j]);
        high = Math.max(high, v[j]);
      }
    }
    let unit = ht / (high - low),
      scale = unit * Math.min(4.35, 854 / maxHeight);
    function measure(path) {
      let sum = 0;
      for (let k = 1; k < path.length; k++) {
        let a = 3 * path[k],
          b = 3 * path[k - 1];
        sum += Math.hypot(
          v[a] - v[b],
          v[a + 1] - v[b + 1],
          v[a + 2] - v[b + 2],
        );
      }
      return sum * unit;
    }
    let amounts = goals.map(() => 0),
      limited = [];
    for (let pass = 0; pass < 4; pass++)
      targets.forEach(([path, step, offsets], i) => {
        const goal = goals[i];
        if (!goal) return;
        let amount = clamp(
          amounts[i] + (goal - measure(path)) / (step * 100 * unit),
          -1.15,
          [2.45, 2.5, 1.85, 1.6, 2.15, 1.55, 1.65][i],
        );
        let t = amount - amounts[i];
        amounts[i] = amount;
        for (let [j, x, y, z] of offsets) {
          v[j * 3] += x * t;
          v[j * 3 + 1] += y * t;
          v[j * 3 + 2] += z * t;
        }
      });
    const approx = targets.map(([path], i) => {
      const value = measure(path);
      if (goals[i] && Math.abs(value - goals[i]) > 1)
        limited.push(labels[i] + " ≈ " + value.toFixed(1) + " cm");
      return value;
    });
    let s = Math.sin(angle),
      c = Math.cos(angle);
    for (let i = 0; i < v.length; i += 3) {
      let x = v[i],
        y = v[i + 1],
        z = v[i + 2] - 450;
      v[i] = W / 2 + scale * (x * c + z * s);
      v[i + 1] = 888 - scale * (y - low);
      v[i + 2] = scale * (z * c - x * s);
    }
    for (let j = 0; j < faces.length; j += 3) {
      let a = 3 * faces[j],
        b = 3 * faces[j + 1],
        d = 3 * faces[j + 2];
      let x = v[b] - v[a],
        y = v[b + 1] - v[a + 1],
        z = v[b + 2] - v[a + 2],
        X = v[d] - v[a],
        Y = v[d + 1] - v[a + 1],
        Z = v[d + 2] - v[a + 2];
      for (let k of [a, b, d]) {
        normal[k] += z * Y - y * Z;
        normal[k + 1] += x * Z - z * X;
        normal[k + 2] += y * X - x * Y;
      }
    }
    for (let i = 0; i < v.length; i += 3) {
      let x = normal[i],
        y = normal[i + 1],
        z = normal[i + 2],
        l = Math.hypot(x, y, z) || 1;
      light[i] =
        0.33 +
        0.63 * Math.max(0, (-0.48 * x - 0.63 * y + 0.61 * z) / l) +
        0.25 * Math.max(0, x / l) ** 3 +
        0.23 * Math.max(0, (-0.27 * x - 0.35 * y + 0.899 * z) / l) ** 18;
    }
    for (let j = 0; j < faces.length; j += 3) {
      let a = 3 * faces[j],
        b = 3 * faces[j + 1],
        d = 3 * faces[j + 2],
        x = v[a],
        y = v[a + 1],
        u = v[b] - x,
        w = v[b + 1] - y,
        U = v[d] - x,
        V = v[d + 1] - y,
        det = u * V - w * U;
      if (Math.abs(det) < 0.0001) continue;
      let minX = Math.max(0, Math.ceil(Math.min(x, x + u, x + U))),
        maxX = Math.min(W - 1, Math.max(x, x + u, x + U)),
        maxY = Math.min(H - 1, Math.max(y, y + w, y + V));
      for (
        let Y = Math.max(0, Math.ceil(Math.min(y, y + w, y + V)));
        Y <= maxY;
        Y++
      )
        for (let X = minX; X <= maxX; X++) {
          let r = ((X - x) * V - (Y - y) * U) / det,
            t = (u * (Y - y) - w * (X - x)) / det,
            h = 1 - r - t;
          if (r < 0 || t < 0 || h < 0) continue;
          let p = Y * W + X,
            z = h * v[a + 2] + r * v[b + 2] + t * v[d + 2];
          if (z <= depth[p]) continue;
          depth[p] = z;
          let L = h * light[a] + r * light[b] + t * light[d],
            level = (888 - Y) / (scale * (high - low)),
            bodyX = Math.abs(h * base[a] + r * base[b] + t * base[d]),
            top =
              female &&
              level > 0.65 &&
              level < 0.84 &&
              bodyX < 1580 &&
              (level < 0.773 || Math.abs(bodyX - 990) < 245),
            shorts =
              top ||
              (level > (female ? 0.335 : 0.385) &&
                level < (female ? 0.565 : 0.58) &&
                bodyX < 3100),
            belt =
              shorts &&
              (top ? level < 0.662 : level > (female ? 0.553 : 0.568));
          buf.data[p * 4] = L * (belt ? 170 : shorts ? 43 : 206);
          buf.data[p * 4 + 1] = L * (belt ? 218 : shorts ? 85 : 222);
          buf.data[p * 4 + 2] = L * (belt ? 120 : shorts ? 89 : 215);
          buf.data[p * 4 + 3] = 255;
        }
    }
    ctx.putImageData(buf, 0, 0);
    return { approx, limited };
  };
}
