import { requireEndUser } from "../../../lib/admin-api";
import { getTransaction, requireClient } from "../../../lib/transactions-api";
import { transactionErrorResponse } from "../../../lib/transaction-errors";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireEndUser();
    const clienteId = requireClient(user.clienteId);
    return Response.json(await getTransaction(user.token, clienteId, (await params).id), { headers: { "Cache-Control": "no-store" } });
  } catch (error) { return transactionErrorResponse(error); }
}
