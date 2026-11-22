"use client";

import { useState } from "react";
import { auditHref, filterAuditPage, type AuditPage, type AuditQuery } from "../../lib/audit";
import { AuditFilters } from "./audit-filters";
import { AuditTable } from "./audit-table";
import { Pagination } from "./pagination";
import { Panel } from "./panel";

export function AuditWorkspace({ data, query, admin }: { data: AuditPage; query: AuditQuery; admin: { id: string; email: string } }) {
  const [actor, setActor] = useState("");
  const [action, setAction] = useState("");
  const items = filterAuditPage(data.items, actor, action);
  return <div className="audit-workspace">
    <AuditFilters query={query} items={data.items} admin={admin} actor={actor} action={action} onActor={setActor} onAction={setAction} />
    <Panel title="Registro de auditoría" className="audit-records-panel">
      <AuditTable items={items} admin={admin} />
      {!items.length && <div className="audit-empty" role="status"><p>{data.items.length ? "No hay eventos que coincidan con los filtros locales en esta página." : "No hay eventos en esta página para las fechas y el elemento seleccionados."}</p>{(actor || action) && <button type="button" className="secondary-button" onClick={() => { setActor(""); setAction(""); }}>Quitar filtros locales</button>}</div>}
      <p className="panel-note" role="status">Mostrando {items.length} de {data.items.length} registros de esta página.</p>
      <Pagination page={data.page} total={data.total} limit={data.limit} href={(page) => auditHref(page, query)} itemLabel="registros" />
      <p className="panel-note">Los actores se muestran tal como los informa la API. Solo se resuelve a correo la identidad de tu propia sesión; otros usuarios pueden aparecer por su ID.</p>
    </Panel>
  </div>;
}
