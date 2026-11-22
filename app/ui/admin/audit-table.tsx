import { actionPresentation, actorLabel, formatAuditDate, type AuditEntry } from "../../lib/audit";
import { Icon } from "../app-icon";

export function AuditTable({ items, admin }: { items: AuditEntry[]; admin: { id: string; email: string } }) {
  return <div className="audit-table-scroll" role="region" aria-label="Registro de auditoría" tabIndex={0}>
    <table className="audit-table"><caption className="sr-only">Fecha y hora de Colombia, actor, acción y elemento afectado</caption>
      <thead><tr><th scope="col">Fecha y hora</th><th scope="col">Actor</th><th scope="col">Acción</th><th scope="col">Elemento afectado</th></tr></thead>
      <tbody>{items.map((item) => {
        const presentation = actionPresentation(item.accion);
        return <tr key={item.id}>
          <td><time dateTime={item.fecha}>{formatAuditDate(item.fecha)}</time></td>
          <td className="audit-actor" title={item.actor}>{actorLabel(item.actor, admin)}</td>
          <td><div className="audit-action-label"><Icon name={presentation.icon} /><span>{presentation.label}<small>{item.accion}</small></span></div></td>
          <td className="audit-element"><span>{item.elemento}</span>
            {Object.keys(item.detalles).length > 0 && <details className="audit-details"><summary>Ver detalles</summary><pre>{JSON.stringify(item.detalles, null, 2)}</pre></details>}
          </td>
        </tr>;
      })}</tbody>
    </table>
  </div>;
}
