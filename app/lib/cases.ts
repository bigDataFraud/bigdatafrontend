export type CaseResolution = "Fraude confirmado" | "Falso positivo";
export type CaseRecord = {
  id: string; transaccionId: string; estado: "Abierto" | "Cerrado";
  resolucion: CaseResolution | null; comentario: string | null; operadorId: string | null;
  revisadoEn: string | null; creadoEn: string;
};
export type CaseRule = {
  id: string; nombre: string; tipo: string; parametros: Record<string, unknown>;
  severidad: "informativa" | "alta" | "critica";
};
export type CasePrediction = {
  puntajeRiesgo: number; resultado: "Sospechosa" | "Sin alerta"; versionModelo: string;
  umbralAplicado: number; reglasActivadas: CaseRule[];
};
export type CaseDetail = CaseRecord & {
  transaccion: {
    id: string; clienteId: string; monto: string; fechaHora: string; categoria: string;
    canal: string; origen: string; comercio: { id: string; nombre: string };
    prediccion: CasePrediction | null;
  };
};
export type CasesPage = { items: CaseDetail[]; total: number; page: number; limit: number };
export type CasesQuery = { page: number; limit: number; buscar: string; desde: string; hasta: string; caso: string };
export type CasesParams = Partial<Record<"page" | "buscar" | "desde" | "hasta" | "caso", string | string[]>>;

export function isCaseId(value: unknown): value is string {
  return typeof value === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
}

export function isResolution(value: unknown): value is CaseResolution {
  return value === "Fraude confirmado" || value === "Falso positivo";
}

function validDate(value: string) {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && Number.isFinite(Date.parse(`${value}T12:00:00Z`)) &&
    new Date(`${value}T12:00:00Z`).toISOString().slice(0, 10) === value;
}

function validInstant(value: unknown): value is string {
  return typeof value === "string" && /^\d{4}-\d{2}-\d{2}T.+(?:Z|[+-]\d{2}:\d{2})$/.test(value) && Number.isFinite(Date.parse(value));
}

export function casesQuery(params: CasesParams): CasesQuery {
  for (const key of ["page", "buscar", "desde", "hasta", "caso"] as const) {
    if (params[key] !== undefined && typeof params[key] !== "string") throw new Error("Invalid filters");
  }
  const pageValue = (params.page as string | undefined) ?? "1";
  const buscar = ((params.buscar as string | undefined) ?? "").trim();
  const desde = (params.desde as string | undefined) ?? "";
  const hasta = (params.hasta as string | undefined) ?? "";
  const caso = (params.caso as string | undefined) ?? "";
  if (!/^[1-9]\d*$/.test(pageValue) || !Number.isSafeInteger(Number(pageValue)) || buscar.length > 80 ||
    (desde && !validDate(desde)) || (hasta && !validDate(hasta)) || (desde && hasta && desde > hasta) || (caso && !isCaseId(caso))) throw new Error("Invalid filters");
  return { page: Number(pageValue), limit: 20, buscar, desde, hasta, caso };
}

export function casesQueryString(query: CasesQuery) {
  const params = new URLSearchParams({ page: String(query.page), limit: String(query.limit) });
  if (query.buscar) params.set("buscar", query.buscar);
  if (query.desde) params.set("desde", query.desde);
  if (query.hasta) params.set("hasta", query.hasta);
  return params.toString();
}

export function casesHref(query: CasesQuery, caso = "", page = query.page) {
  const params = new URLSearchParams(casesQueryString({ ...query, page }));
  params.delete("limit");
  if (caso) params.set("caso", caso);
  return `/operador/alertas?${params}`;
}

export function parseCaseRecord(value: unknown): CaseRecord {
  if (!value || typeof value !== "object") throw new Error("Invalid case");
  const record = value as CaseRecord;
  if (!isCaseId(record.id) || typeof record.transaccionId !== "string" || !record.transaccionId ||
    (record.estado !== "Abierto" && record.estado !== "Cerrado") || !validInstant(record.creadoEn) ||
    (record.resolucion !== null && !isResolution(record.resolucion)) ||
    (record.comentario !== null && typeof record.comentario !== "string") ||
    (record.operadorId !== null && !isCaseId(record.operadorId)) ||
    (record.revisadoEn !== null && !validInstant(record.revisadoEn))) throw new Error("Invalid case");
  if (record.estado === "Cerrado" && (!isResolution(record.resolucion) || !record.comentario?.trim() || !record.operadorId || !record.revisadoEn)) throw new Error("Invalid closed case");
  if (record.estado === "Abierto" && (record.resolucion !== null || record.comentario !== null || record.operadorId !== null || record.revisadoEn !== null)) throw new Error("Invalid open case");
  return { id: record.id, transaccionId: record.transaccionId, estado: record.estado, resolucion: record.resolucion,
    comentario: record.comentario, operadorId: record.operadorId, revisadoEn: record.revisadoEn, creadoEn: record.creadoEn };
}

function parsePrediction(value: unknown): CasePrediction | null {
  if (value === null) return null;
  if (!value || typeof value !== "object") throw new Error("Invalid prediction");
  const prediction = value as CasePrediction;
  const probability = (n: unknown) => typeof n === "number" && Number.isFinite(n) && n >= 0 && n <= 1;
  if (!probability(prediction.puntajeRiesgo) || !probability(prediction.umbralAplicado) ||
    !["Sospechosa", "Sin alerta"].includes(prediction.resultado) || typeof prediction.versionModelo !== "string" ||
    !Array.isArray(prediction.reglasActivadas)) throw new Error("Invalid prediction");
  const reglasActivadas = prediction.reglasActivadas.map((rule) => {
    if (!rule || !isCaseId(rule.id) || typeof rule.nombre !== "string" || typeof rule.tipo !== "string" ||
      !["informativa", "alta", "critica"].includes(rule.severidad) ||
      !rule.parametros || typeof rule.parametros !== "object" || Array.isArray(rule.parametros)) throw new Error("Invalid rule snapshot");
    return { id: rule.id, nombre: rule.nombre, tipo: rule.tipo, parametros: rule.parametros, severidad: rule.severidad };
  });
  return { puntajeRiesgo: prediction.puntajeRiesgo, resultado: prediction.resultado,
    versionModelo: prediction.versionModelo, umbralAplicado: prediction.umbralAplicado, reglasActivadas };
}

export function parseCaseDetail(value: unknown): CaseDetail {
  const record = parseCaseRecord(value);
  const transaction = (value as CaseDetail).transaccion;
  if (!transaction || transaction.id !== record.transaccionId || !isCaseId(transaction.clienteId) ||
    typeof transaction.monto !== "string" || !/^\d+(?:\.\d+)?$/.test(transaction.monto) ||
    !Number.isFinite(Number(transaction.monto)) || Number(transaction.monto) <= 0 || !validInstant(transaction.fechaHora) ||
    typeof transaction.categoria !== "string" || typeof transaction.canal !== "string" || typeof transaction.origen !== "string" ||
    !transaction.comercio || !isCaseId(transaction.comercio.id) || typeof transaction.comercio.nombre !== "string") throw new Error("Invalid case transaction");
  return { ...record, transaccion: {
    id: transaction.id, clienteId: transaction.clienteId, monto: transaction.monto, fechaHora: transaction.fechaHora,
    categoria: transaction.categoria, canal: transaction.canal, origen: transaction.origen,
    comercio: { id: transaction.comercio.id, nombre: transaction.comercio.nombre },
    prediccion: parsePrediction(transaction.prediccion),
  } };
}

export function parseCasesPage(value: unknown): CasesPage {
  if (!value || typeof value !== "object") throw new Error("Invalid cases page");
  const data = value as CasesPage;
  if (!Array.isArray(data.items) || !Number.isSafeInteger(data.total) || data.total < 0 ||
    !Number.isSafeInteger(data.page) || data.page < 1 || !Number.isSafeInteger(data.limit) || data.limit < 1 || data.limit > 100) throw new Error("Invalid cases pagination");
  const items = data.items.map(parseCaseDetail);
  if (items.some((item) => item.estado !== "Abierto")) throw new Error("Closed case in open queue");
  return { items, total: data.total, page: data.page, limit: data.limit };
}

export function formatCaseDate(value: string) {
  return new Intl.DateTimeFormat("es-CO", { timeZone: "America/Bogota", day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date(value));
}

export function formatCOP(value: string) {
  return `${new Intl.NumberFormat("es-CO", { maximumFractionDigits: 2 }).format(Number(value))} COP`;
}

export function channelLabel(value: string) {
  const labels: Record<string, string> = { fisico: "Físico", tarjeta: "Tarjeta", en_linea: "En línea", punto_de_venta: "Punto de venta", otro: "Otro" };
  return Object.hasOwn(labels, value) ? labels[value] : value;
}
