import type { ReactNode } from "react";
import { ApplicationShell } from "../application-shell";
import { NavigationHeader } from "../navigation-header";

const navigation = [
  { label: "Mis transacciones", icon: "wallet", href: "/usuario/transacciones" },
  { label: "Importar CSV", icon: "upload", href: "/usuario/importar" },
] as const;

export function UserShell({ email, children, activePath = "/usuario/transacciones", className = "transactions-main" }: { email: string; children: ReactNode; activePath?: string; className?: string }) {
  return <ApplicationShell className={className} header={<NavigationHeader email={email} role="Usuario final" home="/usuario/transacciones" activePath={activePath} items={navigation} />}>{children}</ApplicationShell>;
}
