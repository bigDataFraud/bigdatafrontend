"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { ApiError, apiRequest, requireEndUser } from "../lib/admin-api";
import { canRetry, isTransactionChannel, isTransactionId, isUUID, parseAmount, parseImportReceipt, parseTransaction, validateCsvFile, type ImportReceipt, type Transaction } from "../lib/transactions";
import { ensureOwner, getTransaction, requireClient } from "../lib/transactions-api";
import { transactionErrorMessage } from "../lib/transaction-errors";

export type TransactionState = { status: "idle" | "success" | "error"; message: string; transaction?: Transaction };
export type UploadState = { status: "idle" | "success" | "error"; message: string; receipt?: ImportReceipt; fileName?: string };

function failure(error: unknown): { status: "error"; message: string } {
  if (error instanceof ApiError && error.status === 401) redirect("/");
  return { status: "error", message: transactionErrorMessage(error) };
}

export async function createTransaction(_previous: TransactionState, data: FormData): Promise<TransactionState> {
  let transaction: Transaction;
  try {
    const user = await requireEndUser();
    const clienteId = requireClient(user.clienteId);
    const comercioId = data.get("comercioId");
    const monto = parseAmount(data.get("monto"));
    const canal = data.get("canal");
    if (!isTransactionChannel(canal)) return { status: "error", message: "Selecciona un canal válido para la transacción." };
    if (!isUUID(comercioId) || monto === null) return { status: "error", message: "Selecciona un comercio y un monto mayor que 0, hasta 500.000.000 COP, con máximo dos decimales." };
    transaction = ensureOwner(parseTransaction(await apiRequest("/transacciones", user.token, {
      method: "POST", body: { comercioId, monto, canal }, expectedStatus: 202,
    })), clienteId);
    if (transaction.comercioId !== comercioId || Number(transaction.monto) !== monto || transaction.canal !== canal) throw new ApiError(502);
  } catch (error) { return failure(error); }
  revalidatePath("/usuario/transacciones");
  return { status: "success", message: "Transacción registrada. El análisis es asíncrono; recibir el registro no garantiza un resultado del modelo.", transaction };
}

export async function retryTransaction(_previous: TransactionState, data: FormData): Promise<TransactionState> {
  try {
    const user = await requireEndUser();
    const clienteId = requireClient(user.clienteId);
    const id = data.get("id");
    if (!isTransactionId(id)) return { status: "error", message: "El ID de transacción no es válido." };
    const current = await getTransaction(user.token, clienteId, id);
    if (!canRetry(current)) {
      revalidatePath("/usuario/transacciones");
      return { status: "error", message: "Solo se puede reanalizar una transacción en error y sin predicción. Actualiza para consultar su estado." };
    }
    const result = await apiRequest(`/transacciones/${encodeURIComponent(id)}/reanalizar`, user.token, { method: "POST", expectedStatus: 202 });
    if (!result || typeof result !== "object" || !("id" in result) || result.id !== id ||
      !("estadoAnalisis" in result) || result.estadoAnalisis !== "pendiente") throw new ApiError(502);
  } catch (error) {
    if (error instanceof ApiError && error.status === 409) revalidatePath("/usuario/transacciones");
    return failure(error);
  }
  revalidatePath("/usuario/transacciones");
  return { status: "success", message: "Reanálisis solicitado. La transacción está pendiente; no se creó un registro nuevo." };
}

export async function importTransactions(_previous: UploadState, data: FormData): Promise<UploadState> {
  let receipt: ImportReceipt;
  let fileName: string;
  try {
    const user = await requireEndUser();
    requireClient(user.clienteId);
    const file = data.get("archivo");
    const fileError = validateCsvFile(file && typeof file !== "string" ? file : null);
    if (fileError || !file || typeof file === "string") return { status: "error", message: fileError ?? "Selecciona un archivo CSV válido." };
    fileName = file.name.slice(0, 255);
    const body = new FormData();
    body.set("archivo", file);
    receipt = parseImportReceipt(await apiRequest("/transacciones/importaciones", user.token, { method: "POST", form: body, expectedStatus: 202 }));
  } catch (error) { return failure(error); }
  revalidatePath("/usuario/transacciones");
  revalidatePath("/usuario/importar");
  return { status: "success", message: "Archivo recibido. Las filas válidas se procesan de forma asíncrona; revisa los rechazos y errores.", receipt, fileName };
}
