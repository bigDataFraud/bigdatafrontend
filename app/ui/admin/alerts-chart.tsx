import type { DailyAlerts } from "../../lib/metrics";

export function AlertsChart({ points }: { points: DailyAlerts[] }) {
  if (!points.length) return <p className="dashboard-empty">No hay datos para el período seleccionado.</p>;
  const width = 520, height = 250;
  const left = 46, right = 16, top = 18, bottom = 36;
  const max = Math.max(5, Math.ceil(Math.max(...points.map((point) => point.count)) / 5) * 5);
  const x = (index: number) => left + (points.length === 1 ? .5 : index / (points.length - 1)) * (width - left - right);
  const y = (count: number) => top + (1 - count / max) * (height - top - bottom);
  const ticks = Array.from({ length: 6 }, (_, index) => index * max / 5);
  const dateLabel = (date: string) => new Intl.DateTimeFormat("es-CO", { day: "2-digit", month: "short", timeZone: "UTC" }).format(new Date(`${date}T12:00:00Z`));
  return (
    <>
      <svg className="alerts-chart" viewBox={`0 0 ${width} ${height}`} role="img" aria-label="Alertas generadas por día. Los valores exactos están disponibles en la tabla de datos.">
        {ticks.map((tick) => <g key={tick}><line x1={left} x2={width - right} y1={y(tick)} y2={y(tick)} className="chart-grid" /><text x={left - 10} y={y(tick) + 4} textAnchor="end">{new Intl.NumberFormat("es-CO", { maximumFractionDigits: 1 }).format(tick)}</text></g>)}
        <text transform={`translate(12 ${height / 2}) rotate(-90)`} textAnchor="middle">Alertas</text>
        <polyline points={points.map((point, index) => `${x(index)},${y(point.count)}`).join(" ")} className="chart-line" />
        {points.map((point, index) => <g key={point.date}>
          <circle cx={x(index)} cy={y(point.count)} r="4" className="chart-dot"><title>{dateLabel(point.date)}: {point.count} alertas</title></circle>
          {(index % Math.max(1, Math.ceil(points.length / 7)) === 0 || index === points.length - 1) && <text x={x(index)} y={height - 13} textAnchor="middle">{dateLabel(point.date)}</text>}
        </g>)}
      </svg>
      <details className="chart-data"><summary>Ver datos de la gráfica</summary><div className="chart-table-scroll"><table><caption>Alertas diarias, hora de Colombia</caption><thead><tr><th scope="col">Fecha</th><th scope="col">Alertas</th></tr></thead><tbody>{points.map((point) => <tr key={point.date}><th scope="row">{dateLabel(point.date)}</th><td>{point.count}</td></tr>)}</tbody></table></div></details>
    </>
  );
}
