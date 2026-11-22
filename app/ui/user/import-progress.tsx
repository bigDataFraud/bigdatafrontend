"use client";

import { useCallback, useMemo } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { importHref, importSummary, parseImportView, type ImportView, type ImportReceipt } from "../../lib/transactions";
import { formatCaseDate } from "../../lib/cases";
import { Icon } from "../app-icon";
import { MetricCard } from "../admin/metric-card";
import { useResourcePolling } from "../use-resource-polling";
import { ImportRejections } from "./import-rejections";
import { ImportRows } from "./import-rows";

const isPending = (view: ImportView | null) => !view || view.job.estado === "pendiente";

export function ImportProgress({ id, initial = null, receipt, fileName, page = 1 }: { id: string; initial?: ImportView | null; receipt?: ImportReceipt; fileName?: string; page?: number }) {
  const router = useRouter();
  const settled = useCallback(() => router.refresh(), [router]);
  const source = useMemo(() => initial?.job.id === id ? initial : null, [initial, id]);
  const { value, message } = useResourcePolling<ImportView | null>({ initial: source, url: `/api/importaciones/${id}?filas=1&page=${page}`, parse: parseImportView, isPending, onSettled: settled });
  const job = value?.job;
  const summary = job ? importSummary(job, value?.rows ?? null) : null;
  const completed = (job?.estado ?? receipt?.estado) === "completada";
  const errors = job?.errores ?? receipt?.errores ?? [];
  const number = new Intl.NumberFormat("es-CO");
  return <section className="dashboard-panel csv-summary-panel" aria-label="Resultado de la importación">
    <div className="csv-summary-heading"><Icon name={completed ? "circle-check" : "clock"} /><div><h2>{completed ? "Importación terminada" : "Importación en proceso"}</h2>
      <p>{fileName ? `Archivo: ${fileName}` : "El nombre del archivo no se conserva en la API."}</p>
      {job?.creadoEn && <p>Registrada: {formatCaseDate(job.creadoEn)} (Colombia)</p>}
      <p className="import-id">ID: {id}</p>
    </div></div>
    {message && <p className="form-message error" role="status">{message}</p>}
    <div className="import-summary-cards">
      <MetricCard icon="document" value={summary ? number.format(summary.processed) : "—"} label="Procesadas" className="import-stat-processed" />
      <MetricCard icon="warning" value={summary?.alerts !== null && summary?.alerts !== undefined ? number.format(summary.alerts) : "—"} label={summary?.alertsAreGlobal ? "Con alerta" : "Con alerta (esta página)"} className="import-stat-alerts" />
      <MetricCard icon="circle-x" value={number.format(summary?.rejected ?? receipt?.rechazadas ?? 0)} label="Rechazadas" className="import-stat-rejected" />
    </div>
    <p className="panel-note" role="status">{summary ? `${job?.total} filas · ${summary.pending} pendientes · ${summary.analysisErrors} errores de análisis.` : "Consultando el procesamiento de las filas aceptadas…"} «Procesadas» incluye analizadas y errores de análisis, no rechazos.</p>
    {!summary?.alertsAreGlobal && <p className="panel-note">El conteo de alertas corresponde solo a esta página; la API no ofrece un total global por importación.</p>}
    <details className="import-counts-help"><summary>Cómo interpretar los resultados</summary><p className="panel-note">Una importación completada puede contener errores. Las alertas se cuentan a partir de las predicciones de las filas consultadas, no de los estados de procesamiento. La API informa la fecha de registro, no la de finalización.</p></details>
    <ImportRejections errors={errors} />
    {value && <ImportRows data={value.rows} jobId={id} />}
    <Link href={importHref(id, page)} className="text-link import-permalink" prefetch={false}>Enlace a esta importación</Link>
  </section>;
}
