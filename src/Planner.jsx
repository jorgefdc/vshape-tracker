import { archiveWeek } from "./coach";
import CancelWorkout from "./CancelWorkout";
import React, { useState } from "react";
import { program, days, initial, fresh, names, ex, routine } from "./natural";

const fields = {
  level: ["Experiência", "Iniciante", "Intermediário", "Avançado"],
  base: ["Dias habituais", "2", "3", "4", "5", "6"],
  time: ["Tempo disponível", "30 min", "45 min", "60 min", "75 min", "90 min"],
  goal: ["Objetivo", "Recomposição corporal", "Bulking", "Cutting"],
  eff: ["Intensidade", "Leve · 3–4 RIR", "Moderado · 2 RIR", "Alto · 1–2 RIR"],
};
export default function Planner({ data, update, open, cancel }) {
  const p = data.natural?.p || initial,
    week = data.natural?.week || fresh(p);
  const [form, set] = useState(p);
  const { orig, future, target, actual } = program(p, week, data.weeklyEdits);
  const current = data.sessions.Natural;
  function store(next, profile = p) {
    update((d) => {
      d.natural = { p: profile, week: next };
    });
  }
  function change(i, item) {
    store(week.map((x, j) => (j === i ? item : x)));
  }
  function submit(e) {
    e.preventDefault();
    let next = week;
    if (p.base !== form.base)
      next = week.some((x) => x?.rows)
        ? week.map((x) => (x?.rows ? { ...x, id: null } : x))
        : fresh(form);
    store(next, form);
    document.getElementById("ns-options").open = false;
    document.getElementById("pg-week").scrollIntoView({ block: "center" });
  }
  function start(i, d) {
    update((state) => {
      state.natural = { p, week };
      state.sessions.Natural = {
        started: new Date().toISOString(),
        notes: {},
        sets: {},
        focus: true,
        planned: d,
        slot: i,
        ex: routine(d).ex,
      };
    });
    open();
  }
  function display(d) {
    return routine(d).ex.map(([name, , , n, reps, rest], id) => (
      <div className="pair" key={id}>
        <span>{name}</span>
        <b>
          {n} × {reps} · {rest}s
        </b>
      </div>
    ));
  }
  return (
    <section className="card natural">
      {current && (
        <>
          <button className="primary" onClick={open}>
            Retomar {current.planned.title}
          </button>
          <CancelWorkout
            name={current.planned.title}
            session={current}
            onDiscard={cancel}
          />
          <p>Finalize ou descarte a sessão para alterar a semana.</p>
        </>
      )}
      {!data.natural && (
        <a className="ns-week-link" href="#pg-week">
          Ir direto à agenda ↓
        </a>
      )}
      <details open={!data.natural} id="ns-options">
        <summary>
          Personalizar plano · {p.base} dias / {p.time}
        </summary>
        <form onSubmit={submit}>
          <div className="duo">
            <label>
              Idade (anos)
              <input
                type="number"
                min="18"
                max="110"
                value={form.age || ""}
                onChange={(e) => set({ ...form, age: e.target.value })}
              />
            </label>
            {Object.entries(fields).map(([k, [title, ...options]]) => (
              <label key={k}>
                {title}
                <select
                  value={form[k]}
                  onChange={(e) => set({ ...form, [k]: e.target.value })}
                >
                  {options.map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </select>
              </label>
            ))}
          </div>
          {[
            ["priority", "Grupos prioritários"],
            ["avoid", "Exercícios a evitar"],
            ["prefer", "Exercícios preferidos"],
          ].map(([k, title]) => (
            <details key={k}>
              <summary>
                {title} ({form[k].length})
              </summary>
              <div className="duo">
                {(k === "priority" ? names : ex.map((x) => x[0])).map(
                  (x, i) => (
                    <label key={i}>
                      <input
                        type="checkbox"
                        checked={form[k].includes(i)}
                        onChange={(e) =>
                          set({
                            ...form,
                            [k]: e.target.checked
                              ? [...form[k], i]
                              : form[k].filter((j) => i !== j),
                          })
                        }
                      />
                      {x}
                    </label>
                  ),
                )}
              </div>
            </details>
          ))}
          <details>
            <summary>Limitações e rotina atual</summary>
            {[
              ["limits", "Lesões ou limitações"],
              ["current", "Treino atual"],
            ].map(([key, title]) => (
              <label key={key}>
                {title}
                <textarea
                  value={form[key] || ""}
                  onChange={(e) => set({ ...form, [key]: e.target.value })}
                />
              </label>
            ))}
          </details>
          <p>
            Para adultos. Idade e notas são registros. Se houver restrições,
            marque os exercícios a evitar e valide o plano com um profissional.
          </p>
          <button className="primary" disabled={!!current}>
            Gerar ou atualizar programa
          </button>
        </form>
      </details>
      <details>
        <summary>Programa habitual · {p.base} dias</summary>
        {orig.map((d) => (
          <article key={d.id}>
            <h3>{d.title}</h3>
            {d.edited && <small>Ficha personalizada</small>}
            <details>
              <summary>Ver exercícios</summary>
              {display(d)}
            </details>
          </article>
        ))}
      </details>
      <h2 id="pg-week">Agenda da semana</h2>
      <div className="ns-week">
        {days.map((day, i) => (
          <button
            key={day}
            disabled={!!current}
            className={week[i]?.rows ? "checked" : week[i] ? "chosen" : ""}
            aria-label={
              day +
              " · " +
              (week[i]?.rows
                ? "concluído"
                : week[i]
                  ? "disponível"
                  : "indisponível")
            }
            onClick={() => {
              if (week[i]?.rows) {
                document
                  .getElementById("session-" + i)
                  ?.scrollIntoView({ block: "center" });
                return;
              }
              change(i, week[i] ? null : true);
            }}
          >
            {day.slice(0, 3)}
            <b>{week[i]?.rows ? "✓" : week[i] ? "●" : "–"}</b>
          </button>
        ))}
      </div>
      <p>Toque para mudar a disponibilidade. ● Disponível · ✓ Feito</p>

      <details className="agenda">
        <summary>Registrar treino feito ou reiniciar semana</summary>
        <p>
          Marque os dias disponíveis e os treinos feitos fora do app. Inclua
          somente os dias em que ainda pode ir. A agenda é atualizada a cada
          mudança.
        </p>
        <div className="duo">
          {days.map((day, i) => (
            <label key={day}>
              {day}
              <select
                disabled={!!current}
                value={week[i]?.rows ? "done" : week[i] ? "yes" : "no"}
                onChange={(e) => {
                  let v = e.target.value;
                  change(i, v === "yes" ? true : v === "no" ? null : orig[+v]);
                }}
              >
                <option value="no">Indisponível</option>
                <option value="yes">Disponível</option>
                {week[i]?.rows && (
                  <option disabled value="done">
                    ✓ {week[i].title}
                  </option>
                )}
                {orig
                  .filter(
                    (d) => d.rows.length && !week.some((x) => x?.id === d.id),
                  )
                  .map((d) => (
                    <option key={d.id} value={d.id}>
                      Fiz · {d.title}
                    </option>
                  ))}
              </select>
            </label>
          ))}
        </div>
        <button
          className="outline"
          disabled={!!current}
          onClick={() => {
            if (
              confirm("Reiniciar agenda? O histórico de séries será mantido.")
            )
              update((d) => {
                archiveWeek(d);
                d.natural = { p, week: fresh(p) };
              });
          }}
        >
          Nova semana
        </button>
      </details>
      <p>
        {week.filter((x) => x?.rows).length} concluídos ·{" "}
        {future.filter((x, i) => x && week[i] === true).length} restantes
      </p>
      {!future.some(Boolean) && (
        <p>Confira a disponibilidade e as exclusões de exercícios.</p>
      )}
      {future.some(
        (d, i) =>
          d &&
          routine(d).ex.some(
            ([, a]) =>
              future[i + 1] &&
              routine(future[i + 1]).ex.some(([, b]) => a === b),
          ),
      ) && (
        <p>
          Há grupos repetidos em dias seguidos. Reduza séries ou troque o dia se
          ainda houver fadiga.
        </p>
      )}
      {future.map(
        (d, i) =>
          d && (
            <article key={i} id={"session-" + i}>
              <small className="accent">
                {days[i]} · {week[i]?.rows ? "Concluído" : d.eff}
              </small>
              <h3>{d.title}</h3>
              {d.edited && <small>Ficha personalizada</small>}
              <details>
                <summary>Ver exercícios</summary>
                {display(d)}
              </details>
              {!week[i]?.rows ? (
                <>
                  <button
                    className="primary"
                    disabled={!!current}
                    onClick={() => start(i, d)}
                  >
                    Iniciar treino
                  </button>
                  <button
                    className="outline"
                    disabled={!!current}
                    onClick={() => change(i, d)}
                  >
                    Marcar como feito
                  </button>
                </>
              ) : (
                <button
                  className="outline"
                  disabled={!!current}
                  onClick={() => change(i, true)}
                >
                  Desfazer na agenda
                </button>
              )}
            </article>
          ),
      )}
      <details>
        <summary>Séries diretas · habitual → semana</summary>
        {names.map((name, i) => (
          <div className="pair" key={i}>
            {name}
            <b>
              {target[i]} → {actual[i]}
            </b>
          </div>
        ))}
        <p>
          O ajuste considera as séries do programa. Marcar como feito pressupõe
          a sessão completa. Para registrar cargas e séries reais no histórico,
          use Iniciar treino.
        </p>
        <button className="outline" onClick={() => window.print()}>
          Imprimir ou salvar PDF
        </button>
      </details>
    </section>
  );
}
