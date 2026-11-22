import Link from "next/link";
import { importHref, type ImportRows as Rows } from "../../lib/transactions";
import { Pagination } from "../admin/pagination";
import { TransactionBadge } from "./transaction-badge";

export function ImportRows({ data, jobId }: { data: Rows; jobId: string }) {
  return <details className="import-accepted-rows">
    <summary>Ver resultados de las filas aceptadas ({data.total})</summary>
    <div className="import-results-scroll"><table className="import-results-table">
      <caption className="sr-only">Estado y resultado de las filas aceptadas de esta importación</caption>
      <thead><tr><th scope="col">Fila</th><th scope="col">Transacción</th><th scope="col">Resultado</th></tr></thead>
      <tbody>{data.items.map((row) => <tr key={row.id}><th scope="row">{row.filaImportacion}</th><td><Link href={`/usuario/transacciones?${new URLSearchParams({ buscar: row.id })}`}>{row.id}</Link></td><td><TransactionBadge transaction={row} />{row.errorAnalisis && <small>{row.errorAnalisis}</small>}</td></tr>)}</tbody>
    </table></div>
    {!data.items.length && <p className="panel-note">No hay filas aceptadas en esta página.</p>}
    <Pagination page={data.page} total={data.total} limit={data.limit} itemLabel="filas aceptadas" href={(page) => importHref(jobId, page)} />
  </details>;
}
