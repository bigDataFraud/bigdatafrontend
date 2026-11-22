import "server-only";

import { apiRequest } from "./admin-api";
import { parseClientsPage, parseUsersPage, type UsersQuery } from "./users";

export async function getUsers(token: string, query: UsersQuery) {
  const params = new URLSearchParams({ page: String(query.page), limit: String(query.limit) });
  if (query.buscar) params.set("buscar", query.buscar);
  return parseUsersPage(await apiRequest(`/admin/usuarios?${params}`, token));
}

export async function getClients(token: string, query: UsersQuery) {
  const params = new URLSearchParams({ page: String(query.page), limit: String(query.limit) });
  if (query.buscar) params.set("buscar", query.buscar);
  return parseClientsPage(await apiRequest(`/admin/clientes?${params}`, token));
}
