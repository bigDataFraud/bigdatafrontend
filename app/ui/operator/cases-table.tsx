import Link from "next/link";
import { casesHref, formatCaseDate, formatCOP, type CasesPage, type CasesQuery } from "../../lib/cases";
import { Icon } from "../app-icon";
import { Pagination } from "../admin/pagination";
import { CaseStateBadge } from "./case-state-badge";
import { RiskBadge } from "./risk-badge";

export function CasesTable({ data, query }: { data: CasesPage; query: CasesQuery }) {
  return <section className="dashboard-panel cases-list-panel" aria-labelledby="cases-list-title">
    <div className="cases-list-heading"><h2 id="cases-list-title">Casos abiertos ({new Intl.NumberFormat("es-CO").format(data.total)})</h2><span><Icon name="sliders" />Reglas críticas primero; luego riesgo descendente</span></div>
    <div className="cases-table-scroll" role="region" aria-label="Casos abiertos" tabIndex={0}>
      <table className="cases-table"><caption className="sr-only">Casos abiertos: reglas críticas primero, luego riesgo descendente, fecha de Colombia y montos COP</caption>
        <thead><tr><th scope="col">Caso</th><th scope="col">Transacción</th><th scope="col">Fecha y hora</th><th scope="col">Monto</th><th scope="col">Riesgo</th><th scope="col">Estado</th></tr></thead>
        <tbody>{data.items.map((item) => <tr key={item.id} className={item.id === query.caso ? "selected-case" : ""}>
          <th scope="row"><Link href={casesHref(query, item.id)} title={item.id} aria-current={item.id === query.caso ? "true" : undefined} prefetch={false}>{item.id.slice(0, 8)}</Link></th>
          <td>{item.transaccionId}</td><td><time dateTime={item.transaccion.fechaHora}>{formatCaseDate(item.transaccion.fechaHora)} (COT)</time></td>
          <td>{formatCOP(item.transaccion.monto)}</td><td>{item.transaccion.prediccion?.origenDecision === "reglas" ? <span>Detectada por regla crítica</span> : <RiskBadge score={item.transaccion.prediccion?.puntajeRiesgo ?? null} />}</td><td><CaseStateBadge state={item.estado} /></td>
        </tr>)}</tbody>
      </table>
    </div>
    {!data.items.length && <p className="cases-empty" role="status">No hay casos abiertos en esta página para los filtros seleccionados.</p>}
    <Pagination page={data.page} total={data.total} limit={data.limit} href={(page) => casesHref(query, "", page)} itemLabel="casos abiertos" />
    <p className="panel-note">Los casos se identifican por UUID; el ID completo está disponible en el detalle.</p>
  </section>;
}
