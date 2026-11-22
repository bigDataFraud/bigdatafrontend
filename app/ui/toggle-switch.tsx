export function ToggleSwitch({ checked, pending, label, onChange, disabled = false, checkedLabel = "Activada", uncheckedLabel = "Desactivada" }: {
  checked: boolean; pending: boolean; label: string; onChange?: () => void; disabled?: boolean; checkedLabel?: string; uncheckedLabel?: string;
}) {
  return (
    <button type={onChange ? "button" : "submit"} onClick={onChange} role="switch" aria-checked={checked} aria-label={label} disabled={pending || disabled} className="toggle-control">
      <span className={`toggle-track ${checked ? "checked" : ""}`} aria-hidden="true"><span /></span>
      <span>{pending ? "Guardando…" : checked ? checkedLabel : uncheckedLabel}</span>
    </button>
  );
}
