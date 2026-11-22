"use client";

import { useActionState } from "react";
import { retryTransaction, type TransactionState } from "../../actions/transactions";
import { Icon } from "../app-icon";
import { FormMessage } from "../form-message";

const initialState: TransactionState = { status: "idle", message: "" };

export function RetryTransactionForm({ id }: { id: string }) {
  const [state, action, pending] = useActionState(retryTransaction, initialState);
  return <form action={action} aria-busy={pending} className="retry-transaction-form">
    <input type="hidden" name="id" value={id} /><button type="submit" className="outline-button edit-button" disabled={pending || state.status === "success"}><Icon name="refresh" />{pending ? "Solicitando…" : state.status === "success" ? "Pendiente" : "Reanalizar"}</button><FormMessage {...state} />
  </form>;
}
