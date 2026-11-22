"use client";

import { useState } from "react";
import { Icon } from "./app-icon";
import { FormField, type FormFieldProps } from "./form-field";

type PasswordFieldProps = Omit<FormFieldProps, "icon" | "type" | "trailing">;

export function PasswordField(props: PasswordFieldProps) {
  const [visible, setVisible] = useState(false);
  return (
    <FormField
      minLength={12}
      maxLength={128}
      required
      {...props}
      type={visible ? "text" : "password"}
      icon="lock"
      trailing={
        <button className="password-toggle" type="button" onClick={() => setVisible(!visible)} aria-label={`${visible ? "Ocultar" : "Mostrar"} ${props.label.toLowerCase()}`} aria-controls={props.id} aria-pressed={visible}>
          <Icon name={visible ? "eye-off" : "eye"} />
        </button>
      }
    />
  );
}
