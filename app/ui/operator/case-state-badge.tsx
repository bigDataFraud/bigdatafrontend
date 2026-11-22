export function CaseStateBadge({ state }: { state: "Abierto" | "Cerrado" }) {
  return <span className={`case-state ${state === "Cerrado" ? "case-closed" : ""}`}>{state}</span>;
}
