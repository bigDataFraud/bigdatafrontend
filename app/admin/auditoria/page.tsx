import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { ApiError, requireAdministrator } from "../../lib/admin-api";
import { auditQuery, type AuditParams } from "../../lib/audit";
import { getAudit } from "../../lib/audit-api";
import { Icon } from "../../ui/app-icon";
import { AdminError } from "../../ui/admin/admin-error";
import { AdminShell } from "../../ui/admin/admin-shell";
import { AuditWorkspace } from "../../ui/admin/audit-workspace";
import { PageHeading } from "../../ui/admin/page-heading";

export const metadata: Metadata = { title: "Auditoría | FraudeFin" };
type SearchParams = Promise<AuditParams>;

async function loadAudit(searchParams: SearchParams) {
  try {
    const admin = await requireAdministrator();
    let query;
    try { query = auditQuery(await searchParams); }
    catch { return { kind: "invalid" as const, email: admin.email }; }
    return { kind: "ready" as const, admin: { id: admin.id, email: admin.email }, query, data: await getAudit(admin.token, query) };
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) redirect("/");
    return { kind: "error" as const, status: error instanceof ApiError ? error.status : undefined };
  }
}

async function Audit({ searchParams }: { searchParams: SearchParams }) {
  const result = await loadAudit(searchParams);
  if (result.kind === "error") return <AdminError status={result.status} title="No pudimos cargar la auditoría" />;
  if (result.kind === "invalid") return <AdminShell email={result.email} activePath="/admin/auditoria"><p className="form-message error" role="alert">Filtros no válidos. Revisa el rango de fechas, la página y la búsqueda (máximo 80 caracteres).</p><Link className="text-link" href="/admin/auditoria?desde=&hasta=">Limpiar filtros</Link></AdminShell>;
  return <AdminShell email={result.admin.email} activePath="/admin/auditoria" className="audit-main">
    <PageHeading title="Auditoría" description="Consulta el registro de acciones y eventos del sistema." icon={<Icon name="document" />} />
    <AuditWorkspace key={`${result.query.page}:${result.query.desde}:${result.query.hasta}:${result.query.buscar}`} data={result.data} query={result.query} admin={result.admin} />
  </AdminShell>;
}

export default function AuditPage({ searchParams }: { searchParams: SearchParams }) {
  return <Suspense fallback={<div className="admin-access-notice" role="status">Verificando acceso y cargando auditoría…</div>}><Audit searchParams={searchParams} /></Suspense>;
}
