import type { ReactNode } from "react";

export function ApplicationShell({ header, children, className = "" }: { header: ReactNode; children: ReactNode; className?: string }) {
  return <div className="admin-shell">{header}<main className={`dashboard-main ${className}`}>{children}</main></div>;
}
