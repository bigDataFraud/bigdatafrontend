import { Icon } from "./app-icon";

function formatDate(value: string) {
  const date = new Date(`${value}T12:00:00Z`);
  return Number.isFinite(date.getTime()) ? new Intl.DateTimeFormat("es-CO", { timeZone: "UTC", day: "2-digit", month: "2-digit", year: "numeric" }).format(date) : value;
}

export function DateRangeField({ desde, hasta, prefix = "range", dateDescription = "Fecha del evento en Colombia." }: { desde: string; hasta: string; prefix?: string; dateDescription?: string }) {
  const label = desde && hasta ? `${formatDate(desde)} – ${formatDate(hasta)}` : desde ? `Desde ${formatDate(desde)}` : hasta ? `Hasta ${formatDate(hasta)}` : "Todas las fechas";
  return <div className="date-range-field">
    <span id={`${prefix}-label`} className="field-label">Fecha</span>
    <details>
      <summary aria-labelledby={`${prefix}-label ${prefix}-value`}><Icon name="calendar" /><span id={`${prefix}-value`}>{label}</span><Icon name="chevron" /></summary>
      <div className="date-range-popover">
        <label htmlFor={`${prefix}-desde`}>Desde</label><input id={`${prefix}-desde`} name="desde" type="date" defaultValue={desde} />
        <label htmlFor={`${prefix}-hasta`}>Hasta</label><input id={`${prefix}-hasta`} name="hasta" type="date" defaultValue={hasta} />
        <p>{dateDescription} Deja una fecha vacía para omitir ese límite y pulsa «Aplicar filtros».</p>
      </div>
    </details>
  </div>;
}
