import type { DateRange } from "../../lib/metrics";
import { Icon } from "../app-icon";

function label(date: string) {
  const value = new Date(`${date}T12:00:00Z`);
  return Number.isFinite(value.getTime()) ? new Intl.DateTimeFormat("es-CO", { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" }).format(value) : "Seleccionar";
}

export function PeriodFilter({ range }: { range: DateRange }) {
  return (
    <div className="period-filter">
      <span className="period-label">Período</span>
      <details>
        <summary><Icon name="calendar" /><span>{label(range.desde)} – {label(range.hasta)}</span><Icon name="chevron" /></summary>
        <form action="/admin/metricas" className="period-popover">
          <label>Desde<input type="date" name="desde" defaultValue={range.desde} required /></label>
          <label>Hasta<input type="date" name="hasta" defaultValue={range.hasta} required /></label>
          <p>Hasta 31 días. Fechas de transacción en Colombia.</p>
          <button type="submit" className="filter-button">Aplicar período</button>
        </form>
      </details>
    </div>
  );
}
