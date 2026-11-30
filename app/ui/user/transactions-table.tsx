"use client";

import { canRetry, parseTransactionsPage, transactionsHref, transactionsQueryString, type TransactionsPage, type TransactionsQuery } from "../../lib/transactions";
import { formatCaseDate, formatCOP } from "../../lib/cases";
import { Pagination } from "../admin/pagination";
import { useResourcePolling } from "../use-resource-polling";
import { CaseVerdict } from "./case-verdict";
import { RetryTransactionForm } from "./retry-transaction-form";
import { TransactionBadge } from "./transaction-badge";
import { PredictionSummary } from "../prediction-summary";

const hasPending = (data: TransactionsPage) => data.items.some((item) => item.estadoAnalisis === "pendiente");

export function TransactionsTable({ initial, query }: { initial: TransactionsPage; query: TransactionsQuery }) {
  const { value: data, message, active } = useResourcePolling({ initial, url: `/api/transacciones?${transactionsQueryString(query, true)}`, parse: parseTransactionsPage, isPending: hasPending });
  return <section className="dashboard-panel transactions-table-panel" aria-label="Mis transacciones">
    {message && <p className="form-message error" role="status">{message}</p>}
    <div className="transactions-table-scroll" role="region" aria-label="Listado de transacciones" tabIndex={0}>
      <table className="transactions-table"><caption className="sr-only">Transacciones propias, fechas de Colombia, montos COP, resultado automático y revisión del operador</caption>
        <thead><tr><th scope="col">ID</th><th scope="col">Fecha y hora (Colombia)</th><th scope="col">Comercio</th><th scope="col">Monto (COP)</th><th scope="col">Resultado</th><th scope="col">Revisión</th></tr></thead>
        <tbody>{data.items.map((item) => <tr key={item.id}>
          <th scope="row">{item.id}</th><td><time dateTime={item.fechaHora}>{formatCaseDate(item.fechaHora)}</time></td><td>{item.comercio.nombre}</td><td>{formatCOP(item.monto)}</td>
          <td><div className="transaction-outcome"><TransactionBadge transaction={item} />{canRetry(item) && <RetryTransactionForm key={`${item.id}:${item.estadoAnalisis}`} id={item.id} />}</div>
            {(item.errorAnalisis || item.prediccion) && <details className="transaction-row-details"><summary>Detalles</summary>{item.errorAnalisis && <p>Código de error: {item.errorAnalisis}</p>}{item.prediccion && <PredictionSummary prediction={item.prediccion} />}</details>}
          </td>
          <td><CaseVerdict caso={item.caso} /></td>
        </tr>)}</tbody>
      </table>
    </div>
    {!data.items.length && <p className="users-empty">No hay transacciones para los filtros seleccionados.</p>}
    <Pagination page={data.page} total={data.total} limit={data.limit} itemLabel="transacciones" href={(page) => transactionsHref(query, page)} />
    {active && <p className="panel-note" role="status">Consultando estados pendientes cada 5 segundos. No se reenvían transacciones automáticamente.</p>}
  </section>;
}
