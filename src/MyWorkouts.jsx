import { CoachCard } from "./Coach";
import { SheetLink } from "./SheetPlanner";
import { nextSheet, weeklySheets, saveWeekly } from "./sheetPlan";
import React, { useState } from "react";
import {
  ArrowUp,
  ArrowDown,
  Plus,
  Copy,
  Trash2,
  Pencil,
  Play,
} from "lucide-react";
import { exerciseCatalog } from "./exerciseCatalog";
import { choices } from "./choices";
import "./myWorkouts.css";

const blank = () => ["", "", "", 3, "8–12", 90];
const normalize = (s) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();

function Exercise({ item, index, count, change, move, remove }) {
  const [search, show] = useState(false);
  const matches = exerciseCatalog
    .filter((x) =>
      normalize(x.name + " " + x.group).includes(normalize(item[0])),
    )
    .slice(0, 6);
  const field = (title, n, props = {}) => (
    <label>
      {title}
      <input
        className="formfield"
        value={item[n] ?? ""}
        onChange={(e) => change(n, e.target.value)}
        {...props}
      />
    </label>
  );
  return (
    <section className="card mw-ex">
      <div className="mw-actions">
        <b>Exercício {index + 1}</b>
        <button
          type="button"
          className="outline"
          aria-label="Mover para cima"
          disabled={!index}
          onClick={() => move(-1)}
        >
          <ArrowUp size={16} />
        </button>
        <button
          type="button"
          className="outline"
          aria-label="Mover para baixo"
          disabled={index === count - 1}
          onClick={() => move(1)}
        >
          <ArrowDown size={16} />
        </button>
        <button
          type="button"
          className="outline"
          aria-label="Remover exercício"
          onClick={remove}
        >
          <Trash2 size={16} />
        </button>
      </div>
      {field("Exercício", 0, {
        required: true,
        placeholder: "Buscar ou digitar um nome",
        onFocus: () => show(true),
        onBlur: () => show(false),
      })}
      {search && matches.length > 0 && (
        <div className="mw-results">
          {matches.map((x) => (
            <button
              key={x.name}
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                change(0, x.name, x.group);
                show(false);
              }}
            >
              {x.name} <small>{x.group}</small>
            </button>
          ))}
        </div>
      )}
      {field("Grupo muscular", 1, { placeholder: "Ex. Costas" })}
      <div className="mw-fields">
        {field("Séries", 3, {
          type: "number",
          min: 1,
          max: 20,
          required: true,
        })}
        {field("Repetições", 4, { required: true })}
        {field("Pausa (s)", 5, {
          type: "number",
          min: 0,
          max: 600,
          required: true,
        })}
      </div>
      {field("Aquecimento", 2, { placeholder: "Opcional" })}
    </section>
  );
}

function ExerciseList({ r }) {
  return (
    <details>
      <summary>Ver exercícios</summary>
      {r.ex.map(([name, , , sets, reps, rest], i) => (
        <div className="line" key={i}>
          <span>{name}</span>
          <b>
            {sets} × {reps} · {rest}s
          </b>
        </div>
      ))}
    </details>
  );
}

export default function MyWorkouts({
  data,
  available,
  update,
  tab,
  setTab,
  draft,
  setDraft,
  start,
  startWeekly,
  allSets,
  catalog,
  save,
  remove,
  children,
}) {
  function open(id, copy = false, r = available[id]) {
    setDraft({
      id: copy ? null : id,
      name: r ? (copy ? r.name + " · cópia" : r.name) : "",
      focus: r?.focus || "",
      ex: r ? structuredClone(r.ex) : [blank()],
    });
    window.scrollTo(0, 0);
  }
  function editList(fn) {
    const ex = structuredClone(draft.ex);
    fn(ex);
    setDraft({ ...draft, ex });
  }
  const active =
    draft?.id &&
    (data.sessions[draft.id] ||
      data.sessions.Natural?.planned?.sources?.some((s) => s.id === draft.id));
  if (draft)
    return (
      <form
        className="mw routine-editor"
        onSubmit={(e) => {
          e.preventDefault();
          if (
            !draft.name.trim() ||
            !draft.ex.length ||
            draft.ex.some((x) => !x[0].trim() || !String(x[4]).trim())
          )
            return alert(
              "Informe o nome do treino, os exercícios e as repetições.",
            );
          const sheet = {
            name: draft.name.trim(),
            focus: draft.focus.trim(),
            ex: draft.ex.map(([n, g, w, s, r, t, ...extra]) => [
              n.trim(),
              g?.trim() || "Geral",
              w?.trim() || "—",
              Number(s),
              String(r).trim(),
              Number(t),
              ...extra,
            ]),
          };
          if (!draft.editKey)
            return save(draft.id || "custom_" + Date.now(), sheet);
          const match = weeklySheets(data).find(
            (d) => d.editKey === draft.editKey && !d.done && !d.current,
          );
          if (!match)
            return alert("A agenda mudou. Reabra a ficha para editar.");
          update((d) => {
            saveWeekly(d, draft.editKey, sheet);
          });
          setDraft(null);
          setTab("mine");
          window.scrollTo(0, 0);
        }}
      >
        <div className="mw-actions">
          <h1>
            {draft.editKey
              ? "Editar ficha do plano"
              : draft.id
                ? "Editar treino"
                : "Novo treino"}
          </h1>
          <button
            className="outline"
            type="button"
            onClick={() => {
              setDraft(null);
              window.scrollTo(0, 0);
            }}
          >
            Cancelar
          </button>
        </div>
        {draft.editKey && (
          <p>
            Ao salvar, esta ficha será atualizada no plano semanal.{" "}
            {draft.editKey.startsWith("combined:")
              ? "As fichas de origem ficam intactas."
              : "A edição vale para as próximas semanas com a mesma divisão."}
          </p>
        )}
        {active && (
          <p role="status">
            Você tem um treino em andamento. As alterações valem a partir do
            próximo treino.
          </p>
        )}
        <label>
          Nome do treino
          <input
            required
            className="formfield"
            placeholder="Ex. Segunda · Peito e tríceps"
            value={draft.name}
            onChange={(e) => setDraft({ ...draft, name: e.target.value })}
          />
        </label>
        <label>
          Objetivo ou observação
          <input
            className="formfield"
            placeholder="Opcional"
            value={draft.focus}
            onChange={(e) => setDraft({ ...draft, focus: e.target.value })}
          />
        </label>
        {draft.ex.map((item, i) => (
          <Exercise
            key={i}
            item={item}
            index={i}
            count={draft.ex.length}
            change={(col, value, group) =>
              editList((rows) => {
                rows[i][col] = value;
                if (group) rows[i][1] = group;
              })
            }
            move={(step) =>
              editList((rows) => {
                rows.splice(i + step, 0, rows.splice(i, 1)[0]);
              })
            }
            remove={() => editList((rows) => rows.splice(i, 1))}
          />
        ))}
        <button
          className="outline full"
          type="button"
          onClick={() => {
            editList((rows) => rows.push(blank()));
            requestAnimationFrame(() =>
              document
                .querySelector(".mw-ex:last-of-type")
                ?.scrollIntoView({ block: "center" }),
            );
          }}
        >
          <Plus size={17} /> Adicionar exercício
        </button>
        <div className="mw-save">
          <button type="submit" className="primary full">
            {draft.editKey ? "Salvar no plano" : "Salvar treino"}
          </button>
        </div>
      </form>
    );
  const week = tab === "mine" ? weeklySheets(data) : [];
  // A single linked sheet already has its own editable card.
  const generated = week.filter((d) => d.sources.length !== 1);
  const ids =
    tab === "models"
      ? Object.keys(choices)
      : Object.keys(data.customRoutines).reverse();
  const suggestionsLast =
    !data.natural && !data.sheetPlan?.active && ids.length > 0;
  const planCards = generated.length > 0 && (
    <>
      <h2>
        {data.sheetPlan?.active
          ? "Fichas combinadas"
          : data.natural
            ? "Fichas do plano semanal"
            : "Fichas sugeridas pelo plano semanal"}
      </h2>
      {generated.map(
        ({ slot, sheet, current, done, label, editKey, edited }) => (
          <section key={slot} className="card mw-card weekly-sheet">
            <small>
              {label} · {sheet.ex.length}{" "}
              {sheet.ex.length === 1 ? "exercício" : "exercícios"} ·{" "}
              {sheet.ex.reduce((n, row) => n + Number(row[3]), 0)} séries
            </small>
            <h2>{sheet.name}</h2>
            <p>{sheet.focus}</p>
            <ExerciseList r={sheet} />
            <CoachCard
              data={data}
              sheet={sheet}
              id={editKey}
              allSets={allSets}
            />
            <div className="mw-actions">
              {!done && (
                <button
                  className="primary"
                  disabled={!!data.sessions.Natural && !current}
                  onClick={() => startWeekly(slot)}
                >
                  <Play size={15} />
                  {current ? "Retomar" : "Iniciar plano"}
                </button>
              )}
              {!done && !current && editKey && (
                <button
                  className="outline"
                  onClick={() => {
                    setDraft({ ...structuredClone(sheet), editKey });
                    window.scrollTo(0, 0);
                  }}
                >
                  <Pencil size={15} />
                  Editar
                </button>
              )}
            </div>
            {edited && !done && !current && (
              <button
                className="outline full"
                onClick={() => {
                  if (
                    confirm(
                      "Remover as edições desta ficha e voltar ao treino gerado pelo plano?",
                    )
                  )
                    update((d) => {
                      delete d.weeklyEdits[editKey];
                    });
                }}
              >
                Restaurar treino gerado
              </button>
            )}
          </section>
        ),
      )}
    </>
  );
  return (
    <div className="mw">
      <div className="v-head">
        <h1>Treinos</h1>
        <button className="outline" onClick={catalog}>
          Biblioteca
        </button>
      </div>
      <div className="mw-tabs">
        {[
          ["mine", "Minhas fichas"],
          ["plan", "Plano semanal"],
          ["models", "Modelos"],
        ].map(([k, title]) => (
          <button
            className={tab === k ? "primary" : "outline"}
            key={k}
            aria-pressed={tab === k}
            onClick={() => setTab(k)}
          >
            {title}
          </button>
        ))}
      </div>
      {tab === "plan" ? (
        children
      ) : (
        <>
          {tab === "mine" ? (
            <>
              {!ids.length && !generated.length && (
                <section className="card">
                  <h2>Monte sua primeira ficha</h2>
                  <p>
                    Escolha os exercícios, defina séries e descansos ou copie um
                    treino da seção Modelos.
                  </p>
                </section>
              )}
              <button className="primary full" onClick={() => open(null)}>
                <Plus size={18} /> Criar treino
              </button>
              {!suggestionsLast && planCards}
              {!suggestionsLast && generated.length > 0 && ids.length > 0 && (
                <h2>Fichas pessoais</h2>
              )}
            </>
          ) : (
            <p>
              Escolha um treino pronto para iniciar ou faça uma cópia para
              adaptar à sua rotina.
            </p>
          )}
          {ids.map((id) => {
            const r = available[id],
              session =
                data.sessions[id] ||
                (data.sessions.Natural?.planned?.sources?.some(
                  (s) => s.id === id,
                )
                  ? data.sessions.Natural
                  : null);
            return (
              <section className="card mw-card" key={id}>
                <small>
                  {session
                    ? "Em andamento"
                    : choices[id]
                      ? "Treino " + id
                      : "Personalizado"}{" "}
                  · {r.ex.length}{" "}
                  {r.ex.length === 1 ? "exercício" : "exercícios"} ·{" "}
                  {r.ex.reduce((n, e) => n + Number(e[3]), 0)} séries
                </small>
                <h2>{r.name}</h2>
                {r.focus && <p>{r.focus}</p>}
                {session?.routineName && (
                  <p>
                    A ficha atualizada será usada após finalizar{" "}
                    {session.routineName}.
                  </p>
                )}
                <ExerciseList r={r} />
                <CoachCard data={data} sheet={r} id={id} allSets={allSets} />
                {tab === "mine" && (
                  <SheetLink week={week} {...{ data, id, update, setTab }} />
                )}
                <div className="mw-actions">
                  <button className="primary" onClick={() => start(id)}>
                    <Play size={15} />
                    {session
                      ? "Retomar"
                      : nextSheet(data, id) >= 0
                        ? "Iniciar plano"
                        : "Iniciar"}
                  </button>
                  <button className="outline" onClick={() => open(id)}>
                    <Pencil size={15} /> Editar
                  </button>
                  <button
                    className="outline"
                    aria-label="Duplicar treino"
                    onClick={() => open(id, true)}
                  >
                    <Copy size={16} />
                  </button>
                  {data.customRoutines[id] && !session && (
                    <button
                      className="outline"
                      aria-label={
                        choices[id] ? "Restaurar padrão" : "Excluir treino"
                      }
                      onClick={() => remove(id)}
                    >
                      {choices[id] ? "Restaurar" : <Trash2 size={16} />}
                    </button>
                  )}
                </div>
              </section>
            );
          })}
          {suggestionsLast && planCards}
        </>
      )}
    </div>
  );
}
