"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { ApiError, apiRequest, requireOperator } from "../lib/admin-api";
import { isCaseId, isResolution, parseCaseRecord } from "../lib/cases";

export type CloseCaseState = { status: "idle" | "success" | "error"; message: string };

export async function closeCase(_previous: CloseCaseState, data: FormData): Promise<CloseCaseState> {
  try {
    const operator = await requireOperator();
    const id = data.get("id");
    const resolucion = data.get("resolucion");
    const rawComment = data.get("comentario");
    if (!isCaseId(id) || !isResolution(resolucion)) return { status: "error", message: "Selecciona un caso válido y una resolución." };
    const comentario = typeof rawComment === "string" ? rawComment.trim() : "";
    if (!comentario || comentario.length > 2000) return { status: "error", message: "El comentario es obligatorio y debe tener como máximo 2000 caracteres." };
    if (data.get("confirmar") !== "on") return { status: "error", message: "Confirma que el cierre del caso es definitivo." };
    const result = parseCaseRecord(await apiRequest(`/casos/${id}/cerrar`, operator.token, {
      method: "POST", body: { resolucion, comentario },
    }));
    if (result.id !== id || result.estado !== "Cerrado" || result.resolucion !== resolucion || result.comentario !== comentario) throw new Error("Unexpected close response");
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) redirect("/");
    const status = error instanceof ApiError ? error.status : undefined;
    if (status === 409 || status === 404) revalidatePath("/operador/alertas");
    return { status: "error", message:
      status === 403 ? "Solo un operador puede cerrar casos. Los administradores no tienen este permiso." :
      status === 409 ? "Otro operador ya cerró este caso. Se ha actualizado su detalle." :
      status === 404 ? "El caso ya no está disponible. Se ha actualizado la bandeja." :
      status === 429 ? "Demasiadas solicitudes. Espera un minuto antes de volver a intentarlo." :
      status === 400 ? "Revisa la resolución y el comentario antes de guardar." :
      "No pudimos confirmar el cierre. Pulsa Actualizar para comprobar el estado antes de volver a intentarlo.",
    };
  }
  revalidatePath("/operador/alertas");
  return { status: "success", message: "Caso cerrado correctamente. La resolución es definitiva." };
}
