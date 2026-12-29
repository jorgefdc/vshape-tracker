import React, { useState } from "react";
import { comparePeriod } from "./coach";

import { day, fmt, number } from "./trends";
export default function Comparison({ data, allSets, navigate }) {
  const [mode, set] = useState("week");
  const {
    projected: p,
    grade,
    history,
    actual,
    start,
    end,
  } = comparePeriod(data, allSets, day(new Date()), mode);

  const score = (v) => (v == null ? "—" : number(v) + "/10");
  return (
    <section className="v-compare card">
      <div className="v-segment">
        {[
          ["week", "Semana"],
          ["month", "Mês"],
          ["year", "Ano"],
        ].map(([k, t]) => (
          <button key={k} aria-pressed={k === mode} onClick={() => set(k)}>
            {t}
          </button>
        ))}
      </div>
      <p>
        {fmt(start)} – {fmt(end)}
      </p>
      <div className="v-grid">
        <div>
          <small>Projeção</small>
          <h2>{score(p?.score)}</h2>
          <small>Qualidade do plano</small>
          {p ? (
            <p>
              {p.sessions} {p.sessions === 1 ? "treino" : "treinos"}
              <br />
              {p.sets} {p.sets === 1 ? "série" : "séries"}
            </p>
          ) : (
            <button className="outline" onClick={() => navigate("routines")}>
              Criar plano
            </button>
          )}
        </div>
        <div>
          <small>Execução real</small>
          <h2>{score(grade.value)}</h2>
          <small>
            {grade.total ? "Adesão ao plano" : "Séries registradas"}
          </small>
          <p>
            {history.length} {history.length === 1 ? "treino" : "treinos"}
            <br />
            {actual.length} {actual.length === 1 ? "série" : "séries"}
          </p>
        </div>
      </div>
      {grade.total > 0 && (
        <p role="status">
          <b>
            {grade.used} de {grade.total} treinos avaliados com registro ·{" "}
            {grade.missed} {grade.missed === 1 ? "falta" : "faltas"}
          </b>
          <br />
          {grade.done} de {grade.planned} séries do plano
        </p>
      )}
      {grade.manual > 0 && (
        <p>{grade.manual} marcados como feitos sem séries, fora da nota.</p>
      )}
      {grade.fallback && (
        <p>
          {grade.value == null
            ? "Nenhum treino vencido ou registrado neste período."
            : "Sem agenda avaliável. Nota apenas das séries registradas."}
        </p>
      )}
      {grade.since && start < grade.since && (
        <p>Comparação com a agenda a partir de {fmt(grade.since)}.</p>
      )}
      {grade.entries.length > 0 && (
        <details className="score-list">
          <summary>Conferir treinos e faltas</summary>
          {grade.entries
            .slice()
            .sort((a, b) => b.date.localeCompare(a.date))
            .map((e) => (
              <div className="line" key={e.date + e.id}>
                <span>
                  {fmt(e.date)} · {e.title}
                  {e.recurring ? " (recorrente)" : ""}
                </span>
                <b>
                  {e.status === "missed"
                    ? "Falta"
                    : e.status === "manual"
                      ? "Sem séries"
                      : e.done + "/" + e.sets}
                </b>
              </div>
            ))}
        </details>
      )}
      <details>
        <summary>Entender as avaliações</summary>
        <p>
          A projeção repete a agenda atual nos dias do calendário. A nota avalia
          volume, frequência e intervalos da semana modelo, por isso pode se
          repetir no mês e no ano. Não prevê ganho muscular nem reconstrói
          planos antigos.
        </p>
        <p>
          Cada treino tem o mesmo peso. A nota é a média das frações de séries
          concluídas × 10. Uma falta vale zero. O treino de hoje entra quando
          finalizado ou, se faltar, amanhã. Reposições da mesma ficha na semana
          contam uma vez. Semanas sem abrir o app repetem a última agenda salva.
          Treinos extras aparecem nos totais e não apagam faltas. Sem agenda,
          mostramos apenas a proporção de séries realizadas.{" "}
        </p>
        {grade.estimated > 0 && (
          <p>{grade.estimated} sessão(ões) com prescrição estimada.</p>
        )}
      </details>
    </section>
  );
}
