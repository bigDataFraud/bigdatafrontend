"use client";

import { useState } from "react";
import { usersHref, type UsersPage } from "../../lib/users";
import { Icon } from "../app-icon";
import { CreateUserForm } from "./create-user-form";
import { EditUserForm } from "./edit-user-form";
import { Pagination } from "./pagination";
import { UserRow } from "./user-row";
import { UsersSearch } from "./users-search";

export function UsersWorkspace({ data, adminId, buscar }: { data: UsersPage; adminId: string; buscar: string }) {
  const [editingId, setEditingId] = useState<string | null>(data.items.find((user) => user.id !== adminId)?.id ?? data.items[0]?.id ?? null);
  const [creating, setCreating] = useState(false);
  const selected = data.items.find((user) => user.id === editingId);
  const closeEditor = () => { setEditingId(null); setCreating(false); };
  return <div className="users-layout">
    <section className="dashboard-panel users-list-panel" aria-labelledby="users-list-title">
      <div className="users-list-heading"><h2 id="users-list-title">Listado de usuarios</h2><button type="button" className="save-button" onClick={() => { setCreating(true); setEditingId(null); }}><Icon name="plus" />Crear usuario</button></div>
      <UsersSearch buscar={buscar} />
      <div className="users-table-scroll" role="region" aria-label="Listado de usuarios" tabIndex={0}>
        <table className="users-table"><caption className="sr-only">Usuarios, correos, roles, estados y acciones</caption>
          <thead><tr><th scope="col">Usuario (ID)</th><th scope="col">Correo</th><th scope="col">Rol</th><th scope="col">Cliente</th><th scope="col">Estado</th><th scope="col">Acciones</th></tr></thead>
          <tbody>{data.items.map((user) => <UserRow key={user.id} user={user} self={user.id === adminId} selected={user.id === editingId} onEdit={() => { setCreating(false); setEditingId(user.id); }} onStatusChange={() => { if (editingId === user.id) setEditingId(null); }} />)}</tbody>
        </table>
      </div>
      {!data.items.length && <p className="users-empty">{buscar ? "No hay usuarios con ese correo en esta página." : "No hay usuarios en esta página."}</p>}
      <Pagination page={data.page} total={data.total} limit={data.limit} href={(page) => usersHref(page, buscar)} />
      <p className="panel-note">La API identifica usuarios por correo e ID; no expone nombres.</p>
    </section>
    <aside className="dashboard-panel user-editor" aria-label={creating ? "Crear usuario" : "Editar usuario"}>
      <div className="panel-heading"><Icon name={creating ? "plus" : "edit"} /><div><h2>{creating ? "Crear usuario" : "Editar usuario"}</h2><p>{creating ? "Registra una cuenta nueva." : "Actualiza el rol, el estado y la asociación de cliente."}</p></div></div>
      {creating ? <CreateUserForm onCancel={closeEditor} /> : selected ? <EditUserForm key={selected.id} user={selected} self={selected.id === adminId} onCancel={closeEditor} /> : <p className="users-editor-empty">Selecciona «Editar» en el listado para gestionar una cuenta.</p>}
    </aside>
  </div>;
}
