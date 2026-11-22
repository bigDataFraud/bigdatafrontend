import Link from "next/link";
import type { CasesQuery } from "../../lib/cases";
import { DateRangeField } from "../date-range-field";

export function CasesFilters({ query }: { query: CasesQuery }) {
  return <form action="/operador/alertas" className="cases-filters">
    <div className="cases-search"><label htmlFor="cases-search" className="field-label">Transacción</label><input id="cases-search" name="buscar" type="search" maxLength={80} defaultValue={query.buscar} placeholder="Buscar por ID de transacción" /></div>
    <DateRangeField desde={query.desde} hasta={query.hasta} prefix="cases-date" dateDescription="Fecha de la transacción en Colombia." />
    <button type="submit" className="save-button">Aplicar filtros</button><Link href="/operador/alertas" className="secondary-button" prefetch={false}>Limpiar</Link>
  </form>;
}
