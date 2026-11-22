"use client";

import { useActionState, useCallback, useState } from "react";
import { updateUser, type UsersState } from "../../actions/users";
import { roleLabels, type AdminUser, type Client, type UserRole } from "../../lib/users";
import { FormField } from "../form-field";
import { FormMessage } from "../form-message";
import { SubmitButton } from "../submit-button";
import { ToggleSwitch } from "../toggle-switch";
import { ClientPicker } from "./client-picker";
import { CreateClientForm } from "./create-client-form";
import { Modal } from "../modal";

const initialState: UsersState = { status: "idle", message: "" };

export function EditUserForm({ user, self, onCancel }: { user: AdminUser; self: boolean; onCancel: () => void }) {
  const [state, action, pending] = useActionState(updateUser, initialState);
  const [role, setRole] = useState<UserRole>(user.rol);
  const [active, setActive] = useState(user.activo);
  const [creatingClient, setCreatingClient] = useState(false);
  const [createdClient, setCreatedClient] = useState<Client | null>(null);
  const [clientSelection, setClientSelection] = useState({ source: user.clienteId, value: user.clienteId ?? "" });
  const clientId = clientSelection.source === user.clienteId ? clientSelection.value : user.clienteId ?? "";
  const roleChanged = role !== user.rol;
  const clientChanged = role === "USUARIO_FINAL" && clientId !== (user.clienteId ?? "");
  const clientCreated = useCallback((client: Client) => {
    setCreatedClient(client);
    setClientSelection({ source: user.clienteId, value: client.id });
    setCreatingClient(false);
  }, [user.clienteId]);
  return <><form action={action} className="user-editor-form" aria-busy={pending}>
    <input type="hidden" name="id" value={user.id} /><input type="hidden" name="activo" value={String(active)} />
    <FormField id="user-name" label="Nombre" icon="user" value="No disponible" readOnly hint="El contrato actual no expone ni permite editar nombres." />
    <FormField id="user-email" label="Correo" icon="mail" type="email" value={user.email} readOnly hint="El correo no se puede modificar mediante esta API." />
    <div className="form-field"><label htmlFor="user-role">Rol *</label>
      <select id="user-role" name={roleChanged ? "rol" : undefined} value={role} onChange={(event) => setRole(event.target.value as UserRole)} disabled={pending || self}>
        {Object.entries(roleLabels).map(([value, label]) => <option value={value} key={value}>{label}</option>)}
      </select>
    </div>
    {roleChanged && <label className="confirmation-field"><input key={role} type="checkbox" name="confirmRoleChange" required disabled={pending} /><span>Confirmo el cambio a {roleLabels[role]}.{role !== "USUARIO_FINAL" && user.clienteId ? " Se eliminará la asociación con el cliente." : ""}</span></label>}
    {role === "USUARIO_FINAL" && <ClientPicker value={clientId} onChange={(value) => setClientSelection({ source: user.clienteId, value })} disabled={pending || self} onCreate={() => setCreatingClient(true)} createdClient={createdClient} />}
    {createdClient?.id === clientId && clientChanged && <p className="field-hint">Cliente creado y seleccionado. Confirma la asignación y pulsa Guardar cambios para vincularlo.</p>}
    {clientChanged && <>
      <input type="hidden" name="updateClient" value="true" /><input type="hidden" name="clienteId" value={clientId} />
      <label className="confirmation-field"><input key={clientId} type="checkbox" name="confirmClientChange" required disabled={pending} /><span>{clientId ? "Confirmo asignar este cliente al usuario." : "Confirmo quitar la asociación del cliente."} Cambiar o quitar la asociación modifica el historial de transacciones al que tendrá acceso.</span></label>
    </>}
    <div className="form-field"><span className="field-label">Estado</span><ToggleSwitch checked={active} pending={pending} disabled={self} label="Estado del usuario" onChange={() => setActive(!active)} checkedLabel="Activo" uncheckedLabel="Inactivo" /></div>
    {self && <p className="field-hint">No puedes desactivar tu propia cuenta ni quitarte el rol de administrador.</p>}
    <FormMessage {...state} />
    <div className="editor-buttons"><button type="button" className="secondary-button" disabled={pending} onClick={onCancel}>Cancelar</button><SubmitButton pending={pending} disabled={self} pendingLabel="Guardando…" className="save-button">Guardar cambios</SubmitButton></div>
  </form>{creatingClient && <Modal title="Crear cliente" onClose={() => setCreatingClient(false)}><CreateClientForm onCreated={clientCreated} onCancel={() => setCreatingClient(false)} /></Modal>}</>;
}
