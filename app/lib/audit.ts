export type AuditEntry = {
  id: string;
  actor: string;
  accion: string;
  elemento: string;
  detalles: Record<string, unknown>;
  fecha: string;
};
export type AuditPage = { items: AuditEntry[]; total: number; page: number; limit: number };
export type AuditQuery = { page: number; limit: number; desde: string; hasta: string; buscar: string };
export type AuditParams = Partial<Record<"page" | "desde" | "hasta" | "buscar", string | string[]>>;

function isDate(value: string) {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && Number.isFinite(Date.parse(`${value}T12:00:00Z`)) &&
    new Date(`${value}T12:00:00Z`).toISOString().slice(0, 10) === value;
}

export function auditQuery(params: AuditParams, now = new Date()): AuditQuery {
  for (const key of ["page", "desde", "hasta", "buscar"] as const) {
    if (params[key] !== undefined && typeof params[key] !== "string") throw new Error("Filtros no válidos.");
  }
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Bogota", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
  const defaults = params.desde === undefined && params.hasta === undefined;
  const desde = (params.desde as string | undefined) ?? (defaults ? today : "");
  const hasta = (params.hasta as string | undefined) ?? (defaults ? today : "");
  const pageValue = (params.page as string | undefined) ?? "1";
  const buscar = ((params.buscar as string | undefined) ?? "").trim();
  if (!/^[1-9]\d*$/.test(pageValue) || !Number.isSafeInteger(Number(pageValue)) ||
    (desde && !isDate(desde)) || (hasta && !isDate(hasta)) || (desde && hasta && desde > hasta) || buscar.length > 80) {
    throw new Error("Selecciona fechas válidas en orden, una página positiva y una búsqueda de hasta 80 caracteres.");
  }
  return { page: Number(pageValue), limit: 20, desde, hasta, buscar };
}

export function auditQueryString(query: AuditQuery): string {
  const params = new URLSearchParams({ page: String(query.page), limit: String(query.limit) });
  if (query.desde) params.set("desde", query.desde);
  if (query.hasta) params.set("hasta", query.hasta);
  if (query.buscar) params.set("buscar", query.buscar);
  return params.toString();
}

export function auditHref(page: number, query: AuditQuery) {
  // Preserve explicitly empty dates; omitting both would reset to today's events.
  const params = new URLSearchParams({ page: String(page), desde: query.desde, hasta: query.hasta });
  if (query.buscar) params.set("buscar", query.buscar);
  return `/admin/auditoria?${params}`;
}

export function parseAuditPage(value: unknown): AuditPage {
  if (!value || typeof value !== "object") throw new Error("Invalid audit response");
  const data = value as AuditPage;
  if (!Array.isArray(data.items) || !Number.isSafeInteger(data.total) || data.total < 0 ||
    !Number.isSafeInteger(data.page) || data.page < 1 || !Number.isSafeInteger(data.limit) || data.limit < 1 || data.limit > 100) throw new Error("Invalid audit pagination");
  const items = data.items.map((item) => {
    if (!item || typeof item !== "object" || typeof item.id !== "string" || !item.id ||
      typeof item.actor !== "string" || !item.actor || typeof item.accion !== "string" || !item.accion ||
      typeof item.elemento !== "string" || typeof item.fecha !== "string" ||
      !/^\d{4}-\d{2}-\d{2}T.+(?:Z|[+-]\d{2}:\d{2})$/.test(item.fecha) || !Number.isFinite(Date.parse(item.fecha)) ||
      !item.detalles || typeof item.detalles !== "object" || Array.isArray(item.detalles)) throw new Error("Invalid audit entry");
    return { id: item.id, actor: item.actor, accion: item.accion, elemento: item.elemento, fecha: item.fecha, detalles: item.detalles };
  });
  return { items, total: data.total, page: data.page, limit: data.limit };
}

const actions = {
  "cliente.creacion": { label: "Creación de cliente", icon: "user-plus" },
  "umbral.configuracion": { label: "Cambio de umbral", icon: "settings" },
  "usuario.registro": { label: "Registro de usuario", icon: "user-plus" },
  "usuario.actualizacion": { label: "Actualización de usuario", icon: "users" },
  "administrador.creacion": { label: "Creación de administrador", icon: "user-plus" },
  "regla.configuracion": { label: "Configuración de regla", icon: "list" },
  "modelo.activacion": { label: "Activación de modelo", icon: "chip" },
  "transaccion.creacion": { label: "Creación de transacción", icon: "wallet" },
  "transaccion.importacion": { label: "Importación de transacciones", icon: "document" },
  "transaccion.reanalisis": { label: "Reanálisis de transacción", icon: "target" },
  "transaccion.analisis": { label: "Análisis de transacción", icon: "monitor" },
  "transaccion.analisis_error": { label: "Error de análisis", icon: "warning" },
  "historico.creacion": { label: "Creación de histórico", icon: "document" },
  "historico.importacion": { label: "Importación de histórico", icon: "document" },
  "caso.cierre": { label: "Cierre de caso", icon: "shield-check" },
} as const;

export function actionPresentation(action: string) {
  return Object.hasOwn(actions, action) ? actions[action as keyof typeof actions] : { label: action, icon: "document" as const };
}

export function actorLabel(actor: string, admin: { id: string; email: string }) {
  return actor === admin.id ? admin.email : actor;
}

export function filterAuditPage(items: AuditEntry[], actor: string, action: string) {
  return items.filter((item) => (!actor || item.actor === actor) && (!action || item.accion === action));
}

export function formatAuditDate(value: string) {
  return new Intl.DateTimeFormat("es-CO", {
    timeZone: "America/Bogota", day: "2-digit", month: "2-digit", year: "numeric",
    hour: "numeric", minute: "2-digit", hour12: true,
  }).format(new Date(value));
}
