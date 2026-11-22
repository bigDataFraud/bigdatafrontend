"use client";

import { useActionState } from "react";
import { updateUser, type UsersState } from "../../actions/users";
import { roleLabels, type AdminUser } from "../../lib/users";
import { Icon } from "../app-icon";
import { FormMessage } from "../form-message";
import { StatusBadge } from "./status-badge";

const initialState: UsersState = { status: "idle", message: "" };

export function UserRow({ user, self, selected, onEdit, onStatusChange }: { user: AdminUser; self: boolean; selected: boolean; onEdit: () => void; onStatusChange: () => void }) {
  const [state, action, pending] = useActionState(updateUser, initialState);
  return <tr className={selected ? "selected-user" : ""}>
    <th scope="row"><span className="user-id" title={user.id}>{user.id.slice(0, 8)}</span>{self && <small className="self-tag">Tu cuenta</small>}</th>
    <td className="user-email">{user.email}</td><td>{roleLabels[user.rol]}</td><td className="user-client-cell">{user.clienteId ? <span title={user.clienteId}>{user.clienteId.slice(0, 8)}</span> : user.rol === "USUARIO_FINAL" ? <span className="client-unassigned">Sin asignar</span> : "—"}</td><td><StatusBadge active={user.activo} /></td>
    <td><div className="user-row-actions">
      <button type="button" className="outline-button edit-button" onClick={onEdit} disabled={pending} aria-label={`Editar ${user.email}`}><Icon name="edit" />Editar</button>
      <form action={action} onSubmit={(event) => {
        if (user.activo && !window.confirm(`¿Desactivar la cuenta ${user.email}? No podrá iniciar sesión mientras esté inactiva.`)) {
          event.preventDefault();
          return;
        }
        onStatusChange();
      }} aria-busy={pending}>
        <input type="hidden" name="id" value={user.id} /><input type="hidden" name="activo" value={String(!user.activo)} />
        <button type="submit" className="outline-button" disabled={pending || self} title={self ? "No puedes desactivar tu propia cuenta" : undefined}><Icon name="ban" />{pending ? "Guardando…" : user.activo ? "Desactivar" : "Activar"}</button>
      </form>
    </div><FormMessage {...state} /></td>
  </tr>;
}
