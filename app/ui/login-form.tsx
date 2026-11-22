"use client";

import { useActionState } from "react";
import { login, type AuthState } from "../actions/auth";
import { AuthSwitch } from "./auth-switch";
import { FormField } from "./form-field";
import { FormMessage } from "./form-message";
import { PasswordField } from "./password-field";
import { SubmitButton } from "./submit-button";

const initialState: AuthState = { status: "idle", message: "" };

export function LoginForm() {
  const [state, action, pending] = useActionState(login, initialState);
  return (
    <>
      <form action={action} className="login-form" aria-busy={pending}>
        <FormField id="email" name="email" label="Correo electrónico" icon="mail" type="email" placeholder="ejemplo@universidad.edu.co" autoComplete="username" maxLength={254} required disabled={pending} />
        <PasswordField id="password" name="password" label="Contraseña" placeholder="Ingresa tu contraseña" autoComplete="current-password" disabled={pending} />
        <FormMessage {...state} />
        <SubmitButton pending={pending} disabled={state.status === "success"} pendingLabel="Iniciando sesión…">
          {state.status === "success" ? "Sesión iniciada" : "Iniciar sesión"}
        </SubmitButton>
      </form>
      <AuthSwitch prompt="¿Aún no tienes cuenta?" href="/registro" label="Crear cuenta" />
    </>
  );
}
