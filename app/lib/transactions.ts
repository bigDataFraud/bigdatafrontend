import { parseCaseRecord, type CaseResolution } from "./cases";
import { parsePrediction, type Prediction } from "./prediction";

export type AnalysisState = "pendiente" | "analizada" | "error";
export type TransactionFilter = "" | "Sospechosa" | "Sin alerta" | "pendiente" | "error";
export type Merchant = { id: string; nombre: string; categoria: string };
export type MerchantsPage = { items: Merchant[]; total: number; page: number; limit: number };
export type TransactionCase = {
  estado: "Abierto" | "Cerrado";
  resolucion: CaseResolution | null;
  comentario: string | null;
  revisadoEn: string | null;
};
export type CaseVerdictTone = "unknown" | "pending" | "suspicious" | "clear";
export type Transaction = {
  id: string; clienteId: string; comercioId: string; monto: string; fechaHora: string; categoria: string;
  canal: string; origen: string; estadoAnalisis: AnalysisState; errorAnalisis: string | null;
  comercio: Merchant;
  prediccion: Prediction | null;
  caso: TransactionCase | null;
};
export type TransactionsPage = { items: Transaction[]; total: number; page: number; limit: number };
export type TransactionsQuery = { page: number; limit: number; buscar: string; filtro: TransactionFilter; desde: string; hasta: string };
export type TransactionsParams = Partial<Record<"page" | "buscar" | "filtro" | "desde" | "hasta", string | string[]>>;
export type ImportError = { fila: number; campo: string; motivo: string };
export type ImportReceipt = { id: string; estado: "pendiente" | "completada"; total: number; aceptadas: number; rechazadas: number; errores: ImportError[] };
export type ImportProgress = { id: string; estado: "pendiente" | "completada"; total: number; procesadas: number; rechazadas: number; errores: ImportError[]; resultados: Record<string, number>; creadoEn?: string };
export type TransactionOutcome = { estadoAnalisis: AnalysisState; prediccion: { resultado: "Sospechosa" | "Sin alerta" } | null };
export type ImportRow = TransactionOutcome & { id: string; filaImportacion: number; errorAnalisis: string | null };
export type ImportRows = { items: ImportRow[]; total: number; page: number; limit: number };
export type ImportView = { job: ImportProgress; rows: ImportRows };

export function isUUID(value: unknown): value is string {
  return typeof value === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
}

export function isTransactionId(value: unknown): value is string {
  return typeof value === "string" && /^TX-\d{1,30}$/.test(value);
}

export function parseAmount(value: unknown): number | null {
  if (typeof value !== "string" || !/^\d+(?:[.,]\d{1,2})?$/.test(value.trim())) return null;
  const amount = Number(value.trim().replace(",", "."));
  return Number.isFinite(amount) && amount > 0 && amount <= 500000000 ? amount : null;
}

function isDate(value: string) {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && Number.isFinite(Date.parse(`${value}T12:00:00Z`)) &&
    new Date(`${value}T12:00:00Z`).toISOString().slice(0, 10) === value;
}

export function transactionsQuery(params: TransactionsParams): TransactionsQuery {
  for (const key of ["page", "buscar", "filtro", "desde", "hasta"] as const) {
    if (params[key] !== undefined && typeof params[key] !== "string") throw new Error("Invalid filters");
  }
  const pageValue = (params.page as string | undefined) ?? "1";
  const buscar = ((params.buscar as string | undefined) ?? "").trim();
  const desde = (params.desde as string | undefined) ?? "";
  const hasta = (params.hasta as string | undefined) ?? "";
  const filtro = (params.filtro as string | undefined) ?? "";
  if (!/^[1-9]\d*$/.test(pageValue) || !Number.isSafeInteger(Number(pageValue)) || buscar.length > 80 ||
    !["", "Sospechosa", "Sin alerta", "pendiente", "error"].includes(filtro) ||
    (desde && !isDate(desde)) || (hasta && !isDate(hasta)) || (desde && hasta && desde > hasta)) throw new Error("Invalid filters");
  return { page: Number(pageValue), limit: 20, buscar, desde, hasta, filtro: filtro as TransactionFilter };
}

export function transactionsQueryString(query: TransactionsQuery, frontend = false): string {
  const params = new URLSearchParams({ page: String(query.page) });
  if (!frontend) params.set("limit", String(query.limit));
  if (query.buscar) params.set("buscar", query.buscar);
  if (query.desde) params.set("desde", query.desde);
  if (query.hasta) params.set("hasta", query.hasta);
  if (query.filtro) {
    if (frontend) params.set("filtro", query.filtro);
    else params.set(query.filtro === "pendiente" || query.filtro === "error" ? "estado" : "resultado", query.filtro);
  }
  return params.toString();
}

export function transactionsHref(query: TransactionsQuery, page = query.page) {
  return `/usuario/transacciones?${transactionsQueryString({ ...query, page }, true)}`;
}

function validPagination(data: { total: number; page: number; limit: number }) {
  return Number.isSafeInteger(data.total) && data.total >= 0 && Number.isSafeInteger(data.page) && data.page >= 1 &&
    Number.isSafeInteger(data.limit) && data.limit >= 1 && data.limit <= 100;
}

export function parseMerchant(value: unknown): Merchant {
  if (!value || typeof value !== "object") throw new Error("Invalid merchant");
  const merchant = value as Merchant;
  if (!isUUID(merchant.id) || typeof merchant.nombre !== "string" || typeof merchant.categoria !== "string") throw new Error("Invalid merchant");
  return { id: merchant.id, nombre: merchant.nombre, categoria: merchant.categoria };
}

export function parseMerchantsPage(value: unknown): MerchantsPage {
  if (!value || typeof value !== "object") throw new Error("Invalid merchants");
  const data = value as MerchantsPage;
  if (!Array.isArray(data.items) || !validPagination(data)) throw new Error("Invalid merchants page");
  return { items: data.items.map(parseMerchant), total: data.total, page: data.page, limit: data.limit };
}

function parseTransactionCase(value: unknown, transactionId: string): TransactionCase | null {
  if (value === null) return null;
  const record = parseCaseRecord(value);
  if (record.transaccionId !== transactionId) throw new Error("Invalid transaction case");
  // Do not expose operator identity or internal fields to the end user.
  return { estado: record.estado, resolucion: record.resolucion, comentario: record.comentario, revisadoEn: record.revisadoEn };
}

export function parseTransaction(value: unknown): Transaction {
  if (!value || typeof value !== "object") throw new Error("Invalid transaction");
  const item = value as Transaction;
  if (!isTransactionId(item.id) || !isUUID(item.clienteId) || !isUUID(item.comercioId) ||
    typeof item.monto !== "string" || !/^\d+(?:\.\d+)?$/.test(item.monto) || !Number.isFinite(Number(item.monto)) || Number(item.monto) <= 0 ||
    typeof item.fechaHora !== "string" || !/^\d{4}-\d{2}-\d{2}T.+(?:Z|[+-]\d{2}:\d{2})$/.test(item.fechaHora) || !Number.isFinite(Date.parse(item.fechaHora)) ||
    typeof item.categoria !== "string" || typeof item.canal !== "string" || typeof item.origen !== "string" ||
    !["pendiente", "analizada", "error"].includes(item.estadoAnalisis) ||
    (item.errorAnalisis !== null && typeof item.errorAnalisis !== "string")) throw new Error("Invalid transaction");
  const comercio = parseMerchant(item.comercio);
  if (comercio.id !== item.comercioId) throw new Error("Invalid transaction merchant");
  const prediccion = parsePrediction(item.prediccion);
  const caso = parseTransactionCase(item.caso, item.id);
  return { id: item.id, clienteId: item.clienteId, comercioId: item.comercioId, monto: item.monto, fechaHora: item.fechaHora,
    categoria: item.categoria, canal: item.canal, origen: item.origen, estadoAnalisis: item.estadoAnalisis,
    errorAnalisis: item.errorAnalisis, comercio, prediccion, caso };
}

export function caseVerdictLabel(caso: TransactionCase | null): string {
  if (!caso) return "Sin caso";
  if (caso.estado === "Abierto") return "En revisión";
  return caso.resolucion ?? "En revisión";
}

export function caseVerdictTone(caso: TransactionCase | null): CaseVerdictTone {
  if (!caso) return "unknown";
  if (caso.estado === "Abierto") return "pending";
  return caso.resolucion === "Fraude confirmado" ? "suspicious" : "clear";
}

export function parseTransactionsPage(value: unknown): TransactionsPage {
  if (!value || typeof value !== "object") throw new Error("Invalid transactions page");
  const data = value as TransactionsPage;
  if (!Array.isArray(data.items) || !validPagination(data)) throw new Error("Invalid transactions page");
  return { items: data.items.map(parseTransaction), total: data.total, page: data.page, limit: data.limit };
}

export function transactionOutcome(transaction: TransactionOutcome): string {
  if (transaction.estadoAnalisis === "pendiente") return "Pendiente";
  if (transaction.estadoAnalisis === "error") return "Error";
  return transaction.prediccion?.resultado ?? "Sin resultado";
}

export function canRetry(transaction: Transaction): boolean {
  return transaction.estadoAnalisis === "error" && transaction.prediccion === null;
}

export const transactionChannels = ["fisico", "tarjeta", "en_linea", "punto_de_venta", "otro"] as const;
export type TransactionChannel = typeof transactionChannels[number];
export function isTransactionChannel(value: unknown): value is TransactionChannel {
  return typeof value === "string" && transactionChannels.some((channel) => channel === value);
}

export function channelForCategory(category: string) {
  return category.endsWith("_net") ? "En línea" : category.endsWith("_pos") ? "Punto de venta" : "Otro";
}

function parseImportErrors(value: unknown): ImportError[] {
  if (!Array.isArray(value)) throw new Error("Invalid import errors");
  return value.map((error) => {
    if (!error || !Number.isSafeInteger(error.fila) || error.fila < 2 || typeof error.campo !== "string" || typeof error.motivo !== "string") throw new Error("Invalid import error");
    return { fila: error.fila, campo: error.campo, motivo: error.motivo };
  });
}

function count(value: unknown): value is number { return typeof value === "number" && Number.isSafeInteger(value) && value >= 0; }

export function parseImportReceipt(value: unknown): ImportReceipt {
  if (!value || typeof value !== "object") throw new Error("Invalid import receipt");
  const data = value as ImportReceipt;
  if (!isUUID(data.id) || !["pendiente", "completada"].includes(data.estado) || !count(data.total) || !count(data.aceptadas) ||
    !count(data.rechazadas) || data.aceptadas + data.rechazadas !== data.total) throw new Error("Invalid import receipt");
  return { id: data.id, estado: data.estado, total: data.total, aceptadas: data.aceptadas, rechazadas: data.rechazadas, errores: parseImportErrors(data.errores) };
}

export function parseImportProgress(value: unknown): ImportProgress {
  if (!value || typeof value !== "object") throw new Error("Invalid import job");
  const data = value as ImportProgress;
  if (!isUUID(data.id) || !["pendiente", "completada"].includes(data.estado) || !count(data.total) || !count(data.procesadas) || !count(data.rechazadas) ||
    data.procesadas + data.rechazadas > data.total || !data.resultados || typeof data.resultados !== "object" || Array.isArray(data.resultados) ||
    !Object.values(data.resultados).every(count)) throw new Error("Invalid import job");
  if ((data.estado === "completada") !== (data.procesadas + data.rechazadas === data.total)) throw new Error("Inconsistent import state");
  if (data.creadoEn !== undefined && (typeof data.creadoEn !== "string" || !/^\d{4}-\d{2}-\d{2}T.+(?:Z|[+-]\d{2}:\d{2})$/.test(data.creadoEn) || !Number.isFinite(Date.parse(data.creadoEn)))) throw new Error("Invalid import date");
  return { id: data.id, estado: data.estado, total: data.total, procesadas: data.procesadas, rechazadas: data.rechazadas,
    errores: parseImportErrors(data.errores), resultados: data.resultados, ...(data.creadoEn ? { creadoEn: data.creadoEn } : {}) };
}

export function parseImportRows(value: unknown): ImportRows {
  if (!value || typeof value !== "object") throw new Error("Invalid import rows");
  const data = value as ImportRows;
  if (!Array.isArray(data.items) || !validPagination(data)) throw new Error("Invalid import pagination");
  const items = data.items.map((row) => {
    if (!row || !isTransactionId(row.id) || !Number.isSafeInteger(row.filaImportacion) || row.filaImportacion < 2 ||
      !["pendiente", "analizada", "error"].includes(row.estadoAnalisis) ||
      (row.errorAnalisis !== null && typeof row.errorAnalisis !== "string") ||
      (row.prediccion !== null && (!row.prediccion || !["Sospechosa", "Sin alerta"].includes(row.prediccion.resultado)))) throw new Error("Invalid import row");
    return { id: row.id, filaImportacion: row.filaImportacion, estadoAnalisis: row.estadoAnalisis,
      errorAnalisis: row.errorAnalisis, prediccion: row.prediccion ? { resultado: row.prediccion.resultado } : null };
  });
  return { items, total: data.total, page: data.page, limit: data.limit };
}

export function parseImportView(value: unknown): ImportView {
  if (!value || typeof value !== "object" || !("job" in value) || !("rows" in value)) throw new Error("Invalid import view");
  return { job: parseImportProgress(value.job), rows: parseImportRows(value.rows) };
}

export function importHref(id: string, page = 1) {
  if (!isUUID(id) || !Number.isSafeInteger(page) || page < 1) throw new Error("Invalid import selection");
  return `/usuario/importar?${new URLSearchParams({ importacion: id, page: String(page) })}`;
}

export function importSummary(job: ImportProgress, rows: ImportRows | null) {
  return {
    processed: job.procesadas,
    rejected: job.rechazadas,
    pending: job.total - job.procesadas - job.rechazadas,
    analysisErrors: job.resultados.error ?? 0,
    alerts: rows ? rows.items.filter((row) => row.prediccion?.resultado === "Sospechosa" && row.estadoAnalisis === "analizada").length : null,
    alertsAreGlobal: !!rows && rows.page === 1 && rows.items.length === rows.total,
  };
}

export const CSV_MAX_BYTES = 5 * 1024 * 1024;
export const CSV_COLUMNS = "cliente_id,comercio_id,fecha_hora,monto,categoria";

export function validateCsvFile(file: { name: string; size: number } | null): string | null {
  if (!file || !Number.isFinite(file.size) || file.size <= 0 || !file.name.toLowerCase().endsWith(".csv")) return "Selecciona un archivo CSV no vacío.";
  if (file.size > CSV_MAX_BYTES) return "El archivo no puede superar 5 MiB.";
  return null;
}
