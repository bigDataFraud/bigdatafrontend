import { requireEndUser } from "../../lib/admin-api";
import { getMerchants } from "../../lib/transactions-api";
import { transactionErrorResponse } from "../../lib/transaction-errors";

export async function GET(request: Request) {
  try {
    const user = await requireEndUser();
    const search = new URL(request.url).searchParams;
    const data = await getMerchants(user.token, Number(search.get("page") ?? "1"), (search.get("buscar") ?? "").trim());
    return Response.json(data, { headers: { "Cache-Control": "no-store" } });
  } catch (error) { return transactionErrorResponse(error); }
}
