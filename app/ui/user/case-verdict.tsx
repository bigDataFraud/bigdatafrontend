import { formatCaseDate } from "../../lib/cases";
import { caseVerdictLabel, caseVerdictTone, type TransactionCase } from "../../lib/transactions";

export function CaseVerdict({ caso }: { caso: TransactionCase | null }) {
  const label = caseVerdictLabel(caso);
  return <div className="case-verdict">
    <span className={`transaction-badge transaction-${caseVerdictTone(caso)}`}>{label}</span>
    {caso?.estado === "Cerrado" && caso.revisadoEn && <span className="case-verdict-date">{formatCaseDate(caso.revisadoEn)} (COT)</span>}
    {caso?.estado === "Cerrado" && caso.comentario && <details className="case-verdict-comment">
      <summary>Comentario del operador</summary>
      <p>{caso.comentario}</p>
    </details>}
  </div>;
}
