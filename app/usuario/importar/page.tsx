import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { ApiError, requireEndUser } from "../../lib/admin-api";
import { isUUID, type ImportView } from "../../lib/transactions";
import { getImportView } from "../../lib/transactions-api";
import { transactionErrorMessage } from "../../lib/transaction-errors";
import { AccessNotice } from "../../ui/access-notice";
import { PageHeading } from "../../ui/admin/page-heading";
import { RefreshButton } from "../../ui/refresh-button";
import { CsvImportWorkspace } from "../../ui/user/csv-import-workspace";
import { UserShell } from "../../ui/user/user-shell";

export const metadata: Metadata = { title: "Importar CSV | FraudeFin" };
type SearchParams = Promise<{ importacion?: string | string[]; page?: string | string[] }>;

async function loadImport(searchParams: SearchParams) {
  try {
    const user = await requireEndUser();
    if (!user.clienteId) return { kind: "unassociated" as const, email: user.email };
    const query = await searchParams;
    const id = query.importacion;
    const page = query.page ?? "1";
    if ((id !== undefined && !isUUID(id)) || typeof page !== "string" || !/^[1-9]\d*$/.test(page) || !Number.isSafeInteger(Number(page))) return { kind: "invalid" as const, email: user.email };
    let initial: ImportView | null = null;
    let jobError = "";
    if (id) {
      try { initial = await getImportView(user.token, id, Number(page)); }
      catch (error) {
        if (error instanceof ApiError && (error.status === 401 || error.status === 403)) throw error;
        jobError = transactionErrorMessage(error);
      }
    }
    return { kind: "ready" as const, email: user.email, clienteId: user.clienteId, initial, rowsPage: Number(page), jobError };
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) redirect("/");
    return { kind: "error" as const, status: error instanceof ApiError ? error.status : undefined };
  }
}

async function Import({ searchParams }: { searchParams: SearchParams }) {
  const result = await loadImport(searchParams);
  if (result.kind === "error") return <AccessNotice status={result.status} title="No pudimos cargar la importación" allowedRole="usuarios finales" />;
  if (result.kind === "invalid") return <UserShell email={result.email} activePath="/usuario/importar"><p className="form-message error" role="alert">El ID de importación o la página no son válidos.</p><Link href="/usuario/importar" className="text-link">Limpiar selección</Link></UserShell>;
  return <UserShell email={result.email} activePath="/usuario/importar" className="csv-import-main">
    <PageHeading title="Importar CSV" description="Carga un archivo con tus transacciones para analizarlas automáticamente."><RefreshButton /></PageHeading>
    {result.kind === "unassociated" ? <p className="form-message error" role="status">Tu cuenta aún no está asociada a un cliente. Contacta al administrador antes de importar transacciones.</p> :
      <CsvImportWorkspace key={result.clienteId} clienteId={result.clienteId} initial={result.initial} rowsPage={result.rowsPage} jobError={result.jobError} />}
  </UserShell>;
}

export default function ImportPage({ searchParams }: { searchParams: SearchParams }) {
  return <Suspense fallback={<div className="admin-access-notice" role="status">Verificando acceso y cargando importación…</div>}><Import searchParams={searchParams} /></Suspense>;
}
