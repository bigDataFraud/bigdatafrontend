"use client";

import { useCallback } from "react";
import { useRouter } from "next/navigation";
import { parseTransaction, type Transaction } from "../../lib/transactions";
import { formatCaseDate } from "../../lib/cases";
import { useResourcePolling } from "../use-resource-polling";
import { CaseVerdict } from "./case-verdict";
import { TransactionBadge } from "./transaction-badge";
import { PredictionSummary } from "../prediction-summary";

const isPending = (item: Transaction) => item.estadoAnalisis === "pendiente";

export function TransactionTracker({ initial }: { initial: Transaction }) {
  const router = useRouter();
  const settled = useCallback(() => router.refresh(), [router]);
  const { value, message } = useResourcePolling({ initial, url: `/api/transacciones/${encodeURIComponent(initial.id)}`, parse: parseTransaction, isPending, onSettled: settled });
  return <div className="transaction-tracker" role="status"><strong>{value.id}</strong><TransactionBadge transaction={value} /><CaseVerdict caso={value.caso} /><p>{formatCaseDate(value.fechaHora)} (COT)</p>{value.prediccion && <PredictionSummary prediction={value.prediccion} />}{value.errorAnalisis && <p>Error: {value.errorAnalisis}</p>}{message && <p>{message}</p>}</div>;
}
