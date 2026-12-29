import { adherence } from "./adherence";
import { day } from "./trends";
import { sheetId, projectedPlan } from "./coach";
import React, { useState } from "react";
import { planQuality } from "./quality";
import "./quality.css";

function Grade({ label, value }) {
  return (
    <div className="grade-head">
      <strong>{label}</strong>
      <div className="grade-value" style={{ "--grade": value * 10 + "%" }}>
        <span>
          {value.toFixed(1).replace(".", ",")}
          <small> / 10</small>
        </span>
      </div>
    </div>
  );
}

export function WeekGrade({ orig, future, week, p, pending = [] }) {
  const result = planQuality(orig, future, p.priority);
  if (!result)
    return <p>Escolha dias disponíveis e exercícios para calcular a nota.</p>;
  const { value, volume, frequency, spacing, tip, groups } = result;
  const done = week.filter((d) => d?.rows).length;
  const total = future.filter(Boolean).length;
  return (
    <section className="grade-panel">
      <Grade label="Qualidade do plano" value={value} />
      <p className="hint">
        {pending.length
          ? "Há fichas sem dia"
          : done < total
            ? "Projeção da semana"
            : "Semana concluída"}{" "}
        · {done} de {total} treinos feitos
      </p>
      {[
        ["Volume por grupo", volume],
        ["Frequência por grupo", frequency],
        ["Intervalos entre estímulos", spacing],
      ].map(([label, n]) => (
        <div className="grade-row" key={label}>
          <div>
            {label}
            <b>{n === null ? "—" : Math.round(n * 100) + "%"}</b>
          </div>
          {n !== null && <progress aria-label={label} max="1" value={n} />}
        </div>
      ))}
      <p>{tip}</p>
      <details>
        <summary>Como a nota é calculada</summary>
        <p>
          Comparamos as séries diretas previstas com o programa habitual. O
          volume vale 6 pontos e os dias de treino por grupo valem 2.
          Prioridades têm peso duplo nesses dois critérios. Séries extras não
          compensam outros grupos.
        </p>
        <p>
          Os outros 2 pontos refletem a proporção de intervalos com pelo menos
          um dia livre para o mesmo grupo, de segunda a domingo. Sem repetições
          de grupo, usamos só os dois primeiros critérios e ajustamos a escala
          para 10.
        </p>
        <p>
          Marcar como feito atualiza a agenda, sem criar séries na execução
          real. A nota é uma referência do app. Não mede recuperação, técnica ou
          ganho muscular.
        </p>
        {groups.map((g) => (
          <div className="grade-line" key={g.name}>
            <span>
              {g.name}
              {g.weight === 2 ? " ★" : ""}
            </span>
            <b>
              {g.sets} / {g.goal} séries
            </b>
          </div>
        ))}
      </details>
    </section>
  );
}

export function Quality({ data, history, navigate, within }) {
  const [filter, setFilter] = useState("");
  const today = day(new Date());
  const all = adherence(data, today, within);
  const ids = [
    ...new Set(
      [...history.map(sheetId), ...all.entries.map((r) => r.id)].filter(
        Boolean,
      ),
    ),
  ];
  if (
    !ids.includes("Natural") &&
    (all.entries.length || history.some((h) => h.planned))
  )
    ids.unshift("Natural");
  const key = ids.includes(filter) ? filter : "";
  const result = key ? adherence(data, today, within, key) : all;
  const natural = projectedPlan(data);
  return (
    <>
      <section className="card">
        <h2>Plano seguido</h2>
        {ids.length > 0 && (
          <select
            aria-label="Filtrar por treino"
            value={key}
            onChange={(e) => setFilter(e.target.value)}
          >
            <option value="">Todos os treinos</option>
            {ids.map((id) => (
              <option key={id} value={id}>
                {id === "Natural"
                  ? "Plano semanal"
                  : history.find((h) => sheetId(h) === id)?.planned?.title ||
                    history.find((h) => sheetId(h) === id)?.routineName ||
                    data.customRoutines[id]?.name ||
                    all.entries.find((e) => e.id === id)?.title ||
                    "Treino " + id}
              </option>
            ))}
          </select>
        )}
        {result.value === null ? (
          <p>
            Finalize um treino com séries registradas para ver a nota de
            execução neste período.
          </p>
        ) : (
          <>
            <div className="grade-panel">
              <Grade label="Execução real" value={result.value} />
              <p>
                {result.done} de {result.planned} séries concluídas.{" "}
                {result.total > 0 && (
                  <>
                    Treinos com registro · {result.used}/{result.total}. Faltas
                    · {result.missed}.
                  </>
                )}
              </p>
              <progress
                aria-label="Séries concluídas"
                max={result.planned}
                value={result.done}
              />
              <p className="hint">
                {result.total
                  ? "Cada treino vale a fração de séries realizadas. Faltas valem zero. Hoje só entra após finalizar."
                  : "Sem agenda avaliável, a nota considera as séries dos treinos finalizados."}{" "}
              </p>
            </div>
          </>
        )}
        {result.estimated > 0 && (
          <p className="hint">
            Estimativa em {result.estimated} registro(s) antigo(s) com base na
            ficha atual e nos mesmos exercícios.
          </p>
        )}
        {result.excluded > 0 && (
          <p className="hint">
            Registros sem ficha identificável, fora do cálculo:{" "}
            {result.excluded}.
          </p>
        )}
      </section>
      <section className="card">
        <h2>Agenda atual</h2>
        <p className="hint">
          A nota abaixo acompanha o plano semanal, independentemente do filtro
          de histórico.
        </p>
        {natural ? (
          <WeekGrade {...natural} />
        ) : (
          <p>Crie um plano semanal para avaliar a distribuição dos treinos.</p>
        )}
        <button className="outline full" onClick={() => navigate("routines")}>
          Abrir plano semanal
        </button>
      </section>
    </>
  );
}
