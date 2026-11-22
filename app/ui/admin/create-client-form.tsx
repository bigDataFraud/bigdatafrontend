"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { createClient, type CreateClientState } from "../../actions/clients";
import { colombiaToday } from "../../lib/client-creation";
import type { Client } from "../../lib/users";
import { FormField } from "../form-field";
import { FormMessage } from "../form-message";
import { SubmitButton } from "../submit-button";

const initialState: CreateClientState = { status: "idle", message: "" };
const emptyValues = { nombre: "", apellido: "", genero: "", ocupacion: "", fechaNacimiento: "", ciudad: "", estado: "", lat: "", long: "" };

export function CreateClientForm({ onCreated, onCancel }: { onCreated: (client: Client) => void; onCancel: () => void }) {
  const [state, action, pending] = useActionState(createClient, initialState);
  const [values, setValues] = useState(emptyValues);
  const applied = useRef("");
  useEffect(() => {
    if (state.client && applied.current !== state.client.id) {
      applied.current = state.client.id;
      onCreated(state.client);
    }
  }, [state.client, onCreated]);
  const update = (key: keyof typeof emptyValues, value: string) => setValues((previous) => ({ ...previous, [key]: value }));
  const disabled = pending || state.status === "success";
  return <form action={action} className="client-create-form" aria-busy={pending}>
    <p>Completa los datos del cliente. Se creará en el catálogo y quedará seleccionado para asignarlo al usuario al guardar.</p>
    <div className="client-create-fields">
      <FormField id="client-name" name="nombre" label="Nombre *" icon="user" value={values.nombre} onChange={(event) => update("nombre", event.target.value)} maxLength={120} required disabled={disabled} autoComplete="given-name" />
      <FormField id="client-surname" name="apellido" label="Apellido *" icon="user" value={values.apellido} onChange={(event) => update("apellido", event.target.value)} maxLength={120} required disabled={disabled} autoComplete="family-name" />
      <div className="form-field"><label htmlFor="client-gender">Género *</label><select id="client-gender" name="genero" value={values.genero} onChange={(event) => update("genero", event.target.value)} required disabled={disabled}><option value="">Selecciona</option><option value="F">Femenino (F)</option><option value="M">Masculino (M)</option></select></div>
      <FormField id="client-birth" name="fechaNacimiento" label="Fecha de nacimiento *" icon="calendar" type="date" value={values.fechaNacimiento} onChange={(event) => update("fechaNacimiento", event.target.value)} max={colombiaToday()} required disabled={disabled} autoComplete="bday" />
      <FormField id="client-job" name="ocupacion" label="Ocupación *" icon="document" value={values.ocupacion} onChange={(event) => update("ocupacion", event.target.value)} maxLength={200} required disabled={disabled} />
      <FormField id="client-city" name="ciudad" label="Ciudad *" icon="store" value={values.ciudad} onChange={(event) => update("ciudad", event.target.value)} maxLength={120} required disabled={disabled} autoComplete="address-level2" />
      <FormField id="client-region" name="estado" label="Estado / departamento *" icon="store" value={values.estado} onChange={(event) => update("estado", event.target.value)} maxLength={120} required disabled={disabled} autoComplete="address-level1" />
      <FormField id="client-lat" name="lat" label="Latitud *" icon="target" type="number" step="any" min={-90} max={90} value={values.lat} onChange={(event) => update("lat", event.target.value)} required disabled={disabled} />
      <FormField id="client-long" name="long" label="Longitud *" icon="target" type="number" step="any" min={-180} max={180} value={values.long} onChange={(event) => update("long", event.target.value)} required disabled={disabled} />
    </div>
    <p className="field-hint">Ingresa la ubicación real del cliente. La creación y la asignación son operaciones separadas; no se asignará hasta confirmar y guardar el usuario.</p>
    <FormMessage {...state} />
    <div className="editor-buttons"><button type="button" className="secondary-button" disabled={pending} onClick={onCancel}>Cancelar</button><SubmitButton pending={pending} disabled={disabled} pendingLabel="Creando cliente…" className="save-button">Crear y seleccionar</SubmitButton></div>
  </form>;
}
