import React, { useState } from "react";
import { Sparkles } from "lucide-react";
import { weeklyStats, recordCount, progression, warning } from "./coach";
import { adherence } from "./adherence";
import { weeklySheets } from "./sheetPlan";
import { day, fmt, number } from "./trends";

function Bars({ weeks, title, values }) {
  const max = Math.max(1, ...values);
  return (
    <div className="v-plot">
      <b>{title}</b>
      <div
        className="v-bars"
        ref={(el) => {
          if (el) el.scrollLeft = el.scrollWidth;
        }}
      >
        {weeks.map(({ label }, i) => (
          <div key={i} title={label + " · " + values[i]}>
            <strong>{values[i]}</strong>
            <i style={{ height: (values[i] / max) * 68 + 2 + "px" }} />
            <small>{label}</small>
          </div>
        ))}
      </div>
    </div>
  );
}
export default function Overview({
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
}) {
  const [picked, pick] = useState("");
  const now = day(new Date());
  const { weeks, groups, tips } = weeklyStats(history, allSets, now, period);
  const group = groups.includes(picked) ? picked : groups[0];

  const grade = adherence(data, now, within);
  const records = recordCount(data.history, allSets, within);
  const archive = (data.planArchive || []).filter((a) => within(day(a.date)));
  const rows = [
    ...Object.values(data.customRoutines),
    ...weeklySheets(data).map((c) => c.sheet),
  ].flatMap((s) => s.ex);
  const recovery = warning(data.checkins?.[now]);
  const insights = [
    ...new Set([...tips, ...progression(history, rows, allSets)]),
  ];
  const delta = loads.length > 1 ? loads.at(-1).value - loads[0].value : null;
  const entries = [
    stats[0],
    stats[1],
    stats[2],
    ["Recordes", records],
    ["Execução", grade.value == null ? "—" : number(grade.value) + "/10"],
    stats[3],
  ];
  return (
    <>
      <div className="v-metrics">
        {entries.map(([k, v]) => (
          <div key={k}>
            <small>{k}</small>
            <b>{v}</b>
          </div>
        ))}
      </div>
      <details className="v-legend">
        <summary>Como ler os números</summary>
        <p>
          A agenda mostra a semana aberta. O período filtra treinos finalizados.
          Execução é a média das frações de séries feitas por treino do plano ×
          10, com zero para faltas. Sem agenda, vale a proporção de séries
          registradas. Em registros antigos, pode usar uma ficha equivalente. O
          volume soma kg × repetições. Recordes contam combinações de exercício
          e repetições que superaram uma carga anterior.
        </p>
      </details>
      {history.length > 0 ? (
        <>
          <section className="card">
            <h2>Consistência</h2>
            <Bars
              weeks={weeks}
              values={weeks.map((w) => w.sessions)}
              title="Treinos concluídos"
            />
            <label>
              Grupo muscular
              <select
                aria-label="Grupo muscular"
                value={group || ""}
                onChange={(e) => pick(e.target.value)}
              >
                {groups.map((g) => (
                  <option key={g}>{g}</option>
                ))}
              </select>
            </label>
            {group && (
              <>
                <Bars
                  weeks={weeks}
                  values={weeks.map((w) => w.groups.get(group)?.sets || 0)}
                  title="Volume · séries diretas"
                />
                <Bars
                  weeks={weeks}
                  values={weeks.map(
                    (w) => w.groups.get(group)?.dates.size || 0,
                  )}
                  title="Frequência · dias de treino"
                />
              </>
            )}
            <small>
              Início de cada bloco de 7 dias, contado a partir de hoje. O
              primeiro pode ser parcial. Até 260 blocos.
            </small>
          </section>
          {exercises.length > 0 && (
            <section className="card">
              <h2>Progresso de carga</h2>
              <select
                aria-label="Exercício em destaque"
                value={chosen}
                onChange={(e) => select(e.target.value)}
              >
                {exercises.map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
              <h2>{number(loads.at(-1).value)} kg</h2>
              <p>
                {delta === null
                  ? "Registre outro dia para comparar."
                  : (delta > 0 ? "+" : "") +
                    number(delta) +
                    " kg entre a primeira e a última carga máxima do período."}
              </p>
              <button className="outline" onClick={() => change(0)}>
                Ver gráfico
              </button>
            </section>
          )}
        </>
      ) : (
        <p>Finalize um treino para acompanhar sua evolução neste período.</p>
      )}
      <section className="v-coach">
        <div>
          <Sparkles size={16} /> Natural Coach
        </div>
        {recovery && <p>Hoje · {recovery}</p>}
        {insights
          .filter((t) => !recovery || !t.includes("aumento disponível"))
          .slice(0, 3)
          .map((t) => (
            <p key={t}>{t}</p>
          ))}
        {!insights.length && (
          <p>
            Registre cargas e repetições de sessões comparáveis para acompanhar
            a progressão.
          </p>
        )}
        <button onClick={() => navigate("learn")}>
          Entenda as recomendações
        </button>
      </section>
      <details className="card">
        <summary>Adesão às agendas encerradas</summary>
        {archive.length ? (
          archive.map((a, i) => (
            <p key={i}>
              {fmt(day(a.date))} · {a.done}/{a.total} treinos ·{" "}
              {Math.round((a.done / a.total) * 100)}% · Nota {a.grade ?? "—"}
            </p>
          ))
        ) : (
          <p>
            Ao tocar em Nova semana, a agenda atual será arquivada. Sem
            estimativas retroativas.
          </p>
        )}
      </details>
    </>
  );
}
