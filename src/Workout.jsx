import { ExerciseTip } from "./Coach";
import { progression, warning } from "./coach";
import { day as dateKey } from "./trends";
import CancelWorkout from "./CancelWorkout";
import TrainingTools from "./TrainingTools";
import { groups } from "./choices";
import React, { useState } from "react";
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  List,
  Plus,
  Check,
  Timer,
  ChevronDown,
  ArrowRight,
  Copy,
  Play,
  SkipForward,
} from "lucide-react";
import { activePlan, nextSheet } from "./sheetPlan";
import { days, routine } from "./natural";
const duration = (s) =>
  Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0");
export default function Workout({
  data,
  day,
  setDay,
  active,
  available,
  sess,
  sessionExercises: list,
  editSet,
  startSet,
  finish,
  startRoutine,
  allSets,
  cancel,
  setRunning,
  openQuickAdd,
  setQuickAdd,
  update,
  plan,
}) {
  const [fold, setFold] = useState({}),
    [auto, setAuto] = useState(() => localStorage.getItem("ns-rest") === "on");
  const done = Object.values(sess.sets).filter((v) => v.done).length;
  const total = list.reduce((s, e) => s + Number(e[3]), 0);
  const percent = Math.round((100 * done) / total) || 0;
  const natural = activePlan(data),
    live = data.sessions.Natural;
  const future = natural?.future || [];
  const next = future.findIndex((d, i) => d && natural.week[i] === true);
  const focused = !!sess.focus;
  const current = Math.max(0, Math.min(sess.position || 0, list.length - 1));
  function focus(value, position = current) {
    update((d) => {
      const session = (d.sessions[day] ??= {
        started: new Date().toISOString(),
        sets: {},
        notes: {},
      });
      session.focus = value;
      session.position = position;
    });
    window.scrollTo(0, 0);
  }
  function select(k) {
    setDay(k);
    setRunning(null);
    setFold({});
    window.scrollTo(0, 0);
  }
  function start() {
    if (!live && next >= 0)
      update((d) => {
        const planned = future[next];
        d.sessions.Natural = {
          started: new Date().toISOString(),
          notes: {},
          sets: {},
          focus: true,
          planned,
          slot: next,
          ex: routine(planned).ex,
        };
      });
    if (live)
      update((d) => {
        d.sessions.Natural.focus = true;
      });
    select("Natural");
  }
  const nextLabel = live
    ? "Retomar · " + live.planned.title
    : next >= 0
      ? days[next] + " · " + future[next].title
      : null;
  const cancelButton = data.sessions[day] && (
    <CancelWorkout
      name={active.name}
      session={sess}
      onDiscard={() => {
        setFold({});
        cancel();
      }}
    />
  );
  const rest = (s) => setRunning({ day, until: Date.now() + s * 1000 });
  return (
    <>
      {focused ? (
        <div className="ft-head">
          <div>
            <span>
              Exercício {current + 1} de {list.length}
            </span>
            <button className="outline" onClick={() => focus(false)}>
              <List size={16} />
              Ver lista
            </button>
          </div>
          <select
            aria-label="Exercício atual"
            value={current}
            onChange={(e) => focus(true, +e.target.value)}
          >
            {list.map((ex, i) => (
              <option value={i} key={i}>
                {i + 1} · {ex[0]}{" "}
                {Array.from(
                  { length: ex[3] },
                  (_, j) => sess.sets[i + "-" + j]?.done,
                ).every(Boolean)
                  ? "✓"
                  : ""}
              </option>
            ))}
          </select>
          <div>
            <progress max={total} value={done} />
            <small>
              {done} / {total} séries
            </small>
          </div>
        </div>
      ) : (
        <>
          <div className="ns-title">
            <h1>Treinar</h1>
            <button className="outline" onClick={plan}>
              <CalendarDays size={16} /> Minha semana
            </button>
          </div>
          {nextLabel && day !== "Natural" && (
            <button className="ns-next" onClick={start}>
              <Play size={15} />
              <span>{nextLabel}</span>
              <ArrowRight size={17} />
            </button>
          )}
          <select
            className="ns-picker"
            aria-label="Escolher treino"
            value={day}
            onChange={(e) => select(e.target.value)}
          >
            {live && (
              <option value="Natural">
                Plano semanal · {live.planned.title}
              </option>
            )}
            {groups.map(([label, keys]) => (
              <optgroup key={label} label={label}>
                {[...keys].map((k) => (
                  <option key={k} value={k}>
                    {k} · {available[k].name}
                    {data.sessions[k] ? " (em andamento)" : ""}
                  </option>
                ))}
              </optgroup>
            ))}
            {Object.keys(data.customRoutines).some((k) =>
              k.startsWith("custom_"),
            ) && (
              <optgroup label="Personalizados">
                {Object.entries(available)
                  .filter(([k]) => k.startsWith("custom_"))
                  .map(([k, r]) => (
                    <option key={k} value={k}>
                      {r.name}
                    </option>
                  ))}
              </optgroup>
            )}
          </select>
          <section className="ns-hero">
            <svg
              className="ns-lines"
              viewBox="0 0 220 240"
              preserveAspectRatio="none"
              aria-hidden="true"
            >
              {Array.from({ length: 28 }, (_, i) => (
                <path
                  key={i}
                  d={
                    "M " +
                    (15 + i * 7) +
                    " -10 Q " +
                    (90 + i * 8) +
                    " 90 " +
                    (37 + i * 8) +
                    " 150 T " +
                    (70 + i * 8) +
                    " 260"
                  }
                />
              ))}
            </svg>
            <div>
              <small>
                {day === "Natural" ? days[live.slot] : "Hipertrofia natural"}
              </small>
              <h2>{active.name}</h2>
            </div>
            <div className="ns-ring" style={{ "--amount": percent + "%" }}>
              <strong>{percent}%</strong>
            </div>
            <div className="ns-meta">
              <span>{list.length} exercícios</span>
              <span>
                {done} de {total} séries
              </span>
            </div>
          </section>
          <button
            className="primary full ft-start"
            onClick={() =>
              data.sessions[day] ? focus(true) : startRoutine(day)
            }
          >
            <Play size={17} />
            {data.sessions[day]
              ? "Retomar treino"
              : nextSheet(data, day) >= 0
                ? "Iniciar treino do plano"
                : "Iniciar treino"}
          </button>
          {cancelButton}
        </>
      )}
      <div className="ns-actions">
        <label>
          <input
            type="checkbox"
            checked={auto}
            onChange={(e) => {
              setAuto(e.target.checked);
              localStorage.setItem("ns-rest", e.target.checked ? "on" : "off");
            }}
          />
          Descanso automático
        </label>
        <button className="outline" onClick={openQuickAdd}>
          <Plus size={16} /> Exercício
        </button>
      </div>
      {!done && !focused && (
        <p className="hint">
          {active.focus} · Aqueça por 5–8 min antes de começar.
        </p>
      )}
      {focused && <TrainingTools />}
      {list.map((ex, i) => {
        if (focused && current !== i) return null;
        const n = Number(ex[3]),
          count = Array.from(
            { length: n },
            (_, j) => sess.sets[i + "-" + j]?.done,
          ).filter(Boolean).length;
        const last = data.history.find((h) => h.exerciseNames?.includes(ex[0]));
        const prior =
          last &&
          Object.entries(last.sets || {})
            .filter(
              ([k, v]) =>
                v.done &&
                v.kg &&
                v.reps &&
                last.exerciseNames[Number(k.split("-")[0])] === ex[0],
            )
            .map(([, v]) => v)
            .at(-1);
        const closed = focused ? false : (fold[i] ?? count === n);
        return (
          <section
            className={"card ns-ex" + (count === n ? " ns-done" : "")}
            key={day + i}
          >
            {!focused && (
              <button
                className="ns-ex-title"
                aria-expanded={!closed}
                onClick={() => setFold({ ...fold, [i]: !closed })}
              >
                <span className="ns-no">
                  {count === n ? (
                    <Check size={18} />
                  ) : (
                    String(i + 1).padStart(2, "0")
                  )}
                </span>
                <span>
                  <small>
                    {ex[1]} · {count}/{n} séries
                  </small>
                  <b>{ex[0]}</b>
                </span>
                <ChevronDown size={19} />
              </button>
            )}
            {focused && (
              <div className="ft-section">
                <b>{ex[1]}</b>
                <span>
                  {count === n ? "Concluído ✓" : count + " de " + n + " séries"}
                </span>
              </div>
            )}
            {!closed && (
              <>
                <div className="ns-info">
                  <span>
                    <b>
                      {n} × {ex[4]}
                    </b>{" "}
                    reps{ex[2] !== "—" && <small>Aquecimento · {ex[2]}</small>}
                  </span>
                  <button className="outline" onClick={() => rest(ex[5])}>
                    <Timer size={16} />
                    {duration(ex[5])}
                  </button>
                </div>
                {focused && (
                  <ExerciseTip
                    row={ex}
                    tip={
                      warning(data.checkins?.[dateKey(new Date())]) ||
                      progression(data.history, [ex], allSets)[0]
                    }
                  />
                )}
                {prior && (
                  <p className="ns-prev">
                    Última sessão · {prior.kg} kg × {prior.reps} reps
                  </p>
                )}
                <div className="set-head">
                  <small>Série</small>
                  <small>Kg</small>
                  <small>Reps</small>
                  <small>Feita</small>
                </div>
                {Array.from({ length: n }, (_, j) => {
                  const key = i + "-" + j,
                    v = sess.sets[key] || {},
                    prev = sess.sets[i + "-" + (j - 1)];
                  return (
                    <div key={key} className={v.done ? "ns-checked" : ""}>
                      <div className="set-row">
                        <b>{j + 1}</b>
                        <input
                          type="number"
                          min="0"
                          step="any"
                          placeholder="–"
                          inputMode="decimal"
                          aria-label="Carga em kg"
                          value={v.kg ?? ""}
                          onChange={(e) => editSet(key, { kg: e.target.value })}
                        />
                        <input
                          type="number"
                          min="0"
                          placeholder="–"
                          inputMode="numeric"
                          aria-label="Repetições"
                          value={v.reps ?? ""}
                          onChange={(e) =>
                            editSet(key, { reps: e.target.value })
                          }
                        />
                        <button
                          aria-label={
                            "Concluir série " + (j + 1) + " de " + ex[0]
                          }
                          aria-pressed={!!v.done}
                          className={v.done ? "complete" : "outline"}
                          onClick={() => {
                            editSet(key, {
                              done: !v.done,
                              completedAt: !v.done
                                ? new Date().toISOString()
                                : null,
                            });
                            if (v.done && auto) setRunning(null);
                            if (
                              auto &&
                              !v.done &&
                              ex[5] > 0 &&
                              done + 1 < total
                            )
                              rest(ex[5]);
                            if (!v.done && count + 1 === n)
                              setFold({ ...fold, [i]: true });
                          }}
                        >
                          <Check size={20} />
                        </button>
                      </div>
                      <div className="set-extra">
                        {v.restMeasured != null && (
                          <small>Descanso · {v.restMeasured}s</small>
                        )}
                        {!v.done && prev && (prev.kg || prev.reps) && (
                          <button
                            onClick={() =>
                              editSet(key, {
                                kg: prev.kg ?? "",
                                reps: prev.reps ?? "",
                              })
                            }
                          >
                            <Copy size={13} />
                            Repetir anterior
                          </button>
                        )}
                        {!v.done && (
                          <button
                            onClick={() => {
                              startSet(key);
                              if (!focused) focus(true, i);
                            }}
                          >
                            <Play size={12} />
                            {v.startedAt ? "Reiniciar" : "Iniciar série"}
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
                <button
                  className="ns-more"
                  onClick={() =>
                    setQuickAdd({ type: "set", index: i, name: ex[0] })
                  }
                >
                  + Adicionar série
                </button>
              </>
            )}
          </section>
        );
      })}
      {focused && (
        <div className="ft-controls ft-move">
          <button
            className="outline"
            disabled={!current}
            onClick={() => focus(true, current - 1)}
          >
            <ChevronLeft size={17} />
            Anterior
          </button>
          {current + 1 < list.length ? (
            <button
              className="primary"
              onClick={() => focus(true, current + 1)}
            >
              Próximo
              <ChevronRight size={17} />
            </button>
          ) : (
            <button className="primary" onClick={finish}>
              Finalizar treino
            </button>
          )}
        </div>
      )}
      {(!focused || current + 1 < list.length) && (
        <button
          className={focused ? "ft-end" : "primary full"}
          onClick={finish}
        >
          Finalizar treino{" "}
          {focused ? "" : day.startsWith("custom_") ? active.name : day}
        </button>
      )}
      {focused && cancelButton}
    </>
  );
}
export function Rest({ running, clock, setRunning }) {
  const seconds = Math.max(0, Math.ceil((running.until - clock) / 1000));
  return (
    <div className="timer">
      <span>{seconds ? "Descanso" : "Pronto!"}</span>
      <strong>{duration(seconds)}</strong>
      <button
        onClick={() =>
          setRunning({
            ...running,
            until: Math.max(Date.now(), running.until) + 15000,
          })
        }
      >
        +15 s
      </button>
      <button onClick={() => setRunning(null)}>
        <SkipForward size={15} />
        Fechar
      </button>
    </div>
  );
}
