export function StatusBadge({ active }: { active: boolean }) {
  return <span className={`status-badge ${active ? "status-active" : "status-inactive"}`}><span aria-hidden="true" />{active ? "Activo" : "Inactivo"}</span>;
}
