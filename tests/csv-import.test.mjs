import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import test from "node:test";
import vm from "node:vm";
import ts from "typescript";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

const require = createRequire(import.meta.url);
function load(path, context = {}) {
  const { outputText } = ts.transpileModule(readFileSync(new URL(path, import.meta.url), "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX },
  });
  const sandbox = { exports: {}, AbortSignal, URLSearchParams, ...context };
  vm.runInNewContext(outputText, sandbox);
  return sandbox.exports;
}

const predictions = load("../app/lib/prediction.ts");
const cases = load("../app/lib/cases.ts", { require: () => predictions });
const transactions = load("../app/lib/transactions.ts", { require: (name) => {
  if (name === "./cases") return cases;
  if (name === "./prediction") return predictions;
  throw new Error(`Unexpected import ${name}`);
} });
const metrics = load("../app/lib/metrics.ts");
const jobId = "44444444-4444-4444-8444-444444444444";
const clientId = "22222222-2222-4222-8222-222222222222";
const job = { id: jobId, estado: "completada", total: 4, procesadas: 2, rechazadas: 2,
  errores: [{ fila: 3, campo: "monto", motivo: "Valor inválido" }, { fila: 5, campo: "fecha_hora", motivo: "Fecha inválida o futura" }],
  resultados: { analizada: 1, error: 1 }, creadoEn: "2026-01-28T12:05:00-05:00" };
const rows = { items: [
  { id: "TX-0000001", filaImportacion: 2, estadoAnalisis: "analizada", errorAnalisis: null, prediccion: { resultado: "Sospechosa" } },
  { id: "TX-0000002", filaImportacion: 4, estadoAnalisis: "error", errorAnalisis: "ML_TIMEOUT", prediccion: null },
], total: 2, page: 1, limit: 20 };

test("shared file validation rejects empty, non-CSV and oversized file selections", () => {
  assert.equal(transactions.validateCsvFile({ name: "transactions.CSV", size: transactions.CSV_MAX_BYTES }), null);
  assert.match(transactions.validateCsvFile({ name: "large.csv", size: transactions.CSV_MAX_BYTES + 1 }), /5 MiB/);
  assert.match(transactions.validateCsvFile({ name: "data.txt", size: 2 }), /CSV/);
  assert.match(transactions.validateCsvFile({ name: "empty.csv", size: 0 }), /vacío/);
  assert.equal(transactions.CSV_COLUMNS, "cliente_id,comercio_id,fecha_hora,monto,categoria");
});

test("completion counts processing errors separately and does not imply all rows were successful", () => {
  const summary = transactions.importSummary(job, rows);
  assert.equal(summary.processed, 2);
  assert.equal(summary.rejected, 2);
  assert.equal(summary.analysisErrors, 1);
  assert.equal(summary.pending, 0);
  assert.equal(summary.alerts, 1);
  assert.equal(summary.alertsAreGlobal, true);
});

test("partial page alert counts are explicitly scoped to that page, not claimed as global", () => {
  const summary = transactions.importSummary(job, { ...rows, total: 120 });
  assert.equal(summary.alerts, 1);
  assert.equal(summary.alertsAreGlobal, false);
  assert.equal(transactions.importSummary(job, null).alerts, null);
});

test("reanalysis may put a completed job back into a pending state", () => {
  const progress = transactions.parseImportProgress({ ...job, estado: "pendiente", procesadas: 1, resultados: { pendiente: 1, error: 1 } });
  assert.equal(transactions.importSummary(progress, rows).pending, 1);
});

test("all rejected rows form a valid completed import with no accepted predictions", () => {
  const summary = transactions.importSummary({ ...job, total: 2, procesadas: 0, rechazadas: 2, resultados: {} }, { items: [], total: 0, page: 1, limit: 20 });
  assert.equal(summary.processed, 0);
  assert.equal(summary.alerts, 0);
  assert.equal(summary.rejected, 2);
});

test("import parser preserves only registration time and does not invent filename or completion time", () => {
  const parsed = transactions.parseImportProgress({ ...job, nombreArchivo: "not-public.csv", finalizadaEn: "not-public" });
  assert.equal(parsed.creadoEn, job.creadoEn);
  assert.equal(parsed.nombreArchivo, undefined);
  assert.equal(parsed.finalizadaEn, undefined);
  assert.throws(() => transactions.parseImportProgress({ ...job, creadoEn: "invalid" }));
});

test("accepted row parsing preserves unavailable predictions and rejects unsupported results", () => {
  const parsed = transactions.parseImportRows(rows);
  assert.equal(parsed.items[1].prediccion, null);
  assert.equal(transactions.transactionOutcome(parsed.items[1]), "Error");
  assert.throws(() => transactions.parseImportRows({ ...rows, items: [{ ...rows.items[0], prediccion: { resultado: "Fraude confirmado" } }] }));
});

test("permanent job links retain the selected import UUID and accepted-row page", () => {
  const href = new URL(transactions.importHref(jobId, 2), "http://frontend.test");
  assert.equal(href.pathname, "/usuario/importar");
  assert.equal(href.searchParams.get("importacion"), jobId);
  assert.equal(href.searchParams.get("page"), "2");
  assert.throws(() => transactions.importHref("../other"));
  assert.throws(() => transactions.importHref(jobId, 0));
});

function harness({ role = "USUARIO_FINAL", token = "jwt", status = 200 } = {}) {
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
      const body = url.endsWith("/auth/me") ? { id: clientId, email: "user@example.com", rol: role, clienteId: clientId } : url.includes("/filas?") ? rows : job;
      return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
    },
  });
  const imports = load("../app/lib/transactions-api.ts", {
    require: (name) => {
      if (name === "server-only") return {};
      if (name === "./admin-api") return api;
      if (name === "./transactions") return transactions;
      throw new Error(`Unexpected import ${name}`);
    },
  });
  return { api, imports, requests };
}

test("job view reads documented job and paginated row endpoints without client IDs or uploads", async () => {
  const { imports, requests } = harness();
  const view = await imports.getImportView("jwt", jobId, 2);
  assert.equal(view.job.procesadas, 2);
  assert.equal(view.rows.total, 2);
  assert.deepEqual(requests.map((r) => r.url).sort(), [
    `http://backend.test/transacciones/importaciones/${jobId}`,
    `http://backend.test/transacciones/importaciones/${jobId}/filas?page=2&limit=20`,
  ]);
  assert.ok(requests.every((r) => r.options.method === "GET" && r.options.body === undefined));
});

test("administrator, operator and missing sessions cannot pass the import role guard", async () => {
  for (const options of [{ role: "ADMINISTRADOR" }, { role: "OPERADOR" }, { token: null }]) {
    const { api, requests } = harness(options);
    await assert.rejects(api.requireEndUser(), (error) => [401, 403].includes(error.status));
    assert.equal(requests.filter((r) => r.url.includes("/importaciones/")).length, 0);
  }
});

test("inaccessible jobs and malformed pages are not interpreted as an empty successful import", async () => {
  const { imports } = harness({ status: 404 });
  await assert.rejects(imports.getImportView("jwt", jobId));
  await assert.rejects(imports.getImportView("jwt", jobId, -1));
});

test("rejection table renders backend reasons verbatim and escapes malicious text", () => {
  const component = load("../app/ui/user/import-rejections.tsx", { require });
  const html = renderToStaticMarkup(createElement(component.ImportRejections, { errors: [{ fila: 37, campo: "monto", motivo: "<script>alert(1)</script>" }] }));
  assert.ok(html.includes("37"));
  assert.ok(html.includes("monto"));
  assert.ok(html.includes("&lt;script&gt;"));
  assert.ok(!html.includes("<script>"));
});
