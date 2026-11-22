import type { ReactNode } from "react";

export function PageHeading({ title, description, children, icon }: { title: string; description: string; children?: ReactNode; icon?: ReactNode }) {
  return <div className="dashboard-title"><div><h1>{icon}{title}</h1><p>{description}</p></div>{children}</div>;
}
