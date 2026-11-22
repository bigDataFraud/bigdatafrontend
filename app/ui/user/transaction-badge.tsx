import { transactionOutcome, type TransactionOutcome } from "../../lib/transactions";

export function TransactionBadge({ transaction }: { transaction: TransactionOutcome }) {
  const label = transactionOutcome(transaction);
  const style = label === "Sospechosa" ? "suspicious" : label === "Sin alerta" ? "clear" : label === "Pendiente" ? "pending" : label === "Error" ? "error" : "unknown";
  return <span className={`transaction-badge transaction-${style}`}>{label}</span>;
}
