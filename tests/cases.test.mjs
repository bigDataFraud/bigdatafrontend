import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import vm from "node:vm";
import ts from "typescript";

function load(path, context = {}) {
  const { outputText } = ts.transpileModule(readFileSync(new URL(path, import.meta.url), "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  });
  const sandbox = { exports: {}, AbortSignal, URLSearchParams, ...context };
  vm.runInNewContext(outputText, sandbox);
  return sandbox.exports;
}

const predictions = load("../app/lib/prediction.ts");
const cases = load("../app/lib/cases.ts", { require: () => predictions });
const metrics = load("../app/lib/metrics.ts");
const caseId = "5f89354c-f828-4c8c-912a-5ed58ecda070";
const operatorId = "11111111-1111-4111-8111-111111111111";
const clientId = "22222222-2222-4222-8222-222222222222";
const merchantId = "33333333-3333-4333-8333-333333333333";
const ruleId = "44444444-4444-4444-8444-444444444444";
const openCase = {
  id: caseId, transaccionId: "TX-0000001", estado: "Abierto", resolucion: null, comentario: null,
  operadorId: null, revisadoEn: null, creadoEn: "2026-01-15T14:19:01-05:00",
  transaccion: {
    id: "TX-0000001", clienteId: clientId, monto: "12500000.00", fechaHora: "2026-01-15T14:19:00-05:00",
    categoria: "shopping_net", canal: "en_linea", origen: "manual", comercio: { id: merchantId, nombre: "Tienda" },
    prediccion: {
      puntajeRiesgo: .96, resultado: "Sospechosa", versionModelo: "1.0.0", umbralAplicado: .5,
      reglasActivadas: [{ id: ruleId, nombre: "Regla histórica", tipo: "MONTO_MAYOR", parametros: { valor: 10000000 }, severidad: "critica" }],
    },
  },
};

function harness({ role = "OPERADOR", token = "jwt", mutationStatus = 200, offline = false } = {}) {
  const requests = [], revalidated = [];
  const shared = {
    process: { env: { API_BASE_URL: "http://backend.test" } },
    fetch: async (url, options) => {
      requests.push({ url, options });
      if (offline) throw new Error("offline");
      let status = 200;
      let body;
      if (url.endsWith("/auth/me")) body = { id: operatorId, email: "operator@example.com", rol: role };
      else if (options.method === "POST") {
        status = mutationStatus;
        body = { ...openCase, ...JSON.parse(options.body), estado: "Cerrado", operadorId: operatorId, revisadoEn: "2026-01-15T15:00:00-05:00" };
        delete body.transaccion;
      } else if (url.includes("/casos?")) body = { items: [openCase], total: 1, page: 1, limit: 20 };
      else body = openCase;
      return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
    },
  };
  const api = load("../app/lib/admin-api.ts", {
    ...shared,
    require: (name) => {
      if (name === "server-only") return {};
      if (name === "./metrics") return metrics;
      if (name === "next/headers") return { cookies: async () => ({ get: () => token ? { value: token } : undefined }) };
      throw new Error(`Unexpected import ${name}`);
    },
  });
  const casesApi = load("../app/lib/cases-api.ts", {
    require: (name) => {
      if (name === "server-only") return {};
      if (name === "./admin-api") return api;
      if (name === "./cases") return cases;
      throw new Error(`Unexpected import ${name}`);
    },
  });
  const actions = load("../app/actions/cases.ts", {
    require: (name) => {
      if (name === "../lib/admin-api") return api;
      if (name === "../lib/cases") return cases;
      if (name === "next/cache") return { revalidatePath: (path) => revalidated.push(path) };
      if (name === "next/navigation") return { redirect: (path) => { throw new Error(`REDIRECT:${path}`); } };
      throw new Error(`Unexpected import ${name}`);
    },
  });
  async function close(fields = {}) {
    const form = new FormData();
    for (const [key, value] of Object.entries({ id: caseId, resolucion: "Fraude confirmado", comentario: " Operación verificada con el cliente. ", confirmar: "on", ...fields })) form.set(key, value);
    return actions.closeCase({ status: "idle", message: "" }, form);
  }
  return { api, casesApi, close, requests, revalidated };
}

test("only operators can pass the case guard; administrators do not inherit access", async () => {
  for (const role of ["ADMINISTRADOR", "USUARIO_FINAL"]) {
    const { api, close, requests } = harness({ role });
    await assert.rejects(api.requireOperator(), (error) => error.status === 403);
    assert.equal((await close()).status, "error");
    assert.equal(requests.filter((r) => r.url.includes("/casos")).length, 0);
  }
});

test("operator verification uses the current profile and missing sessions redirect", async () => {
  const valid = harness();
  assert.equal((await valid.api.requireOperator()).id, operatorId);
  assert.equal(valid.requests[0].options.headers.Authorization, "Bearer jwt");
  const missing = harness({ token: null });
  await assert.rejects(missing.close(), /REDIRECT:\//);
  assert.equal(missing.requests.length, 0);
});

test("inbox queries use only documented filters, never the local selected case UUID", async () => {
  const { casesApi, requests } = harness();
  const query = cases.casesQuery({ page: "2", buscar: "TX-1", desde: "2026-01-01", hasta: "2026-01-31", caso: caseId });
  await casesApi.getCases("jwt", query);
  const url = new URL(requests[0].url);
  assert.equal(url.pathname, "/casos");
  assert.deepEqual([...url.searchParams.keys()].sort(), ["buscar", "desde", "hasta", "limit", "page"]);
  assert.equal(url.searchParams.get("caso"), null);
});

test("case selection stays in the frontend URL and pagination can select a new page", () => {
  const query = cases.casesQuery({ buscar: "TX-1", desde: "2026-01-01" });
  const selected = new URL(cases.casesHref(query, caseId), "http://frontend.test");
  assert.equal(selected.searchParams.get("caso"), caseId);
  assert.equal(selected.searchParams.get("buscar"), "TX-1");
  const pageTwo = new URL(cases.casesHref(query, "", 2), "http://frontend.test");
  assert.equal(pageTwo.searchParams.get("caso"), null);
  assert.equal(pageTwo.searchParams.get("page"), "2");
});

test("query validation rejects malformed UUIDs, dates, pages and long searches", () => {
  for (const params of [{ caso: "../admin" }, { desde: "2026-02-30" }, { desde: "2026-03-02", hasta: "2026-03-01" }, { page: "0" }, { buscar: "a".repeat(81) }, { caso: [caseId] }]) {
    assert.throws(() => cases.casesQuery(params));
  }
});

test("detail requests use the selected UUID and do not query the mutable rule catalog", async () => {
  const { casesApi, requests } = harness();
  const detail = await casesApi.getCaseDetail("jwt", caseId);
  assert.equal(detail.transaccion.prediccion.reglasActivadas[0].nombre, "Regla histórica");
  assert.equal(requests.length, 1);
  assert.equal(requests[0].url, `http://backend.test/casos/${caseId}`);
  assert.equal(requests[0].options.cache, "no-store");
});

test("case parsing preserves backend order and null prediction is not converted to zero risk", () => {
  const second = { ...openCase, id: "55555555-5555-4555-8555-555555555555", transaccion: { ...openCase.transaccion, prediccion: null } };
  const page = cases.parseCasesPage({ items: [openCase, second], total: 2, page: 1, limit: 20 });
  assert.equal(page.items[0].id, caseId);
  assert.equal(page.items[1].transaccion.prediccion, null);
  assert.equal(page.items[0].transaccion.cuentaOrigen, undefined);
});

test("invalid predictions, nondecimal amounts and closed cases in the open queue are rejected", () => {
  assert.throws(() => cases.parseCaseDetail({ ...openCase, transaccion: { ...openCase.transaccion, monto: "12.500.000" } }));
  assert.throws(() => cases.parseCaseDetail({ ...openCase, transaccion: { ...openCase.transaccion, prediccion: { ...openCase.transaccion.prediccion, puntajeRiesgo: 1.2 } } }));
  const closed = { ...openCase, estado: "Cerrado", resolucion: "Falso positivo", comentario: "Verificado", operadorId: operatorId, revisadoEn: "2026-01-15T15:00:00-05:00" };
  assert.equal(cases.parseCaseDetail(closed).resolucion, "Falso positivo");
  assert.throws(() => cases.parseCasesPage({ items: [closed], total: 1, page: 1, limit: 20 }));
});

test("closure sends only the exact resolution and trimmed mandatory comment", async () => {
  const { close, requests, revalidated } = harness();
  const result = await close({ extra: "ignored", operadorId: "forged", estado: "Cerrado" });
  assert.equal(result.status, "success");
  const post = requests.find((r) => r.options.method === "POST");
  assert.equal(post.url, `http://backend.test/casos/${caseId}/cerrar`);
  assert.deepEqual(JSON.parse(post.options.body), { resolucion: "Fraude confirmado", comentario: "Operación verificada con el cliente." });
  assert.deepEqual(revalidated, ["/operador/alertas"]);
});

test("invalid resolution, missing confirmation and empty or oversized comments never close a case", async () => {
  for (const fields of [{ id: "../admin" }, { resolucion: "Sin alerta" }, { comentario: "   " }, { comentario: "x".repeat(2001) }, { confirmar: "false" }]) {
    const { close, requests } = harness();
    assert.equal((await close(fields)).status, "error");
    assert.equal(requests.filter((r) => r.options.method === "POST").length, 0);
  }
});

test("conflicting closure refreshes the queue without retrying or reporting success", async () => {
  const { close, requests, revalidated } = harness({ mutationStatus: 409 });
  const result = await close();
  assert.equal(result.status, "error");
  assert.match(result.message, /ya cerró/);
  assert.equal(requests.filter((r) => r.options.method === "POST").length, 1);
  assert.deepEqual(revalidated, ["/operador/alertas"]);
});

test("failed and rate-limited closures are not retried; session expiration redirects", async () => {
  for (const mutationStatus of [400, 403, 404, 429, 500]) {
    const { close, requests } = harness({ mutationStatus });
    assert.equal((await close()).status, "error");
    assert.equal(requests.filter((r) => r.options.method === "POST").length, 1);
  }
  const expired = harness({ mutationStatus: 401 });
  await assert.rejects(expired.close(), /REDIRECT:\//);
});

test("currency and channel labels use actual API values", () => {
  assert.equal(cases.formatCOP("12500000.00"), "12.500.000 COP");
  assert.equal(cases.channelLabel("en_linea"), "En línea");
  assert.equal(cases.channelLabel("new_channel"), "new_channel");
  assert.equal(cases.channelLabel("__proto__"), "__proto__");
  assert.match(cases.formatCaseDate("2026-01-16T02:00:00Z"), /15.*2026.*21:00/);
});
