import Link from "next/link";
import type { ComponentProps } from "react";
import { logout } from "../actions/auth";
import { Icon } from "./app-icon";

export type NavigationItem = { label: string; icon: ComponentProps<typeof Icon>["name"]; href: string };

export function NavigationHeader({ email, role, home, activePath, items }: {
  email: string; role: string; home: string; activePath: string; items: readonly NavigationItem[];
}) {
  return <header className="admin-header">
    <Link href={home} className="admin-brand"><Icon name="shield" /><span><strong>FraudeFin</strong><small>Detección de fraude financiero</small></span></Link>
    <nav className="admin-nav" aria-label={`Navegación de ${role}`}>
      {items.map((item) => <Link key={item.href} href={item.href} className={`admin-nav-link ${activePath === item.href ? "active" : ""}`} aria-current={activePath === item.href ? "page" : undefined}><Icon name={item.icon} />{item.label}</Link>)}
    </nav>
    <details className="profile-menu">
      <summary><Icon name="user" /><span className="profile-email" title={email}>{email}</span><Icon name="chevron" /></summary>
      <div className="profile-popover"><p>{email}</p><form action={logout}><button type="submit">Cerrar sesión</button></form></div>
    </details>
  </header>;
}
