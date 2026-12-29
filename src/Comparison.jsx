import React, { useState } from "react";
import { comparePeriod } from "./coach";
import { execution } from "./quality";
import { day, fmt, number } from "./trends";
export default function Comparison({ data, allSets, navigate }) {
  const [mode, set] = useState("week");
  const {
    projected: p,
    history,
    actual,
    start,
    end,
  } = comparePeriod(data, allSets, day(new Date()), mode);
  const grade = execution(history, data.customRoutines);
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
          <small>Séries cumpridas</small>
          <p>
            {history.length} {history.length === 1 ? "treino" : "treinos"}
            <br />
            {actual.length} {actual.length === 1 ? "série" : "séries"}
          </p>
        </div>
      </div>
      {p && (
        <p>
          Até hoje · {actual.length} {actual.length === 1 ? "série" : "séries"}{" "}
          {actual.length === 1 ? "registrada" : "registradas"} e {p.due}{" "}
          previstas pela agenda atual.
        </p>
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
          A nota real é a proporção de séries feitas nas sessões finalizadas ×
          10. Inclui fichas manuais e automáticas. Marcar como feito na agenda
          não cria séries. Faltas não entram na nota. Registros sem prescrição
          ficam fora da nota, mas contam nos totais.
        </p>
        {grade.estimated > 0 && (
          <p>{grade.estimated} sessão(ões) com prescrição estimada.</p>
        )}
      </details>
    </section>
  );
}
