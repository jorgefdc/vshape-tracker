import { archiveWeek } from "./coach";
import React from "react";
import { days } from "./natural";
import {
  emptyPlan,
  lockedSlots,
  assignSheet,
  sheetSchedule,
} from "./sheetPlan";
import CancelWorkout from "./CancelWorkout";

export function SheetLink({ week, data, id, update, setTab }) {
  const plan = data.sheetPlan || emptyPlan();
  const locked = lockedSlots(plan);
  const scheduled = week.filter((d) => d.sources.some((s) => s.id === id));
  const assigned = days.filter((_, i) => plan.links[i] === id);
  return (
    <div className="sheet-link">
      {assigned.length > 0 && (
        <button className="outline full" onClick={() => setTab("plan")}>
          {plan.active
            ? scheduled.length
              ? scheduled
                  .map(
                    (d) =>
                      d.label + (d.sources.length > 1 ? " (combinado)" : ""),
                  )
                  .join(" / ")
              : "Sem dia disponível"
            : "Plano pausado · " + assigned.join(" · ")}
        </button>
      )}
      <label>
        Adicionar ao plano semanal
        <select
          value=""
          disabled={!!data.sessions.Natural}
          onChange={(e) => {
            const slot = Number(e.target.value);
            if (
              plan.links[slot] &&
              !confirm("Substituir a ficha de " + days[slot] + "?")
            )
              return;
            update((d) => assignSheet(d, slot, id));
            setTab("plan");
            window.scrollTo(0, 0);
          }}
        >
          <option value="" disabled>
            Escolher dia da semana
          </option>
          {days.map((label, i) => (
            <option
              key={i}
              value={i}
              disabled={locked.has(i) || plan.links[i] === id}
            >
              {label}
              {plan.links[i]
                ? " · " + data.customRoutines[plan.links[i]]?.name
                : ""}
            </option>
          ))}
        </select>
      </label>
      {data.sessions.Natural && (
        <p className="hint">
          Finalize ou cancele o treino do plano para mudar os dias.
        </p>
      )}
    </div>
  );
}

export default function SheetPlanner({ data, update, open, cancel, setTab }) {
  const { week, future, orig, p, pending } = sheetSchedule(data);
  const current = data.sessions.Natural;
  const { links } = data.sheetPlan;
  const locked = lockedSlots(data.sheetPlan);
  const sheets = Object.entries(data.customRoutines);
  const change = (i, value) =>
    update((d) => {
      d.sheetPlan.week[i] = value;
    });
  return (
    <section className="card natural sheet-plan">
      <h2>Semana com minhas fichas</h2>
      {!sheets.length ? (
        <>
          <p>Crie uma ficha ou duplique um modelo para montar sua semana.</p>
          <button className="primary" onClick={() => setTab("mine")}>
            Minhas fichas
          </button>
        </>
      ) : (
        <>
          <p>
            Escolha a ficha habitual de cada dia. Alterações nas fichas valem
            para os próximos treinos. Seu plano automático fica guardado.
          </p>
          {current && (
            <>
              <button className="primary" onClick={() => open(current.slot)}>
                Retomar {current.planned.title}
              </button>
              <CancelWorkout
                name={current.planned.title}
                session={current}
                onDiscard={cancel}
              />
            </>
          )}
          <details open={!orig.length} className="sheet-days">
            <summary>
              Definir fichas por dia · {orig.length}{" "}
              {orig.length === 1 ? "treino" : "treinos"}
            </summary>
            {days.map((label, i) => (
              <label key={label}>
                {label}
                <select
                  value={links[i] || ""}
                  disabled={!!current || locked.has(i)}
                  onChange={(e) => {
                    const id = e.target.value;
                    update((d) => assignSheet(d, i, id));
                  }}
                >
                  <option value="">Descanso</option>
                  {sheets.map(([id, r]) => (
                    <option value={id} key={id}>
                      {r.name}
                    </option>
                  ))}
                </select>
              </label>
            ))}
          </details>
          {orig.length > 0 && (
            <>
              <h3>Disponibilidade nesta semana</h3>
              <div className="ns-week">
                {days.map((label, i) => (
                  <button
                    key={label}
                    className={
                      week[i]?.rows ? "checked" : week[i] ? "chosen" : ""
                    }
                    aria-label={
                      label +
                      " · " +
                      (week[i]?.rows
                        ? "concluído"
                        : week[i]
                          ? "disponível"
                          : "indisponível")
                    }
                    disabled={!!current || !!week[i]?.rows}
                    onClick={() => change(i, week[i] ? null : true)}
                  >
                    {label.slice(0, 3)}
                    <b>{week[i]?.rows ? "✓" : week[i] ? "●" : "–"}</b>
                  </button>
                ))}
              </div>
              <p>
                Toque nos dias em que pode ir. Se faltar um dia, a agenda move a
                ficha ou combina exercícios das fichas pendentes. As originais
                ficam intactas.
              </p>
              {!!pending.length && (
                <p role="status">
                  Sem dia disponível para{" "}
                  {pending.map((s) => s.title).join(", ")}. Selecione outro dia.
                </p>
              )}

              {future.map(
                (d, i) =>
                  d && (
                    <article key={i}>
                      <small className="accent">
                        {days[i]} ·{" "}
                        {week[i]?.rows
                          ? "Concluído"
                          : current?.slot === i
                            ? "Em andamento"
                            : "Programado"}
                      </small>
                      <h3>{d.title}</h3>
                      {d.edited && <p>Combinação personalizada · {d.eff}</p>}
                      {!d.edited && d.sources.length > 1 && (
                        <p className="hint">
                          Combinação reduzida de até 7 exercícios e 18 séries.
                          Confira a seleção antes de iniciar.
                        </p>
                      )}
                      <details>
                        <summary>Ver exercícios</summary>
                        {d.items.map(([name, , warm, n, reps, rest], idx) => (
                          <div className="pair" key={idx}>
                            <span>{name}</span>
                            <b>
                              {n} × {reps} · {rest}s
                            </b>
                          </div>
                        ))}
                      </details>
                      {week[i]?.rows ? (
                        <button
                          className="outline"
                          disabled={!!current}
                          onClick={() => change(i, true)}
                        >
                          Desfazer na agenda
                        </button>
                      ) : (
                        <>
                          <button
                            className="primary"
                            disabled={!!current}
                            onClick={() => open(i)}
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
                      )}
                    </article>
                  ),
              )}
              <p className="hint">
                Marcar como feito considera a ficha completa na agenda. Para
                salvar cargas no histórico, use Iniciar treino.
              </p>
              <button
                className="outline"
                disabled={!!current}
                onClick={() => {
                  if (
                    confirm(
                      "Reiniciar a semana com as mesmas fichas? O histórico será mantido.",
                    )
                  )
                    update((d) => {
                      archiveWeek(d);
                      d.sheetPlan.week = d.sheetPlan.links.map((id) =>
                        id ? true : null,
                      );
                    });
                }}
              >
                Nova semana
              </button>
            </>
          )}
        </>
      )}
    </section>
  );
}
