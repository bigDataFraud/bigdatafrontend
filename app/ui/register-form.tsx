"use client";

import { useActionState } from "react";
import { register, type AuthState } from "../actions/auth";
import { AuthSwitch } from "./auth-switch";
import { FormField } from "./form-field";
import { FormMessage } from "./form-message";
import { PasswordField } from "./password-field";
import { SubmitButton } from "./submit-button";

const initialState: AuthState = { status: "idle", message: "" };

export function RegisterForm() {
  const [state, action, pending] = useActionState(register, initialState);
  const complete = state.status === "success";
  return (
    <>
      <form action={action} className="login-form register-form" aria-busy={pending}>
        <FormField id="full-name" label="Nombre completo" icon="user" type="text" placeholder="Laura Torres García" autoComplete="name" maxLength={160} disabled={pending || complete} hint="Opcional. La API actual no guarda el nombre." />
        <FormField id="email" name="email" label="Correo electrónico" icon="mail" type="email" placeholder="laura.torres@universidad.edu.co" autoComplete="username" maxLength={254} required disabled={pending || complete} />
        <PasswordField id="password" name="password" label="Contraseña" placeholder="••••••••••••" autoComplete="new-password" hint="Entre 12 y 128 caracteres." disabled={pending || complete} />
        <PasswordField id="confirm-password" name="confirmPassword" label="Confirmar contraseña" placeholder="••••••••••••" autoComplete="new-password" disabled={pending || complete} />
        <FormMessage {...state} />
        <SubmitButton pending={pending} disabled={complete} pendingLabel="Creando cuenta…">
          {complete ? "Cuenta creada" : "Registrarme"}
        </SubmitButton>
      </form>
      <AuthSwitch prompt="Ya tengo cuenta" href="/" label="Iniciar sesión" />
    </>
  );
}
