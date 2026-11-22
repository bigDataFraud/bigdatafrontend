"use client";

import { useActionState, useState } from "react";
import { closeCase, type CloseCaseState } from "../../actions/cases";
import type { CaseResolution } from "../../lib/cases";
import { FormMessage } from "../form-message";
import { SubmitButton } from "../submit-button";

const initialState: CloseCaseState = { status: "idle", message: "" };
const resolutions: CaseResolution[] = ["Fraude confirmado", "Falso positivo"];

export function CloseCaseForm({ caseId }: { caseId: string }) {
  const [state, action, pending] = useActionState(closeCase, initialState);
  const [resolution, setResolution] = useState("");
  const [comment, setComment] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const complete = state.status === "success";
  return <form action={action} className="close-case-form" aria-busy={pending}>
    <input type="hidden" name="id" value={caseId} />
    <fieldset disabled={pending || complete}><legend>Resolución</legend>
      <div className="case-resolution-options">{resolutions.map((value) => <label key={value}><input type="radio" name="resolucion" value={value} checked={resolution === value} onChange={() => setResolution(value)} required />{value}</label>)}</div>
      <label className="field-label" htmlFor="case-comment">Comentario obligatorio <span aria-hidden="true">*</span></label>
      <textarea id="case-comment" name="comentario" value={comment} onChange={(event) => setComment(event.target.value)} placeholder="Describe la decisión y su justificación…" maxLength={2000} required rows={4} aria-describedby="case-comment-hint" />
      <p id="case-comment-hint" className="field-hint">{comment.length}/2000 caracteres. Incluye la justificación de la resolución.</p>
      <label className="confirmation-field"><input type="checkbox" name="confirmar" checked={confirmed} onChange={(event) => setConfirmed(event.target.checked)} required /><span>Confirmo que el cierre es definitivo. El caso no podrá reabrirse.</span></label>
    </fieldset>
    <FormMessage {...state} />
    <div className="case-close-buttons"><SubmitButton pending={pending} disabled={complete} pendingLabel="Cerrando caso…" className="save-button">{complete ? "Caso cerrado" : "Cerrar caso"}</SubmitButton></div>
  </form>;
}
