import type { ModelVersion } from "../../lib/metrics";
import { Icon } from "../app-icon";
import { Panel } from "./panel";

export function ModelCard({ model }: { model: ModelVersion | null }) {
  return (
    <Panel title="Versión activa del modelo" description="Modelo de detección en producción." icon={<Icon name="chip" />} className="model-panel">
      {model ? <>
        <div className="model-version">{model.version.startsWith("v") ? model.version : `v${model.version}`}</div>
        <dl className="model-details">
          <div><Icon name="calendar" /><div><dt>Fecha de registro</dt><dd>{new Intl.DateTimeFormat("es-CO", { timeZone: "America/Bogota", day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" }).format(new Date(model.creadoEn))}</dd></div></div>
          <div><Icon name="layers" /><div><dt>Tipo</dt><dd>Clasificación de fraude</dd></div></div>
          <div className="model-status"><span aria-hidden="true" /> <dd>Estado: Activo</dd></div>
        </dl>
        <p className="panel-note">La API informa el registro de la versión; no expone su fecha de activación ni verifica el despliegue de Python.</p>
      </> : <div className="dashboard-empty"><Icon name="chip" /><p>No hay un modelo activo configurado.</p></div>}
    </Panel>
  );
}
