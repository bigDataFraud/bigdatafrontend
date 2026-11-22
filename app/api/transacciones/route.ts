import { ApiError, requireEndUser } from "../../lib/admin-api";
import { transactionsQuery, type TransactionsParams } from "../../lib/transactions";
import { getTransactions, requireClient } from "../../lib/transactions-api";
import { transactionErrorResponse } from "../../lib/transaction-errors";

export async function GET(request: Request) {
  try {
    const user = await requireEndUser();
    const clienteId = requireClient(user.clienteId);
    const search = new URL(request.url).searchParams;
    const params: TransactionsParams = {};
    for (const key of ["page", "buscar", "filtro", "desde", "hasta"] as const) {
      const values = search.getAll(key);
      if (values.length) params[key] = values.length > 1 ? values : values[0];
    }
    let query;
    try { query = transactionsQuery(params); } catch { throw new ApiError(400); }
    return Response.json(await getTransactions(user.token, clienteId, query), { headers: { "Cache-Control": "no-store" } });
  } catch (error) { return transactionErrorResponse(error); }
}
