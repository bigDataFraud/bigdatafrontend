import { ApiError, requireEndUser } from "../../../lib/admin-api";
import { getImportProgress, getImportView, requireClient } from "../../../lib/transactions-api";
import { transactionErrorResponse } from "../../../lib/transaction-errors";

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireEndUser();
    requireClient(user.clienteId);
    const search = new URL(request.url).searchParams;
    const id = (await params).id;
    const pageValue = search.get("page") ?? "1";
    if (search.getAll("page").length > 1 || !/^[1-9]\d*$/.test(pageValue) || !Number.isSafeInteger(Number(pageValue))) throw new ApiError(400);
    const data = search.get("filas") === "1" ? await getImportView(user.token, id, Number(pageValue)) : await getImportProgress(user.token, id);
    return Response.json(data, { headers: { "Cache-Control": "no-store" } });
  } catch (error) { return transactionErrorResponse(error); }
}
