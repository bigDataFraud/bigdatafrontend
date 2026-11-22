import "server-only";

import { apiRequest } from "./admin-api";
import { casesQueryString, isCaseId, parseCaseDetail, parseCasesPage, type CasesQuery } from "./cases";

export async function getCases(token: string, query: CasesQuery) {
  return parseCasesPage(await apiRequest(`/casos?${casesQueryString(query)}`, token));
}

export async function getCaseDetail(token: string, id: string) {
  if (!isCaseId(id)) throw new Error("Invalid case ID");
  const detail = parseCaseDetail(await apiRequest(`/casos/${id}`, token));
  if (detail.id !== id) throw new Error("Unexpected case ID");
  return detail;
}
