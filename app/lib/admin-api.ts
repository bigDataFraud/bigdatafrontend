import "server-only";

import { cookies } from "next/headers";
import { parseMetrics, rangeDates, summarizeMetrics, validateRange, type DateRange, type DailyAlerts, type ModelVersion } from "./metrics";

export type ApiErrorReason = "CLIENTE_NO_ASOCIADO" | "CATEGORIA_NO_PERMITIDA" | "CANAL_INVALIDO" | "MONTO_INVALIDO" | "COMERCIO_INVALIDO" | "CANAL_NO_ADMITIDO";

export class ApiError extends Error {
  constructor(public status: number, public retryAfter?: string, public reason?: ApiErrorReason) {
    super("No fue posible consultar el servicio.");
  }
}

export async function apiRequest(path: string, token: string, mutation?: { method: "PUT" | "PATCH" | "POST"; body?: unknown; form?: FormData; expectedStatus?: number }): Promise<unknown> {
  const base = process.env.API_BASE_URL ?? process.env.NEXT_PUBLIC_API_BASE_URL;
  if (!base) throw new ApiError(503);
  const response = await fetch(`${base.replace(/\/$/, "")}${path}`, {
    method: mutation?.method ?? "GET",
    headers: { Authorization: `Bearer ${token}`, ...(mutation?.body !== undefined ? { "Content-Type": "application/json" } : {}) },
    body: mutation?.form ?? (mutation?.body !== undefined ? JSON.stringify(mutation.body) : undefined),
    cache: "no-store",
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) {
    let reason: ApiErrorReason | undefined;
    if (response.status === 400 && path === "/transacciones") {
      // Classify known failures, never expose arbitrary backend text or submitted data.
      try {
        const body: unknown = await response.json();
        const raw = body && typeof body === "object" && "message" in body ? body.message : null;
        const messages = typeof raw === "string" ? [raw] : Array.isArray(raw) ? raw.filter((item): item is string => typeof item === "string") : [];
        if (messages.some((message) => message.startsWith("CLIENTE_NO_ASOCIADO:"))) reason = "CLIENTE_NO_ASOCIADO";
        else if (messages.includes("Categoría del comercio no permitida")) reason = "CATEGORIA_NO_PERMITIDA";
        else if (messages.some((message) => message.startsWith("canal:"))) reason = "CANAL_INVALIDO";
        else if (messages.some((message) => message.startsWith("monto:"))) reason = "MONTO_INVALIDO";
        else if (messages.some((message) => message.startsWith("comercioId:"))) reason = "COMERCIO_INVALIDO";
        else if (messages.some((message) => /^Unrecognized key[s]?:.*"canal"/.test(message))) reason = "CANAL_NO_ADMITIDO";
      } catch { /* A malformed error body still preserves the HTTP status. */ }
    }
    throw new ApiError(response.status, response.headers.get("Retry-After") ?? undefined, reason);
  }
  if (mutation?.expectedStatus && response.status !== mutation.expectedStatus) throw new ApiError(502);
  return response.json();
}

const apiGet = apiRequest;

// Always check the current profile in NestJS: never trust a client-supplied role
// or a role decoded from the JWT. Deactivated accounts and role changes apply now.
async function requireRole(role: "ADMINISTRADOR" | "OPERADOR" | "USUARIO_FINAL") {
  const token = (await cookies()).get("fraude_session")?.value;
  if (!token) throw new ApiError(401);
  const profile = await apiGet("/auth/me", token);
  if (!profile || typeof profile !== "object" || !("rol" in profile) || !("email" in profile) || typeof profile.email !== "string" ||
    !("id" in profile) || typeof profile.id !== "string") throw new ApiError(502);
  if (profile.rol !== role) throw new ApiError(403);
  if (role === "USUARIO_FINAL" && (!("clienteId" in profile) || (profile.clienteId !== null && typeof profile.clienteId !== "string"))) throw new ApiError(502);
  return { token, email: profile.email, id: profile.id, clienteId: "clienteId" in profile && typeof profile.clienteId === "string" ? profile.clienteId : null };
}

export async function requireAdministrator() {
  return requireRole("ADMINISTRADOR");
}

export async function requireOperator() {
  return requireRole("OPERADOR");
}

export async function requireEndUser() {
  return requireRole("USUARIO_FINAL");
}

export async function getAdminMetrics(token: string, range: DateRange) {
  if (validateRange(range)) throw new ApiError(400);
  const query = new URLSearchParams(range);
  const [rawMetrics, rawModels] = await Promise.all([
    apiGet(`/admin/metricas?${query}`, token),
    apiGet("/admin/modelos", token),
  ]);
  const metrics = parseMetrics(rawMetrics);
  if (!Array.isArray(rawModels) || !rawModels.every((model) => model && typeof model.version === "string" &&
    typeof model.activa === "boolean" && typeof model.creadoEn === "string" && Number.isFinite(Date.parse(model.creadoEn)))) throw new ApiError(502);
  const activeModel = (rawModels as ModelVersion[]).find((model) => model.activa) ?? null;
  return { metrics, activeModel };
}

export async function getDailyAlerts(token: string, range: DateRange): Promise<DailyAlerts[]> {
  if (validateRange(range)) throw new ApiError(400);
  const dates = rangeDates(range);
  const points: DailyAlerts[] = [];
  // The contract has no time-series endpoint. Query each day with bounded
  // concurrency, without inventing points or treating failed requests as zero.
  for (let offset = 0; offset < dates.length; offset += 4) {
    const batch = await Promise.all(dates.slice(offset, offset + 4).map(async (date) => {
      const query = new URLSearchParams({ desde: date, hasta: date });
      const metrics = parseMetrics(await apiGet(`/admin/metricas?${query}`, token));
      return { date, count: summarizeMetrics(metrics).alerts };
    }));
    points.push(...batch);
  }
  return points;
}
