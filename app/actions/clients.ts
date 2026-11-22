"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { ApiError, apiRequest, requireAdministrator } from "../lib/admin-api";
import { clientPayload } from "../lib/client-creation";
import { parseClient, type Client } from "../lib/users";

export type CreateClientState = { status: "idle" | "success" | "error"; message: string; client?: Client };

export async function createClient(_previous: CreateClientState, data: FormData): Promise<CreateClientState> {
  let client: Client;
  try {
    const admin = await requireAdministrator();
    let body;
    try { body = clientPayload(data); }
    catch (error) { return { status: "error", message: error instanceof Error ? error.message : "Revisa los datos del cliente." }; }
    const result = await apiRequest("/admin/clientes", admin.token, { method: "POST", body, expectedStatus: 201 });
    client = parseClient(result);
    if (client.nombre !== body.nombre || client.apellido !== body.apellido || !result || typeof result !== "object" ||
      !("lat" in result) || typeof result.lat !== "number" || !Number.isFinite(result.lat) ||
      !("long" in result) || typeof result.long !== "number" || !Number.isFinite(result.long) ||
      Math.abs(result.lat - body.lat) > 1e-8 || Math.abs(result.long - body.long) > 1e-8) throw new ApiError(502);
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) redirect("/");
    const status = error instanceof ApiError ? error.status : undefined;
    return { status: "error", message: status === 403 ? "Solo un administrador puede crear clientes." :
      status === 400 ? "El backend rechazó los datos. Revisa los campos, la fecha y las coordenadas." :
      status === 429 ? "Demasiadas solicitudes. Espera antes de volver a intentarlo." :
      "No pudimos confirmar la creación. Busca el cliente en el catálogo antes de reintentar para evitar duplicados." };
  }
  revalidatePath("/admin/usuarios");
  return { status: "success", message: "Cliente creado. Confirma su asignación y guarda los cambios del usuario.", client };
}
