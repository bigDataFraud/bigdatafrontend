import "server-only";

import { apiRequest } from "./admin-api";
import { auditQueryString, parseAuditPage, type AuditQuery } from "./audit";

export async function getAudit(token: string, query: AuditQuery) {
  return parseAuditPage(await apiRequest(`/admin/auditoria?${auditQueryString(query)}`, token));
}
