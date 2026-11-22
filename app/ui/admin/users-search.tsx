export function UsersSearch({ buscar }: { buscar: string }) {
  return <form action="/admin/usuarios" className="users-search" role="search">
    <label className="sr-only" htmlFor="users-search">Buscar usuarios por correo</label>
    <input id="users-search" name="buscar" type="search" placeholder="Buscar por correo electrónico" defaultValue={buscar} maxLength={80} />
    <button type="submit" className="secondary-button">Buscar</button>
  </form>;
}
