import type { Metadata } from "next";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { ApiError, getAdminMetrics, getDailyAlerts, requireAdministrator } from "../../lib/admin-api";
import { defaultRange, summarizeMetrics, validateRange, type DailyAlerts, type DateRange } from "../../lib/metrics";
import { AdminShell } from "../../ui/admin/admin-shell";
import { AdminError } from "../../ui/admin/admin-error";
import { PageHeading } from "../../ui/admin/page-heading";
import { AlertsChart } from "../../ui/admin/alerts-chart";
import { MetricCard } from "../../ui/admin/metric-card";
import { ModelCard } from "../../ui/admin/model-card";
import { Panel } from "../../ui/admin/panel";
import { PeriodFilter } from "../../ui/admin/period-filter";

export const metadata: Metadata = { title: "Métricas de detección | FraudeFin" };
type SearchParams = Promise<{ desde?: string | string[]; hasta?: string | string[] }>;

async function loadDashboard(searchParams: SearchParams) {
  try {
    const { token, email } = await requireAdministrator();
    const params = await searchParams;
    const defaults = defaultRange();
    const range: DateRange = {
      desde: typeof params.desde === "string" ? params.desde : defaults.desde,
      hasta: typeof params.hasta === "string" ? params.hasta : defaults.hasta,
    };
    const validation = validateRange(range);
    if (validation) return { kind: "invalid" as const, email, range, validation };
    const { metrics, activeModel } = await getAdminMetrics(token, range);
    let points: DailyAlerts[] | null = null;
    let chartError = "";
    try {
      points = await getDailyAlerts(token, range);
    } catch (error) {
      if (error instanceof ApiError && (error.status === 401 || error.status === 403)) throw error;
      chartError = error instanceof ApiError && error.status === 429 ? "Se alcanzó el límite de consultas. Espera un minuto y vuelve a aplicar el período." : "No se pudo cargar la evolución diaria. Vuelve a aplicar el período para intentarlo de nuevo.";
    }
    return { kind: "ready" as const, email, range, metrics, activeModel, points, chartError };
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) redirect("/");
    return { kind: "error" as const, status: error instanceof ApiError ? error.status : undefined };
  }
}

async function Dashboard({ searchParams }: { searchParams: SearchParams }) {
  const data = await loadDashboard(searchParams);
  if (data.kind === "error") return <AdminError status={data.status} title="No pudimos cargar las métricas" />;
  if (data.kind === "invalid") return <AdminShell email={data.email} activePath="/admin/metricas"><PeriodFilter range={data.range} /><p className="form-message error" role="alert">{data.validation}</p></AdminShell>;
  const { email, range, metrics, activeModel, points, chartError } = data;
  const summary = summarizeMetrics(metrics);
  const number = new Intl.NumberFormat("es-CO");
  return (
      <AdminShell email={email} activePath="/admin/metricas">
          <PageHeading title="Métricas de detección" description="Resumen del análisis de transacciones y resultados del modelo."><PeriodFilter range={range} /></PageHeading>
          <div className="metric-grid">
            <MetricCard icon="layers" value={number.format(summary.analyzed)} label="Transacciones analizadas" />
            <MetricCard icon="warning" value={number.format(summary.alerts)} label="Alertas generadas" />
            <MetricCard icon="percent" value={summary.rate === null ? "—" : `${new Intl.NumberFormat("es-CO", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(summary.rate)} %`} label="Tasa de alerta (sobre analizadas)" />
            <MetricCard icon="shield-check" value={number.format(summary.confirmed)} label="Fraudes confirmados" />
            <MetricCard icon="circle-x" value={number.format(summary.falsePositives)} label="Falsos positivos" />
          </div>
          <div className="dashboard-panels">
            <Panel title="Evolución de alertas" description="Alertas generadas por día en el período seleccionado.">
              {points ? <AlertsChart points={points} /> : <p className="form-message error" role="alert">{chartError}</p>}
            </Panel>
            <ModelCard model={activeModel} />
          </div>
          {summary.analyzed === 0 && <p className="panel-note">No hay transacciones analizadas en este período. La tasa de alerta no está disponible.</p>}
      </AdminShell>
  );
}

export default function MetricsPage({ searchParams }: { searchParams: SearchParams }) {
  return <Suspense fallback={<div className="admin-access-notice" role="status">Verificando acceso y cargando métricas…</div>}><Dashboard searchParams={searchParams} /></Suspense>;
}
