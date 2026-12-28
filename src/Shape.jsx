import { applyComposition, refineTorso } from "./composition.js";
import React, { useEffect, useRef, useState, useMemo } from "react";
import {
  Maximize2,
  Minimize2,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  ChevronLeft,
  ChevronRight,
  ArrowLeftRight,
} from "lucide-react";
import { metrics, unit, recordsOf, profile, fmt, day } from "./trends";
import {
  fitUpperBody,
  keys,
  numeric,
  currentProfile,
  delta,
  progress,
  format,
  range,
} from "./avatarProfile";
import "./natural.css";
import "./shape.css";

function Viewer({ record, fallback, title }) {
  const canvas = useRef(),
    drag = useRef(),
    meshRef = useRef(),
    engine = useRef(),
    box = useRef();
  const [ready, setReady] = useState(0),
    [angle, turn] = useState(0),
    [zoom, scale] = useState(1),
    [pan, move] = useState(0),
    [full, expand] = useState(false),
    [warnings, warn] = useState([]);
  const model = useMemo(() => profile(record, fallback), [record, fallback]);
  useEffect(() => {
    let live = true;
    loadMesh()
      .then((mesh) => {
        if (live) {
          meshRef.current = mesh;
          setReady(1);
        }
      })
      .catch(() => {
        if (live) setReady(-1);
      });
    return () => {
      live = false;
      engine.current = null;
    };
  }, []);
  useEffect(() => {
    if (ready !== 1) return;
    const frame = requestAnimationFrame(() => {
      const el = canvas.current;
      const height = full
        ? Math.max(
            920,
            Math.min(
              1700,
              Math.round((el.clientHeight * 640) / el.clientWidth),
            ),
          )
        : 920;
      if (!engine.current || el.height !== height) {
        el.height = height;
        engine.current = createRenderer(el, meshRef.current);
      }
      const result = engine.current(
        model.female,
        model.values,
        model.goals,
        (angle * Math.PI) / 180,
        model.values[0],
        zoom,
        pan,
      );
      warn(result.limited);
    });
    return () => cancelAnimationFrame(frame);
  }, [ready, model, angle, zoom, pan, full]);
  useEffect(() => {
    if (!full) return;
    const old = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const key = (e) => {
      if (e.key === "Escape") expand(false);
    };
    window.addEventListener("keydown", key);
    return () => {
      document.body.style.overflow = old;
      window.removeEventListener("keydown", key);
    };
  }, [full]);
  function resize(next) {
    scale(next);
    move(300 * (next - 1));
  }
  function rotate(e) {
    if (!e.currentTarget.hasPointerCapture(e.pointerId) || !drag.current)
      return;
    const { x, y, a, p } = drag.current;
    turn(Math.round(((a + (e.clientX - x) * 0.85) % 360) + 360) % 360);
    const limit = 460 * (zoom - 1);
    move(
      Math.max(
        -limit,
        Math.min(
          limit,
          p + ((e.clientY - y) * 920) / e.currentTarget.clientHeight,
        ),
      ),
    );
  }
  return (
    <div ref={box} className={"av-view" + (full ? " av-full" : "")}>
      <div className="av-stage">
        <div className="av-badge">{title}</div>
        <button
          className="av-expand"
          aria-label={full ? "Sair da tela cheia" : "Ampliar visualização"}
          onClick={() => expand(!full)}
        >
          {full ? <Minimize2 /> : <Maximize2 />}
        </button>
        <canvas
          id="model"
          aria-label="Avatar 3D. Arraste para girar."
          ref={canvas}
          width="640"
          height="920"
          style={{ touchAction: zoom > 1 ? "none" : "pan-y" }}
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            drag.current = { x: e.clientX, y: e.clientY, a: angle, p: pan };
          }}
          onPointerMove={rotate}
        />
        {ready !== 1 && (
          <p role="status">
            {ready === 0
              ? "Carregando modelo…"
              : "Não foi possível carregar o avatar. Reabra a aba com conexão."}
          </p>
        )}
        <div className="av-tools">
          <button
            aria-label="Aumentar zoom"
            disabled={zoom >= 2.5}
            onClick={() => resize(zoom + 0.5)}
          >
            <ZoomIn />
          </button>
          <button
            aria-label="Diminuir zoom"
            disabled={zoom === 1}
            onClick={() => resize(zoom - 0.5)}
          >
            <ZoomOut />
          </button>
          <button
            aria-label="Restaurar vista"
            onClick={() => {
              resize(1);
              turn(0);
            }}
          >
            <RotateCcw />
          </button>
        </div>
        <div className="av-caption">
          {zoom > 1
            ? "Arraste para girar ou mover na vertical"
            : "Arraste para girar"}{" "}
          · {angle}°
        </div>
      </div>
      <div className="av-nav">
        {["Frente", "Perfil", "Costas"].map((v, i) => (
          <button
            key={v}
            aria-pressed={angle === 90 * i}
            onClick={() => turn(90 * i)}
          >
            {v}
          </button>
        ))}
      </div>
      {warnings.length > 0 && (
        <small>Limite visual do modelo · {warnings.join(" · ")}</small>
      )}
    </div>
  );
}

function Summary({ values }) {
  return (
    <div id="stat" className="av-summary">
      {["height", "weight", "fat"].map((k) => (
        <div key={k}>
          <small>{k === "fat" ? "Gordura" : metrics[k]}</small>
          <strong>{format(values[k], k)}</strong>
        </div>
      ))}
    </div>
  );
}
function Field({ k, value, onChange, placeholder }) {
  const [min, max] = range(k);
  const id =
    {
      armLeft: "m0",
      thighLeft: "m1",
      calfLeft: "m2",
      chest: "m3",
      waist: "m4",
      hips: "m5",
      neck: "m6",
    }[k] || k;
  return (
    <label>
      {metrics[k]} ({unit(k)})
      <input
        id={id}
        type="number"
        step="any"
        min={min}
        max={max}
        inputMode="decimal"
        value={value ?? ""}
        placeholder={placeholder || "—"}
        onChange={(e) => onChange(k, e.target.value)}
      />
      {value && (
        <input
          type="range"
          aria-label={"Ajustar " + metrics[k]}
          min={min}
          max={max}
          step="0.1"
          value={value}
          onChange={(e) => onChange(k, e.target.value)}
        />
      )}
    </label>
  );
}
function Editor({
  goals,
  form,
  change,
  sex,
  setSex,
  date,
  setDate,
  today,
  submit,
  cancel,
  baseline,
}) {
  return (
    <form className="card av-editor" onSubmit={submit}>
      <h2>{goals ? "Definir metas" : "Registrar medidas"}</h2>
      <p className="hint">
        {goals
          ? "Preencha apenas as metas desejadas. Apague o valor para remover uma meta."
          : "Revise os valores antes de salvar. Deixe em branco o que não mediu."}
      </p>
      {!goals && (
        <div className="av-grid">
          <label>
            Data da medição
            <input
              type="date"
              value={date}
              max={today}
              required
              onChange={(e) => setDate(e.target.value)}
            />
          </label>
          <label>
            Modelo
            <select
              id="sex"
              value={sex}
              onChange={(e) => setSex(e.target.value)}
            >
              <option value="M">Masculino</option>
              <option value="F">Feminino</option>
            </select>
          </label>
        </div>
      )}
      {[
        [0, 3, "Perfil"],
        [3, 7, "Tronco"],
        [13, 14, "Ombros"],
        [7, 9, "Braços"],
        [15, 17, "Antebraços"],
        [9, 13, "Pernas"],
        [14, 15, "Abdômen"],
      ].map(([a, b, label]) => (
        <fieldset key={a}>
          <legend>{label}</legend>
          {a === 13 && (
            <p className="hint">
              Passe a fita ao redor da parte mais larga dos dois ombros, com os
              braços relaxados.
            </p>
          )}
          {a === 15 && (
            <p className="hint">
              Meça a parte mais larga de cada antebraço, sem apertar a fita.
            </p>
          )}
          <div className="av-grid">
            {keys.slice(a, b).map((k) => (
              <Field
                key={k}
                k={k}
                value={form[k]}
                placeholder={
                  goals && baseline[k] ? "Atual " + baseline[k] : null
                }
                onChange={change}
              />
            ))}
          </div>
        </fieldset>
      ))}
      <p className="hint">
        O modelo utiliza a média dos lados para braços, coxas e panturrilhas. O
        abdômen aparece apenas nos registros e gráficos.
      </p>
      <div className="av-save">
        <button type="button" className="outline" onClick={cancel}>
          Cancelar
        </button>
        <button className="primary">
          {goals ? "Salvar metas" : "Salvar medição"}
        </button>
      </div>
    </form>
  );
}
function Values({ values, previous }) {
  return (
    <div className="card av-values">
      <div className="av-row">
        <small>Medida</small>
        <small>Valor</small>
        <small>Variação</small>
      </div>
      {keys
        .filter((k) => values[k])
        .map((k) => (
          <div key={k} className="av-row">
            <span>{metrics[k]}</span>
            <b>{format(values[k], k)}</b>
            <span>{delta(values[k], previous?.[k], k)}</span>
          </div>
        ))}
      <p className="hint">
        Variação em relação ao registro anterior. Um traço indica que falta uma
        medida para comparar.
      </p>
    </div>
  );
}
function Goals({ current, targets, records }) {
  return (
    <div className="card av-values">
      <h2>Metas de medidas</h2>
      {keys
        .filter((k) => targets[k])
        .map((k) => {
          const now = current[k],
            target = targets[k],
            first = records.find((r) => r.values[k])?.values[k];
          const pct = progress(first, now, target);
          return (
            <div key={k} className="av-target">
              <div>
                <strong>{metrics[k]}</strong>
                <b>
                  {now === target
                    ? "Meta atingida"
                    : now
                      ? "Até a meta " + delta(target, now, k)
                      : "Sem medida atual"}
                </b>
              </div>
              <div>
                <span>Atual · {format(now, k)}</span>
                <span>Meta · {format(target, k)}</span>
              </div>
              {pct !== null && (
                <>
                  <progress value={pct} max="100" />
                  <small>
                    {pct}% do caminho desde {format(first, k)}
                  </small>
                </>
              )}
            </div>
          );
        })}
      <p className="hint">
        A barra parte da primeira medição disponível de cada região. A diferença
        indica quanto aumentar ou reduzir. A simulação não prevê resultados.
      </p>
    </div>
  );
}
function initialProfile(data, records) {
  let legacy;
  try {
    legacy = JSON.parse(localStorage.getItem("personal-gorila-avatar-v05"));
  } catch {}
  return currentProfile(data, records, legacy);
}
export default function Shape({ data, update }) {
  const records = useMemo(
    () => recordsOf(data.bodyMeasurements),
    [data.bodyMeasurements],
  );
  const current = useMemo(
    () => initialProfile(data, records),
    [data.shape, records],
  );
  const targets = useMemo(
    () => numeric(data.measurementGoals),
    [data.measurementGoals],
  );
  const today = day(new Date());
  const [tab, setTab] = useState(0),
    [date, setDate] = useState(today),
    [index, setIndex] = useState(null),
    [edit, setEdit] = useState(false),
    [form, setForm] = useState({}),
    [sex, setSex] = useState(current.sex),
    [notice, setNotice] = useState(""),
    [showBase, base] = useState(false);
  const at = index ?? records.length - 1,
    selected = records[at],
    goals = tab === 2;
  const values = edit ? numeric(form) : goals ? targets : current.values;
  const shown = useMemo(() => {
    if (showBase) return current;
    if (tab === 1 && selected) return selected;
    if (!edit && !goals) return current;
    const draft = edit ? numeric(form) : targets;
    return {
      sex: goals ? current.sex : sex,
      values: goals ? { ...current.values, ...draft } : draft,
    };
  }, [current, targets, tab, selected, goals, sex, form, edit, showBase]);
  function switchTo(t) {
    setTab(t);
    setEdit(false);
    base(false);
    setNotice("");
    window.scrollTo(0, 0);
  }
  function begin() {
    setForm(goals ? targets : current.values);
    setSex(current.sex);
    setDate(today);
    setNotice("");
    setEdit(true);
    base(false);
    window.scrollTo(0, 0);
  }
  function submit(e) {
    e.preventDefault();
    if (goals) {
      update((d) => {
        d.measurementGoals = { ...values };
      });
      setNotice("Metas salvas. Suas medições continuam iguais.");
    } else {
      if (!Object.keys(values).length) {
        setNotice("Preencha ao menos uma medida.");
        return;
      }
      const record = { id: "shape-" + Date.now(), date, sex, values };
      const older =
        date < (records.at(-1)?.date || (data.shape ? today : date));
      update((d) => {
        d.bodyMeasurements.push(record);
        if (!older) d.shape = { sex, values };
        else if (!d.shape) d.shape = current;
      });
      setIndex(null);
      setNotice(
        older
          ? "Medição de " +
              fmt(date) +
              " incluída no histórico. O perfil atual foi mantido."
          : "Medição de " + fmt(date) + " registrada.",
      );
    }
    setEdit(false);
    base(false);
    window.scrollTo(0, 0);
  }
  const hasGoals = Object.keys(targets).length > 0;
  const hasData = Object.keys(current.values).length > 0;
  const same =
    records.at(-1) &&
    keys.every((k) => current.values[k] === records.at(-1).values[k]);
  return (
    <div className="av-hub">
      <div className="av-tabs">
        {["Medidas atuais", "Histórico", "Metas"].map((t, i) => (
          <button
            key={i}
            disabled={edit}
            aria-pressed={tab === i}
            onClick={() => switchTo(i)}
          >
            {t}
          </button>
        ))}
      </div>
      {notice && (
        <p className="av-note" role="status">
          {notice}
        </p>
      )}
      {tab === 1 && selected && (
        <div className="av-date">
          <button
            aria-label="Medição anterior"
            disabled={!at}
            onClick={() => setIndex(at - 1)}
          >
            <ChevronLeft />
          </button>
          <select
            aria-label="Data do histórico"
            value={at}
            onChange={(e) => setIndex(+e.target.value)}
          >
            {records
              .map((r, i) => (
                <option key={i} value={i}>
                  {r.label}
                </option>
              ))
              .reverse()}
          </select>
          <button
            aria-label="Medição seguinte"
            disabled={at === records.length - 1}
            onClick={() => setIndex(at + 1)}
          >
            <ChevronRight />
          </button>
        </div>
      )}
      {tab === 1 && !selected ? (
        <div className="card">
          <h2>Histórico de medidas</h2>
          <p>Salve uma medição para acompanhar as mudanças do seu corpo.</p>
          <button className="primary" onClick={() => switchTo(0)}>
            Ver medidas atuais
          </button>
        </div>
      ) : (
        <div className={"av-layout" + (edit ? " av-editing" : "")}>
          <div className="av-left">
            <Viewer
              record={shown}
              fallback={current.sex}
              title={
                showBase
                  ? "Atual"
                  : goals && (hasGoals || edit)
                    ? "Simulação da meta"
                    : tab === 1
                      ? selected.label
                      : edit
                        ? "Prévia"
                        : hasData
                          ? "Atual"
                          : "Referência"
              }
            />
            {goals && (hasGoals || edit) && (
              <button className="av-switch" onClick={() => base(!showBase)}>
                <ArrowLeftRight size={16} />
                {showBase ? "Ver meta" : "Ver medidas atuais"}
              </button>
            )}
          </div>
          <div className="av-right">
            {!edit && <Summary values={shown.values} />}
            {edit ? (
              <Editor
                {...{ goals, form, sex, setSex, today, date, setDate, submit }}
                change={(key, value) => {
                  setForm({ ...form, [key]: value });
                  setNotice("");
                  base(false);
                }}
                cancel={() => switchTo(tab)}
                baseline={current.values}
              />
            ) : tab === 0 ? (
              <>
                <button className="primary full" onClick={begin}>
                  {hasData ? "Atualizar medidas" : "Registrar medidas"}
                </button>
                {hasData ? (
                  <>
                    <p className="hint">
                      {same
                        ? "Última medição · " + records.at(-1).label
                        : "Perfil atual · Salve uma medição para registrar estes valores."}
                    </p>
                    <Values
                      values={current.values}
                      previous={records.at(same ? -2 : -1)?.values}
                    />
                  </>
                ) : (
                  <p>
                    O modelo usa proporções de referência até você registrar as
                    medidas.
                  </p>
                )}
              </>
            ) : goals ? (
              <>
                <button className="primary full" onClick={begin}>
                  {hasGoals ? "Editar metas" : "Definir metas"}
                </button>
                {hasGoals ? (
                  <Goals
                    current={current.values}
                    targets={targets}
                    records={records}
                  />
                ) : (
                  <p>
                    Escolha os valores que deseja alcançar. A prévia mantém as
                    demais medidas do perfil.
                  </p>
                )}
              </>
            ) : (
              <>
                <Values
                  values={selected.values}
                  previous={records[at - 1]?.values}
                />
                <p className="hint">
                  Para ver duas datas lado a lado, abra Evolução → Comparar.
                </p>
              </>
            )}
            <details className="av-about">
              <summary>Como interpretar o avatar</summary>
              <p>
                A definição muscular é ilustrativa e varia com a massa magra
                estimada e o percentual de gordura informado. A distribuição de
                gordura varia de pessoa para pessoa. As medidas ausentes usam
                referências do modelo. Ombros e antebraços têm ajustes locais
                limitados. As medidas da fita não separam gordura e músculo. O
                modelo não prevê resultados. Malha{" "}
                <a href="https://github.com/makehumancommunity/makehuman/tree/master/makehuman/data">
                  MakeHuman (CC0)
                </a>
                .
              </p>
            </details>
          </div>
        </div>
      )}
    </div>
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
];
let sharedMesh;
export function loadMesh() {
  return (sharedMesh ??= fetchMesh().catch((error) => {
    sharedMesh = undefined;
    throw error;
  }));
}
async function fetchMesh() {
  const res = await fetch("/shape.bin");
  if (!res.ok) throw Error();
  const mesh = await new Response(
    res.body.pipeThrough(new DecompressionStream("gzip")),
  ).json();
  return mesh;
}
export function createRenderer(canvas, mesh) {
  const [models, faces, targets] = refineTorso(mesh);
  const clamp = (x, l, h) => Math.min(h, Math.max(l, x));
  const ctx = canvas.getContext("2d"),
    W = canvas.width,
    H = canvas.height,
    buf = ctx.createImageData(W, H),
    depth = new Float32Array(W * H);
  const v = new Float32Array(models[0][0].length),
    normal = new Float32Array(models[0][0].length),
    smoothNormal = new Float32Array(models[0][0].length),
    light = new Float32Array(models[0][0].length);
  return function render(
    female,
    [ht, wt, bf],
    goals,
    angle,
    maxHeight = ht,
    zoom = 1,
    pan = 0,
  ) {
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
    applyComposition(v, base, female, lean, bf);
    let unit = ht / (high - low),
      scale = unit * Math.min(4.35, 854 / maxHeight) * zoom,
      floor = H / 2 + ((high - low) * scale) / 2 + pan;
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
    fitUpperBody(v, base, female, goals, unit);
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
      v[i + 1] = floor - scale * (y - low);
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
    // Blend adjacent face normals to soften the transitions between facets.
    smoothNormal.fill(0);
    for (let j = 0; j < faces.length; j += 3) {
      const a = faces[j] * 3,
        b = faces[j + 1] * 3,
        d = faces[j + 2] * 3;
      for (let k = 0; k < 3; k++) {
        const sum = normal[a + k] + normal[b + k] + normal[d + k];
        smoothNormal[a + k] += sum;
        smoothNormal[b + k] += sum;
        smoothNormal[d + k] += sum;
      }
    }
    for (let i = 0; i < v.length; i += 3) {
      const factor = 0.045;
      let x = normal[i] + factor * smoothNormal[i],
        y = normal[i + 1] + factor * smoothNormal[i + 1],
        z = normal[i + 2] + factor * smoothNormal[i + 2],
        l = Math.hypot(x, y, z) || 1;
      light[i] =
        0.29 +
        0.68 * Math.max(0, (-0.48 * x - 0.76 * y + 0.44 * z) / l) +
        0.37 * Math.max(0, (0.96 * x - 0.28 * y) / l) ** 3 +
        0.14 * Math.max(0, (-0.27 * x - 0.35 * y + 0.899 * z) / l) ** 18;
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
          if (r < -1e-6 || t < -1e-6 || h < -1e-6) continue;
          let p = Y * W + X,
            z = h * v[a + 2] + r * v[b + 2] + t * v[d + 2];
          if (z <= depth[p]) continue;
          depth[p] = z;
          let L = h * light[a] + r * light[b] + t * light[d],
            level = (floor - Y) / (scale * (high - low)),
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
          buf.data[p * 4] = L * (belt ? 170 : shorts ? 57 : 220);
          buf.data[p * 4 + 1] = L * (belt ? 218 : shorts ? 71 : 224);
          buf.data[p * 4 + 2] = L * (belt ? 120 : shorts ? 51 : 206);
          buf.data[p * 4 + 3] = 255;
        }
    }
    ctx.putImageData(buf, 0, 0);
    return { approx, limited };
  };
}
