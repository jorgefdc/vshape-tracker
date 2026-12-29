import React, { useState } from "react";
import {
  Sparkles,
  ChevronRight,
  Play,
  Check,
  SlidersHorizontal,
  Activity,
} from "lucide-react";
import { day } from "./trends";
import { weeklySheets } from "./sheetPlan";

import { readiness, warning, sheetAdvice, comparePeriod } from "./coach";
import { getExerciseGuide } from "./exerciseGuides";
import { exerciseCatalog } from "./exerciseCatalog";
import Guide from "./Guide";

export function CoachCard(props) {
  const [open, toggle] = useState(false);
  return (
    <details
      className="coach-note"
      onToggle={(e) => toggle(e.currentTarget.open)}
    >
      <summary>Natural Coach · Avaliações e dicas</summary>
      {open && <CardAnalysis {...props} />}
    </details>
  );
}
function CardAnalysis({ data, sheet, id, allSets }) {
  const [mode, setMode] = useState("week");
  const { projected, grade: result } = comparePeriod(
    data,
    allSets,
    day(new Date()),
    mode,
    id,
  );

  const tips = sheetAdvice(sheet, data.history, allSets);
  const recovery = warning(data.checkins?.[day(new Date())]);
  return (
    <>
      <div className="v-segment">
        {[
          ["week", "Semana"],
          ["month", "Mês"],
          ["year", "Ano"],
        ].map(([k, t]) => (
          <button key={k} aria-pressed={k === mode} onClick={() => setMode(k)}>
            {t}
          </button>
        ))}
      </div>
      <p>
        <b>Projeção</b> ·{" "}
        {projected
          ? projected.sessions +
            (projected.sessions === 1 ? " treino e " : " treinos e ") +
            projected.sets +
            (projected.sets === 1 ? " série" : " séries") +
            " se repetir a agenda atual."
          : "Inclua esta ficha na agenda para projetar o período."}
      </p>
      <p>
        <b>Execução real</b> ·{" "}
        {result.planned
          ? result.value.toLocaleString("pt-BR") +
            "/10 · " +
            result.done +
            " de " +
            result.planned +
            " séries" +
            (result.total
              ? " · " +
                result.missed +
                (result.missed === 1 ? " falta" : " faltas")
              : " em treinos finalizados.")
          : "Sem sessões avaliáveis no período."}
      </p>
      {result.estimated > 0 && (
        <small>Inclui estimativas de fichas antigas.</small>
      )}
      {recovery && <p>{recovery}</p>}
      {tips.map((t) => (
        <p key={t}>
          {recovery
            ? t.includes("aumento disponível")
              ? "Reavalie o esforço antes de progredir."
              : t
            : t}
        </p>
      ))}
      <small>
        As dicas comparam exercícios de mesmo nome em todas as fichas. Confira
        equipamento e técnica antes de comparar cargas.
      </small>
    </>
  );
}

const questions = [
  ["Sono", "Bom", "Regular", "Ruim"],
  ["Disposição", "Alta", "Média", "Baixa"],
  ["Dor muscular", "Nenhuma", "Leve", "Forte"],
  ["Estresse", "Baixo", "Médio", "Alto"],
  ["Dor articular", "Nenhuma", "Leve", "Forte"],
];
function Checkin({ data, update, date }) {
  const saved = data.checkins?.[date];
  const [v, set] = useState(saved || Array(5).fill(null));
  return (
    <details className="card ns-check">
      <summary>
        <Activity size={17} /> Check-in de recuperação{" "}
        <small>{saved ? "Salvo" : "Opcional"}</small>
      </summary>
      {questions.map(([q, ...choices], i) => (
        <fieldset key={q}>
          <legend>{q}</legend>
          {choices.map((c, j) => (
            <button
              key={c}
              aria-pressed={v[i] === j}
              onClick={() => set(v.map((a, k) => (k === i ? j : a)))}
            >
              {c}
            </button>
          ))}
        </fieldset>
      ))}
      <button
        className="primary full"
        disabled={v.includes(null)}
        onClick={(e) => {
          update((d) => {
            d.checkins ??= {};
            d.checkins[date] = v;
          });
          e.currentTarget.closest("details").open = false;
        }}
      >
        Salvar check-in
      </button>
      {saved && <p>{readiness(saved)}</p>}
      <p className="hint">
        Fica neste aparelho e no backup. Nenhuma carga é alterada
        automaticamente.
      </p>
    </details>
  );
}
export function Home({
  data,
  available,
  update,
  allSets,
  start,
  startWeekly,
  go,
}) {
  const now = new Date(),
    date = day(now),
    today = (now.getDay() + 6) % 7;
  const week = weeklySheets(data),
    live =
      Object.keys(data.sessions).find(
        (k) => data.sessions[k]?.focus && (available[k] || k === "Natural"),
      ) ||
      Object.keys(data.sessions).find((k) => available[k] || k === "Natural");
  const manual = Object.keys(data.customRoutines);
  const [pick, select] = useState(null);
  const hasPlan = data.natural || data.sheetPlan?.active;
  const suggested =
    week.find((x) => !x.done && x.slot >= today) || week.find((x) => !x.done);
  const standalone =
    (!hasPlan || (!week.length && data.sheetPlan?.active)) && manual.length
      ? manual.includes(data.history[0]?.day)
        ? data.history[0].day
        : manual.at(-1)
      : null;
  const chosen = week.find((c) => c.slot === pick && !c.done);
  const card = live
    ? week.find((x) => x.current)
    : chosen || (!standalone ? suggested : null);
  const id = live || (!card && standalone);
  const session = data.sessions[live];
  const sheet = session
    ? {
        name:
          session.planned?.title ||
          session.routineName ||
          available[live]?.name,
        ex: session.ex || available[live]?.ex,
      }
    : card?.sheet || available[id];
  const [open, show] = useState(false);
  const saved = data.checkins?.[date],
    msg = readiness(saved);
  const tips = sheet ? sheetAdvice(sheet, data.history, allSets) : [];
  const total = sheet?.ex.reduce((s, x) => s + Number(x[3]), 0);
  const missed = hasPlan && week.some((x) => !x.done && x.slot < today);
  const plan = () => go("routines", "plan");
  const finished =
    week.length &&
    week.every((x) => x.done) &&
    (!data.sheetPlan?.active ||
      data.sheetPlan.links.filter(Boolean).length ===
        week.reduce((a, c) => a + c.sources.length, 0));
  return (
    <div className="today">
      <div className="v-head">
        <h1>Hoje</h1>
        <button className="outline" onClick={plan}>
          <SlidersHorizontal size={15} /> Ajustar semana
        </button>
      </div>
      {(!standalone || chosen) && (
        <div className="v-days">
          {["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"].map((name, i) => {
            const c = week.find((x) => x.slot === i);
            return (
              <button
                key={name}
                className={c?.done ? "is-done" : ""}
                aria-current={today === i ? "date" : undefined}
                disabled={!!live || !c || c.done}
                aria-pressed={card?.slot === i}
                aria-label={
                  name +
                  " · " +
                  (c?.done ? "Concluído" : c?.sheet.name || "Descanso")
                }
                onClick={() => {
                  select(i);
                  show(false);
                }}
              >
                {name}
                <b>{c?.done ? <Check size={15} /> : c ? "●" : "–"}</b>
              </button>
            );
          })}
        </div>
      )}
      <section className="v-hero">
        <svg aria-hidden="true" viewBox="0 0 180 180">
          {Array.from({ length: 16 }, (_, i) => (
            <path
              key={i}
              d={
                "M " +
                i * 8 +
                " -5 Q 5 " +
                (130 - i * 4) +
                " 190 " +
                (170 - i * 6)
              }
            />
          ))}
        </svg>
        {sheet ? (
          <>
            <small>
              {live
                ? "Em andamento"
                : card
                  ? (!hasPlan
                      ? "Sugestão"
                      : card.slot === today
                        ? "Treino de hoje"
                        : "Próximo treino") +
                    " · " +
                    [
                      "Segunda",
                      "Terça",
                      "Quarta",
                      "Quinta",
                      "Sexta",
                      "Sábado",
                      "Domingo",
                    ][card.slot]
                  : "Minha ficha"}
            </small>
            <h2>{sheet.name}</h2>
            <p>
              {[...new Set(sheet.ex.map((r) => r[1]))].slice(0, 4).join(" · ")}
            </p>
            <div className="v-numbers">
              <span>
                <b>{sheet.ex.length}</b> exercícios
              </span>
              <span>
                <b>{total}</b> séries
              </span>
              <span>
                <b>
                  ~
                  {Math.ceil(
                    sheet.ex.reduce(
                      (s, r) => s + r[3] * (40 + Number(r[5] || 0)),
                      0,
                    ) /
                      60 +
                      5,
                  )}
                </b>{" "}
                min
              </span>
            </div>
            <button
              className="primary full v-start"
              onClick={() => (id ? start(id) : startWeekly(card.slot))}
            >
              <Play size={18} fill="currentColor" />
              {live ? "Retomar treino" : "Iniciar treino"}
            </button>
            <div className="v-links">
              <button onClick={() => show(!open)} aria-expanded={open}>
                {open ? "Fechar ficha" : "Ver ficha"}
              </button>
              <button onClick={() => go("routines")}>Trocar treino</button>
            </div>
            {open &&
              sheet.ex.map(([name, , , n, reps], i) => (
                <div className="line" key={i}>
                  <span>{name}</span>
                  <b>
                    {n} × {reps}
                  </b>
                </div>
              ))}
          </>
        ) : (
          <>
            <h2>{finished ? "Semana concluída" : "Organize sua semana"}</h2>
            <button className="primary full" onClick={plan}>
              Abrir plano semanal
            </button>
            <button className="outline full" onClick={() => go("routines")}>
              Escolher ficha
            </button>
          </>
        )}
      </section>
      <section className="v-coach">
        <div>
          <Sparkles size={16} /> Natural Coach
        </div>
        <p>
          {warning(saved) ||
            (missed
              ? "Há treinos pendentes de dias anteriores. Se não puder realizá-los, ajuste os dias disponíveis na agenda."
              : tips[0] ||
                msg ||
                "Use o check-in para avaliar sua recuperação antes de treinar.")}
        </p>
        <button onClick={() => go("learn")}>
          Central de conhecimento <ChevronRight size={15} />
        </button>
      </section>
      <Checkin {...{ data, update, date }} key={date} />
    </div>
  );
}

export function ExerciseTip({ row, tip }) {
  const [name, group, , , reps, rest] = row;
  const aliases = {
    Agachamento: "Agachamento ou hack",
    "Puxada alta": "Puxada alta ou barra fixa",
    "Panturrilha em pé": "Panturrilha",
    "Crucifixo inverso": "Crucifixo invertido",
    "Supino inclinado com halteres": "Supino inclinado",
  };
  const specific = {
    "Elevação pélvica":
      "Apoie bem os pés. Suba o quadril sem hiperestender a lombar.",
    "Abdominal na polia":
      "Aproxime as costelas da pelve sem puxar a corda com os braços.",
    "Desenvolvimento na máquina":
      "Ajuste o banco para uma pegada confortável e mantenha as costas apoiadas.",
    "Crucifixo na máquina":
      "Mantenha o tronco apoiado e os cotovelos levemente flexionados. Evite abrir os braços além do confortável.",
  };
  const g = getExerciseGuide(aliases[name] || name);
  const alt = exerciseCatalog
    .filter(
      (e) => e.group.toLowerCase() === group?.toLowerCase() && e.name !== name,
    )
    .slice(0, 2);
  return (
    <details className="coach-note">
      <summary>Dicas de execução</summary>
      {tip && <p>{tip}</p>}
      {g?.steps.map((t) => (
        <p key={t}>{t}</p>
      ))}
      <p>
        {g?.tip ||
          specific[name] ||
          "Estabilize o tronco e use uma amplitude que consiga controlar sem dor."}{" "}
        Controle a volta do movimento.{" "}
        {g?.mistake || "Evite impulso e compensações para completar a série."}
      </p>
      <p>
        Meta de {reps} repetições. Respeite a reserva planejada. Com 2 RIR, você
        ainda conseguiria duas repetições limpas. Pausa prevista de {rest} s.
      </p>
      {alt.length > 0 && (
        <p>
          Outras opções para {group} · {alt.map((a) => a.name).join(" ou ")}.
          Confira se o movimento atende ao mesmo objetivo.
        </p>
      )}
    </details>
  );
}

const topics = [
  [
    "Hipertrofia para naturais",
    "Priorize uma rotina que consiga repetir com boa execução, alimentação suficiente e sono regular. Compare seu desempenho em semanas semelhantes.",
  ],
  [
    "Sobrecarga progressiva",
    "Em 3 × 8–12, aumente repetições antes da carga. Ao atingir 12 nas três séries com a reserva prevista, teste o menor incremento disponível.",
  ],
  [
    "Falha e RIR",
    "Treinar até a falha não é obrigatório. Termine a série se a técnica se deteriorar. Deixar 1 a 3 repetições possíveis é uma referência prática, especialmente em movimentos complexos.",
  ],
  [
    "Volume e frequência",
    "Conte séries diretas por músculo. Se o fim do treino perde qualidade, distribua o mesmo volume em mais dias antes de adicionar séries.",
  ],
  [
    "Periodização e deload",
    "Alterne períodos de progressão e recuperação conforme o desempenho. Se acumular fadiga, experimente uma semana com menos séries e mais reserva, depois reavalie.",
  ],
  [
    "Recuperação",
    "Considere sono, estresse e desempenho no aquecimento. Dor aguda é motivo para interromper o exercício. Procure avaliação se persistir.",
  ],
  [
    "Bulking e cutting",
    "Para ganhar massa, acompanhe a tendência do peso e evite excedentes grandes. Ao reduzir gordura, prefira mudanças graduais e preserve a força tanto quanto possível.",
  ],
  [
    "Nutrientes e suplementos",
    "Distribua fontes de proteína nas refeições, inclua carboidratos para o treino e mantenha hidratação. Suplementos são opcionais. Avalie necessidades e contraindicações com nutricionista.",
  ],
];
export function Learn() {
  return (
    <div className="natural">
      <h1>Central de conhecimento</h1>
      {topics.map(([q, a]) => (
        <details className="card" key={q}>
          <summary>{q}</summary>
          <p>{a}</p>
        </details>
      ))}
      <Guide />
      <details className="card">
        <summary>Como o Coach decide</summary>
        <p>
          Compara o total de repetições em três sessões com cargas e número de
          séries iguais. A progressão usa a meta da ficha atual. A revisão de
          volume a partir de 18 séries em 7 dias ou mais de 10 em uma sessão é
          um alerta prático, sem limite universal.
        </p>
        <p>
          Dor articular tem prioridade no check-in. Um sinal intenso ou dois
          moderados sugerem cautela. As regras são locais e não diagnosticam
          lesões.
        </p>
      </details>
    </div>
  );
}
