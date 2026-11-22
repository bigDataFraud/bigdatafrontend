import type { ComponentProps } from "react";
import { Icon } from "../app-icon";

export function MetricCard({ icon, value, label, className = "" }: {
  icon: ComponentProps<typeof Icon>["name"];
  value: string;
  label: string;
  className?: string;
}) {
  return <article className={`metric-card ${className}`}><Icon name={icon} /><strong>{value}</strong><h2>{label}</h2></article>;
}
