"use client";

import { useActionState } from "react";
import { createUser, type UsersState } from "../../actions/users";
import { FormField } from "../form-field";
import { FormMessage } from "../form-message";
import { PasswordField } from "../password-field";
import { SubmitButton } from "../submit-button";

const initialState: UsersState = { status: "idle", message: "" };

export function CreateUserForm({ onCancel }: { onCancel: () => void }) {
  const [state, action, pending] = useActionState(createUser, initialState);
  const complete = state.status === "success";
  return <form action={action} className="user-editor-form" aria-busy={pending}>
    <FormField id="new-email" name="email" label="Correo *" icon="mail" type="email" placeholder="persona@example.com" autoComplete="off" maxLength={254} required disabled={pending || complete} />
    <PasswordField id="new-password" name="password" label="Contraseña *" autoComplete="new-password" hint="Entre 12 y 128 caracteres." disabled={pending || complete} />
    <PasswordField id="new-confirm-password" name="confirmPassword" label="Confirmar contraseña *" autoComplete="new-password" disabled={pending || complete} />
    <p className="field-hint">El registro crea un Usuario final. Después pulsa Editar en el listado para asignarle un cliente y gestionar su rol o estado. Tu sesión de administrador se mantiene.</p>
    <FormMessage {...state} />
    <div className="editor-buttons"><button type="button" className="secondary-button" disabled={pending} onClick={onCancel}>{complete ? "Cerrar" : "Cancelar"}</button><SubmitButton pending={pending} disabled={complete} pendingLabel="Creando…" className="save-button">{complete ? "Creado" : "Crear usuario"}</SubmitButton></div>
  </form>;
}
