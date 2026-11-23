import type { CasePrediction } from "../../lib/cases";
import { SeverityBadge } from "../admin/severity-badge";
import { Icon } from "../app-icon";

export function TriggeredRules({ prediction }: { prediction: CasePrediction | null }) {
  return <section className="case-section"><h3>Reglas activadas</h3>
    {prediction ? <>
      {prediction.reglasActivadas.length ? <ul className="triggered-rules">{prediction.reglasActivadas.map((rule) => <li key={rule.id}><Icon name="warning" /><span>{rule.nombre}</span><SeverityBadge severity={rule.severidad} /></li>)}</ul> : <p className="panel-note">No se activaron reglas de negocio para esta predicción.</p>}
      {prediction.origenDecision === "reglas" ? <p className="panel-note">Detectada por regla crítica. Resultado: Sospechosa. No se consultó IA; no aplica puntaje, versión de modelo ni umbral.</p> :
        <p className="panel-note">Modelo: {prediction.versionModelo} · Resultado: {prediction.resultado}{prediction.umbralAplicado !== undefined && <> · Umbral aplicado: {new Intl.NumberFormat("es-CO", { maximumFractionDigits: 6 }).format(prediction.umbralAplicado)}</>}</p>}
    </> : <p className="form-message error">La predicción no está disponible. No se interpreta como «Sin alerta».</p>}
  </section>;
}
