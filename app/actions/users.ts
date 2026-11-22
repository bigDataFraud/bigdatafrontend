"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { ApiError, apiRequest, requireAdministrator } from "../lib/admin-api";
import { isUserId, isUserRole, parseUser } from "../lib/users";

export type UsersState = { status: "idle" | "success" | "error"; message: string };

function fail(error: unknown): UsersState {
  if (error instanceof ApiError && error.status === 401) redirect("/");
  const status = error instanceof ApiError ? error.status : undefined;
  return { status: "error", message:
    status === 403 ? "Solo un administrador puede gestionar usuarios." :
    status === 409 ? "El correo ya está registrado o la asociación entra en conflicto." :
    status === 404 ? "El usuario ya no existe. Actualiza el listado." :
    status === 400 ? "El cambio no está permitido. Revisa el rol y el estado del usuario." :
    status === 429 ? "Demasiadas solicitudes. Espera un minuto antes de volver a intentarlo." :
    "No pudimos confirmar la operación. Actualiza el listado antes de volver a intentarlo.",
  };
}

export async function updateUser(_previous: UsersState, data: FormData): Promise<UsersState> {
  let changingClient = false;
  try {
    const admin = await requireAdministrator();
    const id = data.get("id");
    const active = data.get("activo");
    const role = data.get("rol");
    if (!isUserId(id) || (active !== "true" && active !== "false") || (role !== null && !isUserRole(role))) {
      return { status: "error", message: "El usuario, el rol o el estado no son válidos." };
    }
    if (role !== null && data.get("confirmRoleChange") !== "on") return { status: "error", message: "Confirma el cambio de rol antes de guardar." };
    const activo = active === "true";
    if (id === admin.id && (!activo || (role !== null && role !== "ADMINISTRADOR"))) {
      return { status: "error", message: "No puedes desactivar tu cuenta ni quitarte el rol de administrador." };
    }
    const updateClient = data.get("updateClient");
    if (updateClient !== null && updateClient !== "true") return { status: "error", message: "La operación de asociación no es válida." };
    changingClient = updateClient === "true";
    let clienteId: string | null | undefined;
    if (changingClient) {
      const selectedClient = data.get("clienteId");
      if (typeof selectedClient !== "string" || (selectedClient !== "" && !isUserId(selectedClient))) return { status: "error", message: "Selecciona un cliente válido o la opción Sin cliente." };
      if (data.get("confirmClientChange") !== "on") return { status: "error", message: "Confirma el cambio de asociación antes de guardar." };
      clienteId = selectedClient || null;
      if (id === admin.id || (clienteId !== null && role !== null && role !== "USUARIO_FINAL")) return { status: "error", message: "Solo los usuarios finales pueden asociarse a un cliente." };
    }
    const result = parseUser(await apiRequest(`/admin/usuarios/${id}`, admin.token, {
      method: "PATCH", body: { activo, ...(role !== null ? { rol: role } : {}), ...(changingClient ? { clienteId } : {}) },
    }));
    if (result.id !== id || result.activo !== activo || (role !== null && result.rol !== role) ||
      (changingClient && result.clienteId !== clienteId) || (changingClient && clienteId !== null && result.rol !== "USUARIO_FINAL")) throw new Error("Unexpected user response");
  } catch (error) {
    if (changingClient && error instanceof ApiError && error.status === 409) return { status: "error", message: "Ese cliente ya está asociado a otro usuario. Selecciona otro cliente o quita primero la asociación anterior." };
    if (changingClient && error instanceof ApiError && error.status === 400) return { status: "error", message: "No se pudo asociar el cliente. Verifica que exista y que el usuario tenga rol Usuario final." };
    return fail(error);
  }
  revalidatePath("/admin/usuarios");
  return { status: "success", message: changingClient ? "Usuario y asociación de cliente actualizados correctamente." : "Usuario actualizado correctamente." };
}

export async function createUser(_previous: UsersState, data: FormData): Promise<UsersState> {
  try {
    const admin = await requireAdministrator();
    const rawEmail = data.get("email");
    const password = data.get("password");
    const email = typeof rawEmail === "string" ? rawEmail.trim().toLowerCase() : "";
    if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { status: "error", message: "Ingresa un correo electrónico válido." };
    if (typeof password !== "string" || password.length < 12 || password.length > 128) return { status: "error", message: "La contraseña debe tener entre 12 y 128 caracteres." };
    if (data.get("confirmPassword") !== password) return { status: "error", message: "Las contraseñas no coinciden." };
    // Registration returns an account, not a session; keep the admin's cookie.
    const result = await apiRequest("/auth/register", admin.token, { method: "POST", body: { email, password } });
    if (!result || typeof result !== "object" || !("id" in result) || !isUserId(result.id) ||
      !("email" in result) || result.email !== email || !("rol" in result) || result.rol !== "USUARIO_FINAL" ||
      !("clienteId" in result) || result.clienteId !== null) throw new Error("Unexpected registration response");
  } catch (error) {
    return fail(error);
  }
  revalidatePath("/admin/usuarios");
  return { status: "success", message: "Usuario creado con rol Usuario final. Búscalo por correo y pulsa Editar para asociarlo a un cliente y habilitar sus transacciones." };
}
