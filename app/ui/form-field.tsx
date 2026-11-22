import type { ComponentProps, ReactNode } from "react";
import { Icon } from "./app-icon";

export type FormFieldProps = ComponentProps<"input"> & {
  id: string;
  label: string;
  icon: ComponentProps<typeof Icon>["name"];
  hint?: string;
  trailing?: ReactNode;
};

export function FormField({ id, label, icon, hint, trailing, ...inputProps }: FormFieldProps) {
  const describedBy = [inputProps["aria-describedby"], hint ? `${id}-hint` : undefined].filter(Boolean).join(" ") || undefined;
  return (
    <div className="form-field">
      <label htmlFor={id}>{label}</label>
      <div className="input-wrap">
        <Icon name={icon} />
        <input {...inputProps} id={id} aria-describedby={describedBy} />
        {trailing}
      </div>
      {hint && <p className="field-hint" id={`${id}-hint`}>{hint}</p>}
    </div>
  );
}
