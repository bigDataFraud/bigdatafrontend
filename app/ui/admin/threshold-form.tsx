"use client";

import { useActionState, useState } from "react";
import { saveThreshold, type DetectionState } from "../../actions/detection";
import { Icon } from "../app-icon";
import { FormMessage } from "../form-message";
import { SubmitButton } from "../submit-button";

const initialState: DetectionState = { status: "idle", message: "" };

export function ThresholdForm({ threshold }: { threshold: number }) {
  const [state, action, pending] = useActionState(saveThreshold, initialState);
  const [value, setValue] = useState(String(threshold));
  return (
    <section className="dashboard-panel threshold-panel" aria-labelledby="threshold-title">
      <form action={action} aria-busy={pending}>
        <div className="threshold-controls">
          <div className="panel-heading"><Icon name="target" /><div><h2 id="threshold-title">Umbral de detección</h2><p>Probabilidad mínima (0 a 1) para generar una alerta.</p></div></div>
          <label className="sr-only" htmlFor="threshold">Umbral de detección</label>
          <input id="threshold" className="threshold-input" type="number" name="umbral" value={value} onChange={(event) => setValue(event.target.value)} min={0} max={1} step="any" inputMode="decimal" required disabled={pending} aria-describedby="threshold-range" />
          <span id="threshold-range" className="threshold-range">(rango: 0,00 – 1,00)</span>
          <SubmitButton pending={pending} pendingLabel="Guardando…" className="save-button"><Icon name="save" />Guardar cambios</SubmitButton>
        </div>
        <FormMessage {...state} />
      </form>
    </section>
  );
}
