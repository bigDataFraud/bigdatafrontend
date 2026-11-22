export function RiskBadge({ score }: { score: number | null }) {
  return <span className={`risk-badge ${score === null ? "risk-unavailable" : ""}`}>{score === null ? "—" : new Intl.NumberFormat("es-CO", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(score)}</span>;
}
