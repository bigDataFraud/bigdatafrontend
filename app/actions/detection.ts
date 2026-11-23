"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { ApiError, apiRequest, requireAdministrator } from "../lib/admin-api";
import { isRuleId, newRulePayload, parseRules, parseRule, parseThreshold } from "../lib/detection";

export type DetectionState = {
  status: "idle" | "success" | "error";
  message: string;
};

function failure(error: unknown): DetectionState {
  if (error instanceof ApiError && error.status === 401) redirect("/");
  const status = error instanceof ApiError ? error.status : undefined;
  return {
    status: "error",
    message: status === 403 ? "Solo un administrador puede cambiar la configuración." :
      status === 429 ? "Demasiadas solicitudes. Espera un minuto antes de intentarlo de nuevo." :
      status === 404 ? "La regla ya no existe. Recarga la página para actualizar el catálogo." :
      "No pudimos confirmar el cambio. Recarga la página para comprobar la configuración antes de volver a intentarlo.",
  };
}

export async function saveThreshold(_previous: DetectionState, data: FormData): Promise<DetectionState> {
  try {
    const { token } = await requireAdministrator();
    const value = data.get("umbral");
    if (typeof value !== "string" || !/^(?:\d+(?:[.,]\d+)?|[.,]\d+)$/.test(value.trim())) {
      return { status: "error", message: "Ingresa un umbral válido entre 0 y 1." };
    }
    const umbral = Number(value.trim().replace(",", "."));
    if (!Number.isFinite(umbral) || umbral < 0 || umbral > 1) return { status: "error", message: "El umbral debe estar entre 0 y 1." };
    const saved = parseThreshold(await apiRequest("/admin/umbral", token, { method: "PUT", body: { umbral } }));
    if (saved !== umbral) throw new Error("Unexpected threshold response");
  } catch (error) {
    return failure(error);
  }
  revalidatePath("/admin/deteccion");
  return { status: "success", message: "Umbral guardado correctamente." };
}

export async function toggleRule(_previous: DetectionState, data: FormData): Promise<DetectionState> {
  try {
    const { token } = await requireAdministrator();
    const id = data.get("id");
    const active = data.get("activa");
    if (!isRuleId(id) || (active !== "true" && active !== "false")) return { status: "error", message: "La regla o el estado no son válidos." };
    // PUT replaces the whole rule. Read current canonical fields server-side;
    // never trust hidden client fields for its type, parameters or severity.
    const rules = parseRules(await apiRequest("/admin/reglas", token));
    const current = rules.find((rule) => rule.id === id);
    if (!current) return { status: "error", message: "La regla ya no existe. Recarga la página para actualizar el catálogo." };
    const { nombre, tipo, parametros, severidad } = current;
    const desired = active === "true";
    // Repeated submissions of the same desired state are safe and do not
    // overwrite unrelated configuration or create unnecessary audit events.
    if (current.activa !== desired) {
      const result = parseRule(await apiRequest(`/admin/reglas/${id}`, token, {
        method: "PUT", body: { nombre, tipo, parametros, severidad, activa: desired },
      }));
      if (result.id !== id || result.activa !== desired) throw new Error("Unexpected rule response");
    }
  } catch (error) {
    return failure(error);
  }
  revalidatePath("/admin/deteccion");
  return { status: "success", message: "Estado de la regla actualizado." };
}

export async function createRule(_previous: DetectionState, data: FormData): Promise<DetectionState> {
  try {
    const { token } = await requireAdministrator();
    let body;
    try { body = newRulePayload(data); }
    catch (error) { return { status: "error", message: error instanceof Error ? error.message : "Revisa los datos de la regla." }; }
    const saved = parseRule(await apiRequest("/admin/reglas", token, { method: "POST", body, expectedStatus: 201 }));
    if (saved.nombre !== body.nombre || saved.tipo !== body.tipo || saved.severidad !== body.severidad ||
      saved.activa !== body.activa || saved.parametros.valor !== body.parametros.valor) throw new Error("Unexpected rule response");
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) redirect("/");
    const status = error instanceof ApiError ? error.status : undefined;
    if (status === 403 || status === 429) return failure(error);
    return { status: "error", message: status === 400 ? "El backend rechazó la regla. Revisa el tipo, la severidad y el valor requerido." :
      "No pudimos confirmar la creación. Cierra esta ventana y recarga el catálogo antes de reintentar para evitar reglas duplicadas." };
  }
  revalidatePath("/admin/deteccion");
  return { status: "success", message: "Regla creada correctamente. Ya está disponible en el listado de detección." };
}
