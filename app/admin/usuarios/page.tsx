import type { Metadata } from "next";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { ApiError, requireAdministrator } from "../../lib/admin-api";
import { getUsers } from "../../lib/users-api";
import { usersQuery } from "../../lib/users";
import { Icon } from "../../ui/app-icon";
import { AdminError } from "../../ui/admin/admin-error";
import { AdminShell } from "../../ui/admin/admin-shell";
import { PageHeading } from "../../ui/admin/page-heading";
import { UsersSearch } from "../../ui/admin/users-search";
import { UsersWorkspace } from "../../ui/admin/users-workspace";

export const metadata: Metadata = { title: "Usuarios | FraudeFin" };
type SearchParams = Promise<{ page?: string | string[]; buscar?: string | string[] }>;

async function loadUsers(searchParams: SearchParams) {
  try {
    const admin = await requireAdministrator();
    let query;
    try { query = usersQuery(await searchParams); }
    catch { return { kind: "invalid" as const, email: admin.email }; }
    const data = await getUsers(admin.token, query);
    return { kind: "ready" as const, admin, query, data };
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) redirect("/");
    return { kind: "error" as const, status: error instanceof ApiError ? error.status : undefined };
  }
}

async function Users({ searchParams }: { searchParams: SearchParams }) {
  const result = await loadUsers(searchParams);
  if (result.kind === "error") return <AdminError status={result.status} title="No pudimos cargar los usuarios" />;
  if (result.kind === "invalid") return <AdminShell email={result.email} activePath="/admin/usuarios"><p className="form-message error" role="alert">Filtros no válidos. Busca por correo (máximo 80 caracteres).</p><UsersSearch buscar="" /></AdminShell>;
  return <AdminShell email={result.admin.email} activePath="/admin/usuarios" className="users-main">
    <PageHeading icon={<Icon name="users" />} title="Usuarios" description="Gestiona los usuarios del sistema de detección de fraude financiero." />
    <UsersWorkspace key={`${result.query.page}:${result.query.buscar}`} data={result.data} adminId={result.admin.id} buscar={result.query.buscar} />
  </AdminShell>;
}

export default function UsersPage({ searchParams }: { searchParams: SearchParams }) {
  return <Suspense fallback={<div className="admin-access-notice" role="status">Verificando acceso y cargando usuarios…</div>}><Users searchParams={searchParams} /></Suspense>;
}
