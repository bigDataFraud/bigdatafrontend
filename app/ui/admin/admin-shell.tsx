import type { ReactNode } from "react";
import { AdminHeader } from "./admin-header";
import { ApplicationShell } from "../application-shell";

export function AdminShell({ email, activePath, children, className = "" }: {
  email: string; activePath: string; children: ReactNode; className?: string;
}) {
  return <ApplicationShell header={<AdminHeader email={email} activePath={activePath} />} className={className}>{children}</ApplicationShell>;
}
