import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { ApiError, requireOperator } from "../../lib/admin-api";
import { casesHref, casesQuery, type CasesParams, type CaseDetail } from "../../lib/cases";
import { getCaseDetail, getCases } from "../../lib/cases-api";
import { AccessNotice } from "../../ui/access-notice";
import { PageHeading } from "../../ui/admin/page-heading";
import { RefreshButton } from "../../ui/refresh-button";
import { OperatorShell } from "../../ui/operator/operator-shell";
import { CasesFilters } from "../../ui/operator/cases-filters";
import { CasesTable } from "../../ui/operator/cases-table";
import { CaseDetailPanel } from "../../ui/operator/case-detail-panel";

export const metadata: Metadata = { title: "Bandeja de alertas | FraudeFin" };
type SearchParams = Promise<CasesParams>;

async function loadInbox(searchParams: SearchParams) {
  try {
    const operator = await requireOperator();
    let query;
    try { query = casesQuery(await searchParams); }
    catch { return { kind: "invalid" as const, email: operator.email }; }
    const data = await getCases(operator.token, query);
    // Persist the selected UUID in the URL so closure refreshes retain the
    // closed detail instead of silently selecting the next open case.
    if (!query.caso && data.items.length) return { kind: "select" as const, href: casesHref(query, data.items[0].id) };
    let detail: CaseDetail | null = null;
    let detailError = "";
    if (query.caso) {
      try { detail = await getCaseDetail(operator.token, query.caso); }
      catch (error) {
        if (error instanceof ApiError && (error.status === 401 || error.status === 403)) throw error;
        detailError = error instanceof ApiError && error.status === 404 ? "El caso seleccionado no existe o ya no está disponible." :
          error instanceof ApiError && error.status === 429 ? "Se alcanzó el límite de consultas. Espera un minuto antes de actualizar." :
          "No pudimos cargar el caso seleccionado. Pulsa Actualizar para volver a consultarlo.";
      }
    }
    return { kind: "ready" as const, email: operator.email, query, data, detail, detailError };
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) redirect("/");
    return { kind: "error" as const, status: error instanceof ApiError ? error.status : undefined };
  }
}

async function Inbox({ searchParams }: { searchParams: SearchParams }) {
  const result = await loadInbox(searchParams);
  if (result.kind === "error") return <AccessNotice status={result.status} title="No pudimos cargar la bandeja de alertas" allowedRole="operadores; el rol administrador no incluye este permiso" />;
  if (result.kind === "select") redirect(result.href);
  if (result.kind === "invalid") return <OperatorShell email={result.email}><p className="form-message error" role="alert">Los filtros o el ID de caso no son válidos. Revisa las fechas, la página y la búsqueda (máximo 80 caracteres).</p><Link href="/operador/alertas" className="text-link">Limpiar filtros</Link></OperatorShell>;
  return <OperatorShell email={result.email}>
    <PageHeading title="Bandeja de alertas" description="Casos abiertos con posibles fraudes para análisis y resolución."><RefreshButton /></PageHeading>
    <CasesFilters query={result.query} />
    <div className="alerts-layout"><CasesTable data={result.data} query={result.query} /><CaseDetailPanel detail={result.detail} error={result.detailError} /></div>
  </OperatorShell>;
}

export default function AlertsPage({ searchParams }: { searchParams: SearchParams }) {
  return <Suspense fallback={<div className="admin-access-notice" role="status">Verificando acceso y cargando alertas…</div>}><Inbox searchParams={searchParams} /></Suspense>;
}
