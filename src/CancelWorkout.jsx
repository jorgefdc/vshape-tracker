import React, { useId, useRef } from "react";
import { XCircle } from "lucide-react";

export default function CancelWorkout({ name, session, onDiscard }) {
  const dialog = useRef(null);
  const title = useId();
  const count = Object.values(session.sets || {}).filter(set => set.done).length;
  return (
    <>
      <button className="cancel-workout" type="button" onClick={() => dialog.current.showModal()}>
        <XCircle size={16} aria-hidden="true" /> Cancelar treino
      </button>
      <dialog ref={dialog} className="cancel-dialog" aria-labelledby={title}>
        <h2 id={title}>Cancelar treino?</h2>
        <strong>{name}</strong>
        <p>
          {count > 0 && (count === 1 ? "Você concluiu 1 série. " : `Você concluiu ${count} séries. `)}
          As séries e alterações desta sessão serão descartadas. A ficha salva e o histórico serão mantidos.
        </p>
        {session.planned && <p>O treino continuará pendente no plano semanal.</p>}
        <button className="primary full" type="button" onClick={() => dialog.current.close()}>
          Continuar treino
        </button>
        <button className="outline full" type="button" onClick={() => {
          dialog.current.close();
          onDiscard();
        }}>
          Descartar sessão
        </button>
      </dialog>
    </>
  );
}
