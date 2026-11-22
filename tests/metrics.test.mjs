import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import vm from "node:vm";
import ts from "typescript";

function load(path, context = {}) {
  const { outputText } = ts.transpileModule(readFileSync(new URL(path, import.meta.url), "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  });
  const sandbox = { exports: {}, URLSearchParams, AbortSignal, ...context };
  vm.runInNewContext(outputText, sandbox);
  return sandbox.exports;
}

const metrics = load("../app/lib/metrics.ts");
const empty = { zonaHoraria: "America/Bogota", total: 0, estados: [], resultados: [], casos: [], montoTotalCOP: "0.00" };

test("metrics summarize analyzed transactions and closed case resolutions, not risk scores", () => {
  const result = metrics.summarizeMetrics({
    ...empty,
    total: 1000,
    estados: [{ estadoAnalisis: "analizada", _count: 800 }, { estadoAnalisis: "error", _count: 200 }],
    resultados: [{ resultado: "Sospechosa", _count: 100 }],
    casos: [
      { estado: "Cerrado", resolucion: "Fraude confirmado", _count: 20 },
      { estado: "Cerrado", resolucion: "Falso positivo", _count: 30 },
      { estado: "Abierto", resolucion: null, _count: 50 },
    ],
  });
  assert.equal(result.analyzed, 800);
  assert.equal(result.alerts, 100);
  assert.equal(result.rate, 12.5);
  assert.equal(result.confirmed, 20);
  assert.equal(result.falsePositives, 30);
});

test("empty groups are zero and the rate is unavailable without analyses", () => {
  const result = metrics.summarizeMetrics(empty);
  assert.equal(result.analyzed, 0);
  assert.equal(result.alerts, 0);
  assert.equal(result.rate, null);
});

test("date ranges validate real dates, ordering and the 31-day limit", () => {
  assert.equal(metrics.validateRange({ desde: "2026-01-01", hasta: "2026-01-31" }), null);
  for (const range of [
    { desde: "2026-02-30", hasta: "2026-03-01" },
    { desde: "2026-01-02", hasta: "2026-01-01" },
    { desde: "2026-01-01", hasta: "2026-12-31" },
    { desde: "invalid", hasta: "2026-01-01" },
  ]) assert.equal(typeof metrics.validateRange(range), "string");
});

test("default period uses Colombia, not the server's timezone", () => {
  const range = metrics.defaultRange(new Date("2026-03-01T02:00:00Z"));
  assert.equal(range.desde, "2026-02-01");
  assert.equal(range.hasta, "2026-02-28");
});

test("invalid API metrics are rejected instead of being displayed as zero", () => {
  assert.throws(() => metrics.parseMetrics(null));
  assert.throws(() => metrics.parseMetrics({ ...empty, resultados: [{ resultado: "Sospechosa", _count: -1 }] }));
  assert.equal(metrics.parseMetrics(empty).total, 0);
});

function adminApi({ token = "jwt", role = "ADMINISTRADOR", responseStatus = 200, dailyFailure = false } = {}) {
  const requests = [];
  const api = load("../app/lib/admin-api.ts", {
    process: { env: { API_BASE_URL: "http://backend.test" } },
    require: (name) => {
      if (name === "server-only") return {};
      if (name === "./metrics") return metrics;
      if (name === "next/headers") return { cookies: async () => ({ get: () => token ? { value: token } : undefined }) };
      throw new Error(`Unexpected import ${name}`);
    },
    fetch: async (url, options) => {
      requests.push({ url, options });
      let body = empty;
      let status = responseStatus;
      if (url.endsWith("/auth/me")) body = { id: "admin-1", email: "person@example.com", rol: role };
      else if (url.endsWith("/admin/modelos")) body = [];
      else {
        const date = new URL(url).searchParams.get("desde");
        if (dailyFailure && date === "2026-01-02") status = 500;
        body = { ...empty, resultados: [{ resultado: "Sospechosa", _count: Number(date.slice(-2)) }] };
      }
      return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
    },
  });
  return { api, requests };
}

test("missing sessions, expired sessions and non-administrators cannot pass the server guard", async () => {
  for (const options of [{ token: null }, { responseStatus: 401 }, { role: "USUARIO_FINAL" }, { role: "OPERADOR" }]) {
    const { api, requests } = adminApi(options);
    await assert.rejects(api.requireAdministrator(), (error) => [401, 403].includes(error.status));
    assert.equal(requests.filter((r) => r.url.includes("/admin/")).length, 0);
  }
});

test("administrators are verified via the current backend profile", async () => {
  const { api, requests } = adminApi();
  const user = await api.requireAdministrator();
  assert.equal(user.email, "person@example.com");
  assert.equal(requests[0].url, "http://backend.test/auth/me");
  assert.equal(requests[0].options.headers.Authorization, "Bearer jwt");
  assert.equal(requests[0].options.cache, "no-store");
});

test("daily evolution uses only documented date filters, with real daily counts", async () => {
  const { api, requests } = adminApi();
  const points = await api.getDailyAlerts("jwt", { desde: "2026-01-01", hasta: "2026-01-03" });
  assert.equal(points.length, 3);
  assert.equal(points[1].count, 2);
  assert.equal(requests[0].url, "http://backend.test/admin/metricas?desde=2026-01-01&hasta=2026-01-01");
});

test("failed chart requests are not converted into zero-valued points", async () => {
  const { api } = adminApi({ dailyFailure: true });
  await assert.rejects(api.getDailyAlerts("jwt", { desde: "2026-01-01", hasta: "2026-01-03" }));
});

test("the model catalog may be empty and does not get an invented version", async () => {
  const { api } = adminApi();
  const data = await api.getAdminMetrics("jwt", { desde: "2026-01-01", hasta: "2026-01-03" });
  assert.equal(data.activeModel, null);
});
