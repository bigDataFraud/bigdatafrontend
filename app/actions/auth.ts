"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";

export type AuthState = {
  status: "idle" | "error" | "success";
  message: string;
};

function error(message: string): AuthState {
  return { status: "error", message };
}

async function apiError(response: Response, fallback: string): Promise<string> {
  if (response.status === 401) return "Correo o contraseña incorrectos.";
  if (response.status === 429) return "Demasiados intentos. Espera un momento antes de volver a intentarlo.";
  if (response.status === 409) return "Ya existe una cuenta con este correo electrónico.";
  if (response.status >= 500) return "El servicio no está disponible. Inténtalo de nuevo más tarde.";
  const body: unknown = await response.json().catch(() => null);
  if (body && typeof body === "object" && "message" in body) {
    const message = body.message;
    if (typeof message === "string") return message;
    if (Array.isArray(message) && message.every((item) => typeof item === "string")) return message.join(". ");
  }
  return fallback;
}

function credentials(formData: FormData): { email: string; password: string } | { message: string } {
  const emailValue = formData.get("email");
  const password = formData.get("password");
  if (typeof emailValue !== "string" || typeof password !== "string") return { message: "Ingresa tu correo y contraseña." };
  const email = emailValue.trim().toLowerCase();
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { message: "Ingresa un correo electrónico válido." };
  if (password.length < 12 || password.length > 128) return { message: "La contraseña debe tener entre 12 y 128 caracteres." };
  return { email, password };
}

function apiBaseUrl() {
  return (process.env.API_BASE_URL ?? process.env.NEXT_PUBLIC_API_BASE_URL)?.replace(/\/$/, "");
}

function postCredentials(baseUrl: string, path: string, body: { email: string; password: string }) {
  return fetch(`${baseUrl}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    cache: "no-store",
    signal: AbortSignal.timeout(10_000),
  });
}

export async function register(_previousState: AuthState, formData: FormData): Promise<AuthState> {
  const values = credentials(formData);
  if ("message" in values) return error(values.message);
  if (formData.get("confirmPassword") !== values.password) return error("Las contraseñas no coinciden.");
  const baseUrl = apiBaseUrl();
  if (!baseUrl) return error("La conexión con el servicio aún no está configurada.");
  try {
    // The API is strict: neither full name nor password confirmation is accepted.
    const response = await postCredentials(baseUrl, "/auth/register", { email: values.email, password: values.password });
    if (!response.ok) return error(await apiError(response, "No fue posible crear la cuenta. Revisa tus datos."));
    const account = await response.json();
    if (response.status !== 201 || !account || typeof account.id !== "string" ||
      typeof account.email !== "string" || account.rol !== "USUARIO_FINAL" || account.clienteId !== null) {
      return error("No pudimos confirmar el registro. Intenta iniciar sesión antes de volver a registrarte.");
    }
    return { status: "success", message: "Cuenta creada correctamente. Ya puedes iniciar sesión. Para analizar transacciones, un administrador deberá asociar tu cuenta a un cliente." };
  } catch {
    return error("No pudimos confirmar el registro. Revisa tu conexión e intenta iniciar sesión antes de volver a registrarte.");
  }
}

export async function login(_previousState: AuthState, formData: FormData): Promise<AuthState> {
  const values = credentials(formData);
  if ("message" in values) return error(values.message);

  const baseUrl = apiBaseUrl();
  if (!baseUrl) return error("La conexión con el servicio aún no está configurada.");

  let destination: string | null = null;
  try {
    const response = await postCredentials(baseUrl, "/auth/login", { email: values.email, password: values.password });
    if (!response.ok) return error(await apiError(response, "No fue posible iniciar sesión. Revisa tus datos."));
    const session = await response.json();
    if (!session || typeof session.accessToken !== "string" || !session.accessToken || session.tokenType !== "Bearer" ||
      !Number.isSafeInteger(session.expiresIn) || session.expiresIn <= 0) {
      return error("El servicio devolvió una sesión inválida.");
    }
    const profileResponse = await fetch(`${baseUrl}/auth/me`, {
      headers: { Authorization: `Bearer ${session.accessToken}` },
      cache: "no-store",
      signal: AbortSignal.timeout(10_000),
    });
    if (!profileResponse.ok) return error(await apiError(profileResponse, "No fue posible verificar el perfil de usuario."));
    const profile = await profileResponse.json();
    if (!profile || typeof profile.id !== "string" || typeof profile.email !== "string" ||
      !["USUARIO_FINAL", "OPERADOR", "ADMINISTRADOR"].includes(profile.rol)) {
      return error("No fue posible verificar el perfil de usuario.");
    }
    (await cookies()).set("fraude_session", session.accessToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: session.expiresIn,
    });
    destination = profile.rol === "ADMINISTRADOR" ? "/admin/metricas" : profile.rol === "OPERADOR" ? "/operador/alertas" : "/usuario/transacciones";
  } catch {
    return error("No pudimos conectar con el servicio. Inténtalo de nuevo.");
  }
  if (destination) redirect(destination);
  return { status: "success", message: "Sesión iniciada correctamente. La siguiente pantalla estará disponible próximamente." };
}

export async function logout() {
  (await cookies()).delete("fraude_session");
  redirect("/");
}
