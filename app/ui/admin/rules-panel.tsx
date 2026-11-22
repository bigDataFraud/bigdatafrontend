import type { DetectionRule } from "../../lib/detection";
import { Icon } from "../app-icon";
import { Panel } from "./panel";
import { RuleRow } from "./rule-row";

export function RulesPanel({ rules }: { rules: DetectionRule[] }) {
  return (
    <Panel title="Reglas de detección" description="Activa o desactiva las reglas de negocio que complementan al modelo." icon={<Icon name="list" />} className="rules-panel">
      {rules.length ? <div className="rules-table-scroll" role="region" aria-label="Reglas de detección" tabIndex={0}>
        <table className="rules-table">
          <caption className="sr-only">Reglas configuradas, descripción, severidad y estado</caption>
          <thead><tr><th scope="col">Regla</th><th scope="col">Descripción</th><th scope="col">Severidad</th><th scope="col">Estado</th></tr></thead>
          <tbody>{rules.map((rule) => <RuleRow key={rule.id} rule={rule} />)}</tbody>
        </table>
      </div> : <div className="rules-empty"><Icon name="list" /><h3>No hay reglas configuradas</h3><p>El backend no crea reglas por defecto. No se han añadido reglas de ejemplo.</p></div>}
      <p className="panel-note">Las reglas se evalúan después de una respuesta válida del modelo. Una regla crítica activada fuerza el resultado «Sospechosa».</p>
    </Panel>
  );
}
