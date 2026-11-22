import { NavigationHeader } from "../navigation-header";

const navigation = [
  { label: "Métricas", icon: "chart", href: "/admin/metricas" },
  { label: "Usuarios", icon: "users", href: "/admin/usuarios" },
  { label: "Detección", icon: "target", href: "/admin/deteccion" },
  { label: "Auditoría", icon: "document", href: "/admin/auditoria" },
] as const;

export function AdminHeader({ email, activePath = "/admin/metricas" }: { email: string; activePath?: string }) {
  return <NavigationHeader email={email} role="Administrador" home="/admin/metricas" activePath={activePath} items={navigation} />;
}
