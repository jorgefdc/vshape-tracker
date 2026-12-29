import Comparison from "./Comparison";
import Overview from "./Overview";
import { Quality } from "./Quality";
import React, { useState, useEffect, useMemo, useRef } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { loadMesh, createRenderer } from "./Shape";
import {
  metrics,
  unit,
  number,
  fmt,
  stamp,
  day,
  maxLoads,
  recordsOf,
  profile,
} from "./trends";
import "./evolution.css";

const diff = (v, u) =>
  (v > 0 ? "+" : "") + number(v) + " " + (u === "%" ? "p.p." : u);
function Chart({ points, u, title }) {
  const [cursor, setCursor] = useState(null);
  const n = points.length;
  if (!n)
    return (
      <p>
        Sem registros neste período. Escolha outro intervalo ou outra opção.
      </p>
    );
  const idx = Math.min(cursor ?? n - 1, n - 1),
    selected = points[idx];
  const values = points.map((p) => p.value),
    min = Math.min(...values),
    max = Math.max(...values);
  const raw = Math.max(0.25, (max - min) / 3),
    base = 10 ** Math.floor(Math.log10(raw)),
    step =
      [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].find((n) => n * base >= raw) * base;
  const lo = Math.max(0, Math.round((min + max) / 2 / step - 2) * step),
    hi = lo + 4 * step;
  const t0 = stamp(points[0].date),
    span = stamp(points[n - 1].date) - t0;
  const coords = points.map((p, i) => [
    n === 1
      ? 185
      : 48 + 270 * (span ? (stamp(p.date) - t0) / span : i / (n - 1)),
    145 - (124 * (p.value - lo)) / (hi - lo),
  ]);
  const [cx, cy] = coords[idx];
  function move(e) {
    const rect = e.currentTarget.getBoundingClientRect(),
      x = ((e.clientX - rect.left) * 340) / rect.width;
    setCursor(
      coords.reduce(
        (a, b, i) => (Math.abs(b[0] - x) <= Math.abs(coords[a][0] - x) ? i : a),
        0,
      ),
    );
  }
  return (
    <>
      <div className="ev-kpi">
        <strong>
          {number(selected.value)} <small>{u}</small>
        </strong>
        {n > 1 && <span>{diff(values.at(-1) - values[0], u)} no período</span>}
      </div>
      <svg
        className="ev-graph"
        viewBox="0 0 340 176"
        role="img"
        aria-label={title + " em " + u + " por data"}
        onPointerDown={move}
        onPointerMove={(e) => {
          if (e.buttons) move(e);
        }}
      >
        <defs>
          <linearGradient id="ev-fill" x1="0" y1="0" x2="0" y2="1">
            <stop stopColor="#bed68c" stopOpacity=".32" />
            <stop offset="100%" stopColor="#bed68c" stopOpacity=".01" />
          </linearGradient>
        </defs>
        {[0, 0.25, 0.5, 0.75, 1].map((t) => (
          <g key={t}>
            <path
              d={"M46 " + (145 - 124 * t) + "h276"}
              stroke="#404839"
              strokeDasharray="3 4"
            />
            <text x="40" y={149 - 124 * t} textAnchor="end">
              {number(lo + (hi - lo) * t)}
            </text>
          </g>
        ))}
        {n > 1 && (
          <>
            <polygon
              points={[[48, 145], ...coords, [318, 145]].join(" ")}
              fill="url(#ev-fill)"
            />
            <polyline
              points={coords.join(" ")}
              stroke="#bed68c"
              strokeWidth="3"
              strokeLinejoin="round"
              fill="none"
            />
          </>
        )}
        <path d={"M" + cx + " 12V146"} stroke="#ddd8bf" strokeDasharray="3 4" />
        {coords.map(([x, y], i) => (
          <circle key={i} cx={x} cy={y} r={n > 40 ? 2 : 3.5} fill="#bed68c" />
        ))}
        <circle
          cx={cx}
          cy={cy}
          r="6"
          stroke="#f6efdf"
          strokeWidth="3"
          fill="#435333"
        />
        <text x="46" y="166">
          {fmt(points[0].date)}
        </text>
        {!!span && (
          <text x="322" y="166" textAnchor="end">
            {fmt(points.at(-1).date)}
          </text>
        )}
      </svg>
      <div className="ev-cursor">
        <button
          className="outline"
          aria-label="Ponto anterior"
          disabled={!idx}
          onClick={() => setCursor(idx - 1)}
        >
          <ChevronLeft size={16} />
        </button>
        <span aria-live="polite">
          {selected.label || fmt(selected.date)}{" "}
          {selected.reps > 0 ? "· " + selected.reps + " reps" : ""}
        </span>
        <button
          className="outline"
          aria-label="Próximo ponto"
          disabled={idx === n - 1}
          onClick={() => setCursor(idx + 1)}
        >
          <ChevronRight size={16} />
        </button>
      </div>
      {n === 1 && (
        <p className="hint">
          Há um registro neste intervalo. Com o próximo, você verá a linha de
          evolução.
        </p>
      )}
      <details>
        <summary>Valores registrados ({n})</summary>
        {[...points].reverse().map((p, i) => (
          <div key={i} className="line">
            <span>{p.label || fmt(p.date)}</span>
            <b>
              {number(p.value)} {u}
              {p.reps ? " × " + p.reps : ""}
            </b>
          </div>
        ))}
      </details>
    </>
  );
}

function Pair({ a, b, fallback }) {
  const left = useRef(),
    right = useRef(),
    [mesh, setMesh] = useState(),
    [angle, turn] = useState(0),
    [limits, warn] = useState([]);
  const x = useMemo(() => profile(a, fallback), [a, fallback]),
    y = useMemo(() => profile(b, fallback), [b, fallback]);
  useEffect(() => {
    let live = true;
    loadMesh()
      .then((m) => {
        if (live) setMesh(m);
      })
      .catch(() => {
        if (live) setMesh(null);
      });
    return () => {
      live = false;
    };
  }, []);
  const draws = useMemo(
    () =>
      mesh && [
        createRenderer(left.current, mesh),
        createRenderer(right.current, mesh),
      ],
    [mesh],
  );
  useEffect(() => {
    if (!draws) return;
    const frame = requestAnimationFrame(() => {
      const maxH = Math.max(x.values[0], y.values[0]);
      warn(
        [x, y].map(
          (p, i) =>
            draws[i](p.female, p.values, p.goals, (angle * Math.PI) / 180, maxH)
              .limited,
        ),
      );
    });
    return () => cancelAnimationFrame(frame);
  }, [draws, x, y, angle]);
  return (
    <>
      {!mesh && (
        <p>
          {mesh === null
            ? "Não foi possível carregar o modelo. Reabra a aba com conexão à internet."
            : "Carregando modelos…"}
        </p>
      )}
      <div className="ev-pair">
        {[x, y].map((p, i) => (
          <div key={i}>
            <canvas
              ref={i ? right : left}
              width="640"
              height="920"
              aria-label={(i ? "Depois " : "Antes ") + (i ? b : a).label}
            />
            <small>{(i ? b : a).label}</small>
          </div>
        ))}
      </div>
      <div className="filters">
        {["Frente", "Perfil", "Costas"].map((label, i) => (
          <button
            key={label}
            className={angle === i * 90 ? "active" : ""}
            onClick={() => turn(i * 90)}
          >
            {label}
          </button>
        ))}
      </div>
      <input
        aria-label="Girar os dois avatares"
        type="range"
        min="0"
        max="360"
        step="5"
        value={angle}
        onChange={(e) => turn(+e.target.value)}
      />
      {[x, y].map((p, i) => (
        <React.Fragment key={i}>
          {p.missing.length > 0 && (
            <p className="hint">
              {i ? "Depois" : "Antes"} · Valores de referência para{" "}
              {p.missing.join(", ").toLowerCase()}.
            </p>
          )}
          {limits[i]?.length > 0 && (
            <p className="hint">
              {i ? "Depois" : "Antes"} · Limite visual do modelo —{" "}
              {limits[i].join(", ")}.
            </p>
          )}
        </React.Fragment>
      ))}
      {(!a.sex || !b.sex) && (
        <p className="hint">
          Registros sem sexo usam o modelo{" "}
          {["F", "female"].includes(fallback) ? "feminino" : "masculino"} do
          perfil.
        </p>
      )}
      <p className="hint">
        Simulação na mesma escala. O avatar estima medidas ausentes e usa a
        média dos lados para braços, coxas e panturrilhas. Cada antebraço é
        ajustado separadamente. O abdômen aparece só nos dados.
      </p>
    </>
  );
}
function Compare({ records, fallback }) {
  const [first, setFirst] = useState(0),
    [last, setLast] = useState(records.length - 1);
  const a = records[first],
    b = records[last];
  const keys = Object.keys(metrics).filter((k) => a.values[k] || b.values[k]);
  function pick(i, start) {
    if (start) {
      setFirst(i);
      if (i >= last) setLast(i + 1);
    } else {
      setLast(i);
      if (i <= first) setFirst(i - 1);
    }
  }
  return (
    <>
      <div className="ev-dates">
        {["Antes", "Depois"].map((t, i) => (
          <label key={t}>
            {t}
            <select
              value={i ? last : first}
              onChange={(e) => pick(+e.target.value, !i)}
            >
              {records.map((r, j) => (
                <option
                  key={j}
                  value={j}
                  disabled={i ? j === 0 : j === records.length - 1}
                >
                  {r.label}
                </option>
              ))}
            </select>
          </label>
        ))}
      </div>
      <Pair a={a} b={b} fallback={fallback} />
      <table>
        <thead>
          <tr>
            <th>Medida</th>
            <th>Antes</th>
            <th>Depois</th>
            <th>Variação</th>
          </tr>
        </thead>
        <tbody>
          {keys.map((k) => {
            const v = a.values[k],
              w = b.values[k];
            return (
              <tr key={k}>
                <td>
                  {metrics[k]} ({unit(k)})
                </td>
                <td>{v ? number(v) : "—"}</td>
                <td>{w ? number(w) : "—"}</td>
                <td>{v && w ? diff(w - v, unit(k)) : "—"}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </>
  );
}
export default function Evolution({ data, allSets, navigate }) {
  const [tab, change] = useState(4),
    [period, filter] = useState(30),
    [exercise, select] = useState(""),
    [metric, choose] = useState("");
  const records = useMemo(
    () => recordsOf(data.bodyMeasurements),
    [data.bodyMeasurements],
  );
  const today = stamp(day(new Date()));
  const within = (d) =>
    !period || (stamp(d) <= today && stamp(d) > today - period * 86400000);
  const history = data.history.filter((h) => within(day(h.date)));
  const sets = history.flatMap((h) =>
    allSets(h).map((s) => ({ ...s, date: day(h.date) })),
  );
  const exercises = [
    ...new Set(sets.filter((s) => s.hasLoad).map((s) => s.exercise)),
  ];
  const chosen = exercises.includes(exercise) ? exercise : exercises[0];
  const loads = maxLoads(sets, chosen);
  const rests = sets
    .map((s) => s.restMeasured)
    .filter((v) => v != null && Number.isFinite(+v) && +v >= 0);
  const stats = [
    ["Treinos", history.length],
    ["Séries", sets.length],
    [
      "Volume",
      Math.round(sets.reduce((t, s) => t + s.kg * s.reps, 0)).toLocaleString(
        "pt-BR",
      ) + " kg×rep",
    ],
    [
      "Descanso médio",
      rests.length
        ? Math.round(rests.reduce((t, v) => t + Number(v), 0) / rests.length) +
          " s"
        : "—",
    ],
  ];
  const range = records.filter((r) => within(r.date));
  const keys = Object.keys(metrics).filter((k) =>
    range.some((r) => r.values[k]),
  );
  const field = keys.includes(metric) ? metric : keys[0];
  const body = range
    .filter((r) => r.values[field])
    .map((r) => ({ date: r.date, label: r.label, value: r.values[field] }));
  const measure = (
    <button className="primary" onClick={() => navigate("avatar")}>
      Registrar medidas
    </button>
  );
  return (
    <div className="evolution">
      <div className="v-head">
        <h1>Dashboard</h1>
        <button className="outline" onClick={() => navigate("history")}>
          Histórico
        </button>
      </div>
      <div className="filters ev-tabs">
        {[4, 0, 1, 2, 3].map((i) => (
          <button
            className={i === tab ? "active" : ""}
            aria-pressed={tab === i}
            onClick={() => change(i)}
            key={i}
          >
            {["Cargas", "Medidas", "Comparar", "Qualidade", "Resumo"][i]}
          </button>
        ))}
      </div>
      {(tab === 4 || tab === 3) && (
        <Comparison {...{ data, allSets, navigate }} />
      )}
      {tab !== 2 && <h2>Histórico por período</h2>}
      {tab !== 2 && (
        <div className="filters ev-range">
          {[
            [7, "7 dias"],
            [30, "30 dias"],
            [90, "90 dias"],
            [180, "6 meses"],
            [365, "1 ano"],
            [0, "Tudo"],
          ].map(([p, t]) => (
            <button
              className={period === p ? "active" : ""}
              key={p}
              onClick={() => filter(p)}
            >
              {t}
            </button>
          ))}
        </div>
      )}
      {tab === 4 && (
        <Overview
          {...{
            data,
            allSets,
            history,
            period,
            stats,
            within,
            navigate,
            change,
            exercises,
            chosen,
            select,
            loads,
          }}
        />
      )}
      {tab === 3 && <Quality {...{ data, history, navigate, within }} />}
      {tab === 0 && (
        <>
          <section className="card">
            <h2>Carga máxima por dia</h2>
            {chosen ? (
              <>
                <select
                  aria-label="Exercício"
                  value={chosen}
                  onChange={(e) => select(e.target.value)}
                >
                  {[...exercises].sort().map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </select>
                <Chart
                  key={chosen + ":" + period}
                  title={chosen}
                  points={loads}
                  u="kg"
                />
                <p className="hint">
                  Maior carga registrada em uma série concluída de cada dia. Em
                  caso de empate, vale a série com mais repetições.
                </p>
                <details>
                  <summary>Todas as séries do exercício</summary>
                  {sets
                    .filter((s) => s.exercise === chosen)
                    .map((s, i) => (
                      <div key={i} className="line">
                        {fmt(s.date)}
                        <b>
                          {s.hasLoad
                            ? number(s.kg) + " kg"
                            : "Sem carga informada"}{" "}
                          · {s.reps || "—"} reps
                        </b>
                      </div>
                    ))}
                </details>
              </>
            ) : (
              <>
                <p>
                  Sem cargas neste período. Amplie o intervalo ou finalize um
                  treino com o peso anotado.
                </p>
                <button className="primary" onClick={() => navigate("train")}>
                  Treinar
                </button>
              </>
            )}
          </section>
          <h2>Resumo do período</h2>
          <div className="stats">
            {stats.map(([t, v]) => (
              <div className="stat" key={t}>
                <small>{t}</small>
                <strong>{v}</strong>
              </div>
            ))}
          </div>
        </>
      )}
      {tab === 1 && (
        <section className="card">
          <h2>Medidas corporais</h2>
          {field ? (
            <>
              <select
                aria-label="Medida"
                value={field}
                onChange={(e) => choose(e.target.value)}
              >
                {keys.map((k) => (
                  <option key={k} value={k}>
                    {metrics[k]} ({unit(k)})
                  </option>
                ))}
              </select>
              <Chart
                key={field + period}
                title={metrics[field]}
                points={body}
                u={unit(field)}
              />
              <p className="hint">
                Somente valores registrados. Campos em branco ficam fora do
                gráfico.
              </p>
            </>
          ) : (
            <p>
              Sem medições neste período. Selecione Tudo ou salve uma medição na
              aba Avatar.
            </p>
          )}
          {measure}
        </section>
      )}
      {tab === 2 && (
        <section className="card">
          <h2>Antes e depois</h2>
          {records.length >= 2 ? (
            <Compare
              records={records}
              fallback={data.shape?.sex || data.bodySex}
            />
          ) : (
            <>
              <p>
                Selecione a data e registre as medidas na aba Avatar.{" "}
                {records.length ? "Falta" : "Faltam"}{" "}
                {records.length ? "uma medição" : "duas medições"} para
                comparar.
              </p>
              {measure}
            </>
          )}
        </section>
      )}
    </div>
  );
}
