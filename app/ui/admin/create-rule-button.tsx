"use client";

import { useActionState, useState } from "react";
import { createRule, type DetectionState } from "../../actions/detection";
import { ruleSeverityLabels, ruleTypeLabels, type RuleSeverity, type RuleType } from "../../lib/detection";
import { Icon } from "../app-icon";
import { FormField } from "../form-field";
import { FormMessage } from "../form-message";
import { Modal } from "../modal";
import { SubmitButton } from "../submit-button";
import { ToggleSwitch } from "../toggle-switch";

const initialState: DetectionState = { status: "idle", message: "" };

function CreateRuleDialog({ onClose }: { onClose: () => void }) {
  const [state, action, pending] = useActionState(createRule, initialState);
  const [nombre, setName] = useState("");
  const [tipo, setType] = useState<RuleType>("MONTO_MAYOR");
  const [severidad, setSeverity] = useState<RuleSeverity>("informativa");
  const [valor, setValue] = useState("");
  const [active, setActive] = useState(false);
  const complete = state.status === "success";
  const disabled = pending || complete;
  return <Modal title="Crear regla de detección" onClose={() => { if (!pending) onClose(); }}>
    <form action={action} className="create-rule-form" aria-busy={pending}>
      <FormField id="rule-name" name="nombre" label="Nombre *" icon="edit" value={nombre} onChange={(event) => setName(event.target.value)} maxLength={120} required disabled={disabled} autoComplete="off" />
      <div><label className="field-label" htmlFor="rule-type">Tipo de regla *</label><select id="rule-type" name="tipo" value={tipo} onChange={(event) => setType(event.target.value as RuleType)} required disabled={disabled} aria-describedby="rule-type-hint">
        {Object.entries(ruleTypeLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
      </select><p className="field-hint" id="rule-type-hint">{tipo === "MONTO_MAYOR" ? "Se cumple si el monto de la transacción es estrictamente mayor que el límite indicado." :
        tipo === "RATIO_PROMEDIO_30D_MAYOR" ? "Se cumple si el monto dividido entre el promedio del cliente de los últimos 30 días es estrictamente mayor que el múltiplo indicado." :
        "Se cumple cuando el cliente realiza su primera transacción en una categoría de comercio. No requiere un valor numérico."}</p></div>
      {tipo !== "PRIMERA_CATEGORIA" && <FormField id="rule-value" name="valor" label={tipo === "MONTO_MAYOR" ? "Límite de monto (COP) *" : "Múltiplo del promedio *"} icon="target" type="text" inputMode="decimal" pattern="([0-9]+([.,][0-9]+)?|[.,][0-9]+)" value={valor} onChange={(event) => setValue(event.target.value)} required disabled={disabled} hint="Número mayor que 0, sin separadores de miles. Admite decimales con punto o coma." />}
      <div><label className="field-label" htmlFor="rule-severity">Severidad *</label><select id="rule-severity" name="severidad" value={severidad} onChange={(event) => setSeverity(event.target.value as RuleSeverity)} required disabled={disabled}>
        {Object.entries(ruleSeverityLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
      </select><p className="field-hint">{severidad === "critica" ? "Si está activa y se cumple, decide «Sospechosa» y abre un caso sin consultar el modelo de IA." : "Se conserva como evidencia; no fuerza el resultado ni omite el modelo de IA."}</p></div>
      <div><span className="field-label">Estado inicial</span><input type="hidden" name="activa" value={String(active)} /><ToggleSwitch checked={active} pending={pending} disabled={complete} onChange={() => setActive(!active)} label="Activar regla al crear" /><p className="field-hint">Desactivada por defecto. Puedes activarla ahora o desde el listado después de revisarla.</p></div>
      <FormMessage {...state} />
      <div className="editor-buttons"><button type="button" className="secondary-button" disabled={pending} onClick={onClose}>{complete ? "Cerrar" : "Cancelar"}</button>{!complete && <SubmitButton pending={pending} pendingLabel="Creando…" className="save-button"><Icon name="plus" />Crear regla</SubmitButton>}</div>
    </form>
  </Modal>;
}

export function CreateRuleButton() {
  const [open, setOpen] = useState(false);
  return <><div className="rules-toolbar"><button type="button" className="save-button" onClick={() => setOpen(true)}><Icon name="plus" />Crear regla</button></div>
    {open && <CreateRuleDialog onClose={() => setOpen(false)} />}</>;
}
