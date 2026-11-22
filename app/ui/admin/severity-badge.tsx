import type { RuleSeverity } from "../../lib/detection";

const labels: Record<RuleSeverity, string> = { informativa: "Informativa", alta: "Alta", critica: "Crítica" };

export function SeverityBadge({ severity }: { severity: RuleSeverity }) {
  return <span className={`severity-badge severity-${severity}`}>{labels[severity]}</span>;
}
