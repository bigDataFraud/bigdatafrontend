import { ApiError, requireAdministrator } from "../../../lib/admin-api";
import { usersQuery } from "../../../lib/users";
import { getClients } from "../../../lib/users-api";

export async function GET(request: Request) {
  try {
    const admin = await requireAdministrator();
    const search = new URL(request.url).searchParams;
    let query;
    try {
      query = usersQuery({
        page: search.getAll("page").length > 1 ? search.getAll("page") : search.get("page") ?? undefined,
        buscar: search.getAll("buscar").length > 1 ? search.getAll("buscar") : search.get("buscar") ?? undefined,
      });
    } catch { throw new ApiError(400); }
    return Response.json(await getClients(admin.token, query), { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    const status = error instanceof ApiError ? error.status : 503;
    return Response.json({ message: status === 401 ? "La sesión ha vencido." : status === 403 ? "Solo un administrador puede consultar clientes." :
      status === 400 ? "Revisa la búsqueda y la página." : status === 429 ? "Demasiadas consultas. Espera un minuto." : "No pudimos consultar el catálogo de clientes." },
    { status, headers: { "Cache-Control": "no-store", ...(status === 429 ? { "Retry-After": error instanceof ApiError ? error.retryAfter ?? "60" : "60" } : {}) } });
  }
}
