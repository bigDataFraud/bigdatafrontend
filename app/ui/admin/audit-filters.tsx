"use client";

import Link from "next/link";
import { actionPresentation, actorLabel, type AuditEntry, type AuditQuery } from "../../lib/audit";
import { Icon } from "../app-icon";
import { DateRangeField } from "../date-range-field";
import { Panel } from "./panel";

export function AuditFilters({ query, items, admin, actor, action, onActor, onAction }: {
  query: AuditQuery; items: AuditEntry[]; admin: { id: string; email: string };
  actor: string; action: string; onActor: (value: string) => void; onAction: (value: string) => void;
}) {
  const actors = [...new Set(items.map((item) => item.actor))];
  const actions = [...new Set(items.map((item) => item.accion))];
  return <Panel title="Filtros" className="audit-filters-panel">
    <form action="/admin/auditoria">
      <div className="audit-filter-grid">
        <DateRangeField desde={query.desde} hasta={query.hasta} prefix="audit-date" />
        <div><label className="field-label" htmlFor="audit-actor">Usuario <span>(esta página)</span></label><div className="filter-select"><Icon name="user" /><select id="audit-actor" value={actor} onChange={(event) => onActor(event.target.value)} aria-describedby="audit-filter-scope"><option value="">Todos</option>{actors.map((value) => <option key={value} value={value}>{actorLabel(value, admin)}</option>)}</select></div></div>
        <div><label className="field-label" htmlFor="audit-action">Acción <span>(esta página)</span></label><div className="filter-select"><Icon name="list" /><select id="audit-action" value={action} onChange={(event) => onAction(event.target.value)} aria-describedby="audit-filter-scope"><option value="">Todas</option>{actions.map((value) => <option key={value} value={value}>{actionPresentation(value).label}</option>)}</select></div></div>
      </div>
      <div className="audit-search-row"><label className="sr-only" htmlFor="audit-element">Buscar elemento afectado</label><input id="audit-element" name="buscar" type="search" placeholder="Buscar elemento afectado (ID, transacción…)" defaultValue={query.buscar} maxLength={80} /><button type="submit" className="save-button">Aplicar filtros</button><Link href="/admin/auditoria?desde=&hasta=" className="secondary-button" prefetch={false}>Limpiar</Link></div>
    </form>
    <p className="panel-note" id="audit-filter-scope">Fecha y elemento filtran todo el registro. Usuario y Acción solo filtran los registros de la página cargada: la API no admite esos filtros globales.</p>
  </Panel>;
}
