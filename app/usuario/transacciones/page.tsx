import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { ApiError, requireEndUser } from "../../lib/admin-api";
import { transactionsQuery, transactionsQueryString, type TransactionsParams, type MerchantsPage } from "../../lib/transactions";
import { getMerchants, getTransactions } from "../../lib/transactions-api";
import { AccessNotice } from "../../ui/access-notice";
import { PageHeading } from "../../ui/admin/page-heading";
import { RefreshButton } from "../../ui/refresh-button";
import { UserShell } from "../../ui/user/user-shell";
import { TransactionsWorkspace } from "../../ui/user/transactions-workspace";

export const metadata: Metadata = { title: "Mis transacciones | FraudeFin" };
type SearchParams = Promise<TransactionsParams>;

async function loadTransactions(searchParams: SearchParams) {
  try {
    const user = await requireEndUser();
    if (!user.clienteId) return { kind: "unassociated" as const, email: user.email };
    let query;
    try { query = transactionsQuery(await searchParams); } catch { return { kind: "invalid" as const, email: user.email }; }
    const data = await getTransactions(user.token, user.clienteId, query);
    let merchants: MerchantsPage | null = null;
    let merchantsError = "";
    try { merchants = await getMerchants(user.token); }
    catch (error) {
      if (error instanceof ApiError && (error.status === 401 || error.status === 403)) throw error;
      merchantsError = "No se pudo cargar el catálogo de comercios. Pulsa Actualizar para volver a consultarlo.";
    }
    return { kind: "ready" as const, email: user.email, clienteId: user.clienteId, data, query, merchants, merchantsError };
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) redirect("/");
    return { kind: "error" as const, status: error instanceof ApiError ? error.status : undefined };
  }
}

async function Transactions({ searchParams }: { searchParams: SearchParams }) {
  const result = await loadTransactions(searchParams);
  if (result.kind === "error") return <AccessNotice status={result.status} title={result.status === 400 || result.status === 409 ? "La asociación con tu cliente cambió. Actualiza o contacta al administrador." : "No pudimos cargar las transacciones"} allowedRole="usuarios finales" />;
  if (result.kind === "invalid") return <UserShell email={result.email}><p className="form-message error" role="alert">Filtros no válidos. Revisa las fechas, el resultado y la búsqueda (máximo 80 caracteres).</p><Link className="text-link" href="/usuario/transacciones">Limpiar filtros</Link></UserShell>;
  if (result.kind === "unassociated") return <UserShell email={result.email}><PageHeading title="Mis transacciones" description="Consulta, agrega o analiza tus transacciones." /><p className="form-message error" role="status">Tu cuenta aún no está asociada a un cliente. Contacta al administrador para poder consultar, registrar o importar transacciones.</p><RefreshButton /></UserShell>;
  return <UserShell email={result.email}>
    <PageHeading title="Mis transacciones" description="Consulta, agrega o analiza tus transacciones."><RefreshButton /></PageHeading>
    <TransactionsWorkspace key={`${result.clienteId}:${transactionsQueryString(result.query, true)}`} data={result.data} query={result.query} merchants={result.merchants} merchantsError={result.merchantsError} />
  </UserShell>;
}

export default function TransactionsPage({ searchParams }: { searchParams: SearchParams }) {
  return <Suspense fallback={<div className="admin-access-notice" role="status">Verificando acceso y cargando transacciones…</div>}><Transactions searchParams={searchParams} /></Suspense>;
}
