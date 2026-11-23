import type { DetectionRule } from "../../lib/detection";
import { Icon } from "../app-icon";
import { Panel } from "./panel";
import { RuleRow } from "./rule-row";
import { CreateRuleButton } from "./create-rule-button";

export function RulesPanel({ rules }: { rules: DetectionRule[] }) {
  return (
    <Panel title="Reglas de detección" description="Crea, activa o desactiva las reglas de negocio de detección." icon={<Icon name="list" />} className="rules-panel">
      <CreateRuleButton />
      {rules.length ? <div className="rules-table-scroll" role="region" aria-label="Reglas de detección" tabIndex={0}>
        <table className="rules-table">
          <caption className="sr-only">Reglas configuradas, descripción, severidad y estado</caption>
          <thead><tr><th scope="col">Regla</th><th scope="col">Descripción</th><th scope="col">Severidad</th><th scope="col">Estado</th></tr></thead>
          <tbody>{rules.map((rule) => <RuleRow key={rule.id} rule={rule} />)}</tbody>
        </table>
      </div> : <div className="rules-empty"><Icon name="list" /><h3>No hay reglas configuradas</h3><p>Pulsa Crear regla para configurar una condición. No se crean reglas ni límites de ejemplo.</p></div>}
      <p className="panel-note">Las reglas activas se evalúan antes del modelo. Si una regla crítica se cumple, decide «Sospechosa» y abre un caso sin consultar IA. Las informativas y altas se conservan como evidencia.</p>
    </Panel>
  );
}
