export const roleLabels = {
  USUARIO_FINAL: "Usuario final",
  OPERADOR: "Operador",
  ADMINISTRADOR: "Administrador",
} as const;

export type UserRole = keyof typeof roleLabels;
export type AdminUser = {
  id: string;
  email: string;
  rol: UserRole;
  activo: boolean;
  clienteId: string | null;
  creadoEn?: string;
};
export type UsersPage = { items: AdminUser[]; total: number; page: number; limit: number };
export type UsersQuery = { page: number; limit: number; buscar: string };
export type Client = { id: string; nombre: string; apellido: string };
export type ClientsPage = { items: Client[]; total: number; page: number; limit: number };

export function isUserId(value: unknown): value is string {
  return typeof value === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
}

export function isUserRole(value: unknown): value is UserRole {
  return typeof value === "string" && Object.hasOwn(roleLabels, value);
}

export function parseUser(value: unknown): AdminUser {
  if (!value || typeof value !== "object") throw new Error("Invalid user response");
  const user = value as AdminUser;
  if (!isUserId(user.id) || typeof user.email !== "string" || !isUserRole(user.rol) ||
    typeof user.activo !== "boolean" || (user.clienteId !== null && !isUserId(user.clienteId))) throw new Error("Invalid user response");
  return { id: user.id, email: user.email, rol: user.rol, activo: user.activo, clienteId: user.clienteId,
    ...(typeof user.creadoEn === "string" ? { creadoEn: user.creadoEn } : {}) };
}

export function parseUsersPage(value: unknown): UsersPage {
  if (!value || typeof value !== "object") throw new Error("Invalid users page");
  const data = value as UsersPage;
  if (!Array.isArray(data.items) || !Number.isSafeInteger(data.total) || data.total < 0 ||
    !Number.isSafeInteger(data.page) || data.page < 1 || !Number.isSafeInteger(data.limit) || data.limit < 1 || data.limit > 100) throw new Error("Invalid users page");
  return { items: data.items.map(parseUser), total: data.total, page: data.page, limit: data.limit };
}

export function usersQuery(params: { page?: string | string[]; buscar?: string | string[] }): UsersQuery {
  if ((params.page !== undefined && (typeof params.page !== "string" || !/^[1-9]\d*$/.test(params.page))) ||
    (params.buscar !== undefined && typeof params.buscar !== "string")) throw new Error("Filtros no válidos.");
  const page = Number(params.page ?? "1");
  const buscar = typeof params.buscar === "string" ? params.buscar.trim() : "";
  if (!Number.isSafeInteger(page) || buscar.length > 80) throw new Error("La búsqueda admite hasta 80 caracteres y la página debe ser un entero positivo.");
  return { page, limit: 20, buscar };
}

export function usersHref(page: number, buscar: string) {
  const query = new URLSearchParams({ page: String(page) });
  if (buscar) query.set("buscar", buscar);
  return `/admin/usuarios?${query}`;
}

export function parseClientsPage(value: unknown): ClientsPage {
  if (!value || typeof value !== "object") throw new Error("Invalid clients response");
  const data = value as ClientsPage;
  if (!Array.isArray(data.items) || !Number.isSafeInteger(data.total) || data.total < 0 ||
    !Number.isSafeInteger(data.page) || data.page < 1 || !Number.isSafeInteger(data.limit) || data.limit < 1 || data.limit > 100) throw new Error("Invalid clients page");
  const items = data.items.map(parseClient);
  return { items, total: data.total, page: data.page, limit: data.limit };
}

export function parseClient(value: unknown): Client {
  if (!value || typeof value !== "object") throw new Error("Invalid client");
  const client = value as Client;
  if (!isUserId(client.id) || typeof client.nombre !== "string" || typeof client.apellido !== "string") throw new Error("Invalid client");
  return { id: client.id, nombre: client.nombre, apellido: client.apellido };
}
