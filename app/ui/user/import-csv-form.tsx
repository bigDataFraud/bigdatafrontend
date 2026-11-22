"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { importTransactions, type UploadState } from "../../actions/transactions";
import { CSV_COLUMNS, importHref, type ImportView } from "../../lib/transactions";
import { CsvDropzone } from "../csv-dropzone";
import { FormMessage } from "../form-message";
import { SubmitButton } from "../submit-button";
import { ImportProgress } from "./import-progress";

const initialState: UploadState = { status: "idle", message: "" };

export function ImportCsvForm({ clienteId, initial = null, rowsPage = 1, jobError = "", onReset }: { clienteId: string; initial?: ImportView | null; rowsPage?: number; jobError?: string; onReset?: () => void }) {
  const [state, action, pending] = useActionState(importTransactions, initialState);
  const [fileError, setFileError] = useState("");
  const router = useRouter();
  const navigated = useRef("");
  useEffect(() => {
    if (state.receipt && navigated.current !== state.receipt.id) {
      navigated.current = state.receipt.id;
      router.replace(importHref(state.receipt.id), { scroll: false });
    }
  }, [state.receipt, router]);
  const id = jobError ? undefined : initial?.job.id ?? state.receipt?.id;
  const receipt = state.receipt?.id === id ? state.receipt : undefined;
  return <div className="csv-import-workspace">
    <section className="dashboard-panel csv-upload-panel">
      <form action={action} aria-busy={pending} className="csv-upload-form">
        <CsvDropzone disabled={pending || state.status === "success"} onValidation={setFileError} />
        <FormMessage status="error" message={fileError} /><FormMessage {...state} />
        <div className="csv-upload-buttons"><SubmitButton pending={pending} disabled={state.status === "success" || !!fileError} pendingLabel="Importando…" className="save-button">Importar archivo</SubmitButton>{onReset && (id || state.status === "success") && <button type="button" className="secondary-button" disabled={pending} onClick={onReset}>Importar otro archivo</button>}</div>
      </form>
      <details className="csv-format-help"><summary>Formato requerido y cliente autorizado</summary><p>Todas las filas deben pertenecer a tu cliente:</p><code className="csv-client">{clienteId}</code><p>Cabecera exacta (el orden puede variar):</p><code className="csv-header">{CSV_COLUMNS}</code><p>CSV UTF-8 separado por comas, hasta 10.000 filas y 5 MiB. Monto positivo, sin separador de miles y con máximo dos decimales. Comercio existente y categoría exacta.</p><p>Fecha ISO con segundos; sin offset se interpreta como hora de Colombia. No se permiten fechas futuras.</p></details>
      <p className="panel-note">No reenvíes un archivo tras un corte de conexión sin comprobar antes el resultado; repetirlo crea otra importación.</p>
    </section>
    {jobError && <p className="form-message error" role="alert">{jobError}</p>}
    {id && <ImportProgress key={`${id}:${rowsPage}`} id={id} initial={initial} page={rowsPage} receipt={receipt} fileName={receipt ? state.fileName : undefined} />}
  </div>;
}
