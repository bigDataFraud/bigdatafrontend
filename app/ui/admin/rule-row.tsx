"use client";

import { useActionState } from "react";
import { toggleRule, type DetectionState } from "../../actions/detection";
import { ruleDescription, type DetectionRule } from "../../lib/detection";
import { Icon } from "../app-icon";
import { FormMessage } from "../form-message";
import { ToggleSwitch } from "../toggle-switch";
import { SeverityBadge } from "./severity-badge";

const initialState: DetectionState = { status: "idle", message: "" };

export function RuleRow({ rule }: { rule: DetectionRule }) {
  const [state, action, pending] = useActionState(toggleRule, initialState);
  const icon = rule.tipo === "MONTO_MAYOR" ? "wallet" : rule.tipo === "RATIO_PROMEDIO_30D_MAYOR" ? "layers" : "target";
  return (
    <tr>
      <th scope="row"><div className="rule-name"><Icon name={icon} /><div><span>{rule.nombre}</span><small title={rule.id}>ID: {rule.id.slice(0, 8)}</small></div></div></th>
      <td>{ruleDescription(rule)}</td>
      <td><SeverityBadge severity={rule.severidad} /></td>
      <td>
        <form action={action} aria-busy={pending}>
          <input type="hidden" name="id" value={rule.id} />
          <input type="hidden" name="activa" value={String(!rule.activa)} />
          <ToggleSwitch checked={rule.activa} pending={pending} label={`${rule.activa ? "Desactivar" : "Activar"} regla ${rule.nombre}`} />
          <FormMessage {...state} />
        </form>
      </td>
    </tr>
  );
}
