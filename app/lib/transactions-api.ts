import "server-only";

import { ApiError, apiRequest } from "./admin-api";
import { isTransactionId, isUUID, parseImportProgress, parseImportRows, parseMerchantsPage, parseTransaction, parseTransactionsPage, transactionsQueryString, type Transaction, type TransactionsQuery } from "./transactions";

export function requireClient(clienteId: string | null): string {
  if (!clienteId) throw new ApiError(400, undefined, "CLIENTE_NO_ASOCIADO");
  return clienteId;
}

export function ensureOwner(transaction: Transaction, clienteId: string): Transaction {
  if (transaction.clienteId !== clienteId) throw new ApiError(409);
  return transaction;
}

export async function getTransactions(token: string, clienteId: string, query: TransactionsQuery) {
  const data = parseTransactionsPage(await apiRequest(`/transacciones?${transactionsQueryString(query)}`, token));
  data.items.forEach((item) => ensureOwner(item, clienteId));
  return data;
}

export async function getTransaction(token: string, clienteId: string, id: string) {
  if (!isTransactionId(id)) throw new ApiError(400);
  const item = ensureOwner(parseTransaction(await apiRequest(`/transacciones/${encodeURIComponent(id)}`, token)), clienteId);
  if (item.id !== id) throw new ApiError(502);
  return item;
}

export async function getMerchants(token: string, page = 1, buscar = "") {
  if (!Number.isSafeInteger(page) || page < 1 || buscar.length > 80) throw new ApiError(400);
  const params = new URLSearchParams({ page: String(page), limit: "20" });
  if (buscar) params.set("buscar", buscar);
  return parseMerchantsPage(await apiRequest(`/comercios?${params}`, token));
}

export async function getImportProgress(token: string, id: string) {
  if (!isUUID(id)) throw new ApiError(400);
  const progress = parseImportProgress(await apiRequest(`/transacciones/importaciones/${id}`, token));
  if (progress.id !== id) throw new ApiError(502);
  return progress;
}

export async function getImportView(token: string, id: string, page = 1) {
  if (!isUUID(id) || !Number.isSafeInteger(page) || page < 1) throw new ApiError(400);
  const [job, rawRows] = await Promise.all([
    getImportProgress(token, id),
    apiRequest(`/transacciones/importaciones/${id}/filas?${new URLSearchParams({ page: String(page), limit: "20" })}`, token),
  ]);
  const rows = parseImportRows(rawRows);
  if (rows.total !== job.total - job.rechazadas) throw new ApiError(502);
  return { job, rows };
}
