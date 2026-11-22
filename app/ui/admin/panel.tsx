import type { ReactNode } from "react";

export function Panel({ title, description, children, className = "", icon }: {
  title: string;
  description?: string;
  children: ReactNode;
  className?: string;
  icon?: ReactNode;
}) {
  return (
    <section className={`dashboard-panel ${className}`}>
      <div className="panel-heading">{icon}<div><h2>{title}</h2>{description && <p>{description}</p>}</div></div>
      {children}
    </section>
  );
}
