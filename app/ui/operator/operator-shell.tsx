import type { ReactNode } from "react";
import { ApplicationShell } from "../application-shell";
import { NavigationHeader } from "../navigation-header";

const navigation = [{ label: "Bandeja de alertas", icon: "bell", href: "/operador/alertas" }] as const;

export function OperatorShell({ email, children }: { email: string; children: ReactNode }) {
  return <ApplicationShell className="alerts-main" header={<NavigationHeader email={email} role="Operador" home="/operador/alertas" activePath="/operador/alertas" items={navigation} />}>{children}</ApplicationShell>;
}
