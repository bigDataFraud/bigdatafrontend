import type { ReactNode } from "react";

export function SubmitButton({ pending, disabled, pendingLabel, children, className = "login-button" }: {
  pending: boolean;
  disabled?: boolean;
  pendingLabel: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <button className={className} type="submit" disabled={pending || disabled}>
      {pending && <span className="spinner" aria-hidden="true" />}
      {pending ? pendingLabel : children}
    </button>
  );
}
