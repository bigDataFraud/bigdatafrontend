import { formatCaseDate, type CaseDetail } from "../../lib/cases";
import { Panel } from "../admin/panel";
import { CaseStateBadge } from "./case-state-badge";
import { CloseCaseForm } from "./close-case-form";
import { RiskBadge } from "./risk-badge";
import { TransactionFacts } from "./transaction-facts";
import { TriggeredRules } from "./triggered-rules";

export function CaseDetailPanel({ detail, error }: { detail: CaseDetail | null; error: string }) {
  return <Panel title="Detalle del caso" className="case-detail-panel">
    {error ? <p className="form-message error" role="alert">{error}</p> : detail ? <>
      <div className="case-summary"><div><h3>{detail.id.slice(0, 8)}</h3><CaseStateBadge state={detail.estado} /></div><div className="case-risk">{detail.transaccion.prediccion?.origenDecision === "reglas" ? <span>Detectada por regla crítica</span> : <><span>Puntaje de riesgo</span><RiskBadge score={detail.transaccion.prediccion?.puntajeRiesgo ?? null} /></>}</div></div>
      <p className="case-full-id">ID del caso: {detail.id}</p>
      <TransactionFacts transaction={detail.transaccion} />
      <TriggeredRules prediction={detail.transaccion.prediccion} />
      <section className="case-section">
        {detail.estado === "Abierto" ? <CloseCaseForm key={detail.id} caseId={detail.id} /> : <div className="closed-case-summary">
          <h3>Resolución del caso</h3><p className="form-message success" role="status">Caso cerrado. Esta resolución es definitiva y no se puede reabrir.</p>
          <dl><div><dt>Resolución</dt><dd>{detail.resolucion}</dd></div><div><dt>Comentario</dt><dd className="closed-comment">{detail.comentario}</dd></div>
            <div><dt>Revisado por</dt><dd>{detail.operadorId}</dd></div><div><dt>Fecha de revisión</dt><dd>{detail.revisadoEn ? `${formatCaseDate(detail.revisadoEn)} (COT)` : "No disponible"}</dd></div></dl>
        </div>}
      </section>
    </> : <p className="cases-empty">Selecciona un caso abierto para consultar sus datos y registrar una resolución.</p>}
  </Panel>;
}
